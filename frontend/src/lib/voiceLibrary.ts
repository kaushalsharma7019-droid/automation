/**
 * Reusable private Voice Library (stored locally in IndexedDB) +
 * real Web Audio voice-adjustment playback + smart song suggestions.
 *
 * Keeps personal voice recordings 100% local in the user's browser with
 * explicit consent tracking (SRD §2.1 Principle 4 & FR-VOI-5).
 */

import type { MusicMood } from './videoAudio';
import type { MotionWorld } from './motionScenes';

export interface SavedVoiceRecord {
  id: string;
  name: string;
  mimeType: string;
  durationSec: number;
  source: 'recorded' | 'uploaded';
  consentConfirmed: boolean;
  createdAt: string;
  blob: Blob;
}

export interface VoiceAdjustSettings {
  autoFitToVideo: boolean;
  speed: number; // 0.75 .. 1.5
  pitchCents: number; // -400 .. +400
  volume: number; // 0 .. 1.5
  startDelaySec: number; // 0 .. 10
  loopToFit: boolean;
}

export const DEFAULT_VOICE_ADJUST: VoiceAdjustSettings = {
  autoFitToVideo: false,
  speed: 1.0,
  pitchCents: 0,
  volume: 1.0,
  startDelaySec: 0,
  loopToFit: false,
};

