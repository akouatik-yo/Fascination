#!/usr/bin/env python3
"""Voyages · boutique : les deux jouets d'entrée de La Maison Patatras et de Badaboum & Fils, découpés dans des images existantes.
     python3 -I voyages/boutique/conception/jouets.py <dossier images> <dossier images/modules>
   <dossier images> contient patatras/{titre.webp, maison-coupe.png} et badaboum/titre.webp (les images de conception des modules).
   Les cubes du petit immeuble viennent de la plaque peinte du rayon des jouets (lue, jamais modifiée).
   Sorties : mo-<m>-endormi.webp (le jouet au repos), mo-<m>-eveille.webp (fenêtres allumées), mo-<m>-p-*.webp (les pièces qui bougent).
   Les rectangles des pièces (0..1 dans la boîte du jouet) sont affichés : ils sont recopiés dans scenes/SCENES.json (objet.jouet). """
import os, sys, json
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance

SRC, OUT = sys.argv[1], sys.argv[2]
ICI = os.path.dirname(os.path.abspath(__file__))
PLAQUE = os.path.join(ICI, '..', 'images', 'jouets', 'jo-plaque.webp')


def ouvrir(*p):
    return Image.open(os.path.join(SRC, *p)).convert('RGB')


def masque_poly(taille, pts, flou=0.8):
    m = Image.new('L', (taille[0] * 4, taille[1] * 4), 0)
    ImageDraw.Draw(m).polygon([(x * 4, y * 4) for x, y in pts], fill=255)
    return m.resize(taille, Image.LANCZOS).filter(ImageFilter.GaussianBlur(flou))


def teinter(im, rgb=(0.9, 0.79, 0.66), cote=0.22):
    """la lumière de la boutique : chaude, un peu basse, venant de la gauche"""
    a = np.asarray(im.convert('RGBA')).astype(np.float32)
    h, w = a.shape[:2]
    x = np.linspace(1 + cote * 0.4, 1 - cote, w)[None, :, None]
    y = np.linspace(1.04, 0.9, h)[:, None, None]
    a[..., :3] = np.clip(a[..., :3] * np.array(rgb, np.float32) * x * y, 0, 255)
    return Image.fromarray(a.astype(np.uint8), 'RGBA')


def ombre(taille, boite, force=190, flou=9):
    o = Image.new('L', taille, 0)
    ImageDraw.Draw(o).ellipse(boite, fill=force)
    r = Image.new('RGBA', taille, (16, 8, 4, 0)); r.putalpha(o.filter(ImageFilter.GaussianBlur(flou)))
    return r


def ecrire(im, nom):
    im.save(os.path.join(OUT, nom), 'WEBP', quality=86, method=6, alpha_quality=92)


def rel(box, W, H):
    return [round(box[0] / W, 4), round(box[1] / H, 4), round((box[2] - box[0]) / W, 4), round((box[3] - box[1]) / H, 4)]


def piece(calque, nom, W, H):
    """recadre un calque plein format sur son contenu et rend son rectangle"""
    b = calque.getchannel('A').point(lambda v: 255 if v > 6 else 0).getbbox()
    ecrire(calque.crop(b), nom)
    return rel(b, W, H), b


