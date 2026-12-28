// The Decades view, as markup: when in the year, how large and from what cause, one row per period. The sums come from core.mjs.
import { t } from './i18n.js?v=0.6.0';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const share = (list, i) => { const all = list.reduce((a, b) => a + b, 0); return all ? list[i] / all : 0; };

// rows: [{ label, sums, seen, length, worst: [year, share] | null }], seen = years with records in the source.
// kit: { m, span, month, cause, percent, mean, monthName, initial, sizes, causes, order, facts, notes, when, narrow }
export function decades(rows, kit) {
  const { m, percent } = kit, high = Math.max(...rows.flatMap(r => r.sums.month[m].map((_, k) => share(r.sums.month[m], k))), 1e-9);
  const row = (r, j, body, under = '') => `<div class="dec${kit.span === j ? ' on' : ''}"><button type="button" class="dec-name" data-span="${j}" data-at="n${j}" aria-pressed="${kit.span === j}"><b>${r.label}</b>${under}</button>${body}</div>`;
  const empty = r => `<p class="aside none">${esc(r.seen ? t('Nothing in this selection.') : t('no records'))}</p>`;
  const season = rows.map((r, j) => {
    const list = r.sums.month[m], top = list.indexOf(Math.max(...list)), some = list.some(Boolean);
    const under = (r.seen ? `<small>${esc(t('{value} a year', { value: kit.mean(r) }))}</small>` : '') + (r.worst ? `<small>${esc(t('{year} alone: {share}', { year: r.worst[0], share: percent(r.worst[1]) }))}</small>` : '') + (r.seen && r.seen < r.length ? `<small>${esc(t('{n} of {all} years', { n: r.seen, all: r.length }))}</small>` : '');
    return row(r, j, !some ? empty(r) : `<div class="months">${Array.from(list, (_, k) => {
      const part = share(list, k), on = kit.month === k && (kit.span === null || kit.span === j), text = `${kit.monthName(k)}, ${r.label}: ${percent(part)}`;
      return `<button type="button" data-span="${j}" data-month="${k}" data-at="m${j}-${k}" aria-pressed="${on}" aria-label="${esc(text)}" data-tip="${esc(text)}|${esc(kit.mean(r, list[k]))}">${k === top ? `<em>${percent(part)}</em>` : ''}<i style="height:${(part / high * 44).toFixed(1)}px"></i></button>`;
    }).join('')}</div>`, under);
  }).join('');
  const stack = (field, names, order, kind) => rows.map((r, j) => {
    const list = r.sums[field][m];
    return row(r, j, !list.some(Boolean) ? empty(r) : `<div class="stack">${order.filter(i => list[i]).map(i => {
      const part = share(list, i), text = `${names[i]}, ${r.label}: ${percent(part)}`, on = kind === 'cause' && kit.cause === i;
      return `<button type="button" class="${kind[0]}${i}${on ? ' on' : ''}" ${kind === 'cause' ? `data-cause="${i}" aria-pressed="${on}"` : `data-span="${j}"`} data-at="${kind[0]}${j}-${i}" style="flex-grow:${(part * 1000).toFixed(1)}" aria-label="${esc(text)}" data-tip="${esc(text)}|${esc(kit.mean(r, list[i]))}">${part >= (kit.narrow ? .135 : .095) ? percent(part) : ''}</button>`;
    }).join('')}</div>`);
  }).join('');
  const key = (names, order, kind) => `<p class="aside key">${order.map(i => `<span><i class="${kind}${i}"></i>${esc(names[i])}</span>`).join('')}</p>`;
  const sizes = kit.sizes.map((_, i) => i), when = kit.when ? ` · ${esc(kit.when)}` : '';
  return `<section><h3>${t('Time of year')}</h3><p class="aside">${esc(m === 'ha' ? t('Share of the hectares of each period burnt in each month.') : t('Share of the fires of each period in each month.'))} ${esc(kit.facts.season)}</p>${season}
      <div class="dec foot"><span></span><div class="months">${Array.from({ length: 12 }, (_, k) => `<span>${esc(kit.initial(k))}</span>`).join('')}</div></div></section>
    <section><h3>${t('Size of the fires')}${when}</h3><p class="aside">${esc(m === 'ha' ? t('Share of the hectares burnt in fires of each size.') : t('Share of the fires of each size. In the first years few small ones were written down.'))} ${esc(kit.facts.size)}</p>${key(kit.sizes, sizes, 's')}${stack('size', kit.sizes, sizes, 'size')}</section>
    <section><h3>${t('Causes')}${when}</h3><p class="aside">${esc(t('Where the unknown part is large, the others are lower than they were. Touch a cause to see only its fires.'))}</p>${key(kit.causes, kit.order, 'c')}${stack('cause', kit.causes, kit.order, 'cause')}</section>
    ${kit.notes.map(n => `<p class="aside">${esc(n)}</p>`).join('')}`;
}
