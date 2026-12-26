// Every sentence is a square, and the scroll moves them: one heap, the two kings, where each message ends, the 52 messages, their topics, the topics heaped up, each king, three topics alone, one speech to read and the drawing of Explore.
// The state is a number from 0 to 15 that comes from the scroll; between two whole numbers the squares are on their way.
// It draws on a canvas because there are 2,685 of them, twice when each one is split between its two topics.
import { t } from './i18n.js?v=0.26.2';

const STEPS = 16, SOLO = 11, PAGE = 14, phase = step => [0, 0, 0, 0, 0, 1, 1.5, 2, 3, 4, 5, 6, 6, 6, 7, 8][step],      // the first three steps are the same block: grey, by king, cut into messages
   HOLD = .3, small = () => innerWidth <= 760, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = x => x * x * (3 - 2 * x);
const brief = () => small() || size.W < 1060;       // a narrow gap on a wide screen, as beside an open speech: shorter labels
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const ORDER = [4, 0, 2, 1, 3, 5, -2];              // the topics from the most said to the least; the greetings at the end
let c, root, canvas, pen, parts = [], size = { W: 0, H: 0 }, places = [], colors = {}, at = 0, shown = -1, seen = null, blend = null, frame = 0, over = null, playing = 0, later = 0, keep = () => {};
const opt = { two: false, count: false }, FIRST = [0, 3, 2], themes = [...FIRST];      // the topics that go by alone: one that grows, one that fades and one that comes and goes
const turnOf = step => clamp(step - SOLO, 0, themes.length - 1), landing = { timer: 0 }, stay = () => clearTimeout(landing.timer);

// The shade of a sentence inside its speech: from the first, dark (0), to the last, pale (1). Explore uses the same one.
export const shade = (base, f) => base.map(v => f < .4 ? v * (.58 + f / .4 * .42) : v + (255 - v) * (f - .4) / .6 * .62);

// --- the squares and what they add up to --------------------------------------------
function build() {
  parts = [];
  c.data.messages.forEach((m, i) => c.pieces(m).forEach(s => {
    const both = s.second >= 0 && s.share > 0, first = both ? s.share / (s.share + s.share2) : 1, luck = Math.abs(Math.sin((i + 1) * 12.9898 + (s.k + 1) * 78.233) * 43758.5453) % 1;
    parts.push({ i, k: s.k, topic: s.topic, share: first, luck, king: m.king }, { i, k: s.k, topic: both ? s.second : s.topic, share: 1 - first, luck, king: m.king, extra: true });
  }));
}
const weight = p => opt.two ? p.share : p.extra ? 0 : 1;
const words = p => c.pieces(c.data.messages[p.i])[p.k].n, load = p => weight(p) * words(p);      // from the step of the words on, everything is measured in words
export function totals(keep = () => true) { const out = new Map(ORDER.map(k => [k, 0])); let n = 0; for (const p of parts) if (keep(p)) { out.set(p.topic, out.get(p.topic) + load(p)); n += load(p); } return { of: k => out.get(k), n }; }

