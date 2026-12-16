// ICSDS 2026 programme · the app: state, views, detail card and the address bar.
// What passes a filter is decided in filters.mjs and nowhere else.
import { FACETS, blank, passes, counts, valuesOf, readFacets, writeFacets, fold, clashes } from './filters.mjs?v=0.8.0';
import { marks, toggleMark, moveMarks } from './marks.js?v=0.8.0';
import './tips.js?v=0.8.0';

const DATA_V = '0.8.0', BUILD_AT = '2026-12-16 13:37';
{ const b = document.getElementById('build'); if (b) b.textContent = BUILD_AT ? `v${DATA_V} · ${BUILD_AT}` : `v${DATA_V}`; }

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const FAMILY_COLOR = { bayes: '#8a4b6e', causal: '#b0503c', infer: '#2e7d7a', theory: '#3d5a8c', ai: '#b07d1f', nonpar: '#6b5b95', proc: '#4f7a3a', app: '#9c6b3f' };
const KINDS = ['Plenary', 'Special focus lecture', 'Panel', 'Invited', 'Contributed', 'Student award', 'Poster'];
const KIND_COLOR = { Plenary: '#1b2a33', 'Special focus lecture': '#6a4c93', Panel: '#8a4b6e', Invited: '#1d5fb0', Contributed: '#2e8540', 'Student award': '#b07d1f', Poster: '#7d7266' };
// the legend shows the most frequent kinds first; KINDS keeps the order sessions are sorted by
const LEGEND = ['Invited', 'Contributed', 'Plenary', 'Special focus lecture', 'Student award', 'Panel', 'Poster'];
const KIND_NOTE = { Invited: 'a session with a named organiser', Contributed: 'a session organised by ICSDS' };
const DAY_LONG = { 'Tue 15': 'Tuesday 15 December', 'Wed 16': 'Wednesday 16 December', 'Thu 17': 'Thursday 17 December', 'Fri 18': 'Friday 18 December' };
const FACET = Object.fromEntries(FACETS.map(f => [f.field, f]));
const VIEWS = ['schedule', 'calendar', 'table', 'people', 'numbers'];

const state = { ...blank(), marks, view: 'schedule', card: null, sort: 'when', asc: true, detailed: false, now: false, at: null, psort: 'az' };
let D, items = [], byId = new Map(), sess = new Map(), ppl = new Map(), topic = new Map(), universe = new Map();

// --- load -----------------------------------------------------------------------
const res = await fetch(`icsds2026/data.json?v=${DATA_V}`);
D = await res.json();
moveMarks(D.meta.moved);
for (const s of D.sessions) sess.set(s.id, s);
for (const p of D.people) ppl.set(p.id, p);
for (const t of D.topics) topic.set(t.id, { ...t, color: FAMILY_COLOR[t.family] });
const mscName = code => D.msc_classes[code.slice(0, 3)] || '';
for (const t of D.talks) {
  const s = sess.get(t.session);
  const it = {
    ...t, day: s.day, date: s.date, start: s.start, end: s.end, slot: `${s.start}–${s.end}`, kind: s.kind, room: s.room,
    mscClass: [...new Set(t.msc.map(c => c.slice(0, 3)))],
    people: [t.speaker, ...s.chairs, ...s.organizers, ...(s.moderators || [])],
  };
  it.hay = fold([ppl.get(t.speaker).name, t.affiliation, t.institution, t.title, s.title, s.room, s.kind,
    ...s.chairs.map(id => ppl.get(id).name), ...s.organizers.map(id => ppl.get(id).name), ...(s.moderators || []).map(id => ppl.get(id).name),
    ...t.topics.map(id => topic.get(id).label), ...t.msc].join(' · '));
  items.push(it);
  byId.set(it.id, it);
}
const order = it => `${it.date} ${it.start} ${String(KINDS.indexOf(it.kind)).padStart(2, '0')} ${it.session} ${String(it.n).padStart(3, '0')}`;
items.sort((a, b) => order(a) < order(b) ? -1 : 1);
// The values of every facet, in a fixed order that never changes while filtering.
for (const f of FACETS) {
  const c = new Map();
  for (const it of items) for (const v of valuesOf(it, f)) c.set(v, (c.get(v) || 0) + 1);
  let vals = [...c.keys()];
  if (f.field === 'day') vals.sort((a, b) => a.slice(4) - b.slice(4));   // 'Tue 15': by the day of the month
  else if (f.field === 'kind') vals.sort((a, b) => KINDS.indexOf(a) - KINDS.indexOf(b));
  else if (f.field === 'topics') vals = D.topics.map(t => t.id).filter(id => c.has(id)).concat(c.has('') ? [''] : []);
  else if (f.field === 'slot') vals.sort();
  else if (f.field === 'mscClass') vals.sort((a, b) => a === '' ? 1 : b === '' ? -1 : a < b ? -1 : 1);
  else vals.sort((a, b) => a === '' ? 1 : b === '' ? -1 : (c.get(b) - c.get(a)) || a.localeCompare(b));
  universe.set(f.field, { vals, all: c });
}
$('#total').textContent = items.length;

const visible = () => items.filter(it => passes(it, state));
const nameOf = (field, v) => {
  if (v === '') return field === 'institution' ? 'No institution given' : field === 'topics' ? 'No topic found' : 'Unknown';
  if (field === 'topics') return topic.get(v).label;
  if (field === 'mscClass') return `${v} · ${D.msc_classes[v] || ''}`;
  return v;
};
const person = (id, cls = '') => {
  const p = ppl.get(id);
  return `<button type="button" class="who ${cls} ${state.pin === id ? 'on' : ''}" data-person="${esc(id)}" title="Everything with ${esc(p.name)}${p.institution ? ` (${esc(p.institution)})` : ''}">${esc(p.name)}</button>`;
};
const tag = id => { const t = topic.get(id); return `<button type="button" class="tag" data-topic="${id}" style="--c:${t.color}" aria-pressed="${state.f.topics.has(id)}" title="${esc(t.label)} · MSC2020 ${t.msc}">${esc(t.label)}</button>`; };
const kindBadge = k => `<span class="kind" style="--c:${KIND_COLOR[k]}" title="${esc(KIND_NOTE[k] || k)}">${esc(k)}</span>`;
const heart = id => `<button type="button" class="mark" data-heart="${esc(id)}" aria-pressed="${marks.get(id) === 'heart'}" title="Add to my schedule">♥</button>`;

// --- render ---------------------------------------------------------------------
let lastDay;
function render(push = false) {
  if (state.now) state.f.day = new Set([nowDay()]);
  const list = visible();
  $('#count').textContent = list.length;
  // on a phone the tally is folded away, so the search box says it
  $('#q').placeholder = `Search ${list.length} talks, speakers, chairs…`;
  $('#reset').hidden = !isFiltered();
  renderFilters();
  for (const v of VIEWS) {
    $(`#view-${v}`).hidden = state.view !== v;
    $(`[data-view=${v}]`).setAttribute('aria-pressed', String(state.view === v));
  }
  $('#pin').hidden = true;   // the person filter is one of the chips in #active now
  renderActive();
  if (state.view === 'schedule') renderSchedule(list);
  if (state.view === 'calendar') renderCalendar(list);
  if (state.view === 'table') renderTable(list);
  if (state.view === 'people') renderPeople(list);
  if (state.view === 'numbers') renderNumbers(list);
  renderNote(list);
  renderCard();
  // A different day starts at its top (Now/next scrolls to the session running now instead).
  const dk = state.now ? '@now' : [...state.f.day].join(',');
  if (dk !== lastDay) { if (lastDay !== undefined && !state.now) for (const v of VIEWS) $(`#view-${v}`).scrollTop = 0; lastDay = dk; }
  writeUrl(push);
}
const isFiltered = () => state.q || state.pin || state.onlyHearts || FACETS.some(f => state.f[f.field].size);

function renderNote(list) {
  const hearts = items.filter(it => marks.get(it.id) === 'heart');
  $('#only-hearts small').textContent = hearts.length || '';
  $('#only-hearts').setAttribute('aria-pressed', String(state.onlyHearts));
  let note = '';
  if (state.view === 'schedule' || state.view === 'table') {
    const sessions = new Set(list.map(it => it.session)).size;
    note = `${list.length} talks in ${sessions} sessions. `;
  }
  if (state.onlyHearts) {
    const c = clashes(hearts);
    if (c.length) note += `${c.length === 1 ? 'Two of your talks overlap' : `${c.length} pairs of your talks overlap`}: ${c.slice(0, 3).map(([a, b]) => `${ppl.get(a.speaker).name} and ${ppl.get(b.speaker).name} (${a.day}, ${a.start})`).join('; ')}${c.length > 3 ? '…' : ''}. `;
    if (hearts.length) note += ' <button type="button" class="link" id="ics">Download my schedule (.ics)</button> · <button type="button" class="link" id="ics-copy">copy it</button> <span id="ics-said"></span>';
    else note += 'Mark talks with ♥ to build your schedule here.';
  }
  $('#note').innerHTML = note;
}

