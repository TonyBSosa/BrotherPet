import { chromium } from 'playwright';
const browser = await chromium.launch({channel:'msedge',args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
try {
  const camera = await browser.newPage({viewport:{width:390,height:844}});
  const viewer = await browser.newPage();
  for (const page of [camera, viewer]) page.setDefaultTimeout(9000);
  const origin = 'https://brotherpet.amplify.app/';
  await viewer.goto(origin + '?mode=caregiver');
  await viewer.waitForSelector('#pair-form');
  if (await viewer.isVisible('.events-section')) throw Error('History visible before pairing');
  await camera.goto(origin + '?mode=camera');
  await camera.click('#toggle-btn');
  await camera.waitForFunction(() => document.querySelector('#camera-pin').textContent.length >= 8, null, {timeout:45000});
  const pin = await camera.textContent('#camera-pin');
  await viewer.fill('#pair-code',pin);
  await viewer.click('#pair-submit');
  await viewer.waitForSelector('#paired-panel');
  await camera.getByText('Cuidador vinculado').first().waitFor();
  await camera.click('#toggle-btn');
  await viewer.waitForSelector('#pair-form');
  await viewer.reload();
  await viewer.waitForSelector('#pair-form');
  console.log('PASS unpaired, camera start, pairing, stop, reload');
} finally { await browser.close(); }
