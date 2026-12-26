export const pillars = ['Series', 'Tutorial', 'Opinion', 'News'];
const previousPillars = ['Mi Equipo de IA', 'Hazlo tú', 'Opinión de AI nerd', 'Acaba de salir'];
export const currentPillar = value => pillars[previousPillars.indexOf(value)] ?? value;
export const formats = ['Tutorial', 'Series', 'Opinion', 'Tool test', 'Before / after'];
export const languages = ['Spanish', 'English', 'Bilingual', 'Unknown'];

export function reelURL(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || !['instagram.com', 'www.instagram.com', 'm.instagram.com'].includes(url.hostname)) return '';
    const match = url.pathname.match(/^\/(?:reel|reels|p)\/([\w-]+)\/?$/);
    return match ? `https://www.instagram.com/${url.pathname.startsWith('/p/') ? 'p' : 'reel'}/${match[1]}/` : '';
  } catch {
    return '';
  }
}

export function reelKey(url) {
  return reelURL(url).split('/').at(-2);
}

export function analysis(reel) {
  const rate = reel.views > 0 && reel.likes != null && reel.comments != null
    ? (reel.likes + reel.comments) / reel.views : null;
  return { rate };
}
