import { assetTypes, stickerTypes, cocoa, cream } from './thumbnail-styles.mjs';

export const textLabels = { title: 'Headline', keyword: 'Key word', english: 'English line', caption: 'Spanish subtitle' };
export const layerLabel = layer => textLabels[layer.id] ?? layer.name ?? stickerTypes[layer.type] ?? assetTypes[layer.type];

export function shape(ctx, x, y, w, h, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
}

export function withLayer(ctx, token, width, height, render, regions) {
  const { x, y, scale = 100, rotation = 0 } = token;
  const factor = scale / 100;
  const radians = rotation * Math.PI / 180;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(radians);
  ctx.scale(factor, factor);
  render();
  ctx.restore();
  const w = width * factor / 2;
  const h = height * factor / 2;
  const cos = Math.abs(Math.cos(radians));
  const sin = Math.abs(Math.sin(radians));
  regions.push({ ...token, w: w * cos + h * sin, h: h * cos + w * sin });
}

const masks = new WeakMap();

function silhouette(img) {
  if (masks.has(img)) return masks.get(img);
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, img.width, img.height);
  masks.set(img, canvas);
  return canvas;
}

function drawAsset(ctx, layer, img, collage, regions) {
  const limit = layer.type === 'cutout' ? 850 : layer.type === 'demo' ? 760 : 345;
  const factor = limit / Math.max(img.width, img.height);
  const w = img.width * factor;
  const h = img.height * factor;
  const framed = layer.type === 'demo';
  withLayer(ctx, layer, w + (framed ? 26 : 0), h + (framed ? 26 : 0), () => {
    if (framed) {
      shape(ctx, -w / 2 - 13, -h / 2 - 13, w + 26, h + 26, 35, '#fff');
      ctx.beginPath();
      ctx.roundRect(-w / 2, -h / 2, w, h, Math.min(23, w / 2, h / 2));
      ctx.clip();
    }
    if (collage && layer.type === 'cutout') {
      const mask = silhouette(img);
      for (let i = 0; i < 12; i++) {
        const angle = i * Math.PI / 6;
        ctx.drawImage(mask, -w / 2 + Math.cos(angle) * 12, -h / 2 + Math.sin(angle) * 12, w, h);
      }
    }
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
  }, regions);
}

export function drawOverlay(ctx, layer, palette, img, collage, regions) {
  if (layer.image) {
    if (img) drawAsset(ctx, layer, img, collage, regions);
    return;
  }
  const color = layer.tone === 'b' ? palette.b : palette.a;
  const ink = color === '#5a3a28' ? cream : cocoa;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = layer.type === 'note' ? '700 72px "Oda Caveat", cursive' : '700 49px "Oda DynaPuff", sans-serif';
  const text = layer.text || (layer.type === 'note' ? 'una nota' : 'tu texto');
  const textWidth = Math.min(680, Math.max(115, ctx.measureText(text).width));
  const w = layer.type === 'pill' ? textWidth + 64 : layer.type === 'note' ? textWidth : layer.type === 'star' ? 116 : 210;
  const h = layer.type === 'arrow' ? 135 : layer.type === 'underline' ? 64 : layer.type === 'pill' ? 100 : 120;
  withLayer(ctx, layer, w, h, () => {
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = 12;
    ctx.lineCap = ctx.lineJoin = 'round';
    if (layer.type === 'pill') {
      shape(ctx, -w / 2, -46, w, 92, 46, color);
      ctx.fillStyle = ink;
      ctx.fillText(text, 0, 1, textWidth);
    } else if (layer.type === 'note') {
      ctx.fillStyle = color === '#5a3a28' ? cream : color;
      ctx.shadowColor = cocoa;
      ctx.shadowBlur = 9;
      ctx.fillText(text, 0, 0, textWidth);
    } else if (layer.type === 'star') {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const angle = i * Math.PI / 5 - Math.PI / 2;
        const radius = i % 2 ? 26 : 57;
        ctx[i ? 'lineTo' : 'moveTo'](Math.cos(angle) * radius, Math.sin(angle) * radius);
      }
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      if (layer.type === 'arrow') {
        ctx.moveTo(-94, -39);
        ctx.bezierCurveTo(-12, -68, 61, -34, 72, 43);
        ctx.moveTo(39, 15);
        ctx.lineTo(74, 49);
        ctx.lineTo(98, 9);
      } else {
        ctx.moveTo(-99, 8);
        ctx.bezierCurveTo(-57, -45, -23, 33, 17, 5);
        ctx.bezierCurveTo(47, -18, 64, -27, 97, 2);
      }
      ctx.stroke();
    }
  }, regions);
  ctx.restore();
}
