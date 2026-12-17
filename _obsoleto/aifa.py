#!/usr/bin/env python3
"""Elenco compatto dei farmaci per Imago, dalla lista delle confezioni di AIFA.

Fonte: AIFA, https://drive.aifa.gov.it/farmaci/confezioni_fornitura.csv (licenza CC BY 4.0).
Il file AIFA (circa 80 MB, non compresso) viene rigenerato da AIFA ogni notte; qui si riduce a circa 1,5 MB e si
ripubblica una volta al mese (workflow aifa.yml) se è cambiato.

Uso: python3 dati/aifa.py CARTELLA_USCITA [--meta-attuale aifa-meta.json]
Scrive aifa.json.gz e aifa-meta.json. Con --meta-attuale esce con codice 3 se il contenuto non è cambiato
(stessa impronta SHA-256 del CSV), così il workflow non ripubblica niente.

Formato di aifa.json (versione 1):
  { v: 1, aggiornato: data del file AIFA (ISO), ditte: [[codice, ragione sociale]], forniture: [testo], forme: [testo],
    farmaci: [[cod_farmaco, denominazione, indice ditta, ATC, principi attivi,
               [[cod_confezione, descrizione, indice fornitura, indice forma, stato A|S], ...]], ...] }
Il codice AIC di una confezione è cod_farmaco (6 cifre) + cod_confezione (3 cifre).
"""
import csv, gzip, hashlib, io, json, os, sys, urllib.request
from collections import OrderedDict
from email.utils import parsedate_to_datetime

URL = 'https://drive.aifa.gov.it/farmaci/confezioni_fornitura.csv'


def scarica():
    req = urllib.request.Request(URL, headers={'User-Agent': 'Imago (github.com/perpetux/Imago)'})
    with urllib.request.urlopen(req, timeout=300) as r:
        dati = r.read()
        lm = r.headers.get('Last-Modified')
    quando = parsedate_to_datetime(lm).isoformat() if lm else ''
    return dati, quando


def costruisci(dati):
    testo = dati.decode('utf-8', errors='replace')
    ditte, forn, forme, far = OrderedDict(), OrderedDict(), OrderedDict(), OrderedDict()
    n = 0
    for r in csv.DictReader(io.StringIO(testo), delimiter=';'):
        cod = (r.get('COD_FARMACO') or '').strip()
        conf = (r.get('COD_CONFEZIONE') or '').strip()
        if len(cod) != 6 or len(conf) != 3:
            continue
        n += 1
        di = ditte.setdefault((r['CODICE_DITTA'].strip(), r['RAGIONE_SOCIALE'].strip()), len(ditte))
        fi = forn.setdefault(r['FORNITURA'].strip(), len(forn))
        fo = forme.setdefault(r['FORMA'].strip(), len(forme))
        f = far.get(cod)
        if not f:
            f = far[cod] = [cod, r['DENOMINAZIONE'].strip(), di, r['CODICE_ATC'].strip(), r['PA_ASSOCIATI'].strip(), []]
        f[5].append([conf, r['DESCRIZIONE'].strip(), fi, fo, (r['STATO_AMMINISTRATIVO'] or ' ')[0]])
    if n < 1000:
        raise SystemExit('Elenco AIFA troppo corto (%d confezioni): formato cambiato?' % n)
    return {'ditte': [list(k) for k in ditte], 'forniture': list(forn), 'forme': list(forme),
            'farmaci': list(far.values())}, n


def main():
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    uscita = sys.argv[1]
    meta_attuale = None
    if '--meta-attuale' in sys.argv:
        p = sys.argv[sys.argv.index('--meta-attuale') + 1]
        if os.path.exists(p):
            meta_attuale = json.load(open(p))
    dati, quando = scarica()
    sha = hashlib.sha256(dati).hexdigest()
    if meta_attuale and meta_attuale.get('sha') == sha:
        print('Elenco AIFA invariato (%s)' % quando)
        sys.exit(3)
    elenco, n = costruisci(dati)
    elenco = {'v': 1, 'aggiornato': quando, **elenco}
    os.makedirs(uscita, exist_ok=True)
    corpo = gzip.compress(json.dumps(elenco, ensure_ascii=False, separators=(',', ':')).encode('utf-8'), 9)
    open(os.path.join(uscita, 'aifa.json.gz'), 'wb').write(corpo)
    meta = {'v': 1, 'aggiornato': quando, 'sha': sha, 'farmaci': len(elenco['farmaci']), 'confezioni': n,
            'byte': len(corpo), 'fonte': 'AIFA, licenza CC BY 4.0', 'url': URL}
    json.dump(meta, open(os.path.join(uscita, 'aifa-meta.json'), 'w'), ensure_ascii=False, indent=1)
    print('Elenco AIFA: %d farmaci, %d confezioni, %d KB (file AIFA del %s)' % (meta['farmaci'], n, len(corpo) // 1024, quando))


if __name__ == '__main__':
    main()