// --- the filters ----------------------------------------------------------------
// Every filter that is on, as a chip with ✕, right under the search: one tap undoes it, and
// "Clear all" is always next to them. The day stays in its own switch.
function renderActive() {
  const chips = [];
  if (state.q) chips.push(`<button type="button" class="on" data-unset-q>“${esc(state.q)}” <span aria-hidden="true">✕</span></button>`);
  if (state.pin) chips.push(`<button type="button" class="on" data-unset-pin title="Their talks and the sessions they chair or organise">Only ${esc(ppl.get(state.pin).name)} <span aria-hidden="true">✕</span></button>`);
  for (const f of FACETS) {
    if (f.field === 'day') continue;
    for (const v of state.f[f.field]) {
      const c = f.field === 'topics' && v ? FAMILY_COLOR[topic.get(v).family] : f.field === 'kind' ? KIND_COLOR[v] : '';
      chips.push(`<button type="button" class="on" data-unset="${f.field}|${esc(v)}" ${c ? `style="--c:${c}"` : ''} title="${esc(f.label)}: remove"><small>${esc(f.label)}</small> ${esc(nameOf(f.field, v))} <span aria-hidden="true">✕</span></button>`);
    }
  }
  const el = $('#active');
  el.hidden = !chips.length;
  el.innerHTML = chips.length ? `${chips.join('')}<button type="button" class="clear" data-reset>Clear all</button>` : '';
}
function chip(f, v, n, extra = '') {
  const picked = state.f[f.field].has(v);
  return `<button type="button" class="chip" data-facet="${f.field}" data-value="${esc(v)}" aria-pressed="${picked}" ${!n && !picked ? 'disabled' : ''} ${extra}>${esc(nameOf(f.field, v))} <small>${n || 0}</small></button>`;
}
function renderFilters() {
  // days: a segmented switch
  const fd = FACET.day, cd = counts(items, state, fd);
  // one day or all of them: a switch, never two days at once
  $('#days').innerHTML = `<button type="button" data-now aria-pressed="${state.now}" title="Today in Split time, scrolled to the session running now or the next one. Before the conference: Tuesday"><span class="dot"></span>Now/next</button><button type="button" data-day-all aria-pressed="${!state.f.day.size}" title="All four days">All days</button>` + universe.get('day').vals.map(v => `<button type="button" data-facet="day" data-value="${v}" aria-pressed="${state.f.day.has(v)}" title="${DAY_LONG[v]} · ${cd.get(v) || 0} talks">${v}</button>`).join('');
  // the same choice as a drop-down, for a phone, where the switch would not fit on one row
  $('#day-sel').innerHTML = `<option value="@now" ${state.now ? 'selected' : ''}>Now/next</option><option value="" ${!state.now && !state.f.day.size ? 'selected' : ''}>All days</option>` + universe.get('day').vals.map(v => `<option value="${v}" ${!state.now && state.f.day.has(v) ? 'selected' : ''}>${v}</option>`).join('');
  // topics: every topic, grouped by family, coloured by family
  const ft = FACET.topics, ct = counts(items, state, ft);
  $('#topics').innerHTML = D.families.map(fam => {
    const ts = D.topics.filter(t => t.family === fam.id);
    return `<span class="fam" style="--c:${FAMILY_COLOR[fam.id]}"><span class="fam-label">${esc(fam.label)}</span>${ts.map(t => chip(ft, t.id, ct.get(t.id), `style="--c:${FAMILY_COLOR[fam.id]}" title="MSC2020 ${t.msc}"`)).join('')}</span>`;
  }).join('') + (ct.get('') ? chip(ft, '', ct.get('')) : '');
  const pickedT = [...state.f.topics].map(v => nameOf('topics', v));
  $('#topics-summary').textContent = `· ${D.topics.length} topics in ${D.families.length} families, each with its MSC2020 code`;
  // the rest, folded
  const rest = FACETS.filter(f => !['day', 'topics'].includes(f.field));
  $('#facets').innerHTML = rest.map(f => {
    const c = counts(items, state, f), { vals } = universe.get(f.field);
    if (f.kind === 'select') {
      const cur = [...state.f[f.field]][0] ?? null;
      return `<label class="facet"><span class="facet-label">${f.label}</span><select data-select="${f.field}"><option value="">All</option>${vals.map(v => `<option value="${esc(v)}" ${cur === v ? 'selected' : ''} ${!c.get(v) && cur !== v ? 'disabled' : ''}>${esc(nameOf(f.field, v))} (${c.get(v) || 0})</option>`).join('')}</select></label>`;
    }
    return `<div class="facet"><span class="facet-label">${f.label}</span><span class="facet-body">${vals.map(v => chip(f, v, c.get(v), f.field === 'kind' ? `style="--c:${KIND_COLOR[v]}" title="${esc(KIND_NOTE[v] || '')}"` : '')).join('')}</span></div>`;
  }).join('') + `<p class="explain">Session types follow the PDF: <b>Invited</b> sessions have a named organiser, <b>Contributed</b> ones are organised by ICSDS. Topics come from words in each title (or, failing that, the session title), and each topic carries one MSC2020 code; the class is its first three characters.</p>`;
  const active = rest.filter(f => state.f[f.field].size).map(f => `${f.label}: ${[...state.f[f.field]].map(v => nameOf(f.field, v)).join(', ')}`);
  $('#more-summary').textContent = '';   // what is on is shown as chips in #active
  // the phone's Filters button: how many filters are on behind it
  const behind = state.f.topics.size + rest.reduce((n, f) => n + state.f[f.field].size, 0);
  $('#filters-btn b').textContent = behind || '';
}

