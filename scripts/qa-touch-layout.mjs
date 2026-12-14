// Run with node scripts/qa-touch-layout.mjs [path-to-candidate-stylesheet].
// Use a synthetic stream and no model download. Check geometry, not recognition.
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const css = await readFile(process.argv[2] || 'src/styles.css', 'utf8');
const server = await createServer({ server: { host: '127.0.0.1', port: 5198, hmr: false } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ hasTouch: true, isMobile: true });
  page.setDefaultTimeout(6000);
  await page.route('**/src/styles.css*', route => route.fulfill({
    contentType: 'application/javascript',
    body: 'document.head.appendChild(document.createElement("style")).textContent=' + JSON.stringify(css)
  }));
  await page.route('**/src/detector.ts*', route => route.fulfill({
    contentType: 'application/javascript',
    body: `export class DogDetector {
      async load() { this.ready = true }
      isReady() { return this.ready }
      isInferring() { return false }
      getMetrics() { return {status:this.ready?'ready':'idle', backend:'wasm'} }
      async detect() { return [] }
      dispose() {}
    }`
  }));
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const canvas = document.createElement('canvas');
      [canvas.width, canvas.height] = location.search.slice(1).split('x').map(Number);
      const ctx = canvas.getContext('2d');
      setInterval(() => ctx.fillRect(0, 0, canvas.width, canvas.height), 80);
      return canvas.captureStream(12);
    };
  });
  const failures = [];
  let cases = 0;
  for (const source of ['640x480', '1280x720', '480x640']) {
    await page.goto(server.resolvedUrls.local[0] + '?' + source);
    await page.tap('#toggle-btn');
    await page.waitForFunction(() => Number(document.querySelector('#metric-frames').textContent) > 2);
    for (const [width, height] of [[360,800],[393,852],[412,915],[800,360],[852,393],[915,412]]) {
      cases++;
      await page.setViewportSize({width, height});
      await page.tap('#edit-line-btn');
      await page.waitForSelector('.video-stage.is-editing');
      const canvas = page.locator('#overlay-canvas');
      await canvas.evaluate(el => el.scrollIntoView({block:'center'}));
      const result = await page.evaluate(() => {
        const video = document.querySelector('video').getBoundingClientRect();
        const overlay = document.querySelector('canvas').getBoundingClientRect();
        const small = [...document.querySelectorAll('button, input, select, a.btn')].filter(el => {
          const r = el.getBoundingClientRect();
          return r.width < 44 || r.height < 44;
        }).map(el => el.id || el.tagName);
        return {
          offset: Math.max(...['top','left','right','bottom'].map(k => Math.abs(video[k] - overlay[k]))),
          overflow: document.documentElement.scrollWidth - innerWidth, small
        };
      });
      const tap = async x => {
        const box = await canvas.boundingBox();
        await page.touchscreen.tap(box.x + box.width * x, box.y + box.height / 2);
      };
      await tap(.15);
      const pointA = (await page.textContent('#line-help')).includes('punto B');
      await tap(.85);
      const saved = (await page.textContent('#line-help')).includes('guardada') &&
        (await page.getAttribute('#edit-line-btn', 'aria-pressed')) === 'false';
      if (!saved) await page.tap('#edit-line-btn');
      if (!pointA || !saved || result.offset > 1 || result.overflow > 0 || result.small.length) {
        failures.push({ source, width, height, pointA, saved, ...result });
      }
    }
  }
  console.log(JSON.stringify({cases, failures}));
  if (failures.length) process.exitCode = 1;
} finally {
  await browser?.close();
  await server.close();
}
