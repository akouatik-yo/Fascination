"""Finition des rendus de po_droste.py et po_pieces.py (avec la mise au ton des rendus du manoir, finir.py) :
<nom>.webp, <nom>-parts.webp (R bougies, V ce qui vit, B lampe), <nom>-loin.png (distance : R octet fort, V octet faible, en 1/4096 de 1/d).
Usage (python des rendus) : po_finir.py <dossier des .exr> <dossier de sortie> [--expo=.98 --bougies=1 ...]"""
import sys, os, glob
ICI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(ICI, '..', '..', 'manoir', 'blender'))
import numpy as np
from PIL import Image
import finir
a = [x for x in sys.argv[1:] if not x.startswith('--')]; o = dict(finir.DOSE); o.update({x[2:].split('=')[0]: float(x.split('=')[1]) for x in sys.argv[1:] if x.startswith('--')})
os.makedirs(a[1], exist_ok=True)
for f in sorted(glob.glob(a[0] + '/*.exr')):
    n = os.path.basename(f)[:-4]; s = f'{a[1]}/{n}.webp'
    if n.endswith('.encours') or (os.path.exists(s) and os.path.getmtime(s) > os.path.getmtime(f)): continue
    g = finir.composer(f, o); tot = sum(g.values()); im = finir.agx(tot * 2. ** o['expo'], o['sat'], o['puiss']); H, W = tot.shape[:2]
    Image.fromarray((im * 255 + np.random.default_rng(1).uniform(0, 1, im.shape)).clip(0, 255).astype('u1')).save(s, quality=90, method=6)
    L = {k: v @ np.array([.2126, .7152, .0722]) for k, v in g.items()}; t = sum(L.values()) + 1e-6; q = np.stack([L[k] / t for k in ('bougies', 'sable', 'lampe')], -1)
    Image.fromarray((np.clip(q, 0, 1) * 255 + .5).astype('u1')).resize((W // 2, H // 2), Image.LANCZOS).save(f'{a[1]}/{n}-parts.webp', quality=86, method=6)
    d, _ = finir.lire(f); m = d['Mist']; m = np.clip(m[[*m][0]], 0, 1) * 40.
    p = np.pad(m, 1, 'edge'); pres = np.min([p[i:i + H, j:j + W] for i in range(3) for j in range(3)], 0)        # le plus proche des 3 x 3 voisins
    c = (np.clip(1 / np.maximum(pres, .5) / 2, 0, 1) * 65535 + .5).astype('u4'); c = np.asarray(Image.fromarray(c.astype('i4')).resize((W // 2, H // 2), Image.NEAREST)).astype('u4')
    Image.fromarray(np.stack([c >> 8, c & 255, c * 0], -1).astype('u1')).save(f'{a[1]}/{n}-loin.png')
    print('fini', n, W, H, flush=True)
