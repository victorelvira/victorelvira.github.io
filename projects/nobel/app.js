// Nobel laureates · the app. State, the views, and the address bar.
// What passes a filter is decided in filters.mjs and nowhere else.
import { FACETS, blank, passes, counts, valuesOf, bins, readFacets, writeFacets } from './filters.mjs?v=0.5.0';
import { t, lang, setLang, applyStatic, chosen } from './i18n.js?v=0.5.0';
import { marks, toggleMark } from './marks.js?v=0.5.0';
import { initPlots, renderAge, renderTeachers, renderFathers, mark as markPlots } from './plots.js?v=0.5.0';
import { renderYears, renderJourneys, renderPlaces, markViews } from './views.js?v=0.5.0';
import './tips.js?v=0.5.0';
import './counts.js?v=0.5.0';

const DATA_V = '0.5.0', BUILD_AT = '2026-12-27 15:09';   // BUILD_AT is stamped by scripts/stamp_build.py at deploy, do not edit
{ const b = document.getElementById('build'); if (b) b.textContent = BUILD_AT ? `v${DATA_V} · ${BUILD_AT}` : `v${DATA_V}`; }

// CHANGE ME (4 of 5): how YOUR data is named on screen. Labels are English here and get their
// Spanish in i18n.js; the i18n test fails until they do. The filters are declared in filters.mjs.
const CONFIG = {
  columns: [['name', 'Name'], ['group', 'Prize'], ['year', 'Year'], ['place', 'Born in'], ['birth_country', 'Country of birth'], ['work', 'Workplace at the prize'], ['age', 'Age at the prize']],
  details: [['why', 'Official reason'], ['share', 'Share of the prize'], ['age', 'Age in the year of the prize'], ['city', 'City at the prize'], ['born', 'Born'], ['died', 'Died'], ['country', 'Citizenship'], ['father', 'Occupation of the father']],       // extra fields shown in the detail panel, same shape as columns
  extra: [['desc', 'Description'], ['image', 'Image'], ['lat', 'Coordinates']],   // fields named on screen that are not columns
  // Fields that point to other things (recipe kinds thing and things), shown in the card as links:
  // ['field', 'Label', 'Label seen from the other side']. A link to an item opens it; a link to
  // anything else pins it: "show only what points here". Example: [['advisor', 'Doctoral advisor', 'Students']]
  // won, born_in, then_in, flow and topic are not in the data file: linkUp() makes them at load.
  links: [['won', 'Prize'], ['shared', 'Shared the prize with'], ['kin', 'Family with a Nobel'], ['advisor', 'Doctoral advisor', 'Doctoral students'], ['born_in', 'Country of birth'], ['then_in', 'Country at the prize'], ['work', 'Workplace at the prize'], ['studied', 'Studied at'], ['employer', 'Worked at'], ['topic', 'Field of work']],
  // The same links seen from the thing they point to: the headings of a prize, country or centre card.
  cards: [['won', 'Laureates'], ['born_in', 'Born here'], ['then_in', 'Were here when they won'], ['flow', 'Laureates'], ['work', 'Worked here when they won'], ['studied', 'Studied here'], ['employer', 'Worked here at some time'], ['advisor', 'Doctoral students'], ['topic', 'Worked in this field']],
  palette: ['var(--g0)', 'var(--g1)', 'var(--g2)', 'var(--g3)', 'var(--g4)', 'var(--g5)'],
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
let VIEWS = [...document.querySelectorAll('[data-view]')].map(b => b.dataset.view);
const NEEDS = { map: 'lat', gallery: 'image' };
// Some views show the same thing in more than one way: the first is the usual one, `by` in the address.
const WAYS = { map: ['born', 'won'], places: ['work', 'studied', 'then_in', 'born_in'], journeys: ['flows', 'left', 'came'] };
const way = () => state.by[state.view];
let mapApi = null;
// Hearts and crosses exist if the page has #marks. Without it nothing is drawn and nothing is hidden.
const MARKS = !!$('#marks');
// A field may carry a twin in another language (name_es beside name). Filters and colours use the
// base value; the screen shows the twin when the reader's language has one.
const loc = (it, key) => it[`${key}_${lang}`] ?? it[key];
const show = value => Array.isArray(value) ? value.join(', ') : value;
const span = (a, b) => a === b ? `${a}` : a < 0 || b < 0 ? `${a} – ${b}` : `${a}–${b}`;      // 1800–1899, and -200 – -1

const state = { ...blank(), by: Object.fromEntries(Object.entries(WAYS).map(([view, ways]) => [view, ways[0]])), marks: MARKS ? marks : new Map(), view: VIEWS[0], shown: 120, rows: CONFIG.rows, sel: null, sort: 'name', asc: true };
let items = [], meta = {}, byId = new Map(), names = {}, up = {}, prizes = {};
// The hierarchy, when the data has one (meta.tree names the field): who is above and below whom.
let TREE = null;
const below = new Map(), pointedBy = new Map();          // id -> ids under it · 'role\nid' -> items pointing to it
const above = id => byId.has(id) ? [].concat(byId.get(id)[TREE] ?? []) : up[id] || [];
// The name of a thing an item points to: an item of ours, or a thing we only know by name.
const thingName = id => byId.has(id) ? loc(byId.get(id), 'name') : names[id] ? (lang === 'es' && names[id][1]) || names[id][0] : id;
// A field that points to things is shown by their names, never by their ids.
const LINKED = new Set(CONFIG.links.map(([key]) => key));
const display = (it, key) => LINKED.has(key) || key === TREE ? [].concat(it[key] ?? []).map(thingName).join(', ') || undefined : show(loc(it, key));
const roleLabel = role => t((CONFIG.links.find(([key]) => key === role) || CONFIG.cards.find(([key]) => key === role) || [])[1] || 'Part of');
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
  const bar = $('.views'), on = $(`[data-view=${state.view}]`);      // on a phone the bar slides: keep the view in use in sight
  if (on.offsetLeft < bar.scrollLeft || on.offsetLeft + on.offsetWidth > bar.scrollLeft + bar.clientWidth) bar.scrollLeft = on.offsetLeft - bar.clientWidth / 2 + on.offsetWidth / 2;
  if (state.view === 'map' && mapApi) {
    const placed = mapApi.drawMap(way() === 'won' ? list.map(it => ({ ...it, lat: it.wlat, lon: it.wlon })) : list, colorOf, fit, markOf);
    for (const b of document.querySelectorAll('#view-map [data-by]')) b.setAttribute('aria-pressed', String(b.dataset.by === way()));
    if (placed < list.length) note += way() === 'won' ? ` ${list.length - placed} ${t('have no workplace with coordinates: nearly all are Literature, Peace and organisations.')}`
      : ` ${list.length - placed} ${t('have no coordinates and are only in the table.')}`;
  }
  const pin = $('#pin');
  pin.hidden = !state.pin;
  if (state.pin) pin.textContent = `${roleLabel(state.pin.role)}: ${thingName(state.pin.id)} ✕`;
  if (state.view === 'age') renderAge(list);
  if (state.view === 'teachers') renderTeachers(list);
  if (state.view === 'fathers') renderFathers(list);
  if (state.view === 'table') renderTable(list);
  if (state.view === 'years') renderYears(list, state);
  if (state.view === 'journeys') renderJourneys(list, way());
  if (state.view === 'places') renderPlaces(list, way());
  if (state.view === 'gallery') note += renderGallery(list);
  if (state.view === 'numbers') renderNumbers(list);
  $('#note').textContent = note.trim();
}

