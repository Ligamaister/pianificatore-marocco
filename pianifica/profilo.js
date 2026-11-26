// Profilo altimetrico del pianificatore (SVG). Generico, legge solo lo stato che gli passa la pagina.
// window.PianificaProfilo.crea(contenitore, { t, lingua, onHover, onSelezione, onNotte }) → { disegna, evidenzia, distruggi }
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var RISERVA = {
    it: { pf_giorno: 'Giorno', pf_notte: 'Notte', pf_trascina: 'Trascina per spostare la notte', pf_vicino: 'vicino a {nome}',
          pf_quota: 'quota', pf_traghetto: 'trasferimento', pf_acqua: 'Acqua', pf_mangiare: 'Mangiare', pf_negozio: 'Negozio',
          pf_dormire: 'Dormire', pf_farmacia: 'Farmacia', pf_officina: 'Officina', pf_senza_dati: 'senza dati', pf_rampa: 'rampa dura' },
    en: { pf_giorno: 'Day', pf_notte: 'Night', pf_trascina: 'Drag to move the night', pf_vicino: 'near {nome}',
          pf_quota: 'elevation', pf_traghetto: 'transfer', pf_acqua: 'Water', pf_mangiare: 'Food', pf_negozio: 'Shop',
          pf_dormire: 'Sleep', pf_farmacia: 'Pharmacy', pf_officina: 'Bike shop', pf_senza_dati: 'no data', pf_rampa: 'steep ramp' }
  };
  var CSS = '.pf-pr-box{position:relative;width:100%;user-select:none;-webkit-user-select:none}' +
    '.pf-pr-box svg{display:block;width:100%;touch-action:pan-y;font-family:var(--font-testo,Inter,system-ui,sans-serif)}' +
    '.pf-pr-notte{cursor:grab;touch-action:none}.pf-pr-notte:active{cursor:grabbing}' +
    '.pf-pr-fumetto{position:absolute;top:0;pointer-events:none;background:var(--inchiostro,#241419);color:#fff;font-size:12px;line-height:1.35;' +
    'padding:4px 8px;border-radius:6px;white-space:nowrap;display:none;z-index:5;font-family:var(--font-testo,Inter,system-ui,sans-serif)}';

  function el(tag, att, padre) {
    var n = document.createElementNS(NS, tag);
    for (var k in att) { if (att[k] != null) { n.setAttribute(k, att[k]); } }
    if (padre) { padre.appendChild(n); }
    return n;
  }
  function stile() {
    if (document.getElementById('pf-pr-stile')) { return; }
    var s = document.createElement('style'); s.id = 'pf-pr-stile'; s.textContent = CSS; document.head.appendChild(s);
  }

  function crea(contenitore, opz) {
    opz = opz || {};
    stile();
    function lingua() { var l = typeof opz.lingua === 'function' ? opz.lingua() : opz.lingua; return l === 'en' ? 'en' : 'it'; }
    function T(k) {
      var v = opz.t ? opz.t(k) : k;
      if (v == null || v === k) { v = RISERVA[lingua()][k] || k; }
      return v;
    }
    var box = document.createElement('div'); box.className = 'pf-pr-box';
    var fumetto = document.createElement('div'); fumetto.className = 'pf-pr-fumetto';
    contenitore.innerHTML = ''; contenitore.appendChild(box); box.appendChild(fumetto);
    var svg = null, S = null, geo = null, sel = null, trascina = null, candCache = { chiave: null, c: null }, ultimoW = 0;

    function colore(nome, riserva) {
      var v = getComputedStyle(contenitore).getPropertyValue(nome);
      return (v && v.trim()) || riserva;
    }
    function num(x, d) { return S.M.num(x, d || 0, lingua()); }
    function nomeDi(v) { return v == null ? '' : S.M.testo(v, lingua()); }

    function candidati() {
      if (S.candidati || S.cand) { return S.candidati || S.cand; }
      var tipi = (S.piano && S.piano.tipi) || S.M.tipiNotte(S.p.evento).iniziali;
      var chiave = S.p.id + '|' + S.p.kmTot + '|' + tipi.join(',');
      if (candCache.chiave !== chiave) { candCache = { chiave: chiave, c: S.M.candidati(S.p, tipi) }; }
      return candCache.c;
    }

    function disegna(stato) {
      if (stato) { S = stato; }
      if (!S || !S.p || !S.M) { return; }
      var M = S.M, p = S.p, L = lingua();
      var W = Math.max(300, contenitore.clientWidth || 600); ultimoW = W;
      var stretto = W < 560;
      var pr = M.profilo(p);
      var buchi = S.buchi || [];
      var mL = stretto ? 36 : 46, mR = 12, yGiorni = 4, yNotti = 46, yTop = 64;
      var Hp = stretto ? 150 : 200, yBase = yTop + Hp, yAsse = yBase + 16, yRighe = yBase + 34, hRiga = 22;
      var H = yRighe + buchi.length * hRiga + (buchi.length ? 4 : 0);
      var emin = Infinity, emax = -Infinity, i;
      var kmTot = p.kmTot || pr.km[pr.km.length - 1] || 1;
      // finestra: se lo stato porta `finestra: [km0, km1]` si disegna solo quel pezzo (un giorno di viaggio)
      var fin = S.finestra && S.finestra.length === 2 ? S.finestra : null;
      var k0 = fin ? Math.max(0, fin[0]) : 0, k1 = fin ? Math.min(kmTot, fin[1]) : kmTot, span = Math.max(0.001, k1 - k0);
      function dentro(km) { return km >= k0 - 1e-6 && km <= k1 + 1e-6; }
      var iAlto = -1;
      for (i = 0; i < pr.ele.length; i++) { if (!dentro(pr.km[i])) { continue; } if (pr.ele[i] < emin) { emin = pr.ele[i]; } if (pr.ele[i] > emax) { emax = pr.ele[i]; iAlto = i; } }
      if (emin === Infinity) { emin = M.punto(p, k0).ele; emax = M.punto(p, k1).ele; if (emin > emax) { var sc = emin; emin = emax; emax = sc; } }
      var passoQ = emax - emin > 1200 ? 500 : (emax - emin > 500 ? 200 : 100);
      var qMin = Math.max(0, Math.floor(emin / passoQ) * passoQ), qMax = Math.ceil((emax + 1) / passoQ) * passoQ;
      function X(km) { return mL + (W - mL - mR) * (km - k0) / span; }
      function Y(e) { return yBase - Hp * (e - qMin) / Math.max(1, qMax - qMin); }
      function K(x) { return Math.max(k0, Math.min(k1, k0 + (x - mL) / (W - mL - mR) * span)); }
      function eleA(km) { return M.punto(p, km).ele; }
      geo = { X: X, Y: Y, K: K, kmTot: kmTot, yTop: yTop, yBase: yBase, yNotti: yNotti, H: H, W: W, eleA: eleA, mL: mL, mR: mR, fin: !!fin, k0: k0, k1: k1 };

      var cP = colore('--primario', '#a80030'), cInk = colore('--inchiostro', '#241419'), cSp = colore('--spento', '#5c4a4e'),
          cAcc = colore('--accento', '#b8860b'), cFondo = colore('--fondo', '#f7f3eb');
      if (svg) { box.removeChild(svg); }
      svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, role: 'img' });
      box.insertBefore(svg, fumetto);

      // fasce dei giorni ed etichette
      var tappe = S.tappe || [];
      tappe.forEach(function (tp, k) {
        if (fin) { return; }
        var x0 = X(tp.km0), x1 = X(tp.km1);
        if (k % 2 === 1) { el('rect', { x: x0, y: yTop - 6, width: Math.max(0, x1 - x0), height: Hp + 6, fill: cInk, 'fill-opacity': 0.05 }, svg); }
        var cx = (x0 + x1) / 2, largo = x1 - x0;
        var t1 = el('text', { x: cx, y: yGiorni + 13, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 600, fill: cInk }, svg);
        t1.textContent = largo > 70 ? T('pf_giorno') + ' ' + tp.n : String(tp.n);
        if (largo > 54) {
          var t2 = el('text', { x: cx, y: yGiorni + 28, 'text-anchor': 'middle', 'font-size': 11, fill: cSp }, svg);
          t2.textContent = num(tp.km) + ' km' + (largo > 100 ? ' · ' + num(tp.su) + ' m D+' : '');
        }
      });

      // griglia e asse delle quote
      for (var q = qMin; q <= qMax; q += passoQ) {
        el('line', { x1: mL, x2: W - mR, y1: Y(q), y2: Y(q), stroke: cInk, 'stroke-opacity': 0.08 }, svg);
        var tq = el('text', { x: mL - 4, y: Y(q) + 4, 'text-anchor': 'end', 'font-size': 10, fill: cSp }, svg);
        tq.textContent = num(q) + (q === qMax ? ' m' : '');
      }
      // profilo pieno
      var linea = [[k0, eleA(k0)]];
      for (i = 0; i < pr.km.length; i++) { if (pr.km[i] > k0 + 1e-6 && pr.km[i] < k1 - 1e-6) { linea.push([pr.km[i], pr.ele[i]]); } }
      linea.push([k1, eleA(k1)]);
      var d = 'M' + X(k0).toFixed(1) + ',' + yBase;
      for (i = 0; i < linea.length; i++) { d += 'L' + X(linea[i][0]).toFixed(1) + ',' + Y(linea[i][1]).toFixed(1); }
      d += 'L' + X(k1).toFixed(1) + ',' + yBase + 'Z';
      el('path', { d: d, fill: cP, 'fill-opacity': 0.18, stroke: 'none' }, svg);
      var dl = '';
      for (i = 0; i < linea.length; i++) { dl += (i ? 'L' : 'M') + X(linea[i][0]).toFixed(1) + ',' + Y(linea[i][1]).toFixed(1); }
      el('path', { d: dl, fill: 'none', stroke: cP, 'stroke-width': 1.6, 'stroke-linejoin': 'round' }, svg);

      // rampe dure
      (S.rampe || []).forEach(function (r) {
        var dr = '', j;
        for (j = 0; j < pr.km.length; j++) {
          if (pr.km[j] < r.km0 - 1e-6 || pr.km[j] > r.km1 + 1e-6 || !dentro(pr.km[j])) { continue; }
          dr += (dr ? 'L' : 'M') + X(pr.km[j]).toFixed(1) + ',' + Y(pr.ele[j]).toFixed(1);
        }
        if (dr) { el('path', { d: dr, fill: 'none', stroke: '#000', 'stroke-width': 3.2, 'stroke-linecap': 'round' }, svg); }
        var kp = r.kmPicco != null ? r.kmPicco : r.km1, ep = r.elePicco != null ? r.elePicco : eleA(kp);
        if (!dentro(kp)) { return; }
        var tr = el('text', { x: X(kp), y: Y(ep) - 5, 'text-anchor': 'middle', 'font-size': 10, fill: '#000' }, svg);
        tr.textContent = '▼';
        el('title', {}, tr).textContent = T('pf_rampa') + ' ' + M.pct(r.pendenza, L) + ' · km ' + num(r.km0, 1);
      });

      // luoghi
      (p.luoghi || []).forEach(function (o) {
        if (!dentro(o.km)) { return; }
        el('circle', { cx: X(o.km), cy: Y(eleA(o.km)), r: 2.6, fill: '#fff', stroke: cInk, 'stroke-width': 1 }, svg);
      });

      // trasferimenti
      (p.trasferimenti || []).forEach(function (t) {
        if (!dentro(t.km)) { return; }
        var tt = el('text', { x: X(t.km), y: yBase - 6, 'text-anchor': 'middle', 'font-size': 14 }, svg);
        tt.textContent = '⛴';
        el('title', {}, tt).textContent = T('pf_traghetto') + ' ' + nomeDi(t.da && t.da.nome) + ' → ' + nomeDi(t.a && t.a.nome);
      });

      // punto più alto
      var alto = S.stat && S.stat.puntoPiuAlto;
      if (fin) { alto = iAlto >= 0 ? { km: pr.km[iAlto], ele: pr.ele[iAlto] } : null; }
      if (alto) {
        var xa = X(alto.km), ya = Y(alto.ele);
        var ta = el('text', { x: xa, y: ya - 6, 'text-anchor': xa > W - 80 ? 'end' : (xa < mL + 40 ? 'start' : 'middle'), 'font-size': 11, 'font-weight': 600, fill: cInk }, svg);
        ta.textContent = '▲ ' + num(alto.ele) + ' m';
      }

      // asse dei km
      el('line', { x1: mL, x2: W - mR, y1: yBase, y2: yBase, stroke: cInk, 'stroke-opacity': 0.4 }, svg);
      // con la finestra i km dell'asse sono quelli del giorno, da zero
      var passoK = span > 300 ? 50 : (span > 120 ? 20 : (span > 50 ? 10 : 5));
      if (stretto) { passoK *= 2; }
      for (var kk = 0; kk <= span - passoK * 0.4; kk += passoK) {
        el('line', { x1: X(k0 + kk), x2: X(k0 + kk), y1: yBase, y2: yBase + 4, stroke: cInk, 'stroke-opacity': 0.5 }, svg);
        var tk = el('text', { x: X(k0 + kk), y: yAsse, 'text-anchor': 'middle', 'font-size': 10, fill: cSp }, svg);
        tk.textContent = num(kk);
      }
      var tkf = el('text', { x: W - mR, y: yAsse, 'text-anchor': 'end', 'font-size': 10, 'font-weight': 600, fill: cSp }, svg);
      tkf.textContent = num(span) + ' km';
      // partenza e arrivo
      var nodi = p.nodi || [], np = nodi.filter(function (n) { return n.tipo === 'partenza'; })[0],
          na = nodi.filter(function (n) { return n.tipo === 'arrivo'; })[0];
      if (fin) { np = null; na = null; }
      if (np) { var tnp = el('text', { x: mL + 2, y: yBase - 6, 'font-size': 11, 'font-weight': 600, fill: cInk }, svg); tnp.textContent = nomeDi(np.nome); }
      if (na && !(np && nomeDi(np.nome) === nomeDi(na.nome) && stretto)) {
        var tna = el('text', { x: W - mR - 2, y: yBase - 6, 'text-anchor': 'end', 'font-size': 11, 'font-weight': 600, fill: cInk }, svg); tna.textContent = nomeDi(na.nome);
      }

      // righe dei servizi
      buchi.forEach(function (b, k) {
        var y = yRighe + k * hRiga + hRiga / 2;
        el('line', { x1: mL, x2: W - mR, y1: y, y2: y, stroke: cInk, 'stroke-opacity': 0.12 }, svg);
        var tl = el('text', { x: mL - 4, y: y + 4, 'text-anchor': 'end', 'font-size': 10, fill: cSp }, svg);
        tl.textContent = T('pf_' + b.servizio);
        if (b.senzaDati) {
          var ts = el('text', { x: mL + 6, y: y + 4, 'font-size': 10, fill: cSp, 'font-style': 'italic' }, svg); ts.textContent = T('pf_senza_dati');
          return;
        }
        (b.tratti || b.buchi || []).forEach(function (tr) {
          if (tr.a < k0 || tr.da > k1) { return; }
          var xa2 = X(Math.max(k0, tr.da)), xb2 = X(Math.min(k1, tr.a));
          el('line', { x1: xa2, x2: xb2, y1: y, y2: y, stroke: '#c0392b', 'stroke-width': 2, 'stroke-dasharray': '5 3' }, svg);
          if (xb2 - xa2 > 34) {
            var tb = el('rect', { x: (xa2 + xb2) / 2 - 20, y: y - 7, width: 40, height: 14, rx: 3, fill: cFondo }, svg);
            var tbt = el('text', { x: (xa2 + xb2) / 2, y: y + 4, 'text-anchor': 'middle', 'font-size': 10, 'font-weight': 600, fill: '#c0392b' }, svg);
            tbt.textContent = num(tr.km) + ' km';
          }
        });
        (b.punti || []).forEach(function (pt) {
          var km = typeof pt === 'number' ? pt : pt.km;
          if (!dentro(km)) { return; }
          el('circle', { cx: X(km), cy: y, r: 3, fill: cAcc }, svg);
        });
      });

      // selezione, linea del passaggio, notti
      geo.gSel = el('rect', { x: 0, y: yTop - 6, width: 0, height: Hp + 6, fill: cAcc, 'fill-opacity': 0.22, display: 'none' }, svg);
      geo.linea = el('line', { x1: 0, x2: 0, y1: yTop - 6, y2: H, stroke: cInk, 'stroke-width': 1, display: 'none' }, svg);
      geo.punto = el('circle', { r: 4, fill: cP, stroke: '#fff', 'stroke-width': 1.5, display: 'none' }, svg);
      if (sel) { mostraSel(sel[0], sel[1]); }
      geo.gNotti = el('g', {}, svg);
      disegnaNotti(cP, cInk);
      collega();
    }

    function disegnaNotti(cP, cInk) {
      var g = geo.gNotti; while (g.firstChild) { g.removeChild(g.firstChild); }
      var notti = (S.piano && S.piano.notti) || [];
      notti.forEach(function (nt) {
        if (geo.fin && (nt.km < geo.k0 - 1e-6 || nt.km > geo.k1 + 1e-6)) { return; }
        var km = trascina && trascina.n === nt.n ? trascina.km : nt.km, x = geo.X(km);
        var gr = el('g', { 'class': 'pf-pr-notte', 'data-n': nt.n }, g);
        el('line', { x1: x, x2: x, y1: geo.yNotti + 10, y2: geo.yBase, stroke: cInk, 'stroke-width': 1, 'stroke-dasharray': '3 3', 'stroke-opacity': 0.7 }, gr);
        el('circle', { cx: x, cy: geo.yNotti, r: 15, fill: 'transparent' }, gr);
        el('circle', { cx: x, cy: geo.yNotti, r: 10, fill: trascina && trascina.n === nt.n ? cInk : cP, stroke: '#fff', 'stroke-width': 1.5 }, gr);
        var t = el('text', { x: x, y: geo.yNotti + 4, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 700, fill: '#fff', 'pointer-events': 'none' }, gr);
        t.textContent = nt.n;
        el('title', {}, gr).textContent = T('pf_notte') + ' ' + nt.n + ' · ' + T('pf_trascina');
      });
    }

    function mostraSel(a, b) {
      if (!geo || !geo.gSel) { return; }
      var x0 = geo.X(Math.min(a, b)), x1 = geo.X(Math.max(a, b));
      geo.gSel.setAttribute('x', x0); geo.gSel.setAttribute('width', Math.max(1, x1 - x0)); geo.gSel.setAttribute('display', '');
    }
    function nascondiSel() { if (geo && geo.gSel) { geo.gSel.setAttribute('display', 'none'); } }

    function mostraPassaggio(km, conFumetto) {
      if (!geo || !geo.linea) { return; }
      if (km == null) { geo.linea.setAttribute('display', 'none'); geo.punto.setAttribute('display', 'none'); fumetto.style.display = 'none'; return; }
      var x = geo.X(km), e = geo.eleA(km);
      geo.linea.setAttribute('x1', x); geo.linea.setAttribute('x2', x); geo.linea.setAttribute('display', '');
      geo.punto.setAttribute('cx', x); geo.punto.setAttribute('cy', geo.Y(e)); geo.punto.setAttribute('display', '');
      var v = S.M.vicino(S.p, km, { max: 3 });
      var testo = 'km ' + num(geo.fin ? km - geo.k0 : km, 1) + ' · ' + num(e) + ' m';
      if (v && v.nome != null) { testo += '<br>' + escape(S.M.forma(T('pf_vicino'), { nome: nomeDi(v.nome) })); }
      fumetto.innerHTML = testo;
      fumetto.style.display = conFumetto === false ? 'none' : 'block';
      var scala = box.clientWidth / geo.W, fw = fumetto.offsetWidth;
      var left = x * scala + 10; if (left + fw > box.clientWidth) { left = x * scala - fw - 10; }
      fumetto.style.left = Math.max(0, left) + 'px'; fumetto.style.top = (geo.yTop * scala) + 'px';
    }
    function escape(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

    function kmDa(ev) {
      var r = svg.getBoundingClientRect();
      return geo.K((ev.clientX - r.left) * geo.W / r.width);
    }

    function collega() {
      var avvio = null;
      svg.addEventListener('pointerdown', function (ev) {
        var gN = ev.target.closest ? ev.target.closest('.pf-pr-notte') : null;
        if (gN) {
          var n = +gN.getAttribute('data-n');
          var nt = S.piano.notti.filter(function (x) { return x.n === n; })[0];
          if (!nt) { return; }
          trascina = { n: n, km: nt.km, km0: nt.km, iv: S.M.intervallo(S.p, S.piano, n) };
          try { svg.setPointerCapture(ev.pointerId); } catch (e) { }
          ev.preventDefault();
          disegnaNotti(colore('--primario', '#a80030'), colore('--inchiostro', '#241419'));
          return;
        }
        avvio = { km: kmDa(ev), x: ev.clientX, id: ev.pointerId };
        if (ev.pointerType !== 'mouse') { mostraPassaggio(avvio.km); if (opz.onHover) { opz.onHover(avvio.km); } }
      });
      svg.addEventListener('pointermove', function (ev) {
        var km = kmDa(ev);
        if (trascina) {
          var ag = S.M.aggancia(S.p, candidati(), km, trascina.iv);
          if (ag) { trascina.km = ag.km; disegnaNotti(colore('--primario', '#a80030'), colore('--inchiostro', '#241419')); }
          mostraPassaggio(trascina.km);
          if (opz.onHover) { opz.onHover(trascina.km); }
          return;
        }
        if (avvio && Math.abs(ev.clientX - avvio.x) > 6) {
          avvio.sel = true; sel = [avvio.km, km]; mostraSel(avvio.km, km);
          try { svg.setPointerCapture(avvio.id); } catch (e) { }
        }
        mostraPassaggio(km);
        if (opz.onHover) { opz.onHover(km); }
      });
      function fine(ev) {
        if (trascina) {
          var t = trascina; trascina = null;
          disegnaNotti(colore('--primario', '#a80030'), colore('--inchiostro', '#241419'));
          if (Math.abs(t.km - t.km0) > 0.05 && opz.onNotte) { opz.onNotte(t.n, t.km); }
          return;
        }
        if (avvio && avvio.sel && sel) {
          var a = Math.min(sel[0], sel[1]), b = Math.max(sel[0], sel[1]);
          if (b - a >= 1) { sel = [a, b]; if (opz.onSelezione) { opz.onSelezione(a, b); } }
          else { sel = null; nascondiSel(); }
        } else if (avvio && sel && ev && ev.type === 'pointerup') {
          var k = avvio.km;
          if (k < sel[0] || k > sel[1]) { togliSel(); }
        }
        avvio = null;
        if (ev && ev.pointerType !== 'mouse') { mostraPassaggio(null); if (opz.onHover) { opz.onHover(null); } }
      }
      svg.addEventListener('pointerup', fine);
      svg.addEventListener('pointercancel', function () { trascina = null; avvio = null; });
      svg.addEventListener('pointerleave', function (ev) {
        if (trascina || (avvio && avvio.sel)) { return; }
        mostraPassaggio(null); if (opz.onHover) { opz.onHover(null); }
      });
      svg.addEventListener('dblclick', function () { togliSel(); });
    }
    function togliSel() { sel = null; nascondiSel(); if (opz.onSelezione) { opz.onSelezione(null); } }

    var attesa = null, ro = null;
    function suResize() {
      if (attesa) { return; }
      attesa = requestAnimationFrame(function () {
        attesa = null;
        if (S && Math.abs((contenitore.clientWidth || 0) - ultimoW) > 2) { disegna(); }
      });
    }
    if (window.ResizeObserver) { ro = new ResizeObserver(suResize); ro.observe(contenitore); }
    else { window.addEventListener('resize', suResize); }

    return {
      disegna: disegna,
      evidenzia: function (km) { if (!trascina) { mostraPassaggio(km, km != null); } },
      selezione: function () { return sel ? sel.slice() : null; },
      distruggi: function () { if (ro) { ro.disconnect(); } window.removeEventListener('resize', suResize); contenitore.innerHTML = ''; }
    };
  }

  window.PianificaProfilo = { crea: crea };
})();
