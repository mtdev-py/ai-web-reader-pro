/* ============================================================
 * AudioPlayer — TTS playback controls with progress bar
 * ============================================================ */

import React, { useCallback } from 'react';
import { AudioState } from '@/types';

interface AudioPlayerProps extends AudioState {
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onSetVolume: (v: number) => void;
  onSetPlaybackRate: (r: number) => void;
  onSeek: (t: number) => void;
}

function formatTime(seconds: number): string {
  if (!isFinite(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

const PlayIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3" /></svg>
);

const PauseIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" /><rect x="14" y="4" width="4" height="16" /></svg>
);

const StopIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="4" y="4" width="16" height="16" rx="2" /></svg>
);

const VolumeIcon = ({ level }: { level: number }) => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
    {level > 0.3 && <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />}
    {level > 0.7 && <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />}
  </svg>
);

const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 2];

export const AudioPlayer: React.FC<AudioPlayerProps> = ({
  isPlaying, isPaused, isLoading, currentTime, duration,
  volume, playbackRate, error,
  onPause, onResume, onStop, onSetVolume, onSetPlaybackRate, onSeek,
}) => {
  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  const handleProgressClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const ratio = (e.clientX - rect.left) / rect.width;
      onSeek(ratio * duration);
    },
    [duration, onSeek]
  );

  if (!isPlaying && !isPaused && !isLoading && !error) return null;

  return (
    <div className="px-4 animate-slide-up">
      <div className="card p-3">
        {error ? (
          <p className="text-xs text-red-500 dark:text-red-400">{error}</p>
        ) : (
          <>
            {/* Progress bar */}
            <div
              className="w-full h-1.5 bg-gray-200 dark:bg-surface-700 rounded-full cursor-pointer mb-3 group"
              onClick={handleProgressClick}
              id="audio-progress"
            >
              <div
                className="h-full bg-gradient-to-r from-brand-500 to-brand-400 rounded-full relative transition-all duration-150"
                style={{ width: `${progress}%` }}
              >
                <div className="absolute right-0 top-1/2 -translate-y-1/2 w-3 h-3 bg-white border-2 border-brand-500 rounded-full opacity-0 group-hover:opacity-100 transition-opacity shadow-md" />
              </div>
            </div>

            <div className="flex items-center justify-between">
              {/* Playback controls */}
              <div className="flex items-center gap-2">
                {isLoading ? (
                  <div className="w-8 h-8 flex items-center justify-center">
                    <div className="w-4 h-4 border-2 border-brand-500/30 border-t-brand-500 rounded-full animate-spin" />
                  </div>
                ) : (
                  <button
                    onClick={isPlaying ? onPause : onResume}
                    className="w-8 h-8 flex items-center justify-center rounded-full bg-brand-500 text-white hover:bg-brand-600 active:scale-95 transition-all shadow-sm"
                    id="audio-play-pause"
                  >
                    {isPlaying ? <PauseIcon /> : <PlayIcon />}
                  </button>
                )}

                <button onClick={onStop} className="btn-icon" id="audio-stop" title="Stop">
                  <StopIcon />
                </button>

                <span className="text-[10px] text-gray-400 dark:text-gray-500 font-mono tabular-nums min-w-[70px]">
                  {formatTime(currentTime)} / {formatTime(duration)}
                </span>
              </div>

              {/* Volume + Speed */}
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5">
                  <VolumeIcon level={volume} />
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={volume}
                    onChange={(e) => onSetVolume(parseFloat(e.target.value))}
                    className="w-14 h-1 accent-brand-500"
                    id="audio-volume"
                  />
                </div>

                <select
                  value={playbackRate}
                  onChange={(e) => onSetPlaybackRate(parseFloat(e.target.value))}
                  className="text-[10px] bg-gray-100 dark:bg-surface-700 border-0 rounded-md px-1.5 py-0.5 text-gray-600 dark:text-gray-300 cursor-pointer focus:ring-1 focus:ring-brand-500"
                  id="audio-speed"
                >
                  {SPEED_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}x
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
