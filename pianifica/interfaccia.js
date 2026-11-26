// Pagina del pianificatore, generica. Legge window.PIANIFICA_EVENTO, PIANIFICA_DATI, PIANIFICA_TESTI e PianificaMotore.
// Profilo e mappa (profilo.js, mappa.js) sono facoltativi, la pagina gira anche senza.
(function () {
  'use strict';
  var E = window.PIANIFICA_EVENTO, D = window.PIANIFICA_DATI, M = window.PianificaMotore, TT = window.PIANIFICA_TESTI || {};
  var radice = document.getElementById('pf-app');
  if (!E || !D || !M || !radice) { if (radice) radice.textContent = 'Pianificatore non disponibile / Planner not available'; return; }

  function lsGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* niente */ } }
  var Q = new URLSearchParams(location.search);
  var PROVA = Q.get('prova') === '1';

  // Cancello dell'evento
  if (E.cancello && E.cancello.chiave && lsGet(E.cancello.chiave) !== E.cancello.valore) {
    location.replace(E.cancello.ritorno || (E.ritorno && E.ritorno.url) || '../');
    return;
  }

  // Colori e font dell'evento
  (function () {
    var c = E.colori || {}, s = document.documentElement.style, f = E.font || {};
    var mappa = { primario: '--pf-primario', primario_chiaro: '--pf-primario-chiaro', accento: '--pf-accento', fondo: '--pf-fondo', carta: '--pf-carta', inchiostro: '--pf-inchiostro', spento: '--pf-spento' };
    Object.keys(mappa).forEach(function (k) { if (c[k]) s.setProperty(mappa[k], c[k]); });
    if (f.titoli) s.setProperty('--pf-titoli', "'" + f.titoli + "',system-ui,sans-serif");
    if (f.testo) s.setProperty('--pf-testo', "'" + f.testo + "',system-ui,sans-serif");
  })();

  var LINGUE = E.lingue || ['it', 'en'];
  var L = Q.get('lang') || lsGet((E.chiavi && E.chiavi.lingua) || 'pf-lang') || E.lingua_predefinita || 'it';
  if (LINGUE.indexOf(L) < 0) L = LINGUE[0];
  document.documentElement.lang = L;
  function t(k) { var v = (TT[L] && TT[L][k]); if (v == null && TT.it) v = TT.it[k]; return v == null ? k : v; }
  var BOTT = E.acqua === 'bottiglia';
  var RWMAPPA = !!(E.rwgps && E.rwgps.route_id);
  var t0 = t;
  t = function (k) { if (BOTT && (k === 's_acqua' || k === 'c_acqua' || k === 'rc_acqua')) { var v = t0(k + '_bott'); if (v !== k + '_bott') return v; } return t0(k); };
  function tx(v) { return M.testo(v, L) || ''; }
  function f(k, o) { return M.forma(t(k), o); }
  function n(x, d) { return M.num(x, d || 0, L); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  var PREF = (E.chiavi && E.chiavi.prefisso) || 'pf-';
  var CHIAVE = PREF + 'pianifica';
  var TN = M.tipiNotte(E);
  var SOGLIE = [20, 30, 40, 60];

  // Stato iniziale, poi localStorage, poi indirizzo
  var S = { base: null, var: [], giorni: null, tipi: TN.iniziali.slice(), avvisi: ['acqua'], soglia: 30, data: (E.date && E.date.partenza_min) || '', fisse: [], firma: '' };
  (function () {
    var basi = (E.scelte && E.scelte.base) || [];
    S.base = basi.length ? basi[0].id : Object.keys(E.percorsi)[0];
    var pref = E.chiavi && E.chiavi.percorso_preferito && lsGet(E.chiavi.percorso_preferito);
    var dp = pref && E.scelte && E.scelte.da_preferenza && E.scelte.da_preferenza[pref];
    if (dp) { var pz = dp.split('+'); S.base = pz[0]; S.var = pz.slice(1); }
    try { var mem = JSON.parse(lsGet(CHIAVE) || 'null'); if (mem && typeof mem === 'object') Object.keys(S).forEach(function (k) { if (mem[k] != null) S[k] = mem[k]; }); } catch (e) { /* niente */ }
    if (Q.get('p')) { var pq = Q.get('p').replace(/ /g, '+').split('+'); S.base = pq[0]; S.var = pq.slice(1); }
    if (Q.get('g')) S.giorni = parseInt(Q.get('g'), 10) || null;
    if (Q.get('d') != null) S.tipi = Q.get('d').split('').filter(function (x) { return TN.tipi.indexOf(x) >= 0; });
    if (Q.get('a') != null) S.avvisi = Q.get('a').split(',').filter(function (x) { return M.SERVIZI.indexOf(x) >= 0; });
    if (Q.get('s')) S.soglia = parseInt(Q.get('s'), 10) || 30;
    if (Q.get('dt')) S.data = Q.get('dt');
    if (Q.get('f')) S.fisse = Q.get('f').split(',').map(function (x) { var a = x.split('-'); return { n: +a[0], km: +a[1] }; }).filter(function (x) { return x.n > 0 && isFinite(x.km); });
    if (!S.tipi.length) S.tipi = TN.iniziali.slice();
  })();

  function idPercorso() {
    var id = [S.base].concat(S.var).join('+');
    if (E.percorsi[id]) return id;
    S.var = []; return S.base;
  }
  function salva() {
    lsSet(CHIAVE, JSON.stringify(S));
    var q = new URLSearchParams();
    if (PROVA) q.set('prova', '1');
    q.set('lang', L); q.set('p', idPercorso()); if (S.giorni) q.set('g', S.giorni);
    q.set('d', S.tipi.join('')); q.set('a', S.avvisi.join(',')); q.set('s', S.soglia); if (S.data) q.set('dt', S.data);
    if (S.fisse.length) q.set('f', S.fisse.map(function (x) { return x.n + '-' + Math.round(x.km * 1000) / 1000; }).join(','));
    try { history.replaceState(null, '', '?' + q.toString()); } catch (e) { /* niente */ }
  }

  // Scheletro della pagina, fatto una volta
  var logo = E.logo ? '<img src="' + esc(E.logo) + '" alt="' + esc(E.nome) + '">' : '<b>' + esc(E.nome) + '</b>';
  radice.innerHTML =
    '<header class="pf-testa">' + logo + '<span class="pf-sp"></span>' +
      (E.ritorno && E.ritorno.url ? '<a href="' + esc(E.ritorno.url) + '">← ' + esc(tx(E.ritorno.testo)) + '</a>' : '') +
      '<span class="pf-lingue">' + LINGUE.map(function (x) { return '<button data-lang="' + x + '" class="' + (x === L ? 'on' : '') + '">' + x.toUpperCase() + '</button>'; }).join(' ') + '</span>' +
    '</header>' +
    '<section class="pf-intro"><h1 id="pf-titolo"></h1>' +
      (E.rwgps ? '<p class="pf-partner">' + (E.rwgps.logo_serie ? '<img class="pf-logo-serie" src="' + esc(E.rwgps.logo_serie) + '" alt="Bike Adventure Series">' : '') +
        '<span>' + esc(t('partnership')) + '</span>' +
        '<a href="https://ridewithgps.com" target="_blank" rel="noopener"><img class="pf-logo-rwgps" src="https://ridewithgps.com/images/logos/horizontal-logo.svg" alt="Ride with GPS"></a></p>' : '') +
      '<p id="pf-intro-t"></p></section>' +
    '<h2 id="pf-h-modulo"></h2>' +
    '<section class="pf-modulo" id="pf-modulo"></section>' +
    '<div class="pf-riepilogo" id="pf-riep"></div>' +
    '<div class="pf-avvisi" id="pf-avv"></div>' +
    '<section id="pf-nota-b"></section>' +
    '<section><h2 id="pf-h-profilo"></h2><p class="pf-suggerimento" id="pf-sugg"></p><div class="pf-grafici"><div id="pf-profilo"></div>' + (RWMAPPA ? '<div id="pf-mappa-rwgps"></div><div id="pf-mappa" style="display:none"></div>' : '<div id="pf-mappa"></div>') + '</div>' +
      '<p class="pf-statriga" id="pf-stat"></p><p class="pf-legenda" id="pf-leg"></p>' +
      '</section>' +
    '<section id="pf-tappe"></section>' +
    '<section id="pf-ppp"></section>' +
    '<section id="pf-rwgps"></section>' +
    '<footer class="pf-piede" id="pf-piede"></footer>';
  document.title = (tx(E.testi && E.testi.titolo) || t('titolo')) + ' · ' + E.nome;
  document.getElementById('pf-titolo').textContent = tx(E.testi && E.testi.titolo) || t('titolo');
  document.getElementById('pf-intro-t').textContent = tx(E.testi && E.testi.intro) || t('intro');
  function passo(nu, testo) { return '<span class="pf-passo">' + nu + '</span>' + esc(testo); }
  document.getElementById('pf-h-modulo').innerHTML = passo(1, t('passo_modulo'));

  // Profilo e mappa, se ci sono
  var R = null; // ultimo calcolo
  var prof = null, mappa = null;
  function crea() {
    try {
      if (RWMAPPA) {
        // mappa e altimetria ufficiali di Ride with GPS, incorporate. La nostra mappa non si crea.
        var c = E.rwgps, src = 'https://ridewithgps.com/embeds?type=route&id=' + encodeURIComponent(c.route_id) + '&metricUnits=true&sampleGraph=true' +
          (c.privacy_code ? '&privacyCode=' + encodeURIComponent(c.privacy_code) : '');
        document.getElementById('pf-mappa-rwgps').innerHTML = '<iframe src="' + esc(src) + '" title="Ride with GPS" loading="lazy" scrolling="no"></iframe>' +
          '<p class="pf-piccolo">' + esc(t('rwgps_mappa_nota')) + '</p>';
      } else if (window.PianificaMappa && window.PianificaMappa.crea) {
        mappa = window.PianificaMappa.crea(document.getElementById('pf-mappa'), { t: t, lingua: L, onHover: function (km) { if (prof && prof.evidenzia) prof.evidenzia(km); } });
      }
    } catch (e) { console.warn('mappa', e); mappa = null; }
    try {
      if (window.PianificaProfilo && window.PianificaProfilo.crea) {
        prof = window.PianificaProfilo.crea(document.getElementById('pf-profilo'), {
          t: t, lingua: L,
          onHover: function (km) { if (mappa && mappa.evidenzia) mappa.evidenzia(km); },
          onSelezione: function (a, b) { if (mappa && mappa.zoomKm) { if (a == null) mappa.zoomKm(null); else mappa.zoomKm(a, b); } },
          onNotte: notteAMano
        });
      }
    } catch (e) { console.warn('profilo', e); prof = null; }
  }

  function notteAMano(nn, km) {
    if (!R || nn == null || km == null) return;
    var nt = R.piano.notti.filter(function (x) { return x.n === nn; })[0] || R.piano.notti[nn - 1];
    var dove = null;
    try { dove = M.aggancia(R.p, R.cand, km, M.intervallo(R.p, R.piano, nn)); } catch (e) { dove = null; }
    var kmN = dove ? dove.km : null;
    if (kmN == null || (nt && Math.abs(kmN - nt.km) <= 0.05)) { disegna(); return; }
    S.fisse = S.fisse.filter(function (x) { return x.n !== nn; }).concat([{ n: nn, km: kmN }]);
    aggiorna();
  }

  function calcola() {
    var id = idPercorso();
    var p = M.componi(E, D, id);
    var pr = M.proposta(E, p, p.kmTot);
    var gmin = pr.min || (E.giorni && E.giorni.min) || 1, gmax = pr.max || (E.giorni && E.giorni.max) || 7;
    var g = S.giorni || pr.giorni;
    g = Math.max(gmin, Math.min(gmax, g));
    var tipi = S.tipi.slice();
    var cand = M.candidati(p, tipi);
    var firma = M.firma(p, g, tipi);
    if (S.firma !== firma) { S.fisse = []; S.firma = firma; }
    var piano = M.notti(p, g, cand, S.fisse);
    if (piano.fisseScartate) { S.fisse = []; piano = M.notti(p, g, cand, []); }
    var tappe = M.tappe(p, piano);
    var riep = M.riepilogo(p, piano, tappe);
    var rampe = [], salite = [], stat = null;
    try { rampe = M.rampe(p); } catch (e) { console.warn(e); }
    try { salite = M.salite(p); } catch (e) { console.warn(e); }
    try { stat = M.statistiche(p); } catch (e) { console.warn(e); }
    var buchi = S.avvisi.map(function (s) {
      var b = M.buchi(p, s, S.soglia, tipi);
      return { servizio: s, senzaDati: b.senzaDati, punti: (b.punti || []).map(function (x) { return x.km; }),
               tratti: (b.buchi || []).map(function (x) { return { da: x.da, a: x.a, km: x.km }; }), grezzi: b };
    });
    return { id: id, p: p, pr: pr, gmin: gmin, gmax: gmax, giorni: g, tipi: tipi, cand: cand, piano: piano, tappe: tappe, riep: riep, rampe: rampe, salite: salite, stat: stat, buchi: buchi };
  }

  function nomeTipo(x) {
    var s = TN.sigle && TN.sigle[x];
    if (s && E.punti_evento && E.punti_evento[s] && tx(E.punti_evento[s].nome)) return tx(E.punti_evento[s].nome);
    return t('tipo_' + x);
  }
  function nomePunto(x) {
    if (!x) return '';
    if (x.nome) return tx(x.nome);
    if (x.vicinoA && x.vicinoA.nome) return f('bivacco_vicino', { nome: tx(x.vicinoA.nome) });
    return t('bivacco');
  }
  function nomeBase(id) { var b = (E.scelte.base || []).filter(function (x) { return x.id === id; })[0]; return b ? tx(b.nome) : id; }

  function modulo() {
    var h = '';
    h += '<div class="pf-campo"><span class="pf-et">' + esc(t('percorso')) + '</span><div class="pf-pulsanti">' +
      (E.scelte.base || []).map(function (b) { return '<button data-base="' + b.id + '" class="' + (S.base === b.id ? 'on' : '') + '">' + esc(tx(b.nome)) + '</button>'; }).join('') + '</div>';
    if ((E.scelte.varianti || []).length) {
      h += '<div class="pf-pulsanti" style="margin-top:6px">' + E.scelte.varianti.map(function (v) {
        var ok = !!E.percorsi[[S.base].concat([v.id]).join('+')];
        return ok ? '<button data-var="' + v.id + '" class="' + (S.var.indexOf(v.id) >= 0 ? 'on' : '') + '">' + esc(tx(v.nome)) + '</button>' : '';
      }).join('') + '</div>';
    }
    h += '</div>';
    h += '<div class="pf-campo"><label for="pf-g">' + esc(t('giorni')) + '</label><div class="pf-cursore"><input id="pf-g" type="range" min="' + R.gmin + '" max="' + R.gmax + '" step="1" value="' + R.giorni + '"><b id="pf-g-v">' + R.giorni + '</b></div>' +
      '<div class="pf-piccolo">' + esc(f('proposta_giorni', { n: R.pr.giorni })) + (S.fisse.length ? ' · <button class="pf-btn" data-azione="proposta">' + esc(t('torna_proposta')) + '</button>' : '') + '</div></div>';
    h += '<div class="pf-campo"><span class="pf-et">' + esc(t('dormire')) + '</span><div class="pf-pulsanti">' +
      TN.tipi.map(function (x) { return '<button data-tipo="' + x + '" class="' + (S.tipi.indexOf(x) >= 0 ? 'on' : '') + '">' + esc(nomeTipo(x)) + '</button>'; }).join('') + '</div></div>';
    h += '<div class="pf-campo"><span class="pf-et">' + esc(t('avvisi')) + '</span><div class="pf-pulsanti">' +
      M.SERVIZI.map(function (s) { return '<button data-avv="' + s + '" class="' + (S.avvisi.indexOf(s) >= 0 ? 'on' : '') + '">' + esc(t('s_' + s)) + '</button>'; }).join('') + '</div>' +
      '<div class="pf-pulsanti" style="margin-top:6px"><span class="pf-piccolo" style="align-self:center">' + esc(t('soglia')) + '</span>' +
      SOGLIE.map(function (s) { return '<button data-soglia="' + s + '" class="' + (S.soglia === s ? 'on' : '') + '">' + s + ' km</button>'; }).join('') + '</div></div>';
    var dmin = (PROVA || !E.date) ? '' : (E.date.partenza_min ? ' min="' + esc(E.date.partenza_min) + '"' : '') + (E.date.partenza_max ? ' max="' + esc(E.date.partenza_max) + '"' : '');
    h += '<div class="pf-campo"><label for="pf-data">' + esc(t('data')) + '</label><input id="pf-data" type="date" value="' + esc(S.data) + '"' + dmin + '></div>';
    h += '<div class="pf-campo pf-largo pf-azioni"><button class="pf-btn pieno" data-azione="gpx">' + esc(t('gpx')) + '</button><button class="pf-btn" data-azione="stampa">' + esc(t('stampa')) + '</button></div>';
    document.getElementById('pf-modulo').innerHTML = h;
  }

  function nomePercorso() {
    var nomi = [nomeBase(S.base)];
    S.var.forEach(function (v) { var x = (E.scelte.varianti || []).filter(function (y) { return y.id === v; })[0]; if (x) nomi.push(tx(x.nome)); });
    return nomi.join(' · ');
  }

  function riepilogo() {
    var r = R.riep;
    document.getElementById('pf-riep').innerHTML = '<b>' + esc(nomePercorso()) + '</b> · ' + n(R.p.kmTot) + ' ' + esc(t('riep_km')) + ' · ' +
      R.giorni + ' ' + esc(R.giorni === 1 ? t('giorno_parola') : t('riep_giorni')) + ' · ' + n(r.mediaKm) + ' ' + esc(t('riep_media')) + ' · ' + esc(f('riep_proposta', { n: R.pr.giorni }));
  }

  function aggiungiGiorni(d, k) { var x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + k); return x.toISOString().slice(0, 10); }
  function dataBella(d) { try { return new Date(d + 'T12:00:00Z').toLocaleDateString(L === 'it' ? 'it-IT' : 'en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' }); } catch (e) { return d; } }

  function avvisi() {
    var h = [], pa = R.piano;
    if (BOTT) h.push(tx(E.testi && E.testi.acqua_bottiglia) || t('acqua_bottiglia'));
    (pa.avvisi || []).forEach(function (a) {
      if (a.codice === 'posti_insufficienti') h.push(f('avviso_posti', { g: R.giorni, r: a.richieste, t: a.trovate }));
      else if (a.codice === 'ripiego') h.push(t('avviso_ripiego'));
    });
    if (R.p.provvisorio) h.push(t('avviso_provvisorio'));
    if (S.data && E.date && E.date.ultimo_giorno) {
      var fine = aggiungiGiorni(S.data, R.giorni - 1);
      if (fine > E.date.ultimo_giorno) h.push(tx(E.date.avviso_oltre) || f('avviso_oltre', { d: dataBella(E.date.ultimo_giorno) }));
    }
    document.getElementById('pf-avv').innerHTML = h.map(function (x) { return '<div class="pf-avviso">' + esc(x) + '</div>'; }).join('');
  }

  function nota() {
    var parti = (R.p.note || []).map(function (k) { return tx(E.note && E.note[k]); }).filter(Boolean);
    document.getElementById('pf-nota-b').innerHTML = parti.length ? '<h2>' + esc(t('nota')) + '</h2><div class="pf-nota">' + parti.map(function (x) { return '<p>' + esc(x) + '</p>'; }).join('') + '</div>' : '';
  }

  function disegna() {
    var st = R.stat;
    document.getElementById('pf-h-profilo').innerHTML = passo(2, t('blocco_profilo'));
    // senza questa riga nessuno scopre che i pallini delle notti si trascinano
    document.getElementById('pf-sugg').innerHTML = R.tappe.length > 1 ? '<span class="pf-sugg-pallino">1</span> ' + esc(t(S.fisse.length ? 'trascina_fatto' : 'trascina_notti')) +
      (S.fisse.length ? ' <button class="pf-btn" data-azione="proposta">' + esc(t('torna_proposta')) + '</button>' : '') : '';
    try { if (prof && prof.disegna) prof.disegna({ M: M, p: R.p, piano: R.piano, tappe: R.tappe, rampe: R.rampe, salite: R.salite, stat: R.stat, buchi: R.buchi }); } catch (e) { console.warn('profilo', e); }
    try { if (mappa && mappa.disegna) mappa.disegna({ M: M, p: R.p, piano: R.piano, evento: E, dati: D, tipi: R.tipi }); } catch (e) { console.warn('mappa', e); }
    var s = '';
    if (st && st.puntoPiuAlto) s += '<span>' + esc(t('piu_alto')) + ' <b>' + n(st.puntoPiuAlto.ele) + ' m</b>, km ' + n(st.puntoPiuAlto.km) + (st.puntoPiuAlto.vicino ? ' (' + esc(tx(st.puntoPiuAlto.vicino.nome)) + ')' : '') + '</span>';
    if (st && st.salitaPiuGrande) { var g = st.salitaPiuGrande; s += '<span>' + esc(t('salita_grande')) + ' <b>' + n(g.dislivello) + ' m</b> in ' + n(g.km, 1) + ' km, km ' + n(g.km0) + (g.vicino ? ' (' + esc(tx(g.vicino.nome)) + ')' : '') + '</span>'; }
    document.getElementById('pf-stat').innerHTML = s;
    document.getElementById('pf-leg').innerHTML = '<b>' + esc(t('legenda')) + '</b>' +
      '<span><i style="background:var(--pf-primario)"></i>' + esc(t('leg_notte')) + '</span>' +
      '<span><i style="background:var(--pf-accento)"></i>' + esc(t('leg_salita')) + '</span>' +
      '<span><i style="background:#e0a0a0"></i>' + esc(t('leg_rampa')) + '</span>' +
      (R.buchi.length ? '<span><i style="background:#999"></i>' + esc(t('leg_buco')) + '</span>' : '');
  }

  var meteoCache = {};
  function meteoGiorni(cb) {
    if (!S.data || !M.meteo) return cb(null);
    try {
      var oggi = M.meteo.oggi ? M.meteo.oggi() : undefined;
      var pm = M.meteo.punti(R.p, R.tappe, S.data, { oggi: oggi });
      var url = M.meteo.url(pm, E.fuso);
      if (!url) return cb(null);
      if (meteoCache[url]) return cb(M.meteo.leggi(meteoCache[url], pm));
      fetch(url).then(function (r) { return r.json(); }).then(function (js) { meteoCache[url] = js; cb(M.meteo.leggi(js, pm)); }).catch(function () { cb(null); });
    } catch (e) { console.warn('meteo', e); cb(null); }
  }

  function sigle(tp) { return (tp.tipiArrivo || []).map(function (x) { return '<span class="pf-sigla">' + esc(x) + '</span>'; }).join(' '); }

  // Tasto di prenotazione via Stay22 (deep link Allez). Si accende solo se evento.js ha `stay22: {aid, campaign}`.
  // Se la notte è una struttura precisa, o un paese con una sola struttura, il link porta a quella; altrimenti alla località.
  function prenota(tp) {
    var c = E.stay22, nt = tp.a && tp.a.notte, lat, lon, nome = null, luogo = nomePunto(tp.a);
    if (!c || !c.aid) return '';
    if (nt) {
      if (nt.tipo === 'V' || nt.virtuale || nt.libera) return '';
      lat = nt.lat; lon = nt.lon;
      if (nt.tipo === 'fuori' && nt.nome) nome = tx(nt.nome);
      else {
        var l = (D.luoghi || []).filter(function (x) { return x.id === nt.id; })[0];
        if (l && l.unica && l.unica.nome) { nome = l.unica.nome; lat = l.unica.lat; lon = l.unica.lon; }
      }
    } else { var pt = M.punto(R.p, tp.km1); lat = pt.lat; lon = pt.lon; }
    if (lat == null || lon == null) return '';
    var q = ['aid=' + encodeURIComponent(c.aid)];
    if (c.campaign) q.push('campaign=' + encodeURIComponent(c.campaign));
    q.push('lat=' + (+lat).toFixed(5), 'lng=' + (+lon).toFixed(5));
    if (nome) q.push('hotelname=' + encodeURIComponent(nome));
    if (S.data) q.push('checkin=' + aggiungiGiorni(S.data, tp.n - 1), 'checkout=' + aggiungiGiorni(S.data, tp.n));
    q.push('lang=' + encodeURIComponent(L));
    var url = 'https://www.stay22.com/allez/' + encodeURIComponent(c.provider || 'booking') + '?' + q.join('&');
    var titolo = nome ? f('prenota_struttura', { nome: nome }) : f('prenota_zona', { nome: luogo });
    return '<a class="pf-btn pf-prenota" href="' + esc(url) + '" target="_blank" rel="noopener sponsored" title="' + esc(titolo) + '">' + esc(nome ? titolo : t('prenota')) + '</a>';
  }

  // Altimetria giorno per giorno: lo stesso profilo con i pallini dei servizi, un grafico per tappa
  // Va chiamata dopo puntoPerPunto(), che prepara un contenitore `.pf-giorno-prof` in testa a ogni giorno.
  var giorniAperti = true, dettagliAperti = false, profGiorni = [];
  function perGiorno() {
    var bt = document.getElementById('pf-b-giorni');
    profGiorni.forEach(function (x) { try { x.distruggi(); } catch (e) { /* niente */ } });
    profGiorni = [];
    if (bt) {
      bt.textContent = t(giorniAperti ? 'per_giorno_chiudi' : 'per_giorno_apri');
      bt.style.display = (window.PianificaProfilo && R && R.tappe.length > 1) ? '' : 'none';
    }
    if (!giorniAperti || !window.PianificaProfilo || !R || R.tappe.length < 2) return;
    R.tappe.forEach(function (tp) {
      var g = document.querySelector('#pf-ppp .pf-giorno-prof[data-n="' + tp.n + '"]');
      if (!g) return;
      try {
        var pr = window.PianificaProfilo.crea(g, { t: t, lingua: L, onHover: function (km) { if (mappa && mappa.evidenzia) mappa.evidenzia(km); } });
        pr.disegna({ M: M, p: R.p, piano: R.piano, tappe: R.tappe, rampe: R.rampe, salite: R.salite, stat: R.stat, buchi: R.buchi, finestra: [tp.km0, tp.km1] });
        profGiorni.push(pr);
      } catch (e) { console.warn('profilo del giorno', e); }
    });
  }

  function tappe(meteo) {
    var conMeteo = meteo && meteo.some(function (m) { return m && m.dati; });
    var h = '<h2>' + passo(3, t('tappe')) + '</h2><div class="pf-scorri"><table class="pf-tab"><thead><tr><th>' + esc(t('giorno')) + '</th><th>' + esc(t('da_a')) + '</th><th></th><th class="n">' + esc(t('km')) + '</th><th class="n">' + esc(t('salita')) + '</th><th class="n">' + esc(t('discesa')) + '</th>' + (conMeteo ? '<th>' + esc(t('meteo')) + '</th>' : '') + (E.stay22 ? '<th class="pf-col-prenota"></th>' : '') + '</tr></thead><tbody>';
    R.tappe.forEach(function (tp, i) {
      var m = conMeteo ? meteo[i] : null;
      var mt = m && m.dati ? esc(t('m_' + m.icona)) + ' ' + n(m.tmin) + '–' + n(m.tmax) + ' °C' : '';
      h += '<tr><td>' + tp.n + '</td><td>' + esc(nomePunto(tp.da)) + ' → ' + esc(nomePunto(tp.a)) + '</td><td>' + sigle(tp) + '</td><td class="n">' + n(tp.km, 1) + '</td><td class="n">' + n(tp.su) + ' m</td><td class="n">' + n(tp.giu) + ' m</td>' + (conMeteo ? '<td>' + mt + '</td>' : '') + (E.stay22 ? '<td class="pf-col-prenota">' + prenota(tp) + '</td>' : '') + '</tr>';
    });
    h += '<tr class="pf-tot"><td></td><td>' + esc(t('totale')) + '</td><td></td><td class="n">' + n(R.p.kmTot, 1) + '</td><td class="n">' + n(R.p.suTot) + ' m</td><td class="n">' + n(R.p.giuTot) + ' m</td>' + (conMeteo ? '<td></td>' : '') + (E.stay22 ? '<td class="pf-col-prenota"></td>' : '') + '</tr></tbody></table></div>';
    document.getElementById('pf-tappe').innerHTML = h;
  }

  // Descrizione del giorno: i paesaggi che attraversa (scritti in evento.js per km di tratto), i numeri che contano
  // e il clima tipico (da dati.js, media degli ultimi anni nelle date dell'evento). Vale per qualunque divisione in tappe.
  function racconto(tp) {
    var p = R.p, h = '';
    try {
      // paesaggi
      var ps = [];
      (E.paesaggi || []).forEach(function (z) {
        p.pezzi.forEach(function (pz) {
          if (z.tratto && pz.tratto !== z.tratto) return;
          var lo = Math.min(pz.da, pz.a), hi = Math.max(pz.da, pz.a), a = Math.max(lo, +z.da), b = Math.min(hi, +z.a);
          if (!(b > a)) return;
          var k0 = pz.km0 + (pz.inverso ? pz.da - b : a - pz.da), k1 = k0 + (b - a);
          var x0 = Math.max(k0, tp.km0), x1 = Math.min(k1, tp.km1);
          if (x1 - x0 >= Math.min(15, 0.25 * (k1 - k0))) ps.push({ km: x0, z: z });
        });
      });
      ps.sort(function (a, b) { return a.km - b.km; });
      ps.forEach(function (x) { h += '<p><b>' + esc(tx(x.z.nome)) + '.</b> ' + esc(tx(x.z.testo)) + '</p>'; });

      // numeri del giorno
      var fatti = [], pr = M.profilo(p), i, iA = -1;
      for (i = 0; i < pr.km.length; i++) { if (pr.km[i] >= tp.km0 && pr.km[i] <= tp.km1 && (iA < 0 || pr.ele[i] > pr.ele[iA])) iA = i; }
      if (iA >= 0) {
        var v = M.vicino(p, pr.km[iA], { max: 5, gruppi: ['luoghi'] });
        fatti.push(f(v && v.nome != null ? 'rc_alto_vicino' : 'rc_alto', { ele: n(pr.ele[iA]), km: n(pr.km[iA] - tp.km0), nome: v ? tx(v.nome) : '' }));
      }
      var sg = null;
      (R.salite || []).forEach(function (x) { if (x.km0 >= tp.km0 - 1e-6 && x.km0 < tp.km1 && (!sg || x.dislivello > sg.dislivello)) sg = x; });
      if (sg && sg.dislivello >= 150) fatti.push(f('rc_salita', { d: n(sg.dislivello), km: n(sg.km, 1) }));
      if (p.servizi) {
        var ba = M.buchi(p, 'acqua', 0, R.tipi), ks = [tp.km0], g = 0;
        if (!ba.senzaDati) {
          (ba.punti || []).forEach(function (x) { if (x.km > tp.km0 && x.km < tp.km1) ks.push(x.km); });
          ks.push(tp.km1); ks.sort(function (a, b) { return a - b; });
          for (i = 1; i < ks.length; i++) g = Math.max(g, ks[i] - ks[i - 1]);
          if (g >= 30) fatti.push(f('rc_acqua', { km: n(g) }));
        }
      }
      var grandi = (p.luoghi || []).filter(function (l) { return l.km >= tp.km0 - 1e-6 && l.km <= tp.km1 + 1e-6 && (l.tipo === 'city' || l.tipo === 'town'); })
        .map(function (l) { return tx(l.nome); }).filter(function (x, k, a) { return x && a.indexOf(x) === k; });
      if (grandi.length) fatti.push(f('rc_paesi', { nomi: grandi.slice(0, 6).join(', ') }));
      if (fatti.length) h += '<p class="pf-fatti">' + fatti.map(esc).join(' · ') + '</p>';

      // clima tipico
      var C = D.clima;
      if (C && C.punti && C.punti.length) {
        var usati = [], k, passo = 20;
        for (k = tp.km0; ; k = Math.min(tp.km1, k + passo)) {
          var pt = M.punto(p, k), best = null, bd = Infinity;
          C.punti.forEach(function (c) {
            var dy = (c.lat - pt.lat) * 111, dx = (c.lon - pt.lon) * 111 * Math.cos(pt.lat * Math.PI / 180), d2 = dx * dx + dy * dy;
            if (d2 < bd) { bd = d2; best = c; }
          });
          if (best && bd < 60 * 60 && usati.indexOf(best) < 0) usati.push(best);
          if (k >= tp.km1) break;
        }
        if (usati.length) {
          var mn = function (c) { return Math.min.apply(null, usati.map(function (u) { return u[c]; })); };
          var mx = function (c) { return Math.max.apply(null, usati.map(function (u) { return u[c]; })); };
          var gg = function (d) { return dataBella('2001-' + d); };
          var c = '<b>' + esc(f('rc_clima', { da: gg(C.da), a: gg(C.a) })) + '</b> ';
          var max0 = Math.round(mn('tmax')), max1 = Math.round(mx('tmax')), min0 = Math.round(mn('tmin')), min1 = Math.round(mx('tmin'));
          c += esc(max1 - max0 >= 3 || min1 - min0 >= 3 ? f('rc_temp_fra', { max0: max0, max1: max1, min0: min0, min1: min1 }) : f('rc_temp', { max: Math.round((max0 + max1) / 2), min: Math.round((min0 + min1) / 2) }));
          var eleMax = mx('ele');
          if (iA >= 0 && pr.ele[iA] - eleMax >= 300) c += ' ' + esc(f('rc_quota', { g: Math.round((pr.ele[iA] - eleMax) * 0.0065) }));
          if (mn('tmin_bassa') <= 1) c += ' ' + esc(f('rc_gelo', { t: n(mn('tmin_bassa')) }));
          if (mx('tmax_alta') >= 33) c += ' ' + esc(f('rc_caldo', { t: n(mx('tmax_alta')) }));
          var pg = mx('pioggia');
          if (pg != null && isFinite(pg)) c += ' ' + esc(pg < 0.1 ? t('rc_pioggia_rara') : (Math.round(pg * 10) <= 1 ? t('rc_pioggia_uno') : f('rc_pioggia', { n: Math.round(pg * 10) })));
          var vv = mx('vento');
          if (vv != null && isFinite(vv)) c += ' ' + esc(f('rc_vento', { v: Math.round(vv / 5) * 5 }));
          if (C.anni) c += ' <span class="pf-piccolo">' + esc(f('rc_fonte', { a0: C.anni[0], a1: C.anni[1] })) + '</span>';
          h += '<p>' + c + '</p>';
        }
      }
    } catch (e) { console.warn('racconto', e); }
    return h ? '<div class="pf-racconto">' + h + '</div>' : '';
  }

  function puntoPerPunto() {
    var p = R.p, col = M.COLONNE;
    var h = '<h2>' + passo(4, t('passo_dettagli')) + '</h2>';
    // i dettagli si aprono solo quando la persona dice di essere sicura delle tappe
    if (!dettagliAperti) {
      document.getElementById('pf-ppp').innerHTML = h + '<p>' + esc(t('dettagli_intro')) + '</p>' +
        '<p class="pf-azioni"><button class="pf-btn pieno" data-azione="dettagli">' + esc(t('dettagli_apri')) + '</button></p>';
      return;
    }
    h += '<p class="pf-azioni"><button class="pf-btn" data-azione="giorni" id="pf-b-giorni"></button></p>';
    if (!p.servizi) h += '<p class="pf-piccolo">' + esc(t('senza_dati')) + '</p>';
    R.tappe.forEach(function (tp, i) {
      var ultimo = i === R.tappe.length - 1;
      var dentro = function (km) { return km >= tp.km0 - 1e-6 && (ultimo ? km <= tp.km1 + 1e-6 : km < tp.km1 - 1e-6); };
      var righe = [];
      (p.luoghi || []).forEach(function (l) { if (dentro(l.km)) righe.push({ km: l.km, nome: tx(l.nome), s: l.senzaDati ? null : l.s, note: [] }); });
      (p.punti || []).forEach(function (x) { if (dentro(x.km)) righe.push({ km: x.km, nome: tx(x.nome), sigla: x.sigla, note: [nomeTipo(x.sigla) + (x.n ? ' ' + x.n : '')] }); });
      (p.trasferimenti || []).forEach(function (x) { if (dentro(x.km)) righe.push({ km: x.km, nome: tx(x.da && x.da.nome), note: [tx(x.testo) || f('trasferimento', { da: tx(x.da && x.da.nome), a: tx(x.a && x.a.nome), min: x.minuti })] }); });
      (R.salite || []).forEach(function (x) { if (dentro(x.km0)) righe.push({ km: x.km0, nome: '', note: [f('salita_nota', { km: n(x.km, 1), d: n(x.dislivello) })] }); });
      (R.rampe || []).forEach(function (x) { if (dentro(x.km0)) righe.push({ km: x.km0, nome: '', note: [f('rampa', { km: n(x.km, 1), pct: M.pct(x.pendenza, L) })] }); });
      (p.zone || []).forEach(function (z) {
        if (!dentro(z.km0)) return;
        var ez = (E.zone || [])[z.indice] || {};
        righe.push({ km: z.km0, nome: tx(ez.nome) || (t('zona') + ' ' + (z.n || '')), note: [tx(ez.testo)], foto: ez.foto });
      });
      righe.sort(function (a, b) { return a.km - b.km; });
      h += '<div class="pf-giorno"><h3>' + esc(t('giorno')) + ' ' + tp.n + ' · ' + esc(nomePunto(tp.da)) + ' → ' + esc(nomePunto(tp.a)) +
        ' <span class="pf-piccolo">' + n(tp.km, 1) + ' km · ' + n(tp.su) + ' m D+ ' + sigle(tp) + '</span></h3>' +
        racconto(tp) + '<div class="pf-giorno-prof" data-n="' + tp.n + '"></div>' +
        '<div class="pf-scorri"><table class="pf-tab"><thead><tr><th class="n">' + esc(t('km_giorno')) + '</th><th class="n">' + esc(t('km_totali')) + '</th><th>' + esc(t('luogo')) + '</th>' +
        col.map(function (c) { return '<th>' + esc(t('c_' + c) === 'c_' + c ? c : t('c_' + c)) + '</th>'; }).join('') + '<th>' + esc(t('note')) + '</th></tr></thead><tbody>';
      righe.forEach(function (r) {
        h += '<tr><td class="n">' + n(Math.max(0, r.km - tp.km0), 1) + '</td><td class="n pf-piccolo">' + n(r.km, 1) + '</td><td>' + esc(r.nome) + (r.sigla ? ' <span class="pf-sigla">' + esc(r.sigla) + '</span>' : '') + '</td>' +
          col.map(function (c) { return '<td>' + (r.s && r.s[c] ? '<span class="pf-pallino"></span>' : '') + '</td>'; }).join('') +
          '<td class="pf-zona">' + esc(r.note.filter(Boolean).join(' · ')) + (r.foto ? '<img src="' + esc(r.foto) + '" alt="" loading="lazy">' : '') + '</td></tr>';
      });
      if (!ultimo) h += '<tr class="pf-notte"><td class="n">' + n(tp.km, 1) + '</td><td class="n">' + n(tp.km1, 1) + '</td><td colspan="' + (col.length + 2) + '">' + esc(f('notte_qui', { n: tp.n })) + ' · ' + esc(nomePunto(tp.a)) + ' ' + sigle(tp) + ' <span class="pf-col-prenota">' + prenota(tp) + '</span></td></tr>';
      else if (prenota(tp)) h += '<tr class="pf-notte"><td class="n">' + n(tp.km, 1) + '</td><td class="n">' + n(tp.km1, 1) + '</td><td colspan="' + (col.length + 2) + '">' + esc(t('arrivo_qui')) + ' · ' + esc(nomePunto(tp.a)) + ' <span class="pf-col-prenota">' + prenota(tp) + '</span></td></tr>';
      h += '</tbody></table></div></div>';
    });
    document.getElementById('pf-ppp').innerHTML = h;
  }

  // Passaggio delle tappe a Ride with GPS, partner di navigazione. Si accende con `rwgps: {...}` in evento.js.
  //   percorso  indirizzo del percorso ufficiale su Ride with GPS (facoltativo)
  //   invio     indirizzo della funzione che carica le tappe nell'account della persona (facoltativo, vedi docs/ride-with-gps.md)
  // Senza `invio` la persona scarica un file con una traccia per giorno e lo carica a mano, che funziona da subito.
  function gpxTappe() {
    var ev = [E.nome, E.edizione].filter(Boolean).join(' '), tot = R.tappe.length;
    var tp = R.tappe.map(function (x) { return { km0: x.km0, km1: x.km1, nome: f('rwgps_tappa', { evento: ev, n: x.n, tot: tot, da: nomePunto(x.da), a: nomePunto(x.a) }) }; });
    return M.gpx(R.p, R.piano, M.TESTI_GPX, { lingua: L, tipi: R.tipi, tappe: tp });
  }
  function rideWithGps() {
    var c = E.rwgps, box = document.getElementById('pf-rwgps');
    // Le tappe si portano su Ride with GPS solo quando la traccia e' quella definitiva (`"traccia": "definitiva"` in evento.js):
    // con una traccia preliminare la gente si ritroverebbe nell'account percorsi da buttare. In prova (?prova=1) si vede sempre.
    if (!c || !R || R.tappe.length < 1 || (E.traccia !== 'definitiva' && !PROVA)) { box.innerHTML = ''; return; }
    var h = '<h2>' + passo(5, t('passo_rwgps')) + '</h2><p>' + esc(tx(c.testo) || t('rwgps_intro')) + '</p><p class="pf-azioni">';
    if (c.invio) h += '<button class="pf-btn pieno" data-azione="rwgps-manda">' + esc(t('rwgps_manda')) + '</button> ';
    h += '<button class="pf-btn' + (c.invio ? '' : ' pieno') + '" data-azione="rwgps-scarica">' + esc(t('rwgps_scarica')) + '</button> ' +
      '<a class="pf-btn" href="https://ridewithgps.com/upload" target="_blank" rel="noopener">' + esc(t('rwgps_carica')) + '</a>';
    if (c.percorso) h += ' <a class="pf-btn" href="' + esc(c.percorso) + '" target="_blank" rel="noopener">' + esc(t('rwgps_ufficiale')) + '</a>';
    h += '</p><p class="pf-piccolo">' + esc(t('rwgps_come')) + '</p>';
    box.innerHTML = h;
  }
  // Cartella compressa senza compressione (solo «store»), scritta a mano per non portarsi dietro una libreria.
  // Serve perche' il caricamento di Ride with GPS fonde in un percorso solo un file con piu' tracce (provato il 26/11/2026):
  // per avere un percorso per giorno ci vuole un file per giorno.
  function zipStore(files) {
    var enc = new TextEncoder(), tab = [], n, c, k;
    for (n = 0; n < 256; n++) { c = n; for (k = 0; k < 8; k++) { c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; } tab[n] = c >>> 0; }
    function crc(b) { var x = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) { x = tab[(x ^ b[i]) & 0xFF] ^ (x >>> 8); } return (x ^ 0xFFFFFFFF) >>> 0; }
    function u16(v) { return [v & 255, (v >>> 8) & 255]; }
    function u32(v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; }
    var parti = [], centrale = [], off = 0;
    files.forEach(function (fl) {
      var nome = enc.encode(fl.nome), dati = enc.encode(fl.testo), cr = crc(dati);
      var comune = [].concat(u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(cr), u32(dati.length), u32(dati.length), u16(nome.length), u16(0));
      var loc = new Uint8Array([0x50, 0x4B, 3, 4].concat(comune));
      parti.push(loc, nome, dati);
      centrale.push(new Uint8Array([0x50, 0x4B, 1, 2].concat(u16(20), comune, u16(0), u16(0), u16(0), u32(0), u32(off))), nome);
      off += loc.length + nome.length + dati.length;
    });
    var lc = centrale.reduce(function (s, x) { return s + x.length; }, 0);
    var fine = new Uint8Array([0x50, 0x4B, 5, 6].concat(u16(0), u16(0), u16(files.length), u16(files.length), u32(lc), u32(off), u16(0)));
    return new Blob(parti.concat(centrale, [fine]), { type: 'application/zip' });
  }
  function fileTappe() {
    var ev = [E.nome, E.edizione].filter(Boolean).join(' '), tot = R.tappe.length, cifre = String(tot).length;
    return R.tappe.map(function (x) {
      var nome = f('rwgps_tappa', { evento: ev, n: x.n, tot: tot, da: nomePunto(x.da), a: nomePunto(x.a) });
      var num = ('000' + x.n).slice(-Math.max(2, cifre));
      var pulito = (nomePunto(x.da) + '-' + nomePunto(x.a)).normalize('NFKD').replace(/[^\x20-\x7E]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase();
      return { nome: 'giorno-' + num + '-' + pulito + '.gpx', testo: M.gpx(R.p, R.piano, M.TESTI_GPX, { lingua: L, tipi: R.tipi, finestra: [x.km0, x.km1], nome: nome }) };
    });
  }
  function rwgpsScarica() {
    try {
      var b = zipStore(fileTappe());
      var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = M.nomeFile(E, R.p, R.giorni, t('giorni_parola')).replace(/\.gpx$/, '-tappe.zip');
      document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    } catch (e) { console.error(e); }
  }
  function rwgpsScaricaVecchio() {
    try {
      var b = new Blob([gpxTappe()], { type: 'application/gpx+xml' });
      var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = M.nomeFile(E, R.p, R.giorni, t('giorni_parola')).replace(/\.gpx$/, '-tappe.gpx');
      document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    } catch (e) { console.error(e); }
  }
  // Consegna alla funzione di invio con un normale modulo, in una scheda nuova: niente chiavi nella pagina, niente CORS.
  function rwgpsManda() {
    try {
      var fo = document.createElement('form'); fo.method = 'post'; fo.action = E.rwgps.invio; fo.target = '_blank'; fo.style.display = 'none';
      var campi = { gpx: gpxTappe(), evento: E.id || '', lingua: L, giorni: String(R.giorni), ritorno: location.href };
      Object.keys(campi).forEach(function (k) { var i = document.createElement('textarea'); i.name = k; i.value = campi[k]; fo.appendChild(i); });
      document.body.appendChild(fo); fo.submit(); setTimeout(function () { fo.remove(); }, 1000);
    } catch (e) { console.error(e); }
  }

  function piede() {
    var te = E.testi || {}, h = '';
    var fs = tx(te.fonte_servizi);
    var osm = R.p.osm ? [tx(R.p.osm.fonte || ''), R.p.osm.data || ''].filter(Boolean).join(' ') : '';
    if (fs || osm) h += '<p><b>' + esc(t('fonte')) + '</b>. ' + esc([fs, osm].filter(Boolean).join(' ')) + '</p>';
    if (te.segnala) {
      var st = tx(te.segnala.testo) || t('segnala'), url = tx(te.segnala.url);
      h += '<p>' + (url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(st) + '</a>' : esc(st)) + '</p>';
    }
    document.getElementById('pf-piede').innerHTML = h;
  }

  function aggiorna() {
    try { R = calcola(); } catch (e) { console.error(e); document.getElementById('pf-riep').textContent = String(e && e.message || e); return; }
    if (!S.giorni || S.giorni !== R.giorni) S.giorni = R.giorni;
    salva();
    modulo(); riepilogo(); avvisi(); nota(); disegna(); tappe(null); puntoPerPunto(); perGiorno(); rideWithGps(); piede();
    var r0 = R;
    meteoGiorni(function (m) { if (m && R === r0) tappe(m); });
  }

  function scaricaGpx() {
    try {
      var testi = M.TESTI_GPX;
      var s = M.gpx(R.p, R.piano, testi, { lingua: L, tipi: R.tipi });
      var nome = M.nomeFile(E, R.p, R.giorni, t('giorni_parola'));
      var b = new Blob([s], { type: 'application/gpx+xml' });
      var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nome;
      document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    } catch (e) { console.error(e); }
  }

  // Eventi
  radice.addEventListener('click', function (ev) {
    var b = ev.target.closest('button'); if (!b) return;
    var d = b.dataset;
    if (d.lang) { lsSet((E.chiavi && E.chiavi.lingua) || 'pf-lang', d.lang); var q = new URLSearchParams(location.search); q.set('lang', d.lang); location.search = q.toString(); return; }
    if (d.base) { S.base = d.base; S.var = S.var.filter(function (v) { return E.percorsi[[S.base, v].join('+')]; }); S.giorni = null; }
    else if (d.var) { S.var = S.var.indexOf(d.var) >= 0 ? S.var.filter(function (v) { return v !== d.var; }) : S.var.concat([d.var]); S.giorni = null; }
    else if (d.tipo) { var on = S.tipi.indexOf(d.tipo) >= 0; if (on && S.tipi.length === 1) return; S.tipi = on ? S.tipi.filter(function (x) { return x !== d.tipo; }) : TN.tipi.filter(function (x) { return x === d.tipo || S.tipi.indexOf(x) >= 0; }); }
    else if (d.avv) { S.avvisi = S.avvisi.indexOf(d.avv) >= 0 ? S.avvisi.filter(function (x) { return x !== d.avv; }) : M.SERVIZI.filter(function (x) { return x === d.avv || S.avvisi.indexOf(x) >= 0; }); }
    else if (d.soglia) { S.soglia = +d.soglia; }
    else if (d.azione === 'gpx') { scaricaGpx(); return; }
    else if (d.azione === 'rwgps-scarica') { rwgpsScarica(); return; }
    else if (d.azione === 'rwgps-manda') { rwgpsManda(); return; }
    else if (d.azione === 'stampa') { if (!dettagliAperti) { dettagliAperti = true; puntoPerPunto(); perGiorno(); } window.print(); return; }
    else if (d.azione === 'dettagli') { dettagliAperti = true; puntoPerPunto(); perGiorno(); document.getElementById('pf-ppp').scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    else if (d.azione === 'giorni') { giorniAperti = !giorniAperti; perGiorno(); return; }
    else if (d.azione === 'proposta') { S.fisse = []; }
    else return;
    aggiorna();
  });
  radice.addEventListener('input', function (ev) {
    if (ev.target.id === 'pf-g') { var v = document.getElementById('pf-g-v'); if (v) v.textContent = ev.target.value; }
  });
  radice.addEventListener('change', function (ev) {
    if (ev.target.id === 'pf-g') { S.giorni = +ev.target.value; aggiorna(); }
    else if (ev.target.id === 'pf-data') { S.data = ev.target.value; aggiorna(); }
  });
  var tRes = null;
  window.addEventListener('resize', function () { clearTimeout(tRes); tRes = setTimeout(function () { try { if (mappa && mappa.invalida) mappa.invalida(); if (prof && R) disegna(); } catch (e) { /* niente */ } }, 200); });

  crea();
  aggiorna();
})();
