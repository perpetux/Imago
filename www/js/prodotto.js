// Imago — scheda prodotto dai dati di Open Food Facts (e Open Beauty/Pet Food/Products Facts).
// Dati © Open Food Facts contributors, Open Database License (ODbL). Nomi e rischi degli additivi in vendor/off-dati.js.
'use strict';

var FONTI_OFF = [
  ['https://world.openfoodfacts.org', 'Open Food Facts', 'cibo'],
  ['https://world.openbeautyfacts.org', 'Open Beauty Facts', 'cosmetico'],
  ['https://world.openpetfoodfacts.org', 'Open Pet Food Facts', 'animali'],
  ['https://world.openproductsfacts.org', 'Open Products Facts', 'oggetto']
];
var CAMPI_OFF = 'product_name,product_name_it,generic_name_it,brands,quantity,image_front_small_url,nutriscore_grade,nova_group,' +
  'ecoscore_grade,allergens_tags,traces_tags,additives_tags,labels_tags,ingredients_text_it,ingredients_text,nutriments,' +
  'nutrient_levels,ingredients_analysis_tags';

// i 14 allergeni da dichiarare in etichetta nell'UE (Reg. 1169/2011, allegato II)
var ALLERGENI_UE = ['en:gluten', 'en:crustaceans', 'en:eggs', 'en:fish', 'en:peanuts', 'en:soybeans', 'en:milk', 'en:nuts',
  'en:celery', 'en:mustard', 'en:sesame-seeds', 'en:sulphur-dioxide-and-sulphites', 'en:lupin', 'en:molluscs'];
var COL_LIV = { a: '#038141', b: '#85BB2F', c: '#FECB02', d: '#EE8100', e: '#E63E11' };
// Green-Score (ex Eco-Score): da A+ a F
var COL_ECO = { 'a-plus': ['A+', '#00512A'], a: ['A', '#038141'], b: ['B', '#85BB2F'], c: ['C', '#FECB02'], d: ['D', '#EE8100'], e: ['E', '#E63E11'], f: ['F', '#A0230F'] };

var FASCE = { adults: 'adulti', elderly: 'anziani', adolescents: 'adolescenti', children: 'bambini', toddlers: 'bambini piccoli', infants: 'lattanti' };

function nomeAllergene(t) {
  var n = (window.OFF_ALL && OFF_ALL[t]) || t.replace(/^\w\w:/, '').replace(/-/g, ' ');
  return n.charAt(0).toUpperCase() + n.slice(1);
}
function codiceAdditivo(t) { return String(t).replace(/^\w\w:/, '').toLowerCase(); }

/** Cerca il codice nelle quattro banche dati Open Facts, in ordine. null = non trovato. */
function cercaOff(codice) {
  var i = 0;
  function prova() {
    if (i >= FONTI_OFF.length) return Promise.resolve(null);
    var f = FONTI_OFF[i++];
    return fetch(f[0] + '/api/v2/product/' + encodeURIComponent(codice) + '.json?fields=' + CAMPI_OFF, { headers: { 'User-Agent': 'Imago/' + VERSIONE + ' (Android; github.com/perpetux/Imago)' } })
      .then(function (r) { if (!r.ok && r.status !== 404) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) {
        return j && j.status === 1 && j.product ? { p: j.product, fonte: f[1], sito: f[0], tipo: f[2], codice: codice, ora: Date.now() } : prova();
      });
  }
  return prova();
}

/** Valutazione 0–100: 60% qualità nutrizionale (Nutri-Score), 30% additivi (rischio EFSA), 10% biologico.
 *  Con un additivo a rischio alto non supera 49. Senza Nutri-Score: nessuna valutazione. */
function valutaProdotto(p) {
  var ns = { a: 100, b: 75, c: 50, d: 25, e: 0 }[String(p.nutriscore_grade || '').toLowerCase()];
  if (ns == null) return null;
  var alto = [], medio = [];
  (p.additives_tags || []).forEach(function (t) {
    var a = window.OFF_ADD && OFF_ADD[codiceAdditivo(t)];
    if (a && a.r === 2) alto.push(t); else if (a && a.r === 1) medio.push(t);
  });
  var bio = (p.labels_tags || []).some(function (t) { return /(^|:)(organic|eu-organic|bio|ab-agriculture-biologique)$/.test(t); });
  var vAdd = Math.max(0, 100 - 50 * alto.length - 20 * medio.length);
  var v = Math.round(0.6 * ns + (p.additives_tags ? 0.3 * vAdd : 0.3 * 100) + 0.1 * (bio ? 100 : 0));
  if (alto.length) v = Math.min(v, 49);
  return { v: v, nutri: ns, additivi: vAdd, bio: bio, alto: alto.length, medio: medio.length };
}
function livelloVal(v) {
  return v >= 75 ? ['Eccellente', COL_LIV.a] : v >= 50 ? ['Buono', COL_LIV.b] : v >= 25 ? ['Mediocre', COL_LIV.d] : ['Scarso', COL_LIV.e];
}

