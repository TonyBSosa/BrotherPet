export const DEFAULT_API_URL = 'https://afhhy69bbh.execute-api.us-east-2.amazonaws.com';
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

export function getConfiguredApiUrl(): string {
  const envUrl = (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_API_URL;
  return (envUrl && envUrl.trim()) ? envUrl.trim().replace(/\/+$/, '') : DEFAULT_API_URL;
}

let cameraKey = '';
export function cameraToken(): string {
  if (!cameraKey) {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    cameraKey = 'cam_' + Array.from(bytes, b => b.toString(16).padStart(2,'0')).join('');
  }
  return cameraKey;
}

export function resetCameraKey() { cameraKey = ''; }

export async function sessionRequest(action: 'beat'|'renew'|'pair'|'end'|'leave', token: string) {
  const res = await fetch(getConfiguredApiUrl() + '/events', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action, token }), keepalive: action === 'end' || action === 'leave',
    signal: AbortSignal.timeout(9000)
  });
  if (!res.ok) throw new Error(String(res.status));
  return await res.json() as { access?: string; code?: string; remaining: number; paired: boolean };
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
  }

  public reset() { this.queue = []; }

  public getPendingCount(): number {
    return this.queue.length;
  }

  public async sendEvent(event: CloudEvent): Promise<boolean> {
    this.queue.push(event);
    if (this.queue.length > MAX_QUEUE_SIZE) {
      this.queue.splice(0, this.queue.length - MAX_QUEUE_SIZE);
    }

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
          body: JSON.stringify({ ...next, action: 'publish', token: cameraToken() })
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        if (this.queue[0] === next) this.queue.shift();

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
  private roomId = '';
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
    this.roomId = roomId;
    this.startedAtMs = Date.now();
    this.seenIds.clear();
    this.seededInitial = false;
    void this.pollOnce();
    this.timer = setInterval(() => {
      void this.pollOnce();
    }, intervalMs);
  }

  public stop(): void {
    this.roomId = '';
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.polling = false;
  }

  public async pollOnce(): Promise<void> {
    if (this.polling) return;
    this.polling = true;
    const token = this.roomId;
    try {
      const res = await this.fetchFn(this.apiUrl + '/events', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'read', token }), signal: AbortSignal.timeout(6000)
      });
      if (token !== this.roomId) return;
      if (res.status === 403) {
        this.stop();
        this.callbacks.onEvents([]);
        this.callbacks.onStatus(false, 'revoked');
        return;
      }
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as { events?: CloudEvent[]; age?: number };
      if (token !== this.roomId) return;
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
      this.callbacks.onStatus(true, String(data.age ?? 0));
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      if (token === this.roomId) this.callbacks.onStatus(false, `Sin conexión con AWS: ${reason}`);
    } finally {
      this.polling = false;
    }
  }
}