const DB_NAME = 'creatorpilot_voice_library';
const STORE_NAME = 'voices';
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function listSavedVoices(): Promise<SavedVoiceRecord[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const rows = (req.result || []) as SavedVoiceRecord[];
        rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        resolve(rows);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveVoiceToLibrary(record: SavedVoiceRecord): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteVoiceFromLibrary(id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function measureAudioDurationSec(blob: Blob): Promise<number> {
  try {
    const ctx = new AudioContext();
    const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
    const dur = buf.duration || 0;
    await ctx.close().catch(() => {});
    return Math.round(dur * 10) / 10;
  } catch {
    return 0;
  }
}

export function computeEffectiveVoiceSpeed(
  voiceDurationSec: number,
  videoDurationSec: number,
  settings: VoiceAdjustSettings,
): number {
  if (settings.autoFitToVideo && voiceDurationSec > 0.5 && videoDurationSec > 1) {
    const available = Math.max(1, videoDurationSec - settings.startDelaySec);
    const ratio = voiceDurationSec / available;
    return Math.max(0.7, Math.min(1.6, Math.round(ratio * 100) / 100));
  }
  return Math.max(0.7, Math.min(1.6, settings.speed));
}

export async function scheduleAdjustedVoice(
  ctx: AudioContext,
  destination: AudioNode,
  blob: Blob,
  settings: VoiceAdjustSettings,
  videoDurationSec: number,
): Promise<{ stop: () => void; effectiveSpeed: number }> {
  const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
  const source = ctx.createBufferSource();
  source.buffer = decoded;
  const effectiveSpeed = computeEffectiveVoiceSpeed(decoded.duration, videoDurationSec, settings);
  source.playbackRate.value = effectiveSpeed;
  if ('detune' in source && source.detune) {
    source.detune.value = settings.pitchCents;
  }
  source.loop = settings.loopToFit;

  const gain = ctx.createGain();
  gain.gain.value = Math.max(0, Math.min(1.5, settings.volume));
  source.connect(gain);
  gain.connect(destination);

  const startAt = ctx.currentTime + Math.max(0, settings.startDelaySec);
  source.start(startAt);

  return {
    effectiveSpeed,
    stop: () => {
      try {
        source.stop();
      } catch {
        // ignore if already stopped
      }
    },
  };
}

export interface SongSuggestion {
  id: string;
  title: string;
  vibe: string;
  bpmRange: string;
  instruments: string;
  whyItFits: string;
  royaltyFreeSearch: string;
  synthMood: MusicMood;
}

const WORLD_SONG_MAP: Record<string, SongSuggestion[]> = {
  space: [
    {
      id: 'space-ambient',
      title: 'Orbital Ambient Drone',
      vibe: 'Cinematic & awe-inspiring',
      bpmRange: '70–85 BPM',
      instruments: 'Deep synth pads, airy shimmer, soft sub pulse',
      whyItFits: 'Gives space/rocket visuals scale and focus without crowding narration.',
      royaltyFreeSearch: 'cinematic space ambient no copyright',
      synthMood: 'documentary',
    },
    {
      id: 'space-pulse',
      title: 'Mission Control Pulse',
      vibe: 'Curious & forward-moving',
      bpmRange: '95–110 BPM',
      instruments: 'Soft analog arpeggio, subtle muted kick',
      whyItFits: 'Builds quiet momentum for countdowns, science explainers, and launches.',
      royaltyFreeSearch: 'science tech documentary underscore royalty free',
      synthMood: 'upbeat',
    },
  ],
  cooking: [
    {
      id: 'cook-lofi',
      title: 'Warm Kitchen Lo-Fi',
      vibe: 'Cozy & welcoming',
      bpmRange: '78–92 BPM',
      instruments: 'Soft Rhodes chords, light vinyl brush, warm bass',
      whyItFits: 'Pairs naturally with steaming pots, meal prep, and relaxed voiceovers.',
      royaltyFreeSearch: 'cozy acoustic lo-fi cooking background royalty free',
      synthMood: 'lofi',
    },
    {
      id: 'cook-bossa',
      title: 'Morning Café Acoustic',
      vibe: 'Light & cheerful',
      bpmRange: '95–115 BPM',
      instruments: 'Gentle guitar pluck, soft shaker',
      whyItFits: 'Keeps quick recipe clips upbeat and easy to follow.',
      royaltyFreeSearch: 'happy acoustic morning cafe instrumental free',
      synthMood: 'inspirational',
    },
  ],
  coding: [
    {
      id: 'code-pulse',
      title: 'Clean Synthwave Focus',
      vibe: 'Modern & sharp',
      bpmRange: '100–118 BPM',
      instruments: 'Crisp plucks, gentle synth bass, minimal percussion',
      whyItFits: 'Fits AI, coding, and software walkthroughs without harsh distractions.',
      royaltyFreeSearch: 'minimal electronic tech tutorial music royalty free',
      synthMood: 'upbeat',
    },
    {
      id: 'code-lofi',
      title: 'Late-Night Dev Lo-Fi',
      vibe: 'Calm & analytical',
      bpmRange: '75–88 BPM',
      instruments: 'Muted electric piano, soft pad',
      whyItFits: 'Great beneath detailed voiceovers explaining complex tools step-by-step.',
      royaltyFreeSearch: 'study coding chill lofi instrumental no copyright',
      synthMood: 'lofi',
    },
  ],
  growth: [
    {
      id: 'growth-inspire',
      title: 'Steady Climb Horizon',
      vibe: 'Confident & motivating',
      bpmRange: '92–108 BPM',
      instruments: 'Warm piano + uplifting pad swell',
      whyItFits: 'Matches progress charts and habit-building stories without cheesy hype.',
      royaltyFreeSearch: 'inspiring corporate piano minimal royalty free',
      synthMood: 'inspirational',
    },
    {
      id: 'growth-pulse',
      title: 'Focused Momentum',
      vibe: 'Crisp & energetic',
      bpmRange: '108–122 BPM',
      instruments: 'Light rhythmic marimba / arpeggio',
      whyItFits: 'Supports short productivity tips and business breakdowns.',
      royaltyFreeSearch: 'upbeat modern productivity background music free',
      synthMood: 'upbeat',
    },
  ],
  learning: [
    {
      id: 'learn-lofi',
      title: 'Quiet Study Room',
      vibe: 'Clear & thoughtful',
      bpmRange: '76–90 BPM',
      instruments: 'Felt piano, gentle pad',
      whyItFits: 'Leaves generous vocal headroom so viewers absorb explanations easily.',
      royaltyFreeSearch: 'educational explainer soft piano royalty free',
      synthMood: 'lofi',
    },
    {
      id: 'learn-doc',
      title: 'Discovery Documentary',
      vibe: 'Curious & intriguing',
      bpmRange: '80–95 BPM',
      instruments: 'Strings swell, subtle pulse',
      whyItFits: 'Adds narrative intrigue to science, physics, and history explainers.',
      royaltyFreeSearch: 'curious documentary science background music free',
      synthMood: 'documentary',
    },
  ],
  health: [
    {
      id: 'health-calm',
      title: 'Breathing Sunrise Pad',
      vibe: 'Peaceful & restorative',
      bpmRange: '60–75 BPM',
      instruments: 'Warm airy pads, soft harmonic chimes',
      whyItFits: 'Matches calm horizon waves, wellness, nature, and mindfulness stories.',
      royaltyFreeSearch: 'calm peaceful ambient nature music royalty free',
      synthMood: 'inspirational',
    },
    {
      id: 'health-lofi',
      title: 'Gentle Morning Flow',
      vibe: 'Grounded & relaxed',
      bpmRange: '72–86 BPM',
      instruments: 'Warm seventh chords, soft breeze texture',
      whyItFits: 'Ideal for daily routines, gentle tips, and positive lifestyle clips.',
      royaltyFreeSearch: 'relaxing morning wellness instrumental free',
      synthMood: 'lofi',
    },
  ],
  creator: [
    {
      id: 'creator-upbeat',
      title: 'Studio Edit Groove',
      vibe: 'Fresh & creative',
      bpmRange: '104–118 BPM',
      instruments: 'Light rhythmic synth, clean low-end',
      whyItFits: 'Pairs nicely with camera framing, waveforms, and creator tips.',
      royaltyFreeSearch: 'modern youtube vlog groove no copyright',
      synthMood: 'upbeat',
    },
    {
      id: 'creator-lofi',
      title: 'Behind-the-Scenes Chill',
      vibe: 'Honest & conversational',
      bpmRange: '80–92 BPM',
      instruments: 'Warm electric piano chords',
      whyItFits: 'Keeps talking-head storytelling personal and authentic.',
      royaltyFreeSearch: 'chill background beat talking head video free',
      synthMood: 'lofi',
    },
  ],
  contrast: [
    {
      id: 'contrast-doc',
      title: 'Myth → Clarity Shift',
      vibe: 'Focused tension to resolve',
      bpmRange: '82–96 BPM',
      instruments: 'Low ambient pulse transitioning to clear harmonic tone',
      whyItFits: 'Underscores myth-busting reveals and “stop doing this” hooks.',
      royaltyFreeSearch: 'investigative explainer subtle tension royalty free',
      synthMood: 'documentary',
    },
    {
      id: 'contrast-upbeat',
      title: 'Crisp Reveal Beat',
      vibe: 'Direct & modern',
      bpmRange: '100–115 BPM',
      instruments: 'Minimal percussive click + clean chords',
      whyItFits: 'Punctuates quick Myth vs Reality comparisons cleanly.',
      royaltyFreeSearch: 'minimal modern reveal background music free',
      synthMood: 'upbeat',
    },
  ],
  journey: [
    {
      id: 'journey-inspire',
      title: 'Open Road Horizon',
      vibe: 'Hopeful & reflective',
      bpmRange: '86–102 BPM',
      instruments: 'Warm harmonic swells, subtle forward pulse',
      whyItFits: 'Reinforces personal growth arcs, roadmaps, and beginner milestones.',
      royaltyFreeSearch: 'uplifting journey storytelling music royalty free',
      synthMood: 'inspirational',
    },
    {
      id: 'journey-lofi',
      title: 'Step-by-Step Calm',
      vibe: 'Steady & encouraging',
      bpmRange: '78–92 BPM',
      instruments: 'Soft chords, steady gentle rhythm',
      whyItFits: 'Ideal for calm guides and multi-step tutorials.',
      royaltyFreeSearch: 'calm inspirational tutorial instrumental free',
      synthMood: 'lofi',
    },
  ],
};

export function getSongSuggestions(
  dominantWorld: MotionWorld | string,
  durationSec: number,
): SongSuggestion[] {
  const base = WORLD_SONG_MAP[dominantWorld] || WORLD_SONG_MAP.journey;
  // Add a universal safe voiceover bed option for longer videos
  if (durationSec >= 25) {
    return [
      ...base,
      {
        id: 'universal-bed',
        title: 'Neutral Voiceover Bed',
        vibe: 'Minimal & distraction-free',
        bpmRange: '72–84 BPM',
        instruments: 'Very soft warm pad (low volume mix)',
        whyItFits: `For ~${durationSec}s videos, a low neutral bed keeps every spoken word crisp.`,
        royaltyFreeSearch: 'subtle background bed voiceover no copyright',
        synthMood: 'lofi',
      },
    ];
  }
  return base;
}
