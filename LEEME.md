# Dashboard en vivo de L'Animalier

Software propio en HTML, CSS y JavaScript. No usa Power BI, Tableau ni librerías externas.

## Abrirlo

Haga doble clic en `iniciar.bat`. Se abre en `http://localhost:8080`. Use Chrome o Edge para hablarle al asistente.

## Qué archivo cambiar

| Quiero cambiar | Archivo |
|---|---|
| Meta diaria, frecuencia de actualización, alertas, nombre y voces del asistente | `js/config.js` |
| Colores (primeras líneas) y estilos | `css/estilos.css` |
| Preguntas de negocio, respuestas y fórmulas | `js/datos.js`, bloque `PREGUNTAS` |
| Orden de los paneles y vistas | `js/app.js`, bloque `VISTAS` |
| Tipos de gráfico | `js/graficos.js` |
| Mapa de Chile (comportamiento) | `js/mapa.js`. Las formas de `mapa-chile.js` y `mapa-comunas.js` son generadas: no se editan |
| Fichas de producto y canal, ampliar y buscador | `js/detalle.js` |
| Conversación y voz | `js/asistente.js` |

## Atajos

- **Ctrl + K** o **/**: buscar preguntas, productos, canales y acciones.
- **1 a 6**: cambiar de sección. **V**: hablarle al asistente. **Esc**: cerrar o volver a todo Chile.
- **Clic en una región** del mapa: ver sus comunas. **Clic en un producto o canal**: abrir su ficha.
- **Arrastrar** sobre la facturación diaria: sumar esos días.

## Asistente

- **Motor local:** funciona sin clave. Responde las 24 preguntas del dashboard y órdenes como "muéstrame marketing", "últimos 30 días" o "modo oscuro".
- **Gemini con mi clave:** responde preguntas abiertas y habilita 30 voces. Se activa en Ajustes. La clave se obtiene en Google AI Studio y queda solo en ese navegador.
- **IA del servidor:** usa Gemini o NVIDIA con la clave guardada en el hosting. Solo funciona una vez publicado. NVIDIA responde texto; la voz será la del navegador, salvo que también exista `GEMINI_API_KEY`.

Con Gemini o NVIDIA se envía a ese proveedor la pregunta y un resumen de cifras agregadas, sin datos de clientes individuales. El reconocimiento de voz lo procesa el proveedor del navegador (Google o Microsoft).

## Publicarlo en la web

El camino es: su computador > GitHub > Vercel. Cada cambio que suba a GitHub se publica solo.

**Claves:** nunca van en el código. En su computador están en `.env`, que Git ignora. En Vercel van en Settings > Environment Variables:

| Variable | Uso | ¿Obligatoria? |
|---|---|---|
| `SUPABASE_URL` | `https://db.lanimalier.cl` | Sí |
| `SUPABASE_ANON_KEY` | Clave de la base (la misma de `.env`) | Sí |
| `GEMINI_API_KEY` | Respuestas y voces de Gemini | Para la IA |
| `NVIDIA_API_KEY` | Alternativa para las respuestas | No |
| `IA_PROVEEDOR` | `gemini` o `nvidia`, si configuró ambas | No |

Si cambia una variable, vuelva a desplegar (Deployments > Redeploy) para que se aplique.

**En otro computador:** copie `.env.ejemplo` como `.env` y complete la clave de la base.

**Consultas permitidas:** `/api/datos` solo acepta las consultas exactas listadas en `api/datos.js`. Si modifica o agrega una consulta en `js/datos.js`, actualícela también ahí o fallará al publicar.

Cualquiera que tenga el enlace verá las cifras, y cada pregunta a la IA consume su cuota. El límite por visitante es básico: fije también un tope de gasto en el proveedor.
## Cómo se calculan las cifras

- **Hora:** la base trabaja con su propia hora y el dashboard la respeta, así que puede diferir de la de su reloj.
- **Cierre estimado:** facturación total de ayer × (lo de hoy ÷ lo de ayer a la misma hora).
- **Meta:** promedio de los últimos 7 días completos, salvo que fije una en `config.js`.
- **MER:** facturación total ÷ inversión publicitaria total. **ROAS:** ventas atribuidas al canal ÷ inversión del canal.
- **Margen:** (precio de lista − costo) × unidades. No descuenta IVA, despacho ni descuentos.
- **Equilibrio:** 1 ÷ margen. Bajo ese ROAS, el canal gasta más de lo que deja.
- **Días incompletos:** los que facturan menos del 25% de la mediana se excluyen de promedios y comparaciones.
- **"Acumulado de la base":** cifras que la API entrega ya sumadas; no responden al filtro de período.
