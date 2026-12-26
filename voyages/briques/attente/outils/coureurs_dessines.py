#!/usr/bin/env python3
"""Voyages · attente : les coureurs composés par le code.
     python3 -I coureurs_dessines.py <dossier contenant raretes.jpg> [grenier] [blob] [bulles]
   grenier : la théière-locomotive (détourée de la planche, roues et bielles redessinées : elles tournent d'un tour en six poses).
   bulles  : un caneton jaune assis dans une bulle qui descend le ruisseau.
   blob    : une gelée framboise sans visage, une cuillère dedans, six poses de rebond.
   Sorties : images/co/<nom>.webp (six poses en bande) et coureurs.json."""
import os, sys, json, math
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFilter

BRIQUE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def bande(nom, poses, sortie):
    """recadrage commun, même sol, puis bande de six ; sortie = facteur appliqué au dessin de travail"""
    bs = [p.getchannel('A').point(lambda a: 255 if a > 24 else 0).getbbox() for p in poses]
    u = (min(b[0] for b in bs) - 3, min(b[1] for b in bs) - 3, max(b[2] for b in bs) + 3, max(b[3] for b in bs) + 1)
    w, h = round((u[2] - u[0]) * sortie), round((u[3] - u[1]) * sortie)
    im = Image.new('RGBA', (w * 6, h))
    for k, p in enumerate(poses):
        im.paste(p.crop(u).convert('RGBa').resize((w, h), Image.LANCZOS).convert('RGBA'), (k * w, 0))
    im.save(os.path.join(BRIQUE, 'images/co', nom + '.webp'), 'WEBP', quality=90, method=6, alpha_quality=95)
    f = os.path.join(BRIQUE, 'coureurs.json'); co = json.load(open(f)); co[nom] = [w, h]
    json.dump(co, open(f, 'w'), indent=0, sort_keys=True); print(nom, w, h)


# ------------------------------------------------------------ la théière-locomotive (repère : découpe agrandie x6)
TRAIT, FER, JANTE, FOND, LAITON, LAITON_C = (48, 34, 30), (66, 63, 66), (150, 148, 150), (38, 34, 36), (196, 153, 74), (232, 200, 120)
S = 2                                                    # suréchantillonnage des traits redessinés


def disque(d, x, y, r, fill, ep=0, contour=TRAIT):
    d.ellipse([(x - r) * S, (y - r) * S, (x + r) * S, (y + r) * S], fill=fill, outline=contour if ep else None, width=ep * S)


def trait(d, pts, ep, c):
    q = [(x * S, y * S) for x, y in pts]; d.line(q, fill=c, width=ep * S, joint='curve')
    for x, y in (q[0], q[-1]): d.ellipse([x - ep * S / 2, y - ep * S / 2, x + ep * S / 2, y + ep * S / 2], fill=c)


def roue(d, x, y, r, th, rayons):
    disque(d, x, y, r, FER, 7); disque(d, x, y, r - 13, JANTE); disque(d, x, y, r - 19, FOND, 3)
    for i in range(rayons):
        a = th + i * 2 * math.pi / rayons
        trait(d, [(x, y), (x + (r - 20) * math.cos(a), y + (r - 20) * math.sin(a))], 7, JANTE)
    if r > 70:                                           # contrepoids : c'est lui qui fait voir la rotation
        d.chord([(x - r + 17) * S, (y - r + 17) * S, (x + r - 17) * S, (y + r - 17) * S], math.degrees(th) + 140, math.degrees(th) + 220, fill=(112, 108, 112), outline=TRAIT, width=3 * S)
    disque(d, x, y, r * 0.2, LAITON, 4); disque(d, x, y, r * 0.07, LAITON_C)
    d.arc([(x - r + 6) * S, (y - r + 6) * S, (x + r - 6) * S, (y + r - 6) * S], 200, 290, fill=(196, 194, 196), width=4 * S)


def bouffee(d, x, y, r, a):
    lobes = [(-.55, .12, .62), (0, -.22, .8), (.6, .05, .66), (.08, .3, .62)]
    for dx, dy, k in lobes: disque(d, x + dx * r, y + dy * r, k * r + 5, (112, 100, 96, a))
    for dx, dy, k in lobes: disque(d, x + dx * r, y + dy * r, k * r, (226, 222, 214, a))
    for dx, dy, k in lobes: disque(d, x + dx * r - r * .08, y + dy * r - r * .12, k * r * .7, (250, 247, 240, a))


