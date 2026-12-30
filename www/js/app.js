// Imago — interfaccia: Scansiona, Crea, NFC, Cronologia.
'use strict';

var VERSIONE = '0.1.0';
var BUILD = '';
var DI_PROVA = false; // true nelle build di main (GitHub Actions): si aggiornano dalla pre-release "ultima"

// ---------- utilità ----------
function $(s, r) { return (r || document).querySelector(s); }
function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
function h(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function I(n, cls) { return '<svg class="ic' + (cls ? ' ' + cls : '') + '"><use href="#i-' + n + '"/></svg>'; }
function id() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function uuid() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) { var r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
}
var tAvviso;
function avviso(t) {
  var a = $('#avviso-breve');
  a.textContent = t;
  a.classList.add('on');
  clearTimeout(tAvviso);
  tAvviso = setTimeout(function () { a.classList.remove('on'); }, 2200);
}
function quando(ms) {
  var d = new Date(ms), ora = new Date(), diff = (ora - d) / 1000;
  if (diff < 60) return T('adesso');
  if (diff < 3600) return Tf('{n} min fa', { n: Math.floor(diff / 60) });
  var hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  if (d.toDateString() === ora.toDateString()) return T('oggi') + ' ' + hm;
  var ieri = new Date(ora); ieri.setDate(ora.getDate() - 1);
  if (d.toDateString() === ieri.toDateString()) return T('ieri') + ' ' + hm;
  return dataBreve(d);
}
function testoConGs(t) { return h(t).replace(/\u001d/g, '<span class="gs">GS</span>'); }

