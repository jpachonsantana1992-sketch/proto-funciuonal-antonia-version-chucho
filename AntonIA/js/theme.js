// AntonIA · modo claro/oscuro. Por ahora el control vive en "Centro de ayuda" del header.
// El tema guardado se aplica en el <head> (antes de pintar); aquí solo se cambia y se recuerda.
(() => {
  'use strict';
  const root = document.documentElement, button = document.querySelector('.header-nav a[aria-label="Centro de ayuda"]');
  if (!button) return;
  const isLight = () => root.dataset.theme === 'light';
  function describe() {
    const next = isLight() ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro';
    button.title = next; button.setAttribute('aria-description', next);
  }
  function apply(theme) {
    if (theme === 'light') root.dataset.theme = 'light'; else delete root.dataset.theme;
    document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', theme);
    try { localStorage.setItem('antonia-theme', theme); } catch { /* Sin almacenamiento, el cambio dura esta visita. */ }
    describe();
    document.dispatchEvent(new CustomEvent('antonia:theme', {detail: {theme}}));
  }
  button.addEventListener('click', event => {
    event.preventDefault();
    const theme = isLight() ? 'dark' : 'light';
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return apply(theme);
    const box = button.getBoundingClientRect();
    root.style.setProperty('--tx0', `${box.left + box.width / 2}px`); root.style.setProperty('--ty0', `${box.top + box.height / 2}px`);
    root.classList.add('is-theming');
    const done = () => root.classList.remove('is-theming');
    document.startViewTransition(() => apply(theme)).finished.then(done, done);
  });
  describe();
})();
