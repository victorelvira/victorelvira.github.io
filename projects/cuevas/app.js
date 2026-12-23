// Hollow Cantabria · the app. State, the views, and the address bar.
// What passes a filter is decided in filters.mjs and nowhere else.
import { FACETS, blank, passes, counts, valuesOf, bins, readFacets, writeFacets } from './filters.mjs?v=0.8.0';
import { t, lang, setLang, applyStatic, chosen } from './i18n.js?v=0.8.0';
import { sourceOf, cardSources, aboutSources } from './sources.js?v=0.8.0';
import { marks, toggleMark } from './marks.js?v=0.8.0';
import './tips.js?v=0.8.0';
import './counts.js?v=0.8.0';

const DATA_V = '0.8.0', BUILD_AT = '2026-12-23 21:38';   // BUILD_AT is stamped by scripts/stamp_build.py at deploy, do not edit
{ const b = document.getElementById('build'); if (b) b.textContent = BUILD_AT ? `v${DATA_V} · ${BUILD_AT}` : `v${DATA_V}`; }

// How the data is named on screen. Labels are English here and get their Spanish in i18n.js; the
// i18n test fails until they do. The filters are declared in filters.mjs. An item is an animal;
// where it lives is not in the item but in data/cells.json, which only the map reads, on squares of
// 10 km and never at the point of a record. The rock and the caves are layers of the map (layers.json).
const CONFIG = {
  columns: [['name', 'Name'], ['sci', 'Scientific name'], ['group', 'Kind of animal'], ['life', 'How it lives'], ['cells', 'Areas of 10 km'], ['records', 'Records']],
  details: [['genus', 'Genus'], ['life', 'How it lives'], ['cells', 'Areas of 10 km'], ['records', 'Records'], ['first', 'First record'], ['last', 'Last record']],
  extra: [['image', 'Image']],   // fields named on screen that are not columns
  // Fields that point to other things (recipe kinds thing and things), shown in the card as links:
  // ['field', 'Label', 'Label seen from the other side']. A link to an item opens it; a link to
  // anything else pins it: "show only what points here". Example: [['advisor', 'Doctoral advisor', 'Students']]
  links: [],
  palette: ['#b5542b', '#a8436b', '#7a5aa6', '#2e8a6e', '#c48b1d', '#3a3340', '#5b7f2a', '#6b6258', '#8a6a3a'],   // by how many animals each kind has; no blue, it is the limestone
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
// Two versions. Diego's, the default: the reportaje skin, the same data dressed like his posters.
// Víctor's (?skin=victor): the atlas as it was, blue rock, table and numbers. Diego's opens on
// the map, over the aerial photo, has a story (story.js, ?view=story), and no table or numbers.
// In Víctor's the story is not there at all.
const SKIN = new URLSearchParams(location.search).get('skin') === 'victor' ? '' : 'reportaje';
document.documentElement.classList.toggle('skin-reportaje', !!SKIN);
for (const v of SKIN ? ['table', 'numbers'] : ['story']) { document.querySelector(`[data-view=${v}]`)?.remove(); document.getElementById(`view-${v}`)?.remove(); }
let story = null, storyStats = {}, storyLang = '';
// The switch between the two looks reloads the page: the map's tiles are chosen when it is made.
// A view that only one version has falls back to that version's first view.
for (const b of document.querySelectorAll('[data-skin]')) {
  b.setAttribute('aria-pressed', String(b.dataset.skin === SKIN));
  b.addEventListener('click', () => {
    if (b.dataset.skin === SKIN) return;
    const p = new URLSearchParams(location.search);
    if (b.dataset.skin) p.delete('skin'); else p.set('skin', 'victor');
    // a view both versions have (the map, the gallery) stays, even when it is this one's default and
    // so not in the address
    if (['map', 'gallery'].includes(state.view)) p.set('view', state.view); else p.delete('view');
    location.href = location.pathname + (p.size ? `?${p}` : '');
  });
}

let VIEWS = [...document.querySelectorAll('#bar [data-view]')].map(b => b.dataset.view);
const NEEDS = { gallery: 'image', timeline: 'year' };      // the map is always there: it reads data/cells.json
let mapApi = null;
// Hearts and crosses exist if the page has #marks. Without it nothing is drawn and nothing is hidden.
const MARKS = !!$('#marks');
// A field may carry a twin in another language (name_es beside name). Filters and colours use the
// base value; the screen shows the twin when the reader's language has one.
const loc = (it, key) => it[`${key}_${lang}`] ?? it[key];
const show = value => Array.isArray(value) ? value.join(', ') : value;
const span = (a, b) => a === b ? `${a}` : a < 0 || b < 0 ? `${a} – ${b}` : `${a}–${b}`;      // 1800–1899, and -200 – -1

const state = { ...blank(), marks: MARKS ? marks : new Map(), view: VIEWS[0], shown: 120, rows: CONFIG.rows, sel: null, sort: 'name', asc: true };
let items = [], meta = {}, byId = new Map(), names = {}, up = {};
// The hierarchy, when the data has one (meta.tree names the field): who is above and below whom.
let TREE = null;
const below = new Map(), pointedBy = new Map();          // id -> ids under it · 'role\nid' -> items pointing to it
const above = id => byId.has(id) ? [].concat(byId.get(id)[TREE] ?? []) : up[id] || [];
// The name of a thing an item points to: an item of ours, or a thing we only know by name.
const thingName = id => byId.has(id) ? loc(byId.get(id), 'name') : names[id] ? (lang === 'es' && names[id][1]) || names[id][0] : id;
// A field that points to things is shown by their names, never by their ids.
const LINKED = new Set(CONFIG.links.map(([key]) => key));
const display = (it, key) => LINKED.has(key) || key === TREE ? [].concat(it[key] ?? []).map(thingName).join(', ') || undefined : show(loc(it, key));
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
  const hit = sample.get(`${facet.field}\n${value}`), twin = hit && hit[0][`${facet.field}_${lang}`];
  if (twin == null) return byId.has(value) || names[value] ? thingName(value) : value;      // a facet over things
  return facet.many ? twin[hit[1]] ?? value : twin;
}
const groupName = g => nameOf(MAIN || { field: 'group' }, g);
const visible = () => items.filter(it => passes(it, state, state.view));

