// One predicate, every view. This module is pure: no DOM, no storage, importable by node, and
// scripts/filters.test.mjs runs it. Every view, every count and the address bar read it.
//
// The filters, one row each. Adding a row is all it takes: the
// control, its counts, its place in the address bar and its bars in the Numbers view follow.
//   kind 'chips'    pick any number of values. Add `many: true` when the field holds a list.
//   kind 'select'   pick one value from a drop-down: for a field with too many values for chips.
//   kind 'range'    a number between two bounds, with "known only" for the gaps.
// `param` is the facet's name in the address bar: short, unique, and never q, w, view or lang.
// The facet on `group` is the main one: it gives the colours and stays in sight.
export const FACETS = [
  { field: 'group', kind: 'chips', label: 'Speaker', param: 'g' },
  { field: 'year', kind: 'range', label: 'Year', param: 'y' },
  { field: 'kinds', kind: 'chips', many: true, label: 'Subject', param: 'k' },
  { field: 'role', kind: 'chips', label: 'Role', param: 'r' },
  { field: 'town', kind: 'select', label: 'Town', param: 't' },
  // to come back when the texts of all the speeches are downloaded:
  // { field: 'lang', kind: 'chips', label: 'Language of the speech', param: 'l' },
  // { field: 'words', kind: 'range', label: 'Words', param: 'n' },
];

export const fold = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// The filter state with nothing picked. The app adds its own fields (view, selection, sort).
// `marks` is the reader's own hearts and crosses, id -> 'heart' | 'cross' (marks.js).
export const blank = () => ({
  q: '', onlyHearts: false, hideCrosses: true, marks: new Map(), pin: null,
  f: Object.fromEntries(FACETS.map(f => [f.field, f.kind === 'range' ? { min: null, max: null, known: false } : new Set()])),
});

// What an item holds for a facet, always as a list of strings. Unknown is a value of its own, '',
// never a silent fold into the majority: it gets its own chip, its own bar and its own count.
export const valuesOf = (it, facet) => {
  const v = it[facet.field];
  if (facet.many) return v?.length ? v.map(String) : [''];
  return [v == null ? '' : String(v)];
};

function testOf(facet) {
  // An item with no number passes a range unless the reader asks for known values only, and the
  // page says how many passed that way.
  if (facet.kind === 'range') return (it, s) => {
    const v = it[facet.field], r = s.f[facet.field];
    return v == null ? !r.known : (r.min == null || v >= r.min) && (r.max == null || v <= r.max);
  };
  return (it, s) => { const picked = s.f[facet.field]; return !picked.size || valuesOf(it, facet).some(v => picked.has(v)); };
}

const SEARCHED = new Set(['name', 'place', ...FACETS.filter(f => f.kind !== 'range').map(f => f.field)]);

// Each dimension: an id and a test over (item, state). `only` restricts it to some views; leave it
// out and it applies everywhere, which is what a filter should nearly always do.
export const DIMENSIONS = [
  ...FACETS.map(f => ({ id: f.field, test: testOf(f) })),
  { id: 'marks', test: (it, s) => {
      const mark = s.marks.get(it.id);
      return !(s.hideCrosses && mark === 'cross') && !(s.onlyHearts && mark !== 'heart');
    } },
  // The pin: one thing every shown item must point to, { role, id }. "Everything by this
  // composer", "everything inside this war". `it.reach` holds, per role, the ids an item points
  // to with the levels above included; the app fills it at load for the hierarchy.
  { id: 'pin', test: (it, s) => !s.pin || (it.reach?.[s.pin.role] || [].concat(it[s.pin.role] ?? [])).includes(s.pin.id) },
  { id: 'q', test: (it, s) => {
      if (!s.q || s.hits?.has(it.id)) return true;
      if (s.hits && it.read) return false;                 // its text was searched, and it is not there: a piece of a word in the title does not count
               // hits: the speeches that say it, from the index of the texts
      // every language twin of a text field is searched: "cuarzo" finds quartz in English too
      // `words` is filled by the app: the names of the things this item points to (its composer)
      const hay = fold(Object.keys(it).filter(k => SEARCHED.has(k.replace(/_[a-z]{2}$/, ''))).map(k => [].concat(it[k]).join(' ')).concat(it.year ?? '', it.words ?? '').join(' '));
      return fold(s.q).split(/\s+/).every(word => hay.includes(word));   // two words mean both
    } },
];

export function passes(item, state, view = '', skip = null) {
  return DIMENSIONS.every(d => d.id === skip || (d.only && !d.only.includes(view)) || d.test(item, state));
}

// Counts answer "how many would I get if I picked this?", so a facet is counted with every other
// filter applied and its own left out. Returns value -> count; '' is the unknown.
export function counts(items, state, facet, view = '') {
  const out = new Map();
  for (const it of items) {
    if (!passes(it, state, view, facet.field)) continue;
    for (const v of valuesOf(it, facet)) out.set(v, (out.get(v) || 0) + 1);
  }
  return out;
}

// The address bar. Chips: g=a|b, with ~ for the unknown. A range: y=1800..1900, with a trailing !
// for "known only". Marks are the reader's own and never travel in a link.
const NONE = '~';
export function writeFacets(state, params) {
  if (state.pin) params.set('pin', `${state.pin.role}:${state.pin.id}`);
  for (const f of FACETS) {
    const v = state.f[f.field];
    if (f.kind === 'range') { if (v.min != null || v.max != null || v.known) params.set(f.param, `${v.min ?? ''}..${v.max ?? ''}${v.known ? '!' : ''}`); }
    else if (v.size) params.set(f.param, [...v].map(x => x === '' ? NONE : x).join('|'));
  }
}
export function readFacets(state, params) {
  const [role, id] = (params.get('pin') || '').split(':');
  state.pin = role && id ? { role, id } : null;
  for (const f of FACETS) {
    const raw = params.get(f.param) || '';
    if (f.kind === 'range') {
      const m = raw.match(/^(-?\d+(?:\.\d+)?)?\.\.(-?\d+(?:\.\d+)?)?(!?)$/) || [];
      state.f[f.field] = { min: m[1] == null ? null : Number(m[1]), max: m[2] == null ? null : Number(m[2]), known: m[3] === '!' };
    } else {
      const picked = raw.split('|').filter(Boolean).map(x => x === NONE ? '' : x);
      state.f[f.field] = new Set(f.kind === 'select' ? picked.slice(0, 1) : picked);
    }
  }
}

// Bins for the bars of a range facet in the Numbers view: a round step, at most `most` bars.
export function bins(values, most = 20) {
  if (!values.length) return [];
  const min = Math.min(...values), max = Math.max(...values);
  const whole = values.every(Number.isInteger);
  const steps = [];
  for (let power = whole ? 0 : -3; power < 9; power++) for (const unit of [1, 2, 5]) steps.push(unit * 10 ** power);
  const step = steps.find(s => (max - min) / s <= most) ?? steps.at(-1);
  const digits = Math.max(0, -Math.floor(Math.log10(step)));
  const round = x => Number(x.toFixed(digits));
  const out = [];
  for (let lo = round(Math.floor(min / step) * step); lo <= max; lo = round(lo + step)) {
    const hi = whole ? lo + step - 1 : round(lo + step);
    // a whole-number bin holds lo..hi; a fractional one holds lo up to, not including, hi
    out.push({ lo, hi, n: values.filter(v => v >= lo && (whole ? v <= hi : v < hi)).length });
  }
  return out;
}
