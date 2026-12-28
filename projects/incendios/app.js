// Incendios: state, drawing, the address bar. The sums are in core.mjs, the map in map.js.
import { WEEKS, dateOf, weekSpan, weekOf, decode, scan, limits, level, rank, fold, search, tally, sum, meanOf, byDecade, SPANS, SIZES, readAddress, writeAddress } from './core.mjs?v=0.6.0';
import { createMap } from './map.js?v=0.6.0';
import { chart, spark } from './series.js?v=0.6.0';
import { decades } from './decades.js?v=0.6.0';
import { t, lang, setLang, applyStatic, chosen } from './i18n.js?v=0.6.0';
import './tips.js?v=0.6.0';
import { track } from './counts.js?v=0.6.0';

const DATA_V = '0.6.0';
const BUILD_AT = '2026-12-28 15:38';
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const locale = () => lang === 'es' ? 'es-ES' : 'en-GB';
const num = (v, digits = 0) => new Intl.NumberFormat(locale(), { maximumFractionDigits: digits, useGrouping: 'always' }).format(v);
const ha = v => `${num(v, v < 10 ? 1 : 0)} ha`;
const count = n => `${num(n)} ${n === 1 ? t('fire') : t('fires')}`;
const say = (date, options) => new Intl.DateTimeFormat(locale(), { timeZone: 'UTC', ...options }).format(date);
const monthName = (m, style = 'long') => say(new Date(Date.UTC(2001, m, 1)), { month: style }).replace('.', '');
const CAUSES = { rayo: 'Lightning', negligencia: 'Negligence or accident', intencionado: 'Intentional', desconocida: 'Unknown cause', reproducido: 'Rekindled' };
const causeName = i => ({ rayo: t('Lightning'), negligencia: t('Negligence or accident'), intencionado: t('Intentional'), desconocida: t('Unknown cause'), reproducido: t('Rekindled') })[meta.causes[i]] || CAUSES[meta.causes[i]];

let meta, places, fires, map, large, index = [], state, scope, result, shown = 10, cell = {}, hot = null, YEARS, byKeys = false, table = null, drawn = null, rowsShown = 20, draft, SPAN;

$('#build').textContent = `v${DATA_V} · ${BUILD_AT}`;
applyStatic();

/* ---------- where: a region, a province or a municipality ---------- */
const slug = s => fold(s).replace(/[^a-z0-9]+/g, '-');
function buildIndex() {
  const regions = [...new Set(meta.provinces.map(p => p[1]))];
  const entry = (key, name, kind, rank, provinces, place = null) => ({ id: key, name, key: fold(name), kind, rank, provinces, place });
  // A region with one province of the same name (Asturias, Madrid) is offered once.
  index = regions.map(r => entry(`c-${slug(r)}`, r, 'region', 0, meta.provinces.flatMap((p, i) => p[1] === r ? [i] : []))).filter(r => r.provinces.length > 1)
    .concat(meta.provinces.map((p, i) => entry(`p-${p[2]}`, p[0], 'province', 1, [i])))
    .concat(places.flatMap((p, i) => p[0] < 2 ? [entry(p[5] ? `m-${p[5]}` : `o-${meta.provinces[p[2]][2]}-${slug(p[1])}`, p[1], 'muni', 2, [p[2]], i)] : []));
}
function setScope() {
  scope = state.place ? index.find(e => e.id === state.place) || null : null;
  if (!scope) { state.place = null; return; }
  const inside = new Set(scope.provinces);
  scope.set = inside;
  scope.mask = Uint8Array.from(places, (p, i) => scope.place === null ? +inside.has(p[2]) : +(i === scope.place));
}
const placeName = i => {
  const p = places[i];
  if (p[0] < 2) return p[1];
  if (p[0] === 2) return t('Municipality not recorded');
  return /provincia/i.test(p[1]) ? t('It came from another province') : t('It came from {place}', { place: p[1] });
};
const provinceName = i => meta.provinces[places[i][2]][0];

// Provinces of the scope with no record at all that year. Ceuta and Melilla may simply have had no fire.
const absent = y => meta.absent[y].filter(i => !['51', '52'].includes(meta.provinces[i][2]) && (!scope || scope.set.has(i)));
const nothing = y => scope && (absent(y).length === scope.provinces.length || scope.place !== null && y < 15);

