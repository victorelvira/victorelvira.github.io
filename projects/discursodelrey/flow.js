// Every sentence is a square, and the scroll moves them: one heap, the two kings, where each message ends, the 52 messages, their topics, the topics heaped up, each king, one topic alone.
// The state is a number from 0 to 8 that comes from the scroll; between two whole numbers the squares are on their way.
// It draws on a canvas because there are 2,685 of them, twice when each one is split between its two topics.
import { t } from './i18n.js?v=0.19.0';

const STEPS = 9, phase = step => Math.max(0, step - 2),      // the first three steps are the same block: grey, by king, cut into messages
   HOLD = .3, small = () => innerWidth <= 760, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = x => x * x * (3 - 2 * x);
const brief = () => small() || size.W < 1060;       // a narrow gap on a wide screen, as beside an open speech: shorter labels
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const ORDER = [4, 0, 2, 1, 3, 5, -2];              // the topics from the most said to the least; the greetings at the end
let c, root, canvas, pen, parts = [], size = { W: 0, H: 0 }, places = [], colors = {}, at = 0, shown = -1, seen = null, blend = null, frame = 0, over = null, playing = 0, later = 0, keep = () => {};
const opt = { two: false, count: false, topic: 0 };

// --- the squares and what they add up to --------------------------------------------
function build() {
  parts = [];
  c.data.messages.forEach((m, i) => c.pieces(m).forEach(s => {
    const both = s.second >= 0 && s.share > 0, first = both ? s.share / (s.share + s.share2) : 1, luck = Math.abs(Math.sin((i + 1) * 12.9898 + (s.k + 1) * 78.233) * 43758.5453) % 1;
    parts.push({ i, k: s.k, topic: s.topic, share: first, luck, king: m.king }, { i, k: s.k, topic: both ? s.second : s.topic, share: 1 - first, luck, king: m.king, extra: true });
  }));
}
const weight = p => opt.two ? p.share : p.extra ? 0 : 1;
export function totals(keep = () => true) { const out = new Map(ORDER.map(k => [k, 0])); let n = 0; for (const p of parts) if (keep(p)) { out.set(p.topic, out.get(p.topic) + weight(p)); n += weight(p); } return { of: k => out.get(k), n }; }

