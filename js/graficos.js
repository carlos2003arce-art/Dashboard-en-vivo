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
  const calmo = matchMedia("(prefers-reduced-motion: reduce)"), val = (v) => typeof v === "function" ? v() : v;
  function verTip(x, y, valor, filas) {
    valor = val(valor); filas = val(filas);
    const casa = document.querySelector("dialog[open]") || document.body; if (tip.parentNode !== casa) casa.append(tip); // sobre las ventanas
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
  const altoDe = (el, a) => el.closest('#amplia') ? Math.max(a, Math.min(540, innerHeight - 380)) : a;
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
    const alto = altoDe(el, o.alto || 220), [g, w] = lienzo(el, alto, o.etiqueta), prev = o.previa && o.previa.y.some((v) => v != null) ? o.previa : null;
    if (prev) el.prepend(h('div', { class: 'leyenda' }, h('span', null, h('i', { class: o.clase || '' }), o.serie), h('span', null, h('i', { class: 'gris' }), prev.nombre)));
    if (datos.length < 2) { el.replaceChildren(h('p', { class: 'resp' }, 'No hay días suficientes en este período.')); return; }
    const T = 22, B = 26, ticks = marcas(Math.max(...datos.map((d) => d.y), ...(prev ? prev.y.map((v) => v || 0) : []), o.ref ? o.ref.v : 0)), top = ticks[ticks.length - 1];
    const x = (i) => 6 + i * (w - 12) / (datos.length - 1), y = (v) => T + (alto - T - B) * (1 - v / top);
    ejeY(g, w, y, ticks, o.fmt);
    const pts = datos.map((d, i) => [x(i), y(d.y)]), path = 'M' + pts.map((p) => p.map((v) => v.toFixed(1)).join()).join('L');
    if (prev) { let d = '', abre = true; prev.y.forEach((v, i) => { if (v == null || i >= datos.length) { abre = true; return; } d += (abre ? 'M' : 'L') + x(i).toFixed(1) + ',' + y(v).toFixed(1); abre = false; }); g.append(s('path', { d, class: 'linea previa' })); }
    const cierre = (p) => `${p}L${x(datos.length - 1)},${y(0)}L${x(0)},${y(0)}Z`, antes = el._pts, pa = s('path', { d: cierre(path), class: 'area ' + (o.clase || '') }), pl = s('path', { d: path, class: 'linea ' + (o.clase || '') + (antes ? ' quieta' : ''), pathLength: 1 });
    g.append(pa, pl); el._pts = pts.map((p) => [p[0] / w, p[1] / alto]);
    if (antes && !calmo.matches && JSON.stringify(antes) !== JSON.stringify(el._pts)) { // al cambiar el período la línea se transforma
      const n = 90, toma = (a, f) => { const q = f * (a.length - 1), i = Math.min(a.length - 2, Math.floor(q)), r = q - i; return [a[i][0] + (a[i + 1][0] - a[i][0]) * r, a[i][1] + (a[i + 1][1] - a[i][1]) * r]; };
      const A = [], Z = []; for (let i = 0; i <= n; i++) { A.push(toma(antes, i / n)); Z.push(toma(el._pts, i / n)); }
      const t0 = performance.now(), paso = (t) => { const q = Math.min(1, Math.max(0, (t - t0) / 550)), e = 1 - (1 - q) ** 4; if (!g.isConnected) return; const d = q < 1 ? 'M' + A.map((a, i) => `${((a[0] + (Z[i][0] - a[0]) * e) * w).toFixed(1)},${((a[1] + (Z[i][1] - a[1]) * e) * alto).toFixed(1)}`).join('L') : path; pl.setAttribute('d', d); pa.setAttribute('d', cierre(d)); if (q < 1) requestAnimationFrame(paso); };
      paso(t0); requestAnimationFrame(paso);
    }
    if (o.ref) g.append(s('line', { x1: 0, x2: w, y1: y(o.ref.v), y2: y(o.ref.v), class: 'ref' }), s('text', { x: w, y: y(o.ref.v) - 6, class: 'eje fuerte', 'text-anchor': 'end' }, o.ref.t));
    datos.forEach((d, i) => { if (d.hueco) g.append(s('circle', { cx: x(i), cy: y(d.y), r: 4, class: 'hueco' })); });
    const cada = Math.ceil(datos.length / Math.max(2, Math.floor(w / 90)));
    datos.forEach((d, i) => { if (i % cada === 0 && i < datos.length - cada / 2 || i === datos.length - 1) g.append(s('text', { x: x(i), y: alto - 6, class: 'eje', 'text-anchor': i === 0 ? 'start' : i === datos.length - 1 ? 'end' : 'middle' }, D.F.dia(d.x))); });
    const guia = s('line', { x1: 0, x2: 0, y1: T, y2: alto - B, class: 'guia' }), pto = s('circle', { r: 5, class: 'punto ' + (o.clase || '') });
    g.append(guia, pto);
    const fin = datos.length - 1; let act = fin;
    const marcar = (i, ver) => { act = i; pto.style.transform = `translate(${x(i)}px,${y(datos[i].y)}px)`; guia.style.transform = `translateX(${x(i)}px)`; guia.style.opacity = ver ? 1 : 0; };
    marcar(fin, false);
    const mostrar = (i) => { marcar(i, true); const r = g.getBoundingClientRect(), k = r.width / w; verTip(r.left + x(i) * k, r.top + y(datos[i].y) * k, (o.fmtTip || o.fmt)(datos[i].y), [D.F.dia(datos[i].x), datos[i].nota, prev && prev.y[i] != null && `${prev.nombre}: ${(o.fmtTip || o.fmt)(prev.y[i])}`]); };
    const sel = s('rect', { y: T, height: alto - T - B, class: 'sel', width: 0 }); g.append(sel); let ini = null;
    const idx = (e) => { const r = g.getBoundingClientRect(); return Math.max(0, Math.min(fin, Math.round(((e.clientX - r.left) * w / r.width - 6) / (w - 12) * fin))); };
    const tramo = (i) => { const a = Math.min(ini, i), b = Math.max(ini, i), q = datos.slice(a, b + 1), ok = q.filter((d) => !d.hueco), t = q.reduce((z, d) => z + d.y, 0), r = g.getBoundingClientRect(), k = r.width / w; sel.setAttribute('x', x(a)); sel.setAttribute('width', x(b) - x(a)); marcar(i, true); verTip(r.left + (x(a) + x(b)) / 2 * k, r.top + T * k, o.fmt(t), [`Suma de ${D.F.dia(datos[a].x)} a ${D.F.dia(datos[b].x)}`, `Promedio: ${o.fmt(ok.reduce((z, d) => z + d.y, 0) / (ok.length || 1))} por día`, ok.length < q.length && 'Promedio sin días incompletos']); };
    const caja = s('rect', { x: 0, y: 0, width: w, height: alto, fill: 'transparent', tabindex: 0, 'aria-label': 'Recorrer con flechas' });
    if (o.sumar) { caja.addEventListener('pointerdown', (e) => { ini = idx(e); caja.setPointerCapture(e.pointerId); }); ['pointerup', 'pointercancel'].forEach((t) => caja.addEventListener(t, () => { ini = null; sel.setAttribute('width', 0); })); }
    caja.addEventListener('pointermove', (e) => { const i = idx(e); if (ini != null && i !== ini) tramo(i); else mostrar(i); });
    const salir = () => { marcar(fin, false); sel.setAttribute('width', 0); sinTip(); };
    caja.addEventListener('pointerleave', salir); caja.addEventListener('blur', salir);
    caja.addEventListener('keydown', (e) => { const m = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (m) { e.preventDefault(); mostrar(Math.max(0, Math.min(fin, act + m))); } });
    g.append(caja);
  }

  /* Columnas. datos: [{x, y, filas, tenue}] */
  function columnas(el, datos, o) {
    const alto = altoDe(el, o.alto || 220), [g, w] = lienzo(el, alto, o.etiqueta), T = 22, B = 24, antes = el._cols, ahora = {};
    const ticks = marcas(Math.max(...datos.map((d) => d.y), 0)), top = ticks[ticks.length - 1], y = (v) => T + (alto - T - B) * (1 - v / top);
    ejeY(g, w, y, ticks, o.fmt);
    const m = 58, banda = (w - m) / datos.length, an = Math.min(24, banda - 3), salto = Math.ceil(30 / banda);
    datos.forEach((d, i) => {
      const cx = m + banda * (i + .5), al = y(0) - y(d.y), r = Math.min(4, al);
      const grupo = s('g', { class: 'col', tabindex: d.y ? 0 : null });
      ahora[d.x] = al; let b;
      if (al > 0) grupo.append(b = s('path', { class: 'barra' + (d.tenue ? ' tenue' : '') + (antes ? ' quieta' : ''), style: `animation-delay:${i * 18}ms`, d: `M${cx - an / 2},${y(0)}v${-(al - r)}q0,${-r} ${r},${-r}h${an - 2 * r}q${r},0 ${r},${r}v${al - r}Z` }));
      grupo.append(s('rect', { x: m + banda * i, y: T, width: banda, height: alto - T - B, fill: 'transparent' }));
      if (i % salto === 0) g.append(s('text', { x: cx, y: alto - 6, class: 'eje', 'text-anchor': 'middle' }, d.x));
      if (d.y) conTip(grupo, (o.fmtTip || o.fmt)(d.y), d.filas || []);
      g.append(grupo); if (b && antes && !calmo.matches && antes[d.x] !== al) b.animate([{ transform: `scaleY(${(antes[d.x] || 0) / al})` }, { transform: 'none' }], { duration: 700, easing: 'cubic-bezier(.2,.8,.2,1)' });
    });
    el._cols = ahora;
  }

  /* Barras horizontales.
     filas: [{nombre, valor, texto, detalle[], valor2, texto2, alerta, img, apagada}] */
  function barras(el, filas, o = {}) {
    const max = o.max || Math.max(...filas.map((f) => Math.max(f.valor, f.valor2 || 0)), o.ref ? o.ref.v * 1.08 : 0) || 1;
    const lugares = {}, act = document.activeElement, conFoco = el.contains(act) && act.dataset ? act.dataset.k : null; el.querySelectorAll('.fila[data-k]').forEach((f) => { lugares[f.dataset.k] = f.offsetTop; });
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
      const fila = h('div', { class: 'fila' + (f.clic ? ' clic' : ''), tabindex: 0, 'data-k': f.nombre, role: f.clic ? 'button' : null, onclick: f.clic, onkeydown: f.clic && ((e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); f.clic(); } }) }, img, h('span', { class: 'nom' }, f.nombre, f.alerta && h('small', { class: 'alerta' }, '▲ ' + f.alerta)),
        f.valor2 == null ? tira(f.valor, f.apagada ? 'apagada' : '', 'a') : h('span', { class: 'doble' }, tira(f.valor, '', 'a'), tira(f.valor2, 'dos', 'b')), h('b', null, f.texto, f.texto2 && h('small', null, f.texto2)));
      conTip(fila, f.texto, [f.nombre, ...(f.detalle || []), f.clic && 'Clic para ver el detalle']);
      cont.append(fila);
    });
    el._barras = nuevo;
    el.replaceChildren(...(o.leyenda ? [h('div', { class: 'leyenda' }, h('span', null, h('i'), o.leyenda[0]), h('span', null, h('i', { class: 'dos' }), o.leyenda[1]))] : []), cont);
    cont.querySelectorAll('.fila[data-k]').forEach((f) => { // si cambia el orden, las filas se desplazan a su nuevo lugar
      const a = lugares[f.dataset.k], d = a == null ? 0 : a - f.offsetTop; if (d && !calmo.matches) f.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 550, easing: 'cubic-bezier(.2,.8,.2,1)' });
      if (conFoco && f.dataset.k === conFoco) f.focus({ preventScroll: true });
    });
  }

  /* Dispersión. datos: [{nombre, x, y, foco, filas}] */
  function dispersion(el, datos, o) {
    const alto = altoDe(el, 310), [g, w] = lienzo(el, alto, o.etiqueta), T = 40, B = 40, m = 44;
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
    caja.addEventListener('pointerleave', salir); caja.addEventListener('click', () => { if (ant != null && datos[ant].clic) datos[ant].clic(); }); g.append(caja);
  }

  function tabla(el, cols, filas) {
    el.replaceChildren(h('div', { class: 'tabla', tabindex: 0 }, h('table', null, h('thead', null, h('tr', null, cols.map((c) => h('th', { scope: 'col' }, c)))), h('tbody', null, filas.map((f) => h('tr', null, f.map((v) => h('td', null, v))))))));
  }
  /* Línea mínima para acompañar un indicador */
  function chispa(el, v) {
    if (v.length < 2) { el.replaceChildren(); return; }
    const mn = Math.min(...v), r = Math.max(...v) - mn || 1, d = "M" + v.map((y, i) => `${(i / (v.length - 1) * 96 + 2).toFixed(1)},${(26 - (y - mn) / r * 22).toFixed(1)}`).join("L");
    el.replaceChildren(s("svg", { viewBox: "0 0 100 30", preserveAspectRatio: "none", class: "chispa", "aria-hidden": "true" }, s("path", { d, class: "linea", pathLength: 1 })));
  }
  window.G = { h, s, linea, columnas, barras, dispersion, tabla, chispa, conTip, sinTip };
})();
