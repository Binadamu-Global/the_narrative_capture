import { translations } from './translations.js';
import { state } from './state.js';

// Cache translation element references once to avoid repeated DOM queries
const cache = {
  textNodes: [],
  placeholders: [],
  aria: [],
  langButtons: []
};

function buildCacheIfNeeded() {
  if (cache.textNodes.length === 0) {
    cache.textNodes = Array.from(document.querySelectorAll('[data-key]'));
    cache.placeholders = Array.from(document.querySelectorAll('[data-key-placeholder]'));
    cache.aria = Array.from(document.querySelectorAll('[data-key-aria]'));
    cache.langButtons = Array.from(document.querySelectorAll('.lang-btn'));
  }
}

export function setLanguage(lang) {
  buildCacheIfNeeded();
  state.currentLang = lang;
  try { localStorage.setItem('lang', lang); } catch (e) {}
  document.documentElement.lang = lang;
  cache.textNodes.forEach((el) => {
    const key = el.dataset.key;
    if (translations[lang][key]) el.textContent = translations[lang][key];
  });
  cache.placeholders.forEach((el) => {
    const key = el.dataset.keyPlaceholder;
    if (translations[lang][key]) el.placeholder = translations[lang][key];
  });
  cache.aria.forEach((el) => {
    const key = el.dataset.keyAria;
    if (translations[lang][key]) el.setAttribute('aria-label', translations[lang][key]);
  });
  cache.langButtons.forEach((btn) => {
    if (btn.dataset.lang === lang) {
      btn.classList.add('text-[#F95000]', 'underline');
      btn.classList.remove('text-gray-500', 'hover:underline');
    } else {
      btn.classList.remove('text-[#F95000]', 'underline');
      btn.classList.add('text-gray-500', 'hover:underline');
    }
  });
  // Dynamic labels that depend on recording state
  try {
    const recordSpan = document.querySelector('#recordButton span[data-key="record"]');
    const recordBtn = document.getElementById('recordButton');
    if (recordSpan && recordBtn) {
      if (state.isRecording) {
        recordSpan.textContent = translations[lang].stop_recording;
        recordBtn.setAttribute('aria-label', translations[lang].stop_recording_aria);
      } else if (state.audioBlob) {
        recordSpan.textContent = translations[lang].record_again;
        recordBtn.setAttribute('aria-label', translations[lang].record_again_aria);
      } else {
        recordSpan.textContent = translations[lang].record;
        recordBtn.setAttribute('aria-label', translations[lang].record_aria);
      }
    }
  } catch (e) {}
}
