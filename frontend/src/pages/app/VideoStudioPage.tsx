import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  Camera,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Film,
  FolderPlus,
  Image as ImageIcon,
  Layers,
  Mic,
  MonitorUp,
  Pause,
  Play,
  RotateCcw,
  Scissors,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useToast } from '../../lib/toast';
import { MUSIC_MOODS, MoodPlayer, MusicMood, startMoodSynth } from '../../lib/videoAudio';
import { Badge, Button, Card, Input, ProgressBar, Select, Textarea } from '../../components/ui';
import { WorkflowChain } from '../../components/ui/WorkflowChain';
import { SoundCheckWidget } from '../../components/ui/SoundCheckWidget';
import { ShareSheet } from '../../components/ui/ShareSheet';
import { SongSuggestionsPanel, VoiceLibraryAdjuster } from '../../components/ui/VoiceAndSongPanel';
import {
  DEFAULT_VOICE_ADJUST,
  deleteVoiceFromLibrary,
  getSongSuggestions,
  listSavedVoices,
  SavedVoiceRecord,
  scheduleAdjustedVoice,
  VoiceAdjustSettings,
} from '../../lib/voiceLibrary';

type StudioTab = 'camera' | 'screen' | 'assemble';
type AspectRatio = '16:9' | '9:16' | '1:1';
type PlatformPreset = 'custom' | 'youtube_shorts' | 'instagram_reels' | 'youtube_long' | 'linkedin_feed';
type ResolutionKey = '720p' | '1080p';
type CaptionPos = 'bottom' | 'center' | 'top';
type CaptionSize = 'sm' | 'md' | 'lg';

interface SavedScript {
  id: string;
  title: string;
  full_text: string;
  language?: string;
}

type ClipFilter = 'none' | 'warm' | 'cool' | 'contrast' | 'bw';
type ClipTransition = 'cut' | 'fade' | 'zoom';

interface MediaClip {
  id: string;
  name: string;
  kind: 'image' | 'video';
  url: string;
  durationSec: number;
  trimStartSec: number;
  caption: string;
  filter: ClipFilter;
  transition: ClipTransition;
}

const FILTER_CSS: Record<ClipFilter, string> = {
  none: 'none',
  warm: 'sepia(0.28) saturate(1.22) brightness(1.04)',
  cool: 'hue-rotate(12deg) saturate(0.95) brightness(1.02)',
  contrast: 'contrast(1.22) saturate(1.1)',
  bw: 'grayscale(1) contrast(1.15)',
};

const ASPECT_DIMS: Record<AspectRatio, { w: number; h: number; label: string }> = {
  '16:9': { w: 1280, h: 720, label: '16:9 Widescreen' },
  '9:16': { w: 720, h: 1280, label: '9:16 Vertical' },
  '1:1': { w: 960, h: 960, label: '1:1 Square' },
};

function getExportDimensions(aspect: AspectRatio, res: ResolutionKey): { w: number; h: number } {
  if (res === '1080p') {
    if (aspect === '16:9') return { w: 1920, h: 1080 };
    if (aspect === '9:16') return { w: 1080, h: 1920 };
    return { w: 1080, h: 1080 };
  }
  return { w: ASPECT_DIMS[aspect].w, h: ASPECT_DIMS[aspect].h };
}

const PLATFORM_PRESETS: Record<PlatformPreset, { label: string; aspect: AspectRatio; maxSec: number }> = {
  custom: { label: 'Custom', aspect: '16:9', maxSec: 0 },
  youtube_shorts: { label: 'YouTube Shorts (9:16 · 60s)', aspect: '9:16', maxSec: 60 },
  instagram_reels: { label: 'Instagram Reels (9:16 · 90s)', aspect: '9:16', maxSec: 90 },
  youtube_long: { label: 'YouTube Video (16:9 · no limit)', aspect: '16:9', maxSec: 0 },
  linkedin_feed: { label: 'LinkedIn / Square (1:1 · 60s)', aspect: '1:1', maxSec: 60 },
};

