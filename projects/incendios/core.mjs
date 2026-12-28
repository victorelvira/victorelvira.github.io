// The numbers behind every view: pure, no page in sight, tested by scripts/core.test.mjs.
// There is ONE predicate, `scan`. The calendar, the map, the causes and the list all read its result.

export const WEEKS = 52;
// The periods of the Decades view: 1968 and 1969 go with the seventies, and the last one is four years long.
export const SPANS = [[1968, 1979], [1980, 1989], [1990, 1999], [2000, 2009], [2010, 2019], [2020, 2023]];
export const SIZES = [10, 100, 500, 5000];        // hectares: five classes between four limits
const DAY = 86400000, EPOCH = Date.UTC(1968, 0, 1);

export const dateOf = day => new Date(EPOCH + day * DAY);

// Week of the year in blocks of seven days from 1 January. 29 February counts with the 28th, so a week
// is the same dates every year; the last one holds 25 to 31 December.
export function weekOf(date) {
  const flat = Date.UTC(2001, date.getUTCMonth(), Math.min(date.getUTCDate(), date.getUTCMonth() === 1 ? 28 : 31));
  return Math.min(WEEKS - 1, Math.floor((flat - Date.UTC(2001, 0, 1)) / DAY / 7));
}
// First and last day of a week, as dates of a common year.
export function weekSpan(week) {
  const first = Date.UTC(2001, 0, 1 + week * 7);
  return [new Date(first), new Date(week === WEEKS - 1 ? Date.UTC(2001, 11, 31) : first + 6 * DAY)];
}

// fires.bin, already unzipped: hectares x100, day, place, cause, one block after another.
export function decode(buffer, n) {
  if (buffer.byteLength !== 9 * n) throw new Error(`fires.bin holds ${buffer.byteLength} bytes, ${9 * n} expected`);
  const fires = { n, area: new Uint32Array(buffer, 0, n), day: new Uint16Array(buffer, 4 * n, n),
    place: new Uint16Array(buffer, 6 * n, n), cause: new Uint8Array(buffer, 8 * n, n) };
  const last = n ? fires.day[n - 1] : 0;
  fires.year = new Uint8Array(last + 1); fires.week = new Uint8Array(last + 1); fires.month = new Uint8Array(last + 1);
  for (let d = 0; d <= last; d++) {
    const date = dateOf(d);
    fires.year[d] = date.getUTCFullYear() - 1968; fires.week[d] = weekOf(date); fires.month[d] = date.getUTCMonth();
  }
  return fires;
}

// filter: { places: Uint8Array | null (1 = in), cause: number | null, min: hectares }
// pick:   { year, week, month, span }, each a number or null. Years count from 0 = 1968; span is a place in SPANS.
// The calendar and the bars beside it answer the filter; everything else answers filter and pick.
// The causes are counted before the cause filter, or its own bars would hide the alternatives.
export function scan(fires, filter, pick, years, causes) {
  const grid = { ha: new Float64Array(years * WEEKS), n: new Uint32Array(years * WEEKS) };
  const byYear = { ha: new Float64Array(years), n: new Uint32Array(years) }, byWeek = { ha: new Float64Array(WEEKS), n: new Uint32Array(WEEKS) };
  const byCause = { ha: new Float64Array(causes), n: new Uint32Array(causes) };
  const byPlace = new Map(), chosen = [], min = filter.min * 100;
  const span = pick.span == null ? null : SPANS[pick.span].map(y => y - 1968);
  let ha = 0;
  for (let i = 0; i < fires.n; i++) {
    const area = fires.area[i];
    if (area < min || (filter.places && !filter.places[fires.place[i]])) continue;
    const d = fires.day[i], y = fires.year[d], w = fires.week[d], c = fires.cause[i], size = area / 100;
    const inPick = (pick.year === null || y === pick.year) && (pick.week === null || w === pick.week) && (pick.month === null || fires.month[d] === pick.month) && (!span || y >= span[0] && y <= span[1]);
    if (inPick) { byCause.ha[c] += size; byCause.n[c]++; }
    if (filter.cause !== null && c !== filter.cause) continue;
    grid.ha[y * WEEKS + w] += size; grid.n[y * WEEKS + w]++;
    byYear.ha[y] += size; byYear.n[y]++;
    byWeek.ha[w] += size; byWeek.n[w]++;
    if (!inPick) continue;
    ha += size; chosen.push(i);
    const p = byPlace.get(fires.place[i]);
    if (p) { p.ha += size; p.n++; } else byPlace.set(fires.place[i], { ha: size, n: 1 });
  }
  chosen.sort((a, b) => fires.area[b] - fires.area[a] || a - b);
  return { grid, byYear, byWeek, byCause, byPlace, chosen, ha };
}

