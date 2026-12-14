async (page) => {
  const failures = [];
  page.on('pageerror', error => failures.push(error.message));
  await page.addInitScript(() => {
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
  await page.goto('http://127.0.0.1:5173/?backend=cpu');
  await page.getByRole('button', { name: 'Iniciar vigilancia', exact: true }).click();
  let passed = true;
  try {
    await page.waitForFunction(() => Number(document.querySelector('#metric-frames').textContent) >= 5, null, { timeout: 45000 });
  } catch { passed = false; }
  const result = await page.evaluate(() => Object.fromEntries(
    ['status-detector', 'status-surveillance', 'metric-frames', 'metric-rate', 'analysis-step', 'banner-alert']
      .map(id => [id, document.getElementById(id).textContent])
  ));
  await page.getByRole('button', { name: 'Detener vigilancia', exact: true }).click();
  return { test: 'real-model-synthetic-camera', passed, result, failures };
}
