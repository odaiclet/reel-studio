import { t } from '../shared/i18n.mjs';
import { readImage } from '../thumbnails/thumbnail-art.mjs';
import { loadStudio, saveStudio } from '../thumbnails/thumbnail-storage.mjs';
import { usePhotoInCover } from '../thumbnails/thumbnails.mjs';

const storageKey = 'photo-editor';
const maxImage = 10 * 1024 * 1024;
const accepted = ['image/png', 'image/jpeg', 'image/webp'];
let state = { prompt: '', original: null, result: null, source: 'original' };
let busy = false;
let message = '';
let storageError = false;
let configured;
let activeView = () => {};
const ready = loadStudio(storageKey).then(saved => {
  if (saved) state = { ...state, ...saved };
}).catch(() => { storageError = true; });

const escape = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

function persist() {
  return saveStudio(state, storageKey).catch(() => {
    storageError = true;
    activeView();
  });
}

function dataURL(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read the image.'));
    reader.readAsDataURL(blob);
  });
}

async function readPhoto(file) {
  if (!accepted.includes(file.type) || file.size > maxImage) throw new Error('Choose a PNG, JPEG, or WebP image up to 10 MB.');
  const src = await dataURL(file);
  try {
    await readImage(src);
  } catch {
    throw new Error('This image could not be opened. Try a different photo.');
  }
  return { src, name: file.name };
}

function editedName(original) {
  const base = original?.name?.replace(/\.[^.]+$/, '').replace(/[^\p{L}\p{N}_-]+/gu, '-').slice(0, 70);
  return (base || 'photo') + '-edited.png';
}

function imagePanel(title, photo, placeholder) {
  return `<figure class="panel photo-figure"><figcaption>${t(title)}</figcaption>
    <div class="photo-image">
      ${photo ? `<img src="${escape(photo.src)}" alt="${t(title)}: ${escape(photo.name)}">`
        : `<p class="micro">${t(placeholder)}</p>`}
    </div>
  </figure>`;
}

