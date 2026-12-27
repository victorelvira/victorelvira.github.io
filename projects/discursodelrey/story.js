// The four big pictures: the city of Christmas Eves, what happened against what was said, two messages face to face, and the map.
// Everything arrives in `c`, as in timeplots.js. A sentence on the screen carries data-year and data-piece: a click reads it in its place.
import { t, lang } from './i18n.js?v=0.27.0';
import { tokens, spots } from './search.mjs?v=0.27.0';
import { says } from './words.js?v=0.27.0';
import { findings } from './findings.js?v=0.27.0';
import { shade } from './flow.js?v=0.27.0';

const JUAN = 'Juan Carlos I';
const DEEP = { 'Juan Carlos I': 'var(--jc-deep)', 'Felipe VI': 'var(--fvi-deep)' };   // and stronger, for the sentence that was chosen
const LIT = { 'Juan Carlos I': 'var(--jc)', 'Felipe VI': 'var(--fvi)' };              // the colours of the kings, lighter for the night
const say = (m, s) => m.paras[s.para].slice(s.from, s.end).trim();
const toksOf = (c, m) => m.said ||= c.pieces(m).map(s => tokens(say(m, s)));
const short = (text, n = 260) => text.length > n ? text.slice(0, text.lastIndexOf(' ', n)) + '…' : text;
const small = () => innerWidth <= 760;