// --- where each square goes in each step ---------------------------------------------
// `along` runs over the categories (years, topics) and `up` over the amounts; on a phone the drawing lies on its side.
function layouts() {
  const S = small(), { W, H } = size, ms = c.data.messages, Y = ms.length, z = S ? 1 : Math.max(.78, Math.min(1.3, H / 540, W / 880)), L = S ? 38 : 70, T = S ? 5 : 34 * z, B = S ? 20 : 62, head = S ? 0 : 128 * z + (W < 700 ? 70 : W < 1060 ? 40 : 8), room = S ? H - T - B : W - L - 10, most = Math.max(...ms.map(m => c.pieces(m).length));
  const tall = S ? W - L : Math.max(90, H - head - B), bars = S ? W - 74 : H - T - B, put = (a, da, u, du) => S ? [L + u, T + a, du, da] : [L + a, H - B - u - du, da, du], low = (a, da, u, du) => S ? [u, T + a, du, da] : put(a, da, u, du);
  const kings = [...new Set(ms.map(m => m.king))], all = totals(), by = kings.map(q => totals(p => p.king === q)), slot = (S ? H - 6 : room) / ORDER.length, year = room / Y, one = tall / most;
  // A heap keeps the order of the years along its width, so that nobody has to cross it to get there or to leave.
  const flow = (list, a, da, most, unitary) => {
    const k = Math.max(1, Math.min(most || 1, Math.floor(list.filter(p => load(p) > 0).length / 2))), du = unitary * k / most;      // few sentences, fewer piles: none is left empty and the height is the same
    const cap = list.reduce((x, p) => x + load(p), 0) / k, piles = Array.from({ length: k }, () => []); let q = 0, full = 0;
    for (const p of list) { const w = load(p); if (q < k - 1 && piles[q].some(x => x[1] > 0) && w > 0 && full + w / 2 > cap + 1e-9) { full -= cap; q++; } piles[q].push([p, w]); full += w; }
    return piles.flatMap((pile, c) => { const all = pile.reduce((x, y) => x + y[1], 0), unit = all ? cap / all : 1; let u = 0; return pile.map(([p, w]) => { const out = [p, low(a + c * da / k, da / k, u * du, w * unit * du)]; u += w * unit; return out; }); });
  };
  const from = list => { const m = new Map(list); return parts.map(p => m.get(p)); };
  // 0. one heap: the same pieces as in the messages, one after another from the first year to the last
  // First, equal squares line after line: only the last line may be short. They follow one another like a snake of seven bands, each with whole speeches,
  // so it always bends between two of them. The edge between two bands has one step at most, and that makes room for the exact number of sentences.
  const count = parts.filter(p => !p.extra).length, cols = 55, rows = Math.ceil(count / cols), lines = courses(ms), ends = []; for (const row of lines) ends.push((ends.at(-1) || 0) + row.reduce((a, i) => a + c.pieces(ms[i]).length, 0));
  const seats = Array.from({ length: count }, (_, n) => ({ x: n % cols, y: Math.floor(n / cols), band: ends.findIndex(e => n < e) })).sort((a, b) => a.band - b.band || (a.band % 2 ? b.x - a.x : a.x - b.x) || a.y - b.y);
  const cell = Math.min((S ? W - 10 : Math.min(H - 68, W * .42) * 1.08) / cols, (S ? H - 18 : H - 68) / rows), broad = cell * cols, side = cell * rows;
  // On a wide screen the words go beside it.
  const beside = S ? 0 : Math.min(400 * z, W - broad - 74), left = S ? (W - broad) / 2 : (W - 16 - broad - beside - 40) / 2 + beside + 40, roof = S ? T : (H - side) / 2; let turn = -1;
  const heap = parts.map(p => { if (!p.extra) turn++; const f = weight(p), { x, y } = seats[turn]; return [left + (x + (p.extra ? 1 - f : 0)) * cell, roof + y * cell, f * cell, cell]; });
  // Then a wall with the same seven rows, still a snake: each speech is an exact rectangle, with no column left half full.
  const gapped = S ? 3 : Math.max(4.5, cell * .45), open = wall(ms, lines, broad, side, gapped, cell), apart = parts.map(p => { const [x, y, a, b] = open.pieces[p.i][p.k], f = weight(p); return [left + x + (p.extra ? (1 - f) * a : 0), roof + y, f * a, b]; });
  // Then each speech on its own, all of them seven sentences wide and growing from their base, thirteen to a line.
  const grid = tiles(ms, S, W, H, T, z), tiled = parts.map(p => { const g = grid.spots[p.i], f = weight(p); return [g.x + (p.k % ACROSS + (p.extra ? 1 - f : 0)) * grid.cell, g.y - (Math.floor(p.k / ACROSS) + 1) * grid.cell, f * grid.cell, grid.cell]; });
  // 1 and 2. each sentence in its message, in the order it was said
  const said = parts.map(p => { const w = weight(p); return put(p.i * year + (p.extra ? (1 - w) * year : 0), w * year, p.k * one, one); });
  // the same columns, but each sentence is as tall as the words it has
  const lengths = ms.map(m => c.pieces(m).map(x => x.n)), sum = v => v.reduce((a, b) => a + b, 0), totalWords = lengths.map(sum), mostWords = Math.max(...totalWords), oneWord = tall / mostWords;
  const spoken = parts.map(p => { const v = lengths[p.i], w = weight(p), u = sum(v.slice(0, p.k)); return put(p.i * year + (p.extra ? (1 - w) * year : 0), w * year, u * oneWord, v[p.k] * oneWord); });
  const long = parts.reduce((b, p, j) => !p.extra && words(p) > words(parts[b]) ? j : b, 0);
  // 3. the same columns, sorted by topic
  const column = (list, unit) => { const sum = new Array(Y).fill(0), m = new Map(); for (const k of ORDER) for (const p of list) if (p.topic === k) { const w = load(p) * unit(p.i); m.set(p, put(p.i * year, year, sum[p.i], w)); sum[p.i] += w; } return m; };
  const sortedAt = column(parts, () => oneWord), sorted = parts.map(p => sortedAt.get(p));
  // 4. a bar for each topic
  const line = S ? 15 : 0, thick = S ? slot - line - 4 : slot * .74, off = S ? line : slot * .13, mean = sum(totalWords) / count, high = Math.max(...ORDER.map(k => all.of(k))), k1 = Math.max(1, Math.round(Math.sqrt(high / mean * thick / bars))), du1 = bars / (high / k1);
  const heaped = from(ORDER.flatMap((k, j) => flow(parts.filter(p => p.topic === k), j * slot + off, thick, k1, du1)));
  // 5. two bars for each topic, one for each king; per 100 sentences both kings add up to the same
  const half = thick / 2 - (S ? 1 : 4), top = opt.count ? Math.max(...by.flatMap(b => ORDER.map(b.of))) : Math.max(...by.flatMap(b => ORDER.map(k => b.of(k) / b.n))), k2 = Math.max(1, Math.round(Math.sqrt(high / mean * half / bars)));
  const rise = by.map(b => bars * k2 / (opt.count ? top : top * b.n)), split = from(ORDER.flatMap((k, j) => kings.flatMap((q, g) => flow(parts.filter(p => p.topic === k && p.king === q), j * slot + off + g * (half + (S ? 2 : 8)), half, k2, rise[g]))));
  // 6. one topic, year by year
  const solo = themes.map(k => {
    const mine = parts.filter(p => p.topic === k), sums = ms.map((_, i) => mine.reduce((s, p) => s + (p.i === i ? load(p) : 0), 0)), rate = ms.map((m, i) => sums[i] / totalWords[i]), peak = Math.max(...(opt.count ? sums : rate)) || 1;
    const lone = column(mine, i => tall * .96 / peak / (opt.count ? 1 : totalWords[i])); return { sums, rate, peak, seats: parts.map((p, j) => lone.get(p) || split[j]) }; });
  // 7. the last speech as a page: each sentence, a stripe of its topic beside its words. Then all of them again, as Explore draws them.
  const sheet = page(ms, S, W, H, z), open_ = parts.map((p, j) => p.i === sheet.i && !p.extra ? sheet.seats[p.k] : said[j]);
  places = [heap, heap, heap, apart, tiled, said, spoken, spoken, sorted, heaped, split, ...solo.map(x => x.seats), open_, said];
  places.about = { sheet, solo, grid, seats, cols, roof, broad, lines, apart: gapped, boxes: open.boxes.map(([x, y, w, h]) => [left + x, roof + y, w, h]), first: [left, roof + (rows - 2) * cell, cell, cell], totalWords, mostWords, oneWord, long, z, head, side, beside, left, cell, most, one, S, W, H, L, T, B, room, year, slot, off, thick, half, k1, du1, k2, rise, all, by, kings, put, low, tall };
}
const paint = (step, p) => step === 0 ? colors.plain : step === 1 ? colors[p.king] : step <= 6 || step > PAGE ? p.shade : colors[p.topic];      // inside a speech, from its first sentence, dark, to its last, pale
const strength = (step, p) => (weight(p) ? 1 : 0) * (phase(step) === 6 && p.topic !== themes[turnOf(step)] || step === PAGE && !(p.i === places.about.sheet.i && p.k < places.about.sheet.fits) ? 0 : 1);

