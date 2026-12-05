/* EDIL Datos: tablero de informalidad laboral. Lee data/*.csv y assets/config.js. */
{
const C = window.EDIL_CONFIG;
const $ = s => document.querySelector(s);
const nf1 = new Intl.NumberFormat("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const nf0 = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
const pct = v => v == null || isNaN(v) ? "s/d" : nf1.format(v) + "%";
const pp = v => (v > 0.04 ? "+" : v < -0.04 ? "−" : "") + nf1.format(Math.abs(v)) + " p.p.";
const per = p => p.slice(5) + "T " + p.slice(0, 4);
const ORD = ["primer", "segundo", "tercer", "cuarto"];
const perLong = p => `${ORD[+p.slice(5) - 1]} trimestre de ${p.slice(0, 4)}`;
const pkey = p => +p.slice(0, 4) * 4 + +p.slice(5) - 1;
const pfrom = k => `${Math.floor(k / 4)}T${(k % 4) + 1}`;
const people = v => v >= 1e6 ? nf1.format(v / 1e6) + " millones" : v >= 1e3 ? nf0.format(v / 1e3) + " mil" : nf0.format(v);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const norm = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const isNarrow = () => window.innerWidth < 600;
const PG = C.periodos.general, PR = C.periodos.grupos;

let D = [], AG = [], GEO = null;
const get = (ind, v, cat, p, sub = "") => D.find(r => r.indicador === ind && r.variable === v && r.categoria === cat && r.periodo === p && r.subgrupo === sub)?.valor;
const dimById = id => C.dimensiones.find(d => d.id === id);
const short = (dim, cat) => dim?.cortos?.[cat] || cat;
const periodsOf = dim => dim?.general ? PG : PR;
const ic = n => n ? `<svg class="ic" aria-hidden="true"><use href="#i-${n}"/></svg>` : "";
const iconOf = (dim, cat) => dim?.iconos?.[cat];
const notaOf = (ind, v, cat, p, sub = "") => D.find(r => r.indicador === ind && r.variable === v && r.categoria === cat && r.periodo === p && r.subgrupo === sub)?.nota || "";
const isIlu = (ind, v, p) => D.some(r => r.indicador === ind && r.variable === v && r.periodo === p && /ILUSTRATIVO/.test(r.nota));
const ILU = `<span class="ilu">Dato provisorio ilustrativo</span>`;
const inkOn = c => { const x = d3.rgb(c); return (0.299 * x.r + 0.587 * x.g + 0.114 * x.b) > 150 ? "#13232d" : "#ffffff"; };
const pdif = v => (v >= 0 ? "+" : "−") + people(Math.abs(v));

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
const tipRow = (lab, it, o) => {
  let h = `<div>${esc(lab)}</div>`;
  if (o.mode === "db") {
    const f = o.fmt || pct, df = o.dfmt || pp;
    h += `<div class="k"><i style="background:var(--now)"></i><b>${f(it.cur)}</b>&nbsp;${esc(per(o.pNow))}</div>`;
    if (it.prev != null) h += `<div class="k"><i style="background:var(--prev)"></i>${f(it.prev)}&nbsp;${esc(per(o.pPrev))}${o.prevIlu ? " (provisorio)" : ""}</div><div>Cambio: <b style="font-size:14px">${df(it.cur - it.prev)}</b></div>`;
  } else h += `<div><b>${o.fmt(it.cur)}</b></div>`;
  if (it.extra) h += `<div style="opacity:.8">${esc(it.extra)}</div>`;
  return h;
};

/* ---------- row charts: dumbbell (db) or bars ---------- */
function rowsChart(el, items, o) {
  o = Object.assign({ mode: "db", fmt: pct, dfmt: pp, unit: "%" }, o);
  const vals = items.flatMap(d => [d.cur, d.prev]).filter(v => v != null);
  const max = o.max || d3.nice(0, d3.max(vals.concat(o.ref ? [o.ref.v] : [])) * 1.04, 5)[1];
  const X = v => (v / max * 100).toFixed(2) + "%";
  const ticks = d3.ticks(0, max, isNarrow() ? 3 : 5);
  const grid = ticks.map(t => `<span class="grid" style="left:${X(t)}"></span>`).join("");
  const refl = o.ref ? `<span class="grid" style="left:${X(o.ref.v)};top:-8px;bottom:-8px;background:var(--ink);opacity:.5;width:1.5px"></span>` : "";
  let h = "";
  if (o.ref) h += `<div class="axis"><div></div><div class="ticks"><span class="reflab" style="left:${X(o.ref.v)}">${esc(o.ref.label)}</span></div><div></div></div>`;
  h += items.map((d, i) => {
    let tr;
    if (o.mode === "db") {
      const a = d.prev ?? d.cur, b = d.cur;
      tr = `<span class="seg-l" style="left:${X(Math.min(a, b))};width:${((Math.abs(b - a)) / max * 100).toFixed(2)}%"></span>` +
        (d.prev != null ? `<span class="dot p" style="left:${X(d.prev)}"></span>` : "") + `<span class="dot" style="left:${X(d.cur)}"></span>`;
    } else tr = `<span class="bar ${d.hl ? "hl" : d.mute ? "mute" : ""}" style="width:${X(d.cur)}"></span>`;
    const sub = o.mode === "db" && d.prev != null ? `<small>${o.dfmt(d.cur - d.prev)}</small>` : d.sub ? `<small>${esc(d.sub)}</small>` : "";
    const lab = `${ic(d.icon)}${esc(d.label)}${d.dim ? `<small style="display:block;color:var(--ink2);font-size:12px">${esc(d.dim)}</small>` : ""}`;
    return `<div class="row${o.sel === d.key ? " sel" : ""}" tabindex="0" data-i="${i}"><div class="lab">${lab}</div><div class="track">${grid}${refl}${tr}</div><div class="val">${o.fmt(d.cur)}${sub}</div></div>`;
  }).join("");
  h += `<div class="axis"><div></div><div class="ticks">${ticks.map(t => `<span style="left:${X(t)}">${o.unit === "%" ? nf0.format(t) + "%" : t >= 1e6 ? nf1.format(t / 1e6) + " M" : t > 0 ? nf0.format(t / 1e3) + " mil" : "0"}</span>`).join("")}</div><div></div></div>`;
  el.innerHTML = h;
  el.querySelectorAll(".row").forEach(r => {
    const it = items[+r.dataset.i];
    r.setAttribute("aria-label", tipRow(it.label, it, o).replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim());
    bindTip(r, () => tipRow(it.label, it, o));
    if (o.onHover) { r.addEventListener("pointerenter", () => o.onHover(it.key)); r.addEventListener("pointerleave", () => o.onHover(null)); }
    if (o.onClick) r.addEventListener("click", () => o.onClick(it.key));
  });
}

/* ---------- line chart ---------- */
function lineChart(el, series, o) {
  const W = el.clientWidth, H = el.clientHeight; if (!W) return;
  const narrow = W < 520;
  const m = { t: 18, r: o.endLabels && !narrow ? 112 : 16, b: 30, l: 40 };
  const keys = d3.range(o.from, o.to + 1);
  const all = series.flatMap(s => s.values.filter(d => d.k >= o.from && d.k <= o.to).map(d => d.v));
  const [lo, hi] = d3.extent(all);
  const y = d3.scaleLinear().domain([Math.max(0, Math.floor((lo - 3) / 5) * 5), Math.ceil((hi + 3) / 5) * 5]).range([H - m.b, m.t]);
  const x = d3.scaleLinear().domain([o.from, o.to]).range([m.l, W - m.r]);
  const svg = d3.create("svg").attr("viewBox", `0 0 ${W} ${H}`);
  const g = svg.append("g").attr("class", "gl");
  y.ticks(narrow ? 4 : 6).forEach(t => {
    g.append("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y(t)).attr("y2", y(t));
    g.append("text").attr("x", m.l - 8).attr("y", y(t) + 4).attr("text-anchor", "end").text(nf0.format(t) + "%");
  });
  const span = o.to - o.from;
  const pxPer = (W - m.l - m.r) / Math.max(1, span);
  if (span <= 12) {
    const every = Math.ceil(58 / pxPer);
    keys.filter(k => (o.to - k) % every === 0).forEach(k => g.append("text").attr("x", x(k)).attr("y", H - 8).attr("text-anchor", "middle").text(per(pfrom(k))));
  } else {
    const ys = [1, 2, 4, 5, 10].find(n => n * 4 * pxPer >= 40) || 10;
    keys.filter(k => k % 4 === 0 && Math.floor(k / 4) % ys === 0).forEach(k => g.append("text").attr("x", x(k)).attr("y", H - 8).attr("text-anchor", "middle").text(Math.floor(k / 4)));
  }
  for (const s of series) {
    const map = new Map(s.values.map(d => [d.k, d.v]));
    const pts = keys.map(k => ({ k, v: map.get(k) }));
    svg.append("path").attr("fill", "none").attr("stroke", s.color).attr("stroke-width", 2.25).attr("stroke-linejoin", "round").attr("stroke-linecap", "round")
      .attr("d", d3.line().defined(d => d.v != null).x(d => x(d.k)).y(d => y(d.v))(pts));
    const last = [...pts].reverse().find(d => d.v != null);
    if (last) {
      svg.append("circle").attr("cx", x(last.k)).attr("cy", y(last.v)).attr("r", 4.5).attr("fill", s.color).attr("stroke", "var(--bg)").attr("stroke-width", 2);
      if (o.endLabels && !narrow) svg.append("text").attr("x", x(last.k) + 9).attr("y", y(last.v) + 4).attr("style", "fill:var(--ink);font-weight:700;font-size:13px").text(`${s.name} ${pct(last.v)}`);
    }
  }
  (o.ann || []).filter(a => a.k >= o.from && a.k <= o.to).forEach(a => {
    const an = svg.append("g").attr("class", "ann");
    an.append("line").attr("x1", x(a.k)).attr("x2", x(a.k)).attr("y1", y(a.v) + 8).attr("y2", y(a.v) + 30);
    an.append("text").attr("x", x(a.k)).attr("y", y(a.v) + 44).attr("text-anchor", "middle").text(a.text);
  });
  const cross = svg.append("line").attr("stroke", "var(--ink2)").attr("y1", m.t).attr("y2", H - m.b).style("opacity", 0);
  const dots = series.map(s => svg.append("circle").attr("r", 5).attr("fill", s.color).attr("stroke", "var(--bg)").attr("stroke-width", 2).style("opacity", 0));
  const hit = svg.append("rect").attr("x", m.l).attr("y", m.t).attr("width", W - m.l - m.r).attr("height", H - m.t - m.b).attr("fill", "transparent").attr("tabindex", 0)
    .attr("aria-label", "Gráfico de líneas. Usá las flechas para recorrer los trimestres.");
  let cur = o.to;
  const show = (k, cx, cy) => {
    cur = k;
    const vals = series.map(s => s.values.find(d => d.k === k)?.v);
    cross.attr("x1", x(k)).attr("x2", x(k)).style("opacity", .6);
    dots.forEach((d, i) => vals[i] != null ? d.attr("cx", x(k)).attr("cy", y(vals[i])).style("opacity", 1) : d.style("opacity", 0));
    const r = el.getBoundingClientRect();
    showTip(`<div>${per(pfrom(k))}</div>` + series.map((s, i) => `<div class="k"><i style="background:${s.color}"></i><b>${vals[i] == null ? "s/d" : pct(vals[i])}</b>&nbsp;${esc(s.name)}</div>`).join(""),
      cx ?? r.left + x(k) * r.width / W, cy ?? r.top + m.t);
  };
  hit.on("pointermove", e => { const [px] = d3.pointer(e); show(Math.max(o.from, Math.min(o.to, Math.round(x.invert(px)))), e.clientX, e.clientY); })
    .on("pointerleave blur", () => { cross.style("opacity", 0); dots.forEach(d => d.style("opacity", 0)); hideTip(); })
    .on("focus", () => show(cur))
    .on("keydown", e => { if (e.key === "ArrowLeft") { e.preventDefault(); show(Math.max(o.from, cur - 1)); } if (e.key === "ArrowRight") { e.preventDefault(); show(Math.min(o.to, cur + 1)); } });
  el.replaceChildren(svg.node());
}

/* ---------- utilities ---------- */
function toast(id, msg) { const t = $(id); t.textContent = msg; clearTimeout(t._t); t._t = setTimeout(() => t.textContent = "", 4000); }
/* Descargas: en GitHub Pages usan un enlace común; dentro del visor de Claude, su función de descargas. */
let DL = null;
try { window.claude?.use?.("downloads").then(d => { DL = d; }).catch(() => {}); } catch (e) {}
async function saveBlob(name, blob, tid) {
  if (DL) {
    try { await DL.save({ filename: name, data: blob }); }
    catch (e) { if (e?.code !== "declined" && tid) toast(tid, "No se pudo descargar el archivo en esta vista."); }
    return;
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const download = (name, tid, text) => saveBlob(name, new Blob(["\ufeff" + text], { type: "text/csv;charset=utf-8" }), tid);
const toCSV = (cols, rows) => [cols.join(";"), ...rows.map(r => r.map(v => typeof v === "number" ? String(v).replace(".", ",") : `"${String(v ?? "").replace(/"/g, '""')}"`).join(";"))].join("\n");
async function savePng(node, name, tid) {
  try {
    const url = await htmlToImage.toPng(node, { pixelRatio: 2, backgroundColor: getComputedStyle(document.body).backgroundColor });
    await saveBlob(name, await (await fetch(url)).blob(), tid);
  } catch (e) { toast(tid, "No se pudo generar la imagen en este navegador."); }
}
function segmented(el, opts, value, onChange) {
  el.innerHTML = opts.map(o => `<button type="button" data-v="${esc(o.v)}" aria-pressed="${o.v === value}" ${o.off ? "disabled" : ""}>${esc(o.l)}</button>`).join("");
  el.querySelectorAll("button").forEach(b => b.addEventListener("click", () => onChange(b.dataset.v)));
}
function table(el, cols, rows, numCols) {
  el.innerHTML = `<table class="stack"><thead><tr>${cols.map((c, i) => `<th${numCols.includes(i) ? ' class="n"' : ""}>${esc(c)}</th>`).join("")}</tr></thead><tbody>` +
    rows.map(r => `<tr>${r.map((v, i) => `<td${numCols.includes(i) ? ' class="n"' : ""} data-l="${esc(cols[i])}">${esc(v)}</td>`).join("")}</tr>`).join("") + "</tbody></table>";
}
document.querySelectorAll(".pl-prev").forEach(e => e.textContent = per(PR.anterior));
document.querySelectorAll(".pl-now").forEach(e => e.textContent = per(PR.actual));

/* ============================ INICIO ============================ */
function renderInicio() {
  const tot = get("incidencia", "categ_ocupacional", "Total", PG.actual), tot0 = get("incidencia", "categ_ocupacional", "Total", PG.anterior);
  const n = Math.round(tot);
  $("#t-inicio").textContent = `En el ${perLong(PG.actual)}, ${n} de cada 100 personas ocupadas trabajaban en la informalidad`;
  $("#h-kick").textContent = `${C.informe.titulo}, ${C.informe.edicion}`;
  $("#h-big").textContent = pct(tot);
  const dlt = tot - tot0;
  $("#h-delta").textContent = `${nf1.format(Math.abs(dlt))} puntos ${dlt >= 0 ? "más" : "menos"} que en el ${per(PG.anterior)}`;
  $("#pc-b").textContent = `${n} informales`;
  $("#pills").setAttribute("aria-label", `Gráfico de 100 pastillas: ${n} representan a personas ocupadas en la informalidad`);
  $("#pills").innerHTML = d3.range(100).map(i => `<i class="${i < n ? "f" : ""}" style="animation-delay:${(i < n ? i * 12 : 0)}ms"></i>`).join("");
  ["#h-pdf", "#f-pdf"].forEach(s => $(s).href = C.informe.pdf);

  const k = (lab, cat, icon) => {
    const a = get("incidencia", "categ_ocupacional", cat, PG.actual), b = get("incidencia", "categ_ocupacional", cat, PG.anterior);
    return `<div class="stat"><div class="l">${ic(icon)}${esc(lab)}</div><div class="v">${pct(a)}</div><div class="d"><b>${pp(a - b)}</b> en un año</div></div>`;
  };
  const inf = get("informales", "categ_ocupacional", "Total", PG.actual), dInf = get("variacion_informales", "categ_ocupacional", "Total", PG.actual);
  $("#kpis").innerHTML = k("Asalariados", "Asalariado", "asal") + k("Cuenta propia", "Cuenta propia", "cp") + k("Patrones", "Patrón", "patron") +
    `<div class="stat"><div class="l">${ic("personas")}Personas en la informalidad</div><div class="v">${people(inf)}</div><div class="d"><b>${pdif(dInf)}</b> en un año</div></div>`;
  $("#kpi-note").textContent = `Tasas de informalidad del ${perLong(PG.actual)} y variación respecto del ${per(PG.anterior)}. Personas: total de los aglomerados urbanos relevados. Fuente: EDIL en base a EPH-INDEC.`;

  // evolución reciente
  const sers = serieData();
  const from = d3.min(sers.tot[0].values, d => d.k);
  const col = cssv("--now"), col2 = cssv("--prev");
  const S = [{ name: "Total", color: col, values: sers.tot[0].values }, { name: "Asalariados", color: col2, values: sers.asal.values.filter(d => d.k >= from) }];
  $("#lg-home").innerHTML = S.map(s => `<span><i class="ln" style="background:${s.color}"></i>${esc(s.name)}</span>`).join("");
  draws.home = () => lineChart($("#f-home"), S, { from, to: d3.max(S[0].values, d => d.k), endLabels: true });
  draws.home();

  // cascada: aporte de cada categoría a la variación de personas informales
  const cats = [["Asalariado", "Asalariados", "asal"], ["Patrón", "Patrones", "patron"], ["Cuenta propia", "Cuenta propia", "cp"]]
    .map(([c, l, i]) => ({ l, i, v: get("variacion_informales", "categ_ocupacional", c, PG.actual) })).filter(d => d.v != null);
  let acc = 0;
  const steps = cats.map(d => { const s0 = acc; acc += d.v; return { ...d, a: s0, b: acc }; });
  steps.push({ l: "Total", i: "personas", v: dInf, a: 0, b: dInf, tot: true });
  const lo = Math.min(0, ...steps.map(d => Math.min(d.a, d.b))), hi = Math.max(...steps.map(d => Math.max(d.a, d.b))) * 1.15;
  const Y = v => ((v - lo) / (hi - lo) * 100).toFixed(2) + "%";
  $("#wf-t").textContent = `De dónde ${dInf >= 0 ? "salen" : "se van"} las ${people(Math.abs(dInf))} personas informales ${dInf >= 0 ? "más" : "menos"}`;
  $("#wf-sub").textContent = `Variación de la cantidad de personas informales entre el ${per(PG.anterior)} y el ${per(PG.actual)}, por categoría ocupacional.`;
  $("#f-wf").style.setProperty("--n", steps.length); $("#f-wfl").style.setProperty("--n", steps.length);
  $("#f-wf").innerHTML = steps.map((d, i) => {
    const lowv = Math.min(d.a, d.b), hiv = Math.max(d.a, d.b);
    const link = i < steps.length - 1 && !d.tot ? `<span class="lk" style="bottom:${Y(d.b)};left:88%;width:calc(24% + 14px)"></span>` : "";
    return `<div class="col" tabindex="0" data-i="${i}"><span class="b${d.tot ? " tot" : d.v < 0 ? " neg" : ""}" style="bottom:${Y(lowv)};height:max(3px,${((hiv - lowv) / (hi - lo) * 100).toFixed(2)}%)"></span>` +
      `<span class="v" style="bottom:calc(${Y(hiv)} + 6px)">${pdif(d.v)}</span>${link}</div>`;
  }).join("");
  $("#f-wfl").innerHTML = steps.map(d => `<div>${ic(d.i)}${esc(d.l)}</div>`).join("");
  $("#f-wf").querySelectorAll(".col").forEach(c => { const d = steps[+c.dataset.i]; c.setAttribute("aria-label", `${d.l}: ${pdif(d.v)} personas informales`);
    bindTip(c, () => `<div>${esc(d.l)}</div><div><b>${pdif(d.v)}</b> personas informales</div>${d.tot ? "" : `<div style="opacity:.8">${nf0.format(Math.abs(d.v / dInf * 100))}% de la variación total</div>`}`); });
  const big = d3.greatest(cats, d => d.v);
  $("#wf-note").textContent = big ? `${big.l} explica ${nf0.format(big.v / dInf * 100)}% del aumento. Fuente: EDIL en base a EPH-INDEC.` : "";

  // composición: quiénes son las personas informales
  const CAT4 = [cssv("--now"), cssv("--coral"), cssv("--teal"), cssv("--prev")];
  $("#comp-sub").textContent = `Cómo se reparte el total de personas ocupadas en la informalidad según cada característica, ${perLong(PR.actual)}.`;
  $("#f-comp").innerHTML = C.composicion_inicio.map(id => {
    const dim = dimById(id); if (!dim) return "";
    let its = dim.orden.map(c => ({ c, l: short(dim, c), v: get("composicion_informales", id, c, PR.actual) })).filter(d => d.v != null);
    const many = its.length > 4;
    if (many) its = its.sort((a, b) => b.v - a.v);
    const ramp = d3.quantize(d3.interpolateRgb("#0f4469", "#b9d6e8"), its.length);
    its.forEach((d, i) => d.col = many ? ramp[i] : CAT4[i]);
    const bar = its.map(d => `<span tabindex="0" data-t="${esc(d.l)}" data-v="${d.v}" style="flex:${d.v} 1 0;background:${d.col};color:${inkOn(d.col)}">${d.v >= (many ? 9 : 7) ? nf0.format(d.v) + "%" : ""}</span>`).join("");
    const leg = its.map(d => `<span><i style="background:${d.col}"></i>${esc(d.l)}<b>${nf0.format(d.v)}%</b></span>`).join("");
    return `<div><h3>${esc(dim.nombre)}</h3><div class="cbar" role="img" aria-label="${esc(dim.nombre + ": " + its.map(d => d.l + " " + pct(d.v)).join(", "))}">${bar}</div><div class="cleg">${leg}</div></div>`;
  }).join("");
  $("#f-comp").querySelectorAll(".cbar span").forEach(s => bindTip(s, () => `<div>${esc(s.dataset.t)}</div><div><b>${pct(+s.dataset.v)}</b> de las personas informales</div>`));

  // donde más subió
  const items = [];
  C.dimensiones.filter(d => !d.general).forEach(dim => dim.orden.forEach(cat => {
    const a = get("incidencia", dim.id, cat, PR.actual), b = get("incidencia", dim.id, cat, PR.anterior);
    if (a != null && b != null) items.push({ key: dim.id + cat, label: short(dim, cat), dim: dim.nombre, icon: iconOf(dim, cat), cur: a, prev: b });
  }));
  items.sort((p, q) => (q.cur - q.prev) - (p.cur - p.prev));
  $("#up-sub").textContent = `Grupos con mayor aumento de la tasa de informalidad, ${per(PR.actual)} frente a ${per(PR.anterior)}.`;
  rowsChart($("#f-up"), items.slice(0, 6), { pNow: PR.actual, pPrev: PR.anterior });
}

/* ============================ EXPLORAR ============================ */
const X = { dim: C.dimensiones[0].id, ind: "inc", ord: "nat", view: "rows", cruce: C.cruces[0].id };
function exploreItems() {
  const dim = dimById(X.dim), P = periodsOf(dim);
  return dim.orden.map(cat => ({
    key: cat, label: short(dim, cat), icon: iconOf(dim, cat),
    inc: get("incidencia", dim.id, cat, P.actual), prev: get("incidencia", dim.id, cat, P.anterior),
    comp: get("composicion_informales", dim.id, cat, P.actual), comp0: get("composicion_informales", dim.id, cat, P.anterior),
    pers: get("informales", dim.id, cat, P.actual), pers0: get("informales", dim.id, cat, P.anterior),
    ocup: get("ocupados", dim.id, cat, P.actual)
  }));
}
function renderExplorar() {
  const sel = $("#x-dim");
  if (!sel.options.length) {
    sel.innerHTML = C.dimensiones.map(d => `<option value="${esc(d.id)}">${esc(d.nombre)}</option>`).join("");
    sel.addEventListener("change", () => { location.hash = "explorar-" + sel.value; });
  }
  sel.value = X.dim;
  const dim = dimById(X.dim), P = periodsOf(dim);
  let its = exploreItems();
  const hasPers = its.some(d => d.pers != null), hasComp = its.some(d => d.comp != null);
  if (X.ind === "pers" && !hasPers) X.ind = "inc";
  if (X.ind === "comp" && !hasComp) X.ind = "inc";
  const bubbles = X.view === "bub" && hasComp;
  segmented($("#x-ind"), [{ v: "inc", l: "Tasa de informalidad" }, { v: "comp", l: "Peso en la informalidad", off: !hasComp || bubbles }, { v: "pers", l: "Personas", off: !hasPers || bubbles }], bubbles ? "" : X.ind, v => { X.ind = v; renderExplorar(); });
  segmented($("#x-ord"), [{ v: "nat", l: "Por categoría" }, { v: "val", l: "Mayor valor" }, { v: "chg", l: "Mayor cambio" }].map(o => ({ ...o, off: bubbles })), bubbles ? "" : X.ord, v => { X.ord = v; renderExplorar(); });
  segmented($("#x-view"), [{ v: "rows", l: "Comparación" }, { v: "bub", l: "Tasa y peso", off: !hasComp }], bubbles ? "bub" : "rows", v => { X.view = v; renderExplorar(); });

  const cur = d => X.ind === "inc" ? d.inc : X.ind === "comp" ? d.comp : d.pers;
  const prv = d => X.ind === "inc" ? d.prev : X.ind === "comp" ? d.comp0 : d.pers0;
  if (X.ord === "val") its = [...its].sort((a, b) => cur(b) - cur(a));
  if (X.ord === "chg") its = [...its].sort((a, b) => (cur(b) - (prv(b) ?? cur(b))) - (cur(a) - (prv(a) ?? cur(a))));
  const refv = dim.referencia === "asalariados" ? get("incidencia", "categ_ocupacional", "Asalariado", P.actual) : get("incidencia", "categ_ocupacional", "Total", P.actual);
  const reflab = (dim.referencia === "asalariados" ? "Total asalariados " : "Total ") + pct(refv);
  const indName = { inc: "incidencia", comp: "composicion_informales", pers: "informales" }[X.ind];
  const prevIlu = X.ind !== "inc" && isIlu(indName, dim.id, P.anterior);
  const top = d3.greatest(its, cur), bot = d3.least(its, cur);
  const withPrev = its.filter(d => prv(d) != null), up = d3.greatest(withPrev, d => cur(d) - prv(d));
  $("#x-chart").hidden = bubbles; $("#x-bub").hidden = !bubbles;
  let ins = "";
  const leg = (refTxt) => `<span><i class="prev"></i>${per(P.anterior)}</span><span><i class="now"></i>${per(P.actual)}</span>${refTxt ? `<span><i class="ln" style="background:var(--ink);opacity:.6;width:2px;height:12px;vertical-align:-1px"></i>${esc(refTxt)}</span>` : ""}${prevIlu ? ILU : ""}`;
  if (bubbles) {
    const hi = its.filter(d => d.inc > refv).sort((a, b) => b.comp - a.comp)[0];
    ins = hi ? `${hi.label} combina una tasa de informalidad mayor al promedio (${pct(hi.inc)}) con el mayor peso entre las personas informales (${pct(hi.comp)} del total).` : "";
    $("#x-legend").innerHTML = `<span>Cada círculo es un grupo; su tamaño indica cuántas personas ocupadas tiene.${isNarrow() ? " Tocá un círculo para ver su nombre." : ""}</span>`;
    draws.bub = () => bubbleChart($("#x-bub"), its, refv, reflab);
    draws.bub();
  } else if (X.ind === "inc") {
    ins = `En el ${perLong(P.actual)}, la tasa de informalidad más alta se registró en ${top.label} (${pct(top.inc)}) y la más baja en ${bot.label} (${pct(bot.inc)}).`;
    if (up && up.inc - up.prev > 0.05) ins += ` El mayor aumento frente a un año antes fue en ${up.label} (${pp(up.inc - up.prev)}).`;
    else if (withPrev.length) ins += " Ningún grupo registró aumentos frente a un año antes.";
    $("#x-legend").innerHTML = leg(reflab);
    rowsChart($("#x-chart"), its.map(d => ({ ...d, cur: d.inc })), { pNow: P.actual, pPrev: P.anterior, ref: { v: refv, label: reflab } });
  } else if (X.ind === "comp") {
    ins = `${top.label} concentra la mayor parte de las personas informales: ${pct(top.comp)} del total en el ${perLong(P.actual)}.`;
    $("#x-legend").innerHTML = leg("");
    rowsChart($("#x-chart"), its.map(d => ({ ...d, cur: d.comp, prev: d.comp0 })), { pNow: P.actual, pPrev: P.anterior, prevIlu });
  } else {
    ins = `${top.label} es el grupo con más personas en la informalidad: ${people(top.pers)} en el ${perLong(P.actual)}.`;
    if (up && up.pers - up.pers0 > 0) ins += ` El mayor aumento fue en ${up.label} (${pdif(up.pers - up.pers0)}).`;
    $("#x-legend").innerHTML = leg("");
    rowsChart($("#x-chart"), its.map(d => ({ ...d, cur: d.pers, prev: d.pers0 })), { pNow: P.actual, pPrev: P.anterior, fmt: people, dfmt: pdif, unit: "p", prevIlu });
  }
  $("#x-insight").textContent = ins;
  $("#x-note").textContent = [dim.nota, `Fuente: EDIL en base a EPH-INDEC, ${per(P.actual)}.`, prevIlu ? `Los valores de ${per(P.anterior)} de esta vista son provisorios e ilustrativos.` : "", X.ind === "inc" || bubbles ? "Las variaciones pequeñas pueden no ser estadísticamente significativas." : ""].filter(Boolean).join(" ");
  const cols = ["Grupo", `Tasa ${per(P.anterior)} (%)`, `Tasa ${per(P.actual)} (%)`, "Cambio (p.p.)", `Peso en la informalidad ${per(P.actual)} (%)`, `Personas informales ${per(P.actual)}`];
  const rows = its.map(d => [d.label, d.prev == null ? "" : nf1.format(d.prev), d.inc == null ? "" : nf1.format(d.inc), d.prev == null ? "" : pp(d.inc - d.prev), d.comp == null ? "" : nf1.format(d.comp), d.pers == null ? "" : nf0.format(d.pers)]);
  table($("#x-table"), cols, rows, [1, 2, 3, 4, 5]);
  $("#x-csv").onclick = () => download(`informalidad_${dim.id}.csv`, "#x-toast", toCSV(["grupo", "tasa_" + P.anterior, "tasa_" + P.actual, "cambio_pp", "peso_informalidad_" + P.actual, "personas_informales_" + P.actual],
    its.map(d => [d.label, r2(d.prev), r2(d.inc), d.prev == null ? "" : r2(d.inc - d.prev), r2(d.comp), d.pers ?? ""])));
  $("#x-png").onclick = () => savePng($("#x-capture"), `informalidad_${dim.id}.png`, "#x-toast");
  $("#x-link").onclick = async () => {
    try { await navigator.clipboard.writeText(location.href.split("#")[0] + "#explorar-" + dim.id); toast("#x-toast", "Enlace copiado."); }
    catch (e) { toast("#x-toast", location.href.split("#")[0] + "#explorar-" + dim.id); }
  };
  renderCruces();
}
const r2 = v => v == null ? "" : Math.round(v * 100) / 100;

function bubbleChart(el, its, refv, reflab) {
  const W = el.clientWidth, H = el.clientHeight; if (!W) return;
  const narrow = W < 520, m = { t: 24, r: narrow ? 14 : 30, b: 46, l: 52 };
  const x = d3.scaleLinear().domain([0, d3.nice(0, Math.max(d3.max(its, d => d.inc), refv) * 1.08, 5)[1]]).range([m.l, W - m.r]);
  const y = d3.scaleLinear().domain([0, d3.nice(0, d3.max(its, d => d.comp) * 1.12, 5)[1]]).range([H - m.b, m.t]);
  const hasO = its.every(d => d.ocup != null);
  const r = d3.scaleSqrt().domain([0, d3.max(its, d => d.ocup || 1)]).range([0, narrow ? 26 : 38]);
  const svg = d3.create("svg").attr("viewBox", `0 0 ${W} ${H}`);
  const g = svg.append("g").attr("class", "gl");
  x.ticks(narrow ? 4 : 6).forEach(t => { g.append("line").attr("x1", x(t)).attr("x2", x(t)).attr("y1", m.t).attr("y2", H - m.b); g.append("text").attr("x", x(t)).attr("y", H - m.b + 18).attr("text-anchor", "middle").text(nf0.format(t) + "%"); });
  y.ticks(5).forEach(t => { g.append("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y(t)).attr("y2", y(t)); g.append("text").attr("x", m.l - 8).attr("y", y(t) + 4).attr("text-anchor", "end").text(nf0.format(t) + "%"); });
  svg.append("text").attr("x", (m.l + W - m.r) / 2).attr("y", H - 6).attr("text-anchor", "middle").attr("style", "fill:var(--ink);font-weight:600;font-size:12.5px").text("Tasa de informalidad del grupo →");
  svg.append("text").attr("transform", `translate(14,${(m.t + H - m.b) / 2}) rotate(-90)`).attr("text-anchor", "middle").attr("style", "fill:var(--ink);font-weight:600;font-size:12.5px").text("Peso entre las personas informales →");
  svg.append("line").attr("x1", x(refv)).attr("x2", x(refv)).attr("y1", m.t - 6).attr("y2", H - m.b).attr("stroke", "var(--ink)").attr("stroke-opacity", .5).attr("stroke-width", 1.5);
  svg.append("text").attr("x", x(refv) + 6).attr("y", m.t - 8).attr("style", "fill:var(--ink);font-weight:700;font-size:12px").text(reflab);
  if (!narrow) svg.append("text").attr("class", "q").attr("x", W - m.r).attr("y", m.t + 14).attr("text-anchor", "end").text("Muy informal y con mucho peso");
  const nodes = [...its].filter(d => d.inc != null && d.comp != null).sort((a, b) => (b.ocup || 0) - (a.ocup || 0));
  const labs = [];
  const labelSet = new Set(narrow ? [...nodes].sort((a, b) => b.comp - a.comp).slice(0, 4).map(d => d.key) : nodes.map(d => d.key));
  nodes.forEach(d => {
    const R = hasO ? Math.max(6, r(d.ocup)) : 12, cx = x(d.inc), cy = y(d.comp);
    const c = svg.append("circle").attr("cx", cx).attr("cy", cy).attr("r", R).attr("fill", d.inc > refv ? cssv("--coral") : cssv("--now")).attr("fill-opacity", .78)
      .attr("stroke", "var(--bg)").attr("stroke-width", 2).attr("tabindex", 0).attr("aria-label", `${d.label}: tasa ${pct(d.inc)}, peso ${pct(d.comp)}`).node();
    bindTip(c, () => `<div>${esc(d.label)}</div><div><b>${pct(d.inc)}</b> de informalidad</div><div><b>${pct(d.comp)}</b> de las personas informales</div>${d.pers != null ? `<div style="opacity:.8">${people(d.pers)} personas informales</div>` : ""}`);
    if (!labelSet.has(d.key)) return;
    const txt = narrow && d.label.length > 18 ? d.label.slice(0, 17) + "…" : d.label, w = txt.length * 6.7;
    const right = cx + R + 6 + w < W - m.r;
    labs.push({ txt, right, x: right ? cx + R + 5 : cx - R - 5, y: cy + 4, y0: cy + 4, cx, cy, R, x0: right ? cx + R + 5 : cx - R - 5 - w, x1: right ? cx + R + 5 + w : cx - R - 5 });
  });
  for (let it = 0; it < 60; it++) {   // separa etiquetas que se pisan
    let moved = false;
    labs.sort((a, b) => a.y - b.y);
    for (let i = 0; i < labs.length; i++) for (let j = i + 1; j < labs.length; j++) {
      const a = labs[i], b = labs[j];
      if (a.x1 > b.x0 && b.x1 > a.x0 && b.y - a.y < 15) { const d = (15 - (b.y - a.y)) / 2 + .5; a.y -= d; b.y += d; moved = true; }
    }
    if (!moved) break;
  }
  labs.forEach(l => {
    if (Math.abs(l.y - l.y0) > 6) svg.append("line").attr("x1", l.right ? l.x - 2 : l.x + 2).attr("y1", l.y - 4).attr("x2", l.right ? l.cx + l.R * .7 : l.cx - l.R * .7).attr("y2", l.cy).attr("stroke", "var(--ink2)").attr("stroke-width", 1);
    svg.append("text").attr("class", "bl").attr("x", l.x).attr("y", l.y).attr("text-anchor", l.right ? "start" : "end").text(l.txt);
  });
  el.replaceChildren(svg.node());
}

function renderCruces() {
  const sel = $("#h-sel");
  if (!sel.options.length) {
    sel.innerHTML = C.cruces.map(c => `<option value="${esc(c.id)}">${esc(c.nombre)}</option>`).join("");
    sel.addEventListener("change", () => { X.cruce = sel.value; renderCruces(); });
  }
  sel.value = X.cruce;
  const cr = C.cruces.find(c => c.id === X.cruce), fd = dimById(cr.filas);
  const cols = cr.columnas, rowsC = fd.orden;
  const val = (r, c) => get("incidencia", cr.id, r, PR.actual, c);
  const vals = rowsC.flatMap(r => cols.map(c => val(r, c))).filter(v => v != null);
  const [lo, hi] = [Math.min(...vals), Math.max(...vals)];
  const col = v => d3.interpolateRgb("#f9ddd3", "#9b2f2e")((v - lo) / Math.max(1, hi - lo));
  const colName = c => cr.cortos?.[c] || short(dimById("region"), c) || c;
  const grid = $("#h-grid");
  grid.style.gridTemplateColumns = `minmax(0,${isNarrow() ? "7.5rem" : "15rem"}) repeat(${cols.length},minmax(0,1fr))`;
  let h = `<div></div>` + cols.map(c => `<div class="h">${esc(colName(c))}</div>`).join("");
  rowsC.forEach(r => {
    h += `<div class="r">${esc(short(fd, r))}</div>` + cols.map(c => {
      const v = val(r, c); if (v == null) return `<div class="c" style="background:var(--bg)">s/d</div>`;
      const bg = col(v);
      return `<div class="c" tabindex="0" data-r="${esc(r)}" data-c="${esc(c)}" style="background:${bg};color:${inkOn(bg)}">${nf0.format(v)}%</div>`;
    }).join("");
  });
  grid.innerHTML = h;
  grid.querySelectorAll(".c[data-r]").forEach(e => {
    const r = e.dataset.r, c = e.dataset.c, v = val(r, c), pers = get("informales", cr.id, r, PR.actual, c);
    e.setAttribute("aria-label", `${short(fd, r)}, ${colName(c)}: ${pct(v)}`);
    bindTip(e, () => `<div>${esc(short(fd, r))}<br>${esc(colName(c))}</div><div><b>${pct(v)}</b> de informalidad</div>${pers != null ? `<div style="opacity:.8">${people(pers)} personas informales</div>` : ""}`);
  });
  $("#h-ramp").innerHTML = `<span>${nf0.format(lo)}%</span><span class="bar" style="background:linear-gradient(90deg,${d3.range(0, 1.01, .25).map(t => col(lo + t * (hi - lo))).join(",")})"></span><span>${nf0.format(hi)}%</span>`;
  let mx = null, mn = null;
  rowsC.forEach(r => cols.forEach(c => { const v = val(r, c); if (v == null) return; if (!mx || v > mx.v) mx = { r, c, v }; if (!mn || v < mn.v) mn = { r, c, v }; }));
  $("#h-insight").textContent = mx ? `La informalidad más alta del cruce aparece en el grupo «${short(fd, mx.r)}, ${colName(mx.c)}» (${pct(mx.v)}) y la más baja en «${short(fd, mn.r)}, ${colName(mn.c)}» (${pct(mn.v)}).` : "";
  $("#h-note").textContent = [cr.nota, `Fuente: EDIL en base a EPH-INDEC, ${per(PR.actual)}. En celdas con pocos casos, la estimación es menos precisa.`].filter(Boolean).join(" ");
  $("#h-csv").onclick = () => download(`cruce_${cr.id}.csv`, "#h-toast", toCSV(["fila", "columna", "tasa_" + PR.actual, "informales_" + PR.actual],
    rowsC.flatMap(r => cols.map(c => [short(fd, r), colName(c), r2(val(r, c)), get("informales", cr.id, r, PR.actual, c) ?? ""]))));
  $("#h-png").onclick = () => savePng($("#h-capture"), `cruce_${cr.id}.png`, "#h-toast");
}

/* ============================ SERIES ============================ */
function serieData() {
  const rows = (cat) => D.filter(r => r.indicador === "incidencia" && r.variable === "categ_ocupacional" && r.categoria === cat)
    .map(r => ({ k: pkey(r.periodo), v: r.valor })).sort((a, b) => a.k - b.k);
  const asal = rows("Asalariado"), tot = rows("Total");
  return { asal: { name: "Asalariados", values: asal }, tot: [{ name: "Total", values: tot }] };
}
const S = { ser: "asal", from: null, to: null };
function renderSeries() {
  const sd = serieData();
  const col = cssv("--now"), col2 = cssv("--prev");
  const fromTot = d3.min(sd.tot[0].values, d => d.k);
  const series = S.ser === "asal" ? [{ name: "Asalariados", color: col, values: sd.asal.values }]
    : [{ name: "Total", color: col, values: sd.tot[0].values }, { name: "Asalariados", color: col2, values: sd.asal.values.filter(d => d.k >= fromTot) }];
  const kmin = d3.min(series[0].values, d => d.k), kmax = d3.max(series[0].values, d => d.k);
  if (S.from == null || S.from < kmin || S.from >= kmax) S.from = kmin;
  if (S.to == null || S.to > kmax || S.to <= S.from) S.to = kmax;
  segmented($("#s-ser"), [{ v: "asal", l: "Asalariados, desde 2003" }, { v: "tot", l: "Total y asalariados, desde 2023" }], S.ser, v => { S.ser = v; S.from = S.to = null; renderSeries(); });
  const opts = d3.range(kmin, kmax + 1).map(k => `<option value="${k}">${per(pfrom(k))}</option>`).join("");
  $("#s-from").innerHTML = opts; $("#s-to").innerHTML = opts;
  $("#s-from").value = S.from; $("#s-to").value = S.to;
  $("#s-from").onchange = e => { S.from = +e.target.value; if (S.from >= S.to) S.to = kmax; renderSeries(); };
  $("#s-to").onchange = e => { S.to = +e.target.value; if (S.to <= S.from) S.from = kmin; renderSeries(); };
  const pres = S.ser === "asal" ? [{ v: "all", l: "Toda la serie" }, { v: "2016", l: "Desde 2016" }, { v: "5", l: "Últimos 5 años" }] : [{ v: "all", l: "Toda la serie" }];
  const active = S.from === kmin && S.to === kmax ? "all" : S.from === pkey("2016T1") && S.to === kmax ? "2016" : S.from === kmax - 19 && S.to === kmax ? "5" : "";
  segmented($("#s-pre"), pres, active, v => { S.to = kmax; S.from = v === "all" ? kmin : v === "2016" ? pkey("2016T1") : kmax - 19; renderSeries(); });

  const main = series[0].values.filter(d => d.k >= S.from && d.k <= S.to);
  const first = main[0], last = main[main.length - 1], mn = d3.least(main, d => d.v), mx = d3.greatest(main, d => d.v);
  $("#s-stats").innerHTML = [
    ["Último dato", pct(last.v), per(pfrom(last.k))], ["Mínimo del período", pct(mn.v), per(pfrom(mn.k))],
    ["Máximo del período", pct(mx.v), per(pfrom(mx.k))], ["Cambio en el período", pp(last.v - first.v), `desde ${per(pfrom(first.k))}`]
  ].map(([l, v, d]) => `<div class="stat"><div class="l">${l}</div><div class="v">${v}</div><div class="d">${d}</div></div>`).join("");
  $("#s-legend").innerHTML = series.length > 1 ? series.map(s => `<span><i class="ln" style="background:${s.color}"></i>${esc(s.name)}</span>`).join("") : "";
  const ann = S.ser === "asal" ? [{ k: pkey("2020T2"), v: sd.asal.values.find(d => d.k === pkey("2020T2"))?.v, text: "Pandemia" }].filter(a => a.v != null) : [];
  draws.series = () => lineChart($("#s-chart"), series, { from: S.from, to: S.to, endLabels: series.length > 1, ann });
  draws.series();
  $("#s-note").textContent = (S.ser === "asal" ? C.nota_serie + " " : "") + "Fuente: EDIL en base a EPH-INDEC.";
  const allK = d3.range(S.from, S.to + 1);
  const trows = allK.map(k => [per(pfrom(k)), ...series.map(s => { const v = s.values.find(d => d.k === k)?.v; return v == null ? "s/d" : nf1.format(v); })]);
  table($("#s-table"), ["Trimestre", ...series.map(s => s.name + " (%)")], trows, series.map((_, i) => i + 1));
  $("#s-csv").onclick = () => download(`serie_informalidad_${S.ser}.csv`, "#s-toast", toCSV(["periodo", ...series.map(s => "tasa_" + norm(s.name))],
    allK.map(k => [pfrom(k), ...series.map(s => r2(s.values.find(d => d.k === k)?.v))])));
  $("#s-png").onclick = () => savePng($("#s-capture"), `serie_informalidad_${S.ser}.png`, "#s-toast");
}

/* ============================ TERRITORIO ============================ */
const T = { reg: "Todas", ord: "val", sel: null, hover: null };
const REGS = ["Todas", "GBA", "Pampeana", "NOA", "NEA", "Cuyo", "Patagonia"];
const REGNAME = r => r === "GBA" ? "Gran Buenos Aires" : r;
function agItems() {
  return AG.map(a => ({
    key: a.aglomerado, label: a.aglomerado, region: a.region,
    cur: get("incidencia", "aglomerado", a.aglomerado, PR.actual), prev: get("incidencia", "aglomerado", a.aglomerado, PR.anterior),
    ocup: get("ocupados", "aglomerado", a.aglomerado, PR.actual), pers: get("informales", "aglomerado", a.aglomerado, PR.actual),
    lat: +a.lat, lon: +a.lon
  }));
}
const matchT = d => T.reg === "Todas" || d.region === T.reg;
function selectAg(k, scroll) {
  T.sel = T.sel === k ? null : k;
  const d = k && AG.find(a => a.aglomerado === k);
  if (T.sel && d && T.reg !== "Todas" && d.region !== T.reg) T.reg = "Todas";
  renderTerritorio();
  if (scroll && T.sel) {
    if (isNarrow()) $("#t-card").scrollIntoView({ block: "start", behavior: "smooth" });
    else { const r = $("#t-list .row.sel"); r && r.scrollIntoView({ block: "nearest", behavior: "smooth" }); }
  }
}
function renderTerritorio() {
  $("#t-reg").innerHTML = REGS.map(r => `<button type="button" aria-pressed="${r === T.reg}" data-r="${esc(r)}">${esc(REGNAME(r))}</button>`).join("");
  $("#t-reg").querySelectorAll("button").forEach(b => b.onclick = () => { T.reg = b.dataset.r; if (T.sel && AG.find(a => a.aglomerado === T.sel)?.region !== T.reg && T.reg !== "Todas") T.sel = null; renderTerritorio(); });
  segmented($("#t-ord"), [{ v: "val", l: "Mayor tasa" }, { v: "chg", l: "Mayor cambio" }, { v: "az", l: "A-Z" }], T.ord, v => { T.ord = v; renderTerritorio(); });
  const all = agItems();
  const sel = $("#t-sel");
  if (!sel.options.length) {
    sel.innerHTML = `<option value="">Todos los aglomerados</option>` + REGS.slice(1).map(r => `<optgroup label="${esc(REGNAME(r))}">` +
      all.filter(d => d.region === r).sort((a, b) => a.label.localeCompare(b.label, "es")).map(d => `<option value="${esc(d.key)}">${esc(d.label)}</option>`).join("") + "</optgroup>").join("");
    sel.addEventListener("change", () => { T.sel = null; selectAg(sel.value || null, false); });
  }
  sel.value = T.sel || "";
  let its = all.filter(matchT);
  its.sort(T.ord === "val" ? (a, b) => b.cur - a.cur : T.ord === "chg" ? (a, b) => (b.cur - b.prev) - (a.cur - a.prev) : (a, b) => a.label.localeCompare(b.label, "es"));
  const totv = get("incidencia", "categ_ocupacional", "Total", PR.actual);
  const hi = d3.greatest(its, d => d.cur), lo = d3.least(its, d => d.cur);
  const scope = T.reg === "Todas" ? "Entre los 32 aglomerados" : `En ${T.reg === "GBA" ? "el Gran Buenos Aires" : "la región " + T.reg}`;
  $("#t-insight").textContent = `${scope}, ${hi.label} registró la tasa más alta (${pct(hi.cur)}) y ${lo.label} la más baja (${pct(lo.cur)}) en el ${perLong(PR.actual)}.`;
  // ficha
  const card = $("#t-card");
  const s = T.sel && all.find(d => d.key === T.sel);
  if (s) {
    const rank = [...all].sort((a, b) => b.cur - a.cur).findIndex(d => d.key === s.key) + 1;
    const regv = get("incidencia", "region", s.region, PR.actual);
    const vs = (a, b, w) => `${nf1.format(Math.abs(a - b))} puntos ${a >= b ? "por encima" : "por debajo"} ${w}`;
    card.innerHTML = `<h3>${esc(s.label)}</h3><div class="meta">Región ${esc(REGNAME(s.region))}. ${perLong(PR.actual)[0].toUpperCase() + perLong(PR.actual).slice(1)}.</div>
      <div class="row3"><div><b>${pct(s.cur)}</b>tasa de informalidad</div><div><b>${pp(s.cur - s.prev)}</b>frente a ${per(PR.anterior)}</div>
      <div><b>${people(s.pers)}</b>personas informales de ${people(s.ocup)} ocupadas</div><div><b>${rank}° de 32</b>de mayor a menor tasa</div></div>
      <p>Su tasa está ${vs(s.cur, totv, "del total urbano")} y ${vs(s.cur, regv, "del promedio de su región")}.</p>`;
  } else card.innerHTML = `<h3>Elegí un aglomerado</h3><p style="margin-top:6px">Usá el desplegable, hacé clic en un círculo del mapa o en una fila de la lista para ver su ficha.</p>`;
  const hover = k => { T.hover = k; paintMap(); };
  rowsChart($("#t-list"), its, { pNow: PR.actual, pPrev: PR.anterior, max: 70, ref: { v: totv, label: "Total " + pct(totv) }, sel: T.sel,
    onHover: hover, onClick: k => selectAg(k, false) });
  draws.map = () => drawMap(all);
  draws.map();
  $("#t-csv").onclick = () => download("informalidad_aglomerados.csv", "#t-toast", toCSV(["aglomerado", "region", "tasa_" + PR.anterior, "tasa_" + PR.actual, "cambio_pp", "ocupados_" + PR.actual, "informales_" + PR.actual],
    all.map(d => [d.label, d.region, r2(d.prev), r2(d.cur), r2(d.cur - d.prev), d.ocup, d.pers])));
  const reg = dimById("region");
  rowsChart($("#t-regions"), reg.orden.map(c => ({ key: c, label: short(reg, c), cur: get("incidencia", "region", c, PR.actual), prev: get("incidencia", "region", c, PR.anterior) })),
    { pNow: PR.actual, pPrev: PR.anterior, ref: { v: totv, label: "Total " + pct(totv) } });
}
const seqColor = v => d3.interpolateRgb("#a3c8df", "#0d3d5e")(Math.max(0, Math.min(1, (v - 15) / 47)));
let mapNodes = null, mapSize = "";
function drawMap(all) {
  const el = $("#t-map"), W = el.clientWidth, H = el.clientHeight; if (!W) return;
  const proj = d3.geoMercator().fitExtent([[8, 8], [W - 8, H - 8]], GEO);
  const path = d3.geoPath(proj);
  const rs = d3.scaleSqrt().domain([0, d3.max(all, d => d.ocup)]).range([0, Math.min(19, W / 22)]);
  if (mapSize !== W + "x" + H) {
    mapSize = W + "x" + H;
    mapNodes = all.map(d => { const [x, y] = proj([d.lon, d.lat]); return { ...d, x, y, x0: x, y0: y, r: Math.max(4, rs(d.ocup)) }; });
    const sim = d3.forceSimulation(mapNodes).force("x", d3.forceX(d => d.x0).strength(.9)).force("y", d3.forceY(d => d.y0).strength(.9))
      .force("c", d3.forceCollide(d => d.r + 1).strength(.7)).stop();
    for (let i = 0; i < 220; i++) sim.tick();
  }
  const svg = d3.create("svg").attr("viewBox", `0 0 ${W} ${H}`);
  svg.append("path").attr("class", "land").attr("d", path(GEO));
  const [mx, my] = proj([-59.5, -51.7]);
  svg.append("text").attr("x", mx).attr("y", my + 20).attr("text-anchor", "middle").attr("style", "font-size:11px;fill:var(--ink2)").text("Islas Malvinas");
  const g = svg.append("g");
  [...mapNodes].sort((a, b) => b.r - a.r).forEach(d => {
    const c = g.append("circle").attr("cx", d.x).attr("cy", d.y).attr("r", d.r).attr("fill", seqColor(d.cur)).attr("data-k", d.key).attr("tabindex", 0)
      .attr("aria-label", `${d.label}: ${pct(d.cur)}`).node();
    bindTip(c, () => tipRow(d.label, { ...d, extra: `${d.region}. ${people(d.pers)} personas informales` }, { mode: "db", pNow: PR.actual, pPrev: PR.anterior }));
    c.addEventListener("click", () => selectAg(d.key, true));
    c.addEventListener("keydown", e => { if (e.key === "Enter") c.dispatchEvent(new Event("click")); });
  });
  el.replaceChildren(svg.node());
  paintMap();
  $("#t-ramp").innerHTML = `<span>15%</span><span class="bar" style="background:linear-gradient(90deg,${d3.range(0, 1.01, .25).map(t => seqColor(15 + t * 47)).join(",")})"></span><span>62%</span>`;
}
function paintMap() {
  document.querySelectorAll("#t-map circle").forEach(c => {
    const d = mapNodes.find(n => n.key === c.dataset.k);
    c.classList.toggle("dim", !matchT(d));
    c.classList.toggle("sel", c.dataset.k === T.sel || c.dataset.k === T.hover);
  });
}

/* ============================ INGRESOS ============================ */
function renderIngresos() {
  const g1 = get("brecha_salarial", "total", "Total", PR.actual), g0 = get("brecha_salarial", "total", "Total", PR.anterior);
  $("#i-gap").innerHTML = `<div class="stat"><div class="l">Brecha ${per(PR.actual)}</div><div class="v">${nf0.format(g1)}%</div><div class="d">menos que un formal similar</div></div>` +
    `<div class="stat"><div class="l">Brecha ${per(PR.anterior)}</div><div class="v">${nf0.format(g0)}%</div><div class="d"><b>${pp(g1 - g0)}</b> en un año</div></div>`;
  const infv = 100000 * (1 - g1 / 100);
  $("#i-gap-txt").textContent = C.brecha_ejemplo.replace("${informal}", "$" + nf0.format(infv));
  const pile = (v, cls) => d3.range(10).map(i => { const f = Math.max(0, Math.min(1, v / 10000 - i));
    return f >= 1 ? `<span class="bill ${cls}"></span>` : f > 0 ? `<span class="bill empty"><span class="part" style="width:${(f * 100).toFixed(0)}%"></span></span>` : `<span class="bill empty"></span>`; }).join("");
  $("#i-bills").setAttribute("aria-label", `Asalariado formal: $100.000. Asalariado informal con iguales características: $${nf0.format(infv)}.`);
  $("#i-bills").innerHTML = `<div><div class="who">Asalariado formal<span>$100.000</span></div><div class="pile">${pile(100000, "")}</div></div>` +
    `<div><div class="who">Asalariado informal con las mismas características<span>$${nf0.format(infv)}</span></div><div class="pile">${pile(infv, "inf")}</div></div>`;
  rowsChart($("#i-pob"), ["Informal", "Total", "Formal"].map(c => ({ key: c, label: c === "Total" ? "Todos los ocupados" : c === "Formal" ? "Formales" : "Informales",
    cur: get("trabajadores_hogares_pobres", "formalidad", c, PR.actual), prev: get("trabajadores_hogares_pobres", "formalidad", c, PR.anterior) })),
    { pNow: PR.actual, pPrev: PR.anterior, max: 50 });
  const tr = ["Menos del 50% de la LP", "Entre el 50% y 99% de la LP", "Entre 1 y 1.5 líneas", "Más de 1.5 líneas"];
  const tl = ["Menos de media canasta", "Entre media y una canasta", "Entre 1 y 1,5 canastas", "Más de 1,5 canastas"];
  const cols = ["#b44746", "#ef8f5a", "#9fc6de", "#1a6a9c"], txt = ["#fff", "#2a1206", "#0d2c40", "#fff"];
  $("#i-int-lg").innerHTML = tl.map((l, i) => `<span><i style="background:${cols[i]};border-radius:3px"></i>${l}${i < 2 ? " (pobres)" : ""}</span>`).join("");
  const bars = []; const trows = [];
  for (const sub of ["Formal", "Informal"]) for (const p of [PR.anterior, PR.actual]) {
    const v = tr.map(t => get("intensidad_pobreza", "tramo_linea_pobreza", t, p, sub));
    const lab = `${sub === "Formal" ? "Formales" : "Informales"} ${per(p)}`;
    trows.push([lab, ...v.map(x => nf1.format(x))]);
    bars.push(`<div class="lab">${esc(lab)}</div><div class="bar" role="img" aria-label="${esc(lab + ": " + tl.map((l, i) => l + " " + pct(v[i])).join(", "))}">` +
      v.map((x, i) => `<span tabindex="0" data-t="${esc(tl[i])}" data-v="${x}" data-l="${esc(lab)}" style="flex:${x} 1 0;background:${cols[i]};color:${txt[i]}">${x >= 9 ? nf0.format(x) + "%" : ""}</span>`).join("") + "</div>");
  }
  $("#i-int").innerHTML = bars.join("");
  $("#i-int").querySelectorAll("span[data-t]").forEach(s => bindTip(s, () => `<div>${esc(s.dataset.l)}</div><div><b>${pct(+s.dataset.v)}</b> ${esc(s.dataset.t.toLowerCase())}</div>`));
  table($("#i-int-tb"), ["Grupo", ...tl.map(t => t + " (%)")], trows, [1, 2, 3, 4]);
  const qd = dimById("quintil_ingreso"), asal = get("incidencia", "categ_ocupacional", "Asalariado", PR.actual);
  rowsChart($("#i-q"), qd.orden.map(c => ({ key: c, label: short(qd, c), cur: get("incidencia", "quintil_ingreso", c, PR.actual), prev: get("incidencia", "quintil_ingreso", c, PR.anterior) })),
    { pNow: PR.actual, pPrev: PR.anterior, ref: { v: asal, label: "Total asalariados " + pct(asal) }, max: 100 });
}

/* ============================ AMERICA LATINA ============================ */
let ALGEO = null;
function renderAL() {
  const its = D.filter(r => r.indicador === "incidencia" && r.variable === "pais").map(r => ({ key: r.categoria, label: r.categoria, cur: r.valor, sub: r.nota, hl: r.categoria === "Argentina", mute: r.categoria !== "Argentina" }))
    .sort((a, b) => b.cur - a.cur);
  const ar = its.find(d => d.hl);
  if (ar) {
    const lower = its.filter(d => d.cur < ar.cur).length, higher = its.filter(d => d.cur > ar.cur).length;
    $("#al-insight").textContent = `Argentina (${pct(ar.cur)}) se ubica en una posición intermedia: ${higher} países tienen tasas de informalidad más altas y ${lower} más bajas.`;
  }
  rowsChart($("#al-chart"), its, { mode: "bar", max: 70, fmt: pct });
  const draw = () => {
    const el = $("#al-map"), W = el.clientWidth, H = el.clientHeight; if (!W || !ALGEO) return;
    const proj = d3.geoMercator().fitExtent([[6, 6], [W - 6, H - 6]], ALGEO);
    const path = d3.geoPath(proj);
    const byName = new Map(its.map(d => [d.label, d]));
    const vals = its.map(d => d.cur), lo = Math.floor(d3.min(vals) / 5) * 5, hi = Math.ceil(d3.max(vals) / 5) * 5;
    const col = v => d3.interpolateRgb("#a3c8df", "#0d3d5e")((v - lo) / (hi - lo));
    const svg = d3.create("svg").attr("viewBox", `0 0 ${W} ${H}`);
    ALGEO.features.forEach(f => {
      const d = byName.get(f.properties.name);
      const p = svg.append("path").attr("d", path(f)).attr("class", "c" + (d ? " has" : "") + (d?.hl ? " ar" : "")).attr("fill", d ? col(d.cur) : "var(--bg2)");
      if (d) { p.attr("tabindex", 0).attr("aria-label", `${d.label}: ${pct(d.cur)}`); bindTip(p.node(), () => `<div>${esc(d.label)}</div><div><b>${pct(d.cur)}</b> de informalidad urbana</div>${d.sub ? `<div style="opacity:.8">${esc(d.sub)}</div>` : ""}`); }
    });
    its.forEach(d => {
      const f = ALGEO.features.find(x => x.properties.name === d.label); if (!f) return;
      const [[x0, y0], [x1, y1]] = path.bounds(f); if ((x1 - x0) < 44 || (y1 - y0) < 30 || path.area(f) < 2500) return;
      const [cx, cy] = path.centroid(f);
      svg.append("text").attr("x", cx).attr("y", cy + 4).attr("text-anchor", "middle").attr("style", `font-size:12px;font-weight:800;fill:${inkOn(col(d.cur))};pointer-events:none`).text(nf0.format(d.cur) + "%");
    });
    el.replaceChildren(svg.node());
    $("#al-ramp").innerHTML = `<span>${lo}%</span><span class="bar" style="background:linear-gradient(90deg,${d3.range(0, 1.01, .25).map(t => col(lo + t * (hi - lo))).join(",")})"></span><span>${hi}%</span><span style="margin-left:10px">Gris: sin dato en el informe</span>`;
  };
  draws.al = () => { if (ALGEO) draw(); else d3.json("data/america_latina.json").then(g => { ALGEO = g; draw(); }); };
  draws.al();
}

/* ============================ ROUTER ============================ */
const VIEWS = { inicio: renderInicio, explorar: renderExplorar, series: renderSeries, territorio: renderTerritorio, ingresos: renderIngresos, "america-latina": renderAL, metodologia: () => {} };
const draws = {};
let current = null;
function route() {
  let h = location.hash.slice(1) || "inicio";
  if (h.startsWith("explorar-")) { const d = h.slice(9); if (dimById(d)) X.dim = d; h = "explorar"; }
  if (!VIEWS[h]) h = "inicio";
  document.querySelectorAll(".view").forEach(v => v.classList.toggle("on", v.id === "v-" + h));
  document.querySelectorAll("nav.sec a").forEach(a => a.dataset.v === h ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  hideTip();
  if (current !== h) window.scrollTo({ top: 0 });
  current = h;
  VIEWS[h]();
  const navA = document.querySelector(`nav.sec a[data-v="${h}"]`); navA && navA.scrollIntoView({ block: "nearest", inline: "nearest" });
}
const cssv = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim() || "#1a6a9c";
let rsT;
const ro = new ResizeObserver(() => { clearTimeout(rsT); rsT = setTimeout(() => { const v = current; if (v === "inicio") draws.home?.(); if (v === "series") draws.series?.(); if (v === "territorio") draws.map?.(); if (v === "america-latina") draws.al?.(); if (v === "explorar" && X.view === "bub") draws.bub?.(); }, 120); });
ro.observe(document.body);
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => route());
new MutationObserver(() => route()).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
window.addEventListener("hashchange", route);
$("#m-csv").addEventListener("click", async e => { if (!DL) return; e.preventDefault(); saveBlob("informalidad.csv", await (await fetch("data/informalidad.csv")).blob()); });
document.addEventListener("scroll", hideTip, { passive: true });

/* ============================ CARGA ============================ */
const parse = t => d3.dsvFormat(";").parse(t.replace(/^﻿/, ""));
Promise.all([d3.text("data/informalidad.csv"), d3.text("data/aglomerados.csv"), d3.json("data/argentina.json")])
  .then(([a, b, g]) => {
    D = parse(a).map(r => ({ ...r, valor: +r.valor }));
    AG = parse(b); GEO = g;
    route();
  })
  .catch(err => {
    document.querySelector("main").insertAdjacentHTML("afterbegin", `<div class="wrap loading">No se pudieron cargar los datos (${esc(err.message)}). Si abriste el archivo directamente desde la computadora, usá un servidor local o la versión publicada.</div>`);
  });
}
