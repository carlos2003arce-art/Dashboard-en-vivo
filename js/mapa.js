/* Mapa de Chile con límites reales. Al elegir una región se acerca hasta sus comunas.
   Las formas están en mapa-chile.js (regiones) y mapa-comunas.js (se descarga al acercarse). */
(function () {
  const { h, s, conTip, sinTip } = G, calmo = matchMedia('(prefers-reduced-motion: reduce)');
  const ALIAS = { Chicureo: 'Colina' }; // localidades que no son comuna
  const comunaDe = (c) => ALIAS[c] || c;
  const M = window.MAPA_CHILE, nombreReg = (r) => r === 'Región Metropolitana' ? 'Metropolitana' : r;
  let pedido = null;
  const comunas = () => pedido || (pedido = new Promise((ok, mal) => {
    const e = h('script', { src: 'js/mapa-comunas.js', onload: () => ok(window.MAPA_COMUNAS), onerror: () => { pedido = null; mal(new Error('No se pudo cargar el detalle')); } }); document.head.append(e);
  }));
  const tono = (v, mx) => v > 0 ? `color-mix(in oklab, var(--s1) ${Math.round(22 + 78 * Math.sqrt(v / mx))}%, var(--tierra))` : 'var(--tierra)';

  function crear(el) {
    const m = { el, foco: null, filas: new Map(), formas: {}, com: {} };
    m.nac = s('g', { class: 'nac' }); m.det = s('g', { class: 'det', transform: 'scale(.1)' }); m.pul = s('g');
    m.svg = s('svg', { class: 'mapa', role: 'img', 'aria-label': 'Mapa de Chile con las ventas de hoy. El detalle está en la lista.' }, m.nac, m.det, m.pul);
    for (const r in M.reg) {
      const p = m.formas[r] = s('path', { d: M.reg[r], class: 'forma' }); m.nac.append(p);
      p.addEventListener('click', () => enfocar(m, r)); unir(m, p, r);
      conTip(p, () => D.F.clp((m.reg[r] || { t: 0 }).t), () => { const a = m.reg[r]; return [r, a ? `${D.F.num(a.n)} ventas · ${D.F.pct(a.t / m.tot, 0)} del total` : 'Sin ventas hoy', a && 'Clic para ver sus comunas']; });
    }
    m.lista = h('div', { class: 'rk' });
    m.volver = h('button', { type: 'button', class: 'enlace volver', hidden: true, onclick: () => enfocar(m, null) }, '← Todo Chile');
    m.caja = h('div', { class: 'chile' }, m.svg, m.volver, m.lista); el.replaceChildren(m.caja);
    m.caja.addEventListener('keydown', (e) => { if (e.key === 'Escape' && m.foco) { e.preventDefault(); e.stopPropagation(); enfocar(m, null); } });
    return m;
  }
  function unir(m, nodo, k) { // resalta a la vez la forma y su fila
    const marcar = (on) => { const f = m.filas.get(k), p = m.foco ? m.com[comunaDe(k)] : m.formas[k]; if (f) f.classList.toggle('on', on); if (p) { p.classList.toggle('on', on); if (on && p.nextSibling) p.parentNode.append(p); } };
    nodo.addEventListener('pointerenter', () => { if (!nodo.classList.contains('on')) marcar(true); }); nodo.addEventListener('pointerleave', () => marcar(false));
    nodo.addEventListener('focus', () => marcar(true)); nodo.addEventListener('blur', () => marcar(false));
  }

  function listar(m) {
    const items = m.foco ? m.datos.filter((c) => c.region === m.foco).map((c) => ({ k: c.ciudad, t: c.total, n: c.n, nom: comunaDe(c.ciudad) === c.ciudad ? c.ciudad : `${c.ciudad} (${comunaDe(c.ciudad)})` })) : Object.entries(m.reg).map(([k, a]) => ({ k, t: a.t, n: a.n, nom: nombreReg(k) }));
    items.sort((a, b) => b.t - a.t); const mx = items.length ? items[0].t : 1, antes = new Map([...m.filas].map(([k, f]) => [k, f.offsetTop]));
    const vistos = new Set(items.map((i) => i.k)); for (const [k, f] of m.filas) if (!vistos.has(k)) { f.remove(); m.filas.delete(k); }
    items.forEach((i, pos) => {
      let f = m.filas.get(i.k);
      if (!f) {
        f = h(m.foco ? 'div' : 'button', { type: m.foco ? null : 'button', class: 'rk-f' }, h('span'), h('b'), h('small'), h('i'));
        if (!m.foco) f.addEventListener('click', () => enfocar(m, i.k)); unir(m, f, i.k); m.filas.set(i.k, f);
        if (!calmo.matches) f.animate([{ opacity: 0, transform: 'translateX(12px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 60 + pos * 35, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
      }
      f.children[0].textContent = i.nom; f.children[1].textContent = D.F.clp(i.t); f.children[2].textContent = D.F.pct(i.t / m.tot, 0);
      requestAnimationFrame(() => { f.children[3].style.transform = `scaleX(${i.t / mx})`; });
      if (m.lista.children[pos] !== f) m.lista.insertBefore(f, m.lista.children[pos] || null);
    });
    if (!calmo.matches) for (const [k, f] of m.filas) { const d = antes.has(k) ? antes.get(k) - f.offsetTop : 0; if (d) f.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 500, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
    if (!items.length) m.lista.replaceChildren(h('p', { class: 'resp' }, 'Sin ventas hoy en esta región.'));
  }

  function encuadre(m) { // qué porción del territorio se ve
    const { W, H } = m;
    if (!m.foco) { const b = m.nac.getBBox(), k = b.height * 1.03 / H, cx = b.x + b.width / 2; return [cx - Math.min(W * .24, 130) * k, b.y - b.height * .015, W * k, H * k]; }
    const con = m.datos.filter((c) => c.region === m.foco).map((c) => m.com[comunaDe(c.ciudad)]).filter(Boolean);
    let cajas = con.length > 3 ? con.map((p) => { const b = p.getBBox(); return [b.x / 10, b.y / 10, (b.x + b.width) / 10, (b.y + b.height) / 10]; }) : [((b) => [b.x, b.y, b.x + b.width, b.y + b.height])(m.formas[m.foco].getBBox())];
    const x0 = Math.min(...cajas.map((c) => c[0])), y0 = Math.min(...cajas.map((c) => c[1])), x1 = Math.max(...cajas.map((c) => c[2])), y1 = Math.max(...cajas.map((c) => c[3]));
    const libre = Math.max(200, H - m.lista.offsetHeight - 56); m.svg.style.setProperty('--corte', libre + 44 + 'px'); const k = Math.max((x1 - x0) / (W * .92), (y1 - y0) / (libre * .94));
    return [(x0 + x1) / 2 - W * k / 2, (y0 + y1) / 2 - (32 + libre / 2) * k, W * k, H * k];
  }
  function mover(m, suave) {
    const a = m.vb, b = encuadre(m), poner = (v) => { m.vb = v; m.svg.setAttribute('viewBox', v.map((x) => x.toFixed(1)).join(' ')); };
    cancelAnimationFrame(m.raf); if (!a || !suave || calmo.matches || document.hidden) return poner(b);
    const t0 = performance.now(), dur = 850;
    const paso = (t) => { // el zoom avanza en escala logarítmica para que se sienta parejo
      const p = Math.min(1, Math.max(0, (t - t0) / dur)), e = p < .5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2, w = a[2] * (b[2] / a[2]) ** e, q = Math.abs(b[2] - a[2]) < 1 ? e : (w - a[2]) / (b[2] - a[2]);
      poner([a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, w, a[3] + (b[3] - a[3]) * q]); if (p < 1) m.raf = requestAnimationFrame(paso);
    };
    m.raf = requestAnimationFrame(paso);
  }
  function colorear(m) {
    const mx = Math.max(1, ...Object.values(m.reg).map((a) => a.t)); for (const r in m.formas) m.formas[r].style.fill = tono((m.reg[r] || { t: 0 }).t, mx);
    if (!m.foco) return; const v = {}; m.datos.filter((c) => c.region === m.foco).forEach((c) => { v[comunaDe(c.ciudad)] = (v[comunaDe(c.ciudad)] || 0) + c.total; });
    const mc = Math.max(1, ...Object.values(v)); for (const c in m.com) m.com[c].style.fill = tono(v[c] || 0, mc);
  }
  async function enfocar(m, r) {
    if (m.foco === r) return; sinTip(); const turno = m.turno = (m.turno || 0) + 1, teclado = m.caja.contains(document.activeElement);
    let formas = null; if (r) try { formas = (await comunas())[r]; } catch (e) { formas = {}; } if (turno !== m.turno) return;
    m.foco = r; m.caja.classList.toggle('cerca', !!r); m.volver.hidden = !r; m.volver.textContent = r ? `← Todo Chile · ${r}` : ''; m.pul.replaceChildren();
    for (const k in m.formas) m.formas[k].classList.toggle('oculta', k === r);
    m.filas.clear(); m.lista.replaceChildren(); m.com = {};
    m.det.replaceChildren(...Object.entries(formas || {}).map(([c, d]) => {
      const p = m.com[c] = s('path', { d, class: 'forma' }), dato = () => m.datos.filter((x) => x.region === r && comunaDe(x.ciudad) === c), k = (dato()[0] || { ciudad: c }).ciudad;
      unir(m, p, k); conTip(p, () => D.F.clp(D.suma(dato(), 'total')), () => { const x = dato(); return [c, x.length ? `${D.F.num(D.suma(x, 'n'))} ventas · ${D.F.pct(D.suma(x, 'total') / m.tot, 0)} del total` : 'Sin ventas hoy']; }); return p;
    }));
    if (r && !calmo.matches) m.det.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600 });
    listar(m); colorear(m); mover(m, true); if (teclado) (r ? m.volver : m.lista.firstChild || m.volver).focus({ preventScroll: true });
  }

  G.mapa = function (el, datos) {
    if (!M) return; const nuevo = !el._m, m = el._m || (el._m = crear(el));
    const W = Math.min(820, el.clientWidth), H = el.closest('#amplia') ? Math.max(460, Math.min(760, innerHeight - 250)) : innerWidth < 640 ? 540 : 620, otro = W !== m.W || H !== m.H;
    m.W = W; m.H = H; m.caja.style.cssText = 'height:' + H + 'px;width:' + W + 'px'; m.svg.setAttribute('width', W); m.svg.setAttribute('height', H); m.datos = datos; m.reg = {};
    datos.forEach((c) => { const a = m.reg[c.region] || (m.reg[c.region] = { t: 0, n: 0 }); a.t += c.total; a.n += c.n; }); m.tot = D.suma(datos, 'total') || 1;
    listar(m); colorear(m); if (nuevo || otro) mover(m, false);
    if (nuevo && !calmo.matches) [...m.nac.children].forEach((p, i) => p.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: i * 45, fill: 'backwards' })); // aparece de norte a sur
  };
  G.pulso = function (el, venta) { // cada venta late en su comuna
    const m = el && el._m; if (!m || !m.vb || calmo.matches || m.pul.childElementCount > 6 || (m.foco && m.foco !== venta.region)) return;
    const q = M.pt[comunaDe(venta.ciudad)]; if (!q) return;
    const k = m.vb[3] / m.H, c = s('circle', { cx: q[0], cy: q[1], r: (m.foco ? 26 : 18) * k, class: 'pulso' }); c.addEventListener('animationend', () => c.remove()); m.pul.append(c);
  };
})();