// --- the filters ----------------------------------------------------------------
// Built once (and again when the language changes): the skeleton of every facet that is not the
// main one. The range inputs live here and are never redrawn, or typing in one would lose focus.
function buildFacets() {
  $('#more').hidden = !OTHERS.length;
  const draw = f => {
    if (f.kind !== 'range') return `<div class="facet"><span class="facet-label">${t(f.label)}</span><span class="facet-body" id="facet-${f.field}"></span></div>`;
    const known = items.map(it => it[f.field]).filter(v => v != null);
    const [lo, hi] = known.length ? [known.reduce((a, b) => Math.min(a, b)), known.reduce((a, b) => Math.max(a, b))] : ['', ''];
    return `<div class="facet range" data-facet="${f.field}"><span class="facet-label">${t(f.label)}</span>
      <input type="number" inputmode="decimal" step="any" data-bound="min" placeholder="${lo}" aria-label="${t(f.label)}: ${t('from')}">
      <span>${t('to')}</span>
      <input type="number" inputmode="decimal" step="any" data-bound="max" placeholder="${hi}" aria-label="${t(f.label)}: ${t('to')}">
      <label${known.length === items.length ? ' hidden' : ''} title="${t('Hide what has no value here')}"><input type="checkbox" data-bound="known"> ${t('known only')}</label></div>`;
  };
  $('#facets').innerHTML = [['prize', t('The prize')], ['person', t('The person')], ['origin', t('Origin and training')]].map(([block, label]) =>
    `<section class="block"><h3>${label}</h3>${OTHERS.filter(f => f.block === block).map(draw).join('')}</section>`).join('');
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
      if (text || picked.known) summary.push([f, `${t(f.label)} ${text || t('known only')}`]);
      continue;
    }
    if (picked.size) summary.push([f, `${t(f.label)}: ${[...picked].slice(0, 2).map(v => nameOf(f, v)).join(', ')}${picked.size > 2 ? ` +${picked.size - 2}` : ''}`]);
    if (f.kind === 'chips') { $(`#facet-${f.field}`).innerHTML = chipsOf(f, false); continue; }
    const c = counts(items, state, f, state.view);
    $(`#facet-${f.field}`).innerHTML = `<select data-facet="${f.field}" aria-label="${t(f.label)}"><option value="*">${t('All')}</option>${
      (universe.get(f.field) || []).map(v => `<option value="=${esc(v)}"${picked.has(v) ? ' selected' : ''}>${esc(nameOf(f, v))} (${c.get(v) || 0})</option>`).join('')}</select>`;
  }
  // Folded, the block still says what it is doing: a filter you cannot see must not surprise you.
  $('#more-summary').textContent = summary.length ? `· ${summary.length}` : '';
  $('#active').innerHTML = summary.map(([f, text]) => `<button type="button" class="token" data-drop="${f.field}" title="${t('Remove this filter')}">${esc(text)} ✕</button>`).join('');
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
  const all = sorted(list), rows = all.slice(0, state.rows);
  const head = CONFIG.columns.map(([key, label]) => `<th><button type="button" data-sort="${key}">${t(label)}${state.sort === key ? (state.asc ? ' ▲' : ' ▼') : ''}</button></th>`).join('');
  const body = rows.map(it => `<tr data-id="${esc(it.id)}" class="${markOf(it)}" tabindex="0">${CONFIG.columns.map(([key]) => `<td>${esc(display(it, key) ?? '')}</td>`).join('')}${MARKS ? `<td class="mk">${markButtons(it)}</td>` : ''}</tr>`).join('');
  $('#view-table').innerHTML = list.length
    ? `<table><thead><tr>${head}${MARKS ? `<th class="mk" aria-label="${t('Your marks')}"></th>` : ''}</tr></thead><tbody>${body}</tbody></table>`
      + (all.length > rows.length ? `<p class="aside"><button type="button" id="more-rows">${t('Show more')}</button> ${rows.length} / ${all.length}</p>` : '')
    : `<p class="empty">${t('Nothing matches these filters.')} <button type="button" id="clear">${t('Show everything')}</button></p>`;
}