// The 52 speeches, one by one: where the base of each is, with room for its year below.
const ACROSS = 7, LINE = 13;
function tiles(ms, S, W, H, T, z) {
  const deep = ms.map(m => Math.ceil(c.pieces(m).length / ACROSS)), lines = Math.ceil(ms.length / LINE), tall = Array.from({ length: lines }, (_, l) => Math.max(...deep.slice(l * LINE, (l + 1) * LINE))), sum = tall.reduce((a, b) => a + b, 0), span = LINE * (ACROSS + 1) - 1;
  const beside = S ? 0 : Math.min(300 * z, W * .3), head = S ? 14 : 20, gap = S ? 5 : 10, cell = Math.min((S ? W - 2 : W - beside - 60) / span, ((S ? H - 4 : H - 40) - lines * head - (lines - 1) * gap) / sum), broad = span * cell, high = sum * cell + lines * head + (lines - 1) * gap;
  const left = S ? (W - broad) / 2 : (W - broad - beside - 30) / 2 + beside + 30; let y = S ? T : (H - high) / 2; const tops = tall.map(n => { const base = y + n * cell; y = base + head + gap; return base; });
  return { cell, beside, left, broad, head, spots: ms.map((_, i) => ({ x: left + i % LINE * (ACROSS + 1) * cell, y: tops[Math.floor(i / LINE)] })) };
}
// Which speeches go in each row of the wall: whole ones, each king in his own rows, and the rows as even as they can be.
function courses(ms) {
  const n = ms.map(m => c.pieces(m).length), kings = [...new Set(ms.map(m => m.king))], total = n.reduce((a, b) => a + b, 0), out = [];
  for (const q of kings) { const own = ms.flatMap((m, i) => m.king === q ? [i] : []), all = own.reduce((a, i) => a + n[i], 0), k = Math.max(1, Math.round(all / total * 7)), goal = all / k, best = [[0]], cut = [[]];
    for (let r = 1; r <= k; r++) { best[r] = []; cut[r] = []; for (let b = r; b <= own.length; b++) { let sum = 0; best[r][b] = Infinity; for (let a = b - 1; a >= r - 1; a--) { sum += n[own[a]]; const v = (best[r - 1][a] ?? Infinity) + (sum - goal) ** 2; if (v < best[r][b]) { best[r][b] = v; cut[r][b] = a; } } } }
    const rows = []; for (let r = k, b = own.length; r; r--) { const a = cut[r][b]; rows.unshift(own.slice(a, b)); b = a; } out.push(...rows); }
  return out;
}
// Every row as wide as the wall and as high as its sentences ask; every speech as wide as its own. Inside, down each column and then the next one:
// the columns share the sentences out, so some pieces are a little taller than others and none is missing.
function wall(ms, lines, W, H, gap, cell) {
  const n = ms.map(m => c.pieces(m).length), total = n.reduce((a, b) => a + b, 0), pieces = [], boxes = [], free = H - gap * (lines.length - 1); let y = 0;
  for (const [r, row] of lines.entries()) { const back = r % 2, sum = row.reduce((a, i) => a + n[i], 0), h = free * sum / total, room = W - gap * (row.length - 1); let x = 0;
    for (const i of row) { const w = room * n[i] / sum, cols = Math.max(1, Math.round(n[i] / sum * W / cell)), own = []; let a = 0;
      for (let q = 0; q < cols; q++) { const b = Math.round((q + 1) * n[i] / cols); for (let k = a; k < b; k++) own.push([back ? W - x - (q + 1) * w / cols : x + q * w / cols, y + (k - a) * h / (b - a), w / cols, h / (b - a)]); a = b; }
      pieces[i] = own; boxes[i] = [back ? W - x - w : x, y, w, h]; x += w + gap; }
    y += h + gap; }
  return { pieces, boxes };
}
// The beginning of the last speech, in lines that fit the width, as much of it as the screen holds.
function page(ms, S, W, H, z) {
  const i = ms.length - 1, m = ms[i], px = S ? 15 : Math.round(17 * z), high = Math.round(px * 1.5), font = `400 ${px}px "Source Serif 4", Georgia, serif`, beside = S ? 0 : Math.min(340 * z, W * .32), wide = Math.min(S ? W - 18 : W - beside - 70, px * 38), left = S ? 2 : beside + 40 + (W - beside - 40 - wide) / 3, seats = [], lines = [];
  pen.font = font; let y = S ? 4 : 12, para = 0, fits = 0; const floor = H - (S ? 4 : 14);
  for (const s of c.pieces(m)) { if (s.para !== para) { y += high * .45; para = s.para; }
    const top = y, rows = ['']; for (const w of m.paras[s.para].slice(s.from, s.end).trim().split(/\s+/)) { const next = `${rows.at(-1)} ${w}`.trim(); if (rows.at(-1) && pen.measureText(next).width > wide - 16) rows.push(w); else rows[rows.length - 1] = next; }
    y += rows.length * high; seats.push([left, top + 2, 6, y - top - 4]); if (y <= floor && fits === s.k) { fits++; rows.forEach((r, n) => lines.push([r, top + n * high + px * 1.08])); } }
  return { i, year: m.year, seats, lines, font, left, wide, beside, fits };
}
// The year of each speech, at the middle of its piece.
function names(g, alpha, middles) {
  if (alpha <= 0) return; const ms = c.data.messages, thin = Math.min(...g.boxes.map(b => b[2])), brief = thin < 34, px = brief ? clamp(thin * .42, 9.5, 12) : clamp(thin * .36, 12, 17);
  pen.font = `700 ${px}px Inter, system-ui, sans-serif`; pen.textAlign = 'center'; pen.lineJoin = 'round'; pen.strokeStyle = tint(colors.back, alpha); pen.fillStyle = tint(colors.ink, alpha); pen.lineWidth = brief ? 2.5 : 4;
  ms.forEach((m, i) => { const [x, y] = middles[i], text = brief ? `’${String(m.year).slice(2)}` : String(m.year); pen.strokeText(text, x, y + px * .36); pen.fillText(text, x, y + px * .36); });
}
// The way the snake goes, as the walls of a corridor: closed all round, and open inside at every bend.
function walls(alpha, width, list) {
  pen.strokeStyle = tint(colors.way, alpha); pen.lineWidth = width; pen.lineCap = 'round'; pen.beginPath(); for (const [x1, y1, x2, y2] of list) { pen.moveTo(x1, y1); pen.lineTo(x2, y2); } pen.stroke();
}
function corridor(g, alpha) {
  if (alpha <= 0) return; const { left, broad, boxes, lines } = g, gap = g.apart / 2, L = left - gap, R = left + broad + gap, row = lines.map(l => [boxes[l[0]][1] - gap, boxes[l[0]][1] + boxes[l[0]][3] + gap]), last = lines.length - 1, list = [[L, row[0][0], R, row[0][0]], [L, row[last][1], R, row[last][1]]];
  lines.forEach((l, b) => { const [y1, y2] = row[b], back = b % 2; list.push([L, y1, L, y2], [R, y1, R, y2]);
    if (b < last) { const room = Math.min(boxes[l.at(-1)][2], boxes[lines[b + 1][0]][2]) + gap * 2; list.push(back ? [L + room, y2, R, y2] : [L, y2, R - room, y2]); } });
  walls(alpha, Math.max(1.5, g.apart * .5), list);
}
// The speeches still inside the block of equal squares: a line round each one, its year and the bends.
function snake(g, border, apart, tags) {
  if (border <= 0) return; const { cell, left, roof, cols } = g, owner = new Map(), sums = c.data.messages.map(() => [0, 0]); let n = 0;
  c.data.messages.forEach((m, i) => c.pieces(m).forEach(() => { const { x, y } = g.seats[n++]; owner.set(y * cols + x, i); sums[i][0] += x; sums[i][1]++; }));
  pen.strokeStyle = tint(colors.back, apart); pen.lineWidth = Math.max(2, cell * .3); pen.lineCap = 'butt'; pen.beginPath();
  for (const [key, i] of owner) { const x = key % cols, X = left + x * cell, Y = roof + Math.floor(key / cols) * cell, side = owner.get(key + 1), under = owner.get(key + cols);
    if (x < cols - 1 && side != null && side !== i) { pen.moveTo(X + cell, Y); pen.lineTo(X + cell, Y + cell); }
    if (under != null && under !== i) { pen.moveTo(X, Y + cell); pen.lineTo(X + cell, Y + cell); } }
  pen.stroke();
  const band = new Map(), spans = g.lines.map(l => [l[0], l.at(-1)].map(i => { const xs = [...owner].filter(([, o]) => o === i).map(([key]) => key % cols); return Math.max(...xs) - Math.min(...xs) + 1; })), last = g.lines.length - 1, list = []; g.lines.forEach((l, b) => l.forEach(i => band.set(i, b)));
  const at = (x, y) => x < 0 || x >= cols ? null : band.get(owner.get(y * cols + x)) ?? null, bend = (b, x) => { const wide = Math.min(spans[b][1], spans[b + 1][0]); return b % 2 ? x < wide : x >= cols - wide; };
  for (const key of owner.keys()) { const x = key % cols, y = Math.floor(key / cols), b = at(x, y), X = left + x * cell, Y = roof + y * cell, down = at(x, y + 1), next = at(x + 1, y);
    if (at(x, y - 1) == null) list.push([X, Y, X + cell, Y]); if (down == null || down !== b && !bend(b, x)) list.push([X, Y + cell, X + cell, Y + cell]);
    if (at(x - 1, y) == null) list.push([X, Y, X, Y + cell]); if (next == null || next !== b && !bend(Math.min(b, next), x)) list.push([X + cell, Y, X + cell, Y + cell]); }
  walls(border, clamp(cell * .3, 1.6, 3.6), list); const height = i => g.boxes[i][1] + g.boxes[i][3] / 2;      // all the years of a band on one line
  names(g, tags, sums.map(([x, k], i) => [left + (x / k + .5) * cell, height(i)]));
}
// Each year under its speech.
function years(g, ms, alpha) {
  const { cell, spots, head } = g.grid, step = (ACROSS + 1) * cell, brief = step < 38, px = brief ? 11 : clamp(step * .27, 12, 15); pen.font = `600 ${px}px Inter, system-ui, sans-serif`; pen.textAlign = 'center'; pen.fillStyle = tint(colors.ink, alpha);
  ms.forEach((m, i) => { const { x, y } = spots[i], text = brief ? `’${String(m.year).slice(2)}` : String(m.year); pen.fillText(text, x + ACROSS * cell / 2, y + head / 2 + 1 + px * .36); });
}

