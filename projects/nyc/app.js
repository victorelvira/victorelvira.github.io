// New Year's Concert, prototype of the lighter view. No libraries.
// Data: nyc/{catalogue,composers,conductors,concerts}.js (the published files) and
// nyc/performances.js (notes about a piece in a given concert; prototype only).
"use strict";

const DATA_V = "1.21.1";
const BUILD_AT = "2027-01-02 12:52";

// --- indexes ---------------------------------------------------------------------------------
const CONCERTS = [...concerts].sort((a, b) => a.year - b.year);
const N = CONCERTS.length;
const BY_YEAR = new Map(CONCERTS.map(c => [c.year, c]));
const PIECE = new Map(catalogue.map(p => [p.piece_id, p]));
const COMPOSER = new Map(composers.map(c => [c.id, c]));
const CONDUCTOR = new Map(conductors.map(c => [c.id, c]));
const PERF = typeof performances === "object" ? performances : {};
// What television showed over the music (nyc/ballets.js): by year, and the years with dancing or horses. Plain
// pictures (a landscape, a museum) are told in the piece's card, with no chip.
const BALLETS = typeof ballets === "object" ? ballets : [];
const DANCED = BALLETS.filter(b => b.kind !== "pictures");
const KIND = { ballet: ["🩰", () => t("Ballet")], horses: ["🐎", () => t("Horses")], skating: ["⛸️", () => t("Ice skating")], ballroom: ["💃", () => t("Ballroom dancing")], pictures: ["🎞️", () => t("On television")], voice: ["🎤", () => t("Sung")] };
// Who sings (nyc/singing.js). Ballets and voices work alike: a chip, its years lit with their number, and a card.
const SUNG = typeof singing === "object" ? singing : [];
// Who arranged the music (nyc/arrangements.js), the same way; its notes tell the story of a piece's arrangement.
const ARR = typeof arrangements === "object" ? arrangements : { list: [], who: {}, notes: {} }, ARRANGED = ARR.list;
const LISTS = { ballets: DANCED, singing: SUNG, arrangements: ARRANGED };
// null where a concert had one but no source says over which pieces: a "?" instead of a number
const countIn = list => c => { const b = list.filter(x => x.year === c.year), n = b.filter(x => x.pos).length; return b.length && !n ? null : n; };
// concerts announced but not yet played (data/ids/announced.csv): only the conductor is known
// 31 December 1939: kept and coloured like any concert, shown apart because the orchestra's numbered series
// starts on 1 January 1941 ("1st New Year's Concert" on its concert archive page)
const FORERUNNER = 1939;
const ANNOUNCED = new Map((typeof announced === "object" ? announced : [])
  .filter(a => !BY_YEAR.has(a.year)).map(a => [a.year, a]));
const LAST_YEAR = Math.max(CONCERTS[N - 1].year, ...ANNOUNCED.keys());
// a concert whose programme is published but not yet played (until the morning of 1 January): drawn like the
// rest; only the analysis says so (Víctor first wanted its year in another colour, then not, 2026-11-01)
const upcoming = y => Date.now() < new Date(y, 0, 1, 12).getTime();
const conductorIdOf = y => (BY_YEAR.get(y) || ANNOUNCED.get(y)).conductor_id;
// title and date as the orchestra's own page gives them (data/sources/wph), e.g. 1939 was on 31 December
const META = typeof concert_meta === "object" ? concert_meta : {};
const dateOf = y => {
  const d = (META[y] || {}).date;
  if (!d) return "";
  return new Date(d + "T12:00:00").toLocaleDateString(LANG === "es" ? "es-ES" : "en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
};

// piece_id -> [{year, pos}] in chronological order
const PLAYS = new Map();
CONCERTS.forEach(c => c.program.piece_id.forEach((pid, i) => {
  if (!PLAYS.has(pid)) PLAYS.set(pid, []);
  PLAYS.get(pid).push({ year: c.year, pos: i + 1 });
}));
// The place of a piece among all, by number of concerts as of today; ties share the place, so "top 10" has a few more than ten.
const RANK = (() => {
  const n = catalogue.map(p => [p.piece_id, new Set((PLAYS.get(p.piece_id) || []).map(x => x.year)).size]);
  return new Map(n.map(([id, k]) => [id, { place: 1 + n.filter(x => x[1] > k).length, n: k }]).filter(([, r]) => r.place <= 10));
})();

// --- colour: what the tiles encode can be chosen ("Colour by") --------------------------------
// One categorical encoding (conductor: the og.jpg palette, grey for the rest) and several
// quantities on one sequential ramp. A quantity we do not have yet is listed and disabled.
// Every conductor with 3 or more concerts gets a colour; the others share a light grey.
const PALETTE = { "Willi Boskovsky": "#d8a854", "Clemens Krauss": "#aa585c", "Lorin Maazel": "#608ab2",
  "Riccardo Muti": "#6c9c76", "Zubin Mehta": "#a880b2", "Mariss Jansons": "#3f9a9b",
  "Daniel Barenboim": "#d0834a", "Franz Welser-Moest": "#3d4f7a" };
const REST = "#b4b8c4";
const conductorOf = c => CONDUCTOR.get(c.conductor_id);
// A joint work ("Johann Strauß II., Josef Strauß") belongs to each of its authors. Single people are
// looked up by name in composers.js; the joint ids (8, 21, 24) are never shown as one "composer".
const namesOf = p => p.composer.split(/,\s*(?=[A-ZÉ])/);
const NAME2ID = new Map(composers.filter(c => !/,/.test(c.name)).map(c => [c.name, c.id]));
const byComposer = (p, cid) => namesOf(p).includes(COMPOSER.get(cid).name);
const people = c => new Set(c.program.piece_id.flatMap(p => namesOf(PIECE.get(p))));
const firstYearOf = new Map();
CONCERTS.forEach(c => c.program.piece_id.forEach(p => { if (!firstYearOf.has(p)) firstYearOf.set(p, c.year); }));
// the first concert of each composer (by name, so a joint work counts for each brother) and of each conductor
const firstYearOfName = new Map();
CONCERTS.forEach(c => people(c).forEach(n => { if (!firstYearOfName.has(n)) firstYearOfName.set(n, c.year); }));
const debutsOf = c => [...people(c)].filter(n => firstYearOfName.get(n) === c.year);
const firstYearOfConductor = new Map();
CONCERTS.forEach(c => { if (!firstYearOfConductor.has(c.conductor_id)) firstYearOfConductor.set(c.conductor_id, c.year); });
const GOLD = "#8f6d2d";            // the year buttons of the published page
const METRICS = {
  none: { label: t("None"), kind: "plain" },
  conductor: { label: t("Conductor"), kind: "cat" },
  pieces: { label: t("Pieces"), kind: "seq", unit: t("pieces"), value: c => c.program.piece_id.length },
  composers: { label: t("Composers"), kind: "seq", unit: t("composers"), value: c => people(c).size },
  fresh: { label: t("New pieces"), kind: "seq", unit: t("pieces new to the concert"),
    value: c => c.program.piece_id.filter(p => firstYearOf.get(p) === c.year).length },
  debuts: { label: t("New composers"), kind: "seq", unit: t("composers at their first New Year's Concert"),
    value: c => debutsOf(c).length },
  beyond: { label: t("Beyond Strauss"), kind: "seq", unit: t("% by composers outside the Strauss family"),
    value: c => Math.round(100 * c.program.piece_id.filter(p => !/Strau(ß|ss)/.test(PIECE.get(p).composer)).length / c.program.piece_id.length) },
  // minutes of music on the official disc, only where the disc has every piece of that concert
  duration: { label: t("Duration"), kind: "seq", unit: t("minutes on the audio disc (applause included)"),
    value: c => concertMinutes(c) },
  ballets: { label: t("Ballets"), kind: "seq", unit: t("ballets on television"), value: countIn(DANCED) },
  singing: { label: t("Voices"), kind: "seq", unit: t("pieces with singing"), value: countIn(SUNG) },
  arrangements: { label: t("Arrangements"), kind: "seq", unit: t("pieces with a named arranger"), value: countIn(ARRANGED) },
};
// The whole concert's length, from the track lengths of the confirmed disc; null when the disc lacks any piece
// or is a DVD: those leave more applause in every track (same concert of 2019: 11:23 on DVD, 10:38 on CD).
// (recordings.js is loaded before this file; REC is defined further down, so it is read here directly.)
const onDvd = year => typeof recordings === "object" && (recordings.discs[year] || {}).format === "DVD";
function concertMinutes(c) {
  if (onDvd(c.year)) return null;
  const d = ((typeof recordings === "object" ? recordings.durations : {}) || {})[c.year];
  if (!d) return null;
  const n = c.program.piece_id.length;
  let s = 0;
  for (let p = 1; p <= n; p++) { if (!d[p]) return null; s += d[p]; }
  return Math.round(s / 60);
}
const NO_VALUE = "#e9e6df";   // a concert with nothing to measure
const RAMP = ["#f4ead0", "#e2c27a", "#b98a2e", "#7a5418", "#3e2a0c"];   // pale gilt to dark bronze
function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = s => [(s >> 16) & 255, (s >> 8) & 255, s & 255];
  const [x, y] = [ch(pa), ch(pb)];
  return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("");
}
function rampAt(t) {
  const k = Math.min(RAMP.length - 2, Math.floor(t * (RAMP.length - 1)));
  return mix(RAMP[k], RAMP[k + 1], t * (RAMP.length - 1) - k);
}
let colourBy = "none";
const range = {};
Object.entries(METRICS).forEach(([k, m]) => {
  if (m.kind !== "seq") return;
  const vs = CONCERTS.map(m.value).filter(v => v !== null);
  range[k] = [Math.min(...vs), Math.max(...vs)];
});
function colourOf(c) {
  const m = METRICS[colourBy];
  if (m.kind === "plain") return GOLD;
  if (m.kind !== "seq") return PALETTE[conductorOf(c).name] || REST;
  const [lo, hi] = range[colourBy];
  const v = m.value(c);
  if (v === null) return NO_VALUE;
  return rampAt(hi > lo ? (v - lo) / (hi - lo) : 0);
}
function tipOf(c) {
  const m = METRICS[colourBy];
  const d = (META[c.year] || {}).date;
  return `${c.year}${d && !d.endsWith("-01-01") ? ` (${dateOf(c.year)})` : ""} · ${conductorOf(c).name}` + (m.kind === "seq" ? (m.value(c) === null ? " · " + (LISTS[colourBy] ? t("yes, number not known yet") : onDvd(c.year) ? t("only on DVD, with more applause: not compared") : t("no complete recording"))
    : ` · ${m.value(c)}${colourBy === "beyond" ? "%" : colourBy === "duration" ? " min" : ""} ${colourBy === "duration" ? t("on the official disc") : m.label.toLowerCase()}`) : "");
}

const esc = s => String(s).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
// 1st, 2nd... in English; 1º, 2º in Spanish, without the point (Víctor, 2026-11-01), and 1ª with a feminine noun ("vez")
const ordinal = (n, fem) => LANG === "es" ? n + (fem ? "ª" : "º") : n + (["th", "st", "nd", "rd"][((n % 100) - 20) % 10] || ["th", "st", "nd", "rd"][n % 100] || "th");
// a musical form, an arrangement: data in English, shown in the page's language (scripts/i18n.py collects them)
const shown = s => t(s);
function splitOp(title) {
  const m = title.match(/^(.*?),\s*(op\.?\s?\S.*)$/i);
  return m ? { t: m[1], op: m[2] } : { t: title, op: "" };
}
const isNarrow = () => matchMedia("(max-width: 760px)").matches;
const $ = id => document.getElementById(id);

// --- state and the address -------------------------------------------------------------------
// #1987               a concert
// #1987/12            the 12th piece of that concert, as performed then
// #1987/piece-132     a piece, across all concerts
// #1987/composer-20   a composer
// #1987/conductor     the conductor of that concert
// Moves (another concert, another card) push a history entry; closing a card goes back.
const state = { year: CONCERTS[N - 1].year, card: null, pushedCard: false, view: "concerts" };