// --- render ---------------------------------------------------------------------
function render({ fit = false } = {}) {
  const list = visible();
  $('#count').textContent = list.length;
  $('#total').textContent = items.length;
  for (const some of document.querySelectorAll('#filters-open small, #menu-open small')) {
    some.hidden = list.length === items.length;
    some.textContent = `${list.length} ${t('of')} ${items.length}`;
  }
  renderFacets();
  let note = '';
  for (const f of FACETS.filter(f => f.kind === 'range')) {
    const r = state.f[f.field], gaps = list.filter(it => it[f.field] == null).length;
    if ((r.min != null || r.max != null) && gaps && !r.known) note += ` ${gaps} ${t('with no')} “${t(f.label)}” ${t('pass that filter.')}`;
  }
  document.documentElement.dataset.view = state.view;
  if (state.view === 'story' && story && storyLang !== lang) { story.renderStory($('#view-story'), items, storyStats); storyLang = lang; }
  for (const v of VIEWS) {
    $(`#view-${v}`).hidden = state.view !== v;
    $(`#bar [data-view=${v}]`).setAttribute('aria-pressed', String(state.view === v));
  }
  if (state.view === 'map' && mapApi) mapApi.drawMap(items, byId.get(state.sel) || null, colorOf, fit);
  const pin = $('#pin');
  pin.hidden = !state.pin;
  if (state.pin) pin.textContent = `${roleLabel(state.pin.role)}: ${thingName(state.pin.id)} ✕`;
  if (state.view === 'table') { renderTable(list); if (list.some(it => it.photo?.of)) note += ` ${t('≈ is the photo of a close relative: we found no open photo of that animal.')}`; }
  if (state.view === 'tree') renderTree(list);
  if (state.view === 'timeline') renderTimeline(list);
  if (state.view === 'gallery') note += renderGallery(list);
  if (state.view === 'numbers') renderNumbers(list);
  $('#note').textContent = note.trim();
}

