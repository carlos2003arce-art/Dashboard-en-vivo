/* Capas de detalle: ampliar un panel, ficha de producto o canal y buscador. */
(function () {
  const { S, F, N, memo, PREGUNTAS } = D, { h } = G, $ = (q) => document.querySelector(q), calmo = matchMedia('(prefers-reduced-motion: reduce)');
  const caja = (id, et) => { const d = h('dialog', { id, 'aria-label': et, onclick: (e) => { if (e.target === d) d.close(); } }); document.body.append(d); return d; };
  const equis = (d) => h('button', { type: 'button', class: 'equis', 'aria-label': 'Cerrar', onclick: () => d.close() }, '×');

  /* ---------- Ampliar panel ---------- */
  const amplia = caja('amplia', 'Panel ampliado'); let hueco = null, abierto = null;
  function transicion(el, fn) {
    if (!document.startViewTransition || calmo.matches || document.hidden) return fn();
    el.style.viewTransitionName = 'panel'; document.documentElement.classList.add('vt-panel');
    const t = document.startViewTransition(fn), fin = () => { el.style.viewTransitionName = ''; document.documentElement.classList.remove('vt-panel'); }; t.ready.catch(() => {}); t.finished.then(fin, fin);
  }
  function ampliar(id) {
    const P = APP.paneles[id]; if (abierto || !P) return; G.sinTip();
    transicion(P.el, () => { abierto = id; hueco = h('div', { class: P.el.className, style: `height:${P.el.offsetHeight}px;visibility:hidden` }); P.el.replaceWith(hueco); P.datosEl = h('div', { class: 'datos-amp' }); P.el.insertBefore(P.datosEl, P.el.querySelector('footer')); amplia.append(P.el); amplia.showModal(); APP.pintar(id, true); });
  }
  const reducir = () => {
    if (!abierto) return; const id = abierto, P = APP.paneles[id]; G.sinTip();
    transicion(P.el, () => { abierto = null; amplia.close(); P.datosEl.remove(); P.datosEl = null; hueco.replaceWith(P.el); hueco = null; APP.pintar(id, true); const b = P.el.querySelector('.amp'); if (b) b.focus({ preventScroll: true }); });
  };
  amplia.addEventListener('cancel', (e) => { e.preventDefault(); reducir(); }); amplia.addEventListener('close', () => reducir());

  /* ---------- Ficha lateral ---------- */
  const ficha = caja('ficha', 'Ficha de detalle');
  function abrirFicha(o) {
    G.sinTip(); const g = h('div', { class: 'cuerpo' });
    ficha.replaceChildren(equis(ficha), h('div', { class: 'f-cab' }, o.img && h('img', { src: o.img, alt: '', width: 112, height: 112, onerror: (e) => e.target.remove() }), h('div', null, h('p', { class: 'rot' }, o.tipo), h('h2', null, o.titulo), h('p', { class: 'rot' }, o.sub || ''))),
      h('dl', { class: 'f-kpi' }, o.kpis.filter(Boolean).map(([t, v, n]) => h('div', null, h('dt', null, t), h('dd', null, v), n && h('small', null, n)))), h('h3', null, o.grafico), g, h('p', { class: 'nota-f' }, o.nota));
    if (!ficha.open) { ficha.showModal(); if (!calmo.matches) ficha.animate([{ transform: 'translateX(60px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
    ficha.scrollTop = 0; if (o.serie.length) G.linea(g, o.serie, o.linea); else g.append(h('p', { class: 'resp' }, 'Sin historial en este período.'));
  }
  function producto(slug) {
    const p = N.productos().find((x) => x.slug === slug), st = S.stock && S.stock.productos.find((x) => x.slug === slug); if (!p) return;
    const dias = memo().vistas.filter((x) => x.slug === slug).sort((a, b) => a.fecha < b.fecha ? -1 : 1);
    abrirFicha({ tipo: F.cap(p.familia), titulo: p.nombre, sub: 'Precio de lista $' + F.num(p.precio), img: APP.foto(slug, 640),
      kpis: [['Unidades vendidas', F.num(p.unidades)], p.margen != null && ['Margen bruto', F.clp(p.margen), F.pct(p.margenPct, 0) + ' del precio'], ['Vistas', F.corto(p.vistas), F.pct(p.conv, 2) + ' termina en venta'], st && ['Stock para', F.dec(st.dias) + ' días', F.num(st.stock) + ' unidades']],
      grafico: 'Unidades vendidas por día', serie: dias.map((x) => ({ x: x.fecha, y: x.unidades_vendidas, nota: F.num(x.vistas) + ' vistas' })), linea: { fmt: F.num, alto: 220, sumar: true, etiqueta: 'Unidades por día' }, nota: `Cifras de ${D.per()}, sin contar hoy.` });
  }
  function canal(nombre) {
    const f = N.fuentes().find((x) => x.nombre === nombre), r = N.roas().find((x) => x.nombre === nombre); if (!f) return;
    const dia = new Map(); memo().emb.filter((x) => x.fuente === nombre).forEach((x) => { const a = dia.get(x.fecha) || { v: 0, c: 0 }; a.v += +x.ingresos || 0; a.c += +x.compras || 0; dia.set(x.fecha, a); });
    const inv = new Map(); memo().mkt.filter((x) => x.canal === nombre).forEach((x) => inv.set(x.fecha, (inv.get(x.fecha) || 0) + (+x.inversion || 0)));
    const serie = [...dia].sort((a, b) => a[0] < b[0] ? -1 : 1);
    abrirFicha({ tipo: r ? 'Canal pagado' : 'Origen sin inversión registrada', titulo: F.cap(nombre), sub: `${F.pct(f.parte)} de la venta`,
      kpis: [['Ventas', F.clp(f.ingresos), F.num(f.compras) + ' compras'], r && ['Inversión', F.clp(r.inversion)], r && ['ROAS', F.veces(r.roas)], r && ['Costo por compra', F.clp(r.cpa)], ['Conversión', F.pct(f.conv, 2), F.corto(f.sesiones) + ' visitas'], !r && ['Ticket promedio', F.clp(f.ingresos / (f.compras || 1))]],
      grafico: r ? 'Ventas e inversión por día' : 'Ventas por día', serie: serie.map(([x, a]) => ({ x, y: a.v, nota: F.num(a.c) + ' compras' })), linea: { fmt: F.clp, alto: 220, sumar: true, etiqueta: 'Ventas por día', serie: 'Ventas', previa: r && { nombre: 'Inversión', y: serie.map(([x]) => inv.has(x) ? inv.get(x) : null) } }, nota: `Cifras de ${D.per()}, sin contar hoy.` });
  }

  /* ---------- Buscador ---------- */
  const buscar = caja('buscar', 'Buscar en el dashboard'), campo = h('input', { type: 'text', placeholder: 'Busca una pregunta, producto o acción', 'aria-label': 'Buscar', autocomplete: 'off', spellcheck: 'false', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'b-lista' }), lista = h('div', { id: 'b-lista', role: 'listbox' }); buscar.append(campo, lista);
  const plano = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); let ops = [], sel = 0;
  const catalogo = () => [
    ...Object.entries(APP.VISTAS).map(([id, v], i) => ({ g: 'Secciones', t: v.titulo, d: 'Tecla ' + (i + 1), k: v.bajada, f: () => APP.ir(id) })),
    ...PREGUNTAS.map((p) => ({ g: 'Preguntas', t: p.q, d: p.tema, k: p.k, f: () => APP.irAPanel(p.id) })),
    ...N.fuentes().map((x) => ({ g: 'Canales', t: F.cap(x.nombre), d: F.clp(x.ingresos), k: 'canal origen', f: () => canal(x.nombre) })),
    ...N.productos().map((x) => ({ g: 'Productos', t: x.nombre, d: F.cap(x.familia), k: x.familia, f: () => producto(x.slug) })),
    { g: 'Acciones', t: 'Cambiar modo claro u oscuro', k: 'tema color noche', f: () => APP.tema() }, { g: 'Acciones', t: 'Presentar en pantalla completa', k: 'tv rotacion', f: () => APP.presentar() },
    ...[7, 14, 30, 0].map((n) => ({ g: 'Acciones', t: n ? `Ver los últimos ${n} días` : 'Ver todo el período', k: 'periodo rango fecha', f: () => APP.rango(n) }))
  ];
  function filtrar() {
    const q = plano(campo.value.trim()), pal = q.split(/\s+/).filter(Boolean); let c = [];
    try { c = catalogo(); } catch (e) { c = Object.entries(APP.VISTAS).map(([id, v]) => ({ g: 'Secciones', t: v.titulo, k: '', f: () => APP.ir(id) })); }
    ops = !q ? c.filter((x) => x.g === 'Secciones' || x.g === 'Acciones') : c.map((x) => { const t = plano(x.t), k = plano(x.k || ''); return { x, p: pal.every((w) => t.includes(w) || k.includes(w)) ? pal.reduce((s, w) => s + (t.startsWith(w) ? 3 : t.includes(w) ? 2 : 1), 0) : 0 }; }).filter((r) => r.p).sort((a, b) => b.p - a.p).slice(0, 9).map((r) => r.x);
    if (q) ops.push({ g: 'Asistente', t: `Preguntar a ${CONFIG.asistente.nombre}: “${campo.value.trim()}”`, f: () => ASISTENTE.abrirYPreguntar(campo.value) });
    sel = 0; let g = ''; const orden = [...new Set(ops.map((o) => o.g))]; ops = orden.flatMap((n) => ops.filter((o) => o.g === n));
    lista.replaceChildren(...ops.flatMap((o, i) => { const cab = o.g !== g && h('p', { class: 'b-g', role: 'presentation' }, g = o.g); return [cab, h('div', { class: 'b-o', role: 'option', id: 'b-' + i, onclick: () => usar(i), onpointermove: () => { if (sel !== i) { sel = i; marcar(); } } }, h('span', null, o.t), o.d && h('small', null, o.d))].filter(Boolean); })); marcar();
  }
  function marcar(ver) { lista.querySelectorAll('.b-o').forEach((e, i) => { e.setAttribute('aria-selected', i === sel); if (ver && i === sel) e.scrollIntoView({ block: 'nearest' }); }); campo.setAttribute('aria-activedescendant', 'b-' + sel); }
  function usar(i) { const o = ops[i]; if (!o) return; buscar.close(); o.f(); }
  campo.addEventListener('input', filtrar);
  campo.addEventListener('keydown', (e) => { const m = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (m) { e.preventDefault(); sel = (sel + m + ops.length) % ops.length; marcar(true); } else if (e.key === 'Enter') { e.preventDefault(); usar(sel); } });
  function abrirBuscar() { if (document.querySelector('dialog[open]')) return; campo.value = ''; filtrar(); buscar.showModal(); campo.focus(); if (!calmo.matches) buscar.animate([{ opacity: 0, transform: 'translateY(-10px) scale(.985)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
  addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (buscar.open) buscar.close(); else abrirBuscar(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || document.querySelector('dialog[open]')) return;
    const v = Object.keys(APP.VISTAS)[e.key - 1]; if (v) APP.ir(v); else if (e.key === '/') { e.preventDefault(); abrirBuscar(); }
  });
  document.addEventListener('DOMContentLoaded', () => $('#b-buscar').addEventListener('click', abrirBuscar));
  window.DETALLE = { ampliar, reducir, producto, canal, buscar: abrirBuscar, get abierto() { return abierto; } };
})();
