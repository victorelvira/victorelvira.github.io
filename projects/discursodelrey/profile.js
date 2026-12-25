// The folded part of a message, for whoever wants all the figures: what is out of the ordinary in it, every measure with its place
// among the 52 and among those of its king, and the same message against another year, the five before, its king or all the rest.
// Everything is counted here from the text; `c` is the context of christmas.js, so this file keeps no state.
import { t, lang } from './i18n.js?v=0.14.1';
import { axes } from './timeplots.js?v=0.14.1';
import { tokens } from './search.mjs?v=0.14.1';
import { says } from './words.js?v=0.14.1';

export const THAN = [['before', 'the year before'], ['after', 'the year after'], ['five', 'the 5 before'], ['king', 'its king'], ['all', 'all the rest']];
const mean = v => v.reduce((a, b) => a + b, 0) / v.length;
// Which messages it is compared with. Empty when there are none: 1975 has no year before.
export function against(ms, i, than) {
  const k = { before: [i - 1], after: [i + 1], five: i >= 5 ? [i - 5, i - 4, i - 3, i - 2, i - 1] : [], king: ms.map((m, j) => m.king === ms[i].king ? j : -1), all: ms.map((_, j) => j) }[than] || [];
  return k.filter(j => ms[j] && j !== i);
}
// Place from the highest to the lowest; two equal figures share the place.
export const place = (v, i, among = v.map((_, j) => j)) => 1 + among.filter(j => v[j] > v[i] + 1e-9).length;

// [key, label, decimals or %, value of each message, what the highest is called, what the lowest is called]
let table = null;
export function measures(c) {
  if (table?.lang === lang) return table;
  const ms = c.data.messages, A = new Map(axes(c).map(a => [a[0], a])), seen = new Map(), sentences = m => c.pieces(m), per = what => m => (m.paras.join(' ').split(what).length - 1) / sentences(m).length * 100;
  for (const m of ms) for (const w of new Set(m.toks)) seen.set(w, (seen.get(w) || 0) + 1);
  const rows = [
    ['words', t('Words'), 0, m => m.words, t('The longest'), t('The shortest')],
    ['count', t('Sentences'), 0, m => sentences(m).length, t('The most sentences'), t('The fewest sentences')],
    ['sentence', t('Words per sentence'), 1, m => m.words / sentences(m).length, t('The longest sentences'), t('The shortest sentences')],
    ['most', t('Its longest sentence, in words'), 0, m => Math.max(...sentences(m).map(s => s.n)), t('The longest single sentence'), ''],
    ['short', t('Sentences of ten words or fewer'), '%', m => sentences(m).filter(s => s.n <= 10).length / sentences(m).length * 100, t('The most short sentences'), t('The fewest short sentences')],
    ['mattr', t('Variety of vocabulary'), 0, A.get('mattr')[2], t('The most varied vocabulary'), t('The most repeated vocabulary')],
    ['only', t('Words said in no other message'), 0, m => new Set(m.toks.filter(w => seen.get(w) === 1)).size, t('The most words of its own'), t('The fewest words of its own')],
    ['turns', t('Changes of topic'), 0, A.get('turns')[2], t('The most changes of topic'), t('The fewest changes of topic')],
    ['ask', t('Questions, per 100 sentences'), 1, per('¿'), t('The most questions'), ''],
    ...['p0', 'p1', 'p2', 'p4'].map(k => [k, A.get(k)[1], 1, A.get(k)[2], A.get(k)[1], '']),
    ...c.data.topics.map((_, k) => [`t${k}`, c.topicName(k), '%', A.get(`t${k}`)[2], `${t('More space than ever for')} ${c.topicName(k)}`, `${t('Less space than ever for')} ${c.topicName(k)}`, k])];
  table = rows.map(([key, label, how, value, high, low, topic]) => { const v = ms.map(value), m = mean(v), sd = Math.sqrt(mean(v.map(x => (x - m) ** 2))); return { key, label, how, v, m, sd, high, low, topic }; });
  table.lang = lang; return table;
}