function htmlProdotto(x, allergeniMiei) {
  var p = x.p, nome = p.product_name_it || p.product_name || p.generic_name_it || 'Senza nome';
  var sotto = [p.brands && String(p.brands).split(',')[0].trim(), p.quantity].filter(Boolean).join(' · ');
  var h = '<div class="prod">';
  h += '<div class="prod-testa">' + (p.image_front_small_url ? '<img src="' + h_(p.image_front_small_url) + '" alt="" onerror="this.style.visibility=\'hidden\'">' : '<span class="prod-noimg">' + I('carrello') + '</span>') +
    '<div><b>' + h_(nome) + '</b><small>' + h_(sotto) + '</small></div></div>';

  // allergeni scelti dall'utente
  var tutti = (p.allergens_tags || []), tracce = (p.traces_tags || []);
  var miei = (allergeniMiei || []).filter(function (a) { return tutti.indexOf(a) >= 0; });
  var mieiTr = (allergeniMiei || []).filter(function (a) { return tracce.indexOf(a) >= 0 && tutti.indexOf(a) < 0; });
  if (miei.length) h += '<div class="avviso forte">' + I('avviso') + '<span>Contiene ' + h_(miei.map(nomeAllergene).join(', ').toLowerCase()) + '</span></div>';
  if (mieiTr.length) h += '<div class="avviso">' + I('avviso') + '<span>Può contenere tracce di ' + h_(mieiTr.map(nomeAllergene).join(', ').toLowerCase()) + '</span></div>';

  // valutazione
  var val = x.tipo === 'cibo' ? valutaProdotto(p) : null;
  if (val) {
    var lv = livelloVal(val.v);
    h += '<div class="val"><div class="val-cerchio" style="--c:' + lv[1] + ';--p:' + val.v + '"><b>' + val.v + '</b><small>/100</small></div>' +
      '<div class="val-t"><b>' + lv[0] + '</b><small>Nutrizione ' + val.nutri + ' · Additivi ' + val.additivi + ' · Bio ' + (val.bio ? 'sì' : 'no') + '</small><em>Valutazione di Imago</em></div></div>';
  }

  // Nutri-Score, NOVA, Green-Score
  var ns = String(p.nutriscore_grade || '').toLowerCase(), eco = String(p.ecoscore_grade || '').toLowerCase(), nova = +p.nova_group || 0;
  var badge = '';
  if (COL_LIV[ns]) badge += '<div class="bdg"><span>Nutri-Score</span><div class="lettere">' + 'abcde'.split('').map(function (l) { return '<i' + (l === ns ? ' class="on"' : '') + ' style="background:' + COL_LIV[l] + '">' + l.toUpperCase() + '</i>'; }).join('') + '</div></div>';
  if (nova) badge += '<div class="bdg"><span>NOVA</span><div class="nova n' + nova + '">' + nova + '</div><small>' + ['', 'Non trasformato', 'Ingrediente culinario', 'Trasformato', 'Ultra-trasformato'][nova] + '</small></div>';
  if (COL_ECO[eco]) badge += '<div class="bdg"><span>Green-Score</span><div class="nova" style="background:' + COL_ECO[eco][1] + '">' + COL_ECO[eco][0] + '</div><small>Ambiente</small></div>';
  if (badge) h += '<div class="bdg-riga">' + badge + '</div>';

  // valori nutrizionali per 100 g
  var n = p.nutriments || {}, lev = p.nutrient_levels || {};
  var righe = [['energy-kcal', 'Energia', 'kcal'], ['fat', 'Grassi', 'g', 'fat'], ['saturated-fat', 'di cui saturi', 'g', 'saturated-fat', 1],
    ['carbohydrates', 'Carboidrati', 'g'], ['sugars', 'di cui zuccheri', 'g', 'sugars', 1], ['fiber', 'Fibre', 'g'], ['proteins', 'Proteine', 'g'], ['salt', 'Sale', 'g', 'salt']];
  var col = { low: COL_LIV.a, moderate: COL_LIV.d, high: COL_LIV.e }, testoLiv = { low: 'basso', moderate: 'moderato', high: 'elevato' };
  var tab = righe.filter(function (r) { return n[r[0] + '_100g'] != null; }).map(function (r) {
    var v = +n[r[0] + '_100g'], l = r[3] && lev[r[3]];
    var num = (r[2] === 'kcal' ? Math.round(v) : (Math.round(v * 10) / 10).toLocaleString('it-IT')) + ' ' + r[2];
    return '<div class="nut' + (r[4] ? ' sub' : '') + '"><span>' + h_(r[1]) + '</span>' + (l ? '<em style="color:' + col[l] + '">● ' + testoLiv[l] + '</em>' : '<em></em>') + '<b>' + num + '</b></div>';
  }).join('');
  if (tab) h += '<div class="etichetta">Valori nutrizionali per 100 g</div><div class="campi nuts">' + tab + '</div>';

  // additivi
  var add = p.additives_tags || [];
  if (add.length) {
    h += '<div class="etichetta">Additivi · ' + add.length + '</div><div class="campi">' + add.map(function (t) {
      var c = codiceAdditivo(t), a = (window.OFF_ADD && OFF_ADD[c]) || {}, r = a.r;
      var rt = r === 2 ? ['Rischio elevato', COL_LIV.e] : r === 1 ? ['Rischio moderato', COL_LIV.d] : r === 0 ? ['Nessun rischio', COL_LIV.a] : ['Non valutato', 'var(--ink3)'];
      var det = [];
      if (a.c) det.push(a.c.join(', '));
      if (a.g) det.push('Oltre la dose giornaliera accettabile per: ' + a.g.map(function (g) { return FASCE[g] || g; }).join(', '));
      if (a.d) det.push('Valutazione EFSA del ' + a.d);
      if (a.a) det.push('Tra gli additivi segnalati dall\'ANSES');
      if (a.v === 0) det.push('Non vegano');
      var riga = '<span><b class="mono" style="font-size:12.5px">' + h_(c.toUpperCase()) + '</b> ' + h_(a.n || '') + '</span><em style="color:' + rt[1] + '">● ' + rt[0] + '</em>';
      return det.length ? '<details class="add"><summary class="nut">' + riga + '</summary><div class="add-det">' + det.map(h_).join('<br>') + '</div></details>' : '<div class="nut">' + riga + '</div>';
    }).join('') + '</div>';
  } else if (p.additives_tags && x.tipo === 'cibo') h += '<div class="etichetta">Additivi · 0</div>';

  // allergeni e tracce
  if (tutti.length || tracce.length) {
    h += '<div class="etichetta">Allergeni</div><div class="chips piccole">' + tutti.map(function (a) { return '<span class="chip' + (miei.indexOf(a) >= 0 ? ' all' : '') + '">' + h_(nomeAllergene(a)) + '</span>'; }).join('') +
      tracce.map(function (a) { return '<span class="chip tr">' + h_(nomeAllergene(a)) + ' (tracce)</span>'; }).join('') + '</div>';
  }

  // etichette utili
  var an = p.ingredients_analysis_tags || [], lab = p.labels_tags || [], et = [];
  if (val && val.bio) et.push('Biologico');
  if (an.indexOf('en:vegan') >= 0) et.push('Vegano'); else if (an.indexOf('en:vegetarian') >= 0) et.push('Vegetariano');
  if (an.indexOf('en:palm-oil') >= 0) et.push('Con olio di palma'); else if (an.indexOf('en:palm-oil-free') >= 0) et.push('Senza olio di palma');
  if (lab.some(function (t) { return /no-gluten|gluten-free/.test(t); })) et.push('Senza glutine');
  if (lab.some(function (t) { return /fair-trade/.test(t); })) et.push('Commercio equo');
  if (lab.some(function (t) { return /(^|:)(pdo|dop|protected-designation-of-origin)/.test(t); })) et.push('DOP');
  if (lab.some(function (t) { return /(^|:)(pgi|igp|protected-geographical-indication)/.test(t); })) et.push('IGP');
  if (et.length) h += '<div class="chips piccole" style="margin-top:12px">' + et.map(function (e) { return '<span class="chip">' + h_(e) + '</span>'; }).join('') + '</div>';

  var ingr = p.ingredients_text_it || p.ingredients_text;
  if (ingr) h += '<div class="etichetta">Ingredienti</div><div class="grezzo sel ingr">' + h_(ingr) + '</div>';

  h += '<div class="prod-fonte"><span>' + h_(x.fonte) + ' · ODbL</span><button class="btn" data-url="' + h_(x.sito + '/product/' + x.codice) + '">Apri</button></div>';
  return h + '</div>';
}
function h_(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

if (typeof module !== 'undefined') module.exports = { valutaProdotto: valutaProdotto };
