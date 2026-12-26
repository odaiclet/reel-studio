import { t } from '../shared/i18n.mjs';

export const cocoa = '#3a2a22';
export const cream = '#f6e9d9';
export const palettes = [
  { id: 1, label: 'Butter + pink', a: '#f7e7a1', b: '#f4b8cc' },
  { id: 2, label: 'Pink + lilac', a: '#f4b8cc', b: '#cdb9ee' },
  { id: 3, label: 'Butter + sage', a: '#f7e7a1', b: '#bfd3b0' },
  { id: 4, label: 'Caramel', a: '#e7d7bd', b: '#d79a6b', box: cocoa },
  { id: 5, label: 'Brown + buttercream', a: '#f3e0b5', b: '#5a3a28', box: cream }
];
export const subtitleStyles = [
  { id: 1, label: 'White + handwritten' },
  { id: 2, label: 'Pastel key word' },
  { id: 3, label: 'All fun fonts' }
];
export const covers = [
  { id: 'oda-1', label: 'Curved title + stars', hint: 'Tips and lists · two stars and a handwritten note.' },
  { id: 'oda-2', label: 'Title behind your head', hint: 'Upload a transparent Cut-out and position it over the key word.' },
  { id: 'oda-3', label: 'Title + screen demo', hint: 'Upload a Screen demo and position the white frame below your chin.' },
  { id: 'oda-4', label: 'Sticker collage', hint: 'Pastel grid, angled stickers, and a white outline on your transparent Cut-out.' }
];
export const isOda = layout => covers.some(cover => cover.id === layout);
export const getPalette = id => palettes.find(palette => palette.id === Number(id)) ?? palettes[0];
export const stickerTypes = {
  star: 'Star', pill: 'Pastel pill', underline: 'Wavy underline', arrow: 'Curved arrow', note: 'Handwritten note'
};
export const assetTypes = { image: 'Image / sticker', cutout: 'Transparent cut-out', demo: 'Screen demo' };

export function makeSticker(type, values = {}) {
  return {
    id: crypto.randomUUID(), type, x: 540, y: 1140, scale: 100, rotation: -8,
    tone: 'a', text: type === 'note' ? 'una nota' : type === 'pill' ? 'tu texto' : '', ...values
  };
}

export function templateStickers(layout) {
  if (layout === 'oda-1') return [
    makeSticker('star', { x: 143, y: 640, template: true }),
    makeSticker('star', { x: 937, y: 600, rotation: 9, tone: 'b', template: true }),
    makeSticker('note', { x: 812, y: 1010, text: 'a mi manera', template: true })
  ];
  if (layout === 'oda-4') return [
    makeSticker('star', { x: 150, y: 850, template: true }),
    makeSticker('star', { x: 935, y: 785, tone: 'b', rotation: 10, template: true }),
    makeSticker('arrow', { x: 842, y: 1150, tone: 'b', rotation: 8, template: true })
  ];
  return [];
}

export function layoutForBrief(pillar) {
  if (['Series', 'News', 'Mi Equipo de IA', 'Acaba de salir'].includes(pillar)) return 'oda-3';
  if (pillar === 'Opinion' || pillar === 'Opinión de AI nerd') return 'oda-2';
  return 'oda-1';
}

export function styleNote(draft) {
  return isOda(draft.layout) ? t('Palette {palette} · Cover {cover} · Subs {subs}', {
    palette: getPalette(draft.palette).id, cover: draft.layout.at(-1), subs: draft.subStyle || 2
  }) : '';
}
