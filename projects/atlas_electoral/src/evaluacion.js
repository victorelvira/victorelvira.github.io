// "Evaluación" (#evaluacion): how the polls, El País and each of our models did on 29N, seat by seat. Víctor, 1 Dec 2026:
// "quiero que sea una página de cómo actuaron todas las encuestas, incluido Kiko Llaneras; dónde fallamos, dónde lo hicimos
// mejor, por qué, qué modelos usamos". Prose: textos/evaluacion.md. Data: noche/balance.json (pipeline/balance_29n.py) and
// noche/comparativa.json (pipeline/noche_comparativa.py). English: textos/en/evaluacion.md and t(); labels that come in Spanish from the data file go through dato(). Probabilities in [0, 1] on this page.
// The province-by-province comparison with El País stays PRIVATE: it is drawn only with opt.privado (route #balance, registered
// on localhost alone), from noche/_balance.json and textos/_balance.md, files that desplegar.command leaves out ("_*").
import { load, showTip, hideTip } from "./data.js?v=0.4.0";
import { indexHtml, sectionIndex, fam } from "./charts.js?v=0.4.0";
import { textos, md, INDICE } from "./textos.js?v=0.4.0";
import { fix, t, lang, loc, ordinal } from "./i18n.js?v=0.4.0";

const d3 = window.d3; // vendored UMD build, loaded by the entry page
const BIG = ["pp", "psoe", "vox", "sumar"];
const color = (f) => (f === "aa" ? "#2e8b57" : fam(f).color);
const NOM = { junts: "Junts", bildu: "Bildu", pp: "PP", sumar: "Frente Amplio", otros: "Otros", reg: "Nueva Canarias (2023)" };
const nom = (f) => (f === "otros" ? t("Otros") : NOM[f] ?? fam(f).nombre);
const corto = (f) => (f === "sumar" ? "FA" : nom(f));
const dot = (f) => `<i class="dot" style="background:${fam(f).color}"></i>`;
const n = (x, d = 1) => (x == null || Number.isNaN(x) ? "·" : fix(x, d));
const sg = (x, d = 1) => (x == null ? "·" : x > 0 ? `+${fix(x, d)}` : fix(x, d));
// probabilities as numbers in [0, 1] (Víctor, 1 Dec 2026: "probabilidades de verdad, en tanto por 1", for a statistical reader)
const de100 = (p) => (p == null ? "·" : fix(p, 3));
const rg = (a, b) => t("{a} a {b}", { a, b });   // a range
const de = (a, b) => t("{a} de {b}", { a, b });   // a count out of a total
const esc = (k, f) => t("{k} de {f}", { k: ordinal(k), f });   // "2.º de PP" / "2nd PP seat"
const num = (s) => (lang() === "en" ? String(s).replace(/(\d),(\d)/g, "$1.$2") : s);   // decimal sign inside a label
const dato = (s) => (s && lang() === "en" ? t(s) : s);   // a label that comes in Spanish from the data file
const desc = (s) => (lang() === "en" ? t(s.replace(/\s*\([^)]*\)/g, "")) : s);   // same key as the model picker (resultados.js)
// orden: a table with ONE header row sorts by the clicked column (main.js); two header rows keep "nosort"
const tabla = (head, rows, orden = false) => `<div class="noche-pag bal"><div class="scrollx"><table class="${orden ? "bal-orden " : "nosort "}nc-tabla">${head}${rows.join("")}</table></div></div>`;
const rep = (d) => Object.entries(d).filter(([, x]) => x).sort((a, b) => b[1] - a[1]).map(([k, x]) => `${k === "aa" ? "AA" : corto(k)} ${x}`).join(", ");
const th = (xs) => `<tr>${xs.map((x) => (Array.isArray(x) ? `<th class="${x[1]}"${x[2] ?? ""}>${x[0]}</th>` : `<th class="num">${x}</th>`)).join("")}</tr>`;

