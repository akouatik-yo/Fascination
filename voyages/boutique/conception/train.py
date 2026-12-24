#!/usr/bin/env python3
"""Voyages · boutique : compose les images du petit train du grenier à partir des calques de train-rendu.js.
     python3 -I voyages/boutique/conception/train.py <dossier de travail> voyages/boutique/images/modules
   Sorties : mo-grenier-endormi / -eveille / -p-base / -p-v00…v35 / -p-panache (.webp) et grenier-jouet.json (zones à recopier dans SCENES.json). """
import os, sys, json
import numpy as np
from PIL import Image, ImageFilter

SRC, OUT = sys.argv[1], sys.argv[2]
M = json.load(open(os.path.join(SRC, 'meta.json')))
W, H, w, h, N = M['W'], M['H'], M['w'], M['h'], M['vues']
rng = np.random.default_rng(7)
GRAIN = np.asarray(Image.fromarray((rng.normal(128, 34, (H // 1, W // 1))).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.7))).astype(np.float32) - 128


def lire(nom, c):
    a = np.fromfile(os.path.join(SRC, nom), np.uint8).astype(np.float32)
    return a.reshape(h, w, c) if c > 1 else a.reshape(h, w)


def petit(a):
    """réduction par 3 (moyenne) d'un tableau (h, w[, n])"""
    s = h // H
    b = a.reshape(H, s, W, s, *a.shape[2:])
    return b.mean(axis=(1, 3))


def flou(m, r):
    return np.asarray(Image.fromarray(m.clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))).astype(np.float32)


def sur(haut, bas):
    """composition « au-dessus » en couleurs prémultipliées (rgb 0..255, alpha 0..1)"""
    c1, a1 = haut
    c0, a0 = bas
    return c1 + c0 * (1 - a1[..., None]), a1 + a0 * (1 - a1)


def solide(nom):
    a = lire(nom + '.rgba', 4)
    al = a[..., 3] / 255
    c = petit(a[..., :3] * al[..., None])
    al = petit(al)
    c = c + (GRAIN * 0.16)[..., None] * al[..., None]
    return c.clip(0, 255), al


def ombre(nom):
    a = petit(lire(nom + '.om1', 1))
    b = petit(lire(nom + '.om2', 1))
    al = (flou(a, 5) * 0.40 + flou(b, 2.2) * 0.34 + flou(b, 9) * 0.14) / 255
    c = np.zeros((H, W, 3), np.float32)
    c[..., 0], c[..., 1], c[..., 2] = 14, 7, 12
    al = al.clip(0, 0.74)
    return c * al[..., None], al


def halo(nom, couche, force=1.0):
    """les fenêtres et lampes allumées débordent un peu de lumière"""
    lu = petit(lire(nom + '.lu', 1)) * (couche[1] > 0.2)
    g = np.maximum(flou(lu, 4) * 1.5, flou(lu, 13) * 2.2) / 255 * force
    g = g.clip(0, 0.55)
    c, a = couche
    return c + np.array([255, 170, 70], np.float32) * g[..., None] * 0.8, (a + g * 0.45 * (1 - a)).clip(0, 1)


def tache(cx, cy, rx, ry, rgb, force):
    yy, xx = np.mgrid[0:H, 0:W]
    al = np.exp(-(((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2) * 2.2) * force
    c = np.array(rgb, np.float32) * al[..., None]
    return c, al


def image(couche):
    c, a = couche
    a = a.clip(0, 1)
    a = np.where(a < 0.012, 0, a)
    rgb = np.where(a[..., None] > 0, c / np.maximum(a[..., None], 1e-4), 0).clip(0, 255)
    return Image.fromarray(np.dstack([rgb, a * 255]).astype(np.uint8), 'RGBA')


def ecrire(im, nom, q=84):
    im.save(os.path.join(OUT, nom), 'WEBP', quality=q, method=6, alpha_quality=80)
    return os.path.getsize(os.path.join(OUT, nom))


om_base = ombre('base')
base = sur(solide('base'), om_base)
base_lit = halo('base-lit', sur(solide('base-lit'), om_base), 0.8)
I = M['infos']


def panache(couche, i, n=4):
    for k in range(n, 0, -1):
        j = i - (k - 1) * 2
        if j < 1:
            continue
        x, y = I[j]['cheminee']
        r = (9 + 8 * k) * (W / 1100)
        couche = sur(tache(x * W + 3 * k, y * H - 12 - 13 * k, r, r * 0.82, (232, 224, 224), 0.66 - 0.12 * k), couche)
    return couche


def fanal(couche, i, force):
    x, y = I[i]['phare']
    return sur(tache(x * W, y * H, W * 0.016, W * 0.012, (255, 214, 130), force), couche)


rest_om = ombre('v0')
rest_off = sur(solide('v0-eteint'), rest_om)
rest_on = fanal(halo('v0', sur(solide('v0'), rest_om)), 0, 0.75)
ecrire(image(sur(rest_off, base)), 'mo-grenier-endormi.webp', 88)
ecrire(image(sur(rest_on, base_lit)), 'mo-grenier-eveille.webp', 88)
ecrire(image(base_lit), 'mo-grenier-p-base.webp', 86)
pieces, total = [], 0
for i in range(N):
    nom = 'v0' if i == 0 else 'v%d' % i
    c = fanal(halo(nom, sur(solide(nom), ombre('v%d' % i))), i, 0.6)
    if i:
        c = panache(c, i)
    im = image(c)
    b = im.getchannel('A').point(lambda v: 255 if v > 4 else 0).getbbox()
    f = 'mo-grenier-p-v%02d.webp' % i
    c_ = im.crop(b)
    total += ecrire(c_.resize((round(c_.width * .74), round(c_.height * .74)), Image.LANCZOS), f, 55)
    pieces.append({'src': f, 'zone': [round(b[0] / W, 4), round(b[1] / H, 4), round((b[2] - b[0]) / W, 4), round((b[3] - b[1]) / H, 4)]})
# le dernier soupir, à quai
x, y = I[0]['cheminee']
c = sur(tache(x * W, y * H - 34, 34, 28, (236, 228, 228), 0.7), tache(x * W - 14, y * H - 18, 22, 18, (228, 220, 224), 0.6))
im = image(c)
b = im.getchannel('A').point(lambda v: 255 if v > 4 else 0).getbbox()
total += ecrire(im.crop(b), 'mo-grenier-p-panache.webp', 70)
res = {'box': M['box'], 'taille': [W, H], 'vues': pieces, 'panache': [round(b[0] / W, 4), round(b[1] / H, 4), round((b[2] - b[0]) / W, 4), round((b[3] - b[1]) / H, 4)],
       'cible': [round(v, 3) for v in I[0]['milieu']], 'poids_vues': total}
json.dump(res, open(os.path.join(SRC, 'grenier-jouet.json'), 'w'))
print(res['box'], res['taille'], res['cible'], 'vues : %d Ko' % (total // 1024))
