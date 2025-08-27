import { test, expect } from '@playwright/test';

test.beforeEach(async ({ context, page }) => {
  await context.grantPermissions(['microphone']);
  // Mock MediaRecorder to emit a 1MB chunk so progress shows >0%
  await page.addInitScript(() => {
    class ProgressMediaRecorder {
      constructor(stream, options) {
        this.stream = stream; this.options = options; this.state = 'inactive';
        this.ondataavailable = null; this.onstop = null;
      }
      start() {
        this.state = 'recording';
        const size = 1024 * 1024; // 1MB
        const arr = new Uint8Array(size);
        const blob = new Blob([arr], { type: (this.options && this.options.mimeType) || 'audio/webm' });
        setTimeout(() => { this.ondataavailable && this.ondataavailable({ data: blob }); }, 150);
      }
      stop() { this.state = 'inactive'; this.onstop && this.onstop(); }
      pause() { this.state = 'paused'; }
      resume() { this.state = 'recording'; }
    }
    // eslint-disable-next-line no-global-assign
    window.MediaRecorder = ProgressMediaRecorder;
    if (!navigator.mediaDevices) navigator.mediaDevices = {};    
    const orig = navigator.mediaDevices.getUserMedia;
    navigator.mediaDevices.getUserMedia = async (c) => {
      if (orig) { try { return await orig.call(navigator.mediaDevices, c); } catch (e) {} }
      const ac = new (window.AudioContext || window.webkitAudioContext)();
      const dest = ac.createMediaStreamDestination();
      return dest.stream;
    };
  });
});

test('progress bar shows and updates percent', async ({ page }) => {
  await page.goto('/index.html');
  const recordButton = page.locator('#recordButton');
  await expect(recordButton).toBeEnabled();
  await recordButton.click();
  const wrap = page.locator('#sizeProgress');
  await expect(wrap).toBeVisible({ timeout: 4000 });
  const bar = page.locator('#sizeProgressBar');
  await expect(bar).toBeVisible();
  // Wait until width becomes at least 5%
  await page.waitForFunction(() => {
    const el = document.getElementById('sizeProgressBar');
    if (!el) return false;
    const w = el.style.width || '0%';
    return parseInt(w) >= 5;
  }, {}, { timeout: 6000 });
  const text = await page.locator('#sizeProgressText').textContent();
  expect(text).toMatch(/%/);
});