/* ---------- the calendar ---------- */
function drawGrid() {
  const box = $('#grid'), narrow = matchMedia('(max-width: 900px)').matches, W = box.clientWidth;
  if (!W) return;
  const left = narrow ? 34 : 40, right = W < 520 ? 52 : 92, top = 16, foot = narrow ? 34 : 40;
  const w = (W - left - right) / WEEKS, H = narrow ? Math.round(YEARS * Math.max(7.6, Math.min(w * 1.15, 12))) + top + foot : Math.max(box.clientHeight, 420);
  const h = (H - top - foot) / YEARS, m = state.measure, cuts = limits(m, Math.max(...result.grid[m]));
  const gap = w > 7 ? 1 : .6, x = k => left + k * w, y = j => top + j * h, out = [];
  cell = { left, top, w, h, right, foot, W, H, cuts };
  const every = h * 5 > 13 ? 5 : 10, high = Math.max(...result.byYear[m], 1e-9), tall = Math.max(...result.byWeek[m], 1e-9);
  out.push(`<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" tabindex="0" role="application" aria-label="${esc(t('Calendar: one row per year, one column per week'))}"><defs><pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 5L5 0"/></pattern></defs>`);
  out.push(`<rect class="sheet" x="${left - gap}" y="${top - gap}" width="${(w * WEEKS + gap).toFixed(1)}" height="${(h * YEARS + gap).toFixed(1)}"/>`);
  for (let k = 0; k < 12; k++) {
    const from = weekOf(new Date(Date.UTC(2001, k, 1))) + (new Date(Date.UTC(2001, k, 1)).getTime() - weekSpan(weekOf(new Date(Date.UTC(2001, k, 1))))[0].getTime()) / 6048e5;
    out.push(`<text x="${x(from).toFixed(1)}" y="11" data-m="${k}" class="${state.month === k ? 'on' : ''}">${W < 520 ? monthName(k, 'narrow').toUpperCase() : monthName(k, 'short')}</text>`);
  }
  if (W >= 520) out.push(`<text x="${x(WEEKS) + 7}" y="11">${esc(t('Total of the year'))}</text>`);
  for (let j = 0; j < YEARS; j++) {
    const year = meta.first + j, gone = nothing(j), Y = y(j).toFixed(1), few = !scope && absent(j).length > 5;
    const crowded = state.year !== null && state.year !== j && Math.abs(state.year - j) * h < 13;
    if (!crowded && (year % every === 0 || state.year === j || !j && every === 5)) out.push(`<text x="${left - 5}" y="${(y(j) + h / 2 + 4).toFixed(1)}" text-anchor="end" data-y="${j}" class="${state.year === j ? 'on' : ''}">${year}</text>`);
    if (few) out.push(`<circle cx="${left - 3}" cy="${(y(j) + h / 2).toFixed(1)}" r="2" fill="var(--accent)"/>`);
    if (gone) out.push(`<rect class="gone" data-y="${j}" x="${left}" y="${Y}" width="${(w * WEEKS - gap).toFixed(1)}" height="${(h - gap).toFixed(1)}"/>`);
    else for (let k = 0; k < WEEKS; k++) out.push(`<rect class="l${level(result.grid[m][j * WEEKS + k], cuts)}" x="${x(k).toFixed(1)}" y="${Y}" width="${(w - gap).toFixed(1)}" height="${(h - gap).toFixed(1)}"/>`);
    out.push(`<rect class="sum ${state.year === j ? 'sel-bar' : ''}" x="${(x(WEEKS) + 7).toFixed(1)}" y="${Y}" width="${(result.byYear[m][j] / high * (right - 11)).toFixed(1)}" height="${(h - gap).toFixed(1)}"/>`);
  }
  const base = H - 14;
  for (let k = 0; k < WEEKS; k++) {
    const size = result.byWeek[m][k] / tall * (foot - 20);
    out.push(`<rect class="sum ${state.week === k ? 'sel-bar' : ''}" x="${x(k).toFixed(1)}" y="${(base - size).toFixed(1)}" width="${(w - gap).toFixed(1)}" height="${size.toFixed(1)}"/>`);
  }
  out.push(`<text x="${left}" y="${H - 2}">${esc(t('All years together'))}</text>`);
  const box4 = (a, b, c, d) => `<rect class="sel" x="${(x(a) - 1).toFixed(1)}" y="${(y(b) - 1).toFixed(1)}" width="${(c * w + .6).toFixed(1)}" height="${(d * h + .6).toFixed(1)}"/>`;
  if (state.year !== null && state.week !== null) out.push(box4(state.week, state.year, 1, 1));
  else {
    if (state.year !== null) out.push(box4(0, state.year, WEEKS, 1));
    if (state.week !== null) out.push(box4(state.week, 0, 1, YEARS));
    if (state.month !== null) { const a = weekOf(new Date(Date.UTC(2001, state.month, 1))), b = weekOf(new Date(Date.UTC(2001, state.month + 1, 0))); out.push(box4(a, state.year ?? 0, b - a + 1, state.year === null ? YEARS : 1)); }
  }
  out.push('<rect class="hover" visibility="hidden"/></svg>');
  const focused = byKeys && box.contains(document.activeElement);
  box.innerHTML = out.join('');
  if (focused) box.firstChild.focus({ preventScroll: true });
  const steps = [1, ...cuts];
  $('#legend').innerHTML = `<b>${esc(m === 'ha' ? t('Hectares burnt per week') : t('Fires per week'))}${W < 520 ? `, ${t('from')}` : ''}</b><span><i class="l0"></i>0</span>`
    + steps.map((from, i) => `<span><i class="l${i + 1}"></i>${i === steps.length - 1 ? `${num(from)}+` : W < 520 ? num(from) : m === 'n' && steps[i + 1] - 1 === from ? num(from) : esc(t('{a} to {b}', { a: num(from), b: num(m === 'n' ? steps[i + 1] - 1 : steps[i + 1]) }))}</span>`).join('')
    + (!scope ? `<span><i class="dot"></i>${t('provinces missing')}</span>` : '')
    + (scope && meta.counts.some((_, j) => nothing(j)) ? `<span><i class="gone"></i>${t('no records')}</span>` : '');
}
// What is under a point of the calendar: a week of a year, a year (its label or its bar), a week of every year, a month.
function under(event) {
  const svg = $('#grid svg');
  if (!svg) return null;
  const r = svg.getBoundingClientRect(), px = event.clientX - r.left, py = event.clientY - r.top;
  const k = Math.floor((px - cell.left) / cell.w), j = Math.floor((py - cell.top) / cell.h), inWeeks = k >= 0 && k < WEEKS, inYears = j >= 0 && j < YEARS;
  if (py < cell.top && inWeeks) return { year: state.year, week: null, month: weekSpan(k)[0].getUTCMonth() };
  if (inYears && inWeeks && !nothing(j)) return { year: j, week: k, month: null };
  if (inYears) return { year: j, week: null, month: null };
  if (inWeeks && py > cell.top) return { year: null, week: k, month: null };
  return null;
}
const spanText = (week, year = null) => {
  const [a, b] = weekSpan(week), same = a.getUTCMonth() === b.getUTCMonth(), full = { day: 'numeric', month: 'long' };
  const span = t('{a}–{b}', { a: say(a, same && lang === 'es' ? { day: 'numeric' } : full), b: say(b, full) });
  return year === null ? span : t('{span}, {year}', { span, year: meta.first + year });
};
const pickText = p => {
  if (p.span != null) return p.month === null ? spanName(p.span) : `${monthName(p.month)}, ${spanName(p.span)}`;
  if (p.week !== null) return p.year === null ? t('every year, {a} to {b}', { a: say(weekSpan(p.week)[0], { day: 'numeric', month: 'long' }), b: say(weekSpan(p.week)[1], { day: 'numeric', month: 'long' }) }) : t('Week of {span}', { span: spanText(p.week, p.year) });
  if (p.month !== null) return p.year === null ? t('{month} of every year', { month: monthName(p.month) }) : t('{month} {year}', { month: monthName(p.month), year: meta.first + p.year });
  return p.year === null ? `${meta.first}–${meta.last}` : String(meta.first + p.year);
};
const capital = s => s[0].toUpperCase() + s.slice(1);
function tip(event, html) {
  const el = $('#tip');
  el.hidden = !html;
  if (!html) return;
  el.innerHTML = html;
  const w = el.offsetWidth, h = el.offsetHeight;
  el.style.left = `${Math.max(6, Math.min(event.clientX + 14, innerWidth - w - 6))}px`;
  el.style.top = `${event.clientY + 18 + h > innerHeight ? event.clientY - h - 12 : event.clientY + 18}px`;
}

