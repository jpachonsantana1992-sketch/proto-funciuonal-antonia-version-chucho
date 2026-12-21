// Teclado de iOS ficticio, solo en celular: sirve para validar el espacio real que le queda a la persona
// cuando escribe. Ocupa el alto del teclado nativo, escribe en el campo con foco (el input del chat o el buscador
// de ciudades) y sigue el tema claro u oscuro. Se apaga con ?teclado=0 en la URL.
(() => {
  'use strict';
  const message = document.querySelector('#message');
  if (!message || new URLSearchParams(location.search).get('teclado') === '0') return;
  const TARGETS = '#message, .af-city-search input';
  const mobile = matchMedia('(max-width: 767px)');
  const api = window.AntoniaFakeKeyboard = {inset: 0};
  let target = message;
  // En un teléfono real no debe abrirse también el teclado del sistema.
  const sync = () => document.querySelectorAll(TARGETS).forEach(el => { if (mobile.matches) el.setAttribute('inputmode', 'none'); else el.removeAttribute('inputmode'); });
  sync(); mobile.addEventListener('change', () => { sync(); if (!mobile.matches) hide(); });

  const LETTERS = ['qwertyuiop', 'asdfghjklñ', 'zxcvbnm'];
  const NUMBERS = ['1234567890', '-/:;()$&@"', '.,?!\''];
  let shift = true, numbers = false;
  const kb = document.createElement('div');
  kb.className = 'fake-kb'; kb.setAttribute('aria-hidden', 'true'); kb.hidden = true;
  document.body.append(kb);

  const key = (label, cls = '', data = label) => `<button type="button" tabindex="-1" class="fk-key ${cls}" data-k="${data}">${label}</button>`;
  function render() {
    const rows = numbers ? NUMBERS : LETTERS, search = target !== message;
    const letters = row => [...row].map(ch => key(shift && !numbers ? ch.toUpperCase() : ch)).join('');
    const predict = search ? '<span>Bogotá</span><span>Medellín</span><span>Cali</span>' : '<span>Hola</span><span>Rastrear</span><span>Cotizar</span>';
    kb.innerHTML = `
      <div class="fk-predict">${predict}</div>
      <div class="fk-row">${letters(rows[0])}</div>
      <div class="fk-row fk-row-2">${letters(rows[1])}</div>
      <div class="fk-row">${key(numbers ? '#+=' : '⇧', 'fk-mod' + (shift && !numbers ? ' is-on' : ''), numbers ? 'none' : 'shift')}<span class="fk-gap"></span>${letters(rows[2])}<span class="fk-gap"></span>${key('⌫', 'fk-mod', 'back')}</div>
      <div class="fk-row">${key(numbers ? 'ABC' : '123', 'fk-mod fk-wide', 'num')}${key('😊', 'fk-mod fk-wide', 'none')}${key('espacio', 'fk-space', ' ')}${key(search ? 'buscar' : 'enviar', 'fk-mod fk-send', 'send')}</div>
      <div class="fk-bottom"><span class="fk-globe"></span><span class="fk-mic"></span></div>`;
  }
  function insert(text) {
    const {selectionStart: s, selectionEnd: e, value} = target;
    if (target.maxLength > 0 && value.length - (e - s) + text.length > target.maxLength) return;
    target.value = value.slice(0, s) + text + value.slice(e);
    target.selectionStart = target.selectionEnd = s + text.length;
    target.dispatchEvent(new Event('input', {bubbles: true}));
  }
  function erase() {
    const {selectionStart: s, selectionEnd: e, value} = target;
    if (s === e && !s) return;
    const from = s === e ? s - 1 : s;
    target.value = value.slice(0, from) + value.slice(e);
    target.selectionStart = target.selectionEnd = from;
    target.dispatchEvent(new Event('input', {bubbles: true}));
  }
  kb.addEventListener('pointerdown', event => {
    event.preventDefault(); // El campo conserva el foco, como con el teclado real.
    const button = event.target.closest('.fk-key'); if (!button) return;
    button.classList.add('is-down'); setTimeout(() => button.classList.remove('is-down'), 120);
    const k = button.dataset.k;
    if (k === 'shift') { shift = !shift; render(); return; }
    if (k === 'num') { numbers = !numbers; render(); return; }
    if (k === 'none') return;
    if (k === 'back') { erase(); if (!target.value) { shift = true; render(); } return; }
    if (k === 'send') {
      if (target !== message) { target.blur(); return; } // En el buscador, "buscar" cierra el teclado y deja ver la lista.
      if (message.value.trim()) { message.form?.requestSubmit(); shift = true; render(); }
      return;
    }
    insert(k);
    if (shift && !numbers && k !== ' ') { shift = false; render(); }
  });

  // Alto del teclado de iOS: con barra de predicción, 336 px en iPhone con Face ID y 260 px en iPhone SE.
  const height = () => innerHeight >= 740 ? 336 : 260;
  function show(el = target) {
    if (!mobile.matches) return;
    const changed = el !== target; target = el;
    if (!kb.hidden && kb.classList.contains('is-open')) { if (changed) { shift = true; render(); } return; }
    shift = true; render(); kb.hidden = false; document.body.classList.add('fk-open'); kb.classList.toggle('is-compact', height() === 260);
    api.inset = height(); kb.style.height = `${api.inset}px`;
    document.documentElement.style.setProperty('--fk-inset', `${api.inset}px`);
    requestAnimationFrame(() => kb.classList.add('is-open'));
    window.AntoniaSyncViewport?.(); window.dispatchEvent(new Event('resize'));
  }
  function hide() {
    if (kb.hidden) return;
    kb.classList.remove('is-open'); api.inset = 0; document.body.classList.remove('fk-open');
    document.documentElement.style.setProperty('--fk-inset', '0px');
    window.AntoniaSyncViewport?.(); window.dispatchEvent(new Event('resize'));
    setTimeout(() => { if (!api.inset) kb.hidden = true; }, 380);
  }
  document.addEventListener('focusin', event => { if (event.target.matches?.(TARGETS)) { sync(); show(event.target); } });
  document.addEventListener('pointerdown', event => { const el = event.target.closest?.(TARGETS); if (el) { sync(); show(el); } }, true);
  document.addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement?.matches?.(TARGETS)) hide(); }, 0));
  api.show = show; api.hide = hide;
})();
