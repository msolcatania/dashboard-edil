"""Arma la base del dashboard (formato largo) a partir de los insumos de septiembre 2026.

Insumos:
  - data_sep26.csv          (CSV de Sol: incidencias por variable, 1T/2T)
  - Datos_t126.xlsx         (Excel de trabajo del informe)
  - Tabla 1 del PDF         (1T 2025 por aglomerado, transcripta abajo)
  - Texto del PDF           (brecha salarial)

Salida: site/data/informalidad.csv, site/data/aglomerados.csv
"""
import csv, sys, openpyxl
from pathlib import Path

CSV_IN = sys.argv[1]
XLSX_IN = sys.argv[2]
OUT = Path(sys.argv[3]); OUT.mkdir(parents=True, exist_ok=True)

wb = openpyxl.load_workbook(XLSX_IN, data_only=True)
rows = []

def add(indicador, variable, categoria, periodo, valor, unidad="%", subgrupo="", nota=""):
    if valor is None:
        return
    if isinstance(valor, float):
        valor = round(valor, 4) if unidad == "%" else round(valor)
    rows.append(dict(indicador=indicador, variable=variable, categoria=categoria,
                     subgrupo=subgrupo, periodo=periodo, valor=valor, unidad=unidad, nota=nota))

def per(label):  # '3T 2025' -> '2025T3'
    t, y = label.split()
    return f"{y}T{t[0]}"

# ---------- 1) CSV de Sol: incidencia por grupo ----------
FIX_LABELS = {"Hasta secundario completo": "Hasta secundario incompleto"}  # ver nota en entrega
with open(CSV_IN, encoding="utf-8-sig") as f:
    for r in csv.DictReader(f, delimiter=";"):
        if not r["variable"]:
            continue
        var, cat, p = r["variable"], FIX_LABELS.get(r["categoria"], r["categoria"]), r["periodo"]
        if var == "pobreza_formalidad":
            add("trabajadores_hogares_pobres", "formalidad", cat, p, float(r["var_pct"]) * 100)
        elif var == "categ_ocupacional":
            pass  # se carga abajo con la serie trimestral completa
        else:
            add("incidencia", var, cat, p, float(r["valor"]))

# ---------- 2) Categoría ocupacional: síntesis 2T ----------
sint = {  # tabla "En síntesis" del informe (2T 2025 / 2T 2026, var. abs. en miles)
    "Total": (43.2, 45.0, 348), "Asalariado": (37.7, 37.9, 1), "Independientes": (57.1, 61.1, 347),
    "Patrón": (21.6, 26.2, 31), "Cuenta propia": (62.4, 65.8, 316)}
for cat, (a, b, d) in sint.items():
    if cat in ("Patrón", "Cuenta propia", "Independientes"):
        add("incidencia", "categ_ocupacional", cat, "2025T2", a)
        add("incidencia", "categ_ocupacional", cat, "2026T2", b)
    add("variacion_informales", "categ_ocupacional", cat, "2026T2", d * 1000, unidad="personas",
        nota="Variación interanual (2T 2026 vs 2T 2025)")
add("tasa_empleo", "total", "Total", "2025T2", 44.5)
add("tasa_empleo", "total", "Total", "2026T2", 45.0)
for cat, vals in {"Asalariado": (70.5, 79.5, 59.5), "Independientes": (29.5, 20.5, 40.5),
                  "Patrón": (3.5, 4.7, 2.0), "Cuenta propia": (26.0, 15.8, 38.5)}.items():
    for sub, v in zip(("Total", "Formal", "Informal"), vals):
        add("composicion_empleo", "categ_ocupacional", cat, "2026T2", v, subgrupo=sub)

# ---------- 3) Series trimestrales ----------
ws = wb["G2. Categoría ocupacional"]
def table_after(title):
    for i, row in enumerate(ws.iter_rows(values_only=True), 1):
        if row[1] and str(row[1]).startswith(title):
            hdr = [c for c in ws[i + 1]][2:9]
            labels = [c.value for c in hdr]
            out = {}
            j = i + 2
            while ws.cell(j, 2).value and ws.cell(j, 3).value is not None:
                out[ws.cell(j, 2).value] = [ws.cell(j, k).value for k in range(3, 10)]
                j += 1
            return labels, out
labelsB, B = table_after("Incidencia de la informalidad (B)")
labelsD, D = table_after("Cantidad de trabajadores (D)")
labelsA, A = table_after("Composición de la informalidad (A)")

