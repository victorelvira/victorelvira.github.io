// The Christmas messages: one screen, read from data/navidad.json (built by scripts/christmas.py).
// Counting a word is done here, over the texts themselves; topics, changes and copies come computed.
import { t, lang } from './i18n.js?v=0.26.2';
import { tokens, spots } from './search.mjs?v=0.26.2';
import * as flow from './flow.js?v=0.26.2';
import { profile, THAN } from './profile.js?v=0.26.2';
import { says } from './words.js?v=0.26.2';
import * as plots from './timeplots.js?v=0.26.2';
import * as more from './more.js?v=0.26.2';
import * as story from './story.js?v=0.26.2';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KING = { 'Juan Carlos I': '#257de0', 'Felipe VI': '#f47230' };          // a colour belongs to a person, everywhere
const TOPIC = [0, 1, 2, 3, 4, 5].map(i => `var(--t${i})`);
const GREETING = '#a9a49b';
const MEASURES = [['words', 'Length in words'], ['minutes', 'Estimated minutes'], ['mattr', 'Variety of vocabulary'], ['sentence', 'Words per sentence'], ['fresh', 'Words never said before']];
const HELP = {
  words: 'How many words each speech has.',
  minutes: 'Estimated at 120 words a minute. It is not the real duration.',
  mattr: 'Of every 100 words in a row, how many are different. It can be compared between long and short speeches.',
  sentence: 'Average length of a sentence.',
  fresh: 'Words that no earlier speech had used. The first years are high because everything is new.',
};

let data = null, box = null, rail = null, mode = 'stats', changed = () => {}, rest = [], from = null;      // from: where a click took the reader away from
const state = { deep: false, than: 'before', pages: { stats: 'home', tables: 'messages' }, reading: null, word: 'crisis', measure: 'words', open: null, topic: null, size: 'same', tint: 'king', bare: false, formulas: true, sort: 'year', asc: false, about: null, order: 'group', table: 'subjects', x: 'year', y: 't0',
  scene: 'all', lit: '', how: '', area: '', copies: 10, event: 6, pair: [2013, 2014], until: null, zone: 'world' };
const TABLES = [['people', 'People'], ['places', 'Countries and regions'], ['cities', 'Cities and towns'], ['names', 'Institutions and events'], ['subjects', 'Subjects'], ['words', 'Values, feelings and more'], ['formulas', 'Formulas']];
const $ = s => box.querySelector(s);
const small = () => innerWidth <= 760;            // a phone: rows to open instead of wide tables, one event at a time

