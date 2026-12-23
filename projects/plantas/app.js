// Plants of Spain · 10 km squares, the plants cited in each one, and where each plant has been cited.
import { t, lang, setLang, applyStatic, chosen } from './i18n.js?v=0.6.0';
import { track } from './counts.js?v=0.6.0';
import './tips.js?v=0.6.0';

const DATA_V = '0.6.0', BUILD_AT = '2026-12-23 21:37';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = n => n.toLocaleString(lang === 'es' ? 'es-ES' : 'en-GB', { useGrouping: 'always' });
const fold = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const cap = s => s && s[0].toUpperCase() + s.slice(1);
const load = (f, as = 'json') => fetch(new URL(`data/${f}?v=${DATA_V}`, import.meta.url)).then(r => { if (!r.ok) throw new Error(f); return r[as](); });

const FEW = 3;                                               // "found in very few places": this many squares or fewer
const RAMP = ['#f3d9e6', '#e2abc9', '#c978a6', '#a4477f', '#6d1f54'], ONE = '#a3246f', OLD = '#dd9cc3', INK = '#3b1f3f';
const PHONE = matchMedia('(max-width: 640px)');
const PEEK = 150;
const room = () => PHONE.matches ? { paddingTopLeft: [24, 24], paddingBottomRight: [24, PEEK + 10] } : { padding: [30, 30] };

// state: plant and square are positions in the data, or null. All of it travels in the address
const state = { plant: null, square: null, tour: null, group: '', sort: 'common', rank: 'own', data: 'all', view: null, mode: 'map', prov: '', by: 'n', turned: false, zone: null, tint: 'zones', month: new Date().getMonth() };
let Z = null, spots, most = 1, books, seen, observations = 0, map, P, S, FAM, GROUPS, GROUP_OF, PROV, where, inSquare, places, photos = null, polys = [], records = 0, marker = null, shown = 60;

// --- the data ---------------------------------------------------------------------
function unpack(buf) {                              // varints: how many squares, then the gaps between them
  const b = new Uint8Array(buf), out = []; let i = 0;
  const next = () => { let v = 0, k = 0, c; do { c = b[i++]; v |= (c & 127) << k; k += 7; } while (c > 127); return v; };
  while (i < b.length) { const n = next(), a = new Uint16Array(n); let at = 0; for (let j = 0; j < n; j++) a[j] = at += next(); out.push(a); }
  return out;
}
// everything on the page counts with one of the three: books, what people have seen since 2000, or both together
function use() {
  where = state.data === 'books' ? books : state.data === 'seen' ? seen : books.map((a, p) => !seen[p].length ? a : !a.length ? seen[p] : Uint16Array.from(new Set([...a, ...seen[p]])).sort());
  inSquare = Array.from({ length: S.length }, () => []);
  where.forEach((a, p) => { for (const s of a) inSquare[s].push(p); });
  most = Math.max(...where.map(a => a.length)); count();
}
const sci = p => P[p][0];
const common = p => P[p][lang === 'es' ? 2 : 3];
const title = p => cap(common(p)[0]) || sci(p);
const groupOf = p => GROUP_OF[P[p][1]];
// how much more present each plant is in some squares than in the rest of Spain: its share of the citations here over its
// share there, so that a place with many botanists does not win for that alone. A plant found in very few of the squares
// (under a third of what the most common one has) is not firm: it would win any ranking by chance
function special(squares) {
  const here = new Uint8Array(S.length); for (const s of squares) here[s] = 1;
  const a = new Uint16Array(P.length); let A = 0, all = 0;
  where.forEach((w, p) => { all += w.length; let n = 0; for (const s of w) n += here[s]; a[p] = n; A += n; });
  const least = Math.max(2, Math.max(...a) * .3);
  return { size: squares.length, of: p => {
    const n = a[p], rest = where[p].length - n, times = rest ? (n / A) / (rest / (all - A)) : Infinity;
    return { n, times, firm: n >= least, score: n * Math.log(Math.max(n / A / ((rest + 1) / (all - A)), 1e-3)) };
  } };
}
const byTimes = (a, b) => b.firm - a.firm || (a.times === b.times ? 0 : b.times - a.times) || b.n - a.n || where[a.p].length - where[b.p].length;
const byPresence = (a, b) => b.n - a.n || where[b.p].length - where[a.p].length;
let beside = null;                                          // for each square, those within 28 km
const neighbours = () => beside ??= spots.map(c => spots.flatMap((d, i) => Math.abs(c[0] - d[0]) < .26 && Math.hypot((c[0] - d[0]) * 111, (c[1] - d[1]) * 111 * Math.cos(c[0] * Math.PI / 180)) < 28 ? [i] : []));
let around = { s: null };                                    // the last square asked for: it and its neighbours, 50 km across
function near(s) {
  if (around.s === s && around.w === where) return around.v;
  around = { s, w: where, v: special(neighbours()[s]) }; return around.v;
}
// what the figures say of one plant: the zones it belongs to, and which end of the two great contrasts its squares lean to
let zoned = { w: null };
function belongs(p) {
  if (zoned.w !== where) zoned = { w: where, by: Z.zones.map((_, z) => { const l = inZone(z); return { z, size: l.length, sp: special(l) }; }) };
  return zoned.by.map(b => ({ z: b.z, size: b.size, ...b.sp.of(p) })).filter(b => b.n >= 3 && b.times >= 2).sort((a, b) => b.score - a.score);
}
function leaning(p) {
  let x = 0, y = 0, n = 0; for (const s of where[p]) { const z = Z.squares[s]; if (z && z.length > 3) { x += z[3]; y += z[4]; n++; } }
  if (n < 10) return []; x /= n; y /= n;                     // all the citations together lean to 11 and 16
  return [x > 50 ? t('of the wet north') : x < -25 ? t('of dry Mediterranean places') : '', y > 45 ? t('of limestone') : y < -20 ? t('of acid soils') : ''].filter(Boolean);
}
const list2 = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ` ${t('and')} ` + a.at(-1);
function plantSays(p) {
  if (!Z || !where[p].length) return '';
  const b = belongs(p), l = leaning(p), link = x => `<button type="button" class="link" data-zone="${x.z}">${esc(zoneName(x.z))}</button> <b>${times(x.times)}</b>`;
  const lines = [b.length ? `${t('Characteristic of')} ${list2(b.slice(0, 2).map(link))}.` : where[p].length >= 30 ? t('No zone has much more of it than the others.') : '', l.length ? `${t('Above all a plant')} ${list2(l)}.` : ''].filter(Boolean);
  return lines.length ? `<h3>${t('What the figures say')}</h3>${lines.map(x => `<p class="fig">${x}</p>`).join('')}${state.mode === 'zones' ? `<p class="says">${t('Its squares among all those of Spain:')}</p>${scatterBox()}` : ''}` : '';
}
const alike = s => { const a = Z && Z.squares[s] && Z.squares[s][7]; return a && a.length ? `<h3>${t('Most alike, far from here')}</h3><p class="says">${t('More than 100 km away, with the most similar plants around.')}</p><ul class="chips">${a.map(q => `<li><button type="button" class="chip" data-square="${q}">${esc(squareName(q))} <span class="muted">${esc(PROV[S[q][2][0]])}</span></button></li>`).join('')}</ul>` : ''; };
// the calendar: how much each plant is seen in a month against how much everything is seen in it
let effort = null, season = { m: -1 };
const monthsOf = p => { const m = P[p][9]; return m && m.reduce((a, b) => a + b, 0) >= 20 ? m : null; };
function monthOf(m) {
  effort ??= P.reduce((e, d) => { if (d[9]) d[9].forEach((n, i) => { e[i] += n; }); return e; }, Array(12).fill(0));
  if (season.m === m && season.w === where) return season;
  const all = effort.reduce((a, b) => a + b, 0), on = new Uint8Array(P.length), list = [];
  P.forEach((_, p) => {
    const c = monthsOf(p); if (!c) return; const rate = c.map((n, i) => n / effort[i]), top = Math.max(...rate), sum = c.reduce((a, b) => a + b, 0), x = (c[m] / sum) / (effort[m] / all);
    on[p] = rate[m] >= top / 2 ? 2 : 1; if (x > 1.2 && c[m] >= effort[m] / 1000 && where[p].length) list.push({ p, times: x });    // at least one in a thousand of what is seen that month
  });
  const own = inSquare.map(a => { let n = 0, k = 0; for (const p of a) if (on[p]) { k++; if (on[p] === 2) n++; } return [n, k]; });
  const share = neighbours().map(l => { let n = 0, k = 0; for (const s of l) { n += own[s][0]; k += own[s][1]; } return k < 30 ? null : n / k; });     // with its neighbours: alone, a square says who went there
  const v = share.filter(x => x != null).sort((a, b) => a - b), cuts = [.1, .35, .65, .9].map(q => v[Math.floor(v.length * q)]);
  season = { m, w: where, on, share, cuts, list: list.sort((a, b) => b.times - a.times) }; return season;
}
const SPRING = ['#f4f1dc', '#d9dd9d', '#a3bf62', '#5f9440', '#2b5d2f'];
const pct = x => (x * 100).toLocaleString(lang, { maximumFractionDigits: 0 }) + ' %';
const inZone = z => S.map((_, i) => i).filter(i => Z.squares[i] && Z.squares[i][0] === z);
const zoneName = z => Z.zones[z][lang === 'es' ? 1 : 2];
const times = x => x === Infinity ? t('only here') : x > 100 ? '×100+' : x >= 10 ? '×' + num(Math.round(x)) : '×' + x.toLocaleString(lang, { maximumFractionDigits: 1 });
const inGroup = p => !state.group || (state.group === 'few' ? where[p].length > 0 && where[p].length <= FEW : state.group === 'red' ? !!P[p][8] : GROUPS[groupOf(p)]?.[0] === state.group);
const groupName = () => state.group === 'few' ? t('Plants of very few places') : state.group === 'red' ? t('Threatened plants') : (g => g ? g[lang === 'es' ? 1 : 2] : t('All the plants'))(GROUPS.find(g => g[0] === state.group));
// the town the reader asked for comes first in the name of its square
const squareName = s => (state.town && s === state.square ? [state.town, ...S[s][1].filter(n => n !== state.town)] : S[s][1]).slice(0, 2).join(', ');
const slug = p => sci(p).replace(' ', '-');
const plantsN = n => `${num(n)} ${n === 1 ? t('plant') : t('plants')}`;
const squaresN = n => `${num(n)} ${n === 1 ? t('square') : t('squares')}`;

