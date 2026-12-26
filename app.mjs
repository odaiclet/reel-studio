import { t, uiLanguage, setLanguage } from './i18n.mjs';
import {
  pillars, slots, currentPillar, formats, languages, reelURL, reelKey, analysis, draftPlan,
  scriptPrompt, scriptLengths, scriptLanguages, monday, shiftDate
} from './model.mjs';
import { mountThumbnails } from './thumbnails.mjs';
import { mountPhotoEditor } from './photo-editor.mjs';

const workspace = document.querySelector('#workspace');
const dialog = document.querySelector('#editor');
const stateKey = 'tierra-reel-studio-v1';
let storageIssue = false;
let data = { reels: [], plans: {}, creators: [], profile: {} };
try {
  const saved = JSON.parse(localStorage.getItem(stateKey));
  if (saved) {
    data = { ...data, ...saved };
    for (const item of [...data.reels, ...Object.values(data.plans).flat()]) {
      if (item?.pillar) item.pillar = currentPillar(item.pillar);
    }
  }
} catch {
  storageIssue = true;
}
const session = {
  week: monday(), filter: '', sort: 'fit', query: '', tag: '', results: [], connected: false,
  loading: false, creatorStatus: ''
};
const escape = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
let number;
let date;
const dateLabel = iso => date.format(new Date(iso + 'T12:00:00Z'));
const external = (url, label, cls = '') =>
  `<a class="${cls}" href="${escape(url)}" target="_blank" rel="noopener noreferrer">${escape(t(label))} ↗</a>`;
const searchURL = topic => 'https://www.google.com/search?' + new URLSearchParams({
  q: `site:instagram.com/reel/ ${topic}`
});
const instagramSearch = topic => 'https://www.instagram.com/explore/search/keyword/?' + new URLSearchParams({ q: topic });
const selected = (value, list) => list.map(option =>
  `<option value="${escape(option)}" ${option === value ? 'selected' : ''}>${escape(t(option))}</option>`).join('');
const page = () => ['library', 'plan', 'thumbnails', 'thumbnails/photo-editor'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'discover';
const savedReel = url => data.reels.find(reel => reelKey(reel.url) === reelKey(url));
const blankPlan = () => slots.map((_, i) => ({ pillar: pillars[i], status: 'Draft' }));
let pendingCover;

let noticeTimer;
function applyLanguage(value) {
  setLanguage(value);
  const locale = uiLanguage === 'es' ? 'es-US' : 'en-US';
  number = new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 });
  date = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', timeZone: 'UTC' });
  document.querySelector('#ui-language').value = uiLanguage;
  document.querySelectorAll('[data-ui]').forEach(node => { node.textContent = t(node.dataset.ui); });
  document.querySelectorAll('[data-ui-label]').forEach(node => node.setAttribute('aria-label', t(node.dataset.uiLabel)));
  render();
}

function announce(message) {
  const notice = document.querySelector('#notice');
  clearTimeout(noticeTimer);
  notice.textContent = t(message);
  noticeTimer = setTimeout(() => { notice.textContent = ''; }, 5000);
}

function save() {
  try {
    localStorage.setItem(stateKey, JSON.stringify(data));
    storageIssue = false;
    return true;
  } catch {
    storageIssue = true;
    return false;
  }
}

function changed(message) {
  const persisted = save();
  render();
  announce(persisted ? message : 'Browser storage is unavailable. Your changes are only in this tab.');
}

function header(title, description) {
  return `<header class="page-heading"><h1>${t(title)}</h1><p class="intro">${t(description)}</p></header>`;
}

function discoverView() {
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
          <div id="search-links">${searchLinks()}</div>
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
          <div class="card-list">${session.results.map(reel => reelCard(reel, true)).join('')}</div></section>` : ''}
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

function searchLinks() {
  return session.query ? `<div class="search-links">
    ${external(searchURL(session.query), 'Indexed Reels on Google')}
    ${external(instagramSearch(session.query), 'Search in Instagram')}
  </div>` : '';
}

function metric(label, value) {
  return `<span><strong>${value == null ? '—' : number.format(value)}</strong> ${t(label)}</span>`;
}

function reelCard(reel, candidate = false) {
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
      ? savedReel(reel.url) ? `<span class="micro">${t("Saved")}</span>` : `<button class="button secondary" data-action="import" data-value="${id}">${t("Save to library")}</button>`
      : `<button class="button secondary" data-action="edit" data-value="${id}">${t("Edit analysis")}</button>
         <button class="text-button" data-action="use" data-value="${id}">${t("Use in plan →")}</button>`}</div>
  </article>`;
}

