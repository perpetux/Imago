// Imago — sezione Cerca: alimenti, cosmetici, cibo per animali (Open Food Facts e simili), farmaci (elenco AIFA sul
// telefono), libri (Open Library). Per nome, codice a barre (EAN/GTIN/ISBN) o codice AIC.
'use strict';

var CATEGORIE = [
  ['tutto', 'Tutto'], ['alimenti', 'Alimenti'], ['cosmetici', 'Cosmetici'], ['animali', 'Animali'], ['farmaci', 'Farmaci'], ['libri', 'Libri']
];
var FONTE_CAT = { alimenti: FONTI_OFF[0], cosmetici: FONTI_OFF[1], animali: FONTI_OFF[2] };
var C = { q: '', cat: 'tutto', ris: {}, giro: 0 };

function dataIt(iso) {
  var d = new Date(iso);
  return isNaN(d) ? '' : String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear();
}

// ---------- vista ----------
function vistaCerca() {
  return '<div class="testa"><h1>Cerca</h1></div>' +
    '<form class="cerca" id="f-cerca">' + I('cerca') + '<input id="q-cerca" type="search" enterkeyhint="search" autocomplete="off" placeholder="Nome, codice a barre o AIC" value="' + h(C.q) + '">' +
    (C.q ? '<button type="button" class="tb" style="width:36px;height:36px" data-a="cerca-pulisci" aria-label="Cancella">' + I('chiudi') + '</button>' : '') + '</form>' +
    '<div class="chips piccole" style="margin-bottom:6px">' + CATEGORIE.map(function (c) {
      return '<button class="chip' + (C.cat === c[0] ? ' on' : '') + '" data-cat="' + c[0] + '">' + c[1] + '</button>';
    }).join('') + '</div>' +
    '<div id="ris-cerca">' + htmlRisultati() + '</div>';
}

function htmlRisultati() {
  var sez = Object.keys(C.ris);
  if (!sez.length) return '';
  var h1 = '';
  var ordine = ['farmaci', 'alimenti', 'cosmetici', 'animali', 'libri'];
  ordine.forEach(function (k) {
    var r = C.ris[k];
    if (!r) return;
    var nome = { farmaci: 'Farmaci', alimenti: 'Alimenti', cosmetici: 'Cosmetici', animali: 'Animali', libri: 'Libri' }[k];
    var n = r.stato === 'ok' ? ' · ' + r.l.length + (r.altri ? '+' : '') : '';
    h1 += '<div class="etichetta">' + nome + n + '</div>';
    if (r.stato === 'carica') { h1 += '<div class="righe"><div class="riga"><div class="carica"></div><span class="t"><small>' + h(r.fonte || '') + '</small></span></div></div>'; return; }
    if (r.stato === 'errore') { h1 += '<div class="avviso">' + I('avviso') + '<span>' + h(r.msg) + '</span></div>'; return; }
    if (!r.l.length) { h1 += '<div class="vuoto" style="padding:10px 0">Nessun risultato</div>'; return; }
    h1 += '<div class="righe">' + r.l.map(rigaRisultato(k)).join('') + '</div>';
    if (k === 'farmaci') { var m = Aifa.meta(); if (m) h1 += '<div class="prod-fonte"><span>AIFA · CC BY 4.0' + (m.aggiornato ? ' · elenco del ' + dataIt(m.aggiornato) : '') + '</span></div>'; }
    else if (r.fonte) h1 += '<div class="prod-fonte"><span>' + h(r.fonte) + '</span></div>';
  });
  return h1;
}

function rigaRisultato(k) {
  return function (x) {
    if (k === 'farmaci') return '<button class="riga" data-farmaco="' + h(x.codFarmaco) + '" data-primo="' + h(x.primo) + '" data-n="' + x.confezioni + '"><span class="q">' + I('barre') + '</span>' +
      '<span class="t"><b>' + h(x.nome) + '</b><small>' + h([x.principi, x.ditta].filter(Boolean).join(' · ')) + '</small></span><small class="n-conf">' + x.confezioni + '</small></button>';
    if (k === 'libri') return '<button class="riga" data-url="' + h(x.url) + '"><span class="q">' + (x.img ? '<img src="' + h(x.img) + '" alt="" style="width:40px;height:40px;border-radius:12px;object-fit:cover">' : I('libro')) + '</span>' +
      '<span class="t"><b>' + h(x.titolo) + '</b><small>' + h([x.autori, x.anno].filter(Boolean).join(' · ')) + '</small></span></button>';
    var ns = COL_LIV[x.ns] ? '<i class="ns-mini" style="background:' + COL_LIV[x.ns] + '">' + x.ns.toUpperCase() + '</i>' : '';
    return '<button class="riga" data-prodotto="' + h(x.codice) + '"><span class="q">' + (x.img ? '<img src="' + h(x.img) + '" alt="" style="width:40px;height:40px;border-radius:12px;object-fit:contain;background:#fff">' : I('carrello')) + '</span>' +
      '<span class="t"><b>' + h(x.nome) + '</b><small>' + h([x.marca, x.quantita].filter(Boolean).join(' · ')) + '</small></span>' + ns + '</button>';
  };
}
function aggiornaRisultati() { var x = $('#ris-cerca'); if (x && S.scheda === 'cerca') x.innerHTML = htmlRisultati(); }

