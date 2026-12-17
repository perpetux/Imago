// Imago — elenco dei farmaci AIFA (licenza CC BY 4.0): caricamento, ricerca e aggiornamento automatico.
// L'elenco compatto (dati/aifa.py) arriva dentro l'app (www/dati/aifa.json.gz, messo dal workflow di build) e si aggiorna
// dalla release "aifa" del repository, che un workflow mensile ripubblica solo quando AIFA cambia il suo file.
'use strict';

var Aifa = (function () {
  var BASE = 'https://github.com/perpetux/Imago/releases/download/aifa/';
  var DB_NOME = 'imago', DB_STORE = 'file', CHIAVE = 'aifa';
  var dati = null, caricamento = null;

  // ---------- IndexedDB (il file compresso scaricato) ----------
  function db() {
    return new Promise(function (ok, ko) {
      var r = indexedDB.open(DB_NOME, 1);
      r.onupgradeneeded = function () { r.result.createObjectStore(DB_STORE); };
      r.onsuccess = function () { ok(r.result); };
      r.onerror = function () { ko(r.error); };
    });
  }
  function leggiFile() {
    return db().then(function (d) {
      return new Promise(function (ok) {
        var q = d.transaction(DB_STORE).objectStore(DB_STORE).get(CHIAVE);
        q.onsuccess = function () { ok(q.result || null); };
        q.onerror = function () { ok(null); };
      });
    }).catch(function () { return null; });
  }
  function scriviFile(buf) {
    return db().then(function (d) {
      return new Promise(function (ok, ko) {
        var t = d.transaction(DB_STORE, 'readwrite');
        t.objectStore(DB_STORE).put(buf, CHIAVE);
        t.oncomplete = function () { ok(); };
        t.onerror = function () { ko(t.error); };
      });
    });
  }

  function meta() { try { return JSON.parse(localStorage.getItem('imago.aifa')) || null; } catch (e) { return null; } }
  function salvaMeta(m) { localStorage.setItem('imago.aifa', JSON.stringify(m)); }

  function decomprimi(buf) {
    var s = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Response(s).text().then(function (t) { return JSON.parse(t); });
  }

  /** Elenco dentro l'app (copiato dal workflow di build). */
  function daApp(mApp) {
    // nell'APK il file compresso si chiama aifa.dat (Android scompatta e rinomina gli asset .gz)
    return fetch('dati/aifa.dat').then(function (r) { if (!r.ok) throw new Error('Elenco dei farmaci non disponibile'); return r.arrayBuffer(); })
      .then(decomprimi).then(function (d) {
        var m = meta();
        if (mApp && (!m || m.origine !== 'scaricato' || (mApp.aggiornato || '') > (m.aggiornato || ''))) salvaMeta(Object.assign({ origine: 'app', controllato: m && m.controllato }, mApp));
        return d;
      });
  }

  /** L'elenco in memoria: quello scaricato, se più recente di quello dentro l'app (che arriva con ogni versione). */
  function carica() {
    if (dati) return Promise.resolve(dati);
    if (caricamento) return caricamento;
    caricamento = Promise.all([
      leggiFile(),
      fetch('dati/aifa-meta.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
    ]).then(function (x) {
      var buf = x[0], mApp = x[1], m = meta();
      var scaricato = buf && m && m.origine === 'scaricato' && !(mApp && (mApp.aggiornato || '') > (m.aggiornato || ''));
      if (scaricato) return decomprimi(buf).catch(function () { return null; }).then(function (d) { return d || daApp(mApp); });
      return daApp(mApp);
    }).then(function (d) {
      dati = d; caricamento = null;
      dati.indice = {};
      dati.farmaci.forEach(function (f, i) { dati.indice[f[0]] = i; });
      return dati;
    }, function (e) { caricamento = null; throw e; });
    return caricamento;
  }

  function scheda(f, c) {
    var d = dati.ditte[f[2]] || ['', ''];
    return {
      aic: f[0] + c[0], codFarmaco: f[0], nome: f[1], confezione: c[1], ditta: d[1], codDitta: d[0], atc: f[3], principi: f[4],
      fornitura: dati.forniture[c[2]] || '', forma: dati.forme[c[3]] || '', stato: c[4] === 'S' ? 'Sospesa' : 'Autorizzata',
      altre: f[5].filter(function (x) { return x !== c; }).map(function (x) { return { aic: f[0] + x[0], descr: x[1] }; }),
      fi: 'https://api.aifa.gov.it/aifa-bdf-eif-be/1.0.0/organizzazione/' + d[0] + '/farmaci/' + parseInt(f[0], 10) + '/stampati?ts=FI',
      rcp: 'https://api.aifa.gov.it/aifa-bdf-eif-be/1.0.0/organizzazione/' + d[0] + '/farmaci/' + parseInt(f[0], 10) + '/stampati?ts=RCP'
    };
  }

  /** Confezione dal codice AIC (9 cifre, anche con la A davanti). null se non c'è. */
  function perAic(aic) {
    aic = String(aic || '').toUpperCase().replace(/^A/, '').replace(/\D/g, '');
    if (aic.length !== 9) return Promise.resolve(null);
    return carica().then(function (d) {
      var i = d.indice[aic.slice(0, 6)];
      if (i == null) return null;
      var f = d.farmaci[i], c = f[5].filter(function (x) { return x[0] === aic.slice(6); })[0];
      return c ? scheda(f, c) : null;
    });
  }

  function piega(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }

  /** Farmaci per nome o principio attivo (tutte le parole devono esserci); una riga per farmaco. */
  function cerca(testo, max) {
    var parole = piega(testo).split(/[\s,.;/-]+/).filter(function (p) { return p.length > 1; });
    if (!parole.length) return Promise.resolve([]);
    return carica().then(function (d) {
      var esatti = [], altri = [];
      for (var i = 0; i < d.farmaci.length; i++) {
        var f = d.farmaci[i], n = piega(f[1]), pa = piega(f[4]);
        if (!parole.every(function (p) { return n.indexOf(p) >= 0 || pa.indexOf(p) >= 0; })) continue;
        var r = { codFarmaco: f[0], nome: f[1], principi: f[4], ditta: (d.ditte[f[2]] || [])[1] || '', confezioni: f[5].length, primo: f[0] + f[5][0][0] };
        (n.indexOf(parole[0]) === 0 ? esatti : altri).push(r);
      }
      var ord = function (a, b) { return a.nome.localeCompare(b.nome, 'it'); };
      return esatti.sort(ord).concat(altri.sort(ord)).slice(0, max || 60);
    });
  }

  /** Confezioni di un farmaco, per la scelta dopo una ricerca per nome. */
  function confezioni(codFarmaco) {
    return carica().then(function (d) {
      var i = d.indice[codFarmaco];
      if (i == null) return [];
      var f = d.farmaci[i];
      return f[5].map(function (c) { return scheda(f, c); });
    });
  }

  /** Controlla se c'è un elenco più recente e lo scarica. forza = ignora il limite di un controllo a settimana.
   *  Esito: 'aggiornato' | 'uguale' | 'saltato' | errore. */
  function aggiorna(forza) {
    var m = meta() || {};
    if (!forza && m.controllato && Date.now() - m.controllato < 7 * 864e5) return Promise.resolve('saltato');
    return fetch(BASE + 'aifa-meta.json', { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (nuovo) {
      if (nuovo.sha && nuovo.sha === m.sha) { m.controllato = Date.now(); salvaMeta(m); return 'uguale'; }
      return fetch(BASE + 'aifa.json.gz', { cache: 'no-store' }).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.arrayBuffer();
      }).then(function (buf) {
        return decomprimi(buf).then(function (d) {   // si sostituisce solo un elenco valido
          if (!d || !d.farmaci || d.farmaci.length < 1000) throw new Error('elenco non valido');
          return scriviFile(buf).then(function () {
            dati = null;
            salvaMeta(Object.assign({}, nuovo, { origine: 'scaricato', scaricato: Date.now(), controllato: Date.now() }));
            return 'aggiornato';
          });
        });
      });
    });
  }

  return { carica: carica, perAic: perAic, cerca: cerca, confezioni: confezioni, aggiorna: aggiorna, meta: meta, piega: piega };
})();
