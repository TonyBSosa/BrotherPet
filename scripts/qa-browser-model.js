async (page) => {
  const failures = [];
  page.on('pageerror', error => failures.push(error.message));
  await page.addInitScript(() => {
    window.__qaGaps = [];
    let previousTick = performance.now();
    setInterval(() => {
      const now = performance.now();
      window.__qaGaps.push(now - previousTick);
      previousTick = now;
    }, 50);
    // Synthetic camera source, real COCO-SSD: validates the inference loop,
    // not recognition accuracy or a physical camera.
    navigator.mediaDevices.getUserMedia = async () => {
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 480;
      const context = canvas.getContext('2d');
      context.fillStyle = '#d5dce5';
      context.fillRect(0, 0, 640, 480);
      const stream = canvas.captureStream(10);
      const timer = setInterval(() => {
        context.fillStyle = '#d5dce5';
        context.fillRect(0, 0, 640, 480);
        context.fillStyle = '#304060';
        context.fillRect((Date.now() / 20) % 580, 180, 60, 60);
      }, 100);
      stream.getTracks().forEach(track => track.addEventListener('ended', () => clearInterval(timer)));
      return stream;
    };
  });
  const target = new URL(page.url());
  target.search = '?backend=wasm';
  await page.goto(target.toString());
  await page.getByRole('button', { name: 'Iniciar vigilancia', exact: true }).click();
  let passed = true;
  try {
    await page.waitForFunction(() => Number(document.querySelector('#metric-frames').textContent) >= 20, null, { timeout: 45000 });
  } catch { passed = false; }
  const result = await page.evaluate(() => Object.fromEntries(
    ['status-detector', 'status-surveillance', 'metric-frames', 'metric-rate', 'analysis-step', 'banner-alert']
      .map(id => [id, document.getElementById(id).textContent])
  ));
  const responsiveness = await page.evaluate(() => {
    const gaps = window.__qaGaps.slice().sort((a, b) => a - b);
    return { ticks: gaps.length, maxGapMs: Math.round(gaps.at(-1) || 0), p95GapMs: Math.round(gaps[Math.floor(gaps.length * .95)] || 0) };
  });
  await page.getByRole('button', { name: 'Detener vigilancia', exact: true }).click();
  return { test: 'real-model-synthetic-camera', passed, result, responsiveness, failures };
}