// --- the map ----------------------------------------------------------------------
let breaks = [1, 2, 3, 4], counts = [];
function count() {
  counts = inSquare.map(a => state.group ? a.reduce((n, p) => n + inGroup(p), 0) : a.length);
  const v = counts.filter(Boolean).sort((a, b) => a - b), nice = n => n < 10 ? Math.round(n) : n < 100 ? Math.round(n / 5) * 5 : Math.round(n / 50) * 50;
  breaks = [];
  for (const q of [.3, .55, .78, .93]) breaks.push(Math.max((breaks.at(-1) ?? 0) + 1, nice(v[Math.floor(v.length * q)] || 1)));
}
const shade = n => RAMP[breaks.filter(b => n > b).length];
// the line round a set of squares: the sides with nothing of the set just beyond them (the two grids of Spain do not share corners where they meet)
const inside = ([y, x], a) => a.reduce((k, p, i) => { const q = a[(i + 1) % a.length]; return (p[0] > y) !== (q[0] > y) && x < (q[1] - p[1]) * (y - p[0]) / (q[0] - p[0]) + p[1] ? !k : k; }, false);
function rim(list) {
  const all = list.map(s => S[s][3]);
  return all.flatMap(a => { const c = [0, 1].map(k => a.reduce((n, p) => n + p[k], 0) / a.length);
    return a.map((p, i) => [p, a[(i + 1) % a.length]]).filter(([p, q]) => { const m = [0, 1].map(k => (p[k] + q[k]) / 2), d = Math.hypot(m[0] - c[0], m[1] - c[1]) || 1, out = [0, 1].map(k => m[k] + (m[k] - c[k]) / d * .012); return !all.some(b => inside(out, b)); }); });
}
function paint() {
  const lit = state.plant != null ? new Set(where[state.plant]) : null, now = lit && state.data === 'all' && observations ? new Set(seen[state.plant]) : lit;
  const zoned = !lit && state.mode === 'zones' && Z;
  polys.forEach((g, s) => {
    if (zoned) {
      const z = Z.squares[s], c = tintOf(s), off = !z || c === '#ddd' || (state.zone != null && z[0] !== state.zone);
      g.setStyle({ fillColor: c, fillOpacity: off ? .16 : .82, color: '#fff', weight: .4, opacity: .35 }); return;
    }
    const n = counts[s], on = lit ? lit.has(s) : n > 0;
    g.setStyle({ fillColor: lit ? (now.has(s) ? ONE : OLD) : on ? shade(n) : '#fff', fillOpacity: lit ? (on ? .8 : .28) : on ? .74 : .2, color: '#fff', weight: .6, opacity: on || lit ? .5 : .25 });
    if (lit && !on) g.setStyle({ fillColor: '#fff' });
  });
  if (marker) { marker.remove(); marker = null; }
  const mark = state.square ?? (state.tour?.kind === 'sq' ? state.tour.at : null);
  if (mark != null) marker = L.layerGroup([L.polyline(rim(neighbours()[mark]), { pane: 'mark', color: INK, weight: 2, dashArray: '5 4', interactive: false }), L.polygon(S[mark][3], { pane: 'mark', fill: false, color: INK, weight: 3.5, interactive: false })]).addTo(map);
  legend();
}
// the colour of a square in the zones view: its zone, the blend of its first three components, or how fast its plants change
const HEAT = ['#fbf6ec', '#f5d5a0', '#e79a5c', '#b8474a', '#5d1d4e'];
function tintOf(s) {
  if (state.tint === 'months') { const m = monthOf(state.month), v = m.share[s]; return v == null ? '#ddd' : SPRING[m.cuts.filter(c => v >= c).length]; }
  const z = Z.squares[s]; if (!z) return '#ddd';
  return state.tint === 'zones' || z.length < 3 ? Z.zones[z[0]][3] : state.tint === 'blend' ? '#' + z[6] : HEAT[Math.min(4, Math.floor(z[5] / 20))];
}
const tints = () => `<div class="data four" role="group" aria-label="${esc(t('Which colours'))}">${[['zones', t('Zones')], ['blend', t('Blend')], ['border', t('Borders')], ['months', t('Months')]].map(([k, v]) => `<button type="button" data-tint="${k}" aria-pressed="${state.tint === k}">${v}</button>`).join('')}</div>`;
const tintSays = () => ({ zones: t('Each colour, squares with similar plants.'), blend: t('The more alike two colours, the more alike their plants: here you see one flora turn into another.'), border: t('Dark where the plants change in a few kilometres, pale where they stay the same.'), months: t('The greener, the more of its plants are in season that month.') }[state.tint]);
const zoneList = () => `<ul class="zones">${Z.zones.map((z, i) => `<li><button type="button" data-zone="${i}" aria-pressed="${state.zone === i}"><i style="background:${z[3]}"></i>${esc(zoneName(i))}</button></li>`).join('')}</ul>`;
function legend() {
  const el = $('#legend'), open = el.classList.contains('open');
  const few = v => `<li><i style="background:${v[0]}"></i>${v[1]}</li>`;
  let keys;
  if (state.plant == null && state.mode === 'zones' && Z) {
    keys = `<b>${{ zones: t('Zones'), blend: t('Blend'), border: t('Borders'), months: cap(monthName(state.month, 'long')) }[state.tint]}</b><p>${tintSays()}</p>${state.tint === 'border' ? `<ul>${few([HEAT[0], t('no change')])}${few([HEAT[2], t('some')])}${few([HEAT[4], t('a great change')])}</ul>` : state.tint === 'months' ? (c => `<ul>${few([SPRING[0], `${t('less than')} ${pct(c[0])}`])}${few([SPRING[2], pct((c[1] + c[2]) / 2)])}${few([SPRING[4], `${t('more than')} ${pct(c[3])}`])}</ul>`)(monthOf(state.month).cuts) : ''}`;
    el.innerHTML = `<button type="button" class="fold" aria-expanded="${open}">${t('Legend')}</button><div class="keys">${keys}${tints()}</div>`; return;
  }
  if (state.plant != null) keys = `<b>${esc(title(state.plant))}</b><ul>${state.data === 'all' && observations ? few([ONE, t('seen since 2000')]) + few([OLD, t('only in books')]) : few([ONE, state.data === 'seen' ? t('seen since 2000') : t('in books')])}${few(['#fff', t('no data')])}</ul>`;
  else {
    const rows = RAMP.map((c, i) => [c, i === 4 ? `${t('more than')} ${num(breaks[3])}` : (a => a === breaks[i] ? num(a) : `${num(a)} ${t('to')} ${num(breaks[i])}`)(i ? breaks[i - 1] + 1 : 1)]);
    const most = Math.max(...counts); keys = `<b>${esc(groupName())}</b><p>${t('Different plants in each square')}</p><ul>${rows.filter((r, i) => !i || breaks[i - 1] < most).map(few).join('')}</ul>`;
  }
  el.innerHTML = `<button type="button" class="fold" aria-expanded="${open}">${t('Legend')}${state.data === 'all' ? '' : ' · ' + (state.data === 'books' ? t('Books') : t('Since 2000'))}</button><div class="keys">${keys}<p class="muted">${t('Pale or empty can mean little studied, not poor.')}</p>
    ${!observations ? '' : `<div class="data" role="group" aria-label="${esc(t('Which data'))}">${[['all', t('All')], ['books', t('Books')], ['seen', t('Since 2000')]].map(([k, v]) => `<button type="button" data-data="${k}" aria-pressed="${state.data === k}">${v}</button>`).join('')}</div>`}</div>`;
}
function squareAt(ll) {
  const inRing = r => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][0] > ll.lat) !== (r[j][0] > ll.lat) && ll.lng < (r[j][1] - r[i][1]) * (ll.lat - r[i][0]) / (r[j][0] - r[i][0]) + r[i][1]) c = !c; return c; };
  const i = S.findIndex(s => Math.abs(s[3][0][0] - ll.lat) < .25 && Math.abs(s[3][0][1] - ll.lng) < .3 && inRing(s[3]));
  return i < 0 ? null : i;
}
function showSquare(s, zoom) {
  const b = L.latLngBounds(S[s][3]);
  if (zoom) map.setView(b.getCenter(), Math.max(map.getZoom(), 9), { animate: false });
  else if (PHONE.matches && map.getZoom() < 7) map.setView(b.getCenter(), 8, { animate: false });   // a finger needs bigger squares
  if (PHONE.matches) map.panInside(b.getCenter(), { paddingTopLeft: [50, 60], paddingBottomRight: [50, PEEK + 60] });
}
function showPlant(p) {
  if (!where[p].length) return;
  const b = L.latLngBounds([...where[p]].map(s => S[s][3][0]));
  map.fitBounds(b.pad(.12), { ...room(), maxZoom: 9 });
}

