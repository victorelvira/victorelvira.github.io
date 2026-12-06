// Language Bridges · the Course view: the study order that brings your reading closest to a native's, measured
// against the usual order by frequency. Every number comes from puentes/data/curso.json (scripts/course.py);
// this file only words and draws it.
import { t, lang } from './i18n.js?v=0.2.0';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (x, digits) => x.toLocaleString(lang, { minimumFractionDigits: digits, maximumFractionDigits: digits });
const pct = x => `${num(100 * x, 1)} %`;
const pp = x => `${x >= 0 ? '+' : '−'}${num(Math.abs(100 * x), 1)}`;
const bits = x => `${num(x, 2)} bits`;
const q = s => `“${esc(s)}”`;
const PAGE = 150, MAX_X = 1000, XT = [0, 10, 50, 100, 150, 250, 500, 1000];

export const course = { data: null, dir: 'es-it', metric: 'und', kind: 'all', shown: PAGE, all: false };
export const DIRS = ['es-it', 'it-es'];

const KIND = { word: () => t('word'), second: () => t('second idea'), rule: () => t('rule') };
const START = { 'es-it': () => t('of an Italian text a Spanish speaker understands before studying, by the toy reader'),
                'it-es': () => t('of a Spanish text an Italian speaker understands before studying, by the toy reader') };

function tiles(d) {
  const t150 = d.table.find(r => r.cost === 150);
  const more = n => n ?? t('more than 1,500');
  return `<div class="tiles">
    <div class="tile"><b>${pct(d.start.und)}</b><span>${START[course.dir]()}</span></div>
    <div class="tile"><b>${pct(t150.und)}</b><span>${t('after 150 steps in this order. By frequency:')} <em>${pct(t150.und_freq)}</em>. ${t('Difference, 95 % interval:')} ${pp(t150.gap_und_ci[0])} ${t('to')} ${pp(t150.gap_und_ci[1])} ${t('points')}.</span></div>
    <div class="tile"><b>${d.half_gap.ours} ${t('steps')}</b><span>${t('to close half of what you are missing. By frequency:')} <em>${more(d.half_gap.freq)}</em>.</span></div>
    <div class="tile"><b>${d.ninety_gap.ours ?? '–'} ${t('steps')}</b><span>${t('to close 90 % of it. By frequency:')} <em>${more(d.ninety_gap.freq)}</em>.</span></div>
  </div>`;
}

// The curve of each order. Ours comes from the list itself; the frequency order is stored as its own curve.
function curves(d) {
  const ours = [[0, d.start.div, d.start.und], ...d.items.map(i => [i.cost, i.div, i.und])];
  const cut = c => c.filter(p => p[0] <= MAX_X);
  return [cut(ours), cut(d.curve_freq)];
}