function hashOf(s) {
  if (s.view !== "concerts") return "#" + s.view;
  if (!s.card) return "#" + s.year;
  const c = s.card;
  return "#" + s.year + "/" + (c.kind === "perf" ? c.pos + (c.arr ? "/arr" : "") : c.kind === "conductor" ? "conductor" : c.kind === "fresh" ? "new" : c.kind === "debuts" ? "debuts" : c.kind === "cdebuts" ? "conductor-debuts" : LISTS[c.kind] ? c.kind : `${c.kind}-${encodeURIComponent(c.id)}`);
}
function readHash() {
  const raw = decodeURIComponent(location.hash.slice(1));
  if (raw === "analysis" || raw === "catalogue") return { year: state.year, card: null, view: raw, section: null };
  if (raw.startsWith("analysis/")) return { year: state.year, card: null, view: "analysis", section: raw.slice(9) };
  // a card with no year (#piece-10, #composer-20, #type-Waltz, #conductor-7): the piece, person or form
  // across all concerts, opened beside the latest concert (a conductor's: beside their latest one)
  const bare = raw.match(/^(piece|composer|conductor)-(\d+)$/) || raw.match(/^(type)-(.+)$/);
  if (bare) {
    const kind = bare[1], id = kind === "type" ? bare[2] : Number(bare[2]);
    const mine = kind === "conductor" ? CONCERTS.filter(c => c.conductor_id === id) : [];
    const year = mine.length ? mine[mine.length - 1].year : CONCERTS[N - 1].year;
    return { year, card: { kind, id }, view: "concerts" };
  }
  const [y, sel] = raw.split("/");
  const year = BY_YEAR.has(Number(y)) || ANNOUNCED.has(Number(y)) ? Number(y) : CONCERTS[N - 1].year;
  let card = null;
  if (sel) {
    if (/^\d+$/.test(sel)) card = { kind: "perf", pos: Number(sel), arr: raw.split("/")[2] === "arr" };
    else if (sel === "conductor") card = { kind: "conductor", id: conductorIdOf(year) };
    else if (sel === "new") card = { kind: "fresh" };
    else if (sel === "debuts") card = { kind: "debuts" };
    else if (sel === "conductor-debuts") card = { kind: "cdebuts" };
    else if (LISTS[sel]) card = { kind: sel };
    else {
      const m = sel.match(/^(piece|composer)-(\d+)$/);
      const t = sel.match(/^type-(.+)$/);
      if (m) card = { kind: m[1], id: Number(m[2]) };
      else if (t) card = { kind: "type", id: t[1] };
    }
  }
  return { year, card, view: "concerts" };
}
// A card opened from a chart stays over the analysis: at the right on a wide screen, a sheet on a phone, as in the
// index (Víctor, 2027-01-01). The address stays #analysis; the card travels in the history entry, so back closes it.
function openOver(year, card) {
  const from = state.over || { year: state.year, depth: 0 };
  state.over = { year: from.year, depth: from.depth + 1 };
  state.year = year; state.card = card;
  history.pushState({ over: state.over, year, card }, "", location.hash);
  keepPlace(render);
}
function leaveOver() {       // the concert that was chosen before, with no card
  if (!state.over) return;
  state.year = state.over.year; state.card = null; state.over = null;
}
// The charts get narrower to make room for the card: what the reader was looking at stays at the same height.
function keepPlace(change) {
  const el = [...document.querySelectorAll("#statsPane canvas, #statsPane h5, #statsPane p")].find(x => x.offsetParent && x.getBoundingClientRect().bottom > 60);
  const top = el && el.getBoundingClientRect().top;
  const back = () => { if (el) window.scrollBy({ top: el.getBoundingClientRect().top - top, behavior: "instant" }); };
  change(); back();
  if (!isNarrow()) { requestAnimationFrame(back); setTimeout(back, 120); }
}
function go(year, card, how = "push") {
  if (state.view === "analysis" && card) return openOver(year, card);
  state.over = null;
  state.year = year;
  state.card = card;
  state.view = "concerts";
  const h = hashOf(state);
  if (h !== location.hash) history[how === "push" ? "pushState" : "replaceState"](null, "", h);
  if (card && how === "push") state.pushedCard = true;
  render();
}
function closeCard() {
  if (state.over) return history.go(-state.over.depth);
  if (state.pushedCard) { state.pushedCard = false; history.back(); return; }
  go(state.year, null, "replace");
}
window.addEventListener("popstate", e => {
  const was = state.over, now = e.state && e.state.over ? e.state : null;
  if (now) { Object.assign(state, { view: "analysis", over: now.over, year: now.year, card: now.card }); return keepPlace(render); }
  leaveOver();
  Object.assign(state, readHash());
  if (was && state.view === "analysis") return keepPlace(render);
  render();
  // back from something opened in a chart: the same place of the analysis
  if (state.view === "analysis" && analysisScroll !== null) { const y = analysisScroll; analysisScroll = null; setTimeout(() => window.scrollTo({ top: y, behavior: "instant" }), 60); }
});
// Opened from a chart (stats.js): a concert, a card, or the catalogue already searched. Going back returns to the chart.
let analysisScroll = null;
function openFromChart(target) {
  if (target.card) return openOver(target.year, target.card);
  analysisScroll = window.scrollY;
  if (target.search) {
    $("cat-search").value = target.search;
    $("cat-search").dispatchEvent(new Event("input"));
    showView("catalogue");
  } else go(target.year, target.card || null);
  window.scrollTo({ top: 0, behavior: "instant" });
}

// --- the years: a grid to choose (one row per decade) and, on wide screens, the bars above it ------
const textOn = hex => {          // dark ink on light colours, white on dark ones
  const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? "#1a1f33" : "#ffffff";
};
// How many per concert, as a histogram over the years (Víctor, 2027-01-01: clearer than colours): what the open card
// counts (a composer's pieces, a form's, the ballets) or, without one, what "Colour by" measures. Wide screen: a bar
// and its number over each year. Narrow: the number beside the year.
function countsNow() {
  const k = state.card;
  const pieces = test => c => c.program.piece_id.filter(id => test(PIECE.get(id))).length;
  if (k && k.kind === "composer") return { card: true, value: pieces(p => byComposer(p, k.id)), unit: t("pieces by {name} in each concert", { name: [...NAME2ID].find(([, id]) => id === k.id)[0] }) };
  if (k && k.kind === "type") return { card: true, value: pieces(p => p.type === k.id), unit: t("{form}: pieces in each concert", { form: shown(k.id) }) };
  if (k && LISTS[k.kind]) return { card: true, value: METRICS[k.kind].value, unit: t("{unit} per concert, encores included", { unit: METRICS[k.kind].unit }) };
  const m = METRICS[colourBy];
  return m.kind === "seq" ? { value: m.value, pct: colourBy === "beyond" ? "%" : "" } : null;
}
function paintCounts() {
  const q = countsNow();
  const max = q ? Math.max(1, ...CONCERTS.map(q.value)) : 1;
  const list = q && Object.keys(LISTS).find(x => q.value === METRICS[x].value);      // a list: "?" where the number is not known
  const listed = new Set(list ? LISTS[list].map(b => b.year) : []);
  ["bars", "years"].forEach(id => $(id).classList.toggle("hist", !!q));
  $("bars").classList.toggle("pct", !!(q && q.pct));      // "39%" is wider than a year: the sign goes under the number
  $("bars").classList.toggle("vert", max > 99);      // three digits do not fit over a bar: inside it, upright
  CONCERTS.forEach(c => {
    const v = q ? q.value(c) : null;
    const text = !q ? "" : v === null ? (listed.has(c.year) ? "?" : "") : v === 0 && (q.card || list) ? "" : String(v);
    const tile = $("bars").querySelector(`[data-year="${c.year}"]`), yr = $("years").querySelector(`[data-year="${c.year}"]`);
    tile.style.setProperty("--h", v === null ? (text ? 0.06 : 0) : v / max);
    const sign = text && v !== null && q.pct ? `<i>${q.pct}</i>` : "";
    tile.querySelector(".cnt").innerHTML = text + sign;
    if (yr) yr.querySelector(".yv").innerHTML = text + sign;
  });
  if (q && q.card && WIDE.matches) $("strip-legend").innerHTML = `<span>${esc(q.unit)}</span>`; else drawLegend();
  const now = q && !q.card && BY_YEAR.get(state.year), n = now ? q.value(now) : null;
  if (n !== null) $("strip-legend").insertAdjacentHTML("afterbegin", `<strong class="here">${state.year}: ${n}${q.pct || ""}</strong>`);
  $("strip-legend").title = WIDE.matches ? $("strip-legend").innerText : "";
}
function drawYears() {
  // 1939 sits in the empty 1940 square (no concert on 1 January 1940), so the 1930s need no row of their own
  const first = Math.max(1940, Math.floor(CONCERTS[0].year / 10) * 10), last = Math.floor(CONCERTS[N - 1].year / 10) * 10;
  // phone with numbers: a table, the decade at the left and the last digit on top (hidden otherwise)
  let html = `<span class="yh"></span>` + [...Array(10).keys()].map(i => `<span class="yh" aria-hidden="true">${i}</span>`).join("");
  for (let d = last; d >= first; d -= 10) {          // newest decade first, as on the old page
    html += `<span class="yh" aria-hidden="true">${d}</span>`;
    for (let y0 = d; y0 < d + 10; y0++) {
      const y = y0 === 1940 && !BY_YEAR.has(1940) && BY_YEAR.has(FORERUNNER) ? FORERUNNER : y0;
      if (y > LAST_YEAR || y < CONCERTS[0].year) { html += `<span class="yr gap" aria-hidden="true"></span>`; continue; }  // keeps the decade in its row
      const c = BY_YEAR.get(y);
      const a = ANNOUNCED.get(y);
      if (a) {
        html += `<button class="yr soon" role="option" data-year="${y}"
          title="${y} · ${esc(CONDUCTOR.get(a.conductor_id).name)} · ${t("announced, programme not yet published")}">${y}</button>`;
      } else if (c) {
        const col = colourOf(c);
        html += `<button class="yr${y === FORERUNNER ? " forerunner" : ""}" role="option" data-year="${y}" style="--c:${col};--tc:${textOn(col)}"
          title="${esc(tipOf(c))}${y === FORERUNNER ? " · " + t("before the numbered series") : ""}"><span class="y">${y}</span><b class="yv"></b></button>`;
      } else {
        const why = y === 1940 ? t("no concert on 1 January 1940: the turn of 1939/40 was marked on 31 December 1939") : "";
        html += `<span class="yr none" title="${y}${why ? " · " + why : ""}">${y}</span>`;
      }
    }
  }
  $("years").innerHTML = html;
  $("bars").style.setProperty("--n", N + ANNOUNCED.size);
  $("bars").innerHTML = CONCERTS.map(c => `<button class="tile${c.year === FORERUNNER ? " forerunner" : ""}" data-year="${c.year}"
      style="--c:${colourOf(c)};--tc:${textOn(colourOf(c))}" title="${esc(tipOf(c))}" aria-label="${esc(tipOf(c))}"><b class="cnt"></b><i class="hbar"></i><span>${c.year}</span></button>`).join("") +
    [...ANNOUNCED.values()].map(a => `<button class="tile soon" data-year="${a.year}"
      title="${a.year} · ${esc(CONDUCTOR.get(a.conductor_id).name)} · ${t("announced")}" aria-label="${a.year}, ${t("announced")}"><span>${a.year}</span></button>`).join("");
  const all = [...CONCERTS.map(c => c.year), ...ANNOUNCED.keys()];
  $("bars-axis").innerHTML = all.map((y, i) => (y % 10 === 0 || i === 0 || i === all.length - 1)
    ? `<span style="left:${((i + 0.5) / all.length) * 100}%">${y}</span>` : "").join("");
  drawLegend();
}
function drawLegend() {
  const m = METRICS[colourBy];
  if (m.kind === "plain") {             // plain gold: nothing to explain (Víctor, 2026-10-13)
    $("strip-legend").innerHTML = "";
    return;
  }
  if (m.kind !== "seq") {
    const count = {};
    CONCERTS.forEach(c => { const n = conductorOf(c).name; count[n] = (count[n] || 0) + 1; });
    $("strip-legend").innerHTML = Object.keys(PALETTE).map(n =>
      `<span><b style="background:${PALETTE[n]}"></b>${esc(n.split(" ").pop())} ${count[n]}</span>`).join("") +
      `<span><b style="background:${REST}"></b>${t("{n} others (1 or 2 each)", { n: Object.keys(count).length - Object.keys(PALETTE).length })}</span>`;
  } else {
    const [lo, hi] = range[colourBy];
    const pct = colourBy === "beyond" ? "%" : "";
    $("strip-legend").innerHTML = `<span class="ramp-l">${lo}${pct}</span>
      <span class="ramp" style="background:linear-gradient(90deg,${RAMP.join(",")})"></span>
      <span class="ramp-l">${hi}${pct}</span><span>${esc(t("{unit} per concert, encores included", { unit: m.unit }))}</span>
      ${colourBy === "duration" ? `<span><b style="background:${NO_VALUE}"></b>${t("incomplete, DVD or no recording ({n} concerts)", { n: CONCERTS.filter(c => concertMinutes(c) === null).length })}</span>` : ""}`;
  }
}
const WIDE = matchMedia("(min-width: 1180px)");
// Where the key (legend and "Colour by") goes: under the bars on a wide screen; on a phone under the
// years but outside them, because there the years stay pinned at the top while the programme scrolls,
// so every tap lights its years in view.
const NARROW = matchMedia("(max-width: 760px)");
function placeKey() {
  const key = $("key");
  const pane = document.querySelector(".years-pane");
  if (WIDE.matches) { const home = document.querySelector(".bars-wrap"); if (key.parentElement !== home) home.appendChild(key); }
  else if (NARROW.matches) { if (key.previousElementSibling !== pane) pane.after(key); }
  else if (key.parentElement !== pane) pane.appendChild(key);
  key.classList.toggle("pane", NARROW.matches && !WIDE.matches);
  setPinned();
}
// What stays pinned at the top: the tabs, plus the bars on a wide screen or the years on a phone.
// The card on a wide screen sits just under them (--pin-h).
function setPinned() {
  const root = document.documentElement.style;
  const views = $("views") ? $("views").offsetHeight : 0;
  const bars = document.querySelector(".bars-wrap");
  root.setProperty("--views-h", views + "px");
  root.setProperty("--pin-h", (views + (WIDE.matches && bars ? bars.offsetHeight : 0)) + "px");
  // on a phone the years stay pinned under the tabs: a jump to the concert must land below them
  const years = document.querySelector(".years-pane");
  root.setProperty("--pin-phone", (views + (NARROW.matches && years ? years.offsetHeight : 0)) + "px");
}
WIDE.addEventListener("change", placeKey);
NARROW.addEventListener("change", placeKey);
addEventListener("resize", setPinned);
// the bars and their key change height as they are drawn and as the legend changes: measure again then
if (typeof ResizeObserver === "function") {
  const watch = new ResizeObserver(setPinned);
  ["views", "bars-wrap", "years-pane"].forEach(c => { const el = document.querySelector("." + c); if (el) watch.observe(el); });
}
function drawColourBy() {
  $("colour-by").innerHTML = `<span class="cb-l">${t("Show")}</span>` + Object.entries(METRICS).map(([k, m]) =>
    `<button type="button" class="cb${k === colourBy ? " on" : ""}" data-by="${k}"${m.kind === "none" ? ` disabled title="${esc(m.why)}"` : ""}
      aria-pressed="${k === colourBy}">${esc(m.label)}${m.kind === "none" ? ` <small>(${esc(m.why)})</small>` : ""}</button>`).join("");
}
function setColourBy(k) {
  if (!METRICS[k] || METRICS[k].kind === "none") return;
  colourBy = k;
  // a refinement, not a move: replace the entry, keep the hash
  const u = new URL(location.href);
  if (k === "none") u.searchParams.delete("by"); else u.searchParams.set("by", k);
  history.replaceState(null, "", u.pathname + u.search + location.hash);
  drawColourBy();
  drawYears();
  render();
}
function wireYears() {
  const pick = e => {
    const b = e.target.closest("button.yr, button.tile");
    if (!b) return;
    go(Number(b.dataset.year), null);
    if (isNarrow()) $("concert").scrollIntoView({ behavior: "smooth", block: "start" });
  };
  $("years").addEventListener("click", pick);
  $("bars").addEventListener("click", pick);
  $("colour-by").addEventListener("click", e => {
    const b = e.target.closest("button.cb");
    if (b && !b.disabled) setColourBy(b.dataset.by);
  });
}
// The same arrangement of the same piece in other years (data/vocab/versiones.csv groups them): those
// years light in a darker blue when the arrangement chip is the way in.
function arrangementYears(year, pos) {
  const cell = (PERF[year] || {})[pos];
  if (!cell || !cell.version_group) return null;
  const pid = BY_YEAR.get(year).program.piece_id[pos - 1];
  return new Set((PLAYS.get(pid) || []).filter(x => ((PERF[x.year] || {})[x.pos] || {}).version_group === cell.version_group).map(x => x.year));
}
function sameArrangement(k) {
  return k && k.kind === "perf" && k.arr ? arrangementYears(state.year, k.pos) : null;
}
function sameArrangementLine(c, pos) {
  const ys = arrangementYears(c.year, pos);
  if (!ys) return "";
  const others = [...ys].filter(y => y !== c.year);
  return `<p class="small">${others.length ? t("Same arrangement also in {years}.", { years: yearsList(others) }) : t("The only time in this arrangement.")}
    <button type="button" class="link" data-arr="${pos}">${t("Light its years")}</button></p>`;
}
function yearsList(ys) { return new Intl.ListFormat(LANG === "es" ? "es" : "en-GB", { type: "conjunction" }).format(ys.map(String)); }
function paintStrip(litYears, strongYears) {
  ["years", "bars"].forEach(id => {
    const box = $(id);
    box.classList.toggle("lit", !!litYears);
    box.querySelectorAll("button").forEach(b => {
      const y = Number(b.dataset.year);
      b.setAttribute("aria-selected", y === state.year ? "true" : "false");
      b.classList.toggle("on", !!litYears && litYears.has(y));
      b.classList.toggle("on2", !!strongYears && strongYears.has(y));
    });
  });
  paintCounts();
}

