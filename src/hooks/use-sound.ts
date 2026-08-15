'use client';

import { useCallback, useRef } from 'react';
import { useUIStore } from '@/store';

/**
 * Lightweight sound engine using the Web Audio API.
 *
 * Tones are synthesised at runtime so the app ships no audio assets, and playback
 * respects the user's sound setting.
 */
type SoundName = 'click' | 'win' | 'lose' | 'bigwin' | 'flip' | 'reveal' | 'cash' | 'tick';

const PRESETS: Record<SoundName, { freq: number[]; duration: number; type: OscillatorType }> = {
  click: { freq: [600], duration: 0.05, type: 'sine' },
  flip: { freq: [400, 700], duration: 0.18, type: 'triangle' },
  reveal: { freq: [520, 780], duration: 0.12, type: 'sine' },
  tick: { freq: [900], duration: 0.03, type: 'square' },
  win: { freq: [660, 880, 1100], duration: 0.35, type: 'sine' },
  bigwin: { freq: [660, 880, 1100, 1320, 1760], duration: 0.7, type: 'triangle' },
  lose: { freq: [300, 200], duration: 0.3, type: 'sawtooth' },
  cash: { freq: [880, 1320], duration: 0.25, type: 'sine' },
};

export function useSound() {
  const soundEnabled = useUIStore((s) => s.soundEnabled);
  const ctxRef = useRef<AudioContext | null>(null);

  return useCallback(
    (name: SoundName) => {
      if (!soundEnabled || typeof window === 'undefined') return;
      try {
        ctxRef.current ??= new (window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
        const ctx = ctxRef.current;
        if (ctx.state === 'suspended') void ctx.resume();

        const preset = PRESETS[name];
        preset.freq.forEach((frequency, index) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = preset.type;
          osc.frequency.value = frequency;
          const start = ctx.currentTime + index * (preset.duration / preset.freq.length);
          const stop = start + preset.duration / preset.freq.length;
          gain.gain.setValueAtTime(0.0001, start);
          gain.gain.exponentialRampToValueAtTime(0.12, start + 0.01);
          gain.gain.exponentialRampToValueAtTime(0.0001, stop);
          osc.connect(gain).connect(ctx.destination);
          osc.start(start);
          osc.stop(stop + 0.02);
        });
      } catch {
        // Audio is a progressive enhancement — never break gameplay.
      }
    },
    [soundEnabled],
  );
}
