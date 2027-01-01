// "Now playing": on the day of the concert, which piece is being played. Three ways, the reader chooses:
//   off        nothing but the switch
//   estimated  from the timetable of data/live.csv (live.js) and the length of each piece on the discs
//   own        the reader taps the number of the piece they hear, and it runs from there: for a delayed broadcast
// What is being played is not written anywhere apart: its own box in the programme lights up (Víctor, 2027-01-01).
// Víctor can lead it from nyc/panel.html (live_config.js): "manual" puts his times over the estimate, "est" goes
// back to the estimate, "off" takes the whole thing away. The page asks for it every 5 seconds.
// The page asks for live.js again every two minutes, so a correction made during the concert arrives by itself.
// For testing: ?now=2027-01-01T12:20 (Vienna time) makes the page's clock start there.
(function () {
  const YEAR = CONCERTS[N - 1].year, c = BY_YEAR.get(YEAR);
  if (typeof live !== "object" || !live[YEAR]) return;
  let plan = live[YEAR];
  const at = hms => Date.parse(`${YEAR}-01-01T${hms}+01:00`);          // Vienna is on winter time on 1 January
  const fake = new URL(location.href).searchParams.get("now");
  const shift = fake ? Date.parse(fake + (fake.length === 16 ? ":00" : "") + "+01:00") - Date.now() : 0;
  const clock = () => Date.now() + (shift || 0);
  const FROM = at("00:00:00"), UNTIL = at("15:00:00");              // and off by itself as soon as the concert ends
  const ids = c.program.piece_id;

  // the usual length of each piece: the median of its audio discs, or of those of its form
  const own = {}, form = {}, every = [];
  Object.entries(recordings.durations).forEach(([y, d]) => {
    if (onDvd(Number(y)) || !BY_YEAR.has(Number(y))) return;
    Object.entries(d).forEach(([pos, s]) => {
      const id = BY_YEAR.get(Number(y)).program.piece_id[pos - 1];
      if (!PIECE.has(id)) return;
      (own[id] = own[id] || []).push(s); (form[PIECE.get(id).type] = form[PIECE.get(id).type] || []).push(s); every.push(s);
    });
  });
  const median = a => [...a].sort((x, y) => x - y)[a.length >> 1];
  const LENGTH = ids.map(id => 1000 * median(own[id] || form[PIECE.get(id).type] || every));
  const gapBefore = pos => 1000 * (plan.gaps[pos] ?? plan.gap);
  const PART2 = (partsOf(c).filter(p => p.part)[1] || {}).from || 0;

  // when each piece starts, given the times that are known: {position: time}
  function starts(known, extra = {}) {
    const first = Math.min(...Object.keys(known).map(Number)), s = [];
    for (let p = first; p <= ids.length; p++) s[p] = known[p] ?? (p === PART2 && extra.pause ? extra.pause + gapBefore(p) : s[p - 1] + LENGTH[p - 2] + gapBefore(p));
    return s;
  }
  function where(s, extra = {}) {
    const now = clock(), last = ids.length, first = s.findIndex(x => x !== undefined);
    if (now < s[first]) return { state: "before", next: first, when: s[first] };
    if (extra.end ? now >= extra.end : now > s[last] + LENGTH[last - 1] + 60e3) return { state: "after" };
    let p = last; while (p > first && s[p] > now) p--;      // the last one begun: a known time may overtake an estimated one
    if (extra.pause && p < PART2 && now >= extra.pause) return { state: "interval", next: PART2, when: s[PART2] };
    if (p + 1 === PART2 && now > s[p] + LENGTH[p - 1] + 45e3) return { state: "interval", next: PART2, when: s[PART2] };
    return { state: "playing", pos: p, next: p < last ? p + 1 : 0 };
  }

  const KEY = "nyc.now." + YEAR;
  let mode = null, mine = null;      // mine: {pos, at}, the piece the reader hears and when they said so
  try { const k = JSON.parse(localStorage.getItem(KEY) || "{}"); mode = k.mode || null; if (k.mine && k.mine.pos >= 1 && k.mine.pos <= ids.length) mine = k.mine; } catch { /* private window */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ mode, mine })); } catch { /* ignore */ } };
  let remote = null;                 // {mode: "manual" | "est" | "off", seen: {"7": ms, pause: ms, end: ms}}
  const led = () => remote && remote.mode === "manual" && Object.keys(remote.seen || {}).length > 0;
  const planned = () => starts(Object.assign({ 1: at(plan.start) }, Object.fromEntries(Object.entries(plan.seen).map(([p, v]) => [p, at(v)]))));
  // the timetable of the page: [when each piece starts, {pause, end}]
  function timetable() {
    if (!led()) return [planned(), {}];
    // his clock may run some seconds ahead of the reader's: what he has just marked has begun, not "begins in 8 s"
    const marks = Object.fromEntries(Object.entries(remote.seen).map(([k, v]) => [k, v > clock() && v < clock() + 120e3 ? clock() : v]));
    const { pause, end, ...seen } = marks;
    const start = Math.min(at(plan.start), ...Object.values(marks));      // a click before the hour counts: it has begun
    return [starts({ 1: start, ...seen }, { pause, end }), { pause, end }];
  }
  const official = () => where(...timetable());
  // nothing chosen yet: estimated while the concert lasts, off once it is over
  const modeNow = () => mode || (official().state === "after" ? "off" : "est");
  const hhmm = (ms, zone) => new Date(ms).toLocaleTimeString(LANG === "es" ? "es-ES" : "en-GB", { hour: "2-digit", minute: "2-digit", ...(zone ? { timeZone: zone } : {}) });

  // the switch goes inside the heading of the concert, which is redrawn at every tap; the light, on the rows
  let lit = 0, pause = false, ready = false;
  function draw() {
    const panel = $("concert"), on = clock() >= FROM && clock() < UNTIL && state.year === YEAR && official().state !== "after" && !(remote && remote.mode === "off");
    const m = modeNow(), plan4 = !on || m === "off" ? null : m === "est" ? timetable() : mine ? [starts({ [mine.pos]: mine.at }), {}] : null;
    const w = plan4 && where(...plan4);
    lit = w && w.state === "playing" ? w.pos : 0;
    pause = !!w && w.state === "interval";
    const film = panel.querySelector(".interval"); if (film) film.classList.toggle("lit", pause);
    panel.classList.toggle("now-own", on && m === "own");
    panel.querySelectorAll(".row").forEach(r => {
      const yes = Number(r.dataset.pos) === lit;
      r.classList.toggle("now", yes);
      if (yes) r.setAttribute("aria-current", "true"); else r.removeAttribute("aria-current");
    });
    // the hour of what is still to come, in the reader's own time
    const time = (host, ms) => {
      let x = host.querySelector(".when");
      const soon = ms && w.state !== "after" && ms > clock() ? "≈ " + hhmm(ms) : "";
      if (!soon) { if (x) x.remove(); return; }
      if (!x) { x = document.createElement("span"); x.className = "when"; host.prepend(x); }
      if (x.textContent !== soon) x.textContent = soon;
    };
    panel.querySelectorAll(".row").forEach(r => time(r.querySelector(".t"), plan4 && plan4[0][Number(r.dataset.pos)]));
    const two = panel.querySelector(`.row[data-pos="${PART2}"]`), sec = two && two.closest(".part");
    if (sec && sec.querySelector(".row") === two) time(sec.querySelector(".part-head"), plan4 && plan4[0][PART2]);
    const head = panel.querySelector(".c-head"); if (!head) return;
    let box = head.querySelector(".now");
    if (!on) { if (box) box.remove(); return; }
    let note = "";
    if (m === "own" && !w) note = t("Tap the number of the piece you are hearing.");
    else if (w && w.state === "before") {
      const min = Math.ceil((w.when - clock()) / 60e3), here = hhmm(at("11:15:00")), there = hhmm(at("11:15:00"), "Europe/Vienna");
      note = t("Starts at {time} in Vienna", { time: there }) + (here !== there ? " · " + t("{time} for you", { time: here }) : "") + (min <= 90 ? " · " + t("in {n} min", { n: min }) : "");
    } else if (w && w.state === "interval") note = m === "est" ? t("Interval, until about {time}", { time: hhmm(w.when) }) : t("Interval");
    else if (w && w.state === "after") note = t("The concert is over.");
    // the piece itself, a tap away: on a phone its row is below the fold
    const here = lit ? `<button type="button" class="now-go" data-show>♪ ${lit} · ${esc(splitOp(PIECE.get(ids[lit - 1]).piece).t.replace(/ \([^)]*\)$/, ""))}</button>` : "";
    const html = `<span class="now-title">${t("Now playing")}</span>${here}
      <span class="now-modes" role="group" aria-label="${t("Now playing")}">${[["off", t("Off")], ["est", led() ? t("Live") : t("Estimated")], ["own", t("Set it yourself")]].map(([k, l]) => `<button type="button" data-mode="${k}" aria-pressed="${k === m}">${l}</button>`).join("")}</span>${note ? `<span class="now-line">${note}</span>` : ""}`;
    if (!box) { box = document.createElement("div"); box.className = "now"; head.querySelector("h1").after(box); }
    if (ready) { follow_card(); follow(); }
    if (box.dataset.html !== html) { box.innerHTML = html; box.dataset.html = html; }   // only when something changes
  }