// --- the drawing ----------------------------------------------------------------------
function dye() {
  const probe = document.createElement('i'); root.append(probe);
  const rgb = v => { probe.style.color = v; return getComputedStyle(probe).color.match(/[\d.]+/g).slice(0, 3).map(Number); };
  colors = { plain: rgb('var(--n-soft)'), ink: rgb('var(--ink)'), way: rgb('var(--way)'), muted: rgb('var(--muted)'), grid: rgb('var(--grid)'), back: rgb('var(--paper)') };
  for (const k of ORDER) colors[k] = rgb(c.topicColor(k));
  for (const k of Object.keys(c.KING)) { colors[k] = rgb(c.KING[k]); }
  const shades = {}; for (const p of parts) { const n = c.pieces(c.data.messages[p.i]).length, f = Math.round(p.k / Math.max(1, n - 1) * 40) / 40, base = colors[p.king]; p.shade = shades[`${p.king}${f}`] ||= shade(base, f); }
  probe.remove();
}
const tint = (a, alpha = 1) => `rgba(${a.map(Math.round).join(',')},${alpha})`;
function where(j, s) {
  const i = Math.min(STEPS - 2, Math.floor(s)), f = i === 1 ? clamp((s - 1.44) / .32) : clamp((s - i - HOLD) / (1 - HOLD * 1.4)), p = parts[j], a = places[i][j], b = places[i + 1][j], go = ease(clamp(f * 1.45 - (i > 4 ? p.luck : p.i / (c.data.messages.length - 1)) * .45)), q = a.map((v, n) => v + (b[n] - v) * go);
  if (i > 4 && go > 0 && go < 1 && a !== b) { const lift = Math.sin(Math.PI * go) * (p.luck - .5); q[0] += lift * size.W * .07; q[1] -= Math.abs(lift) * size.H * .12; }       // they come apart on the way; the first heap opens like a wave, year by year
  const ca = paint(i, p), cb = paint(i + 1, p), alpha = strength(i, p) + (strength(i + 1, p) - strength(i, p)) * go;
  return { q, alpha, rgb: ca === cb ? ca : ca.map((v, n) => v + (cb[n] - v) * go) };
}
function draw() {
  frame = 0; if (!canvas?.isConnected || !size.W) return;
  const { W, H } = size, now = performance.now(), mix = blend ? ease(clamp((now - blend.at) / 700)) : 1;
  const g = places.about;
  pen.clearRect(0, 0, W, H); labels(at, mix); seen = new Array(parts.length);
  for (let j = 0; j < parts.length; j++) {
    const x = where(j, at); if (mix < 1 && blend.was[j]) { const o = blend.was[j]; x.q = x.q.map((v, n) => o.q[n] + (v - o.q[n]) * mix); x.alpha = o.alpha + (x.alpha - o.alpha) * mix; x.rgb = x.rgb.map((v, n) => o.rgb[n] + (v - o.rgb[n]) * mix); }
    seen[j] = x; if (x.alpha < .02) continue;
    const [l, u, w, h] = x.q, gx = Math.min(1, w * .16) , gy = Math.min(1, h * .16) ;
    pen.fillStyle = tint(over === j ? colors.ink : x.rgb, x.alpha); pen.fillRect(l, u, Math.max(.3, w - gx), Math.max(.3, h - gy));
  }
  if (at > 1.26 && at < 2.32) { const out = 1 - clamp((at - 2.2) / .1), turn = (from, long) => at < 2 ? clamp((at - from) / long) : out; snake(g, turn(1.28, .14), turn(1.44, .3), turn(1.78, .14)); }      // first the border, then the shades, year by year, and the years last
  if (Math.abs(at - 3) < .32) { const a = at < 3 ? clamp((at - 2.8) / .15) : 1 - clamp((at - 3.2) / .1); corridor(g, a); names(g, a, g.boxes.map(([x, y, w, h]) => [x + w / 2, y + h / 2])); }
  if (g.mark && Math.abs(at - 6) < .4) { const a = at < 6 ? clamp((at - 5.8) / .12) : 1 - clamp((at - 6.25) / .1); pen.strokeStyle = tint(colors.ink, a); pen.lineWidth = 2; pen.strokeRect(...g.mark); }      // the longest sentence
  if (Math.abs(at - PAGE) < .3) { const a = at < PAGE ? clamp((at - PAGE + .18) / .16) : 1 - clamp((at - PAGE - .2) / .1), { lines, font, left } = g.sheet; pen.font = font; pen.textAlign = 'left'; pen.fillStyle = tint(colors.ink, a); for (const [text, y] of lines) pen.fillText(text, left + 16, y); }
  if (mix < 1) ask(); else blend = null;
}
const ask = () => { frame ||= requestAnimationFrame(draw); };

