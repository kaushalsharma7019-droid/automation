import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Check,
  Copy,
  Download,
  FileAudio,
  Film,
  FolderPlus,
  Layers,
  Mic,
  MicOff,
  Music,
  Play,
  Plus,
  Share2,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useToast } from '../../lib/toast';
import { MUSIC_MOODS, MoodPlayer, MusicMood, startMoodSynth } from '../../lib/videoAudio';
import {
  CameraMotion,
  drawMotionSceneFrame,
  EMOTION_FEELINGS,
  EmotionFeeling,
  MOTION_WORLDS,
  MotionWorld,
} from '../../lib/motionScenes';
import {
  drawExplainerFrame,
  EXPLAIN_LAYOUTS,
  ExplainLayout,
  ThemeKey,
  VIDEO_THEMES,
} from '../../lib/videoRenderer';
import { Badge, Button, Card, Input, ProgressBar, Select, Textarea } from '../../components/ui';
import { WorkflowChain } from '../../components/ui/WorkflowChain';
import { ShareSheet } from '../../components/ui/ShareSheet';
import { SongSuggestionsPanel, VoiceLibraryAdjuster } from '../../components/ui/VoiceAndSongPanel';
import {
  DEFAULT_VOICE_ADJUST,
  deleteVoiceFromLibrary,
  getSongSuggestions,
  listSavedVoices,
  measureAudioDurationSec,
  SavedVoiceRecord,
  saveVoiceToLibrary,
  scheduleAdjustedVoice,
  VoiceAdjustSettings,
} from '../../lib/voiceLibrary';

interface VideoScene {
  id: string;
  heading: string;
  body: string; // full narration
  shortCaption: string; // concise subtitle for motion mode (NOT a PPT paragraph!)
  durationSec: number;
  world: MotionWorld;
  cameraMotion: CameraMotion;
  layout: ExplainLayout;
  emotion?: EmotionFeeling;
  customMediaUrl?: string;
  customMediaKind?: 'video' | 'image';
  customMediaName?: string;
  visualReason?: string;
  aiVideoPrompt?: string;
}

interface SavedScriptOption {
  id: string;
  title: string;
  full_text: string;
  language: string;
}

type AspectRatio = '9:16' | '16:9' | '1:1';
type AudioSourceMode = 'synth_music' | 'upload_audio' | 'record_voice' | 'silent';
type RenderStyleMode = 'motion' | 'editorial';
type SpeedPreset = 'fast' | 'balanced' | 'high';

const SPEED_PRESETS: Record<
  SpeedPreset,
  { label: string; fps: number; bitrate: number; scale: number; fastMode: boolean; hint: string }
> = {
  fast: {
    label: 'Ultra-Fast Draft (480p · 15 FPS)',
    fps: 15,
    bitrate: 1_200_000,
    scale: 0.66,
    fastMode: true,
    hint: 'Fastest export & smallest file size (skips heavy bokeh/blur passes).',
  },
  balanced: {
    label: 'Balanced (540p/720p · 24 FPS)',
    fps: 24,
    bitrate: 2_400_000,
    scale: 0.85,
    fastMode: false,
    hint: 'Good quality and smooth motion with faster encode than 30 FPS.',
  },
  high: {
    label: 'Full Quality (720p · 30 FPS)',
    fps: 30,
    bitrate: 3_500_000,
    scale: 1,
    fastMode: false,
    hint: 'Full bokeh/emotion atmosphere & crispest output.',
  },
};

const DIMENSIONS: Record<AspectRatio, { w: number; h: number; label: string }> = {
  '9:16': { w: 720, h: 1280, label: '9:16 Vertical (Shorts / Reels)' },
  '16:9': { w: 1280, h: 720, label: '16:9 Widescreen (YouTube)' },
  '1:1': { w: 960, h: 960, label: '1:1 Square (Feed)' },
};

const VIDEO_LANGUAGES: Array<{ code: string; label: string; locale: string }> = [
  { code: 'en', label: 'English', locale: 'en-IN' },
  { code: 'hi', label: 'Hindi (हिन्दी)', locale: 'hi-IN' },
  { code: 'hinglish', label: 'Hinglish (Hindi in Roman)', locale: 'en-IN' },
  { code: 'ta', label: 'Tamil (தமிழ்)', locale: 'ta-IN' },
  { code: 'te', label: 'Telugu (తెలుగు)', locale: 'te-IN' },
  { code: 'mr', label: 'Marathi (मराठी)', locale: 'mr-IN' },
  { code: 'bn', label: 'Bengali (বাংলা)', locale: 'bn-IN' },
  { code: 'gu', label: 'Gujarati (ગુજરાતી)', locale: 'gu-IN' },
  { code: 'kn', label: 'Kannada (ಕನ್ನಡ)', locale: 'kn-IN' },
  { code: 'ml', label: 'Malayalam (മലയാളം)', locale: 'ml-IN' },
  { code: 'es', label: 'Spanish (Español)', locale: 'es-ES' },
  { code: 'fr', label: 'French (Français)', locale: 'fr-FR' },
];

const DEFAULT_SCRIPT = `Hook
Every great rocket launch starts with one simple question about gravity and space.

Common Myth
Most people think you need a massive studio and camera gear to make videos.

The Craft
With clear audio, simple code, and good storytelling, anyone can build an audience.

Growth Habit
Show up consistently with honest ideas and let your progress compound over time.`;

const INITIAL_SCENES: VideoScene[] = [
  {
    id: 'init-1',
    heading: 'Hook',
    body: 'Every great rocket launch starts with one simple question about gravity and space.',
    shortCaption: 'Every launch starts with one question.',
    durationSec: 5,
    world: 'space',
    cameraMotion: 'zoom_in',
    layout: 'statement',
    visualReason: "Matched visual world 'space' from keywords: rocket, launch, space.",
    aiVideoPrompt: 'Cinematic 9:16 night rocket launch sequence with glowing orbital arc, shallow depth of field, zero text.',
  },
  {
    id: 'init-2',
    heading: 'Common Myth',
    body: 'Most people think you need a massive studio and camera gear to make videos.',
    shortCaption: 'Forget the massive studio myth.',
    durationSec: 5,
    world: 'contrast',
    cameraMotion: 'pan_right',
    layout: 'comparison',
    visualReason: "Matched visual world 'contrast' from keyword: myth.",
    aiVideoPrompt: 'Dynamic transition from cluttered dark studio gear to a calm minimal desk setup, smooth pan.',
  },
  {
    id: 'init-3',
    heading: 'The Craft',
    body: 'With clear audio, simple code, and good storytelling, anyone can build an audience.',
    shortCaption: 'Clear audio and honest storytelling win.',
    durationSec: 5,
    world: 'creator',
    cameraMotion: 'zoom_out',
    layout: 'steps',
    visualReason: "Matched visual world 'creator' from keywords: audio, storytelling.",
    aiVideoPrompt: 'Warm close-up of a studio microphone and animated audio waveform, natural lighting.',
  },
  {
    id: 'init-4',
    heading: 'Growth Habit',
    body: 'Show up consistently with honest ideas and let your progress compound over time.',
    shortCaption: 'Let small honest steps compound.',
    durationSec: 5,
    world: 'growth',
    cameraMotion: 'drift',
    layout: 'stat',
    visualReason: "Matched visual world 'growth' from keywords: growth, progress.",
    aiVideoPrompt: 'Subtle upward visual metaphor representing steady creative progress toward a calm horizon.',
  },
];

