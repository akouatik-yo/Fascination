"""Merveilles mécaniques, lot 3 (les inventions) : horloge qui bâille, cœur horloger, œuf mécanique, main aux échecs,
escargot métronome, montre papillon, scaphandrier en bocal, coffret à dents de lait."""
import math
import random

import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

import objets as O
import studio as S
import merveilles_meca_outils as X
from merveilles_outils import *
from merveilles_meca import _socle


def _vide(par, pos=(0, 0, 0), nom='groupe'):
    e = O._racine(nom)
    e.parent = par
    e.location = pos
    return e


def _noir():
    return mat('oeil', (0.004, 0.002, 0.002), 0.03, 0.0, Coat_Weight=1.0)


def _ivoire():
    return mat('ivoire', (0.80, 0.66, 0.44), 0.28, 0.0, Subsurface_Weight=0.4, Subsurface_Scale=0.02, Coat_Weight=0.4)


def _velours(nom, c):
    return mat('velours_' + nom, c, 0.8, 0.0, Sheen_Weight=0.8, Sheen_Roughness=0.35,
               Sheen_Tint=(min(1, c[0] * 5 + 0.1), min(1, c[1] * 5 + 0.1), min(1, c[2] * 5 + 0.1), 1))


def _oeil(par, pos, r, iris=(0.004, 0.06, 0.25)):
    """Œil peint qui regarde vers -Y."""
    e = _vide(par, pos, 'oeil_p')
    boule(e, mat('oeil_peint', (0.85, 0.78, 0.66), 0.08, 0.0, Coat_Weight=1.0), r, (0, 0, 0), (1, 0.6, 1), 28, 18)
    p = _vide(e, (0, 0, 0), 'prunelle')
    boule(p, mat('iris_%d' % int(iris[2] * 1000), iris, 0.05, 0.0, Coat_Weight=1.0), r * 0.58, (0, -r * 0.50, 0), (1, 0.35, 1), 20, 14)
    boule(p, _noir(), r * 0.32, (0, -r * 0.66, 0), (1, 0.35, 1), 16, 10)
    boule(p, lueur('reflet_oeil', (1, 0.95, 0.9), 3), r * 0.12, (r * 0.22, -r * 0.80, r * 0.25), seg=8, ann=6)
    return e, p


def _gouttes(par, m, n, r, graine=1):
    g = random.Random(graine)
    return [(boule(par, m, r * g.uniform(0.6, 1.3), seg=8, ann=6), g.random(), g.uniform(-1, 1), g.uniform(-1, 1)) for _ in range(n)]


def _eclats(par, n, r=0.02):
    m = X.degrade('eclat_chaud_%d' % int(r * 1000), [(0, (1.0, 0.80, 0.35)), (0.3, (1.0, 0.45, 0.05)), (1, (0.30, 0.08, 0.01))], r * 0.85, 2.2)
    return [etincelle(par, m, r) for _ in range(n)]


def _jaillir(eclats, centre, t, deb, duree, rayon, y=-0.05):
    for i, e in enumerate(eclats):
        u = (t - deb - (i % 3) * duree * 0.12) / duree
        montrer(e, 0 < u < 1)
        u = min(1, max(0, u))
        a = TAU * i / len(eclats) + 0.4
        d = rayon * (0.45 + 0.75 * u)
        e.location = Vector(centre) + Vector((d * math.cos(a), y, d * math.sin(a) * 0.9))
        e.scale = [max(0.05, math.sin(math.pi * u))] * 3


# ================================================================ la pendule qui bâille

def pendule():
    R = O._racine('horloge-qui-baille')
    z = _socle(R, 0.17, 0.04, 'noyer')
    # caisse en arche
    def arche(w, h0, rh, n=24):
        return [(-w, h0)] + [(-w * math.cos(math.pi * i / n), rh + w * math.sin(math.pi * i / n)) for i in range(n + 1)] + [(w, h0)]
    cz = z + 0.225
    plaque(R, bois('noyer'), arche(0.140, z, cz + 0.020), 0.11, (0, 0.03, 0), ch=0.008)
    plaque(R, bois('acajou'), arche(0.124, z + 0.016, cz + 0.020), 0.012, (0, -0.030, 0), ch=0.004)
    c = arche(0.132, z + 0.008, cz + 0.020)
    tube(R, orpoli(), [(x, -0.037, h) for x, h in c + c[:1]], 0.0048, 160, 10)
    for x in (-0.152, 0.152):
        tour(R, bois('miel'), [(0.014, 0), (0.017, 0.012), (0.011, 0.022), (0.013, 0.12), (0.010, 0.21), (0.016, 0.23), (0.016, 0.24)], 32, (x, -0.02, z))
        for h in (0.018, 0.215, 0.242):
            tore(R, orpoli(), 0.015, 0.0036, (x, -0.02, z + h), seg=32, cotes=8)
        boule(R, orpoli(), 0.016, (x, -0.02, z + 0.258), seg=24, ann=16)
    for s in (-1, 1):
        rinceau(R, orpoli(), (s * 0.085, -0.040, z + 0.040), 0.034)
    # le cadran : une peau qui s'étire en bouche
    rd = 0.094
    face = _vide(R, (0, -0.043, cz - 0.014), 'face')
    m_cad = peinture('cadran_baille', 'cadran-ivoire.png', (0.78, 0.68, 0.48), 0.12, 0.0, 1.0)
    na, nr = 96, 24
    cad = X.ruban(face, m_cad, nr, na, 'cadran_mou')
    pos_uv = []
    for j in range(nr):
        k = j / (nr - 1)
        for i in range(na):
            a = TAU * i / na
            pos_uv.append((0.5 + 0.5 * k * math.cos(a), 0.5 + 0.5 * k * math.sin(a)))
    uvs(cad, pos_uv)
    cerc = X.ruban(face, orpoli(), 97, 12, 'cercle_mou')
    # la bouche : lèvres de laiton, gorge de velours, langue, quatre dents
    gorge = X.ruban(face, _velours('gorge', (0.055, 0.001, 0.006)), 8, 64, 'gorge')
    levre = X.ruban(face, mat('levre_cuivre', (0.75, 0.16, 0.09), 0.2, 1.0), 65, 12, 'levre')
    langue = boule(face, mat('langue', (0.55, 0.035, 0.05), 0.28, 0.0, Coat_Weight=0.8), 1.0, seg=32, ann=20)
    dents = [boite(face, _ivoire(), (0.014, 0.008, 0.017), (0, 0, 0), 0.004) for _ in range(4)]
    ha = aiguille(face, fer(), 0.050, 0.013, (0, -0.016, 0))
    ma = aiguille(face, fer(), 0.074, 0.010, (0, -0.020, 0))
    # yeux et paupières, au-dessus du cadran
    yeux = []
    peau = bois('miel')
    for s in (-1, 1):
        oe, pr = _oeil(R, (s * 0.044, -0.046, cz + 0.110), 0.025)
        tore(oe, orpoli(), 0.027, 0.0042, (0, -0.002, 0), (math.pi / 2, 0, 0), 48, 8)
        paup = _vide(oe, (0, 0, 0), 'paupiere')
        cal = X.ruban(paup, bois('acajou'), 10, 32, 'calotte')
        bord = X.ruban(paup, mat('cil', (0.004, 0.002, 0.002), 0.25), 24, 8, 'cil')
        yeux.append((s, oe, pr, cal, bord))
    # bonnet de nuit à pompon
    m_bon = _velours('bonnet', (0.015, 0.055, 0.24))
    haut = cz + 0.020 + 0.140
    tore(R, _ivoire(), 0.064, 0.013, (-0.006, -0.002, haut - 0.010), (0, -0.14, 0), 64, 12)
    bonnet = X.ruban(R, m_bon, 30, 32, 'bonnet')
    pompon = _vide(R, nom='pompon')
    boule(pompon, _ivoire(), 0.025, seg=24, ann=16)
    g = random.Random(5)
    for i in range(70):
        d = Vector((g.gauss(0, 1), g.gauss(0, 1), g.gauss(0, 1))).normalized()
        boule(pompon, _ivoire(), 0.0065, d * 0.025, seg=8, ann=6)
    etoiles = []
    for i in range(7):
        etoiles.append(X.etoile_taillee(R, X.or_vivant('etoile_bonnet', 0.3), 0.009, 0.004, 0.003))
    # balancier
    bal = _vide(R, (0, -0.052, z + 0.135), 'balancier')
    tube(bal, laiton(), [(0, 0, 0), (0, 0, -0.080)], 0.0036, 2, 8)
    tour(bal, orpoli(), [(0.001, -0.006), (0.022, -0.004), (0.026, 0), (0.022, 0.004), (0.001, 0.006)], 48, (0, 0, -0.090), (math.pi / 2, 0, 0))
    rinceau(bal, laiton(), (0, -0.007, -0.090), 0.014)
    # la bulle de sommeil
    bulle = boule(R, mat('bulle_savon', (0.75, 0.85, 1.0), 0.0, 0.0, Transmission_Weight=1.0, IOR=1.08, Thin_Film_Thickness=480,
                         Coat_Weight=1.0), 1.0, seg=40, ann=28)
    bulle.visible_shadow = False
    notes = _eclats(R, 9, 0.019)
    pendule.parties = (cad, cerc, gorge, levre, langue, dents, ha, ma, yeux, bonnet, pompon, etoiles, bal, bulle, notes, rd, cz, haut, face)
    return R


