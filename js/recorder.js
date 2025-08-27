import { els, canvasCtx } from './dom.js';
import { translations } from './translations.js';
import { state, DEFAULT_GAIN, SIZE_LIMIT_BYTES, TARGET_RMS, AGC_INTERVAL, AGC_SMOOTHING, MIN_GAIN, MAX_GAIN } from './state.js';
import { formatTime, resizeCanvasToDisplaySize } from './utils.js';

export function showInitializing() {
  els.recordButton.disabled = true;
  els.recordButton.classList.add('opacity-50', 'cursor-not-allowed');
  els.statusDiv.innerHTML = `<span class="text-sm text-gray-600">${translations[state.currentLang].initializing}</span>`;
  // Added mic permission guidance timeout
  try { if (state.micInitTimeout) clearTimeout(state.micInitTimeout); } catch (e) {}
  state.micInitTimeout = setTimeout(() => {
    if (!state.isRecording) {
      const tip = document.getElementById('micPermissionTip');
      if (!tip) {
        const div = document.createElement('div');
        div.id = 'micPermissionTip';
        div.className = 'mt-2 text-xs text-gray-500';
        div.textContent = translations[state.currentLang].permission_tip || '';
        els.statusDiv.appendChild(div);
      }
    }
  }, 3500);
}

export function clearInitializing() {
  if (!state.isRecording) {
    els.recordButton.disabled = false;
    els.recordButton.classList.remove('opacity-50', 'cursor-not-allowed');
    els.statusDiv.textContent = '';
  }
}

export function pauseRecording() {
  if (state.mediaRecorder && state.mediaRecorder.state === 'recording') {
    state.mediaRecorder.pause();
    state.isPaused = true;
    clearInterval(state.timerInterval);
    cancelAnimationFrame(state.animationFrameId);
  // Stop AGC while paused to save resources
  try { stopAGC(); } catch (e) {}
    els.pauseResumeText.textContent = translations[state.currentLang].resume;
    els.pauseResumeButton.setAttribute('aria-label', translations[state.currentLang].resume_aria);
    els.pauseResumeButton.setAttribute('aria-pressed', 'true');
    els.pauseIcon.classList.add('hidden');
    els.resumeIcon.classList.remove('hidden');
    const statusText = els.statusDiv.querySelector('span:not(#timer)');
    if (statusText) statusText.textContent = translations[state.currentLang].paused_status;
    const indicator = els.statusDiv.querySelector('.recording-indicator');
    if (indicator) indicator.style.animation = 'none';
  }
}

export function resumeRecording() {
  if (state.mediaRecorder && state.mediaRecorder.state === 'paused') {
    state.mediaRecorder.resume();
    state.isPaused = false;
  // Resume AGC
  try { startAGC(); } catch (e) {}
    drawVisualizer();
    state.timerInterval = setInterval(() => {
      state.secondsElapsed++;
      const timerElement = document.getElementById('timer');
      if (timerElement) timerElement.textContent = formatTime(state.secondsElapsed);
    }, 1000);
    els.pauseResumeText.textContent = translations[state.currentLang].pause;
    els.pauseResumeButton.setAttribute('aria-label', translations[state.currentLang].pause_aria);
  els.pauseResumeButton.setAttribute('aria-pressed', 'false');
    els.pauseIcon.classList.remove('hidden');
    els.resumeIcon.classList.add('hidden');
    const statusText = els.statusDiv.querySelector('span:not(#timer)');
    if (statusText) statusText.textContent = translations[state.currentLang].recording_status;
    const indicator = els.statusDiv.querySelector('.recording-indicator');
    if (indicator) indicator.style.animation = '';
  }
}

export async function initiateNewRecording() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    clearInitializing();
    await startRecording(stream);
  } catch (error) {
    console.error('Error accessing microphone:', error);
    clearInitializing();
    showMicErrorBoundary(error);
  }
}

// Present a richer error boundary for microphone failures with retry guidance
function showMicErrorBoundary(err) {
  const t = translations[state.currentLang];
  const detail = err && err.name ? ` (${err.name})` : '';
  els.statusDiv.innerHTML = '';
  const container = document.createElement('div');
  container.className = 'w-full text-left text-sm bg-red-50 border border-red-200 text-red-800 rounded-md p-3 space-y-2';
  container.innerHTML = `
    <div class="font-semibold">${t.error_mic}${detail}</div>
    <ul class="list-disc list-inside space-y-1">
      <li>Check browser permission: microphone must be allowed.</li>
      <li>Close other apps using the mic (Zoom, Teams, etc.).</li>
      <li>If using Safari/iOS: ensure you are not in Private Mode.</li>
      <li>Reload the page after granting permission.</li>
    </ul>
    <button type="button" id="retryMicBtn" class="mt-1 inline-flex items-center px-3 py-1.5 bg-[#F95000] text-white rounded hover:bg-[#E04800] text-xs font-semibold">Retry</button>
  `;
  els.statusDiv.appendChild(container);
  const retryBtn = container.querySelector('#retryMicBtn');
  if (retryBtn) {
    retryBtn.addEventListener('click', async () => {
      showInitializing();
      await initiateNewRecording();
    });
  }
}

