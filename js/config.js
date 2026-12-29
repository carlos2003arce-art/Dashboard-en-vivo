/* ============================================================
   CONFIGURACIÓN: este es el archivo que se edita para adaptar
   el dashboard. No hace falta tocar los demás.
   ============================================================ */
window.CONFIG = {
  // --- Fuente de datos (Supabase) ---
  apiUrl: 'https://db.lanimalier.cl',
  // Déjela vacía. En su computador la clave se lee del archivo .env y,
  // publicado, de las variables de Vercel a través de /api/datos.
  apiKey: '',
  sitioTienda: 'https://lanimalier.cl', // de aquí salen las fotos de productos

  // --- Ritmo de actualización, en segundos ---
  refresco: { ventas: 5, resumen: 10, operacion: 60, historico: 300 },

  // --- Negocio ---
  metaDiaria: 0,          // en pesos. 0 = usa el promedio de los últimos 7 días
  rangoInicial: 7,        // 7, 14, 30 o 0 (todo)
  diasStockCritico: 10,   // bajo estos días de cobertura se marca en alerta
  metaDespachoATiempo: 90, // en %

  // --- Presentación en pantalla grande ---
  segundosPorVista: 20,

  // --- Asistente ---
  asistente: {
    nombre: 'Colette',
    idioma: 'es-CL',
    modeloGemini: 'gemini-3.8-flash',
    modeloRespaldo: 'gemini-3.5-flash-lite', // se usa si el principal está saturado o tarda
    segundosEspera: 8,
    modeloVozGemini: 'gemini-3.8-flash-tts',
    estiloVoz: 'cálida, elegante y clara, en español de Chile',
    vocesGemini: {
      Sulafat: 'cálida', Kore: 'firme', Aoede: 'ligera', Leda: 'juvenil', Zephyr: 'brillante',
      Achernar: 'suave', Vindemiatrix: 'delicada', Despina: 'tersa', Callirrhoe: 'relajada', Autonoe: 'brillante',
      Erinome: 'clara', Laomedeia: 'animada', Gacrux: 'madura', Pulcherrima: 'directa', Puck: 'animada',
      Charon: 'informativa', Fenrir: 'entusiasta', Orus: 'firme', Enceladus: 'susurrada', Iapetus: 'clara',
      Umbriel: 'relajada', Algieba: 'tersa', Algenib: 'grave', Rasalgethi: 'informativa', Alnilam: 'firme',
      Schedar: 'pareja', Achird: 'amistosa', Zubenelgenubi: 'casual', Sadachbia: 'vivaz', Sadaltager: 'experta'
    }
  }
};