// --- the city: a building per message, a window per sentence -------------------------
// A scene lights the windows that say something: `word` as in the search box, or `about`, a row of our tables.
const SCENES = [
  { id: 'all', title: 'The 52 Christmas speeches, sentence by sentence', text: 'Each column is a speech and each bar, a sentence. Pick a subject below or search for a word to see where it is said.' },
];
const FOUND = ['god', 'patria', 'law', 'eta', 'father', 'catalonia', 'self', 'money', 'housing', 'peace', 'democracy'];      // the findings, in findings.js
export const isScene = id => FOUND.includes(id) || SCENES.some(s => s.id === id);
let told = null;
const finds = c => told?.lang === lang ? told.list : (told = { lang, list: findings(c) }).list;
// Two switches, as in the animation: `size`, whether a bar is a sentence or as long as its words, and `tint`, whether the colour is the king's or the topic's.
export const switches = c => [['size', 'Size', [['same', 'By sentences'], ['words', 'By words']]], ['tint', 'Colour', [['king', 'By king'], ['topic', 'By topic']]]].map(([key, name, list]) => `<b>${t(name)}</b><span class="way" role="group" aria-label="${t(name)}">${list.map(([v, label]) => `<button type="button" data-look="${key}" data-to="${v}" aria-pressed="${c.state[key] === v}">${t(label)}</button>`).join('')}</span>`).join('');
// Each sentence has the shade it has in the animation: its king's colour, dark at the start of the speech and pale at its end.
const tones = (c, m, n) => { if (c.state.tint === 'topic') return c.pieces(m).map(s => c.topicColor(s.topic)); const base = c.KING[m.king].match(/\w\w/g).map(x => parseInt(x, 16)); return Array.from({ length: n }, (_, k) => `rgb(${shade(base, k / Math.max(1, n - 1)).map(Math.round)})`); };
// Where each sentence starts and how long it is, in sentences or in words, and how much the longest speech has.
const sizes = c => { const by = c.state.size === 'words', all = c.data.messages.map(m => { let at = 0; return c.pieces(m).map(s => { const n = by ? s.n : 1, from = at; at += n; return [from, n]; }); }), ends = all.map(l => l.at(-1)[0] + l.at(-1)[1]); return { by, all, ends, most: Math.max(...ends) }; };
const reigns = c => Object.keys(c.KING).map(king => { const at = c.data.messages.flatMap((m, i) => m.king === king ? [i] : []), y = i => c.data.messages[i].year; return { king, a: at[0], b: at.at(-1) + 1, n: at.length, years: `${y(at[0])}-${y(at.at(-1))}`, color: c.KING[king] }; });
const bar = (m, i, s, k, tone, x, y, w, h, thin) => `<rect x="${x.toFixed(1)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" class="win" style="--s:${tone}${thin ? `;--w:${Math.min(.9, Math.min(w, h) * .22).toFixed(2)}` : ''}" data-plot="win" data-year="${m.year}" data-i="${i}" data-piece="${k}" data-t="${s.topic}"/>`;
const group = (m, wait, bars) => `<g data-g="${m.year}" style="--k:${LIT[m.king]};--deep:${DEEP[m.king]};--d:${wait}ms">${bars}</g>`;
// On a phone, a row per message from the first year down, all from the same edge on the left, so their lengths can be compared. In the margin, whose they are.
// The order in which a speech is read, as the animation draws it: up beside the axis or, on a phone, to the right over the first row, where it is seen without scrolling.
const order = (x, y, up) => { const text = t('reading order'), from = text.length * 6.7 + 8, to = from + 40; return `<g transform="translate(${x} ${y})${up ? ' rotate(-90)' : ''}" class="order"><text y="4" textLength="${from - 8}">${text}</text><path d="M${from} 0H${to}M${to - 5} -4L${to} 0L${to - 5} 4"/></g>`; };
function rows(c, wide) {
  const ms = c.data.messages, W = wide > 430 ? Math.round(wide) : 380, L = 59, step = 7.6, { by, all: at, most } = sizes(c), u = (W - L) / most;
  return `<svg viewBox="0 -20 ${W} ${(ms.length * step + 24).toFixed(1)}" role="img" aria-label="${t('A row per speech, a bar per sentence')}">${reigns(c).map(r => { const y = 2 + r.a * step, end = 1 + r.b * step - 1.2; return `<path d="M${L - 5} ${y}V${end}" stroke="${r.color}" stroke-width="3"/><text transform="translate(10 ${(y + end) / 2}) rotate(-90)" class="mid reign" style="fill:${r.color}">${r.king}${(end - y) > 150 ? ` · ${r.years}` : ''}</text>`; }).join('')}${ms.map((m, i) => {
    const all = c.pieces(m), y = i * step + 2, tone = tones(c, m, all.length);
    return `${m.year % 5 === 0 || !i ? `<text x="${L - 10}" y="${(y + 6.5).toFixed(1)}" class="end">${m.year}</text>` : ''}${group(m, i * 10, all.map((s, k) => bar(m, i, s, k, tone[k], L + at[i][k][0] * u, y, at[i][k][1] * u, step - 1.2, by)).join(''))}`;
  }).join('')}${order(L, -10, false)}</svg>`;
}
// On a wide screen, a column per message, one sentence on top of another: the first on the ground, the last at the top, as at the end of the animation, with the same axis
// and the same line under the years of each king. The gap between sentences is the outline of each one, so there is no dead space between them to miss with the pointer.
// It takes the room there is, `wide` by `high` pixels, so each bar is as tall as it can be and the letters keep their size.
export function city(c, wide, high) {
  if (small()) return rows(c, wide);
  const ms = c.data.messages, W = Math.round(wide), H = Math.round(high), L = 58, step = (W - L) / ms.length, body = step - 1, { by, all: at, ends, most } = sizes(c), tall = H - 54, h = (tall - 14) / most;
  // Snow on the roofs and on the ground, and a star over the latest message. The snow is always of the same height: it says nothing.
  const hump = (body + 3) / 4, roof = (x, y) => `<path d="M${x - 1.5} ${y}q0 -5 5 -5h${body - 7}q5 0 5 5v1.5${`q${-hump / 2} 2.5 ${-hump} 0`.repeat(4)}z" class="snow"/>`;
  const last = ms.length - 1, sx = L + last * step + step / 2, sy = tall - ends[last] * h - 22, star = [...Array(10)].map((_, k) => { const r = k % 2 ? 4.6 : 11, a = Math.PI * (k / 5 - .5); return `${(sx + r * Math.cos(a)).toFixed(1)} ${(sy + r * Math.sin(a)).toFixed(1)}`; }).join('L');
  const drift = (W - L) / 12, ground = `<path d="M${L} ${tall + 5}V${tall}${[...Array(12)].map((_, k) => `Q${L + (k + .5) * drift} ${tall - 7 - (k % 3)} ${L + (k + 1) * drift} ${tall}`).join('')}V${tall + 5}Z" class="snow"/>`;
  const tick = [20, 50, 100, 200, 500, 1000].find(n => most / n <= 5) || 1000, axis = Array.from({ length: Math.floor(most / tick) }, (_, k) => (k + 1) * tick).map(n => `<path d="M${L} ${(tall - n * h).toFixed(1)}H${W}" class="rule"/><text x="${L - 8}" y="${(tall - n * h + 4).toFixed(1)}" class="end">${c.fmt(n)}</text>`).join('') + `<text x="${L - 8}" y="${tall}" class="end">${t(by ? 'words' : 'sentences')}</text>`;
  const feet = reigns(c).map(r => { const a = L + r.a * step + 1, b = L + r.b * step - 2, room = b - a, says = [`${r.king} · ${r.years} · ${r.n} ${t('speeches')}`, `${r.king} · ${r.years}`, r.king].find(x => x.length * 7.4 < room) || r.king;
    return `<path d="M${a.toFixed(1)} ${tall + 28}H${b.toFixed(1)}" stroke="${r.color}" stroke-width="3"/><text x="${((a + b) / 2).toFixed(1)}" y="${tall + 47}" class="mid reign" style="fill:${r.color}">${says}</text>`; }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${t('A column per speech, a bar per sentence')}">${axis}<path d="M${star}Z" class="star" data-year="${ms[last].year}"><title>${t('The latest speech')}: ${ms[last].year}</title></path>${ms.map((m, i) => {
    const all = c.pieces(m), x = L + i * step, tone = tones(c, m, all.length);
    return group(m, i * 14, all.map((s, k) => bar(m, i, s, k, tone[k], x, tall - (at[i][k][0] + at[i][k][1]) * h, body, at[i][k][1] * h, by)).join('')) + roof(x, tall - ends[i] * h)
      + ((m.year % 5 === 0 && i < ms.length - 1) || !i ? `<text x="${(x + body / 2).toFixed(1)}" y="${tall + 18}" class="mid">${m.year}</text>` : '');
  }).join('')}${ground}${feet}${order(7, tall - 18, true)}</svg>`;
}
// What the reader types on the front page also finds the words that begin like it: "democra" lights democracia and democrático.
// Up to three letters, only the whole word (paz, rey, ETA are not pazo, reyerta, etapa); in quotation marks, only the whole words.
const loose = q => /^["“«]/.test(q) ? q.replace(/["“”«»]/g, '') : /[\p{L}]{4,}$/u.test(q) ? `${q}*` : q;
function forms(c, w) {
  const n = new Map();
  for (const m of c.data.messages) { for (const [i, size] of spots(m.toks, w)) { const f = m.toks.slice(i, i + size).join(' '); n.set(f, (n.get(f) || 0) + 1); } }
  // the list of words has no accents: the spelling comes from the texts
  const spelled = c.data.spelled ||= new Map(c.data.messages.flatMap(m => (m.paras.join(' ').match(/\p{L}+/gu) || []).map(w => [tokens(w).join(''), w.toLowerCase()])));
  return [...n].sort((a, b) => b[1] - a[1]).map(([f]) => f.split(' ').map(w => spelled.get(w) || w).join(' '));
}
export function light(c, box, { scene, word }) {
  const ms = c.data.messages, list = finds(c), at = list.findIndex(x => x.id === scene), f = list[at], s = f || (scene === 'word' ? { word: loose(word), title: word.replace(/["“”«»]/g, '') } : SCENES.find(x => x.id === scene) || SCENES[0]), on = new Set();
  const says = s.about || s.id === 'all' ? null : s.topic != null ? (_, p) => p.topic === s.topic : s.test ? ts => ts.some(x => s.test.test(x)) : ts => (s.words || [s.word]).some(w => spots(ts, w).length);
  if (s.about) for (const [i, k] of c.data.subjects.find(x => x.id === s.about).at) on.add(`${i} ${k}`);
  else if (says) ms.forEach((m, i) => { if (!s.king || m.king === s.king) toksOf(c, m).forEach((ts, k) => { if (says(ts, c.pieces(m)[k])) on.add(`${i} ${k}`); }); });
  const all = s.id === 'all';
  for (const w of box.querySelectorAll('.win')) w.classList.toggle('on', all || on.has(`${w.dataset.i} ${w.dataset.piece}`));
  box.classList.toggle('few', !all && on.size < 160); box.classList.toggle('shaded', all || c.state.tint === 'topic');      // the shades say the order; when something is searched, the colour only says where it is
  const years = [...new Set([...on].map(x => Number(x.split(' ')[0])))].sort((a, b) => a - b), n = k => [...on].filter(x => ms[x.split(' ')[0]].king === k).length;
  const count = !on.size ? t('Never said in a Christmas speech.')
    : `${on.size} ${t(on.size === 1 ? 'sentence' : 'sentences')} ${t('in')} ${years.length} ${t(years.length === 1 ? 'speech' : 'speeches')}: ${n(JUAN)} ${t('of')} Juan Carlos I, ${n('Felipe VI')} ${t('of')} Felipe VI. ${t('The last time, in')} ${ms[years.at(-1)].year}.`;
  const found = scene === 'word' && s.word.endsWith('*') ? forms(c, s.word) : [], also = found.length > 1 ? ` ${t('It includes:')} ${found.slice(0, 6).map(c.esc).join(', ')}${found.length > 6 ? '…' : '.'}` : '';
  const next = k => list[(k + list.length) % list.length].id;
  // Two ways to look: on one's own, or led through the findings. The switch says which, and one click goes to the other.
  box.dataset.way = f ? 'findings' : 'explore';
  box.querySelector('.steps').innerHTML = `<span class="way" role="group" aria-label="${t('How to look')}"><button type="button" data-scene="all" aria-pressed="${!f}">${t('Explore')}</button><button type="button" data-scene="${f ? f.id : list[0].id}" aria-pressed="${!!f}">${t('{n} findings').replace('{n}', list.length)}</button></span>`
    + (f ? `<button type="button" data-scene="${next(at - 1)}" aria-label="${t('Previous finding')}">‹</button><span class="at">${at + 1} / ${list.length}</span><button type="button" data-scene="${next(at + 1)}" aria-label="${t('Next finding')}">›</button>`
      : `<button type="button" class="tour latest" data-year="${ms.at(-1).year}">★ ${t('Read {year}').replace('{year}', ms.at(-1).year)}</button>`);
  box.querySelector('.caption').innerHTML = `<h2>${f ? c.esc(f.title) : s.id ? t(s.title) : `“${c.esc(s.title)}”`}${all ? '' : ` <button type="button" class="unlit" data-scene="all" aria-label="${t('Remove this filter')}" title="${t('Remove this filter')}">✕</button>`}</h2><p>${f ? `${c.esc(f.text)} <button type="button" class="link" ${f.go}>${t('See it')}</button>` : all ? (small() ? t('Each row is a speech and each bar, a sentence.') : t(s.text)) : count + also}</p>`;
  for (const b of box.querySelectorAll('.ask [data-scene]')) { const on = b.dataset.scene === scene; b.setAttribute('aria-pressed', String(on)); if (on && small()) b.parentNode.scrollTo({ left: all ? 0 : b.offsetLeft - 40 }); }
}
export const scenes = c => finds(c).map(f => [f.id, f.title]).map(([id, label]) => `<button type="button" class="chip" data-scene="${id}">${c.esc(label)}</button>`).join('');

// --- what happened, and what was said ---------------------------------------------------
// Above the line the year; under it, as long as the words that Christmas gave it. Nothing under it: silence.
const HOW = [['named', 'He says it'], ['alluded', 'He hints at it'], ['silent', 'He does not say it']];
const spent = (c, e) => { const p = c.pieces(c.data.messages[e.i]); return e.at.reduce((n, k) => n + p[k].n, 0); };
const nameOf = e => lang === 'es' ? e.name_es : e.name;
export function echo(c) {
  const es = c.data.events, ms = c.data.messages, top = Math.max(...es.map(e => spent(c, e))), pick = c.state.how, now = c.state.event;
  const off = e => pick && e.how !== pick ? ' off' : '';
  const mark = (e, j, x, y, bar) => `${bar}${e.how === 'silent' ? `<circle cx="${x}" cy="${y}" r="4.5" class="mute"/>` : `<circle cx="${x}" cy="${y}" r="4.5" fill="${c.KING[ms[e.i].king]}"/>`}`;
  const tone = e => e.how === 'alluded' ? `fill="${c.KING[ms[e.i].king]}" fill-opacity=".22" stroke="${c.KING[ms[e.i].king]}" stroke-width="1.2"` : `fill="${c.KING[ms[e.i].king]}"`;
  const chips = `<div class="ask"><button type="button" class="chip" data-how="" aria-pressed="${!pick}">${t('Everything')} <small>${es.length}</small></button>${HOW.map(([k, label]) => `<button type="button" class="chip" data-how="${k}" aria-pressed="${pick === k}"><i class="${k}"></i>${t(label)} <small>${es.filter(e => e.how === k).length}</small></button>`).join('')}</div>`;
  if (small()) {
    const W = 380, u = W / es.length, base = 12, deep = 74, list = [...es.keys()].filter(j => !pick || es[j].how === pick), at = list.indexOf(now), go = (j, sign, label) => `<button type="button" data-event="${j ?? ''}"${j == null ? ' disabled' : ''} aria-label="${label}">${sign}</button>`;
    let year = null;
    const options = list.map(j => { const y = ms[es[j].i].year, head = y !== year ? `${year ? '</optgroup>' : ''}<optgroup label="${y}">` : ''; year = y; return `${head}<option value="${j}"${j === now ? ' selected' : ''}>${c.esc(nameOf(es[j]))}</option>`; }).join('') + '</optgroup>';
    const ticks = es.map((e, j) => { const y = ms[e.i].year; return j && Math.floor(ms[es[j - 1].i].year / 10) !== Math.floor(y / 10) ? `<text x="${(j + .5) * u}" y="${base + deep + 16}" class="mid yr">${y}</text>` : ''; }).join('');      // the first event of each decade
    const bars = es.map((e, j) => { const x = (j + .5) * u; return `<g class="ev${off(e)}${now === j ? ' on' : ''}" data-event="${j}">${e.how === 'silent' ? `<circle cx="${x}" cy="${base}" r="2" class="mute small"/>` : `<rect x="${x - 1.7}" y="${base}" width="3.4" height="${Math.max(3, spent(c, e) / top * deep)}" rx="1" ${tone(e)}/>`}${now === j ? `<path d="M${x - 5} 0h10l-5 7z" class="here"/>` : ''}<rect x="${x - u / 2}" y="0" width="${u}" height="${base + deep}" class="hit"/></g>`; }).join('');
    return `${chips}<div class="echo"><svg viewBox="0 0 ${W} ${base + deep + 20}">${bars}${ticks}</svg></div><div class="one">${go(list[at - 1], '‹', t('Previous'))}<select id="ev" aria-label="${t('Events')}">${options}</select>${go(list[at + 1], '›', t('Next'))}</div><p class="aside mid">${at + 1} / ${list.length}</p><div id="echo-say">${verdict(c)}</div>`;
  }
  let svg;
  {
    const W = 1240, L = 12, R = 120, step = (W - L - R) / es.length, base = 212, deep = 150; let year = null, from = 0; const marks = [];
    es.forEach((e, j) => { const y = ms[e.i].year; if (y !== year) { marks.push([y, j]); year = y; } });
    const names = marks.map(([y, a], k) => { const b = marks[k + 1]?.[1] ?? es.length, x = L + (a + b) / 2 * step; const show = y % 5 === 0 || k === 0; from = b; return `<line x1="${L + a * step + 2}" x2="${L + b * step - 2}" y1="${base}" y2="${base}" class="ground"/>${show ? `<text x="${x}" y="${base + deep + 28}" class="mid yr">${y}</text>` : ''}`; });
    svg = `<svg viewBox="0 0 ${W} ${base + deep + 34}">${names.join('')}${es.map((e, j) => { const x = L + (j + .5) * step, len = Math.max(4, spent(c, e) / top * deep);
      return `<g class="ev${off(e)}${now === j ? ' on' : ''}" data-event="${j}">${mark(e, j, x, base, e.how === 'silent' ? '' : `<rect x="${x - 5}" y="${base}" width="10" height="${len}" rx="3" ${tone(e)}/>`)}<text transform="translate(${x + 3} ${base - 11}) rotate(-62)" class="nm ${e.how}">${c.esc(nameOf(e))}</text><rect x="${x - step / 2}" y="${base - 26}" width="${step}" height="${deep + 26}" class="hit"/></g>`; }).join('')}</svg>`;
  }
  return chips + `<div class="echo">${svg}</div><div id="echo-say">${verdict(c)}</div>`;
}
function verdict(c) {
  const e = c.data.events[c.state.event], m = c.data.messages[e.i], p = c.pieces(m);
  return `<h3><i style="background:${c.KING[m.king]}"></i>${m.year}. ${c.esc(nameOf(e))}</h3>${e.how === 'silent' ? `<p>${t('That speech does not mention it.')} <button type="button" class="link" data-year="${m.year}">${t('Read the whole speech')}</button></p>`
    : `<p class="how">${e.how === 'named' ? t('He says it') : t('He hints at it')}: ${spent(c, e)} ${t('words of')} ${c.fmt(m.words)}.</p><blockquote>${e.at.slice(0, 2).map(k => c.esc(short(say(m, p[k])))).join(' … ')} <button type="button" class="link" data-year="${m.year}" data-piece="${e.at[0]}">${t('Read it in its place')}</button></blockquote>`}`;
}

// --- two messages face to face -------------------------------------------------------------
// Two towers of sentences and a thread between those that resemble each other; under them, two sets that cross: the words of one, of both, of the other.
export const PAIRS = [[2013, 2014, 'The change of king'], [1975, 2014, 'The first of each king'], [1981, 2017, 'The coup and the Catalan referendum'], [2008, 2020, 'Two crises'], [1975, 2026, 'The first and the last']];
const root = w => w.slice(0, 6);                 // enough to join 'democracia' and 'democrático'
const dull = c => c.data.dull ||= new Set(c.data.stop);
function weights(c) {
  if (c.data.rare) return c.data.rare;
  const df = new Map(); let n = 0;
  for (const m of c.data.messages) for (const ts of toksOf(c, m)) { n++; for (const w of new Set([...ts, ...ts.map(w => `${root(w)}~`)])) df.set(w, (df.get(w) || 0) + 1); }
  return c.data.rare = w => Math.log(n / (df.get(w) || 1));
}
function threads(c, A, B) {
  const rare = weights(c), vec = m => toksOf(c, m).map((ts, k) => { const v = new Map(); for (const w of ts) if (w.length > 3 && !dull(c).has(w)) v.set(root(w), rare(`${root(w)}~`) ** 2); return { k, v, n: ts.length, size: Math.sqrt([...v.values()].reduce((a, b) => a + b, 0)) }; }).filter(x => x.v.size > 3 && c.pieces(m)[x.k].topic >= 0 && !/^["“]\.\.\./.test(say(m, c.pieces(m)[x.k])));       // a pull quote of the official page repeats a sentence
  const a = vec(A), b = vec(B), out = [];
  for (const x of a) for (const y of b) { let dot = 0, both = 0; for (const [w, v] of x.v) if (y.v.has(w)) { dot += v; both++; } if (both >= 3) out.push([dot / x.size / y.size, x.k, y.k]); }
  out.sort((p, q) => q[0] - p[0]);
  const l = new Set(), r = new Set(), kept = [];
  for (const o of out) if (kept.length < 9 && o[0] > .13 && !l.has(o[1]) && !r.has(o[2])) { kept.push(o); l.add(o[1]); r.add(o[2]); }
  return kept;
}
export function face(c) {
  const ms = c.data.messages, [ya, yb] = c.state.pair, A = ms.find(m => m.year === ya), B = ms.find(m => m.year === yb), rare = weights(c);
  const pick = (id, year) => `<select id="${id}" aria-label="${t('Year')}">${[...ms].reverse().map(m => `<option${m.year === year ? ' selected' : ''}>${m.year}</option>`).join('')}</select>`;
  const H = 470, W = small() ? 640 : 1000, side = small() ? 190 : 310, pa = c.pieces(A), pb = c.pieces(B), wide = Math.max(...pa.map(s => s.n), ...pb.map(s => s.n)), ha = Math.min(H / pa.length, 13), hb = Math.min(H / pb.length, 13);
  const ya0 = k => (H - ha * pa.length) / 2 + (k + .5) * ha, yb0 = k => (H - hb * pb.length) / 2 + (k + .5) * hb;
  const tower = (m, p, h, y, right) => p.map((s, k) => { const w = Math.max(3, Math.sqrt(s.n / wide) * side); return `<rect x="${right ? W - side : side - w}" y="${(y(k) - h / 2 + .6).toFixed(1)}" width="${w.toFixed(1)}" height="${(h - 1.2).toFixed(1)}" rx="1.5" fill="${c.topicColor(s.topic)}" class="brick" data-plot="win" data-year="${m.year}" data-i="${ms.indexOf(m)}" data-piece="${k}"/>`; }).join('');
  const lines = threads(c, A, B).map(([v, a, b]) => `<path d="M${side + 3} ${ya0(a)}C${W / 2} ${ya0(a)} ${W / 2} ${yb0(b)} ${W - side - 3} ${yb0(b)}" stroke-width="${(1.5 + v * 7).toFixed(1)}" class="thread" data-plot="thread" data-a="${ms.indexOf(A)},${a}" data-b="${ms.indexOf(B)},${b}" data-year="${B.year}" data-piece="${b}"/>`).join('');
  const bag = m => { const n = new Map(), form = new Map(); for (const w of m.paras.join(' ').match(/\p{L}+/gu)) { const k = tokens(w).join(''); if (k.length < 5 || dull(c).has(k) || !says(k)) continue; n.set(k, (n.get(k) || 0) + 1); form.set(k, w.toLowerCase()); } return { n, form }; };
  const a = bag(A), b = bag(B), row = (keys, score, form) => { const top = keys.map(k => [k, score(k)]).filter(x => x[1] > 0).sort((p, q) => q[1] - p[1]).slice(0, small() ? 10 : 12), max = top[0]?.[1] || 1; return top.map(([k, v]) => `<button type="button" data-word="${c.esc(form.get(k))}" style="font-size:${(12.5 + 3.5 * v / max).toFixed(1)}px">${c.esc(form.get(k))}</button>`).join(' '); };
  const deal = k => rare(k) > 2.9 ? rare(k) : 0;
  const zone = (name, title, html) => `<div class="zone ${name}"><h3>${title}</h3><p>${html || t('None.')}</p></div>`, same = A.king === B.king;
  return `<div class="ask">${PAIRS.map(([x, y, label]) => `<button type="button" class="chip" data-pair="${x}-${y}" aria-pressed="${x === ya && y === yb}">${t(label)}</button>`).join('')}</div>
    <div class="face"><div><p class="heads"><span>${pick('fa', ya)} ${A.king}</span><span>${B.king} ${pick('fb', yb)}</span></p><div class="towers">${lines ? '' : `<span>${t('No two alike')}</span>`}<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${ya}, ${yb}">${lines}${tower(A, pa, ha, ya0, false)}${tower(B, pb, hb, yb0, true)}</svg></div></div>
    <div class="shared venn" style="--a:${c.KING[A.king]};--b:${c.KING[B.king]};--wa:${same && ya > yb ? 34 : 15}%;--wb:${same && yb >= ya ? 34 : 15}%"><i class="set one-set"></i><i class="set two-set"></i>${zone('left', `${t('Only in')} ${ya}`, row([...a.n.keys()].filter(k => !b.n.has(k)), k => a.n.get(k) * deal(k), a.form))}${zone('mid', t('In both'), row([...a.n.keys()].filter(k => b.n.has(k)), k => Math.min(a.n.get(k), b.n.get(k)) * deal(k), a.form))}${zone('right', `${t('Only in')} ${yb}`, row([...b.n.keys()].filter(k => !a.n.has(k)), k => b.n.get(k) * deal(k), b.form))}</div></div>`;
}

// --- the map: what was named, as seen from the palace -----------------------------------------
const HOME = [40.42, -3.71], VIEW = { world: [[-12, -100], [58, 78]], spain: [[35.2, -10.2], [44, 4.6]] };
let map = null, layer = null, clock = null;
export function stopMap() { clearInterval(clock); clock = null; map?.remove(); map = null; }
export function drawMap(c, box) {
  const el = box.querySelector('#xmap');
  if (!el || !el.offsetWidth || !window.L) return;
  if (!map) {
    map = L.map(el, { zoomSnap: .25, worldCopyJump: false, attributionControl: true });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 12, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
    layer = L.layerGroup().addTo(map); map.fitBounds(VIEW[c.state.zone]);
  }
  map.invalidateSize(); layer.clearLayers();
  const ms = c.data.messages, until = c.state.until ?? ms.at(-1).year, names = [];
  for (const s of c.data.subjects.filter(s => s.geo)) {
    const at = s.at.filter(([i]) => ms[i].year <= until), years = [...new Set(at.map(([i]) => ms[i].year))];
    if (!years.length) continue;
    const last = ms.find(m => m.year === years.at(-1)), now = last.year === until, color = LIT[last.king], name = lang === 'es' ? s.name_es : s.name;
    if (now) names.push(name);
    const [a, b] = [HOME, s.geo], bend = Math.min(16, Math.hypot(a[0] - b[0], a[1] - b[1]) * .22), arc = Array.from({ length: 25 }, (_, k) => { const u = k / 24; return [a[0] + (b[0] - a[0]) * u + bend * 4 * u * (1 - u), a[1] + (b[1] - a[1]) * u]; });
    L.polyline(arc, { color, weight: now ? 2.5 : 1, opacity: now ? .95 : .5, interactive: false }).addTo(layer);
    const dot = L.circleMarker(s.geo, { radius: 4 + 3 * Math.sqrt(years.length), color, weight: now ? 3 : 1, fillColor: color, fillOpacity: now ? .85 : .35 }).addTo(layer);
    dot.bindTooltip(`<b>${c.esc(name)}</b><br>${years.join(', ')}`); dot.on('click', () => c.go(s.id));
  }
  box.querySelector('#map-say').innerHTML = `<b>${until}</b> ${names.length ? c.esc(names.join(', ')) : t('No place named.')}`;
  box.querySelector('#map-year').value = until; box.querySelector('#map-until').innerHTML = clock || until >= ms.at(-1).year ? '' : `<button type="button" class="chip filter" data-untop title="${t('Remove this filter')}">${t('Up to {year}').replace('{year}', until)}</button>`;
  box.querySelector('[data-run]').textContent = clock ? t('Stop') : t('Play the years');
  for (const b of box.querySelectorAll('[data-zone]')) b.setAttribute('aria-pressed', String(b.dataset.zone === c.state.zone));
}
export function zone(c, box, z) { c.state.zone = z; map?.flyToBounds(VIEW[z], { duration: .8 }); drawMap(c, box); }
export function run(c, box) {
  if (clock) { clearInterval(clock); clock = null; return drawMap(c, box); }
  const years = c.data.messages.map(m => m.year); let k = c.state.until && c.state.until < years.at(-1) ? years.indexOf(c.state.until) : -1;
  const tick = () => { k++; c.state.until = years[k]; if (k >= years.length - 1) { clearInterval(clock); clock = null; } drawMap(c, box); };
  clock = setInterval(tick, 650); tick();
}

export function tip(c, d) {
  const one = (i, k) => { const m = c.data.messages[i]; return `<b>${m.year}</b> · ${m.king} · ${t('sentence')} ${Number(k) + 1}/${c.pieces(m).length}<br>${c.esc(say(m, c.pieces(m)[k]))}`; };
  if (d.plot === 'win') return `${one(d.i, d.piece)}<br><i style="background:${c.topicColor(Number(d.t))}"></i>${c.esc(c.topicName(Number(d.t)))} · ${c.pieces(c.data.messages[d.i])[d.piece].n} ${t('words')}`;
  if (d.plot === 'thread') return `${one(...d.a.split(','))}<br><br>${one(...d.b.split(','))}`;
  return null;
}
