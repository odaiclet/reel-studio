import { t } from '../shared/i18n.mjs';
import { width, height } from './thumbnail-art.mjs';
import { isOda } from './thumbnail-styles.mjs';
import { layerLabel, textLabels } from './thumbnail-layers.mjs';

const safe = value => String(value).replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const clamp = (value, max) => Math.round(Math.min(max, Math.max(0, value)));

export function createLayerEditor(root, draft, paint, persist) {
  let selected = '';
  let regions = [];
  let drag;
  let signature = '';
  const current = () => regions.find(region => region.id === selected);
  const dataFor = layer => {
    const cover = draft();
    if (!textLabels[layer.id]) return cover.layers.find(item => item.id === layer.id);
    cover.transforms ??= {};
    return cover.transforms[layer.id] ??= { x: layer.x, y: layer.y, scale: layer.scale, rotation: layer.rotation };
  };

  function select(id) {
    selected = id;
    paint(false);
  }

  function update(next) {
    regions = next;
    if (!current()) selected = '';
    const menu = root.querySelector('#cover-layer-menu');
    const fields = root.querySelector('#cover-layer-fields');
    if (!menu || !fields) return;
    const options = JSON.stringify(regions.map(layer => [layer.id, layerLabel(layer)]));
    if (options !== signature || !menu.options.length) {
      menu.innerHTML = `<option value="">${t("Select a layer")}</option>` + regions.map(layer =>
        `<option value="${safe(layer.id)}">${safe(layer.name ? layerLabel(layer) : t(layerLabel(layer)))}</option>`).join('');
      signature = options;
    }
    menu.value = selected;
    const layer = current();
    fields.hidden = !layer;
    if (!layer) {
      fields.replaceChildren();
      return;
    }
    const style = isOda(draft().layout);
    const canRotate = !style || !textLabels[layer.id];
    const key = layer.id + ':' + canRotate;
    if (fields.dataset.layer !== key || !fields.firstChild) {
      fields.dataset.layer = key;
      fields.innerHTML = `
        <div class="cover-pair">
          <label>${t("X position (px)")}<input type="number" min="0" max="${width}" data-layer-field="x"></label>
          <label>${t("Y position (px)")}<input type="number" min="0" max="${height}" data-layer-field="y"></label>
          <label>${t("Scale (%)")}<input type="number" min="25" max="220" data-layer-field="scale"></label>
          ${canRotate ? `<label>${t("Tilt (°)")}<input type="number" min="-45" max="45" data-layer-field="rotation"></label>` : ''}
        </div>
        ${['pill', 'note'].includes(layer.type) ? `<label>${t("Sticker text")}<input type="text" maxlength="40" data-layer-field="text"></label>` : ''}
        ${layer.type && !layer.image ? `<label>${t("Sticker color")}<select data-layer-field="tone"><option value="a">${t("Accent 1")}</option><option value="b">${t("Accent 2")}</option></select></label>` : ''}
        ${layer.image ? `<label class="cover-check"><input type="checkbox" data-layer-field="back"> ${t("Put behind the text")}</label>` : ''}
        ${textLabels[layer.id] ? `<button class="text-button" data-layer-action="reset">${t("Reset layer position and size")}</button>`
          : `<button class="text-button" data-layer-action="remove">${t("Remove layer")}</button>`}`;
    }
    for (const input of fields.querySelectorAll('[data-layer-field]')) {
      if (input === document.activeElement) continue;
      const value = layer[input.dataset.layerField];
      if (input.type === 'checkbox') input.checked = Boolean(value);
      else input.value = value ?? (input.dataset.layerField === 'scale' ? 100 : 0);
    }
  }

  function point(canvas, event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * width / rect.width,
      y: (event.clientY - rect.top) * height / rect.height
    };
  }

  root.addEventListener('pointerdown', event => {
    const canvas = event.target;
    if (canvas.id !== 'cover-canvas' || event.button !== 0) return;
    const p = point(canvas, event);
    const hit = [...regions].reverse().find(layer =>
      Math.abs(p.x - (layer.centerX ?? layer.x)) <= layer.w + 12 && Math.abs(p.y - layer.y) <= layer.h + 12);
    if (!hit) {
      select('');
      return;
    }
    select(hit.id);
    drag = { pointer: event.pointerId, x: p.x, y: p.y, startX: hit.x, startY: hit.y };
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(event.pointerId);
  });

  root.addEventListener('pointermove', event => {
    if (!drag || drag.pointer !== event.pointerId || !current()) return;
    const p = point(event.target, event);
    const data = dataFor(current());
    data.x = clamp(drag.startX + p.x - drag.x, width);
    data.y = clamp(drag.startY + p.y - drag.y, height);
    paint(false);
  });

  function endDrag(event) {
    if (drag?.pointer !== event.pointerId) return;
    drag = undefined;
    paint();
    persist();
  }
  root.addEventListener('pointerup', endDrag);
  root.addEventListener('pointercancel', endDrag);
  root.addEventListener('lostpointercapture', endDrag);

  root.addEventListener('keydown', event => {
    if (event.target.id !== 'cover-canvas' || !current()) return;
    const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const delta = directions[event.key];
    if (!delta) return;
    event.preventDefault();
    const data = dataFor(current());
    const step = event.shiftKey ? 24 : 4;
    data.x = clamp(data.x + delta[0] * step, width);
    data.y = clamp(data.y + delta[1] * step, height);
    paint();
    persist();
  });

  root.addEventListener('input', event => {
    const { layerField: field } = event.target.dataset;
    const layer = current();
    if (!field || !layer) return;
    const input = event.target;
    if (input.type === 'number' && (!input.validity.valid || input.value === '')) return;
    dataFor(layer)[field] = input.type === 'checkbox' ? input.checked : input.type === 'number' ? Number(input.value) : input.value;
    paint();
    persist();
  });

  root.addEventListener('change', event => {
    if (event.target.id === 'cover-layer-menu') select(event.target.value);
    if (event.target.dataset.layerField && event.target.type === 'number' && current()) {
      const input = event.target;
      if (input.value === '' || !input.validity.valid) input.value = current()[input.dataset.layerField];
    }
  });

  root.addEventListener('click', event => {
    const action = event.target.closest('[data-layer-action]')?.dataset.layerAction;
    if (!action || !current()) return;
    if (action === 'reset') {
      delete draft().transforms?.[selected];
    } else {
      draft().layers = draft().layers.filter(layer => layer.id !== selected);
      selected = '';
    }
    paint();
    persist();
    root.querySelector('#cover-layer-menu')?.focus();
  });

  return { update, select, selected: () => selected };
}
