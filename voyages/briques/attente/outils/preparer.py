#!/usr/bin/env python3
"""Voyages · attente : fabrique les images de la brique à partir des originaux.
     python3 -I preparer.py <dossier des originaux> [--planches co-1 co-4] [--decors feu eau]
   Sorties (dans briques/attente/) : images/at-<m>.webp (décor agrandi x2, 3344x1882),
   images/petit/at-<m>.webp (836x470, montré tout de suite), images/co/<m>.webp (six poses détourées, en bande).
     python3 -I preparer.py <dossier des images du module> --marcheurs patatras   (coureur composé à partir d'un personnage debout)
   Sans --planches ni --decors : tout ce que le dossier contient. Les originaux ne sont jamais modifiés.
"""
import os, sys, glob, json
import numpy as np, cv2
from PIL import Image, ImageFilter

ICI = os.path.dirname(os.path.abspath(__file__))
BRIQUE = os.path.dirname(ICI)
# rangée par rangée, le module qui emploie chaque coureur
PLANCHES = {
    'co-1': ['boutique', 'fourmiliere', 'abysses', 'refuge', 'ruche', 'iles', 'nimbus', 'asteria'],
    'co-2': ['cristal', 'microcosmes', 'arachnofolies', 'mycelium', 'auberge', 'resonance', 'aquareve', 'kaleidoscope'],
    'co-3': ['maladroits', 'herbier', 'graveur', 'sirop', 'sable', 'lave', 'artifice', 'laboratoire'],
    'co-4': ['feu', 'eau', 'ferrofluide', 'cymatique', 'lois', 'chaos', 'cultures', 'fracas', 'lutherie', 'cherche'],
}
# particularités du détourage
LUEUR = {'artifice'}                     # une traînée de lumière : la transparence vient de l'écart au fond, pas d'un contour
VERRE = {'arachnofolies'}                # une goutte : l'intérieur, de la couleur du fond, reste un peu transparent
PALE = {'microcosmes': 7, 'cristal': 8}   # sujets clairs : seuil du fond plus serré
PLEIN = {'sirop': 5.5, 'maladroits': 9, 'eau': 9}   # du blanc sur gris clair
OMBRE = {'abysses', 'refuge'}


def decor(src, m):
    im = Image.open(src).convert('RGB')
    w = min(im.width * 2, 4096); h = round(im.height * w / im.width)
    grand = im.resize((w, h), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=1.4, percent=55, threshold=2))
    os.makedirs(os.path.join(BRIQUE, 'images/petit'), exist_ok=True)
    grand.save(os.path.join(BRIQUE, 'images', f'at-{m}.webp'), 'WEBP', quality=74, method=6)
    im.resize((836, round(im.height * 836 / im.width)), Image.LANCZOS).save(os.path.join(BRIQUE, 'images/petit', f'at-{m}.webp'), 'WEBP', quality=58, method=6)


