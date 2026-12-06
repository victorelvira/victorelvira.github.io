// Language Bridges · the app: what the reader knows, five views, and the address bar.
// Every number comes from model.mjs. Nothing is computed inside a view that the model already says.
import { LEVELS, understood, distance, route } from './model.mjs?v=0.2.0';
import { t, lang, setLang, applyStatic, chosen } from './i18n.js?v=0.2.0';
import './tips.js?v=0.2.0';
import { course, DIRS, viewCourse, bindCourse, clickCourse, loadCourse } from './course.js?v=0.2.0';

const DATA_V = '0.2.0', BUILD_AT = '2026-12-06 18:43';   // BUILD_AT is stamped by scripts/stamp_build.py at deploy, do not edit
document.getElementById('build').textContent = BUILD_AT ? `v${DATA_V} · ${BUILD_AT}` : `v${DATA_V}`;

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pct = (x, digits = 0) => `${(100 * x).toLocaleString(lang, { minimumFractionDigits: digits, maximumFractionDigits: digits })} %`;
const NAMES = { es: () => t('Spanish'), fr: () => t('French'), en: () => t('English') };
const LEVEL_NAMES = { none: () => t('none'), A: () => t('A, beginner'), B: () => t('B, intermediate'), C: () => t('C, advanced'), native: () => t('native') };
const VIEWS = ['route', 'words', 'bridges', 'tuples', 'course'];
const PER_LESSON = 12;

let words = [], ngrams = [], byWord = new Map(), total = 1;
const state = { know: { es: 'native', fr: 'B', en: 'C' }, how: 'sum', view: 'route', sel: null, bin: null, lessons: 5 };

// What the reader ticked as learned, kept in their browser.
const KEY = 'puentes.learned.it';
let learned = new Set();
try { learned = new Set(JSON.parse(localStorage.getItem(KEY)) || []); } catch {}
function learn(w, yes) { yes ? learned.add(w) : learned.delete(w); try { localStorage.setItem(KEY, JSON.stringify([...learned])); } catch {} }

const know = w => learned.has(w.w) ? 1 : understood(w, state.know, state.how);
const mean = w => { const tr = w.tr[lang] || w.tr.es || w.tr.en || []; return tr.slice(0, 3).join(', '); };
// The language that gives the word away best, for this reader.
function bridgeOf(w) {
  const [best] = Object.keys(NAMES).filter(l => w.via[l]).map(l => ({ l, p: LEVELS[state.know[l]] * w.p[l], from: w.via[l] })).sort((a, b) => b.p - a.p);
  return best && best.p > 0 ? best : null;
}
const falseFriend = w => Object.keys(w.ff).filter(l => LEVELS[state.know[l]] > 0).map(l => ({ l, word: w.ff[l] }))[0];

function reason(w) {
  const ff = falseFriend(w);
  if (ff) return `<span class="tag false">${t('False friend')}: ${NAMES[ff.l]()} “${esc(ff.word)}”</span>`;
  const b = bridgeOf(w);
  return `<span class="tag">${b ? `${NAMES[b.l]()} “${esc(b.from)}”` : t('looks like nothing you know')}</span>`;
}

// --- the views ------------------------------------------------------------------
function viewRoute() {
  const steps = route(words, state.know, state.how).slice(0, state.lessons * PER_LESSON);
  const known = new Set();
  let html = `<h2>${t('What to learn first')}</h2><p class="lead">${t('The words that add most understanding for the effort they take, given what you know. Tick the ones you have learned.')}</p>`;
  for (let i = 0; i < steps.length; i += PER_LESSON) {
    const lesson = steps.slice(i, i + PER_LESSON);
    lesson.forEach(s => known.add(s.word.w));
    html += `<section class="lesson"><h3>${t('Lesson')} ${i / PER_LESSON + 1}<small>${t('after it you understand')} ${pct(1 - distance(words, state.know, state.how, known))}</small></h3>`
      + lesson.map(({ word: w }) => `<div class="word${learned.has(w.w) ? ' done' : ''}"><input type="checkbox" data-learn="${esc(w.w)}" aria-label="${t('Learned')}: ${esc(w.w)}"${learned.has(w.w) ? ' checked' : ''}>
        <button type="button" data-w="${esc(w.w)}">${esc(w.w)}</button><small>${esc(mean(w))}</small>${reason(w)}</div>`).join('') + '</section>';
  }
  return html + `<button type="button" class="more" id="more">${t('More lessons')}</button>`;
}

