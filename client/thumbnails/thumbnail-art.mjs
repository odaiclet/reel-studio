import { covers, isOda, getPalette, cocoa, cream } from './thumbnail-styles.mjs';
import { drawOverlay, shape, withLayer } from './thumbnail-layers.mjs';

export const width = 1080;
export const height = 1920;
export const defaultBrand = {
  name: '', background: '#1a1410', accent: '#d7854d', ink: '#e7d7bd', font: 'dyna'
};
export const layouts = [
  ...covers,
  { id: 'headline', label: 'Big headline', font: 'impact' },
  { id: 'storybook', label: 'Storybook', font: 'serif' },
  { id: 'stack', label: 'Tech stack', font: 'sans' }
];
export const fonts = {
  dyna: ['DynaPuff Bold', '"Oda DynaPuff", sans-serif', '700'],
  caveat: ['Caveat Bold', '"Oda Caveat", cursive', '700'],
  impact: ['Impact / Condensed', 'Impact, "Arial Narrow", sans-serif', '900'],
  serif: ['Georgia / Serif', 'Georgia, serif', '700'],
  sans: ['Avenir Next Bold', '"Avenir Next", Avenir, Arial, sans-serif', '700']
};

const sizeFor = (font, size) => `${font[2]} ${size}px ${font[1]}`;
const withOpacity = (hex, opacity) => hex + Math.round(opacity * 255).toString(16).padStart(2, '0');

