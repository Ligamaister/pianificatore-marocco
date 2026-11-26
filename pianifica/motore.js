// Motore del pianificatore «Pianifica il tuo viaggio». Generico, funzioni pure, nessun DOM.
// Legge solo le strutture di evento.js (window.PIANIFICA_EVENTO) e dati.js (window.PIANIFICA_DATI).
// API, regole e costanti in pianifica/LEGGIMI.md, sezione «Il motore». Prove in pianifica/test.html.
(function (radice, fabbrica) {
  'use strict';
  var M = fabbrica();
  if (typeof module === 'object' && module && module.exports) { module.exports = M; }
  if (radice) { radice.PianificaMotore = M; }
}(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function () {
  'use strict';

  var VERSIONE = '1.0';

  // ================================================================ costanti
  // Predefiniti presi dalle regole del pianificatore smontato (spec, §17). Un evento li cambia con
  // "soglie": { "rampa_pct": 8, ... } in evento.js (chiavi in minuscolo, stessi nomi).
  var COSTANTI = {
    PASSO_KM: 0.5,                    // passo del profilo e di tutte le analisi
    SALITA_PER_KM: 100,               // fatica = km + salita / 100
    NOTTE_DISTANZA_KM: 1,             // notti ad almeno 1 km fra loro, dalla partenza e dall'arrivo
    V_PASSO_KM: 5,                    // bivacchi virtuali ogni 5 km
    V_DA_KM: 5,                       // dal km 5
    V_MARGINE_FINE_KM: 2,             // finché il km è minore della lunghezza meno 2
    V_SENZA_POSTI_KM: 15,             // solo dove non c'è un posto vero a meno di 15 km
    V_PENALITA: 225,                  // 15 al quadrato, 0 se il bivacco è l'unico tipo
    RIPIEGO_V_KM: 20,                 // ripiego, bivacco libero se il posto migliore è oltre 20 km dal bersaglio
    TRASCINA_V_KM: 3,                 // trascinamento, bivacco libero se il posto più vicino è oltre 3 km
    TRASCINA_ARROTONDA_KM: 0.5,       // e la notte libera va al mezzo km più vicino
    TASTIERA_V_KM: 5,                 // frecce, passo del bivacco libero
    RITROVA_KM: 0.05,                 // una notte a mano ritrova il suo posto entro 50 m
    FUORI_ESTREMI_KM: 0.5,            // strutture fuori paese escluse a 0,5 km dagli estremi
    FUORI_DEVIAZIONE_ESTREMI_KM: 3,   // 3 km se richiedono una deviazione (campo dev_km)
    GIORNI_KM_OPZIONI: 45,            // giorni da 1 a max(3, min(12, arrotonda(km / 45)))
    GIORNI_TETTO: 12,
    GIORNI_MINIMO_MAX: 3,
    GIORNI_KM_PROPOSTA: 85,           // proposta = opzione più vicina a km / 85, a parità la minore
    TAPPA_LUNGA: 1.4,                 // avviso per le tappe oltre 1,4 volte la media in km
    RAMPA_PCT: 7,                     // rampa dura, almeno 7 %
    RAMPA_KM: 1,                      // su una finestra di 1 km
    LISCIA_PUNTI: 5,                  // salite, media mobile centrata di 5 punti
    SALITA_ZIGZAG_M: 25,              // salite, discese tollerate fino a 25 m
    SALITA_MIN_M: 100,
    SALITA_MIN_PCT: 5,
    GRANDE_ZIGZAG_M: 60,              // grandi salite, discese tollerate fino a 60 m
    GRANDE_MIN_M: 300,
    GRANDE_MIN_PCT: 1,
    GRANDE_COINCIDE_KM: 1.5,          // grande scartata se coincide con una salita (estremi entro 1,5 km)
    PIANO_PASSI: 4,                   // taglio del piano, 4 passi (2 km)
    PIANO_MIN_M: 30,                  // con meno di 30 m guadagnati
    DUREZZA_DURA: 10,                 // durezza = dislivello x pendenza / 100
    DUREZZA_MEDIA: 5,
    CON_DISCESE_M: 20,                // «accumulati, con qualche discesa» se accumulata > netta + 20 m
    RAMPA_PIU_DURA_PUNTI: 1,          // «rampa più dura» se almeno 1 punto sopra la media
    FIATO_DISCESA_M: 60,              // salita più grande d'un fiato, discese tollerate sotto i 60 m
    FIATO_MIN_M: 60,                  // mostrata da 60 m in su
    VICINO_KM: 15,                    // paese vicino per cursore, punto più alto, zona, salita più grande
    VICINO_SALITE_KM: 3,              // nomi delle salite
    VICINO_RAMPE_KM: 2,               // nomi delle rampe
    NODO_LUOGO_KM: 2,                 // nome della partenza e dell'arrivo di un percorso
    BUCHI_SOGLIE: [20, 30, 40, 60],
    BUCHI_SOGLIA: 30,
    METEO_GIORNI: 16,                 // previsione fino a 16 giorni (oggi più 15)
    METEO_INDICATIVA_GIORNI: 7,       // oltre 7 giorni la riga è indicativa
    VENTO_CONTRO_GRADI: 60,
    VENTO_FAVORE_GRADI: 120,
    ROTTA_MIN_KM: 1,                  // senso della tappa solo se inizio e fine distano almeno 1 km
    STESSO_PASSAGGIO_KM: 1,           // la stessa voce a meno di 1 km nel composto è lo stesso passaggio
    ZONA_MIN_KM: 0.5,
    SALTO_SENZA_TRASFERIMENTO_KM: 2   // due pezzi staccati di più di 2 km senza trasferimento, avviso
  };

  var TIPI_STRUTTURA = ['H', 'C', 'R'];
  var TIPI_MOTORE = ['H', 'C', 'R', 'V'];
  var SERVIZI = ['acqua', 'mangiare', 'negozio', 'dormire', 'farmacia', 'officina'];
  var COLONNE = ['acqua', 'mangiare', 'negozio', 'dormire', 'officina', 'farmacia', 'treno'];
  var SPINTA_KM = 0.001;              // una voce sul primo punto dopo un trasferimento sta 1 m dopo
  var EPS = 1e-9;

  function costanti(evento) {
    var c = {}, k;
    for (k in COSTANTI) { if (has(COSTANTI, k)) { c[k] = Array.isArray(COSTANTI[k]) ? COSTANTI[k].slice() : COSTANTI[k]; } }
    var s = evento && evento.soglie;
    if (s && typeof s === 'object') {
      for (k in s) {
        if (!has(s, k)) { continue; }
        var K = String(k).toUpperCase(), v = s[k];
        if (!has(COSTANTI, K)) { continue; }
        if (typeof COSTANTI[K] === 'number' && typeof v === 'number' && isFinite(v)) { c[K] = v; }
        else if (Array.isArray(COSTANTI[K]) && Array.isArray(v)) { c[K] = v.slice(); }
      }
    }
    return c;
  }

  // ================================================================ attrezzi
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function clamp(x, a, b) { return x < a ? a : (x > b ? b : x); }
  function unici(a) { var o = []; for (var i = 0; i < a.length; i++) { if (o.indexOf(a[i]) < 0) { o.push(a[i]); } } return o; }
  function perKm(a, b) { return a.km - b.km; }
  function lerp(a, b, t) { return a + (b - a) * t; }

  // primo indice con arr[i] >= x
  function primoNonMinore(arr, x, lo, hi) {
    lo = lo || 0; hi = hi == null ? arr.length : hi;
    while (lo < hi) { var m = (lo + hi) >>> 1; if (arr[m] < x) { lo = m + 1; } else { hi = m; } }
    return lo;
  }
  // primo indice con arr[i] > x
  function primoMaggiore(arr, x, lo, hi) {
    lo = lo || 0; hi = hi == null ? arr.length : hi;
    while (lo < hi) { var m = (lo + hi) >>> 1; if (arr[m] <= x) { lo = m + 1; } else { hi = m; } }
    return lo;
  }
  // indice del valore più vicino a x in un array ordinato, -1 se vuoto
  function piuVicinoKm(arr, x) {
    if (!arr.length) { return -1; }
    var i = primoNonMinore(arr, x);
    if (i <= 0) { return 0; }
    if (i >= arr.length) { return arr.length - 1; }
    return (x - arr[i - 1] <= arr[i] - x) ? i - 1 : i;
  }

  var R_TERRA = 6371.0088, RAD = Math.PI / 180;
  function distKm(a1, o1, a2, o2) {
    var p1 = a1 * RAD, p2 = a2 * RAD, dp = p2 - p1, dl = (o2 - o1) * RAD;
    var h = Math.sin(dp / 2) * Math.sin(dp / 2) + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) * Math.sin(dl / 2);
    return 2 * R_TERRA * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  // direzione iniziale lungo il cerchio massimo, gradi da nord in senso orario
  function rotta(a1, o1, a2, o2) {
    var p1 = a1 * RAD, p2 = a2 * RAD, dl = (o2 - o1) * RAD;
    var y = Math.sin(dl) * Math.cos(p2), x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
    return (Math.atan2(y, x) / RAD + 360) % 360;
  }

  // testo di un campo che può essere stringa o { it, en, ... }
  function testo(v, lingua) {
    if (v == null) { return ''; }
    if (typeof v !== 'object') { return String(v); }
    if (lingua && v[lingua] != null && v[lingua] !== '') { return String(v[lingua]); }
    for (var k in v) { if (has(v, k) && v[k] != null && v[k] !== '' && typeof v[k] !== 'object') { return String(v[k]); } }
    return '';
  }

  // numeri. Italiano 1.065 e 14,5, inglese 1,065 e 14.5, senza «,0» finale
  var SEPARATORI = { it: ['.', ','], en: [',', '.'], es: ['.', ','], de: ['.', ','], fr: [' ', ','], pt: ['.', ','], nl: ['.', ','], ca: ['.', ','] };
  function num(x, decimali, lingua) {
    if (x == null || typeof x !== 'number' || !isFinite(x)) { return ''; }
    var d = decimali > 0 ? Math.floor(decimali) : 0, s = SEPARATORI[lingua] || SEPARATORI.it;
    var f = Math.pow(10, d), v = Math.round(Math.abs(x) * f + 1e-9) / f;
    var t = v.toFixed(d).split('.'), intero = t[0], dec = (t[1] || '').replace(/0+$/, '');
    intero = intero.replace(/\B(?=(\d{3})+(?!\d))/g, s[0]);
    return (x < 0 && v > 0 ? '-' : '') + intero + (dec ? s[1] + dec : '');
  }
  function pct(x, lingua) { return num(x, 1, lingua) + ' %'; }

  function forma(t, v) {
    return String(t == null ? '' : t).replace(/\{(\w+)\}/g, function (m, k) { return v && v[k] != null ? String(v[k]) : ''; });
  }
  function pulisci(s) {
    return String(s).replace(/\s+/g, ' ').replace(/^(\s*·\s*)+/, '').replace(/(\s*·\s*)+$/, '').replace(/(\s·\s)(\s*·\s*)+/g, ' · ').trim();
  }
  function slug(s) {
    var t = String(s == null ? '' : s);
    if (t.normalize) { t = t.normalize('NFKD'); }
    return t.replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }

  // ================================================================ tratti di dati.js
  function kmFine(T) { return T.km.length ? T.km[T.km.length - 1] : 0; }

  function puntoTratto(T, k) {
    var km = T.km, n = km.length, i;
    if (!(k > km[0])) { i = 0; }
    else if (k >= km[n - 1]) { i = n - 1; }
    else {
      i = primoNonMinore(km, k);
      if (km[i] !== k) {
        var j = i - 1, d = km[i] - km[j], t = d > 0 ? (k - km[j]) / d : 1;
        return { km: k, lat: lerp(T.lat[j], T.lat[i], t), lon: lerp(T.lon[j], T.lon[i], t), ele: lerp(T.ele[j], T.ele[i], t),
                 su: lerp(T.su[j], T.su[i], t), giu: lerp(T.giu[j], T.giu[i], t) };
      }
    }
    return { km: k, lat: T.lat[i], lon: T.lon[i], ele: T.ele[i], su: T.su[i], giu: T.giu[i] };
  }

  function risolviKm(v, predefinito, tratto, T, dati, chi) {
    if (v == null || v === '') { v = predefinito; }
    if (typeof v === 'number' && isFinite(v)) { return clamp(v, 0, kmFine(T)); }
    if (v === 'inizio') { return 0; }
    if (v === 'fine') { return kmFine(T); }
    var ag = dati.agganci && dati.agganci[v];
    if (!ag) { throw new Error(chi + ' · «' + v + '» non è un numero, inizio, fine o un aggancio risolto in dati.js'); }
    if (ag.tratto !== tratto) { throw new Error(chi + ' · l\'aggancio «' + v + '» sta sul tratto «' + ag.tratto + '» e non su «' + tratto + '»'); }
    return clamp(ag.km, 0, kmFine(T));
  }

  function luogoTrasf(x) {
    if (!x) { return { nome: null, lat: null, lon: null }; }
    return { nome: x.nome != null ? x.nome : null, lat: typeof x.lat === 'number' ? x.lat : null, lon: typeof x.lon === 'number' ? x.lon : null };
  }

  // ================================================================ composizione
  // specs = [{ tratto, da, a, unito } | { trasferimento, inverso }] con da e a già in km del tratto
  function costruisci(evento, dati, specs) {
    var c = costanti(evento);
    var A = { lat: [], lon: [], ele: [], km: [], su: [], giu: [] };
    var pezzi = [], trasf = [], avvisi = [];
    var offKm = 0, offSu = 0, offGiu = 0, attesa = null, s, i;
    function metti(lat, lon, ele, km, su, giu) { A.lat.push(lat); A.lon.push(lon); A.ele.push(ele); A.km.push(km); A.su.push(su); A.giu.push(giu); }
    for (s = 0; s < specs.length; s++) {
      var sp = specs[s];
      if (sp.trasferimento != null) {
        var td = evento.trasferimenti && evento.trasferimenti[sp.trasferimento];
        if (!td) { throw new Error('il trasferimento «' + sp.trasferimento + '» non è in evento.js'); }
        var ult = A.km.length - 1;
        var t = { n: trasf.length, id: sp.trasferimento, tipo: td.tipo || 'trasferimento', km: offKm,
                  da: luogoTrasf(sp.inverso ? td.a : td.da), a: luogoTrasf(sp.inverso ? td.da : td.a),
                  minuti: +td.minuti || 0, fatica: +td.fatica || 0, testo: td.testo || null, inverso: !!sp.inverso,
                  iPrima: ult, iDopo: -1, latPrima: ult >= 0 ? A.lat[ult] : null, lonPrima: ult >= 0 ? A.lon[ult] : null,
                  latDopo: null, lonDopo: null, ref: td };
        trasf.push(t); attesa = t;
        continue;
      }
      var T = dati.tratti[sp.tratto];
      var da = sp.da, a = sp.a, inv = a < da, lo = Math.min(da, a), hi = Math.max(da, a), km = T.km;
      var p0 = puntoTratto(T, da), p1 = puntoTratto(T, a), i0 = A.km.length;
      if (i0 > 0 && !attesa && !sp.unito) {
        var dsalto = distKm(A.lat[i0 - 1], A.lon[i0 - 1], p0.lat, p0.lon);
        if (dsalto > c.SALTO_SENZA_TRASFERIMENTO_KM) { avvisi.push({ codice: 'salto', pezzo: pezzi.length, km: offKm, distanza_km: dsalto }); }
      }
      metti(p0.lat, p0.lon, p0.ele, offKm, offSu, offGiu);
      var iLo = primoMaggiore(km, lo + EPS), iHi = primoNonMinore(km, hi - EPS) - 1;
      if (!inv) {
        for (i = iLo; i <= iHi; i++) { metti(T.lat[i], T.lon[i], T.ele[i], offKm + (km[i] - da), offSu + (T.su[i] - p0.su), offGiu + (T.giu[i] - p0.giu)); }
      } else {
        for (i = iHi; i >= iLo; i--) { metti(T.lat[i], T.lon[i], T.ele[i], offKm + (da - km[i]), offSu + (p0.giu - T.giu[i]), offGiu + (p0.su - T.su[i])); }
      }
      var su1 = inv ? offSu + (p0.giu - p1.giu) : offSu + (p1.su - p0.su);
      var giu1 = inv ? offGiu + (p0.su - p1.su) : offGiu + (p1.giu - p0.giu);
      metti(p1.lat, p1.lon, p1.ele, offKm + (hi - lo), su1, giu1);
      var pz = { n: pezzi.length, tratto: sp.tratto, da: da, a: a, inverso: inv, km0: offKm, km1: offKm + (hi - lo),
                 i0: i0, i1: A.km.length - 1, unito: !!sp.unito, dopoTrasferimento: attesa ? attesa.n : -1 };
      if (attesa) { attesa.iDopo = i0; attesa.latDopo = p0.lat; attesa.lonDopo = p0.lon; attesa = null; }
      pezzi.push(pz);
      offKm = pz.km1; offSu = su1; offGiu = giu1;
    }
    if (!pezzi.length) { throw new Error('il percorso non ha pezzi di traccia'); }
    var conServizi = !!dati.osm;
    var p = { versione: VERSIONE, evento: evento, c: c, lat: A.lat, lon: A.lon, ele: A.ele, km: A.km, su: A.su, giu: A.giu,
              kmTot: offKm, suTot: offSu, giuTot: offGiu, pezzi: pezzi, trasferimenti: trasf, avvisi: avvisi,
              servizi: conServizi, osm: dati.osm || null, generato: dati.generato || null,
              tratti: unici(pezzi.map(function (x) { return x.tratto; })),
              luoghi: [], fuori: [], fontane: [], punti: [], soste: [], partner: [], zone: [], nodi: [] };

    (dati.luoghi || []).forEach(function (l) {
      occorrenze(p, l.pos).forEach(function (o) {
        // senza OpenStreetMap, o con s vuoto (paesi scritti a mano), il paese non ha dati di servizio: niente pallini
        var senza = !conServizi || !l.s || typeof l.s !== 'object' || !Object.keys(l.s).length;
        p.luoghi.push({ km: o.km, pezzo: o.pezzo, id: l.id != null ? l.id : null, nome: l.nome != null ? l.nome : null, tipo: l.tipo || null,
                        lat: l.lat, lon: l.lon, s: senza ? null : l.s, senzaDati: senza, ref: l });
      });
    });
    (dati.fuori || []).forEach(function (f) {
      occorrenze(p, f.pos).forEach(function (o) {
        p.fuori.push({ km: o.km, pezzo: o.pezzo, id: f.id != null ? f.id : null, nome: f.nome != null ? f.nome : null, cat: f.cat, sotto: f.sotto || null,
                       lat: f.lat, lon: f.lon, dist_m: f.dist_m != null ? f.dist_m : null, dev_km: +f.dev_km || 0, ref: f });
      });
    });
    (dati.fontane || []).forEach(function (f) {
      occorrenze(p, f.pos).forEach(function (o) {
        p.fontane.push({ km: o.km, pezzo: o.pezzo, id: f.id != null ? f.id : null, nome: f.nome || null, lat: f.lat, lon: f.lon,
                         dist_m: f.dist_m != null ? f.dist_m : null, ref: f });
      });
    });
    var pe = evento.punti_evento || {}, dpe = dati.punti_evento || {}, g;
    for (g in dpe) {
      if (!has(dpe, g)) { continue; }
      var eg = pe[g] || {}, perId = {};
      (eg.punti || []).forEach(function (x) { perId[x.id] = x; });
      (dpe[g] || []).forEach(function (x) {
        var ep = perId[x.id] || {};
        occorrenze(p, x.pos).forEach(function (o) {
          p.punti.push({ km: o.km, pezzo: o.pezzo, gruppo: g, sigla: eg.sigla || null, id: x.id, n: ep.n != null ? ep.n : null,
                         nome: ep.nome != null ? ep.nome : x.id, stato: ep.stato || null, testo: ep.testo || null,
                         lat: typeof ep.lat === 'number' ? ep.lat : null, lon: typeof ep.lon === 'number' ? ep.lon : null,
                         dist_m: x.dist_m != null ? x.dist_m : null, ref: ep });
        });
      });
    }
    var soste = {}, partner = {};
    (evento.soste || []).forEach(function (x) { soste[x.id] = x; });
    (evento.partner || []).forEach(function (x) { partner[x.id] = x; });
    (dati.soste || []).forEach(function (x) {
      var e = soste[x.id] || {};
      occorrenze(p, x.pos).forEach(function (o) {
        p.soste.push({ km: o.km, pezzo: o.pezzo, id: x.id, livello: e.livello || 'sosta', titolo: e.titolo != null ? e.titolo : null,
                       testo: e.testo || null, foto: e.foto || null, link: e.link || null, lat: e.lat, lon: e.lon,
                       dist_m: x.dist_m != null ? x.dist_m : null, ref: e });
      });
    });
    (dati.partner || []).forEach(function (x) {
      var e = partner[x.id] || {};
      occorrenze(p, x.pos).forEach(function (o) {
        p.partner.push({ km: o.km, pezzo: o.pezzo, id: x.id, nome: e.nome != null ? e.nome : x.id, testo: e.testo || null, link: e.link || null,
                         lat: e.lat, lon: e.lon, dist_m: x.dist_m != null ? x.dist_m : null, ref: e });
      });
    });
    var visteZone = {};
    (evento.zone || []).forEach(function (z, iz) {
      var za = Math.min(+z.da_km, +z.a_km), zb = Math.max(+z.da_km, +z.a_km);
      if (!isFinite(za) || !isFinite(zb)) { return; }
      p.pezzi.forEach(function (pz, q) {
        if (pz.tratto !== z.tratto) { return; }
        var lo2 = Math.min(pz.da, pz.a), hi2 = Math.max(pz.da, pz.a), x0 = Math.max(lo2, za), x1 = Math.min(hi2, zb);
        if (x1 - x0 < 0.05) { return; }
        var c0 = pz.km0 + Math.abs(x0 - pz.da), c1 = pz.km0 + Math.abs(x1 - pz.da);
        var k0 = Math.min(c0, c1), k1 = Math.max(c0, c1);
        if (pz.dopoTrasferimento >= 0 && k0 < pz.km0 + SPINTA_KM) { k0 = Math.min(k1, pz.km0 + SPINTA_KM); }
        p.zone.push({ km0: k0, km1: k1, km: (k0 + k1) / 2, pezzo: q, indice: iz, tratto: z.tratto, n: z.n != null ? z.n : null,
                      inverso: pz.inverso, parziale: (x1 - x0) < (zb - za) - 0.05, ripetuta: !!visteZone[iz], ref: z });
        visteZone[iz] = true;
      });
    });
    ['luoghi', 'fuori', 'fontane', 'punti', 'soste', 'partner', 'zone'].forEach(function (n) { p[n].sort(perKm); });
    p.zone.forEach(function (z) { var pt = punto(p, z.km); z.lat = pt.lat; z.lon = pt.lon; });
    return p;
  }

  // un'occorrenza per passaggio, sul km del composto
  function occorrenze(p, pos) {
    var out = [], c = p.c;
    if (!pos) { return out; }
    for (var q = 0; q < p.pezzi.length; q++) {
      var pz = p.pezzi[q], ks = pos[pz.tratto];
      if (ks == null) { continue; }
      if (!Array.isArray(ks)) { ks = [ks]; }
      var lo = Math.min(pz.da, pz.a), hi = Math.max(pz.da, pz.a);
      for (var r = 0; r < ks.length; r++) {
        var k = +ks[r];
        if (!(k >= lo - 1e-6 && k <= hi + 1e-6)) { continue; }
        var cm = pz.km0 + Math.abs(clamp(k, lo, hi) - pz.da);
        if (pz.dopoTrasferimento >= 0 && cm < pz.km0 + SPINTA_KM) { cm = Math.min(pz.km1, pz.km0 + SPINTA_KM); }
        out.push({ km: cm, pezzo: q });
      }
    }
    out.sort(perKm);
    var tenute = [];
    for (var j = 0; j < out.length; j++) {
      if (tenute.length && out[j].km - tenute[tenute.length - 1].km < c.STESSO_PASSAGGIO_KM) { continue; }
      tenute.push(out[j]);
    }
    return tenute;
  }

  function nodoEstremo(p, k, tipo) {
    var pt = punto(p, k), c = p.c;
    var l = vicino(p, k, { max: c.NODO_LUOGO_KM, gruppi: ['luoghi'] });
    var v = l || vicino(p, k, { max: c.NODO_LUOGO_KM, gruppi: ['punti'] });
    return { tipo: tipo, id: null, km: k, nome: v ? v.nome : null, lat: pt.lat, lon: pt.lon, gruppo: v ? v.gruppo : null, ref: v ? v.ref : null,
             luogo: l ? l.ref : null };
  }

  function componi(evento, dati, idPercorso) {
    var per = evento.percorsi && evento.percorsi[idPercorso];
    if (!per) {
      if (dati.tratti && dati.tratti[idPercorso]) { per = { pezzi: [{ tratto: idPercorso }] }; }
      else { throw new Error('il percorso «' + idPercorso + '» non è in evento.js'); }
    }
    var specs = (per.pezzi || []).map(function (pz, n) {
      var chi = 'percorso «' + idPercorso + '», pezzo ' + (n + 1);
      if (pz.trasferimento != null) { return { trasferimento: pz.trasferimento, inverso: !!pz.inverso }; }
      var T = dati.tratti && dati.tratti[pz.tratto];
      if (!T) { throw new Error(chi + ' · il tratto «' + pz.tratto + '» non è in dati.js'); }
      return { tratto: pz.tratto, da: risolviKm(pz.da, 'inizio', pz.tratto, T, dati, chi), a: risolviKm(pz.a, 'fine', pz.tratto, T, dati, chi) };
    });
    var p = costruisci(evento, dati, specs);
    p.id = idPercorso;
    p.tipoComposto = 'percorso';
    p.percorso = per;
    p.provvisorio = !!per.provvisorio;
    p.note = (per.note || []).slice();
    p.anello = null;
    p.nodi = [nodoEstremo(p, 0, 'partenza'), nodoEstremo(p, p.kmTot, 'arrivo')];
    return p;
  }

  // ================================================================ anello (partenza, senso, numero di tratti)
  function anello(evento, dati) {
    var ae = evento && evento.anello, ad = dati && dati.anello;
    if (!ae || !ad || !ad.nodi || !ad.nodi.length) { return null; }
    var tid = ad.tratto || ae.tratto, T = dati.tratti && dati.tratti[tid];
    if (!T) { throw new Error('il tratto dell\'anello «' + tid + '» non è in dati.js'); }
    var L = kmFine(T), nomi = {};
    (ae.nodi || []).forEach(function (nd) { nomi[nd.id] = nd.nome != null ? nd.nome : nd.id; });
    var nodi = ad.nodi.map(function (nd) {
      return { id: nd.id, nome: nomi[nd.id] != null ? nomi[nd.id] : nd.id, km: clamp(+nd.km, 0, L), lat: nd.lat, lon: nd.lon };
    }).sort(perKm);
    var n = T.lat.length;
    var chiuso = ae.chiuso != null ? !!ae.chiuso : distKm(T.lat[0], T.lon[0], T.lat[n - 1], T.lon[n - 1]) <= 2;
    var m = nodi.length, segmenti = [], j;
    for (j = 0; j < (chiuso ? m : m - 1); j++) {
      var a = nodi[j], b = nodi[(j + 1) % m];
      var lung = chiuso ? (m === 1 ? L : ((b.km - a.km) % L + L) % L) : b.km - a.km;
      segmenti.push({ n: j + 1, da: a.id, a: b.id, kmDa: a.km, kmA: b.km, km: lung });
    }
    var sensi = Array.isArray(ae.sensi) && ae.sensi.length ? ae.sensi.filter(function (s) { return s === 'avanti' || s === 'indietro'; }) : ['avanti', 'indietro'];
    if (!sensi.length) { sensi = ['avanti']; }
    return { tratto: tid, L: L, chiuso: chiuso, nodi: nodi, segmenti: segmenti, sensi: sensi };
  }

  function indiceNodo(A, x) {
    if (x == null) { return -1; }
    for (var i = 0; i < A.nodi.length; i++) { if (A.nodi[i].id === x) { return i; } }
    if (typeof x === 'number' && x >= 0 && x < A.nodi.length && Math.floor(x) === x) { return x; }
    return -1;
  }

  function opzioniAnello(evento, dati, scelta) {
    var A = anello(evento, dati);
    if (!A) { return null; }
    scelta = scelta || {};
    var m = A.nodi.length, ip = indiceNodo(A, scelta.partenza);
    if (ip < 0) { ip = A.chiuso ? m - 1 : 0; }
    function ammesso(s) {
      if (A.sensi.indexOf(s) < 0) { return false; }
      if (A.chiuso) { return true; }
      return s === 'avanti' ? ip < m - 1 : ip > 0;
    }
    var vicini = [];
    if (ammesso('avanti')) { var nx = A.nodi[(ip + 1) % m]; vicini.push({ senso: 'avanti', id: nx.id, nome: nx.nome }); }
    if (ammesso('indietro')) { var pv = A.nodi[(ip - 1 + m) % m]; vicini.push({ senso: 'indietro', id: pv.id, nome: pv.nome }); }
    var senso = scelta.senso;
    if (!vicini.some(function (v) { return v.senso === senso; })) { senso = vicini.length ? vicini[0].senso : null; }
    if (!senso) {
      return { A: A, partenza: A.nodi[ip].id, senso: null, tratti: 0, maxTratti: 0, vicini: vicini, giro: false, fino: false, destinazione: null, nodiViaggio: [A.nodi[ip].id], sensoFile: true };
    }
    var dir = senso === 'avanti' ? 1 : -1;
    var maxT = A.chiuso ? m : (dir > 0 ? m - 1 - ip : ip);
    var tr = Math.round(+scelta.tratti || 1);
    tr = clamp(tr, 1, maxT);
    var nodiV = [];
    for (var t = 0; t <= tr; t++) { nodiV.push(A.nodi[((ip + dir * t) % m + m) % m].id); }
    return { A: A, partenza: A.nodi[ip].id, senso: senso, tratti: tr, maxTratti: maxT, vicini: vicini,
             giro: A.chiuso && tr === m, fino: !A.chiuso && tr === maxT, destinazione: nodiV[nodiV.length - 1],
             nodiViaggio: nodiV, sensoFile: dir > 0 };
  }

  function componiAnello(evento, dati, scelta) {
    var o = opzioniAnello(evento, dati, scelta);
    if (!o) { throw new Error('evento.js non ha un anello, o dati.js non ha i suoi nodi'); }
    if (!o.senso) { throw new Error('da questo nodo non si parte in nessun senso'); }
    var A = o.A, m = A.nodi.length, ip = indiceNodo(A, o.partenza), dir = o.sensoFile ? 1 : -1, L = A.L;
    var specs = [], seg = [], t, acc = 0;
    function aggiungi(da, a, unito) {
      if (Math.abs(a - da) < EPS) { return false; }
      specs.push({ tratto: A.tratto, da: da, a: a, unito: unito });
      acc += Math.abs(a - da);
      return true;
    }
    for (t = 0; t < o.tratti; t++) {
      var ia = ((ip + dir * t) % m + m) % m, ib = ((ia + dir) % m + m) % m;
      var ka = A.nodi[ia].km, kb = A.nodi[ib].km, k0 = acc, messo;
      if (dir > 0) {
        if (A.chiuso && kb <= ka + EPS) { messo = aggiungi(ka, L, false); aggiungi(0, kb, messo); }
        else { aggiungi(ka, kb, false); }
      } else {
        if (A.chiuso && kb >= ka - EPS) { messo = aggiungi(ka, 0, false); aggiungi(L, kb, messo); }
        else { aggiungi(ka, kb, false); }
      }
      seg.push({ ordine: t + 1, n: (dir > 0 ? ia : ib) + 1, da: A.nodi[ia].id, a: A.nodi[ib].id, km0: k0, km1: acc });
    }
    var p = costruisci(evento, dati, specs);
    p.id = o.nodiViaggio.join('+');
    p.tipoComposto = 'anello';
    p.percorso = null;
    p.provvisorio = false;
    p.note = [];
    p.anello = { partenza: o.partenza, senso: o.senso, sensoFile: o.sensoFile, tratti: o.tratti, maxTratti: o.maxTratti, giro: o.giro, fino: o.fino,
                 destinazione: o.destinazione, nodiViaggio: o.nodiViaggio.slice(), vicini: o.vicini, segmenti: seg, chiuso: A.chiuso };
    var perId = {};
    A.nodi.forEach(function (nd) { perId[nd.id] = nd; });
    p.nodi = o.nodiViaggio.map(function (id, q) {
      var k = q === 0 ? 0 : seg[q - 1].km1, pt = punto(p, k), nd = perId[id];
      var l = vicino(p, k, { max: p.c.NODO_LUOGO_KM, gruppi: ['luoghi'] });
      return { tipo: q === 0 ? 'partenza' : (q === o.nodiViaggio.length - 1 ? 'arrivo' : 'nodo'), id: id, km: k, nome: nd.nome,
               lat: pt.lat, lon: pt.lon, gruppo: 'nodi', ref: nd, luogo: l ? l.ref : null };
    });
    // sul giro intero il paese della partenza torna in fondo come arrivo
    var ultimo = p.nodi[p.nodi.length - 1];
    if (p.nodi.length > 1 && ultimo.id === p.nodi[0].id && !ultimo.luogo) { ultimo.luogo = p.nodi[0].luogo; }
    return p;
  }

  // ================================================================ punti, profilo, fatica
  function punto(p, k) {
    var km = p.km, n = km.length, i;
    if (!(k > km[0])) { i = 0; }
    else if (k >= km[n - 1]) { i = n - 1; }
    else {
      i = primoNonMinore(km, k);            // km[i] >= k > km[i-1]: al km di un trasferimento vale il lato di prima
      var j = i - 1, d = km[i] - km[j], t = d > 0 ? (k - km[j]) / d : 1;
      return { km: k, i: j, lat: lerp(p.lat[j], p.lat[i], t), lon: lerp(p.lon[j], p.lon[i], t), ele: lerp(p.ele[j], p.ele[i], t),
               su: lerp(p.su[j], p.su[i], t), giu: lerp(p.giu[j], p.giu[i], t) };
    }
    return { km: clamp(k, km[0], km[n - 1]), i: i, lat: p.lat[i], lon: p.lon[i], ele: p.ele[i], su: p.su[i], giu: p.giu[i] };
  }

  function profilo(p) {
    if (p._prof) { return p._prof; }
    var c = p.c, L = p.kmTot, passo = c.PASSO_KM, ks = [], j;
    var n = Math.floor(L / passo + 1e-9);
    for (j = 0; j <= n; j++) { ks.push(Math.min(L, j * passo)); }
    if (L - ks[ks.length - 1] > 1e-6) { ks.push(L); }
    var ele = [], su = [], giu = [], Eb = [], salto = [];
    for (j = 0; j < ks.length; j++) {
      var pt = punto(p, ks[j]);
      ele.push(pt.ele); su.push(pt.su); giu.push(pt.giu); Eb.push(ks[j] + pt.su / c.SALITA_PER_KM);
    }
    for (j = 0; j < ks.length - 1; j++) {
      var sj = false;
      for (var t = 0; t < p.trasferimenti.length; t++) {
        var K = p.trasferimenti[t].km;
        if (ks[j] <= K + 1e-9 && K < ks[j + 1] - 1e-9) { sj = true; break; }
      }
      salto.push(sj);
    }
    p._prof = { passo: passo, km: ks, ele: ele, su: su, giu: giu, Eb: Eb, salto: salto };
    return p._prof;
  }

  function sezioni(pr) {
    var out = [], s = 0;
    for (var j = 0; j < pr.salto.length; j++) { if (pr.salto[j]) { out.push([s, j]); s = j + 1; } }
    out.push([s, pr.km.length - 1]);
    return out;
  }

  // fatica cumulata senza trasferimenti, campionata ogni 0,5 km e interpolata
  function faticaBase(p, k) {
    var pr = profilo(p), ks = pr.km, n = ks.length;
    if (n === 1 || !(k > 0)) { return pr.Eb[0]; }
    if (k >= ks[n - 1]) { return pr.Eb[n - 1]; }
    var j = Math.floor(k / pr.passo);
    if (j > n - 2) { j = n - 2; }
    while (j > 0 && ks[j] > k) { j--; }
    while (j < n - 2 && ks[j + 1] < k) { j++; }
    var d = ks[j + 1] - ks[j], t = d > 0 ? (k - ks[j]) / d : 1;
    return pr.Eb[j] + (pr.Eb[j + 1] - pr.Eb[j]) * t;
  }
  // fatica dal km 0 al km k = km + salita / 100 + fatica dei trasferimenti con km < k
  function faticaA(p, k) {
    var f = faticaBase(p, k), tr = p.trasferimenti;
    for (var i = 0; i < tr.length; i++) { if (tr[i].km < k) { f += tr[i].fatica; } }
    return f;
  }
  function fatica(p, a, b) { return faticaA(p, b) - faticaA(p, a); }
  function kmDaFatica(p, f) {
    var lo = 0, hi = p.kmTot;
    if (!(f > faticaA(p, 0))) { return 0; }
    if (f >= faticaA(p, hi)) { return hi; }
    for (var it = 0; it < 60; it++) { var m = (lo + hi) / 2; if (faticaA(p, m) < f) { lo = m; } else { hi = m; } }
    return (lo + hi) / 2;
  }

  // ================================================================ vicino
  function listaKm(p, nome) {
    var lista = p[nome];
    if (!lista) { return null; }
    p._k = p._k || {};
    if (!p._k[nome] || p._k[nome].length !== lista.length) { p._k[nome] = lista.map(function (x) { return x.km; }); }
    return p._k[nome];
  }
  function nomeVoce(x, gruppo) {
    var v = gruppo === 'soste' ? x.titolo : x.nome;
    if (v == null || v === '') { return null; }
    if (typeof v === 'object' && !testo(v)) { return null; }
    return v;
  }
  function gruppiNomi(p, extra) {
    var g = p.luoghi && p.luoghi.length ? ['luoghi'] : ['punti', 'nodi'];
    return extra ? g.concat(extra) : g;
  }
  // voce più vicina al km k fra i gruppi chiesti (luoghi, fuori, fontane, punti, soste, partner, nodi, zone)
  function vicino(p, k, opz) {
    opz = opz || {};
    var max = opz.max != null ? opz.max : Infinity, gruppi = opz.gruppi || gruppiNomi(p), best = null;
    for (var g = 0; g < gruppi.length; g++) {
      var nome = gruppi[g], lista = p[nome], ks = listaKm(p, nome);
      if (!lista || !lista.length) { continue; }
      var i = primoNonMinore(ks, k), r, d, nm;
      for (r = i; r < lista.length; r++) {
        d = ks[r] - k;
        if (d > max + 1e-9 || (best && d >= best.dist)) { break; }
        nm = nomeVoce(lista[r], nome);
        if (nm != null) { best = { nome: nm, km: ks[r], dist: d, gruppo: nome, ref: lista[r] }; break; }
      }
      for (r = i - 1; r >= 0; r--) {
        d = k - ks[r];
        if (d > max + 1e-9 || (best && d >= best.dist)) { break; }
        nm = nomeVoce(lista[r], nome);
        if (nm != null) { best = { nome: nm, km: ks[r], dist: d, gruppo: nome, ref: lista[r] }; break; }
      }
    }
    return best;
  }

  // km del composto più vicino a un punto della mappa (uno ogni «passo» punti)
  function kmVicinoA(p, lat, lon, passo) {
    passo = passo > 0 ? Math.floor(passo) : 2;
    var best = -1, bd = Infinity, cosl = Math.cos(lat * RAD), n = p.lat.length;
    for (var i = 0; i < n; i += passo) {
      var dy = p.lat[i] - lat, dx = (p.lon[i] - lon) * cosl, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = i; }
    }
    if (best < 0) { return null; }
    return { km: p.km[best], i: best, dist_m: Math.round(distKm(lat, lon, p.lat[best], p.lon[best]) * 1000) };
  }

  // ================================================================ tipi di notte e candidati
  function tipiNotte(evento) {
    var sigle = {}, g, pe = (evento && evento.punti_evento) || {};
    for (g in pe) { if (has(pe, g) && pe[g] && pe[g].sigla) { sigle[pe[g].sigla] = g; } }
    var tipi = Array.isArray(evento && evento.dormire) && evento.dormire.length ? evento.dormire.slice()
      : ['H', 'C', 'R'].concat(Object.keys(sigle)).concat(['V']);
    tipi = unici(tipi.filter(function (t) { return TIPI_MOTORE.indexOf(t) >= 0 || has(sigle, t); }));
    var iniz = Array.isArray(evento && evento.dormire_iniziale) ? evento.dormire_iniziale.filter(function (t) { return tipi.indexOf(t) >= 0; }) : [];
    if (!iniz.length) { iniz = tipi.slice(0, 1); }
    return { tipi: tipi, iniziali: iniz, sigle: sigle };
  }

  function candidatoDa(p, x, tipo, tipi, nome) {
    return { km: x.km, F: faticaA(p, x.km), tipo: tipo, tipi: tipi, nome: nome != null ? nome : null, id: x.id != null ? x.id : null,
             gruppo: x.gruppo || null, numero: x.n != null ? x.n : null, stato: x.stato || null, lat: x.lat, lon: x.lon,
             ref: x, virtuale: false, libera: false, penalita: 0, vicinoA: null };
  }
  function bivacco(p, k, virtuale, penalita) {
    var pt = punto(p, k), v = vicino(p, k);
    return { km: k, F: faticaA(p, k), tipo: 'V', tipi: ['V'], nome: null, id: null, gruppo: null, numero: null, stato: null,
             lat: pt.lat, lon: pt.lon, ref: null, virtuale: !!virtuale, libera: !virtuale, penalita: penalita || 0,
             vicinoA: v ? { nome: v.nome, km: v.km, gruppo: v.gruppo } : null };
  }
  function haVicino(ks, k, d) {
    var i = primoMaggiore(ks, k - d);
    return i < ks.length && ks[i] < k + d;
  }

  function candidati(p, tipi) {
    var c = p.c, L = p.kmTot, dmin = c.NOTTE_DISTANZA_KM;
    tipi = unici((tipi || []).map(String));
    var conV = tipi.indexOf('V') >= 0, veri = tipi.filter(function (t) { return t !== 'V'; }), soloV = conV && !veri.length;
    var reali = [];
    function dentro(k, m) { return k >= m - EPS && k <= L - m + EPS; }
    p.luoghi.forEach(function (l) {
      if (!l.s) { return; }
      var off = TIPI_STRUTTURA.filter(function (t) { return veri.indexOf(t) >= 0 && l.s[t] > 0; });
      if (off.length && dentro(l.km, dmin)) { reali.push(candidatoDa(p, l, 'luogo', off, l.nome)); }
    });
    p.fuori.forEach(function (f) {
      if (veri.indexOf(f.cat) < 0) { return; }
      var m = Math.max(dmin, f.dev_km > 0 ? c.FUORI_DEVIAZIONE_ESTREMI_KM : c.FUORI_ESTREMI_KM);
      if (dentro(f.km, m)) { reali.push(candidatoDa(p, f, 'fuori', [f.cat], f.nome)); }
    });
    p.punti.forEach(function (x) {
      if (x.sigla && veri.indexOf(x.sigla) >= 0 && dentro(x.km, dmin)) { reali.push(candidatoDa(p, x, 'punto', [x.sigla], x.nome)); }
    });
    reali.sort(perKm);
    var virtuali = [];
    if (conV) {
      var kr = reali.map(function (x) { return x.km; });
      for (var j = 0; ; j++) {
        var k = c.V_DA_KM + j * c.V_PASSO_KM;
        if (!(k < L - c.V_MARGINE_FINE_KM - EPS)) { break; }
        if (!soloV && haVicino(kr, k, c.V_SENZA_POSTI_KM)) { continue; }
        virtuali.push(bivacco(p, k, true, soloV ? 0 : c.V_PENALITA));
      }
    }
    var tutti = reali.concat(virtuali).sort(perKm);
    return { tipi: tipi, conV: conV, soloV: soloV, reali: reali, virtuali: virtuali, tutti: tutti };
  }

  // ================================================================ notti
  function notteDa(x) {
    return { n: 0, km: x.km, F: x.F, tipo: x.tipo, tipi: x.tipi.slice(), nome: x.nome, id: x.id, gruppo: x.gruppo, numero: x.numero,
             stato: x.stato, lat: x.lat, lon: x.lon, ref: x.ref, virtuale: x.virtuale, libera: x.libera, penalita: x.penalita,
             vicinoA: x.vicinoA, aMano: false };
  }
  function numera(ns) { for (var i = 0; i < ns.length; i++) { ns[i].n = i + 1; } return ns; }

  function costoPiano(p, ns, g, ET) {
    var M = ET / g, prec = 0, s = 0;
    for (var i = 0; i < ns.length; i++) { var d = ns[i].F - prec - M; s += d * d + (ns[i].virtuale ? (ns[i].penalita || 0) : 0); prec = ns[i].F; }
    var u = ET - prec - M;
    return s + u * u;
  }

  // programmazione dinamica su tutte le notti, una finestra di fatica larga W intorno alla media.
  // Esatta se W = Infinity; con W finita è esatta se il costo trovato è <= W * W (ogni tappa della
  // soluzione migliore ha scarto al quadrato <= costo, quindi sta dentro la finestra).
  function dpFinestra(F, K, P, N, ET, M, L, dmin, W) {
    var n = F.length, INF = Infinity, i, j, layer;
    var prev = new Float64Array(n), cur = new Float64Array(n), arg = new Int32Array(N * n);
    var kMin = dmin - 1e-9, kMax = L - dmin + 1e-9;
    for (j = 0; j < n; j++) {
      var d0 = F[j] - M;
      prev[j] = (K[j] >= kMin && K[j] <= kMax && Math.abs(d0) <= W) ? d0 * d0 + P[j] : INF;
      arg[j] = -1;
    }
    for (layer = 1; layer < N; layer++) {
      var lo = 0, base = layer * n;
      for (j = 0; j < n; j++) {
        cur[j] = INF; arg[base + j] = -1;
        if (K[j] < kMin || K[j] > kMax) { continue; }
        var fLo = F[j] - M - W, fHi = F[j] - M + W, kHi = K[j] - dmin + 1e-9;
        while (lo < j && F[lo] < fLo) { lo++; }
        var best = INF, bi = -1;
        for (i = lo; i < j; i++) {
          if (F[i] > fHi || K[i] > kHi) { break; }
          var pc = prev[i];
          if (pc === INF) { continue; }
          var d = F[j] - F[i] - M, v = pc + d * d;
          if (v < best) { best = v; bi = i; }
        }
        if (bi >= 0) { cur[j] = best + P[j]; arg[base + j] = bi; }
      }
      var tmp = prev; prev = cur; cur = tmp;
    }
    var bestF = INF, bj = -1;
    for (j = 0; j < n; j++) {
      if (prev[j] === INF) { continue; }
      var dl = ET - F[j] - M;
      if (Math.abs(dl) > W) { continue; }
      var vf = prev[j] + dl * dl;
      if (vf < bestF) { bestF = vf; bj = j; }
    }
    if (bj < 0) { return null; }
    var idx = new Array(N);
    idx[N - 1] = bj;
    for (layer = N - 1; layer >= 1; layer--) { bj = arg[layer * n + bj]; idx[layer - 1] = bj; }
    return { costo: bestF, idx: idx };
  }

  function dpNotti(cs, N, ET, M, L, c, esatto) {
    var n = cs.length, F = new Float64Array(n), K = new Float64Array(n), P = new Float64Array(n), i;
    for (i = 0; i < n; i++) { F[i] = cs[i].F; K[i] = cs[i].km; P[i] = cs[i].penalita || 0; }
    var limite = ET + M + 1, giri = 0;
    var W = esatto ? Infinity : Math.min(limite, Math.max(15, M / 4));
    for (;;) {
      giri++;
      var r = dpFinestra(F, K, P, N, ET, M, L, c.NOTTE_DISTANZA_KM, W);
      if (r) { r.finestra = W; r.giri = giri; }
      if (W === Infinity || W >= limite) { return r; }
      if (r) {
        if (r.costo <= W * W) { return r; }
        W = Math.sqrt(r.costo) * (1 + 1e-9) + 1e-9;
      } else {
        W = Math.min(limite, W * 4);
      }
    }
  }

  function ripiego(p, cand, g, ET) {
    var c = p.c, reali = cand.reali, usati = new Uint8Array(reali.length), out = [];
    for (var i = 1; i < g; i++) {
      var Ft = ET * i / g, kt = kmDaFatica(p, Ft), bi = -1, bd = Infinity;
      for (var j = 0; j < reali.length; j++) {
        if (usati[j]) { continue; }
        var d = Math.abs(reali[j].F - Ft);
        if (d < bd) { bd = d; bi = j; }
      }
      if (cand.conV && (cand.soloV || bi < 0 || Math.abs(reali[bi].km - kt) > c.RIPIEGO_V_KM)) {
        out.push(notteDa(bivacco(p, kt, false, 0)));
      } else if (bi >= 0) {
        usati[bi] = 1;
        out.push(notteDa(reali[bi]));
      }
    }
    out.sort(perKm);
    return out;
  }

  function applicaFisse(p, cand, r, fisse) {
    var c = p.c, nuove = r.notti.slice(), ok = true, kr = cand.reali.map(function (x) { return x.km; });
    for (var q = 0; q < fisse.length; q++) {
      var f = fisse[q], n = Math.round(+f.n), k = +f.km, x = null;
      if (!(n >= 1 && n <= nuove.length) || !isFinite(k)) { ok = false; break; }
      var b = piuVicinoKm(kr, k);
      if (b >= 0 && Math.abs(kr[b] - k) <= c.RITROVA_KM + 1e-9) { x = notteDa(cand.reali[b]); }
      else if (cand.conV) { x = notteDa(bivacco(p, k, false, 0)); }
      else { ok = false; break; }
      x.aMano = true;
      nuove[n - 1] = x;
    }
    if (ok) { for (var t = 1; t < nuove.length; t++) { if (!(nuove[t].km > nuove[t - 1].km)) { ok = false; break; } } }
    if (!ok) { r.fisseScartate = true; return; }
    r.notti = numera(nuove);
    r.aMano = true;
  }

  // giorni scelti, candidati di candidati(), notti spostate a mano [{ n, km }] (facoltative)
  function notti(p, giorni, cand, fisse, opz) {
    opz = opz || {};
    var g = Math.max(1, Math.round(+giorni || 1)), N = g - 1, L = p.kmTot;
    var ET = faticaA(p, L), M = ET / g;
    var r = { giorni: g, tipi: cand ? cand.tipi.slice() : [], notti: [], metodo: 'nessuna', costo: 0, ET: ET, M: M,
              mancano: 0, completo: true, aMano: false, fisseScartate: false, avvisi: [] };
    if (N <= 0) { return r; }
    var tutti = cand.tutti, sol = null;
    if (tutti.length >= N) { sol = dpNotti(tutti, N, ET, M, L, p.c, !!opz.esatto); }
    if (sol) {
      r.notti = sol.idx.map(function (i) { return notteDa(tutti[i]); });
      r.metodo = 'dp'; r.costo = sol.costo; r.finestra = sol.finestra; r.giri = sol.giri;
    } else {
      r.notti = ripiego(p, cand, g, ET);
      r.metodo = 'ripiego';
    }
    numera(r.notti);
    r.mancano = N - r.notti.length;
    r.completo = r.mancano <= 0;
    if (!r.completo) { r.avvisi.push({ codice: 'posti_insufficienti', mancano: r.mancano, trovate: r.notti.length, richieste: N }); }
    if (r.metodo === 'ripiego' && r.completo) { r.avvisi.push({ codice: 'ripiego', mancano: 0, trovate: r.notti.length, richieste: N }); }
    if (fisse && fisse.length) { applicaFisse(p, cand, r, fisse); }
    if (r.metodo !== 'dp' || r.aMano) { r.costo = costoPiano(p, r.notti, g, ET); }
    return r;
  }

  // intervallo in cui la notte n (da 1) si può spostare senza scavalcare le vicine
  function intervallo(p, piano, n) {
    var d = p.c.NOTTE_DISTANZA_KM, ns = piano.notti;
    return { min: n > 1 && ns[n - 2] ? ns[n - 2].km + d : d, max: n < ns.length && ns[n] ? ns[n].km - d : p.kmTot - d };
  }

  // trascinamento: posto vero più vicino nell'intervallo, o bivacco libero al mezzo km se V è scelto
  // e il posto più vicino è oltre 3 km. Senza V e senza posti la notte non si muove (null).
  function aggancia(p, cand, km, iv) {
    var c = p.c;
    iv = iv || { min: c.NOTTE_DISTANZA_KM, max: p.kmTot - c.NOTTE_DISTANZA_KM };
    if (!(iv.max >= iv.min - 1e-9)) { return null; }
    var k = clamp(+km, iv.min, iv.max), reali = cand.reali, best = null, bd = Infinity;
    var kr = reali.map(function (x) { return x.km; });
    var i0 = primoNonMinore(kr, iv.min - 1e-9), i1 = primoMaggiore(kr, iv.max + 1e-9);
    for (var i = i0; i < i1; i++) { var d = Math.abs(kr[i] - k); if (d < bd) { bd = d; best = reali[i]; } }
    if (cand.conV && (!best || bd > c.TRASCINA_V_KM)) {
      var a = c.TRASCINA_ARROTONDA_KM, kk = clamp(Math.round(k / a) * a, iv.min, iv.max);
      return notteDa(bivacco(p, kk, false, 0));
    }
    return best ? notteDa(best) : null;
  }

  // frecce: posto vero successivo (verso > 0) o precedente nell'intervallo; senza posti e con V, 5 km
  function passo(p, cand, km, verso, iv) {
    var c = p.c, reali = cand.reali, i;
    iv = iv || { min: c.NOTTE_DISTANZA_KM, max: p.kmTot - c.NOTTE_DISTANZA_KM };
    if (verso > 0) {
      for (i = 0; i < reali.length; i++) { if (reali[i].km > km + 1e-6 && reali[i].km <= iv.max + 1e-9) { return notteDa(reali[i]); } }
    } else {
      for (i = reali.length - 1; i >= 0; i--) { if (reali[i].km < km - 1e-6 && reali[i].km >= iv.min - 1e-9) { return notteDa(reali[i]); } }
    }
    if (!cand.conV) { return null; }
    var k2 = clamp(km + (verso > 0 ? 1 : -1) * c.TASTIERA_V_KM, iv.min, iv.max);
    if (Math.abs(k2 - km) < 1e-6) { return null; }
    return notteDa(bivacco(p, k2, false, 0));
  }

  // ================================================================ tappe
  function fermata(f) {
    if (f.notte) { return { km: f.km, tipo: 'notte', nome: f.notte.nome, vicinoA: f.notte.vicinoA, notte: f.notte, nodo: null }; }
    return { km: f.km, tipo: f.tipo, nome: f.nodo ? f.nodo.nome : null, vicinoA: null, notte: null, nodo: f.nodo || null };
  }
  function tappe(p, piano) {
    var c = p.c, L = p.kmTot, g = piano.giorni, ns = piano.notti, i;
    var fs = [{ km: 0, tipo: 'partenza', nodo: p.nodi[0], notte: null }];
    for (i = 0; i < ns.length; i++) { fs.push({ km: ns[i].km, tipo: 'notte', notte: ns[i] }); }
    fs.push({ km: L, tipo: 'arrivo', nodo: p.nodi[p.nodi.length - 1], notte: null });
    var media = L / g, out = [];
    for (i = 0; i < fs.length - 1; i++) {
      var a = fs[i], b = fs[i + 1], pa = punto(p, a.km), pb = punto(p, b.km);
      var tr = p.trasferimenti.filter(function (t) { return t.km >= a.km - 1e-9 && t.km < b.km - 1e-9; });
      out.push({ n: i + 1, km0: a.km, km1: b.km, km: b.km - a.km, su: pb.su - pa.su, giu: pb.giu - pa.giu,
                 F: faticaA(p, b.km) - faticaA(p, a.km), da: fermata(a), a: fermata(b),
                 tipiArrivo: b.notte ? b.notte.tipi.slice() : [], trasferimenti: tr, lunga: false });
    }
    if (piano.completo) { out.forEach(function (t) { t.lunga = t.km > c.TAPPA_LUNGA * media; }); }
    return out;
  }
  function riepilogo(p, piano, tp) {
    tp = tp || tappe(p, piano);
    return { kmTot: p.kmTot, suTot: p.suTot, giuTot: p.giuTot, giorni: piano.giorni, mediaKm: p.kmTot / piano.giorni,
             tappe: tp.length, lunghe: tp.filter(function (t) { return t.lunga; }).map(function (t) { return t.n; }),
             proposta: !piano.aMano, completo: piano.completo, mancano: piano.mancano };
  }

  // ================================================================ buchi di servizio
  function puntoServito(x, gruppo) { return { km: x.km, nome: gruppo === 'soste' ? x.titolo : (x.nome != null ? x.nome : null), gruppo: gruppo, ref: x }; }
  function buchi(p, servizio, soglia, tipiDormire) {
    var c = p.c, L = p.kmTot;
    soglia = soglia > 0 ? soglia : c.BUCHI_SOGLIA;
    var r = { servizio: servizio, soglia: soglia, senzaDati: false, punti: [], buchi: [] }, serviti = [];
    if (servizio === 'dormire') {
      var veri = (tipiDormire || []).filter(function (t) { return t !== 'V'; });
      var strutture = veri.filter(function (t) { return TIPI_STRUTTURA.indexOf(t) >= 0; });
      if (strutture.length && !p.servizi) { r.senzaDati = true; return r; }
      p.luoghi.forEach(function (l) { if (l.s && strutture.some(function (t) { return l.s[t] > 0; })) { serviti.push(puntoServito(l, 'luoghi')); } });
      p.fuori.forEach(function (f) { if (veri.indexOf(f.cat) >= 0) { serviti.push(puntoServito(f, 'fuori')); } });
      p.punti.forEach(function (x) { if (x.sigla && veri.indexOf(x.sigla) >= 0) { serviti.push(puntoServito(x, 'punti')); } });
    } else {
      if (!p.servizi) { r.senzaDati = true; return r; }
      p.luoghi.forEach(function (l) { if (l.s && l.s[servizio] > 0) { serviti.push(puntoServito(l, 'luoghi')); } });
      if (servizio === 'acqua') { p.fontane.forEach(function (f) { serviti.push(puntoServito(f, 'fontane')); }); }
    }
    serviti.sort(perKm);
    r.punti = serviti;
    var prec = { km: 0, nome: p.nodi[0] ? p.nodi[0].nome : null, gruppo: 'partenza', ref: p.nodi[0] || null };
    function buco(a, b, fine) {
      return { servizio: servizio, da: a.km, a: b.km, km: b.km - a.km, daNome: a.nome, aNome: b.nome, daGruppo: a.gruppo, aGruppo: b.gruppo,
               daRef: a.ref, aRef: b.ref, finale: fine };
    }
    serviti.forEach(function (s) {
      if (s.km - prec.km > soglia) { r.buchi.push(buco(prec, s, false)); }
      prec = s;
    });
    if (L - prec.km > soglia) { r.buchi.push(buco(prec, { km: L, nome: null, gruppo: 'fine', ref: null }, true)); }
    return r;
  }

  // ================================================================ altimetria
  function durezza(dislivello, pendenza, c) {
    c = c || COSTANTI;
    var v = dislivello * pendenza / 100;
    var classe = v >= c.DUREZZA_DURA ? 'dura' : (v >= c.DUREZZA_MEDIA ? 'media' : 'lieve');
    return { valore: v, classe: classe, pallini: classe === 'dura' ? 3 : (classe === 'media' ? 2 : 1) };
  }
  function puntiProfilo(pr, i0, i1) {
    var o = [];
    for (var q = i0; q <= i1; q++) { o.push({ km: pr.km[q], ele: pr.ele[q] }); }
    return o;
  }
  function attraversaTrasf(pr, i, j) { for (var q = i; q < j; q++) { if (pr.salto[q]) { return true; } } return false; }

  function rampe(p) {
    if (p._rampe) { return p._rampe; }
    var c = p.c, pr = profilo(p), ks = pr.km, e = pr.ele, n = ks.length;
    var passi = Math.max(1, Math.round(c.RAMPA_KM / pr.passo)), fin = [], i;
    for (i = 0; i + passi < n; i++) {
      var j = i + passi, dk = ks[j] - ks[i];
      if (dk < c.RAMPA_KM - 1e-6 || attraversaTrasf(pr, i, j)) { continue; }
      if ((e[j] - e[i]) / (dk * 10) >= c.RAMPA_PCT - 1e-9) { fin.push([i, j]); }
    }
    var unite = [];
    fin.forEach(function (w) {
      var u = unite[unite.length - 1];
      if (u && w[0] <= u[1]) { u[1] = Math.max(u[1], w[1]); } else { unite.push([w[0], w[1]]); }
    });
    var gn = gruppiNomi(p, ['soste']);
    p._rampe = unite.map(function (u) {
      var i0 = u[0], i1 = u[1], km0 = ks[i0], km1 = ks[i1], lung = km1 - km0, m = e[i1] - e[i0], ip = i0, q;
      for (q = i0; q <= i1; q++) { if (e[q] > e[ip]) { ip = q; } }
      var luogo = vicino(p, km1, { max: c.VICINO_RAMPE_KM, gruppi: gn }) || vicino(p, km0, { max: c.VICINO_RAMPE_KM, gruppi: gn });
      return { tipo: 'rampa', km0: km0, km1: km1, km: lung, su: Math.round(m), pendenza: lung > 0 ? m / (lung * 10) : 0,
               kmPicco: ks[ip], elePicco: e[ip], luogo: luogo, punti: puntiProfilo(pr, i0, i1) };
    });
    return p._rampe;
  }

  function liscia(e, punti) {
    var h = Math.floor(punti / 2), n = e.length, o = new Array(n);
    for (var i = 0; i < n; i++) {
      var s = 0, k = 0;
      for (var j = i - h; j <= i + h; j++) { if (j >= 0 && j < n) { s += e[j]; k++; } }
      o[i] = s / k;
    }
    return o;
  }
  // zigzag con soglia H, punti alti e bassi alternati
  function zigzag(e, H) {
    var n = e.length, out = [], dir = 0, iMax = 0, iMin = 0;
    for (var i = 1; i < n; i++) {
      var v = e[i];
      if (dir >= 0 && v > e[iMax]) { iMax = i; }
      if (dir <= 0 && v < e[iMin]) { iMin = i; }
      if (dir >= 0 && e[iMax] - v > H) { out.push({ i: iMax, alto: true }); dir = -1; iMin = i; }
      else if (dir <= 0 && v - e[iMin] > H) { out.push({ i: iMin, alto: false }); dir = 1; iMax = i; }
    }
    if (dir === 1) { out.push({ i: iMax, alto: true }); }
    else if (dir === -1) { out.push({ i: iMin, alto: false }); }
    return out;
  }
  function trovaSalite(pr, s0, s1, es, H, minM, minPct, c) {
    var ks = pr.km, e = pr.ele, res = [], zz = zigzag(es, H), PP = c.PIANO_PASSI;
    for (var q = 0; q < zz.length - 1; q++) {
      if (zz[q].alto || !zz[q + 1].alto) { continue; }
      var s = zz[q].i, f = zz[q + 1].i;
      while (s + PP <= f && es[s + PP] - es[s] < c.PIANO_MIN_M) { s++; }
      while (f - PP >= s && es[f] - es[f - PP] < c.PIANO_MIN_M) { f--; }
      if (f <= s) { continue; }
      var a = s0 + s, b = s0 + f, lung = ks[b] - ks[a];
      if (!(lung > 0)) { continue; }
      var netto = e[b] - e[a], pend = netto / (lung * 10);
      if (netto < minM - 1e-9 || pend < minPct - 1e-9) { continue; }
      var acc = 0, maxR = null, w;
      for (w = a; w < b; w++) { if (e[w + 1] > e[w]) { acc += e[w + 1] - e[w]; } }
      var passi = Math.max(1, Math.round(c.RAMPA_KM / pr.passo));
      for (w = a; w + passi <= b; w++) {
        var dk = ks[w + passi] - ks[w];
        if (dk >= c.RAMPA_KM - 1e-6) { var r = (e[w + passi] - e[w]) / (dk * 10); if (maxR == null || r > maxR) { maxR = r; } }
      }
      res.push({ a: a, b: b, km0: ks[a], km1: ks[b], km: lung, dislivello: Math.round(netto), accumulata: Math.round(acc), pendenza: pend,
                 quotaCima: e[b], kmCima: ks[b], quotaInizio: e[a], rampaMax: maxR });
    }
    return res;
  }
  function luogoSalita(p, k) {
    var c = p.c, gn = gruppiNomi(p, ['soste']);
    var v = vicino(p, k, { max: c.VICINO_SALITE_KM, gruppi: gn });
    if (v) { return v; }
    var a = vicino(p, k, { gruppi: gn }), f = vicino(p, k, { gruppi: ['fuori'] });
    if (f && (!a || f.dist < a.dist)) { return f; }
    return a;
  }
  function salite(p) {
    if (p._salite) { return p._salite; }
    var c = p.c, pr = profilo(p), out = [];
    sezioni(pr).forEach(function (sz) {
      var e = pr.ele.slice(sz[0], sz[1] + 1);
      if (e.length < 2) { return; }
      var es = liscia(e, c.LISCIA_PUNTI);
      var piccole = trovaSalite(pr, sz[0], sz[1], es, c.SALITA_ZIGZAG_M, c.SALITA_MIN_M, c.SALITA_MIN_PCT, c);
      var grandi = trovaSalite(pr, sz[0], sz[1], es, c.GRANDE_ZIGZAG_M, c.GRANDE_MIN_M, c.GRANDE_MIN_PCT, c).filter(function (g) {
        return !piccole.some(function (s) { return Math.abs(s.km0 - g.km0) <= c.GRANDE_COINCIDE_KM + 1e-9 && Math.abs(s.km1 - g.km1) <= c.GRANDE_COINCIDE_KM + 1e-9; });
      });
      piccole.forEach(function (s) { s.grande = false; out.push(s); });
      grandi.forEach(function (s) { s.grande = true; out.push(s); });
    });
    out.sort(function (x, y) { return x.km0 - y.km0 || (y.grande ? 1 : 0) - (x.grande ? 1 : 0); });
    p._salite = out.map(function (s) {
      var dz = durezza(s.dislivello, s.pendenza, c);
      var li = luogoSalita(p, s.km0), lc = luogoSalita(p, s.km1);
      return { tipo: s.grande ? 'grande' : 'salita', grande: s.grande, km0: s.km0, km1: s.km1, km: s.km, dislivello: s.dislivello,
               accumulata: s.accumulata, conDiscese: s.accumulata > s.dislivello + c.CON_DISCESE_M, pendenza: s.pendenza,
               quotaInizio: s.quotaInizio, quotaCima: s.quotaCima, kmCima: s.kmCima, rampaMax: s.rampaMax,
               rampaPiuDura: s.rampaMax != null && s.rampaMax >= s.pendenza + c.RAMPA_PIU_DURA_PUNTI,
               durezza: dz.valore, classe: dz.classe, pallini: dz.pallini, luogoInizio: li, luogoCima: lc,
               stessoLuogo: !!(li && lc && li.ref === lc.ref), punti: puntiProfilo(pr, s.a, s.b) };
    });
    return p._salite;
  }

  function statistiche(p) {
    if (p._stat) { return p._stat; }
    var c = p.c, pr = profilo(p), e = pr.ele, ks = pr.km, i, iMax = 0, iMin = 0;
    for (i = 1; i < e.length; i++) { if (e[i] > e[iMax]) { iMax = i; } if (e[i] < e[iMin]) { iMin = i; } }
    var best = null;
    function chiudi(lo, hi) {
      var d = e[hi] - e[lo];
      if (hi > lo && (!best || d > best.d)) { best = { lo: lo, hi: hi, d: d }; }
    }
    sezioni(pr).forEach(function (sz) {
      var lo = sz[0], hi = sz[0];
      for (var q = sz[0] + 1; q <= sz[1]; q++) {
        if (e[q] > e[hi]) { hi = q; }
        // si chiude se si scende di più di 60 m sotto l'alto o sotto il basso; finché non si è ancora
        // guadagnato niente, il basso segue il piano (così la salita comincia dove sale davvero)
        else if (e[hi] - e[q] > c.FIATO_DISCESA_M || e[q] < e[lo] || (hi === lo && e[q] <= e[lo])) { chiudi(lo, hi); lo = q; hi = q; }
      }
      chiudi(lo, hi);
    });
    var sg = null;
    if (best && best.d >= c.FIATO_MIN_M - 1e-9) {
      sg = { km0: ks[best.lo], km1: ks[best.hi], km: ks[best.hi] - ks[best.lo], dislivello: Math.round(best.d),
             quotaInizio: e[best.lo], quotaCima: e[best.hi], vicino: vicino(p, ks[best.lo], { max: c.VICINO_KM }) };
    }
    p._stat = {
      puntoPiuAlto: { km: ks[iMax], ele: e[iMax], vicino: vicino(p, ks[iMax], { max: c.VICINO_KM }) },
      puntoPiuBasso: { km: ks[iMin], ele: e[iMin] },
      salitaPiuGrande: sg
    };
    return p._stat;
  }

  // dati di una zona scelta sul profilo (salita e discesa dalle cumulate, come le tappe)
  function zona(p, a, b) {
    var c = p.c, L = p.kmTot, k0 = clamp(Math.min(a, b), 0, L), k1 = clamp(Math.max(a, b), 0, L);
    if (k1 - k0 < c.ZONA_MIN_KM) { k1 = Math.min(L, k0 + c.ZONA_MIN_KM); k0 = Math.max(0, Math.min(k0, k1 - c.ZONA_MIN_KM)); }
    var pa = punto(p, k0), pb = punto(p, k1);
    var da = vicino(p, k0, { max: c.VICINO_KM }), al = vicino(p, k1, { max: c.VICINO_KM });
    return { km0: k0, km1: k1, km: k1 - k0, su: pb.su - pa.su, giu: pb.giu - pa.giu, da: da, a: al, stessoLuogo: !!(da && al && da.ref === al.ref) };
  }

  // ================================================================ giorni
  function regolaGiorni(km, c) {
    c = c || COSTANTI;
    var mx = Math.max(c.GIORNI_MINIMO_MAX, Math.min(c.GIORNI_TETTO, Math.round(km / c.GIORNI_KM_OPZIONI)));
    var ob = km / c.GIORNI_KM_PROPOSTA, best = 1;
    for (var o = 1; o <= mx; o++) { if (Math.abs(o - ob) < Math.abs(best - ob) - 1e-12) { best = o; } }
    return { min: 1, max: mx, proposta: best };
  }
  // limiti e proposta dei giorni. idPercorso è l'id del percorso o il composto (per l'anello vale la regola)
  function proposta(evento, idPercorso, kmTot) {
    var c = costanti(evento), r = regolaGiorni(kmTot, c), gg = (evento && evento.giorni) || {};
    var min = gg.min >= 1 ? Math.round(gg.min) : 1;
    var max = gg.max >= min ? Math.round(gg.max) : Math.max(min, r.max);
    var id = idPercorso, anelloSi = false;
    if (id && typeof id === 'object') { anelloSi = id.tipoComposto === 'anello'; id = id.id; }
    var gp = null, fonte = 'regola';
    if (!anelloSi && id != null) {
      var per = evento.percorsi && evento.percorsi[id];
      if (per && per.giorni >= 1) { gp = Math.round(per.giorni); fonte = 'percorso'; }
      else {
        var sc = evento.scelte || {}, basi = {}, vari = {};
        (sc.base || []).forEach(function (b) { basi[b.id] = b; });
        (sc.varianti || []).forEach(function (v) { vari[v.id] = v; });
        var parti = String(id).split('+'), b0 = basi[parti[0]];
        if (b0 && b0.giorni >= 1) {
          var tot = Math.round(b0.giorni), tutte = true;
          for (var q = 1; q < parti.length; q++) { if (vari[parti[q]]) { tot += Math.round(+vari[parti[q]].giorni_in_piu || 0); } else { tutte = false; } }
          if (tutte) { gp = tot; fonte = 'scelte'; }
        }
      }
    }
    if (gp == null) { gp = r.proposta; }
    return { min: min, max: max, giorni: clamp(gp, min, max), fonte: fonte, regola: r };
  }

  // chiave delle notti a mano: se cambia, le notti a mano si buttano (cambio di percorso, tratti, giorni, tipi o lunghezza)
  function firma(p, giorni, tipi) {
    return [p.id, p.kmTot.toFixed(3), Math.round(+giorni), unici((tipi || []).map(String)).sort().join(',')].join('|');
  }

  // ================================================================ GPX
  var TESTI_GPX = {
    creatore: 'Pianifica il tuo viaggio',
    notte: 'Notte {n} · {luogo}',
    notteDesc: 'km {km} del tuo viaggio',
    bivacco: 'bivacco vicino a {luogo}',
    bivaccoSolo: 'bivacco',
    km: 'km {km}',
    servizi: { acqua: 'acqua', mangiare: 'mangiare', negozio: 'negozio', farmacia: 'farmacia', officina: 'officina', treno: 'treno' },
    dormire: { H: 'hotel, B&B o agriturismo', C: 'campeggio', R: 'rifugio', V: 'bivacco' },
    fontana: 'acqua',
    punto: '{gruppo} {n} · {nome}',
    stati: { da_confermare: 'da confermare', confermato: 'confermato' },
    sosta: { imprescindibile: '◆ {nome}', sosta: '◇ {nome}' },
    livelli: { imprescindibile: 'imprescindibile', sosta: 'merita una sosta' },
    zonaDesc: 'km {da}–{a}',
    trasferimento: '{icona} {da} → {a}',
    icone: { traghetto: '⛴', treno: '🚆', bus: '🚌' },
    minuti: '{min} min',
    simboli: { traghetto: 'Anchor' }
  };
  function unisciTesti(a, b) {
    var o = {}, k;
    for (k in a) { if (has(a, k)) { o[k] = a[k]; } }
    if (b) {
      for (k in b) {
        if (!has(b, k) || b[k] == null) { continue; }
        if (typeof b[k] === 'object' && !Array.isArray(b[k]) && typeof o[k] === 'object') { o[k] = unisciTesti(o[k], b[k]); }
        else { o[k] = b[k]; }
      }
    }
    return o;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
  }
  function nomeNotte(x, T, L) {
    if (x.tipo === 'V') { return x.vicinoA && testo(x.vicinoA.nome, L) ? forma(T.bivacco, { luogo: testo(x.vicinoA.nome, L) }) : T.bivaccoSolo; }
    return testo(x.nome, L);
  }
  function estratto(s, n) { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s; }

  // testi = etichette nella lingua scelta (vedi TESTI_GPX), opz = { lingua, tipi (notte scelti), nome (della traccia) }
  function gpx(p, piano, testi, opz) {
    opz = opz || {};
    var T = unisciTesti(TESTI_GPX, testi || {}), L = opz.lingua || T.lingua || 'it', ev = p.evento || {};
    var tipi = opz.tipi || (piano && piano.tipi) || [], w = [];
    // opz.finestra = [km0, km1] scrive solo quel pezzo di viaggio (una tappa), con i suoi punti
    var fin = opz.finestra && opz.finestra.length === 2 ? [Math.max(0, +opz.finestra[0]), Math.min(p.kmTot, +opz.finestra[1])] : null;
    function wpt(km, lat, lon, nome, desc, sym, tipo) {
      if (fin && (km < fin[0] - 1e-6 || km > fin[1] + 1e-6)) { return; }
      if (typeof lat !== 'number' || typeof lon !== 'number' || !isFinite(lat) || !isFinite(lon)) { return; }
      var nm = pulisci(nome);
      if (!nm) { return; }
      w.push({ km: km, lat: lat, lon: lon, nome: nm, desc: pulisci(desc), sym: sym, tipo: tipo, o: w.length });
    }
    function kmT(k) { return forma(T.km, { km: num(k, 1, L) }); }
    (piano ? piano.notti : []).forEach(function (x) {
      wpt(x.km, x.lat, x.lon, forma(T.notte, { n: x.n, luogo: nomeNotte(x, T, L) }), forma(T.notteDesc, { km: num(x.km, 1, L) }),
          x.tipo === 'V' ? 'Campground' : 'Lodging', 'notte');
    });
    p.luoghi.forEach(function (l) {
      if (!l.s) { return; }
      var dorme = TIPI_STRUTTURA.filter(function (t) { return tipi.indexOf(t) >= 0 && l.s[t] > 0; });
      if (!(l.s.acqua > 0) && !(l.s.mangiare > 0) && !dorme.length) { return; }
      var voci = [];
      ['acqua', 'mangiare', 'negozio', 'farmacia', 'officina', 'treno'].forEach(function (s) { if (l.s[s] > 0) { voci.push(T.servizi[s]); } });
      TIPI_STRUTTURA.forEach(function (t) { if (l.s[t] > 0) { voci.push(T.dormire[t]); } });
      var sym = l.s.acqua > 0 ? 'Drinking Water' : (l.s.mangiare > 0 ? 'Restaurant' : (dorme[0] === 'C' ? 'Campground' : 'Lodging'));
      wpt(l.km, l.lat, l.lon, testo(l.nome, L), kmT(l.km) + ' · ' + voci.join(' · '), sym, 'luogo');
    });
    p.fontane.forEach(function (f) { wpt(f.km, f.lat, f.lon, testo(f.nome, L) || T.fontana, kmT(f.km) + ' · ' + T.fontana, 'Drinking Water', 'acqua'); });
    p.fuori.forEach(function (f) {
      if (tipi.indexOf(f.cat) < 0) { return; }
      wpt(f.km, f.lat, f.lon, testo(f.nome, L), kmT(f.km) + ' · ' + (T.dormire[f.cat] || f.cat), f.cat === 'C' ? 'Campground' : 'Lodging', 'dormire');
    });
    var pe = ev.punti_evento || {};
    p.punti.forEach(function (x) {
      var eg = pe[x.gruppo] || {};
      var lat = x.lat != null ? x.lat : punto(p, x.km).lat, lon = x.lon != null ? x.lon : punto(p, x.km).lon;
      wpt(x.km, lat, lon, forma(T.punto, { gruppo: testo(eg.nome, L), n: x.n != null ? x.n : '', nome: testo(x.nome, L) }),
          kmT(x.km) + (x.stato && T.stati[x.stato] ? ' · ' + T.stati[x.stato] : ''), eg.simbolo_gpx || (eg.sigla ? 'Campground' : 'Flag, Blue'), 'punto');
    });
    p.zone.forEach(function (z) {
      if (z.ripetuta) { return; }
      var pt = punto(p, z.km0);
      wpt(z.km0, pt.lat, pt.lon, testo(z.ref.titolo, L), forma(T.zonaDesc, { da: num(z.km0, 0, L), a: num(z.km1, 0, L) }), 'Scenic Area', 'zona');
    });
    p.soste.forEach(function (s) {
      var lat = s.lat != null ? s.lat : punto(p, s.km).lat, lon = s.lon != null ? s.lon : punto(p, s.km).lon;
      var liv = s.livello === 'imprescindibile' ? 'imprescindibile' : 'sosta';
      wpt(s.km, lat, lon, forma(T.sosta[liv], { nome: testo(s.titolo, L) }),
          kmT(s.km) + ' · ' + T.livelli[liv] + (testo(s.testo, L) ? ' · ' + estratto(testo(s.testo, L), 160) : ''), 'Scenic Area', 'sosta');
    });
    p.partner.forEach(function (x) {
      var lat = x.lat != null ? x.lat : punto(p, x.km).lat, lon = x.lon != null ? x.lon : punto(p, x.km).lon;
      wpt(x.km, lat, lon, testo(x.nome, L), kmT(x.km) + (testo(x.testo, L) ? ' · ' + estratto(testo(x.testo, L), 160) : ''), 'Shopping Center', 'partner');
    });
    p.trasferimenti.forEach(function (t) {
      var lat = t.da.lat != null ? t.da.lat : t.latPrima, lon = t.da.lon != null ? t.da.lon : t.lonPrima;
      var desc = kmT(t.km) + (testo(t.testo, L) ? ' · ' + testo(t.testo, L) : '') + (t.minuti ? ' · ' + forma(T.minuti, { min: t.minuti }) : '');
      wpt(t.km, lat, lon, forma(T.trasferimento, { icona: T.icone[t.tipo] || '', da: testo(t.da.nome, L), a: testo(t.a.nome, L) }), desc,
          (t.ref && t.ref.simbolo_gpx) || T.simboli[t.tipo] || 'Flag, Blue', 'trasferimento');
    });
    w.sort(function (a, b) { return a.km - b.km || a.o - b.o; });
    var nome = opz.nome || pulisci([ev.nome, ev.edizione].filter(Boolean).join(' ')) || 'Pianifica il tuo viaggio';
    var x = ['<?xml version="1.0" encoding="UTF-8"?>',
      '<gpx version="1.1" creator="' + esc(T.creatore) + '" xmlns="http://www.topografix.com/GPX/1/1" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.topografix.com/GPX/1/1 http://www.topografix.com/GPX/1/1/gpx.xsd">',
      '<metadata><name>' + esc(nome) + '</name></metadata>'];
    w.forEach(function (q) {
      x.push('<wpt lat="' + q.lat.toFixed(6) + '" lon="' + q.lon.toFixed(6) + '"><name>' + esc(q.nome) + '</name><desc>' + esc(q.desc) +
             '</desc><sym>' + esc(q.sym) + '</sym><type>' + esc(q.tipo) + '</type></wpt>');
    });
    function trkpt(lat, lon, ele) { x.push('<trkpt lat="' + lat.toFixed(6) + '" lon="' + lon.toFixed(6) + '"><ele>' + (Math.round(ele * 10) / 10).toFixed(1) + '</ele></trkpt>'); }
    function pezzo(k0, k1) {
      var pa = punto(p, k0), pb = punto(p, k1), j;
      x.push('<trkseg>'); trkpt(pa.lat, pa.lon, pa.ele);
      for (j = 0; j < p.km.length; j++) { if (p.km[j] > k0 + 1e-6 && p.km[j] < k1 - 1e-6) { trkpt(p.lat[j], p.lon[j], p.ele[j]); } }
      trkpt(pb.lat, pb.lon, pb.ele); x.push('</trkseg>');
    }
    // opz.tappe = [{ km0, km1, nome }] scrive una traccia per tappa nello stesso file
    if (opz.tappe && opz.tappe.length) {
      opz.tappe.forEach(function (tp) { x.push('<trk><name>' + esc(pulisci(tp.nome) || nome) + '</name>'); pezzo(tp.km0, tp.km1); x.push('</trk>'); });
      x.push('</gpx>');
      return x.join('\n') + '\n';
    }
    x.push('<trk><name>' + esc(nome) + '</name>');
    var seg = null;
    if (fin) { pezzo(fin[0], fin[1]); }
    (fin ? [] : p.pezzi).forEach(function (pz) {
      var i = pz.i0;
      if (!pz.unito || !seg) {
        if (seg) { x.push('</trkseg>'); }
        x.push('<trkseg>'); seg = true;
      } else { i = pz.i0 + 1; }
      for (; i <= pz.i1; i++) {
        x.push('<trkpt lat="' + p.lat[i].toFixed(6) + '" lon="' + p.lon[i].toFixed(6) + '"><ele>' + (Math.round(p.ele[i] * 10) / 10).toFixed(1) + '</ele></trkpt>');
      }
    });
    if (seg) { x.push('</trkseg>'); }
    x.push('</trk>', '</gpx>');
    return x.join('\n') + '\n';
  }

  // nome del file, es. evento-lungo-isola-5-giorni.gpx
  function nomeFile(evento, p, giorni, parolaGiorni) {
    var parti = [evento && evento.id ? slug(evento.id) : slug((evento && evento.nome) || 'viaggio'), slug(p && p.id != null ? p.id : ''),
                 giorni != null ? (Math.round(+giorni) + '-' + slug(parolaGiorni || 'giorni')) : ''];
    return parti.filter(Boolean).join('-') + '.gpx';
  }

  // ================================================================ meteo (Open-Meteo), solo calcoli. La chiamata la fa la pagina
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function isoUTC(t) { var d = new Date(t); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); }
  function utc(iso) { var q = String(iso).split('-'); return Date.UTC(+q[0], +q[1] - 1, +q[2], 12); }
  function dataPiu(iso, giorni) { return isoUTC(utc(iso) + giorni * 86400000); }
  function giorniFra(a, b) { return Math.round((utc(b) - utc(a)) / 86400000); }
  function oggiIso() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }

  function meteoPunti(p, tp, partenza, opz) {
    opz = opz || {};
    var c = p.c, oggi = opz.oggi || oggiIso();
    return tp.map(function (t, i) {
      var data = dataPiu(partenza, i), mid = (t.km0 + t.km1) / 2;
      var l = p.luoghi.length ? vicino(p, mid, { gruppi: ['luoghi'] }) : null;
      var pm = punto(p, mid), a = punto(p, t.km0), b = punto(p, t.km1);
      var lat = l && typeof l.ref.lat === 'number' ? l.ref.lat : pm.lat, lon = l && typeof l.ref.lon === 'number' ? l.ref.lon : pm.lon;
      var nome = l ? l.nome : ((vicino(p, mid) || {}).nome || null);
      var rt = distKm(a.lat, a.lon, b.lat, b.lon) >= c.ROTTA_MIN_KM ? rotta(a.lat, a.lon, b.lat, b.lon) : null;
      var dg = giorniFra(oggi, data);
      return { giorno: i + 1, data: data, lat: lat, lon: lon, luogo: nome, rotta: rt, giorniDaOggi: dg, passato: dg < 0,
               lontano: dg > c.METEO_GIORNI - 1, indicativa: dg > c.METEO_INDICATIVA_GIORNI };
    });
  }
  function meteoUrl(pm, fuso) {
    var q = pm.filter(function (x) { return !x.lontano && !x.passato; });
    if (!q.length) { return null; }
    return 'https://api.open-meteo.com/v1/forecast?latitude=' + q.map(function (x) { return x.lat.toFixed(3); }).join(',') +
      '&longitude=' + q.map(function (x) { return x.lon.toFixed(3); }).join(',') +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max,wind_direction_10m_dominant' +
      '&timezone=' + encodeURIComponent(fuso || 'auto') + '&start_date=' + q[0].data + '&end_date=' + q[q.length - 1].data;
  }
  function iconaMeteo(codice) {
    var k = +codice;
    if (k === 0) { return 'sereno'; }
    if (k <= 2) { return 'poco_nuvoloso'; }
    if (k === 3) { return 'nuvoloso'; }
    if (k <= 48) { return 'nebbia'; }
    if (k <= 67) { return 'pioggia'; }
    if (k <= 77) { return 'neve'; }
    if (k <= 82) { return 'rovesci'; }
    if (k === 85 || k === 86) { return 'neve'; }
    return 'temporale';
  }
  function dir8(gradi) { return Math.round((((+gradi) % 360) + 360) % 360 / 45) % 8; }
  function ventoRispetto(dirVento, rt, c) {
    c = c || COSTANTI;
    if (dirVento == null || rt == null || !isFinite(dirVento) || !isFinite(rt)) { return null; }
    var d = Math.abs(dirVento - rt) % 360;
    if (d > 180) { d = 360 - d; }
    return d <= c.VENTO_CONTRO_GRADI ? 'contro' : (d >= c.VENTO_FAVORE_GRADI ? 'favore' : 'lato');
  }
  function meteoLeggi(json, pm, c) {
    var arr = Array.isArray(json) ? json : [json], q = 0;
    return pm.map(function (x) {
      var r = { giorno: x.giorno, data: x.data, luogo: x.luogo, lontano: x.lontano, passato: x.passato, indicativa: x.indicativa, dati: false };
      if (x.lontano || x.passato) { return r; }
      var risp = arr[q++], d = risp && risp.daily;
      if (!d || !d.time) { return r; }
      var j = d.time.indexOf(x.data);
      if (j < 0 || !d.weather_code || d.weather_code[j] == null) { return r; }
      var dir = d.wind_direction_10m_dominant ? d.wind_direction_10m_dominant[j] : null;
      r.dati = true;
      r.codice = d.weather_code[j];
      r.icona = iconaMeteo(r.codice);
      r.tmax = d.temperature_2m_max && d.temperature_2m_max[j] != null ? Math.round(d.temperature_2m_max[j]) : null;
      r.tmin = d.temperature_2m_min && d.temperature_2m_min[j] != null ? Math.round(d.temperature_2m_min[j]) : null;
      r.pioggia = d.precipitation_probability_max && d.precipitation_probability_max[j] != null ? Math.round(d.precipitation_probability_max[j]) : null;
      r.vento = d.wind_speed_10m_max && d.wind_speed_10m_max[j] != null ? Math.round(d.wind_speed_10m_max[j]) : null;
      r.direzione = dir;
      r.dir8 = dir != null ? dir8(dir) : null;
      r.rispetto = ventoRispetto(dir, x.rotta, c);
      return r;
    });
  }

  // ================================================================ tutto insieme
  // scelta = { percorso: id } oppure { anello: { partenza, senso, tratti } }, più giorni, tipi, fisse
  function pianifica(evento, dati, scelta) {
    scelta = scelta || {};
    var p = scelta.anello ? componiAnello(evento, dati, scelta.anello) : componi(evento, dati, scelta.percorso);
    var pr = proposta(evento, p, p.kmTot);
    var g = scelta.giorni != null ? clamp(Math.round(+scelta.giorni), pr.min, pr.max) : pr.giorni;
    var cand = candidati(p, scelta.tipi || tipiNotte(evento).iniziali);
    var piano = notti(p, g, cand, scelta.fisse);
    var tp = tappe(p, piano);
    return { p: p, proposta: pr, giorni: g, candidati: cand, piano: piano, tappe: tp, riepilogo: riepilogo(p, piano, tp) };
  }

  return {
    versione: VERSIONE,
    COSTANTI: COSTANTI, costanti: costanti, SERVIZI: SERVIZI, COLONNE: COLONNE, TIPI_MOTORE: TIPI_MOTORE, TESTI_GPX: TESTI_GPX,
    componi: componi, anello: anello, opzioniAnello: opzioniAnello, componiAnello: componiAnello,
    punto: punto, profilo: profilo, fatica: fatica, faticaA: faticaA, kmDaFatica: kmDaFatica,
    vicino: vicino, kmVicinoA: kmVicinoA,
    tipiNotte: tipiNotte, candidati: candidati, notti: notti, intervallo: intervallo, aggancia: aggancia, passo: passo, firma: firma,
    tappe: tappe, riepilogo: riepilogo, buchi: buchi,
    rampe: rampe, salite: salite, statistiche: statistiche, durezza: durezza, zona: zona,
    regolaGiorni: regolaGiorni, proposta: proposta,
    gpx: gpx, nomeFile: nomeFile,
    meteo: { punti: meteoPunti, url: meteoUrl, leggi: meteoLeggi, icona: iconaMeteo, dir8: dir8, rispetto: ventoRispetto,
             dataPiu: dataPiu, giorniFra: giorniFra, oggi: oggiIso },
    pianifica: pianifica,
    testo: testo, num: num, pct: pct, forma: forma, slug: slug, distKm: distKm, rotta: rotta
  };
}));