// ---------- ricerca ----------
function cercaTestoOff(fonte, q) {
  var url = fonte[0] + '/cgi/search.pl?search_terms=' + encodeURIComponent(q) + '&search_simple=1&action=process&json=1&page_size=20&lc=it' +
    '&fields=code,product_name,product_name_it,brands,quantity,image_front_small_url,nutriscore_grade';
  return fetch(url).then(function (r) {
    if (r.status === 429) throw new Error('Troppe ricerche: riprova tra un minuto');
    if (!r.ok) throw new Error('Ricerca non riuscita (' + r.status + ')');
    return r.json();
  }).then(function (j) {
    var l = (j.products || []).filter(function (p) { return p.code && (p.product_name_it || p.product_name); }).map(function (p) {
      return { codice: p.code, nome: p.product_name_it || p.product_name, marca: String(p.brands || '').split(',')[0].trim(), quantita: p.quantity || '', img: p.image_front_small_url || '', ns: String(p.nutriscore_grade || '').toLowerCase() };
    });
    return { l: l, altri: (j.count || 0) > l.length };
  });
}
function cercaLibri(q) {
  return fetch('https://openlibrary.org/search.json?limit=15&fields=key,title,author_name,first_publish_year,cover_i&q=' + encodeURIComponent(q)).then(function (r) {
    if (!r.ok) throw new Error('Ricerca non riuscita (' + r.status + ')');
    return r.json();
  }).then(function (j) {
    return { l: (j.docs || []).map(function (d) {
      return { titolo: d.title, autori: (d.author_name || []).slice(0, 2).join(', '), anno: d.first_publish_year || '', url: 'https://openlibrary.org' + d.key, img: d.cover_i ? 'https://covers.openlibrary.org/b/id/' + d.cover_i + '-S.jpg' : '' };
    }), altri: (j.numFound || 0) > 15 };
  });
}

function eseguiRicerca() {
  var q = C.q.trim();
  if (!q) { C.ris = {}; aggiornaRisultati(); return; }
  var giro = ++C.giro;
  var sq = q.replace(/\s/g, '');
  // codici: AIC (9 cifre, anche con la A), poi codici a barre di prodotti e libri
  if (/^A?\d{9}$/i.test(sq) && C.cat !== 'libri') {
    Aifa.perAic(sq).then(function (s) {
      if (giro !== C.giro) return;
      if (s) apriFarmaco(s);
      else { C.ris = { farmaci: { stato: 'ok', l: [] } }; aggiornaRisultati(); }
    }, errFarmaci(giro));
    return;
  }
  if (/^(\d{8}|\d{12,14})$/.test(sq)) {
    if (/^97[89]\d{10}$/.test(sq)) { apriLibroIsbn(sq); return; }
    apriProdottoCodice(sq);
    return;
  }
  var cat = C.cat === 'tutto' ? ['farmaci', 'alimenti', 'cosmetici', 'animali', 'libri'] : [C.cat];
  C.ris = {};
  cat.forEach(function (k) { C.ris[k] = { stato: 'carica', fonte: k === 'farmaci' ? 'AIFA' : k === 'libri' ? 'Open Library' : FONTE_CAT[k][1] }; });
  aggiornaRisultati();
  cat.forEach(function (k) {
    var p = k === 'farmaci' ? Aifa.cerca(q).then(function (l) { return { l: l }; }) : k === 'libri' ? cercaLibri(q) : cercaTestoOff(FONTE_CAT[k], q);
    p.then(function (r) {
      if (giro !== C.giro) return;
      C.ris[k] = { stato: 'ok', l: r.l, altri: r.altri, fonte: C.ris[k].fonte };
      aggiornaRisultati();
    }, function (e) {
      if (giro !== C.giro) return;
      C.ris[k] = { stato: 'errore', msg: e && e.message && !/fetch|network|Failed/i.test(e.message) ? e.message : 'Nessuna connessione a Internet' };
      aggiornaRisultati();
    });
  });
}
function errFarmaci(giro) {
  return function (e) { if (giro !== C.giro) return; C.ris = { farmaci: { stato: 'errore', msg: (e && e.message) || 'Elenco dei farmaci non disponibile' } }; aggiornaRisultati(); };
}