// --- the concert, as a programme sheet ---------------------------------------------------------
function partsOf(c) {
  const n = Number(c.n_program);
  const notes = PERF[c.year] || {};
  const starts = Object.entries(notes).filter(([, v]) => v.parte_desde).map(([p, v]) => [Number(p), v.parte_desde])
    .sort((a, b) => a[0] - b[0]);
  const parts = [];
  if (starts.length) {
    starts.forEach(([p, label], i) => parts.push({ name: t("Part {n}", { n: label }), part: true, from: p, to: (starts[i + 1] ? starts[i + 1][0] : n + 1) - 1 }));
  } else {
    parts.push({ name: t("Programme"), from: 1, to: n });
  }
  if (c.program.piece_id.length > n) parts.push({ name: t("Encores"), from: n + 1, to: c.program.piece_id.length, enc: true });
  return parts;
}
// Facts about this line, as plain text in brackets (never pills: pills are for things you can click).
// The piece's own facts go next to its title; a composer's first time goes next to their name.
const FIRST_YEAR_OF_NAME = new Map();
CONCERTS.forEach(c => c.program.piece_id.forEach(pid => namesOf(PIECE.get(pid)).forEach(n => {
  if (!FIRST_YEAR_OF_NAME.has(n)) FIRST_YEAR_OF_NAME.set(n, c.year);
})));
// Facts about a line, as quiet tags (text, never pills: they cannot be clicked), in words that say what
// they mean: a piece new to the concert, played only that once, or back after a long absence.
const BACK_AFTER = 20;   // years away from the concert before a return is tagged (Víctor, 2026-11-01; LLM.md)
function pieceAside(c, pos) {
  const plays = PLAYS.get(c.program.piece_id[pos - 1]);
  const idx = plays.findIndex(p => p.year === c.year && p.pos === pos);
  // "only time" needs a later concert to have left it out: in the latest concert everything new is just new
  // a first time is a chip: it opens the concert's new pieces and colours the years by how many each had
  const on = state.card && state.card.kind === "fresh" && state.year === c.year ? " on" : "";
  if (idx === 0 && plays.length === 1 && c.year < CONCERTS[N - 1].year) return ` <button type="button" class="chip k k-new${on}" title="${t("Played at the New Year's Concert this once only: see this year's new pieces")}">${t("only time")}</button>`;
  if (idx === 0) return ` <button type="button" class="chip k k-new${on}" title="${t("First time this piece was played at the New Year's Concert: see this year's new pieces")}">${t("new")}</button>`;
  const gap = c.year - plays[idx - 1].year;
  // every other line says which time it is, counting this concert (Víctor, 2026-12-30)
  const nth = ordinal(idx + 1, true);
  const count = ` <span class="tag tag-nth" title="${t("The {nth} time this piece is played at the New Year's Concert", { nth })}">${t("{nth} time", { nth })}</span>`;
  const r = RANK.get(c.program.piece_id[pos - 1]), top = r ? ` <span class="tag tag-top" title="${t("Number {k} of the most played: {n} concerts up to today", { k: r.place, n: r.n })}">top ${r.place}</span>` : "";
  return count + top + (gap >= BACK_AFTER ? ` <span class="tag tag-back tag-piece" title="${t("Not played at the concert for {n} years", { n: gap })}">${t("back after {n} years", { n: gap }).replace(/^(back|vuelve) /, '<span class="wide">$1 </span>')}</span>` : "");
}
function composerAside(c, name) {
  if (FIRST_YEAR_OF_NAME.get(name) !== c.year) return "";
  const once = CONCERTS.filter(x => x.program.piece_id.some(pid => namesOf(PIECE.get(pid)).includes(name))).length === 1;
  // a chip, like "new": it opens the concert's debuts and colours the years by how many each had
  const on = state.card && state.card.kind === "debuts" && state.year === c.year ? " on" : "";
  return once && c.year < CONCERTS[N - 1].year ? ` <button type="button" class="chip k k-debut${on}" title="${t("The only concert with music by this composer: see this year's debuts")}">${t("only time")}</button>`
    : ` <button type="button" class="chip k k-debut${on}" title="${t("First concert with music by this composer: see this year's debuts")}">${t("debut")}</button>`;
}
// The words a phone leaves out when a line has an arrangement, so that a piece fits in two lines; a tap on the
// chip gives the whole text. A wide screen shows them.
const wide = text => esc(text).replace(/(?<=.), arr\. .+$| de Viena$|^Fragmento de (?=ballet)|^Musikalischer (?=Scherz)/, m => `<span class="wide">${m}</span>`);
// The arrangement is a chip (it lights the years of the same arrangement) and so is the ballet (it lights the years
// with one and opens their list); a soloist stays a quiet tag.
const listOn = kind => state.card && state.card.kind === kind ? " on" : "";
const balletChip = b => `<button type="button" class="chip k k-ballet${listOn("ballets")}" title="${t("Danced on television: see every year with a ballet")}">${KIND[b.kind][0]} ${KIND[b.kind][1]()}</button>`;
const voiceChip = b => `<button type="button" class="chip k k-voice${listOn("singing")}" title="${t("Who sings: see every year with voices")}">🎤 ${esc(b.short[LANG] || b.short.en)}</button>`;
// "Vienna Boys' Choir" and "Sung" as arrangements say the same as the voice's own chip
const onlyVoice = (note, c, pos) => ["boys-choir", "sung"].includes(note.version_group) && SUNG.some(b => b.year === c.year && b.pos === pos);
function noteAside(c, pos) {
  const note = (PERF[c.year] || {})[pos] || {};
  const danced = DANCED.find(b => b.year === c.year && b.pos === pos), sung = SUNG.find(b => b.year === c.year && b.pos === pos);
  const k = state.card, on = k && k.kind === "perf" && k.arr && k.pos === pos && state.year === c.year;
  const byHand = ARRANGED.some(b => b.year === c.year && b.pos === pos);      // somebody's arrangement: the chip opens the list of all
  const chip = note.version && !onlyVoice(note, c, pos) ? `<button type="button" class="chip k k-ver${byHand ? " k-arr" + listOn("arrangements") : on ? " on" : ""}" data-pos="${pos}" title="${esc(note.version)}">${wide(note.version_label ? shown(note.version_label) : t("Arrangement"))}</button>` : "";
  return chip + (note.solista ? ` <span class="tag">${t("soloist")}</span>` : "") + (sung ? voiceChip(sung) : "") + (danced ? balletChip(danced) : "");
}
// What the open card points at: the years to light, and which rows of the concert on screen match.
function yearsOf(k) {
  const fromPieces = test => { const ys = new Set(); catalogue.filter(test).forEach(p => (PLAYS.get(p.piece_id) || []).forEach(x => ys.add(x.year))); return ys; };
  if (!k) return null;
  if (k.kind === "perf") return new Set(PLAYS.get(BY_YEAR.get(state.year).program.piece_id[k.pos - 1]).map(x => x.year));
  if (k.kind === "piece") return new Set((PLAYS.get(k.id) || []).map(x => x.year));
  if (k.kind === "composer") return fromPieces(p => byComposer(p, k.id));
  if (k.kind === "type") return fromPieces(p => p.type === k.id);
  if (k.kind === "cdebuts") return new Set(firstYearOfConductor.values());
  if (LISTS[k.kind]) return new Set(LISTS[k.kind].map(b => b.year));
  if (k.kind === "conductor") return new Set([...CONCERTS.filter(x => x.conductor_id === k.id).map(x => x.year),
    ...[...ANNOUNCED.values()].filter(a => a.conductor_id === k.id).map(a => a.year)]);
  return null;
}
function rowMatches(k, pos, p) {
  if (!k) return false;
  if (k.kind === "perf") return k.pos === pos;
  if (k.kind === "piece") return p.piece_id === k.id;
  if (k.kind === "composer") return byComposer(p, k.id);
  if (k.kind === "type") return p.type === k.id;
  if (LISTS[k.kind]) return LISTS[k.kind].some(b => b.year === state.year && b.pos === pos);
  if (k.kind === "fresh") return firstYearOf.get(p.piece_id) === state.year;
  if (k.kind === "debuts") return namesOf(p).some(n => firstYearOfName.get(n) === state.year);
  return false;
}
function drawAnnounced(a) {
  const cond = CONDUCTOR.get(a.conductor_id);
  const before = CONCERTS.filter(x => x.conductor_id === a.conductor_id).length;
  $("concert").innerHTML = `<div class="c-head">
      <h1>${a.year}</h1>
      <p class="who"><button type="button" data-card="conductor">${esc(cond.name)}</button></p>
      <p class="meta"><span class="badge soon-badge">${t("announced")}</span> ·
        ${before ? t("his {nth} New Year's Concert", { nth: ordinal(before + 1) }) : t("his first New Year's Concert")}</p></div>
    <p class="hint">${t("The programme has not been published yet. The conductor is all that is known.")}</p>
    <p class="src">${t("Source:")} <a href="${esc(a.source)}" target="_blank" rel="noopener">${t("announcement, wienerphilharmoniker.at")}</a></p>`;
}
// Where the encores come from, beside their heading, when the orchestra's page does not list them
// (the split into parts is credited once, in the Sources line above).
function lineSource(c, pos) {
  const o = ((META[c.year] || {}).origin || {})[pos];
  const page = c.source ? `<a href="${esc(c.source)}" target="_blank" rel="noopener">${t("the Vienna Philharmonic's page")}</a>` : t("the Vienna Philharmonic's page");
  if (!o) return t("listed on {page}", { page });
  const how = o.from === "wikipedia_de"
    ? `<a href="${esc(o.url)}" target="_blank" rel="noopener">${t("German Wikipedia")}</a>`
    : o.from === "zdf" ? `<a href="${esc(o.url)}" target="_blank" rel="noopener">${t("the ZDF broadcast page")}</a>` : t("added by hand, no second source yet");
  return t("not on {page}; {how}", { page, how }) + (o.disc ? t(", confirmed by the official recording") : "");
}
function partSource(c, part) {
  const meta = META[c.year] || {};
  const bits = [];
  if (part.enc) {
    const o = [];
    for (let p = part.from; p <= part.to; p++) if ((meta.origin || {})[p]) o.push(meta.origin[p]);
    if (o.length) {
      const all = o.length === part.to - part.from + 1 ? t("not listed by the orchestra") : t("{n} not listed by the orchestra", { n: o.length });
      const wiki = o.some(x => x.from === "wikipedia_de"), zdf = o.some(x => x.from === "zdf"), hand = o.some(x => x.from === "hand"), disc = o.every(x => x.disc);
      const named = [wiki ? t("German Wikipedia") : "", zdf ? "ZDF" : ""].filter(Boolean);
      const how = [named.length ? t("source: {who}", { who: yearsList(named) }) : "", hand ? t("added by hand") : ""].filter(Boolean).join(", ");
      bits.push(`${all} (${how}${disc ? t(", confirmed by the recording") : ""})`);
    }
  }
  return bits.length ? ` <span class="part-src">· ${esc(bits.join(" · "))}</span>` : "";
}
// The programme can be read in another order: as played (always the first view), by how many times each piece
// has been played, by composer, or by the year of the music. It lasts while the page is open; it is not part of the link.
let progOrder = "programme";
// One quiet phrase at the right of the heading; the list opens on it (a real select, invisible on top).
function orderPicker() {
  const options = { programme: t("in concert order"), most: t("most played first"), least: t("rarest first"), composer: t("by composer"), year: t("oldest first") };
  return `<label class="prog-order"><span>${options[progOrder]}</span><select aria-label="${t("Order of the programme")}">${Object.entries(options).map(([k, v]) =>
    `<option value="${k}"${k === progOrder ? " selected" : ""}>${v}</option>`).join("")}</select></label>`;
}
// The year of a piece, with what that year is when the source says so (data/ids/pieces_years.csv)
function yearOf(p) {
  const what = { composed: t("Composed in {year}", { year: p.year }), premiere: t("First performed in {year}", { year: p.year }),
    published: t("Published in {year}", { year: p.year }) }[p.year_kind] || t("Dated {year}; the source does not say if composed, performed or published", { year: p.year });
  return `<span class="p-year" title="${esc(what)}">${p.year}</span>`;
}
// Oldest first; the pieces whose year is not known go last, under a heading of their own
function byYear(c, positions, rows) {
  const y = pos => PIECE.get(c.program.piece_id[pos - 1]).year;
  const known = positions.filter(y).sort((a, b) => y(a) - y(b) || a - b), rest = positions.filter(pos => !y(pos));
  return `<p class="order-note">${t("Year of composition or, when it is not known, of the first performance or publication.")}</p>${rows(known, true)}`
    + (rest.length ? `<h3 class="no-year">${t("Year not known")}</h3>${rows(rest, true)}` : "");
}
// "Johann Strauß II." -> "strauss johann ii": by surname, then first name, then I. / II. / Jr. / Sr.
function surnameKey(name) {
  const m = name.match(/^(.*?)( (?:I|II|III|Jr|Sr)\.)?$/), w = m[1].split(" ");
  return [w.pop(), ...w, (m[2] || "").trim()].join(" ").replace(/ß/g, "ss").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}
