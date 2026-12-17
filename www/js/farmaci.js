// Imago — farmaci del Paese scelto. Elenchi scaricati (dati/farmaci.py, release "farmaci" del repository, aggiornati una
// volta al mese): Italia (AIFA), Francia (BDPM), Stati Uniti (FDA NDC), UE (EMA, solo nomi). Spagna: servizio CIMA online.
'use strict';

var Farmaci = (function () {
  var BASE = 'https://github.com/perpetux/Imago/releases/download/farmaci/';
  var PAESI = [
    { id: 'IT', nome: 'Italia', tipo: 'file' },
    { id: 'FR', nome: 'France', tipo: 'file' },
    { id: 'ES', nome: 'España', tipo: 'online' },
    { id: 'US', nome: 'United States', tipo: 'file' },
    { id: 'EU', nome: T('Unione europea (EMA)'), tipo: 'file' }
  ];
  var cache = {}, caricamenti = {};

  // ---------- Paese ----------
  function paeseDefault() {
    var l = (navigator.language || 'it-IT').toUpperCase().split('-'), reg = l[1] || l[0];
    if (/^(IT|FR|ES|US)$/.test(reg)) return reg;
    if (l[0] === 'IT') return 'IT';
    if (l[0] === 'FR') return 'FR';
    if (l[0] === 'ES') return 'ES';
    return 'EU';
  }
  function paese() { return (window.S && S.imp && S.imp.paeseFarmaci) || paeseDefault(); }
  function info(p) { return PAESI.filter(function (x) { return x.id === (p || paese()); })[0] || PAESI[0]; }

  // ---------- archivio (IndexedDB) ----------
  function db() {
    return new Promise(function (ok, ko) {
      var r = indexedDB.open('imago', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('file'); };
      r.onsuccess = function () { ok(r.result); };
      r.onerror = function () { ko(r.error); };
    });
  }
  function leggiFile(k) {
    return db().then(function (d) {
      return new Promise(function (ok) {
        var q = d.transaction('file').objectStore('file').get(k);
        q.onsuccess = function () { ok(q.result || null); };
        q.onerror = function () { ok(null); };
      });
    }).catch(function () { return null; });
  }
  function scriviFile(k, v) {
    return db().then(function (d) {
      return new Promise(function (ok, ko) {
        var t = d.transaction('file', 'readwrite');
        t.objectStore('file').put(v, k);
        t.oncomplete = function () { ok(); };
        t.onerror = function () { ko(t.error); };
      });
    });
  }
  function meta(p) { try { return JSON.parse(localStorage.getItem('imago.farmaci.' + (p || paese()))) || null; } catch (e) { return null; } }
  function salvaMeta(p, m) { localStorage.setItem('imago.farmaci.' + p, JSON.stringify(m)); }

  function decomprimi(buf) {
    var s = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Response(s).text().then(function (t) { return JSON.parse(t); });
  }

  /** Elenco del Paese in memoria; null se non è ancora stato scaricato (o se il Paese è online). */
  function carica(p) {
    p = p || paese();
    if (info(p).tipo !== 'file') return Promise.resolve(null);
    if (cache[p]) return Promise.resolve(cache[p]);
    if (caricamenti[p]) return caricamenti[p];
    caricamenti[p] = leggiFile('farmaci-' + p).then(function (buf) {
      if (!buf) return null;
      return decomprimi(buf).then(function (d) {
        // indice: ogni codice (principale e alternativi) -> [farmaco, confezione]
        d.idx = {}; d.perId = {};
        d.farmaci.forEach(function (f, i) {
          d.perId[f[0]] = i;
          f[5].forEach(function (c, j) { d.idx[c[0]] = [i, j]; (c[5] || []).forEach(function (k) { d.idx[k] = [i, j]; }); });
        });
        cache[p] = d;
        return d;
      });
    }).then(function (d) { delete caricamenti[p]; return d; }, function (e) { delete caricamenti[p]; throw e; });
    return caricamenti[p];
  }
  function presente(p) { p = p || paese(); return info(p).tipo === 'online' || !!(meta(p) && meta(p).scaricato); }

  /** Controlla e scarica l'elenco del Paese. forza = ignora il limite di un controllo a settimana.
   *  Esito: 'aggiornato' | 'uguale' | 'saltato' | 'online'. */
  function aggiorna(forza, p) {
    p = p || paese();
    if (info(p).tipo !== 'file') return Promise.resolve('online');
    var m = meta(p) || {};
    if (!forza && m.scaricato && m.controllato && Date.now() - m.controllato < 7 * 864e5) return Promise.resolve('saltato');
    return fetch(BASE + 'farmaci-' + p + '-meta.json', { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (nuovo) {
      if (m.scaricato && nuovo.sha && nuovo.sha === m.sha) { m.controllato = Date.now(); salvaMeta(p, m); return 'uguale'; }
      return fetch(BASE + 'farmaci-' + p + '.json.gz', { cache: 'no-store' }).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.arrayBuffer();
      }).then(function (buf) {
        return decomprimi(buf).then(function (d) {   // si sostituisce solo un elenco valido
          if (!d || d.paese !== p || !d.farmaci || d.farmaci.length < 100) throw new Error(T('elenco non valido'));
          return scriviFile('farmaci-' + p, buf).then(function () {
            delete cache[p];
            salvaMeta(p, Object.assign({}, nuovo, { scaricato: Date.now(), controllato: Date.now() }));
            return 'aggiornato';
          });
        });
      });
    });
  }

  function piega(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }

  // ---------- schede (stesso formato per tutti i Paesi) ----------
  function modello(t, x) { return t ? t.replace(/\{(\w+)\}/g, function (_, k) { return encodeURIComponent(x[k] == null ? '' : x[k]); }) : ''; }
  function schedaDa(d, f, c) {
    var dit = d.ditte[f[2]] || ['', ''], link = d.link || {};
    var x = { f: f[0], fn: String(parseInt(f[0], 10) || f[0]), d: dit[0], c: c ? c[0] : '' };
    return {
      paese: d.paese, fonte: d.fonte, licenza: d.licenza, aggiornato: d.aggiornato,
      etichetta: d.codice, codice: c ? c[0] : '', mostrato: c ? (d.prefisso || '') + c[0] : '',
      id: f[0], nome: f[1], confezione: c ? c[1] : '', ditta: dit[1], atc: f[3], principi: f[4],
      fornitura: c ? d.forniture[c[2]] || '' : '', forma: c ? d.forme[c[3]] || '' : '',
      stato: (c ? c[4] : f[7]) === 'S' ? 'sospesa' : (c ? c[4] : f[7]) === 'R' ? 'ritirata' : 'autorizzata',
      altre: c ? f[5].filter(function (y) { return y !== c; }).map(function (y) { return { codice: y[0], mostrato: (d.prefisso || '') + y[0], descr: y[1] }; }) : [],
      link: { scheda: f[6] || modello(link.scheda, x), fi: modello(link.fi, x), rcp: modello(link.rcp, x) },
      code32: d.paese === 'IT' && c ? c[0] : ''
    };
  }

  /** Codici da provare per un valore letto: così, senza zeri iniziali, UPC-A e GTIN senza cifra di controllo. */
  function candidati(v) {
    var s = String(v || '').toUpperCase().replace(/^A(?=\d{9}$)/, '').replace(/[\s-]/g, ''), l = [s];
    var nz = s.replace(/^0+/, ''); l.push(nz);
    if (/^\d{12,14}$/.test(s)) { l.push(nz.slice(0, -1)); l.push(nz.slice(1, -1)); }   // GTIN/UPC: senza controllo; NDC dentro l'UPC-A "3…"
    return l.filter(function (x, i) { return x && l.indexOf(x) === i; });
  }

  // ---------- Spagna: CIMA (AEMPS), online ----------
  var CIMA = 'https://cima.aemps.es/cima/rest/';
  function cnDa(v) {
    var s = String(v || '').replace(/\D/g, '');
    if (/^0?847000\d{7}$/.test(s)) return s.replace(/^0?847000/, '').slice(0, 6);   // EAN-13 / GTIN-14 spagnolo
    if (/^\d{6,7}$/.test(s)) return s.slice(0, 6);
    return '';
  }
  function schedaCima(m, cn) {
    var pres = (m.presentaciones || []), c = pres.filter(function (x) { return x.cn === cn; })[0] || pres[0] || {};
    var doc = function (t) { var x = (m.docs || []).filter(function (d) { return d.tipo === t; })[0]; return x ? x.urlHtml || x.url : ''; };
    return {
      paese: 'ES', fonte: 'AEMPS, CIMA', licenza: 'AEMPS', aggiornato: '', etichetta: 'CN', codice: c.cn || cn || '', mostrato: c.cn || cn || '',
      id: m.nregistro, nome: m.nombre, confezione: c.nombre || '', ditta: m.labtitular || '', atc: ((m.atcs || []).slice(-1)[0] || {}).codigo || '',
      principi: m.pactivos || (m.principiosActivos || []).map(function (p) { return p.nombre; }).join(', '),
      fornitura: m.cpresc || '', forma: (m.formaFarmaceutica || {}).nombre || '', stato: m.estado && m.estado.rev ? 'ritirata' : 'autorizzata',
      altre: pres.filter(function (x) { return x !== c; }).map(function (x) { return { codice: x.cn, mostrato: x.cn, descr: x.nombre }; }),
      link: { scheda: 'https://cima.aemps.es/cima/publico/detalle.html?nregistro=' + m.nregistro, fi: doc(2), rcp: doc(1) }, code32: ''
    };
  }
  function getJson(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }); }

  // ---------- interfaccia ----------
  /** Scheda dal codice di una confezione (AIC, CIP13/CIP7, NDC, CN, GTIN del DataMatrix…). null se non c'è. */
  function perCodice(v, p) {
    p = p || paese();
    if (p === 'ES') {
      var cn = cnDa(v);
      if (!cn) return Promise.resolve(null);
      return getJson(CIMA + 'medicamento?cn=' + cn).then(function (m) { return m && m.nregistro ? schedaCima(m, cn) : null; }, function () { return null; });
    }
    return carica(p).then(function (d) {
      if (!d) return null;
      var c = candidati(v).map(function (k) { return d.idx[k]; }).filter(Boolean)[0];
      return c ? schedaDa(d, d.farmaci[c[0]], d.farmaci[c[0]][5][c[1]]) : null;
    });
  }

  /** Farmaci per nome o principio attivo; una riga per farmaco. */
  function cerca(testo, max) {
    var p = paese(), parole = piega(testo).split(/[\s,.;/-]+/).filter(function (x) { return x.length > 1; });
    if (!parole.length) return Promise.resolve([]);
    if (p === 'ES') {
      return getJson(CIMA + 'medicamentos?nombre=' + encodeURIComponent(testo.trim()) + '&pagina=1').then(function (j) {
        return (j.resultados || []).slice(0, max || 60).map(function (m) { return { id: m.nregistro, nome: m.nombre, principi: m.pactivos || '', ditta: m.labtitular || '', n: null }; });
      });
    }
    return carica(p).then(function (d) {
      if (!d) throw Object.assign(new Error(T('elenco da scaricare')), { code: 'manca' });
      var primi = [], altri = [];
      for (var i = 0; i < d.farmaci.length; i++) {
        var f = d.farmaci[i], n = piega(f[1]), pa = piega(f[4]);
        if (!parole.every(function (x) { return n.indexOf(x) >= 0 || pa.indexOf(x) >= 0; })) continue;
        var r = { id: f[0], nome: f[1], principi: f[4], ditta: (d.ditte[f[2]] || [])[1] || '', n: f[5].length };
        (n.indexOf(parole[0]) === 0 ? primi : altri).push(r);
        if (primi.length >= 400) break;
      }
      var ord = function (a, b) { return a.nome.localeCompare(b.nome); };
      return primi.sort(ord).concat(altri.sort(ord)).slice(0, max || 60);
    });
  }

  /** Confezioni di un farmaco (per la scelta dopo una ricerca per nome). */
  function confezioni(id) {
    var p = paese();
    if (p === 'ES') return getJson(CIMA + 'medicamento?nregistro=' + encodeURIComponent(id)).then(function (m) { return (m.presentaciones || []).map(function (c) { return schedaCima(m, c.cn); }); });
    return carica(p).then(function (d) {
      var i = d && d.perId[id];
      if (i == null) return [];
      var f = d.farmaci[i];
      return f[5].length ? f[5].map(function (c) { return schedaDa(d, f, c); }) : [schedaDa(d, f, null)];
    });
  }

  return { PAESI: PAESI, paese: paese, info: info, presente: presente, carica: carica, aggiorna: aggiorna, meta: meta,
    perCodice: perCodice, cerca: cerca, confezioni: confezioni, piega: piega, candidati: candidati, cnDa: cnDa };
})();
