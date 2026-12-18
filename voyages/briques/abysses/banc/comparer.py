#!/usr/bin/env python3
# Compare deux dossiers de captures du banc (avant, après) : pixels de la page entière et empreinte du canvas WebGL.
# Usage : comparer.py <dossier_avant> <dossier_apres> [sortie.tsv]
#   - « canvas » : empreinte du dernier tableau WebGL (indépendante de la composition du DOM) ;
#   - « pixels » : captures PNG de la page entière (WebGL + DOM) ; écart maximal par canal et nombre de pixels différents.
# Lit aussi les _bilan-*.json : erreurs ou avertissements de console, requêtes réseau.
import sys, os, glob, json
import numpy as np
from PIL import Image
a, b = sys.argv[1], sys.argv[2]

def bilans(d):
    out = {}
    for p in glob.glob(d + '/_bilan-*.json'):
        for e in json.load(open(p)):
            out[e['name']] = e
    return out

BA, BB = bilans(a), bilans(b)
rows = []
for n in sorted(os.path.basename(p)[:-4] for p in glob.glob(a + '/*.png')):
    pa, pb = f'{a}/{n}.png', f'{b}/{n}.png'
    ea, eb = BA.get(n, {}), BB.get(n, {})
    ha, hb = ea.get('info', {}).get('empreinte'), eb.get('info', {}).get('empreinte')
    canvas = 'n/a' if not ha or not hb else ('identique' if ha == hb else 'DIFFÉRENT')
    erreurs = len(ea.get('log', [])) + len(eb.get('log', []))
    if not os.path.exists(pb):
        rows.append((n, 'absent', '', '', '', canvas, erreurs)); continue
    A = np.asarray(Image.open(pa).convert('RGB')).astype(int)
    B = np.asarray(Image.open(pb).convert('RGB')).astype(int)
    if A.shape != B.shape:
        rows.append((n, 'taille', str(A.shape), str(B.shape), '', canvas, erreurs)); continue
    d = np.abs(A - B)
    nz = int((d.max(axis=2) > 0).sum())
    rows.append((n, 'ok', int(d.max()), nz, f'{100*nz/(A.shape[0]*A.shape[1]):.4f}', canvas, erreurs))
out = ['cas\tetat\tecart_max\tpixels_differents\tpct\tcanvas\tmessages_console']
out += ['\t'.join(map(str, r)) for r in rows]
print('\n'.join(out))
if len(sys.argv) > 3: open(sys.argv[3], 'w').write('\n'.join(out) + '\n')
tot = len(rows)
ident = sum(1 for r in rows if r[1] == 'ok' and r[2] == 0)
cv = sum(1 for r in rows if r[5] == 'identique')
cvd = sum(1 for r in rows if r[5] == 'DIFFÉRENT')
print(f'# pixels identiques : {ident}/{tot} ; canvas identique : {cv}, différent : {cvd}, non mesuré : {tot-cv-cvd} ; cas avec messages de console : {sum(1 for r in rows if r[6])}', file=sys.stderr)
