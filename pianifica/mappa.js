// Mappa del pianificatore (Leaflet). Generica, legge solo lo stato che le passa la pagina.
// window.PianificaMappa.crea(contenitore, { t, lingua, onHover }) → { disegna, evidenzia, zoomKm, invalida, distruggi }
// Regola delle mappe: mai `position` sugli elementi dei marker, mai riassegnare className a un marker già in mappa.
(function () {
  'use strict';
  var RISERVA = {
    it: { mp_topo: 'Topografica', mp_cyclosm: 'CyclOSM', mp_osm: 'OpenStreetMap', mp_satellite: 'Satellite',
          mp_paesi: 'Paesi', mp_notti: 'Notti', mp_dormire: 'Dove dormire', mp_zone: 'Zone', mp_nomi: 'Nomi',
          mp_schermo: 'Schermo intero', mp_esci: 'Esci dallo schermo intero', mp_partenza: 'Partenza', mp_arrivo: 'Arrivo',
          mp_notte: 'Notte', mp_traghetto: 'Trasferimento', mp_3d: '3D' },
    en: { mp_topo: 'Topographic', mp_cyclosm: 'CyclOSM', mp_osm: 'OpenStreetMap', mp_satellite: 'Satellite',
          mp_paesi: 'Towns', mp_notti: 'Nights', mp_dormire: 'Where to sleep', mp_zone: 'Zones', mp_nomi: 'Names',
          mp_schermo: 'Full screen', mp_esci: 'Exit full screen', mp_partenza: 'Start', mp_arrivo: 'Finish',
          mp_notte: 'Night', mp_traghetto: 'Transfer', mp_3d: '3D' }
  };
  var CSS = '.mp-box{width:100%}.mp-carta{width:100%;height:440px;border-radius:10px;overflow:hidden;background:#e8e4da}' +
    '.mp-box.mp-pieno{position:fixed;inset:0;z-index:9999;background:var(--fondo,#f7f3eb);padding:8px;box-sizing:border-box;display:flex;flex-direction:column}' +
    '.mp-box.mp-pieno .mp-carta{flex:1;height:auto}' +
    '.mp-pulsanti{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}' +
    '.mp-pulsanti button{font:500 13px var(--font-testo,Inter,system-ui,sans-serif);padding:6px 11px;border-radius:999px;border:1px solid var(--primario,#a80030);' +
    'background:var(--carta,#fff);color:var(--primario,#a80030);cursor:pointer}' +
    '.mp-pulsanti button[aria-pressed="true"]{background:var(--primario,#a80030);color:#fff}' +
    '.mp-pallino{width:8px;height:8px;border-radius:50%;background:#fff;border:2px solid var(--inchiostro,#241419);box-sizing:border-box}' +
    '.mp-notte-c{width:24px;height:24px;border-radius:50%;background:var(--primario,#a80030);color:#fff;border:2px solid #fff;box-sizing:border-box;' +
    'font:700 12px/20px var(--font-testo,Inter,system-ui,sans-serif);text-align:center;box-shadow:0 1px 3px rgba(0,0,0,.4)}' +
    '.mp-quad{width:20px;height:20px;background:var(--accento,#b8860b);color:#fff;border:2px solid #fff;box-sizing:border-box;' +
    'font:700 10px/16px var(--font-testo,Inter,system-ui,sans-serif);text-align:center;box-shadow:0 1px 2px rgba(0,0,0,.35)}' +
    '.mp-quad.mp-fuori{background:var(--spento,#5c4a4e)}' +
    '.mp-rombo{width:14px;height:14px;background:var(--accento,#b8860b);border:2px solid #fff;box-sizing:border-box;transform:rotate(45deg)}' +
    '.mp-estremo{width:22px;height:22px;border-radius:4px;background:var(--inchiostro,#241419);color:#fff;border:2px solid #fff;box-sizing:border-box;' +
    'font:700 11px/18px var(--font-testo,Inter,system-ui,sans-serif);text-align:center}' +
    '.mp-nave{font-size:18px;line-height:22px;text-align:center}' +
    '.leaflet-tooltip.mp-nome{background:rgba(255,255,255,.85);border:0;box-shadow:none;padding:0 4px;font:500 11px var(--font-testo,Inter,system-ui,sans-serif);color:var(--inchiostro,#241419)}' +
    '.leaflet-tooltip.mp-nome:before{display:none}' +
    '.mp-senza-nomi .leaflet-tooltip.mp-nome{display:none}';

  function stile() {
    if (document.getElementById('mp-stile')) { return; }
    var s = document.createElement('style'); s.id = 'mp-stile'; s.textContent = CSS; document.head.appendChild(s);
  }

  function crea(contenitore, opz) {
    opz = opz || {};
    stile();
    function lingua() { var l = typeof opz.lingua === 'function' ? opz.lingua() : opz.lingua; return l === 'en' ? 'en' : 'it'; }
    function T(k) { var v = opz.t ? opz.t(k) : k; if (v == null || v === k) { v = RISERVA[lingua()][k] || k; } return v; }
    var Lf = window.L;
    var box = document.createElement('div'); box.className = 'mp-box';
    var carta = document.createElement('div'); carta.className = 'mp-carta';
    var barra = document.createElement('div'); barra.className = 'mp-pulsanti';
    contenitore.innerHTML = ''; box.appendChild(carta); box.appendChild(barra); contenitore.appendChild(box);
    if (!Lf) {
      return { disegna: function () { }, evidenzia: function () { }, zoomKm: function () { }, invalida: function () { }, distruggi: function () { contenitore.innerHTML = ''; } };
    }
    var map = Lf.map(carta, { zoomControl: true, scrollWheelZoom: true, zoomSnap: 0.25 });
    var esri = 'https://server.arcgisonline.com/ArcGIS/rest/services/';
    var livelli = {};
    livelli[T('mp_topo')] = Lf.tileLayer(esri + 'World_Topo_Map/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: 'Tiles © Esri' });
    livelli[T('mp_cyclosm')] = Lf.tileLayer('https://{s}.tile-cyclosm.openstreetmap.fr/cyclosm/{z}/{x}/{y}.png', { subdomains: 'abc', maxZoom: 20, attribution: '© OpenStreetMap contributors · CyclOSM' });
    livelli[T('mp_osm')] = Lf.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap contributors' });
    livelli[T('mp_satellite')] = Lf.tileLayer(esri + 'World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: 'Tiles © Esri' });
    livelli[T('mp_topo')].addTo(map);
    Lf.control.layers(livelli, null, { collapsed: true }).addTo(map);
    map.setView([20, 0], 2);

    var gruppi = { linea: Lf.layerGroup().addTo(map), paesi: Lf.layerGroup().addTo(map), dormire: Lf.layerGroup().addTo(map),
                   zone: Lf.layerGroup().addTo(map), notti: Lf.layerGroup().addTo(map), segno: Lf.layerGroup().addTo(map) };
    var acceso = { paesi: true, dormire: true, zone: true, notti: true, nomi: true };
    var S = null, primaVolta = true, segno = null;

    function colore(nome, riserva) { var v = getComputedStyle(contenitore).getPropertyValue(nome); return (v && v.trim()) || riserva; }
    function nomeDi(v) { return v == null ? '' : S.M.testo(v, lingua()); }
    function icona(classe, html, lato) {
      return Lf.divIcon({ className: classe, html: html || '', iconSize: [lato, lato], iconAnchor: [lato / 2, lato / 2] });
    }
    function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

    function tratti(p) {
      var out = [], start = 0, tr = (p.trasferimenti || []).slice().sort(function (a, b) { return a.iDopo - b.iDopo; });
      function pezzo(a, b) { var r = []; for (var i = a; i <= b && i < p.lat.length; i++) { r.push([p.lat[i], p.lon[i]]); } if (r.length > 1) { out.push(r); } }
      tr.forEach(function (t) { pezzo(start, t.iPrima); start = t.iDopo; });
      pezzo(start, p.lat.length - 1);
      return out;
    }

    function disegna(stato) {
      if (stato) { S = stato; }
      if (!S || !S.p) { return; }
      if (tre) { chiudi3d(); }
      var M = S.M, p = S.p, cP = colore('--primario', '#a80030');
      Object.keys(gruppi).forEach(function (k) { if (k !== 'segno') { gruppi[k].clearLayers(); } });
      // percorso
      var linee = tratti(p);
      linee.forEach(function (ll) {
        Lf.polyline(ll, { color: '#fff', weight: 6, opacity: 0.8, interactive: false }).addTo(gruppi.linea);
        Lf.polyline(ll, { color: cP, weight: 3.5, opacity: 1, interactive: false }).addTo(gruppi.linea);
        var presa = Lf.polyline(ll, { color: '#000', weight: 18, opacity: 0.001 }).addTo(gruppi.linea);
        presa.on('mousemove', function (e) {
          var r = M.kmVicinoA(p, e.latlng.lat, e.latlng.lng, 2);
          if (r) { mettiSegno(r.km); if (opz.onHover) { opz.onHover(r.km); } }
        });
        presa.on('mouseout', function () { mettiSegno(null); if (opz.onHover) { opz.onHover(null); } });
      });
      // trasferimenti
      (p.trasferimenti || []).forEach(function (t) {
        var a = [t.latPrima, t.lonPrima], b = [t.latDopo, t.lonDopo];
        Lf.polyline([a, b], { color: cP, weight: 2.5, dashArray: '6 6', opacity: 0.9, interactive: false }).addTo(gruppi.linea);
        Lf.marker([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], { icon: icona('mp-nave', '⛴', 22), keyboard: false })
          .bindTooltip(esc(T('mp_traghetto') + ' ' + nomeDi(t.da && t.da.nome) + ' → ' + nomeDi(t.a && t.a.nome)))
          .addTo(gruppi.linea);
      });
      // partenza e arrivo
      (p.nodi || []).forEach(function (n) {
        if (n.tipo !== 'partenza' && n.tipo !== 'arrivo') { return; }
        var sigla = n.tipo === 'partenza' ? '▶' : '■';
        Lf.marker([n.lat, n.lon], { icon: icona('mp-estremo', sigla, 22), zIndexOffset: 900 })
          .bindTooltip(esc(T(n.tipo === 'partenza' ? 'mp_partenza' : 'mp_arrivo') + ' · ' + nomeDi(n.nome)))
          .addTo(gruppi.linea);
      });
      // paesi
      (p.luoghi || []).forEach(function (o) {
        Lf.marker([o.lat, o.lon], { icon: icona('mp-pallino-i', '<div class="mp-pallino"></div>', 8), keyboard: false })
          .bindTooltip(esc(nomeDi(o.nome)), { permanent: true, direction: 'right', offset: [5, 0], className: 'mp-nome' })
          .addTo(gruppi.paesi);
      });
      // dove dormire fuori dai paesi e punti dell'evento
      var tipi = S.tipi || (S.piano && S.piano.tipi) || [];
      (p.fuori || []).forEach(function (f) {
        if (tipi.length && tipi.indexOf(f.cat) < 0) { return; }
        Lf.marker([f.lat, f.lon], { icon: icona('mp-quad-i', '<div class="mp-quad mp-fuori">' + esc(f.cat || '') + '</div>', 20) })
          .bindTooltip(esc(nomeDi(f.nome) || f.cat || '')).addTo(gruppi.dormire);
      });
      (p.punti || []).forEach(function (u) {
        Lf.marker([u.lat, u.lon], { icon: icona('mp-quad-i', '<div class="mp-quad">' + esc(u.sigla || '') + '</div>', 20), zIndexOffset: 500 })
          .bindTooltip(esc((u.sigla || '') + (u.n != null ? u.n : '') + ' · ' + nomeDi(u.nome))).addTo(gruppi.dormire);
      });
      // zone
      (p.zone || []).forEach(function (z) {
        Lf.marker([z.lat, z.lon], { icon: icona('mp-rombo-i', '<div class="mp-rombo"></div>', 14) }).addTo(gruppi.zone);
      });
      // notti
      ((S.piano && S.piano.notti) || []).forEach(function (nt) {
        var pt = (nt.lat != null && nt.lon != null) ? { lat: nt.lat, lon: nt.lon } : M.punto(p, nt.km);
        var nome = nt.nome != null ? nomeDi(nt.nome) : (nt.vicinoA ? nomeDi(nt.vicinoA.nome) : '');
        Lf.marker([pt.lat, pt.lon], { icon: icona('mp-notte-i', '<div class="mp-notte-c">' + nt.n + '</div>', 24), zIndexOffset: 1000 })
          .bindTooltip(esc(T('mp_notte') + ' ' + nt.n + (nome ? ' · ' + nome : '') + ' · km ' + M.num(nt.km, 1, lingua())))
          .addTo(gruppi.notti);
      });
      applicaAcceso();
      if (primaVolta) { primaVolta = false; zoomKm(null); }
    }

    function mettiSegno(km) {
      if (km == null || !S) { if (segno) { gruppi.segno.removeLayer(segno); segno = null; } return; }
      var pt = S.M.punto(S.p, km);
      if (!segno) {
        segno = Lf.circleMarker([pt.lat, pt.lon], { radius: 7, color: '#fff', weight: 2, fillColor: colore('--inchiostro', '#241419'), fillOpacity: 1, interactive: false });
        gruppi.segno.addLayer(segno);
      } else { segno.setLatLng([pt.lat, pt.lon]); }
    }

    function zoomKm(a, b) {
      if (!S || !S.p) { return; }
      var p = S.p, ll = [], i;
      for (i = 0; i < p.lat.length; i++) {
        if (a == null || (p.km[i] >= Math.min(a, b) && p.km[i] <= Math.max(a, b))) { ll.push([p.lat[i], p.lon[i]]); }
      }
      if (ll.length > 1) { map.fitBounds(Lf.latLngBounds(ll), { padding: [24, 24] }); }
    }

    function applicaAcceso() {
      ['paesi', 'dormire', 'zone', 'notti'].forEach(function (k) {
        if (acceso[k] && !map.hasLayer(gruppi[k])) { map.addLayer(gruppi[k]); }
        if (!acceso[k] && map.hasLayer(gruppi[k])) { map.removeLayer(gruppi[k]); }
      });
      carta.classList.toggle('mp-senza-nomi', !acceso.nomi);
    }

    // pulsanti sotto la mappa
    var bottoni = {};
    function bottone(chiave, testoK, azione, premuto) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = T(testoK);
      if (premuto != null) { b.setAttribute('aria-pressed', premuto ? 'true' : 'false'); }
      b.addEventListener('click', azione); barra.appendChild(b); bottoni[chiave] = b; return b;
    }
    ['paesi', 'notti', 'dormire', 'zone', 'nomi'].forEach(function (k) {
      bottone(k, 'mp_' + k, function () {
        acceso[k] = !acceso[k]; bottoni[k].setAttribute('aria-pressed', acceso[k] ? 'true' : 'false'); applicaAcceso();
      }, true);
    });
    function pieno() { return document.fullscreenElement === box || box.classList.contains('mp-pieno'); }
    bottone('schermo', 'mp_schermo', function () {
      if (pieno()) {
        if (document.fullscreenElement && document.exitFullscreen) { document.exitFullscreen(); } else { box.classList.remove('mp-pieno'); }
      } else if (box.requestFullscreen) {
        box.requestFullscreen().then(function () { box.classList.add('mp-pieno'); }, function () { box.classList.add('mp-pieno'); });
      } else { box.classList.add('mp-pieno'); }
      setTimeout(dopoSchermo, 120);
    });
    // 3D con MapLibre GL, caricato solo al primo tocco
    var tre = null, treDiv = null;
    function carica(tag, att) {
      return new Promise(function (ok, ko) {
        var n = document.createElement(tag); for (var k in att) { n[k] = att[k]; }
        n.onload = ok; n.onerror = ko; document.head.appendChild(n);
      });
    }
    function apri3d() {
      if (!S || !S.p) { return; }
      var p = S.p, cP = colore('--primario', '#a80030');
      var coords = tratti(p).map(function (ll) { return ll.map(function (x) { return [x[1], x[0]]; }); });
      var b = Lf.latLngBounds(tratti(p).reduce(function (a, x) { return a.concat(x); }, []));
      treDiv = document.createElement('div'); treDiv.className = 'mp-carta';
      box.insertBefore(treDiv, barra); carta.style.display = 'none';
      tre = new window.maplibregl.Map({
        container: treDiv, pitch: 60, maxPitch: 75,
        bounds: [[b.getWest(), b.getSouth()], [b.getEast(), b.getNorth()]], fitBoundsOptions: { padding: 30 },
        style: { version: 8,
          sources: {
            topo: { type: 'raster', tiles: [esri + 'World_Topo_Map/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 19, attribution: 'Tiles © Esri' },
            dem: { type: 'raster-dem', tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'], tileSize: 256, maxzoom: 14, encoding: 'terrarium' },
            linea: { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: coords } } }
          },
          layers: [ { id: 'topo', type: 'raster', source: 'topo' },
                    { id: 'linea', type: 'line', source: 'linea', paint: { 'line-color': cP, 'line-width': 4 }, layout: { 'line-join': 'round', 'line-cap': 'round' } } ],
          terrain: { source: 'dem', exaggeration: 1.5 } }
      });
      tre.addControl(new window.maplibregl.NavigationControl({ visualizePitch: true }));
      bottoni['3d'].setAttribute('aria-pressed', 'true');
    }
    function chiudi3d() {
      if (tre) { tre.remove(); tre = null; }
      if (treDiv) { box.removeChild(treDiv); treDiv = null; }
      carta.style.display = ''; map.invalidateSize();
      bottoni['3d'].setAttribute('aria-pressed', 'false');
    }
    bottone('3d', 'mp_3d', function () {
      if (tre) { chiudi3d(); return; }
      if (window.maplibregl) { apri3d(); return; }
      Promise.all([
        carica('link', { rel: 'stylesheet', href: 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css' }),
        carica('script', { src: 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js' })
      ]).then(apri3d, function () { bottoni['3d'].hidden = true; });
    }, false);
    barra.insertBefore(bottoni['3d'], bottoni.schermo);
    function dopoSchermo() {
      bottoni.schermo.textContent = T(pieno() ? 'mp_esci' : 'mp_schermo');
      map.invalidateSize();
      if (tre) { tre.resize(); }
    }
    document.addEventListener('fullscreenchange', function () {
      if (!document.fullscreenElement) { box.classList.remove('mp-pieno'); }
      setTimeout(dopoSchermo, 60);
    });

    return {
      disegna: disegna,
      evidenzia: function (km) { mettiSegno(km); },
      zoomKm: zoomKm,
      invalida: function () { map.invalidateSize(); },
      mappa: map,
      distruggi: function () { if (tre) { tre.remove(); tre = null; } map.remove(); contenitore.innerHTML = ''; }
    };
  }

  window.PianificaMappa = { crea: crea };
})();
