/* ============================================================
 * useAudioPlayer — Hook for TTS playback via offscreen document
 *
 * Audio plays in a persistent offscreen document and survives
 * popup close/reopen. The hook polls background for state.
 * ============================================================ */

import { useState, useCallback, useEffect, useRef } from 'react';
import { AudioState, ExtensionResponse } from '@/types';

const initialAudioState: AudioState = {
  isPlaying: false,
  isPaused: false,
  isLoading: false,
  currentTime: 0,
  duration: 0,
  volume: 0.8,
  playbackRate: 1,
  error: null,
};

export function useAudioPlayer() {
  const [state, setState] = useState<AudioState>(initialAudioState);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  /** Poll background for current audio state */
  const pollState = useCallback(() => {
    chrome.runtime.sendMessage(
      { action: 'AUDIO_GET_STATE' },
      (response: ExtensionResponse<AudioState>) => {
        if (response?.success && response.data) {
          setState((prev) => ({ ...prev, ...response.data }));
        }
      }
    );
  }, []);

  /** Start polling when audio is active */
  useEffect(() => {
    /* Poll on mount to restore audio state if playing */
    pollState();

    pollRef.current = setInterval(pollState, 500);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [pollState]);

  /** Speak the given text via background + offscreen */
  const speak = useCallback((text: string) => {
    setState((prev) => ({ ...prev, isLoading: true, error: null }));

    chrome.runtime.sendMessage(
      { action: 'SPEAK', payload: { text, volume: state.volume, playbackRate: state.playbackRate } },
      (response: ExtensionResponse) => {
        if (!response?.success) {
          setState((prev) => ({
            ...prev,
            isLoading: false,
            error: response?.error ?? 'Failed to synthesize speech',
          }));
        }
        /* State will be updated via polling */
      }
    );
  }, [state.volume, state.playbackRate]);

  /** Pause playback */
  const pause = useCallback(() => {
    chrome.runtime.sendMessage({ action: 'AUDIO_PAUSE' });
  }, []);

  /** Resume playback */
  const resume = useCallback(() => {
    chrome.runtime.sendMessage({ action: 'AUDIO_RESUME' });
  }, []);

  /** Stop playback */
  const stop = useCallback(() => {
    chrome.runtime.sendMessage({ action: 'AUDIO_STOP' });
    setState(initialAudioState);
  }, []);

  /** Set volume (0 to 1) */
  const setVolume = useCallback((volume: number) => {
    const clamped = Math.max(0, Math.min(1, volume));
    setState((prev) => ({ ...prev, volume: clamped }));
    chrome.runtime.sendMessage({ action: 'AUDIO_SET_VOLUME', payload: { volume: clamped } });
  }, []);

  /** Set playback speed */
  const setPlaybackRate = useCallback((rate: number) => {
    const clamped = Math.max(0.5, Math.min(2, rate));
    setState((prev) => ({ ...prev, playbackRate: clamped }));
    chrome.runtime.sendMessage({ action: 'AUDIO_SET_RATE', payload: { rate: clamped } });
  }, []);

  /** Seek to a specific time */
  const seek = useCallback((time: number) => {
    chrome.runtime.sendMessage({ action: 'AUDIO_SEEK', payload: { time } });
  }, []);

  return {
    ...state,
    speak,
    pause,
    resume,
    stop,
    setVolume,
    setPlaybackRate,
    seek,
  };
}
