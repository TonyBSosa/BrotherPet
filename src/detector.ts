import type { Detection, DetectorStatus } from './types';
import type { DetectorReply, DetectorRequest, InferenceBackend } from './detector-protocol';
export type { InferenceBackend } from './detector-protocol';

export interface DetectorMetrics {
  status: DetectorStatus;
  backend: InferenceBackend | null;
  loadTimeMs: number | null;
  lastInferenceMs: number | null;
  errorMessage: string | null;
}

export class DogDetector {
  private worker: Worker | null = null;
  private status: DetectorStatus = 'idle';
  private backend: InferenceBackend | null = null;
  private loadTimeMs: number | null = null;
  private lastInferenceMs: number | null = null;
  private errorMessage: string | null = null;
  private inferring = false;
  private loadPromise: Promise<void> | null = null;
  private sequence = 0;
  private canvas: HTMLCanvasElement | null = null;
  private pending = new Map<number, {
    resolve: (reply: DetectorReply) => void;
    reject: (error: Error) => void;
    timeout: ReturnType<typeof setTimeout>;
  }>();

  public getMetrics(): DetectorMetrics {
    return { status: this.status, backend: this.backend, loadTimeMs: this.loadTimeMs,
      lastInferenceMs: this.lastInferenceMs, errorMessage: this.errorMessage };
  }
  public isReady(): boolean { return this.status === 'ready' && this.worker !== null; }
  public isInferring(): boolean { return this.inferring; }

  public async load(preferred: InferenceBackend = 'wasm'): Promise<void> {
    if (this.isReady()) return;
    if (this.loadPromise) return this.loadPromise;
    this.status = 'loading';
    this.errorMessage = null;
    this.loadPromise = this.initialize(preferred);
    try { await this.loadPromise; } finally { this.loadPromise = null; }
  }

  private async initialize(preferred: InferenceBackend): Promise<void> {
    const started = performance.now();
    try {
      this.worker = new Worker(new URL('./detector.worker.ts', import.meta.url), { type: 'module' });
      this.worker.onmessage = ({ data }: MessageEvent<DetectorReply>) => {
        const task = this.pending.get(data.id);
        if (!task) return;
        clearTimeout(task.timeout);
        this.pending.delete(data.id);
        if (data.type === 'error') task.reject(new Error(data.message));
        else task.resolve(data);
      };
      this.worker.onerror = event => this.failWorker(new Error(event.message || 'Error del motor de análisis'));
      const ready = await this.request({ id: ++this.sequence, type: 'load', backend: preferred }, [], 120000);
      if (ready.type !== 'ready') throw new Error('Respuesta de carga inválida');
      this.backend = ready.backend;
      this.loadTimeMs = Math.round(performance.now() - started);
      this.status = 'ready';
    } catch (error) {
      this.failWorker(error instanceof Error ? error : new Error(String(error)));
      throw error;
    }
  }

  public async switchBackend(backend: InferenceBackend): Promise<void> {
    if (this.inferring) throw new Error('Detén el análisis antes de cambiar el motor');
    this.dispose();
    await this.load(backend);
  }

  public async detect(frame: HTMLVideoElement): Promise<Detection[]> {
    if (!this.isReady() || this.inferring || frame.readyState < 2 || !frame.videoWidth || !frame.videoHeight) return [];
    this.inferring = true;
    const start = performance.now();
    try {
      this.canvas ??= document.createElement('canvas');
      const scale = Math.min(1, 320 / Math.max(frame.videoWidth, frame.videoHeight));
      const width = Math.max(1, Math.round(frame.videoWidth * scale));
      const height = Math.max(1, Math.round(frame.videoHeight * scale));
      if (this.canvas.width !== width) this.canvas.width = width;
      if (this.canvas.height !== height) this.canvas.height = height;
      const ctx = this.canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw new Error('No se pudo capturar la imagen para analizar');
      ctx.drawImage(frame, 0, 0, width, height);
      const pixels = ctx.getImageData(0, 0, width, height).data.buffer as ArrayBuffer;
      const reply = await this.request({ id: ++this.sequence, type: 'detect', pixels, width, height }, [pixels], 20000);
      if (reply.type !== 'detections') throw new Error('Respuesta de detección inválida');
      this.lastInferenceMs = Math.round(performance.now() - start);
      return reply.detections.map(prediction => ({ ...prediction, bbox: [
        prediction.bbox[0] * frame.videoWidth / width,
        prediction.bbox[1] * frame.videoHeight / height,
        prediction.bbox[2] * frame.videoWidth / width,
        prediction.bbox[3] * frame.videoHeight / height
      ] }));
    } finally { this.inferring = false; }
  }

  private request(message: DetectorRequest, transfer: Transferable[], timeoutMs: number): Promise<DetectorReply> {
    return new Promise((resolve, reject) => {
      if (!this.worker) { reject(new Error('El motor no está disponible')); return; }
      const timeout = setTimeout(() => this.failWorker(new Error('El motor de análisis no respondió a tiempo')), timeoutMs);
      this.pending.set(message.id, { resolve, reject, timeout });
      try { this.worker.postMessage(message, transfer); }
      catch (error) { this.failWorker(error instanceof Error ? error : new Error(String(error))); }
    });
  }

  private failWorker(error: Error): void {
    this.errorMessage = error.message;
    this.status = 'error';
    this.releaseWorker(error);
  }

  private releaseWorker(error: Error): void {
    this.worker?.terminate();
    this.worker = null;
    for (const task of this.pending.values()) { clearTimeout(task.timeout); task.reject(error); }
    this.pending.clear();
  }

  public dispose(): void {
    this.releaseWorker(new Error('Análisis cancelado'));
    this.status = 'idle';
    this.backend = null;
    this.inferring = false;
    this.canvas = null;
  }
}
