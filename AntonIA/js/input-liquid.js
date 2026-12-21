// AntonIA · resplandor líquido del input.
// Dibuja detrás del campo un contorno que ondula como un fluido: varias ondas recorren el
// perímetro en sentidos opuestos y resortes suavizan cada cambio de estado (reposo, focus, voz).
// La voz llega en window.GenuiVoiceSignal {level, low, mid, high}; la escribe el modo de voz.
(() => {
  'use strict';
  const field = document.querySelector('#message-field'), input = document.querySelector('#message');
  if (!field || !input) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const signal = window.GenuiVoiceSignal = window.GenuiVoiceSignal || {level: 0, low: 0, mid: 0, high: 0};
  const TAU = Math.PI * 2, PAD = 72, SCALE = .5; // El desenfoque CSS permite dibujar a media resolución.

  const makeCanvas = (className, parent) => {
    const canvas = document.createElement('canvas');
    canvas.className = className; canvas.setAttribute('aria-hidden', 'true');
    parent.prepend(canvas);
    return {canvas, ctx: canvas.getContext('2d'), points: [], width: 0, height: 0};
  };
  const halo = makeCanvas('input-liquid', field);
  // Brillo nítido sobre el trazo; va encima del campo y avanza con la misma luz.
  const sheen = makeCanvas('input-sheen', field); field.append(sheen.canvas);
  if (!halo.ctx) { halo.canvas.remove(); return; }

  // Perímetro redondeado con posición, normal y avance (0–1) de cada punto.
  function outline(width, height, radius, count) {
    const r = Math.min(radius, width / 2, height / 2), w = width - 2 * r, h = height - 2 * r, arc = Math.PI / 2 * r;
    const total = 2 * (w + h) + 4 * arc, points = [];
    const parts = [
      [w, d => [r + d, 0, 0, -1]], [arc, d => corner(width - r, r, -Math.PI / 2 + d / r)],
      [h, d => [width, r + d, 1, 0]], [arc, d => corner(width - r, height - r, d / r)],
      [w, d => [width - r - d, height, 0, 1]], [arc, d => corner(r, height - r, Math.PI / 2 + d / r)],
      [h, d => [0, height - r - d, -1, 0]], [arc, d => corner(r, r, Math.PI + d / r)]
    ];
    function corner(cx, cy, angle) { const x = Math.cos(angle), y = Math.sin(angle); return [cx + x * r, cy + y * r, x, y]; }
    for (let i = 0; i < count; i++) {
      let distance = i / count * total, k = 0;
      while (k < 7 && distance > parts[k][0]) distance -= parts[k++][0];
      const [x, y, nx, ny] = parts[k][1](distance);
      points.push({x, y, nx, ny, s: i / count});
    }
    return points;
  }
  function measure(surface, width, height, radius, pad) {
    surface.width = width; surface.height = height; surface.pad = pad;
    surface.canvas.width = Math.ceil((width + pad * 2) * SCALE); surface.canvas.height = Math.ceil((height + pad * 2) * SCALE);
    surface.points = outline(width, height, radius, Math.round(Math.min(200, Math.max(96, (width + height) / 7))));
  }

  // Resorte con una ligera inercia: el líquido se pasa un poco y vuelve, en lugar de frenar en seco.
  const spring = (value, stiffness, damping) => ({value, speed: 0, stiffness, damping});
  function step(s, target, dt) {
    s.speed += ((target - s.value) * s.stiffness - s.speed * s.damping) * dt;
    s.value += s.speed * dt;
    return s.value;
  }
  const body = {
    base: spring(0, 42, 9), wave: spring(0, 42, 8), glow: spring(0, 30, 11), pace: spring(.5, 16, 8), trail: spring(0, 24, 10),
    level: spring(0, 120, 15), low: spring(0, 90, 11), mid: spring(0, 130, 13), high: spring(0, 180, 16)
  };
  const phase = [0, 1.7, 4.1, 2.6];
  const color = [126, 79, 255];
  let goalColor = color.slice(), last = 0, raf = 0, visible = true, clock = 0, tour = .1;

  // Conserva los colores de estado existentes: morado, blanco (IA), alerta y error.
  const probe = document.createElement('canvas').getContext('2d');
  function readColor() {
    probe.fillStyle = '#7e4fff'; probe.fillStyle = getComputedStyle(field).getPropertyValue('--aurora-tone').trim();
    const hex = probe.fillStyle;
    if (/^#[0-9a-f]{6}$/i.test(hex)) goalColor = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  }
  const tone = (mix, to, alpha) => `rgba(${color.map(c => Math.round(c + (to - c) * mix)).join(',')},${alpha.toFixed(3)})`;

  function goals() {
    const list = field.classList;
    if (input.disabled || list.contains('invalid')) return {base: 0, wave: 0, glow: 0, pace: .4, trail: 0, level: 0};
    // Voz: el mismo borde sutil del reposo, sin resplandor alrededor. Con la voz el borde sube apenas de intensidad,
    // y cuando habla AntonIA late con otro tono y ritmo.
    if (list.contains('is-dictating')) {
      const light = Math.max(0, body.level.value);
      const voice = {base: -3 + light * 2.5, wave: 1.5 + light * 1, glow: .42 + light * .12, pace: .6 + light * .4, trail: 14};
      if (list.contains('is-ai-speaking')) return {...voice, level: .5 + .34 * Math.sin(clock * 2.9)};
      // La voz normal ocupa la parte baja del medidor: la curva la sube para que se note sin tener que gritar.
      if (list.contains('is-listening')) return {...voice, level: .06 + .94 * Math.pow(Math.min(1, Math.max(0, signal.level)), .55)};
      return {...voice, level: 0};
    }
    if (field.contains(document.activeElement)) return {base: -6, wave: 2.5, glow: .4, pace: .6, trail: 13, level: 0};
    // En reposo y focus solo se ve una luz tenue que recorre el contorno, sin halo alrededor.
    return {base: -7, wave: 2.5, glow: .28, pace: .45, trail: 12, level: 0};
  }

  // Altura del líquido en un punto. Los ciclos enteros cierran el contorno sin costura.
  function swell(point, shift) {
    const s = point.s * TAU, {low, mid, high} = body;
    const slow = Math.sin(s * 2 + phase[0] + shift) * (.52 + low.value * .5);
    const main = Math.sin(s * 5 - phase[1] + shift * 1.6 + .8 * Math.sin(s + phase[3] * .5)) * (.34 + mid.value * .55);
    const fine = Math.sin(s * 9 + phase[2] - shift) * (.12 + high.value * .6);
    let height = body.base.value + body.wave.value * (slow + main + fine);
    // Luz que recorre el perímetro: frente suave y estela más larga detrás.
    const gap = ((point.s - tour + 1.5) % 1) - .5, spread = gap > 0 ? .07 : .16;
    height += body.trail.value * Math.exp(-(gap * gap) / (2 * spread * spread));
    height *= point.ny > 0 ? .85 : 1; // Algo más de presencia arriba.
    return height;
  }
  function trace(ctx, surface, shift, grow) {
    const {points} = surface, limit = surface.pad ? surface.pad - 26 : 90, coords = [];
    for (const point of points) {
      const height = Math.max(-24, Math.min(limit, swell(point, shift) * grow));
      coords.push(point.x + point.nx * height, point.y + point.ny * height);
    }
    const n = coords.length;
    ctx.moveTo((coords[n - 2] + coords[0]) / 2, (coords[n - 1] + coords[1]) / 2);
    for (let i = 0; i < n; i += 2) {
      const j = (i + 2) % n;
      ctx.quadraticCurveTo(coords[i], coords[i + 1], (coords[i] + coords[j]) / 2, (coords[i + 1] + coords[j + 1]) / 2);
    }
    ctx.closePath();
  }
  function paint(surface) {
    const {ctx, canvas, width, height, pad} = surface;
    if (!ctx || !width) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(SCALE, 0, 0, SCALE, pad * SCALE, pad * SCALE);
    const glow = Math.max(0, Math.min(1, body.glow.value));
    // Tres capas desfasadas dan volumen: fondo oscuro, cuerpo y brillo.
    for (const [shift, size, fill] of [
      [1.9, 1.35, tone(.35, 0, glow * .55)], [0, 1, tone(0, 0, glow * .8)], [-1.1, .62, tone(.45, 255, glow * .6)]
    ]) {
      ctx.beginPath();
      trace(ctx, surface, shift, size);
      ctx.fillStyle = fill; ctx.fill();
    }
    // Luces que derivan dentro del líquido, sin salirse de él.
    ctx.globalCompositeOperation = 'source-atop';
    const reach = Math.max(120, width * .3);
    for (let i = 0; i < 3; i++) {
      const x = width * (.5 + .5 * Math.sin(phase[3] * (.34 + i * .13) + i * 2.1));
      const y = height * (.5 + .55 * Math.sin(phase[3] * (.27 + i * .09) + i * 1.3));
      const light = ctx.createRadialGradient(x, y, 0, x, y, reach);
      light.addColorStop(0, tone(.45, 255, glow * (.24 + body.level.value * .3))); light.addColorStop(1, tone(.45, 255, 0));
      ctx.fillStyle = light; ctx.fillRect(-pad - 40, -pad - 40, width + pad * 2 + 80, height + pad * 2 + 80);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // Enciende solo el tramo del trazo por donde va pasando la luz.
  function paintSheen() {
    const {ctx, canvas, width, height, points} = sheen, dpr = canvas.width / (width || 1), n = points.length;
    if (!ctx || !width) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const voice = field.classList.contains('is-dictating'), light = document.documentElement.dataset.theme === 'light';
    ctx.lineWidth = voice ? 1.5 : 1; const strength = Math.min(voice ? .55 : .75, body.glow.value * (voice ? 1.6 : 1.7)) * Math.max(0, Math.min(1, body.trail.value / 9));
    // Todo el borde gana intensidad con la voz.
    const lift = voice ? Math.max(0, Math.min(1, body.level.value)) : 0;
    if (voice) {
      // Voz: contorno completo en el tono de acento, más nítido con la voz, y dos reflejos blancos que lo recorren en lados opuestos.
      const open = Math.min(1, body.glow.value / .6);
      ctx.beginPath(); points.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p.x - p.nx * .5, p.y - p.ny * .5)); ctx.closePath();
      ctx.lineWidth = 1.25 + lift * .35; ctx.strokeStyle = tone(0, 255, open * (.72 + lift * .1)); ctx.stroke();
      ctx.lineWidth = 1.6;
      for (let i = 0; i < n; i++) {
        const a = points[i], b = points[(i + 1) % n];
        const g1 = ((a.s - tour + 1.5) % 1) - .5, g2 = ((a.s - tour + 1) % 1) - .5, s1 = g1 > 0 ? .03 : .08, s2 = g2 > 0 ? .03 : .08;
        const alpha = open * .7 * Math.min(1, Math.exp(-(g1 * g1) / (2 * s1 * s1)) + Math.exp(-(g2 * g2) / (2 * s2 * s2)));
        if (alpha < .02) continue;
        ctx.beginPath(); ctx.moveTo(a.x - a.nx * .5, a.y - a.ny * .5); ctx.lineTo(b.x - b.nx * .5, b.y - b.ny * .5);
        ctx.strokeStyle = light ? tone(0, 0, alpha) : tone(.92, 255, alpha); ctx.stroke();
      }
      return;
    }
    if (strength <= .01) return;
    for (let i = 0; i < n; i++) {
      const a = points[i], b = points[(i + 1) % n], gap = ((a.s - tour + 1.5) % 1) - .5, spread = gap > 0 ? .035 : .09;
      const alpha = strength * Math.exp(-(gap * gap) / (2 * spread * spread));
      if (alpha < .01) continue;
      ctx.beginPath(); ctx.moveTo(a.x - a.nx * .5, a.y - a.ny * .5); ctx.lineTo(b.x - b.nx * .5, b.y - b.ny * .5);
      ctx.strokeStyle = !voice ? tone(.62, 255, alpha) : light ? tone(.3, 0, alpha) : tone(.85, 255, alpha); ctx.stroke();
    }
  }

  function tick(now) {
    raf = 0;
    if (reduce.matches || document.hidden || !visible) { last = 0; return; }
    const dt = last ? Math.min(.033, (now - last) / 1000) : 1 / 60; last = now; clock += dt;
    const goal = goals();
    for (const key of ['base', 'wave', 'glow', 'pace', 'trail', 'level']) step(body[key], goal[key], dt);
    for (const key of ['low', 'mid', 'high']) step(body[key], 0, dt);
    // La fase se acumula: cambiar de velocidad nunca provoca saltos.
    const pace = Math.max(.2, body.pace.value);
    phase[0] += dt * .75 * pace; phase[1] += dt * 1.15 * pace; phase[2] += dt * 1.7 * pace; phase[3] += dt * .9 * pace;
    tour = (tour + dt * .13 * pace) % 1; // Una vuelta completa tarda unos 13 s en focus y 17 s en reposo.
    for (let i = 0; i < 3; i++) color[i] += (goalColor[i] - color[i]) * (1 - Math.exp(-dt * 5));
    paint(halo);
    paintSheen();
    raf = requestAnimationFrame(tick);
  }
  function wake() {
    field.classList.toggle('has-liquid', !reduce.matches);
    if (!raf && !reduce.matches && !document.hidden && visible) raf = requestAnimationFrame(tick);
  }

  function layout() {
    if (!field.offsetWidth) return;
    const radius = parseFloat(getComputedStyle(field).borderRadius) || 16, width = field.offsetWidth, height = field.offsetHeight, dpr = Math.min(3, devicePixelRatio || 1);
    measure(halo, field.clientWidth, field.clientHeight, radius, PAD);
    // Con la muesca de esquina, el resplandor sigue el mismo contorno (el lienzo del halo parte 1px dentro por el borde).
    const haloCount = Math.round(Math.min(200, Math.max(96, (field.clientWidth + field.clientHeight) / 7)));
    const notchHalo = window.AntoniaNotch?.points(field, haloCount, 1, 1);
    if (notchHalo) halo.points = notchHalo;
    Object.assign(sheen, {width, height, points: window.AntoniaNotch?.points(field, 480) || outline(width, height, radius, 480)});
    sheen.canvas.width = Math.round(width * dpr); sheen.canvas.height = Math.round(height * dpr);
    if (raf) { paint(halo); paintSheen(); } // Cambiar el tamaño borra el lienzo: se repinta en el mismo cuadro.
  }
  new ResizeObserver(layout).observe(field);
  field.addEventListener('antonia:notch', layout);
  new MutationObserver(readColor).observe(field, {attributes: true, attributeFilter: ['class']});
  new IntersectionObserver(entries => { visible = entries.at(-1).isIntersecting; wake(); }, {rootMargin: '80px'}).observe(field);
  document.addEventListener('visibilitychange', wake);
  reduce.addEventListener('change', wake);
  readColor(); wake();
})();
