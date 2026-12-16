// AntonIA · entrada de las respuestas y organismos del chat.
// Solo mueve translate, scale, opacidad y un brillo: no cambia el diseño ni pisa los transform de hover y press.
(() => {
  'use strict';
  const conversation = document.querySelector('#conversation');
  if (!conversation || !conversation.animate) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  // Tiempos y curva salen de los tokens --arrive-* de antonia-flujos.css.
  const token = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const ENTER = token('--ease-arrive') || 'ease-out';
  const ms = (name, fallback) => parseFloat(token(name)) || fallback;
  const ARRIVE = ms('--arrive-card', 900), PIECE = ms('--arrive-piece', 700), STEP = ms('--arrive-stagger', 100), TURN = ms('--arrive-turn', 180);
  const RISE = ms('--arrive-rise', 20), MAX_STEPS = 7;
  // Contenedores que no se animan como bloque: entran sus hijos, uno tras otro.
  const GROUPS = '.af-qcard-body, .af-changes-list, .af-chips, .af-trk-panel, .af-trk-stops, .af-rp-body, .af-rp-form, .af-result-stack, ol, ul';
  const RESULTS = '.af-result-stack, .af-quote-result, .af-rcp, .af-trk, .af-rp';

  const from = (node, keyframe, options) => node.animate([{...keyframe, offset: 0}], {easing: ENTER, fill: 'backwards', ...options});
  function pieces(node) {
    let root = node;
    while (root.children.length === 1 && root.firstElementChild.children.length) root = root.firstElementChild;
    return [...root.children].flatMap(child => child.matches(GROUPS) && child.children.length ? pieces(child) : [child])
      .filter(child => !child.matches('.af-map-wrap, [hidden]') && child.offsetHeight);
  }
  // La línea de tiempo se dibuja de arriba hacia abajo.
  function draw(list, delay) {
    [...list.children].forEach((item, i) => {
      from(item, {opacity: 0, translate: `0 ${RISE / 2}px`}, {duration: PIECE, delay: delay + i * STEP * 1.8});
      if (item.nextElementSibling) item.animate([{scale: '1 0', offset: 0}], {duration: PIECE, delay: delay + i * STEP * 1.8 + STEP, easing: ENTER, fill: 'backwards', pseudoElement: '::after'});
    });
  }
  function organism(card, delay) {
    from(card, {opacity: 0, translate: `0 ${RISE}px`, scale: '.975'}, {duration: ARRIVE, delay});
    pieces(card).forEach((piece, i) => from(piece, {opacity: 0, translate: `0 ${RISE * .6}px`}, {duration: PIECE, delay: delay + TURN + Math.min(i, MAX_STEPS) * STEP}));
    card.querySelectorAll('.af-trk-stops').forEach(list => draw(list, delay + TURN * 2));
    if (card.matches(RESULTS)) card.animate(
      [{boxShadow: '0 0 0 1px rgb(126 79 255 / .5), 0 0 32px rgb(126 79 255 / .24)', offset: .35}],
      {duration: ARRIVE * 2.2, delay: delay + TURN * 2, easing: 'ease-in-out'});
  }
  function arrive(node) {
    if (node.matches('.af-spin')) { from(node, {opacity: 0, translate: `0 ${RISE / 2}px`}, {duration: PIECE}); return; }
    if (!node.matches('.af-turn')) return;
    let delay = 0;
    [...node.children].forEach(child => {
      if (child.matches('.af-agent')) from(child, {opacity: 0, translate: `0 ${RISE * .6}px`}, {duration: PIECE, delay});
      else organism(child, delay);
      delay += TURN;
    });
  }
  conversation.classList.add('has-motion');
  new MutationObserver(records => {
    if (reduce.matches) return;
    records.forEach(record => record.addedNodes.forEach(node => {
      if (node.nodeType !== 1) return;
      if (record.target === conversation) arrive(node);
      else if (node.matches('.af-trk-stops')) draw(node, 0); // Al abrir o cerrar el historial.
    }));
  }).observe(conversation, {childList: true, subtree: true});
})();