# ─────────────────────────────── La Maison Patatras : la maison bancale devient une maison de poupée
def patatras():
    titre = ouvrir('patatras', 'titre.webp')
    X0, Y0, X1, Y1 = 455, 0, 1664, 892
    a = np.asarray(titre).astype(np.float32)[Y0:Y1, X0:X1]
    # le ciel : proche du bleu et relié au bord
    ciel = np.median(a[5:60, 5:60].reshape(-1, 3), axis=0)
    d = np.sqrt(((a - ciel) ** 2).sum(axis=2))
    clair = (d < 34).astype(np.uint8)
    n, lab = cv2.connectedComponents(clair, connectivity=4)
    bord = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    dehors = np.isin(lab, list(bord)) & (clair == 1)
    plein = cv2.morphologyEx((~dehors).astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(plein, connectivity=8)
    plein = (lab == 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))).astype(np.uint8) * 255
    H0, W0 = plein.shape
    # le pré au loin, en bas à gauche, n'est pas la maison
    coupe = np.array([(0, 0), (8, 0), (8, 640), (30, 700), (90, 745), (135, 790), (135, H0), (0, H0)])
    cv2.fillPoly(plein, [coupe], 0)
    alpha = cv2.GaussianBlur(plein, (3, 3), 0.7)

    def loc(pts):
        return [(x - X0, y - Y0) for x, y in pts]
    # le domino quitte la porte (elle est repeinte derrière lui), il aura son calque
    dom = loc([(884, 581), (942, 587), (965, 612), (894, 832), (872, 848), (774, 820), (772, 806), (866, 586)])
    m_dom = masque_poly((W0, H0), dom)
    rgb = np.asarray(titre)[Y0:Y1, X0:X1].copy()
    large = cv2.dilate((np.asarray(m_dom) > 20).astype(np.uint8), np.ones((11, 11), np.uint8))
    sans = cv2.inpaint(rgb, large, 6, cv2.INPAINT_TELEA)
    maison = Image.fromarray(np.dstack([sans, alpha]), 'RGBA')
    domino = Image.fromarray(np.dstack([rgb, np.asarray(m_dom)]), 'RGBA')

    # la façade qui s'ouvre : le corps de la maison (porte et fenêtres), et ce qu'elle cache (une vraie maison en coupe)
    fac = loc([(668, 392), (800, 330), (1010, 300), (1240, 330), (1330, 420), (1318, 600), (1200, 640), (1190, 852), (668, 852)])
    m_fac = masque_poly((W0, H0), fac)
    bx = m_fac.getbbox()
    dedans = ouvrir('patatras', 'maison-coupe.png').crop((150, 296, 830, 728)).resize((bx[2] - bx[0], bx[3] - bx[1]), Image.LANCZOS)
    fond = Image.new('RGBA', (W0, H0)); fond.paste(dedans, bx[:2])
    fond.putalpha(Image.fromarray((np.asarray(m_fac).astype(np.float32) * (alpha / 255.0)).astype(np.uint8)))
    cadre = Image.new('RGBA', (W0, H0)); ImageDraw.Draw(cadre).line(fac + fac[:1], fill=(72, 42, 22, 255), width=15, joint='curve')
    ImageDraw.Draw(cadre).line(fac + fac[:1], fill=(190, 130, 60, 255), width=6, joint='curve')
    fond.alpha_composite(cadre)
    ouverte = maison.copy(); ouverte.alpha_composite(fond)
    facade = maison.copy(); facade.putalpha(Image.fromarray(np.minimum(np.asarray(m_fac), alpha)))

    # la maquette : un socle de bois, une ombre au sol ; marge pour le domino qui tombe
    W, H = W0 + 120, H0 + 70
    DX, DY = 100, 0

    def pose(c):
        r = Image.new('RGBA', (W, H)); r.paste(c, (DX, DY)); return r
    socle = ombre((W, H), (20, H - 92, W - 6, H - 2), 215, 14)
    s = ImageDraw.Draw(socle)
    s.rounded_rectangle((DX + 20, H0 - 36, DX + W0 - 6, H0 + 30), 22, fill=(92, 54, 28, 255), outline=(36, 20, 10, 255), width=7)
    s.rounded_rectangle((DX + 28, H0 - 32, DX + W0 - 14, H0 - 4), 14, fill=(150, 96, 48, 255))
    for x in range(DX + 60, DX + W0 - 20, 130):
        s.ellipse((x, H0 + 6, x + 12, H0 + 18), fill=(214, 164, 70, 255))

    base = socle.copy(); base.alpha_composite(pose(maison))
    base = teinter(base)
    interieur = teinter(pose(fond), (1.0, 0.86, 0.66), 0.1)
    face = teinter(pose(facade))
    dm = teinter(pose(domino), (0.94, 0.84, 0.72))
    repos = base.copy(); repos.alpha_composite(dm)
    ecrire(repos, 'mo-patatras-endormi.webp')
    # éveillée : une lumière chaude aux fenêtres
    lum = np.asarray(repos).astype(np.float32)
    hsv = cv2.cvtColor(lum[..., :3].astype(np.uint8), cv2.COLOR_RGB2HSV)
    yy, xx = np.mgrid[0:H, 0:W]
    halo = np.zeros((H, W), np.float32)
    for x, y, r in ((860, 290, 120), (1100, 165, 130), (1430, 230, 110), (1480, 470, 120), (680, 560, 130)):
        cx, cy = x - X0 + DX, y - Y0 + DY
        halo = np.maximum(halo, np.clip(1 - np.hypot(xx - cx, yy - cy) / r, 0, 1))
    lum[..., :3] = np.clip(lum[..., :3] * (1 + halo[..., None] * np.array([0.55, 0.38, 0.1])), 0, 255)
    ecrire(Image.fromarray(lum.astype(np.uint8), 'RGBA'), 'mo-patatras-eveille.webp')

    r = {}
    ecrire(base, 'mo-patatras-p-base.webp'); r['base'] = [0, 0, 1, 1]
    r['interieur'], _ = piece(interieur, 'mo-patatras-p-interieur.webp', W, H)
    r['facade'], _ = piece(face, 'mo-patatras-p-facade.webp', W, H)
    r['domino'], b = piece(dm, 'mo-patatras-p-domino.webp', W, H)
    pivot = (778 - X0 + DX, 830 - Y0)
    r['domino_origine'] = '%.0f%% %.0f%%' % (100 * (pivot[0] - b[0]) / (b[2] - b[0]), 100 * (pivot[1] - b[1]) / (b[3] - b[1]))
    return {'taille': [W, H], **r}


