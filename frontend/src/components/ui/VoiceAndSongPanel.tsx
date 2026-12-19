import React, { useRef, useState } from 'react';
import { Check, Music, Play, Sparkles, Square, Trash2, Volume2 } from 'lucide-react';
import {
  computeEffectiveVoiceSpeed,
  SavedVoiceRecord,
  scheduleAdjustedVoice,
  SongSuggestion,
  VoiceAdjustSettings,
} from '../../lib/voiceLibrary';
import type { MusicMood } from '../../lib/videoAudio';
import { Badge, Button } from './index';

export function SongSuggestionsPanel({
  suggestions,
  activeMood,
  onSelectMood,
}: {
  suggestions: SongSuggestion[];
  activeMood: MusicMood;
  onSelectMood: (mood: MusicMood) => void;
}) {
  return (
    <div className="rounded-control border border-line bg-canvas/50 p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Music className="h-4 w-4 text-primary" />
          <h3 className="text-xs font-semibold text-ink uppercase tracking-wider">
            Suggested songs & moods for this video
          </h3>
        </div>
        <Badge tone="neutral">Royalty-free safe</Badge>
      </div>
      <p className="text-[11px] text-ink-muted leading-snug">
        Click any suggestion to apply its matching built-in royalty-free track immediately, or search the listed keyword in YouTube Audio Library / Pixabay Music (always verify track licensing).
      </p>
      <div className="grid sm:grid-cols-2 gap-2.5">
        {suggestions.map((song) => {
          const isActive = activeMood === song.synthMood;
          return (
            <div
              key={song.id}
              className={`rounded-control border p-3 space-y-1.5 text-xs transition-colors ${
                isActive ? 'border-primary bg-primary-soft/40' : 'border-line bg-surface'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-ink">{song.title}</p>
                  <p className="text-[11px] text-ink-muted">{song.vibe} · {song.bpmRange}</p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant={isActive ? 'primary' : 'outline'}
                  onClick={() => onSelectMood(song.synthMood)}
                >
                  {isActive ? <Check className="h-3 w-3" /> : <Sparkles className="h-3 w-3" />}
                  {isActive ? 'Active' : 'Use track'}
                </Button>
              </div>
              <p className="text-[11px] text-ink-secondary">{song.whyItFits}</p>
              <p className="text-[10px] text-ink-muted">
                <strong>Instruments:</strong> {song.instruments}
              </p>
              <p className="text-[10px] text-primary">
                <strong>Library search:</strong> “{song.royaltyFreeSearch}”
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function VoiceLibraryAdjuster({
  voices,
  selectedVoiceId,
  onSelectVoice,
  onDeleteVoice,
  adjust,
  onChangeAdjust,
  videoDurationSec,
}: {
  voices: SavedVoiceRecord[];
  selectedVoiceId: string | null;
  onSelectVoice: (id: string | null) => void;
  onDeleteVoice: (id: string) => void;
  adjust: VoiceAdjustSettings;
  onChangeAdjust: (next: VoiceAdjustSettings) => void;
  videoDurationSec: number;
}) {
  const [previewing, setPreviewing] = useState(false);
  const ctxRef = useRef<AudioContext | null>(null);
  const stopRef = useRef<(() => void) | null>(null);

  const activeVoice = voices.find((v) => v.id === selectedVoiceId) || null;
  const effectiveSpeed = activeVoice
    ? computeEffectiveVoiceSpeed(activeVoice.durationSec, videoDurationSec, adjust)
    : adjust.speed;

  const stopPreview = () => {
    stopRef.current?.();
    stopRef.current = null;
    ctxRef.current?.close().catch(() => {});
    ctxRef.current = null;
    setPreviewing(false);
  };

  const togglePreview = async () => {
    if (previewing) {
      stopPreview();
      return;
    }
    if (!activeVoice) return;
    const ctx = new AudioContext();
    await ctx.resume();
    const player = await scheduleAdjustedVoice(ctx, ctx.destination, activeVoice.blob, adjust, videoDurationSec);
    ctxRef.current = ctx;
    stopRef.current = player.stop;
    setPreviewing(true);
    const approxMs = Math.max(1500, ((activeVoice.durationSec || 5) / player.effectiveSpeed + adjust.startDelaySec) * 1000);
    window.setTimeout(() => {
      if (ctxRef.current === ctx) stopPreview();
    }, Math.min(approxMs, 60000));
  };

  return (
    <div className="rounded-control border border-line bg-surface p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Volume2 className="h-4 w-4 text-secondary" />
          <h4 className="text-xs font-semibold text-ink uppercase tracking-wider">
            Saved Reusable Voices ({voices.length})
          </h4>
        </div>
        <span className="text-[10px] text-ink-muted">Stored privately in your browser (IndexedDB)</span>
      </div>

      {voices.length === 0 ? (
        <p className="text-xs text-ink-muted">
          No saved voices yet. Record or upload a voice below and click <strong>“Save to Voice Library”</strong> to reuse & adjust it on every video.
        </p>
      ) : (
        <div className="space-y-2">
          {voices.map((v) => {
            const selected = v.id === selectedVoiceId;
            return (
              <div
                key={v.id}
                className={`flex items-center justify-between gap-2 rounded-[8px] border px-3 py-2 text-xs ${
                  selected ? 'border-secondary bg-secondary-soft/40' : 'border-line bg-canvas/50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    stopPreview();
                    onSelectVoice(selected ? null : v.id);
                  }}
                  className="text-left flex-1 min-w-0"
                >
                  <p className="font-medium text-ink truncate">
                    {selected ? '✓ ' : ''}{v.name}
                  </p>
                  <p className="text-[10px] text-ink-muted">
                    {v.source === 'recorded' ? 'Recorded voice' : 'Uploaded audio'}
                    {v.durationSec > 0 ? ` · ${v.durationSec}s` : ''}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (selected) stopPreview();
                    onDeleteVoice(v.id);
                  }}
                  aria-label={`Delete voice ${v.name}`}
                  className="text-ink-muted hover:text-error p-1"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {activeVoice && (
        <div className="pt-3 border-t border-line space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-ink">Adjust voice for this {videoDurationSec}s video</span>
            <Button type="button" size="sm" variant="outline" onClick={togglePreview}>
              {previewing ? <Square className="h-3 w-3" /> : <Play className="h-3 w-3" />}
              {previewing ? 'Stop' : 'Preview adjusted'}
            </Button>
          </div>

          <label className="flex items-center gap-2 text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={adjust.autoFitToVideo}
              onChange={(e) => onChangeAdjust({ ...adjust, autoFitToVideo: e.target.checked })}
              className="rounded border-line text-primary"
            />
            <span>
              Auto-fit voice speed to match video duration ({effectiveSpeed}×)
            </span>
          </label>

          <div className="grid sm:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-ink-secondary">Speed: {effectiveSpeed.toFixed(2)}×</span>
              <input
                type="range"
                min={0.75}
                max={1.5}
                step={0.05}
                disabled={adjust.autoFitToVideo}
                value={adjust.speed}
                onChange={(e) => onChangeAdjust({ ...adjust, speed: Number(e.target.value) })}
                className="w-full accent-primary disabled:opacity-40"
              />
            </label>
            <label className="space-y-1">
              <span className="text-ink-secondary">
                Tone / Pitch: {adjust.pitchCents === 0 ? 'Natural' : adjust.pitchCents > 0 ? `+${adjust.pitchCents}c brighter` : `${adjust.pitchCents}c deeper`}
              </span>
              <input
                type="range"
                min={-400}
                max={400}
                step={50}
                value={adjust.pitchCents}
                onChange={(e) => onChangeAdjust({ ...adjust, pitchCents: Number(e.target.value) })}
                className="w-full accent-primary"
              />
            </label>
            <label className="space-y-1">
              <span className="text-ink-secondary">Voice volume: {Math.round(adjust.volume * 100)}%</span>
              <input
                type="range"
                min={0.1}
                max={1.5}
                step={0.05}
                value={adjust.volume}
                onChange={(e) => onChangeAdjust({ ...adjust, volume: Number(e.target.value) })}
                className="w-full accent-primary"
              />
            </label>
            <label className="space-y-1">
              <span className="text-ink-secondary">Start offset: {adjust.startDelaySec}s</span>
              <input
                type="range"
                min={0}
                max={10}
                step={0.5}
                value={adjust.startDelaySec}
                onChange={(e) => onChangeAdjust({ ...adjust, startDelaySec: Number(e.target.value) })}
                className="w-full accent-primary"
              />
            </label>
          </div>

          <label className="flex items-center gap-2 text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={adjust.loopToFit}
              onChange={(e) => onChangeAdjust({ ...adjust, loopToFit: e.target.checked })}
              className="rounded border-line text-primary"
            />
            <span>Loop voice audio if video is longer than the clip</span>
          </label>
        </div>
      )}
    </div>
  );
}