def pendule_action(R, n):
    cad, cerc, gorge, levre, langue, dents, ha, ma, yeux, bonnet, pompon, etoiles, bal, bulle, eclats, rd, cz, haut, face = pendule.parties
    na, nr = 96, 24

    def maj(t):
        b = S.courbe(t, [(0.10, 0), (0.22, 0.18), (0.28, 0.12), (0.52, 1.0), (0.64, 1.0), (0.76, -0.06), (0.82, 0.03), (0.88, 0)])
        bp = max(0.0, b)
        etire = 1 + 0.26 * b
        bas = -0.020 * bp                       # le cadran descend en s'étirant

        def contour(a, k):
            x = rd * k * math.cos(a) * (1 - 0.06 * bp)
            zz = rd * k * math.sin(a) * etire + bas * k
            return Vector((x, -0.010 * (1 - k * k) - 0.008 * bp * (1 - k), zz))
        X.reformer(cad, [contour(TAU * i / na, j / (nr - 1)) for j in range(nr) for i in range(na)])
        X.couler(cerc, [contour(TAU * i / 96, 1.04) + Vector((0, -0.002, 0)) for i in range(97)], [0.0085] * 97, 12)
        # bouche
        ro = bp
        mx, mz = 0.012 + 0.046 * ro, 0.003 + 0.066 * ro
        cz_m = -0.036 - 0.012 * ro
        ouverte = ro > 0.04

        def bouche(a, k):
            return Vector((mx * k * math.cos(a), -0.019 - 0.002 * k, cz_m + mz * k * math.sin(a) * (1.0 if math.sin(a) < 0 else 0.86)))
        montrer(gorge, ouverte)
        montrer(levre, ouverte)
        X.reformer(gorge, [bouche(TAU * i / 64, j / 7) + Vector((0, 0.006 * (1 - (j / 7) ** 2), 0)) for j in range(8) for i in range(64)])
        X.couler(levre, [bouche(TAU * i / 64, 1.02) for i in range(65)], [0.0025 + 0.0065 * min(1, ro * 2)] * 65, 12)
        montrer(langue, ro > 0.25)
        langue.location = (0.004 * math.sin(TAU * 3 * t), -0.022, cz_m - mz * 0.55)
        langue.scale = (mx * 0.62, 0.006, mz * 0.30 + 0.004 * math.sin(TAU * 6 * t) * ro)
        for i, d in enumerate(dents):
            montrer(d, ro > 0.3)
            s, h = (-1 if i % 2 else 1), (1 if i < 2 else -1)
            a = math.pi / 2 * h + s * 0.30
            p = bouche(a, 0.90)
            d.location = (p.x, -0.026, p.z - h * 0.002)
        # les aiguilles deviennent moustache, puis retombent
        ha.location.z = ma.location.z = 0.004 + 0.044 * bp
        ha.rotation_euler.y = math.radians(-60) * (1 - bp) + math.radians(-102) * bp
        ma.rotation_euler.y = math.radians(60) * (1 - bp) + math.radians(102) * bp + 0.25 * math.sin(TAU * 5 * t) * bp
        # paupières lourdes, fermées au plus fort, grands yeux de surprise quand la bulle éclate
        f = S.courbe(t, [(0.0, 0.40), (0.10, 0.68), (0.18, 0.22), (0.34, 0.50), (0.48, 1.0), (0.64, 1.0), (0.74, 0.36), (0.84, 0.46), (0.87, 0.02),
                         (0.93, 0.02), (1.0, 0.40)])
        for s, oe, pr, cal, bord in yeux:
            r = 0.027
            ang = -0.95 + 1.9 * (1 - f)              # hauteur du bord de la paupière

            def pt(u, v, r=r, ang=ang):
                a = math.pi * u
                el = ang + (math.pi / 2 - ang) * v
                el = math.asin(max(-1.0, min(1.0, math.sin(el) * (1.0 if v > 0.999 else 1.0))))
                return Vector((-r * math.cos(a) * math.cos(el * v), -r * 0.80 * math.sin(a) * math.cos(el * v) - 0.002, r * math.sin(el)))
            X.reformer(cal, [pt(i / 31, j / 9) for j in range(10) for i in range(32)])
            X.couler(bord, [pt(i / 23, 0) for i in range(24)], [0.0030] * 24, 8)
            pr.location = (0.004 * math.sin(TAU * t) - s * 0.004 * S.courbe(t, [(0.86, 0), (0.9, 1), (0.95, 0)]), 0, -0.004 * (1 - (t > 0.84)))
        # bonnet : il se dresse pendant le bâillement, le pompon balance
        v_ = math.sin(TAU * 2 * t)
        p0 = Vector((-0.006, -0.002, haut - 0.010))
        p1 = p0 + Vector((-0.01, 0, 0.115 + 0.020 * bp))
        p2 = Vector((-0.13 + 0.03 * bp, -0.012, haut + 0.075 + 0.05 * bp + 0.012 * v_))
        p3 = Vector((-0.158 + 0.012 * v_ + 0.04 * bp, -0.020, haut - 0.035 + 0.09 * bp))
        pts, rs = [], []
        for i in range(30):
            u = i / 29
            pts.append(p0 * (1 - u) ** 3 + p1 * 3 * u * (1 - u) ** 2 + p2 * 3 * u * u * (1 - u) + p3 * u ** 3)
            rs.append(0.063 * (1 - u) ** 1.2 + 0.007)
        X.couler(bonnet, pts, rs, 32)
        pompon.location = p3 + Vector((0, 0, -0.016))
        pompon.rotation_euler.y = 0.4 * v_
        for i, e in enumerate(etoiles):
            j = 2 + i * 3
            a = i * 2.4
            e.location = pts[j] + Vector((math.sin(a) * rs[j] * 0.75, -rs[j] * (0.75 if abs(math.sin(a)) < 0.9 else 0.5) - 0.002, 0))
        bal.rotation_euler.y = 0.34 * math.sin(TAU * 3 * t) * (1 - 0.7 * bp)
        # la bulle enfle au coin de la lèvre et éclate
        u = S.lisse(0.64, 0.83, t)
        montrer(bulle, 0.64 < t < 0.84)
        k = 0.006 + 0.036 * u
        bulle.location = (0.052 + k * 0.8, -0.075 - k * 0.3, cz - 0.075 + 0.02 * u)
        bulle.scale = (k * (1 + 0.04 * math.sin(TAU * 9 * t)), k, k * (1 - 0.04 * math.sin(TAU * 9 * t)))
        _jaillir(eclats, (0.085, -0.04, cz - 0.055), t, 0.835, 0.12, 0.060)
    return maj


# ================================================================ le cœur de verre réparé

def _coeur_2d(a):
    x = 16 * math.sin(a) ** 3
    z = 13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a)
    return x / 17, (z + 2.5) / 17


def coeur():
    R = O._racine('coeur-horloger')
    z = _socle(R, 0.15, 0.04, 'acajou')
    rc, ep = 0.160, 0.066
    cz = z + 0.255

    def surface(a, v, gonfle=1.0):
        x, h = _coeur_2d(a)
        k = max(0.0, math.cos(v * math.pi / 2)) ** 0.55
        return Vector((x * rc * k * gonfle, math.sin(v * math.pi / 2) * ep * gonfle, h * rc * k * gonfle + (1 - k) * 0.012))

    def devant(x, h):
        """Point de la face avant au-dessus de (x, h) normalisés (recherche sur le contour)."""
        a = math.atan2(x, h + 0.05)
        meilleur = None
        for i in range(181):
            b = math.pi * i / 180 * (1 if x >= 0 else -1)
            cx, cz_ = _coeur_2d(b)
            d = abs(math.atan2(cx, cz_ + 0.15) - math.atan2(x, h + 0.15))
            if meilleur is None or d < meilleur[0]:
                meilleur = (d, b, math.hypot(cx, cz_))
        k = min(0.999, math.hypot(x, h) / meilleur[2])
        v = math.acos(k ** (1 / 0.55)) * 2 / math.pi
        return surface(meilleur[1], -v, 1.015)
    pompe = _vide(R, (0, 0, cz), 'pompe')
    rubis = mat('rubis_clair', (1.0, 0.16, 0.20), 0.015, 0.0, 0.05, (1.0, 0.0, 0.02), Transmission_Weight=1.0, IOR=1.16, Coat_Weight=0.8,
                Coat_Roughness=0.02)
    v = X.grille(pompe, 120, 24, lambda u, w: surface(TAU * u, w * 2 - 1), rubis, 'verre_coeur', True)
    v.visible_shadow = False
    # arête de filigrane autour
    for g_, r_, m in ((1.012, 0.0062, orpoli()),):
        tube(pompe, m, [surface(TAU * i / 72, 0, g_) for i in range(73)], r_, 220, 10)
    for a in (0.55, 1.35, 2.2, -0.55, -1.35, -2.2):
        boule(pompe, orpoli(), 0.0095, surface(a, 0, 1.03), seg=16, ann=12)
    # la réparation : fêlure d'or et agrafes
    fel = [(0.03, 0.46), (0.11, 0.30), (-0.02, 0.17), (0.09, 0.02), (-0.06, -0.12), (0.03, -0.28), (-0.03, -0.44)]
    pts = []
    for (x0, h0), (x1, h1) in zip(fel, fel[1:]):
        for i in range(6):
            pts.append(devant(x0 + (x1 - x0) * i / 6, h0 + (h1 - h0) * i / 6))
    pts.append(devant(*fel[-1]))
    m_fel = X.or_vivant('felure', 0.9)
    felure = tube(pompe, m_fel, pts, 0.0024, 200, 8)
    for (x0, h0), (x1, h1) in zip(fel, fel[1:]):
        x, h = (x0 + x1) / 2, (h0 + h1) / 2
        d = Vector((-(h1 - h0), x1 - x0)).normalized() * 0.075
        a, b, m_ = devant(x - d.x, h - d.y), devant(x + d.x, h + d.y), devant(x, h)
        tube(pompe, orpoli(), [a, a.lerp(m_, 0.5) + Vector((0, -0.008, 0)), m_ + Vector((0, -0.007, 0)),
                               b.lerp(m_, 0.5) + Vector((0, -0.008, 0)), b], 0.0026, 24, 8)
        boule(pompe, orpoli(), 0.0042, a, seg=10, ann=8)
        boule(pompe, orpoli(), 0.0042, b, seg=10, ann=8)
    # les rouages, à l'intérieur
    argent = mat('argent', (0.62, 0.62, 0.66), 0.26, 1.0)
    roues = []
    for (x, y, h, r, d, m, s) in ((-0.052, 0.006, 0.034, 0.048, 22, laiton(), 1), (0.035, -0.006, 0.046, 0.036, 16, argent, -1),
                                  (0.012, 0.012, -0.022, 0.044, 20, orpoli(), -1), (-0.040, -0.014, -0.040, 0.027, 13, vieux(), 1),
                                  (0.062, 0.008, 0.000, 0.028, 13, laiton(), 1), (0.002, 0.0, -0.082, 0.024, 11, argent, 1),
                                  (-0.010, -0.022, 0.018, 0.018, 9, orpoli(), 1)):
        roues.append((engrenage(pompe, m, r, d, 0.008, (x, y, h)), s * 20 / d))
    spiral = _vide(pompe, (0.040, -0.024, -0.006), 'spiral')
    tube(spiral, orpoli(), [(k * 0.0011 * math.cos(k * 0.75), 0, k * 0.0011 * math.sin(k * 0.75)) for k in range(34)], 0.0012, 160, 6)
    tore(spiral, laiton(), 0.040, 0.0026, (0, 0, 0), (math.pi / 2, 0, 0), 64, 8)
    L = bpy.data.lights.new('coeur_l', 'POINT')
    L.energy, L.color, L.shadow_soft_size = 1.0, (1.0, 0.45, 0.12), 0.02
    lo = bpy.data.objects.new('coeur_l', L)
    bpy.context.scene.collection.objects.link(lo)
    lo.parent, lo.location = pompe, (0, -0.030, 0.0)
    lo.visible_camera = lo.visible_transmission = lo.visible_glossy = False
    # aorte : deux tuyaux de laiton bagués
    for x0, x1, h in ((-0.018, -0.075, 0.185), (0.026, 0.080, 0.170)):
        ch = [(x0, 0.01, 0.070), (x0 * 1.2, 0.012, h - 0.040), (x0 * 1.9, 0.012, h - 0.008), (x1, 0.012, h)]
        tube(pompe, laiton(), ch, [0.0155, 0.012], 30, 14)
        tore(pompe, orpoli(), 0.0145, 0.0048, (x1, 0.012, h), Vector((x1 - x0 * 1.9, 0, 0.008)).to_track_quat('Z', 'Y').to_euler(), 32, 10)
        tore(pompe, orpoli(), 0.016, 0.0038, (x0 * 1.06, 0.011, 0.098), seg=32, cotes=8)
    # la clé de remontage, sur le flanc
    cle = _vide(pompe, (0.148, 0.0, 0.020), 'cle')
    tube(cle, laiton(), [(-0.01, 0, 0), (0.040, 0, 0)], 0.0065, 2, 12)
    for s in (-1, 1):
        tore(cle, orpoli(), 0.018, 0.0052, (0.052, 0, s * 0.020), (math.pi / 2, 0, 0), 32, 10)
    # le berceau : deux volutes et une tige
    tour(R, laiton(), [(0.048, 0), (0.040, 0.012), (0.014, 0.026), (0.011, 0.055), (0.017, 0.064), (0.009, 0.074)], 40, (0, 0, z))
    for s in (-1, 1):
        tube(R, orpoli(), [(0, 0.01, z + 0.060), (s * 0.085, 0.015, z + 0.085), (s * 0.135, 0.018, z + 0.160), (s * 0.165, 0.02, z + 0.215),
                           (s * 0.150, 0.02, z + 0.245), (s * 0.135, 0.02, z + 0.232)], [0.0095, 0.0032], 60, 10)
        tube(R, orpoli(), [(s * 0.07, 0.01, z + 0.080), (s * 0.105, 0.0, z + 0.058), (s * 0.092, 0.0, z + 0.040), (s * 0.078, 0.0, z + 0.052)],
             [0.0055, 0.002], 30, 8)
        tube(R, laiton(), [(0, 0.01, z + 0.07), (s * 0.032, 0.012, z + 0.105), (s * 0.028, 0.014, z + 0.135)], [0.0065, 0.003], 20, 8)
    rinceau(R, orpoli(), (0, -0.018, z + 0.046), 0.040)
    ondes = []
    m_on = X.voile('onde_rouge', (0.9, 0.05, 0.05), (1.0, 0.25, 0.20), 1.6, 0.35, 0.7)
    for i in range(2):
        o = tube(R, m_on, [surface(TAU * k / 72, 0, 1.0) for k in range(73)], 0.0028, 200, 6)
        o.location = (0, 0.03, cz)
        o['hors_cadre'] = True
        o.visible_shadow = False
        ondes.append(o)
    eclats = _eclats(R, 10, 0.022)
    coeur.parties = (pompe, roues, spiral, L, cle, m_fel, ondes, eclats, cz, rubis)
    return R


