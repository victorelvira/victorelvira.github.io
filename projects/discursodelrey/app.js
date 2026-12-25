// The King's Christmas Speech · the app. State, the views, and the address bar.
// What passes a filter is decided in filters.mjs and nowhere else.
import { FACETS, blank, passes, counts, valuesOf, bins, readFacets, writeFacets } from './filters.mjs?v=0.22.0';
import { t, lang, setLang, applyStatic, chosen } from './i18n.js?v=0.22.0';
import { marks, toggleMark } from './marks.js?v=0.22.0';
import { find, parts, acronym } from './fulltext.mjs?v=0.22.0';
import { spots, tokens } from './search.mjs?v=0.22.0';
import './tips.js?v=0.22.0';
import './counts.js?v=0.22.0';

const DATA_V = '0.22.0', BUILD_AT = '2026-12-25 18:30';   // BUILD_AT is stamped by scripts/stamp_build.py at deploy, do not edit
{ const b = document.getElementById('build'); if (b) b.textContent = BUILD_AT ? `v${DATA_V} · ${BUILD_AT}` : `v${DATA_V}`; }

// How the data is named on screen. Labels are English here and get their
// Spanish in i18n.js; the i18n test fails until they do. The filters are declared in filters.mjs.
const CONFIG = {
  columns: [['date', 'Date'], ['name', 'Title'], ['group', 'Speaker'], ['place', 'Place']],
  details: [['date', 'Date'], ['role', 'Role'], ['kinds', 'Subject']],       // extra fields shown in the detail panel, same shape as columns
  extra: [['town', 'Town'], ['lang', 'Language of the speech'], ['lat', 'Coordinates']],   // fields named on screen that are not columns
  // Fields that point to other things (recipe kinds thing and things), shown in the card as links:
  // ['field', 'Label', 'Label seen from the other side']. A link to an item opens it; a link to
  // anything else pins it: "show only what points here". Example: [['advisor', 'Doctoral advisor', 'Students']]
  links: [],
  palette: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'],
  chips: 24,         // a chips facet shows this many values, the biggest first, and says how many it left out
  bars: 15,          // the same limit for the bars of the Numbers view
  rows: 400,         // the table draws this many rows at a time
};

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Every string the code builds goes through t() from i18n.js, written in English, single-quoted.

// A view exists if its button and its section exist in the page. Delete both to remove a view;
// add both, plus a render function below, to add one. The map module loads only if there is a map.
// A view with nothing to show (a map with no coordinates, a tree with no hierarchy) hides itself
// once the data is in, so one page serves every shape of project.
let VIEWS = ['stats', 'read', 'tables', 'table', 'map', 'numbers'];
const XMAS = ['stats', 'read', 'tables'];                       // drawn by christmas.js, in one section
const EXTRA = [['table', 'All speeches'], ['map', 'Map'], ['numbers', 'Archive in figures']];   // the three of them are the Archive
const NEEDS = { map: 'lat' };
let mapApi = null, xmas = null;
// Hearts and crosses exist if the page has #marks. Without it nothing is drawn and nothing is hidden.
const MARKS = !!$('#marks');
// A field may carry a twin in another language (name_es beside name). Filters and colours use the
// base value; the screen shows the twin when the reader's language has one.
const loc = (it, key) => it[`${key}_${lang}`] ?? it[key];
// Values that are words of ours, not names: they go through the dictionary.
const WORDS = { role: ['As King', 'As Prince', 'As Queen', 'As Princess', 'After abdicating'], lang: { es: 'Spanish', en: 'English', fr: 'French', ca: 'Catalan', pt: 'Portuguese', it: 'Italian', de: 'German' } };
const say = (key, v) => key === 'role' ? t(v) : key === 'lang' ? t(WORDS.lang[v] || v) : v;
const show = value => Array.isArray(value) ? value.join(', ') : value;
const span = (a, b) => a === b ? `${a}` : a < 0 || b < 0 ? `${a} – ${b}` : `${a}–${b}`;      // 1800–1899, and -200 – -1