export async function renderEvaluacion(app, args = [], opt = {}) {
  const priv = !!opt.privado;
  const [T, B, C, TP] = await Promise.all([textos("evaluacion"), load(priv ? "noche/_balance.json" : "noche/balance.json"), load("noche/comparativa.json"), priv ? textos("_balance") : null]);
  const M = B.modelos, yo = M.find((m) => m.publicado), E = C.elpais;
  const mal2 = (dif) => (dif.reduce((a, x) => a + Math.abs(x), 0) + Math.abs(dif.reduce((a, x) => a + x, 0))) / 2;

  // ---- polls, El País and us, by votes on the wrong list
  const casas = C.encuestas.filter((r) => r.tipo !== "promedio").map((r) => ({ ...r }));
  const eEp = BIG.map((k) => E.escanos.find((r) => r.f === k));
  casas.push({ tipo: "elpais", quien: "El País", medio: t("Llaneras y Andrino"), mal: mal2(E.voto.map((r) => r.ep - r.recuento)), err: Object.fromEntries(E.voto.map((r) => [r.f, r.ep - r.recuento])),
    mal_e: mal2(eEp.map((r) => r.ep - r.recuento)), err_e: Object.fromEntries(eEp.map((r) => [r.f, r.ep - r.recuento])), mal_et: E.mal_et, n_et: E.n_et });
  casas.sort((a, b) => a.mal - b.mal);
  casas.forEach((r) => { r.puesto = 1 + casas.filter((y) => y.mal < r.mal - 1e-9).length; });
  const solo = casas.filter((r) => r.tipo === "casa");
  const cls = (r) => (r.tipo === "elpais" ? "nc-ep" : r.tipo === "nuestra" ? "nc-nos" : "");
  const encuestas = tabla(
    th([[t("Puesto"), "num"], [t("Quién"), ""], [t("LH voto (pp)"), "num nc-sep"], ...BIG.map((f) => t("Voto {f}", { f: corto(f) })), [t("LH escaños"), "num nc-sep"], t("Escaños Vox"), t("Con las doce listas")]),
    [...casas.map((r) => `<tr class="${cls(r)}"><td class="num">${r.puesto}</td><td>${r.tipo === "nuestra" ? t("Atlas Electoral (nuestra previsión)") : r.quien}${r.medio ? ` <span class="muted">· ${r.medio}</span>` : ""}</td>
      <td class="num nc-sep"><b>${n(r.mal)}</b></td>${BIG.map((f) => `<td class="num">${sg(r.err[f])}</td>`).join("")}
      <td class="num nc-sep"><b>${n(r.mal_e)}</b></td><td class="num">${r.err_e ? sg(r.err_e.vox, Number.isInteger(r.err_e.vox) ? 0 : 1) : "·"}</td><td class="num">${r.n_et === 12 ? n(r.mal_et) : "·"}</td></tr>`),
    `<tr><td></td><td class="muted">${t("Media de las casas")}</td><td class="num nc-sep">${n(C.media_casas.mal)}</td>${BIG.map((f) => `<td class="num">${sg(C.media_casas.err[f])}</td>`).join("")}<td class="num nc-sep">${n(C.media_casas.mal_e)}</td><td></td><td></td></tr>`], true);

  // ---- El País and us, list by list
  const dentro = (x, lo, hi) => x >= lo && x <= hi;
  const elpais_nacional = tabla(
    `<tr><th rowspan="2">${t("Candidatura")}</th><th rowspan="2" class="num">${t("Recuento")}</th><th colspan="3" class="nc-grupo nc-sep">El País</th><th colspan="3" class="nc-grupo nc-sep">Atlas Electoral</th></tr>`
    + th([[t("Escaños"), "num nc-sep"], t("Intervalo 90 %"), t("Error"), [t("Escaños"), "num nc-sep"], t("Intervalo 90 %"), t("Error")]),
    E.escanos.map((r) => `<tr><td>${dot(r.f)}${nom(r.f)}</td><td class="num"><b>${r.recuento}</b></td>
      <td class="num nc-sep">${r.ep}</td><td class="num${dentro(r.recuento, r.ep_lo, r.ep_hi) ? " muted" : " nc-err-fuera"}">${rg(r.ep_lo, r.ep_hi)}</td><td class="num">${sg(r.ep - r.recuento, 0)}</td>
      <td class="num nc-sep">${r.at}</td><td class="num${dentro(r.recuento, r.at_lo, r.at_hi) ? " muted" : " nc-err-fuera"}">${rg(r.at_lo, r.at_hi)}</td><td class="num">${sg(r.at - r.recuento, 0)}</td></tr>`));
  const cl = Object.fromEntries((B.ep?.clases ?? []).map((r) => [r.clase, r])), sen = Object.fromEntries((B.ep?.sensibilidad ?? []).map((r) => [r.ambito, r]));
  const cEp = E.escanos.filter((r) => dentro(r.recuento, r.ep_lo, r.ep_hi)).length, cAt = E.escanos.filter((r) => dentro(r.recuento, r.at_lo, r.at_hi)).length;
  const fila = (a, ep, at) => `<tr><td>${a}</td><td class="num nc-sep">${ep}</td><td class="num nc-sep">${at}</td></tr>`;
  const elpais_medidas = tabla(th([[t("Medida"), ""], ["El País", "num nc-sep"], ["Atlas Electoral", "num nc-sep"]]), [
    fila(t("LH de voto, pp (cuatro listas y resto)"), n(mal2(E.voto.map((r) => r.ep - r.recuento))), n(mal2(E.voto.map((r) => r.at - r.recuento)))),
    fila(t("LH de escaños (doce listas y resto)"), n(E.mal_et), n(yo.esc_mal_listas)),
    fila(t("Listas dentro del intervalo del 90 %, de 12"), cEp, cAt),
    fila(t("P(PP + Vox ≥ 176); ocurrió"), de100(E.p_ppvox), de100(E.p_ppvox_atlas)),
    ...(priv ? [
    fila(t("Opciones con p > 0,99: ocurrieron"), `${de(cl.seguro.EP_ocurrieron, cl.seguro.EP_opciones)}`, `${de(cl.seguro.AT_ocurrieron, cl.seguro.AT_opciones)}`),
    fila(t("Opciones con 0,75 ≤ p ≤ 0,99: ocurrieron"), `${de(cl.probable.EP_ocurrieron, cl.probable.EP_opciones)}`, `${de(cl.probable.AT_ocurrieron, cl.probable.AT_opciones)}`),
    fila(t("Opciones con 0,25 ≤ p < 0,75: ocurrieron"), `${de(cl.juego.EP_ocurrieron, cl.juego.EP_opciones)}`, `${de(cl.juego.AT_ocurrieron, cl.juego.AT_opciones)}`),
    fila(t("Escaños reales con p < 0,25"), B.ep.fuera_ep, B.ep.fuera_at),
    fila(t("Provincias con el reparto exacto, de las {n} en que El País cerraba el reparto", { n: sen.todas.determinadas }), sen.todas.ep_exactas_det, sen.todas.at_exactas_det),
    fila(t("Lo mismo sin Andalucía, de {n}", { n: sen.sin_andalucia.determinadas }), sen.sin_andalucia.ep_exactas_det, sen.sin_andalucia.at_exactas_det)] : [])]);

  // ---- our models, one row each
  const filaM = (m, i) => `<tr class="${m.publicado ? "nc-nos" : ""}"><td class="num">${i + 1}</td><td class="bal-mod">${m.descripcion ? dato(m.nombre) : m.nombre}${m.publicado ? ` <span class="muted">· ${t("la publicada")}</span>` : ""}${m.descripcion ? `<br><span class="muted bal-desc">${desc(m.descripcion)}</span>` : ""}</td>
    <td class="num nc-sep"><b>${n(m.voto_mal, 2)}</b></td>${BIG.map((f) => `<td class="num">${sg(m[`voto_err_${f}`])}</td>`).join("")}
    <td class="num nc-sep"><b>${n(m.esc_mal, 0)}</b></td><td class="num">${n(m.esc_mal_listas, 0)}</td><td class="num">${de(m.esc_en_horquilla, m.esc_listas)}</td>
    <td class="num nc-sep">${de100(m.p_ppvox_176)}</td><td class="num nc-sep">${m.prov_exactas ?? "·"}</td><td class="num">${m.seguros ? `${de(m.seguros_fallados, m.seguros)}` : "·"}</td></tr>`;
  const cabM = th([[t("Puesto"), "num"], [t("Modelo"), ""], [t("LH voto (pp)"), "num nc-sep"], ...BIG.map((f) => t("Voto {f}", { f: corto(f) })), [t("LH escaños"), "num nc-sep"], t("Doce listas"), t("En horquilla"), ["P(PP+Vox ≥ 176)", "num nc-sep"], [t("Provincias exactas, de 52"), "num nc-sep"], t("p > 0,99 fallados")]);
  const orden = (a, b) => a.voto_mal - b.voto_mal || a.esc_mal - b.esc_mal;
  const cong = M.filter((m) => m.congelado_23n).sort(orden), viejos = M.filter((m) => !m.congelado_23n).sort(orden);
  const modelos = tabla(cabM, cong.map(filaM), true);
  const modelos_viejos = tabla(cabM, viejos.map(filaM), true);

  // ---- the combination against its parts
  const MM = B.metamodelo;
  const metamodelo = tabla(th([[t("Qué"), ""], [t("LH voto (pp)"), "num nc-sep"], t("LH escaños")]), [
    `<tr class="nc-nos"><td>${t("La previsión publicada (las siete piezas, mezcladas provincia a provincia)")}</td><td class="num nc-sep"><b>${n(MM.publicada, 2)}</b></td><td class="num">${n(yo.esc_mal, 0)}</td></tr>`,
    ...MM.componentes.map((c) => `<tr><td>${t("Pieza: {m}", { m: dato(c.nombre) })}</td><td class="num nc-sep">${n(c.voto_mal, 2)}</td><td class="num">${n(c.esc_mal, 0)}</td></tr>`),
    `<tr><td class="muted">${t("Media de las siete piezas por separado")}</td><td class="num nc-sep">${n(MM.media_de_las_piezas, 2)}</td><td class="num">·</td></tr>`,
    ...MM.alternativas.map((a) => `<tr><td class="muted">${t("Otra mezcla: {m}", { m: dato(a.nombre) })}</td><td class="num nc-sep">${n(a.voto_mal, 2)}</td><td class="num">·</td></tr>`)], true);

  // ---- Adelante Andalucía, had it had a line (two variants, both with information from before the freeze)
  const CF = B.contrafactual, cfm = (x) => (x ? n(x, 1) : "0");
  const contrafactual = tabla(th([[t("Provincia"), ""], [t("Recuento"), "nc-sep"], [t("Lo publicado"), "nc-sep"], "LH", [t("Con la línea, mismo tamaño"), "nc-sep"], "LH", [t("Con la línea y el nivel de mayo"), "nc-sep"], "LH", [t("AA en mayo, %"), "num nc-sep"], t("AA el 29N, %")]),
    CF.provincias.map((c) => `<tr><td>${c.n}</td><td class="nc-sep"><b>${rep(c.real)}</b></td><td class="nc-sep">${rep(c.publicado)}</td><td class="num">${cfm(c.mal_publicado)}</td>
      <td class="nc-sep">${rep(c.con_aa)}</td><td class="num">${cfm(c.mal_con_aa)}</td><td class="nc-sep">${rep(c.con_nivel)}</td><td class="num">${cfm(c.mal_con_nivel)}</td><td class="num nc-sep">${n(c.aa_mayo)}</td><td class="num">${n(c.aa_real)}</td></tr>`), true);
  const T12 = ["pp", "psoe", "vox", "sumar", "podemos", "salf", "erc", "junts", "bildu", "pnv", "bng", "cc"];
  const mal12 = (d) => mal2(T12.map((k) => (d[k] ?? 0) - (CF.nacional.real[k] ?? 0)));
  const sumP = (k) => CF.provincias.reduce((a, c) => a + c[k], 0);
  const contrafactual_total = tabla(th([[t("Medida"), ""], [t("Lo publicado"), "num nc-sep"], [t("Con la línea, mismo tamaño*"), "num nc-sep"], [t("Con la línea y el nivel de mayo*"), "num nc-sep"], ["El País", "num nc-sep"]]), [
    `<tr><td>${t("Escaños de Adelante Andalucía (sacó {n})", { n: CF.nacional.real.aa })}</td><td class="num nc-sep">0</td><td class="num nc-sep">${CF.nacional.con_aa.aa}</td><td class="num nc-sep">${CF.nacional.con_nivel.aa}</td><td class="num nc-sep">4</td></tr>`,
    `<tr><td>${t("LH de escaños (doce listas y resto)")}</td><td class="num nc-sep">${n(mal12(CF.nacional.publicado))}</td><td class="num nc-sep">${n(mal12(CF.nacional.con_aa))}</td><td class="num nc-sep">${n(mal12(CF.nacional.con_nivel))}</td><td class="num nc-sep">${n(E.mal_et)}</td></tr>`,
    `<tr><td>${t("LH de escaños, ocho provincias andaluzas")}</td><td class="num nc-sep">${n(sumP("mal_publicado"))}</td><td class="num nc-sep">${n(sumP("mal_con_aa"))}</td><td class="num nc-sep">${n(sumP("mal_con_nivel"))}</td><td class="num nc-sep">·</td></tr>`,
    `<tr><td>${t("LH de escaños, suma de las 52 provincias")}</td><td class="num nc-sep">${n(CF.prov_mal_publicado)}</td><td class="num nc-sep">${n(CF.prov_mal_con_aa)}</td><td class="num nc-sep">${n(CF.prov_mal_con_nivel)}</td><td class="num nc-sep">·</td></tr>`]);

  // ---- the houses' lean, here and in past general elections
  const S = B.sesgos, ORI = { derecha: t("Medio conservador"), izquierda: t("Medio progresista"), publico: t("Organismo público"), "sin clasificar": t("Sin clasificar") };
  const cabS = ["29N", "2023", t("2019 nov"), t("2019 abr"), "2016", "2015"], kS = ["sesgo", "s2023", "s2019n", "s2019a", "s2016", "s2015"];
  const sesgos_grupos = tabla(th([[t("Grupo"), ""], [t("Casas"), "num"], [t("LH voto 29N (pp)"), "num nc-sep"], ...cabS.map((x, i) => (i ? x : [x, "num nc-sep"]))]),
    S.grupos.map((g) => `<tr><td>${ORI[g.grupo]}</td><td class="num">${g.casas}</td><td class="num nc-sep">${n(g.mal)}</td>${kS.map((k, i) => `<td class="num${i ? "" : " nc-sep"}">${sg(g[k])}</td>`).join("")}</tr>`));
  const sesgos_casas = tabla(th([[t("Casa"), ""], [t("Grupo"), ""], [t("LH voto (pp)"), "num nc-sep"], "PP", "Vox", "PSOE", ...cabS.map((x, i) => (i ? x : [t("Derecha menos izquierda, {x}", { x }), "num nc-sep"])), t("Media anterior")]),
    [...S.casas].sort((a, b) => a.sesgo - b.sesgo).map((c) => `<tr><td>${c.casa}${c.medio ? ` <span class="muted">· ${c.medio}</span>` : ""}</td><td>${ORI[c.orientacion]}</td><td class="num nc-sep">${n(c.mal)}</td><td class="num">${sg(c.pp)}</td><td class="num">${sg(c.vox)}</td><td class="num">${sg(c.psoe)}</td>
      ${kS.map((k, i) => `<td class="num${i ? "" : " nc-sep"}">${i ? sg(c[k]) : `<b>${sg(c[k])}</b>`}</td>`).join("")}<td class="num">${sg(c.media_previa)}</td></tr>`), true);

  // ---- the 52 provinces
  const lee = (x) => String(x ?? "").split(" ").filter(Boolean).map((w) => { const m = w.match(/^([a-z]+)(\d+)$/); return m ? `${m[1] === "aa" ? "AA" : corto(m[1])} ${m[2]}` : w; }).join(", ");
  const provincias = tabla(th([[t("Provincia"), ""], [t("Escaños"), "num"], [t("Recuento"), "nc-sep"], ["Atlas Electoral", "nc-sep"], "LH", t("LH con AA*"), ...(priv ? [[t("El País, fijos"), "nc-sep"], t("Abiertos"), "LH", t("Cubre")] : []), [t("Error medio de voto, puntos"), "num nc-sep"], t("Participación, cambio")]),
    B.provincias.map((r) => `<tr><td>${r.n}</td><td class="num">${r.esc}</td><td class="nc-sep"><b>${lee(r.real)}</b></td><td class="nc-sep">${lee(r.at)}</td><td class="num${r.at_mal ? " nc-err-fuera" : ""}">${cfm(r.at_mal)}</td><td class="num">${cfm(r.at_mal_aa)}</td>
      ${priv ? `<td class="nc-sep">${lee(r.ep)}</td><td class="num">${r.ep_abiertos}</td><td class="num${r.ep_mal ? " nc-err-fuera" : ""}">${r.ep_mal == null ? "·" : cfm(r.ep_mal)}</td><td class="num">${r.ep_cubre ? t("sí") : t("no")}</td>` : ""}<td class="num nc-sep">${n(r.voto_err)}</td><td class="num">${sg(r.part_dif)}</td></tr>`), true);

  // ---- the cases
  const andalucia = tabla(
    `<tr><th rowspan="2">${t("Provincia")}</th><th colspan="4" class="nc-grupo nc-sep">${t("Recuento, en % del voto")}</th><th colspan="2" class="nc-grupo nc-sep">${t("Dábamos al Frente Amplio")}</th><th colspan="2" class="nc-grupo nc-sep">PSOE</th></tr>`
    + th([["Adelante Andalucía", "num nc-sep"], "Frente Amplio", "Podemos", t("Suma"), [t("Voto"), "num nc-sep"], t("Escaños"), [t("Dábamos"), "num nc-sep"], t("Sacó")]),
    B.andalucia.map((r) => `<tr><td>${r.n}</td><td class="num nc-sep">${n(r.aa)}${r.aa_esc ? ` <b>(${r.aa_esc})</b>` : ""}</td><td class="num">${n(r.fa)}</td><td class="num">${n(r.podemos)}</td><td class="num"><b>${n(r.aa + r.fa + r.podemos)}</b></td>
      <td class="num nc-sep">${n(r.prev)}</td><td class="num">${r.prev_esc}</td><td class="num nc-sep">${n(r.psoe_prev)}</td><td class="num">${n(r.psoe)}</td></tr>`));
  const cabCaso = th([[t("Lista"), ""], ["2023", "num nc-sep"], t("Previsión"), t("Intervalo 90 %"), t("Recuento"), [t("Escaños previstos"), "num nc-sep"], t("Escaños")]);
  const filaCaso = (r, et) => `<tr><td>${et ?? `${dot(r.f)}${nom(r.f)}`}</td><td class="num nc-sep">${n(r.v23)}</td><td class="num">${n(r.prev)}</td><td class="num${r.lo != null && !dentro(r.real, r.lo, r.hi) ? " nc-err-fuera" : " muted"}">${r.lo == null ? "·" : `${rg(n(r.lo), n(r.hi))}`}</td><td class="num"><b>${n(r.real)}</b></td><td class="num nc-sep">${r.esc_prev}</td><td class="num"><b>${r.esc}</b></td></tr>`;
  const galicia = tabla(cabCaso.replace(`>${t("Lista")}<`, `>${t("BNG en")}<`), B.galicia.map((r) => filaCaso(r, r.n)));
  const las_palmas = tabla(cabCaso, B.las_palmas.filas.map((r) => filaCaso(r, r.f === "sumar" ? `${dot("sumar")}${t("Lista conjunta (NC, Podemos, IU y Sumar)")}` : null)));
  const melilla = tabla(cabCaso, B.melilla.filas.map((r) => filaCaso(r, r.f === "otros" ? t("Otros (lista local de 2023, sin lista en 2026)") : null)));
  const seguros = tabla(th([[t("Escaño"), ""], ["p", "num nc-sep"], t("Rango por p")]),
    B.seguros.fallados.map((o) => `<tr><td>${dot(o.f)}${t("{e} en {p}", { e: esc(o.k, nom(o.f)), p: o.prov })}</td><td class="num nc-sep">${o.p >= 0.9995 ? `> ${fix(0.999, 3)}` : fix(o.p, 3)}</td><td class="num">${o.p >= 0.99995 ? t("entre los {n} primeros", { n: B.seguros.p1 }) : o.puesto}</td></tr>`));

  // ---- Barcelona and Madrid, list by list; the Frente Amplio's map; the communities
  const cabCaso2 = th([[t("Lista"), ""], ["2023", "num nc-sep"], t("Previsión"), t("Intervalo 90 %"), t("Recuento"), t("Error"), [t("Escaños previstos"), "num nc-sep"], t("Intervalo 90 %"), t("Escaños")]);
  const filaCaso2 = (r) => `<tr><td>${dot(r.f)}${nom(r.f)}</td><td class="num nc-sep">${n(r.v23)}</td><td class="num">${n(r.prev)}</td><td class="num${dentro(r.real, r.lo, r.hi) ? " muted" : " nc-err-fuera"}">${rg(n(r.lo), n(r.hi))}</td><td class="num"><b>${n(r.real)}</b></td><td class="num">${sg(r.prev - r.real)}</td>
    <td class="num nc-sep">${r.esc_prev}</td><td class="num${dentro(r.esc, r.esc_lo, r.esc_hi) ? " muted" : " nc-err-fuera"}">${rg(r.esc_lo, r.esc_hi)}</td><td class="num"><b>${r.esc}</b></td></tr>`;
  const barcelona = tabla(cabCaso2, B.barcelona.filas.map(filaCaso2), true), madrid = tabla(cabCaso2, B.madrid.filas.map(filaCaso2), true);
  const mapa_fa = tabla(th([[t("Provincia"), ""], [t("Dábamos al Frente Amplio, %"), "num nc-sep"], t("Sacó, %"), t("Error")]),
    B.mapa_fa.map((r) => `<tr><td>${r.n}</td><td class="num nc-sep">${n(r.prev)}</td><td class="num"><b>${n(r.real)}</b></td><td class="num">${sg(r.prev - r.real)}</td></tr>`), true);
  const comunidades = tabla(th([[t("Comunidad"), ""], [t("Escaños"), "num"], [t("Recuento"), "nc-sep"], ["Atlas Electoral", "nc-sep"], [t("LH (suma de provincias)"), "num nc-sep"], t("LH con AA*"), t("LH neto de la comunidad"),
    ...BIG.map((f, i) => (i ? t("Voto {f}", { f: corto(f) }) : [t("Voto {f}", { f: corto(f) }), "num nc-sep"])), ...(priv ? [[t("El País: provincias cerradas"), "num nc-sep"], t("El País: LH en esas"), t("El País: provincias que no cubre")] : [])]),
    [...B.comunidades].sort((a, b) => b.mal - a.mal || b.esc - a.esc).map((c) => `<tr><td>${c.n}</td><td class="num">${c.esc}</td><td class="nc-sep"><b>${rep(c.real)}</b></td><td class="nc-sep">${rep(c.prev)}</td>
      <td class="num nc-sep${c.mal ? " nc-err-fuera" : ""}">${cfm(c.mal)}</td><td class="num">${cfm(c.mal_aa)}</td><td class="num">${cfm(c.mal_neto)}</td>
      ${BIG.map((f, i) => `<td class="num${i ? "" : " nc-sep"}">${sg(c[`e_${f}`])}</td>`).join("")}${priv ? `<td class="num nc-sep">${de(c.ep_cerradas, c.provincias)}</td><td class="num">${c.ep_cerradas ? cfm(c.ep_mal) : "·"}</td><td class="num">${c.ep_no_cubre}</td>` : ""}</tr>`), true);

  // ---- every seat on the wrong list, with its cause; Castilla y León
  const mil = (q) => (q >= 0.9995 ? `> ${fix(0.999, 3)}` : q <= 0 ? "0" : q < 0.0005 ? `< ${fix(0.001, 3)}` : fix(q, 3));
  const causas = tabla(th([[t("Causa"), ""], [t("LH escaños"), "num nc-sep"], [t("Dónde"), "nc-sep"]]),
    B.causas.map((c) => `<tr><td>${dato(c.causa)}</td><td class="num nc-sep"><b>${n(c.escanos)}</b></td><td class="nc-sep">${c.provincias.join(", ")}</td></tr>`), true);
  const inventario = tabla(th([[t("Provincia"), ""], [t("Escaño"), "nc-sep"], t("Qué pasó"), ["p", "num nc-sep"], t("Voto previsto, %"), t("Voto real, %"), t("Error"), [t("Causa"), "nc-sep"]]),
    [...B.inventario].sort((x, y) => x.n.localeCompare(y.n, "es") || (x.tipo < y.tipo ? 1 : -1)).map((o) => `<tr><td>${o.n}</td><td class="nc-sep">${dot(o.f)}${esc(o.k, o.f === "aa" ? "Adelante Andalucía" : nom(o.f))}</td><td>${o.tipo === "sobra" ? t("Lo dimos y no salió") : t("Salió y no lo dimos")}</td>
      <td class="num nc-sep">${mil(o.p)}</td><td class="num">${n(o.prev)}</td><td class="num">${n(o.real)}</td><td class="num">${o.prev == null ? "·" : sg(o.prev - o.real)}</td><td class="nc-sep">${dato(o.causa)}</td></tr>`), true);
  const cyl = tabla(th([[t("Provincia"), ""], [t("Escaños"), "num"], [t("Vox previsto, %"), "num nc-sep"], t("Vox real, %"), t("p(escaño)"), t("Escaños de Vox"), [t("Error PP"), "num nc-sep"], t("Error PSOE"), [t("FA previsto, %"), "num nc-sep"], t("FA real, %")]),
    B.cyl.map((r) => `<tr><td>${r.n}</td><td class="num">${r.esc}</td><td class="num nc-sep">${n(r.vox_prev)}</td><td class="num"><b>${n(r.vox_real)}</b></td><td class="num">${mil(r.p_vox)}</td><td class="num"><b>${r.vox_esc}</b></td>
      <td class="num nc-sep">${sg(r.pp)}</td><td class="num">${sg(r.psoe)}</td><td class="num nc-sep">${n(r.fa_prev)}</td><td class="num">${n(r.fa_real)}</td></tr>`), true);

  // ---- Barcelona in votes; the safe seats; every seat option of every model
  const BD = B.barcelona_detalle, ent = (x) => (x == null ? "·" : Math.round(x).toLocaleString(loc()));
  const barcelona_votos = tabla(th([[t("Lista"), ""], [t("Votos en 2023"), "num nc-sep"], t("Votos el 29N"), t("Cambio"), t("% el 29N")]),
    BD.votos.map((q) => `<tr><td>${dot(q.f)}${q.siglas}</td><td class="num nc-sep">${ent(q.votos_2023)}</td><td class="num"><b>${ent(q.votos)}</b></td><td class="num">${q.votos_2023 == null ? "·" : `${q.votos >= q.votos_2023 ? "+" : "−"}${ent(Math.abs(q.votos - q.votos_2023))}`}</td><td class="num">${n(q.pct)}</td></tr>`), true);
  const barcelona_modelos = tabla(th([[t("Modelo"), ""], [t("PSOE en Barcelona, %"), "num nc-sep"], t("Intervalo 90 %"), t("Escaños esperados")]),
    BD.modelos.map((m) => `<tr class="${m.id === "nuestra" ? "nc-nos" : ""}"><td>${dato(m.nombre)}</td><td class="num nc-sep">${n(m.v)}</td><td class="num muted">${rg(n(m.lo), n(m.hi))}</td><td class="num">${n(m.s)}</td></tr>`), true);
  const seguros_tramos = tabla(th([["p", ""], [t("Escaños"), "num nc-sep"], t("Fallaron"), t("Fallos esperados"), t("Voto de la lista fuera del intervalo del 90 %")]),
    B.seguros_tramos.map((r) => `<tr><td>${num(r.tramo)}</td><td class="num nc-sep">${r.n}</td><td class="num"><b>${r.fallos}</b></td><td class="num">${n(r.esperados, 2)}</td><td class="num">${r.voto_fuera}</td></tr>`));
  const nomf = (f) => (f === "aa" ? "Adelante Andalucía" : nom(f));
  const seguros_lista = tabla(th([[t("Provincia"), ""], [t("Escaño"), "nc-sep"], ["p", "num nc-sep"], t("Salió"), [t("Voto previsto, %"), "num nc-sep"], t("Intervalo 90 %"), t("Voto real, %"), [t("Modelos con p > 0,99, de 13"), "num nc-sep"], t("min p entre modelos")]),
    B.seguros_lista.map((o) => `<tr class="${o.ok ? "" : "nc-ep"}"><td>${o.n}</td><td class="nc-sep">${dot(o.f)}${esc(o.k, nomf(o.f))}</td><td class="num nc-sep">${mil(o.p)}</td><td class="num">${o.ok ? t("sí") : `<b>${t("no")}</b>`}</td>
      <td class="num nc-sep">${n(o.prev)}</td><td class="num${o.dentro ? " muted" : " nc-err-fuera"}">${rg(n(o.lo), n(o.hi))}</td><td class="num">${n(o.real)}</td><td class="num nc-sep">${o.otros_seguro}</td><td class="num">${mil(o.p_min)}</td></tr>`), true);
  const CLS = ["seguro", "probable", "en juego", "improbable", "casi imposible"];
  const RANGO = { seguro: "p > 0,99", probable: "0,75 ≤ p ≤ 0,99", "en juego": "0,25 ≤ p < 0,75", improbable: "0,01 ≤ p < 0,25", "casi imposible": "p < 0,01" };
  const calibracion = tabla(th([[t("Modelo"), ""], ...CLS.map((c, i) => [t("{r}: ocurrieron/n (esperados)", { r: num(RANGO[c]) }), i ? "num" : "num nc-sep"]), ["Brier", "num nc-sep"], "Log-loss", [t("p > 0,99 fallados"), "nc-sep"]]),
    B.calibracion.map((c) => `<tr class="${c.id === "nuestra" ? "nc-nos" : ""}"><td>${dato(c.nombre)}</td>${c.clases.map((x, i) => `<td class="num${i ? "" : " nc-sep"}">${x.ok}/${x.n} <span class="muted">(${n(x.esperados)})</span></td>`).join("")}
      <td class="num nc-sep"><b>${n(c.brier / 1000, 4)}</b></td><td class="num">${n(c.log / 1000, 3)}</td><td class="nc-sep">${c.seguros_fallados.map((x) => x.replace(/(\d+)\.º de ([a-z]+)$/, (_, k, f) => esc(+k, nomf(f)))).join("; ")}</td></tr>`), true);
  const OP = B.opciones;
  const opciones = tabla(th([[t("Provincia"), ""], [t("Escaño"), "nc-sep"], t("Salió"), ...OP.modelos.map((i, j) => [i === "nuestra" ? t("Publicada") : i.toUpperCase(), j ? "num" : "num nc-sep"])]),
    OP.filas.map((o) => `<tr><td>${o.n}</td><td class="nc-sep">${dot(o.f)}${esc(o.k, nomf(o.f))}</td><td>${o.ok ? t("sí") : t("no")}</td>${o.p.map((q, j) => `<td class="num${j ? "" : " nc-sep"}${(q > 0.99 && !o.ok) || (q < 0.01 && o.ok) ? " nc-err-fuera" : ""}">${mil(q)}</td>`).join("")}</tr>`), true);

  // ---- the rest of what the site published: tactical vote, majorities, first party in each province
  const U = B.voto_util, UR = B.voto_util_resumen, nf = (f) => (f == null ? "·" : f === "aa" ? "Adelante Andalucía" : nom(f));
  const util_resumen = tabla(th([[t("Bloque"), ""], [t("Provincias comparables"), "num nc-sep"], t("Recomendación = mejor opción real"), [t("Con la mejor opción a ≤ 10.000 votos de un escaño"), "num nc-sep"], t("Aciertos en esas"), [t("La mejor opción real era AA"), "num nc-sep"]]),
    ["izquierda", "derecha"].map((b) => `<tr><td>${t(b === "izquierda" ? "Izquierda" : "Derecha")}</td><td class="num nc-sep">${UR[b].comparables}</td><td class="num"><b>${UR[b].aciertos}</b></td><td class="num nc-sep">${UR[b].cerca}</td><td class="num"><b>${UR[b].aciertos_cerca}</b></td><td class="num nc-sep">${UR[b].mejor_era_aa}</td></tr>`));
  const util = tabla(th([[t("Provincia"), ""], [t("Bloque"), ""], [t("Recomendábamos"), "nc-sep"], "g", t("Votos que le faltaron"), [t("Mejor opción real"), "nc-sep"], t("Votos que le faltaron"), t("Se lo quitaba a"), [t("Acierto"), "nc-sep"]]),
    U.map((u) => `<tr><td>${u.n}</td><td>${dato(u.bloque)}</td><td class="nc-sep">${u.rec ? dot(u.rec) + nf(u.rec) : "·"}</td><td class="num">${n(u.g, 4)}</td><td class="num">${u.rec_votos == null ? (u.rec_dentro ? t("dentro del bloque") : "·") : ent(u.rec_votos)}</td>
      <td class="nc-sep">${u.mejor ? dot(u.mejor) + nf(u.mejor) : t("ninguna")}</td><td class="num">${ent(u.mejor_votos)}</td><td>${u.mejor_quita ? nf(u.mejor_quita.replace(/^otros:.*/, "otros")) : "·"}</td><td class="nc-sep">${!u.rec || !u.mejor ? "·" : u.acierto ? t("sí") : `<b>${t("no")}</b>`}</td></tr>`), true);
  const mayorias = tabla(th([[t("Mayoría"), ""], [t("P(≥ 176)"), "num nc-sep"], t("Mediana"), t("Intervalo 90 %"), [t("Escaños reales"), "num nc-sep"], t("Ocurrió")]),
    B.mayorias.map((m) => `<tr><td>${dato(m.nombre)}</td><td class="num nc-sep">${mil(m.p)}</td><td class="num">${m.p50}</td><td class="num${dentro(m.real, m.p05, m.p95) ? " muted" : " nc-err-fuera"}">${rg(m.p05, m.p95)}</td><td class="num nc-sep"><b>${m.real}</b></td><td class="num">${m.ocurrio ? t("sí") : t("no")}</td></tr>`), true);
  const PR = B.primero;
  const primero = tabla(th([[t("Provincia"), ""], [t("Primero previsto"), "nc-sep"], "p", t("Ventaja prevista, pp"), [t("Primero real"), "nc-sep"], t("Ventaja real, pp"), t("Acierto")]),
    PR.map((r) => `<tr class="${r.ok ? "" : "nc-ep"}"><td>${r.n}</td><td class="nc-sep">${dot(r.prev)}${nom(r.prev)}</td><td class="num">${mil(r.p)}</td><td class="num">${n(r.ventaja_prev)}</td><td class="nc-sep">${dot(r.real)}${nom(r.real)}</td><td class="num">${n(r.ventaja_real)}</td><td class="num">${r.ok ? t("sí") : `<b>${t("no")}</b>`}</td></tr>`), true);

  // ---- the Senate
  const SN = B.senado, NS = { ercbildu: t("ERC y EH Bildu (lista conjunta)"), upn: "UPN-PP", asg: "ASG", ahi: "AHI", psoe: t("PSOE y listas conjuntas") };
  const ns = (f) => NS[f] ?? nom(f), lee2 = (x) => x.split(", ").map((w) => { const [f, k] = w.split(" "); return `${NS[f] ? ns(f).split(" (")[0] : corto(f)} ${k}`; }).join(", ");
  const senado = tabla(th([[t("Lista"), ""], [t("Mediana"), "num nc-sep"], t("Intervalo 90 %"), [t("Electos"), "num nc-sep"], t("Error")]),
    SN.filas.filter((r) => r.p50 || r.real || r.p95).map((r) => `<tr><td>${ns(r.f)}</td><td class="num nc-sep">${r.p50}</td><td class="num${r.p05 == null || dentro(r.real, r.p05, r.p95) ? " muted" : " nc-err-fuera"}">${r.p05 == null ? "·" : `${rg(r.p05, r.p95)}`}</td><td class="num nc-sep"><b>${r.real}</b></td><td class="num">${sg(r.p50 - r.real, 0)}</td></tr>`), true);
  const senado_circs = tabla(th([[t("Circunscripción"), ""], [t("Reparto real"), "nc-sep"], "p", [t("Reparto modal previsto"), "nc-sep"], "p", t("Acierto")]),
    SN.circs.map((c) => `<tr class="${c.acierto ? "" : "nc-ep"}"><td>${c.n}</td><td class="nc-sep"><b>${lee2(c.real)}</b></td><td class="num">${c.p_real == null ? `< ${fix(c.p_menor_listada, 3)}` : mil(c.p_real)}</td><td class="nc-sep">${lee2(c.modal)}</td><td class="num">${mil(c.p_modal)}</td><td class="num">${c.acierto ? t("sí") : `<b>${t("no")}</b>`}</td></tr>`), true);

  const mejor = solo[0], k = cong[0], peor = cong[cong.length - 1], resto = cong.filter((m) => m !== peor);
  const vars = {
    escrutado: n(B.mesas_pct, 2), n_casas: solo.length, mejor_casa: mejor.quien, mejor_casa_mal: n(mejor.mal), mal_casas: n(C.media_casas.mal),
    puesto: casas.find((r) => r.tipo === "nuestra").puesto, n_filas: casas.length, mal_voto: n(yo.voto_mal), puesto_ep: casas.find((r) => r.tipo === "elpais").puesto,
    mal_voto_ep: n(mal2(E.voto.map((r) => r.ep - r.recuento))), sesgo_pp: sg(C.media_casas.err.pp), sesgo_vox: sg(C.media_casas.err.vox),
    vox_real: B.real.escanos.vox, vox_nos: sg(yo.esc_err_vox, 0), vox_ep: sg(eEp[2].ep - eEp[2].recuento, 0), ppvox: B.real.ppvox, p_ppvox: de100(yo.p_ppvox_176), p_ppvox_ep: de100(E.p_ppvox),
    mal_esc: n(yo.esc_mal_listas), mal_esc_ep: n(E.mal_et), n_modelos: cong.length, mejor_modelo: dato(k.nombre), mejor_modelo_mal: n(k.voto_mal, 2), mal_voto2: n(yo.voto_mal, 2),
    puesto_modelo: 1 + cong.filter((m) => m.voto_mal < yo.voto_mal - 1e-9).length, rango_lo: n(resto[0].voto_mal), rango_hi: n(resto[resto.length - 1].voto_mal), peor_modelo: dato(peor.nombre), peor_modelo_mal: n(peor.voto_mal),
    n_viejos: viejos.length, seguros: B.seguros.n, cubiertas: yo.prov_voto_en_horquilla, horquillas: yo.prov_voto_horquillas, exactas: yo.prov_exactas,
    meta_pub: n(MM.publicada, 2), meta_media: n(MM.media_de_las_piezas, 2), aa_mayo: Math.round(CF.aa_mayo / 1000), pora_mayo: Math.round(CF.pora_mayo / 1000),
    cf_aa: CF.nacional.con_nivel.aa, cf_mal: n(mal12(CF.nacional.con_nivel)), cf_mal_pub: n(mal12(CF.nacional.publicado)), cf_mal_ep: n(E.mal_et),
    vox_prev: B.vox.prev, vox_real2: B.vox.real, n_inv: n(B.causas.reduce((x, c) => x + c.escanos, 0), 0),
    psc_2024: n(BD.psc_2024), n_opciones: OP.filas.length, part_bcn: n(B.barcelona.participacion), part_bcn_23: n(B.barcelona.participacion_2023),
    util_izq: UR.izquierda.aciertos, util_izq_n: UR.izquierda.comparables, util_der: UR.derecha.aciertos, util_der_n: UR.derecha.comparables,
    util_cerca: UR.izquierda.aciertos_cerca + UR.derecha.aciertos_cerca, util_cerca_n: UR.izquierda.cerca + UR.derecha.cerca, util_aa: UR.izquierda.mejor_era_aa,
    prim_ok: PR.filter((r) => r.ok).length, prim_esp: n(d3.sum(PR, (r) => r.p), 1), p_pp_mv: de100(B.p_pp_mas_votado),
    sn_esc: n(SN.escrutado, 2), sn_pp: SN.pp_total, sn_des: SN.designados_pp, sn_umbral: SN.umbral, sn_p: de100(SN.prob.mayoria_267.pp), sn_ok: SN.aciertos, sn_n: SN.circs.length, sn_esp: n(SN.esperados, 1), sn_tot: SN.circs_total,
    part_melilla: n(B.melilla.participacion), part_melilla_23: n(B.melilla.participacion_2023) };
  // ---- SW Demoscopia's microdata: the pre-specified test, the house's ladder and the recall composition
  const SW = B.sw ?? { estimaciones: [], escalera: [], recuerdo: [] }, swK = ["pp", "psoe", "vox", "sumar"];
  const swPaso = { "A sin ponderar": t("A. Sin ponderar"), "B prob. de votar": t("B. Probabilidad declarada de votar"), "C + recuerdo completo": t("C. B y recuerdo completo de 2023"), "D + comunidad": t("D. C y comunidad"), RESULTADO: t("Resultado") };
  const sw_test = tabla(th([[t("Paso"), ""], ...swK.map((k) => t("Voto {f}", { f: corto(k) })), [t("LH (pp)"), "num nc-sep"], t("n efectivo"), t("Peso máximo")]),
    SW.estimaciones.map((r) => `<tr><td>${swPaso[r.paso] ?? r.paso}</td>${swK.map((k) => `<td class="num">${n(r[k])}</td>`).join("")}<td class="num nc-sep">${n(r.LH, 2)}</td><td class="num">${r.n_efectivo == null ? "·" : Math.round(r.n_efectivo).toLocaleString(loc(), { useGrouping: "always" })}</td><td class="num">${n(r.peso_max)}</td></tr>`));
  const swReal = SW.estimaciones.find((r) => r.paso === "RESULTADO") ?? {};
  const sw_escalera = tabla(th([[t("Intensidad a"), "num"], ...swK.map((k) => t("Voto {f}", { f: corto(k) })), [t("LH (pp)"), "num nc-sep"]]),
    [...SW.escalera.map((r) => `<tr><td class="num">${n(r.intensidad, 2)}</td>${swK.map((k) => `<td class="num">${n(r[k])}</td>`).join("")}<td class="num nc-sep">${n(r.LH, 2)}</td></tr>`),
      `<tr><td class="num">${t("Resultado")}</td>${swK.map((k) => `<td class="num">${n(swReal[k])}</td>`).join("")}<td class="num nc-sep">·</td></tr>`], true);
  const swRec = { psoe: "PSOE", pp: "PP", vox: "Vox", sumar: "Sumar", abstencion: t("No votó") };
  const sw_recuerdo = tabla(th([[t("Recuerdo de 2023"), ""], t("Muestra (% del censo)"), t("Real (% del censo)"), t("Razón")]),
    SW.recuerdo.map((r) => `<tr><td>${swRec[r.recuerdo] ?? r.recuerdo}</td><td class="num">${n(r.muestra)}</td><td class="num">${n(r.real)}</td><td class="num">${n(r.muestra / r.real, 2)}</td></tr>`), true);
  const { html, sec } = md(T.principal, { vars, flags: { privado: priv }, page: "evaluacion", slots: { priv_elpais: priv && TP?.elpais ? md(TP.elpais, { page: "_balance" }).html : null, priv_provincias: priv && TP?.provincias ? md(TP.provincias, { page: "_balance" }).html : null, sw_test, sw_escalera, sw_recuerdo, encuestas, elpais_nacional, elpais_medidas, modelos, modelos_viejos, metamodelo, contrafactual, contrafactual_total, senado, senado_circs, util_resumen, util, mayorias, primero,
    g_calibracion: `<div id="bal-cal" class="bal-fig"></div>`, g_botes: `<div id="bal-botes" class="bal-botes"></div>`, g_voto: `<div id="bal-voto" class="bal-fig bal-voto"></div>`, g_primero: `<div id="bal-primero" class="bal-fig"></div>`, barcelona_votos, barcelona_modelos, seguros_tramos, seguros_lista, calibracion, opciones, causas, inventario, cyl, barcelona, madrid, mapa_fa, comunidades, sesgos_grupos, sesgos_casas, provincias, andalucia, galicia, las_palmas, melilla, seguros } });
  const IX = indexHtml(sec);
  app.innerHTML = `<div class="layout">${IX.aside}<div class="content">${html.replace(INDICE, IX.row)}</div></div>`;
  sectionIndex(app);
  figuras(app, B);
}

