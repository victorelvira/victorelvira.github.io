// The three drawings of this project: age at the prize, laureates who taught laureates, and their fathers.
// They draw the list app.js hands them, already filtered. They never decide what passes a filter.
import { t } from './i18n.js?v=0.5.0';
import { track } from './counts.js?v=0.5.0';

const FIRST = 1901, WINDOW = 5, ENOUGH = 5;    // the average of a year: five years each side, from five people up
const LAST = () => Math.max(...ctx.items.map(it => it.year || 0));
const SCIENCES = new Set(['Physics', 'Chemistry', 'Medicine', 'Economics']);
export let ctx = null;
let families = null, shown = 12, bubble = null, touched = null;
const drawn = new Map();                       // section -> [draw, width]: a section that changes width is drawn again

export const say = (text, values) => t(text).replace(/\{(\w+)\}/g, (_, key) => values[key]);
const dot = it => `style="fill:${ctx.color(it)}"`;
const teachers = it => (it.advisor || []).filter(id => ctx.byId.has(id));
let students = new Map();

export function initPlots(given) {
  ctx = given;
  for (const it of ctx.items) for (const id of teachers(it)) students.set(id, [...(students.get(id) || []), it.id]);
  bubble = Object.assign(document.createElement('div'), { id: 'bubble', hidden: true });
  document.body.append(bubble);
  for (const id of ['view-age', 'view-teachers', 'view-fathers', 'view-years', 'view-journeys', 'view-places']) {
    const box = document.getElementById(id);
    new ResizeObserver(() => { const now = drawn.get(box); if (now && !box.hidden && box.clientWidth && Math.abs(box.clientWidth - now[1]) > 2) paint(box, now[0]); }).observe(box);
    // A mouse: hovering says who it is, a click opens the card. A finger: the first tap says who it is,
    // the second one, or the button in the bubble, opens the card.
    box.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') point(who(e), e); });
    box.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') point(null); });
    box.addEventListener('click', e => {
      if (e.target.closest('.more-families')) { shown += 24; return paint(box, drawn.get(box)[0]); }
      const other = e.target.closest('[data-measure]');
      if (other) { measure = other.dataset.measure; paint(box, drawn.get(box)[0]); return box.querySelector(`[data-measure=${measure}]`).focus(); }
      const id = who(e);
      if (!id) return point(null);
      if (e.pointerType === 'mouse' || !e.pointerType || touched === id) { point(null); open(id); } else { touched = id; point(id, e, true); }
    });
    box.addEventListener('focusin', e => { const row = e.target.closest('[data-row]'); if (row?.matches(':focus-visible')) { const at = row.getBoundingClientRect(); point(row.dataset.row, { clientX: at.left + 60, clientY: at.bottom }); } });
    box.addEventListener('keydown', e => { const row = e.target.closest('[data-row]'); if (row && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); point(null); open(row.dataset.row); } });
    box.addEventListener('scroll', () => point(null), { passive: true });
  }
  bubble.addEventListener('click', () => { const id = bubble.dataset.who; point(null); open(id); });
}
const open = id => { track('card'); ctx.pick(id); };

export function paint(box, draw) {
  const top = box.scrollTop;
  drawn.set(box, [draw, box.clientWidth]);
  box.innerHTML = draw(Math.max(300, box.clientWidth - 24));
  box.scrollTop = top;
  mark(ctx.selected());
}

// The card that is open is ringed in both drawings, and in the second one its whole line stays lit.
let went = null;                               // who the page last scrolled to, so filtering never moves it
export function mark(id) {
  const box = document.getElementById('view-teachers');
  if (id && !box.hidden && drawn.has(box) && familyAt(id) >= shown) return paint(box, drawn.get(box)[0]);
  for (const el of document.querySelectorAll('.plots .sel')) el.classList.remove('sel');
  if (id) for (const el of document.querySelectorAll(`.plots [data-who="${CSS.escape(id)}"]`)) el.classList.add('sel');
  light(id);
  if (id && id !== went && !box.hidden) {
    const row = box.querySelector(`[data-row="${CSS.escape(id)}"]`);
    if (row) { went = id; row.scrollIntoView({ block: 'center' }); }
  }
  if (!id) went = null;
}
let order = [];                                // the families of the selection, in the order they are drawn
const familyAt = id => order.findIndex(f => f.rows.some(row => row.id === id));