const state = { ...blank(), marks: MARKS ? marks : new Map(), view: VIEWS[0], shown: 120, rows: CONFIG.rows, sel: null, sort: 'date', asc: false };
let items = [], meta = {}, byId = new Map(), names = {}, up = {};
// The hierarchy, when the data has one (meta.tree names the field): who is above and below whom.
let TREE = null;
const below = new Map(), pointedBy = new Map();          // id -> ids under it · 'role\nid' -> items pointing to it
const above = id => byId.has(id) ? [].concat(byId.get(id)[TREE] ?? []) : up[id] || [];
// The name of a thing an item points to: an item of ours, or a thing we only know by name.
const thingName = id => byId.has(id) ? loc(byId.get(id), 'name') : names[id] ? (lang === 'es' && names[id][1]) || names[id][0] : id;
// A field that points to things is shown by their names, never by their ids.
const LINKED = new Set(CONFIG.links.map(([key]) => key));
const display = (it, key) => LINKED.has(key) || key === TREE ? [].concat(it[key] ?? []).map(thingName).join(', ') || undefined : show(say(key, loc(it, key)));
const roleLabel = role => t((CONFIG.links.find(([key]) => key === role) || [])[1] || 'Part of');
const MAIN = FACETS.find(f => f.field === 'group'), OTHERS = FACETS.filter(f => f !== MAIN);
const facetOf = field => FACETS.find(f => f.field === field);
const LABELS = new Map([...CONFIG.columns, ...CONFIG.details, ...CONFIG.extra]);
const GREY = '#b9b3a8';
const colors = new Map();
const markOf = it => state.marks.get(it.id) || '';
const colorOf = it => markOf(it) === 'cross' ? GREY : colors.get(it.group ?? '') || '#867d70';
const numeric = new Set();                     // columns holding numbers: they sort as numbers, gaps last
const universe = new Map();                    // facet field -> its values, biggest first, the unknown last
const sample = new Map();                      // 'field\nvalue' -> [item, index]: to say a value in the reader's language
function nameOf(facet, value) {
  if (value === '') return t('Unknown');
  if (WORDS[facet.field]) return say(facet.field, value);
  const hit = sample.get(`${facet.field}\n${value}`), twin = hit && hit[0][`${facet.field}_${lang}`];
  if (twin == null) return byId.has(value) || names[value] ? thingName(value) : value;      // a facet over things
  return facet.many ? twin[hit[1]] ?? value : twin;
}
const groupName = g => nameOf(MAIN || { field: 'group' }, g);
// --- the texts: the index for the search, and the text of the speech that is open ----
const files = new Map();
const load = path => { if (!files.has(path)) files.set(path, fetch(new URL(`./data/${path}.json?v=${DATA_V}`, import.meta.url)).then(r => r.ok ? r.json() : r.status === 404 ? null : Promise.reject(new Error(r.status))).catch(err => { files.delete(path); throw err; })); return files.get(path); };
async function searchTexts() {
  const q = state.q;
  let hits = null;
  try { hits = q ? await find(q, name => load(`idx/${name}`)) : null; } catch (err) { console.error(err); }
  if (q !== state.q) return false;                 // the reader kept typing: a later search answers
  state.hits = hits;
  for (const it of items) it.times = hits?.get(it.id);
  return true;
}
// How many of the speeches of each year say it, over the ones whose text we have.
function wordByYear() {
  if (!state.hits) return '';
  const years = new Map(), have = new Map();
  for (const it of items) if (it.year) { const h = have.get(it.year) || have.set(it.year, [0, 0]).get(it.year); h[0]++; if (it.read) h[1]++; }
  const whole = y => have.get(y)[1] / have.get(y)[0] >= .98;       // a year read by halves would draw a false bar
  for (const it of items) if (it.read && it.year && passes(it, { ...state, q: '' }, state.view)) { const y = years.get(it.year) || years.set(it.year, { all: 0, said: 0 }).get(it.year); y.all++; if (it.times) y.said++; }
  if (!years.size) return '';
  const from = Math.min(...years.keys()), to = Math.max(...years.keys()), n = to - from + 1, W = innerWidth <= 640 ? 500 : 1100, H = 150, B = 20, T = 16, u = W / n;
  const share = y => years.get(y)?.said / years.get(y)?.all || 0, full = [...years].filter(([y]) => whole(y)), top = Math.max(0, ...full.map(([y]) => share(y))), said = [...years.values()].reduce((a, y) => a + y.said, 0), all = [...years.values()].reduce((a, y) => a + y.all, 0);
  if (!said) return `<p class="found">${t('No speech says it, among the')} ${all} ${t('we have the text of.')}</p>`;
  const bars = full.filter(([, v]) => v.said).map(([y, v]) => `<rect x="${((y - from) * u + 1).toFixed(1)}" y="${(H - B - share(y) / top * (H - B - T)).toFixed(1)}" width="${(u - 2).toFixed(1)}" height="${(share(y) / top * (H - B - T)).toFixed(1)}" rx="2" fill="var(--accent)"/>`).join('') + [...years].map(([y, v]) => `<rect x="${((y - from) * u).toFixed(1)}" y="0" width="${u.toFixed(1)}" height="${H}" class="hit" data-facet="year" data-min="${y}" data-max="${y}"><title>${y}: ${v.said} / ${v.all}</title></rect>`).join('');
  const ticks = [...Array(n).keys()].map(i => from + i).filter(y => n < 12 || y % 5 === 0).map(y => `<text x="${(y - from + .5) * u}" y="${H - 4}" text-anchor="middle">${y}</text>`).join('');
  return `<div class="found"><p><b>${esc(state.q)}</b>: ${t('in')} ${said} ${t('of the')} ${all} ${t('speeches with text')} (${(said / all * 100).toFixed(said / all < .1 ? 1 : 0)} %).${top ? ` ${t('Each bar, the share of that year; the highest is')} ${Math.round(top * 100)} %.` : ''}${full.length < have.size ? ` ${t('Years still without all their texts have no bar.')}` : ''}</p><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${t('Share of the speeches of each year')}">${bars}${ticks}</svg></div>`;
}
async function showText(it) {
  const box = $('#speech');
  if (!box || !it.read) return;
  let text;
  try { text = (await load(`text/${it.year ?? 'none'}`))?.[it.id]; } catch (err) { box.textContent = t('The text could not be loaded.'); return; }
  if (!text || state.sel !== it.id) return;
  const wanted = state.hits ? parts(state.q) : [];
  const paint = para => {                          // a word at a time, keeping the original spelling
    if (!wanted.length) return esc(para);
    return para.split(/(\p{L}+)/u).map((w, i) => i % 2 && wanted.some(p => acronym(p) ? w === p : spots(tokens(w), p).length) ? `<mark>${esc(w)}</mark>` : esc(w)).join('');
  };
  box.innerHTML = text.split('\n').map(p => `<p>${paint(p)}</p>`).join('');
  const first = box.querySelector('mark');
  if (first) box.scrollTop += first.getBoundingClientRect().top - box.getBoundingClientRect().top - 60;
}
const visible = () => items.filter(it => passes(it, state, state.view));

