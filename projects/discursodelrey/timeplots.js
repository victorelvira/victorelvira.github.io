// The plots along time of the Christmas view. Each one returns the inside of its section; `tip` says what is under the pointer.
// Everything they need from christmas.js arrives in `c`, so this file keeps no state.
import { t } from './i18n.js?v=0.25.0';

// What was happening. Dates everybody can check; they are marks to read by, not causes.
const EVENTS = [[1978, 'Constitution'], [1981, 'Attempted coup'], [1986, 'Into Europe'], [1992, 'Olympics and Expo'], [2004, 'Madrid bombings'], [2008, 'Financial crisis'], [2014, 'Felipe VI'], [2020, 'Pandemic']];
const PULSE = [['I', /^(yo|mi|mis|me|mio|mia|mios|mias|conmigo)$/], ['We', /^(nosotros|nosotras|nos|nuestr[oa]s?)$/], ['You', /^(vosotros|vosotras|os|vuestr[oa]s?)$/], ['Spain, Spaniards', /^(españa|español(es|as?)?)$/],
  ['The future', /^(futuros?|futuras?|mañana|porvenir)$/], ['No, never, nobody', /^(no|nunca|jamas|nadie|nada|ni|tampoco|ningun[oa]?)$/], ['Questions', '¿'], ['Exclamations', '¡']];
const spot = (el, e) => new DOMPoint(e.clientX, e.clientY).matrixTransform(el.ownerSVGElement.getScreenCTM().inverse());     // the pointer, in the units of the drawing
const small = () => innerWidth <= 640;
const curve = pts => pts.map(([x, y], i) => i ? `C${(pts[i - 1][0] + x) / 2} ${pts[i - 1][1]} ${(pts[i - 1][0] + x) / 2} ${y} ${x} ${y}` : `${x} ${y}`).join('');
const smooth = (v, w) => v.map((_, i) => { let a = 0, b = 0; v.forEach((x, j) => { const k = Math.exp(-.5 * ((i - j) / w) ** 2); a += k * x; b += k; }); return a / b; });

