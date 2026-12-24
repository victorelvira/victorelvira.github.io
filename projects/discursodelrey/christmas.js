// The Christmas messages: one screen, read from data/navidad.json (built by scripts/christmas.py).
// Counting a word is done here, over the texts themselves; topics, changes and copies come computed.
import { t, lang } from './i18n.js?v=0.6.0';
import { tokens, spots } from './search.mjs?v=0.6.0';
import { findings } from './findings.js?v=0.6.0';
import * as plots from './timeplots.js?v=0.6.0';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KING = { 'Juan Carlos I': '#257de0', 'Felipe VI': '#f47230' };          // a colour belongs to a person, everywhere
const TOPIC = ['#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
const GREETING = '#a9a49b';
const MEASURES = [['words', 'Length in words'], ['minutes', 'Estimated minutes'], ['mattr', 'Variety of vocabulary'], ['sentence', 'Words per sentence'], ['fresh', 'Words never said before']];
const HELP = {
  words: 'How many words each message has.',
  minutes: 'Estimated at 120 words a minute. It is not the real duration.',
  mattr: 'Of every 100 words in a row, how many are different. It can be compared between long and short messages.',
  sentence: 'Average length of a sentence.',
  fresh: 'Words that no earlier message had used. The first years are high because everything is new.',
};

let data = null, box = null, changed = () => {};
const state = { word: 'crisis', measure: 'words', open: null, topic: null, formulas: false, sort: 'year', asc: false, about: null, order: 'group', table: 'subjects', x: 'words', y: 't2' };
const TABLES = [['subjects', 'Subjects'], ['places', 'Countries and places'], ['people', 'People'], ['formulas', 'Formulas']];
const $ = s => box.querySelector(s);

export async function initChristmas(element, onChange) {
  box = element; changed = onChange;
  const response = await fetch(new URL('./data/navidad.json?v=0.6.0', import.meta.url));
  if (!response.ok) throw new Error(response.status);
  data = await response.json();
  for (const m of data.messages) m.toks = tokens(m.paras.join('\n'));
  box.addEventListener('click', onClick);
  let typing = null;
  box.addEventListener('input', e => {
    if (e.target.id !== 'cw') return;
    clearTimeout(typing); typing = setTimeout(() => { state.word = e.target.value.trim(); drawWord(); changed(); }, 160);
  });
  box.addEventListener('change', e => { if (e.target.id === 'px' || e.target.id === 'py') { state[e.target.id[1]] = e.target.value; drawPlane(); return changed(); } if (e.target.id === 'cf') { state.formulas = e.target.checked; drawCopies(); } });
  box.addEventListener('pointermove', hover);
  box.addEventListener('scroll', () => { const tip = $('#ctip'); if (tip) tip.hidden = true; }, true);
  box.addEventListener('pointerleave', () => { $('#ctip').hidden = true; });
}

// --- the address bar: what this screen adds to it ---------------------------------
export function writeChristmas(p) {
  if (state.word && state.word !== 'crisis') p.set('word', state.word);
  if (state.measure !== 'words') p.set('measure', state.measure);
  if (state.table !== 'subjects') p.set('list', state.table);
  if (state.about) p.set('about', state.about);
  if (state.x !== 'words' || state.y !== 't2') { p.set('x', state.x); p.set('y', state.y); }
  if (state.open != null) p.set('year', state.open);
}
export function readChristmas(p) {
  state.word = p.get('word') || 'crisis';
  state.measure = MEASURES.some(([k]) => k === p.get('measure')) ? p.get('measure') : 'words';
  state.about = data.subjects.some(s => s.id === p.get('about')) ? p.get('about') : null;
  state.table = data.subjects.find(s => s.id === state.about)?.table || (TABLES.some(([k]) => k === p.get('list')) ? p.get('list') : 'subjects');
  const axis = (k, other) => plots.axes(ctx).some(a => a[0] === p.get(k)) ? p.get(k) : other;
  state.x = axis('x', 'words'); state.y = axis('y', 't2');
  state.open = data.messages.some(m => m.year === Number(p.get('year'))) ? Number(p.get('year')) : null;
}

// --- the screen --------------------------------------------------------------------
const topicName = i => i === -2 ? t('Greetings') : (lang === 'es' ? data.topics[i].name_es : data.topics[i].name) || data.topics[i].words.slice(0, 3).join(', ');
const topicColor = i => i === -2 ? GREETING : TOPIC[i];
const fmt = (n, d = 0) => n.toLocaleString(lang, { maximumFractionDigits: d, minimumFractionDigits: 0 });
const ctx = { get data() { return data; }, state, KING, esc, fmt, topicName, topicColor, blocks, pieces, count: (m, w) => spots(m.toks, w).length, where: (m, w) => spots(m.toks, w).map(([i]) => i / m.toks.length) };
const JUMPS = [['s-find', 'What stands out'], ['s-river', 'Topics'], ['s-woven', 'Inside each message'], ['s-table', 'Table'], ['s-lives', 'Words'], ['s-names', 'Subjects, countries, people'], ['s-near', 'Likeness'], ['s-pulse', 'Tone'], ['s-arc', 'Order'], ['s-plane', 'Two measures'], ['s-word', 'Search'], ['s-ends', 'Start and end'], ['s-changes', 'Changes'], ['s-copies', 'Repeated']];
const CROSSES = [['words', 't2', 'Length and economy'], ['words', 'turns', 'Length and changes of topic'], ['year', 'p0', 'Years and “I”'], ['p0', 'p1', '“I” and “We”'], ['year', 'sentence', 'Years and length of sentences'], ['t0', 't4', 'Constitution and nation'], ['t2', 'p5', 'Economy and “no”']];
const kings = () => [...new Set(data.messages.map(m => m.king))];
const legend = () => `<p class="legend">${kings().map(k => `<span><i style="background:${KING[k]}"></i>${k}</span>`).join('')}</p>`;

export function renderChristmas() {
  const ms = data.messages, first = ms[0].year, last = ms.at(-1).year;
  const missing = []; for (let y = first; y <= last; y++) if (!ms.some(m => m.year === y)) missing.push(y);
  const total = ms.reduce((n, m) => n + m.words, 0);
  box.innerHTML = `<div class="xmas">
    <header class="lead"><h1>${t('The Christmas messages')}</h1>
      <p>${ms.length} ${t('messages')}, ${first}–${last}, ${fmt(total)} ${t('words')}.${missing.length ? ` ${t('Not in the official archive:')} ${missing.join(', ')}.` : ''} ${t('Click any year to read it.')}</p>
      <div class="jumps">${JUMPS.map(([id, label]) => `<button type="button" class="link" data-go="${id}">${t(label)}</button>`).join('')}</div></header>

    <section id="s-find"><h2>${t('What stands out')}</h2><div class="finds">${findings(ctx)}</div>
      <p class="aside">${t('Counted over the 52 official texts, one bar per year. We say what is there and what is not, not why.').replace('52', data.messages.length)}</p></section>

    <section id="s-river"><h2>${t('The river of topics')}</h2>
      <p class="say">${t('Fifty years of messages. The wider a colour, the more words that topic takes. Touch a year to see its mixture, click it to read it.')}</p>
      <div class="ask" id="ct-legend"></div><div id="p-river"></div>
      <p class="aside">${t('Smoothed with the neighbouring years. The marks above are there to find your bearings, not to explain the changes.')}</p></section>

    <section id="s-woven"><h2>${t('The two times at once')}</h2>
      <p class="say">${t('The years go from left to right. Each column is a whole message, from its first words at the top to its last at the bottom. The white dots mark where a word is said.')}</p>
      <p class="say" id="pw-say"></p><div id="p-woven"></div>
      <h3>${t('Where in the message each word is said')}</h3><p class="say">${t('High, near the beginning. Low, near the end. Click one to mark it above.')}</p>
      <div class="ask wordgrid" id="p-places"></div></section>

    <section id="s-table"><h2>${t('All the messages at a glance')}</h2>
      <p class="say">${t('One row per message. The colours are what it talks about, from its first words to its last: the wider, the more space. Click a heading to sort, a row to read.')}</p>
      <div id="ct-chart"></div>
      <p class="aside">${t('Our own calculation: a model finds words that go together, we name each group, and every sentence is read with its neighbours to form blocks. It is not a classification by the Casa Real.')}</p></section>

    <section id="s-lives"><h2>${t('The life of words')}</h2>
      <p class="say">${t('Each mountain is a word: when it is born, when it peaks and when it goes quiet. They go in the order of their summits. Click one to follow it.')}</p>
      ${legend()}<div id="p-lives">${plots.lives(ctx)}</div>
      <p class="aside">${t('Every mountain is drawn to its own height, so compare when, not how much. We chose the words among those most gathered in one period.')}</p></section>

    <section id="s-names"><h2>${t('What and whom they name, year by year')}</h2>
      <div class="tabs" id="cs-tabs">${TABLES.map(([k, label]) => `<button type="button" data-table="${k}">${t(label)}</button>`).join('')}</div>
      <p class="say">${t('The darker the cell, the more sentences mention it. Click a cell to read them, or a name to see them all. Empty rows are things we looked for and are never said.')}</p>
      <div class="ask" id="cs-order">${[['group', 'By area'], ['first', 'By first mention'], ['most', 'Most repeated first']].map(([k, label]) => `<button type="button" class="chip" data-arrange="${k}">${t(label)}</button>`).join('')}</div>
      <div id="cs"></div><div id="cs-detail"></div>
      <p class="aside">${t('We look for the words of each subject, sentence by sentence. A mention made with other words is missed, so an empty cell means the words are not there.')}</p></section>

    <section id="s-ends"><h2>${t('How it starts and how it ends')}</h2><div class="scroll edges"><table class="ends"><thead><tr><th></th><th>${t('Starts')}</th><th>${t('Ends')}</th></tr></thead><tbody>${[...ms].reverse().map(m => `<tr data-year="${m.year}"><th scope="row"><button type="button" data-year="${m.year}"><i style="background:${KING[m.king]}"></i>${m.year}</button></th><td>${esc(edge(m, 1))}</td><td>${esc(edge(m, -1))}</td></tr>`).join('')}</tbody></table></div></section>

    <section id="s-near"><h2>${t('Which years sound alike')}</h2><div class="pair">
      <div><h3>${t('The journey of the message')}</h3><p class="say">${t('Each point is a message. Two are close when they share words. The path follows the years.')}</p>${plots.journey(ctx)}</div>
      <div><h3>${t('Every year against every year')}</h3><p class="say">${t('The darker, the more alike. The dark squares along the diagonal are periods.')}</p>${plots.alike(ctx)}</div></div>
      <p class="aside">${t('Without the greetings. The axes of the journey have no meaning of their own, and a flat drawing keeps only a small part of the differences:')} ${fmt(data.near.kept * 100)} %.</p></section>

    <section id="s-pulse"><h2>${t('The tone, year by year')}</h2>
      <p class="say">${t('Times per 1,000 words. The dark line is the trend, and the two figures are the average of each king.')}</p>${plots.pulse(ctx)}</section>

    <section id="s-arc"><h2>${t('What comes first and what comes last')}</h2>
      <p class="say">${t('A whole message from left to right, averaged for each king. The colours are the topics above.')}</p><div id="p-arc"></div></section>

    <section id="s-plane"><h2>${t('One measure against another')}</h2>
      <p class="say">${t('Each point is a message. Choose what goes across and what goes up. The stronger the colour, the more recent.')}</p>
      <div class="ask">${CROSSES.map(([x, y, label]) => `<button type="button" class="chip" data-plane="${x},${y}">${t(label)}</button>`).join('')}</div>
      <div class="ask" id="p-axes"></div>${plots.timeLegend(ctx)}<div id="p-plane"></div>
      <h3>${t('Do long messages talk about other things?')}</h3><p class="say">${t('Across, the length. Up, the share of the message each topic takes. Click one to see it large.')}</p>
      <div class="ask wordgrid three" id="p-lengths"></div>
      <p class="aside">${t('A relation is not a cause: both things may change with the years, or with the king. With so many pairs to try, some will look related by chance.')}</p></section>

    <section id="s-word"><h2>${t('A word through the years')}</h2>
      <div class="ask"><input id="cw" name="q" type="search" value="${esc(state.word)}" placeholder="${t('A word or a phrase')}" aria-label="${t('A word or a phrase')}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" inputmode="search" data-form-type="other" data-lpignore="true" data-1p-ignore>
        ${['terrorismo', 'crisis', 'constitución', 'europa', 'cataluña', 'mujer*', 'paro', 'jóvenes'].map(w => `<button type="button" class="chip" data-word="${w}">${w}</button>`).join('')}</div>
      <p class="say" id="cw-say"></p><div id="cw-chart"></div>
      <p class="aside">${t('Times per 1,000 words, so long and short messages compare. End with * to catch every ending: democra*.')}</p></section>

    <section><h2>${t('The measure of each message')}</h2>
      <div class="ask">${MEASURES.map(([k, label]) => `<button type="button" class="chip" data-measure="${k}" aria-pressed="${state.measure === k}">${t(label)}</button>`).join('')}</div>
      <p class="say" id="cm-say"></p><div id="cm-chart"></div></section>

    <section id="s-changes"><h2>${t('When the message changes')}</h2><div id="cc"></div>
      <p class="aside">${t('We look for the year that best splits the vocabulary in two and compare it with thousands of random orders of the same messages. Only the splits chance almost never matches are shown. A slow drift also produces splits, so read each one as “around that year”.')}</p></section>

    <section id="s-copies"><h2>${t('Repeated sentences')}</h2>
      <p class="say">${t('Eight words or more in a row, the same in two messages.')} <label><input type="checkbox" id="cf"${state.formulas ? ' checked' : ''}> ${t('include greetings and family')}</label></p><div id="cr"></div></section>

    ${data.versus[0].length ? `<section><h2>${t('Words of each king')}</h2><p class="say">${t('The words that most tell one from the other. Click one to follow it.')}</p>
      <div class="versus">${kings().map((k, i) => `<div><h3><i style="background:${KING[k]}"></i>${k}</h3>${data.versus[i].map(w => `<button type="button" class="chip" data-word="${esc(w)}">${esc(w)}</button>`).join('')}</div>`).join('')}</div></section>` : ''}

    <section><h2>${t('Does the vocabulary run out?')}</h2>
      <p class="say">${kings().map(k => `${k}: ${fmt(data.heaps[k].beta[1], 2)} (${data.heaps[k].beta.filter((_, i) => i !== 1).map(b => fmt(b, 2)).join(' – ')})`).join(' · ')}</p>
      ${legend()}<div id="ch"></div>
      <p class="aside">${t('Heaps’ law: the more you read, the fewer new words appear. The number is the exponent, higher when the vocabulary keeps renewing itself, with its margin over 50 random orders.')}</p></section>
  </div><div id="ctip" role="status" hidden></div><aside id="creader" hidden></aside>`;
  drawWord(); drawMeasure(); drawTopics(); drawSubjects(); drawChanges(); drawCopies(); drawHeaps(); drawReader();
}

// Columns by year: a missing message leaves its gap. Used for the word and for the measure.
function columns(values, label) {
  const ms = data.messages, first = ms[0].year, n = ms.at(-1).year - first + 1;
  const small = innerWidth <= 640, W = small ? 500 : 1000, H = 210, B = 24, T = 14, L = small ? 50 : 38, step = (W - L) / n, top = Math.max(...values, 0) || 1;
  const nice = [1, 2, 2.5, 5, 10].map(k => k * 10 ** Math.floor(Math.log10(top / 3))).find(s => top / s <= 4) || top;
  const y = v => H - B - v / top * (H - B - T);
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">`;
  for (let v = 0; v <= top + 1e-9; v += nice) svg += `<line x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 6}" y="${y(v) + 4}" class="tick end">${fmt(v, 2)}</text>`;
  ms.forEach((m, i) => {
    const x = L + (m.year - first) * step, h = H - B - y(values[i]), w = Math.min(step - 2, 24), r = Math.min(4, h, w / 2), a = x + (step - w) / 2, base = H - B;
    if (h > 0) svg += `<path d="M${a} ${base}V${base - h + r}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}V${base}z" fill="${KING[m.king]}"${state.open === m.year ? ' class="on"' : ''}/>`;
    svg += `<rect x="${x}" y="${T}" width="${step}" height="${H - T}" class="hit" data-year="${m.year}" data-tip="${i}"/>`;
  });
  const every = small ? 10 : 5;
  for (let v = Math.ceil(first / every) * every; v < first + n; v += every) svg += `<text x="${L + (v - first + .5) * step}" y="${H - 6}" class="tick mid">${v}</text>`;
  return svg + '</svg>';
}

let hits = [];
function drawWord() {
  const ms = data.messages;
  hits = ms.map(m => spots(m.toks, state.word).length);
  const total = hits.reduce((a, b) => a + b, 0), years = hits.filter(Boolean).length, i = hits.findIndex(Boolean);
  $('#cw-say').textContent = !state.word ? '' : total ? `“${state.word}”: ${total} ${total === 1 ? t('time') : t('times')}, ${t('in')} ${years} ${t('of')} ${ms.length} ${t('messages')}. ${t('First time:')} ${ms[i].year}.` : `“${state.word}”: ${t('never said in a Christmas message.')}`;
  $('#cw-chart').innerHTML = total ? legend() + columns(ms.map((m, k) => hits[k] / m.words * 1000), state.word) : '';
  $('#cw-chart').dataset.kind = 'word';
  drawWoven();
  for (const b of box.querySelectorAll('.ask [data-word]')) b.setAttribute('aria-pressed', String(b.dataset.word === state.word));
}
function drawWoven() {
  $('#p-woven').innerHTML = plots.woven(ctx); $('#p-places').innerHTML = plots.places(ctx);
  $('#pw-say').innerHTML = state.word ? `${t('Marked now:')} <b>${esc(state.word)}</b>` : '';
}
function drawPlane() {
  const pick = (id, label) => `<label>${t(label)} <select id="${id}">${plots.axes(ctx).map(([k, name]) => `<option value="${k}"${state[id[1]] === k ? ' selected' : ''}>${esc(name)}</option>`).join('')}</select></label>`;
  $('#p-axes').innerHTML = pick('px', 'Across:') + pick('py', 'Up:');
  $('#p-plane').innerHTML = plots.plane(ctx); $('#p-lengths').innerHTML = plots.lengths(ctx);
  for (const b of box.querySelectorAll('.chip[data-plane]')) b.setAttribute('aria-pressed', String(b.dataset.plane === `${state.x},${state.y}`));
}
function drawMeasure() {
  $('#cm-say').textContent = t(HELP[state.measure]);
  $('#cm-chart').innerHTML = legend() + columns(data.messages.map(m => m[state.measure]), t(MEASURES.find(([k]) => k === state.measure)[1]));
  $('#cm-chart').dataset.kind = 'measure';
}

// A sentence is a row of m.segs: [paragraph, end, topic of its block, how much, second topic, how much].
// A block is a run of sentences on one topic, whatever the paragraphs.
function pieces(m) {
  if (m.pieces) return m.pieces;
  let para = -1, from = 0;
  return m.pieces = m.segs.map(([p, end, topic, share, second, share2], k) => {
    if (p !== para) { para = p; from = 0; }
    const s = { k, para: p, from, end, topic, share, second, share2, n: tokens(m.paras[p].slice(from, end)).length };
    from = end; return s;
  });
}
function blocks(m) {
  if (m.blocks) return m.blocks;
  const out = [];
  for (const s of pieces(m)) {
    if (out.at(-1)?.topic === s.topic) { out.at(-1).n += s.n; out.at(-1).last = s; } else out.push({ topic: s.topic, n: s.n, first: s, last: s });
  }
  return m.blocks = out;
}
const spaceOf = ms => { const c = new Map(); let n = 0; for (const m of ms) for (const b of blocks(m)) { c.set(b.topic, (c.get(b.topic) || 0) + b.n); n += b.n; } return i => (c.get(i) || 0) / n; };
const topicChips = share => [...data.topics.keys(), -2].filter(i => share(i)).map(i => `<button type="button" class="chip" data-topic="${i}" aria-pressed="${state.topic === i}"><i style="background:${topicColor(i)}"></i>${esc(topicName(i))} <small>${fmt(share(i) * 100)} %</small></button>`).join('');
function drawTopics() {
  $('#ct-legend').innerHTML = topicChips(spaceOf(data.messages));
  $('#p-river').innerHTML = plots.river(ctx); $('#p-arc').innerHTML = plots.arc(ctx); drawWoven(); drawPlane();
  drawTable();
}

// The table: every measure is a bar on the scale of its own column, so a row reads as a profile.
const COLS = [['year', 'Year'], ['topics', 'What it talks about, in order'], ['words', 'Words'], ['mattr', 'Variety'], ['sentence', 'Words per sentence'], ['fresh', 'New words'], ['own', 'What only this one says']];
function drawTable() {
  const ms = data.messages, by = state.sort, topic = state.topic;
  const amount = m => spaceOf([m])(topic);
  const value = m => by === 'topics' && topic != null ? amount(m) : by === 'topics' || by === 'own' ? m.year : m[by];
  const rows = [...ms.keys()].sort((a, b) => (value(ms[a]) - value(ms[b]) || a - b) * (state.asc ? 1 : -1));
  const range = Object.fromEntries(['words', 'mattr', 'sentence', 'fresh'].map(k => {
    const v = ms.map(m => m[k]); return [k, [k === 'mattr' ? Math.min(...v) * .96 : 0, Math.max(...v)]];     // the variety hardly moves: its bar starts near its minimum, and the note says so
  }));
  const bar = (m, k) => `<td class="num ${k}"><span>${k === 'mattr' ? Math.round(m[k] * 100) : fmt(m[k], k === 'sentence' ? 1 : 0)}</span><i><b style="width:${((m[k] - range[k][0]) / (range[k][1] - range[k][0]) * 100).toFixed(1)}%;background:${KING[m.king]}"></b></i></td>`;
  const strip = (m, i) => `<td class="topics"><div>${blocks(m).map((b, k) => b.n ? `<span style="flex:${b.n};background:${topicColor(b.topic)}" class="${topic != null && topic !== b.topic ? 'off' : ''}" data-year="${m.year}" data-block="${k}" data-msg="${i}"></span>` : '').join('')}</div></td>`;
  let king = null;
  $('#ct-chart').innerHTML = `${legend()}<div class="scroll"><table class="big"><thead><tr>${COLS.map(([k, label]) => `<th class="${k}"><button type="button" data-order="${k}">${t(label)}${by === k ? (state.asc ? ' ▲' : ' ▼') : ''}</button></th>`).join('')}</tr></thead><tbody>${rows.map(i => {
    const m = ms[i], turn = by === 'year' && king && king !== m.king; king = m.king;
    return `<tr data-year="${m.year}" class="${turn ? 'turn' : ''}${state.open === m.year ? ' on' : ''}"><th scope="row"><button type="button" data-year="${m.year}"><i style="background:${KING[m.king]}"></i>${m.year}</button></th>${strip(m, i)}${['words', 'mattr', 'sentence', 'fresh'].map(k => bar(m, k)).join('')}<td class="own">${m.own.slice(0, 4).map(w => `<button type="button" data-word="${esc(w)}">${esc(w)}</button>`).join(' ')}</td></tr>`;
  }).join('')}</tbody></table></div><p class="aside">${t('Variety: of every 100 words in a row, how many are different. Its bar does not start at zero, because it hardly moves.')}</p>`;
}

// The matrix: a row per subject, a column per year. Like the narrators of the Quijote.
// The first words, or the last ones, up to some twenty of them and by whole sentences.
function edge(m, way) {
  const all = pieces(m), out = [];
  let n = 0;
  for (let k = way > 0 ? 0 : all.length - 1; all[k] && n < 14; k += way) { out.push(m.paras[all[k].para].slice(all[k].from, all[k].end).trim()); n += all[k].n; }
  const text = (way > 0 ? out : out.reverse()).join(' ');
  return text.length <= 230 ? text : way > 0 ? text.slice(0, text.lastIndexOf(' ', 225)) + '…' : '…' + text.slice(text.indexOf(' ', text.length - 225));
}
const subjectName = s => lang === 'es' ? s.name_es : s.name;
const sentencesOf = (s, i) => s.at.filter(([m]) => m === i).map(([, k]) => k);
function drawSubjects() {
  const ms = data.messages, years = s => new Set(s.at.map(([i]) => i)).size, first = s => s.at.length ? s.at[0][0] : 999;
  const rows = data.subjects.filter(s => s.table === state.table);
  for (const b of box.querySelectorAll('[data-table]')) b.setAttribute('aria-pressed', String(b.dataset.table === state.table));
  if (state.order === 'first') rows.sort((a, b) => first(a) - first(b));
  if (state.order === 'most') rows.sort((a, b) => years(b) - years(a));
  let group = null;
  $('#cs').innerHTML = `${legend()}<div class="scroll"><table class="matrix"><thead><tr><th></th>${ms.map(m => `<th><button type="button" data-year="${m.year}" title="${m.year}">${String(m.year).slice(2)}</button></th>`).join('')}<th>${t('years')}</th></tr></thead><tbody>${rows.map(s => {
    const head = state.order === 'group' && s.group !== group ? `<tr class="area"><th>${esc(lang === 'es' ? s.group_es : s.group)}</th><td colspan="${ms.length + 1}"></td></tr>` : '';
    group = s.group;
    return `${head}<tr class="${state.about === s.id ? 'on' : ''}"><th scope="row"><button type="button" data-about="${s.id}">${esc(subjectName(s))}</button></th>${ms.map((m, i) => {
      const n = sentencesOf(s, i).length;
      return n ? `<td><button type="button" tabindex="-1" data-year="${m.year}" data-subject="${s.id}" data-msg="${i}" aria-label="${m.year}: ${n}" style="--c:${KING[m.king]};--w:${[0, 35, 60, 80][n] || 100}%"></button></td>` : '<td></td>';
    }).join('')}<td class="n">${years(s)}</td></tr>`;
  }).join('')}</tbody></table></div>`;
  for (const b of box.querySelectorAll('[data-arrange]')) b.setAttribute('aria-pressed', String(b.dataset.arrange === state.order));
  drawEvidence();
}
function drawEvidence() {
  const s = data.subjects.find(x => x.id === state.about);
  $('#cs-detail').innerHTML = !s ? '' : `<h3>${esc(subjectName(s))}: ${s.at.length} ${t('sentences')}</h3>${s.at.length ? `<ol class="evidence">${s.at.map(([i, k]) => {
    const m = data.messages[i], p = pieces(m)[k];
    return `<li><button type="button" class="link" data-year="${m.year}" data-piece="${k}">${m.year}</button> ${esc(m.paras[p.para].slice(p.from, p.end))}</li>`;
  }).join('')}</ol>` : `<p class="say">${t('Never in a Christmas message, with these words.')}</p>`}`;
}

function drawChanges() {
  $('#cc').innerHTML = data.changes.length ? data.changes.map(c => `<div class="change"><b>${c.before} → ${c.after}</b><p>
    ${c.less.length ? `<span>${t('Fades:')}</span> ${c.less.map(w => `<button type="button" class="chip" data-word="${esc(w)}">${esc(w)}</button>`).join('')}` : ''}</p><p>
    ${c.more.length ? `<span>${t('Arrives:')}</span> ${c.more.map(w => `<button type="button" class="chip" data-word="${esc(w)}">${esc(w)}</button>`).join('')}` : ''}</p></div>`).join('')
    : `<p class="say">${t('No year stands out more than chance would.')}</p>`;
}

function drawCopies() {
  const rows = data.repeated.filter(r => state.formulas || !r.formula);
  $('#cr').innerHTML = rows.length ? `<ol class="copies">${rows.slice(0, 40).map(r => {
    const both = new Set(r.in.map(i => data.messages[i].king)).size > 1;
    return `<li><q>${esc(r.text)}</q><small>${r.n} ${t('words')} · ${r.in.map(i => `<button type="button" class="link" data-year="${data.messages[i].year}" data-find="${esc(r.key)}">${data.messages[i].year}</button>`).join(' ')}${both ? ` · <b>${t('both kings')}</b>` : ''}${r.quoted ? ` · <b>${t('he says he is quoting himself')}</b>` : ''}</small></li>`;
  }).join('')}</ol>${rows.length > 40 ? `<p class="aside">+${rows.length - 40} ${t('more')}</p>` : ''}` : `<p class="say">${t('None.')}</p>`;
}

function drawHeaps() {
  const W = innerWidth <= 640 ? 500 : 1000, H = 260, L = 50, B = 30, T = 12, curves = kings().map(k => [k, [[0, 0], ...data.heaps[k].curve]]);
  const X = Math.max(...curves.map(([, c]) => c.at(-1)[0])), Y = Math.max(...curves.map(([, c]) => c.at(-1)[1]));
  const x = v => L + v / X * (W - L - 10), y = v => H - B - v / Y * (H - B - T);
  const stepOf = top => [1, 2, 5].flatMap(k => [k * 1e2, k * 1e3, k * 1e4]).sort((a, b) => a - b).find(s => top / s <= 5);
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${t('Does the vocabulary run out?')}">`;
  for (let v = 0; v <= Y; v += stepOf(Y)) svg += `<line x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 6}" y="${y(v) + 4}" class="tick end">${fmt(v)}</text>`;
  for (let v = stepOf(X); v <= X; v += stepOf(X)) svg += `<text x="${x(v)}" y="${H - 8}" class="tick mid">${fmt(v)}</text>`;
  for (const [k, c] of curves) svg += `<path d="M${c.map(([n, v]) => `${x(n).toFixed(1)} ${y(v).toFixed(1)}`).join('L')}" fill="none" stroke="${KING[k]}" stroke-width="2.5"/>`;
  $('#ch').innerHTML = svg + `</svg><p class="aside">${t('Across: words read. Up: different words found.')}</p>`;
}

// --- reading one message -------------------------------------------------------------
let jump = null;                         // a paragraph, or a run of words, to land on
function found(text, find) {
  const at = [...text.matchAll(/\p{L}+(?:·\p{L}+)*/gu)], toks = at.map(m => tokens(m[0]).join(''));
  return find ? spots(toks, find).map(([a, n]) => [at[a].index, at[a + n - 1].index + at[a + n - 1][0].length]) : [];
}
// The background is the topic of the block, stronger the more that sentence is about it. A line under it is a second topic.
function painted(m, find) {
  const all = pieces(m);
  return m.paras.map((text, p) => {
    const marks = found(text, find);
    return `<p>${all.filter(s => s.para === p).map(s => {
      let out = '', at = s.from;
      for (let [a, b] of marks) {
        a = Math.max(a, at); b = Math.min(b, s.end);
        if (a >= b) continue;
        out += esc(text.slice(at, a)) + `<mark>${esc(text.slice(a, b))}</mark>`; at = b;
      }
      out += esc(text.slice(at, s.end));
      const wash = s.topic === -2 ? 16 : Math.round(8 + 34 * s.share);
      return `<span class="s${state.topic != null && state.topic !== s.topic ? ' off' : ''}" data-s="${s.k}" data-t="${s.topic}" style="--c:${topicColor(s.topic)};--w:${wash}%${s.second >= 0 ? `;--u:${topicColor(s.second)}` : ''}">${out}</span>`;
    }).join('')}</p>`;
  }).join('');
}
function drawReader() {
  const panel = $('#creader'), ms = data.messages, i = ms.findIndex(m => m.year === state.open), m = ms[i];
  panel.hidden = !m;
  if (!m) return;
  const find = jump?.find || state.word;
  panel.innerHTML = `<button type="button" class="close" data-close aria-label="${t('Close')}">×</button>
    <p class="kicker"><i style="background:${KING[m.king]}"></i>${m.king} · ${new Date(m.date + 'T12:00').toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' })}</p>
    <h2>${esc(m.title)}</h2><p class="where">${fmt(m.words)} ${t('words')}, ${t('about')} ${fmt(m.minutes)} min · ${fmt(m.distinct)} ${t('different')}</p>
    <p class="where">${t('What only this one says:')} ${m.own.map(w => `<button type="button" class="link" data-word="${esc(w)}">${esc(w)}</button>`).join(' ')}</p>
    <p class="where">${t('Most alike:')} ${m.like.map(l => `<button type="button" class="link" data-year="${l.year}">${l.year}</button>`).join(' ')}</p>
    ${[['subjects', 'Subjects:'], ['places', 'Places:'], ['people', 'People:']].map(([table, label]) => [label, data.subjects.filter(s => s.table === table && sentencesOf(s, i).length)]).filter(([, list]) => list.length).map(([label, list]) => `<p class="where">${t(label)} ${list.map(s => `<button type="button" class="link" data-year="${m.year}" data-subject="${s.id}" data-msg="${i}">${esc(subjectName(s))}</button>`).join(' ')}</p>`).join('')}
    <div class="ask" id="cr-legend">${topicChips(spaceOf([m]))}</div>
    <p class="key">${t('Background: the topic of the block, stronger the clearer it is. Line under a sentence: a second topic. Tap a sentence to see its mixture.')}</p>
    <div class="body">${painted(m, find)}</div>
    <p class="links"><a href="${esc(m.url)}" target="_blank" rel="noopener">${t('Read it at the Casa Real')} ↗</a>
      <button type="button" class="link" data-suggest="${esc(`${m.id} · ${m.title} ${m.year}`)}">${t('Suggest a correction')}</button></p>
    <p class="walk"><button type="button" data-year="${ms[i - 1]?.year ?? ''}"${i ? '' : ' disabled'} aria-label="${t('Previous')}">◀</button><span>${m.year}</span>
      <button type="button" data-year="${ms[i + 1]?.year ?? ''}"${i < ms.length - 1 ? '' : ' disabled'} aria-label="${t('Next')}">▶</button></p>`;
  const spot = jump?.pieces ? panel.querySelector(`[data-s="${jump.pieces[0]}"]`) : jump?.find ? panel.querySelector('mark') : null;
  if (spot) { spot.scrollIntoView({ block: 'center' }); for (const k of jump.pieces || []) panel.querySelector(`[data-s="${k}"]`).classList.add('here'); } else panel.scrollTop = 0;
}

function open(year, to = null) {
  state.open = year; jump = to;
  for (const tr of box.querySelectorAll('.big tr[data-year]')) tr.classList.toggle('on', Number(tr.dataset.year) === year);
  drawReader(); drawWord(); drawMeasure(); changed(true);
}
function onClick(e) {
  const b = e.target.closest('[data-go],[data-plane],[data-order],[data-arrange],[data-table],[data-about],[data-year],[data-word],[data-measure],[data-topic],[data-close]');
  if (!b) { if (e.target.closest('#creader [data-s]')) hover(e); return; }
  const d = b.dataset;
  if ('close' in d) return open(null);
  if (d.go) return $('#' + d.go).scrollIntoView({ behavior: 'smooth' });
  if (d.plane) { [state.x, state.y] = d.plane.split(','); drawPlane(); if (b.closest('#p-lengths') || d.jump) $('#p-axes').scrollIntoView({ block: 'center', behavior: 'smooth' }); return changed(); }
  if (d.table) { state.table = d.table; state.about = null; drawSubjects(); return changed(); }
  if (d.arrange) { state.order = d.arrange; return drawSubjects(); }
  if (d.about) { state.about = state.about === d.about ? null : d.about; drawSubjects(); if (state.about) $('#cs-detail').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return changed(); }
  if (d.order) { state.asc = state.sort === d.order ? !state.asc : false; state.sort = d.order; return drawTable(); }
  if (d.word) { state.word = d.word; $('#cw').value = d.word; jump = null; drawWord(); drawReader(); changed(); if (!b.closest('.ask,#creader')) $('#cw').scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
  if (d.measure) { state.measure = d.measure; for (const x of box.querySelectorAll('[data-measure]')) x.setAttribute('aria-pressed', String(x === b)); drawMeasure(); return changed(); }
  if (d.topic) { state.topic = state.topic === Number(d.topic) ? null : Number(d.topic); state.sort = state.topic == null ? 'year' : 'topics'; state.asc = false;
    for (const x of box.querySelectorAll('#creader [data-s]')) x.classList.toggle('off', state.topic != null && state.topic !== Number(x.dataset.t));
    for (const x of box.querySelectorAll('#creader [data-topic]')) x.setAttribute('aria-pressed', String(state.topic === Number(x.dataset.topic)));
    return drawTopics(); }
  if (d.year) open(Number(d.year), d.find ? { find: d.find } : d.block ? { pieces: [blocks(data.messages[d.msg])[d.block].first.k] } : d.piece ? { pieces: [Number(d.piece)] }
    : d.subject ? { pieces: sentencesOf(data.subjects.find(s => s.id === d.subject), Number(d.msg)) } : null);
}

function hover(e) {
  const plot = e.target.closest?.('[data-plot]');
  if (plot) { $('#ctip').innerHTML = plots.tip(ctx, plot, e); return place(e); }
  const tip = $('#ctip'), hit = e.target.closest?.('[data-tip],[data-block],.matrix [data-subject],#creader [data-s]');
  if (!hit) { tip.hidden = true; return; }
  const m = hit.dataset.s ? data.messages.find(x => x.year === state.open) : data.messages[hit.dataset.tip ?? hit.dataset.msg];
  if (hit.dataset.s) {
    const s = pieces(m)[hit.dataset.s], pct = v => `${fmt(v * 100)} %`;
    tip.innerHTML = s.topic === -2 ? esc(topicName(-2)) : `<b>${esc(topicName(s.topic))}</b> ${s.share ? pct(s.share) : `<br>${t('No clue of its own: it takes the topic of its neighbours.')}`}${s.second >= 0 ? `<br>${esc(topicName(s.second))} ${pct(s.share2)}` : ''}`;
  } else if (hit.dataset.subject) {
    const s = data.subjects.find(x => x.id === hit.dataset.subject), ks = sentencesOf(s, Number(hit.dataset.msg)), p = pieces(m)[ks[0]], text = m.paras[p.para].slice(p.from, p.end);
    tip.innerHTML = `<b>${m.year} · ${esc(subjectName(s))}</b> · ${ks.length} ${ks.length === 1 ? t('sentence') : t('sentences')}<br>${esc(text.length > 220 ? text.slice(0, 220) + '…' : text)}`;
  } else if (hit.dataset.block) {
    const b = blocks(m)[hit.dataset.block], text = m.paras[b.first.para].slice(b.first.from);
    tip.innerHTML = `<b>${m.year} · ${esc(topicName(b.topic))}</b> · ${b.n} ${t('words')}<br>${esc(text.length > 220 ? text.slice(0, 220) + '…' : text)}`;
  } else if (hit.closest('[data-kind]').dataset.kind === 'word') {
    const n = hits[hit.dataset.tip];
    tip.innerHTML = `<b>${m.year}</b> · ${m.king}<br>“${esc(state.word)}”: ${n} ${n === 1 ? t('time') : t('times')}, ${fmt(n / m.words * 1000, 1)} ${t('per 1,000 words')}`;
  } else tip.innerHTML = `<b>${m.year}</b> · ${m.king}<br>${t(MEASURES.find(([k]) => k === state.measure)[1])}: ${fmt(m[state.measure], 2)}<br>${esc(m.own.slice(0, 4).join(', '))}`;
  place(e);
}
function place(e) {
  const tip = $('#ctip');
  tip.hidden = false;
  const w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = `${Math.max(6, Math.min(e.clientX + 14, innerWidth - w - 6))}px`;
  tip.style.top = `${e.clientY + 18 + h > innerHeight ? e.clientY - h - 12 : e.clientY + 18}px`;
}
