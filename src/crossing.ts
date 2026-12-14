import type { ExteriorSide, ExitEvent, LineConfiguration, Point, Track } from './types';

export type LogicalSide = 'interior' | 'exterior' | 'neutral';

export interface CrossingDetectorOptions {
  /** Half-width of hysteresis band around the line in normalized [0,1] coordinates. */
  hysteresisBand?: number;
  /** Duplicate suppression window per trackId in milliseconds. */
  suppressionWindowMs?: number;
  /** Optional UUID generator for deterministic testing. */
  createId?: () => string;
}

interface TrackCrossingState {
  committedSide: 'interior' | 'exterior' | null;
  committedPoint: Point | null;
  interiorFrames: number;
  exteriorFrames: number;
  returnPending: boolean;
  alertedInExterior: boolean;
}

const DEFAULT_HYSTERESIS_BAND = 0.025;
const DEFAULT_SUPPRESSION_WINDOW_MS = 5000;
const SEGMENT_ENDPOINT_MARGIN = 0.03;
const EPSILON = 1e-9;

function defaultUuidV4(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // Fallback RFC 4122 v4 generator
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Computes the signed perpendicular distance from point `p` to the infinite line through `a` and `b`.
 * Returns 0 if `a` and `b` are coincident.
 */
export function signedDistanceToLine(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.hypot(dx, dy);
  if (length < EPSILON) {
    return 0;
  }
  return (dx * (p.y - a.y) - dy * (p.x - a.x)) / length;
}

/**
 * Classifies which side of the line `p` lies on, applying a hysteresis deadband.
 */
export function classifyPointSide(
  p: Point,
  line: LineConfiguration,
  hysteresisBand: number = DEFAULT_HYSTERESIS_BAND
): LogicalSide {
  const dx = line.b.x - line.a.x;
  const dy = line.b.y - line.a.y;
  if (Math.hypot(dx, dy) < EPSILON) {
    return 'neutral';
  }

  const dist = signedDistanceToLine(p, line.a, line.b);
  if (Math.abs(dist) <= hysteresisBand) {
    return 'neutral';
  }

  const rawSide: ExteriorSide = dist > 0 ? 'positive' : 'negative';
  return rawSide === line.exteriorSide ? 'exterior' : 'interior';
}

/**
 * Extends segment `[a, b]` slightly at both endpoints by `margin` normalized units
 * so centroids brushing the edge of a doorway line still register.
 */
function extendSegment(a: Point, b: Point, margin: number): [Point, Point] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len < EPSILON || margin <= 0) {
    return [a, b];
  }
  const ux = (dx / len) * margin;
  const uy = (dy / len) * margin;
  return [
    { x: a.x - ux, y: a.y - uy },
    { x: b.x + ux, y: b.y + uy }
  ];
}

/**
 * Checks whether segment `p1 -> p2` intersects segment `a -> b`.
 * Uses orientation/cross-product tests with a small epsilon for boundary cases.
 */
export function segmentsIntersect(p1: Point, p2: Point, a: Point, b: Point): boolean {
  const d1 = cross(a, b, p1);
  const d2 = cross(a, b, p2);
  const d3 = cross(p1, p2, a);
  const d4 = cross(p1, p2, b);

  if (((d1 > EPSILON && d2 < -EPSILON) || (d1 < -EPSILON && d2 > EPSILON)) &&
      ((d3 > EPSILON && d4 < -EPSILON) || (d3 < -EPSILON && d4 > EPSILON))) {
    return true;
  }

  if (Math.abs(d1) <= EPSILON && onSegment(a, b, p1)) return true;
  if (Math.abs(d2) <= EPSILON && onSegment(a, b, p2)) return true;
  if (Math.abs(d3) <= EPSILON && onSegment(p1, p2, a)) return true;
  if (Math.abs(d4) <= EPSILON && onSegment(p1, p2, b)) return true;

  return false;
}

