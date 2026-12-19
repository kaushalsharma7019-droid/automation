/**
 * Multi-layout HTML5 Canvas scene renderer for Text-to-Video.
 * Supports 7 distinct visual explanation styles so videos stay engaging and clear.
 */

export type ExplainLayout =
  | 'statement'
  | 'comparison'
  | 'steps'
  | 'quote'
  | 'stat'
  | 'analogy'
  | 'checklist';

export const EXPLAIN_LAYOUTS: Array<{ id: ExplainLayout; label: string; hint: string }> = [
  { id: 'statement', label: 'Headline Statement', hint: 'Bold focal message for hooks & closings' },
  { id: 'comparison', label: 'Myth vs Reality', hint: 'Split two-column contrast (split using "vs" or "|")' },
  { id: 'steps', label: 'Numbered Steps', hint: 'Animated 1 → 2 → 3 breakdown revealed across time' },
  { id: 'quote', label: 'Editorial Quote', hint: 'Oversized quotation mark & calm centered insight' },
  { id: 'stat', label: 'Spotlight / Stat', hint: 'Extracts a key number or short highlight word' },
  { id: 'analogy', label: 'Simple Analogy', hint: 'Idea ≈ everyday comparison side-by-side' },
  { id: 'checklist', label: 'Animated Checklist', hint: 'Tick-marked takeaways revealed progressively' },
];

export type ThemeKey = 'light' | 'dark' | 'editorial' | 'teal';

export const VIDEO_THEMES: Record<
  ThemeKey,
  { name: string; bg: string; bgAccent: string; card: string; text: string; muted: string; accent: string; accent2: string; danger: string }
> = {
  light: {
    name: 'CreatorPilot Light',
    bg: '#F8FAFC',
    bgAccent: '#EEF0FF',
    card: '#FFFFFF',
    text: '#172033',
    muted: '#687386',
    accent: '#6257E8',
    accent2: '#16B8A6',
    danger: '#DC5555',
  },
  dark: {
    name: 'Studio Dark',
    bg: '#0F172A',
    bgAccent: '#1E293B',
    card: '#1E293B',
    text: '#F8FAFC',
    muted: '#94A3B8',
    accent: '#16B8A6',
    accent2: '#818CF8',
    danger: '#F87171',
  },
  editorial: {
    name: 'Warm Editorial',
    bg: '#FFFDF7',
    bgAccent: '#F3F0E6',
    card: '#FFFFFF',
    text: '#172033',
    muted: '#6B7280',
    accent: '#6257E8',
    accent2: '#16A36A',
    danger: '#DC5555',
  },
  teal: {
    name: 'Teal Calm',
    bg: '#0B3B3A',
    bgAccent: '#115E59',
    card: '#134E4A',
    text: '#F0FDFA',
    muted: '#99F6E4',
    accent: '#2DD4BF',
    accent2: '#A78BFA',
    danger: '#FCA5A5',
  },
};

export interface RenderSceneInput {
  heading: string;
  body: string;
  layout: ExplainLayout;
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
      if (lines.length >= maxLines - 1) break;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, maxLines);
}

function splitPoints(text: string): string[] {
  const byLine = text.split(/\n+/).map((l) => l.replace(/^[-*•\d.)]+\s*/, '').trim()).filter(Boolean);
  if (byLine.length >= 2) return byLine.slice(0, 4);
  const bySent = text.split(/(?<=[.!?।;])\s+/).map((s) => s.trim()).filter(Boolean);
  if (bySent.length >= 2) return bySent.slice(0, 4);
  const byComma = text.split(/,\s+/).map((s) => s.trim()).filter(Boolean);
  if (byComma.length >= 2) return byComma.slice(0, 3);
  return [text.trim()];
}

function splitTwoHalves(text: string): [string, string] {
  const pipe = text.split('|');
  if (pipe.length >= 2) return [pipe[0].trim(), pipe.slice(1).join(' ').trim()];
  const vs = text.split(/\s+vs\.?\s+|\s+→\s+|\s+->\s+/i);
  if (vs.length >= 2) return [vs[0].trim(), vs.slice(1).join(' ').trim()];
  const sents = text.split(/(?<=[.!?।])\s+/).map((s) => s.trim()).filter(Boolean);
  if (sents.length >= 2) return [sents[0], sents.slice(1).join(' ')];
  return ['Common habit: over-complicating it', text.trim()];
}

function drawRoundedCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  stroke?: string,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