// ---------- pagine ----------
function testaPagina(titolo, extra) {
  return '<div class="testa"><button class="tb indietro" data-a="indietro" aria-label="Indietro">' + I('indietro') + '</button><h2>' + h(titolo || '') + '</h2>' + (extra || '') + '</div>';
}

function htmlFarmaco(s) {
  var h1 = '<div class="farm">';
  h1 += '<div class="prod-testa"><span class="prod-noimg" style="color:var(--acc)">' + I('barre') + '</span><div><b>' + h(s.nome) + '</b><small>' + h(s.confezione) + '</small></div></div>';
  if (s.stato !== 'Autorizzata') h1 += '<div class="avviso">' + I('avviso') + '<span>Confezione ' + h(s.stato.toLowerCase()) + '</span></div>';
  h1 += '<div class="campi" style="margin-top:10px">' +
    [['Codice AIC', 'A' + s.aic, 1], ['Titolare', s.ditta], ['Forma', s.forma], ['Principi attivi', s.principi], ['ATC', s.atc, 1], ['Fornitura', s.fornitura], ['Stato', s.stato]]
      .filter(function (r) { return r[1]; }).map(function (r) {
        return '<div class="campo"><span>' + h(r[0]) + '</span><b class="' + (r[2] ? 'mono' : '') + '">' + h(r[1]) + '</b></div>';
      }).join('') + '</div>';
  h1 += '<div class="griglia"><button class="btn" data-url="' + h(s.fi) + '">' + I('libro') + 'Foglio illustrativo</button>' +
    '<button class="btn" data-url="' + h(s.rcp) + '">' + I('tabella') + 'RCP</button>' +
    '<button class="btn acc" data-code32="' + h(s.aic) + '">' + I('crea') + 'Crea Code 32</button>' +
    '<button class="btn" data-copia="' + h(s.aic) + '">' + I('copia') + 'Copia AIC</button></div>';
  if (s.altre.length) h1 += '<div class="etichetta">Altre confezioni · ' + s.altre.length + '</div><div class="righe">' + s.altre.map(function (x) {
    return '<button class="riga lunga" data-aic="' + h(x.aic) + '"><span class="t"><b>' + h(x.descr) + '</b><small class="mono">A' + h(x.aic) + '</small></span></button>';
  }).join('') + '</div>';
  var m = Aifa.meta();
  h1 += '<div class="prod-fonte"><span>AIFA · CC BY 4.0' + (m && m.aggiornato ? ' · elenco del ' + dataIt(m.aggiornato) : '') + '</span></div>';
  return h1 + '</div>';
}

function apriFarmaco(s) {
  apriPagina(testaPagina('Farmaco') + htmlFarmaco(s), function (p) { p._farmaco = s; });
}
function apriConfezioni(cod, nome) {
  Aifa.confezioni(cod).then(function (l) {
    if (l.length === 1) return apriFarmaco(l[0]);
    apriPagina(testaPagina(nome) + '<div class="etichetta">Confezioni · ' + l.length + '</div><div class="righe">' + l.map(function (s) {
      return '<button class="riga lunga" data-aic="' + h(s.aic) + '"><span class="t"><b>' + h(s.confezione) + '</b><small>' + h('A' + s.aic + ' · ' + s.stato) + '</small></span></button>';
    }).join('') + '</div>');
  });
}

function apriProdottoCodice(codice) {
  apriPagina(testaPagina('Prodotto', '<button class="tb" data-a="prodotto-salva" aria-label="Preferito">' + I('stella') + '</button>') +
    '<div id="esito-ricerca"><div class="scheda-prodotto"><div class="carica"></div><div><small>Open Food Facts…</small></div></div></div>', function (p) { p._codice = codice; p._off = null; });
  cercaOff(codice).then(function (x) {
    var p = $('#pagina');
    if (p._codice !== codice) return;
    if (!x) return mostraEsito('<div class="scheda-prodotto"><div><b>Prodotto non trovato</b><small>' + h(codice) + '</small></div><button class="btn" style="margin-left:auto" data-web="' + h(codice) + '">Cerca nel web</button></div>');
    p._off = x;
    mostraEsito(htmlProdotto(x, S.imp.allergeni));
  }, function () { mostraEsito('<div class="avviso">' + I('avviso') + '<span>Nessuna connessione a Internet</span></div>'); });
}
function apriLibroIsbn(isbn) {
  apriPagina(testaPagina('Libro') + '<div class="campi"><div class="campo"><span>ISBN</span><b class="mono">' + h(isbn) + '</b></div></div><div id="esito-ricerca"></div>');
  cercaLibro(isbn);
}