function viewWords() {
  // 1. How a text is made up: share of running words by how well the reader understands them.
  const bins = Array.from({ length: 10 }, () => ({ q: 0, list: [] }));
  for (const w of words) { const b = bins[Math.min(9, Math.floor(know(w) * 10))]; b.q += w.q / total; b.list.push(w); }
  const W = 720, H = 230, L = 44, B = 190, step = (W - L) / 10, top = Math.max(...bins.map(b => b.q));
  const tick = top > 0.4 ? 0.2 : top > 0.2 ? 0.1 : 0.05, y = v => B - v / top * (B - 22);
  let svg = '';
  for (let v = 0; v <= top; v += tick) svg += `<line class="grid" x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${pct(v)}</text>`;
  bins.forEach((b, i) => {
    const x = L + i * step + step / 2 - 12, label = `${i * 10}-${i * 10 + 10} %: ${pct(b.q, 1)}, ${b.list.length} ${t('words')}`;
    svg += `<g data-bin="${i}" tabindex="0" role="button" aria-pressed="${state.bin === i}" aria-label="${label}"><title>${label}</title><rect x="${L + i * step}" y="0" width="${step}" height="${B}" fill="transparent" stroke="none"/>
      <rect x="${x}" y="${y(b.q)}" width="24" height="${Math.max(0, B - y(b.q))}" rx="3" fill="var(--gap)"/></g><text x="${x + 12}" y="${B + 16}" text-anchor="middle">${i * 10}-${i * 10 + 10}</text>`;
  });
  svg += `<text x="${(W + L) / 2}" y="${H - 6}" text-anchor="middle">${t('probability that you understand the word without studying it, %')}</text>`;
  const picked = state.bin == null ? '' : `<p class="lead">${bins[state.bin].list.slice(0, 60).map(w => `<button type="button" class="link" data-w="${esc(w.w)}">${esc(w.w)}</button>`).join(' ')}</p>`;

  // 2. The commonest words, and the part of each that is still missing.
  const list = words.slice(0, 60), rowH = 20, max = list[0].q, width = q => q / max * 560;
  const bars = list.map((w, i) => {
    const u = know(w), full = width(w.q), a = full * u, label = `${w.w}: ${pct(w.q / total, 2)} ${t('of a text')}, ${t('understood')} ${pct(u)}`;
    return `<g data-w="${esc(w.w)}" tabindex="0" role="button" aria-label="${esc(label)}"><title>${esc(label)}</title><rect x="0" y="${i * rowH}" width="720" height="${rowH}" fill="transparent"/>
      <text class="name" x="96" y="${i * rowH + 14}" text-anchor="end">${esc(w.w)}</text>
      <rect x="104" y="${i * rowH + 4}" width="${a}" height="12" fill="var(--known)"/><rect x="${104 + a + (a > 2 ? 2 : 0)}" y="${i * rowH + 4}" width="${Math.max(0, full - a - (a > 2 ? 2 : 0))}" height="12" rx="3" fill="var(--gap)"/></g>`;
  }).join('');
  return `<h2>${t('How much of a text you understand')}</h2><p class="lead">${t('Each bar is the share of the words in a text. Those on the left are the ones to learn. Press a bar to see its words.')}</p>
    <div class="scroll"><svg viewBox="0 0 ${W} ${H}" width="${W}" role="img" aria-label="${t('How much of a text you understand')}">${svg}</svg></div>${picked}
    <h2>${t('The 60 commonest words')}</h2><p class="lead">${t('Length: how often the word appears. The dark part is what you would miss.')}</p>
    <p class="key"><span><i style="background:var(--known)"></i>${t('understood')}</span><span><i style="background:var(--gap)"></i>${t('missing')}</span></p>
    <div class="scroll"><svg viewBox="0 0 720 ${list.length * rowH}" width="720">${bars}</svg></div>`;
}