// --- where each square goes in each step ---------------------------------------------
// `along` runs over the categories (years, topics) and `up` over the amounts; on a phone the drawing lies on its side.
function layouts() {
  const S = small(), { W, H } = size, ms = c.data.messages, Y = ms.length, z = S ? 1 : Math.max(.78, Math.min(1.3, H / 540, W / 880)), L = S ? 38 : 46, T = S ? 2 : 34 * z, B = S ? 4 : 62, head = S ? 0 : 128 * z + (W < 700 ? 70 : W < 1060 ? 40 : 8), room = S ? H - T - B : W - L - 10, most = Math.max(...ms.map(m => c.pieces(m).length));
  const tall = S ? W - L : Math.max(90, H - head - B), bars = S ? W - 74 : H - T - B, put = (a, da, u, du) => S ? [L + u, T + a, du, da] : [L + a, H - B - u - du, da, du], low = (a, da, u, du) => S ? [u, T + a, du, da] : put(a, da, u, du);
  const kings = [...new Set(ms.map(m => m.king))], all = totals(), by = kings.map(q => totals(p => p.king === q)), slot = room / ORDER.length, year = room / Y, one = tall / most;
  // A heap keeps the order of the years along its width, so that nobody has to cross it to get there or to leave.
  const flow = (list, a, da, k, du) => {
    const n = list.reduce((x, p) => x + weight(p), 0), cap = q => opt.two ? n / k : Math.floor(n / k) + (q < Math.round(n) % k ? 1 : 0), piles = Array.from({ length: k }, () => []); let q = 0, full = 0;
    for (const p of list) { const w = weight(p); while (q < k - 1 && full + w / 2 > cap(q) + 1e-9) { full -= cap(q); q++; } piles[q].push([p, w]); full += w; }
    return piles.flatMap((pile, c) => { const all = pile.reduce((x, y) => x + y[1], 0), unit = opt.two && all ? cap(c) / all : 1; let u = 0; return pile.map(([p, w]) => { const out = [p, low(a + c * da / k, da / k, u * du, w * unit * du)]; u += w * unit; return out; }); });
  };
  const from = list => { const m = new Map(list); return parts.map(p => m.get(p)); };
  // 0. one heap: the same pieces as in the messages, one after another from the first year to the last
  const count = Math.round(parts.reduce((x, p) => x + (p.extra ? 0 : 1), 0)), even = n => Math.ceil(count / n) % 2 ? n : even(n + 1), deep = even(Math.ceil(count / Y)), snake = (q, r) => q % 2 ? deep - 1 - r : r; let turn = -1;      // back and forth, so that each speech stays together; an odd number of lines leaves the gap at the end of the last
  // On a wide screen that heap is a square in the middle, so that it does not tell yet that it is a line of years; the words go beside it.
  const side = S ? 0 : Math.min(H - 68, W * .42), beside = S ? 0 : Math.min(400 * z, W - side - 60), left = S ? 0 : (W - side - beside - 40) / 2 + beside + 40, cell = side / deep, wide = side / Math.ceil(count / deep);
  const heap = parts.map(p => { if (!p.extra) turn++; const q = Math.floor(turn / deep), r = snake(q, turn % deep), w = weight(p); if (!S) return [left + q * wide + (p.extra ? (1 - w) * wide : 0), (H - side) / 2 + r * cell, w * wide, cell]; return put(q * year + (p.extra ? (1 - w) * year : 0), w * year, r * one, one); });
  const starts = []; { let n = 0; for (const m of ms) { starts.push(n); n += c.pieces(m).length; } size.count = n; }
  const box = S ? (q, r) => put(q * year, year, snake(q, r) * one, one) : (q, r) => [left + q * wide, (H - side) / 2 + snake(q, r) * cell, wide, cell];
  // 1 and 2. each sentence in its message, in the order it was said
  const said = parts.map(p => { const n = c.pieces(ms[p.i]).length, w = weight(p), u = S ? p.k : n - 1 - p.k; return put(p.i * year + (p.extra ? (1 - w) * year : 0), w * year, u * one, one); });
  // 3. the same columns, sorted by topic
  const column = (list, unit) => { const sum = new Array(Y).fill(0), m = new Map(); for (const k of ORDER) for (const p of list) if (p.topic === k) { const w = weight(p) * unit(p.i); m.set(p, put(p.i * year, year, sum[p.i], w)); sum[p.i] += w; } return m; };
  const sortedAt = column(parts, () => one), sorted = parts.map(p => sortedAt.get(p));
  // 4. a bar for each topic
  const line = S ? 15 : 0, thick = S ? slot - line - 4 : slot * .74, off = S ? line : slot * .13, high = Math.max(...ORDER.map(k => all.of(k))), k1 = Math.max(1, Math.round(Math.sqrt(high * thick / bars))), du1 = bars / Math.ceil(high / k1);
  const heaped = from(ORDER.flatMap((k, j) => flow(parts.filter(p => p.topic === k), j * slot + off, thick, k1, du1)));
  // 5. two bars for each topic, one for each king; per 100 sentences both kings add up to the same
  const half = thick / 2 - (S ? 1 : 4), top = opt.count ? Math.max(...by.flatMap(b => ORDER.map(b.of))) : Math.max(...by.flatMap(b => ORDER.map(k => b.of(k) / b.n))), k2 = Math.max(1, Math.round(Math.sqrt(high * half / bars)));
  const rise = by.map(b => bars * k2 / (opt.count ? top : top * b.n)), split = from(ORDER.flatMap((k, j) => kings.flatMap((q, g) => flow(parts.filter(p => p.topic === k && p.king === q), j * slot + off + g * (half + (S ? 2 : 8)), half, k2, rise[g]))));
  // 6. one topic, year by year
  const mine = parts.filter(p => p.topic === opt.topic), sums = ms.map((_, i) => mine.reduce((s, p) => s + (p.i === i ? weight(p) : 0), 0)), rate = ms.map((m, i) => sums[i] / c.pieces(m).length), peak = Math.max(...(opt.count ? sums : rate)) || 1;
  const lone = column(mine, i => tall * .96 / peak / (opt.count ? 1 : c.pieces(ms[i]).length)), alone = parts.map((p, j) => lone.get(p) || split[j]);
  places = [heap, heap, heap, said, said, sorted, heaped, split, alone];
  places.about = { starts, deep, box, lines: Math.ceil(count / deep), z, head, side, beside, left, cell, wide, most, one, S, W, H, L, T, B, room, year, slot, off, thick, half, k1, du1, k2, rise, all, by, kings, put, low, sums, rate, peak, tall };
}
const paint = (step, p) => step === 0 ? 'plain' : step === 2 && p.i % 2 ? `${p.king} light` : step <= 3 ? p.king : p.topic;
const strength = (step, p) => (weight(p) ? 1 : 0) * (phase(step) === 6 && p.topic !== opt.topic ? 0 : 1);

