"""Arma la base del tablero de empleo formal (formato largo) a partir de los Excel mensuales de EDIL.

Uso:
    python armar_base_formal.py CARPETA_CON_LOS_EXCEL CARPETA_DE_SALIDA

La carpeta de entrada tiene que tener los archivos del mes con estos nombres (o parecidos):
    SIPA_ordenado_*.xlsx, Indice_de_Salarios_*.xlsx, Salario_minimo_*.xlsx (o Salario_mínimo_*),
    Graficos_resumen_*.xlsx (o Gráficos_resumen_*)
Se leen las hojas por nombre y las columnas por su encabezado, así que tolera columnas agregadas.

Salida: formal.csv con columnas
    indicador;serie;categoria;periodo;valor;unidad;nota
"""
import csv, sys, glob, datetime, unicodedata, openpyxl
from pathlib import Path

IN, OUT = Path(sys.argv[1]), Path(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)

def norm(s):
    s = unicodedata.normalize("NFD", str(s or "")).encode("ascii", "ignore").decode().lower()
    return " ".join(s.replace("\n", " ").split())

def find(pattern):
    hits = [p for p in IN.iterdir() if norm(p.name).startswith(norm(pattern))]
    if not hits:
        sys.exit(f"No encontré un archivo que empiece con «{pattern}» en {IN}")
    return hits[0]

MESES = {"ene": 1, "feb": 2, "mar": 3, "abr": 4, "may": 5, "jun": 6, "jul": 7, "ago": 8, "sep": 9, "set": 9, "oct": 10, "nov": 11, "dic": 12}
def ym(v):
    """Convierte fechas de Excel, 'AAAA-MM' o 'mmm-aa' (ene-26) a 'AAAA-MM'."""
    if isinstance(v, (datetime.datetime, datetime.date)):
        return v.strftime("%Y-%m")
    if isinstance(v, str):
        t = v.strip().lower()
        if len(t) == 7 and t[4] == "-" and t[:4].isdigit():
            return t
        if len(t) in (6, 8) and t[3] == "-" and t[:3] in MESES and t[4:].isdigit():
            y = int(t[4:]); y = y + 2000 if y < 100 else y
            return f"{y}-{MESES[t[:3]]:02d}"
    return None

rows = []
def add(ind, serie, cat, per, val, unidad, nota=""):
    if val is None or isinstance(val, str):
        return
    rows.append(dict(indicador=ind, serie=serie, categoria=cat, periodo=per,
                     valor=round(float(val), 4), unidad=unidad, nota=nota))

def header_index(ws, header_row, wanted):
    """Devuelve {nombre_salida: índice de columna} buscando por el texto del encabezado.
    Busca la fila de encabezados en las primeras 12 filas (header_row es solo una pista)."""
    for hr in [header_row] + list(range(1, 13)):
        hdr = [norm(c) for c in next(ws.iter_rows(min_row=hr, max_row=hr, values_only=True))]
        out = {}
        for name, key in wanted.items():
            i = next((i for i, h in enumerate(hdr) if h.startswith(norm(key))), None)
            if i is None:
                break
            out[name] = i
        else:
            return out
    sys.exit(f"Hoja {ws.title}: no encontré las columnas {list(wanted.values())}")

sipa = openpyxl.load_workbook(find("SIPA_ordenado"), data_only=True)

# ---------- 1) Empleo por modalidad (T.2.2), miles de personas, sin estacionalidad ----------
ws = sipa["T.2.2"]
cols = header_index(ws, 2, {
    "Privado": "Empleo asalariado en el sector privado", "Público": "Empleo asalariado en el sector público",
    "Casas particulares": "Empleo en casas particulares", "Autónomos": "Trabajo Independientes Autónomos",
    "Monotributo": "Trabajo Independientes Monotributo", "Monotributo social": "Trabajo Independientes Monotributo Social",
    "Total registrados": "Total", "Asalariados": "Total asalariados"})
