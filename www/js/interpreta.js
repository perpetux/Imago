// Imago — interpretazione del contenuto dei codici. Nessuna rete: solo analisi del testo.
'use strict';

var GS = '\u001d';

// ---------- GS1 ----------
// [lunghezza fissa | 0 se variabile, massimo, nome, tipo]
var AI = {
  '00': [18, 18, 'SSCC'], '01': [14, 14, 'GTIN', 'gtin'], '02': [14, 14, 'GTIN contenuto', 'gtin'],
  '10': [0, 20, 'Lotto'], '11': [6, 6, 'Produzione', 'data'], '12': [6, 6, 'Pagamento entro', 'data'],
  '13': [6, 6, 'Confezionamento', 'data'], '15': [6, 6, 'Da consumarsi preferibilmente entro', 'data'],
  '16': [6, 6, 'Vendere entro', 'data'], '17': [6, 6, 'Scadenza', 'scadenza'], '20': [2, 2, 'Variante'],
  '21': [0, 20, 'Seriale'], '22': [0, 20, 'Versione'], '235': [0, 28, 'Seriale terzo'],
  '240': [0, 30, 'Codice aggiuntivo'], '241': [0, 30, 'Codice cliente'], '242': [0, 6, 'Variante su ordine'],
  '250': [0, 30, 'Seriale secondario'], '251': [0, 30, 'Origine'], '253': [0, 30, 'GDTI'], '254': [0, 20, 'Estensione GLN'],
  '30': [0, 8, 'Quantità'], '37': [0, 8, 'Unità contenute'],
  '400': [0, 30, 'Ordine cliente'], '401': [0, 30, 'GINC'], '402': [17, 17, 'GSIN'], '403': [0, 30, 'Itinerario'],
  '410': [13, 13, 'Spedire a (GLN)'], '411': [13, 13, 'Fatturare a (GLN)'], '412': [13, 13, 'Acquistato da (GLN)'],
  '413': [13, 13, 'Destinatario finale (GLN)'], '414': [13, 13, 'Luogo (GLN)'], '415': [13, 13, 'Fatturante (GLN)'],
  '416': [13, 13, 'Produzione (GLN)'], '417': [13, 13, 'Parte (GLN)'], '420': [0, 20, 'CAP di consegna'],
  '422': [3, 3, 'Paese di origine'], '7003': [10, 10, 'Scadenza (data e ora)'], '7240': [0, 20, 'Protocollo'],
  '710': [0, 20, 'Codice nazionale (DE)'], '711': [0, 20, 'Codice nazionale (FR)'], '712': [0, 20, 'Codice nazionale (ES)'],
  '713': [0, 20, 'Codice nazionale (BR)'], '714': [0, 20, 'Codice nazionale (PT)'],
  '8003': [0, 30, 'GRAI'], '8004': [0, 30, 'GIAI'], '8006': [18, 18, 'ITIP'], '8017': [18, 18, 'GSRN fornitore'],
  '8018': [18, 18, 'GSRN destinatario'], '8020': [0, 25, 'Riferimento pagamento'], '8200': [0, 70, 'URL del prodotto']
};
for (var n = 90; n <= 99; n++) AI[String(n)] = [0, 90, 'Dato interno', 0, 0, n];
// misure 31xx–36xx: 4 cifre, l'ultima è il numero di decimali, 6 cifre di valore
var MISURE = {
  '310': 'Peso netto (kg)', '311': 'Lunghezza (m)', '312': 'Larghezza (m)', '313': 'Altezza (m)', '314': 'Superficie (m²)',
  '315': 'Volume netto (l)', '316': 'Volume netto (m³)', '330': 'Peso lordo (kg)', '331': 'Lunghezza logistica (m)',
  '332': 'Larghezza logistica (m)', '333': 'Altezza logistica (m)', '334': 'Superficie logistica (m²)',
  '335': 'Volume lordo (l)', '336': 'Volume logistico (m³)', '390': T('Importo'), '391': 'Importo con valuta',
  '392': 'Prezzo', '393': 'Prezzo con valuta'
};

