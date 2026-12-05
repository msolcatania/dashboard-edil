/* =====================================================================
   CONFIGURACIÓN DEL TABLERO: lo único que hay que tocar cada trimestre,
   además de reemplazar los archivos de la carpeta data/.
   ===================================================================== */
window.EDIL_CONFIG = {
  informe: {
    titulo: "Panorama del empleo informal y la pobreza laboral",
    edicion: "informe de septiembre de 2026",
    pdf: "https://economicas.uba.ar/iiep/wp-content/uploads/Informe-Informalidad-Sep.pdf",
    anio: 2026
  },

  // Períodos que usa cada parte del tablero (formato AAAAT#)
  periodos: {
    general: { actual: "2026T2", anterior: "2025T2" },   // tasas generales y categoría ocupacional
    grupos:  { actual: "2026T1", anterior: "2025T1" }    // cortes por grupo, aglomerados y pobreza
  },

  // Cortes de la sección "Explorar por grupo", en el orden del menú.
  // "orden": orden natural de las categorías. "cortos": nombres abreviados (opcional).
  // "referencia": qué tasa se dibuja como línea de referencia.
  dimensiones: [
    { id: "genero", nombre: "Sexo", orden: ["Mujeres", "Hombres"], referencia: "total",
      iconos: { "Mujeres": "mujer", "Hombres": "hombre" } },
    { id: "edad", nombre: "Edad", orden: ["Entre 16 y 24 años", "Entre 25 y 44 años", "Entre 45 y 64 años", "65 años y más"],
      cortos: { "Entre 16 y 24 años": "16 a 24 años", "Entre 25 y 44 años": "25 a 44 años", "Entre 45 y 64 años": "45 a 64 años" },
      referencia: "total" },
    { id: "educacion", nombre: "Nivel educativo",
      orden: ["Hasta secundario incompleto", "Secundario completo/Universitario incompleto", "Universitario completo"],
      cortos: { "Secundario completo/Universitario incompleto": "Secundario completo o universitario incompleto" },
      referencia: "total" },
    { id: "sector_economico", nombre: "Rama de actividad",
      orden: ["Industria", "Construcción", "Comercio", "Transporte y comunicaciones", "Servicios financ. y prof.", "Servicios personales", "Serv. Doméstico", "Sector público", "Otros"],
      cortos: { "Servicios financ. y prof.": "Servicios financieros y profesionales", "Serv. Doméstico": "Servicio doméstico" },
      nota: "«Otros» incluye actividades primarias, otros servicios sociales, otros servicios y reparaciones.",
      iconos: { "Industria": "industria", "Construcción": "construccion", "Comercio": "comercio", "Transporte y comunicaciones": "transporte",
        "Servicios financ. y prof.": "financieros", "Servicios personales": "personales", "Serv. Doméstico": "domestico", "Sector público": "publico", "Otros": "otros" },
      referencia: "total" },
    { id: "tamano_empresa", nombre: "Tamaño de empresa",
      orden: ["Hasta 5 trabajadores", "Entre 6 y 40 trabajadores", "Más de 40 trabajadores"],
      nota: "Excluye a quienes no saben o no responden el tamaño del establecimiento.",
      iconos: { "Hasta 5 trabajadores": "t1", "Entre 6 y 40 trabajadores": "t2", "Más de 40 trabajadores": "t3" },
      referencia: "total" },
    { id: "region", nombre: "Región", orden: ["GBA", "Pampeana", "NOA", "NEA", "Cuyo", "Patagonia"],
      cortos: { "GBA": "Gran Buenos Aires", "NOA": "Noroeste (NOA)", "NEA": "Noreste (NEA)" },
      referencia: "total" },
    { id: "quintil_ingreso", nombre: "Quintil de ingresos (asalariados)",
      orden: ["Quintil 1", "Quintil 2", "Quintil 3", "Quintil 4", "Quintil 5"],
      cortos: { "Quintil 1": "Quintil 1 (menores ingresos)", "Quintil 5": "Quintil 5 (mayores ingresos)" },
      nota: "Asalariados ordenados según el ingreso de su ocupación principal.",
      referencia: "asalariados" },
    { id: "categ_ocupacional", nombre: "Categoría ocupacional", general: true,
      orden: ["Asalariado", "Cuenta propia", "Patrón"],
      cortos: { "Asalariado": "Asalariados", "Patrón": "Patrones" },
      iconos: { "Asalariado": "asal", "Cuenta propia": "cp", "Patrón": "patron" },
      nota: "Datos del segundo trimestre. La cantidad de personas por categoría no está disponible en este corte.",
      referencia: "total" }
  ],

  // Cortes que forman el bloque "Quiénes son las personas informales" (inicio)
  composicion_inicio: ["genero", "edad", "educacion", "tamano_empresa", "region", "sector_economico"],

  // Cruces de dos variables (mapa de calor). "filas" usa el orden y los nombres cortos de esa dimensión.
  cruces: [
    { id: "edad_genero", nombre: "Edad y sexo", filas: "edad", columnas: ["Mujeres", "Hombres"],
      nota: "En mujeres, los tramos mayores son 45 a 59 años y 60 años y más." },
    { id: "educacion_genero", nombre: "Nivel educativo y sexo", filas: "educacion", columnas: ["Mujeres", "Hombres"] },
    { id: "educacion_tamano", nombre: "Nivel educativo y tamaño de empresa", filas: "educacion",
      columnas: ["Hasta 5 trabajadores", "Entre 6 y 40 trabajadores", "Más de 40 trabajadores"],
      cortos: { "Hasta 5 trabajadores": "Hasta 5", "Entre 6 y 40 trabajadores": "6 a 40", "Más de 40 trabajadores": "Más de 40" } },
    { id: "educacion_region", nombre: "Nivel educativo y región", filas: "educacion",
      columnas: ["GBA", "Pampeana", "NOA", "NEA", "Cuyo", "Patagonia"] }
  ],

  // Textos de la sección de ingresos
  brecha_ejemplo: "Por cada $100.000 que gana un asalariado formal, uno informal con las mismas características gana alrededor de ${informal}.",

  // Huecos de la serie larga de asalariados
  nota_serie: "Sin datos en 3T 2007 y entre 3T 2015 y 1T 2016."
};