// --- 1. the river: how many words go to each topic ---------------------------------
export function river(c) {
  const ms = c.data.messages, n = ms.length, S = small(), W = S ? 500 : 1160, H = S ? 450 : c.tall.river || 400, T = S ? 84 : 48, B = 26;
  const x = i => 6 + i * (W - 12) / (n - 1), topics = [...c.data.topics.keys()];
  const raw = topics.map(k => ms.map(m => c.blocks(m).reduce((a, b) => a + (b.topic === k ? b.n : 0), 0))), flow = raw.map(v => smooth(v, 1.1));
  const total = ms.map((_, i) => flow.reduce((a, v) => a + v[i], 0)), scale = (H - T - B) / Math.max(...total), mid = T + (H - T - B) / 2;
  let base = total.map(v => mid - v * scale / 2), body = '', names = '';
  for (const k of topics) {
    const top = base, low = top.map((y, i) => y + flow[k][i] * scale), off = c.state.topic != null && c.state.topic !== k;
    body += `<path d="M${curve(top.map((y, i) => [x(i), y]))}L${curve(low.map((y, i) => [x(i), y]).reverse())}Z" fill="${c.topicColor(k)}" stroke="var(--paper)" stroke-width="1.5" opacity="${off ? .12 : 1}" data-t="${k}"/>`;
    const from = Math.ceil(n * .12), to = Math.floor(n * .88);
    let at = from; for (let i = from; i < to; i++) if (flow[k][i] > flow[k][at]) at = i;
    if (!off && !S && flow[k][at] * scale > 22) names += `<text x="${x(at)}" y="${(top[at] + low[at]) / 2 + 5}" class="name mid">${c.esc(c.topicName(k))}</text>`;
    base = low;
  }
  const marks = EVENTS.map(([year, label], j) => {
    const i = ms.findIndex(m => m.year === year), px = x(i), y = S ? 14 + (j % 4) * 17 : 14 + (j % 2) * 16, end = px > W * .86;
    return `<line x1="${px}" x2="${px}" y1="${y + 4}" y2="${H - B}" class="event"/><text x="${px + (end ? -4 : 4)}" y="${y}" class="tick${end ? ' end' : ''}">${t(label)}</text>`;
  }).join('');
  const ticks = ms.map((m, i) => m.year % (S ? 10 : 5) ? '' : `<text x="${x(i)}" y="${H - 7}" class="tick${i ? ' mid' : ''}">${m.year}</text>`).join('');
  const step = (W - 12) / (n - 1), hit = ms.map((m, i) => `<rect x="${x(i) - step / 2}" y="${T - 6}" width="${step}" height="${H - T - B + 6}" class="hit" data-year="${m.year}" data-plot="river" data-i="${i}"/>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${t('The river of topics')}">${body}${marks}${names}${ticks}${hit}</svg>`;
}

// --- the two times at once: years across, the message itself from top to bottom -----
const WHERE = ['familia*', 'dios', 'paz', 'europ*', 'terrorismo', 'crisis', 'constitución', 'futuro'];
export function woven(c) {
  const ms = c.data.messages, n = ms.length, S = small(), W = S ? 500 : 820, H = S ? 520 : 560, T = 24, B = 26, L = S ? 0 : 66, u = (W - L) / n, tall = H - T - B, word = c.state.word;
  let svg = '', dots = '';
  ms.forEach((m, i) => {
    const all = c.blocks(m), size = all.reduce((a, b) => a + b.n, 0), x = L + i * u;
    let y = T;
    for (const b of all) {
      const h = b.n / size * tall; if (!h) continue;
      svg += `<rect x="${x + .75}" y="${y}" width="${u - 1.5}" height="${Math.max(.5, h - 1)}" fill="${c.topicColor(b.topic)}" opacity="${c.state.topic != null && c.state.topic !== b.topic ? .1 : .8}" data-t="${b.topic}"/>`; y += h;
    }
    svg += `<rect x="${x + .75}" y="${T - 7}" width="${u - 1.5}" height="4" fill="${c.KING[m.king]}"/>`;
    for (const at of c.where(m, word)) dots += `<circle cx="${x + u / 2}" cy="${T + at * tall}" r="4" fill="var(--paper)" stroke="var(--ink)" stroke-width="2"/>`;
    if (m.year % (S ? 10 : 5) === 0) svg += `<text x="${x + u / 2}" y="${H - 7}" class="tick mid">${m.year}</text>`;
    dots += `<rect x="${x}" y="${T - 8}" width="${u}" height="${tall + 8}" class="hit" data-year="${m.year}" data-plot="woven" data-i="${i}" data-top="${T}" data-tall="${tall}" data-h="${H}"/>`;
  });
  if (!S) svg += [[t('beginning'), .02], [t('middle'), .51], [t('end'), 1]].map(([label, at]) => `<text x="${L - 8}" y="${T + at * tall}" class="tick end">${label}</text>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${t('The two times at once')}">${svg}${dots}</svg>`;
}
export function places(c) {
  const ms = c.data.messages, W = 260, H = 130, u = W / ms.length;
  return WHERE.map(w => `<button type="button" data-word="${w}" aria-pressed="${c.state.word === w}"><b>${w}</b><svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><rect width="${W}" height="${H}" fill="var(--cell)"/><line x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}" class="grid"/>${ms.map((m, i) => c.where(m, w).map(at => `<circle cx="${(i + .5) * u}" cy="${4 + at * (H - 8)}" r="3.2" fill="${c.KING[m.king]}" fill-opacity=".7"/>`).join('')).join('')}</svg></button>`).join('');
}

// --- 2. the lives of words: a mountain per word, in the order of their summits ------
// Each word has its own band, tinted one yes and one no, and no mountain climbs out of it. On a wide screen, two columns.
export function lives(c) {
  const all = c.data.lives.map((w, r) => ({ ...w, r })), half = Math.ceil(all.length / 2);
  return small() ? range(c, all, 500, 46, 0) : `<div class="ranges">${range(c, all.slice(0, half), 620, 36, 0)}${range(c, all.slice(half), 620, 36, 1)}</div>`;
}
function range(c, list, W, row, id) {
  const ms = c.data.messages, n = ms.length, L = small() ? 126 : 150, up = row - 7, T = 24, H = T + list.length * row + 24;
  const x = i => L + 8 + i * (W - L - 16) / (n - 1), first = ms.findIndex(m => m.king === 'Felipe VI'), at = (x(first - 1) + x(first)) / 2 / W;
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${t('The life of words')}"><defs><linearGradient id="reigns${id}" gradientUnits="userSpaceOnUse" x1="0" x2="${W}" y1="0" y2="0"><stop offset="${at}" stop-color="${c.KING['Juan Carlos I']}"/><stop offset="${at}" stop-color="${c.KING['Felipe VI']}"/></linearGradient></defs>`;
  list.forEach((w, k) => { if (k % 2 === 0) svg += `<rect x="0" y="${T + k * row}" width="${W}" height="${row}" class="band"/>`; });
  for (const [i, m] of ms.entries()) if (m.year % 10 === 0) svg += `<line x1="${x(i)}" x2="${x(i)}" y1="${T}" y2="${H - 24}" class="grid"/>${[15, H - 7].map(y => `<text x="${x(i)}" y="${y}" class="tick mid">${m.year}</text>`).join('')}`;
  list.forEach((w, k) => {
    const y = T + (k + 1) * row - 2, top = Math.max(...w.rate), line = curve(w.rate.map((v, i) => [x(i), y - v / top * up]));
    svg += `<path d="M${line}L${x(n - 1)} ${y}L${x(0)} ${y}Z" fill="url(#reigns${id})" fill-opacity=".85"/><text x="${L}" y="${y - row / 2 + 7}" class="word end">${c.esc(w.word)}</text>`
      + `<rect x="0" y="${T + k * row}" width="${W}" height="${row}" class="hit" data-word="${c.esc(w.word)}" data-plot="lives" data-i="${w.r}" data-from="${x(0)}" data-to="${x(n - 1)}" data-w="${W}"/>`;
  });
  return svg + '</svg>';
}

// --- 3. the journey: every message a point, near when they share words --------------
export function journey(c) {
  const ms = c.data.messages, { at, way } = c.data.near, W = 560, H = 520, x = v => W / 2 + v * (W / 2 - 34), y = v => H / 2 - v * (H / 2 - 30);
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${t('The journey of the speech')}">`;
  for (let i = 1; i < way.length; i++) svg += `<line x1="${x(way[i - 1][0])}" y1="${y(way[i - 1][1])}" x2="${x(way[i][0])}" y2="${y(way[i][1])}" stroke="${c.KING[ms[i].king]}" stroke-width="${3 + 5 * i / way.length}" stroke-linecap="round" opacity=".45"/>`;
  at.forEach(([a, b], i) => { svg += `<circle cx="${x(a)}" cy="${y(b)}" r="6" fill="${c.KING[ms[i].king]}" stroke="var(--paper)" stroke-width="2"/>`; });
  way.forEach(([a, b], i) => { if (ms[i].year % 5 === 0 || i === way.length - 1 && ms[i].year % 5 > 2) svg += `<text x="${x(a)}" y="${y(b) + 5}" class="name mid">${ms[i].year}</text>`; });
  at.forEach(([a, b], i) => { svg += `<circle cx="${x(a)}" cy="${y(b)}" r="13" class="hit" data-year="${ms[i].year}" data-plot="journey" data-i="${i}"/>`; });
  return svg + '</svg>';
}

// --- 4. every year against every year -----------------------------------------------
export function alike(c) {
  const ms = c.data.messages, n = ms.length, S = c.data.near.like, L = 40, side = 480, u = side / n, W = L + side, flat = S.flatMap((r, i) => r.filter((_, j) => j !== i)).sort((a, b) => a - b);
  const low = flat[Math.floor(flat.length * .1)], high = flat[Math.floor(flat.length * .985)];
  let svg = `<svg viewBox="0 0 ${W} ${L + side}" role="img" aria-label="${t('Which years sound alike')}">`;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const v = i === j ? 0 : Math.max(0, Math.min(1, (S[i][j] - low) / (high - low)));
    svg += `<rect x="${(L + j * u).toFixed(1)}" y="${(L + i * u).toFixed(1)}" width="${(u + .1).toFixed(1)}" height="${(u + .1).toFixed(1)}" fill="${i === j ? 'var(--edge)' : `color-mix(in oklab, var(--accent) ${Math.round(v * 100)}%, var(--cell))`}" data-year="${ms[i].year}" data-plot="alike" data-i="${i}" data-j="${j}"/>`;
  }
  ms.forEach((m, i) => { if (m.year % 10 === 0) svg += `<text x="${L + (i + .5) * u}" y="${L - 8}" class="tick mid">${m.year}</text><text x="${L - 5}" y="${L + (i + .5) * u + 4}" class="tick end">${m.year}</text>`; });
  const cut = L + ms.findIndex(m => m.king === 'Felipe VI') * u;
  return svg + `<path d="M${cut} ${L}V${L + side}M${L} ${cut}H${L + side}" stroke="${c.KING['Felipe VI']}" stroke-width="2"/></svg>`;
}

// --- 5. what changes and what does not ----------------------------------
const beat = (m, what) => (typeof what === 'string' ? m.paras.join(' ').split(what).length - 1 : m.toks.filter(w => what.test(w)).length) / m.words * 1000;
// Every measure asked the same two questions: does it move with the years, and does it move when the king changes?
// With 16 measures and two questions each, only an agreement above FIRM is hard to get by chance (Bonferroni, 52 messages).
const FIRM = .43;
export function trends(c) {
  const ms = c.data.messages, felipe = ms.map(m => Number(m.king === 'Felipe VI')), years = ms.map(m => m.year);
  const rows = axes(c).filter(([k]) => k !== 'year' && k !== 'fresh').map(([key, label, value, how]) => {      // new words fall by construction: left out
    const v = ms.map(value), y = together(years, v), k = together(felipe, v), mean = f => { const w = v.filter((_, i) => felipe[i] === f); return w.reduce((p, q) => p + q, 0) / w.length; };
    return { key, label, how, v, r: Math.abs(k) > Math.abs(y) ? k : y, king: Math.abs(k) > Math.abs(y), a: mean(0), b: mean(1) };
  }).sort((p, q) => Math.abs(q.r) - Math.abs(p.r));
  const W = 330, H = 92, B = 16, u = W / ms.length;
  const draw = ({ key, v, label }, h, foot) => { const top = Math.max(...v) || 1, base = h - foot, line = curve(smooth(v, 3).map((q, i) => [(i + .5) * u, base - q / top * (base - 4)]));
    return `<svg viewBox="0 0 ${W} ${h}" role="img" aria-label="${c.esc(label)}">${v.map((q, i) => `<rect x="${i * u + .7}" y="${base - q / top * (base - 4)}" width="${u - 1.4}" height="${q / top * (base - 4)}" rx="1.5" fill="${c.KING[ms[i].king]}" opacity=".5"/>`).join('')}<path d="M${line}" fill="none" stroke="var(--ink)" stroke-width="1.8"/>${foot ? [1980, 2000, 2020].map(y => `<text x="${(ms.findIndex(m => m.year === y) + .5) * u}" y="${h - 3}" class="tick mid">${y}</text>`).join('') : ''}${ms.map((m, i) => `<rect x="${i * u}" y="0" width="${u}" height="${h}" class="hit" data-year="${m.year}" data-plot="trend" data-i="${i}" data-key="${key}"/>`).join('')}</svg>`; };
  const means = r => `<small><i style="background:${c.KING['Juan Carlos I']}"></i>${write(c, r.a, r.how)} → <i style="background:${c.KING['Felipe VI']}"></i>${write(c, r.b, r.how)}</small>`;
  const firm = rows.filter(r => Math.abs(r.r) >= FIRM), flat = rows.filter(r => Math.abs(r.r) < FIRM);
  return `<div class="pulse">${firm.map(r => `<figure><figcaption><b>${c.esc(r.label)}</b><br><span class="way">${r.r > 0 ? '▲' : '▼'} ${r.king ? r.r > 0 ? t('more with Felipe VI') : t('less with Felipe VI') : r.r > 0 ? t('rises with the years') : t('falls with the years')}</span> ${means(r)}</figcaption>${draw(r, H, B)}</figure>`).join('')}</div>
    <h3>${t('No clear change')}</h3><div class="flat">${flat.map(r => `<figure><figcaption>${c.esc(r.label)} ${means(r)}</figcaption>${draw(r, 30, 0)}</figure>`).join('')}</div>`;
}

// --- words per sentence: every sentence a dot, as high as it is long ------------------
// The height goes by square root, so the short ones, which are most, do not pile up on the ground.
export function sentences(c) {
  const ms = c.data.messages, S = small(), W = S ? 500 : 1160, H = S ? 520 : c.tall.sent || 460, L = 34, low = S ? 84 : 78, B = 22, T = 8, u = (W - L) / ms.length, base = H - B - low - 24, most = Math.max(...ms.flatMap(m => c.pieces(m).map(s => s.n)));
  const y = v => base - Math.sqrt(v / most) * (base - T), x = i => L + i * u, all = ms.map(m => c.pieces(m).map(s => s.n).sort((a, b) => a - b)), at = (v, q) => { const p = (v.length - 1) * q, k = Math.floor(p); return v[k] + (v[Math.min(k + 1, v.length - 1)] - v[k]) * (p - k); };
  const share = all.map(v => v.filter(n => n <= SHORT).length / v.length), top = Math.max(...share), foot = H - B;
  const grid = [10, 25, 50, 100, 150].map(v => `<line x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="var(--grid)"/><text x="${L - 6}" y="${y(v) + 4}" class="tick end">${v}</text>`).join('');
  const cols = ms.map((m, i) => { const p = c.pieces(m), v = all[i];
    return `<rect x="${x(i) + 1}" y="${y(at(v, .75))}" width="${u - 2}" height="${y(at(v, .25)) - y(at(v, .75))}" rx="2" fill="${c.KING[m.king]}" opacity=".16"/>${p.map((s, k) => `<circle cx="${(x(i) + 3 + (k + .5) / p.length * (u - 6)).toFixed(1)}" cy="${y(s.n).toFixed(1)}" r="${S ? 1.8 : 2.4}" fill="${c.KING[m.king]}" class="dot" data-plot="win" data-year="${m.year}" data-i="${i}" data-piece="${k}" data-t="${s.topic}"/>`).join('')}`
      + `<rect x="${x(i) + 1}" y="${foot - share[i] / top * low}" width="${u - 2}" height="${share[i] / top * low}" rx="2" fill="${c.KING[m.king]}" class="brief" data-year="${m.year}" data-plot="few" data-i="${i}" data-v="${share[i]}"/>`
      + (m.year % (S ? 10 : 5) ? '' : `<text x="${x(i) + u / 2}" y="${H - 5}" class="tick mid">${m.year}</text>`); }).join('');
  const line = curve(smooth(all.map(v => at(v, .5)), 1.6).map((v, i) => [x(i) + u / 2, y(v)]));
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${t('Words per sentence')}">${grid}${cols}<path d="M${line}" class="mid-line"/><text x="${L}" y="${foot - low - 8}" class="tick">${t('Share of short sentences, of ten words or fewer')}</text></svg>`;
}
const SHORT = 10;
// What the drawing says, in figures: the averages of the messages of each king.
export function sentencesSay(c) {
  const ms = c.data.messages, avg = v => v.reduce((a, b) => a + b, 0) / v.length, of = (king, f) => avg(ms.filter(m => m.king === king).map(f)), short = m => c.pieces(m).filter(s => s.n <= SHORT).length / c.pieces(m).length * 100, [J, F] = Object.keys(c.KING);
  const mine = ms.filter(m => m.king === F).sort((a, b) => short(a) - short(b)), lo = mine[0], hi = mine.at(-1);
  return `<p class="say"><b>${t('The average hardly changes:')}</b> ${c.fmt(of(J, m => m.sentence), 1)} ${t('words with')} ${J}, ${c.fmt(of(F, m => m.sentence), 1)} ${t('with')} ${F}. <b>${t('There are more short sentences:')}</b> ${t('from')} ${c.fmt(of(J, short))} % ${t('to')} ${c.fmt(of(F, short))} %, ${t('though it jumps from one year to another:')} ${c.fmt(short(lo))} % ${t('in')} ${lo.year}, ${c.fmt(short(hi))} % ${t('in')} ${hi.year}.</p>`;
}

// --- the vocabulary: a line per message, and the messages of each king one after another ---
// Up go the different words, across the words read. Two ramps, one per king, and the darker the later.
const RAMP = { 'Juan Carlos I': ['var(--jc-old)', 'var(--jc-new)'], 'Felipe VI': ['var(--fvi-old)', 'var(--fvi-new)'] };
const tone = (c, i) => { const ms = c.data.messages, mine = ms.filter(m => m.king === ms[i].king), [from, to] = RAMP[ms[i].king]; return `color-mix(in oklab, ${to} ${Math.round(mine.indexOf(ms[i]) / (mine.length - 1) * 100)}%, ${from})`; };
let grown = null;                                  // {each: a curve per message, all: a curve per king, with the message every point belongs to}
function growth(c) {
  if (grown) return grown;
  const ms = c.data.messages, walk = (toks, seen, n0, step) => { const out = []; toks.forEach((w, k) => { seen.add(w); if ((k + 1) % step === 0 || k === toks.length - 1) out.push([n0 + k + 1, seen.size]); }); return out; };
  const each = ms.map(m => [[0, 0], ...walk(m.toks, new Set(), 0, 12)]), all = {};
  for (const king of Object.keys(c.KING)) { const seen = new Set(); let n = 0; all[king] = [[0, 0, ms.findIndex(m => m.king === king)]]; ms.forEach((m, i) => { if (m.king !== king) return; all[king].push(...walk(m.toks, seen, n, 60).map(p => [...p, i])); n += m.toks.length; }); }
  return grown = { each, all };
}
const field = (kind, top) => { const S = small(), W = S ? 500 : kind === 'each' ? 700 : 460, H = S ? 420 : 480, L = 46, B = 28, T = 10, R = S ? 40 : 34; return { W, H, L, B, T, R, x: v => L + v / top[0] * (W - L - R), y: v => H - B - v / top[1] * (H - B - T) }; };
const tops = lines => [Math.max(...lines.map(l => l.at(-1)[0])), Math.max(...lines.map(l => l.at(-1)[1]))];
const trace = (l, f) => `M${l.map(p => `${f.x(p[0]).toFixed(1)} ${f.y(p[1]).toFixed(1)}`).join('L')}`;
export function vocabulary(c) {
  const { each, all } = growth(c), ms = c.data.messages, kings = Object.keys(c.KING);
  const frame = (f, top) => nice(0, top[1]).map(v => `<line x1="${f.L}" x2="${f.W - f.R}" y1="${f.y(v)}" y2="${f.y(v)}" class="grid"/><text x="${f.L - 6}" y="${f.y(v) + 4}" class="tick end">${c.fmt(v)}</text>`).join('') + nice(0, top[0]).filter(Boolean).map(v => `<text x="${f.x(v)}" y="${f.H - 8}" class="tick mid">${c.fmt(v)}</text>`).join('');
  const over = (f, kind) => `<g class="lit"></g><rect x="${f.L}" y="0" width="${f.W - f.L}" height="${f.H - f.B}" class="hit" data-year="" data-plot="vocab" data-kind="${kind}"/>`;
  const a = tops(each), f = field('each', a), b = tops(Object.values(all)), g = field('all', b);
  const at = 800, mean = king => { const v = ms.map((m, i) => m.king === king && m.toks.length >= at ? new Set(m.toks.slice(0, at)).size : 0).filter(Boolean); return v.reduce((p, q) => p + q, 0) / v.length; };
  return `<div class="split two"><div><h3>${t('Each speech')}</h3><p class="say">${kings.map(k => `<span class="ramp"><i style="background:linear-gradient(90deg in oklab, ${RAMP[k]})"></i>${k}, ${ms.find(m => m.king === k).year}–${ms.findLast(m => m.king === k).year}</span>`).join(' ')}</p>
    <svg viewBox="0 0 ${f.W} ${f.H}" role="img" aria-label="${t('Each speech')}">${frame(f, a)}<g class="lines">${each.map((l, i) => `<path d="${trace(l, f)}" fill="none" stroke="${tone(c, i)}" stroke-width="1.7"/>`).join('')}</g>${over(f, 'each')}</svg>
    <p class="say">${t('In their first 800 words, the average of different words is')} ${kings.map(k => `${c.fmt(mean(k))} (${k})`).join(` ${t('and')} `)}.</p></div>
    <div><h3>${t('All of them, one after another')}</h3><p class="say">${t('The steeper the line, the more new words still appear.')}</p>
    <svg viewBox="0 0 ${g.W} ${g.H}" role="img" aria-label="${t('All of them, one after another')}">${frame(g, b)}<g class="lines">${kings.map(k => all[k].slice(1).reduce((runs, p, j) => { if (!runs.length || runs.at(-1).i !== p[2]) runs.push({ i: p[2], l: [all[k][j]] }); runs.at(-1).l.push(p); return runs; }, []).map(r => `<path d="${trace(r.l, g)}" fill="none" stroke="${tone(c, r.i)}" stroke-width="3"/>`).join('')).join('')}</g>${over(g, 'all')}</svg></div></div>`;
}
// The curve nearest to the pointer: it is drawn again on top, with its year, and a click opens that message.
export function nearest(c, el, e) {
  const { each, all } = growth(c), ms = c.data.messages, one = el.dataset.kind === 'each', lines = one ? each : Object.values(all), f = field(el.dataset.kind, tops(lines)), p = spot(el, e);
  let best = null;
  lines.forEach((l, k) => l.forEach(q => { const d = Math.hypot(f.x(q[0]) - p.x, f.y(q[1]) - p.y); if (!best || d < best.d) best = { d, k, q }; }));
  const i = one ? best.k : best.q[2], x = f.x(best.q[0]), y = f.y(best.q[1]), end = each[i].at(-1), svg = el.ownerSVGElement;
  svg.classList.add('on'); el.dataset.year = ms[i].year;
  const line = one ? each[i] : all[ms[i].king].filter(q => q[2] === i);
  svg.querySelector('.lit').innerHTML = `<path d="${trace(line, f)}" fill="none" stroke="${tone(c, i)}" stroke-width="${one ? 3.5 : 6}" stroke-linecap="round"/><circle cx="${x}" cy="${y}" r="5" fill="${tone(c, i)}" stroke="var(--paper)" stroke-width="2"/>${one ? `<text x="${f.x(end[0]) + 4}" y="${f.y(end[1]) + 4}" class="name">${ms[i].year}</text>` : ''}`;
  return `<b>${ms[i].year}</b> · ${ms[i].king}<br>${c.fmt(best.q[0])} ${t('words read')}, ${c.fmt(best.q[1])} ${t('different')}${one ? `<br>${t('The whole speech:')} ${c.fmt(end[0])}, ${c.fmt(end[1])} ${t('different')}` : ''}`;
}
export const unlight = box => { for (const s of box.querySelectorAll('svg.on')) { s.classList.remove('on'); s.querySelector('.lit').innerHTML = ''; } };

// --- 6. the arc: what comes first and what comes last inside a message --------------
const BINS = 20;
function arcOf(c, king) {
  const bins = Array.from({ length: BINS }, () => new Map());
  for (const m of c.data.messages.filter(x => x.king === king)) {
    const all = c.pieces(m), size = all.reduce((a, s) => a + s.n, 0);
    let from = 0;
    for (const s of all) {
      const a = from / size * BINS, b = (from + s.n) / size * BINS; from += s.n;
      for (let k = Math.floor(a); k < Math.min(BINS, Math.ceil(b)); k++) bins[k].set(s.topic, (bins[k].get(s.topic) || 0) + Math.min(b, k + 1) - Math.max(a, k));
    }
  }
  const count = c.data.messages.filter(x => x.king === king).length;
  return bins.map(b => new Map([...b].map(([k, v]) => [k, v / count])));
}
export function arc(c) {
  const W = 540, H = (!small() && c.tall.arc) || 250, B = 24, u = W / BINS, order = [...c.data.topics.keys(), -2];
  return `<div class="pair">${Object.keys(c.KING).map(king => {
    let svg = '';
    arcOf(c, king).forEach((b, k) => {
      let y = 0;
      for (const topic of order) {
        const h = (b.get(topic) || 0) * (H - B); if (!h) continue;
        svg += `<rect x="${k * u + .75}" y="${y}" width="${u - 1.5}" height="${Math.max(0, h - 1)}" fill="${c.topicColor(topic)}" opacity="${c.state.topic != null && c.state.topic !== topic ? .12 : 1}" data-plot="arc" data-t="${topic}" data-topic="${topic}" data-king="${king}" data-i="${k}" data-j="${topic}"/>`; y += h;
      }
    });
    return `<figure><figcaption><i style="background:${c.KING[king]}"></i><b>${king}</b></figcaption><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${king}">${svg}<text x="0" y="${H - 6}" class="tick">${t('first words')}</text><text x="${W}" y="${H - 6}" class="tick end">${t('last words')}</text></svg></figure>`;
  }).join('')}</div>`;
}

// --- what is under the pointer -------------------------------------------------------
export function tip(c, el, e) {
  const d = el.dataset, ms = c.data.messages, i = Number(d.i), m = ms[i], pct = v => `${c.fmt(v * 100)} %`;
  if (d.plot === 'river') {
    const size = c.blocks(m).reduce((a, b) => a + b.n, 0), space = new Map();
    for (const b of c.blocks(m)) space.set(b.topic, (space.get(b.topic) || 0) + b.n);
    return `<b>${m.year}</b> · ${m.king}<br>${[...space].filter(([k]) => k >= 0).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<i style="background:${c.topicColor(k)}"></i>${c.esc(c.topicName(k))} ${pct(v / size)}`).join('<br>')}`;
  }
  if (d.plot === 'few') return `<b>${m.year}</b> · ${m.king}<br>${pct(Number(d.v))} ${t('of its sentences have ten words or fewer')}`;
  if (d.plot === 'vocab') return nearest(c, el, e);
  if (d.plot === 'coming') return `<b>${m.year}</b> · ${m.king}<br>“${c.esc(d.name)}”: ${d.n} ${d.n === '1' ? t('time') : t('times')}`;
  if (d.plot === 'plane') return planeTip(c, i);
  if (d.plot === 'woven') {
    const at = (spot(el, e).y - d.top) / d.tall, all = c.pieces(m), size = all.reduce((a, s) => a + s.n, 0);
    let n = 0, s = all[0]; for (const x of all) { if (n / size > at) break; s = x; n += x.n; }
    const said = m.paras[s.para].slice(s.from, s.end).trim();
    return `<b>${m.year}</b> · ${m.king} · ${t('sentence')} ${all.indexOf(s) + 1}/${all.length}<br>${c.esc(said)}<br><i style="background:${c.topicColor(s.topic)}"></i>${c.esc(c.topicName(s.topic))}`;
  }
  if (d.plot === 'lives') {
    const w = c.data.lives[i], px = spot(el, e).x;
    const at = Math.max(0, Math.min(ms.length - 1, Math.round((px - d.from) / (d.to - d.from) * (ms.length - 1)))), n = c.count(ms[at], w.word);
    return `<b>${c.esc(w.word)}</b> · ${ms[at].year}: ${n} ${n === 1 ? t('time') : t('times')}<br>${t('Summit:')} ${ms[w.peak].year}`;
  }
  if (d.plot === 'journey') return `<b>${m.year}</b> · ${m.king}<br>${t('Most alike:')} ${m.like.map(l => l.year).join(', ')}<br>${c.esc(m.own.slice(0, 4).join(', '))}`;
  if (d.plot === 'alike') return i === Number(d.j) ? `<b>${m.year}</b>` : `<b>${m.year}</b> ${t('and')} <b>${ms[d.j].year}</b><br>${t('Likeness:')} ${c.fmt(c.data.near.like[i][d.j] * 100)} / 100`;
  if (d.plot === 'trend') { const a = axes(c).find(([k]) => k === d.key); return `<b>${m.year}</b> · ${m.king}<br>${c.esc(a[1])}: ${write(c, a[2](m), a[3])}`; }
  const v = arcOf(c, d.king)[i].get(Number(d.j)) || 0;
  return `<b>${c.esc(c.topicName(Number(d.j)))}</b> · ${d.king}<br>${pct(v)} ${t('of what is said between')} ${i * 5} % ${t('and')} ${i * 5 + 5} %`;
}