# Total: 4T2023-3T2024 desde G1a; 4T2024 en adelante desde tabla B
g1 = wb["G1a. Informalidad total"]
for r in g1.iter_rows(min_row=4, max_row=7, values_only=True):
    add("incidencia", "categ_ocupacional", "Total", per(r[7]), r[9])
for lab, v in zip(labelsB, B["Total"]):
    add("incidencia", "categ_ocupacional", "Total", per(lab), v)

# Asalariados: serie larga A1 (3T2003-3T2024) + tabla B (4T2024 en adelante)
a1 = wb["A1. Informalidad total"]
for r in a1.iter_rows(min_row=4, max_row=88, values_only=True):
    if isinstance(r[9], (int, float)):   # cols: B año, C trimestre, E informales, F total, J tasa de informalidad
        p = f"{r[1]}T{r[2]}"
        add("incidencia", "categ_ocupacional", "Asalariado", p, r[9])
        add("informales", "categ_ocupacional", "Asalariado", p, r[4], unidad="personas")
        add("ocupados", "categ_ocupacional", "Asalariado", p, r[5], unidad="personas")
for lab, v in zip(labelsB, B["Asalariados"]):
    add("incidencia", "categ_ocupacional", "Asalariado", per(lab), v)

for lab, oc, inf in zip(labelsD, D["Total ocupados"], D["Total informales"]):
    add("ocupados", "categ_ocupacional", "Total", per(lab), oc * 1000, unidad="personas")
    add("informales", "categ_ocupacional", "Total", per(lab), inf * 1000, unidad="personas")
names = {"Asalariados": "Asalariado", "TFSR": "Trabajador familiar sin remuneración",
         "Patrón": "Patrón", "Cuenta propia": "Cuenta propia"}
for k, vals in A.items():
    for lab, v in zip(labelsA, vals):
        add("composicion_informales", "categ_ocupacional", names[k], per(lab), v)

# ---------- 4) Composición e informales por grupo (1T 2026) ----------
SHEETS = {"genero": "G3. Género", "edad": "G4. Edad", "educacion": "G5. Educación",
          "region": "G6a. Región", "sector_economico": "G7. Rama de actividad",
          "tamano_empresa": "G8. Tamaño de empresa", "quintil_ingreso": "G12. Quintiles"}
RAMA = {"Serv. doméstico": "Serv. Doméstico"}
for var, sh in SHEETS.items():
    s = wb[sh]
    body = []
    for r in s.iter_rows(min_row=3, values_only=True):
        if r[1] in ("Rama", "Región", "Categoría", None):
            if body: break
            continue
        if r[1] == "Total":
            break
        body.append(r)
    tot_inf = sum(r[3] for r in body)
    for r in body:
        cat = RAMA.get(r[1], r[1])
        if var == "quintil_ingreso":
            continue  # ver nota: el CSV usa la definición de A12 (asalariados)
        add("informales", var, cat, "2026T1", r[3], unidad="personas")
        add("ocupados", var, cat, "2026T1", r[4], unidad="personas")
        add("composicion_informales", var, cat, "2026T1", r[3] / tot_inf * 100)

# Quintiles: A12 (coincide con el CSV de Sol)
s = wb["A12. Quintiles"]
body = [r for r in s.iter_rows(min_row=4, max_row=8, values_only=True)]
tot_inf = sum(r[3] for r in body)
for r in body:
    add("informales", "quintil_ingreso", r[1], "2026T1", r[3], unidad="personas")
    add("ocupados", "quintil_ingreso", r[1], "2026T1", r[4], unidad="personas")
    add("composicion_informales", "quintil_ingreso", r[1], "2026T1", r[3] / tot_inf * 100)

