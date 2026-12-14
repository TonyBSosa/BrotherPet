import type { Detection, DetectorStatus, LineConfiguration } from './types';
import type { DetectorReply, DetectorRequest, InferenceBackend, ModelBase, ResolvedBackend } from './detector-protocol';
export type { InferenceBackend, ModelBase, ResolvedBackend } from './detector-protocol';

export interface SourceCrop {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export function computeLineRoi(
  line: LineConfiguration | undefined,
  videoWidth: number,
  videoHeight: number
): SourceCrop {
  if (!line || videoWidth <= 0 || videoHeight <= 0) {
    return { sx: 0, sy: 0, sw: videoWidth, sh: videoHeight };
  }
  const minX = Math.min(line.a.x, line.b.x);
  const maxX = Math.max(line.a.x, line.b.x);
  const minY = Math.min(line.a.y, line.b.y);
  const maxY = Math.max(line.a.y, line.b.y);

  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const targetW = Math.min(1, Math.max(0.62, maxX - minX + 0.36));
  const targetH = Math.min(1, Math.max(0.62, maxY - minY + 0.44));

  let x1 = Math.max(0, cx - targetW / 2);
  let y1 = Math.max(0, cy - targetH / 2);
  let x2 = Math.min(1, x1 + targetW);
  let y2 = Math.min(1, y1 + targetH);
  x1 = Math.max(0, x2 - targetW);
  y1 = Math.max(0, y2 - targetH);

  if ((x2 - x1) * (y2 - y1) >= 0.85) {
    return { sx: 0, sy: 0, sw: videoWidth, sh: videoHeight };
  }

  const sx = Math.max(0, Math.round(x1 * videoWidth));
  const sy = Math.max(0, Math.round(y1 * videoHeight));
  const sw = Math.max(1, Math.min(videoWidth - sx, Math.round((x2 - x1) * videoWidth)));
  const sh = Math.max(1, Math.min(videoHeight - sy, Math.round((y2 - y1) * videoHeight)));
  return { sx, sy, sw, sh };
}

export interface DetectorMetrics {
  status: DetectorStatus;
  backend: ResolvedBackend | null;
  modelBase: ModelBase;
  loadTimeMs: number | null;
  lastInferenceMs: number | null;
  errorMessage: string | null;
}

export class DogDetector {
  private worker: Worker | null = null;
  private status: DetectorStatus = 'idle';
  private backend: ResolvedBackend | null = null;
  private modelBase: ModelBase = 'lite_mobilenet_v2';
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
    return { status: this.status, backend: this.backend, modelBase: this.modelBase,
      loadTimeMs: this.loadTimeMs, lastInferenceMs: this.lastInferenceMs, errorMessage: this.errorMessage };
  }
  public isReady(): boolean { return this.status === 'ready' && this.worker !== null; }
  public isInferring(): boolean { return this.inferring; }

  public async load(preferred: InferenceBackend = 'wasm', modelBase: ModelBase = 'lite_mobilenet_v2'): Promise<void> {
    if (this.isReady()) return;
    if (this.loadPromise) return this.loadPromise;
    this.status = 'loading';
    this.errorMessage = null;
    this.modelBase = modelBase;
    this.loadPromise = this.initialize(preferred, modelBase);
    try { await this.loadPromise; } finally { this.loadPromise = null; }
  }

  private async initialize(preferred: InferenceBackend, modelBase: ModelBase): Promise<void> {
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
      const ready = await this.request({ id: ++this.sequence, type: 'load', backend: preferred, modelBase }, [], 120000);
      if (ready.type !== 'ready') throw new Error('Respuesta de carga inválida');
      this.backend = ready.backend;
      this.modelBase = ready.modelBase ?? modelBase;
      this.loadTimeMs = Math.round(performance.now() - started);
      this.status = 'ready';
    } catch (error) {
      this.failWorker(error instanceof Error ? error : new Error(String(error)));
      throw error;
    }
  }

  public async switchBackend(backend: InferenceBackend, modelBase: ModelBase = this.modelBase): Promise<void> {
    if (this.inferring) throw new Error('Detén el análisis antes de cambiar el motor');
    this.dispose();
    await this.load(backend, modelBase);
  }

  public async detect(frame: HTMLVideoElement, roiLine?: LineConfiguration): Promise<Detection[]> {
    if (!this.isReady() || this.inferring || frame.readyState < 2 || !frame.videoWidth || !frame.videoHeight) return [];
    this.inferring = true;
    const start = performance.now();
    try {
      const crop = computeLineRoi(roiLine, frame.videoWidth, frame.videoHeight);
      const targetMaxSide = this.backend === 'webgl' ? 384 : 320;
      const scale = Math.min(1, targetMaxSide / Math.max(crop.sw, crop.sh));
      const width = Math.max(1, Math.round(crop.sw * scale));
      const height = Math.max(1, Math.round(crop.sh * scale));
      const reply = await this.dispatchFrame(frame, crop, width, height);
      if (reply.type !== 'detections') throw new Error('Respuesta de detección inválida');
      this.lastInferenceMs = Math.round(performance.now() - start);
      return reply.detections.map(prediction => ({ ...prediction, bbox: [
        crop.sx + prediction.bbox[0] * crop.sw / width,
        crop.sy + prediction.bbox[1] * crop.sh / height,
        prediction.bbox[2] * crop.sw / width,
        prediction.bbox[3] * crop.sh / height
      ] }));
    } finally { this.inferring = false; }
  }

  private async dispatchFrame(
    frame: HTMLVideoElement,
    crop: SourceCrop,
    width: number,
    height: number
  ): Promise<DetectorReply> {
    if (typeof createImageBitmap === 'function' && typeof OffscreenCanvas !== 'undefined') {
      try {
        const bitmap = await createImageBitmap(frame, crop.sx, crop.sy, crop.sw, crop.sh, {
          resizeWidth: width,
          resizeHeight: height,
          resizeQuality: 'low'
        });
        return await this.request({ id: ++this.sequence, type: 'detectBitmap', bitmap, width, height }, [bitmap], 20000);
      } catch {
        // Fall back to 2D canvas readback if createImageBitmap fails on this source.
      }
    }
    this.canvas ??= document.createElement('canvas');
    if (this.canvas.width !== width) this.canvas.width = width;
    if (this.canvas.height !== height) this.canvas.height = height;
    const ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('No se pudo capturar la imagen para analizar');
    ctx.drawImage(frame, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, width, height);
    const pixels = ctx.getImageData(0, 0, width, height).data.buffer as ArrayBuffer;
    return this.request({ id: ++this.sequence, type: 'detect', pixels, width, height }, [pixels], 20000);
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
