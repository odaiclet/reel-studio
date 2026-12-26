import { t, uiLanguage, setLanguage } from './shared/i18n.mjs';
import { dateLabel, escape, selected, setFormats } from './shared/ui.mjs';
import { discoverView, searchLinks, searchURL } from './discovery/view.mjs';
import { pillars, currentPillar, formats, languages, reelURL, reelKey } from './library/reels.mjs';
import { libraryCards, libraryView } from './library/view.mjs';
import { blankPlan, slots, draftPlan, scriptPrompt, scriptLengths, scriptLanguages, monday, shiftDate } from './planner/model.mjs';
import { planView, exportPlan } from './planner/view.mjs';
import { mountThumbnails } from './thumbnails/thumbnails.mjs';
import { mountPhotoEditor } from './photo-editor/photo-editor.mjs';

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
const page = () => ['library', 'plan', 'thumbnails', 'thumbnails/photo-editor'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'discover';
const savedReel = url => data.reels.find(reel => reelKey(reel.url) === reelKey(url));
let pendingCover;

let noticeTimer;
function applyLanguage(value) {
  setLanguage(value);
  setFormats(uiLanguage);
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
      discover: () => discoverView(data, session, savedReel),
      library: () => libraryView(data, session),
      plan: () => planView(data, session),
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
    case 'export': exportPlan(data, session); break;
  }
});

function setQuery(query) {
  session.query = query.trim();
  document.querySelector('#search-links').innerHTML = searchLinks(session);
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
  document.querySelector('#reels').innerHTML = libraryCards(data, session);
});
document.addEventListener('change', event => {
  if (event.target.id === 'ui-language') {
    applyLanguage(event.target.value);
    return;
  }
  if (event.target.id !== 'sort') return;
  session.sort = event.target.value;
  document.querySelector('#reels').innerHTML = libraryCards(data, session);
});
window.addEventListener('hashchange', render);
applyLanguage(uiLanguage);
fetch('/api/status').then(response => response.json()).then(status => {
  session.connected = status.connected;
  if (session.connected && page() === 'discover') render();
}).catch(() => {});
