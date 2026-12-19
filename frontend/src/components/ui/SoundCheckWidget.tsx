import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Headphones, Mic, MicOff, Volume2 } from 'lucide-react';
import { Badge, Button } from './index';

export function SoundCheckWidget({ compact = false }: { compact?: boolean }) {
  const [micConsent, setMicConsent] = useState(false);
  const [checkingMic, setCheckingMic] = useState(false);
  const [levelPct, setLevelPct] = useState(0);
  const [peakPct, setPeakPct] = useState(0);
  const [micError, setMicError] = useState('');
  const [micPassed, setMicPassed] = useState(false);
  const [speakerPassed, setSpeakerPassed] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number>(0);

  const stopMicCheck = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    ctxRef.current?.close().catch(() => {});
    ctxRef.current = null;
    setCheckingMic(false);
    setLevelPct(0);
  };

  useEffect(() => {
    return () => stopMicCheck();
  }, []);

  const toggleMicCheck = async () => {
    setMicError('');
    if (checkingMic) {
      stopMicCheck();
      return;
    }
    if (!micConsent) {
      setMicError('Please tick the microphone consent box before running the sound check.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      const ctx = new AudioContext();
      await ctx.resume();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);

      streamRef.current = stream;
      ctxRef.current = ctx;
      setCheckingMic(true);

      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        analyser.getByteFrequencyData(data);
        const avg = data.reduce((sum, v) => sum + v, 0) / data.length;
        const pct = Math.min(100, Math.round((avg / 95) * 100));
        setLevelPct(pct);
        setPeakPct((prev) => Math.max(prev * 0.96, pct));
        if (pct >= 18 && pct <= 92) {
          setMicPassed(true);
        }
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      setMicError('Could not access microphone. Check browser permissions or plug in a headset.');
    }
  };

  const playSpeakerTest = async () => {
    try {
      const ctx = new AudioContext();
      await ctx.resume();
      const now = ctx.currentTime;
      const notes = [440, 554.37, 659.25]; // Warm A major triad chime
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.14);
        gain.gain.setValueAtTime(0.0001, now + i * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.18, now + i * 0.14 + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.14 + 0.45);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.14);
        osc.stop(now + i * 0.14 + 0.48);
      });
      setSpeakerPassed(true);
      window.setTimeout(() => ctx.close().catch(() => {}), 1000);
    } catch {
      setMicError('Browser blocked speaker playback. Click again to allow audio.');
    }
  };

  const levelStatus =
    !checkingMic
      ? { label: 'Not active', tone: 'neutral' as const }
      : levelPct >= 92
        ? { label: 'Too loud (clipping!)', tone: 'error' as const }
        : levelPct >= 18
          ? { label: 'Good voice level', tone: 'success' as const }
          : { label: 'Too quiet — speak closer', tone: 'warning' as const };

  return (
    <div className={`rounded-card border border-line bg-canvas/60 ${compact ? 'p-3.5 space-y-3' : 'p-4 space-y-3.5'}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Headphones className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold text-ink">Initial Sound Check</h3>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {micPassed && (
            <Badge tone="success">
              <CheckCircle2 className="h-3 w-3" /> Mic verified
            </Badge>
          )}
          {speakerPassed && (
            <Badge tone="success">
              <CheckCircle2 className="h-3 w-3" /> Audio output checked
            </Badge>
          )}
          <Badge tone={levelStatus.tone}>{levelStatus.label}</Badge>
        </div>
      </div>

      <label className="flex items-start gap-2 text-xs text-ink cursor-pointer">
        <input
          type="checkbox"
          checked={micConsent}
          onChange={(e) => setMicConsent(e.target.checked)}
          className="mt-0.5 rounded border-line text-primary"
        />
        <span>I consent to temporarily testing my microphone level in this browser (no audio is recorded or uploaded).</span>
      </label>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant={checkingMic ? 'danger' : 'primary'}
          onClick={toggleMicCheck}
        >
          {checkingMic ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
          {checkingMic ? 'Stop mic check' : 'Test microphone'}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={playSpeakerTest}>
          <Volume2 className="h-3.5 w-3.5" /> Test speakers / headphones
        </Button>
        <span className="text-[11px] text-ink-muted">
          Tip: Wear headphones while recording voiceover to avoid music echo.
        </span>
      </div>

      {/* Live level bar */}
      <div className="space-y-1">
        <div className="h-3 w-full rounded-full bg-surface border border-line overflow-hidden relative">
          <div
            className={`h-full transition-all duration-75 ${
              levelPct >= 92 ? 'bg-error' : levelPct >= 18 ? 'bg-success' : 'bg-warning'
            }`}
            style={{ width: `${levelPct}%` }}
          />
          {peakPct > 5 && (
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-ink"
              style={{ left: `${Math.min(99, peakPct)}%` }}
            />
          )}
        </div>
        <div className="flex justify-between text-[10px] text-ink-muted">
          <span>Quiet</span>
          <span>Optimal voice zone (18%–90%)</span>
          <span>Clip</span>
        </div>
      </div>

      {micError && <p className="text-xs text-error">{micError}</p>}
    </div>
  );
}
