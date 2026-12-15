// AntonIA · resumen del flujo dentro del input.
// Cuando un flujo termina, aparece un botón junto al principal. Al tocarlo, el campo crece hasta
// convertirse en un panel glass con el resumen; al cerrarlo vuelve a ser el input de siempre.
// Los flujos publican su resumen con AntoniaSummary.set(tipo, html).
(() => {
  'use strict';
  const home = document.querySelector('#home'), field = document.querySelector('#message-field'), input = document.querySelector('#message');
  const conversation = document.querySelector('#conversation'), main = field?.querySelector('.send');
  if (!home || !main || !conversation) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const KINDS = {quote: 'Cotización', track: 'Seguimiento', change: 'Cambios'}, TAB_ICONS = {quote: 'quote', track: 'chip-box', change: 'summary-edit'};
  const bar = () => items.size > 1 ? tabs.offsetTop + tabs.offsetHeight : 0; // Alto que ocupan las pestañas arriba.
  const items = new Map();
  let current = null, opened = false, motion = null, fresh = false; // fresh: hay un resumen sin abrir.

  const toggle = document.createElement('button');
  toggle.type = 'button'; toggle.className = 'summary-toggle'; toggle.hidden = true;
  toggle.setAttribute('aria-controls', 'field-summary'); toggle.setAttribute('aria-expanded', 'false');
  toggle.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g class="summary-list" fill="currentColor" stroke="none"><circle cx="5.500" cy="12" r="1.900"/><circle cx="12" cy="12" r="1.900"/><circle cx="18.500" cy="12" r="1.900"/></g><path class="summary-close" d="m6.5 6.5 11 11m0-11-11 11"/></svg><span class="summary-new" aria-hidden="true"></span>';
  const panel = document.createElement('section');
  panel.className = 'field-summary'; panel.id = 'field-summary'; panel.hidden = true; panel.setAttribute('aria-label', 'Resumen de tu flujo');
  panel.innerHTML = '<div class="summary-tabs" role="tablist" aria-label="Resúmenes"></div><div class="summary-scroll" tabindex="-1"></div><footer class="summary-actions" hidden><button class="summary-open-chat" type="button">Ver en el chat</button></footer><svg class="summary-notch" viewBox="0 0 72 72" fill="none" aria-hidden="true"><path d="M0 0a24 24 0 0 1 24 24a24 24 0 0 0 24 24a24 24 0 0 1 24 24"/></svg>';
  main.before(toggle); field.append(panel);
  const scroll = panel.querySelector('.summary-scroll'), tabs = panel.querySelector('.summary-tabs');
  const actions = panel.querySelector('.summary-actions'), openChat = actions.querySelector('button');

  function label() {
    const text = opened ? 'Cerrar resumen' : fresh ? 'Ver resumen nuevo' : 'Ver resumen';
    toggle.setAttribute('aria-label', text); toggle.title = text; toggle.setAttribute('aria-expanded', String(opened));
  }
  // Novedad: se quita y se vuelve a poner la clase para que el pulso se repita con cada resumen nuevo.
  function notify(on) {
    fresh = on; toggle.classList.remove('is-new');
    if (on) { void toggle.offsetWidth; toggle.classList.add('is-new'); }
    label();
  }
  function render() {
    const item = items.get(current);
    scroll.innerHTML = item?.html || '';
    actions.hidden = !item?.openChat;
    tabs.classList.toggle('is-single', items.size < 2);
    tabs.innerHTML = Object.keys(KINDS).filter(kind => items.has(kind)).map(kind => `<button type="button" role="tab" data-summary="${kind}" aria-selected="${kind === current}"><i class="sum-icon" style="--icon:url('assets/${TAB_ICONS[kind]}.svg')" aria-hidden="true"></i>${KINDS[kind]}</button>`).join('');
  }
  const limit = () => Math.round(Math.min(440, (window.visualViewport?.height || innerHeight) * .54));
  // Alto del resumen más largo, sin pasar del límite de pantalla: así cambiar de pestaña no mueve el panel.
  function natural() {
    const probe = document.createElement('div');
    probe.style.cssText = 'position:absolute;visibility:hidden;left:0;right:0'; probe.className = 'summary-scroll'; probe.inert = true;
    panel.append(probe);
    const tallest = Math.max(0, ...[...items.values()].map(({html}) => { probe.innerHTML = html; return Math.ceil(probe.firstElementChild?.getBoundingClientRect().height || 0); }));
    probe.remove();
    return Math.max(160, Math.min(limit(), tallest + parseFloat(getComputedStyle(scroll).paddingTop) + bar() + actions.offsetHeight + 2));
  }
  function grow(to, done) {
    const from = field.getBoundingClientRect().height;
    motion?.cancel(); motion = null;
    field.style.height = to ? `${to}px` : '';
    const end = field.getBoundingClientRect().height;
    if (reduce.matches || !field.animate || Math.abs(end - from) < 1) { done?.(); return; }
    motion = field.animate([{height: `${from}px`}, {height: `${end}px`}], {duration: to ? 560 : 440, easing: to ? 'cubic-bezier(.25, 1.1, .35, 1)' : 'cubic-bezier(.4, 0, .15, 1)'});
    motion.onfinish = () => { motion = null; done?.(); };
  }
  function open() {
    if (opened || !items.size || input.disabled) return;
    if (!items.has(current)) current = [...items.keys()].at(-1);
    opened = true; notify(false); panel.hidden = false; input.blur(); input.inert = true;
    render(); label();
    field.classList.add('is-summary'); void field.offsetWidth; field.classList.add('is-summary-open');
    scroll.scrollTop = 0;
    grow(natural());
  }
  function close(focus = false, done) {
    if (!opened) return;
    opened = false; input.inert = false; label();
    field.classList.remove('is-summary-open');
    grow(0, () => {
      if (opened) return;
      field.classList.remove('is-summary');
      panel.hidden = true;
      done?.();
    });
    if (focus) toggle.focus({preventScroll: true});
  }
  toggle.addEventListener('click', () => opened ? close() : open());
  openChat.addEventListener('click', () => close(false, items.get(current)?.openChat));
  tabs.addEventListener('click', event => {
    const tab = event.target.closest('[data-summary]');
    if (!tab || tab.dataset.summary === current) return;
    const play = window.AntoniaTabs?.capture(tabs, scroll);
    current = tab.dataset.summary; render(); scroll.scrollTop = 0;
    tabs.querySelector(`[data-summary="${current}"]`)?.focus({preventScroll: true});
    grow(natural()); play?.(tabs, scroll);
  });
  document.addEventListener('pointerdown', event => { if (opened && !field.contains(event.target)) close(); }, true);
  document.addEventListener('keydown', event => { if (opened && event.key === 'Escape') { event.preventDefault(); close(true); } });
  window.addEventListener('resize', () => { if (opened) { motion?.cancel(); field.style.height = `${natural()}px`; } });
  new MutationObserver(() => { if (!home.classList.contains('is-chat')) close(); }).observe(home, {attributes: true, attributeFilter: ['class']});
  new MutationObserver(() => { if (!conversation.children.length) { items.clear(); current = null; notify(false); close(); sync(); } }).observe(conversation, {childList: true});

  function sync() {
    toggle.hidden = !items.size; field.classList.toggle('has-summary', items.size > 0);
  }
  label();
  window.AntoniaSummary = Object.freeze({
    // show: false actualiza el contenido sin cambiar la pestaña que se abrirá.
    set(kind, html, {show = true, openChat} = {}) {
      if (!KINDS[kind] || !html) return;
      items.set(kind, {html, openChat});
      if (show || !current) current = kind;
      sync();
      if (show && !opened) notify(true);
      if (opened) { render(); grow(natural()); }
    }
  });
})();