function labels(s, mix) {
  const g = places.about, i = Math.floor(s), f = s - i, real = Math.min(STEPS - 1, f < .5 ? i : i + 1), near = phase(real), alpha = real === i ? 1 - clamp((f - .25) / .15) : clamp((f - .8) / .12), ms = c.data.messages;
  if (alpha <= 0) return;
  const say = (text, x, y, align = 'center', tone = colors.muted, bold = false, px = 12) => { pen.font = `${bold ? 600 : 400} ${px}px Inter, system-ui, sans-serif`; pen.textAlign = align; pen.fillStyle = tint(tone, alpha * mix); pen.fillText(text, x, y); };
  if (real === 4) years(g, ms, alpha * mix);
  if (!g.S) scale(real, near, alpha * mix, say);
  const share = (n, all) => opt.count ? c.fmt(n) : `${c.fmt(n / all * 100)} %`;
  if ([1, 1.5, 2, 8].includes(near)) reading(g, alpha * mix);
  if ([1, 1.5, 2, 3, 6, 8].includes(near)) ms.forEach((m, k) => {
    if (m.year % (g.S ? 5 : 5) && k) return;
    const a = (k + .5) * g.year; if (!k && !g.S) return;
    if (g.S) say(String(m.year), g.L - 6, g.T + a + 4, 'right'); else say(String(m.year), g.L + a, g.H - g.B + 18, 'center', colors.muted, false, 13);
  });
  if (near === 1) extremes(g, ms, say, alpha * mix, ms.map(m => c.pieces(m).length), g.one, 'sentences');
  if (near === 1.5) { extremes(g, ms, say, alpha * mix, g.totalWords, g.oneWord, 'words'); const [x, y, w, h] = places[6][g.long]; g.mark = [g.S ? x - 1 : g.L + parts[g.long].i * g.year - 1, y - 1, g.S ? w + 2 : g.year + 2, g.S ? g.year + 2 : h + 2]; }
  if (near === 6) { const one = g.solo[turnOf(real)], v = opt.count ? one.sums : one.rate, best = v.indexOf(Math.max(...v)), u = g.tall * .96 * v[best] / one.peak, text = `${ms[best].year}: ${opt.count ? c.fmt(v[best]) : `${c.fmt(v[best] * 100)} %`}`;
    if (g.S) say(text, g.W - 2, g.T + Math.min(g.room - 4, (best + .5) * g.year + 14 + g.year), 'right', colors.ink, true); else say(text, clamp(g.L + (best + .5) * g.year, 60, g.W - 60), g.H - g.B - u - 8, 'center', colors.ink, true, 15); }
  if (near === 4 || near === 5) ORDER.forEach((k, j) => {
    const a = j * g.slot, name = c.topicName(k), mid = g.L + a + g.slot / 2;
    if (g.S) say(name, 0, g.T + a + 11, 'left', colors.ink, true, 12);
    else { const px = clamp(g.slot / 8, 11, 16); pen.font = `600 ${px}px Inter, system-ui, sans-serif`; const words = name.split(' '), rows = ['']; for (const w of words) { const next = `${rows.at(-1)} ${w}`.trim(); if (pen.measureText(next).width > g.slot - 10 && rows.at(-1)) rows.push(w); else rows[rows.length - 1] = next; } rows.slice(0, 4).forEach((r, n) => say(r, mid, g.H - g.B + px + 5 + n * (px + 2), 'center', colors.ink, true, px)); }
    if (near === 4) { const n = g.all.of(k), u = n / g.k1 * g.du1, share = `${c.fmt(n / g.all.n * 100)} %`, text = g.S || g.slot < 100 ? share : `${c.fmt(n)} · ${share}`; if (g.S) say(text, u + 6, g.T + a + g.off + g.thick / 2 + 4, 'left'); else say(text, mid, g.H - g.B - u - 9, 'center', colors.ink, false, clamp(g.slot / 9, 12, 16)); }
    else g.by.forEach((b, q) => { const n = b.of(k), u = n / g.k2 * g.rise[q], tone = colors[g.kings[q]]; if (g.S && g.half < 8) say(share(n, b.n), Math.max(...g.by.map((x, y) => x.of(k) / g.k2 * g.rise[y])) + 6 + q * 34, g.T + a + g.off + g.thick / 2 + 4, 'left', tone, true, 10.5); else if (g.S) say(share(n, b.n), u + 6, g.T + a + g.off + q * (g.half + 2) + g.half / 2 + 4, 'left', tone, true, 10.5); else say(share(n, b.n), g.L + a + g.off + q * (g.half + 8) + g.half / 2, g.H - g.B - u - 9, 'center', tone, true, clamp(g.slot / 9, 12, 16)); });
  });
}