// ---------- stato ----------
var S = {
  scheda: 'scan',
  storia: [], // caricata all'avvio da Archivio (IndexedDB)
  imp: Object.assign({ scannerAvvio: true, serie: false, prodottiAuto: true, allergeni: [], suono: false, vibra: true, ignora: [], chiaviMifare: [] }, carica('imago.imp', {})),
  crea: Object.assign({ modello: 'link', dati: {}, simbolo: {}, stile: { colore: '#1f1c18', sfondo: '#ffffff', ec: 'M' }, formato: 'png' }, carica('imago.crea', {})),
  filtro: 'tutti', cerca: '',
  nfc: { stato: null, tag: null, attesa: null }
};
function carica(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
function salva(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
var MAX_STORIA = 2000; // esclusi i preferiti
var storiaPronta = false;
function salvaStoria() { S.storia = Archivio.sfoltisci(S.storia, MAX_STORIA); if (storiaPronta) Archivio.salvaStoria(S.storia); }
Archivio.suErrore(function (e) {
  avviso(e && e.name === 'QuotaExceededError' ? T('Cronologia non salvata: memoria del telefono piena?') : T('Cronologia non salvata: chiudi e riapri l\'app'));
});
Archivio.suRiserva(function () { avviso(T('Cronologia non disponibile: chiudi e riapri l\'app')); });

function aggiungiLetto(c) {
  var e = { id: id(), ora: c.ora || Date.now(), origine: 'letto', formato: c.formato, testo: c.testo, grezzo: c.grezzo };
  S.storia.unshift(e);
  salvaStoria();
  return e;
}
function aggiungiCreato(testo, simbolo, modello, dati) {
  var prec = S.storia[0];
  if (prec && prec.origine === 'creato' && prec.testo === testo && prec.simbolo === simbolo) { prec.ora = Date.now(); salvaStoria(); return prec; }
  var e = { id: id(), ora: Date.now(), origine: 'creato', formato: nomeSimbolo(simbolo), simbolo: simbolo, testo: testo, modello: modello, dati: dati };
  S.storia.unshift(e);
  salvaStoria();
  return e;
}
function nomeSimbolo(s) {
  var t = SIMBOLI_1D.concat(SIMBOLI_GS1, SIMBOLI_2D).filter(function (x) { return x[0] === s; })[0];
  return t ? (/^gs1/.test(s) ? 'GS1 ' + t[1] : t[1]) : s;
}

var ICONA_TIPO = { link: 'link', uri: 'link', wifi: 'wifi', contatto: 'persona', evento: 'calendario', bonifico: 'euro', pagopa: 'euro', posizione: 'pin', telefono: 'telefono', sms: 'sms', email: 'email', prodotto: 'carrello', libro: 'libro', gs1: 'dm', volo: 'aereo', farmaco: 'barre', testo: 'testo' };

// ---------- navigazione ----------
var pile = [];   // 'pagina' | 'foglio'
function apriLivello(tipo) { pile.push(tipo); history.pushState({ l: pile.length }, ''); }
window.addEventListener('popstate', function () {
  var t = pile.pop();
  if (t === 'foglio') chiudiFoglioOra();
  else if (t === 'pagina') chiudiPaginaOra();
});
function indietro() { if (pile.length) history.back(); }
// tasto indietro di Android: foglio → pagina → scheda Scansiona → app in secondo piano
Nativo.suIndietro(function () {
  if (pile.length) history.back();
  else if (S.scheda !== 'scan') cambiaScheda('scan');
  else Nativo.esci();
});

function apriPagina(html, dopo) {
  var p = $('#pagina');
  // la pagina è una sola e si riusa: senza azzerare questi, una risposta in ritardo finirebbe sotto un altro codice
  p._voce = p._r = p._codice = p._ris = p._farmaco = p._voci = p._classic = null;
  p.innerHTML = html;
  p.scrollTop = 0;
  p.setAttribute('aria-hidden', 'false');
  requestAnimationFrame(function () { p.classList.add('on'); });
  if (pile[pile.length - 1] !== 'pagina') apriLivello('pagina');
  if (dopo) dopo(p);
}
function chiudiPaginaOra() {
  var p = $('#pagina');
  p.classList.remove('on');
  p.setAttribute('aria-hidden', 'true');
  render();
}
function apriFoglio(html, dopo) {
  var f = $('#foglio');
  f.innerHTML = '<div class="maniglia"></div>' + html;
  f.setAttribute('aria-hidden', 'false');
  $('#velo').classList.add('on');
  requestAnimationFrame(function () { f.classList.add('on'); });
  apriLivello('foglio');
  if (dopo) dopo(f);
}
function chiudiFoglioOra() {
  $('#foglio').classList.remove('on');
  $('#foglio').setAttribute('aria-hidden', 'true');
  $('#velo').classList.remove('on');
  if (S.nfc.attesa) annullaAttesaNfc();
}
function chiudiFoglio() { if (pile[pile.length - 1] === 'foglio') history.back(); }
$('#velo').addEventListener('click', chiudiFoglio);

function conferma(titolo, testo, nomeOk, pericolo, icona) {
  return new Promise(function (ok) {
    var deciso = false;
    apriFoglio('<h3>' + h(titolo) + '</h3>' + (testo ? '<p style="color:var(--ink2);font-weight:600;margin-bottom:16px">' + h(testo) + '</p>' : '') +
      '<div class="griglia"><button class="btn" data-no>' + T('Annulla') + '</button><button class="btn ' + (pericolo ? 'bordo' : 'pri') + '" data-si>' + (icona || '') + h(nomeOk) + '</button></div>',
      function (f) {
        $('[data-no]', f).onclick = function () { deciso = true; chiudiFoglio(); ok(false); };
        $('[data-si]', f).onclick = function () { deciso = true; chiudiFoglio(); setTimeout(function () { ok(true); }, 280); };
      });
    var osserva = setInterval(function () { if (!$('#foglio').classList.contains('on')) { clearInterval(osserva); if (!deciso) ok(false); } }, 300);
  });
}

$('#nav').addEventListener('click', function (e) {
  var b = e.target.closest('[data-scheda]');
  if (!b) return;
  cambiaScheda(b.dataset.scheda);
});
function cambiaScheda(s) {
  if (S.scheda === 'nfc' && s !== 'nfc') fermaNfc();
  S.scheda = s;
  $('#vista').scrollTop = 0;
  render();
}

// Cambiando sezione la collina non scorre: si abbassa dov'era mentre un'altra si alza sotto quella toccata.
function passaCollina(nav, a) {
  var da = parseFloat(nav.style.getPropertyValue('--col-x'));
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || isNaN(da) || Math.abs(a - da) < 20) return;
  var alta = new DOMMatrix(getComputedStyle(nav, '::before').transform).d, via = document.createElement('i');
  via.className = 'collina-via'; via.style.setProperty('--col-x', da + 'px'); nav.appendChild(via);
  function muovi(el, x, h0, h1, tempo) {
    return ['::before', '::after'].map(function (p) {
      var t = 'translateX(' + (x - 65) + 'px) scaleY(';
      return el.animate([{ transform: t + h0 + ')' }, { transform: t + h1 + ')' }], Object.assign({ pseudoElement: p }, tempo));
    });
  }
  muovi(via, da, alta, 0, { duration: 130, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' })[1].onfinish = function () { via.remove(); };
  (nav._collina || []).forEach(function (x) { x.cancel(); });
  nav._collina = muovi(nav, a, 0, 1, { duration: 300, delay: 70, easing: 'cubic-bezier(.3,1.5,.5,1)', fill: 'backwards' });
}
// Il nome della sezione aperta sta al centro della collina; se toccherebbe il bordo dello schermo si spostano tutti e due.
function collina(nav, su, nome, cambia) {
  var prima = nav.classList.contains('con-collina');
  nav.classList.toggle('con-collina', !!su);
  if (!su || !su.offsetWidth) return;
  nome.style.fontSize = '';
  if (nome.offsetWidth > 116) nome.style.fontSize = Math.floor(parseFloat(getComputedStyle(nome).fontSize) * 116 / nome.offsetWidth * 10) / 10 + 'px';
  var centro = su.offsetLeft + su.offsetWidth / 2, mezzo = nome.offsetWidth / 2 + 10;
  var x = Math.max(mezzo, Math.min(nav.clientWidth - mezzo, centro));
  su.style.setProperty('--col-dx', x - centro + 'px');
  su.style.setProperty('--col-m', mezzo - 10 + 'px');
  if (!prima) nav.classList.add('ferma');
  if (prima && cambia) passaCollina(nav, x);
  nav.style.setProperty('--col-x', x + 'px');
  if (!prima) { void nav.offsetWidth; nav.classList.remove('ferma'); }
}
function posaCollina(cambia) { var su = $('#nav button.on'); if (su) collina($('#nav'), su, su.querySelector('b'), cambia === true); }
window.addEventListener('resize', posaCollina);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { posaCollina(); });

function render() {
  $$('#nav button').forEach(function (b) { b.classList.toggle('on', b.dataset.scheda === S.scheda); });
  posaCollina(true);
  // tasto Scansiona in basso, a portata di pollice (non dove coprirebbe i comandi: Crea e NFC)
  $('#fab').hidden = S.scheda !== 'scan' && S.scheda !== 'cerca';
  mostraNuovo(S.scheda === 'storia');
  var v = $('#vista');
  if (S.scheda === 'scan') v.innerHTML = vistaScan();
  else if (S.scheda === 'crea') { v.innerHTML = vistaCrea(); dopoCrea(); }
  else if (S.scheda === 'cerca') v.innerHTML = vistaCerca();
  else if (S.scheda === 'nfc') { v.innerHTML = vistaNfc(); dopoNfc(); }
  else v.innerHTML = vistaStoria();
}

// Cronologia: il tasto Nuovo si divide in Scansiona e Crea
function mostraNuovo(si) {
  var n = $('#nuovo');
  if (!n.innerHTML) n.innerHTML = gocce(2) + '<button class="ap largo" data-a="scansiona">' + I('scan') + T('Scansiona') + '</button><button class="ap tondo" data-a="nuovo-crea" aria-label="' + T('Crea') + '">' + I('crea') + '</button>' +
    '<button class="base" data-a="nuovo" aria-expanded="false">' + I('piu') + T('Nuovo') + '</button>';
  if (n.hidden === !si) return;
  n.hidden = !si; apriGocce(n, false);
}

// ---------- Scansiona ----------
function vistaScan() {
  var recenti = S.storia.filter(function (e) { return e.origine === 'letto'; }).slice(0, 5);
  return '<div class="testa"><i class="logo"></i><h1>Imago</h1><button class="tb" data-a="impostazioni" aria-label="' + T('Impostazioni') + '">' + I('impost') + '</button></div>' +
    '<div class="doppio"><button class="btn" data-a="serie">' + I('serie') + T('Scansione continua') + '</button><button class="btn" data-a="immagine">' + I('foto') + T('Da immagine') + '</button></div>' +
    (recenti.length ? '<div class="etichetta">' + T('Recenti') + '<span class="sp"></span><button data-a="tutti">' + T('Tutti') + '</button></div><div class="righe">' + recenti.map(rigaStoria).join('') + '</div>' : '');
}

function rigaStoria(e) {
  var r = interpreta(e);
  var titolo = titoloVoce(e, r);
  return '<button class="riga" data-voce="' + e.id + '"><span class="q">' + I(ICONA_TIPO[r.tipo] || 'testo') + '</span>' +
    '<span class="t"><b>' + h(titolo) + '</b><small>' + h((e.origine === 'creato' ? T('Creato') + ' · ' : e.origine === 'cercato' ? T('Cercato') + ' · ' : '') + r.titolo + ' · ' + e.formato + ' · ' + quando(e.ora)) + '</small></span>' +
    (e.preferito ? '<span class="stella">' + I('stella-piena') + '</span>' : '') + '</button>';
}
function titoloVoce(e, r) {
  var fm = e.farmaco || e.aifa;
  if (fm) return fm.nome + (fm.conf ? ' · ' + fm.conf : '');
  if (e.altro) return titoloCodice(e.altro) || e.testo;
  if (e.off && e.off.p) return e.off.p['product_name_' + LINGUA] || e.off.p.product_name_it || e.off.p.product_name || e.testo;
  if (r.tipo === 'link') return r.host || e.testo;
  if (r.tipo === 'volo') return r.volo.titolo;
  if (r.tipo === 'gs1') {
    var lotto = r.campi.filter(function (c) { return c.ai === '10'; })[0], gt = r.campi.filter(function (c) { return c.ai === '01'; })[0];
    return [gt && gt.valore, lotto && T('Lotto') + ' ' + lotto.valore].filter(Boolean).join(' · ') || e.testo;
  }
  if (r.campi.length && r.tipo !== 'testo') return String(r.campi[0].valore);
  return (e.testo || '').replace(/\s+/g, ' ').slice(0, 120) || '—';
}

function scansiona(serie) {
  Nativo.scansiona(serie, { suono: !!S.imp.suono, vibra: S.imp.vibra !== false, ignora: S.imp.ignora || [],
    testi: { continua: T('Scansione continua'), torcia: T('Torcia'), fatto: T('Fatto'), chiudi: T('Chiudi') } }).then(function (r) {
    var l = (r && r.codici) || [];
    if (!l.length) return;
    var voci = l.map(aggiungiLetto);
    if (voci.length === 1) apriVoce(voci[0].id);
    else apriSerie(voci);
    render();
  }, function (e) {
    if (e && e.code === 'permesso') avviso(T('Consenti l\'uso della fotocamera per scansionare i codici'));
    else avviso(e && e.message ? T(e.message) : T('Impossibile accedere alla fotocamera'));
  });
}

function daImmagine() { $('#file-immagine').value = ''; $('#file-immagine').click(); }
$('#file-immagine').addEventListener('change', function (ev) {
  var f = ev.target.files[0];
  if (!f) return;
  var lettore = new FileReader();
  lettore.onload = function () {
    ridimensiona(lettore.result, 2400).then(function (url) {
      return Nativo.scansionaImmagine(url);
    }).then(function (r) {
      var l = (r && r.codici) || [];
      if (!l.length) { avviso(T('Nessun codice a barre trovato')); return; }
      var voci = l.map(aggiungiLetto);
      if (voci.length === 1) apriVoce(voci[0].id); else apriSerie(voci);
      render();
    }, function (e) { avviso((e && e.message) || T('Lettura non riuscita')); });
  };
  lettore.readAsDataURL(f);
});
function ridimensiona(url, max) {
  return new Promise(function (ok) {
    var img = new Image();
    img.onload = function () {
      var k = Math.min(1, max / Math.max(img.width, img.height));
      if (k === 1) return ok(url);
      var c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      ok(c.toDataURL('image/jpeg', 0.92));
    };
    img.onerror = function () { ok(url); };
    img.src = url;
  });
}

function apriSerie(voci) {
  apriPagina('<div class="testa"><button class="tb indietro" data-a="indietro" aria-label="' + T('Indietro') + '">' + I('indietro') + '</button><h2>' + Tf('{n} codici', { n: voci.length }) + '</h2>' +
    '<button class="tb" data-a="copia-serie" aria-label="' + T('Copia') + '">' + I('copia') + '</button><button class="tb" data-a="csv-serie" aria-label="' + T('Esporta') + '">' + I('tabella') + '</button></div>' +
    '<div class="righe">' + voci.map(rigaStoria).join('') + '</div>', function (p) {
      p._voci = voci;
    });
}

// ---------- dettaglio ----------
function voce(idv) { return S.storia.filter(function (e) { return e.id === idv; })[0]; }

function apriVoce(idv) {
  var e = voce(idv);
  if (!e) return;
  var r = interpreta(e);
  var campi = r.campi.length ? '<div class="etichetta">' + T('Dati') + '</div><div class="campi">' + r.campi.map(function (c) {
    return '<div class="campo"><span>' + h(c.nome) + (c.ai ? '<em>(' + h(c.ai) + ')</em>' : '') + '</span><b class="' + (c.mono ? 'mono ' : '') + (c.evidenza ? 'evidenza' : '') + '">' + h(c.valore) + (c.scaduto ? '<span class="scad">' + T('Scaduto') + '</span>' : '') + '</b></div>';
  }).join('') + '</div>' : '';
  var avvisi = r.avvisi.map(function (a) { return '<div class="avviso">' + I('avviso') + '<span>' + h(a) + '</span></div>'; }).join('');
  var prod = r.azioni.filter(function (a) { return a.id === 'cercaProdotto' || a.id === 'cercaLibro'; })[0];
  var aic = r.tipo === 'farmaco' ? String(r.campi[0].valore).replace(/^A/, '') : '';
  var azioni = r.azioni.map(function (a, i) {
    return '<button class="btn ' + (i === 0 ? 'acc' : '') + '" data-azione="' + i + '">' + h(a.nome) + '</button>';
  }).join('');
  apriPagina('<div class="testa"><button class="tb indietro" data-a="indietro" aria-label="' + T('Indietro') + '">' + I('indietro') + '</button><h2></h2>' +
    '<button class="tb' + (e.preferito ? ' on' : '') + '" data-a="preferito" aria-pressed="' + !!e.preferito + '" aria-label="' + T('Preferito') + '">' + I(e.preferito ? 'stella-piena' : 'stella') + '</button>' +
    '<button class="tb" data-a="menu-voce" aria-label="' + T('Altro') + '">' + I('altro') + '</button></div>' +
    '<div class="tipo"><div class="q">' + I(ICONA_TIPO[r.tipo] || 'testo') + '</div><div><b>' + h(r.titolo) + '</b><small>' + h(e.formato + ' · ' + quando(e.ora)) + '</small></div></div>' +
    avvisi + (r.volo ? Voli.html(r.volo) : '') + (prod || aic ? '<div id="esito-ricerca"></div>' : '') + campi +
    '<div class="etichetta">' + T('Contenuto') + '</div><div class="grezzo mono">' + (e.testo ? testoConGs(e.testo) : '—') + '</div>' +
    (prod || aic ? '' : '<div id="esito-ricerca"></div>') +
    '<div class="azioni">' + azioni + '<button class="btn pri" data-a="copia-voce">' + I('copia') + T('Copia') + '</button>' +
    '<button class="btn solo" data-a="condividi-voce" aria-label="' + T('Condividi') + '">' + I('condividi') + '</button>' +
    (e.origine === 'creato' ? '<button class="btn" data-a="modifica-voce">' + I('scrivi') + 'Modifica</button>' : '') + '</div>',
    function (p) {
      p._voce = e; p._r = r;
      if (r.volo) return dopoVolo(p, e, r.volo);
      var farmaco = function (sc) {
        if (!e.farmaco) { e.farmaco = { nome: sc.nome, conf: sc.confezione }; salvaStoria(); }
        var tb = p.querySelector('.tipo b'), tq = p.querySelector('.tipo .q');
        if (tb) tb.textContent = T('Farmaco');
        if (tq) tq.innerHTML = I('barre');
        mostraEsito(htmlFarmaco(sc));
      };
      if (aic) {   // Code 32: è un codice italiano, si cerca nell'elenco italiano qualunque sia il Paese scelto
        if (!Farmaci.presente('IT')) return mostraEsito('<div class="scheda-prodotto"><div><b>' + T('Italia') + '</b><small>' + T('Elenco dei farmaci') + '</small></div><button class="btn acc" style="margin-left:auto" data-scarica-paese="IT">' + I('salva') + T('Scarica') + '</button></div>');
        Farmaci.perCodice(aic, 'IT').then(function (sc) {
          if ($('#pagina')._voce !== e) return;
          if (sc) farmaco(sc);
          else mostraEsito('<div class="avviso">' + I('avviso') + '<span>' + T('Codice AIC non presente nell\'elenco AIFA') + '</span></div>');
        }, function (err) { if ($('#pagina')._voce === e) mostraEsito('<div class="avviso">' + I('avviso') + '<span>' + h(err.message) + '</span></div>'); });
        return;
      }
      if (!prod) return;
      if (e.off) return mostraEsito(htmlProdotto(e.off, S.imp.allergeni));
      if (e.altro) { if (e.altro.tipo === 'musica') intestazione(T('Musica'), 'nota'); return mostraEsito(htmlCodice(e.altro)); }
      if (prod.id === 'cercaLibro') { if (S.imp.prodottiAuto) cercaProdotto(prod.dati, e); return; }
      // prima i farmaci del Paese (codici delle confezioni nell'EAN o nel DataMatrix), poi Open Food Facts
      (Farmaci.presente() ? Farmaci.perCodice(prod.dati).catch(function () { return null; }) : Promise.resolve(null)).then(function (sc) {
        if ($('#pagina')._voce !== e) return;
        if (sc) farmaco(sc);
        else if (S.imp.prodottiAuto) cercaProdotto(prod.dati, e);
      });
    });
}

// Carta d'imbarco: logo della compagnia e stato del volo (ultimo letto, salvato nella voce; si rilegge da solo
// vicino al giorno del volo se "Cerca i prodotti online" è acceso).
function dopoVolo(p, e, bp) {
  Voli.dopo(p);
  var live = p.querySelector('.vl-live');
  if (e.statoVolo) live.innerHTML = Voli.htmlStato(e.statoVolo);
  var t0 = bp.tratte[0], g = t0.data ? Voli.giorniDaOggi(t0.data) : 99;
  var vecchio = !e.statoVolo || Date.now() - e.statoVolo.at > 10 * 60000;
  if (Nativo.nativo && S.imp.prodottiAuto && g >= -1 && g <= 2 && vecchio) statoVolo(p, e, bp, true);
}
function statoVolo(p, e, bp, zitto) {
  var btn = p.querySelector('[data-a="stato-volo"]');
  if (!btn || btn.classList.contains('gira')) return;
  btn.classList.add('gira');
  Voli.aggiorna(bp.tratte[0]).then(function (st) {
    btn.classList.remove('gira');
    if (st.nonTrovato) { if (!zitto) avviso(T('Volo non trovato')); return; }
    e.statoVolo = { st: st, at: Date.now() }; salvaStoria();
    if ($('#pagina')._voce === e) p.querySelector('.vl-live').innerHTML = Voli.htmlStato(e.statoVolo);
  }, function (err) {
    btn.classList.remove('gira');
    if (!zitto) avviso(T(err.message || 'Stato non disponibile'));
  });
}

function eseguiAzione(a, b) {
  var d = a.dati;
  switch (a.id) {
    case 'apri': Nativo.apri(d).catch(function (e) { avviso(T(e.message)); }); break;
    case 'copia': Nativo.copia(d).then(function () { copiato(b); }); break;
    case 'wifi': Nativo.wifi(d).catch(function (e) { avviso(T(e.message)); }); break;
    case 'contatto': Nativo.contatto(d).catch(function (e) { avviso(T(e.message)); }); break;
    case 'evento': Nativo.evento(d).catch(function (e) { avviso(T(e.message)); }); break;
    case 'cercaProdotto': cercaProdotto(d, $('#pagina')._voce); break;
    case 'cercaLibro': cercaProdotto(d, $('#pagina')._voce); break;
  }
}

function mostraEsito(html) { var x = $('#esito-ricerca'); if (x) x.innerHTML = html; }
/** Prodotto, musica, film o libro dietro un codice: cercaCodice (codici.js), salvato nella voce per rivederlo senza rete. */
function intestazione(titolo, icona) {
  var p = $('#pagina'), tb = p.querySelector('.tipo b'), tq = p.querySelector('.tipo .q');
  if (tb) tb.textContent = titolo;
  if (tq) tq.innerHTML = I(icona);
}
function cercaProdotto(codice, e) {
  mostraEsito('<div class="scheda-prodotto">' + LETTURA + '<div><small>' + T('Ricerca in corso…') + '</small></div></div>');
  cercaCodice(codice).then(function (r) {
    // il risultato si salva nella sua voce anche se intanto si è aperta un'altra pagina
    if (e && r && r.tipo === 'off') { e.off = r.x; salvaStoria(); }
    else if (e && r && r.tipo !== 'limite') { e.altro = r; salvaStoria(); }
    if ($('#pagina')._voce !== e) return;
    if (!r) return mostraEsito('<div class="scheda-prodotto"><div><b>' + T('Non trovato') + '</b><small>' + h(codice) + '</small></div><button class="btn" style="margin-left:auto" data-web="' + h(codice) + '">' + T('Cerca nel web') + '</button></div>');
    if (r.tipo === 'musica') intestazione(T('Musica'), 'nota');
    mostraEsito(htmlCodice(r));
  }, function () {
    if ($('#pagina')._voce !== e) return;
    if (e && (e.off || e.altro)) mostraEsito(e.off ? htmlProdotto(e.off, S.imp.allergeni) : htmlCodice(e.altro));
    else mostraEsito('<div class="avviso">' + I('avviso') + '<span>' + T('Nessuna connessione a Internet') + '</span></div>');
  });
}

function menuVoce(e) {
  apriFoglio('<div class="menu-v">' +
    '<button data-m="testo">' + I('condividi') + T('Condividi il testo') + '</button>' +
    '<button data-m="crea">' + I('crea') + T('Crea un codice uguale') + '</button>' +
    (e.origine === 'letto' ? '<button data-m="ignora">' + I('chiudi') + (S.imp.ignora.indexOf(e.testo) >= 0 ? T('Non ignorare più questo codice') : T('Ignora questo codice nelle scansioni')) + '</button>' : '') +
    '<button data-m="elimina" class="pericolo">' + CESTINO + T('Rimuovi scansione') + '</button></div>', function (f) {
      f.onclick = function (ev) {
        var b = ev.target.closest('[data-m]');
        if (!b) return;
        chiudiFoglio();
        if (b.dataset.m === 'testo') Nativo.condividiTesto(e.testo).catch(function () { });
        if (b.dataset.m === 'crea') setTimeout(function () { creaDaVoce(e); }, 300);
        if (b.dataset.m === 'ignora') {
          var k = S.imp.ignora.indexOf(e.testo);
          if (k >= 0) S.imp.ignora.splice(k, 1); else S.imp.ignora.push(e.testo);
          salva('imago.imp', S.imp);
          avviso(k >= 0 ? T('Codice non più ignorato') : T('Codice ignorato nelle scansioni'));
        }
        if (b.dataset.m === 'elimina') setTimeout(function () {
          S.storia = S.storia.filter(function (x) { return x.id !== e.id; });
          salvaStoria();
          indietro();
          avviso(T('Scansione rimossa'));
        }, 300);
      };
    });
}

function creaDaVoce(e) {
  if (e.origine === 'creato' && e.modello) {
    S.crea.modello = e.modello;
    S.crea.dati[e.modello] = Object.assign({}, e.dati);
    S.crea.simbolo[e.modello] = e.simbolo;
  } else {
    var r = interpreta(e);
    if (r.tipo === 'gs1') {
      S.crea.modello = 'gs1';
      var d = {};
      r.gs1.campi.forEach(function (c) {
        if (c.ai === '01') d.gtin = c.valore;
        if (c.ai === '10') d.lotto = c.valore;
        if (c.ai === '21') d.seriale = c.valore;
        if (c.ai === '30') d.quantita = c.valore;
        if (c.ai === '17' && /^\d{6}$/.test(c.valore)) { var dt = dataGs1(c.valore); d.scadenza = dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0'); }
      });
      S.crea.dati.gs1 = d;
    } else if (/^(EAN|UPC|Code|ITF|Codabar)/.test(e.formato)) {
      S.crea.modello = 'barcode';
      S.crea.dati.barcode = { valore: e.testo };
      var mappa = { 'EAN-13': 'ean13', 'EAN-8': 'ean8', 'UPC-A': 'upca', 'Code 128': 'code128', 'Code 39': 'code39', 'ITF': 'itf14', 'Codabar': 'rationalizedCodabar' };
      S.crea.simbolo.barcode = mappa[e.formato] || 'code128';
    } else {
      S.crea.modello = 'testo';
      S.crea.dati.testo = { testo: e.testo };
      var m2 = { QR: 'qrcode', DataMatrix: 'datamatrix', Aztec: 'azteccode', PDF417: 'pdf417' };
      S.crea.simbolo.testo = m2[e.formato] || 'qrcode';
    }
  }
  salva('imago.crea', S.crea);
  var n = pile.length;
  pile.length = 0;
  if (n) history.go(-n);
  $('#pagina').classList.remove('on');
  cambiaScheda('crea');
}

// ---------- Crea ----------
function modello() { return MODELLI.filter(function (m) { return m.id === S.crea.modello; })[0] || MODELLI[0]; }
function simboliPer(mid) { return mid === 'gs1' ? SIMBOLI_GS1 : mid === 'barcode' ? SIMBOLI_1D : SIMBOLI_2D; }
function simboloAttivo() {
  var m = S.crea.modello, l = simboliPer(m), s = S.crea.simbolo[m];
  if (m === 'bonifico') return 'qrcode';
  return l.some(function (x) { return x[0] === s; }) ? s : l[0][0];
}

var COLORI = ['#1f1c18', '#b8203a', '#1d3f8f', '#3d6b35', '#6b46c1', '#000000'];
var SFONDI = ['#ffffff', '#f4efe6', 'trasparente'];

function vistaCrea() {
  var m = modello(), d = S.crea.dati[m.id] || {}, sim = simboloAttivo(), st = S.crea.stile;
  var campi = m.campi.map(function (c) {
    var v = d[c.k] == null ? '' : d[c.k];
    if (c.tipo === 'si') return '<div class="si"><span>' + h(c.nome) + '</span><button class="interr' + (v ? ' on' : '') + '" role="switch" aria-checked="' + !!v + '" data-si="' + c.k + '" aria-label="' + h(c.nome) + '"></button></div>';
    if (c.tipo === 'scelta') return '<label>' + h(c.nome) + '</label><div class="chips piccole">' + c.scelte.map(function (s) {
      return '<button class="chip' + ((v || c.scelte[0][0]) === s[0] ? ' on' : '') + '" data-scelta="' + c.k + '" data-v="' + s[0] + '">' + h(s[1]) + '</button>';
    }).join('') + '</div>';
    var attr = ' data-campo="' + c.k + '" class="input' + (c.mono ? ' mono' : '') + '" placeholder="' + h(c.segnaposto || c.nome) + '"';
    if (c.tipo === 'area') return '<textarea' + attr + '>' + h(v) + '</textarea>';
    var tipo = { url: 'url', tel: 'tel', email: 'email', date: 'date', 'datetime-local': 'datetime-local' }[c.tipo] || 'text';
    var im = c.tipo === 'numero' ? ' inputmode="numeric"' : c.tipo === 'decimal' ? ' inputmode="decimal"' : '';
    var lab = (c.tipo === 'date' || c.tipo === 'datetime-local') ? '<label>' + h(c.nome) + '</label>' : '';
    return lab + '<input type="' + tipo + '"' + im + attr + ' value="' + h(v) + '" autocomplete="off" autocapitalize="' + (c.mono || c.tipo === 'url' || c.tipo === 'email' ? 'off' : 'sentences') + '">';
  }).join('');
  var simboli = m.id === 'bonifico' ? '' : '<div class="etichetta">' + T('Formato') + '</div><div class="chips piccole">' + simboliPer(m.id).map(function (s) {
    return '<button class="chip' + (s[0] === sim ? ' on' : '') + '" data-simbolo="' + s[0] + '">' + h(s[1]) + '</button>';
  }).join('') + '</div>';
  var ec = /qrcode/.test(sim) && sim !== 'microqrcode' && sim !== 'rectangularmicroqrcode' ? '<div class="etichetta">' + T('Livello correzione errori') + '</div><div class="chips piccole">' + [['L', T('Basso ~7%')], ['M', T('Medio ~15%')], ['Q', T('Quartile ~25%')], ['H', T('Alto ~30%')]].map(function (x) {
    return '<button class="chip' + (st.ec === x[0] ? ' on' : '') + '" data-ec="' + x[0] + '">' + x[1] + '</button>';
  }).join('') + '</div>' : '';
  return '<div class="testa"><i class="logo"></i><h1>' + T('Crea') + '</h1></div>' +
    '<div class="chips">' + MODELLI.map(function (x) { return '<button class="chip' + (x.id === m.id ? ' on' : '') + '" data-modello="' + x.id + '">' + h(x.nome) + '</button>'; }).join('') + '</div>' +
    '<div class="anteprima" id="anteprima"><canvas id="tela"></canvas><span class="ok neutro" id="verifica">—</span></div>' +
    '<div class="azioni"><button class="btn acc" style="flex:1" data-a="salva-codice">' + I('salva') + T('Salva') + '</button>' +
    '<button class="btn" data-a="formato">' + (S.crea.formato === 'svg' ? 'SVG' : 'PNG') + '</button>' +
    '<div class="gruppo tre">' + gocce(4) + ['png', 'svg', 'testo'].map(function (x, i) {
      return '<button class="ap" style="--k:' + (3 - i) + '" data-a="condividi-codice" data-come="' + x + '" aria-label="' + T('Condividi') + ' ' + (x === 'testo' ? T('Testo') : x.toUpperCase()) + '">' + (x === 'testo' ? I('testo') : x.toUpperCase()) + '</button>';
    }).join('') + '<button class="base" data-a="condividi-apri" aria-expanded="false" aria-label="' + T('Condividi') + '">' + I('condividi') + '</button></div></div>' +
    '<div class="etichetta">' + T('Contenuto') + '</div><div class="modulo" style="margin-top:0">' + campi + '</div>' +
    simboli +
    '<div class="etichetta">' + T('Colore') + '</div><div class="colori">' + COLORI.map(function (c) { return '<button class="colore' + (st.colore === c ? ' on' : '') + '" style="background:' + c + '" data-colore="' + c + '" aria-label="' + c + '"></button>'; }).join('') + '</div>' +
    '<div class="etichetta">' + T('Sfondo') + '</div><div class="colori">' + SFONDI.map(function (c) { return '<button class="colore' + (c === 'trasparente' ? ' trasp' : '') + (st.sfondo === c ? ' on' : '') + '"' + (c !== 'trasparente' ? ' style="background:' + c + '"' : '') + ' data-sfondo="' + c + '" aria-label="' + c + '"></button>'; }).join('') + '</div>' +
    ec;
}

var tVerifica, ultimoCodice = null;
function dopoCrea() { disegnaAnteprima(); }

function disegnaAnteprima() {
  var m = modello(), d = S.crea.dati[m.id] || {}, sim = simboloAttivo();
  var tela = $('#tela'), ver = $('#verifica'), box = $('#anteprima');
  if (!tela) return;
  var old = $('.errore', box); if (old) old.remove();
  var t = testoModello(m.id, d);
  ultimoCodice = null;
  if (t.errore) {
    tela.style.display = 'none';
    ver.className = 'ok neutro'; ver.textContent = '—';
    if (t.errore !== 'vuoto') box.insertAdjacentHTML('afterbegin', '<div class="errore">' + h(t.errore) + '</div>');
    return;
  }
  var simbolo = t.simbolo || sim;
  var stile = Object.assign({}, S.crea.stile, { ec: t.eclevel || S.crea.stile.ec });
  try {
    disegna(tela, simbolo, t.testo, stile, 4);
    tela.style.display = '';
    ultimoCodice = { testo: t.testo, simbolo: simbolo, stile: stile, modello: m.id, dati: Object.assign({}, d) };
  } catch (e) {
    tela.style.display = 'none';
    box.insertAdjacentHTML('afterbegin', '<div class="errore">' + h(e.message) + '</div>');
    ver.className = 'ok neutro'; ver.textContent = '—';
    return;
  }
  // contrasto: colore e sfondo troppo simili
  var bassoContrasto = stile.sfondo !== 'trasparente' && contrasto(stile.colore, stile.sfondo) < 3;
  ver.className = 'ok neutro'; ver.textContent = T('Verifica…');
  clearTimeout(tVerifica);
  var atteso = ultimoCodice;
  tVerifica = setTimeout(function () { verifica(atteso, bassoContrasto); }, 350);
}

function lum(hex) {
  var c = [1, 3, 5].map(function (i) { var x = parseInt(hex.substr(i, 2), 16) / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function contrasto(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }

/** Rilegge il codice appena creato: lo disegna con margine bianco e lo passa al lettore. */
function verifica(atteso, bassoContrasto) {
  if (atteso !== ultimoCodice) return;
  var ver = $('#verifica');
  var c = document.createElement('canvas');
  try { disegna(c, atteso.simbolo, atteso.testo, Object.assign({}, atteso.stile, { sfondo: atteso.stile.sfondo === 'trasparente' ? '#ffffff' : atteso.stile.sfondo }), 6); } catch (e) { return; }
  var m = document.createElement('canvas'), pad = 60;
  m.width = c.width + pad * 2; m.height = c.height + pad * 2;
  var g = m.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, m.width, m.height);
  g.drawImage(c, pad, pad);
  Nativo.scansionaImmagine(m.toDataURL('image/png')).then(function (r) {
    if (atteso !== ultimoCodice || !ver) return;
    var l = (r && r.codici) || [];
    var norm = function (s) { return String(s || '').replace(/\u001d/g, '').replace(/[()]/g, '').replace(/\r\n/g, '\n'); };
    var ok = l.some(function (x) { return norm(x.testo) === norm(atteso.testo) || (atteso.simbolo.indexOf('gs1') === 0 && norm(x.testo).indexOf(norm(atteso.testo).slice(2, 16)) >= 0) || (/ean|upc/.test(atteso.simbolo) && norm(x.testo).indexOf(norm(atteso.testo)) === 0); });
    if (ok && !bassoContrasto) { ver.className = 'ok'; ver.innerHTML = I('spunta') + T('Leggibile') + ' · ' + h(nomeSimbolo(atteso.simbolo)); }
    else if (ok) { ver.className = 'ok no'; ver.innerHTML = I('avviso') + T('Contrasto basso'); }
    else if (/microqr|rectangularmicro/.test(atteso.simbolo)) { ver.className = 'ok neutro'; ver.textContent = nomeSimbolo(atteso.simbolo) + ' · ' + T('verifica non disponibile'); }
    else { ver.className = 'ok no'; ver.innerHTML = I('avviso') + T('Non leggibile'); }
  }, function () {
    if (atteso !== ultimoCodice || !ver) return;
    ver.className = 'ok neutro'; ver.textContent = nomeSimbolo(atteso.simbolo) + (bassoContrasto ? ' · ' + T('contrasto basso') : '');
  });
}

function fileCodice(alta, formato) {
  var u = ultimoCodice;
  if (!u) return null;
  var base = 'imago-' + u.modello + '-' + new Date().toISOString().slice(0, 10);
  if ((formato || S.crea.formato) === 'svg') {
    var s = svg(u.simbolo, u.testo, u.stile);
    return { nome: base + '.svg', mime: 'image/svg+xml', dati: btoa(unescape(encodeURIComponent(s))) };
  }
  var c = document.createElement('canvas');
  disegna(c, u.simbolo, u.testo, u.stile, alta ? 12 : 6);
  return { nome: base + '.png', mime: 'image/png', dati: c.toDataURL('image/png').split(',')[1] };
}

$('#vista').addEventListener('input', function (e) {
  var k = e.target.dataset && e.target.dataset.campo;
  if (!k) return;
  var m = S.crea.modello;
  S.crea.dati[m] = S.crea.dati[m] || {};
  S.crea.dati[m][k] = e.target.value;
  salva('imago.crea', S.crea);
  disegnaAnteprima();
});

// ---------- NFC ----------
var nfcAscolto = false;
function vistaNfc() {
  var n = S.nfc, st = n.stato;
  var testa = '<div class="testa"><i class="logo"></i><h1>NFC</h1>' + (n.tag ? '<button class="tb" data-a="nfc-nuovo" aria-label="' + T('Leggi un altro tag') + '">' + I('nfc') + '</button>' : '') + '</div>';
  if (!st) return testa + '<div class="vuoto">…</div>';
  if (!st.presente) return testa + '<div class="attesa"><div class="cerchi" style="color:var(--ink3)">' + I('nfc') + '</div><b>' + T('Questo telefono non ha l\'NFC') + '</b></div>';
  if (!st.attivo) return testa + '<div class="attesa"><div class="cerchi" style="color:var(--ink3)">' + I('nfc') + '</div><b>' + T('NFC disattivato') + '</b><button class="btn acc" data-a="nfc-attiva">' + T('Attiva NFC') + '</button></div>';
  if (!n.tag) return testa + '<div class="attesa"><div class="cerchi">' + I('nfc') + '</div><b>' + T('Avvicina un tag') + '</b></div>' +
    '<div class="griglia"><button class="btn acc" data-a="nfc-scrivi">' + I('scrivi') + T('Scrivi') + '</button><button class="btn" data-a="nfc-ha">' + I('casa') + T('Home Assistant') + '</button></div>' +
    (st.finto ? '<div class="azioni"><button class="btn" data-a="nfc-finto">' + T('Tag di prova') + '</button></div>' : '');
  return testa + schedaTag(n.tag) + recordTag(n.tag) +
    '<div class="griglia">' +
    '<button class="btn acc" data-a="nfc-scrivi"' + (n.tag.scrivibile === false ? ' disabled' : '') + '>' + I('scrivi') + T('Scrivi') + '</button>' +
    '<button class="btn" data-a="nfc-copia"' + (!(n.tag.record || []).length ? ' disabled' : '') + '>' + I('copia') + T('Copia tag') + '</button>' +
    '<button class="btn" data-a="nfc-ha">' + I('casa') + T('Home Assistant') + '</button>' +
    '<button class="btn" data-a="nfc-cancella"' + (n.tag.scrivibile === false ? ' disabled' : '') + '>' + I('gomma') + T('Cancella') + '</button>' +
    '<button class="btn bordo" data-a="nfc-blocca"' + (!n.tag.bloccabile ? ' disabled' : '') + '>' + I('lucchetto') + T('Blocca') + '</button>' +
    '<button class="btn" data-a="nfc-uid">' + I('copia') + 'UID</button>' +
    (eClassic(n.tag) ? '<button class="btn" style="grid-column:1/-1" data-a="nfc-classic">' + I('tabella') + T('Leggi i settori') + '</button>' : '') + '</div>';
}

function eClassic(t) { return (t.tecnologie || []).indexOf('MifareClassic') >= 0 || /MIFARE Classic/.test(t.chip || ''); }

/* MIFARE Classic: settori letti con le chiavi standard (MIFARE Classic Tool) e quelle aggiunte dall'utente */
function apriSettori(t) {
  var l = t.settori || [], letti = l.filter(function (x) { return !x.bloccato; }).length;
  apriPagina('<div class="testa"><button class="tb indietro" data-a="indietro" aria-label="' + T('Indietro') + '">' + I('indietro') + '</button><h2>' + h(t.chip || 'MIFARE Classic') + '</h2>' +
    '<button class="tb" data-a="classic-copia" aria-label="' + T('Copia') + '">' + I('copia') + '</button></div>' +
    '<div class="tipo"><div class="q">' + I('tabella') + '</div><div><b>' + Tf('Settori letti: {a} di {b}', { a: letti, b: l.length }) + '</b><small class="mono">UID ' + h(t.uid) + '</small></div></div>' +
    l.map(function (x) {
      return '<div class="etichetta">' + T('Settore') + ' ' + x.settore + '<span class="sp"></span><span class="mono" style="text-transform:none;letter-spacing:0">' + (x.bloccato ? T('chiave sconosciuta') : T('chiave') + ' ' + h(x.chiave)) + '</span></div>' +
        (x.bloccato ? '' : '<div class="grezzo mono dump">' + x.blocchi.map(h).join('\n') + '</div>');
    }).join('') +
    '<div class="etichetta">' + T('Chiavi aggiunte') + '</div><div class="modulo" style="margin-top:0"><input class="input mono" id="nuova-chiave" placeholder="FFFFFFFFFFFF" maxlength="12" autocapitalize="characters" autocomplete="off">' +
    (S.imp.chiaviMifare.length ? '<div class="chips piccole">' + S.imp.chiaviMifare.map(function (k) { return '<button class="chip" data-chiave-via="' + k + '">' + h(k) + ' ✕</button>'; }).join('') + '</div>' : '') +
    '<button class="btn acc" data-a="classic-chiave">' + I('piu') + T('Aggiungi e rileggi') + '</button></div>', function (p) { p._classic = t; });
}

function schedaTag(t) {
  var cap = t.capacita || 0, us = t.usati || 0, perc = cap ? Math.min(100, Math.round(us / cap * 100)) : 0;
  var stato = t.carta ? T('Carta contactless') : t.ndef ? (t.scrivibile ? T('Scrivibile') : T('Sola lettura')) : t.formattabile ? T('Da formattare') : T('Non NDEF');
  return '<div class="tag"><div class="onde"></div><small>' + h([t.tipoNdef || t.famiglia, t.chip && t.famiglia && t.tipoNdef ? t.famiglia : ''].filter(Boolean).join(' · ') || T('Tag NFC')) + '</small>' +
    '<b>' + h(t.chip || (t.carta ? T('Carta') : t.famiglia) || T('Tag')) + '</b>' +
    '<div class="uid mono sel">UID ' + h(t.uid) + '</div>' +
    (t.ndef ? '<div class="mem"><i style="width:' + perc + '%"></i></div><div class="memt"><span>' + us + ' / ' + cap + ' byte</span><span>' + stato + '</span></div>' : '<div class="memt" style="margin-top:12px"><span>' + h((t.tecnologie || []).join(' · ')) + '</span><span>' + stato + '</span></div>') +
    '</div>';
}

var ICONA_REC = { uri: 'link', testo: 'testo', wifi: 'wifi', contatto: 'persona', app: 'app', mime: 'tabella', vuoto: 'gomma', altro: 'tabella' };
function recordTag(t) {
  var r = t.record || [];
  if (t.carta) return '<div class="avviso" style="margin-top:12px">' + I('lucchetto') + '<span>' + T('Carta di pagamento o documento: i dati non vengono letti') + '</span></div>';
  if (!r.length) return '<div class="etichetta">Record · 0</div><div class="vuoto" style="padding:14px 0">' + T('Vuoto') + '</div>';
  return '<div class="etichetta">Record · ' + r.length + '</div>' + r.map(function (x, i) {
    var titolo = x.tipo === 'wifi' ? x.ssid : x.tipo === 'contatto' ? (righeVcard(x.valore || '').FN || [''])[0] || 'vCard' : x.tipo === 'vuoto' ? T('Record vuoto') : (x.valore || x.mime || '—');
    var sotto = { uri: T('Link'), testo: T('Testo') + (x.lingua ? ' · ' + x.lingua : ''), wifi: T('Wi-Fi'), contatto: T('Contatto'), app: T('Apre l\'app'), mime: x.mime || T('Dati'), vuoto: '', altro: T('Tipo') + ' ' + (x.valore || x.tnf) }[x.tipo] || '';
    return '<button class="rec" style="width:100%;text-align:left" data-rec="' + i + '"><div class="q">' + I(ICONA_REC[x.tipo] || 'tabella') + '</div><div class="t"><b>' + h(titolo) + '</b><small>' + h(sotto + (x.byte != null ? ' · ' + x.byte + ' byte' : '')) + '</small></div></button>';
  }).join('');
}

function dopoNfc() {
  if (S.nfc.stato) { if (S.nfc.stato.attivo) avviaNfc(); return; }
  Nativo.nfcStato().then(function (st) {
    S.nfc.stato = st;
    if (S.scheda === 'nfc') render();
  });
}
function avviaNfc() { if (!nfcAscolto) { nfcAscolto = true; Nativo.nfcAscolta(); } }
function fermaNfc() { if (nfcAscolto) { nfcAscolto = false; Nativo.nfcFerma(); } }
document.addEventListener('visibilitychange', function () {
  if (!document.hidden && S.scheda === 'nfc') Nativo.nfcStato().then(function (st) {
    var cambiato = !S.nfc.stato || st.attivo !== S.nfc.stato.attivo;
    S.nfc.stato = st;
    if (cambiato) { nfcAscolto = false; if (!$('#foglio').classList.contains('on')) render(); }
  });
});
Nativo.suTag(function (t) {
  if (S.nfc.attesa) return;   // l'esito arriva dalla promessa della scrittura
  S.nfc.tag = t;
  if (S.scheda === 'nfc' && !$('#pagina').classList.contains('on')) { render(); var o = $('.tag .onde'); if (o) o.classList.add('arriva'); }
});

function attesaNfc(titolo, promessa, fatto) {
  S.nfc.attesa = true;
  apriFoglio('<div class="attesa" style="background:none;padding:14px 0 6px"><div class="cerchi">' + I('nfc') + '</div><b>' + h(titolo) + '</b></div><button class="btn" style="width:100%" data-a="nfc-annulla">' + T('Annulla') + '</button>');
  promessa.then(function (t) {
    S.nfc.attesa = null;
    S.nfc.tag = t;
    var f = $('#foglio'), an = $('[data-a="nfc-annulla"]', f);
    ondeFatte(f); if (an) an.style.visibility = 'hidden';
    setTimeout(chiudi, fermo() ? 300 : 750);
    function chiudi() {
      var editor = pile.indexOf('pagina') >= 0;
      var n = pile.length;
      pile.length = 0;
      if (n) history.go(-n);
      $('#foglio').classList.remove('on'); $('#velo').classList.remove('on');
      if (editor) { $('#pagina').classList.remove('on'); }
      avviso(fatto);
      render();
      if (S.nfc.dopoClassic && t && t.settori) { S.nfc.dopoClassic = false; setTimeout(function () { apriSettori(t); }, 350); }
    }
  }, function (e) {
    var annullato = e && e.code === 'annullato';
    S.nfc.attesa = null;
    if (!annullato) { chiudiFoglio(); avviso(e && e.message ? T(e.message) : T('Operazione non riuscita')); }
  });
}
function annullaAttesaNfc() { if (S.nfc.attesa) { S.nfc.attesa = null; Nativo.nfcAnnulla(); } }

// editor dei record da scrivere
var TIPI_REC = [['uri', T('Link')], ['testo', T('Testo')], ['wifi', T('Wi-Fi')], ['contatto', T('Contatto')], ['app', 'App']];
var bozzaNfc = [];
function editorNfc(iniziali) {
  bozzaNfc = iniziali || (bozzaNfc.length ? bozzaNfc : [{ tipo: 'uri', valore: '' }]);
  apriPagina(htmlEditorNfc(), function () { });
}
function htmlEditorNfc() {
  var byte = 0;
  try { byte = stimaNdef(bozzaNfc); } catch (e) { }
  var cap = S.nfc.tag && S.nfc.tag.capacita;
  return '<div class="testa"><button class="tb indietro" data-a="indietro" aria-label="' + T('Indietro') + '">' + I('indietro') + '</button><h2>' + T('Scrivi tag') + '</h2></div>' +
    bozzaNfc.map(function (r, i) {
      var c = '';
      if (r.tipo === 'uri') c = '<input class="input mono" data-rec-campo="' + i + ':valore" placeholder="https://example.org" value="' + h(r.valore) + '" autocapitalize="off">';
      if (r.tipo === 'testo') c = '<textarea class="input" data-rec-campo="' + i + ':valore" placeholder="' + T('Testo') + '">' + h(r.valore) + '</textarea>';
      if (r.tipo === 'app') c = '<input class="input mono" data-rec-campo="' + i + ':valore" placeholder="com.example.app" value="' + h(r.valore) + '" autocapitalize="off">';
      if (r.tipo === 'wifi') c = '<input class="input" data-rec-campo="' + i + ':ssid" placeholder="' + T('Rete') + '" value="' + h(r.ssid) + '"><input class="input" data-rec-campo="' + i + ':password" placeholder="' + T('Password') + '" value="' + h(r.password) + '" autocapitalize="off">';
      if (r.tipo === 'contatto') c = '<input class="input" data-rec-campo="' + i + ':nome" placeholder="' + T('Nome e cognome') + '" value="' + h(r.nome) + '"><input class="input" type="tel" data-rec-campo="' + i + ':telefono" placeholder="' + T('Telefono') + '" value="' + h(r.telefono) + '"><input class="input" type="email" data-rec-campo="' + i + ':email" placeholder="' + T('Email') + '" value="' + h(r.email) + '" autocapitalize="off">';
      if (r.tipo === 'grezzo') c = '<div class="rec"><div class="q">' + I('copia') + '</div><div class="t"><b>' + h(r.titolo || T('Record copiato')) + '</b><small>' + h(r.sotto || '') + '</small></div></div>';
      return '<div class="etichetta">' + T('Record') + ' ' + (i + 1) + '<span class="sp"></span>' + (bozzaNfc.length > 1 ? '<button data-rec-togli="' + i + '">' + T('Togli') + '</button>' : '') + '</div>' +
        (r.tipo !== 'grezzo' ? '<div class="chips piccole" style="margin-bottom:8px">' + TIPI_REC.map(function (t) { return '<button class="chip' + (t[0] === r.tipo ? ' on' : '') + '" data-rec-tipo="' + i + ':' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>' : '') +
        '<div class="modulo" style="margin-top:0">' + c + '</div>';
    }).join('') +
    '<div class="azioni"><button class="btn" data-a="rec-aggiungi">' + I('piu') + T('Record') + '</button><span style="flex:1"></span><span class="ok neutro" id="stima">' + byte + (cap ? ' / ' + cap : '') + ' byte</span></div>' +
    '<button class="btn acc" style="width:100%;margin-top:18px" data-a="rec-scrivi">' + I('nfc') + T('Scrivi sul tag') + '</button>';
}
function recordDaBozza() {
  return bozzaNfc.map(function (r) {
    if (r.tipo === 'contatto') {
      var v = ['BEGIN:VCARD', 'VERSION:3.0', 'FN:' + (r.nome || '')];
      if (r.telefono) v.push('TEL:' + r.telefono);
      if (r.email) v.push('EMAIL:' + r.email);
      v.push('END:VCARD');
      return { tipo: 'contatto', valore: v.join('\r\n') };
    }
    if (r.tipo === 'wifi') return { tipo: 'wifi', ssid: r.ssid || '', password: r.password || '', protezione: r.password ? 'WPA' : 'nopass' };
    if (r.tipo === 'testo') return { tipo: 'testo', valore: r.valore || '', lingua: 'it' };
    if (r.tipo === 'grezzo') return r;
    return { tipo: r.tipo, valore: r.valore || '' };
  });
}
function stimaNdef(b) {
  // stima: intestazione breve (3 byte + tipo) + contenuto
  return recordDaBozza().reduce(function (s, r) {
    var n = 0, enc = function (x) { return unescape(encodeURIComponent(x || '')).length; };
    if (r.tipo === 'uri') n = 4 + Math.max(1, enc(r.valore) - (/^https:\/\/www\./.test(r.valore) ? 12 : /^https?:\/\//.test(r.valore) ? 7 : 0));
    else if (r.tipo === 'testo') n = 4 + 3 + enc(r.valore);
    else if (r.tipo === 'wifi') n = 3 + 23 + 4 + 50 + enc(r.ssid) + enc(r.password);
    else if (r.tipo === 'contatto') n = 3 + 10 + enc(r.valore);
    else if (r.tipo === 'app') n = 3 + 15 + enc(r.valore);
    else if (r.tipo === 'grezzo') n = 3 + atob(r.tipoB64 || '').length + atob(r.datiB64 || '').length;
    return s + n + (n > 258 ? 3 : 0);
  }, 0) + 2;
}

$('#pagina').addEventListener('input', function (e) {
  var k = e.target.dataset && e.target.dataset.recCampo;
  if (!k) return;
  var p = k.split(':');
  bozzaNfc[+p[0]][p[1]] = e.target.value;
  var s = $('#stima');
  if (s) { var cap = S.nfc.tag && S.nfc.tag.capacita, n = stimaNdef(bozzaNfc); s.textContent = n + (cap ? ' / ' + cap : '') + ' byte'; s.className = 'ok ' + (cap && n > cap ? 'no' : 'neutro'); }
});

function ridisegnaEditor() { $('#pagina').innerHTML = htmlEditorNfc(); }

function copiaTag() {
  var t = S.nfc.tag;
  bozzaNfc = (t.record || []).map(function (r) {
    return { tipo: 'grezzo', tnf: r.tnf, tipoB64: r.tipoB64 || '', idB64: r.idB64 || '', datiB64: r.datiB64 || '', titolo: r.valore || r.ssid || r.mime || r.tipo, sotto: (r.byte || 0) + ' byte' };
  });
  editorNfc(bozzaNfc);
}

// ---------- Cronologia ----------
function vistaStoria() {
  var q = S.cerca.toLowerCase(), f = S.filtro;
  var l = S.storia.filter(function (e) {
    if (f === 'letti' && e.origine !== 'letto') return false;
    if (f === 'creati' && e.origine !== 'creato') return false;
    if (f === 'preferiti' && !e.preferito) return false;
    return !q || (e.testo || '').toLowerCase().indexOf(q) >= 0 || (e.formato || '').toLowerCase().indexOf(q) >= 0;
  });
  return '<div class="testa"><i class="logo"></i><h1>' + T('Cronologia') + '</h1><button class="tb" data-a="menu-storia" aria-label="' + T('Altro') + '">' + I('altro') + '</button></div>' +
    '<label class="cerca">' + I('cerca') + '<input id="cerca" type="search" placeholder="' + T('Cerca') + '" value="' + h(S.cerca) + '" autocomplete="off"></label>' +
    '<div class="chips piccole" style="margin-bottom:12px">' + [['tutti', T('Tutti')], ['letti', T('Letti')], ['creati', T('Creati')], ['preferiti', T('Preferiti')]].map(function (x) {
      return '<button class="chip' + (f === x[0] ? ' on' : '') + '" data-filtro="' + x[0] + '">' + x[1] + '</button>';
    }).join('') + '</div>' +
    (l.length ? '<div class="righe">' + l.slice(0, 300).map(rigaStoria).join('') + '</div>' : '<div class="vuoto">' + (S.storia.length ? T('Nessun risultato') : T('Vuota')) + '</div>');
}
$('#vista').addEventListener('input', function (e) {
  if (e.target.id !== 'cerca') return;
  S.cerca = e.target.value;
  var pos = e.target.selectionStart;
  render();
  var c = $('#cerca'); c.focus(); c.setSelectionRange(pos, pos);
});

function csv(voci) {
  var q = function (s) { return '"' + String(s == null ? '' : s).replace(/"/g, '""').replace(/\u001d/g, '<GS>') + '"'; };
  return '﻿data;origine;formato;tipo;testo\r\n' + voci.map(function (e) {
    return [new Date(e.ora).toISOString(), e.origine, e.formato, interpreta(e).titolo, e.testo].map(q).join(';');
  }).join('\r\n');
}
function esportaJson(voci, nome) {
  var l = voci.map(function (e) { return { data: new Date(e.ora).toISOString(), origine: e.origine, formato: e.formato, tipo: interpreta(e).tipo, testo: e.testo, preferito: !!e.preferito }; });
  Nativo.condividiFile(nome, btoa(unescape(encodeURIComponent(JSON.stringify(l, null, 2)))), 'application/json').catch(function (err) { avviso(T(err.message)); });
}
function esportaCsv(voci, nome) {
  var dati = btoa(unescape(encodeURIComponent(csv(voci))));
  Nativo.condividiFile(nome, dati, 'text/csv').catch(function (e) { avviso(T(e.message)); });
}

// ---------- clic ----------
document.addEventListener('click', function (ev) {
  var t = ev.target;
  var b = t.closest('[data-a]');
  var p = $('#pagina');
  if (t.closest('[data-voce]')) { apriVoce(t.closest('[data-voce]').dataset.voce); return; }
  if (t.closest('[data-azione]')) { eseguiAzione(p._r.azioni[+t.closest('[data-azione]').dataset.azione], t.closest('[data-azione]')); return; }
  if (t.closest('[data-web]')) { Nativo.apri('https://www.google.com/search?q=' + encodeURIComponent(t.closest('[data-web]').dataset.web)); return; }
  if (t.closest('[data-modello]')) { S.crea.modello = t.closest('[data-modello]').dataset.modello; salva('imago.crea', S.crea); render(); return; }
  if (t.closest('[data-simbolo]')) { S.crea.simbolo[S.crea.modello] = t.closest('[data-simbolo]').dataset.simbolo; salva('imago.crea', S.crea); render(); return; }
  if (t.closest('[data-colore]')) { S.crea.stile.colore = t.closest('[data-colore]').dataset.colore; salva('imago.crea', S.crea); render(); return; }
  if (t.closest('[data-sfondo]')) { S.crea.stile.sfondo = t.closest('[data-sfondo]').dataset.sfondo; salva('imago.crea', S.crea); render(); return; }
  if (t.closest('[data-ec]')) { S.crea.stile.ec = t.closest('[data-ec]').dataset.ec; salva('imago.crea', S.crea); render(); return; }
  if (t.closest('[data-si]')) {
    var k = t.closest('[data-si]').dataset.si, m = S.crea.modello;
    S.crea.dati[m] = S.crea.dati[m] || {};
    S.crea.dati[m][k] = !S.crea.dati[m][k];
    salva('imago.crea', S.crea);
    var it = t.closest('[data-si]'); it.classList.toggle('on', S.crea.dati[m][k]); it.setAttribute('aria-checked', S.crea.dati[m][k]); // senza ridisegnare: così scorre
    disegnaAnteprima(); return;
  }
  if (t.closest('[data-scelta]')) {
    var sc = t.closest('[data-scelta]'), mm = S.crea.modello;
    S.crea.dati[mm] = S.crea.dati[mm] || {};
    S.crea.dati[mm][sc.dataset.scelta] = sc.dataset.v;
    salva('imago.crea', S.crea); render(); return;
  }
  if (t.closest('[data-filtro]')) { S.filtro = t.closest('[data-filtro]').dataset.filtro; render(); return; }
  if (t.closest('[data-rec-tipo]')) { var rt = t.closest('[data-rec-tipo]').dataset.recTipo.split(':'); bozzaNfc[+rt[0]] = { tipo: rt[1], valore: '' }; ridisegnaEditor(); return; }
  if (t.closest('[data-rec-togli]')) { bozzaNfc.splice(+t.closest('[data-rec-togli]').dataset.recTogli, 1); ridisegnaEditor(); return; }
  if (t.closest('[data-chiave-via]')) {
    var cv = t.closest('[data-chiave-via]').dataset.chiaveVia;
    S.imp.chiaviMifare = S.imp.chiaviMifare.filter(function (x) { return x !== cv; }); salva('imago.imp', S.imp);
    t.closest('[data-chiave-via]').remove(); return;
  }
  if (t.closest('[data-rec]')) {
    var rec = S.nfc.tag.record[+t.closest('[data-rec]').dataset.rec];
    var testo = rec.tipo === 'wifi' ? 'WIFI:T:' + (rec.protezione === 'nopass' ? 'nopass' : 'WPA') + ';S:' + rec.ssid + ';P:' + rec.password + ';;' : (rec.valore || '');
    if (testo) { var e2 = aggiungiLetto({ formato: 'NFC', testo: testo }); apriVoce(e2.id); }
    return;
  }
  if (t.closest('#pagina [data-url]')) { Nativo.apri(t.closest('[data-url]').dataset.url); return; }
  if (!b) return;
  switch (b.dataset.a) {
    case 'stato-volo': if (p._r && p._r.volo) statoVolo(p, p._voce, p._r.volo); break;
    case 'indietro': indietro(); break;
    case 'nuovo': apriGocce($('#nuovo'), true); break;
    case 'nuovo-crea': cambiaScheda('crea'); break;
    case 'scansiona': apriGocce($('#nuovo'), false); scansiona(false); break;
    case 'serie': scansiona(true); break;
    case 'immagine': daImmagine(); break;
    case 'tutti': S.filtro = 'letti'; cambiaScheda('storia'); break;
    case 'impostazioni': impostazioni(); break;
    case 'preferito': {
      var e = p._voce; e.preferito = !e.preferito; salvaStoria();
      b.classList.toggle('on', e.preferito); b.innerHTML = I(e.preferito ? 'stella-piena' : 'stella'); b.setAttribute('aria-pressed', !!e.preferito); if (e.preferito) scattoStella(b);
      break;
    }
    case 'menu-voce': menuVoce(p._voce); break;
    case 'copia-voce': Nativo.copia(p._voce.testo).then(function () { copiato(b); }); break;
    case 'condividi-voce': Nativo.condividiTesto(p._voce.testo).catch(function () { }); break;
    case 'modifica-voce': creaDaVoce(p._voce); break;
    case 'copia-serie': Nativo.copia(p._voci.map(function (v) { return v.testo; }).join('\n')).then(function () { copiato(b, T('Copiati negli appunti')); }); break;
    case 'csv-serie': esportaCsv(p._voci, 'imago-serie.csv'); break;
    case 'formato': S.crea.formato = S.crea.formato === 'svg' ? 'png' : 'svg'; salva('imago.crea', S.crea); b.textContent = S.crea.formato.toUpperCase(); break;
    case 'salva-codice': {
      var fc = fileCodice(true);
      if (!fc) { scuoti(b); avviso(T('Contenuto mancante')); break; }
      Nativo.salvaFile(fc.nome, fc.dati, fc.mime).then(function (r) {
        aggiungiCreato(ultimoCodice.testo, ultimoCodice.simbolo, ultimoCodice.modello, ultimoCodice.dati);
        avviso(T('Salvato in') + ' ' + (r && r.percorso ? r.percorso.replace(/\/[^/]*$/, '') : 'Download'));
      }, function (e) {
        if (e && e.code === 'vecchio') return Nativo.condividiFile(fc.nome, fc.dati, fc.mime);
        avviso((e && e.message) || T('Salvataggio non riuscito'));
      });
      break;
    }
    case 'condividi-apri': {
      if (!ultimoCodice) { scuoti(b); avviso(T('Contenuto mancante')); break; }
      var gt = b.closest('.gruppo'); apriGocce(gt, !gt.classList.contains('si')); break;
    }
    case 'condividi-codice': {
      if (!ultimoCodice) { avviso(T('Contenuto mancante')); break; }
      var u2 = ultimoCodice, come = b.dataset.come;
      var f2 = come === 'testo' ? null : fileCodice(true, come);
      apriGocce(b.closest('.gruppo'), false);
      aggiungiCreato(u2.testo, u2.simbolo, u2.modello, u2.dati);
      if (f2) Nativo.condividiFile(f2.nome, f2.dati, f2.mime).catch(function (e) { avviso(T(e.message)); });
      else Nativo.condividiTesto(u2.testo).catch(function () { });
      break;
    }
    case 'nfc-attiva': Nativo.nfcImpostazioni(); break;
    case 'nfc-finto': Nativo.simulaTag(); break;
    case 'nfc-nuovo': S.nfc.tag = null; render(); break;
    case 'nfc-classic':
      attesaNfc(T('Avvicina il badge e tienilo fermo'), Nativo.nfcLeggiClassic(S.imp.chiaviMifare), T('Settori letti'));
      S.nfc.dopoClassic = true;
      break;
    case 'classic-copia': {
      var tc = p._classic;
      Nativo.copia((tc.settori || []).map(function (x) { return '+Settore: ' + x.settore + '\n' + (x.bloccato ? '--' : x.blocchi.join('\n').replace(/ /g, '')); }).join('\n')).then(function () { copiato(b); });
      break;
    }
    case 'classic-chiave': {
      var k = ($('#nuova-chiave').value || '').replace(/\s/g, '').toUpperCase();
      if (!/^[0-9A-F]{12}$/.test(k)) { scuoti($('#nuova-chiave')); avviso(T('Chiave non valida: servono 12 caratteri esadecimali')); break; }
      if (S.imp.chiaviMifare.indexOf(k) < 0) { S.imp.chiaviMifare.push(k); salva('imago.imp', S.imp); }
      indietro();
      setTimeout(function () { attesaNfc(T('Avvicina il badge e tienilo fermo'), Nativo.nfcLeggiClassic(S.imp.chiaviMifare), T('Settori letti')); S.nfc.dopoClassic = true; }, 300);
      break;
    }
    case 'nfc-uid': Nativo.copia(S.nfc.tag.uid).then(function () { copiato(b, T('UID copiato negli appunti')); }); break;
    case 'nfc-scrivi': bozzaNfc = []; editorNfc(); break;
    case 'nfc-ha': {
      var tid = uuid();
      bozzaNfc = [{ tipo: 'uri', valore: 'https://www.home-assistant.io/tag/' + tid }];
      editorNfc(bozzaNfc);
      break;
    }
    case 'nfc-copia': copiaTag(); break;
    case 'nfc-cancella': {
      var uidC = S.nfc.tag.uid; // il tag mostrato adesso, non un altro avvicinato durante la conferma
      conferma(T('Vuoi cancellare il contenuto del tag?'), null, T('Cancella'), true).then(function (ok) {
        if (ok) attesaNfc(T('Avvicina il tag da cancellare'), Nativo.nfcScrivi([], uidC), T('Tag cancellato'));
      });
      break;
    }
    case 'nfc-blocca': {
      var uidB = S.nfc.tag.uid;
      conferma(T('Vuoi bloccare il tag?'), T('Il blocco non si può annullare: il tag non si potrà più scrivere né cancellare.'), T('Continua'), true).then(function (ok) {
        if (!ok) return;
        return conferma(T('Bloccare il tag per sempre?'), null, T('Blocca'), true);
      }).then(function (ok) {
        if (ok) attesaNfc(T('Avvicina il tag da bloccare'), Nativo.nfcBlocca(uidB), T('Tag bloccato'));
      });
      break;
    }
    case 'nfc-annulla': chiudiFoglio(); break;
    case 'rec-aggiungi': bozzaNfc.push({ tipo: 'uri', valore: '' }); ridisegnaEditor(); break;
    case 'rec-scrivi': {
      var recs = recordDaBozza();
      var vuoto = recs.some(function (r) { return (r.tipo === 'wifi' ? !r.ssid : r.tipo !== 'grezzo' && r.tipo !== 'contatto' && !r.valore); });
      if (vuoto) { scuoti(b); avviso(T('Contenuto mancante')); break; }
      if (S.scheda !== 'nfc') cambiaScheda('nfc');
      avviaNfc();
      attesaNfc(T('Avvicina il tag'), Nativo.nfcScrivi(recs), T('Tag scritto'));
      break;
    }
    case 'menu-storia':
      apriFoglio('<div class="menu-v"><button data-m="csv">' + I('tabella') + T('Esporta CSV') + '</button><button data-m="json">' + I('tabella') + T('Esporta JSON') + '</button><button data-m="svuota" class="pericolo">' + CESTINO + T('Cancella cronologia') + '</button></div>', function (f) {
        f.onclick = function (ev2) {
          var mb = ev2.target.closest('[data-m]');
          if (!mb) return;
          chiudiFoglio();
          if (mb.dataset.m === 'csv') esportaCsv(S.storia, 'imago-cronologia.csv');
          if (mb.dataset.m === 'json') esportaJson(S.storia, 'imago-cronologia.json');
          if (mb.dataset.m === 'svuota') setTimeout(function () {
            conferma(T('Vuoi cancellare tutta la cronologia?'), T('I preferiti restano.'), T('Cancella'), true, CESTINO).then(function (ok) {
              if (!ok) return;
              S.storia = S.storia.filter(function (x) { return x.preferito; });
              salvaStoria(); render(); avviso(T('Cronologia cancellata'));
            });
          }, 300);
        };
      });
      break;
  }
});

function statoFarmaci() {
  var p = Farmaci.info(), m = Farmaci.meta();
  if (p.tipo === 'online') return T('Servizio online (AEMPS)');
  if (!m || !m.scaricato) return T('Da scaricare');
  return [m.aggiornato ? T('Elenco del') + ' ' + dataIt(m.aggiornato) : '', m.confezioni ? m.confezioni.toLocaleString(LOCALE) + ' ' + T('confezioni') : m.farmaci.toLocaleString(LOCALE) + ' ' + T('farmaci')].filter(Boolean).join(' · ');
}
// Donazioni (versione GitHub). Per il Play Store va tolto o sostituito con le mance di Google Play, come in Sintonia.
var KOFI = 'https://ko-fi.com/perpetux';
function impostazioni() {
  apriFoglio('<h3>' + T('Impostazioni') + '</h3>' +
    '<div class="etichetta">' + T('Lingua') + '</div><div class="chips piccole">' + LINGUE.map(function (l) {
      return '<button class="chip' + (l[0] === LINGUA ? ' on' : '') + '" data-lingua="' + l[0] + '">' + l[1] + '</button>';
    }).join('') + '</div>' +
    Tema.riga() +
    '<div class="si"><span>' + T('Apri la fotocamera all\'avvio') + '</span><button class="interr' + (S.imp.scannerAvvio ? ' on' : '') + '" role="switch" aria-checked="' + (S.imp.scannerAvvio !== false && !!S.imp.scannerAvvio) + '" data-imp="scannerAvvio" aria-label="' + T('Apri la fotocamera all\'avvio') + '"></button></div>' +
    '<div class="si"><span>' + T('Suono alla lettura') + '</span><button class="interr' + (S.imp.suono ? ' on' : '') + '" role="switch" aria-checked="' + (S.imp.suono !== false && !!S.imp.suono) + '" data-imp="suono" aria-label="' + T('Suono alla lettura') + '"></button></div>' +
    '<div class="si"><span>' + T('Vibrazione alla lettura') + '</span><button class="interr' + (S.imp.vibra !== false ? ' on' : '') + '" role="switch" aria-checked="' + (S.imp.vibra !== false) + '" data-imp="vibra" aria-label="' + T('Vibrazione alla lettura') + '"></button></div>' +
    (S.imp.ignora.length ? '<div class="si"><span>' + T('Codici ignorati') + '</span><button class="btn" data-imp-azione="sblocca">' + S.imp.ignora.length + ' · ' + T('Azzera') + '</button></div>' : '') +
    '<div class="si"><span>' + T('Cerca i prodotti online') + '</span><button class="interr' + (S.imp.prodottiAuto ? ' on' : '') + '" role="switch" aria-checked="' + (S.imp.prodottiAuto !== false && !!S.imp.prodottiAuto) + '" data-imp="prodottiAuto" aria-label="' + T('Cerca i prodotti online') + '"></button></div>' +
    '<div class="etichetta">' + T('I miei allergeni') + '</div><div class="chips piccole">' + ALLERGENI_UE.map(function (a) {
      return '<button class="chip' + (S.imp.allergeni.indexOf(a) >= 0 ? ' on' : '') + '" data-allergene="' + a + '">' + h(nomeAllergene(a)) + '</button>';
    }).join('') + '</div>' +
    '<div class="etichetta">' + T('Farmaci') + '</div><div class="chips piccole">' + Farmaci.PAESI.map(function (x) {
      return '<button class="chip' + (Farmaci.paese() === x.id ? ' on' : '') + '" data-paese="' + x.id + '">' + h(x.nome) + '</button>';
    }).join('') + '</div>' +
    '<div class="si"><span><small class="sotto" id="farmaci-stato">' + h(statoFarmaci()) + '</small></span><button class="btn" data-imp-azione="farmaci"' + (Farmaci.info().tipo === 'online' ? ' hidden' : '') + '>' + T('Aggiorna') + '</button></div>' +
    '<div class="si" style="color:var(--ink2)"><span>' + T('Versione') + '</span><span>' + h(VERSIONE + (BUILD ? ' (' + BUILD + ')' : '')) + '</span></div>' +
    (Aggiorna.attivo() ? '<div class="si"><span>' + T('Aggiornamenti') + '</span><button class="btn" data-imp-azione="versione">' + I('aggiorna') + T('Cerca') + '</button></div>' : '') +
    '<div class="menu-v"><button data-url="https://github.com/perpetux/Imago">' + I('link') + T('Codice sorgente · GPL-3.0') + '</button>' +
    '<button data-url="' + KOFI + '">' + I('cuore') + T('Sostieni Imago su Ko-fi') + '</button></div>' +
    '<p style="color:var(--ink3);font-size:12px;font-weight:600;margin-top:10px">' + T('QR Code è un marchio registrato di DENSO WAVE INCORPORATED.') + '</p>', function (f) {
      f.onclick = function (ev) {
        var i = ev.target.closest('[data-imp]');
        if (i) { S.imp[i.dataset.imp] = !S.imp[i.dataset.imp]; salva('imago.imp', S.imp); i.classList.toggle('on', S.imp[i.dataset.imp]); i.setAttribute('aria-checked', S.imp[i.dataset.imp]); }
        var te = ev.target.closest('[data-tema-scelta]');
        if (te) { Tema.tocca(te.dataset.temaScelta); return; }
        var bl = ev.target.closest('[data-lingua]');
        if (bl && bl.dataset.lingua !== LINGUA) { cambiaLingua(bl.dataset.lingua); return; }
        var bp = ev.target.closest('[data-paese]');
        if (bp) {
          S.imp.paeseFarmaci = bp.dataset.paese; salva('imago.imp', S.imp);
          Array.prototype.forEach.call(document.querySelectorAll('#foglio [data-paese]'), function (x) { x.classList.toggle('on', x === bp); });
          var bt = document.querySelector('#foglio [data-imp-azione="farmaci"]');
          if (bt) bt.hidden = Farmaci.info().tipo === 'online';
          document.getElementById('farmaci-stato').textContent = statoFarmaci();
          C.ris = {};
          if (bt && Farmaci.info().tipo === 'file' && !Farmaci.presente()) bt.click();
        }
        var ba = ev.target.closest('[data-imp-azione="farmaci"]');
        if (ba && !ba.disabled) {
          ba.disabled = true; ba.textContent = '…';
          Farmaci.aggiorna(true).then(function (esito) {
            avviso(esito === 'aggiornato' ? T('Elenco dei farmaci aggiornato') : T('L\'elenco dei farmaci è già aggiornato'));
          }, function () { scuoti(ba); avviso(T('Nessuna connessione a Internet')); }).then(function () {
            ba.disabled = false; ba.textContent = T('Aggiorna');
            var st = document.getElementById('farmaci-stato'); if (st) st.textContent = statoFarmaci();
          });
        }
        var bv = ev.target.closest('[data-imp-azione="versione"]');
        if (bv && !bv.disabled) Aggiorna.cerca(bv);
        if (ev.target.closest('[data-imp-azione="sblocca"]')) { S.imp.ignora = []; salva('imago.imp', S.imp); ev.target.closest('.si').remove(); avviso(T('Nessun codice ignorato')); }
        var al = ev.target.closest('[data-allergene]');
        if (al) {
          var k = S.imp.allergeni.indexOf(al.dataset.allergene);
          if (k >= 0) S.imp.allergeni.splice(k, 1); else S.imp.allergeni.push(al.dataset.allergene);
          salva('imago.imp', S.imp); al.classList.toggle('on', k < 0);
        }
        var u = ev.target.closest('[data-url]');
        if (u) Nativo.apri(u.dataset.url);
      };
    });
}

// ---------- avvio ----------
Tema.avvia();
render();
Archivio.caricaStoria().then(function (l) {
  // le voci aggiunte prima che la cronologia fosse pronta restano in testa
  var nuove = S.storia.filter(function (e) { return !l.some(function (x) { return x.id === e.id; }); });
  S.storia = nuove.concat(l);
  storiaPronta = true;
  if (nuove.length) salvaStoria();
  if (!pile.length && (S.scheda === 'storia' || S.scheda === 'scan')) render(); // senza disturbare un foglio o una pagina aperti
});
if (Nativo.nativo && S.imp.scannerAvvio) setTimeout(function () { scansiona(false); }, 250);