// Where one speech ends and the next begins inside the block: a line between two neighbours that belong to different speeches. `lying`: the lines are rows.
function cuts(pen, starts, deep, place, lying) {
  const whose = starts.flatMap((k, i) => new Array((starts[i + 1] ?? size.count) - k).fill(i)), lines = Math.ceil(whose.length / deep), at = (q, r) => whose[q * deep + (q % 2 ? deep - 1 - r : r)];
  pen.beginPath();
  for (let q = 0; q < lines; q++) for (let r = 0; r < deep; r++) {
    const me = at(q, r), [x, y, w, h] = place(q, q % 2 ? deep - 1 - r : r), along = at(q, r + 1), next = at(q + 1, r); if (me == null) continue;
    if (r + 1 < deep && along != null && along !== me) { if (lying) { pen.moveTo(x + w, y); pen.lineTo(x + w, y + h); } else { pen.moveTo(x, y + h); pen.lineTo(x + w, y + h); } }
    if (next != null && next !== me) { if (lying) { pen.moveTo(x, y + h); pen.lineTo(x + w, y + h); } else { pen.moveTo(x + w, y); pen.lineTo(x + w, y + h); } }
  }
  pen.stroke();
}

// --- the drawing ----------------------------------------------------------------------
function dye() {
  const probe = document.createElement('i'); root.append(probe);
  const rgb = v => { probe.style.color = v; return getComputedStyle(probe).color.match(/[\d.]+/g).slice(0, 3).map(Number); };
  colors = { plain: rgb('var(--n-soft)'), ink: rgb('var(--ink)'), muted: rgb('var(--muted)'), grid: rgb('var(--grid)'), back: rgb('var(--paper)') };
  for (const k of ORDER) colors[k] = rgb(c.topicColor(k));
  for (const k of Object.keys(c.KING)) { colors[k] = rgb(c.KING[k]); colors[`${k} light`] = colors[k].map((v, n) => v + (colors.back[n] - v) * .3); }
  probe.remove();
}
const tint = (a, alpha = 1) => `rgba(${a.map(Math.round).join(',')},${alpha})`;
function where(j, s) {
  const i = Math.min(STEPS - 2, Math.floor(s)), f = clamp((s - i - HOLD) / (1 - HOLD * 1.4)), p = parts[j], a = places[i][j], b = places[i + 1][j], go = ease(clamp(f * 1.45 - (i > 2 ? p.luck : p.i / (c.data.messages.length - 1)) * .45)), q = a.map((v, n) => v + (b[n] - v) * go);
  if (i > 2 && go > 0 && go < 1 && a !== b) { const lift = Math.sin(Math.PI * go) * (p.luck - .5); q[0] += lift * size.W * .07; q[1] -= Math.abs(lift) * size.H * .12; }       // they come apart on the way; the first heap opens like a wave, year by year
  const ca = colors[paint(i, p)], cb = colors[paint(i + 1, p)], alpha = strength(i, p) + (strength(i + 1, p) - strength(i, p)) * go;
  return { q, alpha, rgb: ca === cb ? ca : ca.map((v, n) => v + (cb[n] - v) * go) };
}
function draw() {
  frame = 0; if (!canvas?.isConnected || !size.W) return;
  const { W, H } = size, now = performance.now(), mix = blend ? ease(clamp((now - blend.at) / 700)) : 1;
  const g = places.about, cut = at < 2 ? clamp((at - 1.45) / .35) : 1 - clamp((at - 2 - HOLD) / .1), grain = 1 - cut * .85;      // just before they part, each message is a strip and the gaps are only where one ends
  pen.clearRect(0, 0, W, H); labels(at, mix); seen = new Array(parts.length);
  for (let j = 0; j < parts.length; j++) {
    const x = where(j, at); if (mix < 1 && blend.was[j]) { const o = blend.was[j]; x.q = x.q.map((v, n) => o.q[n] + (v - o.q[n]) * mix); x.alpha = o.alpha + (x.alpha - o.alpha) * mix; x.rgb = x.rgb.map((v, n) => o.rgb[n] + (v - o.rgb[n]) * mix); }
    seen[j] = x; if (x.alpha < .02) continue;
    const [l, u, w, h] = x.q, gx = Math.min(1, w * .16) * grain, gy = Math.min(1, h * .16) * grain;
    pen.fillStyle = tint(over === j ? colors.ink : x.rgb, x.alpha); pen.fillRect(l, u, Math.max(.3, w - gx), Math.max(.3, h - gy));
  }
  if (cut > 0) { const [, , w, h] = g.box(0, 0); pen.strokeStyle = tint(colors.back, cut); pen.lineWidth = Math.max(1.4, Math.min(3.5, Math.min(w, h) * .35)); cuts(pen, g.starts, g.deep, g.box, g.S); }
  if (mix < 1) ask(); else blend = null;
}
const ask = () => { frame ||= requestAnimationFrame(draw); };