# ---------- 5) Aglomerados ----------
T1_2025 = {  # Tabla 1 del informe (PDF), 1T 2025
 "Gran San Juan": 56.7, "Gran Tucumán - Tafí Viejo": 59.6, "Santiago del Estero - La Banda": 52.2,
 "Jujuy - Palpalá": 48.5, "Formosa": 52.2, "Posadas": 43.4, "Concordia": 50.1, "Gran Mendoza": 49.7,
 "Gran Resistencia": 49.2, "Corrientes": 48.7, "Gran Salta": 52.0, "Gran Córdoba": 47.9,
 "Partidos del GBA": 44.4, "Gran San Luis": 47.1, "Gran Catamarca": 45.2, "La Rioja": 42.3,
 "Gran La Plata": 44.2, "San Nicolás - Villa Constitución": 37.0, "Gran Rosario": 38.6,
 "Río Cuarto": 39.4, "Gran Santa Fe": 37.5, "Gran Paraná": 38.3, "Santa Rosa - Toay": 37.4,
 "Mar del Plata": 35.4, "Viedma - Carmen de Patagones": 32.0, "Rawson - Trelew": 28.7,
 "Comodoro Rivadavia - Rada Tilly": 29.8, "Bahía Blanca - Cerri": 29.5, "Neuquén - Plottier": 22.9,
 "Ciudad Autónoma de Buenos Aires": 24.2, "Río Gallegos": 27.0, "Ushuaia - Río Grande": 17.9}
COORD = {  # centro aproximado de cada aglomerado (lat, lon)
 "Gran La Plata": (-34.92, -57.95), "Bahía Blanca - Cerri": (-38.72, -62.27), "Gran Rosario": (-32.95, -60.65),
 "Gran Santa Fe": (-31.63, -60.70), "Gran Paraná": (-31.73, -60.52), "Posadas": (-27.37, -55.90),
 "Gran Resistencia": (-27.46, -58.99), "Comodoro Rivadavia - Rada Tilly": (-45.86, -67.48),
 "Gran Mendoza": (-32.89, -68.84), "Corrientes": (-27.47, -58.83), "Gran Córdoba": (-31.42, -64.18),
 "Concordia": (-31.39, -58.02), "Formosa": (-26.18, -58.17), "Neuquén - Plottier": (-38.95, -68.06),
 "Santiago del Estero - La Banda": (-27.78, -64.26), "Jujuy - Palpalá": (-24.19, -65.30),
 "Río Gallegos": (-51.62, -69.22), "Gran Catamarca": (-28.47, -65.78), "Gran Salta": (-24.79, -65.41),
 "La Rioja": (-29.41, -66.86), "Gran San Luis": (-33.30, -66.34), "Gran San Juan": (-31.54, -68.53),
 "Gran Tucumán - Tafí Viejo": (-26.81, -65.22), "Santa Rosa - Toay": (-36.62, -64.29),
 "Ushuaia - Río Grande": (-54.30, -68.00), "Ciudad Autónoma de Buenos Aires": (-34.60, -58.38),
 "Partidos del GBA": (-34.72, -58.60), "Mar del Plata": (-38.00, -57.55), "Río Cuarto": (-33.13, -64.35),
 "San Nicolás - Villa Constitución": (-33.33, -60.22), "Rawson - Trelew": (-43.27, -65.20),
 "Viedma - Carmen de Patagones": (-40.81, -62.99)}
REG = {"PAMP": "Pampeana", "NEA": "NEA", "NOA": "NOA", "CUYO": "Cuyo", "PAT": "Patagonia", "GBA": "GBA"}
s = wb["G6b. Aglomerado"]
ref = []
tot_inf = 0
body = []
for r in s.iter_rows(min_row=4, max_row=35, values_only=True):
    body.append(r); tot_inf += r[3]
for r in body:
    name = r[1]
    add("incidencia", "aglomerado", name, "2026T1", r[7] * 100)
    add("incidencia", "aglomerado", name, "2025T1", T1_2025[name])
    add("informales", "aglomerado", name, "2026T1", r[3], unidad="personas")
    add("ocupados", "aglomerado", name, "2026T1", r[4], unidad="personas")
    add("composicion_informales", "aglomerado", name, "2026T1", r[3] / tot_inf * 100)
    lat, lon = COORD[name]
    ref.append(dict(aglomerado=name, region=REG[r[5]], lat=lat, lon=lon))
assert len(ref) == 32, len(ref)

# ---------- 5b) Cruces (1T 2026) ----------
EDU = {"HSI": "Hasta secundario incompleto", "SC/UI": "Secundario completo/Universitario incompleto",
       "UC": "Universitario completo"}
EDAD = {"De 16 a 24 años": "Entre 16 y 24 años", "De 25 a 44 años": "Entre 25 y 44 años",
        "De 45 a 64 años": "Entre 45 y 64 años", "De 45 a 59 años": "Entre 45 y 64 años",
        "65 años y más": "65 años y más", "60 años y más": "65 años y más"}