def plages(profil, n, minimum=2):
    """les n bandes non vides d'un profil ; à défaut, des coupes au creux le plus proche des parts égales"""
    occ = profil > minimum
    runs, d = [], None
    for i, o in enumerate(list(occ) + [False]):
        if o and d is None: d = i
        elif not o and d is not None: runs.append([d, i]); d = None
    # recolle les petits morceaux (antennes, étincelles) à la bande la plus proche
    while len(runs) > n:
        k = min(range(len(runs) - 1), key=lambda i: runs[i + 1][0] - runs[i][1])
        runs[k][1] = runs[k + 1][1]; del runs[k + 1]
    if len(runs) == n: return runs
    L = len(profil); coupes = [0]
    for k in range(1, n):
        c = round(k * L / n); a, b = max(0, c - L // (n * 3)), min(L, c + L // (n * 3))
        coupes.append(a + int(np.argmin(profil[a:b])))
    coupes.append(L)
    return [[coupes[i], coupes[i + 1]] for i in range(n)]


def alpha_cellule(rgb, fond, m):
    d = np.sqrt(((rgb - fond) ** 2).sum(axis=2))
    if m in LUEUR:
        ecart = np.maximum((rgb - fond) / np.maximum(255 - fond, 1), (fond - rgb) / np.maximum(fond, 1)).max(axis=2)
        a = np.clip((ecart - 0.035) * 1.5, 0, 1)
    elif m in PLEIN:
        # sujets blancs sur gris clair : tout ce qui s'écarte du fond, creux refermés puis trous bouchés
        f = (d > PLEIN[m]).astype(np.uint8)
        f = cv2.morphologyEx(cv2.copyMakeBorder(f, 12, 12, 12, 12, cv2.BORDER_CONSTANT, value=0), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (11, 11)))[12:-12, 12:-12]
        n, lab, st, _ = cv2.connectedComponentsWithStats(1 - f, connectivity=4)
        for k in range(1, n):
            x, y, w, h, s = st[k]
            if x > 0 and y > 0 and x + w < f.shape[1] and y + h < f.shape[0] and s < 900: f[lab == k] = 1
        n, lab, st, _ = cv2.connectedComponentsWithStats(f, connectivity=8)
        for k in range(1, n):
            if st[k, cv2.CC_STAT_AREA] < 30: f[lab == k] = 0
        a = cv2.GaussianBlur(f.astype(np.float32), (3, 3), 0.6)
        return np.dstack([rgb, np.clip(a, 0, 1) * 255]).astype(np.uint8)
    else:
        seuil = PALE.get(m, 13)
        clair = (d < seuil).astype(np.uint8)
        # le fond : ce qui est proche de la couleur du fond ET relié au bord de la case (les blancs intérieurs restent)
        n, lab = cv2.connectedComponents(clair, connectivity=4)
        bord = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
        dehors = np.isin(lab, list(bord)) & (clair == 1)
        # les trous fermés entre des pattes (grands, et très proches du fond) sont aussi du fond
        if m not in VERRE and m not in PALE:
            for k in range(1, n):
                z = lab == k
                if k not in bord and z.sum() > 60 and d[z].mean() < 6: dehors |= z
        # ombres portées douces : grises, un peu plus sombres que le fond, reliées au dehors
        gris = (np.abs(rgb[..., 0] - rgb[..., 1]) < 7) & (np.abs(rgb[..., 1] - rgb[..., 2]) < 7)
        sombre = (rgb.mean(axis=2) < fond.mean()) & (rgb.mean(axis=2) > fond.mean() - 34) & gris
        if m not in ('boutique', 'graveur', 'microcosmes', 'sirop', 'cristal', 'arachnofolies'):
            reste = dehors.copy()
            for _ in range(10):
                plus = cv2.dilate(reste.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
                reste = reste | (plus & sombre)
            dehors = reste
        if m in OMBRE:                 # l'ombre de contact sous les pieds
            ys = np.nonzero(~dehors)[0]
            if len(ys):
                bas = ys.max(); zone = np.zeros_like(dehors); zone[max(0, bas - int((bas - ys.min()) * 0.16)):] = True
                terne = (rgb.max(axis=2) - rgb.min(axis=2) < 16) & (rgb.mean(axis=2) > 110) & zone
                for _ in range(24):
                    dehors = dehors | ((cv2.dilate(dehors.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0) & terne)
        a = (~dehors).astype(np.float32)
        # lisière : un pixel de fondu selon l'écart au fond
        lisiere = (cv2.dilate(dehors.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0) & ~dehors
        a[lisiere] = np.clip((d[lisiere] - seuil * 0.6) / 45.0, 0.12, 1)
        # poussières isolées
        n2, lab2, st, _ = cv2.connectedComponentsWithStats((a > 0.3).astype(np.uint8), connectivity=8)
        for k in range(1, n2):
            if st[k, cv2.CC_STAT_AREA] < 10: a[lab2 == k] = 0
        if m in VERRE:
            noyau = cv2.erode((a > 0.9).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
            a[noyau] = np.clip(0.55 + d[noyau] / 70.0, 0.55, 1)
    # retire la teinte du fond dans les pixels à demi transparents
    aa = np.clip(a, 0.08, 1)[..., None]
    c = np.clip((rgb - (1 - aa) * fond) / aa, 0, 255)
    return np.dstack([c, np.clip(a, 0, 1) * 255]).astype(np.uint8)


def planche(src, noms):
    rgb = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
    H, W = rgb.shape[:2]
    fond = np.median(np.concatenate([rgb[:8].reshape(-1, 3), rgb[-8:].reshape(-1, 3), rgb[:, :8].reshape(-1, 3)]), axis=0)
    d = np.sqrt(((rgb - fond) ** 2).sum(axis=2))
    masque = (d > 22).astype(np.uint8)
    masque = cv2.morphologyEx(masque, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
    rangees = plages(masque.sum(axis=1), len(noms))
    infos = {}
    for r, m in enumerate(noms):
        y0, y1 = rangees[r]
        haut = (rangees[r - 1][1] + y0) // 2 if r else max(0, y0 - 12)
        bas = (y1 + rangees[r + 1][0]) // 2 if r < len(noms) - 1 else min(H, y1 + 12)
        cols = plages(masque[y0:y1].sum(axis=0), 6, 0)
        poses = []
        for k, (x0, x1) in enumerate(cols):
            g = (cols[k - 1][1] + x0) // 2 if k else max(0, x0 - 12)
            dr = (x1 + cols[k + 1][0]) // 2 if k < 5 else min(W, x1 + 12)
            rgba = alpha_cellule(rgb[haut:bas, g:dr], fond, m)
            ys, xs = np.nonzero(rgba[..., 3] > 30)
            poses.append((rgba, xs.min(), xs.max() + 1, ys.min(), ys.max() + 1))
        # même sol pour les six poses (les bonds restent des bonds), centrage horizontal sur la silhouette
        fw = int(max(p[2] - p[1] for p in poses)) + 4
        sol = int(max(p[4] for p in poses)); ciel = int(min(p[3] for p in poses))
        fh = sol - ciel + 4
        bande = Image.new('RGBA', (fw * 6, fh), (0, 0, 0, 0))
        for k, (rgba, xa, xb, ya, yb) in enumerate(poses):
            morceau = Image.fromarray(rgba[ya:yb, xa:xb], 'RGBA')
            bande.paste(morceau, (k * fw + (fw - (xb - xa)) // 2, ya - ciel + 2))
        os.makedirs(os.path.join(BRIQUE, 'images/co'), exist_ok=True)
        bande.save(os.path.join(BRIQUE, 'images/co', f'{m}.webp'), 'WEBP', quality=86, method=6, alpha_quality=92)
        infos[m] = [fw, fh]
    return infos


# Coureurs tirés d'une planche de personnage (une seule pose debout) : le corps et les pattes sont séparés,
# la marche (six poses) est composée : pattes alternées, petit roulis, petit rebond.
# fichier, boîte, ligne du dessous du ventre, pattes (polygones dans la boîte ; une seule : elle sert deux fois)
MARCHEURS = {
    'patatras': ('oie-souris', (370, 0, 596, 352), 295, [[(70, 295), (103, 295), (106, 320), (146, 331), (148, 350), (70, 350)]], 11),
    'badaboum': ('equipe', (300, 745, 540, 1006), 240, [[(84, 240), (143, 240), (143, 261), (84, 261)], [(143, 240), (240, 240), (240, 261), (143, 261)]], 9),
}


def marcheur(dossier, m):
    nom, boite, ventre, pattes, pas = MARCHEURS[m]
    src = next(c for c in (os.path.join(dossier, nom + '.webp'), os.path.join(dossier, nom + '.png')) if os.path.exists(c))
    rgb = np.asarray(Image.open(src).convert('RGB').crop(boite)).astype(np.float32)
    fond = np.median(np.concatenate([rgb[:4].reshape(-1, 3), rgb[:, :4].reshape(-1, 3)]), axis=0)
    rgba = alpha_cellule(rgb, fond, m)
    h, w = rgba.shape[:2]
    # la plus grande forme seulement (les voisins qui dépassent dans la boîte sont écartés)
    n, lab, st, _ = cv2.connectedComponentsWithStats((rgba[..., 3] > 40).astype(np.uint8), connectivity=8)
    grand = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
    rgba[..., 3] = np.where(cv2.dilate((lab == grand).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0, rgba[..., 3], 0)
    jambes = []
    for poly in pattes:
        masque = np.zeros((h, w), np.uint8); cv2.fillPoly(masque, [np.array(poly)], 1)
        j = rgba.copy(); j[..., 3] = np.where(masque > 0, j[..., 3], 0)
        # un moignon prolonge la patte sous le ventre, pour qu'elle ne se détache jamais du corps
        ys, xs = np.nonzero(j[..., 3] > 120)
        y0 = ys.min(); ligne = j[y0 + 1:y0 + 3].max(axis=0)
        for y in range(max(0, y0 - 14), y0 + 1): j[y] = ligne
        jambes.append(Image.fromarray(j, 'RGBA'))
    corps = rgba.copy(); corps[ventre:, :, 3] = 0
    corps = Image.fromarray(corps, 'RGBA')
    if len(jambes) == 1:                                   # la patte du fond : la même, un peu dans l'ombre, décalée
        f = np.array(jambes[0]).astype(np.float32); f[..., :3] *= 0.74
        derriere = Image.new('RGBA', (w, h)); derriere.paste(Image.fromarray(f.astype(np.uint8), 'RGBA'), (22, -3))
        jambes = [derriere, jambes[0]]
    else:
        jambes = [jambes[1], jambes[0]]
    M, fw, fh = 24, w + 48, h + 48
    poses = []
    for k in range(6):
        ph = k / 6 * 2 * np.pi
        im = Image.new('RGBA', (fw, fh))
        for i, j in enumerate(jambes):
            q = ph + i * np.pi
            dx, dy = round(pas * np.cos(q)), round(-pas * 0.7 * max(0, np.sin(q)))
            c = Image.new('RGBA', (fw, fh)); c.paste(j, (M + dx, M + dy)); im.alpha_composite(c)
        c = Image.new('RGBA', (fw, fh)); c.paste(corps, (M, M - round(4 * abs(np.sin(ph)))))
        im.alpha_composite(c.rotate(2.6 * np.sin(ph), resample=Image.BICUBIC, center=(fw // 2, M + ventre)))
        poses.append(im)
    boites = [p.getchannel('A').point(lambda a: 255 if a > 30 else 0).getbbox() for p in poses]
    u = (min(b[0] for b in boites) - 2, min(b[1] for b in boites) - 2, max(b[2] for b in boites) + 2, max(b[3] for b in boites) + 2)
    cw, ch = u[2] - u[0], u[3] - u[1]
    bande = Image.new('RGBA', (cw * 6, ch))
    for k, p in enumerate(poses): bande.paste(p.crop(u), (k * cw, 0))
    os.makedirs(os.path.join(BRIQUE, 'images/co'), exist_ok=True)
    bande.save(os.path.join(BRIQUE, 'images/co', f'{m}.webp'), 'WEBP', quality=86, method=6, alpha_quality=92)
    return [cw, ch]


def main():
    args = sys.argv[1:]
    dossier = args.pop(0)
    choix = {'--planches': None, '--decors': None, '--marcheurs': None}
    cle = None
    for a in args:
        if a in choix: cle = a; choix[a] = []
        else: choix[cle].append(a)
    rien = all(v is None for v in choix.values())
    f_co = os.path.join(BRIQUE, 'coureurs.json')
    co = json.load(open(f_co)) if os.path.exists(f_co) else {}
    for m in choix['--marcheurs'] or []:
        co[m] = marcheur(dossier, m); print('marcheur', m)
    for p, noms in PLANCHES.items():
        if not (rien or (choix['--planches'] is not None and p in choix['--planches'])): continue
        src = next((c for c in (os.path.join(dossier, p + '.png'), os.path.join(dossier, p + '.webp')) if os.path.exists(c)), None)
        if src: co.update(planche(src, noms)); print('planche', p)
    json.dump(co, open(f_co, 'w'), indent=0, sort_keys=True)
    tous = sorted({os.path.basename(f)[3:-4] for f in glob.glob(os.path.join(dossier, 'at-*.png'))} |
                  {os.path.basename(f)[3:-5] for f in glob.glob(os.path.join(dossier, 'at-*.webp'))})
    for m in tous:
        if not (rien or (choix['--decors'] is not None and m in choix['--decors'])): continue
        src = next(c for c in (os.path.join(dossier, f'at-{m}.png'), os.path.join(dossier, f'at-{m}.webp')) if os.path.exists(c))
        decor(src, m); print('décor', m)


if __name__ == '__main__':
    main()