function wrap(ctx, text, maxWidth) {
  return text.trim().split(/\n+/).flatMap(paragraph => {
    const lines = [];
    let line = '';
    for (const word of paragraph.trim().split(/\s+/)) {
      const next = line ? line + ' ' + word : word;
      if (line && ctx.measureText(next).width > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    if (line) lines.push(line);
    return lines;
  });
}

function fit(ctx, text, font, maxWidth, maxSize, maxHeight) {
  for (let size = maxSize; size > 8; size -= 2) {
    ctx.font = sizeFor(font, size);
    const lines = wrap(ctx, text, maxWidth);
    const leading = size * 1.04;
    if (lines.length * leading <= maxHeight && lines.every(line => ctx.measureText(line).width <= maxWidth)) {
      return { lines, size, leading, width: Math.max(...lines.map(line => ctx.measureText(line).width)) };
    }
  }
  return { lines: [text.trim()], size: 8, leading: 8, width: maxWidth };
}

function curvedLine(ctx, line, y, curve) {
  let offset = -ctx.measureText(line).width / 2;
  for (const char of line) {
    const w = ctx.measureText(char).width;
    const x = offset + w / 2;
    ctx.save();
    ctx.translate(x, y + curve * (x / 410) ** 2);
    ctx.rotate(2 * curve * x / (410 ** 2));
    ctx.fillText(char, 0, 0);
    ctx.restore();
    offset += w;
  }
}

function textLayer(ctx, draft, id, text, config, regions) {
  if (!text.trim()) return;
  const {
    x = 540, y, font = fonts.dyna, maxWidth = 860, size = 146, maxHeight = 340,
    color = cream, box, curve = 0, align = 'center', shadow = 10, tilt = 0, highlight
  } = config;
  const metrics = fit(ctx, text, font, maxWidth, size, maxHeight);
  const { lines, leading } = metrics;
  const boxWidth = metrics.width + (box ? 70 : 15);
  const boxHeight = leading * lines.length + (box ? 45 : 16) + curve;
  const token = { id, x, y, scale: 100, rotation: tilt, ...draft.transforms?.[id] };
  const left = align === 'left';
  const drawToken = left ? { ...token, x: token.x + metrics.width / 2 } : token;
  withLayer(ctx, drawToken, boxWidth, boxHeight, () => {
    if (box) shape(ctx, -boxWidth / 2, -boxHeight / 2, boxWidth, boxHeight, 27, box);
    ctx.font = sizeFor(font, metrics.size);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.shadowColor = cocoa;
    ctx.shadowBlur = box ? 0 : shadow;
    let highlighted = false;
    lines.forEach((line, i) => {
      const row = (i - (lines.length - 1) / 2) * leading;
      const match = highlight?.word?.trim();
      const at = !highlighted && match && line.toLocaleLowerCase('es').indexOf(match.toLocaleLowerCase('es'));
      if (typeof at === 'number' && at >= 0) {
        highlighted = true;
        const before = line.slice(0, at);
        const word = line.slice(at, at + match.length);
        const after = line.slice(at + match.length);
        const start = -ctx.measureText(line).width / 2;
        const beforeWidth = ctx.measureText(before).width;
        const wordWidth = ctx.measureText(word).width;
        ctx.save();
        ctx.shadowBlur = 0;
        shape(ctx, start + beforeWidth - 8, row - leading / 2 - 4, wordWidth + 16, leading + 8, leading / 2, highlight.fill);
        ctx.restore();
        ctx.textAlign = 'left';
        ctx.fillText(before, start, row);
        ctx.fillStyle = highlight.ink;
        ctx.fillText(word, start + beforeWidth, row);
        ctx.fillStyle = color;
        ctx.fillText(after, start + beforeWidth + wordWidth, row);
        ctx.textAlign = 'center';
      } else if (curve) {
        curvedLine(ctx, line, row, curve);
      } else {
        ctx.fillText(line, 0, row, maxWidth);
      }
    });
  }, regions);
  if (left) Object.assign(regions.at(-1), { x: token.x, centerX: drawToken.x });
}

function background(ctx, brand, draft, image, palette) {
  const styled = isOda(draft.layout);
  const collage = draft.layout === 'oda-4';
  ctx.fillStyle = collage ? palette.a : styled ? cocoa : brand.background;
  ctx.fillRect(0, 0, width, height);
  if (image) {
    const scale = Math.max(width / image.width, height / image.height) * draft.zoom / 100;
    const iw = image.width * scale;
    const ih = image.height * scale;
    ctx.drawImage(image, (width - iw) * draft.photoX / 100, (height - ih) * draft.photoY / 100, iw, ih);
    if (draft.shade > 0) {
      ctx.fillStyle = withOpacity(styled ? cocoa : brand.background, draft.shade / 100);
      ctx.fillRect(0, 0, width, height);
    }
  } else if (!collage) {
    const light = ctx.createRadialGradient(838, 471, 35, 838, 471, 1200);
    const accent = styled ? '#d7854d' : brand.accent;
    light.addColorStop(0, withOpacity(accent, .58));
    light.addColorStop(1, withOpacity(accent, 0));
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, width, height);
  }
  if (collage) {
    ctx.strokeStyle = image ? '#f6e9d955' : '#ffffff9c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= width; x += 72) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = 0; y <= height; y += 72) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();
  }
}

function titleWithoutKeyword(title, keyword) {
  if (!keyword) return title;
  const index = title.toLocaleLowerCase('es').lastIndexOf(keyword.toLocaleLowerCase('es'));
  if (index < 0) return title;
  const before = title.slice(0, index);
  const after = title.slice(index + keyword.length);
  if (/[\p{L}\p{N}]$/u.test(before) || /^[\p{L}\p{N}]/u.test(after)) return title;
  const result = (before + after).trim();
  return result.trim() ? result.replace(/^[,.;:!?]+|[,.;:!?]+$/g, '').trim() : '';
}

export function drawCover(canvas, brand, draft, image, logo, assets = new Map(), selected = '') {
  const ctx = canvas.getContext('2d');
  const regions = [];
  const palette = getPalette(draft.palette);
  const styled = isOda(draft.layout);
  const collage = draft.layout === 'oda-4';
  const behind = draft.layout === 'oda-2';
  const arch = draft.layout === 'oda-1';
  const layers = draft.layers ?? [];
  const overlays = predicate => {
    for (const layer of layers.filter(predicate)) drawOverlay(ctx, layer, palette, assets.get(layer.image), collage, regions);
  };
  const renderText = (id, text, config) => textLayer(ctx, draft, id, text ?? '', config, regions);
  ctx.save();
  ctx.scale(canvas.width / width, canvas.height / height);
  background(ctx, brand, draft, image, palette);
  overlays(layer => layer.back);

  if (styled) {
    const keyword = draft.keyword?.trim();
    const title = titleWithoutKeyword(draft.title, keyword);
    const titleY = keyword ? 475 : 545;
    const keyY = 690;
    const caption = draft.caption?.trim();
    const subStyle = Number(draft.subStyle) || 2;
    const englishColor = subStyle === 1 ? cream : subStyle === 2 || palette.id === 5 ? palette.a : palette.b;
    if (draft.showBrand) drawBrand(ctx, brand, logo, 540, 335, collage && !image ? cocoa : cream);
    renderText('title', title, {
      y: titleY, size: 150, curve: arch ? 52 : 0, box: collage ? cocoa : undefined,
      color: cream, tilt: collage ? -3 : 0
    });
    renderText('keyword', keyword, {
      y: keyY, size: behind ? 230 : 150, curve: arch ? 38 : 0,
      box: palette.box ? palette.b : collage ? cocoa : undefined,
      color: palette.box ?? palette.b, tilt: collage ? 3 : 0
    });
    if (behind) overlays(layer => !layer.back && layer.type === 'cutout');
    renderText('caption', caption, {
      y: 1482, size: 70, maxHeight: 150, font: subStyle === 3 ? fonts.dyna : fonts.sans,
      color: subStyle === 3 ? cream : '#ffffff', shadow: subStyle === 3 ? 23 : 12,
      highlight: subStyle === 2 && draft.captionKeyword && {
        word: draft.captionKeyword, fill: palette.b, ink: palette.id === 5 ? cream : cocoa
      }
    });
    renderText('english', draft.subtitle, {
      y: caption ? 1562 : keyword ? 850 : 716, size: 82, maxHeight: 170,
      font: fonts.caveat, color: englishColor, shadow: subStyle === 3 ? 23 : 12
    });
  } else {
    const left = draft.layout === 'stack';
    const x = left ? 102 : 540;
    const titleY = { top: 620, middle: 960, bottom: 1300 }[draft.position] ?? 960;
    const align = left ? 'left' : 'center';
    if (draft.showBrand) drawBrand(ctx, brand, logo, left ? 165 : x, titleY - 265, brand.ink);
    if (left) {
      ctx.fillStyle = brand.accent;
      ctx.fillRect(102, titleY - 195, 108, 9);
    } else if (draft.layout === 'storybook') {
      ctx.beginPath();
      ctx.ellipse(540, titleY, 475, 226, -.08, 0, Math.PI * 2);
      ctx.strokeStyle = withOpacity(brand.accent, .76);
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    const title = draft.layout === 'storybook' ? draft.title : draft.title.toLocaleUpperCase('es');
    renderText('title', title, {
      x, y: titleY, font: fonts[draft.font || brand.font] ?? fonts.impact, align, color: brand.ink,
      size: draft.layout === 'storybook' ? 145 : 218, maxWidth: draft.layout === 'storybook' ? 796 : 876
    });
    renderText('english', draft.subtitle, { x, y: titleY + 226, font: fonts.sans, align, size: 53, maxHeight: 117, color: brand.ink });
  }
  overlays(layer => !layer.back && !(behind && layer.type === 'cutout'));
  const active = regions.find(region => region.id === selected);
  if (active) {
    ctx.strokeStyle = '#fff8ed';
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 10]);
    const x = active.centerX ?? active.x;
    ctx.strokeRect(x - active.w - 12, active.y - active.h - 12, active.w * 2 + 24, active.h * 2 + 24);
  }
  ctx.restore();
  return regions;
}

