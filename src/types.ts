export interface Point {
  x: number;
  y: number;
}

export type ExteriorSide = 'positive' | 'negative';

export interface LineConfiguration {
  a: Point;
  b: Point;
  exteriorSide: ExteriorSide;
}

export interface Detection {
  /** [x, y, width, height] in video pixel coordinates */
  bbox: [number, number, number, number];
  score: number;
  class: string;
}

export interface NormalizedDetection {
  /** [x, y, width, height] normalized to [0, 1] */
  bbox: [number, number, number, number];
  centroid: Point;
  score: number;
  class: string;
}

export interface Track {
  id: string;
  centroid: Point;
  bbox: [number, number, number, number];
  score: number;
  missedFrames: number;
  framesSeen: number;
}

export interface ExitEvent {
  eventType: 'dog_exit';
  trackId: string;
  timestamp: string;
  crossingId: string;
  confidence: number;
}

export type CameraStatus =
  | 'idle'
  | 'requesting'
  | 'active_rear'
  | 'active_front_fallback'
  | 'denied'
  | 'error';

export type DetectorStatus = 'idle' | 'loading' | 'ready' | 'error';

export type SurveillanceStatus = 'stopped' | 'loading' | 'active' | 'stalled' | 'paused_hidden';

export type AudioStatus = 'locked' | 'ready' | 'unavailable';

export interface BrotherPetGlobal {
  onExitEvent?: (event: ExitEvent) => void;
}

declare global {
  interface Window {
    brotherPet?: BrotherPetGlobal;
  }
}