export function TextToVideoPage() {
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const incomingScriptId = searchParams.get('scriptId');
  const [chainedScriptTitle, setChainedScriptTitle] = useState<string | null>(null);
  const autoLoadedRef = useRef<string | null>(null);

  const [projectTitle, setProjectTitle] = useState('Directed Explainer Video');
  const [rawText, setRawText] = useState(DEFAULT_SCRIPT);
  const [scenes, setScenes] = useState<VideoScene[]>(INITIAL_SCENES);
  const [previewIdx, setPreviewIdx] = useState(0);
  const [directing, setDirecting] = useState(false);
  const [directorSummary, setDirectorSummary] = useState(
    'Ready to understand your text and match each scene with an animated visual world, camera move, and mood music.',
  );
  const [directorMode, setDirectorMode] = useState('semantic_analyzer');
  const [photorealNote, setPhotorealNote] = useState(
    'Browser renders real animated motion-graphics scenes (.webm) with camera motion & audio. Photorealistic live-action AI video requires an external paid video model API — copyable prompts are generated for every scene.',
  );
  const [copiedPromptId, setCopiedPromptId] = useState<string | null>(null);

  const [renderStyle, setRenderStyle] = useState<RenderStyleMode>('motion');
  const [speedPreset, setSpeedPreset] = useState<SpeedPreset>('fast');
  const [playingAll, setPlayingAll] = useState<boolean>(false);
  const [showTextOverlay, setShowTextOverlay] = useState<boolean>(false); // Default OFF: pure visual storytelling, no text dumped on video!
  const [globalEmotion, setGlobalEmotion] = useState<EmotionFeeling>('raw');
  const [emotionIntensity, setEmotionIntensity] = useState<number>(0.65);
  const [videoLanguage, setVideoLanguage] = useState<string>('en');
  const customMediaCacheRef = useRef<Record<string, HTMLImageElement | HTMLVideoElement>>({});
  const [savedScripts, setSavedScripts] = useState<SavedScriptOption[]>([]);
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('9:16');
  const [themeKey, setThemeKey] = useState<ThemeKey>('dark');
  const [brandHandle, setBrandHandle] = useState('@CreatorPilotAI');
  const [showProgress, setShowProgress] = useState(true);

  // Audio state (REAL audio mixed into MediaRecorder stream!)
  const [audioMode, setAudioMode] = useState<AudioSourceMode>('synth_music');
  const [musicMood, setMusicMood] = useState<MusicMood>('documentary');
  const [musicVolume, setMusicVolume] = useState(0.55);
  const [mixMusicWithVoice, setMixMusicWithVoice] = useState(true);
  const [previewingMusic, setPreviewingMusic] = useState(false);

  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioLicenseConfirmed, setAudioLicenseConfirmed] = useState(false);
  const [uploadedAudioUrl, setUploadedAudioUrl] = useState<string | null>(null);

  const [micConsent, setMicConsent] = useState(false);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [voiceBlob, setVoiceBlob] = useState<Blob | null>(null);
  const [voiceUrl, setVoiceUrl] = useState<string | null>(null);
  const [savedVoices, setSavedVoices] = useState<SavedVoiceRecord[]>([]);
  const [selectedVoiceId, setSelectedVoiceId] = useState<string | null>(null);
  const [voiceAdjust, setVoiceAdjust] = useState<VoiceAdjustSettings>(DEFAULT_VOICE_ADJUST);
  const voiceRecorderRef = useRef<MediaRecorder | null>(null);
  const previewAudioCtxRef = useRef<AudioContext | null>(null);
  const previewSynthRef = useRef<MoodPlayer | null>(null);

  const [rendering, setRendering] = useState(false);
  const [renderPct, setRenderPct] = useState(0);
  const [renderLabel, setRenderLabel] = useState('');
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoSizeBytes, setVideoSizeBytes] = useState(0);
  const [videoDurationSec, setVideoDurationSec] = useState(0);
  const [videoHasAudio, setVideoHasAudio] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [savingProj, setSavingProj] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  const cancelRef = useRef(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const recorderSupported = typeof window !== 'undefined' && typeof MediaRecorder !== 'undefined';

  useEffect(() => {
    apiRequest<{ items: SavedScriptOption[] }>('/api/scripts')
      .then((res) => {
        setSavedScripts(res.items);
        if (incomingScriptId && autoLoadedRef.current !== incomingScriptId) {
          const found = res.items.find((s) => s.id === incomingScriptId);
          if (found) {
            autoLoadedRef.current = incomingScriptId;
            setProjectTitle(found.title);
            setRawText(found.full_text);
            setChainedScriptTitle(found.title);
            if (found.language) setVideoLanguage(found.language);
            handleUnderstandAndDirect(found.full_text, found.language || videoLanguage);
          }
        }
      })
      .catch(() => {});
    return () => {
      cancelRef.current = true;
      window.speechSynthesis?.cancel();
      previewSynthRef.current?.stop();
      previewAudioCtxRef.current?.close().catch(() => {});
      if (videoUrl) URL.revokeObjectURL(videoUrl);
      if (uploadedAudioUrl) URL.revokeObjectURL(uploadedAudioUrl);
      if (voiceUrl) URL.revokeObjectURL(voiceUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    listSavedVoices().then(setSavedVoices).catch(() => {});
  }, []);

  const totalSec = useMemo(
    () => scenes.reduce((sum, s) => sum + Math.max(3, s.durationSec), 0),
    [scenes],
  );
  const safeIdx = Math.min(previewIdx, Math.max(0, scenes.length - 1));

  const dominantWorld = useMemo(() => {
    const counts: Record<string, number> = {};
    scenes.forEach((s) => {
      counts[s.world] = (counts[s.world] || 0) + 1;
    });
    return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'journey';
  }, [scenes]);

  const songSuggestions = useMemo(
    () => getSongSuggestions(dominantWorld, totalSec),
    [dominantWorld, totalSec],
  );

  const handleSaveCurrentVoiceToLibrary = async (source: 'recorded' | 'uploaded', blob: Blob, defaultName: string) => {
    const dur = await measureAudioDurationSec(blob);
    const rec: SavedVoiceRecord = {
      id: `voice-${Date.now()}`,
      name: defaultName,
      mimeType: blob.type || 'audio/webm',
      durationSec: dur,
      source,
      consentConfirmed: true,
      createdAt: new Date().toISOString(),
      blob,
    };
    await saveVoiceToLibrary(rec);
    const list = await listSavedVoices();
    setSavedVoices(list);
    setSelectedVoiceId(rec.id);
    setAudioMode('record_voice');
    toast.show(`Saved "${rec.name}" to your reusable Voice Library!`, 'success');
  };

  const handleDeleteSavedVoice = async (id: string) => {
    await deleteVoiceFromLibrary(id);
    setSavedVoices((prev) => prev.filter((v) => v.id !== id));
    if (selectedVoiceId === id) setSelectedVoiceId(null);
    toast.show('Voice removed from library.', 'info');
  };

  const handleUploadSceneMedia = async (sceneId: string, file: File) => {
    const isVid = file.type.startsWith('video/');
    const isImg = file.type.startsWith('image/');
    if (!isVid && !isImg) {
      toast.show('Upload a video (.mp4/.webm/.mov) or image (.png/.jpg/.webp).', 'error');
      return;
    }
    const url = URL.createObjectURL(file);
    let el: HTMLImageElement | HTMLVideoElement;
    if (isImg) {
      const img = new Image();
      img.src = url;
      await new Promise<void>((res) => { img.onload = () => res(); img.onerror = () => res(); });
      el = img;
    } else {
      const vid = document.createElement('video');
      vid.src = url;
      vid.muted = true;
      vid.loop = true;
      vid.playsInline = true;
      await new Promise<void>((res) => { vid.onloadeddata = () => res(); vid.onerror = () => res(); });
      vid.play().catch(() => {});
      el = vid;
    }
    customMediaCacheRef.current[sceneId] = el;
    setScenes((prev) =>
      prev.map((x) =>
        x.id === sceneId
          ? { ...x, customMediaUrl: url, customMediaKind: isVid ? 'video' : 'image', customMediaName: file.name }
          : x,
      ),
    );
    toast.show(`Added your ${isVid ? 'video' : 'photo'} to this scene with emotion grading!`, 'success');
  };

  const handleClearSceneMedia = (sceneId: string) => {
    const sc = scenes.find((x) => x.id === sceneId);
    if (sc?.customMediaUrl) URL.revokeObjectURL(sc.customMediaUrl);
    const cached = customMediaCacheRef.current[sceneId];
    if (cached instanceof HTMLVideoElement) cached.pause();
    delete customMediaCacheRef.current[sceneId];
    setScenes((prev) =>
      prev.map((x) =>
        x.id === sceneId
          ? { ...x, customMediaUrl: undefined, customMediaKind: undefined, customMediaName: undefined }
          : x,
      ),
    );
  };

  // Animate live preview subtly in motion mode — OR play full sequence instantly when playingAll=true!
  useEffect(() => {
    if (rendering || !canvasRef.current || scenes.length === 0) return;
    const { w, h } = DIMENSIONS[aspectRatio];
    const canvas = canvasRef.current;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const start = performance.now();
    const totalMs = Math.max(1000, totalSec * 1000);

    const loop = (now: number) => {
      let activeIdx = safeIdx;
      let localT = ((now - start) % 5200) / 5200;
      let globalT = (safeIdx + localT) / Math.max(1, scenes.length);

      if (playingAll) {
        const elapsed = (now - start) % totalMs;
        globalT = elapsed / totalMs;
        let acc = 0;
        for (let i = 0; i < scenes.length; i++) {
          const dMs = Math.max(2, scenes[i].durationSec) * 1000;
          if (elapsed < acc + dMs) {
            activeIdx = i;
            localT = (elapsed - acc) / dMs;
            break;
          }
          acc += dMs;
        }
      }

      const sc = scenes[activeIdx];
      const customEl = sc.customMediaUrl ? customMediaCacheRef.current[sc.id] || null : null;
      if (customEl instanceof HTMLVideoElement && customEl.paused) {
        customEl.play().catch(() => {});
      }
      if (renderStyle === 'motion') {
        drawMotionSceneFrame(
          ctx,
          w,
          h,
          {
            heading: sc.heading,
            shortCaption: sc.shortCaption,
            world: sc.world,
            cameraMotion: sc.cameraMotion,
            emotion: sc.emotion || globalEmotion,
            emotionIntensity,
            showTextOverlay,
            customMediaEl: customEl,
            fastMode: SPEED_PRESETS[speedPreset].fastMode,
          },
          localT,
          globalT,
          brandHandle,
          showProgress,
          audioMode !== 'silent',
        );
      } else {
        drawExplainerFrame(
          ctx,
          w,
          h,
          { heading: sc.heading, body: sc.body, layout: sc.layout },
          activeIdx,
          scenes.length,
          Math.min(0.82, localT),
          globalT,
          themeKey,
          brandHandle,
          showProgress,
          audioMode !== 'silent',
        );
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [scenes, safeIdx, aspectRatio, themeKey, brandHandle, showProgress, audioMode, renderStyle, globalEmotion, emotionIntensity, showTextOverlay, speedPreset, playingAll, totalSec, rendering]);

  const handleUnderstandAndDirect = async (textOverride?: string, langOverride?: string) => {
    const content = (textOverride ?? rawText).trim();
    const chosenLang = langOverride || videoLanguage;
    if (!content) {
      toast.show('Upload or enter text first.', 'error');
      return;
    }
    setDirecting(true);
    try {
      const res = await apiRequest<{
        director_mode: string;
        recommended_mood: MusicMood;
        summary: string;
        photorealistic_note: string;
        scenes: Array<{
          heading: string;
          narration: string;
          short_caption: string;
          world: MotionWorld;
          camera_motion: CameraMotion;
          duration_sec: number;
          visual_reason: string;
          ai_video_prompt: string;
        }>;
      }>('/api/text-to-video/direct', {
        method: 'POST',
        body: JSON.stringify({ raw_text: content, aspect_ratio: aspectRatio, language: chosenLang }),
      });

      const layouts: ExplainLayout[] = ['statement', 'comparison', 'steps', 'analogy', 'stat', 'checklist', 'quote'];
      const mapped: VideoScene[] = res.scenes.map((s, idx) => ({
        id: `dir-${Date.now()}-${idx}`,
        heading: s.heading || `Scene ${idx + 1}`,
        body: s.narration || s.short_caption,
        shortCaption: s.short_caption || s.heading,
        durationSec: Math.max(3, Math.min(10, Number(s.duration_sec) || 5)),
        world: MOTION_WORLDS.some((mw) => mw.id === s.world) ? s.world : 'journey',
        cameraMotion: (['zoom_in', 'zoom_out', 'pan_right', 'drift'] as CameraMotion[]).includes(s.camera_motion)
          ? s.camera_motion
          : 'zoom_in',
        layout: layouts[idx % layouts.length],
        visualReason: s.visual_reason,
        aiVideoPrompt: s.ai_video_prompt,
      }));
      setScenes(mapped);
      setPreviewIdx(0);
      setDirectorMode(res.director_mode);
      setDirectorSummary(res.summary);
      setPhotorealNote(res.photorealistic_note);
      if (res.recommended_mood && res.recommended_mood !== 'none') {
        setMusicMood(res.recommended_mood);
      }
      setRenderStyle('motion');
      toast.show(`Directed ${mapped.length} animated visual scenes from your text!`, 'success');
    } catch (err: any) {
      toast.show(err?.message || 'Could not analyze text.', 'error');
    } finally {
      setDirecting(false);
    }
  };

  const handleUploadTextFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!['txt', 'md'].includes(ext)) {
      toast.show('Please upload a .txt or .md file.', 'error');
      e.target.value = '';
      return;
    }
    const content = await file.text();
    setRawText(content);
    setProjectTitle(file.name.replace(/\.(txt|md)$/i, ''));
    e.target.value = '';
    await handleUnderstandAndDirect(content);
  };

  const handleImportScript = async (scriptId: string) => {
    const found = savedScripts.find((s) => s.id === scriptId);
    if (!found) return;
    setProjectTitle(found.title);
    setRawText(found.full_text);
    await handleUnderstandAndDirect(found.full_text);
  };

  const stopMusicPreview = () => {
    previewSynthRef.current?.stop();
    previewSynthRef.current = null;
    previewAudioCtxRef.current?.close().catch(() => {});
    previewAudioCtxRef.current = null;
    setPreviewingMusic(false);
  };

  const toggleMusicPreview = async () => {
    if (previewingMusic) {
      stopMusicPreview();
      return;
    }
    if (musicMood === 'none') {
      toast.show('Pick a mood track first.', 'info');
      return;
    }
    const ctx = new AudioContext();
    await ctx.resume();
    previewSynthRef.current = startMoodSynth(ctx, ctx.destination, musicMood, musicVolume);
    previewAudioCtxRef.current = ctx;
    setPreviewingMusic(true);
  };

  useEffect(() => {
    previewSynthRef.current?.setVolume(musicVolume);
  }, [musicVolume]);

  const handleUploadAudioFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!['mp3', 'wav', 'm4a', 'ogg', 'webm'].includes(ext)) {
      toast.show('Allowed audio formats: .mp3, .wav, .m4a, .ogg, .webm', 'error');
      e.target.value = '';
      return;
    }
    if (uploadedAudioUrl) URL.revokeObjectURL(uploadedAudioUrl);
    setAudioFile(file);
    setUploadedAudioUrl(URL.createObjectURL(file));
    setAudioLicenseConfirmed(false);
    e.target.value = '';
  };

  const toggleVoiceRecording = async () => {
    if (isRecordingVoice) {
      voiceRecorderRef.current?.stop();
      setIsRecordingVoice(false);
      return;
    }
    if (!micConsent) {
      toast.show('Confirm microphone consent first.', 'error');
      return;
    }
    try {
      const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(micStream);
      const chunks: Blob[] = [];
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      mr.onstop = () => {
        micStream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: mr.mimeType || 'audio/webm' });
        if (voiceUrl) URL.revokeObjectURL(voiceUrl);
        setVoiceBlob(blob);
        setVoiceUrl(URL.createObjectURL(blob));
        toast.show('Voiceover captured!', 'success');
      };
      voiceRecorderRef.current = mr;
      mr.start();
      setIsRecordingVoice(true);
    } catch {
      toast.show('Microphone permission denied or unavailable.', 'error');
    }
  };

  const handleDirectExpress = async () => {
    const content = rawText.trim();
    if (!content) {
      toast.show('Paste or upload text first.', 'error');
      return;
    }
    setSpeedPreset('fast');
    setDirecting(true);
    try {
      const res = await apiRequest<{
        director_mode: string;
        recommended_mood: MusicMood;
        summary: string;
        photorealistic_note: string;
        scenes: Array<{
          heading: string;
          narration: string;
          short_caption: string;
          world: MotionWorld;
          camera_motion: CameraMotion;
          duration_sec: number;
          visual_reason: string;
          ai_video_prompt: string;
        }>;
      }>('/api/text-to-video/direct', {
        method: 'POST',
        body: JSON.stringify({ raw_text: content, aspect_ratio: aspectRatio, language: videoLanguage }),
      });

      const layouts: ExplainLayout[] = ['statement', 'comparison', 'steps', 'analogy', 'stat', 'checklist', 'quote'];
      const fastScenes: VideoScene[] = res.scenes.slice(0, 6).map((s, idx) => ({
        id: `fast-${Date.now()}-${idx}`,
        heading: s.heading || `Scene ${idx + 1}`,
        body: s.narration || s.short_caption,
        shortCaption: s.short_caption || s.heading,
        durationSec: 2.5, // Ultra-fast crisp pacing (~2.5s/scene!)
        world: MOTION_WORLDS.some((mw) => mw.id === s.world) ? s.world : 'journey',
        cameraMotion: (['zoom_in', 'zoom_out', 'pan_right', 'drift'] as CameraMotion[]).includes(s.camera_motion)
          ? s.camera_motion
          : 'zoom_in',
        layout: layouts[idx % layouts.length],
        visualReason: s.visual_reason,
        aiVideoPrompt: s.ai_video_prompt,
      }));
      setScenes(fastScenes);
      setPreviewIdx(0);
      setDirectorMode(res.director_mode);
      setDirectorSummary(`${res.summary} (Express Fast Mode: 2.5s/scene)`);
      if (res.recommended_mood && res.recommended_mood !== 'none') setMusicMood(res.recommended_mood);
      setRenderStyle('motion');
      setDirecting(false);
      // Immediately kick off export using fastScenes!
      await handleRenderVideo(fastScenes, 'fast');
    } catch (err: any) {
      setDirecting(false);
      toast.show(err?.message || 'Express generation failed.', 'error');
    }
  };

  const handleRenderVideo = async (scenesOverride?: VideoScene[], presetOverride?: SpeedPreset) => {
    const activeScenes = scenesOverride || scenes;
    const presetCfg = SPEED_PRESETS[presetOverride || speedPreset];
    if (!recorderSupported) {
      toast.show('Your browser does not support MediaRecorder. Try Chrome, Edge, or Firefox.', 'error');
      return;
    }
    if (audioMode === 'upload_audio' && audioFile && !audioLicenseConfirmed) {
      toast.show('Confirm audio license rights before exporting (SRD FR-VID-12).', 'error');
      return;
    }
    stopMusicPreview();
    setPlayingAll(false);
    const canvas = canvasRef.current;
    if (!canvas || activeScenes.length === 0) return;

    const baseDim = DIMENSIONS[aspectRatio];
    const w = Math.max(360, Math.round((baseDim.w * presetCfg.scale) / 2) * 2);
    const h = Math.max(360, Math.round((baseDim.h * presetCfg.scale) / 2) * 2);
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const exportTotalSec = activeScenes.reduce((sum, s) => sum + Math.max(2, s.durationSec), 0);

    if (videoUrl) {
      URL.revokeObjectURL(videoUrl);
      setVideoUrl(null);
    }

    cancelRef.current = false;
    setRendering(true);
    setRenderPct(0);
    setRenderLabel(`Fast export (${w}×${h} @ ${presetCfg.fps} FPS)…`);

    const videoStream = canvas.captureStream(presetCfg.fps);
    const combinedTracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];

    let audioCtx: AudioContext | null = null;
    let synthPlayer: MoodPlayer | null = null;
    let voiceStop: (() => void) | null = null;
    let audioIncluded = false;

    const libraryVoice = selectedVoiceId ? savedVoices.find((v) => v.id === selectedVoiceId) : null;

    const needsAudio =
      (audioMode === 'synth_music' && musicMood !== 'none') ||
      (audioMode === 'upload_audio' && audioFile !== null) ||
      (audioMode === 'record_voice' && (Boolean(voiceBlob) || Boolean(libraryVoice)));

    if (needsAudio) {
      try {
        audioCtx = new AudioContext();
        await audioCtx.resume();
        const dest = audioCtx.createMediaStreamDestination();
        if (audioMode === 'synth_music' && musicMood !== 'none') {
          synthPlayer = startMoodSynth(audioCtx, dest, musicMood, musicVolume);
          audioIncluded = true;
        } else if (audioMode === 'upload_audio' && audioFile) {
          const player = await scheduleAdjustedVoice(audioCtx, dest, audioFile, voiceAdjust, totalSec);
          voiceStop = player.stop;
          audioIncluded = true;
        } else if (audioMode === 'record_voice') {
          const blobToUse = libraryVoice?.blob || voiceBlob;
          if (blobToUse) {
            const player = await scheduleAdjustedVoice(audioCtx, dest, blobToUse, voiceAdjust, totalSec);
            voiceStop = player.stop;
            if (mixMusicWithVoice && musicMood !== 'none') {
              synthPlayer = startMoodSynth(audioCtx, dest, musicMood, Math.min(0.26, musicVolume * 0.45));
            }
            audioIncluded = true;
          }
        }
        combinedTracks.push(...dest.stream.getAudioTracks());
      } catch {
        toast.show('Audio track could not be mixed; exporting visual track.', 'info');
      }
    }

    const mixedStream = new MediaStream(combinedTracks);
    const mimeCandidates = audioIncluded
      ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
      : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm';

    const chunks: Blob[] = [];
    const recorder = new MediaRecorder(mixedStream, { mimeType, videoBitsPerSecond: presetCfg.bitrate });
    recorderRef.current = recorder;
    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };
    const donePromise = new Promise<Blob>((resolve) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
    });
    recorder.start(250);

    const totalMs = exportTotalSec * 1000;
    const startTs = performance.now();

    await new Promise<void>((resolve) => {
      const tick = (now: number) => {
        if (cancelRef.current) {
          resolve();
          return;
        }
        const elapsed = now - startTs;
        const globalProgress = Math.min(1, elapsed / totalMs);

        let acc = 0;
        let activeIdx = activeScenes.length - 1;
        let localProgress = 1;
        for (let i = 0; i < activeScenes.length; i++) {
          const dMs = Math.max(2, activeScenes[i].durationSec) * 1000;
          if (elapsed < acc + dMs) {
            activeIdx = i;
            localProgress = (elapsed - acc) / dMs;
            break;
          }
          acc += dMs;
        }

        const sc = activeScenes[activeIdx];
        const customEl = sc.customMediaUrl ? customMediaCacheRef.current[sc.id] || null : null;
        if (customEl instanceof HTMLVideoElement && customEl.paused) {
          customEl.play().catch(() => {});
        }
        if (renderStyle === 'motion') {
          drawMotionSceneFrame(
            ctx,
            w,
            h,
            {
              heading: sc.heading,
              shortCaption: sc.shortCaption,
              world: sc.world,
              cameraMotion: sc.cameraMotion,
              emotion: sc.emotion || globalEmotion,
              emotionIntensity,
              showTextOverlay,
              customMediaEl: customEl,
              fastMode: presetCfg.fastMode,
            },
            localProgress,
            globalProgress,
            brandHandle,
            showProgress,
            audioIncluded,
          );
        } else {
          drawExplainerFrame(
            ctx,
            w,
            h,
            { heading: sc.heading, body: sc.body, layout: sc.layout },
            activeIdx,
            activeScenes.length,
            localProgress,
            globalProgress,
            themeKey,
            brandHandle,
            showProgress,
            audioIncluded,
          );
        }

        const pct = Math.round(globalProgress * 100);
        setRenderPct(pct);
        setRenderLabel(`Exporting ${activeIdx + 1}/${activeScenes.length} · ${pct}% (${presetCfg.fps} FPS)`);

        if (elapsed >= totalMs) {
          resolve();
          return;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });

    synthPlayer?.stop();
    voiceStop?.();
    if (recorder.state !== 'inactive') recorder.stop();
    videoStream.getTracks().forEach((tr) => tr.stop());
    const blob = await donePromise;
    await audioCtx?.close().catch(() => {});

    setRendering(false);
    if (cancelRef.current) {
      setRenderLabel('');
      toast.show('Export cancelled.', 'info');
      return;
    }

    setVideoUrl(URL.createObjectURL(blob));
    setVideoSizeBytes(blob.size);
    setVideoDurationSec(exportTotalSec);
    setVideoHasAudio(audioIncluded);
    setRenderPct(100);
    setRenderLabel('Complete');
    toast.show(`Animated video rendered (${(blob.size / (1024 * 1024)).toFixed(2)} MB .webm)!`, 'success');
  };

  const handleSaveProject = async () => {
    setSavingProj(true);
    try {
      await apiRequest('/api/text-to-video/save-project', {
        method: 'POST',
        body: JSON.stringify({
          title: projectTitle.trim() || 'Directed Video Project',
          aspect_ratio: aspectRatio,
          theme: `${renderStyle === 'motion' ? 'motion_scenes' : themeKey}|${videoLanguage}`,
          scenes: scenes.map((s) => ({
            title: `${s.heading} [${s.world}]`,
            narration_text: s.body,
            duration_sec: s.durationSec,
          })),
        }),
      });
      toast.show('Saved to My Projects.', 'success');
    } catch (err: any) {
      toast.show(err?.message || 'Could not save project.', 'error');
    } finally {
      setSavingProj(false);
    }
  };

  const toggleReadAloud = () => {
    if (!window.speechSynthesis) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const u = new SpeechSynthesisUtterance(scenes.map((s) => s.body).join(' '));
    const langMeta = VIDEO_LANGUAGES.find((l) => l.code === videoLanguage) || VIDEO_LANGUAGES[0];
    u.lang = langMeta.locale;
    const voices = window.speechSynthesis.getVoices();
    const matched = voices.find((v) => v.lang.toLowerCase().startsWith(langMeta.locale.slice(0, 2).toLowerCase()));
    if (matched) u.voice = matched;
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(u);
  };

  return (
    <div className="space-y-6">
      <WorkflowChain activeStep="video" activeScriptId={incomingScriptId} />
      {chainedScriptTitle && (
        <div className="rounded-card border border-success/30 bg-success-soft/60 px-4 py-2.5 text-xs text-ink flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong>Chain active:</strong> Continuing from script <span className="font-semibold">“{chainedScriptTitle}”</span> — scenes auto-directed from your script text.
          </span>
          <Link to="/app/scripts" className="text-primary font-medium hover:underline">Back to Scripts</Link>
        </div>
      )}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <Badge tone="success">Animated motion scenes (.webm)</Badge>
            <Badge tone="secondary">
              {directorMode === 'ai_claude' ? 'Claude AI Director' : 'Semantic Scene Director'}
            </Badge>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Text to Animated Video</h1>
          <p className="text-sm text-ink-secondary mt-1">
            Understands what your text is about and directs real animated scenes with camera motion, minimal captions, and embedded audio — not static PPT slides.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={toggleReadAloud}>
          {speaking ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          {speaking ? 'Stop read-aloud' : 'Read script aloud'}
        </Button>
      </div>

      {/* Mode Switch + Honesty Note */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-card border border-line bg-canvas px-4 py-3 text-xs">
        <div className="text-ink-secondary max-w-3xl leading-relaxed">
          <strong className="text-ink">Honest capability note:</strong> {photorealNote}
        </div>
        <div className="flex items-center gap-1 rounded-[10px] border border-line bg-surface p-1 shrink-0">
          <button
            type="button"
            onClick={() => setRenderStyle('motion')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[7px] text-xs font-medium transition-colors ${
              renderStyle === 'motion' ? 'bg-primary text-white' : 'text-ink-secondary hover:text-ink'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" /> Motion Scenes
          </button>
          <button
            type="button"
            onClick={() => setRenderStyle('editorial')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[7px] text-xs font-medium transition-colors ${
              renderStyle === 'editorial' ? 'bg-primary text-white' : 'text-ink-secondary hover:text-ink'
            }`}
          >
            <Layers className="h-3.5 w-3.5" /> Editorial Cards
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left Column */}
        <div className="lg:col-span-7 space-y-5">
          {/* 1. Text Input & Understand Button */}
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-ink">1. Upload or paste your story / script</h2>
              <div className="flex flex-wrap gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-control border border-line bg-surface hover:bg-canvas text-xs font-medium text-ink cursor-pointer">
                  <Upload className="h-3.5 w-3.5 text-primary" /> Upload .txt / .md
                  <input type="file" accept=".txt,.md" className="hidden" onChange={handleUploadTextFile} />
                </label>
                {savedScripts.length > 0 && (
                  <select
                    aria-label="Import saved script"
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) handleImportScript(e.target.value);
                      e.target.value = '';
                    }}
                    className="rounded-control border border-line bg-surface px-2.5 py-1.5 text-xs text-ink"
                  >
                    <option value="">Import saved script…</option>
                    {savedScripts.map((s) => (
                      <option key={s.id} value={s.id}>{s.title}</option>
                    ))}
                  </select>
                )}
              </div>
            </div>
            <div className="grid sm:grid-cols-12 gap-3">
              <div className="sm:col-span-7">
                <Input label="Video title" value={projectTitle} onChange={(e) => setProjectTitle(e.target.value)} />
              </div>
              <div className="sm:col-span-5">
                <Select
                  label="Video generation language"
                  value={videoLanguage}
                  onChange={(e) => setVideoLanguage(e.target.value)}
                >
                  {VIDEO_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>{l.label}</option>
                  ))}
                </Select>
              </div>
            </div>
            <Textarea
              label="Your text (blank line = new scene)"
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              className="min-h-[140px]"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-ink-muted max-w-md">{directorSummary}</p>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" loading={directing} onClick={() => handleUnderstandAndDirect()}>
                  <Wand2 className="h-4 w-4" /> Direct scenes only
                </Button>
                <Button loading={directing || rendering} onClick={handleDirectExpress}>
                  <Film className="h-4 w-4" /> Direct Express: Text → Video (Fast)
                </Button>
              </div>
            </div>
          </Card>

          {/* 2. Audio (Voice or Song) */}
          <Card className="space-y-4">
            <h2 className="text-base font-semibold text-ink">2. Relatable audio (voice or song)</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { id: 'synth_music', label: 'Mood Music', icon: Music },
                { id: 'record_voice', label: 'Record Voice', icon: Mic },
                { id: 'upload_audio', label: 'Upload Audio', icon: FileAudio },
                { id: 'silent', label: 'Silent', icon: VolumeX },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    stopMusicPreview();
                    setAudioMode(m.id as AudioSourceMode);
                  }}
                  className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-control border text-xs font-medium transition-colors ${
                    audioMode === m.id
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface border-line text-ink-secondary hover:text-ink'
                  }`}
                >
                  <m.icon className="h-3.5 w-3.5" /> {m.label}
                </button>
              ))}
            </div>

            {audioMode === 'synth_music' && (
              <div className="space-y-2.5 rounded-control border border-line bg-canvas/50 p-3.5">
                <div className="flex flex-wrap items-end gap-3">
                  <div className="flex-1 min-w-[200px]">
                    <Select label="Auto-matched royalty-free mood" value={musicMood} onChange={(e) => { stopMusicPreview(); setMusicMood(e.target.value as MusicMood); }}>
                      {MUSIC_MOODS.map((m) => (
                        <option key={m.id} value={m.id}>{m.label}</option>
                      ))}
                    </Select>
                  </div>
                  <Button type="button" size="sm" variant="outline" onClick={toggleMusicPreview}>
                    {previewingMusic ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    {previewingMusic ? 'Stop' : 'Preview'}
                  </Button>
                </div>
                <label className="flex items-center gap-3 text-xs text-ink">
                  <span className="shrink-0">Volume: {Math.round(musicVolume * 100)}%</span>
                  <input type="range" min={0} max={1} step={0.05} value={musicVolume} onChange={(e) => setMusicVolume(Number(e.target.value))} className="flex-1 accent-primary" />
                </label>
              </div>
            )}

            {audioMode === 'record_voice' && (
              <div className="space-y-3 rounded-control border border-line bg-canvas/50 p-3.5">
                <label className="flex items-start gap-2 text-xs text-ink cursor-pointer">
                  <input type="checkbox" checked={micConsent} onChange={(e) => setMicConsent(e.target.checked)} className="mt-0.5 rounded border-line text-primary" />
                  <span>I consent to recording my voice for this video (SRD FR-VOI-5).</span>
                </label>
                <div className="flex flex-wrap items-center gap-2.5">
                  <Button type="button" size="sm" variant={isRecordingVoice ? 'danger' : 'primary'} onClick={toggleVoiceRecording}>
                    {isRecordingVoice ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                    {isRecordingVoice ? 'Stop recording' : voiceBlob ? 'Re-record' : 'Start recording'}
                  </Button>
                  {voiceBlob && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        handleSaveCurrentVoiceToLibrary('recorded', voiceBlob, `${projectTitle || 'My'} Voice`)
                      }
                    >
                      Save to Voice Library
                    </Button>
                  )}
                  {isRecordingVoice && <Badge tone="error">Recording…</Badge>}
                </div>
                {voiceUrl && <audio src={voiceUrl} controls className="w-full h-9" />}
                <VoiceLibraryAdjuster
                  voices={savedVoices}
                  selectedVoiceId={selectedVoiceId}
                  onSelectVoice={setSelectedVoiceId}
                  onDeleteVoice={handleDeleteSavedVoice}
                  adjust={voiceAdjust}
                  onChangeAdjust={setVoiceAdjust}
                  videoDurationSec={totalSec}
                />
                {renderStyle === 'motion' && (
              <div className="rounded-control border border-line bg-canvas/60 p-3 space-y-2.5 text-xs">
                <Select
                  label="Raw emotion & feeling enhancer"
                  value={globalEmotion}
                  onChange={(e) => setGlobalEmotion(e.target.value as EmotionFeeling)}
                >
                  {EMOTION_FEELINGS.map((em) => (
                    <option key={em.id} value={em.id}>{em.label}</option>
                  ))}
                </Select>
                <p className="text-[11px] text-ink-muted">
                  {EMOTION_FEELINGS.find((em) => em.id === globalEmotion)?.description}
                </p>
                <label className="block space-y-1">
                  <span className="text-ink-secondary">Emotion intensity: {Math.round(emotionIntensity * 100)}%</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={emotionIntensity}
                    onChange={(e) => setEmotionIntensity(Number(e.target.value))}
                    className="w-full accent-primary"
                  />
                </label>
                <label className="flex items-center gap-2 text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showTextOverlay}
                    onChange={(e) => setShowTextOverlay(e.target.checked)}
                    className="rounded border-line text-primary"
                  />
                  <span>Show text caption overlay (leave OFF for pure visual video)</span>
                </label>
              </div>
            )}

            <label className="flex items-center gap-2 text-xs text-ink cursor-pointer">
                  <input type="checkbox" checked={mixMusicWithVoice} onChange={(e) => setMixMusicWithVoice(e.target.checked)} className="rounded border-line text-primary" />
                  Mix subtle mood music under my voice ({MUSIC_MOODS.find((m) => m.id === musicMood)?.label})
                </label>
              </div>
            )}

            {audioMode === 'upload_audio' && (
              <div className="space-y-3 rounded-control border border-line bg-canvas/50 p-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-control border border-line bg-surface hover:bg-canvas text-xs font-medium text-ink cursor-pointer">
                    <FileAudio className="h-4 w-4 text-primary" />
                    {audioFile ? audioFile.name : 'Choose song/voiceover (.mp3, .wav, .m4a, .ogg)'}
                    <input type="file" accept=".mp3,.wav,.m4a,.ogg,.webm" className="hidden" onChange={handleUploadAudioFile} />
                  </label>
                  {audioFile && audioLicenseConfirmed && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        handleSaveCurrentVoiceToLibrary('uploaded', audioFile, audioFile.name.replace(/\.[^.]+$/, ''))
                      }
                    >
                      Save to Voice Library
                    </Button>
                  )}
                </div>
                {uploadedAudioUrl && <audio src={uploadedAudioUrl} controls className="w-full h-9" />}
                <label className="flex items-start gap-2 text-xs text-ink cursor-pointer">
                  <input type="checkbox" checked={audioLicenseConfirmed} onChange={(e) => setAudioLicenseConfirmed(e.target.checked)} className="mt-0.5 rounded border-line text-primary" />
                  <span>I own this audio or hold a license permitting export (SRD FR-VID-12).</span>
                </label>
                {audioFile && (
                  <p className="text-[11px] text-ink-muted">
                    Speed ({voiceAdjust.autoFitToVideo ? 'Auto-fit' : `${voiceAdjust.speed}×`}), pitch, volume & start offset apply automatically on export. Confirm license to save it for reuse on every video.
                  </p>
                )}
              </div>
            )}

            {/* Smart Song Suggestions matched to the video's visual theme */}
            <SongSuggestionsPanel
              suggestions={songSuggestions}
              activeMood={musicMood}
              onSelectMood={(mood) => {
                stopMusicPreview();
                setMusicMood(mood);
                if (audioMode === 'silent') setAudioMode('synth_music');
                else if (audioMode === 'record_voice') setMixMusicWithVoice(true);
                toast.show(`Applied suggested "${MUSIC_MOODS.find((m) => m.id === mood)?.label}" track.`, 'success');
              }}
            />
          </Card>

          {/* 3. Directed Visual Storyboard */}
          <Card className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-ink">3. Directed visual scenes ({scenes.length})</h2>
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  setScenes((prev) => [
                    ...prev,
                    {
                      id: `sc-${Date.now()}`,
                      heading: `Scene ${prev.length + 1}`,
                      body: 'Describe the next beat here.',
                      shortCaption: 'Next moment in your story.',
                      durationSec: 5,
                      world: MOTION_WORLDS[prev.length % MOTION_WORLDS.length].id,
                      cameraMotion: 'zoom_in',
                      layout: 'statement',
                    },
                  ])
                }
              >
                <Plus className="h-3.5 w-3.5" /> Add scene
              </Button>
            </div>
            <div className="space-y-2.5 max-h-[500px] overflow-y-auto pr-1">
              {scenes.map((sc, idx) => {
                const isActive = idx === safeIdx;
                return (
                  <div
                    key={sc.id}
                    onClick={() => setPreviewIdx(idx)}
                    className={`rounded-control border p-3.5 space-y-2.5 cursor-pointer transition-colors ${
                      isActive ? 'border-primary bg-primary-soft/25' : 'border-line bg-canvas/50'
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-primary">#{idx + 1}</span>
                      <input
                        value={sc.heading}
                        onChange={(e) => setScenes((p) => p.map((x) => (x.id === sc.id ? { ...x, heading: e.target.value } : x)))}
                        aria-label={`Scene ${idx + 1} heading`}
                        className="flex-1 min-w-[100px] rounded-[8px] border border-line bg-surface px-2 py-1 text-xs font-semibold text-ink"
                      />
                      {renderStyle === 'motion' ? (
                        <>
                          <select
                            value={sc.world}
                            onChange={(e) => setScenes((p) => p.map((x) => (x.id === sc.id ? { ...x, world: e.target.value as MotionWorld } : x)))}
                            aria-label={`Scene ${idx + 1} visual world`}
                            className="rounded-[8px] border border-line bg-surface px-2 py-1 text-xs text-ink"
                          >
                            {MOTION_WORLDS.map((w) => (
                              <option key={w.id} value={w.id}>{w.label}</option>
                            ))}
                          </select>
                          <select
                            value={sc.cameraMotion}
                            onChange={(e) => setScenes((p) => p.map((x) => (x.id === sc.id ? { ...x, cameraMotion: e.target.value as CameraMotion } : x)))}
                            aria-label={`Scene ${idx + 1} camera motion`}
                            className="rounded-[8px] border border-line bg-surface px-2 py-1 text-xs text-ink"
                          >
                            <option value="zoom_in">Zoom in</option>
                            <option value="zoom_out">Zoom out</option>
                            <option value="pan_right">Pan</option>
                            <option value="drift">Drift</option>
                          </select>
                        </>
                      ) : (
                        <select
                          value={sc.layout}
                          onChange={(e) => setScenes((p) => p.map((x) => (x.id === sc.id ? { ...x, layout: e.target.value as ExplainLayout } : x)))}
                          aria-label={`Scene ${idx + 1} layout`}
                          className="rounded-[8px] border border-line bg-surface px-2 py-1 text-xs text-ink"
                        >
                          {EXPLAIN_LAYOUTS.map((l) => (
                            <option key={l.id} value={l.id}>{l.label}</option>
                          ))}
                        </select>
                      )}
                      <input
                        type="number"
                        min={3}
                        max={12}
                        value={sc.durationSec}
                        onChange={(e) =>
                          setScenes((p) => p.map((x) => (x.id === sc.id ? { ...x, durationSec: Math.max(3, Math.min(12, Number(e.target.value) || 5)) } : x)))
                        }
                        className="w-12 rounded-[8px] border border-line bg-surface px-1 py-1 text-xs text-center text-ink"
                      />
                      <span className="text-[11px] text-ink-muted">s</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setScenes((p) => p.filter((x) => x.id !== sc.id));
                        }}
                        disabled={scenes.length <= 1}
                        className="text-ink-muted hover:text-error disabled:opacity-30"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 rounded-[8px] border border-line bg-surface hover:border-primary hover:text-primary px-2.5 py-1.5 text-[11px] font-medium text-ink cursor-pointer">
                        <Upload className="h-3 w-3 text-primary" />
                        {sc.customMediaName ? `Replace clip (${sc.customMediaName})` : 'Add my own video / photo here'}
                        <input
                          type="file"
                          accept="video/*,image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleUploadSceneMedia(sc.id, f);
                            e.target.value = '';
                          }}
                        />
                      </label>
                      {sc.customMediaName && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleClearSceneMedia(sc.id);
                          }}
                          className="text-[11px] text-error hover:underline"
                        >
                          Remove clip (use visual world)
                        </button>
                      )}
                      <select
                        value={sc.emotion || globalEmotion}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) =>
                          setScenes((p) => p.map((x) => (x.id === sc.id ? { ...x, emotion: e.target.value as EmotionFeeling } : x)))
                        }
                        aria-label={`Scene ${idx + 1} emotion`}
                        className="ml-auto rounded-[8px] border border-line bg-surface px-2 py-1 text-[11px] text-ink"
                      >
                        {EMOTION_FEELINGS.map((em) => (
                          <option key={em.id} value={em.id}>Mood: {em.label}</option>
                        ))}
                      </select>
                    </div>

                    {showTextOverlay && (
                      <Input
                        label="Short on-screen caption (optional)"
                        value={sc.shortCaption}
                        onChange={(e) => setScenes((p) => p.map((x) => (x.id === sc.id ? { ...x, shortCaption: e.target.value } : x)))}
                      />
                    )}

                    {sc.visualReason && (
                      <p className="text-[11px] text-secondary font-medium">Why this visual: {sc.visualReason}</p>
                    )}

                    {sc.aiVideoPrompt && (
                      <div className="flex items-start justify-between gap-2 rounded-[8px] border border-line bg-surface px-2.5 py-2 text-[11px] text-ink-secondary">
                        <span className="leading-snug"><strong className="text-ink">External AI Video Prompt:</strong> {sc.aiVideoPrompt}</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigator.clipboard.writeText(sc.aiVideoPrompt || '');
                            setCopiedPromptId(sc.id);
                            setTimeout(() => setCopiedPromptId(null), 1600);
                            toast.show('AI video prompt copied.', 'success');
                          }}
                          className="text-primary shrink-0"
                          aria-label="Copy AI video prompt"
                        >
                          {copiedPromptId === sc.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>
        </div>

        {/* Right: Live Animated Canvas Preview & Export */}
        <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-20">
          <Card className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-ink">4. Live animated preview</h2>
              <Badge tone="neutral">{totalSec}s · 30 FPS</Badge>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Select label="Aspect ratio" value={aspectRatio} onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}>
                {Object.entries(DIMENSIONS).map(([key, dim]) => (
                  <option key={key} value={key}>{dim.label}</option>
                ))}
              </Select>
              {renderStyle === 'editorial' ? (
                <Select label="Card theme" value={themeKey} onChange={(e) => setThemeKey(e.target.value as ThemeKey)}>
                  {Object.entries(VIDEO_THEMES).map(([key, th]) => (
                    <option key={key} value={key}>{th.name}</option>
                  ))}
                </Select>
              ) : (
                <Input label="Channel handle" value={brandHandle} onChange={(e) => setBrandHandle(e.target.value)} />
              )}
            </div>
            {renderStyle === 'motion' && (
              <div className="rounded-control border border-line bg-canvas/60 p-3 space-y-2.5 text-xs">
                <Select
                  label="Raw emotion & feeling enhancer"
                  value={globalEmotion}
                  onChange={(e) => setGlobalEmotion(e.target.value as EmotionFeeling)}
                >
                  {EMOTION_FEELINGS.map((em) => (
                    <option key={em.id} value={em.id}>{em.label}</option>
                  ))}
                </Select>
                <p className="text-[11px] text-ink-muted">
                  {EMOTION_FEELINGS.find((em) => em.id === globalEmotion)?.description}
                </p>
                <label className="block space-y-1">
                  <span className="text-ink-secondary">Emotion intensity: {Math.round(emotionIntensity * 100)}%</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={emotionIntensity}
                    onChange={(e) => setEmotionIntensity(Number(e.target.value))}
                    className="w-full accent-primary"
                  />
                </label>
                <label className="flex items-center gap-2 text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showTextOverlay}
                    onChange={(e) => setShowTextOverlay(e.target.checked)}
                    className="rounded border-line text-primary"
                  />
                  <span>Show text caption overlay (leave OFF for pure visual video)</span>
                </label>
              </div>
            )}

            <label className="flex items-center gap-2 text-xs text-ink cursor-pointer">
              <input type="checkbox" checked={showProgress} onChange={(e) => setShowProgress(e.target.checked)} className="rounded border-line text-primary" />
              Show subtle progress bar
            </label>

            <div className="rounded-card border border-line bg-ink p-2.5 flex flex-col items-center">
              <canvas ref={canvasRef} className="max-h-[380px] w-auto max-w-full rounded-[10px]" />
              <p className="text-[11px] text-white/70 mt-2">
                {rendering
                  ? renderLabel
                  : `Scene ${safeIdx + 1}/${scenes.length} · ${renderStyle === 'motion' ? MOTION_WORLDS.find((w) => w.id === scenes[safeIdx]?.world)?.label : 'Editorial Card'} (live motion)`}
              </p>
            </div>

            {rendering && <ProgressBar value={renderPct} />}

            <div className="space-y-1.5">
              <Select
                label="Export speed preset"
                value={speedPreset}
                onChange={(e) => setSpeedPreset(e.target.value as SpeedPreset)}
              >
                {Object.entries(SPEED_PRESETS).map(([k, cfg]) => (
                  <option key={k} value={k}>{cfg.label}</option>
                ))}
              </Select>
              <p className="text-[11px] text-ink-muted">{SPEED_PRESETS[speedPreset].hint}</p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="flex-1"
                onClick={() => {
                  const next = !playingAll;
                  setPlayingAll(next);
                  if (next && !previewingMusic && audioMode === 'synth_music' && musicMood !== 'none') {
                    toggleMusicPreview();
                  } else if (!next && previewingMusic) {
                    stopMusicPreview();
                  }
                }}
              >
                {playingAll ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {playingAll ? 'Stop instant play' : 'Instant Play (0s wait)'}
              </Button>
            </div>

            <div className="flex flex-wrap gap-2">
              {!rendering ? (
                <Button className="flex-1" size="lg" onClick={() => handleRenderVideo()}>
                  <Film className="h-4 w-4" /> Export video ({totalSec}s)
                </Button>
              ) : (
                <Button className="flex-1" variant="danger" size="lg" onClick={() => { cancelRef.current = true; recorderRef.current?.stop(); }}>
                  <Square className="h-4 w-4" /> Cancel
                </Button>
              )}
              <Button variant="outline" size="lg" loading={savingProj} onClick={handleSaveProject}>
                <FolderPlus className="h-4 w-4" /> Save
              </Button>
            </div>
          </Card>

          {videoUrl && (
            <Card className="space-y-3 border-success/40">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-ink">Rendered Video Ready</span>
                <Badge tone="success">
                  {(videoSizeBytes / (1024 * 1024)).toFixed(2)} MB · {videoDurationSec}s {videoHasAudio ? '· Audio' : '· Silent'}
                </Badge>
              </div>
              <video src={videoUrl} controls playsInline className="w-full max-h-[360px] rounded-control border border-line bg-black" />
              <div className="flex gap-2">
                <Button
                  className="flex-1"
                  onClick={() => {
                    const a = document.createElement('a');
                    a.href = videoUrl;
                    a.download = `${(projectTitle || 'animated-video').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48)}.webm`;
                    a.click();
                  }}
                >
                  <Download className="h-4 w-4" /> Download .webm
                </Button>
                <Button variant="outline" onClick={() => setShareOpen(true)}>
                  <Share2 className="h-4 w-4" /> Share
                </Button>
                <Link to="/app/projects">
                  <Button variant="outline">Projects</Button>
                </Link>
              </div>
              <ShareSheet
                open={shareOpen}
                onClose={() => setShareOpen(false)}
                title={projectTitle || 'My Animated Short'}
                text={scenes[0]?.body || 'Created in CreatorPilot AI.'}
                hashtags={['#Shorts', '#CreatorPilot']}
                videoBlobUrl={videoUrl}
                fileName={`${(projectTitle || 'animated-video').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48)}.webm`}
              />
              <p className="text-[11px] text-ink-muted pt-1">
                Want a different vibe? Pick a suggested song under <strong>2. Relatable audio</strong> and re-export.
              </p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