for r in ws.iter_rows(min_row=3, values_only=True):
    p = ym(r[0])
    if not p or not isinstance(r[cols["Privado"]], (int, float)) or r[cols["Privado"]] < 1000:
        continue  # el bloque de índices al final de la hoja no se usa
    for k, i in cols.items():
        add("empleo", "modalidad", k, p, r[i], "miles")

# ---------- 2) Privado por rama (A.2.2), agrupado en las 13 ramas del informe ----------
ws = sipa["A.2.2"]
RAMAS = {  # rama del informe: columnas de la hoja que la forman
    "Agro y pesca": ["Agricultura", "Pesca"], "Minería": ["Explotación de minas"], "Industria": ["Industrias manufactureras"],
    "Electricidad, gas y agua": ["Suministro de electricidad"], "Construcción": ["Construcción"], "Comercio": ["Comercio y reparaciones"],
    "Hoteles y restaurantes": ["Hoteles y restaurantes"], "Transporte y comunicaciones": ["Transporte"],
    "Intermediación financiera": ["Intermediación financiera"], "Servicios inmobiliarios y empresariales": ["Actividades inmobiliarias"],
    "Enseñanza": ["Enseñanza"], "Salud": ["Servicios sociales"], "Servicios personales": ["Servicios comunitarios"],
    "Total": ["Total"]}
flat = {f"{k}|{c}": c for k, cs in RAMAS.items() for c in cs}
idx = header_index(ws, 3, flat)
for r in ws.iter_rows(min_row=4, values_only=True):
    p = ym(r[0])
    if not p or not isinstance(r[1], (int, float)):
        continue
    for rama, cs in RAMAS.items():
        vals = [r[idx[f"{rama}|{c}"]] for c in cs]
        if all(isinstance(v, (int, float)) for v in vals):
            add("empleo", "rama", rama, p, sum(vals), "miles")

# ---------- 3) Privado por provincia (A.5.2) ----------
ws = sipa["A.5.2"]
PROV = {"BUENOS AIRES": "Buenos Aires", "Cdad. Autónoma de Buenos Aires": "Ciudad Autónoma de Buenos Aires", "CATAMARCA": "Catamarca",
        "CHACO": "Chaco", "CHUBUT": "Chubut", "CÓRDOBA": "Córdoba", "CORRIENTES": "Corrientes", "ENTRE RÍOS": "Entre Ríos",
        "FORMOSA": "Formosa", "JUJUY": "Jujuy", "LA PAMPA": "La Pampa", "LA RIOJA": "La Rioja", "MENDOZA": "Mendoza",
        "MISIONES": "Misiones", "NEUQUÉN": "Neuquén", "RÍO NEGRO": "Río Negro", "SALTA": "Salta", "SAN JUAN": "San Juan",
        "SAN LUIS": "San Luis", "SANTA CRUZ": "Santa Cruz", "SANTA FE": "Santa Fe", "SANTIAGO DEL ESTERO": "Santiago del Estero",
        "TIERRA DEL FUEGO": "Tierra del Fuego", "TUCUMÁN": "Tucumán", "TOTAL PAIS": "Total"}
idx = header_index(ws, 3, {v: k for k, v in PROV.items()})
for r in ws.iter_rows(min_row=4, values_only=True):
    p = ym(r[0])
    if not p or not isinstance(r[1], (int, float)):
        continue
    for name, i in idx.items():
        add("empleo", "provincia", name, p, r[i], "miles")

# ---------- 4) Remuneración SIPA, sector privado (A.4) ----------
ws = sipa["A.4"]
c = header_index(ws, 3, {"med": "Remuneración mediana - sin estacionalidad", "prom": "Remuneración promedio - sin estacionalidad",
                         "ipc": "IPC (", "real": "Remuneración real promedio"})
