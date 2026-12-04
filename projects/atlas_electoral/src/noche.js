// Election night page (#noche; Claude, 2026-11-29): the Ministry's provisional count written by
// pipeline/noche_electoral.py (data/noche/nacional.json, provincias.json) next to our frozen forecast.
// Sections: seat bars (count vs forecast), national table, map of the leading list by province,
// the 350 forecast seats one by one (sure / likely / in play: how many happened) and a table by province.
// #noche/demo reads data/noche_demo/ (a test sample), never the live files.
const d3 = window.d3;
const topojson = window.topojson;
import { load, loadFresh, showTip, hideTip } from "./data.js?v=0.4.0";
import { seatRows, fam, IDEO, BLOQUE_INICIAL } from "./charts.js?v=0.4.0";
import { asientos } from "./resultados.js?v=0.4.0";
import { CLASES } from "./parlamento.js?v=0.4.0";
import { rewind } from "./mapa.js?v=0.4.0";
import { t, loc, fix } from "./i18n.js?v=0.4.0";

const LIVE_ELECTION = "generales_2026-11";
const NOMBRE = { sumar: "Frente Amplio", podemos: "Podemos", salf: "SALF", pp: "PP", psoe: "PSOE", vox: "Vox", junts: "Junts", bildu: "EH Bildu",
  erc: "ERC", pnv: "PNV", bng: "BNG", cc: "CC", izq: "Sumar" };
const nom = (f) => (f === "otros" ? t("Otros") : f === "reg" ? t("Regionalistas") : NOMBRE[f] ?? fam(f).nombre);
const dot = (f) => `<i class="dot" style="background:${fam(f).color}"></i>`;
const n1 = (x, d = 1) => (x == null || isNaN(x) ? "·" : fix(x, d));
const CLASE_TXT = { seguro: "Casi seguros", probable: "Probables", juego: "En juego" };
const clase = (p) => CLASES.find(([, u]) => p >= u)[0];

// seats and vote share by forecast line (f29) of one scope's party list
function porLinea(partidos) {
  const s = {}, v = {}, pc = {}, va = {};
  for (const p of partidos ?? []) {
    const f = p.f29 ?? p.familia ?? "otros";
    va[f] = (va[f] ?? 0) + (p.votos_ant ?? 0);
    s[f] = (s[f] ?? 0) + (p.escanos ?? 0);
    v[f] = (v[f] ?? 0) + (p.votos ?? 0);
    pc[f] = (pc[f] ?? 0) + (p.pct ?? 0);
  }
  return { s, v, pc, va };
}
const barra = (e) => { const o = {}; for (const [f, n] of Object.entries(e)) if (n) { const k = f === "reg" ? "otros" : f; o[k] = (o[k] ?? 0) + n; } return o; };

// Two hemicycles of the count, one dot per seat (Víctor, 29 Nov: "como en el parlamento, en modo partidos y en modo bloques,
// side by side en pantalla grande"): by party, left to right, and by bloc (the site's default grouping, BLOQUE_INICIAL).
const BLOQ = [["izquierda", "Izquierda", "#e30613"], ["otros", "Otros", "#9b9a93"], ["derecha", "Derecha", "#1d84ce"]];
const bloqueDe = (f) => BLOQUE_INICIAL[f] ?? "otros";
function hemiciclos(el, s, extra = {}) {
  // `extra`: lists with seats and no forecast line (Adelante Andalucía), named one by one instead of under "Otros" (Víctor, 30 Nov)
  const nomH = (f) => extra[f]?.nombre ?? nom(f), colorH = (f) => extra[f]?.color ?? fam(f).color, bloqueH = (f) => extra[f]?.bloque ?? bloqueDe(f);
  const dotH = (f) => `<i class="dot" style="background:${colorH(f)}"></i>`;
  const junto = {};
  for (const [f, n] of Object.entries(s)) if (n > 0) { const k = f === "reg" ? "otros" : f; junto[k] = (junto[k] ?? 0) + n; }
  const lista = Object.entries(junto).map(([f, n]) => ({ f, n }));
  const total = d3.sum(lista, (d) => d.n);
  if (!total) return;
  const ideo = (f) => { if (extra[f]?.ideo != null) return extra[f].ideo; const i = IDEO.indexOf(f); return f === "_vac" ? IDEO.indexOf("otros") + 0.5 : i < 0 ? IDEO.indexOf("otros") : i; };
  const bi = (f) => (f === "_vac" ? 1 : BLOQ.findIndex((b) => b[0] === bloqueH(f)));
  // always 350 dots, so the bar in the middle is the 176 mark: seats not yet assigned are hollow, in the centre
  const vac = Math.max(0, 350 - total);
  const conVac = vac ? [...lista, { f: "_vac", n: vac }] : lista;
  const { pts, punto } = asientos(total + vac);
  const dibuja = (svgEl, orden, color, nombre) => {
    const seats = [...conVac].sort(orden).flatMap((d) => d3.range(d.n).map(() => d.f));
    const svg = d3.select(svgEl).attr("viewBox", "-1.04 -1.2 2.08 1.24");
    svg.selectAll("circle").data(pts.map((p, i) => ({ ...p, f: seats[i] }))).join("circle").attr("r", punto).attr("cx", (d) => d.x).attr("cy", (d) => d.y)
      .attr("fill", (d) => (d.f === "_vac" ? "var(--surface)" : color(d.f))).attr("class", (d) => (d.f === "_vac" ? "nc-vac" : null))
      .on("mousemove", (ev, d) => showTip(d.f === "_vac" ? t("Escaño aún sin asignar") : nombre(d.f), ev)).on("mouseleave", hideTip);
    // the majority mark: a vertical bar through the middle of the chamber, with a halo so it reads over the dots
    svg.append("line").attr("x1", 0).attr("x2", 0).attr("y1", -1.09).attr("y2", -0.3).attr("class", "nc-mitad-halo");
    svg.append("line").attr("x1", 0).attr("x2", 0).attr("y1", -1.09).attr("y2", -0.3).attr("class", "nc-mitad");
    svg.append("text").attr("x", 0).attr("y", -1.12).attr("text-anchor", "middle").attr("class", "nc-mitad-txt").text(t("Mayoría: 176"));
  };
  const porPartido = [...lista].sort((a, b) => b.n - a.n);
  const porBloque = BLOQ.map(([g, n, c]) => ({ g, n, c, e: d3.sum(lista.filter((d) => bloqueH(d.f) === g), (d) => d.n), quien: lista.filter((d) => bloqueH(d.f) === g).sort((a, b) => b.n - a.n) }));
  el.innerHTML = `<div class="nc-hemis">
    <figure><figcaption>${t("Por partidos")}</figcaption><svg class="nc-hemi" role="img" aria-label="${t("Hemiciclo del recuento por partidos")}"></svg>
      <div class="legend">${porPartido.map((d) => `<span>${dotH(d.f)}${nomH(d.f)} <b>${d.n}</b></span>`).join("")}</div></figure>
    <figure><figcaption>${t("Por bloques")}</figcaption><svg class="nc-hemi" role="img" aria-label="${t("Hemiciclo del recuento por bloques")}"></svg>
      <div class="legend">${porBloque.filter((b) => b.e).map((b) => `<span><i class="dot" style="background:${b.c}"></i>${t(b.n)} <b>${b.e}</b></span>`).join("")}</div>
      <p class="note">${porBloque.filter((b) => b.e).map((b) => `${t(b.n)}: ${b.quien.map((d) => nomH(d.f)).join(", ")}`).join(". ")}. ${t("La barra vertical marca la mitad del hemiciclo: un bloque tiene mayoría absoluta (176 escaños) si sus puntos la cruzan.")}</p></figure></div>`;
  const [a, b] = el.querySelectorAll("svg");
  dibuja(a, (x, y) => ideo(x.f) - ideo(y.f) || y.n - x.n, (f) => colorH(f), (f) => `${nomH(f)} · ${junto[f]}`);
  dibuja(b, (x, y) => bi(x.f) - bi(y.f) || (x.f === "_vac") - (y.f === "_vac") || ideo(x.f) - ideo(y.f), (f) => BLOQ[bi(f)][2], (f) => `${t(BLOQ[bi(f)][1])} · ${porBloque[bi(f)].e} (${nomH(f)})`);
}

