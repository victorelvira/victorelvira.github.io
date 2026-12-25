// The four big pictures: the city of Christmas Eves, what happened against what was said, two messages face to face, and the map.
// Everything arrives in `c`, as in timeplots.js. A sentence on the screen carries data-year and data-piece: a click reads it in its place.
import { t, lang } from './i18n.js?v=0.10.0';
import { tokens, spots } from './search.mjs?v=0.10.0';
import { findings } from './findings.js?v=0.10.0';

const JUAN = 'Juan Carlos I';
const LIT = { 'Juan Carlos I': '#7fb8ff', 'Felipe VI': '#ffa15c' };              // the colours of the kings, lighter for the night
const say = (m, s) => m.paras[s.para].slice(s.from, s.end).trim();
const toksOf = (c, m) => m.said ||= c.pieces(m).map(s => tokens(say(m, s)));
const short = (text, n = 260) => text.length > n ? text.slice(0, text.lastIndexOf(' ', n)) + '…' : text;
const small = () => innerWidth <= 760;

// --- the city: a building per message, a window per sentence -------------------------
// A scene lights the windows that say something: `word` as in the search box, or `about`, a row of our tables.
const SCENES = [
  { id: 'all', title: 'The 52 messages, sentence by sentence', text: 'Each column is a message and each square, a sentence. Pick a subject below or search for a word to see where it is said.' },
  { id: 'peace', chip: 'Peace', title: 'Peace', about: 'v-paz' },
  { id: 'democracy', chip: 'Democracy', title: 'Democracy', about: 'v-democracia' },
];
const FOUND = ['god', 'patria', 'law', 'eta', 'father', 'catalonia', 'self', 'money'];      // the findings, in findings.js
export const isScene = id => FOUND.includes(id) || SCENES.some(s => s.id === id);
let told = null;
const finds = c => told?.lang === lang ? told.list : (told = { lang, list: findings(c) }).list;
export function city(c) {
  const ms = c.data.messages, rows = small() ? 2 : 1, per = Math.ceil(ms.length / rows), W = small() ? 380 : 1200, step = W / per;
  const w = small() ? 3.4 : 5, h = small() ? 4.6 : 8.6, gx = small() ? 1 : 1.6, gy = small() ? 1.5 : 2.1, tall = Math.ceil(Math.max(...ms.map(m => c.pieces(m).length)) / 3) * (h + gy) + 6, row = tall + 26;
  const body = 3 * w + 4 * gx, out = [];
  ms.forEach((m, i) => {
    const all = c.pieces(m), x = (i % per) * step + (step - body) / 2, ground = Math.floor(i / per) * row + tall, floors = Math.ceil(all.length / 3), gap = floors * 3 - all.length, top = ground - floors * (h + gy) - 4;
    out.push(`<rect x="${x.toFixed(1)}" y="${top.toFixed(1)}" width="${body.toFixed(1)}" height="${(ground - top).toFixed(1)}" class="wall"/><g style="--k:${LIT[m.king]};--d:${i * 14}ms">${all.map((s, k) => { const at = k + gap; return `<rect x="${(x + gx + at % 3 * (w + gx)).toFixed(1)}" y="${(top + 3 + Math.floor(at / 3) * (h + gy)).toFixed(1)}" width="${w}" height="${h}" class="win" data-plot="win" data-year="${m.year}" data-i="${i}" data-piece="${k}"/>`; }).join('')}</g>`);
    if (small() ? m.year % 5 === 0 : (m.year % 5 === 0 && i < ms.length - 3) || !i || i === ms.length - 1) out.push(`<text x="${(x + body / 2).toFixed(1)}" y="${ground + 16}" class="mid">${m.year}</text>`);
  });
  return `<svg viewBox="0 0 ${W} ${rows * row}" role="img" aria-label="${t('A column per message, a square per sentence')}">${out.join('')}</svg>`;
}
export function light(c, box, { scene, word }) {
  const ms = c.data.messages, list = finds(c), at = list.findIndex(x => x.id === scene), f = list[at], s = f || (scene === 'word' ? { word, title: word } : SCENES.find(x => x.id === scene) || SCENES[0]), on = new Set();
  const says = s.about || s.id === 'all' ? null : s.topic != null ? (_, p) => p.topic === s.topic : s.test ? ts => ts.some(x => s.test.test(x)) : ts => (s.words || [s.word]).some(w => spots(ts, w).length);
  if (s.about) for (const [i, k] of c.data.subjects.find(x => x.id === s.about).at) on.add(`${i} ${k}`);
  else if (says) ms.forEach((m, i) => { if (!s.king || m.king === s.king) toksOf(c, m).forEach((ts, k) => { if (says(ts, c.pieces(m)[k])) on.add(`${i} ${k}`); }); });
  const all = s.id === 'all';
  for (const w of box.querySelectorAll('.win')) w.classList.toggle('on', all || on.has(`${w.dataset.i} ${w.dataset.piece}`));
  box.classList.toggle('few', !all && on.size < 160);
  const years = [...new Set([...on].map(x => Number(x.split(' ')[0])))].sort((a, b) => a - b), n = k => [...on].filter(x => ms[x.split(' ')[0]].king === k).length;
  const count = !on.size ? t('Never said in a Christmas message.')
    : `${on.size} ${t(on.size === 1 ? 'sentence' : 'sentences')} ${t('in')} ${years.length} ${t(years.length === 1 ? 'message' : 'messages')}: ${n(JUAN)} ${t('of')} Juan Carlos I, ${n('Felipe VI')} ${t('of')} Felipe VI. ${t('The last time, in')} ${ms[years.at(-1)].year}.`;
  const next = k => list[(k + list.length) % list.length].id;
  box.querySelector('.caption').innerHTML = `${list.length ? `<p class="steps"><button type="button" data-scene="${next(f ? at - 1 : -1)}" aria-label="${t('Previous finding')}">‹</button><span>${f ? `${at + 1} / ${list.length}` : t('Findings')}</span><button type="button" data-scene="${next(f ? at + 1 : 0)}" aria-label="${t('Next finding')}">›</button></p>` : ''}<h2>${f ? c.esc(f.title) : s.id ? t(s.title) : `“${c.esc(s.title)}”`}</h2><p>${f ? `${c.esc(f.text)} <button type="button" class="link" ${f.go}>${t('See it')}</button>` : all ? t(s.text) : count}</p>`;
  for (const b of box.querySelectorAll('.ask [data-scene]')) { const on = b.dataset.scene === scene; b.setAttribute('aria-pressed', String(on)); if (on && small()) b.parentNode.scrollTo({ left: b.offsetLeft - 40 }); }
}
export const scenes = c => [...finds(c).map(f => [f.id, f.title]), ...SCENES.slice(1).map(s => [s.id, t(s.chip)]), ['all', t('All the sentences')]].map(([id, label]) => `<button type="button" class="chip" data-scene="${id}">${c.esc(label)}</button>`).join('');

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
  let svg;
  if (small()) {
    const row = 23, W = 380, L = 226, H = es.length * row + 6; let year = null;
    svg = `<svg viewBox="0 0 ${W} ${H}">${es.map((e, j) => { const y = j * row + 14, m = ms[e.i], len = Math.max(3, spent(c, e) / top * (W - L - 12)), head = m.year !== year; year = m.year;
      return `<g class="ev${off(e)}${now === j ? ' on' : ''}" data-event="${j}">${head ? `<text x="0" y="${y + 4}" class="yr">${m.year}</text>` : ''}<text x="${L - 12}" y="${y + 4}" class="end nm">${c.esc(short(nameOf(e), 29))}</text>${mark(e, j, L, y, e.how === 'silent' ? '' : `<rect x="${L}" y="${y - 5}" width="${len}" height="10" rx="3" ${tone(e)}/>`)}<rect x="0" y="${y - row / 2}" width="${W}" height="${row}" class="hit"/></g>`; }).join('')}</svg>`;
  } else {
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
  return `<h3><i style="background:${c.KING[m.king]}"></i>${m.year}. ${c.esc(nameOf(e))}</h3>${e.how === 'silent' ? `<p>${t('That message does not mention it.')} <button type="button" class="link" data-year="${m.year}">${t('Read the whole message')}</button></p>`
    : `<p class="how">${e.how === 'named' ? t('He says it') : t('He hints at it')}: ${spent(c, e)} ${t('words of')} ${c.fmt(m.words)}.</p><blockquote>${e.at.slice(0, 2).map(k => c.esc(short(say(m, p[k])))).join(' … ')} <button type="button" class="link" data-year="${m.year}" data-piece="${e.at[0]}">${t('Read it in its place')}</button></blockquote>`}`;
}