// The shortest and the longest speech of each king, in sentences or in words, written where the neighbours leave room, with a line to its bar.
function extremes(g, ms, say, alpha, n, one, unit) {
  const px = g.S ? 11.5 : 15, base = g.H - g.B, put = []; pen.font = `600 ${px}px Inter, system-ui, sans-serif`;
  const near = (from, to) => Math.max(...n.filter((_, k) => (k + 1) * g.year > from && k * g.year < to)) * one, clash = (a, b) => a.x < b.x + b.wide + 8 && b.x < a.x + a.wide + 8 && Math.abs(a.y - b.y) < px + 3;
  const line = (x1, y1, x2, y2) => { pen.strokeStyle = tint(colors.ink, alpha); pen.lineWidth = 1; pen.beginPath(); pen.moveTo(g.L + x1, y1); pen.lineTo(g.L + x2, y2); pen.stroke(); };
  for (const q of g.kings) { const own = ms.flatMap((m, i) => m.king === q ? [i] : []);
    const items = [true, false].flatMap(top => { const goal = (top ? Math.max : Math.min)(...own.map(i => n[i])); return own.filter(i => n[i] === goal).map(i => { const text = `${ms[i].year}: ${c.fmt(goal)}${top && !g.S ? ` ${t(unit)}` : ''}`; return { top, i, text, wide: pen.measureText(text).width, end: goal * one }; }); });      // two years may tie: each has its label
    if (g.S) { const seated = []; for (const o of items) {
      const mid = (o.i + .5) * g.year, y = clamp(mid, 6, g.room - 4), far = near(y - 5, y + 5), spot = { x: far + 6, y: y + 4, wide: o.wide }, under = g.L + spot.x + o.wide > g.W;
      if (under) { spot.x = g.W - g.L - o.wide; spot.y = mid + g.year / 2 + 11; } while (put.some(b => clash(spot, b))) spot.y += 1;
      put.push(spot); seated.push([o, spot, mid, !under && far > o.end + 4]); }
      const low = Math.max(0, ...seated.map(([, spot]) => spot.y - g.room + 1));      // nothing under the edge of the drawing
      for (const [o, spot, mid, lined] of seated) { if (low) spot.y -= low; if (lined) line(o.end + 2, g.T + mid, spot.x - 3, g.T + mid); say(o.text, g.L + spot.x, g.T + spot.y, 'left', colors.ink, true, px); }
      continue; }
    // centred on its bar or to one side: of all the ways to seat them, the lowest one where no line goes through a label
    const seats = o => { const m = (o.i + .5) * g.year; return [m - o.wide / 2, m - 6, m - o.wide + 6].map((x, side) => { const a = clamp(x, 0, g.W - g.L - 10 - o.wide); return { ...o, x: a, m, y: base - near(a - 3, a + o.wide + 3) - 9, side }; }); };
    let best = null; const crosses = (a, b) => b.m > a.x - 3 && b.m < a.x + a.wide + 3 && b.y < a.y;
    const place = (left, list) => {
      if (!left.length) { const cost = list.reduce((x, o) => x + base - o.y + (o.side ? o.top ? 4 : 1 : 0) + list.filter(b => b !== o && crosses(o, b)).length * 1000, 0); if (!best || cost < best.cost) best = { cost, list }; return; }
      for (const o of seats(left[0])) { while (list.some(b => clash(o, b))) o.y -= 1; place(left.slice(1), [...list, o]); }
    };
    place(items.slice(0, 5), []);
    for (const o of best.list) { if (base - o.end - o.y > 15) line(o.m, o.y + 4, o.m, base - o.end - 2); say(o.text, g.L + o.x, o.y, 'left', colors.ink, true, px); }
  }
}

// The order in which a speech is read, while its sentences keep it: up beside the axis or, on a phone, to the right under the bars.
function reading(g, alpha) {
  const text = t('reading order'); pen.save(); pen.font = '500 13px Inter, system-ui, sans-serif'; pen.textAlign = 'left'; pen.strokeStyle = pen.fillStyle = tint(colors.ink, alpha); pen.lineWidth = 1.5; pen.lineJoin = pen.lineCap = 'round';
  if (g.S) pen.translate(g.L, g.H - 7); else { pen.translate(14, g.H - g.B); pen.rotate(-Math.PI / 2); }      // from here on, x runs along the speech
  const from = pen.measureText(text).width + 8, to = from + (g.S ? 44 : 34); pen.fillText(text, 0, 4); pen.beginPath(); pen.moveTo(from, 0); pen.lineTo(to, 0); pen.moveTo(to - 5, -4); pen.lineTo(to, 0); pen.lineTo(to - 5, 4); pen.stroke(); pen.restore();
}
// Wide screens: the axis, whose messages they are and what one piece is, written on the drawing itself.
function scale(real, near, alpha, say) {
  const g = places.about, ms = c.data.messages, base = g.H - g.B, line = (x1, y1, x2, y2, tone, w = 1) => { pen.strokeStyle = tint(tone, alpha); pen.lineWidth = w; pen.beginPath(); pen.moveTo(x1, y1); pen.lineTo(x2, y2); pen.stroke(); };
  if (near === 7) return;
  if (!near) {
    if (real || g.beside < 330) return; const [fx, fy, fw, fh] = g.first, y = fy + fh / 2, x = g.left - 6; line(x - 54, y, x, y, colors.ink, 1.5); say(t('one sentence'), x - 62, y + 5, 'right', colors.ink, true, 15 * g.z);
    pen.strokeStyle = tint(colors.ink, alpha); pen.lineWidth = 2; pen.strokeRect(fx - 1.5, fy - 1.5, fw + 2.5, fh + 2.5); return;
  }
  if ([1, 1.5, 2, 3, 6, 8].includes(near)) {
    const last = near === 6, part = last && !opt.count, spoken = near > 1 && near < 8, top = last ? g.solo[turnOf(real)].peak / .96 : spoken ? g.mostWords : g.most, by = [.05, .1, .2, 1, 2, 5, 10, 20, 50, 100, 200, 500].filter(x => part ? x < 1 : x >= 1).find(x => top / x <= 5) || 20;
    for (let v = by, first = true; v <= top; v += by) { const y = base - v / top * g.tall; line(g.L, y, g.W - 10, y, colors.grid); say(part ? `${c.fmt(v * 100)} %` : c.fmt(v), g.L - 8, y + 4, 'right', colors.muted, false, 13); if (first && !part) say(t(spoken ? 'words' : 'sentences'), g.L - (spoken ? 3 : 8), base + 1, 'right', colors.muted, false, spoken ? 10 : 11); first = false; }
    for (const q of g.kings) { const own = ms.flatMap((m, i) => m.king === q ? [i] : []), a = g.L + own[0] * g.year + 2, b = g.L + (own.at(-1) + 1) * g.year - 2; line(a, base + 29, b, base + 29, colors[q], 3); say(brief() ? q : `${q} · ${own.length} ${t('speeches')}`, (a + b) / 2, base + 49, 'center', colors[q], true, 14); }
  }
}

