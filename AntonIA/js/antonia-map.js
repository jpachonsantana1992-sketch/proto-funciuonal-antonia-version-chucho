// AntonIA · mapa del seguimiento. El mapa es el contenedor de la tarjeta y la información flota encima.
// Vista picada (perspectiva), ruta con resplandor y un destello que la recorre de origen a destino en bucle.
(() => {
  const route = [[-75.580997,6.24596],[-75.58101,6.245959],[-75.581063,6.245955],[-75.581112,6.245963],[-75.581179,6.246012],[-75.581255,6.246078],[-75.581326,6.246148],[-75.5814,6.246236],[-75.58147,6.246336],[-75.581538,6.246466],[-75.581599,6.246596],[-75.58164,6.24672],[-75.581664,6.24684],[-75.581673,6.247012],[-75.581663,6.24714],[-75.581629,6.24727],[-75.581588,6.247397],[-75.581534,6.247508],[-75.581201,6.247848],[-75.581146,6.247892],[-75.58109,6.247928],[-75.581024,6.247958],[-75.580961,6.247978],[-75.580925,6.247985],[-75.58088,6.24799],[-75.580827,6.247991],[-75.580746,6.247988],[-75.580504,6.247964],[-75.579433,6.247587],[-75.579282,6.247536],[-75.577946,6.247085],[-75.57715,6.246838],[-75.575655,6.246347],[-75.574581,6.246027],[-75.573619,6.245694],[-75.572778,6.245393],[-75.572687,6.24536],[-75.572564,6.245316],[-75.57183,6.245021],[-75.571604,6.244939],[-75.571522,6.244909],[-75.571431,6.244872],[-75.570912,6.244661],[-75.570829,6.244627],[-75.570758,6.2446],[-75.570699,6.244577],[-75.570671,6.244566],[-75.570039,6.244318],[-75.569893,6.24427],[-75.569787,6.244233],[-75.568829,6.243897],[-75.568295,6.243709],[-75.567844,6.243572],[-75.567783,6.243562],[-75.567737,6.243562],[-75.567672,6.243574],[-75.567613,6.243598],[-75.56757,6.243698],[-75.567517,6.243812],[-75.567495,6.243845],[-75.567455,6.243878],[-75.567393,6.243906],[-75.567332,6.243919],[-75.567215,6.243946],[-75.567126,6.243979],[-75.567076,6.244002],[-75.567041,6.24402],[-75.566896,6.244106],[-75.566805,6.244178],[-75.566742,6.244243],[-75.566703,6.244294],[-75.566638,6.244398],[-75.56656,6.244517],[-75.56655,6.244532],[-75.566502,6.244598],[-75.566321,6.24486],[-75.566298,6.244895],[-75.566206,6.245029],[-75.566132,6.245136],[-75.56589,6.245491],[-75.565867,6.245525],[-75.565849,6.245551],[-75.565409,6.246191],[-75.565391,6.246218],[-75.565371,6.246246],[-75.565064,6.246677],[-75.56496,6.246824],[-75.564857,6.246968],[-75.564839,6.246993],[-75.564828,6.24701],[-75.564816,6.247028],[-75.564808,6.24704],[-75.564792,6.247064],[-75.56474,6.247142],[-75.56453,6.247442],[-75.564355,6.247692],[-75.564115,6.248037],[-75.563793,6.248484],[-75.563667,6.24867],[-75.563645,6.248703],[-75.563613,6.248748],[-75.563585,6.248786],[-75.56355,6.248838],[-75.563535,6.248869],[-75.563481,6.24895],[-75.563086,6.249522],[-75.56306,6.249555],[-75.563023,6.249598],[-75.563001,6.249629],[-75.562817,6.249898],[-75.562494,6.250367],[-75.562361,6.25056],[-75.562345,6.250585],[-75.562389,6.250612],[-75.562588,6.250746],[-75.562773,6.250856],[-75.563375,6.251239],[-75.563422,6.251269],[-75.563473,6.251301],[-75.563543,6.251345],[-75.563582,6.251371],[-75.563622,6.251396],[-75.564322,6.251834],[-75.564344,6.251848],[-75.564734,6.252093],[-75.565018,6.252274],[-75.565292,6.252446],[-75.564957,6.252973]];
  const PITCH = 58, BEARING = 48;
  const LOOP = 3400, TRAVEL = .74, TAIL = .34; // Duración del bucle, parte que dura el viaje y largo de la estela (fracción de la ruta).
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  // El mapa sigue el tema: base oscura con ruta blanca, o base clara con ruta oscura.
  const light = () => document.documentElement.dataset.theme === 'light';
  const styleUrl = () => `https://tiles.openfreemap.org/styles/${light() ? 'positron' : 'dark'}`;
  const PIN = '<svg width="36" height="46" viewBox="0 0 36 46" aria-hidden="true"><path class="pin-body" d="M18 1.5c9.1 0 16.5 7.2 16.5 16.2 0 9.5-8.4 14.2-13.6 22.9-.9 1.6-1.6 3.9-2.9 3.9s-2-2.3-2.9-3.9C9.9 31.900 1.5 27.2 1.5 17.700 1.5 8.700 8.900 1.500 18 1.500Z"/></svg><img src="assets/logo.svg" width="11" height="16" alt="">';

  // Intensidad de la estela a una distancia d del frente: corte rápido adelante y cola larga atrás.
  const trail = d => d > 0 ? Math.max(0, 1 - d / .012) : Math.pow(Math.max(0, 1 + d / TAIL), 2.4);
  function gradient(head, rgb, peak) {
    const stops = [...new Set([0, ...[-1, -.8, -.62, -.46, -.32, -.2, -.1, -.04].map(k => head + k * TAIL), head, head + .012, 1].filter(x => x >= 0 && x <= 1).map(x => Math.round(x * 1e4) / 1e4))].sort((a, b) => a - b);
    return ['interpolate', ['linear'], ['line-progress'], ...stops.flatMap(x => [x, `rgba(${rgb},${(trail(x - head) * peak).toFixed(3)})`])];
  }
  function drawRoute(map) {
    if (map.getSource('ruta-ejemplo')) return;
    const ink = light() ? '29,28,28' : '254,254,254';
    const layer = (id, paint) => map.addLayer({id, type: 'line', source: 'ruta-ejemplo', layout: {'line-cap': 'round', 'line-join': 'round'}, paint});
    const fade = (from, to) => ['interpolate', ['linear'], ['line-progress'], 0, `rgba(${ink},${from})`, 1, `rgba(${ink},${to})`];
    map.addSource('ruta-ejemplo', {type: 'geojson', lineMetrics: true, data: {type: 'Feature', properties: {}, geometry: {type: 'LineString', coordinates: route}}});
    layer('ruta-resplandor', {'line-gradient': fade(light() ? .26 : .5, light() ? .12 : .24), 'line-width': 38, 'line-blur': 32});
    layer('ruta-halo', {'line-gradient': fade(light() ? .26 : .55, light() ? .14 : .3), 'line-width': 15, 'line-blur': 10});
    // La línea baja un punto hacia el destino, como en la referencia, y así el destello se distingue sobre ella.
    layer('ruta', {'line-gradient': fade(light() ? 1 : .74, light() ? .72 : .5), 'line-width': 5});
    layer('destello-halo', {'line-gradient': gradient(-1, ink, 0), 'line-width': 44, 'line-blur': 30});
    layer('destello', {'line-gradient': gradient(-1, '255,255,255', 0), 'line-width': light() ? 3.4 : 7, 'line-blur': .6});
  }

  function animateRoute(map, el, arrive) {
    let raf = 0, visible = false, start = 0, arrived = false;
    const active = () => visible && !document.hidden && !calm.matches && !el.closest('.is-past');
    function frame(now) {
      raf = 0;
      if (!active() || !el.isConnected) { start = 0; return paint(-1); }
      start ||= now;
      const t = ((now - start) % LOOP) / LOOP, k = Math.min(1, t / TRAVEL);
      // Arranca y llega suave; al llegar, la estela termina de entrar en el destino.
      const eased = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const out = Math.max(0, (t - TRAVEL) / (1 - TRAVEL));
      paint(eased + out * TAIL, 1 - out);
      if (k < 1) arrived = false; else if (!arrived) { arrived = true; arrive(); }
      raf = requestAnimationFrame(frame);
    }
    function paint(head, power = 1) {
      if (!map.getLayer('destello')) return;
      const ink = light() ? '29,28,28' : '254,254,254';
      map.setPaintProperty('destello-halo', 'line-gradient', gradient(head, ink, (light() ? .6 : 1) * power), {validate: false});
      map.setPaintProperty('destello', 'line-gradient', gradient(head, '255,255,255', (light() ? .92 : 1) * power), {validate: false});
    }
    const wake = () => { if (!raf && active()) raf = requestAnimationFrame(frame); };
    new IntersectionObserver(entries => { visible = entries.at(-1).isIntersecting; wake(); }, {threshold: .05}).observe(el);
    document.addEventListener('visibilitychange', wake); calm.addEventListener('change', wake);
    map.on('style.load', wake);
    wake();
  }

  // Deja la ruta en la zona que el panel no tapa: a su derecha en escritorio, encima en móvil.
  function framing(el) {
    const panel = el.closest('.af-trk')?.querySelector('.af-trk-panel'), wide = el.clientWidth >= 620;
    if (!panel) return {top: 40, right: 40, bottom: 40, left: 40};
    return wide ? {top: 84, right: 84, bottom: 64, left: Math.min(panel.offsetWidth + 56, el.clientWidth * .6)}
      : {top: 72, right: 40, bottom: Math.min(panel.offsetHeight + 36, el.clientHeight * .62), left: 40};
  }
  function frameRoute(map, el, duration) {
    const bounds = route.reduce((b, point) => b.extend(point), new maplibregl.LngLatBounds(route[0], route[0]));
    const camera = map.cameraForBounds(bounds, {padding: framing(el), bearing: BEARING, maxZoom: 15.2});
    if (camera) map.easeTo({...camera, zoom: Math.min(15.4, camera.zoom + (el.clientWidth >= 620 ? .45 : .75)), pitch: PITCH, bearing: BEARING, duration: calm.matches ? 0 : duration, easing: t => 1 - Math.pow(1 - t, 3)});
  }

  function initialize() {
    document.querySelectorAll('.af-map[data-map]:not([data-ready])').forEach(el => {
      if (!window.maplibregl) return;
      el.dataset.ready = 'true';
      // Gestos cooperativos: la rueda y un dedo siguen moviendo el chat; para el mapa, Cmd/Ctrl + rueda o dos dedos.
      const map = new maplibregl.Map({container: el, style: styleUrl(), center: route[0], zoom: 13, pitch: calm.matches ? PITCH : 20, bearing: calm.matches ? BEARING : 0, maxPitch: 70, cooperativeGestures: true, attributionControl: false});
      map.addControl(new maplibregl.AttributionControl({compact: true}), 'bottom-right');
      const controls = document.createElement('div');
      controls.className = 'af-map-controls';
      controls.setAttribute('role', 'group');
      controls.setAttribute('aria-label', 'Controles del mapa');
      const status = document.createElement('span');
      status.className = 'af-map-control-status';
      status.setAttribute('role', 'status');
      let touched = false, ready = false;
      map.on('dragstart', event => { if (event.originalEvent) touched = true; });
      const actions = [
        ['add', 'Acercar mapa', () => { touched = true; map.zoomIn(); }],
        ['minus', 'Alejar mapa', () => { touched = true; map.zoomOut(); }],
        ['gps', 'Centrar la ruta', () => { touched = false; frameRoute(map, el, 900); }]
      ];
      actions.forEach(([icon, label, action]) => {
        const button = document.createElement('button');
        button.type = 'button'; button.className = 'af-map-control';
        button.setAttribute('aria-label', label); button.title = label;
        const image = document.createElement('img');
        image.src = `assets/map-controls/${icon}.svg`; image.alt = ''; image.width = 20; image.height = 20;
        button.append(image); button.addEventListener('click', action); controls.append(button);
      });
      el.append(controls, status);
      const marker = (type, label, html, options) => {
        const pin = document.createElement('span');
        pin.className = `af-map-pin ${type}`; pin.innerHTML = html; pin.setAttribute('aria-label', label);
        new maplibregl.Marker({element: pin, ...options}).setLngLat(type === 'origin' ? route[0] : route.at(-1)).addTo(map);
        return pin;
      };
      marker('origin', 'Origen de ejemplo', '<span></span>', {anchor: 'center', pitchAlignment: 'map', rotationAlignment: 'map'});
      const ripple = marker('ripple', '', '<span></span>', {anchor: 'center', pitchAlignment: 'map', rotationAlignment: 'map'}).firstElementChild;
      ripple.parentElement.removeAttribute('aria-label'); ripple.parentElement.setAttribute('aria-hidden', 'true');
      marker('destination', 'Destino de ejemplo', PIN, {anchor: 'bottom', offset: [0, 2]});
      map.on('style.load', () => drawRoute(map));
      document.addEventListener('antonia:theme', () => { if (el.isConnected) map.setStyle(styleUrl(), {diff: false}); });
      map.once('load', () => {
        ready = true;
        el.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show');
        frameRoute(map, el, 1600);
        animateRoute(map, el, () => ripple.animate([{transform: 'scale(.3)', opacity: .7}, {transform: 'scale(1)', opacity: 0}], {duration: 900, easing: 'cubic-bezier(.2, .7, .3, 1)'}));
      });
      map.on('error', () => { el.dataset.mapError = 'true'; });
      el.addEventListener('antonia:panel', () => { if (!touched && ready) frameRoute(map, el, 600); });
      let width = el.clientWidth;
      if ('ResizeObserver' in window) new ResizeObserver(() => {
        map.resize();
        if (el.clientWidth !== width) { width = el.clientWidth; if (!touched && ready) frameRoute(map, el, 0); }
      }).observe(el);
    });
  }
  new MutationObserver(initialize).observe(document.documentElement, {childList: true, subtree: true});
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize); else initialize();
})();