// --- two messages face to face -------------------------------------------------------------
// Two towers of sentences and a thread between those that resemble each other; beside them, the words of one, of both, of the other.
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
  const H = 470, W = 640, side = 190, pa = c.pieces(A), pb = c.pieces(B), wide = Math.max(...pa.map(s => s.n), ...pb.map(s => s.n)), ha = Math.min(H / pa.length, 13), hb = Math.min(H / pb.length, 13);
  const ya0 = k => (H - ha * pa.length) / 2 + (k + .5) * ha, yb0 = k => (H - hb * pb.length) / 2 + (k + .5) * hb;
  const tower = (m, p, h, y, right) => p.map((s, k) => { const w = Math.max(3, Math.sqrt(s.n / wide) * side); return `<rect x="${right ? W - side : side - w}" y="${(y(k) - h / 2 + .6).toFixed(1)}" width="${w.toFixed(1)}" height="${(h - 1.2).toFixed(1)}" rx="1.5" fill="${c.topicColor(s.topic)}" class="brick" data-plot="win" data-year="${m.year}" data-i="${ms.indexOf(m)}" data-piece="${k}"/>`; }).join('');
  const lines = threads(c, A, B).map(([v, a, b]) => `<path d="M${side + 3} ${ya0(a)}C${W / 2} ${ya0(a)} ${W / 2} ${yb0(b)} ${W - side - 3} ${yb0(b)}" stroke-width="${(1.5 + v * 7).toFixed(1)}" class="thread" data-plot="thread" data-a="${ms.indexOf(A)},${a}" data-b="${ms.indexOf(B)},${b}" data-year="${B.year}" data-piece="${b}"/>`).join('');
  const bag = m => { const n = new Map(), form = new Map(); for (const w of m.paras.join(' ').match(/\p{L}+/gu)) { const k = tokens(w).join(''); if (k.length < 5 || dull(c).has(k)) continue; n.set(k, (n.get(k) || 0) + 1); form.set(k, w.toLowerCase()); } return { n, form }; };
  const a = bag(A), b = bag(B), row = (keys, score, form) => { const top = keys.map(k => [k, score(k)]).filter(x => x[1] > 0).sort((p, q) => q[1] - p[1]).slice(0, 16), max = top[0]?.[1] || 1; return top.map(([k, v]) => `<button type="button" data-word="${c.esc(form.get(k))}" style="font-size:${(13 + 11 * v / max).toFixed(1)}px">${c.esc(form.get(k))}</button>`).join(' '); };
  const deal = k => rare(k) > 2.9 ? rare(k) : 0;
  const col = (title, color, html) => `<div><h3>${color ? `<i style="background:${color}"></i>` : ''}${title}</h3><p>${html || t('None.')}</p></div>`;
  return `<div class="ask">${PAIRS.map(([x, y, label]) => `<button type="button" class="chip" data-pair="${x}-${y}" aria-pressed="${x === ya && y === yb}">${t(label)}</button>`).join('')}</div>
    <div class="face"><div><p class="heads"><span>${pick('fa', ya)} ${A.king}</span><span>${B.king} ${pick('fb', yb)}</span></p><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${ya}, ${yb}">${lines || `<text x="${W / 2}" y="${H / 2}" class="mid tick">${t('No two alike')}</text>`}${tower(A, pa, ha, ya0, false)}${tower(B, pb, hb, yb0, true)}</svg></div>
    <div class="shared">${col(`${t('Only in')} ${ya}`, c.KING[A.king], row([...a.n.keys()].filter(k => !b.n.has(k)), k => a.n.get(k) * deal(k), a.form))}${col(t('In both'), '', row([...a.n.keys()].filter(k => b.n.has(k)), k => Math.min(a.n.get(k), b.n.get(k)) * deal(k), a.form))}${col(`${t('Only in')} ${yb}`, c.KING[B.king], row([...b.n.keys()].filter(k => !a.n.has(k)), k => b.n.get(k) * deal(k), b.form))}</div></div>`;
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
  box.querySelector('#map-year').value = until;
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
  const one = (i, k) => { const m = c.data.messages[i]; return `<b>${m.year}</b> · ${m.king}<br>${c.esc(short(say(m, c.pieces(m)[k])))}`; };
  if (d.plot === 'win') return one(d.i, d.piece);
  if (d.plot === 'thread') return `${one(...d.a.split(','))}<br><br>${one(...d.b.split(','))}`;
  return null;
}
