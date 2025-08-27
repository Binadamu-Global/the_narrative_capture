import { test, expect } from '@playwright/test';

test('unsupported browser shows fallback message and disables record', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
  await page.addInitScript(() => { window.MediaRecorder = undefined; });
  await page.goto('/index.html');
  const record = page.locator('#recordButton');
  await expect(record).toBeDisabled();
  await expect(page.locator('#status')).toContainText(/does not support audio recording|no soporta la grabación/i);
});