def coeur_action(R, n):
    pompe, roues, spiral, L, cle, m_fel, ondes, eclats, cz, rubis = coeur.parties
    # deux battements, il s'arrête ; la clé le remonte ; il repart en fanfare
    bats = [(0.06, 0.8), (0.24, 0.7), (0.62, 1.35), (0.76, 1.1), (0.90, 0.9)]

    def phase(t):
        return S.courbe(t, [(0.0, 0), (0.34, 0.9), (0.44, 1.0), (0.56, 1.0), (1.0, 3.0)])

    def maj(t):
        k, lum = 0.0, 0.0
        for b, f in bats:
            for d, g_ in ((0.0, 1.0), (0.055, 0.6)):
                u = ((t - b - d) % 1.0) / 0.07
                if u < 1:
                    k += f * g_ * math.sin(math.pi * u)
        arret = S.courbe(t, [(0.34, 0), (0.44, 1), (0.58, 1), (0.62, 0)])
        s = 1 + 0.085 * k
        pompe.scale = (s, s * 1.05, s)
        pompe.rotation_euler = (0, -0.05 * arret, 0.20 * math.sin(TAU * t))
        pompe.location.z = cz - 0.006 * arret
        for e, v in roues:
            e.rotation_euler.y = TAU / 4 * phase(t) * v
        spiral.rotation_euler.y = 2.4 * math.sin(TAU * 8 * t) * (1 - arret)
        cle.rotation_euler.x = TAU * 2 * S.courbe(t, [(0.44, 0), (0.58, 1)])
        L.energy = 0.9 * (1 - 0.9 * arret) + 1.8 * k
        force_lueur(m_fel, 0.7 * (1 - 0.8 * arret) + 1.4 * k)
        rubis.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0.05 * (1 - arret) + 0.10 * k
        for i, o in enumerate(ondes):
            u = (t - 0.62 - i * 0.14) / 0.20
            montrer(o, 0 < u < 1)
            u = min(1, max(0, u))
            o.scale = [1.05 + 0.40 * u] * 3
        _jaillir(eclats, (0, -0.05, cz), t, 0.62, 0.18, 0.17)
    return maj


# ================================================================ l'œuf d'argent

def oeuf():
    R = O._racine('oeuf-mecanique')
    z = _socle(R, 0.13, 0.036, 'noyer')
    argent = mat('argent_poli', (0.80, 0.80, 0.86), 0.17, 1.0)
    # coquetier
    tour(R, orpoli(), [(0.075, 0), (0.070, 0.012), (0.030, 0.026), (0.018, 0.050), (0.028, 0.064), (0.020, 0.075), (0.040, 0.088),
                       (0.078, 0.108), (0.092, 0.135), (0.086, 0.137), (0.070, 0.112), (0.001, 0.100)], 72, (0, 0, z))
    tore(R, orpoli(), 0.091, 0.0048, (0, 0, z + 0.135))
    for i in range(16):
        a = TAU * i / 16
        boule(R, email('saphir', (0.01, 0.06, 0.38), 0.03), 0.0070, (0.083 * math.cos(a), 0.083 * math.sin(a), z + 0.117), seg=14, ann=10)
    z0 = z + 0.100
    H, Rm = 0.275, 0.108

    def prof(v):
        """v de 0 (bas) à 1 (pointe) : rayon, hauteur."""
        a = math.pi * v
        h = (1 - math.cos(a)) / 2
        return Rm * math.sin(a) * (1.0 - 0.20 * (h - 0.4)), z0 + H * h
    m_email = email('oeuf_bleu', (0.006, 0.035, 0.20), 0.06)
    petales = []
    coupe = 0.40
    # bas fixe
    X.grille(R, 72, 10, lambda u, v: (prof(v * coupe)[0] * math.cos(TAU * u), prof(v * coupe)[0] * math.sin(TAU * u), prof(v * coupe)[1]), argent, 'fond', True)
    rc, hc = prof(coupe)
    tore(R, orpoli(), rc, 0.0045, (0, 0, hc), seg=96)
    for k in range(6):
        a0 = TAU * k / 6 - math.pi / 2 - TAU / 12
        am = a0 + TAU / 12
        piv = _vide(R, (rc * math.cos(am), rc * math.sin(am), hc), 'petale_o')
        piv.rotation_euler.z = am + math.pi / 2          # axe local x = tangente
        inv = Matrix.Rotation(-(am + math.pi / 2), 4, 'Z') @ Matrix.Translation(-piv.location)

        def pt(u, v, ec=1.0, a0=a0, inv=inv):
            pointe = 1.0 if v < 0.999 else 0.0
            r, h = prof(coupe + (1 - coupe) * v)
            a = a0 + TAU / 6 * u
            return inv @ Vector((r * ec * math.cos(a), r * ec * math.sin(a), h))
        X.grille(piv, 16, 24, pt, argent, 'dehors')
        X.grille(piv, 16, 24, lambda u, v, pt=pt: pt(u, v, 0.95), m_email if k % 2 else orpoli(), 'dedans')
        for u in (0.0, 1.0):
            tube(piv, orpoli(), [pt(u, j / 12, 0.995) for j in range(13)], [0.0040, 0.0018], 30, 8)
        tube(piv, orpoli(), [pt(j / 12, 0, 0.995) for j in range(13)], 0.0032, 20, 8)
        # ciselures : volutes et cabochon
        for cu, cv, tt in ((0.5, 0.24, 0.17), (0.5, 0.60, 0.11)):
            for s in (-1, 1):
                tube(piv, orpoli(), [pt(cu + s * x * tt / 0.17 * 0.38, cv + h * tt, 1.018) for x, h in
                                     ((0.06, -0.5), (0.55, -0.15), (1.0, -0.35), (1.0, -0.75), (0.65, -0.70), (0.70, -0.48))], [0.0020, 0.0008], 26, 6)
        boule(piv, email('saphir', (0.01, 0.06, 0.38), 0.03), 0.0095, pt(0.5, 0.34, 1.02), seg=18, ann=12)
        tore(piv, orpoli(), 0.0105, 0.0022, pt(0.5, 0.34, 1.02), (pt(0.5, 0.34, 1.5) - pt(0.5, 0.34)).to_track_quat('Z', 'Y').to_euler(), 32, 6)
        boule(piv, orpoli(), 0.0048, pt(0.5, 0.80, 1.02), seg=10, ann=8)
        petales.append((k, piv))
    # l'oisillon de laiton sur son ressort
    ress = X.ruban(R, vieux(), 120, 8, 'ressort')
    oisil = _vide(R, nom='oisillon')
    or_ = mat('or_duvet', (0.90, 0.48, 0.07), 0.30, 1.0)
    boule(oisil, or_, 0.046, (0, 0, 0), (1, 0.95, 0.95), 40, 28)
    g = random.Random(3)
    for i in range(90):
        u, v_ = (i + 0.5) / 90, i * 2.39996
        d = Vector((math.sqrt(1 - (1 - 2 * u) ** 2) * math.cos(v_), math.sqrt(1 - (1 - 2 * u) ** 2) * math.sin(v_), 1 - 2 * u))
        o = boule(oisil, laiton() if i % 3 else orpoli(), 0.011, d * 0.043, (1, 1, 0.34), 10, 8)
        o.rotation_euler = (d + Vector((0, 0, -0.5))).to_track_quat('Z', 'Y').to_euler()
    tete = _vide(oisil, (0, -0.006, 0.058), 'tete_o')
    boule(tete, or_, 0.037, (0, 0, 0), seg=40, ann=28)
    yeux = []
    for s in (-1, 1):
        oe, pr = _oeil(tete, (s * 0.0165, -0.030, 0.008), 0.0115, (0.002, 0.02, 0.08))
        tore(oe, vieux(), 0.0125, 0.0022, (0, -0.002, 0), (math.pi / 2, 0, 0), 32, 8)
        yeux.append(oe)
    becs = []
    for s, l in ((1, 0.030), (-1, 0.022)):
        b = _vide(tete, (0, -0.034, -0.008), 'bec')
        tour(b, email('bec_corail', (0.80, 0.16, 0.02)), [(0.012, 0), (0.008, l * 0.5), (0.0004, l)], 24, (0, 0, s * 0.003), (math.pi / 2, 0, 0), (1, 0.5, 1))
        becs.append((s, b))
    for dx, h in ((0, 0.030), (-0.009, 0.022), (0.010, 0.024)):
        tube(tete, orpoli(), [(dx * 0.3, 0, 0.032), (dx, -0.004, 0.032 + h * 0.7), (dx * 2, 0.006, 0.032 + h)], [0.0022, 0.0006], 10, 6)
    # chapeau : un éclat de coquille d'argent
    chapeau = _vide(tete, (0.006, 0.004, 0.030), 'calotte')
    X.grille(chapeau, 48, 8, lambda u, v: (0.030 * math.cos(v * 1.5) * math.cos(TAU * u), 0.030 * math.cos(v * 1.5) * math.sin(TAU * u),
                                           0.022 * math.sin(v * 1.5) - (1 - v) ** 3 * (0.008 if int(u * 24) % 4 < 2 else -0.003)), argent, 'eclat', True)
    ailes = []
    for s in (-1, 1):
        a = _vide(oisil, (s * 0.040, 0, 0.008), 'aile_o')
        for i in range(4):
            ang = math.radians(20 - i * 24)
            l = 0.050 - i * 0.006
            c = [(0, -0.008), (l * 0.6, -0.010), (l, 0), (l * 0.6, 0.009), (0, 0.007)]
            plaque(a, orpoli() if i % 2 else laiton(), [(s * (x * math.cos(ang) - y * math.sin(ang)), x * math.sin(ang) + y * math.cos(ang)) for x, y in c],
                   0.004, (0, -i * 0.002, 0))
        ailes.append((s, a))
    L = bpy.data.lights.new('oeuf_l', 'POINT')
    L.energy, L.color, L.shadow_soft_size = 0.5, (1.0, 0.62, 0.25), 0.02
    lo = bpy.data.objects.new('oeuf_l', L)
    bpy.context.scene.collection.objects.link(lo)
    lo.parent, lo.location = R, (0, -0.09, z0 + 0.25)
    lo.visible_camera = lo.visible_glossy = False
    eclats = _eclats(R, 10, 0.022)
    oeuf.parties = (petales, ress, oisil, tete, yeux, becs, ailes, chapeau, L, eclats, z0)
    return R