// --- 7. one measure against another --------------------------------------------------
// Every axis is something counted in the message: [key, label, value, how it is written].
export function axes(c) {
  const share = k => m => { const all = c.blocks(m); return all.reduce((a, b) => a + (b.topic === k ? b.n : 0), 0) / all.reduce((a, b) => a + b.n, 0) * 100; };
  return [['year', t('Year'), m => m.year, 'year'], ['words', t('Length in words'), m => m.words, 0], ['sentence', t('Words per sentence'), m => m.sentence, 1], ['mattr', t('Variety of vocabulary'), m => m.mattr * 100, 0],
    ['fresh', t('Words never said before'), m => m.fresh, 0], ['turns', t('Changes of topic'), m => c.blocks(m).length - 1, 0],
    ...c.data.topics.map((_, k) => [`t${k}`, `${t('Space for')} ${c.topicName(k)}`, share(k), '%']),
    ...PULSE.slice(0, 6).map(([label, what], k) => [`p${k}`, `“${t(label)}” (${t('per 1,000 words')})`, m => beat(m, what), 1])];
}
const write = (c, v, how) => how === 'year' ? String(Math.round(v)) : how === '%' ? `${c.fmt(v)} %` : c.fmt(v, how);
const ranks = v => { const s = [...v].sort((a, b) => a - b); return v.map(x => (s.indexOf(x) + s.lastIndexOf(x)) / 2); };
function together(a, b) {                          // Spearman: do the two orders agree?
  const x = ranks(a), y = ranks(b), mean = v => v.reduce((p, q) => p + q, 0) / v.length, mx = mean(x), my = mean(y);
  let xy = 0, xx = 0, yy = 0; x.forEach((v, i) => { xy += (v - mx) * (y[i] - my); xx += (v - mx) ** 2; yy += (y[i] - my) ** 2; });
  return xy / Math.sqrt(xx * yy || 1);
}
const CLEAR = .27;                                 // with 52 messages, chance alone passes this one time in twenty
const nice = (low, high) => { const raw = (high - low) / 5, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 5, 10].map(k => k * p).find(s => s >= raw), out = []; for (let v = Math.ceil(low / step) * step; v <= high + 1e-9; v += step) out.push(v || 0); return out; };

