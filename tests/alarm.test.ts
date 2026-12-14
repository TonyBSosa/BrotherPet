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
  it('programa pulsos durante casi cuatro segundos y permite silenciarlos', async () => {
    const ctx = new FakeAudioContext();
    vi.stubGlobal('window', { AudioContext: class { constructor() { return ctx; } } });
    const alarm = new AlarmModule();
    expect(await alarm.unlock()).toBe('ready');
    expect(await alarm.playAlarm()).toBe(true);
    expect(ctx.oscillators).toHaveLength(8);
    expect(ctx.oscillators[0].start).toHaveBeenCalledWith(10);
    expect(ctx.oscillators[7].stop).toHaveBeenCalledWith(13.89);
    alarm.silence();
    expect(ctx.gains.every((gain) => gain.disconnect.mock.calls.length > 0)).toBe(true);
    expect(ctx.oscillators.every((osc) => osc.stop.mock.calls.length === 2)).toBe(true);
  });

  it('puede volver a sonar tras silenciar sin reiniciar vigilancia', async () => {
    const ctx = new FakeAudioContext();
    vi.stubGlobal('window', { AudioContext: class { constructor() { return ctx; } } });
    const alarm = new AlarmModule();
    await alarm.unlock();
    await alarm.playAlarm();
    alarm.silence();
    expect(await alarm.playAlarm()).toBe(true);
    expect(ctx.oscillators).toHaveLength(16);
    expect(ctx.oscillators[15].start).toHaveBeenCalled();
    ctx.state = 'suspended';
    expect(alarm.getStatus()).toBe('locked');
    expect(await alarm.playAlarm()).toBe(false);
  });
});
