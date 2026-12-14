import type { Detection } from './types';
export type InferenceBackend = 'wasm' | 'webgl' | 'cpu';
export type DetectorRequest =
  | { id: number; type: 'load'; backend: InferenceBackend }
  | { id: number; type: 'detect'; pixels: ArrayBuffer; width: number; height: number };
export type DetectorReply =
  | { id: number; type: 'ready'; backend: InferenceBackend }
  | { id: number; type: 'detections'; detections: Detection[] }
  | { id: number; type: 'error'; message: string };
