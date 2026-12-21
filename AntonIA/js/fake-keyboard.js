// Teclado de iOS ficticio para revisar el prototipo en el computador con la ventana angosta (o simulando un
// celular): ocupa el alto del teclado real, escribe en el campo con foco (el input del chat o el buscador de
// ciudades) y sigue el tema claro u oscuro. En un teléfono real no se usa: sale el teclado nativo.
// ?teclado=1 en la dirección lo fuerza siempre; ?teclado=0 lo apaga y deja el nativo.
(() => {
  'use strict';
  const message = document.querySelector('#message');
  const flag = new URLSearchParams(location.search).get('teclado');
  // Teléfono real: se reconoce por la plataforma del sistema, que no cambia cuando el navegador del computador
  // simula un celular (modo dispositivo de Chrome o el navegador de pruebas).
  const platform = navigator.userAgentData?.platform || navigator.platform || '';
  const realPhone = /iPhone|iPod|Android|Linux arm|Linux aarch/i.test(platform);
  if (!message || flag === '0' || (realPhone && flag !== '1')) return;
  const TARGETS = '#message, .af-city-search input';
  const mobile = matchMedia('(max-width: 767px)');
  const api = window.AntoniaFakeKeyboard = {inset: 0};
  let target = message;
  // Con el ficticio en pantalla no debe abrirse también el teclado del sistema.
  const sync = () => document.querySelectorAll(TARGETS).forEach(el => { if (mobile.matches) el.setAttribute('inputmode', 'none'); else el.removeAttribute('inputmode'); });
  sync(); mobile.addEventListener('change', () => { sync(); if (!mobile.matches) hide(); });

  // Iconos al estilo de iOS (trazo fino, redondeado).
  const ICON = {
    shift: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M12 3.5 3.5 12.5H8v8h8v-8h4.5z"/></svg>',
    shiftOn: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M12 3.5 3.5 12.5H8v8h8v-8h4.5z"/></svg>',
    caps: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M12 2.5 3.5 11.5H8V17h8v-5.5h4.5z"/><path d="M8 21h8" fill="none" stroke-linecap="round"/></svg>',
    back: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="M8.5 5.5H20a1.5 1.5 0 0 1 1.5 1.5v10a1.5 1.5 0 0 1-1.5 1.5H8.5L2.5 12z"/><path d="m11.5 9.5 5 5m0-5-5 5"/></svg>',
    emoji: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0"/><circle cx="9" cy="10" r=".6" fill="currentColor"/><circle cx="15" cy="10" r=".6" fill="currentColor"/></svg>',
    globe: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.4"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3z"/></svg>',
    mic: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg>'
  };
  const LETTERS = ['qwertyuiop', 'asdfghjklñ', 'zxcvbnm'];
  const NUMBERS = ['1234567890', '-/:;()$&@"', '.,?!\''];
  const SYMBOLS = ['[]{}#%^*+=', '_\\|~<>€£¥•', '.,?!\''];
  // Sugerencias de la barra: palabras del prototipo según lo que se va escribiendo.
  const WORDS = ['hola', 'quiero', 'rastrear', 'rastrear mi guía', 'cotizar', 'cotizar un envío', 'envío', 'enviar', 'guía', 'paquete', 'documento', 'Bogotá', 'Medellín', 'Cali', 'Barranquilla', 'Cartagena', 'Bucaramanga', 'Pereira', 'Manizales', 'Ibagué', 'mañana', 'gracias', 'necesito', 'dónde', 'está', 'mi', 'pedido', 'recogida', 'oficina', 'kilos'];
  let shift = 'once', layer = 'abc', lastShiftTap = 0, lastSpace = 0;

  const kb = document.createElement('div');
  kb.className = 'fake-kb'; kb.setAttribute('aria-hidden', 'true'); kb.hidden = true;
  const pop = document.createElement('div'); pop.className = 'fk-pop'; pop.hidden = true;
  document.body.append(kb, pop);

  const key = (label, cls = '', data = label) => `<button type="button" tabindex="-1" class="fk-key ${cls}" data-k="${data}">${label}</button>`;
  const currentWord = () => (target.value.slice(0, target.selectionStart).match(/[\p{L}\p{N}]+$/u) || [''])[0];
  function suggestions() {
    const word = currentWord(), search = target !== message;
    if (!word) return search ? ['Bogotá', 'Medellín', 'Cali'] : ['Hola', 'Quiero', 'Rastrear'];
    const low = word.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const hits = WORDS.filter(w => w.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').startsWith(low) && w.toLowerCase() !== word.toLowerCase()).slice(0, 2);
    return [`“${word}”`, ...hits, ...['', '']].slice(0, 3);
  }
  function renderPredict() {
    const bar = kb.querySelector('.fk-predict'); if (!bar) return;
    bar.innerHTML = suggestions().map((s, i) => `<button type="button" tabindex="-1" class="fk-sug${i === 1 && s && currentWord() ? ' is-main' : ''}" data-s="${s.replace(/"/g, '&quot;')}">${s}</button>`).join('');
  }
  function render() {
    const rows = layer === 'abc' ? LETTERS : layer === '123' ? NUMBERS : SYMBOLS;
    const upper = layer === 'abc' && shift !== 'off';
    const letters = (row, cls = '') => [...row].map(ch => key(upper ? ch.toUpperCase() : ch, 'fk-char ' + cls, upper ? ch.toUpperCase() : ch)).join('');
    const search = target !== message, ready = target.value.trim().length > 0;
    const shiftKey = layer === 'abc'
      ? key(shift === 'lock' ? ICON.caps : shift === 'once' ? ICON.shiftOn : ICON.shift, 'fk-mod fk-shift' + (shift !== 'off' ? ' is-on' : ''), 'shift')
      : key(layer === '123' ? '#+=' : '123', 'fk-mod fk-shift fk-text', layer === '123' ? 'sym' : 'num-back');
    kb.innerHTML = `
      <div class="fk-predict"></div>
      <div class="fk-keys">
        <div class="fk-row">${letters(rows[0])}</div>
        <div class="fk-row">${letters(rows[1])}</div>
        <div class="fk-row">${shiftKey}<span class="fk-gap"></span>${letters(rows[2], layer === 'abc' ? '' : 'fk-punct')}<span class="fk-gap"></span>${key(ICON.back, 'fk-mod fk-back', 'back')}</div>
        <div class="fk-row">${key(layer === 'abc' ? '123' : 'ABC', 'fk-mod fk-text fk-wide', 'layer')}${key(ICON.emoji, 'fk-mod fk-wide', 'none')}${key('espacio', 'fk-space', ' ')}${key(search ? 'buscar' : 'enviar', 'fk-mod fk-text fk-return' + (ready ? ' is-ready' : ''), 'send')}</div>
      </div>
      <div class="fk-bottom"><span class="fk-globe">${ICON.globe}</span><span class="fk-mic">${ICON.mic}</span></div>`;
    renderPredict();
  }
  function emit() { target.dispatchEvent(new Event('input', {bubbles: true})); }
  function insert(text) {
    const {selectionStart: s, selectionEnd: e, value} = target;
    if (target.maxLength > 0 && value.length - (e - s) + text.length > target.maxLength) return;
    target.value = value.slice(0, s) + text + value.slice(e);
    target.selectionStart = target.selectionEnd = s + text.length;
    emit();
  }
  function erase() {
    const {selectionStart: s, selectionEnd: e, value} = target;
    if (s === e && !s) return false;
    const from = s === e ? s - [...value.slice(0, s)].slice(-1)[0].length : s;
    target.value = value.slice(0, from) + value.slice(e);
    target.selectionStart = target.selectionEnd = from;
    emit(); return true;
  }
  // Mayúscula automática al empezar y después de un punto, como en iOS.
  function autoShift() {
    if (layer !== 'abc' || shift === 'lock') return;
    const before = target.value.slice(0, target.selectionStart);
    const next = !before.trim() || /[.!?¿¡]\s+$/.test(before) ? 'once' : 'off';
    if (next !== shift) { shift = next; render(); } else renderPredict();
  }
  function refreshReturn() { kb.querySelector('.fk-return')?.classList.toggle('is-ready', target.value.trim().length > 0); }

  // Burbuja de la tecla al tocarla, encima de la tecla, como en iOS.
  function showPop(button) {
    const r = button.getBoundingClientRect();
    pop.textContent = button.textContent; pop.hidden = false;
    pop.style.left = `${r.left + r.width / 2}px`; pop.style.top = `${r.bottom}px`;
    pop.style.setProperty('--w', `${r.width}px`);
    pop.classList.toggle('is-edge-l', r.left < 12); pop.classList.toggle('is-edge-r', innerWidth - r.right < 12);
  }
  const hidePop = () => { pop.hidden = true; };

  let repeat = 0, repeatDelay = 0, pressed = null;
  const stopRepeat = () => { clearTimeout(repeatDelay); clearInterval(repeat); repeat = repeatDelay = 0; };
  kb.addEventListener('pointerdown', event => {
    event.preventDefault(); // El campo conserva el foco, como con el teclado real.
    const sug = event.target.closest('.fk-sug');
    if (sug) {
      const s = sug.dataset.s.replace(/[“”]/g, ''); if (!s) return;
      const word = currentWord(); target.selectionStart = target.selectionStart - word.length; insert(s + ' ');
      autoShift(); refreshReturn(); return;
    }
    const button = event.target.closest('.fk-key'); if (!button) return;
    pressed = button; button.classList.add('is-down');
    const k = button.dataset.k;
    if (button.classList.contains('fk-char')) showPop(button);
    if (k === 'back') {
      erase(); autoShift(); refreshReturn();
      repeatDelay = setTimeout(() => { repeat = setInterval(() => { if (!erase()) stopRepeat(); renderPredict(); refreshReturn(); }, 80); }, 450);
    }
  });
  const release = event => {
    stopRepeat(); hidePop();
    const button = pressed; pressed = null; if (!button) return;
    button.classList.remove('is-down');
    if (event.type !== 'pointerup') return;
    const k = button.dataset.k;
    if (k === 'back' || k === 'none') return;
    if (k === 'shift') {
      const now = Date.now();
      shift = now - lastShiftTap < 320 ? 'lock' : shift === 'off' ? 'once' : 'off';
      lastShiftTap = now; render(); return;
    }
    if (k === 'layer') { layer = layer === 'abc' ? '123' : 'abc'; render(); autoShift(); return; }
    if (k === 'sym') { layer = 'sym'; render(); return; }
    if (k === 'num-back') { layer = '123'; render(); return; }
    if (k === 'send') {
      if (target !== message) { target.blur(); return; } // "buscar" cierra el teclado y deja ver la lista.
      if (message.value.trim()) { message.form?.requestSubmit(); shift = 'once'; render(); }
      return;
    }
    if (k === ' ') {
      // Doble espacio escribe un punto, como en iOS.
      const now = Date.now(), before = target.value.slice(0, target.selectionStart);
      if (now - lastSpace < 400 && /[\p{L}\p{N}] $/u.test(before)) { target.selectionStart -= 1; insert('. '); }
      else insert(' ');
      lastSpace = now; autoShift(); refreshReturn(); return;
    }
    insert(k);
    if (layer === 'abc' && shift === 'once') { shift = 'off'; render(); } else renderPredict();
    if (layer !== 'abc' && (k === '\'' )) { layer = 'abc'; render(); }
    refreshReturn();
  };
  kb.addEventListener('pointerup', release);
  kb.addEventListener('pointercancel', release);
  kb.addEventListener('pointerleave', release);

  // Alto del teclado de iOS con barra de sugerencias: 336 px en iPhone con Face ID y 260 px en iPhone SE.
  const height = () => innerHeight >= 740 ? 336 : 260;
  function show(el = target) {
    if (!mobile.matches) return;
    const changed = el !== target; target = el;
    if (!kb.hidden && kb.classList.contains('is-open')) { if (changed) { layer = 'abc'; shift = 'off'; render(); autoShift(); } return; }
    layer = 'abc'; shift = 'off'; render(); autoShift();
    kb.hidden = false; document.body.classList.add('fk-open'); kb.classList.toggle('is-compact', height() === 260);
    api.inset = height(); kb.style.height = `${api.inset}px`;
    document.documentElement.style.setProperty('--fk-inset', `${api.inset}px`);
    requestAnimationFrame(() => requestAnimationFrame(() => kb.classList.add('is-open')));
    window.AntoniaSyncViewport?.(); window.dispatchEvent(new Event('resize'));
  }
  function hide() {
    if (kb.hidden) return;
    stopRepeat(); hidePop();
    kb.classList.remove('is-open'); api.inset = 0; document.body.classList.remove('fk-open');
    document.documentElement.style.setProperty('--fk-inset', '0px');
    window.AntoniaSyncViewport?.(); window.dispatchEvent(new Event('resize'));
    setTimeout(() => { if (!api.inset) kb.hidden = true; }, 400);
  }
  // Si el texto cambia por otro lado (se envió, se borró), la barra y la tecla de enviar se ponen al día.
  document.addEventListener('input', event => { if (event.target === target && !kb.hidden) { refreshReturn(); renderPredict(); } });
  document.addEventListener('focusin', event => { if (event.target.matches?.(TARGETS)) { sync(); show(event.target); } });
  document.addEventListener('pointerdown', event => { const el = event.target.closest?.(TARGETS); if (el) { sync(); show(el); } }, true);
  document.addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement?.matches?.(TARGETS)) hide(); }, 0));
  api.show = show; api.hide = hide;
})();
