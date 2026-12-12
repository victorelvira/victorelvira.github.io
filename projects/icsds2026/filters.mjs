// One predicate, every view. Pure: no DOM, no storage, importable by node (scripts/filters.test.mjs).
// The items are TALKS; each talk carries the fields of its session (day, kind, room) so a filter on a
// session field is a filter on its talks.
//   kind 'chips'   pick any number of values; `many: true` when the field holds a list.
//   kind 'select'  pick one value from a drop-down.
// `param` is the facet's name in the address bar: short, unique, never q, view, sel or pin.
export const FACETS = [
  { field: 'day', kind: 'select', label: 'Day', param: 'd' },   // one day or all: drawn as a switch
  { field: 'topics', kind: 'chips', label: 'Topic', param: 't', many: true },
  { field: 'kind', kind: 'chips', label: 'Session type', param: 'k' },
  { field: 'mscClass', kind: 'chips', label: 'MSC2020 class', param: 'm', many: true },
  { field: 'slot', kind: 'chips', label: 'Time', param: 's' },
  { field: 'room', kind: 'select', label: 'Room', param: 'r' },
  { field: 'institution', kind: 'select', label: 'Institution', param: 'i' },
  { field: 'country', kind: 'select', label: 'Country', param: 'co' },
];

export const fold = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export const blank = () => ({
  q: '', onlyHearts: false, marks: new Map(), pin: null,
  f: Object.fromEntries(FACETS.map(f => [f.field, new Set()])),
});

// What an item holds for a facet, always as a list of strings; '' is the unknown, a value of its own.
export const valuesOf = (it, facet) => {
  const v = it[facet.field];
  if (facet.many) return v?.length ? v.map(String) : [''];
  return [v == null ? '' : String(v)];
};

export const DIMENSIONS = [
  ...FACETS.map(f => ({ id: f.field, test: (it, s) => { const p = s.f[f.field]; return !p.size || valuesOf(it, f).some(v => p.has(v)); } })),
  { id: 'marks', test: (it, s) => !s.onlyHearts || s.marks.get(it.id) === 'heart' },
  // The pin: one person. A talk passes if that person gives it, chairs its session or organised it.
  { id: 'pin', test: (it, s) => !s.pin || it.people.includes(s.pin) },
  // `hay` is filled by the app at load: speaker, affiliation, title, session title, chairs, organisers,
  // room and topic names, folded. Every word typed must be found (two words mean both).
  { id: 'q', test: (it, s) => !s.q || fold(s.q).split(/\s+/).filter(Boolean).every(w => it.hay.includes(w)) },
];

export function passes(item, state, skip = null) {
  return DIMENSIONS.every(d => d.id === skip || d.test(item, state));
}

// "How many would I get if I picked this?": every other filter applied, this one left out.
export function counts(items, state, facet) {
  const out = new Map();
  for (const it of items) {
    if (!passes(it, state, facet.field)) continue;
    for (const v of valuesOf(it, facet)) out.set(v, (out.get(v) || 0) + 1);
  }
  return out;
}

const NONE = '~';
export function writeFacets(state, params) {
  if (state.pin) params.set('pin', state.pin);
  for (const f of FACETS) {
    const v = state.f[f.field];
    if (v.size) params.set(f.param, [...v].map(x => x === '' ? NONE : x).join('|'));
  }
}
export function readFacets(state, params) {
  state.pin = params.get('pin') || null;
  for (const f of FACETS) {
    const picked = (params.get(f.param) || '').split('|').filter(Boolean).map(x => x === NONE ? '' : x);
    state.f[f.field] = new Set(f.kind === 'select' ? picked.slice(0, 1) : picked);
  }
}

// Two talks clash when their sessions overlap in time on the same day and they are in different
// sessions. Times are 'HH:MM', so they compare as strings.
export function clashes(talks) {
  const out = [];
  for (let i = 0; i < talks.length; i++) for (let j = i + 1; j < talks.length; j++) {
    const a = talks[i], b = talks[j];
    if (a.session !== b.session && a.date === b.date && a.start < b.end && b.start < a.end) out.push([a, b]);
  }
  return out;
}