/* ---------- the series: one place or several, year by year, and where more and where less ---------- */
// What a series needs of a place: its members, its km2 and, for each year, whether the source has all of it or nothing.
function describe(entry) {
  if (entry.whole) return entry;
  const real = entry.provinces.filter(p => !['51', '52'].includes(meta.provinces[p][2])), gone = y => real.filter(p => meta.absent[y].includes(p)).length, muni = entry.place !== null;
  const inside = new Set(entry.provinces);
  entry.members = muni ? [entry.place] : places.flatMap((p, i) => inside.has(p[2]) ? [i] : []);
  entry.km2 = muni ? places[entry.place][6] || null : entry.provinces.reduce((a, p) => a + meta.provinces[p][3], 0);
  const years = Array.from({ length: YEARS }, (_, y) => y);
  // Spain always lacks somebody in the first years: it counts as whole with up to five provinces missing.
  entry.whole = years.map(y => muni ? y >= 15 && !gone(y) : entry.id === null ? gone(y) <= 5 : !gone(y));
  entry.none = years.map(y => muni ? !entry.whole[y] : real.length > 0 && gone(y) === real.length);
  return entry;
}
let spain;
const everything = () => spain ??= { id: null, get name() { return t('Spain'); }, provinces: meta.provinces.map((_, i) => i), place: null };
function serie(entry) {
  const e = describe(entry), m = state.measure, raw = new Float64Array(SPAN), open = drafted() && e.place === null, whole = [...e.whole], none = [...e.none], notes = Array(SPAN).fill('');
  raw.set(sum(table[m], e.members, YEARS));
  draft.years.forEach((_, k) => {
    const d = open ? draftOf(k, e.provinces) : null, until = draft.until[k];
    raw[YEARS + k] = d ? d[m] : 0; none.push(!d); whole.push(!!d && !until);        // a year still running has no place in a mean
    if (d) notes[YEARS + k] = until ? t('provisional, up to {date}', { date: untilText(k) }) : t('provisional');
  });
  // The last year with records lacks some provinces, and its report has their totals.
  const late = open ? filled(e.provinces) : [], y = draft.fill.year - meta.first;
  if (late.length) {
    for (const [, d] of late) raw[y] += d[m];
    notes[y] = none[y] ? t('provisional') : t('partly provisional'); whole[y] = true; none[y] = false;
  }
  // Hectares over km2 is already a percentage: 1 km2 is 100 ha. Fires go per 100 km2.
  return { id: e.id, name: e.name, entry: e, whole, none, notes, values: state.per ? raw.map(v => e.km2 ? v / e.km2 * (m === 'ha' ? 1 : 100) : 0) : raw };
}
// The provisional years give totals per province and nothing else: no cause, no size, no date, no municipality.
const drafted = () => state.cause === null && state.min === 1 && state.week === null && state.month === null;
const untilText = k => say(new Date(`${draft.until[k]}T00:00Z`), { day: 'numeric', month: 'long' });
const filled = provinces => provinces.filter(p => draft.fill.provinces[p]).map(p => [p, { n: draft.fill.provinces[p][0], ha: draft.fill.provinces[p][1] }]);
// Null when the report does not say it: the one of a year still running gives only the total of Spain.
const draftOf = (k, provinces) => !draft.provinces[k] ? provinces.length === meta.provinces.length ? { n: draft.spain[k][0], ha: draft.spain[k][1] } : null : provinces.reduce((a, p) => ({ n: a.n + draft.provinces[k][p][0], ha: a.ha + draft.provinces[k][p][1] }), { n: 0, ha: 0 });
// The same shape as `scan` gives, so the panel draws a provisional year like any other.
function draftResult(k) {
  const list = scope ? scope.provinces : meta.provinces.map((_, i) => i), found = drafted() && !(scope && scope.place !== null) ? draftOf(k, list) : null, open = !!found, all = found || { n: 0, ha: 0 }, byPlace = new Map();
  if (open && draft.provinces[k]) for (const p of list) { const [n, area] = draft.provinces[k][p]; if (n || area) byPlace.set(places.findIndex(q => q[0] === 2 && q[2] === p), { n, ha: area }); }
  return { ...result, ha: all.ha, count: all.n, byPlace, chosen: [], draft: k, open };
}
// The last year with records, in this view: what its report says of the missing provinces is added, as in the drawing.
function filledResult() {
  const late = drafted() && !(scope && scope.place !== null) ? filled(scope ? scope.provinces : meta.provinces.map((_, i) => i)) : [];
  if (!late.length) return result;
  const byPlace = new Map(result.byPlace), names = new Set(late.map(([p]) => meta.provinces[p][0]));
  for (const [p, d] of late) byPlace.set(places.findIndex(q => q[0] === 2 && q[2] === p), d);
  return { ...result, byPlace, ha: result.ha + late.reduce((a, [, d]) => a + d.ha, 0), count: result.chosen.length + late.reduce((a, [, d]) => a + d.n, 0), late: [...names], extra: draft.fill.large.filter(r => names.has(r[1])) };
}
const amount = v => state.per ? state.measure === 'ha' ? `${num(v, v < 1 ? 2 : 1)} %` : num(v, v < 1 ? 2 : 1) : state.measure === 'ha' ? ha(v) : num(v, v < 10 ? 1 : 0);
const levelNow = () => !scope ? state.by : scope.provinces.length > 1 ? (state.by === 'm' ? 'm' : 'p') : 'm';
function placesOf(by) {
  const inside = e => !scope || e.provinces.every(p => scope.set.has(p));
  if (by === 'm') return index.filter(e => e.place !== null && inside(e) && (!state.per || places[e.place][6]));
  if (by === 'p') return index.filter(e => e.kind === 'province' && inside(e));
  return [...new Set(meta.provinces.map(p => p[1]))].map(r => index.find(e => e.kind === 'region' && e.name === r) || index.find(e => e.kind === 'province' && meta.provinces[e.provinces[0]][1] === r));
}
function drawSeries() {
  const box = $('#s-chart'), W = box.clientWidth;
  if (!W) return;
  const withs = state.withs.map((id, i) => ({ slot: i + 1, e: index.find(e => e.id === id) })).filter(w => w.e), compare = withs.length > 0, m = state.measure;
  const lines = (compare ? withs : [{ slot: 0, e: scope || everything() }]).map(w => ({ ...serie(w.e), slot: w.slot }));
  const what = m === 'ha' ? state.per ? t('Share of the land burnt each year') : t('Hectares burnt each year') : state.per ? t('Fires each year per 100 km²') : t('Fires each year');
  const when = state.week !== null ? spanText(state.week) : state.month !== null ? monthName(state.month) : '';
  $('#s-title').textContent = `${what} · ${compare ? t('comparison') : lines[0].name}${when ? ` · ${when}` : ''}`;
  $('#s-key').innerHTML = compare ? `${esc(t('Mean of nine years.'))} ${lines.map(l => `<button type="button" class="chip" data-with="${esc(l.id)}" aria-label="${esc(t('Remove {name}', { name: l.name }))}"><i class="s${l.slot}"></i>${esc(l.name)} ×</button>`).join('')}`
    : `<span><i class="k-bar"></i>${t('one year')}</span><span><i class="k-line"></i>${t('mean of nine years')}</span>${lines[0].whole.every((v, j) => v || lines[0].none[j] || lines[0].notes[j]) ? '' : `<span><i class="k-bar part"></i>${t('provinces missing')}</span>`}${lines[0].none.some(Boolean) ? `<span><i class="k-void"></i>${t('no records')}</span>` : ''}${lines[0].notes.every(v => !v) ? '' : `<span><i class="k-draft"></i>${t('provisional')}</span>`}`;
  const H = W < 520 ? 210 : 250;
  drawn = { ...chart({ lines, W, H, first: meta.first, year: state.year, compare, label: $('#s-title').textContent, format: v => state.per && m === 'ha' ? `${num(v, 2)} %` : num(v, 2) }), lines, compare };
  const focused = byKeys && box.contains(document.activeElement);
  box.innerHTML = drawn.html;
  if (focused) box.firstChild.focus({ preventScroll: true });
  drawFacts(lines, compare); drawTools(); drawPlaces(withs);
}
function drawFacts(lines, compare) {
  if (compare) { $('#s-facts').textContent = t('The line stops where the source lacks too many years.'); return; }
  const { values, none, whole } = lines[0], all = values.reduce((a, b) => a + b, 0), seen = none.filter(v => !v).length;
  if (!all) { $('#s-facts').textContent = t('Nothing in this selection.'); return; }
  let half = 0, n = 0;
  for (const v of [...values].sort((a, b) => b - a)) { if (half >= all / 2) break; half += v; n++; }
  const top = values.indexOf(Math.max(...values)), mean = meanOf(values, whole);
  $('#s-facts').textContent = [t('Highest year: {year}, {value}.', { year: meta.first + top, value: amount(values[top]) }), mean === null ? '' : t('Mean: {value} a year.', { value: amount(mean) }), t('Half of the total is in {n} of the {all} years.', { n, all: seen })].filter(Boolean).join(' ');
}
function drawTools() {
  const by = levelNow(), levels = [['c', t('Regions')], ['p', t('Provinces')], ['m', t('Municipalities')]].filter(([k]) => !scope || k === 'm' || k === 'p' && scope.provinces.length > 1);
  const group = (name, list) => `<div class="switch" role="group" aria-label="${esc(name)}">${list.map(([key, value, text, on]) => `<button type="button" data-${key}="${value}" data-value="${value}" aria-pressed="${on}">${esc(text)}</button>`).join('')}</div>`;
  const month = `<select id="month" aria-label="${esc(t('Time of year'))}"><option value="">${esc(t('Whole year'))}</option>${state.week !== null ? `<option value="w" selected>${esc(spanText(state.week))}</option>` : ''}${Array.from({ length: 12 }, (_, k) => `<option value="${k}" ${state.month === k ? 'selected' : ''}>${esc(capital(monthName(k)))}</option>`).join('')}</select>`;
  $('#s-tools').innerHTML = group(t('Places'), levels.map(([k, text]) => ['by', k, text, by === k])) + group(t('Measure'), [['per', '', t('Total'), !state.per], ['per', 'area', t('By its area'), state.per]])
    + group(t('Order'), [['order', '', t('Most first'), !state.up], ['order', 'up', t('Least first'), state.up]]) + month;
}
function drawPlaces(withs) {
  const by = levelNow(), only = state.year !== null && state.year >= YEARS && !draft.provinces[state.year - YEARS], y = only ? null : state.year, list = placesOf(by).map(e => { const s = serie(e); return { ...s, value: y === null ? meanOf(s.values, s.whole) : s.none[y] ? null : s.values[y] }; });
  list.sort((a, b) => (a.value === null) - (b.value === null) || (state.up ? a.value - b.value : b.value - a.value) || a.name.localeCompare(b.name));
  const high = Math.max(...list.map(l => l.value || 0), 1e-12);
  drawn.rows = new Map(list.map(l => [l.id, l]));
  $('#s-rows').innerHTML = `<p class="aside">${only ? `${esc(t('The report of {year} gives no figures by region or province.', { year: meta.first + state.year }))} ` : ''}${esc(y === null ? t('Mean of a year, over the years with records.') : t('Year {year}.', { year: meta.first + y }))} ${esc(t('Each small chart has its own scale. Touch up to four places to compare them.'))}${by === 'm' ? ` ${esc(t('From 1983. A fire counts whole where it started, even if it burnt other municipalities.'))}` : ''}</p>`
    + list.slice(0, rowsShown).map(l => {
      const slot = withs.find(w => w.e.id === l.id)?.slot || 0, n = l.whole.slice(0, YEARS).filter(Boolean).length, full = by === 'm' ? YEARS - 15 : YEARS;
      const under = [by === 'm' && !(scope && scope.provinces.length === 1) ? meta.provinces[l.entry.provinces[0]][0] : '', y === null && n < full - 3 ? t('{n} years', { n }) : ''].filter(Boolean).join(' · ');
      return `<div class="place"><button type="button" data-with="${esc(l.id)}" aria-pressed="${slot > 0}"><i class="${slot ? `s${slot}` : ''}"></i><span>${esc(l.name)}${under ? `<small>${esc(under)}</small>` : ''}</span>${spark(l, y)}<span class="much"><b>${l.value === null ? esc(t('no records')) : esc(amount(l.value))}</b><em style="width:${((l.value || 0) / high * 100).toFixed(1)}%"></em></span></button><button type="button" class="only" data-place="${esc(l.id)}" title="${esc(t('Only here'))}" aria-label="${esc(`${t('Only here')}: ${l.name}`)}">›</button></div>`;
    }).join('') + (list.length > rowsShown ? `<button type="button" class="plain" id="more-places">${t('Show more')}</button>` : '');
}
const swatch = l => drawn.compare ? `<i class="s${l.slot}"></i>` : '';
$('#s-chart').addEventListener('pointermove', e => {
  if (e.pointerType === 'touch' || !drawn) return;
  const j = drawn.yearAt(e.clientX - $('#s-chart').getBoundingClientRect().left), cross = $('#s-chart .cross');
  if (j === null) { cross.setAttribute('visibility', 'hidden'); return tip(e, ''); }
  cross.setAttribute('x1', drawn.x(j)); cross.setAttribute('x2', drawn.x(j)); cross.setAttribute('visibility', 'visible');
  tip(e, `<b>${meta.first + j}</b>${drawn.lines.map((l, k) => `<div>${swatch(l)}${drawn.compare ? `${esc(l.name)}: ` : ''}${l.none[j] ? t('no records') : esc(amount(l.values[j]))}${l.notes[j] ? ` (${esc(l.notes[j])})` : l.none[j] || l.whole[j] ? '' : ` (${t('provinces missing')})`}${drawn.trends[k][j] === null ? '' : `<br><small>${t('mean of nine years')}: ${esc(amount(drawn.trends[k][j]))}</small>`}</div>`).join('')}`);
});
$('#s-chart').addEventListener('pointerleave', e => { tip(e, ''); $('#s-chart .cross')?.setAttribute('visibility', 'hidden'); });
$('#s-chart').addEventListener('click', e => { const j = drawn?.yearAt(e.clientX - $('#s-chart').getBoundingClientRect().left); byKeys = false; tip(e, ''); if (j !== null && j !== undefined) go({ year: state.year === j ? null : j }, 'push'); });
$('#s-chart').addEventListener('keydown', e => {
  const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (e.key === 'Escape') return go({ year: null });
  if (!by) return;
  e.preventDefault(); byKeys = true;
  const year = state.year === null ? YEARS - 1 : state.year + by;
  if (year >= 0 && year < SPAN) go({ year });
});
$('#s-rows').addEventListener('pointermove', e => {
  const el = e.target.closest('.spark');
  if (e.pointerType === 'touch' || !el) return tip(e, '');
  const r = el.getBoundingClientRect(), l = drawn.rows.get(el.closest('[data-with]').dataset.with), j = Math.min(SPAN - 1, Math.max(0, Math.floor((e.clientX - r.left) / r.width * SPAN)));
  tip(e, `<b>${esc(l.name)}, ${meta.first + j}</b>${l.none[j] ? t('no records') : esc(amount(l.values[j]))}${l.notes[j] ? ` (${esc(l.notes[j])})` : ''}`);
});
$('#s-rows').addEventListener('pointerleave', e => tip(e, ''));
$('#s-tools').addEventListener('change', e => { if (e.target.id === 'month' && e.target.value !== 'w') go({ week: null, month: e.target.value === '' ? null : +e.target.value }); });
function compareWith(id) {
  // Each place keeps its colour while it is there: taking one out leaves its slot empty for the next.
  const list = [...state.withs], had = list.indexOf(id), hole = list.indexOf('');
  if (had >= 0) list[had] = ''; else list[hole >= 0 ? hole : Math.min(list.length, 3)] = id;
  while (list.length && !list.at(-1)) list.pop();
  const at = $('#calendar').scrollTop;
  track('compare'); go({ withs: list }); $('#calendar').scrollTop = at;
}

