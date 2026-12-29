/* Gráficos propios en SVG y HTML, sin librerías externas. */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  // h: crea HTML. Los textos entran siempre como texto, nunca como código.
  function poner(e, at, hijos) {
    for (const k in at || {}) {
      const v = at[k]; if (v == null || v === false) continue;
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k === 'style') e.style.cssText = v;
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const c of hijos.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c));
    return e;
  }
  const h = (t, at, ...c) => poner(document.createElement(t), at, c);
  const s = (t, at, ...c) => poner(document.createElementNS(NS, t), at, c);

  /* ---------- Tooltip único ---------- */
  const tip = h('div', { class: 'tip', role: 'status' });
  document.addEventListener('DOMContentLoaded', () => document.body.append(tip));
  function verTip(x, y, valor, filas) {
    tip.replaceChildren(h('strong', null, valor), ...filas.filter(Boolean).map((f) => h('span', null, f)));
    tip.classList.add('on');
    const r = tip.getBoundingClientRect();
    tip.style.transform = `translate3d(${Math.max(8, Math.min(innerWidth - r.width - 8, x - r.width / 2))}px,${y - r.height - 14 < 8 ? y + 18 : y - r.height - 14}px,0)`;
  }
  const sinTip = () => tip.classList.remove('on');
  addEventListener('scroll', sinTip, { passive: true });
  const conTip = (el, valor, filas) => {
    el.addEventListener('pointermove', (e) => verTip(e.clientX, e.clientY, valor, filas));
    el.addEventListener('pointerleave', sinTip);
    el.addEventListener('focus', () => { const r = el.getBoundingClientRect(); verTip(r.left + r.width / 2, r.top, valor, filas); });
    el.addEventListener('blur', sinTip);
  };

  /* ---------- Escala con números redondos ---------- */
  function marcas(max, n = 3) {
    if (!(max > 0)) return [0, 1];
    const b = max / n, p = 10 ** Math.floor(Math.log10(b)), paso = [1, 2, 2.5, 5, 10].find((m) => m * p >= b) * p, r = [];
    for (let v = 0; v < max + paso; v += paso) { r.push(v); if (v >= max) break; }
    return r;
  }
  const lienzo = (el, alto, et) => {
    const w = Math.max(240, el.clientWidth);
    const g = s('svg', { viewBox: `0 0 ${w} ${alto}`, width: w, height: alto, role: 'img', 'aria-label': et || 'Gráfico' });
    el.replaceChildren(g); return [g, w];
  };
  function ejeY(g, w, y, ticks, fmt) {
    ticks.forEach((t) => {
      g.append(s('line', { x1: 0, x2: w, y1: y(t), y2: y(t), class: t ? 'grid' : 'base' }));
      if (t) g.append(s('text', { x: 0, y: y(t) - 5, class: 'eje' }, fmt(t)));
    });
  }

  /* Línea diaria. datos: [{x:fecha, y, nota, hueco}] */
  function linea(el, datos, o) {
    const alto = o.alto || 220, [g, w] = lienzo(el, alto, o.etiqueta);
    if (datos.length < 2) return;
    const T = 22, B = 26, ticks = marcas(Math.max(...datos.map((d) => d.y), o.ref ? o.ref.v : 0)), top = ticks[ticks.length - 1];
    const x = (i) => 6 + i * (w - 12) / (datos.length - 1), y = (v) => T + (alto - T - B) * (1 - v / top);
    ejeY(g, w, y, ticks, o.fmt);
    const pts = datos.map((d, i) => [x(i), y(d.y)]), path = 'M' + pts.map((p) => p.map((v) => v.toFixed(1)).join()).join('L');
    g.append(s('path', { d: `${path}L${x(datos.length - 1)},${y(0)}L${x(0)},${y(0)}Z`, class: 'area ' + (o.clase || '') }), s('path', { d: path, class: 'linea ' + (o.clase || ''), pathLength: 1 }));
    if (o.ref) g.append(s('line', { x1: 0, x2: w, y1: y(o.ref.v), y2: y(o.ref.v), class: 'ref' }), s('text', { x: w, y: y(o.ref.v) - 6, class: 'eje fuerte', 'text-anchor': 'end' }, o.ref.t));
    datos.forEach((d, i) => { if (d.hueco) g.append(s('circle', { cx: x(i), cy: y(d.y), r: 4, class: 'hueco' })); });
    const cada = Math.ceil(datos.length / Math.max(2, Math.floor(w / 90)));
    datos.forEach((d, i) => { if (i % cada === 0 && i < datos.length - cada / 2 || i === datos.length - 1) g.append(s('text', { x: x(i), y: alto - 6, class: 'eje', 'text-anchor': i === 0 ? 'start' : i === datos.length - 1 ? 'end' : 'middle' }, D.F.dia(d.x))); });
    const guia = s('line', { y1: T, y2: alto - B, class: 'guia' }), pto = s('circle', { r: 5, class: 'punto ' + (o.clase || '') });
    g.append(guia, pto);
    const fin = datos.length - 1; let act = fin;
    const marcar = (i, ver) => { act = i; pto.setAttribute('cx', x(i)); pto.setAttribute('cy', y(datos[i].y)); guia.setAttribute('x1', x(i)); guia.setAttribute('x2', x(i)); guia.style.opacity = ver ? 1 : 0; };
    marcar(fin, false);
    const mostrar = (i) => { marcar(i, true); const r = g.getBoundingClientRect(), k = r.width / w; verTip(r.left + x(i) * k, r.top + y(datos[i].y) * k, (o.fmtTip || o.fmt)(datos[i].y), [D.F.dia(datos[i].x), datos[i].nota]); };
    const caja = s('rect', { x: 0, y: 0, width: w, height: alto, fill: 'transparent', tabindex: 0, 'aria-label': 'Recorrer con flechas' });
    caja.addEventListener('pointermove', (e) => { const r = g.getBoundingClientRect(); mostrar(Math.max(0, Math.min(fin, Math.round(((e.clientX - r.left) * w / r.width - 6) / (w - 12) * fin)))); });
    const salir = () => { marcar(fin, false); sinTip(); };
    caja.addEventListener('pointerleave', salir); caja.addEventListener('blur', salir);
    caja.addEventListener('keydown', (e) => { const m = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (m) { e.preventDefault(); mostrar(Math.max(0, Math.min(fin, act + m))); } });
    g.append(caja);
  }

  /* Columnas. datos: [{x, y, filas, tenue}] */
  function columnas(el, datos, o) {
    const alto = o.alto || 220, [g, w] = lienzo(el, alto, o.etiqueta), T = 22, B = 24;
    const ticks = marcas(Math.max(...datos.map((d) => d.y), 0)), top = ticks[ticks.length - 1], y = (v) => T + (alto - T - B) * (1 - v / top);
    ejeY(g, w, y, ticks, o.fmt);
    const m = 58, banda = (w - m) / datos.length, an = Math.min(24, banda - 3), salto = Math.ceil(30 / banda);
    datos.forEach((d, i) => {
      const cx = m + banda * (i + .5), al = y(0) - y(d.y), r = Math.min(4, al);
      const grupo = s('g', { class: 'col', tabindex: d.y ? 0 : null });
      if (al > 0) grupo.append(s('path', { class: 'barra' + (d.tenue ? ' tenue' : ''), style: `animation-delay:${i * 18}ms`, d: `M${cx - an / 2},${y(0)}v${-(al - r)}q0,${-r} ${r},${-r}h${an - 2 * r}q${r},0 ${r},${r}v${al - r}Z` }));
      grupo.append(s('rect', { x: m + banda * i, y: T, width: banda, height: alto - T - B, fill: 'transparent' }));
      if (i % salto === 0) g.append(s('text', { x: cx, y: alto - 6, class: 'eje', 'text-anchor': 'middle' }, d.x));
      if (d.y) conTip(grupo, (o.fmtTip || o.fmt)(d.y), d.filas || []);
      g.append(grupo);
    });
  }

  /* Barras horizontales.
     filas: [{nombre, valor, texto, detalle[], valor2, texto2, alerta, img, apagada}] */
  function barras(el, filas, o = {}) {
    const max = o.max || Math.max(...filas.map((f) => Math.max(f.valor, f.valor2 || 0)), o.ref ? o.ref.v * 1.08 : 0) || 1;
    const previo = el._barras; // al actualizar, las barras se deslizan en vez de reaparecer
    const cont = h('div', { class: 'barras' + (o.img ? ' con-img' : '') + (o.ref ? ' con-ref' : '') });
    if (o.ref) cont.append(h('div', { class: 'fila guiaref', 'aria-hidden': 'true' }, o.img && h('i'), h('span'), h('span', { class: 'pista' }, h('em', { style: `left:${Math.min(100, o.ref.v / max * 100)}%`, class: o.ref.v / max > .5 ? 'izq' : '' }, o.ref.t)), h('b')));
    const nuevo = {};
    filas.forEach((f, i) => {
      const tira = (v, c, k) => {
        const e = Math.max(0, v / max), id = f.nombre + k, b = h('span', { class: 'relleno ' + c, style: `transform:scaleX(${previo && previo[id] != null ? previo[id] : 0});transition-delay:${previo ? 0 : i * 35}ms` });
        nuevo[id] = e; requestAnimationFrame(() => requestAnimationFrame(() => { b.style.transform = `scaleX(${e})`; }));
        return h('span', { class: 'pista' }, b, o.ref && h('u', { style: `left:${Math.min(100, o.ref.v / max * 100)}%` }));
      };
      const img = o.img && h('img', { src: f.img, alt: '', loading: 'lazy', width: 36, height: 36, onerror: (e) => { e.target.style.visibility = 'hidden'; } });
      const fila = h('div', { class: 'fila', tabindex: 0 }, img, h('span', { class: 'nom' }, f.nombre, f.alerta && h('small', { class: 'alerta' }, '▲ ' + f.alerta)),
        f.valor2 == null ? tira(f.valor, f.apagada ? 'apagada' : '', 'a') : h('span', { class: 'doble' }, tira(f.valor, '', 'a'), tira(f.valor2, 'dos', 'b')), h('b', null, f.texto, f.texto2 && h('small', null, f.texto2)));
      conTip(fila, f.texto, [f.nombre, ...(f.detalle || [])]);
      cont.append(fila);
    });
    el._barras = nuevo;
    el.replaceChildren(...(o.leyenda ? [h('div', { class: 'leyenda' }, h('span', null, h('i'), o.leyenda[0]), h('span', null, h('i', { class: 'dos' }), o.leyenda[1]))] : []), cont);
  }

  /* Dispersión. datos: [{nombre, x, y, foco, filas}] */
  function dispersion(el, datos, o) {
    const alto = 310, [g, w] = lienzo(el, alto, o.etiqueta), T = 40, B = 40, m = 44;
    const ty = marcas(Math.max(...datos.map((d) => d.y), 0)), tx = marcas(Math.max(...datos.map((d) => d.x), 0), 4);
    const x = (v) => m + (w - m - 12) * v / tx[tx.length - 1], y = (v) => T + (alto - T - B) * (1 - v / ty[ty.length - 1]);
    ejeY(g, w, y, ty, o.fmtY);
    tx.forEach((t) => g.append(s('text', { x: x(t), y: alto - 22, class: 'eje', 'text-anchor': t === tx[tx.length - 1] ? 'end' : 'middle' }, o.fmtX(t))));
    g.append(s('text', { x: w - 12, y: alto - 5, class: 'eje', 'text-anchor': 'end' }, o.ejeX), s('text', { x: 0, y: 10, class: 'eje' }, o.ejeY));
    const c = datos.map((d) => { const k = s('circle', { cx: x(d.x), cy: y(d.y), r: 5, class: 'disp' + (d.foco ? ' foco' : '') }); g.append(k); return k; });
    let ant = null; const caja = s('rect', { width: w, height: alto, fill: 'transparent' });
    const salir = () => { if (ant != null) c[ant].classList.remove('on'); ant = null; sinTip(); };
    caja.addEventListener('pointermove', (e) => {
      const r = g.getBoundingClientRect(), k = r.width / w, px = (e.clientX - r.left) / k, py = (e.clientY - r.top) / k;
      let mj = 0, md = 1e9; datos.forEach((d, i) => { const q = Math.hypot(x(d.x) - px, y(d.y) - py); if (q < md) { md = q; mj = i; } });
      salir(); if (md > 60) return;
      ant = mj; c[mj].classList.add('on'); verTip(r.left + x(datos[mj].x) * k, r.top + y(datos[mj].y) * k, datos[mj].nombre, datos[mj].filas);
    });
    caja.addEventListener('pointerleave', salir); g.append(caja);
  }

  /* Mapa de Chile, contorno simplificado de Arica a Chiloé */
  const CHILE = [[-69.59,-17.58],[-69.1,-18.26],[-68.97,-18.98],[-68.44,-19.41],[-68.76,-20.37],[-68.22,-21.49],[-67.83,-22.87],[-67.11,-22.74],[-66.99,-22.99],[-67.33,-24.03],[-68.42,-24.52],[-68.39,-26.19],[-68.59,-26.51],[-68.3,-26.9],[-69,-27.52],[-69.66,-28.46],[-70.01,-29.37],[-69.92,-30.34],[-70.54,-31.37],[-70.07,-33.09],[-69.81,-33.27],[-69.82,-34.19],[-70.39,-35.17],[-70.36,-36.01],[-71.12,-36.66],[-71.12,-37.58],[-70.81,-38.55],[-71.41,-38.92],[-71.68,-39.81],[-71.92,-40.83],[-71.75,-42.05],[-72.15,-42.25],[-71.92,-43.41],[-72.9,-43.6],[-72.72,-42.38],[-73.39,-42.12],[-73.7,-43.37],[-74.33,-43.22],[-74.02,-41.79],[-73.68,-39.94],[-73.22,-39.26],[-73.51,-38.28],[-73.59,-37.16],[-73.17,-37.12],[-72.55,-35.51],[-71.86,-33.91],[-71.44,-32.42],[-71.67,-30.92],[-71.37,-30.1],[-71.49,-28.86],[-70.91,-27.64],[-70.72,-25.71],[-70.4,-23.63],[-70.09,-21.39],[-70.16,-19.76],[-70.37,-18.35],[-69.86,-18.09]];
  const REG = { 'Antofagasta': [-70.1, -23.65], 'Coquimbo': [-71.1, -29.95], 'Valparaíso': [-71.45, -33.0], 'Región Metropolitana': [-70.65, -33.5], 'Biobío': [-72.8, -36.9], 'La Araucanía': [-72.6, -38.75], 'Los Ríos': [-73.1, -39.85], 'Los Lagos': [-72.9, -41.35] };
  const MAPA = { alto: 560, ancho: 240, p: ([lo, la]) => [(lo + 76) * 21 - 10, (-17 - la) * 20.6 + 8] };
  function mapa(el, comunas) {
    const r = {}; comunas.forEach((c) => { const a = r[c.region] || (r[c.region] = { t: 0, n: 0, c: [] }); a.t += c.total; a.n += c.n; a.c.push(c.ciudad); });
    const tot = Object.values(r).reduce((q, a) => q + a.t, 0) || 1, mx = Math.max(...Object.values(r).map((a) => a.t), 1);
    if (!el._g) {
      const g = s('svg', { viewBox: `0 0 ${MAPA.ancho} ${MAPA.alto}`, class: 'mapa', role: 'img', 'aria-label': 'Ventas de hoy por región' });
      g.append(s('path', { d: 'M' + CHILE.map((q) => MAPA.p(q).map((v) => v.toFixed(1)).join()).join('L') + 'Z', class: 'tierra' }));
      el._capa = s('g'); el._pulsos = s('g'); g.append(el._capa, el._pulsos); el._g = g; el.replaceChildren(g);
    }
    el._capa.replaceChildren(...Object.entries(r).filter(([k]) => REG[k]).sort((a, b) => b[1].t - a[1].t).map(([k, a]) => {
      const [x, y] = MAPA.p(REG[k]), rad = Math.max(4, Math.sqrt(a.t / mx) * 24);
      const izq = x - rad - 8, n = k === 'Región Metropolitana' ? 'Metropolitana' : k;
      const g = s('g', { class: 'region', tabindex: 0 }, s('circle', { cx: x, cy: y, r: rad, class: 'burbuja' }), s('text', k === 'Valparaíso' ? { x: izq - 2, y: y + 1, 'text-anchor': 'end' } : { x: Math.max(x + rad + 7, 118), y: y + 4 }, n), s('circle', { cx: x, cy: y, r: Math.max(rad, 12), fill: 'transparent' }));
      conTip(g, D.F.clp(a.t), [k, `${D.F.num(a.n)} ventas · ${D.F.pct(a.t / tot, 0)} del total`, a.c.join(', ')]); return g;
    }));
  }
  function pulso(el, region) {
    if (!el || !el._pulsos || !REG[region] || el._pulsos.childElementCount > 6) return;
    const [x, y] = MAPA.p(REG[region]), c = s('circle', { cx: x, cy: y, r: 30, class: 'pulso' });
    c.addEventListener('animationend', () => c.remove()); el._pulsos.append(c);
  }

  function tabla(el, cols, filas) {
    el.replaceChildren(h('div', { class: 'tabla', tabindex: 0 }, h('table', null, h('thead', null, h('tr', null, cols.map((c) => h('th', { scope: 'col' }, c)))), h('tbody', null, filas.map((f) => h('tr', null, f.map((v) => h('td', null, v))))))));
  }
  window.G = { h, s, linea, columnas, barras, dispersion, mapa, pulso, tabla, sinTip };
})();
