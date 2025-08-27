import { test, expect } from '@playwright/test';

test.beforeEach(async ({ context, page }) => {
  await context.grantPermissions(['microphone']);
  await page.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
});

test.beforeEach(async ({ page }) => {
  // Add lightweight MediaRecorder mock to ensure stable start
  await page.addInitScript(() => {
    class SimpleMediaRecorder { constructor(stream, opts){ this.stream=stream; this.opts=opts; this.state='inactive'; this.ondataavailable=null; this.onstop=null; }
      start(){ this.state='recording'; this._int=setInterval(()=>{ const blob=new Blob([new Uint8Array(4000)],{type:(this.opts&&this.opts.mimeType)||'audio/webm'}); this.ondataavailable && this.ondataavailable({ data: blob }); },200); }
      stop(){ clearInterval(this._int); this.state='inactive'; this.onstop && this.onstop(); }
      pause(){ this.state='paused'; }
      resume(){ this.state='recording'; }
    }
    // eslint-disable-next-line no-global-assign
    window.MediaRecorder = SimpleMediaRecorder;
    if (!navigator.mediaDevices) navigator.mediaDevices = {};    
    navigator.mediaDevices.getUserMedia = async () => {
      const ac = new (window.AudioContext || window.webkitAudioContext)();
      const dest = ac.createMediaStreamDestination();
      return dest.stream;
    };
  });
});

test('switch language mid-record updates dynamic labels', async ({ page }) => {
  await page.goto('/index.html');
  const record = page.locator('#recordButton');
  await record.click();
  await expect(page.locator('#status')).toContainText(/Recording|Grabando/i, { timeout: 5000 });
  // Switch to ES during recording
  await page.locator('button.lang-btn', { hasText: 'ES' }).click();
  await expect(page.locator('#recordButton span')).toHaveText(/Detener Grabación/);
  // Switch back to EN
  await page.locator('button.lang-btn', { hasText: 'EN' }).click();
  await expect(page.locator('#recordButton span')).toHaveText(/Stop Recording/);
  // Stop
  await record.click();
  await expect(page.locator('#playbackContainer')).toBeVisible();
});