/* ---------- the decades: how the season, the size and the causes change ---------- */
const spanName = j => `${SPANS[j][0]}–${SPANS[j][1]}`;
function drawDecades() {
  const box = $('#decades'), m = state.measure, e = describe(scope || everything()), sums = byDecade(fires, { places: scope && scope.mask, cause: state.cause, min: state.min }, state, meta.causes.length);
  const total = list => list.reduce((a, b) => a + b, 0), percent = v => `${num(v * 100, v > 0 && v < .01 ? 1 : 0)} %`;
  const rows = SPANS.map(([a, b], j) => {
    const years = Array.from({ length: b - a + 1 }, (_, k) => a - meta.first + k), list = sums[j].year[m], all = total(list), top = list.indexOf(Math.max(...list));
    return { label: spanName(j), sums: sums[j], seen: years.filter(y => !e.none[y]).length, length: years.length, worst: all ? [a + top, list[top] / all] : null };
  });
  const mean = (r, v = total(r.sums.month[m])) => m === 'ha' ? ha(v / r.seen) : t('{n} fires', { n: num(v / r.seen, v / r.seen < 10 ? 1 : 0) });
  // The first and the last period with fires, side by side. Not a trend: one bad year can move a whole period.
  const ends = part => { const full = rows.filter(r => r.worst && total(part(r))); return full.length > 1 ? [full[0], full.at(-1)] : null; };
  const pairOf = (field, from, to, key) => { const two = ends(r => r.sums[field][m]); return two ? key({ a: percent(total(two[0].sums[field][m].slice(from, to)) / total(two[0].sums[field][m])), from: two[0].label, b: percent(total(two[1].sums[field][m].slice(from, to)) / total(two[1].sums[field][m])), to: two[1].label }) : ''; };
  const facts = { season: pairOf('month', 6, 9, v => t('July to September: {a} in {from}, {b} in {to}.', v)), size: state.min < 500 ? pairOf('size', 3, 5, v => t('500 ha or more: {a} in {from}, {b} in {to}.', v)) : '' };
  const partial = e.whole.flatMap((ok, y) => ok || e.none[y] ? [] : [meta.first + y]);
  const notes = [partial.length ? t('Years with provinces missing: {list}.', { list: partial.join(', ') }) : '', scope && scope.place !== null ? t('The source does not name municipalities before 1983.') : '',
    t('2020–2023 is only four years, so one bad year weighs more. From 2024 there are no records yet, only totals without date or cause.')].filter(Boolean);
  const order = ['intencionado', 'negligencia', 'rayo', 'reproducido', 'desconocida'].map(c => meta.causes.indexOf(c));
  const sizes = [[1, SIZES[0]], ...SIZES.slice(0, -1).map((s, i) => [s, SIZES[i + 1]])].map(([a, b]) => t('{a} to {b} ha', { a: num(a), b: num(b) })).concat(t('{a} ha or more', { a: num(SIZES.at(-1)) }));
  const at = box.contains(document.activeElement) ? document.activeElement.dataset.at : null;
  box.innerHTML = `<h2>${esc(m === 'ha' ? t('Hectares burnt, by decade') : t('Fires, by decade'))} · ${esc(e.name)}</h2>`
    + decades(rows, { m, span: state.span, month: state.month, cause: state.cause, percent, mean, monthName: k => capital(monthName(k)), initial: k => monthName(k, 'narrow').toUpperCase(), sizes, causes: meta.causes.map((_, i) => causeName(i)), order, facts, notes, narrow: box.clientWidth < 520, when: state.month === null ? '' : monthName(state.month) });
  if (at) box.querySelector(`[data-at="${at}"]`)?.focus({ preventScroll: true });
}
$('#decades').addEventListener('pointermove', e => {
  const el = e.target.closest('[data-tip]');
  if (e.pointerType === 'touch' || !el) return tip(e, '');
  const [name, value] = el.dataset.tip.split('|');
  tip(e, `<b>${esc(name)}</b>${esc(t('{value} a year', { value }))}`);
});
$('#decades').addEventListener('pointerleave', e => tip(e, ''));
function pickSpan(span, month) {
  const same = state.span === span && (month === undefined || state.month === month);
  track('decades'); go(same ? { span: null, month: month === undefined ? state.month : null } : { span, ...(month === undefined ? {} : { month }) }, 'push');
}