function libraryView() {
  return header('Saved reels', 'Capture the hook, the evidence you can see, and an original angle for your audience.') + `
    <section class="panel">
      <div class="library-controls">
        <input id="filter" type="search" placeholder="${t("Filter saved reels")}" aria-label="${t("Filter saved reels")}" value="${escape(session.filter)}">
        <label>${t("Sort by")} <select id="sort">${selected(session.sort, ['fit', 'views', 'newest'])}</select></label>
      </div>
      <div id="reels" class="card-list">${libraryCards()}</div>
    </section>`;
}

function libraryCards() {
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

function planView() {
  const plan = data.plans[session.week];
  return header('Plan your week', 'Pick your Reel ideas and build a script prompt you can paste into your AI.') + `
    <div class="planner-bar">
      <div class="week-control">
        <button class="button secondary" data-action="week" data-value="-7" aria-label="${t("Previous week")}">←</button>
        <strong>${dateLabel(session.week)} – ${dateLabel(shiftDate(session.week, 6))}, ${shiftDate(session.week, 6).slice(0, 4)}</strong>
        <button class="button secondary" data-action="week" data-value="7" aria-label="${t("Next week")}">→</button>
      </div>
      <div class="card-actions">
        <button class="button primary" data-action="generate" ${plan && !plan.some(post => !post.idea) ? 'disabled' : ''}>${t(plan ? 'Fill empty slots' : 'Build a draft')}</button>
        <button class="button secondary" data-action="export" ${plan?.some(post => post.idea?.trim()) ? '' : 'disabled'}>${t("Export Markdown")}</button>
      </div>
    </div>
    <div class="week-grid">${(plan || blankPlan()).map((post, i) => `<article class="panel day-card">
      <p class="kicker">${t(slots[i][1])} · ${dateLabel(shiftDate(session.week, slots[i][0]))}</p>
      <p class="pill">${escape(t(post.pillar))}</p>
      <h2>${escape(post.idea || t('Open slot'))}</h2>
      ${post.idea ? `<dl>
        <dt>${t("Status")}</dt><dd>${escape(t(post.status || 'Draft'))}</dd>
        ${post.takeaway ? `<dt>${t("Viewer takeaway")}</dt><dd>${escape(post.takeaway)}</dd>` : ''}
        ${post.proof ? `<dt>${t("What to show")}</dt><dd>${escape(post.proof)}</dd>` : ''}
      </dl>` : ''}
      ${reelURL(post.source) ? external(post.source, 'Source video') : ''}
      <div class="card-actions day-actions">
        <button class="button secondary" data-action="slot" data-value="${i}">${t(post.idea ? 'Build script prompt' : 'Add an idea')}</button>
        ${post.idea ? `<button class="text-button" data-action="cover-brief" data-value="${i}">${t("Create cover →")}</button>` : ''}
      </div>
    </article>`).join('')}</div>`;
}

function render() {
  const current = page();
  const studioName = data.profile.name || 'Reel Studio';
  document.querySelector('#studio-name').textContent = studioName;
  document.title = studioName;
  document.querySelector('#count').textContent = data.reels.length || '';
  document.querySelectorAll('nav a').forEach(link => {
    if (link.hash === '#' + current || current.startsWith(link.hash.slice(1) + '/')) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  workspace.innerHTML = (storageIssue ? `<p class="storage-warning" role="status">${t("Browser storage is unavailable. Changes may be lost on reload.")}</p>` : '') +
    ({
      discover: discoverView, library: libraryView, plan: planView,
      thumbnails: () => '<div id="thumbnail-studio"></div>',
      'thumbnails/photo-editor': () => '<div id="photo-editor"></div>'
    })[current]();
  if (current === 'thumbnails') {
    mountThumbnails(workspace.querySelector('#thumbnail-studio'), announce, pendingCover);
    pendingCover = undefined;
  }
  if (current === 'thumbnails/photo-editor') mountPhotoEditor(workspace.querySelector('#photo-editor'));
}

function field(label, name, value, { area = false, type = 'text', extra = '', limit = 1500 } = {}) {
  extra = extra.replace(/placeholder="([^"]+)"/g, (_, text) => `placeholder="${escape(t(text))}"`);
  return `<label>${t(label)}${area
    ? `<textarea name="${name}" rows="2" maxlength="${limit}" ${extra}>${escape(value)}</textarea>`
    : `<input name="${name}" value="${escape(value)}" type="${type}" ${extra}>`}</label>`;
}

function selectField(label, name, value, list) {
  return `<label>${t(label)}<select name="${name}">${selected(value, list)}</select></label>`;
}

function openDialog(title, form, body, buttons) {
  dialog.innerHTML = `<form id="${form}"><div class="dialog-header">
    <h2 id="editor-title">${t(title)}</h2><button type="button" class="remove" aria-label="${t("Close")}" data-action="close">×</button>
    </div><div class="dialog-body">${body}</div><p class="form-error" role="alert"></p>
    <div class="dialog-actions">${buttons}</div></form>`;
  dialog.showModal();
}

function editReel(reel = {}, existing = false) {
  openDialog(existing ? 'Edit reel analysis' : 'Save a reel', 'reel-form', `
    <input type="hidden" name="original" value="${existing ? escape(reel.url) : ''}">
    <input type="hidden" name="imported" value="${existing ? '' : escape(reelKey(reel.url) || '')}">
    ${field('Instagram video URL', 'url', reel.url, { type: 'url', extra: 'required' })}
    ${field('Title', 'title', reel.title, { extra: 'required maxlength="160"' })}
    <div class="form-grid">${field('Creator', 'creator', reel.creator, { extra: 'maxlength="40" placeholder="@username"' })}
    ${field('Date posted', 'published', reel.published, { type: 'date' })}
    ${selectField('Pillar', 'pillar', reel.pillar, pillars)}
    ${selectField('Language', 'language', reel.language || 'Unknown', languages)}
    ${selectField('Format', 'format', reel.format, ['Unclassified', ...formats])}
    ${selectField('Niche fit', 'fit', String(reel.fit ?? 'Unrated'), ['Unrated', '1', '2', '3', '4', '5'])}</div>
    <div class="form-grid metrics-form">${['views', 'likes', 'comments'].map(name =>
      field(name[0].toUpperCase() + name.slice(1), name, reel[name], {
        type: 'number', extra: 'min="0" max="9007199254740991" step="1" placeholder="Unknown"'
      })).join('')}</div>
    ${field('Opening hook', 'hook', reel.hook, { area: true })}
    ${field('What works', 'notes', reel.notes, { area: true })}
    ${field('Your original angle', 'angle', reel.angle, { area: true, extra: 'placeholder="What would you show from your own workflow?"' })}
    `, `${existing ? `<button class="text-button danger" type="button" data-action="delete" data-value="${escape(reelKey(reel.url))}">${t("Remove reel")}</button>` : ''}
    <button class="button primary">${t("Save reel")}</button>`);
}

function editSlot(index, suggestedReel) {
  const post = data.plans[session.week]?.[index] ?? blankPlan()[index];
  const suggested = suggestedReel ? {
    ...post, pillar: suggestedReel.pillar, source: suggestedReel.url,
    idea: post.idea || suggestedReel.angle || ''
  } : post;
  openDialog('Build a script prompt', 'slot-form', `
    <div class="script-builder">
      <section class="script-inputs" aria-label="${t("Prompt inputs")}">
        <input type="hidden" name="index" value="${index}">
        ${field('Reel idea', 'idea', suggested.idea, { area: true, limit: 450,
          extra: 'autofocus required placeholder="Show how I turn a rough idea into a script I can film."' })}
        <div class="form-grid">
          ${selectField('Length', 'duration', suggested.duration || scriptLengths[1], scriptLengths)}
          ${selectField('Language', 'spokenLanguage', suggested.spokenLanguage, scriptLanguages)}
        </div>
        ${field('Who is it for? (optional)', 'audience', suggested.audience, {
          extra: 'maxlength="160" placeholder="Beginners looking for practical tips"' })}
        ${field('What should viewers take away? (optional)', 'takeaway', suggested.takeaway, {
          extra: 'maxlength="240" placeholder="One step they can try on their next Reel"' })}
        ${field('What can you show? (optional)', 'proof', suggested.proof, { area: true,
          extra: 'placeholder="A real example, demo, screenshot, or before-and-after"' })}
        <details class="script-details">
          <summary>${t("Hooks, CTA, and reference")}</summary>
          <div class="script-inputs">
            ${field('Spanish hook', 'hook', suggested.hook)}
            ${field('English hook', 'english', suggested.english)}
            ${field('Call to action', 'cta', suggested.cta)}
            ${field('Source video URL', 'source', suggested.source, { extra: 'inputmode="url"' })}
            ${suggestedReel ? `<p class="micro">${t("Reference:")} ${escape(suggestedReel.title)}</p>` : ''}
          </div>
        </details>
        <details class="script-details">
          <summary>${t("Planner settings")}</summary>
          <div class="form-grid">
            ${selectField('Pillar', 'pillar', suggested.pillar, pillars)}
            ${selectField('Status', 'status', suggested.status, ['Draft', 'Ready to film', 'Filmed', 'Posted'])}
          </div>
        </details>
      </section>
      <section class="script-preview" aria-labelledby="script-preview-title">
        <h3 id="script-preview-title">${t("Prompt preview")}</h3>
        <p class="micro">${t("The prompt updates as you type. Paste it into your AI to generate a script.")}</p>
        <textarea id="script-output" aria-labelledby="script-preview-title" spellcheck="false"
          readonly placeholder="${t("Enter a Reel idea to start your prompt.")}"></textarea>
      </section>
    </div>
    `, `<p class="micro script-status" role="status"></p>
      <button class="button secondary script-save" type="submit">${t("Save idea")}</button>
      <button class="button primary script-copy" type="button" data-action="copy-script" disabled>${t("Copy prompt")}</button>`);
  updateScriptPreview(dialog.querySelector('#slot-form'));
}

function formValues(form) {
  return Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, value.trim()]));
}