// --- who is under the pointer ----------------------------------------------------
// In the first drawing the nearest dot within reach, because a dot is too small to aim at.
function who(e) {
  const row = e.target.closest('[data-row]');
  if (row) return row.dataset.row;
  const block = e.target.closest('rect[data-who]');
  if (block) return block.dataset.who;
  const svg = e.target.closest('svg.age');
  if (!svg) return null;
  const box = svg.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
  let best = null, reach = e.pointerType === 'mouse' ? 16 : 26;
  for (const c of svg.querySelectorAll('circle[data-who]')) {
    const far = Math.hypot(c.cx.baseVal.value - x, c.cy.baseVal.value - y);
    if (far < reach) { reach = far; best = c.dataset.who; }
  }
  return best;
}

let pointed = null;
function point(id, e, finger = false) {
  if (id !== pointed) {
    for (const el of document.querySelectorAll('.plots .on')) el.classList.remove('on');
    if (id) for (const el of document.querySelectorAll(`.plots [data-who="${CSS.escape(id)}"]`)) el.classList.add('on');
    light(id || ctx.selected());
  }
  pointed = id;
  if (!id) { bubble.hidden = true; touched = null; return; }
  const it = ctx.byId.get(id);
  if (bubble.dataset.who !== id || bubble.hidden) {
    bubble.dataset.who = id;
    bubble.replaceChildren();
    const add = (tag, text, name = '') => { const el = document.createElement(tag); el.textContent = text; el.className = name; body.append(el); };
    const body = document.createElement('div');
    if (it.image) { const img = document.createElement('img'); img.alt = ''; img.src = it.image.replace('width=640', 'width=160'); img.onerror = () => img.remove(); bubble.append(img); }
    bubble.append(body);
    add('b', ctx.name(id));
    add('span', [ctx.group(it), it.year, it.age != null && say('{n} years old', { n: it.age })].filter(Boolean).join(' · '));
    if (it.father) add('span', `${t('Father')}: ${ctx.show(it, 'father')}`);
    const up = teachers(it).map(ctx.name), down = (students.get(id) || []).map(ctx.name);
    if (up.length) add('span', `${t('Doctoral advisor')}: ${up.join(', ')}`);
    if (down.length) add('span', `${t('Doctoral students')}: ${down.slice(0, 4).join(', ')}${down.length > 4 ? ` +${down.length - 4}` : ''}`);
    if (finger) add('span', t('Open the card'), 'open');
  }
  bubble.classList.toggle('finger', finger);
  bubble.hidden = false;
  const w = bubble.offsetWidth, h = bubble.offsetHeight, gap = finger ? 24 : 14;
  bubble.style.left = `${Math.max(6, Math.min(innerWidth - w - 6, e.clientX + (e.clientX > innerWidth / 2 ? -w - gap : gap)))}px`;
  bubble.style.top = `${e.clientY + gap + h > innerHeight ? Math.max(6, e.clientY - h - gap) : e.clientY + gap}px`;
}

