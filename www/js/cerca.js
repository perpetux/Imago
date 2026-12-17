// Imago — sezione Cerca: alimenti, cosmetici, cibo per animali (Open Food Facts e simili), farmaci del Paese scelto
// (farmaci.js), libri (Open Library). Per nome, codice a barre (EAN/GTIN/ISBN) o codice del farmaco (AIC, CIP, NDC, CN).
'use strict';

var CATEGORIE = [
  ['tutto', T('Tutto')], ['alimenti', T('Alimenti')], ['cosmetici', T('Cosmetici')], ['animali', T('Animali')], ['farmaci', T('Farmaci')], ['libri', T('Libri')]
];
var FONTE_CAT = { alimenti: FONTI_OFF[0], cosmetici: FONTI_OFF[1], animali: FONTI_OFF[2] };
var C = { q: '', cat: 'tutto', ris: {}, giro: 0 };

function dataIt(iso) {
  var d = new Date(iso);
  return isNaN(d) ? '' : String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear();
}

// ---------- vista ----------
function vistaCerca() {
  return '<div class="testa"><h1>' + T('Cerca') + '</h1></div>' +
    '<form class="cerca" id="f-cerca">' + I('cerca') + '<input id="q-cerca" type="search" enterkeyhint="search" autocomplete="off" placeholder="' + T('Nome, codice a barre o AIC') + '" value="' + h(C.q) + '">' +
    (C.q ? '<button type="button" class="tb" style="width:36px;height:36px" data-a="cerca-pulisci" aria-label="' + T('Cancella') + '">' + I('chiudi') + '</button>' : '') + '</form>' +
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
    var nome = { farmaci: T('Farmaci'), alimenti: T('Alimenti'), cosmetici: T('Cosmetici'), animali: T('Animali'), libri: T('Libri') }[k];
    var n = r.stato === 'ok' ? ' · ' + r.l.length + (r.altri ? '+' : '') : '';
    h1 += '<div class="etichetta">' + nome + n + '</div>';
    if (r.stato === 'carica') { h1 += '<div class="righe"><div class="riga"><div class="carica"></div><span class="t"><small>' + h(r.fonte || '') + '</small></span></div></div>'; return; }
    if (r.stato === 'manca') { h1 += bloccoScaricaFarmaci(); return; }
    if (r.stato === 'errore') { h1 += '<div class="avviso">' + I('avviso') + '<span>' + h(r.msg) + '</span></div>'; return; }
    if (!r.l.length) { h1 += '<div class="vuoto" style="padding:10px 0">' + T('Nessun risultato') + '</div>'; return; }
    h1 += '<div class="righe">' + r.l.map(rigaRisultato(k)).join('') + '</div>';
    if (k === 'farmaci') h1 += '<div class="prod-fonte"><span>' + h(fonteFarmaci()) + '</span></div>';
    else if (r.fonte) h1 += '<div class="prod-fonte"><span>' + h(r.fonte) + '</span></div>';
  });
  return h1;
}

