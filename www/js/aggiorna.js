// Imago — aggiornamento della versione GitHub. A ogni apertura (e al ritorno dopo mezz'ora) legge l'ultima Release
// ufficiale (tag v*, mai le pre-release); le build di prova (DI_PROVA) leggono invece la pre-release "ultima". Se è più nuova compare una barra con "Aggiorna ora", che scarica l'APK e apre
// l'installatore di Android (Aggiornamento.java). Senza rete non dice nulla. Per il Play Store va tolto.
'use strict';

var Aggiorna = (function () {
  var API = 'https://api.github.com/repos/perpetux/Imago/releases/';
  var nuova = null, pct = -1, nascostaDa = 0;

  function attivo() { return Nativo.nativo || !!window.AggProva; }
  /* 1.10.0 > 1.9.3 */
  function maggiore(a, b) {
    var x = String(a).split('.'), y = String(b).split('.');
    for (var i = 0; i < 3; i++) { var d = (+x[i] || 0) - (+y[i] || 0); if (d) return d > 0; }
    return false;
  }
  // versione più nuova, oppure stessa versione con una build più nuova (chi ha una build di prova); mai un ribasso
  function valida(n) { return BUILD ? n.b > +BUILD && !maggiore(VERSIONE, n.v) : maggiore(n.v, VERSIONE); }

  function controlla() {
    return fetch(API + (DI_PROVA ? 'tags/ultima' : 'latest'), { headers: { Accept: 'application/vnd.github+json' } }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (r) {
      nuova = null;
      if (r && !r.draft && (DI_PROVA || !r.prerelease)) (r.assets || []).forEach(function (a) {
        var m = /^imago-([\d.]+)-(\d+)\.apk$/.exec(a.name);
        if (!m) return;
        var n = { v: m[1], b: +m[2], url: a.browser_download_url, mb: Math.round(a.size / 1048576) };
        if (valida(n)) nuova = n;
      });
      return nuova;
    });
  }

  // la freccia che scende nel vassoio; il ✓ è quello di movimento.js
  var FRECCIA = '<svg class="ic" aria-hidden="true" viewBox="0 0 24 24"><g class="fre"><path d="M12 4v11M7 10l5 5 5-5"/></g><path d="M5 20h14"/></svg>';
  function tasto(icona, t) {
    var b = $('[data-agg="ora"]', $('#agg-barra'));
    if (b.dataset.st !== icona) { b.dataset.st = icona; b.innerHTML = (icona === 'fatto' ? SPUNTA : FRECCIA) + '<b></b>'; }
    b.classList.toggle('scende', pct >= 0); b.style.setProperty('--pct', Math.max(0, pct) + '%');
    $('b', b).textContent = t;
  }

  function chiudi() { $('#agg-barra').classList.remove('on'); }
  function mostra() {
    var b = $('#agg-barra');
    $('span', b).textContent = T('Nuova versione') + ' ' + nuova.v + (DI_PROVA ? ' (' + nuova.b + ')' : '');
    testo();
    $('[data-agg="chiudi"]', b).setAttribute('aria-label', T('Chiudi'));
    b.classList.add('on');
  }
  function testo() { tasto('scarica', pct >= 0 ? pct + '%' : T('Aggiorna ora')); }
  function finito() { pct = -1; tasto('fatto', '100%'); setTimeout(function () { if (pct < 0) testo(); }, 1600); }

  function installa() {
    if (!nuova || pct >= 0) return;
    Nativo.aggPuoInstallare().then(function (r) {
      if (!r || !r.value) { avviso(T('Consenti l\'installazione di app')); return Nativo.aggPermesso(); }
      pct = 0; mostra(); testo();
      return Nativo.aggScarica(nuova.url).then(finito);
    }).catch(function () { pct = -1; testo(); avviso(T('Download non riuscito')); });
  }

  function apertura() {
    if (!attivo() || pct >= 0) return;
    controlla().then(function (n) { if (n) mostra(); else chiudi(); }, function () { });
  }

  // tasto nelle Impostazioni
  function cerca(t) {
    t.disabled = true; t.classList.add('gira');
    controlla().then(function (n) {
      if (n) { history.back(); mostra(); } else avviso(T('Nessun aggiornamento'));
    }, function () { scuoti(t); avviso(T('Nessuna connessione a Internet')); }).then(function () { t.disabled = false; t.classList.remove('gira'); });
  }

  Nativo.suAggiornamento(function (d) { pct = d.pct; testo(); });
  $('#agg-barra').addEventListener('click', function (ev) {
    var t = ev.target.closest('[data-agg]');
    if (!t) return;
    if (t.dataset.agg === 'ora') installa(); else chiudi();
  });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') { nascostaDa = Date.now(); return; }
    if (nascostaDa && Date.now() - nascostaDa > 18e5) apertura();
  });
  setTimeout(apertura, 1500);

  return { attivo: attivo, cerca: cerca, apertura: apertura, maggiore: maggiore };
})();