function cercaAI(s, i) {
  for (var l = 2; l <= 4; l++) {
    var k = s.substr(i, l);
    if (AI[k]) return { k: k, d: AI[k] };
    if (l === 4 && MISURE[k.slice(0, 3)] && /\d/.test(k[3])) {
      var dec = +k[3], base = k.slice(0, 3);
      var variab = base[2] === '0' || base[2] === '2' ? 6 : 0;
      if (base === '390' || base === '392') return { k: k, d: [0, 15, MISURE[base], 'importo', dec] };
      if (base === '391' || base === '393') return { k: k, d: [0, 18, MISURE[base], 'importoValuta', dec] };
      return { k: k, d: [variab || 6, 6, MISURE[base], 'misura', dec] };
    }
  }
  return null;
}

function cifraControllo(num) {
  var s = 0, d = num.split('').reverse();
  for (var i = 0; i < d.length; i++) s += (+d[i]) * (i % 2 === 0 ? 3 : 1);
  return (10 - (s % 10)) % 10;
}
function controllaGtin(g) {
  return /^\d+$/.test(g) && cifraControllo(g.slice(0, -1)) === +g.slice(-1);
}

function dataGs1(v) {
  var a = 2000 + +v.slice(0, 2), m = +v.slice(2, 4), g = +v.slice(4, 6);
  // regola GS1: anno nel secolo che lo rende più vicino a oggi (finestra −49/+50)
  var oggi = new Date().getFullYear();
  if (a - oggi > 50) a -= 100; else if (oggi - a > 49) a += 100;
  if (g === 0) g = new Date(a, m, 0).getDate();
  return new Date(a, m - 1, g);
}