export async function mountPhotoEditor(root) {
  await ready;
  if (!root.isConnected) return;
  activeView = () => { if (root.isConnected) render(); };

  function syncSubmit() {
    root.querySelector('[data-photo-action="generate"]').disabled =
      busy || !configured || !state[state.source] || !state.prompt.trim();
  }

  function status(text) {
    message = text;
    const node = root.querySelector('#photo-status');
    if (node) node.textContent = t(text);
  }

  function render() {
    root.innerHTML = `
      <header class="page-heading thumbnail-heading">
        <h1>${t("Photo editor")}</h1>
        <p class="intro">${t("Upload a photo and describe what you want to change.")}</p>
      </header>
      <div class="thumbnail-subnav" role="navigation" aria-label="${t("Thumbnail tools")}">
        <a href="#thumbnails">${t("Cover editor")}</a>
        <a href="#thumbnails/photo-editor" aria-current="page">${t("Photo editor")}</a>
      </div>
      <div class="photo-layout">
        <section class="panel photo-controls">
          <h2>${t("Edit instructions")}</h2>
          <div class="file-picker">
            <div class="file-picker-info">
              <span class="file-picker-title">${t("Original photo")}</span>
              <span class="micro file-picker-name">${state.original ? escape(state.original.name) : t('PNG, JPEG, or WebP · up to 10 MB')}</span>
            </div>
            <button type="button" class="button secondary" data-photo-action="pick-original" ${busy ? 'disabled' : ''}>${t(state.original ? 'Replace photo' : 'Upload photo')}</button>
            <input type="file" id="photo-original" accept="image/png,image/jpeg,image/webp" hidden ${busy ? 'disabled' : ''}>
          </div>
          ${state.result && state.original ? `<label>${t("Edit from")} <select id="photo-source" ${busy ? 'disabled' : ''}>
            <option value="original" ${state.source === 'original' ? 'selected' : ''}>${t("Original photo")}</option>
            <option value="result" ${state.source === 'result' ? 'selected' : ''}>${t("Latest edit")}</option>
          </select></label>` : ''}
          <form data-photo-form>
            <label>${t("What should change?")}
              <textarea name="prompt" rows="5" maxlength="2000" required ${busy ? 'disabled' : ''}
                placeholder="${t("Remove the items on the desk, soften the background, and keep my face and lighting the same.")}">${escape(state.prompt)}</textarea>
            </label>
            <button class="button primary" data-photo-action="generate" type="submit">${t(busy ? 'Generating…' : 'Generate edit')}</button>
            ${configured ? `<p class="micro">${t("Generate sends your selected photo and instructions to OpenAI.")}</p>` : ''}
          </form>
          ${configured === false ? `<details class="photo-setup" ${state.original || state.prompt ? 'open' : ''}>
            <summary>${t("Set up image generation")}</summary>
            <p class="micro">${t('Set {key} in Reel Studio’s {file} and restart the local server.', {
              key: '<code>OPENAI_API_KEY</code>', file: '<code>.env</code>'
            })}</p>
            <p class="micro">${t("You can also ask for the edit in this chat and import the resulting photo here.")}</p>
            <button type="button" class="text-button" data-photo-action="copy" ${state.prompt.trim() ? '' : 'disabled'}>${t("Copy edit instructions")}</button>
            <label class="cover-file">${t("Import an edited photo")}
              <input type="file" id="photo-result" accept="image/png,image/jpeg,image/webp" ${busy ? 'disabled' : ''}>
            </label>
          </details>` : ''}
          ${storageError ? `<p class="micro photo-warning">${t("Browser storage is unavailable. Download the result before closing this tab.")}</p>` : ''}
          <p id="photo-status" class="micro" role="status">${escape(t(message || (configured === undefined ? 'Checking image editor setup…' : '')))}</p>
        </section>
        <div class="photo-workspace">
          <div class="photo-comparison">
            ${imagePanel('Original', state.original, 'Your original photo will appear here.')}
            ${imagePanel('Edited photo', state.result, busy ? 'Creating your edited photo…' : 'Your edited photo will appear here.')}
          </div>
          ${state.result ? `<div class="card-actions photo-result-actions">
            <a class="button secondary" id="photo-download">${t("Download edited photo")}</a>
            <button class="button primary" data-photo-action="cover" ${busy ? 'disabled' : ''}>${t("Use as cover background")}</button>
          </div>` : ''}
        </div>
      </div>`;
    const download = root.querySelector('#photo-download');
    if (download) {
      download.href = state.result.src;
      download.download = state.result.name;
    }
    syncSubmit();
  }

  root.addEventListener('input', event => {
    if (event.target.name !== 'prompt') return;
    state.prompt = event.target.value;
    const copy = root.querySelector('[data-photo-action="copy"]');
    if (copy) copy.disabled = !state.prompt.trim();
    syncSubmit();
    persist();
  });

  root.addEventListener('change', async event => {
    const target = event.target;
    if (target.id === 'photo-source') {
      state.source = target.value;
      persist();
      return;
    }
    if (!['photo-original', 'photo-result'].includes(target.id) || !target.files[0] || busy) return;
    busy = true;
    target.disabled = true;
    if (target.id === 'photo-original') root.querySelector('[data-photo-action="pick-original"]').disabled = true;
    syncSubmit();
    try {
      const photo = await readPhoto(target.files[0]);
      if (target.id === 'photo-original') {
        state.original = photo;
        state.result = null;
        state.source = 'original';
      } else {
        state.result = photo;
        state.source = state.original ? 'original' : 'result';
      }
      message = target.id === 'photo-original' ? 'Photo ready.' : 'Edited photo imported.';
      await persist();
    } catch (error) {
      message = error.message;
    } finally {
      busy = false;
      activeView();
      const focus = target.id === 'photo-original' ? '[data-photo-action="pick-original"]' : '#photo-result';
      root.querySelector(focus)?.focus({ preventScroll: true });
    }
  });

  root.addEventListener('submit', async event => {
    if (!event.target.matches('[data-photo-form]')) return;
    event.preventDefault();
    const input = state[state.source];
    if (busy || !configured || !input || !state.prompt.trim()) return;
    busy = true;
    message = 'Generating your edit. You can return to this page while it runs.';
    render();
    try {
      const response = await fetch('/api/photo-edits', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: input.src, prompt: state.prompt.trim() })
      });
      if (!response.ok) {
        const failure = await response.json().catch(() => ({}));
        throw new Error(failure.error || 'The photo editor could not generate an image. Try again.');
      }
      const src = await dataURL(await response.blob());
      await readImage(src);
      state.result = { src, name: editedName(state.original ?? input) };
      message = 'Edited photo ready.';
      await persist();
    } catch (error) {
      message = error.message || 'The photo editor could not generate an image. Try again.';
    } finally {
      busy = false;
      activeView();
    }
  });

  root.addEventListener('click', async event => {
    const button = event.target.closest('[data-photo-action]');
    if (!button) return;
    if (button.dataset.photoAction === 'pick-original') {
      root.querySelector('#photo-original').click();
    } else if (button.dataset.photoAction === 'copy') {
      try {
        await navigator.clipboard.writeText(state.prompt.trim());
        status('Edit instructions copied.');
      } catch {
        status('Select the text in the instructions box to copy it.');
      }
    } else if (button.dataset.photoAction === 'cover' && state.result) {
      button.disabled = true;
      try {
        await usePhotoInCover(state.result.src, state.result.name);
        location.hash = 'thumbnails';
      } catch {
        status('The edited photo could not be saved to the current cover. Download it and try again.');
        button.disabled = false;
      }
    }
  });

  render();
  if (configured === undefined) {
    try {
      const response = await fetch('/api/status');
      if (!response.ok) throw new Error('Setup check failed.');
      configured = Boolean((await response.json()).photoEditingConfigured);
    } catch {
      configured = false;
      message = 'Could not check the photo editor connection. Reload to try again.';
    }
    if (root.isConnected) render();
  }
}
