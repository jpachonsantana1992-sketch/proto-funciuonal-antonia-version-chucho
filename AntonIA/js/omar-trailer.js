// AntonIA · tráiler de Omar. La imagen se disuelve hacia el video, y al terminar el video se disuelve de vuelta a la imagen.
// Se reproduce una vez cada vez que la sección entra en pantalla, siempre en silencio hasta que la persona active el sonido.
(() => {
  'use strict';
  const video = document.querySelector('[data-omar-video]'), button = document.querySelector('[data-omar-volume]');
  if (!video || !button) return;
  const section = video.closest('.portal-feature');
  const HOLD = 1800; // Pausa sobre la imagen antes de disolver. La duración del dissolve está en el CSS.
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), small = matchMedia('(max-width: 760px)');
  let inView = false, done = false, sound = false, hold = 0, fade = 0;
  video.muted = true;

  const load = () => { if (!video.getAttribute('src')) { video.src = small.matches ? video.dataset.srcMobile : video.dataset.src; video.preload = 'auto'; } };
  function label() {
    button.setAttribute('aria-pressed', sound);
    button.title = sound ? 'Silenciar' : 'Activar el sonido';
    button.setAttribute('aria-label', sound ? 'Silenciar el tráiler' : 'Activar el sonido del tráiler');
  }
  // El volumen también se funde, para que el sonido no entre ni salga de golpe.
  function volume(to, ms) {
    cancelAnimationFrame(fade);
    const from = video.volume, start = performance.now();
    (function step(now) {
      const t = Math.min(1, Math.max(0, (now - start) / ms));
      video.volume = from + (to - from) * t;
      if (t < 1) fade = requestAnimationFrame(step);
    })(start);
  }
  async function play() {
    clearTimeout(hold); load(); done = false;
    video.muted = !sound;
    if (sound) { video.volume = 0; volume(1, 900); }
    try { await video.play(); }
    catch (error) {
      if (error.name !== 'NotAllowedError' || video.muted) return;
      sound = false; video.muted = true; label(); // El navegador no permitió el sonido: sigue en silencio.
      try { await video.play(); } catch { return; }
    }
    if (inView) section.classList.add('is-trailer'); else video.pause();
  }
  const rest = () => { clearTimeout(hold); done = true; section.classList.remove('is-trailer'); };
  function enter() {
    if (document.hidden || done) return;
    if (section.classList.contains('is-trailer')) { play(); return; } // Retoma donde iba.
    if (calm.matches || navigator.connection?.saveData) return; // Sin reproducción automática: solo si se toca el volumen.
    load(); clearTimeout(hold); hold = setTimeout(play, HOLD);
  }
  const leave = () => { clearTimeout(hold); video.pause(); };

  // El video se queda en su último cuadro mientras se disuelve hacia la imagen.
  video.addEventListener('ended', rest);
  video.addEventListener('error', rest);
  video.addEventListener('timeupdate', () => { if (sound && video.duration - video.currentTime < .9 && video.volume === 1) volume(0, 800); });
  button.addEventListener('click', () => {
    sound = !sound; label();
    if (sound && (video.paused || done)) { play(); return; } // Si ya terminó, lo vuelve a mostrar con sonido.
    video.muted = !sound;
    if (sound) { video.volume = 0; volume(1, 500); }
  });
  new IntersectionObserver(entries => {
    const entry = entries.at(-1);
    const now = entry.intersectionRatio >= .45;
    if (!entry.isIntersecting && done) { done = false; if (video.readyState) video.currentTime = 0; } // Salió del todo: la próxima visita lo muestra de nuevo.
    if (now === inView) return;
    inView = now; if (now) enter(); else leave();
  }, {threshold: [0, .45]}).observe(section);
  document.addEventListener('visibilitychange', () => { if (document.hidden) leave(); else if (inView) enter(); });
})();
