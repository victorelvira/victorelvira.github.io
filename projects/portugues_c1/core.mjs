// The rules of the course, with no page in them: comparing answers, counting words, when to review.
// Pure and tested (scripts/core.test.mjs).

const DAY = 86400000;
export const WAIT = [0, 1, 3, 7, 21];          // days until the next review, by box

/** One spelling for what does not matter: case, spaces, closing punctuation, kinds of hyphen and quote. */
export const tidy = s => String(s).normalize('NFC').toLowerCase()
  .replace(/[‐‑–−]/g, '-').replace(/[«»“”"]/g, '').replace(/[’‘]/g, "'")
  .replace(/\s*-\s*/g, '-').replace(/\s*,\s*/g, ', ').replace(/\s+/g, ' ')
  .replace(/^[\s….]+|[\s.!?…]+$/g, '').trim();
const bare = s => tidy(s).normalize('NFD').replace(/\p{M}/gu, '');
const loose = s => bare(s).replace(/[,-]/g, ' ').replace(/\s+/g, ' ');

/** 'right', 'accents' (only an accent or cedilla is off), 'marks' (only a hyphen or comma) or 'wrong'. */
export function judge(given, accepted) {
  if (!tidy(given)) return 'empty';
  if (accepted.some(a => tidy(a) === tidy(given))) return 'right';
  if (accepted.some(a => bare(a) === bare(given))) return 'accents';
  if (accepted.some(a => loose(a) === loose(given))) return 'marks';
  return 'wrong';
}

/** A right answer moves one box up, a wrong one goes back to the first and is due at once. */
export function grade(old, ok, now = Date.now()) {
  const box = ok ? Math.min((old?.b ?? 0) + 1, WAIT.length - 1) : 0;
  return { b: box, d: now + WAIT[box] * DAY };
}
export const due = (marks, now = Date.now()) =>
  Object.keys(marks).filter(id => marks[id].d <= now).sort((a, b) => marks[a].b - marks[b].b || marks[a].d - marks[b].d);

/** 0 to 4 painted layers: one as soon as something is right, four only when everything is. */
export function layers(right, total) {
  if (!right || !total) return 0;
  return right >= total ? 4 : Math.max(1, Math.min(3, Math.floor(4 * right / total)));
}

export const words = text => (String(text).match(/\S+/g) || []).filter(w => /[\p{L}\p{N}]/u.test(w)).length;

export function shuffle(list, random = Math.random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}