// --- the filters ----------------------------------------------------------------
// Built once (and again when the language changes): the skeleton of every facet that is not the
// main one. The range inputs live here and are never redrawn, or typing in one would lose focus.
function buildFacets() {
  $('#more').hidden = !OTHERS.length;
  $('#chips-src').innerHTML = MAIN ? sourceOf(MAIN.field) : '';
  $('#facets').innerHTML = OTHERS.map(f => {
    if (f.kind !== 'range') return `<div class="facet"><span class="facet-label">${t(f.label)}</span><span class="facet-body" id="facet-${f.field}"></span>${sourceOf(f.field)}</div>`;
    const known = items.map(it => it[f.field]).filter(v => v != null);
    const [lo, hi] = known.length ? [known.reduce((a, b) => Math.min(a, b)), known.reduce((a, b) => Math.max(a, b))] : ['', ''];
    return `<div class="facet range" data-facet="${f.field}"><span class="facet-label">${t(f.label)}</span>
      <input type="number" inputmode="decimal" step="any" data-bound="min" placeholder="${lo}" aria-label="${t(f.label)}: ${t('from')}">
      <span>${t('to')}</span>
      <input type="number" inputmode="decimal" step="any" data-bound="max" placeholder="${hi}" aria-label="${t(f.label)}: ${t('to')}">
      <label title="${t('Hide what has no value here')}"><input type="checkbox" data-bound="known"> ${t('known only')}</label>${sourceOf(f.field)}</div>`;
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
  const summary = [];
  for (const f of OTHERS) {
    const picked = state.f[f.field];
    if (f.kind === 'range') {
      const text = picked.min != null && picked.max != null ? span(picked.min, picked.max) : picked.min != null ? `≥ ${picked.min}` : picked.max != null ? `≤ ${picked.max}` : '';
      if (text || picked.known) summary.push(`${t(f.label)} ${text || t('known only')}`);
      continue;
    }
    if (picked.size) summary.push(`${t(f.label)}: ${[...picked].slice(0, 2).map(v => nameOf(f, v)).join(', ')}${picked.size > 2 ? ` +${picked.size - 2}` : ''}`);
    if (f.kind === 'chips') { $(`#facet-${f.field}`).innerHTML = chipsOf(f, false); continue; }
    const c = counts(items, state, f, state.view);
    $(`#facet-${f.field}`).innerHTML = `<select data-facet="${f.field}" aria-label="${t(f.label)}"><option value="*">${t('All')}</option>${
      (universe.get(f.field) || []).map(v => `<option value="=${esc(v)}"${picked.has(v) ? ' selected' : ''}>${esc(nameOf(f, v))} (${c.get(v) || 0})</option>`).join('')}</select>`;
  }
  // Folded, the block still says what it is doing: a filter you cannot see must not surprise you.
  $('#more-summary').textContent = summary.length ? `· ${summary.join(' · ')}` : '';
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
// The photo: the animal's own, or a relative's, which is always said next to it.
const thumb = it => it.image ? `<span class="thumb"${it.photo?.of ? ` title="${esc(`${t('Photo of a relative')}: ${it.photo.of}`)}"` : ''}><img src="${esc(it.image)}" alt="" loading="lazy" onerror="this.remove()">${it.photo?.of ? '<i>≈</i>' : ''}</span>`
  : `<span class="thumb none">${t('no photo')}</span>`;
const credit = p => p ? `<p class="credit">${p.of ? `<b>≈ ${t('Not this animal, but a relative')}: <em>${esc(p.of)}</em>.</b> ` : ''}${t('Photo')}: <a href="${esc(p.page)}" target="_blank" rel="noopener">${esc(p.by)}</a>, ${p.license_url ? `<a href="${esc(p.license_url)}" target="_blank" rel="noopener">${esc(p.license)}</a>` : esc(p.license)}</p>` : '';
function renderTable(list) {
  const all = sorted(list), rows = all.slice(0, state.rows);
  const head = CONFIG.columns.map(([key, label]) => `<th><button type="button" data-sort="${key}">${t(label)}${state.sort === key ? (state.asc ? ' ▲' : ' ▼') : ''}</button></th>`).join('');
  const body = rows.map(it => `<tr data-id="${esc(it.id)}" class="${markOf(it)}" tabindex="0">${CONFIG.columns.map(([key]) => `<td>${key === 'name' ? `<span class="who">${thumb(it)}<span>${esc(display(it, key) ?? '')}</span></span>` : esc(display(it, key) ?? '')}</td>`).join('')}${MARKS ? `<td class="mk">${markButtons(it)}</td>` : ''}</tr>`).join('');
  $('#view-table').innerHTML = list.length
    ? `<table><thead><tr>${head}${MARKS ? `<th class="mk" aria-label="${t('Your marks')}"></th>` : ''}</tr></thead><tbody>${body}</tbody></table>`
      + (all.length > rows.length ? `<p class="aside"><button type="button" id="more-rows">${t('Show more')}</button> ${rows.length} / ${all.length}</p>` : '')
    : `<p class="empty">${t('Nothing matches these filters.')} <button type="button" id="clear">${t('Show everything')}</button></p>`;
}

function renderTimeline(list) {
  const dated = list.filter(it => it.year != null);
  const box = $('#view-timeline');
  if (!dated.length) { box.innerHTML = `<p class="empty">${t('Nothing dated in this selection.')}</p>`; return; }
  const lanes = [...new Set(dated.map(it => it.group ?? ''))].sort();
  // Something with an end is a span (a war, a reign); something without is a point.
  const min = dated.reduce((m, it) => Math.min(m, it.year), Infinity), max = dated.reduce((m, it) => Math.max(m, it.end ?? it.year), -Infinity);
  const W = Math.max(box.clientWidth - 24, 640), LEFT = 150, H = lanes.length * 26 + 44;
  const x = year => LEFT + (max === min ? 0.5 : (year - min) / (max - min)) * (W - LEFT - 20);
  const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000].find(s => (max - min) / s <= 10) || 1000;
  let svg = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${t('Timeline')}">`;
  for (let y = Math.ceil(min / step) * step; y <= max; y += step)
    svg += `<line x1="${x(y)}" y1="24" x2="${x(y)}" y2="${H - 8}" class="tick"/><text x="${x(y)}" y="14" class="year">${y}</text>`;
  lanes.forEach((g, i) => { svg += `<text x="6" y="${44 + i * 26}" class="lane">${esc(groupName(g).slice(0, 22))}</text>`; });
  for (const it of dated) if (it.end > it.year)
    svg += `<line x1="${x(it.year).toFixed(1)}" x2="${x(it.end).toFixed(1)}" y1="${40 + lanes.indexOf(it.group ?? '') * 26}" y2="${40 + lanes.indexOf(it.group ?? '') * 26}" stroke="${colorOf(it)}" class="span" data-id="${esc(it.id)}"><title>${esc(loc(it, 'name'))} · ${it.year}–${it.end}</title></line>`;
  for (const it of dated)
    svg += `<circle cx="${x(it.year).toFixed(1)}" cy="${40 + lanes.indexOf(it.group ?? '') * 26}" r="5" fill="${colorOf(it)}" class="${markOf(it)}" data-id="${esc(it.id)}"><title>${esc(loc(it, 'name'))} · ${it.year}</title></circle>`;
  const undated = list.length - dated.length;
  box.innerHTML = svg + '</svg>' + (undated ? `<p class="aside">${undated} ${t('undated items are not on the timeline.')}</p>` : '');
}

// The gallery shows what has an image, in chunks, and says how many it had to leave out.
function renderGallery(list) {
  const pictured = list.filter(it => it.image).sort((a, b) => !!a.photo?.of - !!b.photo?.of), shown = pictured.slice(0, state.shown);
  $('#view-gallery').innerHTML = pictured.length
    ? `<div class="cards">${shown.map(it => `<button type="button" class="card ${markOf(it)}" data-id="${esc(it.id)}">
        <img src="${esc(it.image)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">
        <b>${esc(loc(it, 'name'))}</b><small>${esc(loc(it, 'group') || '')}</small>${it.photo?.of ? `<small class="rel">≈ ${t('Photo of a relative')}: <em>${esc(it.photo.of)}</em></small>` : ''}</button>`).join('')}</div>`
      + (pictured.length > shown.length ? `<p class="aside"><button type="button" id="more-cards">${t('Show more')}</button> ${shown.length} / ${pictured.length}</p>` : '')
    : `<p class="empty">${t('Nothing with an image in this selection.')}</p>`;
  return pictured.length < list.length ? ` ${list.length - pictured.length} ${t('have no image and are only in the table.')}` : '';
}

// The hierarchy: what is part of what. A branch counts the shown items under it at any depth;
// "only this" pins it, so every other view shows just that branch.
function renderTree(list) {
  const shown = new Set(list.map(it => it.id)), count = new Map();
  for (const it of list) for (const node of it.reach?.[TREE] || []) count.set(node, (count.get(node) || 0) + 1);
  const when = it => it.year == null ? '' : ` <small>${it.end > it.year ? `${it.year}–${it.end}` : it.year}</small>`;
  const leaf = id => `<button type="button" class="leaf ${markOf(byId.get(id))}" data-id="${esc(id)}">${esc(thingName(id))}${when(byId.get(id))}</button>`;
  const branch = (id, trail, first) => {
    const kids = (below.get(id) || []).filter(kid => !trail.has(kid) && (count.get(kid) || shown.has(kid)));
    const inner = new Set(trail).add(id);
    const branches = kids.filter(kid => count.get(kid)).sort((a, b) => count.get(b) - count.get(a) || thingName(a).localeCompare(thingName(b)));
    const leaves = kids.filter(kid => !count.get(kid)).sort((a, b) => (byId.get(a).year ?? Infinity) - (byId.get(b).year ?? Infinity) || thingName(a).localeCompare(thingName(b)));
    return `<details class="node"${first ? ' open' : ''}><summary><b>${esc(thingName(id))}</b>${byId.has(id) ? when(byId.get(id)) : ''} <small>${count.get(id)}</small>
      <button type="button" class="mini" data-pin-role="${TREE}" data-pin-id="${esc(id)}">${t('only this')}</button>${byId.has(id) ? `<button type="button" class="mini" data-id="${esc(id)}">${t('card')}</button>` : ''}</summary>
      ${branches.map(kid => branch(kid, inner)).join('')}${leaves.slice(0, 80).map(leaf).join('')}${leaves.length > 80 ? `<p class="aside">+${leaves.length - 80} ${t('more')}</p>` : ''}</details>`;
  };
  const roots = [...count.keys()].filter(id => !above(id).length).sort((a, b) => count.get(b) - count.get(a));
  const loose = list.filter(it => !it.reach && !count.get(it.id));
  $('#view-tree').innerHTML = !list.length ? `<p class="empty">${t('Nothing matches these filters.')} <button type="button" id="clear">${t('Show everything')}</button></p>`
    : roots.map((id, i) => branch(id, new Set(), !i)).join('')
      + (loose.length ? `<details class="node"><summary><b>${t('Not part of anything on record')}</b> <small>${loose.length}</small></summary>${loose.slice(0, 200).map(it => leaf(it.id)).join('')}${loose.length > 200 ? `<p class="aside">+${loose.length - 200} ${t('more')}</p>` : ''}</details>` : '');
}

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
    return `<section class="num"><h3>${t(f.label)}</h3>${sourceOf(f.field)}${rows}${aside ? `<p class="aside">${aside}</p>` : ''}</section>`;
  });
  // How complete the data is, over this same selection: a gap is information, so it gets a number.
  const fields = [...LABELS].filter(([key]) => key !== 'name' && (key !== 'lat' || mapApi) && items.some(it => it[key] != null));
  blocks.push(`<section class="num"><h3>${t('How complete the data is')}</h3>${fields.map(([key, label]) =>
    bar('div', '', t(label), list.filter(it => it[key] != null && it[key] !== '').length, list.length, '#8d8474')).join('')}
    <p class="aside">${t('of')} ${list.length}</p></section>`);
  // Not a fact of the animals but of their caves: how few squares Europe counts (map.js says it).
  const habitat = mapApi?.habitatSentence(meta);
  if (habitat) blocks.push(`<section class="num"><h3>${t('Caves protected by Europe')}</h3>${habitat}</section>`);
  $('#view-numbers').innerHTML = `<div class="nums">${blocks.join('')}</div>`;
}

