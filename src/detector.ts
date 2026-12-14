import * as tf from '@tensorflow/tfjs';
import * as cocoSsd from '@tensorflow-models/coco-ssd';
import type { Detection, DetectorStatus } from './types';

export type InferenceBackend = 'webgl' | 'cpu';

export interface DetectorMetrics {
  status: DetectorStatus;
  backend: InferenceBackend | null;
  loadTimeMs: number | null;
  lastInferenceMs: number | null;
  errorMessage: string | null;
}

export class DogDetector {
  private model: cocoSsd.ObjectDetection | null = null;
  private status: DetectorStatus = 'idle';
  private backend: InferenceBackend | null = null;
  private loadTimeMs: number | null = null;
  private lastInferenceMs: number | null = null;
  private errorMessage: string | null = null;
  private inferring = false;
  private loadPromise: Promise<void> | null = null;

  public getMetrics(): DetectorMetrics {
    return {
      status: this.status,
      backend: this.backend,
      loadTimeMs: this.loadTimeMs,
      lastInferenceMs: this.lastInferenceMs,
      errorMessage: this.errorMessage
    };
  }

  public isReady(): boolean {
    return this.status === 'ready' && this.model !== null;
  }

  public isInferring(): boolean {
    return this.inferring;
  }

  public async load(preferredBackend: InferenceBackend = 'webgl'): Promise<void> {
    if (this.model && this.status === 'ready') {
      return;
    }
    if (this.loadPromise) {
      return this.loadPromise;
    }

    this.status = 'loading';
    this.errorMessage = null;

    this.loadPromise = (async () => {
      const start = performance.now();
      try {
        this.backend = await this.initBackend(preferredBackend);
        this.model = await cocoSsd.load({ base: 'lite_mobilenet_v2' });
        this.loadTimeMs = Math.round(performance.now() - start);
        this.status = 'ready';
      } catch (err) {
        this.status = 'error';
        this.errorMessage = err instanceof Error ? err.message : String(err);
        throw err;
      } finally {
        this.loadPromise = null;
      }
    })();

    return this.loadPromise;
  }

  public async switchBackend(backend: InferenceBackend): Promise<void> {
    this.backend = await this.initBackend(backend);
  }

  public async detect(frame: HTMLVideoElement): Promise<Detection[]> {
    if (!this.model || this.status !== 'ready') {
      return [];
    }
    if (this.inferring) {
      return [];
    }
    if (frame.readyState < 2 || frame.videoWidth === 0 || frame.videoHeight === 0) {
      return [];
    }

    this.inferring = true;
    const start = performance.now();
    try {
      // Use the same confidence floor as the tracker; the model's implicit default is higher.
      const predictions = await this.model.detect(frame, 20, 0.35);
      this.lastInferenceMs = Math.round(performance.now() - start);
      return predictions.map((pred) => ({
        bbox: [pred.bbox[0], pred.bbox[1], pred.bbox[2], pred.bbox[3]],
        score: pred.score,
        class: pred.class
      }));
    } finally {
      this.inferring = false;
    }
  }

  public dispose(): void {
    if (this.model) {
      this.model.dispose();
      this.model = null;
    }
    this.status = 'idle';
    this.inferring = false;
  }

  private async initBackend(preferred: InferenceBackend): Promise<InferenceBackend> {
    if (preferred === 'webgl') {
      try {
        const ok = await tf.setBackend('webgl');
        await tf.ready();
        if (ok && tf.getBackend() === 'webgl') {
          return 'webgl';
        }
      } catch {
        // Fall through to CPU
      }
    }

    await tf.setBackend('cpu');
    await tf.ready();
    return 'cpu';
  }
}