def oeuf_action(R, n):
    petales, ress, oisil, tete, yeux, becs, ailes, chapeau, L, eclats, z0 = oeuf.parties

    def maj(t):
        for k, piv in petales:
            d = ((k + 1) % 6) * 0.014
            o = S.courbe(t, [(0.04 + d, 0), (0.24 + d, 1.07), (0.30 + d, 1.0), (0.78, 1.0), (0.92, 0)])
            piv.rotation_euler.x = 1.42 * o                # bascule vers l'extérieur
        monte = S.courbe(t, [(0.16, 0), (0.34, 1.14), (0.40, 0.90), (0.45, 1.02), (0.50, 1.0), (0.70, 1.0), (0.80, 0)])
        zc = z0 + 0.080 + 0.140 * monte
        oisil.scale = [1.0 + 0.32 * min(1.0, monte)] * 3
        oisil.location = (0, 0, zc)
        oisil.rotation_euler = (0, 0.07 * math.sin(TAU * 4 * t), 0)
        pts = [Vector((0.022 * math.cos(TAU * 7 * i / 119), 0.022 * math.sin(TAU * 7 * i / 119), z0 + (zc - 0.048 - z0) * i / 119)) for i in range(120)]
        X.couler(ress, pts, [0.0038] * 120, 8)
        chante = S.courbe(t, [(0.44, 0), (0.47, 1), (0.68, 1), (0.71, 0)])
        bec = chante * abs(math.sin(TAU * 7 * t))
        for s, b in becs:
            b.rotation_euler.x = -s * 0.42 * bec
        tete.rotation_euler = (-0.18 * chante, 0.28 * math.sin(TAU * 2.5 * t) * chante, 0.45 * math.sin(TAU * 2 * t))
        for s, a in ailes:
            a.rotation_euler.y = -s * (0.55 * math.sin(TAU * 8 * t) * chante + 0.15)
        cligne = 1 - 0.9 * S.courbe(t, [(0.54, 0), (0.56, 1), (0.58, 0)])
        for oe in yeux:
            oe.scale.z = cligne
        # le petit chapeau de coquille saute et retombe de travers
        u = S.courbe(t, [(0.34, 0), (0.41, 1), (0.48, 0)])
        chapeau.location = (0.006, 0.004, 0.030 + 0.035 * u)
        chapeau.rotation_euler = (0, 0.25 + 0.5 * u, 0)
        L.energy = 0.15 + 0.55 * monte
        _jaillir(eclats, (0, -0.05, z0 + 0.25), t, 0.26, 0.20, 0.15)
    return maj


# ================================================================ la main qui joue seule

def _piece(par, sorte, m, h=1.25):
    e = _vide(par, nom='piece')
    base = [(0.016, 0), (0.017, 0.005), (0.012, 0.009), (0.0135, 0.012)]
    if sorte == 'pion':
        prof = base + [(0.007, 0.022), (0.006, 0.032), (0.011, 0.035), (0.005, 0.038), (0.010, 0.045), (0.009, 0.052), (0.001, 0.056)]
    elif sorte == 'tour':
        prof = base + [(0.009, 0.022), (0.008, 0.048), (0.013, 0.051), (0.013, 0.064), (0.009, 0.064), (0.009, 0.058), (0.001, 0.058)]
    else:
        prof = base + [(0.008, 0.026), (0.0065, 0.060), (0.013, 0.063), (0.007, 0.068), (0.012, 0.082), (0.004, 0.088), (0.001, 0.090)]
    tour(e, m, [(r, z * h) for r, z in prof], 32)
    tore(e, orpoli(), 0.0135, 0.0018, (0, 0, 0.011 * h), seg=32, cotes=6)
    if sorte == 'roi':
        boite(e, orpoli(), (0.004, 0.004, 0.020), (0, 0, 0.098 * h), 0.001)
        boite(e, orpoli(), (0.014, 0.004, 0.004), (0, 0, 0.100 * h), 0.001)
    return e


def echecs():
    R = O._racine('main-echecs')
    c = 0.047
    N = 6
    L_ = N * c
    zt = 0.052
    boite(R, bois('acajou'), (L_ + 0.052, L_ + 0.052, 0.036), (0, 0, 0.030), 0.006)
    boite(R, bois('noyer'), (L_ + 0.030, L_ + 0.030, 0.008), (0, 0, 0.049), 0.002)
    clair = mat('case_claire', (0.62, 0.38, 0.17), 0.18, 0.0, Coat_Weight=0.8)
    sombre = mat('case_sombre', (0.045, 0.014, 0.008), 0.14, 0.0, Coat_Weight=0.8)

    def case(i, j):
        return Vector(((i - (N - 1) / 2) * c, (j - (N - 1) / 2) * c, zt + 0.004))
    for i in range(N):
        for j in range(N):
            p = case(i, j)
            boite(R, clair if (i + j) % 2 else sombre, (c * 0.985, c * 0.985, 0.005), (p.x, p.y, zt), 0.0008)
    e = (L_ + 0.016) / 2
    tube(R, orpoli(), [(-e, -e, zt + 0.002), (e, -e, zt + 0.002), (e, e, zt + 0.002), (-e, e, zt + 0.002), (-e, -e, zt + 0.002)][:2], 0.0030, 2, 8)
    for a, b in (((-e, -e), (e, -e)), ((e, -e), (e, e)), ((e, e), (-e, e)), ((-e, e), (-e, -e))):
        tube(R, orpoli(), [(*a, zt + 0.002), (*b, zt + 0.002)], 0.0030, 2, 8)
    for sx in (-1, 1):
        for sy in (-1, 1):
            boule(R, orpoli(), 0.020, (sx * e, sy * e, 0.014), (1, 1, 0.75), 24, 16)
            boule(R, orpoli(), 0.008, (sx * e, sy * e, zt + 0.005), seg=16, ann=10)
    for x in (-0.09, 0, 0.09):
        rinceau(R, orpoli(), (x, -(L_ + 0.052) / 2 - 0.003, 0.030), 0.030)
    blanc = _ivoire()
    noir = mat('ebene', (0.010, 0.006, 0.012), 0.12, 0.0, Coat_Weight=1.0)
    pions = {}
    for nom, sorte, m, i, j in (('joue', 'pion', blanc, 2, 1), ('b1', 'pion', blanc, 0, 1), ('b2', 'tour', blanc, 0, 0), ('b3', 'pion', blanc, 4, 1),
                                ('b4', 'roi', blanc, 3, 0), ('n1', 'pion', noir, 1, 4), ('roi', 'roi', noir, 4, 4), ('n2', 'tour', noir, 0, 5),
                                ('n3', 'pion', noir, 5, 3), ('n4', 'pion', noir, 2, 4)):
        p = _piece(R, sorte, m)
        p.location = case(i, j)
        pions[nom] = p
    # la main : origine au bout du pouce et de l'index (la pince)
    main = _vide(R, nom='main')
    peau = bois('miel')
    j_ = laiton()

    def phalanges(par, pts, rayons):
        pts = [Vector(p) for p in pts]
        for a, b, r0, r1 in zip(pts, pts[1:], rayons, rayons[1:]):
            d = b - a
            tube(par, peau, [a + d * 0.12, a + d * 0.5, a + d * 0.90], [r0, (r0 + r1) / 2 * 0.90, r1], 12, 16)
            boule(par, peau, r0, a + d * 0.12, seg=16, ann=10)
            boule(par, peau, r1, a + d * 0.90, seg=16, ann=10)
        for p, r in zip(pts[1:-1], rayons[1:-1]):
            boule(par, j_, r * 0.86, p, seg=18, ann=12)
        boule(par, peau, rayons[-1], pts[-1], (1, 1, 1), 14, 10)
    paume_c = Vector((0.062, 0.004, 0.100))
    # pouce et index pincent l'origine
    phalanges(main, [(0.062, -0.022, 0.078), (0.030, -0.028, 0.050), (0.012, -0.019, 0.020), (0.003, -0.007, 0.001)], [0.016, 0.013, 0.011, 0.008])
    phalanges(main, [(0.050, 0.004, 0.108), (0.016, 0.006, 0.086), (0.002, 0.010, 0.046), (0.000, 0.008, 0.002)], [0.0145, 0.012, 0.010, 0.008])
    doigts = []
    for k, (dy, l) in enumerate(((0.030, 1.0), (0.056, 0.92), (0.080, 0.74))):
        d = _vide(main, (0.056 + k * 0.008, dy - 0.006, 0.108 - k * 0.006), 'doigt')
        phalanges(d, [(0, 0, 0), (-0.040 * l, 0.004, -0.006), (-0.062 * l, 0.006, -0.040 * l), (-0.066 * l, 0.006, -0.076 * l)],
                  [0.0135, 0.0115, 0.0100, 0.0078])
        doigts.append(d)
    o = boule(main, peau, 0.040, paume_c + Vector((0.010, 0.024, -0.004)), (1.15, 1.35, 0.72), 40, 28)
    o.rotation_euler.y = 0.35
    boule(main, j_, 0.022, paume_c + Vector((0.052, 0.024, 0.012)), seg=24, ann=16)
    av = [paume_c + Vector((0.065, 0.024, 0.018)), paume_c + Vector((0.115, 0.030, 0.052)), paume_c + Vector((0.165, 0.036, 0.075))]
    tube(main, peau, av, [0.021, 0.028], 20, 18)
    dirb = (av[-1] - av[0]).normalized()
    q = dirb.to_track_quat('Z', 'Y').to_euler()
    manche = _velours('manche', (0.10, 0.008, 0.030))
    o = tour(main, manche, [(0.032, 0), (0.038, 0.02), (0.044, 0.085), (0.001, 0.086)], 40, paume_c + Vector((0.150, 0.034, 0.068)), q)
    for k, (dz, r) in enumerate(((0.002, 0.033), (0.016, 0.037))):
        tore(main, orpoli(), r, 0.0038, paume_c + Vector((0.150, 0.034, 0.068)) + dirb * dz, q, 48, 8)
    dentelle = _ivoire()
    for i in range(18):
        a = TAU * i / 18
        u, w = dirb.orthogonal().normalized(), dirb.cross(dirb.orthogonal()).normalized()
        boule(main, dentelle, 0.0085, paume_c + Vector((0.148, 0.034, 0.066)) - dirb * 0.006 + (u * math.cos(a) + w * math.sin(a)) * 0.031, seg=10, ann=8)
    eclats = _eclats(R, 7, 0.017)
    echecs.parties = (main, doigts, pions, case, eclats)
    return R


def echecs_action(R, n):
    main, doigts, pions, case, eclats = echecs.parties
    depart, arrivee = case(2, 1), case(2, 3)
    prise = Vector((0, 0, 0.058))

    def maj(t):
        repos = depart + Vector((0.085, -0.02, 0.140))
        leve = Vector((0, 0, 0.125))
        cles = [(0.0, repos), (0.12, depart + prise + leve * 0.7), (0.20, depart + prise), (0.25, depart + prise), (0.33, depart + prise + leve),
                (0.46, arrivee + prise + leve), (0.53, arrivee + prise), (0.58, arrivee + prise), (0.70, repos), (1.0, repos)]
        p = cles[-1][1]
        for (a, x), (b, y) in zip(cles, cles[1:]):
            if a <= t <= b:
                p = x.lerp(y, S.lisse(a, b, t))
                break
        main.location = p
        main.rotation_euler = (0, -0.06 * S.courbe(t, [(0.58, 0), (0.66, 1), (0.95, 1), (1.0, 0)]), 0)
        # le pion : suit la pince, puis revient à sa place à la toute fin (le roi se relève aussi)
        tenu = 0.22 <= t < 0.56
        if tenu:
            pos = p - prise
        elif t < 0.22:
            pos = depart
        elif t < 0.90:
            pos = arrivee
        else:
            u = S.lisse(0.90, 0.99, t)
            pos = arrivee.lerp(depart, u) + Vector((0, 0, 0.05 * math.sin(math.pi * u)))
        pions['joue'].location = pos
        # les doigts tambourinent d'impatience
        for i, d in enumerate(doigts):
            tap = S.courbe(t, [(0.60, 0), (0.64, 1), (0.88, 1), (0.93, 0)])
            d.rotation_euler.y = -0.55 * tap * max(0.0, math.sin(TAU * (9 * t - i * 0.22)))
        # surprise : le roi noir s'évanouit de peur
        chute = S.courbe(t, [(0.62, 0), (0.64, -0.06), (0.67, 0.07), (0.70, -0.08), (0.80, 1.0), (0.84, 0.90), (0.88, 1.0), (0.92, 1.0), (0.99, 0)])
        r = pions['roi']
        p0 = case(4, 4)
        a = 1.50 * chute
        r.rotation_euler = (0, a, 0)
        r.location = p0 + Vector((0.016 * (1 - math.cos(a)) if a > 0 else 0, 0, 0.016 * abs(math.sin(a))))
        _jaillir(eclats, arrivee + Vector((0, 0, 0.03)), t, 0.54, 0.16, 0.055, -0.03)
    return maj


# ================================================================ l'escargot métronome