NOTA_EDAD = "En mujeres, los tramos son 45 a 59 años y 60 años y más"
def cruce(var, cat, sub, r_form, r_inf, r_tot, nota=""):
    add("incidencia", var, cat, "2026T1", r_inf / r_tot * 100, subgrupo=sub, nota=nota)
    add("informales", var, cat, "2026T1", r_inf, unidad="personas", subgrupo=sub)
    add("ocupados", var, cat, "2026T1", r_tot, unidad="personas", subgrupo=sub)
for r in wb["G9. Edad + Género"].iter_rows(min_row=4, max_row=11, values_only=True):
    sexo, edad = r[1].split(" - ")
    cruce("edad_genero", EDAD[edad], sexo, r[2], r[3], r[4], NOTA_EDAD if sexo == "Mujeres" else "")
for r in wb["G10. Educación + Género"].iter_rows(min_row=4, max_row=9, values_only=True):
    sexo, ed = r[1].split(" - ")
    cruce("educacion_genero", EDU[ed], sexo, r[2], r[3], r[4])
for sheet, var in (("G11. Educación + Tamaño", "educacion_tamano"), ("GX. Educación + Región", "educacion_region")):
    grp = None
    for r in wb[sheet].iter_rows(min_row=4, values_only=True):
        if r[2] in (None, "Total"):
            continue
        grp = r[1] or grp
        cruce(var, EDU[r[2]], grp, r[3], r[4], r[5])

# ---------- 5c) DATOS ILUSTRATIVOS de 1T 2025 (composición y personas por grupo) ----------
# No están en el Excel de trabajo. Se estiman como ocupados 1T 2026 del grupo x tasa 1T 2025
# x (ocupados totales 1T 2025 / 1T 2026). REEMPLAZAR por los datos reales.
ILU = "ILUSTRATIVO: estimación provisoria, reemplazar por el dato real"
esc_ocup = D["Total ocupados"][labelsD.index("1T 2025")] / D["Total ocupados"][labelsD.index("1T 2026")]
for var in list(SHEETS) :
    cats = [x for x in rows if x["indicador"] == "ocupados" and x["variable"] == var and x["periodo"] == "2026T1"]
    est = {}
    for x in cats:
        t25 = next((y["valor"] for y in rows if y["indicador"] == "incidencia" and y["variable"] == var
                    and y["categoria"] == x["categoria"] and y["periodo"] == "2025T1"), None)
        if t25 is not None:
            est[x["categoria"]] = x["valor"] * esc_ocup * t25 / 100
    tot = sum(est.values())
    for c, v in est.items():
        add("informales", var, c, "2025T1", v, unidad="personas", nota=ILU)
        add("composicion_informales", var, c, "2025T1", v / tot * 100, nota=ILU)

# ---------- 6) Pobreza: intensidad ----------
for r in wb["Niveles pobreza"].iter_rows(min_row=2, values_only=True):
    if r[0]:
        add("intensidad_pobreza", "tramo_linea_pobreza", r[1], r[3], r[4], subgrupo=r[2])

# ---------- 7) Brecha salarial (texto del informe) ----------
NB = "Diferencia de ingresos entre asalariados informales y formales con iguales características observables"
add("brecha_salarial", "total", "Total", "2025T1", 39.0, nota=NB)
add("brecha_salarial", "total", "Total", "2026T1", 34.0, nota=NB)

# ---------- 8) América Latina ----------
NOTAS = {"Uruguay": "Dato de 4T 2025", "Ecuador": "Dato de 1T 2026",
         "Paraguay": "Solo ocupados no agrícolas"}
for r in wb["G14. Comparación regional"].iter_rows(min_row=3, max_row=12, values_only=True):
    add("incidencia", "pais", r[1], "2026T2", r[2] * 100, nota=NOTAS.get(r[1], ""))

# ---------- salida ----------
cols = ["indicador", "variable", "categoria", "subgrupo", "periodo", "valor", "unidad", "nota"]
with open(OUT / "informalidad.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.DictWriter(f, fieldnames=cols, delimiter=";"); w.writeheader(); w.writerows(rows)
with open(OUT / "aglomerados.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.DictWriter(f, fieldnames=["aglomerado", "region", "lat", "lon"], delimiter=";")
    w.writeheader(); w.writerows(ref)
print(len(rows), "filas")
