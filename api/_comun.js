// Protección básica compartida: solo atiende a la propia página y limita el ritmo por visitante.
const visitas = new Map();
module.exports = function permitir(req, res, metodo, max) {
  if (req.method !== metodo) { res.status(405).json({ error: 'Método no permitido' }); return false; }
  const origen = req.headers.origin;
  if (metodo === 'POST') {
    let host = ''; try { host = new URL(origen).host; } catch (e) { /* sin origen */ }
    if (host !== req.headers.host) { res.status(403).json({ error: 'Origen no permitido' }); return false; }
  }
  const ip = metodo + ' ' + String(req.headers['x-forwarded-for'] || '').split(',')[0], ahora = Date.now();
  const v = (visitas.get(ip) || []).filter((t) => ahora - t < 60000);
  if (v.length >= max) { res.status(429).json({ error: 'Demasiadas consultas' }); return false; }
  v.push(ahora); visitas.set(ip, v); if (visitas.size > 5000) visitas.clear();
  return true;
};