function updateScriptPreview(form) {
  const output = form.querySelector('#script-output');
  output.value = scriptPrompt(formValues(form), data.profile);
  form.querySelector('[data-action="copy-script"]').disabled = !output.value;
  form.querySelector('.script-status').textContent = '';
}

async function copyScript() {
  const form = dialog.querySelector('#slot-form');
  const output = form.querySelector('#script-output');
  if (!output.value) return;
  if (!validSlot(formValues(form))) return;
  const status = form.querySelector('.script-status');
  try {
    await navigator.clipboard.writeText(output.value);
    status.textContent = t('Prompt copied.');
  } catch {
    output.focus();
    output.select();
    status.textContent = t('Prompt selected. Copy it with your keyboard or device menu.');
  }
}

function chooseSlot(reel) {
  openDialog('Use reel in weekly plan', 'choose-slot-form', `
    <p>${escape(reel.title)}</p>
    <p class="muted">${t("Week of")} ${dateLabel(session.week)}</p>
    <input type="hidden" name="source" value="${escape(reel.url)}">
    <label>${t("Posting day")}<select name="index">${slots.map(([, day], i) => `<option value="${i}">${t(day)}${data.plans[session.week]?.[i]?.idea ? t(' · existing brief') : ''}</option>`).join('')}</select></label>
    `, `<button class="button primary">${t("Build script prompt")}</button>`);
}