function formatTimer(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function VideoStudioPage() {
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const incomingScriptId = searchParams.get('scriptId');
  const [chainedScriptTitle, setChainedScriptTitle] = useState<string | null>(null);
  const [tab, setTab] = useState<StudioTab>('camera');
  const [title, setTitle] = useState('My Custom Video');
  const [savedScripts, setSavedScripts] = useState<SavedScript[]>([]);

  // Timer settings (shared across Camera & Screen recording)
  const [countdownSec, setCountdownSec] = useState<number>(3);
  const [countdownLeft, setCountdownLeft] = useState<number | null>(null);
  const [maxDurationSec, setMaxDurationSec] = useState<number>(60);
  const countdownTimerRef = useRef<number | null>(null);

  // Content settings (applied to camera constraints, exporter, and saved project metadata)
  const [platformPreset, setPlatformPreset] = useState<PlatformPreset>('custom');
  const [resolution, setResolution] = useState<ResolutionKey>('720p');
  const [fps, setFps] = useState<number>(30);
  const [noiseSuppression, setNoiseSuppression] = useState<boolean>(true);
  const [contentCategory, setContentCategory] = useState<string>('talking_head');
  const [contentLanguage, setContentLanguage] = useState<'en' | 'hi' | 'hinglish'>('en');
  const [captionPos, setCaptionPos] = useState<CaptionPos>('bottom');
  const [captionSize, setCaptionSize] = useState<CaptionSize>('md');
  const [visibility, setVisibility] = useState<'draft' | 'unlisted' | 'public'>('draft');
  const [settingsOpen, setSettingsOpen] = useState<boolean>(true);

  // Shared recorded output (camera / screen)
  const [outputUrl, setOutputUrl] = useState<string | null>(null);
  const [outputSize, setOutputSize] = useState(0);
  const [outputSource, setOutputSource] = useState('');
  const [savingProject, setSavingProject] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  // Camera & Teleprompter state
  const [camConsent, setCamConsent] = useState(false);
  const [camActive, setCamActive] = useState(false);
  const [camRecording, setCamRecording] = useState(false);
  const [camPaused, setCamPaused] = useState(false);
  const [mirrorCam, setMirrorCam] = useState(true);
  const [showPrompter, setShowPrompter] = useState(true);
  const [prompterText, setPrompterText] = useState(
    'Paste or load a saved script here to read smoothly while recording your own talking-head video.',
  );
  const [prompterSpeed, setPrompterSpeed] = useState(28);
  const [prompterFont, setPrompterFont] = useState(20);
  const [elapsedSec, setElapsedSec] = useState(0);
  const camVideoRef = useRef<HTMLVideoElement | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);
  const camRecorderRef = useRef<MediaRecorder | null>(null);
  const prompterBoxRef = useRef<HTMLDivElement | null>(null);

  // Screen Recorder state
  const [screenConsent, setScreenConsent] = useState(false);
  const [screenIncludeMic, setScreenIncludeMic] = useState(true);
  const [screenRecording, setScreenRecording] = useState(false);
  const screenVideoRef = useRef<HTMLVideoElement | null>(null);
  const screenStreamsRef = useRef<MediaStream[]>([]);
  const screenRecorderRef = useRef<MediaRecorder | null>(null);

  // Media Assembler state
  const [clips, setClips] = useState<MediaClip[]>([]);
  const [licenseConfirmed, setLicenseConfirmed] = useState(false);
  const [assembleAspect, setAssembleAspect] = useState<AspectRatio>('9:16');
  const [assembleMood, setAssembleMood] = useState<MusicMood>('lofi');
  const [assembleMusicVol, setAssembleMusicVol] = useState<number>(0.42);
  const [savedVoices, setSavedVoices] = useState<SavedVoiceRecord[]>([]);
  const [selectedVoiceId, setSelectedVoiceId] = useState<string | null>(null);
  const [voiceAdjust, setVoiceAdjust] = useState<VoiceAdjustSettings>(DEFAULT_VOICE_ADJUST);
  const [assembling, setAssembling] = useState(false);
  const [assemblePct, setAssemblePct] = useState(0);
  const assembleCancelRef = useRef(false);
  const assembleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const assembleRecorderRef = useRef<MediaRecorder | null>(null);

  useEffect(() => {
    listSavedVoices().then(setSavedVoices).catch(() => {});
  }, []);

  useEffect(() => {
    apiRequest<{ items: SavedScript[] }>('/api/scripts')
      .then((res) => {
        setSavedScripts(res.items);
        if (incomingScriptId) {
          const found = res.items.find((s) => s.id === incomingScriptId);
          if (found) {
            setTitle(found.title);
            setPrompterText(found.full_text);
            setShowPrompter(true);
            setTab('camera');
            setChainedScriptTitle(found.title);
            if (found.language === 'en' || found.language === 'hi' || found.language === 'hinglish') {
              setContentLanguage(found.language);
            }
          }
        }
      })
      .catch(() => {});
    return () => {
      if (countdownTimerRef.current) window.clearInterval(countdownTimerRef.current);
      stopCameraStream();
      stopScreenStreams();
      if (outputUrl) URL.revokeObjectURL(outputUrl);
      clips.forEach((c) => URL.revokeObjectURL(c.url));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Recording elapsed timer + Auto-Stop limit
  useEffect(() => {
    if ((!camRecording && !screenRecording) || camPaused) return;
    const id = window.setInterval(() => {
      setElapsedSec((s) => {
        const next = s + 1;
        if (maxDurationSec > 0 && next >= maxDurationSec) {
          toast.show(`Timer limit reached (${formatTimer(maxDurationSec)}). Recording stopped automatically.`, 'info');
          if (camRecording && camRecorderRef.current && camRecorderRef.current.state !== 'inactive') {
            camRecorderRef.current.stop();
          }
          if (screenRecording && screenRecorderRef.current && screenRecorderRef.current.state !== 'inactive') {
            screenRecorderRef.current.stop();
          }
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [camRecording, screenRecording, camPaused, maxDurationSec, toast]);

  const cancelCountdown = () => {
    if (countdownTimerRef.current) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    setCountdownLeft(null);
  };

  const runWithCountdown = (action: () => void) => {
    if (countdownSec <= 0) {
      action();
      return;
    }
    cancelCountdown();
    setCountdownLeft(countdownSec);
    countdownTimerRef.current = window.setInterval(() => {
      setCountdownLeft((prev) => {
        if (prev === null || prev <= 1) {
          if (countdownTimerRef.current) {
            window.clearInterval(countdownTimerRef.current);
            countdownTimerRef.current = null;
          }
          action();
          return null;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const applyPlatformPreset = (preset: PlatformPreset) => {
    setPlatformPreset(preset);
    const info = PLATFORM_PRESETS[preset];
    if (preset !== 'custom') {
      setAssembleAspect(info.aspect);
      setMaxDurationSec(info.maxSec);
      toast.show(`Applied ${info.label} preset.`, 'info');
    }
  };

  // Auto-scroll teleprompter during recording
  useEffect(() => {
    if (!camRecording || camPaused || !showPrompter) return;
    const el = prompterBoxRef.current;
    if (!el) return;
    const id = window.setInterval(() => {
      el.scrollTop += Math.max(1, prompterSpeed / 20);
    }, 50);
    return () => window.clearInterval(id);
  }, [camRecording, camPaused, showPrompter, prompterSpeed]);

  const stopCameraStream = () => {
    try {
      if (camRecorderRef.current && camRecorderRef.current.state !== 'inactive') {
        camRecorderRef.current.stop();
      }
    } catch {
      // ignore
    }
    camStreamRef.current?.getTracks().forEach((t) => t.stop());
    camStreamRef.current = null;
    if (camVideoRef.current) camVideoRef.current.srcObject = null;
    setCamActive(false);
    setCamRecording(false);
    setCamPaused(false);
  };

  const stopScreenStreams = () => {
    try {
      if (screenRecorderRef.current && screenRecorderRef.current.state !== 'inactive') {
        screenRecorderRef.current.stop();
      }
    } catch {
      // ignore
    }
    screenStreamsRef.current.forEach((s) => s.getTracks().forEach((t) => t.stop()));
    screenStreamsRef.current = [];
    if (screenVideoRef.current) screenVideoRef.current.srcObject = null;
    setScreenRecording(false);
  };

  const startCameraPreview = async () => {
    if (!camConsent) {
      toast.show('Please confirm camera & microphone consent first.', 'error');
      return;
    }
    try {
      const dims = getExportDimensions('16:9', resolution);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: dims.w },
          height: { ideal: dims.h },
          frameRate: { ideal: fps },
        },
        audio: {
          echoCancellation: noiseSuppression,
          noiseSuppression,
          autoGainControl: noiseSuppression,
        },
      });
      camStreamRef.current = stream;
      if (camVideoRef.current) {
        camVideoRef.current.srcObject = stream;
        await camVideoRef.current.play();
      }
      setCamActive(true);
      toast.show('Camera preview ready.', 'success');
    } catch {
      toast.show('Camera or microphone access denied / unavailable.', 'error');
    }
  };

  const startCameraRecording = () => {
    const stream = camStreamRef.current;
    if (!stream) return;
    if (outputUrl) {
      URL.revokeObjectURL(outputUrl);
      setOutputUrl(null);
    }
    if (prompterBoxRef.current) prompterBoxRef.current.scrollTop = 0;

    const mime =
      ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find((m) =>
        MediaRecorder.isTypeSupported(m),
      ) || 'video/webm';
    const chunks: Blob[] = [];
    const mr = new MediaRecorder(stream, { mimeType: mime });
    mr.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };
    mr.onstop = () => {
      const blob = new Blob(chunks, { type: mime });
      setOutputUrl(URL.createObjectURL(blob));
      setOutputSize(blob.size);
      setOutputSource('camera_recording');
      setCamRecording(false);
      setCamPaused(false);
      toast.show('Camera recording ready to preview & download!', 'success');
    };
    camRecorderRef.current = mr;
    setElapsedSec(0);
    mr.start(250);
    setCamRecording(true);
    setCamPaused(false);
  };

  const togglePauseCamera = () => {
    const mr = camRecorderRef.current;
    if (!mr) return;
    if (camPaused) {
      mr.resume();
      setCamPaused(false);
    } else {
      mr.pause();
      setCamPaused(true);
    }
  };

  const stopCameraRecording = () => {
    if (camRecorderRef.current && camRecorderRef.current.state !== 'inactive') {
      camRecorderRef.current.stop();
    }
  };

  const startScreenRecording = async () => {
    if (!screenConsent) {
      toast.show('Please confirm consent before capturing your screen.', 'error');
      return;
    }
    if (outputUrl) {
      URL.revokeObjectURL(outputUrl);
      setOutputUrl(null);
    }
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      const streams: MediaStream[] = [displayStream];
      const tracks: MediaStreamTrack[] = [...displayStream.getVideoTracks(), ...displayStream.getAudioTracks()];

      if (screenIncludeMic) {
        try {
          const micStream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: noiseSuppression,
              noiseSuppression,
              autoGainControl: noiseSuppression,
            },
          });
          streams.push(micStream);
          tracks.push(...micStream.getAudioTracks());
        } catch {
          toast.show('Mic unavailable; recording screen only.', 'info');
        }
      }

      screenStreamsRef.current = streams;
      if (screenVideoRef.current) {
        screenVideoRef.current.srcObject = displayStream;
        await screenVideoRef.current.play();
      }

      const combined = new MediaStream(tracks);
      const mime =
        ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find((m) =>
          MediaRecorder.isTypeSupported(m),
        ) || 'video/webm';
      const chunks: Blob[] = [];
      const mr = new MediaRecorder(combined, { mimeType: mime });
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      mr.onstop = () => {
        streams.forEach((s) => s.getTracks().forEach((t) => t.stop()));
        screenStreamsRef.current = [];
        if (screenVideoRef.current) screenVideoRef.current.srcObject = null;
        const blob = new Blob(chunks, { type: mime });
        setOutputUrl(URL.createObjectURL(blob));
        setOutputSize(blob.size);
        setOutputSource('screen_recording');
        setScreenRecording(false);
        toast.show('Screen recording ready to preview & download!', 'success');
      };

      displayStream.getVideoTracks()[0].onended = () => {
        if (mr.state !== 'inactive') mr.stop();
      };

      screenRecorderRef.current = mr;
      setElapsedSec(0);
      mr.start(250);
      setScreenRecording(true);
    } catch {
      toast.show('Screen capture was cancelled or blocked by browser.', 'info');
    }
  };

  const handleAddMediaFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const added: MediaClip[] = [];
    for (const file of files) {
      const isImg = file.type.startsWith('image/');
      const isVid = file.type.startsWith('video/');
      if (!isImg && !isVid) continue;
      added.push({
        id: `clip-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        kind: isImg ? 'image' : 'video',
        url: URL.createObjectURL(file),
        durationSec: isImg ? 4 : 6,
        trimStartSec: 0,
        caption: '',
        filter: 'none',
        transition: 'fade',
      });
    }
    if (added.length === 0) {
      toast.show('Select image (.png/.jpg/.webp) or video (.mp4/.webm/.mov) files.', 'error');
    } else {
      setClips((prev) => [...prev, ...added]);
      toast.show(`Added ${added.length} clip(s) to your timeline.`, 'success');
    }
    e.target.value = '';
  };

  const moveClip = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= clips.length) return;
    setClips((prev) => {
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const splitClip = (idx: number) => {
    const clip = clips[idx];
    if (!clip || clip.durationSec < 4) {
      toast.show('Clip must be at least 4s long to split.', 'info');
      return;
    }
    const half = Math.round((clip.durationSec / 2) * 10) / 10;
    const part1: MediaClip = { ...clip, durationSec: half };
    const part2: MediaClip = {
      ...clip,
      id: `clip-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: `${clip.name} (Part 2)`,
      durationSec: Math.round((clip.durationSec - half) * 10) / 10,
      trimStartSec: clip.kind === 'video' ? clip.trimStartSec + half : 0,
    };
    setClips((prev) => [...prev.slice(0, idx), part1, part2, ...prev.slice(idx + 1)]);
    toast.show('Clip split into 2 editable scenes.', 'success');
  };

  const duplicateClip = (idx: number) => {
    const clip = clips[idx];
    if (!clip) return;
    const copy: MediaClip = {
      ...clip,
      id: `clip-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: `${clip.name} (Copy)`,
    };
    setClips((prev) => [...prev.slice(0, idx + 1), copy, ...prev.slice(idx + 1)]);
    toast.show('Scene duplicated.', 'info');
  };

  const clipTimings = useMemo(() => {
    let acc = 0;
    return clips.map((c) => {
      const start = acc;
      const dur = Math.max(2, c.durationSec);
      acc += dur;
      return { id: c.id, start, end: acc, dur };
    });
  }, [clips]);

  const totalAssembleSec = useMemo(
    () => clips.reduce((sum, c) => sum + Math.max(2, c.durationSec), 0),
    [clips],
  );

  const songSuggestions = useMemo(
    () => getSongSuggestions(contentCategory === 'tutorial' ? 'coding' : contentCategory === 'vlog' ? 'journey' : 'creator', totalAssembleSec || 30),
    [contentCategory, totalAssembleSec],
  );

  const handleExportAssembled = async () => {
    if (clips.length === 0) {
      toast.show('Upload at least one image or video clip first.', 'error');
      return;
    }
    if (!licenseConfirmed) {
      toast.show('Please confirm you hold rights/licenses to export these assets (SRD FR-VID-12).', 'error');
      return;
    }
    const canvas = assembleCanvasRef.current;
    if (!canvas) return;
    const { w, h } = getExportDimensions(assembleAspect, resolution);
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (outputUrl) {
      URL.revokeObjectURL(outputUrl);
      setOutputUrl(null);
    }

    // Preload HTML image / video elements
    const loaded: Array<{ clip: MediaClip; el: HTMLImageElement | HTMLVideoElement }> = [];
    for (const clip of clips) {
      if (clip.kind === 'image') {
        const img = new Image();
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error(`Could not load ${clip.name}`));
          img.src = clip.url;
        });
        loaded.push({ clip, el: img });
      } else {
        const vid = document.createElement('video');
        vid.src = clip.url;
        vid.muted = true;
        vid.playsInline = true;
        await new Promise<void>((resolve) => {
          vid.onloadeddata = () => resolve();
          vid.onerror = () => resolve();
        });
        loaded.push({ clip, el: vid });
      }
    }

    assembleCancelRef.current = false;
    setAssembling(true);
    setAssemblePct(0);

    const vStream = canvas.captureStream(fps);
    const tracks: MediaStreamTrack[] = [...vStream.getVideoTracks()];
    let audioCtx: AudioContext | null = null;
    let synth: MoodPlayer | null = null;
    let voiceStop: (() => void) | null = null;
    const libVoice = selectedVoiceId ? savedVoices.find((v) => v.id === selectedVoiceId) : null;

    if (assembleMood !== 'none' || libVoice) {
      audioCtx = new AudioContext();
      await audioCtx.resume();
      const dest = audioCtx.createMediaStreamDestination();
      if (libVoice) {
        try {
          const vp = await scheduleAdjustedVoice(audioCtx, dest, libVoice.blob, voiceAdjust, totalAssembleSec);
          voiceStop = vp.stop;
        } catch {
          toast.show('Saved voice could not be decoded for export.', 'info');
        }
      }
      if (assembleMood !== 'none') {
        synth = startMoodSynth(audioCtx, dest, assembleMood, assembleMusicVol);
      }
      tracks.push(...dest.stream.getAudioTracks());
    }

    const mixed = new MediaStream(tracks);
    const mime =
      ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find((m) =>
        MediaRecorder.isTypeSupported(m),
      ) || 'video/webm';
    const chunks: Blob[] = [];
    const mr = new MediaRecorder(mixed, { mimeType: mime, videoBitsPerSecond: 3_500_000 });
    assembleRecorderRef.current = mr;
    mr.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };
    const donePromise = new Promise<Blob>((resolve) => {
      mr.onstop = () => resolve(new Blob(chunks, { type: mime }));
    });
    mr.start(250);

    const totalMs = totalAssembleSec * 1000;
    let elapsedMs = 0;

    for (let i = 0; i < loaded.length; i++) {
      if (assembleCancelRef.current) break;
      const { clip, el } = loaded[i];
      const durMs = Math.max(2, clip.durationSec) * 1000;
      if (el instanceof HTMLVideoElement) {
        el.currentTime = Math.max(0, clip.trimStartSec || 0);
        el.play().catch(() => {});
      }
      const clipStart = performance.now();
      await new Promise<void>((resolve) => {
        const drawTick = (now: number) => {
          if (assembleCancelRef.current) {
            resolve();
            return;
          }
          const localMs = now - clipStart;
          const localT = Math.min(1, localMs / durMs);
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(0, 0, w, h);

          // Apply per-scene color filter & transition
          ctx.save();
          ctx.filter = FILTER_CSS[clip.filter] || 'none';
          if (clip.transition === 'fade') {
            const fadeIn = Math.min(1, localT / 0.14);
            const fadeOut = localT > 0.88 ? Math.max(0, (1 - localT) / 0.12) : 1;
            ctx.globalAlpha = Math.min(fadeIn, fadeOut);
          }

          // Cover-fit media with subtle zoom transition
          const srcW = el instanceof HTMLImageElement ? el.naturalWidth || w : el.videoWidth || w;
          const srcH = el instanceof HTMLImageElement ? el.naturalHeight || h : el.videoHeight || h;
          const zoomBoost = clip.transition === 'zoom' ? localT * 0.12 : clip.kind === 'image' ? localT * 0.05 : 0;
          const baseScale = Math.max(w / srcW, h / srcH) * (1 + zoomBoost);
          const dw = srcW * baseScale;
          const dh = srcH * baseScale;
          ctx.drawImage(el, (w - dw) / 2, (h - dh) / 2, dw, dh);
          ctx.restore();

          // Optional clean caption overlay respecting Content Settings
          if (clip.caption.trim()) {
            const sizeRatio = captionSize === 'lg' ? 0.052 : captionSize === 'sm' ? 0.032 : 0.042;
            const fontPx = Math.round(Math.min(w, h) * sizeRatio);
            ctx.font = `700 ${fontPx}px Inter, system-ui, sans-serif`;
            const tw = Math.min(w - 80, ctx.measureText(clip.caption).width + 44);
            const pillH = Math.round(fontPx * 1.85);
            const boxY =
              captionPos === 'top'
                ? 56
                : captionPos === 'center'
                  ? Math.round(h / 2 - pillH / 2)
                  : h - pillH - 64;
            ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
            ctx.beginPath();
            ctx.roundRect(w / 2 - tw / 2, boxY, tw, pillH, 14);
            ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(clip.caption, w / 2, boxY + pillH / 2, w - 100);
          }

          const pct = Math.min(100, Math.round(((elapsedMs + localMs) / totalMs) * 100));
          setAssemblePct(pct);

          if (localMs >= durMs) {
            if (el instanceof HTMLVideoElement) el.pause();
            resolve();
            return;
          }
          requestAnimationFrame(drawTick);
        };
        requestAnimationFrame(drawTick);
      });
      elapsedMs += durMs;
    }

    synth?.stop();
    voiceStop?.();
    if (mr.state !== 'inactive') mr.stop();
    vStream.getTracks().forEach((tr) => tr.stop());
    const blob = await donePromise;
    await audioCtx?.close().catch(() => {});

    setAssembling(false);
    if (assembleCancelRef.current) {
      toast.show('Export cancelled.', 'info');
      return;
    }
    setOutputUrl(URL.createObjectURL(blob));
    setOutputSize(blob.size);
    setOutputSource('assembled_timeline');
    setAssemblePct(100);
    toast.show('Your assembled video is ready to preview & download!', 'success');
  };

  const handleSaveToProjects = async () => {
    setSavingProject(true);
    try {
      await apiRequest('/api/text-to-video/save-project', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim() || 'My Studio Video',
          aspect_ratio: tab === 'assemble' ? assembleAspect : PLATFORM_PRESETS[platformPreset].aspect,
          theme: `${outputSource || tab}|${contentCategory}|${contentLanguage}|${resolution}|${fps}fps|${visibility}`,
          scenes:
            tab === 'assemble' && clips.length > 0
              ? clips.map((c) => ({ title: c.name, narration_text: c.caption || 'User media clip', duration_sec: c.durationSec }))
              : [{ title: `${tab} recording (${contentCategory})`, narration_text: prompterText.slice(0, 220), duration_sec: Math.max(3, elapsedSec) }],
        }),
      });
      toast.show('Saved to My Projects.', 'success');
    } catch (err: any) {
      toast.show(err?.message || 'Could not save project.', 'error');
    } finally {
      setSavingProject(false);
    }
  };

  const handleDownloadOutput = () => {
    if (!outputUrl) return;
    const a = document.createElement('a');
    a.href = outputUrl;
    a.download = `${(title || 'my-video').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48)}.webm`;
    a.click();
  };

  return (
    <div className="space-y-6">
      <WorkflowChain activeStep="video" activeScriptId={incomingScriptId} />
      {chainedScriptTitle && (
        <div className="rounded-card border border-success/30 bg-success-soft/60 px-4 py-2.5 text-xs text-ink flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong>Chain active:</strong> Loaded script <span className="font-semibold">“{chainedScriptTitle}”</span> directly into your teleprompter & title.
          </span>
          <Link to="/app/scripts" className="text-primary font-medium hover:underline">Back to Scripts</Link>
        </div>
      )}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <Badge tone="success">Create your own video</Badge>
            <Badge tone="neutral">Real .webm browser export</Badge>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Video Studio</h1>
          <p className="text-sm text-ink-secondary mt-1">
            Record yourself on camera with a teleprompter, capture your screen for tutorials, or assemble your own photos and clips into a real video.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/app/setup-guide">
            <Button variant="outline" size="sm">
              <ExternalLink className="h-3.5 w-3.5" /> Setup guide & links
            </Button>
          </Link>
          <Link to="/app/text-to-video">
            <Button variant="outline" size="sm">
              <Sparkles className="h-4 w-4 text-primary" /> Text to Animated Video
            </Button>
          </Link>
        </div>
      </div>

      {/* Initial Sound Check (always handy before recording or editing) */}
      <SoundCheckWidget compact />

      {/* Mode Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: 'camera', label: 'Record Camera + Teleprompter', icon: Camera },
          { key: 'screen', label: 'Record Screen Tutorial', icon: MonitorUp },
          { key: 'assemble', label: 'Video Editor & Timeline', icon: Layers },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => {
              if (item.key !== 'camera') stopCameraStream();
              if (item.key !== 'screen') stopScreenStreams();
              setTab(item.key as StudioTab);
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-control border text-xs font-medium transition-colors ${
              tab === item.key
                ? 'bg-primary text-white border-primary'
                : 'bg-surface border-line text-ink-secondary hover:text-ink'
            }`}
          >
            <item.icon className="h-4 w-4" />
            {item.label}
          </button>
        ))}
      </div>

      <Card className="p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="flex-1">
            <Input
              label="Project / video title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Name your video"
            />
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSettingsOpen((v) => !v)}
            aria-expanded={settingsOpen}
          >
            <SlidersHorizontal className="h-4 w-4 text-primary" />
            {settingsOpen ? 'Hide timer & content settings' : 'Show timer & content settings'}
          </Button>
        </div>

        {settingsOpen && (
          <div className="grid md:grid-cols-2 gap-4 pt-3 border-t border-line">
            {/* Timer Settings */}
            <div className="rounded-control border border-line bg-canvas/50 p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-semibold text-ink">Timer settings</h3>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Select
                  label="Start countdown"
                  value={countdownSec}
                  onChange={(e) => setCountdownSec(Number(e.target.value))}
                >
                  <option value={0}>Off (start instantly)</option>
                  <option value={3}>3 seconds</option>
                  <option value={5}>5 seconds</option>
                  <option value={10}>10 seconds</option>
                </Select>
                <Select
                  label="Auto-stop limit"
                  value={maxDurationSec}
                  onChange={(e) => setMaxDurationSec(Number(e.target.value))}
                >
                  <option value={0}>No limit</option>
                  <option value={15}>15 seconds</option>
                  <option value={30}>30 seconds</option>
                  <option value={60}>60 seconds</option>
                  <option value={90}>90 seconds</option>
                  <option value={180}>3 minutes</option>
                  <option value={300}>5 minutes</option>
                </Select>
              </div>
              <p className="text-[11px] text-ink-muted leading-snug">
                Countdown runs before Camera or Screen capture starts. Auto-stop finishes recording cleanly when the timer reaches 0.
              </p>
            </div>

            {/* Content Settings */}
            <div className="rounded-control border border-line bg-canvas/50 p-4 space-y-3">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-secondary" />
                <h3 className="text-sm font-semibold text-ink">Content settings</h3>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <div className="col-span-2 sm:col-span-3">
                  <Select
                    label="Platform preset"
                    value={platformPreset}
                    onChange={(e) => applyPlatformPreset(e.target.value as PlatformPreset)}
                  >
                    {Object.entries(PLATFORM_PRESETS).map(([k, v]) => (
                      <option key={k} value={k}>{v.label}</option>
                    ))}
                  </Select>
                </div>
                <Select label="Quality" value={resolution} onChange={(e) => setResolution(e.target.value as ResolutionKey)}>
                  <option value="720p">720p HD</option>
                  <option value="1080p">1080p Full HD</option>
                </Select>
                <Select label="Frame rate" value={fps} onChange={(e) => setFps(Number(e.target.value))}>
                  <option value={24}>24 fps</option>
                  <option value={30}>30 fps</option>
                  <option value={60}>60 fps</option>
                </Select>
                <Select label="Language" value={contentLanguage} onChange={(e) => setContentLanguage(e.target.value as any)}>
                  <option value="en">English</option>
                  <option value="hi">Hindi</option>
                  <option value="hinglish">Hinglish</option>
                </Select>
                <Select label="Category" value={contentCategory} onChange={(e) => setContentCategory(e.target.value)}>
                  <option value="talking_head">Talking-head</option>
                  <option value="tutorial">Tutorial</option>
                  <option value="educational">Educational</option>
                  <option value="product_demo">Product demo</option>
                  <option value="vlog">Vlog</option>
                  <option value="podcast_clip">Podcast clip</option>
                </Select>
                <Select label="Caption pos." value={captionPos} onChange={(e) => setCaptionPos(e.target.value as CaptionPos)}>
                  <option value="bottom">Bottom</option>
                  <option value="center">Center</option>
                  <option value="top">Top</option>
                </Select>
                <Select label="Caption size" value={captionSize} onChange={(e) => setCaptionSize(e.target.value as CaptionSize)}>
                  <option value="sm">Small</option>
                  <option value="md">Medium</option>
                  <option value="lg">Large</option>
                </Select>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={noiseSuppression}
                    onChange={(e) => setNoiseSuppression(e.target.checked)}
                    className="rounded border-line text-primary"
                  />
                  Mic noise suppression & echo cancel
                </label>
                <select
                  aria-label="Content visibility tag"
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as any)}
                  className="rounded-[8px] border border-line bg-surface px-2 py-1 text-[11px] text-ink"
                >
                  <option value="draft">Tag: Draft</option>
                  <option value="unlisted">Tag: Unlisted</option>
                  <option value="public">Tag: Public</option>
                </select>
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* TAB 1: CAMERA / TALKING-HEAD + TELEPROMPTER */}
      {tab === 'camera' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <Card className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-ink">Talking-Head Camera Recorder</h2>
              {camRecording && (
                <div className="flex items-center gap-2">
                  <Badge tone="error">
                    ● REC {formatTimer(elapsedSec)}
                    {maxDurationSec > 0 ? ` / ${formatTimer(maxDurationSec)}` : ''}
                    {camPaused ? ' (Paused)' : ''}
                  </Badge>
                </div>
              )}
            </div>

            <label className="flex items-start gap-2 text-xs text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={camConsent}
                onChange={(e) => setCamConsent(e.target.checked)}
                className="mt-0.5 rounded border-line text-primary"
              />
              <span>I explicitly consent to activating my camera and microphone to record my own video (SRD §2.1 & FR-VID-1).</span>
            </label>

            <div className="relative rounded-card overflow-hidden bg-ink border border-line aspect-video flex items-center justify-center">
              <video
                ref={camVideoRef}
                muted
                playsInline
                className={`w-full h-full object-cover ${mirrorCam ? 'scale-x-[-1]' : ''} ${camActive ? '' : 'hidden'}`}
              />
              {!camActive && (
                <div className="text-center text-white/70 space-y-2 p-6">
                  <Camera className="h-8 w-8 mx-auto opacity-70" />
                  <p className="text-sm">Click “Enable camera preview” to start.</p>
                </div>
              )}

              {/* Live Countdown Overlay */}
              {countdownLeft !== null && (
                <div className="absolute inset-0 z-20 bg-ink/70 backdrop-blur-sm flex flex-col items-center justify-center gap-3 text-white">
                  <span className="text-xs uppercase tracking-widest text-white/75">Starting in</span>
                  <span className="text-7xl font-bold tabular-nums">{countdownLeft}</span>
                  <Button size="sm" variant="outline" onClick={cancelCountdown}>Cancel</Button>
                </div>
              )}

              {/* Live Teleprompter Overlay */}
              {camActive && showPrompter && (
                <div
                  ref={prompterBoxRef}
                  style={{ fontSize: `${prompterFont}px` }}
                  className="absolute inset-x-6 top-4 max-h-[38%] overflow-y-auto rounded-[12px] bg-ink/70 backdrop-blur px-4 py-3 text-white font-medium leading-relaxed text-center border border-white/15"
                >
                  {prompterText}
                </div>
              )}
            </div>

            {camRecording && maxDurationSec > 0 && (
              <ProgressBar value={Math.min(100, Math.round((elapsedSec / maxDurationSec) * 100))} />
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              {!camActive ? (
                <Button onClick={startCameraPreview}>
                  <Camera className="h-4 w-4" /> Enable camera preview
                </Button>
              ) : !camRecording ? (
                <>
                  <Button variant="danger" disabled={countdownLeft !== null} onClick={() => runWithCountdown(startCameraRecording)}>
                    <Film className="h-4 w-4" /> {countdownSec > 0 ? `Start (${countdownSec}s timer)` : 'Start recording'}
                  </Button>
                  <Button variant="outline" onClick={stopCameraStream}>Turn off camera</Button>
                </>
              ) : (
                <>
                  <Button variant="outline" onClick={togglePauseCamera}>
                    {camPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                    {camPaused ? 'Resume' : 'Pause'}
                  </Button>
                  <Button variant="danger" onClick={stopCameraRecording}>
                    <Square className="h-4 w-4" /> Stop & finish
                  </Button>
                </>
              )}
              <label className="inline-flex items-center gap-1.5 text-xs text-ink ml-auto cursor-pointer">
                <input type="checkbox" checked={mirrorCam} onChange={(e) => setMirrorCam(e.target.checked)} className="rounded border-line text-primary" />
                Mirror preview
              </label>
            </div>
          </Card>

          {/* Teleprompter controls */}
          <Card className="lg:col-span-4 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-ink">Teleprompter Script</h3>
              <label className="inline-flex items-center gap-1.5 text-xs text-ink cursor-pointer">
                <input type="checkbox" checked={showPrompter} onChange={(e) => setShowPrompter(e.target.checked)} className="rounded border-line text-primary" />
                Show overlay
              </label>
            </div>
            {savedScripts.length > 0 && (
              <select
                defaultValue=""
                aria-label="Load saved script into teleprompter"
                onChange={(e) => {
                  const found = savedScripts.find((s) => s.id === e.target.value);
                  if (found) setPrompterText(found.full_text);
                }}
                className="w-full rounded-control border border-line bg-surface px-3 py-2 text-xs text-ink"
              >
                <option value="">Load from My Scripts…</option>
                {savedScripts.map((s) => (
                  <option key={s.id} value={s.id}>{s.title}</option>
                ))}
              </select>
            )}
            <Textarea
              label="Text to read"
              value={prompterText}
              onChange={(e) => setPrompterText(e.target.value)}
              className="min-h-[150px] text-xs"
            />
            <label className="block text-xs text-ink space-y-1">
              <span>Scroll speed: {prompterSpeed}</span>
              <input type="range" min={10} max={80} value={prompterSpeed} onChange={(e) => setPrompterSpeed(Number(e.target.value))} className="w-full accent-primary" />
            </label>
            <label className="block text-xs text-ink space-y-1">
              <span>Font size: {prompterFont}px</span>
              <input type="range" min={14} max={34} value={prompterFont} onChange={(e) => setPrompterFont(Number(e.target.value))} className="w-full accent-primary" />
            </label>
          </Card>
        </div>
      )}

      {/* TAB 2: SCREEN / TUTORIAL RECORDER */}
      {tab === 'screen' && (
        <Card className="space-y-4 max-w-4xl">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-ink">Screen & Tutorial Recorder</h2>
              <p className="text-xs text-ink-secondary mt-0.5">Record a browser tab, window, or full screen for walkthroughs, lessons, and demos.</p>
            </div>
            {screenRecording && (
              <Badge tone="error">
                ● REC {formatTimer(elapsedSec)}
                {maxDurationSec > 0 ? ` / ${formatTimer(maxDurationSec)}` : ''}
              </Badge>
            )}
          </div>

          <label className="flex items-start gap-2 text-xs text-ink cursor-pointer">
            <input type="checkbox" checked={screenConsent} onChange={(e) => setScreenConsent(e.target.checked)} className="mt-0.5 rounded border-line text-primary" />
            <span>I confirm I have permission to record what appears on the selected screen or tab.</span>
          </label>
          <label className="flex items-center gap-2 text-xs text-ink cursor-pointer">
            <input type="checkbox" checked={screenIncludeMic} onChange={(e) => setScreenIncludeMic(e.target.checked)} className="rounded border-line text-primary" />
            <Mic className="h-3.5 w-3.5 text-ink-muted" /> Include microphone voiceover
          </label>

          <div className="relative rounded-card overflow-hidden bg-ink border border-line aspect-video flex items-center justify-center">
            <video ref={screenVideoRef} muted playsInline className={`w-full h-full object-contain ${screenRecording ? '' : 'hidden'}`} />
            {!screenRecording && (
              <div className="text-center text-white/70 space-y-2 p-6">
                <MonitorUp className="h-8 w-8 mx-auto opacity-70" />
                <p className="text-sm">Choose a tab, window, or screen when prompted by your browser.</p>
              </div>
            )}
            {countdownLeft !== null && (
              <div className="absolute inset-0 z-20 bg-ink/70 backdrop-blur-sm flex flex-col items-center justify-center gap-3 text-white">
                <span className="text-xs uppercase tracking-widest text-white/75">Starting capture in</span>
                <span className="text-7xl font-bold tabular-nums">{countdownLeft}</span>
                <Button size="sm" variant="outline" onClick={cancelCountdown}>Cancel</Button>
              </div>
            )}
          </div>

          {screenRecording && maxDurationSec > 0 && (
            <ProgressBar value={Math.min(100, Math.round((elapsedSec / maxDurationSec) * 100))} />
          )}

          <div className="flex gap-2.5">
            {!screenRecording ? (
              <Button disabled={countdownLeft !== null} onClick={() => runWithCountdown(startScreenRecording)}>
                <MonitorUp className="h-4 w-4" /> {countdownSec > 0 ? `Start screen capture (${countdownSec}s timer)` : 'Start screen recording'}
              </Button>
            ) : (
              <Button variant="danger" onClick={stopScreenStreams}>
                <Square className="h-4 w-4" /> Stop recording
              </Button>
            )}
          </div>
        </Card>
      )}

      {/* TAB 3: ASSEMBLE YOUR OWN CLIPS / PHOTOS */}
      {tab === 'assemble' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <Card className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-ink">Video Editor & Timeline ({clips.length} scenes · {totalAssembleSec}s)</h2>
                <p className="text-xs text-ink-secondary mt-0.5">Trim, split, duplicate, filter, add transitions, reorder clips, and mix suggested songs + voiceover.</p>
              </div>
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-control border border-line bg-surface hover:bg-canvas text-xs font-medium text-ink cursor-pointer">
                <Upload className="h-3.5 w-3.5 text-primary" /> Add photos / clips
                <input type="file" multiple accept="image/*,video/*" className="hidden" onChange={handleAddMediaFiles} />
              </label>
            </div>

            {/* Visual Timeline Strip showing exact start_sec..end_sec (SRD v2 CL-VID-2) */}
            {clips.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-ink-muted">
                  <span>0s</span>
                  <span>Scene Timeline ({totalAssembleSec}s total)</span>
                  <span>{totalAssembleSec}s</span>
                </div>
                <div className="flex gap-1 h-9 rounded-control bg-canvas border border-line p-1 overflow-x-auto">
                  {clips.map((c, idx) => {
                    const tm = clipTimings[idx];
                    const flexGrow = Math.max(1, c.durationSec);
                    return (
                      <div
                        key={c.id}
                        style={{ flex: flexGrow }}
                        title={`${c.name}: ${tm?.start.toFixed(1)}s–${tm?.end.toFixed(1)}s`}
                        className="rounded-[6px] bg-primary-soft border border-primary/25 px-2 flex items-center justify-between gap-1 text-[10px] font-medium text-primary truncate min-w-[64px]"
                      >
                        <span className="truncate">#{idx + 1}</span>
                        <span className="text-ink-muted">{tm?.start.toFixed(0)}–{tm?.end.toFixed(0)}s</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {clips.length === 0 ? (
              <div className="rounded-card border border-dashed border-line bg-canvas/60 py-10 text-center space-y-2">
                <ImageIcon className="h-7 w-7 text-ink-muted mx-auto" />
                <p className="text-sm font-medium text-ink">Your timeline is empty</p>
                <p className="text-xs text-ink-secondary">Upload photos or video clips above to edit them with filters, trim, split, transitions, songs & voiceover.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {clips.map((c, idx) => {
                  const tm = clipTimings[idx];
                  return (
                    <div key={c.id} className="rounded-control border border-line bg-canvas/50 p-3 space-y-2.5">
                      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <span className="text-xs font-semibold text-primary">#{idx + 1}</span>
                          {c.kind === 'image' ? (
                            <img src={c.url} alt={c.name} className="h-12 w-12 rounded-[6px] object-cover border border-line shrink-0" style={{ filter: FILTER_CSS[c.filter] }} />
                          ) : (
                            <video src={c.url} className="h-12 w-12 rounded-[6px] object-cover border border-line shrink-0" style={{ filter: FILTER_CSS[c.filter] }} muted />
                          )}
                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="text-xs font-medium text-ink truncate">
                              {c.name} <span className="text-ink-muted font-normal">({tm?.start.toFixed(1)}s–{tm?.end.toFixed(1)}s)</span>
                            </p>
                            <input
                              value={c.caption}
                              onChange={(e) => setClips((prev) => prev.map((x) => (x.id === c.id ? { ...x, caption: e.target.value } : x)))}
                              placeholder="Optional caption overlay…"
                              className="w-full rounded-[6px] border border-line bg-surface px-2 py-1 text-xs text-ink"
                            />
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button type="button" onClick={() => splitClip(idx)} title="Split scene in half" aria-label="Split clip" className="p-1.5 rounded-[6px] text-ink-secondary hover:text-primary hover:bg-surface"><Scissors className="h-3.5 w-3.5" /></button>
                          <button type="button" onClick={() => duplicateClip(idx)} title="Duplicate scene" aria-label="Duplicate clip" className="p-1.5 rounded-[6px] text-ink-secondary hover:text-primary hover:bg-surface"><Copy className="h-3.5 w-3.5" /></button>
                          <button type="button" onClick={() => moveClip(idx, -1)} disabled={idx === 0} aria-label="Move up" className="p-1 text-ink-muted hover:text-ink disabled:opacity-30"><ArrowUp className="h-3.5 w-3.5" /></button>
                          <button type="button" onClick={() => moveClip(idx, 1)} disabled={idx === clips.length - 1} aria-label="Move down" className="p-1 text-ink-muted hover:text-ink disabled:opacity-30"><ArrowDown className="h-3.5 w-3.5" /></button>
                          <button
                            type="button"
                            onClick={() => {
                              URL.revokeObjectURL(c.url);
                              setClips((prev) => prev.filter((x) => x.id !== c.id));
                            }}
                            aria-label="Remove clip"
                            className="p-1 text-ink-muted hover:text-error"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Edit controls: Duration, Trim Start (videos), Color Filter, Transition */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                        <label className="space-y-0.5">
                          <span className="text-ink-muted">Duration (s)</span>
                          <input
                            type="number"
                            min={2}
                            max={60}
                            step={0.5}
                            value={c.durationSec}
                            onChange={(e) =>
                              setClips((prev) => prev.map((x) => (x.id === c.id ? { ...x, durationSec: Math.max(2, Math.min(60, Number(e.target.value) || 4)) } : x)))
                            }
                            className="w-full rounded-[6px] border border-line bg-surface px-2 py-1 text-xs text-ink"
                          />
                        </label>
                        <label className="space-y-0.5">
                          <span className="text-ink-muted">{c.kind === 'video' ? 'Trim start (s)' : 'Image crop'}</span>
                          {c.kind === 'video' ? (
                            <input
                              type="number"
                              min={0}
                              max={300}
                              step={0.5}
                              value={c.trimStartSec}
                              onChange={(e) =>
                                setClips((prev) => prev.map((x) => (x.id === c.id ? { ...x, trimStartSec: Math.max(0, Number(e.target.value) || 0) } : x)))
                              }
                              className="w-full rounded-[6px] border border-line bg-surface px-2 py-1 text-xs text-ink"
                            />
                          ) : (
                            <span className="block rounded-[6px] border border-line bg-canvas px-2 py-1 text-xs text-ink-muted">Auto cover</span>
                          )}
                        </label>
                        <label className="space-y-0.5">
                          <span className="text-ink-muted">Color filter</span>
                          <select
                            value={c.filter}
                            onChange={(e) => setClips((prev) => prev.map((x) => (x.id === c.id ? { ...x, filter: e.target.value as ClipFilter } : x)))}
                            className="w-full rounded-[6px] border border-line bg-surface px-2 py-1 text-xs text-ink"
                          >
                            <option value="none">Normal</option>
                            <option value="warm">Warm</option>
                            <option value="cool">Cool</option>
                            <option value="contrast">High contrast</option>
                            <option value="bw">Cinema B&amp;W</option>
                          </select>
                        </label>
                        <label className="space-y-0.5">
                          <span className="text-ink-muted">Transition</span>
                          <select
                            value={c.transition}
                            onChange={(e) => setClips((prev) => prev.map((x) => (x.id === c.id ? { ...x, transition: e.target.value as ClipTransition } : x)))}
                            className="w-full rounded-[6px] border border-line bg-surface px-2 py-1 text-xs text-ink"
                          >
                            <option value="cut">Hard cut</option>
                            <option value="fade">Fade</option>
                            <option value="zoom">Smooth zoom</option>
                          </select>
                        </label>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <Card className="lg:col-span-5 space-y-4">
            <h3 className="text-base font-semibold text-ink">Export Settings</h3>
            <Select label="Aspect ratio" value={assembleAspect} onChange={(e) => setAssembleAspect(e.target.value as AspectRatio)}>
              {Object.entries(ASPECT_DIMS).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </Select>
            <Select label="Optional royalty-free mood music" value={assembleMood} onChange={(e) => setAssembleMood(e.target.value as MusicMood)}>
              {MUSIC_MOODS.map((m) => (
                <option key={m.id} value={m.id}>{m.label}</option>
              ))}
            </Select>
            <label className="flex items-center gap-3 text-xs text-ink">
              <span className="shrink-0">Music volume: {Math.round(assembleMusicVol * 100)}%</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={assembleMusicVol}
                onChange={(e) => setAssembleMusicVol(Number(e.target.value))}
                className="flex-1 accent-primary"
              />
            </label>
            <SongSuggestionsPanel
              suggestions={songSuggestions}
              activeMood={assembleMood}
              onSelectMood={(mood) => {
                setAssembleMood(mood);
                toast.show(`Selected suggested track: ${MUSIC_MOODS.find((m) => m.id === mood)?.label}.`, 'success');
              }}
            />
            <VoiceLibraryAdjuster
              voices={savedVoices}
              selectedVoiceId={selectedVoiceId}
              onSelectVoice={setSelectedVoiceId}
              onDeleteVoice={async (id) => {
                await deleteVoiceFromLibrary(id);
                setSavedVoices((prev) => prev.filter((v) => v.id !== id));
                if (selectedVoiceId === id) setSelectedVoiceId(null);
              }}
              adjust={voiceAdjust}
              onChangeAdjust={setVoiceAdjust}
              videoDurationSec={totalAssembleSec}
            />
            <label className="flex items-start gap-2 text-xs text-ink cursor-pointer">
              <input type="checkbox" checked={licenseConfirmed} onChange={(e) => setLicenseConfirmed(e.target.checked)} className="mt-0.5 rounded border-line text-primary" />
              <span>I own these photos/clips or hold licenses permitting export in this video (SRD FR-VID-12).</span>
            </label>

            <canvas ref={assembleCanvasRef} className="hidden" />
            {assembling && (
              <div className="space-y-1.5">
                <p className="text-xs text-ink-secondary">Exporting timeline… {assemblePct}%</p>
                <ProgressBar value={assemblePct} />
              </div>
            )}

            <div className="flex gap-2">
              {!assembling ? (
                <Button className="flex-1" onClick={handleExportAssembled} disabled={clips.length === 0}>
                  <Film className="h-4 w-4" /> Export video ({totalAssembleSec}s)
                </Button>
              ) : (
                <Button
                  className="flex-1"
                  variant="danger"
                  onClick={() => {
                    assembleCancelRef.current = true;
                    assembleRecorderRef.current?.stop();
                  }}
                >
                  <Square className="h-4 w-4" /> Cancel
                </Button>
              )}
            </div>
          </Card>
        </div>
      )}

      {/* Shared Output Preview & Download */}
      {outputUrl && (
        <Card className="space-y-4 border-success/40 max-w-3xl">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-ink">Your Video Is Ready</h2>
              <p className="text-xs text-ink-secondary">
                Real browser-rendered `.webm` · {(outputSize / (1024 * 1024)).toFixed(2)} MB
              </p>
            </div>
            <Badge tone="success">Ready to download</Badge>
          </div>
          <video src={outputUrl} controls playsInline className="w-full max-h-[420px] rounded-control bg-black border border-line" />
          <div className="flex flex-wrap gap-2">
            <Button onClick={handleDownloadOutput}>
              <Download className="h-4 w-4" /> Download .webm video
            </Button>
            <Button variant="outline" onClick={() => setShareOpen(true)}>
              <Share2 className="h-4 w-4" /> Share
            </Button>
            <Button variant="outline" loading={savingProject} onClick={handleSaveToProjects}>
              <FolderPlus className="h-4 w-4" /> Save to Projects
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                URL.revokeObjectURL(outputUrl);
                setOutputUrl(null);
              }}
            >
              <RotateCcw className="h-4 w-4" /> Retake / clear
            </Button>
          </div>
        </Card>
      )}

      <ShareSheet
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        title={title || 'My Studio Video'}
        text={prompterText.slice(0, 260) || 'Created in CreatorPilot AI Video Studio.'}
        hashtags={['#Shorts', '#CreatorPilot']}
        videoBlobUrl={outputUrl}
        fileName={`${(title || 'my-video').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48)}.webm`}
      />
    </div>
  );
}
