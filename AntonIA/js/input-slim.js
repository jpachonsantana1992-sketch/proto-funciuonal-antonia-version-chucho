// Celular: el input delgado crece con el texto (hasta 5 líneas) y luego hace scroll por dentro.
// Crece hacia arriba; adjuntar y voz/enviar se quedan abajo.
(() => {
  'use strict';
  const field = document.querySelector('#message-field'), input = document.querySelector('#message');
  if (!field || !input) return;
  // Mismo alto base que el input compacto del home (56 px); hasta 5 líneas.
  const mobile = matchMedia('(max-width: 767px)'), BASE = 54, MAX = BASE + 20 * 4;
  const slim = () => mobile.matches && document.querySelector('#home')?.classList.contains('is-chat') && !field.matches('.is-dictating, .is-voice-closing, .is-docked');
  function fit() {
    if (!slim()) { field.style.removeProperty('--slim-h'); return; }
    input.style.overflowY = 'hidden'; input.style.setProperty('height', '0px', 'important');
    const needed = Math.min(MAX, Math.max(BASE, input.scrollHeight));
    input.style.removeProperty('height');
    field.style.setProperty('--slim-h', `${needed + 2}px`);
    input.style.overflowY = input.scrollHeight > MAX ? 'auto' : 'hidden';
  }
  input.addEventListener('input', fit);
  input.form?.addEventListener('submit', () => requestAnimationFrame(fit));
  mobile.addEventListener('change', fit);
  new MutationObserver(fit).observe(field, {attributes: true, attributeFilter: ['class']});
  window.addEventListener('resize', fit, {passive: true});
  fit();
})();