// --- schedule -------------------------------------------------------------------
// A search (or filter) with one day chosen also shows what it finds on the other days, below.
function otherDays() {
  const narrowed = state.q || state.pin || state.onlyHearts || FACETS.some(f => f.field !== 'day' && state.f[f.field].size);
  if (!state.f.day.size || !narrowed) return '';
  const others = items.filter(it => !state.f.day.has(it.day) && passes(it, state, 'day'));
  if (!others.length) return '';
  const by = new Map();
  for (const it of others) { if (!by.has(it.session)) by.set(it.session, []); by.get(it.session).push(it); }
  let html = `<div class="others"><h2 class="dayhead other">Other days · ${others.length} more match${others.length === 1 ? '' : 'es'} <button type="button" data-day-all>show all days</button></h2>`, day = '', slot = '';
  for (const s of [...by.keys()].map(id => sess.get(id))) {
    if (s.day !== day) { if (slot) html += '</div></div>'; html += `<h3 class="otherday">${DAY_LONG[s.day]}</h3>`; day = s.day; slot = ''; }
    if (slot !== s.start) { if (slot) html += '</div></div>'; html += `<div class="slot ${stateOf(s.date, s.start, s.end)} ${state.detailed ? '' : 'compact'}"><div class="time"><b>${s.start}</b><b class="end">${s.end}</b></div><div class="sessions">`; slot = s.start; }
    html += state.detailed ? sessionCard(s, by.get(s.id)) : sessionLine(s, by.get(s.id));
  }
  return html + (slot ? '</div></div>' : '') + '</div>';
}
function renderSchedule(list) {
  if (!list.length) { $('#view-schedule').innerHTML = `<p class="empty">No talk matches${state.f.day.size ? ' on this day' : ''}. <button type="button" class="link" data-reset>Show everything</button></p>${otherDays()}`; return; }
  const bySession = new Map();
  const bar = `<div class="sched-bar"><span class="seg" role="group" aria-label="Detail"><button type="button" data-detailed="0" aria-pressed="${!state.detailed}" title="One line per talk">Compact</button><button type="button" data-detailed="1" aria-pressed="${state.detailed}" title="Institutions and topics on every talk">Detailed</button></span>
    <span class="legend">${LEGEND.map(k => `<span><i style="background:${KIND_COLOR[k]}"></i>${k}</span>`).join('')}</span></div>`;
  for (const it of list) { if (!bySession.has(it.session)) bySession.set(it.session, []); bySession.get(it.session).push(it); }
  const sessions = [...bySession.keys()].map(id => sess.get(id));
  let html = bar, day = '', slot = '', tint = 0, open = false;
  const now = nowSlot();
  // Social events (tours, banquet) sit between the slots, unless something narrower than a day is chosen.
  // Coffee and lunch breaks too, as short rows.
  const wide = !state.q && !state.pin && !state.onlyHearts && FACETS.every(f => f.field === 'day' || !state.f[f.field].size);
  const soc = !wide ? [] : [...(D.social || []), ...D.breaks.map(b => ({ ...b, id: `brk-${b.date}-${b.start}`, brk: true }))]
    .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  const done = new Set();
  const flush = (date, upTo) => {
    for (const e of soc) {
      if (e.date !== date || done.has(e.id) || (upTo && e.start > upTo)) continue;
      if (open) { html += '</div></div>'; open = false; slot = ''; }
      // during a break (or a tour) the now line sits on it, not on the session after it
      if (now && !html.includes('id="nowline"') && stateOf(e.date, e.start, e.end) === 'live') html += `<div class="nowline" id="nowline"><span>Now ${clock().hm} in Split · ${esc(e.title)}</span></div>`;
      html += e.brk ? breakRow(e) : socialRow(e); done.add(e.id);
    }
  };
  for (const s of sessions) {
    if (s.day !== day) {
      if (open) html += '</div></div>';
      open = false;
      if (day) flush(sessions.find(x => x.day === day).date);
      html += `${day ? '</div>' : ''}<div class="day"><h2 class="dayhead">${DAY_LONG[s.day]}</h2>`;
      day = s.day; slot = '';
    }
    const key = `${s.date} ${s.start}`;
    if (key !== slot) flush(s.date, s.start);
    if (key !== slot) {
      if (open) html += '</div></div>';
      tint = 1 - tint;
      const isNow = now && now.date === s.date && now.start === s.start, st = stateOf(s.date, s.start, s.end);
      if (isNow && !html.includes('id="nowline"')) html += nowLine(st === 'live', s);
      else if (!now && (state.now || (clock().date < DATES[0] && !isFiltered() && !state.f.day.size)) && !html.includes('nowline') && (!running() || s.date !== clock().date)) html += nowLine(false, s);
      html += `<div class="slot ${tint ? 'tint' : ''} ${st} ${state.detailed ? '' : 'compact'}" id="slot-${s.date}-${s.start.replace(':', '')}"><div class="time"><b>${s.start}</b><b class="end">${s.end}</b>${st === 'live' ? '<em>now</em>' : ''}</div><div class="sessions">`;
      slot = key; open = true;
    }
    html += state.detailed ? sessionCard(s, bySession.get(s.id)) : sessionLine(s, bySession.get(s.id));
  }
  if (open) html += '</div></div>';
  open = false;
  if (day) flush(sessions.at(-1).date);
  if (state.now && running() && !html.includes('nowline') && sessions.at(-1)?.date === clock().date) html += `<div class="nowline" id="nowline"><span>${clock().date === DATES.at(-1) ? 'The conference is over' : `Now ${clock().hm} in Split · today's sessions are over`}</span></div>`;
  html += '</div>' + otherDays();
  $('#view-schedule').innerHTML = html;
}
function breakRow(b) {
  return `<div class="slot brk ${stateOf(b.date, b.start, b.end)} ${state.detailed ? '' : 'compact'}"><div class="time"><b>${b.start}</b><b class="end">${b.end}</b></div><div class="sessions"><p class="brk-t">${esc(b.title)}</p></div></div>`;
}
function socialRow(e) {
  const st = stateOf(e.date, e.start, e.end);
  return `<div class="slot social ${st} ${state.detailed ? '' : 'compact'}"><div class="time"><b>${e.start}</b><b class="end">${e.end}</b></div><div class="sessions"><p class="soc"><b>${esc(e.title)}</b> <span>${esc(e.note)}</span> <a href="${esc(e.url)}" target="_blank" rel="noopener">Details</a></p></div></div>`;
}
// The red line of the schedule: where "now" falls, with the time in Split.
function nowLine(live, s) {
  const { date, hm } = clock();
  const line = t => `<div class="nowline" id="nowline"><span>${t}</span></div>`;
  if (date > DATES.at(-1) || (date === DATES.at(-1) && toMin(hm) >= toMin(dayEnd(date)) + GRACE)) return line('The conference is over');
  // Before the first session of the day shown (before the conference, or overnight): how long to wait.
  if (!s || s.date !== date || !running() || (!live && s.start > hm && !D.sessions.some(x => x.date === date && x.start <= hm))) {
    const first = s || D.sessions.find(x => x.date === DATES[0]);
    const mins = (Date.UTC(...first.date.split('-').map((v, i) => i === 1 ? v - 1 : +v)) - Date.UTC(...date.split('-').map((v, i) => i === 1 ? v - 1 : +v))) / 6e4 + toMin(first.start) - toMin(hm);
    return line(`Starts in ${wait(mins)}: ${DAY_LONG[first.day]}, ${first.start.replace(/^0/, '')} Split time`);
  }
  return line(`Now ${hm} in Split${live ? ' · running' : ' · next'}`);
}
// 50 min, 13 h 40 min, 2 days 21 h
function wait(m) {
  m = Math.max(0, Math.round(m));
  const d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60), mi = m % 60;
  if (d) return `${d} day${d > 1 ? 's' : ''}${h ? ` ${h} h` : ''}`;
  return h ? `${h} h${mi ? ` ${mi} min` : ''}` : `${mi} min`;
}
function sessionCard(s, shown) {
  const hidden = s.talks.length - shown.length;
  const meta = [`<span class="room">${esc(s.room)}</span>`];
  if (s.chairs.length) meta.push(`<span class="chair">${s.chairs.map(id => person(id)).join(', ')} (chair)</span>`);
  if (s.moderators?.length) meta.push(`moderator ${s.moderators.map(id => person(id)).join(', ')}`);
  if (s.organizers.length) meta.push(`organiser ${s.organizers.map(id => person(id)).join(', ')}`);
  const sel = state.card?.type === 'talk' ? state.card.id : null;
  return `<article class="session ${stateOf(s.date, s.start, s.end)}" style="--c:${KIND_COLOR[s.kind]}">
    <header>${kindBadge(s.kind)}<button type="button" class="stitle" data-session="${s.id}" title="Open this session">${esc(s.title)}</button></header>
    <p class="meta">${meta.join(' · ')}</p>
    <ol class="talks">${shown.map(it => `<li class="talk ${talkState(it)} ${sel === it.id ? 'sel' : ''} ${marks.get(it.id) === 'heart' ? 'hearted' : ''}" data-talk="${esc(it.id)}" tabindex="0">
      ${heart(it.id)}<div><p class="ttitle">${esc(it.title) || '<i>Panellist</i>'}</p>
      <p class="tby">${estTag(it)}${person(it.speaker)}${it.institution ? ` <small>${esc(it.institution)}</small>` : ''}</p>
      ${it.topics.length ? `<p class="tags">${it.topics.map(tag).join('')}</p>` : ''}</div></li>`).join('')}</ol>
    ${hidden ? `<p class="hidden-talks">${hidden} more talk${hidden > 1 ? 's' : ''} in this session hidden by the filters</p>` : ''}
  </article>`;
}
// The compact card: the session in two lines, then one line per talk (speaker, then title).
// Everything else is one click away, in the card on the right.
function sessionLine(s, shown) {
  const hidden = s.talks.length - shown.length;
  const sel = state.card?.type === 'talk' ? state.card.id : null;
  const who = s.chairs.length ? ` · <span class="chair">${s.chairs.map(id => person(id)).join(', ')} (chair)</span>` : '';
  return `<article class="session compact ${stateOf(s.date, s.start, s.end)}" style="--c:${KIND_COLOR[s.kind]}">
    <header><button type="button" class="stitle" data-session="${s.id}" title="${esc(s.kind)} · open this session">${esc(s.title)}</button></header>
    <p class="meta"><span class="room">${esc(s.room)}</span>${who}${s.talks.length > 6 ? ` · ${s.talks.length} talks` : ''}</p>
    <ol class="talks">${shown.map(it => `<li class="talk mini ${talkState(it)} ${sel === it.id ? 'sel' : ''} ${marks.get(it.id) === 'heart' ? 'hearted' : ''}" data-talk="${esc(it.id)}" tabindex="0" title="${esc(ppl.get(it.speaker).name)}${it.institution ? ` (${esc(it.institution)})` : ''}: ${esc(it.title)}${sess.get(it.session).kind !== 'Poster' && stateOf(sess.get(it.session).date, sess.get(it.session).start, sess.get(it.session).end) === 'live' ? `\n${NOW_TIP}` : ''}">
      ${heart(it.id)}${person(it.speaker)}<span class="tt">${esc(it.title) || 'panellist'}</span>${estTag(it)}</li>`).join('')}</ol>
    ${hidden ? `<p class="hidden-talks">+${hidden} hidden by the filters</p>` : ''}
  </article>`;
}