// The page opens with the piece being played just under the pinned years, the one before it above, and follows
  // the concert from one to the next, until the reader touches anything; the line of the heading goes back to it.
  let moved = false, shown = 0;
  ["wheel", "touchmove", "pointerdown", "keydown"].forEach(k => window.addEventListener(k, () => { moved = true; }, { passive: true, capture: true }));
  function show(how = "smooth") {
    const row = pos => document.querySelector(`#concert .row[data-pos="${pos}"]`), r = pause ? row(PART2 - 1) : row(lit - 1) || row(lit);
    if (!(lit || pause) || !r || !r.offsetParent) return;
    const pinned = [".views", ".years-pane", ".bars-wrap"].reduce((h, q) => { const e = document.querySelector(q); return h + (e && getComputedStyle(e).position === "sticky" ? e.offsetHeight : 0); }, 0);
    shown = lit || "pause";
    window.scrollTo({ top: r.getBoundingClientRect().top + window.scrollY - pinned - 10, behavior: how });
  }
  const follow = () => { if (!moved && (lit || pause) && (lit || "pause") !== shown && (!state.card || state.card === auto)) show(shown ? "smooth" : "instant"); };
  // On a wide screen the card of the piece being played opens at the right by itself (Víctor, 2027-01-01), unless
  // the reader has a card of their own open or has closed this one. The address does not change; a phone is left alone.
  let auto = null, carded = 0, closed = false;
  function follow_card() {
    if (isNarrow() || state.view !== "concerts" || state.year !== YEAR || !lit || lit === carded) return;
    if (auto && !state.card) closed = true;
    carded = lit;
    if (closed || (state.card && state.card !== auto)) return;
    state.card = auto = { kind: "perf", pos: lit };
    render();
  }
  $("concert").addEventListener("click", e => {
    const m = e.target.closest("[data-mode]"), n = e.target.closest(".now-own .row .n");
    if (e.target.closest("[data-show]")) { show(); moved = false; }
    else if (m) { mode = m.dataset.mode; save(); draw(); show(); }
    else if (n) { mine = { pos: Number(n.closest(".row").dataset.pos), at: clock() }; save(); draw(); }
    else return;
    e.stopPropagation();                                                // the number does not open the piece's card
  }, true);
  new MutationObserver(draw).observe($("concert"), { childList: true });
  async function refresh() {
    if (document.hidden || clock() < FROM || clock() > at("15:00:00") || modeNow() !== "est") return;
    try {
      const txt = await (await fetch("nyc/live.js?t=" + Date.now(), { cache: "no-store" })).text();
      const fresh = JSON.parse(txt.slice(txt.indexOf("{"), txt.lastIndexOf("}") + 1))[YEAR];
      if (fresh && fresh.start) { plan = fresh; draw(); }
    } catch { /* offline: the timetable already here goes on */ }
  }
  let asking = false;
  async function ask() {
    if (asking || typeof live_remote !== "object" || !live_remote.db || document.hidden || clock() < FROM || clock() > UNTIL) return;
    asking = true;
    try {
      const a = await fetch(`${live_remote.db}/live/${YEAR}.json`, { cache: "no-store", signal: AbortSignal.timeout(8000) });
      if (!a.ok) return;
      const x = await a.json(), ok = x && ["manual", "est", "off"].includes(x.mode), seen = {};
      if (ok) Object.entries(x.seen || {}).forEach(([k, v]) => { if (Number.isFinite(v) && (k === "pause" || k === "end" || (Number(k) >= 1 && Number(k) <= ids.length))) seen[k] = v; });
      remote = ok ? { mode: x.mode, seen } : null;
      draw();
    } catch { /* no answer: what was known goes on */ }
    asking = false;
  }
  // While the concert lasts and the reader is somewhere else (another year, the analysis, another card, further down),
  // a quiet line in the bar of the tabs, always at the top, takes them back to the piece being played.
  const pill = document.createElement("button");
  pill.type = "button"; pill.id = "back-live"; pill.hidden = true;
  $("views").append(pill);
  function offer() {
    const on = ready && clock() >= FROM && clock() < UNTIL && !(remote && remote.mode === "off") && modeNow() === "est";
    const w = on ? official() : null, playing = w && w.state === "playing";
    let away = false;
    if (playing || (w && w.state === "interval")) {
      const spot = document.querySelector(playing ? `#concert .row[data-pos="${w.pos}"]` : "#concert .interval");
      const box = spot && spot.offsetParent ? spot.getBoundingClientRect() : null, k = state.card;
      away = state.view !== "concerts" || state.year !== YEAR || !box || box.bottom < pinnedTo() || box.top > innerHeight - 30
        || !!(k && k !== auto && !(k.kind === "perf" && k.pos === w.pos));
    }
    pill.hidden = !away;
    if (!away) return;
    const html = `<i aria-hidden="true"></i><b class="long">${t("Back to live")}</b><b class="short">${t("Live")}</b> <span>${playing ? `♪ ${w.pos} · ${esc(splitOp(PIECE.get(ids[w.pos - 1]).piece).t.replace(/ \([^)]*\)$/, ""))}` : t("Interval")}</span>`;
    if (pill.dataset.html !== html) { pill.innerHTML = html; pill.dataset.html = html; }
  }
  // the lower edge of what is pinned at the top right now
  const pinnedTo = () => Math.max(0, ...[".views", ".years-pane", ".bars-wrap", ".toc"].map(q => { const e = document.querySelector(q); return e && e.offsetParent && getComputedStyle(e).position === "sticky" && e.getBoundingClientRect().top < 120 ? e.getBoundingClientRect().bottom : 0; }));
  pill.addEventListener("click", () => {
    if (typeof leaveOver === "function") leaveOver();
    closed = false; auto = null; carded = 0; state.pushedCard = false;
    go(YEAR, null);
    draw();
    requestAnimationFrame(() => { show("instant"); moved = false; offer(); });
  });
  let soon = 0;
  const later = () => { clearTimeout(soon); soon = setTimeout(offer, 160); };
  window.addEventListener("scroll", later, { passive: true });
  window.addEventListener("resize", later);
  new MutationObserver(later).observe($("concert"), { childList: true });
  new MutationObserver(later).observe($("card-body"), { childList: true });
  draw();
  window.addEventListener("load", () => setTimeout(() => { ready = true; draw(); }, 250));
  ask();
  setInterval(ask, 5e3);
  setInterval(() => { draw(); offer(); }, 5000);
  setInterval(refresh, 120e3);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { draw(); ask(); refresh(); } });
})();