function rigaRisultato(k) {
  return function (x) {
    if (k === 'farmaci') return '<button class="riga" data-farmaco="' + h(x.id) + '"><span class="q">' + I('barre') + '</span>' +
      '<span class="t"><b>' + h(x.nome) + '</b><small>' + h([x.principi, x.ditta].filter(Boolean).join(' · ')) + '</small></span>' + (x.n ? '<small class="n-conf">' + x.n + '</small>' : '') + '</button>';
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
  var url = fonte[0] + '/cgi/search.pl?search_terms=' + encodeURIComponent(q) + '&search_simple=1&action=process&json=1&page_size=20&lc=' + LINGUA +
    '&fields=code,product_name,product_name_' + LINGUA + ',brands,quantity,image_front_small_url,nutriscore_grade';
  return fetch(url).then(function (r) {
    if (r.status === 429) throw new Error(T('Troppe ricerche: riprova tra un minuto'));
    if (!r.ok) throw new Error(T('Ricerca non riuscita') + ' (' + r.status + ')');
    return r.json();
  }).then(function (j) {
    var l = (j.products || []).filter(function (p) { return p.code && (p['product_name_' + LINGUA] || p.product_name); }).map(function (p) {
      return { codice: p.code, nome: p['product_name_' + LINGUA] || p.product_name, marca: String(p.brands || '').split(',')[0].trim(), quantita: p.quantity || '', img: p.image_front_small_url || '', ns: String(p.nutriscore_grade || '').toLowerCase() };
    });
    return { l: l, altri: (j.count || 0) > l.length };
  });
}
function cercaLibri(q) {
  return fetch('https://openlibrary.org/search.json?limit=15&fields=key,title,author_name,first_publish_year,cover_i&q=' + encodeURIComponent(q)).then(function (r) {
    if (!r.ok) throw new Error(T('Ricerca non riuscita') + ' (' + r.status + ')');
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
  // codici: prima l'elenco dei farmaci del Paese (AIC, CIP, NDC, CN, GTIN), poi prodotti e libri
  if (/^A?\d{6,14}$/i.test(sq) || /^\d{4,5}-\d{3,4}-\d{1,2}$/.test(sq)) {
    if (/^97[89]\d{10}$/.test(sq)) { apriLibroIsbn(sq); return; }
    C.ris = { farmaci: { stato: 'carica', fonte: Farmaci.info().nome } }; aggiornaRisultati();
    Farmaci.perCodice(sq).then(function (s) { return s; }, function () { return null; }).then(function (s) {
      if (giro !== C.giro) return;
      if (s) { C.ris = {}; aggiornaRisultati(); apriFarmaco(s); return; }
      if (/^(\d{8}|\d{12,14})$/.test(sq)) { C.ris = {}; aggiornaRisultati(); apriProdottoCodice(sq); return; }
      C.ris = { farmaci: Farmaci.presente() ? { stato: 'ok', l: [] } : { stato: 'manca' } }; aggiornaRisultati();
    });
    return;
  }
  var cat = C.cat === 'tutto' ? ['farmaci', 'alimenti', 'cosmetici', 'animali', 'libri'] : [C.cat];
  C.ris = {};
  cat.forEach(function (k) { C.ris[k] = { stato: 'carica', fonte: k === 'farmaci' ? Farmaci.info().nome : k === 'libri' ? 'Open Library' : FONTE_CAT[k][1] }; });
  aggiornaRisultati();
  cat.forEach(function (k) {
    var p = k === 'farmaci' ? Farmaci.cerca(q).then(function (l) { return { l: l }; }) : k === 'libri' ? cercaLibri(q) : cercaTestoOff(FONTE_CAT[k], q);
    p.then(function (r) {
      if (giro !== C.giro) return;
      C.ris[k] = { stato: 'ok', l: r.l, altri: r.altri, fonte: C.ris[k].fonte };
      aggiornaRisultati();
    }, function (e) {
      if (giro !== C.giro) return;
      if (e && e.code === 'manca') { C.ris[k] = { stato: 'manca' }; aggiornaRisultati(); return; }
      C.ris[k] = { stato: 'errore', msg: e && e.message && !/fetch|network|Failed/i.test(e.message) ? e.message : T('Nessuna connessione a Internet') };
      aggiornaRisultati();
    });
  });
}
function fonteFarmaci() {
  var p = Farmaci.info(), m = Farmaci.meta();
  if (p.tipo === 'online') return p.nome + ' · AEMPS, CIMA';
  return p.nome + (m && m.fonte ? ' · ' + m.fonte + ' · ' + m.licenza : '') + (m && m.aggiornato ? ' · ' + dataIt(m.aggiornato) : '');
}
function bloccoScaricaFarmaci() {
  return '<div class="scheda-prodotto"><div><b>' + h(Farmaci.info().nome) + '</b><small>' + T('Elenco dei farmaci') + '</small></div>' +
    '<button class="btn acc" style="margin-left:auto" data-a="farmaci-scarica">' + I('salva') + T('Scarica') + '</button></div>';
}
function scaricaFarmaci(bottone) {
  if (bottone) { bottone.disabled = true; bottone.innerHTML = '<span class="carica" style="width:18px;height:18px;border-width:2px"></span>'; }
  return Farmaci.aggiorna(true).then(function () {
    avviso(T('Elenco dei farmaci scaricato'));
    if (C.q.trim()) eseguiRicerca(); else aggiornaRisultati();
  }, function () { avviso(T('Nessuna connessione a Internet')); if (bottone) { bottone.disabled = false; bottone.innerHTML = I('salva') + T('Scarica'); } });
}

// ---------- pagine ----------
function testaPagina(titolo, extra) {
  return '<div class="testa"><button class="tb indietro" data-a="indietro" aria-label="' + T('Indietro') + '">' + I('indietro') + '</button><h2>' + h(titolo || '') + '</h2>' + (extra || '') + '</div>';
}

function htmlFarmaco(s) {
  var h1 = '<div class="farm">';
  h1 += '<div class="prod-testa"><span class="prod-noimg" style="color:var(--acc)">' + I('barre') + '</span><div><b>' + h(s.nome) + '</b><small>' + h(s.confezione) + '</small></div></div>';
  if (s.stato !== 'autorizzata') h1 += '<div class="avviso">' + I('avviso') + '<span>' + (s.confezione ? T('Confezione') : T('Farmaco')) + ' ' + h(T(s.stato)) + '</span></div>';
  h1 += '<div class="campi" style="margin-top:10px">' +
    [[s.etichetta || 'Codice', s.mostrato, 1], [T('Titolare'), s.ditta], [T('Forma'), s.forma], [T('Principi attivi'), s.principi], ['ATC', s.atc, 1], [T('Fornitura'), s.fornitura]]
      .filter(function (r) { return r[1]; }).map(function (r) {
        return '<div class="campo"><span>' + h(r[0]) + '</span><b class="' + (r[2] ? 'mono' : '') + '">' + h(r[1]) + '</b></div>';
      }).join('') + '</div>';
  var tasti = [];
  if (s.link.fi) tasti.push('<button class="btn" data-url="' + h(s.link.fi) + '">' + I('libro') + T('Foglio illustrativo') + '</button>');
  if (s.link.rcp) tasti.push('<button class="btn" data-url="' + h(s.link.rcp) + '">' + I('tabella') + (s.paese === 'ES' ? 'Ficha técnica' : 'RCP') + '</button>');
  if (s.link.scheda) tasti.push('<button class="btn" data-url="' + h(s.link.scheda) + '">' + I('link') + T('Scheda ufficiale') + '</button>');
  if (s.code32) tasti.push('<button class="btn acc" data-code32="' + h(s.code32) + '">' + I('crea') + T('Crea Code 32') + '</button>');
  if (s.codice) tasti.push('<button class="btn" data-copia="' + h(s.codice) + '">' + I('copia') + T('Copia') + ' ' + h(s.etichetta || T('codice')) + '</button>');
  if (tasti.length) h1 += '<div class="griglia">' + tasti.join('') + '</div>';
  if (s.altre.length) h1 += '<div class="etichetta">' + T('Altre confezioni') + ' · ' + s.altre.length + '</div><div class="righe">' + s.altre.map(function (x) {
    return '<button class="riga lunga" data-codfarm="' + h(x.codice) + '"><span class="t"><b>' + h(x.descr) + '</b><small class="mono">' + h(x.mostrato) + '</small></span></button>';
  }).join('') + '</div>';
  h1 += '<div class="prod-fonte"><span>' + h([s.fonte, s.licenza, s.aggiornato ? dataIt(s.aggiornato) : ''].filter(Boolean).join(' · ')) + '</span></div>';
  return h1 + '</div>';
}

function apriFarmaco(s) {
  apriPagina(testaPagina(T('Farmaco')) + htmlFarmaco(s), function (p) { p._farmaco = s; });
}
function apriConfezioni(id, nome) {
  Farmaci.confezioni(id).then(function (l) {
    if (l.length === 1) return apriFarmaco(l[0]);
    apriPagina(testaPagina(nome) + '<div class="etichetta">' + T('Confezioni') + ' · ' + l.length + '</div><div class="righe">' + l.map(function (s) {
      return '<button class="riga lunga" data-codfarm="' + h(s.codice) + '"><span class="t"><b>' + h(s.confezione) + '</b><small>' + h(s.mostrato + ' · ' + T(s.stato)) + '</small></span></button>';
    }).join('') + '</div>');
  }, function () { avviso(T('Nessuna connessione a Internet')); });
}
function apriProdottoCodice(codice) {
  apriPagina(testaPagina(T('Prodotto'), '<button class="tb" data-a="prodotto-salva" aria-label="' + T('Preferito') + '">' + I('stella') + '</button>') +
    '<div id="esito-ricerca"><div class="scheda-prodotto"><div class="carica"></div><div><small>Open Food Facts…</small></div></div></div>', function (p) { p._codice = codice; p._off = null; });
  cercaOff(codice).then(function (x) {
    var p = $('#pagina');
    if (p._codice !== codice) return;
    if (!x) return mostraEsito('<div class="scheda-prodotto"><div><b>' + T('Prodotto non trovato') + '</b><small>' + h(codice) + '</small></div><button class="btn" style="margin-left:auto" data-web="' + h(codice) + '">' + T('Cerca nel web') + '</button></div>');
    p._off = x;
    mostraEsito(htmlProdotto(x, S.imp.allergeni));
  }, function () { mostraEsito('<div class="avviso">' + I('avviso') + '<span>' + T('Nessuna connessione a Internet') + '</span></div>'); });
}
function apriLibroIsbn(isbn) {
  apriPagina(testaPagina(T('Libro')) + '<div class="campi"><div class="campo"><span>ISBN</span><b class="mono">' + h(isbn) + '</b></div></div><div id="esito-ricerca"></div>');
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
  if (C.cat === 'farmaci' && Farmaci.info().tipo === 'file' && C.q.trim().length >= 3 && !/^A?\d+$/i.test(C.q.trim())) { clearTimeout(tFarmaci); tFarmaci = setTimeout(eseguiRicerca, 250); }
});
document.addEventListener('click', function (ev) {
  var t = ev.target;
  var c = t.closest('[data-cat]');
  if (c) { C.cat = c.dataset.cat; $$('#vista [data-cat]').forEach(function (b) { b.classList.toggle('on', b === c); }); if (C.q.trim()) eseguiRicerca(); else { C.ris = {}; aggiornaRisultati(); } return; }
  if (t.closest('[data-a="cerca-pulisci"]')) { C.q = ''; C.ris = {}; C.giro++; render(); var q = $('#q-cerca'); if (q) q.focus(); return; }
  var f = t.closest('[data-farmaco]');
  if (f) { apriConfezioni(f.dataset.farmaco, f.querySelector('b').textContent); return; }
  if (t.closest('[data-a="farmaci-scarica"]')) { scaricaFarmaci(t.closest('[data-a="farmaci-scarica"]')); return; }
  var sp = t.closest('[data-scarica-paese]');
  if (sp) {
    sp.disabled = true; sp.innerHTML = '<span class="carica" style="width:18px;height:18px;border-width:2px"></span>';
    Farmaci.aggiorna(true, sp.dataset.scaricaPaese).then(function () { var v = $('#pagina')._voce; if (v) apriVoce(v.id); }, function () { avviso(T('Nessuna connessione a Internet')); sp.disabled = false; sp.innerHTML = I('salva') + T('Scarica'); });
    return;
  }
  var a = t.closest('[data-codfarm]');
  if (a) { Farmaci.perCodice(a.dataset.codfarm).then(function (s) { if (s) { if (pile[pile.length - 1] === 'pagina') { $('#pagina').innerHTML = testaPagina(T('Farmaco')) + htmlFarmaco(s); $('#pagina')._farmaco = s; $('#pagina').scrollTop = 0; } else apriFarmaco(s); } }); return; }
  var pr = t.closest('[data-prodotto]');
  if (pr) { apriProdottoCodice(pr.dataset.prodotto); return; }
  var c32 = t.closest('[data-code32]');
  if (c32) { creaCode32(c32.dataset.code32); return; }
  var cp = t.closest('[data-copia]');
  if (cp) { Nativo.copia(cp.dataset.copia).then(function () { avviso(T('Copiato negli appunti')); }); return; }
  if (t.closest('[data-a="prodotto-salva"]')) {
    var p = $('#pagina');
    if (!p._off) return;
    var e = aggiungiLetto({ formato: /^\d{8}$/.test(p._codice) ? 'EAN-8' : 'EAN-13', testo: p._codice });
    e.origine = 'cercato'; e.preferito = true; e.off = p._off; salvaStoria();
    var b = t.closest('[data-a="prodotto-salva"]'); b.classList.add('on'); b.innerHTML = I('stella-piena');
    avviso(T('Aggiunto ai preferiti'));
  }
});
// i link dei risultati dei libri e delle schede (fuori dalle pagine)
document.addEventListener('click', function (ev) {
  var u = ev.target.closest('#vista [data-url]');
  if (u) Nativo.apri(u.dataset.url);
});

// elenco dei farmaci del Paese: scaricato la prima volta, poi controllato al massimo una volta a settimana
setTimeout(function () { if (!(navigator.connection && navigator.connection.saveData)) Farmaci.aggiorna(false).catch(function () { }); }, 12000);
