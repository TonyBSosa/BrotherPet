import { afterEach, expect, it, vi } from 'vitest';
import { DogDetector } from '../src/detector';
import type { DetectorRequest, DetectorReply } from '../src/detector-protocol';

class FakeWorker {
  static instances: FakeWorker[] = [];
  onmessage: ((event: MessageEvent<DetectorReply>) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  terminated = false;
  holdDetection = false;
  lastRequest: DetectorRequest | null = null;
  constructor() { FakeWorker.instances.push(this); }
  terminate() { this.terminated = true; }
  postMessage(request: DetectorRequest) {
    this.lastRequest = request;
    if (request.type === 'detect' && this.holdDetection) return;
    const reply: DetectorReply = request.type === 'load'
      ? {
          id: request.id,
          type: 'ready',
          backend: request.backend === 'auto' ? 'webgl' : request.backend,
          modelBase: request.modelBase ?? 'lite_mobilenet_v2'
        }
      : { id: request.id, type: 'detections', detections: [{ bbox: [10, 20, 30, 40], score: .9, class: 'dog' }] };
    queueMicrotask(() => this.onmessage?.({ data: reply } as MessageEvent<DetectorReply>));
  }
}

function setup() {
  FakeWorker.instances = [];
  vi.stubGlobal('Worker', FakeWorker);
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => ({
    drawImage: vi.fn(), getImageData: () => ({ data: new Uint8ClampedArray(320 * 240 * 4) })
  }) }) });
}
afterEach(() => vi.unstubAllGlobals());

it('transfers a reduced frame and rescales worker boxes to video coordinates', async () => {
  setup();
  const detector = new DogDetector();
  await detector.load();
  expect(detector.getMetrics().backend).toBe('wasm');
  const detections = await detector.detect({ readyState: 2, videoWidth: 640, videoHeight: 480 } as HTMLVideoElement);
  expect(FakeWorker.instances[0].lastRequest).toMatchObject({ type: 'detect', width: 320, height: 240 });
  expect(detections[0].bbox).toEqual([20, 40, 60, 80]);
  detector.dispose();
  expect(FakeWorker.instances[0].terminated).toBe(true);
});

it('cancels a pending inference by terminating its worker, then can load again', async () => {
  setup();
  const detector = new DogDetector();
  await detector.load();
  FakeWorker.instances[0].holdDetection = true;
  const pending = detector.detect({ readyState: 2, videoWidth: 640, videoHeight: 480 } as HTMLVideoElement);
  const rejected = expect(pending).rejects.toThrow('Análisis cancelado');
  expect(detector.isInferring()).toBe(true);
  detector.dispose();
  await rejected;
  await detector.load();
  expect(detector.isReady()).toBe(true);
  expect(FakeWorker.instances).toHaveLength(2);
  detector.dispose();
});