function chart(d) {
  const W = 960, H = 340, m = { l: 52, r: 120, t: 12, b: 38 };
  const und = course.metric === 'und', k = und ? 2 : 1;
  const [ours, freq] = curves(d);
  const ys = [...ours, ...freq].map(p => p[k]);
  const y0 = und ? Math.floor(Math.min(...ys) * 20) / 20 : 0, y1 = und ? 1 : Math.ceil(Math.max(...ys) * 2) / 2;
  // x on a square-root scale: the first steps matter most and would be crowded on a straight one
  const X = x => m.l + (W - m.l - m.r) * Math.sqrt(x / MAX_X), Y = y => m.t + (H - m.t - m.b) * (1 - (y - y0) / (y1 - y0));
  const line = c => c.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)},${Y(p[k]).toFixed(1)}`).join('');
  const rows = d.table.filter(r => r.cost <= MAX_X);
  const band = key => `M${rows.map(r => `${X(r.cost).toFixed(1)},${Y(r[key][1]).toFixed(1)}`).join('L')}L${[...rows].reverse().map(r => `${X(r.cost).toFixed(1)},${Y(r[key][0]).toFixed(1)}`).join('L')}Z`;
  const step = und ? 0.1 : 1, yt = [];
  for (let v = Math.ceil(y0 / step) * step; v <= y1 + 1e-9; v += step) yt.push(v);
  let lo = Y(ours.at(-1)[k]), lf = Y(freq.at(-1)[k]);
  if (Math.abs(lo - lf) < 16) { const s = lo < lf ? -8 : 8; lo += s; lf -= s; }
  course.geometry = { W, H, m, X, Y, k, ours, freq };
  return `<svg id="course-chart" class="wide" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="course-title">
    ${yt.map(v => `<line class="grid" x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${m.l - 8}" y="${Y(v) + 4}" text-anchor="end">${und ? `${Math.round(v * 100)} %` : num(v, 0)}</text>`).join('')}
    ${XT.map(v => `<text x="${X(v)}" y="${H - m.b + 18}" text-anchor="middle">${v}</text>`).join('')}
    <text x="${(m.l + W - m.r) / 2}" y="${H - 3}" text-anchor="middle">${t('study steps')} (${t('a rule counts as')} ${course.data.rule_cost})</text>
    <path d="${band(und ? 'und_freq_ci' : 'div_freq_ci')}" fill="var(--freq)" opacity=".16"/>
    <path d="${band(und ? 'und_ci' : 'div_ci')}" fill="var(--ours)" opacity=".16"/>
    <path d="${line(freq)}" fill="none" stroke="var(--freq)" stroke-width="2"/>
    <path d="${line(ours)}" fill="none" stroke="var(--ours)" stroke-width="2"/>
    <text class="name" x="${W - m.r + 8}" y="${lo + 4}">${t('this order')}</text>
    <text class="name" x="${W - m.r + 8}" y="${lf + 4}">${t('by frequency')}</text>
    <line id="cross" class="axis" y1="${m.t}" y2="${H - m.b}" visibility="hidden"/>
    <circle id="dot-o" r="4" fill="var(--ours)" stroke="var(--paper)" stroke-width="2" visibility="hidden"/>
    <circle id="dot-f" r="4" fill="var(--freq)" stroke="var(--paper)" stroke-width="2" visibility="hidden"/>
    <rect id="hit" x="${m.l}" y="${m.t}" width="${W - m.l - m.r}" height="${H - m.t - m.b}" fill="transparent"/>
  </svg>`;
}

function table(d) {
  const und = course.metric === 'und';
  return `<details class="table-view"><summary>${t('See the figures in a table')}</summary><table>
    <tr><th class="num">${t('Steps')}</th><th class="num">${t('This order')}</th><th class="num">${t('By frequency')}</th><th class="num">${t('Difference (95 %)')}</th></tr>
    ${d.table.map(r => und
      ? `<tr><td class="num">${r.cost}</td><td class="num">${pct(r.und)}</td><td class="num">${pct(r.und_freq)}</td><td class="num">${pp(r.und - r.und_freq)} [${pp(r.gap_und_ci[0])}; ${pp(r.gap_und_ci[1])}]</td></tr>`
      : `<tr><td class="num">${r.cost}</td><td class="num">${bits(r.div)}</td><td class="num">${bits(r.div_freq)}</td><td class="num">${num(r.div_freq - r.div, 2)} [${num(r.gap_div_ci[0], 2)}; ${num(r.gap_div_ci[1], 2)}]</td></tr>`).join('')}
  </table></details>`;
}

function clue(c, item) {
  if (c.at === 'start') return `${t('at the start of a sentence it means')} ${q(c.idea)}`;
  if (c.at === 'end') return `${t('at the end of a sentence it means')} ${q(c.idea)}`;
  return `${q(c.at === 'before' ? `${c.w} ${item}` : `${item} ${c.w}`)} ${t('means')} ${q(c.idea)}`;
}

function list(d, byWord) {
  const rows = d.items.map((it, i) => ({ ...it, n: i + 1 })).filter(it => course.kind === 'all' || it.kind === course.kind);
  const show = course.all ? rows : rows.slice(0, course.shown);
  const body = show.map(it => {
    const notes = [];
    if (it.looks_like) notes.push(`<span class="tag false">${t('looks like')} ${q(it.looks_like)}</span>`);
    if (it.context && it.context.idea !== it.item) notes.push(clue(it.context, it.item));   // "le" at the start means "le" says nothing
    if (it.other_ideas) notes.push(t('has another, rarer idea'));
    const share = `${Math.round(100 * it.share)} %`;
    const learn = it.kind === 'rule' ? t('changes how you read the words still to learn')
      : it.kind === 'second' ? `${t('also')} ${q(it.learn)} (${share} ${t('of the time')})`
      : `${q(it.learn)}${it.share < 0.95 ? ` (${share})` : ''}`;
    const name = course.dir === 'es-it' && byWord.has(it.item) ? `<button type="button" class="word-link" data-w="${esc(it.item)}">${esc(it.item)}</button>` : esc(it.item);
    return `<tr><td class="num">${it.n}</td><td class="step">${name}<span class="kind ${it.kind}">${KIND[it.kind]()}</span></td><td>${learn}</td>
      <td class="num">${pp(it.gain_und)}</td><td class="num">${pct(it.und)}</td><td class="tag">${notes.join('; ')}</td></tr>`;
  }).join('');
  const more = !course.all && rows.length > course.shown ? `<button type="button" class="more" id="course-more">${t('Show 150 more')}</button>` : '';
  return `<div class="scroll"><table class="course-list">
    <tr><th class="num">#</th><th>${t('Step')}</th><th>${t('What to learn')}</th><th class="num" title="${t('Points of text understood this step adds')}">${t('Adds')}</th><th class="num" title="${t('Text understood after this step')}">${t('So far')}</th><th>${t('Watch out')}</th></tr>
    ${body}</table></div>${more}`;
}

const pressed = (on) => `aria-pressed="${on}"`;

export function viewCourse(byWord) {
  if (!course.data) return `<p class="lead">${t('Loading…')}</p>`;
  const d = course.data.directions[course.dir], und = course.metric === 'und';
  return `<div class="course">
    <div class="course-head"><div><h2>${t('What to study first, measured')}</h2>
      <p class="lead">${t('The order that brings your reading closest to a native speaker’s, compared with the usual order by frequency. Measured on 4.4 million subtitle lines.')}</p></div>
      <div class="views small" role="group" aria-label="${t('Who learns')}">
        ${DIRS.map(k => `<button type="button" data-dir="${k}" ${pressed(course.dir === k)}>${k === 'es-it' ? t('Spanish → Italian') : t('Italian → Spanish')}</button>`).join('')}
      </div></div>
    ${tiles(d)}
    <section class="course-card">
      <div class="course-head"><div><h3 id="course-title">${und ? t('How much of a text you understand, step by step') : t('What is left to correct, in bits per word')}</h3>
        <p class="lead">${und ? t('Share of the words of a text whose idea you get right. The horizontal scale is stretched at the start, where each step is worth more.')
          : t('Divergence between what each word means and what you take it for, in bits per word of text. It is what the order tries to lower.')}</p></div>
        <div class="views small" role="group" aria-label="${t('Measure')}">
          <button type="button" data-metric="und" ${pressed(und)}>${t('Text understood')}</button>
          <button type="button" data-metric="div" ${pressed(!und)}>${t('Divergence')}</button>
        </div></div>
      <p class="key"><span><i style="background:var(--ours)"></i>${t('this order')}</span><span><i style="background:var(--freq)"></i>${t('by frequency')}</span><span>${t('shaded: 95 % interval')}</span></p>
      <div class="chart-wrap">${chart(d)}<div class="tip" id="course-tip" hidden></div></div>
      ${table(d)}
    </section>
    <section class="course-card">
      <div class="course-head"><div><h3>${t('The list, in order')}</h3>
        <p class="lead">${t('Each step is a word (its main idea), the second idea of a word that has two, or a spelling rule that changes how you read every word not yet studied. A rule takes as much effort as three words.')}</p></div>
        <div class="actions"><div class="views small" role="group" aria-label="${t('What to show')}">
          ${[['all', t('All')], ['word', t('Words')], ['second', t('Second ideas')], ['rule', t('Rules')]].map(([k, label]) => `<button type="button" data-kind="${k}" ${pressed(course.kind === k)}>${label}</button>`).join('')}
        </div><button type="button" class="more" id="course-print">${t('Print')}</button></div></div>
      ${list(d, byWord)}
    </section>
    <section class="course-card notes">
      <h3>${t('How it is computed')}</h3>
      <p>${t('For each word, translated subtitles show how often it carries each of its ideas. A toy reader predicts what someone who has not studied the language takes it for, from spelling alone. Studying a word brings that guess to its meaning. At each step the order picks what lowers the divergence between the two the most for the effort, and works everything out again after each rule.')}</p>
      <p>${t('Only words with measured senses count, 89 % of a text. Intervals are 95 %, drawing the words again 200 times. The reader’s parameters are invented: the figures before studying are a guide, the comparison between orders is firmer.')}</p>
    </section>
  </div>`;
}

// The crosshair and its tooltip, bound after every render because the view is redrawn as a whole.
export function bindCourse() {
  const svg = document.getElementById('course-chart'), g = course.geometry;
  if (!svg || !g) return;
  const { W, H, m, X, Y, k, ours, freq } = g;
  const tip = document.getElementById('course-tip'), cross = svg.querySelector('#cross');
  const at = (curve, x) => { let p = curve[0]; for (const c of curve) { if (c[0] > x) break; p = c; } return p; };
  const hit = svg.querySelector('#hit');
  hit.onmousemove = e => {
    const r = svg.getBoundingClientRect(), sx = (e.clientX - r.left) * W / r.width;
    const x = Math.max(0, Math.min(MAX_X, Math.round(MAX_X * ((sx - m.l) / (W - m.l - m.r)) ** 2)));
    const a = at(ours, x), b = at(freq, x), f = k === 2 ? pct : bits;
    for (const [attr, v] of [['x1', X(x)], ['x2', X(x)], ['visibility', 'visible']]) cross.setAttribute(attr, v);
    for (const [id, p] of [['#dot-o', a], ['#dot-f', b]]) { const c = svg.querySelector(id); c.setAttribute('cx', X(x)); c.setAttribute('cy', Y(p[k])); c.setAttribute('visibility', 'visible'); }
    tip.innerHTML = `<b>${x} ${t('steps')}</b><br><i style="background:var(--ours)"></i>${t('this order')}: ${f(a[k])}<br><i style="background:var(--freq)"></i>${t('by frequency')}: ${f(b[k])}`;
    tip.hidden = false;
    tip.style.left = `${Math.min(X(x) / W * r.width + 12, r.width - 200)}px`;
    tip.style.top = `${Math.max(0, Y(a[k]) / H * r.height - 64)}px`;
  };
  hit.onmouseleave = () => { tip.hidden = true; for (const id of ['#cross', '#dot-o', '#dot-f']) svg.querySelector(id).setAttribute('visibility', 'hidden'); };
}

// Clicks that belong to this view. Returns true when it handled one, so app.js can re-render.
export function clickCourse(hit) {
  let el;
  if ((el = hit('[data-dir]'))) { course.dir = el.dataset.dir; course.shown = PAGE; return 'url'; }
  if ((el = hit('[data-metric]'))) { course.metric = el.dataset.metric; return 'render'; }
  if ((el = hit('[data-kind]'))) { course.kind = el.dataset.kind; course.shown = PAGE; return 'render'; }
  if (hit('#course-more')) { course.shown += PAGE; return 'render'; }
  if (hit('#course-print')) { window.print(); return null; }
  return null;
}

export async function loadCourse(version) {
  course.data ??= await (await fetch(`puentes/data/curso.json?v=${version}`)).json();
}
