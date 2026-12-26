// Search in the text of every speech. The index is cut by the first two letters of the word, so a search asks for one small file.
import { foldWord } from './search.mjs?v=0.25.0';

export const shard = word => { const key = word.slice(0, 2).replace(/ñ/g, '1'); return /^[a-z1]{2}$/.test(key) ? key : 'other'; };
// A word in capitals stays in capitals: ETA is not the Basque "eta", which means "and". The index has an entry for each.
export const acronym = w => /^[A-ZÑ]{2,}$/.test(w);
export const parts = query => (String(query).normalize('NFC').match(/[\p{L}·]+\*?/gu) || []).map(w => acronym(w) ? w : foldWord(w)).filter(w => /\p{L}/u.test(w));

// The speeches with every word, and how many times they are said. "constituci*" takes any ending. `load(name)` gives a file of the index.
// A word the index leaves out (el, de, muy) is ignored; a query with nothing else gives null: no search in the texts.
export async function find(query, load, stop = new Set()) {
  const wanted = parts(query).filter(w => !stop.has(w) && w.replace('*', '').length > 1);
  if (!wanted.length) return null;
  let out = null;
  for (const w of wanted) {
    const stem = w.replace('*', ''), file = await load(shard(foldWord(stem))) || {}, hits = new Map();
    for (const list of w.endsWith('*') ? Object.keys(file).filter(k => k.startsWith(stem)).map(k => file[k]) : [file[w] || []])
      for (let i = 0; i < list.length; i += 2) hits.set(String(list[i]), (hits.get(String(list[i])) || 0) + list[i + 1]);
    out = out ? new Map([...out].filter(([id]) => hits.has(id)).map(([id, n]) => [id, n + hits.get(id)])) : hits;
  }
  return out;
}