// How the two blocs moved as the count advanced (Víctor, 29 Nov): vote share and seats against the share of stations counted,
// one point per Ministry send (data/noche/evolucion.json, pipeline/noche_evolucion.py). Seats are a step line; 176 is marked.
function evolucion(el, puntos, ant = []) {
  const G = BLOQ.filter(([g]) => g !== "otros");
  const W = 460, H = 300, m = { t: 14, r: 46, b: 34, l: 48 };
  const x = d3.scaleLinear([0, 100], [m.l, W - m.r]);
  const panel = (titulo, k, paso, fmt, extra) => {
    const vals = [...puntos.map((p) => p.nucleo), ...ant.map((p) => p.bloques)].flatMap((q) => G.map(([g]) => q[g]?.[k] ?? null)).filter((v) => v != null);
    const lo = d3.min(vals), hi = d3.max(vals), pad = Math.max((hi - lo) * 0.15, k === "e" ? 4 : 1);
    const y = d3.scaleLinear([Math.min(lo - pad, extra ?? Infinity), Math.max(hi + pad, (extra ?? -Infinity) + (extra ? 3 : 0))], [H - m.b, m.t]).nice();
    const line = d3.line().x((p) => x(p.mesas_pct)).y((p) => y(p.v)).curve(paso ? d3.curveStepAfter : d3.curveLinear);
    const series = G.map(([g, n, c]) => ({ g, n, c, pts: puntos.filter((p) => p.nucleo[g]).map((p) => ({ mesas_pct: p.mesas_pct, v: p.nucleo[g][k], hora: p.hora })) }));
    return `<figure><figcaption>${t(titulo)}</figcaption><svg viewBox="0 0 ${W} ${H}" class="nc-evo" role="img" aria-label="${t(titulo)}">
      ${y.ticks(5).map((v) => `<line class="nc-grid" x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}"/><text class="nc-tick" x="${m.l - 6}" y="${y(v)}" dy=".32em" text-anchor="end">${fmt(v)}</text>`).join("")}
      ${[0, 20, 40, 60, 80, 100].map((v) => `<text class="nc-tick" x="${x(v)}" y="${H - m.b + 16}" text-anchor="middle">${v}%</text>`).join("")}
      <text class="nc-tick" x="${(m.l + W - m.r) / 2}" y="${H - 3}" text-anchor="middle">${t("% de mesas escrutadas")}</text>
      ${extra ? `<line class="nc-may" x1="${m.l}" x2="${W - m.r}" y1="${y(extra)}" y2="${y(extra)}"/><text class="nc-tick" x="${W - m.r}" y="${y(extra) - 5}" text-anchor="end">${t("Mayoría absoluta: 176")}</text>` : ""}
      ${ant.length ? G.map(([g, , c]) => `<path d="${line(ant.map((p) => ({ mesas_pct: p.mesas_pct, v: p.bloques[g][k] })))}" fill="none" stroke="${c}" stroke-width="1.4" stroke-dasharray="4 3" opacity=".6"/>`).join("") : ""}
      ${series.filter((sr) => sr.pts.length).map((sr) => { const u = sr.pts[sr.pts.length - 1]; return `<path d="${line(sr.pts)}" fill="none" stroke="${sr.c}" stroke-width="2"/>
        ${sr.pts.map((q) => `<circle cx="${x(q.mesas_pct)}" cy="${y(q.v)}" r="${paso ? 0 : 2}" fill="${sr.c}"><title>${t(sr.n)} · ${fmt(q.v)} · ${n1(q.mesas_pct, 1)}%</title></circle>`).join("")}
        <circle cx="${x(u.mesas_pct)}" cy="${y(u.v)}" r="3.5" fill="${sr.c}" stroke="var(--surface)" stroke-width="1.5"/>
        <text class="nc-fin" x="${x(u.mesas_pct) + 7}" y="${y(u.v)}" dy=".35em">${fmt(u.v)}</text>`; }).join("")}
    </svg></figure>`;
  };
  el.innerHTML = `<div class="legend">${G.map(([, n, c]) => `<span><i class="dot" style="background:${c}"></i>${t(n)}</span>`).join("")}${ant.length ? `<span class="muted">${t("2026, línea continua; 2023, discontinua")}</span>` : ""}</div>
    <div class="nc-dosg">${panel("Voto de los bloques", "v", false, (v) => `${n1(v, 1)}%`)}${panel("Escaños de los bloques", "e", true, (v) => `${Math.round(v)}`, 176)}</div>`;
}

// Our forecast against the polls and against El País's forecast (Víctor, 29 Nov: "pon esa comparación con encuestas y Kiko en
// la portada"). Data: data/noche/comparativa.json (pipeline/noche_comparativa.py). Errors are estimate minus count.
function comparativa(el, C) {
  const sg = (x, d = 1) => (x == null ? "·" : x > 0 ? `+${n1(x, d)}` : x < 0 ? `−${n1(-x, d)}` : n1(0, d));
  const QUIEN = { nuestra: t("Nuestra previsión"), promedio: t("Nuestro promedio de encuestas"), media: t("Media de las casas") };
  const BIG = ["pp", "psoe", "vox", "sumar"];
  // the whole list, without our own poll average (Víctor, 29 Nov), plus El País's forecast as one more row
  const lista = C.encuestas.filter((r) => r.tipo !== "promedio");
  const mal2 = (dif) => (d3.sum(dif, Math.abs) + Math.abs(d3.sum(dif))) / 2;
  const vEp = C.elpais?.voto ?? [], eEp = BIG.map((k) => (C.elpais?.escanos ?? []).find((r) => r.f === k)).filter(Boolean);
  if (vEp.length === 4) lista.push({ tipo: "elpais", quien: "El País", medio: "Llaneras y Andrino", mal: mal2(vEp.map((r) => r.ep - r.recuento)),
    err: Object.fromEntries(vEp.map((r) => [r.f, r.ep - r.recuento])),
    mal_t: C.elpais?.mal_t ?? null, n_t: C.elpais?.n_t, mal_et: C.elpais?.mal_et ?? null, n_et: C.elpais?.n_et, mal_e: eEp.length === 4 ? mal2(eEp.map((r) => r.ep - r.recuento)) : null, err_e: eEp.length === 4 ? Object.fromEntries(eEp.map((r) => [r.f, r.ep - r.recuento])) : null });
  // sortable by either measure (click a heading); a row without seats goes last when sorting by seats
  const pintaLista = () => {
    const k = window.__ncOrden === "mal_e" ? "mal_e" : "mal";
    const xs = [...lista].sort((a, b) => (a[k] ?? 1e9) - (b[k] ?? 1e9) || a.mal - b.mal);
    xs.forEach((r) => { r.puesto = r[k] == null ? "" : 1 + xs.filter((y) => y[k] != null && y[k] < r[k] - 1e-9).length; });
    const fila = (r) => `<tr class="${r.tipo === "elpais" ? "nc-ep" : r.tipo !== "casa" ? "nc-nos" : ""}"><td class="num">${r.puesto ?? ""}</td><td>${QUIEN[r.tipo] ?? r.quien}${r.medio ? ` <span class="muted">· ${r.medio}</span>` : ""}</td>
      <td class="num nc-sep"><b>${n1(r.mal, 1)}</b></td>${BIG.map((f) => `<td class="num">${sg(r.err[f])}</td>`).join("")}
      <td class="num nc-sep"><b>${r.mal_e == null ? "·" : n1(r.mal_e, 1)}</b></td>${BIG.map((f) => `<td class="num">${r.err_e ? sg(r.err_e[f], Number.isInteger(r.err_e[f]) ? 0 : 1) : "·"}</td>`).join("")}</tr>`;
    const th = (key, txt, sep = true) => `<th class="num${sep ? " nc-sep" : ""} nc-orden${k === key ? " on" : ""}" data-k="${key}" role="button" tabindex="0" aria-sort="${k === key ? "ascending" : "none"}">${txt}${k === key ? " ▲" : ""}</th>`;
    const partidos = BIG.map((f) => `<th class="num">${f === "sumar" ? "FA" : nom(f)}</th>`).join("");
    el.querySelector("#nc-lista").innerHTML = `<div class="scrollx"><table class="nosort nc-tabla">
      <tr><th rowspan="2" class="num">${t("Puesto")}</th><th rowspan="2">${t("Quién")}</th><th colspan="5" class="nc-grupo nc-sep">${t("Voto, en puntos")}</th><th colspan="5" class="nc-grupo nc-sep">${t("Escaños")}</th></tr>
      <tr>${th("mal", t("Mal asignados de cada 100"))}${partidos}${th("mal_e", t("Mal asignados de 350"))}${partidos}</tr>
      ${xs.map(fila).join("")}${C.media_casas ? fila({ ...C.media_casas, puesto: "", err_e: null, mal_t: null, mal_et: null }) : ""}</table></div>`;
    el.querySelectorAll(".nc-orden").forEach((h) => h.addEventListener("click", () => { window.__ncOrden = h.dataset.k; pintaLista(); }));
  };
  const E = C.elpais, es = E.escanos;
  const sumEp = d3.sum(es, (r) => Math.abs(r.ep - r.recuento)), sumAt = d3.sum(es, (r) => Math.abs(r.at - r.recuento));
  const dentro = (x, lo, hi) => lo != null && hi != null && x >= lo && x <= hi;
  const nEp = es.filter((r) => r.ep_lo != null).length, cEp = es.filter((r) => dentro(r.recuento, r.ep_lo, r.ep_hi)).length, cAt = es.filter((r) => dentro(r.recuento, r.at_lo, r.at_hi)).length;
  const mv = (k) => (d3.sum(E.voto, (r) => Math.abs(r[k] - r.recuento)) + Math.abs(d3.sum(E.voto, (r) => r[k] - r.recuento))) / 2;   // votes on the wrong list per 100, the rest as one category
  const filaE = (r) => `<tr><td>${dot(r.f)}${nom(r.f)}</td><td class="num"><b>${r.recuento}</b></td>
    <td class="num nc-sep">${r.ep}</td><td class="num rng">${r.ep_lo != null ? `(${r.ep_lo}–${r.ep_hi})` : ""}</td><td class="num${dentro(r.recuento, r.ep_lo, r.ep_hi) || r.ep_lo == null ? "" : " nc-err-fuera"}">${sg(r.ep - r.recuento, 0)}</td>
    <td class="num nc-sep">${r.at}</td><td class="num rng">(${r.at_lo}–${r.at_hi})</td><td class="num${dentro(r.recuento, r.at_lo, r.at_hi) ? "" : " nc-err-fuera"}">${sg(r.at - r.recuento, 0)}</td></tr>`;
  el.innerHTML = `<section class="card" id="s-comparativa"><h2>${t("Cómo quedamos frente a las encuestas y a El País")}</h2>
    <p class="sub">${(C.mesas_pct ?? 0) >= 99 ? t("Con el {x}% escrutado: recuento provisional, a falta del voto exterior y del escrutinio general.", { x: n1(C.mesas_pct, 2) }) : t("Con el {x}% escrutado. Todo es provisional y se moverá hasta el final del recuento.", { x: n1(C.mesas_pct, 1) })}</p>
    <h3>${t("La última encuesta de cada casa, El País y nuestra previsión")}</h3>
    <p class="sub">${t("Pulsa en «Mal asignados» de voto o de escaños para ordenar por una u otra medida.")}</p>
    <div id="nc-lista"></div>
    <p class="note">${t("Mal asignados: de cada 100 votantes (o de los 350 escaños), cuántos puso la estimación en una candidatura que no era; es la mitad de la suma de los errores absolutos en PP, PSOE, Vox, Frente Amplio (FA) y el resto de candidaturas juntas. Se compara con esas cuatro porque son las únicas cifras que publican todas las casas: la mayoría de las encuestas no da el voto ni los escaños de los partidos pequeños (solo 10 de 24 publican las doce candidaturas), y separar más partidos castigaría a quien los da, que tiene más sitios donde fallar. La comparación candidatura a candidatura está en la tabla de El País, que sí dio las doce en escaños. Las columnas de cada partido son la estimación menos el recuento: positivo, se pasó. Cuenta la última encuesta de cada casa con campo en los diez días anteriores al apagón; una horquilla de escaños cuenta por su punto medio y un punto indica que la casa no dio escaños. La cifra de voto de El País es su promedio de encuestas.")}</p>
    <div class="nc-dos">
    <div><h3>${t("Escaños: la previsión de El País y la nuestra")}</h3>
      <div class="scrollx"><table class="nosort nc-tabla"><tr><th rowspan="2">${t("Candidatura")}</th><th rowspan="2" class="num">${t("Recuento")}</th><th colspan="3" class="nc-grupo nc-sep">El País</th><th colspan="3" class="nc-grupo nc-sep">Atlas</th></tr>
        <tr><th class="num nc-sep" colspan="2">${t("Previstos")}</th><th class="num">${t("Error")}</th><th class="num nc-sep" colspan="2">${t("Previstos")}</th><th class="num">${t("Error")}</th></tr>
        ${es.map(filaE).join("")}
        <tr class="nc-nos"><td>${t("Suma de errores")}</td><td></td><td class="nc-sep" colspan="2"></td><td class="num">${sumEp}</td><td class="nc-sep" colspan="2"></td><td class="num">${sumAt}</td></tr></table></div>
      ${(() => {
        // seats with the twelve lists broken out (Víctor, 30 Nov): only those who published all twelve, so it is like for like
        const doce = lista.filter((r) => r.n_et === 12 && r.mal_et != null).sort((x, y) => x.mal_et - y.mal_et);
        if (doce.length < 3) return "";
        return `<h3>${t("Escaños con las doce candidaturas")}</h3>
        <div class="scrollx"><table class="nosort nc-tabla"><tr><th class="num">${t("Puesto")}</th><th>${t("Quién")}</th><th class="num">${t("Mal asignados de 350")}</th></tr>
        ${doce.map((r) => `<tr class="${r.tipo === "elpais" ? "nc-ep" : r.tipo !== "casa" ? "nc-nos" : ""}"><td class="num">${1 + doce.filter((y) => y.mal_et < r.mal_et - 1e-9).length}</td><td>${QUIEN[r.tipo] ?? r.quien}${r.salf0 ? "*" : ""}${r.medio ? ` <span class="muted">· ${r.medio}</span>` : ""}</td><td class="num"><b>${n1(r.mal_et, 1)}</b></td></tr>`).join("")}</table></div>
        <p class="note">${t("Solo quienes publicaron escaños para las doce candidaturas (PP, PSOE, Vox, Frente Amplio, Podemos, SALF, ERC, Junts, EH Bildu, PNV, BNG y CC), más el resto junto. Las demás casas dieron menos candidaturas y no entran, para comparar igual a igual.")} ${doce.some((r) => r.salf0) ? t("* No publicó escaños de SALF: se le cuentan cero.") : ""}</p>`;
      })()}
      <p class="nc-resumen">${t("Votos mal asignados de cada 100: El País {a}, Atlas {b} · Escaños mal asignados: El País {ea}, Atlas {eb} · Dentro de la horquilla: El País {c} de {n}, Atlas {d} de {m} · Mayoría de PP y Vox: El País {p} de cada 100, Atlas {q}",
        { a: n1(mv("ep"), 1), b: n1(mv("at"), 1), ea: n1(sumEp / 2, 0), eb: n1(sumAt / 2, 0), c: cEp, n: nEp, d: cAt, m: es.length, p: Math.round(E.p_ppvox * 100), q: Math.round(E.p_ppvox_atlas * 100) })}</p>
      <p class="note">${t("El País: la previsión de Kiko Llaneras y Borja Andrino publicada el 26 de noviembre, con encuestas hasta el 23. Sus horquillas recogen 8 de cada 10 simulaciones y las nuestras 9 de cada 10, así que las suyas son más estrechas por definición. Su cifra de voto es su promedio de encuestas. No consta si sus 129 escaños del PP incluyen los de UPN; aquí el PP los lleva. Adelante Andalucía (El País, 4) queda fuera porque nuestra previsión no tenía línea propia para ella.")}</p></div>
    </div></section>`;
  pintaLista();
}

export async function renderNoche(app, args = [], opt = {}) {
  const demo = args[0] === "demo";
  const dir = demo ? "noche_demo" : "noche";
  const [N, PJ, EV, EV23, F, E3] = await Promise.all([
    loadFresh(`${dir}/nacional.json`).catch(() => null), loadFresh(`${dir}/provincias.json`).catch(() => null), loadFresh(`${dir}/evolucion.json`).catch(() => null), load("noche/evolucion_2023.json").catch(() => null),
    load("modelos/nuestra.json").catch(() => null), load("escanos_350.json").catch(() => null)]);
  const P = PJ?.provincias ?? {};
  const vivo = N && (demo || N.eleccion === LIVE_ELECTION);
  const contando = vivo && N.estado === "escrutinio";
  const hora = N?.actualizado ? new Date(N.actualizado).toLocaleTimeString(loc(), { hour: "2-digit", minute: "2-digit" }) : "";
  const nac = porLinea(contando ? N.partidos : []);
  // opt.modo "resultados" (the front page since 2 Dec 2026, Víctor: "la primera pestaña será resultados exclusivamente"):
  // the count alone, without the forecast columns, the comparison with the polls or our seats one by one. Those are now
  // in the tab Evaluación; "#noche" still draws the whole night as it was.
  const res = opt.modo === "resultados", V3 = res ? "" : '<td colspan="3"></td>';
  const prev = res ? {} : F?.central ?? {};

  // ---- header
  const av = (N?.avances ?? []).filter((a) => a.participacion);
  const casi = (N?.mesas_pct ?? 0) >= 99;   // nearly final: the page drops the tone of a night in progress (Víctor, 30 Nov)
  const cab = contando
    ? (casi
      ? `<p class="eyebrow">${t("Elecciones generales del 29 de noviembre de 2026")}</p>
       <h1>${t("Resultados")}</h1>
       <p class="sub">${t("Escrutado el {x}%", { x: n1(N.mesas_pct ?? N.censo_pct, 2) })}${hora ? ` (${hora})` : ""} · ${t("Participación {x}%", { x: n1(N.participacion, 2) })} · ${t("Recuento provisional del Ministerio del Interior, a falta del voto exterior y del escrutinio general.")}</p>`
      : `<p class="eyebrow">${demo ? t("Prueba con datos de ensayo") : t("Resultados provisionales")}</p>
       <h1>${t("Escrutado el {x}%", { x: n1(N.mesas_pct ?? N.censo_pct, 2) })}${hora ? ` · ${hora}` : ""}</h1>
       <p class="sub">${t("Participación {x}%", { x: n1(N.participacion, 2) })} · ${t("datos provisionales del Ministerio del Interior; esta página se actualiza sola cada minuto.")}</p>`)
    : `<p class="eyebrow">${t("Noche electoral")}</p><h1>${t("El escrutinio aún no ha empezado")}</h1>
       <p class="sub">${t("Los colegios cierran a las 20:00 y los primeros resultados se difunden a partir de las 21:00. Esta página se actualiza sola.")}
       ${av.length ? av.map((a) => t("Participación a las {h}: {x}%", { h: a.hora, x: n1(a.participacion, 2) }) + (a.participacion_ant != null ? ` (${t("en 2023, {x}%", { x: n1(a.participacion_ant, 2) })})` : "")).join(" · ") : ""}</p>`;

  // ---- national table: count next to the forecast
  const fams = [...new Set([...Object.keys(F?.partidos ?? {}), ...Object.keys(F?.central ?? {}), ...Object.keys(nac.s).filter((f) => nac.s[f]), ...Object.keys(nac.pc).filter((f) => nac.pc[f] >= 1)])]
    .filter((f) => f !== "otros" && f !== "reg")
    .sort((a, b) => (contando ? (nac.s[b] ?? 0) - (nac.s[a] ?? 0) || (nac.pc[b] ?? 0) - (nac.pc[a] ?? 0) : (prev[b] ?? 0) - (prev[a] ?? 0)));
  // seats in July 2023 by forecast line (PP with UPN's seat, Frente Amplio against Sumar's 31), for the arrow and the difference
  const ANT = { pp: 138, psoe: 121, vox: 33, sumar: 31, erc: 7, junts: 7, bildu: 6, pnv: 5, bng: 1, cc: 1 };
  // votes in July 2023 where the Ministry's file links no previous list: Frente Amplio against Sumar, CC against its 2023 list
  const ANTV = { sumar: 3044996, cc: 116363 };
  const miles = (n) => Math.round(n).toLocaleString(loc());
  const flecha = (d) => (d > 0 ? `<span class="nc-sube">▲ +${miles(d)}</span>` : d < 0 ? `<span class="nc-baja">▼ −${miles(-d)}</span>` : `<span class="muted">=</span>`);
  // the lists below the forecast's lines (Adelante Andalucía, PACMA...), folded under one row that opens on a click
  const otras = contando ? (N.partidos ?? []).filter((p) => !["otros", "reg"].includes(p.f29 ?? "otros") ? false : (p.votos ?? 0) > 0 && !(p.escanos > 0)).sort((x, y) => (y.votos ?? 0) - (x.votos ?? 0)) : [];
  // a list with seats and no line in the forecast (Adelante Andalucía) has its own row in the table, never folded (Víctor, 30 Nov)
  const conEscano = contando ? (N.partidos ?? []).filter((p) => ["otros", "reg"].includes(p.f29 ?? "otros") && p.escanos > 0) : [];
  // The space to the left of the PSOE: in 2023 it ran as Sumar (with Podemos inside); now it is Frente Amplio and its
  // coalitions, Adelante Andalucía and Podemos. Each list's own difference against 2023 would mislead, so the group row
  // carries the comparison (against Sumar plus Adelante Andalucía's 2023 list) and its lists show none.
  const ESPACIO = ["sumar", "podemos"], esAA = (p) => /ADELANTE/i.test(p.siglas ?? p.nombre ?? "");
  const aa = conEscano.filter(esAA), sueltas = conEscano.filter((p) => !esAA(p));
  const abierto = !!window.__ncOtras;
  const filaOtra = (p) => `<tr class="nc-otra"${abierto ? "" : " hidden"}><td class="nc-sangria">${p.siglas ?? p.nombre ?? ""}</td>
      <td class="num">${miles(p.votos ?? 0)}</td><td class="num nc-dif">${p.votos_ant ? flecha((p.votos ?? 0) - p.votos_ant) : `<span class="muted">${t("nueva")}</span>`}</td>
      <td class="num nc-sep">${p.escanos ?? 0}</td><td class="num nc-dif">${p.escanos_ant != null ? ((p.escanos ?? 0) - p.escanos_ant > 0 ? `<span class="nc-sube">▲ +${(p.escanos ?? 0) - p.escanos_ant}</span>` : (p.escanos ?? 0) - p.escanos_ant < 0 ? `<span class="nc-baja">▼ −${p.escanos_ant - (p.escanos ?? 0)}</span>` : `<span class="muted">=</span>`) : ""}</td>${V3}
      <td class="num nc-sep">${n1(p.pct, 2)}</td>${V3}</tr>`;
  const filaOtras = otras.length ? `<tr class="nc-otras-cab" role="button" tabindex="0" aria-expanded="${abierto}"><td><span class="nc-tri">${abierto ? "▾" : "▸"}</span> ${t("Otras candidaturas ({n})", { n: otras.length })}</td>
      <td class="num"><b>${miles(d3.sum(otras, (p) => p.votos ?? 0))}</b></td><td></td><td class="num nc-sep"><b>${d3.sum(otras, (p) => p.escanos ?? 0)}</b></td><td colspan="${res ? 1 : 4}"></td>
      <td class="num nc-sep"><b>${n1(d3.sum(otras, (p) => p.pct ?? 0), 2)}</b></td>${V3}</tr>${otras.map(filaOtra).join("")}` : "";
  const fila = (f) => {
    const q = F?.partidos?.[f], o = F?.otros_escanos?.[f];
    const e = q?.escanos ?? (o ? { p50: Math.round(o.media), p05: o.p05, p95: o.p95 } : null);
    const s = nac.s[f] ?? 0, d = s - (ANT[f] ?? 0);
    const dentro = e && contando ? s >= e.p05 && s <= e.p95 : null;
    const dif = !contando ? "·" : d > 0 ? `<span class="nc-sube">▲ +${d}</span>` : d < 0 ? `<span class="nc-baja">▼ −${-d}</span>` : `<span class="muted">=</span>`;
    // error = count minus the forecast median; signed, with a true minus
    const sg = (x, d) => (x == null || isNaN(x) ? "·" : x > 0 ? `+${n1(x, d)}` : x < 0 ? `−${n1(-x, d)}` : n1(0, d));
    const eEsc = contando && e ? s - e.p50 : null, eVoto = contando && q?.voto ? (nac.pc[f] ?? 0) - q.voto.p50 : null;
    const vt = nac.v[f] ?? 0, vAnt = nac.va[f] || ANTV[f] || 0;
    const enEspacio = contando && ESPACIO.includes(f);
    return `<tr><td${enEspacio ? ' class="nc-sangria nc-hijo"' : ""}>${dot(f)}${nom(f)}</td>
      <td class="num"><b>${contando ? miles(vt) : "·"}</b></td>
      <td class="num nc-dif">${enEspacio ? "" : contando && vAnt ? flecha(vt - vAnt) : contando ? `<span class="muted">${t("nueva")}</span>` : "·"}</td>
      <td class="num nc-sep"><b>${contando ? s : "·"}</b></td>
      <td class="num nc-dif">${enEspacio ? "" : dif}</td>
      ${res ? "" : `<td class="num">${e ? e.p50 : "·"}</td>
      <td class="num rng">${e ? `(${e.p05}–${e.p95})` : ""}</td>
      <td class="num${dentro === false ? " nc-err-fuera" : ""}">${sg(eEsc, 0)}</td>`}
      <td class="num nc-sep"><b>${contando ? n1(nac.pc[f], 2) : "·"}</b></td>
      ${res ? "" : `<td class="num">${q?.voto ? n1(q.voto.p50) : "·"}</td>
      <td class="num rng">${q?.voto ? `(${n1(q.voto.p05)}–${n1(q.voto.p95)})` : ""}</td>
      <td class="num${eVoto != null && ((nac.pc[f] ?? 0) < q.voto.p05 || (nac.pc[f] ?? 0) > q.voto.p95) ? " nc-err-fuera" : ""}">${sg(eVoto, 1)}</td>`}</tr>`;
  };
  const filaLista = (p, hijo) => `<tr><td${hijo ? ' class="nc-sangria nc-hijo"' : ""}><i class="dot" style="background:${fam(hijo ? "izq" : "otros").color}"></i>${hijo ? "Adelante Andalucía" : p.siglas ?? p.nombre}</td>
      <td class="num"><b>${miles(p.votos ?? 0)}</b></td><td class="num nc-dif">${hijo ? "" : p.votos_ant ? flecha((p.votos ?? 0) - p.votos_ant) : `<span class="muted">${t("nueva")}</span>`}</td>
      <td class="num nc-sep"><b>${p.escanos ?? 0}</b></td><td class="num nc-dif">${hijo || p.escanos_ant == null ? "" : flechaE((p.escanos ?? 0) - p.escanos_ant)}</td>${res ? "" : `<td class="num muted" colspan="3">${t("sin línea en la previsión")}</td>`}
      <td class="num nc-sep"><b>${n1(p.pct, 2)}</b></td>${V3}</tr>`;
  const flechaE = (d) => (d > 0 ? `<span class="nc-sube">▲ +${d}</span>` : d < 0 ? `<span class="nc-baja">▼ −${-d}</span>` : `<span class="muted">=</span>`);
  let cuerpo = fams.map(fila).join("") + sueltas.map((p) => filaLista(p, false)).join("");
  if (contando) {
    const hijos = ESPACIO.filter((f) => fams.includes(f));
    const gV = d3.sum(hijos, (f) => nac.v[f] ?? 0) + d3.sum(aa, (p) => p.votos ?? 0), gE = d3.sum(hijos, (f) => nac.s[f] ?? 0) + d3.sum(aa, (p) => p.escanos ?? 0);
    const gPc = d3.sum(hijos, (f) => nac.pc[f] ?? 0) + d3.sum(aa, (p) => p.pct ?? 0);
    const gVant = ANTV.sumar + d3.sum(aa, (p) => p.votos_ant ?? 0), gEant = ANT.sumar + d3.sum(aa, (p) => p.escanos_ant ?? 0);
    const grupo = `<tr class="nc-grupo-fila"><td>${t("A la izquierda del PSOE")}</td>
      <td class="num"><b>${miles(gV)}</b></td><td class="num nc-dif">${flecha(gV - gVant)}</td>
      <td class="num nc-sep"><b>${gE}</b></td><td class="num nc-dif">${flechaE(gE - gEant)}</td>${V3}
      <td class="num nc-sep"><b>${n1(gPc, 2)}</b></td>${V3}</tr>`;
    // the group sits where its seats put it; its lists follow, indented: Frente Amplio, Adelante Andalucía, Podemos
    const resto = fams.filter((f) => !ESPACIO.includes(f));
    const antes = resto.filter((f) => (nac.s[f] ?? 0) > gE), despues = resto.filter((f) => (nac.s[f] ?? 0) <= gE);
    const dentro = [...hijos.map((f) => ({ k: nac.s[f] ?? 0, h: fila(f) })), ...aa.map((p) => ({ k: p.escanos ?? 0, h: filaLista(p, true) }))].sort((x, y) => y.k - x.k).map((x) => x.h).join("");
    cuerpo = antes.map(fila).join("") + grupo + dentro + despues.map(fila).join("") + sueltas.map((p) => filaLista(p, false)).join("");
  }
  const tabla = `<div class="scrollx"><table class="nosort nc-tabla"><tr><th rowspan="2">${t("Candidatura")}</th><th colspan="2" class="nc-grupo">${t("Votos")}</th><th colspan="${res ? 2 : 5}" class="nc-grupo nc-sep">${t("Escaños")}</th><th colspan="${res ? 1 : 4}" class="nc-grupo nc-sep">${t("Voto %")}</th></tr>
    <tr><th class="num">${t("Recuento")}</th><th class="num">${t("Dif. 2023")}</th><th class="num nc-sep">${t("Recuento")}</th><th class="num">${t("Dif. 2023")}</th>${res ? "" : `<th class="num" colspan="2">${t("Previstos")}</th><th class="num">${t("Error")}</th>`}
    <th class="num nc-sep">${t("Recuento")}</th>${res ? "" : `<th class="num" colspan="2">${t("Previsto")}</th><th class="num">${t("Error")}</th>`}</tr>${cuerpo}${filaOtras}</table></div>
    ${contando && !res ? (() => {
      // one line of summary under the table (Víctor, 29 Nov): mean absolute vote error, seats given to the wrong list
      // (half the sum of absolute seat errors) and how many results fall inside the 9-in-10 range
      let nv = 0, sv = 0, cv = 0, ne = 0, se = 0, ce = 0, sa = 0, sn = 0;
      for (const f of fams) {
        const q = F?.partidos?.[f], o = F?.otros_escanos?.[f];
        const e = q?.escanos ?? (o ? { p50: Math.round(o.media), p05: o.p05, p95: o.p95 } : null);
        const s = nac.s[f] ?? 0, v = nac.pc[f] ?? 0;
        if (q?.voto) { nv++; sv += Math.abs(v - q.voto.p50); cv += v >= q.voto.p05 && v <= q.voto.p95 ? 1 : 0; }
        if (q?.voto && ["pp", "psoe", "vox", "sumar"].includes(f)) { sa += Math.abs(q.voto.p50 - v); sn += q.voto.p50 - v; }   // the four main lists; the rest is one more category
        if (e) { ne++; se += Math.abs(s - e.p50); ce += s >= e.p05 && s <= e.p95 ? 1 : 0; }
      }
      return nv && ne ? `<p class="nc-resumen">${t("Votos mal asignados: {v} de cada 100 · Escaños mal asignados: {e} de 350 · Dentro de la horquilla: {cv} de {nv} en voto y {ce} de {ne} en escaños",
        { v: n1((sa + Math.abs(sn)) / 2, 1), nv, e: n1(se / 2, 0), cv, ce, ne })}</p>` : "";
    })() : ""}
    ${res ? "" : `<p class="note">${t("Votos mal asignados: de cada 100 votantes, cuántos puso la previsión en una candidatura que no era (PP, PSOE, Vox, Frente Amplio y el resto juntas). Escaños mal asignados: lo mismo con los 350 escaños.")}</p>`}
    <p class="note">${t("Votos: los del recuento provisional, sin el voto exterior, frente a los definitivos de julio de 2023; «nueva» es una candidatura sin lista equivalente entonces. «A la izquierda del PSOE» suma Frente Amplio y sus coaliciones, Adelante Andalucía y Podemos, y se compara con Sumar (que en 2023 llevaba dentro a Podemos) más la lista de Adelante Andalucía de entonces: por separado esas candidaturas no tienen un 2023 comparable. Pulsa en «Otras candidaturas» para ver las que no lograron escaño.")}</p>
    ${res ? "" : `<p class="note">${t("«Error» es el recuento menos la mediana de nuestra previsión, congelada el 23 de noviembre; en negrita cuando el recuento cae fuera del intervalo entre paréntesis, donde caía en 9 de cada 10 simulaciones. La flecha compara los escaños con los de julio de 2023 (el PP con el escaño de UPN). Con el escrutinio a medias es solo orientativo.")}</p>`}`;

  // ---- the 350 forecast seats one by one
  let unoAUno = "";
  if (contando && E3?.escanos && !res) {
    const tot = { seguro: [0, 0, 0], probable: [0, 0, 0], juego: [0, 0, 0] }, fallos = [];
    for (const e of E3.escanos) {
      const pr = P[e.prov];
      if (!pr || pr.estado !== "escrutinio") continue;
      const s = porLinea(pr.partidos).s;
      const c = clase(e.p), ok = (s[e.f] ?? 0) >= e.k;
      tot[c][0]++; tot[c][1] += ok ? 1 : 0; tot[c][2] += e.p;
      if (!ok && c !== "juego") fallos.push({ ...e, c, n: pr.nombre ?? e.prov, pct: pr.mesas_pct ?? pr.censo_pct });
    }
    const filas = CLASES.map(([c]) => `<tr><td>${t(CLASE_TXT[c])}</td><td class="num">${tot[c][0]}</td><td class="num"><b>${tot[c][1]}</b></td><td class="num muted">${n1(tot[c][2], 0)}</td></tr>`).join("");
    fallos.sort((a, b) => b.p - a.p);
    unoAUno = `<section class="card" id="s-escanos"><h2>${t("Nuestros escaños, uno a uno")}</h2>
      <p class="sub">${t("La previsión asignó cada uno de los 350 escaños a una candidatura con una probabilidad. Aquí se cuenta cuántos se están cumpliendo, en las provincias con recuento.")}</p>
      <div class="scrollx"><table class="nosort"><tr><th>${t("Tipo de escaño")}</th><th class="num">${t("Previstos")}</th><th class="num">${t("Se cumplen")}</th><th class="num">${t("Esperados")}</th></tr>${filas}</table></div>
      <p class="note">${t("«Esperados» es cuántos deberían cumplirse si las probabilidades estuvieran bien calibradas. Los escaños bailan mientras el escrutinio avanza: un fallo de ahora puede dejar de serlo.")}</p>
      ${fallos.length ? `<h3>${t("Escaños casi seguros o probables que ahora no salen")}</h3><ul class="nc-fallos">${fallos.slice(0, 40).map((e) =>
        `<li>${e.n} · ${dot(e.f)}${nom(e.f)}, ${t("escaño n.º {k}", { k: e.k })} · ${t("le dábamos {x} de cada 100", { x: Math.round(e.p * 100) })} · <span class="muted">${t("escrutado {x}%", { x: n1(e.pct, 0) })}</span></li>`).join("")}</ul>` : ""}
    </section>`;
  }

  // ---- by province
  let porProv = "";
  if (contando) {
    const prevProv = {};
    for (const e of E3?.escanos ?? []) (prevProv[e.prov] ??= {})[e.f] = Math.max(prevProv[e.prov]?.[e.f] ?? 0, e.k);
    const rep = (s) => Object.entries(s).filter(([, n]) => n).sort((a, b) => b[1] - a[1]).map(([f, n]) => `${dot(f)}${nom(f)} ${n}`).join(" · ");
    const rows = Object.entries(P).sort((a, b) => (a[1].nombre ?? "").localeCompare(b[1].nombre ?? "", "es")).map(([c, pr]) => {
      const s = porLinea(pr.partidos).s, pv = prevProv[c] ?? {};
      const esc = pr.escanos ?? Object.values(s).reduce((a, b) => a + b, 0);
      const ok = Object.keys({ ...s, ...pv }).reduce((a, f) => a + Math.min(s[f] ?? 0, pv[f] ?? 0), 0);
      return `<tr><td>${pr.nombre ?? c}</td><td class="num">${n1(pr.mesas_pct ?? pr.censo_pct, 0)}</td><td>${pr.estado === "escrutinio" ? rep(s) : "·"}</td>${res ? `<td class="num">${esc}</td><td class="num">${n1(pr.participacion, 1)}</td><td class="num">${pr.anterior?.participacion != null && pr.participacion != null ? (pr.participacion - pr.anterior.participacion > 0 ? "+" : "−") + n1(Math.abs(pr.participacion - pr.anterior.participacion), 1) : "·"}</td>` : `<td class="muted">${rep(pv)}</td>
        <td class="num">${pr.estado === "escrutinio" ? `${ok}/${esc}` : "·"}</td>`}</tr>`;
    }).join("");
    porProv = `<section class="card" id="s-provincias"><h2>${t("Provincia a provincia")}</h2>
      <div class="scrollx"><table class="${res ? "" : "nosort "}nc-prov"><tr><th>${t("Provincia")}</th><th class="num">${t("Escrutado %")}</th><th>${t("Reparto del recuento")}</th>${res ? `<th class="num">${t("Escaños")}</th><th class="num">${t("Participación %")}</th><th class="num">${t("Dif. 2023")}</th>` : `<th>${t("Reparto previsto")}</th><th class="num">${t("Coinciden")}</th>`}</tr>${rows}</table></div></section>`;
  }

  // ---- the closest seats (results page): in each province, the last seat D'Hondt gave and the list that came nearest to
  // taking it, with the votes it lacked. From the count alone: lists over 3% of the valid vote, quotients votes / 1, 2, 3...
  let ajustados = "";
  if (contando && res) {
    const filasA = [];
    for (const pr of Object.values(P)) {
      if (pr.estado !== "escrutinio" || !pr.escanos || !pr.validos) continue;
      const ls = (pr.partidos ?? []).filter((q) => (q.votos ?? 0) >= 0.03 * pr.validos);
      const cs = ls.flatMap((q) => d3.range(1, pr.escanos + 1).map((d) => ({ q, d, c: q.votos / d }))).sort((a, b) => b.c - a.c);
      const ult = cs[pr.escanos - 1];
      if (!ult) continue;
      const gan = new Map(); cs.slice(0, pr.escanos).forEach((x) => gan.set(x.q, (gan.get(x.q) ?? 0) + 1));
      if (ls.some((q) => (gan.get(q) ?? 0) !== (q.escanos ?? 0))) continue;   // the count's own allocation differs (ties, a late correction): leave the province out
      let mejor = null;
      for (const q of ls) { if (q === ult.q) continue; const falta = Math.floor(ult.c * ((gan.get(q) ?? 0) + 1) - q.votos) + 1; if (!mejor || falta < mejor.falta) mejor = { q, falta }; }
      if (mejor) filasA.push({ n: pr.nombre, ult, mejor, pct: 100 * mejor.falta / pr.validos });
    }
    filasA.sort((a, b) => a.mejor.falta - b.mejor.falta);
    const sig = (q) => `${dot(q.f29 && !["otros", "reg"].includes(q.f29) ? q.f29 : "otros")}${(q.siglas ?? q.nombre ?? "").trim()}`;
    ajustados = filasA.length ? `<section class="card" id="s-ajustados"><h2>${t("Los escaños más ajustados")}</h2>
      <p class="sub">${t("En cada provincia, el último escaño que se repartió y la candidatura que más cerca estuvo de quitárselo. Ordenadas por los votos que le faltaron.")}</p>
      <div class="scrollx"><table class="nc-prov"><tr><th>${t("Provincia")}</th><th>${t("Último escaño")}</th><th>${t("Se quedó a las puertas")}</th><th class="num">${t("Votos que le faltaron")}</th><th class="num">${t("% del voto válido")}</th></tr>
      ${filasA.slice(0, 15).map((r) => `<tr><td>${r.n}</td><td>${sig(r.ult.q)} <span class="muted">(${t("su n.º {k}", { k: r.ult.d })})</span></td><td>${sig(r.mejor.q)}</td><td class="num"><b>${miles(r.mejor.falta)}</b></td><td class="num">${n1(r.pct, 2)}</td></tr>`).join("")}</table></div>
      <p class="note">${t("Con el recuento provisional y sin el voto exterior, que puede mover los más ajustados. Solo cuentan las candidaturas con al menos el 3% del voto válido de la provincia.")}</p></section>` : "";
  }

  app.innerHTML = `<div class="noche-pag">
    <section class="card live">${cab}</section>
    <section class="card" id="s-recuento"><div class="nc-tres"><div><h2>${res ? t("Votos y escaños") : t("El recuento frente a nuestra previsión")}</h2>${tabla}</div><div id="nc-hemis"></div></div><div id="nc-seats"></div></section>
    ${contando ? `<section class="card" id="s-mapas"><h2>${t("Quién gana en cada sitio")}</h2>
      <p class="sub">${t("El color es la candidatura con más votos. En el mapa de municipios, más intenso cuanto mayor es su porcentaje; en el de provincias, más pálido cuanto menos escrutado.")}</p>
      <div class="nc-dosg">
        <figure><figcaption>${t("Municipio a municipio")}</figcaption><svg class="nc-muni-mapa" viewBox="0 0 960 720" role="img" aria-label="${t("Mapa de municipios")}"></svg></figure>
        <figure><figcaption>${t("Provincia a provincia")}</figcaption><svg class="nc-mini-mapa" viewBox="0 0 960 720" role="img" aria-label="${t("Mapa de provincias")}"></svg></figure>
      </div></section>` : ""}
    ${res ? "" : '<div id="nc-comp"></div>'}
    ${ajustados}${unoAUno}${porProv}
    ${contando && res ? `<section class="card" id="s-renta" hidden><h2>${t("Dónde cambió el voto")}</h2>
      <p class="sub">${t("Cada punto es un municipio: a la derecha, los de más renta por persona; arriba, donde más subió respecto a julio de 2023. El tamaño es el número de votos.")}</p>
      <div class="seg" id="nc-renta-sel" role="group" aria-label="${t("Qué se compara")}"></div><div id="nc-renta"></div>
      <p class="note" id="nc-renta-nota"></p></section>` : ""}
    ${contando && EV?.puntos?.length > 1 ? `<section class="card" id="s-evolucion"><h2>${t("Cómo evolucionó la noche")}</h2>
      <p class="sub">${t("El voto y los escaños de cada bloque según avanzaba el escrutinio, un punto por cada envío del Ministerio.")}</p><div id="nc-evo"></div>
      <p class="note">${t("Derecha: PP y Vox (con UPN). Izquierda: PSOE, Frente Amplio y Podemos; en 2023, PSOE y Sumar. Sin los partidos nacionalistas, a diferencia del hemiciclo por bloques de arriba. Nuestro registro de 2026 empieza en el 9% escrutado; la serie de 2023 está leída del gráfico de El País.")}</p></section>` : ""}
    ${res ? `<p class="note">${t("Cómo le fue a las encuestas y a nuestra previsión:")} <a href="#evaluacion">${t("Evaluación")}</a>. ${t("Qué decía la previsión antes de votar:")} <a href="#modelo">${t("Nuestro modelo")}</a>.</p>` : ""}
    <p class="note">${t("Fuente: Ministerio del Interior, resultados provisionales. Los escaños definitivos los proclaman las juntas electorales tras el escrutinio general.")}</p></div>`;

  const rows = [];
  if (contando) rows.push({ label: t("Recuento"), e: barra(nac.s) });
  if (Object.keys(prev).length) rows.push({ label: t("Previsión"), e: barra(prev), muted: contando });
  if (rows.length) seatRows(app.querySelector("#nc-seats"), rows, { labelWidth: 90, eid: LIVE_ELECTION });

  const cabOtras = app.querySelector(".nc-otras-cab");
  if (cabOtras) {
    const alterna = () => {
      window.__ncOtras = !window.__ncOtras;
      app.querySelectorAll(".nc-otra").forEach((r) => { r.hidden = !window.__ncOtras; });
      cabOtras.setAttribute("aria-expanded", !!window.__ncOtras);
      cabOtras.querySelector(".nc-tri").textContent = window.__ncOtras ? "▾" : "▸";
    };
    cabOtras.addEventListener("click", alterna);
    cabOtras.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); alterna(); } });
  }
  if (contando) {
    // seats by line, with each seat-winning list outside the forecast's lines under its own name
    const sH = { ...nac.s }, extra = {};
    for (const p of N.partidos ?? []) {
      const f = p.f29 ?? "otros";
      if (!["otros", "reg"].includes(f) || !(p.escanos > 0)) continue;
      const aa = /ADELANTE/i.test(p.siglas ?? "");
      const k = `_l:${p.siglas}`;
      sH[k] = p.escanos; sH[f] -= p.escanos;
      extra[k] = aa ? { nombre: "Adelante Andalucía", color: "#2e8b57", bloque: "izquierda", ideo: IDEO.indexOf("sumar") - 0.5 }
        : { nombre: (p.siglas ?? "").trim(), color: "#9b9a93", bloque: "otros", ideo: IDEO.indexOf("otros") };
    }
    hemiciclos(app.querySelector("#nc-hemis"), sH, extra);
  }
  if (app.querySelector("#nc-renta")) load("noche/renta_voto.json").then((RV) => rentaVoto(app.querySelector("#s-renta"), RV)).catch(() => {});
  if (app.querySelector("#nc-evo")) evolucion(app.querySelector("#nc-evo"), EV.puntos.filter((p) => p.mesas_pct != null && p.nucleo), EV23?.puntos ?? []);
  if (app.querySelector(".nc-mini-mapa")) mapa(app.querySelector(".nc-mini-mapa"), P);
  if (contando) {
    const MU = (await loadFresh(`${dir}/municipios.json`).catch(() => null))?.m;
    if (MU && app.querySelector(".nc-muni-mapa")) mapaMuni(app.querySelector(".nc-muni-mapa"), MU);
    const CP = await loadFresh(`${dir}/comparativa.json`).catch(() => null);
    if (CP && app.querySelector("#nc-comp")) comparativa(app.querySelector("#nc-comp"), CP);
  }

  // every panel has an address (Víctor, 29 Nov): "#inicio/comparativa" opens the page at that panel, on a phone too.
  // A small "#" beside each heading is the link to copy; the first drawing scrolls to the panel named in the address.
  const base = opt.embed ? "inicio" : "noche";
  app.querySelectorAll("section[id^='s-']").forEach((sec) => {
    const h = sec.querySelector("h2");
    if (h && !h.querySelector(".nc-ancla")) h.insertAdjacentHTML("beforeend", ` <a class="nc-ancla" href="#${base}/${sec.id.slice(2)}" title="${t("Enlace a este panel")}" aria-label="${t("Enlace a este panel")}">#</a>`);
  });
  if (!opt.situado) {
    opt.situado = true;
    const quiere = location.hash.replace(/^#/, "").split(/[/?]/)[1];
    const sec = quiere && /^[\w-]+$/.test(quiere) ? app.querySelector(`#s-${quiere}`) : null;
    if (sec) {
      // the maps and charts above keep growing for a moment: go there now and again once they have settled,
      // unless the reader has started to scroll
      let libre = true;
      const suelta = () => { libre = false; };
      ["wheel", "touchstart", "keydown"].forEach((e) => addEventListener(e, suelta, { once: true, passive: true }));
      [0, 400, 1200, 2500].forEach((ms) => setTimeout(() => { if (libre && sec.isConnected) sec.scrollIntoView({ block: "start" }); }, ms));
    }
  }

  clearTimeout(window.__nochePagTimer);
  // embedded in the front page (inicio.js): refresh while that container is still in the document
  window.__nochePagTimer = setTimeout(() => { if (opt.embed ? app.isConnected : location.hash.replace("#", "").split(/[/?]/)[0] === "noche") renderNoche(app, args, opt); }, 60000);
}