// --- age at the prize: one panel per prize, one dot per person -------------------
export function renderAge(list) {
  const box = document.getElementById('view-age'), people = list.filter(it => it.age != null && it.year != null);
  paint(box, width => {
    if (!people.length) return `<p class="empty">${t('Nobody with an age in this selection.')}</p>`;
    const groups = ctx.groups.map(g => [g, people.filter(it => it.group === g)]).filter(([, them]) => them.length);
    const across = Math.min(groups.length, width > 1050 ? 3 : width > 620 ? 2 : 1), W = Math.floor((width - (across - 1) * 18) / across);
    const H = groups.length === 1 ? Math.min(460, Math.max(300, W * 0.5)) : across === 1 ? 190 : 220;
    const last = LAST();
    const x = year => 26 + (year - FIRST) / (last - FIRST) * (W - 26 - 8), y = age => 8 + (100 - age) / (100 - 15) * (H - 8 - 20);
    const panels = groups.map(([g, them]) => {
      let svg = `<svg class="age" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${ctx.esc(`${ctx.groupName(g)}: ${t('Age at the prize')}`)}">`;
      for (const a of [20, 40, 60, 80, 100]) svg += `<line class="grid" x1="26" x2="${W - 8}" y1="${y(a)}" y2="${y(a)}"/><text class="axis" x="20" y="${y(a) + 4}" text-anchor="end">${a}</text>`;
      for (const at of [1925, 1950, 1975, 2000, 2025]) svg += `<text class="axis" x="${x(at)}" y="${H - 5}" text-anchor="${x(at) > W - 24 ? 'end' : 'middle'}">${at}</text>`;
      for (const it of them) svg += `<circle data-who="${ctx.esc(it.id)}" class="${ctx.markOf(it)}" cx="${x(it.year).toFixed(1)}" cy="${y(it.age).toFixed(1)}" r="4" ${dot(it)}/>`;
      let path = '', pen = false;
      for (let at = FIRST; at <= last; at++) {
        const near = them.filter(it => Math.abs(it.year - at) <= WINDOW);
        if (near.length < ENOUGH) { pen = false; continue; }
        path += `${pen ? 'L' : 'M'}${x(at).toFixed(1)} ${y(mean(near)).toFixed(1)}`; pen = true;
      }
      if (path) svg += `<path class="halo" d="${path}"/><path class="mean" d="${path}"/>`;
      const early = them.filter(it => it.year <= 1950), late = them.filter(it => it.year > 2000);
      const change = early.length >= ENOUGH && late.length >= ENOUGH ? say('average {a} until 1950, {b} since 2001', { a: Math.round(mean(early)), b: Math.round(mean(late)) }) : say('average {a}', { a: Math.round(mean(them)) });
      return `<section class="panel"><h3><i style="background:${ctx.color({ group: g })}"></i>${ctx.esc(ctx.groupName(g))} <small>${change}</small></h3>${svg}</svg></section>`;
    }).join('');
    const out = list.length - people.length;
    return `<p class="aside">${t('Each dot is a person: the year of their first prize and the age they turned that year. The line is the average of the five years on each side.')}${out ? ` ${say('{n} organisations are not drawn.', { n: out })}` : ''}</p>
      <div class="panels" style="grid-template-columns:repeat(${across}, 1fr)">${panels}</div>`;
  });
}
const mean = them => them.reduce((sum, it) => sum + it.age, 0) / them.length;

