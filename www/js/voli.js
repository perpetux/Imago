// Imago — carte d'imbarco: lettura del codice IATA BCBP (Resolution 792), scheda del volo con i colori
// della compagnia e stato del volo da FlightView. Preso dal modulo voli di Memento (stesso autore);
// qui solo lettura e dettagli, nessun salvataggio come carta.
'use strict';

var Voli = (function () {
  function due(n) { return String(n).padStart(2, '0'); }
  function iso(d) { return d.getFullYear() + '-' + due(d.getMonth() + 1) + '-' + due(d.getDate()); }

  // Giorno dell'anno senza anno: l'anno che porta più vicino al momento della lettura.
  function giuliano(giorno, rif) {
    if (!(giorno >= 1 && giorno <= 366)) return null;
    var r = rif ? new Date(rif) : new Date();
    var base = new Date(r.getFullYear(), r.getMonth(), r.getDate()), meglio = null;
    [base.getFullYear() - 1, base.getFullYear(), base.getFullYear() + 1].forEach(function (y) {
      var d = new Date(y, 0, giorno);
      if (d.getFullYear() !== y) return;   // 366 in un anno non bisestile
      if (!meglio || Math.abs(d - base) < Math.abs(meglio - base)) meglio = d;
    });
    return meglio ? iso(meglio) : null;
  }

  // "ROSSI/MARIO MR" -> "Mario Rossi"
  function nome(raw) {
    var p = raw.trim().split('/'), cognome = p[0] || '', dato = (p[1] || '').replace(/\s+(MR|MRS|MS|MISS|MSTR|DR|CHD|INF)$/i, '').trim();
    var cap = function (s) { return s.toLowerCase().replace(/(^|[\s'-])\S/g, function (c) { return c.toUpperCase(); }); };
    return [cap(dato), cap(cognome.trim())].filter(Boolean).join(' ');
  }

  // Parte fissa: "M" + numero di tratte + nome (20) + e-ticket (1); per ogni tratta: PNR (7), da (3), a (3),
  // compagnia (3), volo (5), giorno giuliano (3), classe (1), posto (4), sequenza (5), stato (1) e la
  // lunghezza (2 cifre esadecimali) della parte variabile che segue.
  function leggi(testo, rif) {
    var s = String(testo || '');
    if (!/^M[1-9]/.test(s) || s.length < 60) return null;
    var n = Number(s[1]), tratte = [], pos = 23;
    for (var i = 0; i < n; i++) {
      if (s.length < pos + 37) break;
      var f = function (a, l) { return s.substr(pos + a, l).trim(); };
      var t = {
        pnr: f(0, 7), da: f(7, 3), a: f(10, 3), compagnia: f(13, 3),
        volo: f(16, 5).replace(/^0+(?=\d)/, ''),
        data: giuliano(Number(f(21, 3)), rif),
        classe: f(24, 1),
        posto: f(25, 4).replace(/^0+(?=\d)/, ''),
        sequenza: f(29, 5).replace(/^0+(?=\d)/, '')
      };
      if (!/^[A-Z]{3}$/.test(t.da) || !/^[A-Z]{3}$/.test(t.a)) return null;
      tratte.push(t);
      var variabile = parseInt(s.substr(pos + 35, 2), 16);
      pos += 37 + (isFinite(variabile) ? variabile : 0);
    }
    if (!tratte.length) return null;
    var voli = tratte.map(function (t) { return t.compagnia + ' ' + t.volo; }).filter(function (v, k, l) { return l.indexOf(v) === k; });
    var tratta = [tratte[0].da].concat(tratte.map(function (t) { return t.a; })).join(' → ');
    return { passeggero: nome(s.substr(2, 20)), tratte: tratte, tratta: tratta, voli: voli, titolo: tratta + ' · ' + voli.join(', ') };
  }

  // ---------- FlightView ----------
  var STATI = {
    scheduled: 'previsto', 'on time': 'previsto', delayed: 'ritardo', departed: 'partito', 'in air': 'partito', 'en route': 'partito',
    landed: 'atterrato', arrived: 'atterrato', cancelled: 'cancellato', canceled: 'cancellato', diverted: 'dirottato'
  };
  function indirizzo(t) {
    return 'https://www.flightview.com/flight-tracker/' + encodeURIComponent(t.compagnia) + '/' + encodeURIComponent(t.volo) +
      '?date=' + String(t.data || '').replace(/-/g, '') + '&depapt=' + encodeURIComponent(t.da);
  }
  function lato(blocco) {
    var val = function (et) { var m = blocco.match(new RegExp(et + ':?[ \\t]*([^\\n]*)', 'i')); return m ? m[1].trim() : ''; };
    var ora = function (et) { var m = val(et + ' Time').match(/^(\d{1,2}):(\d{2})/); return m ? due(m[1]) + ':' + m[2] : ''; };
    return { previsto: ora('Scheduled'), stimato: ora('Estimated'), effettivo: ora('Actual'), terminal: val('Terminal'), gate: val('Gate'), bagagli: val('Baggage') };
  }
  function leggiStato(testo) {
    var t = String(testo || '').replace(/\r/g, '');
    if (/unable to find any flights/i.test(t)) return { nonTrovato: true };
    var s = t.indexOf('FLIGHT STATUS'), d = t.indexOf('\nDeparture\n', s), a = t.indexOf('\nArrival\n', d);
    if (s < 0 || d < 0 || a < 0) return null;
    var grezzo = (t.slice(s + 13, d).split('\n').map(function (x) { return x.trim(); }).filter(Boolean)[0] || '').toLowerCase();
    var fine = t.indexOf('Flight Details', a);
    var par = lato(t.slice(d, a)), arr = lato(t.slice(a, fine < 0 ? undefined : fine));
    if (!par.previsto && !par.stimato && !par.effettivo) return null;
    return { stato: STATI[grezzo] || 'altro', testo: grezzo, par: par, arr: arr };
  }
  function ritardo(st) {
    var p = st && st.par, ora = p && (p.effettivo || p.stimato);
    if (!ora || !p.previsto) return 0;
    var m = function (x) { var v = x.split(':').map(Number); return v[0] * 60 + v[1]; };
    var d = m(ora) - m(p.previsto);
    if (d < -720) d += 1440;
    if (d > 720) d -= 1440;
    return d;
  }
  function aggiorna(t) {
    return Nativo.leggiPagina(indirizzo(t)).then(function (r) {
      var st = leggiStato(r.testo);
      if (!st) throw new Error('Stato non disponibile');
      return st;
    });
  }

  // ---------- scheda ----------
  function chiaro(hex) {
    var x = /^#?([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(hex || '');
    if (x) hex = x[1] + x[1] + x[2] + x[2] + x[3] + x[3];
    var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '');
    if (!m) return false;
    var c = m.slice(1).map(function (x) { return parseInt(x, 16) / 255; });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] > 0.62;
  }
  function giorno(d, opz) {
    var p = d.split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2]).toLocaleDateString(LOCALE, opz || { weekday: 'long', day: 'numeric', month: 'long' });
  }
  function relativo(d) {
    var p = d.split('-').map(Number), oggi = new Date();
    var n = Math.round((new Date(p[0], p[1] - 1, p[2]) - new Date(oggi.getFullYear(), oggi.getMonth(), oggi.getDate())) / 864e5);
    return n === 0 ? T('oggi') : n === 1 ? T('domani') : n === -1 ? T('ieri') : '';
  }
  function giorniDaOggi(d) {
    var p = d.split('-').map(Number), oggi = new Date();
    return Math.round((new Date(p[0], p[1] - 1, p[2]) - new Date(oggi.getFullYear(), oggi.getMonth(), oggi.getDate())) / 864e5);
  }

  // Logo della compagnia: scaricato una volta da pics.avs.io e tenuto sul telefono.
  function logo(codice) {
    var k = 'imago.logo:' + codice;
    try { var c = localStorage.getItem(k); if (c) return Promise.resolve(c); } catch (e) { /* niente memoria */ }
    return new Promise(function (ok) {
      var img = new Image(), timer = setTimeout(function () { ok(null); }, 8000);
      img.crossOrigin = 'anonymous';
      img.onload = function () {
        clearTimeout(timer);
        try {
          var cv = document.createElement('canvas');
          cv.width = img.naturalWidth; cv.height = img.naturalHeight;
          cv.getContext('2d').drawImage(img, 0, 0);
          var u = cv.toDataURL('image/png');
          try { localStorage.setItem(k, u); } catch (e) { /* memoria piena */ }
          ok(u);
        } catch (e) { ok(img.src); }
      };
      img.onerror = function () { clearTimeout(timer); ok(null); };
      img.src = 'https://pics.avs.io/240/80/' + encodeURIComponent(codice) + '.png';
    });
  }

  var AEREO = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z"/></svg>';

  /** Intestazione nei colori della compagnia (tratta grande, città, volo, giorno, posto) e riquadro dello stato. */
  function html(bp) {
    var C = window.Compagnie, t0 = bp.tratte[0], ult = bp.tratte[bp.tratte.length - 1];
    var co = C ? C.airline(t0.compagnia) : null;
    var bg = co ? co.bg : '#1f1c18', testo = co ? co.text : '#fff', acc = co ? co.accent : bg;
    var hl = acc.toLowerCase() !== bg.toLowerCase() ? acc : testo;
    var stile = '--fl-bg:' + bg + ';--fl-bg2:' + (co ? co.bg2 : '#3a342c') + ';--fl-text:' + testo + ';--fl-hl:' + hl + ';--fl-hl-text:' + (chiaro(hl) ? (chiaro(bg) ? '#1f1c18' : bg) : '#fff');
    var fascia = co && co.stripe ? '<span class="vl-fascia" style="background:linear-gradient(90deg,' + co.stripe.map(function (c, i, l) { return c + ' ' + (i / l.length * 100) + '% ' + ((i + 1) / l.length * 100) + '%'; }).join(',') + ')"></span>' : '';
    var ap = function (c, cls) {
      return '<span class="vl-ap' + (cls || '') + '"><b>' + h(c) + '</b><small>' + h(C ? C.city(c) : '') + '</small><i>' + h(C ? C.airportName(c) : '') + '</i></span>';
    };
    var meta = [bp.voli.join(' · ')];
    if (t0.data) meta.push(giorno(t0.data, { weekday: 'short', day: 'numeric', month: 'short' }));
    var posto = bp.tratte.length === 1 && t0.posto ? T('Posto') + ' ' + t0.posto : '';
    return '<div class="volo' + (chiaro(bg) ? ' chiaro' : '') + '" style="' + stile + '">' + fascia +
      '<span class="vl-chip" data-logo="' + (co ? h(co.code) : '') + '"' + (co ? ' style="color:' + (chiaro(co.color) ? co.text : co.color) + '"' : ' hidden') + '>' + (co ? h(co.name) : '') + '</span>' +
      '<div class="vl-tratta">' + ap(t0.da) + '<span class="vl-via">' + AEREO + '</span>' + ap(ult.a, ' a') + '</div>' +
      '<div class="vl-meta">' + meta.map(function (m) { return '<span>' + h(m) + '</span>'; }).join('') + (posto ? '<span class="hl">' + h(posto) + '</span>' : '') + '</div></div>' +
      '<div class="vl-stato"><div class="vl-testa"><span>' + T('Stato del volo') + '</span>' +
      (Nativo.nativo ? '<button class="tb" data-a="stato-volo" aria-label="' + T('Aggiorna') + '">' + I('aggiorna') + '</button>' : '') + '</div>' +
      '<div class="vl-live"></div><div class="vl-link">' + bp.tratte.map(function (t) {
        // pagina di FlightView del volo in quel giorno (Google mostrava il volo più vicino a oggi, non quello del biglietto)
        var v = t.compagnia + ' ' + t.volo;
        return '<button class="btn" data-url="' + h(indirizzo(t)) + '">' + h(bp.tratte.length > 1 ? v + ' · FlightView' : 'FlightView') + '</button>';
      }).join('') + '</div></div>';
  }

  /** Mette il logo al posto del nome, quando c'è. */
  function dopo(p) {
    var chip = p.querySelector('.vl-chip[data-logo]');
    if (!chip || !chip.dataset.logo) return;
    logo(chip.dataset.logo).then(function (u) {
      if (!u) return;
      var img = new Image();
      img.alt = chip.textContent;
      img.onload = function () { chip.textContent = ''; chip.classList.add('img'); chip.appendChild(img); };
      img.src = u;
    });
  }

  var NOMI_STATO = { previsto: 'Previsto', ritardo: 'In ritardo', partito: 'Partito', atterrato: 'Atterrato', cancellato: 'Cancellato', dirottato: 'Dirottato' };
  function htmlStato(x) {
    if (!x || !x.st || !x.st.par) return '';
    var st = x.st, tardi = ritardo(st);
    var ora = function (l) {
      var ad = l.effettivo || l.stimato;
      return ad && l.previsto && ad !== l.previsto ? '<s>' + h(l.previsto) + '</s> <b>' + h(ad) + '</b>' : '<b>' + h(ad || l.previsto) + '</b>';
    };
    var dove = function (l) { return [l.terminal ? T('Terminal') + ' ' + l.terminal : '', l.gate ? T('Gate') + ' ' + l.gate : ''].filter(Boolean).map(h); };
    var riga = function (et, parti) { return '<div class="vl-riga"><span>' + et + '</span><span>' + parti.filter(Boolean).join(' · ') + '</span></div>'; };
    var at = new Date(x.at);
    return '<div class="vl-badge-r"><span class="vl-badge" data-s="' + (tardi > 0 && st.stato === 'previsto' ? 'ritardo' : st.stato) + '">' + h(NOMI_STATO[st.stato] ? T(NOMI_STATO[st.stato]) : st.testo) + '</span>' +
      (tardi > 0 ? '<span class="vl-tardi">+' + tardi + ' min</span>' : '') + '</div>' +
      riga(T('Partenza'), [ora(st.par)].concat(dove(st.par))) +
      (st.arr && (st.arr.previsto || st.arr.stimato) ? riga(T('Arrivo'), [ora(st.arr)].concat(dove(st.arr), st.arr.bagagli ? [h(T('Nastro bagagli') + ' ' + st.arr.bagagli)] : [])) : '') +
      '<small>' + Tf('Aggiornato alle {ora}', { ora: due(at.getHours()) + ':' + due(at.getMinutes()) }) + '</small>';
  }

  return { leggi: leggi, leggiStato: leggiStato, ritardo: ritardo, indirizzo: indirizzo, aggiorna: aggiorna, html: html, dopo: dopo, htmlStato: htmlStato, giorno: giorno, relativo: relativo, giorniDaOggi: giorniDaOggi };
})();
