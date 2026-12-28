// Imago — piccoli movimenti: solo in risposta a un tocco o a qualcosa di già riuscito. Con "Rimuovi animazioni" cambiano gli stati, niente si muove.
'use strict';
function fermo() { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }
function anima(el, k, ms, o) { return el.animate(k, Object.assign({ duration: fermo() ? 1 : ms, easing: 'cubic-bezier(.2,.8,.2,1)' }, o, fermo() ? { delay: 0 } : {})).finished.catch(function () { }); }
function annuncia(t) { $('#annuncio').textContent = ''; setTimeout(function () { $('#annuncio').textContent = t; }, 30); }
var SPUNTA = '<svg class="ic spu" aria-hidden="true" viewBox="0 0 24 24"><path pathLength="1" d="m5 12 5 5 9-10"/></svg>';
// cestino con il coperchio a parte: si alza sotto il dito
var CESTINO = '<svg class="ic ces" aria-hidden="true" viewBox="0 0 24 24"><path class="cope" d="M4 7h16M9 7V4h6v3"/><path d="M10 11v6M14 11v6M6 7l1 13h10l1-13"/></svg>';
// attesa: un lettore che scorre sulle barre
var LETTURA = '<span class="lettura" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span>';

/** Copia riuscita: l'icona del tasto diventa ✓ per un momento. Senza tasto o icona resta l'avviso. */
function copiato(b, testo) {
  testo = testo || T('Copiato negli appunti');
  var s = b && b.isConnected && b.querySelector('svg.ic');
  if (!s) return avviso(testo);
  annuncia(testo);
  if (!b._ico) { b._ico = s.outerHTML; }
  clearTimeout(b._t);
  s.outerHTML = SPUNTA;
  anima(b.querySelector('svg.ic'), [{ transform: 'scale(.6)' }, { transform: 'scale(1.18)', offset: .6 }, { transform: 'none' }], 240);
  b._t = setTimeout(function () {
    var x = b.querySelector('svg.ic'); if (!x) return;
    x.outerHTML = b._ico; b._ico = null;
    anima(b.querySelector('svg.ic'), [{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'none' }], 180);
  }, 1300);
}

/** Preferito: la stella si riempie con uno scatto e qualche scintilla; togliendolo si svuota e basta. */
function scattoStella(b) {
  var s = b && b.querySelector('svg.ic'); if (!s || fermo()) return;
  anima(s, [{ transform: 'scale(.5)' }, { transform: 'scale(1.28)', offset: .45 }, { transform: 'scale(.94)', offset: .7 }, { transform: 'none' }], 340, { easing: 'ease-out' });
  var r = s.getBoundingClientRect(), q = document.createElement('div');
  q.className = 'scintille'; q.style.left = r.left + r.width / 2 + 'px'; q.style.top = r.top + r.height / 2 + 'px';
  document.body.appendChild(q);
  for (var i = 0; i < 12; i++) (function (i) {
    var e = document.createElement('i'), pari = i % 2 === 0, a = (i - i % 2) / 12 * 6.283 + (pari ? 0 : .26), d = pari ? 23 : 18;
    e.className = pari ? '' : 'mini'; q.appendChild(e);
    function tr(k, z) { return 'translate(' + Math.cos(a) * d * k + 'px,' + Math.sin(a) * d * k + 'px) scale(' + z + ')'; }
    anima(e, [{ transform: tr(.45, 0) }, { transform: tr(.85, 1), offset: .45 }, { transform: tr(1, 0) }], 460, { delay: 80, fill: 'both', easing: 'ease-out' });
  })(i);
  setTimeout(function () { q.remove(); }, 600);
}

/** Qualcosa non va: il tasto (o il campo) scuote; il motivo resta nell'avviso. */
function scuoti(el) {
  if (!el || fermo()) return;
  anima(el, [0, -7, 6, -5, 4, -2, 0].map(function (x) { return { transform: 'translateX(' + x + 'px)', easing: 'ease-in-out' }; }), 400, { easing: 'linear' });
}

/** NFC riuscito: le onde si fermano e al loro posto si disegna la ✓. */
function ondeFatte(f) {
  var c = f && f.querySelector('.cerchi'); if (!c) return;
  c.classList.add('fatto'); c.innerHTML = SPUNTA;
}

// ---------- gocce che si staccano (tasto Nuovo, tasto Condividi) ----------
function gocce(n) { return '<span class="goc" aria-hidden="true">' + new Array(n + 1).join('<i></i>') + '</span>'; }
function apriGocce(g, si) {
  if (!g || g.classList.contains('si') === si) return;
  g.classList.toggle('si', si);
  var t = g.querySelector('[aria-expanded]'); if (t) t.setAttribute('aria-expanded', si);
}
// un tocco altrove richiude; il tocco sul tasto stesso lo gestisce app.js
document.addEventListener('click', function (ev) {
  $$('.gruppo.si').forEach(function (g) { if (!g.contains(ev.target)) apriGocce(g, false); });
}, true);
