# File superati

| File | Cos'era | Superato dal | Sostituito da | Si può cancellare? |
|---|---|---|---|---|
| `aifa.js` | Elenco dei farmaci solo italiano (AIFA) nell'app | 2026-12-17 | `www/js/farmaci.js` (un elenco per Paese) | sì, dopo la prima versione pubblicata con `farmaci.js` |
| `aifa.py` | Generatore dell'elenco AIFA | 2026-12-17 | `dati/farmaci.py IT` | sì |
| `aifa.yml` | Workflow della release `aifa` | 2026-12-17 | `.github/workflows/farmaci.yml` (release `farmaci`) | sì, insieme alla release `aifa` |
| `icona.html` | Disegno della vecchia icona (tre angoli QR e onde NFC) | 2026-12-28 | `design/logo/icona.svg` | sì |
| `ciclope/` | Icona Ciclope, usata solo nella build di prova 26 | 2026-12-28 | `design/logo/icona.svg` (Tessere) | sì |
