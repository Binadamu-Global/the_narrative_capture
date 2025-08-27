import { test, expect } from '@playwright/test';

test.beforeEach(async ({ context, page }) => {
  await context.grantPermissions(['microphone']);
  await page.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
  await page.addInitScript(() => {
    // Emits small chunks first, then a huge chunk after resume to trigger limit
    class PauseLimitRecorder {
      constructor(stream, opts){ this.stream=stream; this.opts=opts; this.state='inactive'; this.ondataavailable=null; this.onstop=null; this._emitted=0; }
      start(){ this.state='recording'; setTimeout(()=>this._emitSmall(),40); }
      _emitSmall(){ if(this.state!=='recording') return; const blob=new Blob([new Uint8Array(1024*50)],{type:(this.opts&&this.opts.mimeType)||'audio/webm'}); this.ondataavailable && this.ondataavailable({ data: blob }); if(++this._emitted<5) setTimeout(()=>this._emitSmall(),80); }
      pause(){ this.state='paused'; }
      resume(){ this.state='recording'; setTimeout(()=>{ const big=new Blob([new Uint8Array(11*1024*1024)],{type:(this.opts&&this.opts.mimeType)||'audio/webm'}); this.ondataavailable && this.ondataavailable({ data: big }); },120); }
      stop(){ this.state='inactive'; this.onstop && this.onstop(); }
    }
    // eslint-disable-next-line no-global-assign
    window.MediaRecorder = PauseLimitRecorder;
    if (!navigator.mediaDevices) navigator.mediaDevices = {};    
    navigator.mediaDevices.getUserMedia = async () => {
      const ac = new (window.AudioContext || window.webkitAudioContext)();
      const dest = ac.createMediaStreamDestination();
      return dest.stream;
    };
  });
});

test('pause then hit size limit still saves blob and shows limit message', async ({ page }) => {
  await page.goto('/index.html');
  const record = page.locator('#recordButton');
  await record.click();
  const pauseBtn = page.locator('#pauseResumeButton');
  // Wait for pause button to appear after recording starts
  await expect(pauseBtn).toBeVisible({ timeout: 5000 });
  await pauseBtn.click();
  // Resume -> triggers large chunk -> limit
  await pauseBtn.click();
  await expect(page.locator('#status')).toContainText(/10 MB limit reached|Límite de 10 MB alcanzado/i, { timeout: 8000 });
  await expect(page.locator('#playbackContainer')).toBeVisible({ timeout: 4000 });
});
