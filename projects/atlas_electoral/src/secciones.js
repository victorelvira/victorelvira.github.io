// Results by census section (#secciones/<prov>), the closest public map to "street by street". Víctor, 5 Dec 2026:
// "¿tenemos el mapa electoral de calle a calle?". The data: pipeline/secciones_resultados.py adds up Infoelectoral's
// polling stations into their section; pipeline/secciones_web.py joins them to the INE outlines, one file per province
// (data/secciones/<eleccion>/<prov>.topo.json). Only the general election of July 2023 for now: the 2026 stations are
// published by Infoelectoral with the definitive count. Prose: textos/secciones.md. Spanish only.
import { load, FAM, showTip, hideTip } from "./data.js?v=0.4.1";
import { addZoom } from "./zoom.js?v=0.4.1";
import { rewind } from "./mapa.js?v=0.4.1";
import { textos, md } from "./textos.js?v=0.4.1";
import { fix } from "./i18n.js?v=0.4.1";
import { famName } from "./charts.js?v=0.4.1";

const d3 = window.d3;
const topojson = window.topojson;
const EID = "generales_2023-07";
const cssVar = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const nombre = (f) => famName(f, EID);   // the names of that election ("Sumar", not the family's long label)
const pc = (x) => `${fix(100 * x, 1)} %`;
const state = { modo: "ganador", familia: "psoe" };

export async function renderSecciones(app, args = []) {
  const [T, IX] = await Promise.all([textos("secciones"), load(`secciones/${EID}/index.json`)]);
  const provs = Object.entries(IX.provincias).sort((a, b) => a[1].nombre.localeCompare(b[1].nombre, "es"));
  const prov = IX.provincias[args[0]] ? args[0] : "28";
  const controles = `<div class="controls secc-controles">
    <label>Provincia <select id="secc-prov">${provs.map(([k, p]) => `<option value="${k}"${k === prov ? " selected" : ""}>${p.nombre}</option>`).join("")}</select></label>
    <div class="seg" id="secc-modo"><button data-v="ganador">Ganador</button><button data-v="partido">% de un partido</button></div>
    <label id="secc-famwrap">Partido <select id="secc-fam"></select></label></div>`;
  const { html } = md(T.principal, { page: "secciones", vars: { secciones: IX.provincias[prov].secciones.toLocaleString("es-ES", { useGrouping: "always" }), provincia: IX.provincias[prov].nombre },
    slots: { controles, mapa: `<div class="mapwrap secc-wrap"><svg id="secc-svg" viewBox="0 0 960 760" role="img" aria-label="Mapa por secciones censales"></svg></div><div id="secc-ley"></div>` } });
  app.innerHTML = `<div class="content secc">${html}</div>`;
  app.querySelector("#secc-prov").onchange = (e) => { location.hash = `#secciones/${e.target.value}`; };

  const topo = await load(`secciones/${EID}/${prov}.topo.json`);
  const fams = topo.familias;
  const feats = topojson.feature(topo, topo.objects.s).features.map(rewind);
  const famSel = app.querySelector("#secc-fam");
  if (!fams.includes(state.familia)) state.familia = fams[0];
  famSel.innerHTML = fams.filter((f) => f !== "otros").map((f) => `<option value="${f}"${f === state.familia ? " selected" : ""}>${nombre(f)}</option>`).join("");

  const svg = d3.select(app.querySelector("#secc-svg"));
  const projection = d3.geoMercator().fitExtent([[10, 10], [950, 750]], { type: "FeatureCollection", features: feats });
  const path = d3.geoPath(projection);
  const g = svg.append("g");
  const base = cssVar("--nodata");
  const ganador = (p) => { let k = -1, m = -1; p.f.forEach((v, i) => { if (fams[i] !== "otros" && v > m) { m = v; k = i; } }); return { f: fams[k], s: p.v ? m / p.v : 0 }; };
  const sel = g.selectAll("path").data(feats).join("path").attr("d", path).attr("class", "secc-s")
    .on("mousemove", (ev, d) => showTip(tip(d.properties), ev)).on("mouseleave", hideTip);
  // municipality borders over the sections
  const munis = topojson.mesh(topo, topo.objects.s, (a, b) => a.properties.m !== b.properties.m);
  g.append("path").datum(munis).attr("d", path).attr("class", "secc-muni");
  addZoom(svg, g, app.querySelector(".secc-wrap"), { max: 60 });

  function tip(p) {
    const filas = fams.map((f, i) => [f, p.f[i]]).filter(([, v]) => v).sort((a, b) => b[1] - a[1]).slice(0, 6);
    return `<b>${p.m}</b><br><span class="muted">distrito ${p.d}, sección ${p.n} · ${p.e.toLocaleString("es-ES", { useGrouping: "always" })} electores</span><br>`
      + filas.map(([f, v]) => `<i class="sw" style="background:${FAM[f]?.color ?? "#999"}"></i>${nombre(f)} ${p.v ? pc(v / p.v) : "·"}`).join("<br>");
  }
  function pintar() {
    app.querySelectorAll("#secc-modo button").forEach((b) => b.classList.toggle("on", b.dataset.v === state.modo));
    app.querySelector("#secc-famwrap").hidden = state.modo !== "partido";
    const ley = app.querySelector("#secc-ley");
    if (state.modo === "ganador") {
      sel.attr("fill", (d) => { const w = ganador(d.properties); return w.f ? d3.interpolateLab(base, FAM[w.f]?.color ?? "#999")(Math.max(0.25, Math.min(1, (w.s - 0.2) / 0.4))) : base; });
      const hay = new Set(feats.map((d) => ganador(d.properties).f));
      ley.innerHTML = `<div class="legend">${fams.filter((f) => hay.has(f)).map((f) => `<span><i class="sw" style="background:${FAM[f]?.color ?? "#999"}"></i>${nombre(f)}</span>`).join("")}<span class="muted">· más intenso = más votos para el ganador</span></div>`;
    } else {
      const i = fams.indexOf(state.familia), sh = (p) => (p.v ? p.f[i] / p.v : 0);
      const hi = d3.quantile(feats.map((d) => sh(d.properties)).sort(d3.ascending), 0.98) || 1;
      const ramp = d3.interpolateLab(base, FAM[state.familia]?.color ?? "#1f4e8c");
      sel.attr("fill", (d) => ramp(Math.min(1, sh(d.properties) / hi)));
      ley.innerHTML = `<div class="legend"><span class="ramp">${nombre(state.familia)}, % del voto válido <span>0</span><span class="bar" style="background:linear-gradient(90deg,${d3.range(0, 1.01, 0.1).map(ramp).join(",")})"></span><span>${fix(100 * hi, 0)} o más</span></span></div>`;
    }
  }
  app.querySelectorAll("#secc-modo button").forEach((b) => { b.onclick = () => { state.modo = b.dataset.v; pintar(); }; });
  famSel.onchange = (e) => { state.familia = e.target.value; pintar(); };
  pintar();
}