// ---- figures ---------------------------------------------------------------------------------------------------------
const CORTES = [0, 0.01, 0.1, 0.25, 0.4, 0.6, 0.75, 0.9, 0.99, 1.0001];
function tramos(xs) {   // xs: [p, y]; one point per probability bin: mean p, observed frequency, n
  return d3.pairs(CORTES).map(([a, b]) => { const g = xs.filter(([q]) => q >= a && q < b); return g.length ? { p: d3.mean(g, (d) => d[0]), y: d3.mean(g, (d) => d[1]), n: g.length, a, b } : null; }).filter(Boolean);
}
function ejes(svg, x, y, w, h, m, tx, ty, fx = (v) => fix(v, 1), fy = fx) {
  const g = svg.append("g").attr("class", "bal-ejes");
  x.ticks(5).forEach((v) => { g.append("line").attr("x1", x(v)).attr("x2", x(v)).attr("y1", m.t).attr("y2", h - m.b).attr("class", "bal-grid"); g.append("text").attr("x", x(v)).attr("y", h - m.b + 14).attr("text-anchor", "middle").text(fx(v)); });
  y.ticks(5).forEach((v) => { g.append("line").attr("x1", m.l).attr("x2", w - m.r).attr("y1", y(v)).attr("y2", y(v)).attr("class", "bal-grid"); g.append("text").attr("x", m.l - 6).attr("y", y(v) + 4).attr("text-anchor", "end").text(fy(v)); });
  g.append("text").attr("x", (m.l + w - m.r) / 2).attr("y", h - 4).attr("text-anchor", "middle").attr("class", "bal-eje").text(tx);
  g.append("text").attr("transform", `translate(12,${(m.t + h - m.b) / 2}) rotate(-90)`).attr("text-anchor", "middle").attr("class", "bal-eje").text(ty);
}
function figuras(app, B) {
  const OP = B.opciones, j0 = OP.modelos.indexOf("nuestra");
  // 1. reliability diagram: every seat option, by the probability the published forecast gave it; the other models in grey
  const cal = app.querySelector("#bal-cal");
  if (cal) {
    const w = 460, h = 400, m = { t: 12, r: 14, b: 40, l: 48 };
    const x = d3.scaleLinear([0, 1], [m.l, w - m.r]), y = d3.scaleLinear([0, 1], [h - m.b, m.t]);
    const svg = d3.select(cal).append("svg").attr("viewBox", `0 0 ${w} ${h}`).attr("class", "bal-svg").style("max-width", `${w}px`);
    ejes(svg, x, y, w, h, m, t("p asignada"), t("frecuencia observada"));
    svg.append("line").attr("x1", x(0)).attr("y1", y(0)).attr("x2", x(1)).attr("y2", y(1)).attr("class", "bal-diag");
    const linea = d3.line().x((d) => x(d.p)).y((d) => y(d.y));
    OP.modelos.forEach((id, j) => { if (j !== j0) svg.append("path").attr("d", linea(tramos(OP.filas.map((o) => [o.p[j], +o.ok])))).attr("class", "bal-otros"); });
    const T0 = tramos(OP.filas.map((o) => [o.p[j0], +o.ok]));
    // 90 % binomial band around each bin's mean p: where the observed frequency should fall if the model were calibrated
    T0.forEach((d) => { const s = 1.645 * Math.sqrt(d.p * (1 - d.p) / d.n); svg.append("line").attr("x1", x(d.p)).attr("x2", x(d.p)).attr("y1", y(Math.min(1, d.p + s))).attr("y2", y(Math.max(0, d.p - s))).attr("class", "bal-banda"); });
    svg.append("path").attr("d", linea(T0)).attr("class", "bal-linea");
    svg.selectAll("circle.bal-pt").data(T0).join("circle").attr("class", "bal-pt").attr("cx", (d) => x(d.p)).attr("cy", (d) => y(d.y)).attr("r", (d) => 3 + Math.sqrt(d.n) / 2.2)
      .on("mousemove", (ev, d) => showTip(`<b>${fix(d.a, 2)} ≤ p &lt; ${fix(Math.min(d.b, 1), 2)}</b><br>n = ${d.n}<br>${t("p media")} = ${fix(d.p, 3)}<br>${t("frecuencia")} = ${fix(d.y, 3)}`, ev)).on("mouseleave", hideTip);
    d3.select(cal).append("p").attr("class", "bal-ley").html(`<i class="bal-k bal-k-pt"></i>${t("previsión publicada (área ∝ √n)")} <i class="bal-k bal-k-ba"></i>${t("banda binomial del 90 %")} <i class="bal-k bal-k-ot"></i>${t("los otros doce modelos")}`);
  }
  // 2. one jar per seat option: the water level is the probability we gave it, the dot above says it happened
  const botes = app.querySelector("#bal-botes");
  if (botes) {
    const por = d3.group(OP.filas.filter((o) => o.p[j0] >= 0.05 || o.ok), (o) => o.n);
    const ord = ["pp", "psoe", "vox", "sumar", "aa", "podemos", "erc", "junts", "bildu", "pnv", "bng", "cc", "salf"];
    botes.innerHTML = [...por].map(([prov, os]) => {
      const g = d3.groups(os, (o) => o.f).sort((a, b) => ord.indexOf(a[0]) - ord.indexOf(b[0]));
      const fallo = os.filter((o) => (o.p[j0] >= 0.5) !== o.ok).length;
      return `<div class="bal-prov${fallo ? " bal-prov-f" : ""}"><div class="bal-prov-n">${prov}${fallo ? ` <span class="muted">· ${fallo / 2 === Math.floor(fallo / 2) ? fallo / 2 : fix(fallo / 2, 1)}</span>` : ""}</div><div class="bal-fila">${g.map(([f, xs]) => `<span class="bal-grupo">${xs.map((o) => {
        const q = o.p[j0], mal = (q >= 0.5) !== o.ok;
        return `<span class="bal-bote${o.ok ? " ok" : ""}${mal ? " mal" : ""}" style="--c:${color(f)};--p:${Math.round(q * 100)}%" data-t="${prov}: ${esc(o.k, f === "aa" ? "Adelante Andalucía" : nom(f))}|p = ${q >= 0.9995 ? `> ${fix(0.999, 3)}` : fix(q, 3)}|${o.ok ? t("ocurrió") : t("no ocurrió")}"><i></i></span>`; }).join("")}</span>`).join("")}</div></div>`;
    }).join("");
    botes.addEventListener("mousemove", (ev) => { const b = ev.target.closest(".bal-bote"); if (!b) return hideTip(); const [a, q, r] = b.dataset.t.split("|"); showTip(`<b>${a}</b><br>${q}<br>${r}`, ev); });
    botes.addEventListener("mouseleave", hideTip);
  }
  // 3. forecast against count, vote by province: one panel per national list, the 90 % interval as a horizontal bar
  const voto = app.querySelector("#bal-voto");
  if (voto) {
    BIG.forEach((f) => {
      const D = B.voto_prov.filter((r) => r.f === f && r.prev != null), w = 300, h = 290, m = { t: 22, r: 10, b: 38, l: 40 };
      const lim = [0, Math.ceil(d3.max(D, (r) => Math.max(r.hi, r.real)) / 5) * 5];
      const x = d3.scaleLinear(lim, [m.l, w - m.r]), y = d3.scaleLinear(lim, [h - m.b, m.t]);
      const svg = d3.select(voto).append("svg").attr("viewBox", `0 0 ${w} ${h}`).attr("class", "bal-svg").style("max-width", `${w}px`);
      ejes(svg, x, y, w, h, m, t("previsto, %"), t("real, %"), (v) => fix(v, 0));
      svg.append("line").attr("x1", x(lim[0])).attr("y1", y(lim[0])).attr("x2", x(lim[1])).attr("y2", y(lim[1])).attr("class", "bal-diag");
      svg.append("text").attr("x", m.l).attr("y", 13).attr("class", "bal-tit").text(t("{f} · {a} de {b} dentro del intervalo", { f: nom(f), a: D.filter((r) => r.real >= r.lo && r.real <= r.hi).length, b: D.length }));
      const g = svg.selectAll("g.pt").data(D).join("g").attr("class", "pt").on("mousemove", (ev, r) => showTip(`<b>${r.n}</b><br>${t("previsto")} ${fix(r.prev, 1)} [${fix(r.lo, 1)}, ${fix(r.hi, 1)}]<br>${t("real")} ${fix(r.real, 1)}`, ev)).on("mouseleave", hideTip);
      g.append("line").attr("x1", (r) => x(r.lo)).attr("x2", (r) => x(r.hi)).attr("y1", (r) => y(r.real)).attr("y2", (r) => y(r.real)).attr("stroke", color(f)).attr("stroke-opacity", (r) => (r.real >= r.lo && r.real <= r.hi ? 0.25 : 0.9)).attr("stroke-width", 1.2);
      g.append("circle").attr("cx", (r) => x(r.prev)).attr("cy", (r) => y(r.real)).attr("r", 3).attr("fill", (r) => (r.real >= r.lo && r.real <= r.hi ? color(f) : "var(--surface, #fff)")).attr("stroke", color(f)).attr("stroke-width", 1.5);
      D.filter((r) => r.real < r.lo - 2 || r.real > r.hi + 2).forEach((r) => svg.append("text").attr("x", x(r.prev) + 6).attr("y", y(r.real) + 4).attr("class", "bal-rot").text(r.n));
    });
  }
  // 4. who comes first in each province: probability given to the forecast winner, hit or miss
  const pri = app.querySelector("#bal-primero");
  if (pri) {
    const D = [...B.primero].sort((a, b) => a.p - b.p), w = 760, h = 150, m = { t: 14, r: 14, b: 38, l: 14 };
    const x = d3.scaleLinear([0.5, 1], [m.l, w - m.r]);
    const svg = d3.select(pri).append("svg").attr("viewBox", `0 0 ${w} ${h}`).attr("class", "bal-svg").style("max-width", `${w}px`);
    x.ticks(5).forEach((v) => { svg.append("line").attr("x1", x(v)).attr("x2", x(v)).attr("y1", m.t).attr("y2", h - m.b).attr("class", "bal-grid"); svg.append("text").attr("x", x(v)).attr("y", h - m.b + 14).attr("text-anchor", "middle").attr("class", "bal-tick").text(fix(v, 1)); });
    svg.append("text").attr("x", w / 2).attr("y", h - 4).attr("text-anchor", "middle").attr("class", "bal-eje").text(t("p del primero previsto"));
    const sim = d3.forceSimulation(D.map((d) => ({ ...d, x: x(Math.max(0.5, d.p)), y: (m.t + h - m.b) / 2 }))).force("x", d3.forceX((d) => x(Math.max(0.5, d.p))).strength(1)).force("y", d3.forceY((m.t + h - m.b) / 2).strength(0.08)).force("c", d3.forceCollide(5.6)).stop();
    for (let i = 0; i < 160; i++) sim.tick();
    svg.selectAll("circle").data(sim.nodes()).join("circle").attr("cx", (d) => d.x).attr("cy", (d) => Math.max(m.t + 5, Math.min(h - m.b - 5, d.y))).attr("r", 4.6).attr("fill", (d) => (d.ok ? color(d.prev) : "var(--surface, #fff)")).attr("stroke", (d) => color(d.prev)).attr("stroke-width", 1.6)
      .on("mousemove", (ev, d) => showTip(`<b>${d.n}</b><br>${t("previsto")} ${nom(d.prev)}, p = ${fix(d.p, 3)}<br>${t("real")} ${nom(d.real)}`, ev)).on("mouseleave", hideTip);
    sim.nodes().filter((d) => !d.ok).forEach((d) => svg.append("text").attr("x", d.x).attr("y", Math.max(m.t + 5, Math.min(h - m.b - 5, d.y)) - 8).attr("text-anchor", "middle").attr("class", "bal-rot").text(d.n));
  }
}
