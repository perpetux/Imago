#!/usr/bin/env python3
"""Genera www/vendor/off-dati.js dalle tassonomie di Open Food Facts (additivi e allergeni).
Uso: python3 dati/genera-off.py   (scarica da static.openfoodfacts.org)
Dati © Open Food Facts contributors, licenza Open Database License (ODbL)."""
import json, os, re, urllib.request

def prendi(nome):
    with urllib.request.urlopen('https://static.openfoodfacts.org/data/taxonomies/%s.json' % nome) as r:
        return json.load(r)

def nome(v, lingua='it'):
    n = v.get('name', {})
    return n.get(lingua) or n.get('en') or ''

add = {}
for k, v in prendi('additives').items():
    m = re.match(r'^en:(e\d+[a-z]?(?:\([ivx]+\))?)$', k)
    if not m:
        continue
    t = re.sub(r'^E\d+[a-z]?(\([ivx]+\))?\s*-\s*', '', nome(v), flags=re.I).strip()
    r = (v.get('efsa_evaluation_overexposure_risk') or {}).get('en', '').replace('en:', '')
    o = {'n': t}
    if r in ('high', 'moderate', 'no'):
        o['r'] = {'high': 2, 'moderate': 1, 'no': 0}[r]
    add[m.group(1)] = o

all_ = {k: nome(v) for k, v in prendi('allergens').items() if k.startswith('en:') and nome(v)}

qui = os.path.dirname(os.path.abspath(__file__))
dest = os.path.join(qui, '..', 'www', 'vendor', 'off-dati.js')
with open(dest, 'w', encoding='utf-8') as f:
    f.write('// Generato da dati/genera-off.py. Dati © Open Food Facts contributors, Open Database License (ODbL).\n')
    f.write('// OFF_ADD: additivo -> {n: nome, r: rischio di sovraesposizione EFSA 0 nessuno, 1 moderato, 2 alto}\n')
    f.write('var OFF_ADD = ' + json.dumps(add, ensure_ascii=False, separators=(',', ':')) + ';\n')
    f.write('var OFF_ALL = ' + json.dumps(all_, ensure_ascii=False, separators=(',', ':')) + ';\n')
print(len(add), 'additivi,', len(all_), 'allergeni ->', os.path.relpath(dest))