function labels(s, mix) {
  const g = places.about, i = Math.floor(s), f = s - i, real = Math.min(STEPS - 1, f < .5 ? i : i + 1), near = phase(real), alpha = real === i ? 1 - clamp((f - .25) / .15) : clamp((f - .8) / .12), ms = c.data.messages;
  if (alpha <= 0) return;
  const say = (text, x, y, align = 'center', tone = colors.muted, bold = false, px = 12) => { pen.font = `${bold ? 600 : 400} ${px}px Inter, system-ui, sans-serif`; pen.textAlign = align; pen.fillStyle = tint(tone, alpha * mix); pen.fillText(text, x, y); };
  if (real === 2) for (const year of [ms[0].year, 1985, 1995, 2005, 2015, ms.at(-1).year]) {      // the block already runs from the first year to the last
    const k = ms.findIndex(m => m.year === year); if (k < 0) continue; const [x, y, w, h] = g.box(Math.floor(g.starts[k] / g.deep), g.starts[k] % g.deep);
    if (g.S) say(String(year), g.L - 6, Math.max(10, y + h), 'right'); else say(String(year), x + w / 2, (g.H - g.side) / 2 - 9, 'center', colors.muted, false, 13);
  }
  if (real === 1 && !g.S) g.kings.forEach((q, n) => { const own = ms.findIndex(m => m.king === q), a = Math.floor(g.starts[own] / g.deep), next = n + 1 < g.kings.length ? Math.floor(g.starts[ms.findIndex(m => m.king === g.kings[n + 1])] / g.deep) : g.lines; say(q, g.left + (a + next) / 2 * g.wide, (g.H + g.side) / 2 + 21, 'center', colors[q], true, 15); });
  if (!g.S) scale(real, near, alpha * mix, say);
  const share = (n, all) => opt.count ? c.fmt(n) : `${c.fmt(n / all * 100)} %`;
  if ([1, 2, 3, 6].includes(near)) ms.forEach((m, k) => {
    if (m.year % (g.S ? 5 : 5) && k) return;
    const a = (k + .5) * g.year; if (!k && !g.S) return;
    if (g.S) say(String(m.year), g.L - 6, g.T + a + 4, 'right'); else say(String(m.year), g.L + a, g.H - g.B + 18, 'center', colors.muted, false, 13);
  });
  if (near === 1) extremes(g, ms, say, alpha * mix);
  if (near === 6) { const v = opt.count ? g.sums : g.rate, best = v.indexOf(Math.max(...v)), u = g.tall * .96 * v[best] / g.peak, text = `${ms[best].year}: ${opt.count ? c.fmt(v[best]) : `${c.fmt(v[best] * 100)} %`}`;
    if (g.S) say(text, g.W - 2, g.T + Math.min(g.room - 4, (best + .5) * g.year + 14 + g.year), 'right', colors.ink, true); else say(text, clamp(g.L + (best + .5) * g.year, 60, g.W - 60), g.H - g.B - u - 8, 'center', colors.ink, true, 15); }
  if (near === 4 || near === 5) ORDER.forEach((k, j) => {
    const a = j * g.slot, name = c.topicName(k), mid = g.L + a + g.slot / 2;
    if (g.S) say(name, 0, g.T + a + 11, 'left', colors.ink, true, 12);
    else { const px = clamp(g.slot / 8, 11, 16); pen.font = `600 ${px}px Inter, system-ui, sans-serif`; const words = name.split(' '), rows = ['']; for (const w of words) { const next = `${rows.at(-1)} ${w}`.trim(); if (pen.measureText(next).width > g.slot - 10 && rows.at(-1)) rows.push(w); else rows[rows.length - 1] = next; } rows.slice(0, 4).forEach((r, n) => say(r, mid, g.H - g.B + px + 5 + n * (px + 2), 'center', colors.ink, true, px)); }
    if (near === 4) { const n = g.all.of(k), u = Math.ceil(n / g.k1 - 1e-9) * g.du1, text = `${c.fmt(n)} · ${c.fmt(n / g.all.n * 100)} %`; if (g.S) say(text, u + 6, g.T + a + g.off + g.thick / 2 + 4, 'left'); else say(text, mid, g.H - g.B - u - 9, 'center', colors.ink, false, clamp(g.slot / 9, 12, 16)); }
    else g.by.forEach((b, q) => { const n = b.of(k), u = (g.S || opt.two ? n / g.k2 : Math.ceil(n / g.k2 - 1e-9)) * g.rise[q], tone = colors[g.kings[q]]; if (g.S && g.half < 8) say(share(n, b.n), Math.max(...g.by.map((x, y) => x.of(k) / g.k2 * g.rise[y])) + 6 + q * 34, g.T + a + g.off + g.thick / 2 + 4, 'left', tone, true, 10.5); else if (g.S) say(share(n, b.n), u + 6, g.T + a + g.off + q * (g.half + 2) + g.half / 2 + 4, 'left', tone, true, 10.5); else say(share(n, b.n), g.L + a + g.off + q * (g.half + 8) + g.half / 2, g.H - g.B - u - 9, 'center', tone, true, clamp(g.slot / 9, 12, 16)); });
  });
}

