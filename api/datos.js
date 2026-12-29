// Entrega datos de solo lectura sin exponer la clave. Variables: SUPABASE_URL y SUPABASE_ANON_KEY
// Solo acepta las consultas exactas que hace js/datos.js. Si agrega una allá, agréguela también aquí.
const permitir = require('./_comun');
const VENTAS = 'ventas?select=id,referencia,ocurrido_en,total,ciudad,region,fuente,piezas';
const FIJAS = { // consulta: segundos que puede reutilizarse la misma respuesta
  'rpc/house_now': 0, 'rpc/tablero_dia': 8, 'rpc/tablero_comunas': 8,
  'rpc/tablero_despachos': 45, 'rpc/tablero_carritos': 45, 'rpc/tablero_stock': 45, 'rpc/preguntas_negocio': 45,
  'calendario?select=fecha,feriado,evento_comercial&evento_comercial=not.is.null&order=fecha': 3600
};
const PAGINADAS = new Set([
  'embudo_diario?select=fecha,fuente,dispositivo,sesiones,vieron_producto,agregaron_bolsa,iniciaron_pago,compras,ingresos&order=fecha,fuente,dispositivo',
  'marketing_diario?select=*&order=fecha,canal',
  'vistas_producto?select=fecha,slug,vistas,agregaron_bolsa,unidades_vendidas&order=fecha,slug',
  'busquedas?select=fecha,termino,busquedas,con_resultados&order=fecha,termino',
  'campanas_correo?select=fecha,nombre,enviados,aperturas,clics,compras,ingresos&order=id',
  'products?select=slug,name,family,price&order=slug',
  'costos_producto?select=slug,costo_unitario&order=slug'
]);
function duracion(ruta) { // null = no permitida
  if (Object.prototype.hasOwnProperty.call(FIJAS, ruta)) return FIJAS[ruta];
  if (ruta.startsWith(VENTAS) && /^(&id=gt\.\d{1,12})?&order=id\.desc&limit=(12|40)$/.test(ruta.slice(VENTAS.length))) return 3;
  const p = ruta.match(/^(.+)&limit=5000&offset=\d{1,7}$/);
  return p && PAGINADAS.has(p[1]) ? 240 : null;
}
module.exports = async (req, res) => {
  if (!permitir(req, res, 'GET', 300)) return;
  const ruta = String((req.query || {}).ruta || ''), seg = duracion(ruta);
  if (seg == null) return res.status(400).json({ error: 'Consulta no permitida' });
  const { SUPABASE_URL: url, SUPABASE_ANON_KEY: k } = process.env;
  if (!url || !k) return res.status(500).json({ error: 'Faltan SUPABASE_URL o SUPABASE_ANON_KEY en el servidor' });
  try {
    const r = await fetch(`${url.trim().replace(/\/$/, '')}/rest/v1/${ruta}`, { headers: { apikey: k.trim(), Authorization: 'Bearer ' + k.trim() }, signal: AbortSignal.timeout(14000) });
    if (!r.ok) { console.error('Base', r.status, ruta.slice(0, 60)); return res.status(502).json({ error: 'La base respondió ' + r.status }); }
    res.setHeader('Cache-Control', seg ? `public, max-age=0, s-maxage=${seg}` : 'no-store');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.status(200).send(await r.text());
  } catch (e) { console.error('Base', e.message); res.status(502).json({ error: 'No se pudo consultar la base' }); }
};
