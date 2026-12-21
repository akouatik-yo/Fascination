# L'Eau — prépare les images générées : planches détourées (fond gris uni -> alpha), décors (ciel gris -> alpha), textures (WebP).
# Usage : python3 -I eau-detourer.py <dossier des originaux> <dossier de sortie>   (copie : ne touche jamais aux originaux)
import sys, os, glob
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi
src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)

def fond_depuis(a, bg, tol, graines):
    proche = np.sqrt(((a - bg) ** 2).sum(axis=2)) < tol
    lab, n = ndi.label(proche)
    ids = set(np.unique(graines(lab))) - {0}
    return np.isin(lab, list(ids))

def detourer(im, tol, depart):
    a = np.asarray(im.convert('RGB'), dtype=np.float32)
    if depart == 'decor':      # ciel gris en haut, mer grise en bas : deux fonds différents
        fond = fond_depuis(a, np.median(a[0:4].reshape(-1, 3), axis=0), tol, lambda l: l[0:3]) | \
               fond_depuis(a, np.median(a[-4:].reshape(-1, 3), axis=0), tol, lambda l: l[-3:])
    else:
        bg = np.median(np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]]), axis=0)
        fond = fond_depuis(a, bg, tol, lambda l: np.concatenate([l[0], l[-1], l[:, 0], l[:, -1]]))
    alpha = Image.fromarray(np.where(fond, 0, 255).astype(np.uint8))
    alpha = alpha.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.1))
    r = im.convert('RGBA'); r.putalpha(alpha); return r

for f in sorted(glob.glob(os.path.join(src, 'eau-*.png'))):
    nom = os.path.basename(f)[:-4]
    im = Image.open(f)
    if nom.startswith('eau-planche-'):
        im = detourer(im, 26, 'tout')
    elif nom.startswith('eau-decor-'):
        im = im if 'hall' in nom else detourer(im, 22, 'decor')   # ciel et mer en alpha ; le hall reste entier
    else:
        im = im.convert('RGB')
    im.save(os.path.join(out, nom + '.webp'), 'WEBP', quality=84, method=6)
    print(nom, im.size, os.path.getsize(os.path.join(out, nom + '.webp')) // 1024, 'Ko')
