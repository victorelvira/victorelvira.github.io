// Copied from opera_seasons/_chassis/web/app.js (chassis 2.10.0) by _chassis/build_site.py. Do not edit here.
// opera_seasons/_chassis · the page of every opera house, season by season. The page's only script.
// Everything particular to a house comes from data/house.json (its name, links and the sentences that say
// where a fact comes from); everything particular to its archive was decided in its scripts/to_model.py.
//
// How the page works (chassis 2, 2026-10-19; the reasons are in _chassis/UX.md):
//   1. Filters add up. Each thing picked is a chip (work, composer, person, production), and so are the kind of
//      work and a range of seasons; together they leave a set of nights. ONE function decides it (filterRows).
//   2. Every tab is a lens on those nights: Calendar lights them, Season shows them, Works says what was played,
//      People who was there, Milestones what happened in them, Compare puts things side by side.
//   3. Looking never moves you: a click on a night, a name, a work opens its sheet in the side panel, over the
//      tab, which stays where it was. A sheet can add its thing to the filters.
//   4. Searching is the doorway: pick a suggestion and it becomes a filter, with its sheet open.
// Address (PRACTICES.md 2.3): ?view=, ?f= (one per filter: w:<work>, c:<composer>, p:<person id>, r:<production>),
// ?kind=opera|ballet|other, ?from= and ?to= (season keys), ?s= (the Season tab's season), ?open= (the side panel:
// n:<date>, w:, c:, p:, r:, rl:<role>\t<work>), ?mode= (Works: works, composers, productions, roles), ?k= (People),
// ?ro=, ?rn= (Works order and size), ?fk=, ?d= (Milestones), ?cmp= (Compare). Choosing is a move (a history step).
"use strict";

const DATA_V = "0.13.6";
const BUILD_AT = "2026-12-04 23:46";

const $ = id => document.getElementById(id);
// the house's app folder: the folder this script was loaded from ("staatsoper/app.js?v=..." -> "staatsoper")
const APP = new URL(document.currentScript ? document.currentScript.src : document.querySelector('script[src*="/app.js"]').src).pathname.split("/").slice(-2, -1)[0];
// ---- languages (chassis 2.5): English, Spanish, Italian ---------------------------------------------------
// English is the source: every sentence in this file is written in English and asked for with t(), and
// i18n.js (built from _chassis/web/i18n.json) holds the Spanish and the Italian keyed by that English sentence,
// so a missing entry shows English, never a blank. build_site.py refuses to build with an entry missing.
// {name} in a sentence is filled from the second argument. N() marks a sentence kept in a table and asked
// for later with t(table[k]). A key may carry a context after a bar ("first|season"); English shows the part before.
// Names of real things (works, people, roles, what an archive prints) are data, never dictionary entries.
// The language: ?lang= in the address, then what this reader chose before, then the browser's, then English.
const LANGS = ["en", "es", "it"], LANG_KEY = "opera_seasons.lang", LOCALE = { en: "en-GB", es: "es", it: "it" };
const DICT = typeof I18N === "undefined" ? {} : I18N;
const stored = () => { try { return localStorage.getItem(LANG_KEY); } catch (e) { return null; } };
let LANG = [new URLSearchParams(location.search).get("lang"), stored(), (navigator.language || "en").slice(0, 2)].find(l => LANGS.includes(l)) || "en";
const N = s => s;
const t = (s, v) => {
  const o = (DICT[LANG] && DICT[LANG][s]) || String(s ?? "").split("|")[0];
  return v ? o.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? "") : o;
};
const num = n => Number(n).toLocaleString(LOCALE[LANG]);
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const MONTHS_OF = { en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  es: ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"],
  it: ["Gen", "Feb", "Mar", "Apr", "Mag", "Giu", "Lug", "Ago", "Set", "Ott", "Nov", "Dic"] };