// --- the panel --------------------------------------------------------------------
const thumb = (f, w) => 'https://upload.wikimedia.org/wikipedia/commons/' + f.replace(/\/\d+px-([^/]+)$/, `/${w}px-$1`);
const pic = p => photos && photos[p] ? `<img src="${esc(thumb(photos[p][0], 120))}" alt="" loading="lazy" width="46" height="46">` : '<span class="nopic" aria-hidden="true">❀</span>';
const row = (p, x) => `<li><button type="button" data-plant="${p}">${pic(p)}<span><b>${esc(title(p))}</b>${common(p).length ? `<i>${esc(sci(p))}</i>` : ''}</span><small>${`${squaresN(where[p].length)}<em><i style="width:${Math.max(3, where[p].length / most * 100).toFixed(1)}%"></i></em>`}</small></button></li>`;
function sorted(list) {
  const by = { few: (a, b) => where[a].length - where[b].length, az: (a, b) => title(a).localeCompare(title(b), lang) }[state.sort] || ((a, b) => where[b].length - where[a].length);
  return [...list].sort(by);
}
const moreBtn = n => n > shown ? `<button type="button" class="btn wide-btn" id="more">${t('Show more')} (${num(n - shown)})</button>` : '';
function plantList(list) {
  // one list in one order: the first button turns it round, and the line under it says which way it runs
  const all = sorted(list), az = state.sort === 'az', up = state.sort === 'few';
  const says = az ? t('In alphabetical order') : up ? t('From the rarest to the most common in Spain') : t('From the most common to the rarest in Spain');
  return `<div class="sorts" role="group" aria-label="${esc(t('Order'))}"><span>${t('Order by')}</span><button type="button" data-sort="${!az && !up ? 'few' : 'common'}" aria-pressed="${!az}">${t('How common')} ${az ? '' : up ? '↑' : '↓'}</button><button type="button" data-sort="az" aria-pressed="${az}">${t('Name')}</button></div>
    <p class="says">${says}</p>
    <ul class="plants">${all.slice(0, shown).map(p => row(p)).join('')}</ul>${moreBtn(all.length)}`;
}
// a place has two rankings: its most common plants, and those most its own against the rest of Spain
const ranked = (list, sp) => { const own = state.rank === 'own'; return list.map(p => ({ p, ...sp.of(p) })).filter(x => own ? x.firm && x.times > 1 : x.n).sort(own ? byTimes : byPresence); };
const rankLine = (x, i, bar, main, sub) => `<li><button type="button" data-plant="${x.p}"><span class="pos">${i + 1}</span>${pic(x.p)}<span><b>${esc(title(x.p))}</b>${common(x.p).length ? `<i>${esc(sci(x.p))}</i>` : ''}${bar == null ? '' : `<em><i style="width:${Math.max(3, bar * 100).toFixed(0)}%"></i></em>`}</span><small><b class="times">${main}</b>${sub}</small></button></li>`;
const rankList = (all, line) => `<ol class="plants ranking">${all.slice(0, shown).map(line).join('')}</ol>${moreBtn(all.length)}`;
function ranking(list, sp, says, area) {
  const own = state.rank === 'own', all = ranked(list, sp), long = x => own ? Math.log(Math.min(x.times, 200)) : x.n, top = all.length && long(all[0]);
  return `<div class="ranks" role="group" aria-label="${esc(t('Which ranking'))}"><button type="button" data-rank="all" aria-pressed="${!own}">${t('The most common')}</button><button type="button" data-rank="own" aria-pressed="${own}">${t('The most typical')}</button></div>
    <p class="says">${says[+own]}${area ? ' ' + area : ''}</p>
    ${all.length ? rankList(all, (x, i) => rankLine(x, i, long(x) / top, own ? times(x.times) : pct(x.n / sp.size), area ? `${t('in')} ${num(x.n)} ${t('of')} ${num(sp.size)}` : `${num(x.n)} ${t('of')} ${squaresN(sp.size)}`)) : `<p>${t('Too few plants noted around here to tell.')}</p>`}`;
}
// walking a ranking from the card: which one it is (a square, a zone or a month) travels in the address as in=
const TOUR = {
  sq: { list: s => ranked(inSquare[s].filter(inGroup), near(s)), id: s => S[s][0], find: x => S.findIndex(s => s[0] === x), link: s => `data-square="${s}"`, name: s => `${squareName(s)} ${t('and around')}` },
  z: { list: z => ranked(P.map((_, p) => p).filter(inGroup), special(inZone(z))), id: z => Z.zones[z][0], find: x => Z ? Z.zones.findIndex(z => z[0] === x) : -1, link: z => `data-zone="${z}"`, name: z => zoneName(z) },
  m: { list: m => monthOf(m).list.filter(x => inGroup(x.p)), id: m => m + 1, find: x => +x >= 1 && +x <= 12 ? x - 1 : -1, link: m => `data-month="${m}"`, name: m => monthName(m, 'long') },
};
let walk = { key: null };
function tourList() {
  const { kind, at } = state.tour, key = [kind, at, state.rank, state.group].join();
  if (walk.key !== key || walk.w !== where) walk = { key, w: where, all: TOUR[kind].list(at) };
  return walk.all;
}
const tourHere = () => state.square != null ? { kind: 'sq', at: state.square } : state.mode === 'zones' && Z ? (state.zone != null ? { kind: 'z', at: state.zone } : { kind: 'm', at: state.month }) : null;
function step(d) {
  const all = tourList(), i = all.findIndex(x => x.p === state.plant), next = i < 0 ? all[0] : all[i + d]; if (!next) return;
  track('step'); go({ plant: next.p, tour: state.tour }, { fit: true });
}
function tourBar() {
  const { kind, at } = state.tour, all = tourList(), i = all.findIndex(x => x.p === state.plant), x = all[i], own = state.rank === 'own' || kind === 'm';
  const arrow = (d, sign, says) => { const y = i < 0 ? d > 0 && all[0] : all[i + d]; return `<button type="button" class="step" data-step="${d}" ${y ? `title="${esc(title(y.p))}"` : 'disabled'} aria-label="${esc(says + (y ? ': ' + title(y.p) : ''))}">${sign}</button>`; };
  const what = kind === 'm' ? t('What stands out in') : own ? t('The most typical of') : t('The most common in');
  return `<div class="tour">${arrow(-1, '‹', t('Previous'))}<p>${x ? `<b>${num(i + 1)}</b> ${t('of')} ${num(all.length)} · <b>${own ? times(x.times) : pct(x.n / near2(kind, at))}</b>` : t('It is not in this ranking.')}<span>${what} <button type="button" class="link" ${TOUR[kind].link(at)}>${esc(TOUR[kind].name(at))}</button></span></p>${arrow(1, '›', t('Next'))}${closeBtn()}</div>`;
}
const near2 = (kind, at) => kind === 'z' ? inZone(at).length : near(at).size;
const closeBtn = () => `<button type="button" class="unpin" data-unpin title="${esc(t('Close (Esc)'))}" aria-label="${esc(t('Close (Esc)'))}">×</button>`;
const backBtn = () => trail.length ? `<p class="back"><button type="button" class="link" id="back">‹ ${esc(trail.at(-1).name)}</button></p>` : '';
const onlyGroup = () => state.group ? ` · <button type="button" class="link" id="no-group">${t('see all the plants')}</button>` : '';

function intro() {
  const rare = where.filter(a => a.length && a.length <= FEW).length;
  return `<p class="phone">${t('Tap the map and see which plants grow there')}</p>
    <h2>${t('What grows here?')}</h2>
    <p>${t('Click a square of the map to see the plants cited in it, or look for a plant to see where it grows.')}</p>
    <p class="muted">${plantsN(where.filter(a => a.length).length)} · ${squaresN(counts.filter(Boolean).length)} · ${num(records)} ${t('citations')}${observations ? ` · ${num(observations)} ${t('observations since 2000')}` : ''}</p>
    <h3>${t('Where are…')}</h3>
    <ul class="chips">${['orchids', 'ferns', 'heaths', 'bulbs', 'oaks', 'gentians'].map(k => (g => `<li><button type="button" class="chip" data-group="${k}">${esc(g[lang === 'es' ? 1 : 2])}</button></li>`)(GROUPS.find(g => g[0] === k))).join('')}
    <li><button type="button" class="chip" data-group="few">${t('Plants of very few places')} <span class="muted">${num(rare)}</span></button></li>
    <li><button type="button" class="chip" data-group="red">${t('Threatened plants')} <span class="muted">${num(P.filter((d, p) => d[8] && where[p].length).length)}</span></button></li></ul>
    <h3>${t('Some to start with')}</h3>
    <ul class="plants">${STARTERS.map(n => P.findIndex(p => p[0] === n)).filter(p => p >= 0).map(p => row(p)).join('')}</ul>`;
}
const STARTERS = ['Digitalis purpurea', 'Quercus suber', 'Fagus sylvatica', 'Chamaerops humilis', 'Ophrys apifera', 'Echium wildpretii', 'Leontopodium nivale'];