// The gallery shows what has an image, in chunks, and says how many it had to leave out.
function renderGallery(list) {
  const pictured = list.filter(it => it.image), shown = pictured.slice(0, state.shown);
  $('#view-gallery').innerHTML = pictured.length
    ? `<div class="cards">${shown.map(it => `<button type="button" class="card ${markOf(it)}" data-id="${esc(it.id)}">
        <img src="${esc(it.image)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">
        <b>${esc(loc(it, 'name'))}</b><small>${esc((it.won || []).map(thingName).join(', '))}</small></button>`).join('')}</div>`
      + (pictured.length > shown.length ? `<p class="aside"><button type="button" id="more-cards">${t('Show more')}</button> ${shown.length} / ${pictured.length}</p>` : '')
    : `<p class="empty">${t('Nothing with an image in this selection.')}</p>`;
  return pictured.length < list.length ? ` ${list.length - pictured.length} ${t('have no image and are only in the table.')}` : '';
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
  // How complete the data is, over this same selection: a gap is information, so it gets a number.
  const fields = [...LABELS].filter(([key]) => key !== 'name' && (key !== 'lat' || mapApi) && items.some(it => it[key] != null));
  blocks.push(`<section class="num"><h3>${t('How complete the data is')}</h3>${fields.map(([key, label]) =>
    bar('div', '', t(label), list.filter(it => it[key] != null && it[key] !== '').length, list.length, '#8d8474')).join('')}
    <p class="aside">${t('of')} ${list.length}</p></section>`);
  $('#view-numbers').innerHTML = `<div class="nums">${blocks.join('')}</div>`;
}

