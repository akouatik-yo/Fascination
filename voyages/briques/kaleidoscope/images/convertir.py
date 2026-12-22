#!/usr/bin/env python3
"""Copies WebP des images générées, pour le module. Les originaux ne sont jamais modifiés.
Usage : python3 -I convertir.py <dossier des PNG> <dossier de sortie>
- planche d'objets : fond blanc détouré (alpha), rectangle de chaque objet dans planche.json ;
- textures : raccord corrigé si besoin (fondu d'un bord sur l'autre) ;
- laiton et cuir : les deux moitiés séparées."""
import json
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

SRC, DST = sys.argv[1], sys.argv[2]

NOMS = ['perle dorée', 'perle argentée', 'cabochon bleu', 'cabochon rubis', 'mica', 'feuille d’or',
        'boucle de laiton', 'rouage de laiton', 'roue d’acier', 'coquillage', 'nacre', 'pétale de rose',
        'pétale de bleuet', 'plume', 'graine de lin', 'graine d’érable', 'résine ambrée', 'résine verte',
        'rocaille turquoise', 'millefiori', 'quartz', 'sequin cuivré', 'étoile de mer', 'aile de libellule']
TROUS = {6, 7, 8, 18, 21}  # objets percés : le blanc enfermé est aussi du fond
AILE = 23                  # aile ajourée : transparence d'après la clarté


def ouvrir(nom):
    return Image.open(os.path.join(SRC, nom + '.png')).convert('RGB')


def ecrire(im, nom, **o):
    chemin = os.path.join(DST, nom + '.webp')
    im.save(chemin, 'WEBP', method=6, **o)
    print(f'{nom}.webp {im.width}x{im.height} {os.path.getsize(chemin) // 1024} Ko')


def planche():
    a = np.asarray(ouvrir('kc-planche-artisan')).astype(np.float32)
    h, l = a.shape[:2]
    ecart = 255 - a.min(axis=2)  # distance au blanc
    clair = ecart < 9
    zones, _ = ndimage.label(clair)
    bords = np.unique(np.concatenate([zones[0], zones[-1], zones[:, 0], zones[:, -1]]))
    fond = np.isin(zones, bords[bords > 0])
    # le blanc enfermé des objets percés
    cw, ch = l / 6, h / 4
    for i in TROUS:
        y0, y1, x0, x1 = int(i // 6 * ch), int((i // 6 + 1) * ch), int(i % 6 * cw), int((i % 6 + 1) * cw)
        z, n = ndimage.label(ecart[y0:y1, x0:x1] < 14)
        for k in range(1, n + 1):
            m = z == k
            if m.sum() > 120 and a[y0:y1, x0:x1][m].mean() > 249:
                fond[y0:y1, x0:x1] |= m
    objet = ndimage.binary_opening(~fond, iterations=1) | (~fond & (ecart > 40))
    # bord adouci, rongé d'un demi-pixel pour ne pas garder de liseré blanc
    alpha = np.clip(ndimage.gaussian_filter(objet.astype(np.float32), 0.9) * 1.6 - 0.5, 0, 1)
    y0, x0 = int(3 * ch), int(5 * cw)
    aile = np.clip(0.28 + ecart[y0:, x0:] / 90, 0, 1)
    alpha[y0:, x0:] *= aile
    # on retire la part de blanc mêlée aux pixels de bord
    div = np.maximum(alpha, 0.35)[..., None]
    rgb = np.where((alpha < 0.98)[..., None], (a - (1 - alpha[..., None]) * 255) / div, a)
    rgba = np.dstack([np.clip(rgb, 0, 255), alpha * 255]).astype(np.uint8)
    rects = []
    for i, nom in enumerate(NOMS):
        cx0, cy0, cx1, cy1 = int(i % 6 * cw), int(i // 6 * ch), int((i % 6 + 1) * cw), int((i // 6 + 1) * ch)
        m = alpha[cy0:cy1, cx0:cx1] > 0.1
        z, n = ndimage.label(m)
        if n > 1:  # on écarte les poussières
            tailles = ndimage.sum(m, z, range(1, n + 1))
            m = np.isin(z, 1 + np.nonzero(tailles > 0.02 * tailles.max())[0])
        rgba[cy0:cy1, cx0:cx1, 3] *= m | ~(alpha[cy0:cy1, cx0:cx1] > 0.1)
        ys, xs = np.nonzero(m)
        rects.append({'nom': nom, 'x': int(cx0 + xs.min() - 2), 'y': int(cy0 + ys.min() - 2),
                      'w': int(xs.max() - xs.min() + 5), 'h': int(ys.max() - ys.min() + 5)})
    ecrire(Image.fromarray(rgba, 'RGBA'), 'kc-planche-artisan', quality=90, alpha_quality=100, exact=False)
    with open(os.path.join(DST, 'planche.json'), 'w', encoding='utf-8') as f:
        json.dump(rects, f, ensure_ascii=False)


def raccorder(im, marge, horizontal=True, vertical=True):
    a = np.asarray(im).astype(np.float32)
    for axe, fait in ((1, horizontal), (0, vertical)):
        if not fait:
            continue
        b = np.moveaxis(a, axe, 0).copy()
        t = np.linspace(0, 1, marge, endpoint=False).reshape((marge,) + (1,) * (b.ndim - 1))
        b[:marge] = b[:marge] * t + b[-marge:] * (1 - t)
        a = np.moveaxis(b[:-marge], 0, axe)
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), im.mode).resize(im.size, Image.LANCZOS)


planche()
ecrire(ouvrir('kc-verre-coule').convert('L'), 'kc-verre-coule', quality=86)
ecrire(ouvrir('kc-pierre-calcaire'), 'kc-pierre-calcaire', quality=80)
ecrire(raccorder(ouvrir('kc-dallage'), 90, horizontal=False), 'kc-dallage', quality=80)
lc = ouvrir('kc-laiton-cuir')
for nom, boite in (('kc-laiton', (0, 0, lc.width // 2, lc.height)), ('kc-cuir', (lc.width // 2, 0, lc.width, lc.height))):
    moitie = raccorder(lc.crop(boite), 80)
    ecrire(moitie.resize((576, 768), Image.LANCZOS), nom, quality=78)
ecrire(ouvrir('kc-fond-choeur'), 'kc-fond-choeur', quality=82)
