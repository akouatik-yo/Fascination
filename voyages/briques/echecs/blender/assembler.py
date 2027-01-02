# assemble les cartes cuites en trois planches et les maillages en un seul fichier (ec-cartes.js).
# usage : python3 assembler.py SORTIE_DES_CUISSONS FICHIER.js
import sys, json, base64, io, os
import numpy as np
from PIL import Image
D, DEST = sys.argv[1], sys.argv[2]
ORDRE = 'KQBNRPkqbnrp'; T = 512; regard = dict(K=0, q=0)
planches = {x: Image.new('RGB', (T * 4, T * 3), (128, 128, 255) if x == 'n' else (0, 0, 0)) for x in 'con'}
pieces = {}
b64 = lambda a: base64.b64encode(a.tobytes()).decode()
for i, cle in enumerate(ORDRE):
    nom = cle.lower() + ('_M' if cle.isupper() else '_m'); col, lig = i % 4, i // 4
    lire = lambda x: np.asarray(Image.open(os.path.join(D, '%s_%s.png' % (x, nom))).convert('RGB'), np.float32) / 255
    c, o, n, a, k = (lire(x) for x in 'conak')
    laine = ((o[..., 1:2] > .88) & (o[..., 2:3] < .5)).astype(np.float32)          # la toison garde sa clarté
    metal = o[..., 2:3]
    ombre = (.64 + .36 * a[..., :1]) * (.7 + .3 * k[..., :1])
    ombre = ombre * (1 - laine * .55) + laine * .55
    ombre = ombre * (1 - metal * .6) + metal * .6
    c = np.clip(c * ombre * (1 + .06 * laine), 0, 1)
    for x, im in (('c', c), ('o', o), ('n', n)):
        planches[x].paste(Image.fromarray((im * 255 + .5).astype(np.uint8)), (col * T, lig * T))
    m = json.load(open(os.path.join(D, 'm_%s.json' % nom))); r = {'h': m['h'], 'regard': regard.get(cle, 1)}
    for o_ in ('corps', 'part'):
        if o_ not in m: continue
        d = m[o_]; uv = np.array(d['u'], np.float32); uv = np.stack([(col + uv[:, 0]) / 4, (2 - lig + uv[:, 1]) / 3], 1).astype(np.float32)
        assert len(d['p']) < 65536
        r[o_] = [b64(np.array(d['p'], np.float32)), b64((np.array(d['n']) * 127).round().astype(np.int8)), b64((uv * 65535).round().astype(np.uint16)), b64(np.array(d['i'], np.uint16))]
    pieces[cle] = r
def url(im, q):
    t = io.BytesIO(); im.save(t, 'WEBP', quality=q, method=6); return 'data:image/webp;base64,' + base64.b64encode(t.getvalue()).decode()
cartes = {'couleur': url(planches['c'], 90), 'orm': url(planches['o'], 88), 'normale': url(planches['n'], 90)}
open(DEST, 'w').write('/* echecs · les douze pièces sculptées : maillages légers et cartes cuites (produit par blender/assembler.py). */\n'
    "(function (r) { 'use strict'; const EC = r.EC = r.EC || {};\nEC.CARTES = " + json.dumps(cartes) + ';\nEC.PIECES = ' + json.dumps(pieces) + ';\n})(typeof window !== \'undefined\' ? window : globalThis);\n')
for x in 'con': planches[x].resize((1024, 768)).save(os.path.join(D, 'planche_%s.png' % x))
print('triangles', {k: sum(len(base64.b64decode(v[x][3])) // 6 for x in ('corps', 'part') if x in v) for k, v in pieces.items() for v in [v]})
print('octets', os.path.getsize(DEST))
