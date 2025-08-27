// Cache DOM references once
export const els = {
  recordButton: document.getElementById('recordButton'),
  statusDiv: document.getElementById('status'),
  playbackContainer: document.getElementById('playbackContainer'),
  audioPlayback: document.getElementById('audioPlayback'),
  fileNameInput: document.getElementById('fileName'),
  downloadButton: document.getElementById('downloadButton'),
  pauseResumeButton: document.getElementById('pauseResumeButton'),
  pauseResumeText: document.getElementById('pauseResumeText'),
  pauseIcon: document.getElementById('pauseIcon'),
  resumeIcon: document.getElementById('resumeIcon'),
  visualizerContainer: document.getElementById('visualizerContainer'),
  canvas: document.getElementById('audioVisualizer'),
  confirmationModal: document.getElementById('confirmationModal'),
  confirmButton: document.getElementById('confirmButton'),
  cancelButton: document.getElementById('cancelButton'),
  downloadIcon: document.getElementById('downloadIcon'),
  checkIcon: document.getElementById('checkIcon'),
  backButton: document.getElementById('backButton')
};

export const canvasCtx = els.canvas.getContext('2d');