var MESI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
function dataBreve(d) { return d.toLocaleDateString(typeof LOCALE !== 'undefined' ? LOCALE : 'it-IT', { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', ''); }

/** Analizza una stringa GS1 (con separatori GS o con le parentesi). Restituisce null se non è GS1. */
function analizzaGs1(testo) {
  var s = testo.replace(/^\]([CdQe])\d/, '');
  var campi = [];
  if (/^\(\d{2,4}\)/.test(s)) {
    var re = /\((\d{2,4})\)([^(]*)/g, m;
    while ((m = re.exec(s))) {
      var t = cercaAI(m[1] + '000', 0);
      if (!t || t.k !== m[1]) t = AI[m[1]] ? { k: m[1], d: AI[m[1]] } : null;
      if (!t) return null;
      campi.push(campo(t, m[2]));
    }
  } else {
    if (s[0] === GS) s = s.slice(1);
    if (!/^\d{2}/.test(s)) return null;
    var i = 0;
    while (i < s.length) {
      if (s[i] === GS) { i++; continue; }
      var a = cercaAI(s, i);
      if (!a) return campi.length ? { campi: campi, resto: s.slice(i) } : null;
      i += a.k.length;
      var v;
      if (a.d[0]) { v = s.substr(i, a.d[0]); i += a.d[0]; }
      else {
        var fine = s.indexOf(GS, i);
        if (fine < 0) fine = s.length;
        v = s.slice(i, Math.min(fine, i + a.d[1]));
        i += v.length;
      }
      campi.push(campo(a, v));
    }
  }
  if (!campi.length) return null;
  return { campi: campi };
}

function campo(a, v) {
  var d = a.d, c = { ai: a.k, nome: T(d[2]) + (d[5] ? ' ' + d[5] : ''), valore: v, mostra: v };
  if (d[3] === 'gtin') { c.valido = controllaGtin(v); }
  if (d[3] === 'data' || d[3] === 'scadenza') {
    if (/^\d{6}$/.test(v)) {
      var dt = dataGs1(v);
      c.mostra = dataBreve(dt);
      c.data = dt.getTime();
      if (d[3] === 'scadenza') { c.scadenza = true; c.scaduto = dt.getTime() < new Date().setHours(0, 0, 0, 0); }
    }
  }
  if (d[3] === 'misura' || d[3] === 'importo') {
    var x = +v / Math.pow(10, d[4]);
    c.mostra = x.toLocaleString(LOCALE, { maximumFractionDigits: d[4] });
  }
  if (d[3] === 'importoValuta') {
    c.mostra = (+v.slice(3) / Math.pow(10, d[4])).toLocaleString(LOCALE, { minimumFractionDigits: d[4] }) + ' (' + T('valuta') + ' ' + v.slice(0, 3) + ')';
  }
  return c;
}

/** GS1 Digital Link: https://dominio/01/<gtin>/10/<lotto>?17=... */
function analizzaDigitalLink(url) {
  try {
    var u = new URL(url);
    var p = u.pathname.split('/').filter(Boolean), i = p.indexOf('01');
    if (i < 0 || !/^\d{8,14}$/.test(p[i + 1] || '')) return null;
    var campi = [];
    for (var j = i; j + 1 < p.length; j += 2) {
      var k = p[j], v = decodeURIComponent(p[j + 1]);
      if (k === '01') v = v.padStart(14, '0');
      var a = AI[k] ? { k: k, d: AI[k] } : null;
      if (a) campi.push(campo(a, v));
    }
    u.searchParams.forEach(function (v, k) { if (AI[k]) campi.push(campo({ k: k, d: AI[k] }, v)); });
    return campi.length ? { campi: campi } : null;
  } catch (e) { return null; }
}

// ---------- altri formati ----------

function proprieta(testo, sep) {
  // MECARD/WIFI: chiave:valore;chiave:valore;; con \ come escape
  var out = {}, k = '', v = '', inK = true, esc = false;
  for (var i = 0; i < testo.length; i++) {
    var ch = testo[i];
    if (esc) { (inK ? (k += ch) : (v += ch)); esc = false; continue; }
    if (ch === '\\') { esc = true; continue; }
    if (inK && ch === ':') { inK = false; continue; }
    if (!inK && ch === sep) { if (k) (out[k.toUpperCase()] = out[k.toUpperCase()] ? out[k.toUpperCase()] + '\n' + v : v); k = ''; v = ''; inK = true; continue; }
    inK ? (k += ch) : (v += ch);
  }
  if (k && !inK) out[k.toUpperCase()] = v;
  return out;
}

function righeVcard(testo) {
  var righe = testo.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/);
  var out = {};
  righe.forEach(function (r) {
    var i = r.indexOf(':');
    if (i < 0) return;
    var chiave = r.slice(0, i).split(';')[0].toUpperCase().replace(/^ITEM\d+\./, '');
    var val = r.slice(i + 1).replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');
    (out[chiave] = out[chiave] || []).push(val);
  });
  return out;
}

function dataIcs(v) {
  var m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(v || '');
  if (!m) return null;
  if (!m[4]) return { ms: new Date(+m[1], m[2] - 1, +m[3]).getTime(), giorno: true };
  var f = m[7] ? Date.UTC : function (a, b, c, d, e, g) { return new Date(a, b, c, d, e, g).getTime(); };
  return { ms: f(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)), giorno: false };
}

function dataOra(ms, giorno) {
  var d = new Date(ms);
  return dataBreve(d) + (giorno ? '' : ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'));
}

/** Avvisi sui link: punycode, caratteri di alfabeti diversi, http, indirizzi IP, accorciatori. */
function controllaLink(url) {
  var avvisi = [], host = '';
  try {
    var u = new URL(url);
    host = u.hostname;
    if (/^[a-z][a-z0-9+.-]*:\/\/[^\/?#]*\\/i.test(url)) avvisi.push(T('Il dominio termina in anticipo con una barra rovesciata. Il dominio reale è:') + ' ' + host);
    if (/(^|\.)xn--/.test(host)) avvisi.push(T('Il dominio contiene caratteri internazionali che possono imitare un altro dominio'));
    if (u.protocol === 'http:') avvisi.push(T('La connessione non è cifrata'));
    if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) avvisi.push(T('Il collegamento punta a un indirizzo IP invece che a un dominio'));
    if (u.username || u.password) avvisi.push(T('La parte prima della @ non è il dominio. Il dominio reale è:') + ' ' + host);
    if (/^(bit\.ly|tinyurl\.com|t\.co|goo\.gl|is\.gd|ow\.ly|cutt\.ly|rb\.gy|buff\.ly|shorturl\.at|t\.ly|s\.id)$/i.test(host)) avvisi.push(T('Un servizio di URL brevi nasconde la destinazione reale'));
  } catch (e) { }
  return { host: host, avvisi: avvisi };
}

/* Code 32 (Ministero della Salute): 6 caratteri Code 39 in base 32 (senza A, E, I, O) = 9 cifre, l'ultima di controllo */
var CIFRE32 = '0123456789BCDFGHJKLMNPQRSTUVWXYZ';
function codice32(t) {
  var s = String(t || '').toUpperCase().replace(/^A(?=\d{9}$)/, '');
  if (/^\d{9}$/.test(s)) return controlloCode32(s) ? s : null;     // già in chiaro
  if (!/^[0-9B-DF-HJ-NP-Z]{6}$/.test(s)) return null;
  var n = 0;
  for (var i = 0; i < 6; i++) n = n * 32 + CIFRE32.indexOf(s[i]);
  var d = String(n).padStart(9, '0');
  return d.length === 9 ? d : null;
}
function controlloCode32(d) {
  var tot = 0;
  for (var i = 0; i < 8; i++) {
    var c = +d[i];
    if (i % 2 === 1) { c *= 2; if (c > 9) c -= 9; }
    tot += c;
  }
  return tot % 10 === +d[8];
}

function controllaIban(iban) {
  var s = iban.replace(/\s/g, '').toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{8,30}$/.test(s)) return false;
  var r = (s.slice(4) + s.slice(0, 4)).replace(/[A-Z]/g, function (c) { return c.charCodeAt(0) - 55; });
  var resto = 0;
  for (var i = 0; i < r.length; i += 7) resto = +(String(resto) + r.substr(i, 7)) % 97;
  return resto === 1;
}
function ibanBello(s) { return s.replace(/\s/g, '').toUpperCase().replace(/(.{4})/g, '$1 ').trim(); }

function euro(x) { return x.toLocaleString(LOCALE, { style: 'currency', currency: 'EUR' }); }

/**
 * Interpreta un codice letto. Restituisce:
 * { tipo, titolo, campi:[{nome, valore, mono?, evidenza?}], azioni:[{id, nome, dati}], avvisi:[], gs1? }
 */
function interpreta(codice) {
  // un contenuto imprevisto non deve mai bloccare la cronologia: al peggio si mostra come testo
  try { return interpretaContenuto(codice); }
  catch (e) { return { tipo: 'testo', titolo: T('Testo'), campi: [], azioni: [], avvisi: [] }; }
}
/** decodeURIComponent che lascia il testo com'è se contiene un % qualsiasi ("sconto 50%"). */
function decodifica(s) { try { return decodeURIComponent(s); } catch (e) { return s; } }

function interpretaContenuto(codice) {
  var t = codice.testo || '', f = codice.formato || '';
  var r = { tipo: 'testo', titolo: T('Testo'), campi: [], azioni: [], avvisi: [] };
  var tl = t.trim(), su = tl.toUpperCase();

  // carta d'imbarco (IATA BCBP, in Aztec, PDF417, QR o DataMatrix)
  var bp = typeof Voli !== 'undefined' && /^M[1-9]/.test(t) ? Voli.leggi(t, codice.ora) : null;
  if (bp) {
    r.tipo = 'volo'; r.titolo = T('Carta d\'imbarco'); r.volo = bp;
    if (bp.passeggero) r.campi.push({ nome: T('Passeggero'), valore: bp.passeggero });
    bp.tratte.forEach(function (x, i) {
      var pre = bp.tratte.length > 1 ? (i + 1) + '. ' : '';
      r.campi.push({ nome: pre + T('Volo'), valore: x.compagnia + ' ' + x.volo, mono: true, evidenza: true });
      r.campi.push({ nome: pre + T('Tratta'), valore: x.da + ' → ' + x.a });
      if (x.data) r.campi.push({ nome: pre + T('Data'), valore: Voli.giorno(x.data) + (Voli.relativo(x.data) ? ' · ' + Voli.relativo(x.data) : '') });
      if (x.posto) r.campi.push({ nome: pre + T('Posto'), valore: x.posto, mono: true, evidenza: true });
      if (x.classe) r.campi.push({ nome: pre + T('Classe'), valore: x.classe, mono: true });
      if (x.sequenza) r.campi.push({ nome: pre + T('Numero d\'imbarco'), valore: x.sequenza, mono: true });
    });
    var pnr = bp.tratte.map(function (x) { return x.pnr; }).filter(function (v, k, l) { return v && l.indexOf(v) === k; });
    if (pnr.length) r.campi.push({ nome: T('Codice di prenotazione'), valore: pnr.join(', '), mono: true });
    return r;
  }

  // prodotti
  if (/^(EAN-13|EAN-8|UPC-A|UPC-E)$/.test(f) && /^\d+$/.test(tl)) {
    var isbn = /^97[89]/.test(tl) && tl.length === 13;
    r.tipo = isbn ? 'libro' : 'prodotto';
    r.titolo = isbn ? T('Libro (ISBN)') : T('Prodotto');
    r.campi.push({ nome: isbn ? 'ISBN' : f, valore: tl, mono: true });
    if (!controllaGtin(tl)) r.avvisi.push(T('Cifra di controllo non valida'));
    r.azioni.push({ id: isbn ? 'cercaLibro' : 'cercaProdotto', nome: isbn ? T('Cerca libro') : T('Cerca prodotto'), dati: tl });
    return r;
  }

  // Code 32: codice farmaceutico italiano (AIC), stampato come Code 39 di 6 caratteri in base 32
  if (f === 'Code 39' || f === 'Code 32') {
    var aic = codice32(tl);
    if (aic) {
      r.tipo = 'farmaco'; r.titolo = T('Farmaco (Code 32)');
      r.campi.push({ nome: T('Codice AIC'), valore: 'A' + aic, mono: true, evidenza: true });
      if (!controlloCode32(aic)) r.avvisi.push(T('Cifra di controllo non valida'));
      r.azioni.push({ id: 'copia', nome: T('Copia codice AIC'), dati: aic });
      return r;
    }
  }

  // GS1 (separatori GS, parentesi o Digital Link)
  var g = null;
  if (/^https?:\/\//i.test(tl)) g = analizzaDigitalLink(tl);
  else if (t.indexOf(GS) >= 0 || /^\]([CdQe])\d/.test(t) || /^\(\d{2,4}\)/.test(tl) ||
    ((f === 'DataMatrix' || f === 'Code 128' || f === 'QR' || f === 'GS1 DataBar') && /^(01\d{14}|00\d{18})/.test(tl))) g = analizzaGs1(t);
  if (g) {
    r.tipo = 'gs1';
    r.titolo = 'GS1 ' + (/^https?:/i.test(tl) ? 'Digital Link' : f);
    r.gs1 = g;
    g.campi.forEach(function (c) {
      r.campi.push({ nome: c.nome, ai: c.ai, valore: c.mostra, mono: c.ai === '01' || c.ai === '00' || c.ai === '02', scaduto: c.scaduto });
      if (c.valido === false) r.avvisi.push(T('GTIN con cifra di controllo non valida'));
      if (c.scaduto) r.avvisi.push(T('Prodotto scaduto'));
    });
    if (g.resto) r.avvisi.push(T('Parte non riconosciuta:') + ' ' + g.resto);
    var gt = g.campi.filter(function (c) { return c.ai === '01'; })[0];
    if (gt) r.azioni.push({ id: 'cercaProdotto', nome: T('Cerca prodotto'), dati: gt.valore.replace(/^0+(?=\d{8,13}$)/, '') });
    if (/^https?:/i.test(tl)) r.azioni.unshift({ id: 'apri', nome: T('Apri'), dati: tl });
    return r;
  }

  // Wi-Fi
  if (su.indexOf('WIFI:') === 0) {
    var w = proprieta(tl.slice(5), ';');
    var prot = (w.T || (w.P ? 'WPA' : 'nopass')).toUpperCase(); // senza T ma con la password: la rete è protetta
    r.tipo = 'wifi'; r.titolo = T('Rete Wi-Fi');
    r.campi.push({ nome: T('Rete'), valore: w.S || '' });
    if (w.P) r.campi.push({ nome: T('Password'), valore: w.P, mono: true });
    r.campi.push({ nome: T('Protezione'), valore: prot === 'NOPASS' || !w.P ? T('Nessuna') : prot });
    if (/^true$/i.test(w.H || '')) r.campi.push({ nome: T('Rete nascosta'), valore: T('Sì') });
    r.azioni.push({ id: 'wifi', nome: T('Connetti al Wi-Fi'), dati: { ssid: w.S || '', password: w.P || '', protezione: prot === 'NOPASS' ? 'nopass' : prot, nascosta: /^true$/i.test(w.H || '') } });
    if (w.P) r.azioni.push({ id: 'copia', nome: T('Copia password'), dati: w.P });
    return r;
  }

  // contatti
  if (su.indexOf('BEGIN:VCARD') === 0) {
    var vc = righeVcard(tl), prima = function (k) { return (vc[k] || [])[0] || ''; };
    var nome = prima('FN') || prima('N').split(';').filter(Boolean).reverse().join(' ');
    var c = { nome: nome, telefono: (vc.TEL || [])[0], telefono2: (vc.TEL || [])[1], email: prima('EMAIL'), azienda: prima('ORG').replace(/;/g, ' '), ruolo: prima('TITLE'), indirizzo: prima('ADR').split(';').filter(Boolean).join(', '), note: [prima('URL'), prima('NOTE')].filter(Boolean).join('\n') };
    return contatto(r, c);
  }
  if (su.indexOf('MECARD:') === 0) {
    var mc = proprieta(tl.slice(7), ';');
    var nm = (mc.N || '').split(',').reverse().join(' ').trim();
    var tels = (mc.TEL || '').split('\n');
    return contatto(r, { nome: nm, telefono: tels[0], telefono2: tels[1], email: mc.EMAIL, azienda: mc.ORG, indirizzo: mc.ADR, note: [mc.URL, mc.NOTE].filter(Boolean).join('\n') });
  }

  // eventi
  if (su.indexOf('BEGIN:VEVENT') >= 0) {
    var ev = righeVcard(tl.slice(su.indexOf('BEGIN:VEVENT'))), p1 = function (k) { return (ev[k] || [])[0] || ''; };
    var ini = dataIcs(p1('DTSTART')), fin = dataIcs(p1('DTEND'));
    r.tipo = 'evento'; r.titolo = T('Evento');
    r.campi.push({ nome: T('Titolo'), valore: p1('SUMMARY') });
    if (ini) r.campi.push({ nome: T('Inizio'), valore: dataOra(ini.ms, ini.giorno) });
    if (fin) r.campi.push({ nome: T('Fine'), valore: dataOra(fin.ms, fin.giorno) });
    if (p1('LOCATION')) r.campi.push({ nome: T('Luogo'), valore: p1('LOCATION') });
    if (p1('DESCRIPTION')) r.campi.push({ nome: T('Note'), valore: p1('DESCRIPTION') });
    r.azioni.push({ id: 'evento', nome: T('Aggiungi al calendario'), dati: { titolo: p1('SUMMARY'), luogo: p1('LOCATION'), descrizione: p1('DESCRIPTION'), inizio: ini && ini.ms, fine: fin && fin.ms, tuttoIlGiorno: !!(ini && ini.giorno) } });
    return r;
  }

  // bonifico SEPA (EPC069-12)
  var righe = t.split(/\r?\n/);
  if (righe[0] === 'BCD' && righe[3] === 'SCT') {
    var imp = (righe[7] || '').replace(/^EUR/, '');
    r.tipo = 'bonifico'; r.titolo = T('Bonifico SEPA');
    r.campi.push({ nome: T('Beneficiario'), valore: righe[5] || '' });
    r.campi.push({ nome: 'IBAN', valore: ibanBello(righe[6] || ''), mono: true });
    if (righe[4]) r.campi.push({ nome: 'BIC', valore: righe[4], mono: true });
    if (imp) r.campi.push({ nome: T('Importo'), valore: euro(+imp), evidenza: true });
    var causale = righe[10] || righe[9] || '';
    if (causale) r.campi.push({ nome: righe[9] && !righe[10] ? T('Riferimento') : T('Causale'), valore: causale });
    if (!controllaIban(righe[6] || '')) r.avvisi.push(T('IBAN non valido'));
    r.azioni.push({ id: 'copia', nome: T('Copia IBAN'), dati: (righe[6] || '').replace(/\s/g, '') });
    if (imp) r.azioni.push({ id: 'copia', nome: T('Copia importo'), dati: (+imp).toFixed(2).replace('.', ',') });
    return r;
  }

  // avviso pagoPA
  if (su.indexOf('PAGOPA|') === 0) {
    var pp = tl.split('|');
    r.tipo = 'pagopa'; r.titolo = T('Avviso pagoPA');
    r.campi.push({ nome: T('Codice avviso'), valore: (pp[2] || '').replace(/(\d{4})(?=\d)/g, '$1 '), mono: true });
    r.campi.push({ nome: T('Codice fiscale ente'), valore: pp[3] || '', mono: true });
    if (pp[4]) r.campi.push({ nome: T('Importo'), valore: euro(+pp[4] / 100), evidenza: true });
    r.azioni.push({ id: 'copia', nome: T('Copia codice'), dati: pp[2] || '' });
    return r;
  }

  // posizione
  var geo = /^geo:(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/i.exec(tl);
  if (geo) {
    r.tipo = 'posizione'; r.titolo = T('Posizione');
    r.campi.push({ nome: T('Coordinate'), valore: geo[1] + ', ' + geo[2], mono: true });
    r.azioni.push({ id: 'apri', nome: T('Apri mappa'), dati: tl });
    return r;
  }

  // telefono, SMS, email
  if (/^tel:/i.test(tl)) {
    r.tipo = 'telefono'; r.titolo = T('Telefono');
    r.campi.push({ nome: T('Numero'), valore: tl.slice(4), mono: true });
    r.azioni.push({ id: 'apri', nome: T('Chiama'), dati: tl });
    return r;
  }
  var sms = /^(?:smsto|sms):([^:?]*)(?:[:?](?:body=)?(.*))?$/i.exec(tl);
  if (sms) {
    r.tipo = 'sms'; r.titolo = 'SMS';
    r.campi.push({ nome: T('Numero'), valore: sms[1], mono: true });
    if (sms[2]) r.campi.push({ nome: T('Testo'), valore: decodifica(sms[2]) });
    r.azioni.push({ id: 'apri', nome: T('Invia SMS'), dati: 'smsto:' + sms[1] + (sms[2] ? '?body=' + encodeURIComponent(decodifica(sms[2])) : '') });
    return r;
  }
  if (/^mailto:/i.test(tl) || su.indexOf('MATMSG:') === 0) {
    var to, sub = '', body = '';
    if (/^mailto:/i.test(tl)) {
      var u = tl.slice(7).split('?');
      to = decodifica(u[0]);
      new URLSearchParams(u[1] || '').forEach(function (v, k) { if (k.toLowerCase() === 'subject') sub = v; if (k.toLowerCase() === 'body') body = v; });
    } else {
      var mm = proprieta(tl.slice(7), ';'); to = mm.TO || ''; sub = mm.SUB || ''; body = mm.BODY || '';
    }
    r.tipo = 'email'; r.titolo = 'Email';
    r.campi.push({ nome: 'A', valore: to });
    if (sub) r.campi.push({ nome: T('Oggetto'), valore: sub });
    if (body) r.campi.push({ nome: T('Testo'), valore: body });
    r.azioni.push({ id: 'apri', nome: T('Invia email'), dati: 'mailto:' + encodeURIComponent(to) + '?subject=' + encodeURIComponent(sub) + '&body=' + encodeURIComponent(body) });
    return r;
  }

  // link
  if (/^https?:\/\/\S+$/i.test(tl) || /^www\.\S+\.\S+$/i.test(tl)) {
    var url = /^www\./i.test(tl) ? 'https://' + tl : tl;
    var cl = controllaLink(url);
    r.tipo = 'link'; r.titolo = T('Link');
    r.host = cl.host;
    r.campi.push({ nome: T('Sito'), valore: cl.host, evidenza: true });
    r.campi.push({ nome: T('Indirizzo'), valore: url, mono: true });
    r.avvisi = cl.avvisi;
    r.azioni.push({ id: 'apri', nome: T('Apri'), dati: url });
    return r;
  }
  if (/^[a-z][a-z0-9+.-]*:\S+$/i.test(tl) && !/\s/.test(tl)) {
    r.tipo = 'uri'; r.titolo = T('Collegamento');
    r.campi.push({ nome: T('Indirizzo'), valore: tl, mono: true });
    r.azioni.push({ id: 'apri', nome: T('Apri'), dati: tl });
    return r;
  }

  if (!t && codice.grezzo) { r.titolo = T('Dati binari'); r.campi.push({ nome: T('Byte'), valore: atob(codice.grezzo).length }); }
  return r;
}

function contatto(r, c) {
  r.tipo = 'contatto'; r.titolo = T('Contatto');
  if (c.nome) r.campi.push({ nome: T('Nome'), valore: c.nome });
  if (c.azienda) r.campi.push({ nome: T('Azienda'), valore: c.azienda });
  if (c.ruolo) r.campi.push({ nome: T('Ruolo'), valore: c.ruolo });
  if (c.telefono) r.campi.push({ nome: T('Telefono'), valore: c.telefono, mono: true });
  if (c.telefono2) r.campi.push({ nome: T('Telefono'), valore: c.telefono2, mono: true });
  if (c.email) r.campi.push({ nome: 'Email', valore: c.email });
  if (c.indirizzo) r.campi.push({ nome: T('Indirizzo'), valore: c.indirizzo });
  if (c.note) r.campi.push({ nome: T('Note'), valore: c.note });
  r.azioni.push({ id: 'contatto', nome: T('Aggiungi ai contatti'), dati: c });
  if (c.telefono) r.azioni.push({ id: 'apri', nome: T('Chiama'), dati: 'tel:' + c.telefono.replace(/\s/g, '') });
  return r;
}

if (typeof module !== 'undefined') module.exports = { codice32: codice32, interpreta: interpreta, analizzaGs1: analizzaGs1, controllaIban: controllaIban, controllaGtin: controllaGtin, cifraControllo: cifraControllo, dataGs1: dataGs1, GS: GS };