export function drawExplainerFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  scene: RenderSceneInput,
  sceneIdx: number,
  totalScenes: number,
  localProgress: number,
  globalProgress: number,
  themeKey: ThemeKey,
  brandHandle: string,
  showProgress: boolean,
  audioBarsActive: boolean,
) {
  const theme = VIDEO_THEMES[themeKey];
  const isVertical = h > w;

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, theme.bg);
  grad.addColorStop(1, theme.bgAccent);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle ambient circles
  ctx.save();
  ctx.globalAlpha = 0.08;
  ctx.fillStyle = sceneIdx % 2 === 0 ? theme.accent : theme.accent2;
  ctx.beginPath();
  ctx.arc(w * 0.88, h * 0.14, Math.min(w, h) * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(w * 0.1, h * 0.88, Math.min(w, h) * 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const padX = Math.round(w * 0.085);
  const maxW = w - padX * 2;
  const enterT = Math.min(1, localProgress / 0.18);
  const eased = 1 - Math.pow(1 - enterT, 3);
  const exitT = localProgress > 0.9 ? Math.max(0, (1 - localProgress) / 0.1) : 1;
  const alpha = Math.min(eased, exitT);
  const ySlide = (1 - eased) * 24;

  // Top Pill Badge
  ctx.save();
  const layoutLabel = EXPLAIN_LAYOUTS.find((l) => l.id === scene.layout)?.label || scene.layout;
  const chipLabel = `${sceneIdx + 1}/${totalScenes}  ·  ${scene.heading.toUpperCase()}`;
  const chipSize = Math.round(Math.min(w, h) * 0.025);
  ctx.font = `600 ${chipSize}px Inter, Manrope, "Noto Sans Devanagari", "Nirmala UI", system-ui, sans-serif`;
  const chipW = Math.min(maxW, ctx.measureText(chipLabel).width + 38);
  const chipH = chipSize + 22;
  const chipY = Math.round(h * 0.085);
  ctx.globalAlpha = alpha;
  drawRoundedCard(ctx, padX, chipY, chipW, chipH, 999, theme.card, theme.accent);
  ctx.fillStyle = theme.accent;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(chipLabel, padX + 19, chipY + chipH / 2 + 1, chipW - 36);

  // Subtle style tag right aligned
  if (!isVertical || w >= 680) {
    ctx.font = `500 ${Math.round(chipSize * 0.85)}px Inter, system-ui, sans-serif`;
    ctx.fillStyle = theme.muted;
    ctx.textAlign = 'right';
    ctx.fillText(layoutLabel, w - padX, chipY + chipH / 2 + 1);
  }
  ctx.restore();

  const contentTop = chipY + chipH + Math.round(h * 0.055);
  const contentBottom = h - Math.round(h * 0.13);
  const contentH = contentBottom - contentTop;
  const centerY = contentTop + contentH / 2;

  ctx.save();
  ctx.globalAlpha = alpha;

  if (scene.layout === 'comparison') {
    const [leftText, rightText] = splitTwoHalves(scene.body);
    const gap = Math.round(Math.min(w, h) * 0.03);
    const colW = isVertical ? maxW : (maxW - gap) / 2;
    const cardH = isVertical ? Math.min(contentH * 0.42, 320) : Math.min(contentH * 0.78, 360);
    const y1 = isVertical ? centerY - cardH - gap / 2 + ySlide : centerY - cardH / 2 + ySlide;
    const y2 = isVertical ? centerY + gap / 2 + ySlide : y1;
    const x2 = isVertical ? padX : padX + colW + gap;

    // Left: Myth / Before
    drawRoundedCard(ctx, padX, y1, colW, cardH, 22, theme.card, theme.danger);
    ctx.fillStyle = theme.danger;
    ctx.font = `700 ${Math.round(Math.min(w, h) * 0.026)}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('✗  COMMON MYTH / BEFORE', padX + 26, y1 + 26);
    ctx.fillStyle = theme.text;
    const fSize = Math.round(Math.min(w, h) * 0.036);
    ctx.font = `600 ${fSize}px Inter, system-ui, sans-serif`;
    wrapText(ctx, leftText, colW - 52, 5).forEach((ln, i) => {
      ctx.fillText(ln, padX + 26, y1 + 74 + i * (fSize * 1.32));
    });

    // Right: Reality / After (subtle delay reveal)
    const rightAlpha = Math.min(1, Math.max(0.25, (localProgress - 0.16) / 0.2));
    ctx.globalAlpha = alpha * rightAlpha;
    drawRoundedCard(ctx, x2, y2, colW, cardH, 22, theme.card, theme.accent2);
    ctx.fillStyle = theme.accent2;
    ctx.font = `700 ${Math.round(Math.min(w, h) * 0.026)}px Inter, system-ui, sans-serif`;
    ctx.fillText('✓  REALITY / BETTER WAY', x2 + 26, y2 + 26);
    ctx.fillStyle = theme.text;
    ctx.font = `600 ${fSize}px Inter, system-ui, sans-serif`;
    wrapText(ctx, rightText, colW - 52, 5).forEach((ln, i) => {
      ctx.fillText(ln, x2 + 26, y2 + 74 + i * (fSize * 1.32));
    });
  } else if (scene.layout === 'steps' || scene.layout === 'checklist') {
    const items = splitPoints(scene.body);
    const isCheck = scene.layout === 'checklist';
    const itemGap = Math.round(Math.min(w, h) * 0.025);
    const itemH = Math.min(130, Math.floor((contentH * 0.85 - itemGap * (items.length - 1)) / Math.max(1, items.length)));
    const totalH = items.length * itemH + (items.length - 1) * itemGap;
    const startY = centerY - totalH / 2 + ySlide;

    items.forEach((item, idx) => {
      const threshold = (idx / items.length) * 0.55;
      const reveal = Math.min(1, Math.max(0, (localProgress - threshold) / 0.18));
      ctx.globalAlpha = alpha * (0.18 + 0.82 * reveal);
      const iy = startY + idx * (itemH + itemGap) + (1 - reveal) * 18;
      drawRoundedCard(ctx, padX, iy, maxW, itemH, 18, theme.card, reveal > 0.5 ? theme.accent : undefined);

      // Badge circle
      const bx = padX + 42;
      const by = iy + itemH / 2;
      ctx.beginPath();
      ctx.arc(bx, by, 22, 0, Math.PI * 2);
      ctx.fillStyle = isCheck ? theme.accent2 : theme.accent;
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 22px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isCheck ? '✓' : String(idx + 1), bx, by + 1);

      // Item text
      ctx.textAlign = 'left';
      ctx.fillStyle = theme.text;
      const fSize = Math.round(Math.min(w, h) * 0.032);
      ctx.font = `600 ${fSize}px Inter, system-ui, sans-serif`;
      const lns = wrapText(ctx, item, maxW - 108, 2);
      const lh = fSize * 1.28;
      const textStart = by - ((lns.length - 1) * lh) / 2;
      lns.forEach((ln, li) => ctx.fillText(ln, padX + 82, textStart + li * lh));
    });
  } else if (scene.layout === 'quote') {
    ctx.fillStyle = theme.accent;
    ctx.globalAlpha = alpha * 0.25;
    ctx.font = `700 ${Math.round(Math.min(w, h) * 0.28)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('“', w / 2, contentTop + 10 + ySlide);

    ctx.globalAlpha = alpha;
    const fSize = Math.round(Math.min(w, h) * 0.048);
    ctx.font = `600 ${fSize}px Inter, Manrope, system-ui, sans-serif`;
    const lns = wrapText(ctx, scene.body, maxW * 0.9, 6);
    const lh = fSize * 1.38;
    const startY = centerY - (lns.length * lh) / 2 + ySlide;
    ctx.fillStyle = theme.text;
    ctx.textAlign = 'center';
    lns.forEach((ln, i) => ctx.fillText(ln, w / 2, startY + i * lh));

    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.roundRect(w / 2 - 48, startY + lns.length * lh + 26, 96, 5, 999);
    ctx.fill();
  } else if (scene.layout === 'stat') {
    const match = scene.body.match(/(\d+(?:\.\d+)?\s*(?:%|x|s|sec|min|hrs?|days?|k|m|\+)?)/i);
    const bigCallout = match ? match[1].toUpperCase() : scene.heading.split(' ').slice(0, 2).join(' ').toUpperCase();
    const bigSize = Math.round(Math.min(w, h) * 0.16);
    ctx.fillStyle = theme.accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${bigSize}px Inter, Manrope, system-ui, sans-serif`;
    ctx.fillText(bigCallout, w / 2, centerY - Math.round(h * 0.07) + ySlide, maxW);

    const fSize = Math.round(Math.min(w, h) * 0.038);
    ctx.font = `600 ${fSize}px Inter, system-ui, sans-serif`;
    ctx.fillStyle = theme.text;
    ctx.textBaseline = 'top';
    wrapText(ctx, scene.body, maxW * 0.88, 4).forEach((ln, i) => {
      ctx.fillText(ln, w / 2, centerY + Math.round(h * 0.04) + i * (fSize * 1.34) + ySlide);
    });
  } else if (scene.layout === 'analogy') {
    const [concept, everyday] = splitTwoHalves(scene.body);
    const boxW = isVertical ? maxW : (maxW - 90) / 2;
    const boxH = isVertical ? Math.min(200, contentH * 0.34) : Math.min(260, contentH * 0.65);
    const y1 = isVertical ? centerY - boxH - 46 + ySlide : centerY - boxH / 2 + ySlide;
    const y2 = isVertical ? centerY + 46 + ySlide : y1;
    const x2 = isVertical ? padX : padX + boxW + 90;

    drawRoundedCard(ctx, padX, y1, boxW, boxH, 22, theme.card, theme.accent);
    ctx.fillStyle = theme.accent;
    ctx.font = `700 ${Math.round(Math.min(w, h) * 0.024)}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('IDEA', padX + boxW / 2, y1 + 22);
    const fSize = Math.round(Math.min(w, h) * 0.034);
    ctx.font = `600 ${fSize}px Inter, system-ui, sans-serif`;
    ctx.fillStyle = theme.text;
    wrapText(ctx, concept, boxW - 40, 3).forEach((ln, i) => {
      ctx.fillText(ln, padX + boxW / 2, y1 + 66 + i * (fSize * 1.3));
    });

    // Connector symbol ≈
    ctx.fillStyle = theme.accent2;
    ctx.font = '800 52px Inter, system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('≈', isVertical ? w / 2 : padX + boxW + 45, isVertical ? centerY + ySlide : centerY + ySlide);

    drawRoundedCard(ctx, x2, y2, boxW, boxH, 22, theme.card, theme.accent2);
    ctx.fillStyle = theme.accent2;
    ctx.font = `700 ${Math.round(Math.min(w, h) * 0.024)}px Inter, system-ui, sans-serif`;
    ctx.textBaseline = 'top';
    ctx.fillText('THINK OF IT LIKE', x2 + boxW / 2, y2 + 22);
    ctx.font = `600 ${fSize}px Inter, system-ui, sans-serif`;
    ctx.fillStyle = theme.text;
    wrapText(ctx, everyday, boxW - 40, 3).forEach((ln, i) => {
      ctx.fillText(ln, x2 + boxW / 2, y2 + 66 + i * (fSize * 1.3));
    });
  } else {
    // Default: bold statement
    const fSize = Math.round(
      Math.min(w, h) * (scene.body.length > 140 ? 0.044 : scene.body.length > 80 ? 0.052 : 0.062),
    );
    ctx.font = `700 ${fSize}px Inter, Manrope, system-ui, sans-serif`;
    const lines = wrapText(ctx, scene.body, maxW, 7);
    const lh = Math.round(fSize * 1.32);
    const blockH = lines.length * lh;
    const startY = centerY - blockH / 2 + ySlide;
    ctx.fillStyle = theme.text;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    lines.forEach((ln, idx) => ctx.fillText(ln, padX, startY + idx * lh));

    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.roundRect(padX, startY + blockH + 26, Math.round(w * 0.14), 6, 999);
    ctx.fill();
  }
  ctx.restore();

  // Footer: brand handle + subtle animated audio equalizer bars when audio is active
  const footY = h - Math.round(h * 0.058);
  if (brandHandle.trim()) {
    const footSize = Math.round(Math.min(w, h) * 0.025);
    ctx.font = `500 ${footSize}px Inter, Manrope, system-ui, sans-serif`;
    ctx.fillStyle = theme.muted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(brandHandle.trim(), padX, footY);
  }
  if (audioBarsActive) {
    const bars = 5;
    const barW = 5;
    const barGap = 5;
    const startX = w - padX - bars * (barW + barGap);
    ctx.fillStyle = theme.accent;
    for (let i = 0; i < bars; i++) {
      const wave = Math.abs(Math.sin(globalProgress * 38 + i * 1.1));
      const bh = 6 + wave * 18;
      ctx.beginPath();
      ctx.roundRect(startX + i * (barW + barGap), footY - bh, barW, bh, 3);
      ctx.fill();
    }
  }

  // Global progress bar
  if (showProgress) {
    const barH = 9;
    const barY = h - barH - Math.round(h * 0.024);
    ctx.save();
    ctx.fillStyle = theme.muted;
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    ctx.roundRect(padX, barY, maxW, barH, 999);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.roundRect(padX, barY, Math.max(barH, maxW * globalProgress), barH, 999);
    ctx.fill();
    ctx.restore();
  }
}