// The shortest and the longest speech of each king, written where the neighbours leave room, with a line to its bar.
function extremes(g, ms, say, alpha) {
  const n = ms.map(m => c.pieces(m).length), px = g.S ? 11.5 : 15; pen.font = `600 ${px}px Inter, system-ui, sans-serif`;
  for (const q of g.kings) { const own = ms.flatMap((m, i) => m.king === q ? [i] : []);
    for (const top of [false, true]) {
      const goal = (top ? Math.max : Math.min)(...own.map(i => n[i])), all = own.filter(i => n[i] === goal), i = all[0], text = `${all.map(k => ms[k].year).join(', ')}: ${goal}${top && !g.S ? ` ${t('sentences')}` : ''}`, wide = pen.measureText(text).width, end = n[i] * g.one, mid = (i + .5) * g.year;
      const near = (from, to) => Math.max(...n.filter((_, k) => (k + 1) * g.year > from && k * g.year < to)) * g.one; pen.strokeStyle = tint(colors.ink, alpha); pen.lineWidth = 1;
      if (g.S) {
        const y = clamp(mid, 6, g.room - 4), far = near(y - 5, y + 5); let x = far + 6, low = y + 4;
        if (g.L + x + wide > g.W) { x = g.W - g.L - wide; low = mid + g.year / 2 + 11; } else if (far > end + 4) { pen.beginPath(); pen.moveTo(g.L + end + 2, g.T + mid); pen.lineTo(g.L + x - 3, g.T + mid); pen.stroke(); }
        say(text, g.L + x, g.T + low, 'left', colors.ink, true, px);
      } else {
        // centred on its bar, or to one side when the neighbours are lower there; of two that tie, the one with more room
        const base = g.H - g.B, seats = all.flatMap(k => { const m = (k + .5) * g.year; return (top ? [m - wide / 2] : [m - wide / 2, m - 5, m - wide + 5]).map(x => { const a = clamp(x, 0, g.W - g.L - 10 - wide); return { a, m, up: near(a - 3, a + wide + 3) }; }); }), { a, m, up } = seats.reduce((x, y) => y.up < x.up - 1 ? y : x), y = base - up - 9;
        if (up > end + 6) { pen.beginPath(); pen.moveTo(g.L + m, y + 4); pen.lineTo(g.L + m, base - end - 2); pen.stroke(); }
        say(text, g.L + a, y, 'left', colors.ink, true, px);
      }
    } }
}

// Wide screens: the axis, whose messages they are and what one piece is, written on the drawing itself.
function scale(real, near, alpha, say) {
  const g = places.about, ms = c.data.messages, base = g.H - g.B, line = (x1, y1, x2, y2, tone, w = 1) => { pen.strokeStyle = tint(tone, alpha); pen.lineWidth = w; pen.beginPath(); pen.moveTo(x1, y1); pen.lineTo(x2, y2); pen.stroke(); };
  if (!near) {
    if (real) return; const y = (g.H + g.side) / 2 - g.cell * 5.5, x = g.left - 6; line(x - 54, y, x, y, colors.ink, 1.5); say(t('one sentence'), x - 62, y + 5, 'right', colors.ink, true, 15 * g.z);
    pen.strokeStyle = tint(colors.ink, alpha); pen.lineWidth = 2; pen.strokeRect(g.left - 1.5, y - g.cell / 2 - 1.5, g.wide + 2.5, g.cell + 2.5); return;
  }
  if ([1, 2, 3, 6].includes(near)) {
    const last = near === 6, part = last && !opt.count, top = last ? g.peak / .96 : g.most, by = [.05, .1, .2, 1, 2, 5, 10, 20].filter(x => part ? x < 1 : x >= 1).find(x => top / x <= 5) || 20;
    for (let v = by, first = true; v <= top; v += by) { const y = base - v / top * g.tall; line(g.L, y, g.W - 10, y, colors.grid); say(part ? `${c.fmt(v * 100)} %` : c.fmt(v), g.L - 8, y + 4, 'right', colors.muted, false, 13); if (first && !part) say(t('sentences'), g.L - 8, base + 1, 'right', colors.muted, false, 11); first = false; }
    for (const q of g.kings) { const own = ms.flatMap((m, i) => m.king === q ? [i] : []), a = g.L + own[0] * g.year + 2, b = g.L + (own.at(-1) + 1) * g.year - 2; line(a, base + 29, b, base + 29, colors[q], 3); say(brief() ? q : `${q} · ${own.length} ${t('speeches')}`, (a + b) / 2, base + 49, 'center', colors[q], true, 14); }
  }
}