/* ---------- the panel ---------- */
function drawHead() {
  const { year, week, month } = state, many = result.count ?? result.chosen.length, any = year !== null || week !== null || month !== null || state.span !== null, m = state.measure;
  const where = scope ? scope.name : '', notes = [];
  if (year !== null && week === null && month === null && result.byYear.n[year] && !result.late) {
    const values = m === 'ha' ? { n: rank(result.byYear.ha, year), all: YEARS } : { n: rank(result.byYear.n, year), all: YEARS };
    notes.push(m === 'ha' ? t('Year {n} of {all} by hectares', values) : t('Year {n} of {all} by number of fires', values));
  }
  if (result.draft !== undefined) notes.push(result.open && draft.until[result.draft] ? t('Provisional: total of Spain up to {date}. The report gives no figures by province.', { date: untilText(result.draft) }) : result.open ? t('Provisional: totals per province from the ministry, without a record for each fire. The hectares include fires under 1 ha.') : drafted() && !draft.provinces[result.draft] ? t('The report of {year} gives no figures by region or province.', { year: meta.first + year }) : t('The provisional figures cannot be split by cause, size, month or municipality.'));
  else if (year !== null) {
    const out = absent(year).map(i => meta.provinces[i][0]).filter(name => !(result.late || []).includes(name));
    if (result.late) notes.push(t('Provisional totals, without causes: {list}.', { list: result.late.join(', ') }));
    if (out.length) notes.push(t('No records in the source for: {list}.', { list: out.join(', ') }));
    if (scope && scope.place !== null && year < 15) notes.push(t('The source does not name municipalities before 1983.'));
  }
  const step = (by, label, sign) => `<button type="button" data-step="${by}" aria-label="${esc(label)}" ${canStep(by) ? '' : 'disabled'}>${sign}</button>`;
  $('#head').innerHTML = `<div class="title"><h1>${esc(capital(pickText(state)))}</h1>${any ? step(-1, t('Previous'), '‹') + step(1, t('Next'), '›') + `<button type="button" id="unpick" aria-label="${esc(t('Remove the selection'))}">×</button>` : ''}</div>
    <p class="sums">${result.open === false ? `<b>${esc(t('no data'))}</b>` : m === 'ha' ? `<b>${ha(result.ha)}</b> · ${count(many)}` : `<b>${count(many)}</b> · ${ha(result.ha)}`}${where ? ` · ${esc(where)}` : ''}</p>${notes.map(n => `<p class="aside">${esc(n)}</p>`).join('')}${any || scope || state.cause !== null || state.min > 1 ? '' : examples()}`;
}
// Three ways in, one per view, for whoever arrives with nothing chosen.
const examples = () => `<p class="try">${esc(t('For example:'))} ${[['year=2017&month=10&place=c-galicia', t('Galicia, October 2017')], ['view=series&year=2025', t('The year 2025')], ['view=decades&decade=2010&month=10', t('October, 2010–2019')]].map(([q, text]) => `<button type="button" class="chip" data-go="${esc(q)}">${esc(text)}</button>`).join(' ')}</p>`;
function stepped(by) {
  if (state.span !== null) return SPANS[state.span + by] ? { span: state.span + by } : null;
  const p = { year: state.year, week: state.week, month: state.month };
  if (p.week !== null && p.year !== null) { const at = p.year * WEEKS + p.week + by; return at < 0 || at >= YEARS * WEEKS ? null : { year: Math.floor(at / WEEKS), week: at % WEEKS, month: null }; }
  if (p.week !== null) return { ...p, week: (p.week + by + WEEKS) % WEEKS };
  if (p.month !== null && p.year !== null) { const at = p.year * 12 + p.month + by; return at < 0 || at >= YEARS * 12 ? null : { year: Math.floor(at / 12), week: null, month: at % 12 }; }
  if (p.month !== null) return { ...p, month: (p.month + by + 12) % 12 };
  return p.year === null || p.year + by < 0 || p.year + by >= (state.view === 'series' ? SPAN : YEARS) ? null : { ...p, year: p.year + by };
}
const canStep = by => !!stepped(by);

