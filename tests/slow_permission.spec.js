import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
  // Simulate slow permission: resolve getUserMedia after 4500ms
  await page.addInitScript(() => {
    const orig = navigator.mediaDevices && navigator.mediaDevices.getUserMedia;
    if (!navigator.mediaDevices) navigator.mediaDevices = {};
  navigator.mediaDevices.getUserMedia = (constraints) => new Promise((resolve, _reject) => {
      setTimeout(() => {
        if (orig) { orig.call(navigator.mediaDevices, constraints).then(resolve).catch(()=>resolve(new MediaStream())); return; }
        resolve(new MediaStream());
      }, 4500);
    });
  });
});

test('slow permission shows guidance tip then starts recording', async ({ page }) => {
  await page.goto('/index.html');
  await page.locator('#recordButton').click();
  // Permission tip after ~3.5s
  await expect(page.locator('#micPermissionTip')).toBeVisible({ timeout: 5000 });
  // Eventually recording status appears
  await expect(page.locator('#status')).toContainText(/Recording|Grabando/i, { timeout: 8000 });
});
