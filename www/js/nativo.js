// Imago — ponte con il plugin nativo. Nel browser (prove) usa funzioni finte o le API web.
'use strict';

var Nativo = (function () {
  var cap = window.Capacitor;
  var nativo = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
  var P = nativo ? cap.registerPlugin('Imago') : null;

  function finto(nome) { return Promise.reject(Object.assign(new Error('Non disponibile nel browser'), { code: 'browser', nome: nome })); }

  function altroTag() { return Promise.reject(Object.assign(new Error('Non è il tag mostrato'), { code: 'altro' })); }

  // codici di esempio per provare l'interfaccia nel browser
  var ESEMPI = [
    { formato: 'DataMatrix', testo: '0108001234567897' + '10L2412A\u001d' + '17270331' + '211000245\u001d' + '3012' },
    { formato: 'EAN-13', testo: '8001234567897' },
    { formato: 'QR', testo: 'https://example.org/menu' },
    { formato: 'QR', testo: 'WIFI:T:WPA;S:Rete A;P:password-di-prova;;' }
  ];
  var nEsempio = 0;

  var ascoltatoriTag = [];
  var tagFinto = {
    uid: '04:A2:3B:7C:91:5E:80', tecnologie: ['NfcA', 'MifareUltralight', 'Ndef'], chip: 'NTAG215', famiglia: 'ISO 14443-A',
    ndef: true, tipoNdef: 'NFC Forum Type 2', capacita: 492, usati: 41, scrivibile: true, bloccabile: true,
    record: [{ tipo: 'uri', valore: 'https://example.org/casa', tnf: 1, byte: 18 }, { tipo: 'testo', valore: 'Ingresso', lingua: 'it', tnf: 1, byte: 11 }]
  };
  if (P) P.addListener('tag', function (t) { ascoltatoriTag.forEach(function (f) { f(t); }); });
  var ascoltatoriIndietro = [];
  if (P) P.addListener('indietro', function () { ascoltatoriIndietro.forEach(function (f) { f(); }); });

  function leggiImmagineWeb(dataUrl) {
    if (!('BarcodeDetector' in window)) return finto('scansionaImmagine');
    return new Promise(function (ok, ko) {
      var img = new Image();
      img.onload = function () {
        new window.BarcodeDetector().detect(img).then(function (l) {
          ok({ codici: l.map(function (c) { return { formato: c.format, testo: c.rawValue, ora: Date.now() }; }) });
        }, ko);
      };
      img.onerror = ko;
      img.src = dataUrl;
    });
  }

  return {
    nativo: nativo,
    scansiona: function (continuo, opz) {
      if (P) return P.scansiona(Object.assign({ continuo: !!continuo }, opz || {}));
      var c = ESEMPI[nEsempio++ % ESEMPI.length];
      var l = continuo ? ESEMPI.slice(0, 3) : [c];
      return Promise.resolve({ codici: l.map(function (x) { return Object.assign({ ora: Date.now() }, x); }) });
    },
    scansionaImmagine: function (dataUrl) { return P ? P.scansionaImmagine({ dati: dataUrl }) : leggiImmagineWeb(dataUrl); },
    nfcStato: function () { return P ? P.nfcStato() : Promise.resolve({ presente: true, attivo: true, finto: true }); },
    nfcImpostazioni: function () { return P ? P.nfcImpostazioni() : Promise.resolve(); },
    nfcAscolta: function () { return P ? P.nfcAscolta() : Promise.resolve(); },
    nfcFerma: function () { return P ? P.nfcFerma() : Promise.resolve(); },
    // uid: se indicato, l'operazione riesce solo su quel tag
    nfcScrivi: function (record, uid) {
      if (P) return P.nfcScrivi({ record: record, uid: uid || '' });
      if (uid && uid !== tagFinto.uid) return altroTag();
      return new Promise(function (ok) { setTimeout(function () { tagFinto.record = record; ok(tagFinto); }, 1200); });
    },
    nfcBlocca: function (uid) { return P ? P.nfcBlocca({ uid: uid || '' }) : uid !== tagFinto.uid ? altroTag() : Promise.resolve(Object.assign({}, tagFinto, { scrivibile: false })); },
    nfcLeggiClassic: function (chiavi) {
      if (P) return P.nfcLeggiClassic({ chiavi: chiavi || [] });
      var settori = [];
      for (var i = 0; i < 16; i++) settori.push(i % 5 === 4 ? { settore: i, bloccato: true } : { settore: i, chiave: 'A FFFFFFFFFFFF', blocchi: ['00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00', '00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00', '00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00', 'FF FF FF FF FF FF FF 07 80 69 FF FF FF FF FF FF'] });
      return new Promise(function (ok) { setTimeout(function () { ok({ uid: 'A1:B2:C3:D4', chip: 'MIFARE Classic 1K', famiglia: 'MIFARE Classic', tecnologie: ['NfcA', 'MifareClassic'], ndef: false, record: [], settori: settori }); }, 800); });
    },
        nfcAnnulla: function () { return P ? P.nfcAnnulla() : Promise.resolve(); },
    suTag: function (f) { ascoltatoriTag.push(f); },
    suIndietro: function (f) { ascoltatoriIndietro.push(f); },
    esci: function () { return P ? P.esci() : Promise.resolve(); },
    temaSistema: function () { return P ? P.temaSistema() : Promise.resolve({}); },
    barre: function (scuro) { return P ? P.barre({ scuro: scuro }) : Promise.resolve(); },
    aggPuoInstallare: function () { return P ? P.aggPuoInstallare() : finto('aggPuoInstallare'); },
    aggPermesso: function () { return P ? P.aggPermesso() : finto('aggPermesso'); },
    aggScarica: function (url) { return P ? P.aggScarica({ url: url }) : finto('aggScarica'); },
    suAggiornamento: function (f) { if (P) P.addListener('aggiornamento', f); },
    leggiPagina: function (url) { return P ? P.leggiPagina({ url: url }) : finto('leggiPagina'); },
    simulaTag: function () { ascoltatoriTag.forEach(function (f) { f(JSON.parse(JSON.stringify(tagFinto))); }); },
    apri: function (url) { if (P) return P.apri({ url: url }); window.open(url, '_blank'); return Promise.resolve(); },
    contatto: function (c) { return P ? P.contatto(c) : finto('contatto'); },
    evento: function (e) { return P ? P.evento(e) : finto('evento'); },
    wifi: function (w) { return P ? P.wifi(w) : finto('wifi'); },
    copia: function (t) {
      if (P) return P.copia({ testo: t });
      return navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.resolve();
    },
    condividiTesto: function (t) {
      if (P) return P.condividiTesto({ testo: t });
      return navigator.share ? navigator.share({ text: t }) : finto('condividi');
    },
    condividiFile: function (nome, dati, mime) { return P ? P.condividiFile({ nome: nome, dati: dati, mime: mime }) : scarica(nome, dati, mime); },
    salvaFile: function (nome, dati, mime) {
      if (P) return P.salvaFile({ nome: nome, dati: dati, mime: mime });
      return scarica(nome, dati, mime).then(function () { return { percorso: nome }; });
    }
  };

  function scarica(nome, dati, mime) {
    var a = document.createElement('a');
    a.href = dati.indexOf('data:') === 0 ? dati : 'data:' + mime + ';base64,' + dati;
    a.download = nome;
    a.click();
    return Promise.resolve();
  }
})();