// "Dónde cambió el voto" (Víctor, 1 Dec 2026, on a scatterplot of income against the change in Vox's vote: "anota a hacer
// cosas así"): one dot per municipality, income per person (INE) against the change in a list's share of the valid vote since
// July 2023, or in turnout; the zero line and the least-squares line weighted by votes. Data: noche/renta_voto.json
// (pipeline/analysis_renta_voto.py). The line describes municipalities, not people.
function rentaVoto(sec, RV) {
  const KS = RV.listas, el = sec.querySelector("#nc-renta"), sel = sec.querySelector("#nc-renta-sel"), nota = sec.querySelector("#nc-renta-nota");
  const tit = (k) => (k === "participacion" ? t("Participación") : nom(k));
  let k = KS.includes("vox") ? "vox" : KS[0];
  sel.innerHTML = KS.map((x) => `<button type="button" data-k="${x}">${tit(x)}</button>`).join("");
  const W = 760, H = 400, m = { t: 10, r: 16, b: 40, l: 46 };
  const xs = RV.m.map((r) => r[3]).sort((a, b) => a - b);
  const x = d3.scaleLinear().domain([xs[Math.floor(xs.length * 0.002)], xs[Math.floor(xs.length * 0.998)]]).nice().range([m.l, W - m.r]).clamp(true);
  const rr = d3.scaleSqrt().domain([0, d3.max(RV.m, (r) => r[2])]).range([1.1, 16]);
  const dibuja = () => {
    const i = 4 + KS.indexOf(k), pts = RV.m.filter((r) => r[i] != null), R = RV.rectas[k];
    const ys = pts.map((r) => r[i]).sort((a, b) => a - b), lo = ys[Math.floor(ys.length * 0.005)], hi = ys[Math.floor(ys.length * 0.995)];
    const y = d3.scaleLinear().domain([Math.min(lo, 0), Math.max(hi, 0)]).nice().range([H - m.b, m.t]).clamp(true);
    const col = k === "participacion" ? "var(--ink-2)" : fam(k).color;
    const svg = d3.select(el).html("").append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("class", "nc-renta-svg").attr("role", "img")
      .attr("aria-label", t("Cambio de {k} frente a renta por persona, por municipio", { k: tit(k) }));
    svg.append("g").selectAll("line").data(y.ticks(6)).join("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y).attr("y2", y).attr("class", (d) => (d === 0 ? "nc-r-cero" : "nc-r-grid"));
    svg.append("g").selectAll("text").data(y.ticks(6)).join("text").attr("x", m.l - 6).attr("y", (d) => y(d) + 4).attr("text-anchor", "end").attr("class", "nc-r-eje").text((d) => (d > 0 ? "+" : d < 0 ? "−" : "") + Math.abs(d));
    svg.append("g").selectAll("text").data(x.ticks(6)).join("text").attr("x", x).attr("y", H - m.b + 16).attr("text-anchor", "middle").attr("class", "nc-r-eje").text((d) => d.toLocaleString(loc()));
    svg.append("text").attr("x", W - m.r).attr("y", H - 6).attr("text-anchor", "end").attr("class", "nc-r-eje").text(t("renta neta media por persona, euros ({a})", { a: RV.anyo_renta }));
    svg.append("text").attr("x", m.l + 6).attr("y", m.t + 10).attr("class", "nc-r-eje").text(k === "participacion" ? t("cambio de la participación, puntos") : t("cambio del voto, puntos"));
    svg.append("g").selectAll("circle").data([...pts].sort((a, b) => b[2] - a[2])).join("circle").attr("cx", (r) => x(r[3])).attr("cy", (r) => y(r[i])).attr("r", (r) => rr(r[2]))
      .attr("class", "nc-r-p").attr("fill", col)
      .on("mousemove", (ev, r) => showTip(`<b>${r[1]}</b><br>${t("Renta:")} ${r[3].toLocaleString(loc())} €<br>${tit(k)}: ${r[i] > 0 ? "+" : r[i] < 0 ? "−" : ""}${n1(Math.abs(r[i]), 1)} ${t("puntos")}<br>${r[2].toLocaleString(loc())} ${t("votos válidos")}`, ev))
      .on("mouseleave", hideTip);
    const [x0, x1] = x.domain(), f = (v) => R.a + R.b * v / 1000;
    svg.append("line").attr("x1", x(x0)).attr("x2", x(x1)).attr("y1", y(f(x0))).attr("y2", y(f(x1))).attr("class", "nc-r-recta");
    const p10 = R.b * 10;
    nota.textContent = t("Recta ajustada con el peso de los votos de cada municipio: por cada 10.000 euros más de renta, {s}{v} puntos (correlación {r}). {n} municipios con al menos {m} votos válidos en las dos elecciones y dato de renta. La recta describe municipios, no personas. Renta: INE, Atlas de Distribución de Renta de los Hogares.",
      { s: p10 > 0 ? "+" : "−", v: n1(Math.abs(p10), 1), r: n1(R.r, 2), n: pts.length.toLocaleString(loc(), { useGrouping: "always" }), m: RV.min_validos });
    sel.querySelectorAll("button").forEach((b) => { b.classList.toggle("on", b.dataset.k === k); b.setAttribute("aria-pressed", b.dataset.k === k); });
  };
  sel.addEventListener("click", (ev) => { const b = ev.target.closest("button"); if (b && b.dataset.k !== k) { k = b.dataset.k; dibuja(); } });
  sec.hidden = false;
  dibuja();
}

// The map (Víctor, 29 Nov: a municipal map like the papers'): by municipality, the colour is the leading list and its strength
// the list's vote share; by province, as before. Municipal data: data/noche/municipios.json (pipeline/noche_municipios.py).
async function mapaMuni(svg, M) {
  const topo = await load("municipios.topo.json");
  const feats = topojson.feature(topo, topo.objects.municipalities).features.map(rewind);
  const provs = topojson.feature(topo, topo.objects.provinces).features.map(rewind);
  const projection = d3.geoConicConformalSpain().fitSize([960, 720], { type: "FeatureCollection", features: provs });
  const path = d3.geoPath(projection);
  const sel = d3.select(svg);
  sel.selectAll("*").remove();
  const fuerza = d3.scaleLinear([20, 55], [0.3, 1]).clamp(true);
  sel.append("g").selectAll("path").data(feats).join("path").attr("d", path)
    .attr("fill", (d) => { const m = M[d.id]; return m ? fam(m[1][0][0]).color : "var(--line, #ddd)"; })
    .attr("fill-opacity", (d) => { const m = M[d.id]; return m ? fuerza(m[1][0][1]) : 1; })
    .attr("stroke", "var(--surface, #fff)").attr("stroke-width", 0.15)
    .on("mousemove", (ev, d) => { const m = M[d.id]; showTip(`<b>${d.properties.name}</b>${m ? ` · ${t("escrutado {x}%", { x: n1(m[0], 0) })}
      ${m[1].map(([f, v]) => `<div class="row"><span>${dot(f)}${nom(f)}</span><span>${n1(v, 1)}%</span></div>`).join("")}` : ` · ${t("sin datos todavía")}`}`, ev); })
    .on("mouseleave", hideTip);
  sel.append("path").attr("d", path(topojson.mesh(topo, topo.objects.provinces, (a, b) => a !== b))).attr("fill", "none").attr("stroke", "var(--ink, #222)").attr("stroke-width", 0.45).attr("pointer-events", "none");
  sel.append("path").attr("d", projection.getCompositionBorders()).attr("fill", "none").attr("stroke", "var(--muted, #999)").attr("stroke-width", 0.6);
}

async function mapa(svg, P) {
  const topo = await load("municipios.topo.json");
  const feats = topojson.feature(topo, topo.objects.provinces).features.map(rewind);
  const projection = d3.geoConicConformalSpain().fitSize([960, 720], { type: "FeatureCollection", features: feats });
  const path = d3.geoPath(projection);
  const sel = d3.select(svg);
  sel.selectAll("*").remove();
  sel.append("g").selectAll("path").data(feats).join("path").attr("d", path).attr("stroke", "var(--bg, #fff)").attr("stroke-width", 0.8)
    .each(function (d) {
      const pr = P[d.id];
      const { v, s, pc } = porLinea(pr?.estado === "escrutinio" ? pr.partidos : []);
      const top = Object.entries(v).sort((a, b) => b[1] - a[1]);
      const lider = top[0]?.[1] ? top[0][0] : null;
      const pct = pr?.mesas_pct ?? pr?.censo_pct ?? 0;
      d3.select(this).attr("fill", lider ? fam(lider).color : "var(--line, #ddd)").attr("fill-opacity", lider ? 0.3 + 0.7 * Math.min(1, pct / 100) : 1)
        .on("mousemove", (ev) => showTip(`<b>${pr?.nombre ?? d.properties.name}</b> · ${t("escrutado {x}%", { x: n1(pct, 0) })}
          ${top.filter(([f, n]) => n && (pc[f] >= 3 || s[f])).slice(0, 7).map(([f]) => `<div class="row"><span>${dot(f)}${nom(f)}</span><span>${n1(pc[f], 1)}% · ${s[f] ?? 0}</span></div>`).join("")}`, ev))
        .on("mouseleave", hideTip);
    });
  sel.append("path").attr("d", projection.getCompositionBorders()).attr("fill", "none").attr("stroke", "var(--muted, #999)").attr("stroke-width", 0.6);
}
