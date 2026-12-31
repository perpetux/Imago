# Imago

QR code, barcode and NFC for Android: read, create, write. Free and open source (GPL-3.0), no ads, no account, works offline.

<p>
  <img src="fastlane/metadata/android/en-US/images/phoneScreenshots/1.jpg" alt="GS1 DataMatrix" width="180">
  <img src="fastlane/metadata/android/en-US/images/phoneScreenshots/2.jpg" alt="Product sheet" width="180">
  <img src="fastlane/metadata/android/en-US/images/phoneScreenshots/3.jpg" alt="Boarding pass" width="180">
  <img src="fastlane/metadata/android/en-US/images/phoneScreenshots/4.jpg" alt="Create" width="180">
  <img src="fastlane/metadata/android/en-US/images/phoneScreenshots/5.jpg" alt="NFC tag" width="180">
  <img src="fastlane/metadata/android/en-US/images/phoneScreenshots/7.jpg" alt="History" width="180">
</p>

**[Download the latest APK](https://github.com/perpetux/Imago/releases/latest)** (Android 7.0 or later) · [Website](https://perpetux.it/imago) · [Support on Ko-fi](https://ko-fi.com/perpetux)

## What it does

- **Scan**: QR, DataMatrix, Aztec, PDF417, EAN/UPC, Code 128/39/93, ITF, Codabar. Batch mode, several codes in one
  frame, torch, zoom, scan from an image.
- **Understands the content**: links (real domain, warnings for look-alike domains and shorteners), Wi-Fi (connect),
  contacts, events, SEPA transfers, pagoPA notices, location, phone, SMS, email, **GS1** (GTIN, batch, expiry, serial,
  quantity, weights; GS1 Digital Link), **boarding passes** (IATA BCBP: passenger, flights, route with cities and
  airports, date, seat, booking reference, in the airline's colours; flight status from FlightView), books (Open Library), music (MusicBrainz), films and other products (UPCitemdb, 100 free look-ups a day).
- **Product sheet** from Open Food Facts (and Open Beauty / Pet Food / Products Facts): score out of 100, Nutri-Score,
  NOVA, Green-Score, nutrition facts with levels, additives with EFSA risk, allergens (your own highlighted), ingredients.
- **Create**: link, text, Wi-Fi, contact, event, SEPA transfer, GS1, any barcode. Every code is read back to check it
  scans. Colours, background, error correction; PNG or SVG.
- **NFC**: chip type (NTAG213/215/216, Ultralight, MIFARE Classic, ISO 15693…), UID, memory, records. Write links,
  text, Wi-Fi, contacts, app launch, Home Assistant tags; copy, erase, lock.
- **Search** by name or code (EAN, ISBN, Italian AIC): food, cosmetics, pet food (Open Food Facts family), medicines
  (AIFA list kept on the phone, updated monthly from this repository's `aifa` release), books (Open Library).
- **History** on the phone only: search, favourites, CSV export.

## Privacy

Imago has no account, no ads and no server of its own, and its author receives no data. What you scan is read on the
phone; history and settings are stored on the phone and, if Android backup is on, may be included in your own Google backup.

- **Google ML Kit**, the library that reads the codes, sends Google technical data for diagnostics and usage analytics
  (device model, app version, performance, a per-installation identifier):
  [Google's disclosure](https://developers.google.com/ml-kit/android-data-disclosure).
- **Online look-ups** send the code or the words you search to the public services listed above (Open Food Facts and its
  sister sites, Open Library, MusicBrainz and Cover Art Archive, UPCitemdb, AIFA, CIMA for Spain, FlightView). Automatic
  product look-ups can be turned off in Settings → "Look up products online".
- **Updates**: when it opens, the app asks GitHub whether a newer release exists; nothing about you is sent beyond the
  request itself. The APK is downloaded only when you tap "Update now".
- **Also downloaded**: medicine lists from this repository's releases, airline logos from pics.avs.io, product pictures
  from the service that found them.

Permissions: camera (scanning), NFC (tags), vibration, internet (optional look-ups, updates), installing apps (its own
updates from GitHub).

## Other apps

[Sintonia](https://github.com/perpetux/Sintonia) (podcasts, radio, audiobooks, music) · [Memento](https://github.com/perpetux/Memento) (notes, passwords, due dates) · [Explorator](https://github.com/perpetux/Explorator) (two-pane file manager)

## Support the project

Imago is free and will stay free. If you want to help, you can buy me a coffee on
[Ko-fi](https://ko-fi.com/perpetux) (also in the app: Settings → Support Imago on Ko-fi). Nothing is unlocked by paying.

## Versions

- **[Releases](https://github.com/perpetux/Imago/releases/latest)**: stable versions.
- **[`ultima`](https://github.com/perpetux/Imago/releases/tag/ultima)**: build of the latest commit, for testing.

## Languages

Italian, English, Spanish, French, German (follows the phone, can be changed in Settings).

## Build

Capacitor app (`www/`, plain JavaScript) with a native plugin (`plugins/nativo`: CameraX, ML Kit, NFC). The APK is
built by GitHub Actions (`.github/workflows/android.yml`). Logic tests: open `prove/prove.html` in Chrome.

## License

[GPL-3.0-or-later](LICENSE), with an [additional permission](LICENSE-EXCEPTION.md) for Google ML Kit. Third-party code: bwip-js (`www/vendor/`, MIT), zxing-cpp (Apache-2.0); interface texts and link warnings inspired by Binary Eye (MIT) and the Open Food Facts app (Apache-2.0).

Medicines (`dati/farmaci.py`): Italy AIFA, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); France BDPM (open licence);
USA FDA NDC (public domain); EU EMA (centrally authorised medicines).

Product data © Open Food Facts contributors, [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/).

QR Code is a registered trademark of DENSO WAVE INCORPORATED.
