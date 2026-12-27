// One predicate, every view. This module is pure: no DOM, no storage, importable by node, and
// scripts/filters.test.mjs runs it. Every view, every count and the address bar read it.
//
// CHANGE ME (3 of 5): the filters of YOUR data, one row each. Adding a row is all it takes: the
// control, its counts, its place in the address bar and its bars in the Numbers view follow.
//   kind 'chips'    pick any number of values. Add `many: true` when the field holds a list.
//   kind 'select'   pick one value from a drop-down: for a field with too many values for chips.
//   kind 'range'    a number between two bounds, with "known only" for the gaps.
// `param` is the facet's name in the address bar: short, unique, and never q, w, view or lang.
// The facet on `group` is the main one: it gives the colours and stays in sight.
// `block` is the heading it sits under in "More filters".
export const FACETS = [
  { field: 'group', kind: 'chips', label: 'Prize', param: 'g' },
  { field: 'year', kind: 'range', label: 'Year', param: 'y', block: 'prize' },
  { field: 'team', kind: 'chips', many: true, label: 'How it was shared', param: 't', block: 'prize' },
  { field: 'work_country', kind: 'select', many: true, label: 'Country at the prize', param: 'cw', block: 'prize' },
  { field: 'work', kind: 'select', many: true, label: 'Workplace at the prize', param: 'cp', block: 'prize' },
  { field: 'moved', kind: 'chips', label: 'Where they won', param: 'm', block: 'prize' },
  { field: 'gender', kind: 'chips', label: 'Gender', param: 's', block: 'person' },
  { field: 'life', kind: 'chips', label: 'Alive today', param: 'l', block: 'person' },
  { field: 'age', kind: 'range', label: 'Age at the prize', param: 'e', block: 'person' },
  { field: 'ties', kind: 'chips', many: true, label: 'Ties with other laureates', param: 'k', block: 'person' },
  { field: 'continent', kind: 'chips', label: 'Continent of birth', param: 'cc', block: 'origin' },
  { field: 'birth_country', kind: 'select', label: 'Country of birth', param: 'c', block: 'origin' },
  { field: 'studied', kind: 'select', many: true, label: 'Studied at', param: 'u', block: 'origin' },
  { field: 'field', kind: 'select', many: true, label: 'Field of work', param: 'f', block: 'origin' },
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
  if (facet.field === 'group' && it.prizes) return [...new Set(it.prizes.map(p => p.g))];
  const v = it[facet.field];
  if (facet.many) return v?.length ? v.map(String) : [''];
  return [v == null ? '' : String(v)];
};

// Prize and year are asked together, prize by prize: Marie Curie is in Physics 1903 and in Chemistry
// 1911, never in Chemistry 1903. `skip` leaves one of the two out, to count it.
export const prizesOf = (it, s, skip = null) => (it.prizes || []).filter(p => {
  const picked = s.f.group, r = s.f.year;
  return (skip === 'group' || !picked.size || picked.has(p.g))
    && (skip === 'year' || ((r.min == null || p.y >= r.min) && (r.max == null || p.y <= r.max)));
});

function testOf(facet) {
  if (facet.field === 'group' || facet.field === 'year') {
    const plain = plainTest(facet);
    return (it, s, skip) => it.prizes ? prizesOf(it, s, skip).length > 0 : plain(it, s);
  }
  return plainTest(facet);
}
function plainTest(facet) {
  // An item with no number passes a range unless the reader asks for known values only, and the
  // page says how many passed that way.
  if (facet.kind === 'range') return (it, s) => {
    const v = it[facet.field], r = s.f[facet.field];
    return v == null ? !r.known : (r.min == null || v >= r.min) && (r.max == null || v <= r.max);
  };
  return (it, s) => { const picked = s.f[facet.field]; return !picked.size || valuesOf(it, facet).some(v => picked.has(v)); };
}

const SEARCHED = new Set(['name', 'place', 'why', 'city', 'country', ...FACETS.filter(f => f.kind !== 'range').map(f => f.field)]);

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
      if (!s.q) return true;
      // every language twin of a text field is searched: "cuarzo" finds quartz in English too
      // `words` is filled by the app: the names of the things this item points to (its composer)
      const hay = fold(Object.keys(it).filter(k => SEARCHED.has(k.replace(/_[a-z]{2}$/, ''))).map(k => [].concat(it[k]).join(' ')).concat(it.year ?? '', it.words ?? '').join(' '));
      return fold(s.q).split(/\s+/).every(word => hay.includes(word));   // two words mean both
    } },
];

export function passes(item, state, view = '', skip = null) {
  return DIMENSIONS.every(d => d.id === skip || (d.only && !d.only.includes(view)) || d.test(item, state, skip));
}

// Counts answer "how many would I get if I picked this?", so a facet is counted with every other
// filter applied and its own left out. Returns value -> count; '' is the unknown.
export function counts(items, state, facet, view = '') {
  const out = new Map();
  for (const it of items) {
    if (!passes(it, state, view, facet.field)) continue;
    const paired = it.prizes && (facet.field === 'group' || facet.field === 'year');
    const values = paired ? [...new Set(prizesOf(it, state, facet.field).map(p => String(facet.field === 'group' ? p.g : p.y)))] : valuesOf(it, facet);
    for (const v of values) out.set(v, (out.get(v) || 0) + 1);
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
