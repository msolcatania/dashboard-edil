/* EDIL Datos: tablero de empleo asalariado formal. Lee data/formal.csv y config.js. */
{
const C = window.EDIL_FORMAL;
const $ = s => document.querySelector(s);
const nf0 = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ic = n => n ? `<svg class="ic" aria-hidden="true"><use href="#i-${n}"/></svg>` : "";
const isNarrow = () => window.innerWidth < 600;
const MES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const MESL = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const key = p => +p.slice(0, 4) * 12 + +p.slice(5, 7) - 1;          // "2026-08" -> entero
const pfrom = k => `${Math.floor(k / 12)}-${String(k % 12 + 1).padStart(2, "0")}`;
const mc = k => `${MES[k % 12]} ${Math.floor(k / 12)}`;              // "ago 2026"
const ml = k => `${MESL[k % 12]} de ${Math.floor(k / 12)}`;          // "agosto de 2026"
const sgn = v => v > 0 ? "+" : v < 0 ? "−" : "";
const pctS = (v, d = 1) => v == null || isNaN(v) ? "s/d" : sgn(+v.toFixed(d)) + (d === 2 ? nf2 : nf1).format(Math.abs(v)) + "%";
const milesTxt = v => v >= 1000 ? nf2.format(v / 1000) + " millones" : nf1.format(v) + " mil";   // v en miles
const dMiles = v => sgn(+v.toFixed(1)) + (Math.abs(v) >= 1000 ? nf2.format(Math.abs(v) / 1000) + " millones" : Math.abs(v) >= 100 ? nf0.format(Math.abs(v)) + " mil" : nf1.format(Math.abs(v)) + " mil");
const pesos = v => "$" + nf0.format(v);
const cssv = n => getComputedStyle(document.body).getPropertyValue(n).trim();
const inkOn = c => { const x = d3.rgb(c); return (0.299 * x.r + 0.587 * x.g + 0.114 * x.b) > 150 ? "#13232d" : "#ffffff"; };

/* ---------- datos ---------- */
let S = new Map();   // "indicador|serie|categoria" -> Map(k -> valor)
const ser = (ind, serie, cat) => S.get(`${ind}|${serie}|${cat}`) || new Map();
const last = m => d3.max([...m.keys()]);
const first = m => d3.min([...m.keys()]);
const isPrelim = (ind, cat, k) => (C.preliminares[`${ind}|${cat}`] || []).includes(pfrom(k));
const PRELIM = `<span class="prelim">preliminar</span>`;

/* ---------- estado global: mes de referencia, comparación y mes base ---------- */
const F = { ref: null, mode: "mes", base: key(C.base_defecto), latest: true };
const refFor = m => { const L = last(m); if (F.latest) return L; return Math.min(F.ref, L); };   // cada serie usa su último dato si se mira "lo último"
const cmpKey = k => F.mode === "mes" ? k - 1 : F.mode === "anio" ? k - 12 : F.base;
const MODETXT = { mes: "frente al mes anterior", anio: "frente al mismo mes del año anterior", base: "desde" };
const cmpTxt = k => F.mode === "base" ? `desde ${mc(F.base)}` : F.mode === "mes" ? `frente a ${mc(k - 1)}` : `frente a ${mc(k - 12)}`;
function change(m, k) { const a = m.get(k), b = m.get(cmpKey(k)); if (a == null || b == null) return null; return { abs: a - b, pct: (a / b - 1) * 100, v: a, b }; }

/* ---------- tooltip ---------- */
const tip = $("#tip");
function showTip(html, x, y) {
  tip.innerHTML = html; tip.classList.add("on");
  const w = tip.offsetWidth, h = tip.offsetHeight;
  let L = x + 14, T = y - h - 12;
  if (L + w > innerWidth - 8) L = x - w - 14;
  if (T < 8) T = y + 18;
  tip.style.left = Math.max(8, L) + "px"; tip.style.top = T + "px";
}
const hideTip = () => tip.classList.remove("on");
function bindTip(el, html) {
  el.addEventListener("pointermove", e => showTip(html(), e.clientX, e.clientY));
  el.addEventListener("pointerleave", hideTip);
  el.addEventListener("focus", () => { const r = el.getBoundingClientRect(); showTip(html(), r.left + r.width / 2, r.top); });
  el.addEventListener("blur", hideTip);
}

/* ---------- utilidades ---------- */
function toast(id, msg) { const t = $(id); t.textContent = msg; clearTimeout(t._t); t._t = setTimeout(() => t.textContent = "", 4000); }
let DL = null;
try { window.claude?.use?.("downloads").then(d => { DL = d; }).catch(() => {}); } catch (e) {}
async function saveBlob(name, blob, tid) {
  if (DL) { try { await DL.save({ filename: name, data: blob }); } catch (e) { if (e?.code !== "declined" && tid) toast(tid, "No se pudo descargar el archivo en esta vista."); } return; }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const toCSV = (cols, rows) => [cols.join(";"), ...rows.map(r => r.map(v => typeof v === "number" ? String(Math.round(v * 1000) / 1000).replace(".", ",") : `"${String(v ?? "").replace(/"/g, '""')}"`).join(";"))].join("\n");
const download = (name, tid, text) => saveBlob(name, new Blob(["﻿" + text], { type: "text/csv;charset=utf-8" }), tid);
async function savePng(node, name, tid) {
  try { const url = await htmlToImage.toPng(node, { pixelRatio: 2, backgroundColor: getComputedStyle(node).backgroundColor || "#fff" }); await saveBlob(name, await (await fetch(url)).blob(), tid); }
  catch (e) { toast(tid, "No se pudo generar la imagen en este navegador."); }
}
function segmented(el, opts, value, onChange) {
  el.innerHTML = opts.map(o => `<button type="button" data-v="${esc(o.v)}" aria-pressed="${o.v === value}" ${o.off ? "disabled" : ""}>${esc(o.l)}</button>`).join("");
  el.querySelectorAll("button").forEach(b => b.addEventListener("click", () => onChange(b.dataset.v)));
}
function table(el, cols, rows, numCols) {
  el.innerHTML = `<table class="stack"><thead><tr>${cols.map((c, i) => `<th${numCols.includes(i) ? ' class="n"' : ""}>${esc(c)}</th>`).join("")}</tr></thead><tbody>` +
    rows.map(r => `<tr>${r.map((v, i) => `<td${numCols.includes(i) ? ' class="n"' : ""} data-l="${esc(cols[i])}">${esc(v)}</td>`).join("")}</tr>`).join("") + "</tbody></table>";
}
const divColor = (v, m) => v < 0 ? d3.interpolateRgb("#f1f3f4", "#b44746")(Math.min(1, -v / m)) : d3.interpolateRgb("#f1f3f4", "#1a6a9c")(Math.min(1, v / m));

/* ---------- barra de control (mes de referencia, comparación, mes base) ---------- */
let KEMP = [];  // meses con datos de empleo
function renderStrips() {
  const opts = [...KEMP].reverse().map(k => `<option value="${k}">${esc(mc(k))}</option>`).join("");
  const allK = d3.range(key("2009-01"), last(ser("empleo", "modalidad", "Asalariados")) + 1);
  const bopts = [...allK].reverse().map(k => `<option value="${k}">${esc(mc(k))}</option>`).join("");
  document.querySelectorAll("[data-strip]").forEach(el => {
    el.className = "strip";
    el.innerHTML = `<label class="ctl"><span>Mes de referencia</span><select data-f="ref">${opts}</select></label>
      <div class="ctl"><span>Comparar</span><div class="seg" data-f="mode"></div></div>
      <label class="ctl"><span>Mes base</span><select data-f="base">${bopts}</select></label>
      <div class="hint"></div>`;
    el.querySelector('[data-f="ref"]').value = F.ref;
    el.querySelector('[data-f="base"]').value = F.base;
    el.querySelector('[data-f="ref"]').onchange = e => { F.ref = +e.target.value; F.latest = F.ref === last(ser("empleo", "modalidad", "Asalariados")); refresh(); };
    el.querySelector('[data-f="base"]').onchange = e => { F.base = +e.target.value; if (F.mode !== "base") F.mode = "base"; refresh(); };
    segmented(el.querySelector('[data-f="mode"]'), [{ v: "mes", l: "Mensual" }, { v: "anio", l: "Interanual" }, { v: "base", l: "Desde el mes base" }], F.mode, v => { F.mode = v; refresh(); });
    el.querySelector(".hint").textContent = F.latest
      ? `Mostrando el último dato de cada fuente. Variación ${F.mode === "base" ? "desde " + mc(F.base) : F.mode === "mes" ? "mensual" : "interanual"}.`
      : `Mostrando los datos de ${mc(F.ref)} (o el último disponible antes). Variación ${F.mode === "base" ? "desde " + mc(F.base) : F.mode === "mes" ? "mensual" : "interanual"}.`;
  });
}

/* ---------- gráfico de líneas mensual ---------- */
function lineChart(el, series, o) {
  const W = el.clientWidth, H = el.clientHeight; if (!W) return;
  const narrow = W < 520;
  const m = { t: 16, r: o.endLabels && !narrow ? 150 : 16, b: 30, l: o.yW || 46 };
  const vis = series.map(s => s.values.filter(d => d.k >= o.from && d.k <= o.to));
  const all = vis.flat().map(d => d.v).concat(o.yRef != null ? [o.yRef] : []);
  if (!all.length) { el.innerHTML = ""; return; }
  let [lo, hi] = d3.extent(all); const pad = (hi - lo) * .08 || 1;
  const y = d3.scaleLinear().domain([o.zero ? 0 : lo - pad, hi + pad]).nice(narrow ? 4 : 6).range([H - m.b, m.t]);
  const x = d3.scaleLinear().domain([o.from, o.to]).range([m.l, W - m.r]);
  const svg = d3.create("svg").attr("viewBox", `0 0 ${W} ${H}`);
  const g = svg.append("g").attr("class", "gl");
  const yf = o.yFmt || (v => nf0.format(v));
  y.ticks(narrow ? 4 : 6).forEach(t => { g.append("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y(t)).attr("y2", y(t)); g.append("text").attr("x", m.l - 8).attr("y", y(t) + 4).attr("text-anchor", "end").text(yf(t)); });
  if (o.yRef != null) svg.append("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y(o.yRef)).attr("y2", y(o.yRef)).attr("stroke", "var(--ink)").attr("stroke-opacity", .45).attr("stroke-width", 1.5);
  const span = o.to - o.from, pxPer = (W - m.l - m.r) / Math.max(1, span);
  if (span <= 30) {
    const every = Math.ceil(62 / pxPer);
    d3.range(o.from, o.to + 1).filter(k => (o.to - k) % every === 0).forEach(k => g.append("text").attr("x", x(k)).attr("y", H - 8).attr("text-anchor", "middle").text(mc(k)));
  } else {
    const ys = [1, 2, 4, 5, 10].find(n => n * 12 * pxPer >= 40) || 10;
    d3.range(o.from, o.to + 1).filter(k => k % 12 === 0 && Math.floor(k / 12) % ys === 0).forEach(k => g.append("text").attr("x", x(k)).attr("y", H - 8).attr("text-anchor", "middle").text(Math.floor(k / 12)));
  }
  if (o.mark != null && o.mark >= o.from && o.mark <= o.to) {
    svg.append("line").attr("x1", x(o.mark)).attr("x2", x(o.mark)).attr("y1", m.t).attr("y2", H - m.b).attr("stroke", "var(--ink2)").attr("stroke-opacity", .6);
    svg.append("text").attr("x", x(o.mark) + 5).attr("y", m.t + 10).attr("style", "fill:var(--ink2);font-size:12px;font-weight:600").text(o.markLabel || mc(o.mark));
  }
  const ends = [];
  series.forEach((s, i) => {
    const map = new Map(vis[i].map(d => [d.k, d.v]));
    const pts = d3.range(o.from, o.to + 1).map(k => ({ k, v: map.get(k) }));
    svg.append("path").attr("fill", "none").attr("stroke", s.color).attr("stroke-width", 2.25).attr("stroke-linejoin", "round").attr("stroke-linecap", "round")
      .attr("d", d3.line().defined(d => d.v != null).x(d => x(d.k)).y(d => y(d.v))(pts));
    const L = [...pts].reverse().find(d => d.v != null);
    if (L) { svg.append("circle").attr("cx", x(L.k)).attr("cy", y(L.v)).attr("r", 4.5).attr("fill", s.color).attr("stroke", "var(--bg)").attr("stroke-width", 2); ends.push({ s, L, y: y(L.v) }); }
  });
  if (o.endLabels && !narrow) {   // etiquetas al final, separadas si se pisan
    ends.sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 15) ends[i].y = ends[i - 1].y + 15;
    ends.forEach(e => svg.append("text").attr("x", x(e.L.k) + 9).attr("y", e.y + 4).attr("style", "fill:var(--ink);font-weight:700;font-size:12.5px").text(`${e.s.short || e.s.name} ${(o.vFmt || yf)(e.L.v)}`));
  }
  (o.ann || []).filter(a => a.k >= o.from && a.k <= o.to).forEach(a => {
    const an = svg.append("g").attr("class", "ann");
    const up = a.dir === "up";
    an.append("line").attr("x1", x(a.k)).attr("x2", x(a.k)).attr("y1", y(a.v) + (up ? -8 : 8)).attr("y2", y(a.v) + (up ? -26 : 26));
    an.append("text").attr("x", Math.min(W - m.r - 4, Math.max(m.l + 4, x(a.k)))).attr("y", y(a.v) + (up ? -32 : 40)).attr("text-anchor", x(a.k) > W - m.r - 80 ? "end" : x(a.k) < m.l + 80 ? "start" : "middle").text(a.text);
  });
  const cross = svg.append("line").attr("stroke", "var(--ink2)").attr("y1", m.t).attr("y2", H - m.b).style("opacity", 0);
  const dots = series.map(s => svg.append("circle").attr("r", 5).attr("fill", s.color).attr("stroke", "var(--bg)").attr("stroke-width", 2).style("opacity", 0));
  const hit = svg.append("rect").attr("x", m.l).attr("y", m.t).attr("width", W - m.l - m.r).attr("height", H - m.t - m.b).attr("fill", "transparent").attr("tabindex", 0)
    .attr("aria-label", "Gráfico de líneas. Usá las flechas para recorrer los meses.");
  let cur = o.to;
  const show = (k, cx, cy) => {
    cur = k;
    const vals = series.map(s => s.map ? s.map.get(k) : s.values.find(d => d.k === k)?.v);
    cross.attr("x1", x(k)).attr("x2", x(k)).style("opacity", .6);
    dots.forEach((d, i) => vals[i] != null ? d.attr("cx", x(k)).attr("cy", y(vals[i])).style("opacity", 1) : d.style("opacity", 0));
    const r = el.getBoundingClientRect();
    showTip(`<div>${esc(ml(k))}</div>` + series.map((s, i) => `<div class="k"><i style="background:${s.color}"></i><b>${vals[i] == null ? "s/d" : (o.vFmt || yf)(vals[i])}</b>&nbsp;${esc(s.short || s.name)}${s.prelim?.(k) ? " (preliminar)" : ""}</div>`).join(""),
      cx ?? r.left + x(k) * r.width / W, cy ?? r.top + m.t);
  };
  hit.on("pointermove", e => { const [px] = d3.pointer(e); show(Math.max(o.from, Math.min(o.to, Math.round(x.invert(px)))), e.clientX, e.clientY); })
    .on("pointerleave blur", () => { cross.style("opacity", 0); dots.forEach(d => d.style("opacity", 0)); hideTip(); })
    .on("focus", () => show(cur))
    .on("keydown", e => { if (e.key === "ArrowLeft") { e.preventDefault(); show(Math.max(o.from, cur - 1)); } if (e.key === "ArrowRight") { e.preventDefault(); show(Math.min(o.to, cur + 1)); } });
  el.replaceChildren(svg.node());
}
const toVals = m => [...m].map(([k, v]) => ({ k, v })).sort((a, b) => a.k - b.k);
const indexed = (m, b) => { const bv = m.get(b); return bv ? toVals(m).map(d => ({ k: d.k, v: d.v / bv * 100 })) : []; };

/* ---------- barras divergentes (variaciones) ---------- */
function divRows(el, items, o = {}) {
  const ext = o.max || d3.max(items, d => Math.abs(d.v)) * 1.1 || 1;
  const X = v => (50 + v / ext * 50).toFixed(2) + "%";
  const ticks = [-ext, -ext / 2, 0, ext / 2, ext].map(t => +t.toFixed(ext < 2 ? 1 : 0));
  el.innerHTML = items.map((d, i) => {
    const w = Math.abs(d.v) / ext * 50;
    const bar = d.v < 0 ? `<span class="b neg" style="right:50%;width:${w.toFixed(2)}%"></span>` : `<span class="b pos" style="left:50%;width:${w.toFixed(2)}%"></span>`;
    return `<div class="row${o.sel === d.key ? " sel" : ""}" tabindex="0" data-i="${i}"><div class="lab">${ic(d.icon)}${esc(d.label)}</div>
      <div class="dtrack">${ticks.map(t => `<span class="grid" style="left:${X(t)}"></span>`).join("")}<span class="zero" style="left:50%"></span>${bar}</div>
      <div class="val">${pctS(d.v, o.dec || 1)}${d.sub ? `<small>${esc(d.sub)}</small>` : ""}</div></div>`;
  }).join("") + `<div class="axis"><div></div><div class="ticks">${ticks.map(t => `<span style="left:${X(t)}">${pctS(t, ext < 2 ? 1 : 0).replace("+0%", "0%").replace("+0,0%", "0%")}</span>`).join("")}</div><div></div></div>`;
  el.querySelectorAll(".row").forEach(r => {
    const d = items[+r.dataset.i];
    r.setAttribute("aria-label", `${d.label}: ${pctS(d.v)}${d.sub ? ", " + d.sub : ""}`);
    bindTip(r, () => `<div>${esc(d.label)}</div><div><b>${pctS(d.v)}</b> ${esc(o.what || "")}</div>${d.tip ? `<div style="opacity:.85">${esc(d.tip)}</div>` : ""}`);
    if (o.onClick) r.addEventListener("click", () => o.onClick(d.key));
    if (o.onClick) r.addEventListener("keydown", e => { if (e.key === "Enter") o.onClick(d.key); });
  });
}
const COLS = () => [cssv("--now"), cssv("--coral"), cssv("--teal"), cssv("--prev")];

/* ============================ INICIO ============================ */
const ORDINAL = ["", "primer", "segundo", "tercer", "cuarto", "quinto", "sexto", "séptimo", "octavo", "noveno", "décimo", "undécimo", "duodécimo", "decimotercer", "decimocuarto", "decimoquinto", "decimosexto", "decimoséptimo", "decimoctavo", "decimonoveno", "vigésimo"];
function renderInicio() {
  const priv = ser("empleo", "modalidad", "Privado");
  const k = refFor(priv);
  const ch = m => (priv.get(m) / priv.get(m - 1) - 1) * 100;
  let streak = 0; const dir = Math.sign(priv.get(k) - priv.get(k - 1));
  for (let j = k; priv.has(j - 1) && Math.sign(priv.get(j) - priv.get(j - 1)) === dir && dir !== 0; j--) streak++;
  const verbo = dir < 0 ? "cayó" : "creció";
  $("#t-inicio").textContent = streak >= 2
    ? `En ${ml(k)}, el empleo asalariado privado registrado ${verbo} por ${ORDINAL[streak] || streak + ".º"} mes consecutivo`
    : `En ${ml(k)}, el empleo asalariado privado registrado ${verbo} ${pctS(Math.abs(ch(k))).replace("+", "")} frente al mes anterior`;
  $("#h-kick").textContent = `${C.informe.titulo}, ${C.informe.edicion}`;
  const d = priv.get(k) - priv.get(k - 1);
  $("#h-big").textContent = dMiles(d);
  $("#h-delta").textContent = `puestos asalariados privados ${d < 0 ? "menos" : "más"} que en ${ml(k - 1)} (${pctS(ch(k))})`;
  ["#h-pdf", "#f-pdf"].forEach(s => $(s).href = C.informe.pdf);
  const ks = d3.range(k - 23, k + 1);
  $("#months").innerHTML = ks.map(j => { const c = ch(j), cl = Math.abs(c) < 0.05 ? "" : c > 0 ? "up" : "dn"; return `<i class="${cl}" tabindex="0" data-k="${j}"></i>`; }).join("");
  $("#months").setAttribute("aria-label", `Últimos 24 meses del empleo asalariado privado: ${ks.filter(j => ch(j) <= -0.05).length} con caídas y ${ks.filter(j => ch(j) >= 0.05).length} con aumentos`);
  $("#months").querySelectorAll("i").forEach(e => { const j = +e.dataset.k; bindTip(e, () => `<div>${esc(ml(j))}</div><div><b>${dMiles(priv.get(j) - priv.get(j - 1))}</b> puestos (${pctS(ch(j))})</div>`); });
  $("#mlab").innerHTML = `<span>${esc(mc(ks[0]))}</span><span>Empleo privado, variación mensual</span><span>${esc(mc(k))}</span>`;

  // KPIs
  $("#kpis").innerHTML = C.modalidades.map(mo => {
    const m = ser("empleo", "modalidad", mo.id), kk = refFor(m), c = change(m, kk);
    return `<div class="stat"><div class="l">${ic(mo.icono)}${esc(mo.corto)}</div><div class="v">${milesTxt(m.get(kk))}</div><div class="d">${c ? `<b>${dMiles(c.abs)}</b> (${pctS(c.pct)}) ${esc(cmpTxt(kk))}` : "s/d"}</div></div>`;
  }).join("");
  $("#kpi-note").textContent = `Personas con empleo asalariado registrado, sin estacionalidad, ${ml(refFor(priv))}. Fuente: EDIL en base a SIPA.`;

  // índice empleo, actividad y salarios
  const b = F.base;
  const SS = [
    { name: "Empleo asalariado privado", short: "Empleo privado", m: priv },
    { name: "Remuneración real promedio (SIPA)", short: "Salario SIPA", m: ser("remuneracion", "sipa", "Promedio real"), prelim: kk => isPrelim("remuneracion", "Promedio real", kk) },
    { name: "Actividad económica (EMAE)", short: "Actividad", m: ser("actividad", "emae", "EMAE") },
    { name: "Salario mínimo real", short: "Salario mínimo", m: ser("smvm", "smvm", "Real") }
  ];
  const cols = COLS();
  const lines = SS.map((s, i) => ({ ...s, color: cols[i], values: indexed(s.m, b).filter(d => d.k <= (F.latest ? 1e9 : F.ref)) })).filter(s => s.values.length);
  lines.forEach(s => s.map = new Map(s.values.map(d => [d.k, d.v])));
  $("#idx-t").textContent = `Empleo, actividad y salarios desde ${mc(b)}`;
  $("#idx-sub").textContent = `Índice: ${mc(b)} = 100. Por encima de 100, más que en ese mes; por debajo, menos.`;
  $("#idx-lg").innerHTML = lines.map(s => `<span><i class="ln" style="background:${s.color}"></i>${esc(s.name)}</span>`).join("");
  const to = d3.max(lines, s => last(s.map));
  draws.idx = () => lineChart($("#f-idx"), lines, { from: Math.max(b - 6, key("2012-01")), to, yRef: 100, endLabels: true, vFmt: v => nf1.format(v), mark: b, markLabel: "Mes base" });
  draws.idx();
  const emaeL = last(ser("actividad", "emae", "EMAE"));
  $("#idx-note").textContent = `Cada serie llega hasta su último dato disponible${emaeL ? `; la actividad (EMAE), hasta ${mc(emaeL)}` : ""}. Fuente: EDIL en base a SIPA, INDEC y Consejo del Salario.`;

  // ramas
  const its = ramaItems();
  $("#rh-sub").textContent = `Variación del empleo ${F.mode === "base" ? "desde " + mc(F.base) : F.mode === "mes" ? "mensual" : "interanual"}, ${mc(its.k)}.`;
  divRows($("#f-rh"), its.list, { what: cmpTxt(its.k), onClick: k2 => { R.sel = k2; location.hash = "ramas"; } });
}

/* ============================ EMPLEO ============================ */
const E = { on: new Set(["Privado", "Público", "Casas particulares"]), med: "idx", from: null, to: null };
function renderEmpleo() {
  const all = [...C.modalidades.map(m => ({ id: m.id, name: m.corto })), ...C.independientes.map(m => ({ id: m.id, name: m.corto, ind: true }))];
  const pal = [...COLS(), "#7a5aa6", "#5c6b73", "#a0522d", "#2e7d6b"];
  all.forEach((s, i) => s.color = pal[i]);
  const chk = (el, list) => {
    el.innerHTML = list.map(s => `<label><input type="checkbox" value="${esc(s.id)}" ${E.on.has(s.id) ? "checked" : ""}><i style="background:${s.color}"></i>${esc(s.name)}</label>`).join("");
    el.querySelectorAll("input").forEach(c => c.onchange = () => { c.checked ? E.on.add(c.value) : E.on.delete(c.value); if (!E.on.size) { E.on.add(c.value); c.checked = true; } renderEmpleo(); });
  };
  chk($("#e-chk"), all.filter(s => !s.ind)); chk($("#e-chk2"), all.filter(s => s.ind));
  segmented($("#e-med"), [{ v: "idx", l: `Índice (${mc(F.base)} = 100)` }, { v: "lvl", l: "Miles de personas" }], E.med, v => { E.med = v; renderEmpleo(); });
  const sel = all.filter(s => E.on.has(s.id)).map(s => ({ ...s, m: ser("empleo", "modalidad", s.id) }));
  const kmin = d3.max(sel, s => first(s.m)), kmax = d3.min(sel, s => last(s.m));
  if (E.from == null || E.from < kmin || E.from >= kmax) E.from = Math.max(kmin, F.base - 12);
  if (E.to == null || E.to > kmax || E.to <= E.from) E.to = kmax;
  const years = d3.range(Math.floor(kmin / 12), Math.floor(kmax / 12) + 1).reverse();
  $("#e-year").innerHTML = `<option value="">Elegir año</option>` + years.map(y => `<option value="${y}">${y}</option>`).join("");
  $("#e-year").value = (E.from % 12 === 0 && (E.to - E.from === 11 || E.to === kmax) && Math.floor(E.from / 12) === Math.floor(E.to / 12)) ? Math.floor(E.from / 12) : "";
  $("#e-year").onchange = e => { if (!e.target.value) return; const y = +e.target.value; E.from = Math.max(kmin, y * 12); E.to = Math.min(kmax, y * 12 + 11); renderEmpleo(); };
  const opts = d3.range(kmin, kmax + 1).reverse().map(k => `<option value="${k}">${mc(k)}</option>`).join("");
  $("#e-from").innerHTML = opts; $("#e-to").innerHTML = opts; $("#e-from").value = E.from; $("#e-to").value = E.to;
  $("#e-from").onchange = e => { E.from = +e.target.value; if (E.from >= E.to) E.to = kmax; renderEmpleo(); };
  $("#e-to").onchange = e => { E.to = +e.target.value; if (E.to <= E.from) E.from = kmin; renderEmpleo(); };
  const pre = E.from === kmin && E.to === kmax ? "all" : E.from === F.base && E.to === kmax ? "base" : E.from === kmax - 12 && E.to === kmax ? "12" : E.from === kmax - 60 && E.to === kmax ? "5a" : "";
  segmented($("#e-pre"), [{ v: "12", l: "Último año" }, { v: "base", l: "Desde el mes base" }, { v: "5a", l: "Últimos 5 años" }, { v: "all", l: "Toda la serie" }], pre,
    v => { E.to = kmax; E.from = v === "12" ? kmax - 12 : v === "base" ? Math.max(kmin, F.base) : v === "5a" ? kmax - 60 : kmin; renderEmpleo(); });
  const lines = sel.map(s => ({ name: s.name, color: s.color, values: E.med === "idx" ? indexed(s.m, F.base) : toVals(s.m) }));
  lines.forEach(s => s.map = new Map(s.values.map(d => [d.k, d.v])));
  $("#e-lg").innerHTML = lines.map(s => `<span><i class="ln" style="background:${s.color}"></i>${esc(s.name)}</span>`).join("");
  const fmt = E.med === "idx" ? (v => nf1.format(v)) : (v => v >= 1000 ? nf2.format(v / 1000) + " M" : nf0.format(v) + " mil");
  draws.emp = () => lineChart($("#e-chart"), lines, { from: E.from, to: E.to, yRef: E.med === "idx" ? 100 : null, endLabels: true, yFmt: E.med === "idx" ? (v => nf0.format(v)) : (v => v >= 1000 ? nf1.format(v / 1000) + " M" : nf0.format(v) + " mil"), vFmt: fmt, yW: E.med === "idx" ? 40 : 58, mark: F.base, markLabel: "Mes base" });
  draws.emp();
  // KPIs de las series elegidas
  $("#e-kpis").innerHTML = sel.slice(0, 4).map(s => { const kk = refFor(s.m), c = change(s.m, kk); return `<div class="stat"><div class="l">${esc(s.name)}</div><div class="v">${milesTxt(s.m.get(kk))}</div><div class="d">${c ? `<b>${dMiles(c.abs)}</b> (${pctS(c.pct)}) ${esc(cmpTxt(kk))}` : "s/d"}</div></div>`; }).join("");
  $("#e-note").textContent = `${E.med === "idx" ? `Índice ${mc(F.base)} = 100. ` : ""}Series sin estacionalidad. Fuente: EDIL en base a SIPA.`;
  const ksT = d3.range(E.from, E.to + 1);
  table($("#e-table"), ["Mes", ...sel.map(s => s.name + " (miles)")], ksT.map(k => [mc(k), ...sel.map(s => s.m.has(k) ? nf1.format(s.m.get(k)) : "s/d")]), sel.map((_, i) => i + 1));
  $("#e-csv").onclick = () => download("empleo_registrado.csv", "#e-toast", toCSV(["periodo", ...sel.map(s => s.id + "_miles")], ksT.map(k => [pfrom(k), ...sel.map(s => s.m.get(k) ?? "")])));
  $("#e-png").onclick = () => savePng($("#e-capture"), "empleo_registrado.png", "#e-toast");
}

/* ============================ RAMAS ============================ */
const R = { sel: "Industria" };
function ramaItems() {
  const tot = ser("empleo", "rama", "Total"), k = refFor(tot);
  const list = Object.entries(C.ramas).map(([r, icon]) => {
    const m = ser("empleo", "rama", r), c = change(m, k);
    return c && { key: r, label: r, icon, v: c.pct, sub: dMiles(c.abs), tip: `${milesTxt(c.v)} en ${mc(k)}; ${dMiles(c.abs)} puestos` };
  }).filter(Boolean).sort((a, b) => a.v - b.v);
  return { k, list, tot: change(tot, k) };
}
function renderRamas() {
  const its = ramaItems(), k = its.k;
  const neg = its.list.filter(d => d.v < -0.05).length, pos = its.list.filter(d => d.v > 0.05).length;
  const worst = its.list[0], best = its.list[its.list.length - 1];
  $("#r-ins").textContent = `En ${ml(k)}, el empleo privado registrado ${its.tot.pct < 0 ? "cayó" : "creció"} ${pctS(Math.abs(its.tot.pct)).replace("+", "")} ${cmpTxt(k)} (${dMiles(its.tot.abs)} puestos). ${neg} de 13 ramas tuvieron caídas y ${pos} aumentos; la mayor caída fue en ${worst.label} (${pctS(worst.v)}) y la mayor suba en ${best.label} (${pctS(best.v)}).`;
  divRows($("#r-rows"), its.list, { sel: R.sel, what: cmpTxt(k), onClick: r => { R.sel = r; renderRamas(); $("#r-ser-t").scrollIntoView({ behavior: "smooth", block: "start" }); } });
  $("#r-note").textContent = `Variación ${F.mode === "base" ? "desde " + mc(F.base) : F.mode === "mes" ? "mensual" : "interanual"} del empleo asalariado registrado del sector privado, sin estacionalidad. Fuente: EDIL en base a SIPA.`;
  // serie de la rama elegida
  const m = ser("empleo", "rama", R.sel), tot = ser("empleo", "rama", "Total");
  const mx = d3.greatest([...m], d => d[1]);
  $("#r-ser-t").innerHTML = `${ic(C.ramas[R.sel])} ${esc(R.sel)}`;
  $("#r-ser-sub").textContent = `Índice ${mc(F.base)} = 100, comparado con el total del sector privado.`;
  const lines = [{ name: R.sel, color: cssv("--now"), values: indexed(m, F.base) }, { name: "Total privado", color: "#8a979f", values: indexed(tot, F.base) }];
  lines.forEach(s => s.map = new Map(s.values.map(d => [d.k, d.v])));
  draws.rser = () => lineChart($("#r-ser"), lines, { from: first(m), to: last(m), yRef: 100, endLabels: true, vFmt: v => nf1.format(v), mark: F.base, markLabel: "Mes base" });
  draws.rser();
  $("#r-ser-note").textContent = `${R.sel}: ${milesTxt(m.get(k))} asalariados en ${mc(k)}. Máximo de la serie: ${milesTxt(mx[1])} en ${mc(mx[0])} (${dMiles(m.get(k) - mx[1])} desde entonces).`;
  // mapa de calor: 12 meses
  const ks = d3.range(k - 11, k + 1), ramas = Object.keys(C.ramas);
  const val = (r, j) => { const s = ser("empleo", "rama", r); return s.has(j) && s.has(j - 1) ? (s.get(j) / s.get(j - 1) - 1) * 100 : null; };
  const vals = ramas.flatMap(r => ks.map(j => val(r, j))).filter(v => v != null);
  const ext = Math.max(0.5, d3.quantile(vals.map(Math.abs).sort(d3.ascending), .95));
  const hm = $("#r-heat");
  hm.style.gridTemplateColumns = `minmax(${isNarrow() ? "7rem" : "13rem"},auto) repeat(12,minmax(${isNarrow() ? "40px" : "46px"},1fr))`;
  hm.innerHTML = `<div></div>` + ks.map(j => `<div class="h">${MES[j % 12]}${j % 12 === 0 || j === ks[0] ? "<br>" + Math.floor(j / 12) : "<br>&nbsp;"}</div>`).join("") +
    ramas.map(r => `<div class="r" title="${esc(r)}">${esc(r)}</div>` + ks.map(j => { const v = val(r, j); if (v == null) return `<div class="c">s/d</div>`; const bg = divColor(v, ext); return `<div class="c" tabindex="0" data-r="${esc(r)}" data-k="${j}" style="background:${bg};color:${inkOn(bg)}">${Math.abs(v) < 0.05 ? "0,0" : nf1.format(v)}</div>`; }).join("")).join("");
  hm.querySelectorAll(".c[data-r]").forEach(c => { const r = c.dataset.r, j = +c.dataset.k; bindTip(c, () => `<div>${esc(r)}, ${esc(ml(j))}</div><div><b>${pctS(val(r, j))}</b> frente al mes anterior</div>`); });
  $("#r-heat-sub").textContent = `Variación mensual del empleo en cada rama, de ${ml(ks[0])} a ${ml(k)}. Coral: caída. Azul: aumento.`;
  $("#r-heat-lg").innerHTML = `<span>${pctS(-ext)}</span><span class="bar" style="background:linear-gradient(90deg,${[-1, -.5, 0, .5, 1].map(t => divColor(t * ext, ext)).join(",")})"></span><span>${pctS(ext)}</span>`;
  $("#r-csv").onclick = () => download("empleo_por_rama.csv", "#r-toast", toCSV(["rama", "miles_" + pfrom(k), "variacion_abs_miles", "variacion_pct"], its.list.map(d => { const c = change(ser("empleo", "rama", d.key), k); return [d.key, c.v, c.abs, c.pct]; })));
  $("#r-png").onclick = () => savePng($("#r-capture"), "empleo_por_rama.png", "#r-toast");
}

/* ============================ PROVINCIAS ============================ */
const P = { sel: null };
let PGEO = null;
function provItems() {
  const tot = ser("empleo", "provincia", "Total"), k = refFor(tot);
  const list = PGEO.features.map(f => f.properties.name).map(p => {
    const m = ser("empleo", "provincia", p), c = change(m, k);
    return c && { key: p, label: p, v: c.pct, sub: dMiles(c.abs), lvl: c.v, abs: c.abs, tip: `${milesTxt(c.v)} asalariados privados` };
  }).filter(Boolean).sort((a, b) => b.v - a.v);
  return { k, list, tot: change(tot, k) };
}
function renderProvincias() {
  if (!PGEO) { d3.json("data/provincias.json").then(g => { PGEO = g; renderProvincias(); }); return; }
  const its = provItems(), k = its.k;
  const sel = $("#p-sel");
  if (!sel.options.length) {
    sel.innerHTML = `<option value="">Todas las provincias</option>` + [...its.list].sort((a, b) => a.label.localeCompare(b.label, "es")).map(d => `<option value="${esc(d.key)}">${esc(d.label)}</option>`).join("");
    sel.onchange = () => { P.sel = sel.value || null; renderProvincias(); };
  }
  sel.value = P.sel || "";
  const ext = Math.max(0.3, d3.max(its.list, d => Math.abs(d.v)));
  const neg = its.list.filter(d => d.v < -0.05).length, pos = its.list.filter(d => d.v > 0.05).length;
  const empLast = last(ser("empleo", "modalidad", "Privado"));
  $("#p-ins").textContent = `En ${ml(k)}, el empleo privado registrado ${cmpTxt(k)} cayó en ${neg} provincias y creció en ${pos}. La mayor suba fue en ${its.list[0].label} (${pctS(its.list[0].v)}) y la mayor caída en ${its.list[its.list.length - 1].label} (${pctS(its.list[its.list.length - 1].v)}).`;
  // ficha
  const s = P.sel && its.list.find(d => d.key === P.sel);
  const card = $("#p-card");
  if (s) {
    const m = ser("empleo", "provincia", s.key), share = s.lvl / its.tot.v * 100;
    const cm = (a, b) => m.has(a) && m.has(b) ? pctS((m.get(a) / m.get(b) - 1) * 100) : "s/d";
    const mx = d3.greatest([...m], d => d[1]);
    card.innerHTML = `<h3>${esc(s.key)}</h3><div class="muted small">${esc(ml(k))}</div><div class="row3">
      <div><b>${milesTxt(s.lvl)}</b>asalariados privados</div><div><b>${cm(k, k - 1)}</b>mensual</div><div><b>${cm(k, k - 12)}</b>interanual</div><div><b>${cm(k, F.base)}</b>desde ${esc(mc(F.base))}</div></div>
      <p style="margin:12px 0 0;font-size:15px">Representa el ${nf1.format(share)}% del empleo privado registrado del país. ${mx[0] === k ? "Está en el máximo de su serie." : `Máximo de la serie: ${milesTxt(mx[1])} en ${mc(mx[0])}.`}</p>`;
    const lines = [{ name: s.key, color: cssv("--now"), values: indexed(m, F.base) }, { name: "Total país", color: "#8a979f", values: indexed(ser("empleo", "provincia", "Total"), F.base) }];
    lines.forEach(x => x.map = new Map(x.values.map(d => [d.k, d.v])));
    $("#p-ser").hidden = false;
    draws.pser = () => lineChart($("#p-ser"), lines, { from: Math.max(first(m), F.base - 24), to: last(m), yRef: 100, vFmt: v => nf1.format(v), mark: F.base, markLabel: "Mes base" });
    draws.pser();
  } else {
    card.innerHTML = `<h3>Elegí una provincia</h3><p style="margin:6px 0 0">Usá el desplegable, tocá el mapa o una fila de la lista para ver su ficha y su evolución.</p>`;
    $("#p-ser").hidden = true; draws.pser = null;
  }
  divRows($("#p-rows"), its.list, { sel: P.sel, what: cmpTxt(k), max: ext * 1.05, dec: F.mode === "mes" ? 2 : 1, onClick: p => { P.sel = P.sel === p ? null : p; renderProvincias(); } });
  draws.pmap = () => {
    const el = $("#p-map"), W = el.clientWidth, H = el.clientHeight; if (!W) return;
    const proj = d3.geoMercator().fitExtent([[6, 6], [W - 6, H - 6]], PGEO), path = d3.geoPath(proj);
    const by = new Map(its.list.map(d => [d.key, d]));
    const svg = d3.create("svg").attr("viewBox", `0 0 ${W} ${H}`);
    PGEO.features.forEach(f => {
      const d = by.get(f.properties.name);
      const p = svg.append("path").attr("d", path(f)).attr("fill", d ? divColor(d.v, ext) : "var(--bg2)").attr("class", f.properties.name === P.sel ? "sel" : "").attr("tabindex", 0)
        .attr("aria-label", d ? `${d.label}: ${pctS(d.v)}` : f.properties.name).node();
      if (d) bindTip(p, () => `<div>${esc(d.label)}</div><div><b>${pctS(d.v, F.mode === "mes" ? 2 : 1)}</b> ${esc(cmpTxt(k))}</div><div style="opacity:.85">${esc(d.sub)} puestos</div>`);
      p.addEventListener("click", () => { P.sel = P.sel === f.properties.name ? null : f.properties.name; renderProvincias(); });
      p.addEventListener("keydown", e => { if (e.key === "Enter") p.dispatchEvent(new Event("click")); });
    });
    const sp = svg.selectAll("path.sel").raise();
    el.replaceChildren(svg.node());
  };
  draws.pmap();
  $("#p-lg").innerHTML = `<span>${pctS(-ext)}</span><span class="bar" style="background:linear-gradient(90deg,${[-1, -.5, 0, .5, 1].map(t => divColor(t * ext, ext)).join(",")})"></span><span>${pctS(ext)}</span>`;
  $("#p-note").textContent = `Variación ${F.mode === "base" ? "desde " + mc(F.base) : F.mode === "mes" ? "mensual" : "interanual"} del empleo asalariado registrado del sector privado, sin estacionalidad.${k < empLast && F.latest ? ` Los datos por provincia llegan hasta ${ml(k)}.` : ""} Fuente: EDIL en base a SIPA.`;
  $("#p-csv").onclick = () => download("empleo_por_provincia.csv", "#p-toast", toCSV(["provincia", "miles_" + pfrom(k), "variacion_abs_miles", "variacion_pct"], its.list.map(d => [d.key, d.lvl, d.abs, d.v])));
}

/* ============================ SALARIOS ============================ */
const W = { pre: "base" };
function renderSalarios() {
  const SS = [
    { id: "sipa", name: "Remuneración real promedio SIPA (privados)", short: "Salario SIPA", m: ser("remuneracion", "sipa", "Promedio real"), fmt: pesos, icon: "sipa", prel: kk => isPrelim("remuneracion", "Promedio real", kk) },
    { id: "isp", name: "Índice de salarios privados registrados (INDEC)", short: "Índice privados", m: ser("indice_salarios_real", "indec", "Privado"), fmt: v => nf1.format(v), icon: "indec" },
    { id: "isg", name: "Índice de salarios públicos (INDEC)", short: "Índice públicos", m: ser("indice_salarios_real", "indec", "Público"), fmt: v => nf1.format(v), icon: "publico" },
    { id: "smvm", name: "Salario mínimo, vital y móvil real", short: "Salario mínimo", m: ser("smvm", "smvm", "Real"), fmt: pesos, icon: "smvm" }
  ];
  const cols = COLS();
  $("#w-kpis").innerHTML = SS.map(s => { const kk = refFor(s.m), c = change(s.m, kk);
    return `<div class="stat"><div class="l">${ic(s.icon)}${esc(s.short)}</div><div class="v">${c ? pctS(c.pct) : "s/d"}</div><div class="d">${esc(cmpTxt(kk))}. Dato de ${esc(mc(kk))}${s.prel?.(kk) ? PRELIM : ""}</div></div>`; }).join("");
  const u = D.find(r => r.indicador === "remuneracion" && r.categoria === "Promedio real")?.unidad || "";
  $("#w-kpi-note").textContent = `Variaciones reales (descontada la inflación). Salario SIPA y salario mínimo en ${u.replace("pesos de ", "pesos constantes de ")}. Fuente: EDIL en base a SIPA, INDEC y Consejo del Salario.`;
  const lines = SS.map((s, i) => ({ name: s.name, short: s.short, color: cols[i], values: indexed(s.m, F.base).filter(d => d.k <= (F.latest ? 1e9 : F.ref)), prelim: s.prel }));
  lines.forEach(s => s.map = new Map(s.values.map(d => [d.k, d.v])));
  const kmax = d3.max(lines, s => last(s.map) || 0), kmin = key("2015-10");
  segmented($("#w-pre"), [{ v: "base", l: "Desde el mes base" }, { v: "5a", l: "Últimos 5 años" }, { v: "all", l: "Desde 2015" }], W.pre, v => { W.pre = v; renderSalarios(); });
  const from = W.pre === "base" ? Math.max(kmin, F.base - 6) : W.pre === "5a" ? kmax - 60 : kmin;
  $("#w-t").textContent = `Cuánto cambió el poder de compra desde ${mc(F.base)}`;
  $("#w-sub").textContent = `Índice: ${mc(F.base)} = 100.`;
  $("#w-lg").innerHTML = lines.map(s => `<span><i class="ln" style="background:${s.color}"></i>${esc(s.name)}</span>`).join("");
  draws.w = () => lineChart($("#w-chart"), lines, { from, to: kmax, yRef: 100, endLabels: true, vFmt: v => nf1.format(v), mark: F.base, markLabel: "Mes base" });
  draws.w();
  $("#w-csv").onclick = () => download("salarios_reales.csv", "#w-toast", toCSV(["periodo", ...SS.map(s => s.id)], d3.range(kmin, kmax + 1).map(k => [pfrom(k), ...SS.map(s => s.m.get(k) ?? "")])));
  $("#w-png").onclick = () => savePng($("#w-capture"), "salarios_reales.png", "#w-toast");
  // SMVM largo
  const sm = ser("smvm", "smvm", "Real"), smn = ser("smvm", "smvm", "Nominal"), kL = last(sm);
  const mx = d3.greatest([...sm], d => d[1]);
  const minSince = [...sm].filter(([k2, v]) => v <= sm.get(kL) && k2 < kL).sort((a, b) => b[0] - a[0])[0];
  const us = D.find(r => r.indicador === "smvm" && r.categoria === "Real")?.unidad || "pesos constantes";
  $("#sm-sub").textContent = `Salario mínimo en ${us}.`;
  draws.sm = () => lineChart($("#w-smvm"), [{ name: "Salario mínimo real", color: cssv("--prev"), values: toVals(sm) }], { from: first(sm), to: kL, zero: true, yW: 64,
    yFmt: v => v >= 1e6 ? "$" + nf1.format(v / 1e6) + " M" : "$" + nf0.format(v / 1e3) + " mil", vFmt: pesos,
    ann: [{ k: mx[0], v: mx[1], text: `Máximo: ${mc(mx[0])}`, dir: "up" }] });
  draws.sm();
  $("#sm-note").textContent = `En ${ml(kL)}: ${pesos(sm.get(kL))}, ${nf1.format((1 - sm.get(kL) / mx[1]) * 100)}% por debajo del máximo de ${ml(mx[0])}${minSince ? ` y el valor más bajo desde ${ml(minSince[0])}` : ""}. Fuente: EDIL en base a Consejo del Salario e INDEC.`;
  const ksn = d3.range(last(smn) - 12, last(smn) + 1).reverse();
  table($("#w-smvm-tb"), ["Mes", "Mensual", "Por hora", "Real (variación mensual)"], ksn.map(k => [mc(k), pesos(smn.get(k)), "$" + nf0.format(smn.get(k) / 200), sm.has(k - 1) ? pctS((sm.get(k) / sm.get(k - 1) - 1) * 100) : ""]), [1, 2, 3]);
}

/* ============================ ROUTER ============================ */
const VIEWS = { inicio: renderInicio, empleo: renderEmpleo, ramas: renderRamas, provincias: renderProvincias, salarios: renderSalarios, metodologia: () => {} };
const draws = {};
let current = null;
function refresh() { renderStrips(); VIEWS[current]?.(); }
function route() {
  let h = location.hash.slice(1) || "inicio";
  if (!VIEWS[h]) h = "inicio";
  document.querySelectorAll(".view").forEach(v => v.classList.toggle("on", v.id === "v-" + h));
  document.querySelectorAll("nav.sec a").forEach(a => a.dataset.v === h ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  hideTip();
  if (current !== h) window.scrollTo({ top: 0 });
  current = h;
  refresh();
  const navA = document.querySelector(`nav.sec a[data-v="${h}"]`); navA && navA.scrollIntoView({ block: "nearest", inline: "nearest" });
}
let rsT;
new ResizeObserver(() => { clearTimeout(rsT); rsT = setTimeout(() => Object.values(draws).forEach(f => { try { f && f(); } catch (e) {} }), 150); }).observe(document.body);
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => route());
new MutationObserver(() => route()).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
window.addEventListener("hashchange", route);
document.addEventListener("scroll", hideTip, { passive: true });
$("#m-csv").addEventListener("click", async e => { if (!DL) return; e.preventDefault(); saveBlob("formal.csv", await (await fetch("data/formal.csv")).blob()); });

/* ============================ CARGA ============================ */
let D = [];
d3.text("data/formal.csv").then(t => {
  D = d3.dsvFormat(";").parse(t.replace(/^﻿/, ""));
  for (const r of D) {
    const id = `${r.indicador}|${r.serie}|${r.categoria}`;
    if (!S.has(id)) S.set(id, new Map());
    S.get(id).set(key(r.periodo), +r.valor);
  }
  KEMP = [...ser("empleo", "modalidad", "Asalariados").keys()].sort((a, b) => a - b);
  F.ref = last(ser("empleo", "modalidad", "Asalariados"));
  route();
}).catch(err => {
  document.querySelector("main").insertAdjacentHTML("afterbegin", `<div class="wrap loading">No se pudieron cargar los datos (${esc(err.message)}). Si abriste el archivo directamente desde la computadora, usá un servidor local o la versión publicada.</div>`);
});
}
