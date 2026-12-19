import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Copy,
  Download,
  FileAudio,
  FileText,
  Mic,
  MicOff,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useToast } from '../../lib/toast';
import { Badge, Button, Card, Input, Select, Textarea } from '../../components/ui';

interface SttStatus {
  stt_configured: boolean;
  stt_provider: string | null;
  supported_providers: string[];
  ffmpeg_available: boolean;
  max_upload_mb: number;
  allowed_extensions: string[];
  message: string;
}

interface TextResult {
  source: string;
  clean_transcript: string;
  sections: Record<string, string>;
  key_points: string[];
  word_count: number;
  estimated_read_sec: number;
  segments?: Array<{ start: number; end: number; text: string }>;
  saved_script?: { id: string; title: string } | null;
}

export function VideoToTextPage() {
  const toast = useToast();
  const [status, setStatus] = useState<SttStatus | null>(null);
  const [tab, setTab] = useState<'upload' | 'live' | 'paste'>('live');

  // Shared title & language
  const [title, setTitle] = useState('Video Transcript');
  const [language, setLanguage] = useState<'en' | 'hi' | 'hinglish'>('en');

  // Tab 1: Upload Video/Audio
  const [file, setFile] = useState<File | null>(null);
  const [uploadConsent, setUploadConsent] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  // Tab 2: Live browser Speech-to-Text
  const [micConsent, setMicConsent] = useState(false);
  const [listening, setListening] = useState(false);
  const [liveText, setLiveText] = useState('');
  const [micLang, setMicLang] = useState<'en-IN' | 'hi-IN' | 'en-US'>('en-IN');
  const recRef = useRef<any>(null);
  const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  const speechSupported = Boolean(SpeechRec);

  // Tab 3: Paste transcript / SRT / VTT
  const [pastedText, setPastedText] = useState('');

  // Formatted result
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState<TextResult | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    apiRequest<SttStatus>('/api/video-to-text/status')
      .then(setStatus)
      .catch(() => {});
    return () => {
      try {
        recRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  const handleUploadTranscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError('');
    if (!file) {
      setUploadError('Please select a video or audio file first.');
      return;
    }
    if (!uploadConsent) {
      setUploadError('Please confirm consent before uploading media.');
      return;
    }
    setUploading(true);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('consent_confirmed', 'true');
      form.append('language', language === 'hi' ? 'hi' : 'auto');
      const res = await apiRequest<TextResult>('/api/video-to-text/transcribe', {
        method: 'POST',
        body: form,
      });
      setResult(res);
      toast.show('Transcription completed.', 'success');
    } catch (err: any) {
      setUploadError(err?.message || 'Transcription failed.');
    } finally {
      setUploading(false);
    }
  };

  const toggleLiveCapture = () => {
    if (!speechSupported) return;
    if (listening) {
      recRef.current?.stop();
      setListening(false);
      return;
    }
    if (!micConsent) {
      toast.show('Please confirm microphone consent first.', 'error');
      return;
    }
    const rec = new SpeechRec();
    rec.lang = micLang;
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (ev: any) => {
      let chunk = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        if (ev.results[i].isFinal) {
          chunk += ev.results[i][0].transcript + ' ';
        }
      }
      if (chunk.trim()) {
        setLiveText((prev) => (prev ? prev.trim() + ' ' : '') + chunk.trim());
      }
    };
    rec.onerror = (ev: any) => {
      setListening(false);
      toast.show(`Microphone capture stopped (${ev.error || 'permission denied'}).`, 'error');
    };
    rec.onend = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    rec.start();
  };

  const handleFormat = async (raw: string, sourceType: 'paste' | 'browser_speech', saveToScripts: boolean) => {
    if (!raw.trim()) {
      toast.show('Add or capture some text first.', 'error');
      return;
    }
    setProcessing(true);
    try {
      const res = await apiRequest<TextResult>('/api/video-to-text/format', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim() || 'Video Transcript',
          raw_text: raw,
          language,
          source_type: sourceType,
          save_to_scripts: saveToScripts,
        }),
      });
      setResult(res);
      toast.show(saveToScripts ? 'Structured and saved to Scripts.' : 'Transcript converted to clean text & script structure.', 'success');
    } catch (err: any) {
      toast.show(err?.message || 'Could not format transcript.', 'error');
    } finally {
      setProcessing(false);
    }
  };

  const copyResult = async () => {
    if (!result) return;
    await navigator.clipboard.writeText(result.clean_transcript);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
    toast.show('Clean text copied.', 'success');
  };

  const downloadTxt = () => {
    if (!result) return;
    const body = [
      title || 'Video Transcript',
      `Words: ${result.word_count} | Est. reading time: ~${result.estimated_read_sec}s`,
      '',
      'CLEAN TRANSCRIPT',
      result.clean_transcript,
      '',
      'STRUCTURED SCRIPT',
      ...Object.entries(result.sections)
        .filter(([, v]) => v)
        .map(([k, v]) => `[${k.toUpperCase()}]\n${v}\n`),
    ].join('\n');
    const blob = new Blob([body], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(title || 'transcript').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <Badge tone="secondary">Video / Audio → Text</Badge>
            <Badge tone={status?.stt_configured ? 'success' : 'warning'}>
              {status?.stt_configured ? `Whisper API (${status.stt_provider})` : 'Server STT: Configuration required'}
            </Badge>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Video to Text</h1>
          <p className="text-sm text-ink-secondary mt-1">
            Turn spoken video or audio into clean readable text, key takeaways, and structured script sections.
          </p>
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: 'live', label: 'Live Mic / Video Audio (Browser)', icon: Mic },
          { key: 'paste', label: 'Paste Transcript / SRT / VTT', icon: FileText },
          { key: 'upload', label: 'Upload Video / Audio (Server STT)', icon: FileAudio },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key as any)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-control border text-xs font-medium transition-colors ${
              tab === item.key
                ? 'bg-primary text-white border-primary'
                : 'bg-surface border-line text-ink-secondary hover:text-ink'
            }`}
          >
            <item.icon className="h-3.5 w-3.5" />
            {item.label}
          </button>
        ))}
      </div>

      {/* Common metadata */}
      <Card className="grid sm:grid-cols-12 gap-3">
        <div className="sm:col-span-8">
          <Input
            label="Output title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. My YouTube Video Transcript"
          />
        </div>
        <div className="sm:col-span-4">
          <Select label="Script language" value={language} onChange={(e) => setLanguage(e.target.value as any)}>
            <option value="en">English</option>
            <option value="hi">Hindi (हिन्दी)</option>
            <option value="hinglish">Hinglish</option>
          </Select>
        </div>
      </Card>

      {/* TAB 1: Live Browser Speech-to-Text */}
      {tab === 'live' && (
        <Card className="space-y-4">
          <div>
            <h2 className="text-base font-semibold text-ink">Live Speech-to-Text (Zero API Keys Required)</h2>
            <p className="text-xs text-ink-secondary mt-0.5">
              Uses your browser’s built-in SpeechRecognition API (works best in Chrome/Edge). Speak directly or play a video aloud near your microphone.
            </p>
          </div>
          {!speechSupported ? (
            <div className="rounded-control border border-warning/30 bg-warning-soft p-3 text-xs text-ink">
              Your current browser does not support Web Speech API dictation. Switch to Chrome/Edge, or use the Paste Transcript / Upload tabs.
            </div>
          ) : (
            <>
              <label className="flex items-start gap-2 text-xs text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={micConsent}
                  onChange={(e) => setMicConsent(e.target.checked)}
                  className="mt-0.5 rounded border-line text-primary focus:ring-primary"
                />
                <span>I consent to activating my microphone for live transcription inside my browser.</span>
              </label>

              <div className="flex flex-wrap items-center gap-3">
                <select
                  aria-label="Speech recognition language"
                  value={micLang}
                  onChange={(e) => setMicLang(e.target.value as any)}
                  className="rounded-control border border-line bg-surface px-3 py-2 text-xs text-ink"
                >
                  <option value="en-IN">English (India)</option>
                  <option value="en-US">English (US)</option>
                  <option value="hi-IN">Hindi (हिन्दी)</option>
                </select>
                <Button
                  type="button"
                  variant={listening ? 'danger' : 'primary'}
                  onClick={toggleLiveCapture}
                >
                  {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                  {listening ? 'Stop capturing' : 'Start live capture'}
                </Button>
                {listening && <Badge tone="error">Listening…</Badge>}
              </div>

              <Textarea
                label="Captured text (editable)"
                value={liveText}
                onChange={(e) => setLiveText(e.target.value)}
                placeholder="Your spoken or video-played text will appear here in real time…"
                className="min-h-[150px]"
              />

              <div className="flex flex-wrap gap-2">
                <Button loading={processing} onClick={() => handleFormat(liveText, 'browser_speech', false)}>
                  <Sparkles className="h-4 w-4" /> Convert to clean script
                </Button>
                <Button variant="outline" loading={processing} onClick={() => handleFormat(liveText, 'browser_speech', true)}>
                  <FileText className="h-4 w-4" /> Convert & save to Scripts
                </Button>
              </div>
            </>
          )}
        </Card>
      )}

      {/* TAB 2: Paste Transcript / SRT / VTT */}
      {tab === 'paste' && (
        <Card className="space-y-4">
          <div>
            <h2 className="text-base font-semibold text-ink">Paste Video Transcript, SRT, or VTT Captions</h2>
            <p className="text-xs text-ink-secondary mt-0.5">
              Automatically removes subtitle timestamps and line numbers, then organizes the speech into readable text and script sections.
            </p>
          </div>
          <Textarea
            label="Raw transcript or subtitle text"
            value={pastedText}
            onChange={(e) => setPastedText(e.target.value)}
            placeholder={'1\n00:00:00,000 --> 00:00:04,000\nMost beginners struggle with scripting.\n\n2\n00:00:04,000 --> 00:00:09,000\nHere is a simple 3-step structure you can follow today.'}
            className="min-h-[180px] font-mono text-xs"
          />
          <div className="flex flex-wrap gap-2">
            <Button loading={processing} onClick={() => handleFormat(pastedText, 'paste', false)}>
              <Sparkles className="h-4 w-4" /> Clean & structure text
            </Button>
            <Button variant="outline" loading={processing} onClick={() => handleFormat(pastedText, 'paste', true)}>
              <FileText className="h-4 w-4" /> Clean & save to Scripts
            </Button>
          </div>
        </Card>
      )}

      {/* TAB 3: Upload Video / Audio to Server STT */}
      {tab === 'upload' && (
        <Card className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-control border border-line bg-canvas p-3.5 text-xs text-ink-secondary">
            <ShieldCheck className="h-4 w-4 text-secondary shrink-0 mt-0.5" />
            <div>
              <p className="text-ink font-medium">{status?.message || 'Checking transcription provider…'}</p>
              {status && !status.stt_configured && (
                <pre className="mt-2 bg-surface border border-line rounded-[8px] p-2.5 text-[11px] font-mono text-ink overflow-x-auto">
{`# Add to backend/.env and restart FastAPI:
STT_PROVIDER=openai   # or: groq
STT_API_KEY=your_server_side_api_key`}
                </pre>
              )}
            </div>
          </div>

          <form onSubmit={handleUploadTranscribe} className="space-y-4">
            <label className="flex items-start gap-2 text-xs text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={uploadConsent}
                onChange={(e) => setUploadConsent(e.target.checked)}
                className="mt-0.5 rounded border-line text-primary focus:ring-primary"
              />
              <span>I own or have permission to upload this video/audio and consent to sending it to the configured transcription provider.</span>
            </label>

            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-control border border-line bg-surface hover:bg-canvas text-xs font-medium text-ink cursor-pointer">
                <Upload className="h-4 w-4 text-primary" />
                {file ? file.name : `Choose video/audio (max ${status?.max_upload_mb ?? 10} MB)`}
                <input
                  type="file"
                  className="hidden"
                  accept=".mp4,.mov,.webm,.mkv,.mp3,.wav,.m4a,.ogg,.flac"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                />
              </label>
              <Button type="submit" loading={uploading} disabled={!file || !uploadConsent}>
                Transcribe media
              </Button>
            </div>

            {uploadError && (
              <div role="alert" className="rounded-control border border-error/30 bg-error-soft p-3 text-xs text-error">
                {uploadError}
              </div>
            )}
          </form>
        </Card>
      )}

      {/* Formatted Result */}
      {result && (
        <Card className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <Badge tone="success">Ready</Badge>
                <Badge tone="neutral">{result.word_count} words</Badge>
                <Badge tone="neutral">~{result.estimated_read_sec}s read</Badge>
                <Badge tone="neutral">Source: {result.source}</Badge>
              </div>
              <h2 className="text-lg font-semibold text-ink">Extracted & Structured Text</h2>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={copyResult}>
                {copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
                Copy text
              </Button>
              <Button size="sm" variant="outline" onClick={downloadTxt}>
                <Download className="h-3.5 w-3.5" /> Download .txt
              </Button>
              {result.saved_script && (
                <Link to="/app/scripts">
                  <Button size="sm">View in Scripts</Button>
                </Link>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">Clean Transcript</p>
            <div className="rounded-control border border-line bg-canvas p-4 text-sm text-ink leading-relaxed whitespace-pre-wrap">
              {result.clean_transcript}
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-3 text-xs">
            {Object.entries(result.sections)
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k} className="rounded-control border border-line bg-canvas/50 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-primary mb-1">{k}</p>
                  <p className="text-ink leading-relaxed">{v}</p>
                </div>
              ))}
          </div>

          {result.key_points.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">Key Sentences</p>
              <ul className="list-disc pl-5 space-y-1 text-xs text-ink-secondary">
                {result.key_points.map((pt, i) => (
                  <li key={i}>{pt}</li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