def grenier(dossier):
    z = Image.open(os.path.join(dossier, 'raretes.jpg')).convert('RGB').crop((245, 25, 465, 220)).resize((1320, 1170), Image.BICUBIC)
    rgb = np.asarray(z).astype(np.float32); H, W = rgb.shape[:2]
    dist = np.sqrt(((rgb - np.array([255, 255, 255], np.float32)) ** 2).sum(axis=2))
    clair = (dist < 16).astype(np.uint8)
    n, lab = cv2.connectedComponents(clair, connectivity=4)
    bord = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    dehors = np.isin(lab, list(bord)) & (clair == 1)
    for k in range(1, n):                                # le jour sous l'anse
        m = lab == k
        ys, xs = np.nonzero(m)
        if k not in bord and len(xs) > 1500 and xs.mean() > 1070 and dist[m].mean() < 7: dehors |= m
    a = cv2.GaussianBlur((~dehors).astype(np.float32), (7, 7), 1.6)
    a = np.clip((a - 0.45) * 2.2, 0, 1)
    a[:455, :500] = 0 ; a[:360, :600] = 0 ; a[:314, :820] = 0                # l'ancienne fumée (redessinée, animée)
    a[1047:] = 0                                         # le bout de rail
    # les anciennes roues et bielles : tout le train de roulement est effacé, sauf chasse-bœufs, cylindre et tampon
    efface = np.zeros((H, W), bool); efface[862:, 372:1068] = True
    garde = np.zeros((H, W), np.uint8)
    cv2.fillPoly(garde, [np.array([(398, 872), (548, 872), (548, 975), (522, 978), (398, 962)])], 1)
    a[efface & (garde == 0)] = 0
    for poly in ([(372, 870), (400, 870), (400, 965), (372, 965)],):
        cv2.fillPoly(garde, [np.array(poly)], 1)
    corps = np.dstack([rgb, a * 255]).astype(np.uint8)
    cyl = corps.copy(); m = np.zeros((H, W), np.uint8)
    cv2.fillPoly(m, [np.array([(455, 770), (535, 770), (535, 860), (550, 885), (548, 975), (522, 980), (398, 962), (400, 884), (422, 878), (425, 820), (455, 815)])], 1)
    cyl[..., 3] = np.where(m > 0, cyl[..., 3], 0)
    corps = Image.fromarray(corps, 'RGBA'); cyl = Image.fromarray(cyl, 'RGBA')

    MG, MH, LW, LH = 20, 20, 1420, 1100
    poses = []
    for k in range(6):
        th = -k * math.pi / 3                            # le dessin regarde à gauche (il sera retourné)
        dessous = Image.new('RGBA', (LW * S, LH * S)); d = ImageDraw.Draw(dessous)
        ox, oy = MG, MH
        d.rounded_rectangle([(500 + ox) * S, (862 + oy) * S, (1066 + ox) * S, (975 + oy) * S], 18 * S, fill=(70, 62, 60), outline=TRAIT, width=7 * S)
        trait(d, [(520 + ox, 884 + oy), (1048 + ox, 884 + oy)], 6, (110, 98, 92))
        disque(d, 455 + ox, 1001 + oy, 52, FER, 0); roue(d, 455 + ox, 1001 + oy, 52, th * 2 + 0.2, 6)
        for cx in (710, 938): roue(d, cx + ox, 956 + oy, 100, th, 10)
        dessus = Image.new('RGBA', (LW * S, LH * S)); d2 = ImageDraw.Draw(dessus)
        R = 40
        px, py = R * math.cos(th), R * math.sin(th)
        p1, p2 = (710 + px + ox, 956 + py + oy), (938 + px + ox, 956 + py + oy)
        xc = 710 + px - math.sqrt(172 ** 2 - (956 + py - 940) ** 2)          # la crosse coulisse à hauteur du cylindre
        for pts, ep in (([p1, p2], 22), ([(xc + ox, 940 + oy), p1], 20), ([(500 + ox, 940 + oy), (xc + ox, 940 + oy)], 15)):
            trait(d2, pts, ep + 10, TRAIT); trait(d2, pts, ep, LAITON)
            trait(d2, [(pts[0][0], pts[0][1] - ep * .2), (pts[1][0], pts[1][1] - ep * .2)], max(3, ep // 5), LAITON_C)
        for p in (p1, p2, (xc + ox, 940 + oy)): disque(d2, p[0], p[1], 17, LAITON_C, 5)
        im = Image.new('RGBA', (LW, LH))
        im.alpha_composite(dessous.convert('RGBa').resize((LW, LH), Image.LANCZOS).convert('RGBA'))
        tangage = (0, -5, -8, -3, -7, -4)[k]                                  # la caisse danse sur ses ressorts
        c = Image.new('RGBA', (LW, LH)); c.paste(corps, (MG, MH + tangage))
        im.alpha_composite(c.rotate((0, .5, .7, 0, -.6, -.4)[k], resample=Image.BICUBIC, center=(MG + 720, MH + 960)))
        im.alpha_composite(dessus.convert('RGBa').resize((LW, LH), Image.LANCZOS).convert('RGBA'))
        c = Image.new('RGBA', (LW, LH)); c.paste(cyl, (MG, MH)); im.alpha_composite(c)
        fum = Image.new('RGBA', (LW * S, LH * S))
        for i in (2, 1, 0):
            u = (k / 6 + i) / 3                                               # trois bouffées qui montent et traînent derrière
            f = Image.new('RGBA', fum.size)
            bouffee(ImageDraw.Draw(f), 228 + ox + u * 430, 410 + oy + tangage - 250 * math.sin(u * 1.9), 34 + 74 * u, int(255 * (1 if u < .55 else max(0, 1 - (u - .55) / .5))))
            fum.alpha_composite(f)
        im.alpha_composite(fum.convert('RGBa').resize((LW, LH), Image.LANCZOS).convert('RGBA'))
        poses.append(im.transpose(Image.FLIP_LEFT_RIGHT))
    bande('grenier', poses, 0.34)


# ------------------------------------------------------------ la gelée framboise
def lisse(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t)


def cuillere():
    """une cuillère en métal, dessinée debout (manche en haut)"""
    w, h = 130, 420
    im = Image.new('RGBA', (w * 2, h * 2)); d = ImageDraw.Draw(im); K = 2
    def P(*v): return [x * K for x in v]
    d.line(P(65, 40, 65, 300), fill=(96, 92, 112, 255), width=30 * K)
    d.ellipse(P(40, 6, 90, 72), fill=(96, 92, 112, 255)); d.ellipse(P(18, 262, 112, 402), fill=(96, 92, 112, 255))
    d.line(P(65, 42, 65, 300), fill=(208, 208, 222, 255), width=18 * K)
    d.ellipse(P(47, 13, 83, 65), fill=(208, 208, 222, 255)); d.ellipse(P(26, 270, 104, 394), fill=(214, 214, 228, 255))
    d.ellipse(P(38, 286, 94, 382), fill=(158, 156, 180, 255)); d.arc(P(40, 290, 92, 380), 100, 210, fill=(250, 250, 255, 255), width=9 * K)
    d.line(P(60, 50, 60, 268), fill=(255, 255, 255, 255), width=5 * K)
    return im.resize((w, h), Image.LANCZOS)


def gelee(sx, sy, penche, tremble, haut, phase):
    """une pose : élargissement sx, étirement sy, inclinaison, tremblement, hauteur du saut"""
    W, H, sol = 620, 620, 570
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    cx = W / 2; rx, ry = 165 * sx, 250 * sy
    base = sol - haut
    t = (base - y) / ry                                   # 0 au pied, 1 au sommet
    tc = np.clip(t, 0, 1)
    onde = tremble * np.sin(tc * 9 + phase) * 9
    u = (x - cx - penche * tc * tc * 60 - onde) / rx
    # profil d'un moule : dôme large à côtes ; pied arrondi
    largeur = np.sqrt(np.clip(1 - tc ** 3.0, 0, 1)) * (1.0 - 0.10 * tc) * (1 - 0.27 * np.clip(1 - tc / 0.24, 0, 1) ** 2)
    ang = np.arcsin(np.clip(u / np.maximum(largeur, 1e-3), -1, 1))
    cotes = 0.5 + 0.5 * np.cos(ang * 7 + 0.3)
    largeur = largeur * (0.925 + 0.075 * cotes)
    sommet = 1.0 - 0.035 * np.clip(1 - np.abs(u) / 0.34, 0, 1) ** 2      # le creux du moule, au sommet
    dans = np.minimum((largeur - np.abs(u)) * rx, np.minimum(sommet - t, t) * ry)   # distance au bord, en pixels
    A = lisse(-1.5, 1.5, dans)
    q = np.clip(np.abs(u) / np.maximum(largeur, 1e-3), 0, 1)
    z = np.sqrt(np.clip(1 - q * q, 0, 1))                 # épaisseur vue de face
    def mix(a, b, m): return a * (1 - m[..., None]) + np.array(b, np.float32) * m[..., None]
    col = np.zeros((H, W, 3), np.float32) + np.array((214, 18, 76), np.float32)
    col = mix(col, (140, 6, 54), lisse(0.35, 1.0, 1 - z) * 0.9)                    # flancs profonds
    col = mix(col, (255, 108, 140), np.exp(-np.clip(((u + 0.05) / 0.55) ** 2 + ((tc - 0.2) / 0.22) ** 2, 0, 30)) * 0.9)   # lumière qui traverse
    col = mix(col, (170, 10, 66), lisse(0.45, 1.0, 1 - cotes) * 0.75 * lisse(0.1, 0.45, tc) * z ** 0.4)   # creux des côtes
    col = mix(col, (255, 128, 162), lisse(0.7, 1.0, cotes) * 0.6 * lisse(0.2, 0.55, tc) * z ** 0.5)
    alpha = 0.80 + 0.18 * (1 - z) - 0.10 * np.exp(-np.clip((u / 0.6) ** 2 + ((tc - 0.55) / 0.3) ** 2, 0, 30))
    # la cuillère, noyée dedans : un peu teintée, un peu brouillée
    c = cuillere().resize((int(130 * 0.62), int(420 * 0.62)), Image.LANCZOS).rotate(-24 - penche * 16 - tremble * 5 * math.sin(phase), resample=Image.BICUBIC, expand=True)
    calque = Image.new('RGBA', (W, H)); calque.paste(c, (int(cx + 22 + penche * 34 - c.width / 2), int(base - ry * 0.56 - c.height / 2)), c)
    cu = np.asarray(calque).astype(np.float32)
    dx = np.clip(x + np.sin(y / 17 + phase) * 3, 0, W - 1).astype(np.int32)
    cu = cu[y.astype(np.int32), dx]
    mc = cu[..., 3] / 255 * lisse(2, 14, dans)
    col = col * (1 - (mc * 0.82)[..., None]) + cu[..., :3] * (mc * 0.82)[..., None]
    alpha = np.maximum(alpha, mc * 0.97)
    # contour doux, puis reflets
    col = mix(col, (96, 4, 40), (1 - lisse(2.0, 7.0, dans)) * 0.9)
    alpha = np.maximum(alpha, (1 - lisse(3, 8, dans)) * 0.96)
    lis = (1 - lisse(6, 14, dans)) * lisse(5, 9, dans)
    col = mix(col, (255, 150, 176), lis * 0.75 * lisse(-0.2, 0.9, u) + lis * 0.35 * lisse(0.6, 1, 1 - tc))   # liseré
    def tache(uu, tt, a, b, ang_, force):
        xx = (u - uu) * rx; yy = (tc - tt) * ry; ca, sa = math.cos(ang_), math.sin(ang_)
        e = ((xx * ca - yy * sa) / a) ** 2 + ((xx * sa + yy * ca) / b) ** 2
        return (1 - lisse(0.75, 1.15, e)) * force
    ref = np.clip(tache(-0.48, 0.64, 11, 40, -0.55, 0.85) + tache(-0.62, 0.40, 6, 13, -0.2, 0.7) + tache(-0.19, 0.87, 15, 7, 0.2, 0.85)
                  + tache(0.56, 0.60, 7, 30, 0.45, 0.45) + tache(0.0, 0.075, 66 * sx, 6, 0, 0.45), 0, 1)
    for uu, tt, r in ((-0.36, 0.3, 9), (-0.52, 0.2, 5), (0.5, 0.33, 7), (0.34, 0.16, 4), (-0.1, 0.62, 4)):       # bulles
        xx = (u - uu) * rx; yy = (tc - tt - 0.012 * math.sin(phase + uu * 9)) * ry; e = np.sqrt(xx * xx + yy * yy)
        col = mix(col, (255, 190, 210), np.exp(-np.clip(((e - r) / 1.8) ** 2, 0, 30)) * 0.55)
        ref = np.clip(ref + (1 - lisse(1.5, 3.2, np.sqrt((xx + r * .35) ** 2 + (yy - r * .35) ** 2))) * 0.9, 0, 1)
    col = mix(col, (255, 244, 246), ref); alpha = np.maximum(alpha, ref * 0.97)
    rgba = np.dstack([col, np.clip(alpha * A, 0, 1) * 255]).clip(0, 255).astype(np.uint8)
    im = Image.fromarray(rgba, 'RGBA')
    # la flaque de sirop et son reflet rose restent au sol
    fl = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(fl)
    k = max(0.25, 1 - haut / 150); fw = 185 * sx * k
    d.ellipse([cx - fw, sol - 17 * k, cx + fw, sol + 13 * k], fill=(120, 8, 48, int(120 * k)))
    d.ellipse([cx - fw * .66, sol - 9 * k, cx + fw * .66, sol + 7 * k], fill=(255, 70, 120, int(120 * k)))
    fl = fl.filter(ImageFilter.GaussianBlur(3)); d = ImageDraw.Draw(fl)
    if haut < 8:
        for gx, r in ((-rx - 24, 9), (rx + 30, 7), (rx + 52, 4)):
            if sx > 1.1:
                d.ellipse([cx + gx - r, sol - r * 1.3, cx + gx + r, sol + r * .4], fill=(206, 20, 74, 235), outline=(96, 4, 40, 255), width=3)
                d.ellipse([cx + gx - r * .45, sol - r, cx + gx - r * .05, sol - r * .6], fill=(255, 220, 228, 255))
    fl.alpha_composite(im)
    return fl


def blob(_):
    #        sx    sy   penche tremble haut
    P = [(1.22, 0.74, 0.0, 0.8, 0),        # tassée
         (0.94, 1.08, 0.5, 0.3, 10),       # elle pousse
         (0.84, 1.20, 0.8, 0.2, 68),       # elle s'étire en montant
         (1.02, 0.97, 0.4, 0.6, 96),       # en haut, ronde
         (0.90, 1.11, -0.2, 0.4, 46),      # elle retombe
         (1.30, 0.66, -0.3, 1.0, 0)]       # flop
    bande('blob', [gelee(sx, sy, p, tr, h, k * math.pi / 3) for k, (sx, sy, p, tr, h) in enumerate(P)], 0.52)


# ------------------------------------------------------------ le caneton dans sa bulle (les bulles : il descend le ruisseau)
def caneton(k):
    """une pose sur six : la bulle respire, le caneton se balance, bat de l'aileron, cligne des yeux à la cinquième"""
    W = 440; K = 2; ph = k * math.pi / 3
    sx, sy = 1 + 0.028 * math.sin(ph), 1 - 0.028 * math.sin(ph)
    cx, bas, R = W / 2, 412.0, 182.0
    cy = bas - R * sy
    y, x = np.mgrid[0:W, 0:W].astype(np.float32)
    u, v = (x - cx) / (R * sx), (y - cy) / (R * sy); r = np.sqrt(u * u + v * v); a = np.arctan2(v, u)
    dans = 1 - lisse(0.985, 1.005, r)
    teinte = np.stack([0.5 + 0.5 * np.cos(2 * a + r * 9 + ph * 0.5 + d) for d in (0, 2.1, 4.2)], axis=-1)
    iris = teinte * 215 + np.array((30, 40, 60), np.float32)
    bord = lisse(0.80, 0.985, r)
    # le film derrière le caneton, puis la peau de devant (presque rien au centre)
    def film(col, al): return Image.fromarray(np.dstack([col, np.clip(al, 0, 1) * 255]).clip(0, 255).astype(np.uint8), 'RGBA')
    fond = film(iris * 0.35 + np.array((190, 230, 255), np.float32) * 0.65, dans * (0.16 + 0.22 * bord))
    liseré = lisse(0.955, 0.975, r) * (1 - lisse(0.995, 1.012, r))
    col = iris * (1 - liseré[..., None] * 0.55) + np.array((40, 92, 140), np.float32) * liseré[..., None] * 0.55
    devant = film(col, np.maximum(dans * bord ** 2.2 * 0.78, liseré * 0.92))
    d = ImageDraw.Draw(devant, 'RGBA')
    hx, hy = cx - R * 0.52 * sx, cy - R * 0.50 * sy
    d.arc([cx - R * 0.83 * sx, cy - R * 0.83 * sy, cx + R * 0.83 * sx, cy + R * 0.83 * sy], 196, 250, fill=(255, 255, 255, 235), width=17)
    d.ellipse([hx - 12, hy + 62, hx + 4, hy + 80], fill=(255, 255, 255, 225))
    d.arc([cx - R * 0.88 * sx, cy - R * 0.88 * sy, cx + R * 0.88 * sx, cy + R * 0.88 * sy], 28, 62, fill=(255, 236, 190, 190), width=9)
    # le caneton, dessiné en grand puis réduit
    c = Image.new('RGBA', (W * K, W * K)); d = ImageDraw.Draw(c)
    T, J, JC, OM = (132, 84, 24, 255), (255, 214, 52, 255), (255, 236, 130, 255), (240, 176, 30, 255)
    bob = -9 * abs(math.sin(ph)); ox, oy = cx - 6, bas - 118 + bob
    def E(x0, y0, x1, y1, fill, ep=5, cont=T): d.ellipse([(ox + x0) * K, (oy + y0) * K, (ox + x1) * K, (oy + y1) * K], fill=fill, outline=cont if ep else None, width=ep * K)
    def P(pts, fill, ep=5): q = [((ox + a_) * K, (oy + b) * K) for a_, b in pts]; d.polygon(q, fill=fill); d.line(q + q[:1], fill=T, width=ep * K, joint='curve')
    P([(-84, 4), (-124, -40), (-98, -30), (-104, -56), (-62, -16)], J)                      # la queue
    E(-98, -34, 80, 92, J)                                                                  # le corps
    E(-30, 24, 66, 84, JC, 0)                                                               # le plastron
    bat = 16 * math.sin(ph * 2)
    q = [(-68, 14), (-58, 3), (-40, -2), (-18, 0), (0, 8 - bat * 0.2), (12, 17 - bat * 0.4), (2, 29 - bat * 0.7), (-14, 41 - bat), (-32, 49 - bat), (-50, 48 - bat * 0.9), (-64, 36 - bat * 0.6)]
    P(q, OM)                                                                                # l'aileron, en goutte
    tx, ty = 5 * math.sin(ph), 3 * math.cos(ph)
    def H(x0, y0, x1, y1, fill, ep=5, cont=T): E(x0 + tx, y0 + ty, x1 + tx, y1 + ty, fill, ep, cont)
    H(-12, -130, 108, -14, J)                                                               # la tête
    H(2, -116, 50, -80, JC, 0)
    d.line([((ox + tx + 40) * K, (oy + ty - 126) * K), ((ox + tx + 34) * K, (oy + ty - 156) * K), ((ox + tx + 52) * K, (oy + ty - 134) * K), ((ox + tx + 62) * K, (oy + ty - 158) * K), ((ox + tx + 62) * K, (oy + ty - 126) * K)], fill=T, width=7 * K, joint='curve')
    P([(88 + tx, -74 + ty), (132 + tx, -68 + ty), (138 + tx, -56 + ty), (112 + tx, -46 + ty), (88 + tx, -48 + ty)], (255, 140, 30, 255))   # le bec
    d.line([((ox + tx + 92) * K, (oy + ty - 58) * K), ((ox + tx + 130) * K, (oy + ty - 60) * K)], fill=T, width=3 * K)
    H(42, -54, 72, -36, (255, 140, 110, 170), 0)                                            # la joue
    if k == 4:
        d.arc([(ox + tx + 52) * K, (oy + ty - 96) * K, (ox + tx + 80) * K, (oy + ty - 72) * K], 200, 340, fill=(40, 24, 16, 255), width=6 * K)
    else:
        H(55, -96, 79, -68, (40, 24, 16, 255), 0); H(66, -92, 75, -83, (255, 255, 255, 255), 0); H(59, -78, 64, -73, (255, 255, 255, 255), 0)
    c = c.resize((W, W), Image.LANCZOS)
    # l'eau : deux ronds qui s'élargissent sous la bulle
    eau = Image.new('RGBA', (W, W)); d = ImageDraw.Draw(eau)
    for i in range(2):
        q = ((k + i * 3) % 6) / 6; rx = 90 + 110 * q
        d.ellipse([cx - rx, bas - 14 - 16 * q, cx + rx, bas + 12 + 8 * q], outline=(255, 255, 255, int(230 * (1 - q))), width=6)
    eau.alpha_composite(fond); eau.alpha_composite(c); eau.alpha_composite(devant)
    return eau


def bulles(_):
    bande('bulles', [caneton(k) for k in range(6)], 0.5)


if __name__ == '__main__':
    d = sys.argv[1]
    for nom in sys.argv[2:] or ['grenier', 'blob']:
        {'grenier': grenier, 'blob': blob, 'bulles': bulles}[nom](d)