// One row per period: its months, its sizes, its causes and its years. Each drawing leaves out its own choice,
// or it would hide the alternatives: the months ignore the month chosen, the causes ignore the cause.
export function byDecade(fires, filter, pick, causes) {
  const pair = n => ({ ha: Array(n).fill(0), n: Array(n).fill(0) }), add = (to, k, size) => { to.ha[k] += size; to.n[k]++; };
  const rows = SPANS.map(([a, b]) => ({ month: pair(12), size: pair(SIZES.length + 1), cause: pair(causes), year: pair(b - a + 1) })), min = filter.min * 100;
  const home = Array.from({ length: SPANS.at(-1)[1] - 1968 + 1 }, (_, y) => SPANS.findIndex(s => y + 1968 <= s[1]));
  for (let i = 0; i < fires.n; i++) {
    const area = fires.area[i];
    if (area < min || (filter.places && !filter.places[fires.place[i]])) continue;
    const d = fires.day[i], y = fires.year[d], k = fires.month[d], c = fires.cause[i], size = area / 100, row = rows[home[y]];
    const inMonth = pick.month === null || k === pick.month, inCause = filter.cause === null || c === filter.cause;
    if (inMonth) add(row.cause, c, size);
    if (!inCause) continue;
    add(row.month, k, size); add(row.year, y + 1968 - SPANS[home[y]][0], size);
    if (inMonth) add(row.size, SIZES.filter(s => size >= s).length, size);
  }
  return rows;
}

// The yearly series of every place at once: a table of places x years. It answers the cause, the size and
// the time of year, but not the place nor the year chosen: those only light up a part of what is drawn.
export function tally(fires, filter, pick, years, places) {
  const table = { ha: new Float64Array(places * years), n: new Float64Array(places * years) }, min = filter.min * 100;
  for (let i = 0; i < fires.n; i++) {
    const area = fires.area[i], d = fires.day[i];
    if (area < min || (filter.cause !== null && fires.cause[i] !== filter.cause) || (pick.week !== null && fires.week[d] !== pick.week) || (pick.month !== null && fires.month[d] !== pick.month)) continue;
    const at = fires.place[i] * years + fires.year[d];
    table.ha[at] += area / 100; table.n[at]++;
  }
  return table;
}
// One series out of that table: the sum of some places, year by year.
export function sum(table, members, years) {
  const out = new Float64Array(years);
  for (const p of members) for (let y = 0; y < years; y++) out[y] += table[p * years + y];
  return out;
}
// The trend: mean of nine years, four on each side. Only the complete years count, and at least `least` of the
// nine must be; the first and last four years have none, because their window is cut.
export const HALF = 4;
export function trend(values, whole, least = 6) {
  return Array.from(values, (_, i) => {
    if (i < HALF || i + HALF >= values.length) return null;
    let total = 0, n = 0;
    for (let k = i - HALF; k <= i + HALF; k++) if (whole[k]) { total += values[k]; n++; }
    return n >= least ? total / n : null;
  });
}
export function meanOf(values, whole) {
  let total = 0, n = 0;
  values.forEach((v, i) => { if (whole[i]) { total += v; n++; } });
  return n ? total / n : null;
}
// Round numbers for an axis, from zero to at least the highest value.
export function ticks(high, most = 4) {
  if (!(high > 0)) return [0, 1];
  const raw = high / most, ten = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].find(k => k * ten >= raw - 1e-12) * ten, out = [];
  for (let k = 0; ; k++) { out.push(+(k * step).toPrecision(12)); if (k * step >= high - 1e-9) return out; }
}

