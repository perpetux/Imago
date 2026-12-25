/* Archivio sul telefono (IndexedDB "imago"):
   - "file": elenchi dei farmaci (farmaci.js);
   - "dati": cronologia (chiave "storia").
   Fino alla 1.0.1 la cronologia stava in localStorage ("imago.storia", circa 5 MB in tutto): con molte schede
   di prodotti si riempiva e smetteva di salvarsi senza avvisare. Alla prima apertura viene spostata qui.
   Se IndexedDB non funziona si resta su localStorage. */
'use strict';

var Archivio = (function () {
  var NOME = 'imago', VERSIONE_DB = 2, VECCHIA = 'imago.storia';
  var ATTESA_APERTURA = 5000;
  var aperto = null;

  function db() {
    if (!aperto) {
      aperto = new Promise(function (ok, ko) {
        if (!window.indexedDB) { ko(new Error('IndexedDB assente')); return; }
        var r, scaduto = false;
        var timer = setTimeout(function () { scaduto = true; ko(new Error('IndexedDB non risponde')); }, ATTESA_APERTURA);
        try { r = indexedDB.open(NOME, VERSIONE_DB); } catch (e) { clearTimeout(timer); ko(e); return; }
        r.onupgradeneeded = function () {
          var d = r.result;
          if (!d.objectStoreNames.contains('file')) d.createObjectStore('file');
          if (!d.objectStoreNames.contains('dati')) d.createObjectStore('dati');
        };
        r.onsuccess = function () {
          var d = r.result;
          clearTimeout(timer);
          if (scaduto) { d.close(); return; }
          d.onversionchange = function () { d.close(); aperto = null; };
          d.onclose = function () { aperto = null; }; // chiuso dal sistema: la prossima richiesta lo riapre
          ok(d);
        };
        r.onerror = function () { clearTimeout(timer); ko(r.error); };
        r.onblocked = function () { ko(new Error('IndexedDB bloccato')); };
      });
      aperto.catch(function () { aperto = null; });
    }
    return aperto;
  }

  /** Esegue f; se la connessione si è persa la riapre e riprova una volta (non a memoria piena). */
  function conRipresa(f) {
    return db().then(f).catch(function (e) {
      if (e && (e.name === 'QuotaExceededError' || e.message === 'IndexedDB non risponde')) throw e;
      aperto = null;
      return db().then(f);
    });
  }
  function leggi(spazio, k) {
    return conRipresa(function (d) {
      return new Promise(function (ok, ko) {
        var q = d.transaction(spazio).objectStore(spazio).get(k);
        q.onsuccess = function () { ok(q.result); };
        q.onerror = function () { ko(q.error); };
      });
    });
  }
  function scrivi(spazio, k, v) {
    return conRipresa(function (d) {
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
  var suErrore = null, suRiserva = null;

  var copiaLocale = false;  // c'è ancora una copia in localStorage, da togliere dopo la prima scrittura riuscita

  function vecchia() {
    try { var v = JSON.parse(localStorage.getItem(VECCHIA)); return Array.isArray(v) ? v : null; } catch (e) { return null; }
  }
  function togliVecchia() { try { localStorage.removeItem(VECCHIA); copiaLocale = false; } catch (e) { } }

  /** Solo voci utilizzabili: una rovinata non deve impedire di aprire la cronologia. */
  function valide(l) {
    return l.filter(function (e) { return e && typeof e === 'object' && e.id != null; }).map(function (e) {
      if (e.testo != null && typeof e.testo !== 'string') e.testo = String(e.testo);
      return e;
    });
  }
  /** Le due copie insieme, senza doppioni (vale quella in IndexedDB), dalla più recente. */
  function unisci(l, v) {
    var visti = {};
    l.forEach(function (e) { visti[e.id] = true; });
    return v.filter(function (e) { return !visti[e.id]; }).concat(l).sort(function (a, b) { return (b.ora || 0) - (a.ora || 0); });
  }
  /** Al massimo "max" voci non preferite, le più recenti; i preferiti restano sempre. */
  function sfoltisci(l, max) {
    if (l.length <= max) return l;
    var n = 0;
    return l.filter(function (e) { return e.preferito || ++n <= max; });
  }

  /** Cronologia salvata (array, la più recente in testa). Sposta quella vecchia di localStorage alla prima volta. */
  function caricaStoria() {
    if (pronta) return pronta;
    pronta = leggi('dati', 'storia').then(function (l) {
      var v = vecchia();
      l = Array.isArray(l) ? valide(l) : null;
      if (!v) return l || [];
      // copia in localStorage: cronologia della 1.0.1 oppure scansioni fatte mentre IndexedDB non si apriva
      copiaLocale = true;
      v = valide(v);
      var tutte = l ? unisci(l, v) : v;
      return scrivi('dati', 'storia', tutte).then(togliVecchia, function (e) {
        if (!l) throw e;                 // prima apertura: si resta su localStorage
        if (suErrore) suErrore(e);       // la copia resta dov'è e si riprova al prossimo salvataggio
      }).then(function () { return tutte; });
    }).catch(function (e) {
      soloLocale = true;
      var locali = valide(vecchia() || []);
      if (suRiserva && !locali.length) suRiserva(e); // niente da mostrare: la cronologia c'è ma non si legge
      return locali;
    });
    return pronta;
  }

  function scriviOra(l) {
    if (soloLocale) {
      try { localStorage.setItem(VECCHIA, JSON.stringify(l)); return Promise.resolve(); } catch (e) { return Promise.reject(e); }
    }
    return scrivi('dati', 'storia', l).then(function () { if (copiaLocale) togliVecchia(); });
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
    sfoltisci: sfoltisci,
    suErrore: function (f) { suErrore = f; },
    /** Chiamata se all'avvio IndexedDB non si apre e non c'è niente da mostrare. */
    suRiserva: function (f) { suRiserva = f; },
    locale: function () { return soloLocale; }
  };
})();
