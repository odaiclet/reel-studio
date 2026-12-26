import { t } from '../shared/i18n.mjs';
import { width, height, defaultBrand, layouts, fonts, drawCover, readImage, resizeImage, imageColors } from './thumbnail-art.mjs';
import { loadStudio, saveStudio } from './thumbnail-storage.mjs';
import { createLayerEditor } from './thumbnail-editor.mjs';
import {
  covers, palettes, subtitleStyles, stickerTypes, assetTypes, isOda, getPalette, makeSticker,
  templateStickers, layoutForBrief, styleNote, cream
} from './thumbnail-styles.mjs';

let studio = { brand: { ...defaultBrand }, references: [], drafts: {}, active: 'standalone' };
let storeError = false;
const ready = loadStudio().then(saved => {
  if (!saved) return;
  studio = saved;
  if (studio.brand.name === 'Tierra AI') studio.brand.name = defaultBrand.name;
}).catch(() => { storeError = true; });
const safe = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const option = (value, title, current) =>
  `<option value="${safe(value)}" ${current === value ? 'selected' : ''}>${safe(t(title))}</option>`;
const input = (label, name, value, max, placeholder = '') => `<label>${t(label)}
  <input data-draft="${name}" value="${safe(value)}" maxlength="${max}" placeholder="${safe(t(placeholder))}">
</label>`;
const range = (label, name, value, min = 0, max = 100) => `<label>${t(label)}
  <input type="range" data-draft="${name}" min="${min}" max="${max}" value="${value}">
</label>`;
const fontOptions = current => Object.entries(fonts).map(([key, font]) => option(key, font[0], current)).join('');
const draft = () => studio.drafts[studio.active] ??= newDraft();

export async function usePhotoInCover(photo, photoName) {
  await ready;
  const current = draft();
  const next = { ...current, photo, photoName, photoX: 50, photoY: 50, zoom: 100, shade: 0, odaPhoto: true };
  await saveStudio({ ...studio, drafts: { ...studio.drafts, [studio.active]: next } });
  studio.drafts[studio.active] = next;
}

function newDraft(brief) {
  const layout = brief ? layoutForBrief(brief.pillar) : 'oda-1';
  const palette = brief ? (studio.lastPalette ?? 0) % palettes.length + 1 : 1;
  if (brief || !studio.lastPalette) studio.lastPalette = palette;
  return {
    title: brief ? (brief.hook || brief.idea).slice(0, 100) : t('My next idea'),
    keyword: brief ? '' : 'idea', subtitle: (brief?.english || '').slice(0, 96),
    layout, palette, subStyle: 2, font: '', position: 'middle', layers: templateStickers(layout),
    showBrand: !brief, photo: '', photoX: 50, photoY: 50, zoom: 100, shade: 0
  };
}

function persist() {
  saveStudio(studio).catch(() => {
    storeError = true;
    const status = document.querySelector('#cover-status');
    if (status) status.textContent = t('Browser storage is unavailable. Export the PNG before leaving.');
  });
}

