// AntonIA · resumen del flujo dentro del input.
// Cuando un flujo termina, aparece un botón junto al principal. Al tocarlo, el campo crece hasta
// convertirse en un panel glass con el resumen; al cerrarlo vuelve a ser el input de siempre.
// Los flujos publican una referencia a las tarjetas originales del chat.
(() => {
  'use strict';
  const home = document.querySelector('#home'), field = document.querySelector('#message-field'), input = document.querySelector('#message');
  const conversation = document.querySelector('#conversation'), main = field?.querySelector('.send');
  if (!home || !main || !conversation) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const KINDS = {quote: 'Cotización', track: 'Seguimiento', change: 'Cambios'}, TAB_ICONS = {quote: 'quote', track: 'chip-box', change: 'summary-edit'};
  const items = new Map();
  let current = null, opened = false, motion = null, fresh = false; // fresh: hay un resumen sin abrir.

  const toggle = document.createElement('button');
  toggle.type = 'button'; toggle.className = 'summary-toggle'; toggle.hidden = true;
  toggle.setAttribute('aria-controls', 'field-summary'); toggle.setAttribute('aria-expanded', 'false');
  toggle.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g class="summary-list" fill="currentColor" stroke="none"><circle cx="5.500" cy="12" r="1.900"/><circle cx="12" cy="12" r="1.900"/><circle cx="18.500" cy="12" r="1.900"/></g><path class="summary-close" d="m6.5 6.5 11 11m0-11-11 11"/></svg><span class="summary-new" aria-hidden="true"></span>';
  const panel = document.createElement('section');
  panel.className = 'field-summary'; panel.id = 'field-summary'; panel.hidden = true; panel.setAttribute('aria-label', 'Resumen de tu flujo');
  panel.innerHTML = '<div class="summary-tabs" role="tablist" aria-label="Resúmenes" hidden></div><div class="summary-organism"><div class="summary-scroll" tabindex="-1"></div></div><footer class="summary-actions" hidden><button class="summary-open-chat" type="button">Ver en el chat</button></footer><svg class="summary-notch" viewBox="0 0 72 72" fill="none" aria-hidden="true"><path d="M0 0a24 24 0 0 1 24 24a24 24 0 0 0 24 24a24 24 0 0 1 24 24"/></svg>';
  main.before(toggle); field.append(panel);
  const scroll = panel.querySelector('.summary-scroll'), tabs = panel.querySelector('.summary-tabs');
  const organism = panel.querySelector('.summary-organism');
  scroll.classList.add('conversation');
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
  function renderCards() {
    const item = items.get(current);
    const previousAmount = scroll.querySelector('[data-amount]')?.dataset.amount;
    const previousNumber = scroll.querySelector('.af-amount-number')?.textContent;
    panel.dataset.summaryKind = current;
    const previousMap = scroll.querySelector('.af-trk[data-tracking-guide] .af-map');
    const previousGuide = previousMap?.closest('.af-trk').dataset.trackingGuide;
    let reusedMap;
    const keptTop = scroll.scrollTop;
    const keptGuideScroll = scroll.querySelector('.af-guide-bar')?.scrollLeft || 0;
    const turn = document.createElement('div');
    turn.className = 'af-turn summary-card-turn';
    item?.getCards().forEach((source, index) => {
      if (!source) return;
      const card = source.cloneNode(true);
      card.querySelectorAll('.af-total-value').forEach(value => {
        const number = value.querySelector('.af-amount-number');
        const accessible = value.querySelector('.af-amount-sr');
        if (number && accessible) number.textContent = accessible.textContent;
      });
      card.dataset.summaryCardIndex = index;
      card.removeAttribute('tabindex');
      card.querySelectorAll('.tab-ghost, .tab-mark, .guide-selection-mark').forEach(node => node.remove());
      card.querySelector('.is-sliding')?.classList.remove('is-sliding');
      card.querySelector('.is-gliding')?.classList.remove('is-gliding');
      item.prepareCard?.(card);
      const map = card.querySelector('.af-map');
      if (map && previousMap && !reusedMap && card.dataset.trackingGuide) {
        map.replaceWith(previousMap);
        reusedMap = previousMap;
      }
      else if (map) {
        const surface = document.createElement('div');
        surface.className = 'af-map';
        surface.setAttribute('data-map', '');
        surface.setAttribute('role', 'region');
        surface.setAttribute('aria-label', map.getAttribute('aria-label') || 'Mapa del envío');
        map.replaceWith(surface);
      }
      turn.append(card);
    });
    const trackingPanel = current === 'track' && turn.querySelector('.af-trk-panel');
    (trackingPanel || actions).append(openChat);
    openChat.hidden = !item?.openChat;
    scroll.replaceChildren(turn);
    const nextAmount = scroll.querySelector('[data-amount]')?.dataset.amount;
    if (opened && previousAmount != null && nextAmount != null && previousAmount !== nextAmount) {
      window.AntoniaAmountMotion?.animate(turn, Number(previousAmount));
    } else if (opened && previousAmount === nextAmount && previousNumber && previousNumber !== scroll.querySelector('.af-amount-number')?.textContent) {
      window.AntoniaAmountMotion?.animate(turn, Number(previousNumber.replace(/\D/g, '')));
    }
    if (reusedMap && previousGuide !== reusedMap.closest('.af-trk').dataset.trackingGuide) {
      reusedMap.dispatchEvent(new Event('antonia:guide'));
    }
    scroll.scrollTop = keptTop;
    const guideBar = turn.querySelector('.af-guide-bar');
    if (guideBar) guideBar.scrollLeft = keptGuideScroll;
    window.AntoniaTabs?.reveal(guideBar);
    actions.hidden = Boolean(trackingPanel) || !item?.openChat;
  }
  function render() {
    renderCards();
    tabs.hidden = items.size < 2;
    if (tabs.hidden) { tabs.replaceChildren(); return; }
    tabs.innerHTML = [...items.keys()].map(kind => `<button type="button" role="tab" data-summary="${kind}" tabindex="${kind === current ? 0 : -1}" aria-selected="${kind === current}"><i class="sum-icon" style="--icon:url('assets/${TAB_ICONS[kind]}.svg')" aria-hidden="true"></i>${KINDS[kind]}</button>`).join('');
    window.AntoniaTabs?.reveal(tabs);
  }
  const limit = () => {
    const viewport = (window.visualViewport?.height || innerHeight) - (window.AntoniaFakeKeyboard?.inset || 0) - base;
    return Math.round(current === 'track' ? Math.min(650, viewport * .72) : Math.min(900, viewport * .86));
  };
  function natural() {
    if (current === 'track') return limit();
    const content = scroll.firstElementChild?.offsetHeight || 0;
    const style = getComputedStyle(scroll);
    const header = tabs.hidden ? 0 : tabs.offsetTop + tabs.offsetHeight;
    const gap = parseFloat(getComputedStyle(organism).marginTop);
    return Math.max(160, Math.min(limit(), content + parseFloat(style.paddingTop) + parseFloat(style.paddingBottom) + header + gap + actions.offsetHeight + 2));
  }
  // El resumen vive encima del input: el campo crece el alto del panel y el input sigue visible y usable debajo.
  let base = 118;
  // El campo conserva su alto; la tarjeta crece por encima. follow() deja el chat justo encima de la tarjeta.
  function total() { const h = natural(); field.style.setProperty('--sum-h', `${h}px`); return h + base + 12; }
  function grow(to, done) {
    const from = field.getBoundingClientRect().height;
    motion?.cancel(); motion = null;
    field.style.height = to ? `${to}px` : '';
    const end = field.getBoundingClientRect().height;
    if (reduce.matches || !field.animate || Math.abs(end - from) < 1) { done?.(); return; }
    motion = field.animate([{height: `${from}px`}, {height: `${end}px`}], {duration: to ? 460 : 320, easing: 'cubic-bezier(.22, 1, .36, 1)'});
    motion.onfinish = () => { motion = null; done?.(); };
  }
  // Al abrir, el final del chat sube hasta quedar justo encima del panel; al cerrar vuelve a donde estaba.
  let saved = null;
  const scrollChat = top => conversation.scrollTo({top, behavior: reduce.matches ? 'instant' : 'smooth'});
  function follow(height) {
    const last = conversation.lastElementChild;
    if (!last) return;
    const edge = field.getBoundingClientRect().bottom - height - 16;
    const space = Math.ceil(conversation.getBoundingClientRect().bottom - edge);
    if (space > parseFloat(getComputedStyle(conversation).paddingBottom)) conversation.style.setProperty('--chat-bottom-space', `${space}px`);
    scrollChat(Math.max(0, conversation.scrollTop + last.getBoundingClientRect().bottom - edge));
  }
  // Lo que queda del chat detrás de la tarjeta se desvanece: así nada se asoma por la muesca ni tapa el cierre.
  function shade() {
    const top = opened ? panel.getBoundingClientRect().top - 8 : Infinity;
    [...conversation.children].forEach(child => child.classList.toggle('under-summary', child.getBoundingClientRect().bottom > top));
  }
  conversation.addEventListener('scroll', () => { if (opened) shade(); }, {passive: true});
  function open() {
    if (opened || !items.size || input.disabled) return;
    if (!items.has(current)) current = [...items.keys()].at(-1);
    opened = true; notify(false); panel.hidden = false; input.blur();
    base = field.getBoundingClientRect().height; field.style.setProperty('--sum-base', `${base}px`);
    render(); label();
    field.classList.add('is-summary'); void field.offsetWidth; field.classList.add('is-summary-open');
    scroll.scrollTop = 0;
    saved ||= {top: conversation.scrollTop, count: conversation.childElementCount, space: conversation.style.getPropertyValue('--chat-bottom-space')};
    follow(total());
    grow(0, () => { if (opened) window.AntoniaAmountMotion?.animate(scroll); });
    shade(); setTimeout(shade, 600);
  }
  function close(focus = false, done) {
    if (!opened) return;
    opened = false; label(); shade();
    field.classList.remove('is-summary-open');
    // Con un destino propio (ver en el chat, modificar) o con mensajes nuevos no se vuelve a la posición anterior.
    const back = saved && saved.count === conversation.childElementCount ? saved : null;
    if (back && !done) scrollChat(back.top);
    // La tarjeta se va con su propia transición (baja hacia el input y se recorta); se desmonta cuando termina.
    const leave = finish => reduce.matches ? finish() : setTimeout(finish, 360);
    leave(() => {
      if (opened) return;
      if (back) conversation.style.setProperty('--chat-bottom-space', back.space);
      saved = null;
      field.classList.remove('is-summary'); field.style.removeProperty('--sum-h'); field.style.removeProperty('--sum-base');
      panel.hidden = true;
      scroll.replaceChildren();
      done?.();
    });
    if (focus) toggle.focus({preventScroll: true});
  }
  toggle.addEventListener('click', () => opened ? close() : open());
  input.form?.addEventListener('submit', () => { if (opened) close(false, () => {}); }, true);
  openChat.addEventListener('click', () => close(false, items.get(current)?.openChat));
  const cardActions = ['data-trk-detail', 'data-track-guide', 'data-track-history', 'data-trk-handle', 'data-modify', 'data-svc-card', 'data-toggle-fees', 'data-artifact-cod'];
  scroll.addEventListener('click', event => {
    const action = event.target.closest(cardActions.map(attribute => `[${attribute}]`).join(','));
    if (!action || !scroll.contains(action)) return;
    const index = Number(action.closest('[data-summary-card-index]')?.dataset.summaryCardIndex);
    const attribute = cardActions.find(name => action.hasAttribute(name));
    const selector = `[${attribute}="${CSS.escape(action.getAttribute(attribute))}"]`;
    const original = items.get(current)?.getCards()[index]?.querySelector(selector);
    if (!original || original.disabled) return;
    if (attribute === 'data-modify') { close(false, () => original.click()); return; }
    const selection = attribute === 'data-track-guide' ? window.AntoniaGuideMotion?.capture(action.closest('.af-trk')) : null;
    // Compacto ⇄ detalle de "Sigue tu envío": la hoja se transforma de una forma a la otra (tamaño, posición y contenido) en vez de saltar.
    if (attribute === 'data-trk-detail' && document.startViewTransition && !reduce.matches) {
      document.documentElement.classList.add('is-sheet-morph');
      const morph = document.startViewTransition(() => { original.click(); renderCards(); });
      morph.finished.finally(() => document.documentElement.classList.remove('is-sheet-morph'));
      morph.updateCallbackDone.then(() => scroll.querySelector('[data-trk-detail]')?.focus({preventScroll: true}));
      return;
    }
    original.click();
    renderCards();
    if (selection) window.AntoniaGuideMotion?.play(scroll.querySelector('.af-trk'), selection);
    scroll.querySelector(selector)?.focus({preventScroll: true});
    total(); follow(total()); setTimeout(shade, 500);
  });
  scroll.addEventListener('click', event => {
    const trigger = event.target.closest('[data-quote-info]');
    if (!trigger) return;
    const tooltip = trigger.parentElement.querySelector('.af-quote-tooltip');
    tooltip.hidden = !tooltip.hidden;
    trigger.setAttribute('aria-expanded', String(!tooltip.hidden));
  });
  tabs.addEventListener('click', event => {
    const tab = event.target.closest('[data-summary]');
    if (!tab || tab.dataset.summary === current) return;
    current = tab.dataset.summary; render(); scroll.scrollTop = 0;
    window.AntoniaAmountMotion?.animate(scroll);
    tabs.querySelector(`[data-summary="${current}"]`)?.focus({preventScroll: true});
    if (!reduce.matches) {
      scroll.firstElementChild?.animate([{opacity: .45}, {opacity: 1}], {duration: 240, easing: 'ease-out'});
    }
    total(); follow(total()); setTimeout(shade, 500);
  });
  panel.addEventListener('keydown', event => {
    const tab = event.target.closest('button[role="tab"]');
    const list = tab?.closest('.summary-tabs, .af-tabs');
    if (!list || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    const options = [...list.querySelectorAll('button[role="tab"]:not(:disabled)')];
    const index = options.indexOf(tab);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1
      : (index + (event.key === 'ArrowRight' ? 1 : -1) + options.length) % options.length;
    event.preventDefault();
    options[next]?.click();
  });
  document.addEventListener('pointerdown', event => { if (opened && !field.contains(event.target) && !event.target.closest('.chat-to-end')) close(); }, true);
  document.addEventListener('keydown', event => { if (opened && event.key === 'Escape') { event.preventDefault(); close(true); } });
  window.addEventListener('resize', () => { if (opened) { motion?.cancel(); follow(total()); } });
  new MutationObserver(() => { if (!home.classList.contains('is-chat')) close(); }).observe(home, {attributes: true, attributeFilter: ['class']});
  new MutationObserver(() => { if (!conversation.children.length) { items.clear(); current = null; notify(false); close(); sync(); } }).observe(conversation, {childList: true});

  function sync() {
    toggle.hidden = !items.size; field.classList.toggle('has-summary', items.size > 0);
  }
  label();
  window.AntoniaSummary = Object.freeze({
    // show: false actualiza el contenido sin cambiar la pestaña que se abrirá.
    open(kind) { if (items.has(kind)) { if (opened && current !== kind) { current = kind; render(); total(); follow(total()); setTimeout(shade, 500); return; } current = kind; open(); } },
    set(kind, getCards, {show = true, openChat, prepareCard} = {}) {
      if (!KINDS[kind] || !getCards) return;
      items.set(kind, {getCards, openChat, prepareCard});
      if (show || !current) current = kind;
      sync();
      if (show && !opened) notify(true);
      if (opened) { render(); total(); follow(total()); setTimeout(shade, 500); }
    }
  });
})();