export async function initChristmas(element, side, onChange) {
  box = element; rail = side; changed = onChange;
  for (const x of [rail, ...document.querySelectorAll('#subs, #route')]) x.addEventListener('click', onClick);
  const index = document.querySelector('#index'), fold = on => { document.body.classList.toggle('index-open', on); index.setAttribute('aria-expanded', String(on)); };
  index.addEventListener('click', () => fold(!document.body.classList.contains('index-open')));
  document.addEventListener('click', e => { if (e.target.closest('#rail button, .views button')) fold(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') fold(false); });
  const response = await fetch(new URL('./data/navidad.json?v=0.26.2', import.meta.url));
  if (!response.ok) throw new Error(response.status);
  data = await response.json();
  rest = await fetch(new URL('./data/rest.json?v=0.26.2', import.meta.url)).then(r => r.ok ? r.json() : []).catch(() => []);
  for (const m of data.messages) m.toks = tokens(m.paras.join('\n'));
  onlyTelling();
  box.addEventListener('click', onClick);
  let typing = null;
  box.addEventListener('input', e => {
    if (e.target.id === 'map-year') { const ys = data.messages.map(m => m.year); state.until = ys.reduce((a, y) => Math.abs(y - e.target.value) < Math.abs(a - e.target.value) ? y : a); return story.drawMap(ctx, box); }
    if (e.target.id === 'lit') { clearTimeout(typing); typing = setTimeout(() => { state.lit = e.target.value.trim(); state.scene = state.lit ? 'word' : 'all'; state.topic = null; link(); story.light(ctx, $('.night'), { scene: state.scene, word: state.lit }); changed(); }, 160); return; }
    if (e.target.id !== 'cw') return;
    clearTimeout(typing); typing = setTimeout(() => { state.word = e.target.value.trim(); drawWord(); changed(); }, 160);
  });
  let sizing = 0; addEventListener('resize', () => { frame(); clearTimeout(sizing); sizing = setTimeout(() => { if (data && !small()) { dock(); drawCity(true); fill(); link(); } }, 150); });
  matchMedia('(max-width: 760px)').addEventListener('change', () => { if (page() === 'flow' && mode === 'stats') state.step = flow.step(); if (['stats', 'read', 'tables'].includes(mode) && !box.hidden) renderChristmas(mode); });
  box.addEventListener('change', e => { if (e.target.id === 'ev') { state.event = Number(e.target.value); $('#p-echo').innerHTML = story.echo(ctx); return changed(); }
    if (e.target.id === 'ea' || e.target.id === 'eb') { state.pair = [Number($('#ea').value), Number($('#eb').value)]; drawEnds(); drawFace(); return; }
    if (e.target.id === 'fa' || e.target.id === 'fb') { state.pair = [Number($('#fa').value), Number($('#fb').value)]; drawFace(); return changed(); } if (e.target.id === 'px' || e.target.id === 'py') { state[e.target.id[1]] = e.target.value; drawPlane(); return changed(); } if (e.target.id === 'cf') { state.formulas = e.target.checked; drawCopies(); } });
  box.addEventListener('pointermove', hover); sweeping();
  box.addEventListener('toggle', e => { if (e.target.id !== 'deep' || e.target.open === state.deep) return; state.deep = e.target.open; deepen(); changed(); }, true);
  let due = 0; const soon = () => { cancelAnimationFrame(due); due = requestAnimationFrame(legible); };
  new ResizeObserver(soon).observe(box); new MutationObserver(soon).observe(box, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class', 'open'] });
  box.addEventListener('scroll', () => { const tip = $('#ctip'); if (tip) tip.hidden = true; }, true);
  box.addEventListener('pointerleave', () => { $('#ctip').hidden = true; plots.unlight(box); if (data && mode !== 'table') link(); });
}

// --- the address bar: what this screen adds to it ---------------------------------
export function writeChristmas(p) {
  if (state.word && state.word !== 'crisis') p.set('word', state.word);
  if (state.measure !== 'words') p.set('measure', state.measure);
  if (PAGES[mode] && page() !== PAGES[mode][0][0]) p.set('page', page());
  if (state.about) p.set('about', state.about);
  if (state.x !== 'year' || state.y !== 't0') { p.set('x', state.x); p.set('y', state.y); }
  if (mode === 'stats' && page() === 'home' && state.scene !== 'all') p.set('light', state.scene === 'word' ? `“${state.lit}` : state.scene);
  if (mode === 'stats' && page() === 'home') { if (state.size === 'words') p.set('size', 'words'); if (state.tint === 'topic') p.set('colour', 'topic'); }
  if (mode === 'stats' && page() === 'face') p.set('pair', state.pair.join('-'));
  if (mode === 'stats' && page() === 'echo' && state.event !== 6) p.set('event', state.event);
  if (state.bare && (mode === 'read' || state.open != null)) p.set('text', 'plain');
  if (mode === 'read' ? state.reading != null : state.open != null) p.set('year', current());
  if (mode === 'stats' && page() === 'flow') flow.write(p);
  if (state.deep && ['read', 'stats'].includes(mode)) p.set('figures', state.than);
}
// Whoever arrives at the plain address lands on the animation, still and alive under the pointer; a reload or the back button stays where it was.
let landing = performance.getEntriesByType?.('navigation')[0]?.type === 'navigate';
export function readChristmas(p, view) {
  mode = view;
  for (const m of Object.keys(PAGES)) state.pages[m] = m === mode && viewsOf(m).includes(p.get('page')) ? p.get('page') : PAGES[m][0][0];
  const landed = landing && mode === 'stats' && !/[?&](light|year|page|view|q|pair|event|figures|size|colour)=/.test(location.search); landing = false; if (landed) state.pages.stats = 'flow';
  state.word = p.get('word') || 'crisis';
  state.measure = MEASURES.some(([k]) => k === p.get('measure')) ? p.get('measure') : 'words';
  state.about = data.subjects.some(s => s.id === p.get('about')) ? p.get('about') : null;
  state.table = data.subjects.find(s => s.id === state.about)?.table || (TABLES.some(([k]) => k === state.pages.tables) ? state.pages.tables : 'subjects');
  const axis = (k, other) => plots.axes(ctx).some(a => a[0] === p.get(k)) ? p.get(k) : other;
  state.x = axis('x', 'year'); state.y = axis('y', 't0');
  state.bare = p.get('text') === 'plain'; state.size = p.get('size') === 'words' ? 'words' : 'same'; state.tint = p.get('colour') === 'topic' ? 'topic' : 'king';
  const light = p.get('light') || 'all';
  state.lit = light.startsWith('“') ? light.slice(1) : ''; state.scene = state.lit ? 'word' : story.isScene(light) ? light : 'all';
  const pair = (p.get('pair') || '').split('-').map(Number); if (pair.length === 2 && pair.every(y => data.messages.some(m => m.year === y))) state.pair = pair;
  if (p.has('event') && data.events[p.get('event')]) state.event = Number(p.get('event'));
  state.step = landed || p.get('page') === 'flow' ? flow.read(p) : null;
  state.deep = THAN.some(([k]) => k === p.get('figures')); state.than = state.deep ? p.get('figures') : 'before';
  const year = data.messages.some(m => m.year === Number(p.get('year'))) ? Number(p.get('year')) : null;
  state.open = mode === 'read' ? null : year; state.reading = mode === 'read' ? year : null;
}

// --- the screen --------------------------------------------------------------------
const topicName = i => i === -2 ? t('Greetings') : (lang === 'es' ? data.topics[i].name_es : data.topics[i].name) || data.topics[i].words.slice(0, 3).join(', ');
const topicColor = i => i === -2 ? GREETING : TOPIC[i];
const fmt = (n, d = 0) => n.toLocaleString(lang, { maximumFractionDigits: d, minimumFractionDigits: 0 });
const ctx = { tall: {}, go: id => { const s = data.subjects.find(x => x.id === id); state.table = s.table; state.about = s.id; drawSubjects(); show(s.table); }, land: () => { from = null; show('home'); }, get data() { return data; }, state, KING, esc, fmt, topicName, topicColor, blocks, pieces, count: (m, w) => spots(m.toks, w).length, where: (m, w) => spots(m.toks, w).map(([i]) => i / m.toks.length) };
// One thing on the screen at a time. Every section says the page it belongs to; the rail on the left goes from one to another.
const PAGES = {
  stats: [['home', 'Explore'], ['versus', 'The two kings'], ['river', 'Topics'], ['comings', 'Words'], ['echo', 'Events'], ['rest', 'Christmas and other speeches'],
    ['face', 'Compare speeches'], ['xmap', 'Places'], ['woven', 'Structure of the speeches'], ['trends', 'Measures of the language'], ['play', 'Game: who said it?']],
  tables: [['messages', 'Christmas speeches'], ['people', 'Proper names'], ['subjects', 'Subjects and values'], ['formulas', 'Formulas and sentences']],
};
// A page may hold several views, one tab each. The first is the page itself, so its id is the same; every id still works in the address (?page=).
const TABS = {
  home: [['home', 'All the speeches'], ['flow', 'Animation']],
  comings: [['comings', 'They come and go'], ['word', 'Follow a word'], ['lives', 'The life of words'], ['changes', 'When it changes']],
  face: [['face', 'Two speeches'], ['near', 'Which years sound alike']],
  woven: [['woven', 'Inside each speech'], ['arc', 'Beginning and end']],
  trends: [['trends', 'What changes and what does not'], ['sent', 'Words per sentence'], ['measure', 'Year by year'], ['vocab', 'Vocabulary'], ['plane', 'Compare two measures']],
  people: [['people', 'People'], ['places', 'Countries and regions'], ['cities', 'Cities and towns'], ['names', 'Institutions and events']],
  subjects: [['subjects', 'Subjects'], ['words', 'Values, feelings and more']],
  formulas: [['formulas', 'Formulas'], ['ends', 'Start and end'], ['copies', 'Repeated sentences']],
};
const HEADS = { face: 'More analysis' };        // a title over that page of the rail
const tabsOf = id => TABS[id] || [[id]];
const viewsOf = m => pagesOf(m).flatMap(([id]) => tabsOf(id).map(([k]) => k));
const groupOf = id => Object.keys(TABS).find(g => TABS[g].some(([k]) => k === id)) || id;
const pagesOf = m => (PAGES[m] || []).filter(([id]) => id !== 'rest' || rest.length);
const page = () => state.pages[mode];
const current = () => mode === 'read' ? state.reading ?? data.messages.at(-1).year : state.open;
// The rail of a mode: its pages, or the years when the mode is reading.
export function railOf(view) {
  if (view === 'read') return `<div class="years">${[...data.messages].reverse().map(m => `<button type="button" data-year="${m.year}" aria-pressed="${(state.reading ?? data.messages.at(-1).year) === m.year}"><i style="background:${KING[m.king]}"></i>${m.year}<span>${blocks(m).map(b => b.n ? `<b style="flex:${b.n};background:${topicColor(b.topic)}"></b>` : '').join('')}</span></button>`).join('')}</div>`;
  return pagesOf(view).map(([id, label]) => `${HEADS[id] ? `<p>${t(HEADS[id])}</p>` : ''}<button type="button" data-page="${id}" aria-pressed="${groupOf(state.pages[view]) === id}">${t(label)}</button>`).join('');
}
// What surrounds a page: its tabs, the way back to where the reader came from, the steps before and after, and the name of the index on a phone.
export function dress(view = mode) {
  const subs = document.querySelector('#subs'), route = document.querySelector('#route'), list = PAGES[view] ? pagesOf(view) : [], group = PAGES[view] ? groupOf(state.pages[view]) : '', tabs = TABS[group] || [];
  subs.innerHTML = (from ? `<button type="button" class="back" data-back>← ${t('Back to')} ${esc(from.label)}</button>` : '')
    + tabs.map(([id, label]) => `<button type="button" class="tab" data-page="${id}" aria-pressed="${state.pages[view] === id}">${t(label)}</button>`).join('');
  subs.hidden = !subs.innerHTML;
  const at = view === 'stats' ? list.findIndex(([id]) => id === group) : -1, step = (k, way) => { const p = list[k]; return p ? `<button type="button" class="${way}" data-page="${p[0]}">${way === 'prev' ? '←' : ''} <span>${t(p[1])}</span> ${way === 'next' ? '→' : ''}</button>` : '<span></span>'; };
  route.hidden = at < 0;
  const last = pagesOf('stats').findIndex(([id]) => id === 'face') - 1;       // where the walk ends
  route.innerHTML = at < 0 ? '' : step(at - 1, 'prev') + (at <= last ? `<small>${at + 1} / ${last + 1}</small>` : '<small></small>') + (at === last ? `<button type="button" class="next" data-view="read"><span>${t('Read the speeches')}</span> →</button>` : step(at + 1, 'next'));
  document.body.classList.toggle('tabbed', !subs.hidden); document.body.classList.toggle('routed', !route.hidden);
  const now = rail.querySelector('[aria-pressed="true"]')?.textContent || '';
  document.querySelector('#index').innerHTML = `<b>${esc(now)}</b><span>${view === 'read' ? t('All the years') : t('Index')}<svg viewBox="0 0 13 10" aria-hidden="true"><path d="M0 1h13M0 5h13M0 9h13" stroke="currentColor" stroke-width="1.6"/></svg></span>`;
}
export const forget = () => { from = null; state.open = null; };
const here = () => { const [, label] = [...Object.values(TABS), ...Object.values(PAGES)].flat().find(([id]) => id === page()) || ['', 'Read']; return t(label) + (mode === 'read' ? ` ${current()}` : page() === 'word' ? `: ${state.word}` : ''); };
function show(id) {
  const to = Object.keys(PAGES).find(m => viewsOf(m).includes(id));
  if (!to) return;
  if (id !== page() || to !== mode) state.open = null;      // the speech on the right belonged to the page the reader leaves
  state.pages[to] = id;
  if (TABLES.some(([k]) => k === id) && state.table !== id) { state.table = id; state.about = null; drawSubjects(); }
  if (to !== mode || !rail.querySelector('[data-page]')) return changed(true, to);
  if (!$('#creader').hidden && state.open == null) { dock(); for (const tr of box.querySelectorAll('.big tr.on')) tr.classList.remove('on'); drawReader(); drawWord(); drawMeasure(); }
  turn(); changed(true);
}
function turn() {
  const names = TABLES.some(([k]) => k === page()) ? 'matrix' : page();
  for (const x of box.querySelectorAll('[data-section]')) x.hidden = x.dataset.section !== names;
  for (const b of rail.querySelectorAll('[data-page]')) b.setAttribute('aria-pressed', String(b.dataset.page === groupOf(page())));
  dress();
  rail.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  box.scrollTop = 0;
  frame(); dock(); drawCity(); fill(); link();
  if (page() === 'xmap') story.drawMap(ctx, box);
  if (page() === 'flow') { flow.start(ctx, $('[data-section=flow]'), () => changed()); if (state.step != null) { flow.jump(state.step); state.step = null; } }
}
const CROSSES = [['year', 't0', 'Years and Constitution'], ['year', 't2', 'Years and economy'], ['words', 'turns', 'Length and changes of topic'], ['sentence', 't0', 'Long sentences and Constitution'], ['t0', 't2', 'Constitution and economy']];
const kings = () => [...new Set(data.messages.map(m => m.king))];
const legend = () => `<p class="legend">${kings().map(k => `<span><i style="background:${KING[k]}"></i>${k}</span>`).join('')}</p>`;

export function renderChristmas(view = mode) {
  mode = view; story.stopMap();
  box.classList.toggle('reading', mode === 'read');
  if (mode === 'read') { box.innerHTML = '<aside id="creader"></aside><div id="ctip" role="status" hidden></div>'; dress(); return drawReader(); }
  const ms = data.messages, first = ms[0].year, last = ms.at(-1).year;
  const missing = []; for (let y = first; y <= last; y++) if (!ms.some(m => m.year === y)) missing.push(y);
  const head = (title, say = '') => `<header><h2>${title}</h2>${say ? `<p>${say}</p>` : ''}</header>`;
  const note = text => `<details class="note"><summary>${t('How it is made')}</summary><p>${text}</p></details>`;
  const word = `<div class="ask"><span class="find"><input id="cw" name="q" type="search" value="${esc(state.word)}" placeholder="${t('A word or a phrase')}" aria-label="${t('A word or a phrase')}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" inputmode="search" data-form-type="other" data-lpignore="true" data-1p-ignore><button type="button" class="wipe" aria-label="${t('Clear the search')}" title="${t('Clear the search')}">×</button></span>
        ${['terrorismo', 'crisis', 'constitución', 'europa', 'cataluña', 'mujer*', 'paro', 'jóvenes'].map(w => `<button type="button" class="chip" data-word="${w}">${w}</button>`).join('')}</div>`;
  box.innerHTML = `<div class="xmas">
    <section data-section="home"><div class="night"><div class="top"><span class="find"><input id="lit" name="q" type="search" value="${esc(state.lit)}" placeholder="${t('Search for a word')}" aria-label="${t('Search for a word')}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" inputmode="search" data-form-type="other" data-lpignore="true" data-1p-ignore><button type="button" class="wipe" aria-label="${t('Clear the search')}" title="${t('Clear the search')}">×</button></span><p class="steps"></p></div><div class="caption" aria-live="polite"></div><div class="look"></div><div id="city"></div><div class="ask key"></div>
      <div class="ask"><b>${t('Findings')}</b>${story.scenes(ctx)}</div></div>
      <p class="aside legend"><span>${small() ? t('The first sentence is on the left. Tap a bar to read it, or hold your finger and slide it to see the sentences go by.') : t('The first sentence is at the bottom. Click a bar to read it.')}</span></p></section>

    <section data-section="echo">${head(t('What happened and what was said'), t('Events of each year and how many words that Christmas speech gave them. An empty ring: not mentioned. Click one.'))}<div id="p-echo">${story.echo(ctx)}</div>
      ${note(t('We chose the events and judged the hints, so discuss them. The silences are checked: the text has none of the words that would name it. What happened in 2026 is taken from the speech itself, so that year has no silences.'))}</section>

    <section data-section="xmap">${head(t('Map of places named'), t('Each arc goes from Madrid to a place he named, up to the year you choose. Bright, that same year; larger, in more speeches.'))}
      <div class="ask"><button type="button" class="chip" data-run="1">${t('Play the years')}</button><input id="map-year" type="range" min="${first}" max="${last}" value="${last}" aria-label="${t('Year')}"><button type="button" class="chip" data-zone="world">${t('The world')}</button><button type="button" class="chip" data-zone="spain">${t('Spain')}</button><span id="map-until"></span></div><p class="say" id="map-say"></p><div id="xmap"></div></section>

    <section data-section="face">${head(t('Two speeches face to face'), t('Each bar is a sentence, from the first to the last, in the colour of its topic. A thread joins two that resemble each other: hover to read both.'))}<div id="p-face">${story.face(ctx)}</div>
      ${note(t('Two sentences resemble each other when they share uncommon words. We draw at most nine threads, thicker the closer they are. Without the greetings.'))}</section>

    <section data-section="versus">${head(t('The two kings'), t('Of every 100 sentences, how many mention each thing: blue, Juan Carlos I; orange, Felipe VI. Only clear differences. Click one to read the sentences.'))}<div id="p-versus">${more.versus(ctx)}</div>
      ${note(t('The average of the speeches of each king, over our lists of subjects, values, institutions and countries. The scale is stretched at the low end so that small figures can be seen. Each king spoke in a different time, so a difference is not always a matter of character.'))}</section>

    <section data-section="comings">${head(t('Words that come and go'), t('Each dot is a year that says the word, larger if it says it more. Click a word to follow it, a dot to read it.'))}<div id="p-comings">${more.comings(ctx)}</div>
      ${note(t('They leave: said in 7 speeches or more and never in the last 13. They arrive: never in the first 15 speeches, in 7 or more since then, and still said in the last 6. Only words that say something on their own, chosen by hand: no names of the family, no greetings, no filler.'))}</section>

    <section data-section="river">${head(t('Topics over the years'), t('The wider a colour, the more words that topic takes. Click a year to read it.'))}
      <div class="ask" id="ct-legend"></div><div class="fit" id="p-river"></div>
      ${note(`${t('Smoothed with the neighbouring years. The marks above are there to find your bearings, not to explain the changes.')} ${t('Our own calculation: a model finds words that go together, we name each group, and every sentence is read with its neighbours to form blocks. It is not a classification by the Casa Real.')}`)}</section>

    <section data-section="flow">${flow.shell()}
      ${note(t('One piece for each sentence, with the topic our model gives it; a third of them have a second topic, and then the square is shared out in proportion to both. Our own calculation, not a classification by the Casa Real.'))}</section>

    <section data-section="woven">${head(t('Inside each speech'), `${t('Each column is a speech, from its first words, at the top, to its last. The dots mark a word:')} <b id="pw-say"></b>`)}
      <div class="split"><div class="fit" id="p-woven"></div><div class="wordgrid" id="p-places"></div></div></section>

    <section data-section="arc">${head(t('Beginning and end'), t('A whole speech from left to right, the average of each king. The colours are the topics.'))}
      <div class="ask legend-topics"></div><div id="p-arc"></div></section>

    <section data-section="word">${head(t('Follow a word'), t('Times per 1,000 words. End with * to catch every ending: democra*.'))}
      ${word}<p class="say" id="cw-say"></p><div class="fit" id="cw-chart"></div>
      ${data.versus[0].length ? `<div class="versus">${kings().map((k, i) => `<div><h3><i style="background:${KING[k]}"></i>${t('Typical of')} ${k}</h3>${data.versus[i].map(w => `<button type="button" class="chip" data-word="${esc(w)}">${esc(w)}</button>`).join('')}</div>`).join('')}</div>` : ''}</section>

    <section data-section="lives">${head(t('The life of words'), t('Each mountain is a word, in the order of their summits, from the oldest to the most recent. Click one to follow it.'))}
      <div class="fit" id="p-lives">${plots.lives(ctx)}</div>
      ${note(t('Every mountain is drawn to its own height, so compare when, not how much. We chose the words among those most gathered in one period.'))}</section>

    ${rest.length ? `<section data-section="rest">${head(t('Christmas and other speeches'), t('The filled dot is Christmas, the empty one the other speeches of the same king. Click a row to see some of them.'))}
      <div id="p-rest"></div>
      ${note(t('Share of speeches that name each subject at least once, only in Spanish and in the years we have complete. The speeches of the rest are for one occasion each, so a low share is to be expected.'))}</section>` : ''}

    <section data-section="near">${head(t('Which years sound alike'))}<div class="pair">
      <div><p class="say">${t('Each point is a speech. Two are close when they share words. The path follows the years.')}</p><div class="fit">${plots.journey(ctx)}</div></div>
      <div><p class="say">${t('Every year against every year. The stronger the colour, the more alike: the strong squares are periods.')}</p><div class="fit">${plots.alike(ctx)}</div></div></div>
      ${note(`${t('Without the greetings. The axes of the journey have no meaning of their own, and a flat drawing keeps only a small part of the differences:')} ${fmt(data.near.kept * 100)} %.`)}</section>

    <section data-section="trends">${head(t('What changes and what does not'), t('The same question to 16 measures of each speech. Above, only those that change more than chance would easily give; the figures are the average of each king.'))}<div id="p-trends">${plots.trends(ctx)}</div>
      ${note(t('We compare the order of the speeches by each measure with their order in time, and one king with the other. As we ask many times, we only accept a rank correlation of 0.43 or more. Neighbouring years resemble each other, so even this is somewhat generous. The king and the years change together: we cannot tell which of the two is the cause.'))}</section>

    <section data-section="plane">${head(t('Compare two measures'), t('To play with. Discounting the years, almost no pair of measures is related. The stronger the colour, the more recent.'))}
      <div class="ask">${CROSSES.map(([x, y, label]) => `<button type="button" class="chip" data-plane="${x},${y}">${t(label)}</button>`).join('')}</div>
      <div class="ask" id="p-axes"></div>${plots.timeLegend(ctx)}<div class="fit" id="p-plane"></div></section>

    <section data-section="play">${head(t('Who said it?'), t('A sentence from a Christmas speech, without the names that would give it away.'))}<div id="p-play">${more.play(ctx)}</div></section>

    <section data-section="measure">${head(t('Measures of each speech'))}
      <div class="ask">${MEASURES.map(([k, label]) => `<button type="button" class="chip" data-measure="${k}" aria-pressed="${state.measure === k}">${t(label)}</button>`).join('')}</div>
      <p class="say" id="cm-say"></p><div class="fit" id="cm-chart"></div>
    </section>

    <section data-section="sent">${head(t('Words per sentence'), t('Each dot is a sentence, higher the longer it is, and in each year they go from the first to the last. The line is the middle sentence of each speech, and the band holds the half around it. Click a dot to read it.'))}${plots.sentencesSay(ctx)}<div class="fit" id="p-sent">${plots.sentences(ctx)}</div>
      ${note(t('A sentence ends at a full stop, a question mark or an exclamation mark in the text of the Casa Real. A long list with semicolons counts as one sentence.'))}</section>

    <section data-section="vocab">${head(t('Does the vocabulary run out?'), t('The more words are read, the fewer new ones appear. Across, words read; up, different words. The stronger the colour, the more recent.'))}<div id="ch">${plots.vocabulary(ctx)}</div>
      ${note(`${t('Heaps’ law: the more you read, the fewer new words appear. The number is the exponent, higher when the vocabulary keeps renewing itself, with its margin over 50 random orders.')} ${kings().map(k => `${k}: ${fmt(data.heaps[k].beta[1], 2)} (${data.heaps[k].beta.filter((_, i) => i !== 1).map(b => fmt(b, 2)).join(' – ')})`).join(' · ')}`)}</section>

    <section data-section="changes">${head(t('When it changes'), t('The years that best split the vocabulary in two. Read each one as “around that year”.'))}<div id="cc"></div>
      ${note(t('We look for the year that best splits the vocabulary in two and compare it with thousands of random orders of the same speeches. Only the splits chance almost never matches are shown. A slow drift also produces splits, so read each one as “around that year”.'))}</section>

    <section data-section="messages" class="wide">${head(t('Christmas speeches'), t('Click a heading to sort, a row to read. The colours are the topics, in order.'))}<div class="ask legend-topics"></div><div id="ct-chart"></div></section>

    <section data-section="matrix" class="wide">${head(`<span id="cs-title"></span>`, small() ? t('Choose an area and tap a row to read its sentences.') : t('The stronger the cell, the more sentences mention it. Click a cell to read them, or a name to see them all.'))}
      <div class="filters" id="cs-on"></div><div class="ask" id="cs-order">${[['group', 'By area'], ['first', 'By first mention'], ['most', 'Most repeated first']].map(([k, label]) => `<button type="button" class="chip" data-arrange="${k}">${t(label)}</button>`).join('')}</div>
      <div id="cs-detail"></div><div id="cs"></div>
      ${note(t('We look for the words of each subject, sentence by sentence. A mention made with other words is missed, so an empty cell means the words are not there.'))}</section>

    <section data-section="ends" class="wide">${head(t('Start and end'))}<div class="scroll" id="p-ends"><table class="ends"><thead><tr><th></th><th>${t('Starts')}</th><th>${t('Ends')}</th></tr></thead><tbody>${[...ms].reverse().map(m => `<tr data-year="${m.year}"><th scope="row"><button type="button" data-year="${m.year}"><i style="background:${KING[m.king]}"></i>${m.year}</button></th><td>${esc(edge(m, 1))}</td><td>${esc(edge(m, -1))}</td></tr>`).join('')}</tbody></table></div></section>

    <section data-section="copies">${head(t('Repeated sentences'), `${t('Eight words in a row, the same in two speeches, or six in three. Those that say almost the same go together.')} <label><input type="checkbox" id="cf"${state.formulas ? ' checked' : ''}> ${t('include greetings and family')}</label>`)}<div class="scroll" id="cr"></div></section>
  </div><div id="ctip" role="status" hidden></div><aside id="creader" hidden></aside>`;
  drawWord(); drawMeasure(); drawTopics(); drawSubjects(); drawChanges(); drawCopies(); drawEnds(); drawReader(); turn();
}
// The charts that can be of any height take the room left under them.
function fill() {
  const name = page(), plot = { river: plots.river, arc: plots.arc, sent: plots.sentences }[name], el = plot && mode === 'stats' && $(`#p-${name}`);
  if (!el || small()) return;
  ctx.tall[name] = 0; el.innerHTML = plot(ctx);
  const svg = el.querySelector('svg'), r = svg.getBoundingClientRect(), free = box.getBoundingClientRect().bottom - el.closest('section').lastElementChild.getBoundingClientRect().bottom - 14;
  if (r.width && free > 0) { ctx.tall[name] = Math.floor((r.height + free) * svg.viewBox.baseVal.width / r.width); el.innerHTML = plot(ctx); }
}
// On a wide screen the speech stands beside these drawings instead of over them, so that each lights the other.
function dock() {
  const on = mode === 'stats' && ['home', 'sent', 'flow'].includes(page()) && state.open != null && innerWidth >= 1100;
  if (box.classList.contains('docked') === on) return;
  box.classList.toggle('docked', on); drawCity(true); fill();
}
// What is under the pointer lights the same thing elsewhere: a topic, its sentences in every drawing; a sentence, its bar; a bar, its sentence.
let linked = '', seeking = 0;
// A sentence lit from the drawing may be out of sight in the speech: bring it to the middle.
function seek(s) {
  const panel = $('#creader'), r = s.getBoundingClientRect(), p = panel.getBoundingClientRect(), under = $('#cr-legend').getBoundingClientRect().bottom;
  if (r.top < under || r.bottom > p.bottom) panel.scrollBy({ top: (r.top + r.bottom) / 2 - (under + p.bottom) / 2, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
function link(e) {
  const el = e?.target.closest?.('[data-topic].chip,#creader [data-s],[data-plot=win]'), d = el?.dataset || {}, topic = d.topic != null ? Number(d.topic) : state.topic;
  const i = data.messages.findIndex(m => m.year === state.open), now = d.s != null ? `${i},${d.s}` : d.piece != null ? `${d.i},${d.piece}` : '';
  if (e && linked === `${topic} ${now}`) return;
  linked = `${topic} ${now}`;
  for (const x of box.querySelectorAll('.now')) { x.classList.remove('now'); if (x.dataset.plot) { x.classList.add('was'); x.onanimationend = () => x.classList.remove('was'); } }
  if (now) { const [m, k] = now.split(',');
    for (const x of box.querySelectorAll(`section:not([hidden]) [data-plot=win][data-i="${m}"][data-piece="${k}"]`)) { x.classList.remove('was'); x.classList.add('now'); if (d.s != null) x.parentNode.append(x); }
    if (Number(m) === i && d.s == null) { const s = box.querySelector(`#creader [data-s="${k}"]`); s?.classList.add('now'); clearTimeout(seeking); seeking = setTimeout(() => s?.classList.contains('now') && seek(s), 140); } }
  const kept = state.open != null && jump?.pieces ? jump.pieces.map(String) : [];
  for (const x of box.querySelectorAll('section:not([hidden]) [data-plot=win]')) x.classList.toggle('held', kept.includes(x.dataset.piece) && Number(x.dataset.i) === i);
  for (const x of box.querySelectorAll('section:not([hidden]) [data-t]')) { const on = topic != null && Number(x.dataset.t) === topic; x.classList.toggle('pick', on); x.classList.toggle('dim', topic != null && !on); }
  for (const x of box.querySelectorAll('#creader [data-t]')) x.classList.toggle('off', topic != null && Number(x.dataset.t) !== topic);
  const city = $('#city'); if (city) { city.style.setProperty('--p', topic != null ? topicColor(topic) : ''); for (const g of city.querySelectorAll('[data-g]')) g.classList.toggle('open', Number(g.dataset.g) === state.open); city.classList.toggle('one', state.open != null && box.classList.contains('docked') && topic == null); }
}
// The speech that opens on the right keeps to the room of the page: it covers neither the bar on top nor the steps below.
function frame() { const r = box.getBoundingClientRect(); if (r.height) { box.style.setProperty('--top', `${r.top}px`); box.style.setProperty('--foot', `${innerHeight - r.bottom}px`); } }
// The front page fills the screen: the drawing takes the height that the texts and the buttons leave free.
function drawLook() {
  const look = $('.night .look'), key = $('.night .key'); if (!look) return;
  if (small()) $('#city').before(look); else $('.night .top').append(look);      // beside the search box if there is room, so that the drawing keeps its height
  look.innerHTML = story.switches(ctx); key.hidden = state.tint !== 'topic'; key.innerHTML = key.hidden ? '' : topicChips(spaceOf(data.messages));
}
function drawCity(again) {
  const city = $('#city'), section = city?.closest('section');
  if (!city || page() !== 'home' || mode !== 'stats' || !city.clientWidth || (city.firstChild && !again)) return;
  const show = () => $('.night') && story.light(ctx, $('.night'), { scene: state.scene, word: state.lit });
  city.innerHTML = ''; show(); drawLook();
  const free = box.clientHeight - (section.lastElementChild.getBoundingClientRect().bottom - box.getBoundingClientRect().top + box.scrollTop) - 12;
  city.innerHTML = story.city(ctx, city.clientWidth, Math.max(240, free));
  if (again) show(); else requestAnimationFrame(() => requestAnimationFrame(show));
  link();
}
// On a phone, the start and the end of two messages, chosen; on a wide screen, the table of all of them.
function drawEnds() {
  if (!small()) return;
  const two = state.pair.map(y => data.messages.find(m => m.year === y)), pick = (id, now) => `<select id="${id}" aria-label="${t('Year')}">${[...data.messages].reverse().map(m => `<option${m.year === now ? ' selected' : ''}>${m.year}</option>`).join('')}</select>`;
  $('#p-ends').innerHTML = `<div class="heads">${pick('ea', state.pair[0])}${pick('eb', state.pair[1])}</div>${[['Starts', 1], ['Ends', -1]].map(([label, way]) => `<h3>${way > 0 ? t('Starts') : t('Ends')}</h3>${two.map(m => `<p class="edge" style="--c:${KING[m.king]}"><button type="button" class="link" data-year="${m.year}">${m.year}</button> ${esc(edge(m, way))}</p>`).join('')}`).join('')}`;
}
const drawFace = () => { $('#p-face').innerHTML = story.face(ctx); };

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
  $('#cw-say').textContent = !state.word ? '' : total ? `“${state.word}”: ${total} ${total === 1 ? t('time') : t('times')}, ${t('in')} ${years} ${t('of')} ${ms.length} ${t('speeches')}. ${t('First time:')} ${ms[i].year}.` : `“${state.word}”: ${t('never said in a Christmas speech.')}`;
  $('#cw-chart').innerHTML = total ? legend() + columns(ms.map((m, k) => hits[k] / m.words * 1000), state.word) : '';
  $('#cw-chart').dataset.kind = 'word';
  drawWoven();
  for (const b of box.querySelectorAll('.ask [data-word], .versus [data-word]')) b.setAttribute('aria-pressed', String(b.dataset.word === state.word));
}
function drawWoven() {
  $('#p-woven').innerHTML = plots.woven(ctx); $('#p-places').innerHTML = plots.places(ctx);
  $('#pw-say').innerHTML = esc(state.word);
}
function drawPlane() {
  const pick = (id, label) => `<label>${t(label)} <select id="${id}">${plots.axes(ctx).map(([k, name]) => `<option value="${k}"${state[id[1]] === k ? ' selected' : ''}>${esc(name)}</option>`).join('')}</select></label>`;
  $('#p-axes').innerHTML = pick('px', 'Across:') + pick('py', 'Up:');
  $('#p-plane').innerHTML = plots.plane(ctx);
  for (const b of box.querySelectorAll('.chip[data-plane]')) b.setAttribute('aria-pressed', String(b.dataset.plane === `${state.x},${state.y}`));
}
function drawRest() {
  if (!rest.length) return;
  $('#p-rest').innerHTML = `<div class="pair">${rest.map(k => {
    const rows = k.rows.map(r => ({ ...r, a: r.xmas / k.xmas, b: r.rest / k.rest })).sort((p, q) => (p.a - p.b) - (q.a - q.b)), half = small() ? 6 : 11;
    const list = (title, some) => some.length ? `<h4>${title}</h4>${some.map(r => `<details><summary><span>${esc(lang === 'es' ? r.name_es : r.name)}</span><svg viewBox="0 0 300 18" aria-hidden="true"><line x1="8" x2="292" y1="9" y2="9" class="grid"/><line x1="${8 + r.a * 284}" x2="${8 + r.b * 284}" y1="9" y2="9" stroke="${KING[k.king]}" stroke-width="3" opacity=".45"/><circle cx="${8 + r.b * 284}" cy="9" r="5" fill="var(--paper)" stroke="${KING[k.king]}" stroke-width="2"/><circle cx="${8 + r.a * 284}" cy="9" r="5.5" fill="${KING[k.king]}"/></svg><small>${r.xmas}/${k.xmas} · ${r.rest}/${k.rest}</small></summary><ul>${r.see.map(([id, date, title]) => `<li><a href="?view=table&w=${id}&lang=${lang}">${date.slice(0, 4)}</a> ${esc(title)}</li>`).join('')}</ul></details>`).join('')}` : '';
    const never = rows.filter(r => !r.xmas).sort((p, q) => q.rest - p.rest).slice(0, half), more = rows.filter(r => r.xmas).slice(-half).reverse();
    return `<div class="rest"><h3><i style="background:${KING[k.king]}"></i>${k.king}</h3><p class="aside">${k.years.join('–')} · ${k.xmas} ${t('speeches')} · ${fmt(k.rest)} ${t('other speeches')}</p>${list(t('Above all at Christmas'), more)}${list(t('Never at Christmas, but said elsewhere'), never)}<p class="aside">${t('With {n} speeches, what is in fewer than {p} % of the other speeches may be missing here just by chance.').replace('{n}', k.xmas).replace('{p}', fmt(300 / k.xmas))}</p></div>`;
  }).join('')}</div>`;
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
  drawLook();
  for (const x of box.querySelectorAll('#ct-legend, .legend-topics')) x.innerHTML = topicChips(spaceOf(data.messages));
  $('#p-river').innerHTML = plots.river(ctx); $('#p-arc').innerHTML = plots.arc(ctx); drawWoven(); drawPlane(); drawRest();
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
// Whatever narrows down what is on the screen has its name on a chip, and the chip takes it away without leaving the page.
const off = (what, name) => `<button type="button" class="chip filter" ${what} title="${t('Remove this filter')}">${name}</button>`;
function drawSubjects() {
  const ms = data.messages, years = s => new Set(s.at.map(([i]) => i)).size, first = s => s.at.length ? s.at[0][0] : 999;
  const mine = data.subjects.filter(s => s.table === state.table), rows = mine.filter(s => s.at.length), never = mine.filter(s => !s.at.length);
  if (state.order === 'first') rows.sort((a, b) => first(a) - first(b));
  if (state.order === 'most') rows.sort((a, b) => years(b) - years(a));
  const on = mine.find(s => s.id === state.about); $('#cs-on').innerHTML = on ? off('data-unabout', esc(subjectName(on))) : '';
  $('#cs-title').textContent = t(TABLES.find(([k]) => k === state.table)[1]);
  if (small()) return drawRows(rows, never);
  let group = null;
  $('#cs').innerHTML = `${legend()}${never.length ? `<p class="say never">${t('Never named at Christmas:')} ${never.map(s => esc(subjectName(s))).join(', ')}.</p>` : ''}<div class="scroll"><table class="matrix"><thead><tr><th></th>${ms.map(m => `<th><button type="button" data-year="${m.year}" title="${m.year}">${String(m.year).slice(2)}</button></th>`).join('')}<th>${t('years')}</th></tr></thead><tbody>${rows.map(s => {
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
// On a phone there is no room for 52 columns: a row per subject with its years as a strip, one area at a time, and the sentences under the row that is open.
function drawRows(rows, never) {
  const ms = data.messages, u = 200 / ms.length, areas = [...new Map(rows.map(s => [s.group, lang === 'es' ? s.group_es : s.group]))], open = rows.find(s => s.id === state.about);
  if (open) state.area = open.group;
  if (!areas.some(([k]) => k === state.area)) state.area = areas[0]?.[0];
  $('#cs-order').innerHTML = areas.map(([k, name]) => `<button type="button" class="chip" data-area="${esc(k)}" aria-pressed="${state.area === k}">${esc(name)}</button>`).join('');
  $('#cs-detail').innerHTML = '';
  $('#cs').innerHTML = `${legend()}<div class="lines">${rows.filter(s => s.group === state.area).map(s => { const n = new Map(); for (const [i] of s.at) n.set(i, (n.get(i) || 0) + 1);
    return `<div class="line${open === s ? ' on' : ''}"><button type="button" data-about="${s.id}" aria-expanded="${open === s}"><span>${esc(subjectName(s))}</span><svg viewBox="0 0 200 16" preserveAspectRatio="none" aria-hidden="true"><rect width="200" height="16" fill="var(--cell)"/>${[...n].map(([i, k]) => `<rect x="${(i * u).toFixed(1)}" width="${(u - .5).toFixed(1)}" height="16" fill="${KING[ms[i].king]}" opacity="${[0, .45, .65, .85][k] || 1}"/>`).join('')}</svg><small>${n.size}</small></button>${open === s ? evidence(s) : ''}</div>`; }).join('')}</div>
    <p class="aside">${t('From 1975, on the left, to today. The number is how many speeches name it.')}${never.length ? ` ${t('Never named at Christmas:')} ${never.map(s => esc(subjectName(s))).join(', ')}.` : ''}</p>`;
}
const evidence = s => `<ol class="evidence">${s.at.map(([i, k]) => { const m = data.messages[i], p = pieces(m)[k]; return `<li><button type="button" class="link" data-year="${m.year}" data-piece="${k}">${m.year}</button> ${esc(m.paras[p.para].slice(p.from, p.end))}</li>`; }).join('')}</ol>`;
function drawEvidence() {
  const s = data.subjects.find(x => x.id === state.about);
  $('#cs-detail').innerHTML = !s ? '' : `<h3>${esc(subjectName(s))}: ${s.at.length} ${t(s.at.length === 1 ? 'sentence' : 'sentences')}</h3>${s.at.length ? evidence(s) : `<p class="say">${t('Never in a Christmas speech, with these words.')}</p>`}`;
}

function drawChanges() {
  $('#cc').innerHTML = data.changes.length ? data.changes.map(c => `<div class="change"><b>${c.before} → ${c.after}</b><p>
    ${c.less.length ? `<span>${t('Fades:')}</span> ${c.less.map(w => `<button type="button" class="chip" data-word="${esc(w)}">${esc(w)}</button>`).join('')}` : ''}</p><p>
    ${c.more.length ? `<span>${t('Arrives:')}</span> ${c.more.map(w => `<button type="button" class="chip" data-word="${esc(w)}">${esc(w)}</button>`).join('')}` : ''}</p></div>`).join('')
    : `<p class="say">${t('No year stands out more than chance would.')}</p>`;
}

function drawCopies() {
  const rows = data.repeated.filter(r => state.formulas || !r.formula).sort((a, b) => b.in.length - a.in.length || b.n - a.n);
  const shown = small() ? rows.slice(0, state.copies) : rows;
  $('#cr').innerHTML = rows.length ? `<ol class="copies">${shown.map(r => {
    const both = new Set(r.in.map(i => data.messages[i].king)).size > 1;
    return `<li><q>${esc(r.text)}</q><small><b>${r.in.length} ${t('speeches')}</b> · ${r.n} ${t('words')} · ${r.in.map(i => `<button type="button" class="link" data-year="${data.messages[i].year}" data-find="${esc(r.key)}">${data.messages[i].year}</button>`).join(' ')}${both ? ` · <b>${t('both kings')}</b>` : ''}${r.quoted ? ` · <b>${t('he says he is quoting himself')}</b>` : ''}</small>${r.more.length ? `<details><summary>${r.more.length} ${t(r.more.length === 1 ? 'variant' : 'variants')}</summary>${r.more.map(v => `<p>${esc(v.text)} ${v.in.map(i => `<button type="button" class="link" data-year="${data.messages[i].year}" data-find="${esc(v.key)}">${data.messages[i].year}</button>`).join(' ')}</p>`).join('')}</details>` : ''}</li>`;
  }).join('')}</ol>${shown.length < rows.length ? `<p class="aside"><button type="button" class="chip" data-copies>${t('Show more')}</button> ${shown.length} / ${rows.length}</p>` : ''}` : `<p class="say">${t('None.')}</p>`;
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
  const panel = $('#creader'), ms = data.messages, i = ms.findIndex(m => m.year === current()), m = ms[i], full = mode === 'read';
  panel.hidden = !m; panel.classList.toggle('bare', state.bare);
  if (!m) return;
  const find = jump?.find || (full ? '' : page() === 'word' ? state.word : page() === 'home' && state.scene === 'word' ? state.lit : '');      // only what the reader is searching for
  // The year leads: it stays at the top, with its king and the arrows, while the text goes by.
  const length = `${fmt(m.words)} ${t('words')}, ${t('about')} ${fmt(m.minutes)} min`, arrow = (to, label, sign) => `<button type="button" data-year="${to?.year ?? ''}"${to ? '' : ' disabled'} aria-label="${t(label)}">${sign}</button>`;
  panel.innerHTML = `<header class="when"><h2 aria-label="${t('Christmas speech')} ${m.year}">${m.year}</h2>
      <div><p class="king"><i style="background:${KING[m.king]}"></i>${m.king}</p><p class="where">${new Date(m.date + 'T12:00').toLocaleDateString(lang, { day: 'numeric', month: 'long' })}${full ? ` · ${length}` : ''}</p></div>
      <p class="walk">${arrow(ms[i - 1], 'Previous', '◀')}${arrow(ms[i + 1], 'Next', '▶')}</p>${full ? '' : `<button type="button" class="close" data-close aria-label="${t('Close')}">×</button>`}</header>
    ${full ? '' : `<p class="where size">${length} <button type="button" class="link" data-full="${m.year}">${t('Read it large')}</button></p>`}
    <div class="meta"><div class="ask" id="cr-legend"><button type="button" class="link hue" data-bare>${t(state.bare ? 'Show the colours' : 'Hide the colours')}</button>${topicChips(spaceOf([m]))}<p class="read">${t('<span>Background</span>: what the sentence is about. <u>Underline</u>: a second topic in the same sentence.')}</p></div><details${full && innerWidth > 760 ? ' open' : ''}><summary>${t('About this speech')}</summary>
      <p class="where">${t('What only this one says:')} ${m.own.map(w => `<button type="button" class="link" data-word="${esc(w)}">${esc(w)}</button>`).join(' ')}</p>
      <p class="where">${t('Most alike:')} ${m.like.map(l => `<button type="button" class="link" data-year="${l.year}">${l.year}</button>`).join(' ')}</p>
      ${[['subjects', 'Subjects:'], ['places', 'Places:'], ['cities', 'Cities and towns:'], ['names', 'Institutions and events:'], ['people', 'People:']].map(([table, label]) => [label, data.subjects.filter(s => s.table === table && sentencesOf(s, i).length)]).filter(([, list]) => list.length).map(([label, list]) => `<p class="where">${t(label)} ${list.map(s => `<button type="button" class="link" data-year="${m.year}" data-subject="${s.id}" data-msg="${i}">${esc(subjectName(s))}</button>`).join(' ')}</p>`).join('')}
      <p class="key">${t('Background: the topic of the block, stronger the clearer it is. Line under a sentence: a second topic. Tap a sentence to see its mixture.')}</p>
      <p class="links"><a href="${esc(m.url)}" target="_blank" rel="noopener">${t('Read it at the Casa Real')} ↗</a>
        <button type="button" class="link" data-suggest="${esc(`${m.id} · ${m.title} ${m.year}`)}">${t('Suggest a correction')}</button></p></details>
      <details id="deep"${state.deep ? ' open' : ''}><summary>${t('For the data lovers')} ☕</summary><div>${state.deep ? profile(ctx, i, state.than) : ''}</div></details></div>
    <div class="body">${painted(m, find)}</div>`;
  const spot = jump?.pieces ? panel.querySelector(`[data-s="${jump.pieces[0]}"]`) : jump?.find ? panel.querySelector('mark') : null;
  if (spot) { spot.scrollIntoView({ block: 'center' }); for (const k of jump.pieces || []) panel.querySelector(`[data-s="${k}"]`).classList.add('here'); } else { panel.scrollTop = 0; if (full) panel.querySelector('.body').scrollTop = 0; }
}

function open(year, to = null) {
  jump = to;
  if (mode === 'read') { state.reading = year; for (const b of rail.querySelectorAll('[data-year]')) b.setAttribute('aria-pressed', String(Number(b.dataset.year) === year)); rail.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); dress(); drawReader(); return changed(true); }
  state.open = year;
  for (const tr of box.querySelectorAll('.big tr[data-year]')) tr.classList.toggle('on', Number(tr.dataset.year) === year);
  dock(); drawReader(); drawWord(); drawMeasure(); link(); changed(true);
}
// A click that takes the reader to another page leaves a way back; the menu, the tabs and the steps do not.
function onClick(e) {
  if (e.target.closest('[data-back]')) {
    const { url, top } = from;
    history.pushState(null, '', url); window.dispatchEvent(new PopStateEvent('popstate')); box.scrollTop = top; return;
  }
  const inside = box.contains(e.target), was = inside && { url: location.href, label: here(), top: box.scrollTop, at: `${mode} ${page()}` };
  if (!inside && e.target.closest('button')) from = null;
  act(e);
  if (inside && was.at !== `${mode} ${page()}`) { from = was; dress(); }
}
// The figures of the message are worked out when somebody unfolds them, and stay unfolded from one year to the next.
function deepen() { const el = $('#deep'), i = data.messages.findIndex(m => m.year === current()); if (el && i >= 0) el.lastElementChild.innerHTML = state.deep ? profile(ctx, i, state.than) : ''; }
function act(e) {
  if (flow.press(e)) return changed();
  const than = e.target.closest('[data-than]'); if (than) { state.than = than.dataset.than; deepen(); $(`[data-than="${state.than}"]`)?.focus({ preventScroll: true }); return changed(); }
  const b = e.target.closest('[data-unabout],[data-untop],[data-look],[data-bare],[data-area],[data-copies],[data-scene],[data-how],[data-event],[data-pair],[data-zone],[data-run],[data-play],[data-thing],[data-page],[data-full],[data-plane],[data-order],[data-arrange],[data-table],[data-about],[data-year],[data-word],[data-measure],[data-topic],[data-close]');
  if (!b) { const s = e.target.closest('#creader [data-s]'); if (s) { jump = { pieces: [Number(s.dataset.s)] }; for (const x of box.querySelectorAll('#creader .here')) x.classList.remove('here'); s.classList.add('here'); link(); hover(e); } return; }
  if (b.dataset.plot === 'vocab') hover(e);            // a tap has no hover before it
  const d = b.dataset;
  if ('unabout' in d) { state.about = null; drawSubjects(); box.scrollTop = 0; return changed(); }
  if ('bare' in d) { state.bare = !state.bare; $('#creader').classList.toggle('bare', state.bare); b.textContent = t(state.bare ? 'Show the colours' : 'Hide the colours'); return changed(); }      // the text stays where it was
  if (d.look) { state[d.look] = d.to; if (d.look === 'tint') state.topic = null; drawTopics(); drawCity(true); $(`.look [data-to="${d.to}"]`)?.focus({ preventScroll: true }); return changed(); }
  if ('untop' in d) { state.until = null; return story.drawMap(ctx, box); }
  if ('close' in d) { if (page() === 'home' && state.topic != null) { state.topic = null; drawTopics(); } return open(null); }      // the chips of the topics go away with the panel
  if ('copies' in d) { state.copies += 20; return drawCopies(); }
  if (d.area) { state.area = d.area; state.about = null; drawSubjects(); return changed(); }
  if (d.scene) { if (d.scene === state.scene && b.classList.contains('chip')) d.scene === 'all' || (b.blur(), state.scene = 'all'); else state.scene = d.scene; state.topic = null; state.lit = $('#lit').value = ''; story.light(ctx, $('.night'), { scene: state.scene }); link(); return changed(); }
  if ('how' in d) { state.how = d.how; const first = data.events.findIndex(x => x.how === d.how); if (d.how && data.events[state.event].how !== d.how) state.event = first; $('#p-echo').innerHTML = story.echo(ctx); return; }
  if (d.event) { state.event = Number(d.event); $('#p-echo').innerHTML = story.echo(ctx); return changed(); }
  if (d.pair) { state.pair = d.pair.split('-').map(Number); drawFace(); return changed(); }
  if (d.zone) return story.zone(ctx, box, d.zone);
  if (d.run) return story.run(ctx, box);
  if (d.play) { $('#p-play').innerHTML = more.play(ctx, d.play); return; }
  if (d.thing) { const s = data.subjects.find(x => x.id === d.thing); state.table = s.table; state.about = s.id; return show(s.table); }
  if (d.page === 'home' && rail.contains(b)) {          // the first page starts afresh
    state.scene = 'all'; state.lit = ''; state.topic = null; state.open = null;
    if ($('#lit')) { $('#lit').value = ''; drawTopics(); drawReader(); drawCity(true); }
  }
  if (d.page) return show(d.page);
  if (d.full) { state.reading = Number(d.full); state.open = null; return changed(true, 'read'); }
  if (d.plane) { [state.x, state.y] = d.plane.split(','); drawPlane(); return page() === 'plane' ? changed() : show('plane'); }
  if (d.arrange) { state.order = d.arrange; return drawSubjects(); }
  if (d.about) { state.about = state.about === d.about ? null : d.about; drawSubjects(); return changed(); }
  if (d.order) { state.asc = state.sort === d.order ? !state.asc : false; state.sort = d.order; return drawTable(); }
  if (d.word) {
    if (mode === 'read') { jump = { find: d.word }; return drawReader(); }
    state.word = d.word; $('#cw').value = d.word; jump = null; drawWord(); drawReader(); changed();
    if (!b.closest('.ask,.wordgrid,#creader')) show('word');
    return;
  }
  if (d.measure) { state.measure = d.measure; for (const x of box.querySelectorAll('[data-measure]')) x.setAttribute('aria-pressed', String(x === b)); drawMeasure(); return changed(); }
  if (d.topic && mode === 'read') { state.topic = state.topic === Number(d.topic) ? null : Number(d.topic); return drawReader(); }
  if (d.topic) { state.topic = state.topic === Number(d.topic) ? null : Number(d.topic); state.sort = state.topic == null ? 'year' : 'topics'; state.asc = false;
    for (const x of box.querySelectorAll('#creader [data-topic]')) x.setAttribute('aria-pressed', String(state.topic === Number(x.dataset.topic)));
    drawTopics(); return link(); }
  if (d.year) open(Number(d.year), d.find ? { find: d.find } : d.block ? { pieces: [blocks(data.messages[d.msg])[d.block].first.k] } : d.piece ? { pieces: [Number(d.piece)] }
    : d.subject ? { pieces: sentencesOf(data.subjects.find(s => s.id === d.subject), Number(d.msg)) } : null);
}

// The words shown are the ones that say something (words.js). What only one message says is weighed as in scripts/christmas.py.
function onlyTelling() {
  const ms = data.messages, stop = new Set(data.stop), df = new Map(), as = new Map();
  for (const m of ms) { for (const w of new Set(m.toks)) df.set(w, (df.get(w) || 0) + 1); for (const w of m.paras.join(' ').match(/\p{L}+/gu) || []) as.set(tokens(w).join(''), w.toLowerCase()); }
  for (const m of ms) {
    const tf = new Map(); for (const w of m.toks) if (w.length > 3 && !stop.has(w) && says(w)) tf.set(w, (tf.get(w) || 0) + 1);
    m.own = [...tf].map(([w, n]) => [w, (1 + Math.log(n)) * Math.log(ms.length / df.get(w))]).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([w]) => as.get(w));
  }
  const telling = list => list.filter(w => says(tokens(w).join('')));
  data.lives = data.lives.filter(w => says(tokens(w.word).join('')));
  data.versus = data.versus.map(telling); for (const c of data.changes) { c.less = telling(c.less); c.more = telling(c.more); }
}
// No letter of a drawing under 11 pixels, whatever the drawing shrinks to.
const LEAST = 11;
function legible() {
  for (const svg of box.querySelectorAll('section:not([hidden]) svg')) {
    const k = svg.getScreenCTM()?.d; if (!k || !svg.clientWidth || svg.dataset.scale === k.toFixed(3)) continue;
    svg.dataset.scale = k.toFixed(3);
    for (const x of svg.querySelectorAll('text')) { x.style.fontSize = ''; const s = parseFloat(getComputedStyle(x).fontSize); if (s * k < LEAST) x.style.fontSize = `${(LEAST / k).toFixed(1)}px`; }
  }
}
// On a touch screen, hold the finger on the drawing (or move it sideways) and slide: each sentence shows as it goes by, and lifting opens
// that message. A quick stroke up or down still scrolls the page, and lifting outside the drawing opens nothing.
let sweep = null;
function sweeping() {
  const near = (list, d) => { let best = null, least = Infinity; for (const x of list) { const v = d(x.getBoundingClientRect()); if (v < least) { least = v; best = x; } } return best; };
  const away = (x, y) => r => Math.max(r.left - x, 0, x - r.right) + Math.max(r.top - y, 0, y - r.bottom) * 4;
  const show = (x, y) => {
    const g = near($('#city').querySelectorAll('[data-g]'), small() ? r => Math.abs((r.top + r.bottom) / 2 - y) : r => Math.abs((r.left + r.right) / 2 - x)), w = near(g.querySelectorAll('.win'), away(x, y)), tip = $('#ctip');
    if (w === sweep.win) return; sweep.win = w; link({ target: w });
    tip.innerHTML = story.tip(ctx, w.dataset); roomy(tip); tip.hidden = false;
    const h = tip.offsetHeight, wide = tip.offsetWidth, r = w.getBoundingClientRect(), top = r.top - h - 34;
    tip.style.left = `${Math.max(6, Math.min(x - wide / 2, innerWidth - wide - 6))}px`; tip.style.top = `${top > 6 ? top : Math.max(4, Math.min(r.bottom + 44, innerHeight - h - 4))}px`;
  };
  const start = () => { sweep.on = true; show(sweep.x, sweep.y); };
  const stop = () => { clearTimeout(sweep?.timer); const was = sweep; sweep = null; if (was?.on) { $('#ctip').hidden = true; link(); } return was; };
  box.addEventListener('touchstart', e => { stop(); if (e.touches.length !== 1 || !e.target.closest('#city')) return; const { clientX: x, clientY: y } = e.touches[0]; sweep = { x, y, on: false, timer: setTimeout(start, 200) }; }, { passive: true });
  box.addEventListener('touchmove', e => {
    if (!sweep) return; const { clientX: x, clientY: y } = e.touches[0], dx = Math.abs(x - sweep.x), dy = Math.abs(y - sweep.y);
    if (!sweep.on) { if (dy > 8 && dy >= dx) return void stop(); if (dx <= 8) return; clearTimeout(sweep.timer); sweep.on = true; }
    if (e.cancelable) e.preventDefault(); show(x, y); sweep.at = [x, y];
  }, { passive: false });
  box.addEventListener('touchend', e => {
    const was = stop(); if (!was?.on || !was.win) return; if (e.cancelable) e.preventDefault();      // no click after it
    const { clientX: x, clientY: y } = e.changedTouches[0], r = $('#city').getBoundingClientRect(), d = was.win.dataset;
    if (x > r.left - 24 && x < r.right + 24 && y > r.top - 24 && y < r.bottom + 24) open(Number(d.year), { pieces: [Number(d.piece)] });
  }, { passive: false });
  box.addEventListener('touchcancel', stop);
}

function hover(e) {
  if (sweep?.on) return;
  if (e.pointerType !== 'touch') link(e);
  if (e.target.dataset?.plot !== 'vocab') plots.unlight(box);
  const plot = e.target.closest?.('[data-plot]');
  if (plot) { $('#ctip').innerHTML = story.tip(ctx, plot.dataset) ?? plots.tip(ctx, plot, e); return place(e); }
  const tip = $('#ctip'), hit = e.target.closest?.('[data-tip],[data-block],.matrix [data-subject],#creader [data-s]');
  if (!hit) { tip.hidden = true; return; }
  const m = hit.dataset.s ? data.messages.find(x => x.year === current()) : data.messages[hit.dataset.tip ?? hit.dataset.msg];
  if (hit.dataset.s) {
    const s = pieces(m)[hit.dataset.s], pct = v => `${fmt(v * 100)} %`;
    tip.innerHTML = s.topic === -2 ? esc(topicName(-2)) : `<b>${esc(topicName(s.topic))}</b> ${s.share ? pct(s.share) : `<br>${t('No clue of its own: it takes the topic of its neighbours.')}`}${s.second >= 0 ? `<br>${esc(topicName(s.second))} ${pct(s.share2)}` : ''}`;
  } else if (hit.dataset.subject) {
    const s = data.subjects.find(x => x.id === hit.dataset.subject), ks = sentencesOf(s, Number(hit.dataset.msg)), p = pieces(m)[ks[0]], text = m.paras[p.para].slice(p.from, p.end);
    tip.innerHTML = `<b>${m.year} · ${esc(subjectName(s))}</b> · ${ks.length} ${ks.length === 1 ? t('sentence') : t('sentences')}<br>${esc(text)}`;
  } else if (hit.dataset.block) {
    const b = blocks(m)[hit.dataset.block], text = m.paras[b.first.para].slice(b.first.from, b.first.end);
    tip.innerHTML = `<b>${m.year} · ${esc(topicName(b.topic))}</b> · ${b.n} ${t('words')}<br>${esc(text)}`;
  } else if (hit.closest('[data-kind]').dataset.kind === 'word') {
    const n = hits[hit.dataset.tip];
    tip.innerHTML = `<b>${m.year}</b> · ${m.king}<br>“${esc(state.word)}”: ${n} ${n === 1 ? t('time') : t('times')}, ${fmt(n / m.words * 1000, 1)} ${t('per 1,000 words')}`;
  } else tip.innerHTML = `<b>${m.year}</b> · ${m.king}<br>${t(MEASURES.find(([k]) => k === state.measure)[1])}: ${fmt(m[state.measure], 2)}<br>${esc(m.own.slice(0, 4).join(', '))}`;
  place(e);
}
// The whole sentence, however long: the card gets wider with it, and goes beside the pointer when it fits neither under nor over it.
const roomy = tip => tip.style.setProperty('--wide', `${Math.min(innerWidth - 12, Math.max(330, Math.min(620, tip.textContent.length * .8)))}px`);
function place(e) {
  const tip = $('#ctip'); roomy(tip); tip.hidden = false;
  const w = tip.offsetWidth, h = tip.offsetHeight, under = e.clientY + 18, over = e.clientY - h - 12, side = under + h > innerHeight - 4 && over < 4;
  tip.style.left = `${side && e.clientX - w - 16 > 6 && e.clientX > innerWidth / 2 ? e.clientX - w - 16 : Math.max(6, Math.min(e.clientX + 14, innerWidth - w - 6))}px`;
  tip.style.top = `${side ? Math.max(4, Math.min(e.clientY - h / 2, innerHeight - h - 4)) : under + h > innerHeight - 4 ? over : under}px`;
}
