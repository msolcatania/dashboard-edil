# EDIL Datos

Portal de tableros interactivos de los informes de EDIL (IIEP UBA-CONICET). Es un sitio estático: no necesita servidor ni base de datos y se publica gratis con GitHub Pages.

## Estructura

```
index.html            portada del portal (toma el último dato de cada informe)
assets/edil.css       diseño compartido por todos los tableros
assets/fonts/         tipografías Figtree y Schibsted Grotesk
assets/vendor/        librerías (d3, html-to-image)
informalidad/         tablero del informe trimestral de empleo informal
formal/               tablero del informe mensual de empleo formal
herramientas/         scripts para armar las bases a partir de los Excel
```

Cada informe tiene su color de pastilla del logo: informalidad, coral; empleo formal, azul petróleo. La pastilla naranja queda libre para un próximo informe.

## Probarlo en la computadora

Los navegadores no dejan leer los CSV si se abre un `index.html` con doble clic. Desde la carpeta del repositorio:

```
python -m http.server 8000
```

y abrir `http://localhost:8000`.

## Contador de visitas

En cada `index.html` hay un bloque comentado de GoatCounter con las instrucciones. No usa cookies y no muestra nada a quien visita el sitio.

---

# Empleo formal (mensual)

## Cómo actualizar cada mes

1. Copiar los Excel del mes en una carpeta (por ejemplo `entrada/`): `SIPA_ordenado_*.xlsx`, `Indice_de_Salarios_*.xlsx`, `Salario_mínimo_*.xlsx` y `Gráficos_resumen_*.xlsx`.
2. Correr el script (necesita Python con `openpyxl`: `pip install openpyxl`):
   ```
   python herramientas/armar_base_formal.py entrada formal/data
   ```
   Al terminar muestra el rango de meses de cada serie: conviene mirarlo para confirmar que llegó el mes nuevo.
3. En `formal/config.js`, actualizar `informe.edicion`, `informe.pdf` y, si corresponde, los meses `preliminares`.
4. Subir los cambios a GitHub (con GitHub Desktop: commit y push).

El script busca las hojas por nombre (`T.2.2`, `A.2.2`, `A.5.2`, `A.4`, `Hoja1`, `Empleo, EMAE Mensual`) y las columnas por su encabezado. Si se cambia el nombre de una hoja o de un encabezado, el script avisa cuál no encontró.

## Formato de `formal/data/formal.csv`

Formato largo, separado por punto y coma, decimales con punto. Una fila por dato.

| Columna | Qué contiene | Ejemplo |
|---|---|---|
| `indicador` | `empleo`, `remuneracion`, `indice_salarios_real`, `smvm`, `actividad` | `empleo` |
| `serie` | `modalidad`, `rama`, `provincia`, `sipa`, `indec`, `smvm`, `emae` | `rama` |
| `categoria` | Grupo dentro de la serie | `Industria` |
| `periodo` | Mes, formato AAAA-MM | `2026-08` |
| `valor` | Número | `1099.773` |
| `unidad` | `miles`, `pesos`, `pesos de <mes>`, `índice ...` | `miles` |
| `nota` | Aclaración opcional | |

## Qué se puede ajustar en `formal/config.js`

- `base_defecto`: mes base de las comparaciones (hoy noviembre de 2023). Quien visita lo puede cambiar.
- `preliminares`: meses que se marcan como preliminares.
- `modalidades`, `independientes` y `ramas`: nombres e íconos.

---

# Informalidad (trimestral)

Tablero interactivo que acompaña el informe trimestral *Panorama del empleo informal y la pobreza laboral* de EDIL (IIEP UBA-CONICET). Es un sitio estático: no necesita servidor ni base de datos, y se publica gratis con GitHub Pages.

### Archivos

```
informalidad/index.html              páginas y textos fijos
informalidad/config.js               lo que se edita cada trimestre (períodos, PDF, nombres de categorías)
informalidad/app.js                  lógica y gráficos (no hace falta tocarlo)
informalidad/data/informalidad.csv   TODOS los datos del tablero
informalidad/data/aglomerados.csv    región y coordenadas de cada aglomerado (no cambia)
informalidad/data/argentina.json     contorno del mapa de aglomerados (no cambia)
informalidad/data/america_latina.json  contorno de América Latina (no cambia)
```

### Cómo actualizar cada trimestre

1. Reemplazar `informalidad/data/informalidad.csv` por la base nueva (mismo formato, ver abajo).
2. En `informalidad/config.js`, actualizar `informe.edicion`, `informe.pdf` y los `periodos`.
3. Subir los cambios a GitHub. El sitio se actualiza solo en uno o dos minutos.

### Formato de la base `informalidad/data/informalidad.csv`

Formato largo, separado por punto y coma, decimales con punto, codificación UTF-8. Una fila por dato.

