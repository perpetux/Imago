# Imago — requisiti (bozza del 2026-12-16)

## Principi
- Gratis, senza pubblicità né abbonamenti; funziona senza internet; cronologia solo sul telefono.
- Internet solo per le ricerche facoltative (prodotto, libro), chieste dall'utente.
- Android prima (Capacitor + plugin Java); iPhone forse dopo (NFC molto limitato).

## 1. Lettura
- Motore: ML Kit (on-device) per QR, DataMatrix, Aztec, PDF417, EAN/UPC, Code 128/39/93, ITF, Codabar;
  zxing-cpp di riserva per Micro QR, rMQR, GS1 DataBar.
- Lettura continua in serie, più codici in un'inquadratura, torcia, zoom 1×/2×/4×.
- Da foto, screenshot e PDF.
- Interpretazione del contenuto:
  - link: dominio vero in evidenza, avviso punycode e domini ingannevoli;
  - Wi-Fi (connessione), vCard/MeCard (contatti), evento (calendario), geo, SMS, email, telefono;
  - pagamenti: EPC/SEPA, avviso pagoPA;
  - GS1: Application Identifier scomposti (GTIN, lotto, scadenza, seriale, quantità…), GS1 Digital Link;
  - prodotto/libro su richiesta: Open Food Facts, Open Library.

## 2. Creazione
- bwip-js: oltre 100 formati, compresi GS1 DataMatrix e DataBar.
- Modelli: link, testo, Wi-Fi, contatto, evento, bonifico SEPA, GS1 (campi → stringa), barcode.
- Personalizzazione: colori, logo, forma dei moduli, cornice con scritta.
- Controllo automatico: ogni codice creato viene riletto; contrasto e correzione d'errore (più alta con il logo).
- Esportazione PNG, SVG, PDF; condivisione.
- Fogli di etichette da CSV.

## 3. NFC
- Lettura: tipo di chip (NTAG213/215/216, Ultralight, MIFARE Classic, DESFire, ISO 15693), UID, memoria,
  stato di blocco, record NDEF, dump esadecimale.
- Scrittura: URI, testo, Wi-Fi, contatto, apertura app (AAR), più record.
- Cancellazione, copia tag → tag (NDEF), scrittura in serie con numero progressivo, password NTAG21x,
  blocco definitivo con doppia conferma.
- Tag di Home Assistant (`https://www.home-assistant.io/tag/<id>`).
- Carte bancarie: riconosciute, dati non letti.

## 4. Resto
- Cronologia: ricerca, preferiti, cartelle, esportazione CSV.
- Riquadro nella tendina rapida (scanner), voce "Crea QR" nel menu Condividi.

## Ordine proposto
- **0.1**: lettura base con interpretazione, creazione con modelli e controllo, NFC lettura/scrittura NDEF, cronologia.
- **0.2**: GS1 completo (lettura e creazione), lettura da foto/PDF, Home Assistant.
- **0.3**: fogli di etichette da CSV, NFC in serie, password, copia tag, dump.
- **1.0**: Play Store.
