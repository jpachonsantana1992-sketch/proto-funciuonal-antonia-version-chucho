(() => {
  const route = [[-75.580997,6.24596],[-75.58101,6.245959],[-75.581063,6.245955],[-75.581112,6.245963],[-75.581179,6.246012],[-75.581255,6.246078],[-75.581326,6.246148],[-75.5814,6.246236],[-75.58147,6.246336],[-75.581538,6.246466],[-75.581599,6.246596],[-75.58164,6.24672],[-75.581664,6.24684],[-75.581673,6.247012],[-75.581663,6.24714],[-75.581629,6.24727],[-75.581588,6.247397],[-75.581534,6.247508],[-75.581201,6.247848],[-75.581146,6.247892],[-75.58109,6.247928],[-75.581024,6.247958],[-75.580961,6.247978],[-75.580925,6.247985],[-75.58088,6.24799],[-75.580827,6.247991],[-75.580746,6.247988],[-75.580504,6.247964],[-75.579433,6.247587],[-75.579282,6.247536],[-75.577946,6.247085],[-75.57715,6.246838],[-75.575655,6.246347],[-75.574581,6.246027],[-75.573619,6.245694],[-75.572778,6.245393],[-75.572687,6.24536],[-75.572564,6.245316],[-75.57183,6.245021],[-75.571604,6.244939],[-75.571522,6.244909],[-75.571431,6.244872],[-75.570912,6.244661],[-75.570829,6.244627],[-75.570758,6.2446],[-75.570699,6.244577],[-75.570671,6.244566],[-75.570039,6.244318],[-75.569893,6.24427],[-75.569787,6.244233],[-75.568829,6.243897],[-75.568295,6.243709],[-75.567844,6.243572],[-75.567783,6.243562],[-75.567737,6.243562],[-75.567672,6.243574],[-75.567613,6.243598],[-75.56757,6.243698],[-75.567517,6.243812],[-75.567495,6.243845],[-75.567455,6.243878],[-75.567393,6.243906],[-75.567332,6.243919],[-75.567215,6.243946],[-75.567126,6.243979],[-75.567076,6.244002],[-75.567041,6.24402],[-75.566896,6.244106],[-75.566805,6.244178],[-75.566742,6.244243],[-75.566703,6.244294],[-75.566638,6.244398],[-75.56656,6.244517],[-75.56655,6.244532],[-75.566502,6.244598],[-75.566321,6.24486],[-75.566298,6.244895],[-75.566206,6.245029],[-75.566132,6.245136],[-75.56589,6.245491],[-75.565867,6.245525],[-75.565849,6.245551],[-75.565409,6.246191],[-75.565391,6.246218],[-75.565371,6.246246],[-75.565064,6.246677],[-75.56496,6.246824],[-75.564857,6.246968],[-75.564839,6.246993],[-75.564828,6.24701],[-75.564816,6.247028],[-75.564808,6.24704],[-75.564792,6.247064],[-75.56474,6.247142],[-75.56453,6.247442],[-75.564355,6.247692],[-75.564115,6.248037],[-75.563793,6.248484],[-75.563667,6.24867],[-75.563645,6.248703],[-75.563613,6.248748],[-75.563585,6.248786],[-75.56355,6.248838],[-75.563535,6.248869],[-75.563481,6.24895],[-75.563086,6.249522],[-75.56306,6.249555],[-75.563023,6.249598],[-75.563001,6.249629],[-75.562817,6.249898],[-75.562494,6.250367],[-75.562361,6.25056],[-75.562345,6.250585],[-75.562389,6.250612],[-75.562588,6.250746],[-75.562773,6.250856],[-75.563375,6.251239],[-75.563422,6.251269],[-75.563473,6.251301],[-75.563543,6.251345],[-75.563582,6.251371],[-75.563622,6.251396],[-75.564322,6.251834],[-75.564344,6.251848],[-75.564734,6.252093],[-75.565018,6.252274],[-75.565292,6.252446],[-75.564957,6.252973]];
  function initialize() {
    document.querySelectorAll('.af-map[data-map]:not([data-ready])').forEach(el => {
      if (!window.maplibregl) return;
      el.dataset.ready = 'true';
      const map = new maplibregl.Map({container:el, style:'https://tiles.openfreemap.org/styles/dark', center:route[0], zoom:14, attributionControl:true});
      const controls = document.createElement('div');
      controls.className = 'af-map-controls';
      controls.setAttribute('role', 'group');
      controls.setAttribute('aria-label', 'Controles del mapa');
      const status = document.createElement('span');
      status.className = 'af-map-control-status';
      status.setAttribute('role', 'status');
      const actions = [
        ['add', 'Acercar mapa', () => map.zoomIn()],
        ['minus', 'Alejar mapa', () => map.zoomOut()],
        ['gps', 'Ir a mi ubicación', () => {
          if (!navigator.geolocation) { status.textContent = 'Ubicación no disponible en este navegador.'; return; }
          status.textContent = 'Buscando tu ubicación…';
          navigator.geolocation.getCurrentPosition(position => {
            status.textContent = '';
            map.flyTo({center: [position.coords.longitude, position.coords.latitude], zoom: 15});
          }, () => { status.textContent = 'No fue posible obtener tu ubicación.'; }, {timeout: 10000});
        }]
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
      map.on('load', () => {
        map.addSource('ruta-ejemplo', {type:'geojson', data:{type:'Feature', properties:{}, geometry:{type:'LineString', coordinates:route}}});
        map.addLayer({id:'ruta-halo',type:'line',source:'ruta-ejemplo',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#fefefe','line-width':11,'line-opacity':0.16}});
        map.addLayer({id:'ruta',type:'line',source:'ruta-ejemplo',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#fefefe','line-width':5}});
        for (const [coordinate,type] of [[route[0],'origin'],[route[route.length-1],'destination']]) {
          const pin=document.createElement('span'); pin.className='af-map-pin '+type; pin.innerHTML='<span></span>'; pin.setAttribute('aria-label',type==='origin'?'Origen de ejemplo':'Destino de ejemplo');
          new maplibregl.Marker({element:pin, anchor:'center'}).setLngLat(coordinate).addTo(map);
        }
        const bounds = route.reduce((b, point) => b.extend(point), new maplibregl.LngLatBounds(route[0], route[0]));
        map.fitBounds(bounds, {padding:36, maxZoom:15, duration:0});
      });
      map.on('error', () => { el.dataset.mapError = 'true'; });
      if ('ResizeObserver' in window) {
        new ResizeObserver(() => map.resize()).observe(el);
      }
    });
  }
  new MutationObserver(initialize).observe(document.documentElement, {childList:true,subtree:true});
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize); else initialize();
})();
