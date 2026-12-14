// AntonIA · input compacto, solo en el home. En el chat el campo siempre tiene el mismo tamaño.
// Mientras el usuario recorre la página fuera de la vista inicial, el campo se recoge hasta el botón
// principal y desde ahí se abre como una píldora de una línea. Al tocarlo, escribir, dictar,
// adjuntar o volver al punto de partida recupera su tamaño completo.
(() => {
  'use strict';
  const home = document.querySelector('#home'), field = document.querySelector('#message-field'), input = document.querySelector('#message');
  const attachments = document.querySelector('#attachments');
  if (!home || !field || !input || !attachments) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const label = field.querySelector('label');
  const PILL = 300, HEIGHT = 56, TRAVEL = 40; // Recorrido mínimo para no reaccionar a un roce.
  let compact = false, opened = false, origin = null, landing = null, gesture = -Infinity, travel = 0, motion = [];

  const isDocked = () => !home.classList.contains('is-chat') && home.classList.contains('is-floating-composer');
  const isBusy = () => ['filled', 'invalid', 'is-dictating'].some(name => field.classList.contains(name)) || input.disabled || !attachments.hidden;

  function play(from, entering) {
    motion.forEach(animation => animation.cancel()); motion = [];
    if (reduce.matches || !field.animate) return;
    // offset* ignora las transformaciones del contenedor: si se midiera en pantalla, el final no encajaría.
    const to = {width: field.offsetWidth, height: field.offsetHeight}, px = value => `${value}px`, circle = {width: px(HEIGHT), height: px(HEIGHT)};
    const end = {width: px(to.width), height: px(to.height)};
    if (!compact) {
      motion.push(field.animate([{width: px(from.width), height: px(from.height)}, end], {duration: 460, easing: 'cubic-bezier(.22, .8, .24, 1)'}));
      return;
    }
    const open = {easing: 'cubic-bezier(.22, .8, .24, 1)'}; // Llega frenando, sin rebote.
    if (entering) {
      // Al quedar fuera de la vista inicial primero llega el botón y luego se abre.
      motion.push(field.animate([{...circle, ...open}, end], {duration: 620, delay: 240, fill: 'backwards'}));
      motion.push(label.animate([{opacity: 0}, {opacity: 0, offset: .4}, {opacity: 1}], {duration: 620, delay: 240, fill: 'backwards'}));
      return;
    }
    motion.push(field.animate([
      {width: px(from.width), height: px(from.height), easing: 'cubic-bezier(.5, 0, .3, 1)'}, {...circle, offset: .5, ...open}, end
    ], {duration: 920}));
    motion.push(label.animate([{opacity: 1}, {opacity: 0, offset: .2}, {opacity: 0, offset: .66}, {opacity: 1}], {duration: 920}));
  }
  // Vuelta a la vista inicial: el campo viaja desde donde estaba flotando hasta su lugar, sin cortes.
  function land(from) {
    landing?.cancel(); landing = null;
    if (!from || reduce.matches || !field.animate) return;
    const row = field.closest('.interaction'), to = field.getBoundingClientRect(), px = value => `${value}px`;
    home.classList.add('is-landing');
    row.style.height = px(row.offsetHeight); // El hueco conserva su alto: la página no se mueve.
    const spring = {duration: 640, easing: 'cubic-bezier(.32, .9, .28, 1)'};
    landing = field.animate([
      {transform: `translateY(${px(from.top - to.top)})`, width: px(from.width), height: px(from.height)},
      {transform: 'none', width: px(to.width), height: px(to.height)}
    ], spring);
    const own = landing, finish = () => { if (landing !== own && landing) return; landing = null; home.classList.remove('is-landing'); row.style.height = ''; };
    landing.onfinish = finish; landing.oncancel = finish;
  }
  home.addEventListener('antonia:undock', () => { origin = field.getBoundingClientRect(); });

  function update(entering = false) {
    const next = isDocked() && !opened && !isBusy();
    if (next === compact) return;
    const from = {width: field.offsetWidth, height: field.offsetHeight}, docked = isDocked();
    compact = next;
    // Al aparecer como círculo el botón ya está centrado: solo se desliza si el campo venía abierto.
    field.classList.toggle('is-settled', entering);
    field.classList.toggle('is-compact', compact);
    if (docked) play(from, entering); else { motion.forEach(animation => animation.cancel()); motion = []; }
  }
  const open = () => { opened = true; travel = 0; update(); };

  // Solo cuenta el scroll que hace la persona; el ajuste del navegador al enfocar no compacta el campo.
  const touch = () => { gesture = performance.now(); };
  for (const type of ['wheel', 'touchmove']) window.addEventListener(type, touch, {passive: true, capture: true});
  window.addEventListener('pointerdown', event => { if (event.target === document.documentElement) touch(); }, {passive: true, capture: true});
  window.addEventListener('keydown', event => { if (event.target !== input && ['PageUp', 'PageDown', 'ArrowUp', 'ArrowDown', 'Home', 'End', ' '].includes(event.key)) touch(); }, true);
  let previous = window.scrollY;
  window.addEventListener('scroll', () => {
    const step = Math.abs(window.scrollY - previous); previous = window.scrollY;
    if (performance.now() - gesture > 1200) return;
    gesture = performance.now(); // La inercia del gesto sigue contando.
    travel += step;
    if (travel < TRAVEL) return;
    opened = false; update();
  }, {passive: true});

  input.addEventListener('focus', open);
  input.addEventListener('input', open);
  input.addEventListener('blur', () => { opened = false; travel = 0; update(); });
  for (const target of [input, label]) target.addEventListener('pointerdown', open);

  let floating = isDocked();
  new MutationObserver(() => {
    const nowFloating = isDocked(), entering = nowFloating && !floating;
    if (entering) { opened = false; travel = 0; }
    const leaving = floating && !nowFloating;
    floating = nowFloating;
    if (entering) landing?.cancel();
    update(entering);
    if (leaving) { if (!home.classList.contains('is-chat')) land(origin); origin = null; }
  }).observe(home, {attributes: true, attributeFilter: ['class']});
  new MutationObserver(() => update()).observe(field, {attributes: true, attributeFilter: ['class']});
  new MutationObserver(() => update()).observe(attachments, {attributes: true, attributeFilter: ['hidden']});
  update();
})();
