import { els } from './dom.js';
import { state } from './state.js';
import { translations } from './translations.js';
import { setLanguage } from './i18n.js';
import { resizeCanvasToDisplaySize, sanitizeFileName, uniqueFileName } from './utils.js';
import { showInitializing, initiateNewRecording, stopRecording, pauseRecording, resumeRecording, setupSpeedButtons, detectMimeSupport } from './recorder.js';

// Language initialization
document.addEventListener('DOMContentLoaded', () => {
  let initialLang = 'en';
  try { const stored = localStorage.getItem('lang'); if (stored && translations[stored]) initialLang = stored; } catch (e) {}
  setLanguage(initialLang);
  // Logo fallback (was inline onerror removed for CSP hardening)
  try {
    const img = document.getElementById('logoImg');
    if (img) {
      img.addEventListener('error', () => {
        img.style.display = 'none';
        const name = document.getElementById('companyName');
        if (name) name.classList.remove('hidden');
      });
    }
  } catch (e) {}
  if (!window.MediaRecorder) {
    els.recordButton.disabled = true;
    els.recordButton.classList.add('opacity-50', 'cursor-not-allowed');
    els.statusDiv.textContent = translations[state.currentLang].unsupported_browser;
    return;
  }
  detectMimeSupport();
  // Register service worker
  if ('serviceWorker' in navigator) {
    try { navigator.serviceWorker.register('./sw.js'); } catch (e) { /* ignore */ }
  }
});

// Language buttons
document.querySelectorAll('.lang-btn').forEach((btn) => {
  btn.addEventListener('click', () => setLanguage(btn.dataset.lang));
});

// Modal focus trap helpers
let modalLastFocus = null;
let modalTrapHandler = null;
function openModal() {
  const modal = els.confirmationModal; if (!modal) return;
  modalLastFocus = document.activeElement;
  modal.classList.remove('hidden');
  const focusables = Array.from(modal.querySelectorAll('button, [href], input, [tabindex]:not([tabindex="-1"])')).filter(el => !el.disabled);
  if (focusables.length) focusables[0].focus();
  modalTrapHandler = (e) => {
    if (e.key === 'Tab') {
      if (!focusables.length) return;
      const idx = focusables.indexOf(document.activeElement);
      if (e.shiftKey && (idx <= 0)) { e.preventDefault(); focusables[focusables.length - 1].focus(); }
      else if (!e.shiftKey && (idx === focusables.length - 1)) { e.preventDefault(); focusables[0].focus(); }
    } else if (e.key === 'Escape') { closeModal(); }
  };
  modal.addEventListener('keydown', modalTrapHandler);
}
function closeModal() {
  const modal = els.confirmationModal; if (!modal) return;
  modal.classList.add('hidden');
  if (modalTrapHandler) { modal.removeEventListener('keydown', modalTrapHandler); modalTrapHandler = null; }
  if (modalLastFocus && typeof modalLastFocus.focus === 'function') { try { modalLastFocus.focus(); } catch (e) {} }
}
// Record button
els.recordButton.addEventListener('click', async () => {
  if (state.audioBlob && !state.isRecording) {
    openModal();
  } else if (!state.isRecording) {
    showInitializing();
    await initiateNewRecording();
  } else {
    stopRecording();
  }
});

// Pause/resume
els.pauseResumeButton.addEventListener('click', () => {
  if (!state.isPaused) pauseRecording(); else resumeRecording();
});

// Modal buttons
els.cancelButton.addEventListener('click', () => { closeModal(); });
els.confirmButton.addEventListener('click', async () => { closeModal(); els.playbackContainer.classList.add('hidden'); state.audioBlob = null; showInitializing(); await initiateNewRecording(); });

