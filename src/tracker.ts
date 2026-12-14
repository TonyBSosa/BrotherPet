import type { Detection, NormalizedDetection, Point, Track } from './types';

export interface CentroidTrackerOptions {
  /** Maximum Euclidean distance in normalized [0,1] coordinates to associate a detection with an existing track. */
  maxNormalizedDistance?: number;
  /** Number of consecutive missed frames before discarding a track. */
  maxMissedFrames?: number;
  /** Minimum detection confidence score to start a new `dog` track (and fallback for `continueMinScore`). */
  minScore?: number;
  /** Minimum detection confidence score to continue an existing `dog` track (hysteresis). */
  continueMinScore?: number;
}

const DEFAULT_MAX_DISTANCE = 0.24;
const DEFAULT_MAX_MISSED_FRAMES = 4;
const DEFAULT_MIN_SCORE = 0.35;
const DEFAULT_CONTINUE_MIN_SCORE = 0.20;
const MIN_IOU_ASSOCIATION = 0.25;
const QUADRUPED_LOOKALIKE_CLASSES = new Set(['cat', 'bear', 'sheep', 'cow', 'horse']);
const QUADRUPED_CONTINUE_MIN_SCORE = 0.25;
const QUADRUPED_MAX_DISTANCE = 0.16;
// A wider gate helps fast motion only after establishing a single continuously visible dog.
// This is a positional heuristic, not individual animal identification.
const SINGLE_DOG_FAST_DISTANCE = 0.45;
const VELOCITY_EMA_ALPHA = 0.65;

export function normalizeDogDetections(
  detections: readonly Detection[],
  frameWidth: number,
  frameHeight: number,
  minScore: number = DEFAULT_MIN_SCORE
): NormalizedDetection[] {
  return normalizeDetectionsByClass(detections, frameWidth, frameHeight, minScore, (cls) => cls === 'dog');
}

function normalizeDetectionsByClass(
  detections: readonly Detection[],
  frameWidth: number,
  frameHeight: number,
  minScore: number,
  acceptClass: (cls: string) => boolean
): NormalizedDetection[] {
  if (frameWidth <= 0 || frameHeight <= 0) {
    return [];
  }

  const result: NormalizedDetection[] = [];
  for (const det of detections) {
    if (!acceptClass(det.class) || det.score < minScore) {
      continue;
    }
    const [x, y, w, h] = det.bbox;
    const nx = x / frameWidth;
    const ny = y / frameHeight;
    const nw = w / frameWidth;
    const nh = h / frameHeight;
    result.push({
      bbox: [nx, ny, nw, nh],
      centroid: {
        x: nx + nw / 2,
        y: ny + nh / 2
      },
      score: det.score,
      class: det.class
    });
  }
  return result;
}