// --- calendar: the whole conference on one screen ----------------------------------
// One column per day, time running down at the same scale in every column. A block per time
// slot; a parallel slot lists its sessions one line each. Filters do not move anything: a
// session with no talk passing them fades, so the shape of the week stays put.
const toMin = hm => +hm.slice(0, 2) * 60 + +hm.slice(3);
function renderCalendar(list) {
  const view = $('#view-calendar');
  const days = state.f.day.size ? [...state.f.day] : universe.get('day').vals;
  const dateOf = Object.fromEntries(D.sessions.map(s => [s.day, s.date]));
  const all = [...D.sessions, ...D.breaks.map(b => ({ ...b, brk: true })), ...(D.social || []).map(e => ({ ...e, soc: true }))];
  // an event past the last session (the banquet, to 23:30) shows its first half hour and says the rest
  const last = Math.max(...all.filter(x => !x.soc).map(x => toMin(x.end)));
  const endOf = x => x.soc ? Math.min(toMin(x.end), Math.max(last, toMin(x.start) + 30)) : toMin(x.end);
  const t0 = Math.min(...all.map(x => toMin(x.start))), t1 = Math.max(...all.map(endOf));
  // A 90-minute slot must hold ten lines; otherwise fill the height there is.
  const room = view.clientHeight - 44;
  const px = Math.max(1.75, room / (t1 - t0));
  const y = hm => ((toMin(hm) - t0) * px).toFixed(1);
  const hit = new Map();
  for (const it of list) hit.set(it.session, (hit.get(it.session) || 0) + 1);
  const filtered = isFiltered();
  const hearted = new Set(items.filter(it => marks.get(it.id) === 'heart').map(it => it.session));
  const hours = [];
  for (let m = Math.ceil(t0 / 60) * 60; m <= t1; m += 60) hours.push(m);
  const hourLines = hours.map(m => `<div class="hr" style="top:${((m - t0) * px).toFixed(1)}px"></div>`).join('');
  const col = day => {
    const date = dateOf[day];
    const blocks = new Map();
    for (const x of all.filter(x => x.date === date)) {
      const k = `${x.start}-${x.end}`;
      if (!blocks.has(k)) blocks.set(k, []);
      blocks.get(k).push(x);
    }
    // while parallel sessions run, the whole block is "now": no time line through them
    const parNow = [...blocks.values()].some(xs => xs.length > 1 && !xs[0].brk && !xs[0].soc && stateOf(date, xs[0].start, xs[0].end) === 'live');
    return `<div class="cal-day"><h3>${DAY_LONG[day]}</h3><div class="cal-body" style="height:${((t1 - t0) * px).toFixed(0)}px">${hourLines}${[...blocks.values()].map(xs => {
      const top = y(xs[0].start), h = (endOf(xs[0]) - toMin(xs[0].start)) * px;
      const st = stateOf(date, xs[0].start, xs[0].end);
      if (xs[0].soc) return `<a class="cal-soc ${st}" href="${esc(xs[0].url)}" target="_blank" rel="noopener" style="top:${top}px;height:${h.toFixed(1)}px" title="${esc(xs[0].note)}"><b>${esc(xs[0].title)}</b> <span>${xs[0].start}–${xs[0].end}</span></a>`;
      if (xs[0].brk) return `<div class="cal-brk ${st}" style="top:${top}px;height:${h.toFixed(1)}px"><span>${xs[0].title}</span></div>`;
      xs.sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || a.room.localeCompare(b.room));
      const line = s => {
        const n = hit.get(s.id) || 0, single = xs.length === 1;
        // A lone session (a plenary, a lecture) says who and what; a panel, who.
        const ts = s.talks.map(id => byId.get(id));
        const speakers = !single ? '' : ts.length <= 2 && ts.every(t => t.title)
          ? ts.map(t => `<small><b>${esc(ppl.get(t.speaker).name)}</b>: ${esc(t.title)}</small>`).join('')
          : ts.length <= 6 ? `<small>${ts.map(t => esc(ppl.get(t.speaker).name)).join(', ')}</small>` : `<small>${ts.length} ${s.kind === 'Poster' ? 'posters' : 'talks'}</small>`;
        const roomShort = s.room.replace('Grand Dalmatia ', 'GD ');
        return `<button type="button" class="cal-s ${n ? '' : 'off'} ${single ? 'single' : ''}" data-session="${s.id}" style="--c:${KIND_COLOR[s.kind]}" title="${esc(s.title)} · ${esc(s.room)} · ${s.talks.length} talks${filtered ? ` · ${n} match the filters` : ''}">
          <span class="t">${hearted.has(s.id) ? '<span class="heart">♥</span> ' : ''}${esc(s.title)}</span><span class="r">${esc(roomShort)}${filtered && n ? ` · <b>${n}</b>` : ''}</span>${speakers}</button>`;
      };
      return `<div class="cal-blk ${st} ${xs.length > 1 ? 'par' : ''}" style="top:${top}px;height:${h.toFixed(1)}px"><p class="cal-time">${st === 'live' && xs.length > 1 ? '<em class="cal-nowtag">now</em> ' : ''}${xs[0].start}–${xs[0].end}${xs.length > 1 ? ` · ${xs.length} parallel sessions` : ''}</p>${xs.map(line).join('')}</div>`;
    }).join('')}${parNow ? '' : calNow(date)}</div></div>`;
  };
  const calNow = date => {
    const { date: d, hm } = clock(), m = toMin(hm);
    if (!running() || date !== d || m < t0 || m > t1) return '';
    return `<div class="cal-now" id="nowline" style="top:${((m - t0) * px).toFixed(1)}px"><span>${hm}</span></div>`;
  };
  const axis = `<div class="cal-axis"><h3>&nbsp;</h3><div class="cal-body" style="height:${((t1 - t0) * px).toFixed(0)}px">${hours.map(m => `<span style="top:${((m - t0) * px).toFixed(1)}px">${String(m / 60).padStart(2, '0')}:00</span>`).join('')}</div></div>`;
  view.innerHTML = `<div class="cal" style="--days:${days.length}">${axis}${days.map(col).join('')}</div>`;
}
addEventListener('resize', () => { if (state.view === 'calendar') render(); });

// --- the clock: Split time, whatever the visitor's own zone ----------------------------
// ?at=2026-12-16T10:47 shows the page as it will look at that moment in Split (to plan, and to test).
const TZ = 'Europe/Zagreb';
function clock() {
  if (state.at) return { date: state.at.slice(0, 10), hm: state.at.slice(11, 16) };
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date()).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hm: `${p.hour}:${p.minute}` };
}
const DATES = [...new Set(D.sessions.map(s => s.date))].sort();
const DAY_OF = Object.fromEntries(D.sessions.map(s => [s.date, s.day]));
const GRACE = 30;   // minutes after a day's last event before Now/next moves to the next day
const dayEnd = date => D.sessions.filter(s => s.date === date).reduce((m, s) => s.end > m ? s.end : m, '00:00');
// The day Now/next shows: before the conference its first day, during it today (or tomorrow
// once today's last session is over), after it the last day.
function nowDay() {
  const { date, hm } = clock();
  let d = DATES.find(x => x > date || (x === date && toMin(hm) < toMin(dayEnd(x)) + GRACE)) || DATES.at(-1);
  return DAY_OF[d];
}
// Where a session or talk stands now: 'past', 'live' or ''. Only while the conference is on:
// before it nothing is over, and after it the programme reads as an archive, not as a grey wall.
const running = () => { const { date } = clock(); return date >= DATES[0] && date <= DATES.at(-1); };
function stateOf(date, start, end) {
  if (!running()) return '';
  const { date: d, hm } = clock();
  if (date < d || (date === d && end <= hm)) return 'past';
  if (date === d && start <= hm && hm < end) return 'live';
  return '';
}
// The PDF gives a session's time, not its talks'. The organisers: the last 10 minutes are for
// questions, and the talks share the rest equally, in their printed order (4 talks: 20 minutes
// each). An estimate, and the card says so. The last talk stays on through the questions.
const QA_MIN = 10;
// [from, to] in minutes, or null where the session is not split (one talk, a poster, a panel).
function estOf(it) {
  const s = sess.get(it.session);
  if (s.kind === 'Poster' || s.kind === 'Panel' || s.talks.length < 2) return null;   // a panel talks together
  const a = toMin(s.start), n = s.talks.length, len = (toMin(s.end) - a - QA_MIN) / n, i = s.talks.indexOf(it.id);
  return [a + i * len, i === n - 1 ? toMin(s.end) : a + (i + 1) * len];
}
const hhmm = m => { m = Math.round(m); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
const estTag = it => { const e = estOf(it); return e ? `<span class="est" title="Estimated start: the programme gives only the session's time">est. ${hhmm(e[0])}</span>` : ''; };
function talkState(it) {
  const s = sess.get(it.session), st = stateOf(s.date, s.start, s.end), e = estOf(it);
  if (st !== 'live' || !e) return st;
  const now = toMin(clock().hm), last = e[1] === toMin(s.end);
  return now >= e[1] && !last ? 'past' : now >= e[0] ? 'live' : '';
}
const NOW_TIP = 'Talk times are estimated: the programme gives only the time of the session, so its talks are taken to share it equally, leaving the last 10 minutes for questions';
// The slot running now (or the next one today), for the schedule's red line.
function nowSlot() {
  if (!running()) return null;
  const { date, hm } = clock();
  const today = D.sessions.filter(s => s.date === date);
  return today.find(s => s.start <= hm && hm < s.end) || today.find(s => s.start > hm) || null;
}

// --- table ----------------------------------------------------------------------
const COLS = [['when', 'When'], ['room', 'Room'], ['speaker', 'Speaker'], ['institution', 'Institution'], ['title', 'Title'], ['session', 'Session'], ['topics', 'Topics']];
const sortKey = (it, k) => k === 'when' ? order(it) : k === 'speaker' ? surKey(it.speaker) : k === 'session' ? fold(sess.get(it.session).title) : k === 'topics' ? (it.topics[0] ? topic.get(it.topics[0]).label : '~') : fold(it[k] || '~');
function renderTable(list) {
  const rows = [...list].sort((a, b) => { const x = sortKey(a, state.sort), y = sortKey(b, state.sort); return (x < y ? -1 : x > y ? 1 : 0) * (state.asc ? 1 : -1); });
  const sel = state.card?.type === 'talk' ? state.card.id : null;
  $('#view-table').innerHTML = `<table><thead><tr>${COLS.map(([k, l]) => `<th><button type="button" data-sort="${k}">${l}${state.sort === k ? (state.asc ? ' ▲' : ' ▼') : ''}</button></th>`).join('')}<th class="mk"></th></tr></thead><tbody>${rows.map(it => `<tr data-talk="${esc(it.id)}" tabindex="0" class="${sel === it.id ? 'sel' : ''} ${marks.get(it.id) === 'heart' ? 'hearted' : ''}">
    <td class="nowrap">${it.day} · ${it.start}</td><td class="nowrap">${esc(it.room)}</td><td class="nowrap">${person(it.speaker)}</td><td>${esc(it.institution)}</td><td>${esc(it.title)}</td>
    <td class="muted">${esc(sess.get(it.session).title)}</td><td>${it.topics.map(tag).join('')}</td><td class="mk">${heart(it.id)}</td></tr>`).join('')}</tbody></table>`;
}

// --- people ---------------------------------------------------------------------
function renderPeople(list) {
  const role = new Map();
  const add = (id, k, it) => { if (!role.has(id)) role.set(id, { talks: [], chair: new Set(), org: new Set() }); const r = role.get(id); if (k === 'talks') r.talks.push(it); else r[k].add(it.session); };
  for (const it of list) {
    add(it.speaker, 'talks', it);
    const s = sess.get(it.session);
    for (const c of s.chairs) add(c, 'chair', it);
    for (const o of s.organizers) add(o, 'org', it);
  }
  let ids = [...role.keys()];
  if (state.q) { const words = fold(state.q).split(/\s+/).filter(Boolean); const only = ids.filter(id => words.every(w => fold(`${ppl.get(id).name} ${ppl.get(id).institution || ''}`).includes(w))); if (only.length) ids = only; }
  // Sorting: by surname either way, by institution, or by how much a person does here.
  const inv = id => { const r = role.get(id); return r.talks.length + r.chair.size + r.org.size; };
  const bySur = (a, b) => surKey(a).localeCompare(surKey(b));
  const inst = id => ppl.get(id).institution || '~';
  const sorts = { az: bySur, za: (a, b) => bySur(b, a), inst: (a, b) => fold(inst(a)).localeCompare(fold(inst(b))) || bySur(a, b), most: (a, b) => inv(b) - inv(a) || bySur(a, b) };
  ids.sort(sorts[state.psort] || bySur);
  // The soft bands group what the sort groups: the letter of the surname, the institution, the count.
  const group = id => state.psort === 'inst' ? inst(id) : state.psort === 'most' ? inv(id) : surname(ppl.get(id).name)[0]?.toUpperCase();
  const said = { az: 'by surname, A to Z', za: 'by surname, Z to A', inst: 'by institution', most: 'most involved first (talks, sessions chaired and sessions organised, added up)' }[state.psort];
  const seg = [['az', 'A–Z'], ['za', 'Z–A'], ['inst', 'Institution'], ['most', 'Most involved']].map(([k, l]) => `<button type="button" data-psort="${k}" aria-pressed="${state.psort === k}">${l}</button>`).join('');
  let band = null, tint = 0;
  $('#view-people').innerHTML = `<div class="people-bar"><span class="seg" role="group" aria-label="Sort people">${seg}</span><p class="aside">${ids.length} people in what is shown, ${said}. Click a name to see only what involves that person.</p></div><div class="people">${ids.map(id => {
    const p = ppl.get(id), r = role.get(id), g = group(id);
    if (g !== band) { band = g; tint = 1 - tint; }
    const bits = [];
    if (r.talks.length) bits.push(`${r.talks.length} talk${r.talks.length > 1 ? 's' : ''}`);
    if (r.chair.size) bits.push(`chairs ${r.chair.size}`);
    if (r.org.size) bits.push(`organises ${r.org.size}`);
    return `<div class="pp ${tint ? 'tint' : ''}" title="${esc(r.talks.map(it => it.title).join('\n'))}">${person(id)}${p.institution ? ` <small>· ${esc(p.institution)}</small>` : ''}${bits.length ? ` <span class="roles">· ${bits.join(' · ')}</span>` : ''}</div>`;
  }).join('')}</div>`;
}
// The surname, guessed from the name as printed: the last word, with the particles that belong
// to it (van der, de la, von, di...), and without a nickname in brackets. Double Spanish surnames
// cannot be told from a middle name, so "Martínez Miranda" sorts under M of Miranda.
const PARTICLES = new Set(['van', 'von', 'der', 'den', 'de', 'del', 'della', 'delle', 'da', 'das', 'dos', 'di', 'du', 'la', 'le', 'ten', 'ter', 'bin', 'al', 'el', 'st.', 'mac']);
function surname(name) {
  const w = name.replace(/\([^)]*\)/g, ' ').trim().split(/\s+/);
  let i = w.length - 1;
  while (i > 1 && PARTICLES.has(w[i - 1].toLowerCase())) i--;
  return w.slice(i).join(' ');
}
const surKey = id => { const n = ppl.get(id).name, sn = surname(n); return fold(sn.split(' ').filter((x, k, all) => k === all.length - 1 || !PARTICLES.has(x.toLowerCase())).join(' ') + ' ' + n); };

