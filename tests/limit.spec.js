import { test, expect } from '@playwright/test';

// For this test we mock MediaRecorder to emit a big chunk exceeding 10MB quickly.
test.beforeEach(async ({ page, context }) => {
  await context.grantPermissions(['microphone']);
  await page.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
  await page.addInitScript(() => {
    const BIG_SIZE = 10 * 1024 * 1024 + 1024; // just over 10MB
    class BigChunkMediaRecorder {
      constructor(stream, options) {
        this.stream = stream;
        this.options = options;
        this.state = 'inactive';
        this.ondataavailable = null;
        this.onstop = null;
      }
      start() {
        this.state = 'recording';
        const bigArray = new Uint8Array(BIG_SIZE);
        const blob = new Blob([bigArray], { type: (this.options && this.options.mimeType) || 'audio/webm' });
        setTimeout(() => { this.ondataavailable && this.ondataavailable({ data: blob }); }, 40);
      }
      stop() { this.state = 'inactive'; this.onstop && this.onstop(); }
      pause() { this.state = 'paused'; }
      resume() { this.state = 'recording'; }
    }
    // eslint-disable-next-line no-global-assign
    window.MediaRecorder = BigChunkMediaRecorder;
    if (!navigator.mediaDevices) navigator.mediaDevices = {};
    const origGetUserMedia = navigator.mediaDevices.getUserMedia;
    navigator.mediaDevices.getUserMedia = async (constraints) => {
      if (origGetUserMedia) {
        try { return await origGetUserMedia.call(navigator.mediaDevices, constraints); } catch (e) { /* fallback */ }
      }
      // Create an empty audio MediaStream using AudioContext destination (silent track)
      const ac = new (window.AudioContext || window.webkitAudioContext)();
      const dest = ac.createMediaStreamDestination();
      // Provide a stop method on each track
      dest.stream.getTracks().forEach(t => { t.stop = () => { try { ac.close(); } catch(_) {} }; });
      return dest.stream;
    };
  });
});

test('recording stops when 10MB size limit reached', async ({ page }) => {
  await page.goto('/index.html');
  const recordButton = page.locator('#recordButton');
  await expect(recordButton).toBeEnabled();
  await recordButton.click();
  // Wait for limit message
  await expect(page.locator('#status')).toContainText(/10 MB limit reached|Límite de 10 MB alcanzado/i, { timeout: 8000 });
  // Playback container should be visible since recording ended
  await expect(page.locator('#playbackContainer')).toBeVisible({ timeout: 5000 });
});
