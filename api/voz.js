// Voz natural con Gemini al publicar. Variable: GEMINI_API_KEY
const permitir = require('./_comun');
module.exports = async (req, res) => {
  if (!permitir(req, res, 'POST', 12)) return;
  const { texto, voz } = req.body || {};
  if (typeof texto !== 'string' || !texto || texto.length > 1200 || !/^[A-Za-z]{3,20}$/.test(voz || '')) return res.status(400).json({ error: 'Consulta no válida' });
  try {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST', signal: AbortSignal.timeout(35000), headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify({
        model: process.env.GEMINI_MODELO_VOZ || 'gemini-3.8-flash-tts',
        input: [{ type: 'user_input', content: [{ type: 'text', text: texto, annotations: [{ type: 'speech_metadata', style: 'cálida, elegante y clara, en español de Chile' }] }] }],
        response_format: { type: 'audio' }, generation_config: { speech_config: [{ voice: voz }] }
      })
    });
    if (!r.ok) { console.error('Voz', r.status, (await r.text()).slice(0, 300)); return res.status(502).json({ error: 'La voz no respondió' }); }
    res.status(200).json(await r.json());
  } catch (e) { console.error(e.message); res.status(502).json({ error: 'La voz no respondió' }); }
};
