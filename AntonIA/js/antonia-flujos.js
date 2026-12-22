// AntonIA · flujos de conversación (cotizador, Sigue tu envío, cambios con validación OTP).
// Se conecta al chat del home sin modificarlo: el home publica la burbuja del usuario en #conversation
// y este módulo responde debajo con mensajes, tarjetas, carruseles y formularios.
// Fuentes: Figma AntonIA (6wbKosNz4o1MMZOrJ9OTEi), portal de cambios y «Matriz Cambios Q2-2026».
(() => {
  'use strict';
  const form = document.querySelector('#composer');
  const input = document.querySelector('#message');
  const composerLabel = document.querySelector('#message-label');
  const conv = document.querySelector('#conversation');
  const home = document.querySelector('#home');
  // Campo dinámico: el valor declarado y el código OTP se escriben en el propio campo, sin un segundo input en la interfaz.
  // La tarjeta activa vive dentro del campo mientras se llena y vuelve al chat, ya resumida, cuando el paso termina.
  const fieldEl = document.querySelector('#message-field');
  const dockEl = document.createElement('div');
  dockEl.className = 'field-dock'; dockEl.hidden = true; fieldEl.append(dockEl);
  const dock = {
    card: null, turn: null,
    measure() { fieldEl.style.setProperty('--dock-h', `${dockEl.offsetHeight}px`); },
    mount(card, turn) {
      this.release();
      this.card = card; this.turn = turn;
      card.classList.add('is-docked');
      if (card.dataset.sumKind) turn?.classList.add('sum-docked');
      window.AntoniaNotch?.attach(fieldEl);
      const close = document.createElement('button');
      close.type = 'button'; close.className = 'field-dock-close'; close.setAttribute('aria-label', 'Cerrar y escribir otra cosa'); close.title = 'Cerrar (Esc)';
      close.innerHTML = '<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18M6 6l12 12"/></svg>';
      close.addEventListener('click', () => this.dismiss());
      if (card.dataset.sumKind) { const wrap = document.createElement('div'); wrap.className = 'af-turn summary-card-turn'; wrap.append(card); dockEl.replaceChildren(wrap, close); }
      else dockEl.replaceChildren(card, close);
      dockEl.classList.toggle('conversation', Boolean(card.dataset.sumKind)); dockEl.hidden = false;
      fieldEl.dataset.dock = card.matches('[data-sum-kind]') ? 'summary' : card.matches('[data-track-card="otp"]') ? 'otp' : card.matches('.af-route-card') ? 'route' : 'value';
      this.measure(); fieldEl.classList.add('is-docked');
      card.querySelectorAll('[data-declared-range]').forEach(updateDeclaredRange);
      card.querySelectorAll('[data-declared-input]').forEach(fitDeclaredInput);
      setTimeout(() => {
        if (this.card !== card) return;
        const first = card.querySelector('[data-declared-input], [data-otp-digit], [data-route-city]');
        if (first?.matches('[data-route-city]')) { if (cityLayer.hidden && !matchMedia('(max-width: 600px)').matches) openCityPicker(first); return; } first?.focus({preventScroll: true}); if (first?.matches('[data-declared-input]')) first.select();
      }, 700);
    },
    // Cierra el modo interactivo sin avanzar el flujo: la tarjeta vuelve al chat y el campo de texto queda libre.
    dismiss() {
      if (!this.card) return;
      closeCityPicker?.(true);
      this.release();
      updateComposerLabel();
      setTimeout(() => { input.focus({preventScroll: true}); syncChatSpacing(); }, 120);
    },
    release() {
      const card = this.card;
      if (!card) return;
      this.card = null;
      card.classList.remove('is-docked');
      this.turn?.classList.remove('sum-docked');
      (this.turn?.isConnected ? this.turn : conv).append(card);
      if (card.matches('.af-value-card')) collapseQuoteCard(card);
      fieldEl.classList.remove('is-docked'); delete fieldEl.dataset.dock;
      window.AntoniaNotch?.detach(fieldEl);
      dockEl.hidden = true; fieldEl.style.removeProperty('--dock-h');
      this.turn = null;
    }
  };
  fieldEl.addEventListener('transitionend', e => { if (dock.card && e.target === fieldEl && /height|width/.test(e.propertyName) && !cityLayer.hidden) positionCityPopup(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && dock.card && cityLayer.hidden && !e.defaultPrevented) { e.preventDefault(); dock.dismiss(); } });
  new ResizeObserver(() => { if (dock.card) { dock.measure(); requestAnimationFrame(() => syncChatSpacing()); } }).observe(dockEl);
  if (!form || !input || !conv || !home) return;
  const A = 'assets/flujos/';

  /* ======== Utilidades ======== */
  const fmt = n => '$' + Math.round(n).toLocaleString('es-CO');
  const amountFrames = new WeakMap();
  function animateAmount(root, from) {
    const value = root?.querySelector('.af-total-value[data-amount]');
    const number = value?.querySelector('.af-amount-number');
    if (!number) return;
    const target = Number(value.dataset.amount);
    if (!Number.isFinite(target)) return;
    cancelAnimationFrame(amountFrames.get(value));
    const start = Number.isFinite(from) ? from : target * .82;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || start === target) {
      number.textContent = fmt(target); return;
    }
    let started;
    const tick = time => {
      if (!value.isConnected) return;
      started ??= time;
      const progress = Math.min(1, (time - started) / 720);
      number.textContent = fmt(start + (target - start) * (1 - Math.pow(1 - progress, 3)));
      if (progress < 1) amountFrames.set(value, requestAnimationFrame(tick));
      else amountFrames.delete(value);
    };
    number.textContent = fmt(start);
    amountFrames.set(value, requestAnimationFrame(tick));
  }
  window.AntoniaAmountMotion = Object.freeze({animate: animateAmount});
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const cap = s => s.trim().replace(/^\p{L}/u, c => c.toUpperCase());
  const norm = x => String(x).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const wait = ms => new Promise(r => setTimeout(r, ms));

  /* ======== Datos del cotizador ======== */
  const SERVICES = [
    {name: 'Mensajería expresa', days: '1 día hábil', base: 18000, kg: 2000},
    {name: 'Mensajería estándar', days: '2 días hábiles', base: 12000, kg: 1450},
    {name: 'Paquete nacional', days: '3 días hábiles', base: 10500, kg: 1200},
    {name: 'Carga terrestre', days: '4 días hábiles', base: 9000, kg: 980},
    {name: 'Carga económica', days: '6 días hábiles', base: 7500, kg: 820}
  ];

  /* ======== Cambios de envío · portal de cambios + Matriz Cambios Q2-2026 ======== */
  const CAMBIOS = {dir: 'Cambiar dirección', ciudad: 'Cambiar ciudad', reprog: 'Reprogramar entrega', nuevo: 'Nuevo intento de entrega', dest: 'Cambiar destinatario', vecino: 'Entregar a un vecino', punto: 'Recoger en punto Inter', tercero: 'Autorizar recogida en punto Inter', factura: 'Modificar factura electrónica', origen: 'Devolver envío al remitente', pago: 'Hacer pago anticipado', valor: 'Modificar valor a cobrar', retener: 'Retener entrega'};
  const DESC = {valor: 'Ajusta el monto a recaudar', dir: 'Envía el paquete a otro destino', ciudad: 'Envía el paquete a otra ciudad', reprog: 'Elige una nueva fecha', nuevo: 'Pide una nueva visita', dest: 'Cambia datos de quien recibe', vecino: 'Autoriza a alguien cercano', punto: 'Reclámalo en nuestra oficina', tercero: 'Autoriza a alguien a recogerlo', factura: 'Cambia datos de facturación', origen: 'Regresa el paquete al origen', pago: 'Paga en línea antes de recibir', retener: 'Guárdalo hasta que puedas recibirlo'};
  const ORDEN = ['reprog', 'dir', 'pago', 'punto', 'nuevo', 'vecino', 'tercero', 'ciudad', 'dest', 'factura', 'origen'];
  const ORDEN_REM = ['dir', 'dest', 'valor', 'reprog', 'ciudad', 'retener', 'vecino', 'punto', 'tercero', 'nuevo', 'pago', 'factura', 'origen'];
  const COBRO = false; // La guía de ejemplo es «Entrega en dirección ・ Sin cobro».
  // Hoja «Cambios por estado logístico»: ciudad, dir, vecino, punto, tercero, origen, dest, valor, nuevo, reprog, retener, pago.
  const MCOLS = ['ciudad', 'dir', 'vecino', 'punto', 'tercero', 'origen', 'dest', 'valor', 'nuevo', 'reprog', 'retener', 'pago'];
  const ESTADOS = [
    ['En alistamiento', '111110110111'], ['Recibimos tu envío', '111110110111'], ['En bodega de origen', '111110110111'],
    ['Viajando al destino', '111110110111'], ['En bodega de destino', '000010010001'], ['Viajando al destino (reparto)', '011100010001'],
    ['En reparto', '111111110111'], ['1a entrega fallida', '111110111111'], ['2a entrega fallida', '111110110111'],
    ['Última entrega fallida', '111110110111'], ['Nuevo intento', '000000000000'], ['Esperando tu acción', '111110110111'],
    ['Recoge en oficina', '111110110111'], ['Entregamos tu envío', '001110000001'], ['Envío en devolución', '111110111111'],
    ['Devuelto al remitente', '000000000001'], ['En reprogramación', '000000000001'], ['Novedad encontrada', '000000000000'], ['Envío anulado', '000000000000']
  ];
  // Hoja «Combinaciones»: veces que se puede ejecutar cada cambio (dato por validar).
  const VECES = {
    remitente: {ciudad: 2, dir: 2, origen: 1, vecino: 2, tercero: 2, dest: 1, factura: 1, valor: 2, nuevo: 1, reprog: 2, retener: 2, punto: 2, pago: 1},
    destinatario: {ciudad: 2, dir: 2, origen: 1, vecino: 2, tercero: 2, dest: 0, factura: 2, valor: 0, nuevo: 2, reprog: 2, retener: 0, punto: 2, pago: 1}
  };
  // Hoja «Cobros Cambios v1».
  const COBRA = {ciudad: ['Nequi', 'PSE', 'InterPay'], reprog: ['Nequi', 'PSE'], retener: ['Nequi', 'PSE'], valor: ['Nequi', 'PSE']};
  const CIUDADES = ['Bogotá', 'Medellín', 'Cali', 'Barranquilla', 'Cartagena', 'Bucaramanga', 'Pereira', 'Manizales'];
  const TIPOS_DOC = ['Cédula de ciudadanía', 'Cédula de extranjería', 'Pasaporte', 'NIT'];
  const FECHAS = ['Jueves 12 de noviembre', 'Viernes 13 de noviembre', 'Sábado 14 de noviembre', 'Lunes 16 de noviembre'];
  const FRANJAS = ['Mañana · 8 a.m. a 12 m.', 'Tarde · 12 m. a 6 p.m.', 'Todo el día · 8 a.m. a 6 p.m.'];
  const VIVIENDA = ['Casa', 'Apartamento', 'Conjunto', 'Portería inteligente', 'Finca'];
  const PUNTOS = ['Punto Inter Abejorral · Centro', 'Punto Inter Abejorral · Parque principal'];
  // Campo: [tipo, etiqueta, opciones|placeholder, opcional]. Tipos: in, dd, ta, ro (solo lectura), h (sección), note.
  const FORMS = {
    dir: {t: 'Edita o ingresa la dirección de entrega', ok: 'Guardar', q: '¿Esta es la nueva dirección?', cf: 'Confirmar dirección', f: [['ro', 'Ciudad', 'Abejorral'], ['in', 'Dirección', 'Ej.: Calle 10 # 43-20'], ['in', 'Complemento de la dirección', 'Apto, torre, casa (opcional)', 1], ['in', 'Barrio', 'Ej.: Centro'], ['dd', 'Tipo de vivienda', VIVIENDA, 1]]},
    ciudad: {t: 'Elige la nueva ciudad y la dirección de entrega', ok: 'Guardar', q: '¿Esta es la nueva ciudad?', cf: 'Confirmar ciudad', f: [['dd', 'Ciudad', CIUDADES], ['in', 'Dirección', 'Ej.: Calle 10 # 43-20'], ['in', 'Complemento de la dirección', 'Apto, torre, casa (opcional)', 1], ['in', 'Barrio', 'Ej.: El Poblado'], ['dd', 'Tipo de vivienda', VIVIENDA, 1]]},
    reprog: {t: 'Elige la nueva fecha de entrega', ok: 'Reprogramar entrega', q: '¿Reprogramamos tu entrega?', f: [['dd', 'Fecha de entrega', FECHAS], ['dd', 'Franja horaria', FRANJAS], ['ta', 'Indicaciones para el mensajero', 'Ej.: dejar en portería', 1]]},
    nuevo: {t: 'Confirma los datos para la nueva visita', ok: 'Solicitar nuevo intento', q: '¿Solicitamos un nuevo intento de entrega?', f: [['ro', 'Dirección de entrega', 'Abejorral · dirección registrada'], ['dd', 'Fecha de la visita', FECHAS], ['dd', 'Franja horaria', FRANJAS], ['ta', 'Indicaciones para el mensajero', 'Ej.: timbrar en el apto 302', 1]]},
    dest: {t: 'Datos de quien recibe', ok: 'Guardar', q: '¿Este es el nuevo destinatario?', f: [['in', 'Nombre completo', 'Ej.: Andrés Gómez'], ['dd', 'Tipo de documento', TIPOS_DOC.slice(0, 3)], ['in', 'Número de documento', 'Ej.: 1020304050', 0, 'numeric'], ['in', 'Celular', 'Ej.: 300 000 0000', 0, 'tel'], ['in', 'Correo electrónico', 'Ej.: andres@correo.com', 0, 'email'], ['h', 'Dirección de entrega'], ['dd', 'Ciudad', CIUDADES], ['in', 'Dirección', 'Ej.: Calle 10 # 43-20'], ['in', 'Complemento de la dirección', 'Apto, torre, casa', 1], ['in', 'Barrio', 'Ej.: Chapinero'], ['dd', 'Tipo de vivienda', VIVIENDA]]},
    vecino: {t: 'Ingresa los datos del vecino', ok: 'Guardar', q: '¿Entregamos tu envío a este vecino?', f: [['in', 'Nombre completo', 'Ej.: Martha Ruiz'], ['in', 'Número de documento', 'Ej.: 52123456', 0, 'numeric'], ['in', 'Celular', 'Ej.: 300 000 0000', 0, 'tel'], ['in', 'Apartamento o casa del vecino', 'Ej.: Torre 1, apto 402']]},
    punto: {t: 'Elige el punto Inter donde lo recogerás', ok: 'Guardar', q: '¿Recogerás tu envío en este punto?', f: [['ro', 'Ciudad', 'Abejorral'], ['dd', 'Punto Inter', PUNTOS], ['note', 'Horario de atención: lunes a sábado de 8 a.m. a 6 p.m. Presenta tu documento al recogerlo.']]},
    tercero: {t: 'Ingresa los datos de quien recogerá el envío', ok: 'Guardar', q: '¿Autorizas a esta persona?', f: [['in', 'Nombre completo', 'Ej.: Juan Pérez'], ['dd', 'Tipo de documento', TIPOS_DOC.slice(0, 3)], ['in', 'Número de documento', 'Ej.: 1020304050', 0, 'numeric'], ['in', 'Celular', 'Ej.: 300 000 0000', 0, 'tel']]},
    factura: {t: 'Actualiza los datos de facturación', ok: 'Guardar', q: '¿Actualizamos tu factura electrónica?', f: [['dd', 'Tipo de persona', ['Persona natural', 'Persona jurídica']], ['dd', 'Tipo de documento', TIPOS_DOC], ['in', 'Número de documento o NIT', 'Ej.: 900123456', 0, 'numeric'], ['in', 'Nombre o razón social', 'Ej.: Camila Rodríguez'], ['in', 'Correo electrónico', 'Ej.: camila@correo.com', 0, 'email']]},
    origen: {t: 'Cuéntanos por qué quieres devolverlo', ok: 'Solicitar devolución', q: '¿Devolvemos el envío al remitente?', f: [['note', 'El envío regresará al remitente en Medellín. Te avisaremos por WhatsApp cuando salga de nuestra bodega.'], ['dd', 'Motivo de la devolución', ['Ya no necesito el producto', 'El pedido llegó tarde', 'Compré por error', 'Otro motivo']], ['ta', 'Observaciones', 'Cuéntanos más (opcional)', 1]]},
    retener: {t: 'Elige hasta cuándo guardamos tu envío', ok: 'Retener entrega', q: '¿Retenemos tu envío?', f: [['note', 'Tu envío se quedará en nuestra bodega y no saldrá a reparto hasta la fecha que elijas.'], ['dd', 'Retener hasta', FECHAS], ['ta', 'Motivo', 'Cuéntanos por qué (opcional)', 1]]},
    valor: {t: 'Actualiza el valor que cobraremos al entregar', ok: 'Guardar', q: '¿Actualizamos el valor a cobrar?', f: [['ro', 'Valor actual', '$0'], ['in', 'Nuevo valor a cobrar', 'Ej.: $25.000', 0, 'numeric'], ['dd', 'Motivo del ajuste', ['Descuento al cliente', 'Error en el valor registrado', 'Cambio en el pedido', 'Otro motivo']]]}
  };

  /* ======== Estado ======== */
  // Estado logístico de la guía de ejemplo: ?estado=en-reparto (por defecto «En bodega de origen»).
  function estadoInicial() {
    const q = new URLSearchParams(location.search).get('estado');
    if (!q) return 2;
    const i = ESTADOS.findIndex(e => norm(e[0]).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') === norm(q));
    return i >= 0 ? i : 2;
  }
  const S = {step: 0, busy: false, d: {}, quote: null, tr: null, est: estadoInicial(), voiceTurn: false, voicePending: false};
  const estado = () => ESTADOS[S.est];
  const permEstado = id => {
    const b = estado()[1];
    if (id === 'factura') return /1/.test(b); // Factura no está en la hoja de estados.
    const i = MCOLS.indexOf(id); return i >= 0 && b[i] === '1';
  };
  const rolDe = () => (S.tr && S.tr.role) || 'destinatario';
  const usos = id => ((S.tr && S.tr.hechos) || {})[id] || 0;
  const agotado = id => usos(id) >= (VECES[rolDe()][id] || 0);
  function cambiosRol() {
    const r = rolDe(), base = r === 'remitente' ? ORDEN_REM : (COBRO ? ORDEN : ORDEN.filter(id => id !== 'pago').concat(['pago']));
    return base.filter(id => VECES[r][id] > 0 && permEstado(id) && (id !== 'valor' || COBRO));
  }
  function findCambio(text) {
    const k = norm(text);
    if (/reten|retener|guard/.test(k)) return 'retener';
    return Object.keys(CAMBIOS).find(id => k.includes(norm(CAMBIOS[id]))) ||
      (/direcci/.test(k) ? 'dir' : /reprogram/.test(k) ? 'reprog' : /devol/.test(k) ? 'origen' : /factura/.test(k) ? 'factura' : /vecino/.test(k) ? 'vecino' : null);
  }

  /* ======== Parsers del cotizador ======== */
  function parseRoute(t) {
    const normalized = norm(t);
    const hits = [];
    for (const city of cityNames.slice().sort((a, b) => b.length - a.length)) {
      const name = norm(city), pattern = new RegExp(`(?:^|[^a-z])(${name})(?=$|[^a-z])`, 'g');
      for (const match of normalized.matchAll(pattern)) {
        const start = match.index + match[0].length - match[1].length, end = start + name.length;
        if (!hits.some(hit => start < hit.end && end > hit.start)) hits.push({city, start, end});
      }
    }
    hits.sort((a, b) => a.start - b.start);
    if (hits.length >= 2) return {o: hits[0].city, d: hits[1].city};
    const m = t.replace(/[.¿?¡!]/g, '').match(/(?:^|\b)(?:de(?:sde)?\s+)?([\p{L} ]+?)\s*(?:\s+(?:a|hasta|hacia|para)\s+|\s*[-→]\s*)([\p{L} ]+)$/iu);
    if (!m) return null;
    const clean = s => cap(s.replace(/^(el|la|los|las)\s+/i, '').replace(/\b(envío|enviar|quiero|un|desde)\b/gi, '').replace(/\s+/g, ' ').trim().replace(/^(de|desde)\s+/i, ''));
    const o = clean(m[1]), d = clean(m[2]);
    return o && d ? {o, d} : null;
  }
  function parseItem(t) {
    const text = String(t);
    const normalized = norm(text);
    const preset = PARCEL_SIZES.find(size => normalized.includes(norm(size.label)) || (size.id === 'documento' && /documento|sobre/.test(normalized)));
    const w = text.match(/(\d+(?:[.,]\d+)?)\s*(?:kg|kilo|kilos|kilogramos)\b/i);
    if (!w && !preset) return null;
    const kg = w ? parseFloat(w[1].replace(',', '.')) : preset.max;
    const dm = text.match(/(\d+(?:[.,]\d+)?)\s*(?:cm)?\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*(?:cm)?\s*[x×]\s*(\d+(?:[.,]\d+)?)/i);
    const dims = dm ? [dm[1], dm[2], dm[3]].map(v => parseFloat(v.replace(',', '.'))) : (preset?.dims || null);
    const vol = dims ? dims[0] * dims[1] * dims[2] / 5000 : 0;
    let name = preset?.label || '';
    if (!name) {
      name = text
        .replace(/(?:\d+(?:[.,]\d+)?\s*(?:kg|kilo|kilos|kilogramos)\b)/ig, '')
        .replace(/\d+(?:[.,]\d+)?\s*(?:cm)?\s*[x×]\s*\d+(?:[.,]\d+)?\s*(?:cm)?\s*[x×]\s*\d+(?:[.,]\d+)?/ig, '')
        .replace(/\$?\s*\d[\d.,]*/g, '')
        .replace(/\b(?:origen|destino|valor declarado|pago en casa|cotizar|cotizacion|envio|desde|hasta|hacia|a|de|para|y|con|pesa|mide|mide|kg|cm|cop|pesos)\b/ig, ' ')
        .replace(/[,:;→-]/g, ' ').replace(/\s+/g, ' ').trim();
      name = cap(name || 'Paquete').split(' ').slice(0, 3).join(' ');
    }
    return {name, kg, dims, vol, bill: Math.max(kg, vol), weightLabel: preset?.weight || null};
  }
  function parseServiceIndex(t) {
    const text = norm(t);
    const i = SERVICES.findIndex(service => text.includes(norm(service.name)) || text.includes(norm(service.name.replace('Mensajeria ', ''))));
    return i < 0 ? null : i;
  }
  function parseCodDirective(t) {
    const text = norm(t);
    if (/\b(sin|no|desactivar|desactiva|quitar)\b.{0,24}\b(pago en casa|contra entrega|recaudo)\b/.test(text)) return false;
    if (/\b(activar|activa|con|incluir|incluye)\b.{0,24}\b(pago en casa|contra entrega|recaudo)\b|pago en casa\s*(si|activo)/.test(text)) return true;
    return null;
  }
  function normalizeDeclaredAmount(raw) {
    let s = String(raw || '').trim().replace(/[$\s]/g, '');
    if (!s) return NaN;
    s = s.replace(/([.,]\d{1,2})$/, (m, dec, offset, full) => (/\.\d{3}/.test(full) && dec.startsWith('.')) ? m : '');
    const digits = s.replace(/[^\d]/g, '');
    return digits ? parseInt(digits, 10) : NaN;
  }
  function updateDeclaredRange(range) {
    const value = Number(range.value);
    range.style.setProperty('--quote-progress', `${100 * (value - Number(range.min)) / (Number(range.max) - Number(range.min))}%`);
    range.setAttribute('aria-valuetext', `${fmt(value)} pesos colombianos`);
  }
  // El número ocupa solo lo que mide, para que $, cifra y COP queden en una línea compacta.
  function fitDeclaredInput(input) {
    const digits = input.value.replace(/\D/g, '').length, dots = input.value.length - digits;
    input.style.width = `${Math.max(1, digits + dots * .45)}ch`;
  }
  function parseSpokenWordsNumber(raw) {
    const words = norm(raw).replace(/[^a-z\s]/g, ' ').trim().split(/\s+/).filter(Boolean);
    if (!words.length) return NaN;
    const UNITS = {cero: 0, un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, veintiun: 21, veintiuno: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29};
    const TENS = {treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90};
    const HUNDREDS = {cien: 100, ciento: 100, doscientos: 200, trescientos: 300, cuatrocientos: 400, quinientos: 500, seiscientos: 600, setecientos: 700, ochocientos: 800, novecientos: 900};
    let total = 0, current = 0, matched = false;
    for (const w of words) {
      if (w === 'y') continue;
      if (w in UNITS) { current += UNITS[w]; matched = true; }
      else if (w in TENS) { current += TENS[w]; matched = true; }
      else if (w in HUNDREDS) { current += HUNDREDS[w]; matched = true; }
      else if (w === 'mil') { total += (current || 1) * 1000; current = 0; matched = true; }
      else if (w === 'millon' || w === 'millones') { total += (current || 1) * 1000000; current = 0; matched = true; }
    }
    return matched ? total + current : NaN;
  }
  function parseValue(t) {
    const text = String(t);
    const dimensionFree = text.replace(/\d+(?:[.,]\d+)?\s*(?:cm)?\s*[x×]\s*\d+(?:[.,]\d+)?\s*(?:cm)?\s*[x×]\s*\d+(?:[.,]\d+)?/ig, ' ');
    const normText = norm(dimensionFree);
    const millionNum = normText.match(/\b(\d+(?:[.,]\d+)?)\s*millon(?:es)?(?:\s+(\d+(?:[.,]\d+)?)\s*mil)?\b/);
    if (millionNum) {
      const m = parseFloat(millionNum[1].replace(',', '.')) * 1000000;
      const k = millionNum[2] ? parseFloat(millionNum[2].replace(',', '.')) * 1000 : 0;
      return {v: Math.round(m + k), cod: parseCodDirective(text)};
    }
    if (/\bmedio\s+millon\b/.test(normText)) return {v: 500000, cod: parseCodDirective(text)};
    const thousandNum = normText.match(/\b(\d+(?:[.,]\d+)?)\s*(?:mil|k)\b/);
    if (thousandNum) {
      return {v: Math.round(parseFloat(thousandNum[1].replace(',', '.')) * 1000), cod: parseCodDirective(text)};
    }
    const wordScale = normText.match(/\b((?:[a-z]+\s+){0,4}(?:mil|millon|millones)(?:\s+(?:[a-z]+\s+){0,3}mil)?)\b/);
    if (wordScale) {
      const wordVal = parseSpokenWordsNumber(wordScale[1]);
      if (Number.isFinite(wordVal) && wordVal >= 1000) return {v: wordVal, cod: parseCodDirective(text)};
    }
    const match = dimensionFree.match(/\$\s*(\d[\d.,\s]*\d|\d+)|\bvalor(?:\s+declarado)?\s*(?:es|de|:)?\s*\$?\s*(\d[\d.,\s]*\d|\d+)|\b(\d{1,3}(?:[.,\s]\d{3})+|\d{5,})\s*(?:cop|pesos)\b/i);
    const bare = S.step === 3 ? (dimensionFree.match(/^\s*\$?\s*([\d.,\s]+)\s*$/)?.[1] || dimensionFree.match(/\b(\d{1,3}(?:[.,\s]\d{3})+|\d{5,})\b/)?.[1] || null) : null;
    if (!match && !bare) return null;
    const raw = bare || match.slice(1).find(Boolean);
    const v = normalizeDeclaredAmount(raw);
    return Number.isFinite(v) ? {v, cod: parseCodDirective(text)} : null;
  }
  function price(svc, d) {
    const flete = Math.round((svc.base + svc.kg * d.item.bill) / 100) * 100;
    const seguro = Math.max(900, Math.round(d.value * 0.0012 / 100) * 100);
    const cod = d.cod ? Math.round(d.value * 0.014 / 100) * 100 : 0;
    return {flete, seguro, cod, total: flete + seguro + cod};
  }

  /* ======== Piezas de la conversación (HTML) ======== */
  const arrow = `<img class="af-arrow" src="${A}arrow-right.svg" width="20" height="20" alt="hacia">`;
  const quoteArrow = `<img class="af-arrow" src="assets/option-card/quote-arrow.svg" width="20" height="20" alt="hacia">`;
  let chatFeesOpen = false;
  function quoteCardHead(routeLabel, {collapsible = false, collapsed = false, summary = ''} = {}) {
    const toggle = collapsible
      ? `<button type="button" class="af-qcard-toggle" data-toggle-card aria-expanded="${!collapsed}" aria-label="Mostrar u ocultar paso"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></button>`
      : '';
    return `<div class="af-qcard-head"><span class="af-result-title">Cotización <button type="button" class="af-quote-info-trigger" data-quote-info aria-label="Información de la cotización" aria-expanded="false"><img src="assets/summary-info.svg" width="16" height="16" alt=""></button><span class="af-quote-tooltip" role="tooltip" hidden>Esto es una simulación: no te cobramos ni programamos una recogida.</span></span><strong>${esc(routeLabel)}</strong><span class="af-qcard-summary">${esc(summary)}</span>${toggle}</div>`;
  }
  function cardHTML(kind, interactive = false) {
    const d = S.d, q = S.quote;
    if (kind === 'result' && q) {
      const p = q.p;
      const content = `${esc(d.item.name)}<span class="af-w">${d.item.weightLabel ? esc(d.item.weightLabel) : `${String(d.item.kg).replace('.', ',')} kg.`}</span>`;
      const chevron = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';
      return `<div class="af-card af-quote-card af-quote-result">${quoteCardHead(`${d.route.o} → ${d.route.d}`)}${interactive ? finalServiceCardsHTML() : ''}<div class="af-result-detail"><div class="af-pair af-result-service"><div class="af-f"><span class="af-lbl">Tipo de envío</span><span class="af-strong">${esc(q.svc.name)}</span></div>${interactive ? '' : `<span class="af-chip">${esc(q.svc.days)}</span>`}</div><div class="af-pair af-result-values"><div class="af-f"><span class="af-lbl">Contenido</span><span class="af-val">${content}</span></div><div class="af-f af-r"><span class="af-lbl">Valor declarado</span><span class="af-val">${fmt(d.value)}</span></div></div><div class="af-pair af-result-payment"><span class="af-strong">Pago en casa</span>${interactive ? `<label class="af-toggle-row"><input type="checkbox" role="switch" aria-label="Pago en casa" data-artifact-cod ${d.cod ? 'checked' : ''}></label>` : `<span class="af-strong">${d.cod ? 'Activo' : 'Inactivo'}</span>`}</div><div class="af-fees"${chatFeesOpen ? '' : ' hidden'}><div class="af-pair"><span>Flete</span><span>${fmt(p.flete)}</span></div><div class="af-pair"><span>Seguro</span><span>${fmt(p.seguro)}</span></div>${p.cod ? `<div class="af-pair"><span>Comisión pago en casa</span><span>${fmt(p.cod)}</span></div>` : ''}</div><div class="af-total"><span>Costo aproximado</span><span class="af-total-end"><span class="af-total-value" data-amount="${p.total}"><span class="af-amount-number" aria-hidden="true">${fmt(p.total)}</span><span class="af-amount-sr">${fmt(p.total)}</span></span>${interactive ? `<button type="button" class="af-fees-toggle" data-toggle-fees="chat" aria-expanded="${chatFeesOpen}" aria-label="Ver desglose de costos">${chevron}</button>` : ''}</span></div></div></div>`;
    }
    let h = '<div class="af-card af-quote-card">';
    h += kind === 'result'
      ? `<div class="af-pair"><span class="af-strong">${esc(q.svc.name)}</span><span class="af-chip">${esc(q.svc.days)}</span></div>`
      : '<div class="af-pair"><span class="af-strong">Cotización de envío</span><span class="af-chip">En preparación</span></div>';
    if (d.route) h += `<div class="af-pair"><div class="af-f"><span class="af-lbl">Origen</span><span class="af-val">${esc(d.route.o)}</span></div>${quoteArrow}<div class="af-f af-r"><span class="af-lbl">Destino</span><span class="af-val">${esc(d.route.d)}</span></div></div>`;
    h += `<div class="af-pair"><div class="af-f"><span class="af-lbl">Contenido</span><span class="af-val${d.item ? '' : ' af-pending'}">${d.item ? `${esc(d.item.name)}<span class="af-w">${d.item.weightLabel ? esc(d.item.weightLabel) : `${String(d.item.kg).replace('.', ',')} kg.`}</span>` : 'Por definir'}</span></div><div class="af-f af-r"><span class="af-lbl">Valor declarado</span><span class="af-val${d.value != null ? '' : ' af-pending'}">${d.value != null ? fmt(d.value) : 'Por definir'}</span></div></div>`;
    h += `<div class="af-pair"><span class="af-strong">Pago en casa</span>${interactive ? `<label class="af-toggle-row"><span>${d.cod ? 'Activo' : 'Inactivo'}</span><input type="checkbox" role="switch" aria-label="Pago en casa" data-artifact-cod ${d.cod ? 'checked' : ''}></label>` : `<span class="af-strong${d.cod ? ' af-quote-active' : ''}">${d.cod ? 'Activo' : 'Inactivo'}</span>`}</div>`;
    if (kind === 'result') {
      const p = q.p;
      h += `<div class="af-fees"><div class="af-pair"><span>Flete${d.item.vol > d.item.kg ? ' · ' + String(Math.round(d.item.bill * 10) / 10).replace('.', ',') + ' kg vol.' : ''}</span><span>${fmt(p.flete)}</span></div><div class="af-pair"><span>Seguro</span><span>${fmt(p.seguro)}</span></div>${p.cod ? `<div class="af-pair"><span>Comisión pago en casa</span><span>${fmt(p.cod)}</span></div>` : ''}</div>`;
      h += `<div class="af-total"><span>Costo aproximado</span><span>${fmt(p.total)}</span></div>`;
    } else {
      h += '<div class="af-fees"><div class="af-pair"><span>Flete</span><span class="af-pending">—</span></div><div class="af-pair"><span>Seguro</span><span class="af-pending">—</span></div></div><div class="af-total"><span>Costo aproximado</span><span class="af-pending">Por calcular</span></div>';
    }
    return h + '</div>';
  }
  // Ciudad y departamento por separado: «Medellín» / «Antioquia». Los homónimos llegan como «Ciudad, Departamento».
  function cityParts(value) {
    if (!value) return {name: '', dept: ''};
    const comma = value.indexOf(', ');
    if (comma > 0) return {name: value.slice(0, comma), dept: value.slice(comma + 2)};
    const matches = (window.AntoniaMunicipios || []).filter(city => norm(city.name) === norm(value));
    return {name: value, dept: (matches.find(city => norm(cityRegions[city.name] || '') === norm(city.department)) || matches[0])?.department || ''};
  }
  function routeLineText(route) {
    const o = cityParts(route?.o), d = cityParts(route?.d);
    return o.name && d.name ? `${o.name}${o.dept ? ', ' + o.dept : ''} → ${d.name}${d.dept ? ', ' + d.dept : ''}` : '';
  }
  function paintCity(button, key, value) {
    if (!button) return;
    const {name, dept} = cityParts(value), label = button.querySelector('.af-route-value'), region = button.querySelector('.af-route-dept');
    label.value = name || ''; delete button.dataset.typed;
    region.textContent = dept || 'Escribe o elige'; region.classList.toggle('af-placeholder', !dept);
  }
  function paintRouteLine(card, route) {
    const line = card?.querySelector('[data-route-line]');
    if (line) line.textContent = routeLineText(route);
  }
  function routeCard(route) {
    if (route) return `<div class="af-card af-progress af-quote-card af-route-summary">${quoteCardHead(`${route.o} → ${route.d}`, {collapsible: true, collapsed: true})}</div>`;
    const city = (key, label) => {
      const value = route?.[key] || routeDraft[key];
      const {name, dept} = cityParts(value);
      const content = `<input type="text" class="af-route-value" value="${name ? esc(name) : ''}" placeholder="${label.charAt(0).toUpperCase() + label.slice(1)}" aria-label="Ciudad de ${label.toLowerCase()}" role="combobox" aria-autocomplete="list" aria-haspopup="listbox" aria-expanded="false" autocomplete="off" spellcheck="false" enterkeyhint="search"><span class="af-route-dept${dept ? '' : ' af-placeholder'}">${dept ? esc(dept) : 'Escribe o elige'}</span>`;
      return `<div class="af-route-field af-route-choice" data-route-city="${key}">${content}</div>`;
    };
    const label = routeDraft.o && routeDraft.d ? `${routeDraft.o} → ${routeDraft.d}` : routeDraft.o ? `${routeDraft.o} → Destino` : routeDraft.d ? `Origen → ${routeDraft.d}` : 'Origen → Destino';
    return `<div class="af-card af-progress af-quote-card af-route-card" data-quote-step="1">${quoteCardHead(label, {collapsible: true})}<div class="af-qcard-body"><div class="af-route-fields">${city('o', 'origen')}<button type="button" class="af-route-swap" data-route-swap aria-label="Intercambiar origen y destino"><img src="assets/city-swap.svg" width="16" height="16" alt=""></button>${city('d', 'destino')}</div><p class="af-route-line" data-route-line>${routeLineText(routeDraft)}</p></div></div>`;
  }
  function progressHTML(showControls = false) {
    const d = S.d;
    if (S.step === 2 && d.route) return routeCard(d.route);
    if (S.step === 3 && d.item && !showControls) return `<div class="af-card af-progress af-quote-card"><div class="af-f"><span class="af-lbl">Contenido</span><span class="af-val">${esc(d.item.name)}<span class="af-w">${d.item.weightLabel ? esc(d.item.weightLabel) : `${String(d.item.kg).replace('.', ',')} kg.`}</span></span></div></div>`;
    if ((S.step === 4 && d.value != null) || showControls) {
      const routeLabel = d.route ? `${d.route.o} → ${d.route.d}` : 'Origen → Destino';
      const amount = d.value ?? 50000;
      return `<div class="af-card af-progress af-quote-card af-value-card" data-quote-step="3">${quoteCardHead(routeLabel, {collapsible: true})}<div class="af-qcard-body">
        <form class="af-value-form" data-value-form novalidate>
          <span class="af-value-label">Valor declarado</span>
          <div class="af-value-amount"><span aria-hidden="true">$</span><input type="text" inputmode="numeric" enterkeyhint="send" class="af-value-input" data-declared-input value="${esc(fmt(amount).slice(1))}" aria-label="Valor declarado en pesos colombianos" autocomplete="off"><span class="af-value-currency" aria-hidden="true">COP</span></div>
          <div class="af-value-slider"><input type="range" min="45000" max="2000000" step="5000" value="${amount}" data-declared-range aria-label="Ajustar valor declarado" aria-valuetext="${esc(fmt(amount))} pesos colombianos"><div class="af-value-limits" aria-hidden="true"><span>$45.000</span><span>$2.000.000</span></div></div>
          <p class="af-value-error" data-value-error hidden></p><button type="submit" class="af-value-confirm" data-value-submit>Confirmar valor</button>
        </form></div></div>`;
    }
    return '';
  }
  const PARCEL_SIZES = [
    {id: 'documento', label: 'Documentos', weight: 'Hasta 1 kg', min: 0, max: 1, dims: null, icon: 'assets/rate-document.svg'},
    {id: 'pequeno', label: 'Pequeño', weight: 'Hasta 3 kg', min: 0, max: 3, dims: [30, 15, 16], icon: 'assets/rate-box.svg'},
    {id: 'mediano', label: 'Mediano', weight: '3–10 kg', min: 3, max: 10, dims: [50, 38, 42], icon: 'assets/rate-box.svg'},
    {id: 'grande', label: 'Grande', weight: '10–30 kg', min: 10, max: 30, dims: [164, 100, 20], icon: 'assets/rate-box.svg'}
  ];
  function parcelHTML() {
    const routeLabel = S.d.route ? `${S.d.route.o} → ${S.d.route.d}` : 'Origen → Destino';
    const rows = PARCEL_SIZES.map(size => {
      const weight = size.weight;
      const detail = size.dims ? `${size.dims.join(' × ')} cm` : 'Documentos en general';
      return `<button type="button" class="af-parcel-row" data-parcel-size="${size.id}" aria-pressed="false">${optionSymbol(size.id)}<span class="af-row-copy"><b>${esc(size.label)}</b><span>${esc(detail)}</span></span><span class="af-row-chip is-weight">${esc(weight)}</span></button>`;
    }).join('');
    return `<div class="af-card af-quote-card" data-quote-step="2">${quoteCardHead(routeLabel, {collapsible: true})}<div class="af-qcard-body"><p class="af-qcard-sub">Selecciona el tipo y tamaño de tu envío.</p><div class="af-parcel-list" data-parcel-options aria-label="Tamaño del envío">${rows}</div></div></div>`;
  }
  function finishParcel(item) {
    S.d.item = item; S.step = 3;
    conv.querySelectorAll('[data-parcel-options] button').forEach(button => { button.disabled = true; });
    if (S.d.value != null) return confirmQuoteDetails(S.d.value);
    agent(ask.value, [], [{t: 'quote-controls'}]);
  }
  const pager = n => `<div class="af-pager"><div class="af-dots">${Array.from({length: n}, (_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div><span>1 de ${n}</span></div>`;
  function servicesHTML() {
    const routeLabel = S.d.route ? `${S.d.route.o} → ${S.d.route.d}` : 'Origen → Destino';
    const rows = SERVICES.map((s, i) => `<button type="button" class="af-service-row" data-svc="${i}" aria-pressed="false">${optionSymbol(['express', 'standard', 'parcel', 'cargo', 'economy'][i])}<span class="af-row-copy"><b>${esc(s.name)}</b><span class="af-row-chip is-time">${esc(s.days)}</span></span><span class="af-row-value is-price">${fmt(price(s, S.d).total)}</span></button>`).join('');
    return `<div class="af-card af-quote-card af-service-card" data-quote-step="4">${quoteCardHead(routeLabel, {collapsible: true})}<div class="af-qcard-body"><p class="af-qcard-sub">¿Con qué servicio quieres enviarla?</p><div class="af-service-list" role="group" aria-label="Servicios disponibles">${rows}</div></div></div>`;
  }
  function finalServiceCardsHTML() {
    const pills = SERVICES.map((s, i) => {
      const selected = S.quote?.svc.name === s.name;
      const label = s.days.toLowerCase().replace(/\bdia\b/g, 'día');
      return `<button type="button" class="af-svc-card is-time" data-svc-card="${i}" aria-pressed="${selected}">${optionSymbol(['express', 'standard', 'parcel', 'cargo', 'economy'][i])}<span>${esc(label)}</span></button>`;
    }).join('');
    return `<div class="af-svc-cards" role="group" aria-label="Servicios de envío">${pills}</div>`;
  }
  function changesTagHTML(label = 'Cambios', shuffle = false) {
    const icon = shuffle
      ? '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 3h2.5v2.5M13.5 3l-4 4M2.5 13l4-4M11 13h2.5v-2.5M13.5 13l-4-4M2.5 3l4 4"/></svg>'
      : '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 8.2V3.5a1 1 0 0 1 1-1h4.7a1 1 0 0 1 .7.3l4.3 4.3a1 1 0 0 1 0 1.4l-4.7 4.7a1 1 0 0 1-1.4 0L2.8 8.9a1 1 0 0 1-.3-.7Z"/><circle cx="5.5" cy="5.5" r=".9" fill="currentColor" stroke="none"/></svg>';
    return `<span class="af-changes-tag">${icon}${esc(label)}</span>`;
  }
  function cardChevronButton() {
    return '<span class="af-qcard-summary"></span><button type="button" class="af-qcard-toggle" data-toggle-card aria-expanded="true" aria-label="Desplegar o contraer"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 10l4-4 4 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></button>';
  }
  /* Resumen de flujo: al terminar, el componente grande del flujo (mapa y resumen, cotización o cambio) se acopla al input,
     con su cierre y muesca. En el chat queda una fila simplificada; al tocarla, el componente grande vuelve al input. */
  const SUMMARY = {quote: 'Ver cotización', track: 'Ver envío', change: 'Ver cambio'};
  const txt = (root, sel) => root?.querySelector(sel)?.textContent.trim() || '';
  function summaryBig(kind) {
    return kind === 'track' ? currentCard('.af-trk') : kind === 'quote' ? currentCard('.af-quote-result') : [...conv.querySelectorAll('.af-rcp'), ...dockEl.querySelectorAll('.af-rcp')].at(-1) || null;
  }
  const SUMMARY_TAG = {quote: 'Cotización', track: 'Seguimiento', change: 'Cambios'};
  function summaryMiniHTML(kind, big) {
    let title = '';
    if (kind === 'track') title = txt(big, '.af-live-title') || 'Tu envío';
    else if (kind === 'quote') title = S.d?.route ? `${S.d.route.o} → ${S.d.route.d}` : 'Cotización';
    else title = txt(big, '.af-rcp-change h4') || 'Cambio de tu envío';
    const chevron = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
    // El dato que más importa de cada flujo: el costo en la cotización y el estado en seguimiento y cambios.
    const value = kind === 'quote' ? txt(big, '.af-total-value .af-amount-sr') || txt(big, '.af-total-value') : kind === 'track' ? txt(big, '.af-live-pill') : txt(big, '.af-rcp-status');
    const valueHTML = value ? `<span class="af-sum-mini-value${kind === 'quote' ? ' is-price' : ''}">${kind === 'quote' ? '<span class="af-sr">Costo aproximado: </span>' : ''}${esc(value)}</span>` : '';
    return `<div class="af-card af-quote-card af-sum-card af-sum-mini" data-sum-kind="${kind}"><div class="af-qcard-head"><strong>${esc(title)}</strong>${changesTagHTML(SUMMARY_TAG[kind])}${valueHTML}<button type="button" class="af-sum-mini-cta" aria-label="${SUMMARY[kind]}">${chevron}</button></div></div>`;
  }
  function dockSummary(kind, big = summaryBig(kind)) {
    const turn = big?.closest('.af-turn') || dock.turn;
    if (!big || !turn || !SUMMARY[kind]) return;
    turn.classList.add('has-sum');
    big.dataset.sumKind = kind;
    turn.querySelector(`.af-sum-mini[data-sum-kind="${kind}"]`)?.remove();
    turn.insertAdjacentHTML('beforeend', summaryMiniHTML(kind, big));
    requestAnimationFrame(() => syncChatSpacing());
    openSummary(kind);
  }
  // El resumen grande se abre solo sobre el input (panel del input), cuando el input vuelve a estar disponible.
  function openSummary(kind, tries = 0) {
    const field = document.querySelector('#message');
    if ((field?.disabled || dock.card) && tries < 40) { setTimeout(() => openSummary(kind, tries + 1), 150); return; }
    window.AntoniaSummary?.open(kind);
  }
  document.addEventListener('click', e => {
    const mini = e.target.closest('.af-sum-mini');
    if (!mini) return;
    const kind = mini.dataset.sumKind, turn = mini.closest('.af-turn');
    e.preventDefault();
    openSummary(kind);
  });
  function roleCardHTML() {
    return `<div class="af-card af-quote-card" data-track-card="role"><div class="af-qcard-head"><strong>Medellín → Abejorral</strong>${changesTagHTML('Cambios')}${cardChevronButton()}</div><div class="af-qcard-body"><p class="af-track-card-title">Tipo de usuario</p><div class="af-chips" role="group" aria-label="Selecciona tu rol"><button type="button" class="af-pick" data-role="remitente">Remitente</button><button type="button" class="af-pick" data-role="destinatario">Destinatario</button></div></div></div>`;
  }
  function otpCardHTML() {
    const digits = Array.from({length: 6}, (_, i) => `<input class="af-otp-digit" type="text" inputmode="numeric" autocomplete="${i === 0 ? 'one-time-code' : 'off'}" aria-label="Dígito ${i + 1} de 6" data-otp-digit>`).join('');
    return `<div class="af-card af-quote-card" data-track-card="otp"><div class="af-qcard-head"><strong>Medellín → Abejorral</strong>${changesTagHTML('Cambios')}${cardChevronButton()}</div><div class="af-qcard-body"><p class="af-track-card-title">Código de seguridad OTP</p><form class="af-otp" data-otp-form><div class="af-otp-digits" role="group" aria-label="Código de verificación de 6 dígitos">${digits}</div><p class="af-otp-status" role="status" aria-live="polite" hidden></p><p class="af-otp-error" role="alert" hidden></p></form></div></div>`;
  }
  // Vectores de línea de CAOS disponibles en los recursos del prototipo.
  const optionIcons = Object.fromEntries(['dir', 'ciudad', 'reprog', 'nuevo', 'dest', 'vecino', 'punto', 'tercero', 'factura', 'origen', 'pago', 'valor', 'retener',
    'express', 'standard', 'parcel', 'cargo', 'economy', 'documento', 'pequeno', 'mediano', 'grande'].map(id => [id, `opciones/${id}.svg`]));
  function optionSymbol(name) {
    const icon = optionIcons[name] || optionIcons.parcel;
    return `<span class="af-option-symbol" aria-hidden="true"><i style="--option-icon:url('assets/${icon}')"></i></span>`;
  }
  function optsHTML(rest) {
    const ids = cambiosRol().filter(id => !rest || !agotado(id));
    const roleLabel = rolDe() === 'remitente' ? 'Cambios remitente' : 'Cambios destinatario';
    const rows = ids.map(id => `<button type="button" class="af-change-item" data-opt="${id}"${agotado(id) ? ' disabled' : ''}>
      ${optionSymbol(id)}
      <span class="af-row-copy"><b>${esc(CAMBIOS[id])}</b><span>${esc(DESC[id])}</span></span>
      ${COBRA[id] ? '<span class="af-row-tag is-cost">Con costo</span>' : ''}<span class="af-change-arrow" aria-hidden="true">›</span>
    </button>`).join('');
    return `<div class="af-card af-quote-card" data-track-card="opts"><div class="af-qcard-head"><strong>Medellín → Abejorral</strong>${changesTagHTML(roleLabel, true)}${cardChevronButton()}</div><div class="af-qcard-body"><div class="af-changes-list" role="list">${rows}</div></div></div>`;
  }
  const campos = id => {
    const f = FORMS[id].f.slice();
    if (COBRA[id]) f.push(['note', 'Este cambio tiene costo. Te enviaremos el valor y el enlace de pago por WhatsApp.'], ['dd', 'Medio de pago', COBRA[id]]);
    return f;
  };
  function formOk() {
    const t = S.tr, V = t.vals || {};
    return campos(t.form).every((f, i) => !['in', 'dd', 'ta'].includes(f[0]) || f[3] || String(V[i] || '').trim()) && !!V.tyc;
  }
  /* ======== Formulario sin campos de texto ========
     Lo que se escribe (dirección, nombre, documento, celular, correo…) llega por el campo principal, en un solo mensaje.
     La tarjeta muestra esos datos a medida que llegan; las listas se eligen tocando; los opcionales se pueden omitir. */
  const kindOf = l => /correo/i.test(l) ? 'email' : /celular/i.test(l) ? 'phone' : /documento|nit/i.test(l) ? 'doc' : /^direcci/i.test(l) ? 'addr' : /barrio/i.test(l) ? 'barrio' : /complemento|apartamento o casa/i.test(l) ? 'compl' : /nombre/i.test(l) ? 'name' : /valor/i.test(l) ? 'money' : 'free';
  const textFields = id => campos(id).map((f, i) => ({f, i, kind: kindOf(f[1]), opt: !!f[3]})).filter(x => ['in', 'ta'].includes(x.f[0]));
  const EJEMPLO = {
    dir: 'Carrera 50 # 12-30, barrio Centro, casa 2',
    ciudad: 'Calle 10 # 43-20, barrio El Poblado',
    dest: 'Andrés Gómez, 1020304050, 300 000 0000, andres@correo.com, Calle 10 # 43-20, barrio Laureles',
    vecino: 'Martha Ruiz, 52123456, 300 000 0000, casa 4',
    tercero: 'Juan Pérez, 1020304050, 300 000 0000',
    factura: '1020304050, Camila Rodríguez, camila@correo.com',
    valor: '$25.000',
    reprog: 'Dejar en portería', nuevo: 'Timbrar en el apto 302', origen: 'Ya no lo necesito', retener: 'Estaré de viaje'
  };
  const listar = a => a.length < 2 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1];
  const low = s => s.charAt(0).toLowerCase() + s.slice(1);
  function formBubbleChips(id, fieldIndex) {
    const f = campos(id)[fieldIndex];
    if (!f || f[0] !== 'dd') return '';
    const opts = f[2] || [];
    const cur = String(S.tr?.vals?.[fieldIndex] || '');
    return `<div class="af-bubble-chips" role="group" aria-label="${esc(f[1])}">${opts.map(opt => `<button type="button" class="af-bubble-chip" data-bubble-dd="${fieldIndex}" data-dd-val="${esc(opt)}" aria-pressed="${cur === opt}">${esc(opt)}</button>`).join('')}</div>`;
  }
  function formPrompt(id) {
    const t = S.tr;
    const isDest = t?.role !== 'remitente';
    switch (id) {
      case 'dir':
        return `${isDest ? 'Para cambiar la dirección donde recibirás tu paquete, necesito estos datos:' : 'Para realizar el cambio de tu dirección, necesito que me proporciones los siguientes datos:'}<ul><li>Nueva dirección</li><li>Complemento de dirección${isDest ? ' (opcional)' : ''}</li><li>Barrio</li><li>Tipo de vivienda${isDest ? ' (opcional)' : ''}</li></ul>`;
      case 'ciudad':
        return `${isDest ? 'Para cambiar la ciudad donde recibirás tu paquete, necesito estos datos:' : 'Para cambiar la ciudad de destino, necesito estos datos:'}<ul><li>Nueva ciudad</li><li>Dirección en la nueva ciudad</li><li>Complemento (opcional)</li><li>Barrio</li><li>Tipo de vivienda</li></ul><p style="margin:6px 0 0">Este cambio tiene un costo adicional.</p>`;
      case 'reprog':
        return `¿Qué día quieres recibir el envío?${formBubbleChips(id, 0)}`;
      case 'nuevo': {
        const idx = campos(id).findIndex(f => f[0] === 'dd' && /fecha/i.test(f[1]));
        return `¿Cuándo quieres que intentemos entregar ${isDest ? 'tu paquete ' : ''}de nuevo? Si deseas, también puedes dejar una nota para el repartidor.${idx >= 0 ? formBubbleChips(id, idx) : ''}`;
      }
      case 'dest':
        return 'Para cambiar el destinatario del envío, necesito los datos de la nueva persona:<ul><li>Nombre completo</li><li>Tipo de documento</li><li>Número de documento</li><li>Teléfono de contacto</li><li>Correo electrónico</li><li>Ciudad y dirección de entrega</li></ul>';
      case 'vecino':
        return `${isDest ? 'Para que un vecino reciba tu paquete, necesito:' : 'Para autorizar a un vecino a recibir el paquete, necesito:'}<ul><li>Nombre completo</li><li>Número de documento</li><li>Celular</li><li>Apartamento o casa</li></ul>`;
      case 'punto':
        return '¿En qué ciudad y punto Inter quieres recoger tu paquete? El horario indicado es de lunes a sábado, de 8 a.m. a 6 p.m.';
      case 'tercero':
        return 'Para autorizar a otra persona a recoger el paquete, necesito:<ul><li>Nombre completo</li><li>Tipo de documento</li><li>Número de documento</li><li>Número de celular</li></ul>';
      case 'factura':
        return 'Para modificar la factura electrónica, necesito:<ul><li>Razón social o nombre</li><li>Tipo de documento</li><li>Número de documento o NIT</li><li>Correo electrónico</li></ul>';
      case 'origen': {
        const idx = campos(id).findIndex(f => f[0] === 'dd' && /motivo/i.test(f[1]));
        return `¿Por qué quieres ${isDest ? 'devolver el paquete al remitente' : 'que el paquete vuelva al remitente'}? Si deseas, cuéntame más.${idx >= 0 ? formBubbleChips(id, idx) : ''}`;
      }
      case 'valor':
        return 'El valor actual a cobrar es $0. ¿Cuál es el nuevo valor? Si deseas, también puedes dejar una nota. Este cambio tiene un costo adicional.';
      case 'retener':
        return 'Para retener la entrega, necesito saber:<ul><li>Hasta cuándo deseas retenerla</li><li>Motivo de la retención (opcional)</li></ul><p style="margin:6px 0 0">Este cambio tiene un costo adicional.</p>';
      default: {
        const tf = textFields(id), req = tf.filter(x => !x.opt).map(x => low(x.f[1]));
        return `${esc(FORMS[id].t)}.${req.length ? ` Indícame ${esc(listar(req))}.` : ''}`;
      }
    }
  }
  let formSeq = 0;
  const checkoutIcon = name => {
    const paths = {
      info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>'
    };
    return `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg>`;
  };
  // Hover líquido del botón principal (mismo efecto del cotizador): el brillo sigue al puntero.
  let liquidBtn = null;
  document.addEventListener('pointermove', e => {
    const b = e.target.closest ? e.target.closest('.af-cta, .af-frm-ok, .af-value-confirm') : null;
    if (liquidBtn && liquidBtn !== b) { liquidBtn.style.removeProperty('--mx'); liquidBtn.style.removeProperty('--my'); }
    liquidBtn = b;
    if (!b || b.disabled) return;
    const r = b.getBoundingClientRect();
    b.style.setProperty('--mx', `${Math.max(0, Math.min(100, (e.clientX - r.left) / r.width * 100)).toFixed(1)}%`);
    b.style.setProperty('--my', `${Math.max(0, Math.min(100, (e.clientY - r.top) / r.height * 100)).toFixed(1)}%`);
  }, { passive: true });

  function reprogramCheckout(n, values) {
    const [date, time, note, cost, payment] = campos('reprog');
    const shipment = demoShipments[Math.max(0, [...trackedGuides.keys()].indexOf(S.tr.guia))];
    const current = shipment.current ?? 1;
    const pickButton = (index, option, inner, label = option, cls = 'af-pick') =>
      `<button type="button" class="${cls}" aria-pressed="${values[index] === option}" aria-label="${esc(label)}" data-pick="${index}" data-v="${esc(option)}">${inner}</button>`;
    const dates = date[2].map(option => {
      const [day, number, , month] = option.split(' ');
      return pickButton(0, option, `<strong>${esc(day.slice(0, 3))} ${esc(number)}</strong><span>${esc(month)}</span>`, option, 'af-parcel-row af-rp-day');
    }).join('');
    const timeRows = () => time[2].map(option => {
      const [label, hours] = option.split(' · ');
      const icon = /^Ma/.test(label) ? 'man' : /^Tarde/.test(label) ? 'tar' : 'dia';
      return pickButton(1, option, `<span class="af-option-symbol" aria-hidden="true"><i style="--option-icon:url('assets/franjas/${icon}.svg')"></i></span><span class="af-row-copy"><b>${esc(label)}</b><span>${esc(hours)}</span></span>`, `${label}, ${hours}`, 'af-parcel-row');
    }).join('');
    const pays = payment[2].map(option => pickButton(4, option, esc(option))).join('');
    const section = (title, body, extra = '') => `<section class="af-rp-section"><div class="af-rp-section-head"><h4>${title}</h4>${extra}</div>${body}</section>`;
    return `<form class="af-frm af-checkout af-rp" data-form="reprog" novalidate>
      <header class="af-rp-head"><span class="af-rp-avatar" aria-hidden="true">${optionSymbol('reprog')}</span><div><h3>Reprogramar entrega</h3><p>Elige cuándo quieres recibir tu envío.</p></div></header>
      <div class="af-rp-body">
        <div class="af-rp-form">
          ${section('Día', `<div class="af-rp-dates af-parcel-list" role="group" aria-label="${esc(date[1])}">${dates}</div>`)}
          ${section('Franja horaria', values[0] ? `<div class="af-rp-times af-parcel-list" role="group" aria-label="${esc(time[1])}">${timeRows()}</div>` : '<p class="af-rp-hint">Primero elige el día.</p>')}
          <section class="af-rp-section"><label class="af-rp-field"><span>${esc(note[1])}<small>Opcional</small></span><textarea id="af-note-${n}" data-i="2" rows="2" placeholder="${esc(note[2])}">${esc(values[2] || '')}</textarea></label></section>
        </div>
        <aside class="af-rp-summary" aria-label="Resumen de la solicitud">
          <div class="af-trk-head"><span class="af-active-guide">Guía ${esc(S.tr.guia)}</span><div class="af-trk-title-row"><strong id="af-review-${n}">${esc(shipment.route)}</strong></div><div class="af-track-meta"><span class="af-track-service">${esc(shipment.service)}</span><span class="af-track-dot">·</span><span>${esc(shipment.delivery)}</span><span class="af-track-dot">·</span><span>Con costo</span></div></div>
          <ol class="af-trk-stops" aria-label="Cómo queda tu envío">
            <li class="is-from"><b>${esc(TRACK_STEPS[current].title)}</b><span>Así va hoy.</span>${shipment.dates[current] ? `<small>${esc(shipment.dates[current])}</small>` : ''}</li>
            <li class="is-now" aria-current="step"><b>Nueva entrega</b><span>${esc(values[0] || 'Elige el día')}</span><small>${esc(values[1] || 'Elige la franja horaria')}</small></li>
            <li class="is-to"><b>Entregado</b></li>
          </ol>
          <p class="af-rp-cost" role="note">${esc(cost[1])}</p>
          <div class="af-rp-pay"><span class="af-rp-label">${esc(payment[1])}</span><div class="af-rp-segment" role="group" aria-label="${esc(payment[1])}">${pays}</div></div>
          <div class="af-rp-foot">
            ${formConsent(n, values)}
            <footer class="af-frm-actions"><button type="submit" class="af-frm-ok"${formOk() ? '' : ' disabled'}>Solicitar reprogramación</button><button type="button" class="af-frm-cancel" data-cancel-change>Cancelar cambio</button></footer>
          </div>
        </aside>
      </div>
    </form>`;
  }
  function formConsent(n, values) {
    return `<div class="af-frm-consent"><label class="af-tyc" for="af-f${n}-tyc"><input type="checkbox" id="af-f${n}-tyc" data-i="tyc"${values.tyc ? ' checked' : ''}><span class="af-checkbox-control" aria-hidden="true"></span><span class="af-tyc-copy">Acepto <span class="af-terms-link">términos y condiciones</span></span></label></div>`;
  }
  function formHTML() {
    const t = S.tr, id = t.form, F = FORMS[id], V = t.vals || (t.vals = {}), skip = t.skip || (t.skip = {}), errors = t.errors || (t.errors = {}), n = ++formSeq;
    if (id === 'reprog') return reprogramCheckout(n, V);
    const next = textFields(id).find(x => !x.opt && !String(V[x.i] || '').trim());
    const titles = {dir: 'Cambiar dirección de entrega', ciudad: 'Cambiar ciudad y dirección', reprog: 'Reprogramar entrega', nuevo: 'Solicitar nuevo intento de entrega', dest: 'Cambiar destinatario', vecino: 'Entregar a un vecino', punto: 'Recoger en punto Interrapidísimo', tercero: 'Autorizar entrega en punto Interrapidísimo', factura: 'Modificar factura electrónica', origen: 'Devolver envío al remitente', retener: 'Retener entrega', valor: 'Modificar valor a cobrar'};
    let h = `<form class="af-frm" data-form="${id}" novalidate><header class="af-frm-head"><h3>${esc(titles[id] || CAMBIOS[id] || F.t)}</h3></header><div class="af-frm-fields">`;
    campos(id).forEach((f, i) => {
      const [k, l, a, opt] = f, v = String(V[i] || '').trim();
      if (k === 'h') h += `<div class="af-frm-h">${esc(l)}</div>`;
      else if (k === 'note') h += `<p class="af-frm-note">${esc(l)}</p>`;
      else if (k === 'ro') h += `<div class="af-slot af-ro"><div class="af-slot-t"><span class="af-fl">${esc(l)}</span><span class="af-sv">${esc(a || '—')}</span></div></div>`;
      else if (k === 'dd') {
        const gid = `af-g${n}-${i}`;
        h += `<div class="af-fld"><span class="af-fl" id="${gid}">${esc(l)}${opt ? ' <em>(opcional)</em>' : ''}</span><div class="af-chips" role="radiogroup" aria-labelledby="${gid}">${a.map(o => `<button type="button" class="af-pick" role="radio" aria-checked="${o === v}" data-pick="${i}" data-v="${esc(o)}">${esc(o)}</button>`).join('')}</div></div>`;
      } else {
        const state = errors[i] ? 'is-error' : v ? 'is-done' : skip[i] ? 'is-skip' : next && next.i === i ? 'is-next' : '';
        const shown = errors[i] ? esc(errors[i]) : v ? esc(v) : skip[i] ? 'Omitido' : '—';
        h += `<div class="af-slot ${state}"><div class="af-slot-t"><span class="af-fl">${esc(l)}${opt ? ' <em>(opcional)</em>' : ''}</span><span class="af-sv">${shown}</span></div>${opt && !v && !skip[i] ? `<button type="button" class="af-skip" data-skip="${i}">Omitir</button>` : ''}</div>`;
      }
    });
    return h + `</div>${formConsent(n, V)}<footer class="af-frm-actions"><button type="submit" class="af-frm-ok"${formOk() ? '' : ' disabled'}>Modificar envío</button><button type="button" class="af-frm-cancel" data-cancel-change>Cancelar cambio</button></footer></form>`;
  }
  function refreshForm(frm) {
    const tmp = document.createElement('div'); tmp.innerHTML = formHTML();
    const fresh = tmp.firstElementChild;
    frm.replaceWith(fresh);
    if (PROCESS_REFS.change === frm) PROCESS_REFS.change = fresh;
    return fresh;
  }
  // Interpreta el mensaje del campo principal y llena los datos escritos del cambio.
  const LABEL = {
    email: /^(correo( electr[oó]nico)?|email|e-mail)\s*[:=]?\s*/i, phone: /^(celular|cel\.?|tel[eé]fono|m[oó]vil)\s*[:=]?\s*/i,
    doc: /^(n[uú]mero de documento( o nit)?|documento|c[eé]dula|cc|c\.c\.|nit|doc)\s*[:=]?\s*/i, addr: /^(direcci[oó]n|dir\.?)\s*[:=]\s*/i,
    barrio: /^barrio\s*[:=]?\s*/i, compl: /^complemento\s*[:=]?\s*/i, name: /^(nombre( completo)?|raz[oó]n social)\s*[:=]?\s*/i,
    money: /^(nuevo valor( a cobrar)?|valor)\s*[:=]?\s*/i, free: /^(indicaciones|observaciones|motivo)\s*[:=]?\s*/i
  };
  const VALID = {
    email: v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
    phone: v => /^3\d{9}$/.test(v.replace(/\D/g, '').replace(/^57(?=3\d{9}$)/, '')),
    doc: v => /^\d{5,11}$/.test(v.replace(/[.\s-]/g, '')),
    money: v => /\d{3,}/.test(v.replace(/\D/g, ''))
  };
  const NOMBRE_DATO = {email: 'el correo', phone: 'el celular (10 dígitos)', doc: 'el número de documento', money: 'el valor'};
  function normaliza(kind, v) {
    if (kind === 'phone') { const d = v.replace(/\D/g, '').replace(/^57(?=3\d{9}$)/, ''); return `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}`; }
    if (kind === 'doc') return v.replace(/[.\s-]/g, '');
    if (kind === 'email') return v.replace(/\s+/g, '').toLowerCase();
    if (kind === 'money') return fmt(parseInt(v.replace(/\D/g, ''), 10));
    if (kind === 'name') return v.replace(/\s+/g, ' ').replace(/(^|\s)(\p{L})/gu, (m, s, c) => s + c.toUpperCase());
    return cap(v.replace(/\s+/g, ' '));
  }
  function detectKind(p) {
    const d = p.replace(/\D/g, '');
    if (/@/.test(p)) return 'email';
    if (/^[\d\s+().-]+$/.test(p) && /^(57)?3\d{9}$/.test(d)) return 'phone';
    if (/^\$/.test(p)) return 'money';
    if (/^(calle|cl\.?|carrera|cra\.?|kr\.?|cr\.?|avenida|av\.?|diagonal|dg\.?|transversal|tv\.?|autopista|v[ií]a|km)\b/i.test(p) || /#/.test(p)) return 'addr';
    if (/^(apto\.?|apartamento|torre|casa|interior|int\.?|bloque|piso|local|oficina|edificio)\b/i.test(p)) return 'compl';
    if (/^[\d.\s-]+$/.test(p) && d.length >= 5 && d.length <= 11) return 'doc';
    return null;
  }
  function fillFromText(text) {
    const t = S.tr, V = t.vals, skip = t.skip, tf = textFields(t.form);
    const empty = x => !String(V[x.i] || '').trim();
    const bad = new Set();
    t.errors = t.errors || {};
    const ERROR_COPY = {email: 'Error en correo electrónico', phone: 'Error en número de celular', doc: 'Error en número de identificación', money: 'Error en valor'};
    const put = (x, v) => {
      v = v.trim(); if (!v) return false;
      if (VALID[x.kind] && !VALID[x.kind](v)) {
        bad.add(x.kind); delete V[x.i]; delete skip[x.i]; t.errors[x.i] = ERROR_COPY[x.kind] || `Error en ${low(x.f[1])}`; return false;
      }
      V[x.i] = normaliza(x.kind, v); delete skip[x.i]; delete t.errors[x.i]; return true;
    };
    if (/^omit/i.test(text.trim())) { tf.filter(x => x.opt && empty(x)).forEach(x => { skip[x.i] = true; }); return {bad}; }
    const parts = text.split(/[,;\n]+/).map(s => s.trim()).filter(Boolean);
    const allFields = campos(t.form);
    const matchDdOption = (part, opts) => {
      const np = norm(part);
      if (!np) return null;
      const exact = opts.find(o => norm(o) === np);
      if (exact) return exact;
      if (/^(cc|c\.c\.?|ciudadan[ií]a)$/.test(np)) return opts.find(o => /ciudadan/i.test(o)) || null;
      if (/^(ce|c\.e\.?|extranjer[ií]a)$/.test(np)) return opts.find(o => /extranjer/i.test(o)) || null;
      if (/^(apto|apartamento)$/.test(np)) return opts.find(o => /apartamento/i.test(o)) || null;
      return opts.find(o => {
        const no = norm(o);
        return (np.length >= 3 && no.includes(np)) || (no.length >= 4 && np.includes(no));
      }) || null;
    };
    const labeled = p => Object.values(LABEL).some(re => re.test(p));
    const pendReq = tf.filter(x => !x.opt && empty(x)), pendAll = tf.filter(empty);
    const pendDd = allFields.map((f, i) => ({f, i})).filter(x => x.f[0] === 'dd' && !String(V[x.i] || '').trim());
    // Primero intentar asignar opciones de selección única (chips) presentes en el texto.
    const consumedDdParts = new Set();
    parts.forEach((p, idx) => {
      for (const dd of pendDd) {
        if (String(V[dd.i] || '').trim()) continue;
        const m = matchDdOption(p, dd.f[2] || []);
        if (m) {
          V[dd.i] = m;
          delete t.errors[dd.i];
          consumedDdParts.add(idx);
          break;
        }
      }
    });
    // Si solo falta un dato de texto y no hubo partes múltiples, todo el mensaje restante es ese dato.
    const unconsumedParts = parts.filter((_, idx) => !consumedDdParts.has(idx));
    if (unconsumedParts.length && !unconsumedParts.some(labeled) && (pendReq.length === 1 || (!pendReq.length && pendAll.length === 1))) {
      const x = pendReq[0] || pendAll[0];
      const whole = (x.kind === 'name' || x.kind === 'free' || x.kind === 'addr') && !consumedDdParts.size ? text.trim() : unconsumedParts[0];
      put(x, whole); return {bad};
    }
    const rest = [];
    for (const p of unconsumedParts) {
      let used = false;
      for (const x of tf) {
        const m = p.match(LABEL[x.kind]);
        if (m && p.length > m[0].length) { const cand = tf.filter(y => y.kind === x.kind); const target = cand.find(empty) || cand[0]; put(target, p.slice(m[0].length)); used = true; break; }
      }
      if (used) continue;
      const k = detectKind(p);
      const cand = k ? tf.filter(x => x.kind === k) : [];
      if (cand.length) { put(cand.find(empty) || cand[0], p); continue; }
      rest.push(p);
    }
    // Lo que no tiene etiqueta ni formato reconocible llena primero los datos obligatorios faltantes y luego los opcionales.
    const libres = tf.filter(x => empty(x) && ['name', 'barrio', 'compl', 'free', 'addr'].includes(x.kind)).sort((a, b) => Number(a.opt) - Number(b.opt));
    rest.forEach((p, j) => { if (libres[j]) put(libres[j], p); });
    return {bad};
  }
  async function formReply(text) {
    const t = S.tr, id = t.form;
    const V = t.vals || (t.vals = {});
    if (/^(confirmar|confirmo|listo|modificar|enviar|s[ií]|dale|acepto(\s+y\s+confirmo)?)$/i.test(text.trim())) {
      const missingReq = campos(id).some((f, i) => ['in', 'dd', 'ta'].includes(f[0]) && !f[3] && !String(V[i] || '').trim());
      if (!missingReq) {
        V.tyc = true;
        return doneChange();
      }
    }
    spin(); await wait(900);
    const {bad} = fillFromText(text);
    const tf = textFields(id);
    const faltan = tf.filter(x => !x.opt && !String(V[x.i] || '').trim());
    const listasPend = campos(id).map((f, i) => ({f, i})).filter(x => x.f[0] === 'dd' && !x.f[3] && !String(V[x.i] || '').trim());
    const missingItems = [
      ...faltan.map(x => ({label: x.f[1], dd: false, i: x.i})),
      ...listasPend.map(x => ({label: x.f[1], dd: true, i: x.i}))
    ];
    updateComposerLabel();
    let msg;
    if (id === 'reprog' && missingItems.length) {
      const next = missingItems.find(item => item.dd);
      if (next) {
        const question = next.i === 0 ? '¿Qué día quieres recibir el envío?'
          : next.i === 1 ? '¿En qué franja horaria prefieres recibirlo?'
          : '¿Qué medio de pago prefieres para el cambio? Puedes incluir indicaciones para el mensajero.';
        msg = `${question}${formBubbleChips(id, next.i)}`;
      }
    }
    if (!msg && missingItems.length) {
      const malos = [...bad].map(k => NOMBRE_DATO[k]).filter(Boolean);
      const prefix = malos.length ? `Revisa ${esc(listar(malos))}: el dato no es válido. ` : 'Anotado. ';
      const firstDd = missingItems.find(m => m.dd);
      const chips = firstDd ? formBubbleChips(id, firstDd.i) : '';
      if (missingItems.length === 1) {
        const art = /^(direcci|ciudad|fecha|franja|raz[oó]n)/i.test(missingItems[0].label) ? 'la' : 'el';
        msg = `${prefix}¿Cuál es ${art} ${low(missingItems[0].label)}?${chips}`;
      } else {
        msg = `${prefix}Me faltan estos datos:<ul>${missingItems.map(m => `<li>${esc(m.label)}</li>`).join('')}</ul>${chips}`;
      }
    } else if (!msg && !V.tyc) {
      if (/acepto|t[eé]rminos/i.test(text)) {
        V.tyc = true;
        return doneChange();
      }
      return agent('Listo, ya tengo todos tus datos. Revísalos, acepta los términos y presiona <b>«Modificar envío»</b> (o escribe <b>«confirmar»</b>).', [], [{t: 'form'}]);
    } else if (!msg) {
      return doneChange();
    }
    agentMessage(msg);
  }
  const resumen = (id, V) => campos(id).map((f, i) => f[0] === 'ro' ? [f[1], f[2]] : ['in', 'dd', 'ta'].includes(f[0]) && String(V[i] || '').trim() ? [f[1], V[i]] : null).filter(Boolean);
  // Resumen de un cambio: guía y ruta como en «Sigue tu envío», luego el cambio con su estado y, en gris, el dato nuevo.
  // `before` solo trae los valores anteriores que el prototipo conoce; lo demás se muestra sin comparación.
  const receiptHTML = (id, values = {}, before = {}) => {
    const paid = Boolean(COBRA[id]), route = demoShipments[Math.max(0, [...trackedGuides.keys()].indexOf(S.tr.guia))]?.route;
    let method = '';
    const detail = campos(id).map(([type, label], i) => {
      const value = String(values[i] || '').trim();
      if (label === 'Medio de pago') { method = value; return ''; }
      if (!value || type === 'ro' || type === 'note' || type === 'h') return '';
      const old = before[label] && before[label] !== value ? `<dd class="is-before"><span class="af-sr">Antes: </span><s>${esc(before[label])}</s></dd>` : '';
      return `<div class="${type === 'ta' ? 'is-wide' : ''}"><dt>${esc(label)}</dt>${old}<dd>${esc(value)}</dd></div>`;
    }).join('');
    return `<div class="af-card af-rcp" data-change-guide="${esc(S.tr.guia)}">
      <div class="af-rcp-head">${optionSymbol(id)}<div class="af-rcp-id">
        <span class="af-rcp-top">Guía ${esc(S.tr.guia)}</span>${route ? `<strong class="af-rcp-top">${esc(route)}</strong>` : ''}
        <div class="af-rcp-change"><h4>${esc(CAMBIOS[id])}</h4><span class="af-rcp-status ${paid ? 'is-pay' : 'is-review'}">${paid ? 'Pendiente de pago' : 'En revisión'}</span></div>
      </div></div>
      ${detail ? `<dl class="af-rcp-detail">${detail}</dl>` : ''}
      <p class="af-rcp-next">${paid ? `Te enviaremos por WhatsApp el valor y el enlace para pagar${method ? ` con ${esc(method)}` : ''}.` : 'Te avisaremos por WhatsApp cuando el cambio quede confirmado.'}</p>
    </div>`;
  };
  const alertHTML = html => `<div class="af-alert"><img src="${A}info-circle-20.svg" width="20" height="20" alt=""><p>${html}</p></div>`;
  // Mapa interactivo de ejemplo: aún no hay coordenadas reales de la guía.
  function mapHTML(mini) {
    return `<div class="af-map-wrap"><div class="af-map" data-map role="region" aria-label="Mapa interactivo de una ruta de ejemplo en Medellín"></div></div>`;
  }
  const TRACK_STEPS = [
    {title: 'Admisión', description: 'Recibido en la oficina de origen.'},
    {title: 'Bodega de origen', description: 'En bodega, listo para salir.'},
    {title: 'En tránsito', description: 'El envío viaja hacia su destino.'},
    {title: 'Bodega de destino', description: 'El envío llega a la bodega de destino.'},
    {title: 'En reparto', description: 'El envío sale para su entrega.'},
    {title: 'Entregado', description: 'El envío ha sido entregado.'}
  ];
  const demoShipments = [
    {route: 'Medellín → Abejorral', service: 'Mensajería expresa', delivery: 'Entrega en dirección', payment: 'Sin cobro', dates: ['6 ago · 9:12 a.m.', '6 ago · 2:40 p.m.']},
    {route: 'Envigado → Rionegro', service: 'Mensajería estándar', delivery: 'Entrega en dirección', payment: 'Pago en casa', current: 2, dates: ['7 ago · 8:25 a.m.', '7 ago · 11:10 a.m.', '7 ago · 4:35 p.m.']},
    {route: 'Bello → Medellín', service: 'Mensajería expresa', delivery: 'Recogida en punto Inter', payment: 'Sin cobro', current: 3, dates: ['8 ago · 10:15 a.m.', '8 ago · 12:40 p.m.', '8 ago · 3:20 p.m.', '9 ago · 7:50 a.m.']},
    {route: 'Medellín → Guarne', service: 'Mensajería estándar', delivery: 'Entrega en dirección', payment: 'Sin cobro', current: 4, dates: ['9 ago · 8:05 a.m.', '9 ago · 10:45 a.m.', '9 ago · 5:30 p.m.', '10 ago · 6:55 a.m.', '10 ago · 9:20 a.m.']},
    {route: 'Itagüí → Caldas', service: 'Mensajería expresa', delivery: 'Entrega en dirección', payment: 'Pago en casa', current: 0, dates: ['11 ago · 8:30 a.m.']}
  ];
  function trackStepIndex() {
    return S.est <= 1 ? 0 : S.est === 2 ? 1 : S.est === 3 ? 2 : S.est === 4 ? 3 : S.est === 13 ? 5 : 4;
  }
  const trackedGuides = new Map();
  const maxTrackedGuides = 5;
  let activeTrackedGuide;
  function trackTimeline(shipment, expanded) {
    const current = shipment.current ?? trackStepIndex();
    const last = TRACK_STEPS.length - 1;
    const visible = expanded ? TRACK_STEPS.map((_, i) => i)
      : [...new Set([Math.max(0, current - 1), current, last])];
    return `<ol class="af-trk-stops" aria-label="${expanded ? 'Historial completo del envío' : 'Resumen del seguimiento'}">${visible.map(i => {
      const step = TRACK_STEPS[i];
      const active = i === current;
      const cls = active ? 'is-now' : i < current ? 'is-from' : 'is-to';
      const detail = i <= current || expanded;
      const date = i > current ? 'Pendiente' : shipment.dates[i];
      return `<li class="${cls}"${active ? ' aria-current="step"' : ''}>
        <b>${esc(active && shipment.current == null ? estado()[0] : step.title)}</b>
        ${detail ? `<span>${esc(step.description)}</span>${date ? `<small>${esc(date)}</small>` : ''}` : ''}
      </li>`;
    }).join('')}</ol>`;
  }
  function trackHTML(t = S.tr) {
    const variant = Math.max(0, [...trackedGuides.keys()].indexOf(t.guia));
    const shipment = demoShipments[variant];
    const expanded = Boolean(t.historyExpanded);
    const head = `<div class="af-trk-head"><span class="af-active-guide">Guía ${esc(t.guia)}</span><div class="af-trk-title-row"><strong>${esc(shipment.route)}</strong></div><div class="af-track-meta"><span class="af-track-service">${esc(shipment.service)}</span><span class="af-track-dot">·</span><span>${esc(shipment.delivery)}</span><span class="af-track-dot">·</span><span>${esc(shipment.payment)}</span></div></div>`;
    const guidePicker = trackedGuides.size > 1 && trackedGuides.has(t.guia)
      ? `<div class="af-guide-bar" role="group" aria-label="Guías en seguimiento">${[...trackedGuides.keys()].map(guide => `<button type="button" data-track-guide="${esc(guide)}" aria-pressed="${guide === t.guia}" aria-label="Guía ${esc(guide)}"><i aria-hidden="true"></i><span>Guía ${esc(guide)}</span></button>`).join('')}</div>`
      : '';
    const historyLabel = expanded ? 'Contraer historial' : 'Ver historial completo';
    // Vista principal minimalista y horizontal: ruta, estado actual y progreso. El detalle (mapa, datos e historial) queda al tocar.
    const idx = shipment.current ?? trackStepIndex(), lastIdx = TRACK_STEPS.length - 1, pct = Math.round(idx / lastIdx * 100);
    const [fromCity, toCity] = shipment.route.split(' → ');
    const stateName = shipment.current == null ? estado()[0] : TRACK_STEPS[idx].title;
    const live = `<div class="af-live" style="--p:${pct}%">
        <div class="af-live-top"><strong class="af-live-title">${esc(shipment.route)}</strong><span class="af-live-pill">${esc(stateName)}</span><button type="button" class="af-live-link" data-trk-detail aria-label="Ver detalle del envío">Ver envío<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button></div>
        <div class="af-live-bar" role="progressbar" aria-label="Progreso del envío" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-valuetext="${esc(stateName)}"><i class="af-live-fill"></i><b class="af-live-start"></b><b class="af-live-now"></b><b class="af-live-end"></b></div>
        <div class="af-live-actions"><button type="button" class="af-cta" data-modify>Modificar envío</button></div>
      </div>`;
    return `<div class="af-trk${t.detail ? ' is-detail' : ''}" data-tracking-guide="${esc(t.guia)}" data-route-variant="${variant}"${t.sheetClosed ? ' data-sheet="closed"' : ''}>${mapHTML(false)}${guidePicker}
      <section class="af-trk-panel" aria-label="Detalle de la guía ${esc(t.guia)}">
        <button type="button" class="af-trk-handle" data-trk-handle aria-expanded="${!t.sheetClosed}" aria-label="Mostrar u ocultar el detalle del envío"></button>
        <button type="button" class="af-close-btn af-panel-toggle" data-trk-detail aria-expanded="${Boolean(t.detail)}" aria-label="${t.detail ? 'Ocultar detalle' : 'Ver detalle'}"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19.92 8.95l-6.52 6.52c-.77.77-2.03.77-2.8 0L4.08 8.95"/></svg></button>
        <div class="af-panel-body">${live}
        <div class="af-trk-detail">${head}
        <div class="af-trk-history">
          <button type="button" class="af-trk-history-toggle" data-track-history aria-expanded="${expanded}" aria-label="${historyLabel}" title="${historyLabel}"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 9 7 7 7-7"/></svg></button>
          <div class="af-trk-history-scroll" role="region" tabindex="0" aria-label="Estados del envío">${trackTimeline(shipment, expanded || Boolean(t.detail))}</div>
        </div></div></div>
      </section>
    </div>`;
  }
  function itemHTML(v) {
    switch (v.t) {
      case 'agent': return v.html ? `<div class="af-agent"><div class="af-txt">${v.html}</div></div>` : '';
      case 'card': return progressHTML();
      case 'route-empty': return routeCard(null);
      case 'quote-controls': return progressHTML(true);
      case 'parcel': return parcelHTML();
      case 'role-chips': return roleCardHTML();
      case 'otp': return otpCardHTML();
      case 'result': return cardHTML('result', true);
      case 'services': return servicesHTML();
      case 'opts': return optsHTML(v.rest);
      case 'form': return formHTML();
      case 'receipt': return receiptHTML(v.id, v.values, v.before);
      case 'alert': return alertHTML(v.html);
      case 'track': return trackHTML();
      default: return '';
    }
  }

  // Selector de ciudades CAOS: lista sobre el compositor y hoja de búsqueda en móvil.
  const cityRegions = {'Bogotá':'Cundinamarca', 'Barranquilla':'Atlántico', 'Bucaramanga':'Santander', 'Cali':'Valle del Cauca', 'Cartagena':'Bolívar', 'Medellín':'Antioquia', 'Cúcuta':'Norte de Santander', 'Pereira':'Risaralda', 'Santa Marta':'Magdalena', 'Manizales':'Caldas', 'Barrancabermeja':'Santander', 'Neiva':'Huila', 'Villavicencio':'Meta', 'Ibagué':'Tolima', 'Pasto':'Nariño', 'Abejorral':'Antioquia', 'Aracataca':'Magdalena', 'Tunja':'Boyacá', 'Armenia':'Quindío', 'Popayán':'Cauca', 'Valledupar':'Cesar', 'Montería':'Córdoba', 'Sincelejo':'Sucre', 'Riohacha':'La Guajira', 'Quibdó':'Chocó', 'Florencia':'Caquetá', 'Yopal':'Casanare', 'Mocoa':'Putumayo', 'Leticia':'Amazonas', 'San Andrés':'San Andrés y Providencia', 'Arauca':'Arauca', 'Inírida':'Guainía', 'Mitú':'Vaupés', 'Puerto Carreño':'Vichada', 'San José del Guaviare':'Guaviare', 'Soledad':'Atlántico', 'Soacha':'Cundinamarca', 'Bello':'Antioquia', 'Envigado':'Antioquia', 'Palmira':'Valle del Cauca', 'Buenaventura':'Valle del Cauca', 'Dosquebradas':'Risaralda'};
  // DIVIPOLA conserva municipios homónimos como opciones distintas por departamento.
  const originalCities = Object.keys(cityRegions);
  // Código corto de cada ciudad (el del aeropuerto en las principales; en las demás, las tres primeras letras).
  const cityCodesMain = {'Bogotá':'BOG', 'Medellín':'MDE', 'Cali':'CLO', 'Barranquilla':'BAQ', 'Cartagena':'CTG', 'Bucaramanga':'BGA', 'Cúcuta':'CUC', 'Pereira':'PEI', 'Santa Marta':'SMR', 'Manizales':'MZL', 'Barrancabermeja':'EJA', 'Neiva':'NVA', 'Villavicencio':'VVC', 'Ibagué':'IBE', 'Pasto':'PSO', 'Armenia':'AXM', 'Popayán':'PPN', 'Valledupar':'VUP', 'Montería':'MTR', 'Sincelejo':'CZU', 'Riohacha':'RCH', 'Quibdó':'UIB', 'Florencia':'FLA', 'Yopal':'EYP', 'Leticia':'LET', 'San Andrés':'ADZ', 'Arauca':'AUC', 'Tunja':'TUN', 'Mocoa':'MOC'};
  const cityCode = city => (cityRegions[city.name] === city.department && cityCodesMain[city.name]) || norm(city.name).replace(/[^a-z]/g, '').slice(0, 3).toUpperCase();
  const escapeCity = s => s.replace(/[&<>"]/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;'}[c]));
  // Resalta lo buscado dentro del nombre, sin importar tildes ni mayúsculas.
  const markCity = (text, search) => { const at = search ? norm(text).indexOf(search) : -1; return at < 0 ? escapeCity(text) : `${escapeCity(text.slice(0, at))}<mark>${escapeCity(text.slice(at, at + search.length))}</mark>${escapeCity(text.slice(at + search.length))}`; };
  const cityOptions = (window.AntoniaMunicipios || []).slice();
  cityOptions.sort((a, b) => {
    const rank = city => { const index = originalCities.findIndex(n => norm(n) === norm(city.name) && norm(cityRegions[n]) === norm(city.department)); return index < 0 ? originalCities.length : index; };
    return rank(a) - rank(b) || a.name.localeCompare(b.name, 'es') || a.department.localeCompare(b.department, 'es');
  });
  const cityNames = [...new Set([...originalCities, ...cityOptions.map(city => city.name)])];
  const cityCounts = cityOptions.reduce((counts, city) => (counts[norm(city.name)] = (counts[norm(city.name)] || 0) + 1, counts), {});
  let routeDraft = {o: '', d: ''}, cityTrigger = null;
  const cityLayer = document.createElement('div'); cityLayer.className = 'af-city-layer'; cityLayer.hidden = true;
  cityLayer.innerHTML = `<div class="af-city-backdrop"></div><section class="af-city-popup" role="dialog" aria-label="Seleccionar ciudad"><div class="af-city-handle" aria-hidden="true"></div><header class="af-city-head"><div><h2 class="af-city-title">Ciudad de origen</h2><p class="af-city-sub">Escribe el nombre o el código.</p></div><button type="button" class="af-city-close" aria-label="Cerrar"><img src="assets/modal-close.svg" width="24" height="24" alt=""></button></header><label class="af-city-search"><img src="assets/city-search.svg" width="16" height="16" alt=""><input type="search" placeholder="Buscar ciudad" aria-label="Buscar ciudad" autocomplete="off"></label><div class="af-city-options"><div class="af-city-list" role="listbox" aria-label="Ciudades"></div><div class="af-city-scroll" aria-hidden="true"><div class="af-city-thumb"></div></div></div><button type="button" class="af-city-confirm" disabled>Confirmar</button></section>`;
  home.append(cityLayer);
  const cityPopup = cityLayer.querySelector('.af-city-popup'), cityList = cityLayer.querySelector('.af-city-list'), citySearch = cityLayer.querySelector('input');
  const cityTrack = cityLayer.querySelector('.af-city-scroll'), cityThumb = cityLayer.querySelector('.af-city-thumb');
  const cityConfirm = cityLayer.querySelector('.af-city-confirm');
  cityConfirm.addEventListener('click', () => {
    const chosen = cityList.querySelector('.af-city-option[aria-selected="true"]');
    if (!chosen) return;
    chosen.dataset.confirming = '1'; chosen.click();
  });
  let cityClosing = 0, cityPicking = 0;
  // Celular: la hoja se cierra tocando la barrita o arrastrándola hacia abajo.
  const cityHandleZone = cityLayer.querySelector('.af-city-handle');
  let citySheetDrag = null;
  cityPopup.addEventListener('pointerdown', e => {
    if (!matchMedia('(max-width: 600px)').matches || !e.target.closest('.af-city-handle, .af-city-head')) return;
    citySheetDrag = {y: e.clientY, dy: 0, id: e.pointerId}; cityPopup.setPointerCapture(e.pointerId); cityPopup.style.transition = 'none';
  });
  cityPopup.addEventListener('pointermove', e => {
    if (!citySheetDrag || e.pointerId !== citySheetDrag.id) return;
    citySheetDrag.dy = Math.max(0, e.clientY - citySheetDrag.y); cityPopup.style.transform = `translateY(${citySheetDrag.dy}px)`;
  });
  const endSheetDrag = e => {
    if (!citySheetDrag || e.pointerId !== citySheetDrag.id) return;
    const {dy} = citySheetDrag; citySheetDrag = null;
    cityPopup.style.removeProperty('transition'); cityPopup.style.removeProperty('transform');
    if (dy > 80 || (dy < 6 && e.target.closest?.('.af-city-handle'))) closeCityPicker(true);
  };
  cityPopup.addEventListener('pointerup', endSheetDrag); cityPopup.addEventListener('pointercancel', endSheetDrag);
  cityHandleZone.setAttribute('role', 'button'); cityHandleZone.setAttribute('aria-label', 'Cerrar'); cityHandleZone.removeAttribute('aria-hidden');
  function syncCityScroll() {
    const range = cityList.scrollHeight - cityList.clientHeight;
    cityTrack.hidden = range <= 0;
    cityThumb.style.transform = `translateY(${range > 0 ? cityList.scrollTop / range * Math.max(0, cityTrack.clientHeight - cityThumb.offsetHeight) : 0}px)`;
  }
  cityList.addEventListener('scroll', syncCityScroll, {passive: true});
  let cityDrag = null;
  cityThumb.addEventListener('pointerdown', e => { e.preventDefault(); cityDrag = {y: e.clientY, top: cityList.scrollTop}; cityThumb.setPointerCapture(e.pointerId); });
  cityThumb.addEventListener('pointermove', e => { if (cityDrag) cityList.scrollTop = cityDrag.top + (e.clientY - cityDrag.y) * (cityList.scrollHeight - cityList.clientHeight) / Math.max(1, cityTrack.clientHeight - cityThumb.offsetHeight); });
  cityThumb.addEventListener('pointerup', () => { cityDrag = null; });
  cityThumb.addEventListener('lostpointercapture', () => { cityDrag = null; });
  cityTrack.addEventListener('pointerdown', e => { if (e.target === cityTrack) cityList.scrollTop = (e.clientY - cityTrack.getBoundingClientRect().top - cityThumb.offsetHeight / 2) / Math.max(1, cityTrack.clientHeight - cityThumb.offsetHeight) * (cityList.scrollHeight - cityList.clientHeight); });
  function positionCityPopup() {
    if (cityLayer.hidden || matchMedia('(max-width: 600px)').matches) { cityPopup.style.removeProperty('left'); cityPopup.style.removeProperty('top'); cityPopup.style.removeProperty('bottom'); cityPopup.style.removeProperty('width'); return; }
    const card = cityTrigger?.closest('.af-route-card');
    if (card) {
      const rect = (dock.card ? fieldEl : card).getBoundingClientRect();
      const width = Math.min(rect.width, innerWidth - 32);
      const spaceBelow = innerHeight - rect.bottom - 16;
      cityPopup.style.width = `${width}px`;
      cityPopup.style.left = `${Math.max(16, rect.left)}px`;
      if (spaceBelow >= 160) {
        cityPopup.style.top = `${rect.bottom + 8}px`;
        cityPopup.style.bottom = 'auto';
      } else {
        cityPopup.style.top = 'auto';
        cityPopup.style.bottom = `${Math.max(16, innerHeight - rect.top + 8)}px`;
      }
      return;
    }
    const rect = form.getBoundingClientRect(), width = Math.min(rect.width, innerWidth - 32);
    cityPopup.style.width = `${width}px`; cityPopup.style.left = `${Math.max(16, rect.left)}px`;
    cityPopup.style.top = 'auto';
    cityPopup.style.bottom = `${Math.max(16, innerHeight - rect.top + 16)}px`;
  }
  function closeCityPicker(restoreFocus = false) {
    if (!cityLayer.hidden && document.activeElement === citySearch) { citySearch.blur(); window.AntoniaFakeKeyboard?.hide?.(); }
    if (!cityLayer.hidden && matchMedia('(max-width: 600px)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // La hoja baja y el fondo se desvanece antes de ocultarse.
      cityLayer.classList.add('is-closing'); clearTimeout(cityClosing);
      cityClosing = setTimeout(() => { cityLayer.hidden = true; cityLayer.classList.remove('is-closing'); }, 320);
    } else cityLayer.hidden = true;
    if (typeof updateComposerLabel === 'function') updateComposerLabel();
    cityTrigger?.setAttribute('aria-expanded', 'false');
    const closing = cityTrigger, closingInput = closing?.querySelector('.af-route-value');
    closingInput?.setAttribute('aria-expanded', 'false');
    if (closing?.dataset.typed) {
      const key = closing.dataset.routeCity, model = (S.step > 1 && S.d.route) ? S.d.route : routeDraft;
      paintCity(closing, key, model[key]);
    }
    if (restoreFocus && closing?.isConnected && !closingInput) closing.focus({preventScroll: true});
    cityTrigger = null;
  }
  function renderCities() {
    const field = cityTrigger?.querySelector('.af-route-value');
    const mobile = matchMedia('(max-width: 600px)').matches;
    // En desktop se escribe directamente en la mitad (ciudad); en celular, en el buscador de la hoja.
    const search = norm((mobile ? citySearch.value : field ? (cityTrigger.dataset.typed ? field.value : '') : input.value).trim());
    const matches = cityOptions.filter(city => norm(`${city.name}, ${city.department}`).includes(search) || (mobile && search.length <= 3 && norm(cityCode(city)).startsWith(search)));
    cityList.replaceChildren();
    matches.forEach(city => {
      const option = document.createElement('button'); option.type = 'button'; option.className = 'af-city-option'; option.setAttribute('role', 'option');
      const label = `${city.name}, ${city.department}`;
      const selectedCity = cityCounts[norm(city.name)] > 1 ? label : city.name;
      option.setAttribute('aria-selected', String(routeDraft[cityTrigger.dataset.routeCity] === selectedCity));
      option.setAttribute('aria-label', label);
      option.innerHTML = `<span class="af-city-code">${cityCode(city)}</span><span class="af-city-name"><strong>${markCity(city.name, mobile ? search : '')}</strong><small>${escapeCity(city.department)}</small></span><span class="af-city-check" aria-hidden="true"></span>`;
      option.dataset.city = selectedCity;
      option.addEventListener('click', () => {
        if (!cityTrigger) return closeCityPicker();
        // En celular se elige y luego se confirma con el botón de la hoja, sin avanzar solo.
        if (matchMedia('(max-width: 600px)').matches && !option.dataset.confirming) {
          // En celular: se marca con el check y, tras un instante, la hoja baja y el flujo sigue.
          if (cityPicking) return;
          cityList.querySelectorAll('.af-city-option').forEach(o => o.setAttribute('aria-selected', String(o === option)));
          citySearch.blur(); window.AntoniaFakeKeyboard?.hide?.();
          cityPicking = setTimeout(() => { cityPicking = 0; if (option.isConnected && cityTrigger) { option.dataset.confirming = '1'; option.click(); } }, 260);
          return;
        }
        delete option.dataset.confirming;
        const card = cityTrigger.closest('.af-progress'), key = cityTrigger.dataset.routeCity;
        const editingEarlier = S.step > 1;
        const targetRoute = editingEarlier ? {...(S.d.route || routeDraft)} : routeDraft;
        targetRoute[key] = selectedCity;
        if (!editingEarlier) routeDraft[key] = selectedCity;
        updateComposerLabel();
        paintCity(cityTrigger, key, selectedCity); paintRouteLine(card, targetRoute);
        const headRoute = card?.querySelector('.af-qcard-head strong');
        if (headRoute) headRoute.textContent = targetRoute.o && targetRoute.d ? `${targetRoute.o} → ${targetRoute.d}` : targetRoute.o ? `${targetRoute.o} → Destino` : `Origen → ${targetRoute.d}`;
        closeCityPicker(true);
        if (input.value && !matchMedia('(max-width: 600px)').matches) { input.value = ''; input.dispatchEvent(new Event('input', {bubbles: true})); }
        if (editingEarlier) {
          S.d.route = targetRoute;
          routeDraft = {...targetRoute};
          collapseQuoteCard(card);
          recalculateQuoteFromEdit();
        } else if (routeDraft.o && routeDraft.d) {
          const route = {...routeDraft};
          userBubble(`Envío ${route.o} → ${route.d}`); completeRoute(route, card);
        } else {
          paintVivo();
          // Tras elegir el origen, abre el destino con foco para seguir escribiendo (en celular, la persona lo toca).
          const next = dock.card?.querySelector(`[data-route-city="${key === 'o' ? 'd' : 'o'}"]`);
          if (next && !routeDraft[next.dataset.routeCity] && !matchMedia('(max-width: 600px)').matches) setTimeout(() => { if (dock.card && cityLayer.hidden) openCityPicker(next); }, 260);
        }
      });
      cityList.append(option);
    });
    requestAnimationFrame(syncCityScroll);
    if (!matches.length) { const empty = document.createElement('p'); empty.className = 'af-city-empty'; empty.textContent = 'No encontramos esa ciudad.'; cityList.append(empty); }
  }
  function openCityPicker(trigger) {
    if (S.busy) return;
    if (S.step !== 1 && trigger.closest('.af-quote-card')?.classList.contains('is-collapsed')) return;
    if (composerLabel) composerLabel.textContent = `Busca la ciudad de ${trigger.dataset.routeCity === 'o' ? 'origen' : 'destino'}`;
    if (cityTrigger === trigger && !cityLayer.hidden) return closeCityPicker(true);
    closeCityPicker(); cityTrigger = trigger; cityTrigger.setAttribute('aria-expanded', 'true');
    const field = trigger.querySelector('.af-route-value'), mobile = matchMedia('(max-width: 600px)').matches;
    field?.setAttribute('aria-expanded', 'true'); if (field) field.readOnly = mobile;
    delete trigger.dataset.typed;
    clearTimeout(cityClosing); clearTimeout(cityPicking); cityPicking = 0; cityLayer.classList.remove('is-closing');
    cityConfirm.disabled = true; cityConfirm.textContent = `Confirmar ${trigger.dataset.routeCity === 'o' ? 'origen' : 'destino'}`;
    cityLayer.querySelector('.af-city-title').textContent = `Ciudad de ${trigger.dataset.routeCity === 'o' ? 'origen' : 'destino'}`;
    citySearch.value = ''; cityLayer.hidden = false; renderCities(); positionCityPopup();
    if (mobile) citySearch.focus({preventScroll: true});
    else if (field) { field.focus({preventScroll: true}); field.select(); }
    else input.focus({preventScroll: true});
  }
  citySearch.addEventListener('input', renderCities);
  // Escribir directamente en cada mitad: filtra, Enter elige la primera coincidencia, Esc cierra.
  for (const host of [conv, dockEl]) {
    host.addEventListener('input', e => {
      const field = e.target.closest?.('.af-route-value'); if (!field) return;
      const trigger = field.closest('[data-route-city]');
      trigger.dataset.typed = '1';
      if (cityLayer.hidden || cityTrigger !== trigger) openCityPicker(trigger); 
      trigger.dataset.typed = '1'; renderCities(); positionCityPopup();
    });
    host.addEventListener('keydown', e => {
      const field = e.target.closest?.('.af-route-value'); if (!field) return;
      if (e.key === 'Enter') { e.preventDefault(); cityList.querySelector('.af-city-option')?.click(); }
      else if (e.key === 'Escape' && !cityLayer.hidden) { e.preventDefault(); e.stopPropagation(); closeCityPicker(); field.blur(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); cityList.querySelector('.af-city-option')?.focus(); }
    });
  }
  input.addEventListener('input', () => { if (!cityLayer.hidden && !matchMedia('(max-width: 600px)').matches) renderCities(); });
  form.addEventListener('submit', () => { if (!cityLayer.hidden) closeCityPicker(); }, true);
  cityLayer.querySelector('.af-city-backdrop').addEventListener('click', () => closeCityPicker(true));
  cityLayer.querySelector('.af-city-close').addEventListener('click', () => closeCityPicker(true));
  document.addEventListener('pointerdown', e => { if (!cityLayer.hidden && !cityPopup.contains(e.target) && !e.target.closest('[data-route-city]') && !e.composedPath().some(n => n.classList?.contains('fake-kb')) && !form.contains(e.target)) closeCityPicker(); });
  document.addEventListener('keydown', e => {
    if (cityLayer.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); closeCityPicker(true); }
    if (e.key === 'Enter' && e.target === input && !e.shiftKey && !parseRoute(input.value)) {
      const options = cityList.querySelectorAll('[role="option"]');
      if (options.length === 1) { e.preventDefault(); e.stopImmediatePropagation(); options[0].click(); }
    }
  }, true);
  window.addEventListener('resize', positionCityPopup);
  window.visualViewport?.addEventListener('resize', positionCityPopup);

  function collapseQuoteCard(card) {
    if (!card) return;
    const step = Number(card.dataset.quoteStep);
    const routeLabel = S.d.route ? `${S.d.route.o} → ${S.d.route.d}` : (routeDraft.o && routeDraft.d ? `${routeDraft.o} → ${routeDraft.d}` : 'Origen → Destino');
    const headRoute = card.querySelector('.af-qcard-head strong');
    if (headRoute) headRoute.textContent = routeLabel;
    const sumEl = card.querySelector('.af-qcard-summary');
    if (sumEl) {
      if (step === 2 && S.d.item) sumEl.textContent = S.d.item.name;
      else if (step === 3 && S.d.value != null) sumEl.textContent = fmt(S.d.value);
      else if (step === 4 && S.quote) sumEl.textContent = S.quote.svc.name;
      else sumEl.textContent = '';
    }
    card.classList.add('is-collapsed');
    card.querySelector('[data-toggle-card]')?.setAttribute('aria-expanded', 'false');
  }
  function collapseTrackingCard(card, summary = '') {
    if (!card) return;
    const sumEl = card.querySelector('.af-qcard-summary');
    if (sumEl) sumEl.textContent = summary;
    card.classList.add('is-collapsed');
    card.querySelector('[data-toggle-card]')?.setAttribute('aria-expanded', 'false');
  }
  // La cotización y el rastreo viven en el chat: solo la tarjeta vigente se actualiza.
  const currentCard = selector => [...conv.querySelectorAll(`${selector}:not(.is-past)`), ...dockEl.querySelectorAll(`${selector}:not(.is-past)`)].at(-1) || null;
  const trackingCard = guide => [...conv.querySelectorAll('.af-trk[data-tracking-guide]'), ...dockEl.querySelectorAll('.af-trk[data-tracking-guide]')].findLast(card => card.dataset.trackingGuide === guide);
  function retireCards(selector) {
    conv.querySelectorAll(`${selector}:not(.is-past)`).forEach(card => {
      card.classList.add('is-past');
      card.querySelectorAll('button, input').forEach(el => { el.disabled = true; });
    });
  }
  function swapCard(card, html) {
    const tmp = document.createElement('div'); tmp.innerHTML = html;
    const fresh = tmp.firstElementChild;
    card.replaceWith(fresh);
    return fresh;
  }
  // El resumen apunta a las tarjetas del chat, incluso cuando un detalle las vuelve a pintar.
  function publishQuote(show = true) {
    const turn = currentCard('.af-quote-result')?.closest('.af-turn');
    if (!turn || !S.quote) return;
    const getCard = () => turn.querySelector('.af-quote-result');
    window.AntoniaSummary?.set('quote', () => [getCard()], {show, openChat: () => goToSummaryCard(getCard())});
  }
  function publishTrack(show = true) {
    if (!activeTrackedGuide || !trackingCard(activeTrackedGuide)) return;
    window.AntoniaSummary?.set('track', () => [trackingCard(activeTrackedGuide)], {show, openChat: () => {
      const guide = activeTrackedGuide;
      let card = trackingCard(guide);
      if (card?.dataset.sheet === 'closed' && S.tr?.guia === guide && !card.classList.contains('is-past')) {
        S.tr.sheetClosed = false;
        card = refreshTrackCard() || card;
      }
      goToSummaryCard(card);
    }});
  }
  function publishChange() {
    const guide = S.tr.guia;
    const getCards = () => [...conv.querySelectorAll('.af-rcp[data-change-guide]')].filter(card => card.dataset.changeGuide === guide).reverse();
    window.AntoniaSummary?.set('change', getCards, {openChat: () => goToSummaryCard(getCards()[0])});
  }
  function refreshResultCard() {
    const card = currentCard('.af-quote-result');
    if (!card || !S.quote) return null;
    const previousAmount = Number(card.querySelector('[data-amount]')?.dataset.amount);
    const fresh = swapCard(card, cardHTML('result', true));
    if (Number(fresh.querySelector('[data-amount]')?.dataset.amount) !== previousAmount) animateAmount(fresh, previousAmount);
    publishQuote(false);
    if (PROCESS_REFS.quote === card) PROCESS_REFS.quote = fresh;
    return fresh;
  }
  function guideSelectionPosition(card) {
    const bar = card?.querySelector('.af-guide-bar');
    const button = bar?.querySelector('[aria-pressed="true"]');
    if (!button) return null;
    const box = (bar.querySelector('.guide-selection-mark') || button).getBoundingClientRect();
    const track = bar.getBoundingClientRect();
    return {x: box.left - track.left - bar.clientLeft + bar.scrollLeft, width: box.width};
  }
  function animateGuideSelection(card, from) {
    const bar = card?.querySelector('.af-guide-bar');
    const button = bar?.querySelector('[aria-pressed="true"]');
    if (!from || !button || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    bar.querySelector('.guide-selection-mark')?.remove();
    const box = button.getBoundingClientRect(), track = bar.getBoundingClientRect();
    const x = box.left - track.left - bar.clientLeft + bar.scrollLeft;
    if (Math.abs(x - from.x) < 1) return;
    const mark = document.createElement('span');
    mark.className = 'guide-selection-mark';
    mark.setAttribute('aria-hidden', 'true');
    Object.assign(mark.style, {
      left: '0', top: (box.top - track.top - bar.clientTop) + 'px',
      height: box.height + 'px', width: box.width + 'px',
      transform: `translateX(${x}px)`
    });
    bar.append(mark);
    bar.classList.add('is-sliding');
    const animation = mark.animate([
      {transform: `translateX(${from.x}px) scaleX(${from.width / box.width})`, transformOrigin: 'left center'},
      {transform: `translateX(${x}px) scaleX(1)`, transformOrigin: 'left center'}
    ], {duration: 300, easing: 'cubic-bezier(.25, .75, .25, 1)'});
    animation.onfinish = () => { mark.remove(); bar.classList.remove('is-sliding'); };
  }
  window.AntoniaGuideMotion = {capture: guideSelectionPosition, play: animateGuideSelection};
  function refreshTrackCard(tracking = S.tr) {
    const card = currentCard('.af-trk');
    if (!card || !tracking?.guia) return null;
    // El mapa se conserva entre vistas: solo cambia el panel, que anima su altura.
    const map = card.querySelector('.af-map-wrap'), from = card.querySelector('.af-trk-panel')?.offsetHeight;
    const selection = guideSelectionPosition(card);
    const guideScroll = card.querySelector('.af-guide-bar')?.scrollLeft || 0;
    const fresh = swapCard(card, trackHTML(tracking));
    if (map) fresh.querySelector('.af-map-wrap')?.replaceWith(map);
    const guideBar = fresh.querySelector('.af-guide-bar');
    if (guideBar) guideBar.scrollLeft = guideScroll;
    if (card.dataset.trackingGuide !== fresh.dataset.trackingGuide) animateGuideSelection(fresh, selection);
    window.AntoniaTabs?.reveal(guideBar);
    const panel = fresh.querySelector('.af-trk-panel'), to = panel?.offsetHeight;
    const guideChanged = card.dataset.trackingGuide !== fresh.dataset.trackingGuide;
    if (guideChanged || from !== to) map?.querySelector('.af-map')?.dispatchEvent(new Event(guideChanged ? 'antonia:guide' : 'antonia:panel'));
    if (from && to && from !== to && !matchMedia('(prefers-reduced-motion: reduce)').matches) panel.animate([{height: `${from}px`}, {height: `${to}px`}], {duration: 380, easing: 'cubic-bezier(.32, .72, 0, 1)'});
    if (PROCESS_REFS.tracking === card) PROCESS_REFS.tracking = fresh;
    if (PROCESS_REFS.change === card) PROCESS_REFS.change = fresh;
    if (VIVO.card === card) watchCard(fresh);
    return fresh;
  }
  function recalculateQuoteFromEdit() {
    if (S.quote) S.quote.p = price(S.quote.svc, S.d);
    const routeLabel = S.d.route ? `${S.d.route.o} → ${S.d.route.d}` : 'Origen → Destino';
    home.querySelectorAll('.af-quote-card:not([data-track-card]):not(.is-past) .af-qcard-head strong').forEach(el => { el.textContent = routeLabel; });
    conv.querySelectorAll('[data-svc]').forEach(btn => {
      const pEl = btn.querySelector('.af-row-value');
      if (pEl) pEl.textContent = fmt(price(SERVICES[Number(btn.dataset.svc)], S.d).total);
    });
    conv.querySelectorAll('[data-svc-card]').forEach(btn => {
      const pEl = btn.querySelector('.af-svc-card-price');
      if (pEl) pEl.textContent = fmt(price(SERVICES[Number(btn.dataset.svcCard)], S.d).total);
    });
    refreshResultCard();
    paintVivo();
  }
  function syncOtpComposer() {
    // El código se escribe en el propio campo: ya no se oculta en celular.
    home.classList.remove('is-otp-entry');
  }

  function updateComposerLabel() {
    syncOtpComposer();
    if (!composerLabel) return;
    const t = S.tr;
    let prompt = 'Cuéntame qué necesitas';
    if (t?.form) {
      const fields = textFields(t.form);
      const invalid = fields.find(({i}) => t.errors?.[i]);
      const missing = fields.find(({i, opt}) => !opt && !String(t.vals?.[i] || '').trim());
      prompt = invalid ? `Corrige ${low(invalid.f[1])}` : missing ? `Escribe ${low(missing.f[1])}` : (t.vals?.tyc ? 'Revisa y confirma el cambio' : 'Acepta los términos para confirmar');
    } else if (t?.auth === 'role') prompt = '¿Eres remitente o destinatario?';
    // El OTP se ingresa exclusivamente en las casillas del componente dentro del chat.
    else if (t?.auth === 'otp') prompt = 'Cuéntame qué necesitas';
    else if (t?.picking) prompt = '¿Qué cambio quieres realizar?';
    else if (t?.await) prompt = 'Escribe el número de guía';
    else if (S.step === 1) prompt = routeDraft.o ? 'Elige o escribe la ciudad de destino' : 'Escribe origen y destino';
    else if (S.step === 2) prompt = '¿Qué vas a enviar? Indica peso y medidas';
    else if (S.step === 3) prompt = 'Indica el valor declarado';
    else if (S.step === 4) prompt = 'Elige un servicio de envío';
    composerLabel.textContent = prompt;
    input?.setAttribute('aria-label', prompt);
  }
  let programScrollUntil = 0;
  const reduceChatMotion = matchMedia('(prefers-reduced-motion: reduce)');
  function markProgramScroll(ms = 1200) {
    programScrollUntil = Math.max(programScrollUntil, performance.now() + ms);
  }
  function scrollConvTo(top) {
    const target = Math.max(0, top);
    const behavior = reduceChatMotion.matches ? 'auto' : 'smooth';
    markProgramScroll(1200);
    conv.scrollTo({top: target, behavior});
    return target;
  }
  function reveal() { conv.hidden = false; home.classList.add('is-chat'); }
  function frameChatCard(card) {
    const viewport = conv.getBoundingClientRect();
    const top = Math.max(viewport.top, chatTopInset());
    const bottom = Math.min(viewport.bottom, chatObstructionTop()) - 16;
    const box = (card.closest('.af-result-stack') || card).getBoundingClientRect();
    const gap = Math.max(0, (bottom - top - box.height) / 2);
    return scrollConvTo(conv.scrollTop + box.top - top - gap);
  }
  function highlightSummaryCard(card, target) {
    const deadline = performance.now() + 1000;
    function highlight(now) {
      if (document.activeElement !== card || !card.isConnected) return;
      const finalTop = Math.min(target, conv.scrollHeight - conv.clientHeight);
      if (Math.abs(conv.scrollTop - finalTop) > 2 && now < deadline) {
        requestAnimationFrame(highlight);
        return;
      }
      const surface = card.closest('.af-result-stack') || card;
      // Capa propia por encima del contenido: una sombra interna quedaría tapada por el mapa del seguimiento.
      surface.querySelector(':scope > .af-focus-ring')?.remove();
      const ring = document.createElement('i');
      ring.className = 'af-focus-ring';
      ring.setAttribute('aria-hidden', 'true');
      if (getComputedStyle(surface).position === 'static') surface.style.position = 'relative';
      surface.append(ring);
      const frames = reduceChatMotion.matches ? [{opacity: 1}, {opacity: 1}] : [{opacity: 0}, {opacity: 1, offset: .25}, {opacity: 1, offset: .55}, {opacity: 0}];
      const flash = ring.animate?.(frames, {duration: 1400, easing: 'ease-in-out', fill: 'forwards'});
      if (flash) flash.onfinish = () => ring.remove(); else setTimeout(() => ring.remove(), 1400);
    }
    requestAnimationFrame(highlight);
  }
  function goToSummaryCard(card) {
    if (!card || !conv.contains(card)) return;
    if (!home.classList.contains('is-chat')) home.dispatchEvent(new Event('antonia:enter-chat'));
    reveal();
    syncChatSpacing();
    card.tabIndex = -1;
    card.focus({preventScroll: true});
    highlightSummaryCard(card, frameChatCard(card));
  }
  // Si la persona salió al home mientras AntonIA respondía, la respuesta la espera en el chat sin sacarla de donde está.
  const revealReply = () => { if (home.dataset.chatLeft === undefined) reveal(); };
  // Burbuja de usuario con el mismo marcado del home (para acciones con botones).
  function userBubble(text) {
    const message = document.createElement('article');
    message.className = 'message-user';
    const p = document.createElement('p'); p.textContent = text;
    message.append(p); conv.append(message); reveal();
    scrollConvTo(conv.scrollHeight);
  }
  let spinEl = null;
  function spin(text = 'Revisando tu solicitud') {
    S.busy = true;
    spinEl?.remove();
    spinEl = document.createElement('div');
    spinEl.className = 'af-spin';
    spinEl.innerHTML = `<img src="${A}spinner-sm.svg" width="16" height="16" alt=""><span>${esc(text)}</span>`;
    conv.append(spinEl); revealReply();
    scrollConvTo(conv.scrollHeight);
  }
  // Las tarjetas interactivas de turnos anteriores quedan como registro.
  function freeze() {
    conv.querySelectorAll('.af-turn [data-svc], .af-turn [data-opt], .af-turn [data-route-city] input, .af-turn [data-route-swap], .af-turn [data-parcel-size], .af-turn [data-declared-input], .af-turn [data-declared-range], .af-turn [data-value-submit]').forEach(b => { b.disabled = true; });
    conv.querySelectorAll('.af-turn .af-frm').forEach(f => f.querySelectorAll('input, select, textarea, button').forEach(el => { el.disabled = true; }));
  }
  function agentMessage(html) {
    updateComposerLabel();
    spinEl?.remove(); spinEl = null;
    const block = document.createElement('div');
    block.className = 'af-turn';
    block.innerHTML = itemHTML({t: 'agent', html});
    markProgramScroll(1200);
    conv.append(block); revealReply();
    S.busy = false;
    requestAnimationFrame(() => {
      syncChatSpacing();
      const top = conv.scrollTop + block.getBoundingClientRect().top - conv.getBoundingClientRect().top - chatTopInset();
      scrollConvTo(top);
    });
    speak(html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
  }
  function agent(html, pre = [], extra = []) {
    dock.release();
    updateComposerLabel();
    spinEl?.remove(); spinEl = null;
    freeze();
    if ([...pre, ...extra].some(item => ['route-empty', 'parcel', 'quote-controls', 'services', 'result'].includes(item.t))) {
      conv.querySelectorAll('.af-turn .af-quote-card:not(.af-quote-result):not(.is-past)').forEach(collapseQuoteCard);
    }
    const block = document.createElement('div');
    block.className = 'af-turn';
    const docked = [];
    block.innerHTML = [...pre, {t: 'agent', html}, ...extra].map(item => {
      if (item.t === 'quote-controls' || item.t === 'otp' || item.t === 'route-empty') { docked.push(item); return ''; }
      return itemHTML(item);
    }).join('');
    markProgramScroll(1200);
    conv.append(block); revealReply();
    docked.forEach(item => {
      const holder = document.createElement('template'); holder.innerHTML = itemHTML(item).trim();
      dock.mount(holder.content.firstElementChild, block);
    });
    animateAmount(block);
    block.querySelectorAll('[data-quote-range]').forEach(el => el.style.setProperty('--quote-progress', `${100 * (Number(el.value) - Number(el.min)) / (Number(el.max) - Number(el.min))}%`));
    block.querySelectorAll('[data-declared-range]').forEach(updateDeclaredRange);
    block.querySelectorAll('[data-declared-input]').forEach(fitDeclaredInput);
    block.querySelectorAll('.af-car').forEach(setupCarousel);
    syncVivo(block);
    S.busy = false;
    requestAnimationFrame(() => {
      syncChatSpacing();
      const result = block.querySelector(':scope > :is(.af-quote-result, .af-result-stack, .af-trk, .af-rcp, .af-frm[data-form="reprog"])');
      if (result && home.classList.contains('is-chat')) { frameChatCard(result); return; }
      const anchor = block.previousElementSibling?.classList.contains('message-user') ? block.previousElementSibling : block;
      const top = conv.scrollTop + anchor.getBoundingClientRect().top - conv.getBoundingClientRect().top - chatTopInset();
      scrollConvTo(top);
    });
    speak(html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
  }
  function setupCarousel(car) {
    const wrap = car.closest('.af-carw'), dots = [...wrap.querySelectorAll('.af-dots i')], label = wrap.querySelector('.af-pager span');
    const paint = () => {
      const mid = car.scrollLeft + car.clientWidth / 2; let best = 0, bd = 1e9;
      [...car.children].forEach((c, i) => { const d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid); if (d < bd) { bd = d; best = i; } });
      dots.forEach((d, i) => { d.className = i === best ? 'on' : ''; });
      label.textContent = `${best + 1} de ${car.children.length}`;
      if (!car.classList.contains('af-choices')) [...car.children].forEach((c, i) => { c.style.opacity = i === best ? 1 : .55; });
    };
    car.addEventListener('scroll', paint, {passive: true});
    requestAnimationFrame(paint);
  }

  /* ======== Voz: lee la respuesta cuando el mensaje se dictó ======== */
  function speak(plain) {
    if (!S.voiceTurn) return;
    S.voiceTurn = false;
    let ended = false;
    const end = () => { if (ended) return; ended = true; clearTimeout(fallback); document.dispatchEvent(new CustomEvent('genui:ai-response-end')); };
    const fallback = setTimeout(end, 8000);
    if (document.querySelector('#voice-delete.is-sound-muted') || !('speechSynthesis' in window)) { end(); return; }
    try {
      speechSynthesis.cancel();
      const speechText = String(plain || '')
        .replace(/\$\s*(\d{1,3}(?:\.\d{3})+|\d+)/g, (_, num) => {
          const clean = num.replace(/\./g, '');
          return clean === '2000000' ? '2 millones de pesos' : `${clean} pesos`;
        })
        .replace(/\bCOP\b/gi, 'pesos');
      const u = new SpeechSynthesisUtterance(speechText); u.lang = 'es-CO'; u.rate = 1.05;
      const voices = speechSynthesis.getVoices().filter(v => /^es/i.test(v.lang));
      u.voice = voices.find(v => /CO|419|MX|US/.test(v.lang)) || voices[0] || null;
      u.onstart = () => document.dispatchEvent(new CustomEvent('genui:ai-response-start'));
      u.onend = end; u.onerror = end;
      document.dispatchEvent(new CustomEvent('genui:ai-response-start'));
      speechSynthesis.speak(u);
    } catch { end(); }
  }

  /* ======== Lógica de los flujos ======== */
  const ask = {
    route: '¡Claro! Dime la ciudad de origen y destino para empezar la cotización.',
    item: 'Cuéntame más sobre tu envío: ¿qué tipo de paquete es y cuánto pesa aproximadamente?',
    value: 'Perfecto. Ahora dime el valor declarado del contenido del paquete para calcular el seguro.',
    svc: '¿Con qué servicio quieres enviarlo?'
  };
  async function handle(text) {
    if (S.busy) { await wait(300); return handle(text); }
    const t = S.tr;
    if (t && t.form) {
      if (/^cancelar(\s+cambio)?$/i.test(text.trim())) return cancelChangeForm(false);
      return formReply(text);
    }
    if (t && (t.auth === 'role' || t.auth === 'otp')) return otpStep(text);
    if (t && t.picking) { const id = findCambio(text); if (id) return chooseOpt(id, false); }
    if (t && t.guia && /modific|cambi/i.test(text)) return modify(false);
    const g = (text.match(/\d[\d\s]{5,}\d/) || [''])[0].replace(/\s/g, '');
    // Atajo por intención: «cambiar … guía X» va directo a la validación, sin pasar por el rastreo.
    if (/cambi|modific|reprogram|devolver|devoluci|redirig|autoriz/i.test(text) && g.length === 13 && S.step !== 3) {
      const want = findCambio(text), verified = t && t.guia === g && t.auth === 'ok';
      const cleanedText = text.replace(/\b\d{13}\b/g, '').replace(/\b(quiero|necesito|deseo|por favor|cambiar|modificar|el|la|los|las|de|mi|gu[ií]a|env[ií]o|direcci[oó]n|ciudad|destinatario|entrega)\b/gi, ' ').replace(/\s+/g, ' ').trim();
      const extraDetails = cleanedText.length >= 6 && /[,;]|\d|#/.test(cleanedText) ? text : '';
      S.step = 0;
      S.tr = {guia: g, want, wantText: extraDetails, auth: verified ? 'ok' : undefined, role: verified ? t.role : undefined, hechos: verified ? t.hechos : undefined, addr: verified ? t.addr : undefined};
      if (verified && want) { S.tr.want = null; S.tr.wantText = null; return chooseOpt(want, false, extraDetails); }
      return modify(false);
    }
    if (/rastre|gu[ií]a|seguir|sigue|d[oó]nde (est|va)/i.test(text) || (g.length >= 6 && S.step !== 3) || (t && t.await && g)) {
      spin(); await wait(1300);
      if (!g) { S.tr = {await: true}; return agent('Claro. Para seguir tu envío dame el número de guía.'); }
      const explicitGuides = text.match(/(?<!\d)\d{13}(?!\d)/g);
      if (!explicitGuides && g.length !== 13) { S.tr = {await: true}; return agent(`No encontré la guía <b>${esc(g)}</b>. Revisa que tenga 13 dígitos y escríbela de nuevo.`); }
      const guides = [...new Set(explicitGuides || [g])];
      const available = maxTrackedGuides - trackedGuides.size;
      if (guides.filter(guide => !trackedGuides.has(guide)).length > available) {
        return agent('Puedes seguir hasta cinco guías en esta conversación. Selecciona una de las que ya agregaste desde el mapa.');
      }
      for (const guide of guides) {
        if (!trackedGuides.has(guide)) trackedGuides.set(guide, {guia: guide});
      }
      const existing = currentCard('.af-trk');
      activeTrackedGuide = guides[0];
      S.tr = trackedGuides.get(activeTrackedGuide);
      S.step = 0;
      if (existing) {
        spinEl?.remove(); spinEl = null; S.busy = false;
        const card = refreshTrackCard();
        setVivo('rastreo', card);
        updateComposerLabel();
        syncChatSpacing();
        frameChatCard(card);
      } else {
        agent('Aquí tienes el seguimiento de tu envío. ¿Necesitas hacer algún cambio?', [], [{t: 'track'}]);
      }
      publishTrack();
      dockSummary('track');
      return;
    }
    if (S.step === 4) {
      const i = parseServiceIndex(text);
      if (i != null && S.d.route && S.d.item && S.d.value != null) return choose(i, false);
    }
    spin(); await wait(1300);
    respond(text);
  }
  function completeRoute(route) {
    S.d.route = route;
    routeDraft = {...route};
    S.step = 2;
    agent(ask.item, [], [{t: 'parcel'}]);
  }
  function confirmQuoteDetails(value) {
    S.d.value = value;
    S.step = 4;
    agent(ask.svc, [], [{t: 'services'}]);
  }
  function respond(text) {
    const isQuoteIntent = /cotiz|env[ií]o|mand|precio|cu[aá]nto cuesta/i.test(text);
    if (S.step === 0 && isQuoteIntent) { S.tr = null; VIVO.tipo = 'cotizacion'; if (quoteSavedStep && !S.quote) S.step = quoteSavedStep; }
    if (S.step === 0 && !isQuoteIntent) return agent('Puedo ayudarte a <b>cotizar un envío</b> o a <b>rastrear una guía</b>. ¿Qué necesitas?');
    if ((S.step >= 5 || S.quote) && isQuoteIntent) { retireCards('.af-quote-result'); S.d = {}; S.quote = null; S.step = 0; quoteSavedStep = 0; chatFeesOpen = false; }

    const route = parseRoute(text);
    const item = parseItem(text);
    const value = parseValue(text);
    const serviceIndex = parseServiceIndex(text);
    const cod = parseCodDirective(text);
    if (route && S.step === 1) {
      const emptyRoute = [...home.querySelectorAll('.af-progress.af-quote-card')].reverse().find(el => el.querySelector('[data-route-city]'));
      if (emptyRoute) return completeRoute(route, emptyRoute);
    }
    if (route) S.d.route = route;
    if (item) S.d.item = item;
    if (value && (value.v < 45000 || value.v > 2000000)) {
      S.step = 3;
      return [...home.querySelectorAll('.af-value-card')].at(-1) ? agentMessage('El valor declarado debe estar entre $45.000 y $2.000.000. Indica un valor dentro de ese rango.') : agent('El valor declarado debe estar entre $45.000 y $2.000.000. Indica un valor dentro de ese rango.', [], [{t: 'quote-controls'}]);
    }
    if (value) S.d.value = value.v;
    if (cod != null) S.d.cod = cod;
    if (serviceIndex != null) S.d.serviceIndex = serviceIndex;

    if (!S.d.route) {
      S.step = 1; routeDraft = {o: '', d: ''};
      return agent(ask.route, [], [{t: 'route-empty'}]);
    }
    if (!S.d.item) {
      S.step = 2;
      return agent(ask.item, [], [{t: 'parcel'}]);
    }
    conv.querySelectorAll('[data-parcel-options] button').forEach(button => { button.disabled = true; });
    if (S.d.value == null) {
      S.step = 3;
      return [...home.querySelectorAll('.af-value-card')].at(-1)
        ? agentMessage('Indica el valor declarado en pesos (entre $45.000 y $2.000.000).')
        : agent(ask.value, [], [{t: 'quote-controls'}]);
    }
    if (S.d.value < 45000 || S.d.value > 2000000) {
      S.step = 3;
      return [...home.querySelectorAll('.af-value-card')].at(-1) ? agentMessage('El valor declarado debe estar entre $45.000 y $2.000.000. Indica un valor dentro de ese rango.') : agent('El valor declarado debe estar entre $45.000 y $2.000.000. Indica un valor dentro de ese rango.', [], [{t: 'quote-controls'}]);
    }
    if (S.d.serviceIndex == null) {
      const valueInput = [...home.querySelectorAll('[data-declared-input]')].at(-1);
      if (valueInput) { valueInput.value = fmt(S.d.value).slice(1); fitDeclaredInput(valueInput); }
      S.step = 4;
      return agent(ask.svc, [], [{t: 'services'}]);
    }
    S.busy = false;
    return choose(S.d.serviceIndex, false);
  }
  async function choose(i, bubble = true) {
    if (S.busy) return;
    const svc = SERVICES[i], p = price(svc, S.d);
    S.quote = {svc, p};
    if (bubble) userBubble(`${svc.name} · ${fmt(p.total)}`);
    spin('Estamos calculando tu cotización'); await wait(1600);
    S.step = 5;
    retireCards('.af-quote-result');
    agent('Listo, esta es tu cotización. <b>¿Con qué otro servicio quieres que te ayude?</b>', [], [{t: 'result'}]);
    publishQuote();
    dockSummary('quote');
  }
  async function modify(bubble = true) {
    if (S.busy || !S.tr) return;
    closeSheet();
    if (bubble) userBubble('Modificar envío');
    spin(); await wait(1200);
    if (!/1/.test(estado()[1])) return agent(`Tu envío está «${esc(estado()[0])}» y en este estado no es posible hacer cambios. Si necesitas ayuda, llámanos al 601 123456.`);
    S.tr.modifying = true;
    VIVO.tipo = 'rastreo';
    PROCESS_REFS.change = PROCESS_REFS.trackingGuide === S.tr.guia && PROCESS_REFS.tracking?.isConnected ? PROCESS_REFS.tracking : null;
    PROCESS_REFS.changeGuide = PROCESS_REFS.change ? S.tr.guia : null;
    paintVivo();
    if (S.tr.auth === 'ok') {
      if (S.tr.want) {
        const want = S.tr.want, wantText = S.tr.wantText || '';
        S.tr.want = null; S.tr.wantText = null;
        return applyOpt(want, wantText);
      }
      return showOpts();
    }
    S.tr.auth = 'role';
    agent('Con gusto te ayudo. Para continuar, indícame si eres <b>remitente</b> o <b>destinatario</b>:', [], [{t: 'role-chips'}, {t: 'alert', html: 'Por seguridad, solo quien envía o recibe el paquete puede solicitar cambios.'}]);
  }
  function showOpts() {
    S.tr.picking = true;
    agent(`Como ${rolDe()} puedes hacer los siguientes cambios:`, [], [{t: 'opts'}]);
  }
  async function chooseOpt(id, bubble = true, initialText = '') {
    if (S.busy) return;
    conv.querySelectorAll('[data-track-card="opts"]').forEach(card => collapseTrackingCard(card, CAMBIOS[id]));
    if (bubble) userBubble(CAMBIOS[id]);
    spin(); await wait(1100);
    applyOpt(id, initialText);
  }
  function applyOpt(id, initialText = '') {
    const t = S.tr; t.picking = false;
    const more = cambiosRol().length ? [{t: 'opts'}] : [];
    if (!permEstado(id)) { t.picking = true; return agent(`Tu envío está «${esc(estado()[0])}» y en ese estado no es posible «${esc(CAMBIOS[id])}».${more.length ? ' Estos son los cambios que sí puedes hacer:' : ''}`, [], more); }
    if (!cambiosRol().includes(id)) { t.picking = true; return agent(`Como ${rolDe()} no puedes solicitar «${esc(CAMBIOS[id])}». Estos son los cambios disponibles para ti:`, [], more); }
    if (agotado(id)) { t.picking = true; const n = VECES[rolDe()][id]; return agent(`Ya usaste ${n === 1 ? 'la única vez' : 'las ' + n + ' veces'} que puedes solicitar «${esc(CAMBIOS[id])}» en esta guía.`, [], more); }
    if (id === 'pago' && !COBRO) { t.picking = true; return agent('Este envío no tiene cobro. No hay ningún valor pendiente por pagar en esta guía.', [], [{t: 'opts'}]); }
    t.form = id; t.vals = {}; t.skip = {}; t.errors = {};
    if (initialText) fillFromText(initialText);
    const V = t.vals;
    const missingReq = campos(id).some((f, i) => ['in', 'dd', 'ta'].includes(f[0]) && !f[3] && !String(V[i] || '').trim());
    if (initialText && !missingReq) {
      agent('Anoté tus datos. Revísalos, acepta los términos y presiona <b>«Modificar envío»</b> (o escribe <b>«confirmar»</b>).', [], [{t: 'form'}]);
      return;
    }
    agent(formPrompt(id), [], missingReq ? [] : [{t: 'form'}]);
  }
  async function otpStep(text) {
    const t = S.tr;
    if (t.auth === 'role') {
      spin(); await wait(1200);
      if (!/remit|destinat/i.test(text)) return agent('Necesito saber si eres <b>remitente</b> o <b>destinatario</b> para continuar.', [], [{t: 'role-chips'}, {t: 'alert', html: 'Por seguridad, solo quien envía o recibe el paquete puede solicitar cambios.'}]);
      conv.querySelectorAll('[data-role]').forEach(button => { button.disabled = true; });
      t.role = /remit/i.test(text) ? 'remitente' : 'destinatario';
      conv.querySelectorAll('[data-track-card="role"]').forEach(card => collapseTrackingCard(card, t.role === 'remitente' ? 'Remitente' : 'Destinatario'));
      t.auth = 'otp'; t.tries = 3;
      return agent('Enviamos un código de 6 dígitos al 314 *** **45.', [], [{t: 'otp'}, {t: 'alert', html: 'Si ya no usas este celular ni este correo, puedes llamarnos al 601 123456.'}]);
    }
    const code = (text.match(/\d[\d\s]{4,}\d/) || [''])[0].replace(/\s/g, '');
    // Feedback de confirmación: verificando → verificado (o error) antes de seguir.
    const otpForm = [...home.querySelectorAll('[data-otp-form]')].at(-1), otpStatus = otpForm?.querySelector('.af-otp-status');
    const setOtpState = (state, message) => {
      if (!otpForm) return;
      otpForm.classList.remove('is-verifying', 'is-verified'); if (state) otpForm.classList.add(`is-${state}`);
      otpStatus.hidden = !message; otpStatus.textContent = message || '';
    };
    if (otpForm && code.length === 6) {
      otpForm.querySelectorAll('[data-otp-digit]').forEach(input => { input.disabled = true; });
      setOtpState('verifying', 'Verificando código…'); await wait(900);
    }
    if (code === '123456') {
      setOtpState('verified', 'Código verificado'); await wait(1000);
      home.querySelectorAll('[data-otp-form]').forEach(form => form.querySelectorAll('input, button').forEach(el => { el.disabled = true; }));
      dock.release();
      conv.querySelectorAll('[data-track-card="otp"]').forEach(card => collapseTrackingCard(card, 'Verificado'));
      t.auth = 'ok';
      if (t.want) {
        const want = t.want, wantText = t.wantText || '';
        t.want = null; t.wantText = null;
        return applyOpt(want, wantText);
      }
      return showOpts();
    }
    t.tries--;
    const otp = [...home.querySelectorAll('[data-otp-form]')].at(-1);
    if (!otp) { S.busy = false; return; }
    const digits = [...otp.querySelectorAll('[data-otp-digit]')], error = otp.querySelector('.af-otp-error');
    S.busy = true;
    setOtpState(null, ''); otp.classList.add('is-error');
    digits.forEach(input => { input.disabled = true; input.setAttribute('aria-invalid', 'true'); });
    error.hidden = false;
    error.textContent = t.tries <= 0 ? 'Superaste el número de intentos. Vuelve a intentarlo más tarde o llámanos al 601 123456.' : `${code.length === 6 ? 'El código no coincide.' : 'El código tiene 6 dígitos.'} Te ${t.tries === 1 ? 'queda 1 intento' : 'quedan ' + t.tries + ' intentos'}.`;
    if (t.tries <= 0) { t.auth = 'none'; S.busy = false; syncOtpComposer(); dock.release(); return; }
    await wait(1500);
    if (S.tr !== t || t.auth !== 'otp') { S.busy = false; return; }
    digits.forEach(input => { input.value = ''; input.disabled = false; input.removeAttribute('aria-invalid'); });
    otp.classList.remove('is-error'); error.hidden = true;
    S.busy = false; digits[0].focus({preventScroll: true});
  }

  window.matchMedia('(max-width: 760px)').addEventListener?.('change', syncOtpComposer);
  function cancelChangeForm(bubble = true) {
    const t = S.tr;
    if (!t?.form) return;
    if (bubble) userBubble('Cancelar cambio');
    t.form = null; t.vals = null; t.skip = null; t.errors = null; t.picking = true;
    agent('Cancelaste este cambio. Puedes elegir otra opción para tu envío.', [], [{t: 'opts'}]);
  }
  async function doneChange() {
    const t = S.tr, id = t.form, V = t.vals, F = FORMS[id];
    const H = t.hechos || (t.hechos = {}); H[id] = (H[id] || 0) + 1;
    const val = l => { const i = F.f.findIndex(f => f[1] === l); return i < 0 ? '' : String(V[i] || '').trim(); };
    // Valores anteriores conocidos, antes de sobrescribirlos.
    const shipment = demoShipments[Math.max(0, [...trackedGuides.keys()].indexOf(t.guia))];
    const before = {
      dir: {'Dirección': t.addr}, ciudad: {Ciudad: shipment?.route.split('→')[1]?.trim(), 'Dirección': t.addr},
      punto: {'Punto Inter': shipment?.delivery}, valor: {'Nuevo valor a cobrar': F.f.find(f => f[1] === 'Valor actual')?.[2]}
    }[id] || {};
    if (id === 'dir') t.addr = [val('Dirección'), val('Complemento de la dirección'), val('Barrio') && 'Barrio ' + val('Barrio')].filter(Boolean).join(', ') + ', Abejorral';
    if (id === 'ciudad') t.addr = [val('Dirección'), val('Barrio') && 'Barrio ' + val('Barrio')].filter(Boolean).join(', ') + ', ' + val('Ciudad');
    t.form = null; t.vals = null; t.errors = null; t.changeDone = true;
    const rest = cambiosRol().filter(x => !agotado(x));
    t.picking = rest.length > 0;
    spin(); await wait(1200);
    const msg = t.role === 'remitente' ? 'Le avisaremos al destinatario y te confirmaremos por WhatsApp cuando el cambio quede aplicado.' : 'Te avisaremos por WhatsApp apenas el cambio quede confirmado. También le avisaremos al remitente.';
    agent(`<b>¡Listo, recibimos tu solicitud!</b> ${msg}`, [], [{t: 'receipt', id, values: {...V}, before}, ...(rest.length ? [{t: 'agent', html: '¿Quieres hacer otro cambio? Puedes ajustar otros datos de tu guía:'}, {t: 'opts', rest: true}] : [])]);
    if (currentCard('.af-trk')) publishTrack(false);
    publishChange();
    dockSummary('change');
  }

  /* ======== Tu envío · en vivo ========
     Espejo de la última tarjeta clave del chat (rastreo o cotización).
     Web (≥1180 px): panel fijo a la derecha. Celular: pastilla sobre el campo de texto que abre una hoja. */
  const vivoEl = document.createElement('aside');
  vivoEl.className = 'af-vivo'; vivoEl.setAttribute('aria-label', 'Tu envío: datos en vivo');
  vivoEl.innerHTML = '<p class="af-vivo-h"><span>Tu envío · en vivo</span><button type="button" class="af-vivo-ir">Ver en el chat</button><button type="button" class="af-vivo-min" aria-expanded="true" aria-label="Minimizar"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 15l6-6 6 6"/></svg></button></p><div class="af-vivo-c"></div>';
  vivoEl.querySelector('.af-vivo-min').addEventListener('click', e => {
    const min = vivoEl.classList.toggle('min');
    e.currentTarget.setAttribute('aria-expanded', String(!min));
    e.currentTarget.setAttribute('aria-label', min ? 'Mostrar' : 'Minimizar');
  });
  const siteHeader = document.querySelector('.site-header');
  const headerProcess = siteHeader?.querySelector('.header-process');
  let quoteSavedStep = 0;

  const pinEl = document.createElement('button');
  pinEl.type = 'button'; pinEl.className = 'af-pin';
  pinEl.setAttribute('aria-controls', 'af-process-menu'); pinEl.setAttribute('aria-expanded', 'false'); pinEl.setAttribute('aria-haspopup', 'menu');
  pinEl.innerHTML = '<span class="af-pin-dot" aria-hidden="true"></span><span class="af-pin-t"></span><span class="af-pin-processes" hidden>Procesos <b data-process-count></b></span><svg class="af-pin-ch" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 15l6-6 6 6"/></svg>';
  const processMenu = document.createElement('div');
  processMenu.id = 'af-process-menu'; processMenu.className = 'af-process-menu'; processMenu.setAttribute('role', 'menu'); processMenu.setAttribute('aria-label', 'Procesos activos');
  const vsheet = document.createElement('div');
  vsheet.className = 'af-sheet af-vs'; vsheet.setAttribute('role', 'dialog'); vsheet.setAttribute('aria-modal', 'true'); vsheet.setAttribute('aria-labelledby', 'af-vs-t');
  vsheet.innerHTML = `<div class="af-asa"></div><div class="af-vs-top"><p class="af-cf-t" id="af-vs-t">Tu envío</p><button type="button" class="af-vs-x" aria-label="Cerrar"><img src="${A}close-24.svg" width="24" height="24" alt=""></button></div><div class="af-vs-c"></div><div class="af-cf-b"><button type="button" class="af-cf-ed af-vs-ir">Ver en el chat</button></div>`;
  document.body.append(vivoEl, pinEl, processMenu, vsheet);
  const VIVO = {tipo: null, card: null, obs: null, seen: false};
  const PROCESS_REFS = {quote: null, tracking: null, trackingGuide: null, change: null, changeGuide: null};
  let processMenuOpen = false;
  function vivoCardHTML() {
    if (VIVO.tipo === 'cotizacion' && S.d.route) {
      return cardHTML(S.quote ? 'result' : 'summary', true).replace('class="af-card af-quote-card', 'class="af-card af-quote-card af-vcard');
    }
    const t = S.tr; if (!t || !t.guia) return '';
    const est = t.addr ? 'Cambio de dirección solicitado' : estado()[0];
    return `<div class="af-card af-vcard"><div class="af-pair"><span class="af-sub">Rastreo de envíos</span><span class="af-v-route">Medellín${arrow}Abejorral</span></div><p class="af-sub">Guía ${esc(t.guia)}</p><p class="af-v-est">${esc(est)}</p><p class="af-v-l">Mensajería expresa · Entrega en dirección ・ Sin cobro</p>${t.addr ? `<p class="af-v-l">Destino: <b>${esc(t.addr)}</b></p>` : ''}<div class="af-vmap">${mapHTML(true)}</div></div>`;
  }
  function quoteStage() {
    if (!S.d.route) return 'Origen y destino';
    if (!S.d.item) return 'Tipo y peso';
    if (S.d.value == null) return 'Valor declarado';
    return S.quote ? 'Cotización lista' : 'Servicio';
  }
  function changeStage() {
    const t = S.tr;
    if (t?.auth === 'role') return 'Verifica identidad';
    if (t?.auth === 'otp') return 'Verifica código';
    if (t?.form) return CAMBIOS[t.form] || 'Completa los datos';
    if (t?.picking) return 'Elige el cambio';
    return 'En proceso';
  }
  function processItems() {
    const items = [];
    if ((S.step > 0 || quoteSavedStep > 0) && !S.quote && currentCard('.af-quote-card:not([data-track-card])')) {
      items.push({id: 'quote', title: 'Cotización', detail: S.d.route ? `${S.d.route.o} → ${S.d.route.d} · ${quoteStage()}` : 'Origen y destino', card: currentCard('.af-quote-card:not([data-track-card])')});
    }
    const t = S.tr;
    if (t?.guia && !t.modifying && PROCESS_REFS.trackingGuide === t.guia && PROCESS_REFS.tracking?.isConnected) {
      items.push({id: 'tracking', title: 'Seguimiento', detail: `Guía ${t.guia} · ${estado()[0]}`, card: PROCESS_REFS.tracking});
    }
    if (t?.guia && t.modifying && !t.changeDone) {
      const card = PROCESS_REFS.changeGuide === t.guia && PROCESS_REFS.change?.isConnected
        ? PROCESS_REFS.change
        : PROCESS_REFS.trackingGuide === t.guia && PROCESS_REFS.tracking?.isConnected ? PROCESS_REFS.tracking : null;
      if (card?.isConnected) items.push({id: 'change', title: 'Cambio de envío', detail: `Guía ${t.guia} · ${changeStage()}`, card});
    }
    return items;
  }
  function closeProcessMenu() {
    processMenuOpen = false;
    processMenu.classList.remove('open');
    pinEl.setAttribute('aria-expanded', 'false');
    headerProcess?.setAttribute('aria-expanded', 'false');
  }
  function refreshProcessMenu() {
    const items = processItems();
    const tag = pinEl.querySelector('.af-pin-processes');
    tag.hidden = items.length < 2;
    tag.querySelector('[data-process-count]').textContent = String(items.length);
    if (headerProcess) {
      const count = headerProcess.querySelector('.header-process-count');
      count.hidden = items.length < 2;
      count.textContent = String(items.length);
      headerProcess.setAttribute('aria-expanded', String(processMenuOpen && items.length > 1));
    }
    processMenu.innerHTML = items.map((item, index) => `<button type="button" class="af-process-option" role="menuitem" data-process-index="${index}"><span class="af-process-dot" aria-hidden="true"></span><span class="af-process-copy"><b>${esc(item.title)}</b><small>${esc(item.detail)}</small></span><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></button>`).join('');
    if (items.length < 2) closeProcessMenu();
    processMenu.classList.toggle('open', processMenuOpen && items.length > 1);
    pinEl.setAttribute('aria-expanded', String(processMenuOpen && items.length > 1));
  }
  function pinText() {
    if (VIVO.tipo === 'cotizacion') {
      const route = S.d.route ? `${esc(S.d.route.o)} → ${esc(S.d.route.d)}` : 'Origen y destino';
      if (S.step >= 5 && S.quote) return `Cotización <span class="af-pin-k">· ${route} · </span>${fmt(S.quote.p.total)}`;
      return `Cotización <span class="af-pin-k">· ${route} · En proceso · ${quoteStage()}</span>`;
    }
    const t = S.tr; if (!t || !t.guia) return '';
    if (t.modifying) return `Cambio de envío <span class="af-pin-k">· Guía ${esc(t.guia)} · ${t.changeDone ? 'Solicitud recibida' : `En proceso · ${changeStage()}`}</span>`;
    const currentState = t.addr ? 'Cambio de dirección solicitado' : estado()[0];
    const finished = /entregamos|devuelto|anulado/i.test(currentState);
    return `Seguimiento <span class="af-pin-k">· Guía ${esc(t.guia)} · ${finished ? '' : 'En proceso · '}${esc(currentState)}</span>`;
  }
  // El header no cambia durante los flujos: los resultados se muestran solo en el chat.
  function paintIsland() {
    if (VIVO.tipo === 'cotizacion' && S.step > 0 && home.classList.contains('is-chat')) quoteSavedStep = S.step;
    if (headerProcess) headerProcess.hidden = true;
  }
  function paintVivo() {
    vivoEl.querySelector('.af-vivo-c').innerHTML = vivoCardHTML();
    pinEl.querySelector('.af-pin-t').innerHTML = pinText();
    pinEl.classList.toggle('is-quote', VIVO.tipo === 'cotizacion');
    pinEl.setAttribute('aria-label', 'Tu envío: ver detalle');
    refreshProcessMenu();
    paintIsland();
    if (vsheet.classList.contains('open')) vsheet.querySelector('.af-vs-c').innerHTML = vivoCardHTML();
  }
  function watchCard(card) {
    VIVO.card = card;
    VIVO.obs?.disconnect();
    if (!card) return;
    VIVO.obs = new IntersectionObserver(([en]) => {
      if (en.isIntersecting) VIVO.seen = true;
      pinEl.classList.toggle('visible', VIVO.tipo !== 'cotizacion' && !en.isIntersecting);
      placePin();
    }, {threshold: .2});
    VIVO.obs.observe(card);
  }
  function setVivo(tipo, card) {
    VIVO.tipo = tipo; VIVO.seen = false;
    if (tipo === 'cotizacion') PROCESS_REFS.quote = card;
    if (tipo === 'rastreo') { PROCESS_REFS.tracking = card; PROCESS_REFS.trackingGuide = S.tr?.guia || null; }
    document.body.classList.add('af-vivo-on');
    paintVivo(); watchCard(card);
    pinEl.classList.remove('visible');
    placePin();
  }
  function sinVivo() {
    VIVO.tipo = null; VIVO.card = null; VIVO.obs?.disconnect();
    PROCESS_REFS.quote = PROCESS_REFS.tracking = PROCESS_REFS.change = PROCESS_REFS.trackingGuide = PROCESS_REFS.changeGuide = null;
    closeProcessMenu(); processMenu.innerHTML = '';
    document.body.classList.remove('af-vivo-on'); pinEl.classList.remove('visible');
    vivoEl.querySelector('.af-vivo-c').innerHTML = '';
    paintIsland();
  }
  function irAlVivo(card = VIVO.card) {
    closeVSheet();
    closeProcessMenu();
    card?.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center'});
  }
  // La pastilla va justo encima del campo de texto cuando este se ve; si no, al pie de la pantalla.
  function placePin() {
    if (!VIVO.tipo) return;
    const top = form.getBoundingClientRect().top, vh = window.innerHeight;
    pinEl.style.bottom = (top < vh ? Math.max(16, vh - top + 8) : 16) + 'px';
    const pinRect = pinEl.getBoundingClientRect();
    processMenu.style.top = 'auto';
    processMenu.style.bottom = `${Math.max(16, vh - pinRect.top + 8)}px`;
  }
  function chatObstructionTop() {
    const interaction = document.querySelector('#home.is-chat > .interaction');
    if (!interaction) return window.innerHeight;
    let top = interaction.getBoundingClientRect().top;
    if (getComputedStyle(pinEl).display !== 'none') top = Math.min(top, pinEl.getBoundingClientRect().top);
    if (processMenuOpen) top = Math.min(top, processMenu.getBoundingClientRect().top);
    return top;
  }
  function chatTopInset() {
    return siteHeader ? siteHeader.getBoundingClientRect().bottom + 72 : 152;
  }
  function syncChatSpacing() {
    // El resumen se abre sobre la conversación: no debe mover el scroll.
    if (!home.classList.contains('is-chat') || document.querySelector('#message-field.is-summary')) return;
    placePin();
    const atBottom = conv.scrollHeight - conv.clientHeight - conv.scrollTop <= 4;
    const verticalGap = Math.max(40, Math.round(window.innerHeight * .25));
    const minRunway = conv.children.length ? Math.max(0, Math.ceil(conv.clientHeight - 220), chatTopInset()) : 0;
    const bottomSpace = Math.max(verticalGap, minRunway, Math.ceil(conv.getBoundingClientRect().bottom - chatObstructionTop() + verticalGap));
    const next = `${bottomSpace}px`;
    if (conv.style.getPropertyValue('--chat-bottom-space') === next) return;
    conv.style.setProperty('--chat-bottom-space', next);
    if (atBottom) {
      markProgramScroll(700);
      conv.scrollTop = conv.scrollHeight;
    }
  }
  function openVSheet() {
    if (!VIVO.tipo) return;
    vsheet.querySelector('.af-vs-c').innerHTML = vivoCardHTML();
    scrim.classList.add('open'); vsheet.classList.add('open');
    vsheet.querySelector('.af-vs-x').focus({preventScroll: true});
  }
  function closeVSheet() { vsheet.classList.remove('open'); if (!sheet.classList.contains('open')) scrim.classList.remove('open'); }
  function updateArtifactPayment(event) {
    if (!event.target.matches('[data-artifact-cod]')) return;
    const fromChat = conv.contains(event.target);
    S.d.cod = event.target.checked;
    if (S.quote) S.quote.p = price(S.quote.svc, S.d);
    conv.querySelectorAll('[data-svc]').forEach(button => {
      const amount = button.querySelector('.af-p');
      if (amount) amount.textContent = fmt(price(SERVICES[Number(button.dataset.svc)], S.d).total);
    });
    const chatCard = refreshResultCard();
    // La fila simplificada del chat muestra el mismo costo que el resumen.
    if (S.quote) conv.querySelectorAll('.af-sum-mini[data-sum-kind="quote"] .af-sum-mini-value').forEach(value => { value.innerHTML = `<span class="af-sr">Costo aproximado: </span>${esc(fmt(S.quote.p.total))}`; });
    const fromSheet = !!event.target.closest('.af-vs');
    paintVivo();
    ((fromChat && chatCard) || (fromSheet ? vsheet : vivoEl)).querySelector('[data-artifact-cod]')?.focus({preventScroll: true});
  }
  conv.addEventListener('change', updateArtifactPayment);
  vivoEl.addEventListener('change', updateArtifactPayment);
  vsheet.addEventListener('change', updateArtifactPayment);
  // El resumen del input es una copia de la tarjeta: su toggle de pago en casa actualiza la cotización y vuelve a quedar enfocado.
  document.addEventListener('change', event => {
    if (!event.target.matches?.('#field-summary [data-artifact-cod]')) return;
    updateArtifactPayment(event);
    requestAnimationFrame(() => document.querySelector('#field-summary [data-artifact-cod]')?.focus({preventScroll: true}));
  });
  vivoEl.querySelector('.af-vivo-ir').addEventListener('click', irAlVivo);
  pinEl.addEventListener('click', () => {
    const items = processItems();
    if (items.length > 1) {
      processMenuOpen = !processMenuOpen;
      refreshProcessMenu(); placePin(); syncChatSpacing();
    } else irAlVivo();
  });
  processMenu.addEventListener('click', event => {
    const option = event.target.closest('[data-process-index]');
    if (!option) return;
    const item = processItems()[Number(option.dataset.processIndex)];
    if (!item) return;
    if (item.id === 'quote') { S.step = quoteSavedStep || S.step || 1; VIVO.tipo = 'cotizacion'; paintVivo(); irAlVivo(item.card); return; }
    setVivo('rastreo', item.card);
    irAlVivo(item.card);
  });
  const quoteInfoTimers = new WeakMap();
  document.addEventListener('click', event => {
    const trigger = event.target.closest('[data-quote-info]');
    if (trigger) {
      const tooltip = trigger.parentElement.querySelector('.af-quote-tooltip');
      if (tooltip) {
        clearTimeout(quoteInfoTimers.get(trigger));
        tooltip.hidden = false;
        trigger.setAttribute('aria-expanded', 'true');
        quoteInfoTimers.set(trigger, setTimeout(() => {
          tooltip.hidden = true;
          trigger.setAttribute('aria-expanded', 'false');
          quoteInfoTimers.delete(trigger);
        }, 2000));
      }
    }
    if (processMenuOpen && !event.target.closest('.af-pin') && !event.target.closest('.af-process-menu')) {
      closeProcessMenu(); syncChatSpacing();
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && processMenuOpen) { closeProcessMenu(); pinEl.focus({preventScroll: true}); syncChatSpacing(); }
  });
  vsheet.querySelector('.af-vs-x').addEventListener('click', () => { closeVSheet(); pinEl.focus({preventScroll: true}); });
  vsheet.querySelector('.af-vs-ir').addEventListener('click', irAlVivo);
  window.addEventListener('scroll', placePin, {passive: true});
  window.addEventListener('resize', syncChatSpacing);
  window.visualViewport?.addEventListener('resize', syncChatSpacing);
  // Historial con scroll: marca si hay contenido escondido arriba o abajo para mostrar el blur de ese borde.
  const syncHistoryEdges = scroller => {
    const box = scroller?.closest('.af-trk-history'); if (!box) return;
    box.classList.toggle('has-above', scroller.scrollTop > 2);
    box.classList.toggle('has-below', scroller.scrollTop + scroller.clientHeight < scroller.scrollHeight - 2);
  };
  document.addEventListener('scroll', e => { if (e.target.classList?.contains('af-trk-history-scroll')) syncHistoryEdges(e.target); }, true);
  new MutationObserver(() => document.querySelectorAll('.af-trk-history-scroll').forEach(syncHistoryEdges)).observe(document.body, {childList: true, subtree: true});
  window.addEventListener('resize', () => document.querySelectorAll('.af-trk-history-scroll').forEach(syncHistoryEdges), {passive: true});
  new ResizeObserver(syncChatSpacing).observe(document.querySelector('.interaction'));
  new ResizeObserver(syncChatSpacing).observe(pinEl);
  new ResizeObserver(syncChatSpacing).observe(processMenu);
  new MutationObserver(syncChatSpacing).observe(pinEl, {attributes: true, attributeFilter: ['class']});
  // Si el home vuelve al inicio (o se borra la conversación), el resumen desaparece.
  new MutationObserver(() => {
    if (!home.classList.contains('is-chat') || !conv.children.length) sinVivo();
    else syncChatSpacing();
  })
    .observe(home, {attributes: true, attributeFilter: ['class']});
  new MutationObserver(() => { if (!conv.children.length) { trackedGuides.clear(); activeTrackedGuide = null; sinVivo(); } }).observe(conv, {childList: true});
  // Cada respuesta revisa si trae una tarjeta clave; si no, refresca el resumen actual (p. ej. tras un cambio de dirección).
  function syncVivo(block) {
    const trk = block.querySelector('.af-trk');
    if (trk) return setVivo('rastreo', trk);
    if (S.step > 0 && (VIVO.tipo === 'cotizacion' || !S.tr?.guia)) { VIVO.tipo = 'cotizacion'; document.body.classList.add('af-vivo-on'); paintVivo(); return; }
    if (VIVO.tipo) paintVivo();
  }

  /* ======== Hoja de confirmación ======== */
  const scrim = document.createElement('div'); scrim.className = 'af-scrim';
  const sheet = document.createElement('div'); sheet.className = 'af-sheet'; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.setAttribute('aria-labelledby', 'af-cf-t');
  sheet.innerHTML = '<div class="af-asa"></div><p class="af-cf-t" id="af-cf-t"></p><div class="af-cf-sum"></div><p class="af-cf-n"></p><div class="af-cf-b"><button type="button" class="af-cf-ok"></button><button type="button" class="af-cf-ed">Editar</button></div>';
  document.body.append(scrim, sheet);
  function openConfirm() {
    const t = S.tr, F = FORMS[t.form];
    sheet.querySelector('.af-cf-t').textContent = F.q;
    sheet.querySelector('.af-cf-sum').innerHTML = resumen(t.form, t.vals).map(([l, v]) => `<div class="af-pair"><span>${esc(l)}</span><span>${esc(v)}</span></div>`).join('');
    sheet.querySelector('.af-cf-n').textContent = COBRA[t.form] ? 'Este cambio tiene costo. Te enviaremos el valor y el enlace de pago por WhatsApp para aplicarlo.' : 'Revisaremos tu solicitud y te confirmaremos por WhatsApp.';
    sheet.querySelector('.af-cf-ok').textContent = F.cf || 'Confirmar';
    scrim.classList.add('open'); sheet.classList.add('open');
    sheet.querySelector('.af-cf-ok').focus({preventScroll: true});
  }
  function closeSheet() { scrim.classList.remove('open'); sheet.classList.remove('open'); vsheet.classList.remove('open'); }
  scrim.addEventListener('click', closeSheet);
  sheet.querySelector('.af-cf-ed').addEventListener('click', closeSheet);
  sheet.querySelector('.af-cf-ok').addEventListener('click', () => { closeSheet(); doneChange(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && (sheet.classList.contains('open') || vsheet.classList.contains('open'))) closeSheet(); });

  /* ======== Eventos ======== */
  // El home publica la burbuja del usuario; aquí se lee el texto antes y se responde después.
  let pending = null;
  updateComposerLabel();
  form.addEventListener('submit', () => {
    const text = input.value.trim();
    pending = text || null;
    S.voiceTurn = !!(text && S.voicePending); S.voicePending = false;
  }, true);
  form.addEventListener('submit', () => {
    if (!pending) return;
    const text = pending; pending = null;
    setTimeout(() => handle(text), 0);
  });
  form.addEventListener('genui:voice-submit', () => { S.voicePending = true; });
  for (const host of [conv, dockEl]) host.addEventListener('click', async e => {
    if (e.target.closest('[data-cancel-change]')) return cancelChangeForm();
    const cardToggle = e.target.closest('[data-toggle-card]');
    if (cardToggle) {
      const card = cardToggle.closest('.af-quote-card');
      if (!card) return;
      const collapsed = card.classList.toggle('is-collapsed');
      cardToggle.setAttribute('aria-expanded', String(!collapsed));
      if (!collapsed) {
        card.querySelectorAll('.af-qcard-body input, .af-qcard-body button').forEach(el => { el.disabled = false; });
      }
      return;
    }
    const svcCard = e.target.closest('[data-svc-card]');
    if (svcCard && !S.busy) {
      const idx = Number(svcCard.dataset.svcCard);
      const svc = SERVICES[idx];
      if (!svc) return;
      S.d.serviceIndex = idx;
      S.quote = {svc, p: price(svc, S.d)};
      const focused = document.activeElement === svcCard;
      const fresh = refreshResultCard();
      if (focused) fresh?.querySelector(`[data-svc-card="${idx}"]`)?.focus({preventScroll: true});
      paintVivo();
      return;
    }
    const parcelChoice = e.target.closest('[data-parcel-size]');
    if (parcelChoice && !parcelChoice.disabled && S.step >= 2 && !S.busy) {
      const size = PARCEL_SIZES.find(entry => entry.id === parcelChoice.dataset.parcelSize);
      if (!size) return;
      S.d.parcelPreset = size;
      parcelChoice.closest('[data-parcel-options]').querySelectorAll('[data-parcel-size]').forEach(button => { button.setAttribute('aria-pressed', String(button === parcelChoice)); button.disabled = true; });
      const dims = size.dims?.slice() || null;
      const vol = dims ? dims[0] * dims[1] * dims[2] / 5000 : 0;
      const item = {name: size.label, kg: size.max, weightLabel: size.weight, dims, vol, bill: Math.max(size.max, vol)};
      if (S.step > 2) {
        S.d.item = item;
        collapseQuoteCard(parcelChoice.closest('.af-quote-card'));
        recalculateQuoteFromEdit();
        return;
      }
      userBubble(size.label);
      return finishParcel(item);
    }
    const routeCity = e.target.closest('[data-route-city]');
    if (routeCity) { if (e.target.closest('.af-route-value') && cityTrigger === routeCity && !cityLayer.hidden) return; return openCityPicker(routeCity); }
    const swap = e.target.closest('[data-route-swap]');
    if (swap && S.step >= 1) {
      closeCityPicker();
      if (S.step > 1 && S.d.route) {
        [S.d.route.o, S.d.route.d] = [S.d.route.d, S.d.route.o];
        routeDraft = {...S.d.route};
        const card = swap.closest('.af-route-card');
        for (const key of ['o', 'd']) paintCity(card.querySelector(`[data-route-city="${key}"]`), key, S.d.route[key]);
        paintRouteLine(card, S.d.route);
        collapseQuoteCard(card);
        recalculateQuoteFromEdit();
        return;
      }
      [routeDraft.o, routeDraft.d] = [routeDraft.d, routeDraft.o];
      const routeCardEl = swap.closest('.af-route-card');
      for (const key of ['o', 'd']) paintCity(routeCardEl.querySelector(`[data-route-city="${key}"]`), key, routeDraft[key]);
      paintRouteLine(routeCardEl, routeDraft);
      updateComposerLabel();
      return;
    }
    const role = e.target.closest('[data-role]');
    if (role && !role.disabled && S.tr?.auth === 'role' && !S.busy) {
      userBubble(role.dataset.role === 'remitente' ? 'Remitente' : 'Destinatario');
      otpStep(role.dataset.role);
      return;
    }
    const next = e.target.closest('[data-quote-continue]');
    if (next && !next.disabled && S.step === 3) { const card = next.closest('.af-quote-controls'); return confirmQuoteDetails(Number(card.querySelector('[data-quote-range]').value), !!S.d.cod, card); }
    const feesToggle = e.target.closest('[data-toggle-fees="chat"]');
    if (feesToggle) {
      chatFeesOpen = !chatFeesOpen;
      const resultCard = feesToggle.closest('.af-quote-result');
      const feesEl = resultCard?.querySelector('.af-fees');
      if (feesEl) feesEl.hidden = !chatFeesOpen;
      feesToggle.setAttribute('aria-expanded', String(chatFeesOpen));
      return;
    }
    const svc = e.target.closest('[data-svc]');
    if (svc && !svc.disabled) {
      svc.closest('.af-service-list')?.querySelectorAll('[data-svc]').forEach(btn => { btn.setAttribute('aria-pressed', String(btn === svc)); btn.disabled = true; });
      return choose(+svc.dataset.svc);
    }
    const opt = e.target.closest('[data-opt]');
    if (opt && !opt.disabled && S.tr?.picking) {
      const list = opt.closest('.af-changes-list');
      if (list?.classList.contains('is-selecting')) return;
      list?.classList.add('is-selecting');
      opt.classList.add('is-selected');
      opt.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'nearest', inline: 'nearest'});
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!reduced) await wait(300);
      if (S.tr?.picking) return chooseOpt(opt.dataset.opt);
      return;
    }
    const bubbleDd = e.target.closest('[data-bubble-dd]');
    if (bubbleDd && !bubbleDd.disabled && S.tr?.form && !S.busy) {
      bubbleDd.closest('.af-bubble-chips')?.querySelectorAll('[data-bubble-dd]').forEach(btn => {
        btn.setAttribute('aria-pressed', String(btn === bubbleDd));
      });
      return formReply(bubbleDd.dataset.ddVal || bubbleDd.textContent);
    }
    const guideButton = e.target.closest('[data-track-guide]');
    if (guideButton && !S.busy) {
      const guide = guideButton.dataset.trackGuide;
      if (guide === activeTrackedGuide && S.tr?.guia === guide) return;
      const tracked = trackedGuides.get(guide);
      if (!tracked) return;
      activeTrackedGuide = guide;
      S.tr = tracked;
      const card = refreshTrackCard();
      if (card) {
        setVivo('rastreo', card);
        card.querySelector('[aria-pressed="true"][data-track-guide]')?.focus({preventScroll: true});
      }
      updateComposerLabel();
      publishTrack(false);
      return;
    }
    const history = e.target.closest('[data-track-history]');
    if (history) {
      const card = history.closest('.af-trk');
      const tracking = trackedGuides.get(card.dataset.trackingGuide);
      if (!tracking || card !== currentCard('.af-trk')) return;
      tracking.historyExpanded = !tracking.historyExpanded;
      refreshTrackCard(tracking)?.querySelector('[data-track-history]')?.focus({preventScroll: true});
      return;
    }
    const detailToggle = e.target.closest('[data-trk-detail]');
    if (detailToggle) {
      const card = detailToggle.closest('.af-trk'), tracking = trackedGuides.get(card.dataset.trackingGuide);
      if (!tracking || card !== currentCard('.af-trk')) return;
      tracking.detail = !tracking.detail;
      const fresh = refreshTrackCard(tracking);
      fresh?.querySelector('.af-map')?.dispatchEvent(new Event('antonia:guide'));
      fresh?.querySelector('[data-trk-detail]')?.focus({preventScroll: true});
      return;
    }
    if (e.target.closest('[data-trk-handle]') && S.tr?.guia) {
      S.tr.sheetClosed = !S.tr.sheetClosed;
      refreshTrackCard()?.querySelector('[data-trk-handle]')?.focus({preventScroll: true});
      return;
    }
    const rl = e.target.closest('[data-reload]'); if (rl) { rl.classList.remove('spin'); void rl.offsetWidth; rl.classList.add('spin'); return; }
    // Opciones de lista y «Omitir» dentro de la tarjeta del cambio (solo la tarjeta vigente).
    const pick = e.target.closest('[data-pick]'), skipBtn = e.target.closest('[data-skip]');
    if ((pick || skipBtn) && !(pick || skipBtn).disabled && S.tr && S.tr.form) {
      const frm = (pick || skipBtn).closest('.af-frm');
      if (frm.dataset.form !== S.tr.form) return;
      const paidBefore = S.tr.vals?.[4];
      if (pick) {
        if (S.tr.form === 'reprog' && pick.dataset.pick === '0' && S.tr.vals[0] !== pick.dataset.v) delete S.tr.vals[1];
        S.tr.vals[pick.dataset.pick] = pick.dataset.v;
      }
      else S.tr.skip[skipBtn.dataset.skip] = true;
      const fresh = refreshForm(frm);
      if (pick && S.tr.form === 'reprog') fresh.querySelector('[data-pick="' + pick.dataset.pick + '"][aria-pressed="true"]')?.focus({preventScroll: true});
      const chosen = pick && fresh.querySelector('[data-pick="' + pick.dataset.pick + '"][aria-pressed="true"]');
      if (chosen && !reduceChatMotion.matches) chosen.animate?.([{transform: 'scale(.97)', opacity: .7}, {transform: 'scale(1)', opacity: 1}], {duration: 200, easing: 'cubic-bezier(.22,1,.36,1)'});
      // La pastilla del medio de pago se desliza desde la opción anterior.
      if (pick?.dataset.pick === '4' && paidBefore && paidBefore !== pick.dataset.v && !reduceChatMotion.matches) {
        const seg = fresh.querySelector('.af-rp-segment'), second = !!seg.querySelector('.af-pick:nth-child(2)[aria-pressed="true"]');
        const at = x => ({ transform: `translateX(${x ? 'calc(100% + 4px)' : '0px'})` });
        seg.animate([at(!second), at(second)], { duration: 320, easing: 'cubic-bezier(.22,1,.36,1)', pseudoElement: '::before' });
      }
      updateComposerLabel();
      return;
    }
    const modifyButton = e.target.closest('[data-modify]');
    if (modifyButton) {
      const guide = modifyButton.closest('[data-tracking-guide]')?.dataset.trackingGuide;
      if (guide && guide !== S.tr?.guia && trackedGuides.has(guide)) S.tr = trackedGuides.get(guide);
      modify();
    }
  });
  for (const host of [conv, dockEl]) host.addEventListener('submit', e => {
    const valueForm = e.target.closest('[data-value-form]');
    if (!valueForm || S.step < 3 || S.busy) return;
    e.preventDefault();
    const card = valueForm.closest('.af-value-card');
    const field = valueForm.querySelector('[data-declared-input]');
    const errEl = card?.querySelector('[data-value-error]');
    const raw = normalizeDeclaredAmount(field?.value);
    if (!Number.isFinite(raw) || raw < 45000 || raw > 2000000) {
      if (errEl) { errEl.textContent = 'Ingresa un valor entre $45.000 y $2.000.000.'; errEl.hidden = false; }
      field?.focus();
      return;
    }
    if (errEl) errEl.hidden = true;
    field.disabled = true;
    valueForm.querySelector('[data-declared-range]').disabled = true;
    field.value = fmt(raw).slice(1); fitDeclaredInput(field);
    if (S.step > 3) {
      S.d.value = raw;
      collapseQuoteCard(card);
      recalculateQuoteFromEdit();
      return;
    }
    userBubble(fmt(raw));
    confirmQuoteDetails(raw);
  });
  const onField = e => {
    if (e.target.matches('[data-declared-input]')) {
      fitDeclaredInput(e.target);
      const errEl = e.target.closest('.af-value-card')?.querySelector('[data-value-error]');
      if (errEl) errEl.hidden = true;
      const range = e.target.closest('[data-value-form]')?.querySelector('[data-declared-range]');
      const value = Number(e.target.value.replace(/\D/g, ''));
      if (range && value >= Number(range.min) && value <= Number(range.max)) {
        range.value = String(value); updateDeclaredRange(range);
      }
      return;
    }
    if (e.target.matches('[data-declared-range]')) {
      const form = e.target.closest('[data-value-form]');
      form.querySelector('[data-declared-input]').value = fmt(Number(e.target.value)).slice(1);
      fitDeclaredInput(form.querySelector('[data-declared-input]'));
      form.querySelector('[data-value-error]')?.setAttribute('hidden', '');
      updateDeclaredRange(e.target);
      return;
    }
    if (e.target.matches('[data-otp-digit]')) {
      const form = e.target.closest('[data-otp-form]'), digits = [...form.querySelectorAll('[data-otp-digit]')];
      const index = digits.indexOf(e.target), value = e.target.value.replace(/\D/g, '');
      if (value.length > 1) {
        const start = value.length >= digits.length ? 0 : index;
        [...value].slice(0, digits.length - start).forEach((digit, i) => { digits[start + i].value = digit; });
        digits[Math.min(start + value.length, digits.length - 1)].focus();
      } else {
        e.target.value = value;
        if (value && index < digits.length - 1) digits[index + 1].focus();
      }
      verifyCompletedOtp(form);
      return;
    }
    if (e.target.matches('[data-quote-range]')) {
      const controls = e.target.closest('.af-quote-controls');
      if (controls !== conv.querySelector('.af-quote-controls:last-of-type') && controls !== [...conv.querySelectorAll('.af-quote-controls')].at(-1)) return;
      if (e.target.matches('[data-quote-range]')) S.d.value = Number(e.target.value);
      const next = controls.querySelector('[data-quote-continue]');
      if (next) next.disabled = !(S.d.value > 0);
      const range = controls.querySelector('[data-quote-range]');
      range.style.setProperty('--quote-progress', `${100 * (Number(range.value) - Number(range.min)) / (Number(range.max) - Number(range.min))}%`);
      controls.querySelector('[data-declared-output]').textContent = fmt(S.d.value);
      if (S.quote) S.quote.p = price(S.quote.svc, S.d);
      conv.querySelectorAll('.af-svc [data-svc]').forEach(button => {
        const amount = button.closest('.af-svc').querySelector('.af-p');
        if (amount) amount.textContent = fmt(price(SERVICES[Number(button.dataset.svc)], S.d).total);
      });
      refreshResultCard();
      paintVivo();
      return;
    }
    const el = e.target, frm = el.closest('.af-frm');
    if (!frm || !S.tr || !S.tr.form || frm.dataset.form !== S.tr.form || el.dataset.i == null) return;
    S.tr.vals[el.dataset.i] = el.type === 'checkbox' ? el.checked : el.value;
    frm.querySelector('.af-frm-ok').disabled = !formOk();
    updateComposerLabel();
  };
  for (const host of [conv, dockEl]) host.addEventListener('input', onField);
  for (const host of [conv, dockEl]) host.addEventListener('change', onField);
  for (const host of [conv, dockEl]) host.addEventListener('focusout', e => {
    if (!e.target.matches('[data-declared-input]')) return;
    const digits = e.target.value.replace(/\D/g, '');
    if (digits) e.target.value = Number(digits).toLocaleString('es-CO');
  });
  for (const host of [conv, dockEl]) host.addEventListener('keydown', e => {
    if (!e.target.matches('[data-otp-digit]') || e.key !== 'Backspace' || e.target.value) return;
    const digits = [...e.target.closest('[data-otp-form]').querySelectorAll('[data-otp-digit]')];
    const previous = digits[digits.indexOf(e.target) - 1];
    if (previous) { previous.focus(); previous.value = ''; e.preventDefault(); }
  });
  for (const host of [conv, dockEl]) host.addEventListener('paste', e => {
    if (!e.target.matches('[data-otp-digit]')) return;
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '');
    if (!pasted) return;
    e.preventDefault();
    const form = e.target.closest('[data-otp-form]'), digits = [...form.querySelectorAll('[data-otp-digit]')];
    const start = pasted.length >= digits.length ? 0 : digits.indexOf(e.target);
    [...pasted].slice(0, digits.length - start).forEach((value, i) => { digits[start + i].value = value; });
    digits[Math.min(start + pasted.length, digits.length - 1)].focus();
    verifyCompletedOtp(form);
  });
  function verifyCompletedOtp(form) {
    const inputs = [...form.querySelectorAll('[data-otp-digit]')];
    const code = inputs.map(input => input.value).join('');
    if (inputs.every(input => !input.disabled && /^\d$/.test(input.value)) && S.tr?.auth === 'otp' && !S.busy) otpStep(code);
  }
  for (const host of [conv, dockEl]) host.addEventListener('submit', e => {
    if (e.target.matches('[data-otp-form]')) {
      e.preventDefault();
      verifyCompletedOtp(e.target);
      return;
    }
    if (!e.target.closest('.af-frm')) return;
    e.preventDefault(); e.stopPropagation();
    if (S.tr && S.tr.form && formOk() && !S.busy) doneChange();
  });
})();
