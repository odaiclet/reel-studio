import { t } from './i18n.mjs';

export const escape = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
export const external = (url, label, cls = '') =>
  `<a class="${cls}" href="${escape(url)}" target="_blank" rel="noopener noreferrer">${escape(t(label))} ↗</a>`;
export const selected = (value, list) => list.map(option =>
  `<option value="${escape(option)}" ${option === value ? 'selected' : ''}>${escape(t(option))}</option>`).join('');

export function header(title, description) {
  return `<header class="page-heading"><h1>${t(title)}</h1><p class="intro">${t(description)}</p></header>`;
}


export let number;
let date;
export const dateLabel = iso => date.format(new Date(iso + 'T12:00:00Z'));

export function setFormats(uiLanguage) {
  const locale = uiLanguage === 'es' ? 'es-US' : 'en-US';
  number = new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 });
  date = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', timeZone: 'UTC' });
}
