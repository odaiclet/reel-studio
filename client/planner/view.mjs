import { t } from '../shared/i18n.mjs';
import { dateLabel, escape, external, header } from '../shared/ui.mjs';
import { reelURL } from '../library/reels.mjs';
import { blankPlan, shiftDate, slots, scriptPrompt } from './model.mjs';

export function planView(data, session) {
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

export function exportPlan(data, session) {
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