export async function mountThumbnails(root, announce, brief) {
  await ready;
  if (!root.isConnected) return;
  if (brief) {
    studio.active = brief.key;
    studio.drafts[brief.key] ??= newDraft(brief);
    studio.drafts[brief.key].label = brief.label;
    persist();
  }

  let picture = null;
  let logo = null;
  let photoVersion = 0;
  let logoVersion = 0;
  let showCrop = true;
  const assets = new Map();
  const guideFonts = Promise.all([
    document.fonts.load('700 120px "Oda DynaPuff"'), document.fonts.load('700 82px "Oda Caveat"')
  ]);
  const preview = () => root.querySelector('#cover-canvas');
  const paint = (samples = true) => {
    if (preview()) {
      const active = draft();
      const regions = drawCover(preview(), studio.brand, active, picture, logo, assets, editor.selected());
      editor.update(regions);
      preview().setAttribute('aria-label', t('Cover preview') + (active.title.trim() ? ': ' + active.title : ''));
      root.querySelector('[data-cover-action="download"]').disabled = !(active.title.trim() || active.keyword?.trim() || active.photo || active.layers?.length);
      if (samples) paintSamples();
    }
  };
  const editor = createLayerEditor(root, draft, paint, persist);
  async function loadAssets(current = draft()) {
    await Promise.all((current.layers ?? []).filter(layer => layer.image && !assets.has(layer.image)).map(async layer => {
      try {
        assets.set(layer.image, await readImage(layer.image));
      } catch {
        if (root.isConnected && current === draft()) announce('Could not open an uploaded asset.');
      }
    }));
    if (root.isConnected && current === draft()) paint();
  }
  async function loadPhoto() {
    const version = ++photoVersion;
    const source = draft().photo;
    picture = null;
    if (source) {
      try {
        const img = await readImage(source);
        if (version !== photoVersion) return;
        picture = img;
      } catch {
        if (version === photoVersion && root.isConnected) announce('Could not preview the cover photo.');
      }
    }
    if (version === photoVersion) paint();
  }
  async function loadLogo() {
    const version = ++logoVersion;
    const source = studio.brand.logo;
    logo = null;
    if (source) {
      try {
        const img = await readImage(source);
        if (version !== logoVersion) return;
        logo = img;
      } catch {
        if (version === logoVersion && root.isConnected) announce('Could not preview the brand logo.');
      }
    }
    if (version === logoVersion) paint();
  }

  function paintSamples() {
    const current = draft();
    root.querySelectorAll('canvas[data-sample]').forEach((canvas, i) => {
      const layout = covers[i];
      drawCover(canvas, studio.brand, {
        ...current, title: current.title.trim() ? current.title : t('My next idea'),
        keyword: current.keyword || '', layout: layout.id, transforms: {}
      }, picture, logo, assets);
    });
  }

  function updateSelected() {
    const current = draft();
    root.querySelectorAll('[data-cover-action="layout"]').forEach(button =>
      button.setAttribute('aria-pressed', String(button.dataset.value === current.layout)));
    const notes = root.querySelector('#cover-style-note');
    if (notes) notes.textContent = styleNote(current);
    const palette = getPalette(current.palette);
    root.querySelectorAll('[data-swatch]').forEach(swatch => {
      swatch.style.backgroundColor = { main: cream, a: palette.a, b: palette.b }[swatch.dataset.swatch];
    });
  }

  function render() {
    const current = draft();
    const brand = studio.brand;
    const guide = covers.find(cover => cover.id === current.layout);
    root.innerHTML = `
      <header class="page-heading thumbnail-heading">
        <h1>${t("Thumbnail studio")}</h1>
        <p class="intro">${t("Build a Reel cover using style presets, your photos, and movable layers.")}</p>
      </header>
      <div class="thumbnail-subnav" role="navigation" aria-label="${t("Thumbnail tools")}">
        <a href="#thumbnails" aria-current="page">${t("Cover editor")}</a>
        <a href="#thumbnails/photo-editor">${t("Photo editor")}</a>
      </div>
      <div class="cover-toolbar">
        <label>${t("Cover draft")} <select id="cover-draft">
          ${option('standalone', 'Standalone cover', studio.active)}
          ${Object.entries(studio.drafts).filter(([key]) => key !== 'standalone')
            .map(([key, value]) => {
              const [day, date] = (value.label || key).split(' · ');
              return option(key, date ? `${t(day)} · ${date}` : day, studio.active);
            }).join('')}
        </select></label>
        <button class="button primary" data-cover-action="download">${t("Download PNG")}</button>
      </div>
      <p id="cover-status" class="micro" role="status">${storeError ? t('Browser storage is unavailable. Export the PNG before leaving.') : ''}</p>
      <div class="cover-layout">
        <section class="panel cover-panel cover-background">
          <h2>${t("Background photo")}</h2>
          <div class="file-picker">
            ${current.photo ? `<img class="file-picker-preview" src="${safe(current.photo)}" alt="">` : ''}
            <span class="micro file-picker-name">${current.photo ? safe(current.photoName || t('Background photo loaded')) : t('Use a portrait photo or still.')}</span>
            <button class="button secondary" type="button" data-cover-action="pick-photo">${t(current.photo ? 'Replace photo' : 'Upload photo')}</button>
            <input id="cover-photo" type="file" accept="image/*" hidden>
          </div>
          <div class="cover-photo-options" ${current.photo ? '' : 'hidden'}>
            <div class="cover-pair">${range('Horizontal focus', 'photoX', current.photoX)}${range('Vertical focus', 'photoY', current.photoY)}
              ${range('Zoom', 'zoom', current.zoom, 100, 200)}${range('Darken photo', 'shade', current.shade, 0, 85)}</div>
            <button class="text-button" data-cover-action="remove-photo">${t("Remove photo")}</button>
          </div>
        </section>
        <div class="cover-preview">
          <div class="cover-preview-top"><h2>${t("Live preview")}</h2><span>1080 × 1920</span></div>
          <div class="cover-frame ${showCrop ? 'show-crop' : ''}">
            <canvas id="cover-canvas" width="${width}" height="${height}" tabindex="0"
              aria-describedby="cover-drag-hint"></canvas>
            <div class="cover-crop" aria-hidden="true"></div>
          </div>
          <label class="cover-guide"><input id="cover-guide" type="checkbox" ${showCrop ? 'checked' : ''}> ${t("Show center crop guide")}</label>
          <p class="cover-drag-hint" id="cover-drag-hint">${t("Drag a layer to move it. You can also select a layer and use the arrow keys or position controls.")}</p>
          <section class="cover-layer-tools" aria-labelledby="cover-layers-title">
            <h2 id="cover-layers-title">${t("Layers")}</h2>
            <label>${t("Selected layer")} <select id="cover-layer-menu"></select></label>
            <div id="cover-layer-fields" class="cover-layer-fields" hidden></div>
          </section>
        </div>
        <div class="panel cover-controls">
          <section class="cover-panel">
            <h2>${t("Cover style")}</h2>
            <label>${t("Cover style")} <select data-draft="layout">
              <optgroup label="${t("Style presets")}">${covers.map(cover => option(cover.id, `${cover.id.at(-1)} · ${t(cover.label)}`, current.layout)).join('')}</optgroup>
              <optgroup label="${t("Earlier layouts")}">${layouts.filter(layout => !isOda(layout.id)).map(layout => option(layout.id, layout.label, current.layout)).join('')}</optgroup>
            </select></label>
            ${guide ? `<p class="micro">${t(guide.hint)}</p>
              <div class="cover-pair cover-style-fields">
                <label>${t("Palette")} <select data-draft="palette">${palettes.map(palette =>
                  option(String(palette.id), `${palette.id} · ${t(palette.label)}`, String(getPalette(current.palette).id))).join('')}</select></label>
                <label>${t("Subtitle style")} <select data-draft="subStyle">${subtitleStyles.map(style =>
                  option(String(style.id), `${style.id} · ${t(style.label)}`, String(current.subStyle || 2))).join('')}</select></label>
              </div>
              <div class="cover-style-details">
                <span class="cover-style-swatches" aria-label="${t("Cream, Accent 1 and Accent 2")}"><i data-swatch="main"></i><i data-swatch="a"></i><i data-swatch="b"></i></span>
                <code id="cover-style-note"></code>
                <button class="text-button" data-cover-action="copy-style">${t("Copy notes")}</button>
              </div>` : `<div class="cover-pair">
                <label>${t("Title position")} <select data-draft="position">
                  ${['top', 'middle', 'bottom'].map(pos => option(pos, pos[0].toUpperCase() + pos.slice(1), current.position)).join('')}
                </select></label>
                <label>${t("Title font")} <select data-draft="font">${option('', 'Brand font', current.font)}${fontOptions(current.font)}</select></label>
              </div>`}
          </section>
          <section class="cover-panel">
            <h2>${t("Cover text")}</h2>
            <label>${t("Headline")} <textarea data-draft="title" rows="2" maxlength="100">${safe(current.title)}</textarea></label>
            ${guide ? input('Key word or phrase', 'keyword', current.keyword, 36, 'Pull a short phrase from the headline') : ''}
            ${guide ? input('Spanish subtitle (optional)', 'caption', current.caption, 96, 'Add a separate Spanish caption near the bottom') : ''}
            ${guide && Number(current.subStyle || 2) === 2 ? input('Spanish subtitle highlight', 'captionKeyword', current.captionKeyword, 26, 'One word from the Spanish subtitle') : ''}
            ${input('English line', 'subtitle', current.subtitle, 96, 'English translation')}
            <label class="cover-check"><input type="checkbox" data-draft="showBrand" ${current.showBrand ? 'checked' : ''}> ${t("Show brand name and logo")}</label>
          </section>
          <section class="cover-panel">
            <h2>${t("Stickers & assets")}</h2>
            <div class="chips">${Object.entries(stickerTypes).map(([type, label]) =>
              `<button class="chip" data-cover-action="sticker" data-value="${type}">＋ ${t(label)}</button>`).join('')}</div>
            <label>${t("Asset type")} <select id="cover-asset-type">
              ${Object.entries(assetTypes).map(([type, label]) => option(type, label, 'image')).join('')}
            </select></label>
            <label class="cover-file">${t("Upload asset")} <input id="cover-asset" type="file" accept="image/*"></label>
          </section>
          <section class="cover-panel">
            <div class="cover-section-title"><h2>${t("Brand kit")}</h2><button class="text-button" data-cover-action="reset-brand">${t("Reset")}</button></div>
            <label>${t("Brand name")} <input data-brand="name" value="${safe(brand.name)}" maxlength="32"></label>
            <div class="cover-colors">${[['background', 'Background'], ['accent', 'Accent'], ['ink', 'Text']].map(([key, label]) =>
              `<label><input type="color" data-brand="${key}" value="${safe(brand[key])}"><span>${t(label)}</span></label>`).join('')}</div>
            <label>${t("Brand font")} <select data-brand="font">${fontOptions(brand.font)}</select></label>
            <label class="cover-file">${t("Brand logo")} <input id="cover-logo" type="file" accept="image/*"></label>
            <button class="text-button" data-cover-action="remove-logo" ${brand.logo ? '' : 'hidden'}>${t("Remove logo")}</button>
          </section>
        </div>
      </div>
      <section class="panel cover-panel cover-board">
        <div class="cover-section-title"><h2>${t("Inspiration board")}</h2>
          <label class="cover-file">${t("Add a reference")} <input id="cover-reference" type="file" accept="image/*"></label>
        </div>
        <div class="cover-samples">
          ${covers.map(layout => `<button type="button" class="cover-template" data-cover-action="layout" data-value="${layout.id}" aria-pressed="false">
            <canvas width="126" height="224" data-sample="${layout.id}" aria-hidden="true"></canvas><span>${t(layout.label)}</span>
          </button>`).join('')}
        </div>
        ${studio.references.length ? `<div class="cover-references">${studio.references.map(ref => `<article>
          <img src="${safe(ref.image)}" alt="${safe(ref.name)}">
          <label>${t("Style notes")} <textarea rows="2" maxlength="220" data-reference="${safe(ref.id)}" placeholder="${t("What would you borrow?")}">${safe(ref.notes)}</textarea></label>
          <div class="card-actions">
            <button class="button secondary" data-cover-action="colors" data-value="${safe(ref.id)}">${t("Use colors")}</button>
            <button class="text-button" data-cover-action="remove-reference" data-value="${safe(ref.id)}" aria-label="${safe(t('Remove reference {name}', { name: ref.name }))}">${t("Remove")}</button>
          </div>
        </article>`).join('')}</div>` : ''}
      </section>`;
    paint();
    updateSelected();
  }

  function applyLayout(value) {
    const layout = layouts.find(item => item.id === value);
    const current = draft();
    if (current.layout === value) return;
    current.layout = layout.id;
    current.font = layout.font || '';
    current.layers = [...(current.layers ?? []).filter(layer => !layer.template), ...templateStickers(value)];
    if (isOda(value)) {
      current.palette ??= 1;
      current.subStyle ??= 2;
      if (current.photo && !current.odaPhoto) current.shade = 0;
      current.odaPhoto = true;
    }
    render();
    persist();
  }

  root.addEventListener('input', event => {
    const target = event.target;
    if (target.dataset.draft === 'layout') {
      applyLayout(target.value);
      root.querySelector('[data-draft="layout"]').focus();
    } else if (target.dataset.draft) {
      const field = target.dataset.draft;
      draft()[field] = target.type === 'checkbox' ? target.checked
        : target.type === 'range' ? Number(target.value) : target.value;
      if (field === 'palette') studio.lastPalette = Number(target.value);
      if (field === 'position') {
        delete draft().transforms?.title;
        delete draft().transforms?.english;
      }
      if (field === 'subStyle') {
        render();
        root.querySelector('[data-draft="subStyle"]').focus();
      } else {
        paint();
        updateSelected();
      }
      persist();
    } else if (target.dataset.brand) {
      studio.brand[target.dataset.brand] = target.value;
      paint();
      persist();
    } else if (target.dataset.reference) {
      const ref = studio.references.find(item => item.id === target.dataset.reference);
      if (ref) { ref.notes = target.value; persist(); }
    }
  });

  root.addEventListener('change', async event => {
    const target = event.target;
    if (target.id === 'cover-guide') {
      showCrop = target.checked;
      root.querySelector('.cover-frame').classList.toggle('show-crop', showCrop);
    } else if (target.id === 'cover-draft') {
      studio.active = target.value;
      picture = null;
      editor.select('');
      render();
      loadPhoto();
      loadAssets();
      persist();
      root.querySelector('#cover-draft').focus();
    } else if (['cover-photo', 'cover-reference', 'cover-logo', 'cover-asset'].includes(target.id) && target.files[0]) {
      const current = draft();
      const file = target.files[0];
      const photo = target.id === 'cover-photo';
      const brandLogo = target.id === 'cover-logo';
      const assetType = target.id === 'cover-asset' ? root.querySelector('#cover-asset-type').value : '';
      if (!photo && !brandLogo && !assetType && studio.references.length >= 12) {
        target.value = '';
        announce('The board holds 12 references. Remove one to add another.');
        return;
      }
      target.disabled = true;
      const picker = photo ? root.querySelector('[data-cover-action="pick-photo"]') : null;
      if (picker) picker.disabled = true;
      try {
        const image = await resizeImage(file, photo ? 2600 : brandLogo ? 480 : assetType ? 1400 : 780);
        if (photo) {
          Object.assign(current, {
            photo: image, photoName: file.name, photoX: 50, photoY: 50, zoom: 100, shade: isOda(current.layout) ? 0 : 30,
            odaPhoto: isOda(current.layout)
          });
        } else if (assetType) {
          const cutoutY = current.layout === 'oda-2' ? 1100 : 1290;
          const asset = { id: crypto.randomUUID(), type: assetType, image, name: file.name, x: 540,
            y: assetType === 'cutout' ? cutoutY : assetType === 'demo' ? 1330 : 1070,
            scale: 100, rotation: assetType === 'image' ? -8 : 0 };
          (current.layers ??= []).push(asset);
          persist();
          await loadAssets(current);
          if (root.isConnected && current === draft()) editor.select(asset.id);
          return;
        } else if (brandLogo) {
          studio.brand.logo = image;
        } else {
          studio.references.push({ id: crypto.randomUUID(), name: file.name, image, notes: '' });
        }
        persist();
        if (root.isConnected) {
          render();
          if (photo) await loadPhoto();
          if (brandLogo) await loadLogo();
          const focus = photo ? '[data-cover-action="pick-photo"]' : '#' + target.id;
          root.querySelector(focus)?.focus({ preventScroll: photo });
        }
      } catch (error) {
        if (root.isConnected) announce(error.message || 'Could not open the image.');
      } finally {
        target.disabled = false;
        target.value = '';
        if (picker) picker.disabled = false;
      }
    }
  });

  root.addEventListener('click', async event => {
    const button = event.target.closest('[data-cover-action]');
    if (!button) return;
    const { coverAction, value } = button.dataset;
    switch (coverAction) {
      case 'pick-photo':
        root.querySelector('#cover-photo').click();
        break;
      case 'layout':
        applyLayout(value);
        root.querySelector(`[data-cover-action="layout"][data-value="${value}"]`)?.focus();
        break;
      case 'copy-style':
        try {
          await navigator.clipboard.writeText(styleNote(draft()));
          announce('Style notes copied.');
        } catch {
          announce('Copy the style notes from the style panel.');
        }
        break;
      case 'sticker': {
        const layers = draft().layers ??= [];
        const count = layers.filter(layer => layer.type === value && !layer.template).length;
        const layer = makeSticker(value, { x: 540 + 60 * (count % 4), y: 1140 + 64 * (count % 4) });
        layers.push(layer);
        paint();
        editor.select(layer.id);
        persist();
        root.querySelector('#cover-layer-menu').focus({ preventScroll: true });
        break;
      }
      case 'remove-photo':
        draft().photo = '';
        delete draft().photoName;
        ++photoVersion;
        picture = null;
        render();
        persist();
        root.querySelector('[data-cover-action="pick-photo"]').focus();
        break;
      case 'remove-logo':
        delete studio.brand.logo;
        ++logoVersion;
        logo = null;
        render();
        persist();
        root.querySelector('#cover-logo').focus();
        break;
      case 'reset-brand':
        Object.assign(studio.brand, defaultBrand);
        render();
        persist();
        root.querySelector('[data-cover-action="reset-brand"]').focus();
        break;
      case 'remove-reference':
        studio.references = studio.references.filter(item => item.id !== value);
        render();
        persist();
        root.querySelector('#cover-reference').focus();
        break;
      case 'colors': {
        const ref = studio.references.find(item => item.id === value);
        try {
          const palette = imageColors(await readImage(ref.image));
          Object.assign(studio.brand, palette);
          persist();
          if (root.isConnected) {
            render();
            root.querySelector('[data-brand="background"]').focus();
            announce('Reference colors applied to the brand kit.');
          }
        } catch {
          if (root.isConnected) announce('Could not read colors from the reference.');
        }
        break;
      }
      case 'download': {
        button.disabled = true;
        const current = structuredClone(draft());
        const brand = { ...studio.brand };
        try {
          const [exportPhoto, exportLogo, exportAssets] = await Promise.all([
            current.photo ? readImage(current.photo) : null, brand.logo ? readImage(brand.logo) : null,
            Promise.all((current.layers ?? []).filter(layer => layer.image).map(async layer =>
              [layer.image, assets.get(layer.image) ?? await readImage(layer.image)])),
            guideFonts
          ]);
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          drawCover(canvas, brand, current, exportPhoto, exportLogo, new Map(exportAssets));
          const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
          if (!blob) throw new Error('Empty image.');
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          const name = (current.title || current.keyword || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
            .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64);
          link.download = (name || 'reel') + '-cover.png';
          link.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        } catch {
          if (root.isConnected) announce('The PNG could not be exported. Check the selected images and try again.');
        } finally {
          if (root.isConnected) paint(false);
        }
        break;
      }
    }
  });

  render();
  guideFonts.then(() => { if (root.isConnected) paint(); }).catch(() => {
    if (root.isConnected) announce('The style-guide fonts could not be loaded.');
  });
  loadPhoto();
  loadLogo();
  loadAssets();
}