// --- the words that go with it --------------------------------------------------------
function words(step) {
  const g = places.about, ms = c.data.messages, name = k => `<b><i style="background:${c.topicColor(k)}"></i>${c.esc(c.topicName(k))}</b>`, king = q => `<b><i style="background:${c.KING[q]}"></i>${q}</b>`, pct = x => `${c.fmt(x * 100)} %`;
  const real = ORDER.filter(k => k >= 0), first = [...real].sort((a, b) => g.all.of(b) - g.all.of(a))[0], move = real.map(k => ({ k, a: g.by[0].of(k) / g.by[0].n, b: g.by[1].of(k) / g.by[1].n })).sort((x, y) => (y.b - y.a) - (x.b - x.a)), up = move[0], down = move.at(-1);
  const v = opt.count ? g.sums : g.rate, best = v.indexOf(Math.max(...v)), none = g.sums.filter(x => x < .005).length;
  return [
    [`${c.fmt(c.data.messages.reduce((a, m) => a + c.pieces(m).length, 0))} ${t('sentences')}`, `${t('Each piece is a sentence of the Christmas speeches of the two kings.')} ${small() ? t('Tap one to read it.') : t('Move the pointer over one to read it.')}`],
    [t('Two kings'), g.kings.map(q => `<span class="flow-line">${king(q)} <span>${ms.filter(m => m.king === q).length} ${t('speeches')}, ${c.fmt(parts.filter(p => !p.extra && p.king === q).length)} ${t('sentences')}</span></span>`).join('')],
    [`${ms.length} ${t('speeches')}`, t('Each patch is a speech. They wind back and forth, from the first to the last.')],
    [t('Each one, to its speech'), !small() ? t('Each column is a speech, from {a} to {b}. The taller, the more sentences.').replace('{a}', ms[0].year).replace('{b}', ms.at(-1).year) + (brief() ? '' : ` ${t('Marked, the shortest and the longest of each king.')}`) : `${ms[0].year}-${ms.at(-1).year}. ${g.kings.map(king).join(' ')}<br>${t('Marked, the shortest and the longest of each king.')}`],
    [t('What each one is about'), t('Each colour is a topic.')],
    [t('Sorted by topic'), t('The same sentences of each speech, put together by topic.')],
    [t('Each topic, one heap'), `${t('The largest:')} ${name(first)}, ${pct(g.all.of(first) / g.all.n)} ${t('of the sentences.')}${small() ? '' : ` ${t('Click a name to see that topic alone.')}`}`],
    [t('With each king'), `${name(up.k)} ${t('goes from')} ${pct(up.a)} ${t('up to')} ${pct(up.b)}${brief() ? '' : `; ${name(down.k)}, ${t('down from')} ${pct(down.a)} ${t('to just')} ${pct(down.b)}`}. ${g.kings.map(king).join(' ')}`],
    [t('One topic, year by year'), `${name(opt.topic)}. ${t('The peak:')} ${ms[best].year}. ${!small() && brief() ? '' : none ? `${t('Speeches without a sentence about it:')} ${none}.` : t('It is in every speech.')}`],
  ][step];
}
// Wide screens: the words sit where each drawing leaves room, beside the square, over the years or in the gap that the short bars leave.
function seat(step) {
  const g = places.about, say = root.querySelector('.flow-say'), chips = root.querySelector('.flow-topics'), s = stage(); s.classList.toggle('flow-first', !step); s.dataset.step = step = phase(step); s.classList.toggle('flow-tight', brief()); s.style.setProperty('--z', g.z); s.style.setProperty('--chip', `${clamp(g.W / 92, 11, 14)}px`);
  s.style.setProperty('--cue', `${root.querySelector('.flow-ways').offsetTop}px`);
  if (g.S) { say.style.cssText = chips.style.cssText = ''; return; }
  const roof = canvas.offsetTop;
  const [x, w] = !step ? [g.left - g.beside - 40, g.beside] : step === 4 || step === 5 ? [g.L + 2 * g.slot + g.off, 5 * g.slot - g.off - 10] : [g.L, g.W - g.L - 10];
  say.style.left = `${x}px`; say.style.width = `${w}px`; say.style.top = step ? `${roof + 4}px` : `${roof + (g.H - say.offsetHeight) / 2 - 20 * g.z}px`;
  chips.style.left = `${g.L}px`; chips.style.width = `${g.W - g.L - 10}px`; chips.style.top = `${roof + say.offsetHeight + 10}px`;
}
function dress() {
  const step = clamp(Math.floor(at + .5 ), 0, STEPS - 1), key = `${step} ${opt.two} ${opt.count} ${opt.topic}`;
  if (shown === key) return; shown = key;
  clearTimeout(later); later = setTimeout(() => { if (root?.isConnected && !root.hidden) keep(); }, 500);       // the address follows the scroll
  const [title, text] = words(step); root.querySelector('h2').textContent = title; root.querySelector('header p').innerHTML = text; seat(step);
  root.querySelector('.flow-topics').innerHTML = ORDER.map(k => `<button type="button" class="chip" data-flow-topic="${k}" aria-pressed="${phase(step) === 6 && opt.topic === k}"><i style="background:${c.topicColor(k)}"></i>${c.esc(c.topicName(k))}</button>`).join('');
  const chips = root.querySelector('.flow-topics'), chosen = chips.querySelector('[aria-pressed=true]'); if (chosen) chips.scrollLeft = chosen.offsetLeft - chips.offsetLeft - 40;
  const choice = (name, on, list) => `<span class="way" role="group" aria-label="${t(name)}">${list.map(([v, label]) => `<button type="button" data-flow-${on}="${v}" aria-pressed="${String(opt[on]) === v}">${t(label)}</button>`).join('')}</span>`;
  root.querySelector('.flow-ways').innerHTML = choice('Topics of each sentence', 'two', brief() ? [['false', 'One topic'], ['true', 'Two topics']] : [['false', 'One topic per sentence'], ['true', 'Main and second topic']]) + (phase(step) >= 5 ? choice('Amount', 'count', brief() ? [['false', '%'], ['true', 'Sentences']] : [['false', '% of the sentences'], ['true', 'Number of sentences']]) : '');
  root.querySelector('.flow-ways').style.visibility = phase(step) >= 2 ? '' : 'hidden'; root.querySelector('.flow-topics').style.visibility = phase(step) >= 2 && (small() || phase(step) < 4 || phase(step) === 6) ? '' : 'hidden';
  root.querySelector('.flow-dots').innerHTML = `<button type="button" class="tour" data-flow-play aria-label="${playing ? t('Pause') : t('Play')}">${playing ? '❚❚' : '▶'}${brief() ? '' : ` ${playing ? t('Pause') : t('Play')}`}</button>${Array.from({ length: STEPS }, (_, k) => `<button type="button" data-flow-step="${k}" aria-label="${k + 1}. ${c.esc(words(k)[0])}" title="${c.esc(words(k)[0])}"${k === step ? ' aria-current="step"' : ''}></button>`).join('')}`;
}