// --- numbers --------------------------------------------------------------------
// Stats. Each section counts with every filter applied except its own, like the chips: picking
// Spain keeps every country in view (Spain marked), and the other sections recount for Spain.
const STAT_SECTIONS = [['topics', 'Topic', 0], ['mscClass', 'MSC2020 class', 0], ['country', 'Country of the speaker’s institution', 0], ['institution', 'Institution of the speaker', 25], ['kind', 'Session type', 0], ['day', 'Day', 0], ['room', 'Room', 0]];
const baseCache = new Map();
const baseCounts = f => {
  if (!baseCache.has(f.field)) { const m = new Map(); for (const it of items) for (const v of valuesOf(it, f)) m.set(v, (m.get(v) || 0) + 1); baseCache.set(f.field, m); }
  return baseCache.get(f.field);
};
// Topic families by country: the talks of each of the busiest countries, spread over the families
// of their topics (a talk counts once per family it touches). A cell picks both filters.
function crossTable(list) {
  const fams = D.families, byC = new Map();
  for (const it of list) {
    if (!it.country) continue;
    if (!byC.has(it.country)) byC.set(it.country, { n: 0, f: new Map() });
    const r = byC.get(it.country); r.n++;
    for (const fid of new Set(it.topics.map(t => topic.get(t).family))) r.f.set(fid, (r.f.get(fid) || 0) + 1);
  }
  const rows = [...byC].sort((a, b) => b[1].n - a[1].n).slice(0, 15);
  if (!rows.length) return '<p class="aside">Nothing here.</p>';
  return `<div class="xwrap"><table class="xt"><thead><tr><th></th>${fams.map(f => `<th title="${esc(f.label)}"><span style="color:${FAMILY_COLOR[f.id]}">${esc(f.label)}</span></th>`).join('')}<th>talks</th></tr></thead><tbody>${rows.map(([c, r]) => `<tr><th>${esc(c)}</th>${fams.map(f => {
    const n = r.f.get(f.id) || 0, a = n / r.n;
    return `<td>${n ? `<button type="button" data-cross="${esc(c)}|${f.id}" style="background:color-mix(in srgb, ${FAMILY_COLOR[f.id]} ${Math.round(12 + 70 * a)}%, white)" title="${esc(c)} · ${esc(f.label)}: ${n} of ${r.n} talks (${Math.round(100 * a)}%)">${n}</button>` : ''}</td>`;
  }).join('')}<td class="n">${r.n}</td></tr>`).join('')}</tbody></table></div>`;
}
// Topic and MSC2020 class share one section; a switch picks which, remembered on this device.
let statTopic = localStorage.getItem('icsds2026.statTopic') === 'mscClass' ? 'mscClass' : 'topics';
let statSort = localStorage.getItem('icsds2026.statSort') === 'name' ? 'name' : 'time';
document.addEventListener('click', e => {
  const b = e.target.closest('[data-stat-topic], [data-stat-sort]');
  if (!b) return;
  e.preventDefault(); e.stopPropagation();
  if (b.dataset.statTopic) { statTopic = b.dataset.statTopic; try { localStorage.setItem('icsds2026.statTopic', statTopic); } catch {} }
  else { statSort = b.dataset.statSort; try { localStorage.setItem('icsds2026.statSort', statSort); } catch {} }
  render();
}, true);
const statFolded = new Set(JSON.parse(localStorage.getItem('icsds2026.folded') || '[]'));
function renderNumbers(list) {
  const ss = new Set(list.map(it => sess.get(it.session)));
  const speakers = new Set(list.map(it => it.speaker)), chairs = new Set(), orgs = new Set();
  for (const s of ss) { s.chairs.forEach(x => chairs.add(x)); s.organizers.forEach(x => orgs.add(x)); }
  const insts = new Set(list.map(it => it.institution).filter(Boolean)), countries = new Set(list.map(it => it.country).filter(Boolean));
  const tiles = [[list.length, 'talks'], [ss.size, 'sessions'], [speakers.size, 'speakers'], [chairs.size, 'chairs'], [orgs.size, 'organisers'], [insts.size, 'institutions'], [countries.size, 'countries']];
  const SECS = STAT_SECTIONS.filter(([f]) => f !== 'mscClass');
  const section = ([key, label, cut]) => {
    const field = key === 'topics' ? statTopic : key;
    const f = FACET[field], c = counts(items, state, f), picked = state.f[field];
    let vals = universe.get(field).vals.filter(v => c.get(v) || picked.has(v));
    if (['institution', 'topics', 'mscClass', 'room', 'country'].includes(field)) vals.sort((a, b) => (c.get(b) || 0) - (c.get(a) || 0));
    if (['institution', 'country'].includes(field)) vals = vals.filter(v => v);
    const more = cut && vals.length > cut ? vals.length - cut : 0;
    if (cut) vals = vals.filter((v, k) => k < cut || picked.has(v));
    // Shares: of the talks this section sees (every filter but its own), against the whole programme.
    const denom = Math.max(1, items.filter(it => passes(it, state, field)).length), narrowed = denom < items.length;
    const all = baseCounts(f), share = v => (c.get(v) || 0) / denom, whole = v => (all.get(v) || 0) / items.length;
    const max = Math.max(...vals.map(v => Math.max(share(v), narrowed ? whole(v) : 0)), 1e-9);
    const pickedAll = key === 'topics' ? ['topics', 'mscClass'].flatMap(g => [...state.f[g]].map(v => nameOf(g, v))) : [...picked].map(v => nameOf(field, v));
    const sw = key === 'topics' ? `<span class="seg tsw" role="group" aria-label="Classify by">${[['topics', 'Topics'], ['mscClass', 'MSC2020 class']].map(([g, l]) => `<button type="button" data-stat-topic="${g}" aria-pressed="${statTopic === g}">${l}</button>`).join('')}</span>` : '';
    return `<details class="num" id="st-${key}" ${statFolded.has(key) ? '' : 'open'}><summary><h3>${label}</h3>${sw}${pickedAll.length ? `<small>${pickedAll.map(esc).join(', ')}</small>` : ''}</summary>${vals.map(v => {
      const color = field === 'topics' && v ? topic.get(v).color : field === 'kind' ? KIND_COLOR[v] : '#1f6f8b';
      const pc = Math.round(100 * share(v)), pw = Math.round(100 * whole(v));
      return `<button type="button" class="bar" data-stat="${field}|${esc(v)}" aria-pressed="${picked.has(v)}" title="${esc(nameOf(field, v))}: ${c.get(v) || 0} talks, ${pc}% of these${narrowed ? `; ${pw}% of the whole programme` : ''}"><span>${esc(nameOf(field, v))}</span><i><b style="width:${(100 * share(v) / max).toFixed(1)}%;background:${color}"></b>${narrowed ? `<em style="left:${(100 * whole(v) / max).toFixed(1)}%"></em>` : ''}</i><small>${c.get(v) || 0}<span>${pc}%</span></small></button>`;
    }).join('') || '<p class="aside">Nothing here.</p>'}${more ? `<p class="aside">and ${more} more</p>` : ''}</details>`;
  };
  const filtered = isFiltered();
  $('#view-numbers').innerHTML = `<p class="stat-head"><span class="exp">Experimental</span> Bars count talks; click one to see its speakers and talks, and to filter by it. Once filtered, a thin mark shows the share in the whole programme.</p>
    <nav class="jump">${SECS.map(([f, l]) => `<a href="#st-${f}" data-jump="st-${f}">${l.replace(/ of the .*$/, '')}</a>`).join('')}<a href="#st-cross" data-jump="st-cross">Families × country</a></nav>
    <div class="tiles">${tiles.map(([n, l]) => `<span><b>${n}</b> ${l}</span>`).join('')}</div>
    <div class="nums">${SECS.map(section).join('')}<details class="num wide" id="st-cross" ${statFolded.has('cross') ? '' : 'open'}><summary><h3>Topic families by country</h3><small class="muted">darker: a larger share of that country's talks</small></summary>${crossTable(list)}</details></div>
    <p class="aside stat-foot">Topics are guessed from the words of each title (or of its session), so a talk can have two and the topic bars add up to more than the talks.</p>
    ${filtered ? `<div class="see"><span>${list.length} talk${list.length === 1 ? '' : 's'} in ${ss.size} session${ss.size === 1 ? '' : 's'}, see them in</span><button type="button" data-view="schedule">Schedule</button><button type="button" data-view="calendar">Calendar</button><button type="button" data-reset>Clear</button></div>` : ''}`;
}
// Folding a section is remembered on this device; jumping scrolls the Stats view, not the page.
document.addEventListener('toggle', e => {
  const d = e.target;
  if (!d.matches?.('#view-numbers details.num')) return;
  const f = d.id.slice(3);
  d.open ? statFolded.delete(f) : statFolded.add(f);
  try { localStorage.setItem('icsds2026.folded', JSON.stringify([...statFolded])); } catch {}
}, true);
document.addEventListener('click', e => {
  const a = e.target.closest('[data-jump]');
  if (!a) return;
  e.preventDefault();
  const el = document.getElementById(a.dataset.jump);
  if (el) { el.open = true; el.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
});

// What a Stats bar holds: every talk with that value in the whole programme (filters aside),
// its speakers, and where they come from. A button filters the page by it.
function statCard(id) {
  const [field, ...rest] = id.split('|'), v = rest.join('|'), f = FACET[field];
  if (!f) return '';
  const ts = items.filter(it => valuesOf(it, f).includes(v)).sort((a, b) => order(a).localeCompare(order(b)));
  const speakers = [...new Set(ts.map(it => it.speaker))].sort((a, b) => surKey(a).localeCompare(surKey(b)));
  const sessions = new Set(ts.map(it => it.session));
  const tally = key => { const m = new Map(); for (const it of ts) for (const x of [].concat(key(it))) if (x) m.set(x, (m.get(x) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1]); };
  const list = (title, rows, open, fmt) => rows.length ? `<details class="sc" ${open ? 'open' : ''}><summary>${title} <small>${rows.length}</small></summary><ul class="mini-list">${rows.map(fmt).join('')}</ul></details>` : '';
  const on = state.f[field].has(v);
  const label = { topics: 'Topic', mscClass: 'MSC2020 class', country: 'Country of the speaker\u2019s institution', institution: 'Institution', kind: 'Session type', day: 'Day', room: 'Room' }[field] || f.label;
  const talksBySpeaker = new Map(); ts.forEach(it => { if (!talksBySpeaker.has(it.speaker)) talksBySpeaker.set(it.speaker, []); talksBySpeaker.get(it.speaker).push(it); });
  return `<p class="kicker">${esc(label)} · whole programme</p>
    <h2>${esc(nameOf(field, v))}</h2>
    <p class="by">${ts.length} talk${ts.length === 1 ? '' : 's'} · ${speakers.length} speaker${speakers.length === 1 ? '' : 's'} · ${sessions.size} session${sessions.size === 1 ? '' : 's'}</p>
    <p class="walk"><button type="button" class="pinbtn" data-stat-filter="${field}|${esc(v)}" aria-pressed="${on}">${on ? 'Filtered by this ✕' : 'Filter the page by this'}</button>${on ? ' <button type="button" class="link" data-view="schedule">see them in the schedule</button>' : ''}</p>
    <p class="sortby">Sort <span class="seg" role="group" aria-label="Sort">${[['time', 'by time'], ['name', 'by surname']].map(([k, l]) => `<button type="button" data-stat-sort="${k}" aria-pressed="${statSort === k}">${l}</button>`).join('')}</span></p>
    ${statSort === 'time'
      ? list('Talks', ts, ts.length <= 60, it => `<li class="hl">${heart(it.id)}<span><small>${it.day} ${sess.get(it.session).start}</small> ${person(it.speaker)}<br><button type="button" class="link" data-open-talk="${esc(it.id)}">${esc(it.title) || 'panellist'}</button></span></li>`)
      : list('Speakers and their talks', speakers, speakers.length <= 40, sp => `<li>${person(sp)}${ppl.get(sp).institution && field !== 'institution' ? ` <small>· ${esc(ppl.get(sp).institution)}</small>` : ''}${talksBySpeaker.get(sp).map(it => `<span class="hl">${heart(it.id)}<span><button type="button" class="link" data-open-talk="${esc(it.id)}">${esc(it.title) || 'panellist'}</button> <small>${it.day} ${sess.get(it.session).start}</small></span></span>`).join('')}</li>`)}
    ${field !== 'institution' ? list('Institutions', tally(it => it.institution), false, ([k, n]) => `<li>${esc(k)} <small>${n}</small></li>`) : ''}
    ${!['country', 'institution'].includes(field) ? list('Countries', tally(it => it.country), false, ([k, n]) => `<li>${esc(k)} <small>${n}</small></li>`) : ''}
    ${field !== 'topics' ? list('Topics', tally(it => it.topics.map(t => topic.get(t).label)), false, ([k, n]) => `<li>${esc(k)} <small>${n}</small></li>`) : ''}`;
}

let lastCard = '';
// --- the detail card ------------------------------------------------------------
function renderCard() {
  const box = $('#detail'), body = $('#detail-body'), c = state.card;
  box.hidden = !c; $('#drag').hidden = !c;
  if (c) box.dataset.type = c.type;
  // a different card opens at its top
  const ck = c ? `${c.type}:${c.id}` : '';
  if (ck !== lastCard) { box.scrollTop = 0; lastCard = ck; }
  if (!c) return;
  if (c.type === 'about') body.innerHTML = aboutCard();
  else if (c.type === 'stat') body.innerHTML = statCard(c.id);
  else if (c.type === 'talk' && byId.has(c.id)) body.innerHTML = talkCard(byId.get(c.id));
  else if (c.type === 'person' && ppl.has(c.id)) body.innerHTML = personCard(ppl.get(c.id));
  else if (c.type === 'session' && sess.has(c.id)) body.innerHTML = sessionDetail(sess.get(c.id));
  else { state.card = null; box.hidden = true; $('#drag').hidden = true; }
}
function aboutCard() {
  return `<h2>About this page</h2>
    <p><b>This is not an official site</b> of ICSDS or the IMS. It is a personal interactive programme, made by Víctor Elvira from the organisers' PDF programme (dated ${esc(D.meta.pdf_dated)}, last read ${esc(D.meta.read_at)}, Split time)${D.meta.organisers_update ? `, with the corrections the organisers sent on ${esc(D.meta.organisers_update)}` : ''}.</p>
    <p><b>Later changes may be missing.</b> Check the <a href="${esc(D.meta.url)}" target="_blank" rel="noopener">official programme</a>, particularly if you are a presenter or a chair.</p>
    <p>Topics and MSC2020 classes are guessed automatically from the titles, with word patterns written by an LLM, without any fancy topic-modelling algorithm!</p>
    <h3>Your schedule</h3>
    <p>Tap <span class="heart">♥</span> on a talk to add it to your schedule. <b>♥ my schedule</b> then shows only those talks, warns when two of them overlap, and exports them to your calendar (.ics).</p>
    <h3>Now/next</h3>
    <p>All times are Split time (CET), whatever your phone's zone. <b>Now/next</b> opens today at the session running now, or at the next one; before the conference, at Tuesday. What is over fades. Inside a running session, which talk is on is an estimate: the programme gives only the session's time, so its talks are taken to share it equally, in their printed order, with the last 10 minutes left for questions, as the organisers announced (four talks: 20 minutes each).</p>
    <h3>Privacy</h3>
    <p>Your hearts are saved in this browser, on this device, and are never sent anywhere. There are no accounts. Hearts do not sync between your phone and your laptop, and clearing the browser's data deletes them.</p>
    <p class="walk"><button type="button" class="link" data-suggest>Suggestions and corrections</button> · <a href="https://victorelvira.github.io">victorelvira.github.io</a></p>
    <p class="prov">© 2026 Víctor Elvira. Design and code: all rights reserved. Programme data from ICSDS 2026 / IMS.<br>Version ${DATA_V} · ${BUILD_AT}</p>`;
}
function talkCard(it) {
  const s = sess.get(it.session), p = ppl.get(it.speaker);
  const e = estOf(it);
  return `<p class="kicker">${kindBadge(s.kind)}<span class="kc">${it.day} Dec</span><span class="kc">${s.start}–${s.end}</span><span class="kc">${esc(s.room)}</span>${e ? `<span class="kc est" title="Estimated: the programme gives only the session's time">this talk est. ${hhmm(e[0])}–${hhmm(e[1])}</span>` : ''}</p>
    <div class="cardhead">${heart(it.id)}<h2>${esc(it.title) || 'Panellist'}</h2></div>
    <p class="by">${person(it.speaker)}${it.affiliation ? `<br><small>${esc(it.affiliation)}</small>` : ''}</p>
    <section class="cs cs-info"><dl>
      <dt>Session</dt><dd><button type="button" class="link" data-session="${s.id}">${esc(s.title)}</button>${it.n ? ` <small>talk ${it.n} of ${s.talks.length}</small>` : ''}</dd>
      ${s.chairs.length ? `<dt>Chair</dt><dd>${s.chairs.map(id => person(id)).join(', ')}</dd>` : ''}${s.moderators?.length ? `<dt>Moderator</dt><dd>${s.moderators.map(id => person(id)).join(', ')}</dd>` : ''}
      ${s.organizers.length ? `<dt>Organiser</dt><dd>${s.organizers.map(id => person(id)).join(', ')}</dd>` : s.organizer_icsds ? '<dt>Organiser</dt><dd>ICSDS</dd>' : ''}
      ${it.topics.length ? `<dt>Topics</dt><dd class="tags">${it.topics.map(tag).join('')}</dd>
      <dt>MSC2020</dt><dd>${it.topics.map(id => topic.get(id)).map(t => `<span class="msc" title="${esc(mscName(t.msc))}">${t.msc}</span>`).filter((x, i, a) => a.indexOf(x) === i).join(' ')}</dd>` : ''}
    </dl>
    ${it.topics.length ? `<p class="prov">Topics found automatically in ${it.topics_from_session ? 'the <b>session</b> title (this talk’s own title matched none)' : 'the title'}. MSC2020 codes follow from the topics.</p>` : ''}</section>
    <section class="cs cs-same"><h3>In the same session</h3>
    <ol class="mini-list">${s.talks.map(id => byId.get(id)).map(o => `<li class="${o.id === it.id ? 'here' : ''}"><button type="button" class="link" data-open-talk="${esc(o.id)}">${esc(o.title) || ppl.get(o.speaker).name}</button> <small>${esc(ppl.get(o.speaker).name)}</small></li>`).join('')}</ol></section>
    <p class="walk"><button type="button" data-step="-1" title="Previous talk in the current list">←</button><button type="button" data-step="1" title="Next talk in the current list">→</button> <button type="button" class="link" data-suggest="${esc(it.id)} · ${esc(p.name)}: ${esc(it.title)}">Report an error in this talk</button></p>`;
}
function personCard(p) {
  const talks = items.filter(it => it.speaker === p.id);
  const chairs = D.sessions.filter(s => s.chairs.includes(p.id)), orgs = D.sessions.filter(s => s.organizers.includes(p.id));
  const sline = s => `<li><button type="button" class="link" data-session="${s.id}">${esc(s.title)}</button> <small>${s.day} · ${s.start} · ${esc(s.room)}</small></li>`;
  return `<p class="kicker">Person</p><h2>${esc(p.name)}</h2>${p.institution ? `<p class="by">${esc(p.institution)}</p>` : ''}
    <p><button type="button" class="pinbtn" data-person="${esc(p.id)}" aria-pressed="${state.pin === p.id}">${state.pin === p.id ? 'Showing only this person ✕' : 'Show only this person in every view'}</button></p>
    ${talks.length ? `<h3>Gives ${talks.length > 1 ? `${talks.length} talks` : 'a talk'}</h3><ol class="mini-list">${talks.map(it => `<li>${heart(it.id)} <button type="button" class="link" data-open-talk="${esc(it.id)}">${esc(it.title) || 'Panellist: ' + esc(sess.get(it.session).title)}</button> <small>${it.day} · ${it.start} · ${esc(it.room)}</small></li>`).join('')}</ol>` : ''}
    ${chairs.length ? `<h3>Chairs</h3><ul class="mini-list">${chairs.map(sline).join('')}</ul>` : ''}
    ${orgs.length ? `<h3>Organises</h3><ul class="mini-list">${orgs.map(sline).join('')}</ul>` : ''}`;
}
function sessionDetail(s) {
  return `<p class="kicker">${kindBadge(s.kind)} ${s.day} · ${s.start}–${s.end} · ${esc(s.room)}</p><h2>${esc(s.title)}</h2>
    <dl>${s.chairs.length ? `<dt>Chair</dt><dd>${s.chairs.map(id => person(id)).join(', ')}</dd>` : ''}${s.moderators?.length ? `<dt>Moderator</dt><dd>${s.moderators.map(id => person(id)).join(', ')}</dd>` : ''}
    ${s.organizers.length ? `<dt>Organiser</dt><dd>${s.organizers.map(id => person(id)).join(', ')}</dd>` : s.organizer_icsds ? '<dt>Organiser</dt><dd>ICSDS</dd>' : ''}
    <dt>Talks</dt><dd>${s.talks.length}</dd><dt>PDF</dt><dd>page ${s.page}</dd></dl>
    <ol class="mini-list">${s.talks.map(id => byId.get(id)).map(o => `<li>${heart(o.id)} <button type="button" class="link" data-open-talk="${esc(o.id)}">${esc(o.title) || 'Panellist'}</button> <small>${esc(ppl.get(o.speaker).name)}${o.institution ? ', ' + esc(o.institution) : ''}</small></li>`).join('')}</ol>`;
}

// --- .ics of the hearted talks: local times as printed, no time zone invented --------
function downloadIcs(copy = false) {
  const hearts = items.filter(it => marks.get(it.id) === 'heart');
  const t = (date, hm) => `${date.replace(/-/g, '')}T${hm.replace(':', '')}00`;
  const e = s => String(s).replace(/[\\;,]/g, m => '\\' + m).replace(/\n/g, '\\n');
  const bySession = new Map();
  for (const it of hearts) { if (!bySession.has(it.session)) bySession.set(it.session, []); bySession.get(it.session).push(it); }
  const ev = [...bySession].map(([sid, ts]) => { const s = sess.get(sid); return ['BEGIN:VEVENT', `UID:${sid}@icsds2026-programme`, `DTSTART:${t(s.date, s.start)}`, `DTEND:${t(s.date, s.end)}`,
    `SUMMARY:${e(ts.length === 1 ? `${ppl.get(ts[0].speaker).name}: ${ts[0].title}` : s.title)}`, `LOCATION:${e(s.room)}`,
    `DESCRIPTION:${e(`${s.title}\n` + ts.map(it => `${it.n}. ${ppl.get(it.speaker).name}: ${it.title}`).join('\n'))}`, 'END:VEVENT'].join('\r\n'); });
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//icsds2026 programme//EN', ...ev, 'END:VCALENDAR'].join('\r\n');
  // Where downloads are refused (an embedded viewer), the calendar text goes to the clipboard instead:
  // paste it into a file named something.ics.
  if (copy) { navigator.clipboard.writeText(ics).then(() => { $('#ics-said').textContent = 'Copied: paste it into a file ending in .ics and open it.'; }, () => { $('#ics-said').textContent = 'The browser refused to copy.'; }); return; }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })), download: 'icsds2026-my-schedule.ics' });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// --- the address bar ------------------------------------------------------------
