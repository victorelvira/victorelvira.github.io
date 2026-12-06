import { init, loadFresh } from "./data.js?v=0.4.1";
import { renderMapa } from "./mapa.js?v=0.4.1";
import { renderPueblo } from "./pueblo.js?v=0.4.1";
import { renderSecciones } from "./secciones.js?v=0.4.1";
import { renderMiniatura } from "./miniatura.js?v=0.4.1";
import { renderSimulador } from "./simulador.js?v=0.4.1";
import { renderEncuestas } from "./encuestas.js?v=0.4.1";
import { renderHistorico } from "./historico.js?v=0.4.1";
import { renderModelo } from "./modelo.js?v=0.4.1";
import { renderInicio } from "./inicio.js?v=0.4.1";
import { renderNoche } from "./noche.js?v=0.4.1";
import { renderHistoria } from "./historia.js?v=0.4.1";
import { renderComunidad } from "./comunidad.js?v=0.4.1";
import { renderExplora } from "./explora.js?v=0.4.1";
import { renderDhondt } from "./dhondt.js?v=0.4.1";
import { renderProvincia } from "./provincia.js?v=0.4.1";
import { renderSenado } from "./senado.js?v=0.4.1";
import { renderVoto } from "./voto.js?v=0.4.1";
import { renderEvaluacion } from "./evaluacion.js?v=0.4.1";
import { hideTip, showTip, DATA_V, BUILD_AT } from "./data.js?v=0.4.1";
import { LANG, setView, chrome, t } from "./i18n.js?v=0.4.1";
import { textos, md, VEDA } from "./textos.js?v=0.4.1";

// d3's number and date formats follow the language of each view (i18n.js, setView, called by the router)

const routes = {
  // Three main tabs since 2 Dec 2026 (Víctor: "la primera pestaña será resultados exclusivamente, la segunda es evaluación de
  // encuestas/modelos, y la tercera es nuestro modelo"). Resultados (#inicio) is the count alone (inicio.js draws noche.js in
  // its "resultados" mode); Evaluación is evaluacion.js; Nuestro modelo is the forecast frozen on 23 November, which lived on
  // the front page until election night, followed by the model page. The other 29N pages hang from these two (GRUPOS, below).
  inicio: renderInicio,
  evaluacion: renderEvaluacion,
  encuestas: renderEncuestas,
  modelo: async (app, args) => {
    const d = await loadFresh("noche/nacional.json").catch(() => null);
    if (!(d?.eleccion === "generales_2026-11" && d.estado === "escrutinio")) return renderModelo(app, args);
    app.innerHTML = `<p class="aviso-archivo" role="note">${t("Esta es la previsión tal como quedó congelada el 23 de noviembre de 2026, antes de votar. No se ha vuelto a calcular: se conserva para poder compararla con el resultado.")} <a href="#evaluacion">${t("Cómo le fue")}</a>.</p><div id="prevision-23n"></div><div id="modelo-pag"></div>`;
    await renderInicio(app.querySelector("#prevision-23n"), ["prevision"]);
    await renderModelo(app.querySelector("#modelo-pag"), args);
  },
  historico: renderHistorico,
  generales: renderHistoria,
  historia: renderHistoria, // old links
  simulador: renderSimulador,
  dhondt: renderDhondt,
  provincia: renderProvincia,
  senado: renderSenado,
  voto: renderVoto,
  mapa: renderMapa,
  explora: renderExplora,
  comunidad: renderComunidad,
  pueblo: renderPueblo,
  secciones: renderSecciones,   // results by census section, 2023 (5 Dec 2026)
  miniatura: renderMiniatura,
  noche: renderNoche,   // election night: the provisional count next to the forecast
};
// views without a tab of their own (reached from the maps and the footer) light up Generales
const TAB = { historia: "generales", mapa: "generales", secciones: "generales", explora: "generales", pueblo: "generales", comunidad: "generales", miniatura: "generales",
  encuestas: "evaluacion", noche: "evaluacion", balance: "evaluacion", provincia: "modelo", senado: "modelo", voto: "modelo" };
// the pages under each main tab: a second row of links at the top of every page of the group
const GRUPOS = {
  evaluacion: [["evaluacion", "Evaluación"], ["encuestas", "Encuestas 29N"], ["noche", "La noche frente a la previsión"]],
  modelo: [["modelo", "Previsión del 23N"], ["provincia", "Provincias"], ["senado", "Senado"], ["voto", "Tu voto"]],
  generales: [["generales", "Generales, 1977-2023"], ["secciones", "Sección a sección, 2023"]],   // 6 Dec 2026
};
// pages written before the vote and kept as they were: one line above each says so and links to how that part did
// (the section of Evaluación with the same subject). Nuestro modelo has its own line (routes.modelo).
const ARCHIVO = { encuestas: "encuestas", provincia: "provincias", senado: "senado", voto: "util" };