/** Dalla scheda alla sezione Crea, con il Code 32 già pronto. */
function creaCode32(aic) {
  S.crea.modello = 'barcode';
  S.crea.dati.barcode = { valore: aic };
  S.crea.simbolo.barcode = 'code32';
  salva('imago.crea', S.crea);
  var n = pile.length;
  pile.length = 0;
  if (n) history.go(-n);
  $('#pagina').classList.remove('on');
  cambiaScheda('crea');
}

// ---------- eventi ----------
var tFarmaci;
document.addEventListener('submit', function (ev) {
  if (ev.target.id !== 'f-cerca') return;
  ev.preventDefault();
  var q = $('#q-cerca'); C.q = q.value; q.blur();
  eseguiRicerca();
});
document.addEventListener('input', function (ev) {
  if (ev.target.id !== 'q-cerca') return;
  C.q = ev.target.value;
  // i farmaci sono sul telefono: si cercano mentre si scrive
  if (C.cat === 'farmaci' && C.q.trim().length >= 3 && !/^A?\d+$/i.test(C.q.trim())) { clearTimeout(tFarmaci); tFarmaci = setTimeout(eseguiRicerca, 250); }
});
document.addEventListener('click', function (ev) {
  var t = ev.target;
  var c = t.closest('[data-cat]');
  if (c) { C.cat = c.dataset.cat; $$('#vista [data-cat]').forEach(function (b) { b.classList.toggle('on', b === c); }); if (C.q.trim()) eseguiRicerca(); else { C.ris = {}; aggiornaRisultati(); } return; }
  if (t.closest('[data-a="cerca-pulisci"]')) { C.q = ''; C.ris = {}; C.giro++; render(); var q = $('#q-cerca'); if (q) q.focus(); return; }
  var f = t.closest('[data-farmaco]');
  if (f) { if (+f.dataset.n === 1) Aifa.perAic(f.dataset.primo).then(function (s) { if (s) apriFarmaco(s); }); else apriConfezioni(f.dataset.farmaco, f.querySelector('b').textContent); return; }
  var a = t.closest('[data-aic]');
  if (a) { Aifa.perAic(a.dataset.aic).then(function (s) { if (s) { if (pile[pile.length - 1] === 'pagina') { $('#pagina').innerHTML = testaPagina('Farmaco') + htmlFarmaco(s); $('#pagina')._farmaco = s; $('#pagina').scrollTop = 0; } else apriFarmaco(s); } }); return; }
  var pr = t.closest('[data-prodotto]');
  if (pr) { apriProdottoCodice(pr.dataset.prodotto); return; }
  var c32 = t.closest('[data-code32]');
  if (c32) { creaCode32(c32.dataset.code32); return; }
  var cp = t.closest('[data-copia]');
  if (cp) { Nativo.copia(cp.dataset.copia).then(function () { avviso('Copiato negli appunti'); }); return; }
  if (t.closest('[data-a="prodotto-salva"]')) {
    var p = $('#pagina');
    if (!p._off) return;
    var e = aggiungiLetto({ formato: /^\d{8}$/.test(p._codice) ? 'EAN-8' : 'EAN-13', testo: p._codice });
    e.origine = 'cercato'; e.preferito = true; e.off = p._off; salvaStoria();
    var b = t.closest('[data-a="prodotto-salva"]'); b.classList.add('on'); b.innerHTML = I('stella-piena');
    avviso('Aggiunto ai preferiti');
  }
});
// i link dei risultati dei libri e delle schede (fuori dalle pagine)
document.addEventListener('click', function (ev) {
  var u = ev.target.closest('#vista [data-url]');
  if (u) Nativo.apri(u.dataset.url);
});

// controllo dell'elenco AIFA: al massimo una volta a settimana, poco dopo l'avvio
setTimeout(function () { Aifa.aggiorna(false).catch(function () { }); }, 12000);
