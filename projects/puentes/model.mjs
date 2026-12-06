// The model: what a reader already understands of a language, and what to learn next.
// Pure and tested (scripts/model.test.mjs). Every view uses these functions and no others.
//
// A word is { w, q, p: { es: 0.9, fr: 0.1 }, ff }:
//   q   how often it appears in the target language
//   p   probability of recognising it through each language (scripts/forms.py)
//   ff  { es: 'burro' }: the word of each language it looks like and does not mean

// How much of a language's help a reader gets at each level. ASSUMPTION: no study gives these numbers.
export const LEVELS = { none: 0, A: 0.25, B: 0.6, C: 0.9, native: 1 };

// Relative speed of learning a word met while reading: cognate 1.6, opaque 1, false friend 0.55.
// One study, 54 Polish learners of English (Silva et al. 2026).
const COGNATE = 1.6, FALSE_FRIEND = 0.55;

// Only a reader who knows that language can be misled.
const misled = (word, repertoire) => Object.keys(word.ff ?? {}).some(lang => (LEVELS[repertoire[lang]] ?? 0) > 0);

// Probability that the reader understands a word without studying it.
//   'best'  only the closest language counts: the minimum transport cost
//   'sum'   every language adds evidence. ASSUMPTION: they help independently of each other
export function understood(word, repertoire, how = 'sum') {
  if (misled(word, repertoire)) return 0;                      // the reader is drawn to the wrong meaning
  const help = Object.entries(repertoire).map(([lang, level]) => (LEVELS[level] ?? 0) * (word.p[lang] ?? 0));
  if (how === 'best') return Math.max(0, ...help);
  return 1 - help.reduce((missing, h) => missing * (1 - h), 1);
}

// Effort of learning a word, in units of "one opaque word".
export function effort(word, repertoire, how) {
  if (misled(word, repertoire)) return 1 / FALSE_FRIEND;
  return 1 / (1 + (COGNATE - 1) * understood(word, repertoire, how));
}

// The distance from a repertoire to a language: share of running words not understood, 0 to 1.
// It is optimal transport with the source side left free, so each word takes its cheapest bridge.
export function distance(words, repertoire, how, learned = new Set()) {
  let total = 0, missing = 0;
  for (const word of words) {
    total += word.q;
    if (!learned.has(word.w)) missing += word.q * (1 - understood(word, repertoire, how));
  }
  return total ? missing / total : 0;
}

// The order of study: understanding gained per unit of effort, best first. Gains are independent and
// add up, so taking them in this order is optimal for any amount of effort (up to one last word).
export function route(words, repertoire, how, learned = new Set()) {
  return words.filter(word => !learned.has(word.w))
    .map(word => {
      const gain = word.q * (1 - understood(word, repertoire, how)), cost = effort(word, repertoire, how);
      return { word, gain, cost, value: gain / cost };
    })
    .sort((a, b) => b.value - a.value || (a.word.w < b.word.w ? -1 : 1));
}
