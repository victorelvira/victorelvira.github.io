// Three more pages of the Christmas view: the two kings against each other, the words that come and go, and a game.
// Like timeplots.js, everything arrives in `c`; only the game keeps its score here.
import { says } from './words.js?v=0.24.1';
import { t, lang } from './i18n.js?v=0.24.1';
import { tokens } from './search.mjs?v=0.24.1';

const JUAN = 'Juan Carlos I', FELIPE = 'Felipe VI';
const avg = v => v.reduce((a, b) => a + b, 0) / v.length;
const spread = v => { const m = avg(v); return v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length - 1) / v.length; };
const CLEAR = 3.5;                                 // Welch's t: with some 150 things compared, less than this is easy to get by chance

// Of every 100 sentences of each message, how many mention a thing: the average of one king and of the other.
export function versus(c) {
  const ms = c.data.messages, who = k => ms.map((m, i) => m.king === k ? i : -1).filter(i => i >= 0), [a, b] = [who(JUAN), who(FELIPE)];
  const seen = new Set(), rows = c.data.subjects.filter(s => ['subjects', 'words', 'names', 'places'].includes(s.table)).map(s => {
    const rate = ms.map(() => 0); for (const [i] of s.at) rate[i]++; rate.forEach((n, i) => { rate[i] = n / ms[i].segs.length * 100; });
    const x = a.map(i => rate[i]), y = b.map(i => rate[i]);
    return { s, x: avg(x), y: avg(y), z: (avg(y) - avg(x)) / Math.sqrt(spread(x) + spread(y) || 1), name: lang === 'es' ? s.name_es : s.name };
  }).filter(r => Math.abs(r.z) >= CLEAR && !seen.has(r.name) && seen.add(r.name));
  const top = Math.max(...rows.flatMap(r => [r.x, r.y])), at = v => 8 + Math.sqrt(v / top) * 284;
  const list = (king, some) => `<div><h3><i style="background:${c.KING[king]}"></i>${t('More with')} ${king}</h3><div class="duel">${some.map(r => `<button type="button" data-thing="${r.s.id}"><span>${c.esc(r.name)}</span><svg viewBox="0 0 300 18" aria-hidden="true"><line x1="8" x2="292" y1="9" y2="9" class="grid"/><line x1="${at(r.x)}" x2="${at(r.y)}" y1="9" y2="9" stroke="${c.KING[king]}" stroke-width="3" opacity=".4"/><circle cx="${at(r.x)}" cy="9" r="5.5" fill="${c.KING[JUAN]}"/><circle cx="${at(r.y)}" cy="9" r="5.5" fill="${c.KING[FELIPE]}"/></svg><small>${c.fmt(r.x, 1)} → ${c.fmt(r.y, 1)}</small></button>`).join('')}</div></div>`;
  return `<div class="pair">${list(JUAN, rows.filter(r => r.z < 0).sort((p, q) => p.z - q.z).slice(0, 18))}${list(FELIPE, rows.filter(r => r.z > 0).sort((p, q) => q.z - p.z).slice(0, 18))}</div>`;
}

