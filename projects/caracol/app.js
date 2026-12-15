// La mecánica del caracol: an archive · the app. State, the views, and the address bar.
// What passes a filter is decided in filters.mjs and nowhere else.
import { FACETS, blank, passes, counts, valuesOf, bins, readFacets, writeFacets, fold } from './filters.mjs?v=0.10.6';
import { t, lang, setLang, applyStatic, chosen } from './i18n.js?v=0.10.6';
import { marks, toggleMark } from './marks.js?v=0.10.6';
import './tips.js?v=0.10.6';

const DATA_V = '0.10.6', BUILD_AT = '2026-12-15 23:01';   // BUILD_AT is stamped by scripts/stamp_build.py at deploy, do not edit
{ const b = document.getElementById('build'); if (b) b.textContent = BUILD_AT ? `v${DATA_V} · ${BUILD_AT}` : `v${DATA_V}`; }

// CHANGE ME (4 of 5): how YOUR data is named on screen. Labels are English here and get their
// Spanish in i18n.js; the i18n test fails until they do. The filters are declared in filters.mjs.
const CONFIG = {
  columns: [['date', 'Date'], ['name', 'Title'], ['season', 'Season'], ['group', 'Where it was found']],
  details: [['number', 'Episode number'], ['minutes', 'Minutes'], ['slot', 'Broadcast slot']],       // extra fields shown in the detail panel
  extra: [['desc', 'Summary'], ['date_check', 'How sure the date is']],   // fields named on screen that are not columns
  // Fields that point to other things (recipe kinds thing and things), shown in the card as links:
  // ['field', 'Label', 'Label seen from the other side']. A link to an item opens it; a link to
  // anything else pins it: "show only what points here". Example: [['advisor', 'Doctoral advisor', 'Students']]
  // The second label is empty on purpose: both relations are symmetric, so one side says it all.
  links: [['twin', 'Same title, another record', ''], ['same_day', 'Also dated this day', '']],
  palette: ['#37666a', '#b0503c', '#a1782b', '#8a4b6e', '#4f6f3a', '#3d5a8c', '#9a5b2e', '#6b5b95'],
  chips: 24,         // a chips facet shows this many values, the biggest first, and says how many it left out
  bars: 20,          // the same limit for the bars of the Numbers view
  rows: 400,         // the table draws this many rows at a time
};

// The sixteen areas: a sign and a colour each, so a row of them reads at a glance.
const AREAS = {
  'Astronomía y espacio': ['🔭', '#3d5a8c'], 'Física y química': ['⚛️', '#6b5b95'], 'Matemáticas': ['🔢', '#4a6fa5'],
  'Salud y medicina': ['🩺', '#b0503c'], 'Cerebro y mente': ['🧠', '#a0527a'], 'Biología y genética': ['🧬', '#4f7a3a'],
  'Naturaleza y medio ambiente': ['🌿', '#2f7d5b'], 'Geología y Tierra': ['🌋', '#8a5a2b'], 'Paleontología y prehistoria': ['🦴', '#9a7b3e'],
  'Historia y arqueología': ['🏛️', '#a1782b'], 'Tecnología e inteligencia artificial': ['🤖', '#37666a'], 'Energía': ['⚡', '#c08a1e'],
  'Lengua, educación y sociedad': ['💬', '#5d6d7e'], 'Mujeres en la ciencia': ['👩‍🔬', '#8e4585'], 'Motor y transporte': ['🚗', '#6c6c6c'],
  'Libros y divulgación': ['📚', '#7a5c3e'],
};
const areaChip = (a, extra = '') => { const [sign, hue] = AREAS[a] || ['', '#867d70']; return `style="--hue:${hue}" ${extra}><span aria-hidden="true">${sign}</span> ${esc(a)}`; };
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Every string the code builds goes through t() from i18n.js, written in English, single-quoted.

// A view exists if its button and its section exist in the page. Delete both to remove a view;
// add both, plus a render function below, to add one. The map module loads only if there is a map.
// A view with nothing to show (a map with no coordinates, a tree with no hierarchy) hides itself
// once the data is in, so one page serves every shape of project.
let VIEWS = [...document.querySelectorAll('[data-view]')].map(b => b.dataset.view);
const NEEDS = { map: 'lat', gallery: 'image', timeline: 'year', calendar: 'date', people: 'people' };
let mapApi = null;
// Hearts and crosses exist if the page has #marks. Without it nothing is drawn and nothing is hidden.
const MARKS = !!$('#marks');
// A field may carry a twin in another language (name_es beside name). Filters and colours use the
// base value; the screen shows the twin when the reader's language has one.
const loc = (it, key) => it[`${key}_${lang}`] ?? it[key];
const show = value => Array.isArray(value) ? value.join(', ') : value;
const span = (a, b) => a === b ? `${a}` : a < 0 || b < 0 ? `${a} – ${b}` : `${a}–${b}`;      // 1800–1899, and -200 – -1

const state = { ...blank(), marks: MARKS ? marks : new Map(), view: VIEWS[0], shown: 120, rows: CONFIG.rows, sel: null, sort: 'date', asc: false, cal: 'weeks', hue: 'group', psort: 'n', pasc: false, prows: 300 };
let items = [], meta = {}, byId = new Map(), names = {}, up = {};
// The hierarchy, when the data has one (meta.tree names the field): who is above and below whom.
let TREE = null;
const below = new Map(), pointedBy = new Map();          // id -> ids under it · 'role\nid' -> items pointing to it
const above = id => byId.has(id) ? [].concat(byId.get(id)[TREE] ?? []) : up[id] || [];
// The name of a thing an item points to: an item of ours, or a thing we only know by name.
const thingName = id => byId.has(id) ? loc(byId.get(id), 'name') : names[id] ? (lang === 'es' && names[id][1]) || names[id][0] : id;
// A field that points to things is shown by their names, never by their ids.
const LINKED = new Set(CONFIG.links.map(([key]) => key));
// Values that are our own words (where it was found, how sure the date is) are said in the reader's language.
const WORDS = new Set(['group', 'slot', 'date_check', 'date_from']);
const display = (it, key) => LINKED.has(key) || key === TREE ? [].concat(it[key] ?? []).map(thingName).join(', ') || undefined
  : WORDS.has(key) && it[key] != null ? t(it[key]) : show(loc(it, key));