function writeUrl(push = false) {
  const p = new URLSearchParams();
  if (state.view !== 'schedule') p.set('view', state.view);
  if (state.detailed) p.set('full', '1');
  if (state.psort !== 'az') p.set('ps', state.psort);
  if (state.q) p.set('q', state.q);
  if (state.onlyHearts) p.set('mine', '1');
  if (state.at) p.set('at', state.at);
  writeFacets(state, p);
  if (state.now) { p.delete('d'); p.set('now', '1'); }
  if (state.card) p.set('c', `${state.card.type}:${state.card.id}`);
  const url = `${location.pathname}${p.toString() ? '?' + p.toString().replace(/%7C/g, '|').replace(/%3A/g, ':') : ''}`;
  // Some hosts (a sandboxed viewer) refuse a changed address: the page then works without it.
  try { if (url !== location.pathname + location.search) history[push ? 'pushState' : 'replaceState'](null, '', url); } catch {}
}
function readUrl() {
  const p = new URLSearchParams(location.search);
  state.view = VIEWS.includes(p.get('view')) ? p.get('view') : 'schedule';
  state.detailed = p.get('full') === '1';
  state.psort = ['az', 'za', 'inst', 'most'].includes(p.get('ps')) ? p.get('ps') : 'az';
  state.q = p.get('q') || '';
  state.onlyHearts = p.get('mine') === '1';
  readFacets(state, p);
  state.at = /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(p.get('at') || '') ? p.get('at') : null;
  state.now = p.get('now') === '1';
  if (state.pin && !ppl.has(state.pin)) state.pin = null;
  // a value the programme does not have (an old or mistyped link) is dropped, not drawn
  for (const f of FACETS) { const ok = new Set(universe.get(f.field).vals); for (const v of state.f[f.field]) if (!ok.has(v)) state.f[f.field].delete(v); }
  const [type, ...rest] = (p.get('c') || '').split(':');
  state.card = type && rest.length ? { type, id: rest.join(':') } : null;
  $('#q').value = state.q;
}
const go = (push = false) => render(push);