// --- the selected item ----------------------------------------------------------
// The card of a person, or of anything a person points to: a prize, a country, a centre, a field.
function select(id, push = true) {
  state.sel = id && (byId.has(id) || names[id]) ? id : null;
  const panel = $('#detail'), changed = panel.dataset.of !== String(state.sel);
  panel.hidden = !state.sel;
  panel.dataset.of = state.sel;
  if (state.sel) $('#detail-body').innerHTML = byId.has(state.sel) ? personCard(byId.get(state.sel)) : thingCard(state.sel);
  if (changed) panel.scrollTop = 0;
  markPlots(state.sel); markViews(state.sel);
  writeURL(push);
}
const chip = (id, extra = '') => { const it = byId.get(id); return `<button type="button" class="link" data-id="${esc(id)}">${it ? `<i style="background:${colorOf(it)}"></i>` : ''}${esc(thingName(id))}${extra}</button>`; };
const away = (href, name) => href ? `<a href="${esc(href)}" target="_blank" rel="noopener">${name} ↗</a>` : '';
const wikidataLink = q => away(`https://www.wikidata.org/wiki/${q}`, 'Wikidata');
const walk = (before, text, after) => `<p class="walk"><button type="button" data-go="${esc(before ?? '')}"${before ? '' : ' disabled'} aria-label="${t('Previous')}">◀</button>
  <span>${text}</span><button type="button" data-go="${esc(after ?? '')}"${after ? '' : ' disabled'} aria-label="${t('Next')}">▶</button></p>`;
// What the relative is to this person, said with the relative's own gender.
function kinWord(it, i) {
  const she = byId.get(it.kin[i]).gender === 'female';
  return { parent: she ? t('mother') : t('father'), child: she ? t('daughter') : t('son'), spouse: she ? t('wife') : t('husband'), sibling: she ? t('sister') : t('brother'), relative: t('relative') }[it.kin_as[i]];
}

