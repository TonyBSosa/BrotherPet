import { chromium } from 'playwright';
const browser = await chromium.launch({channel:'msedge'});
try {
  const page = await browser.newPage({viewport:{width:390,height:844}});
  page.setDefaultTimeout(6000);
  await page.goto('https://brotherpet.amplify.app/');
  await page.locator('.js-open-start:visible').first().click();
  for (const mode of ['camera','caregiver']) {
    await page.click('#pick-' + mode + '-btn');
    await page.waitForURL('**/?mode=' + mode);
    await page.goBack();
    await page.waitForSelector('#picker-view');
    await page.goForward();
    await page.waitForSelector('#workspace-view');
    await page.reload();
    await page.waitForSelector('#workspace-view');
    await page.click('#workspace-back-btn');
    await page.waitForSelector('#picker-view');
  }
  await page.goBack();
  await page.waitForSelector('#landing-view');
  console.log('PASS browser back, forward, reload, app back and home');
} finally {
  await browser.close();
}
