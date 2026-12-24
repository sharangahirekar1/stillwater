import { chromium } from 'playwright-core';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage();
page.on('pageerror', (e) => console.error(e.message));
page.on('console', (m) => console.log(m.text().slice(0, 200)));
await page.goto('http://127.0.0.1:5173/');
await page.evaluate(() => document.fonts.ready);
async function capture(name, width = 1440, height = 900) {
  await page.setViewportSize({ width, height });
  await page.waitForTimeout(320);
  await page.screenshot({ path: '/tmp/still-' + name + '.png' });
}
await capture('home');
await capture('wide', 1366, 768);
await capture('mobile', 390, 844);
await capture('tablet', 820, 1050);
await capture('low', 844, 390);
await page.locator('#start').click();
await capture('mode');
await page.locator('[data-action=spectra]').click();
await capture('consent', 390, 844);
await page.locator('[data-action=start]:visible').last().click();
await page.locator('[data-action=button]').click();
await capture('active');
await capture('phoneplay', 390, 844);
await browser.close();