// old links into the Encuestas page whose content now has a tab of its own: past cycles ("#encuestas/2019-11-10")
// and the past-polls sections go to Encuestas históricas, the forecast to Modelo
const PAST = ["pasado", "ciclos", "eleccion", "salto", "aciertos"];
function moved(name, args) {
  if (name !== "encuestas" || !args[0]) return name;
  if (/^\d{4}-\d{2}-\d{2}$/.test(args[0]) || PAST.includes(args[0])) return "historico";
  if (args[0] === "prediccion") return "modelo";
  return name;
}

// "#balance", local only: the Evaluación page with the province-by-province comparison with El País, which Víctor keeps
// private. Its data and text are in files that start with "_", which desplegar.command leaves out.
if (["localhost", "127.0.0.1"].includes(location.hostname)) routes.balance = (app, args) => renderEvaluacion(app, args, { privado: true });

const CAM = document.querySelector("nav.camara");
const ELECCION_PASADA = Date.now() > Date.parse("2026-11-29T20:00:00+01:00");
async function route() {
  hideTip();
  scrollTo(0, 0);
  let [name, ...args] = location.hash.replace(/^#/, "").split("/");
  if (moved(name, args) !== name) { name = moved(name, args); history.replaceState(null, "", `#${[name, ...args].join("/")}`); }
  const view = routes[name] ? name : "inicio";
  setView(view);   // English only on the views that exist in English (i18n.js, EN_VIEWS)
  document.querySelectorAll("nav.sections a").forEach((a) => a.classList.toggle("on", a.getAttribute("href") === `#${TAB[view] ?? view}`));
  // the chamber toggle in the header: Senado on its own page, Congreso everywhere else
  CAM.querySelectorAll("a").forEach((a) => {
    const on = a.dataset.c === (view === "senado" ? "senado" : "congreso");
    a.classList.toggle("on", on);
    if (on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
  });
  const app = document.getElementById("app");
  const cam = CAM;   // kept in a variable: a view that redraws itself in place (another model chosen) drops it from the document
  const top = document.querySelector("header.top"), row = top.querySelector(":scope > .nav-wrap, :scope > nav.sections");
  top.insertBefore(cam, row);   // back home before the view is wiped
  cam.hidden = true;
  app.innerHTML = `<p class="loading">${t("Cargando…")}</p>`;
  try {
    await routes[view](app, args.map(decodeURIComponent));
    // the Congreso | Senado toggle sits beside the forecast's heading (Víctor, 2026-11-15), only on those two pages
    const hc = view === "modelo" ? app.querySelector("#s-diputados > h2") : view === "senado" ? app.querySelector("h2.sn-h") : null;
    if (hc) { hc.classList.add("h-camara"); hc.append(cam); cam.hidden = false; }
    if (ARCHIVO[view] && ELECCION_PASADA) app.insertAdjacentHTML("afterbegin", `<p class="aviso-archivo" role="note">${t("Esta página se escribió antes de las elecciones del 29 de noviembre y se conserva tal como estaba, con las cifras de la previsión congelada el día 23.")} <a href="#evaluacion/${ARCHIVO[view]}">${t("Cómo le fue")}</a>.</p>`);
    const grupo = GRUPOS[TAB[view] ?? view];
    if (grupo) app.insertAdjacentHTML("afterbegin", `<nav class="subnav" aria-label="${t("Páginas de esta sección")}">${grupo.map(([v, n]) => `<a href="#${v}"${v === view || (view === "balance" && v === "evaluacion") ? ' class="on" aria-current="page"' : ""}>${t(n)}</a>`).join("")}</nav>`);
    // an English reader on a page that exists only in Spanish: one line above it says so
    if (LANG === "en" && document.documentElement.lang === "es") app.insertAdjacentHTML("afterbegin", '<p class="note lang-note" lang="en">This page is available in Spanish only.</p>');
    // the blackout notice (textos/portada.md, aviso_veda) on the pages with the forecast or the polls
    if (VEDA && ["inicio", "modelo", "senado", "encuestas", "provincia", "voto"].includes(view)) {
      const T = await textos("portada");
      if (T.aviso_veda) app.insertAdjacentHTML("afterbegin", `<div class="aviso-veda" role="note">${md(T.aviso_veda, { page: "portada" }).html}</div>`);
    }
    if (args[0] === "metodo") { const m = app.querySelector("#metodo"); if (m) { m.open = true; m.scrollIntoView({ block: "start" }); } }
    // "#inicio/fiarse": a link to a section of a page (the section ids are "s-<name>", textos/*.md headings {#name})
    else if (args[0] && /^[\w-]+$/.test(args[0])) app.querySelector(`#s-${args[0]}`)?.scrollIntoView({ block: "start" });
  } catch (e) {
    console.error(e);
    app.innerHTML = `<p>${t("Error cargando la vista:")} ${e.message}</p>`;
  }
}

// Every table sorts by the column whose header is clicked (tables with class "nosort" excepted);
// numbers (with the page's decimals, %, signs) sort numerically, the rest alphabetically; a second click reverses.
document.getElementById("app").addEventListener("click", (ev) => {
  const th = ev.target.closest("th");
  const table = th?.closest("table");
  if (!table || table.classList.contains("nosort") || th.closest("tr") !== table.querySelector("tr")) return;
  const rows = [...table.querySelectorAll("tr")].slice(1).filter((r) => r.querySelector("td"));
  if (rows.length < 3) return;
  const col = [...th.parentNode.children].indexOf(th);
  const val = (r) => { const c = r.children[col]; if (!c) return ""; const t = c.textContent.trim().replace(/\s*\(.*\)$/, "");
    const d = t.replace(/[^\d,.\-−+]/g, "").replace("−", "-");   // English pages write 1,234.5; Spanish ones 1.234,5
    const n = parseFloat(document.documentElement.lang === "en" ? d.replace(/,/g, "") : d.replace(/\./g, "").replace(",", ".")); return isNaN(n) ? t.toLowerCase() : n; };
  const dir = th.dataset.dir === "asc" ? "desc" : "asc";
  table.querySelectorAll("th").forEach((h) => { delete h.dataset.dir; h.classList.remove("sorted"); });
  th.dataset.dir = dir; th.classList.add("sorted");
  rows.sort((a, b) => { const x = val(a), y = val(b); const r = typeof x === "number" && typeof y === "number" ? x - y : typeof x === "number" ? -1 : typeof y === "number" ? 1 : String(x).localeCompare(String(y), "es");
    return dir === "asc" ? r : -r; });
  const parent = rows[0].parentNode;
  rows.forEach((r) => parent.appendChild(r));
});

// Light by default; dark only when the viewer asks for it.
document.getElementById("theme").onclick = () => {
  const root = document.documentElement;
  root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
  route(); // map colours are computed from CSS tokens
};

document.getElementById("build").textContent = `v${DATA_V} · ${BUILD_AT}`;
chrome();   // top bar and footer in the reader's language, ES · EN buttons
// phones: the row of tabs scrolls sideways; a fade and a "›" (or "‹") show on the side that has more (Víctor, 2026-11-15)
{
  const nav = document.querySelector("header.top nav.sections");
  const wrap = document.createElement("div");
  wrap.className = "nav-wrap";
  nav.before(wrap); wrap.append(nav);
  const btn = (cls, txt, dx) => { const b = document.createElement("button"); b.className = `nav-mas ${cls}`; b.textContent = txt; b.tabIndex = -1;
    b.setAttribute("aria-hidden", "true"); b.onclick = () => nav.scrollBy({ left: dx * nav.clientWidth * 0.6, behavior: "smooth" }); wrap.append(b); };
  btn("der", "›", 1); btn("izq", "‹", -1);
  const upd = () => { wrap.classList.toggle("mas-der", nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 4); wrap.classList.toggle("mas-izq", nav.scrollLeft > 4); };
  nav.addEventListener("scroll", upd, { passive: true }); addEventListener("resize", upd); upd();
  nav.querySelector("a.on")?.scrollIntoView({ inline: "nearest", block: "nearest" });
}
// the brand reloads the project to its clean default view
document.querySelector(".brand").addEventListener("click", (e) => {
  e.preventDefault();
  history.replaceState(null, "", location.pathname + (LANG === "en" ? "?lang=en" : ""));   // the language survives the reset
  location.reload();
});

await init();
// explanations on hover: any element with data-tip="..." shows it in the shared tooltip
const app0 = document.getElementById("app");
app0.addEventListener("mousemove", (ev) => { const t = ev.target.closest?.("[data-tip]"); if (t && t.dataset.tip) showTip(t.dataset.tip, ev); });
app0.addEventListener("mouseout", (ev) => { if (ev.target.closest?.("[data-tip]") && !ev.relatedTarget?.closest?.("[data-tip]")) hideTip(); });
addEventListener("hashchange", route);
route();
