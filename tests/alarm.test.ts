import { afterEach, describe, expect, it, vi } from 'vitest';
import { AlarmModule } from '../src/alarm';

function makeOscillator() {
  return {
    type: '', frequency: { setValueAtTime: vi.fn() },
    connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn(),
    onended: null as (() => void) | null
  };
}

function makeGain() {
  return {
    gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
    connect: vi.fn(), disconnect: vi.fn()
  };
}

class FakeAudioContext {
  state = 'running';
  currentTime = 10;
  destination = {};
  oscillators: Array<ReturnType<typeof makeOscillator>> = [];
  gains: Array<ReturnType<typeof makeGain>> = [];
  createOscillator() {
    const osc = makeOscillator();
    this.oscillators.push(osc);
    return osc;
  }
  createGain() {
    const gain = makeGain();
    this.gains.push(gain);
    return gain;
  }
}

afterEach(() => vi.unstubAllGlobals());

describe('Alarma local', () => {
  it.each([3, 5] as const)('programa pulsos durante %i segundos y permite silenciarlos', async (seconds) => {
    const ctx = new FakeAudioContext();
    vi.stubGlobal('window', { AudioContext: class { constructor() { return ctx; } } });
    const alarm = new AlarmModule();
    expect(await alarm.unlock()).toBe('ready');
    expect(await alarm.playAlarm(seconds)).toBe(true);
    expect(ctx.oscillators).toHaveLength(seconds * 2);
    expect(ctx.oscillators[0].start).toHaveBeenCalledWith(10);
    expect(ctx.oscillators.at(-1)!.start).toHaveBeenCalledWith(10 + seconds - 0.5);
    alarm.silence();
    expect(ctx.gains.every((gain) => gain.disconnect.mock.calls.length > 0)).toBe(true);
    expect(ctx.oscillators.every((osc) => osc.stop.mock.calls.length === 2)).toBe(true);
  });

  it('sigue sonando hasta silenciar y cancela los pulsos futuros', async () => {
    vi.useFakeTimers();
    try {
      const ctx = new FakeAudioContext();
      vi.stubGlobal('window', { AudioContext: class { constructor() { return ctx; } } });
      const alarm = new AlarmModule();
      await alarm.playAlarm('return');
      for (let i = 0; i < 20; i++) {
        ctx.currentTime += 0.5;
        vi.advanceTimersByTime(500);
      }
      expect(ctx.oscillators).toHaveLength(22);
      alarm.silence();
      ctx.currentTime += 5;
      vi.advanceTimersByTime(5000);
      expect(ctx.oscillators).toHaveLength(22);
      expect(vi.getTimerCount()).toBe(0);
    } finally { vi.useRealTimers(); }
  });

  it('puede volver a sonar tras silenciar sin reiniciar vigilancia', async () => {
    const ctx = new FakeAudioContext();
    vi.stubGlobal('window', { AudioContext: class { constructor() { return ctx; } } });
    const alarm = new AlarmModule();
    await alarm.unlock();
    await alarm.playAlarm();
    alarm.silence();
    expect(await alarm.playAlarm()).toBe(true);
    expect(ctx.oscillators).toHaveLength(20);
    expect(ctx.oscillators[19].start).toHaveBeenCalled();
    ctx.state = 'suspended';
    expect(alarm.getStatus()).toBe('locked');
    expect(await alarm.playAlarm()).toBe(false);
  });
});