// Colour is time, the stronger the later; the shape is the king.
const age = (c, i) => `color-mix(in oklab, var(--new) ${Math.round(i / (c.data.messages.length - 1) * 100)}%, var(--old))`;
const mark = (c, i, x, y, r) => c.data.messages[i].king === 'Felipe VI'
  ? `<rect x="${x - r * .9}" y="${y - r * .9}" width="${r * 1.8}" height="${r * 1.8}" transform="rotate(45 ${x} ${y})" fill="${age(c, i)}" stroke="var(--paper)" stroke-width="1.5"/>`
  : `<circle cx="${x}" cy="${y}" r="${r}" fill="${age(c, i)}" stroke="var(--paper)" stroke-width="1.5"/>`;
export const timeLegend = c => { const ms = c.data.messages, icon = i => `<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">${mark(c, i, 8, 8, 6)}</svg>`; return `<p class="timekey"><span>${ms[0].year} <i></i> ${ms.at(-1).year}</span><span>${icon(24)} Juan Carlos I</span><span>${icon(ms.length - 6)} Felipe VI</span></p>`; };

export function plane(c) {
  const ms = c.data.messages, A = axes(c), X = A.find(a => a[0] === c.state.x) || A[1], Y = A.find(a => a[0] === c.state.y) || A[6], S = small();
  const W = S ? 500 : 820, H = S ? 480 : 470, L = 58, B = 48, T = 14, R = 26, a = ms.map(X[2]), b = ms.map(Y[2]);
  const range = v => { const lo = Math.min(...v), hi = Math.max(...v), pad = (hi - lo || 1) * .05; return [lo - pad, hi + pad]; }, [x0, x1] = range(a), [y0, y1] = range(b);
  const x = v => L + (v - x0) / (x1 - x0) * (W - L - R), y = v => H - B - (v - y0) / (y1 - y0) * (H - B - T);
  let svg = nice(x0, x1).map(v => `<line x1="${x(v)}" x2="${x(v)}" y1="${T}" y2="${H - B}" class="grid"/><text x="${x(v)}" y="${H - B + 18}" class="tick mid">${write(c, v, X[3])}</text>`).join('')
    + nice(y0, y1).map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 7}" y="${y(v) + 4}" class="tick end">${write(c, v, Y[3])}</text>`).join('')
    + `<text x="${W - R}" y="${H - 8}" class="tick end">${c.esc(X[1])} →</text>`;
  const taken = [], hit = (p, q) => p[0] < q[0] + q[2] && q[0] < p[0] + p[2] && p[1] < q[1] + q[3] && q[1] < p[1] + p[3];
  ms.forEach((m, i) => taken.push([x(a[i]) - 6, y(b[i]) - 6, 12, 12]));
  let names = '';
  ms.forEach((m, i) => {                           // a year is written only where there is room for it
    const w = S ? 38 : 30, px = x(a[i]), py = y(b[i]);
    const at = [[px + 8, py - 7, w, 14], [px - 8 - w, py - 7, w, 14], [px - w / 2, py - 22, w, 14], [px - w / 2, py + 8, w, 14]].find(q => q[0] > L && q[0] + w < W && q[1] > 0 && !taken.some(o => hit(q, o)));
    if (at) { taken.push(at); names += `<text x="${at[0] + w / 2}" y="${at[1] + 12}" class="tick mid">${m.year}</text>`; }
  });
  svg += ms.map((m, i) => mark(c, i, x(a[i]), y(b[i]), 7.5)).join('') + names
    + ms.map((m, i) => `<circle cx="${x(a[i])}" cy="${y(b[i])}" r="13" class="hit" data-year="${m.year}" data-plot="plane" data-i="${i}"/>`).join('');
  const r = together(a, b), said = X[0] === Y[0] ? '' : Math.abs(r) < CLEAR ? t('No clear relation: the points are spread out.') : r > 0 ? t('They tend to go up together.') : t('When one goes up, the other tends to go down.');
  return `<p class="yname">↑ ${c.esc(Y[1])}</p><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${c.esc(Y[1])} / ${c.esc(X[1])}">${svg}</svg><p class="say">${said} <small>${t('Rank correlation:')} ${c.fmt(r, 2)}</small></p>`;
}

export const planeTip = (c, i) => { const A = axes(c), m = c.data.messages[i]; return `<b>${m.year}</b> · ${m.king}<br>${[c.state.x, c.state.y].map(k => A.find(a => a[0] === k)).map(a => `${c.esc(a[1])}: ${write(c, a[2](m), a[3])}`).join('<br>')}`; };