function personCard(it) {
  const links = CONFIG.links.map(([role, label, back]) => {
    const out = [].concat(it[role] ?? []), into = back ? pointedBy.get(`${role}\n${it.id}`) || [] : [];
    const row = (name, ids, all) => ids.length ? `<dt>${t(name)}</dt><dd class="linked">${ids.map((id, i) => chip(id, role === 'kin' ? ` <small>${kinWord(it, i)}</small>` : '')).join('')}${all}</dd>` : '';
    return row(label, out, '') + (back ? row(back, into.slice(0, 12), into.length > 12 ? `<button type="button" class="link" data-pin-role="${role}" data-pin-id="${esc(it.id)}">${t('all')} ${into.length} →</button>` : '') : '');
  });
  const order = sorted(visible()).map(x => x.id), at = order.indexOf(it.id);
  return `${markButtons(it)}
    <p class="kicker"><i style="background:${colorOf(it)}"></i>${esc(it.won.map(thingName).join(' · '))}</p>
    <h2>${esc(loc(it, 'name'))}</h2>
    <p class="where">${esc([loc(it, 'place'), loc(it, 'birth_country')].filter(Boolean).join(', '))}</p>
    ${it.image ? `<img src="${esc(it.image)}" alt="" loading="lazy" onerror="this.remove()">` : ''}
    ${loc(it, 'desc') ? `<p>${esc(loc(it, 'desc'))}</p>` : ''}
    <dl class="ties">${links.slice(0, 4).join('')}</dl>
    <dl>${CONFIG.details.filter(([key]) => loc(it, key) != null && loc(it, key) !== '').map(([key, label]) => `<dt>${t(label)}</dt><dd>${esc(display(it, key))}</dd>`).join('')}</dl>
    <dl class="ties">${links.slice(4).join('')}</dl>
    ${it.prizes.some(p => p.status) ? `<p class="prov">${it.prizes.some(p => p.status === 'declined') ? t('Declined the prize.') : t('Was not allowed to accept the prize at the time.')}</p>` : ''}
    <p class="links">${away(loc(it, 'url'), 'Wikipedia')} ${away(it.official, 'nobelprize.org')} ${wikidataLink(it.wikidata)}
      ${it.lat != null && mapApi ? `<button type="button" id="show-on-map">${t('Show on the map')}</button>` : ''}</p>
    <p class="prov"><button type="button" class="link" data-suggest="${esc(`${it.id} · ${it.name}`)}">${t('Suggest a correction')}</button></p>
    ${at < 0 ? '' : walk(order[at - 1], `${at + 1} / ${order.length}`, order[at + 1])}`;
}

