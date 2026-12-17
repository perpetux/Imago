#!/usr/bin/env python3
"""Genera www/vendor/off-dati.js dalle tassonomie di Open Food Facts (additivi e allergeni).
Uso: python3 dati/genera-off.py   (scarica da static.openfoodfacts.org)
Dati © Open Food Facts contributors, licenza Open Database License (ODbL)."""
import json, os, re, urllib.request

def prendi(nome):
    with urllib.request.urlopen('https://static.openfoodfacts.org/data/taxonomies/%s.json' % nome) as r:
        return json.load(r)

LINGUE = ['it', 'en', 'es', 'fr', 'de']


def nome(v, lingua='it'):
    n = v.get('name', {})
    return n.get(lingua) or n.get('en') or ''


def nomi(v, pulisci=lambda x: x):
    """Nome nelle cinque lingue dell'app; si tengono solo quelli diversi dall'inglese (che fa da riserva)."""
    en = pulisci(nome(v, 'en'))
    o = {'en': en}
    for l in LINGUE:
        t = pulisci((v.get('name') or {}).get(l, ''))
        if t and t != en:
            o[l] = t
    return o

classi = {k: nomi(v) for k, v in prendi('additives_classes').items()}
add = {}
for k, v in prendi('additives').items():
    m = re.match(r'^en:(e\d+[a-z]?(?:\([ivx]+\))?)$', k)
    if not m:
        continue
    via = lambda x: re.sub(r'^E\d+[a-z]?(\([ivx]+\))?\s*-\s*', '', x, flags=re.I).strip()
    r = (v.get('efsa_evaluation_overexposure_risk') or {}).get('en', '').replace('en:', '')
    o = {'n': nomi(v, via)}
    if r in ('high', 'moderate', 'no'):
        o['r'] = {'high': 2, 'moderate': 1, 'no': 0}[r]
    cl = [c.strip() for c in (v.get('additives_classes') or {}).get('en', '').split(',') if c.strip()]
    if cl:
        o['c'] = [classi.get(c, {'en': c.replace('en:', '')}) for c in cl]
    gr = [g.strip().replace('en:', '') for g in (v.get('efsa_evaluation_exposure_95th_greater_than_adi') or {}).get('en', '').split(',') if g.strip()]
    if gr:
        o['g'] = gr
    d = (v.get('efsa_evaluation_date') or {}).get('en', '')
    if d:
        o['d'] = d[:4]
    if (v.get('anses_additives_of_interest') or {}).get('en') == 'yes':
        o['a'] = 1
    if (v.get('vegan') or {}).get('en') == 'no':
        o['v'] = 0
    add[m.group(1)] = o

all_ = {k: nomi(v) for k, v in prendi('allergens').items() if k.startswith('en:') and nome(v, 'en')}

qui = os.path.dirname(os.path.abspath(__file__))
dest = os.path.join(qui, '..', 'www', 'vendor', 'off-dati.js')
with open(dest, 'w', encoding='utf-8') as f:
    f.write('// Generato da dati/genera-off.py. Dati © Open Food Facts contributors, Open Database License (ODbL).\n')
    f.write('// Nomi come {en, it, es, fr, de} (solo le lingue diverse dall\'inglese). OFF_ADD: additivo -> {n: nome, r: rischio di sovraesposizione EFSA (0 nessuno, 1 moderato, 2 alto), c: funzioni,\n')
    f.write('//   g: fasce oltre la dose giornaliera accettabile, d: anno della valutazione EFSA, a: segnalato da ANSES, v: 0 non vegano}\n')
    f.write('var OFF_ADD = ' + json.dumps(add, ensure_ascii=False, separators=(',', ':')) + ';\n')
    f.write('var OFF_ALL = ' + json.dumps(all_, ensure_ascii=False, separators=(',', ':')) + ';\n')
print(len(add), 'additivi,', len(all_), 'allergeni ->', os.path.relpath(dest))
