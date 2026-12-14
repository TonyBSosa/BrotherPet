import * as tf from '@tensorflow/tfjs';
import * as cocoSsd from '@tensorflow-models/coco-ssd';
import { setWasmPaths, setThreadsCount } from '@tensorflow/tfjs-backend-wasm';
import wasmBinary from '@tensorflow/tfjs-backend-wasm/dist/tfjs-backend-wasm.wasm?url';
import wasmSimdBinary from '@tensorflow/tfjs-backend-wasm/dist/tfjs-backend-wasm-simd.wasm?url';
import wasmThreadedBinary from '@tensorflow/tfjs-backend-wasm/dist/tfjs-backend-wasm-threaded-simd.wasm?url';
import type { DetectorReply, DetectorRequest, InferenceBackend, ModelBase, ResolvedBackend } from './detector-protocol';

const WORKER_MIN_SCORE = 0.20;

const worker = self as unknown as {
  onmessage: ((event: MessageEvent<DetectorRequest>) => void) | null;
  postMessage: (reply: DetectorReply) => void;
};
let model: cocoSsd.ObjectDetection | null = null;
setWasmPaths({
  'tfjs-backend-wasm.wasm': wasmBinary,
  'tfjs-backend-wasm-simd.wasm': wasmSimdBinary,
  'tfjs-backend-wasm-threaded-simd.wasm': wasmThreadedBinary
});
setThreadsCount(1);

async function tryWebglBackend(): Promise<boolean> {
  if (typeof OffscreenCanvas === 'undefined') {
    return false;
  }
  try {
    if (!await tf.setBackend('webgl')) return false;
    await tf.ready();
    // Verify WebGL shader compilation and readback actually work inside this worker.
    tf.tidy(() => {
      const probe = tf.zeros([1, 2, 2, 3]).add(1);
      probe.dataSync();
    });
    return true;
  } catch {
    return false;
  }
}

async function initializeBackend(preferred: InferenceBackend): Promise<ResolvedBackend> {
  if (preferred === 'auto' || preferred === 'webgl') {
    if (await tryWebglBackend()) {
      return 'webgl';
    }
  }
  const selected: ResolvedBackend = preferred === 'cpu' ? 'cpu' : 'wasm';
  if (await tf.setBackend(selected)) {
    await tf.ready();
    return selected;
  }
  if (selected !== 'cpu' && await tf.setBackend('cpu')) {
    await tf.ready();
    return 'cpu';
  }
  throw new Error(`No se pudo inicializar ${selected}`);
}

async function warmupModel(loaded: cocoSsd.ObjectDetection): Promise<void> {
  const dummy = tf.zeros([300, 300, 3], 'int32') as tf.Tensor3D;
  try {
    await loaded.detect(dummy, 1, 0.9);
  } finally {
    dummy.dispose();
  }
}

worker.onmessage = async ({ data }) => {
  try {
    if (data.type === 'load') {
      const backend = await initializeBackend(data.backend);
      const modelBase: ModelBase = data.modelBase ?? 'lite_mobilenet_v2';
      model = await cocoSsd.load({ base: modelBase });
      await warmupModel(model);
      worker.postMessage({ id: data.id, type: 'ready', backend, modelBase });
    } else if (data.type === 'detectBitmap') {
      if (!model) throw new Error('El modelo todavía no está cargado');
      const tensor = tf.browser.fromPixels(data.bitmap);
      data.bitmap.close();
      try {
        const detections = await model.detect(tensor, 20, WORKER_MIN_SCORE);
        worker.postMessage({ id: data.id, type: 'detections', detections });
      } finally {
        tensor.dispose();
      }
    } else {
      if (!model) throw new Error('El modelo todavía no está cargado');
      const frame = new ImageData(new Uint8ClampedArray(data.pixels), data.width, data.height);
      const detections = await model.detect(frame, 20, WORKER_MIN_SCORE);
      worker.postMessage({ id: data.id, type: 'detections', detections });
    }
  } catch (error) {
    if (data.type === 'detectBitmap') {
      try { data.bitmap.close(); } catch { /* Already closed. */ }
    }
    worker.postMessage({ id: data.id, type: 'error', message: error instanceof Error ? error.message : String(error) });
  }
};