// --- the words that go with it --------------------------------------------------------
function wording(step) {
  const g = places.about, ms = c.data.messages, name = k => `<b><i style="background:${c.topicColor(k)}"></i>${c.esc(c.topicName(k))}</b>`, king = q => `<b><i style="background:${c.KING[q]}"></i>${q}</b>`, pct = x => `${c.fmt(x * 100)} %`;
  const real = ORDER.filter(k => k >= 0), first = [...real].sort((a, b) => g.all.of(b) - g.all.of(a))[0], move = real.map(k => ({ k, a: g.by[0].of(k) / g.by[0].n, b: g.by[1].of(k) / g.by[1].n })).sort((x, y) => (y.b - y.a) - (x.b - x.a)), up = move[0], down = move.at(-1);
  const alone = (title, q) => { const { sums, rate } = g.solo[q], v = opt.count ? sums : rate, best = v.indexOf(Math.max(...v)), none = sums.filter(x => x < .005).length;
    return [t(title), `${name(themes[q])}. ${t('The peak:')} ${ms[best].year}. ${!small() && brief() ? '' : none ? `${t('Speeches without a sentence about it:')} ${none}.` : t('It is in every speech.')}`]; };
  return [
    [`${c.fmt(c.data.messages.reduce((a, m) => a + c.pieces(m).length, 0))} ${t('sentences')}`, `${t('Each piece is a sentence of the Christmas speeches of the two kings.')} ${small() ? t('Tap one to read it.') : t('Move the pointer over one to read it.')}`],
    [t('Two kings'), g.kings.map(q => `<span class="flow-line">${king(q)} <span>${ms.filter(m => m.king === q).length} ${t('speeches')}, ${c.fmt(parts.filter(p => !p.extra && p.king === q).length)} ${t('sentences')}</span></span>`).join('')],
    [t('One after another'), t('The sentences in the order they were said, back and forth like a snake. Each speech goes from dark, its first sentence, to pale, its last.')],
    [`${ms.length} ${t('speeches')}`, t('Each block is a speech, dark at its start and pale at its end. The wider, the more sentences.')],
    [t('One by one'), t('Now each speech is on its own. It starts at the bottom, dark, and grows up to its last sentence, pale.')],
    [t('Each one, to its speech'), !small() ? t('Each column is a speech, from {a} to {b}. It starts at the bottom, dark. The taller, the more sentences.').replace('{a}', ms[0].year).replace('{b}', ms.at(-1).year) + (brief() ? '' : ` ${t('Marked, the shortest and the longest of each king.')}`) : `${ms[0].year}-${ms.at(-1).year}. ${g.kings.map(king).join(' ')}<br>${t('Marked, the shortest and the longest of each king.')}`],
    [t('By their words'), t('The more words, the larger the sentence. The longest, marked, is from {year}: {n} words.').replace('{year}', ms[parts[g.long].i].year).replace('{n}', words(parts[g.long]))],
    [t('What each one is about'), t('Each colour is a topic.')],
    [t('Sorted by topic'), t('The same sentences of each speech, put together by topic.')],
    [t('Each topic, one heap'), `${t('The largest:')} ${name(first)}, ${pct(g.all.of(first) / g.all.n)} ${t('of the words.')}${small() ? '' : ` ${t('Click a name to see that topic alone.')}`}`],
    [t('With each king'), `${name(up.k)} ${t('goes from')} ${pct(up.a)} ${t('up to')} ${pct(up.b)}${brief() ? '' : `; ${name(down.k)}, ${t('down from')} ${pct(down.a)} ${t('to just')} ${pct(down.b)}`}. ${g.kings.map(king).join(' ')}`],
    alone('One topic, year by year', 0), alone('Another topic, year by year', 1), alone('And one more, year by year', 2),
    [t('One speech, to read'), t('This is how the one from {year} starts. The colour beside each sentence is its topic.').replace('{year}', g.sheet.year)],
    [t('Now explore it yourself'), t('Search for a word, compare two speeches or open the one from the year you were born.')],
  ][step];
}
// Wide screens: the words sit where each drawing leaves room, beside the square, over the years or in the gap that the short bars leave.
function seat(step) {
  const g = places.about, say = root.querySelector('.flow-say'), chips = root.querySelector('.flow-topics'), s = stage(); s.classList.toggle('flow-first', !step); const grid = step === 4 && g.grid; s.dataset.step = step = phase(step); s.classList.toggle('flow-tight', brief()); s.style.setProperty('--z', g.z); s.style.setProperty('--chip', `${clamp(g.W / 92, 11, 14)}px`);
  s.style.setProperty('--cue', `${root.querySelector('.flow-ways').offsetTop}px`);
  if (g.S) { say.style.cssText = chips.style.cssText = ''; return; }
  const roof = canvas.offsetTop;
  const [x, w] = step === 7 ? [20, g.sheet.beside] : grid ? [grid.left - grid.beside - 30, grid.beside] : !step ? [g.left - g.beside - 40, g.beside] : step === 4 || step === 5 ? [g.L + 2 * g.slot + g.off, 5 * g.slot - g.off - 10] : [g.L, g.W - g.L - 10];
  say.style.left = `${x}px`; say.style.width = `${w}px`; say.style.top = step ? `${roof + 4}px` : `${roof + (g.H - say.offsetHeight) / 2 - 20 * g.z}px`;
  chips.style.left = `${step === 7 ? x : g.L}px`; chips.style.width = `${step === 7 ? w : g.W - g.L - 10}px`; chips.style.top = `${roof + say.offsetHeight + 10}px`;
}
function dress() {
  const step = clamp(Math.floor(at + .5 ), 0, STEPS - 1), key = `${step} ${opt.two} ${opt.count} ${themes}`;
  if (shown === key) return; shown = key;
  clearTimeout(later); later = setTimeout(() => { if (root?.isConnected && !root.hidden) keep(); }, 500);       // the address follows the scroll
  const [title, text] = wording(step); root.querySelector('h2').textContent = title; root.querySelector('header p').innerHTML = text; seat(step);
  const ways = { 7: `<button type="button" class="flow-own" data-full="${places.about.sheet.year}">${t('Read it whole')}</button>`, 8: `<button type="button" class="flow-own" data-page="home">${t('Explore')}</button><button type="button" class="flow-auto" data-full="${places.about.sheet.year}">${t('Read the speeches')}</button>` };
  root.querySelector('.flow-topics').innerHTML = ways[phase(step)] || ORDER.map(k => `<button type="button" class="chip" data-flow-topic="${k}" aria-pressed="${phase(step) === 6 && themes[turnOf(step)] === k}"><i style="background:${c.topicColor(k)}"></i>${c.esc(c.topicName(k))}</button>`).join('');
  const chips = root.querySelector('.flow-topics'), chosen = chips.querySelector('[aria-pressed=true]'); if (chosen) chips.scrollLeft = chosen.offsetLeft - chips.offsetLeft - 40;
  const choice = (name, on, list) => `<span class="way" role="group" aria-label="${t(name)}">${list.map(([v, label]) => `<button type="button" data-flow-${on}="${v}" aria-pressed="${String(opt[on]) === v}">${t(label)}</button>`).join('')}</span>`;
  root.querySelector('.flow-ways').innerHTML = choice('Topics of each sentence', 'two', brief() ? [['false', 'One topic'], ['true', 'Two topics']] : [['false', 'One topic per sentence'], ['true', 'Main and second topic']]) + (phase(step) === 5 || phase(step) === 6 ? choice('Amount', 'count', brief() ? [['false', '%'], ['true', 'Words']] : [['false', '% of the words'], ['true', 'Number of words']]) : '');
  root.querySelector('.flow-ways').style.visibility = phase(step) >= 2 && phase(step) < 7 ? '' : 'hidden'; root.querySelector('.flow-topics').style.visibility = phase(step) >= 2 && (small() || phase(step) < 4 || phase(step) >= 6) ? '' : 'hidden';
  root.querySelector('.flow-dots').innerHTML = `<button type="button" class="tour" data-flow-play aria-label="${playing ? t('Pause') : t('Play')}">${playing ? '❚❚' : '▶'}${brief() ? '' : ` ${playing ? t('Pause') : t('Play')}`}</button>${Array.from({ length: STEPS }, (_, k) => `<button type="button" data-flow-step="${k}" aria-label="${k + 1}. ${c.esc(wording(k)[0])}" title="${c.esc(wording(k)[0])}"${k === step ? ' aria-current="step"' : ''}></button>`).join('')}`;
}