function drawMap() {
  const m = state.measure, first = map.draw({ byPlace: result.byPlace, measure: m, provinces: scope ? scope.set : null, chosen: hot });
  const lost = [...result.byPlace].reduce((a, [id, v]) => a + (places[id][3] === null ? v.n : 0), 0);
  const hollow = [...result.byPlace.keys()].some(id => places[id][0] > 1);
  const top = [...result.byPlace].filter(([id]) => places[id][0] < 2).reduce((a, b) => !a || b[1][m] > a[1][m] ? b : a, null);
  const value = top && (m === 'ha' ? ha(top[1].ha) : count(top[1].n));
  const text = !first ? result.draft !== undefined && result.open ? t('The report of {year} gives no figures by region or province.', { year: meta.first + state.year }) : t('Nothing in this selection.') : result.draft !== undefined ? (m === 'ha' ? t('Each circle is a province; its area, the hectares.') : t('Each circle is a province; its area, the number of fires.')) : [m === 'ha' ? t('Each circle is a municipality; its area, the hectares.') : t('Each circle is a municipality; its area, the number of fires.'),
    hollow ? t('Hollow: only the province is known.') : '', top ? t('The municipality with most: {name}, {value}.', { name: placeName(top[0]), value }) : '', lost ? t('Without a place on the map: {n}.', { n: count(lost) }) : ''].filter(Boolean).join(' ');
  $('#map-note').textContent = text;
  $('#map').setAttribute('aria-label', text);
  drawSpot();
}
const spotText = (id, v) => `<b>${esc(placeName(id))}</b> <span>${esc(provinceName(id))} · ${ha(v.ha)} · ${count(v.n)}</span>`;
function drawSpot() {
  const el = $('#spot'), v = hot === null ? null : result.byPlace.get(hot);
  el.hidden = !v;
  if (!v) return;
  const only = places[hot][0] < 2 ? index.find(e => e.place === hot) : index.find(e => e.id === `p-${meta.provinces[places[hot][2]][2]}`);
  el.innerHTML = spotText(hot, v) + (only && only.id !== state.place ? `<button type="button" class="plain" data-place="${esc(only.id)}">${t('Only here')}</button>` : '');
}
function drawCauses() {
  if (result.draft !== undefined) { $('#causes').innerHTML = `<p class="aside">${esc(t('The provisional report does not give the causes.'))}</p>`; return; }
  const all = result.byCause.ha.reduce((a, b) => a + b, 0) || 1, total = result.byCause.n.reduce((a, b) => a + b, 0) || 1, m = state.measure;
  const order = meta.causes.map((_, i) => i).sort((a, b) => result.byCause[m][b] - result.byCause[m][a]);
  $('#causes').innerHTML = order.map(i => {
    const share = m === 'ha' ? result.byCause.ha[i] / all : result.byCause.n[i] / total;
    return `<button type="button" class="cause" data-cause="${i}" data-value="${i}" aria-pressed="${state.cause === i}"><span>${esc(causeName(i))} <b>${num(share * 100, share < .1 ? 1 : 0)} %</b></span><i><b style="width:${(share * 100).toFixed(1)}%"></b></i><small>${ha(result.byCause.ha[i])} · ${count(result.byCause.n[i])}</small></button>`;
  }).join('') + `<p class="aside">${esc(t('Share of the hectares and number of fires. Touch one to see only that cause.'))}</p>`;
}
// A fire known only from a report: it has no card to open.
const plainRow = r => `<div class="row"><time>${say(new Date(`${r[0]}T00:00Z`), { day: 'numeric', month: 'short', year: 'numeric' }).replace(/ de /g, ' ')}</time><span>${esc(r[2])} <small>${esc(r[1])}</small></span><b>${ha(r[3])}</b></div>`;
function drawRows() {
  if (result.draft !== undefined) {
    // Only for the whole of Spain: the report names several provinces for one fire, so a part could not be told apart.
    const list = result.open && !scope ? draft.large[result.draft] : [];
    if (result.open && !scope && !list.length) { $('#rows').innerHTML = `<p class="aside">${esc(t('The report does not name its largest fires.'))}</p>`; return; }
    $('#rows').innerHTML = `<p class="aside">${esc(list.length ? t('The {n} of 500 ha or more in the report.', { n: list.length }) : t('The report lists its largest fires only for the whole of Spain.'))}</p>` + list.slice(0, shown).map(plainRow).join('') + (list.length > shown ? `<button type="button" class="plain" id="more">${t('Show more')}</button>` : '');
    return;
  }
  const list = result.chosen.slice(0, shown), extra = [...(result.extra || [])].sort((a, b) => b[3] - a[3]);
  const before = i => { let html = ''; while (extra.length && extra[0][3] >= fires.area[i] / 100) html += plainRow(extra.shift()); return html; };
  $('#rows').innerHTML = list.map(i => {
    const p = fires.place[i], known = places[p][0] < 2;
    return `${before(i)}<details data-fire="${i}"><summary data-id="${i}"><time>${say(dateOf(fires.day[i]), { day: 'numeric', month: 'short', year: 'numeric' }).replace(/ de /g, ' ')}</time><span>${esc(known ? placeName(p) : provinceName(p))} <small>${esc(known ? provinceName(p) : placeName(p))}</small></span><b>${ha(fires.area[i] / 100)}</b></summary><div></div></details>`;
  }).join('') + (list.length === result.chosen.length ? extra.splice(0).map(plainRow).join('') : '') + (list.length || result.extra?.length ? '' : `<p class="aside">${t('Nothing in this selection.')}</p>`) + (result.chosen.length > shown ? `<button type="button" class="plain" id="more">${t('Show more')}</button>` : '');
}
async function openFire(details) {
  const i = +details.dataset.fire, body = details.lastElementChild;
  if (body.innerHTML) return;
  const facts = [[t('Cause'), causeName(fires.cause[i])]];
  let number = '';
  if (fires.area[i] >= 50000) {
    try { large ??= await load('large.json').then(d => ({ ...d, by: new Map(d.rows.map(r => [r[0], r])) })); } catch { large = null; }
    const g = large && large.by.get(i);
    if (g) {
      const when = s => s && say(new Date(`${s}:00Z`), { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
      number = g[1];
      if (large.causes[g[8]]) facts[0][1] = large.causes[g[8]];
      if (large.motives[g[9]]) facts.push([t('Reason'), large.motives[g[9]]]);
      facts.push([t('Detected'), when(g[4])], [t('Put out'), when(g[5])], [t('With trees'), ha(g[6])], [t('Without trees'), ha(g[7])]);
      if (g[10]) facts.push([t('Near'), g[10]]);
      if (g[2]) facts.push([t('Point of origin'), `${g[2].toFixed(4)}, ${g[3].toFixed(4)}`]);
      facts.push([t('Record'), g[1]]);
    }
  }
  const p = fires.place[i], only = index.find(e => e.place === p), title = `${number || dateOf(fires.day[i]).toISOString().slice(0, 10)} · ${known(p)} · ${ha(fires.area[i] / 100)}`;
  body.innerHTML = `<dl>${facts.filter(f => f[1]).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl><div class="do">${only && only.id !== state.place ? `<button type="button" class="plain" data-place="${esc(only.id)}">${t('Only here')}</button>` : ''}<button type="button" class="plain" data-suggest="${esc(title)}">${t('Suggest a correction')}</button></div>`;
  if (places[p][3] !== null && result.byPlace.has(p)) { hot = p; map.again({ chosen: p }); drawSpot(); }
}
const known = p => places[p][0] < 2 ? `${placeName(p)} (${provinceName(p)})` : provinceName(p);

function drawActive() {
  $('#active').innerHTML = (scope ? `<button type="button" class="tag" data-drop="place">${esc(scope.name)} ×</button>` : '') + (state.cause !== null ? `<button type="button" class="tag" data-drop="cause">${esc(causeName(state.cause))} ×</button>` : '')
    + (scope || state.cause !== null || state.min > 1 ? `<button type="button" class="plain" id="reset">${t('Clear all')}</button>` : '');
  $('#min').value = state.min;
  for (const b of document.querySelectorAll('[data-measure]')) b.setAttribute('aria-pressed', String(b.dataset.measure === state.measure));
}

/* ---------- one way in, one way out ---------- */
const drawMain = () => ({ series: drawSeries, decades: drawDecades, calendar: drawGrid })[state.view]();
function render() {
  setScope();
  result = scan(fires, { places: scope && scope.mask, cause: state.cause, min: state.min }, state, YEARS, meta.causes.length);
  const series = state.view === 'series';
  if (state.year !== null && state.year >= YEARS) result = draftResult(state.year - YEARS);
  else if (series && state.year === draft.fill.year - meta.first) result = filledResult();
  table = series ? tally(fires, state, state, YEARS, places.length) : null;
  $('#weeks').hidden = state.view !== 'calendar'; $('#series').hidden = !series; $('#decades').hidden = state.view !== 'decades';
  for (const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === state.view));
  drawActive(); drawHead(); drawMain(); drawMap(); drawCauses(); drawRows();
}
// A selection is a step back in the browser; a filter only refines where you are.
function go(change, how = 'replace') {
  if ('by' in change || 'place' in change || 'view' in change) rowsShown = 20;
  Object.assign(state, change); shown = 10; hot = null;
  if (state.view === 'decades') state.year = state.week = null; else state.span = null;
  if (state.view !== 'series' && state.year >= YEARS) state.year = null;        // the calendar has no weeks for them
  const text = writeAddress(state, meta.first, meta.causes, chosen() && lang);
  history[`${how}State`](null, '', text ? `?${text}` : location.pathname);
  render();
}
const pick = p => { const same = p && ['year', 'week', 'month'].every(k => p[k] === state[k]); track('calendar'); go(!p || same ? { year: null, week: null, month: null, span: null } : p, 'push'); };

$('#grid').addEventListener('click', e => { const p = under(e); byKeys = false; if (p) { tip(e, ''); pick(p); } });
$('#grid').addEventListener('pointermove', e => {
  if (e.pointerType === 'touch') return;
  const p = under(e), mark = $('#grid .hover');
  if (!p || !mark) { tip(e, ''); mark?.setAttribute('visibility', 'hidden'); return; }
  const { left, top, w, h } = cell;
  if (p.month !== null) { mark.setAttribute('visibility', 'hidden'); tip(e, `<b>${esc(capital(pickText(p)))}</b>`); return; }
  const at = { x: left + (p.week ?? 0) * w - .5, y: top + (p.year ?? 0) * h - .5, width: (p.week === null ? WEEKS : 1) * w, height: (p.year === null ? YEARS : 1) * h, visibility: 'visible' };
  for (const k in at) mark.setAttribute(k, at[k]);
  const from = p.week === null ? result.byYear : p.year === null ? result.byWeek : result.grid, i = p.week === null ? p.year : p.year === null ? p.week : p.year * WEEKS + p.week;
  tip(e, `<b>${esc(capital(pickText(p)))}</b>${p.year !== null && nothing(p.year) ? t('no records') : `${ha(from.ha[i])} · ${count(from.n[i])}`}`);
});
$('#grid').addEventListener('pointerleave', e => { tip(e, ''); $('#grid .hover')?.setAttribute('visibility', 'hidden'); });
$('#grid').addEventListener('keydown', e => {
  const by = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
  if (e.key === 'Escape') return pick(null);
  if (!by) return;
  e.preventDefault(); byKeys = true;
  const year = state.year ?? YEARS - 2, week = state.week ?? 28, moved = state.year === null && state.week === null ? { year, week } : { year: year + by[0], week: week + by[1] };
  if (moved.year < 0 || moved.year >= YEARS || moved.week < 0 || moved.week >= WEEKS) return;
  go({ ...moved, month: null });
});

const onMap = e => { const r = $('#map').getBoundingClientRect(); return map?.at(e.clientX - r.left, e.clientY - r.top, e.pointerType === 'touch' ? 14 : 4); };
$('#map').addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const o = onMap(e); map?.again({ hot: o ? o.id : null }); tip(e, o ? spotText(o.id, o.v).replace(/<span>/, '<span>') : ''); });
$('#map').addEventListener('pointerleave', e => { tip(e, ''); map?.again({ hot: null }); });
$('#map').addEventListener('click', e => { const o = onMap(e); hot = o ? o.id : null; map?.again({ chosen: hot }); drawSpot(); track('map'); });