// --- the selected item ----------------------------------------------------------
function select(id, push = true, fit = true) {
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
      ${it.sci ? `<p class="sci"><em>${esc(it.sci)}</em></p>` : ''}
      <p class="where">${esc([loc(it, 'place'), it.end > it.year ? `${it.year}–${it.end}` : it.year].filter(v => v != null && v !== '').join(' · '))}</p>
      ${it.image ? `<img src="${esc(it.image)}" alt="" loading="lazy" onerror="this.remove()">${credit(it.photo)}` : ''}
      ${loc(it, 'desc') ? `<p>${esc(loc(it, 'desc'))}</p>` : ''}
      ${it.cells ? '' : `<p class="aside">${t('No record of it is placed to within 5 km, so it is not on the map.')}</p>`}
      <dl>${CONFIG.details.filter(([key]) => loc(it, key) != null && loc(it, key) !== '').map(([key, label]) => `<dt>${t(label)}</dt><dd>${esc(display(it, key))}</dd>`).join('')}</dl>
      ${links ? `<dl>${links}</dl>` : ''}
      ${cardSources(it)}
      ${from.length ? `<p class="prov">${from.join(' ')}</p>` : ''}
      <p class="prov"><button type="button" class="link" data-suggest="${esc(`${it.id} · ${it.name}`)}">${t('Suggest a correction')}</button></p>
      <p class="links">
        ${loc(it, 'url') ? `<a href="${esc(loc(it, 'url'))}" target="_blank" rel="noopener">${/wikipedia\.org/.test(loc(it, 'url')) ? 'Wikipedia' : t('Source')} ↗</a>` : ''}
        ${it.wikidata ? `<a href="https://www.wikidata.org/wiki/${esc(it.wikidata)}" target="_blank" rel="noopener">Wikidata ↗</a>` : ''}
        ${it.gbif ? `<a href="https://www.gbif.org/species/${esc(it.gbif)}" target="_blank" rel="noopener">GBIF ↗</a>` : ''}
        ${mapApi && state.view !== 'map' ? `<button type="button" id="show-on-map">${t('Show on the map')}</button>` : ''}
      </p>
      ${at < 0 ? '' : `<p class="walk"><button type="button" data-go="${esc(order[at - 1] ?? '')}"${at ? '' : ' disabled'} aria-label="${t('Previous')}">◀</button>
        <span>${at + 1} / ${order.length}</span><button type="button" data-go="${esc(order[at + 1] ?? '')}"${at < order.length - 1 ? '' : ' disabled'} aria-label="${t('Next')}">▶</button></p>`}`;
  }
  writeURL(push);
  // On the map, choosing an animal is what the map shows: its squares, fitted; closing the card
  // brings back every shown animal.
  if (state.view === 'map' && mapApi) mapApi.drawMap(items, it || null, colorOf, fit && !!it);
}

// --- the address bar ------------------------------------------------------------
// A move (a view, a selected item) pushes a history step. A refinement (typing, a chip, a bound)
// replaces it. Otherwise the back button is useless after thirty keystrokes.
function writeURL(push = false) {
  const p = new URLSearchParams();
  if (!SKIN) p.set('skin', 'victor');
  if (state.view !== VIEWS[0]) p.set('view', state.view);
  if (state.q) p.set('q', state.q);
  writeFacets(state, p);
  if (state.sel) p.set('w', state.sel);
  if (state.view === 'map' && mapApi) { mapApi.writeMap(p); if (mapApi.towns?.id) p.set('place', mapApi.towns.id); }
  if (chosen()) p.set('lang', lang);        // a language the reader picked travels with the link
  const url = location.pathname + (p.size ? `?${p}` : '');
  if (url !== location.pathname + location.search) history[push ? 'pushState' : 'replaceState'](null, '', url);
}
function readURL() {
  const p = new URLSearchParams(location.search);
  state.view = VIEWS.includes(p.get('view')) ? p.get('view') : VIEWS[0];
  state.q = p.get('q') || '';
  readFacets(state, p);
  syncInputs();
  const at = state.view === 'map' && mapApi ? mapApi.readMap(p) : false, town = state.view === 'map' && p.get('place');
  const placed = at || !!town;
  if (state.view === 'map') mapApi?.towns?.restore(p.get('place'), !at);
  select(p.get('w'), false, !placed);
  return placed;                             // the link says where the map looks: do not fit it
}

// --- events ---------------------------------------------------------------------
let typing = null;
const refine = () => { render(); writeURL(); };
$('#q').addEventListener('input', e => { clearTimeout(typing); typing = setTimeout(() => { state.q = e.target.value.trim(); refine(); }, 140); });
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
  const view = e.target.closest('button[data-view]'), sort = e.target.closest('[data-sort]');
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
  else if (e.target.id === 'pin') { state.pin = null; render({ fit: true }); writeURL(true); }
  else if (go) select(go.dataset.go, false);
  else if (open) { e.preventDefault(); select(open.dataset.id); }
  else if (e.target.closest('#only-hearts')) { state.onlyHearts = !state.onlyHearts; render(); }
  else if (e.target.closest('#hide-crosses')) { state.hideCrosses = !state.hideCrosses; render(); }
  else if (view) { state.view = view.dataset.view; state.shown = 120; state.rows = CONFIG.rows; render({ fit: state.view === 'map' }); writeURL(true); }
  else if (sort) { state.asc = state.sort === sort.dataset.sort ? !state.asc : true; state.sort = sort.dataset.sort; render(); }
  else if (row) select(row.dataset.id);
  else if (e.target.id === 'show-on-map') { const id = state.sel; state.view = 'map'; render(); writeURL(true); mapApi.focusItem(id); }
  else if (e.target.id === 'more-cards') { state.shown += 120; render(); }
  else if (e.target.id === 'more-rows') { state.rows += CONFIG.rows; render(); }
  else if (e.target.id === 'detail-close') select(null);
  else if (e.target.dataset.lang) { setLang(e.target.dataset.lang); storyLang = ''; mapApi?.relabelMap(); showSources(); buildFacets(); render(); select(state.sel, false); }
  else if (e.target.id === 'clear' || e.target.id === 'reset') reset();
});
function reset() {
  Object.assign(state, blank(), { marks: state.marks });     // the marks themselves stay: they are the reader's
  syncInputs();
  render({ fit: true }); writeURL();
}
window.addEventListener('popstate', () => { const placed = readURL(); render({ fit: !placed }); });
// The brand reloads the project to its clean default view (CONVENTIONS.md section 2).
$('.brand').addEventListener('click', e => { e.preventDefault(); history.replaceState(null, '', location.pathname + (SKIN ? '' : '?skin=victor')); location.reload(); });

// --- start ----------------------------------------------------------------------
const showSources = () => {
  // the version too: a phone has no room for its stamp in the bar
  $('#built').textContent = [meta.generated && `${t('Data built')} ${meta.generated}`, $('#build').textContent].filter(Boolean).join(' · ');
  $('#sources').innerHTML = aboutSources(meta.sources || []);
  for (const a of document.querySelectorAll('#series a')) a.search = `?lang=${lang}`;      // the sister maps open in the same language
};
const about = $('#about');
$('#about-open').addEventListener('click', () => about.showModal());
// Out by the ×, by a click outside, by Esc (the browser's own), or into the suggestions form.
about.addEventListener('click', e => { if (e.target === about || e.target.closest('.close, [data-suggest]')) about.close(); });
// On a phone everything but the animals waits behind one Menu button, and the filters are a second
// panel that the menu opens. One panel at a time, closed by its button, by Esc, by touching what is
// under it, or by the search key of the keyboard. A desktop shows both blocks in the page as always.
const menu = $('#menu'), menuOpen = $('#menu-open');
const openMenu = on => { menu.classList.toggle('open', on); menuOpen.setAttribute('aria-expanded', String(on)); };
const filters = $('#filters'), filtersOpen = $('#filters-open');
const openFilters = on => { filters.classList.toggle('open', on); filtersOpen.setAttribute('aria-expanded', String(on)); if (!on && filters.contains(document.activeElement)) document.activeElement.blur(); };
const underBar = () => document.documentElement.style.setProperty('--under-bar', `${$('#bar').getBoundingClientRect().bottom}px`);
new ResizeObserver(underBar).observe($('#bar'));
window.addEventListener('resize', underBar);
menuOpen.addEventListener('click', () => { underBar(); openFilters(false); openMenu(!menu.classList.contains('open')); });
filtersOpen.addEventListener('click', () => { underBar(); openFilters(true); });
$('#filters-done').addEventListener('click', () => openFilters(false));
menu.addEventListener('click', e => {
  const button = e.target.closest('button');
  if (!button) return;
  if (!button.dataset.lang) openMenu(false);      // the language stays open: the reader sees it change
  const what = button.dataset.menu;
  if (what === 'legend') mapApi?.openLegend();
  else if (what === 'locate') { $('#locate').classList.add('asked'); $('#locate').click(); }
  else if (what) $(`#${what}`).click();
});
$('main').addEventListener('pointerdown', () => { openFilters(false); openMenu(false); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && menu.classList.contains('open')) { e.preventDefault(); openMenu(false); return menuOpen.focus(); }
  if (!filters.classList.contains('open') || about.open) return;
  if (e.key === 'Escape') { e.preventDefault(); openFilters(false); menuOpen.focus(); }
  else if (e.key === 'Enter' && e.target.id === 'q') openFilters(false);
});
applyStatic();
try {
  const response = await fetch(new URL(`./data/items.json?v=${DATA_V}`, import.meta.url));
  if (!response.ok) throw new Error(response.status);
  ({ meta = {}, items = [], names = {}, up = {} } = await response.json());
  byId = new Map(items.map(it => [it.id, it]));
  TREE = meta.tree || null;
  NEEDS.tree = TREE || 'no hierarchy';
  for (const view of VIEWS) if (NEEDS[view] && !items.some(it => it[NEEDS[view]] != null)) $(`#bar [data-view=${view}]`).hidden = true;
  VIEWS = VIEWS.filter(view => !$(`#bar [data-view=${view}]`).hidden);
  if (TREE) {
    // everything above each item, at any depth, so a pin on a war finds the battles of its campaigns
    const climb = start => { const seen = new Set(), todo = [...start]; while (todo.length) { const n = todo.pop(); if (!seen.has(n)) { seen.add(n); todo.push(...above(n)); } } return [...seen]; };
    for (const it of items) if (it[TREE]) it.reach = { [TREE]: climb([].concat(it[TREE])) };
    for (const id of new Set([...items.map(it => it.id), ...Object.keys(up)])) for (const parent of above(id)) below.set(parent, [...(below.get(parent) || []), id]);
  }
  // Searching "verdi" must find his operas: the names of what an item points to, in every
  // language we hold, are words of that item too.
  const everyName = id => byId.has(id) ? [byId.get(id).name, byId.get(id).name_es] : names[id] || [];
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
  groups.forEach((g, i) => colors.set(g, g === '' ? '#867d70' : CONFIG.palette[i % CONFIG.palette.length]));
  showSources();
  if (VIEWS.includes('story')) {
    story = await import('./story.js?v=0.8.0');
    storyStats = (await fetch(new URL(`./data/layers.json?v=${DATA_V}`, import.meta.url)).then(r => r.json())).stats || {};
  }
  if (VIEWS.includes('map')) { mapApi = await import('./map.js?v=0.8.0'); mapApi.initMap(id => select(id), new URL(`./data/cells.json?v=${DATA_V}`, import.meta.url), new URL(`./data/layers.json?v=${DATA_V}`, import.meta.url), meta, () => writeURL()); }
  buildFacets();
  const placed = readURL();
  // Folded unless one of its filters is on: here the map needs the height more than the filters do.
  $('#more').open = OTHERS.some(f => f.kind === 'range' ? Object.values(state.f[f.field]).some(v => v != null && v !== false) : state.f[f.field].size);
  render({ fit: !placed });
} catch (err) {
  console.error(err);
  $('#note').textContent = t('The data could not be loaded. Check your connection and reload the page.');
  openFilters(true);      // the note lives there, and a phone would not show it
}
