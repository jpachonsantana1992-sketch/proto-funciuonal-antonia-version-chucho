/* Muesca de esquina CAOS (js/antonia-notch.js).
   Un único contorno cerrado, dibujado con un camino propio: el borde baja, hace una S (convexa → cóncava → convexa)
   alrededor del botón con aire parejo y vuelve a su línea. Ese mismo camino sirve para:
   · el relleno y el trazo (una sola línea continua, sin tramos de CSS que se corten),
   · recortar el vidrio de la hoja flotante,
   · guiar el resplandor del input (js/input-liquid.js pide los puntos con AntoniaNotch.points). */
(() => {
  const M = 22, GAP = 6, RK = M + GAP, F = 22, PAD = 4;   // centro del botón (inset), aire, radio del hueco, radio de empalmes
  const NS = 'http://www.w3.org/2000/svg';
  const reg = new WeakMap();
  const n2 = v => +v.toFixed(2);

  // Contorno cerrado en sentido horario. (l, t, r, b) son los bordes; ro = radios [sup-izq, inf-der, inf-izq].
  function outlinePath(l, t, r, b, ro, open = false) {
    const [tl, br, bl] = ro, cx = r - M, cy = t + M;
    const fx = cx - Math.sqrt((RK + F) ** 2 - (cy - t - F) ** 2);
    const fy = cy + Math.sqrt((RK + F) ** 2 - (r - F - cx) ** 2);
    const k = RK / (RK + F);
    const t1 = [cx + (fx - cx) * k, cy + (t + F - cy) * k], t2 = [cx + (r - F - cx) * k, cy + (fy - cy) * k];
    if (open) return [
      `M${n2(l)} ${n2(t + tl)}`, `A${tl} ${tl} 0 0 1 ${n2(l + tl)} ${n2(t)}`, `H${n2(fx)}`,
      `A${F} ${F} 0 0 1 ${n2(t1[0])} ${n2(t1[1])}`, `A${RK} ${RK} 0 0 0 ${n2(t2[0])} ${n2(t2[1])}`, `A${F} ${F} 0 0 1 ${n2(r)} ${n2(fy)}`
    ].join(' ');
    return [
      `M${n2(l + tl)} ${t}`, `H${n2(fx)}`,
      `A${F} ${F} 0 0 1 ${n2(t1[0])} ${n2(t1[1])}`, `A${RK} ${RK} 0 0 0 ${n2(t2[0])} ${n2(t2[1])}`, `A${F} ${F} 0 0 1 ${n2(r)} ${n2(fy)}`,
      `V${n2(b - br)}`, `A${br} ${br} 0 0 1 ${n2(r - br)} ${n2(b)}`, `H${n2(l + bl)}`, `A${bl} ${bl} 0 0 1 ${n2(l)} ${n2(b - bl)}`,
      `V${n2(t + tl)}`, `A${tl} ${tl} 0 0 1 ${n2(l + tl)} ${n2(t)}`, 'Z'
    ].join(' ');
  }
  const radii = el => { const s = getComputedStyle(el); return [s.borderTopLeftRadius, s.borderBottomRightRadius, s.borderBottomLeftRadius].map(v => Math.max(0, parseFloat(v) || 0)); };

  let probe;
  function sampler() {
    if (probe) return probe;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('aria-hidden', 'true'); svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
    probe = document.createElementNS(NS, 'path'); svg.append(probe); document.body.append(svg);
    return probe;
  }
  // Puntos del contorno (x, y, normal hacia fuera, avance 0–1) para el resplandor. (dx, dy) es el origen del lienzo.
  function points(el, count, dx = 0, dy = 0) {
    if (!reg.has(el)) return null;
    const W = el.offsetWidth, H = el.offsetHeight, path = sampler();
    path.setAttribute('d', outlinePath(.5, .5, W - .5, H - .5, radii(el).map(v => Math.max(0, v - .5))));
    const length = path.getTotalLength(), out = [];
    for (let i = 0; i < count; i++) {
      const at = i / count * length, a = path.getPointAtLength(at), b = path.getPointAtLength((at + 1.5) % length), c = path.getPointAtLength((at - 1.5 + length) % length);
      let tx = b.x - c.x, ty = b.y - c.y; const len = Math.hypot(tx, ty) || 1; tx /= len; ty /= len;
      out.push({x: a.x - dx, y: a.y - dy, nx: ty, ny: -tx, s: i / count});
    }
    return out;
  }

  function paint(el, state) {
    const W = el.offsetWidth, H = el.offsetHeight;
    if (!W || !H) return;
    const ro = radii(el), open = state.clip && parseFloat(getComputedStyle(el).borderLeftWidth) === 0, key = `${W}x${H}x${ro}x${open}`;
    if (state.key === key) return;
    state.key = key;
    const inset = ro.map(v => Math.max(0, v - .5));
    const stroke = outlinePath(.5, .5, W - .5, H - .5, inset, open);
    for (const s of [state.svg, state.fillSvg]) if (s) { s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.style.width = `${W}px`; s.style.height = `${H}px`; }
    state.paths.forEach(p => p.setAttribute('d', stroke));
    state.fill.setAttribute('d', outlinePath(0, 0, W, H, ro));
    if (state.clip) {
      // El vidrio se recorta con el mismo camino, ensanchado 1px para no comerse el trazo.
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><path d="${outlinePath(0, 0, W, H, ro)}" fill="#000" stroke="#000" stroke-width="2"/><circle cx="${W - M}" cy="${M}" r="22" fill="#000"/></svg>`;
      el.style.setProperty('--notch-mask', `url("data:image/svg+xml,${encodeURIComponent(svg)}")`);
      el.style.setProperty('--notch-size', `${W}px ${H}px`);
    }
  }

  // mode 'field': el campo pinta su relleno y su trazo con el camino; mode 'glass': la hoja se recorta con una máscara.
  function attach(el, mode = el.matches('.field') ? 'field' : 'glass') {
    if (!el || reg.has(el)) return;
    const mk = cls => { const s = document.createElementNS(NS, 'svg'); s.setAttribute('class', cls); s.setAttribute('aria-hidden', 'true'); return s; };
    const svg = mk('af-notch-stroke'), fillSvg = mode === 'field' ? mk('af-notch-fillsvg') : null;
    const fill = document.createElementNS(NS, 'path'), base = document.createElementNS(NS, 'path'), top = document.createElementNS(NS, 'path');
    fill.setAttribute('class', 'af-notch-fill'); base.setAttribute('class', 'af-notch-base'); top.setAttribute('class', 'af-notch-top');
    svg.append(base, top); el.append(svg);
    if (fillSvg) { fillSvg.append(fill); el.prepend(fillSvg); }
    const state = {key: '', paths: [base, top], fill, svg, fillSvg, clip: mode === 'glass'};
    state.observer = new ResizeObserver(() => paint(el, state));
    state.observer.observe(el);
    reg.set(el, state);
    el.classList.add('has-notch'); el.dataset.notch = mode;
    paint(el, state);
    el.dispatchEvent(new CustomEvent('antonia:notch'));
  }
  function detach(el) {
    const state = reg.get(el);
    if (!state) return;
    state.observer.disconnect(); state.svg.remove(); state.fillSvg?.remove(); reg.delete(el);
    el.classList.remove('has-notch'); delete el.dataset.notch;
    for (const p of ['--notch-mask', '--notch-size']) el.style.removeProperty(p);
    el.dispatchEvent(new CustomEvent('antonia:notch'));
  }
  window.AntoniaNotch = {attach, detach, points};

  // La hoja flotante se vuelve a dibujar con cada actualización de la tarjeta: se engancha sola.
  const scan = () => document.querySelectorAll('.af-trk:not(.af-trk-island) > .af-trk-panel:not(.has-notch)').forEach(el => attach(el, 'glass'));
  new MutationObserver(scan).observe(document.documentElement, {childList: true, subtree: true});
  scan();
})();