// --- the fathers: how well paid, or how educated, their occupation was in its country and time ---
// Left, a dot per person. Right, a bar per tenth of the population: with no effect of origin each
// tenth would hold a tenth of the laureates, which is the dashed mark.
let measure = 'income';
const STUDY = 'https://nobel-prizes.devdatalab.org/';
export function renderFathers(list) {
  const box = document.getElementById('view-fathers');
  const science = list.filter(it => SCIENCES.has(it.group));
  paint(box, width => {
    const people = science.filter(it => it[measure] != null);
    const pick = `<div class="measure" role="group" aria-label="${t('Order the occupations by')}"><span>${t('Order the occupations by')}</span>
      ${[['income', t('Income')], ['education', t('Education')]].map(([key, label]) => `<button type="button" data-measure="${key}" aria-pressed="${measure === key}">${label}</button>`).join('')}</div>`;
    const source = `<p class="aside after">${t('The position is an estimate made from the occupation, not a measured income or education. It goes with the prize, but does not say why: money, schooling and contacts come together.')}
      ${say('Known for {a} of the {b} laureates in sciences and economics of this selection, up to 2023; there is no data for Literature or Peace.', { a: people.length, b: science.length })}
      ${t('Source')}: <a href="${STUDY}" target="_blank" rel="noopener">Novosad, Asher, Farquharson, Iljazi (2026)</a>, CC BY 4.0.</p>`;
    if (!science.length) return `<p class="empty">${t('There is no data on the fathers of the laureates in Literature or Peace.')}</p>`;
    if (!people.length) return `${pick}<p class="empty">${t('No father on record in this selection.')}</p>${source}`;
    const top = them => them.filter(it => it[measure] >= 90).length, share = them => Math.round(100 * top(them) / them.length);
    const early = people.filter(it => it.year <= 1950), late = people.filter(it => it.year > 2000);
    const head = say(measure === 'income' ? '{a} % had a father in the best paid tenth of occupations of his country ({n} of {m}).' : '{a} % had a father in the most educated tenth of occupations of his country ({n} of {m}).', { a: share(people), n: top(people), m: people.length });
    const change = early.length >= 20 && late.length >= 20 ? ` ${say('Until 1950, {a} %; since 2001, {b} %.', { a: share(early), b: share(late) })}` : '';

    const W = Math.min(width, 1150), H = W > 700 ? 470 : 400, SIDE = W > 700 ? 230 : 104, L = 30, TOP = 26, BASE = H - 20, last = LAST();
    const R = W - SIDE, x = year => L + 4 + (year - FIRST) / (last - FIRST) * (R - L - 16), y = rank => TOP + 4 + (100 - rank) / 100 * (BASE - TOP - 8);
    let svg = `<svg class="age fathers" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${ctx.esc(`${head}${change}`)}">`;
    for (const r of [0, 25, 50, 75, 100]) svg += `<line class="grid" x1="${L}" x2="${R - 8}" y1="${y(r)}" y2="${y(r)}"/><text class="axis" x="${L - 6}" y="${y(r) + 4}" text-anchor="end">${r}</text>`;
    for (const at of W > 500 ? [1925, 1950, 1975, 2000, 2025] : [1925, 1975, 2025]) svg += `<text class="axis" x="${x(at)}" y="${H - 5}" text-anchor="middle">${at}</text>`;
    svg += `<text class="axis" x="${L}" y="12">${t(measure === 'income' ? 'Best paid' : 'Most educated')} ↑</text>`;
    svg += `<line class="even" x1="${L}" x2="${R - 8}" y1="${y(50)}" y2="${y(50)}"/>`;
    for (const it of people) svg += `<circle data-who="${ctx.esc(it.id)}" class="${ctx.markOf(it)}" cx="${x(it.year).toFixed(1)}" cy="${y(it[measure]).toFixed(1)}" r="4" ${dot(it)}/>`;
    const until = Math.max(...people.map(it => it.year));      // the study stops in 2023, and so does the line
    let path = '', pen = false;
    for (let at = FIRST; at <= until; at++) {
      const near = people.filter(it => Math.abs(it.year - at) <= WINDOW);
      if (near.length < ENOUGH) { pen = false; continue; }
      path += `${pen ? 'L' : 'M'}${x(at).toFixed(1)} ${y(near.reduce((sum, it) => sum + it[measure], 0) / near.length).toFixed(1)}`; pen = true;
    }
    if (path) svg += `<path class="halo" d="${path}"/><path class="mean" d="${path}"/>`;
    svg += `<text class="axis tag" x="${L + 4}" y="${y(50) + 15}">${t('the average if origin made no difference')}</text>`;
    // the bars, on the same height as the dots they count
    const tenths = Array(10).fill(0);
    for (const it of people) tenths[Math.min(9, Math.floor(it[measure] / 10))]++;
    const room = SIDE - 48, most = Math.max(...tenths) / people.length, long = part => part / Math.max(most, 0.2) * room;
    svg += `<text class="axis" x="${R + 4}" y="12">${t(W > 700 ? '% of laureates in each tenth' : '% per tenth')}</text>`;
    tenths.forEach((n, i) => {
      const from = y((i + 1) * 10), tall = y(i * 10) - from, part = n / people.length, pct = 100 * part;
      svg += `<rect class="tenth" x="${R + 4}" y="${from + 1}" width="${long(part).toFixed(1)}" height="${tall - 2}" rx="2"/>
        <text class="axis" x="${(R + 4 + Math.max(long(part), long(0.1)) + 6).toFixed(1)}" y="${from + tall / 2 + 4}">${n && pct < 1 ? '<1' : Math.round(pct)}</text>`;
    });
    svg += `<line class="even" x1="${(R + 4 + long(0.1)).toFixed(1)}" x2="${(R + 4 + long(0.1)).toFixed(1)}" y1="${TOP}" y2="${BASE}"/>`;
    return `${pick}<p class="aside"><b>${head}</b>${change}</p>
      ${svg}</svg><p class="aside after">${t('Each dot is a laureate, at the height of the occupation of their father among those of his country and time. The line is the average. Dashed, how it would be if origin made no difference: the average at 50 and 10 % in each tenth.')}</p>${source}`.replace(/(\d) %/g, '$1\u00a0%');
  });
}