// Words nobody said in the first years and stay, and words said again and again until one day they stop.
// left out: the family and the greetings, which change with the king, and words that say nothing on their own
const SKIP = new Set('infanta infantas princesa princesas leonor sofia letizia hijas eguberri nadal festas siendo encuentran concluir viven miras economicos quisiera permitidme cuantos cuantas'.split(' '));
const LATE = 15, MANY = 7, GONE = 13;
export function comings(c) {
  const ms = c.data.messages, n = ms.length, where = new Map(), spelling = new Map();
  ms.forEach((m, i) => { for (const w of m.paras.join(' ').match(/\p{L}+/gu)) { const k = tokens(w).join(''); if (k.length < 5 || SKIP.has(k) || !says(k)) continue; if (!where.has(k)) { where.set(k, new Map()); spelling.set(k, new Map()); } where.get(k).set(i, (where.get(k).get(i) || 0) + 1); const s = spelling.get(k), low = w.toLowerCase(); s.set(low, (s.get(low) || 0) + 1); } });
  const all = [...where].filter(([, at]) => at.size >= MANY).map(([k, at]) => ({ k, at, first: Math.min(...at.keys()), last: Math.max(...at.keys()), word: [...spelling.get(k)].sort((p, q) => q[1] - p[1])[0][0] }));
  const draw = (rows, title, say) => { const W = 560, row = 21, L = 128, H = rows.length * row + 24, u = (W - L - 8) / n, x = i => L + (i + .5) * u;
    return `<div><h3>${title}</h3><p class="say">${say}</p><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${title}">${ms.map((m, i) => m.year % 10 ? '' : `<line x1="${x(i)}" x2="${x(i)}" y1="0" y2="${H - 20}" class="grid"/><text x="${x(i)}" y="${H - 5}" class="tick mid">${m.year}</text>`).join('')}${rows.map((r, j) => { const y = j * row + 11; return `<text x="${L - 6}" y="${y + 4}" class="word end">${c.esc(r.word)}</text><line x1="${x(r.first)}" x2="${x(r.last)}" y1="${y}" y2="${y}" class="grid"/><rect x="0" y="${y - 10}" width="${L}" height="${row}" class="hit" data-word="${c.esc(r.word)}"/>${[...r.at].map(([i, k]) => `<circle cx="${x(i)}" cy="${y}" r="${Math.min(7, 2.6 + k)}" fill="${c.KING[ms[i].king]}" opacity=".85"/><rect x="${x(i) - u / 2}" y="${y - 10}" width="${u}" height="${row}" class="hit" data-year="${ms[i].year}" data-find="${c.esc(r.word)}" data-plot="coming" data-i="${i}" data-name="${c.esc(r.word)}" data-n="${k}"/>`).join('')}`; }).join('')}</svg></div>`; };
  const come = all.filter(r => r.first >= LATE && r.last >= n - 6).sort((p, q) => q.at.size / (n - q.first) - p.at.size / (n - p.first)).slice(0, 20).sort((p, q) => p.first - q.first);
  const go = all.filter(r => r.last < n - GONE).sort((p, q) => q.at.size - p.at.size).slice(0, 20).sort((p, q) => p.last - q.last);
  return `<div class="pair">${draw(go, t('They leave'), t('In the order of their last time.'))}${draw(come, t('They arrive'), t('In the order of their first time.'))}</div>`;
}

// Who said it? Sentences of middle length, without greetings nor anything that names the king.
const game = { now: null, said: null, right: 0, all: 0, used: new Set() };
const TELLS = /felipe|juan carlos|leonor|sofía|letizia|elena|cristina|mi padre|mi hijo|mi hija|mis hijos|abdica|proclamación|reinado|covid|pandemia|euro\b|siglo xxi|\b(19|20)\d\d\b/i;
function deal(c) {
  const king = Math.random() < .5 ? JUAN : FELIPE, pool = [];
  c.data.messages.forEach((m, i) => { if (m.king === king) for (const s of c.pieces(m)) { const text = m.paras[s.para].slice(s.from, s.end).trim(); if (s.topic >= 0 && s.n >= 14 && s.n <= 45 && !TELLS.test(text) && !game.used.has(`${i} ${s.k}`)) pool.push({ i, k: s.k, text }); } });
  game.now = pool[Math.floor(Math.random() * pool.length)]; game.said = null; game.used.add(`${game.now.i} ${game.now.k}`);
}
export function play(c, move) {
  if (move === 'next' || !game.now) deal(c);
  const { i, k, text } = game.now, m = c.data.messages[i];
  if (move === JUAN || move === FELIPE) if (!game.said) { game.said = move; game.all++; if (move === m.king) game.right++; }
  return `<blockquote>${c.esc(text)}</blockquote><div class="ask">${[JUAN, FELIPE].map(x => `<button type="button" class="chip king" data-play="${x}"${game.said ? ' disabled' : ''} aria-pressed="${game.said === x}"><i style="background:${c.KING[x]}"></i>${x}</button>`).join('')}</div>
    ${game.said ? `<p class="verdict"><b>${game.said === m.king ? t('Right.') : t('No.')}</b> ${m.king}, ${m.year}. <button type="button" class="link" data-year="${m.year}" data-piece="${k}">${t('Read it in its place')}</button></p><p><button type="button" class="chip" data-play="next">${t('Another one')}</button></p>` : ''}${game.all ? `<p class="aside">${game.right} / ${game.all}</p>` : ''}`;
}
