// Lancia prove/prove.html e poi prove/app.js (l'app intera) in Chrome senza interfaccia e stampa l'esito (anche le prove asincrone con IndexedDB,
// che con "chrome --dump-dom" non finiscono mai). Uso: node prove/esegui.js [percorso di chrome]
// Serve playwright-core (in Actions: npm install --no-save playwright-core).
'use strict';
const path = require('path');
const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: process.argv[2] || process.env.CHROME || '/usr/bin/google-chrome', args: ['--allow-file-access-from-files'] });
  const p = await b.newPage();
  p.on('pageerror', (e) => console.log('Errore nella pagina:', e.message));
  await p.goto('file://' + path.resolve(__dirname, 'prove.html'));
  await p.waitForFunction(() => document.getElementById('esito').textContent, null, { timeout: 60000 }).catch(() => {});
  const esito = await p.$eval('#esito', (e) => e.textContent);
  console.log(esito || 'Nessun esito: le prove non sono finite');
  const app = await require('./app.js')(b);
  console.log(app.errori.length ? 'APP: ERRORI ' + app.errori.length + '\n' + app.errori.join('\n') : 'APP: TUTTE OK ' + app.ok + ' riuscite');
  await b.close();
  process.exit(/^TUTTE OK/.test(esito) && !app.errori.length ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
