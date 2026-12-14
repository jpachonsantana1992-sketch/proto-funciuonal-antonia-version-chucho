// AntonIA · mosca junto al header para volver al chat desde el home.
// Solo existe cuando hay una conversación abierta. Al tocarlo se retoma donde quedó, con su historial y su scroll.
(() => {
  'use strict';
  const home = document.querySelector('#home'), conversation = document.querySelector('#conversation');
  const button = document.querySelector('.site-header .header-artifact');
  if (!home || !conversation || !button) return;
  let scrollTop = 0, wasOtp = false, unread = 0, inChat = home.classList.contains('is-chat');

  const badge = button.querySelector('.chat-return-badge');

  function sync() {
    button.hidden = home.classList.contains('is-chat') || !conversation.children.length;
    badge.hidden = !unread; badge.textContent = unread > 99 ? '99+' : unread || '';
    button.setAttribute('aria-label', unread ? `Volver al chat, ${unread} ${unread === 1 ? 'respuesta nueva' : 'respuestas nuevas'}` : 'Volver al chat');
  }
  conversation.addEventListener('scroll', () => { if (home.classList.contains('is-chat')) scrollTop = conversation.scrollTop; }, {passive: true});
  button.addEventListener('click', () => {
    const last = unread > 0;
    home.dispatchEvent(new Event('antonia:enter-chat')); // Guarda el punto del home para poder regresar a él.
    conversation.hidden = false;
    home.classList.add('is-chat'); home.classList.toggle('is-otp-entry', wasOtp);
    conversation.scrollTo({top: last ? conversation.scrollHeight : scrollTop, behavior: 'instant'});
  });
  new MutationObserver(records => {
    const now = home.classList.contains('is-chat');
    if (inChat && !now) wasOtp = records.some(record => /\bis-chat\b/.test(record.oldValue || '') && /\bis-otp-entry\b/.test(record.oldValue));
    if (now) unread = 0;
    else if (inChat) document.querySelector('#header-back-scroll')?.setAttribute('hidden', ''); // En el home la flecha de regreso ya no aplica.
    if (now) delete home.dataset.chatLeft; else if (inChat) home.dataset.chatLeft = '';
    inChat = now; sync();
  }).observe(home, {attributes: true, attributeFilter: ['class'], attributeOldValue: true});
  new MutationObserver(records => {
    if (!conversation.children.length) { unread = 0; scrollTop = 0; }
    else if (!inChat) unread += records.reduce((total, record) => total + [...record.addedNodes].filter(node => node.nodeType === 1 && node.classList.contains('af-turn')).length, 0);
    sync();
  }).observe(conversation, {childList: true});
  sync();
})();