function exportPlan() {
  const plan = data.plans[session.week];
  if (!plan) return;
  const sections = plan.flatMap((post, index) => post.idea ? [[
    `## ${t(slots[index][1])} · ${shiftDate(session.week, slots[index][0])}`,
    post.idea, `${t('Pillar')}: ${t(post.pillar)}`, `${t('Status')}: ${t(post.status || 'Draft')}`,
    `${t('Spanish hook')}: ${post.hook || t('To write')}`, `${t('English hook')}: ${post.english || t('To write')}`,
    `${t('What to film')}: ${post.proof || t('To plan')}`, `CTA: ${post.cta || t('To write')}`,
    reelURL(post.source) ? `${t('Source video')}: ${post.source}` : '',
    `### ${t('Script prompt')}\n\n${scriptPrompt(post, data.profile)}`
  ].filter(Boolean).join('\n\n')] : []);
  const url = URL.createObjectURL(new Blob([`# ${t('Reel plan · Week of')} ${session.week}\n\n`, sections.join('\n\n'), '\n'], { type: 'text/markdown' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `reel-plan-${session.week}.md`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function fetchVideos(path, params, label) {
  session.loading = true;
  session.results = [];
  session.creatorStatus = 'Fetching videos for {label}…';
  session.creatorStatusValues = { label };
  render();
  try {
    const response = await fetch(path + '?' + new URLSearchParams(params));
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);
    session.results = result.reels;
    session.creatorStatus = result.reels.length
      ? 'Found {count} recent videos for {label}.' : 'Meta returned no recent videos for {label}.';
    session.creatorStatusValues = { label, count: result.reels.length };
  } catch (error) {
    session.results = [];
    session.creatorStatus = error.message || 'Unable to reach Meta.';
  } finally {
    session.loading = false;
    render();
  }
}

document.addEventListener('click', event => {
  const trigger = event.target.closest('[data-action]');
  if (!trigger) return;
  const { action, value } = trigger.dataset;
  const reel = data.reels.find(item => reelKey(item.url) === value);
  switch (action) {
    case 'profile':
      openDialog('Studio profile', 'profile-form', `
        ${field('Studio name', 'name', data.profile.name, { extra: 'maxlength="36" placeholder="Reel Studio"' })}
        ${field('Your niche', 'niche', data.profile.niche, { extra: 'maxlength="100" placeholder="Try easy recipes"' })}
        ${field('Writing voice', 'voice', data.profile.voice, { area: true, limit: 600 })}
        <p class="micro">${t('Your niche shapes search suggestions. All three fields appear in script prompts.')}</p>`,
        `<button class="button primary">${t('Save profile')}</button>`);
      break;
    case 'add': editReel(); break;
    case 'close': dialog.close(); break;
    case 'edit': if (reel) editReel(reel, true); break;
    case 'import': {
      const candidate = session.results.find(item => reelKey(item.url) === value);
      if (candidate) editReel(candidate);
      break;
    }
    case 'delete':
      if (reel && window.confirm(t('Remove this reel from the library?'))) {
        data.reels = data.reels.filter(item => item !== reel);
        dialog.close();
        changed('Reel removed.');
      }
      break;
    case 'query': {
      const input = document.querySelector('#search-form input');
      input.value = value;
      setQuery(value);
      break;
    }
    case 'fetch': fetchVideos('/api/creator', { handle: value }, '@' + value); break;
    case 'remove-creator':
      data.creators = data.creators.filter(handle => handle !== value);
      changed('Creator removed.');
      break;
    case 'use': if (reel) chooseSlot(reel); break;
    case 'slot': editSlot(Number(value)); break;
    case 'copy-script': copyScript(); break;
    case 'cover-brief': {
      const index = Number(value);
      const post = data.plans[session.week]?.[index];
      if (!post?.idea) break;
      pendingCover = {
        ...post, key: `${session.week}-${index}`,
        label: `${slots[index][1]} · ${shiftDate(session.week, slots[index][0])}`
      };
      location.hash = 'thumbnails';
      break;
    }
    case 'week':
      session.week = shiftDate(session.week, Number(value));
      render();
      document.querySelector(`[data-action="week"][data-value="${value}"]`)?.focus();
      break;
    case 'generate': {
      const existing = data.plans[session.week] ?? blankPlan();
      const missing = existing.some(post => !post.idea);
      if (!missing) { announce('All three posting slots have briefs.'); break; }
      const used = new Set(existing.map(post => reelKey(post.source)));
      const generated = draftPlan(data.reels.filter(reel => !used.has(reelKey(reel.url))), t, data.profile.niche);
      data.plans[session.week] = existing.map((post, i) => post.idea ? post : generated[i]);
      changed('Weekly draft saved.');
      break;
    }
    case 'export': exportPlan(); break;
  }
});

function setQuery(query) {
  session.query = query.trim();
  document.querySelector('#search-links').innerHTML = searchLinks();
  document.querySelector('#search-links a')?.focus();
}

function problem(message) {
  dialog.querySelector('.form-error').textContent = t(message);
}

function validSlot(post) {
  if (!post.idea) {
    problem('Enter a Reel idea.');
    return false;
  }
  if (post.source && !reelURL(post.source)) {
    problem('Enter a direct Instagram video URL for the source.');
    return false;
  }
  problem('');
  return true;
}

document.addEventListener('submit', event => {
  const form = event.target;
  if (!form.id) return;
  event.preventDefault();
  const fields = formValues(form);
  switch (form.id) {
    case 'profile-form':
      data.profile = fields;
      dialog.close();
      changed('Profile saved.');
      break;
    case 'search-form':
      setQuery(fields.query);
      if (session.query) window.open(searchURL(session.query), '_blank', 'noopener,noreferrer');
      break;
    case 'hashtag-form': {
      const tag = fields.tag.replace(/^#/, '');
      if (!/^[\p{L}\p{M}\p{N}_]{1,100}$/u.test(tag)) { announce('Enter one hashtag without spaces.'); break; }
      session.tag = fields.tag;
      fetchVideos('/api/hashtag', { tag }, '#' + tag);
      break;
    }
    case 'creator-form': {
      const handle = fields.handle.replace(/^@/, '').toLowerCase();
      if (!/^[a-z0-9._]{1,30}$/.test(handle)) { announce('Enter a valid Instagram username.'); break; }
      if (data.creators.includes(handle)) { announce('That creator is already on your watchlist.'); break; }
      data.creators.push(handle);
      changed('Creator added.');
      break;
    }
    case 'reel-form': {
      const { original, imported, ...values } = fields;
      const url = reelURL(values.url);
      if (!url) return problem('Enter a direct Instagram Reel or video post URL.');
      if (!values.title) return problem('Enter a title for the reel.');
      const duplicate = savedReel(url);
      if (duplicate && duplicate.url !== original) return problem('This video is already in your library.');
      const existing = original && savedReel(original);
      const candidate = session.results.find(item => reelKey(item.url) === imported && reelKey(url) === imported);
      const reel = {
        ...candidate, ...existing, ...values, url, creator: values.creator.replace(/^@/, ''),
        added: existing?.added || new Date().toISOString(), fit: Number(values.fit) || null
      };
      for (const key of ['views', 'likes', 'comments']) reel[key] = values[key] === '' ? null : Number(values[key]);
      if (existing) data.reels[data.reels.indexOf(existing)] = reel;
      else data.reels.unshift(reel);
      dialog.close();
      if (page() !== 'library') location.hash = 'library';
      changed('Reel saved to your library.');
      break;
    }
    case 'choose-slot-form':
      dialog.close();
      editSlot(Number(fields.index), savedReel(fields.source));
      break;
    case 'slot-form': {
      const { index, ...post } = fields;
      if (!validSlot(post)) return;
      post.source = reelURL(post.source);
      const plan = data.plans[session.week] ?? blankPlan();
      plan[Number(index)] = post;
      data.plans[session.week] = plan;
      dialog.close();
      if (page() !== 'plan') location.hash = 'plan';
      changed('Reel idea saved.');
      break;
    }
  }
});

document.addEventListener('input', event => {
  if (event.target.form?.id === 'slot-form' && event.target.name) {
    updateScriptPreview(event.target.form);
    problem('');
    return;
  }
  if (event.target.id !== 'filter') return;
  session.filter = event.target.value;
  document.querySelector('#reels').innerHTML = libraryCards();
});
document.addEventListener('change', event => {
  if (event.target.id === 'ui-language') {
    applyLanguage(event.target.value);
    return;
  }
  if (event.target.id !== 'sort') return;
  session.sort = event.target.value;
  document.querySelector('#reels').innerHTML = libraryCards();
});
window.addEventListener('hashchange', render);
applyLanguage(uiLanguage);
fetch('/api/status').then(response => response.json()).then(status => {
  session.connected = status.connected;
  if (session.connected && page() === 'discover') render();
}).catch(() => {});
