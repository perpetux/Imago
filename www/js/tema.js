// Imago — tema chiaro, scuro o come il telefono.
'use strict';

var Tema = (function () {
  var sistema = !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
  function scelto() { return localStorage.getItem('imago.tema') || 'auto'; }
  function scuro() { return scelto() === 'scuro' || scelto() === 'auto' && sistema; }
  function applica() {
    var s = scuro(), m = document.querySelector('meta[name="theme-color"]');
    document.documentElement.dataset.tema = s ? 'scuro' : 'chiaro';
    if (m) m.content = s ? '#181512' : '#f7f3ec';
    if (window.Nativo) Nativo.barre(s);
    segna();
  }
  function cambia(t) { localStorage.setItem('imago.tema', t); applica(); }
  /** Aggiorna l'interruttore senza ridisegnare il foglio, altrimenti non scorre. */
  function segna() {
    var a = document.querySelector('[data-tema-scelta="auto"]'), n = document.querySelector('[data-tema-scelta="notte"]');
    if (!a || !n) return;
    a.classList.toggle('on', scelto() === 'auto'); a.setAttribute('aria-pressed', scelto() === 'auto');
    n.classList.toggle('si', scuro()); n.setAttribute('aria-checked', scuro());
  }
  function riga() {
    var a = scelto() === 'auto', s = scuro();
    return '<div class="si"><span>' + T('Tema') + '</span><button class="chip' + (a ? ' on' : '') + '" data-tema-scelta="auto" aria-pressed="' + a + '">' + T('Auto') + '</button>' +
      '<button class="gno' + (s ? ' si' : '') + '" data-tema-scelta="notte" role="switch" aria-checked="' + s + '" aria-label="' + T('Tema scuro') + '"><i class="notte"></i>' +
      '<svg class="ste" viewBox="0 0 44 36" aria-hidden="true"><path d="M8 3l1 3 3 1-3 1-1 3-1-3-3-1 3-1zM33 17l1.2 3.3 3.3 1.2-3.3 1.2L33 26l-1.2-3.3-3.3-1.2 3.3-1.2z"/><circle cx="21" cy="12" r="1.3"/><circle cx="15" cy="27" r="1.6"/><circle cx="35" cy="6" r="1.2"/></svg>' +
    '<svg class="nub" viewBox="0 0 62 32" aria-hidden="true"><g fill="#fff" opacity=".55"><circle cx="14" cy="24" r="10"/><circle cx="30" cy="17" r="11"/><circle cx="50" cy="11" r="13"/><path d="M8 20h54v14H8z"/></g><g fill="#fff"><circle cx="12" cy="30" r="8"/><circle cx="26" cy="26" r="9"/><circle cx="42" cy="23" r="10"/><circle cx="58" cy="18" r="11"/><path d="M12 27h50v8H12z"/></g></svg>' +
    '<span class="so"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="20.5" fill="#dcdfe6"/><g fill="#a9b0bf"><circle cx="14" cy="14" r="5"/><circle cx="27" cy="23" r="4.2"/><circle cx="15" cy="28" r="2.8"/><circle cx="26" cy="11" r="1.8"/></g></svg></span></button></div>';
  }
  function tocca(q) {
    if (q === 'notte') cambia(scuro() ? 'chiaro' : 'scuro');
    else cambia(scelto() !== 'auto' ? 'auto' : scuro() ? 'scuro' : 'chiaro');
  }
  if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function (e) { sistema = e.matches; applica(); });
  function avvia() { // la WebView non sempre conosce il tema del telefono: si chiede ad Android
    applica();
    Nativo.temaSistema().then(function (r) { if (r && r.scuro != null) { sistema = r.scuro; applica(); } }, function () { });
  }
  return { avvia: avvia, riga: riga, tocca: tocca, scuro: scuro };
})();
