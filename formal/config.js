/* =====================================================================
   CONFIGURACIÓN DEL TABLERO DE EMPLEO FORMAL: lo que se toca cada mes,
   además de reemplazar data/formal.csv (lo arma herramientas/armar_base_formal.py).
   ===================================================================== */
window.EDIL_FORMAL = {
  informe: {
    titulo: "Panorama del empleo asalariado formal y de las remuneraciones",
    edicion: "informe de noviembre de 2026",
    pdf: "https://economicas.uba.ar/iiep/wp-content/uploads/InformeEDIL-NOV-2026.pdf"
  },

  // Mes base por defecto para las comparaciones "desde un mes base" (AAAA-MM). Quien visita lo puede cambiar.
  base_defecto: "2023-11",

  // Datos preliminares: se marcan en el tablero. Formato { "indicador|categoria": ["AAAA-MM", ...] }
  preliminares: {
    "remuneracion|Promedio real": ["2026-09"],
    "remuneracion|Promedio nominal": ["2026-09"]
  },

  // Modalidades de empleo (en el orden de las tarjetas)
  modalidades: [
    { id: "Asalariados", nombre: "Total asalariados registrados", corto: "Total asalariados", icono: "personas" },
    { id: "Privado", nombre: "Asalariados del sector privado", corto: "Sector privado", icono: "privado" },
    { id: "Público", nombre: "Asalariados del sector público", corto: "Sector público", icono: "publico" },
    { id: "Casas particulares", nombre: "Asalariados de casas particulares", corto: "Casas particulares", icono: "casas" }
  ],
  independientes: [
    { id: "Autónomos", corto: "Autónomos" },
    { id: "Monotributo", corto: "Monotributo" },
    { id: "Monotributo social", corto: "Monotributo social" }
  ],

  // Ramas del sector privado: nombre en la base y su ícono
  ramas: {
    "Agro y pesca": "agro", "Minería": "mineria", "Industria": "industria", "Electricidad, gas y agua": "ega",
    "Construcción": "construccion", "Comercio": "comercio", "Hoteles y restaurantes": "hoteles",
    "Transporte y comunicaciones": "transporte", "Intermediación financiera": "financiera",
    "Servicios inmobiliarios y empresariales": "inmob", "Enseñanza": "ensenanza", "Salud": "salud",
    "Servicios personales": "personales"
  }
};