// --- the scroll and the buttons --------------------------------------------------------
const track = () => root.querySelector('.flow'), stage = () => root.querySelector('.flow-stage');
const reach = () => track().offsetHeight - stage().offsetHeight;
function follow() { if (!root || root.hidden) return; const run = reach(); if (run <= 0) return; const s = clamp((stage().getBoundingClientRect().top - track().getBoundingClientRect().top) / run) * (STEPS - 1 + HOLD); at = Math.min(STEPS - 1, still() ? Math.round(s) : s); dress(); ask(); }
function go(step, smooth = true) { const box = root.closest('.view'), top = track().getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - parseFloat(getComputedStyle(stage()).top || 0); box.scrollTo({ top: top + reach() * (step + (step ? .06 : 0)) / (STEPS - 1 + HOLD), behavior: smooth && !still() ? 'smooth' : 'auto' }); }
function play() {
  if (playing) { cancelAnimationFrame(playing); playing = 0; shown = -1; return dress(); }
  if (still()) return go(at >= STEPS - 1 ? 0 : Math.round(at) + 1, false);
  const box = root.closest('.view'), start = at >= STEPS - 1.05 ? 0 : at; if (!start) go(0, false);
  const zero = box.scrollTop, all = reach() * (1 - start / (STEPS - 1 + HOLD)), last = (STEPS - start) * 2300, t0 = performance.now();
  const tick = now => { const f = clamp((now - t0) / last); box.scrollTop = zero + all * f; playing = f < 1 && !root.hidden ? requestAnimationFrame(tick) : 0; if (!playing) { shown = -1; dress(); } };
  playing = requestAnimationFrame(tick); shown = -1; dress();
}
function change(set) { const was = seen; Object.assign(opt, set); layouts(); if (was && !still()) blend = { at: performance.now(), was }; dress(); ask(); }
export function tour(step = 0) { if (playing) play(); go(step, false); follow(); }      // it never starts by itself: the reader scrolls, or presses Play
export function press(e) {
  const b = e.target.closest?.('[data-flow-step],[data-flow-play],[data-flow-two],[data-flow-count],[data-flow-topic]'); if (!b) return false;
  const d = b.dataset;
  if ('flowPlay' in d) play();
  else if (d.flowStep) go(Number(d.flowStep));
  else if (d.flowTwo) change({ two: d.flowTwo === 'true' });
  else if (d.flowCount) change({ count: d.flowCount === 'true' });
  else { change({ topic: Number(d.flowTopic) }); if (at < STEPS - 1.4) go(STEPS - 1); }
  return true;
}
// The canvas says which sentence is under the pointer in the same words as the other drawings, so that the tooltip and the click are theirs.
function point(e) {
  const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, was = over, d = canvas.dataset; over = null;
  if (seen) for (let j = 0; j < seen.length; j++) { const { q, alpha } = seen[j] || {}; if (alpha > .5 && x >= q[0] && x <= q[0] + q[2] && y >= q[1] && y <= q[1] + q[3]) over = j; }
  if (over == null) for (const k of ['plot', 'i', 'piece', 't', 'year']) delete d[k];
  else { const p = parts[over], m = c.data.messages[p.i]; Object.assign(d, { plot: 'win', i: p.i, piece: p.k, t: p.topic, year: m.year }); }
  delete d.flowTopic; const g = places.about, near = phase(Math.round(at));
  if (over == null && g && !g.S && (near === 4 || near === 5) && y > g.H - g.B) { const k = ORDER[Math.floor((x - g.L) / g.slot)]; if (k != null) d.flowTopic = k; }
  if (was !== over) ask();
}
export const shell = () => `<div class="flow"><div class="flow-stage"><header><div class="flow-say"><h2></h2><p></p><div class="flow-start"><button type="button" class="flow-cue" data-flow-step="1"><i aria-hidden="true">↓</i> ${t('Scroll down to see the animation')}</button><div class="flow-or"><button type="button" class="flow-own" data-page="home">${t('Explore on my own')}</button><button type="button" class="flow-auto" data-flow-play>▶ <span>${t('Play the animation')}</span><b>${t('Play')}</b></button></div></div></div><div class="flow-dots"></div></header><div class="flow-ways"></div><canvas role="img" aria-label="${t('The sentences of the speeches, grouped by year and by topic')}"></canvas><div class="flow-topics"></div></div></div>`;
function fit() {
  if (!root || root.hidden) return;
  const box = root.closest('.view'), pad = getComputedStyle(root.parentElement), free = box.clientHeight - parseFloat(pad.paddingTop) - (small() ? 6 : parseFloat(pad.paddingBottom));
  const tall = Math.max(330, free); stage().style.height = `${tall}px`; track().style.height = `${tall + (STEPS - 1 + HOLD) * Math.max(420, tall) * .72}px`;
  const W = canvas.clientWidth, H = canvas.clientHeight, dpr = Math.min(2, devicePixelRatio || 1); if (!W || !H) return;
  if (W !== size.W || H !== size.H) { size = { W, H }; canvas.width = W * dpr; canvas.height = H * dpr; pen = canvas.getContext('2d'); pen.scale(dpr, dpr); layouts(); shown = -1; }
  follow();
}
export function start(ctx, section, save) {
  c = ctx; keep = save; const fresh = root !== section; root = section; canvas = root.querySelector('canvas');
  if (fresh) {
    build(); size = { W: 0, H: 0 }; shown = -1; seen = blend = over = null; playing = 0;
    new ResizeObserver(fit).observe(canvas); canvas.addEventListener('pointermove', point); canvas.addEventListener('pointerdown', point); canvas.addEventListener('pointerleave', () => { over = null; ask(); });
    const box = root.closest('.view');
    if (!box.flowing) { box.flowing = true; addEventListener('scroll', follow, { capture: true, passive: true }); new ResizeObserver(fit).observe(box);
      for (const kind of ['wheel', 'touchstart']) box.addEventListener(kind, () => { if (playing) play(); }, { passive: true });
      new MutationObserver(() => { if (root?.isConnected && !root.hidden) { dye(); shown = -1; dress(); ask(); } }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); }
  }
  dye(); fit();
}
// The step and the choices go in the address, like everything else.
export const write = p => { if (!c) return; const step = Math.round(at); if (step) p.set('step', step + 1); if (opt.two) p.set('topics', 2); if (opt.count) p.set('count', 1); if (opt.topic) p.set('topic', opt.topic); };
export const read = p => { opt.two = p.get('topics') === '2'; opt.count = p.get('count') === '1'; opt.topic = ORDER.includes(Number(p.get('topic') ?? 0)) ? Number(p.get('topic') ?? 0) : 0; return clamp(Number(p.get('step') || 1) - 1, 0, STEPS - 1); };
export const jump = step => { if (root && !root.hidden) { layouts(); go(step, false); follow(); } };
