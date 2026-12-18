#!/usr/bin/env python3
# Compare deux dossiers de captures du banc (avant, après) : pixels de la page entière et empreinte du canvas de la feuille.
# Usage : comparer.py <dossier_avant> <dossier_apres> [sortie.tsv]
import sys, os, glob, json
import numpy as np
from PIL import Image
a, b = sys.argv[1], sys.argv[2]
def bilans(d):
    out = {}
    for p in glob.glob(d + '/_bilan-*.json'):
        vp = os.path.basename(p).split('-')[1]
        for e in json.load(open(p)):
            out[vp + '-' + e['name']] = e
    return out
BA, BB = bilans(a), bilans(b)
rows = []
for p in sorted(glob.glob(a + '/*.png')):
    n = os.path.basename(p)[:-4]
    vp, rest = n.split('-', 1)
    cas, _, inst = rest.rpartition('-')
    ea, eb = BA.get(vp + '-' + cas, {}), BB.get(vp + '-' + cas, {})
    ha, hb = ea.get('hashes', {}).get(inst), eb.get('hashes', {}).get(inst)
    canvas = 'n/a' if not ha or not hb else ('identique' if ha == hb else 'DIFFERENT')
    erreurs = len(ea.get('log', [])) + len(eb.get('log', [])) + (1 if ea.get('err') or eb.get('err') else 0)
    pb = f'{b}/{n}.png'
    if not os.path.exists(pb):
        rows.append((n, 'absent', '', '', '', canvas, erreurs, '')); continue
    A = np.asarray(Image.open(p).convert('RGB')).astype(int)
    B = np.asarray(Image.open(pb).convert('RGB')).astype(int)
    if A.shape != B.shape:
        rows.append((n, 'taille', str(A.shape), str(B.shape), '', canvas, erreurs, '')); continue
    d = np.abs(A - B).max(axis=2)
    nz = int((d > 0).sum())
    box = ''
    if nz:
        ys, xs = np.nonzero(d)
        box = f'x{xs.min()}-{xs.max()} y{ys.min()}-{ys.max()}'
    rows.append((n, 'ok', int(np.abs(A - B).max()), nz, f'{100*nz/d.size:.4f}', canvas, erreurs, box))
out = ['cas\tetat\tecart_max\tpixels_differents\tpct\tcanvas\tmessages_console\tzone']
out += ['\t'.join(map(str, r)) for r in rows]
print('\n'.join(out))
if len(sys.argv) > 3: open(sys.argv[3], 'w').write('\n'.join(out) + '\n')
tot = len(rows); nul = sum(1 for r in rows if r[1] == 'ok' and r[3] == 0)
print(f'\n{tot} captures, {nul} identiques au pixel, {tot-nul} différentes', file=sys.stderr)
