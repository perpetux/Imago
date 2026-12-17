// Imago — cosa c'è dietro un codice a barre o un ISBN. Ordine: prodotti (Open Food Facts e simili, prodotto.js),
// musica (MusicBrainz: CD e vinili), altri prodotti e film (UPCitemdb, gratis fino a 100 ricerche al giorno), libri (Open Library).
// Tutte fonti gratuite e senza chiave.
'use strict';


function getJsonCodici(url) {
  // MusicBrainz chiede di presentarsi (nel telefono la richiesta passa dal lato nativo, che manda questa intestazione)
  return fetch(url, { headers: { 'User-Agent': 'Imago/' + (window.VERSIONE || '0') + ' ( https://github.com/perpetux/Imago )' } }).then(function (r) {
    if (r.status === 429) throw Object.assign(new Error('limite'), { code: 'limite' });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  });
}

/** CD, vinili e altre uscite musicali: MusicBrainz (CC0), copertina dal Cover Art Archive. */
function cercaMusica(codice) {
  return getJsonCodici('https://musicbrainz.org/ws/2/release/?fmt=json&limit=5&query=barcode:' + encodeURIComponent(codice)).then(function (j) {
    var r = ((j && j.releases) || []).filter(function (x) { return x.barcode === codice || (x.barcode || '').replace(/^0+/, '') === codice.replace(/^0+/, ''); })[0];
    if (!r) return null;
    var media = r.media || [];
    return {
      tipo: 'musica', fonte: 'MusicBrainz', url: 'https://musicbrainz.org/release/' + r.id,
      titolo: r.title, sotto: (r['artist-credit'] || []).map(function (a) { return (a.name || (a.artist || {}).name) + (a.joinphrase || ''); }).join(''),
      img: 'https://coverartarchive.org/release/' + r.id + '/front-250',
      campi: [
        ['Anno', (r.date || '').slice(0, 4)],
        ['Formato', media.map(function (m) { return m.format; }).filter(Boolean).join(' + ')],
        ['Tracce', r['track-count'] || media.reduce(function (s, m) { return s + (m['track-count'] || 0); }, 0) || ''],
        ['Etichetta', ((r['label-info'] || [])[0] || {}).label ? r['label-info'][0].label.name : ''],
        ['Paese', r.country || '']
      ]
    };
  });
}

/** Ultimo tentativo per film, giochi e altri prodotti: UPCitemdb (prova gratuita, 100 ricerche al giorno). */
function cercaUpc(codice) {
  return getJsonCodici('https://api.upcitemdb.com/prod/trial/lookup?upc=' + encodeURIComponent(codice)).then(function (j) {
    var x = j && j.items && j.items[0];
    if (!x) return null;
    return {
      tipo: 'upc', fonte: 'UPCitemdb', url: 'https://www.upcitemdb.com/upc/' + codice,
      titolo: x.title, sotto: [x.brand, x.size].filter(Boolean).join(' · '), img: (x.images || [])[0] || '',
      campi: [['Categoria', String(x.category || '').split('>').pop().trim()], ['Marca', x.brand || ''], ['Modello', x.model || ''], ['Colore', x.color || '']],
      descr: x.description || ''
    };
  });
}

/** Libro dall'ISBN: Open Library. */
function cercaLibroOL(isbn) {
  return getJsonCodici('https://openlibrary.org/api/books?bibkeys=ISBN:' + encodeURIComponent(isbn) + '&format=json&jscmd=data').then(function (j) {
    var b = j && j['ISBN:' + isbn];
    if (!b) return null;
    return {
      tipo: 'libro', fonte: 'Open Library', url: b.url || 'https://openlibrary.org/isbn/' + isbn,
      titolo: b.title + (b.subtitle ? ': ' + b.subtitle : ''), sotto: (b.authors || []).map(function (a) { return a.name; }).join(', '),
      img: b.cover ? b.cover.medium || b.cover.small || '' : '',
      campi: [['Anno', b.publish_date || ''], ['Editore', (b.publishers || []).map(function (p) { return p.name; }).join(', ')], ['Pagine', b.number_of_pages || ''], ['ISBN', isbn]]
    };
  });
}

/** Cosa c'è dietro un codice di prodotto. { tipo: 'off', x } | { tipo: 'musica'|'upc', … } | { tipo: 'limite' } | null.
 *  Senza connessione la promessa fallisce (lo dice chi chiama). */
function cercaCodice(codice) {
  if (/^97[89]\d{10}$/.test(codice)) return cercaLibroOL(codice);
  return cercaOff(codice).then(function (x) {
    if (x) return { tipo: 'off', x: x };
    return cercaMusica(codice).catch(function () { return null; }).then(function (m) {
      return m || cercaUpc(codice).catch(function (e) { return e && e.code === 'limite' ? { tipo: 'limite' } : null; });
    });
  });
}

/** Scheda per un risultato di cercaCodice. */
function htmlCodice(r) {
  if (!r) return '';
  if (r.tipo === 'off') return htmlProdotto(r.x, S.imp.allergeni);
  if (r.tipo === 'limite') return '<div class="avviso">' + I('avviso') + '<span>' + T('Limite giornaliero di UPCitemdb raggiunto: riprova domani') + '</span></div>';
  var icona = { musica: 'nota', libro: 'libro', upc: 'carrello' }[r.tipo] || 'carrello';
  var h1 = '<div class="prod">';
  h1 += '<div class="prod-testa">' + (r.img ? '<img src="' + h(r.img) + '" alt="" onerror="this.style.visibility=\'hidden\'">' : '<span class="prod-noimg">' + I(icona) + '</span>') +
    '<div><b>' + h(r.titolo) + '</b><small>' + h(r.sotto || '') + '</small></div></div>';
  var campi = r.campi.filter(function (c) { return c[1] !== '' && c[1] != null; });
  if (campi.length) h1 += '<div class="campi" style="margin-top:10px">' + campi.map(function (c) {
    return '<div class="campo"><span>' + h(T(c[0])) + '</span><b' + (c[0] === 'ISBN' ? ' class="mono"' : '') + '>' + h(c[1]) + '</b></div>';
  }).join('') + '</div>';
  if (r.descr) h1 += '<div class="grezzo sel ingr" style="margin-top:10px">' + h(String(r.descr).slice(0, 600)) + '</div>';
  h1 += '<div class="prod-fonte"><span>' + h(r.fonte) + (r.tipo === 'upc' ? ' · ' + T('100 ricerche al giorno') : '') + '</span><button class="btn" data-url="' + h(r.url) + '">' + T('Apri') + '</button></div>';
  return h1 + '</div>';
}
function titoloCodice(r) {
  if (!r) return '';
  if (r.tipo === 'off') return r.x.p['product_name_' + LINGUA] || r.x.p.product_name || '';
  return r.titolo || '';
}