const MONTHS_LONG_OF = { en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  es: ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"],
  it: ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"] };
const DOW_OF = { en: ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"], es: ["Do", "Lu", "Ma", "Mi", "Ju", "Vi", "Sá"], it: ["Do", "Lu", "Ma", "Me", "Gi", "Ve", "Sa"] };
let MONTHS = MONTHS_OF[LANG], MONTHS_LONG = MONTHS_LONG_OF[LANG], DOW = DOW_OF[LANG];
const dayMonth = (d, m) => LANG === "es" ? `${d} de ${MONTHS_LONG[m - 1]}` : `${d} ${MONTHS_LONG[m - 1]}`;
const monthYear = (m, y) => `${cap(MONTHS_LONG[m - 1])} ${y}`;
// what the build wrote in English inside the data (how a season was found, how a production was checked, how two
// houses were linked): the fixed sentences are in the dictionary, the ones with numbers are matched here
const DATA_PATTERNS = [
  [/^starts in (\w+) after the house was shut for (\d+) days$/, N("starts in {month} after the house was shut for {n} days"), m => ({ month: MONTHS_LONG[MONTHS_LONG_OF.en.indexOf(m[1])] || m[1], n: m[2] })],
  [/^summer break of only (\d+) days$/, N("summer break of only {n} days"), m => ({ n: m[1] })],
  [/^no summer break for (\d+) days: covers more than one season$/, N("no summer break for {n} days: covers more than one season"), m => ({ n: m[1] })],
  [/^(\d+) night\(s\) in the summer break \((.+)\)$/, N("{n} night(s) in the summer break ({d})"), m => ({ n: m[1], d: m[2] })],
  [/^same name as the season starting (.+)$/, N("same name as the season starting {d}"), m => ({ d: m[1] })],
  [/^start set by Víctor: (.+)$/, N("start set by Víctor: {x}"), m => ({ x: m[1] })],
  [/^the archive's nightly counter puts (\d+) of its (\d+) nights in one staging$/, N("the archive's nightly counter puts {a} of its {b} nights in one staging"), m => ({ a: m[1], b: m[2] })],
  [/^the same Wikidata item (Q\d+)$/, N("the same Wikidata item {q}"), m => ({ q: m[1] })],
  [/^one of (\d+) labels the archive uses$/, N("one of {n} labels the archive uses"), m => ({ n: m[1] })],
  [/^(\d+) works with the same titles$/, N("{n} works with the same titles"), m => ({ n: m[1] })],
  [/^(\d+) roles in common \((.+)\)$/, N("{n} roles in common ({x})"), m => ({ n: m[1], x: m[2] })],
  [/^(\S+) to (\S+) \((\d+) days\)$/, N("{a} to {b} ({n} days)"), m => ({ a: m[1], b: m[2], n: m[3] })],
];
const DATA_FIXED = [N("first season: starts with the opening of the house"), N("last season in the data: may be incomplete"),
  N("same name"), N("same name, without the numeral"), N("same title, same composer"), N("same title"), N("one archive names no composer"),
  N("one title begins with the other, same composer"), N("same title, composers spelt alike"), N("same surname, given names one within the other"),
  N("same surname, given names or their initials"), N("same surname, one of the archive's spellings"), N("the archive's own production, with the performances it has online"),
  N("no night of it carries the archive's nightly counter"), N("German"), N("Italian"), N("French"), N("Russian"), N("English"),
  N("Czech"), N("Spanish"), N("Hungarian"), N("Latin"), N("not stated")];
function tData(s) {
  return String(s || "").split("; ").map(x => {
    for (const [re, key, vars] of DATA_PATTERNS) { const m = re.exec(x); if (m) return t(key, vars(m)); }
    return t(x);
  }).join("; ");
}
const DAY_MS = 86400000;
const KIND_OF = { o: "opera", b: "ballet", t: "other", x: "closed" };
const FILTER_KIND = { w: N("work"), c: N("composer"), p: N("person"), r: N("production") };

let HOUSE = null;   // data/house.json
const S = {
  idx: null, seasons: null, epoch: 0, byDay: new Map(), rowSeason: null, today: 0,
  titleCount: [], titleNorm: [], peopleIds: [], peopleNorm: [], composerNorm: [], composerCount: [], composerWorks: [],
  announced: new Set(), cache: new Map(), shards: new Map(),
  view: "all", season: null, filters: [], kindF: "all", from: null, to: null, open: null,
  mode: "works", kind: null, ro: "total", rn: 40, fkind: "world", day: null, cmp: [],
  fset: null, fdays: null, allRoles: false, allDebuts: false,
  live: "", cal: "days", lit: null, run: null, ws: "n", wd: null,
};

const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const norm = s => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const plural = (n, one, many) => `${num(n)} ${t(n === 1 ? one : many)}`;
const isoOfDay = d => new Date(S.epoch + d * DAY_MS).toISOString().slice(0, 10);
const dayOfIso = iso => Math.round((Date.parse(iso + "T00:00:00Z") - S.epoch) / DAY_MS);
const isClosed = p => p.kind === "closed";
const nameOf = q => S.idx.people[q]?.[0] || `${t("person")} ${q}`;
const titleOf = t => S.idx.titles[t];
const composerOfWork = t => S.idx.work_composer[t] >= 0 ? S.idx.composers[S.idx.work_composer[t]] : "";

function longDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  const day = new Date(Date.UTC(y, m - 1, d));
  if (LANG !== "en") return day.toLocaleDateString(LOCALE[LANG], { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return `${day.toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" })}, ${d} ${MONTHS_LONG[m - 1]} ${y}`;
}

// links: every name, work, composer, production, role and night on the page is one of these
const L = {
  n: (iso, label) => `<button type="button" class="lnk" data-open="n:${iso}">${esc(label || iso)}</button>`,
  w: (w, label) => `<button type="button" class="lnk" data-open="w:${esc(w)}">${esc(label || w)}</button>`,
  c: c => `<button type="button" class="lnk" data-open="c:${esc(c)}">${esc(c)}</button>`,
  p: (q, label) => `<button type="button" class="lnk" data-open="p:${esc(q)}">${esc(label || nameOf(q))}</button>`,
  r: (key, label) => `<button type="button" class="lnk" data-open="r:${esc(key)}">${esc(label)}</button>`,
  rl: (role, w) => `<button type="button" class="lnk" data-open="rl:${esc(role)}\t${esc(w)}">${esc(role)}</button>`,
  s: (key, label) => `<button type="button" class="lnk" data-season="${esc(key)}">${esc(label)}</button>`,
};
function wireLinks(box) {
  for (const el of box.querySelectorAll("[data-open]")) el.addEventListener("click", e => { e.stopPropagation(); openSheet(el.dataset.open); });
  for (const el of box.querySelectorAll("[data-season]")) el.addEventListener("click", () => go({ view: "season", s: el.dataset.season }));
  for (const el of box.querySelectorAll("[data-filter]")) el.addEventListener("click", () => toggleFilter(el.dataset.filter));
  for (const el of box.querySelectorAll("[data-by]")) el.addEventListener("click", () => setColourBy(el.dataset.by));
  for (const el of box.querySelectorAll("[data-cmp]")) el.addEventListener("click", () => cmpAdd(el.dataset.cmp));
}

// ---- data -------------------------------------------------------------------------------------------
async function loadJSON(path) {
  const r = await fetch(`${path}?v=${DATA_V}`);
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return r.json();
}
const once = {};
const lazy = (name, path, then = d => d) => () => (once[name] ||= loadJSON(`${APP}/data/${path}`).then(then));

function loadSeason(key) {
  if (!S.cache.has(key)) S.cache.set(key, loadJSON(`${APP}/data/season/${key}.json`).then(d => {
    d.nights = new Map();
    for (const p of d.performances) {
      if (!d.nights.has(p.date)) d.nights.set(p.date, []);
      d.nights.get(p.date).push(p);
    }
    return d;
  }));
  return S.cache.get(key);
}
function loadShard(pid) {
  const k = String(Number(pid) % 100).padStart(2, "0");
  if (!S.shards.has(k)) S.shards.set(k, loadJSON(`${APP}/data/people/${k}.json`));
  return S.shards.get(k);
}
const loadPeople = lazy("people", "people.json", d => {
  d.rows = d.people.map(([id, name, n, first, last, funcs]) => ({ id: String(id), name, n, first, last, funcs, nn: norm(name) }));
  d.byId = new Map(d.rows.map(r => [r.id, r]));
  return d;
});
const loadNightcast = lazy("nightcast", "nightcast.json");
const loadFirsts = lazy("firsts", "firsts.json");
const loadRoles = lazy("roles", "roles.json", d => {
  d.rows = d.roles.map(([t, role, nights, order, people]) => ({ t, title: titleOf(t), role, nights, order, people, nn: norm(`${role} ${titleOf(t)}`) }));
  return d;
});
const EMPTY_PRODUCTIONS = { productions: [], nights: [], byKey: new Map(), rowsOf: [], idsOf: [], prodOfRow: new Map(), ofPerf: new Map() };
const loadProductions = () => !HOUSE.features.productions ? Promise.resolve(EMPTY_PRODUCTIONS) :
  (once.productions ||= loadJSON(`${APP}/data/productions.json`).then(d => {
    d.byKey = new Map(d.productions.map((p, i) => [p.key, i]));
    d.rowsOf = d.productions.map(() => []); d.idsOf = d.productions.map(() => []);
    d.prodOfRow = new Map(); d.ofPerf = new Map();
    for (const [k, row, how, pid, counter] of d.nights) {
      d.rowsOf[k].push(row); d.idsOf[k].push(String(pid)); d.prodOfRow.set(row, k); d.ofPerf.set(String(pid), [k, counter, how]);
    }
    return d;
  }));

function seasonOfIso(iso) {
  // the season whose dates contain the day; a day between two seasons belongs to the next one
  const ss = S.seasons.seasons;
  let lo = 0, hi = ss.length - 1, i = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (ss[m].start <= iso) { i = m; lo = m + 1; } else hi = m - 1; }
  if (i < 0 || iso > ss[i].end) i += 1;
  return ss[Math.min(Math.max(i, 0), ss.length - 1)];
}
const seasonByKey = key => S.seasons.seasons.find(s => s.key === key);
const seasonIx = key => S.seasons.seasons.findIndex(s => s.key === key);
const years = p => `${p.first.slice(0, 4)}${p.last.slice(0, 4) !== p.first.slice(0, 4) ? `–${p.last.slice(0, 4)}` : ""}`;

// works by row, and per season counts, computed once from index.json
let REP = null;
function repData() {
  if (REP) return REP;
  const ss = S.seasons.seasons, perf = S.idx.performances;
  const rowsOf = S.idx.titles.map(() => []);
  const kinds = S.idx.titles.map(() => ({ o: 0, b: 0, t: 0 }));
  perf.forEach((r, i) => { if (r[2] !== "x") { rowsOf[r[1]].push(i); kinds[r[1]][r[2]]++; } });
  const kindOfTitle = kinds.map(k => k.o >= k.b && k.o >= k.t ? "opera" : k.b >= k.t ? "ballet" : "other");
  REP = { rowsOf, kindOfTitle, n: ss.length };
  return REP;
}

// ---- the filters: one function decides which nights are left -----------------------------------------
function filterKey(f) { return `${f.k}:${f.key}`; }
function filterLabel(f) {
  if (f.k === "p") return nameOf(f.key);
  if (f.k === "r") return f.label || t("production");
  return f.key;
}
async function entityRows(f) {
  const D = repData();
  if (f.k === "w") { const t = S.idx.titles.indexOf(f.key); return t >= 0 ? D.rowsOf[t] : []; }
  if (f.k === "c") { const c = S.idx.composers.indexOf(f.key); return S.idx.titles.flatMap((_, t) => S.idx.work_composer[t] === c ? D.rowsOf[t] : []); }
  if (f.k === "p") { const sh = await loadShard(f.key); return [...new Set((sh.people[f.key]?.performances || []).map(x => x[0]))]; }
  if (f.k === "r") {
    const d = await loadProductions(), k = d.byKey.get(f.key);
    if (k !== undefined) f.label = `${d.productions[k].title} · ${years(d.productions[k])}`;
    return k === undefined ? [] : d.rowsOf[k];
  }
  return [];
}
function rowPasses(i) {
  const r = S.idx.performances[i];
  if (r[2] === "x") return false;
  if (S.kindF !== "all" && KIND_OF[r[2]] !== S.kindF) return false;
  if (S.from !== null && S.rowSeason[i] < S.from) return false;
  if (S.to !== null && S.rowSeason[i] > S.to) return false;
  return true;
}
const filtering = () => S.live || S.filters.length || S.kindF !== "all" || S.from !== null || S.to !== null;
async function filterRows() {
  // the one predicate: every entity chip (AND), the kind and the range of seasons
  if (!filtering()) { S.fset = null; S.fdays = null; return; }
  let set = null;
  for (const f of S.filters) {
    const rows = await entityRows(f);
    if (set === null) set = new Set(rows.filter(rowPasses));
    else { const s2 = new Set(rows); set = new Set([...set].filter(i => s2.has(i))); }
  }
  if (set === null) { set = new Set(); S.idx.performances.forEach((_, i) => { if (rowPasses(i)) set.add(i); }); }
  if (S.live) set = await liveRows(set);
  S.fset = set;
  S.fdays = new Set([...set].map(i => S.idx.performances[i][0]));
}
async function liveRows(set) {
  // what is being typed narrows the rows too: a night stays if its work, its composer or someone in it matches
  const m = matches(S.live), ti = new Set(m.titles), ci = new Set(m.composers), pe = new Set(m.people.map(String));
  const nc = pe.size ? await loadNightcast() : null, out = new Set();
  for (const i of set) {
    const w = S.idx.performances[i][1];
    if (ti.has(w) || ci.has(S.idx.work_composer[w]) || (nc && (nc.rows[i] || []).some(q => q && pe.has(String(q))))) out.add(i);
  }
  return out;
}
let liveTimer = 0;
function setLive(v) {
  v = v.trim(); if (v.length < 2) v = "";
  clearTimeout(liveTimer);
  if (v === S.live) return;
  liveTimer = setTimeout(() => { S.live = v; render(); }, v ? 160 : 0);
}
function clearLive() { clearTimeout(liveTimer); $("q").value = ""; S.live = ""; $("q-clear").hidden = true; $("suggest").hidden = true; }
const inFilter = i => !S.fset || S.fset.has(i);
function toggleFilter(spec) {
  const i = spec.indexOf(":"), k = spec.slice(0, i), key = spec.slice(i + 1);
  const has = S.filters.some(f => f.k === k && f.key === key);
  const list = has ? S.filters.filter(f => !(f.k === k && f.key === key)) : S.filters.concat([{ k, key }]);
  go({ f: list.map(filterKey) });
}

function drawFilters() {
  const el = $("filters"), ss = S.seasons.seasons;
  const chips = S.filters.map(f => `<button type="button" class="chip" data-unfilter="${esc(filterKey(f))}" aria-label="${esc(t("Remove {x}", { x: filterLabel(f) }))}"><span class="chip-k">${t(FILTER_KIND[f.k])}</span> ${esc(filterLabel(f))} <span aria-hidden="true">×</span></button>`).join("");
  const kinds = ["all", "opera", "ballet", "other"].map(k => `<button type="button" class="seg${S.kindF === k ? " on" : ""}" data-kindf="${k}">${t({ all: N("Every kind"), opera: N("Opera"), ballet: N("Ballet"), other: N("Other") }[k])}</button>`).join("");
  const opt = (sel, def) => `<option value="">${def}</option>` + ss.map((s, i) => `<option value="${s.key}"${sel === i ? " selected" : ""}>${esc(s.season)}</option>`).join("");
  const live = S.live ? `<button type="button" class="chip" id="unlive" aria-label="${esc(t("Remove {x}", { x: S.live }))}"><span class="chip-k">${t("text")}</span> ${esc(S.live)} <span aria-hidden="true">×</span></button>` : "";
  el.innerHTML = `${chips}${live}
    <span class="segs" role="group" aria-label="${t("Kind of work")}">${kinds}</span>
    <span class="range">${t("seasons")} <select id="from" aria-label="${t("From season")}">${opt(S.from, t("first"))}</select> ${t("to")} <select id="to" aria-label="${t("To season")}">${opt(S.to, t("last"))}</select></span>
    ${filtering() ? `<button type="button" class="lnk clear" id="clear-all">${t("clear all")}</button>` : ""}`;
  for (const b of el.querySelectorAll("[data-unfilter]")) b.addEventListener("click", () => toggleFilter(b.dataset.unfilter));
  for (const b of el.querySelectorAll("[data-kindf]")) b.addEventListener("click", () => go({ kind: b.dataset.kindf === "all" ? null : b.dataset.kindf }));
  $("from").addEventListener("change", e => go({ from: e.target.value || null }));
  $("to").addEventListener("change", e => go({ to: e.target.value || null }));
  const ca = $("clear-all"); if (ca) ca.addEventListener("click", () => { clearLive(); go({ f: [], kind: null, from: null, to: null }); });
  const ul = $("unlive"); if (ul) ul.addEventListener("click", () => { clearLive(); render(); });
}

function drawSummary() {
  const el = $("summary"), perf = S.idx.performances;
  const rows = S.fset ? [...S.fset] : null;
  if (!rows) { el.innerHTML = t("{a} in {b}. Search, or click anything, to narrow them down.", { a: plural(S.seasons.total, "performance", "performances"), b: plural(S.seasons.seasons.length, "season", "seasons") }); return; }
  if (!rows.length) { el.innerHTML = t("<b>No performance</b> is left with these filters together. Remove one with its ×."); return; }
  let a = Infinity, b = -Infinity; for (const i of rows) { a = Math.min(a, perf[i][0]); b = Math.max(b, perf[i][0]); }
  const seasons = new Set(rows.map(i => S.rowSeason[i])).size;
  el.innerHTML = t("<b>{a}</b> in {b}, from {c} to {d}.", { a: plural(rows.length, "performance", "performances"), b: plural(seasons, "season", "seasons"), c: L.n(isoOfDay(a), longDate(isoOfDay(a))), d: L.n(isoOfDay(b), longDate(isoOfDay(b))) });
  wireLinks(el);
}

// ---- search: the doorway. Every word must appear; "or", a comma or a bar for alternatives; quotes literal ---
// (as in the art atlas: "or" is a word in titles too, so both readings are tried and the one that finds wins)
function splitQ(v) {
  const t = norm(v).trim();
  const literal = [t.replace(/^"|"$/g, "").split(/\s+/).filter(Boolean)];
  if (/^".*"$/.test(t)) return { or: literal };
  const parts = t.split(/\s+(?:or|o)\s+|\s*[|,]\s*/).map(x => x.split(/\s+/).filter(Boolean)).filter(x => x.length);
  return parts.length < 2 ? { or: literal } : { or: parts, alt: literal };
}
const hit = (hay, groups) => groups.some(ws => ws.every(w => hay.includes(w)));
function matchGroups(groups) {
  const m = { titles: [], people: [], composers: [], seasons: [], productions: [] };
  S.titleNorm.forEach((t, i) => { if (hit(t, groups) && S.titleCount[i]) m.titles.push(i); });
  S.peopleNorm.forEach((n, i) => { if (hit(n, groups)) m.people.push(S.peopleIds[i]); });
  S.composerNorm.forEach((n, i) => { if (hit(n, groups)) m.composers.push(i); });
  for (const s of S.seasons.seasons) if (hit(norm(`${s.season} ${s.key}`), groups)) m.seasons.push(s);
  for (const p of S.prodList || []) if (hit(p.nn, groups)) m.productions.push(p);
  m.titles.sort((a, b) => S.titleCount[b] - S.titleCount[a]);
  m.people.sort((a, b) => S.idx.people[b][1] - S.idx.people[a][1]);
  m.composers.sort((a, b) => S.composerCount[b] - S.composerCount[a]);
  m.productions.sort((a, b) => b.nights - a.nights);
  return m;
}
const msize = m => m.titles.length + m.people.length + m.composers.length + m.seasons.length + m.productions.length;
function matches(q) {
  if (!norm(q).trim()) return matchGroups([]);
  const { or, alt } = splitQ(q);
  const a = matchGroups(or);
  return alt && !msize(a) ? matchGroups(alt) : a;
}
function suggestHTML(m, perfs) {
  // the group whose best match has the most nights comes first: "pavarotti" is a singer before it is a recital
  const item = (spec, label, sub) => `<button type="button" class="s-item" role="option" data-pick="${esc(spec)}"><span>${esc(label)}</span><span class="s-sub">${esc(sub)}</span></button>`;
  const groups = [
    [N("Composers"), m.composers.slice(0, 5), i => S.composerCount[i], i => item(`c:${S.idx.composers[i]}`, S.idx.composers[i], `${perfs(S.composerCount[i])} · ${plural(S.composerWorks[i], "work", "works")}`)],
    [N("Works"), m.titles.slice(0, 7), i => S.titleCount[i], i => item(`w:${titleOf(i)}`, titleOf(i), `${perfs(S.titleCount[i])}${composerOfWork(i) ? ` · ${composerOfWork(i)}` : ""}`)],
    [N("People"), m.people.slice(0, 7), p => S.idx.people[p][1], p => item(`p:${p}`, nameOf(p), perfs(S.idx.people[p][1]))],
    [N("Productions"), m.productions.slice(0, 5), p => p.nights, p => item(`r:${p.key}`, `${p.title} · ${years(p)}`, `${plural(p.nights, "night", "nights")}${p.direction ? ` · ${p.direction}` : ""}`)],
  ].filter(g => g[1].length).sort((x, y) => y[2](y[1][0]) - x[2](x[1][0]));
  return groups.map(([head, list, , html]) => `<p class="s-head">${t(head)}</p>` + list.map(html).join("")).join("") +
    (m.seasons.length ? `<p class="s-head">${t("Seasons")}</p>` + m.seasons.slice(0, 4).map(s => item(`s:${s.key}`, s.season, perfs(s.performances))).join("") : "");
}
function drawSuggest() {
  const box = $("suggest"), q = $("q").value.trim();
  $("q-clear").hidden = !q;
  if (!q) { box.hidden = true; return; }
  const m = matches(q);
  box.innerHTML = msize(m) ? suggestHTML(m, n => plural(n, "performance", "performances"))
    : `<p class="hint s-empty">${t("Nothing matches \"{q}\". Try fewer letters, or \"or\" between two names.", { q: esc(q) })}</p>`;
  box.hidden = false;
  for (const b of box.querySelectorAll("[data-pick]")) b.addEventListener("click", () => pick(b.dataset.pick));
}
function pick(spec) {
  // a suggestion becomes a filter, with its sheet open; a season opens the Season tab
  clearLive();
  const i = spec.indexOf(":"), k = spec.slice(0, i), key = spec.slice(i + 1);
  if (k === "s") return go({ view: "season", s: key });
  const list = S.filters.some(f => f.k === k && f.key === key) ? S.filters : S.filters.concat([{ k, key }]);
  go({ f: list.map(filterKey), open: S.view === "people" && k === "p" ? null : spec });
}

// ---- tooltip: hover on a mouse; on touch the first tap shows it and the second opens the record -------
const tip = $("tip");
function showTipAt(x, y, html) {
  tip.innerHTML = html; tip.hidden = false;
  const t = tip.getBoundingClientRect();
  let left = x - t.width / 2, top = y - t.height - 12;
  if (top < 4) top = y + 16;
  left = Math.max(4, Math.min(left, innerWidth - t.width - 4));
  tip.style.left = `${left}px`; tip.style.top = `${top}px`;
}
function showTip(el, html) { const r = el.getBoundingClientRect(); showTipAt(r.left + r.width / 2, r.top, html); }
const hideTip = () => { tip.hidden = true; };
// anything with data-tip (plain text) shows it while the pointer is on it
let dataTipEl = null;
document.addEventListener("mouseover", e => {
  const el = e.target.closest ? e.target.closest("[data-tip]") : null;
  if (el === dataTipEl) return;
  if (el) showTip(el, esc(el.dataset.tip)); else hideTip();
  dataTipEl = el;
});
function hoverable(el, html) {
  el.addEventListener("mouseenter", () => showTip(el, html()));
  el.addEventListener("mouseleave", hideTip);
  el.addEventListener("focus", () => showTip(el, html()));
  el.addEventListener("blur", hideTip);
}
function dayTip(day) {
  const rows = S.byDay.get(day) || [], iso = isoOfDay(day);
  const open = rows.filter(i => S.idx.performances[i][2] !== "x");
  if (!rows.length) return `<b>${esc(longDate(iso))}</b><br>${t("nothing recorded")}`;
  if (!open.length) return `<b>${esc(longDate(iso))}</b><br>${t("closed, no performance")}`;
  return `<b>${esc(longDate(iso))}</b>${day > S.today ? ` <i>(${t("announced")})</i>` : ""}<br>` + open.map(i => {
    const [, t, , c] = S.idx.performances[i];
    return `${S.fset && S.fset.has(i) ? "● " : ""}${esc(titleOf(t))}${c ? ` · ${esc(nameOf(c))}` : ""}`;
  }).join("<br>");
}

// ---- Calendar: every season a row, every day a mark ---------------------------------------------------
// 396 columns: 1 July to 31 July of the next year, because many seasons end in the second half of July
const LABEL_W = 54;   // the season labels: a column of their own, pinned left (see .mega-labels)
const MEGA = { gutter: 0, head: 4, rowH: 4, gap: 1, cols: 396, rows: [], where: new Map(), cw: 2, zx: 1, zy: 1 };
// zoom belongs to the device, not to the address (PRACTICES.md 2.3): kept in localStorage
try { const z = JSON.parse(localStorage.getItem("opera-zoom") || "{}"); MEGA.zx = z.x || 1; MEGA.zy = z.y || 1; } catch (e) { /* private window */ }
function setZoom(dx, dy) {
  MEGA.zx = dx === 0 ? 1 : Math.min(8, Math.max(1, MEGA.zx * dx));
  MEGA.zy = dy === 0 ? 1 : Math.min(4, Math.max(1, MEGA.zy * dy));
  try { localStorage.setItem("opera-zoom", JSON.stringify({ x: MEGA.zx, y: MEGA.zy })); } catch (e) { /* ignore */ }
  drawMega();
}
// the month a row of days starts in: July, or January for a festival, whose season is one year ("1962")
const megaM0 = () => S.seasons.seasons[0].season.length === 4 ? 0 : 6;
function megaLayout() {
  // each season starts its row on 1 July of the year it is named after; a season longer than that goes on in a second row
  const rows = [], where = new Map();
  for (const s of S.oldest ? S.seasons.seasons : [...S.seasons.seasons].reverse()) {
    const anchor = dayOfIso(`${s.season.slice(0, 4)}-${megaM0() ? "07" : "01"}-01`);
    const n = Math.max(1, Math.floor((dayOfIso(s.end) - anchor) / MEGA.cols) + 1);
    where.set(s.key, rows.length);
    for (let k = 0; k < n; k++) rows.push({ season: s, anchor: anchor + k * MEGA.cols, cont: k > 0 });
  }
  MEGA.rows = rows; MEGA.where = where;
}
function megaCell(day) {
  const s = seasonOfIso(isoOfDay(day));
  let r = MEGA.where.get(s.key);
  while (r + 1 < MEGA.rows.length && MEGA.rows[r + 1].season === s && day >= MEGA.rows[r + 1].anchor) r++;
  return { row: r, col: day - MEGA.rows[r].anchor };
}
// pastel: opera a light blue, ballet sage, the rest sand; what lies ahead is the same, muted
const KCOL = { o: "#b9d0ea", b: "#c8e2d3", t: "#e8dfc0", x: "#e3e3e6" };
const KFUT = { o: "#dce6f1", b: "#e2eee7", t: "#f1ece0", x: "#ececee" };
const HIT = "#3b6ea8", HIT_FUT = "#a9c2de", DIM = "#ebedf1";
function drawMega() {
  megaLayout();          // the seasons go up or down with the order of every timeline
  const cv = $("mega"), wrap = $("mega-scroll");
  const inner = wrap.clientWidth - 12 - LABEL_W;
  const avail = Math.max(inner, 1.2 * MEGA.cols);
  const centre = wrap.scrollWidth > wrap.clientWidth ? (wrap.scrollLeft + wrap.clientWidth / 2) / wrap.scrollWidth : 0.5;
  MEGA.cw = (avail / MEGA.cols) * MEGA.zx;
  MEGA.rowH = Math.round(4 * MEGA.zy);
  MEGA.gap = MEGA.zy >= 2 ? 2 : 1;
  const W = MEGA.cw * MEGA.cols, H = MEGA.head + MEGA.rows.length * (MEGA.rowH + MEGA.gap);
  const dpr = devicePixelRatio || 1;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  cv.style.width = `${W}px`; cv.style.height = `${H}px`;
  requestAnimationFrame(() => { if (wrap.scrollWidth > wrap.clientWidth) wrap.scrollLeft = centre * wrap.scrollWidth - wrap.clientWidth / 2; });
  const g = cv.getContext("2d");
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  const months = [`<span class="corner"></span>`];
  for (let m = 0; m < 13; m++) {
    const d = Math.round((Date.UTC(2001, megaM0() + m, 1) - Date.UTC(2001, megaM0(), 1)) / DAY_MS);
    g.fillStyle = "#eceef2"; g.fillRect(d * MEGA.cw, 0, 1, H);
    months.push(`<span style="left:${(LABEL_W + d * MEGA.cw + 2).toFixed(1)}px">${MONTHS[(megaM0() + m) % 12]}</span>`);
  }
  $("mega-months").innerHTML = months.join("");
  $("mega-months").style.width = `${LABEL_W + W}px`;
  const labels = [];
  MEGA.rows.forEach((row, r) => {
    const y = MEGA.head + r * (MEGA.rowH + MEGA.gap);
    if (!row.cont && (MEGA.zy >= 2.5 || Number(row.season.season.slice(0, 4)) % (MEGA.zy >= 1.5 ? 2 : 5) === 0))
      labels.push(`<button type="button" class="ml" data-season="${row.season.key}" style="top:${(y + MEGA.rowH / 2).toFixed(1)}px">${esc(row.season.season)}</button>`);
  });
  $("mega-labels").innerHTML = labels.join("");
  $("mega-labels").style.height = `${H + 18}px`;
  wireLinks($("mega-labels"));
  const lit = S.fdays;
  for (const [day, list] of S.byDay) {
    const { row, col } = megaCell(day);
    if (col < 0 || col >= MEGA.cols) continue;
    const fut = day > S.today;
    let colour;
    // the composer's colour (chassis 2.4): of the first work of the day, or of the one that is lit
    const open = list.filter(i => S.idx.performances[i][2] !== "x");
    if (!open.length) colour = lit || S.lit ? DIM : (fut ? KFUT : KCOL).x;
    else {
      const shown = S.lit ? open.find(i => rvLit(S.idx.performances[i][1])) : open[0];
      colour = shown === undefined || (lit && !lit.has(day)) ? DIM : rvHue(S.idx.performances[shown][1])[fut ? 0 : 1];
    }
    g.fillStyle = colour;
    g.fillRect(col * MEGA.cw, MEGA.head + row * (MEGA.rowH + MEGA.gap), Math.max(MEGA.cw - (MEGA.cw > 2.5 ? 0.5 : 0), 1), MEGA.rowH);
  }
  const ss = S.seasons.seasons, cont = MEGA.rows.length - ss.length;
  $("mega-legend").innerHTML = t(megaM0() ? N("Each row a season ({a} to {b}), 1 July to the end of the next July.") : N("Each row a season ({a} to {b}), January to the end of the next January."), { a: esc(ss[0].season), b: esc(ss[ss.length - 1].season) }) +
    (cont ? " " + t(cont === 1 ? N("{n} season runs past a year and goes on in a second row.") : N("{n} seasons run past a year and go on in a second row."), { n: cont }) : "") +
    " " + t(lit || S.lit ? N("Each night in its composer's colour; the nights left out are faint; grey: closed.") : N("Each night in its composer's colour; grey: closed.")) +
    " " + t(S.announced.size ? N("The lighter tones are what lies ahead, from the house's announced programme.") : N("The lighter tones are what lies ahead.")) +
    " " + t("Click a night for what was on, a season's name to open it.");
}
function megaDayAt(ev) {
  const r = $("mega").getBoundingClientRect();
  const col = Math.floor((ev.clientX - r.left) / MEGA.cw);
  const row = Math.floor((ev.clientY - r.top - MEGA.head) / (MEGA.rowH + MEGA.gap));
  if (col < 0 || col >= MEGA.cols || row < 0 || row >= MEGA.rows.length) return null;
  const day = MEGA.rows[row].anchor + col;
  return S.byDay.has(day) ? day : null;
}
let touchDay = null;
function wireMega() {
  const cv = $("mega");
  cv.addEventListener("mousemove", ev => {
    const day = megaDayAt(ev);
    cv.style.cursor = day === null ? "default" : "pointer";
    if (day === null) hideTip(); else showTipAt(ev.clientX, ev.clientY, dayTip(day));
  });
  cv.addEventListener("mouseleave", hideTip);
  cv.addEventListener("pointerup", ev => {
    const day = megaDayAt(ev);
    if (day === null) return;
    if (ev.pointerType === "touch" && touchDay !== day) { touchDay = day; showTipAt(ev.clientX, ev.clientY, dayTip(day) + `<br><i>${t("tap again to open")}</i>`); return; }
    touchDay = null; hideTip();
    openSheet(`n:${isoOfDay(day)}`);   // the night opens in the side panel; the calendar stays as it is
  });
  for (const [id, dx, dy] of [["zx-in", 2, 1], ["zx-out", 0.5, 1], ["zy-in", 1, 1.5], ["zy-out", 1, 1 / 1.5], ["z-fit", 0, 0]])
    $(id).addEventListener("click", () => setZoom(dx, dy));
}

// ---- Calendar, by work: titles, timeline, cards, works (chassis 2.3) ----------------------------------
// The unit is a work in a season (its nights there). Colour is the composer: the eight with most nights have a
// hue each, the rest a grey. Seasons run on without breaks, newest first unless ?so=a; a soft tint marks each decade.
// A house with few nights a season (median 60 or fewer) opens on Titles, the others on Days as before.
// ?cal= the view, ?lit=w:<work>|c:<composer> what is lit in every season, ?run=<season key>:<n> the work of a season open in place.
const RV_VIEWS = [["titles", N("Titles")], ["timeline", N("Months")], ["cards", N("Cards")], ["works", N("Works")], ["table", N("Table")], ["days", N("Days")]];
let rvLastTimeline = null;
const RV_NOTE = {
  titles: N("Each season on a line: its works in the order they came, with their nights."),
  timeline: N("Each season on a line, July to June: a mark for every night, in its composer's colour."),
  cards: N("A card for each season."),
  works: N("Each work on a line, each season a column: stronger with more nights."),
};
// the historical table: every work on a line, every column sortable (?ts= the column, ?td=a|d the direction)
const RT_COLS = [["w", N("Work"), "a"], ["c", N("Composer"), "a"], ["n", N("Performances"), "d"], ["s", N("Seasons"), "d"], ["r", N("Per season"), "d"],
  ["f", N("First|night"), "a"], ["l", N("Last|night"), "d"], ["pk", N("Most in a season"), "d"], ["gap", N("Longest absence"), "d"], ["ago", N("Seasons since last"), "a"]];
// Works sorts by its column names too (?ws= the column, ?wd=a|d the direction); composers: those with most nights first, or A to Z
const RV_SORTS = [["w", N("Work"), "a"], ["c", N("Composer"), "d"], ["n", N("Nights"), "d"], ["y", N("First|night"), "a"]];
const RV_HUE = [["#f6d5cf", "#c4574a"], ["#cfe0f5", "#3f78b8"], ["#f6e3b4", "#bf8717"], ["#d2ead7", "#3f9463"],
                ["#e0d4f1", "#7b55b5"], ["#c5e7e6", "#2a8a8e"], ["#f6d3e3", "#bd4a80"], ["#e6e3c3", "#877f2f"], ["#e6eaf0", "#7a8698"]];
const RV_DECADE = ["#fcf2ea", "#ecf3fb", "#edf6ef", "#f3effa"];
const RV_M = Array.from({ length: 15 }, (_, m) => Math.round((Date.UTC(2001, 6 + m, 1) - Date.UTC(2001, 6, 1)) / DAY_MS));   // month starts, in days from 1 July
let RUNS = null, rvScroll = false, rvWorksShown = 150;
const rvMore = new Set();
const rvSparse = () => { const v = S.seasons.seasons.map(s => s.performances).sort((a, b) => a - b); return v[v.length >> 1] <= 60; };
const rvSurname = c => c.replace(/(.)\s*\([^)]*\)\s*$/, "$1").split(" ").slice(-1)[0];      // "Johann Strauß (Sohn)" is a Strauß
function runData() {
  if (RUNS) return RUNS;
  const seen = new Set();
  const seasons = S.seasons.seasons.map((s, si) => ({ s, si, y: Number(s.season.slice(0, 4)), anchor: dayOfIso(`${s.season.slice(0, 4)}-07-01`), items: [], byW: new Map() }));
  S.idx.performances.forEach((r, i) => {
    if (r[2] === "x") return;
    const se = seasons[S.rowSeason[i]], w = r[1];
    let it = se.byW.get(w);
    if (!it) { it = { w, si: se.si, days: [], rows: [], first: !seen.has(w), ann: true }; se.byW.set(w, it); se.items.push(it); seen.add(w); }
    it.days.push(r[0] - se.anchor); it.rows.push(i); it.ann = it.ann && S.announced.has(i);
  });
  let lo = 1e9, hi = -1e9;
  for (const se of seasons) {
    se.items.forEach((it, i) => {
      it.i = i; it.n = it.days.length; it.a = it.days[0]; it.b = it.days[it.n - 1];
      it.segs = [];                                   // stretches with no gap of more than 30 days
      for (const d of it.days) { const g = it.segs[it.segs.length - 1]; if (g && d - g[1] <= 30) g[1] = d; else it.segs.push([d, d]); }
      lo = Math.min(lo, it.a); hi = Math.max(hi, it.b);
    });
    se.dec = Math.floor(se.y / 10) * 10;
  }
  const order = S.idx.composers.map((_, c) => c).sort((a, b) => S.composerCount[b] - S.composerCount[a]).slice(0, RV_HUE.length - 1);
  const hue = S.idx.composers.map(() => RV_HUE.length - 1);
  order.forEach((c, k) => { hue[c] = k; });
  let m0 = 0, m1 = RV_M.length - 1;
  while (m0 + 1 < RV_M.length && RV_M[m0 + 1] <= lo) m0++;
  while (m1 - 1 > m0 && RV_M[m1 - 1] > hi) m1--;
  return RUNS = { seasons, newest: [...seasons].reverse(), hue, top: order, m0, m1, dense: !rvSparse() };
}
const rvHue = w => RV_HUE[S.idx.work_composer[w] >= 0 ? runData().hue[S.idx.work_composer[w]] : RV_HUE.length - 1];
const hueOfComposer = c => RV_HUE[c >= 0 ? runData().hue[c] : RV_HUE.length - 1];
const rgbOf = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(",");
const cdot = w => `<i class="cdot" style="background:${rvHue(w)[1]}"></i>`;
const rvCol = w => { const [c, k] = rvHue(w); return `--c:${c};--k:${k}`; };
const rvDec = se => RV_DECADE[(se.dec / 10) % RV_DECADE.length];
const rvLit = w => S.lit && (S.lit.t === "w" ? S.lit.id === w : S.idx.work_composer[w] === S.lit.id);
const rvOpen = r => S.run && S.run.si === r.si && S.run.i === r.i;
const rvOff = r => S.fset && !r.rows.some(inFilter);          // the filters leave none of its nights
const rvCls = r => (r.first ? " first" : "") + (r.ann ? " ann" : "") + (rvLit(r.w) ? " on" : "") + (rvOpen(r) ? " open" : "") + (rvOff(r) ? " off" : "");
const rvAt = r => `data-w="${r.w}" data-run="${r.si}:${r.i}"`;
const rvSpec = r => `${S.seasons.seasons[r.si].key}:${r.i}`;
// the decade's name on its first line, then each season's own
const rvGutter = (se, prev) => `<span class="rv-dec">${!prev || prev.dec !== se.dec ? t("{y}s", { y: se.dec }) : ""}</span>${L.s(se.s.key, se.s.season)}`;

function drawCalendar() {
  const D = runData(), cal = S.cal, line = cal !== "table" && cal !== "works";
  D.shown = S.oldest ? D.seasons : D.newest;
  $("rv-bar").classList.toggle("static", cal === "days");
  document.querySelector(".mega-wrap").style.display = cal === "days" ? "" : "none";
  $("rv").style.display = cal === "days" ? "none" : "";
  // two levels: Timelines (the seasons one after another), Works or Table; the last timeline is kept for the way back
  if (line) rvLastTimeline = cal;
  const seg = (v, l, on) => `<button type="button" class="seg${on ? " on" : ""}" aria-pressed="${on}" data-rv="${v}">${t(l)}</button>`;
  $("rv-groups").innerHTML = seg(`cal:${rvLastTimeline || (rvSparse() ? "titles" : "days")}`, N("Timelines"), line) + seg("cal:works", N("Works"), cal === "works") + seg("cal:table", N("Table"), cal === "table");
  $("rv-views").style.display = $("rv-order").style.display = line ? "" : "none";
  $("rv-views").innerHTML = RV_VIEWS.filter(v => v[0] !== "table" && v[0] !== "works").map(([k, l]) => seg(`cal:${k}`, l, k === cal)).join("");
  $("rv-order").innerHTML = seg("so:d", N("Newest first"), !S.oldest) + seg("so:a", N("Oldest first"), S.oldest);
  $("rv-sorts").innerHTML = cal === "works" && S.ws === "c" ? `<span class="segs">${[["d", N("Composers with most nights first")], ["a", N("Composers A to Z")]].map(([k, l]) => `<button type="button" class="seg${k === (S.wd || "d") ? " on" : ""}" data-rv="wd:${k}">${t(l)}</button>`).join("")}</span>` : "";
  $("rv-lit").innerHTML = cal === "table" ? "" : rvLitHTML(D);
  if (cal === "days") return drawMega();
  const box = $("rv");
  // a click redraws the view: what is inside a scrolled box stays where it was, unless the order changed
  const was = box.querySelector(".rv-scroll"), mark = `${cal}:${S.ws}:${S.wd}:${S.ts}:${S.td}`, at = was && box.dataset.mark === mark ? [was.scrollTop, was.scrollLeft] : null;
  box.dataset.mark = mark;
  box.className = `rv rv-${cal}${S.lit ? " dim" : ""}${D.dense ? " dense" : ""}`;
  box.innerHTML = cal === "table" ? rvTable() : `<p class="hint">${t(RV_NOTE[cal])} ${t("Click a work: it lights up in every season and opens in place.")}${cal === "works" ? " " + t("Click a column's name to sort by it.") : ""}${S.fset ? " " + t("What the filters leave out is faint.") : ""}</p>` +
    ({ titles: rvTitles, timeline: rvTimeline, cards: rvCards, works: rvWorks })[cal](D, box);
  wireLinks(box);
  if (cal === "works" && innerWidth >= 640) {           // the seasons take exactly the width the names leave
    const tb = box.querySelector("table"), left = tb.querySelector("th.d").offsetLeft, px = Math.max(5, Math.min(18, Math.floor((box.clientWidth - left - 28) / D.seasons.length * 20) / 20));
    tb.style.setProperty("--cw", `${px}px`); tb.classList.toggle("thin", px < 10);
  }
  if (at) { const now = box.querySelector(".rv-scroll"); now.scrollTop = at[0]; now.scrollLeft = at[1]; }
  if (cal === "table") return;
  if (cal === "timeline" && D.dense) rvPaint(D, box);
  if (S.run) rvDetail(D, box, cal);
}
function rvLitHTML(D) {
  const keys = `<span class="rv-keys">${D.top.map(c => `<button type="button" class="rv-key${S.lit && S.lit.t === "c" && S.lit.id === c ? " on" : ""}" data-rv="lit:c:${esc(S.idx.composers[c])}" style="--c:${RV_HUE[D.hue[c]][0]};--k:${RV_HUE[D.hue[c]][1]}">${esc(rvSurname(S.idx.composers[c]))}</button>`).join("")}` +
    `<span class="rv-key other">${t("others")}</span><span class="rv-mark"><i class="first"></i>${t("first time here")}</span>${S.announced.size ? `<span class="rv-mark"><i class="ann"></i>${t("announced")}</span>` : ""}</span>`;
  if (!S.lit) return keys;
  const items = D.seasons.flatMap(se => se.items.filter(r => rvLit(r.w))), ss = S.seasons.seasons;
  const sis = [...new Set(items.map(r => r.si))], nights = items.reduce((n, r) => n + r.n, 0);
  const span = sis.length ? t("{a} to {b}", { a: ss[sis[0]].season, b: ss[sis[sis.length - 1]].season }) : "";
  const c = S.lit.t === "w" ? S.idx.work_composer[S.lit.id] : S.lit.id;
  const head = S.lit.t === "w"
    ? `<b>${esc(titleOf(S.lit.id))}</b> <span>${plural(sis.length, "season", "seasons")}, ${plural(nights, "night", "nights")}, ${span}</span>` +
      (c >= 0 ? ` <button type="button" class="rv-btn" data-rv="lit:c:${esc(S.idx.composers[c])}">${t("All of {x}", { x: esc(S.idx.composers[c]) })}</button>` : "")
    : `<b>${esc(S.idx.composers[c])}</b> <span>${plural(new Set(items.map(r => r.w)).size, "work", "works")}, ${plural(sis.length, "season", "seasons")}, ${plural(nights, "night", "nights")}, ${span}</span>`;
  return `<span class="rv-sel">${head} <button type="button" class="rv-btn" data-rv="clear">${t("Clear")}</button></span>${keys}`;
}
const rvChip = r => `<span class="rv-chip${rvCls(r)}" ${rvAt(r)} style="${rvCol(r.w)}">${esc(titleOf(r.w))}<small>${r.n}</small></span>`;
function rvTitles(D) {
  return `<div class="rv-sheet">` + D.shown.map((se, k) =>
    `<div class="rv-row" data-si="${se.si}" style="--dec:${rvDec(se)}">${rvGutter(se, D.shown[k - 1])}<div class="rv-chips">${se.items.map(rvChip).join("")}</div></div>`).join("") + `</div>`;
}
function rvTimeline(D, box) {
  const W = Math.max(560, box.clientWidth - 150), D0 = RV_M[D.m0], D1 = RV_M[D.m1], x = d => (d - D0) / (D1 - D0) * W;
  D.tl = { W, D0, D1 };
  let axis = "";
  for (let m = D.m0; m < D.m1; m++) axis += `<span style="left:${x(RV_M[m]).toFixed(1)}px">${MONTHS[(6 + m) % 12]}</span>`;
  const band = (r, se) => {
    let h = "";
    r.segs.forEach(([a, b]) => { const l = x(a), w = Math.max(6, x(b + 1) - l);
      h += `<span class="rv-blk${rvCls(r)}" ${rvAt(r)} style="left:${l.toFixed(1)}px;width:${w.toFixed(1)}px;${rvCol(r.w)}">${D.dense ? "" : r.days.filter(d => d >= a && d <= b).map(d => `<i style="left:${(x(d + .5) - l).toFixed(1)}px"></i>`).join("")}</span>`; });
    return h;
  };
  return `<div class="rv-sheet"><div class="rv-axis" style="width:${W}px">${axis}</div>` + D.shown.map((se, k) => {
    const its = D.dense ? se.items.filter(r => rvLit(r.w) || rvOpen(r)) : se.items;
    // one label for the works that share their nights (a double bill); none where the next band leaves no room
    const groups = new Map();
    for (const r of its) { const g = `${r.a}:${r.b}`; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(r); }
    const labels = [...groups.values()].map(g => { const r = g[0], l = Math.max(x(r.b + 1), x(r.a) + 6);
      const next = Math.min(W + 70, ...its.filter(q => q.a > r.a).map(q => x(q.a)));
      return (D.dense || next - l > 24) ? `<span class="rv-lbl${g.some(q => rvLit(q.w)) ? " on" : ""}${g.every(rvOff) ? " off" : ""}" ${rvAt(g.find(q => rvLit(q.w)) || r)} style="left:${l.toFixed(1)}px;${D.dense ? "" : `width:${(next - l - 3).toFixed(1)}px`}">${g.map(q => esc(titleOf(q.w))).join(" · ")}</span>` : ""; }).join("");
    return `<div class="rv-row" data-si="${se.si}" style="--dec:${rvDec(se)}">${rvGutter(se, D.shown[k - 1])}<div class="rv-lane" style="width:${W}px">` +
      (D.dense ? `<canvas class="rv-cv" data-si="${se.si}"></canvas>` : "") + its.map(r => band(r, se)).join("") + labels + `</div></div>`; }).join("") + `</div>`;
}
function rvPaint(D, box) {          // a house with many nights: the marks of a season on a canvas, one per night
  const { W, D0, D1 } = D.tl, dpr = devicePixelRatio || 1, H = 18, dw = Math.max(1.5, W / (D1 - D0) - .4);
  for (const cv of box.querySelectorAll(".rv-cv")) {
    const se = D.seasons[Number(cv.dataset.si)];
    cv.width = Math.round(W * dpr); cv.height = H * dpr; cv.style.width = `${W}px`; cv.style.height = `${H}px`;
    const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const pass of [0, 1]) for (const r of se.items) {
      const lit = !S.lit || rvLit(r.w), faint = !lit || rvOff(r);
      if ((pass === 1) !== Boolean(S.lit && lit && !rvOff(r))) continue;          // what is lit goes on top
      g.fillStyle = faint ? "#e4e8ee" : r.ann ? rvHue(r.w)[0] : rvHue(r.w)[1];
      for (const d of r.days) g.fillRect((d - D0) / (D1 - D0) * W, faint ? 4 : 0, dw, faint ? H - 8 : H);
    }
  }
}
function rvCards(D) {
  return `<div class="rv-grid">` + D.shown.map((se, k) => {
    const all = rvMore.has(se.si) || se.items.length <= 14, its = all ? se.items : [...se.items].sort((a, b) => b.n - a.n).slice(0, 12).sort((a, b) => a.i - b.i);
    return `<div class="rv-card" data-si="${se.si}" style="--dec:${rvDec(se)}"><h3>${L.s(se.s.key, se.s.season)}<small>${plural(se.items.length, "work", "works")} · ${plural(se.items.reduce((n, r) => n + r.n, 0), "night", "nights")}</small></h3><ul>` +
      its.map(r => `<li class="${rvCls(r).trim()}" ${rvAt(r)} style="${rvCol(r.w)}"><i></i><span>${esc(titleOf(r.w))}</span><em>${esc(rvSurname(composerOfWork(r.w)))}</em><small>${r.n}</small></li>`).join("") + `</ul>` +
      (se.items.length > 14 ? `<button type="button" class="rv-btn" data-rv="more:${se.si}">${all ? t("Only the most given") : t("{n} more", { n: se.items.length - 12 })}</button>` : "") + `</div>`; }).join("") + `</div>`;
}
function rvWorks(D, box) {
  const tot = S.idx.titles.map(() => ({ n: 0, y: 1e9 })), cw = {};
  for (const se of D.seasons) for (const r of se.items) { tot[r.w].n += r.n; tot[r.w].y = Math.min(tot[r.w].y, se.si); }
  S.idx.titles.forEach((_, w) => { const c = composerOfWork(w); cw[c] = (cw[c] || 0) + tot[w].n; });
  const cn = composerOfWork, dir = (S.wd || RV_SORTS.find(v => v[0] === S.ws)[2]) === "a" ? 1 : -1;
  const name = S.idx.titles.map(x => norm(x)), by = S.idx.composers.reduce((m, c) => (m[c] = norm(`${rvSurname(c)} ${c}`), m), { "": "\uffff" });
  const cmp = (a, b) => a < b ? -1 : a > b ? 1 : 0;
  const key = { w: (a, b) => dir * cmp(name[a], name[b]), n: (a, b) => dir * (tot[a].n - tot[b].n), y: (a, b) => dir * (tot[a].y - tot[b].y),
    c: (a, b) => !cn(a) - !cn(b) || (dir > 0 ? 0 : cw[cn(b)] - cw[cn(a)]) || cmp(by[cn(a)], by[cn(b)]) }[S.ws];
  const all = S.idx.titles.map((_, w) => w).filter(w => tot[w].n).sort((a, b) => key(a, b) || tot[b].n - tot[a].n || cmp(name[a], name[b]));
  let order = all.slice(0, rvWorksShown);
  if (S.run) { const w = D.seasons[S.run.si].items[S.run.i].w; if (!order.includes(w)) order.push(w); }
  const full = D.dense ? 14 : 5;
  const cell = (se, w) => { const r = se.byW.get(w); if (!r) return `<td class="c" style="--dec:${rvDec(se)}"></td>`;
    return `<td class="c f${r.first ? " first" : ""}${rvOpen(r) ? " open" : ""}${rvOff(r) ? " off" : ""}" ${rvAt(r)} style="--a:${(.3 + .7 * Math.min(1, r.n / full)).toFixed(2)}"></td>`; };
  // the whole history fits the width when it can; the decades are one band each over their seasons
  const px = innerWidth < 640 ? 12 : Math.max(5, Math.min(18, Math.floor((box.clientWidth - 566) / D.seasons.length * 10) / 10));
  const decs = [];
  for (const se of D.seasons) { const d = decs[decs.length - 1]; if (d && d.dec === se.dec) d.n++; else decs.push({ dec: se.dec, n: 1, se }); }
  const heads = RV_SORTS.map(([k, l]) => `<th class="h ${k}${k === S.ws ? " on" : ""}"><button type="button" data-rv="ws:${k}">${t(l)}${k === S.ws ? `<i>${dir > 0 ? "▲" : "▼"}</i>` : ""}</button></th>`).join("");
  let last = null;
  return `<div class="rv-sheet rv-scroll"><table class="${px < 10 ? "thin" : ""}" style="--cw:${px}px"><thead><tr>${heads}${decs.map(d => `<th class="d" colspan="${d.n}" style="--dec:${rvDec(d.se)}">${d.n * px < 35 ? "" : `<span>${d.n * px < 74 ? d.dec : t("{y}s", { y: d.dec })}</span>`}</th>`).join("")}</tr></thead><tbody>` +
    order.map(w => { const c = cn(w), head = S.ws === "c" && c !== last ? `<tr class="grp"><td colspan="${D.seasons.length + 4}"><button type="button" class="lnk" data-rv="lit:c:${esc(c)}">${esc(last = c) || t("no composer")}</button> · ${plural(cw[c], "night", "nights")}</td></tr>` : "";
      return head + `<tr class="w${rvLit(w) ? " on" : ""}" data-row="${w}" style="${rvCol(w)}"><td class="t" data-w="${w}">${esc(titleOf(w))}</td><td class="k">${S.ws === "c" ? "" : esc(rvSurname(c))}</td><td class="n">${num(tot[w].n)}</td><td class="n">${D.seasons[tot[w].y].y}</td>${D.seasons.map(se => cell(se, w)).join("")}</tr>`; }).join("") + `</tbody></table></div>` +
    (all.length > rvWorksShown ? `<p><button type="button" class="rv-btn" data-rv="rows">${t("{n} more works ({all} in all)", { n: Math.min(300, all.length - rvWorksShown), all: num(all.length) })}</button></p>` : "");
}
// what a square of Works says under the mouse: the season, its nights, from when to when, who conducted
function rvCellTip(td) {
  const tr = td.closest("tr[data-row]"), se = runData().seasons[td.cellIndex - 4];
  if (!tr || !se) return "";
  const w = Number(tr.dataset.row), r = se.byW.get(w), head = `<b>${esc(titleOf(w))}</b><br>${esc(se.s.season)}`;
  if (!r) return `${head} · ${t("not given")}`;
  const day = i => new Date(S.epoch + S.idx.performances[i][0] * DAY_MS).toLocaleDateString(LANG === "en" ? "en-GB" : LOCALE[LANG], { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const a = day(r.rows[0]), b = day(r.rows[r.n - 1]), who = new Map();
  for (const i of r.rows) { const c = S.idx.performances[i][3]; if (c) who.set(c, (who.get(c) || 0) + 1); }
  const top = [...who].sort((x, y) => y[1] - x[1]);
  return `${head} · ${plural(r.n, "night", "nights")}<br>${a === b ? a : t("{a} to {b}", { a, b })}` +
    (top.length ? `<br>${t("Conductor")}: ${top.slice(0, 3).map(([c, n]) => esc(nameOf(c)) + (top.length > 1 ? ` (${n})` : "")).join(", ")}${top.length > 3 ? "…" : ""}` : "") +
    (r.first ? `<br>${t("first time here")}` : "") + (r.ann ? `<br>${t("announced")}` : "");
}
function rvTable() {
  // over the nights the filters leave: one line per work, with what the other views make you count by eye
  const ss = S.seasons.seasons, perf = S.idx.performances, m = new Map();
  perf.forEach((r, i) => {
    if (r[2] === "x" || !inFilter(i)) return;
    let e = m.get(r[1]); if (!e) m.set(r[1], e = { w: r[1], n: 0, per: new Map(), f: r[0], l: r[0] });
    e.n++; e.per.set(S.rowSeason[i], (e.per.get(S.rowSeason[i]) || 0) + 1); e.f = Math.min(e.f, r[0]); e.l = Math.max(e.l, r[0]);
  });
  const rows = [...m.values()];
  for (const e of rows) {
    const on = [...e.per.keys()].sort((a, b) => a - b);
    e.title = titleOf(e.w); e.c = composerOfWork(e.w); e.s = on.length; e.r = e.n / e.s; e.gap = 0; e.pk = 0;
    for (const [si, k] of e.per) if (k > e.pk) { e.pk = k; e.pkSi = si; }
    for (let j = 1; j < on.length; j++) e.gap = Math.max(e.gap, on[j] - on[j - 1] - 1);
    e.ago = ss.length - 1 - on[on.length - 1];
  }
  const col = RT_COLS.find(c => c[0] === S.ts) || RT_COLS[2], dir = (S.td || col[2]) === "a" ? 1 : -1;
  const val = { w: e => norm(e.title), c: e => norm(e.c.split(" ").slice(-1)[0] + " " + e.c) }[col[0]] || (e => e[col[0]]);
  rows.sort((a, b) => { const x = val(a), y = val(b); return (x < y ? -1 : x > y ? 1 : 0) * dir || b.n - a.n || a.title.localeCompare(b.title); });
  const shown = rows.slice(0, rvWorksShown);
  const th = RT_COLS.map(([k, l]) => `<th class="${k === "w" || k === "c" ? "" : "n"}${k === col[0] ? " on" : ""}"><button type="button" data-rv="ts:${k}">${t(l)}${k === col[0] ? `<i>${dir > 0 ? "▲" : "▼"}</i>` : ""}</button></th>`).join("");
  return `<p class="hint">${t(S.fset ? "{n} in the nights the filters leave." : "{n}.", { n: plural(rows.length, "work", "works") })} ${t("Click a column's name to sort by it, and again to turn the order. A name opens its sheet.")}</p>
    <div class="rv-sheet rv-scroll"><table class="rv-tbl"><thead><tr>${th}</tr></thead><tbody>` + shown.map(e =>
      `<tr><td>${cdot(e.w)}${L.w(e.title)}</td><td>${e.c ? L.c(e.c) : ""}</td><td class="n b">${num(e.n)}</td><td class="n">${e.s}</td><td class="n">${num(e.r.toFixed(1))}</td>` +
      `<td class="n">${L.n(isoOfDay(e.f))}</td><td class="n">${L.n(isoOfDay(e.l))}</td><td class="n">${e.pk} <span class="what">${L.s(ss[e.pkSi].key, ss[e.pkSi].season)}</span></td>` +
      `<td class="n">${e.gap || "–"}</td><td class="n">${e.ago || "–"}</td></tr>`).join("") + `</tbody></table></div>` +
    (rows.length > rvWorksShown ? `<p><button type="button" class="rv-btn" data-rv="rows">${t("{n} more works ({all} in all)", { n: Math.min(300, rows.length - rvWorksShown), all: num(rows.length) })}</button></p>` : "");
}
// the open work of a season, in place under its season (under its own line, in Works): its nights, team and cast
function rvDetail(D, box, cal) {
  const se = D.seasons[S.run.si], r = se.items[S.run.i], panel = document.createElement("div");
  panel.className = "rv-detail"; panel.textContent = "…"; panel.style.cssText = rvCol(r.w);
  const anchor = cal === "works" ? box.querySelector(`tr[data-row="${r.w}"]`) : box.querySelector(`[data-si="${se.si}"]`);
  if (!anchor) return;
  if (cal === "works") { const tr = document.createElement("tr"), td = document.createElement("td"); td.colSpan = D.seasons.length + 4; panel.style.width = `${box.clientWidth - 70}px`; td.append(panel); tr.append(td); anchor.after(tr); }
  else anchor.after(panel);
  if (rvScroll) { rvScroll = false; requestAnimationFrame(() => panel.scrollIntoView({ block: "center" })); }
  const token = renderToken;
  loadSeason(se.s.key).then(d => {
    if (token !== renderToken) return;
    const isos = r.rows.map(i => isoOfDay(S.idx.performances[i][0])), title = titleOf(r.w);
    const nights = d.performances.filter(p => (p.work || p.title) === title && isos.includes(p.date) && !isClosed(p));
    if (!nights.length) { panel.textContent = t("No nights found for this work in the season."); return; }
    const short = iso => `${Number(iso.slice(8))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`;
    let strip = "";
    if (r.b - r.a <= 45) {
      let mon = "";
      for (let o = r.a; o <= r.b; o++) {
        const day = se.anchor + o, iso = isoOfDay(day), mm = monthYear(Number(iso.slice(5, 7)), iso.slice(0, 4));
        if (mm !== mon) strip += `<div class="m">${mon = mm}</div>`;
        const dow = DOW[new Date(iso + "T00:00:00Z").getUTCDay()];
        strip += isos.includes(iso) ? `<button type="button" class="n${day > S.today ? " ann" : ""}" data-open="n:${iso}">${dow}<b>${Number(iso.slice(8))}</b></button>` : `<div>${dow}<b>${Number(iso.slice(8))}</b></div>`;
      }
    } else strip = [...new Set(isos)].map(iso => `<button type="button" class="n wide${dayOfIso(iso) > S.today ? " ann" : ""}" data-open="n:${iso}">${short(iso)}</button>`).join("");
    const N = nights.length;
    const rows = key => {       // the people of these nights; a note when someone was not there every night
      const m = new Map();
      for (const p of nights) for (const c of p[key]) { if (!c[1]) continue; const k = `${c[0]}|${c[1]}`;
        if (!m.has(k)) m.set(k, { what: c[0], who: c[1], extra: key === "cast" ? c[2] : "", on: [] }); m.get(k).on.push(p.date); }
      return [...m.values()].map(v => `<dt>${esc(v.what || v.extra)}</dt><dd>${L.p(v.who, (d.people || {})[v.who])}` +
        (v.what && v.extra ? ` <small>${esc(v.extra)}</small>` : "") + (v.on.length < N ? ` <small>${N <= 6 ? t("only {days}", { days: v.on.map(short).join(", ") }) : t("{a} of {b} nights", { a: v.on.length, b: N })}</small>` : "") + `</dd>`).join("");
    };
    const p0 = nights[0], c = S.idx.work_composer[r.w], comp = c >= 0 ? S.idx.composers[c] : "";
    let prev = null, next = null;
    for (let si = se.si - 1; si >= 0 && !prev; si--) prev = D.seasons[si].byW.get(r.w) || null;
    for (let si = se.si + 1; si < D.seasons.length && !next; si++) next = D.seasons[si].byW.get(r.w) || null;
    const team = rows("credits"), cast = rows("cast"), wspec = `w:${title}`, filtered = S.filters.some(f => filterKey(f) === wspec);
    const venues = [...new Set(nights.map(p => p.venue).filter(Boolean))];
    panel.innerHTML = `<h2>${L.w(title)}<span>${comp ? `${L.c(comp)} · ` : ""}${L.s(se.s.key, se.s.season)} · ${plural(N, "night", "nights")}${r.first ? ` · ${t("first time here")}` : ""}${r.ann ? ` · ${t("announced")}` : ""}${venues.length === 1 ? ` · ${esc(venues[0])}` : ""}</span></h2>
      <div class="rv-acts">${comp ? `<button type="button" class="rv-btn" data-rv="lit:c:${esc(comp)}">${t("Light up all of {x}", { x: esc(comp) })}</button>` : ""}
        ${prev ? `<button type="button" class="rv-btn" data-rv="run:${rvSpec(prev)}">‹ ${esc(S.seasons.seasons[prev.si].season)}</button>` : ""}
        ${next ? `<button type="button" class="rv-btn" data-rv="run:${rvSpec(next)}">${esc(S.seasons.seasons[next.si].season)} ›</button>` : ""}
        <button type="button" class="rv-btn" data-filter="${esc(wspec)}">${filtered ? t("✓ Filtering by this work · remove") : t("Filter by this work")}</button>
        <button type="button" class="rv-btn" data-rv="close">${t("Close")}</button></div>
      <div class="rv-strip">${strip}</div>
      <div class="rv-cols">${team ? `<div><h4>${t("Team")}</h4><dl>${team}</dl></div>` : ""}<div><h4>${t("Cast")}</h4>${cast ? `<dl>${cast}</dl>` : `<p class="hint">${t("No cast recorded.")}</p>`}</div></div>
      ${N === 1 || !D.dense ? (p0.description ? `<p class="rv-src">${esc(p0.description.split(" | ").join(" · "))}</p>` : "") : ""}`;
    wireLinks(panel);
  });
}
function wireRuns() {
  if (matchMedia("(hover: hover)").matches) {
    $("rv").addEventListener("mouseover", e => { const td = e.target.closest(".rv-works td.c"), html = td && rvCellTip(td); if (html) showTip(td, html); else if (S.cal === "works") hideTip(); });
    $("rv").addEventListener("mouseleave", hideTip);
    $("rv").addEventListener("scroll", hideTip, true);
  }
  $("view-all").addEventListener("click", e => {
    const a = e.target.closest("[data-rv]");
    if (a) {
      const v = a.dataset.rv, arg = v.slice(v.indexOf(":") + 1);
      if (v === "clear") go({ lit: null, run: null });
      else if (v === "close") go({ run: null });
      else if (v === "rows") { rvWorksShown += 300; render(); }
      else if (v.startsWith("more:")) { const si = Number(arg); if (rvMore.has(si)) rvMore.delete(si); else rvMore.add(si); render(); }
      else if (v.startsWith("cal:")) go({ cal: arg });
      else if (v.startsWith("so:")) go({ so: arg === "a" ? "a" : null });
      else if (v.startsWith("ws:")) { const c = RV_SORTS.find(x => x[0] === arg), cur = S.ws === arg ? (S.wd || c[2]) : null; go({ ws: arg, wd: cur ? (cur === "a" ? "d" : "a") : null }); }
      else if (v.startsWith("wd:")) go({ wd: arg });
      else if (v.startsWith("ts:")) { const c = RT_COLS.find(x => x[0] === arg), cur = S.ts === arg ? (S.td || c[2]) : null; go({ ts: arg, td: cur ? (cur === "a" ? "d" : "a") : null }); }
      else if (v.startsWith("lit:")) go({ lit: S.lit && `${S.lit.t}:${S.lit.t === "c" ? S.idx.composers[S.lit.id] : ""}` === arg ? null : arg });
      else if (v.startsWith("run:")) { rvScroll = true; go({ run: arg }); }
      return;
    }
    if (e.target.closest("[data-open],[data-season],[data-filter]")) return;
    // a click on nothing (the background, a label that is not a link) puts the light out and closes the open work;
    // inside the open work's own panel it does nothing, so its text can be selected
    const nothing = () => { if ((S.lit || S.run) && !e.target.closest(".rv-detail, #mega, button, a, select, input")) go({ lit: null, run: null }); };
    let w, run;
    const cv = e.target.closest(".rv-cv");
    if (cv) {                   // a mark on the canvas: the work given that day (the nearest within two days)
      const D = runData(), se = D.seasons[Number(cv.dataset.si)], { W, D0, D1 } = D.tl;
      const day = D0 + (e.clientX - cv.getBoundingClientRect().left) / W * (D1 - D0);
      let best = null, gap = 2.5;
      for (const r of se.items) for (const d of r.days) { const g = Math.abs(d + .5 - day); if (g < gap || (g === gap && rvLit(r.w))) { gap = g; best = r; } }
      if (!best) return nothing();
      w = best.w; run = `${best.si}:${best.i}`;
    } else { const hit = e.target.closest("[data-w]"); if (!hit) return nothing(); w = Number(hit.dataset.w); run = hit.dataset.run; }
    const keep = S.lit && S.lit.t === "c" && S.idx.work_composer[w] === S.lit.id;
    const lit = keep ? `c:${S.idx.composers[S.lit.id]}` : `w:${titleOf(w)}`;
    if (!run) return go({ lit, run: null });
    const [si, i] = run.split(":").map(Number);
    if (S.run && S.run.si === si && S.run.i === i) go({ run: null });          // the open one again: close it, keep the light
    else go({ lit, run: `${S.seasons.seasons[si].key}:${i}` });
  });
}

// ---- Season: its calendar month by month, and its sheet ----------------------------------------------
function nightKind(list) {
  const open = list.filter(p => !isClosed(p));
  if (!open.length) return "closed";
  const k = new Set(open.map(p => p.kind === "opera" || p.kind === "ballet" ? p.kind : "other"));
  if (k.size === 1) return [...k][0];
  if (k.has("opera") && k.has("ballet")) return "mixed";
  return k.has("opera") ? "opera" : [...k][0];
}
async function drawSeason() {
  const pane = $("season"), s = seasonByKey(S.season);
  if (!s) { pane.innerHTML = `<p class="hint">${t("Choose a season.")}</p>`; return; }
  pane.innerHTML = `<p class="hint">${t("Loading {x}…", { x: esc(s.season) })}</p>`;
  let d;
  try { d = await loadSeason(s.key); } catch (e) { pane.innerHTML = `<p class="hint">${t("{x} could not be loaded. Reload the page to try again.", { x: esc(s.season) })}</p>`; return; }
  if (S.season !== s.key) return;
  const ss = S.seasons.seasons, i = ss.indexOf(s);
  const opts = ss.map(x => `<option value="${x.key}"${x === s ? " selected" : ""}>${esc(x.season)}</option>`).join("");
  pane.innerHTML = `
    <div class="season-head">
      <button class="step" type="button" id="prev-season" aria-label="${t("Previous season")}" ${i <= 0 ? "disabled" : ""}>‹</button>
      <select id="season-pick" aria-label="${t("Season")}">${opts}</select>
      <button class="step" type="button" id="next-season" aria-label="${t("Next season")}" ${i >= ss.length - 1 ? "disabled" : ""}>›</button>
      <span class="season-sum">${t("{a} to {b}", { a: esc(longDate(s.start)), b: esc(longDate(s.end)) })} · ${t("{a} on {b}", { a: plural(s.performances, "performance", "performances"), b: plural(s.nights, "night", "nights") })}${s.closed ? ` · ${t(s.closed === 1 ? N("{n} day closed") : N("{n} days closed"), { n: num(s.closed) })}` : ""}</span>
    </div>
    ${s.flags ? `<p class="flag">${t("How this season was found: {x}.", { x: esc(tData(s.flags)) })}</p>` : ""}
    ${s.breaks_inside ? `<p class="hint">${t("Breaks of two weeks or more inside the season: {x}.", { x: esc(tData(s.breaks_inside)) })}</p>` : ""}
    <div class="cal${S.fset ? " filtered" : ""}" id="cal" role="grid" aria-label="${t("Nights of {x}", { x: esc(s.season) })}"></div>
    <p class="hint cal-note">${t("One square per day, in the colour of its composer (a white dot: more than one performance; grey: closed; lighter: what lies ahead).")}${S.fset ? " " + t("With filters: the nights they leave out are faint.") : ""} ${t("Click a night for what was on.")}</p>`;
  $("season-pick").addEventListener("change", e => go({ s: e.target.value }));
  if (i > 0) $("prev-season").addEventListener("click", () => go({ s: ss[i - 1].key }));
  if (i < ss.length - 1) $("next-season").addEventListener("click", () => go({ s: ss[i + 1].key }));
  const cal = $("cal");
  cal.append(Object.assign(document.createElement("span"), { className: "m" }));
  for (let k = 1; k <= 31; k++) cal.append(Object.assign(document.createElement("span"), { className: "dnum", textContent: k }));
  const y0 = Number(s.season.slice(0, 4));
  let [ys, ms] = s.start < `${y0}-07-01` ? s.start.split("-").map(Number) : [y0, 7];
  const [ye, me] = s.end > `${y0 + 1}-06-30` ? s.end.split("-").map(Number) : [y0 + 1, 6];
  for (let y = ys, m = ms; y < ye || (y === ye && m <= me); m === 12 ? (y++, m = 1) : m++) {
    cal.append(Object.assign(document.createElement("span"), { className: "m", textContent: `${MONTHS[m - 1]} ’${String(y).slice(2)}` }));
    const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
    for (let k = 1; k <= 31; k++) {
      const cell = document.createElement("button");
      cell.type = "button"; cell.className = "day";
      if (k > days) { cell.classList.add("void"); cell.tabIndex = -1; cal.append(cell); continue; }
      const iso = `${y}-${String(m).padStart(2, "0")}-${String(k).padStart(2, "0")}`;
      const day = dayOfIso(iso);
      cell.dataset.date = iso;
      const list = d.nights.get(iso);
      if (list) {
        const kd = nightKind(list);
        cell.classList.add(kd === "closed" ? "closed" : "has", kd);
        if (kd !== "closed") { const p = list.find(x => !isClosed(x)), w = S.idx.titles.indexOf(p.work || p.title); if (w >= 0) cell.style.setProperty("--k", rvHue(w)[1]); }
        if (list.filter(p => !isClosed(p)).length > 1) cell.classList.add("multi");
        if (S.fdays && S.fdays.has(day)) cell.classList.add("hit");
        if (day > S.today) cell.classList.add("ahead");
        if (S.open === `n:${iso}`) cell.classList.add("on");
        cell.setAttribute("aria-label", longDate(iso));
        hoverable(cell, () => dayTip(day));
        cell.addEventListener("click", () => { hideTip(); openSheet(`n:${iso}`); });
      } else { cell.tabIndex = -1; cell.setAttribute("aria-label", `${longDate(iso)}: ${t("nothing recorded")}`); }
      cal.append(cell);
    }
  }
  drawSeasonSheet(s, d);
}

async function drawSeasonSheet(s, d) {
  // the season in numbers and names; with filters, it opens with what they leave in it
  const box = $("season-sheet");
  const [pd, fd] = await Promise.all([loadProductions(), loadFirsts()]);
  if (S.season !== s.key) return;
  const ss = S.seasons.seasons, i = ss.indexOf(s), prev = ss[i - 1], perf = S.idx.performances, D = repData();
  const open = d.performances.filter(p => !isClosed(p));
  const count = (arr, key) => { const m = new Map(); for (const x of arr) { const k = key(x); if (k) m.set(k, (m.get(k) || 0) + 1); } return [...m.entries()].sort((a, b) => b[1] - a[1]); };
  const works = count(open, p => p.work || p.title);
  const comps = count(open, p => p.composer);
  const conductors = count(open, p => { const c = p.credits.concat(p.cast).find(e => e[e.length - 1] === "conductor" && e[1]); return c && c[1]; });
  const stage = count(open.flatMap(p => [...new Set(p.cast.filter(e => e[1] && e[4] === "stage").map(e => e[1]))]), x => x);
  const inSeason = row => S.rowSeason[row] === i;
  const newProds = pd.productions.filter(p => p.first >= s.start && p.first <= s.end && (!p.premiere || p.premiere >= s.start)).sort((a, b) => a.first.localeCompare(b.first));
  const marks = fd.marks.filter(m => inSeason(m[0])).sort((a, b) => perf[a[0]][0] - perf[b[0]][0]);
  const debuts = fd.debuts.filter(x => inSeason(x[0]));
  const early = new Set(fd.early_seasons);
  const back = [], gone = [];
  for (const [w] of works) {
    const t = S.idx.titles.indexOf(w); if (t < 0) continue;
    const on = new Set(D.rowsOf[t].map(r => S.rowSeason[r]));
    let j = i - 1; while (j >= 0 && !on.has(j)) j--;
    if (j >= 0 && i - j - 1 >= 3) back.push([w, i - j - 1]);
    let k = i + 1; while (k < ss.length && !on.has(k)) k++;
    if (k >= ss.length && i < ss.length - 1) gone.push(w);
  }
  const pn = q => d.people[q] || nameOf(q);
  const delta = (now, before) => before === undefined ? "" : `<span class="delta ${now >= before ? "up" : "down"}">${now >= before ? "+" : ""}${t("{d} on {s}|delta", { d: num(now - before), s: esc(prev.season) })}</span>`;
  const prevNew = prev ? pd.productions.filter(p => p.first >= prev.start && p.first <= prev.end).length : undefined;
  const tiles = [[s.performances, N("performances"), delta(s.performances, prev?.performances)], [works.length, N("works"), ""], [comps.length, N("composers"), ""],
    ...(HOUSE.features.productions ? [[newProds.length, N("new productions"), delta(newProds.length, prevNew)]] : []),
    [debuts.length, early.has(s.season) ? N("people in the opening company") : N("debuts"), ""], [marks.length, N("milestones the archive marks"), ""]];
  const bars = (rows, link, n = 12) => { const max = rows.length ? rows[0][1] : 1; return `<ol class="bars">${rows.slice(0, n).map(([k, v]) => `<li><span class="bl">${link(k)}</span><span class="bb"><i style="width:${(100 * v / max).toFixed(1)}%"></i></span><span class="bn">${v}</span></li>`).join("")}</ol>`; };
  const band = comps.slice(0, 8).map(([c, v], k) => `<i class="seg" style="width:${(100 * v / open.length).toFixed(2)}%;background:${SHARE_COL[k]}" title="${esc(c)}: ${v}"></i>`).join("");
  const noComp = open.length - comps.reduce((a, b) => a + b[1], 0);
  const mine = S.fset ? [...S.fset].filter(inSeason).sort((a, b) => perf[a][0] - perf[b][0]) : [];
  box.innerHTML = `
    ${S.fset ? `<section class="card lit"><h3>${t("What the filters leave in {s}: {n}", { s: esc(s.season), n: plural(mine.length, "performance", "performances") })}</h3>
      ${mine.length ? `<ul class="plain cols">${mine.map(r => `<li>${L.n(isoOfDay(perf[r][0]), longDate(isoOfDay(perf[r][0])))} <span class="what">· ${esc(titleOf(perf[r][1]))}${perf[r][3] ? `, ${esc(nameOf(perf[r][3]))}` : ""}</span></li>`).join("")}</ul>` : `<p class="hint">${t("None this season.")}</p>`}</section>` : ""}
    <div class="tiles">${tiles.map(([n, l, dl]) => `<div class="tile"><b>${Number(n).toLocaleString(LOCALE[LANG])}</b><span>${esc(t(l))}</span>${dl}</div>`).join("")}</div>
    <div class="sheet-grid">
      <section class="card"><h3>${t("Most performed")}</h3>${bars(works, w => L.w(w))}</section>
      <section class="card"><h3>${t("Composers")}</h3><div class="band">${band}</div>
        <p class="legend">${comps.slice(0, 8).map(([c, v], k) => `<i style="background:${SHARE_COL[k]}"></i>${L.c(c)} ${Math.round(100 * v / open.length)}%`).join(" ")}${noComp ? ` · ${t("composer not named")} ${Math.round(100 * noComp / open.length)}%` : ""}</p></section>
      ${conductors.length ? `<section class="card"><h3>${t("Conductors")}</h3>${bars(conductors, q => L.p(q, pn(q)), 10)}</section>` : ""}
      ${stage.length ? `<section class="card"><h3>${t("On stage most nights")}</h3>${bars(stage, q => L.p(q, pn(q)))}</section>` : ""}
      ${newProds.length ? `<section class="card"><h3>${t("New productions")}</h3><ul class="plain">${newProds.map(p => `<li>${L.n(p.first)} ${L.r(p.key, p.title)}${p.direction ? ` <span class="what">· ${esc(p.direction)}</span>` : ""} <span class="what">· ${t("ran {y}, {n} nights", { y: years(p), n: p.nights })}</span></li>`).join("")}</ul></section>` : ""}
      ${marks.length ? `<section class="card"><h3>${t("Milestones")}</h3><ul class="plain">${marks.map(([row, k, line]) => `<li>${L.n(isoOfDay(perf[row][0]))} ${L.w(titleOf(perf[row][1]))} <span class="what">· ${esc(t(k))} (${esc(line)})</span></li>`).join("")}</ul></section>` : ""}
      ${back.length ? `<section class="card"><h3>${t("Back after years away")}</h3><ul class="plain">${back.sort((a, b) => b[1] - a[1]).slice(0, 12).map(([w, g]) => `<li>${L.w(w)} <span class="what">· ${t("absent {n}", { n: plural(g, "season", "seasons") })}</span></li>`).join("")}</ul></section>` : ""}
      ${gone.length ? `<section class="card"><h3>${t("Never seen again after this season")}</h3><ul class="plain">${gone.slice(0, 15).map(w => `<li>${L.w(w)}</li>`).join("")}</ul></section>` : ""}
      ${debuts.length ? `<section class="card wide"><h3>${early.has(s.season) ? t("In the company from the first seasons") : t("Debuts")} <span class="what">(${debuts.length})</span></h3><ul class="plain cols">${debuts.slice(0, S.allDebuts ? 9999 : 40).map(([row, pid, role]) => `<li>${L.p(String(pid), pn(String(pid)))} <span class="what">· ${esc(role)}, ${esc(titleOf(perf[row][1]))}</span></li>`).join("")}</ul>
        ${debuts.length > 40 ? `<button type="button" class="showall" id="all-debuts">${S.allDebuts ? t("Show the first 40") : t("Show all {n}", { n: debuts.length })}</button>` : ""}</section>` : ""}
    </div>`;
  wireLinks(box);
  const ad = $("all-debuts");
  if (ad) ad.addEventListener("click", () => { S.allDebuts = !S.allDebuts; drawSeasonSheet(s, d); });
}

// ---- Works: what was played in the filtered nights ---------------------------------------------------
const SHARE_COL = ["#86aedb", "#9fcdb5", "#e7c98a", "#c8b6e2", "#f0b29a", "#a9c7e8", "#d7e3a6", "#e8a9bd", "#a6d6d8", "#d9c3a5"];
function filteredRows() { const rows = []; S.idx.performances.forEach((r, i) => { if (r[2] !== "x" && inFilter(i)) rows.push(i); }); return rows; }
function countsBySeason(rows, keyOf) {
  // key -> per season counts, over the given rows
  const n = S.seasons.seasons.length, m = new Map();
  for (const i of rows) { const k = keyOf(i); if (k === undefined || k < 0) continue; let a = m.get(k); if (!a) m.set(k, a = new Array(n).fill(0)); a[S.rowSeason[i]]++; }
  return m;
}
async function drawWorks() {
  const modes = { works: N("Works"), composers: N("Composers"), ...(HOUSE.features.productions ? { productions: N("Productions") } : {}), roles: N("Roles") };
  if (!modes[S.mode]) S.mode = "works";
  const el = $("works-mode");
  el.innerHTML = Object.entries(modes).map(([k, l]) => `<button type="button" class="kind${k === S.mode ? " on" : ""}" data-m="${k}">${t(l)}</button>`).join("");
  for (const b of el.querySelectorAll(".kind")) b.addEventListener("click", () => go({ mode: b.dataset.m === "works" ? null : b.dataset.m }));
  const body = $("works-body");
  if (S.mode === "productions") return drawProductionList(body);
  if (S.mode === "roles") return drawRoleList(body);
  const rows = filteredRows();
  const byWork = S.mode === "composers" ? countsBySeason(rows, i => S.idx.work_composer[S.idx.performances[i][1]]) : countsBySeason(rows, i => S.idx.performances[i][1]);
  const label = k => S.mode === "composers" ? S.idx.composers[k] : titleOf(k);
  const open = k => S.mode === "composers" ? `c:${S.idx.composers[k]}` : `w:${titleOf(k)}`;
  const total = a => a.reduce((x, y) => x + y, 0);
  let keys = [...byWork.keys()].sort((a, b) => total(byWork.get(b)) - total(byWork.get(a)));
  const all = keys.length;
  keys = keys.slice(0, S.rn);
  const firstOf = a => a.findIndex(v => v > 0), peakOf = a => a.indexOf(Math.max(...a));
  if (S.ro === "first") keys.sort((a, b) => firstOf(byWork.get(a)) - firstOf(byWork.get(b)));
  if (S.ro === "peak") keys.sort((a, b) => peakOf(byWork.get(a)) - peakOf(byWork.get(b)));
  const ss = S.seasons.seasons;
  const order = { total: N("Most performed"), first: N("First seen"), peak: N("Peak season") }, size = { 40: N("Top 40"), 100: N("Top 100"), 400: N("Up to 400") };
  const chipsHTML = (o, cur, key, def) => Object.entries(o).map(([k, l]) => `<button type="button" class="kind${String(k) === String(cur) ? " on" : ""}" data-${key}="${k}">${t(l)}</button>`).join("");
  const narrow = innerWidth < 640, LW = narrow ? 128 : 240, NW = narrow ? 34 : 44, cut = narrow ? 19 : 38;
  const cw = Math.max(3, Math.min(9, ((body.clientWidth || 900) - 24 - LW - NW) / ss.length)), ch = 13, top = 18;
  const W = LW + NW + cw * ss.length, H = top + keys.length * ch + 4;
  let svg = "";
  ss.forEach((s, i) => { const y = Number(s.season.slice(0, 4)); if (y % 20 === 0 && s.season.slice(0, 4) !== ss[i - 1]?.season.slice(0, 4)) svg += `<text class="ax" x="${(LW + NW + i * cw).toFixed(1)}" y="11">${y}</text><rect x="${(LW + NW + i * cw).toFixed(1)}" y="14" width="1" height="${H - 14}" fill="#eceef2"/>`; });
  keys.forEach((k, r) => {
    const y = top + r * ch, a = byWork.get(k), max = Math.max(...a), name = label(k);
    const tint = rgbOf((S.mode === "composers" ? hueOfComposer(k) : rvHue(k))[1]);
    svg += `<text class="lab" data-open="${esc(open(k))}" x="0" y="${y + 10}">${esc(name.length > cut ? name.slice(0, cut - 1) + "…" : name)}<title>${esc(name)}</title></text>`;
    svg += `<text class="ax" x="${LW + NW - 6}" y="${y + 10}" text-anchor="end">${total(a)}</text>`;
    a.forEach((n, i) => { if (n) svg += `<rect class="c" data-k="${k}" data-i="${i}" x="${(LW + NW + i * cw).toFixed(1)}" y="${y + 1}" width="${Math.max(cw - 0.6, 1).toFixed(1)}" height="${ch - 2}" rx="2" fill="rgba(${tint},${(0.22 + 0.78 * n / max).toFixed(2)})"/>`; });
  });
  body.innerHTML = `
    <div class="kinds">${chipsHTML(order, S.ro, "ro")} &nbsp; ${chipsHTML(size, S.rn, "rn")}</div>
    <p class="legend">${t(S.fset ? N("{a} of {b} in the nights the filters leave, one row each, one column per season.") : N("{a} of {b}, one row each, one column per season."), { a: S.mode === "composers" ? plural(Math.min(all, S.rn), "composer", "composers") : plural(Math.min(all, S.rn), "work", "works"), b: num(all) })} ${t("The number is its performances; the shade is each season against its own best, so a row shows its shape. Hover a square for the count, click it to open that season; click a name for its sheet.")}</p>
    <div class="mega-scroll heat-box"><div id="heat">${keys.length ? `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${t("By season")}">${svg}</svg>` : `<p class="hint">${t("Nothing here with these filters.")}</p>`}</div></div>
    ${S.mode === "works" ? `<h3 class="rep-h">${t("Whose music was played")}</h3><p class="legend" id="share-legend"></p><div class="mega-scroll"><div id="sharechart"></div></div>` : ""}
    ${HOUSE.features.language ? `<h3 class="rep-h">${t("In which language opera was sung")}</h3><p class="legend" id="lang-legend"></p><div class="mega-scroll"><div id="langchart"></div></div>` : ""}`;
  for (const b of body.querySelectorAll("[data-ro]")) b.addEventListener("click", () => go({ ro: b.dataset.ro === "total" ? null : b.dataset.ro }));
  for (const b of body.querySelectorAll("[data-rn]")) b.addEventListener("click", () => go({ rn: b.dataset.rn === "40" ? null : b.dataset.rn }));
  for (const el of body.querySelectorAll("rect.c")) {
    const k = Number(el.dataset.k), i = Number(el.dataset.i);
    hoverable(el, () => `<b>${esc(label(k))}</b><br>${esc(ss[i].season)}: ${plural(byWork.get(k)[i], "performance", "performances")}`);
    el.addEventListener("click", () => { hideTip(); go({ view: "season", s: ss[i].key }); });
  }
  wireLinks(body);
  if (S.mode === "works") drawComposerShare(rows);
  if (HOUSE.features.language) drawLanguages();
}
function drawComposerShare(rows) {
  const ss = S.seasons.seasons, perf = S.idx.performances, n = S.idx.composers.length;
  const per = Array.from({ length: n + 1 }, () => new Array(ss.length).fill(0));
  for (const i of rows) { const c = S.idx.work_composer[perf[i][1]]; per[c >= 0 ? c : n][S.rowSeason[i]]++; }
  const tot = c => per[c].reduce((x, y) => x + y, 0);
  const top = [...Array(n).keys()].sort((a, b) => tot(b) - tot(a)).slice(0, 10).filter(c => tot(c));
  const cw = Math.max(3, Math.min(9, (($("sharechart").parentElement.clientWidth || 900) - 24) / ss.length)), H = 150;
  const shareCol = (c, k) => runData().hue[c] < RV_HUE.length - 1 ? hueOfComposer(c)[1] : ["#aab3c0", "#c3cad4", "#d3d8e0"][k % 3];   // the same colour as everywhere
  let svg = "";
  ss.forEach((s, i) => {
    const all = per.reduce((a, row) => a + row[i], 0);
    if (!all) return;
    let y = H;
    const bands = top.map((c, k) => [S.idx.composers[c], per[c][i], shareCol(c, k), c]);
    const other = all - bands.reduce((a, b) => a + b[1], 0) - per[n][i];
    bands.push([t("other composers"), other, "#e4e6eb", -1], [t("composer not named"), per[n][i], "#f1f2f5", -2]);
    for (const [name, v, col, c] of bands) {
      if (!v) continue;
      const h = (v / all) * (H - 14); y -= h;
      svg += `<rect ${c >= 0 ? `class="sh" data-open="c:${esc(name)}"` : ""} x="${(i * cw).toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(cw - 0.6, 1).toFixed(1)}" height="${h.toFixed(1)}" fill="${col}"><title>${esc(s.season)}: ${esc(name)} ${t("{a} of {b}", { a: v, b: all })} (${Math.round(100 * v / all)}%)</title></rect>`;
    }
    const yy = Number(s.season.slice(0, 4));
    if (yy % 20 === 0 && s.season.slice(0, 4) !== ss[i - 1]?.season.slice(0, 4)) svg += `<text class="ax" x="${(i * cw).toFixed(1)}" y="10">${yy}</text>`;
  });
  $("sharechart").innerHTML = `<svg width="${cw * ss.length}" height="${H}" viewBox="0 0 ${cw * ss.length} ${H}" role="img" aria-label="${t("Composers' share of each season")}">${svg}</svg>`;
  $("share-legend").innerHTML = t(S.fset ? N("Each bar a season, split by composer, over the nights the filters leave.") : N("Each bar a season, split by composer.")) + " " + top.map((c, k) => `<i style="background:${shareCol(c, k)}"></i>${L.c(S.idx.composers[c])}`).join(" ") + ` <i style="background:#e4e6eb"></i>${t("others")} <i style="background:#f1f2f5"></i>${t("composer not named")}. ${esc(hn("composers"))}`;
  wireLinks($("sharechart")); wireLinks($("share-legend"));
}
const LANG_COL = { "German": "#d9c79a", "Italian": "#9dbde3", "French": "#b9a8dc", "Russian": "#a9d3bd", "English": "#f0b9a0", "not stated": "#eef0f3" };
function drawLanguages() {
  const ss = S.seasons.seasons, all = new Map();
  for (const s of ss) for (const [l, n] of Object.entries(s.language || {})) all.set(l, (all.get(l) || 0) + n);
  const order = [...all.keys()].sort((a, b) => (a === "not stated") - (b === "not stated") || all.get(b) - all.get(a));
  const extra = ["#e7c98a", "#a6d6d8", "#e8a9bd", "#d7e3a6", "#c8b6e2"];
  const tl = l => l.split(" and ").map(x => t(x)).join(` ${t("and")} `);
  const col = l => LANG_COL[l] || (l.includes(" and ") ? "#cfd6e2" : extra[order.indexOf(l) % extra.length]);
  const cw = Math.max(3, Math.min(9, (($("langchart").parentElement.clientWidth || 900) - 24) / ss.length)), H = 120;
  let svg = "";
  ss.forEach((s, i) => {
    const tot = Object.values(s.language || {}).reduce((a, b) => a + b, 0);
    if (!tot) return;
    let y = H;
    for (const l of order) {
      const n = (s.language || {})[l] || 0; if (!n) continue;
      const h = (n / tot) * (H - 16); y -= h;
      svg += `<rect x="${(i * cw).toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(cw - 0.6, 1).toFixed(1)}" height="${h.toFixed(1)}" fill="${col(l)}"><title>${esc(s.season)}: ${esc(tl(l))} ${t("{a} of {b}", { a: n, b: tot })}</title></rect>`;
    }
    const yy = Number(s.season.slice(0, 4));
    if (yy % 20 === 0 && s.season.slice(0, 4) !== ss[i - 1]?.season.slice(0, 4)) svg += `<text class="ax" x="${(i * cw).toFixed(1)}" y="11">${yy}</text>`;
  });
  $("langchart").innerHTML = `<svg width="${cw * ss.length}" height="${H}" viewBox="0 0 ${cw * ss.length} ${H}" role="img" aria-label="${t("Language of opera performances by season")}">${svg}</svg>`;
  $("lang-legend").innerHTML = `${esc(hn("language_intro"))} ` + order.map(l => `<i style="background:${col(l)}"></i>${esc(tl(l))} (${num(all.get(l))})`).join(" ") + `. ${esc(hn("language_after"))} ${t("This chart is over every night; filters do not change it.")}`;
}
async function drawProductionList(body) {
  const d = await loadProductions();
  const sorts = { nights: N("Longest-running"), first: N("By first night"), span: N("Longest-lived") };
  const sort = sorts[S.ro] ? S.ro : "nights";
  const rows = d.productions.map((p, k) => ({ p, k, n: S.fset ? d.rowsOf[k].filter(i => S.fset.has(i)).length : p.nights })).filter(x => x.n > 0 && d.rowsOf[x.k].some(i => S.idx.performances[i][2] !== "x"));  // closed nights are not a staging
  const span = p => Date.parse(p.last) - Date.parse(p.first);
  rows.sort((a, b) => sort === "first" ? a.p.first.localeCompare(b.p.first) : sort === "span" ? span(b.p) - span(a.p) : b.n - a.n);
  body.innerHTML = `<div class="kinds">${Object.entries(sorts).map(([k, l]) => `<button type="button" class="kind${k === sort ? " on" : ""}" data-ro="${k}">${t(l)}</button>`).join("")}</div>
    <p class="legend">${S.fset ? t("{n} with nights the filters leave (the number counts those).", { n: plural(rows.length, "production", "productions") }) : plural(rows.length, "production", "productions") + "."} ${esc(hn("productions_list"))}</p>
    <ol class="plist cols-list">${rows.slice(0, 300).map(({ p, n }) => `<li><button type="button" data-open="r:${esc(p.key)}"><span class="pn">${esc(p.title)}</span><span class="pc">${n.toLocaleString(LOCALE[LANG])}</span><span class="py">${years(p)}${p.direction ? ` · ${esc(p.direction)}` : ""}</span></button></li>`).join("")}</ol>
    ${rows.length > 300 ? `<p class="hint">${t("and {n} more: narrow them with a filter.", { n: rows.length - 300 })}</p>` : ""}`;
  for (const b of body.querySelectorAll("[data-ro]")) b.addEventListener("click", () => go({ ro: b.dataset.ro === "nights" ? null : b.dataset.ro }));
  wireLinks(body);
}
async function drawRoleList(body) {
  const d = await loadRoles();
  const works = S.fset ? new Set([...S.fset].map(i => S.idx.performances[i][1])) : null;
  const rows = d.rows.filter(r => !works || works.has(r.t)).sort((a, b) => b.nights - a.nights);
  body.innerHTML = `<p class="legend">${t(works ? N("{n} in the works the filters leave, by nights (all their nights: a role is the archive's label inside one work).") : N("{n}, by nights (all their nights: a role is the archive's label inside one work)."), { n: plural(rows.length, "role", "roles") })}</p>
    <ol class="plist cols-list">${rows.slice(0, 300).map(r => `<li><button type="button" data-open="rl:${esc(r.role)}\t${esc(r.title)}"><span class="pn">${esc(r.role)}</span><span class="pc">${r.nights.toLocaleString(LOCALE[LANG])}</span><span class="py">${esc(r.title)} · ${plural(r.people.length, "person", "people")}</span></button></li>`).join("")}</ol>
    ${rows.length > 300 ? `<p class="hint">${t("and {n} more: narrow them with a filter, for example a work.", { n: rows.length - 300 })}</p>` : ""}`;
  wireLinks(body);
}

// ---- People: who was in the filtered nights ------------------------------------------------------------
const FUNC_ORDER = ["stage", "conductor", "direction", "design", "choreography", "creation", "chorus", "other"];
const FUNC_SHORT = { stage: N("On stage"), conductor: N("Conductors"), direction: N("Stage directors"), design: N("Design"), choreography: N("Choreography"), creation: N("Music and text"), chorus: N("Chorus masters"), other: N("Other") };
const FUNC_ONE = { stage: N("on stage"), conductor: N("conductor"), direction: N("stage direction"), design: N("design"), choreography: N("choreography"), creation: N("music and text"), chorus: N("chorus master"), other: N("other credits") };
const FUNC_LONG = { stage: N("on stage (singers, dancers, actors)"), conductor: N("conductor"), direction: N("stage direction"), design: N("sets, costumes, lighting"), choreography: N("choreography"), chorus: N("chorus master"), creation: N("music, text, translation"), other: N("other credits") };
const funcLine = funcs => FUNC_ORDER.filter(f => funcs[f]).map(f => `${t(FUNC_ONE[f])} ${num(funcs[f])}`).join(" · ");
let plistShown = 150;
async function drawPeople() {
  const d = await loadPeople();
  // the people among the filters, each with their whole sheet here, side by side: the tab is about them
  const picked = S.filters.filter(f => f.k === "p"), cards = $("pcards"), token = renderToken;
  if (!picked.length) cards.innerHTML = "";
  else Promise.all(picked.map(f => sheetPerson(f.key))).then(html => {
    if (token !== renderToken) return;
    cards.innerHTML = html.map(h => `<article class="pcard sheet">${h}</article>`).join("");
    wireLinks(cards);
    for (const el of cards.querySelectorAll("[data-more]")) el.addEventListener("click", () => { S[el.dataset.more] = !S[el.dataset.more]; drawPeople(); });
  });
  $("people-with").textContent = picked.length ? t(S.fset && S.fset.size ? "Who was there on the nights the filters leave" : "No night has all of them together") : "";
  const el = $("kinds");
  el.innerHTML = `<button type="button" class="kind${S.kind ? "" : " on"}" data-k="">${t("Everyone")}</button>` +
    FUNC_ORDER.filter(f => d.rows.some(p => p.funcs[f])).map(f => `<button type="button" class="kind${S.kind === f ? " on" : ""}" data-k="${f}">${t(FUNC_SHORT[f])}</button>`).join("");
  for (const b of el.querySelectorAll(".kind")) b.addEventListener("click", () => { plistShown = 150; go({ k: b.dataset.k || null }); });
  let rows, score;
  if (S.fset) {
    // within the filters: how many of the nights they leave each person was in (nightcast: who was there)
    const nc = await loadNightcast();
    const m = new Map();
    for (const i of S.fset) for (const q of nc.rows[i]) if (q) m.set(q, (m.get(q) || 0) + 1);
    rows = [...m.entries()].map(([q, n]) => ({ ...(d.byId.get(String(q)) || { id: String(q), name: nameOf(q), funcs: {} }), fn: n }));
    score = p => p.fn;
  } else { rows = d.rows.slice(); score = p => S.kind ? p.funcs[S.kind] : p.n; }
  if (S.kind) rows = rows.filter(p => p.funcs[S.kind]);
  rows.sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name));
  const who = S.kind ? t("{n} with {f}", { n: plural(rows.length, "person", "people"), f: t(FUNC_LONG[S.kind] || d.functions[S.kind]) }) : plural(rows.length, "person", "people");
  $("people-sum").textContent = `${t(S.fset ? N("{who}, by how many of the nights the filters leave they were in.") : N("{who}, by performances."), { who })} ${t("Click a name for their sheet.")}`;
  $("plist").innerHTML = rows.slice(0, plistShown).map(p => `<li><button type="button" data-open="p:${p.id}">` +
    `<span class="pn">${esc(p.name)}</span><span class="pc">${score(p).toLocaleString(LOCALE[LANG])}</span>` +
    `<span class="py">${p.first !== undefined ? `${isoOfDay(p.first).slice(0, 4)}${isoOfDay(p.last).slice(0, 4) !== isoOfDay(p.first).slice(0, 4) ? `–${isoOfDay(p.last).slice(0, 4)}` : ""} · ` : ""}${esc(funcLine(p.funcs))}</span></button></li>`).join("");
  wireLinks($("plist"));
  const more = $("plist-more");
  more.hidden = rows.length <= plistShown;
  more.textContent = t("Show {a} more of {b}", { a: Math.min(150, rows.length - plistShown), b: num(rows.length - plistShown) });
  more.onclick = () => { plistShown += 150; drawPeople(); };
}

// ---- Milestones: premieres, first performances, new stagings, first nights, debuts, on this day --------
const FIRST_KINDS = { world: N("World premieres"), first: N("First performances"), staging: N("New stagings"), work: N("First night of each work"), debut: N("Debuts"), day: N("On this day") };
function firstKinds() {
  const marked = { world: N("world premiere"), first: N("first performance"), staging: N("new staging") };
  return Object.fromEntries(Object.entries(FIRST_KINDS).filter(([k]) => !marked[k] || HOUSE.features.markers.includes(marked[k])));
}
let firstsShown = 300;
async function drawFirsts() {
  const d = await loadFirsts(), fk = firstKinds();
  if (!fk[S.fkind]) S.fkind = Object.keys(fk)[0];
  const el = $("first-kind");
  el.innerHTML = Object.entries(fk).map(([k, l]) => `<button type="button" class="kind${k === S.fkind ? " on" : ""}" data-fk="${k}">${t(l)}</button>`).join("");
  for (const b of el.querySelectorAll(".kind")) b.addEventListener("click", () => { firstsShown = 300; go({ fk: b.dataset.fk }); });
  $("onday-controls").hidden = S.fkind !== "day";
  if (S.fkind === "day") { $("firsts-more").hidden = true; return drawOnThisDay(); }
  const perf = S.idx.performances, early = new Set(d.early_seasons);
  const isEarly = i => early.has(S.seasons.seasons[S.rowSeason[i]].season);
  const wl = t => `${cdot(t)}${L.w(titleOf(t))}${composerOfWork(t) ? ` <span class="what">(${L.c(composerOfWork(t))})</span>` : ""}`;
  const kindKey = { world: "world premiere", first: "first performance", staging: "new staging" };
  let items;
  if (kindKey[S.fkind]) items = d.marks.filter(m => m[1] === kindKey[S.fkind]).map(([i, , line]) => [i, `${wl(perf[i][1])} <span class="what">· ${esc(line)}</span>`]);
  else if (S.fkind === "work") items = d.first_nights.map(([i, w]) => [i, `${wl(w)}${isEarly(i) ? ` <span class="early">· ${t("already there in the first seasons of the house")}</span>` : ""}`]);
  else items = d.debuts.map(([i, pid, role]) => [i, `${L.p(String(pid))} <span class="what">· ${t("{role} in", { role: esc(role) })}</span> ${wl(perf[i][1])}${isEarly(i) ? ` <span class="early">· ${t("in the house from its first seasons")}</span>` : ""}`]);
  items = items.filter(([i]) => inFilter(i)).sort((a, b) => perf[a[0]][0] - perf[b[0]][0]);
  const counts = { world: hn("firsts_world"), first: hn("firsts_first"), staging: hn("firsts_staging"),
    work: t("the first night of each work in this data; in the first two seasons that only means it was already in the repertoire when the house opened"),
    debut: t("the first night of each person on stage, conducting, directing, designing or choreographing; in the first two seasons that only means they were in the company when the house opened") };
  $("first-legend").innerHTML = `${S.fset ? t("{n} among those the filters leave", { n: plural(items.length, "night", "nights") }) : plural(items.length, "night", "nights")}: ${esc(counts[S.fkind])}. ${t("By date, season by season.")}`;
  let html = "", last = null;
  for (const [i, label] of items.slice(0, firstsShown)) {
    const iso = isoOfDay(perf[i][0]), s = S.seasons.seasons[S.rowSeason[i]];
    if (s.key !== last) { if (last !== null) html += "</ul>"; html += `<h4>${L.s(s.key, s.season)}</h4><ul>`; last = s.key; }
    html += `<li>${L.n(iso)}<span>${label}</span></li>`;
  }
  $("firsts").innerHTML = items.length ? html + "</ul>" : `<p class="hint">${t("Nothing here with these filters.")}</p>`;
  const more = $("firsts-more");
  more.hidden = items.length <= firstsShown;
  more.textContent = t("Show {a} more of {b}", { a: Math.min(300, items.length - firstsShown), b: num(items.length - firstsShown) });
  more.onclick = () => { firstsShown += 300; drawFirsts(); };
  wireLinks($("firsts"));
}
function drawOnThisDay() {
  const [m, d] = (S.day || "").split("-").map(Number);
  $("onday-controls").innerHTML = `<label>${t("Day")} <select id="od-d">${Array.from({ length: 31 }, (_, k) => `<option${k + 1 === d ? " selected" : ""}>${k + 1}</option>`).join("")}</select></label>
    <label>${t("Month")} <select id="od-m">${MONTHS_LONG.map((n, k) => `<option value="${k + 1}"${k + 1 === m ? " selected" : ""}>${cap(n)}</option>`).join("")}</select></label>`;
  const set = () => go({ d: `${String($("od-m").value).padStart(2, "0")}-${String($("od-d").value).padStart(2, "0")}` });
  $("od-d").addEventListener("change", set); $("od-m").addEventListener("change", set);
  const mmdd = `${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`, perf = S.idx.performances;
  const days = [...S.byDay.keys()].filter(k => isoOfDay(k).slice(5) === mmdd && S.byDay.get(k).some(inFilter)).sort((a, b) => a - b);
  $("first-legend").innerHTML = t(S.fset ? N("Every {day} the filters leave: {n}.") : N("Every {day} in the data: {n}."), { day: dayMonth(d, m), n: plural(days.length, "year", "years") });
  $("firsts").innerHTML = days.length ? `<ul>${days.map(k => {
    const open = S.byDay.get(k).filter(i => perf[i][2] !== "x" && inFilter(i));
    const what = open.length ? open.map(i => `${L.w(titleOf(perf[i][1]))}${perf[i][3] ? ` <span class="what">· ${esc(nameOf(perf[i][3]))}</span>` : ""}`).join("; ") : `<span class="what">${t("closed")}</span>`;
    return `<li>${L.n(isoOfDay(k), isoOfDay(k).slice(0, 4))}<span>${what}</span></li>`;
  }).join("")}</ul>` : `<p class="hint">${t("Nothing on {day} with these filters.", { day: dayMonth(d, m) })}</p>`;
  wireLinks($("firsts"));
}

// ---- the side panel: the sheet of a night, a work, a composer, a person, a production, a role ---------
function openSheet(spec) { go({ open: spec }); }
function sheetActions(spec, label) {
  // what a sheet can do with its thing: make it a filter (or stop), compare it
  const filterable = /^(w|c|p|r):/.test(spec);
  const on = filterable && S.filters.some(f => filterKey(f) === spec);
  return `<div class="actions">${filterable ? `<button type="button" class="act${on ? " on" : ""}" data-filter="${esc(spec)}">${on ? t("✓ Filtering by this · remove") : t(label)}</button>` : ""}
    ${filterable ? `<button type="button" class="act" data-cmp="${esc(spec)}">${t("Compare…")}</button>` : ""}</div>${elsewhereHTML(spec)}`;
}
// under the name of a person, work or composer: the figures of the sheet are this house's alone
const hereLine = () => `<p class="here">${t("At {house}", { house: esc(HOUSE.brand) })}</p>`;
function elsewhereHTML(spec) {
  // the same person, work or composer in another house's archive, one click to its page there
  const i = spec.indexOf(":"), k = spec.slice(0, i), key = spec.slice(i + 1);
  const list = S.elsewhere && S.elsewhere[k] && S.elsewhere[k][key];
  if (!list) return "";
  return `<div class="elsewhere"><h3>${t("In other houses")}</h3>${list.map(([h, there, label, n, first, last, how, tier]) => {
    const H = S.elsewhere.houses[h], sp = `${k}:${there}`;
    const url = `${H.url}?f=${encodeURIComponent(sp)}&open=${encodeURIComponent(sp)}`;
    const span = first.slice(0, 4) === last.slice(0, 4) ? first.slice(0, 4) : `${first.slice(0, 4)}–${last.slice(0, 4)}`;
    return `<a class="else-link" href="${esc(url)}"><span class="else-h">${t("{x} at the {house}", { x: esc(label), house: esc(H.brand) })}</span>
      <span class="else-n">${plural(n, "performance", "performances")}, ${span} ›</span></a>
      <p class="what">${tier === 3 ? `${esc(how.replace(/^checked by hand: /, t("Checked by hand:") + " "))}` : `${how === "same name" ? t("Linked by name") : t("Linked: {how}", { how: esc(tData(how)) })}. ${t("Neither archive says so itself")}`}.</p>`;
  }).join("")}</div>`;
}
async function drawDrawer() {
  const dr = $("drawer"), body = $("drawer-body");
  // in People, a person among the filters already has the whole sheet in the main window: no second copy at the side
  const dup = S.view === "people" && S.open && S.open.startsWith("p:") && S.filters.some(f => filterKey(f) === S.open);
  if (!S.open || dup) { dr.hidden = true; document.body.classList.remove("has-drawer"); return; }
  dr.hidden = false; document.body.classList.add("has-drawer");
  const i = S.open.indexOf(":"), k = S.open.slice(0, i), key = S.open.slice(i + 1);
  $("drawer-kind").textContent = t({ n: N("night"), w: N("work"), c: N("composer"), p: N("person"), r: N("production"), rl: N("role") }[k] || "");
  body.innerHTML = `<p class="hint">${t("Loading…")}</p>`;
  const spec = S.open;
  try {
    const html = await ({ n: sheetNight, w: sheetWork, c: sheetComposer, p: sheetPerson, r: sheetProduction, rl: sheetRole }[k] || (() => ""))(key);
    if (S.open !== spec) return;
    body.innerHTML = html || `<p class="hint">${t("Nothing to show.")}</p>`;
    const wi = k === "w" ? S.idx.titles.indexOf(key) : -1, ci = k === "c" ? S.idx.composers.indexOf(key) : -1;
    dr.style.setProperty("--k", wi >= 0 ? rvHue(wi)[1] : ci >= 0 ? hueOfComposer(ci)[1] : "var(--accent)");
  } catch (e) { console.error(e); body.innerHTML = `<p class="hint">${t("This could not be loaded. Reload the page to try again.")}</p>`; }
  body.scrollTop = 0;
  wireLinks(body);
  for (const el of body.querySelectorAll("[data-more]")) el.addEventListener("click", () => { S[el.dataset.more] = !S[el.dataset.more]; drawDrawer(); });
}

// A career, season by season: a tile for every night (a solid stretch where they would be too thin), in the colour of
// what the reader chooses: composer, work, conductor or house. The choice is kept for every sheet of the same kind of
// thing. By house, the nights in the other archives come from elsewhere.json. (chassis 2.9)
const CH_MORE = ["#8a5a44", "#343c6e", "#86a62f", "#58aed4"], CH_REST = "#b3bcc8";
const CH_PAL = [...RV_HUE.slice(0, -1).map(h => h[1]), ...CH_MORE];
const CH_MODES = { composer: N("Composer"), work: N("Work"), conductor: N("Conductor"), house: N("House") };
const CH_OF = { p: ["composer", "work", "house"], w: ["conductor", "house"], c: ["work", "conductor", "house"], r: ["conductor"] };
let chBy = {};
try { chBy = JSON.parse(localStorage.getItem("opera-colour-by") || "{}") || {}; } catch (e) { /* private window */ }
const chTint = hex => `rgba(${rgbOf(hex)},.17)`;
function careerChart(rows, spec) {
  const perf = S.idx.performances, ss = S.seasons.seasons, k = spec.slice(0, spec.indexOf(":")), key = spec.slice(k.length + 1);
  const others = (S.elsewhere && S.elsewhere[k] && S.elsewhere[k][key] || []).filter(x => x[8]);
  const modes = CH_OF[k].filter(m => m !== "house" || others.length), by = modes.includes(chBy[k]) ? chBy[k] : modes[0];
  const none = { by, work: () => CH_REST, html: "" };
  if (!rows.length) return none;
  const catOf = { composer: i => S.idx.work_composer[perf[i][1]], work: i => perf[i][1], conductor: i => perf[i][3] || -1, house: () => HOUSE.id }[by];
  // year of the season -> what -> its nights
  const years = new Map(), total = new Map();
  const add = (y, c, n) => { if (!years.has(y)) years.set(y, new Map()); const m = years.get(y); m.set(c, (m.get(c) || 0) + n); total.set(c, (total.get(c) || 0) + n); };
  for (const i of rows) add(Number(ss[S.rowSeason[i]].season.slice(0, 4)), catOf(i), 1);
  if (by === "house") for (const x of others) for (const q of x[8].split(" ")) { const [y, n] = q.split(":").map(Number); add(y, x[0], n); }
  const cats = [...total.keys()].sort((a, b) => (a === -1) - (b === -1) || total.get(b) - total.get(a));
  const name = c => by === "house" ? (c === HOUSE.id ? HOUSE.brand : S.elsewhere.houses[c].brand) : c === -1 ? t(by === "composer" ? "no composer" : "not named") : by === "composer" ? S.idx.composers[c] : by === "work" ? titleOf(c) : nameOf(c);
  // a composer keeps the colour it has in the calendar; the ones without it there take colours nobody has
  const col = new Map();
  let extra = 0;
  const brands = [HOUSE.brand, ...Object.values(S.elsewhere && S.elsewhere.houses || {}).map(h => h.brand)].sort();   // a house has one colour on every page
  cats.forEach((c, j) => {
    if (c === -1) return col.set(c, CH_REST);
    const h = by === "composer" ? runData().hue[c] : -1;
    col.set(c, by === "composer" ? (h < RV_HUE.length - 1 ? RV_HUE[h][1] : CH_MORE[extra++] || CH_REST) : by === "house" ? CH_PAL[brands.indexOf(name(c)) % CH_PAL.length] : CH_PAL[j] || CH_REST);
  });
  // the axis: from the first season to the last, never so short that the tiles turn into slabs
  const ys = [...years.keys()], now = Number(ss[ss.length - 1].season.slice(0, 4));
  let a = Math.min(...ys), b = Math.max(...ys);
  while (b - a < 23) { if (b < now) b++; a--; }
  const keyOf = new Map(ss.map(s => [Number(s.season.slice(0, 4)), s]));
  const max = Math.max(...[...years.values()].map(m => [...m.values()].reduce((x, y) => x + y, 0)));
  const u = Math.min(11, 132 / max), tiles = u >= 4, step = [5, 10, 20, 25, 50].find(q => (b - a) / q <= 8) || 50;
  let cols = "";
  for (let y = a; y <= b; y++) {
    const m = years.get(y), s = keyOf.get(y), list = m ? cats.filter(c => m.has(c)) : [], n = list.reduce((x, c) => x + m.get(c), 0);
    const tip = m ? `${s ? s.season : y} · ${plural(n, "night", "nights")}: ${list.slice(0, 6).map(c => `${name(c)} ${m.get(c)}`).join(", ")}${list.length > 6 ? "…" : ""}` : "";
    cols += `<span class="col${y % step ? "" : " tick"}"${m && s && (by !== "house" || m.has(HOUSE.id)) ? ` data-season="${s.key}"` : ""}${m ? ` data-tip="${esc(tip)}"` : ""}>` +
      list.map(c => tiles ? `<i style="background:${col.get(c)}"></i>`.repeat(m.get(c)) : `<i style="background:${col.get(c)};height:${(m.get(c) * u).toFixed(2)}px"></i>`).join("") +
      (y % step ? "" : `<em>${y}</em>`) + `</span>`;
  }
  const open = c => by === "composer" ? `c:${S.idx.composers[c]}` : by === "work" ? `w:${titleOf(c)}` : by === "conductor" ? `p:${c}` : "";
  const top = cats.filter(c => col.get(c) !== CH_REST), rest = cats.filter(c => col.get(c) === CH_REST).reduce((x, c) => x + total.get(c), 0);
  const chip = c => { const st = ` style="--c:${chTint(col.get(c))};--k:${col.get(c)}"`, tx = `${esc(name(c))}<small>${num(total.get(c))}</small>`;
    return open(c) ? `<button type="button" class="rv-key" data-open="${esc(open(c))}"${st}>${tx}</button>` : `<span class="rv-key still"${st}>${tx}</span>`; };
  return { by, lead: col.get(cats[0]),
    work: w => by === "work" ? col.get(w) || CH_REST : by === "composer" ? col.get(S.idx.work_composer[w]) || CH_REST : rvHue(w)[1],
    composer: c => by === "composer" ? col.get(c) || CH_REST : hueOfComposer(c)[1],
    html: `<div class="career${tiles ? " nightly" : ""}" style="--u:${u.toFixed(2)}px">
      ${modes.length > 1 ? `<div class="career-by">${t("Colour by")} <span class="segs">${modes.map(m => `<button type="button" class="seg${m === by ? " on" : ""}" aria-pressed="${m === by}" data-by="${k}:${m}">${t(CH_MODES[m])}</button>`).join("")}</span></div>` : ""}
      <div class="career-bars" role="img" aria-label="${t("Nights per season")}" style="height:${Math.ceil(max * u) + 6}px">${cols}</div>
      <div class="career-keys">${top.map(chip).join("")}${rest ? `<span class="rv-key still" style="--c:#eef1f5;--k:${CH_REST}">${t("others")}<small>${num(rest)}</small></span>` : ""}</div>
      ${by === "house" ? `<p class="hint">${t("The nights in every house of this site; the rest of the sheet is {house} alone.", { house: esc(HOUSE.brand) })}</p>` : ""}</div>` };
}
// the colour is chosen again: the sheets are drawn anew where they are, without moving the page
async function setColourBy(v) {
  const [k, m] = v.split(":"), body = $("drawer-body"), y = body.scrollTop;
  chBy[k] = m;
  try { localStorage.setItem("opera-colour-by", JSON.stringify(chBy)); } catch (e) { /* private window */ }
  if (S.view === "people") drawPeople();
  if (S.open) { await drawDrawer(); body.scrollTop = y; }
}
const cbar = (colour, n, max) => `style="background:linear-gradient(90deg,${chTint(colour)} ${(100 * n / max).toFixed(1)}%,transparent 0)"`;
const dot = colour => `<i class="cdot" style="background:${colour}"></i>`;
function rolesTable(entries, people, markConductor) {
  // cast rows are [role, person, extra, note, function], team rows [credit, person, note, function]
  const rows = [];
  for (const e of entries) {
    const [role, pid, extra, note, f] = e.length === 5 ? e : [e[0], e[1], "", e[2], e[3]];
    const who = { pid, name: (people[pid] || nameOf(pid)) + (extra ? ` ${extra}` : ""), note };
    const last = rows[rows.length - 1];
    if (last && last.role === role) last.who.push(who); else rows.push({ role, f, who: [who] });
  }
  return `<table class="roles"><tbody>${rows.map(r => `<tr${markConductor && r.f === "conductor" ? ' class="lead"' : ""}><th scope="row">${esc(r.role)}</th><td>` +
    r.who.map(w => `${w.pid ? L.p(w.pid, w.name) : esc(w.name)}${S.filters.some(f => f.k === "p" && f.key === String(w.pid)) ? " ●" : ""}${w.note ? `<span class="note">${esc(w.note)}</span>` : ""}`).join(", ") + `</td></tr>`).join("")}</tbody></table>`;
}
function filteredSteps(iso) {
  // with filters on, step through the nights they leave: Pavarotti's previous and next night, not the house's
  if (!S.fdays || !S.fdays.size) return "";
  const days = S.fdaysSorted && S.fdaysSorted.src === S.fdays ? S.fdaysSorted.list : [...S.fdays].sort((a, b) => a - b);
  S.fdaysSorted = { src: S.fdays, list: days };
  const d = dayOfIso(iso);
  let lo = 0, hi = days.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (days[m] < d) lo = m + 1; else hi = m; }
  const prev = lo > 0 ? days[lo - 1] : null, next = days[lo] === d ? days[lo + 1] : days[lo];
  const pos = days[lo] === d ? t("night {a} of {b} the filters leave", { a: num(lo + 1), b: num(days.length) }) : t("{n} nights the filters leave", { n: num(days.length) });
  return `<div class="night-steps filtered-steps">${prev != null ? L.n(isoOfDay(prev), t("‹ previous")) : ""} <span class="what">${pos}</span> ${next != null ? L.n(isoOfDay(next), t("next ›")) : ""}</div>`;
}
async function sheetNight(iso) {
  const s = seasonOfIso(iso);
  const [d, pd] = await Promise.all([loadSeason(s.key), loadProductions()]);
  const list = d.nights.get(iso) || [], open = list.filter(p => !isClosed(p));
  const dates = [...d.nights.keys()].sort(), i = dates.indexOf(iso);
  const work = p => {
    const cond = p.credits.concat(p.cast).find(e => e[e.length - 1] === "conductor" && e[1]);
    const meta = [p.time, p.type].filter(Boolean).map(esc).concat(p.composer ? [L.c(p.composer)] : []).concat(cond ? [`${t("conductor")} ${L.p(cond[1], d.people[cond[1]])}`] : []).concat([p.venue, p.guest, p.date_extra].filter(Boolean).map(esc)).join(" · ");
    const team = p.credits.filter(e => !(p.composer_id && e[1] === p.composer_id && e[3] === "creation"));
    const st = pd.ofPerf.get(String(p.id));
    let staging = "";
    if (st) { const [k, counter, how] = st, x = pd.productions[k], pos = pd.idsOf[k].indexOf(String(p.id)) + 1;
      staging = `<p class="staging-link">${L.r(x.key, `${t("Production")} ${years(x)}`)}: ${t("night {a} of its {b}", { a: pos, b: x.nights })}${counter && how === "catalogue" ? ` <span class="what">${t("(the night's own counter says {n})", { n: counter })}</span>` : ""}</p>`; }
    const wi = S.idx.titles.indexOf(p.work || p.title);
    return `<article class="work${p.announced ? " announced" : ""}"${wi >= 0 ? ` style="--k:${rvHue(wi)[1]}"` : ""}>
      ${p.announced ? `<p class="ann">${t("Announced in the house's programme, not yet in its archive: what was planned, not necessarily what happened.")}</p>` : ""}
      <h3>${L.w(p.work || p.title, p.title)}</h3>
      <p class="meta">${meta}</p>${staging}
      ${p.description ? `<p class="desc">${esc(p.description.split(" | ").join("\n"))}</p>` : ""}
      ${p.cast.length ? rolesTable(p.cast, d.people, true) : `<p class="hint">${t("No cast recorded.")}</p>`}
      ${team.length ? `<details class="team"><summary>${t("Production team")} (${team.length})</summary>${rolesTable(team, d.people)}</details>` : ""}
      ${p.url ? `<p class="src"><a href="${esc(p.url)}" rel="noopener">${t("This performance in the archive")}</a></p>` : ""}
    </article>`;
  };
  return `<h2>${esc(longDate(iso))}</h2>
    <p class="facts">${open.length ? plural(open.length, "performance", "performances") : t("no performance")} · ${t("season {s}", { s: L.s(s.key, s.season) })}</p>
    ${hn("cast_scope") && open.length ? `<p class="hint cast-scope">${esc(hn("cast_scope"))}</p>` : ""}
    <div class="night-steps">
      ${i > 0 ? L.n(dates[i - 1], t("‹ previous night")) : ""} ${i >= 0 && i < dates.length - 1 ? L.n(dates[i + 1], t("next night ›")) : ""}
    </div>
    ${filteredSteps(iso)}
    ${!list.length ? `<p class="hint">${t("Nothing recorded on this day.")}</p>` : open.length ? open.map(work).join("") : `<p class="hint">${t("The archive marks this day as closed: no performance.")}</p>`}`;
}
function workStats(rows) {
  const perf = S.idx.performances, n = S.seasons.seasons.length, c = new Array(n).fill(0);
  for (const i of rows) c[S.rowSeason[i]]++;
  const on = c.map((v, i) => v ? i : -1).filter(i => i >= 0);
  if (!on.length) return null;
  let peak = on[0], gap = 0, gapFrom = null, revivals = 0;
  for (const i of on) if (c[i] > c[peak]) peak = i;
  for (let j = 1; j < on.length; j++) { const g = on[j] - on[j - 1] - 1; if (g > gap) { gap = g; gapFrom = [on[j - 1], on[j]]; } if (g >= 3) revivals++; }
  let first = rows[0], last = rows[0];
  for (const i of rows) { if (perf[i][0] < perf[first][0]) first = i; if (perf[i][0] > perf[last][0]) last = i; }
  return { total: rows.length, seasons: on.length, peak, peakN: c[peak], gap, gapFrom, revivals, first, last };
}
async function sheetWork(w) {
  const ti = S.idx.titles.indexOf(w);
  if (ti < 0) return `<h2>${esc(w)}</h2><p class="hint">${t("Not in the data.")}</p>`;
  const rows = repData().rowsOf[ti], s0 = workStats(rows), ss = S.seasons.seasons, perf = S.idx.performances;
  if (!s0) return `<h2>${esc(w)}</h2><p class="hint">${t("No performance in the data.")}</p>`;
  const [pd, rd, fd] = await Promise.all([loadProductions(), loadRoles(), loadFirsts()]);
  const comp = composerOfWork(ti);
  const cond = new Map(); for (const i of rows) { const c = perf[i][3]; if (c) cond.set(c, (cond.get(c) || 0) + 1); }
  const topCond = [...cond.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
  const stagings = pd.productions.filter(p => p.title === w).sort((a, b) => a.first.localeCompare(b.first));
  const roles = rd.rows.filter(r => r.title === w).sort((a, b) => a.order - b.order || b.nights - a.nights).slice(0, 14);
  const rowSet = new Set(rows), marks = fd.marks.filter(m => rowSet.has(m[0]));
  return `<h2>${esc(w)}</h2>${hereLine()}
    <p class="facts">${comp ? `${t("by {c}", { c: L.c(comp) })} · ` : `<span class="what">${t("composer not named by the archive")}</span> · `}${t("{a} in {b}", { a: plural(s0.total, "performance", "performances"), b: plural(s0.seasons, "season", "seasons") })} · ${t("first {a}, last {b}", { a: L.n(isoOfDay(perf[s0.first][0])), b: L.n(isoOfDay(perf[s0.last][0])) })} · ${t("most in {s} ({n})", { s: L.s(ss[s0.peak].key, ss[s0.peak].season), n: s0.peakN })}<br>
      ${s0.gap ? t("longest absence: {n}, between {a} and {b}", { n: plural(s0.gap, "season", "seasons"), a: esc(ss[s0.gapFrom[0]].season), b: esc(ss[s0.gapFrom[1]].season) }) : t("never absent for a whole season between its first and last")}${s0.revivals ? ` · ${t(s0.revivals === 1 ? N("came back once after three or more seasons away") : N("came back {n} times after three or more seasons away"), { n: s0.revivals })}` : ""}</p>
    ${sheetActions(`w:${w}`, N("Filter by this work"))}
    <h3>${t("Performances per season")}</h3>${careerChart(rows, `w:${w}`).html}
    ${marks.length ? `<h3>${t("Milestones the archive marks")}</h3><p>${marks.map(([i, k, line]) => `${L.n(isoOfDay(perf[i][0]))} ${esc(t(k))} <span class="what">(${esc(line)})</span>`).join(" · ")}</p>` : ""}
    ${stagings.length ? `<h3>${t("Productions")}</h3><table class="ptable"><tbody>${stagings.map(p => `<tr><td>${L.r(p.key, years(p))}</td><td class="n">${p.nights}</td><td>${esc(p.direction || "")}</td></tr>`).join("")}</tbody></table>` : ""}
    ${topCond.length ? `<h3>${t("Conductors most often")}</h3><table class="ptable"><tbody>${topCond.map(([q, n]) => `<tr><td>${L.p(q)}</td><td class="n">${n}</td></tr>`).join("")}</tbody></table>` : ""}
    ${roles.length ? `<h3>${t("Roles, and who had them most")}</h3><table class="ptable"><tbody>${roles.map(r => `<tr><td>${L.rl(r.role, w)}</td><td>${[...r.people].sort((a, b) => b[1] - a[1]).slice(0, 4).map(p => `${L.p(String(p[0]))} (${p[1]})`).join(", ")}</td></tr>`).join("")}</tbody></table>` : ""}`;
}
function sheetComposer(c) {
  const D = repData(), perf = S.idx.performances, ss = S.seasons.seasons, ci = S.idx.composers.indexOf(c);
  const works = S.idx.titles.map((_, t) => t).filter(t => S.idx.work_composer[t] === ci && D.rowsOf[t].length).sort((a, b) => D.rowsOf[b].length - D.rowsOf[a].length);
  const rows = works.flatMap(t => D.rowsOf[t]);
  if (!rows.length) return `<h2>${esc(c)}</h2><p class="hint">${t("No performance in the data.")}</p>`;
  const total = perf.filter(r => r[2] !== "x").length, s0 = workStats(rows);
  const cond = new Map(); for (const i of rows) { const q = perf[i][3]; if (q) cond.set(q, (cond.get(q) || 0) + 1); }
  const topCond = [...cond.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
  const chart = careerChart(rows, `c:${c}`), maxW = D.rowsOf[works[0]].length;
  const span = t => { const x = workStats(D.rowsOf[t]); return `${esc(ss[S.rowSeason[x.first]].season)}${x.seasons > 1 ? `–${esc(ss[S.rowSeason[x.last]].season)}` : ""}`; };
  return `<h2>${esc(c)}</h2>${hereLine()}
    <p class="facts">${t("{a} of {b}, {pct}% of every performance in the data", { a: plural(rows.length, "performance", "performances"), b: plural(works.length, "work", "works"), pct: num((100 * rows.length / total).toFixed(1)) })} · ${t("most in {s} ({n})", { s: L.s(ss[s0.peak].key, ss[s0.peak].season), n: s0.peakN })}</p>
    ${sheetActions(`c:${c}`, N("Filter by this composer"))}
    <h3>${t("Performances per season")}</h3>${chart.html}
    <h3>${t("Works")}</h3><table class="ptable"><tbody>${works.slice(0, 40).map(t => `<tr><td ${cbar(chart.by === "work" ? chart.work(t) : rvHue(t)[1], D.rowsOf[t].length, maxW)}>${L.w(titleOf(t))}</td><td class="n">${D.rowsOf[t].length}</td><td class="d">${span(t)}</td></tr>`).join("")}</tbody></table>${works.length > 40 ? `<p class="hint">${t("and {n} more.", { n: works.length - 40 })}</p>` : ""}
    ${topCond.length ? `<h3>${t("Conductors most often")}</h3><table class="ptable"><tbody>${topCond.map(([q, n]) => `<tr><td>${L.p(q)}</td><td class="n">${n}</td></tr>`).join("")}</tbody></table>` : ""}
    <p class="hint">${esc(hn("composers"))}</p>`;
}
async function sheetPerson(pid) {
  const [d, shard, pd] = await Promise.all([loadPeople(), loadShard(pid), loadProductions()]);
  const me = shard.people[pid], row = d.byId.get(pid);
  if (!me || !row) return `<h2>${esc(nameOf(pid))}</h2><p class="hint">${t("No performances for this person in the data.")}</p>`;
  const perf = S.idx.performances;
  const nights = [...new Set(me.performances.map(x => x[0]))];
  const seasonsOn = new Set(nights.map(i => S.rowSeason[i]));
  const roles = new Map();
  for (const [i, r, isCast] of me.performances) {
    const key = `${r}|${perf[i][1]}`;
    const e = roles.get(key) || { role: S.idx.roles[r], w: perf[i][1], title: titleOf(perf[i][1]), n: 0, first: perf[i][0], last: perf[i][0], cast: isCast };
    e.n++; e.first = Math.min(e.first, perf[i][0]); e.last = Math.max(e.last, perf[i][0]);
    roles.set(key, e);
  }
  const roleRows = [...roles.values()].sort((a, b) => a.first - b.first);
  const works = new Map(); for (const i of nights) works.set(perf[i][1], (works.get(perf[i][1]) || 0) + 1);
  const workRows = [...works.entries()].sort((a, b) => b[1] - a[1]);
  const comps = new Map(); for (const [t, n] of works) { const c = S.idx.work_composer[t]; if (c >= 0) comps.set(c, (comps.get(c) || 0) + n); }
  const compRows = [...comps.entries()].sort((a, b) => b[1] - a[1]);
  const prods = new Map(); for (const i of nights) { const k = pd.prodOfRow.get(i); if (k !== undefined) prods.set(k, (prods.get(k) || 0) + 1); }
  const prodRows = [...prods.entries()].sort((a, b) => b[1] - a[1]);
  const isConductor = (row.funcs.conductor || 0) >= (row.funcs.stage || 0) && row.funcs.conductor;
  const chart = careerChart(nights, `p:${pid}`);
  const show = S.allRoles ? roleRows : roleRows.slice(0, 30);
  const table = (title, rows, cell) => rows.length ? `<h3>${title}</h3><table class="ptable"><tbody>${rows.map(cell).join("")}</tbody></table>` : "";
  return `<h2>${esc(row.name)}</h2>${hereLine()}
    <p class="facts">${t("{a} in {b}", { a: plural(nights.length, "performance", "performances"), b: plural(seasonsOn.size, "season", "seasons") })} · ${t("first {a}, last {b}", { a: L.n(isoOfDay(row.first)), b: L.n(isoOfDay(row.last)) })}<br>${esc(funcLine(me.functions))}</p>
    ${sheetActions(`p:${pid}`, N("Filter by this person"))}
    ${HOUSE.archive.person_url ? `<p class="src"><a href="${esc(HOUSE.archive.person_url.replace("{id}", pid))}" rel="noopener">${t("In the archive")}</a></p>` : ""}
    <h3>${t("Nights per season")}</h3>${chart.html}
    <h3>${t("Roles and credits, in the order they first had them")}</h3>
    <table class="ptable"><thead><tr><th>${t("Role or credit")}</th><th>${t("Work")}</th><th>${t("Nights")}</th><th>${t("First|night")}</th></tr></thead><tbody>
      ${show.map(e => `<tr><td>${e.cast ? L.rl(e.role, e.title) : esc(e.role)}</td><td>${dot(chart.work(e.w))}${L.w(e.title)}</td><td class="n">${e.n}</td><td class="d">${L.n(isoOfDay(e.first))}</td></tr>`).join("")}
    </tbody></table>
    ${roleRows.length > 30 ? `<button type="button" class="showall" data-more="allRoles">${S.allRoles ? t("Show the first 30") : t("Show all {n}", { n: roleRows.length })}</button>` : ""}
    ${table(t("Works"), workRows.slice(0, 15), ([t, n]) => `<tr><td ${cbar(chart.work(t), n, workRows[0][1])}>${L.w(titleOf(t))}</td><td class="n">${n}</td></tr>`)}
    ${table(t("Composers"), compRows.slice(0, 10), ([c, n]) => `<tr><td ${cbar(chart.composer(c), n, compRows[0][1])}>${L.c(S.idx.composers[c])}</td><td class="n">${n}</td></tr>`)}
    ${table(t("Productions"), prodRows.slice(0, 12), ([k, n]) => `<tr><td>${L.r(pd.productions[k].key, `${pd.productions[k].title} · ${years(pd.productions[k])}`)}</td><td class="n">${n}</td></tr>`)}
    ${table(t("On stage with them most often"), me.partners.slice(0, 12), ([q, n]) => `<tr><td>${L.p(q)}</td><td class="n">${n}</td></tr>`)}
    ${table(isConductor ? t("On stage under them most often") : t("Their conductors most often"), me.with_conductor.slice(0, 12), ([q, n]) => `<tr><td>${L.p(q)}</td><td class="n">${n}</td></tr>`)}
    <p class="hint">${t("Nights are counted once even with two credits that night. \"On stage\" counts singers, dancers and actors alike, as the archive lists them in the cast.")}</p>`;
}
async function sheetProduction(key) {
  const d = await loadProductions(), k = d.byKey.get(key);
  if (k === undefined) return `<p class="hint">${t("This production is not in the data.")}</p>`;
  const p = d.productions[k], ti = S.idx.titles.indexOf(p.title), comp = ti >= 0 ? composerOfWork(ti) : "";
  const facts = p.check
    ? `${t("Production of {a}, last night {b}", { a: L.n(p.first, longDate(p.premiere || p.first)), b: L.n(p.last, longDate(p.last)) })}<br>${plural(p.nights, "night", "nights")} · ${esc(tData(p.check))}`
    : `${t("First seen {a}", { a: L.n(p.first, longDate(p.first)) })} ${p.premiere_in_data ? t("(its first night)") : t("(the archive's count already at {n})", { n: p.first_counter })}, ${t("last seen {b}", { b: L.n(p.last, longDate(p.last)) })}<br>${t("{n}: {c} counted by the archive", { n: plural(p.nights, "night", "nights"), c: p.counted })}`;
  return `<h2>${L.w(p.title)}</h2>
    <p class="facts">${comp ? `${t("by {c}", { c: L.c(comp) })} · ` : ""}${facts}</p>
    ${p.direction || p.design ? `<p class="facts">${p.direction ? `${t("Stage direction")}: ${esc(p.direction)}` : ""}${p.direction && p.design ? " · " : ""}${p.design ? `${t("Design")}: ${esc(p.design)}` : ""}</p>` : ""}
    ${sheetActions(`r:${key}`, N("Filter by this production"))}
    <h3>${t("Nights per season")}</h3>${careerChart(d.rowsOf[k], `r:${key}`).html}
    ${p.conductors.length ? `<h3>${t("Conductors")}</h3><p>${p.conductors.map(([q, n]) => `${L.p(q)} (${n})`).join(", ")}</p>` : ""}
    <h3>${t("Cast, role by role")}</h3>
    <table class="ptable"><tbody>${p.cast.map(([role, who]) => `<tr><td>${L.rl(role, p.title)}</td><td>${who.map(([q, n]) => `${L.p(q)} (${n})`).join(", ")}</td></tr>`).join("")}</tbody></table>
    <p class="hint">${t("The team is the one credited on most of its nights; cast and conductors are counted over all its nights, up to four people per role.")}</p>`;
}
async function sheetRole(key) {
  const [role, w] = key.split("\t");
  const d = await loadRoles(), r = d.rows.find(x => x.title === w && x.role === role);
  if (!r) return `<h2>${esc(role)}</h2><p class="hint">${t("Not in the data.")}</p>`;
  const ppl = S.allRoles ? r.people : r.people.slice(0, 60);
  const d0 = Math.min(...r.people.map(p => p[2])), d1 = Math.max(...r.people.map(p => p[3]));
  const y0 = Number(isoOfDay(d0).slice(0, 4)), y1 = Number(isoOfDay(d1).slice(0, 4)) + 1;
  const W = 560, LW = 180, rowH = 18, top = 16, H = top + ppl.length * rowH + 4;
  const x = day => LW + ((Number(isoOfDay(day).slice(0, 4)) + (Number(isoOfDay(day).slice(5, 7)) - 1) / 12 - y0) / Math.max(1, y1 - y0)) * (W - LW - 34);
  const step = Math.max(5, Math.ceil((y1 - y0) / 6 / 5) * 5);
  let axis = "";
  for (let y = Math.ceil(y0 / step) * step; y <= y1; y += step) { const xx = LW + ((y - y0) / Math.max(1, y1 - y0)) * (W - LW - 34); axis += `<text class="ax" x="${xx.toFixed(1)}" y="11">${y}</text><rect x="${xx.toFixed(1)}" y="13" width="1" height="${H - 13}" fill="#eceef2"/>`; }
  const max = Math.max(...r.people.map(p => p[1]));
  const bars = ppl.map(([pid, n, a, b], j) => { const y = top + j * rowH, name = nameOf(pid), xa = x(a), xb = Math.max(x(b), xa + 3);
    return `<text class="lab" data-open="p:${pid}" x="0" y="${y + 12}">${esc(name.length > 27 ? name.slice(0, 26) + "…" : name)}<title>${esc(name)}</title></text>` +
      `<rect class="st" data-open="p:${pid}" x="${xa.toFixed(1)}" y="${y + 3}" width="${(xb - xa).toFixed(1)}" height="12" rx="3" fill="rgba(59,110,168,${(0.3 + 0.7 * n / max).toFixed(2)})"><title>${esc(name)}: ${plural(n, "night", "nights")}, ${t("{a} to {b}", { a: isoOfDay(a), b: isoOfDay(b) })}</title></rect>` +
      `<text class="ax" x="${(xb + 4).toFixed(1)}" y="${y + 12}">${n}</text>`; }).join("");
  const top3 = [...r.people].sort((a, b) => b[1] - a[1]).slice(0, 3).map(p => `${L.p(String(p[0]))} (${p[1]})`).join(", ");
  return `<h2>${esc(role)}</h2>
    <p class="facts">${t("in {w}", { w: L.w(w) })}${composerOfWork(r.t) ? ` ${t("by {c}", { c: L.c(composerOfWork(r.t)) })}` : ""} · ${plural(r.nights, "night", "nights")} · ${plural(r.people.length, "person", "people")} · ${t("first {a}, last {b}", { a: L.n(isoOfDay(d0)), b: L.n(isoOfDay(d1)) })}<br>${t("most nights:")} ${top3}</p>
    <svg class="timeline roles-tl" viewBox="0 0 ${W} ${H}" role="img" aria-label="${t("Everyone who had {x}", { x: esc(role) })}">${axis}${bars}</svg>
    ${r.people.length > 60 ? `<button type="button" class="showall" data-more="allRoles">${S.allRoles ? t("Show the first 60") : t("Show all {n}", { n: r.people.length })}</button>` : ""}
    <p class="hint">${t("One row per person, in the order they first had the role; the bar runs from their first to their last night in it, darker for more nights.")}</p>`;
}

// ---- Compare: up to five works, composers, people or productions, side by side ------------------------
const CMP_COL = ["#5e8fc4", "#5fae8a", "#d9915c", "#a184cf", "#c9a43c"];
function cmpParse(v) { return (v || "").split("|").map(x => { const i = x.indexOf(":"); return { k: x.slice(0, i), key: x.slice(i + 1) }; }).filter(x => FILTER_KIND[x.k] && x.key).slice(0, 5); }
const cmpSer = list => list.map(x => `${x.k}:${x.key}`).join("|");
function cmpAdd(spec) { const i = spec.indexOf(":"), k = spec.slice(0, i), key = spec.slice(i + 1); const list = S.cmp.filter(x => !(x.k === k && x.key === key)); list.push({ k, key }); go({ view: "compare", cmp: cmpSer(list.slice(-5)), open: null }); }
async function drawCompare() {
  const box = $("compare"), chipsEl = $("cmp-chips"), ss = S.seasons.seasons, perf = S.idx.performances;
  const items = await Promise.all(S.cmp.map(async (x, i) => { const rows = await entityRows(x); return { ...x, i, label: filterLabel(x), rows }; }));
  chipsEl.innerHTML = items.map(x => `<button type="button" class="chip" data-i="${x.i}" aria-label="${esc(t("Remove {x}", { x: x.label }))}"><i style="background:${CMP_COL[x.i]}"></i>${esc(x.label)} <span aria-hidden="true">×</span></button>`).join("");
  for (const b of chipsEl.querySelectorAll(".chip")) b.addEventListener("click", () => go({ cmp: cmpSer(S.cmp.filter((_, i) => i !== Number(b.dataset.i))) || null }));
  if (items.length < 2) { box.innerHTML = `<p class="hint">${t(items.length ? N("Add one more to compare: a work, a composer, a person or a production, with the box above or with \"Compare…\" on any sheet.") : N("Add two or more things to compare: a work, a composer, a person or a production, with the box above or with \"Compare…\" on any sheet."))} ${t("Kinds can be mixed: Tosca against Aida, Verdi against Wagner, one singer against another.")}</p>`; return; }
  const per = items.map(x => { const a = new Array(ss.length).fill(0); for (const r of x.rows) a[S.rowSeason[r]]++; return a; });
  const W = 680, H = 190, Lx = 34, T = 10, B = 20, max = Math.max(1, ...per.flat());
  const xf = i => Lx + (i / Math.max(1, ss.length - 1)) * (W - Lx - 6), yf = v => T + (1 - v / max) * (H - T - B);
  let svg = "";
  for (const v of [0, Math.round(max / 2), max]) svg += `<text x="${Lx - 4}" y="${yf(v) + 3}" text-anchor="end">${v}</text><rect x="${Lx}" y="${yf(v)}" width="${W - Lx - 6}" height="1" fill="#eceef2"/>`;
  ss.forEach((s, i) => { const yy = Number(s.season.slice(0, 4)); if (yy % 20 === 0 && s.season.slice(0, 4) !== ss[i - 1]?.season.slice(0, 4)) svg += `<text x="${xf(i)}" y="${H - 4}" text-anchor="middle">${yy}</text>`; });
  per.forEach((a, k) => { svg += `<polyline fill="none" stroke="${CMP_COL[items[k].i]}" stroke-width="1.8" points="${a.map((v, i) => `${xf(i).toFixed(1)},${yf(v).toFixed(1)}`).join(" ")}"/>`; });
  const st = items.map(it => workStats(it.rows.filter(r => perf[r][2] !== "x")));
  const row = (label, f) => `<tr><td class="k">${label}</td>${st.map(v => `<td>${v ? f(v) : "–"}</td>`).join("")}</tr>`;
  const sets = items.map(it => new Set(it.rows)), pairs = [];
  for (let a = 0; a < items.length; a++) for (let b = a + 1; b < items.length; b++) { let n = 0; for (const r of sets[a]) if (sets[b].has(r)) n++; pairs.push([a, b, n]); }
  const dot = k => `<i class="dot" style="background:${CMP_COL[items[k].i]}"></i>`;
  let shared = "";
  const people = items.filter(it => it.k === "p"), works = items.filter(it => it.k === "w");
  if (people.length >= 2) {
    const ws = people.map(it => { const m = new Map(); for (const r of it.rows) m.set(perf[r][1], (m.get(perf[r][1]) || 0) + 1); return m; });
    const common = [...ws[0].keys()].filter(t => ws.every(m => m.has(t))).sort((a, b) => ws.reduce((s, m) => s + m.get(b), 0) - ws.reduce((s, m) => s + m.get(a), 0));
    shared += `<h3>${t("Works they all did")}</h3>${common.length ? `<p>${common.slice(0, 20).map(t => `${L.w(titleOf(t))} <span class="what">(${ws.map(m => m.get(t)).join(" / ")})</span>`).join(" · ")}</p>` : `<p class="hint">${t("None.")}</p>`}`;
  }
  if (works.length >= 2) {
    const rd = await loadRoles();
    const ps = works.map(it => { const m = new Map(); for (const r of rd.rows) if (r.title === it.key) for (const [q, n] of r.people) m.set(q, (m.get(q) || 0) + n); return m; });
    const common = [...ps[0].keys()].filter(q => ps.every(m => m.has(q))).sort((a, b) => ps.reduce((s, m) => s + m.get(b), 0) - ps.reduce((s, m) => s + m.get(a), 0));
    shared += `<h3>${t("People on stage in all of them")}</h3>${common.length ? `<p>${common.slice(0, 24).map(q => `${L.p(String(q))} <span class="what">(${ps.map(m => m.get(q)).join(" / ")})</span>`).join(" · ")}</p>` : `<p class="hint">${t("None.")}</p>`}`;
  }
  box.innerHTML = `<h3>${t("Performances per season")}</h3>
    <svg class="cmp-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${t("Performances per season, one line each")}">${svg}</svg>
    <p class="legend">${items.map(it => `<i style="background:${CMP_COL[it.i]}"></i>${esc(it.label)} <span class="what">(${t(FILTER_KIND[it.k])})</span>`).join(" ")}</p>
    <h3>${t("Side by side")}</h3><div class="tscroll"><table class="ptable cmp-table"><thead><tr><th></th>${items.map(it => `<th style="color:${CMP_COL[it.i]}">${esc(it.label)}</th>`).join("")}</tr></thead><tbody>
      ${row(t("performances"), v => num(v.total))}${row(t("seasons"), v => v.seasons)}${row(t("first"), v => L.n(isoOfDay(perf[v.first][0])))}${row(t("last"), v => L.n(isoOfDay(perf[v.last][0])))}
      ${row(t("most in"), v => `${esc(ss[v.peak].season)} (${v.peakN})`)}${row(t("longest absence"), v => v.gap ? plural(v.gap, "season", "seasons") : t("none"))}</tbody></table></div>
    <h3>${t("Together")}</h3><p>${pairs.map(([a, b, n]) => `${dot(a)}${dot(b)} ${t("{a} and {b}: <b>{n}</b> in common", { a: esc(items[a].label), b: esc(items[b].label), n: plural(n, "performance", "performances") })}`).join("<br>")}</p>
    ${shared}
    <p class="hint">${t("A performance in common is one night's work that both belong to: a work and its composer, a singer and the work they sang, two singers on stage together.")}</p>`;
  wireLinks(box);
}
function wireCmpSearch() {
  const inp = $("cmp-q"), box = $("cmp-suggest");
  inp.addEventListener("input", () => {
    const m = matches(inp.value); m.seasons = [];
    box.innerHTML = msize(m) ? suggestHTML(m, n => plural(n, "performance", "performances")) : (inp.value.trim() ? `<p class="hint s-empty">${t("Nothing matches.")}</p>` : "");
    box.hidden = !inp.value.trim();
    for (const b of box.querySelectorAll("[data-pick]")) b.addEventListener("click", () => { inp.value = ""; box.hidden = true; cmpAdd(b.dataset.pick); });
  });
  document.addEventListener("click", e => { if (!e.target.closest(".cmp-add")) box.hidden = true; });
}

// ---- the address ------------------------------------------------------------------------------------
function readURL() {
  const u = new URLSearchParams(location.search);
  const ss = S.seasons.seasons;
  const views = ["all", "season", "works", "people", "firsts", "compare"].filter(v => !(HOUSE.hide_tabs || []).includes(v));
  // old addresses (chassis 1): ?w= ?c= ?p= ?r= become filters, ?n= opens the night, old tab names map to new ones
  const old = { repertoire: "works", roles: "works", productions: "works" };
  const v = old[u.get("view")] || u.get("view");
  S.view = views.includes(v) ? v : "all";
  if (u.get("view") === "roles") S.mode = "roles"; else if (u.get("view") === "productions") S.mode = "productions"; else S.mode = u.get("mode") || "works";
  const fl = u.getAll("f").slice();
  for (const k of ["w", "c", "p", "r"]) if (u.get(k)) fl.push(`${k}:${u.get(k)}`);
  S.filters = [...new Set(fl)].map(x => { const i = x.indexOf(":"); return { k: x.slice(0, i), key: x.slice(i + 1) }; })
    .filter(f => FILTER_KIND[f.k] && (f.k !== "w" || S.idx.titles.includes(f.key)) && (f.k !== "c" || S.idx.composers.includes(f.key)) && (f.k !== "p" || S.idx.people[f.key]));
  S.kindF = ["opera", "ballet", "other"].includes(u.get("kind")) ? u.get("kind") : "all";
  const fi = seasonIx(u.get("from")), ti = seasonIx(u.get("to"));
  S.from = fi >= 0 ? fi : null; S.to = ti >= 0 ? ti : null;
  S.open = u.get("open") || (u.get("n") ? `n:${u.get("n")}` : null);
  const sk = u.get("s");
  S.season = sk && seasonByKey(sk) ? sk : (S.open && S.open.startsWith("n:") ? seasonOfIso(S.open.slice(2)).key : S.season || ss[ss.length - 1].key);
  S.kind = FUNC_ORDER.includes(u.get("k")) ? u.get("k") : null;
  S.ro = u.get("ro") || "total";
  S.rn = [40, 100, 400].includes(Number(u.get("rn"))) ? Number(u.get("rn")) : 40;
  S.fkind = u.get("fk") || "world";
  const today = new Date();
  S.day = /^\d{2}-\d{2}$/.test(u.get("d") || "") ? u.get("d") : `${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  S.cmp = cmpParse(u.get("cmp"));
  // the Calendar's views by run (houses with few nights a season): the view, what is lit, the run open in place
  S.cal = RV_VIEWS.some(v => v[0] === u.get("cal")) ? u.get("cal") : rvSparse() ? "titles" : "days";
  S.oldest = u.get("so") === "a";          // the order of the seasons in every timeline
  S.ws = RV_SORTS.some(v => v[0] === u.get("ws")) ? u.get("ws") : "n"; S.wd = ["a", "d"].includes(u.get("wd")) ? u.get("wd") : null;
  S.ts = RT_COLS.some(v => v[0] === u.get("ts")) ? u.get("ts") : "n"; S.td = ["a", "d"].includes(u.get("td")) ? u.get("td") : null;
  const lit = u.get("lit") || "", li = lit.slice(0, 1) === "w" ? S.idx.titles.indexOf(lit.slice(2)) : lit.slice(0, 1) === "c" ? S.idx.composers.indexOf(lit.slice(2)) : -1;
  S.lit = li >= 0 ? { t: lit.slice(0, 1), id: li } : null;
  const rm = /^(.+):(\d+)$/.exec(u.get("run") || ""), rsi = rm ? seasonIx(rm[1]) : -1;
  S.run = rsi >= 0 && runData().seasons[rsi].items[Number(rm[2])] ? { si: rsi, i: Number(rm[2]) } : null;
}
function writeURL(patch, push) {
  const u = new URLSearchParams(location.search);
  for (const k of ["w", "c", "p", "r", "n", "q", "rl", "rk", "o"]) u.delete(k);   // chassis 1 parameters
  if ("f" in patch) { u.delete("f"); for (const x of patch.f || []) u.append("f", x); }
  for (const [k, v] of Object.entries(patch)) { if (k === "f") continue; if (v === null || v === "" || v === undefined) u.delete(k); else u.set(k, v); }
  if (u.get("view") === "all") u.delete("view");
  const url = `${location.pathname}${u.toString() ? "?" + u.toString() : ""}`;
  if (push) history.pushState(null, "", url); else history.replaceState(null, "", url);
}
function go(patch) { writeURL(patch, true); render(); }

let renderToken = 0, lastFilterKey = null;
async function render() {
  const token = ++renderToken;
  hideTip();
  readURL();
  for (const t of document.querySelectorAll(".view-tab")) { const on = t.dataset.view === S.view; t.classList.toggle("on", on); t.setAttribute("aria-selected", on); }
  for (const v of ["all", "season", "works", "people", "firsts", "compare"]) $(`view-${v}`).classList.toggle("on", S.view === v);
  const fkey = JSON.stringify([S.filters.map(filterKey), S.kindF, S.from, S.to, S.live]);
  if (fkey !== lastFilterKey) { await filterRows(); lastFilterKey = fkey; plistShown = 150; firstsShown = 300; }
  if (token !== renderToken) return;
  drawFilters();
  drawSummary();
  drawDrawer();
  if (S.view === "all") drawCalendar();
  else if (S.view === "season") await drawSeason();
  else if (S.view === "works") await drawWorks();
  else if (S.view === "people") await drawPeople();
  else if (S.view === "firsts") await drawFirsts();
  else if (S.view === "compare") await drawCompare();
}

// ---- the page's own text and the house's sentences, in the language chosen ------------------------------
const hx = k => (HOUSE && HOUSE.i18n && HOUSE.i18n[LANG] && HOUSE.i18n[LANG][k]) || (k === "archive_name" ? HOUSE.archive.name : k === "downloaded" ? HOUSE.archive.downloaded : HOUSE[k]) || "";
const hn = k => (HOUSE && HOUSE.i18n && HOUSE.i18n[LANG] && (HOUSE.i18n[LANG].notes || {})[k]) || (HOUSE && HOUSE.notes[k]) || "";
function applyStatic() {
  // the English original is remembered on the element the first time, so switching needs no reload
  document.documentElement.lang = LANG;
  for (const el of document.querySelectorAll("[data-i18n]")) { el.__en ??= el.textContent; el.textContent = t(el.__en); }
  for (const [mark, attr] of [["data-i18n-ph", "placeholder"], ["data-i18n-label", "aria-label"]])
    for (const el of document.querySelectorAll(`[${mark}]`)) { el[`__en_${attr}`] ??= el.getAttribute(attr); el.setAttribute(attr, t(el[`__en_${attr}`])); }
  for (const b of document.querySelectorAll("[data-lang]")) b.setAttribute("aria-pressed", String(b.dataset.lang === LANG));
  if (!HOUSE) return;
  document.title = hx("title");
  document.querySelector(".brand-s").textContent = hx("tagline");
  $("q").placeholder = hx("search_hint");
  $("foot").innerHTML = `${t("Data: {a}, downloaded {d}.", { a: `<a href="${esc(HOUSE.archive.url)}" rel="noopener">${esc(hx("archive_name"))}</a>`, d: esc(hx("downloaded")) })} ${esc(hn("foot"))}`;
}
function setLang(next) {
  LANG = LANGS.includes(next) ? next : "en";
  try { localStorage.setItem(LANG_KEY, LANG); } catch (e) { /* private window */ }
  MONTHS = MONTHS_OF[LANG]; MONTHS_LONG = MONTHS_LONG_OF[LANG]; DOW = DOW_OF[LANG];
  const u = new URLSearchParams(location.search);          // an address that names a language keeps saying the one shown
  if (u.has("lang")) { u.set("lang", LANG); history.replaceState(null, "", `${location.pathname}?${u}`); }
  applyStatic();
  if (S.idx) render();
}
for (const b of document.querySelectorAll("[data-lang]")) b.addEventListener("click", () => setLang(b.dataset.lang));
applyStatic();

// ---- start ------------------------------------------------------------------------------------------
$("build").textContent = `v${DATA_V} · ${BUILD_AT}`;
document.querySelector(".brand").addEventListener("click", e => { e.preventDefault(); history.replaceState(null, "", location.pathname); location.reload(); });
for (const t of document.querySelectorAll(".view-tab")) t.addEventListener("click", () => go({ view: t.dataset.view }));
$("q").addEventListener("input", () => { drawSuggest(); setLive($("q").value); });
$("q").addEventListener("focus", drawSuggest);
$("q").addEventListener("keydown", e => {
  if (e.key === "Escape") { clearLive(); render(); }
  if (e.key === "Enter") { const first = $("suggest").querySelector("[data-pick]"); if (first) pick(first.dataset.pick); }
});
$("q-clear").addEventListener("click", () => { clearLive(); render(); $("q").focus(); });
document.addEventListener("click", e => { if (!e.target.closest(".search-box")) $("suggest").hidden = true; });
$("drawer-close").addEventListener("click", () => go({ open: null }));
document.addEventListener("keydown", e => { if (e.key === "Escape" && S.open && document.activeElement !== $("q")) go({ open: null }); });
addEventListener("popstate", render);
addEventListener("scroll", hideTip, { passive: true });
let resizeTimer = null;
addEventListener("resize", () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { if (!S.idx) return; if (S.view === "all") drawCalendar(); if (S.view === "works") drawWorks(); }, 140); });
wireMega();
wireRuns();
wireCmpSearch();
const pinH = () => {
  document.documentElement.style.setProperty("--stick-h", `${$("stick").offsetHeight}px`);
  document.documentElement.style.setProperty("--megatop-h", `${$("mega-top").offsetHeight}px`);
  document.documentElement.style.setProperty("--rvbar-h", `${$("rv-bar").offsetHeight}px`);
};
if (window.ResizeObserver) { const ro = new ResizeObserver(pinH); ro.observe($("stick")); ro.observe($("mega-top")); ro.observe($("rv-bar")); }

$("mega-legend").textContent = t("Loading every season…");
Promise.all([loadJSON(`${APP}/data/index.json`), loadJSON(`${APP}/data/seasons.json`), loadJSON(`${APP}/data/house.json`)]).then(([idx, seasons, house]) => {
  S.idx = idx; S.seasons = seasons; HOUSE = house;
  S.announced = new Set(idx.announced || []);
  S.epoch = Date.parse(idx.epoch + "T00:00:00Z");
  S.today = dayOfIso(new Date().toISOString().slice(0, 10));
  S.titleCount = idx.titles.map(() => 0);
  S.rowSeason = new Int16Array(idx.performances.length);
  const ss = seasons.seasons;
  let si = 0;
  idx.performances.forEach((r, i) => {
    if (!S.byDay.has(r[0])) S.byDay.set(r[0], []);
    S.byDay.get(r[0]).push(i);
    if (r[2] !== "x") S.titleCount[r[1]]++;
  });
  // the season of every row, once (rows are in date order)
  for (let i = 0; i < idx.performances.length; i++) {
    const iso = isoOfDay(idx.performances[i][0]);
    while (si + 1 < ss.length && iso >= ss[si + 1].start) si++;
    S.rowSeason[i] = iso > ss[si].end && si + 1 < ss.length ? si + 1 : si;
  }
  S.titleNorm = idx.titles.map((t, i) => norm(`${t} ${idx.work_composer[i] >= 0 ? idx.composers[idx.work_composer[i]] : ""}`));
  S.composerNorm = idx.composers.map(norm);
  S.composerCount = idx.composers.map(() => 0);
  S.composerWorks = idx.composers.map(() => 0);
  idx.work_composer.forEach((c, t) => { if (c >= 0) { S.composerCount[c] += S.titleCount[t]; S.composerWorks[c]++; } });
  S.peopleIds = Object.keys(idx.people);
  S.peopleNorm = S.peopleIds.map(p => norm(idx.people[p][0]));
  applyStatic();
  render();
  if ((HOUSE.features.elsewhere || []).length) loadJSON(`${APP}/data/elsewhere.json`).then(d => { S.elsewhere = d; if (S.open) drawDrawer(); if (S.view === "people") drawPeople(); }).catch(() => {});
  if (HOUSE.features.productions) loadProductions().then(d => { S.prodList = d.productions.map(p => ({ ...p, nn: norm(`${p.title} ${p.direction} ${p.design}`) })); }).catch(() => {});
}).catch(err => { console.error(err); $("mega-legend").textContent = t("The data could not be loaded. Reload the page to try again."); });