// One group per composer. A piece written by two brothers is not repeated nor split: it makes a group of its
// own, right after the first of them, so that Johann II · both · Josef reads like the overlap it is.
function composerGroups(c, positions) {
  const groups = new Map();
  positions.forEach(pos => {
    const names = [...namesOf(PIECE.get(c.program.piece_id[pos - 1]))].sort((a, b) => surnameKey(a) < surnameKey(b) ? -1 : 1);
    const key = names.map(surnameKey).join(" ~ ");
    if (!groups.has(key)) groups.set(key, { key, names, list: [] });
    groups.get(key).list.push(pos);
  });
  const out = [...groups.values()].sort((a, b) => a.key < b.key ? -1 : 1);
  out.forEach(g => { g.shared = g.names.length > 1 ? 0 : out.filter(o => o.names.length > 1 && o.names.includes(g.names[0])).reduce((x, o) => x + o.list.length, 0); });
  return out;
}
function groupHead(g, c) {
  const n = g.list.length;
  const count = g.names.length > 1 ? t(n === 1 ? "1 piece together" : "{n} pieces together", { n })
    : t(n === 1 ? "1 piece" : "{n} pieces", { n }) + (g.shared ? " " + t(g.shared === 1 ? "+ 1 shared" : "+ {n} shared", { n: g.shared }) : "");
  const one = PIECE.get(c.program.piece_id[g.list[0] - 1]);
  const who = name => `<button type="button" class="k k-comp" data-cid="${NAME2ID.get(name) ?? one.composer_id}">${esc(name)}</button>${composerAside(c, name)}`;
  return `${g.names.map(who).join(' <span class="amp">+</span> ')} <span class="part-src">· ${count}</span>`;
}
function drawConcert() {
  if (ANNOUNCED.has(state.year)) return drawAnnounced(ANNOUNCED.get(state.year));
  const c = BY_YEAR.get(state.year);
  const idx = CONCERTS.indexOf(c);
  const cond = conductorOf(c);
  const condCount = CONCERTS.filter(x => x.conductor_id === c.conductor_id);
  const nth = condCount.indexOf(c) + 1;
  // people, not composer ids: "Johann Strauß II., Josef Strauß" is two people already counted
  const comps = new Set(c.program.piece_id.flatMap(p => PIECE.get(p).composer.split(/,\s*(?=[A-ZÉ])/)));
  const k = state.card;
  // 2025 Wednesday, 1 January / Riccardo Muti, his 7th of 7 / 17 pieces by 6 composers
  // (the date keeps its year only when it is not the concert's: 1939 was on 31 December 1939)
  const d = (META[c.year] || {}).date || "";
  const day = dateOf(c.year).replace(d.startsWith(String(c.year)) ? new RegExp(`( de)? ${c.year}$`) : /$^/, "");
  const special = META[c.year] && META[c.year].title !== "New Year's Concert" ? META[c.year].title : "";
  // the heading as a short table: who conducted, what was played, which edition, where it comes from
  const edition = c.year === FORERUNNER
    ? t("Before the numbered series (see the note below)")
    : t("{nth} New Year's Concert", { nth: ordinal(c.year - 1940) });
  const note = c.year === FORERUNNER
    ? t("The concert of 31 December 1939 is kept here, but the Vienna Philharmonic counts 1 January 1941 as its 1st New Year's Concert, so it carries no number.")
    : c.year === 1941 ? t("Counted as the 1st by the Vienna Philharmonic. Its forerunner, the concert of 31 December 1939, carries no number.") : "";
  const w = (META[c.year] || {}).wiki || {};
  // every source this concert's page uses, each with what it gives (discreet: one line, roles in grey)
  const meta = META[c.year] || {};
  const origin = Object.values(meta.origin || {});
  const fromWiki = origin.filter(o => o.from === "wikipedia_de").length;
  const fromZdf = origin.filter(o => o.from === "zdf");
  const disc = (typeof recordings === "object" && recordings.discs || {})[c.year];
  const role = what => ` <span class="role">(${what})</span>`;
  const wikiRoles = [meta.parts_source ? t("parts") : "", fromWiki ? (fromWiki > 1 ? t("{n} encores", { n: fromWiki }) : t("1 encore")) : ""].filter(Boolean);
  const links = [c.source ? `<a href="${esc(c.source)}" target="_blank" rel="noopener">${t("Vienna Philharmonic")}</a>${role(t("programme"))}` : "",
    w.en ? `<a href="${esc(w.en)}" target="_blank" rel="noopener">Wikipedia</a>` : "",
    w.de ? `<a href="${esc(w.de)}" target="_blank" rel="noopener">Wikipedia (de)</a>${wikiRoles.length ? role(wikiRoles.join(", ")) : ""}` : "",
    fromZdf.length ? `<a href="${esc(fromZdf[0].url)}" target="_blank" rel="noopener">ZDF</a>${role(fromZdf.length > 1 ? t("{n} encores", { n: fromZdf.length }) : t("1 encore"))}` : "",
    disc ? `<a href="${esc(disc.url)}" target="_blank" rel="noopener">${t("official recording")}</a>${role(t("durations"))}` : ""].filter(Boolean);
  let html = `<div class="c-head">${shareButton(t("Share this concert"))}
      <h1>${c.year} <span class="date">${esc(day)}</span></h1>
      <dl class="c-facts">
        <dt>${t("Conductor")}</dt><dd class="who"><button type="button" data-card="conductor">${esc(cond.name)}</button> (${t("{nth} of {n}", { nth: ordinal(nth), i: nth, n: condCount.length })})${firstYearOfConductor.get(c.conductor_id) === c.year
          ? ` <button type="button" class="chip k k-cdebut${k && k.kind === "cdebuts" ? " on" : ""}" title="${t("This conductor's first New Year's Concert: see every conductor's first")}">${t("debut")}</button>` : ""}</dd>
        <dt>${t("Programme")}</dt><dd>${t("{pieces} by {composers}", { pieces: `<span class="e-piece">${t("{n} pieces", { n: c.program.piece_id.length })}</span>`, composers: `<span class="e-composer">${t("{n} composers", { n: comps.size })}</span>` })}</dd>
        <dt>${t("Edition")}</dt><dd>${edition}</dd>
        ${special ? `<dt>${t("Billed as")}</dt><dd><i>${esc(special.replace(/\//g, " / "))}</i></dd>` : ""}
        ${links.length ? `<dt>${t("Sources")}</dt><dd class="c-links">${links.join(" · ")}</dd>` : ""}
      </dl>
      ${note ? `<p class="c-note">${esc(note)}</p>` : ""}
      <p class="tap-key">${t('Tap a <span class="e-conductor">conductor</span>, <span class="e-composer">composer</span>, <span class="e-form">form</span> or <span class="e-piece">piece</span> to light up its years.')}</p>
      <button type="button" class="link c-numbers">${t("This concert in numbers")}</button></div>`;
  // ballet on television, and no source says over which pieces: one line for the whole concert
  const loose = DANCED.filter(b => b.year === c.year && !b.pos);
  if (loose.length && !DANCED.some(b => b.year === c.year && b.pos)) html += `<p class="c-ballet">${balletChip(loose[0])} ${t("on television, we do not know yet over which pieces")}</p>`;
  const voices = SUNG.filter(b => b.year === c.year && !b.pos);
  if (voices.length) html += `<p class="c-ballet">${voiceChip(voices[0])} ${t("in this concert, we do not know yet in which piece")}</p>`;
  const n = Number(c.n_program);
  const cidOf = (p, n) => NAME2ID.get(n) ?? p.composer_id;
  const row = (pos, bis, grouped) => {   // grouped: the composer is already in the group's heading
    const p = PIECE.get(c.program.piece_id[pos - 1]);
    const { t: title, op } = splitOp(p.piece);
    const typeOn = k && k.kind === "type" && k.id === p.type;
    return `<li class="row${rowMatches(k, pos, p) ? " hl" : ""}" tabindex="0" data-pos="${pos}" data-form="${esc(p.type || "")}" data-cids="${namesOf(p).map(n => cidOf(p, n)).join(" ")}">
        <span class="n">${pos}</span><span class="t">${esc(title)}${op ? ` <span class="op">${esc(op)}</span>` : ""}${pieceAside(c, pos)}${bis && pos > n ? ` <span class="tag tag-bis">${t("encore")}</span>` : ""}</span>
        <span class="sub">${progOrder === "year" && p.year ? yearOf(p) : ""}${grouped ? "" : namesOf(p).map(n => { const id = NAME2ID.get(n) ?? p.composer_id; return `<button type="button" class="chip k k-comp${k && k.kind === "composer" && k.id === id ? " on" : ""}" data-cid="${id}">${esc(n)}</button>${composerAside(c, n)}`; }).join(" ")}${p.type && p.type !== "Unknown" ? `<button type="button" class="chip k k-type${typeOn ? " on" : ""}" data-type="${esc(p.type)}">${wide(shown(p.type))}</button>` : ""}${noteAside(c, pos)}</span>
      </li>`;
  };
  const all = c.program.piece_id.map((_, x) => x + 1);
  const rows = (list, bis, grouped) => `<ol class="prog">${list.map(pos => row(pos, bis, grouped)).join("")}</ol>`;
  const head = (title, first) => `<div class="part-head"><h2>${title}</h2>${first ? orderPicker() : ""}</div>`;
  if (progOrder === "programme") {
    partsOf(c).forEach((part, x) => {
      const film = ((PERF[c.year] || {})[part.from] || {})["descanso_" + LANG];      // what fills the interval before this part
      if (film) html += `<aside class="interval"><b>${t("Interval")}</b> · ${esc(film).replace(/\*(.+?)\*/, "<i>$1</i>")}</aside>`;
      html += `<section class="part${part.enc ? " zugaben" : ""}">${head(part.name + partSource(c, part), x === 0)}${rows(all.slice(part.from - 1, part.to), false)}</section>`;
    });
  } else {
    const count = pos => PLAYS.get(c.program.piece_id[pos - 1]).findIndex(x => x.year === c.year && x.pos === pos) + 1;
    const dir = progOrder === "most" ? -1 : 1;
    html += `<section class="part">${head(t("Programme"), true)}${progOrder === "composer"
      ? composerGroups(c, all).map(g => `<h3 class="by-comp">${groupHead(g, c)}</h3>${rows(g.list, true, true)}`).join("")
      : progOrder === "year" ? byYear(c, all, rows)
      : rows([...all].sort((x, y) => dir * (count(x) - count(y)) || x - y), true)}</section>`;
  }
  $("concert").innerHTML = html;
}
$("concert").addEventListener("click", e => {
  const sh = e.target.closest(".c-head > .share");
  if (sh) return shareUrl(location.origin + location.pathname + "#" + state.year, sh);
  if (e.target.closest(".c-numbers")) {
    const y = state.year;
    showView("analysis");
    history.replaceState(null, "", `#analysis/numbers-${y}`);
    window.showConcertNumbers?.(y);
    return requestAnimationFrame(() => $("concert-pick").closest(".plot-box").scrollIntoView({ block: "start" }));
  }
  const comp = e.target.closest(".k-comp");
  if (comp) return go(state.year, { kind: "composer", id: Number(comp.dataset.cid) });
  const type = e.target.closest(".k-type");
  if (type) return go(state.year, { kind: "type", id: type.dataset.type });
  if (e.target.closest(".k-arr")) return go(state.year, { kind: "arrangements" });
  const ver = e.target.closest(".k-ver");
  if (ver) return go(state.year, { kind: "perf", pos: Number(ver.dataset.pos), arr: true });
  if (e.target.closest(".k-new")) { setColourBy("fresh"); return go(state.year, { kind: "fresh" }); }
  if (e.target.closest(".k-debut")) { setColourBy("debuts"); return go(state.year, { kind: "debuts" }); }
  if (e.target.closest(".k-cdebut")) { setColourBy("conductor"); return go(state.year, { kind: "cdebuts" }); }
  if (e.target.closest(".k-ballet")) return go(state.year, { kind: "ballets" });
  if (e.target.closest(".k-voice")) return go(state.year, { kind: "singing" });
  const row = e.target.closest(".row");
  if (row) return go(state.year, { kind: "perf", pos: Number(row.dataset.pos) });
  if (e.target.closest('[data-card="conductor"]')) go(state.year, { kind: "conductor", id: conductorIdOf(state.year) });
});
// Pointing at a composer (a chip, or the heading of a group) tints every piece of theirs in the programme.
function tintComposer(cid) {
  $("concert").querySelectorAll(".row").forEach(r => r.classList.toggle("of-comp", !!cid && r.dataset.cids.split(" ").includes(cid)));
}
// Pointing at a form does the same in orange: the same form darker, the rest of its family lighter. From plain
// "Polka", which is the whole family, every polka is marked alike.
const formFamily = f => f.startsWith("Polka") ? "Polka" : f.replace(/^Other dances$/, "Other dance");
function tintForm(form) {
  const fam = formFamily(form);
  $("concert").querySelectorAll(".row").forEach(r => {
    const same = !!form && formFamily(r.dataset.form) === fam, exact = same && (form === fam || r.dataset.form === form || fam !== "Polka");
    r.classList.toggle("of-form", exact);
    r.classList.toggle("of-family", same && !exact);
  });
}
$("concert").addEventListener("mouseover", e => {
  const b = e.target.closest(".k-comp"), f = e.target.closest(".k-type");
  tintComposer(b ? b.dataset.cid : "");
  tintForm(f ? f.dataset.type : "");
});
$("concert").addEventListener("mouseleave", () => { tintComposer(""); tintForm(""); });
$("concert").addEventListener("change", e => {
  if (!e.target.matches(".prog-order select")) return;
  progOrder = e.target.value;
  drawConcert();
  $("concert").querySelector(".prog-order select").focus({ preventScroll: true });
});
$("concert").addEventListener("keydown", e => {
  const row = e.target.closest(".row");
  if (row && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); row.click(); }
});

