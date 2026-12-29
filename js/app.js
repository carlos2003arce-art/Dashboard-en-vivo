/* Vistas, actualización en vivo y navegación. */
(function () {
  const { S, F, N, carga, memo, PREGUNTAS, responder, delta } = D, { h } = G, C = CONFIG;
  const $ = (q) => document.querySelector(q);
  const foto = (slug, w = 256) => `${C.sitioTienda}/_next/image?url=${encodeURIComponent(`/img/${slug}-1.webp`)}&w=${w}&q=75`;
  const calmo = matchMedia('(prefers-reduced-motion: reduce)');
  const pre = Object.fromEntries(PREGUNTAS.map((p) => [p.id, p]));

  /* ---------- Paneles: pregunta + respuesta + gráfico ---------- */
  const paneles = {}, olvidar = (c) => { c._m = c._barras = c._pts = c._cols = null; };
  function panel(id, ancho, o = {}) {
    const cuerpo = h('div', { class: 'cuerpo' }), resp = h('p', { class: 'resp' }, 'Calculando…');
    const btn = h('button', { class: 'enlace', type: 'button', 'aria-pressed': 'false', onclick() { P.enTabla = !P.enTabla; btn.textContent = P.enTabla ? 'Ver gráfico' : 'Ver tabla'; btn.setAttribute('aria-pressed', P.enTabla); olvidar(cuerpo); pintar(id, true); } }, 'Ver tabla');
    const el = h('article', { class: `panel a${ancho} ${o.clase || ''}`, id: 'p-' + id }, h('header', null, h('h3', null, pre[id].q), resp, h('button', { type: 'button', class: 'amp', title: 'Ampliar', 'aria-label': 'Ampliar o reducir: ' + pre[id].q, onclick: () => DETALLE.abierto ? DETALLE.reducir() : DETALLE.ampliar(id) }, G.s('svg', { width: 16, height: 16, viewBox: '0 0 16 16', 'aria-hidden': 'true' }, G.s('path', { d: 'M9.5 2.5h4v4M6.5 13.5h-4v-4M13.5 2.5l-4.5 4.5M2.5 13.5l4.5-4.5' }), G.s('path', { d: 'M3 3l10 10M13 3L3 13' })))), cuerpo, h('footer', null, h('span', null, o.nota || ''), btn));
    const P = paneles[id] = { el, cuerpo, resp, ...o };
    return el;
  }
  function pintar(id, forzar) {
    const P = paneles[id]; if (!P || !P.listo()) return;
    const w = P.cuerpo.clientWidth, d = P.datos(), firma = JSON.stringify(d) + w;
    const t = responder(pre[id]); if (t) P.resp.textContent = t;
    if (!forzar && firma === P.firma) return; // sin cambios: no se redibuja
    P.firma = firma;
    if (P.enTabla) G.tabla(P.cuerpo, P.cols, P.filas(d)); else P.dibujo(P.cuerpo, d);
    if (P.datosEl) G.tabla(P.datosEl, P.cols, P.filas(d)); // ampliado: gráfico y datos a la vez
  }

  const hayDia = () => S.dia && S.comunas, hayH = () => S.embudo, hayO = () => S.preg;
  const barras = (fn, op) => ({ dibujo: (el, d) => G.barras(el, d.map(fn), typeof op === 'function' ? op() : op) });
  const previa = (d) => { // mismos días del período anterior
    if (!S.rango) return null; const m = new Map(memo().serie.filter((x) => !x.incompleto).map((x) => [x.fecha, x.ingresos]));
    return { nombre: 'Período anterior', y: d.map((x) => { const v = m.get(D.masDias(x.x, -S.rango)); return v == null ? null : v; }) };
  };
  const ACUM = 'Acumulado de la base, no cambia con el período';

  const VISTAS = {
    vivo: {
      titulo: 'En vivo', bajada: 'Lo que está pasando en la tienda en este momento',
      armar: () => [
        h('section', { class: 'heroe a8' },
          h('div', { class: 'heroe-num' }, h('span', { class: 'rot' }, 'Facturado hoy'), h('strong', { id: 'k-fact' }, '—'), h('p', { class: 'delta-l' }, h('span', { id: 'k-delta', class: 'delta' }), h('span', { id: 'k-mas', 'aria-hidden': 'true' }))),
          h('div', { class: 'meta' }, h('div', { class: 'meta-txt' }, h('span', { id: 'meta-a' }), h('span', { id: 'meta-b' })), h('div', { class: 'meta-pista' }, h('i', { id: 'meta-proy' }), h('i', { id: 'meta-hoy' }))),
          h('dl', { class: 'kpis' }, [['ventas', 'Ventas'], ['ticket', 'Ticket promedio'], ['uni', 'Unidades'], ['conv', 'Conversión'], ['mer', 'MER (venta ÷ inversión)']].map(([k, t]) => h('div', null, h('dt', null, t), h('dd', { id: 'k-' + k }, '—'), h('small', { id: 's-' + k }))))),
        panel('donde', 4, { clase: 'alto2', nota: 'Hoy. Más intenso, más venta. Toque una región para acercarse', listo: hayDia, datos: () => S.comunas, dibujo: G.mapa, cols: ['Comuna', 'Región', 'Ventas', 'Facturado'], filas: (d) => d.map((c) => [c.ciudad, c.region, F.num(c.n), F.clp(c.total)]) }),
        panel('hora', 8, { nota: 'Hoy, hora de la tienda. La hora en curso va en tono claro', listo: hayDia,
          datos: () => { const a = D.ahoraCasa().getUTCHours(); return Array.from({ length: 24 }, (_, i) => { const x = S.dia.por_hora.find((q) => q.hora === i) || { n: 0, total: 0 }; return { x: i, y: x.total, n: x.n, tenue: i === a }; }); },
          dibujo: (el, d) => G.columnas(el, d.map((x) => ({ ...x, filas: [`${x.x}:00 a ${x.x}:59`, F.num(x.n) + ' ventas', x.tenue && 'Hora en curso'] })), { fmt: F.clp, etiqueta: 'Facturación por hora' }),
          cols: ['Hora', 'Ventas', 'Facturado'], filas: (d) => d.filter((x) => x.y).map((x) => [x.x + ':00', F.num(x.n), F.clp(x.y)]) }),
        h('article', { class: 'panel a6 entrada' }, h('header', null, h('h3', null, 'Ventas entrando'), h('p', { class: 'resp', id: 'pulso-txt' }, 'Esperando la próxima venta')), h('ol', { id: 'feed' })),
        panel('fuenteHoy', 6, { nota: 'Facturado hoy por origen', listo: hayDia, datos: () => [...S.dia.fuentes].sort((a, b) => b.total - a.total), ...barras((x) => ({ nombre: F.cap(x.nombre), valor: x.total, texto: F.clp(x.total), detalle: [F.num(x.n) + ' ventas'], clic: () => DETALLE.canal(x.nombre) })), cols: ['Origen', 'Ventas', 'Facturado'], filas: (d) => d.map((x) => [F.cap(x.nombre), F.num(x.n), F.clp(x.total)]) })
      ],
      extra: heroe
    },
    marketing: {
      titulo: 'Marketing', bajada: 'Qué trae ventas y qué solo gasta', filtro: true,
      armar: () => [
        tira([['Facturación diaria', (a) => F.clp(a.ingresosDia), 'ingresosDia', 1], ['Inversión diaria', (a) => F.clp(a.inversionDia), 'inversionDia', 0], ['MER', (a) => F.veces(a.mer), 'mer', 1], ['Conversión', (a) => F.pct(a.conv, 2), 'conv', 1], ['Ticket promedio', (a) => F.clp(a.ticket), 'ticket', 1]]),
        panel('tendencia', 12, { nota: 'Arrastre sobre el gráfico para sumar un tramo. Círculo vacío: día con datos incompletos, excluido de los promedios', listo: hayH,
          datos: () => { const ev = new Map((S.cal || []).map((c) => [c.fecha, c.evento_comercial])); return memo().serieR.map((x) => ({ x: x.fecha, y: x.ingresos, hueco: x.incompleto, nota: x.incompleto ? 'Datos incompletos' : ev.get(x.fecha) || F.num(x.compras) + ' compras' })); },
          dibujo: (el, d) => G.linea(el, d, { fmt: F.clp, alto: 250, etiqueta: 'Facturación diaria', sumar: true, serie: 'Este período', previa: previa(d) }), cols: ['Día', 'Facturado', 'Nota'], filas: (d) => d.map((x) => [F.dia(x.x), F.clp(x.y), x.nota]) }),
        panel('roas', 6, { nota: 'Ventas atribuidas ÷ inversión. Equilibrio según margen bruto a precio de lista, sin IVA ni descuentos', listo: hayH, datos: () => N.roas().map((x) => ({ ...x, eq: 1 / N.margenPct() })),
          dibujo: (el, d) => G.barras(el, d.map((x) => ({ nombre: F.cap(x.nombre), valor: Math.min(x.roas, 20), texto: F.veces(x.roas), texto2: x.roas > 20 ? 'barra recortada' : null, alerta: x.roas < x.eq ? 'Bajo el equilibrio' : null, detalle: [`Invertido: ${F.clp(x.inversion)}`, `Vendido: ${F.clp(x.ingresos)}`, `Costo por compra: ${F.clp(x.cpa)}`, x.roas > 20 && 'Barra recortada en 20x'], clic: () => DETALLE.canal(x.nombre) })), { max: 20, ref: { v: d[0].eq, t: 'Equilibrio ' + F.veces(d[0].eq) } }),
          cols: ['Canal', 'Inversión', 'Ventas', 'ROAS', 'Costo por compra'], filas: (d) => d.map((x) => [F.cap(x.nombre), F.clp(x.inversion), F.clp(x.ingresos), F.veces(x.roas), F.clp(x.cpa)]) }),
        panel('mer', 6, { nota: 'Facturación total ÷ inversión total, por día', listo: hayH, datos: () => memo().serieR.filter((x) => !x.incompleto && x.inversion).map((x) => ({ x: x.fecha, y: x.ingresos / x.inversion, nota: 'Inversión ' + F.clp(x.inversion) })),
          dibujo: (el, d) => G.linea(el, d, { fmt: F.veces, etiqueta: 'MER diario' }), cols: ['Día', 'MER', 'Nota'], filas: (d) => d.map((x) => [F.dia(x.x), F.veces(x.y), x.nota]) }),
        panel('ia', 6, { nota: 'Parte de la facturación que llega desde ChatGPT, Gemini, Perplexity y Copilot', listo: hayH, datos: () => N.serieIA(),
          dibujo: (el, d) => G.linea(el, d, { fmt: (v) => F.pct(v, 0), fmtTip: F.pct, clase: 'dos', etiqueta: 'Participación de la IA' }), cols: ['Día', 'Participación'], filas: (d) => d.map((x) => [F.dia(x.x), F.pct(x.y)]) }),
        panel('visibilidad', 6, { nota: ACUM, listo: hayO, datos: () => S.preg.visibilidad.asistentes, ...barras((x) => ({ nombre: F.cap(x.asistente), valor: x.pct, texto: x.pct + '%', detalle: ['de las consultas nos mencionan'] }), { max: 100 }), cols: ['Asistente', 'Nos menciona'], filas: (d) => d.map((x) => [F.cap(x.asistente), x.pct + '%']) }),
        panel('correo', 12, { nota: 'Ventas atribuidas a cada correo en el período', listo: hayH, datos: () => N.correos().slice(0, 8), ...barras((x) => ({ nombre: x.nombre, valor: x.ingresos, texto: F.clp(x.ingresos), detalle: [`${F.num(x.enviados)} enviados`, `${F.pct(x.aperturas / (x.enviados || 1), 0)} de aperturas`, `${F.clp(x.porMil)} por cada mil envíos`] })), cols: ['Correo', 'Enviados', 'Aperturas', 'Compras', 'Ventas'], filas: (d) => d.map((x) => [x.nombre, F.num(x.enviados), F.num(x.aperturas), F.num(x.compras), F.clp(x.ingresos)]) })
      ]
    },
    clientes: {
      titulo: 'Clientes', bajada: 'Cómo compran y quiénes vuelven', filtro: true,
      armar: () => [
        panel('embudo', 7, { nota: 'El porcentaje indica cuántos avanzan desde el paso anterior', listo: hayH, datos: () => N.embudo(), ...barras((x, i) => ({ nombre: x.nombre, valor: x.valor, texto: F.corto(x.valor), texto2: i ? F.pct(x.paso, 0) : null, detalle: [F.num(x.valor), i ? F.pct(x.paso) + ' desde el paso anterior' : null] })), cols: ['Paso', 'Personas', 'Avanza'], filas: (d) => d.map((x) => [x.nombre, F.num(x.valor), F.pct(x.paso)]) }),
        panel('dispositivo', 5, { nota: 'Compras ÷ visitas', listo: hayH, datos: () => N.dispositivos(), ...barras((x) => ({ nombre: F.cap(x.nombre), valor: x.conv, texto: F.pct(x.conv, 2), detalle: [F.num(x.sesiones) + ' visitas', F.clp(x.ingresos) + ' vendidos'] })), cols: ['Dispositivo', 'Visitas', 'Conversión', 'Ventas'], filas: (d) => d.map((x) => [F.cap(x.nombre), F.num(x.sesiones), F.pct(x.conv, 2), F.clp(x.ingresos)]) }),
        panel('segmentos', 7, { nota: ACUM, listo: hayO, datos: () => { const s = S.preg.segmentos, n = D.suma(s, 'n'), g = D.suma(s, 'gasto'); return s.map((x) => ({ ...x, pn: x.n / n, pg: x.gasto / g })); },
          ...barras((x) => ({ nombre: x.segmento, valor: x.pg, valor2: x.pn, texto: F.pct(x.pg, 0), texto2: F.pct(x.pn, 0), detalle: [`${F.pct(x.pg)} del gasto`, `${F.pct(x.pn)} de los clientes`, `${F.clp(x.gasto / x.n)} por cliente`] }), { leyenda: ['Parte del gasto', 'Parte de los clientes'] }), cols: ['Segmento', 'Clientes', 'Gasto', 'Gasto por cliente'], filas: (d) => d.map((x) => [x.segmento, F.num(x.n), F.clp(x.gasto), F.clp(x.gasto / x.n)]) }),
        panel('mascotas', 5, { nota: ACUM, listo: hayO, datos: () => { const t = S.preg.mascotas.tamanos, o = ['toy', 'pequeño', 'mediano', 'grande', 'gigante']; return [...t].sort((a, b) => o.indexOf(a.tamano) - o.indexOf(b.tamano)); }, ...barras((x) => ({ nombre: F.cap(x.tamano), valor: x.n, texto: F.num(x.n) })), cols: ['Tamaño', 'Mascotas'], filas: (d) => d.map((x) => [F.cap(x.tamano), F.num(x.n)]) }),
        panel('carritos', 12, { nota: 'Hoy. Productos con más valor abandonado en bolsas', listo: () => S.carritos, datos: () => S.carritos.top, ...barras((x) => ({ nombre: x.nombre, valor: x.valor, texto: F.clp(x.valor), img: foto(x.slug), clic: () => DETALLE.producto(x.slug), detalle: [F.num(x.unidades) + ' unidades'] }), { img: true }), cols: ['Producto', 'Unidades', 'Valor'], filas: (d) => d.map((x) => [x.nombre, F.num(x.unidades), F.clp(x.valor)]) })
      ]
    },
    productos: {
      titulo: 'Productos', bajada: 'Qué deja ganancia, qué se agota y qué falta', filtro: true,
      armar: () => [
        panel('margen', 6, { nota: 'Precio de lista menos costo, por unidades vendidas', listo: hayH, datos: () => [...N.productos()].filter((x) => x.margen != null).sort((a, b) => b.margen - a.margen).slice(0, 8), ...barras((x) => ({ nombre: x.nombre, valor: x.margen, texto: F.clp(x.margen), img: foto(x.slug), clic: () => DETALLE.producto(x.slug), detalle: [`${F.pct(x.margenPct, 0)} de margen`, `${F.num(x.unidades)} unidades`] }), { img: true }), cols: ['Producto', 'Unidades', 'Margen %', 'Margen'], filas: (d) => d.map((x) => [x.nombre, F.num(x.unidades), F.pct(x.margenPct, 0), F.clp(x.margen)]) }),
        panel('stock', 6, { nota: `Hoy. Días de stock al ritmo de venta actual`, listo: () => S.stock, datos: () => [...S.stock.productos].sort((a, b) => a.dias - b.dias).slice(0, 8), ...barras((x) => ({ nombre: x.name, valor: x.dias, texto: F.dec(x.dias) + ' días', img: foto(x.slug), clic: () => DETALLE.producto(x.slug), alerta: x.dias <= C.diasStockCritico ? 'Reponer' : null, detalle: [`${F.num(x.stock)} en stock`, `${F.num(x.diario)} por día`] }), { img: true }), cols: ['Producto', 'Stock', 'Venta diaria', 'Días'], filas: (d) => d.map((x) => [x.name, F.num(x.stock), F.num(x.diario), F.dec(x.dias)]) }),
        panel('miran', 7, { nota: 'Cada punto es un producto. Destacados: los cinco muy vistos que menos venden', listo: hayH, datos: () => { const f = new Set(N.miranNoCompran().slice(0, 5).map((x) => x.slug)); return N.productos().map((x) => ({ nombre: x.nombre, slug: x.slug, x: x.vistas, y: x.conv, u: x.unidades, foco: f.has(x.slug) })).sort((a, b) => a.foco - b.foco); },
          dibujo: (el, d) => G.dispersion(el, d.map((x) => ({ ...x, clic: () => DETALLE.producto(x.slug), filas: [F.num(x.x) + ' vistas', F.pct(x.y, 2) + ' termina en venta', F.num(x.u) + ' unidades', 'Clic para ver el detalle'] })), { fmtX: F.corto, fmtY: (v) => F.pct(v, 1), ejeX: 'Vistas del producto →', ejeY: '↑ Unidades por vista', etiqueta: 'Vistas contra conversión' }), cols: ['Producto', 'Vistas', 'Conversión', 'Unidades'], filas: (d) => [...d].sort((a, b) => a.y - b.y).map((x) => [x.nombre, F.num(x.x), F.pct(x.y, 2), F.num(x.u)]) }),
        panel('busquedas', 5, { nota: 'Búsquedas internas sin resultados', listo: hayH, datos: () => N.busquedasVacias().slice(0, 8), ...barras((x) => ({ nombre: F.cap(x.nombre), valor: x.busquedas, texto: F.num(x.busquedas) })), cols: ['Término', 'Búsquedas'], filas: (d) => d.map((x) => [x.nombre, F.num(x.busquedas)]) })
      ]
    },
    operacion: {
      titulo: 'Operación', bajada: 'Si cumplimos lo que prometemos',
      armar: () => [
        panel('despachos', 7, { nota: 'Entregas de hoy dentro del plazo prometido', listo: () => S.despachos, datos: () => [...S.despachos].sort((a, b) => b.pct_a_tiempo - a.pct_a_tiempo), ...barras((x) => ({ nombre: x.transportista, valor: x.pct_a_tiempo, texto: F.dec(x.pct_a_tiempo) + '%', alerta: x.pct_a_tiempo < C.metaDespachoATiempo ? 'Bajo la meta' : null, detalle: [`${F.num(x.entregados_hoy)} entregados hoy`, `${F.num(x.atrasados)} atrasados`] }), { max: 100, ref: { v: C.metaDespachoATiempo, t: `Meta ${C.metaDespachoATiempo}%` } }), cols: ['Transportista', 'Entregados hoy', 'A tiempo', 'Atrasados'], filas: (d) => d.map((x) => [x.transportista, F.num(x.entregados_hoy), F.dec(x.pct_a_tiempo) + '%', F.num(x.atrasados)]) }),
        panel('atencion', 5, { nota: 'Minutos hasta la primera respuesta. ' + ACUM, listo: hayO, datos: () => [...S.preg.atencion.canales].sort((a, b) => a.min_respuesta - b.min_respuesta), ...barras((x) => ({ nombre: F.cap(x.canal), valor: x.min_respuesta, texto: F.dec(x.min_respuesta) + ' min', detalle: [`Satisfacción ${F.dec(x.csat)} de 5`, F.num(x.n) + ' casos'] })), cols: ['Canal', 'Casos', 'Respuesta', 'Satisfacción'], filas: (d) => d.map((x) => [F.cap(x.canal), F.num(x.n), F.dec(x.min_respuesta) + ' min', F.dec(x.csat)]) }),
        panel('pagos', 6, { nota: ACUM, listo: hayO, datos: () => [...S.preg.pagos.motivos].sort((a, b) => b.monto - a.monto), ...barras((x) => ({ nombre: F.cap(x.motivo), valor: x.monto, texto: F.clp(x.monto), detalle: [F.num(x.n) + ' intentos'] })), cols: ['Motivo', 'Intentos', 'Monto'], filas: (d) => d.map((x) => [F.cap(x.motivo), F.num(x.n), F.clp(x.monto)]) }),
        panel('devoluciones', 6, { nota: ACUM, listo: hayO, datos: () => [...S.preg.devoluciones.motivos].sort((a, b) => b.n - a.n), ...barras((x) => ({ nombre: F.cap(x.motivo), valor: x.n, texto: F.num(x.n), detalle: [F.clp(x.monto) + ' reembolsados'] })), cols: ['Motivo', 'Casos', 'Monto'], filas: (d) => d.map((x) => [F.cap(x.motivo), F.num(x.n), F.clp(x.monto)]) })
      ]
    },
    preguntas: {
      titulo: 'Preguntas', bajada: 'Las preguntas del negocio, respondidas con los datos de ahora', filtro: true,
      armar: () => ['Venta', 'Marketing', 'Clientes', 'Productos', 'Operación'].map((t) => h('section', { class: 'tema a12' }, h('h3', null, t), h('div', null, PREGUNTAS.filter((p) => p.tema === t).map((p) => h('button', { type: 'button', class: 'preg', 'data-p': p.id, onclick: () => irAPanel(p.id) }, h('strong', null, p.q), h('span', null, 'Calculando…')))))),
      extra() { document.querySelectorAll('.preg').forEach((b) => { const t = responder(pre[b.dataset.p]); if (t) b.lastChild.textContent = t; }); }
    }
  };

  /* ---------- Tira de indicadores con variación ---------- */
  function tira(items) {
    const el = h('dl', { class: 'kpis suelta a12' }, items.map(([t]) => h('div', null, h('dt', null, t), h('dd', null, '—'), h('small'), h('span', { class: 'chispas' }))));
    tira.act = () => {
      if (!S.embudo) return; const m = memo();
      items.forEach(([, f, k, bueno], i) => {
        const c = el.children[i]; c.children[1].textContent = f(m.act);
        const d = m.ant && m.ant.dias ? delta(m.act[k], m.ant[k]) : null; ponDelta(c.children[2], d, bueno, 'vs. período anterior');
        const de = { ingresosDia: (x) => x.ingresos, inversionDia: (x) => x.inversion, mer: (x) => x.ingresos / x.inversion, conv: (x) => x.compras / x.sesiones, ticket: (x) => x.ingresos / x.compras }[k], v = m.serieR.filter((x) => !x.incompleto).map(de).filter(Number.isFinite), firma = v.join(); if (c._f !== firma) { c._f = firma; G.chispa(c.children[3], v); }
      });
    };
    return el;
  }
  function ponDelta(el, d, bueno, txt) {
    if (d == null) { el.textContent = ''; return; }
    el.textContent = `${d >= 0 ? '▲' : '▼'} ${F.pct(Math.abs(d))} ${txt}`;
    el.className = bueno == null || Math.abs(d) < .005 ? '' : (d > 0) === !!bueno ? 'sube' : 'baja';
  }

  /* ---------- Números que avanzan con suavidad ---------- */
  function contar(el, hasta, fmt) {
    const de = el._v == null ? hasta * .92 : el._v; el._meta = hasta;
    if (de === hasta || calmo.matches || document.hidden) { el._v = hasta; el.textContent = fmt(hasta); return; }
    cancelAnimationFrame(el._r); const t0 = performance.now(), dur = 900;
    const paso = (t) => { const p = Math.min(1, Math.max(0, (t - t0) / dur)); el._v = de + (hasta - de) * (1 - (1 - p) ** 4); el.textContent = fmt(el._v); if (p < 1) el._r = requestAnimationFrame(paso); else el._v = hasta; };
    el._r = requestAnimationFrame(paso);
  }
  function rodar(el, n) { // cada dígito rueda hasta su nuevo valor
    const t = '$' + F.num(n); if (el._t === t) return; let c = el.querySelector('.rueda');
    if (!c || el._t.length !== t.length) {
      c = h('span', { class: 'rueda', 'aria-hidden': 'true' }, [...t].map((x) => /\d/.test(x) ? h('span', { class: 'dig' }, h('span', null, [...'0123456789'].map((q) => h('i', null, q)))) : h('span', null, x)));
      el.replaceChildren(h('span', { class: 'solo-lector' }), c); c.offsetWidth;
    }
    el.firstChild.textContent = t; [...t].forEach((x, i) => { if (/\d/.test(x)) { const q = c.children[i].firstChild; q.style.transitionDelay = (t.length - i) * 22 + 'ms'; q.style.transform = `translateY(${-x * 10}%)`; } });
    if (el._n && n > el._n) { const m = $('#k-mas'); m.textContent = '+' + F.clp(n - el._n); if (!calmo.matches) m.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none', offset: .15 }, { opacity: 1, transform: 'none', offset: .75 }, { opacity: 0, transform: 'translateY(-8px)' }], { duration: 3200, easing: 'ease-out' }); }
    el._t = t; el._n = n;
  }
  function heroe() {
    const d = S.dia; if (!d) return; const a = d.ayer || {};
    rodar($('#k-fact'), d.facturado);
    ponDelta($('#k-delta'), delta(d.facturado, a.facturado), 1, 'vs. ayer a esta hora'); $('#k-delta').classList.add('delta');
    contar($('#k-ventas'), d.ventas, F.num); ponDelta($('#s-ventas'), delta(d.ventas, a.ventas), 1, 'vs. ayer');
    contar($('#k-ticket'), d.ticket, (v) => '$' + F.num(v)); ponDelta($('#s-ticket'), delta(d.ticket, a.ticket), 1, 'vs. ayer');
    contar($('#k-uni'), d.unidades, F.num); ponDelta($('#s-uni'), delta(d.unidades, a.unidades), 1, 'vs. ayer');
    if (!S.embudo) return;
    const e = N.hoyEmbudo(), u = memo().act;
    $('#k-conv').textContent = e.conv == null ? '—' : F.pct(e.conv, 2); $('#s-conv').textContent = `${F.pct(u.conv, 2)} en ${D.per()}`;
    $('#k-mer').textContent = e.mer == null ? '—' : F.veces(e.mer); $('#s-mer').textContent = `${F.veces(u.mer)} en ${D.per()}`;
    const m = N.meta(), p = N.proyeccion();
    $('#meta-a').textContent = p ? `Cierre estimado ${F.clp(p)}` : 'Cierre estimado no disponible';
    $('#meta-b').textContent = `${C.metaDiaria ? 'Meta' : 'Meta: promedio de 7 días,'} ${F.clp(m)}`;
    $('#meta-hoy').style.transform = `scaleX(${Math.min(1, d.facturado / m || 0)})`;
    $('#meta-proy').style.transform = `scaleX(${Math.min(1, (p || 0) / m || 0)})`;
  }

  /* ---------- Ventas entrando ---------- */
  function filaVenta(v) {
    const p = (v.piezas || [])[0] || {}, mas = (v.piezas || []).length - 1;
    return h('li', null, h('img', { src: p.slug ? foto(p.slug) : '', alt: '', width: 44, height: 44, onerror: (e) => { e.target.style.visibility = 'hidden'; } }),
      h('div', null, h(p.slug ? 'button' : 'span', { type: p.slug ? 'button' : null, class: 'v-nom', onclick: p.slug && (() => DETALLE.producto(p.slug)) }, (p.nombre || 'Venta ' + v.referencia) + (mas > 0 ? ` y ${mas} más` : '')), h('small', null, `${v.ciudad || 'Sin comuna'} · ${F.cap(v.fuente)} · ${D.horaCasa(v.ocurrido_en)}`)), h('b', null, F.clp(v.total)));
  }
  let cola = [];
  async function pedirVentas() {
    const inicial = !S.ultimaVenta, n = await carga.ventas();
    if (inicial) { $('#feed').replaceChildren(...n.slice(0, 6).map(filaVenta)); return; }
    if (n.length) { cola = n.reverse().concat([]).slice(-12); $('#pulso-txt').textContent = `${F.num(n.length)} ${n.length === 1 ? 'venta nueva' : 'ventas nuevas'} por ${F.clp(D.suma(n, 'total'))} hace un momento`; }
  }
  setInterval(() => { // las ventas entran de a una, sin saltos
    if (!cola.length || document.hidden) return;
    const v = cola.shift(), feed = $('#feed'), li = filaVenta(v), alto = feed.firstChild ? feed.firstChild.offsetHeight : 0;
    G.pulso(paneles.donde && paneles.donde.cuerpo, v);
    feed.prepend(li); while (feed.children.length > 6) feed.lastChild.remove();
    if (!calmo.matches && vista === 'vivo' && alto) {
      [...feed.children].slice(1).forEach((x) => x.animate([{ transform: `translateY(${-alto}px)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' }));
      li.animate([{ opacity: 0, transform: 'translateY(-12px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
  }, 480);

  /* ---------- Navegación ---------- */
  let vista = null;
  function subrayar() { const b = $('nav [aria-current]'), i = $('nav .raya'); if (b && i) { i.style.transform = `translateX(${b.offsetLeft}px) scaleX(${b.offsetWidth / 100})`; } }
  function ir(id, foco) {
    if (!VISTAS[id]) id = 'vivo';
    if (vista !== id) {
      vista = id; const v = VISTAS[id];
      document.querySelectorAll('.vista').forEach((e) => { e.hidden = e.id !== 'v-' + id; });
      const el = $('#v-' + id); if (!el.childElementCount) el.append(...v.armar());
      document.querySelectorAll('nav [data-v]').forEach((b) => { const on = b.dataset.v === id; b.toggleAttribute('aria-current', on); if (on) { b.setAttribute('aria-current', 'page'); b.parentElement.scrollTo({ left: b.offsetLeft - 40, behavior: 'smooth' }); } });
      $('#titulo').textContent = v.titulo; $('#bajada').textContent = v.bajada; $('#filtros').hidden = !v.filtro;
      history.replaceState(null, '', '#' + id);
      if (!foco) scrollTo(0, 0);
      subrayar(); if (!calmo.matches) [$('.cabeza'), ...el.children].forEach((e, i) => e.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 520, delay: Math.min(i, 7) * 45, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }));
    }
    refrescar();
  }
  function irAPanel(id) {
    ir(pre[id].vista, true); const p = $('#p-' + id) || $('.heroe');
    p.scrollIntoView({ behavior: calmo.matches ? 'auto' : 'smooth', block: 'center' });
    p.classList.remove('foco'); void p.offsetWidth; p.classList.add('foco');
  }
  function refrescar() {
    const v = VISTAS[vista]; if (!v) return;
    document.querySelectorAll(`#v-${vista} .panel[id]`).forEach((p) => pintar(p.id.slice(2))); if (DETALLE.abierto) pintar(DETALLE.abierto);
    if (vista === 'marketing' && tira.act) tira.act();
    if (v.extra) v.extra();
    const x = S.embudo ? memo().excluidos : 0;
    $('#aviso').textContent = x ? `Se excluyen ${x} ${x === 1 ? 'día' : 'días'} con datos incompletos` : '';
  }
  function rango(n) { S.rango = n; document.querySelectorAll('#filtros [data-r]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.r === n)); refrescar(); }
  function tema(t) {
    t = t || (document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
    const raiz = document.documentElement, poner = () => { raiz.dataset.theme = t; };
    if (document.startViewTransition && !calmo.matches && !document.hidden && raiz.dataset.theme !== t) { // el nuevo tema se abre desde el botón
      const r = $('#b-tema').getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; raiz.classList.add('vt-tema'); const v = document.startViewTransition(poner);
      v.ready.then(() => raiz.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${Math.hypot(innerWidth, innerHeight)}px at ${x}px ${y}px)`] }, { duration: 650, easing: 'cubic-bezier(.4,0,.2,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {}); const fin = () => raiz.classList.remove('vt-tema'); v.finished.then(fin, fin);
    } else poner();
    try { localStorage.setItem('la-tema', t); } catch (e) { /* sin almacenamiento */ }
  }

  /* ---------- Presentación automática ---------- */
  let pres = null;
  function presentar() {
    if (pres) { clearInterval(pres); pres = null; $('#avance').getAnimations().forEach((x) => x.cancel()); if (document.fullscreenElement) document.exitFullscreen(); }
    else {
      const o = ['vivo', 'marketing', 'clientes', 'productos', 'operacion'];
      if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
      const av = () => $('#avance').animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], C.segundosPorVista * 1000);
      ir('vivo'); av(); pres = setInterval(() => { ir(o[(o.indexOf(vista) + 1) % o.length]); av(); }, C.segundosPorVista * 1000);
    }
    $('#b-pres').setAttribute('aria-pressed', !!pres);
  }
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && pres) presentar(); });

  /* ---------- Motor en vivo: cada fuente a su ritmo, con reintentos ---------- */
  let ultimo = 0; const fallas = {};
  function ciclo(nombre, seg, fn) {
    let cargado = false;
    const visible = () => new Promise((ok) => { if (!document.hidden) return ok(); const f = () => { if (!document.hidden) { document.removeEventListener('visibilitychange', f); ok(); } }; document.addEventListener('visibilitychange', f); });
    const correr = async () => {
      let espera = seg;
      if (cargado) await visible(); // en segundo plano se pausa y retoma apenas se vuelve a mirar
      {
        try { await fn(); cargado = true; fallas[nombre] = 0; ultimo = Date.now(); if (vista) refrescar(); }
        catch (e) { fallas[nombre] = (fallas[nombre] || 0) + 1; espera = Math.min(60, 2 ** fallas[nombre] * 2); console.warn(nombre, e.message); }
      }
      setTimeout(correr, espera * 1000);
    };
    return correr();
  }
  setInterval(() => {
    const el = $('#estado'), g = Math.round((Date.now() - ultimo) / 1000), mal = !!fallas.resumen;
    el.dataset.e = !ultimo && !mal ? 'espera' : mal || g > 45 ? 'mal' : 'ok';
    $('#estado-txt').textContent = !ultimo && !mal ? 'Conectando' : mal ? 'Sin conexión, reintentando' : g > 45 ? `Atrasado ${g} s` : 'En vivo';
    el.title = ultimo ? `Última actualización hace ${g} s` : '';
    $('#reloj').textContent = D.ahoraCasa().toISOString().slice(11, 16);
  }, 1000);

  async function inicio() {
    Object.keys(VISTAS).forEach((id) => { $('main').append(h('div', { class: 'vista', id: 'v-' + id, hidden: true })); $('nav').append(h('button', { type: 'button', 'data-v': id, onclick: () => ir(id) }, VISTAS[id].titulo)); });
    $('nav').append(h('i', { class: 'raya' })); new ResizeObserver(subrayar).observe($('nav')); if (document.fonts) document.fonts.ready.then(subrayar);
    document.querySelectorAll('#filtros [data-r]').forEach((b) => b.addEventListener('click', () => rango(+b.dataset.r)));
    $('#b-tema').addEventListener('click', () => tema()); $('#b-pres').addEventListener('click', presentar);
    $('#v-vivo').append(...VISTAS.vivo.armar()); // siempre lista: recibe ventas aunque se mire otra sección
    ir(location.hash.slice(1) || 'vivo'); rango(S.rango);
    let t; new ResizeObserver(() => { clearTimeout(t); t = setTimeout(refrescar, 150); }).observe($('main'));
    ciclo('reloj', 600, carga.reloj);
    const r = { ...C.refresco };
    if (!C.apiKey) { r.ventas *= 2; r.resumen *= 2; } // publicado: cuida la cuota del hosting
    ciclo('ventas', r.ventas, pedirVentas); ciclo('resumen', r.resumen, carga.resumen);
    ciclo('operacion', r.operacion, carga.operacion); ciclo('historico', r.historico, carga.historico);
  }
  window.APP = { paneles, pintar, foto, ir, irAPanel, rango, tema, presentar, VISTAS };
  document.addEventListener('DOMContentLoaded', inicio);
})();