const roleLabel = role => t((CONFIG.links.find(([key]) => key === role) || [])[1] || 'Part of');
const MAIN = FACETS.find(f => f.field === 'group');
// The facet in sight under the search is the topics: what a reader looks for. Where a record was
// found still gives the colours, but its chips sit with the other filters, after the season.
const TOP = FACETS.find(f => f.field === 'topics') || MAIN;
const OTHERS = FACETS.filter(f => f !== TOP && f !== MAIN);
if (MAIN && MAIN !== TOP) OTHERS.splice(Math.min(2, OTHERS.length), 0, MAIN);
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
  if (twin == null) return byId.has(value) || names[value] ? thingName(value) : t(value);   // a facet over things, or our own words
  return facet.many ? twin[hit[1]] ?? value : twin;
}
const groupName = g => nameOf(MAIN || { field: 'group' }, g);
const visible = () => items.filter(it => passes(it, state, state.view));

// --- render ---------------------------------------------------------------------
function render({ fit = false } = {}) {
  const list = visible();
  $('#count').textContent = list.length;
  $('#total').textContent = items.length;
  $('#reset').hidden = list.length === items.length;
  renderFacets();
  let note = '';
  for (const f of FACETS.filter(f => f.kind === 'range')) {
    const r = state.f[f.field], gaps = list.filter(it => it[f.field] == null).length;
    if ((r.min != null || r.max != null) && gaps && !r.known) note += ` ${gaps} ${t('with no')} “${t(f.label)}” ${t('pass that filter.')}`;
  }
  for (const v of VIEWS) {
    $(`#view-${v}`).hidden = state.view !== v;
    $(`[data-view=${v}]`).setAttribute('aria-pressed', String(state.view === v));
  }
  if (state.view === 'map' && mapApi) {
    const placed = mapApi.drawMap(list, colorOf, fit, markOf);
    if (placed < list.length) note += ` ${list.length - placed} ${t('have no coordinates and are only in the table.')}`;
  }
  // What was picked from the search suggestions stays in sight as a chip, each removable on its own.
  $('#picked').innerHTML = [...state.people].map(name => `<button type="button" class="picked" data-unpick="${esc(name)}" title="${t('Remove this filter')}"><small>${t('Person')}</small> ${esc(name)} <span aria-hidden="true">✕</span></button>`).join('');
  const pin = $('#pin');
  pin.hidden = !state.pin;
  if (state.pin) pin.textContent = `${roleLabel(state.pin.role)}: ${thingName(state.pin.id)} ✕`;
  $('#layout').hidden = state.view !== 'calendar';
  if (state.view === 'calendar') note += renderCalendar(list);
  if (state.view === 'table') renderTable(list);
  if (state.view === 'people') renderPeople(list);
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

function chipsOf(f, top) {
  const main = f === MAIN;
  const c = counts(items, state, f, state.view), picked = state.f[f.field], all = universe.get(f.field) || [];
  // The order never changes while you filter (biggest first, the unknown last): only the counts do.
  const shown = top ? all : all.filter((v, i) => i < CONFIG.chips || picked.has(v));
  return shown.map(v => f.field === 'topics' && v ? `<button type="button" class="chip area" data-facet="${f.field}" data-value="${esc(v)}" aria-pressed="${picked.has(v)}" ${areaChip(v)} <small>${c.get(v) || 0}</small></button>`
    : `<button type="button" class="chip${top ? '' : ' sm'}" data-facet="${f.field}" data-value="${esc(v)}" aria-pressed="${picked.has(v)}">
    ${main ? `<i style="background:${colors.get(v)}"></i>` : ''}${esc(nameOf(f, v))} <small>${c.get(v) || 0}</small></button>`).join('')
    + (all.length > shown.length ? `<span class="left-out">+${all.length - shown.length} ${t('more')}</span>` : '');
}
function renderFacets() {
  if (TOP) {
    $('#chips').innerHTML = chipsOf(TOP, true);
    const n = state.f[TOP.field].size, open = $('#chips').classList.contains('open');
    $('#chips-more').textContent = open ? t('Show fewer') : t('Show all topics') + (n ? ` · ${t('picked')}: ${n}` : '');
    $('#chips-more').setAttribute('aria-expanded', String(open));
  }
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
      (f.many ? [...(universe.get(f.field) || [])].sort((a, b) => (a === '') - (b === '') || (c.get(b) || 0) - (c.get(a) || 0)) : universe.get(f.field) || []).map(v => `<option value="=${esc(v)}"${picked.has(v) ? ' selected' : ''}>${esc(nameOf(f, v))} (${c.get(v) || 0})</option>`).join('')}</select>`;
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
  // A record with no value goes last whichever way the column is sorted: a gap is not the newest date.
  const value = (it, key) => display(it, key);
  return [...list].sort((a, b) => {
    const x = value(a, state.sort), y = value(b, state.sort);
    if (x == null || y == null) return (x == null) - (y == null);
    return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))) * (state.asc ? 1 : -1);
  });
}
function renderTable(list) {
  const all = sorted(list), rows = all.slice(0, state.rows);
  const head = CONFIG.columns.map(([key, label]) => `<th><button type="button" data-sort="${key}">${t(label)}${state.sort === key ? (state.asc ? ' ▲' : ' ▼') : ''}</button></th>`).join('');
  const body = rows.map(it => `<tr data-id="${esc(it.id)}" class="${markOf(it)}" tabindex="0">${CONFIG.columns.map(([key]) => `<td>${esc(display(it, key) ?? '')}</td>`).join('')}${MARKS ? `<td class="mk">${markButtons(it)}</td>` : ''}</tr>`).join('');
  $('#view-table').innerHTML = list.length
    ? `<table><thead><tr>${head}${MARKS ? `<th class="mk" aria-label="${t('Your marks')}"></th>` : ''}</tr></thead><tbody>${body}</tbody></table>`
      + (all.length > rows.length ? `<p class="aside"><button type="button" id="more-rows">${t('Show more')}</button> ${rows.length} / ${all.length}</p>` : '')
    : `<p class="empty">${t('Nothing matches these filters.')} <button type="button" id="clear">${t('Show everything')}</button></p>`;
}

// One square per day, a block per season (September to August). A coloured square is a day with
// at least one record of the current selection; an empty one is a day with none FOUND, which is
// not the same as a day with no programme. The square opens the record; the card lists the rest.
const MONTHS = () => Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(2001, (i + 8) % 12, 1)).toLocaleDateString(lang, { month: 'short', timeZone: 'UTC' }));
const longDate = iso => new Date(`${iso}T12:00:00Z`).toLocaleDateString(lang, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
// What the colour of a day says. 'group' is where the record was found (one colour, as always);
// the others can give a day several colours, and the square or the bar is then split.
const HUES = [['group', 'Source'], ['topics', 'Topic'], ['people', 'Regular voices']];
const VOICE_HUES = ['#37666a', '#b0503c', '#a1782b', '#8a4b6e', '#4f6f3a', '#3d5a8c', '#c0793a', '#6b5b95', '#2f8f83', '#b5476b'];
const OTHER = '#a9a195';
let voices = null;   // the ten people named most, over everything: name -> colour
const voiceHues = () => voices || (voices = (() => {
  const n = new Map();
  for (const it of items) for (const name of it.people || []) if (!it.people_role?.[name]) n.set(name, (n.get(name) || 0) + 1);
  return new Map([...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, VOICE_HUES.length).map(([name], i) => [name, VOICE_HUES[i]]));
})());
// The colours of one day, most four: [[colour, what it stands for], ...]
function dayHues(here, lead_) {
  if (markOf(lead_) === 'cross') return [[GREY, '']];
  const uniq = pairs => { const seen = new Set(); return pairs.filter(([, k]) => !seen.has(k) && seen.add(k)).slice(0, 4); };
  if (state.hue === 'topics') { const got = uniq(here.flatMap(it => (it.topics || []).map(a => [(AREAS[a] || [])[1] || OTHER, a]))); return got.length ? got : [[OTHER, '']]; }
  if (state.hue === 'people') { const v = voiceHues(), got = uniq(here.flatMap(it => (it.people || []).filter(n => v.has(n)).map(n => [v.get(n), n]))); return got.length ? got : [[OTHER, '']]; }
  return [[colorOf(lead_), lead_.group ?? '']];
}

function renderCalendar(list) {
  const dated = list.filter(it => it.date), box = $('#view-calendar');
  if (!dated.length) { box.innerHTML = `<p class="empty">${t('Nothing dated in this selection.')} <button type="button" id="clear">${t('Show everything')}</button></p>`; return ''; }
  const byDay = new Map();
  for (const it of dated) { if (!byDay.has(it.date)) byDay.set(it.date, []); byDay.get(it.date).push(it); }
  // Days that have a record the filters leave out: drawn pale, so the calendar keeps its shape.
  const anyDay = new Set(items.filter(it => it.date).map(it => it.date)), filtered = list.length < items.length;
  const startOf = iso => Number(iso.slice(0, 4)) - (Number(iso.slice(5, 7)) >= 9 ? 0 : 1);
  const all = items.filter(it => it.date).map(it => startOf(it.date));
  const first = Math.min(...all), last = Math.max(...all), months = MONTHS();
  const C = 12, LEFT = 14, TOP = 16, DAY = 86400000;
  const undated = list.length - dated.length;
  const modes = `<div class="cal-top"><div class="segs" role="group" aria-label="${t('Layout')}">${[['weeks', 'Weeks'], ['line', 'Year in a line']].map(([k, label]) =>
    `<button type="button" data-cal="${k}" aria-pressed="${state.cal === k}">${t(label)}</button>`).join('')}</div>${undated ? `<small>${undated} ${t('have no date and are in the table')}</small>` : ''}</div>`;
  $('#layout').innerHTML = modes;      // in the header, under the views: it belongs to the calendar, not to the data
  // The key: what each colour is, drawn with the same squares as the calendar.
  const sq = (inner) => `<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">${inner}</svg>`;
  const present = [...new Set(dated.map(it => it.group ?? ''))].sort((a, b) => [...colors.keys()].indexOf(a) - [...colors.keys()].indexOf(b));
  const entries = () => {
    if (state.hue === 'topics') { const seen = new Set(dated.flatMap(it => it.topics || [])); return [...Object.entries(AREAS).filter(([a]) => seen.has(a)).map(([a, [sign, hue]]) => [hue, `${sign} ${esc(a)}`]), [OTHER, t('no topic')]]; }
    if (state.hue === 'people') return [...[...voiceHues()].map(([name, hue]) => [hue, esc(name)]), [OTHER, t('none of these ten')]];
    return present.map(g => [colors.get(g) || '#867d70', esc(groupName(g))]);
  };
  const key = line => `<ul class="cal-key" aria-label="${t('Key')}">${entries().map(([hue, label]) => `<li>${sq(`<rect x="1" y="1" width="10" height="10" rx="2" fill="${hue}"/>`)}${label}</li>`).join('')}${state.hue === 'group' ? '' : `<li>${sq(`<rect x="1" y="1" width="5" height="10" fill="#37666a"/><rect x="6" y="1" width="5" height="10" fill="#b0503c"/>`)}${t('several that day: the mark is split')}</li>`}${
    line ? '' : `<li>${sq(`<rect x="1" y="1" width="10" height="10" rx="2" fill="#867d70"/><circle cx="9" cy="3" r="1.8" fill="#fff" stroke="#241a12" stroke-width=".6"/>`)}${t('more than one record that day')}</li>`}${filtered ? `<li>${sq(`<rect x="1" y="1" width="10" height="10" rx="2" fill="#cdc6b8"/>`)}${t('a record outside your selection')}</li>` : ''}<li>${sq(`<rect x="1" y="1" width="10" height="10" rx="2" fill="#ece7dd" stroke="#d8d1c4" stroke-width=".5"/>`)}${t('nothing found that day')}</li></ul>`;
  const hueSwitch = `<div class="hue-pick"><span>${t('Colour by')}</span><div class="segs" role="group" aria-label="${t('Colour by')}">${HUES.map(([k, label]) =>
    `<button type="button" data-hue="${k}" aria-pressed="${state.hue === k}">${t(label)}</button>`).join('')}</div></div>`;
  const tip = (iso, here) => `<title>${esc(longDate(iso))}\n${here.map(it => `${esc(loc(it, 'name'))} · ${esc(t(it.group))}`).join('\n')}</title>`;
  if (state.cal === 'line') {
    // Every day of the season from left to right, one row per season: September on the left, August on the right.
    const W = 3, ROW = 16, L = 64, T = 18;
    let rows = '', drawn = 0, heads = '';
    const spans = [];   // where each month starts and how many days it has, to shade every other one
    for (let m = 0, x = 0; m < 12; m++) {
      const len = new Date(Date.UTC(2001, (m + 8) % 12 + 1, 0)).getUTCDate();
      spans.push([x, len]);
      heads += `<line x1="${L + x * W}" x2="${L + x * W}" y1="${T - 4}" y2="100%" class="mline"/><text x="${L + x * W + 2}" y="11" class="month">${esc(months[m])}</text>`;
      x += len;
    }
    for (let y = last; y >= first; y--) {
      const from = Date.UTC(y, 8, 1), to = Date.UTC(y + 1, 7, 31), top = T + drawn * ROW;
      let cells = '', n = 0, dimmed = 0;
      for (let ms = from; ms <= to; ms += DAY) {
        const d = new Date(ms), iso = d.toISOString().slice(0, 10), here = byDay.get(iso);
        if (!here) { if (anyDay.has(iso)) { const c2 = Math.round((Date.UTC(d.getUTCMonth() >= 8 ? 2001 : 2002, d.getUTCMonth(), Math.min(d.getUTCDate(), d.getUTCMonth() === 1 ? 28 : 31)) - Date.UTC(2001, 8, 1)) / DAY); cells += `<rect x="${L + c2 * W}" y="${top}" width="${W - 0.4}" height="${ROW - 4}" class="out"/>`; dimmed++; } continue; }
        // 29 February shares the column of 28: the months stay aligned between years
        const col = Math.round((Date.UTC(d.getUTCMonth() >= 8 ? 2001 : 2002, d.getUTCMonth(), Math.min(d.getUTCDate(), d.getUTCMonth() === 1 ? 28 : 31)) - Date.UTC(2001, 8, 1)) / DAY);
        const lead_ = here.find(it => it.id === state.sel) || here[0];
        n += here.length;
        const hues = dayHues(here, lead_), hh = (ROW - 4) / hues.length;
        cells += (hues.length > 1 ? hues : []).map(([hue], k) => `<rect x="${L + col * W}" y="${(top + k * hh).toFixed(2)}" width="${W - 0.4}" height="${hh.toFixed(2)}" fill="${hue}" class="part"/>`).join('');
        cells += `<rect x="${L + col * W}" y="${top}" width="${W - 0.4}" height="${ROW - 4}" fill="${hues.length > 1 ? 'transparent' : hues[0][0]}" class="on ${markOf(lead_)}${here.some(it => it.id === state.sel) ? ' sel' : ''}" data-id="${esc(lead_.id)}">${tip(iso, here)}</rect>`;
      }
      if (!n && !dimmed) continue;
      rows += `${spans.map(([x0, len], m) => `<rect x="${L + x0 * W}" y="${top}" width="${len * W}" height="${ROW - 4}" class="off${m % 2 ? ' alt' : ''}"/>`).join('')}<text x="0" y="${top + 10}" class="lane">${y}-${String(y + 1).slice(2)}</text>${cells}<text x="${L + 365 * W + 6}" y="${top + 10}" class="month">${n}</text>`;
      drawn++;
    }
    const H = T + drawn * ROW + 4;
    box.innerHTML = `${hueSwitch}${key(true)}<p class="legend">${t('One row per season, one mark per day, September on the left and August on the right. A coloured mark is a day with a record, by where it was found; the number is the records in that row. A gap is a day with nothing found, which does not mean there was no programme.')}</p>
      <div class="line-scroll"><svg class="yearline" viewBox="0 0 ${L + 365 * W + 40} ${H}" role="img" aria-label="${t('Year in a line')}">${heads.replaceAll('100%', String(H))}${rows}</svg></div>`;
    return '';
  }
  const initials = [1, 2, 3, 4, 5, 6, 7].map((n, i) => `<text x="0" y="${TOP + i * C + 8.5}" class="dow">${({ es: 'LMXJVSD' }[lang] || 'MTWTFSS')[i]}</text>`).join('');
  let html = '', skipped = 0;
  for (let y = last; y >= first; y--) {
    const from = Date.UTC(y, 8, 1), to = Date.UTC(y + 1, 7, 31), lead = (new Date(from).getUTCDay() + 6) % 7;   // Monday on top
    let cells = '', labels = '', bounds = '', found = 0, days = 0, dim = 0;
    for (let ms = from, i = 0; ms <= to; ms += DAY, i++) {
      const d = new Date(ms), iso = d.toISOString().slice(0, 10), col = Math.floor((i + lead) / 7), row = (i + lead) % 7;
      const here = byDay.get(iso), x = LEFT + col * C, yy = TOP + row * C;
      if (d.getUTCDate() === 1) {
        labels += `<text x="${x}" y="11" class="month">${esc(months[(d.getUTCMonth() + 4) % 12])}</text>`;
        // The border between this month and the one before, along the gaps between squares: down the
        // left of this week from the 1st, and a step up along the top of the 1st when it is not a Monday.
        const gx = x - 1, gy = yy - 1, bottom = TOP + 7 * C - 1;
        if (i) bounds += row ? `M${gx + C} ${TOP - 1}V${gy}H${gx}V${bottom}` : `M${gx} ${TOP - 1}V${bottom}`;
      }
      if (!here) { const out = anyDay.has(iso); dim += out; cells += `<rect x="${x}" y="${yy}" width="10" height="10" rx="2" class="${out ? 'out' : row > 4 ? 'off we' : 'off'}"/>`; continue; }
      found += here.length; days++;
      const lead_ = here.find(it => it.id === state.sel) || here[0];
      const hues = dayHues(here, lead_);
      cells += `<rect x="${x}" y="${yy}" width="10" height="10" rx="2" fill="${hues[0][0]}" class="on ${markOf(lead_)}${here.some(it => it.id === state.sel) ? ' sel' : ''}" data-id="${esc(lead_.id)}" tabindex="0">${tip(iso, here)}</rect>`
        + hues.slice(1).map(([hue], k) => `<rect x="${(x + (k + 1) * 10 / hues.length).toFixed(2)}" y="${yy}" width="${(10 / hues.length).toFixed(2)}" height="10" fill="${hue}" class="part"/>`).join('')
        + (here.length > 1 ? `<circle cx="${x + 8}" cy="${yy + 2}" r="1.6" class="many"/>` : '');
    }
    if (!days && !dim) { skipped++; continue; }
    html += `<section class="season"><h3>${y}-${y + 1} <small>${days} ${t('days with a programme')} · ${found} ${t('records')}</small></h3>
      <svg viewBox="0 0 ${LEFT + 54 * C} ${TOP + 7 * C}" role="img" aria-label="${y}-${y + 1}">${initials}${labels}${cells}${bounds ? `<path d="${bounds}" class="mbound"/>` : ''}</svg></section>`;
  }
  box.innerHTML = `${hueSwitch}${key(false)}<p class="legend">${t('One square per day, Monday on top, each season from September to August. A coloured square is a day with a record, by where it was found; a dot marks more than one. A grey square is a day with nothing found, which does not mean there was no programme.')}</p><div class="seasons">${html}</div>`;
  return (skipped ? ` ${skipped} ${t('seasons have nothing in this selection and are not drawn.')}` : '');
}

