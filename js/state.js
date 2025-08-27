// Central mutable state
export const state = {
  isRecording: false,
  mediaRecorder: null,
  audioChunks: [],
  audioBlob: null,
  timerInterval: null,
  secondsElapsed: 0,
  stoppedByLimit: false,
  isPaused: false,
  audioCtx: null,
  analyser: null,
  animationFrameId: null,
  currentStream: null,
  sourceNode: null,
  destinationNode: null,
  gainNode: null,
  compressorNode: null,
  agcIntervalId: null,
  supportedMimeType: '',
  fileExtension: '',
  currentLang: 'en',
  langObserver: null,
  bytesRecorded: 0,
  silentLowCount: 0,
  silentWarningShown: false,
  micInitTimeout: null
};

export const audioConstraints = { audio: true };
export const SIZE_LIMIT_BYTES = 10 * 1024 * 1024; // 10MB
export const DEFAULT_GAIN = 1.8;
export const MIN_GAIN = 0.7;
export const MAX_GAIN = 3.0;
export const TARGET_RMS = 0.08;
export const AGC_INTERVAL = 250; // ms
export const AGC_SMOOTHING = 0.08;
