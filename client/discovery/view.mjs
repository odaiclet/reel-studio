import { t } from '../shared/i18n.mjs';
import { escape, external, header } from '../shared/ui.mjs';
import { pillars } from '../library/reels.mjs';
import { reelCard } from '../library/view.mjs';
import { slots } from '../planner/model.mjs';

export const searchURL = topic => 'https://www.google.com/search?' + new URLSearchParams({
  q: `site:instagram.com/reel/ ${topic}`
});
const instagramSearch = topic => 'https://www.instagram.com/explore/search/keyword/?' + new URLSearchParams({ q: topic });

export function discoverView(data, session, savedReel) {
  const niche = data.profile.niche;
  const queries = ['Beginner tips', 'Common mistakes', 'Behind the scenes', 'Before / after']
    .map(label => [niche, t(label)].filter(Boolean).join(' '));
  return header('Find your next Reel idea.', 'Explore your niche, save the formats that work, and turn them into ideas you can film.') + `
    <div class="discovery-layout">
      <div class="stack">
        <section class="panel search-panel">
          <h2>${t("Search by topic")}</h2>
          <form id="search-form" class="row-form">
            <input name="query" aria-label="${t("Search topic")}" placeholder="${t("Try easy recipes")}" value="${escape(session.query)}" maxlength="180" required>
            <button class="button primary">${t("Find reels")}</button>
          </form>
          <div id="search-links">${searchLinks(session)}</div>
          <div class="profile-row"><h3>${t("Searches for your niche")}</h3>
            <button class="button secondary" data-action="profile">${t("Studio profile")}</button></div>
          <div class="chips">${queries.map(query =>
            `<button class="chip" data-action="query" data-value="${escape(query)}">${escape(query)}</button>`).join('')}</div>
          ${session.connected ? `<form id="hashtag-form" class="row-form hashtag-form">
            <input name="tag" aria-label="${t("Instagram hashtag")}" placeholder="#reels" value="${escape(session.tag)}" maxlength="101" required>
            <button class="button secondary" ${session.loading ? 'disabled' : ''}>${t("Fetch recent videos")}</button>
          </form>` : ''}
        </section>
        ${session.results.length ? `<section class="panel"><h2>${t("Recent videos")}</h2>
          <div class="card-list">${session.results.map(reel => reelCard(reel, true, savedReel(reel.url))).join('')}</div></section>` : ''}
      </div>
      <aside class="stack">
        <section class="panel watchlist">
          <h2>${t("Creator watchlist")}</h2>
          <p class="muted">${t("Browse a creator’s Reels or fetch their recent videos through Meta.")}</p>
          <form id="creator-form" class="row-form">
            <input aria-label="${t("Instagram username")}" name="handle" placeholder="${t("@username")}" maxlength="31" required>
            <button class="button secondary">${t("Add")}</button>
          </form>
          <ul>${data.creators.map(handle => `<li>
            ${external(`https://www.instagram.com/${handle}/reels/`, '@' + handle)}
            <div class="watch-actions">
              ${session.connected ? `<button class="text-button" data-action="fetch" data-value="${escape(handle)}" ${session.loading ? 'disabled' : ''}>${t("Fetch")}</button>` : ''}
              <button class="remove" data-action="remove-creator" data-value="${escape(handle)}" aria-label="${escape(t('Remove @{handle}', { handle }))}">×</button>
            </div></li>`).join('')}</ul>
          <p class="micro" id="meta-status" role="status">${escape(t(session.creatorStatus || (session.connected ? 'Meta discovery configured' : 'Meta discovery is optional. Profile links open in Instagram.'), session.creatorStatusValues))}</p>
        </section>
        <section class="plan-preview">
          <h2>${t("Your posting rhythm")}</h2>
          <ol>${slots.map(([, day], i) => `<li><span>${t(day)}</span><strong>${escape(i === 2 ? t('Opinion') + ' / ' + t('News') : t(pillars[i]))}</strong></li>`).join('')}</ol>
          <a href="#plan">${t("Open weekly plan →")}</a>
        </section>
      </aside>
    </div>`;
}

export function searchLinks(session) {
  return session.query ? `<div class="search-links">
    ${external(searchURL(session.query), 'Indexed Reels on Google')}
    ${external(instagramSearch(session.query), 'Search in Instagram')}
  </div>` : '';
}