// The people named in the current selection: how many records name each, and the first and the
// last of them. A lens on the same filters as every other view; a row is a filter.
function renderPeople(list) {
  const who = new Map();
  for (const it of list) for (const name of it.people || []) {
    const row = who.get(name) || who.set(name, { name, n: 0, first: null, last: null }).get(name);
    row.n++;
    if (it.date && (!row.first || it.date < row.first)) row.first = it.date;
    if (it.date && (!row.last || it.date > row.last)) row.last = it.date;
  }
  const box = $('#view-people');
  if (!who.size) { box.innerHTML = `<p class="empty">${t('No person is named in this selection.')} <button type="button" id="clear">${t('Show everything')}</button></p>`; return; }
  const key = state.psort, dir = state.pasc ? 1 : -1;
  const rows = [...who.values()].sort((a, b) => (key !== 'n' && key !== 'name' && (!a[key] || !b[key]) ? (!a[key]) - (!b[key]) : 0) || (key === 'n' ? a.n - b.n : key === 'name' ? a.name.localeCompare(b.name) : String(a[key] || '').localeCompare(String(b[key] || ''))) * dir || b.n - a.n || a.name.localeCompare(b.name));
  const head = [['name', 'Person'], ['n', 'Records'], ['first', 'First'], ['last', 'Last']].map(([k, label]) =>
    `<th><button type="button" data-psort="${k}">${t(label)}${key === k ? (state.pasc ? ' ▲' : ' ▼') : ''}</button></th>`).join('');
  const top = rows.reduce((m, r) => Math.max(m, r.n), 0), shown = rows.slice(0, state.prows);
  box.innerHTML = `<p class="legend">${who.size} ${t('people named in')} ${list.length} ${t('records')}. ${t('Names are read out of titles and summaries by a program: some are missing, and a person named is not always a guest.')} ${t('First and last are the dates of the first and the last record that names them, among those located.')}</p>
    <table class="people"><thead><tr>${head}</tr></thead><tbody>${shown.map(r => `<tr data-pick="p:${esc(r.name)}" tabindex="0" class="${state.people.has(r.name) ? 'on' : ''}" title="${t('Show only the records that name this person')}">
      <td>${esc(r.name)}</td><td class="n"><i style="width:${(r.n / top * 100).toFixed(1)}%"></i><span>${r.n}</span></td><td>${r.first || ''}</td><td>${r.last || ''}</td></tr>`).join('')}</tbody></table>`
    + (rows.length > shown.length ? `<p class="aside"><button type="button" id="more-people">${t('Show all')} (${rows.length})</button> ${shown.length} / ${rows.length}</p>` : '');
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
  const pictured = list.filter(it => it.image), shown = pictured.slice(0, state.shown);
  $('#view-gallery').innerHTML = pictured.length
    ? `<div class="cards">${shown.map(it => `<button type="button" class="card ${markOf(it)}" data-id="${esc(it.id)}">
        <img src="${esc(it.image)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">
        <b>${esc(loc(it, 'name'))}</b><small>${esc(loc(it, 'group') || '')}</small></button>`).join('')}</div>`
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
    return `<section class="num"><h3>${t(f.label)}</h3>${rows}${aside ? `<p class="aside">${aside}</p>` : ''}</section>`;
  });
  // Who is named most in this selection. A bar is a filter, like every other bar here.
  const who = new Map();
  for (const it of list) for (const name of it.people || []) if (!it.people_role?.[name]) who.set(name, (who.get(name) || 0) + 1);
  const top = [...who].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, CONFIG.bars);
  if (top.length) blocks.push(`<section class="num"><h3>${t('People named most')}</h3>${top.map(([name, n]) =>
    bar('button', `type="button" data-pick="p:${esc(name)}" aria-pressed="${state.people.has(name)}"`, name, n, top[0][1], 'var(--accent)')).join('')}
    <p class="aside">${who.size > top.length ? `+${who.size - top.length} ${t('more')}. ` : ''}${t('Names are read out of titles and summaries by a program: some are missing, and a person named is not always a guest.')} ${t('The director is in every record and is left out of these bars.')}</p></section>`);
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
    if (from.length) from.unshift(`${t('What each source gave')}:`);
    const facts = [it.date ? longDate(it.date) : t('No date in any source'), it.season && `${t('Season')} ${it.season}`,
      it.number && `${t('no.')} ${it.number}`, it.minutes && `${it.minutes} min`, it.slot && t(it.slot)].filter(Boolean);
    const descFrom = Object.entries(it.from || {}).find(([, fields]) => fields.includes('desc'));
    // Where to hear it: only pages with their owner's player. No audio file is ever linked.
    const doors = (it.links || []).map(([source, url, retrieved]) => `<li><a href="${esc(url)}" target="_blank" rel="noopener">${esc(source)} ↗</a>
      <small>${[/artxiboa|guau\.eus/.test(url) && t('may ask you to register'), retrieved && `${t('retrieved')} ${retrieved}`].filter(Boolean).join(' · ')}</small></li>`).join('');
    const dates = (it.dates || []).map(([source, date]) => `<dt>${esc(t(source))}</dt><dd>${date}</dd>`).join('');
    const notes = [it.season_from === 'date' && t('The season is worked out from the date, no source states it.'),
      it.inferred && `${t('Joined by the date and a similar title, an inference of this catalogue and not a statement of either source')}: ${it.inferred.map(esc).join(', ')}.`,
      it.date_from === 'eitb.eus last update' && t('The only date is the last update of the page, which can be later than the broadcast.')].filter(Boolean);
    $('#detail-body').innerHTML = `
      ${markButtons(it)}
      <p class="kicker"><i style="background:${colorOf(it)}"></i>${esc(groupName(it.group ?? ''))}</p>
      <h2>${esc(loc(it, 'name'))}</h2>
      <p class="where">${esc(facts.join(' · '))}</p>
      ${it.desc ? `<p>${esc(it.desc)}</p><p class="prov">${t('Summary as published by')} ${esc(descFrom ? descFrom[0] : '')}.${it.fixed?.desc ? ` ${t('Corrected by hand')}: ${esc(it.fixed.desc)}.` : ''}${it.desc_lang === 'eu' ? ` ${t('Only a Basque summary was found.')}` : ''}</p>` : `<p class="prov">${t('No summary in any source.')}</p>`}
      ${it.people ? `<h3>${t('People named')}</h3><p class="linked">${it.people.map(name => `<button type="button" class="link" data-pick="p:${esc(name)}" title="${t('Show only the records that name this person')}">${esc(name)}</button>`).join('')}</p>
        <p class="prov">${t('Read out of the title and the summary by a program, not stated as a list by any source.')}${Object.entries(it.people_role || {}).map(([name, role]) => ` ${esc(name)}: ${esc(role)}; ${t('filed under every record for that role, whether or not the source names them.')}`).join('')}</p>` : ''}
      ${it.topics ? `<h3>${t('Topics')}</h3><p class="linked">${it.topics.map(a => `<button type="button" class="chip area" data-facet="topics" data-value="${esc(a)}" ${areaChip(a)}</button>`).join('')}</p>
        <p class="prov">${t('Worked out by a program from the words of each part of the title and the summary: a guide, not a classification by the programme.')}</p>` : ''}
      ${it.subtopics ? `<h3>${t('Fine topics (model)')}</h3><p class="linked">${it.subtopics.map(a => `<button type="button" class="link" data-facet="subtopics" data-value="${esc(a)}">${esc(a)}</button>`).join('')}</p>
        <p class="prov">${t('Found by a statistical model that groups sentences by the words they share; the names were given by hand. It misses much and is sometimes wrong.')}</p>` : ''}
      <h3>${t('Where to listen')}</h3>
      <ul class="doors">${doors}</ul>
      ${dates ? `<h3>${t('The date, source by source')}</h3><dl>${dates}</dl><p class="prov">${t(it.date_check)}. ${t('Shown')}: ${esc(t(it.date_from))}.</p>` : ''}
      ${links ? `<dl class="rel">${links}</dl>` : ''}
      ${notes.map(n => `<p class="prov">${n}</p>`).join('')}
      ${from.length ? `<p class="prov">${from.join(' ')}</p>` : ''}
      <p class="prov"><button type="button" class="link" data-suggest="${esc(`${it.id} · ${it.name}${it.date ? ` (${it.date})` : ''}`)}">${t('Suggest a correction')}</button></p>
      ${at < 0 ? '' : `<p class="walk"><button type="button" data-go="${esc(order[at - 1] ?? '')}"${at ? '' : ' disabled'} aria-label="${t('Previous')}">◀</button>
        <span>${at + 1} / ${order.length}</span><button type="button" data-go="${esc(order[at + 1] ?? '')}"${at < order.length - 1 ? '' : ' disabled'} aria-label="${t('Next')}">▶</button></p>`}`;
    if (state.view === 'calendar') { document.querySelectorAll('#view-calendar rect.sel').forEach(r => r.classList.remove('sel')); document.querySelector(`#view-calendar rect[data-id="${CSS.escape(it.id)}"]`)?.classList.add('sel'); }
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
  if (state.cal !== 'weeks') p.set('cal', state.cal);
  if (state.hue !== 'group') p.set('col', state.hue);
  writeFacets(state, p);
  if (state.sel) p.set('w', state.sel);
  if (chosen()) p.set('lang', lang);        // a language the reader picked travels with the link
  const url = location.pathname + (p.size ? `?${p}` : '');
  if (url !== location.pathname + location.search) history[push ? 'pushState' : 'replaceState'](null, '', url);
}
function readURL() {
  const p = new URLSearchParams(location.search);
  state.view = VIEWS.includes(p.get('view')) ? p.get('view') : VIEWS[0];
  state.q = p.get('q') || '';
  state.cal = p.get('cal') === 'line' ? 'line' : 'weeks';
  state.hue = HUES.some(([k]) => k === p.get('col')) ? p.get('col') : 'group';
  readFacets(state, p);
  syncInputs();
  select(p.get('w'), false);
}

