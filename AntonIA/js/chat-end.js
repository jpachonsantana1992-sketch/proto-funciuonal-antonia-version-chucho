// AntonIA · flecha para volver al final del chat.
// Vive dentro de .interaction, así sube con el input cuando crece el panel de resumen.
(() => {
  'use strict';
  const home = document.querySelector('#home'), conversation = document.querySelector('#conversation');
  const interaction = home?.querySelector('.interaction');
  if (!home || !conversation || !interaction) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const button = document.createElement('button');
  button.type = 'button'; button.className = 'chat-to-end';
  button.setAttribute('aria-label', 'Ir al final del chat'); button.title = 'Ir al final del chat';
  button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14m-6-6 6 6 6-6"/></svg>';
  interaction.append(button);

  // Borde superior de lo que tapa el chat: el input (o el panel) y la pastilla del proceso activo.
  function edge() {
    let top = interaction.getBoundingClientRect().top;
    const pin = document.querySelector('.af-pin.visible');
    if (pin?.offsetHeight) top = Math.min(top, pin.getBoundingClientRect().top);
    return top;
  }
  // El final es el último mensaje, no el aire que el chat deja debajo.
  const hiddenBelow = () => (conversation.lastElementChild?.getBoundingClientRect().bottom ?? 0) - edge();
  let frame = 0;
  function update() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const chat = home.classList.contains('is-chat') && !conversation.hidden;
      if (chat) button.style.bottom = `${Math.round(interaction.getBoundingClientRect().top - edge()) + interaction.offsetHeight + 12}px`;
      button.classList.toggle('is-visible', chat && hiddenBelow() > 24);
    });
  }
  button.addEventListener('click', () => {
    conversation.scrollTo({top: conversation.scrollTop + hiddenBelow() + 16, behavior: reduce.matches ? 'instant' : 'smooth'});
  });
  // Al empezar a escribir, cuando el teclado ya subió, el chat muestra el último mensaje.
  document.querySelector('#message')?.addEventListener('focus', () => setTimeout(() => {
    if (home.classList.contains('is-chat') && !conversation.hidden && hiddenBelow() > 0) conversation.scrollTo({top: conversation.scrollTop + hiddenBelow() + 16, behavior: reduce.matches ? 'instant' : 'smooth'});
  }, 400));
  conversation.addEventListener('scroll', update, {passive: true});
  conversation.addEventListener('animationend', update);
  window.addEventListener('resize', update, {passive: true});
  new ResizeObserver(update).observe(interaction);
  new MutationObserver(update).observe(conversation, {childList: true, subtree: true});
  new MutationObserver(update).observe(home, {attributes: true, attributeFilter: ['class']});
  update();
})();