| Columna | Qué contiene | Ejemplo |
|---|---|---|
| `indicador` | Qué se mide (ver lista) | `incidencia` |
| `variable` | Corte | `edad` |
| `categoria` | Grupo dentro del corte | `Entre 16 y 24 años` |
| `subgrupo` | Segundo corte, para cruces (vacío si no hay) | `Mujeres` |
| `periodo` | Trimestre, formato AAAAT# | `2026T1` |
| `valor` | Número, sin símbolo de % | `68.87` |
| `unidad` | `%` o `personas` | `%` |
| `nota` | Aclaración opcional que se muestra en el tablero | `Dato de 4T 2025` |

### Indicadores

| `indicador` | Descripción | Cortes que usa el tablero |
|---|---|---|
| `incidencia` | Tasa de informalidad (% de informales en el grupo) | todos, `aglomerado`, `pais`; serie trimestral en `categ_ocupacional` (Total y Asalariado) |
| `composicion_informales` | Peso del grupo en el total de informales (suma 100) | todos los cortes |
| `informales` | Personas ocupadas informales | todos los cortes; `categ_ocupacional/Total` por trimestre |
| `ocupados` | Personas ocupadas | todos los cortes (define el tamaño de los círculos del mapa) |
| `variacion_informales` | Variación interanual de personas informales | `categ_ocupacional` |
| `composicion_empleo` | Composición del empleo total, formal e informal (`subgrupo`) | `categ_ocupacional` |
| `tasa_empleo` | Tasa de empleo | `total` |
| `trabajadores_hogares_pobres` | % de ocupados en hogares pobres | `formalidad` (Total, Formal, Informal) |
| `intensidad_pobreza` | Distribución según líneas de pobreza (`subgrupo` = Formal / Informal) | `tramo_linea_pobreza` |
| `brecha_salarial` | Brecha salarial de la informalidad (%) | `total` |

### Valores de `variable` y `categoria`

Los nombres de las categorías tienen que coincidir exactamente con los de `informalidad/config.js` (`orden`). Si cambia una etiqueta en Stata, hay que cambiarla también ahí.

- `categ_ocupacional`: Total, Asalariado, Cuenta propia, Patrón, Independientes, Trabajador familiar sin remuneración
- `genero`: Mujeres, Hombres
- `edad`: Entre 16 y 24 años, Entre 25 y 44 años, Entre 45 y 64 años, 65 años y más
- `educacion`: Hasta secundario incompleto, Secundario completo/Universitario incompleto, Universitario completo
- `region`: GBA, Pampeana, NOA, NEA, Cuyo, Patagonia
- `sector_economico`: Industria, Construcción, Comercio, Transporte y comunicaciones, Servicios financ. y prof., Servicios personales, Serv. Doméstico, Sector público, Otros
- `tamano_empresa`: Hasta 5 trabajadores, Entre 6 y 40 trabajadores, Más de 40 trabajadores
- `quintil_ingreso`: Quintil 1 a Quintil 5
- `aglomerado`: los 32 nombres de `data/aglomerados.csv`
- `pais`: nombre del país

### Cruces (mapa de calor)

Los cruces usan la misma base: `variable` = nombre del cruce, `categoria` = fila, `subgrupo` = columna. Por ejemplo, educación por sexo:

```
incidencia;educacion_genero;Universitario completo;Mujeres;2026T1;17.79;%;
informales;educacion_genero;Universitario completo;Mujeres;2026T1;331593;personas;
```

Cruces incluidos: `edad_genero`, `educacion_genero`, `educacion_tamano`, `educacion_region`. Para sumar uno nuevo, agregar las filas a la base y una entrada en `cruces` dentro de `informalidad/config.js`.

### Datos provisorios ilustrativos (reemplazar)

La composición y la cantidad de personas informales de **1T 2025 por grupo** (`composicion_informales` e `informales`, período `2025T1`) **no son datos reales**: son una estimación provisoria para mostrar cómo se ve el tablero. Están marcadas en la columna `nota` con la palabra `ILUSTRATIVO`, y el tablero muestra una etiqueta amarilla de "Dato provisorio ilustrativo" mientras existan. Al cargar los datos reales, la `nota` debe quedar vacía y la etiqueta desaparece sola.

### Qué se puede ajustar en `informalidad/config.js`

- `dimensiones`: cortos, orden de las categorías, nombres abreviados, íconos y notas al pie.
- `composicion_inicio`: qué cortes aparecen en "Quiénes son las personas informales".
- `cruces`: los cruces del mapa de calor.

Los íconos son de Phosphor Icons (licencia MIT) y están dentro de `index.html`. Para cambiar uno, alcanza con cambiar el nombre en `iconos` por otro de la lista que ya está en el archivo (por ejemplo `industria`, `comercio`, `asal`).
