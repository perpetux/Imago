#!/usr/bin/env python3
"""Elenchi compatti dei farmaci per Imago, uno per Paese, nello stesso formato.

Uso: python3 dati/farmaci.py PAESE CARTELLA_USCITA [--meta-attuale FILE]
PAESE: IT (AIFA), FR (BDPM), US (FDA NDC), EU (EMA, solo farmaci autorizzati centralmente, senza confezioni).
Scrive farmaci-PAESE.json.gz e farmaci-PAESE-meta.json. Con --meta-attuale esce con codice 3 se le sorgenti non sono
cambiate (stessa impronta SHA-256), così il workflow non ripubblica niente.

Formato (versione 2):
  { v: 2, paese, fonte, licenza, url, aggiornato (data delle sorgenti, ISO),
    codice: nome del codice delle confezioni (AIC, CIP13, NDC), prefisso: testo davanti al codice mostrato ("A" per l'AIC),
    link: { scheda, fi, rcp } modelli di indirizzo con {f} id del farmaco, {fn} id senza zeri iniziali, {d} codice titolare,
          {c} codice della confezione,
    ditte: [[codice, nome]], forniture: [testo], forme: [testo],
    farmaci: [[id, nome, indice ditta, ATC, principi attivi, [[codice, descrizione, indice fornitura, indice forma, stato A|S|R,
               [altri codici che portano a questa confezione]], ...]], ...] }
  EU (EMA): nessuna confezione; ogni farmaco ha in più [6] indirizzo della scheda EMA e [7] stato A|R.
Stato: A autorizzata/attiva, S sospesa, R ritirata o non più in commercio.
"""
import csv, datetime, gzip, hashlib, io, json, os, sys, urllib.request, zipfile
from collections import OrderedDict
from email.utils import parsedate_to_datetime

UA = {'User-Agent': 'Imago (github.com/perpetux/Imago)'}


def scarica(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=600) as r:
        dati = r.read()
        lm = r.headers.get('Last-Modified')
    return dati, (parsedate_to_datetime(lm).isoformat() if lm else '')


class Elenco:
    def __init__(self):
        self.ditte, self.forn, self.forme, self.far = OrderedDict(), OrderedDict(), OrderedDict(), OrderedDict()
        self.n = 0

    def idx(self, d, k):
        return d.setdefault(k, len(d))

    def farmaco(self, fid, nome, ditta, atc, principi):
        f = self.far.get(fid)
        if not f:
            f = self.far[fid] = [fid, nome, self.idx(self.ditte, ditta), atc, principi, []]
        return f

    def confezione(self, f, codice, descr, fornitura, forma, stato, altri=()):
        self.n += 1
        f[5].append([codice, descr, self.idx(self.forn, fornitura), self.idx(self.forme, forma), stato, [a for a in altri if a and a != codice]])

    def json(self):
        return {'ditte': [list(k) for k in self.ditte], 'forniture': list(self.forn), 'forme': list(self.forme), 'farmaci': list(self.far.values())}


# ---------- Italia: AIFA ----------
def italia():
    url = 'https://drive.aifa.gov.it/farmaci/confezioni_fornitura.csv'
    dati, quando = scarica(url)
    e = Elenco()
    for r in csv.DictReader(io.StringIO(dati.decode('utf-8', errors='replace')), delimiter=';'):
        cod, conf = (r.get('COD_FARMACO') or '').strip(), (r.get('COD_CONFEZIONE') or '').strip()
        if len(cod) != 6 or len(conf) != 3:
            continue
        f = e.farmaco(cod, r['DENOMINAZIONE'].strip(), (r['CODICE_DITTA'].strip(), r['RAGIONE_SOCIALE'].strip()), r['CODICE_ATC'].strip(), r['PA_ASSOCIATI'].strip())
        stato = 'S' if (r['STATO_AMMINISTRATIVO'] or '').startswith('S') else 'A'
        e.confezione(f, cod + conf, r['DESCRIZIONE'].strip(), r['FORNITURA'].strip(), r['FORMA'].strip(), stato)
    base = 'https://api.aifa.gov.it/aifa-bdf-eif-be/1.0.0/organizzazione/{d}/farmaci/{fn}/stampati?ts='
    return [dati], {'fonte': 'AIFA', 'licenza': 'CC BY 4.0', 'url': 'https://www.aifa.gov.it/liste-dei-farmaci', 'aggiornato': quando,
                    'codice': 'AIC', 'prefisso': 'A', 'link': {'fi': base + 'FI', 'rcp': base + 'RCP'}}, e


