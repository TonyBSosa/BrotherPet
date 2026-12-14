import type { Detection, LineConfiguration, Point, Track } from './types';

export const directions = ['left', 'right', 'up', 'down'] as const;
export type Direction = typeof directions[number];

export function centeredLine(direction: Direction): LineConfiguration {
  const vertical = direction === 'left' || direction === 'right';
  return {
    a: vertical ? { x: 0.5, y: 0.05 } : { x: 0.05, y: 0.5 },
    b: vertical ? { x: 0.5, y: 0.95 } : { x: 0.95, y: 0.5 },
    exteriorSide: direction === 'left' || direction === 'down' ? 'positive' : 'negative'
  };
}

export class OverlayController {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private line: LineConfiguration;
  private onLineChanged: (line: LineConfiguration) => void;
  private editing = false;
  private pendingA: Point | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    initialLine: LineConfiguration,
    onLineChanged: (line: LineConfiguration) => void
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('No se pudo obtener el contexto 2D del canvas.');
    }
    this.ctx = ctx;
    this.line = {
      a: { ...initialLine.a },
      b: { ...initialLine.b },
      exteriorSide: initialLine.exteriorSide
    };
    this.onLineChanged = onLineChanged;
    this.bindPointerEvents();
  }

  public getLine(): LineConfiguration {
    return this.line;
  }

  public isEditing(): boolean { return this.editing; }

  public setDirection(direction: Direction): void {
    this.line = centeredLine(direction);
    this.cancelLineSetup();
  }

  public getDirection(): Direction | null {
    const { a, b, exteriorSide } = this.line;
    const sign = exteriorSide === 'positive' ? 1 : -1;
    if (a.x === b.x) return (b.y - a.y) * sign > 0 ? 'left' : 'right';
    if (a.y === b.y) return (b.x - a.x) * sign > 0 ? 'down' : 'up';
    return null;
  }

  public beginLineSetup(): void {
    this.editing = true;
    this.pendingA = null;
    this.canvas.style.touchAction = 'none';
    this.onLineChanged(this.line);
  }

  public cancelLineSetup(): void {
    this.editing = false;
    this.pendingA = null;
    this.canvas.style.touchAction = 'pan-y';
    this.onLineChanged(this.line);
  }

  public getSetupHint(): string {
    if (!this.editing) {
      const direction = this.getDirection();
      const labels = { left: 'la izquierda ←', right: 'la derecha →', up: 'arriba ↑', down: 'abajo ↓' };
      return direction ? 'Línea guardada. Salida hacia ' + labels[direction] : 'Línea guardada. Comprueba la flecha EXTERIOR.';
    }
    return this.pendingA ? 'Ahora toca el punto B, al otro extremo de la salida.' : 'Toca el punto A, en un extremo de la salida.';
  }

  public toggleExteriorSide(): LineConfiguration {
    this.line = {
      ...this.line,
      exteriorSide: this.line.exteriorSide === 'positive' ? 'negative' : 'positive'
    };
    this.onLineChanged(this.line);
    return this.line;
  }

  public syncCanvasSize(video: HTMLVideoElement): void {
    if (video.videoWidth > 0 && video.videoHeight > 0) {
      if (this.canvas.width !== video.videoWidth || this.canvas.height !== video.videoHeight) {
        this.canvas.width = video.videoWidth;
        this.canvas.height = video.videoHeight;
      }
    }
  }

  public render(
    tracks: readonly Track[],
    allDetections: readonly Detection[],
    frameWidth: number,
    frameHeight: number
  ): void {
    const width = this.canvas.width;
    const height = this.canvas.height;
    this.ctx.clearRect(0, 0, width, height);

    if (width === 0 || height === 0) {
      return;
    }

    // Draw ignored non-dog detections faintly so user sees RF-10 in action
    if (frameWidth > 0 && frameHeight > 0) {
      for (const det of allDetections) {
        if (det.class === 'dog') continue;
        const [x, y, w, h] = det.bbox;
        const sx = (x / frameWidth) * width;
        const sy = (y / frameHeight) * height;
        const sw = (w / frameWidth) * width;
        const sh = (h / frameHeight) * height;

        this.ctx.save();
        this.ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
        this.ctx.lineWidth = 1.5;
        this.ctx.setLineDash([4, 4]);
        this.ctx.strokeRect(sx, sy, sw, sh);
        this.ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
        this.ctx.font = '12px system-ui, sans-serif';
        this.ctx.fillText(`${det.class} (ignorado)`, sx + 4, Math.max(14, sy - 4));
        this.ctx.restore();
      }
    }

    // Draw tracked dogs
    for (const track of tracks) {
      if (track.missedFrames > 0) continue;
      const [nx, ny, nw, nh] = track.bbox;
      const x = nx * width;
      const y = ny * height;
      const w = nw * width;
      const h = nh * height;
      const cx = track.centroid.x * width;
      const cy = track.centroid.y * height;

      this.ctx.save();
      this.ctx.strokeStyle = '#22c55e';
      this.ctx.lineWidth = 3;
      this.ctx.strokeRect(x, y, w, h);

      // Centroid marker
      this.ctx.fillStyle = '#facc15';
      this.ctx.beginPath();
      this.ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      this.ctx.fill();

      // Label
      const label = `${track.id} · ${(track.score * 100).toFixed(0)}%`;
      this.ctx.font = 'bold 13px system-ui, sans-serif';
      const textWidth = this.ctx.measureText(label).width;
      const labelY = Math.max(20, y - 6);
      this.ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
      this.ctx.fillRect(x, labelY - 15, textWidth + 10, 18);
      this.ctx.fillStyle = '#4ade80';
      this.ctx.fillText(label, x + 5, labelY - 2);
      this.ctx.restore();
    }

    // Draw crossing line + exterior direction arrow
    this.drawCrossingLine(width, height);
    if (this.pendingA) {
      this.ctx.save();
      this.ctx.fillStyle = '#38bdf8';
      this.ctx.beginPath();
      this.ctx.arc(this.pendingA.x * width, this.pendingA.y * height, 14, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.restore();
    }
  }

  private drawCrossingLine(width: number, height: number): void {
    const ax = this.line.a.x * width;
    const ay = this.line.a.y * height;
    const bx = this.line.b.x * width;
    const by = this.line.b.y * height;

    this.ctx.save();
    this.ctx.strokeStyle = '#ef4444';
    this.ctx.lineWidth = 4;
    this.ctx.beginPath();
    this.ctx.moveTo(ax, ay);
    this.ctx.lineTo(bx, by);
    this.ctx.stroke();

    // Endpoint handles
    for (const [hx, hy, label] of [
      [ax, ay, 'A'],
      [bx, by, 'B']
    ] as const) {
      this.ctx.fillStyle = '#ffffff';
      this.ctx.strokeStyle = '#ef4444';
      this.ctx.lineWidth = 3;
      this.ctx.beginPath();
      this.ctx.arc(hx, hy, 10, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.stroke();

      this.ctx.fillStyle = '#0f172a';
      this.ctx.font = 'bold 11px system-ui, sans-serif';
      this.ctx.textAlign = 'center';
      this.ctx.textBaseline = 'middle';
      this.ctx.fillText(label, hx, hy);
    }

    // Normal vector pointing to EXTERIOR side
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy);
    if (len > 4) {
      const sign = this.line.exteriorSide === 'positive' ? 1 : -1;
      // In screen coordinates: signedDistance = (dx*(p.y-ay) - dy*(p.x-ax))/len
      // Gradient of signedDistance is (-dy/len, dx/len)
      const nx = (-dy / len) * sign;
      const ny = (dx / len) * sign;

      const mx = (ax + bx) / 2;
      const my = (ay + by) / 2;
      const arrowLen = 34;
      const ex = mx + nx * arrowLen;
      const ey = my + ny * arrowLen;

      this.ctx.strokeStyle = '#f97316';
      this.ctx.fillStyle = '#f97316';
      this.ctx.lineWidth = 3;
      this.ctx.beginPath();
      this.ctx.moveTo(mx, my);
      this.ctx.lineTo(ex, ey);
      this.ctx.stroke();

      // Arrowhead
      const angle = Math.atan2(ny, nx);
      this.ctx.beginPath();
      this.ctx.moveTo(ex, ey);
      this.ctx.lineTo(ex - 10 * Math.cos(angle - Math.PI / 6), ey - 10 * Math.sin(angle - Math.PI / 6));
      this.ctx.lineTo(ex - 10 * Math.cos(angle + Math.PI / 6), ey - 10 * Math.sin(angle + Math.PI / 6));
      this.ctx.closePath();
      this.ctx.fill();

      // Labels
      this.ctx.font = 'bold 12px system-ui, sans-serif';
      this.ctx.textAlign = 'center';
      this.ctx.textBaseline = 'middle';
      // Project half the label onto the arrow so text never covers its tip.
      const clearance = 38 * Math.abs(nx) + 10 * Math.abs(ny) + 8;
      const extLabelX = mx + nx * (arrowLen + clearance);
      const extLabelY = my + ny * (arrowLen + clearance);
      this.ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
      this.ctx.fillRect(extLabelX - 38, extLabelY - 10, 76, 20);
      this.ctx.fillStyle = '#fb923c';
      this.ctx.fillText('EXTERIOR', extLabelX, extLabelY);

      const intLabelX = mx - nx * clearance;
      const intLabelY = my - ny * clearance;
      this.ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
      this.ctx.fillRect(intLabelX - 36, intLabelY - 10, 72, 20);
      this.ctx.fillStyle = '#cbd5e1';
      this.ctx.fillText('INTERIOR', intLabelX, intLabelY);
    }

    this.ctx.restore();
  }

  private bindPointerEvents(): void {
    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.editing || !e.isPrimary) return;
      e.preventDefault();
      const pt = this.toNormalizedPoint(e);
      if (!this.pendingA) {
        this.pendingA = pt;
      } else {
        const rect = this.canvas.getBoundingClientRect();
        const length = Math.hypot((pt.x - this.pendingA.x) * rect.width, (pt.y - this.pendingA.y) * rect.height);
        if (length < 44) return;
        this.line = { ...this.line, a: this.pendingA, b: pt };
        this.pendingA = null;
        this.editing = false;
        this.canvas.style.touchAction = 'pan-y';
      }
      this.onLineChanged(this.line);
    });
  }

  private toNormalizedPoint(e: PointerEvent): Point {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return { x: 0.5, y: 0.5 };
    }
    const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    return { x, y };
  }
}