function cross(o: Point, a: Point, b: Point): number {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

function onSegment(a: Point, b: Point, p: Point): boolean {
  return (
    p.x >= Math.min(a.x, b.x) - EPSILON &&
    p.x <= Math.max(a.x, b.x) + EPSILON &&
    p.y >= Math.min(a.y, b.y) - EPSILON &&
    p.y <= Math.max(a.y, b.y) + EPSILON
  );
}

export class CrossingDetector {
  private readonly hysteresisBand: number;
  private suppressionWindowMs: number;
  private readonly createId: () => string;
  private readonly trackStates = new Map<string, TrackCrossingState>();
  private readonly suppressedUntil = new Map<string, number>();
  private confirmedEntries: string[] = [];
  private lastIgnoredReason: 'outside_segment' | 'suppressed' | null = null;

  public getConfirmedEntries(): readonly string[] {
    return this.confirmedEntries;
  }

  public getLastIgnoredReason(): 'outside_segment' | 'suppressed' | null {
    return this.lastIgnoredReason;
  }

  constructor(options: CrossingDetectorOptions = {}) {
    this.hysteresisBand = options.hysteresisBand ?? DEFAULT_HYSTERESIS_BAND;
    this.suppressionWindowMs = options.suppressionWindowMs ?? DEFAULT_SUPPRESSION_WINDOW_MS;
    this.createId = options.createId ?? defaultUuidV4;
  }

  public setSuppressionWindowMs(ms: number): void {
    this.suppressionWindowMs = Math.max(0, ms);
  }

  public getSuppressionWindowMs(): number {
    return this.suppressionWindowMs;
  }

  public getTrackState(trackId: string, nowMs = Date.now()): {
    side: 'interior' | 'exterior' | null;
    suppressionRemainingMs: number;
  } {
    return {
      side: this.trackStates.get(trackId)?.committedSide ?? null,
      suppressionRemainingMs: Math.max(0, (this.suppressedUntil.get(trackId) ?? 0) - nowMs)
    };
  }

  public reset(): void {
    this.confirmedEntries = [];
    this.lastIgnoredReason = null;
    this.trackStates.clear();
    this.suppressedUntil.clear();
  }

  /**
   * Evaluates active tracks against the configured line.
   * Only emits `dog_exit` when a track transitions from a committed `interior` side
   * to `exterior` AND its trajectory crosses the configured segment `[a, b]`.
   * Tracks that disappear from `activeTracks` are removed without inferring a crossing.
   */
  public evaluate(
    activeTracks: readonly Track[],
    line: LineConfiguration,
    nowMs: number = Date.now()
  ): ExitEvent[] {
    this.confirmedEntries = [];
    this.lastIgnoredReason = null;
    const activeIds = new Set(activeTracks.map((t) => t.id));

    // Prune lost tracks without inferring any crossing
    for (const trackId of this.trackStates.keys()) {
      if (!activeIds.has(trackId)) {
        this.trackStates.delete(trackId);
      }
    }

    const events: ExitEvent[] = [];

    for (const track of activeTracks) {
      // Preserve side history across brief missed frames; only evaluate when actually observed.
      if (track.missedFrames > 0) {
        continue;
      }

      const side = classifyPointSide(track.centroid, line, this.hysteresisBand);
      const prevState = this.trackStates.get(track.id);

      if (!prevState) {
        this.trackStates.set(track.id, {
          committedSide: side === 'neutral' ? null : side,
          committedPoint: side === 'neutral' ? null : { ...track.centroid },
          interiorFrames: side === 'interior' ? 1 : 0,
          exteriorFrames: side === 'exterior' ? 1 : 0,
          returnPending: false,
          alertedInExterior: false
        });
        continue;
      }

      if (side === 'neutral') {
        // Stay on previous committed side inside the hysteresis deadband
        continue;
      }

      if (prevState.committedSide === null) {
        prevState.committedSide = side;
        prevState.committedPoint = { ...track.centroid };
        prevState.interiorFrames = side === 'interior' ? 1 : 0;
        prevState.exteriorFrames = side === 'exterior' ? 1 : 0;
        continue;
      }

      if (prevState.committedSide === 'exterior' && side === 'interior') {
        prevState.returnPending = true;
        prevState.interiorFrames = 0;
      }
      if (side === 'interior') {
        prevState.exteriorFrames = 0;
        prevState.interiorFrames++;
        if (prevState.returnPending && prevState.interiorFrames >= 2) {
          this.suppressedUntil.delete(track.id);
          this.confirmedEntries.push(track.id);
          prevState.returnPending = false;
          prevState.alertedInExterior = false;
        }
        prevState.committedSide = 'interior';
        prevState.committedPoint = { ...track.centroid };
        continue;
      }

      // side === 'exterior'
      prevState.interiorFrames = 0;
      prevState.returnPending = false;
      prevState.exteriorFrames++;

      const transitionedFromInterior = prevState.committedSide === 'interior';
      const [extA, extB] = extendSegment(line.a, line.b, SEGMENT_ENDPOINT_MARGIN);
      const crossedSegment =
        transitionedFromInterior &&
        prevState.committedPoint !== null &&
        segmentsIntersect(prevState.committedPoint, track.centroid, extA, extB);

      prevState.committedSide = 'exterior';
      prevState.committedPoint = { ...track.centroid };

      if (!prevState.alertedInExterior && (crossedSegment || prevState.exteriorFrames >= 2)) {
        const suppressUntil = this.suppressedUntil.get(track.id) ?? 0;
        if (nowMs >= suppressUntil) {
          this.suppressedUntil.set(track.id, nowMs + this.suppressionWindowMs);
          prevState.alertedInExterior = true;
          events.push({
            eventType: 'dog_exit',
            trackId: track.id,
            timestamp: new Date(nowMs).toISOString(),
            crossingId: this.createId(),
            confidence: Number(track.score.toFixed(4))
          });
        } else {
          this.lastIgnoredReason = 'suppressed';
        }
      } else if (transitionedFromInterior && !crossedSegment) {
        this.lastIgnoredReason = 'outside_segment';
      }
    }

    return events;
  }
}