// --- events ---------------------------------------------------------------------
// People and Stats list the whole week, even while Now/next shows today; Schedule and Calendar go back
// to today. Only Now/next is undone: a day the reader picked stays picked.
let backToNow = false;
function dayForView() {
  if (['people', 'numbers'].includes(state.view) && state.now) { state.now = false; state.f.day.clear(); backToNow = true; }
  else if (['schedule', 'calendar'].includes(state.view) && backToNow) {
    if (!state.f.day.size) state.now = true;
    backToNow = false;
  }
}
// Usage counts: each kind of use once per visit, never what was typed or which talk.
const counted = new Set();
function track(what) {
  if (counted.has(what)) return;
  counted.add(what);
  try { window.goatcounter?.count?.({ path: `icsds2026/${what}`, title: what, event: true }); } catch {}
  try { window.gtag?.('event', what, { event_category: 'icsds2026' }); } catch {}
}
function usage(el) {
  const d = el.dataset;
  if (d.view) return `view-${d.view}`;
  if (d.heart) return marks.get(d.heart) === 'heart' ? '' : 'heart';
  if (d.topic || d.facet || d.statFilter || d.cross) return 'filter';
  if (d.person) return 'person';
  if (d.session) return 'session';
  if (d.talk || d.openTalk || d.step) return 'talk';
  if (d.stat) return 'stats-card';
  if (d.now !== undefined) return 'now';
  if (d.suggest !== undefined) return 'suggest';
  if (d.reset !== undefined || el.id === 'reset' || d.unset || d.unsetQ !== undefined || d.unsetPin !== undefined) return 'clear-filter';
  return { 'about-btn': 'about', 'filters-btn': 'filters-panel', 'only-hearts': 'my-schedule', ics: 'ics', 'ics-copy': 'ics' }[el.id] || '';
}
document.addEventListener('click', e => {
  const el = e.target.closest('button, [data-talk]');
  const what = el && usage(el);
  if (what) track(what);
}, true);
document.addEventListener('change', e => { if (e.target.dataset?.select) track('filter'); }, true);
$('#q').addEventListener('input', e => { if (e.target.value.trim().length >= 2) track('search'); });
let typing;
$('#q').addEventListener('input', e => { clearTimeout(typing); typing = setTimeout(() => { state.q = e.target.value.trim(); render(); }, 120); });
document.addEventListener('click', e => {
  const el = e.target.closest('button, [data-talk], a.brand');
  if (!el) return;
  if (el.matches('a.brand')) { e.preventDefault(); try { history.replaceState(null, '', location.pathname); } catch {} location.reload(); return; }
  if (el.dataset.view) { state.view = el.dataset.view; dayForView(); go(true); return; }
  if (el.dataset.heart) { e.stopPropagation(); toggleMark(el.dataset.heart); render(); return; }
  if (el.dataset.person) {
    e.stopPropagation();
    const id = el.dataset.person;
    if (el.classList.contains('pinbtn')) state.pin = state.pin === id ? null : id;
    else { state.pin = id; state.card = { type: 'person', id }; }
    go(true); return;
  }
  if (el.dataset.topic) { e.stopPropagation(); const s = state.f.topics, v = el.dataset.topic; s.has(v) ? s.delete(v) : s.add(v); render(); return; }
  if (el.dataset.dayAll !== undefined) { state.now = false; state.f.day.clear(); render(); return; }
  if (el.dataset.now !== undefined) { state.now = true; render(); toNow(); return; }
  if (el.dataset.stat) { state.card = { type: 'stat', id: el.dataset.stat }; go(true); return; }
  if (el.dataset.statFilter) {
    const [f, ...v] = el.dataset.statFilter.split('|'), val = v.join('|'), set = state.f[f];
    if (FACET[f].kind === 'select') { const had = set.has(val); set.clear(); if (!had) set.add(val); } else set.has(val) ? set.delete(val) : set.add(val);
    if (f === 'day') state.now = false;
    render(); return;
  }
  if (el.dataset.cross) {
    const [c, fam] = el.dataset.cross.split('|');
    state.f.country = new Set([c]);
    state.f.topics = new Set(D.topics.filter(t => t.family === fam).map(t => t.id));
    render(); return;
  }
  if (el.dataset.psort) { state.psort = el.dataset.psort; render(); return; }
  if (el.dataset.detailed) { state.detailed = el.dataset.detailed === '1'; render(); return; }
  if (el.dataset.facet) {
    if (el.dataset.facet === 'day') state.now = false;
    const s = state.f[el.dataset.facet], v = el.dataset.value, had = s.has(v);
    if (FACET[el.dataset.facet].kind === 'select') s.clear();      // a select holds one value: picking another replaces it
    had ? s.delete(v) : s.add(v);
    render(); return;
  }
  if (el.dataset.session) { e.stopPropagation(); state.card = { type: 'session', id: el.dataset.session }; go(true); return; }
  if (el.dataset.openTalk) { state.card = { type: 'talk', id: el.dataset.openTalk }; go(true); return; }
  if (el.dataset.sort) { state.asc = state.sort === el.dataset.sort ? !state.asc : true; state.sort = el.dataset.sort; render(); return; }
  if (el.dataset.step) { const list = visible(), i = list.findIndex(it => it.id === state.card?.id), n = list[(i + Number(el.dataset.step) + list.length) % list.length]; if (n) { state.card = { type: 'talk', id: n.id }; render(); scrollToTalk(n.id); } return; }
  if (el.dataset.reset !== undefined || el.id === 'reset') { Object.assign(state, blank(), { marks, view: state.view, card: null }); $('#q').value = ''; go(true); return; }
  if (el.dataset.unset) { const [f, ...v] = el.dataset.unset.split('|'); state.f[f].delete(v.join('|')); go(true); return; }
  if (el.dataset.unsetQ !== undefined) { state.q = ''; $('#q').value = ''; go(true); return; }
  if (el.dataset.unsetPin !== undefined) { state.pin = null; if (state.card?.type === 'person') state.card = null; go(true); return; }
  if (el.id === 'pin') { state.pin = null; if (state.card?.type === 'person') state.card = null; go(true); return; }
  if (el.id === 'about-btn') { state.card = state.card?.type === 'about' ? null : { type: 'about', id: '-' }; go(true); return; }
  if (el.id === 'filters-btn') { const open = !document.body.classList.contains('filters-open'); document.body.classList.toggle('filters-open', open); el.setAttribute('aria-expanded', String(open)); if (open) $('#topics-box').open = true; return; }
  if (el.id === 'only-hearts') { state.onlyHearts = !state.onlyHearts; render(); return; }
  if (el.id === 'ics') { downloadIcs(); return; }
  if (el.id === 'ics-copy') { downloadIcs(true); return; }
  if (el.id === 'detail-close') { state.card = null; go(true); return; }
  if (el.dataset.talk && !e.target.closest('button')) { state.card = { type: 'talk', id: el.dataset.talk }; go(true); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && state.card) { state.card = null; go(true); }
  if (e.key === 'Enter' && e.target.dataset?.talk) { state.card = { type: 'talk', id: e.target.dataset.talk }; go(true); }
});
document.addEventListener('change', e => {
  const f = e.target.dataset.select;
  if (f === 'day') {
    state.now = e.target.value === '@now';
    state.f.day = new Set(e.target.value && !state.now ? [e.target.value] : []);
    render(); if (state.now) toNow(); return;
  }
  if (f) { state.f[f] = new Set(e.target.value ? [e.target.value] : []); render(); }
});
window.addEventListener('popstate', () => { readUrl(); render(); });
// Bring the red line into view, a little below the top so the slot before it shows too.
function toNow() {
  const line = document.querySelector('.view:not([hidden]) #nowline'), view = document.querySelector('.view:not([hidden])');
  if (!line || !view) return;
  view.scrollTop += line.getBoundingClientRect().top - view.getBoundingClientRect().top - (state.view === 'calendar' ? 160 : 110);
}
function scrollToTalk(id) { document.querySelector(`.view:not([hidden]) [data-talk="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'nearest' }); }

// The card's edge can be dragged on a desktop, and the width is remembered.
{
  const KEY = 'icsds2026.panel', drag = $('#drag'), box = $('#detail');
  const w = Number(localStorage.getItem(KEY));
  if (w) box.style.flexBasis = `${w}px`;
  drag.addEventListener('pointerdown', e => {
    drag.setPointerCapture(e.pointerId);
    const move = ev => { const px = Math.min(Math.max(window.innerWidth - ev.clientX, 280), window.innerWidth * 0.7); box.style.flexBasis = `${px}px`; };
    const up = () => { drag.removeEventListener('pointermove', move); localStorage.setItem(KEY, parseInt(box.style.flexBasis)); };
    drag.addEventListener('pointermove', move);
    drag.addEventListener('pointerup', up, { once: true });
  });
}

readUrl();
// The topics start folded: the summary line names the ones picked, and a click opens them.
$('#topics-box').open = false;
render();
// During the conference, open on the slot running now.
// During the conference, a visit with nothing chosen opens on Now/next; and the clock moves.
if (running() && !location.search) { state.now = true; render(); }
if (state.view === 'people' && state.now) { dayForView(); render(); }
if (state.now || (running() && !isFiltered())) toNow();
setInterval(() => { if (running() && ['schedule', 'calendar'].includes(state.view)) render(); }, 60_000);
if (state.card?.type === 'talk') scrollToTalk(state.card.id);
