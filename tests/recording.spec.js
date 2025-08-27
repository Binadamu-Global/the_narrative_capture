import { test, expect } from '@playwright/test';

test.beforeEach(async ({ context, page }) => {
  // Ensure mic permission granted (configured also in config)
  await context.grantPermissions(['microphone']);
  await page.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
});

test('basic record flow toggles aria-pressed & produces playback UI', async ({ page }) => {
  await page.goto('/index.html');
  const recordButton = page.locator('#recordButton');
  await expect(recordButton).toBeVisible();
  // Wait until button is enabled (not disabled by initializing state)
  await expect(recordButton).toBeEnabled({ timeout: 5000 });
  await recordButton.click();
  // Wait until status shows recording
  await expect(page.locator('#status')).toContainText(/Recording|Grabando/i, { timeout: 5000 });
  await expect(recordButton).toHaveAttribute('aria-pressed', 'true');
  // Allow recording logic to fully initialize
  await page.waitForTimeout(600);
  await recordButton.click();
  // Wait for text to change to Record Again
  await expect(recordButton.locator('span')).toHaveText(/Record Again|Grabar de Nuevo/i, { timeout: 5000 });
  await expect(recordButton).toHaveAttribute('aria-pressed', 'false');
  // Playback container should appear (allow some buffer)
  await expect(page.locator('#playbackContainer')).toBeVisible({ timeout: 5000 });
  // Verify download button present
  await expect(page.locator('#downloadButton')).toBeVisible();
});

test('language switch updates UI text', async ({ page }) => {
  await page.goto('/index.html');
  const esBtn = page.locator('button.lang-btn', { hasText: 'ES' });
  await esBtn.click();
  await expect(page.locator('[data-key="record"]')).toHaveText(/Grabar/);
  const enBtn = page.locator('button.lang-btn', { hasText: 'EN' });
  await enBtn.click();
  await expect(page.locator('[data-key="record"]')).toHaveText(/Record/);
});

test('speed control changes playbackRate', async ({ page }) => {
  await page.goto('/index.html');
  const recordButton = page.locator('#recordButton');
  await recordButton.click();
  await expect(page.locator('#status')).toContainText(/Recording|Grabando/i, { timeout: 5000 });
  await page.waitForTimeout(250);
  await recordButton.click();
  await expect(page.locator('#playbackContainer')).toBeVisible({ timeout: 5000 });
  const speed15 = page.locator('.speed-btn[data-speed="1.5"]');
  await expect(speed15).toBeVisible();
  await speed15.click();
  const rate = await page.$eval('#audioPlayback', (el) => el.playbackRate);
  expect(rate).toBe(1.5);
});
