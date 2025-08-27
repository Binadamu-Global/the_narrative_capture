import { test, expect } from '@playwright/test';

test.beforeEach(async ({ context, page }) => {
  await context.grantPermissions(['microphone']);
  await page.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
  await page.addInitScript(() => {
    // Emits ~1MB chunks repeatedly then final chunk to cross limit
    class IncrementalRecorder {
      constructor(stream, opts){ this.stream=stream; this.opts=opts; this.state='inactive'; this.ondataavailable=null; this.onstop=null; this._count=0; }
      start(){ this.state='recording'; setTimeout(()=>this._emit(),30); }
      _emit(){ if(this.state!=='recording') return; const size = this._count < 9 ? 1024*1024 : 2*1024*1024; const blob=new Blob([new Uint8Array(size)],{type:(this.opts&&this.opts.mimeType)||'audio/webm'}); this.ondataavailable && this.ondataavailable({ data: blob }); this._count++; if(this._count < 10) setTimeout(()=>this._emit(),40); }
      stop(){ this.state='inactive'; this.onstop && this.onstop(); }
      pause(){} resume(){} }
    // eslint-disable-next-line no-global-assign
    window.MediaRecorder = IncrementalRecorder;
    if (!navigator.mediaDevices) navigator.mediaDevices = {};    
    navigator.mediaDevices.getUserMedia = async () => {
      const ac = new (window.AudioContext || window.webkitAudioContext)();
      const dest = ac.createMediaStreamDestination();
      return dest.stream; // has an audio track
    };
  });
});

test('incremental chunks reach limit and stop', async ({ page }) => {
  await page.goto('/index.html');
  await page.locator('#recordButton').click();
  await expect(page.locator('#status')).toContainText(/10 MB limit reached|Límite de 10 MB alcanzado/i, { timeout: 8000 });
  await expect(page.locator('#playbackContainer')).toBeVisible();
});
