/**
 * Procedural royalty-free mood music synthesizer using Web Audio API.
 * Produces real audio streams that can be previewed live AND muxed directly
 * into a MediaRecorder .webm video export with zero copyright exposure.
 */

export type MusicMood = 'none' | 'lofi' | 'upbeat' | 'inspirational' | 'documentary';

export const MUSIC_MOODS: Array<{ id: MusicMood; label: string; description: string }> = [
  { id: 'lofi', label: 'Calm Lo-Fi (Explainers)', description: 'Warm soft electric-piano seventh chords for tutorials & clear lessons.' },
  { id: 'upbeat', label: 'Upbeat Tech Pulse (Tips)', description: 'Bright light arpeggio with a gentle rhythmic pulse for quick tips.' },
  { id: 'inspirational', label: 'Inspirational Pad (Stories)', description: 'Slow uplifting harmonic swells for storytelling & motivation.' },
  { id: 'documentary', label: 'Documentary Ambient (Deep Dives)', description: 'Subtle cinematic drone for science, history, and myth-busting.' },
  { id: 'none', label: 'No background music', description: 'Silent or voice-only audio track.' },
];

// Simple musical frequencies (Hz)
const CHORD_PROGRESSIONS: Record<Exclude<MusicMood, 'none'>, number[][]> = {
  // Fmaj7 -> Em7 -> Dm7 -> Cmaj7
  lofi: [
    [174.61, 220.0, 261.63, 329.63],
    [164.81, 196.0, 246.94, 293.66],
    [146.83, 174.61, 220.0, 261.63],
    [130.81, 164.81, 196.0, 246.94],
  ],
  // C -> G -> Am -> F
  upbeat: [
    [261.63, 329.63, 392.0, 523.25],
    [196.0, 246.94, 293.66, 392.0],
    [220.0, 261.63, 329.63, 440.0],
    [174.61, 220.0, 261.63, 349.23],
  ],
  // Gmaj7 -> Dmaj7 -> Em9 -> Cmaj7
  inspirational: [
    [196.0, 246.94, 293.66, 369.99],
    [146.83, 185.0, 220.0, 277.18],
    [164.81, 196.0, 246.94, 369.99],
    [130.81, 164.81, 196.0, 246.94],
  ],
  // Dm -> Bb -> Gm -> A
  documentary: [
    [146.83, 220.0, 261.63],
    [116.54, 174.61, 233.08],
    [196.0, 233.08, 293.66],
    [110.0, 164.81, 220.0],
  ],
};

export interface MoodPlayer {
  stop: () => void;
  setVolume: (vol: number) => void;
}

export function startMoodSynth(
  ctx: AudioContext,
  destination: AudioNode,
  mood: MusicMood,
  volume: number,
): MoodPlayer {
  if (mood === 'none') {
    return { stop: () => {}, setVolume: () => {} };
  }

  const master = ctx.createGain();
  master.gain.value = Math.max(0, Math.min(1, volume)) * 0.45;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = mood === 'upbeat' ? 1800 : mood === 'documentary' ? 680 : 1100;
  filter.connect(master);
  master.connect(destination);

  const chords = CHORD_PROGRESSIONS[mood];
  const beatMs = mood === 'upbeat' ? 520 : mood === 'lofi' ? 900 : 1400;
  const chordIntervalMs = mood === 'upbeat' ? beatMs * 4 : beatMs * 3;
  let stopped = false;
  let chordIndex = 0;
  const timers: number[] = [];

  const playChord = () => {
    if (stopped) return;
    const now = ctx.currentTime;
    const notes = chords[chordIndex % chords.length];
    chordIndex += 1;

    if (mood === 'upbeat') {
      // Gentle arpeggio + light soft pulse
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.24);
        g.gain.setValueAtTime(0.0001, now + i * 0.24);
        g.gain.exponentialRampToValueAtTime(0.18, now + i * 0.24 + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.24 + 0.46);
        osc.connect(g);
        g.connect(filter);
        osc.start(now + i * 0.24);
        osc.stop(now + i * 0.24 + 0.5);
      });
      // Soft muted bass pulse
      const kick = ctx.createOscillator();
      const kg = ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(110, now);
      kick.frequency.exponentialRampToValueAtTime(48, now + 0.14);
      kg.gain.setValueAtTime(0.24, now);
      kg.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
      kick.connect(kg);
      kg.connect(master);
      kick.start(now);
      kick.stop(now + 0.22);
    } else {
      const dur = chordIntervalMs / 1000 + 0.6;
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = mood === 'documentary' ? 'sawtooth' : mood === 'lofi' ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now);
        if (mood === 'lofi') osc.detune.setValueAtTime((i - 1) * 4, now);
        const peak = mood === 'documentary' ? 0.07 : 0.12;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(peak, now + Math.min(0.8, dur * 0.25));
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        osc.connect(g);
        g.connect(filter);
        osc.start(now);
        osc.stop(now + dur + 0.05);
      });
    }
  };

  playChord();
  const id = window.setInterval(playChord, chordIntervalMs);
  timers.push(id);

  return {
    stop: () => {
      stopped = true;
      timers.forEach((t) => window.clearInterval(t));
      try {
        master.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.15);
      } catch {
        // ignore if context closed
      }
    },
    setVolume: (vol: number) => {
      try {
        master.gain.value = Math.max(0, Math.min(1, vol)) * 0.45;
      } catch {
        // ignore
      }
    },
  };
}
