import type { Detection, NormalizedDetection, Point, Track } from './types';

export interface CentroidTrackerOptions {
  /** Maximum Euclidean distance in normalized [0,1] coordinates to associate a detection with an existing track. */
  maxNormalizedDistance?: number;
  /** Number of consecutive missed frames before discarding a track. */
  maxMissedFrames?: number;
  /** Minimum detection confidence score for `dog` class. */
  minScore?: number;
}

const DEFAULT_MAX_DISTANCE = 0.22;
const DEFAULT_MAX_MISSED_FRAMES = 2;
const DEFAULT_MIN_SCORE = 0.35;
// A wider gate helps fast motion only after establishing a single continuously visible dog.
// This is a positional heuristic, not individual animal identification.
const SINGLE_DOG_FAST_DISTANCE = 0.4;

export function normalizeDogDetections(
  detections: readonly Detection[],
  frameWidth: number,
  frameHeight: number,
  minScore: number = DEFAULT_MIN_SCORE
): NormalizedDetection[] {
  if (frameWidth <= 0 || frameHeight <= 0) {
    return [];
  }

  const result: NormalizedDetection[] = [];
  for (const det of detections) {
    if (det.class !== 'dog' || det.score < minScore) {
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

export class CentroidTracker {
  private readonly maxNormalizedDistance: number;
  private readonly maxMissedFrames: number;
  private readonly minScore: number;
  private nextId = 1;
  private tracks: Track[] = [];

  constructor(options: CentroidTrackerOptions = {}) {
    this.maxNormalizedDistance = options.maxNormalizedDistance ?? DEFAULT_MAX_DISTANCE;
    this.maxMissedFrames = options.maxMissedFrames ?? DEFAULT_MAX_MISSED_FRAMES;
    this.minScore = options.minScore ?? DEFAULT_MIN_SCORE;
  }

  public reset(): void {
    this.tracks = [];
    this.nextId = 1;
  }

  public getTracks(): readonly Track[] {
    return this.tracks;
  }

  /**
   * Updates tracks using one-to-one greedy nearest-centroid matching.
   * Non-dog detections are ignored. Lost tracks are discarded without ID reuse.
   */
  public update(
    detections: readonly Detection[],
    frameWidth: number,
    frameHeight: number
  ): Track[] {
    const dogDetections = normalizeDogDetections(detections, frameWidth, frameHeight, this.minScore);

    if (this.tracks.length === 0) {
      this.tracks = dogDetections.map((det) => this.createTrack(det));
      return this.tracks;
    }

    interface CandidatePair {
      trackIndex: number;
      detIndex: number;
      distance: number;
    }

    const pairs: CandidatePair[] = [];
    for (let ti = 0; ti < this.tracks.length; ti++) {
      for (let di = 0; di < dogDetections.length; di++) {
        const distance = euclideanDistance(this.tracks[ti].centroid, dogDetections[di].centroid);
        const singleEstablishedDog = this.tracks.length === 1 && dogDetections.length === 1 &&
          this.tracks[ti].missedFrames === 0 && this.tracks[ti].framesSeen >= 2;
        const distanceLimit = singleEstablishedDog
          ? Math.max(this.maxNormalizedDistance, SINGLE_DOG_FAST_DISTANCE)
          : this.maxNormalizedDistance;
        if (distance <= distanceLimit) {
          pairs.push({ trackIndex: ti, detIndex: di, distance });
        }
      }
    }

    pairs.sort((a, b) => a.distance - b.distance);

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
      updatedTracks.push({
        id: prev.id,
        centroid: det.centroid,
        bbox: det.bbox,
        score: det.score,
        missedFrames: 0,
        framesSeen: prev.framesSeen + 1
      });
    }

    // Keep unmatched tracks only if within maxMissedFrames
    for (let ti = 0; ti < this.tracks.length; ti++) {
      if (matchedTracks.has(ti)) {
        continue;
      }
      const missed = this.tracks[ti].missedFrames + 1;
      if (missed <= this.maxMissedFrames) {
        updatedTracks.push({
          ...this.tracks[ti],
          missedFrames: missed
        });
      }
    }

    // Create new tracks for unmatched detections
    for (let di = 0; di < dogDetections.length; di++) {
      if (matchedDets.has(di)) {
        continue;
      }
      updatedTracks.push(this.createTrack(dogDetections[di]));
    }

    this.tracks = updatedTracks;
    return this.tracks;
  }

  private createTrack(det: NormalizedDetection): Track {
    const id = `dog-${this.nextId++}`;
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
