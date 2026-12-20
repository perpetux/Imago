/* Archivio sul telefono (IndexedDB "imago"):
   - "file": elenchi dei farmaci (farmaci.js);
   - "dati": cronologia (chiave "storia").
   Fino alla 1.0.1 la cronologia stava in localStorage ("imago.storia", circa 5 MB in tutto): con molte schede
   di prodotti si riempiva e smetteva di salvarsi senza avvisare. Alla prima apertura viene spostata qui.
   Se IndexedDB non funziona si resta su localStorage. */
'use strict';

var Archivio = (function () {
  var NOME = 'imago', VERSIONE_DB = 2, VECCHIA = 'imago.storia';
  var aperto = null;

  function db() {
    if (!aperto) {
      aperto = new Promise(function (ok, ko) {
        if (!window.indexedDB) { ko(new Error('IndexedDB assente')); return; }
        var r;
        try { r = indexedDB.open(NOME, VERSIONE_DB); } catch (e) { ko(e); return; }
        r.onupgradeneeded = function () {
          var d = r.result;
          if (!d.objectStoreNames.contains('file')) d.createObjectStore('file');
          if (!d.objectStoreNames.contains('dati')) d.createObjectStore('dati');
        };
        r.onsuccess = function () {
          var d = r.result;
          d.onversionchange = function () { d.close(); aperto = null; };
          ok(d);
        };
        r.onerror = function () { ko(r.error); };
        r.onblocked = function () { ko(new Error('IndexedDB bloccato')); };
      });
      aperto.catch(function () { aperto = null; });
    }
    return aperto;
  }

  function leggi(spazio, k) {
    return db().then(function (d) {
      return new Promise(function (ok, ko) {
        var q = d.transaction(spazio).objectStore(spazio).get(k);
        q.onsuccess = function () { ok(q.result); };
        q.onerror = function () { ko(q.error); };
      });
    });
  }
  function scrivi(spazio, k, v) {
    return db().then(function (d) {
      return new Promise(function (ok, ko) {
        var t = d.transaction(spazio, 'readwrite');
        t.objectStore(spazio).put(v, k);
        t.oncomplete = function () { ok(); };
        t.onerror = function () { ko(t.error); };
        t.onabort = function () { ko(t.error || new Error('scrittura annullata')); };
      });
    });
  }

  // ---------- cronologia ----------
  var soloLocale = false;   // IndexedDB non disponibile: si usa localStorage come prima
  var pronta = null;        // promessa del primo caricamento
  var inCorso = null, ancora = null; // scritture una alla volta, l'ultima vince
  var suErrore = null;

  function vecchia() {
    try { var v = JSON.parse(localStorage.getItem(VECCHIA)); return Array.isArray(v) ? v : null; } catch (e) { return null; }
  }

  /** Cronologia salvata (array, la più recente in testa). Sposta quella vecchia di localStorage alla prima volta. */
  function caricaStoria() {
    if (pronta) return pronta;
    pronta = leggi('dati', 'storia').then(function (l) {
      var v = vecchia();
      if (Array.isArray(l)) {
        if (v) { try { localStorage.removeItem(VECCHIA); } catch (e) { } } // spostamento finito a metà in una versione precedente
        return l;
      }
      if (!v) return [];
      return scrivi('dati', 'storia', v).then(function () {
        try { localStorage.removeItem(VECCHIA); } catch (e) { }
        return v;
      });
    }).catch(function () {
      soloLocale = true;
      return vecchia() || [];
    });
    return pronta;
  }

  function scriviOra(l) {
    if (soloLocale) {
      try { localStorage.setItem(VECCHIA, JSON.stringify(l)); return Promise.resolve(); } catch (e) { return Promise.reject(e); }
    }
    return scrivi('dati', 'storia', l);
  }

  /** Salva la cronologia. Le chiamate ravvicinate diventano una sola scrittura con l'ultimo stato. */
  function salvaStoria(l) {
    ancora = l;
    if (inCorso) return inCorso;
    inCorso = (pronta || caricaStoria()).then(function giro() {
      var x = ancora; ancora = null;
      return scriviOra(x).catch(function (e) { if (suErrore) suErrore(e); }).then(function () {
        if (ancora) return giro();
      });
    }).then(function () { inCorso = null; }, function () { inCorso = null; });
    return inCorso;
  }

  return {
    db: db, leggi: leggi, scrivi: scrivi,
    caricaStoria: caricaStoria, salvaStoria: salvaStoria,
    suErrore: function (f) { suErrore = f; },
    locale: function () { return soloLocale; }
  };
})();
