import { useEffect, useState } from 'react';
import { audioEngine } from '../audio/AudioEngine';

export interface PlaybackClock {
  currentTime: number;
  duration: number;
}

/**
 * Subscribes a leaf component directly to audioEngine time ticks so high-frequency
 * playback progress never forces the entire App tree to re-render.
 */
export function usePlaybackClock(enabled = true, initialDuration = 0): PlaybackClock {
  const [clock, setClock] = useState<PlaybackClock>(() => ({
    currentTime: audioEngine.getCurrentTime(),
    duration: audioEngine.getDuration() || initialDuration,
  }));

  useEffect(() => {
    if (!enabled) return;
    // Sync immediately when re-enabled (e.g., opening fullscreen lyrics or mini-player)
    setClock({
      currentTime: audioEngine.getCurrentTime(),
      duration: audioEngine.getDuration() || initialDuration,
    });

    const off = audioEngine.onTimeUpdate((time, dur) => {
      setClock((prev) => {
        // Avoid redundant renders when neither time nor duration meaningfully changed
        if (Math.abs(prev.currentTime - time) < 0.04 && Math.abs(prev.duration - dur) < 0.1) {
          return prev;
        }
        return { currentTime: time, duration: dur > 0 ? dur : prev.duration };
      });
    });

    return off;
  }, [enabled, initialDuration]);

  return clock;
}
