import { test, expect } from '@playwright/test';

test.beforeEach(async ({ context, page }) => {
  await context.grantPermissions(['microphone']);
  await page.addInitScript(() => {
    // Mock very silent audio environment
    class MockAC {
      constructor() { this.sampleRate = 48000; this.currentTime = 0; this.state = 'running'; this.destination = {}; }
      resume() { return Promise.resolve(); }
      createBuffer(ch, len, rate) { return { ch, len, rate }; }
      createBufferSource() { return { connect: () => {}, start: () => {}, stop: () => {}, buffer: null }; }
      createMediaStreamSource(_stream) { return { connect: () => {} }; }
      createGain() { return { gain: { value: 1 }, connect: () => {} }; }
      createDynamicsCompressor() { const node = { connect: () => {} }; ['threshold','knee','ratio','attack','release'].forEach(p => node[p]={ setValueAtTime: () => {} }); return node; }
      createMediaStreamDestination() { return { stream: new MediaStream(), connect: () => {} }; }
      createAnalyser() { return { fftSize: 2048, get frequencyBinCount(){ return this.fftSize/2; }, getFloatTimeDomainData: (arr) => { for (let i=0;i<arr.length;i++) arr[i]=0; }, connect: () => {} }; }
    }
    // eslint-disable-next-line no-global-assign
    window.AudioContext = MockAC;
    class SilentMediaRecorder {
      constructor(stream, opts){ this.stream=stream; this.opts=opts; this.state='inactive'; this.ondataavailable=null; this.onstop=null; }
      start(){ this.state='recording'; const blob=new Blob([new Uint8Array(1024)],{type:(this.opts&&this.opts.mimeType)||'audio/webm'}); setInterval(()=>{ this.ondataavailable && this.ondataavailable({ data: blob }); }, 500); }
      stop(){ this.state='inactive'; this.onstop && this.onstop(); }
      pause(){ this.state='paused'; }
      resume(){ this.state='recording'; }
    }
    // eslint-disable-next-line no-global-assign
    window.MediaRecorder = SilentMediaRecorder;
    if (!navigator.mediaDevices) navigator.mediaDevices = {};    
    navigator.mediaDevices.getUserMedia = async () => new MediaStream();
  });
});

test('silent mic warning appears after a few seconds', async ({ page }) => {
  await page.goto('/index.html');
  const recordButton = page.locator('#recordButton');
  await recordButton.click();
  // Wait for recording to start OR silent warning to appear; fallback after 2s
  await page.waitForTimeout(2000);
  await expect(page.locator('#silentWarning')).toContainText(/not detecting audio|No detectamos entrada/i, { timeout: 8000 });
});