function squareCard(s) {
  const list = inSquare[s].filter(inGroup), few = list.filter(p => where[p].length <= FEW).length, prov = S[s][2].map(i => PROV[i]).join(', ');
  return `${closeBtn()}${backBtn()}<h2>${esc(squareName(s))}</h2>
    <p class="sum"><b>${state.group ? `${num(list.length)} · ${esc(groupName())}` : plantsN(list.length)}</b> ${t('in these 10 km')}${few && state.group !== 'few' ? `, ${num(few)} ${t('of them in very few places of Spain')}` : ''} · ${esc(prov)}${onlyGroup()}</p>
    ${zoneLine(s)}
    ${list.length ? `<h3>${t('The plants of this square, in order')}</h3>` + ranking(list, near(s), [t('First those noted in more squares of the area.'), t('First those that stand out here: ×10 is ten times more present in the area than in the rest of Spain.')], `${t('The area is this square and those around it, some 50 km across:')} ${squaresN(near(s).size)}, ${t('with a line round them on the map. One square alone only says whether a plant is there or not.')}`) : `<p>${t('Nobody has noted any here.')}</p>`}${alike(s)}`;
}
function zoneLine(s) {
  const z = Z && Z.squares[s]; if (!z) return '';
  const link = i => `<button type="button" class="link" data-zone="${i}">${esc(zoneName(i))}</button>`;
  return `<p class="inzone"><i style="background:${Z.zones[z[0]][3]}"></i>${link(z[0])}${z[2] >= 43 ? `<span>· ${t('turning into')}</span>${link(z[1])}` : ''}</p>${state.mode === 'zones' && z.length > 2 ? scatterBox() : ''}`;
}
function zoneCard(z) {
  const list = inZone(z), sp = special(list), by = new Map(); for (const s of list) by.set(S[s][2][0], (by.get(S[s][2][0]) || 0) + 1);
  return `${closeBtn()}<p class="back"><button type="button" class="link" data-zone="all">‹ ${t('All the zones')}</button></p><h2><i class="dot" style="background:${Z.zones[z][3]}"></i>${esc(zoneName(z))}</h2>
    <p class="sum"><b>${squaresN(list.length)}</b> · ${[...by].sort((a, b) => b[1] - a[1]).slice(0, 4).map(x => esc(PROV[x[0]])).join(', ')}</p>
    ${ranking(P.map((_, p) => p).filter(inGroup), sp, [t('In how many of the squares of the zone each plant has been noted.'), t('How many times more present they are in this zone than in the rest of Spain.')])}
    <p><button type="button" class="btn" id="zone-table">${t('All its plants in a table')}</button></p>`;
}
function monthsCard() {
  const m = monthOf(state.month), list = m.list.filter(x => inGroup(x.p));
  return `<h2>${t('The flora month by month')}</h2>${tints()}
    <div class="year" role="group" aria-label="${esc(t('Month'))}">${effort.map((_, i) => `<button type="button" data-month="${i}" aria-pressed="${i === state.month}">${monthName(i)}</button>`).join('')}</div>
    <h3>${t('What stands out in')} ${monthName(state.month, 'long')}</h3><p class="says">${t('×3: people see it three times more that month than the rest of the plants would lead you to expect. Only plants seen often that month.')}</p>
    ${rankList(list, (x, i) => rankLine(x, i, null, times(x.times), squaresN(where[x.p].length)))}
    <p class="muted small">${t('The map adds up the plants of each square with the calendar of all of Spain: it does not measure the calendar of each place.')}</p>`;
}
function zonesCard() {
  const ends = k => `<span>${k.slice(0, 3).map(p => `<button type="button" class="link" data-plant="${p}">${esc(title(p))}</button>`).join(', ')}</span>`, [x, y] = Z.axes;
  return `<h2>${t('Zones by their plants')}</h2>${tints()}<p>${t('Nobody drew these zones: they come out of putting together the squares with similar plants.')}</p>
    <p class="says">${tintSays()}</p>${zoneList()}
    <h3>${t('The two great contrasts')}</h3><p class="says">${t('Each dot is a square. Two close dots have similar plants, even if they are far apart on the map. Touch one.')}</p>${scatterBox()}
    <ul class="facts"><li><span>${t('Dry Mediterranean')}</span>${ends(x.low)}</li><li><span>${t('Wet north')}</span>${ends(x.high)}</li><li><span>${t('Limestone')}</span>${ends(y.high)}</li><li><span>${t('Acid soils')}</span>${ends(y.low)}</li></ul>
    <p class="muted small">${t('Between them they hold')} ${x.share + y.share} % ${t('of the differences between squares (principal component analysis). The names of the ends are our reading of their plants.')}</p>`;
}
const scatterBox = () => `<div class="scatter"><span class="up">${t('Limestone')}</span><span class="down">${t('Acid soils')}</span><span class="left">${t('Dry Mediterranean')}</span><span class="right">${t('Wet north')}</span><canvas id="scatter" role="img" aria-label="${esc(t('Each dot is a square. Two close dots have similar plants, even if they are far apart on the map. Touch one.'))}"></canvas></div>`;
const PLACE = (z, w, h) => [w / 2 + z[3] / 120 * (w / 2 - 6), h / 2 - z[4] / 120 * (h / 2 - 6)];
function scatter() {
  const c = $('#scatter'); if (!c || !c.clientWidth) return;
  const w = c.clientWidth, h = c.clientHeight, k = devicePixelRatio || 1, g = c.getContext('2d'); c.width = w * k; c.height = h * k; g.scale(k, k);
  g.strokeStyle = '#d8cdd6'; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
  const its = state.plant != null ? new Set(where[state.plant]) : null;
  for (const front of its ? [0, 1] : [0]) Z.squares.forEach((z, s) => { if (!z || z.length < 4 || (its && +its.has(s) !== front)) return; const [x, y] = PLACE(z, w, h); g.globalAlpha = its ? (front ? .7 : .35) : state.zone != null && z[0] !== state.zone ? .12 : .75; g.fillStyle = its ? (front ? ONE : '#d5cbd3') : tintOf(s); g.fillRect(x - 1.5, y - 1.5, 3, 3); });
  g.globalAlpha = 1; const z = state.square != null && Z.squares[state.square];
  if (z && z.length > 2) { const [x, y] = PLACE(z, w, h); g.beginPath(); g.arc(x, y, 6, 0, 7); g.fillStyle = tintOf(state.square); g.fill(); g.lineWidth = 3; g.strokeStyle = INK; g.stroke(); }
  c.onclick = e => { const r = c.getBoundingClientRect(), X = e.clientX - r.left, Y = e.clientY - r.top; let best = 400, s = -1;
    Z.squares.forEach((z, i) => { if (!z || z.length < 3) return; const [x, y] = PLACE(z, w, h), d = (x - X) ** 2 + (y - Y) ** 2; if (d < best) { best = d; s = i; } }); if (s >= 0) go({ square: s }, { fit: PHONE.matches }); };
}
function groupCard() {
  const list = P.map((_, i) => i).filter(p => where[p].length && inGroup(p));
  return `${closeBtn()}<h2>${esc(groupName())}</h2><p class="sum">${plantsN(list.length)}. ${state.group === 'few' ? `${t('In three squares or fewer.')} ` : state.group === 'red' ? `${t('Threatened or nearly so in the world, says the Red List.')} ` : ''}${t('The darker the square, the more of them.')}</p>${plantList(list)}`;
}
// the plants whose squares look most like this one's: shared squares over squares of either
function company(p) {
  const n = where[p].length; if (n < 8) return [];
  const both = new Uint16Array(P.length); for (const s of where[p]) for (const q of inSquare[s]) both[q]++;
  return [...both.keys()].filter(q => q !== p && both[q] > 4).sort((a, b) => both[b] / (n + where[b].length - both[b]) - both[a] / (n + where[a].length - both[a])).slice(0, 6);
}
function monthsChart(m) {
  const sum = m ? m.reduce((a, b) => a + b, 0) : 0; if (sum < 20) return '';       // fewer say nothing
  const top = Math.max(...m), f = i => new Date(2001, i, 15).toLocaleDateString(lang, { month: 'long' }), best = m.indexOf(top);
  return `<h3>${t('When people see it')}</h3><div class="months" role="img" aria-label="${esc(`${t('Above all in')} ${f(best)}`)}">${m.map((n, i) => `<span title="${esc(`${f(i)}: ${num(n)}`)}"><i style="height:${(n / top * 46).toFixed(0)}px"></i>${f(i)[0].toUpperCase()}</span>`).join('')}</div>
    <p class="muted small">${t('Above all in')} ${f(best)}. ${num(sum)} ${t('observations with a date, all over Spain')}</p>`;
}
function plantCard(p) {
  const d = P[p], n = where[p].length, others = common(p).slice(1), ph = photos && photos[p], by = new Map();
  for (const s of where[p]) { const k = S[s][2][0]; by.set(k, (by.get(k) || 0) + 1); }
  const provs = [...by].sort((a, b) => b[1] - a[1]), wiki = [['es', d[4]], ['en', d[5]]].filter(w => w[1]).sort(a => a[0] === lang ? -1 : 1)[0];
  const pages = `<p class="links">${wiki ? `<a href="https://${wiki[0]}.wikipedia.org/wiki/${encodeURIComponent(wiki[1])}" target="_blank" rel="noopener">Wikipedia${wiki[0] !== lang ? ` (${wiki[0]})` : ''}</a> · ` : ''}<a href="https://www.gbif.org/species/search?q=${encodeURIComponent(sci(p))}" target="_blank" rel="noopener">GBIF</a></p>`;
  const mates = company(p);
  return `${state.tour ? tourBar() : closeBtn() + backBtn()}<h2>${esc(title(p))}</h2>
    ${state.mode === 'table' ? `<p class="back"><button type="button" class="btn" id="on-map">${t('See it on the map')}</button></p>` : ''}<p class="sum">${common(p).length ? `<i>${esc(sci(p))}</i> · ` : ''}<b>${squaresN(n)}</b>${!n ? '' : n <= 3 ? `: ${esc([...where[p]].map(s => squareName(s)).join('; '))}` : `, ${provs.length === 1 ? `${t('all in')} ${esc(PROV[provs[0][0]])}` : `${t('above all in')} ${esc(PROV[provs[0][0]])}`}`}</p>
    ${ph ? `<figure><a href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(ph[1].replace(/ /g, '_'))}" target="_blank" rel="noopener"><img src="${esc(thumb(ph[0], 500))}" alt="${esc(sci(p))}"></a><figcaption>${ph[2] ? esc(ph[2]) + ', ' : ''}${ph[4] ? `<a href="${esc(ph[4])}" target="_blank" rel="noopener license">${esc(ph[3])}</a>` : esc(ph[3])}, Wikimedia Commons</figcaption></figure>` : `<p class="muted">${t('No free photo of this plant yet.')}</p>`}
    ${d[8] ? `<p class="risk"><b>${riskName(d[8])}</b> ${t('in the world, says the Red List')}</p>` : ''}
    ${plantSays(p)}
    ${monthsChart(d[9])}
    <ul class="facts">
      <li><span>${t('In books')}</span><span>${squaresN(books[p].length)}</span></li>
      ${!observations ? '' : `<li><span>${t('Seen since 2000')}</span><span>${squaresN(seen[p].length)}${(k => k && books[p].length ? `, ${num(k)} ${t('of them not in the books')}` : '')(((b) => [...seen[p]].filter(s => !b.has(s)).length)(new Set(books[p])))}</span></li>`}
      ${d[10] ? `<li><span>${t('Doubtful')}</span><span>${d[10].map(s => `<button type="button" class="link" data-square="${s}">${esc(squareName(s))}</button>`).join('; ')}: ${t('only in books and more than 250 km from the rest. It may be an old name of another plant, or a mistake.')}</span></li>` : ''}
      ${others.length ? `<li><span>${t('Also called')}</span><span>${esc(others.join(', '))}</span></li>` : ''}
      <li><span>${t('Family')}</span><span>${esc(FAM[d[1]])}${groupOf(p) >= 0 ? ` · <button type="button" class="link" data-group="${GROUPS[groupOf(p)][0]}">${esc(GROUPS[groupOf(p)][lang === 'es' ? 1 : 2])}</button>` : ''}</span></li>
      ${d[7] ? `<li><span>${t('Name accepted today')}</span><span><i>${esc(d[7])}</i></span></li>` : ''}
      ${d[6].length ? `<li><span>${t('Subspecies cited')}</span><span><i>${esc(d[6].join(', '))}</i></span></li>` : ''}
    </ul>${pages}
    ${provs.length > 1 ? `<h3>${t('By province')}</h3><ul class="bars">${provs.slice(0, 8).map(([k, c]) => `<li><span>${esc(PROV[k])}</span><i style="width:${(c / provs[0][1] * 45).toFixed(1)}%"></i><small>${num(c)}</small></li>`).join('')}</ul><p class="muted small">${t('Squares with a citation')}${provs.length > 8 ? `, ${t('and')} ${num(provs.length - 8)} ${t('more provinces')}` : ''}</p>` : ''}
    ${mates.length ? `<h3>${t('Usually in the same places')}</h3><ul class="plants">${mates.map(p => row(p)).join('')}</ul>` : ''}
    <p><button type="button" class="link" data-suggest="${esc(sci(p))}">${t('Suggest a correction')}</button></p>`;
}

// --- the table: the same plants, one per row, every heading an order ---------------
const ALL_COLUMNS = [['name', () => t('Plant')], ['family', () => t('Family')], ['n', () => t('Squares')], ['lq', () => t('Characteristic')], ['seen', () => t('Since 2000')], ['month', () => t('Month')], ['risk', () => t('Threat')]];
let COLUMNS = ALL_COLUMNS;
const RISK = { CR: 0, EN: 1, VU: 2, NT: 3 }, riskName = k => ({ CR: t('Critically endangered'), EN: t('Endangered'), VU: t('Vulnerable'), NT: t('Near threatened') }[k] || '');
const bestMonth = p => { const m = P[p][9]; return m && m.reduce((a, b) => a + b, 0) >= 20 ? m.indexOf(Math.max(...m)) : -1; };
const monthName = (i, how = 'short') => new Date(2001, i, 15).toLocaleDateString(lang, { month: how });
let tshown = 100, trows = [];
function table() {
  const on = state.mode === 'table'; $('#table').hidden = !on; $('main').dataset.view = state.mode;
  for (const b of document.querySelectorAll('#mode button')) b.setAttribute('aria-pressed', String(b.dataset.mode === state.mode));
  if (!on) return;
  const pi = PROV.indexOf(state.prov), zi = state.prov.startsWith('z:') && Z ? Z.zones.findIndex(z => 'z:' + z[0] === state.prov) : -1, inside = pi < 0 && zi < 0 ? null : S.map((s, i) => zi < 0 ? s[2].includes(pi) : !!Z.squares[i] && Z.squares[i][0] === zi);
  const sp = inside && special(inside.flatMap((v, i) => v ? [i] : [])); $('#table').classList.toggle('region', !!sp);
  if (!sp && state.by === 'lq') state.by = 'n'; const cols = COLUMNS.filter(c => c[0] !== 'lq' || sp);
  const number = list => inside ? list.reduce((n, s) => n + inside[s], 0) : list.length;
  trows = P.map((_, p) => p).filter(inGroup).map(p => ({ p, n: number(where[p]), seen: number(seen[p]), odd: !!inside && !!P[p][10] && [...where[p]].every(s => !inside[s] || P[p][10].includes(s)) })).filter(r => r.n);
  // each order runs its natural way first: the most squares, January, the most threatened, A to Z; what has no datum goes last
  const order = { name: (a, b) => title(a.p).localeCompare(title(b.p), lang), family: (a, b) => FAM[P[a.p][1]].localeCompare(FAM[P[b.p][1]]) || b.n - a.n, n: (a, b) => b.n - a.n, seen: (a, b) => b.seen - a.seen || b.n - a.n,
    month: (a, b) => a.m - b.m || b.n - a.n, risk: (a, b) => a.r - b.r || a.n - b.n, lq: (a, b) => byTimes(a.lq, b.lq) }[state.by], none = r => state.by === 'month' ? r.m < 0 : state.by === 'risk' ? r.r == null : false;
  for (const r of trows) { r.m = bestMonth(r.p); r.r = RISK[P[r.p][8]]; r.lq = sp && { p: r.p, ...sp.of(r.p) }; }
  trows.sort((a, b) => none(a) - none(b) || (state.turned ? -1 : 1) * order(a, b));
  $('#prov').innerHTML = `<option value="">${t('All Spain')}</option>${Z ? `<optgroup label="${esc(t('Zones'))}">${Z.zones.map((z, i) => `<option value="z:${z[0]}"${i === zi ? ' selected' : ''}>${esc(zoneName(i))}</option>`).join('')}</optgroup>` : ''}<optgroup label="${esc(t('Provinces'))}">` + [...PROV].sort((a, b) => a.localeCompare(b, 'es')).map(p => `<option${p === state.prov ? ' selected' : ''}>${esc(p)}</option>`).join('') + '</optgroup>';
  $('#prov').classList.toggle('on', !!state.prov);
  $('#tcount').innerHTML = `<b>${plantsN(trows.length)}</b>${state.group ? ' · ' + esc(groupName()) : ''}${state.data === 'all' ? '' : ' · ' + (state.data === 'books' ? t('Books') : t('Since 2000'))}`;
  $('#thead').innerHTML = `<tr>${cols.map(([k, f]) => `<th class="c-${k}" aria-sort="${state.by !== k ? 'none' : (['n', 'seen', 'lq'].includes(k) !== state.turned) ? 'descending' : 'ascending'}"><button type="button" data-by="${k}">${f()}<span aria-hidden="true">${state.by === k ? (['n', 'seen', 'lq'].includes(k) !== state.turned ? ' ↓' : ' ↑') : ''}</span></button></th>`).join('')}</tr>`;
  tbody();
}
function tbody() {
  $('#tbody').innerHTML = trows.slice(0, tshown).map(({ p, n, seen, m, odd, lq }) => `<tr data-plant="${p}" class="${p === state.plant ? 'on' : ''}"><td class="c-name"><div>${pic(p)}<span><button type="button" class="name">${esc(title(p))}</button>${common(p).length ? `<i>${esc(sci(p))}</i>` : ''}${P[p][8] ? `<small class="red">${riskName(P[p][8])}</small>` : ''}${odd ? `<small class="odd">${t('doubtful here')}</small>` : ''}</span></div></td>
    <td class="c-family">${esc(FAM[P[p][1]])}</td><td class="c-n">${num(n)}</td>${lq ? `<td class="c-lq">${times(lq.times)}</td>` : ''}${observations ? `<td class="c-seen">${seen ? num(seen) : ''}</td>` : ''}<td class="c-month">${m < 0 ? '' : monthName(m)}</td><td class="c-risk">${riskName(P[p][8])}</td></tr>`).join('');
  const left = trows.length - tshown; $('#tmore').hidden = left <= 0; $('#tmore').textContent = `${t('Show more')} (${num(left)})`;
}

// --- on a phone the panel is a sheet over the map, as in the drop map ----------------
const sheet = {
  el: $('#detail'), key: null,
  set(s) { this.el.dataset.sheet = s; this.el.style.height = ''; if (s === 'peek') this.el.scrollTop = 0; $('#sheet-handle').setAttribute('aria-expanded', String(s !== 'peek')); },
  sync() {
    const kind = state.plant != null ? 'plant' : state.square != null ? 'square'  : state.mode === 'zones' && Z ? (state.zone != null ? 'zone' : 'zones') : state.group ? 'group' : 'intro', key = kind + (state.plant ?? '') + (kind === 'square' ? state.square : '') + (kind === 'zone' ? state.zone : '') + state.group;
    if (key === this.key) return;
    const el = this.el, on = !!state.tour;
    if (on && !this.on) this.left = { key: this.key, size: el.dataset.sheet, top: el.scrollTop, shown };      // the ranking as it was left, to come back to it
    const again = this.on && !on && this.left.key === key, walking = this.on && on;
    this.key = key; this.on = on; el.dataset.kind = kind; shown = again ? this.left.shown : 60;
    if (again) { this.set(this.left.size || 'peek'); this.top = this.left.top; } else { el.scrollTop = 0; if (!walking) this.set('peek'); }
  },
};
{
  const el = sheet.el, handle = $('#sheet-handle'), toggle = () => sheet.set(el.dataset.sheet === 'peek' ? 'half' : 'peek');
  let from = null;
  el.addEventListener('pointerdown', e => {
    if (!PHONE.matches || el.dataset.kind === 'intro' || !(e.target === handle || el.dataset.sheet === 'peek')) return;
    from = { y: e.clientY, h: el.offsetHeight, moved: false, on: e.target };
  });
  document.addEventListener('pointermove', e => {
    if (!from) return; const dy = from.y - e.clientY;
    if (!from.moved && Math.abs(dy) < 6) return;
    if (!from.moved) { from.moved = true; el.classList.add('dragging'); }
    el.style.height = Math.max(60, Math.min(el.parentElement.offsetHeight, from.h + dy)) + 'px';
  });
  const drop = e => {
    if (!from) return; const f = from; from = null; el.classList.remove('dragging');
    if (f.moved) { const all = el.parentElement.offsetHeight, h = el.offsetHeight, up = h > f.h; sheet.set(h > all * .7 ? (up ? 'full' : 'half') : h > (up ? 170 : all * .4) ? 'half' : 'peek'); }
    else if (e.type === 'pointerup' && (f.on === handle || !f.on.closest('button, a'))) toggle();
  };
  document.addEventListener('pointerup', drop); document.addEventListener('pointercancel', drop);
  handle.addEventListener('click', e => { if (e.detail === 0) toggle(); });
}
function render() {
  sheet.sync(); table();
  $('#detail-body').innerHTML = state.plant != null ? plantCard(state.plant) : state.square != null ? squareCard(state.square) : state.mode === 'zones' && Z ? (state.zone != null ? zoneCard(state.zone) : state.tint === 'months' ? monthsCard() : zonesCard()) : state.group ? groupCard() : intro(); scatter(); if (sheet.top != null) { sheet.el.scrollTop = sheet.top; sheet.top = null; }
  const sel = $('#group');
  sel.innerHTML = `<option value="">${PHONE.matches ? t('All') : t('All the plants')}</option><option value="few">${t('Plants of very few places')}</option><option value="red">${t('Threatened plants')}</option>` + GROUPS.map(g => `<option value="${g[0]}">${esc(g[lang === 'es' ? 1 : 2])}</option>`).join('');
  sel.value = state.group; sel.classList.toggle('on', !!state.group);
}

// --- going from one thing to another, with a way back ------------------------------
let trail = [];
const here = () => ({ plant: state.plant, square: state.square, town: state.town, tour: state.tour, name: state.plant != null ? title(state.plant) : squareName(state.square) });
function go(next, { push = true, fit = false, keep = false } = {}) {
  if (keep && (state.plant != null || state.square != null)) trail.push(here()); else if (!keep) trail = [];
  const g = state.group; Object.assign(state, { plant: null, square: null, town: null, tour: null }, next);
  if (g !== state.group) count();
  $('#hover').hidden = true; render(); paint(); writeUrl(push);
  if (fit && state.plant != null) showPlant(state.plant);
  if (fit && state.plant == null && state.square != null) showSquare(state.square, fit === 'zoom');
}
function back() { const b = trail.pop(); if (!b) return; const rest = trail; go({ plant: b.plant, square: b.square, town: b.town, tour: b.tour }, { fit: true }); trail = rest; render(); }
function close() { if (state.plant != null || state.square != null) go({}); else if (state.mode === 'zones' && state.zone != null) go({ zone: null }); else if (state.group) go({ group: '' }); }

function setMode(m) {
  if (m === state.mode) return; state.mode = m; track('view-' + m); render(); paint(); writeUrl(true);
  if (m !== 'table') { map.invalidateSize({ animate: false }); if (state.plant != null) showPlant(state.plant); }
}
function writeUrl(push) {
  const q = new URLSearchParams();
  if (state.plant != null) q.set('p', slug(state.plant)); if (state.square != null) q.set('sq', S[state.square][0]); if (state.group) q.set('g', state.group); if (state.data !== 'all') q.set('d', state.data); if (state.tour) q.set('in', `${state.tour.kind}:${TOUR[state.tour.kind].id(state.tour.at)}`); if (state.rank === 'all' && (state.square != null || state.zone != null || state.tour)) q.set('rank', 'all');
  if (state.mode === 'table') { q.set('view', 'table'); if (state.prov) q.set('prov', state.prov); if (state.by !== 'n' || state.turned) q.set('by', state.by + (state.turned ? '-' : '')); }
  if (state.mode === 'zones') { q.set('view', 'stats'); if (state.tint === 'months') q.set('m', state.month + 1); if (state.zone != null) q.set('z', Z.zones[state.zone][0]); if (state.tint !== 'zones') q.set('tint', state.tint); }
  const c = map.getCenter(); if (state.moved) q.set('v', `${c.lat.toFixed(2)},${c.lng.toFixed(2)},${map.getZoom()}`);
  if (chosen()) q.set('lang', lang);
  const url = location.pathname + (String(q) ? '?' + String(q).replace(/%2C/g, ',').replace(/%3A/g, ':') : '');
  if (url !== location.pathname + location.search) history[push ? 'pushState' : 'replaceState'](null, '', url);
}
function readUrl() {
  const q = new URLSearchParams(location.search), p = (q.get('p') || '').replace('-', ' '), i = p ? P.findIndex(x => x[0] === p) : -1, s = S.findIndex(x => x[0] === q.get('sq')), g = q.get('g');
  state.plant = i < 0 ? null : i; state.square = s < 0 ? null : s; state.group = g === 'few' || g === 'red' || GROUPS.some(x => x[0] === g) ? g : '';
  state.mode = q.get('view') === 'table' ? 'table' : ['stats', 'zones'].includes(q.get('view')) && Z ? 'zones' : 'map'; const pr = q.get('prov') || ''; state.prov = PROV.includes(pr) || (Z && Z.zones.some(z => 'z:' + z[0] === pr)) ? pr : '';
  const zi = Z ? Z.zones.findIndex(z => z[0] === q.get('z')) : -1; state.zone = zi < 0 ? null : zi; state.tint = ['blend', 'border', 'months'].includes(q.get('tint')) ? q.get('tint') : 'zones'; if (+q.get('m') >= 1 && +q.get('m') <= 12) state.month = q.get('m') - 1;
  state.rank = q.get('rank') === 'all' ? 'all' : 'own';
  const [kind, id] = (q.get('in') || '').split(':'), at = state.plant != null && Object.hasOwn(TOUR, kind) ? TOUR[kind].find(id) : -1; state.tour = at < 0 || (kind === 'z' && !Z) ? null : { kind, at };
  const by = q.get('by') || 'n'; state.turned = by.endsWith('-'); state.by = COLUMNS.some(c => c[0] === by.replace('-', '')) ? by.replace('-', '') : 'n';
  const was = state.data; state.data = observations && ['books', 'seen'].includes(q.get('d')) ? q.get('d') : 'all'; if (was !== state.data && where) use();
  const v = (q.get('v') || '').split(',').map(Number); state.view = v.length === 3 && v.every(Number.isFinite) ? v : null;
}

// --- the search box: plants by any of their names, and towns ------------------------
let index, hits = [], at = -1;
function search(text) {
  const q = fold(text.trim()); if (q.length < 2) return [];
  index ??= { plants: P.map((d, i) => [i, [...new Set([...(lang === 'es' ? [...d[2], ...d[3]] : [...d[3], ...d[2]]), d[0], ...(d[7] ? [d[7]] : [])])].map(n => [fold(n), n])]), towns: places.map((p, i) => [i, fold(p[0])]) };
  const rank = n => n === q ? 0 : n.startsWith(q) ? 1 : n.includes(' ' + q) ? 2 : n.includes('/' + q) ? 2 : q.length > 3 && n.includes(q) ? 4 : 9, pl = [], tw = [];
  for (const [i, names] of index.plants) { let best = 9, by; names.forEach(([f, n], k) => { const r = rank(f) + (k ? .5 : 0); if (r < best) { best = r; by = n; } }); if (best < 9) pl.push([best, -where[i].length, i, by]); }
  for (const [i, f] of index.towns) { const r = rank(f); if (r < 9) tw.push([r, f.length, i]); }
  const order = (a, b) => a[0] - b[0] || a[1] - b[1]; pl.sort(order); tw.sort(order);
  const T = tw.slice(0, 4).map(x => ({ town: x[2], r: x[0] })), out = pl.slice(0, 8).map(x => ({ plant: x[2], by: x[3], r: x[0] }));
  return T.length && T[0].r === 0 && !(out[0]?.r === 0) ? [...T, ...out] : [...out, ...T];
}
function drawHits() {
  const ul = $('#hits'), q = $('#q'), text = q.value.trim(); hits = search(text); at = -1;
  ul.innerHTML = hits.map((h, i) => h.plant != null ? `<li role="option" id="h${i}" data-h="${i}">${pic(h.plant)}<span><b>${esc(title(h.plant))}</b><i>${esc(fold(h.by) !== fold(title(h.plant)) && h.by !== sci(h.plant) ? `${h.by} · ${sci(h.plant)}` : sci(h.plant))}</i></span></li>`
    : `<li role="option" id="h${i}" data-h="${i}"><span class="nopic" aria-hidden="true">📍</span><span><b>${esc(places[h.town][0])}</b><i>${esc(PROV[places[h.town][1]])}</i></span></li>`).join('')
    || (text.length > 1 ? `<li class="none">${t('No plant or town with that name')}</li>` : '');
  ul.hidden = text.length < 2; q.setAttribute('aria-expanded', String(!ul.hidden));
}
function pick(h) {
  if (!h) return; const q = $('#q'); q.value = ''; drawHits(); q.blur();
  setTimeout(() => {                                         // once the phone keyboard has gone and the map has its size back
    map.invalidateSize({ animate: false });
    if (h.plant != null) return go({ plant: h.plant }, { fit: true });
    const p = places[h.town]; state.mode = 'map'; if (p[2] >= 0) go({ square: p[2], town: p[0] }, { fit: 'zoom' }); else { map.setView([p[3], p[4]], 9); say(t('No plant has been cited in that square.')); }
  }, PHONE.matches ? 120 : 0);
}
function say(text) { const h = $('#hover'); h.textContent = text; h.style.left = '12px'; h.style.top = PHONE.matches ? '56px' : '12px'; h.hidden = false; clearTimeout(say.t); say.t = setTimeout(() => { h.hidden = true; }, 4500); }

function events() {
  const q = $('#q');
  q.addEventListener('input', () => { if (places) drawHits(); });
  q.addEventListener('focus', () => { if (q.value) drawHits(); });
  q.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); q.value = ''; drawHits(); q.blur(); }
    if (e.key === 'Enter') { e.preventDefault(); pick(hits[Math.max(0, at)]); }
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && hits.length) {
      e.preventDefault(); at = (at + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length;
      document.querySelectorAll('#hits li').forEach((li, i) => { li.classList.toggle('at', i === at); li.setAttribute('aria-selected', String(i === at)); if (i === at) li.scrollIntoView({ block: 'nearest' }); });
      q.setAttribute('aria-activedescendant', 'h' + at);
    }
  });
  $('#hits').addEventListener('pointerdown', e => e.preventDefault());     // the field keeps the focus until the choice is made
  $('#hits').addEventListener('click', e => { const li = e.target.closest('[data-h]'); if (li) pick(hits[+li.dataset.h]); });
  q.addEventListener('blur', () => { $('#hits').hidden = true; q.setAttribute('aria-expanded', 'false'); });
  $('#q-cancel').addEventListener('pointerdown', e => { e.preventDefault(); q.value = ''; q.blur(); });
  $('#group').addEventListener('change', e => { track('filter'); go({ group: e.target.value, square: e.target.value ? null : state.square }); });
  $('#prov').addEventListener('change', e => { track('filter'); state.prov = e.target.value; tshown = 100; state.turned = false; state.by = state.prov ? 'lq' : 'n'; table(); $('.twrap').scrollTop = 0; writeUrl(); });
  $('#locate').addEventListener('click', () => {
    track('locate'); if (!navigator.geolocation) return say(t('This browser does not give your position.'));
    navigator.geolocation.getCurrentPosition(g => { const ll = { lat: g.coords.latitude, lng: g.coords.longitude }, s = squareAt(ll); state.mode = 'map'; if (s != null) go({ square: s }, { fit: 'zoom' }); else say(t('You are outside the squares of this map.')); },
      () => say(t('Your position could not be read. Check the permission of the browser.')), { timeout: 12000, maximumAge: 60000 });
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-plant], [data-group], [data-sort], [data-data], #mode button, [data-by], [data-zone], [data-tint], [data-month], [data-rank], [data-step], #zone-table, [data-square], #tmore, #on-map, [data-unpin], #more, #back, #no-group, .fold');
    if (!b) return;
    if (b.dataset.mode && b.tagName === 'BUTTON') setMode(b.dataset.mode);
    else if (b.dataset.by) { state.turned = state.by === b.dataset.by && !state.turned; state.by = b.dataset.by; tshown = 100; table(); $('.twrap').scrollTop = 0; writeUrl(); }
    else if (b.dataset.zone) { const z = b.dataset.zone === 'all' || +b.dataset.zone === state.zone && state.square == null && state.plant == null ? null : +b.dataset.zone; track('filter'); if (state.mode !== 'zones') { state.mode = 'zones'; } go({ zone: z }); map.invalidateSize({ animate: false }); }
    else if (b.dataset.step) { const d = b.dataset.step; step(+d); document.querySelector(`.tour [data-step="${d}"]:enabled`)?.focus({ preventScroll: true }); }
    else if (b.dataset.month && state.plant != null) { state.mode = 'zones'; state.tint = 'months'; state.month = +b.dataset.month; go({ zone: null }); map.invalidateSize({ animate: false }); }
    else if (b.dataset.month) { state.month = +b.dataset.month; shown = 60; track('filter'); render(); paint(); writeUrl(); }
    else if (b.dataset.tint) { state.tint = b.dataset.tint; shown = 60; if (state.tint === 'months') state.zone = null; track('filter'); render(); paint(); writeUrl(); }
    else if (b.id === 'zone-table') { state.prov = 'z:' + Z.zones[state.zone][0]; state.by = 'lq'; state.turned = false; tshown = 100; setMode('table'); }
    else if (b.id === 'tmore') { tshown += 200; tbody(); }
    else if (b.id === 'on-map') setMode('map');
    else if (b.dataset.square) go({ square: +b.dataset.square });
    else if (b.dataset.plant && b.tagName === 'TR') { track('card'); go({ plant: +b.dataset.plant }); }
    else if (b.dataset.plant) { track('card'); const tour = b.closest('.ranking') && tourHere(); go({ plant: +b.dataset.plant, tour }, { fit: true, keep: true }); }
    else if (b.dataset.group) { track('filter'); go({ group: b.dataset.group }); }
    else if (b.dataset.data) { track('filter'); state.data = b.dataset.data; use(); render(); paint(); writeUrl(true); }
    else if (b.dataset.rank) { state.rank = b.dataset.rank; shown = 60; track('filter'); render(); writeUrl(); }
    else if (b.dataset.sort) { state.sort = b.dataset.sort; shown = 60; render(); }
    else if (b.id === 'more') { shown += 120; render(); }
    else if (b.id === 'back') back();
    else if (b.id === 'no-group') go({ group: '', square: state.square, town: state.town });
    else if (b.classList.contains('fold')) { const o = $('#legend').classList.toggle('open'); b.setAttribute('aria-expanded', String(o)); }
    else close();
  });
  document.addEventListener('pointerdown', e => { if (PHONE.matches && !e.target.closest('#legend')) $('#legend').classList.remove('open'); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('dialog[open]')) close(); });
  document.addEventListener('keydown', e => {                 // the arrows of the keyboard also walk it, unless they are moving the map or the cursor
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d || !state.tour || state.plant == null || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey || e.target.closest?.('input, select, #map, dialog')) return;
    e.preventDefault(); step(d);
  });
  addEventListener('popstate', () => { const g = state.group; readUrl(); trail = []; if (g !== state.group) count(); render(); paint(); if (state.view) map.setView(state.view.slice(0, 2), state.view[2], { animate: false }); });
  for (const b of document.querySelectorAll('[data-lang]')) b.addEventListener('click', () => { setLang(b.dataset.lang); index = null; stamp(); about(); render(); legend(); writeUrl(); });
  $('.brand').addEventListener('click', e => { e.preventDefault(); history.replaceState(null, '', location.pathname); location.reload(); });
  const box = $('#about');
  $('#open-about').addEventListener('click', () => box.showModal());
  box.addEventListener('click', e => { const r = box.getBoundingClientRect(), out = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom; if ((e.target === box && out) || e.target.closest('[data-close], [data-suggest]')) box.close(); });
  const panel = $('#detail'), grip = $('#detail-grip');
  try { const w = +localStorage.getItem('plantas.panel'); if (w > 240) panel.style.width = w + 'px'; } catch {}
  grip.addEventListener('pointerdown', e => {
    grip.setPointerCapture(e.pointerId); const move = ev => { panel.style.width = Math.max(280, Math.min(innerWidth - 220, innerWidth - ev.clientX)) + 'px'; map.invalidateSize(); };
    grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', () => { grip.removeEventListener('pointermove', move); try { localStorage.setItem('plantas.panel', parseInt(panel.style.width)); } catch {} }, { once: true });
  });
}
function stamp() { $('#build').textContent = `v${DATA_V}${BUILD_AT ? ' · ' + BUILD_AT : ''}`; }
function about() {
  const a = (u, x) => `<a href="${u}" target="_blank" rel="noopener">${x}</a>`;
  $('#sources').innerHTML = `<li><b>${t('Plants and squares')}</b>: Medina Domingo L, Aedo Pérez C (2021). ${a('https://doi.org/10.15468/4wnutv', 'Anthos. Sistema de Información de las Plantas de España')}. Real Jardín Botánico (CSIC), ${t('version')} 1.19, ${t('through')} GBIF. ${a('https://creativecommons.org/licenses/by-nc/4.0/', 'CC BY-NC 4.0')}. ${t('Adapted here: joined into squares of 10 km.')}</li>
    <li><b>${t('Vegetation')}</b>: Font X et al. ${a('https://www.gbif.org/dataset/d4aa2255-f927-4220-af22-2958298733b7', 'SIVIM, Sistema de Información de la Vegetación Ibérica y Macaronésica')} (2023), CC BY-NC 4.0</li>
    <li><b>${observations ? t('Seen since 2000') : t('When people see it')}</b>: ${a('https://www.gbif.org/dataset/50c9509d-22c7-4a22-a47d-8c48425ef4a7', 'iNaturalist')} (CC BY-NC), ${a('https://www.gbif.org/dataset/8a863029-f435-446a-821e-275f4f641165', 'Observation.org')} (CC BY-NC), ${a('https://www.gbif.org/dataset/7a3679ef-5582-4aaa-81f0-8c2545cafc81', 'Pl@ntNet')} (CC BY), ${t('through')} GBIF, 2026-12-23</li>
    <li><b>${t('Threat')}</b>: ${a('https://www.iucnredlist.org', 'IUCN Red List')}, ${t('through')} GBIF</li>
    <li><b>${t('Common names and pages')}</b>: ${a('https://www.wikidata.org', 'Wikidata')} (CC0)</li><li><b>${t('Photos')}</b>: ${a('https://commons.wikimedia.org', 'Wikimedia Commons')}, ${t('each with its author and licence')}</li><li><b>${t('Towns')}</b>: INE, GISCO (Eurostat), Wikidata</li>`;
  const sister = (f, n, w) => `<li><a href="https://victorelvira.github.io/projects/${f}.html?lang=${lang}" data-goatcounter-click="plantas/series-${f}">${n}</a>: ${w}</li>`;
  $('#sisters').innerHTML = sister('iberian_rivers', t('Where does each drop go in the Iberian Peninsula?'), t('every point, followed downhill to the sea')) + sister('bosques', t('Forests'), t('which tree grows where in the Basque Country and Cantabria')) + sister('cuevas', t('Hollow Cantabria'), t('the rock that dissolves, the caves and the animals that live in the dark'));
  $('#about-build').textContent = $('#build').textContent;
}

async function main() {
  applyStatic(); stamp(); about();
  map = L.map('map', { minZoom: 4, zoomSnap: .5, ...(PHONE.matches ? { maxBounds: [[22, -30], [50, 14]], maxBoundsViscosity: .9 } : {}) }).setView([40.1, -3.6], PHONE.matches ? 5 : 6);
  const home = () => map.fitBounds([[35.9, -9.4], [43.9, 4.4]], { ...(PHONE.matches ? { paddingTopLeft: [4, 4], paddingBottomRight: [4, 60] } : {}), animate: false });
  home();
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 14, className: 'grey', attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
  map.createPane('mark').style.zIndex = 450; map.getPane('mark').style.pointerEvents = 'none';
  $('#detail-body').innerHTML = `<p class="phone">${t('Loading the plants…')}</p><p class="muted">${t('Loading the plants…')}</p>`;
  let plants, squares, bin, bin2;
  try { [plants, squares, bin, bin2, places, Z] = await Promise.all([load('plants.json'), load('squares.json'), load('where.bin', 'arrayBuffer'), load('seen.bin', 'arrayBuffer'), load('places.json'), load('zones.json').catch(() => null)]); }
  catch (err) { const m = t('The data could not be loaded. Check your connection and reload the page.'); $('#detail-body').innerHTML = `<p class="phone">${m}</p><p>${m}</p>`; throw err; }
  P = plants.plants; FAM = plants.families; GROUPS = plants.groups; GROUP_OF = plants.group_of; records = plants.records; observations = plants.observations; COLUMNS = ALL_COLUMNS.filter(c => c[0] !== 'seen' || observations); document.body.classList.toggle('no-recent', !observations); S = squares.squares; PROV = squares.provinces;
  spots = S.map(s => [0, 1].map(k => s[3].reduce((n, p) => n + p[k], 0) / s[3].length)); $('#mode [data-mode=zones]').hidden = !Z;
  books = unpack(bin); seen = unpack(bin2);
  const canvas = L.canvas({ padding: .3 }); polys = S.map(s => L.polygon(s[3], { renderer: canvas, interactive: false, weight: .6 }).addTo(map));
  readUrl(); use(); events(); render(); paint();
  if (state.view) map.setView(state.view.slice(0, 2), state.view[2], { animate: false }); else if (state.plant != null) showPlant(state.plant); else if (state.square != null) showSquare(state.square, true);
  map.on('click', e => { const s = squareAt(e.latlng); if (s == null) { if (state.square != null || state.plant != null) close(); else say(t('No plant has been cited in that square.')); return; }
    track('map-square'); go({ square: s }, { fit: PHONE.matches, keep: state.plant != null }); });
  map.on('dragend zoomend', () => { state.moved = true; writeUrl(); });
  let last = null;
  map.on('mousemove', e => {
    if (PHONE.matches) return; const s = squareAt(e.latlng), h = $('#hover'); last = s; map.getContainer().classList.toggle('on', s != null);
    if (s == null) { h.hidden = true; return; }
    h.innerHTML = `<b>${esc(squareName(s))}</b><br>${state.plant != null ? (where[state.plant].includes(s) ? (state.data === 'all' && observations && !seen[state.plant].includes(s) ? t('only in books') : state.data === 'books' || !observations ? t('in books') : t('seen since 2000')) : t('no data')) : state.mode === 'zones' && Z && Z.squares[s] ? (state.tint === 'months' ? (v => v == null ? t('too little data') : `${pct(v)} ${t('of its plants in season')}`)(monthOf(state.month).share[s]) : esc(zoneName(Z.squares[s][0]))) : plantsN(counts[s])}`;
    h.style.left = Math.min(e.containerPoint.x + 14, map.getSize().x - 190) + 'px'; h.style.top = (e.containerPoint.y + 14) + 'px'; h.hidden = false;
  });
  map.on('mouseout', () => { $('#hover').hidden = true; });
  photos = await load('photos.json').catch(() => null); if (photos) render();   // after the map: nobody waits for them
}
main();