ultimo_ipc = None
for r in ws.iter_rows(min_row=4, values_only=True):
    p = ym(r[0])
    if not p:
        continue
    add("remuneracion", "sipa", "Promedio nominal", p, r[c["prom"]], "pesos")
    add("remuneracion", "sipa", "Promedio real", p, r[c["real"]], "pesos constantes")
    add("remuneracion", "sipa", "Mediana nominal", p, r[c["med"]], "pesos")
    if isinstance(r[c["med"]], (int, float)) and isinstance(r[c["ipc"]], (int, float)) and r[c["ipc"]]:
        add("remuneracion", "sipa", "Mediana real", p, r[c["med"]] / r[c["ipc"]], "pesos constantes")

# ---------- 5) Índice de salarios INDEC, real (base oct-2015=100) ----------
ws = openpyxl.load_workbook(find("Indice_de_Salarios"), data_only=True)["Hoja1"]
c = header_index(ws, 2, {"Privado": "Gráfico privado", "Público": "Gráfico público"})
for r in ws.iter_rows(min_row=3, values_only=True):
    p = ym(r[0])
    if p:
        for k, i in c.items():
            add("indice_salarios_real", "indec", k, p, r[i], "índice oct-2015=100")

# ---------- 6) Salario mínimo, vital y móvil ----------
ws = openpyxl.load_workbook(find("Salario_m"), data_only=True)["Hoja1"]
c = header_index(ws, 1, {"real": "SMIN real", "nom": "Smin nominal"})
for r in ws.iter_rows(min_row=2, values_only=True):
    p = ym(r[2]) if len(r) > 2 else None
    if p:
        add("smvm", "smvm", "Real", p, r[c["real"]], "pesos constantes")
        add("smvm", "smvm", "Nominal", p, r[c["nom"]], "pesos")

# ---------- 7) Actividad (EMAE desestacionalizado) ----------
ws = openpyxl.load_workbook(find("Gr"), data_only=True)["Empleo, EMAE Mensual"]
c = header_index(ws, 1, {"emae": "Emae Desestacionalizada"})
vistos = set()
for r in ws.iter_rows(min_row=2, values_only=True):
    p = ym(r[0])
    if p and p not in vistos and isinstance(r[c["emae"]], (int, float)):
        vistos.add(p)
        add("actividad", "emae", "EMAE", p, r[c["emae"]], "índice 2004=100")

# ---------- unidades de las series reales: "pesos de <mes base>" ----------
MES_TXT = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]
def base_real(cat_real, cat_nom):
    reales = {d["periodo"]: d["valor"] for d in rows if d["categoria"] == cat_real}
    nominales = {d["periodo"]: d["valor"] for d in rows if d["categoria"] == cat_nom}
    iguales = [p for p in reales if p in nominales and abs(reales[p] - nominales[p]) < 0.5]
    if not iguales:
        return "pesos constantes"
    p = max(iguales)
    return f"pesos de {MES_TXT[int(p[5:]) - 1]} de {p[:4]}"
u_sipa = base_real("Promedio real", "Promedio nominal")
u_smvm = base_real("Real", "Nominal")
for d in rows:
    if d["unidad"] == "pesos constantes":
        d["unidad"] = u_smvm if d["indicador"] == "smvm" else u_sipa

# ---------- salida ----------
rows.sort(key=lambda d: (d["indicador"], d["serie"], d["categoria"], d["periodo"]))
cols_out = ["indicador", "serie", "categoria", "periodo", "valor", "unidad", "nota"]
with open(OUT / "formal.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.DictWriter(f, fieldnames=cols_out, delimiter=";")
    w.writeheader()
    w.writerows(rows)

# resumen para chequear
from collections import defaultdict
rng = defaultdict(list)
for d in rows:
    rng[(d["indicador"], d["serie"])].append(d["periodo"])
print(f"{len(rows)} filas")
for k, v in sorted(rng.items()):
    print(f"  {k[0]:22} {k[1]:10} {min(v)} a {max(v)}")