def escargot():
    R = O._racine('escargot-metronome')
    z = _socle(R, 0.17, 0.034, 'acajou')
    chair = mat('escargot_corps', (0.045, 0.30, 0.20), 0.16, 0.0, Coat_Weight=1.0, Coat_Roughness=0.04, Subsurface_Weight=0.3,
                Subsurface_Scale=0.02)
    ventre = email('ventre', (0.80, 0.52, 0.18))
    # corps : tête à gauche, queue à droite
    parts = [O._tube(None, chair, [Vector(p) for p in ((-0.105, 0, z + 0.135), (-0.115, 0, z + 0.075), (-0.085, 0, z + 0.030), (0.0, 0, z + 0.028),
                                                        (0.09, 0, z + 0.022), (0.165, 0, z + 0.010))], [0.028, 0.030, 0.036, 0.040, 0.028, 0.004], 60, 24),
             boule(None, chair, 0.044, (-0.108, 0, z + 0.145), (1, 0.95, 1), 32, 24)]
    arrondir(parts, 0.004, 5, chair, R)
    tube(R, ventre, [(-0.10, -0.033, z + 0.012), (-0.02, -0.040, z + 0.010), (0.08, -0.030, z + 0.008), (0.16, -0.004, z + 0.008)],
         [0.008, 0.009, 0.002], 40, 10)
    for i in range(10):
        x = -0.07 + i * 0.022
        boule(R, orpoli(), 0.0048 - i * 0.00025, (x, -0.040 + 0.0019 * max(0, i - 4), z + 0.030 - i * 0.0012), seg=10, ann=8)
    # tête
    for s in (-1, 1):
        boule(R, mat('joue', (0.75, 0.07, 0.05), 0.3, 0.0, Coat_Weight=0.6), 0.010, (-0.126 + s * 0.022, -0.036, z + 0.133), (1, 0.4, 0.8), 14, 10)
    bouche = tube(R, _noir(), [(-0.138, -0.040, z + 0.124), (-0.128, -0.044, z + 0.117), (-0.116, -0.043, z + 0.122)], 0.0022, 12, 8)
    tiges = []
    for s in (-1, 1):
        t_ = X.ruban(R, chair, 20, 12, 'tige')
        oe, pr = _oeil(R, (0, 0, 0), 0.023, (0.10, 0.03, 0.003))
        tore(oe, orpoli(), 0.0215, 0.0032, (0, 0.006, 0), (math.pi / 2, 0, 0), 40, 8)
        tiges.append((s, t_, oe, pr))
    # coquille : spirale de laiton et de nacre
    centre = Vector((0.045, 0.010, z + 0.135))
    nacre_ = nacre('coquille', (0.75, 0.55, 0.65), 400, 0.18, 0.6)
    nacre2 = nacre('coquille2', (0.45, 0.70, 0.75), 520, 0.18, 0.6)
    n, cotes = 220, 28
    tours_ = 2.75
    pts, rs = [], []
    for i in range(n):
        u = i / (n - 1)
        a = -math.pi * 0.62 - TAU * tours_ * u
        d = 0.075 * (1 - u) ** 1.15 + 0.004
        pts.append(centre + Vector((d * math.cos(a), -0.030 * u, d * math.sin(a))))
        rs.append(0.046 * (1 - u) ** 0.85 + 0.007)
    co = X.ruban(R, nacre_, n, cotes, 'coquille')
    X.couler(co, pts, rs, cotes)
    co.data.materials.append(nacre2)
    for k, p in enumerate(co.data.polygons):
        if (k // cotes // 7) % 2:
            p.material_index = 1
    reps = O._reperes(pts)
    for i in range(0, n - 8, 14):
        tg, a, b = reps[i]
        tube(R, orpoli(), [pts[i] + (a * math.cos(q) + b * math.sin(q)) * rs[i] * 1.03 for q in np.linspace(0, TAU, 33)], 0.0028 * (1 - i / n) + 0.001, 60, 8)
    tube(R, orpoli(), [pts[i] + Vector((0, -rs[i] * 1.02, 0)) for i in range(0, n, 3)], [0.0036, 0.0012], 160, 8)
    boule(R, email('rubis', (0.5, 0.005, 0.03), 0.03), 0.012, pts[-1] + Vector((0, -0.010, 0)), seg=20, ann=14)
    # le métronome, sur la coquille
    mz = centre.z + 0.100
    met = _vide(R, (0.050, -0.002, mz), 'metronome')
    boite(met, bois('noyer'), (0.082, 0.050, 0.014), (0, 0, 0.006), 0.003)
    boite(met, bois('acajou'), (0.070, 0.042, 0.125), (0, 0, 0.075), 0.004, (0, 0, 0), 0.36)
    plaque(met, _ivoire(), [(-0.014, 0.030), (0.014, 0.030), (0.007, 0.125), (-0.007, 0.125)], 0.003, (0, -0.0215, 0), ch=0)
    for k in range(10):
        plaque(met, fer(), [(-0.006, 0), (0.006, 0), (0.006, 0.0012), (-0.006, 0.0012)], 0.002, (0, -0.024, 0.042 + k * 0.008), ch=0)
    boule(met, orpoli(), 0.011, (0, 0, 0.142), seg=20, ann=14)
    tore(met, orpoli(), 0.007, 0.0022, (0, 0, 0.150), (math.pi / 2, 0, 0), 24, 6)
    aig = _vide(met, (0, -0.030, 0.022), 'tige_m')
    tube(aig, orpoli(), [(0, 0, -0.005), (0, 0, 0.185)], 0.0044, 2, 10)
    tour(aig, laiton(), [(0.008, -0.011), (0.017, 0.010), (0.008, 0.011)], 4, (0, 0, 0.142), (0, 0, math.pi / 4), (1, 0.6, 1), angle=20)
    boule(aig, email('rubis', (0.5, 0.005, 0.03), 0.03), 0.0145, (0, 0, 0.190), seg=20, ann=14)
    boule(met, orpoli(), 0.010, (0, -0.032, 0.022), (1, 0.6, 1), 18, 12)
    m_n = X.degrade('note_chaude', [(0, (1.0, 0.62, 0.12)), (1, (0.75, 0.20, 0.01))], 0.04, 1.4)
    notes = [note(R, m_n, 0.030) for _ in range(4)]
    eclats = _eclats(R, 7, 0.018)
    escargot.parties = (tiges, aig, notes, eclats, z, mz, bouche)
    return R


def escargot_action(R, n):
    tiges, aig, notes, eclats, z, mz, bouche = escargot.parties

    def maj(t):
        bat = math.cos(TAU * 3 * t)
        aig.rotation_euler.y = 0.70 * bat
        # le coup : à 0.55 la tige assomme l'œil gauche, qui rentre puis ressort
        choc = S.courbe(t, [(0.60, 0), (0.63, 1), (0.78, 1), (0.88, -0.15), (0.94, 0)])
        for s, ruban_, oe, pr in tiges:
            retard = math.cos(TAU * (3 * t - 0.22))            # toujours un temps derrière
            base = Vector((-0.108 + s * 0.022, -0.006, z + 0.178))
            bout = Vector((-0.112 + s * 0.044 + 0.028 * retard, -0.022, z + 0.272 + 0.006 * math.cos(TAU * 6 * t)))
            if s > 0:
                bout = bout.lerp(base + Vector((0.004, -0.016, 0.018)), max(-0.2, choc))
            mi = base.lerp(bout, 0.5) + Vector((s * 0.010 - 0.012 * retard, 0, 0.004))
            pts = [base * (1 - u) ** 2 + mi * 2 * u * (1 - u) + bout * u * u for u in (i / 19 for i in range(20))]
            X.couler(ruban_, pts, [0.015 - 0.007 * math.sin(math.pi * i / 19 * 0.9) for i in range(20)], 12)
            oe.location = bout + Vector((0, -0.004, 0.008))
            oe.scale = (1, 1, 1 - 0.75 * max(0, choc) * (s > 0))
            pr.location = (0.007 * retard + (0.006 * (s < 0) * choc), 0, -0.002 * choc)
        for i, o in enumerate(notes):
            u = (t * 3 - i * 0.5) % 2.0 / 2.0
            montrer(o, u < 0.75 and not 0.60 < t < 0.86)
            o.location = (0.125 + 0.05 * math.sin(TAU * u + i * 2) + 0.01 * i, -0.03, mz - 0.01 + 0.17 * u)
            o.scale = [max(0.05, math.sin(math.pi * min(1, u / 0.75))) ** 0.5] * 3
        _jaillir(eclats, (-0.085, -0.05, z + 0.205), t, 0.62, 0.20, 0.055)
    return maj


# ================================================================ la montre qui s'envole

def montre():
    R = O._racine('papillon-montre')
    z = _socle(R, 0.115, 0.03, 'noyer')
    velours = _velours('ecrin', (0.012, 0.015, 0.14))
    tour(R, bois('acajou'), [(0.095, 0), (0.104, 0.012), (0.104, 0.040), (0.090, 0.046), (0.078, 0.040), (0.001, 0.040)], 72, (0, 0, z))
    tour(R, velours, [(0.082, 0.038), (0.074, 0.052), (0.040, 0.050), (0.001, 0.046)], 72, (0, 0, z), fond=False)
    tore(R, orpoli(), 0.104, 0.004, (0, 0, z + 0.026), seg=96)
    tore(R, orpoli(), 0.084, 0.0035, (0, 0, z + 0.046), seg=96)
    zn = z + 0.052
    montre_ = _vide(R, nom='montre')
    r = 0.080
    tour(montre_, orpoli(), [(0.001, -0.016), (r * 0.7, -0.015), (r, -0.005), (r * 1.02, 0.008), (r * 0.9, 0.014), (0.001, 0.014)], 96, rot=(math.pi / 2, 0, 0))
    disque(montre_, peinture('cadran_montre', 'cadran-nuit.png', (0.005, 0.012, 0.09), 0.08, 0.06, 1.0), r * 0.84, (0, -0.0165, 0))
    lunette(montre_, orpoli(), r * 0.85, (0, -0.017, 0), 0.0085, grains=30)
    ha = aiguille(montre_, orpoli(), r * 0.46, 0.012, (0, -0.022, 0))
    ma = aiguille(montre_, orpoli(), r * 0.70, 0.009, (0, -0.026, 0))
    tube(montre_, orpoli(), [(0, 0, r), (0, 0, r + 0.022)], 0.008, 2, 14)
    tour(montre_, orpoli(), [(0.009, 0), (0.0145, 0.004), (0.0145, 0.014), (0.009, 0.018), (0.001, 0.018)], 40, (0, 0, r + 0.018),
         module=lambda t, i: 1.0 + (0.08 * math.cos(t * 22) if 0 < i < 3 else 0))
    tore(montre_, orpoli(), 0.018, 0.0038, (0, 0, r + 0.046), (math.pi / 2, 0, 0), 40, 10)
    # antennes
    for s in (-1, 1):
        tube(montre_, orpoli(), [(s * 0.012, 0, r + 0.016), (s * 0.032, -0.004, r + 0.065), (s * 0.068, -0.006, r + 0.082), (s * 0.078, -0.006, r + 0.068),
                                 (s * 0.066, -0.006, r + 0.062)], [0.0030, 0.0014], 40, 8)
        boule(montre_, email('perle_rouge', (0.45, 0.004, 0.02), 0.03), 0.0055, (s * 0.066, -0.006, r + 0.062), seg=14, ann=10)
    # ailes en vitrail : membrane colorée et filets d'or
    def vitrail(nom, c1, c2):
        return mat('aile_' + nom, c1, 0.10, 0.0, 0.42, c2, Transmission_Weight=0.65, IOR=1.1, Coat_Weight=1.0)
    turq = vitrail('turq', (0.03, 0.55, 0.62), (0.0, 0.20, 0.30))
    viol = vitrail('viol', (0.35, 0.10, 0.75), (0.12, 0.01, 0.35))
    ambr = vitrail('ambr', (1.0, 0.45, 0.04), (0.55, 0.13, 0.0))
    rose = vitrail('rose', (0.90, 0.08, 0.30), (0.40, 0.0, 0.10))
    ailes = []
    for s in (-1, 1):
        a = _vide(montre_, (s * r * 0.55, 0.008, 0.004), 'aile_p')
        for bord, mats in (([(0, 0.012), (0.035, 0.085), (0.105, 0.150), (0.170, 0.160), (0.182, 0.115), (0.150, 0.055), (0.085, 0.012), (0, -0.004)], (turq, viol)),
                           ([(0, -0.012), (0.070, -0.012), (0.125, -0.035), (0.125, -0.085), (0.095, -0.110), (0.080, -0.135), (0.058, -0.112), (0.022, -0.075), (0, -0.026)], (ambr, rose))):
            lis = O._catmull([Vector((s * x, 0, h)) for x, h in bord], 90)
            plaque(a, mats[0], [(p.x, p.z) for p in lis[::2]], 0.0030, ch=0)
            centre = sum(lis, Vector()) / len(lis)
            inte = [centre.lerp(p, 0.56) for p in lis[::2]]
            plaque(a, mats[1], [(p.x, p.z) for p in inte], 0.0030, (0, -0.0022, 0), ch=0)
            tube(a, orpoli(), lis, 0.0040, 120, 8)
            tube(a, orpoli(), inte + inte[:1], 0.0018, 120, 6)
            base = lis[0]
            for i in range(8, 82, 11):
                mi = base.lerp(lis[i], 0.5) + Vector((0, -0.005, 0.006))
                tube(a, orpoli(), [base + Vector((0, -0.005, 0)), mi, lis[i] + Vector((0, -0.002, 0))], [0.0024, 0.0012], 16, 6)
                boule(a, orpoli(), 0.0045, centre.lerp(lis[i], 0.80) + Vector((0, -0.004, 0)), seg=10, ann=8)
        ailes.append((s, a))
    # la chaîne
    maillons = [tore(R, orpoli(), 0.0072, 0.0019, seg=16, cotes=6) for _ in range(34)]
    m_p = lueur('poudre_ailes', (1.0, 0.45, 0.05), 2.4)
    poudre = _gouttes(R, m_p, 60, 0.0018, 4)
    eclats = _eclats(R, 8, 0.020)
    montre.parties = (montre_, ha, ma, ailes, maillons, poudre, eclats, zn, r, z)
    return R


def montre_action(R, n):
    montre_, ha, ma, ailes, maillons, poudre, eclats, zn, r, z = montre.parties

    def lieu(t):
        vol = S.courbe(t, [(0.14, 0), (0.36, 1.08), (0.44, 1.0), (0.74, 1.0), (0.93, 0)])
        bat = math.sin(TAU * 6 * t)
        x = 0.060 * math.sin(TAU * (t - 0.2) * 1.6) * vol
        h = zn + r * 0.55 + vol * (0.185 - 0.014 * bat)
        return vol, Vector((x, -0.004, h))

    def maj(t):
        vol, p = lieu(t)
        montre_.location = p
        # couchée dans son écrin, elle se redresse en prenant l'air
        montre_.rotation_euler = (-0.55 * (1 - min(1, vol * 1.6)), 0.20 * math.cos(TAU * (t - 0.2) * 1.6) * vol, 0.25 * math.sin(TAU * t) * vol)
        ouvre = S.courbe(t, [(0.04, 0), (0.18, 1), (0.88, 1), (0.98, 0)])
        bat = math.sin(TAU * 6 * t)
        for s, a in ailes:
            a.rotation_euler.z = s * (1.45 * (1 - ouvre) + ouvre * (0.15 + 0.75 * bat * min(1, vol + 0.25)))
            k = 0.30 + 0.70 * ouvre
            a.scale = (k, k, k)
        ma.rotation_euler.y = math.radians(55) + TAU * 3 * S.lisse(0.14, 0.93, t)
        ha.rotation_euler.y = math.radians(-55) + TAU / 4 * S.lisse(0.14, 0.93, t)
        # chaîne : de l'écrin à la couronne basse de la montre
        a_ = p + montre_.rotation_euler.to_matrix() @ Vector((0, 0.005, -r * 1.0))
        b_ = Vector((0.080, -0.052, z + 0.046))
        mou = Vector(((a_.x + b_.x) / 2 + 0.055, -0.085, max(z + 0.052, min(a_.z, b_.z) - 0.055 * (1 - vol * 0.7))))
        pts = [a_ * (1 - u) ** 2 + mou * 2 * u * (1 - u) + b_ * u * u for u in (i / 33 for i in range(34))]
        for i, o in enumerate(maillons):
            d = (pts[min(i + 1, 33)] - pts[max(i - 1, 0)]).normalized()
            q = d.to_track_quat('X', 'Z')
            o.location = pts[i]
            e = q.to_euler()
            e.rotate_axis('X', math.pi / 2 * (i % 2))
            o.rotation_euler = e
        for i, (o, ph, dx, dy) in enumerate(poudre):
            u = (ph + t * 3) % 1.0
            _, q = lieu((t - u * 0.10) % 1.0)
            montrer(o, vol > 0.35 and u < 0.9)
            o.location = q + Vector((dx * (0.05 + 0.09 * u), dy * 0.04, -0.03 - 0.06 * u * u))
            o.scale = [max(0.1, 1 - u)] * 3
        _jaillir(eclats, (0, -0.05, zn + 0.08), t, 0.14, 0.18, 0.125)
    return maj


# ================================================================ le scaphandrier du bocal

def bocal():
    R = O._racine('scaphandre-bocal')
    z = _socle(R, 0.16, 0.038, 'noyer')
    tour(R, laiton(), [(0.150, 0), (0.152, 0.012), (0.138, 0.022), (0.001, 0.022)], 72, (0, 0, z))
    z0 = z + 0.022
    rb = 0.135
    zeau = z0 + 0.300
    verre_ = mat('bocal_verre', (0.90, 0.97, 1.0), 0.0, 0.0, Transmission_Weight=1.0, IOR=1.04, Coat_Weight=1.0, Coat_Roughness=0.01)
    v = tour(R, verre_, [(rb * 0.93, 0), (rb, 0.025), (rb, 0.280), (rb * 0.96, 0.320), (rb * 0.78, 0.355), (rb * 0.74, 0.385)], 96, (0, 0, z0), fond=False, angle=70)
    v.visible_shadow = False
    tore(R, orpoli(), rb * 0.75, 0.0075, (0, 0, z0 + 0.385), seg=96)
    tore(R, orpoli(), rb * 0.76, 0.0035, (0, 0, z0 + 0.366), seg=96)
    tore(R, orpoli(), rb * 0.96, 0.005, (0, 0, z0 + 0.012), seg=96)
    # eau : voile turquoise léger et surface qui ondule
    eau = X.voile('eau', (0.005, 0.09, 0.13), (0.02, 0.33, 0.38), 0.75, 0.10, 0.52)
    o = tour(R, eau, [(0.001, 0.006), (rb * 0.955, 0.012), (rb * 0.975, 0.030), (rb * 0.975, zeau - z0)], 72, (0, 0, z0), fond=False, angle=60)
    o.visible_shadow = False
    surf_m = mat('surface_eau', (0.35, 0.80, 0.85), 0.02, 0.0, 0.04, (0.1, 0.5, 0.6), Transmission_Weight=1.0, IOR=1.03, Coat_Weight=1.0)
    surf = X.ruban(R, surf_m, 10, 72, 'surface')
    surf.visible_shadow = False
    menisque = X.ruban(R, lueur('menisque', (0.20, 0.70, 0.80), 0.8), 73, 6, 'menisque')
    # fond : sable, galets, algues, coffre
    sable = mat('sable_fond', (0.55, 0.32, 0.10), 0.8)
    tour(R, sable, [(rb * 0.93, 0.004), (rb * 0.8, 0.022), (rb * 0.4, 0.030), (0.001, 0.034)], 64, (0, 0, z0))
    g = random.Random(7)
    for i in range(70):
        a, d = g.uniform(0, TAU), math.sqrt(g.random()) * rb * 0.84
        c = g.choice((email('galet_a', (0.30, 0.06, 0.03)), email('galet_b', (0.04, 0.16, 0.20)), _ivoire(), orpoli()))
        boule(R, c, g.uniform(0.004, 0.011), (d * math.cos(a), d * math.sin(a), z0 + 0.030 - 0.008 * d / rb), (1, 1, 0.65), 12, 8)
    algues = []
    for k, (x, y, h, c) in enumerate(((-0.090, 0.030, 0.155, (0.015, 0.28, 0.05)), (-0.070, 0.055, 0.110, (0.10, 0.35, 0.02)),
                                      (0.092, 0.035, 0.120, (0.015, 0.28, 0.05)), (-0.098, -0.015, 0.075, (0.55, 0.04, 0.08)),
                                      (0.060, 0.080, 0.180, (0.01, 0.20, 0.12)))):
        a = X.ruban(R, mat('algue%d' % k, c, 0.35, 0.0, 0.12, c), 24, 8, 'algue')
        algues.append((a, Vector((x, y, z0 + 0.02)), h, k))
    coffre = _vide(R, (0.056, -0.035, z0 + 0.046), 'coffre')
    coffre.rotation_euler.z = -0.35
    boite(coffre, bois('acajou'), (0.068, 0.044, 0.034), (0, 0, 0), 0.003)
    for x in (-0.024, 0.024):
        boite(coffre, laiton(), (0.007, 0.047, 0.037), (x, 0, 0), 0.001)
    couv = _vide(coffre, (0, 0.022, 0.017), 'couvercle')
    X.grille(couv, 24, 2, lambda u, w: ((w - 0.5) * 0.068, -0.022 + 0.022 * math.cos(math.pi * u), 0.018 * math.sin(math.pi * u)), bois('acajou'), 'dome')
    for x in (-0.024, 0.024, -0.034, 0.034):
        tube(couv, orpoli(), [(x, -0.022 + 0.0225 * math.cos(math.pi * i / 12), 0.0188 * math.sin(math.pi * i / 12)) for i in range(13)], 0.0022, 24, 6)
    piece = mat('tresor', (1.0, 0.55, 0.08), 0.20, 1.0, 0.35, (1.0, 0.30, 0.01))
    for i in range(40):
        boule(coffre, piece, 0.0072, (g.uniform(-0.028, 0.028), g.uniform(-0.016, 0.016), 0.014 + g.random() * 0.010), (1, 1, 0.35), 12, 8)
    boule(coffre, orpoli(), 0.006, (0, -0.024, 0.006), (1, 0.5, 1.3), 10, 8)
    # échelle de corde
    xe, ye = -0.040, 0.030
    for s in (-1, 1):
        tube(R, laiton(), [(xe + s * 0.027, ye, z0 + 0.025), (xe + s * 0.027, ye, z0 + 0.38), (xe + s * 0.027 - 0.0, ye + 0.03, z0 + 0.40),
                           (xe + s * 0.027, ye + 0.066, z0 + 0.382)], 0.0042, 60, 8)
    for i in range(11):
        tube(R, orpoli(), [(xe - 0.027, ye, z0 + 0.052 + i * 0.030), (xe + 0.027, ye, z0 + 0.052 + i * 0.030)], 0.0030, 2, 8)
    # le scaphandrier
    d_ = _vide(R, nom='plongeur')
    d_.scale = (1.2, 1.2, 1.2)
    toile = mat('toile', (0.72, 0.28, 0.05), 0.5, 0.0, Sheen_Weight=0.5)
    cuivre = mat('cuivre_casque', (0.80, 0.30, 0.10), 0.16, 1.0)
    boule(d_, toile, 0.030, (0, 0, 0), (1.0, 0.85, 1.15), 32, 22)
    tore(d_, laiton(), 0.027, 0.0050, (0, 0, -0.022), seg=40)
    plaque(d_, laiton(), [(-0.016, -0.012), (0.016, -0.012), (0.012, 0.014), (-0.012, 0.014)], 0.008, (0, -0.027, 0.008))
    tete = _vide(d_, (0, -0.002, 0.060), 'casque')
    boule(tete, cuivre, 0.036, seg=48, ann=32)
    tore(tete, laiton(), 0.029, 0.0062, (0, 0, -0.027), seg=48)
    for a, rr in ((0, 0.018), (-1.15, 0.010), (1.15, 0.010)):
        d = Vector((math.sin(a), -math.cos(a), 0))
        q = d.to_track_quat('Z', 'Y').to_euler()
        tore(tete, orpoli(), rr, 0.0040, d * 0.034, q, 40, 8)
        boule(tete, X.degrade('hublot_%d' % int(rr * 1000), [(0, (1.0, 0.62, 0.15)), (1, (0.45, 0.12, 0.01))], rr * 1.1, 1.5, tuple(d * 0.034)),
              rr * 0.95, d * 0.0335, (1, 0.42, 1) if a == 0 else (0.42, 1, 1), 24, 16)
    for s in (-1, 1):
        boule(tete, _noir(), 0.0034, (s * 0.0065, -0.043, 0.002), seg=10, ann=8)
    for i in range(10):
        a = TAU * i / 10
        boule(tete, laiton(), 0.0024, (0.0215 * math.cos(a), -0.033, 0.0215 * math.sin(a)), seg=8, ann=6)
    tour(tete, laiton(), [(0.009, 0), (0.007, 0.008), (0.011, 0.012), (0.001, 0.013)], 24, (0, 0, 0.034))
    membres = []
    for s in (-1, 1):
        for bras in (True, False):
            m_ = _vide(d_, (s * (0.029 if bras else 0.014), 0, 0.016 if bras else -0.028), 'membre')
            if bras:
                tube(m_, toile, [(0, 0, 0), (s * 0.018, -0.004, -0.012), (s * 0.024, -0.006, -0.032)], [0.011, 0.0085], 16, 12)
                boule(m_, laiton(), 0.0105, (s * 0.024, -0.006, -0.036), seg=14, ann=10)
            else:
                tube(m_, toile, [(0, 0, 0), (s * 0.006, -0.006, -0.018), (s * 0.006, -0.002, -0.036)], [0.012, 0.009], 12, 12)
                boite(m_, fer(), (0.018, 0.028, 0.013), (s * 0.007, -0.008, -0.043), 0.004)
                boite(m_, laiton(), (0.019, 0.006, 0.014), (s * 0.007, -0.021, -0.043), 0.002)
            membres.append((s, bras, m_))
    tuyau = X.ruban(R, mat('tuyau', (0.25, 0.04, 0.02), 0.4), 60, 8, 'tuyau')
    bulles = [(boule(R, cristal('bulle', (0.9, 0.97, 1.0), 0.0, 1.12), g.uniform(0.004, 0.011), seg=16, ann=12), i / 14, g.uniform(-1, 1))
              for i in range(14)]
    # un petit poisson rouge qui tourne autour
    poisson = _vide(R, nom='poisson')
    orange = email('poisson_rouge', (0.85, 0.12, 0.005))
    boule(poisson, orange, 0.018, (0, 0, 0), (1.5, 0.65, 0.95), 24, 16)
    queue = _vide(poisson, (0.024, 0, 0), 'queue')
    plaque(queue, orange, [(0, 0), (0.026, 0.017), (0.019, 0), (0.026, -0.017)], 0.003)
    for s in (-1, 1):
        boule(poisson, _noir(), 0.0038, (-0.016, s * 0.0095, 0.004), seg=10, ann=8)
    L = bpy.data.lights.new('bocal_l', 'AREA')
    L.size, L.energy, L.color = 0.18, 0.5, (0.45, 0.90, 1.0)
    lo = bpy.data.objects.new('bocal_l', L)
    bpy.context.scene.collection.objects.link(lo)
    lo.parent, lo.location = R, (0, 0, z0 + 0.345)
    lo.visible_camera = False
    L2 = bpy.data.lights.new('tresor_l', 'POINT')
    L2.energy, L2.color, L2.shadow_soft_size = 0.0, (1.0, 0.55, 0.12), 0.01
    lo2 = bpy.data.objects.new('tresor_l', L2)
    bpy.context.scene.collection.objects.link(lo2)
    lo2.parent, lo2.location = R, (0.052, -0.050, z0 + 0.095)
    lo2.visible_camera = lo2.visible_transmission = lo2.visible_glossy = False
    eclats = _eclats(R, 8, 0.017)
    bocal.parties = (surf, menisque, algues, couv, d_, tete, membres, tuyau, bulles, poisson, queue, L2, eclats, z0, zeau, rb, xe, ye)
    return R


def bocal_action(R, n):
    surf, menisque, algues, couv, d_, tete, membres, tuyau, bulles, poisson, queue, L2, eclats, z0, zeau, rb, xe, ye = bocal.parties

    def maj(t):
        def onde(x, y, amp):
            return zeau + amp * (math.sin(40 * x + TAU * 2 * t) + math.cos(46 * y - TAU * 3 * t))
        # il grimpe, crève la surface, salue, lâche tout et redescend en flottant
        h = S.courbe(t, [(0.0, 0), (0.12, 0.14), (0.16, 0.14), (0.28, 0.40), (0.32, 0.40), (0.46, 0.76), (0.50, 0.76), (0.60, 1.0), (0.72, 1.0), (1.0, 0)])
        grimpe = t < 0.60
        remous = math.exp(-((t - 0.60) / 0.07) ** 2) + math.exp(-((t - 0.74) / 0.05) ** 2)
        amp = 0.0015 + 0.005 * remous
        X.reformer(surf, [Vector((rb * 0.97 * (j / 9) * math.cos(TAU * i / 72), rb * 0.97 * (j / 9) * math.sin(TAU * i / 72),
                                  onde(rb * (j / 9) * math.cos(TAU * i / 72), rb * (j / 9) * math.sin(TAU * i / 72), amp)))
                          for j in range(10) for i in range(72)])
        bord = [Vector((rb * 0.97 * math.cos(TAU * i / 72), rb * 0.97 * math.sin(TAU * i / 72),
                        onde(rb * math.cos(TAU * i / 72), rb * math.sin(TAU * i / 72), amp))) for i in range(73)]
        X.couler(menisque, bord, [0.0014] * 73, 6)
        p = Vector((xe, ye - 0.040, z0 + 0.095 + h * 0.300))
        if t > 0.72:
            u = (t - 0.72) / 0.28
            p += Vector((0.035 * math.sin(math.pi * u), -0.035 * math.sin(math.pi * u), 0))
        d_.location = p
        d_.rotation_euler = (0, 0.12 * math.sin(TAU * 8 * t) if grimpe else -0.5 * math.sin(math.pi * S.lisse(0.72, 1.0, t)), 0)
        salut = S.courbe(t, [(0.60, 0), (0.63, 1), (0.70, 1), (0.73, 0)])
        pas = math.sin(TAU * 8 * t) if grimpe else 0.3 * math.sin(TAU * 4 * t)
        flotte = S.courbe(t, [(0.72, 0), (0.80, 1), (0.95, 1), (1.0, 0)])
        for s, bras, m_ in membres:
            if bras:
                lev = (2.1 + 0.55 * s * pas) * (1 - flotte) + 1.5 * flotte
                if salut > 0 and s > 0:
                    lev = lev * (1 - salut) + (2.4 + 0.45 * math.sin(TAU * 14 * t)) * salut
                if salut > 0 and s < 0:
                    lev = lev * (1 - salut) + 0.5 * salut
                m_.rotation_euler.y = -s * lev
            else:
                m_.location.z = -0.028 + 0.012 * max(0, s * pas)
                m_.rotation_euler.y = -s * 0.5 * flotte
        tete.rotation_euler.z = 0.5 * math.sin(TAU * 2 * t) * (1 - salut)
        # tuyau d'air : du casque au col du bocal
        a = p + Vector((0, 0.014, 0.115))
        b = Vector((0.090, 0.040, z0 + 0.390))
        c1, c2 = a + Vector((0.02, 0.04, 0.055)), b + Vector((0.015, 0.0, 0.07))
        pts = [a * (1 - u) ** 3 + c1 * 3 * u * (1 - u) ** 2 + c2 * 3 * u * u * (1 - u) + b * u ** 3 for u in (i / 59 for i in range(60))]
        X.couler(tuyau, pts, [0.0040] * 60, 8)
        for i, (o, ph, k) in enumerate(bulles):
            u = (t * 3 + ph) % 1.0
            depart = p + Vector((0.030 + 0.01 * k, -0.030, 0.075))
            zz = depart.z + (zeau - depart.z) * u
            montrer(o, depart.z < zeau - 0.02)
            o.location = (depart.x + 0.012 * math.sin(TAU * 2 * u + i), depart.y, zz)
            o.scale = [max(0.1, min(1, u * 4) * (1 - S.lisse(0.9, 1.0, u)))] * 3
        for a_, base, ht, k in algues:
            pts = [base + Vector((0.020 * (i / 23) * math.sin(TAU * t * 2 + k + i * 0.22), 0.004 * math.sin(i * 0.5), ht * i / 23)) for i in range(24)]
            X.couler(a_, pts, [0.0080 * (1 - i / 23) + 0.0012 + 0.002 * math.sin(i * 1.4) for i in range(24)], 8)
        ang = TAU * t + 0.6
        poisson.location = (0.082 * math.cos(ang), 0.082 * math.sin(ang), z0 + 0.185 + 0.028 * math.sin(TAU * 2 * t))
        poisson.rotation_euler.z = math.atan2(-math.cos(ang), math.sin(ang))
        queue.rotation_euler.z = 0.55 * math.sin(TAU * 12 * t)
        # surprise : le coffre s'ouvre dès que le plongeur a le dos tourné
        o_ = S.courbe(t, [(0.56, 0), (0.64, 1.15), (0.68, 1.0), (0.84, 1.0), (0.89, 0)])
        couv.rotation_euler.x = -1.9 * o_
        L2.energy = 0.55 * o_
        _jaillir(eclats, (0.056, -0.06, z0 + 0.09), t, 0.62, 0.20, 0.060, -0.04)
    return maj


# ================================================================ le coffret à dents de lait

def _dent(par, h=0.030):
    e = _vide(par, nom='dent')
    m = mat('dent', (0.88, 0.80, 0.66), 0.10, 0.0, Subsurface_Weight=0.5, Subsurface_Scale=0.006, Coat_Weight=1.0)
    parts = [boule(None, m, h * 0.36, (-h * 0.16, 0, h * 0.18), (1, 0.85, 0.95), 20, 14),
             boule(None, m, h * 0.36, (h * 0.16, 0, h * 0.18), (1, 0.85, 0.95), 20, 14),
             boule(None, m, h * 0.40, (0, 0, h * 0.02), (1.15, 0.90, 0.85), 20, 14),
             O._tube(None, m, [Vector((-h * 0.18, 0, -h * 0.1)), Vector((-h * 0.28, 0, -h * 0.55))], [h * 0.19, h * 0.035], 8, 12),
             O._tube(None, m, [Vector((h * 0.18, 0, -h * 0.1)), Vector((h * 0.28, 0, -h * 0.55))], [h * 0.19, h * 0.035], 8, 12)]
    arrondir(parts, h * 0.035, 3, m, e)
    return e


def dents_lait():
    R = O._racine('dent-de-lait')
    z = _socle(R, 0.14, 0.036, 'acajou')
    porc = mat('porcelaine_bleue', (0.70, 0.78, 0.90), 0.08, 0.0, Coat_Weight=1.0, Coat_Roughness=0.02, Subsurface_Weight=0.2)
    bleu = email('porc_bleu', (0.008, 0.06, 0.30), 0.06)
    argent = mat('argent_poli', (0.80, 0.80, 0.86), 0.17, 1.0)
    velours = _velours('dents', (0.16, 0.004, 0.035))
    r = 0.140
    zr = z + 0.115
    # pattes griffues
    for k in range(4):
        a = TAU * k / 4 + TAU / 8
        tube(R, orpoli(), [(0.085 * math.cos(a), 0.085 * math.sin(a), z + 0.040), (0.125 * math.cos(a), 0.125 * math.sin(a), z + 0.028),
                           (0.118 * math.cos(a), 0.118 * math.sin(a), z + 0.002)], [0.016, 0.009], 20, 10)
        boule(R, orpoli(), 0.012, (0.122 * math.cos(a), 0.122 * math.sin(a), z + 0.009), seg=16, ann=10)
    tour(R, porc, [(0.060, 0.022), (0.112, 0.038), (r * 0.98, 0.072), (r, 0.115), (r * 0.90, 0.117), (r * 0.86, 0.098), (r * 0.5, 0.090), (0.001, 0.090)],
         96, (0, 0, z))
    tore(R, argent, r * 0.99, 0.0065, (0, 0, zr), seg=96)
    tore(R, argent, r * 0.93, 0.0040, (0, 0, z + 0.052), seg=96)
    tour(R, velours, [(r * 0.86, 0.098), (r * 0.74, 0.108), (r * 0.5, 0.100), (r * 0.2, 0.096), (0.001, 0.095)], 72, (0, 0, z), fond=False)
    for k in range(10):
        a = TAU * k / 10 - math.pi / 2
        for s in (-1, 1):
            tube(R, bleu, [((r * 1.005) * math.cos(a + s * b), (r * 1.005) * math.sin(a + s * b), z + h) for b, h in
                           ((0.02, 0.066), (0.10, 0.082), (0.19, 0.080), (0.20, 0.068), (0.13, 0.066), (0.14, 0.075))], [0.0045, 0.0012], 30, 8)
        boule(R, bleu, 0.0085, (r * 1.0 * math.cos(a), r * 1.0 * math.sin(a), z + 0.092), (1, 1, 1), 14, 10)
    # gencive d'argent : les petites dents rangées, et une place vide
    for k in range(11):
        a = -math.pi / 2 + TAU * (k + 1) / 12
        d = _dent(R, 0.030)
        d.location = (0.090 * math.cos(a), 0.090 * math.sin(a), z + 0.121)
        d.rotation_euler.z = a + math.pi / 2
        tore(R, argent, 0.013, 0.0030, (0.090 * math.cos(a), 0.090 * math.sin(a), z + 0.108), seg=24, cotes=6)
    vide = Vector((0, -0.090, z + 0.108))
    tore(R, orpoli(), 0.015, 0.0040, vide, seg=32, cotes=8)
    halo = boule(R, X.degrade('place', [(0, (1.0, 0.65, 0.15)), (1, (0.6, 0.15, 0.01))], 0.012, 1.6), 0.011, vide, (1, 1, 0.25), 20, 10)
    # le couvercle-mâchoire, avec ses yeux
    couv = _vide(R, (0, r * 0.98, zr + 0.004), 'couvercle')

    def dome(u, v, k=1.0, haut=0.085):
        a = TAU * u
        ph = v * math.pi / 2
        return (r * k * math.cos(ph) * math.cos(a), r * k * math.cos(ph) * math.sin(a) - r * 0.98, haut * k * math.sin(ph))
    X.grille(couv, 96, 16, dome, porc, 'dome', True)
    X.grille(couv, 96, 16, lambda u, v: dome(u, v, 0.94, 0.066), velours, 'palais', True)
    tore(couv, argent, r * 0.99, 0.0065, (0, -r * 0.98, 0.002), seg=96)
    tore(couv, orpoli(), r * 0.90, 0.0040, (0, -r * 0.98, 0.030), seg=96)
    for k in range(9):
        a = -math.pi / 2 + (k - 4) * 0.23
        d = _vide(couv, (r * 0.89 * math.cos(a), r * 0.89 * math.sin(a) - r * 0.98, -0.002), 'croc')
        tour(d, _ivoire(), [(0.0095, 0.004), (0.0085, -0.008), (0.001, -0.022)], 16)
    for k in range(12):
        a = TAU * k / 12 + 0.26
        tube(couv, bleu, [dome((a + 0.10 * math.sin(j * 1.1)) / TAU, 0.20 + 0.65 * j / 8, 1.008) for j in range(9)], [0.0042, 0.0008], 30, 6)
    boule(couv, argent, 0.016, dome(0, 1.0), seg=24, ann=16)
    tore(couv, orpoli(), 0.021, 0.0042, dome(0, 0.965), seg=32, cotes=8)
    yeux = []
    for s in (-1, 1):
        a = -math.pi / 2 + s * 0.36
        p = Vector(dome(a / TAU, 0.22, 1.10))
        oe, pr = _oeil(couv, p, 0.024, (0.01, 0.10, 0.30))
        tore(oe, orpoli(), 0.026, 0.0045, (0, -0.002, 0), (math.pi / 2, 0, 0), 48, 8)
        yeux.append((oe, pr))
    for s in (-1, 1):
        tube(R, argent, [(s * 0.032, r * 0.93, z + 0.085), (s * 0.032, r * 1.06, zr + 0.004), (s * 0.032, r * 0.93, zr + 0.016)], 0.0068, 20, 10)
    boite(R, orpoli(), (0.028, 0.010, 0.030), (0, -r * 1.00, z + 0.096), 0.004)
    # la dent réclamée, qui descend sur un petit parachute de dentelle
    neuve = _dent(R, 0.052)
    para = _vide(neuve, (0, 0, 0.075), 'parachute')
    X.grille(para, 48, 8, lambda u, v: (0.042 * math.cos(v * math.pi / 2) * math.cos(TAU * u), 0.042 * math.cos(v * math.pi / 2) * math.sin(TAU * u),
                                        0.030 * math.sin(v * math.pi / 2) - (1 - v) ** 4 * 0.006 * abs(math.sin(TAU * 4 * u))), email('toile_para', (0.80, 0.20, 0.26)), 'voile', True)
    tore(para, orpoli(), 0.042, 0.0016, (0, 0, 0), seg=48, cotes=6)
    boule(para, orpoli(), 0.0055, (0, 0, 0.032), seg=10, ann=8)
    for k in range(4):
        a = TAU * k / 4 + 0.6
        tube(para, _ivoire(), [(0.040 * math.cos(a), 0.040 * math.sin(a), 0), (0, 0, -0.058)], 0.0008, 2, 5)
    # la récompense : une pièce d'or
    piece = _vide(R, nom='piece_or')
    m_or = mat('piece', (1.0, 0.55, 0.08), 0.18, 1.0, 0.22, (1.0, 0.30, 0.01))
    tour(piece, m_or, [(0.001, -0.004), (0.028, -0.004), (0.032, 0), (0.028, 0.004), (0.001, 0.004)], 48, rot=(math.pi / 2, 0, 0))
    tore(piece, orpoli(), 0.024, 0.0022, (0, -0.005, 0), (math.pi / 2, 0, 0), 40, 6)
    X.etoile_taillee(piece, orpoli(), 0.017, 0.007, 0.006, 5, (0, -0.005, 0))
    eclats = _eclats(R, 10, 0.022)
    dents_lait.parties = (couv, yeux, neuve, para, piece, halo, vide, eclats, zr, r)
    return R


def dents_lait_action(R, n):
    couv, yeux, neuve, para, piece, halo, vide, eclats, zr, r = dents_lait.parties

    def maj(t):
        # il claque deux fois (il réclame), s'ouvre grand, gobe la dent, mâchonne, recrache une pièce
        o = S.courbe(t, [(0.0, 0.52), (0.06, 0.78), (0.09, 0.02), (0.14, 0.78), (0.17, 0.02), (0.26, 0.95), (0.33, 1.28), (0.50, 1.28),
                         (0.54, 0.0), (0.58, 0.16), (0.61, 0.0), (0.64, 0.14), (0.67, 0.0), (0.74, 0.90), (0.92, 0.90), (1.0, 0.52)])
        couv.rotation_euler.x = -1.02 * o
        couv.rotation_euler.y = 0.05 * math.sin(TAU * 12 * t) * S.courbe(t, [(0.53, 0), (0.56, 1), (0.68, 1), (0.70, 0)])
        tombe = S.courbe(t, [(0.18, 0), (0.52, 1)])
        cible = vide + Vector((0, 0.012, 0.022))
        haut = Vector((0.075, -0.06, zr + 0.255))
        p = haut.lerp(cible, tombe) + Vector((0.040 * math.sin(TAU * 1.6 * tombe) * (1 - tombe), 0, 0))
        neuve.location = p
        neuve.rotation_euler.y = 0.30 * math.sin(TAU * 3 * tombe) * (1 - tombe)
        montrer(neuve, 0.17 < t < 0.545)
        montrer(halo, not (0.50 < t < 0.80))
        k = 1 + 0.4 * math.sin(TAU * 5 * t)
        halo.scale = (k, k, 0.25)
        monte = S.courbe(t, [(0.70, 0), (0.82, 1.12), (0.86, 1.0), (0.92, 1.0), (0.98, 0)])
        montrer(piece, 0.70 < t < 0.975)
        piece.location = (0, -0.07, zr + 0.01 + 0.17 * monte)
        piece.rotation_euler.z = TAU * 2 * S.lisse(0.70, 0.90, t)
        for oe, pr in yeux:
            oe.rotation_euler.x = 1.02 * o * 0.96 - 0.20
            d = S.courbe(t, [(0.18, 0), (0.24, 1), (0.50, 1), (0.56, 0)])
            pr.location = (0.006 * d, 0, 0.006 * d - 0.005 * S.courbe(t, [(0.72, 0), (0.78, 1), (0.95, 1), (1.0, 0)]))
            oe.scale.z = 1 - 0.85 * S.courbe(t, [(0.55, 0), (0.58, 1), (0.68, 1), (0.71, 0)])
        _jaillir(eclats, (0, -0.06, zr + 0.18), t, 0.78, 0.18, 0.085)
    return maj


# ================================================================ inscription

def _f(etiquette, famille, faire, action, son, effet, lieu, images=36, cadence=12, **k):
    return dict(etiquette=etiquette, famille=famille, faire=faire, action=lambda R, n: action(R, n), images=images, cadence=cadence,
                boucle='boucle', son=son, effet=effet, lieu=lieu, **k)


MERVEILLES = {
    'horloge-qui-baille': _f('Cette pendule bâille à onze heures.', 'horloges', pendule, pendule_action,
                             'tic-tac de plus en plus lent, long bâillement, « plop »', 'bulle de sommeil', 'mur des horloges', az=6, el=8, pose=0.56),
    'coeur-horloger': _f('Un cœur de verre, réparé avec des rouages. Il faut le remonter.', 'mécaniques', coeur, coeur_action,
                         'battements, silence, cliquetis de clé, battements forts', 'lueur et étincelles', 'arrière-boutique', az=5, el=7, pose=0.66),
    'oeuf-mecanique': _f('L\'œuf d\'argent éclot tous les soirs.', 'automate', oeuf, oeuf_action,
                         'ressort, clochettes, pépiements', 'étincelles dorées', 'vitrine des automates', az=8, el=13, pose=0.53),
    'main-echecs': _f('Une main de bois joue seule aux échecs. Elle gagne souvent.', 'automate', echecs, echecs_action,
                      'bois sur bois, doigts qui tambourinent, « toc » du roi', 'étincelles', 'comptoir', az=-16, el=27, pose=0.40, lentille=100),
    'escargot-metronome': _f('L\'escargot métronome bat la mesure, en retard.', 'automate', escargot, escargot_action,
                             'tic… tac…, puis un « boing »', 'notes dorées', 'grenier-observatoire', az=-8, el=10, pose=0.12),
    'papillon-montre': _f('La montre s\'envole quand on la regarde.', 'horloges', montre, montre_action,
                          'remontoir, froissement d\'ailes, tintement', 'poussière d\'ailes', 'palier des horloges', az=-6, el=13, pose=0.52),
    'scaphandre-bocal': _f('Un tout petit scaphandrier remonte du bocal.', 'curiosités', bocal, bocal_action,
                           'bulles, respiration dans un tuyau, « plouf »', 'bulles et trésor', 'grande salle', az=4, el=10, pose=0.66),
    'dent-de-lait': _f('Un coffret à dents de lait. Il en réclame une.', 'curiosités', dents_lait, dents_lait_action,
                       'deux « clac », un « gloup », une pièce qui sonne', 'éclats dorés', 'arrière-boutique', az=6, el=19, pose=0.36),
}