# ─────────────────────────────── Badaboum & Fils : le camion orange devient un jouet, un immeuble de cubes à côté
def badaboum():
    titre = ouvrir('badaboum', 'titre.webp')
    OX, OY, K = 640, 270, 1.5
    pts = [(35, 562), (60, 540), (62, 430), (100, 412), (140, 362), (188, 312), (250, 268), (300, 258), (325, 150), (370, 112), (455, 92), (452, 30), (522, 24), (528, 95),
           (700, 112), (862, 150), (905, 205), (928, 125), (995, 148), (975, 205), (1005, 240), (1068, 200), (1062, 100), (1115, 36), (1205, 46), (1195, 122), (1235, 190), (1232, 295),
           (1185, 305), (1165, 345), (1208, 350), (1208, 455), (1125, 462), (1118, 615), (1175, 700), (1195, 790), (1110, 815), (1035, 800), (1000, 705), (990, 570), (965, 500),
           (945, 525), (985, 530), (982, 562), (925, 565), (922, 640), (1012, 655), (1010, 875), (800, 885), (760, 850), (690, 850), (640, 885), (500, 890), (470, 800),
           (380, 762), (250, 790), (140, 782), (88, 720), (92, 600), (35, 596)]
    poly = [(OX + x / K, OY + y / K) for x, y in pts]
    rgb = np.asarray(titre).copy()
    H0, W0 = rgb.shape[:2]
    m = (np.asarray(masque_poly((W0, H0), poly, 0)) > 127).astype(np.uint8)
    gc = np.full((H0, W0), cv2.GC_BGD, np.uint8)
    gc[cv2.dilate(m, np.ones((13, 13), np.uint8)) > 0] = cv2.GC_PR_BGD
    gc[m > 0] = cv2.GC_PR_FGD
    gc[cv2.erode(m, np.ones((17, 17), np.uint8)) > 0] = cv2.GC_FGD
    cv2.grabCut(cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR), gc, None, np.zeros((1, 65)), np.zeros((1, 65)), 5, cv2.GC_INIT_WITH_MASK)
    f = ((gc == cv2.GC_FGD) | (gc == cv2.GC_PR_FGD)).astype(np.uint8)
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)
    f[(np.abs(hsv[..., 0].astype(int) - 105) < 8) & (hsv[..., 1] > 130) & (hsv[..., 2] > 215)] = 0          # le bleu du ciel entre les formes
    n, lab, st, _ = cv2.connectedComponentsWithStats(f, connectivity=8)
    f = (lab == 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))).astype(np.uint8) * 255
    camion = Image.fromarray(np.dstack([rgb, cv2.GaussianBlur(f, (3, 3), 0.7)]), 'RGBA')
    camion = camion.crop(camion.getbbox())
    camion = teinter(camion, (0.93, 0.82, 0.70), 0.18)

    # le cube : un cube de bois peint du rayon des jouets, avec une fenêtre
    cube = Image.open(PLAQUE).convert('RGB').crop((1776, 743, 1837, 783)).resize((122, 80), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.6, 90, 2))
    cube = ImageEnhance.Brightness(cube).enhance(1.22).convert('RGBA')
    d = ImageDraw.Draw(cube)
    d.rectangle((0, 0, 121, 79), outline=(48, 24, 10, 255), width=3)
    d.line((40, 2, 40, 78), fill=(74, 40, 16, 255), width=2)
    d.rounded_rectangle((62, 20, 100, 62), 4, fill=(46, 34, 40, 255), outline=(226, 180, 112, 255), width=4)
    d.line((81, 23, 81, 59), fill=(226, 180, 112, 255), width=3); d.line((65, 40, 97, 40), fill=(226, 180, 112, 255), width=3)
    ecrire(cube, 'mo-badaboum-p-cube.webp')
    toit = Image.new('RGBA', (262, 58))
    t = ImageDraw.Draw(toit)
    t.polygon([(2, 56), (48, 4), (214, 4), (260, 56)], fill=(150, 52, 38, 255), outline=(40, 14, 10, 255), width=4)
    t.line((28, 30, 234, 30), fill=(108, 34, 26, 255), width=3)
    ecrire(toit, 'mo-badaboum-p-toit.webp')

    CW, CH = camion.size
    cw, ch = 122, 80
    ech = 0.82                                                      # le camion, à l'échelle du jouet face à l'immeuble
    camion = camion.resize((round(CW * ech), round(CH * ech)), Image.LANCZOS)
    CW, CH = camion.size
    W, H = CW + 2 * cw + 90, max(CH + 24, 5 * ch + 46 + 30)
    sol = H - 22
    fond = ombre((W, H), (0, sol - 40, CW + 10, H - 2), 205, 11)
    fond.alpha_composite(ombre((W, H), (CW + 10, sol - 26, W - 4, H - 2), 205, 9))
    cam = Image.new('RGBA', (W, H)); cam.paste(camion, (0, sol - CH + 6))
    ecrire(fond, 'mo-badaboum-p-base.webp')
    rc, _ = piece(cam, 'mo-badaboum-p-camion.webp', W, H)
    bx = CW + 34
    cubes = []
    for etage in range(5):
        for col in range(2):
            x, y = bx + col * (cw - 2) + (3 if etage % 2 else 0), sol - (etage + 1) * (ch - 2)
            cubes.append(rel((x, y, x + cw, y + ch), W, H))
    tx, ty = bx - 9, sol - 5 * (ch - 2) - 54
    toits = [rel((tx, ty, tx + 262, ty + 58), W, H)]
    repos = fond.copy(); repos.alpha_composite(cam)
    cube_t = teinter(cube, (0.96, 0.9, 0.84), 0.1)
    for i, c in enumerate(cubes):
        x, y = round(c[0] * W), round(c[1] * H)
        repos.alpha_composite(cube, (x, y))
    repos.alpha_composite(toit, (tx, ty))
    ecrire(repos, 'mo-badaboum-endormi.webp')
    lum = repos.copy()
    halo = Image.new('RGBA', (W, H))
    hd = ImageDraw.Draw(halo)
    for c in cubes:
        x, y = round(c[0] * W), round(c[1] * H)
        hd.rounded_rectangle((x + 66, y + 24, x + 96, y + 58), 3, fill=(255, 196, 92, 215))
    lum.alpha_composite(halo)
    ecrire(lum, 'mo-badaboum-eveille.webp')
    return {'taille': [W, H], 'camion': rc, 'cubes': cubes, 'toit': toits[0]}


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    print(json.dumps({'patatras': patatras(), 'badaboum': badaboum()}))
