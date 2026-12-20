#!/usr/bin/env python3
"""Atelier de découpe : détoure les planches d'objets (fond gris uni, grille régulière) en images à fond transparent.

Une planche = 20 à 30 objets sur fond gris moyen, un objet par case d'une grille connue. Pour chaque planche :
  - le fond est estimé sur le cadre de l'image (médiane), l'alpha vient de l'éloignement à ce gris, relié au bord de
    la case (un objet gris au cœur reste opaque), avec un bord adouci et décontaminé du gris ;
  - chaque objet est recadré au plus juste puis recentré dans sa case : on obtient un ATLAS transparent de même grille
    (planche-<id>.webp) et la liste des rectangles serrés (fractions de l'atlas) ;
  - avec --separes, un WebP transparent par objet (objets/<id>/<nn>.webp).

Usage :
  python3 -I detourer.py DOSSIER_PLANCHES DOSSIER_SORTIE CONFIG.json [--separes] [--seulement id,id] [--qualite 84] [--echelle 1.0]
CONFIG.json : { "planches": { "<id>": { "fichier": "fo-planche-graines.png", "grille": [5,5], "objets": ["…", …] } } }
Sortie : planche-<id>.webp, rects.json ({id: {grille, taille:[w,h], rects:[[u0,v0,u1,v1] | null, …]}}).
Dépendances : Pillow, numpy, scipy (lancer avec -I : aucun module n'est lu depuis le dossier courant).
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi


def estimer_fond(a):
    h, w, _ = a.shape
    b = 36
    cadre = np.concatenate([a[:b].reshape(-1, 3), a[-b:].reshape(-1, 3), a[:, :b].reshape(-1, 3), a[:, -b:].reshape(-1, 3)])
    return np.median(cadre, axis=0)


def masque_alpha(a, fond):
    """Retourne (alpha 0..1 float32, couleur décontaminée float32)."""
    d = np.abs(a - fond).max(axis=2)                      # éloignement au fond (0..255)
    g = ndi.gaussian_filter(a.mean(axis=2), 1.0)
    # relief local : un objet gris (galet, mica) se trahit par sa texture, pas par sa teinte
    ecart = np.sqrt(np.maximum(ndi.uniform_filter(g * g, 5) - ndi.uniform_filter(g, 5) ** 2, 0))
    fort = (d > 11) | (ecart > 3.2)
    fort = ndi.binary_opening(fort, iterations=1)
    fort = ndi.binary_closing(fort, iterations=1)
    # fond = ce qui n'est pas objet et touche le bord de l'image ; le reste (trous fermés) est rempli
    lab, n = ndi.label(~fort)
    bord = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    bord = bord[bord > 0]
    fond_reel = np.isin(lab, bord)
    objet = ~fond_reel
    # petites poussières
    lab2, n2 = ndi.label(objet)
    if n2:
        tailles = ndi.sum(objet, lab2, range(1, n2 + 1))
        petits = np.isin(lab2, [i + 1 for i, t in enumerate(tailles) if t < 60])
        objet &= ~petits
    # bord adouci : alpha plein à l'intérieur, rampe sur 2 px selon l'éloignement au fond
    dur = ndi.binary_erosion(objet, iterations=2)
    bande = objet & ~dur
    rampe = np.clip((d - 4.0) / 26.0, 0, 1)
    al = np.where(dur, 1.0, np.where(bande, np.maximum(rampe, 0.35), 0.0)).astype(np.float32)
    al = ndi.gaussian_filter(al, 0.7)
    al = np.where(objet | (al > 0.02), np.clip(al, 0, 1), 0).astype(np.float32)
    # décontamination : on retire la part de gris du fond mêlée aux pixels de bord
    sure = np.clip(al, 0.08, 1.0)[..., None]
    col = np.where(al[..., None] < 0.98, (a - (1 - sure) * fond) / sure, a)
    return al, np.clip(col, 0, 255).astype(np.float32)


def decouper(chemin, grille, taille_echelle=1.0):
    im = Image.open(chemin).convert('RGB')
    a = np.asarray(im, dtype=np.float32)
    fond = estimer_fond(a)
    al, col = masque_alpha(a, fond)
    H, W = al.shape
    c, r = grille
    cw, ch = W / c, H / r
    # composantes assignées à la case de leur centre (un objet fait de plusieurs morceaux reste uni) ;
    # une composante qui déborde nettement sur une autre case (deux objets qui se touchent) est coupée par case
    ob = al > 0.5
    lab, n = ndi.label(ob)
    cases = {}
    ys_, xs_ = np.indices(ob.shape)
    kcase = np.minimum(r - 1, (ys_ // ch).astype(int)) * c + np.minimum(c - 1, (xs_ // cw).astype(int))
    if n:
        for i in range(1, n + 1):
            pix = lab == i
            tot = int(pix.sum())
            if tot < 80: continue
            cnt = np.bincount(kcase[pix], minlength=c * r)
            ordre = np.argsort(cnt)[::-1]
            if cnt[ordre[1]] > 0.12 * tot and cnt[ordre[1]] > 200:
                for k in np.nonzero(cnt > 0.04 * tot)[0]:
                    sub = pix & (kcase == k)
                    nl = lab.max() + 1; lab[sub] = nl; cases.setdefault(int(k), []).append(nl)
            else:
                cases.setdefault(int(ordre[0]), []).append(i)
    atlas = np.zeros((H, W, 4), np.uint8)
    rects = [None] * (c * r)
    objets = {}
    for k in range(c * r):
        ids = cases.get(k)
        if not ids: continue
        m = np.isin(lab, ids)
        # le halo d'adoucissement qui entoure les composantes retenues
        m = ndi.binary_dilation(m, iterations=3) & (al > 0.0)
        ys, xs = np.where(m)
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        rgba = np.dstack([col, al * 255]).astype(np.uint8)
        rgba[~m] = 0
        crop = Image.fromarray(rgba[y0:y1, x0:x1], 'RGBA')
        if taille_echelle != 1.0:
            crop = crop.resize((max(1, int(crop.width * taille_echelle)), max(1, int(crop.height * taille_echelle))), Image.LANCZOS)
        # recentré dans sa case (réduit seulement s'il déborde)
        marge = 6
        s = min(1.0, (cw - 2 * marge) / crop.width, (ch - 2 * marge) / crop.height)
        if s < 1.0: crop = crop.resize((max(1, int(crop.width * s)), max(1, int(crop.height * s))), Image.LANCZOS)
        cx0, cy0 = (k % c) * cw, (k // c) * ch
        px, py = int(cx0 + (cw - crop.width) / 2), int(cy0 + (ch - crop.height) / 2)
        tmp = Image.fromarray(atlas, 'RGBA'); tmp.alpha_composite(crop, (px, py)); atlas = np.asarray(tmp).copy()
        rects[k] = [round(px / W, 5), round(py / H, 5), round((px + crop.width) / W, 5), round((py + crop.height) / H, 5)]
        objets[k] = crop
    return Image.fromarray(atlas, 'RGBA'), rects, objets, (W, H)


def main():
    args = [x for x in sys.argv[1:] if not x.startswith('--')]
    opts = {x.split('=')[0]: (x.split('=')[1] if '=' in x else True) for x in sys.argv[1:] if x.startswith('--')}
    if len(args) < 3:
        print(__doc__); sys.exit(2)
    src, sortie, conf = args[:3]
    cfg = json.load(open(conf, encoding='utf8'))['planches']
    seul = set(str(opts['--seulement']).split(',')) if '--seulement' in opts else None
    q = int(opts.get('--qualite', 84)); ech = float(opts.get('--echelle', 1.0))
    os.makedirs(sortie, exist_ok=True)
    tout = {}
    rj = os.path.join(sortie, 'rects.json')
    if os.path.exists(rj): tout = json.load(open(rj, encoding='utf8'))
    for pid, p in cfg.items():
        if seul and pid not in seul: continue
        f = os.path.join(src, p['fichier'])
        if not os.path.exists(f):
            print('absente :', f); continue
        atlas, rects, objets, (W, H) = decouper(f, p['grille'], ech)
        sortie_atlas = os.path.join(sortie, 'planche-%s.webp' % pid)
        atlas.save(sortie_atlas, quality=q, method=6, alpha_quality=92)
        n = sum(1 for r in rects if r)
        attendu = p['grille'][0] * p['grille'][1]
        print('%-12s %d/%d objets, %s, %.0f Ko%s' % (pid, n, attendu, '%dx%d' % (W, H), os.path.getsize(sortie_atlas) / 1024, '' if n == attendu else '  ← cases vides : à relire'))
        tout[pid] = {'grille': p['grille'], 'taille': [W, H], 'rects': rects}
        if '--separes' in opts:
            d = os.path.join(sortie, 'objets', pid); os.makedirs(d, exist_ok=True)
            for k, im in objets.items(): im.save(os.path.join(d, '%02d.webp' % (k + 1)), quality=q, method=6)
    json.dump(tout, open(rj, 'w', encoding='utf8'), ensure_ascii=False)


if __name__ == '__main__':
    main()
