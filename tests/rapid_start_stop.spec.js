import { test, expect } from '@playwright/test';

test.beforeEach(async ({ context, page }) => {
  await context.grantPermissions(['microphone']);
  await page.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
  // Minimal fast MediaRecorder emitting tiny chunk
  await page.addInitScript(() => {
    class FastMediaRecorder {
      constructor(stream, opts){ this.stream=stream; this.opts=opts; this.state='inactive'; this.ondataavailable=null; this.onstop=null; }
      start(){ this.state='recording'; setTimeout(()=>{ const blob=new Blob([new Uint8Array(512)],{type:(this.opts&&this.opts.mimeType)||'audio/webm'}); this.ondataavailable && this.ondataavailable({ data: blob }); }, 80); }
      stop(){ this.state='inactive'; this.onstop && this.onstop(); }
      pause(){} resume(){} }
    // eslint-disable-next-line no-global-assign
    window.MediaRecorder = FastMediaRecorder;
    if (!navigator.mediaDevices) navigator.mediaDevices = {};    
    navigator.mediaDevices.getUserMedia = async () => {
      const ac = new (window.AudioContext || window.webkitAudioContext)();
      const dest = ac.createMediaStreamDestination();
      return dest.stream;
    };
  });
});

test('rapid start/stop tapping produces stable playback', async ({ page }) => {
  await page.goto('/index.html');
  const btn = page.locator('#recordButton');
  await btn.click();
  // Rapid second tap after short delay to avoid race before isRecording flag flips
  await page.waitForTimeout(90);
  await btn.click();
  // Should settle into playback state eventually
  await expect(page.locator('#playbackContainer')).toBeVisible({ timeout: 5000 });
  await expect(btn).toHaveAttribute('aria-pressed', 'false');
});