# ---------- Francia: Base de données publique des médicaments ----------
def francia():
    b = 'https://base-donnees-publique.medicaments.gouv.fr/download/file/'
    cis, q1 = scarica(b + 'CIS_bdpm.txt')
    cip, q2 = scarica(b + 'CIS_CIP_bdpm.txt')
    compo, _ = scarica(b + 'CIS_COMPO_bdpm.txt')
    cpd, _ = scarica(b + 'CIS_CPD_bdpm.txt')
    def testo(d):  # i file della BDPM non hanno tutti la stessa codifica
        try:
            return d.decode('utf-8')
        except UnicodeDecodeError:
            return d.decode('latin-1')
    righe = lambda d: [x.split('\t') for x in testo(d).splitlines() if x.strip()]
    principi = {}
    for x in righe(compo):
        if len(x) > 6 and x[6].strip() == 'SA':
            p = principi.setdefault(x[0], [])
            s = x[3].strip()
            if s and s not in p:
                p.append(s)
    cond = {}
    for x in righe(cpd):
        if len(x) > 1:
            cond.setdefault(x[0], []).append(x[1].strip())
    spec = {x[0]: x for x in righe(cis) if len(x) > 10}
    e = Elenco()
    for x in righe(cip):
        if len(x) < 7 or x[0] not in spec:
            continue
        s = spec[x[0]]
        f = e.farmaco(x[0], s[1].strip(), ('', s[10].strip()), '', ', '.join(principi.get(x[0], [])))
        stato = 'A' if 'active' in x[3].lower() and 'arrêt' not in x[4].lower() else 'R'
        forn = '; '.join(cond.get(x[0], [])) or 'Prescription non précisée'
        e.confezione(f, x[6].strip(), x[2].strip(), forn, s[2].strip(), stato, [x[1].strip()])
    quando = max(q1, q2)
    if not quando:  # il server non dà la data: si legge "Dernière mise à jour le GG/MM/AAAA" dalla pagina
        import re
        try:
            pag = scarica('https://base-donnees-publique.medicaments.gouv.fr/telechargement')[0].decode('utf-8', 'replace')
            m = re.search(r'mise à jour le (\d\d)/(\d\d)/(\d{4})', pag)
            if m:
                quando = '%s-%s-%sT00:00:00+00:00' % (m.group(3), m.group(2), m.group(1))
        except Exception:
            pass
    return [cis, cip, compo, cpd], {'fonte': 'ANSM, Base de données publique des médicaments', 'licenza': 'Licence ouverte',
                                     'url': 'https://base-donnees-publique.medicaments.gouv.fr', 'aggiornato': quando,
                                     'codice': 'CIP13', 'prefisso': '',
                                     'link': {'scheda': 'https://base-donnees-publique.medicaments.gouv.fr/extrait.php?specid={f}'}}, e


# ---------- Stati Uniti: FDA National Drug Code Directory ----------
def stato_ndc(fine, oggi):
    """ENDMARKETINGDATE (AAAAMMGG) può essere futura: la confezione è ritirata solo quando la data è passata."""
    fine = (fine or '').strip()
    return 'R' if fine and fine < oggi else 'A'


def stati_uniti():
    oggi = datetime.date.today().strftime('%Y%m%d')
    zipdati, quando = scarica('https://www.accessdata.fda.gov/cder/ndctext.zip')
    z = zipfile.ZipFile(io.BytesIO(zipdati))
    leggi = lambda n: list(csv.DictReader(io.StringIO(z.read(n).decode('latin-1')), delimiter='\t'))
    prodotti = {p['PRODUCTID']: p for p in leggi('product.txt') if p.get('NDC_EXCLUDE_FLAG', 'N') != 'Y'}
    e = Elenco()
    for k in leggi('package.txt'):
        p = prodotti.get(k['PRODUCTID'])
        if not p or k.get('NDC_EXCLUDE_FLAG', 'N') == 'Y':
            continue
        nome = (p['PROPRIETARYNAME'] + ' ' + p['PROPRIETARYNAMESUFFIX']).strip() or p['NONPROPRIETARYNAME']
        forza = ', '.join(filter(None, [p['SUBSTANCENAME'].replace(';', ', ')]))
        f = e.farmaco(p['PRODUCTNDC'], nome, ('', p['LABELERNAME'].strip()), '', forza)
        ndc = k['NDCPACKAGECODE'].strip()
        parti = ndc.split('-')
        altri = [ndc.replace('-', '')]
        if len(parti) == 3:   # forma a 11 cifre (5-4-2) usata da molti sistemi
            altri.append(parti[0].zfill(5) + parti[1].zfill(4) + parti[2].zfill(2))
        stato = stato_ndc(k.get('ENDMARKETINGDATE'), oggi)
        e.confezione(f, ndc, k['PACKAGEDESCRIPTION'].strip(), p['PRODUCTTYPENAME'].strip().title(), p['DOSAGEFORMNAME'].strip().title(), stato, altri)
    return [zipdati], {'fonte': 'FDA, National Drug Code Directory', 'licenza': 'Public domain', 'url': 'https://www.fda.gov/drugs/drug-approvals-and-databases/national-drug-code-directory',
                       'aggiornato': quando, 'codice': 'NDC', 'prefisso': '',
                       'link': {'scheda': 'https://dailymed.nlm.nih.gov/dailymed/search.cfm?labeltype=all&query={c}'}}, e