// The same word in singular and plural, or in both genders, counts once, when both are said.
let roots = null;
function bags(c) {
  if (roots) return roots;
  const ms = c.data.messages, all = new Set(ms.flatMap(m => m.toks)), as = new Map();
  const one = w => { for (const s of ['es', 's']) if (w.endsWith(s) && w.length > s.length + 3 && all.has(w.slice(0, -s.length))) return w.slice(0, -s.length); return w; };
  const root = w => { const k = one(w), o = `${k.slice(0, -1)}o`; return /(ic|ari|e)a$/.test(k) && !/^politic/.test(k) && all.has(o) ? o : k; };
  for (const m of ms) for (const w of m.paras.join(' ').match(/\p{L}+/gu) || []) { const k = tokens(w).join(''); if (says(k)) { const r = root(k), n = as.get(r) || new Map(); n.set(w.toLowerCase(), (n.get(w.toLowerCase()) || 0) + 1); as.set(r, n); } }
  const name = new Map([...as].map(([k, n]) => [k, [...n].sort((a, b) => b[1] - a[1])[0][0]]));
  return roots = { name, of: ms.map(m => { const b = new Map(); for (const w of m.toks) if (says(w)) { const r = root(w); b.set(r, (b.get(r) || 0) + 1); } return b; }) };
}
// Dunning's log-likelihood: how unlikely it is that a word appears so many (or so few) times here if both sides spoke alike.
export function surprise(a, n, b, N) {
  const p = (a + b) / (n + N), part = (x, e) => x ? x * Math.log(x / e) : 0;
  return 2 * (part(a, n * p) + part(b, N * p)) * (a / n > b / N ? 1 : -1);
}
export function telling(c, i, others) {
  const { of, name } = bags(c), ms = c.data.messages, n = ms[i].words, N = others.reduce((a, j) => a + ms[j].words, 0), sum = new Map();
  for (const j of others) for (const [w, k] of of[j]) sum.set(w, (sum.get(w) || 0) + k);
  return [...new Set([...of[i].keys(), ...sum.keys()])].map(w => { const a = of[i].get(w) || 0, b = sum.get(w) || 0; return { w: name.get(w) || w, a, b: b / others.length, g: surprise(a, n, b, N), years: others.filter(j => of[j].has(w)).length }; }).sort((p, q) => q.g - p.g);
}