export function drawVisualizer() {
  state.animationFrameId = requestAnimationFrame(drawVisualizer);
  if (!state.analyser) return;
  const dataArray = new Uint8Array(state.analyser.frequencyBinCount);
  state.analyser.getByteTimeDomainData(dataArray);
  canvasCtx.fillStyle = '#f7fafc';
  canvasCtx.fillRect(0, 0, els.canvas.width, els.canvas.height);
  canvasCtx.lineWidth = 2;
  canvasCtx.strokeStyle = '#F95000';
  canvasCtx.beginPath();
  const sliceWidth = (els.canvas.width * 1.0) / state.analyser.frequencyBinCount;
  let x = 0;
  for (let i = 0; i < state.analyser.frequencyBinCount; i++) {
    const v = dataArray[i] / 128.0;
    const y = (v * els.canvas.height) / 2;
    if (i === 0) canvasCtx.moveTo(x, y); else canvasCtx.lineTo(x, y);
    x += sliceWidth;
  }
  canvasCtx.lineTo(els.canvas.width, els.canvas.height / 2);
  canvasCtx.stroke();
}

function startAGC() {
  stopAGC();
  if (!state.analyser || !state.gainNode) return;
  state.agcIntervalId = setInterval(() => {
    try {
      const buf = new Float32Array(state.analyser.fftSize);
      state.analyser.getFloatTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
      const rms = Math.sqrt(sum / buf.length) || 1e-9;
      const factor = TARGET_RMS / rms;
      const smoothed = 1 + (factor - 1) * AGC_SMOOTHING;
      let newGain = state.gainNode.gain.value * smoothed;
      newGain = Math.max(MIN_GAIN, Math.min(MAX_GAIN, newGain));
      state.gainNode.gain.value = newGain;
      // Silent mic detection: if RMS stays below threshold for ~5s (20 * 250ms)
      if (!state.silentWarningShown && !state.isPaused) {
        if (rms < 0.004) state.silentLowCount++; else state.silentLowCount = 0;
        if (state.silentLowCount > 20) {
          state.silentWarningShown = true;
            const existing = document.getElementById('silentWarning');
            if (!existing) {
              const warn = document.createElement('div');
              warn.id = 'silentWarning';
              warn.className = 'mt-2 text-xs text-amber-600 font-medium';
              warn.textContent = translations[state.currentLang].silent_warning || '';
              els.statusDiv.appendChild(warn);
            }
        }
      }
    } catch (e) {
      /* ignore */
    }
  }, AGC_INTERVAL);
}

function stopAGC() {
  if (state.agcIntervalId) {
    clearInterval(state.agcIntervalId);
    state.agcIntervalId = null;
  }
}

