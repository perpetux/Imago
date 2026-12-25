// Imago — creazione dei codici con bwip-js.
'use strict';

var MODELLI = [
  { id: 'link', nome: T('Link'), campi: [{ k: 'url', nome: T('Indirizzo'), tipo: 'url', segnaposto: 'https://example.org' }] },
  { id: 'testo', nome: T('Testo'), campi: [{ k: 'testo', nome: T('Testo'), tipo: 'area' }] },
  { id: 'wifi', nome: T('Wi-Fi'), campi: [
    { k: 'ssid', nome: T('Nome della rete') }, { k: 'password', nome: T('Password') },
    { k: 'protezione', nome: T('Protezione'), tipo: 'scelta', scelte: [['WPA', 'WPA/WPA2/WPA3'], ['WEP', 'WEP'], ['nopass', T('Nessuna')]] },
    { k: 'nascosta', nome: T('Rete nascosta'), tipo: 'si' }] },
  { id: 'contatto', nome: T('Contatto'), campi: [
    { k: 'nome', nome: T('Nome') }, { k: 'cognome', nome: T('Cognome') }, { k: 'telefono', nome: T('Telefono'), tipo: 'tel' },
    { k: 'email', nome: T('Email'), tipo: 'email' }, { k: 'azienda', nome: T('Azienda') }, { k: 'ruolo', nome: T('Ruolo') },
    { k: 'sito', nome: T('Sito web'), tipo: 'url' }] },
  { id: 'evento', nome: T('Evento'), campi: [
    { k: 'titolo', nome: T('Titolo') }, { k: 'inizio', nome: T('Inizio'), tipo: 'datetime-local' },
    { k: 'fine', nome: T('Fine'), tipo: 'datetime-local' }, { k: 'luogo', nome: T('Luogo') }, { k: 'note', nome: T('Descrizione'), tipo: 'area' }] },
  { id: 'bonifico', nome: T('Bonifico'), campi: [
    { k: 'beneficiario', nome: T('Beneficiario') }, { k: 'iban', nome: 'IBAN', mono: true }, { k: 'importo', nome: T('Importo (€)'), tipo: 'decimal' },
    { k: 'causale', nome: T('Causale') }, { k: 'bic', nome: 'BIC', mono: true }] },
  { id: 'gs1', nome: 'GS1', campi: [
    { k: 'gtin', nome: 'GTIN', tipo: 'numero', mono: true }, { k: 'lotto', nome: T('Lotto') },
    { k: 'scadenza', nome: T('Scadenza'), tipo: 'date' }, { k: 'seriale', nome: T('Seriale') },
    { k: 'quantita', nome: T('Quantità'), tipo: 'numero' }] },
  { id: 'barcode', nome: 'Barcode', campi: [{ k: 'valore', nome: T('Valore'), mono: true }] }
];

// simboli per i contenuti (QR & co.) e per i codici a barre
var SIMBOLI_2D = [['qrcode', 'QR'], ['datamatrix', 'DataMatrix'], ['azteccode', 'Aztec'], ['pdf417', 'PDF417']];
var SIMBOLI_GS1 = [['gs1datamatrix', 'DataMatrix'], ['gs1qrcode', 'QR'], ['gs1-128', 'GS1-128']];
var SIMBOLI_1D = [['ean13', 'EAN-13'], ['ean8', 'EAN-8'], ['upca', 'UPC-A'], ['code128', 'Code 128'], ['code39', 'Code 39'], ['code32', T('Code 32 (farmaci)')],
  ['itf14', 'ITF-14'], ['rationalizedCodabar', 'Codabar'], ['qrcode', 'QR'], ['microqrcode', 'Micro QR'],
  ['datamatrix', 'DataMatrix'], ['azteccode', 'Aztec'], ['pdf417', 'PDF417']];
var BIDIMENSIONALI = /qrcode|datamatrix|aztec|pdf417/i;