# ---------- UE: EMA, farmaci autorizzati centralmente (senza confezioni) ----------
def europa():
    import openpyxl
    dati, quando = scarica('https://www.ema.europa.eu/en/documents/report/medicines-output-medicines-report_en.xlsx')
    wb = openpyxl.load_workbook(io.BytesIO(dati), read_only=True, data_only=True)
    ws = wb.worksheets[0]
    righe = list(ws.iter_rows(values_only=True))
    # l'intestazione non è sempre nella prima riga: si cerca quella con "Name of medicine"
    h = next(i for i, r in enumerate(righe) if r and any(str(c or '').strip().lower() in ('name of medicine', 'medicine name') for c in r))
    col = {str(c or '').strip().lower(): i for i, c in enumerate(righe[h])}
    g = lambda r, *nomi: next((str(r[col[n]] or '').strip() for n in nomi if n in col and r[col[n]] is not None), '')
    e = Elenco()
    for r in righe[h + 1:]:
        if not r or g(r, 'category').lower() not in ('human', ''):
            continue
        nome = g(r, 'name of medicine', 'medicine name')
        if not nome:
            continue
        num = g(r, 'ema product number', 'product number') or nome
        stato = g(r, 'medicine status', 'authorisation status').lower()
        f = e.farmaco(num, nome, ('', g(r, 'marketing authorisation developer / applicant / holder', 'marketing authorisation holder/company name', 'marketing authorisation holder')),
                      g(r, 'atc code (human)', 'atc code'), g(r, 'active substance', 'international non-proprietary name (inn) / common name'))
        f.append(g(r, 'medicine url', 'url'))
        f.append('A' if 'authorised' in stato and 'withdrawn' not in stato else 'R')
    return [dati], {'fonte': 'EMA', 'licenza': 'EMA, riuso con citazione della fonte', 'url': 'https://www.ema.europa.eu/en/medicines/download-medicine-data',
                    'aggiornato': quando, 'codice': '', 'prefisso': '', 'link': {}}, e


# da aumentare quando cambia il modo di leggere una fonte: l'elenco si ripubblica anche se la fonte è la stessa
REVISIONE = {'US': b'2'}

PAESI = {'IT': italia, 'FR': francia, 'US': stati_uniti, 'EU': europa}


def main():
    if len(sys.argv) < 3 or sys.argv[1] not in PAESI:
        raise SystemExit(__doc__)
    paese, uscita = sys.argv[1], sys.argv[2]
    meta_attuale = None
    if '--meta-attuale' in sys.argv:
        p = sys.argv[sys.argv.index('--meta-attuale') + 1]
        if os.path.exists(p):
            meta_attuale = json.load(open(p))
    sorgenti, info, e = PAESI[paese]()
    sha = hashlib.sha256(b''.join(hashlib.sha256(s).digest() for s in sorgenti) + REVISIONE.get(paese, b'')).hexdigest()
    if meta_attuale and meta_attuale.get('sha') == sha:
        print('Elenco %s invariato (%s)' % (paese, info['aggiornato']))
        sys.exit(3)
    if len(e.far) < 100:
        raise SystemExit('Elenco %s troppo corto (%d farmaci): formato della fonte cambiato?' % (paese, len(e.far)))
    elenco = {'v': 2, 'paese': paese, **info, **e.json()}
    os.makedirs(uscita, exist_ok=True)
    corpo = gzip.compress(json.dumps(elenco, ensure_ascii=False, separators=(',', ':')).encode('utf-8'), 9)
    open(os.path.join(uscita, 'farmaci-%s.json.gz' % paese), 'wb').write(corpo)
    meta = {'v': 2, 'paese': paese, 'aggiornato': info['aggiornato'], 'sha': sha, 'farmaci': len(e.far), 'confezioni': e.n,
            'byte': len(corpo), 'fonte': info['fonte'], 'licenza': info['licenza']}
    json.dump(meta, open(os.path.join(uscita, 'farmaci-%s-meta.json' % paese), 'w'), ensure_ascii=False, indent=1)
    print('Elenco %s: %d farmaci, %d confezioni, %d KB' % (paese, len(e.far), e.n, len(corpo) // 1024))


if __name__ == '__main__':
    main()
