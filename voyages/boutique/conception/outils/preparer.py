# Prépare les images de la boutique pour le moteur : détourage, agrandissement, WebP, inventaire.
# usage : python3 preparer.py [dossier-ou-nom ...]   (sans argument : tout)
import re, os, sys, json, glob
import numpy as np
from PIL import Image, ImageFilter, ImageDraw

SRC = '/tmp/claude-0/s/515063359715/scratchpad/codex/images/boutique/'
DST = '/home/user/Fascination/voyages/boutique/images/'
BIBLE = '/tmp/claude-0/s/515063359715/scratchpad/boutique/conception/BIBLE.md'

# --- index (BIBLE section 11) : dossier, fichier, cadrage, style, usage
idx = []
for l in open(BIBLE, encoding='utf-8'):
    m = re.match(r'\| (\S+) \| `([^`]+)\.png` \| (\S+) \| (\S) \| (.*) \|\s*$', l)
    if m: idx.append(m.groups())

def flood_fond(a, seuil):
    """Fond = pixels quasi blancs reliés au bord."""
    d = 255 - a.min(axis=2)
    m = Image.fromarray(np.uint8((d < seuil) * 255)).copy()
    w, h = m.size
    pts = [(x, 0) for x in range(0, w, 8)] + [(x, h - 1) for x in range(0, w, 8)] + \
          [(0, y) for y in range(0, h, 8)] + [(w - 1, y) for y in range(0, h, 8)]
    for p in pts:
        if m.getpixel(p) == 255:
            ImageDraw.floodfill(m, p, 128)
    fond = np.asarray(m) == 128
    # trous enfermés (dans un cadre, un anneau) : grands, quasi blancs et plats -> fond aussi
    cand = (d < seuil) & ~fond
    core = Image.fromarray(np.uint8(cand * 255)).filter(ImageFilter.MinFilter(5)).copy()
    full = Image.fromarray(np.uint8(cand * 255)).copy()
    for _ in range(300):
        reste = np.argwhere(np.asarray(core) == 255)
        if not len(reste): break
        y, x = (int(reste[0][0]), int(reste[0][1]))
        avant = np.asarray(core).copy()
        ImageDraw.floodfill(core, (x, y), 64)
        zone = (np.asarray(core) == 64) & (avant == 255)
        if zone.sum() > 600 and (d[zone] < 8).mean() > 0.9:
            ImageDraw.floodfill(full, (x, y), 128)
        ImageDraw.floodfill(core, (x, y), 32)
    fond |= (np.asarray(full) == 128)
    return fond

def detourer(im, seuil=16):
    a = np.asarray(im.convert('RGB'), dtype=np.float32)
    fond = flood_fond(a, seuil)
    inner = Image.fromarray(np.uint8((~fond) * 255))
    # alpha : bord adouci, érodé d'un pixel pour manger le liseré clair
    al = inner.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.0))
    A = np.asarray(al, dtype=np.float32) / 255
    # couleur : au bord, on remplace par la couleur de l'intérieur proche (défrangeage)
    core = Image.fromarray(np.uint8((~fond) * 255)).filter(ImageFilter.MinFilter(7))
    M = np.asarray(core, dtype=np.float32) / 255
    def blur(x, r): return np.asarray(Image.fromarray(np.uint8(np.clip(x, 0, 255))).filter(ImageFilter.GaussianBlur(r)), dtype=np.float32)
    num = np.stack([blur(a[..., c] * M, 3) for c in range(3)], -1)
    den = blur(M * 255, 3)[..., None] / 255
    bleed = np.where(den > 0.02, num / np.maximum(den, 1e-3), a)
    band = (np.asarray(core) < 128)
    rgb = np.where(band[..., None], bleed, a)
    rgba = np.dstack([np.clip(rgb, 0, 255), A * 255]).astype(np.uint8)
    return Image.fromarray(rgba, 'RGBA')

def bbox_alpha(im):
    return Image.fromarray(np.asarray(im)[..., 3]).point(lambda v: 255 if v > 40 else 0).getbbox()

def crop_box(bb, size, marge=0.02):
    x0, y0, x1, y1 = bb
    w, h = x1 - x0, y1 - y0
    mx, my = w * marge, h * marge
    return (max(0, int(x0 - mx)), max(0, int(y0 - my)), min(size[0], int(x1 + mx)), min(size[1], int(y1 + my)))

def agrandir(im, f=2):
    im = im.resize((im.width * f, im.height * f), Image.LANCZOS)
    return im.filter(ImageFilter.UnsharpMask(radius=1.6, percent=45, threshold=3))

def save(im, path, q, alpha=False):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im.save(path, 'WEBP', quality=q, method=6, alpha_quality=92 if alpha else 100)
    return os.path.getsize(path)

def main():
    filtre = set(sys.argv[1:])
    inv_path = DST + 'INVENTAIRE.json'
    inv = json.load(open(inv_path, encoding='utf-8')) if os.path.exists(inv_path) else {}
    # paires endormi/éveillé : cadre commun
    paires = {}
    for d, f, cad, sty, usage in idx:
        m = re.match(r'(.*)-(endormi|eveille|reaction)$', f)
        if m and cad in ('objet', 'portrait') and d == 'modules':
            paires.setdefault(m.group(1), []).append(f)
    cadres = {}
    for base, fs in paires.items():
        boxes = []; size = None
        for f in fs:
            p = f'{SRC}modules/{f}.png'
            if not os.path.exists(p): continue
            im = Image.open(p); size = im.size
            boxes.append(bbox_alpha(detourer(im)))
        boxes = [b for b in boxes if b]
        if boxes:
            u = (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))
            cadres[base] = crop_box(u, size)
    for d, f, cad, sty, usage in idx:
        if filtre and d not in filtre and f not in filtre: continue
        p = f'{SRC}{d}/{f}.png'
        if not os.path.exists(p): continue
        im = Image.open(p).convert('RGB')
        out = f'{DST}{d}/{f}.webp'
        alpha = False
        if cad in ('objet', 'portrait'):
            rgba = detourer(im)
            base = re.sub(r'-(endormi|eveille|reaction)$', '', f)
            if d == 'modules' and base in cadres:
                bb = cadres[base]
            else:
                bb = crop_box(bbox_alpha(rgba), im.size)
            r = rgba.crop(bb)
            if max(r.size) > 1024:
                s = 1024 / max(r.size); r = r.resize((round(r.width * s), round(r.height * s)), Image.LANCZOS)
            n = save(r, out, 86, alpha=True); alpha = True; res = r.size
        elif cad == 'lumineux':
            r = im
            if max(r.size) > 1024:
                s = 1024 / max(r.size); r = r.resize((round(r.width * s), round(r.height * s)), Image.LANCZOS)
            n = save(r, out, 88); res = r.size
        elif cad in ('texture', 'icone'):
            n = save(im, out, 88); res = im.size
        else:  # plaque, recoin, interieur, maquette
            r = agrandir(im, 2)
            n = save(r, out, 86); res = r.size
        inv[f'{d}/{f}.webp'] = {'source': f'{d}/{f}.png', 'largeur': res[0], 'hauteur': res[1], 'alpha': alpha,
                                'lieu': d, 'cadrage': cad, 'style': sty, 'usage': usage, 'octets': n}
        print(d, f, res, n, flush=True)
    os.makedirs(DST, exist_ok=True)
    json.dump(inv, open(inv_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1, sort_keys=True)

main()