function drawBrand(ctx, brand, logo, x, y, color) {
  if (logo) {
    const scale = Math.min(128 / logo.width, 62 / logo.height);
    const lw = logo.width * scale;
    const lh = logo.height * scale;
    ctx.drawImage(logo, x - lw / 2, y - (brand.name.trim() ? 73 : 38), lw, lh);
  }
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = sizeFor(fonts.sans, 36);
  if (brand.name.trim()) ctx.fillText(brand.name, x, y, 740);
}

export function readImage(src) {
  const img = new Image();
  img.src = src;
  return img.decode().then(() => img);
}

export async function resizeImage(file, edge) {
  if (!file?.type.startsWith('image/') || file.type === 'image/svg+xml') throw new Error('Choose a photo or screenshot.');
  const url = URL.createObjectURL(file);
  try {
    const img = await readImage(url);
    const scale = Math.min(1, edge / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/webp', .88);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function imageColors(img) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 40;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, 40, 40);
  const pixels = ctx.getImageData(0, 0, 40, 40).data;
  const counts = new Map();
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 180) continue;
    const rgb = Array.from(pixels.slice(i, i + 3), value => Math.min(255, Math.round(value / 32) * 32));
    const hex = '#' + rgb.map(value => value.toString(16).padStart(2, '0')).join('');
    counts.set(hex, (counts.get(hex) || 0) + 1);
  }
  const common = [...counts].sort((a, b) => b[1] - a[1]).map(([hex]) => hex);
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const luma = hex => rgb(hex).reduce((sum, n, i) => sum + n * [.213, .715, .072][i], 0);
  const vivid = common.find(hex => Math.max(...rgb(hex)) - Math.min(...rgb(hex)) > 52);
  return {
    background: common.find(hex => luma(hex) < 94) ?? defaultBrand.background,
    ink: common.find(hex => luma(hex) > 175) ?? defaultBrand.ink,
    accent: vivid ?? common[0] ?? defaultBrand.accent
  };
}
