// How a text becomes words, and where a phrase is in it. Pure. The same rule as scripts/words.py:
// change both, scripts/search.test.mjs compares them.

// Lower case, no accents, but the ñ stays: "año" is not "ano".
export const foldWord = s => String(s ?? '').normalize('NFC').toLowerCase().replace(/l·l/g, 'll').replace(/ñ/g, '\0')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').replace(/\0/g, 'ñ');

export const tokens = text => foldWord(text).match(/\p{L}+/gu) || [];

// Every place of a word or a phrase in a list of words, as [start, length]. "democra*" takes any ending.
export function spots(toks, query) {
  const parts = foldWord(query).match(/\p{L}+\*?/gu) || [];
  if (!parts.length) return [];
  const same = (tok, part) => part.endsWith('*') ? tok.startsWith(part.slice(0, -1)) : tok === part;
  const out = [];
  for (let i = 0; i + parts.length <= toks.length; i++) if (parts.every((p, k) => same(toks[i + k], p))) out.push([i, parts.length]);
  return out;
}