export async function startRecording(stream) {
  state.isRecording = true;
  state.isPaused = false;
  state.audioChunks = [];
  state.stoppedByLimit = false;
  state.bytesRecorded = 0;
  state.silentLowCount = 0;
  state.silentWarningShown = false;
  const options = state.supportedMimeType ? { mimeType: state.supportedMimeType } : {};

  if (!state.audioCtx) {
    try {
      state.audioCtx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    } catch (e) {
      state.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
  }

  try {
    if (state.audioCtx.state === 'suspended' && typeof state.audioCtx.resume === 'function') await state.audioCtx.resume();
  } catch (e) {}

  // Safari priming
  try {
    const primingBuf = state.audioCtx.createBuffer(1, 256, state.audioCtx.sampleRate);
    const primingSrc = state.audioCtx.createBufferSource();
    primingSrc.buffer = primingBuf;
    primingSrc.connect(state.audioCtx.destination);
    primingSrc.start();
    primingSrc.stop(state.audioCtx.currentTime + 0.01);
  } catch (e) {}

  state.currentStream = stream;
  state.sourceNode = state.audioCtx.createMediaStreamSource(stream);
  state.gainNode = state.audioCtx.createGain();
  state.compressorNode = state.audioCtx.createDynamicsCompressor();
  const destination = state.audioCtx.createMediaStreamDestination();
  state.destinationNode = destination;
  state.analyser = state.audioCtx.createAnalyser();
  state.analyser.fftSize = 2048;
  state.gainNode.gain.value = DEFAULT_GAIN;
  try {
    state.compressorNode.threshold.setValueAtTime(-14, state.audioCtx.currentTime);
    state.compressorNode.knee.setValueAtTime(10, state.audioCtx.currentTime);
    state.compressorNode.ratio.setValueAtTime(6, state.audioCtx.currentTime);
    state.compressorNode.attack.setValueAtTime(0.003, state.audioCtx.currentTime);
    state.compressorNode.release.setValueAtTime(0.25, state.audioCtx.currentTime);
  } catch (e) {}
  state.sourceNode.connect(state.gainNode);
  state.gainNode.connect(state.compressorNode);
  state.compressorNode.connect(state.analyser);
  state.compressorNode.connect(destination);
  startAGC();

  try {
    state.mediaRecorder = new MediaRecorder(destination.stream, options);
  } catch (e) {
    try {
      state.mediaRecorder = new MediaRecorder(stream, options);
    } catch (err) {
      state.mediaRecorder = new MediaRecorder(stream);
    }
  }

  state.mediaRecorder.ondataavailable = (event) => {
    if (event.data.size > 0) {
      state.audioChunks.push(event.data);
      state.bytesRecorded += event.data.size;
      const totalSize = state.bytesRecorded;
      // Update progress bar UI
      try {
        const percent = Math.min(100, Math.floor((totalSize / SIZE_LIMIT_BYTES) * 100));
        const pb = document.getElementById('sizeProgressBar');
        const pt = document.getElementById('sizeProgressText');
        if (pb) pb.style.width = percent + '%';
        if (pt) {
          const template = translations[state.currentLang].size_used_template || '{PERCENT}%';
          pt.textContent = template.replace('{PERCENT}', percent.toString());
        }
      } catch (e) {}
      if (totalSize >= SIZE_LIMIT_BYTES) {
        state.stoppedByLimit = true;
        stopRecording();
      }
    }
  };

  state.mediaRecorder.onstop = () => {
    state.audioBlob = new Blob(state.audioChunks, { type: state.supportedMimeType });
    const audioUrl = URL.createObjectURL(state.audioBlob);
    if (els.audioPlayback.dataset.objectUrl) {
      try { URL.revokeObjectURL(els.audioPlayback.dataset.objectUrl); } catch (e) {}
    }
    els.audioPlayback.src = audioUrl;
    els.audioPlayback.dataset.objectUrl = audioUrl;
    els.playbackContainer.classList.remove('hidden');
    els.recordButton.querySelector('span').textContent = translations[state.currentLang].record_again;
    els.recordButton.setAttribute('aria-label', translations[state.currentLang].record_again_aria);
    els.recordButton.setAttribute('aria-pressed', 'false');
    els.recordButton.classList.remove('bg-red-600', 'hover:bg-red-700');
    els.recordButton.classList.add('bg-[#F95000]', 'hover:bg-[#E04800]');
    if (state.stoppedByLimit) {
      els.statusDiv.innerHTML = `<span class="text-sm font-semibold text-red-600">${translations[state.currentLang].limit_reached}</span>`;
    } else {
      els.statusDiv.innerHTML = '';
    }
    // Hide progress UI
    try {
      const wrap = document.getElementById('sizeProgress');
      const text = document.getElementById('sizeProgressText');
      if (wrap) wrap.classList.add('hidden');
      if (text) text.classList.add('hidden');
    } catch (e) {}
    state.isRecording = false;
    try { stopAGC(); } catch (e) {}
    if (stream) stream.getTracks().forEach((t) => t.stop());
  };

  try {
    state.mediaRecorder.start(250);
  } catch (e) {
    state.mediaRecorder.start();
  }

  els.visualizerContainer.classList.remove('hidden');
  resizeCanvasToDisplaySize(els.canvas);
  drawVisualizer();
  els.recordButton.querySelector('span').textContent = translations[state.currentLang].stop_recording;
  els.recordButton.setAttribute('aria-label', translations[state.currentLang].stop_recording_aria);
  els.recordButton.setAttribute('aria-pressed', 'true');
  els.recordButton.classList.remove('bg-[#F95000]', 'hover:bg-[#E04800]');
  els.recordButton.classList.add('bg-red-600', 'hover:bg-red-700');
  els.pauseResumeButton.classList.remove('hidden');
  els.pauseResumeText.textContent = translations[state.currentLang].pause;
  els.pauseResumeButton.setAttribute('aria-label', translations[state.currentLang].pause_aria);
  els.pauseIcon.classList.remove('hidden');
  els.resumeIcon.classList.add('hidden');
  state.secondsElapsed = 0;
  els.statusDiv.innerHTML = `<div class="recording-indicator"></div> <span>${translations[state.currentLang].recording_status}</span> <span id="timer" class="font-mono tabular-nums">${formatTime(state.secondsElapsed)}</span>`;
  // Show and reset progress bar
  try {
    const progressWrap = document.getElementById('sizeProgress');
    const progressBar = document.getElementById('sizeProgressBar');
    const progressText = document.getElementById('sizeProgressText');
    if (progressWrap && progressBar && progressText) {
      progressWrap.classList.remove('hidden');
      progressText.classList.remove('hidden');
      progressBar.style.width = '0%';
      const template = translations[state.currentLang].size_used_template || '{PERCENT}%';
      progressText.textContent = template.replace('{PERCENT}', '0');
    }
  } catch (e) {}
  const timerElement = document.getElementById('timer');
  state.timerInterval = setInterval(() => {
    state.secondsElapsed++;
    if (timerElement) timerElement.textContent = formatTime(state.secondsElapsed);
  }, 1000);
  els.playbackContainer.classList.add('hidden');
  els.audioPlayback.playbackRate = 1;
  document.querySelectorAll('.speed-btn').forEach((b) => {
    b.classList.remove('bg-[#0066DD]', 'text-white');
    b.classList.add('bg-gray-200', 'text-gray-700');
  });
  const normalBtn = document.querySelector('.speed-btn[data-speed="1"]');
  if (normalBtn) {
    normalBtn.classList.add('bg-[#0066DD]', 'text-white');
    normalBtn.classList.remove('bg-gray-200', 'text-gray-700');
  }
}

export function stopRecording() {
  if (state.mediaRecorder && state.mediaRecorder.state !== 'inactive') {
    try { state.mediaRecorder.stop(); } catch (e) {}
    clearInterval(state.timerInterval);
    els.pauseResumeButton.classList.add('hidden');
    cancelAnimationFrame(state.animationFrameId);
    canvasCtx.clearRect(0, 0, els.canvas.width, els.canvas.height);
    els.visualizerContainer.classList.add('hidden');
  }
  try {
    if (state.currentStream) {
      state.currentStream.getTracks().forEach((t) => { try { t.stop(); } catch (e) {} });
      state.currentStream = null;
    }
  } catch (e) {}
  try { stopAGC(); } catch (e) {}
  try {
    if (state.sourceNode) { try { state.sourceNode.disconnect(); } catch (e) {} state.sourceNode = null; }
    if (state.gainNode) { try { state.gainNode.disconnect(); } catch (e) {} }
    if (state.compressorNode) { try { state.compressorNode.disconnect(); } catch (e) {} }
    if (state.analyser) { try { state.analyser.disconnect(); } catch (e) {} state.analyser = null; }
    if (state.destinationNode) { try { state.destinationNode.disconnect(); } catch (e) {} state.destinationNode = null; }
  } catch (e) {}
  try {
    if (els.audioPlayback && els.audioPlayback.dataset && els.audioPlayback.dataset.objectUrl) {
      try { URL.revokeObjectURL(els.audioPlayback.dataset.objectUrl); } catch (e) {}
      delete els.audioPlayback.dataset.objectUrl;
    }
  } catch (e) {}
  try {
    if (state.audioCtx && typeof state.audioCtx.suspend === 'function') state.audioCtx.suspend();
  } catch (e) {}
}

export function setupSpeedButtons() {
  const speedButtons = document.querySelectorAll('.speed-btn');
  speedButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const speed = parseFloat(btn.dataset.speed);
      els.audioPlayback.playbackRate = speed;
      speedButtons.forEach((b) => {
        b.classList.remove('bg-[#0066DD]', 'text-white');
        b.classList.add('bg-gray-200', 'text-gray-700');
      });
      btn.classList.add('bg-[#0066DD]', 'text-white');
      btn.classList.remove('bg-gray-200', 'text-gray-700');
    });
  });
}

export function detectMimeSupport() {
  const mimeCandidates = [
    { mime: 'audio/webm;codecs=opus', ext: 'webm' },
    { mime: 'audio/mp4', ext: 'mp4' },
    { mime: 'audio/aac', ext: 'mp4' },
    { mime: 'audio/ogg;codecs=opus', ext: 'ogg' },
    { mime: 'audio/wav', ext: 'wav' }
  ];
  for (const candidate of mimeCandidates) {
    try {
      if (MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(candidate.mime)) {
        state.supportedMimeType = candidate.mime;
        state.fileExtension = candidate.ext;
        break;
      }
    } catch (e) {}
  }
  if (!state.supportedMimeType) {
    state.supportedMimeType = '';
    state.fileExtension = 'wav';
  }
}
