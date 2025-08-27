import { test, expect } from '@playwright/test';

test.beforeEach(async ({ context, page }) => {
  await context.grantPermissions(['microphone']);
  await page.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
});

test('pause/resume updates status text & aria-pressed', async ({ page }) => {
  await page.goto('/index.html');
  const recordButton = page.locator('#recordButton');
  await expect(recordButton).toBeEnabled();
  await recordButton.click();
  await expect(page.locator('#status')).toContainText(/Recording|Grabando/i, { timeout: 5000 });
  await expect(recordButton).toHaveAttribute('aria-pressed', 'true');
  const pauseResume = page.locator('#pauseResumeButton');
  await expect(pauseResume).toBeVisible();
  await pauseResume.click();
  await expect(page.locator('#status')).toContainText(/Paused|Pausado/i);
  await expect(pauseResume).toHaveAttribute('aria-pressed', 'true');
  // Resume
  await pauseResume.click();
  await expect(page.locator('#status')).toContainText(/Recording|Grabando/i);
  await expect(pauseResume).toHaveAttribute('aria-pressed', 'false');
  // Stop
  await recordButton.click();
  await expect(page.locator('#playbackContainer')).toBeVisible({ timeout: 5000 });
  await expect(recordButton).toHaveAttribute('aria-pressed', 'false');
});
