import { afterEach, expect, it, vi } from 'vitest';

const model = vi.hoisted(() => ({
  ready: false,
  finishLoading: null as (() => void) | null,
  detect: vi.fn(async () => []),
  render: vi.fn()
}));

vi.mock('../src/camera', () => ({ CameraModule: class {
  async start() { return { status: 'active_rear', message: '' }; }
  stop() {}
  getStatus() { return 'active_rear'; }
} }));
vi.mock('../src/detector', () => ({ DogDetector: class {
  isReady() { return model.ready; }
  isInferring() { return false; }
  getMetrics() { return { status: model.ready ? 'ready' : 'loading', backend: 'webgl', loadTimeMs: null, lastInferenceMs: null }; }
  load() { return new Promise<void>((resolve) => { model.finishLoading = () => { model.ready = true; resolve(); }; }); }
  detect = model.detect;
  dispose() {}
} }));
vi.mock('../src/alarm', () => ({ AlarmModule: class {
  async unlock() { return 'ready'; }
  getStatus() { return 'ready'; }
  silence() {}
  dispose() {}
} }));
vi.mock('../src/overlay', () => ({ directions: ['left','right','up','down'], OverlayController: class {
  render = model.render;
  getSetupHint() { return ''; }
  getDirection() { return 'down'; }
  syncCanvasSize() {}
  isEditing() { return false; }
  getLine() { return { a: { x: 0, y: 0.5 }, b: { x: 1, y: 0.5 }, exteriorSide: 'positive' }; }
} }));

class ElementStub {
  textContent = '';
  innerHTML = '';
  value = 'webgl';
  hidden = false;
  disabled = false;
  videoWidth = 640;
  videoHeight = 480;
  classList = { remove: vi.fn(), toggle: vi.fn() };
  listeners = new Map<string, () => void>();
  addEventListener(name: string, listener: () => void) { this.listeners.set(name, listener); }
  appendChild() {}
  append() {}
  setAttribute() {}
}

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.resetModules(); });

async function setup(search = '') {
  model.ready = false;
  model.finishLoading = null;
  model.detect.mockClear();
  model.detect.mockImplementation(async () => []);
  model.render.mockReset();
  const elements = new Map<string, ElementStub>();
  const listeners = new Map<string, () => void>();
  const doc = {
    visibilityState: 'visible',
    getElementById(id: string) {
      if (!elements.has(id)) elements.set(id, new ElementStub());
      return elements.get(id)!;
    },
    createElement: () => new ElementStub(),
    addEventListener: (name: string, callback: () => void) => listeners.set(name, callback)
  };
  const frames = new Map<number, () => Promise<void>>();
  let nextFrame = 0;
  vi.stubGlobal('document', doc);
  let checkHealth = () => {};
  vi.stubGlobal('window', { addEventListener: vi.fn(), location: { search } });
  vi.stubGlobal('setInterval', (callback: () => void) => { checkHealth = callback; return 1; });
  vi.stubGlobal('clearInterval', vi.fn());
  vi.stubGlobal('requestAnimationFrame', (callback: () => Promise<void>) => { frames.set(++nextFrame, callback); return nextFrame; });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  await import('../src/main');
  elements.get('toggle-btn')!.listeners.get('click')!();
  await vi.waitFor(() => expect(model.finishLoading).not.toBeNull());
  return { doc, listeners, frames, elements, checkHealth: () => checkHealth() };
}

it('replaces legacy CPU links and flags slow analysis on the camera', async () => {
  const { elements, frames } = await setup('?backend=cpu');
  expect(elements.get('backend-select')!.value).toBe('wasm');
  model.finishLoading!();
  await vi.waitFor(() => expect(frames.size).toBeGreaterThan(0));
  const clock = vi.spyOn(performance, 'now');
  for (const time of [5000, 9577]) {
    clock.mockReturnValue(time);
    const tick = frames.values().next().value!;
    frames.clear();
    await tick();
  }
  expect(elements.get('camera-rate')!.textContent).toContain('0.2 img/s');
  expect(elements.get('status-surveillance')!.textContent).toContain('análisis lento');
});

it('starts inference after returning during loading and continues for multiple frames', async () => {
  const { doc, listeners, frames, elements } = await setup();
  doc.visibilityState = 'hidden';
  listeners.get('visibilitychange')!();
  doc.visibilityState = 'visible';
  listeners.get('visibilitychange')!();
  model.finishLoading!();
  await vi.waitFor(() => expect(frames.size).toBeGreaterThan(0));
  expect(elements.get('camera-loading')!.hidden).toBe(false);
  expect(elements.get('status-surveillance')!.textContent).toBe('Preparando vigilancia…');
  for (let i = 0; i < 6; i++) {
    const tick = frames.values().next().value!;
    frames.clear();
    await tick();
    expect(elements.get('camera-loading')!.hidden).toBe(true);
    expect(frames.size).toBeGreaterThan(0);
  }
  expect(model.detect).toHaveBeenCalledTimes(6);
  expect(elements.get('metric-frames')!.textContent).toBe('6');
  model.render.mockImplementation(() => { throw new Error('canvas test failure'); });
  const failingTick = frames.values().next().value!;
  frames.clear();
  await failingTick();
  expect(elements.get('status-surveillance')!.textContent).toContain('Sin avance');
  expect(elements.get('banner-alert')!.textContent).toContain('canvas test failure');
});

it('reports a stalled model instead of leaving surveillance active indefinitely', async () => {
  const { frames, elements, checkHealth } = await setup();
  model.finishLoading!();
  await vi.waitFor(() => expect(frames.size).toBeGreaterThan(0));
  let finishInference: (() => void) | null = null;
  model.detect.mockImplementation(() => new Promise<never[]>((resolve) => { finishInference = () => resolve([]); }));
  const startedAt = performance.now();
  const tick = frames.values().next().value!;
  frames.clear();
  const pending = tick();
  vi.spyOn(performance, 'now').mockReturnValue(startedAt + 11000);
  checkHealth();
  expect(elements.get('status-surveillance')!.textContent).toContain('Sin avance');
  expect(elements.get('banner-alert')!.textContent).toContain('Analizando imagen con el modelo');
  finishInference!();
  await pending;
  expect(frames.size).toBe(0);
});