// Download logic
els.downloadButton.addEventListener('click', () => {
  if (!state.audioBlob) return;
  let fileName = els.fileNameInput.value.trim();
  if (fileName === '') {
    const date = new Date();
    fileName = `recording-${date.getFullYear()}${(date.getMonth() + 1).toString().padStart(2, '0')}${date.getDate().toString().padStart(2, '0')}-${date.getHours().toString().padStart(2, '0')}${date.getMinutes().toString().padStart(2, '0')}`;
  }
  fileName = sanitizeFileName(fileName);
  if (!fileName) {
    fileName = 'recording';
  }
  fileName = uniqueFileName(fileName);
  const objectUrl = URL.createObjectURL(state.audioBlob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = `${fileName}.${state.fileExtension || 'webm'}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(objectUrl);
  els.downloadButton.querySelector('span').textContent = translations[state.currentLang].downloaded;
  els.downloadButton.classList.remove('bg-[#F95000]', 'hover:bg-[#E04800]');
  els.downloadButton.classList.add('bg-green-600');
  els.downloadIcon.classList.add('hidden');
  els.checkIcon.classList.remove('hidden');
  setTimeout(() => {
    els.downloadButton.querySelector('span').textContent = translations[state.currentLang].download;
    els.downloadButton.classList.add('bg-[#F95000]', 'hover:bg-[#E04800]');
    els.downloadButton.classList.remove('bg-green-600');
    els.downloadIcon.classList.remove('hidden');
    els.checkIcon.classList.add('hidden');
  }, 2000);
  try {
    const region = document.getElementById('toastRegion');
    if (region) {
      const toast = document.createElement('div');
      toast.className = 'toast';
      toast.setAttribute('role', 'status');
      toast.textContent = translations[state.currentLang].download_toast || '';
      region.appendChild(toast);
      setTimeout(() => { try { toast.style.opacity = '0'; toast.style.transition = 'opacity 300ms'; } catch (e) {} }, 2600);
      setTimeout(() => { try { region.removeChild(toast); } catch (e) {} }, 3000);
    }
  } catch (e) {}
});

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  const activeTag = document.activeElement && document.activeElement.tagName.toLowerCase();
  if (activeTag === 'input' || activeTag === 'textarea') return;
  if (e.code === 'Space') {
    e.preventDefault();
    if (!state.isRecording) { showInitializing(); initiateNewRecording(); } else { stopRecording(); }
  }
  if (e.key === 'p' || e.key === 'P') {
    if (state.isRecording) { if (!state.isPaused) pauseRecording(); else resumeRecording(); }
  }
  if (e.key === 'Escape') {
    if (!els.confirmationModal.classList.contains('hidden')) els.confirmationModal.classList.add('hidden');
  }
});

// Speed buttons
setupSpeedButtons();

// Back button behavior
(function setupBackButton() {
  const backButton = els.backButton;
  if (!backButton) return;
  function updateBackText() {
    if (translations[state.currentLang] && translations[state.currentLang].back) backButton.textContent = translations[state.currentLang].back;
    if (translations[state.currentLang] && translations[state.currentLang].back_aria) backButton.setAttribute('aria-label', translations[state.currentLang].back_aria);
  }
  updateBackText();
  const observer = new MutationObserver(() => updateBackText());
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  state.langObserver = observer;
  backButton.addEventListener('click', (e) => {
    e.preventDefault();
    try { if (window.history && window.history.length > 1) { window.history.back(); return; } } catch (err) {}
    try { if (document.referrer) { window.location.href = document.referrer; return; } } catch (err) {}
    try { if (window.opener) { window.close(); return; } } catch (err) {}
    try { window.location.href = 'https://www.binadamuglobal.com/'; } catch (err) {}
  });
})();

// Resize handling
// Unified debounced resize handling (avoids multiple listeners & shrinks work)
(() => {
  let resizeRaf = null;
  window.addEventListener('resize', () => {
    if (resizeRaf) cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(() => {
      if (state.isRecording && !state.isPaused) resizeCanvasToDisplaySize(els.canvas);
    });
  });
})();

// Unload cleanup
window.addEventListener('beforeunload', () => {
  if (state.audioCtx && typeof state.audioCtx.close === 'function') state.audioCtx.close();
  try { if (state.langObserver) state.langObserver.disconnect(); } catch (e) {}
});