// Five limits between six colours. Three sets, so one province is not a pale copy of Spain; the page prints them.
const SCALES = { ha: [[100, 500, 2000, 10000, 50000], [10, 50, 250, 1000, 5000], [5, 10, 50, 100, 500]],
  n: [[10, 30, 75, 150, 300], [3, 6, 12, 25, 50], [2, 3, 4, 6, 10]] };
export function limits(measure, highest) {
  const sets = SCALES[measure];
  return sets.find(s => highest >= s[3]) || sets[2];
}
// 0 = nothing that week, 1 to 6 = the colours.
export const level = (value, cuts) => value <= 0 ? 0 : 1 + cuts.filter(c => value >= c).length;

// Position of a year among the years, 1 = most. Ties share the better place.
export const rank = (values, i) => 1 + [...values].filter(v => v > values[i]).length;

export const fold = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Regions, provinces and municipalities whose name starts with the text, then a later word, then the rest.
export function search(index, text, most = 8) {
  const q = fold(text.trim());
  if (q.length < 2) return [];
  const found = [];
  for (const entry of index) {
    const at = entry.key.indexOf(q);
    if (at < 0) continue;
    found.push([at === 0 ? 0 : /[^a-z0-9]/.test(entry.key[at - 1]) ? 1 : 2, entry]);
  }
  return found.sort((a, b) => a[0] - b[0] || a[1].rank - b[1].rank || a[1].key.length - b[1].key.length || a[1].key.localeCompare(b[1].key)).slice(0, most).map(f => f[1]);
}

// The state that travels in the address. Anything unknown is dropped, never guessed.
export function readAddress(text, first, last, causes) {
  const q = new URLSearchParams(text), whole = (key, low, high) => { const v = q.get(key); return /^\d+$/.test(v || '') && +v >= low && +v <= high ? +v : null; };
  const year = whole('year', first, last), week = whole('week', 1, WEEKS), month = whole('month', 1, 12), cause = causes.indexOf(q.get('cause'));
  const decades = q.get('view') === 'decades', span = decades ? SPANS.findIndex(s => String(s[0]) === q.get('decade')) : -1;
  return { place: q.get('place') || null, cause: cause < 0 ? null : cause, min: [100, 500].includes(+q.get('min')) ? +q.get('min') : 1,
    measure: q.get('show') === 'n' ? 'n' : 'ha', year: year === null || decades ? null : year - first, week: week === null || decades ? null : week - 1, month: month === null || week !== null && !decades ? null : month - 1, span: span < 0 ? null : span,
    view: ['series', 'decades'].includes(q.get('view')) ? q.get('view') : 'calendar', by: ['p', 'm'].includes(q.get('by')) ? q.get('by') : 'c', per: q.get('per') === 'area', up: q.get('order') === 'up',
    withs: q.get('with') ? q.get('with').split(',').slice(0, 4) : [] };
}
export function writeAddress(s, first, causes, lang) {
  const q = new URLSearchParams();
  if (s.year !== null) q.set('year', s.year + first);
  if (s.week !== null) q.set('week', s.week + 1);
  if (s.month !== null) q.set('month', s.month + 1);
  if (s.place) q.set('place', s.place);
  if (s.cause !== null) q.set('cause', causes[s.cause]);
  if (s.min > 1) q.set('min', s.min);
  if (s.measure === 'n') q.set('show', 'n');
  if (s.view === 'decades') { q.set('view', 'decades'); if (s.span !== null) q.set('decade', SPANS[s.span][0]); }
  if (s.view === 'series') {
    q.set('view', 'series');
    if (s.by !== 'c') q.set('by', s.by);
    if (s.per) q.set('per', 'area');
    if (s.up) q.set('order', 'up');
    if (s.withs.length) q.set('with', s.withs.join());
  }
  if (lang) q.set('lang', lang);
  return q.toString();
}