export function euclideanDistance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function computeIoU(
  a: readonly [number, number, number, number],
  b: readonly [number, number, number, number]
): number {
  const x1 = Math.max(a[0], b[0]);
  const y1 = Math.max(a[1], b[1]);
  const x2 = Math.min(a[0] + a[2], b[0] + b[2]);
  const y2 = Math.min(a[1] + a[3], b[1] + b[3]);
  const iw = Math.max(0, x2 - x1);
  const ih = Math.max(0, y2 - y1);
  const inter = iw * ih;
  if (inter <= 0) return 0;
  const union = a[2] * a[3] + b[2] * b[3] - inter;
  return union > 0 ? inter / union : 0;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export class CentroidTracker {
  private readonly maxNormalizedDistance: number;
  private readonly maxMissedFrames: number;
  private readonly minScore: number;
  private readonly continueMinScore: number;
  private nextId = 1;
  private tracks: Track[] = [];
  private readonly velocities = new Map<string, Point>();

  constructor(options: CentroidTrackerOptions = {}) {
    this.maxNormalizedDistance = options.maxNormalizedDistance ?? DEFAULT_MAX_DISTANCE;
    this.maxMissedFrames = options.maxMissedFrames ?? DEFAULT_MAX_MISSED_FRAMES;
    this.minScore = options.minScore ?? DEFAULT_MIN_SCORE;
    this.continueMinScore = options.continueMinScore ?? Math.min(this.minScore, DEFAULT_CONTINUE_MIN_SCORE);
  }

  public reset(): void {
    this.tracks = [];
    this.velocities.clear();
    this.nextId = 1;
  }

  public getTracks(): readonly Track[] {
    return this.tracks;
  }

  /**
   * Updates tracks using velocity-predicted nearest-centroid + IoU matching and
   * dual-threshold score hysteresis. Non-dog detections are ignored.
   */
  public update(
    detections: readonly Detection[],
    frameWidth: number,
    frameHeight: number
  ): Track[] {
    const dogDetections = normalizeDogDetections(detections, frameWidth, frameHeight, this.continueMinScore);

    if (this.tracks.length === 0) {
      this.tracks = dogDetections
        .filter((det) => det.score >= this.minScore)
        .map((det) => this.createTrack(det));
      return this.tracks;
    }

    interface CandidatePair {
      trackIndex: number;
      detIndex: number;
      cost: number;
    }

    const pairs: CandidatePair[] = [];
    for (let ti = 0; ti < this.tracks.length; ti++) {
      const track = this.tracks[ti];
      const predicted = this.predictCentroid(track);
      const singleEstablishedDog =
        this.tracks.length === 1 &&
        dogDetections.length === 1 &&
        track.missedFrames === 0 &&
        track.framesSeen >= 2;
      const distanceLimit = singleEstablishedDog
        ? Math.max(this.maxNormalizedDistance, SINGLE_DOG_FAST_DISTANCE)
        : this.maxNormalizedDistance;

      for (let di = 0; di < dogDetections.length; di++) {
        const det = dogDetections[di];
        const distance = Math.min(
          euclideanDistance(predicted, det.centroid),
          euclideanDistance(track.centroid, det.centroid)
        );
        const iou = computeIoU(track.bbox, det.bbox);
        if (distance <= distanceLimit || iou >= MIN_IOU_ASSOCIATION) {
          pairs.push({
            trackIndex: ti,
            detIndex: di,
            cost: distance - iou * 0.15
          });
        }
      }
    }

    pairs.sort((a, b) => a.cost - b.cost);

    const matchedTracks = new Set<number>();
    const matchedDets = new Set<number>();
    const updatedTracks: Track[] = [];

    for (const pair of pairs) {
      if (matchedTracks.has(pair.trackIndex) || matchedDets.has(pair.detIndex)) {
        continue;
      }
      matchedTracks.add(pair.trackIndex);
      matchedDets.add(pair.detIndex);

      const prev = this.tracks[pair.trackIndex];
      const det = dogDetections[pair.detIndex];
      this.recordMatch(prev, det, updatedTracks);
    }

    // Fallback: continue established dog tracks if COCO-SSD flickers to a quadruped lookalike
    const lookalikeDetections = normalizeDetectionsByClass(
      detections,
      frameWidth,
      frameHeight,
      QUADRUPED_CONTINUE_MIN_SCORE,
      (cls) => QUADRUPED_LOOKALIKE_CLASSES.has(cls)
    );
    if (lookalikeDetections.length > 0) {
      const lookalikePairs: CandidatePair[] = [];
      for (let ti = 0; ti < this.tracks.length; ti++) {
        if (matchedTracks.has(ti)) continue;
        const track = this.tracks[ti];
        if (track.framesSeen < 2) continue;
        const predicted = this.predictCentroid(track);
        for (let di = 0; di < lookalikeDetections.length; di++) {
          const det = lookalikeDetections[di];
          const distance = euclideanDistance(predicted, det.centroid);
          const iou = computeIoU(track.bbox, det.bbox);
          if (distance <= QUADRUPED_MAX_DISTANCE || iou >= MIN_IOU_ASSOCIATION) {
            lookalikePairs.push({ trackIndex: ti, detIndex: di, cost: distance - iou * 0.15 });
          }
        }
      }
      lookalikePairs.sort((a, b) => a.cost - b.cost);
      const matchedLookalikes = new Set<number>();
      for (const pair of lookalikePairs) {
        if (matchedTracks.has(pair.trackIndex) || matchedLookalikes.has(pair.detIndex)) continue;
        matchedTracks.add(pair.trackIndex);
        matchedLookalikes.add(pair.detIndex);
        this.recordMatch(this.tracks[pair.trackIndex], lookalikeDetections[pair.detIndex], updatedTracks);
      }
    }

    // Keep unmatched tracks only if within maxMissedFrames
    for (let ti = 0; ti < this.tracks.length; ti++) {
      if (matchedTracks.has(ti)) {
        continue;
      }
      const prev = this.tracks[ti];
      const missed = prev.missedFrames + 1;
      if (missed <= this.maxMissedFrames) {
        updatedTracks.push({
          ...prev,
          missedFrames: missed
        });
      } else {
        this.velocities.delete(prev.id);
      }
    }

    // Create new tracks only for detections meeting the birth confidence threshold
    for (let di = 0; di < dogDetections.length; di++) {
      if (matchedDets.has(di)) {
        continue;
      }
      const det = dogDetections[di];
      if (det.score < this.minScore) {
        continue;
      }
      updatedTracks.push(this.createTrack(det));
    }

    this.tracks = updatedTracks;
    return this.tracks;
  }

  private recordMatch(prev: Track, det: NormalizedDetection, updatedTracks: Track[]): void {
    const stepSpan = Math.max(1, prev.missedFrames + 1);
    const rawVx = (det.centroid.x - prev.centroid.x) / stepSpan;
    const rawVy = (det.centroid.y - prev.centroid.y) / stepSpan;
    const prevVel = this.velocities.get(prev.id);
    const velocity: Point = prevVel && prev.framesSeen >= 2
      ? {
          x: prevVel.x * (1 - VELOCITY_EMA_ALPHA) + rawVx * VELOCITY_EMA_ALPHA,
          y: prevVel.y * (1 - VELOCITY_EMA_ALPHA) + rawVy * VELOCITY_EMA_ALPHA
        }
      : { x: rawVx, y: rawVy };
    this.velocities.set(prev.id, velocity);

    updatedTracks.push({
      id: prev.id,
      centroid: det.centroid,
      bbox: det.bbox,
      score: det.score,
      missedFrames: 0,
      framesSeen: prev.framesSeen + 1
    });
  }

  private predictCentroid(track: Track): Point {
    if (track.framesSeen < 2) {
      return track.centroid;
    }
    const vel = this.velocities.get(track.id);
    if (!vel) {
      return track.centroid;
    }
    const effectiveSteps = track.missedFrames === 0
      ? 1
      : 1 + Math.min(track.missedFrames, 3) * 0.75;
    return {
      x: clamp01(track.centroid.x + vel.x * effectiveSteps),
      y: clamp01(track.centroid.y + vel.y * effectiveSteps)
    };
  }

  private createTrack(det: NormalizedDetection): Track {
    const id = `dog-${this.nextId++}`;
    this.velocities.set(id, { x: 0, y: 0 });
    return {
      id,
      centroid: det.centroid,
      bbox: det.bbox,
      score: det.score,
      missedFrames: 0,
      framesSeen: 1
    };
  }
}