// --- cards ---------------------------------------------------------------------------------------
// What each musical form is, with its Wikipedia article: copied from the old page (web/nyc/functions.js).
const TYPE_INFO = {
  "Waltz": {
    label: "dance form",
    desc: "A waltz is a dance in triple time, central to the Viennese tradition.",
    wiki: "https://en.wikipedia.org/wiki/Waltz"
  },
  "Polka": {
    label: "dance form",
    desc: "A polka is a lively dance in duple time, originally from Bohemia. Polka schnell is a faster and more brilliant variant. Polka mazurka combines polka rhythm with mazurka accents. Polka francaise is lighter and more elegant in character.",
    wiki: "https://en.wikipedia.org/wiki/Polka"
  },
  "March": {
    label: "musical form",
    desc: "A processional piece with a strong rhythmic drive.",
    wiki: "https://en.wikipedia.org/wiki/March_(music)"
  },
  "Galop": {
    label: "dance form",
    desc: "A galop is a very fast dance, typically used as a closing number.",
    wiki: "https://en.wikipedia.org/wiki/Galop"
  },
  "Quadrille": {
    label: "dance form",
    desc: "A quadrille is a suite of short dances, originally for ballroom figures.",
    wiki: "https://en.wikipedia.org/wiki/Quadrille"
  },
  "Overture": {
    label: "musical form",
    desc: "Introductory orchestral piece, often opening an opera or operetta.",
    wiki: "https://en.wikipedia.org/wiki/Overture"
  },
  "Csárdás": {
    label: "dance form",
    desc: "Hungarian dance with a slow introduction followed by a fast section.",
    wiki: "https://en.wikipedia.org/wiki/Cs%C3%A1rd%C3%A1s"
  },
  "Fantasie": {
    label: "musical form",
    desc: "Free-form composition with an improvisatory character.",
    wiki: "https://en.wikipedia.org/wiki/Fantasia_(musical_form)"
  }
};  
function typeInfo(name) {
  return TYPE_INFO[name] || TYPE_INFO[Object.keys(TYPE_INFO).find(k => name.includes(k))];
}
// the descriptions above, as sentences of the page (scripts/i18n.py collects literal sentences only)
const TYPE_DESC = [t("A waltz is a dance in triple time, central to the Viennese tradition."),
  t("A polka is a lively dance in duple time, originally from Bohemia. Polka schnell is a faster and more brilliant variant. Polka mazurka combines polka rhythm with mazurka accents. Polka francaise is lighter and more elegant in character."),
  t("A processional piece with a strong rhythmic drive."), t("A galop is a very fast dance, typically used as a closing number."),
  t("A quadrille is a suite of short dances, originally for ballroom figures."), t("Introductory orchestral piece, often opening an opera or operetta."),
  t("Hungarian dance with a slow introduction followed by a fast section."), t("Free-form composition with an improvisatory character.")];
// YouTube refuses watch?v= and youtu.be addresses inside an iframe; only /embed/ works.
function youtubeEmbed(url) {
  const m = String(url).match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{6,})/);
  return m ? "https://www.youtube.com/embed/" + m[1] : url;
}
function mini(years, here) {
  return `<div class="mini" style="--n:${N}">${CONCERTS.map(c =>
    `<i class="${years.has(c.year) ? "on" : ""}${c.year === here ? " here" : ""}" style="--c:${colourOf(c)}" title="${c.year}"></i>`).join("")}</div>
    <div class="mini-axis"><span>${CONCERTS[0].year}</span><span>${CONCERTS[N - 1].year}</span></div>`;
}
function sourceLinks(list) {
  return (list || []).map(s => {
    const [kind, url] = s.split(" ");
    const label = kind === "wikipedia_de" ? t("Wikipedia (de), revision read") : kind === "wph" ? t("Vienna Philharmonic page") : kind === "orf" ? "ORF" : kind;
    return `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}</a>`;
  }).join(" · ");
}
// Concerts is the number to show. Performances only when it differs, and then say why:
// the same piece twice in one concert (Pizzicato-Polka, 1963, nos. 13 and 14).
function repeatsNote(plays) {
  const byYear = {};
  plays.forEach(x => (byYear[x.year] = byYear[x.year] || []).push(x.pos));
  const twice = Object.entries(byYear).filter(([, ps]) => ps.length > 1);
  if (!twice.length) return "";
  const what = twice.map(([y, ps]) => t(ps.length === 2 ? "twice in {year} (nos. {pos})" : "{n} times in {year} (nos. {pos})", { n: ps.length, year: y, pos: yearsList(ps) })).join("; ");
  return `<p class="repeat-note">${t("{n} performances: played {what}, probably repeated on the spot.", { n: plays.length, what })}</p>`;
}
function pieceSummary(pid) {
  const plays = PLAYS.get(pid);
  const years = [...new Set(plays.map(p => p.year))];
  let gap = { n: 0 };
  for (let i = 1; i < years.length; i++) if (years[i] - years[i - 1] > gap.n) gap = { n: years[i] - years[i - 1], a: years[i - 1], b: years[i] };
  return { plays, years, gap };
}
// Durations: length of the track on the confirmed official disc (applause included, the New Year's
// greeting is its own track). Disagreements: what each source says when they do not agree.
const REC = typeof recordings === "object" ? recordings : { durations: {}, disagreements: {}, discs: {} };
const durationOf = (year, pos) => ((REC.durations[year] || {})[pos]);
const mmss = s => Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
function disagreementHtml(year, pos) {
  const list = (REC.disagreements[year] || {})[pos] || [];
  if (!list.length) return "";
  const label = { wph: t("Vienna Philharmonic page"), wikipedia_de: "Wikipedia (de)", musicbrainz: t("disc"), orf: "ORF", science_orf: "science.ORF.at", vienna_at: "vienna.at" };
  return list.map(d => `<div class="sources-differ"><p>${d.campo === "opus" ? t("<b>Sources disagree</b> on the opus number:") : t("<b>Sources disagree</b> on the encore:")}</p>
      <ul>${["wph", "wikipedia_de", "musicbrainz"].filter(k => d[k]).map(k => `<li>${label[k]}: ${esc(d[k])}</li>`).join("")}</ul>
      <p class="small">${esc(d.result_en)}</p></div>`).join("");
}

// One ballet: who, where, and what was special about it
function balletDetail(b, piece = "") {
  const v = k => b[k] ? esc(b[k][LANG] || b[k].en) : "";
  const line = (label, k) => v(k) ? `<dt>${label}</dt><dd>${v(k)}</dd>` : "";
  const how = b.live === 1 ? t("Live") : b.live === 0 ? t("Filmed beforehand") : "";
  return `<p>${KIND[b.kind][0]} <b>${KIND[b.kind][1]()}</b>${piece ? " · " + piece : ""}${how ? ` · ${how}` : ""}</p>
    ${v("special") ? `<p>${v("special")}</p>` : ""}
    <dl class="facts">${b.place ? `<dt>${t("Where")}</dt><dd>${v("place")}${v("region") ? `, ${v("region")}` : ""}</dd>` : ""}${line(t("Company"), "company")}${line(t("Choreography"), "choreography")}${line(t("Costumes"), "costumes")}${line(t("Dancers"), "dancers")}</dl>
    <p class="small">${t("Source:")} ${b.src.map(([label, url]) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}</a>`).join(" · ")}${b.lapiz ? ` · <span class="lapiz">${t("transcribed, not yet confirmed")}</span>` : ""}</p>`;
}
// One performance with voices: who, and how
function voiceDetail(b, piece = "") {
  return `<p>🎤 <b>${esc(b.who[LANG] || b.who.en)}</b>${piece ? " · " + piece : ""}</p><p>${esc(b.special[LANG] || b.special.en)}</p>
    <p class="small">${t("Source:")} ${b.src.map(([label, url]) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}</a>`).join(" · ")}${b.lapiz ? ` · <span class="lapiz">${t("transcribed, not yet confirmed")}</span>` : ""}</p>`;
}
// Every year with voices: the year on screen, who has sung and when, then the list
function singingCard(c) {
  const years = [...new Set(SUNG.map(b => b.year))], year = c ? c.year : state.year;
  const link = b => b.pos ? `<button type="button" class="link" data-year="${b.year}" data-pos="${b.pos}">${esc(splitOp(PIECE.get(BY_YEAR.get(b.year).program.piece_id[b.pos - 1]).piece).t)}</button>` : `<span class="small">${t("piece not known yet")}</span>`;
  const here = SUNG.filter(b => b.year === year);
  const groups = [...new Set(SUNG.flatMap(b => b.groups))].map(g => ({ who: SUNG.find(b => b.groups.length === 1 && b.groups[0] === g).who, years: [...new Set(SUNG.filter(b => b.groups.includes(g)).map(b => b.year))] }))
    .sort((a, b) => b.years.length - a.years.length);
  return `<p class="k-eyebrow">${t("Voices")}</p><h2>${t("Who sings")}</h2>
    <p class="small">${t("The concert is almost always for orchestra alone. These are the times we have a source for somebody singing; the list is still growing.")}</p>
    ${mini(new Set(years), year)}
    <div class="stats"><div><b>${years.length}</b><span>${t("concerts")}</span></div><div><b>${SUNG.filter(b => b.pos).length}</b><span>${t("pieces with singing")}</span></div></div>
    <h3>${t("In {year}", { year })}</h3>
    ${here.length ? here.map(b => `<div class="notes">${voiceDetail(b, link(b))}</div>`).join("") : `<p class="small">${t("Nobody sang, that we know of.")}</p>`}
    <h3>${t("Who, and when")}</h3>
    <ul class="fresh-list who-list">${groups.map(g => `<li><b>${esc(g.who[LANG] || g.who.en)}</b><br>${g.years.map(y => `<button type="button" class="link" data-year="${y}" data-list="singing">${y}</button>`).join(" · ")}</li>`).join("")}</ul>
    <h3>${t("Every year")} ${orderButton()}</h3>
    <ul class="fresh-list by-year">${ordered(years).map(y => `<li><button type="button" class="link" data-year="${y}" data-list="singing">${y}</button> <span>${SUNG.filter(b => b.year === y).map(b => `${link(b)} <span class="small">${esc(b.short[LANG] || b.short.en)}</span>`).join("<br>")}</span></li>`).join("")}</ul>`;
}
// The story of a piece's arrangement, with its sources
function arrangementNote(pid) {
  const n = ARR.notes[pid];
  return n ? `<div class="notes"><p>${esc(n[LANG] || n.en)}</p><p class="small">${t("Sources")}: ${n.src.map(([label, url]) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}</a>`).join(" · ")}${n.lapiz ? ` · <span class="lapiz">${t("transcribed, not yet confirmed")}</span>` : ""}</p></div>` : "";
}
// Every arrangement with a name: the year on screen, who has arranged and when, two stories, then the list
function arrangementsCard(c) {
  const years = [...new Set(ARRANGED.map(b => b.year))], year = c ? c.year : state.year, here = ARRANGED.filter(b => b.year === year);
  const title = b => splitOp(PIECE.get(BY_YEAR.get(b.year).program.piece_id[b.pos - 1]).piece).t;
  const link = b => `<button type="button" class="link" data-year="${b.year}" data-pos="${b.pos}">${esc(title(b))}</button>`;
  const people = Object.entries(ARR.who).map(([id, w]) => ({ ...w, list: ARRANGED.filter(b => b.who === id) })).filter(w => w.list.length).sort((a, b) => b.list.length - a.list.length);
  return `<p class="k-eyebrow">${t("Arrangements")}</p><h2>${t("Who arranged the music")}</h2>
    <p class="small">${t("Much of this music is played in somebody's arrangement. These are the ones the orchestra or Wikipedia name; the list is still growing.")}</p>
    ${mini(new Set(years), year)}
    <div class="stats"><div><b>${people.length}</b><span>${t("arrangers")}</span></div><div><b>${ARRANGED.length}</b><span>${t("performances")}</span></div><div><b>${years.length}</b><span>${t("concerts")}</span></div></div>
    <h3>${t("In {year}", { year })}</h3>
    ${here.length ? `<ul class="fresh-list">${here.map(b => `<li>${link(b)} <span class="small">${esc(ARR.who[b.who].name)}</span></li>`).join("")}</ul>` : `<p class="small">${t("No arranger named, that we know of.")}</p>`}
    <h3>${t("Who, and when")}</h3>
    <ul class="fresh-list who-list">${people.map(w => `<li><b>${w.wiki ? `<a href="${esc(w.wiki)}" target="_blank" rel="noopener">${esc(w.name)}</a>` : esc(w.name)}</b> <span class="small">${w.list.length}</span><br>${[...new Set(w.list.map(b => b.year))].map(y => `<button type="button" class="link" data-year="${y}" data-list="arrangements">${y}</button>`).join(" · ")}</li>`).join("")}</ul>
    <h3>${t("Two stories")}</h3>
    ${Object.keys(ARR.notes).map(pid => `<p class="story"><button type="button" class="link" data-go="piece-${pid}">${esc(splitOp(PIECE.get(Number(pid)).piece).t)}</button></p>${arrangementNote(pid)}`).join("")}
    <h3>${t("Every year")} ${orderButton()}</h3>
    <ul class="fresh-list by-year">${ordered(years).map(y => `<li><button type="button" class="link" data-year="${y}" data-list="arrangements">${y}</button> <span>${ARRANGED.filter(b => b.year === y).map(b => `${link(b)} <span class="small">${esc(ARR.who[b.who].name)}</span>`).join("<br>")}</span></li>`).join("")}</ul>`;
}
// Every year with dancing on television: the year on screen in full, then the list
function balletsCard(c) {
  const years = [...new Set(DANCED.map(b => b.year))], year = c ? c.year : state.year;
  const pieceOf = b => b.pos ? splitOp(PIECE.get(BY_YEAR.get(b.year).program.piece_id[b.pos - 1]).piece).t : "";
  const link = b => `<button type="button" class="link" data-year="${b.year}" data-pos="${b.pos}">${esc(pieceOf(b))}</button>`;
  const here = DANCED.filter(b => b.year === year);
  const item = b => [b.kind === "ballet" ? "" : KIND[b.kind][0], b.pos ? link(b) : `<span class="small">${t("piece not known yet")}</span>`, b.place ? `<span class="small">${esc(b.place[LANG] || b.place.en)}</span>` : ""].filter(Boolean).join(" ");
  return `<p class="k-eyebrow">${t("On television")}</p><h2>${t("The ballets")}</h2>
    <p class="small">${t("{n} concerts with dancing on television, the first in {year}. The lit years are the ones we have a source for; the list is still growing.", { n: years.length, year: years[0] })}</p>
    ${mini(new Set(years), year)}
    <div class="stats"><div><b>${years.length}</b><span>${t("concerts")}</span></div><div><b>${DANCED.filter(b => b.pos).length}</b><span>${t("dances we can name")}</span></div><div><b>${years.filter(y => !DANCED.some(b => b.year === y && b.pos)).length}</b><span>${t("concerts with pieces still unknown")}</span></div></div>
    <h3>${t("In {year}", { year })}</h3>
    ${here.length ? here.map(b => `<div class="notes">${balletDetail(b, b.pos ? link(b) : "")}</div>`).join("") : `<p class="small">${t("No ballet that we know of.")}</p>`}
    <h3>${t("Every year")} ${orderButton()}</h3>
    <ul class="fresh-list by-year">${ordered(years).map(y => `<li><button type="button" class="link" data-year="${y}" data-list="ballets">${y}</button> <span>${DANCED.filter(b => b.year === y).map(item).join("<br>")}</span></li>`).join("")}</ul>`;
}

// One card per piece, in two parts: the piece in the concert on screen (place, part, soloist,
// what came before and after) and the piece across all concerts (years, numbers, every performance).
// From the catalogue the concert is the one where it was played, so the first part is always there.
function pieceCard(pid, c, pos) {
  const p = PIECE.get(pid);
  const { t: title, op } = splitOp(p.piece);
  const { plays, years, gap } = pieceSummary(pid);
  if (c && !pos) { const i = c.program.piece_id.indexOf(pid); pos = i >= 0 ? i + 1 : null; }
  let here = "";
  if (c && pos) {
    const n = Number(c.n_program);
    const part = partsOf(c).find(x => pos >= x.from && pos <= x.to);
    const where = pos > n ? t("encore {i} of {n}", { i: pos - n, n: c.program.piece_id.length - n }) : t("no. {i} of {n} in the programme", { i: pos, n }) + (part && part.part ? `, ${part.name.toLowerCase()}` : "");
    const note = (PERF[c.year] || {})[pos];
    const idx = plays.findIndex(x => x.year === c.year && x.pos === pos);
    const prev = idx > 0 ? plays[idx - 1].year : null;
    let notes = "";
    if (note && (note.solista || note.version && !onlyVoice(note, c, pos))) {
      notes = `<div class="notes">
        ${note.solista ? `<p><b>${t("Soloist")}</b> · ${esc(note.solista)}</p>` : ""}
        ${note.version ? `<p><b>${t("Arrangement")}</b> · ${esc(note.version_label ? shown(note.version_label) : note.version)}${note.version_label && note.version_label !== note.version ? ` <span class="small">(${esc(note.version)})</span>` : ""}</p>${sameArrangementLine(c, pos)}` : ""}
        ${(note.nota || []).filter(x => !/parte empieza|regla de nombres/.test(x)).map(x => `<p class="small">${esc(x)}</p>`).join("")}
        <p class="small">${t("Source:")} ${sourceLinks(note.fuente)}${(note.lapiz || []).some(k => ["solista", "version"].includes(k)) ? ` · <span class="lapiz">${t("transcribed, not yet confirmed")}</span>` : ""}</p>
      </div>`;
    }
    here = `<h3>${t("In {year}", { year: c.year })}</h3>
      ${notes}
      ${SUNG.filter(b => b.year === c.year && b.pos === pos).map(b => `<div class="notes">${voiceDetail(b)}</div>`).join("")}
      ${BALLETS.filter(b => b.year === c.year && b.pos === pos).map(b => `<div class="notes">${balletDetail(b)}</div>`).join("")}
      <dl class="facts">
        <dt>${t("Conductor")}</dt><dd><button type="button" class="link" data-go="conductor">${esc(conductorOf(c).name)}</button></dd>
        <dt>${t("Place")}</dt><dd>${where}</dd>
        <dt>${t("Source")}</dt><dd>${lineSource(c, pos)}</dd>
        <dt>${t("History")}</dt><dd>${idx === 0 ? t("first time at the New Year's Concert") : t("{nth} time; previously {year}", { nth: ordinal(idx + 1, true), year: prev }) + (c.year - prev >= BACK_AFTER ? t(", {n} years before", { n: c.year - prev }) : "")}</dd>
        ${durationOf(c.year, pos) ? `<dt>${t("Recording")}</dt><dd>${mmss(durationOf(c.year, pos))}${onDvd(c.year) ? " (DVD)" : ""} · <a href="${esc(REC.discs[c.year].url)}" target="_blank" rel="noopener">${esc(REC.discs[c.year].title)}</a></dd>` : ""}
      </dl>
      ${disagreementHtml(c.year, pos)}