function viewBridges() {
  // Each Italian word takes its cheapest bridge from a word the reader knows. No bridge, no line.
  const list = words.slice(0, 300).filter(w => w.w.length > 2).slice(0, 45), rowH = 25, max = Math.max(...list.map(w => w.q));
  const svg = list.map((w, i) => {
    const b = falseFriend(w) ? null : bridgeOf(w), y = i * rowH + 13, thick = 2 + 16 * Math.sqrt(w.q / max);
    const label = b ? `${b.from} → ${w.w}: ${pct(b.p)}` : `${w.w}: ${t('looks like nothing you know')}`;
    return `<g data-w="${esc(w.w)}" tabindex="0" role="button" aria-label="${esc(label)}"><title>${esc(label)}</title><rect x="0" y="${i * rowH}" width="640" height="${rowH}" fill="transparent"/>
      ${b ? `<text class="name" x="150" y="${y + 4}" text-anchor="end">${esc(b.from)}</text><line x1="162" x2="${162 + 300 * b.p}" y1="${y}" y2="${y}" stroke="var(--${b.l})" stroke-width="${thick}"/>` : ''}
      <line x1="${b ? 164 + 300 * b.p : 162}" x2="462" y1="${y}" y2="${y}" stroke="var(--line)" stroke-width="${thick}"/>
      <text class="name" x="474" y="${y + 4}" ${b ? '' : 'font-weight="600"'}>${esc(w.w)}</text></g>`;
  }).join('');
  return `<h2>${t('From what you know to Italian')}</h2><p class="lead">${t('Each Italian word is reached from the closest word you know. The coloured part is how far that word takes you, the thickness is how often the Italian word appears. Grey is the distance left to learn.')}</p>
    <p class="key">${Object.keys(NAMES).map(l => `<span><i style="background:var(--${l})"></i>${NAMES[l]()}</span>`).join('')}<span><i style="background:#cfc8bb"></i>${t('missing')}</span></p>
    <div class="scroll"><svg viewBox="0 0 640 ${list.length * rowH}" width="640">${svg}</svg></div>`;
}

function viewTuples() {
  const scored = ngrams.map(g => ({ ...g, u: g.w.reduce((u, w) => u * know(byWord.get(w)), 1) }))
    .sort((a, b) => b.n * (1 - b.u) - a.n * (1 - a.u)).slice(0, 80);
  return `<h2>${t('Frequent tuples you would miss')}</h2><p class="lead">${t('Sequences of two or three words, from written Italian. The chance of understanding one is the product of its words, so set phrases with easy words look easier than they are. Underlined: the words that hold you back.')}</p>
    <table><tr><th>${t('Tuple')}</th><th>${t('Understood')}</th></tr>${scored.map(g => {
      const parts = g.t.split(' ');
      return `<tr><td>${parts.map((p, i) => `<button type="button" data-w="${esc(g.w[i])}"${know(byWord.get(g.w[i])) < 0.5 ? ' class="gap"' : ''}>${esc(p)}</button>`).join(' ')}</td><td>${pct(g.u)}</td></tr>`;
    }).join('')}</table>`;
}

// --- one word -------------------------------------------------------------------
function card(w) {
  const rows = Object.keys(NAMES).map(l => {
    const tr = (w.tr[l] || []).slice(0, 4).join(', ');
    const how = w.ff[l] ? `<span class="tag false">${t('False friend')}: “${esc(w.ff[l])}”</span>`
      : w.nodata?.includes(l) ? `<small>${t('no data, average used')}</small>` : `<small>${t('recognised')} ${pct(w.p[l] ?? 0)}${w.guess.includes(l) ? ` · ${t('by its likeness to')} “${esc(w.via[l])}”` : ''}</small>`;
    return `<dt>${NAMES[l]()}</dt><dd>${esc(tr) || ''} ${how}</dd>`;
  }).join('');
  const rank = words.indexOf(w) + 1;
  return `<h2>${esc(w.w)}</h2><dl>${rows}<dt>${t('Frequency')}</dt><dd>${t('number')} ${rank}</dd><dt>${t('Understood')}</dt><dd>${pct(know(w))}</dd></dl>
    <p><label><input type="checkbox" data-learn="${esc(w.w)}"${learned.has(w.w) ? ' checked' : ''}> ${t('Learned')}</label></p>
    <button type="button" class="link" data-suggest="${esc(w.w)} · ${esc(w.w)}">${t('Suggest a correction')}</button>`;
}