// --- events ---------------------------------------------------------------------
let typing = null;
const refine = () => { render(); writeURL(); };
$('#q').addEventListener('input', e => { drawSuggest(); clearTimeout(typing); typing = setTimeout(() => { state.q = e.target.value.trim(); refine(); }, 140); });
$('#q').addEventListener('focus', () => drawSuggest());
$('#q').addEventListener('keydown', e => {
  if (e.key === 'Escape') $('#suggest').hidden = true;
  if (e.key === 'ArrowDown') { e.preventDefault(); $('#suggest [data-pick]')?.focus(); }
});
$('#suggest').addEventListener('keydown', e => {
  const all = [...document.querySelectorAll('#suggest [data-pick]')], at = all.indexOf(document.activeElement);
  if (e.key === 'ArrowDown') { e.preventDefault(); all[Math.min(at + 1, all.length - 1)]?.focus(); }
  if (e.key === 'ArrowUp') { e.preventDefault(); (all[at - 1] || $('#q')).focus(); }
  if (e.key === 'Escape') { $('#suggest').hidden = true; $('#q').focus(); }
});
// The search proposes what it recognises: a person named in the records, or a season. Picking one
// turns the typed words into a filter that stays as a chip; typing on keeps searching the text.
let PEOPLE = [];                        // [name, folded name, records], most named first
function drawSuggest() {
  const box = $('#suggest'), words = fold($('#q').value).split(/\s+/).filter(Boolean);
  if (!words.length || words.join('').length < 2) { box.hidden = true; return; }
  const people = PEOPLE.filter(([name, folded]) => !state.people.has(name) && words.every(w => folded.includes(w))).slice(0, 8);
  const seasons = (universe.get('season') || []).filter(v => v && words.every(w => v.includes(w))).slice(0, 4);
  const item = (spec, label, sub) => `<button type="button" class="s-item" role="option" data-pick="${esc(spec)}"><span>${esc(label)}</span><span class="s-sub">${esc(sub)}</span></button>`;
  box.innerHTML = (people.length ? `<p class="s-head">${t('People')}</p>${people.map(([name, , n]) => item(`p:${name}`, name, `${n} ${t('records')}`)).join('')}` : '')
    + (seasons.length ? `<p class="s-head">${t('Seasons')}</p>${seasons.map(v => item(`s:${v}`, v, '')).join('')}` : '');
  box.hidden = !box.innerHTML;
}
function pick(spec) {
  const kind = spec.slice(0, 1), key = spec.slice(2);
  if (kind === 'p') { if (state.people.has(key) && !$('#suggest').contains(document.activeElement)) state.people.delete(key); else state.people.add(key); }
  if (kind === 's') state.f.season = new Set([key]);
  if (!$('#suggest').hidden) { state.q = ''; $('#q').value = ''; }
  $('#suggest').hidden = true;
  render({ fit: true }); writeURL(true);
  if (state.sel) select(state.sel, false);
}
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
  if (e.target.closest('#about-open')) { $('#about').showModal(); return; }
  if (e.target.closest('#about-close') || e.target === $('#about')) { $('#about').close(); return; }
  if (e.target.closest('#chips-more')) { $('#chips').classList.toggle('open'); renderFacets(); return; }
  if (!e.target.closest('.search-box')) $('#suggest').hidden = true;
  const picked = e.target.closest('[data-pick]'), unpick = e.target.closest('[data-unpick]'), cal = e.target.closest('[data-cal]');
  if (picked) { e.preventDefault(); return pick(picked.dataset.pick); }
  if (unpick) { state.people.delete(unpick.dataset.unpick); render(); writeURL(true); return; }
  if (cal) { state.cal = cal.dataset.cal; render(); writeURL(true); return; }
  const hue = e.target.closest('[data-hue]');
  if (hue) { state.hue = hue.dataset.hue; render(); writeURL(true); return; }
  const psort = e.target.closest('[data-psort]');
  if (psort) { state.pasc = state.psort === psort.dataset.psort ? !state.pasc : psort.dataset.psort === 'name' || psort.dataset.psort === 'first'; state.psort = psort.dataset.psort; render(); return; }
  if (e.target.id === 'more-people') { state.prows = Infinity; render(); return; }   // the first 300, then all of them
  const mark = e.target.closest('[data-mark]'), value = e.target.closest('button[data-value]'), bin = e.target.closest('[data-min]');
  const pinIt = e.target.closest('[data-pin-id]'), go = e.target.closest('[data-go]'), open = e.target.closest('button[data-id]:not(.card)');
  const view = e.target.closest('[data-view]'), sort = e.target.closest('[data-sort]');
  const row = e.target.closest('tr[data-id], circle[data-id], line[data-id], rect[data-id], .card[data-id]');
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
  else if (e.target.closest('#trial-hint')) { const b = $('#trial-hint'); b.setAttribute('aria-expanded', String(b.getAttribute('aria-expanded') !== 'true')); }
  else if (e.target.closest('#only-hearts')) { state.onlyHearts = !state.onlyHearts; render(); }
  else if (e.target.closest('#hide-crosses')) { state.hideCrosses = !state.hideCrosses; render(); }
  else if (view) { state.view = view.dataset.view; state.shown = 120; state.rows = CONFIG.rows; render({ fit: state.view === 'map' }); writeURL(true); }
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
  Object.assign(state, blank(), { marks: state.marks });     // the marks themselves stay: they are the reader's
  syncInputs();
  render({ fit: true }); writeURL();
}
window.addEventListener('popstate', () => { readURL(); render(); });
// The brand reloads the project to its clean default view (CONVENTIONS.md section 2).
$('.brand').addEventListener('click', e => { e.preventDefault(); history.replaceState(null, '', location.pathname); location.reload(); });