const nth = n => lang === 'es' ? `${n}.º` : `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;
const signed = (c, x, d) => { const r = Math.round(x * 10 ** d) / 10 ** d; return `${r > 0 ? '+' : r < 0 ? '−' : ''}${c.fmt(Math.abs(r), d)}`; };
const written = (c, x, how) => how === '%' ? `${c.fmt(x)} %` : c.fmt(x, how);

// What is out of the ordinary: among the three highest or lowest of the 52, or two deviations away from the average.
export function oddities(c, i) {
  const n = c.data.messages.length, out = [];
  for (const r of measures(c)) {
    const up = place(r.v, i), down = 1 + r.v.filter(x => x < r.v[i] - 1e-9).length, z = r.sd ? (r.v[i] - r.m) / r.sd : 0, tied = r.v.filter(x => Math.abs(x - r.v[i]) < 1e-9).length;
    if (z > 0 && r.high && (up <= 3 || z >= 2)) out.push({ r, name: r.high, at: up, z }); else if (z < 0 && r.low && tied < 4 && (down <= 3 || z <= -2)) out.push({ r, name: r.low, at: down, z });
  }
  return out.sort((a, b) => Math.abs(b.z) - Math.abs(a.z)).slice(0, 6).map(x => ({ ...x, n }));
}

export function profile(c, i, than) {
  const ms = c.data.messages, m = ms[i], n = ms.length, mine = ms.map((x, j) => x.king === m.king ? j : -1).filter(j => j >= 0), rest = ms.map((_, j) => j).filter(j => j !== i);
  if (!against(ms, i, than).length) than = THAN.map(([k]) => k).find(k => against(ms, i, k).length);
  const others = against(ms, i, than), near = new Set(others), one = others.length === 1 ? ms[others[0]].year : null;
  const word = (x, title) => `<button type="button" class="link" data-word="${c.esc(x.w)}" title="${c.esc(title)}">${c.esc(x.w)} <small>${x.a}</small></button>`;
  const whole = telling(c, i, rest), over = whole.filter(x => x.g > 10.83 && x.a >= 3).slice(0, 8), usual = whole.filter(x => x.a === 0 && x.years >= n * .6).sort((a, b) => b.years - a.years).slice(0, 6);
  const odd = oddities(c, i);
  const bars = r => { const top = Math.max(...r.v) || 1, low = r.key === 'mattr' ? Math.min(...r.v) - 1 : 0; return `<svg viewBox="0 0 ${n * 3} 26" preserveAspectRatio="none" aria-hidden="true">${r.v.map((x, j) => { const h = Math.max(.6, (x - low) / (top - low) * 25); return `<rect x="${j * 3 + .3}" y="${26 - h}" width="2.4" height="${h}" fill="${c.KING[ms[j].king]}" opacity="${j === i ? 1 : near.has(j) && others.length < 6 ? .6 : .2}"/>`; }).join('')}</svg>`; };
  const row = r => { const b = mean(others.map(j => r.v[j])), d = r.v[i] - b, how = r.how === '%' ? 0 : r.how, same = r.v.filter(x => Math.abs(x - r.v[i]) < 1e-9).length - 1;
    return `<div class="fact"><p>${r.topic != null ? `<i style="background:${c.topicColor(r.topic)}"></i>` : ''}${c.esc(r.label)} <b>${written(c, r.v[i], r.how)}</b></p>${bars(r)}
      <p class="small"><span>${signed(c, d, how)}${r.how === '%' ? ` ${t('points')}` : ''} <em>(${written(c, b, r.how)})</em></span><span>${same > 3 ? `${t('the same as another')} ${same}` : `${nth(place(r.v, i))} ${t('of')} ${n} · ${nth(place(r.v, i, mine))} ${t('of')} ${mine.length}`}</span></p></div>`; };
  const all = measures(c), side = telling(c, i, others), floor = one ? 2 : 3;
  const more = side.filter(x => x.g > 2 && x.a >= floor).slice(0, 9), less = side.filter(x => x.g < -2 && (one ? x.b >= 2 : x.years >= Math.min(3, others.length))).reverse().slice(0, 9);
  const label = one ? `${one}` : t(THAN.find(([k]) => k === than)[1]), figure = x => one ? c.fmt(x.b) : c.fmt(x.b, 1), versus = x => `${m.year}: ${x.a}. ${label}: ${figure(x)}${one ? '' : ` ${t('per message')}`}`;
  const list = (name, xs) => `<p class="where">${name} ${xs.length ? xs.map(x => `<button type="button" class="link" data-word="${c.esc(x.w)}" title="${c.esc(versus(x))}">${c.esc(x.w)} <small>${x.a} / ${figure(x)}</small></button>`).join(' ') : t('nothing stands out')}</p>`;
  return `<h4>${t('Out of the ordinary')}</h4>
    ${odd.length ? `<ul class="odd">${odd.map(x => `<li>${c.esc(x.name)}: <b>${written(c, x.r.v[i], x.r.how)}</b> <small>${x.at === 1 ? t('the first') : nth(x.at)} ${t('of')} ${n} · ${t('average')} ${written(c, x.r.m, x.r.how)} · ${signed(c, x.z, 1)} σ</small></li>`).join('')}</ul>` : `<p class="where">${t('Nothing: in every measure it is close to the average.')}</p>`}
    ${over.length ? `<p class="where">${t('Said far more than in the other messages:')} ${over.map(x => word(x, `${x.a} ${t('here')}, ${c.fmt(x.b, 1)} ${t('per message in the rest')}`)).join(' ')}</p>` : ''}
    ${usual.length ? `<p class="where">${t('Usual, and missing here:')} ${usual.map(x => `<button type="button" class="link" data-word="${c.esc(x.w)}" title="${x.years} ${t('of the other')} ${n - 1}">${c.esc(x.w)}</button>`).join(' ')}</p>` : ''}
    <h4>${t('Compared with')}</h4>
    <p class="thans" role="group" aria-label="${t('Compared with')}">${THAN.map(([k, name]) => { const o = against(ms, i, k); return `<button type="button" data-than="${k}" aria-pressed="${k === than}"${o.length ? '' : ' disabled'}>${k === 'before' || k === 'after' ? o.length ? ms[o[0]].year : t(name) : k === 'king' ? m.king : t(name)}</button>`; }).join('')}</p>
    ${list(t('Says more:'), more)}${list(t('Says less:'), less)}
    <h4>${t('The language')}</h4><div class="facts">${all.filter(r => r.topic == null).map(row).join('')}</div>
    <h4>${t('The space of each topic')}</h4><div class="facts">${all.filter(r => r.topic != null).map(row).join('')}</div>
    <p class="key">${t('In each figure: the 52 messages in order, this one in full colour; the variety of vocabulary starts at its lowest figure. Below, on the left, the difference and in brackets the figure it is compared with; on the right, its place from highest to lowest, among all and among those of its king. σ is the usual distance to the average. In the words, the times here / there. A word stands out when chance would hardly explain it (log-likelihood above 10.8), and even so it is a hint: with so many words some will stand out by luck.')}</p>`;
}
