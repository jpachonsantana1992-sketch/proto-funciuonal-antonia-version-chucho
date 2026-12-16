// AntonIA · cambio de pestaña en 300 ms.
// La marca de la pestaña activa se desliza hasta la nueva y el contenido cruza con un fundido y un desplazamiento leve.
// Uso: const play = AntoniaTabs.capture(lista, contenido); …se pinta la vista nueva…; play(listaNueva, contenidoNuevo).
(() => {
  'use strict';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const TIME = {duration: 300, easing: 'cubic-bezier(.4, 0, .2, 1)'}, SHIFT = 14;
  const chosen = list => list?.querySelector('[role="tab"][aria-selected="true"]');
  const order = list => [...list.querySelectorAll('[role="tab"]')].indexOf(chosen(list));
  // Mantiene la selección encuadrada y deja asomar las opciones contiguas si la fila desborda.
  function revealNeighborTabs(list, smooth = true) {
    if (!list?.isConnected || list.clientWidth === 0 || list.scrollWidth <= list.clientWidth + 1) return;
    const active = list.querySelector(':scope > :is([aria-selected="true"], [aria-pressed="true"])');
    if (!active) return;
    const bounds = list.getBoundingClientRect(), tab = active.getBoundingClientRect();
    const target = list.scrollLeft + tab.left - bounds.left - list.clientLeft - (list.clientWidth - tab.width) / 2;
    const left = Math.max(0, Math.min(target, list.scrollWidth - list.clientWidth));
    list.scrollTo({left, behavior: smooth && !reduce.matches ? 'smooth' : 'instant'});
  }
  // Posición dentro de la lista; si el cambio anterior sigue en curso, parte de donde va la marca.
  function spot(list, element) {
    const base = list.getBoundingClientRect(), box = element.getBoundingClientRect();
    return {x: box.left - base.left, width: box.width};
  }
  function capture(list, content) {
    if (reduce.matches || !chosen(list) || !content?.offsetHeight) return () => {};
    const from = spot(list, list.querySelector('.tab-mark') || chosen(list)), index = order(list);
    const ghost = content.cloneNode(true), scrolled = content.scrollTop;
    const place = {left: content.offsetLeft, top: content.offsetTop, width: content.offsetWidth, height: content.offsetHeight};
    return (nextList, nextContent) => {
      const tab = chosen(nextList); if (!tab || !nextContent) return;
      const side = order(nextList) >= index ? 1 : -1, to = spot(nextList, tab), height = tab.offsetHeight, top = tab.offsetTop;
      nextList.querySelector('.tab-mark')?.remove();
      const mark = document.createElement('span'), paint = getComputedStyle(tab);
      mark.className = 'tab-mark'; mark.setAttribute('aria-hidden', 'true');
      Object.assign(mark.style, {left: '0', top: `${top}px`, height: `${height}px`, width: `${to.width}px`, background: paint.backgroundColor, borderRadius: paint.borderRadius, transform: `translateX(${to.x}px)`});
      nextList.append(mark); nextList.classList.add('is-gliding');
      const slide = mark.animate([{transform: `translateX(${from.x}px)`, width: `${from.width}px`}, {transform: `translateX(${to.x}px)`, width: `${to.width}px`}], TIME);
      slide.onfinish = () => {
        if (!mark.isConnected) return;
        tab.style.transition = 'none'; nextList.classList.remove('is-gliding'); mark.remove();
        void tab.offsetWidth; tab.style.transition = '';
      };
      nextContent.parentElement.querySelectorAll(':scope > .tab-ghost').forEach(old => old.remove());
      ghost.classList.add('tab-ghost'); ghost.inert = true; ghost.setAttribute('aria-hidden', 'true');
      Object.assign(ghost.style, {left: `${place.left}px`, top: `${place.top}px`, width: `${place.width}px`, height: `${place.height}px`});
      nextContent.parentElement.append(ghost); ghost.scrollTop = scrolled;
      ghost.animate([{opacity: 1, transform: 'none'}, {opacity: 0, transform: `translateX(${-SHIFT * side}px)`, offset: .6}, {opacity: 0, transform: `translateX(${-SHIFT * side}px)`}], TIME).onfinish = () => ghost.remove();
      nextContent.animate([{opacity: 0, transform: `translateX(${SHIFT * side}px)`}, {opacity: 0, transform: `translateX(${SHIFT * side}px)`, offset: .2}, {opacity: 1, transform: 'none'}], TIME);
    };
  }
  window.AntoniaTabs = Object.freeze({capture, reveal: revealNeighborTabs});
})();
