import { t } from '../shared/i18n.mjs';
import { escape, external, header, number, selected } from '../shared/ui.mjs';
import { reelKey, analysis } from './reels.mjs';

function metric(label, value) {
  return `<span><strong>${value == null ? '—' : number.format(value)}</strong> ${t(label)}</span>`;
}

export function reelCard(reel, candidate = false, saved = false) {
  const { rate } = analysis(reel);
  const id = escape(reelKey(reel.url));
  return `<article class="reel-card">
    <div class="reel-title"><div><p class="micro">${escape([reel.creator && '@' + reel.creator, t(reel.pillar), reel.language && reel.language !== 'Unknown' ? t(reel.language) : '', reel.published].filter(Boolean).join(' · '))}</p>
    <h3>${escape(reel.title)}</h3></div>${external(reel.url, 'Watch', 'watch-link')}</div>
    <div class="metrics">${metric('views', reel.views)}${metric('likes', reel.likes)}${metric('comments', reel.comments)}
      ${rate == null ? '' : `<span><strong>${(rate * 100).toFixed(1)}%</strong> ${t("interactions / views")}</span>`}
      ${reel.fit ? `<span><strong>${reel.fit}/5</strong> ${t("niche fit")}</span>` : ''}</div>
    ${reel.hook ? `<p><b>${t("Hook")}</b> ${escape(reel.hook)}</p>` : ''}
    ${reel.notes ? `<p><b>${t("What works")}</b> ${escape(reel.notes)}</p>` : ''}
    ${reel.angle ? `<p><b>${t("Your angle")}</b> ${escape(reel.angle)}</p>` : ''}
    ${candidate && reel.caption ? `<details><summary>${t("Caption")}</summary><p>${escape(reel.caption)}</p></details>` : ''}
    <div class="card-actions">${candidate
      ? saved ? `<span class="micro">${t("Saved")}</span>` : `<button class="button secondary" data-action="import" data-value="${id}">${t("Save to library")}</button>`
      : `<button class="button secondary" data-action="edit" data-value="${id}">${t("Edit analysis")}</button>
         <button class="text-button" data-action="use" data-value="${id}">${t("Use in plan →")}</button>`}</div>
  </article>`;
}

export function libraryView(data, session) {
  return header('Saved reels', 'Capture the hook, the evidence you can see, and an original angle for your audience.') + `
    <section class="panel">
      <div class="library-controls">
        <input id="filter" type="search" placeholder="${t("Filter saved reels")}" aria-label="${t("Filter saved reels")}" value="${escape(session.filter)}">
        <label>${t("Sort by")} <select id="sort">${selected(session.sort, ['fit', 'views', 'newest'])}</select></label>
      </div>
      <div id="reels" class="card-list">${libraryCards(data, session)}</div>
    </section>`;
}

export function libraryCards(data, session) {
  const filter = session.filter.trim().toLocaleLowerCase();
  const reels = data.reels.filter(reel => [reel.title, reel.creator, reel.pillar, reel.language, reel.format, reel.angle, reel.notes]
    .some(value => value?.toLocaleLowerCase().includes(filter)));
  if (session.sort === 'fit') reels.sort((a, b) => (b.fit ?? 0) - (a.fit ?? 0));
  if (session.sort === 'views') reels.sort((a, b) => (b.views ?? -1) - (a.views ?? -1));
  if (session.sort === 'newest') reels.sort((a, b) => (b.published || b.added).localeCompare(a.published || a.added));
  if (reels.length) return reels.map(reel => reelCard(reel)).join('');
  return data.reels.length ? `<p class="empty">${t("No reels match this filter.")}</p>`
    : `<div class="empty"><p>${t("No saved reels yet.")}</p><a href="#discover">${t("Find reels for your niche →")}</a></div>`;
}