// --- the scroll and the buttons --------------------------------------------------------
const track = () => root.querySelector('.flow'), stage = () => root.querySelector('.flow-stage');
const reach = () => track().offsetHeight - stage().offsetHeight;
function follow() { if (!root || root.hidden) return; const run = reach(); if (run <= 0) return; const s = clamp((stage().getBoundingClientRect().top - track().getBoundingClientRect().top) / run) * (STEPS - 1 + HOLD); at = Math.min(STEPS - 1, still() ? Math.round(s) : s); dress(); ask(); }
function go(step, smooth = true, exact = false) { const box = root.closest('.view'), top = track().getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - parseFloat(getComputedStyle(stage()).top || 0); box.scrollTo({ top: top + reach() * (step + (step && !exact ? .06 : 0)) / (STEPS - 1 + HOLD), behavior: smooth && !still() ? 'smooth' : 'auto' }); }
// It never starts by itself: the reader scrolls, or presses Play.
function play() {
  stay();
  if (playing) { cancelAnimationFrame(playing); playing = 0; shown = -1; return dress(); }
  if (still()) return go(at >= STEPS - 1 ? 0 : Math.round(at) + 1, false);
  const box = root.closest('.view'), start = at >= STEPS - 1.05 ? 0 : at; if (!start) go(0, false);
  const zero = box.scrollTop, all = reach() * (1 - start / (STEPS - 1 + HOLD)), last = (STEPS - start) * 2300, t0 = performance.now();
  const tick = now => { const f = clamp((now - t0) / last); box.scrollTop = zero + all * f; playing = f < 1 && !root.hidden ? requestAnimationFrame(tick) : 0; if (!playing) { shown = -1; dress(); if (f === 1 && !root.hidden) landing.timer = setTimeout(() => { if (root?.isConnected && !root.hidden && at > STEPS - 1.2) c.land(); }, 2200); } };      // whoever pressed Play ends in Explore, on the same drawing
  playing = requestAnimationFrame(tick); shown = -1; dress();
}
function change(set) { const was = seen; Object.assign(opt, set); layouts(); if (was && !still()) blend = { at: performance.now(), was }; dress(); ask(); }
export function press(e) {
  const b = e.target.closest?.('[data-flow-step],[data-flow-play],[data-flow-two],[data-flow-count],[data-flow-topic]'); if (!b) return false;
  const d = b.dataset; stay();
  if ('flowPlay' in d) play();
  else if (d.flowStep) go(Number(d.flowStep));
  else if (d.flowTwo) change({ two: d.flowTwo === 'true' });
  else if (d.flowCount) change({ count: d.flowCount === 'true' });
  else { const step = Math.round(at), alone = phase(step) === 6; themes[alone ? turnOf(step) : 0] = Number(d.flowTopic); change({}); if (!alone) go(SOLO); }
  return true;
}
// The canvas says which sentence is under the pointer in the same words as the other drawings, so that the tooltip and the click are theirs.
function point(e) {
  const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, was = over, d = canvas.dataset; over = null;
  if (seen) for (let j = 0; j < seen.length; j++) { const { q, alpha } = seen[j] || {}; if (alpha > .5 && x >= q[0] && x <= q[0] + q[2] && y >= q[1] && y <= q[1] + q[3]) over = j; }
  if (over == null && seen && Math.round(at) === PAGE) for (let j = 0; j < seen.length; j++) { const { q, alpha } = seen[j] || {}; if (alpha > .5 && x > q[0] && y >= q[1] && y <= q[1] + q[3]) over = j; }      // on the page, the words count too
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
  const tall = Math.max(330, free), was = size.W ? at : null, before = track().offsetHeight; stage().style.height = `${tall}px`; track().style.height = `${tall + (STEPS - 1 + HOLD) * Math.max(420, tall) * .72}px`;
  const W = canvas.clientWidth, H = canvas.clientHeight, dpr = Math.min(2, devicePixelRatio || 1); if (!W || !H) return;
  if (W !== size.W || H !== size.H) { size = { W, H }; canvas.width = W * dpr; canvas.height = H * dpr; pen = canvas.getContext('2d'); pen.scale(dpr, dpr); layouts(); shown = -1; }
  if (was && !playing && Math.abs(track().offsetHeight - before) > 1) go(was, false, true);      // another size of window, the same step
  follow();
}
export function start(ctx, section, save) {
  c = ctx; keep = save; const fresh = root !== section; root = section; canvas = root.querySelector('canvas');
  if (fresh) {
    build(); size = { W: 0, H: 0 }; shown = -1; seen = blend = over = null; playing = 0;
    new ResizeObserver(fit).observe(canvas); canvas.addEventListener('pointermove', point); canvas.addEventListener('pointerdown', point); canvas.addEventListener('pointerleave', () => { over = null; ask(); });
    const box = root.closest('.view');
    if (!box.flowing) { box.flowing = true; addEventListener('scroll', follow, { capture: true, passive: true }); new ResizeObserver(fit).observe(box);
      for (const kind of ['wheel', 'touchstart']) box.addEventListener(kind, () => { stay(); if (playing) play(); }, { passive: true });
      new MutationObserver(() => { if (root?.isConnected && !root.hidden) { dye(); shown = -1; dress(); ask(); } }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); }
  }
  dye(); fit();
}
// The step and the choices go in the address, like everything else.
export const write = p => { if (!c) return; const step = Math.round(at); if (step) p.set('step', step + 1); if (opt.two) p.set('topics', 2); if (opt.count) p.set('count', 1); const q = turnOf(step); if (phase(step) === 6 && themes[q] !== FIRST[q]) p.set('topic', themes[q]); };
export const read = p => { opt.two = p.get('topics') === '2'; opt.count = p.get('count') === '1'; const step = clamp(Number(p.get('step') || 1) - 1, 0, STEPS - 1), k = Number(p.get('topic')); themes.splice(0, themes.length, ...FIRST); if (p.has('topic') && ORDER.includes(k)) themes[turnOf(step)] = k; return step; };
export const jump = step => { if (root && !root.hidden) { layouts(); go(step, false); follow(); } };
export const step = () => Math.round(at);
