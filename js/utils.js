import { canvasCtx } from './dom.js';

export function formatTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
  const seconds = (totalSeconds % 60).toString().padStart(2, '0');
  return `${minutes}:${seconds}`;
}

export function resizeCanvasToDisplaySize(canvas) {
  const dpr = window.devicePixelRatio || 1;
  const { width, height } = canvas.getBoundingClientRect();
  const displayWidth = Math.round(width * dpr);
  const displayHeight = Math.round(height * dpr);
  if (canvas.width !== displayWidth || canvas.height !== displayHeight) {
    canvas.width = displayWidth;
    canvas.height = displayHeight;
    canvasCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return true;
  }
  return false;
}

// Sanitize filename: collapse multiple underscores/spaces, trim, ensure not empty
export function sanitizeFileName(raw) {
  let name = raw.trim();
  if (!name) return '';
  name = name.replace(/[^a-z0-9_\- ().]/gi, '_');
  name = name.replace(/[_ ]{2,}/g, '_');
  name = name.replace(/^_+|_+$/g, '');
  return name.slice(0, 120);
}

// Generate unique filename by appending a short counter if it repeats during same session
const fileNameCounts = new Map();
export function uniqueFileName(base) {
  if (!fileNameCounts.has(base)) {
    fileNameCounts.set(base, 1);
    return base;
  }
  const count = fileNameCounts.get(base) + 1;
  fileNameCounts.set(base, count);
  return `${base}-${count}`;
}