function esc(s, extra) {
  return String(s || '').replace(new RegExp('([\\\\;,:"' + (extra || '') + '])', 'g'), '\\$1');
}
function vcEsc(s) { return String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1'); }
function icsData(v) { return v ? v.replace(/[-:]/g, '').slice(0, 13) + '00' : ''; }

/** Importo scritto a mano: "12,5", "1.234,50", "1,234.50". NaN se non valido o ambiguo ("1.234": mille o uno e ventitré?). */
function leggiImporto(s) {
  s = String(s).replace(/[\s€]/g, '');
  if (/^\d+([.,]\d{1,2})?$/.test(s)) return +s.replace(',', '.');
  if (/^\d{1,3}(\.\d{3})+,\d{1,2}$/.test(s) || /^\d{1,3}(\.\d{3}){2,}$/.test(s)) return +s.replace(/\./g, '').replace(',', '.');
  if (/^\d{1,3}(,\d{3})+\.\d{1,2}$/.test(s) || /^\d{1,3}(,\d{3}){2,}$/.test(s)) return +s.replace(/,/g, '');
  return NaN;
}

/** Testo da codificare per un modello. Restituisce { testo, simboloPredefinito, gs1? } oppure { errore } */
function testoModello(id, d) {
  switch (id) {
    case 'link': {
      var u = (d.url || '').trim();
      if (!u) return { errore: 'vuoto' };
      if (!/^[a-z][a-z0-9+.-]*:/i.test(u)) u = 'https://' + u;
      return { testo: u };
    }
    case 'testo': return d.testo ? { testo: d.testo } : { errore: 'vuoto' };
    case 'wifi': {
      if (!d.ssid) return { errore: 'vuoto' };
      var p = d.protezione || 'WPA';
      return { testo: 'WIFI:T:' + p + ';S:' + esc(d.ssid) + ';' + (p !== 'nopass' ? 'P:' + esc(d.password) + ';' : '') + (d.nascosta ? 'H:true;' : '') + ';' };
    }
    case 'contatto': {
      if (!d.nome && !d.cognome && !d.telefono && !d.email) return { errore: 'vuoto' };
      var v = ['BEGIN:VCARD', 'VERSION:3.0', 'N:' + vcEsc(d.cognome) + ';' + vcEsc(d.nome) + ';;;', 'FN:' + vcEsc([d.nome, d.cognome].filter(Boolean).join(' '))];
      if (d.azienda) v.push('ORG:' + vcEsc(d.azienda));
      if (d.ruolo) v.push('TITLE:' + vcEsc(d.ruolo));
      if (d.telefono) v.push('TEL;TYPE=CELL:' + d.telefono);
      if (d.email) v.push('EMAIL:' + d.email);
      if (d.sito) v.push('URL:' + d.sito);
      v.push('END:VCARD');
      return { testo: v.join('\r\n') };
    }
    case 'evento': {
      if (!d.titolo || !d.inizio) return { errore: 'vuoto' };
      var e = ['BEGIN:VEVENT', 'SUMMARY:' + vcEsc(d.titolo), 'DTSTART:' + icsData(d.inizio)];
      if (d.fine) e.push('DTEND:' + icsData(d.fine));
      if (d.luogo) e.push('LOCATION:' + vcEsc(d.luogo));
      if (d.note) e.push('DESCRIPTION:' + vcEsc(d.note));
      e.push('END:VEVENT');
      return { testo: e.join('\r\n') };
    }
    case 'bonifico': {
      if (!d.beneficiario || !d.iban) return { errore: 'vuoto' };
      var iban = d.iban.replace(/\s/g, '').toUpperCase();
      if (!controllaIban(iban)) return { errore: T('IBAN non valido') };
      var imp = d.importo ? leggiImporto(d.importo) : 0;
      if (d.importo && !(imp >= 0.01 && imp <= 999999999.99)) return { errore: T('Importo non valido') };
      var righe = ['BCD', '002', '1', 'SCT', (d.bic || '').toUpperCase(), d.beneficiario.slice(0, 70), iban, imp ? 'EUR' + imp.toFixed(2) : '', '', '', (d.causale || '').slice(0, 140)];
      while (righe[righe.length - 1] === '') righe.pop();
      return { testo: righe.join('\n'), simbolo: 'qrcode', eclevel: 'M' };
    }
    case 'gs1': {
      var g = (d.gtin || '').replace(/\D/g, '');
      if (!g) return { errore: 'vuoto' };
      // solo GTIN completi (8, 12, 13 o 14 cifre): la cifra di controllo mancante si propone, non si aggiunge di nascosto
      if (!/^(\d{8}|\d{12,14})$/.test(g) || !controllaGtin(g)) {
        if (g.length === 7 || g.length === 12) return { errore: Tf('GTIN non valido. Con la cifra di controllo: {g}', { g: g + cifraControllo(g) }) };
        return { errore: T('GTIN non valido') };
      }
      g = g.padStart(14, '0');
      var s = '(01)' + g;
      if (d.scadenza) s += '(17)' + d.scadenza.replace(/-/g, '').slice(2);
      if (d.lotto) s += '(10)' + d.lotto;
      if (d.seriale) s += '(21)' + d.seriale;
      if (d.quantita) s += '(30)' + d.quantita;
      return { testo: s, gs1: true };
    }
    case 'barcode': return d.valore ? { testo: d.valore } : { errore: 'vuoto' };
  }
  return { errore: 'vuoto' };
}

/** Opzioni di bwip-js. stile: {colore, sfondo, ec}. */
function opzioniBwip(simbolo, testo, stile, scala) {
  var o = { bcid: simbolo, text: testo, scale: scala || 4, paddingwidth: 4, paddingheight: 4 };
  if (BIDIMENSIONALI.test(simbolo)) { o.paddingwidth = o.paddingheight = /qrcode/.test(simbolo) ? 4 : 2; }
  else { o.height = 14; o.includetext = true; o.textxalign = 'center'; o.paddingwidth = 10; }
  if (simbolo === 'qrcode' || simbolo === 'gs1qrcode') o.eclevel = stile.ec || 'M';
  if (simbolo === 'gs1-128') o.height = 18;
  if (stile.colore) { o.barcolor = stile.colore.slice(1); o.textcolor = stile.colore.slice(1); }
  if (stile.sfondo && stile.sfondo !== 'trasparente') o.backgroundcolor = stile.sfondo.slice(1);
  return o;
}

/** Disegna su un canvas; lancia un errore leggibile se il testo non è valido per il simbolo. */
function disegna(canvas, simbolo, testo, stile, scala) {
  try {
    bwipjs.toCanvas(canvas, opzioniBwip(simbolo, testo, stile, scala));
  } catch (e) {
    throw new Error(messaggioBwip(String(e.message || e), simbolo));
  }
}

function svg(simbolo, testo, stile) {
  return bwipjs.toSVG(opzioniBwip(simbolo, testo, stile, 4));
}

function messaggioBwip(m, simbolo) {
  if (/ean13|ean8|upca/.test(simbolo) && /length|digits|numeric/i.test(m)) return T('Servono solo cifre: 12 o 13 per EAN-13, 7 o 8 per EAN-8, 11 o 12 per UPC-A');
  if (/itf14/.test(simbolo)) return T('ITF-14: servono 13 o 14 cifre');
  if (/check digit|checksum/i.test(m)) return T('Cifra di controllo sbagliata');
  if (/too long|exceeds|capacity|maximum/i.test(m)) return T('Testo troppo lungo per questo formato');
  if (/invalid character|not valid|illegal|bad character/i.test(m)) return T('Carattere non ammesso in questo formato');
  return m.replace(/^bwipp\.\w+#\d+:\s*/, '').replace(/^Error:\s*/, '');
}

if (typeof module !== 'undefined') module.exports = { MODELLI: MODELLI, testoModello: testoModello, opzioniBwip: opzioniBwip };
