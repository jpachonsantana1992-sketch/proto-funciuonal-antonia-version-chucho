// AntonIA · parallax del home.
// Cada pieza combina dos movimientos: "enter" (llegada ligada al scroll, con su propio retraso y recorrido)
// y "drift" (velocidad distinta a la de la página mientras cruza la pantalla). Además cada una sigue el scroll
// con su propia inercia, para que nada llegue a la vez ni con el mismo ritmo.
// Solo se animan translate, scale y opacity; las medidas se leen una vez y no en cada cuadro.
(() => {
  'use strict';
  const home = document.querySelector('#home'), portal = document.querySelector('#portal-home');
  if (!home || !portal) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)'), small = matchMedia('(max-width: 760px)'), stacked = matchMedia('(max-width: 960px)');

  // Las fotos del ecosistema son fondos CSS: pasan a una capa propia para poder moverlas sin repintar la tarjeta.
  portal.querySelectorAll('.portal-eco-card').forEach(card => {
    const layer = document.createElement('div');
    layer.className = 'portal-eco-media'; layer.setAttribute('aria-hidden', 'true');
    layer.style.backgroundImage = card.style.backgroundImage;
    card.style.backgroundImage = 'none'; card.prepend(layer);
  });

  // y/x: recorrido de llegada en px · at: en qué punto de la pantalla arranca (0 = borde inferior) · span: cuánto scroll tarda
  // drift: px extra al cruzar la pantalla (positivo = más rápido que la página, negativo = más lento) · pace: inercia (menor = más pesada)
  const SCENES = [
    // Saludo: se adelanta y se desvanece al salir.
    ['.intro h1', {leave: -90, pace: 12}],
    // Omar: la foto va atrás; logo, ficha, texto y botón llegan escalonados.
    ['.portal-feature-media', {bg: .09, pace: 6}],
    ['.portal-feature-title', {y: 70, at: .02, span: .42, drift: 34, pace: 7}],
    ['.portal-feature-meta', {y: 110, at: .05, span: .4, drift: 22, pace: 10}],
    ['.portal-feature-body', {y: 150, at: .04, span: .42, drift: 14, pace: 8}],
    ['.portal-feature .portal-btn', {y: 190, at: .02, span: .44, drift: 8, pace: 12}],
    // Títulos de sección: flotan por delante del marco.
    ['.portal-section-title', {y: 90, at: .02, span: .34, drift: 46, pace: 7}],
    // Marcos: crecen al entrar mientras el fondo se queda atrás.
    ['.portal-frame', {y: 60, at: 0, span: .55, zoom: .07, solid: true, pace: 9}],
    ['.portal-frame .portal-bg-media', {bg: .1, pace: 6}],
    ['.portal-frame .portal-chip', {x: -70, y: 30, at: .08, span: .3, pace: 11}],
    ['.portal-frame .portal-h2', {y: 80, at: .1, span: .36, drift: 26, pace: 8}],
    ['.portal-frame .portal-lead', {y: 120, at: .1, span: .4, drift: 14, pace: 6}],
    ['.portal-cards-3 > :nth-child(1)', {y: 90, at: .04, span: .34, drift: 10, pace: 11}],
    ['.portal-cards-3 > :nth-child(2)', {y: 170, at: .06, span: .44, drift: 24, pace: 8}],
    ['.portal-cards-3 > :nth-child(3)', {y: 250, at: .03, span: .54, drift: 38, pace: 6}],
    ['.portal-frame .portal-btn', {y: 60, at: .05, span: .3, pace: 12}],
    // Ecosistema: las dos columnas suben a velocidades distintas.
    ['.portal-eco-card:nth-child(odd)', {y: 50, at: 0, span: .5, solid: true, pace: 10}],
    ['.portal-eco-card:nth-child(even)', {y: 150, at: 0, span: .62, column: 44, solid: true, pace: 7}],
    ['.portal-eco-card:not(.portal-eco-card--contain) .portal-eco-media', {bg: .08, pace: 6}],
    ['.portal-eco-card--contain .portal-eco-media', {y: 90, at: 0, span: .8, solid: true, pace: 5}],
    ['.portal-eco-inner .portal-h2', {y: 60, at: .12, span: .3, pace: 9}],
    ['.portal-eco-inner p', {y: 90, at: .12, span: .36, pace: 7}],
    ['.portal-eco-inner .portal-btn', {y: 120, at: .12, span: .4, pace: 11}],
    // Historias: el video se abre y la fila de comerciales avanza un poco con el scroll.
    ['.portal-reel-wrap', {y: 80, at: 0, span: .7, zoom: .16, solid: true, pace: 8}],
    ['.portal-reel-wrap video', {bg: .07, pace: 6}],
    ['.portal-stories-heading', {y: 100, at: .02, span: .36, drift: 30, pace: 7}],
    ['.portal-marquee-track', {slide: 260, pace: 5}]
  ];

  // Intensidad general: 1 = el recorrido completo de la tabla. Los fondos se regulan aparte porque dependen del sobrante en CSS.
  const FORCE = .38, DEPTH = .5;
  const items = [], paces = new Map();
  for (const [selector, opts] of SCENES) document.querySelectorAll(selector).forEach(el => {
    const pace = 9 + opts.pace * .4; // Inercias cercanas entre sí: se nota el desfase, no el retraso.
    paces.set(pace, null);
    items.push({el, ...opts, pace, box: opts.bg !== undefined || opts.slide ? el.parentElement : opts.column ? el.parentElement : el});
  });

  let vh = innerHeight, running = false, last = 0, frame = 0;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  // offsetTop no incluye los desplazamientos del parallax, así que la medida siempre es la del diseño.
  const pageTop = el => { let top = 0; for (let n = el; n; n = n.offsetParent) top += n.offsetTop; return top; };
  function measure() {
    vh = innerHeight;
    for (const it of items) {
      it.top = pageTop(it.el); it.h = it.el.offsetHeight;
      it.boxTop = it.box === it.el ? it.top : pageTop(it.box); it.boxH = it.box.offsetHeight;
    }
  }
  function reset(it) {
    const s = it.el.style; s.translate = s.scale = s.opacity = s.willChange = ''; s.removeProperty('--in'); it.key = '';
  }
  function paint(it) {
    const s = paces.get(it.pace), amount = FORCE * (small.matches ? .6 : 1), style = it.el.style;
    const near = it.boxTop < s + vh * 1.6 && it.boxTop + it.boxH > s - vh * .6;
    if (!near) { if (it.near !== false) { it.near = false; style.willChange = ''; } if (it.key && it.boxTop < s) return; }
    else if (!it.near) { it.near = true; style.willChange = 'translate, scale, opacity'; }
    let x = 0, y = 0, scale = 1, alpha = 1;
    const across = clamp((it.boxTop + it.boxH / 2 - s - vh / 2) / (vh / 2 + it.boxH / 2), -1, 1); // 1 entra por abajo, -1 sale por arriba
    if (it.bg !== undefined) y = -across * it.bg * DEPTH * it.boxH;
    else if (it.slide) x = -(1 - across) / 2 * it.slide * amount;
    else if (it.leave) { const t = clamp(s / (vh * .6), 0, 1); y = it.leave * t * amount; alpha = 1 - t; }
    else {
      const t = clamp((s + vh * (1 - it.at) - it.top) / (vh * it.span), 0, 1), rest = (1 - t) ** 3;
      x = (it.x || 0) * rest * amount; y = it.y * rest * amount;
      if (it.zoom) scale = 1 - it.zoom * FORCE * rest;
      if (it.drift) y += it.drift * across * amount;
      if (it.column && !stacked.matches) y += it.column * FORCE * across;
      if (!it.solid) alpha = clamp(t * 2.4, 0, 1);
    }
    const key = `${x.toFixed(1)} ${y.toFixed(1)} ${scale.toFixed(4)} ${alpha.toFixed(3)}`;
    if (key === it.key) return;
    it.key = key;
    style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
    if (it.zoom) style.scale = scale.toFixed(4);
    if (it.el.classList.contains('portal-btn')) style.setProperty('--in', alpha.toFixed(3)); // El hover del botón también usa opacity.
    else if (!it.solid && it.bg === undefined && !it.slide) style.opacity = alpha.toFixed(3);
  }
  const active = () => !reduce.matches && !home.classList.contains('is-chat') && !document.hidden;
  function tick(now) {
    running = false;
    if (!active()) return;
    const dt = Math.min(.05, (now - last) / 1000 || .016), target = scrollY; last = now;
    let moving = false;
    for (const [pace, value] of paces) {
      let next = value === null || Math.abs(target - value) > vh * 1.5 ? target : value + (target - value) * (1 - Math.exp(-pace * dt)); // Un salto grande no se anima.
      if (Math.abs(target - next) < .3) next = target; else moving = true;
      paces.set(pace, next);
    }
    items.forEach(paint);
    if (moving) wake();
  }
  function wake() { if (!running) { running = true; frame = requestAnimationFrame(tick); } }
  function refresh() {
    cancelAnimationFrame(frame); running = false;
    portal.classList.toggle('has-parallax', !reduce.matches);
    if (reduce.matches || home.classList.contains('is-chat')) { items.forEach(reset); return; }
    measure(); items.forEach(it => { it.key = ''; }); last = performance.now(); wake();
  }
  addEventListener('scroll', () => { if (!running) last = performance.now() - 16; wake(); }, {passive: true});
  addEventListener('resize', refresh, {passive: true});
  addEventListener('load', refresh);
  document.addEventListener('visibilitychange', wake);
  reduce.addEventListener('change', refresh);
  new ResizeObserver(refresh).observe(portal);
  new ResizeObserver(refresh).observe(home);
  new MutationObserver(records => { if (records.some(r => (r.oldValue || '').includes('is-chat') !== home.classList.contains('is-chat'))) refresh(); }).observe(home, {attributes: true, attributeFilter: ['class'], attributeOldValue: true});
  refresh();
})();
