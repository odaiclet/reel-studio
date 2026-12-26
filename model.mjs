export const pillars = ['Series', 'Tutorial', 'Opinion', 'News'];
const previousPillars = ['Mi Equipo de IA', 'Hazlo tú', 'Opinión de AI nerd', 'Acaba de salir'];
export const currentPillar = value => pillars[previousPillars.indexOf(value)] ?? value;
export const slots = [[1, 'Tuesday'], [3, 'Thursday'], [5, 'Saturday']];
export const formats = ['Tutorial', 'Series', 'Opinion', 'Tool test', 'Before / after'];
export const languages = ['Spanish', 'English', 'Bilingual', 'Unknown'];
export const scriptLengths = ['15–25 seconds', '30–45 seconds', '45–60 seconds', '60–90 seconds'];
export const scriptLanguages = ['Spanish + English subtitles', 'English + Spanish subtitles'];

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

const ideas = [
  'Show a before-and-after and explain one change that made a difference.',
  'Teach one practical step that a beginner can try today.',
  'Share a common belief you disagree with and give a real example.'
];

const formatProof = {
  Tutorial: 'Record the steps on your own screen, then show the result.',
  Series: 'Show one task from your own workflow and the result you kept.',
  Opinion: 'Use one specific example from your own work to back up your take.',
  'Tool test': 'Test the tool on one real task and show where it helped or fell short.',
  'Before / after': 'Show your own before and after side by side and explain one change.'
};

export function draftPlan(reels, translate = text => text, niche = "") {
  const candidates = reels.filter(r => r.angle?.trim()).sort((a, b) =>
    (b.fit ?? 0) - (a.fit ?? 0) || (analysis(b).rate ?? -1) - (analysis(a).rate ?? -1));
  const used = new Set();
  return ideas.map((seed, i) => {
    const allowed = i === 2 ? pillars.slice(2) : [pillars[i]];
    const reel = candidates.find(r => allowed.includes(currentPillar(r.pillar)) && !used.has(r.url));
    if (!reel) return { pillar: pillars[i], idea: [niche, translate(seed)].filter(Boolean).join(' · '), source: '', status: 'Draft' };
    used.add(reel.url);
    return {
      pillar: reel.pillar, idea: reel.angle.trim(), hook: '', english: '',
      proof: formatProof[reel.format] ?? 'Film a real example from your own workflow.',
      cta: i === 0 ? 'Comenta con la palabra clave y te comparto el paso a paso.'
        : i === 1 ? 'Guárdalo para tu próximo Reel.' : '¿Qué opinas?',
      source: reel.url, status: 'Draft'
    };
  });
}

export function scriptPrompt(post, profile = {}) {
  const idea = post.idea?.trim();
  if (!idea) return '';
  const duration = scriptLengths.includes(post.duration) ? post.duration : scriptLengths[1];
  const englishFirst = post.spokenLanguage === scriptLanguages[1];
  const spoken = englishFirst ? 'English' : 'Spanish';
  const subtitles = englishFirst ? 'Spanish' : 'English';
  const details = [
    ['Creator or brand', profile.name],
    ['Niche', profile.niche],
    ['Content pillar', post.pillar],
    ['Who this is for', post.audience],
    ['What viewers should take away', post.takeaway],
    ['What I can show or prove on camera', post.proof],
    ['Suggested Spanish hook', post.hook],
    ['Suggested English hook', post.english],
    ['Preferred call to action', post.cta],
    ['Reference Reel for format or pacing', reelURL(post.source)]
  ].filter(([, value]) => value?.trim());

  return [
    'Write one ready-to-record Instagram Reel script for me.',
    `IDEA\n${idea}`,
    ['BRIEF', `Length: ${duration}`, `Spoken language: ${spoken}`, `Subtitle language: ${subtitles}`,
      ...details.map(([label, value]) => `${label}: ${value.trim()}`)].join('\n'),
    'VOICE\n' + (profile.voice?.trim() || 'Use conversational language and short sentences. Start with a specific problem or result and focus on one idea.'),
    'DELIVER\n1. One short on-screen hook in Spanish and English.\n2. A timed, word-for-word spoken script with a clear opening hook, a specific example or demonstration, a payoff, and one short CTA.\n3. Natural subtitle translations, in the same order as the spoken lines.\n4. Simple filming cues beside each beat, such as a talking-head shot, a screen recording, or a before-and-after.',
    'Use any reference for structure or pacing only. Keep the language and examples original. Do not invent my experience, measurements, or results. If you need a personal example or a screenshot I haven’t supplied, mark the spot with a short bracketed note.'
  ].join('\n\n');
}

export function localDate(date = new Date()) {
  return new Intl.DateTimeFormat('sv-SE').format(date);
}

export function shiftDate(day, offset) {
  const date = new Date(day + 'T12:00:00Z');
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

export function monday(day = localDate()) {
  const weekday = new Date(day + 'T12:00:00Z').getUTCDay();
  return shiftDate(day, -((weekday + 6) % 7));
}
