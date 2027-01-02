// The charts of the Analysis tab that are built on the data as a whole: conductors in time, musical forms and
// composers by decade, one square per piece, the most played, the new ones and the ones that came back.
// One function per chart; colours by what a thing is; every sentence through t() (scripts/i18n.py checks it).
(function () {
  if (typeof Chart === "undefined") return;
  const INK = "#1a1f36", GOLD = "#8f6d2d", NAVY = "#3d4f7a", TEAL = "#3f9a9b", RED = "#b3373a", ORANGE = "#c0650f",
        GREY = "#b4b8c4", SAND = "#d3bd8a", GREEN = "#2e7d4f", BLUE = "#2b5fa8";
  const byYear = [...concerts].sort((a, b) => a.year - b.year);
  const FIRST = byYear[0].year, LAST = byYear[byYear.length - 1].year;
  const PIECE = new Map(catalogue.map(p => [Number(p.piece_id), p]));
  const ids = c => c.program.piece_id.map(Number);
  const narrow = ch => ch.width < 560;
  const font = (w = 600, s = 13) => `${w} ${s}px ${Chart.defaults.font.family}`;
  const cut = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);
  // a title that fits: whole on a wide screen; on a phone without the opus number and the translation
  const short = (s, ch) => {
    s = s.replace(/ Walzer aus der Operette "[^"]*"/, "");
    if (!narrow(ch)) return cut(s, 54);
    const ov = /^Overture\b.*"([^"]+)"/.exec(s);
    return cut(ov ? ov[1] : s.replace(/ \(.*?\)/g, "").replace(/, op\..*$/, ""), 21);
  };
  const decadeTicks = axis => { axis.ticks = []; for (let y = Math.ceil(FIRST / 10) * 10; y <= LAST; y += 10) axis.ticks.push({ value: y }); };
  const yearAxis = () => ({ type: "linear", min: FIRST - 0.5, max: LAST + 0.5, afterBuildTicks: decadeTicks,
    ticks: { callback: v => String(v), maxRotation: 0, autoSkip: true } });
  const names = label => ({ grid: { display: false }, ticks: { autoSkip: false, color: INK, callback(v) { return label(this.getLabelForValue(v), this.chart); } } });
  const mine = ds => ({ _nycTheme: true, borderWidth: 0, borderRadius: 2, ...ds });      // keep the colours given here
  function draw(id, config) {
    const cv = document.getElementById(id);
    if (!cv) return;
    if (window._charts?.[id]) window._charts[id].destroy();
    config.options = { responsive: true, maintainAspectRatio: false, ...config.options };
    (window._charts = window._charts || {})[id] = new Chart(cv, config);
  }
  // text drawn on the chart: fn(ctx, chart) after the bars
  const over = fn => ({ id: "over", afterDatasetsDraw(ch) { const { ctx } = ch; ctx.save(); ctx.textBaseline = "middle"; ctx.fillStyle = INK; fn(ctx, ch); ctx.restore(); } });

  // a row of small buttons above a chart: [value, text], and what to do when one is chosen
  function choices(id, options, pick) {
    const box = document.getElementById(id);
    if (!box) return pick(options[0][0]);
    box.innerHTML = options.map(([v, text], k) => `<button type="button" class="cb${k ? "" : " on"}" data-v="${v}" aria-pressed="${!k}">${text}</button>`).join("");
    box.addEventListener("click", e => {
      const b = e.target.closest("button");
      if (!b) return;
      box.querySelectorAll("button").forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", String(x === b)); });
      pick(b.dataset.v);
    });
    pick(options[0][0]);
  }

  // 1 · who conducted, and when: one mark per concert, conductors in order of arrival or by number of concerts
  function conductorsInTime(order) {
    const name = new Map(conductors.map(c => [Number(c.id), c.name])), years = new Map();
    byYear.forEach(c => { const n = name.get(Number(c.conductor_id)); years.set(n, [...(years.get(n) || []), c.year]); });
    const rows = [...years];
    if (order === "count") rows.sort((a, b) => b[1].length - a[1].length || a[1][0] - b[1][0]);
    draw("chartConductors", {
      type: "bar",
      data: { labels: rows.map(r => r[0]), datasets: [mine({ label: t("Concerts"), backgroundColor: GREEN, grouped: false, barThickness: 13,
        data: rows.flatMap(([n, ys]) => ys.map(y => ({ y: n, x: [y - 0.4, y + 0.4] }))) })] },
      options: { indexAxis: "y", layout: { padding: { right: 30 } },
        scales: { x: yearAxis(), y: names((n, ch) => (narrow(ch) ? n.split(" ").pop() : n)) },
        plugins: { legend: { display: false }, tooltip: { callbacks: { title: i => i[0].raw.y, label: i => String(Math.round(i.raw.x[0] + 0.4)) } } } },
      plugins: [over((ctx, ch) => {
        ctx.font = font(); ctx.textAlign = "right";
        rows.forEach(([, ys], k) => ctx.fillText(ys.length, ch.width - 4, ch.scales.y.getPixelForValue(k)));
      })],
    });
  }

  // 1c · who the conductors are: age, gender and nationality. Each view: some figures, a chart and how to read it
  const person = new Map(conductors.map(c => [Number(c.id), c])), leads = c => person.get(Number(c.conductor_id));
  const mean = v => v.reduce((a, b) => a + b, 0) / v.length;
  // figures in groups, [title, [[number, text, small print], ...]]: statistics apart from records
  const figures = groups => { document.getElementById("trait-figures").innerHTML = groups.map(([title, list]) => `<div class="group" style="--n:${list.length}">${title ? `<h6>${title}</h6>` : ""}${list.map(([v, text, small]) => `<p><b>${v}</b> ${text}${small ? `<small>${small}</small>` : ""}</p>`).join("")}</div>`).join(""); };
  function conductorTrait(what) {
    document.getElementById("chartConductorAge").parentNode.style.height = { age: 380, gender: 120, nationality: 370 }[what] + "px";
    ({ age: conductorAge, gender: conductorGender, nationality: conductorCountry })[what]();
  }
  // one row per group, one mark per concert, the total at the right
  function groupsInTime(rows) {
    draw("chartConductorAge", {
      type: "bar",
      data: { labels: rows.map(r => r[0]), datasets: [mine({ label: t("Concerts"), backgroundColor: GREEN, grouped: false, barThickness: 13,
        data: rows.flatMap(([n, cs]) => cs.map(c => ({ y: n, x: [c.year - 0.4, c.year + 0.4], who: leads(c).name }))) })] },
      options: { indexAxis: "y", layout: { padding: { right: 30 } }, scales: { x: yearAxis(), y: names(n => n) },
        plugins: { legend: { display: false }, tooltip: { displayColors: false, callbacks: { title: i => i[0].raw.who, label: i => String(Math.round(i.raw.x[0] + 0.4)) } } } },
      plugins: [over((ctx, ch) => { ctx.font = font(); ctx.textAlign = "right"; rows.forEach(([, cs], k) => ctx.fillText(cs.length, ch.width - 4, ch.scales.y.getPixelForValue(k))); })],
    });
  }
  function conductorGender() {
    const women = byYear.filter(c => leads(c).gender === "female"), men = byYear.filter(c => leads(c).gender === "male"), heads = l => new Set(l.map(c => c.conductor_id)).size;
    figures([["", [[heads(men), t("men"), t("{n} concerts", { n: men.length })], [heads(women), t("women"), t("{n} concerts", { n: women.length })]]]]);
    groupsInTime([[t("Men"), men], [t("Women"), women]]);
    document.getElementById("readingConductorAge").textContent = women.length ? t("Each mark is a concert.") : t("Each mark is a concert. The second row is not a mistake: it is still waiting for its first one.");
  }
  function conductorCountry() {
    const region = new Intl.DisplayNames([window.LANG === "es" ? "es" : "en"], { type: "region" }), by = new Map();
    byYear.forEach(c => { const k = leads(c).country; by.set(k, [...(by.get(k) || []), c]); });
    const rows = [...by].sort((a, b) => b[1].length - a[1].length || a[1][0].year - b[1][0].year);
    const then = byYear.filter(c => c.year < 1987), since = byYear.filter(c => c.year >= 1987), austrian = l => l.filter(c => leads(c).country === "AT").length, part = l => `${Math.round(100 * austrian(l) / l.length)}%`;
    figures([["", [[by.size, t("countries")], [part(byYear), t("Austrian"), t("{n} of {m} concerts", { n: austrian(byYear), m: byYear.length })],
      [part(then), t("until 1986"), t("{n} of {m} concerts", { n: austrian(then), m: then.length })], [part(since), t("since 1987"), t("{n} of {m} concerts", { n: austrian(since), m: since.length })]]]]);
    groupsInTime(rows.map(([k, cs]) => [region.of(k), cs]));
    document.getElementById("readingConductorAge").textContent = t("Each mark is a concert, and the number on the right is the total. Each conductor counts once, under one country: Barenboim under Argentina, where he was born, though he also holds other citizenships; Kleiber and Harnoncourt, born in Berlin, under Austria.");
  }
  // one dot per concert, a thin line joins those of the same person
  function conductorAge() {
    const pts = byYear.map(c => ({ x: c.year, y: ageAt(leads(c).born, c.year), who: leads(c).name }));
    const people = [...new Set(pts.map(p => p.who))].map(n => pts.filter(p => p.who === n));
    const young = pts.reduce((a, b) => (b.y < a.y ? b : a)), old = pts.reduce((a, b) => (b.y > a.y ? b : a));
    const ages = l => l.map(p => p.y), m = mean(ages(pts)), sd = Math.sqrt(mean(ages(pts).map(v => (v - m) ** 2))), debut = l => Math.round(mean(l.map(x => x[0].y)));
    const back = people.filter(l => l.length > 1), span = l => l[l.length - 1].x - l[0].x, longest = back.reduce((a, b) => (span(b) > span(a) ? b : a));
    const sur = p => p.who.split(" ").pop(), many = l => t("{n} conductors", { n: l.length });
    figures([[t("Statistics"), [[Math.round(m), t("average age"), t("median: {n}", { n: [...ages(pts)].sort((a, b) => a - b)[pts.length >> 1] })], [`±${Math.round(sd)}`, t("spread"), t("standard deviation")], [debut(people), t("average debut"), many(people)]]],
      [t("Records"), [[young.y, t("the youngest"), `${sur(young)}, ${young.x}`], [old.y, t("the oldest"), `${sur(old)}, ${old.x}`], [span(longest), t("years apart"), `${sur(longest[0])}, ${longest[0].x}-${longest[longest.length - 1].x}`]]]]);
    document.getElementById("readingConductorAge").textContent = t("Each dot is a concert, and a line joins those of the same conductor. Until 1986 the average age was {m}; since 1987, when the conductors began to rotate, it has been {n}.",
      { m: Math.round(mean(ages(pts.filter(p => p.x < 1987)))), n: Math.round(mean(ages(pts.filter(p => p.x >= 1987)))) });
    draw("chartConductorAge", {
      type: "line",
      data: { datasets: people.map(l => mine({ label: l[0].who, data: l, borderColor: (PALETTE[l[0].who] || REST) + "b0", backgroundColor: PALETTE[l[0].who] || "#8a90a3", borderWidth: 2.5, pointRadius: 4.5, pointHoverRadius: 7, pointBorderColor: "#fff", pointBorderWidth: 1, tension: 0, clip: false })) },
      options: { interaction: { mode: "nearest", intersect: false }, layout: { padding: { right: 8 } },
        scales: { x: yearAxis(), y: { min: 30, max: 90, ticks: { stepSize: 10 }, title: { display: true, text: t("Age") } } },
        plugins: { legend: { display: false }, tooltip: { displayColors: false, callbacks: { title: i => i[0].raw.who, label: i => `${i.raw.x} · ${t("aged {n}", { n: i.raw.y })}` } } } },
      // surnames beside the dots, the youngest and the oldest first; one that finds no free place is left to the tooltip
      plugins: [over((ctx, ch) => {
        ctx.font = font(600, narrow(ch) ? 11 : 12); ctx.textAlign = "left";
        const at = p => [ch.scales.x.getPixelForValue(p.x), ch.scales.y.getPixelForValue(p.y)], a = ch.chartArea;
        const taken = pts.map(p => { const [x, y] = at(p); return [x - 4, y - 4, x + 4, y + 4]; });
        const last = people.map(l => (l.includes(young) ? young : l.includes(old) ? old : l[l.length - 1]));
        last.sort((p, q) => [young, old].includes(q) - [young, old].includes(p) || people.find(l => l.includes(q)).length - people.find(l => l.includes(p)).length);
        last.forEach(p => {
          const s = p.who.split(" ").pop(), w = ctx.measureText(s).width, [x, y] = at(p);
          for (const [l, m] of [[x + 7, y], [x - w / 2, y - 12], [x - w / 2, y + 13], [x - w - 7, y], [x - w + 4, y - 12], [x - w + 4, y + 13], [x - 4, y + 13], [x - 4, y - 12]]) {
            const b = [l, m - 6, l + w, m + 6];
            if (b[0] < a.left + 2 || b[2] > ch.width || b[1] < a.top || b[3] > a.bottom || taken.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) continue;
            taken.push(b); ctx.fillText(s, l, m); break;
          }
        });
      })],
    });
  }

  // 2 and 4 · how many pieces of each kind in every concert (whole numbers)
  function perConcert(id, groups, groupOf) {
    draw(id, {
      type: "bar",
      data: { labels: byYear.map(c => c.year), datasets: groups.map(([key, text, colour]) => mine({ label: text, backgroundColor: colour, categoryPercentage: 1, barPercentage: 0.84,
        data: byYear.map(c => ids(c).filter(i => groupOf(PIECE.get(i)) === key).length) })) },
      options: { interaction: { mode: "index", intersect: false }, plugins: { legend: { labels: { boxWidth: 14, boxHeight: 14 } } },
        scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, ticks: { stepSize: 5 } } } },
    });
  }

  // 2 and 4 · shares by decade: 100 % bars, the percentage written on each part that has room for it
  function byDecade(id, groups, groupOf) {
    const dec = new Map();
    byYear.forEach(c => {
      const d = Math.max(Math.floor(c.year / 10) * 10, Math.ceil(FIRST / 10) * 10);       // the first concert goes with the 1940s
      const n = dec.get(d) || { total: 0 };
      ids(c).forEach(i => { const g = groupOf(PIECE.get(i)); n[g] = (n[g] || 0) + 1; n.total++; });
      dec.set(d, n);
    });
    const rows = [...dec], label = (d, k) => `${k ? d : FIRST}-${String(Math.min(d + 9, LAST)).slice(2)}`;
    draw(id, {
      type: "bar",
      data: { labels: rows.map(([d], k) => label(d, k)), datasets: groups.map(([key, text, colour]) => mine({ label: text, backgroundColor: colour,
        borderColor: "#fff", borderWidth: { right: 2 }, borderSkipped: false, categoryPercentage: 1, barPercentage: 0.84,
        data: rows.map(([, n]) => 100 * (n[key] || 0) / n.total), counts: rows.map(([, n]) => n[key] || 0) })) },
      options: { indexAxis: "y", scales: { x: { stacked: true, max: 100, display: false }, y: { ...names(x => x), stacked: true } },
        plugins: { legend: { labels: { boxWidth: 14, boxHeight: 14 } },
          tooltip: { callbacks: { label: i => `${i.dataset.label}: ${i.parsed.x.toFixed(1)}% (${i.dataset.counts[i.dataIndex]})` } } } },
      plugins: [over((ctx, ch) => {
        ctx.font = font(600, 12); ctx.textAlign = "center";
        ch.data.datasets.forEach((ds, k) => ch.isDatasetVisible(k) && ch.getDatasetMeta(k).data.forEach((bar, j) => {
          if (bar.x - bar.base < 31) return;
          ctx.fillStyle = [GREY, SAND].includes(ds.backgroundColor) ? INK : "#fff";
          ctx.fillText(`${Math.round(ds.data[j])}%`, (bar.x + bar.base) / 2, bar.y);
        }));
      })],
    });
  }
  const FORMS = [["Polka", t("Polka"), ORANGE], ["Waltz", t("Waltz"), NAVY], ["March", t("March"), GOLD], ["Overture", t("Overture"), TEAL],
    ["Galop", t("Galop"), RED], ["", t("Others"), GREY]];
  const formOf = p => { const f = (p.type || "").startsWith("Polka") ? "Polka" : p.type; return FORMS.some(([k]) => k === f) ? f : ""; };
  const FAMILY = [["Johann Strauß II.", GOLD], ["Josef Strauß", NAVY], ["Johann Strauß I.", TEAL], ["Eduard Strauß", RED]];
  const COMPOSERS = [...FAMILY.map(([n, c]) => [n, n, c]), ["several", t("Two or three brothers"), SAND], ["", t("Other composers"), GREY]];
  const composerOf = p => (p.composer.split("Strauß").length > 2 ? "several" : FAMILY.some(([n]) => n === p.composer) ? p.composer : "");

  // 3 · one square per piece: stacked bars cut by a line in the colour of the card at every whole number
  function squares() {
    const other = byYear.map(c => ids(c).filter(i => !PIECE.get(i).composer.includes("Strauß")).length);
    const total = byYear.map(c => ids(c).length), family = total.map((n, k) => n - other[k]);
    const most = Math.max(...other);
    document.getElementById("readingStraussCounts").textContent =
      t("Each column is a concert and each square a piece, encores included. {n} concerts had only works by the Strauss family. The one with the most pieces by other composers was {year}, with {count}.",
        { n: other.filter(x => !x).length, year: byYear[other.indexOf(most)].year, count: most });
    const set = (label, data, colour) => mine({ label, data, backgroundColor: colour, borderRadius: 0, categoryPercentage: 1, barPercentage: 0.84 });
    draw("chartStraussVsNonStrauss", {
      type: "bar",
      data: { labels: byYear.map(c => c.year), datasets: [set(t("Non Strauss"), other, NAVY), set(t("Strauss"), family, GOLD)] },
      options: { interaction: { mode: "index", intersect: false }, plugins: { legend: { reverse: true } },
        scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, max: Math.max(...total), grid: { display: false }, ticks: { stepSize: 5 } } } },
      plugins: [over((ctx, ch) => {
        const { chartArea: a, scales: { y } } = ch;
        ctx.strokeStyle = "#fff"; ctx.lineWidth = a.width > 600 ? 2 : 1; ctx.beginPath();
        for (let k = 1; k < y.max; k++) { const v = y.getPixelForValue(k); ctx.moveTo(a.left, v); ctx.lineTo(a.right, v); }
        ctx.stroke();
      })],
    });
  }

  // 5 · the most played, by number of concerts
  function mostPlayed(top = 15) {
    const n = new Map();
    byYear.forEach(c => new Set(ids(c)).forEach(i => n.set(i, (n.get(i) || 0) + 1)));
    const best = [...n].sort((a, b) => b[1] - a[1] || PIECE.get(a[0]).piece.localeCompare(PIECE.get(b[0]).piece)).slice(0, top);
    draw("chartMostRepeatedPieces", {
      type: "bar",
      data: { labels: best.map(([i]) => PIECE.get(i).piece), datasets: [mine({ label: t("Concerts"), data: best.map(x => x[1]), backgroundColor: GOLD, categoryPercentage: 1, barPercentage: 0.72 })] },
      options: { indexAxis: "y", layout: { padding: { right: 30 } }, scales: { x: { display: false, beginAtZero: true }, y: names(short) }, plugins: { legend: { display: false } } },
      plugins: [over((ctx, ch) => { ctx.font = font(); ch.getDatasetMeta(0).data.forEach((b, k) => ctx.fillText(best[k][1], b.x + 7, b.y)); })],
    });
  }

  // 5b · every piece from the most to the least played. On logarithmic scales a law of the kind 1/rank is a straight line
  function decay(scale) {
    const n = new Map();
    byYear.forEach(c => new Set(ids(c)).forEach(i => n.set(i, (n.get(i) || 0) + 1)));
    const all = [...n].sort((a, b) => b[1] - a[1]), pts = all.map(([i, y], k) => ({ x: k + 1, y, i })), log = scale === "log";
    const lx = pts.map(p => Math.log(p.x)), ly = pts.map(p => Math.log(p.y)), mean = v => v.reduce((a, b) => a + b, 0) / v.length;
    const mx = mean(lx), my = mean(ly), slope = lx.reduce((s, x, k) => s + (x - mx) * (ly[k] - my), 0) / lx.reduce((s, x) => s + (x - mx) ** 2, 0);
    const fit = x => Math.exp(my + slope * (Math.log(x) - mx));
    const law = pts.filter(p => fit(p.x) <= pts[0].y * 1.05).map(p => ({ x: p.x, y: fit(p.x) }));
    document.getElementById("decay-exponent").textContent = (-slope).toFixed(2);
    [10, 100].forEach(k => { document.getElementById(`decay-${k}`).textContent = pts[k - 1].y; });
    const axis = title => ({ type: log ? "logarithmic" : "linear", title: { display: true, text: title }, ...(log ? { ticks: { callback: v => ([1, 2, 5, 10, 20, 50, 100, 200, 400].includes(v) ? v : "") } } : {}) });
    draw("chartRankAppearances", {
      type: "line",
      data: { datasets: [
        mine({ label: t("Concerts"), data: pts, borderColor: GOLD, backgroundColor: GOLD, borderWidth: 2, pointRadius: log ? 2 : 0, pointHoverRadius: 4, stepped: !log, showLine: !log }),
        mine({ label: t("Decay law"), data: law, borderColor: NAVY, backgroundColor: NAVY, borderWidth: 1.5, borderDash: [6, 5], pointRadius: 0, pointHitRadius: 0 })] },
      options: { interaction: { mode: "nearest", axis: "x", intersect: false }, scales: { x: { ...axis(t("Pieces, from the most to the least played")), min: 1, max: pts.length }, y: { ...axis(t("Concerts")), min: log ? 0.8 : 0 } },
        plugins: { legend: { labels: { usePointStyle: true, pointStyle: "line", pointStyleWidth: 34 } }, tooltip: { filter: x => x.datasetIndex === 0, callbacks: { title: x => (x[0] ? `${x[0].raw.x}. ${PIECE.get(x[0].raw.i).piece}` : ""), label: x => t("{n} concerts", { n: x.raw.y }) } } } },
    });
  }

  // 6 · new pieces and repetitions, with the concert that brought the most new ones
  function newPieces() {
    const seen = new Set(), rows = byYear.map(c => {
      let fresh = 0;
      ids(c).forEach(i => { if (!seen.has(i)) { fresh++; seen.add(i); } });
      return { year: c.year, fresh, total: ids(c).length };
    });
    const top = rows.reduce((a, b) => (b.fresh > a.fresh ? b : a)), at = rows.indexOf(top);
    const played = rows.reduce((s, r) => s + r.total, 0);
    document.getElementById("readingNewVsRepeatedByYearCount").textContent =
      t("Each bar is a concert. A piece is new the first time it is played at a New Year’s Concert. The concert with the most new pieces was {year}: {n} of {total}. In all, {pieces} pieces have been played {played} times.",
        { year: top.year, n: top.fresh, total: top.total, pieces: seen.size, played });
    const set = (label, data, colour) => mine({ label, data, backgroundColor: colour, categoryPercentage: 1, barPercentage: 0.8 });
    draw("chartNewVsRepeatedByYearCount", {
      type: "bar",
      data: { labels: rows.map(r => r.year), datasets: [set(t("New pieces (first time)"), rows.map(r => r.fresh), GOLD), set(t("Repeated pieces"), rows.map(r => r.total - r.fresh), GREY)] },
      options: { interaction: { mode: "index", intersect: false }, scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, max: 27, ticks: { stepSize: 5, callback: v => (v % 5 ? "" : v) } } } },
      plugins: [over((ctx, ch) => {
        const b = ch.getDatasetMeta(1).data[at], y = ch.chartArea.top + 9;
        if (!b || !ch.isDatasetVisible(0) || !ch.isDatasetVisible(1)) return;
        ctx.font = font(); ctx.textAlign = "right";
        ctx.fillText(t("Most new pieces: {year}, {n} of {total}", { year: top.year, n: top.fresh, total: top.total }), ch.chartArea.right, y);
        ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(b.x, y + 10); ctx.lineTo(b.x, b.y - 3); ctx.stroke();
      })],
    });
  }

  // 6b · the share of new pieces: the concerts as a thin line, the average of each decade as a step on top
  function newShare() {
    const seen = new Set(), rows = byYear.map(c => {
      let fresh = 0;
      ids(c).forEach(i => { if (!seen.has(i)) { fresh++; seen.add(i); } });
      return { x: c.year, d: Math.max(Math.floor(c.year / 10) * 10, 1940), y: 100 * fresh / ids(c).length };
    });
    const dec = [...new Set(rows.map(r => r.d))].map(d => { const v = rows.filter(r => r.d === d); return { from: v[0].x - 0.5, to: v[v.length - 1].x + 0.5, y: v.reduce((s, r) => s + r.y, 0) / v.length }; });
    draw("chartNewVsRepeatedByYearPct", {
      type: "line",
      data: { datasets: [
        mine({ label: t("Average of the decade"), data: dec.flatMap(d => [{ x: d.from, y: d.y }, { x: d.to, y: d.y }]), borderColor: GOLD, backgroundColor: GOLD, borderWidth: 4, pointRadius: 0, pointHitRadius: 0 }),
        mine({ label: t("Each concert"), data: rows, borderColor: GREY, backgroundColor: GREY, borderWidth: 1.5, pointRadius: 0, pointHoverRadius: 4 })] },
      options: { interaction: { mode: "nearest", axis: "x", intersect: false }, scales: { x: yearAxis(), y: { min: 0, max: 100, ticks: { callback: v => v + "%" } } },
        plugins: { tooltip: { filter: x => x.datasetIndex === 1, callbacks: { title: x => (x[0] ? String(x[0].raw.x) : ""), label: x => `${t("New pieces")}: ${x.raw.y.toFixed(0)}%` } } } },
      plugins: [over((ctx, ch) => {
        if (!ch.isDatasetVisible(0)) return;
        ctx.font = font(); ctx.textAlign = "center";
        const { x, y } = ch.scales;
        dec.forEach(d => { const s = `${Math.round(d.y)}%`, a = x.getPixelForValue((d.from + d.to) / 2), b = y.getPixelForValue(d.y) - 13, w = ctx.measureText(s).width + 6;
          ctx.fillStyle = "#ffffffd9"; ctx.fillRect(a - w / 2, b - 8, w, 16); ctx.fillStyle = INK; ctx.fillText(s, a, b); });
      })],
    });
  }

  // 6c · how the repertoire has grown: different pieces heard so far, and repetitions
  function growth() {
    const seen = new Set(); let played = 0;
    const rows = byYear.map(c => { ids(c).forEach(i => { seen.add(i); played++; }); return { x: c.year, a: seen.size, b: played - seen.size }; });
    const set = (label, key, colour) => mine({ label, data: rows.map(r => ({ x: r.x, y: r[key] })), borderColor: colour, backgroundColor: colour, borderWidth: 2.5, pointRadius: 0, pointHoverRadius: 4 });
    draw("chartNewVsRepeated", {
      type: "line",
      data: { datasets: [set(t("Different pieces so far"), "a", GOLD), set(t("Repetitions so far"), "b", GREY)] },
      options: { interaction: { mode: "index", intersect: false }, scales: { x: yearAxis(), y: { beginAtZero: true } }, plugins: { tooltip: { callbacks: { title: x => String(x[0].raw.x) } } } },
    });
  }

  // 7 · the longest waits between two performances of the same piece
  function cameBack(top = 12) {
    const last = new Map(), gaps = [];
    byYear.forEach(c => new Set(ids(c)).forEach(i => { if (last.has(i)) gaps.push({ i, from: last.get(i), to: c.year }); last.set(i, c.year); }));
    const best = gaps.sort((a, b) => (b.to - b.from) - (a.to - a.from) || b.to - a.to).slice(0, top);
    draw("chartReturns", {
      type: "bar",
      data: { labels: best.map(g => PIECE.get(g.i).piece), datasets: [mine({ label: "", data: best.map(g => [g.from, g.to]), backgroundColor: BLUE, barThickness: 2, borderSkipped: false })] },
      options: { indexAxis: "y", interaction: { mode: "index", axis: "y", intersect: false }, layout: { padding: { right: 8 } }, scales: { x: yearAxis(), y: names(short) },
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: x => `${best[x.dataIndex].from} → ${best[x.dataIndex].to}` } } } },
      plugins: [over((ctx, ch) => {
        ctx.font = font(); ctx.textAlign = "center";
        const { x, y } = ch.scales;
        best.forEach((g, k) => {
          const a = x.getPixelForValue(g.from), b = x.getPixelForValue(g.to), v = y.getPixelForValue(k);
          ctx.fillStyle = BLUE; [a, b].forEach(p => { ctx.beginPath(); ctx.arc(p, v, 4.5, 0, 7); ctx.fill(); });
          const s = narrow(ch) ? String(g.to - g.from) : t("{n} years", { n: g.to - g.from }), w = ctx.measureText(s).width + 12;
          ctx.fillStyle = "#fff"; ctx.fillRect((a + b - w) / 2, v - 9, w, 18);
          ctx.fillStyle = INK; ctx.fillText(s, (a + b) / 2, v);
        });
      })],
    });
  }

  // 8 · the Blue Danube on the official recordings, concert by concert
  function danube() {
    const all = typeof recordings === "object" ? recordings : { durations: {}, discs: {} }, rec = all.durations, name = new Map(conductors.map(c => [Number(c.id), c.name]));
    const id = catalogue.find(p => /blauen Donau/.test(p.piece)).piece_id, pts = [];
    byYear.forEach(c => ids(c).forEach((i, k) => { const s = i === id && (rec[c.year] || {})[k + 1]; if (s) pts.push({ dvd: (all.discs[c.year] || {}).format === "DVD", x: c.year, y: s / 60, s, who: name.get(Number(c.conductor_id)) }); }));
    const mmss = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`, sorted = pts.filter(p => !p.dvd).sort((a, b) => a.s - b.s);
    const fast = sorted[0], slow = sorted[sorted.length - 1];
    document.getElementById("readingDanube").innerHTML = t("Each dot is an official recording ({n} in all). The time is that of the whole track, final applause included, and the DVDs leave more of it: that is why they go apart, in grey. Among the audio discs, the shortest is {fast}, {fy} ({ft}), and the longest {slow}, {sy} ({st}). Source: track lengths in {mb}.",
      { n: pts.length, fast: fast.who, fy: fast.x, ft: mmss(fast.s), slow: slow.who, sy: slow.x, st: mmss(slow.s), mb: '<a href="https://musicbrainz.org" target="_blank" rel="noopener">MusicBrainz</a>' });
    draw("chartDanube", {
      type: "scatter",
      data: { datasets: [[t("Audio disc"), false, BLUE], [t("DVD (more applause)"), true, GREY]].map(([label, dvd, colour]) => mine({ label, data: pts.filter(p => p.dvd === dvd), backgroundColor: colour, pointRadius: 5, pointHoverRadius: 7 })) },
      options: { layout: { padding: { top: 6, right: 12 } }, scales: { x: { ...yearAxis(), min: pts[0].x - 1.5, max: LAST + 1.5, afterBuildTicks: a => { a.ticks = a.ticks.filter(k => k.value % 5 === 0); } }, y: { min: 8.5, max: 13, ticks: { stepSize: 1, callback: v => (v % 1 ? "" : `${v} min`) } } },
        plugins: { legend: { labels: { usePointStyle: true, pointStyle: "circle" } }, tooltip: { callbacks: { label: x => `${x.raw.x} · ${x.raw.who} · ${mmss(x.raw.s)}` } } } },
      plugins: [over((ctx, ch) => {
        ctx.font = font();
        [[slow, -15], [fast, 16]].forEach(([p, dy]) => { const a = ch.scales.x.getPixelForValue(p.x); ctx.textAlign = a > ch.width * 0.75 ? "right" : a < ch.width * 0.25 ? "left" : "center";
          ctx.fillText(`${p.who.split(" ").pop()} ${p.x}, ${mmss(p.s)}`, a, ch.scales.y.getPixelForValue(p.y) + dy); });
      })],
    });
  }

  // 0 · one concert in numbers: its figures beside those of the ten before, and the past of each of its pieces
  const people = c => new Set(ids(c).flatMap(i => PIECE.get(i).composer.split(/,\s*/)));
  const firstYear = new Map();
  byYear.forEach(c => ids(c).forEach(i => { if (!firstYear.has(i)) firstYear.set(i, c.year); }));
  const facts = c => { const l = ids(c), u = [...new Set(l)];
    return { pieces: l.length, people: people(c).size, fresh: u.filter(i => firstYear.get(i) === c.year).length, other: 100 * l.filter(i => !PIECE.get(i).composer.includes("Strauß")).length / l.length }; };
  const escape = s => String(s).replace(/[&<>"]/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[m]);
  function oneConcert(year) {
    const at = byYear.findIndex(c => c.year === year), c = byYear[at], before = byYear.slice(Math.max(0, at - 10), at), f = facts(c), past = before.map(facts);
    const usual = key => past.reduce((s, x) => s + x[key], 0) / past.length;
    const one = v => v.toLocaleString(window.LANG === "es" ? "es" : "en", { maximumFractionDigits: 1 });
    const tile = (v, text, u) => `<div title="${escape(t("the average is that of the 10 concerts before"))}"><b>${v}</b> <span>${text}</span>${before.length === 10 ? `<small>${t("average: {n}", { n: u })}</small>` : ""}</div>`;
    document.getElementById("concert-figures").innerHTML = tile(opens({ year }, f.pieces), t("pieces"), one(usual("pieces"))) + tile(f.people, t("composers"), one(usual("people")))
      + tile(f.fresh ? opens({ year, card: { kind: "fresh" } }, f.fresh) : 0, t("new pieces"), one(usual("fresh"))) + tile(`${Math.round(f.other)}%`, t("not Strauss"), `${Math.round(usual("other"))}%`);
    const mineIds = new Set(ids(c)), alike = byYear.slice(0, at).map(b => ({ y: b.year, n: [...new Set(ids(b))].filter(i => mineIds.has(i)).length })).sort((a, b) => b.n - a.n || b.y - a.y)[0];
    const dated = [...mineIds].map(i => PIECE.get(i)).filter(p => p.year).sort((a, b) => a.year - b.year), say = p => `${opens({ year, card: { kind: "perf", pos: ids(c).indexOf(Number(p.piece_id)) + 1 } }, escape(p.piece.replace(/, op\..*$/, "")))} (${p.year})`;
    document.getElementById("concert-more").innerHTML = [
      alike && alike.n ? t("The most similar concert before it: {year}, with {n} pieces in common.", { year: opens({ year: alike.y }, alike.y), n: alike.n }) : "",
      dated.length > 1 ? t("The oldest piece with a known year: {old}. The most recent: {recent}.", { old: say(dated[0]), recent: say(dated[dated.length - 1]) }) : "",
    ].filter(Boolean).join(" ");
    const rows = ids(c).map((i, k) => ({ i, label: `${k + 1}. ${PIECE.get(i).piece}`, ys: byYear.slice(0, at + 1).filter(b => ids(b).includes(i)).map(b => b.year) }));
    const cv = document.getElementById("chartConcertHistory");
    cv.parentNode.style.height = `${rows.length * 21 + 34}px`;
    draw("chartConcertHistory", {
      type: "bar",
      data: { labels: rows.map(r => r.label), datasets: [mine({ label: "", grouped: false, barThickness: 12, data: rows.flatMap(r => r.ys.map(y => ({ y: r.label, x: [y - 0.4, y + 0.4] }))),
        backgroundColor: x => (x.raw && Math.round(x.raw.x[0] + 0.4) === year ? GOLD : BLUE) })] },
      options: { indexAxis: "y", layout: { padding: { right: 44 } }, scales: { x: yearAxis(), y: names((s, ch) => { const [, k, name] = /^(\d+\. )(.*)$/.exec(s); return k + (narrow(ch) ? cut(short(name, ch), 15) : short(name, ch)); }) },
        plugins: { legend: { display: false }, tooltip: { callbacks: { title: x => x[0].raw.y, label: x => String(Math.round(x.raw.x[0] + 0.4)) } } } },
      plugins: [over((ctx, ch) => { ctx.font = font(); ctx.textAlign = "right"; rows.forEach((r, k) => { ctx.fillStyle = r.ys.length === 1 ? GOLD : INK; ctx.fillText(r.ys.length === 1 ? t("new") : r.ys.length, ch.width - 4, ch.scales.y.getPixelForValue(k)); }); })],
    });
    const pickBox = document.getElementById("concert-pick");
    if (pickBox.value !== String(year)) pickBox.value = String(year);
    const share = document.querySelector('.share[data-chart^="numbers"]');
    if (share) share.dataset.chart = `numbers-${year}`;
  }
  function concertPicker() {
    const box = document.getElementById("concert-pick"), asked = () => Number((/^#analysis\/numbers-(\d{4})$/.exec(location.hash) || [])[1]);
    const ok = y => byYear.some(c => c.year === y);
    box.innerHTML = [...byYear].reverse().map(c => `<option value="${c.year}">${c.year}</option>`).join("");
    box.addEventListener("change", () => { oneConcert(Number(box.value)); history.replaceState(null, "", `#analysis/numbers-${box.value}`); });
    window.showConcertNumbers = y => ok(y) && oneConcert(y);
    oneConcert(ok(asked()) ? asked() : LAST);
  }

  // 1b · the pieces of each conductor: how many, how many that nobody else has conducted here, and which ones they repeated
  const nameOf = new Map(conductors.map(c => [Number(c.id), c.name])), who = c => nameOf.get(Number(c.conductor_id));
  const conductedBy = new Map();                                                // piece -> the conductors who played it
  byYear.forEach(c => ids(c).forEach(i => conductedBy.set(i, (conductedBy.get(i) || new Set()).add(who(c)))));
  const repertoire = new Map();                                                 // conductor -> their concerts and pieces
  byYear.forEach(c => { const r = repertoire.get(who(c)) || { years: [], times: new Map() }; repertoire.set(who(c), r); r.years.push(c.year);
    new Set(ids(c)).forEach(i => r.times.set(i, (r.times.get(i) || 0) + 1)); });
  const onlyOf = n => [...repertoire.get(n).times.keys()].filter(i => conductedBy.get(i).size === 1);
  const firstBy = n => [...repertoire.get(n).times.keys()].filter(i => [...conductedBy.get(i)][0] === n);   // byYear runs in order: the first is who brought it
  // "then": new to the concert when they conducted it. "ever": nobody else has conducted it, before or since.
  function conductorPieces(how = "then") {
    const then = how === "then", rows = [...repertoire].map(([n, r]) => ({ n, all: r.times.size, only: (then ? firstBy(n) : onlyOf(n)).length })).sort((a, b) => b.all - a.all);
    draw("chartConductorPieces", {
      type: "bar",
      data: { labels: rows.map(r => r.n), datasets: [mine({ label: then ? t("New to the concert then") : t("Nobody else, before or since"), data: rows.map(r => r.only), backgroundColor: GOLD, barPercentage: 0.8 }),
        mine({ label: then ? t("Already played before") : t("Others have too"), data: rows.map(r => r.all - r.only), backgroundColor: GREY, barPercentage: 0.8 })] },
      options: { indexAxis: "y", layout: { padding: { right: 34 } }, interaction: { mode: "index", axis: "y", intersect: false },
        scales: { x: { stacked: true, beginAtZero: true }, y: { stacked: true, ...names((n, ch) => (narrow(ch) ? n.split(" ").pop() : n)) } } },
      plugins: [over((ctx, ch) => {
        ctx.font = font(); ctx.textAlign = "left";
        rows.forEach((r, k) => { if (ch.isDatasetVisible(0) && ch.isDatasetVisible(1)) ctx.fillText(r.all, ch.scales.x.getPixelForValue(r.all) + 6, ch.scales.y.getPixelForValue(k)); });
      })],
    });
    document.getElementById("readingConductorPieces").textContent = (then
      ? t("How many different pieces each one has conducted at these concerts. In gold, the ones nobody had conducted here before: it refers to the moment they were played, even if others repeated them later. The first conductors have an advantage: almost everything was new.")
      : t("How many different pieces each one has conducted at these concerts. In gold, the ones nobody else has conducted, before or since, up to today. The recent ones have an advantage: there has been less time for others to repeat their pieces.")) + " " + t("Click a conductor to open their card.");
  }

  // Everything opens: a bar, a mark, a name on the axis. Each chart says what is under the pointer:
  // { year, card } or { search } for app.js openFromChart(), or null when there is nothing to open.
  const pieceTarget = i => ({ year: yearWith(c => c.program.piece_id.includes(i)), card: { kind: "piece", id: i } });
  const byTitle = new Map(byYear.flatMap(ids).map(i => [PIECE.get(i).piece, i]));
  const personId = new Map(composers.map(c => [c.name, Number(c.id)])), conductorId = new Map(conductors.map(c => [c.name, Number(c.id)]));
  function composerTarget(name) {
    if (/,/.test(name || "")) return { search: name.replace(/,/g, " ") };       // written together: the catalogue lists them
    const id = personId.get(name);
    return id ? { year: yearWith(c => c.program.piece_id.some(i => byComposer(PIECE.get(i), id))), card: { kind: "composer", id } } : null;
  }
  const typeOf = new Map(catalogue.filter(p => p.type).map(p => [t(p.type), p.type]));
  function formTarget(label) {
    const type = typeOf.get(label);
    if (!type) return null;                                                     // "Others" is not one form
    if (type === "Polka") return { search: label };                             // here every kind of polka: four forms, so the catalogue
    return { year: yearWith(c => c.program.piece_id.some(i => PIECE.get(i).type === type)), card: { kind: "type", id: type } };
  }
  const near = (ch, e, mode, opts) => ch.getElementsAtEventForMode(e, mode, opts, true)[0];
  const row = (ch, y) => { const a = ch.chartArea; return y >= a.top && y <= a.bottom ? ch.data.labels[ch.scales.y.getValueForPixel(y)] : undefined; };
  const yearAt = (ch, x) => {
    const a = ch.chartArea, s = ch.scales.x;
    if (x < a.left || x > a.right) return null;
    const y = s.type === "category" ? Number(ch.data.labels[s.getValueForPixel(x)]) : Math.round(s.getValueForPixel(x));
    return byYear.some(c => c.year === y) ? y : null;
  };
  const concertAt = (ch, e, x, y) => { const v = y >= ch.chartArea.top && yearAt(ch, x); return v ? { year: v } : null; };
  const freshAt = (ch, e, x, y) => { const v = concertAt(ch, e, x, y); return v && facts(byYear.find(c => c.year === v.year)).fresh ? { ...v, card: { kind: "fresh" } } : v; };
  const rowOf = target => (ch, e, x, y) => { const l = row(ch, y); return l === undefined ? null : target(l); };
  const titled = rowOf(l => (byTitle.has(l) ? pieceTarget(byTitle.get(l)) : null));
  const segment = target => (ch, e) => { const h = near(ch, e, "nearest", { intersect: true }); return h ? target(ch.data.datasets[h.datasetIndex].label) : null; };
  const markYear = (ch, h) => Math.round(ch.data.datasets[h.datasetIndex].data[h.index].x[0] + 0.4);
  const OPENS = {
    chartPiecesPerConcert_bar: concertAt, chartFormsByYearCount: concertAt, chartComposersByYearCount: concertAt,
    chartStraussVsNonStraussPct: concertAt, chartStraussVsNonStrauss: concertAt, chartNewVsRepeated: concertAt,
    chartNewVsRepeatedByYearCount: freshAt, chartNewVsRepeatedByYearPct: freshAt,
    chartPlayedByType: rowOf(formTarget), chartCatalogueByType: rowOf(formTarget), chartFormsByDecade: segment(formTarget),
    chartComposerPerformancesAll: rowOf(composerTarget), chartComposerCatalogueAll: rowOf(composerTarget), chartComposersByDecade: segment(composerTarget),
    chartMostRepeatedPieces: titled, chartReturns: titled,
    chartConductors(ch, e, x, y) {
      const name = row(ch, y), id = conductorId.get(name), h = near(ch, e, "nearest", { intersect: true });
      if (!id) return null;
      const year = h ? markYear(ch, h) : byYear.filter(c => Number(c.conductor_id) === id).pop().year;
      return { year, card: { kind: "conductor", id } };
    },
    chartConductorAge(ch, e) {
      const h = near(ch, e, "nearest", { intersect: false }), p = h && ch.data.datasets[h.datasetIndex].data[h.index];
      return p ? { year: Array.isArray(p.x) ? Math.round(p.x[0] + 0.4) : p.x, card: { kind: "conductor", id: conductorId.get(p.who) } } : null;
    },
    chartConductorPieces: rowOf(name => ({ year: repertoire.get(name).years.slice(-1)[0], card: { kind: "conductor", id: conductorId.get(name) } })),
    chartConductorRepeats(ch, e, x, y) {
      const label = row(ch, y);
      if (label === undefined) return null;
      const i = byTitle.get(label), h = near(ch, e, "nearest", { intersect: true });
      if (!h) return pieceTarget(i);
      const year = markYear(ch, h);
      return { year, card: { kind: "perf", pos: ids(byYear.find(c => c.year === year)).indexOf(i) + 1 } };
    },
    chartConcertHistory(ch, e, x, y) {
      const label = row(ch, y);
      if (label === undefined) return null;
      const h = near(ch, e, "nearest", { intersect: true }), shown = Number(document.getElementById("concert-pick").value);
      const here = byYear.find(c => c.year === shown), i = ids(here)[ch.data.labels.indexOf(label)];
      const year = h ? markYear(ch, h) : shown;
      return { year, card: { kind: "perf", pos: ids(byYear.find(c => c.year === year)).indexOf(i) + 1 } };
    },
    chartRankAppearances(ch, e, x, y) {
      const a = ch.chartArea, h = x >= a.left && x <= a.right && y >= a.top && y <= a.bottom && ch.getElementsAtEventForMode(e, "nearest", { axis: "x", intersect: false }, true).find(k => k.datasetIndex === 0);
      return h ? pieceTarget(ch.data.datasets[0].data[h.index].i) : null;
    },
    chartDanube(ch, e) {
      const h = near(ch, e, "nearest", { intersect: true });
      if (!h) return null;
      const year = ch.data.datasets[h.datasetIndex].data[h.index].x, c = byYear.find(k => k.year === year);
      return { year, card: { kind: "perf", pos: ids(c).findIndex(i => /blauen Donau/.test(PIECE.get(i).piece)) + 1 } };
    },
  };
  function everythingOpens() {
    Object.entries(OPENS).forEach(([id, find]) => {
      const cv = document.getElementById(id);
      if (!cv) return;
      const at = e => { const ch = window._charts[id]; return ch ? find(ch, e, e.offsetX, e.offsetY) : null; };
      cv.addEventListener("mousemove", e => { cv.style.cursor = at(e) ? "pointer" : ""; });
      cv.addEventListener("click", e => {
        const ch = window._charts[id], legend = ch && ch.legend;                 // a tap on the legend hides a series, as always
        if (legend && legend.options.display && e.offsetY >= legend.top && e.offsetY <= legend.bottom) return;
        const target = at(e);
        if (target) openFromChart(target);
      });
    });
    document.getElementById("statsPane").addEventListener("click", e => {
      const b = e.target.closest("[data-open]");
      if (b) openFromChart(JSON.parse(b.dataset.open));
    });
  }
  const opens = (target, text) => `<button type="button" class="link" data-open="${escape(JSON.stringify(target))}">${text}</button>`;

  addEventListener("load", () => {
    everythingOpens();
    concertPicker();
    choices("conductor-pieces-how", [["then", t("when it was played")], ["ever", t("of all time")]], conductorPieces);
    choices("conductors-order", [["date", t("by date")], ["count", t("by number of concerts")]], conductorsInTime);
    choices("conductor-trait", [["age", t("age")], ["gender", t("gender")], ["nationality", t("nationality")]], conductorTrait);
    perConcert("chartFormsByYearCount", FORMS, formOf);
    byDecade("chartFormsByDecade", FORMS, formOf);
    squares();
    perConcert("chartComposersByYearCount", COMPOSERS, composerOf);
    byDecade("chartComposersByDecade", COMPOSERS, composerOf);
    mostPlayed();
    choices("decay-scale", [["linear", t("normal scale")], ["log", t("logarithmic scale")]], decay);
    newPieces();
    newShare();
    growth();
    cameBack();
    danube();
  });
})();
