/* ============================================================
 * Offscreen Document — Persistent audio playback in background
 *
 * This document runs independently of the popup. Audio continues
 * playing even when the popup is closed/minimized.
 * ============================================================ */

let audio: HTMLAudioElement | null = null;
let objectUrl: string | null = null;

/** Current playback state, sent to background on every change */
interface PlaybackState {
  isPlaying: boolean;
  isPaused: boolean;
  isLoading: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  playbackRate: number;
  error: string | null;
}

function getState(): PlaybackState {
  return {
    isPlaying: audio ? !audio.paused && !audio.ended : false,
    isPaused: audio ? audio.paused && audio.currentTime > 0 : false,
    isLoading: false,
    currentTime: audio?.currentTime ?? 0,
    duration: audio?.duration ?? 0,
    volume: audio?.volume ?? 0.8,
    playbackRate: audio?.playbackRate ?? 1,
    error: null,
  };
}

/** Send current state to background service worker */
function reportState(extra?: Partial<PlaybackState>): void {
  const state = { ...getState(), ...extra };
  chrome.runtime.sendMessage({
    action: 'OFFSCREEN_STATE_UPDATE',
    payload: state,
  }).catch(() => {
    /* Background might not be listening yet */
  });
}

/** Clean up audio resources */
function cleanup(): void {
  if (audio) {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    audio = null;
  }
  if (objectUrl) {
    URL.revokeObjectURL(objectUrl);
    objectUrl = null;
  }
}

/** Create audio from base64 data and start playback */
function playAudio(base64: string, volume: number, playbackRate: number): void {
  cleanup();
  reportState({ isLoading: true });

  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const blob = new Blob([bytes.buffer], { type: 'audio/mpeg' });
    objectUrl = URL.createObjectURL(blob);

    audio = new Audio(objectUrl);
    audio.volume = volume;
    audio.playbackRate = playbackRate;

    audio.addEventListener('loadedmetadata', () => reportState());
    audio.addEventListener('timeupdate', () => reportState());
    audio.addEventListener('ended', () => {
      reportState({ isPlaying: false, isPaused: false });
    });
    audio.addEventListener('error', () => {
      reportState({ isPlaying: false, isLoading: false, error: 'Audio playback error' });
    });

    audio.play().then(() => {
      reportState({ isLoading: false });
    }).catch((err) => {
      reportState({ isLoading: false, error: err.message });
    });
  } catch (err) {
    reportState({
      isLoading: false,
      error: err instanceof Error ? err.message : 'Audio setup failed',
    });
  }
}

/** Handle messages from background service worker */
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  const { action, payload } = message;

  switch (action) {
    case 'OFFSCREEN_PLAY':
      playAudio(
        payload.base64 as string,
        (payload.volume as number) ?? 0.8,
        (payload.playbackRate as number) ?? 1
      );
      sendResponse({ success: true });
      break;

    case 'OFFSCREEN_PAUSE':
      if (audio && !audio.paused) {
        audio.pause();
        reportState();
      }
      sendResponse({ success: true });
      break;

    case 'OFFSCREEN_RESUME':
      if (audio && audio.paused) {
        audio.play();
        reportState();
      }
      sendResponse({ success: true });
      break;

    case 'OFFSCREEN_STOP':
      cleanup();
      reportState({ isPlaying: false, isPaused: false, currentTime: 0, duration: 0 });
      sendResponse({ success: true });
      break;

    case 'OFFSCREEN_SET_VOLUME':
      if (audio) {
        audio.volume = Math.max(0, Math.min(1, payload.volume as number));
        reportState();
      }
      sendResponse({ success: true });
      break;

    case 'OFFSCREEN_SET_RATE':
      if (audio) {
        audio.playbackRate = Math.max(0.5, Math.min(2, payload.rate as number));
        reportState();
      }
      sendResponse({ success: true });
      break;

    case 'OFFSCREEN_SEEK':
      if (audio) {
        audio.currentTime = Math.max(0, Math.min(payload.time as number, audio.duration || 0));
        reportState();
      }
      sendResponse({ success: true });
      break;

    case 'OFFSCREEN_GET_STATE':
      sendResponse({ success: true, data: getState() });
      break;

    default:
      break;
  }

  return true;
});

console.log('[AIWebReader] Offscreen audio document ready');
