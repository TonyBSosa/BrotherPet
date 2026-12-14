async (page) => {
  const context = await page.context().browser().newContext({
    viewport: { width: 393, height: 852 }, hasTouch: true, isMobile: true
  });
  const mobile = await context.newPage();
  const errors = [];
  mobile.on('pageerror', error => errors.push(error.message));
  await mobile.addInitScript(() => {
    window.__qaY = 0.35;
    window.__qaX = 0.5;
    window.__qaStops = 0;
    window.__qaStarts = 0;
    const create = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () {
      const node = create.call(this);
      const start = node.start.bind(node);
      const stop = node.stop.bind(node);
      node.start = (...args) => { window.__qaStarts++; return start(...args); };
      node.stop = (...args) => { window.__qaStops++; return stop(...args); };
      return node;
    };
    navigator.mediaDevices.getUserMedia = async () => {
      const canvas = document.createElement('canvas');
      canvas.width = 640; canvas.height = 480;
      const ctx = canvas.getContext('2d');
      const timer = setInterval(() => { ctx.fillStyle = '#26364a'; ctx.fillRect(0, 0, 640, 480); }, 100);
      const stream = canvas.captureStream(10);
      stream.getTracks().forEach(track => track.addEventListener('ended', () => clearInterval(timer)));
      return stream;
    };
  });
  // Controlled detections validate state and UI. This test does NOT validate recognition.
  await mobile.route('**/src/detector.ts', route => route.fulfill({
    contentType: 'application/javascript',
    body: `export class DogDetector {
      ready = false;
      async load() { this.ready = true; }
      isReady() { return this.ready; }
      isInferring() { return false; }
      getMetrics() { return { status: this.ready ? 'ready' : 'idle', backend:'simulado', loadTimeMs:1, lastInferenceMs:100 }; }
      async detect(frame) {
        await new Promise(resolve => setTimeout(resolve, 100));
        return [{bbox:[frame.videoWidth * window.__qaX - 40, frame.videoHeight * window.__qaY - 40, 80,80],class:'dog',score:.9}];
      }
      dispose() {}
    }`
  }));
  const assert = (condition, message) => { if (!condition) throw new Error(message); };
  try {
    await mobile.goto('http://127.0.0.1:5173/');
    await mobile.getByRole('button', { name: 'Iniciar vigilancia', exact: true }).tap();
    await mobile.waitForFunction(() => Number(document.getElementById('metric-frames').textContent) >= 3);
    await mobile.getByRole('button', { name: 'Configurar línea (2 toques)', exact: true }).tap();
    const canvas = mobile.locator('#overlay-canvas');
    await canvas.scrollIntoViewIfNeeded();
    const box = await canvas.boundingBox();
    await mobile.touchscreen.tap(box.x + box.width * 0.15, box.y + box.height * 0.5);
    assert((await mobile.locator('#line-help').textContent()).includes('punto B'), 'First tap must select A');
    await mobile.touchscreen.tap(box.x + box.width * 0.85, box.y + box.height * 0.5);
    assert((await mobile.locator('#line-help').textContent()).includes('guardada'), 'Second tap must save B');
    await mobile.waitForFunction(() => document.getElementById('crossing-status').textContent.includes('INTERIOR. Listo'));
    const setY = async y => {
      const count = await mobile.locator('#metric-frames').textContent();
      await mobile.evaluate(y => { window.__qaY = y; }, y);
      await mobile.waitForFunction(before => Number(document.getElementById('metric-frames').textContent) >= Number(before) + 4, count);
    };
    await setY(0.55);
    assert(await mobile.locator('#events-count').textContent() === '1', 'First exit must register');
    const stopsBeforeReturn = await mobile.evaluate(() => window.__qaStops);
    await setY(0.35);
    assert(await mobile.locator('#events-count').textContent() === '1', 'Entry must be silent in exit history');
    const stopsAfterReturn = await mobile.evaluate(() => window.__qaStops);
    assert(stopsAfterReturn > stopsBeforeReturn, 'Confirmed return must silence pending alarm');
    await setY(0.55);
    assert(await mobile.locator('#events-count').textContent() === '2', 'Second exit must rearm even within five seconds');
    await setY(0.35);
    await setY(0.55);
    assert(await mobile.locator('#events-count').textContent() === '3', 'Third exit must register');
    await mobile.tap('#exit-left');
    assert((await mobile.textContent('#line-help')).includes('izquierda'), 'Left must be exterior');
    const setX = async x => {
      const count = await mobile.locator('#metric-frames').textContent();
      await mobile.evaluate(x => { window.__qaX = x; }, x);
      await mobile.waitForFunction(before => Number(document.getElementById('metric-frames').textContent) >= Number(before) + 4, count);
    };
    await setX(.62);
    await setX(.38);
    assert(await mobile.textContent('#events-count') === '4', 'Right-to-left crossing should alert');
    await setX(.62);
    assert(await mobile.textContent('#events-count') === '4', 'Return should not add an exit');
    await setX(.38);
    assert(await mobile.textContent('#events-count') === '5', 'Second right-to-left crossing should alert');
    const result = await mobile.evaluate(() => ({
      exits: document.getElementById('events-count').textContent,
      frames: document.getElementById('metric-frames').textContent,
      starts: window.__qaStarts,
      overflow: document.documentElement.scrollWidth > innerWidth
    }));
    assert(!result.overflow, 'Mobile page must fit viewport');
    await mobile.screenshot({ path: 'output/playwright/mobile-flow.png', fullPage: true });
    await mobile.getByRole('button', { name: 'Detener vigilancia', exact: true }).tap();
    return { test: 'mobile-ui-scripted-detections', passed: true, result, errors };
  } finally { await context.close(); }
}