`;
  }
  const ext = extLinks("piece", pid, { wiki_en: p.links.wiki.en, wiki_de: p.links.wiki.de, imslp: p.links.imslp });
  const yt = p.links.you.this || p.links.you.other;
  const video = yt ? `<div class="video"><iframe src="${esc(youtubeEmbed(yt))}" title="${esc(title)}" loading="lazy" allowfullscreen></iframe></div>` : "";
  return `<p class="k-eyebrow">${t("Piece")}</p>
    <h2>${esc(title)}</h2>
    <p class="by">${namesOf(p).map(n => `<button type="button" data-go="composer-${NAME2ID.get(n) ?? p.composer_id}">${esc(n)}</button>`).join(", ")}${op ? " · " + esc(op) : ""}${p.type ? ` · <button type="button" class="chip k k-type" data-type="${esc(p.type)}">${esc(shown(p.type))}</button>` : ""}</p>
    ${here}
    ${ARR.notes[pid] ? `<h3>${t("The arrangement")}</h3>${arrangementNote(pid)}` : ""}
    <h3>${t("Across all concerts")}</h3>
    ${mini(new Set(years), c ? c.year : null)}
    <div class="stats"><div><b>${years.length}</b><span>${t("concerts")}</span></div><div><b>${years[0]}</b><span>${t("first played")}</span></div><div><b>${gap.n || "–"}</b><span>${gap.n ? t("years away, {a}–{b}", { a: gap.a, b: gap.b }) : t("longest absence")}</span></div></div>
    ${RANK.has(pid) ? `<p class="small">${t("Number {k} of the most played: {n} concerts up to today", { k: RANK.get(pid).place, n: RANK.get(pid).n })}</p>` : ""}
    ${repeatsNote(plays)}
    ${(() => {
      const timed = plays.filter(x => durationOf(x.year, x.pos)), audio = timed.filter(x => !onDvd(x.year));   // DVDs only when there is nothing else
      const ds = (audio.length ? audio : timed).map(x => durationOf(x.year, x.pos)).sort((a, b) => a - b);
      if (!ds.length) return "";
      const med = ds[Math.floor(ds.length / 2)];
      return `<p class="repeat-note">${t(ds.length > 1 ? "Typical length {len} (median of {n} recorded performances, from {lo} to {hi}). Track length on the official disc, applause included." : "Typical length {len} (one recorded performance). Track length on the official disc, applause included.", { len: mmss(med), n: ds.length, lo: mmss(ds[0]), hi: mmss(ds[ds.length - 1]) })}${timed.some(x => onDvd(x.year)) ? " " + (audio.length ? t("The DVDs leave more applause and are not counted here.") : t("It is from a DVD, which leaves more applause.")) : ""}</p>`;
    })()}
    <h3>${t("Every performance")} ${orderButton()}</h3>
    <table class="ctable"><thead><tr><th>${t("Year")}</th><th>${t("Conductor")}</th><th title="${t("Its place in that year's programme")}">${t("Position")}</th><th class="n">${t("Length")}</th></tr></thead><tbody>${ordered(plays).map(x => {
      const cc = BY_YEAR.get(x.year);
      const n = Number(cc.n_program), enc = x.pos > n;
      const note = (PERF[x.year] || {})[x.pos] || {};
      const extra = [note.version_label && shown(note.version_label), note.solista].filter(Boolean).map(esc).join(" · ");
      const isHere = c && x.year === c.year && x.pos === pos;
      return `<tr${isHere ? ' class="here"' : ""}><td><button type="button" class="link" data-year="${x.year}" data-pos="${x.pos}">${x.year}</button></td>
        <td>${esc(conductorOf(cc).name)}${extra ? `<span class="sub">${extra}</span>` : ""}</td>
        <td>${enc ? t("encore {i} of {n}", { i: x.pos - n, n: cc.program.piece_id.length - n }) : t("{i} of {n}", { i: x.pos, n })}</td>
        <td class="n">${durationOf(x.year, x.pos) ? (onDvd(x.year) ? `<small class="dvd">DVD</small> ` : "") + mmss(durationOf(x.year, x.pos)) : "–"}</td></tr>`;
    }).join("")}</tbody></table>
    ${video}
    ${ext.length ? `<div class="ext">${ext.join("")}</div>` : ""}
    ${ext.some(x => x.includes("unconf")) ? `<p class="small">${t("* found automatically in Wikidata or IMSLP, not yet confirmed.")}</p>` : ""}`;
}
// Links of a piece or person: what the published files have, plus what scripts/fetch_links.py found in
// Wikidata and IMSLP (nyc/links.js). A link not yet confirmed (lápiz) carries a small mark.
const LINKS = typeof links === "object" ? links : { piece: {}, composer: {}, conductor: {} };
const LINK_LABEL = { wiki_en: "Wikipedia", wiki_de: "Wikipedia (de)", imslp: t("Score (IMSLP)"), wikidata: "Wikidata" };
function extLinks(kind, id, have) {
  const found = (LINKS[kind] || {})[String(id)] || {};
  return Object.keys(LINK_LABEL).map(k => {
    if (kind !== "piece" && k === "imslp") {               // a person's IMSLP page is the list of their works
      const f = found[k];
      return f ? link(f.url, t("Works on IMSLP"), f.estado) : "";
    }
    if (have[k]) return link(have[k], LINK_LABEL[k], "boli");
    return found[k] ? link(found[k].url, LINK_LABEL[k], found[k].estado) : "";
  }).filter(Boolean);
  function link(url, label, estado) {
    return `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}</a>${estado === "boli" ? "" : `<sup class="unconf" title="${t("found automatically, not yet confirmed")}">*</sup>`}`;
  }
}
// A portrait straight from Wikimedia Commons, with who made it and under which licence, linked to
// its Commons page. No portrait in data/ids/portraits.csv means no picture: nothing is guessed.
const PORTRAITS = typeof portraits === "object" ? portraits : { composer: {}, conductor: {} };
// The head of a person's card: portrait (if Commons has one) beside kind, name and Wikipedia link.
// The photo credit goes to the foot of the card, so the head stays clean.
function personHead(kind, id, name, label, wiki) {
  const p = (PORTRAITS[kind] || {})[String(id)];
  const ext = extLinks(kind, id, { wiki_en: wiki });
  const text = `<div><p class="k-eyebrow">${label}</p><h2>${esc(name)}</h2>
    ${ext.length ? `<p class="by links">${ext.join("")}</p>` : ""}</div>`;
  if (!p) return text;
  return `<div class="person-head"><img src="${esc(p.src)}" alt="${esc(name)}" loading="lazy" referrerpolicy="no-referrer">${text}</div>`;
}
function photoCredit(kind, id) {
  const p = (PORTRAITS[kind] || {})[String(id)];
  if (!p) return "";
  const lic = p.license_url ? `<a href="${esc(p.license_url)}" target="_blank" rel="noopener">${esc(p.license)}</a>` : esc(p.license);
  return `<p class="photo-credit">${t("Photo:")} ${esc(p.author)} · ${lic} · <a href="${esc(p.page)}" target="_blank" rel="noopener">Wikimedia Commons</a></p>`;
}
function composerCard(cid) {
  const comp = COMPOSER.get(cid);
  const pieces = catalogue.filter(p => byComposer(p, cid))
    .map(p => ({ p, plays: PLAYS.get(p.piece_id) || [] })).filter(x => x.plays.length)
    .sort((a, b) => b.plays.length - a.plays.length);
  const years = new Set(pieces.flatMap(x => x.plays.map(y => y.year)));
  const perf = pieces.reduce((n, x) => n + x.plays.length, 0);
  const top = pieces.slice(0, 25);
  return `${personHead("composer", cid, comp ? comp.name : "?", t("Composer"), comp && comp.links.wiki.en)}
    ${mini(years, null)}
    <div class="stats"><div><b>${years.size}</b><span>${t("concerts")}</span></div><div><b>${perf}</b><span>${t("pieces played")}</span></div><div><b>${pieces.length}</b><span>${t("different pieces")}</span></div></div>
    <h3>${t("Pieces, most played first")}</h3>
    <table class="ctable"><thead><tr><th class="n">${t("Concerts")}</th><th>${t("Piece")}</th><th class="n">${t("First played")}</th></tr></thead><tbody>${top.map(x => `<tr>
      <td class="n">${x.plays.length}</td>
      <td><button type="button" class="link" data-go="piece-${x.p.piece_id}">${esc(splitOp(x.p.piece).t)}</button></td>
      <td class="n">${x.plays[0].year}</td></tr>`).join("")}</tbody></table>
    ${pieces.length > top.length ? `<p class="hint">${t("and {n} more", { n: pieces.length - top.length })}</p>` : ""}
    ${photoCredit("composer", cid)}`;
}
// Age on the day of the concert: 1 January, except the first one, on 31 December 1939.
function ageAt(born, year) {
  const [y, m, d] = born.split("-").map(Number), [Y, M, D] = year === 1939 ? [1939, 12, 31] : [year, 1, 1];
  return Y - y - (M < m || (M === m && D < d) ? 1 : 0);
}
function conductorCard(id) {
  const cond = CONDUCTOR.get(id);
  const list = CONCERTS.filter(c => c.conductor_id === id);
  const next = [...ANNOUNCED.values()].filter(a => a.conductor_id === id);
  const upcoming = next.map(a => `<p class="notes">${list.length ? t("Announced for <b>{year}</b>.", { year: a.year }) : t("Announced for <b>{year}</b>, a first New Year's Concert.", { year: a.year })}
      <span class="small">${t("Source:")} <a href="${esc(a.source)}" target="_blank" rel="noopener">wienerphilharmoniker.at</a></span></p>`).join("");
  if (!list.length) {
    return `${personHead("conductor", id, cond.name, t("Conductor"), cond.links.wiki.en)}
      ${upcoming}
      ${photoCredit("conductor", id)}`;
  }
  return `${personHead("conductor", id, cond.name, t("Conductor"), cond.links.wiki.en)}
    ${mini(new Set(list.map(c => c.year)), state.year)}
    ${upcoming}
    <div class="stats"><div><b>${list.length}</b><span>${t("concerts")}</span></div><div><b>${list[0].year}</b><span>${t("first")}</span></div><div><b>${list[list.length - 1].year}</b><span>${t("last")}</span></div></div>
    <h3>${t("Concerts")} ${orderButton()}</h3>
    <table class="ctable"><thead><tr><th>${t("Year")}</th><th class="n">${t("Age")}</th><th class="n">${t("Pieces")}</th><th class="n">${t("New to the concert")}</th></tr></thead><tbody>${ordered(list).map(c => {
      const fresh = c.program.piece_id.filter(p => PLAYS.get(p)[0].year === c.year).length;
      return `<tr><td><button type="button" class="link" data-year="${c.year}">${c.year}</button></td>
        <td class="n">${ageAt(cond.born, c.year)}</td><td class="n">${c.program.piece_id.length}</td><td class="n">${fresh || "–"}</td></tr>`;
    }).join("")}</tbody></table>
    ${conductorPieces(list, cond.name)}
    ${photoCredit("conductor", id)}`;
}
// What they have conducted: the pieces they repeated, and the ones nobody else has conducted at these concerts.
function conductorPieces(list, name) {
  const times = new Map(), mine = new Set(list.map(c => c.year));
  list.forEach(c => new Set(c.program.piece_id).forEach(i => times.set(i, (times.get(i) || 0) + 1)));
  const title = i => PIECE.get(i).piece, link = i => `<button type="button" class="link" data-go="piece-${i}">${esc(title(i))}</button>`;
  const repeated = [...times].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1] || title(a[0]).localeCompare(title(b[0])));
  const only = [...times.keys()].filter(i => PLAYS.get(i).every(x => mine.has(x.year))).sort((a, b) => title(a).localeCompare(title(b)));
  const rows = repeated.map(([i, n]) => `<tr><td class="n">${n}</td><td>${link(i)}</td></tr>`), MOST = 10;
  const table = r => `<table class="ctable"><tbody>${r.join("")}</tbody></table>`;
  return `<h3>${t("Pieces")}</h3><p class="small">${t("{n} different pieces, {m} at more than one concert.", { n: times.size, m: repeated.length })}</p>
    ${rows.length ? table(rows.slice(0, MOST)) : ""}
    ${rows.length > MOST ? `<details class="only-theirs"><summary>${t("The other {n}", { n: rows.length - MOST })}</summary>${table(rows.slice(MOST))}</details>` : ""}
    ${only.length ? `<details class="only-theirs"><summary>${t("Only with {name}: {n}", { name: esc(name), n: only.length })}</summary><p>${only.map(link).join(" · ")}</p></details>` : ""}`;
}
function typeCard(name) {
  const pieces = catalogue.filter(p => p.type === name)
    .map(p => ({ p, plays: PLAYS.get(p.piece_id) || [] })).filter(x => x.plays.length)
    .sort((a, b) => b.plays.length - a.plays.length);
  const years = yearsOf({ kind: "type", id: name });
  const perf = pieces.reduce((n, x) => n + x.plays.length, 0);
  const here = BY_YEAR.get(state.year);
  const inThis = here ? here.program.piece_id.filter(pid => PIECE.get(pid).type === name).length : 0;
  const top = pieces.slice(0, 25);
  const info = typeInfo(name);
  return `<p class="k-eyebrow">${t("Musical form")}</p><h2>${esc(shown(name))}</h2>
    ${here ? `<p class="by">${t("{n} in {year}, highlighted in the programme", { n: inThis, year: state.year })}</p>` : ""}
    ${info ? `<p>${esc(t(info.desc))} <a href="${esc(info.wiki)}" target="_blank" rel="noopener">Wikipedia</a></p>` : ""}
    ${mini(years, state.year)}
    <div class="stats"><div><b>${years.size}</b><span>${t("concerts")}</span></div><div><b>${perf}</b><span>${t("pieces played")}</span></div><div><b>${pieces.length}</b><span>${t("different pieces")}</span></div></div>
    <h3>${t("Pieces of this form, most played first")}</h3>
    <table class="ctable"><thead><tr><th class="n">${t("Concerts")}</th><th>${t("Piece")}</th><th>${t("Composer")}</th><th class="n">${t("First played")}</th></tr></thead><tbody>${top.map(x => `<tr>
      <td class="n">${x.plays.length}</td>
      <td><button type="button" class="link" data-go="piece-${x.p.piece_id}">${esc(splitOp(x.p.piece).t)}</button></td>
      <td>${esc(x.p.composer)}</td>
      <td class="n">${x.plays[0].year}</td></tr>`).join("")}</tbody></table>
    ${pieces.length > top.length ? `<p class="hint">${t("and {n} more", { n: pieces.length - top.length })}</p>` : ""}`;
}
// The pieces a concert brought to the New Year's Concert for the first time; the years behind are coloured
// by the same count ("New pieces"), so the card says where this concert stands among them.
function freshCard(c) {
  const value = METRICS.fresh.value, n = value(c);
  const more = CONCERTS.filter(x => value(x) > n).length, top = Math.max(...CONCERTS.map(value));
  const rows = c.program.piece_id.map((pid, i) => [pid, i + 1]).filter(([pid]) => firstYearOf.get(pid) === c.year);
  return `<p class="k-eyebrow">${t("New pieces")}</p><h2>${t("{n} new in {year}", { n, year: c.year })}</h2>
    <p class="small">${n === 0 ? t("Every piece had been played at an earlier concert.")
      : t("Pieces played at the New Year's Concert for the first time, out of {n}.", { n: c.program.piece_id.length })}
      ${more === 0 ? t("No concert brought more.") : t(more === 1 ? "1 concert brought more (the most: {top})." : "{n} concerts brought more (the most: {top}).", { n: more, top })}
      ${t("The years are coloured by how many new pieces each concert had.")}</p>
    ${rows.length ? `<ol class="fresh-list">${rows.map(([pid, pos]) => `<li><button type="button" class="k" data-pos="${pos}">${esc(PIECE.get(pid).piece)}</button> <span class="small">${esc(namesOf(PIECE.get(pid)).join(", "))}</span></li>`).join("")}</ol>` : ""}`;
}
// The composers heard at the concert for the first time; the years are coloured by the same count.
function debutsCard(c) {
  const names = debutsOf(c), n = names.length, value = METRICS.debuts.value;
  const more = CONCERTS.filter(x => value(x) > n).length, top = Math.max(...CONCERTS.slice(1).map(value));
  const who = nm => { const id = NAME2ID.get(nm); return id ? `<button type="button" class="k k-c" data-go="composer-${id}">${esc(nm)}</button>` : esc(nm); };
  const others = CONCERTS.filter(x => x.year !== c.year && debutsOf(x).length);
  return `<p class="k-eyebrow">${t("New composers")}</p><h2>${t(n === 1 ? "1 debut in {year}" : "{n} debuts in {year}", { n, year: c.year })}</h2>
    <p class="small">${t("Composers heard at the New Year's Concert for the first time.")}
      ${t(more === 0 ? "No concert brought more (the most after the first concert: {top})." : more === 1 ? "1 concert brought more (the most after the first concert: {top})." : "{n} concerts brought more (the most after the first concert: {top}).", { n: more, top })}
      ${t("The years are coloured by how many composers each concert brought.")}</p>
    ${n ? `<ol class="fresh-list">${names.map(nm => `<li>${who(nm)}</li>`).join("")}</ol>` : ""}
    <h3>${t("Other debuts")} ${orderButton()}</h3>
    <ul class="fresh-list by-year">${ordered(others).map(x => `<li><button type="button" class="link" data-year="${x.year}" data-debuts>${x.year}</button> <span>${debutsOf(x).map(who).join(", ")}</span></li>`).join("")}</ul>`;
}
// Every conductor's first New Year's Concert, lit on the years in the conductors' colours.
function conductorDebutsCard(c) {
  const rows = [...firstYearOfConductor.entries()].map(([id, y]) => ({ id, y }));
  return `<p class="k-eyebrow">${t("Conductors' debuts")}</p><h2>${t("Every conductor's first concert")}</h2>
    <p class="small">${t("{n} conductors: the lit years are the first New Year's Concert of each.", { n: rows.length })}</p>
    <ol class="fresh-list">${ordered(rows).map(r => `<li><button type="button" class="link" data-year="${r.y}">${r.y}</button>
      <button type="button" class="k k-c" data-go="conductor-${r.id}">${esc(CONDUCTOR.get(r.id).name)}</button></li>`).join("")}</ol>`;
}
// Lists of concerts in a card (a conductor's, a piece's): newest first by default, and the reader can turn
// them round. The choice belongs to the device (localStorage), not to the link.
let listOrder = "newest";
try { listOrder = localStorage.getItem("nyc.listOrder") || "newest"; } catch { /* private window */ }
function setOrder(v) { listOrder = v; try { localStorage.setItem("nyc.listOrder", v); } catch { /* ignore */ } }
const ordered = arr => listOrder === "newest" ? [...arr].reverse() : arr;
const orderButton = () => `<button type="button" class="order-toggle" title="${t("Change the order")}">${listOrder === "newest" ? t("Newest first") : t("Oldest first")} ⇅</button>`;
function drawCard() {
  const body = $("card-body");
  const c = BY_YEAR.get(state.year);
  const k = state.card;
  // one card, in the view that is showing it
  const home = state.over ? $("view-analysis") : $("layout");
  if ($("card").parentNode !== home) home.append($("card"));
  document.body.classList.toggle("card-over", !!state.over);
  document.body.classList.toggle("card-open", !!k && (state.view === "concerts" || !!state.over));
  const family = !k ? "" : { perf: "piece", piece: "piece", composer: "composer", type: "form", conductor: "conductor", fresh: "piece", debuts: "composer", cdebuts: "conductor", ballets: "ballet", singing: "voice", arrangements: "piece" }[k.kind];
  if (family) document.body.dataset.kind = family; else delete document.body.dataset.kind;
  if (!k) {
    body.innerHTML = `<p class="hint">${t("Tap a piece to see it as it was played that year, and across all the concerts.")}</p>`;
    return paintStrip(null);
  }
  if (k.kind === "perf") body.innerHTML = pieceCard(c.program.piece_id[k.pos - 1], c, k.pos);
  else if (k.kind === "piece") body.innerHTML = pieceCard(k.id, c, null);
  else if (k.kind === "composer") body.innerHTML = composerCard(k.id);
  else if (k.kind === "type") body.innerHTML = typeCard(k.id);
  else if (k.kind === "conductor") body.innerHTML = conductorCard(k.id);
  else if (k.kind === "fresh") body.innerHTML = freshCard(c);
  else if (k.kind === "debuts") body.innerHTML = debutsCard(c);
  else if (k.kind === "cdebuts") body.innerHTML = conductorDebutsCard(c);
  else if (k.kind === "ballets") body.innerHTML = balletsCard(c);
  else if (k.kind === "singing") body.innerHTML = singingCard(c);
  else if (k.kind === "arrangements") body.innerHTML = arrangementsCard(c);
  body.insertAdjacentHTML("afterbegin", shareButton(t("Share this card")));
  paintStrip(yearsOf(k), sameArrangement(k));
  $("card").scrollTop = 0;
}
$("card").addEventListener("click", e => {
  if (e.target.closest("#card-close")) return closeCard();
  const sh = e.target.closest(".share");
  if (sh) return shareUrl(location.origin + location.pathname + shareHash(state), sh);
  const la = e.target.closest("[data-arr]");
  if (la) return go(state.year, { kind: "perf", pos: Number(la.dataset.arr), arr: true }, "replace");
  if (e.target.closest(".order-toggle")) { setOrder(listOrder === "newest" ? "oldest" : "newest"); return drawCard(); }
  const ty = e.target.closest("[data-type]");
  if (ty) return go(state.year, { kind: "type", id: ty.dataset.type });
  const b = e.target.closest("[data-go], [data-pos], [data-year]");
  if (!b) return;
  if (b.dataset.go === "conductor") return go(state.year, { kind: "conductor", id: conductorIdOf(state.year) });
  if (b.dataset.go) {
    const [kind, id] = b.dataset.go.split("-");
    return go(state.year, { kind, id: Number(id) });
  }
  const year = b.dataset.year ? Number(b.dataset.year) : state.year;
  go(year, b.dataset.pos ? { kind: "perf", pos: Number(b.dataset.pos) } : "debuts" in b.dataset ? { kind: "debuts" } : b.dataset.list ? { kind: b.dataset.list } : null);
});
document.addEventListener("keydown", e => { if (e.key === "Escape" && state.card) closeCard(); });

// --- desktop: the card's edge can be dragged, and the width is remembered (from batalla) -------
function setupDivider() {
  const MIN = 300, MAX = 0.6;
  const apply = w => {
    const v = Math.min(Math.max(w, MIN), Math.round(window.innerWidth * MAX));
    document.documentElement.style.setProperty("--ficha-w", v + "px");
    return v;
  };
  let saved = 420;
  try { saved = Number(localStorage.getItem("nyc-card-w")) || 420; } catch (_) {}
  apply(saved);
  let dragging = false;
  const move = e => {
    if (!dragging) return;
    const x = e.touches ? e.touches[0].clientX : e.clientX;
    const v = apply(window.innerWidth - x - 16);
    try { localStorage.setItem("nyc-card-w", v); } catch (_) {}
  };
  $("divider").addEventListener("mousedown", () => { if (!isNarrow()) { dragging = true; document.body.classList.add("resizing"); } });
  window.addEventListener("mousemove", move);
  window.addEventListener("mouseup", () => { dragging = false; document.body.classList.remove("resizing"); });
  $("divider").addEventListener("keydown", e => {
    const cur = parseInt(getComputedStyle(document.documentElement).getPropertyValue("--ficha-w")) || saved;
    if (e.key === "ArrowLeft") apply(cur + 24);
    if (e.key === "ArrowRight") apply(cur - 24);
  });
}

// --- phone: the sheet's height can be dragged; it snaps and is remembered ----------------------
function setupSheet() {
  const SNAPS = [0.36, 0.6, 0.92];                 // share of the screen height
  const card = $("card"), grip = $("sheet-grip");
  const set = ratio => document.documentElement.style.setProperty("--sheet-h", Math.round(ratio * 100) + "vh");
  try { const r = Number(localStorage.getItem("nyc-sheet-h")); if (r) set(r); } catch (_) {}
  let startY = 0, startH = 0, dragging = false;
  grip.addEventListener("pointerdown", e => {
    if (!isNarrow()) return;
    dragging = true; startY = e.clientY; startH = card.getBoundingClientRect().height;
    grip.setPointerCapture(e.pointerId);
    document.body.classList.add("sheet-dragging");
  });
  grip.addEventListener("pointermove", e => {
    if (!dragging) return;
    const h = Math.min(Math.max(startH + (startY - e.clientY), 80), window.innerHeight * 0.94);
    document.documentElement.style.setProperty("--sheet-h", h + "px");
  });
  // the release of a drag must not count as a tap on whatever is under the finger
  let swallowUntil = 0;
  window.addEventListener("click", e => {
    if (Date.now() < swallowUntil) { e.stopPropagation(); e.preventDefault(); swallowUntil = 0; }
  }, true);
  const end = e => {
    if (!dragging) return;
    dragging = false;
    if (Math.abs(e.clientY - startY) > 6) swallowUntil = Date.now() + 500;
    document.body.classList.remove("sheet-dragging");
    const ratio = card.getBoundingClientRect().height / window.innerHeight;
    if (ratio < 0.2) { set(SNAPS[1]); return closeCard(); }      // dragged nearly away: close
    const snap = SNAPS.reduce((a, b) => Math.abs(b - ratio) < Math.abs(a - ratio) ? b : a);
    set(snap);
    try { localStorage.setItem("nyc-sheet-h", snap); } catch (_) {}
  };
  grip.addEventListener("pointerup", end);
  grip.addEventListener("pointercancel", end);
}

// --- the two tabs: "Analysis and context" (verbatim from the published page) and the catalogue ------
function showView(view, how = "push") {
  leaveOver();
  state.view = view;
  if (view !== "concerts") {
    const h = "#" + view;
    if (h !== location.hash) history[how === "push" ? "pushState" : "replaceState"](null, "", h);
  }
  render();
}
function paintView() {
  document.querySelectorAll(".view-tab").forEach(b => {
    const on = b.dataset.view === state.view;
    b.classList.toggle("on", on);
    b.setAttribute("aria-selected", on);
  });
  ["concerts", "analysis", "catalogue"].forEach(v => $("view-" + v).classList.toggle("on", v === state.view));
  if (state.view !== "concerts") document.body.classList.remove("card-open");
  // the analysis scripts redraw on Bootstrap's "shown.bs.tab" event; keep that contract
  if (state.view === "analysis" && paintView.last !== "analysis") {
    $("stats-tab").dispatchEvent(new Event("shown.bs.tab"));
    // charts drawn while the view was hidden have no size: let Chart.js measure them again once visible
    requestAnimationFrame(() => Object.values(window._charts || {}).forEach(ch => ch && ch.resize && ch.resize()));
  }
  paintView.last = state.view;
}
// Share what is being looked at. The address is computed from the state, not read from the bar. On a
// phone navigator.share opens the system sheet (only the URL: with a title, some apps glue text to the
// link and break it); elsewhere the link is copied and the button says so. Same as Batalla de Flores.
const ICON_SHARE = `<svg class="share-icon" viewBox="0 0 16 16" aria-hidden="true"><circle cx="12.5" cy="3.5" r="2.2"/>
  <circle cx="3.5" cy="8" r="2.2"/><circle cx="12.5" cy="12.5" r="2.2"/>
  <path d="M5.4 6.9 10.6 4.3M5.4 9.1l5.2 2.6" stroke-width="1.4" fill="none"/></svg>`;
function shareButton(title, chart) {
  return `<button type="button" class="share"${chart ? ` data-chart="${esc(chart)}"` : ""} title="${esc(title)}">${ICON_SHARE}<span>${t("Share")}</span></button>`;
}
// the link of a card: a performance keeps its concert; a piece, a person or a form is the same everywhere
function shareHash(s) {
  const c = s.card;
  if (!c) return hashOf(s);
  if (c.kind === "perf") return "#" + s.year + "/" + c.pos;
  if (c.kind === "fresh") return "#" + s.year + "/new";
  if (c.kind === "debuts") return "#" + s.year + "/debuts";
  if (c.kind === "cdebuts") return "#" + s.year + "/conductor-debuts";
  if (c.kind === "type") return "#type-" + encodeURIComponent(c.id);
  return "#" + c.kind + "-" + c.id;
}
async function shareUrl(url, button) {
  try {
    if (navigator.share && matchMedia("(pointer: coarse)").matches) { await navigator.share({ url }); return; }
    await navigator.clipboard.writeText(url);
    const label = button.querySelector("span");
    const before = label.textContent;
    label.textContent = t("Link copied");
    setTimeout(() => { label.textContent = before; }, 2000);
  } catch { /* the reader closed the share sheet: nothing to do */ }
}
function setupViews() {
  $("views").addEventListener("click", e => {
    const b = e.target.closest(".view-tab");
    if (!b) return;
    if (b.dataset.view === "concerts") { leaveOver(); go(state.year, null); }
    else showView(b.dataset.view);
    window.scrollTo({ top: 0 });
  });
  // the index of the analysis: one link per section, built from the section titles
  // short names for each chart inside its section: #analysis/strauss/pct
var CHART_IDS = {
  chartPiecesPerConcert_bar: "pieces", chartConductors: "count", chartConductorAge: "age", chartConductorPieces: "repertoire", chartPlayedByType: "played",
  chartCatalogueByType: "catalogue", chartFormsByYearCount: "by-year",
  chartStraussVsNonStraussPct: "pct", chartStraussVsNonStrauss: "count", chartComposerPerformancesAll: "performances",
  chartComposerCatalogueAll: "catalogue", chartComposersByYearCount: "by-year",
  chartMostRepeatedPieces: "most-repeated", chartNewVsRepeatedByYearCount: "count",
  chartReturns: "waits", chartFormsByDecade: "by-decade", chartComposersByDecade: "by-decade", chartRankAppearances: "rank",
  chartNewVsRepeatedByYearPct: "pct", chartNewVsRepeated: "cumulative", chartDanube: "length", chartConcertHistory: "history",
};
// short, fixed names for the sections, so a shared link reads well: #analysis/strauss
  const SECTION_IDS = [[/consist of/i, "programme", t("Programme")], [/conductor/i, "conductors", t("Conductors")], [/polkas and waltzes/i, "forms", t("Polkas and waltzes")],
    [/strauss family/i, "strauss", t("Strauss")], [/composers have appeared/i, "composers", t("Composers")], [/pieces are often/i, "pieces", t("Most played")],
    [/new pieces and repetitions/i, "new-pieces", t("New pieces")], [/came back/i, "returns", t("Comebacks")],
    [/one concert in numbers/i, "numbers", t("One concert")], [/blue danube/i, "danube", t("The Blue Danube")]];
  // each section gets a readable id from its title ("strauss", "conductor"...), so #analysis/strauss is a link
  const slug = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ").split(" ").filter(w => w.length > 3 && !/^(what|does|consist|about|which|only|have|that|this|from|over|time|year|years|concert|concerts|neujahrskonzert)$/.test(w)).slice(0, 2).join("-");
  const boxes = [...document.querySelectorAll("#statsPane .catalogue-panel > .row > * > .plot-box")];
  const used = new Set();
  $("analysis-toc").innerHTML = boxes.map((b, i) => {
    let short = "";
    if (!b.id) {
      // by the English title (data-en once the page is translated), so the address is the same in every language
      const h = b.querySelector(".plot-title"), en = h && (h.dataset.en || h.textContent);
      const named = h && SECTION_IDS.find(([re]) => re.test(en));
      short = named ? named[2] : "";
      let id = named ? named[1] : (h && slug(en)) || "section-" + (i + 1);
      while (used.has(id)) id += "-" + (i + 1);
      used.add(id);
      b.id = id;
    }
    const title = b.querySelector(".plot-title");
    if (!title) return "";
    const full = t((title.dataset.en || title.textContent).trim());      // a short name in the index, the whole question on hover
    return `<a href="#${b.id}" data-target="${b.id}" title="${esc(full)}">${esc(short || full)}</a>`;
  }).join("");
  // The introductions fold away by default, so the charts come first; one button opens each again.
  document.querySelectorAll("#statsPane .plot-desc").forEach(d => {
    d.classList.add("folded");
    const b = document.createElement("button");
    b.type = "button";
    b.className = "intro-toggle";
    b.textContent = t("Read the introduction");
    b.setAttribute("aria-expanded", "false");
    b.addEventListener("click", () => {
      const open = d.classList.toggle("folded") === false;
      b.textContent = open ? t("Hide the introduction") : t("Read the introduction");
      b.setAttribute("aria-expanded", String(open));
    });
    d.before(b);
  });
  // one link per chart, #analysis/<section>/<chart>, with its own share button in the corner
  document.querySelectorAll("#statsPane canvas").forEach(cv => {
    const box = cv.closest(".catalogue-panel > .row > * > .plot-box");
    // a line of its own just above the chart, right aligned, so it never covers the legend; the link lands here
    const pc = cv.closest(".plot-chart");
    if (!box || !pc) return;
    const id = box.id + "/" + (CHART_IDS[cv.id] || cv.id.replace(/^chart/, "").toLowerCase());
    pc.insertAdjacentHTML("beforebegin", `<div class="chart-share" id="${esc(id)}">${shareButton(t("Share this chart"), id)}</div>`);
  });
  $("statsPane").addEventListener("click", e => {
    const sh = e.target.closest(".share[data-chart]");
    if (sh) shareUrl(location.origin + location.pathname + "#analysis/" + sh.dataset.chart, sh);
  });
  $("analysis-toc").addEventListener("click", e => {
    const a = e.target.closest("a[data-target]");
    if (!a) return;
    e.preventDefault();                       // a refinement: the address names the section, history does not grow
    history.replaceState(null, "", "#analysis/" + a.dataset.target);
    document.getElementById(a.dataset.target).scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

// The catalogue: every piece, its form, its authors and in how many concerts it was played.
// Search by several words, sort by any column, click a piece, a form or a composer.
const CAT_COLS = [
  { key: "piece", label: t("Piece"), get: r => r.title },
  { key: "type", label: t("Musical form"), get: r => r.p.type ? shown(r.p.type) : "" },
  { key: "composer", label: t("Composer"), get: r => r.p.composer },
  { key: "concerts", label: t("Concerts"), get: r => r.concerts, num: true },
  { key: "first", label: t("First year"), get: r => r.first, num: true },
  { key: "last", label: t("Last year"), get: r => r.last, num: true },
];
const catRows = catalogue.map(p => {
  const years = [...new Set((PLAYS.get(p.piece_id) || []).map(x => x.year))].sort((a, b) => a - b);
  return { p, title: p.piece, concerts: years.length, first: years[0], last: years[years.length - 1] };
});
const catSort = { key: "piece", dir: 1 };
// the concert to show alongside: the one on screen if it qualifies, otherwise the latest that does
function yearWith(test) {
  const here = BY_YEAR.get(state.year);
  if (here && test(here)) return state.year;
  const list = CONCERTS.filter(test);
  return list.length ? list[list.length - 1].year : state.year;
}
function drawCatalogue() {
  const words = $("cat-search").value.toUpperCase().split(/\s+/).filter(Boolean);
  const col = CAT_COLS.find(c => c.key === catSort.key);
  const rows = catRows
    .filter(r => { const txt = CAT_COLS.slice(0, 4).map(c => c.get(r)).join(" ").toUpperCase(); return words.every(w => txt.includes(w)); })
    .sort((a, b) => {
      const x = col.get(a), y = col.get(b);
      return catSort.dir * (col.num ? x - y : String(x).localeCompare(String(y)));
    });
  $("cat-table").innerHTML = `<thead><tr>${CAT_COLS.map(c => `<th data-key="${c.key}">${c.label}${c.key === catSort.key ? `<span class="dir">${catSort.dir > 0 ? "▲" : "▼"}</span>` : ""}</th>`).join("")}</tr></thead>
    <tbody>${rows.map(r => `<tr data-pid="${r.p.piece_id}">
      <td class="t">${esc(r.title)}</td>
      <td>${r.p.type && r.p.type !== "Unknown" ? `<button type="button" class="chip k k-type" data-type="${esc(r.p.type)}">${esc(shown(r.p.type))}</button>` : ""}</td>
      <td>${namesOf(r.p).map(n => `<button type="button" class="chip k k-comp" data-cid="${NAME2ID.get(n) ?? r.p.composer_id}">${esc(n)}</button>`).join(" ")}</td>
      <td class="n">${r.concerts}</td>${[r.first, r.last].map(y => `<td class="y"><button type="button" class="link" data-year="${y}">${y}</button></td>`).join("")}</tr>`).join("")}</tbody>`;
  $("cat-count").textContent = t("{n} displayed pieces", { n: rows.length });
}
function setupCatalogue() {
  const clear = () => { $("cat-clear").hidden = !$("cat-search").value; };
  $("cat-search").addEventListener("input", () => { clear(); drawCatalogue(); });
  $("cat-clear").addEventListener("click", () => { $("cat-search").value = ""; clear(); drawCatalogue(); $("cat-search").focus(); });
  $("cat-table").addEventListener("click", e => {
    const th = e.target.closest("th");
    if (th) {
      catSort.dir = catSort.key === th.dataset.key ? -catSort.dir : (["concerts", "last"].includes(th.dataset.key) ? -1 : 1);
      catSort.key = th.dataset.key;
      return drawCatalogue();
    }
    const show = (year, card) => { go(year, card); $("concert").scrollIntoView({ behavior: "smooth", block: "start" }); };
    const yr = e.target.closest("[data-year]");       // a year: that concert, with the piece open
    if (yr) return show(Number(yr.dataset.year), { kind: "piece", id: Number(yr.closest("tr").dataset.pid) });
    const comp = e.target.closest(".k-comp");
    if (comp) {
      const id = Number(comp.dataset.cid);
      return show(yearWith(c => c.program.piece_id.some(pid => byComposer(PIECE.get(pid), id))), { kind: "composer", id });
    }
    const type = e.target.closest(".k-type");
    if (type) {
      const form = type.dataset.type;
      return show(yearWith(c => c.program.piece_id.some(pid => PIECE.get(pid).type === form)), { kind: "type", id: form });
    }
    const tr = e.target.closest("tr[data-pid]");
    if (tr) {
      const pid = Number(tr.dataset.pid);
      show(yearWith(c => c.program.piece_id.includes(pid)), { kind: "piece", id: pid });
    }
  });
  drawCatalogue();
}

// --- go --------------------------------------------------------------------------------------------
function render() { paintView(); drawConcert(); drawCard(); }
$("build").textContent = `v${DATA_V} · ${BUILD_AT}`;
const by0 = new URL(location.href).searchParams.get("by");
if (by0 && METRICS[by0] && METRICS[by0].kind !== "none") colourBy = by0;
drawColourBy();
placeKey();
drawYears();
// the count above the charts, from the data (it was written by hand and went stale when 2027 arrived)
(() => {
  const numbered = CONCERTS.filter(c => c.year !== FORERUNNER), last = CONCERTS[N - 1].year;
  $("analysis-count").textContent = t(upcoming(last)
    ? "{n} concerts: the {numbered} New Year’s Concerts from {first} to {last} and the one of 31 December 1939. The {last} programme is published but not yet played."
    : "{n} concerts: the {numbered} New Year’s Concerts from {first} to {last} and the one of 31 December 1939.",
    { n: N, numbered: numbered.length, first: numbered[0].year, last });
})();
wireYears();
setupDivider();
setupSheet();
setupViews();
setupCatalogue();
Object.assign(state, readHash());
if (!location.hash) history.replaceState(null, "", hashOf(state));
render();
// arriving at #analysis/<section>: open that section once the charts have been laid out
if (state.section) setTimeout(() => { const el = document.getElementById(state.section) || document.getElementById(state.section.split(/[/-]\d*/)[0]) || document.getElementById(state.section.split("/")[0]); if (el) el.scrollIntoView({ block: "start" }); }, 400);