// --- start ----------------------------------------------------------------------
const showSources = () => { $('#sources').textContent = [meta.generated && `${t('Data built')} ${meta.generated}`,
  ...(meta.sources || []).map(s => `${s.name}, ${t('retrieved')} ${s.retrieved}`)].filter(Boolean).join('\n'); };
applyStatic();
try {
  const response = await fetch(new URL(`./data/items.json?v=${DATA_V}`, import.meta.url));
  if (!response.ok) throw new Error(response.status);
  ({ meta = {}, items = [], names = {}, up = {} } = await response.json());
  byId = new Map(items.map(it => [it.id, it]));
  TREE = meta.tree || null;
  NEEDS.tree = TREE || 'no hierarchy';
  for (const view of VIEWS) if (NEEDS[view] && !items.some(it => it[NEEDS[view]] != null)) $(`[data-view=${view}]`).hidden = true;
  VIEWS = VIEWS.filter(view => !$(`[data-view=${view}]`).hidden);
  if (TREE) {
    // everything above each item, at any depth, so a pin on a war finds the battles of its campaigns
    const climb = start => { const seen = new Set(), todo = [...start]; while (todo.length) { const n = todo.pop(); if (!seen.has(n)) { seen.add(n); todo.push(...above(n)); } } return [...seen]; };
    for (const it of items) if (it[TREE]) it.reach = { [TREE]: climb([].concat(it[TREE])) };
    for (const id of new Set([...items.map(it => it.id), ...Object.keys(up)])) for (const parent of above(id)) below.set(parent, [...(below.get(parent) || []), id]);
  }
  // Searching "verdi" must find his operas: the names of what an item points to, in every
  // language we hold, are words of that item too.
  const everyName = id => byId.has(id) ? [byId.get(id).name, byId.get(id).name_es] : names[id] || [];
  // Not here: the links of this project are "same day" and "same title", and the title of a neighbour is not a word of this record.
  void everyName;
  for (const [role] of [...CONFIG.links, ...(TREE ? [[TREE]] : [])]) for (const it of items) for (const id of [].concat(it[role] ?? [])) {
    const key = `${role}\n${id}`;
    if (!pointedBy.has(key)) pointedBy.set(key, []);
    if (!pointedBy.get(key).includes(it.id)) pointedBy.get(key).push(it.id);
  }
  for (const [key] of CONFIG.columns) if (items.some(it => typeof it[key] === 'number')) numeric.add(key);
  { const n = new Map(); for (const it of items) for (const name of it.people || []) n.set(name, (n.get(name) || 0) + 1);
    PEOPLE = [...n].map(([name, records]) => [name, fold(name), records]).sort((a, b) => b[2] - a[2] || a[0].localeCompare(b[0])); }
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
  if (VIEWS.includes('map')) { mapApi = await import('./map.js?v=0.10.6'); mapApi.initMap(id => select(id)); }
  buildFacets();
  readURL();
  // The extra filters start folded, to leave the room to the data, unless one of them is in use.
  $('#more').open = OTHERS.some(f => f.kind === 'range' ? Object.values(state.f[f.field]).some(v => v != null && v !== false) : state.f[f.field].size);
  render({ fit: true });
} catch (err) {
  console.error(err);
  $('#note').textContent = t('The data could not be loaded. Check your connection and reload the page.');
}