document.addEventListener('click', e => {
  const el = e.target.closest('button, a.brand');
  if (!el) return;
  const d = el.dataset;
  if (el.matches('.brand')) { e.preventDefault(); history.replaceState(null, '', location.pathname); location.reload(); }
  else if (d.lang) { setLang(d.lang); if (meta) go({}); }
  else if (el.id === 'look') { const root = document.documentElement; root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'; try { localStorage.setItem('incendios-theme', root.dataset.theme); } catch {} if (meta) map.again(); }
  else if (!meta) return;
  else if (d.go) { history.pushState(null, '', `?${d.go}`); state = fromAddress(); hot = null; track('example'); go({}); }
  else if (d.step) { const p = stepped(+d.step); if (p) go(p); $(`[data-step="${d.step}"]`)?.focus({ preventScroll: true }); }
  else if (el.id === 'unpick') pick(null);
  else if (d.measure) go({ measure: d.measure });
  else if (d.cause) go({ cause: state.cause === +d.cause ? null : +d.cause });
  else if (d.span) pickSpan(+d.span, d.month === undefined ? undefined : +d.month);
  else if (d.view) go({ view: d.view }, 'push');
  else if (d.with) compareWith(d.with);
  else if (d.by) go({ by: d.by });
  else if (d.per !== undefined) go({ per: d.per === 'area' });
  else if (d.order !== undefined) go({ up: d.order === 'up' });
  else if (el.id === 'more-places') { rowsShown += 30; drawMain(); }
  else if (d.place) choose(d.place);
  else if (d.drop) go({ [d.drop]: null });
  else if (el.id === 'reset') go({ place: null, cause: null, min: 1 });
  else if (el.id === 'more') { shown += 25; drawRows(); }
  else if (el.id === 'open-about') about();
  else if (el.matches('#about .close')) $('#about').close();
});
$('#rows').addEventListener('toggle', e => { if (e.target.open) openFire(e.target); }, true);
$('#min').addEventListener('change', e => go({ min: +e.target.value }));
$('#about').addEventListener('click', e => { if (e.target === e.currentTarget) e.currentTarget.close(); });

/* ---------- search ---------- */
let aim = -1;
const choose = id => { if (state.view === 'series') { state.withs = []; $('#calendar').scrollTop = 0; } closeFound(); $('#q').value = ''; $('#q').blur(); go({ place: id }); };
const closeFound = () => { $('#found').hidden = true; $('#q').setAttribute('aria-expanded', 'false'); aim = -1; };
$('#q').addEventListener('input', e => {
  if (!meta) return;
  const text = e.target.value, list = search(index, text);
  if (fold(text.trim()).length < 2) return closeFound();
  aim = -1;
  $('#found').innerHTML = list.map(o => `<button type="button" role="option" aria-selected="false" data-place="${esc(o.id)}">${esc(o.name)} <small>${esc(o.kind === 'region' ? t('Region') : o.kind === 'province' ? t('Province') : meta.provinces[o.provinces[0]][0])}</small></button>`).join('') || `<p>${t('Nothing with that name.')}</p>`;
  $('#found').hidden = false; e.target.setAttribute('aria-expanded', 'true');
});
$('#q').addEventListener('keydown', e => {
  const options = [...document.querySelectorAll('#found button')];
  if (e.key === 'Escape') return closeFound();
  if (e.key === 'Enter') { e.preventDefault(); (options[Math.max(aim, 0)])?.click(); return; }
  if (!['ArrowDown', 'ArrowUp'].includes(e.key) || !options.length) return;
  e.preventDefault();
  aim = (aim + (e.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
  options.forEach((o, i) => o.setAttribute('aria-selected', String(i === aim)));
});
// The suggestion must receive the tap before the field loses the focus and the phone layout moves back.
$('#found').addEventListener('pointerdown', e => e.preventDefault());
$('#q').addEventListener('blur', () => setTimeout(closeFound, 120));

/* ---------- about the data ---------- */
function about() {
  const c = meta.counts, sum = k => c.reduce((a, r) => a + r[k], 0), high = Math.max(...c.map(r => r[0] + r[1])), W = 620, H = 130, w = (W - 34) / c.length;
  const bars = c.map((r, i) => { const a = r[0] / high * (H - 26), b = r[1] / high * (H - 26), x = (34 + i * w).toFixed(1), y = H - 16;
    return `<g><title>${meta.first + i}: ${num(r[0])} ${t('1 ha or more')}, ${num(r[1])} ${t('under 1 ha')}</title><rect class="many" x="${x}" y="${(y - a).toFixed(1)}" width="${(w - 1.5).toFixed(1)}" height="${a.toFixed(1)}"/><rect class="few" x="${x}" y="${(y - a - b).toFixed(1)}" width="${(w - 1.5).toFixed(1)}" height="${b.toFixed(1)}"/></g>${(meta.first + i) % 10 ? '' : `<text x="${x}" y="${H - 3}">${meta.first + i}</text>`}`; }).join('');
  const values = { records: num(meta.records), first: meta.first, last: meta.last, fires: num(meta.fires), small: num(sum(1)), share: `${num(sum(3) / (sum(2) + sum(3)) * 100, 1)} %` };
  const limitsOf = [t('The number of small fires: in the first years few were written down. That is why the page starts at 1 hectare.'),
    t('Years with provinces missing: 12 in 1979 that do have records in 1978 and 1980; in 2023, Catalonia, the Canary Islands and Navarre. Navarre has no records before 1985, in 1988 or from 1995 to 2001.'),
    t('The municipality, unknown before 1983. The exact point is missing in most fires up to 2000.'),
    t('The detailed causes: the list grew in 2005 and in 2016, so the page compares only the large groups. Rekindled fires are noted since 1998.'),
    t('A fire is filed under the municipality where it started, even if it burnt others. One that crossed into another province can have a record in each.')];
  $('#about').innerHTML = `<button type="button" class="close" aria-label="${t('Close')}">×</button><h2>${t('What is here')}</h2><p>${esc(t('The record that the regional services fill in for each forest fire, gathered by the ministry: {records} records from {first} to {last}. This page draws the {fires} of 1 hectare or more. The other {small} add {share} of the hectares and are only counted in the chart below.', values))} ${t('The records of 2024 and later are not public yet: the Series view takes the totals of 2024, 2025 and 2026 (up to 30 November, only for Spain) from the provisional reports, and from the one of 2023 the provinces that are missing. They differ a little from the final figures.')}</p>
    <h2>${t('Why other figures differ')}</h2><ul><li>${t('The worst year in the records is 1985, not 1994. The official series gives 484,476 ha for 1985; some summaries leave that year out.')}</li><li>${t('The official totals include fires under 1 ha. The bars here do not, except in the provisional figures, so they are usually a little lower.')}</li><li>${t('EFFIS, the European system, measures the burnt area from satellite images. The ministry adds up what the regions report, so the two do not match.')}</li><li>${t('In two years the public records add up to less than the official series: about 3% in 1978 (439,526 ha in the series) and 5% in 1989 (426,693 ha). With the official figure, 1978 would be the second worst year, ahead of 1994. We do not know why.')}</li></ul>
    <h2>${t('Records per year')}</h2><p class="key"><span><i class="l4" style="background:var(--fire)"></i>${t('1 ha or more')}</span><span><i style="background:var(--bar)"></i>${t('under 1 ha')}</span></p><svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${t('Records per year')}"><text x="0" y="12">${num(high)}</text>${bars}</svg>
    <h2>${t('What cannot be compared')}</h2><ul>${limitsOf.map(s => `<li>${esc(s)}</li>`).join('')}</ul>
    <h2>${t('Source')}</h2><p><a href="https://servicio.mapa.gob.es/incendios/Search/Publico">${t('General Statistics of Forest Fires (EGIF), Ministry for the Ecological Transition, with the regional governments')}</a>, ${t('downloaded on')} ${say(new Date(`${meta.retrieved}T00:00Z`), { day: 'numeric', month: 'long', year: 'numeric' })}. ${t('Municipalities: INE. Outlines: © EuroGeographics.')}</p>`;
  $('#about').showModal(); track('about');
}

/* ---------- start ---------- */
const load = name => fetch(`incendios/data/${name}?v=${DATA_V}`).then(r => { if (!r.ok) throw new Error(`${name}: ${r.status}`); return name.endsWith('.json') ? r.json() : new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); });
const fromAddress = () => readAddress(location.search, meta.first, /[?&]view=series(&|$)/.test(location.search) ? draft.years.at(-1) : meta.last, meta.causes);
async function start() {
  let shapes, bytes, about;
  try { [about, places, shapes, bytes, draft] = await Promise.all(['meta.json', 'places.json', 'shapes.json', 'fires.bin', 'provisional.json'].map(load)); fires = decode(bytes, about.fires); }
  catch (error) { console.error(error); $('main').innerHTML = `<p class="failed">${t('The data could not be loaded. Check your connection and reload the page.')}</p>`; return; }
  meta = about; YEARS = meta.last - meta.first + 1; SPAN = YEARS + draft.years.length;
  buildIndex();
  map = createMap($('#map'), shapes, places, meta.provinces.map(p => p[2]));
  state = fromAddress();
  render();
  let width = 0, height = 0;
  new ResizeObserver(() => { const g = $('#calendar'); if (g.clientWidth === width && (g.clientHeight === height || matchMedia('(max-width: 900px)').matches)) return; width = g.clientWidth; height = g.clientHeight; drawMain(); map.again(); }).observe($('#calendar'));
  addEventListener('popstate', () => { state = fromAddress(); shown = 10; hot = null; render(); });
}
start();
