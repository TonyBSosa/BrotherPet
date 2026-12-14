import { describe, expect, it } from 'vitest';
import { CrossingDetector } from '../src/crossing';
import { CentroidTracker } from '../src/tracker';
import { centeredLine, directions } from '../src/overlay';
import type { Detection, LineConfiguration } from '../src/types';

const FRAME_W = 1000;
const FRAME_H = 1000;

// Horizontal segment from (0.2, 0.5) to (0.8, 0.5).
// In screen coords: dx = +0.6, dy = 0 -> signedDistance = (0.6 * (p.y - 0.5)) / 0.6 = p.y - 0.5.
// So y > 0.5 is 'positive' (exterior), y < 0.5 is 'negative' (interior).
const LINE: LineConfiguration = {
  a: { x: 0.2, y: 0.5 },
  b: { x: 0.8, y: 0.5 },
  exteriorSide: 'positive'
};

function dogAt(cxNorm: number, cyNorm: number, score = 0.9): Detection[] {
  const size = 100;
  return [
    {
      bbox: [cxNorm * FRAME_W - size / 2, cyNorm * FRAME_H - size / 2, size, size],
      score,
      class: 'dog'
    }
  ];
}

describe('Lógica pura de tracking y cruce de línea', () => {
  it('cuenta dos salidas diagonales hacia arriba e izquierda con una línea manual y un retorno', () => {
    const line: LineConfiguration = {
      a: { x: .2, y: .65 }, b: { x: .8, y: .65 }, exteriorSide: 'negative'
    };
    const tracker = new CentroidTracker();
    const crossing = new CrossingDetector();
    const path = [
      [.84, .83], [.74, .74], [.64, .65], [.54, .56],
      [.64, .65], [.74, .74], [.84, .83],
      [.74, .74], [.64, .65], [.54, .56]
    ];
    const exits: number[] = [];
    const entries: number[] = [];
    path.forEach(([x, y], i) => {
      const tracks = tracker.update(dogAt(x, y), FRAME_W, FRAME_H);
      const events = crossing.evaluate(tracks, line, i * 150);
      events.forEach(() => exits.push(i));
      crossing.getConfirmedEntries().forEach(() => entries.push(i));
    });
    expect(exits).toEqual([3, 9]);
    expect(entries).toEqual([6]);
  });

  it('dos observaciones aisladas arriba de la línea no acreditan una salida', () => {
    const line: LineConfiguration = {
      a: { x: .2, y: .65 }, b: { x: .8, y: .65 }, exteriorSide: 'negative'
    };
    const tracker = new CentroidTracker();
    const crossing = new CrossingDetector();
    const samples = [dogAt(.70, .58), [], [], [], [], [], dogAt(.54, .60)];
    const exits = samples.flatMap((detections, i) =>
      crossing.evaluate(tracker.update(detections, FRAME_W, FRAME_H), line, i * 4500)
    );
    expect(exits).toEqual([]);
  });

  it.each(directions)('registra dos salidas hacia %s y un retorno sin alarma', direction => {
    const line = centeredLine(direction);
    const tracker = new CentroidTracker();
    const crossing = new CrossingDetector();
    const results = [-1, -1, 1, -1, -1, 1].map((side, i) => {
      const dx = direction === 'left' ? -1 : direction === 'right' ? 1 : 0;
      const dy = direction === 'up' ? -1 : direction === 'down' ? 1 : 0;
      const detections = dogAt(.5 + dx * side * .09, .5 + dy * side * .09);
      const events = crossing.evaluate(tracker.update(detections, FRAME_W, FRAME_H), line, i * 120);
      return [events.length, crossing.getConfirmedEntries().length];
    });
    expect(results).toEqual([[0,0],[0,0],[1,0],[0,0],[0,1],[1,0]]);
  });
  it('confirma retorno con dos detecciones interiores y permite otra salida sin esperar cinco segundos', () => {
    const tracker = new CentroidTracker();
    const crossing = new CrossingDetector();
    const step = (y: number, time: number) => crossing.evaluate(tracker.update(dogAt(0.5, y), FRAME_W, FRAME_H), LINE, time);
    step(0.42, 1000);
    expect(step(0.58, 1200)).toHaveLength(1);
    step(0.42, 1500);
    expect(crossing.getConfirmedEntries()).toEqual([]);
    step(0.40, 1700);
    expect(crossing.getConfirmedEntries()).toEqual(['dog-1']);
    expect(crossing.getTrackState('dog-1', 1700).suppressionRemainingMs).toBe(0);
    expect(step(0.58, 2000)).toHaveLength(1);
    step(0.42, 2200);
    step(0.40, 2400);
    expect(crossing.getConfirmedEntries()).toEqual(['dog-1']);
    expect(step(0.58, 2600)).toHaveLength(1);
  });
  it('conserva un único perro visible en un salto rápido de interior a exterior', () => {
    const tracker = new CentroidTracker();
    const crossing = new CrossingDetector();
    crossing.evaluate(tracker.update(dogAt(0.5, 0.30), FRAME_W, FRAME_H), LINE, 800);
    const inside = tracker.update(dogAt(0.5, 0.34), FRAME_W, FRAME_H);
    crossing.evaluate(inside, LINE, 1000);
    const outside = tracker.update(dogAt(0.5, 0.66), FRAME_W, FRAME_H);
    expect(outside.filter((track) => track.missedFrames === 0)[0].id).toBe(inside[0].id);
    expect(crossing.evaluate(outside, LINE, 1300)).toHaveLength(1);
  });

  it('no amplía asociación rápida si el perro acaba de aparecer o se perdió su detección', () => {
    const tracker = new CentroidTracker();
    tracker.update(dogAt(0.5, 0.34), FRAME_W, FRAME_H);
    expect(tracker.update(dogAt(0.5, 0.66), FRAME_W, FRAME_H).find((track) => !track.missedFrames)?.id).toBe('dog-2');
    tracker.reset();
    tracker.update(dogAt(0.5, 0.30), FRAME_W, FRAME_H);
    tracker.update(dogAt(0.5, 0.34), FRAME_W, FRAME_H);
    tracker.update([], FRAME_W, FRAME_H);
    expect(tracker.update(dogAt(0.5, 0.66), FRAME_W, FRAME_H).find((track) => !track.missedFrames)?.id).toBe('dog-2');
  });
  it('emite exactamente un evento de salida al cruzar de interior a exterior sobre el segmento', () => {
    const tracker = new CentroidTracker();
    const crossing = new CrossingDetector({
      hysteresisBand: 0.025,
      suppressionWindowMs: 5000,
      createId: () => '11111111-1111-4111-8111-111111111111'
    });

    // Frame 1: interior (y = 0.42)
    let tracks = tracker.update(dogAt(0.5, 0.42, 0.88), FRAME_W, FRAME_H);
    expect(crossing.evaluate(tracks, LINE, 1000)).toEqual([]);

    // Frame 2: exterior (y = 0.58, step 0.16 <= maxNormalizedDistance 0.22)
    tracks = tracker.update(dogAt(0.5, 0.58, 0.91), FRAME_W, FRAME_H);
    const events = crossing.evaluate(tracks, LINE, 1200);

    expect(events).toHaveLength(1);
    expect(events[0]).toEqual({
      eventType: 'dog_exit',
      trackId: 'dog-1',
      timestamp: new Date(1200).toISOString(),
      crossingId: '11111111-1111-4111-8111-111111111111',
      confidence: 0.91
    });
  });

  it('no emite evento al cruzar en sentido contrario (entrada: exterior -> interior)', () => {
    const tracker = new CentroidTracker();
    const crossing = new CrossingDetector({ hysteresisBand: 0.025, suppressionWindowMs: 5000 });

    let tracks = tracker.update(dogAt(0.5, 0.58), FRAME_W, FRAME_H);
    expect(crossing.evaluate(tracks, LINE, 1000)).toEqual([]);

    tracks = tracker.update(dogAt(0.5, 0.42), FRAME_W, FRAME_H);
    expect(tracks[0].id).toBe('dog-1');
    expect(crossing.evaluate(tracks, LINE, 1200)).toEqual([]);
  });

  it('no emite evento si la trayectoria cruza la prolongación infinita fuera del segmento', () => {
    const tracker = new CentroidTracker();
    const crossing = new CrossingDetector({ hysteresisBand: 0.025, suppressionWindowMs: 5000 });

    // Segment is x in [0.2, 0.8]. Dog crosses at x = 0.9 (outside segment).
    let tracks = tracker.update(dogAt(0.9, 0.42), FRAME_W, FRAME_H);
    expect(crossing.evaluate(tracks, LINE, 1000)).toEqual([]);

    tracks = tracker.update(dogAt(0.9, 0.58), FRAME_W, FRAME_H);
    expect(tracks[0].id).toBe('dog-1');
    expect(crossing.evaluate(tracks, LINE, 1200)).toEqual([]);
  });

  it('evita múltiples cruces por oscilación cerca del límite gracias a la banda de histéresis', () => {
    const tracker = new CentroidTracker();
    const crossing = new CrossingDetector({ hysteresisBand: 0.03, suppressionWindowMs: 0 });

    // Clearly interior
    let tracks = tracker.update(dogAt(0.5, 0.4), FRAME_W, FRAME_H);
    expect(crossing.evaluate(tracks, LINE, 1000)).toEqual([]);

    // Oscillates inside hysteresis band around y = 0.5 (+/- 0.02 < 0.03)
    for (const [i, y] of [0.51, 0.49, 0.52, 0.48, 0.52].entries()) {
      tracks = tracker.update(dogAt(0.5, y), FRAME_W, FRAME_H);
      expect(crossing.evaluate(tracks, LINE, 1100 + i * 100)).toEqual([]);
    }

    // Finally moves clearly to exterior (y = 0.56 > 0.5 + 0.03)
    tracks = tracker.update(dogAt(0.5, 0.56), FRAME_W, FRAME_H);
    expect(crossing.evaluate(tracks, LINE, 2000)).toHaveLength(1);
  });

  it('no inventa salida ante pérdida de track ni al crear un track ya en el exterior', () => {
    const tracker = new CentroidTracker({ maxMissedFrames: 0 });
    const crossing = new CrossingDetector({ hysteresisBand: 0.025, suppressionWindowMs: 5000 });

    // Dog seen in interior, then disappears
    let tracks = tracker.update(dogAt(0.5, 0.4), FRAME_W, FRAME_H);
    expect(crossing.evaluate(tracks, LINE, 1000)).toEqual([]);

    tracks = tracker.update([], FRAME_W, FRAME_H);
    expect(tracks).toHaveLength(0);
    expect(crossing.evaluate(tracks, LINE, 1200)).toEqual([]);

    // New dog appears already in exterior: must NOT emit exit
    tracks = tracker.update(dogAt(0.5, 0.7), FRAME_W, FRAME_H);
    expect(tracks).toHaveLength(1);
    expect(tracks[0].id).toBe('dog-2'); // Old ID dog-1 was discarded and not reused
    expect(crossing.evaluate(tracks, LINE, 1400)).toEqual([]);
  });

  it('conserva el historial de lado ante una pérdida breve de detección y emite la salida al cruzar', () => {
    const tracker = new CentroidTracker();
    const crossing = new CrossingDetector();
    crossing.evaluate(tracker.update(dogAt(0.5, 0.42), FRAME_W, FRAME_H), LINE, 1000);
    const missing = tracker.update([], FRAME_W, FRAME_H);
    expect(missing[0].missedFrames).toBe(1);
    expect(crossing.evaluate(missing, LINE, 1100)).toEqual([]);
    const recovered = tracker.update(dogAt(0.5, 0.58), FRAME_W, FRAME_H);
    expect(recovered[0].id).toBe('dog-1');
    expect(crossing.evaluate(recovered, LINE, 1200)).toHaveLength(1);
  });

  it('usa predicción de velocidad para mantener un perro rápido tras un frame perdido', () => {
    const tracker = new CentroidTracker();
    const crossing = new CrossingDetector();
    crossing.evaluate(tracker.update(dogAt(0.5, 0.25), FRAME_W, FRAME_H), LINE, 1000);
    crossing.evaluate(tracker.update(dogAt(0.5, 0.41), FRAME_W, FRAME_H), LINE, 1120);
    // Detector drops 1 frame right as the dog crosses the line at ~0.16/frame
    const missing = tracker.update([], FRAME_W, FRAME_H);
    expect(missing[0].missedFrames).toBe(1);
    crossing.evaluate(missing, LINE, 1240);
    const recovered = tracker.update(dogAt(0.5, 0.72), FRAME_W, FRAME_H);
    expect(recovered.filter((t) => t.missedFrames === 0)[0].id).toBe('dog-1');
    expect(crossing.evaluate(recovered, LINE, 1360)).toHaveLength(1);
  });

  it('mantiene un track ya establecido con confianza intermedia (0.22) pero rechaza un track nuevo con esa confianza', () => {
    const tracker = new CentroidTracker();
    // Low confidence alone does not start a new track
    expect(tracker.update(dogAt(0.5, 0.40, 0.22), FRAME_W, FRAME_H)).toHaveLength(0);
    // Normal confidence starts track, then low confidence maintains it across blur
    const started = tracker.update(dogAt(0.5, 0.40, 0.75), FRAME_W, FRAME_H);
    expect(started).toHaveLength(1);
    const continued = tracker.update(dogAt(0.5, 0.45, 0.22), FRAME_W, FRAME_H);
    expect(continued).toHaveLength(1);
    expect(continued[0].id).toBe('dog-1');
    expect(continued[0].missedFrames).toBe(0);
  });

  it('confirma el retorno al interior aunque haya un frame intermedio en la banda neutral', () => {
    const tracker = new CentroidTracker();
    const crossing = new CrossingDetector({ hysteresisBand: 0.025 });
    crossing.evaluate(tracker.update(dogAt(0.5, 0.40), FRAME_W, FRAME_H), LINE, 1000);
    expect(crossing.evaluate(tracker.update(dogAt(0.5, 0.60), FRAME_W, FRAME_H), LINE, 1200)).toHaveLength(1);
    // First interior frame
    crossing.evaluate(tracker.update(dogAt(0.5, 0.44), FRAME_W, FRAME_H), LINE, 1400);
    // Brief neutral jitter near the line (y = 0.49)
    crossing.evaluate(tracker.update(dogAt(0.5, 0.49), FRAME_W, FRAME_H), LINE, 1500);
    // Second interior frame confirms return
    crossing.evaluate(tracker.update(dogAt(0.5, 0.42), FRAME_W, FRAME_H), LINE, 1600);
    expect(crossing.getConfirmedEntries()).toEqual(['dog-1']);
  });

  it('alerta si el perro permanece en la zona EXTERIOR (2 cuadros) aunque no se haya visto el cruce, sin duplicar', () => {
    const tracker = new CentroidTracker();
    const crossing = new CrossingDetector({ hysteresisBand: 0.025, suppressionWindowMs: 5000 });
    // Frame 1 directly in exterior: not yet alerted
    expect(crossing.evaluate(tracker.update(dogAt(0.5, 0.70), FRAME_W, FRAME_H), LINE, 1000)).toEqual([]);
    // Frame 2 still in exterior: emits 1 event
    expect(crossing.evaluate(tracker.update(dogAt(0.5, 0.72), FRAME_W, FRAME_H), LINE, 1200)).toHaveLength(1);
    // Frame 3 still in exterior: does not duplicate
    expect(crossing.evaluate(tracker.update(dogAt(0.5, 0.74), FRAME_W, FRAME_H), LINE, 1400)).toEqual([]);
    // Returns to interior (2 frames) and re-appears in exterior: alerts again
    crossing.evaluate(tracker.update(dogAt(0.5, 0.35), FRAME_W, FRAME_H), LINE, 1600);
    crossing.evaluate(tracker.update(dogAt(0.5, 0.32), FRAME_W, FRAME_H), LINE, 1800);
    expect(crossing.getConfirmedEntries()).toEqual(['dog-1']);
    expect(crossing.evaluate(tracker.update(dogAt(0.5, 0.70), FRAME_W, FRAME_H), LINE, 2000)).toHaveLength(1);
  });

  it('sostiene un perro ya seguido si COCO-SSD lo confunde brevemente con otro cuadrúpedo al cruzar, pero nunca inicia con cat', () => {
    const tracker = new CentroidTracker();
    const crossing = new CrossingDetector();
    const catAt = (cx: number, cy: number, score = 0.7): Detection[] => [
      { bbox: [cx * FRAME_W - 50, cy * FRAME_H - 50, 100, 100], score, class: 'cat' }
    ];
    // Never starts a track on cat alone
    expect(tracker.update(catAt(0.5, 0.40), FRAME_W, FRAME_H)).toHaveLength(0);
    // Establish dog track in interior
    crossing.evaluate(tracker.update(dogAt(0.5, 0.35), FRAME_W, FRAME_H), LINE, 1000);
    crossing.evaluate(tracker.update(dogAt(0.5, 0.42), FRAME_W, FRAME_H), LINE, 1100);
    // Brief cat misclassification as dog crosses the line
    const tracks = tracker.update(catAt(0.5, 0.56, 0.45), FRAME_W, FRAME_H);
    expect(tracks[0].id).toBe('dog-1');
    expect(crossing.evaluate(tracks, LINE, 1250)).toHaveLength(1);
  });

  it('ignora detecciones que no sean de clase dog', () => {
    const tracker = new CentroidTracker();
    const crossing = new CrossingDetector();

    const personInterior: Detection[] = [
      { bbox: [450, 300, 100, 100], score: 0.98, class: 'person' }
    ];
    const personExterior: Detection[] = [
      { bbox: [450, 600, 100, 100], score: 0.98, class: 'person' }
    ];

    let tracks = tracker.update(personInterior, FRAME_W, FRAME_H);
    expect(tracks).toHaveLength(0);
    expect(crossing.evaluate(tracks, LINE, 1000)).toEqual([]);

    tracks = tracker.update(personExterior, FRAME_W, FRAME_H);
    expect(tracks).toHaveLength(0);
    expect(crossing.evaluate(tracks, LINE, 1200)).toEqual([]);
  });

  it('suprime eventos duplicados del mismo track dentro de la ventana de 5 s y permite tras expirar', () => {
    const tracker = new CentroidTracker();
    const crossing = new CrossingDetector({ hysteresisBand: 0.025, suppressionWindowMs: 5000 });

    // First exit at t = 1000 ms (0.42 -> 0.58)
    let tracks = tracker.update(dogAt(0.5, 0.42), FRAME_W, FRAME_H);
    crossing.evaluate(tracks, LINE, 800);
    tracks = tracker.update(dogAt(0.5, 0.58), FRAME_W, FRAME_H);
    expect(crossing.evaluate(tracks, LINE, 1000)).toHaveLength(1);

    // Returns to interior at t = 2000 ms, exits again at t = 3000 ms -> suppressed (< 6000 ms)
    tracks = tracker.update(dogAt(0.5, 0.42), FRAME_W, FRAME_H);
    expect(crossing.evaluate(tracks, LINE, 2000)).toEqual([]);
    tracks = tracker.update(dogAt(0.5, 0.58), FRAME_W, FRAME_H);
    expect(crossing.evaluate(tracks, LINE, 3000)).toEqual([]);

    // Returns to interior at t = 5500 ms, exits again at t = 6500 ms -> emitted (>= 6000 ms)
    tracks = tracker.update(dogAt(0.5, 0.42), FRAME_W, FRAME_H);
    expect(crossing.evaluate(tracks, LINE, 5500)).toEqual([]);
    tracks = tracker.update(dogAt(0.5, 0.58), FRAME_W, FRAME_H);
    expect(crossing.evaluate(tracks, LINE, 6500)).toHaveLength(1);
  });

  it('alerta en tres salidas consecutivas con retorno visible y más de cinco segundos entre salidas', () => {
    const tracker = new CentroidTracker();
    const crossing = new CrossingDetector();
    let count = 0;
    for (let cycle = 0; cycle < 3; cycle++) {
      const time = 1000 + cycle * 6000;
      const inside = tracker.update(dogAt(0.5, 0.42), FRAME_W, FRAME_H);
      expect(crossing.evaluate(inside, LINE, time)).toEqual([]);
      expect(crossing.getTrackState(inside[0].id, time)).toEqual({ side: 'interior', suppressionRemainingMs: 0 });
      const outside = tracker.update(dogAt(0.5, 0.58), FRAME_W, FRAME_H);
      count += crossing.evaluate(outside, LINE, time + 200).length;
      expect(crossing.getTrackState(outside[0].id, time + 200)).toEqual({ side: 'exterior', suppressionRemainingMs: 5000 });
    }
    expect(count).toBe(3);
  });

  it('vuelve a alertar tras perder el track, observar un nuevo interior y otra salida', () => {
    const tracker = new CentroidTracker();
    const crossing = new CrossingDetector();
    crossing.evaluate(tracker.update(dogAt(0.5, 0.42), FRAME_W, FRAME_H), LINE, 1000);
    expect(crossing.evaluate(tracker.update(dogAt(0.5, 0.58), FRAME_W, FRAME_H), LINE, 1200)).toHaveLength(1);
    for (let i = 0; i < 3; i++) {
      crossing.evaluate(tracker.update([], FRAME_W, FRAME_H), LINE, 2000 + i * 200);
    }
    expect(crossing.evaluate(tracker.update(dogAt(0.5, 0.42), FRAME_W, FRAME_H), LINE, 7000)).toEqual([]);
    expect(crossing.evaluate(tracker.update(dogAt(0.5, 0.58), FRAME_W, FRAME_H), LINE, 7200)).toHaveLength(1);
  });
});
