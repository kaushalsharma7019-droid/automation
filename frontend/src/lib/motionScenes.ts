/**
 * Real-time procedural motion-graphics scene engine (NOT PowerPoint slides!).
 * Renders 9 living, animated visual storytelling worlds with camera zoom/pan,
 * parallax particles, animated illustrations, ambient lighting, and crisp
 * cinema-style lower-third subtitle captions.
 */

export type MotionWorld =
  | 'space'
  | 'cooking'
  | 'coding'
  | 'growth'
  | 'learning'
  | 'health'
  | 'creator'
  | 'contrast'
  | 'journey';

export type CameraMotion = 'zoom_in' | 'zoom_out' | 'pan_right' | 'drift';

export const MOTION_WORLDS: Array<{ id: MotionWorld; label: string }> = [
  { id: 'space', label: 'Space & Rocket Launch' },
  { id: 'cooking', label: 'Kitchen & Simmering Steam' },
  { id: 'coding', label: 'Tech & Neural Network' },
  { id: 'growth', label: 'Growth Curve & Milestones' },
  { id: 'learning', label: 'Science Atom & Discovery' },
  { id: 'health', label: 'Calm Horizon & Waves' },
  { id: 'creator', label: 'Creator Camera & Audio' },
  { id: 'contrast', label: 'Myth → Clarity Shift' },
  { id: 'journey', label: 'Winding Roadmap & Horizon' },
];

export type EmotionFeeling =
  | 'raw'
  | 'hopeful'
  | 'warm'
  | 'dramatic'
  | 'calm'
  | 'joyful'
  | 'reflective';

export const EMOTION_FEELINGS: Array<{
  id: EmotionFeeling;
  label: string;
  filter: string;
  tint: string;
  leak: string;
  vignette: number;
  sway: number;
  description: string;
}> = [
  {
    id: 'raw',
    label: 'Raw & Authentic',
    filter: 'contrast(1.08) saturate(0.92) brightness(0.98)',
    tint: 'rgba(24, 24, 27, 0.08)',
    leak: 'rgba(255, 237, 213, 0.14)',
    vignette: 0.42,
    sway: 1.0,
    description: 'Subtle organic handheld sway, natural grain warmth, honest contrast.',
  },
  {
    id: 'hopeful',
    label: 'Hopeful & Uplifting',
    filter: 'brightness(1.08) saturate(1.18) contrast(1.04)',
    tint: 'rgba(254, 243, 199, 0.12)',
    leak: 'rgba(251, 191, 36, 0.24)',
    vignette: 0.24,
    sway: 0.55,
    description: 'Golden sunrise light leak and luminous airy warmth.',
  },
  {
    id: 'warm',
    label: 'Warm & Cozy',
    filter: 'sepia(0.22) saturate(1.2) brightness(1.03)',
    tint: 'rgba(251, 146, 60, 0.12)',
    leak: 'rgba(253, 186, 116, 0.25)',
    vignette: 0.36,
    sway: 0.4,
    description: 'Amber hearth glow and comforting soft contrast.',
  },
  {
    id: 'dramatic',
    label: 'Intense & Dramatic',
    filter: 'contrast(1.28) saturate(0.86) brightness(0.92)',
    tint: 'rgba(15, 23, 42, 0.24)',
    leak: 'rgba(244, 63, 94, 0.18)',
    vignette: 0.62,
    sway: 1.25,
    description: 'Deep cinema contrast, stronger vignette, subtle tension pulse.',
  },
  {
    id: 'calm',
    label: 'Calm & Peaceful',
    filter: 'saturate(0.94) brightness(1.02) contrast(0.96)',
    tint: 'rgba(45, 212, 191, 0.08)',
    leak: 'rgba(153, 246, 228, 0.18)',
    vignette: 0.26,
    sway: 0.25,
    description: 'Gentle cool haze and slow breathing rhythm.',
  },
  {
    id: 'joyful',
    label: 'Joyful & Energetic',
    filter: 'saturate(1.3) brightness(1.08) contrast(1.08)',
    tint: 'rgba(250, 204, 21, 0.08)',
    leak: 'rgba(56, 189, 248, 0.22)',
    vignette: 0.18,
    sway: 0.85,
    description: 'Vibrant pop colors, lively bokeh float, uplifting glow.',
  },
  {
    id: 'reflective',
    label: 'Reflective & Nostalgic',
    filter: 'sepia(0.32) contrast(1.05) brightness(0.95) saturate(0.85)',
    tint: 'rgba(99, 102, 241, 0.14)',
    leak: 'rgba(196, 181, 253, 0.2)',
    vignette: 0.52,
    sway: 0.6,
    description: 'Soft faded film nostalgia with drifting memory dust motes.',
  },
];