// --- render ---------------------------------------------------------------------
function render({ fit = false } = {}) {
  const list = visible();
  $('#count').textContent = list.length;
  $('#total').textContent = items.length;
  $('#filters').hidden = XMAS.includes(state.view);
  renderFacets();
  let note = '';
  for (const f of FACETS.filter(f => f.kind === 'range')) {
    const r = state.f[f.field], gaps = list.filter(it => it[f.field] == null).length;
    if ((r.min != null || r.max != null) && gaps && !r.known) note += ` ${gaps} ${t('with no')} “${t(f.label)}” ${t('pass that filter.')}`;
  }
  $('#view-christmas').hidden = !XMAS.includes(state.view);
  for (const [v] of EXTRA) $(`#view-${v}`).hidden = state.view !== v;
  const top = EXTRA.some(([v]) => v === state.view) ? 'table' : state.view;
  for (const b of document.querySelectorAll('.views [data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === top));
  if (state.view === 'map' && mapApi) {
    const placed = mapApi.drawMap(list, colorOf, fit, markOf);
    if (placed < list.length) note += ` ${list.length - placed} ${t('have no coordinates and are only in the table.')}`;
  }
  const pin = $('#pin');
  pin.hidden = !state.pin;
  if (state.pin) pin.textContent = `${roleLabel(state.pin.role)}: ${thingName(state.pin.id)} ✕`;
  if (state.view === 'table') renderTable(list);
  if (xmas) {
    const extra = EXTRA.filter(([v]) => VIEWS.includes(v)).map(([v, label]) => `<button type="button" data-view="${v}" aria-pressed="${state.view === v}">${t(label)}</button>`).join('');
    $('#rail').innerHTML = XMAS.includes(state.view) ? xmas.railOf(state.view) : extra;
    $('#rail').className = state.view;
    if (XMAS.includes(state.view)) xmas.renderChristmas(state.view); else xmas.dress(state.view);
    $('#rail [aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  if (state.view === 'numbers') renderNumbers(list);
  $('#note').textContent = note.trim();
}

// --- the filters ----------------------------------------------------------------
// Built once (and again when the language changes): the skeleton of every facet that is not the
// main one. The range inputs live here and are never redrawn, or typing in one would lose focus.
function buildFacets() {
  $('#more').hidden = !OTHERS.length;
  $('#facets').innerHTML = OTHERS.map(f => {
    if (f.kind !== 'range') return `<div class="facet"><span class="facet-label">${t(f.label)}</span><span class="facet-body" id="facet-${f.field}"></span></div>`;
    const known = items.map(it => it[f.field]).filter(v => v != null);
    const [lo, hi] = known.length ? [known.reduce((a, b) => Math.min(a, b)), known.reduce((a, b) => Math.max(a, b))] : ['', ''];
    return `<div class="facet range" data-facet="${f.field}"><span class="facet-label">${t(f.label)}</span>
      <input type="number" inputmode="decimal" step="any" data-bound="min" placeholder="${lo}" aria-label="${t(f.label)}: ${t('from')}">
      <span>${t('to')}</span>
      <input type="number" inputmode="decimal" step="any" data-bound="max" placeholder="${hi}" aria-label="${t(f.label)}: ${t('to')}">
      <label title="${t('Hide what has no value here')}"><input type="checkbox" data-bound="known"> ${t('known only')}</label></div>`;
  }).join('');
  syncInputs();
}
function syncInputs() {
  $('#q').value = state.q;
  for (const box of document.querySelectorAll('.facet.range')) {
    const r = state.f[box.dataset.facet];
    box.querySelector('[data-bound=min]').value = r.min ?? '';
    box.querySelector('[data-bound=max]').value = r.max ?? '';
    box.querySelector('[data-bound=known]').checked = r.known;
  }
}

function chipsOf(f, main) {
  const c = counts(items, state, f, state.view), picked = state.f[f.field], all = universe.get(f.field) || [];
  // The order never changes while you filter (biggest first, the unknown last): only the counts do.
  const shown = main ? all : all.filter((v, i) => i < CONFIG.chips || picked.has(v));
  return shown.map(v => `<button type="button" class="chip" data-facet="${f.field}" data-value="${esc(v)}" aria-pressed="${picked.has(v)}">
    ${main ? `<i style="background:${colors.get(v)}"></i>` : ''}${esc(nameOf(f, v))} <small>${c.get(v) || 0}</small></button>`).join('')
    + (all.length > shown.length ? `<span class="left-out">+${all.length - shown.length} ${t('more')}</span>` : '');
}
function renderFacets() {
  if (MAIN) $('#chips').innerHTML = chipsOf(MAIN, true);
  const on = [], drop = (what, name) => on.push(`<button type="button" class="chip filter" ${what} title="${t('Remove this filter')}">${esc(name)}</button>`);      // each filter in force, by name: a click takes it away
  for (const f of OTHERS) {
    const picked = state.f[f.field];
    if (f.kind === 'range') {
      const text = picked.min != null && picked.max != null ? span(picked.min, picked.max) : picked.min != null ? `≥ ${picked.min}` : picked.max != null ? `≤ ${picked.max}` : '';
      if (text || picked.known) drop(`data-unrange="${f.field}"`, `${t(f.label)} ${text || t('known only')}`);
      continue;
    }
    for (const v of picked) drop(`data-facet="${f.field}" data-value="${esc(v)}"`, `${t(f.label)}: ${nameOf(f, v)}`);
    if (f.kind === 'chips') { $(`#facet-${f.field}`).innerHTML = chipsOf(f, false); continue; }
    const c = counts(items, state, f, state.view);
    $(`#facet-${f.field}`).innerHTML = `<select data-facet="${f.field}" aria-label="${t(f.label)}"><option value="*">${t('All')}</option>${
      (universe.get(f.field) || []).map(v => `<option value="=${esc(v)}"${picked.has(v) ? ' selected' : ''}>${esc(nameOf(f, v))} (${c.get(v) || 0})</option>`).join('')}</select>`;
  }
  // Folded or not, what is filtering is in sight: a filter you cannot see must not surprise you.
  $('#active').innerHTML = on.join('');
  if (MARKS) {
    const all = [...state.marks.values()];
    $('#only-hearts').setAttribute('aria-pressed', String(state.onlyHearts));
    $('#hide-crosses').setAttribute('aria-pressed', String(state.hideCrosses));
    $('#only-hearts small').textContent = all.filter(m => m === 'heart').length || '';
    $('#hide-crosses small').textContent = all.filter(m => m === 'cross').length || '';
  }
}

// --- the marks ------------------------------------------------------------------
const markButtons = it => !MARKS ? '' : `<span class="marks" data-id="${esc(it.id)}">
  <button type="button" class="mark heart" data-mark="heart" aria-pressed="${markOf(it) === 'heart'}" title="${t('I want this')}">♥</button>
  <button type="button" class="mark cross" data-mark="cross" aria-pressed="${markOf(it) === 'cross'}" title="${t('Not for me')}">✕</button></span>`;

// --- the views ------------------------------------------------------------------
// The order of the table is also the order "previous" and "next" walk in the card.
function sorted(list) {
  const value = (it, key) => display(it, key) ?? (numeric.has(key) ? Infinity : '\uffff');
  return [...list].sort((a, b) => {
    const x = value(a, state.sort), y = value(b, state.sort);
    return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))) * (state.asc ? 1 : -1);
  });
}
function renderTable(list) {
  const all = sorted(list), rows = all.slice(0, state.rows), cols = state.hits ? [...CONFIG.columns, ['times', 'Times']] : CONFIG.columns;
  if (innerWidth <= 640) return renderResults(all, rows);
  const head = cols.map(([key, label]) => `<th><button type="button" data-sort="${key}">${t(label)}${state.sort === key ? (state.asc ? ' ▲' : ' ▼') : ''}</button></th>`).join('');
  const body = rows.map(it => `<tr data-id="${esc(it.id)}" class="${markOf(it)}" tabindex="0">${cols.map(([key]) => `<td>${esc(display(it, key) ?? '')}</td>`).join('')}${MARKS ? `<td class="mk">${markButtons(it)}</td>` : ''}</tr>`).join('');
  $('#view-table').innerHTML = wordByYear() + (list.length
    ? `<table><thead><tr>${head}${MARKS ? `<th class="mk" aria-label="${t('Your marks')}"></th>` : ''}</tr></thead><tbody>${body}</tbody></table>`
      + (all.length > rows.length ? `<p class="aside"><button type="button" id="more-rows">${t('Show more')}</button> ${rows.length} / ${all.length}</p>` : '')
    : `<p class="empty">${t('Nothing matches these filters.')} <button type="button" id="clear">${t('Show everything')}</button></p>`);
}

// On a phone a table does not fit: each speech is its title, who and when, and, after a search, the words around the first hit.
let watcher = null;
function renderResults(all, rows) {
  const by = (key, label) => `<button type="button" class="chip" data-sort="${key}" aria-pressed="${state.sort === key}">${t(label)}${state.sort === key ? (state.asc ? ' ▲' : ' ▼') : ''}</button>`;
  $('#view-table').innerHTML = wordByYear() + (all.length
    ? `<p class="order">${by('date', 'Date')}${state.hits ? by('times', 'Times') : ''}</p>${rows.map(it => `<div class="card result ${markOf(it)}" data-id="${esc(it.id)}" tabindex="0" style="--c:${colorOf(it)}"><h3>${esc(display(it, 'name'))}</h3><p class="when">${esc([it.date && new Date(`${it.date}T12:00`).toLocaleDateString(lang, { day: 'numeric', month: 'short', year: 'numeric' }), it.group && groupName(it.group), it.times && `${it.times} ${t(it.times === 1 ? 'time' : 'times')}`].filter(Boolean).join(' · '))}</p>${state.hits ? '<p class="bit"></p>' : ''}${markButtons(it)}</div>`).join('')}`
      + (all.length > rows.length ? `<p class="aside"><button type="button" id="more-rows">${t('Show more')}</button> ${rows.length} / ${all.length}</p>` : '')
    : `<p class="empty">${t('Nothing matches these filters.')} <button type="button" id="clear">${t('Show everything')}</button></p>`);
  watcher?.disconnect();
  if (!state.hits) return;
  watcher = new IntersectionObserver(seen => { for (const x of seen) if (x.isIntersecting) { watcher.unobserve(x.target); excerpt(x.target); } }, { rootMargin: '80px' });    // the texts of a year are asked for when one of them is on the screen
  for (const row of document.querySelectorAll('#view-table .result')) watcher.observe(row);
}
async function excerpt(row) {
  const it = byId.get(row.dataset.id), wanted = parts(state.q);
  let text; try { text = (await load(`text/${it.year ?? 'none'}`))?.[it.id]; } catch { return; }
  if (!text) return;
  const words = text.replace(/\n/g, ' ').split(/(\p{L}+)/u), is = w => wanted.some(p => acronym(p) ? w === p : spots(tokens(w), p).length), at = words.findIndex((w, i) => i % 2 && is(w));
  if (at < 0) return;
  const from = Math.max(0, at - 16), to = at + 34;
  row.querySelector('.bit').innerHTML = `${from ? '…' : ''}${words.slice(from, to).map((w, i) => (from + i) % 2 && is(w) ? `<mark>${esc(w)}</mark>` : esc(w)).join('')}${to < words.length ? '…' : ''}`;
}
matchMedia('(max-width: 640px)').addEventListener('change', () => { if (state.view === 'table' && items.length) render(); });

// The same selection as numbers: one block of bars per facet, then how complete the data is.
// A bar is a filter: clicking it does what its chip would do.
function renderNumbers(list) {
  if (!list.length) { $('#view-numbers').innerHTML = `<p class="empty">${t('Nothing matches these filters.')} <button type="button" id="clear">${t('Show everything')}</button></p>`; return; }
  const bar = (tag, attrs, name, n, top, color) => `<${tag} class="bar" ${attrs}><span>${esc(name)}</span><i><b style="width:${top ? (n / top * 100).toFixed(1) : 0}%;background:${color}"></b></i><small>${n}</small></${tag}>`;
  const blocks = FACETS.map(f => {
    const c = counts(items, state, f, state.view), picked = state.f[f.field];
    let rows = '', aside = '';
    if (f.kind === 'range') {
      const values = []; for (const [v, n] of c) if (v !== '') for (let i = 0; i < n; i++) values.push(Number(v));
      const all = bins(values), top = Math.max(0, ...all.map(b => b.n));
      // empty stretches (one Roman lighthouse, then nothing for a thousand years) fold into a mark
      let skipped = false;
      rows = all.map(b => {
        if (!b.n) { skipped = true; return ''; }
        const mark = skipped ? '<p class="gap">⋯</p>' : '';
        skipped = false;
        return mark + bar('button', `type="button" data-facet="${f.field}" data-min="${b.lo}" data-max="${b.hi}" aria-pressed="${picked.min === b.lo && picked.max === b.hi}"`,
          span(b.lo, b.hi), b.n, top, 'var(--accent)');
      }).join('');
      if (c.get('')) aside = `${c.get('')} ${t('with no')} “${t(f.label)}”.`;
    } else {
      const all = (universe.get(f.field) || []).filter(v => c.get(v)).sort((a, b) => (a === '') - (b === '') || c.get(b) - c.get(a));
      const shown = all.filter((v, i) => i < CONFIG.bars || v === '' || picked.has(v)), top = Math.max(0, ...shown.map(v => c.get(v)));
      rows = shown.map(v => bar('button', `type="button" data-facet="${f.field}" data-value="${esc(v)}" aria-pressed="${picked.has(v)}"`,
        nameOf(f, v), c.get(v), top, v === '' ? GREY : f === MAIN ? colors.get(v) : 'var(--accent)')).join('');
      if (all.length > shown.length) aside = `+${all.length - shown.length} ${t('more')}`;
    }
    return `<section class="num"><h3>${t(f.label)}</h3>${rows}${aside ? `<p class="aside">${aside}</p>` : ''}</section>`;
  });
  // How complete the data is, over this same selection: a gap is information, so it gets a number.
  const fields = [...LABELS].filter(([key]) => key !== 'name' && (key !== 'lat' || mapApi) && items.some(it => it[key] != null));
  blocks.push(`<section class="num"><h3>${t('How complete the data is')}</h3>${fields.map(([key, label]) =>
    bar('div', '', t(label), list.filter(it => it[key] != null && it[key] !== '').length, list.length, '#8d8474')).join('')}
    <p class="aside">${t('of')} ${list.length}</p></section>`);
  $('#view-numbers').innerHTML = `<div class="nums">${blocks.join('')}</div>`;
}

// --- the selected item ----------------------------------------------------------
function select(id, push = true) {
  state.sel = id && byId.has(id) ? id : null;
  const it = byId.get(state.sel), panel = $('#detail');
  panel.hidden = !it;
  if (it) {
    // Where a fact comes from, when the build recorded it: { "Wikipedia (en)": ["year", "desc"] }.
    // What it points to, and what points to it: the links that turn a list into a web.
    const link = (role, id) => byId.has(id) ? `<button type="button" class="link" data-id="${esc(id)}">${esc(thingName(id))}</button>`
      : `<button type="button" class="link" data-pin-role="${role}" data-pin-id="${esc(id)}" title="${t('Show only what points here')}">${esc(thingName(id))}</button>`;
    const roles = TREE && !CONFIG.links.some(([key]) => key === TREE) ? [[TREE, 'Part of', 'Contains'], ...CONFIG.links] : CONFIG.links;
    const links = roles.map(([role, label, back]) => {
      const out = [].concat(it[role] ?? []), into = pointedBy.get(`${role}\n${it.id}`) || [];
      return (out.length ? `<dt>${t(label)}</dt><dd class="linked">${out.map(id => link(role, id)).join('')}</dd>` : '')
        + (into.length && back ? `<dt>${t(back)}</dt><dd class="linked">${into.slice(0, 12).map(id => link(role, id)).join('')}${into.length > 12
          ? `<button type="button" class="link" data-pin-role="${role}" data-pin-id="${esc(it.id)}">${t('all')} ${into.length} →</button>` : ''}</dd>` : '');
    }).join('');
    const order = sorted(visible()).map(x => x.id), at = order.indexOf(it.id);
    const from = Object.entries(it.from || {}).map(([source, fields]) => `${esc(source)}: ${fields.map(key => t(LABELS.get(key) || key).toLowerCase()).join(', ')}.`);
    $('#detail-body').innerHTML = `
      ${markButtons(it)}
      <p class="kicker"><i style="background:${colorOf(it)}"></i>${esc(groupName(it.group ?? ''))}</p>
      <h2>${esc(loc(it, 'name'))}</h2>
      <p class="where">${esc([loc(it, 'place'), it.end > it.year ? `${it.year}–${it.end}` : it.year].filter(v => v != null && v !== '').join(' · '))}</p>
      ${it.image ? `<img src="${esc(it.image)}" alt="" loading="lazy" onerror="this.remove()">` : ''}
      ${loc(it, 'desc') ? `<p>${esc(loc(it, 'desc'))}</p>` : ''}
      <dl>${CONFIG.details.filter(([key]) => loc(it, key) != null && loc(it, key) !== '').map(([key, label]) => `<dt>${t(label)}</dt><dd>${esc(display(it, key))}</dd>`).join('')}</dl>
      ${it.read ? `<div id="speech">${t('Loading the text...')}</div>` : ''}
      ${links ? `<dl>${links}</dl>` : ''}
      ${from.length ? `<p class="prov">${from.join(' ')}</p>` : ''}
      <p class="prov"><button type="button" class="link" data-suggest="${esc(`${it.id} · ${it.name}`)}">${t('Suggest a correction')}</button></p>
      <p class="links">
        ${loc(it, 'url') ? `<a href="${esc(loc(it, 'url'))}" target="_blank" rel="noopener">${/wikipedia\.org/.test(loc(it, 'url')) ? 'Wikipedia' : t('Source')} ↗</a>` : ''}
        ${it.wikidata ? `<a href="https://www.wikidata.org/wiki/${esc(it.wikidata)}" target="_blank" rel="noopener">Wikidata ↗</a>` : ''}
        ${it.lat != null && mapApi ? `<button type="button" id="show-on-map">${t('Show on the map')}</button>` : ''}
      </p>
      ${at < 0 ? '' : `<p class="walk"><button type="button" data-go="${esc(order[at - 1] ?? '')}"${at ? '' : ' disabled'} aria-label="${t('Previous')}">◀</button>
        <span>${at + 1} / ${order.length}</span><button type="button" data-go="${esc(order[at + 1] ?? '')}"${at < order.length - 1 ? '' : ' disabled'} aria-label="${t('Next')}">▶</button></p>`}`;
    showText(it);
  }
  writeURL(push);
}

// --- the address bar ------------------------------------------------------------
// A move (a view, a selected item) pushes a history step. A refinement (typing, a chip, a bound)
// replaces it. Otherwise the back button is useless after thirty keystrokes.
function writeURL(push = false) {
  const p = new URLSearchParams();
  if (state.view !== VIEWS[0]) p.set('view', state.view);
  if (state.q) p.set('q', state.q);
  writeFacets(state, p);
  if (XMAS.includes(state.view)) xmas?.writeChristmas(p);
  if (state.sel) p.set('w', state.sel);
  if (chosen()) p.set('lang', lang);        // a language the reader picked travels with the link
  const url = location.pathname + (p.size ? `?${p}` : '');
  if (url !== location.pathname + location.search) history[push ? 'pushState' : 'replaceState'](null, '', url);
}
function readURL() {
  const p = new URLSearchParams(location.search);
  state.view = VIEWS.includes(p.get('view')) ? p.get('view') : VIEWS[0];
  state.q = p.get('q') || '';
  readFacets(state, p);
  xmas?.readChristmas(p, state.view);
  syncInputs();
  select(p.get('w'), false);
  searchTexts().then(ok => { if (ok && state.q) { render(); select(state.sel, false); } });
}

// --- events ---------------------------------------------------------------------
let typing = null;
const refine = () => { render(); writeURL(); };
// The cross at the right of every search box: it empties the box, as if the reader had deleted the text.
document.addEventListener('click', e => { const b = e.target.closest('.wipe'); if (!b) return; const box = b.previousElementSibling; box.value = ''; box.dispatchEvent(new Event('input', { bubbles: true })); box.focus(); });
$('#q').addEventListener('input', e => { clearTimeout(typing); typing = setTimeout(() => { state.q = e.target.value.trim(); state.hits = null; refine(); searchTexts().then(ok => ok && render()); }, 180); });
$('#filters').addEventListener('change', e => {
  const box = e.target.closest('[data-facet]');
  if (!box) return;
  const field = box.dataset.facet, bound = e.target.dataset.bound;
  if (bound === 'known') state.f[field].known = e.target.checked;
  else if (bound) state.f[field][bound] = e.target.value === '' ? null : Number(e.target.value);
  else state.f[field] = new Set(e.target.value === '*' ? [] : [e.target.value.slice(1)]);     // a drop-down: one value or none
  refine();
});
document.addEventListener('click', e => {
  const mark = e.target.closest('[data-mark]'), value = e.target.closest('button[data-value]'), bin = e.target.closest('[data-min]');
  const pinIt = e.target.closest('[data-pin-id]'), go = e.target.closest('[data-go]'), open = e.target.closest('button[data-id]:not(.card)');
  const view = e.target.closest('[data-view]'), sort = e.target.closest('[data-sort]');
  const row = e.target.closest('tr[data-id], circle[data-id], line[data-id], .card[data-id]');
  if (mark) { toggleMark(mark.closest('[data-id]').dataset.id, mark.dataset.mark); render(); select(state.sel, false); }
  else if (value) {
    const f = facetOf(value.dataset.facet), picked = state.f[f.field], v = value.dataset.value;
    if (picked.has(v)) picked.delete(v); else { if (f.kind === 'select') picked.clear(); picked.add(v); }
    refine();
  }
  else if (bin) {
    const r = state.f[bin.dataset.facet], lo = Number(bin.dataset.min), hi = Number(bin.dataset.max);
    Object.assign(r, r.min === lo && r.max === hi ? { min: null, max: null } : { min: lo, max: hi });   // the same bar again lets go
    syncInputs(); refine();
  }
  else if (pinIt) { e.preventDefault(); state.pin = { role: pinIt.dataset.pinRole, id: pinIt.dataset.pinId }; render({ fit: true }); writeURL(true); }
  else if (e.target.dataset.unrange) { Object.assign(state.f[e.target.dataset.unrange], { min: null, max: null, known: false }); syncInputs(); refine(); }
  else if (e.target.id === 'pin') { state.pin = null; render({ fit: true }); writeURL(true); }
  else if (go) select(go.dataset.go, false);
  else if (open) { e.preventDefault(); select(open.dataset.id); }
  else if (e.target.closest('#only-hearts')) { state.onlyHearts = !state.onlyHearts; render(); }
  else if (e.target.closest('#hide-crosses')) { state.hideCrosses = !state.hideCrosses; render(); }
  else if (view) { xmas?.forget(); state.view = view.dataset.view; state.shown = 120; state.rows = CONFIG.rows; render({ fit: state.view === 'map' }); writeURL(true); }
  else if (sort) { state.asc = state.sort === sort.dataset.sort ? !state.asc : true; state.sort = sort.dataset.sort; render(); }
  else if (row) select(row.dataset.id);
  else if (e.target.id === 'show-on-map') { const id = state.sel; state.view = 'map'; render(); writeURL(true); mapApi.focusItem(id); }
  else if (e.target.id === 'more-cards') { state.shown += 120; render(); }
  else if (e.target.id === 'more-rows') { state.rows += CONFIG.rows; render(); }
  else if (e.target.id === 'detail-close') select(null);
  else if (e.target.dataset.lang) { setLang(e.target.dataset.lang); mapApi?.relabelMap(); showSources(); buildFacets(); render(); select(state.sel, false); }
  else if (e.target.id === 'clear' || e.target.id === 'reset') reset();
});
function reset() {
  Object.assign(state, blank(), { marks: state.marks, hits: null });     // the marks themselves stay: they are the reader's
  syncInputs();
  render({ fit: true }); writeURL();
}
window.addEventListener('popstate', () => { xmas?.forget(); readURL(); render(); });
// The brand reloads the project to its clean default view (CONVENTIONS.md section 2).
$('.brand').addEventListener('click', e => { e.preventDefault(); location.href = location.pathname; });

// --- start ----------------------------------------------------------------------
const showSources = () => { $('#sources').textContent = [meta.generated && `${t('Data built')} ${meta.generated}`,
  ...(meta.sources || []).map(s => `${s.name}, ${t('retrieved')} ${s.retrieved}`)].filter(Boolean).join(' · '); };
applyStatic();
// Light or dark is remembered; the first time, the device says. The snow is a joke: it lasts until the page is closed.
const root = document.documentElement;
$('#look').onclick = () => { root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'; try { localStorage.setItem('discursodelrey-theme', root.dataset.theme); } catch {} };
$('#flake').onclick = e => e.currentTarget.setAttribute('aria-pressed', String(document.body.classList.toggle('snowing')));
try {
  const response = await fetch(new URL(`./data/items.json?v=${DATA_V}`, import.meta.url));
  if (!response.ok) throw new Error(response.status);
  ({ meta = {}, items = [], names = {}, up = {} } = await response.json());
  byId = new Map(items.map(it => [it.id, it]));
  TREE = meta.tree || null;
  NEEDS.tree = TREE || 'no hierarchy';
  VIEWS = VIEWS.filter(view => !NEEDS[view] || items.some(it => it[NEEDS[view]] != null));
  if (TREE) {
    // everything above each item, at any depth, so a pin on a war finds the battles of its campaigns
    const climb = start => { const seen = new Set(), todo = [...start]; while (todo.length) { const n = todo.pop(); if (!seen.has(n)) { seen.add(n); todo.push(...above(n)); } } return [...seen]; };
    for (const it of items) if (it[TREE]) it.reach = { [TREE]: climb([].concat(it[TREE])) };
    for (const id of new Set([...items.map(it => it.id), ...Object.keys(up)])) for (const parent of above(id)) below.set(parent, [...(below.get(parent) || []), id]);
  }
  // Searching "verdi" must find his operas: the names of what an item points to, in every
  // language we hold, are words of that item too.
  const everyName = id => byId.has(id) ? [byId.get(id).name, byId.get(id).name_es] : names[id] || [];
  for (const it of items) { it.read = it.words != null; it.size = it.words; }       // we have its text, and its length; `words` is what the search box reads
  numeric.add('times');
  for (const it of items) it.words = [...LINKED, TREE].flatMap(role => [].concat(it[role] ?? []).flatMap(everyName)).filter(Boolean).join(' ');
  for (const [role] of [...CONFIG.links, ...(TREE ? [[TREE]] : [])]) for (const it of items) for (const id of [].concat(it[role] ?? [])) {
    const key = `${role}\n${id}`;
    if (!pointedBy.has(key)) pointedBy.set(key, []);
    if (!pointedBy.get(key).includes(it.id)) pointedBy.get(key).push(it.id);
  }
  for (const [key] of CONFIG.columns) if (items.some(it => typeof it[key] === 'number')) numeric.add(key);
  for (const f of FACETS.filter(f => f.kind !== 'range')) {
    const sizes = new Map();
    for (const it of items) valuesOf(it, f).forEach((v, i) => {
      sizes.set(v, (sizes.get(v) || 0) + 1);
      if (!sample.has(`${f.field}\n${v}`)) sample.set(`${f.field}\n${v}`, [it, i]);
    });
    universe.set(f.field, [...sizes.keys()].sort((a, b) => (a === '') - (b === '') || sizes.get(b) - sizes.get(a) || a.localeCompare(b)));
  }
  // Colours go to the main facet's values by size; without one, to whatever `group` holds.
  const groups = universe.get('group') || [...new Set(items.map(it => it.group ?? ''))];
  // a colour belongs to a person: the same one here and in the Christmas view, whatever the filter
  const who = ['Juan Carlos I', 'Felipe VI', 'Reina Letizia', 'Reina Sofía', 'Princesa Leonor', 'Infanta Cristina', 'Infanta Elena', 'Infanta Sofía'];
  groups.forEach(g => colors.set(g, CONFIG.palette[who.indexOf(g)] || '#867d70'));
  showSources();
  if (VIEWS.includes('map')) { mapApi = await import('./map.js?v=0.22.0'); mapApi.initMap(id => select(id)); }
  xmas = await import('./christmas.js?v=0.22.0');
  await xmas.initChristmas($('#view-christmas'), $('#rail'), (push, view) => { if (view && view !== state.view) { state.view = view; render(); } writeURL(push); });
  buildFacets();
  readURL();
  // On a wide screen the extra filters start open; on a phone, folded, unless one of them is in use.
  $('#more').open = innerWidth > 900 || OTHERS.some(f => f.kind === 'range' ? Object.values(state.f[f.field]).some(v => v != null && v !== false) : state.f[f.field].size);
  render({ fit: true });
} catch (err) {
  console.error(err);
  $('#loading').textContent = t('The data could not be loaded. Check your connection and reload the page.');
}
