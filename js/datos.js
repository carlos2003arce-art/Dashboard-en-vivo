/* Conexión con la API, formato de números y cálculos del negocio. */
(function () {
  const C = window.CONFIG;
  const S = { rango: C.rangoInicial, desfase: -4 * 3600e3 }; // S guarda todo lo descargado

  /* ---------- API (solo lectura) ---------- */
  async function api(ruta) {
    const directo = !!C.apiKey;
    const url = directo ? `${C.apiUrl}/rest/v1/${ruta}` : `/api/datos?ruta=${encodeURIComponent(ruta)}`;
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 15000);
    try {
      const r = await fetch(url, {
        signal: ctl.signal,
        headers: directo ? { apikey: C.apiKey, Authorization: 'Bearer ' + C.apiKey } : {}
      });
      if (!r.ok) throw new Error('La API respondió ' + r.status);
      return await r.json();
    } finally { clearTimeout(t); }
  }
  async function apiTodo(ruta) { // descarga por páginas
    const paso = 5000; let todo = [], desde = 0;
    for (;;) {
      const p = await api(`${ruta}&limit=${paso}&offset=${desde}`);
      todo = todo.concat(p);
      if (p.length < paso) return todo;
      desde += paso;
    }
  }

  /* ---------- Formato ---------- */
  const nf = (d) => new Intl.NumberFormat('es-CL', { minimumFractionDigits: d, maximumFractionDigits: d });
  const n0 = nf(0), n1 = nf(1), n2 = nf(2);
  const F = {
    num: (v) => n0.format(v || 0),
    dec: (v) => n1.format(v || 0),
    clp: (v) => { // M = millones de pesos
      v = v || 0; const a = Math.abs(v);
      if (a < 1e6) return '$' + n0.format(v);
      return '$' + (a < 1e8 ? n1 : n0).format(v / 1e6) + ' M';
    },
    pct: (v, d = 1) => nf(d).format((v || 0) * 100) + '%',
    veces: (v) => n1.format(v || 0) + 'x',
    corto: (v) => { v = v || 0; return v >= 1e6 ? n1.format(v / 1e6) + ' M' : v >= 1e4 ? n0.format(v / 1e3) + ' mil' : n0.format(v); },
    dia: (f) => { const [, m, d] = f.split('-'); return +d + ' ' + 'ene feb mar abr may jun jul ago sep oct nov dic'.split(' ')[m - 1]; },
    cap: (s) => s ? ({ chatgpt: 'ChatGPT', 'google ads': 'Google Ads', 'google ai mode': 'Google AI Mode' }[s] || s[0].toUpperCase() + s.slice(1)) : ''
  };

  /* ---------- Tiempo: la base usa su propia hora ---------- */
  const ahoraCasa = () => new Date(Date.now() + S.desfase);
  const hoy = () => ahoraCasa().toISOString().slice(0, 10);
  const horaCasa = (iso) => new Date(new Date(iso).getTime() + S.desfase).toISOString().slice(11, 16);
  const masDias = (f, n) => new Date(Date.parse(f) + n * 864e5).toISOString().slice(0, 10);

  /* ---------- Utilidades ---------- */
  const suma = (a, k) => a.reduce((s, x) => s + (+x[k] || 0), 0);
  const grupo = (a, k, campos) => {
    const m = new Map();
    for (const x of a) {
      let g = m.get(x[k]);
      if (!g) { g = { nombre: x[k] }; for (const c of campos) g[c] = 0; m.set(x[k], g); }
      for (const c of campos) g[c] += +x[c] || 0;
    }
    return [...m.values()];
  };
  const mediana = (a) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[b.length >> 1] : 0; };
  const MESES = 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(' ');
  const IA = ['chatgpt', 'gemini', 'perplexity', 'copilot'];

  /* ---------- Período seleccionado (días completos, sin hoy) ---------- */
  function periodo() {
    const fin = masDias(hoy(), -1);
    const ini = S.rango ? masDias(fin, 1 - S.rango) : '2000-01-01';
    const prev = S.rango ? { ini: masDias(ini, -S.rango), fin: masDias(ini, -1) } : null;
    return { ini, fin, prev };
  }
  // Un día con menos de 25% de la mediana se considera con datos incompletos
  function serieDiaria() {
    const d = grupo(S.embudo || [], 'fecha', ['sesiones', 'vieron_producto', 'agregaron_bolsa', 'iniciaron_pago', 'compras', 'ingresos'])
      .filter((x) => x.nombre < hoy()).sort((a, b) => a.nombre < b.nombre ? -1 : 1);
    const med = mediana(d.map((x) => x.ingresos));
    const inv = new Map(grupo(S.mkt || [], 'fecha', ['inversion']).map((x) => [x.nombre, x.inversion]));
    d.forEach((x) => { x.fecha = x.nombre; x.incompleto = x.ingresos < med * 0.25; x.inversion = inv.get(x.fecha) || 0; });
    return d;
  }
  function memo() { // evita recalcular en cada consulta
    const clave = [S.rango, S.vHist, hoy()].join();
    if (S._m && S._m.clave === clave) return S._m;
    const p = periodo(), serie = serieDiaria();
    const malos = new Set(serie.filter((x) => x.incompleto).map((x) => x.fecha));
    const en = (a, r) => (a || []).filter((x) => x.fecha >= r.ini && x.fecha <= r.fin && !malos.has(x.fecha));
    const resumen = (r) => {
      const d = serie.filter((x) => x.fecha >= r.ini && x.fecha <= r.fin && !x.incompleto), dias = d.length || 1;
      const t = { dias: d.length };
      for (const k of ['sesiones', 'vieron_producto', 'agregaron_bolsa', 'iniciaron_pago', 'compras', 'ingresos', 'inversion']) t[k] = suma(d, k);
      return Object.assign(t, { ingresosDia: t.ingresos / dias, inversionDia: t.inversion / dias, conv: t.compras / (t.sesiones || 1), mer: t.ingresos / (t.inversion || 1), ticket: t.ingresos / (t.compras || 1) });
    };
    S._m = {
      clave, p, serie, malos,
      serieR: serie.filter((x) => x.fecha >= p.ini && x.fecha <= p.fin),
      excluidos: serie.filter((x) => x.fecha >= p.ini && x.fecha <= p.fin && x.incompleto).length,
      act: resumen(p), ant: p.prev ? resumen(p.prev) : null,
      emb: en(S.embudo, p), mkt: en(S.mkt, p), vistas: en(S.vistas, p), busq: en(S.busq, p), correo: en(S.correo, p)
    };
    return S._m;
  }

  /* ---------- Métricas derivadas ---------- */
  const N = {
    hoyEmbudo() {
      const e = (S.embudo || []).filter((x) => x.fecha === hoy()), i = suma((S.mkt || []).filter((x) => x.fecha === hoy()), 'inversion');
      const ses = suma(e, 'sesiones'), ing = suma(e, 'ingresos');
      return { sesiones: ses, conv: ses ? suma(e, 'compras') / ses : null, mer: i ? ing / i : null };
    },
    proyeccion() { // cierre de ayer ajustado por el avance de hoy frente a ayer a la misma hora
      const s = memo().serie, ayer = s[s.length - 1], d = S.dia;
      if (!d || !ayer || ayer.fecha !== masDias(hoy(), -1) || !d.ayer || !d.ayer.facturado) return null;
      return ayer.ingresos * d.facturado / d.ayer.facturado;
    },
    meta() {
      if (C.metaDiaria) return C.metaDiaria;
      const s = memo().serie.filter((x) => !x.incompleto).slice(-7);
      return s.length ? suma(s, 'ingresos') / s.length : 0;
    },
    fuentes() { const f = grupo(memo().emb, 'fuente', ['ingresos', 'compras', 'sesiones']), t = suma(f, 'ingresos') || 1; f.forEach((x) => { x.parte = x.ingresos / t; x.conv = x.compras / (x.sesiones || 1); }); return f.sort((a, b) => b.ingresos - a.ingresos); },
    roas() {
      const ing = new Map(N.fuentes().map((x) => [x.nombre, x]));
      return grupo(memo().mkt, 'canal', ['inversion', 'clics', 'impresiones']).map((m) => {
        const f = ing.get(m.nombre) || { ingresos: 0, compras: 0 };
        return { ...m, ingresos: f.ingresos, compras: f.compras, roas: f.ingresos / (m.inversion || 1), cpa: m.inversion / (f.compras || 1) };
      }).sort((a, b) => b.roas - a.roas);
    },
    ia() {
      const f = N.fuentes(), a = f.filter((x) => IA.includes(x.nombre)), o = f.filter((x) => !IA.includes(x.nombre));
      const i = suma(a, 'ingresos'), t = suma(f, 'ingresos') || 1;
      return { asistentes: a, ingresos: i, parte: i / t, ticket: i / (suma(a, 'compras') || 1), ticketResto: suma(o, 'ingresos') / (suma(o, 'compras') || 1), conv: suma(a, 'compras') / (suma(a, 'sesiones') || 1), convResto: suma(o, 'compras') / (suma(o, 'sesiones') || 1) };
    },
    serieIA() {
      const m = memo(), t = new Map(m.serieR.map((x) => [x.fecha, x]));
      return grupo(m.emb.filter((x) => IA.includes(x.fuente)), 'fecha', ['ingresos']).map((x) => ({ x: x.nombre, y: x.ingresos / t.get(x.nombre).ingresos })).sort((a, b) => a.x < b.x ? -1 : 1);
    },
    embudo() {
      const a = memo().act;
      return [['Sesiones', a.sesiones], ['Vieron un producto', a.vieron_producto], ['Agregaron a la bolsa', a.agregaron_bolsa], ['Iniciaron el pago', a.iniciaron_pago], ['Compraron', a.compras]]
        .map(([nombre, valor], i, t) => ({ nombre, valor, paso: i ? valor / (t[i - 1][1] || 1) : 1 }));
    },
    dispositivos() { return grupo(memo().emb, 'dispositivo', ['sesiones', 'compras', 'ingresos']).map((x) => ({ ...x, conv: x.compras / (x.sesiones || 1) })).sort((a, b) => b.conv - a.conv); },
    productos() {
      const m = memo(); if (m.prod) return m.prod;
      if (!S.vistas || !S.prod || !S.costos) return [];
      const P = new Map(S.prod.map((x) => [x.slug, x])), K = new Map(S.costos.map((x) => [x.slug, x.costo_unitario]));
      m.prod = grupo(m.vistas, 'slug', ['vistas', 'agregaron_bolsa', 'unidades_vendidas']).filter((x) => P.has(x.nombre)).map((x) => {
        const p = P.get(x.nombre), c = K.get(x.nombre), u = x.unidades_vendidas;
        return { slug: x.nombre, nombre: p.name, familia: p.family, precio: p.price, vistas: x.vistas, unidades: u, venta: u * p.price, conv: u / (x.vistas || 1), margen: c == null ? null : u * (p.price - c), margenPct: c == null ? null : (p.price - c) / p.price };
      });
      return m.prod;
    },
    tramo(ini, fin) { // totales entre dos fechas, sin depender del período elegido en pantalla
      const d = memo().serie.filter((x) => x.fecha >= ini && x.fecha <= fin); if (!d.length) return null;
      const f = grupo((S.embudo || []).filter((x) => x.fecha >= ini && x.fecha <= fin && x.fecha < hoy()), 'fuente', ['ingresos']).sort((a, b) => b.ingresos - a.ingresos);
      return { ini: d[0].fecha, fin: d[d.length - 1].fecha, dias: d.length, incompletos: d.filter((x) => x.incompleto).map((x) => x.fecha), ingresos: suma(d, 'ingresos'), compras: suma(d, 'compras'), sesiones: suma(d, 'sesiones'), inversion: suma(d, 'inversion'), fuentes: f };
    },
    mes(k) { const t = N.tramo(k + '-01', k + '-31'); return t && { ...t, clave: k, nombre: MESES[k.slice(5) - 1] + ' de ' + k.slice(0, 4), parcial: t.ini > k + '-01' || masDias(t.fin, 1).slice(0, 7) === k }; },
    meses() { return [...new Set(memo().serie.map((x) => x.fecha.slice(0, 7)))].map(N.mes); },
    margenPct() { const p = N.productos().filter((x) => x.margen != null), v = suma(p, 'venta'); return v ? suma(p, 'margen') / v : null; },
    miranNoCompran() { const p = N.productos(), med = mediana(p.map((x) => x.vistas)); return p.filter((x) => x.vistas >= med).sort((a, b) => a.conv - b.conv); },
    busquedasVacias() { return grupo(memo().busq.filter((x) => !x.con_resultados), 'termino', ['busquedas']).sort((a, b) => b.busquedas - a.busquedas); },
    correos() { return grupo(memo().correo, 'nombre', ['enviados', 'aperturas', 'clics', 'compras', 'ingresos']).map((x) => ({ ...x, porMil: x.ingresos / (x.enviados || 1) * 1000 })).sort((a, b) => b.ingresos - a.ingresos); }
  };

  /* ---------- Preguntas del negocio ----------
     Cada pregunta alimenta a la vez: el gráfico, la vista "Preguntas"
     y el asistente. Para agregar una, copie un bloque.               */
  const delta = (a, b) => (b ? a / b - 1 : null);
  const mov = (d) => d == null ? '' : Math.abs(d) < 0.005 ? 'igual que' : (d > 0 ? 'un ' + F.pct(d) + ' más que' : 'un ' + F.pct(-d) + ' menos que');
  const per = () => S.rango ? `los últimos ${S.rango} días` : 'todo el período';
  const PREGUNTAS = [
    { id: 'hoy', vista: 'vivo', tema: 'Venta', q: '¿Cómo va la venta de hoy?', k: 'hoy facturado facturacion vendido venta ventas dia llevamos ahora', r() { const d = S.dia; return `Llevamos ${F.clp(d.facturado)} en ${F.num(d.ventas)} ventas, ${mov(delta(d.facturado, d.ayer.facturado))} ayer a esta misma hora.`; } },
    { id: 'cierre', vista: 'vivo', tema: 'Venta', q: '¿Vamos a llegar a la meta del día?', k: 'meta cierre proyeccion cerraremos terminar llegar objetivo pronostico', r() { const p = N.proyeccion(), m = N.meta(); return p ? `A este ritmo cerraríamos en ${F.clp(p)}, el ${F.pct(p / m, 0)} de la meta de ${F.clp(m)}.` : 'Todavía no hay datos suficientes de ayer para proyectar el cierre.'; } },
    { id: 'hora', vista: 'vivo', tema: 'Venta', q: '¿A qué hora se vende más?', k: 'hora horas horario peak punta momento', r() { const h = [...S.dia.por_hora].sort((a, b) => b.total - a.total)[0]; return h ? `Hoy la hora más fuerte es la de las ${h.hora}:00, con ${F.clp(h.total)} en ${F.num(h.n)} ventas.` : 'Aún no hay ventas hoy.'; } },
    { id: 'donde', vista: 'vivo', tema: 'Venta', q: '¿Desde dónde nos compran?', k: 'donde comuna comunas region regiones ciudad ciudades mapa lugar geografia', r() { const c = [...S.comunas].sort((a, b) => b.total - a.total), t = suma(c, 'total') || 1, rm = suma(c.filter((x) => /Metropolitana/.test(x.region)), 'total'); return `${c[0].ciudad} lidera con ${F.clp(c[0].total)}. La Región Metropolitana concentra el ${F.pct(rm / t, 0)} de lo vendido hoy.`; } },
    { id: 'fuenteHoy', vista: 'vivo', tema: 'Venta', q: '¿Qué está trayendo ventas ahora?', k: 'trayendo fuente fuentes origen trafico', r() { const f = [...S.dia.fuentes].sort((a, b) => b.total - a.total); return `${F.cap(f[0].nombre)} encabeza el día con ${F.clp(f[0].total)}, seguido por ${F.cap(f[1].nombre)} con ${F.clp(f[1].total)}.`; } },
    { id: 'tendencia', vista: 'marketing', tema: 'Marketing', q: '¿El negocio está creciendo?', k: 'creciendo crecimiento tendencia evolucion historico semana mes', r() { const m = memo(); return `Facturamos ${F.clp(m.act.ingresosDia)} por día en ${per()}` + (m.ant && m.ant.dias ? `, ${mov(delta(m.act.ingresosDia, m.ant.ingresosDia))} en el período anterior.` : '.'); } },
    { id: 'mer', vista: 'marketing', tema: 'Marketing', q: '¿Cuánto rinde cada peso invertido?', k: 'mer rinde inversion invertido publicidad gasto marketing eficiencia', r() { const a = memo().act; return `Por cada peso invertido entran ${F.dec(a.mer)} pesos de venta total. Invertimos ${F.clp(a.inversionDia)} por día.`; } },
    { id: 'roas', vista: 'marketing', tema: 'Marketing', q: '¿Qué canal pagado conviene?', k: 'roas canal canales instagram google ads correo referido conviene retorno rentable campana', r() { const r = N.roas(), u = r[r.length - 1], mg = N.margenPct(); return `${F.cap(r[0].nombre)} es el que más rinde (${F.veces(r[0].roas)}) y ${F.cap(u.nombre)} el que menos (${F.veces(u.roas)}).` + (mg ? ` El punto de equilibrio está en ${F.veces(1 / mg)}.` : ''); } },
    { id: 'ia', vista: 'marketing', tema: 'Marketing', q: '¿Cuánto vendemos gracias a asistentes de IA?', k: 'ia inteligencia artificial chatgpt gemini perplexity copilot asistentes', r() { const i = N.ia(); return `El ${F.pct(i.parte)} de la venta llega desde asistentes de IA, con un ticket de ${F.clp(i.ticket)} contra ${F.clp(i.ticketResto)} del resto.`; } },
    { id: 'visibilidad', vista: 'marketing', tema: 'Marketing', q: '¿Los asistentes de IA nos recomiendan?', k: 'visibilidad recomiendan mencionan rival competidor competencia', r() { const v = S.preg.visibilidad, a = [...v.asistentes].sort((x, y) => y.pct - x.pct); return `${F.cap(a[0].asistente)} nos menciona en el ${a[0].pct}% de las consultas y ${F.cap(a[a.length - 1].asistente)} solo en el ${a[a.length - 1].pct}%. El competidor que más aparece es ${v.rival}.`; } },
    { id: 'correo', vista: 'marketing', tema: 'Marketing', q: '¿Qué correos venden?', k: 'correos email mailing bienvenida cumpleanos newsletter', r() { const c = N.correos(); return c.length ? `"${c[0].nombre}" es el que más vende: ${F.clp(c[0].ingresos)} en ${per()}.` : 'No hay correos enviados en el período.'; } },
    { id: 'embudo', vista: 'clientes', tema: 'Clientes', q: '¿Dónde se nos caen los clientes?', k: 'embudo conversion caen pierden perdemos perder fuga checkout pago abandonan sesiones visitas', r() { const e = N.embudo(), p = e.slice(1).sort((a, b) => a.paso - b.paso)[0]; return `Compra el ${F.pct(memo().act.conv, 2)} de las visitas. La mayor caída está en "${p.nombre}": solo avanza el ${F.pct(p.paso, 0)}.`; } },
    { id: 'dispositivo', vista: 'clientes', tema: 'Clientes', q: '¿En qué dispositivo se compra mejor?', k: 'dispositivo dispositivos movil celular escritorio tablet telefono computador', r() { const d = N.dispositivos(), u = d[d.length - 1]; return `${F.cap(d[0].nombre)} convierte ${F.pct(d[0].conv, 2)} y ${u.nombre} ${F.pct(u.conv, 2)}, aunque ${u.nombre} trae el ${F.pct(u.sesiones / memo().act.sesiones, 0)} de las visitas.`; } },
    { id: 'carritos', vista: 'clientes', tema: 'Clientes', q: '¿Cuánto dinero queda en las bolsas abandonadas?', k: 'carrito carritos bolsa bolsas abandonado abandonadas abandonados recuperar', r() { const c = S.carritos; return `Hoy quedaron ${F.num(c.abandonados)} bolsas abandonadas por ${F.clp(c.valor_abandonado)}. Se recuperaron ${F.num(c.recuperados)}.`; } },
    { id: 'segmentos', vista: 'clientes', tema: 'Clientes', q: '¿Quiénes son nuestros mejores clientes?', k: 'mejores clientes segmento segmentos campeon campeones leal leales fieles', r() { const s = S.preg.segmentos, n = suma(s, 'n'), g = suma(s, 'gasto'), t = [...s].sort((a, b) => b.gasto / b.n - a.gasto / a.n)[0]; return `Los clientes "${t.segmento}" son el ${F.pct(t.n / n, 0)} de la base y aportan el ${F.pct(t.gasto / g, 0)} del gasto.`; } },
    { id: 'mascotas', vista: 'clientes', tema: 'Clientes', q: '¿Para qué mascotas nos compran?', k: 'mascota mascotas perro perros gato gatos especie tamano raza', r() { const e = [...S.preg.mascotas.especies].sort((a, b) => b.n - a.n), t = suma(e, 'n'), z = [...S.preg.mascotas.tamanos].sort((a, b) => b.n - a.n)[0]; return `El ${F.pct(e[0].n / t, 0)} son ${e[0].especie}s. El tamaño más común es ${z.tamano}.`; } },
    { id: 'margen', vista: 'productos', tema: 'Productos', q: '¿Qué productos dejan más ganancia?', k: 'margen ganancia utilidad rentabilidad productos producto mejor vendido', r() { const p = [...N.productos()].filter((x) => x.margen != null).sort((a, b) => b.margen - a.margen); return `${p[0].nombre} deja ${F.clp(p[0].margen)} de margen bruto en ${per()}. El margen promedio del catálogo es ${F.pct(N.margenPct(), 0)}.`; } },
    { id: 'miran', vista: 'productos', tema: 'Productos', q: '¿Qué miran mucho y compran poco?', k: 'miran vistas compran poco interes ficha', r() { const p = N.miranNoCompran()[0]; return `${p.nombre}: ${F.num(p.vistas)} vistas y solo ${F.pct(p.conv, 2)} termina en venta. Conviene revisar precio, fotos o ficha.`; } },
    { id: 'stock', vista: 'productos', tema: 'Productos', q: '¿Qué se va a agotar primero?', k: 'stock inventario agotar agotado quiebre reposicion reponer bodega', r() { const p = [...S.stock.productos].sort((a, b) => a.dias - b.dias), c = p.filter((x) => x.dias <= C.diasStockCritico).length; return `${p[0].name} tiene stock para ${F.dec(p[0].dias)} días. Hay ${c} productos con ${C.diasStockCritico} días o menos de cobertura.`; } },
    { id: 'busquedas', vista: 'productos', tema: 'Productos', q: '¿Qué buscan y no encuentran?', k: 'buscan busqueda busquedas encuentran resultados falta catalogo', r() { const b = N.busquedasVacias(); return b.length ? `"${F.cap(b[0].nombre)}" se buscó ${F.num(b[0].busquedas)} veces sin resultados en ${per()}. Es demanda que hoy no atendemos.` : 'Todas las búsquedas tuvieron resultados.'; } },
    { id: 'despachos', vista: 'operacion', tema: 'Operación', q: '¿Estamos entregando a tiempo?', k: 'despacho despachos entrega entregas entregando tiempo transportista starken chilexpress blue express atraso atrasados envio', r() { const d = S.despachos, e = suma(d, 'entregados_hoy'), a = suma(d, 'a_tiempo_hoy'), o = [...d].sort((x, y) => x.pct_a_tiempo - y.pct_a_tiempo); return `Hoy el ${F.pct(a / (e || 1))} llegó a tiempo. ${o[0].transportista} es el más bajo con ${F.dec(o[0].pct_a_tiempo)}% y ${o[o.length - 1].transportista} el mejor con ${F.dec(o[o.length - 1].pct_a_tiempo)}%.`; } },
    { id: 'pagos', vista: 'operacion', tema: 'Operación', q: '¿Cuánta venta se pierde por pagos rechazados?', k: 'pagos rechazados rechazo tarjeta webpay fondos fraude', r() { const p = S.preg.pagos, m = [...p.motivos].sort((a, b) => b.monto - a.monto)[0]; return `Se rechaza el ${F.dec(p.pct)}% de los intentos, por ${F.clp(p.rechazado)}. El motivo principal es ${m.motivo}.`; } },
    { id: 'devoluciones', vista: 'operacion', tema: 'Operación', q: '¿Por qué nos devuelven productos?', k: 'devolucion devoluciones devuelven reembolso talla cambio', r() { const d = S.preg.devoluciones, m = [...d.motivos].sort((a, b) => b.n - a.n)[0], f = [...d.familias].sort((a, b) => b.pct - a.pct)[0]; return `La causa principal es "${m.motivo}", con el ${F.pct(m.n / suma(d.motivos, 'n'), 0)} de los casos. ${f.familia} es la familia que más se devuelve (${F.dec(f.pct)}%).`; } },
    { id: 'atencion', vista: 'operacion', tema: 'Operación', q: '¿Atendemos rápido y bien?', k: 'atencion soporte respuesta whatsapp chat satisfaccion csat reclamos', r() { const a = S.preg.atencion, c = [...a.canales].sort((x, y) => y.min_respuesta - x.min_respuesta); return `${F.cap(c[0].canal)} es el canal más lento: ${F.num(c[0].min_respuesta)} minutos en responder. El motivo más frecuente es "${a.motivo.motivo}".`; } }
  ];
  const responder = (p) => { try { const t = p.r(); return /NaN|undefined|Infinity/.test(t) ? null : t; } catch (e) { return null; } };

  /* ---------- Carga ---------- */
  const carga = {
    async reloj() { const t = await api('rpc/house_now'); S.desfase = Math.round((Date.parse(t) - Date.now()) / 18e5) * 18e5; },
    async resumen() { [S.dia, S.comunas] = await Promise.all([api('rpc/tablero_dia'), api('rpc/tablero_comunas')]); },
    async ventas() { // solo las ventas nuevas desde la última consulta
      const col = 'select=id,referencia,ocurrido_en,total,ciudad,region,fuente,piezas';
      const nuevas = await api(S.ultimaVenta ? `ventas?${col}&id=gt.${S.ultimaVenta}&order=id.desc&limit=40` : `ventas?${col}&order=id.desc&limit=12`);
      if (nuevas.length) S.ultimaVenta = nuevas[0].id;
      return nuevas;
    },
    async operacion() { [S.despachos, S.carritos, S.stock, S.preg] = await Promise.all(['despachos', 'carritos', 'stock'].map((x) => api('rpc/tablero_' + x)).concat(api('rpc/preguntas_negocio'))); },
    async historico() {
      const r = await Promise.all([
        apiTodo('embudo_diario?select=fecha,fuente,dispositivo,sesiones,vieron_producto,agregaron_bolsa,iniciaron_pago,compras,ingresos&order=fecha,fuente,dispositivo'),
        apiTodo('marketing_diario?select=*&order=fecha,canal'),
        apiTodo('vistas_producto?select=fecha,slug,vistas,agregaron_bolsa,unidades_vendidas&order=fecha,slug'),
        apiTodo('busquedas?select=fecha,termino,busquedas,con_resultados&order=fecha,termino'),
        apiTodo('campanas_correo?select=fecha,nombre,enviados,aperturas,clics,compras,ingresos&order=id'),
        apiTodo('products?select=slug,name,family,price&order=slug'),
        apiTodo('costos_producto?select=slug,costo_unitario&order=slug'),
        api('calendario?select=fecha,feriado,evento_comercial&evento_comercial=not.is.null&order=fecha')
      ]);
      [S.embudo, S.mkt, S.vistas, S.busq, S.correo, S.prod, S.costos, S.cal] = r;
      S.vHist = (S.vHist || 0) + 1;
    }
  };

  window.D = { S, F, N, carga, memo, PREGUNTAS, responder, delta, hoy, horaCasa, ahoraCasa, masDias, MESES, suma, per };
})();