export interface DirectedSceneRender {
  heading: string;
  shortCaption: string;
  world: MotionWorld;
  cameraMotion: CameraMotion;
  emotion?: EmotionFeeling;
  emotionIntensity?: number; // 0..1
  showTextOverlay?: boolean; // false = pure visual storytelling, zero text slapped on video!
  customMediaEl?: HTMLImageElement | HTMLVideoElement | null;
  fastMode?: boolean; // true = skips heavy radial/bokeh passes for faster low-latency export
}

export function drawEmotionAtmosphere(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  emotion: EmotionFeeling,
  intensity: number,
) {
  const cfg = EMOTION_FEELINGS.find((e) => e.id === emotion) || EMOTION_FEELINGS[0];
  const amt = Math.max(0, Math.min(1, intensity));
  if (amt <= 0.01) return;

  // Color wash tint
  ctx.save();
  ctx.globalAlpha = amt;
  ctx.fillStyle = cfg.tint;
  ctx.fillRect(0, 0, w, h);

  // Moving warm/cool light leak from corner
  const lx = w * (0.2 + 0.6 * Math.sin(t * Math.PI));
  const ly = h * (0.18 + 0.1 * Math.cos(t * Math.PI * 2));
  const leak = ctx.createRadialGradient(lx, ly, 10, lx, ly, Math.min(w, h) * 0.62);
  leak.addColorStop(0, cfg.leak);
  leak.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = leak;
  ctx.fillRect(0, 0, w, h);

  // Floating subtle bokeh / dust motes for living human feeling
  const moteCount = emotion === 'calm' || emotion === 'reflective' ? 22 : 16;
  for (let i = 0; i < moteCount; i++) {
    const mx = (seeded(i * 3 + 7) * w + Math.sin(t * 3 + i) * 28 + w) % w;
    const my = (seeded(i * 5 + 19) * h - t * (32 + seeded(i) * 44) + h * 2) % h;
    const mr = 2 + seeded(i + 88) * 6;
    const ma = (0.08 + 0.18 * Math.abs(Math.sin(t * 5 + i))) * amt;
    ctx.fillStyle = `rgba(255, 250, 240, ${ma})`;
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Organic breathing cinema vignette
  const breathe = 0.92 + 0.08 * Math.sin(t * Math.PI * 2);
  const vig = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.max(w, h) * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, `rgba(2, 6, 23, ${cfg.vignette * amt * breathe})`);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

// Deterministic pseudo-random helper so particles don't jitter
function seeded(i: number) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function drawCaptionBar(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  caption: string,
  progress: number,
  accent: string,
  lightText: boolean,
  audioBars: boolean,
  globalProgress: number,
  brandHandle: string,
  showProgress: boolean,
) {
  // Subtle cinematic bottom vignette for guaranteed subtitle legibility
  const vig = ctx.createLinearGradient(0, h * 0.65, 0, h);
  vig.addColorStop(0, 'rgba(2, 6, 23, 0)');
  vig.addColorStop(1, 'rgba(2, 6, 23, 0.72)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, h * 0.65, w, h * 0.35);

  const enter = Math.min(1, progress / 0.16);
  const eased = 1 - Math.pow(1 - enter, 3);
  const exit = progress > 0.9 ? Math.max(0, (1 - progress) / 0.1) : 1;
  const alpha = Math.min(eased, exit);

  const padX = Math.round(w * 0.08);
  const maxW = w - padX * 2;
  const fontSize = Math.round(Math.min(w, h) * 0.044);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `700 ${fontSize}px Inter, Manrope, "Noto Sans Devanagari", "Nirmala UI", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';

  // Word wrap concise caption into max 2 lines
  const words = caption.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const word of words) {
    const test = cur ? `${cur} ${word}` : word;
    if (ctx.measureText(test).width > maxW && cur) {
      lines.push(cur);
      cur = word;
      if (lines.length >= 2) break;
    } else cur = test;
  }
  if (cur && lines.length < 2) lines.push(cur);

  const lineH = fontSize * 1.24;
  const baseY = h - Math.round(h * 0.095) + (1 - eased) * 16;

  // Soft translucent subtitle pill behind caption
  if (lines.length > 0) {
    const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
    const pillW = Math.min(maxW + 24, widest + 48);
    const pillH = lines.length * lineH + 22;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.58)';
    ctx.beginPath();
    ctx.roundRect(w / 2 - pillW / 2, baseY - pillH + 10, pillW, pillH, 16);
    ctx.fill();

    ctx.fillStyle = lightText ? '#F8FAFC' : '#FFFFFF';
    lines.forEach((ln, idx) => {
      ctx.fillText(ln, w / 2, baseY - (lines.length - 1 - idx) * lineH);
    });
  }
  ctx.restore();

  // Brand handle + equalizer bars
  const footY = h - Math.round(h * 0.046);
  if (brandHandle.trim()) {
    ctx.save();
    ctx.font = `500 ${Math.round(Math.min(w, h) * 0.023)}px Inter, system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(brandHandle.trim(), padX, footY);
    ctx.restore();
  }
  if (audioBars) {
    const startX = w - padX - 5 * 9;
    ctx.fillStyle = accent;
    for (let i = 0; i < 5; i++) {
      const bh = 5 + Math.abs(Math.sin(globalProgress * 44 + i * 1.25)) * 16;
      ctx.beginPath();
      ctx.roundRect(startX + i * 9, footY - bh, 4, bh, 2);
      ctx.fill();
    }
  }
  if (showProgress) {
    const barY = h - 10;
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(0, barY, w, 10);
    ctx.fillStyle = accent;
    ctx.fillRect(0, barY, w * globalProgress, 10);
  }
}

export function drawMotionSceneFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  scene: DirectedSceneRender,
  t: number, // 0..1 local progress
  globalProgress: number,
  brandHandle: string,
  showProgress: boolean,
  audioBars: boolean,
) {
  const cx = w / 2;
  const cy = h * 0.45;
  const unit = Math.min(w, h);

  const emotion: EmotionFeeling = scene.emotion || 'raw';
  const emotionIntensity = scene.emotionIntensity ?? 0.65;
  const eCfg = EMOTION_FEELINGS.find((e) => e.id === emotion) || EMOTION_FEELINGS[0];

  // Organic subtle handheld camera sway scaled by emotion (reduced in fastMode)
  const swayScale = scene.fastMode ? 0 : 1;
  const swayX = Math.sin(t * Math.PI * 4) * w * 0.005 * eCfg.sway * emotionIntensity * swayScale;
  const swayY = Math.cos(t * Math.PI * 3) * h * 0.004 * eCfg.sway * emotionIntensity * swayScale;

  // Smooth camera transform (zoom / pan / drift + organic emotion sway)
  ctx.save();
  if (scene.customMediaEl && !scene.fastMode) {
    ctx.filter = emotionIntensity > 0.05 ? eCfg.filter : 'none';
  }
  let scale = 1;
  let tx = swayX;
  let ty = swayY;
  if (scene.cameraMotion === 'zoom_in') scale = 1 + t * 0.08;
  else if (scene.cameraMotion === 'zoom_out') scale = 1.09 - t * 0.08;
  else if (scene.cameraMotion === 'pan_right') tx += (t - 0.5) * -w * 0.05;
  else {
    tx += Math.sin(t * Math.PI * 2) * w * 0.015;
    ty += Math.cos(t * Math.PI * 2) * h * 0.012;
  }
  ctx.translate(cx + tx, cy + ty);
  ctx.scale(scale, scale);
  ctx.translate(-cx, -cy);

  let accent = '#6257E8';

  // If the creator uploaded their own video or photo for this scene, render IT cleanly!
  if (scene.customMediaEl) {
    ctx.fillStyle = '#090D16';
    ctx.fillRect(-60, -60, w + 120, h + 120);
    const el = scene.customMediaEl;
    const srcW = el instanceof HTMLImageElement ? el.naturalWidth || w : el.videoWidth || w;
    const srcH = el instanceof HTMLImageElement ? el.naturalHeight || h : el.videoHeight || h;
    const cover = Math.max(w / srcW, h / srcH);
    const dw = srcW * cover;
    const dh = srcH * cover;
    ctx.drawImage(el, (w - dw) / 2, (h - dh) / 2, dw, dh);
    accent = '#16B8A6';
  } else if (scene.world === 'space') {
    accent = '#38BDF8';
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#050816');
    bg.addColorStop(0.65, '#0F1B3D');
    bg.addColorStop(1, '#1E1B4B');
    ctx.fillStyle = bg;
    ctx.fillRect(-60, -60, w + 120, h + 120);

    // Twinkling starfield
    for (let i = 0; i < 65; i++) {
      const sx = seeded(i) * w;
      const sy = seeded(i + 100) * h;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 6 + i));
      ctx.fillStyle = `rgba(248, 250, 252, ${tw})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 1 + seeded(i + 200) * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ringed planet
    const px = cx + unit * 0.22;
    const py = cy - unit * 0.12;
    const pr = unit * 0.14;
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.ellipse(px, py, pr * 1.9, pr * 0.42, -0.32, 0, Math.PI * 2);
    ctx.stroke();
    const pg = ctx.createRadialGradient(px - pr * 0.3, py - pr * 0.3, pr * 0.1, px, py, pr);
    pg.addColorStop(0, '#818CF8');
    pg.addColorStop(1, '#1E1B4B');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Launching rocket following curved orbit
    const rx = w * 0.18 + t * w * 0.52;
    const ry = h * 0.68 - Math.pow(t, 0.85) * h * 0.48;
    // Glowing trajectory arc
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.setLineDash([10, 12]);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w * 0.14, h * 0.72);
    ctx.quadraticCurveTo(w * 0.35, h * 0.45, rx, ry);
    ctx.stroke();
    ctx.setLineDash([]);

    // Rocket exhaust particles
    for (let i = 0; i < 12; i++) {
      const f = i / 12;
      ctx.fillStyle = `rgba(251, 146, 60, ${(1 - f) * 0.7})`;
      ctx.beginPath();
      ctx.arc(rx - f * 48 + Math.sin(t * 25 + i) * 5, ry + f * 48, (1 - f) * 14, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(-0.78);
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.quadraticCurveTo(18, 0, 14, 26);
    ctx.lineTo(-14, 26);
    ctx.quadraticCurveTo(-18, 0, 0, -34);
    ctx.fill();
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(0, -4, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (scene.world === 'cooking') {
    accent = '#F59E0B';
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#2C1810');
    bg.addColorStop(0.6, '#5A2A18');
    bg.addColorStop(1, '#1F130E');
    ctx.fillStyle = bg;
    ctx.fillRect(-60, -60, w + 120, h + 120);

    // Warm stove glow
    const glow = ctx.createRadialGradient(cx, cy + unit * 0.16, 10, cx, cy + unit * 0.16, unit * 0.42);
    glow.addColorStop(0, 'rgba(251, 146, 60, 0.5)');
    glow.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Simmering pot
    const potW = unit * 0.48;
    const potH = unit * 0.24;
    const potX = cx - potW / 2;
    const potY = cy + unit * 0.02;
    // Animated flame tongues
    for (let i = 0; i < 7; i++) {
      const fx = potX + 34 + i * ((potW - 68) / 6);
      const fh = 18 + Math.sin(t * 28 + i * 1.4) * 10;
      ctx.fillStyle = i % 2 === 0 ? '#F97316' : '#FACC15';
      ctx.beginPath();
      ctx.ellipse(fx, potY + potH + 14, 14, fh, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(potX, potY, potW, potH, [10, 10, 44, 44]);
    ctx.fill();
    ctx.fillStyle = '#FDBA74';
    ctx.fillRect(potX + 18, potY + 12, potW - 36, 10);

    // Rising wavy steam curls
    for (let i = 0; i < 5; i++) {
      const sx = cx + (i - 2) * (unit * 0.085);
      const rise = ((t * 1.4 + i * 0.23) % 1);
      ctx.strokeStyle = `rgba(255, 247, 237, ${(1 - rise) * 0.65})`;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let s = 0; s <= 12; s++) {
        const yy = potY - 12 - rise * unit * 0.28 - s * 10;
        const xx = sx + Math.sin(s * 0.6 + t * 12 + i) * 14;
        if (s === 0) ctx.moveTo(xx, yy);
        else ctx.lineTo(xx, yy);
      }
      ctx.stroke();
    }
  } else if (scene.world === 'coding') {
    accent = '#16B8A6';
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#07131E');
    bg.addColorStop(1, '#0F172A');
    ctx.fillStyle = bg;
    ctx.fillRect(-60, -60, w + 120, h + 120);

    // Neural network / data nodes
    const nodes = Array.from({ length: 18 }, (_, i) => ({
      x: w * 0.12 + seeded(i) * w * 0.76 + Math.sin(t * 5 + i) * 14,
      y: h * 0.16 + seeded(i + 50) * h * 0.56 + Math.cos(t * 4 + i) * 12,
    }));
    nodes.forEach((a, i) => {
      nodes.slice(i + 1).forEach((b) => {
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < unit * 0.34) {
          ctx.strokeStyle = `rgba(22, 184, 166, ${(1 - d / (unit * 0.34)) * 0.5})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      });
    });
    nodes.forEach((n, i) => {
      const pulse = 5 + Math.sin(t * 14 + i) * 3;
      ctx.fillStyle = i % 3 === 0 ? '#818CF8' : '#16B8A6';
      ctx.beginPath();
      ctx.arc(n.x, n.y, pulse, 0, Math.PI * 2);
      ctx.fill();
    });

    // Floating glowing code terminal
    const tw = unit * 0.62;
    const th = unit * 0.34;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = 'rgba(98, 87, 232, 0.7)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(cx - tw / 2, cy - th / 2, tw, th, 18);
    ctx.fill();
    ctx.stroke();
    const lines = [0.72, 0.54, 0.84, 0.42, 0.66];
    lines.forEach((len, idx) => {
      const reveal = Math.min(1, Math.max(0, t * 4 - idx * 0.45));
      ctx.fillStyle = idx % 2 === 0 ? '#16B8A6' : '#818CF8';
      ctx.beginPath();
      ctx.roundRect(cx - tw / 2 + 28, cy - th / 2 + 34 + idx * 32, (tw - 56) * len * reveal, 11, 6);
      ctx.fill();
    });
  } else if (scene.world === 'growth') {
    accent = '#10B981';
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#052E2B');
    bg.addColorStop(1, '#0F172A');
    ctx.fillStyle = bg;
    ctx.fillRect(-60, -60, w + 120, h + 120);

    // Subtle horizontal grid
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 6; i++) {
      const gy = h * 0.18 + i * (h * 0.09);
      ctx.beginPath();
      ctx.moveTo(w * 0.1, gy);
      ctx.lineTo(w * 0.9, gy);
      ctx.stroke();
    }

    // Animated rising bars
    const bars = [0.24, 0.36, 0.48, 0.42, 0.64, 0.78, 0.92];
    const chartW = w * 0.74;
    const base = h * 0.63;
    const bw = (chartW / bars.length) * 0.62;
    const pts: Array<{ x: number; y: number }> = [];
    bars.forEach((v, i) => {
      const grow = Math.min(1, Math.max(0.05, t * 2.2 - i * 0.15));
      const bh = v * (h * 0.4) * grow;
      const bx = w * 0.13 + i * (chartW / bars.length);
      ctx.fillStyle = `rgba(16, 185, 129, ${0.28 + v * 0.5})`;
      ctx.beginPath();
      ctx.roundRect(bx, base - bh, bw, bh, [10, 10, 0, 0]);
      ctx.fill();
      pts.push({ x: bx + bw / 2, y: base - bh - 14 });
    });

    // Smooth glowing trend line
    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = 5;
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
    pts.forEach((p) => {
      ctx.fillStyle = '#ECFDF5';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (scene.world === 'learning') {
    accent = '#818CF8';
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#1E1B4B');
    bg.addColorStop(1, '#312E81');
    ctx.fillStyle = bg;
    ctx.fillRect(-60, -60, w + 120, h + 120);

    // Orbiting atom rings
    const r = unit * 0.24;
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((i * Math.PI) / 3 + t * 0.8);
      ctx.strokeStyle = 'rgba(165, 180, 252, 0.55)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, 0, r, r * 0.36, 0, 0, Math.PI * 2);
      ctx.stroke();
      const ang = t * 10 + i * 2.1;
      const ex = Math.cos(ang) * r;
      const ey = Math.sin(ang) * r * 0.36;
      ctx.fillStyle = i === 1 ? '#2DD4BF' : '#FDE68A';
      ctx.beginPath();
      ctx.arc(ex, ey, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Glowing nucleus
    const ng = ctx.createRadialGradient(cx, cy, 4, cx, cy, 42);
    ng.addColorStop(0, '#FDE68A');
    ng.addColorStop(1, '#6257E8');
    ctx.fillStyle = ng;
    ctx.beginPath();
    ctx.arc(cx, cy, 24 + Math.sin(t * 14) * 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (scene.world === 'health') {
    accent = '#2DD4BF';
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#064E3B');
    bg.addColorStop(0.55, '#0F766E');
    bg.addColorStop(1, '#0D2626');
    ctx.fillStyle = bg;
    ctx.fillRect(-60, -60, w + 120, h + 120);

    // Rising calm sun
    const sy = cy + unit * 0.08 - t * unit * 0.14;
    const sunG = ctx.createRadialGradient(cx, sy, 10, cx, sy, unit * 0.28);
    sunG.addColorStop(0, '#FEF3C7');
    sunG.addColorStop(0.5, 'rgba(253, 224, 71, 0.35)');
    sunG.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = sunG;
    ctx.beginPath();
    ctx.arc(cx, sy, unit * 0.28, 0, Math.PI * 2);
    ctx.fill();

    // Breathing concentric rings
    for (let i = 0; i < 4; i++) {
      const wave = ((t * 1.6 + i * 0.25) % 1);
      ctx.strokeStyle = `rgba(153, 246, 228, ${(1 - wave) * 0.55})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, unit * (0.08 + wave * 0.32), 0, Math.PI * 2);
      ctx.stroke();
    }

    // Gentle layered ocean waves
    for (let layer = 0; layer < 3; layer++) {
      ctx.fillStyle = `rgba(13, 148, 136, ${0.28 + layer * 0.18})`;
      ctx.beginPath();
      const baseY = h * 0.56 + layer * 34;
      ctx.moveTo(-40, h + 40);
      for (let x = -40; x <= w + 40; x += 24) {
        const y = baseY + Math.sin(x * 0.015 + t * 8 + layer * 2) * (14 - layer * 2);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w + 40, h + 40);
      ctx.closePath();
      ctx.fill();
    }
  } else if (scene.world === 'creator') {
    accent = '#F43F5E';
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#18181B');
    bg.addColorStop(1, '#312E81');
    ctx.fillStyle = bg;
    ctx.fillRect(-60, -60, w + 120, h + 120);

    // Camera viewfinder corner brackets
    const pad = unit * 0.12;
    const len = unit * 0.07;
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.55)';
    ctx.lineWidth = 4;
    [
      [pad, pad, 1, 1],
      [w - pad, pad, -1, 1],
      [pad, h * 0.72, 1, -1],
      [w - pad, h * 0.72, -1, -1],
    ].forEach(([x, y, dx, dy]) => {
      ctx.beginPath();
      ctx.moveTo(x + dx * len, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y + dy * len);
      ctx.stroke();
    });

    // Pulsing REC dot
    if (Math.sin(t * 14) > -0.3) {
      ctx.fillStyle = '#F43F5E';
      ctx.beginPath();
      ctx.arc(pad + 26, pad + 26, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 20px Inter, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('REC', pad + 44, pad + 27);

    // Studio audio waveform
    const bars = 26;
    const wfW = unit * 0.62;
    const bw = wfW / bars - 5;
    for (let i = 0; i < bars; i++) {
      const dist = Math.abs(i - bars / 2) / (bars / 2);
      const amp = (1 - dist * 0.75) * (0.25 + 0.75 * Math.abs(Math.sin(t * 18 + i * 0.6)));
      const bh = amp * unit * 0.24;
      ctx.fillStyle = i % 3 === 0 ? '#6257E8' : '#16B8A6';
      ctx.beginPath();
      ctx.roundRect(cx - wfW / 2 + i * (wfW / bars), cy - bh / 2, bw, bh, 999);
      ctx.fill();
    }
  } else if (scene.world === 'contrast') {
    accent = '#16B8A6';
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#3B0A16');
    bg.addColorStop(0.5, '#1E293B');
    bg.addColorStop(1, '#064E3B');
    ctx.fillStyle = bg;
    ctx.fillRect(-60, -60, w + 120, h + 120);

    // Sweeping divider transitioning from red myth chaos to teal clarity
    const sweep = Math.min(1, Math.max(0, t * 1.15));
    const divX = w * (0.72 - sweep * 0.42);
    ctx.fillStyle = 'rgba(220, 85, 85, 0.22)';
    ctx.fillRect(-60, -60, divX + 60, h + 120);
    ctx.fillStyle = 'rgba(22, 184, 166, 0.22)';
    ctx.fillRect(divX, -60, w - divX + 60, h + 120);

    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(divX, 0);
    ctx.lineTo(divX, h);
    ctx.stroke();

    // Left symbol ✕ fading, Right symbol ✓ scaling up
    ctx.font = `800 ${Math.round(unit * 0.16)}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = `rgba(248, 113, 113, ${1 - sweep * 0.6})`;
    ctx.fillText('✕', divX * 0.5, cy);
    ctx.fillStyle = `rgba(45, 212, 191, ${0.35 + sweep * 0.65})`;
    ctx.fillText('✓', divX + (w - divX) * 0.5, cy);
  } else {
    // 'journey' winding roadmap to sunrise horizon
    accent = '#F59E0B';
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#1E1B4B');
    bg.addColorStop(0.45, '#4C1D95');
    bg.addColorStop(0.68, '#F59E0B');
    bg.addColorStop(1, '#1E293B');
    ctx.fillStyle = bg;
    ctx.fillRect(-60, -60, w + 120, h + 120);

    // Horizon sun
    ctx.fillStyle = '#FEF3C7';
    ctx.beginPath();
    ctx.arc(cx, h * 0.48 - t * 28, unit * 0.13, 0, Math.PI * 2);
    ctx.fill();

    // Winding road
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 24;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.49);
    ctx.bezierCurveTo(w * 0.18, h * 0.58, w * 0.82, h * 0.68, w * 0.42, h * 0.92);
    ctx.stroke();

    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 5;
    ctx.setLineDash([14, 14]);
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.49);
    ctx.bezierCurveTo(w * 0.18, h * 0.58, w * 0.82, h * 0.68, w * 0.42, h * 0.92);
    ctx.stroke();
    ctx.setLineDash([]);

    // Moving traveler beacon climbing toward horizon
    const bt = 1 - t;
    const bx =
      Math.pow(1 - bt, 3) * w * 0.5 +
      3 * Math.pow(1 - bt, 2) * bt * w * 0.18 +
      3 * (1 - bt) * Math.pow(bt, 2) * w * 0.82 +
      Math.pow(bt, 3) * w * 0.42;
    const by =
      Math.pow(1 - bt, 3) * h * 0.49 +
      3 * Math.pow(1 - bt, 2) * bt * h * 0.58 +
      3 * (1 - bt) * Math.pow(bt, 2) * h * 0.68 +
      Math.pow(bt, 3) * h * 0.92;
    ctx.fillStyle = '#6257E8';
    ctx.beginPath();
    ctx.arc(bx, by, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(bx, by, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Apply Raw Emotion & Feeling atmosphere (lightweight tint only when fastMode is active)
  if (scene.fastMode) {
    const cfg = EMOTION_FEELINGS.find((e) => e.id === emotion) || EMOTION_FEELINGS[0];
    ctx.save();
    ctx.globalAlpha = emotionIntensity;
    ctx.fillStyle = cfg.tint;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  } else {
    drawEmotionAtmosphere(ctx, w, h, t, emotion, emotionIntensity);
  }

  // Only draw text overlay if explicitly requested (never dump text over bare ongoing video!)
  const shouldDrawCaption = scene.showTextOverlay === true && scene.shortCaption.trim().length > 0;
  if (shouldDrawCaption) {
    drawCaptionBar(
      ctx,
      w,
      h,
      scene.shortCaption,
      t,
      accent,
      true,
      audioBars,
      globalProgress,
      brandHandle,
      showProgress,
    );
  } else {
    // Still render ultra-subtle edge progress bar / audio pulse if enabled, zero text!
    const footY = h - Math.round(h * 0.046);
    if (audioBars) {
      const padX = Math.round(w * 0.08);
      const startX = w - padX - 5 * 9;
      ctx.fillStyle = accent;
      for (let i = 0; i < 5; i++) {
        const bh = 5 + Math.abs(Math.sin(globalProgress * 44 + i * 1.25)) * 16;
        ctx.beginPath();
        ctx.roundRect(startX + i * 9, footY - bh, 4, bh, 2);
        ctx.fill();
      }
    }
    if (showProgress) {
      const barY = h - 8;
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.fillRect(0, barY, w, 8);
      ctx.fillStyle = accent;
      ctx.fillRect(0, barY, w * globalProgress, 8);
    }
  }
}
