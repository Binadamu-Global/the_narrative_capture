import { test, expect } from '@playwright/test';

test.beforeEach(async ({ context, page }) => {
  await context.grantPermissions(['microphone']);
  await page.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
  await page.addInitScript(() => {
    const OrigAC = window.AudioContext || window.webkitAudioContext;
    if (!OrigAC) return;
    const proto = OrigAC.prototype;
    const origClose = proto.close;
    proto.close = function(...args){ window.__closed = true; try { return origClose ? origClose.apply(this,args) : Promise.resolve(); } catch(e){ return Promise.resolve(); } };
  });
});

test('beforeunload triggers audio context close during recording', async ({ page }) => {
  await page.goto('/index.html');
  const record = page.locator('#recordButton');
  await record.click();
  await page.waitForTimeout(400); // allow context create
  await page.evaluate(() => window.dispatchEvent(new Event('beforeunload')));
  await page.waitForFunction(() => window.__closed === true, {}, { timeout: 8000 });
  expect(await page.evaluate(() => window.__closed)).toBe(true);
});
