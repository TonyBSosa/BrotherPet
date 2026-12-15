import type { AudioStatus } from './types';

export class AlarmModule {
  private ctx: AudioContext | null = null;
  private status: AudioStatus = 'locked';
  private readonly tones = new Map<OscillatorNode, GainNode>();
  private repeat?: ReturnType<typeof setInterval>;

  public getStatus(): AudioStatus {
    if (this.ctx && this.status !== 'unavailable') {
      this.status = this.ctx.state === 'running' ? 'ready' : 'locked';
    }
    return this.status;
  }

  /**
   * Must be called inside a user gesture (e.g., button click) to satisfy mobile autoplay policies.
   */
  public async unlock(): Promise<AudioStatus> {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

    if (!AudioCtx) {
      this.status = 'unavailable';
      return this.status;
    }

    try {
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }
      this.status = this.ctx.state === 'running' ? 'ready' : 'locked';
    } catch {
      this.status = 'unavailable';
    }
    return this.status;
  }

  public async playAlarm(duration: 3 | 5 | 'return' = 5): Promise<boolean> {
    if (!this.ctx) {
      await this.unlock();
    }
    if (!this.ctx || this.ctx.state !== 'running') {
      return false;
    }

    this.silence();
    let next = this.ctx.currentTime;
    let pulse = 0;
    const schedule = () => {
      if (!this.ctx) return;
      next = Math.max(next, this.ctx.currentTime);
      const until = this.ctx.currentTime + (duration === 'return' ? 1 : duration);
      while (next < until) {
        this.scheduleTone(next, pulse++ % 2 === 0 ? 880 : 1174.66, 0.38);
        next += 0.5;
      }
    };
    schedule();
    if (duration === 'return') this.repeat = setInterval(schedule, 500);
    return true;
  }

  public silence(): void {
    if (this.repeat !== undefined) clearInterval(this.repeat);
    this.repeat = undefined;
    for (const [osc, gain] of this.tones) {
      gain.disconnect();
      try {
        osc.stop();
      } catch {
        // Already ended.
      }
      osc.disconnect();
    }
    this.tones.clear();
  }

  public async dispose(): Promise<void> {
    this.silence();
    if (this.ctx) {
      try {
        await this.ctx.close();
      } catch {
        // Ignore close errors
      }
      this.ctx = null;
    }
    this.status = 'locked';
  }

  private scheduleTone(startTime: number, frequency: number, duration: number): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'square';
    osc.frequency.setValueAtTime(frequency, startTime);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.exponentialRampToValueAtTime(0.35, startTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    this.tones.set(osc, gain);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
      this.tones.delete(osc);
    };

    osc.start(startTime);
    osc.stop(startTime + duration + 0.01);
  }
}