// --- teachers and students: one block per family, one row per person --------------
// A family is everyone joined by thesis links. The name is indented under its teacher; the dot is on
// the year of the prize, so a student who won first sits to the left of the teacher.
function buildFamilies() {
  const seen = new Set();
  families = [];
  for (const it of ctx.items) {
    if (seen.has(it.id) || !(teachers(it).length || students.has(it.id))) continue;
    const all = [], todo = [it.id];
    while (todo.length) { const id = todo.pop(); if (!seen.has(id)) { seen.add(id); all.push(id); todo.push(...teachers(ctx.byId.get(id)), ...(students.get(id) || [])); } }
    const year = id => ctx.byId.get(id).year, rows = [], placed = new Set();
    const reach = (id, been = new Set()) => { for (const kid of students.get(id) || []) if (!been.has(kid)) { been.add(kid); reach(kid, been); } return been; };
    const walk = (id, depth) => {
      if (placed.has(id)) return;
      placed.add(id); rows.push({ id, depth });
      for (const kid of [...(students.get(id) || [])].sort((a, b) => year(a) - year(b))) walk(kid, depth + 1);
    };
    const roots = all.filter(id => !teachers(ctx.byId.get(id)).length).sort((a, b) => reach(b).size - reach(a).size || year(a) - year(b));
    for (const id of [...roots, ...all]) walk(id, 0);
    families.push({ rows, head: roots[0] || all[0] });
  }
  families.sort((a, b) => b.rows.length - a.rows.length || ctx.byId.get(a.head).year - ctx.byId.get(b.head).year);
}
export function renderTeachers(list) {
  if (!families) buildFamilies();
  const box = document.getElementById('view-teachers'), passes = new Set(list.map(it => it.id));
  const some = families.filter(f => f.rows.some(row => passes.has(row.id)));
  order = some;
  const inSome = some.reduce((n, f) => n + f.rows.filter(row => passes.has(row.id)).length, 0);
  const science = ctx.items.filter(it => SCIENCES.has(it.group)), known = science.filter(it => it.advisor).length;
  paint(box, width => {
    shown = Math.max(shown, familyAt(ctx.selected()) + 1);       // the person whose card is open is always drawn
    const about = `<p class="aside">${t('Laureates whose doctoral advisor also won a Nobel. Each name hangs from its teacher, and the dot is the year of the first prize.')} ${say('Incomplete: the advisor is on record for {a} of the {b} laureates in sciences and economics.', { a: known, b: science.length })}</p>`;
    if (!some.length) return `${about}<p class="empty">${t('No teacher and student in this selection.')}</p>`;
    const across = width > 1050 ? 3 : width > 700 ? 2 : 1, W = Math.floor((width - (across - 1) * 26) / across), ROW = 21, TOP = 20, last = LAST();
    const NAME = Math.min(210, Math.round(W * 0.54)), x = year => NAME + 10 + (year - FIRST) / (last - FIRST) * (W - NAME - 18);
    const block = f => {
      const H = TOP + f.rows.length * ROW + 4, at = new Map(f.rows.map((row, i) => [row.id, TOP + i * ROW + ROW / 2])), year = id => ctx.byId.get(id).year;
      let svg = `<svg class="family" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="group" aria-label="${ctx.esc(say('Family of {name}', { name: ctx.name(f.head) }))}">`;
      for (const y of [1925, 1975, 2025]) svg += `<line class="grid" x1="${x(y)}" x2="${x(y)}" y1="${TOP - 4}" y2="${H}"/><text class="axis" x="${x(y)}" y="11" text-anchor="${x(y) > W - 24 ? 'end' : 'middle'}">${y}</text>`;
      for (const { id } of f.rows) svg += `<rect data-row="${ctx.esc(id)}" data-who="${ctx.esc(id)}" tabindex="0" role="button" aria-label="${ctx.esc(`${ctx.name(id)}, ${ctx.group(ctx.byId.get(id))} ${year(id)}`)}" x="0" y="${at.get(id) - ROW / 2}" width="${W}" height="${ROW}" rx="4"/>`;
      for (const { id } of f.rows) for (const up of teachers(ctx.byId.get(id)))
        svg += `<path class="tie" data-from="${ctx.esc(up)}" data-to="${ctx.esc(id)}" d="M${x(year(up)).toFixed(1)} ${at.get(up)}V${at.get(id)}H${x(year(id)).toFixed(1)}"/>`;
      for (const { id, depth } of f.rows) {
        const it = ctx.byId.get(id), indent = 4 + Math.min(depth, 7) * 9, room = Math.floor((NAME - indent) / 6.4), name = ctx.name(id);
        svg += `<text class="name${passes.has(id) ? '' : ' out'}" data-name="${ctx.esc(id)}" x="${indent}" y="${at.get(id) + 4}">${ctx.esc(name.length > room ? `${name.slice(0, room - 1)}…` : name)}</text>
          <circle data-who="${ctx.esc(id)}" class="${passes.has(id) ? '' : 'out '}${ctx.markOf(it)}" cx="${x(it.year).toFixed(1)}" cy="${at.get(id)}" r="5" ${dot(it)}/>`;
      }
      return `<section class="panel"><h3>${ctx.esc(say('Family of {name}', { name: ctx.name(f.head) }))} <small>${say('{n} laureates', { n: f.rows.length })}</small></h3>${svg}</svg></section>`;
    };
    // Blocks go to the shortest column, so the biggest families come first and no hole is left.
    const columns = Array.from({ length: across }, () => ({ high: 0, html: '' }));
    for (const f of some.slice(0, shown)) {
      const column = columns.reduce((a, b) => b.high < a.high ? b : a);
      column.html += block(f); column.high += f.rows.length * ROW + 60;
    }
    return `${about}<p class="aside">${say('In this selection: laureates {n}, families {f}.', { n: inSome, f: some.length })}</p>
      <div class="panels" style="grid-template-columns:repeat(${across}, 1fr)">${columns.map(c => `<div>${c.html}</div>`).join('')}</div>
      ${some.length > shown ? `<p class="aside"><button type="button" class="more-families">${t('Show more')}</button> ${shown} / ${some.length}</p>` : ''}`;
  });
}

// One person's line: their teachers all the way up and their students all the way down.
function light(id) {
  const box = document.getElementById('view-teachers');
  const line = new Set();
  if (id && ctx.byId.has(id)) {
    const go = (from, next) => { for (const other of next(from)) if (!line.has(other)) { line.add(other); go(other, next); } };
    go(id, x => teachers(ctx.byId.get(x)));
    go(id, x => students.get(x) || []);
    if (line.size) line.add(id);
  }
  for (const svg of box.querySelectorAll('svg.family')) {
    const here = line.size > 0 && [...svg.querySelectorAll('[data-row]')].some(el => line.has(el.dataset.row));
    svg.classList.toggle('lit', here);
    for (const el of svg.querySelectorAll('[data-name], circle')) el.classList.toggle('in', here && line.has(el.dataset.name || el.dataset.who));
    for (const el of svg.querySelectorAll('.tie')) el.classList.toggle('in', here && line.has(el.dataset.from) && line.has(el.dataset.to));
  }
}
