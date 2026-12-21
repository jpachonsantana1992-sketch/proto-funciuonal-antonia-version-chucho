// AntonIA · mapa del seguimiento. El mapa es el contenedor de la tarjeta y la información flota encima.
// Vista picada (perspectiva), ruta con resplandor y un destello que la recorre de origen a destino en bucle.
(() => {
  const baseRoute = [[-75.580997,6.24596],[-75.58101,6.245959],[-75.581063,6.245955],[-75.581112,6.245963],[-75.581179,6.246012],[-75.581255,6.246078],[-75.581326,6.246148],[-75.5814,6.246236],[-75.58147,6.246336],[-75.581538,6.246466],[-75.581599,6.246596],[-75.58164,6.24672],[-75.581664,6.24684],[-75.581673,6.247012],[-75.581663,6.24714],[-75.581629,6.24727],[-75.581588,6.247397],[-75.581534,6.247508],[-75.581201,6.247848],[-75.581146,6.247892],[-75.58109,6.247928],[-75.581024,6.247958],[-75.580961,6.247978],[-75.580925,6.247985],[-75.58088,6.24799],[-75.580827,6.247991],[-75.580746,6.247988],[-75.580504,6.247964],[-75.579433,6.247587],[-75.579282,6.247536],[-75.577946,6.247085],[-75.57715,6.246838],[-75.575655,6.246347],[-75.574581,6.246027],[-75.573619,6.245694],[-75.572778,6.245393],[-75.572687,6.24536],[-75.572564,6.245316],[-75.57183,6.245021],[-75.571604,6.244939],[-75.571522,6.244909],[-75.571431,6.244872],[-75.570912,6.244661],[-75.570829,6.244627],[-75.570758,6.2446],[-75.570699,6.244577],[-75.570671,6.244566],[-75.570039,6.244318],[-75.569893,6.24427],[-75.569787,6.244233],[-75.568829,6.243897],[-75.568295,6.243709],[-75.567844,6.243572],[-75.567783,6.243562],[-75.567737,6.243562],[-75.567672,6.243574],[-75.567613,6.243598],[-75.56757,6.243698],[-75.567517,6.243812],[-75.567495,6.243845],[-75.567455,6.243878],[-75.567393,6.243906],[-75.567332,6.243919],[-75.567215,6.243946],[-75.567126,6.243979],[-75.567076,6.244002],[-75.567041,6.24402],[-75.566896,6.244106],[-75.566805,6.244178],[-75.566742,6.244243],[-75.566703,6.244294],[-75.566638,6.244398],[-75.56656,6.244517],[-75.56655,6.244532],[-75.566502,6.244598],[-75.566321,6.24486],[-75.566298,6.244895],[-75.566206,6.245029],[-75.566132,6.245136],[-75.56589,6.245491],[-75.565867,6.245525],[-75.565849,6.245551],[-75.565409,6.246191],[-75.565391,6.246218],[-75.565371,6.246246],[-75.565064,6.246677],[-75.56496,6.246824],[-75.564857,6.246968],[-75.564839,6.246993],[-75.564828,6.24701],[-75.564816,6.247028],[-75.564808,6.24704],[-75.564792,6.247064],[-75.56474,6.247142],[-75.56453,6.247442],[-75.564355,6.247692],[-75.564115,6.248037],[-75.563793,6.248484],[-75.563667,6.24867],[-75.563645,6.248703],[-75.563613,6.248748],[-75.563585,6.248786],[-75.56355,6.248838],[-75.563535,6.248869],[-75.563481,6.24895],[-75.563086,6.249522],[-75.56306,6.249555],[-75.563023,6.249598],[-75.563001,6.249629],[-75.562817,6.249898],[-75.562494,6.250367],[-75.562361,6.25056],[-75.562345,6.250585],[-75.562389,6.250612],[-75.562588,6.250746],[-75.562773,6.250856],[-75.563375,6.251239],[-75.563422,6.251269],[-75.563473,6.251301],[-75.563543,6.251345],[-75.563582,6.251371],[-75.563622,6.251396],[-75.564322,6.251834],[-75.564344,6.251848],[-75.564734,6.252093],[-75.565018,6.252274],[-75.565292,6.252446],[-75.564957,6.252973]];
  // Recorridos de demostración. Cada guía tiene un tramo, sentido y encuadre propios.
  const demoRoutes = [
    baseRoute,
    baseRoute.slice(0, 78).map(([x, y]) => [x + .016, y - .01]),
    baseRoute.slice(21).reverse().map(([x, y]) => [x - .009, y + .013]),
    baseRoute.slice(46).map(([x, y]) => [x + .013, y + .012]),
    baseRoute.slice(8, 96).reverse().map(([x, y]) => [x - .014, y - .012])
  ];
  const routeFor = element => demoRoutes[Number(element.closest('.af-trk')?.dataset.routeVariant)] || demoRoutes[0];
  const routeFeature = coordinates => ({type: 'Feature', properties: {}, geometry: {type: 'LineString', coordinates}});
  const PITCH = 58, BEARING = 48;
  const TRAVEL = 2600, REST = 700, TAIL = .4, FRONT = .035; // Viaje de origen a destino y pausa (ms); largo de la cola y del frente (fracción de la ruta).
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  // El mapa sigue el tema: base oscura con ruta blanca, o base clara con ruta oscura.
  const light = () => document.documentElement.dataset.theme === 'light';
  const styleUrl = () => `https://tiles.openfreemap.org/styles/${light() ? 'positron' : 'dark'}`;
  const PIN = '<svg width="36" height="46" viewBox="0 0 36 46" aria-hidden="true"><path class="pin-body" d="M18 1.5c9.1 0 16.5 7.2 16.5 16.2 0 9.5-8.4 14.2-13.6 22.9-.9 1.6-1.6 3.9-2.9 3.9s-2-2.3-2.9-3.9C9.9 31.900 1.5 27.2 1.5 17.700 1.5 8.700 8.900 1.500 18 1.500Z"/></svg><img src="assets/logo.svg" width="11" height="16" alt="">';

  function drawRoute(map, route) {
    if (map.getSource('ruta-ejemplo')) return;
    const ink = light() ? '29,28,28' : '254,254,254';
    const layer = (id, paint) => map.addLayer({id, type: 'line', source: 'ruta-ejemplo', layout: {'line-cap': 'round', 'line-join': 'round'}, paint});
    const fade = (from, to) => ['interpolate', ['linear'], ['line-progress'], 0, `rgba(${ink},${from})`, 1, `rgba(${ink},${to})`];
    map.addSource('ruta-ejemplo', {type: 'geojson', lineMetrics: true, data: routeFeature(route)});
    // La línea baja un punto hacia el destino, como en la referencia, y así el destello se distingue sobre ella.
    layer('ruta', {'line-gradient': fade(light() ? .8 : .44, light() ? .62 : .32), 'line-width': 5});
  }

  // El resplandor se dibuja aparte, como un trazo desenfocado que calca la ruta en pantalla: las líneas anchas con blur
  // de MapLibre se pliegan sobre sí mismas en las curvas cerradas y dejan rayos fuera del trazo.
  function drawGlow(map, getRoute) {
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'af-map-glow'); svg.setAttribute('aria-hidden', 'true');
    const paths = ['wide', 'near'].map(name => { const path = document.createElementNS(NS, 'path'); path.setAttribute('class', name); svg.append(path); return path; });
    map.getCanvas().after(svg);
    const trace = () => {
      const d = 'M' + getRoute().map(point => { const p = map.project(point); return `${p.x.toFixed(1)} ${p.y.toFixed(1)}`; }).join('L');
      paths.forEach(path => path.setAttribute('d', d));
    };
    map.on('move', trace); map.on('resize', trace); trace();

    // Destello: un solo trazo que sigue la ruta, con la intensidad acumulada en pasos pequeños para que la cola se degrade
    // sin cortes ni puntos en las curvas. Una capa nítida del ancho de la línea y otra desenfocada para su luz.
    let previousRoute, stops;
    const STEPS = 28;
    const layers = [['halo', 1], ['core', Math.min(2, devicePixelRatio || 1)]].map(([name, ratio]) => {
      const canvas = document.createElement('canvas');
      canvas.className = `af-map-spark ${name}`; canvas.setAttribute('aria-hidden', 'true'); svg.after(canvas);
      return {name, ratio, canvas, ctx: canvas.getContext('2d')};
    });
    return head => {
      const route = getRoute();
      if (route !== previousRoute) {
        const flat = route.map(point => maplibregl.MercatorCoordinate.fromLngLat(point)), at = [0];
        for (let i = 1; i < flat.length; i++) at.push(at[i - 1] + Math.hypot(flat[i].x - flat[i - 1].x, flat[i].y - flat[i - 1].y));
        stops = at.map(d => d / at.at(-1));
        previousRoute = route;
      }
      const box = map.getContainer(), w = box.clientWidth, h = box.clientHeight, dark = !light(), on = head > 0 && head - TAIL < 1;
      const points = on ? route.map(point => map.project(point)) : [];
      const spot = t => {
        const i = Math.max(1, stops.findIndex(stop => stop >= t)), k = (t - stops[i - 1]) / (stops[i] - stops[i - 1] || 1);
        return [points[i - 1].x + (points[i].x - points[i - 1].x) * k, points[i - 1].y + (points[i].y - points[i - 1].y) * k];
      };
      for (const {name, ratio, canvas, ctx} of layers) {
        if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) { canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); }
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0); ctx.clearRect(0, 0, w, h);
        if (!on) continue;
        const core = name === 'core', peak = core ? 1 : dark ? .8 : .4;
        ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = core ? (dark ? 4.5 : 3) : 9;
        ctx.strokeStyle = core || dark ? '#fff' : '#1d1c1c';
        let before = 0;
        for (let n = 1; n <= STEPS; n++) {
          const k = n / STEPS, level = Math.min(.995, peak * k * k), from = Math.max(0, head - TAIL * (1 - k)), to = Math.min(1, head + FRONT * (1 - k));
          const alpha = 1 - (1 - level) / (1 - before); before = level;
          if (from >= 1 || to <= from) continue;
          ctx.globalAlpha = alpha; ctx.beginPath(); ctx.moveTo(...spot(from));
          stops.forEach((stop, i) => { if (stop > from && stop < to) ctx.lineTo(points[i].x, points[i].y); });
          ctx.lineTo(...spot(to)); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    };
  }

  function animateRoute(map, el, glow, arrive) {
    let raf = 0, visible = false, start = 0, arrived = false;
    const active = () => visible && !document.hidden && !calm.matches && !el.closest('.is-past');
    function frame(now) {
      raf = 0;
      if (!active() || !el.isConnected) { start = 0; return glow(-1); }
      start ||= now;
      // Velocidad constante; al llegar, la cola termina de entrar en el destino al mismo ritmo.
      const head = ((now - start) % (TRAVEL * (1 + TAIL) + REST)) / TRAVEL;
      glow(head);
      if (head < 1) arrived = false; else if (!arrived) { arrived = true; arrive(); }
      raf = requestAnimationFrame(frame);
    }
    const wake = () => { if (!raf && active()) raf = requestAnimationFrame(frame); };
    const observer = new IntersectionObserver(entries => { visible = entries.at(-1).isIntersecting; wake(); }, {threshold: .05});
    observer.observe(el);
    document.addEventListener('visibilitychange', wake); calm.addEventListener('change', wake);
    map.on('style.load', wake);
    wake();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', wake);
      calm.removeEventListener('change', wake);
    };
  }

  // Deja la ruta en la zona que el panel no tapa: a su derecha en escritorio, encima en móvil.
  function framing(el) {
    const panel = el.closest('.af-trk')?.querySelector('.af-trk-panel');
    if (!panel) return {top: 40, right: 40, bottom: 40, left: 40};
    return {top: 72, right: 72, bottom: Math.min(panel.offsetHeight + 40, el.clientHeight * .7), left: 72};
  }
  function frameRoute(map, el, route, duration) {
    const bounds = route.reduce((b, point) => b.extend(point), new maplibregl.LngLatBounds(route[0], route[0]));
    const camera = map.cameraForBounds(bounds, {padding: framing(el), bearing: BEARING, maxZoom: 15.2});
    const destination = route.at(-1);
    map.easeTo({
      ...camera,
      center: camera?.center ?? destination,
      zoom: camera ? Math.min(15.4, camera.zoom + (el.clientWidth >= 620 ? .45 : .3)) : 13.5,
      pitch: PITCH, bearing: BEARING, duration: calm.matches ? 0 : duration,
      easing: t => 1 - Math.pow(1 - t, 3)
    });
  }

  const activeMaps = new Map();
  function initialize() {
    for (const [element, dispose] of activeMaps) {
      if (element.isConnected) continue;
      activeMaps.delete(element);
      dispose();
    }
    document.querySelectorAll('.af-map[data-map]:not([data-ready])').forEach(el => {
      if (!window.maplibregl) return;
      el.dataset.ready = 'true';
      let route = routeFor(el);
      // Gestos cooperativos: la rueda y un dedo siguen moviendo el chat; para el mapa, Cmd/Ctrl + rueda o dos dedos.
      const map = new maplibregl.Map({container: el, style: styleUrl(), center: route[0], zoom: 13, pitch: calm.matches ? PITCH : 20, bearing: calm.matches ? BEARING : 0, maxPitch: 70, cooperativeGestures: true, attributionControl: false});
      const listeners = new AbortController();
      const options = {signal: listeners.signal};
      let stopAnimation;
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
        ['gps', 'Centrar la ruta', () => { touched = false; frameRoute(map, el, route, 900); }]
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
      const marker = (type, label, html, options, point) => {
        const pin = document.createElement('span');
        pin.className = `af-map-pin ${type}`; pin.innerHTML = html; pin.setAttribute('aria-label', label);
        const pinMarker = new maplibregl.Marker({element: pin, ...options});
        pinMarker.setLngLat(point).addTo(map);
        return pinMarker;
      };
      const origin = marker('origin', 'Origen de ejemplo', '<span></span>', {anchor: 'center', pitchAlignment: 'map', rotationAlignment: 'map'}, route[0]);
      const rippleMarker = marker('ripple', '', '<span></span>', {anchor: 'center', pitchAlignment: 'map', rotationAlignment: 'map'}, route.at(-1));
      const ripple = rippleMarker.getElement().firstElementChild;
      ripple.parentElement.removeAttribute('aria-label'); ripple.parentElement.setAttribute('aria-hidden', 'true');
      const destination = marker('destination', 'Destino de ejemplo', PIN, {anchor: 'bottom', offset: [0, 2]}, route.at(-1));
      map.on('style.load', () => drawRoute(map, route));
      el.addEventListener('antonia:guide', () => {
        const next = routeFor(el);
        if (next === route) return;
        route = next;
        touched = false;
        origin.setLngLat(route[0]);
        rippleMarker.setLngLat(route.at(-1));
        destination.setLngLat(route.at(-1));
        map.getSource('ruta-ejemplo')?.setData(routeFeature(route));
        frameRoute(map, el, route, 950);
      }, options);
      document.addEventListener('antonia:theme', () => { if (el.isConnected) map.setStyle(styleUrl(), {diff: false}); }, options);
      // Si se cae la conexión, el mapa se vuelve a pedir al recuperarla.
      addEventListener('online', () => { if (el.isConnected && el.dataset.mapError) { delete el.dataset.mapError; map.setStyle(styleUrl(), {diff: false}); } }, options);
      map.once('load', () => {
        ready = true;
        const glow = drawGlow(map, () => route);
        el.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show');
        frameRoute(map, el, route, 1600);
        stopAnimation = animateRoute(map, el, glow, () => ripple.animate([{transform: 'scale(.3)', opacity: .7}, {transform: 'scale(1)', opacity: 0}], {duration: 900, easing: 'cubic-bezier(.2, .7, .3, 1)'}));
      });
      map.on('error', () => { el.dataset.mapError = 'true'; });
      el.addEventListener('antonia:panel', () => { if (!touched && ready) frameRoute(map, el, route, 600); }, options);
      let width = el.clientWidth, height = el.clientHeight, settle = 0;
      const observer = 'ResizeObserver' in window ? new ResizeObserver(() => {
        map.resize();
        if (el.clientWidth !== width) { width = el.clientWidth; if (!touched && ready) frameRoute(map, el, route, 0); }
        // Al contraerse o expandirse la sección, la ruta se reencuadra cuando la altura se asienta.
        if (el.clientHeight !== height) { height = el.clientHeight; clearTimeout(settle); settle = setTimeout(() => { if (!touched && ready) frameRoute(map, el, route, 320); }, 160); }
      }) : null;
      observer?.observe(el);
      activeMaps.set(el, () => {
        listeners.abort();
        observer?.disconnect();
        stopAnimation?.();
        map.remove();
      });
    });
  }
  new MutationObserver(initialize).observe(document.documentElement, {childList: true, subtree: true});
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize); else initialize();
})();
