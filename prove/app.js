// Prove dell'app intera (www/index.html) nel browser: cronologia dopo il riavvio, guasti di IndexedDB, risposte in ritardo, tag NFC.
// Le lancia prove/esegui.js. Ogni prova usa un profilo nuovo; ritorna l'elenco degli errori.
'use strict';
const path = require('path');
const APP = 'file://' + path.resolve(__dirname, '../www/index.html');
const pausa = (ms) => new Promise((s) => setTimeout(s, ms));

module.exports = async function (browser) {
  const errori = []; let ok = 0;
  async function prova(nome, f) {
    const c = await browser.newContext({ locale: 'it-IT', viewport: { width: 393, height: 852 } });
    const p = await c.newPage(), rotti = [];
    p.on('pageerror', (e) => rotti.push(e.message));
    const apri = async () => { await p.goto(APP); await p.waitForFunction(() => storiaPronta, null, { timeout: 15000 }); };
    try {
      const r = await f(p, apri, c);
      if (r === true && !rotti.length) ok++; else errori.push(nome + ': ' + JSON.stringify(r) + ' ' + rotti.join(' | '));
    } catch (e) { errori.push(nome + ': ' + e.message); }
    await c.close();
  }
  const testi = (p) => p.evaluate(() => S.storia.map((e) => e.testo).join(','));
  const leggi = (p, t) => p.evaluate((x) => { aggiungiLetto({ formato: 'QR', testo: x }); }, t);

  await prova('un % non blocca la cronologia', async (p, apri) => {
    await apri(); await leggi(p, 'SMSTO:123:sconto 50% oggi'); await pausa(300);
    await apri(); await p.evaluate(() => cambiaScheda('storia'));
    return /sconto 50%|SMS/.test(await p.innerText('#vista')) || await p.innerText('#vista');
  });

  await prova('IndexedDB guasto una volta: niente si perde', async (p, apri, c) => {
    await apri(); await leggi(p, 'prima'); await pausa(300);
    const q = await c.newPage();
    await q.addInitScript(() => { IDBFactory.prototype.open = function () { throw new Error('guasto'); }; });
    await q.goto(APP); await q.waitForFunction(() => storiaPronta);
    const avviso = await q.innerText('#avviso-breve');
    await leggi(q, 'durante'); await pausa(300); await q.close();
    await apri();
    const t = await testi(p), resto = await p.evaluate(() => localStorage.getItem('imago.storia'));
    await apri();
    return t === 'durante,prima' && resto === null && await testi(p) === t && /non disponibile/.test(avviso) || [t, resto, avviso];
  });

  await prova('IndexedDB che non risponde', async (p, apri) => {
    await p.addInitScript(() => { IDBFactory.prototype.open = function () { return {}; }; });
    await apri(); await leggi(p, 'A'); await pausa(200);
    return /"A"/.test(await p.evaluate(() => localStorage.getItem('imago.storia')));
  });

  await prova('connessione chiusa a metà sessione', async (p, apri) => {
    await apri(); await leggi(p, 'A'); await pausa(200);
    await p.evaluate(() => Archivio.db().then((d) => d.close()));
    await leggi(p, 'B'); await pausa(300);
    await apri();
    return await testi(p) === 'B,A' || await testi(p);
  });

  await prova('voce rovinata', async (p, apri) => {
    await apri();
    await p.evaluate(() => Archivio.scrivi('dati', 'storia', [null, { id: 'n', ora: 2, origine: 'letto', formato: 'QR', testo: 5 }, { id: 'a', ora: 1, origine: 'letto', formato: 'QR', testo: 'A' }]));
    await apri(); await p.evaluate(() => cambiaScheda('storia'));
    return await testi(p) === '5,A' || await testi(p);
  });

  await prova('preferiti oltre il limite', async (p, apri) => {
    await apri();
    return p.evaluate(() => {
      S.storia = []; for (let i = 0; i < 2000; i++) S.storia.push({ id: 'x' + i, ora: 5000 - i, testo: 'v' + i, formato: 'QR', origine: 'letto', preferito: i >= 1990 });
      for (let i = 0; i < 20; i++) aggiungiLetto({ formato: 'QR', testo: 'nuovo' + i });
      const n = S.storia.filter((e) => e.preferito).length;
      return n === 10 && S.storia.length === 2010 && S.storia[0].testo === 'nuovo19' || [n, S.storia.length];
    });
  });

  // risposte lente: il prodotto A non deve comparire sotto il codice B, in nessuno dei due versi
  const lento = () => {
    window.cercaCodice = (k) => new Promise((s, n) => setTimeout(() => k === '8001234567897' ? s({ tipo: 'prova', nome: 'Prodotto A' }) : n(new Error('rete')), k === '8001234567897' ? 500 : 900));
    window.htmlCodice = (r) => '<b>' + r.nome + '</b>';
    Farmaci.presente = () => false;
  };
  const B = '4006381333931';
  await prova('Cerca A, poi voce B', async (p, apri) => {
    await apri(); await p.evaluate(lento);
    await p.evaluate((b) => { S.imp.prodottiAuto = false; const e = aggiungiLetto({ formato: 'EAN-13', testo: b }); apriProdottoCodice('8001234567897'); setTimeout(() => apriVoce(e.id), 100); }, B);
    await pausa(1200);
    const t = await p.innerText('#pagina');
    return t.includes(B) && !t.includes('Prodotto A') || t;
  });
  await prova('voce A, poi Cerca B', async (p, apri) => {
    await apri(); await p.evaluate(lento);
    await p.evaluate((b) => { S.imp.prodottiAuto = true; const e = aggiungiLetto({ formato: 'EAN-13', testo: '8001234567897' }); apriVoce(e.id); setTimeout(() => apriProdottoCodice(b), 100); }, B);
    await pausa(700);
    const t = await p.innerText('#pagina'), salvato = await p.evaluate(() => S.storia[0].altro && S.storia[0].altro.nome);
    return !t.includes('Prodotto A') && salvato === 'Prodotto A' || [t, salvato];
  });
  await prova('Cerca B in errore, poi voce A', async (p, apri) => {
    await apri(); await p.evaluate(lento);
    await p.evaluate((b) => { S.imp.prodottiAuto = true; const e = aggiungiLetto({ formato: 'EAN-13', testo: '8001234567897' }); apriProdottoCodice(b); setTimeout(() => apriVoce(e.id), 100); }, B);
    await pausa(1300);
    const t = await p.innerText('#pagina');
    return t.includes('Prodotto A') || t;
  });

  for (const [azione, metodo, bottoni] of [['nfc-blocca', 'nfcBlocca', ['Continua', 'Blocca']], ['nfc-cancella', 'nfcScrivi', ['Cancella']]]) {
    await prova(azione + ' solo sul tag mostrato', async (p, apri) => {
      await apri();
      await p.evaluate((m) => { window.uidChiesto = []; const f = Nativo[m]; Nativo[m] = function () { window.uidChiesto.push(m === 'nfcScrivi' ? arguments[1] : arguments[0]); return f.apply(this, arguments); }; cambiaScheda('nfc'); }, metodo);
      await pausa(200); await p.evaluate(() => Nativo.simulaTag()); await pausa(200);
      const uid = await p.evaluate(() => S.nfc.tag.uid);
      await p.click('[data-a="' + azione + '"]');
      await p.evaluate(() => { S.nfc.tag = Object.assign({}, S.nfc.tag, { uid: '00:11:22' }); }); // un altro tag durante la conferma
      for (const b of bottoni) { await pausa(500); await p.click('#foglio button:text-is("' + b + '")'); }
      await pausa(500);
      const u = await p.evaluate(() => window.uidChiesto);
      return u.length === 1 && u[0] === uid || [u, uid];
    });
  }
  // piccoli movimenti
  await prova('copia: spunta nel tasto, poi torna l\'icona', async (p, apri) => {
    await apri(); await p.evaluate(() => { Nativo.copia = () => Promise.resolve(); apriVoce(aggiungiLetto({ formato: 'QR', testo: 'A' }).id); });
    await pausa(400); await p.click('[data-a="copia-voce"]'); await pausa(100); await p.click('[data-a="copia-voce"]'); await pausa(200);
    const si = await p.$$eval('[data-a="copia-voce"] .spu', (l) => l.length), detto = await p.innerText('#annuncio');
    await pausa(1500);
    return si === 1 && /Copiato/.test(detto) && await p.$eval('[data-a="copia-voce"] use', (u) => u.getAttribute('href')) === '#i-copia' || [si, detto];
  });
  await prova('copia non riuscita: nessuna spunta', async (p, apri) => {
    await apri(); await p.evaluate(() => { Nativo.copia = () => new Promise(() => { }); apriVoce(aggiungiLetto({ formato: 'QR', testo: 'A' }).id); });
    await pausa(400); await p.click('[data-a="copia-voce"]'); await pausa(200);
    return await p.$$eval('[data-a="copia-voce"] .spu', (l) => l.length) === 0;
  });
  await prova('Nuovo si divide, un tocco altrove lo richiude', async (p, apri) => {
    await apri(); await p.evaluate(() => cambiaScheda('storia'));
    await p.click('[data-a="nuovo"]'); await pausa(400); await p.mouse.click(60, 400); await pausa(400);
    const chiuso = await p.$eval('#nuovo', (n) => !n.classList.contains('si'));
    await p.click('[data-a="nuovo"]'); await pausa(400); await p.click('[data-a="nuovo-crea"]');
    return chiuso && await p.evaluate(() => S.scheda === 'crea' && document.querySelector('#nuovo').hidden);
  });
  await prova('Condividi in tre', async (p, apri) => {
    await apri();
    await p.evaluate(() => { window.visti = []; Nativo.condividiFile = (n) => { visti.push(n.split('.').pop()); return Promise.resolve(); }; Nativo.condividiTesto = (t) => { visti.push(t); return Promise.resolve(); }; S.crea.modello = 'testo'; S.crea.dati.testo = { testo: 'A' }; cambiaScheda('crea'); });
    for (const c of ['png', 'svg', 'testo']) { await pausa(200); await p.click('[data-a="condividi-apri"]'); await pausa(400); await p.click('[data-come="' + c + '"]'); }
    const v = await p.evaluate(() => visti.join(','));
    return v === 'png,svg,A' || v;
  });
  await prova('NFC scritto: spunta, poi il foglio si chiude', async (p, apri) => {
    await apri(); await p.evaluate(() => cambiaScheda('nfc')); await pausa(200);
    await p.evaluate(() => attesaNfc('Avvicina il tag', Nativo.nfcScrivi([]), 'Tag scritto'));
    await pausa(1500); const si = await p.$$eval('#foglio .cerchi.fatto .spu', (l) => l.length); await pausa(1100);
    const f = await p.evaluate(() => [$('#foglio').classList.contains('on'), pile.length, !!S.nfc.tag]);
    return si === 1 && !f[0] && f[1] === 0 && f[2] || [si, f];
  });
  await prova('tema: interruttore, Auto e riavvio', async (p, apri) => {
    await apri(); await p.evaluate(() => { localStorage.setItem('imago.tema', 'chiaro'); }); await apri();
    const t = () => p.evaluate(() => document.documentElement.dataset.tema), a = await t();
    await p.evaluate(() => impostazioni()); await pausa(400);
    await p.click('[data-tema-scelta="notte"]'); const b = await t(), f = await p.evaluate(() => $('#foglio').classList.contains('on'));
    await apri(); const c = await t();
    await p.evaluate(() => impostazioni()); await pausa(400); await p.click('[data-tema-scelta="auto"]');
    return a === 'chiaro' && b === 'scuro' && f && c === 'scuro' && await t() === 'chiaro' && await p.evaluate(() => localStorage.getItem('imago.tema')) === 'auto' || [a, b, f, c, await t()];
  });
  // aggiornamento: GitHub e installatore finti; la build installata è la 1.1.0 (27)
  const agg = async (p, apri, rel, diProva) => {
    await p.addInitScript(() => { window.AggProva = true; });
    let n = 0;
    await p.route(diProva ? /api\.github\.com\/repos\/perpetux\/Imago\/releases\/tags\/ultima$/ : /api\.github\.com\/repos\/perpetux\/Imago\/releases\/latest$/, (r) => { n++; return rel ? r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(rel) }) : r.abort(); });
    await apri(); await p.evaluate((d) => { VERSIONE = '1.1.0'; BUILD = '27'; DI_PROVA = !!d; }, diProva); await pausa(2000);
    return () => n;
  };
  const rilascio = (v, b, x) => Object.assign({ prerelease: false, assets: [{ name: 'imago-' + v + '-' + b + '.apk', size: 3e7, browser_download_url: 'https://github.com/perpetux/Imago/releases/download/v' + v + '/imago-' + v + '-' + b + '.apk' }] }, x);
  const barra = (p) => p.$eval('#agg-barra', (b) => b.classList.contains('on') ? b.innerText : '');
  await prova('aggiornamento: barra, permesso, scaricamento, a ogni apertura', async (p, apri) => {
    const n = await agg(p, apri, rilascio('1.2.0', 30)), t = await barra(p);
    await p.evaluate(() => { window.fatti = []; Nativo.aggPuoInstallare = () => Promise.resolve({ value: fatti.length > 0 }); Nativo.aggPermesso = () => { fatti.push('permesso'); return Promise.resolve(); }; Nativo.aggScarica = (u) => { fatti.push(u); return new Promise((ok) => setTimeout(ok, 500)); }; });
    await p.click('[data-agg="ora"]'); await pausa(100); await p.click('[data-agg="ora"]'); await pausa(100);
    const durante = await barra(p); await pausa(700); const spunta = await p.$$eval('#agg-barra .spu', (l) => l.length); await pausa(1600);
    const f = await p.evaluate(() => fatti.join(' ')), dopo = await barra(p);
    await p.click('[data-agg="chiudi"]'); const chiusa = await barra(p);
    await apri(); await pausa(2000);
    return /Nuova versione 1\.2\.0/.test(t) && /0%/.test(durante) && /^permesso https:.*imago-1\.2\.0-30\.apk$/.test(f) && spunta === 1 && /Aggiorna ora/.test(dopo) && !chiusa && n() === 2 && !!await barra(p) || [t, durante, f, dopo, chiusa, n()];
  });
  await prova('aggiornamento: stessa versione, build più nuova', async (p, apri) => { await agg(p, apri, rilascio('1.1.0', 30)); return !!await barra(p); });
  await prova('aggiornamento: mai un ribasso', async (p, apri) => { await agg(p, apri, rilascio('1.0.1', 40)); return !await barra(p); });
  await prova('aggiornamento: pre-release ignorata', async (p, apri) => { await agg(p, apri, rilascio('1.2.0', 40, { prerelease: true })); return !await barra(p); });
  await prova('aggiornamento: build di prova, legge la pre-release', async (p, apri) => { await agg(p, apri, rilascio('1.1.0', 40, { prerelease: true }), true); return /1\.1\.0 \(40\)/.test(await barra(p)); });
  await prova('aggiornamento: build di prova già aggiornata', async (p, apri) => { await agg(p, apri, rilascio('1.1.0', 27, { prerelease: true }), true); return !await barra(p); });
  await prova('aggiornamento: senza rete nessun avviso', async (p, apri) => { await agg(p, apri, null); return !await barra(p) && !await p.$eval('#avviso-breve', (a) => a.classList.contains('on')); });
  await prova('aggiornamento: Cerca nelle Impostazioni', async (p, apri) => {
    await agg(p, apri, rilascio('1.1.0', 27)); await p.evaluate(() => impostazioni()); await pausa(400);
    await p.click('[data-imp-azione="versione"]'); await pausa(400);
    return /Nessun aggiornamento/.test(await p.innerText('#avviso-breve'));
  });
  return { ok, errori };
};
