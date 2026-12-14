import type { Detection } from './types';
export type ResolvedBackend = 'wasm' | 'webgl' | 'cpu';
export type InferenceBackend = 'auto' | ResolvedBackend;
export type ModelBase = 'lite_mobilenet_v2' | 'mobilenet_v2';
export type DetectorRequest =
  | { id: number; type: 'load'; backend: InferenceBackend; modelBase?: ModelBase }
  | { id: number; type: 'detect'; pixels: ArrayBuffer; width: number; height: number }
  | { id: number; type: 'detectBitmap'; bitmap: ImageBitmap; width: number; height: number };
export type DetectorReply =
  | { id: number; type: 'ready'; backend: ResolvedBackend; modelBase: ModelBase }
  | { id: number; type: 'detections'; detections: Detection[] }
  | { id: number; type: 'error'; message: string };