// --- render and events ------------------------------------------------------------
function render() {
  $('#levels').innerHTML = Object.keys(NAMES).map(l => `<label><b><i style="background:var(--${l})"></i>${NAMES[l]()}</b>
    <select data-level="${l}">${Object.keys(LEVELS).map(v => `<option value="${v}"${state.know[l] === v ? ' selected' : ''}>${LEVEL_NAMES[v]()}</option>`).join('')}</select></label>`).join('');
  $('#how').value = state.how;
  const d = distance(words, state.know, state.how, learned);
  $('#score').innerHTML = `<b>${pct(1 - d)}</b>${t('of the words in an Italian text, understood today')}`;
  for (const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === state.view));
  document.body.classList.toggle('in-course', state.view === 'course');   // the Course view is for a native speaker: it hides what-you-know
  if (state.view === 'course' && !course.data) loadCourse(DATA_V).then(render, error => { console.error(error); $('#view').textContent = t('The data could not be loaded. Check your connection and reload the page.'); });
  const keep = $('#view').scrollTop;
  $('#view').innerHTML = { route: viewRoute, words: viewWords, bridges: viewBridges, tuples: viewTuples, course: () => viewCourse(byWord) }[state.view]();
  $('#view').scrollTop = keep;
  if (state.view === 'course') bindCourse();
  const w = byWord.get(state.sel);
  $('#detail').hidden = !w;
  if (w) $('#detail-body').innerHTML = card(w);
}
function writeUrl(push) {
  const p = new URLSearchParams({ ...state.know, how: state.how, view: state.view });
  if (state.view === 'course' && course.dir !== DIRS[0]) p.set('dir', course.dir);
  if (state.sel) p.set('w', state.sel);
  if (chosen()) p.set('lang', lang);
  history[push ? 'pushState' : 'replaceState'](null, '', `?${p}`);
}
function readUrl() {
  const p = new URLSearchParams(location.search);
  for (const l of Object.keys(NAMES)) if (p.get(l) in LEVELS) state.know[l] = p.get(l);
  state.how = p.get('how') === 'best' ? 'best' : 'sum';
  state.view = VIEWS.includes(p.get('view')) ? p.get('view') : 'route';
  course.dir = DIRS.includes(p.get('dir')) ? p.get('dir') : DIRS[0];
  state.sel = byWord.has(p.get('w')) ? p.get('w') : null;
}
function update(push = false) { writeUrl(push); render(); }

document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset.level) { state.know[el.dataset.level] = el.value; state.bin = null; update(); }
  else if (el.id === 'how') { state.how = el.value; state.bin = null; update(); }
  else if (el.dataset.learn) { learn(el.dataset.learn, el.checked); render(); }
});
document.addEventListener('click', e => {
  const hit = s => e.target.closest(s);
  let el;
  const own = state.view === 'course' && clickCourse(hit);
  if (own) { own === 'url' ? update() : render(); return; }
  if ((el = hit('[data-lang]'))) { setLang(el.dataset.lang); update(); }
  else if ((el = hit('[data-view]'))) { state.view = el.dataset.view; $('#view').scrollTop = 0; update(true); }
  else if ((el = hit('[data-w]'))) { state.sel = el.dataset.w; update(true); }
  else if ((el = hit('[data-bin]'))) { state.bin = state.bin === +el.dataset.bin ? null : +el.dataset.bin; render(); }
  else if (hit('#more')) { state.lessons += 5; render(); }
  else if (hit('#detail-close')) { state.sel = null; update(true); }
  else if (hit('.brand')) { e.preventDefault(); history.replaceState(null, '', location.pathname); location.reload(); }
});
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('svg [tabindex]')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); } });
window.addEventListener('popstate', () => { readUrl(); render(); });
// Printing the Course view prints its whole list, not only the rows shown.
window.addEventListener('beforeprint', () => { if (state.view === 'course') { course.all = true; render(); } });
window.addEventListener('afterprint', () => { if (course.all) { course.all = false; render(); } });

applyStatic();
try {
  const data = await (await fetch(`puentes/data/it.json?v=${DATA_V}`)).json();
  words = data.words; ngrams = data.ngrams;
  byWord = new Map(words.map(w => [w.w, w]));
  total = words.reduce((sum, w) => sum + w.q, 0);
  $('#sources').innerHTML = `${t('Data')}: <a href="https://github.com/hermitdave/FrequencyWords">FrequencyWords</a> (<a href="https://www.opensubtitles.org/">OpenSubtitles</a>), <a href="https://kaikki.org/">Wiktionary</a>, <a href="https://freedict.org/">FreeDict</a>, Google Books. CC BY-SA 4.0`;
  readUrl(); render();
} catch (error) { console.error(error); $('#view').textContent = t('The data could not be loaded. Check your connection and reload the page.'); }
