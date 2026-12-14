export const DEFAULT_API_URL = 'https://afhhy69bbh.execute-api.us-east-2.amazonaws.com';
const QUEUE_STORAGE_KEY = 'brotherpet_offline_queue_v1';
const MAX_QUEUE_SIZE = 50;

export type CloudEventType = 'dog_exit' | 'dog_return';

export interface CloudEvent {
  roomId: string;
  eventType: CloudEventType;
  trackId: string;
  crossingId: string;
  timestamp: string;
  confidence: number;
}

export interface SyncStatus {
  state: 'idle' | 'sending' | 'synced' | 'offline_queued' | 'error';
  pendingCount: number;
  message: string;
}

export function sanitizeRoomId(raw: string): string {
  const cleaned = raw.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40);
  return cleaned.length >= 2 ? cleaned : 'casa-1';
}

export function getConfiguredApiUrl(): string {
  const envUrl = (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_API_URL;
  return (envUrl && envUrl.trim()) ? envUrl.trim().replace(/\/+$/, '') : DEFAULT_API_URL;
}

export class CloudEventPublisher {
  private readonly apiUrl: string;
  private readonly fetchFn: typeof fetch;
  private readonly onStatusChange: (status: SyncStatus) => void;
  private queue: CloudEvent[] = [];
  private flushing = false;

  constructor(options: {
    apiUrl?: string;
    fetchFn?: typeof fetch;
    onStatusChange?: (status: SyncStatus) => void;
  } = {}) {
    this.apiUrl = (options.apiUrl ?? getConfiguredApiUrl()).replace(/\/+$/, '');
    this.fetchFn = options.fetchFn ?? ((input, init) => fetch(input, init));
    this.onStatusChange = options.onStatusChange ?? (() => {});
    this.queue = this.loadQueue();
    if (this.queue.length > 0) {
      this.emitStatus('offline_queued', `Pendientes sin enviar: ${this.queue.length}`);
    }
  }

  public getPendingCount(): number {
    return this.queue.length;
  }

  public async sendEvent(event: CloudEvent): Promise<boolean> {
    this.queue.push(event);
    if (this.queue.length > MAX_QUEUE_SIZE) {
      this.queue.splice(0, this.queue.length - MAX_QUEUE_SIZE);
    }
    this.saveQueue();
    return this.flush();
  }

  public async flush(): Promise<boolean> {
    if (this.flushing || this.queue.length === 0) {
      return this.queue.length === 0;
    }
    this.flushing = true;
    this.emitStatus('sending', `Enviando a AWS (${this.queue.length})...`);
    try {
      while (this.queue.length > 0) {
        const next = this.queue[0];
        const res = await this.fetchFn(`${this.apiUrl}/events`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(next)
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        this.queue.shift();
        this.saveQueue();
      }
      this.emitStatus('synced', 'Sincronizado con AWS');
      return true;
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      this.emitStatus('offline_queued', `Sin conexión (${this.queue.length} en cola): ${reason}`);
      return false;
    } finally {
      this.flushing = false;
    }
  }

  private emitStatus(state: SyncStatus['state'], message: string): void {
    this.onStatusChange({ state, pendingCount: this.queue.length, message });
  }

  private loadQueue(): CloudEvent[] {
    try {
      if (typeof localStorage === 'undefined') return [];
      const raw = localStorage.getItem(QUEUE_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.slice(0, MAX_QUEUE_SIZE) : [];
    } catch {
      return [];
    }
  }

  private saveQueue(): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(this.queue));
      }
    } catch {
      // Ignore storage quota or private-browsing errors.
    }
  }
}

export interface CaregiverPollerCallbacks {
  onEvents: (events: CloudEvent[]) => void;
  onNewExit: (event: CloudEvent) => void;
  onNewReturn: (event: CloudEvent) => void;
  onStatus: (ok: boolean, message: string) => void;
}

export class CaregiverPoller {
  private readonly apiUrl: string;
  private readonly fetchFn: typeof fetch;
  private readonly callbacks: CaregiverPollerCallbacks;
  private timer: ReturnType<typeof setInterval> | null = null;
  private roomId = 'casa-1';
  private startedAtMs = 0;
  private readonly seenIds = new Set<string>();
  private seededInitial = false;
  private polling = false;

  constructor(callbacks: CaregiverPollerCallbacks, options: { apiUrl?: string; fetchFn?: typeof fetch } = {}) {
    this.apiUrl = (options.apiUrl ?? getConfiguredApiUrl()).replace(/\/+$/, '');
    this.fetchFn = options.fetchFn ?? ((input, init) => fetch(input, init));
    this.callbacks = callbacks;
  }

  public isRunning(): boolean {
    return this.timer !== null;
  }

  public start(roomId: string, intervalMs = 2000): void {
    this.stop();
    this.roomId = sanitizeRoomId(roomId);
    this.startedAtMs = Date.now();
    this.seenIds.clear();
    this.seededInitial = false;
    void this.pollOnce();
    this.timer = setInterval(() => {
      void this.pollOnce();
    }, intervalMs);
  }

  public stop(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.polling = false;
  }

  public async pollOnce(): Promise<void> {
    if (this.polling) return;
    this.polling = true;
    try {
      const url = `${this.apiUrl}/events?roomId=${encodeURIComponent(this.roomId)}&limit=30`;
      const res = await this.fetchFn(url, { method: 'GET' });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as { events?: CloudEvent[] };
      const events = Array.isArray(data.events) ? data.events : [];

      if (!this.seededInitial) {
        this.seededInitial = true;
        for (const ev of events) {
          this.seenIds.add(ev.crossingId);
        }
      } else {
        // Process oldest-to-newest among unseen events so return after exit orders cleanly.
        const unseen = events
          .filter((ev) => !this.seenIds.has(ev.crossingId))
          .reverse();
        for (const ev of unseen) {
          this.seenIds.add(ev.crossingId);
          const evTime = Date.parse(ev.timestamp);
          if (Number.isFinite(evTime) && evTime < this.startedAtMs - 10000) {
            continue;
          }
          if (ev.eventType === 'dog_exit') {
            this.callbacks.onNewExit(ev);
          } else if (ev.eventType === 'dog_return') {
            this.callbacks.onNewReturn(ev);
          }
        }
      }

      this.callbacks.onEvents(events);
      this.callbacks.onStatus(true, `Conectado a AWS · Sala: ${this.roomId}`);
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      this.callbacks.onStatus(false, `Sin conexión con AWS: ${reason}`);
    } finally {
      this.polling = false;
    }
  }
}