// A list of people inside a card: how many of each prize as one bar, then the people by year.
function peopleOf(role, label, id) {
  const them = (pointedBy.get(`${role}\n${id}`) || []).map(x => byId.get(x)).sort((a, b) => b.year - a.year);
  if (!them.length) return '';
  const of = [...colors.keys()].map(g => [g, them.filter(it => it.group === g).length]).filter(([, n]) => n);
  return `<section class="who"><h3>${t(label)} <small>${them.length}</small><button type="button" class="mini" data-pin-role="${role}" data-pin-id="${esc(id)}">${t('filter by this')}</button></h3>
    ${them.length > 2 ? `<div class="mix">${of.map(([g, n]) => `<i style="flex:${n};background:${colors.get(g)}" title="${esc(groupName(g))}: ${n}"></i>`).join('')}</div><p class="prov">${of.map(([g, n]) => `${esc(groupName(g))} ${n}`).join(' · ')}</p>` : ''}
    <div class="linked">${them.slice(0, 24).map(it => chip(it.id, ` <small>${it.year}</small>`)).join('')}</div>
    ${them.length > 24 ? `<details><summary>+${them.length - 24} ${t('more')}</summary><div class="linked">${them.slice(24).map(it => chip(it.id, ` <small>${it.year}</small>`)).join('')}</div></details>` : ''}</section>`;
}
function thingCard(id) {
  if (prizes[id.slice(6)]) return prizeCard(id);
  const kind = id.startsWith('country-') ? t('Country, with its borders of today') : id.startsWith('flow-') ? (new Set(id.slice(5).split('>')).size > 1 ? t('Born in one country, won in another') : t('Won in their country of birth')) : id.startsWith('field-') ? t('Field of work')
    : pointedBy.has(`advisor\n${id}`) && !['studied', 'employer', 'work'].some(role => pointedBy.has(`${role}\n${id}`)) ? t('Doctoral advisor with no Nobel') : t('University or centre');
  let roads = '';
  if (id.startsWith('country-')) {
    const land = id.slice(8), flows = [...pointedBy].filter(([key]) => key.startsWith('flow\n')).map(([key, them]) => [key.slice(5), them.length]).sort((a, b) => b[1] - a[1]);
    const row = (label, end) => {        // the chip names the other country and opens the journey between both
      const some = flows.map(([flow, n]) => [flow, n, flow.slice(5).split('>')]).filter(([, , both]) => both[1 - end] === land && both[end] !== land);
      return some.length ? `<dt>${label}</dt><dd class="linked">${some.slice(0, 10).map(([flow, n, both]) => `<button type="button" class="link" data-id="${esc(flow)}">${esc(thingName(`country-${both[end]}`))} <small>${n}</small></button>`).join('')}</dd>` : '';
    };
    roads = `<dl class="ties">${row(t('Left for'), 1)}${row(t('Came from'), 0)}</dl>`;
  }
  const ends = id.startsWith('flow-') ? `<div class="linked">${[...new Set(id.slice(5).split('>'))].map(land => chip(`country-${land}`)).join('')}</div>` : '';
  const wiki = /^Q\d+$/.test(id) ? `<p class="links">${away(`https://www.wikidata.org/wiki/Special:GoToLinkedPage/${lang === 'es' ? 'eswiki,enwiki' : 'enwiki,eswiki'}/${id}`, 'Wikipedia')} ${wikidataLink(id)}</p>` : '';
  return `<p class="kicker">${kind}</p><h2>${esc(thingName(id))}</h2>${ends}${roads}${CONFIG.cards.map(([role, label]) => peopleOf(role, label, id)).join('')}${wiki}`;
}
function prizeCard(id) {
  const [, group, y] = id.match(/^prize-(.+)-(\d{4})$/), about = prizes[id.slice(6)], year = Number(y);
  const them = (pointedBy.get(`won\n${id}`) || []).map(x => byId.get(x)), mine = it => it.prizes.find(p => p.g === group && p.y === year);
  const near = step => { for (let at = year + step; at >= 1901 && at <= 2100; at += step) if (prizes[`${group}-${at}`]) return `prize-${group}-${at}`; };
  const money = n => `${n.toLocaleString(lang)} ${t('Swedish kronor')}`;
  const reasons = new Map();                      // one reason can be for two of the three
  for (const it of them) { const why = mine(it).why ?? it.why; reasons.set(why, [...(reasons.get(why) || []), it]); }
  const others = [...colors.keys()].filter(g => g !== group && prizes[`${g}-${year}`]).map(g => `<button type="button" class="link" data-id="prize-${g}-${year}"><i style="background:${colors.get(g)}"></i>${esc(groupName(g))}</button>`).join('');
  return `<p class="kicker"><i style="background:${colors.get(group)}"></i>${t('Prize')}</p><h2>${esc(thingName(id))}</h2>
    ${[...reasons].map(([why, some]) => `<div class="given">${some.map(it => `<button type="button" class="person" data-id="${esc(it.id)}">${it.image ? `<img src="${esc(it.image.replace('width=640', 'width=160'))}" alt="" loading="lazy" onerror="this.remove()">` : ''}<span><b>${esc(loc(it, 'name'))}</b>
      <small>${esc([(mine(it).share ?? it.share), it.age != null && `${year - it.born} ${t('years')}`, loc(it, 'birth_country')].filter(Boolean).join(' · '))}</small></span></button>`).join('')}<p lang="en">${esc(why)}</p></div>`).join('')}
    <dl>${about.date ? `<dt>${t('Announced')}</dt><dd>${new Date(`${about.date}T12:00`).toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' })}</dd>` : ''}
      ${about.amount ? `<dt>${t('Whole prize')}</dt><dd>${money(about.amount)}</dd>` : ''}${about.today ? `<dt>${t('In money of today')}</dt><dd>${money(about.today)}</dd>` : ''}
      ${others ? `<dt>${t('The same year')}</dt><dd class="linked">${others}</dd>` : ''}</dl>
    <p class="links">${away(about.page, 'nobelprize.org')}</p>
    ${walk(near(-1), `${esc(groupName(group))}: ${t('previous and next')}`, near(1))}`;
}

// --- the address bar ------------------------------------------------------------
// A move (a view, a selected item) pushes a history step. A refinement (typing, a chip, a bound)
// replaces it. Otherwise the back button is useless after thirty keystrokes.
function writeURL(push = false) {
  const p = new URLSearchParams();
  if (state.view !== VIEWS[0]) p.set('view', state.view);
  if (WAYS[state.view] && way() !== WAYS[state.view][0]) p.set('by', way());
  if (state.q) p.set('q', state.q);
  writeFacets(state, p);
  if (state.sel) p.set('w', state.sel);
  if (chosen()) p.set('lang', lang);        // a language the reader picked travels with the link
  const url = location.pathname + (p.size ? `?${p}` : '');
  if (url !== location.pathname + location.search) history[push ? 'pushState' : 'replaceState'](null, '', url);
}
function readURL() {
  const p = new URLSearchParams(location.search);
  state.view = VIEWS.includes(p.get('view')) ? p.get('view') : VIEWS[0];
  for (const [view, ways] of Object.entries(WAYS)) state.by[view] = view === state.view && ways.includes(p.get('by')) ? p.get('by') : ways[0];
  state.q = p.get('q') || '';
  readFacets(state, p);
  syncInputs();
  select(p.get('w'), false);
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
  const view = e.target.closest('[data-view]'), sort = e.target.closest('[data-sort]');
  const row = e.target.closest('tr[data-id], g[data-id], .card[data-id]');
  const by = e.target.closest('[data-by]'), drop = e.target.closest('[data-drop]');
  if (mark) { toggleMark(mark.closest('[data-id]').dataset.id, mark.dataset.mark); render(); select(state.sel, false); }
  else if (by) { state.by[state.view] = by.dataset.by; render({ fit: state.view === 'map' }); writeURL(true); }
  else if (drop) { state.f[drop.dataset.drop] = blank().f[drop.dataset.drop]; syncInputs(); refine(); }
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
  else if (e.target.id === 'show-on-map') { const id = state.sel; state.view = 'map'; state.by.map = 'born'; render(); writeURL(true); mapApi.focusItem(id); }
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
document.addEventListener('keydown', e => { const g = e.target.closest?.('g[data-id]'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); select(g.dataset.id); } });
window.addEventListener('popstate', () => { readURL(); render(); });
// The brand reloads the project to its clean default view (CONVENTIONS.md section 2).
$('.brand').addEventListener('click', e => { e.preventDefault(); history.replaceState(null, '', location.pathname); location.reload(); });

// The things a person points to that the data file holds as plain values: their prizes, their country
// of birth, the country where they won, the journey between both, their field. Here they get an id and
// a name in both languages, so they are links, cards and pins like any university.
function linkUp() {
  const thing = (id, en, es) => { names[id] ??= es && es !== en ? [en, es] : [en]; return id; };
  const prizeEs = new Map(items.map(it => [it.group, it.group_es]));
  for (const it of items) {
    it.won = it.prizes.map(p => thing(`prize-${p.g}-${p.y}`, `${p.g} ${p.y}`, `${prizeEs.get(p.g)} ${p.y}`));
    if (it.birth_country) it.born_in = [thing(`country-${it.birth_country}`, it.birth_country, it.birth_country_es)];
    if (it.work_country) it.then_in = it.work_country.map((c, i) => thing(`country-${c}`, c, it.work_country_es[i]));
    if (it.field) it.topic = it.field.map((f, i) => thing(`field-${f}`, f, it.field_es?.[i]));
    if (it.born_in && it.then_in) {         // two countries at the prize: the one of birth if it is there, or the first
      const to = Math.max(0, it.work_country.indexOf(it.birth_country)), land = it.work_country[to];
      it.flow = [thing(`flow-${it.birth_country}>${land}`, ...(land === it.birth_country ? [`Born and won in: ${land}`, `Nacer y ganar en: ${it.birth_country_es}`] : [`${it.birth_country} → ${land}`, `${it.birth_country_es} → ${it.work_country_es[to]}`]))];
    }
  }
}

// --- start ----------------------------------------------------------------------
const showSources = () => { $('#sources').textContent = [meta.generated && `${t('Data built')} ${meta.generated}`,
  ...(meta.sources || []).map(s => `${s.name}, ${t('retrieved')} ${s.retrieved}`)].filter(Boolean).join(' · '); };
$('#look').onclick = () => { const root = document.documentElement; root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'; try { localStorage.setItem('nobel-theme', root.dataset.theme); } catch {} };
applyStatic();
document.documentElement.classList.remove('wait');
try {
  const response = await fetch(new URL(`./data/items.json?v=${DATA_V}`, import.meta.url));
  if (!response.ok) throw new Error(response.status);
  ({ meta = {}, items = [], names = {}, up = {}, prizes = {} } = await response.json());
  byId = new Map(items.map(it => [it.id, it]));
  linkUp();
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
  for (const it of items) it.words = [...LINKED, TREE].flatMap(role => [].concat(it[role] ?? []).flatMap(everyName)).filter(Boolean).join(' ');
  for (const [role] of [...CONFIG.links, ['flow'], ...(TREE ? [[TREE]] : [])]) for (const it of items) for (const id of [].concat(it[role] ?? [])) {
    const key = `${role}\n${id}`;
    if (!pointedBy.has(key)) pointedBy.set(key, []);
    if (!pointedBy.get(key).includes(it.id)) pointedBy.get(key).push(it.id);
  }
  for (const [key] of CONFIG.columns) if (items.some(it => typeof it[key] === 'number')) numeric.add(key);
  for (const f of FACETS.filter(f => f.kind !== 'range')) {
    const sizes = new Map();
    for (const it of items) valuesOf(it, f).forEach((v, i) => {
      sizes.set(v, (sizes.get(v) || 0) + 1);
      if ((f.many || String(it[f.field] ?? '') === v) && !sample.has(`${f.field}\n${v}`)) sample.set(`${f.field}\n${v}`, [it, i]);
    });
    universe.set(f.field, [...sizes.keys()].sort((a, b) => (a === '') - (b === '') || sizes.get(b) - sizes.get(a) || a.localeCompare(b)));
  }
  // Colours go to the main facet's values by size; without one, to whatever `group` holds.
  const groups = universe.get('group') || [...new Set(items.map(it => it.group ?? ''))];
  groups.forEach((g, i) => colors.set(g, g === '' ? '#867d70' : CONFIG.palette[i % CONFIG.palette.length]));
  initPlots({ items, byId, prizes, pointedBy, total: () => items.filter(it => !(state.hideCrosses && markOf(it) === 'cross')).length, groups: groups.filter(Boolean), name: thingName, group: it => groupName(it.group ?? ''), groupName, color: colorOf, markOf, esc, show: loc, pick: id => select(id), selected: () => state.sel });
  showSources();
  // If the map or its library does not arrive, the page loses the map and nothing else.
  if (VIEWS.includes('map')) try { const map = await import('./map.js?v=0.5.0'); map.initMap(id => select(id)); mapApi = map; } catch (err) {
    console.error(err); $('[data-view=map]').hidden = true; $('#view-map').hidden = true; VIEWS = VIEWS.filter(view => view !== 'map');
  }
  buildFacets();
  readURL();
  render({ fit: true });
} catch (err) {
  console.error(err);
  $('#note').textContent = t('The data could not be loaded. Check your connection and reload the page.');
}
