import * as tf from '@tensorflow/tfjs';
import * as cocoSsd from '@tensorflow-models/coco-ssd';
import { setWasmPaths, setThreadsCount } from '@tensorflow/tfjs-backend-wasm';
import wasmBinary from '@tensorflow/tfjs-backend-wasm/dist/tfjs-backend-wasm.wasm?url';
import wasmSimdBinary from '@tensorflow/tfjs-backend-wasm/dist/tfjs-backend-wasm-simd.wasm?url';
import wasmThreadedBinary from '@tensorflow/tfjs-backend-wasm/dist/tfjs-backend-wasm-threaded-simd.wasm?url';
import type { DetectorReply, DetectorRequest, InferenceBackend } from './detector-protocol';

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

async function initializeBackend(preferred: InferenceBackend): Promise<InferenceBackend> {
  if (preferred === 'webgl') {
    try {
      if (await tf.setBackend('webgl')) { await tf.ready(); return 'webgl'; }
    } catch { /* Use WASM in workers without WebGL. */ }
  }
  const selected = preferred === 'cpu' ? 'cpu' : 'wasm';
  if (!await tf.setBackend(selected)) throw new Error(`No se pudo inicializar ${selected}`);
  await tf.ready();
  return selected;
}

worker.onmessage = async ({ data }) => {
  try {
    if (data.type === 'load') {
      const backend = await initializeBackend(data.backend);
      model = await cocoSsd.load({ base: 'lite_mobilenet_v2' });
      worker.postMessage({ id: data.id, type: 'ready', backend });
    } else {
      if (!model) throw new Error('El modelo todavía no está cargado');
      const frame = new ImageData(new Uint8ClampedArray(data.pixels), data.width, data.height);
      const detections = await model.detect(frame, 20, 0.35);
      worker.postMessage({ id: data.id, type: 'detections', detections });
    }
  } catch (error) {
    worker.postMessage({ id: data.id, type: 'error', message: error instanceof Error ? error.message : String(error) });
  }
};
