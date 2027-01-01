"""Merveilles mécaniques, lot 2 : manège, flocon, horloge-soleil, magicien, serrure, fleur d'engrenages,
poisson-horloge, lampes à huile."""
import math
import random

import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

import objets as O
import studio as S
from merveilles_outils import *
from merveilles_meca import _socle
import merveilles_meca_outils as X


def _ivoire():
    return mat('ivoire', (0.80, 0.66, 0.44), 0.28, 0.0, Subsurface_Weight=0.4, Subsurface_Scale=0.02, Coat_Weight=0.4)


def _rouge():
    return email('rouge_profond', (0.30, 0.004, 0.012))


def _cloche(R, r, h, z):
    """Cloche de verre mince, bouton au sommet."""
    prof = [(r, 0), (r, h - r)] + [(r * math.cos(a), h - r + r * math.sin(a)) for a in np.linspace(0.12, math.pi / 2 - 0.02, 14)] + [(0.001, h)]
    v = tour(R, verre(), prof, 72, (0, 0, z), fond=False, angle=70)
    tore(R, orpoli(), r, r * 0.035, (0, 0, z))
    boule(R, cristal(), r * 0.11, (0, 0, z + h + r * 0.09), seg=32, ann=20)
    tore(R, orpoli(), r * 0.06, r * 0.025, (0, 0, z + h + 0.004))
    return v


# ================================================================ le manège sous cloche

def _cheval(m, selle, crin):
    """Petit cheval de bois peint, vers +x, barre au centre (origine)."""
    e = O._racine('cheval')
    parts = [boule(None, m, 0.020, (0, 0, 0), (1.55, 0.85, 1.0), 24, 16),
             boule(None, m, 0.017, (0.018, 0, 0.002), (1, 0.85, 1.1), 20, 12),
             boule(None, m, 0.017, (-0.018, 0, 0.002), (1, 0.85, 1.05), 20, 12),
             O._tube(None, m, [Vector((0.022, 0, 0.006)), Vector((0.033, 0, 0.024)), Vector((0.036, 0, 0.037))], [0.012, 0.0075], 10, 14),
             boule(None, m, 0.009, (0.043, 0, 0.037), (1.5, 0.8, 0.9), 16, 12),
             boule(None, m, 0.0055, (0.055, 0, 0.032), (1.3, 0.9, 0.9), 12, 8)]
    arrondir(parts, 0.0016, 3, m, e)
    for s in (-1, 1):
        y = s * 0.009
        tube(e, m, [(0.022, y, -0.008), (0.040, y, -0.018), (0.034, y, -0.034)], [0.0065, 0.0032], 12, 8)
        tube(e, m, [(-0.024, y, -0.008), (-0.034, y, -0.022), (-0.046, y, -0.032)], [0.0070, 0.0032], 12, 8)
        boule(e, orpoli(), 0.0044, (0.034, y, -0.036), seg=10, ann=8)
        boule(e, orpoli(), 0.0044, (-0.047, y, -0.033), seg=10, ann=8)
        tube(e, m, [(0.038, y * 0.6, 0.043), (0.036, y * 0.8, 0.052)], [0.003, 0.0006], 4, 6)
        boule(e, fer(), 0.0017, (0.047, s * 0.0068, 0.040), seg=8, ann=6)
    tube(e, crin, [(0.037, 0, 0.048), (0.028, 0, 0.040), (0.021, 0, 0.022), (0.012, 0, 0.012)], [0.004, 0.0065, 0.002], 20, 8)
    tube(e, crin, [(-0.030, 0, 0.006), (-0.052, 0, 0.008), (-0.058, 0, -0.018)], [0.005, 0.008, 0.001], 20, 10)
    boite(e, selle, (0.028, 0.038, 0.016), (-0.002, 0, 0.014), 0.007)
    for s in (-1, 1):
        plaque(e, selle, [(-0.017, 0.016), (0.015, 0.016), (0.012, -0.008), (-0.002, -0.017), (-0.015, -0.007)], 0.003, (0, s * 0.0185, 0))
        tube(e, orpoli(), [(-0.017, s * 0.021, 0.014), (-0.014, s * 0.021, -0.006), (-0.002, s * 0.021, -0.016), (0.011, s * 0.021, -0.007), (0.014, s * 0.021, 0.014)], 0.0014, 30, 6)
        boule(e, orpoli(), 0.0040, (-0.002, s * 0.022, -0.001), seg=10, ann=8)
    tore(e, selle, 0.0165, 0.0026, (0.015, 0, 0.002), (0, math.radians(62), 0), 32, 6)
    return e


def manege():
    R = O._racine('manege-cloche')
    r = 0.17
    z = _socle(R, r * 1.16, 0.045, 'acajou')
    tour(R, laiton(), [(r * 1.08, 0), (r * 1.08, 0.006), (r * 1.02, 0.008), (0.001, 0.008)], 72, (0, 0, z))
    z += 0.008
    plat = O._racine('plateau')
    plat.parent = R
    plat.location = (0, 0, z)
    tour(plat, _rouge(), [(r * 0.92, 0), (r * 0.94, 0.012), (r * 0.9, 0.022), (0.001, 0.022)], 72)
    tore(plat, orpoli(), r * 0.935, 0.0045, (0, 0, 0.018))
    for i in range(30):
        a = TAU * i / 30
        boule(plat, orpoli(), 0.005, (r * 0.945 * math.cos(a), r * 0.945 * math.sin(a), 0.008), seg=10, ann=8)
    H = 0.20
    tour(plat, orpoli(), [(0.030, 0.022), (0.018, 0.040), (0.022, 0.07), (0.013, 0.09), (0.013, 0.16), (0.024, 0.18), (0.016, H)], 32)
    # toit à quartiers
    n, sub = 16, 4
    rt = r * 0.96
    for k in range(n):
        v, f = [], []
        prof = [(rt, H), (rt * 0.80, H + 0.022), (rt * 0.50, H + 0.040), (rt * 0.22, H + 0.062), (0.008, H + 0.092)]
        for pr, pz in prof:
            for j in range(sub + 1):
                a = TAU * (k + j / sub) / n
                v.append((pr * math.cos(a), pr * math.sin(a), pz))
        for i in range(len(prof) - 1):
            for j in range(sub):
                q = i * (sub + 1) + j
                f.append((q, q + 1, q + sub + 2, q + sub + 1))
        maille(plat, 'quartier', v, f, _rouge() if k % 2 else _ivoire(), recalc=False, angle=60)
        a = TAU * (k + 0.5) / n
        c = [(-rt * math.pi / n, 0), (rt * math.pi / n, 0), (rt * math.pi / n * 0.8, -0.016), (0, -0.028), (-rt * math.pi / n * 0.8, -0.016)]
        plaque(plat, _ivoire() if k % 2 else _rouge(), c, 0.004, (rt * math.cos(a) * 0.985, rt * math.sin(a) * 0.985, H), (0, 0, a + math.pi / 2))
        tube(plat, orpoli(), [(pr * math.cos(TAU * k / n), pr * math.sin(TAU * k / n), pz + 0.002) for pr, pz in prof], 0.0022, 20, 6)
    tore(plat, orpoli(), rt, 0.006, (0, 0, H))
    boule(plat, orpoli(), 0.016, (0, 0, H + 0.098), seg=24, ann=16)
    tube(plat, orpoli(), [(0, 0, H + 0.10), (0, 0, H + 0.125)], 0.002, 2, 6)
    plaque(plat, _rouge(), [(0, 0), (0.030, 0.007), (0, 0.016)], 0.002, (0.001, 0, H + 0.112))
    ampoules = lueur('ampoule', (1.0, 0.55, 0.15), 7.0)
    for i in range(16):
        a = TAU * i / 16
        boule(plat, ampoules, 0.0062, (rt * 1.0 * math.cos(a), rt * 1.0 * math.sin(a), H - 0.004), seg=12, ann=8)
    L = bpy.data.lights.new('manege', 'POINT')
    L.energy, L.color, L.shadow_soft_size = 0.9, (1.0, 0.6, 0.25), 0.03
    lo = bpy.data.objects.new('manege', L)
    bpy.context.scene.collection.objects.link(lo)
    lo.parent, lo.location = plat, (0, -0.07, 0.17)
    chevaux = []
    robes = [(_ivoire(), email('selle_bleue', (0.006, 0.07, 0.36)), orpoli()),
             (email('robe_turq', (0.004, 0.25, 0.26)), email('selle_safran', (0.80, 0.33, 0.01)), orpoli()),
             (mat('robe_noire', (0.008, 0.006, 0.014), 0.14, 0.0, Coat_Weight=1.0), _rouge(), orpoli()),
             (email('robe_rose', (0.72, 0.17, 0.20)), email('selle_verte', (0.01, 0.16, 0.07)), _ivoire()),
             (mat('robe_or', (0.80, 0.42, 0.06), 0.26, 1.0), email('selle_violette', (0.10, 0.012, 0.26)), _ivoire())]
    for k, (robe, selle, crin) in enumerate(robes):
        c = _cheval(robe, selle, crin)
        c.parent = plat
        a = TAU * k / 5
        x, y = r * 0.68 * math.cos(a), r * 0.68 * math.sin(a)
        c.rotation_euler = (0, 0, a + math.pi / 2)
        c.scale = (1.08, 1.08, 1.08)
        tube(plat, laiton(), [(x, y, 0.02), (x, y, H)], 0.0032, 2, 10)
        chevaux.append((c, x, y, k))
    v = _cloche(R, r * 1.04, 0.40, z)
    manege.parties = (plat, chevaux, ampoules)
    return R


def manege_action(R, n):
    plat, chevaux, ampoules = manege.parties

    def maj(t):
        plat.rotation_euler.z = TAU * t                            # un tour entier : chaque robe revient à sa place
        for c, x, y, k in chevaux:
            u = math.sin(TAU * (2 * t + k / 5))
            c.location = (x, y, 0.096 + 0.026 * u)
            c.rotation_euler.y = -0.20 * math.cos(TAU * (2 * t + k / 5))
        force_lueur(ampoules, 7.0 + 4.0 * math.sin(TAU * 6 * t))
    return maj


# ================================================================ le flocon sous cloche

def _glace():
    """Glace claire qui ne s'allume que sur ses bords."""
    m = mat('glace_vive', (0.62, 0.82, 1.0), 0.03, 0.0, Transmission_Weight=1.0, IOR=1.31, Coat_Weight=0.4)
    nt = m.node_tree
    if not nt.nodes.get('bord'):
        b = nt.nodes['Principled BSDF']
        lw = nt.nodes.new('ShaderNodeLayerWeight')
        lw.name = 'bord'
        lw.inputs['Blend'].default_value = 0.5
        r = X._rampe(nt.nodes.new, [(0.0, (0.004, 0.02, 0.09)), (0.35, (0.01, 0.09, 0.33)), (0.75, (0.04, 0.24, 0.70)), (1.0, (0.35, 0.72, 1.0))])
        nt.links.new(lw.outputs['Facing'], r.inputs['Fac'])
        nt.links.new(r.outputs['Color'], b.inputs['Emission Color'])
        b.inputs['Emission Strength'].default_value = 0.75
    return m

def flocon():
    R = O._racine('cloche-flocon')
    r = 0.15
    z = _socle(R, r * 1.15, 0.04, 'noyer')
    tour(R, orpoli(), [(r * 1.08, 0), (r * 1.10, 0.014), (r * 1.02, 0.030), (0.001, 0.030)], 72, (0, 0, z))
    z += 0.030
    glace = _glace()
    coeur = lueur('coeur_glace', (0.16, 0.45, 1.0), 1.5)
    cz = z + 0.20
    fl = O._racine('flocon')
    fl.parent = R
    fl.location = (0, 0, cz)
    rr = r * 0.76

    def br(p0, p1, w, arete=True):
        X.aiguille_cristal(fl, glace, p0, p1, w)
        if arete:
            p0, p1 = Vector(p0), Vector(p1)
            tube(fl, coeur, [p0.lerp(p1, 0.16) + Vector((0, -w * 0.8, 0)), p0.lerp(p1, 0.72) + Vector((0, -w * 0.58, 0)), p1],
                 [0.0009, 0.0007, 0.0002], 10, 4)
    for k in range(6):
        a = TAU * k / 6 + math.pi / 2
        d = Vector((math.cos(a), 0, math.sin(a)))
        br(d * 0.010, d * rr, 0.0115)
        for u, l in ((0.30, 0.30), (0.52, 0.32), (0.74, 0.19)):
            for s in (-1, 1):
                b = a + s * math.pi / 3
                e = d * rr * u + Vector((math.cos(b), 0, math.sin(b))) * rr * l
                br(d * rr * u, e, 0.0068)
        X.aiguille_cristal(fl, glace, d * rr * 0.90, d * rr * 1.13, 0.012)
        b = a + math.pi / 6
        br(Vector((math.cos(b), 0, math.sin(b))) * 0.014, Vector((math.cos(b), 0, math.sin(b))) * rr * 0.34, 0.0075, False)
    for ri, ep, dy in ((0.040, 0.008, 0.0), (0.022, 0.014, -0.004)):
        for i in range(6):
            a = TAU * (i + 0.5) / 6 + math.pi / 2
            b = TAU * (i + 1.5) / 6 + math.pi / 2
            br((ri * math.cos(a), dy, ri * math.sin(a)), (ri * math.cos(b), dy, ri * math.sin(b)), ep * 0.55)
    X.etoile_taillee(fl, glace, 0.022, 0.012, 0.014, 6, (0, -0.010, 0))
    boule(fl, coeur, 0.0055, (0, -0.024, 0), seg=16, ann=10)
    L = bpy.data.lights.new('flocon', 'POINT')
    L.energy, L.color, L.shadow_soft_size = 1.2, (0.4, 0.65, 1.0), 0.05
    lo = bpy.data.objects.new('flocon', L)
    bpy.context.scene.collection.objects.link(lo)
    lo.parent, lo.location = R, (0, -0.03, cz)
    g = random.Random(11)
    neige = []
    m_n = [lueur('neige_%d' % q, c, f) for q, (c, f) in enumerate((((0.18, 0.45, 1.0), 1.6), ((0.35, 0.75, 1.0), 2.2), ((0.65, 0.85, 1.0), 2.6)))]
    for i in range(520):
        o = boule(R, m_n[i % 3], g.uniform(0.0005, 0.0018), seg=6, ann=4)
        a, u = g.uniform(0, TAU), g.random()
        neige.append((o, Vector((rr * u * math.cos(a), g.uniform(-0.04, 0.04), rr * u * math.sin(a))),
                      Vector((g.uniform(-1, 1) * r * 0.85, g.uniform(-1, 1) * r * 0.6, 0)), g.random(), g.uniform(0, TAU)))
    _cloche(R, r, 0.36, z)
    flocon.parties = (fl, neige, lo.data, cz, z)
    return R


def flocon_action(R, n):
    fl, neige, L, cz, z0 = flocon.parties

    def maj(t):
        # tourne ; éclate en neige (0,5) ; la neige tombe puis remonte reformer le flocon
        k = S.courbe(t, [(0.46, 1.0), (0.52, 1.18), (0.56, 0.02), (0.80, 0.02), (0.92, 1.08), (0.97, 1.0)])
        fl.scale = (k, k, k)
        fl.rotation_euler = (0, TAU / 6 * 2 * t, 0.55 * math.sin(TAU * t))
        L.energy = 1.2 + 3.0 * S.courbe(t, [(0.44, 0), (0.54, 1), (0.66, 0)])
        for o, dep, vers, h, ph in neige:
            u = S.lisse(0.53, 0.68, t)
            tombe = S.lisse(0.58, 0.76, t)
            rev = S.lisse(0.78, 0.94, t)
            p = Vector((0, 0, cz)) + dep.lerp(vers * (0.3 + 0.7 * h), u)
            p.z = p.z * (1 - tombe) + (z0 + 0.004 + 0.03 * h * h) * tombe
            p = p.lerp(Vector((0, 0, cz)) + dep, rev)
            p.x += 0.006 * math.sin(TAU * 3 * t + ph)
            ambiante = t < 0.50 or t > 0.93
            if ambiante:                                   # quelques paillettes en orbite lente
                a = ph + TAU * t
                p = Vector((r_o * math.cos(a), r_o * math.sin(a), 0)) if False else Vector(
                    (0.125 * h * math.cos(a), 0.125 * h * math.sin(a), z0 + ((h * 7 + ph - t) % 1.0) * 0.28 + 0.01))
            o.location = p
            montrer(o, (not ambiante) or ph < 0.9)
    return maj


r_o = 0.0


# ================================================================ l'horloge-soleil

def soleil():
    R = O._racine('soleil')
    r = 0.13
    cz = 0.0
    rayons = []
    for i in range(24):
        a = TAU * i / 24 + math.pi / 2
        e = O._racine('rayon')
        e.parent = R
        e.location = (0, 0.012 if i % 2 else 0.0, cz)
        e.rotation_euler.y = -(a - math.pi / 2)
        if i % 2 == 0:
            L = 0.150 if i % 4 == 0 else 0.115
            pts = [(-0.022, r * 0.95), (0.022, r * 0.95), (0.0, r + L)]
            plaque(e, laiton(), pts, 0.016, ch=0.005)
            tube(e, orpoli(), [(0, -0.010, r), (0, -0.007, r + L * 0.92)], [0.0045, 0.0008], 4, 8)
        else:
            pts = []
            for k in range(25):
                u = k / 24
                pts.append((0.017 * math.sin(u * math.pi * 2.4) * (1 - u * 0.3) - 0.017 * (1 - u), r * 0.95 + 0.12 * u))
            for k in range(24, -1, -1):
                u = k / 24
                pts.append((0.017 * math.sin(u * math.pi * 2.4) * (1 - u * 0.3) + 0.017 * (1 - u), r * 0.95 + 0.12 * u))
            plaque(e, orpoli(), pts, 0.008, ch=0.0028)
        rayons.append(e)
    tour(R, laiton(), [(0.001, -0.03), (r * 1.05, -0.03), (r * 1.13, -0.012), (r * 1.10, 0.012), (0.001, 0.012)], 96, (0, 0, cz),
         (math.pi / 2, 0, 0))
    disque(R, peinture('cadran_bleu', 'cadran-email-bleu.png', (0.005, 0.015, 0.14), 0.12), r, (0, -0.033, cz))
    lunette(R, orpoli(), r - 0.002, (0, -0.031, cz), 0.013, grains=36)
    for i in range(12):
        a = TAU * i / 12
        tube(R, orpoli(), [(math.sin(a) * r * 0.74, -0.036, cz + math.cos(a) * r * 0.74),
                           (math.sin(a) * r * 0.90, -0.036, cz + math.cos(a) * r * 0.90)], 0.0042 if i % 3 == 0 else 0.0026, 2, 8)
    ha = aiguille(R, orpoli(), r * 0.55, 0.020, (0, -0.042, cz))
    ma = aiguille(R, orpoli(), r * 0.82, 0.014, (0, -0.048, cz))
    rinceau(R, orpoli(), (0, -0.040, cz - r * 0.42), 0.035)
    eclats = [etincelle(R, lueur('eclat_or', (1.0, 0.75, 0.3), 5), 0.024) for _ in range(8)]
    soleil.parties = (rayons, ha, ma, eclats, r, cz)
    return R


def soleil_action(R, n):
    rayons, ha, ma, eclats, r, cz = soleil.parties

    def maj(t):
        for i, e in enumerate(rayons):
            # un étirement qui fait le tour, puis tous les rayons d'un coup
            d = (t * 1.6 - i / 24) % 1.6
            vague = math.exp(-((d - 0.25) / 0.09) ** 2)
            tous = S.courbe(t, [(0.70, 0), (0.80, 1), (0.86, 0.8), (0.97, 0)])
            k = 0.88 + 0.20 * vague + 0.22 * tous
            e.scale = (1, 1, k)
            e.rotation_euler.y = -(TAU * i / 24) + TAU / 12 * S.lisse(0.72, 0.92, t)
        ma.rotation_euler.y = math.radians(60) + TAU * t
        ha.rotation_euler.y = math.radians(-60) + TAU / 12 * t
        for i, o in enumerate(eclats):
            u = (t - 0.76 - (i % 3) * 0.03) / 0.16
            montrer(o, 0 < u < 1)
            a = TAU * i / 8 + 0.3
            d = r * 1.6 + 0.12 * max(0, u)
            o.location = (d * math.cos(a), -0.05, cz + d * math.sin(a))
            o.scale = [max(0.05, math.sin(math.pi * min(1, max(0, u))))] * 3
    return maj


# ================================================================ le magicien

def magicien():
    R = O._racine('magicien')
    velours = mat('velours_violet', (0.085, 0.010, 0.17), 0.75, 0.0, Sheen_Weight=0.7, Sheen_Tint=(0.6, 0.25, 0.9, 1), Sheen_Roughness=0.35)
    noir = mat('soie_noire', (0.006, 0.005, 0.012), 0.25, 0.0, Coat_Weight=0.5)
    peau = mat('bois_peint', (0.72, 0.37, 0.20), 0.24, 0.0, Coat_Weight=0.7, Coat_Roughness=0.05)
    blanc = _ivoire()
    z = _socle(R, 0.12, 0.05, 'acajou')
    corps = O._racine('corps')
    corps.parent = R
    corps.location = (0, 0, z + 0.115)
    for s in (-1, 1):
        tube(R, blanc, [(s * 0.028, 0, z + 0.020), (s * 0.026, 0, z + 0.07), (s * 0.022, 0, z + 0.125)], [0.011, 0.016], 12, 14)
        boule(R, noir, 0.017, (s * 0.032, -0.012, z + 0.013), (1.0, 1.7, 0.75), 20, 12)
        boite(R, orpoli(), (0.012, 0.004, 0.008), (s * 0.032, -0.039, z + 0.016), 0.0015)
    # habit à basques
    ouvre = lambda t, i: 1.0
    tour(corps, velours, [(0.066, -0.035), (0.046, 0.005), (0.033, 0.040), (0.037, 0.075), (0.045, 0.108), (0.040, 0.128), (0.016, 0.142)], 48,
         ech=(1, 0.74, 1), fond=False, module=lambda t, i: 1.0 - (0.09 if i < 2 else 0) * max(0, math.cos(t * 7)))
    prof_h = [(-0.035, 0.066), (0.005, 0.046), (0.040, 0.033), (0.075, 0.037), (0.108, 0.045), (0.128, 0.040)]
    m_brod = mat('broderie', (0.95, 0.60, 0.14), 0.24, 1.0)
    for j in range(9):
        zz = -0.026 + j * 0.018
        rr = float(np.interp(zz, [a for a, _ in prof_h], [b for _, b in prof_h]))
        for i in range(18):
            a = TAU * (i + 0.5 * (j % 2)) / 18
            if abs(math.atan2(math.sin(a + math.pi / 2), math.cos(a + math.pi / 2))) < 0.52:
                continue
            p = (rr * 1.01 * math.cos(a), rr * 0.75 * math.sin(a), zz)
            o = plaque(corps, m_brod, etoile_pts(4, 0.0062, 0.0017), 0.0012, p, (0, 0, a + math.pi / 2), ch=0)
    tore(corps, m_brod, 0.066, 0.0026, (0, 0, -0.035), seg=72).scale = (1, 0.74, 1)
    plaque(corps, mat('gilet', (0.70, 0.36, 0.05), 0.35, 0.7), [(-0.019, 0.02), (0, 0.005), (0.019, 0.02), (0.016, 0.085), (0.026, 0.128), (-0.026, 0.128), (-0.016, 0.085)],
           0.006, (0, -0.033, 0))
    for i in range(4):
        boule(corps, orpoli(), 0.0042, (0, -0.038, 0.035 + i * 0.022), seg=10, ann=8)
    for s in (-1, 1):
        tube(corps, orpoli(), [(s * 0.022, -0.034, 0.125), (s * 0.018, -0.033, 0.07), (s * 0.028, -0.032, 0.02), (s * 0.052, -0.035, -0.032)],
             0.0030, 30, 6)
        plaque(corps, _rouge(), [(0, 0), (s * 0.020, 0.011), (s * 0.021, -0.009)], 0.008, (0, -0.036, 0.138))
        boule(corps, orpoli(), 0.020, (s * 0.044, 0, 0.116), (1, 0.8, 0.55), 20, 12)
    boule(corps, _rouge(), 0.0065, (0, -0.040, 0.138), seg=12, ann=8)
    tete = O._racine('tete')
    tete.parent = corps
    tete.location = (0, 0, 0.190)
    tete.scale = (1.42, 1.42, 1.42)
    boule(tete, peau, 0.034, (0, 0, 0), (1, 0.90, 1.06), 48, 32)
    tube(tete, peau, [(0, -0.028, 0.006), (0, -0.036, -0.003), (0, -0.041, -0.007)], [0.0035, 0.0052], 10, 12)
    cheveux = mat('cheveux', (0.030, 0.009, 0.004), 0.22, 0.0, Coat_Weight=0.8)
    blanc_o = mat('oeil_peint', (0.85, 0.78, 0.66), 0.08, 0.0, Coat_Weight=1.0)
    sourcils, yeux = [], []
    for s in (-1, 1):
        x = s * 0.0125
        boule(tete, blanc_o, 0.0084, (x, -0.0272, 0.0058), (1.1, 0.55, 1.0), 24, 16)
        boule(tete, mat('iris_bleu', (0.004, 0.07, 0.30), 0.05, 0.0, Coat_Weight=1.0), 0.0050, (x, -0.0317, 0.0052), (1, 0.4, 1), 20, 14)
        boule(tete, mat('oeil', (0.004, 0.002, 0.002), 0.03, 0.0, Coat_Weight=1.0), 0.0028, (x, -0.0334, 0.0052), (1, 0.4, 1), 14, 10)
        boule(tete, lueur('reflet_oeil', (1, 0.95, 0.9), 3), 0.0011, (x + 0.0022, -0.0348, 0.0076), seg=8, ann=6)
        tube(tete, cheveux, [(x - 0.0095, -0.0305, 0.009), (x, -0.0325, 0.0135), (x + 0.0095, -0.0305, 0.009)], 0.0009, 14, 6)
        b = O._racine('sourcil')
        b.parent = tete
        b.location = (x, -0.0300, 0.0185)
        tube(b, cheveux, [(-s * 0.0095, 0, -0.003), (0, -0.002, 0.0028), (s * 0.012, 0.002, 0.0012)], [0.0026, 0.0026, 0.0007], 16, 8)
        sourcils.append((s, b))
        boule(tete, mat('joue', (0.75, 0.07, 0.05), 0.3, 0.0, Coat_Weight=0.6), 0.0070, (s * 0.022, -0.0242, -0.0068), (1, 0.45, 0.85), 20, 12)
        tube(tete, cheveux, [(0, -0.0365, -0.0118), (s * 0.010, -0.036, -0.0145), (s * 0.020, -0.031, -0.0125),
                             (s * 0.027, -0.0275, -0.0045), (s * 0.023, -0.029, -0.0028)], [0.0030, 0.0028, 0.0011, 0.0004], 30, 8)
        boule(tete, peau, 0.0065, (s * 0.034, 0.001, 0.0), (0.6, 0.8, 1.2), 16, 12)
        boule(tete, orpoli(), 0.0028, (s * 0.036, -0.001, -0.009), seg=10, ann=8)
        # favoris et mèches lisses
        for k in range(7):
            tube(tete, cheveux, [(s * 0.020, -0.012 + k * 0.007, 0.032 - k * 0.002), (s * 0.035, -0.006 + k * 0.007, 0.018),
                                 (s * 0.037, -0.002 + k * 0.007, 0.002), (s * 0.044, 0.002 + k * 0.007, -0.008)], [0.0052, 0.0050, 0.0008], 16, 8)
    boule(tete, cheveux, 0.0340, (0, 0.007, 0.007), (1.02, 0.92, 0.98), 32, 20)
    tube(tete, mat('levre', (0.40, 0.012, 0.012), 0.2, 0.0, Coat_Weight=1.0),
         [(-0.0115, -0.0295, -0.0185), (-0.005, -0.0318, -0.0215), (0.005, -0.0318, -0.0215), (0.0115, -0.0295, -0.0185)], [0.0009, 0.0024, 0.0009], 20, 8)
    boule(tete, cheveux, 0.0038, (0, -0.0300, -0.0275), (0.8, 0.6, 1.5), 12, 10)
    # bras : gauche tendu, droit au chapeau

    def bras(s):
        e = O._racine('bras')
        e.parent = corps
        e.location = (s * 0.043, 0, 0.116)
        tube(e, velours, [(0, 0, 0), (s * 0.040, -0.004, -0.012), (s * 0.078, -0.008, -0.002)], [0.017, 0.010], 16, 14)
        tore(e, blanc, 0.011, 0.005, (s * 0.080, -0.008, -0.001), (0, math.pi / 2, 0), 24, 8)
        gant = mat('gant', (0.90, 0.86, 0.78), 0.35, 0.0, Sheen_Weight=0.5)
        tour(e, orpoli(), [(0.0125, 0), (0.0145, 0.005), (0.0125, 0.009)], 24, (s * 0.080, -0.008, -0.001), (0, s * math.pi / 2, 0), fond=False)
        boule(e, gant, 0.0115, (s * 0.097, -0.009, 0.001), (1.25, 0.65, 1.0), 20, 14)
        for k, (a, l) in enumerate(((0.50, 0.018), (0.17, 0.021), (-0.14, 0.020), (-0.46, 0.016))):
            d = Vector((s * math.cos(a), 0, math.sin(a)))
            p0 = Vector((s * 0.102, -0.010, 0.001)) + Vector((0, 0, math.sin(a) * 0.008))
            tube(e, gant, [p0, p0 + d * l * 0.6, p0 + d * l + Vector((0, -0.003, 0))], [0.0038, 0.0032], 8, 8)
        tube(e, gant, [(s * 0.093, -0.012, 0.008), (s * 0.100, -0.017, 0.019), (s * 0.106, -0.018, 0.024)], [0.0046, 0.0030], 10, 8)
        return e
    bg, bd = bras(-1), bras(1)
    chapeau = O._racine('chapeau')
    chapeau.parent = R
    tour(chapeau, noir, [(0.050, 0), (0.052, 0.004), (0.035, 0.007), (0.031, 0.012), (0.033, 0.058), (0.035, 0.064), (0.001, 0.064)], 48)
    tore(chapeau, _rouge(), 0.0325, 0.005, (0, 0, 0.018))
    tore(chapeau, orpoli(), 0.050, 0.0022, (0, 0, 0.002))
    boule(chapeau, orpoli(), 0.007, (0, -0.036, 0.018), (1, 0.5, 1), 12, 8)
    # clé dans le dos (visible sur le côté)
    cle = O._racine('cle')
    cle.parent = corps
    cle.location = (0.030, 0.028, 0.045)
    tube(cle, laiton(), [(0, 0, 0), (0.030, 0.030, 0)], 0.0045, 2, 10)
    for s in (-1, 1):
        tore(cle, orpoli(), 0.012, 0.0035, (0.036, 0.036, s * 0.013), (math.pi / 2, 0, math.radians(45)), 24, 8)
    etoile = O._racine('etoile')
    etoile.parent = R
    X.etoile_taillee(etoile, X.or_vivant('etoile_or', 0.22), 0.052, 0.022, 0.018)
    for k in range(5):
        a = math.pi / 2 + TAU * k / 5
        boule(etoile, orpoli(), 0.0045, (0.052 * math.cos(a), 0, 0.052 * math.sin(a)), seg=12, ann=8)
    L = bpy.data.lights.new('etoile', 'POINT')
    L.energy, L.color, L.shadow_soft_size = 1.0, (1.0, 0.65, 0.2), 0.03
    lo = bpy.data.objects.new('etoile', L)
    bpy.context.scene.collection.objects.link(lo)
    lo.parent, lo.location = etoile, (0, -0.04, 0)
    g = random.Random(4)
    pous = [(boule(R, lueur('poudre_or2', (1.0, 0.36, 0.02), 2.2), g.uniform(0.0012, 0.003), seg=6, ann=4), g.random(), g.uniform(-1, 1), g.uniform(-1, 1))
            for _ in range(60)]
    magicien.parties = (corps, tete, bg, bd, chapeau, cle, etoile, L, pous, z, sourcils)
    return R


def magicien_action(R, n):
    corps, tete, bg, bd, chapeau, cle, etoile, L, pous, z, sourcils = magicien.parties

    def maj(t):
        leve = S.courbe(t, [(0.12, 0), (0.28, 1), (0.76, 1), (0.92, 0)])
        salut = S.courbe(t, [(0.0, 0), (0.10, 1), (0.16, 0)])
        corps.rotation_euler.x = 0.20 * salut
        tete.rotation_euler = (0.12 * salut - 0.16 * leve, 0, 0.30 * leve)
        for s_, b in sourcils:
            b.location.z = 0.0185 + 0.0055 * S.courbe(t, [(0.30, 0), (0.40, 1), (0.72, 1), (0.80, 0)])
        cle.rotation_euler = Euler((0, 0, 0))
        cle.rotation_euler.rotate_axis('X', TAU * 2 * t)
        bg.rotation_euler.y = 0.55 - 0.65 * leve          # bras gauche : baissé puis offert
        a = -S.courbe(t, [(0.0, -0.9), (0.12, -0.9), (0.28, 0.40), (0.76, 0.40), (0.92, -0.9)])
        bd.rotation_euler.y = a
        main = Vector((0.043, 0, z + 0.115 + 0.116)) + Euler((0, a, 0)).to_matrix() @ Vector((0.108, -0.012, 0.001))
        sur = Vector((0.0, 0.006, z + 0.115 + 0.238))
        u = S.lisse(0.14, 0.30, t) - S.lisse(0.76, 0.92, t)
        p = sur.lerp(main + Vector((0.004, -0.008, -0.006)), u)
        p.z += 0.05 * math.sin(math.pi * u)
        chapeau.location = p
        chapeau.rotation_euler = (0, 0.62 * u, 0)
        monte = S.courbe(t, [(0.30, 0), (0.48, 1.0), (0.54, 0.92), (0.72, 1.0), (0.80, 0.0)])
        montrer(etoile, 0.30 < t < 0.79)
        depart = p + Euler((0, 0.62, 0)).to_matrix() @ Vector((0, 0, 0.065))
        ep = depart + Vector((-0.012 * monte, -0.01, 0.085 * monte))
        etoile.location = ep
        etoile.rotation_euler = (0, 0, TAU * S.lisse(0.30, 0.66, t))
        k = 0.25 + 0.75 * min(1, monte)
        etoile.scale = (k, k, k)
        L.energy = 1.4 * monte
        for o, ph, dx, dz in pous:
            vis = 0.31 < t < 0.90
            u2 = (ph + t * 3) % 1.0
            o.location = depart.lerp(ep, ph) + Vector((dx * 0.055 * u2, -0.02, dz * 0.04 * u2 - 0.03 * u2 * u2))
            montrer(o, vis and u2 < 0.8 and ph < monte + 0.1)
    return maj


# ================================================================ la serrure qui cligne

def serrure_oeil():
    R = O._racine('oeil')
    r = 0.17
    m_fer = mat('fer_grave', (0.075, 0.055, 0.045), 0.38, 0.9)
    nt = m_fer.node_tree
    if not nt.nodes.get('Bump'):
        no = nt.nodes.new('ShaderNodeTexNoise')
        no.inputs['Scale'].default_value = 110
        bp = nt.nodes.new('ShaderNodeBump')
        bp.inputs['Strength'].default_value = 0.5
        bp.inputs['Distance'].default_value = 0.004
        nt.links.new(nt.nodes.new('ShaderNodeTexCoord').outputs['Object'], no.inputs['Vector'])
        nt.links.new(no.outputs['Fac'], bp.inputs['Height'])
        nt.links.new(bp.outputs['Normal'], nt.nodes['Principled BSDF'].inputs['Normal'])
    tour(R, m_fer, [(0.001, -0.03), (r, -0.03), (r, 0.0), (r * 0.93, 0.016), (r * 0.80, 0.012), (r * 0.76, 0.020), (0.001, 0.022)],
         96, (0, 0, 0), (math.pi / 2, 0, 0))
    lunette(R, orpoli(), r * 0.96, (0, -0.002, 0), 0.010)
    lunette(R, laiton(), r * 0.74, (0, -0.016, 0), 0.006, grains=0)
    for i in range(12):
        a = TAU * i / 12 + 0.26
        boule(R, orpoli(), 0.0115, (math.cos(a) * r * 0.86, -0.014, math.sin(a) * r * 0.86), (1, 0.7, 1), 20, 12)
    for i in range(4):
        a = i * math.pi / 2
        rinceau(R, orpoli(), (math.sin(a) * -r * 0.54, -0.027, math.cos(a) * r * 0.54), 0.058, (0, math.pi - a if i % 2 == 0 else -a + math.pi, 0))
    # grand trou de serrure : lumière dorée à dégradé, encadrée d'or
    cr, cz0 = 0.066, 0.026
    contour = []
    for k in range(41):
        a = math.radians(-60 + 300 * k / 40)
        contour.append((cr * math.cos(a), cz0 + cr * math.sin(a)))
    contour += [(-0.052, -0.108), (0.052, -0.108)]
    m_lum = X.degrade('trou', [(0.0, (1.0, 0.55, 0.10)), (0.45, (0.75, 0.24, 0.012)), (1.0, (0.16, 0.025, 0.002))], 0.125, 1.5, (0, 0, cz0))
    plaque(R, m_lum, contour, 0.004, (0, -0.024, 0), ch=0)
    tube(R, orpoli(), [(x * 1.05, -0.030, (z - cz0) * 1.05 + cz0) for x, z in contour + contour[:2]], 0.0085, 200, 12)
    # l'oeil derrière
    oeil = O._racine('iris')
    oeil.parent = R
    oeil.location = (0, -0.030, cz0)
    ro = cr * 0.95
    blanc = mat('sclere', (0.55, 0.40, 0.31), 0.12, 0.0, Coat_Weight=1.0, Coat_Roughness=0.02, Subsurface_Weight=0.3, Subsurface_Scale=0.01)
    boule(oeil, blanc, ro, (0, 0, 0), (1, 0.20, 1), 64, 40)
    globe = O._racine('globe')
    globe.parent = oeil
    ri = 0.040
    m_iris = X.mat_points('iris_vrai', 0.05, 0.0, 0.55, 1.0)

    def pt_iris(u, v):
        a = TAU * u
        k = 0.02 + 0.98 * v
        return (ri * k * math.cos(a), -0.0135 - 0.0085 * (1 - k * k), ri * k * math.sin(a))
    ir = X.grille(globe, 160, 40, pt_iris, m_iris, 'iris_v', True)

    def peindre(c):
        d = math.hypot(c.x, c.z) / ri
        a = math.atan2(c.z, c.x)
        f1 = X.bruit((math.cos(a) * 9, math.sin(a) * 9, d * 1.2), 1.6)
        f2 = X.bruit((math.cos(a) * 22, math.sin(a) * 22, d * 2.5 + 4), 1.4)
        ambre, vert, fonce = (0.95, 0.34, 0.008), (0.015, 0.33, 0.17), (0.001, 0.018, 0.016)
        m = S.lisse(0.36, 0.62, d + 0.25 * f1)
        col = [x + (y - x) * m for x, y in zip(ambre, vert)]
        k = max(0.05, 1 + 1.3 * f1 + 1.0 * f2)
        col = [x * k for x in col]
        bo = S.lisse(0.80, 1.0, d)
        return tuple(x + (y - x) * bo for x, y in zip(col, fonce))
    X.colorer(ir, peindre)
    boule(globe, mat('pupille', (0.0008, 0.0008, 0.001), 0.02, 0.0, Coat_Weight=1.0), 0.0165, (0, -0.0225, 0), (1, 0.22, 1), 40, 24)
    tore(globe, mat('limbe', (0.001, 0.006, 0.006), 0.1), ri, 0.0016, (0, -0.0135, 0), (math.pi / 2, 0, 0), 80, 8)
    boule(oeil, lueur('reflet_oeil', (1, 0.95, 0.9), 2.5), 0.0052, (0.016, -0.027, 0.017), (1.2, 0.4, 1), 14, 10)
    boule(oeil, lueur('reflet_oeil', (1, 0.95, 0.9), 2.5), 0.0022, (-0.011, -0.027, -0.012), seg=10, ann=8)
    # paupières : deux peaux qui se rejoignent, ourlées de cils
    peau = mat('paupiere', (0.075, 0.028, 0.012), 0.34, 0.75, Coat_Weight=0.5)
    paupieres = []
    for s in (1, -1):
        e = O._racine('paupiere')
        e.parent = R
        e.location = (0, -0.030, cz0)
        peau_o = X.grille(e, 48, 12, lambda u, v: (0, 0, 0), peau)
        lisere = X.ruban(e, orpoli(), 49, 8)
        cils = []
        for i in range(17 if s > 0 else 0):
            c = tube(e, mat('cil', (0.004, 0.002, 0.002), 0.25), [(0, 0, 0), (0, -0.005, 0.006), (0, -0.007, 0.013)], [0.0018, 0.0002], 8, 5)
            cils.append(c)
        paupieres.append((s, e, peau_o, lisere, cils))
    # cache-serrure qui pivote
    cache = O._racine('cache')
    cache.parent = R
    cache.location = (0, -0.064, 0.118)
    gout = [(0.084 * math.cos(a), -0.110 + 0.105 * math.sin(a)) for a in np.linspace(math.radians(148), math.radians(392), 36)] + [(0.016, 0.004), (0, 0.014), (-0.016, 0.004)]
    plaque(cache, laiton(), gout, 0.008)
    tube(cache, orpoli(), [(x * 0.92, -0.006, z * 0.96) for x, z in gout + gout[:2]], 0.003, 90, 6)
    rinceau(cache, orpoli(), (0, -0.007, -0.080), 0.040)
    rinceau(cache, orpoli(), (0, -0.007, -0.150), 0.032, (0, math.pi, 0))
    boule(cache, orpoli(), 0.009, (0, -0.007, 0), seg=16, ann=12)
    # rais de lumière
    rais = []
    m_rai = bpy.data.materials.new('rai')
    m_rai.use_nodes = True
    ntr = m_rai.node_tree
    ntr.nodes.clear()
    N, Lk = ntr.nodes.new, ntr.links.new
    em = N('ShaderNodeEmission')
    em.inputs['Color'].default_value = (1.0, 0.55, 0.13, 1)
    tr = N('ShaderNodeBsdfTransparent')
    add = N('ShaderNodeAddShader')
    at = N('ShaderNodeAttribute')
    at.attribute_name = 'lueur'
    mu = N('ShaderNodeMath')
    mu.operation = 'MULTIPLY'
    mu.inputs[1].default_value = 0.14
    Lk(at.outputs['Fac'], mu.inputs[0])
    Lk(mu.outputs[0], em.inputs['Strength'])
    Lk(em.outputs[0], add.inputs[0])
    Lk(tr.outputs[0], add.inputs[1])
    out = N('ShaderNodeOutputMaterial')
    Lk(add.outputs[0], out.inputs['Surface'])
    g = random.Random(8)
    for i in range(9):
        a = math.radians(-90 + g.uniform(-75, 75)) if i < 6 else g.uniform(0, TAU)
        l, w = g.uniform(0.14, 0.24), g.uniform(0.010, 0.026)
        d = Vector((math.cos(a), 0, math.sin(a)))
        n_ = Vector((-d.z, 0, d.x))
        v = [d * 0.012 - n_ * w * 0.15, d * 0.012 + n_ * w * 0.15, d * l * 0.5 + n_ * w * 0.6, d * l + n_ * w, d * l - n_ * w, d * l * 0.5 - n_ * w * 0.6]
        o = O._maille('rai', v, [(0, 1, 2, 5), (5, 2, 3, 4)], m_rai, R, lisse=False, lueur=[1, 1, 0.35, 0, 0, 0.35], recalc=False)
        o.location = (0, -0.06 - i * 0.0004, cz0 - 0.01)
        o['hors_cadre'] = True
        o.visible_shadow = False
        rais.append((o, g.uniform(0, TAU)))
    L = bpy.data.lights.new('trou', 'AREA')
    L.size, L.energy, L.color = 0.07, 0.35, (1.0, 0.55, 0.15)
    lo = bpy.data.objects.new('trou', L)
    bpy.context.scene.collection.objects.link(lo)
    lo.parent, lo.location, lo.rotation_euler = R, (0, -0.075, -0.01), (math.pi / 2, 0, 0)
    lo.visible_camera = False
    serrure_oeil.parties = (cache, oeil, paupieres, rais, m_lum, L, globe)
    return R


def serrure_action(R, n):
    cache, oeil, paupieres, rais, m_lum, L, globe = serrure_oeil.parties
    cr = 0.064

    def maj(t):
        a = S.courbe(t, [(0.04, 0), (0.22, 2.35), (0.27, 2.15), (0.31, 2.25), (0.86, 2.25), (0.97, 0.0)])
        cache.rotation_euler.y = a
        ouvert = min(1.0, a / 1.6)
        # l'oeil arrive paupières closes, s'ouvre, regarde de côté, cligne deux fois, vous fixe
        vu = S.courbe(t, [(0.28, 0), (0.32, 1), (0.88, 1), (0.9, 0)])
        o = S.courbe(t, [(0.34, 0), (0.44, 1.0), (0.64, 1.0), (0.67, 0.0), (0.70, 1.0), (0.74, 0.0), (0.78, 1.0), (0.82, 1.0), (0.87, 0)])
        montrer(oeil, vu > 0.5)
        for s, e, peau_o, lisere, cils in paupieres:
            montrer(e, vu > 0.5)

            def bord(u, s=s):
                x = cr * (u * 2 - 1)
                h = math.sqrt(max(0.0, cr * cr - x * x))
                z = s * h * o * 0.80 - (0.10 * h if o < 0.5 else 0) * (1 - 2 * o)
                return x, h, z

            def pt(u, v, s=s):
                x, h, z = bord(u)
                zz = z + (s * h - z) * v
                y = -0.021 - 0.012 * math.sqrt(max(0.0, 1 - (x / cr) ** 2 - (zz / cr) ** 2)) - 0.0025 * math.exp(-v * 8)
                return Vector((x, y, zz))
            reformer = X.reformer
            reformer(peau_o, [pt(i / 48, j / 12) for j in range(13) for i in range(49)])
            X.couler(lisere, [pt(i / 48, 0.0) + Vector((0, -0.002, 0)) for i in range(49)], [0.0030] * 49, 8)
            for i, c in enumerate(cils):
                u = 0.14 + 0.72 * i / 16
                c.location = pt(u, 0.0) + Vector((0, -0.002, 0))
                c.rotation_euler = (0, (u - 0.5) * 1.5, 0)
                c.scale = (1, 1, 1 if o > 0.45 else -1)
        globe.location.x = 0.015 * S.courbe(t, [(0.46, 0), (0.50, -1), (0.55, -1), (0.59, 1), (0.62, 0)])
        force_lueur(m_lum, 0.25 + 1.3 * ouvert)
        L.energy = 0.5 * ouvert * (1 - 0.5 * vu)
        for r, ph in rais:
            r.scale = [max(0.001, ouvert * (1 - 0.75 * vu) * (0.8 + 0.2 * math.sin(TAU * 3 * t + ph)))] * 3
            montrer(r, ouvert > 0.1)
    return maj


# ================================================================ la fleur d'engrenages

def fleur():
    R = O._racine('fleur-centrale')
    argent = mat('argent', (0.62, 0.62, 0.66), 0.26, 1.0)
    petales = []
    for k in range(6):
        a = TAU * k / 6 + math.pi / 2
        pivot = O._racine('pivot')
        pivot.parent = R
        pivot.location = (math.cos(a) * 0.075, 0.018, math.sin(a) * 0.075)
        pivot.rotation_euler.y = -(a - math.pi / 2)
        p = O._racine('petale')
        p.parent = pivot
        bord = [(0, 0), (-0.050, 0.020), (-0.082, 0.065), (-0.070, 0.115), (-0.030, 0.135), (0, 0.165), (0.030, 0.135), (0.070, 0.115), (0.082, 0.065), (0.050, 0.020), (0, 0)]
        lis = O._catmull([Vector((x, 0, z)) for x, z in bord], 100)
        tube(p, orpoli(), lis, 0.0062, 100, 10)
        tube(p, laiton(), [q * 0.80 + Vector((0, 0.004, 0.012)) for q in lis], 0.0028, 100, 6)
        plaque(p, mat('fond_petale', (0.16, 0.012, 0.03), 0.18, 0.6, Coat_Weight=0.8), [(q.x * 0.93, q.z * 0.93 + 0.004) for q in lis[::3]], 0.002,
               (0, 0.012, 0))
        tube(p, laiton(), [(0, 0, 0), (0, -0.002, 0.08), (0, 0, 0.160)], [0.0045, 0.002], 16, 8)
        for z_, t in ((0.045, 0.036), (0.082, 0.044), (0.115, 0.028)):
            rinceau(p, laiton(), (0, -0.003, z_), t)
        for s in (-1, 1):
            boule(p, orpoli(), 0.0085, (s * 0.068, -0.002, 0.112), seg=14, ann=10)
        boule(p, email('perle_rouge', (0.45, 0.004, 0.02), 0.03), 0.0095, (0, -0.005, 0.143), seg=20, ann=14)
        petales.append(p)
    tour(R, fer(), [(0.001, 0), (0.095, 0), (0.100, 0.014), (0.001, 0.014)], 72, (0, 0.040, 0), (math.pi / 2, 0, 0))
    lunette(R, orpoli(), 0.094, (0, 0.022, 0), 0.008, grains=40)
    roues = []
    # (rayon, dents, centre, matière, profondeur)
    c = engrenage(R, laiton(), 0.048, 24, 0.010, (0, -0.004, 0), rayons=6)
    roues.append((c, 1.0))
    for k, (rr, d, m) in enumerate(((0.032, 16, argent), (0.028, 14, orpoli()), (0.036, 18, vieux()))):
        a = math.radians(100 + 120 * k)
        dist = 0.048 + rr - 0.004
        roues.append((engrenage(R, m, rr, d, 0.009, (math.cos(a) * dist * 0.92, 0.006 + 0.002 * k, math.sin(a) * dist * 0.92)), -24 / d))
    for k, (rr, d) in enumerate(((0.018, 9), (0.016, 8), (0.020, 10))):
        a = math.radians(40 + 120 * k)
        roues.append((engrenage(R, argent if k % 2 else laiton(), rr, d, 0.007, (math.cos(a) * 0.074, -0.014, math.sin(a) * 0.074), rayons=4), 24 / d))
    gem = O._racine('coeur')
    gem.parent = R
    gem.location = (0, -0.030, 0)
    m_gem = mat('gemme', (1.0, 0.35, 0.05), 0.02, 0.0, 0.8, (1.0, 0.30, 0.03), Transmission_Weight=0.9, IOR=1.7)
    tour(gem, m_gem, [(0.001, -0.002), (0.019, 0.006), (0.012, 0.018), (0.001, 0.020)], 10, rot=(math.pi / 2, 0, 0), angle=10)
    for k in range(6):
        a = TAU * k / 6
        boule(gem, orpoli(), 0.013, (math.cos(a) * 0.022, 0.004, math.sin(a) * 0.022), (1, 0.5, 1), 16, 10)
    g = random.Random(6)
    graines = [(etincelle(R, lueur('eclat_or', (1.0, 0.75, 0.3), 5), 0.013), g.uniform(0, TAU), g.random()) for _ in range(12)]
    fleur.parties = (petales, roues, gem, graines, m_gem)
    return R


def fleur_action(R, n):
    petales, roues, gem, graines, m_gem = fleur.parties

    def maj(t):
        # bouton refermé en coupe, il s'ouvre pétale après pétale, le coeur s'allume
        for i, p in enumerate(petales):
            d = i * 0.022
            o = S.courbe(t, [(0.04 + d, 0), (0.30 + d, 1.08), (0.36 + d, 1.0), (0.74, 1.0), (0.96, 0)])
            p.rotation_euler.x = 1.05 * (1 - o)                 # penché vers la caméra
        for e, k in roues:
            e.rotation_euler.y = TAU / 6 * t * k
        gem.rotation_euler.y = TAU / 6 * 2 * t
        s = S.courbe(t, [(0.38, 0), (0.50, 1), (0.70, 1), (0.82, 0)])
        k = 1 + 0.25 * s * (1 + math.sin(TAU * 8 * t) * 0.4)
        gem.scale = (k, k, k)
        force_lueur(m_gem, 0.6 + 2.5 * s)
        for i, (o, a, ph) in enumerate(graines):
            u = (t - 0.42 - ph * 0.15) / 0.3
            montrer(o, 0 < u < 1)
            d = 0.05 + 0.22 * max(0, u)
            o.location = (d * math.cos(a), -0.06 - 0.03 * max(0, u), d * math.sin(a))
            o.scale = [max(0.05, math.sin(math.pi * min(1, max(0, u))))] * 3
    return maj


# ================================================================ le poisson de cuivre qui donne l'heure

def poisson_horloge():
    R = O._racine('poisson-horloge')
    cuivre = mat('cuivre_rouge', (0.62, 0.17, 0.07), 0.22, 1.0)
    sombre = mat('cuivre_brun', (0.28, 0.07, 0.03), 0.30, 1.0)
    cz = 0.235
    _socle(R, 0.12, 0.04, 'noyer')
    for s in (-1, 1):
        tube(R, laiton(), [(s * 0.02, 0, 0.055), (s * 0.075, 0, 0.085), (s * 0.055, 0, cz - 0.100)], [0.012, 0.007], 24, 10)
    rx, ry, rz = 0.150, 0.072, 0.120
    boule(R, cuivre, 1.0, (0, 0, cz), (rx, ry, rz), 72, 48)
    for x in (-0.085, 0.082):
        k = math.sqrt(1 - (x / rx) ** 2)
        tube(R, orpoli(), [(x, ry * k * math.cos(a), cz + rz * k * math.sin(a)) for a in np.linspace(0, TAU, 48)], 0.0055, 90, 8)
        for i in range(22):
            a = TAU * i / 22
            boule(R, laiton(), 0.0042, (x + 0.012, ry * k * 0.985 * math.cos(a), cz + rz * k * 0.985 * math.sin(a)), seg=8, ann=6)
    # écailles arrière
    for i in range(3):
        x = 0.095 + i * 0.018
        k = math.sqrt(1 - (x / rx) ** 2)
        for j in range(20):
            a = TAU * (j + 0.5 * (i % 2)) / 20
            boule(R, sombre if (i + j) % 2 else orpoli(), 0.012, (x, ry * k * math.cos(a), cz + rz * k * math.sin(a)), (1.2, 0.8, 0.8), 10, 8)
    # cadran dans le flanc
    disque(R, peinture('cadran_ivoire', 'cadran-ivoire.png', (0.80, 0.70, 0.50), 0.16), 0.064, (-0.002, -ry - 0.004, cz))
    lunette(R, orpoli(), 0.062, (-0.002, -ry + 0.002, cz), 0.011, grains=24)
    tour(R, laiton(), [(0.076, -0.035), (0.075, 0.0), (0.068, 0.004)], 72, (-0.002, -ry + 0.004, cz), (math.pi / 2, 0, 0), fond=False)
    ha = aiguille(R, fer(), 0.034, 0.011, (-0.002, -ry - 0.012, cz))
    ma = aiguille(R, fer(), 0.052, 0.008, (-0.002, -ry - 0.016, cz))
    # oeil, bouche, petit poisson coucou
    oe = Vector((-0.112, -0.052, cz + 0.038))
    tore(R, orpoli(), 0.024, 0.0065, oe, (math.pi / 2, 0, math.radians(-28)), 40, 10)
    boule(R, email('oeil_blanc', (0.9, 0.82, 0.6)), 0.022, oe, (1, 0.6, 1))
    boule(R, mat('oeil', (0.004, 0.002, 0.002), 0.03, 0.0, Coat_Weight=1.0), 0.0135, oe + Vector((-0.005, -0.009, 0)), (1, 0.6, 1))
    boule(R, lueur('reflet_oeil', (1, 0.95, 0.9), 3), 0.0028, oe + Vector((-0.010, -0.018, 0.007)), seg=8, ann=6)
    levres = []
    for s in (1, -1):
        b = O._racine('levre')
        b.parent = R
        b.location = (-rx + 0.012, 0, cz - 0.012)
        tube(b, orpoli(), [(0.012, -0.026, 0), (-0.012, -0.018, s * 0.006), (-0.022, 0, s * 0.009), (-0.012, 0.018, s * 0.006), (0.012, 0.026, 0)],
             0.0085, 30, 10)
        levres.append((s, b))
    coucou = O._racine('coucou')
    coucou.parent = R
    m_c = email('turquoise_vif', (0.01, 0.35, 0.38))
    boule(coucou, m_c, 0.020, (0, 0, 0), (1.4, 0.7, 0.9), 24, 16)
    plaque(coucou, orpoli(), [(0.022, 0), (0.046, 0.018), (0.040, 0), (0.046, -0.018)], 0.004)
    boule(coucou, mat('oeil', (0.004, 0.002, 0.002), 0.03, 0.0, Coat_Weight=1.0), 0.005, (-0.014, -0.012, 0.005), seg=10, ann=8)
    ressort = [(0.028 + 0.06 * u, 0.006 * math.cos(u * 40), 0.006 * math.sin(u * 40)) for u in np.linspace(0, 1, 60)]
    tube(coucou, laiton(), ressort, 0.0016, 120, 5)

    def nageoire(par, base, bouts, m=None):
        bord = [base] + bouts + [base]
        lis = O._catmull([Vector((x, 0, z)) for x, z in bord], 60)
        plaque(par, m or cuivre, [(p.x, p.z) for p in lis[:-1:2]], 0.006)
        for b in bouts:
            tube(par, orpoli(), [(base[0], -0.005, base[1]), (b[0] * 0.93 + base[0] * 0.07, -0.005, b[1] * 0.93 + base[1] * 0.07)], [0.0035, 0.0012], 8, 8)
        tube(par, orpoli(), lis, 0.003, 90, 6)
    queue = O._racine('queue')
    queue.parent = R
    queue.location = (rx - 0.006, 0, cz)
    nageoire(queue, (0, 0), [(0.060, 0.045), (0.125, 0.100), (0.098, 0.040), (0.080, 0.0), (0.098, -0.040), (0.120, -0.095), (0.055, -0.045)])
    nageoire(R, (-0.045, cz + 0.108), [(-0.030, cz + 0.160), (0.025, cz + 0.185), (0.080, cz + 0.160), (0.095, cz + 0.085)])
    nageoire(R, (0.020, cz - 0.112), [(0.050, cz - 0.150), (0.105, cz - 0.135), (0.085, cz - 0.080)])
    flanc = O._racine('nageoire')
    flanc.parent = R
    flanc.location = (-0.055, -ry * 0.90, cz - 0.075)
    nageoire(flanc, (0, 0), [(0.010, -0.052), (0.052, -0.062), (0.062, -0.030)])
    cle = O._racine('cle')
    cle.parent = R
    cle.location = (0.030, 0, cz + rz)
    tube(cle, laiton(), [(0, 0, -0.01), (0, 0, 0.035)], 0.0065, 2, 10)
    for s in (-1, 1):
        tore(cle, orpoli(), 0.018, 0.0052, (s * 0.019, 0, 0.046), (math.pi / 2, 0, 0), 32, 10)
    m_n = lueur('note_or', (1.0, 0.58, 0.14), 3.0)
    notes = [note(R, m_n, 0.030) for _ in range(3)]
    poisson_horloge.parties = (ha, ma, levres, coucou, queue, flanc, cle, notes, rx, cz)
    return R


def poisson_horloge_action(R, n):
    ha, ma, levres, coucou, queue, flanc, cle, notes, rx, cz = poisson_horloge.parties

    def maj(t):
        queue.rotation_euler.z = 0.55 * math.sin(TAU * 3 * t)
        flanc.rotation_euler.y = 0.4 * math.sin(TAU * 3 * t + 1)
        cle.rotation_euler.z = TAU * t
        ma.rotation_euler.y = math.radians(-65) + TAU * S.courbe(t, [(0.0, 0), (0.36, 1)]) * 1.0 + math.radians(65) * S.lisse(0, 0.36, t) - math.radians(65) * S.lisse(0.8, 1, t)
        ha.rotation_euler.y = math.radians(-60) + TAU / 12 * S.lisse(0.0, 0.36, t) - TAU / 12 * S.lisse(0.8, 1, t)
        ouvre = S.courbe(t, [(0.34, 0), (0.40, 1), (0.80, 1), (0.87, 0)])
        for s, b in levres:
            b.location.z = cz - 0.012 + s * (0.003 + 0.028 * ouvre)
        sort = S.courbe(t, [(0.40, 0), (0.46, 1.25), (0.50, 0.85), (0.54, 1.05), (0.72, 1.0), (0.80, 0)])
        montrer(coucou, sort > 0.02)
        coucou.location = (-rx + 0.015 - 0.095 * sort, -0.012, cz - 0.012)
        coucou.rotation_euler.y = 0.22 * math.sin(TAU * 9 * t) * (1 if 0.47 < t < 0.75 else 0)
        coucou.scale = [0.4 + 0.6 * min(1, sort)] * 3
        for i, o in enumerate(notes):
            u = (t - 0.48 - i * 0.09) / 0.25
            montrer(o, 0 < u < 1)
            o.location = (-rx - 0.07 - 0.03 * u - 0.02 * i, -0.04, cz + 0.03 + 0.14 * u)
            o.scale = [max(0.05, math.sin(math.pi * min(1, max(0, u))) ** 0.5)] * 3
    return maj


# ================================================================ les lampes à huile (famille)

def _genie(R, bouche):
    """Petit génie de fumée : turban, barbiche, bras croisés ; sa queue sort de la cheminée."""
    peau = X.voile('genie', (0.05, 0.16, 0.75), (0.20, 0.85, 1.0), 1.15, 0.50, 0.96)
    queue_m = X.voile('genie_queue', (0.20, 0.04, 0.60), (0.22, 0.70, 1.0), 1.0, 0.28, 0.85)
    volute_m = X.voile('genie_volute', (0.40, 0.10, 0.75), (0.75, 0.55, 1.0), 0.9, 0.12, 0.55)
    orr = X.or_vivant('genie_or', 0.5)
    trait = lueur('genie_trait', (1.0, 0.62, 0.10), 2.2)
    g = O._racine('genie')
    g.parent = R
    # torse (de la taille aux épaules), origine à la taille
    tour(g, peau, [(0.012, 0.0), (0.022, 0.018), (0.040, 0.048), (0.052, 0.074), (0.048, 0.090), (0.022, 0.100), (0.015, 0.110)], 48,
         ech=(1, 0.65, 1), angle=80, fond=False)
    tore(g, orr, 0.019, 0.0045, (0, 0, 0.012))
    tore(g, orr, 0.016, 0.0028, (0, 0, 0.108))
    boule(g, orr, 0.0075, (0, -0.031, 0.072), (1, 0.5, 1), 14, 10)
    tete = O._racine('tete_g')
    tete.parent = g
    tete.location = (0, 0, 0.145)
    boule(tete, peau, 0.035, (0, 0, 0), (1, 0.88, 1.05), 40, 28)
    for s in (-1, 1):
        boule(tete, lueur('genie_oeil', (1.0, 0.85, 0.45), 2.0), 0.0050, (s * 0.0125, -0.031, 0.004), (1.15, 0.5, 0.85), 14, 10)
        boule(tete, mat('oeil', (0.004, 0.002, 0.002), 0.03, 0.0, Coat_Weight=1.0), 0.0025, (s * 0.0118, -0.0338, 0.0036), seg=10, ann=8)
        tube(tete, trait, [(s * 0.004, -0.0325, 0.012), (s * 0.014, -0.033, 0.0175), (s * 0.025, -0.027, 0.011)], [0.0015, 0.0022, 0.0006], 12, 6)
        tube(tete, trait, [(0, -0.034, -0.009), (s * 0.014, -0.033, -0.010), (s * 0.028, -0.027, -0.004), (s * 0.027, -0.027, 0.002)], [0.0026, 0.0017, 0.0004], 20, 6)
        tore(tete, orr, 0.0085, 0.0018, (s * 0.036, 0, -0.013), (math.pi / 2, 0, 0), 24, 6)
        boule(tete, peau, 0.009, (s * 0.034, 0.002, 0.0), (0.5, 0.7, 1.5), 14, 10)
    tube(tete, trait, [(-0.010, -0.031, -0.018), (0, -0.033, -0.021), (0.010, -0.031, -0.018)], 0.0014, 12, 6)
    tube(tete, peau, [(0, -0.020, -0.028), (0, -0.030, -0.046), (0.006, -0.028, -0.066)], [0.012, 0.0008], 12, 10)
    turban = O._racine('turban')
    turban.parent = tete
    turban.location = (0, 0.002, 0.030)
    m_t = email('turban', (0.40, 0.02, 0.12))
    boule(turban, m_t, 0.038, (0, 0, 0), (1.05, 0.9, 0.55), 40, 24)
    for a, dz in ((0.38, -0.003), (-0.38, 0.004), (0.0, 0.012)):
        tore(turban, _ivoire(), 0.0355 - abs(dz) * 0.5, 0.0062, (0, 0, dz), (0.14, a * 0.6, 0), 56, 10)
    boule(turban, orr, 0.0095, (0, -0.036, 0.008), (1, 0.6, 1.2), 12, 8)
    tube(turban, orr, [(0, -0.036, 0.016), (0.003, -0.034, 0.040), (0.018, -0.028, 0.054)], [0.004, 0.0006], 16, 8)
    # bras : le droit salue, le gauche repose sur le ventre
    bras = []
    for s in (-1, 1):
        b = O._racine('bras_g')
        b.parent = g
        b.location = (s * 0.044, 0, 0.082)
        if s < 0:
            chemin = [(0, 0, 0), (-0.026, -0.014, -0.038), (0.006, -0.040, -0.036), (0.032, -0.042, -0.028)]
        else:
            chemin = [(0, 0, 0), (0.038, -0.008, -0.014), (0.058, -0.016, 0.018), (0.054, -0.020, 0.056)]
        tube(b, peau, chemin, [0.016, 0.009, 0.0075], 24, 12)
        main = Vector(chemin[-1])
        boule(b, peau, 0.012, main, (1, 0.6, 1.1), 16, 12)
        if s > 0:
            for k in range(4):
                a = math.radians(55 + k * 24)
                tube(b, peau, [main, main + Vector((math.cos(a) * 0.022, -0.002, math.sin(a) * 0.022))], [0.0040, 0.0028], 5, 8)
        tore(b, orr, 0.0092, 0.0026, Vector(chemin[-2]).lerp(main, 0.72), (main - Vector(chemin[-2])).to_track_quat('Z', 'Y').to_euler(), 24, 6)
        bras.append(b)
    queue = X.ruban(R, queue_m, 48, 20, 'queue_g')
    volutes = [X.ruban(R, volute_m, 60, 8, 'volute_g') for _ in range(3)]
    coeur = O._racine('coeur')
    coeur.parent = R
    pts = []
    for k in range(49):
        a = TAU * k / 48
        pts.append((0.0021 * 16 * math.sin(a) ** 3, 0, 0.0021 * (13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a))))
    tube(coeur, lueur('coeur_rose', (1.0, 0.10, 0.22), 2.4), pts, 0.0048, 96, 8)
    for o in list(g.children_recursive) + [queue] + volutes:
        o.visible_shadow = False

    def maj(t):
        v = S.courbe(t, [(0.14, 0), (0.34, 1.08), (0.40, 1.0), (0.80, 1.0), (0.94, 0)])
        vis = v > 0.015
        for o in [g, queue] + volutes:
            montrer(o, vis)
        balance = math.sin(TAU * 2 * t)
        base = Vector((0.170, -0.01, bouche.z - 0.135 + 0.012 * balance))
        pos = bouche.lerp(base, S.lisse(0, 1, min(1, v)))
        salut = S.courbe(t, [(0.44, 0), (0.54, 1), (0.60, 1), (0.68, 0)])
        g.location = pos
        g.scale = [max(0.05, v) * 1.25] * 3
        g.rotation_euler = (0.38 * salut, -0.16 * (1 - salut) - 0.07 * balance, -0.35 + 0.2 * salut)
        tete.rotation_euler = (0.18 * salut, 0.14 * math.sin(TAU * 3 * t), 0)
        bras[1].rotation_euler = (0, 0.40 * math.sin(TAU * 7 * t) * S.courbe(t, [(0.34, 0), (0.40, 1), (0.48, 1), (0.54, 0)]) + 0.9 * salut, 0)
        # la queue : de la bouche de la cheminée à la taille
        a, d = bouche, pos
        c1, c2 = a + Vector((0, 0, 0.09 * v)), d + Vector((-0.09 * v, 0, -0.085 * v))
        pts, rs = [], []
        for i in range(48):
            u = i / 47
            p = a * (1 - u) ** 3 + c1 * 3 * u * (1 - u) ** 2 + c2 * 3 * u * u * (1 - u) + d * u ** 3
            amp = 0.022 * math.sin(math.pi * u) * v
            p = p + Vector((math.sin(TAU * (2.0 * u - 3 * t)) * amp, math.cos(TAU * (2.0 * u - 3 * t)) * amp, 0))
            pts.append(p)
            rs.append((0.008 + 0.012 * u * u + 0.007 * math.sin(math.pi * u)) * max(0.05, v) * (1 + 0.18 * math.sin(TAU * (5 * u - 4 * t))) if u < 0.97 else 0.016 * max(0.05, v))
        X.couler(queue, pts, rs, 20)
        for k, o in enumerate(volutes):
            q, r2 = [], []
            for i in range(60):
                u = i / 59
                j = u * 47
                p = pts[int(j)].lerp(pts[min(47, int(j) + 1)], j - int(j))
                an = TAU * (1.6 * u + k / 3 - 2 * t)
                amp = (0.018 + 0.040 * math.sin(math.pi * u)) * v
                q.append(p + Vector((math.cos(an) * amp, math.sin(an) * amp * 0.7, 0.012 * math.sin(an * 1.7))))
                r2.append(0.0008 + 0.0050 * math.sin(math.pi * u) * v)
            X.couler(o, q, r2, 8)
        w = (t - 0.58) / 0.30
        montrer(coeur, 0 < w < 1)
        w = min(1, max(0, w))
        coeur.location = base + Vector((0.015 * math.sin(TAU * w), -0.06, 0.15 + 0.08 * w))
        coeur.scale = [max(0.03, math.sin(math.pi * w) ** 0.5)] * 3
    maj(0.6)
    return maj


def lampe_huile(var='palier'):
    R = O._racine('lampe-huile')
    ambre = O.M.verre('verre_lampe_' + var, {'palier': (1.0, 0.78, 0.45), 'meteo': (0.66, 0.84, 1.0), 'etabli': (1.0, 0.86, 0.62),
                                            'console': (0.62, 1.0, 0.82)}[var])
    email_c = email('lampe_' + var, {'palier': (0.16, 0.006, 0.02), 'meteo': (0.01, 0.06, 0.22), 'etabli': (0.05, 0.10, 0.03), 'console': (0.005, 0.14, 0.13)}[var])
    z = _socle(R, 0.12, 0.032, 'noyer')
    socle = set(R.children)
    tour(R, email_c, [(0.060, 0), (0.084, 0.022), (0.090, 0.050), (0.070, 0.082), (0.036, 0.100), (0.030, 0.112)], 72, (0, 0, z))
    tore(R, orpoli(), 0.089, 0.0048, (0, 0, z + 0.048))
    tore(R, orpoli(), 0.062, 0.005, (0, 0, z + 0.004))
    for i in range(6):
        a = math.radians(-90 + 60 * i)
        rinceau(R, orpoli(), (0.089 * math.cos(a), 0.089 * math.sin(a), z + 0.030), 0.030, (0, 0, a + math.pi / 2))
    zb = z + 0.112
    tour(R, laiton(), [(0.030, 0), (0.040, 0.008), (0.033, 0.016), (0.046, 0.026), (0.050, 0.044), (0.046, 0.046), (0.020, 0.048), (0.010, 0.062), (0.001, 0.062)], 64, (0, 0, zb))
    for i in range(20):
        a = TAU * i / 20
        plaque(R, orpoli(), [(-0.005, 0), (0.005, 0), (0, 0.016)], 0.002, (0.048 * math.cos(a), 0.048 * math.sin(a), zb + 0.043), (0, 0, a + math.pi / 2))
    tube(R, laiton(), [(0.040, -0.006, zb + 0.022), (0.082, -0.006, zb + 0.022)], 0.004, 2, 8)
    molette = engrenage(R, orpoli(), 0.018, 18, 0.007, (0.086, -0.006, zb + 0.022), rayons=4)
    zv = zb + 0.044
    tour(R, ambre, [(0.040, 0), (0.055, 0.020), (0.068, 0.055), (0.060, 0.090), (0.036, 0.125), (0.028, 0.155), (0.028, 0.175), (0.036, 0.195)], 72, (0, 0, zv), fond=False, angle=80)
    tore(R, orpoli(), 0.036, 0.0026, (0, 0, zv + 0.195))
    zf = zb + 0.058
    coul = {'palier': (1.0, 0.42, 0.04), 'meteo': (1.0, 0.50, 0.10), 'etabli': (1.0, 0.36, 0.02), 'console': (0.05, 1.0, 0.45)}[var]
    teintes = None
    if var == 'console':
        teintes = [(0.0, (0.02, 0.15, 0.8)), (0.22, (0.0, 0.35, 0.4)), (0.4, (0.01, 0.75, 0.22)), (0.7, (0.10, 0.85, 0.25)), (1.0, (0.0, 0.35, 0.15))]
    flamme = X.flamme(R, 0.118, 0.027, (0, 0, zf), 'lampe_' + var, teintes)
    L = bpy.data.lights.new('flamme', 'POINT')
    L.energy, L.color, L.shadow_soft_size = 1.3, coul, 0.018
    lo = bpy.data.objects.new('flamme', L)
    bpy.context.scene.collection.objects.link(lo)
    lo.parent, lo.location = R, (0, -0.02, zf + 0.035)
    # surprise : ce qui sort de la cheminée
    zs = zv + 0.200
    g = random.Random(9)
    extra = []
    if var == 'palier':                # un génie de fumée sort saluer
        extra = _genie(R, Vector((0, 0, zs - 0.012)))
    elif var == 'meteo':              # un petit nuage qui pleut
        m_n = mat('nuage', (0.22, 0.28, 0.46), 0.9, 0.0, 0.10, (0.15, 0.28, 0.9))
        c = O._racine('nuage')
        c.parent = R
        arrondir([boule(None, m_n, r_, (x, 0, zz), seg=20, ann=14) for x, zz, r_ in
                  ((-0.042, 0, 0.024), (-0.012, 0.014, 0.033), (0.024, 0.006, 0.030), (0.048, -0.004, 0.020), (0.004, -0.006, 0.028))], 0.005, 2, m_n, c)
        extra.append(c)
        m_p = lueur('pluie', (0.08, 0.35, 1.0), 1.5)
        for i in range(12):
            d = boule(R, m_p, 0.0030, ech=(0.8, 0.8, 2.6), seg=8, ann=6)
            extra.append(d)
    elif var == 'etabli':             # la flamme éternue des étincelles
        m_e = lueur('etincelles', (1.0, 0.24, 0.004), 2.2)
        for i in range(46):
            d = boule(R, m_e, g.uniform(0.0015, 0.0036), ech=(0.6, 0.6, 2.2), seg=6, ann=4)
            d['a'], d['b'], d['c'] = g.uniform(-1, 1), g.uniform(-1, 1), g.uniform(0.4, 1.0)
            extra.append(d)
    else:                             # une note verte monte en tire-bouchon
        m_e = lueur('note_verte', (0.01, 0.70, 0.22), 1.3)
        extra = [note(R, m_e, 0.036) for _ in range(4)]
    # lampe plus trapue : l'objet est grand dans le cadre
    for o in list(R.children):
        if o in socle or o.type == 'LIGHT' or o.name.startswith(('genie', 'queue', 'volute', 'coeur', 'nuage', 'note')):
            continue
        o.location.x *= 1.25
        o.location.y *= 1.25
        o.scale = (o.scale.x * 1.25, o.scale.y * 1.25, o.scale.z)
    lampe_huile.parties = (var, molette, flamme, L, extra, zs, zf)
    return R


def lampe_action(R, n):
    var, molette, flamme, L, extra, zs, zf = lampe_huile.parties

    def maj(t):
        v = 0.08 * math.sin(TAU * 7 * t) + 0.05 * math.sin(TAU * 11 * t + 2)
        # la mèche baisse (la molette tourne), la lampe manque de s'éteindre, puis reprend d'un coup
        k = S.courbe(t, [(0.18, 1.0), (0.38, 0.30), (0.46, 0.26), (0.52, 1.55), (0.62, 1.0)])
        molette.rotation_euler.y = -2.5 * S.courbe(t, [(0.15, 0), (0.40, 1), (0.48, 1), (0.56, 0)])
        flamme.scale = ((0.5 + 0.5 * k) * 1.25, (0.5 + 0.5 * k) * 1.25, k * (1 + v))
        flamme.rotation_euler = (0, 0.12 * math.sin(TAU * 3 * t) + v * 0.6, 0)
        L.energy = 1.3 * k * (1 + v)
        u = (t - 0.52) / 0.44
        if var == 'palier':
            extra(t)
        elif var == 'meteo':
            c = extra[0]
            montrer(c, 0 < u < 1)
            s = (S.lisse(0, 0.25, u) - S.lisse(0.8, 1.0, u)) + 0.01
            h = zs + 0.02 + 0.08 * S.lisse(0, 0.35, u)
            c.location = (0.012 * math.sin(TAU * u), 0, h)
            c.scale = (s, s, s)
            for i, d in enumerate(extra[1:]):
                w = (u * 4 + i / 12) % 1.0
                montrer(d, 0.3 < u < 0.85)
                d.location = (-0.05 + 0.009 * i + 0.012 * math.sin(TAU * u), -0.01, h - 0.02 - 0.075 * w)
        elif var == 'etabli':
            for i, d in enumerate(extra):
                w = (t - 0.50 - (i % 5) * 0.012) / 0.36
                montrer(d, 0 < w < 1)
                w = min(1, max(0, w))
                d.location = (d['a'] * 0.14 * w, d['b'] * 0.05 * w, zs - 0.03 + d['c'] * (0.32 * w - 0.22 * w * w))
                d.rotation_euler.y = d['a'] * (0.4 + w)
                d.scale = (0.6 * (1 - w) + 0.15, 0.6 * (1 - w) + 0.15, 2.2 * (1 - w) + 0.15)
        else:
            for i, o in enumerate(extra):
                w = (t - 0.50 - i * 0.09) / 0.30
                montrer(o, 0 < w < 1)
                w = min(1, max(0, w))
                o.location = (0.06 * math.sin(TAU * w * 1.2 + i * 2), -0.01, zs + 0.15 * w)
                o.rotation_euler.y = 0.3 * math.sin(TAU * w + i)
                s = math.sin(math.pi * w) ** 0.5 + 0.02
                o.scale = (s, s, s)
    return maj


# ================================================================ inscription

def _lampe(var, etiquette, lieu, effet, son):
    return dict(etiquette=etiquette, famille='lampes à huile', faire=lampe_huile, action=lampe_action, k=dict(var=var),
                images=30, cadence=10, boucle='boucle', son=son, effet=effet, lieu=lieu, el=11, pose=0.66, marge=1.08)


MERVEILLES = {
    'manege-cloche': dict(etiquette='Un manège sous cloche. Personne ne l\'a remonté.', famille='mécaniques',
                          faire=manege, action=manege_action, images=30, cadence=12, boucle='boucle',
                          son='orgue de manège, très lointain', effet='guirlande', lieu='cave, près de la chaudière', el=9, pose=0.05),
    'cloche-flocon': dict(etiquette='Un flocon de lumière tourne sous la cloche.', famille='cloches',
                          faire=flocon, action=flocon_action, images=36, cadence=12, boucle='boucle',
                          son='cristal frotté, puis un souffle', effet='neige bleue', lieu='table de météo', el=8, pose=0.2),
    'soleil': dict(etiquette='L\'horloge-soleil s\'étire au réveil.', famille='horloges',
                   faire=soleil, action=soleil_action, images=30, cadence=12, boucle='boucle',
                   son='gong doux et carillon montant', effet='éclats dorés', lieu='mur des horloges', el=4, az=12, sol=None, pose=0.08),
    'magicien': dict(etiquette='Le magicien soulève son chapeau : une étoile.', famille='automate',
                     faire=magicien, action=magicien_action, images=36, cadence=12, boucle='boucle',
                     son='roulement de jouet puis « ting »', effet='poussière d\'or', lieu='vitrine des automates', az=8, el=9, pose=0.62),
    'oeil': dict(etiquette='Par le trou de serrure : de la lumière… et quelqu\'un qui cligne.', famille='serrures',
                 faire=serrure_oeil, action=serrure_action, images=32, cadence=12, boucle='boucle',
                 son='grincement du cache, puis une note différente à chaque fois', effet='rais de lumière', lieu='couloir de la porte ronde',
                 el=3, az=10, sol=None, pose=0.52),
    'fleur-centrale': dict(etiquette='La fleur d\'engrenages s\'ouvre, tout doucement.', famille='serrures',
                           faire=fleur, action=fleur_action, images=32, cadence=10, boucle='boucle',
                           son='rouages et harpe', effet='étincelles dorées', lieu='couloir de la porte ronde', el=5, az=10, sol=None, pose=0.55),
    'poisson-horloge': dict(etiquette='Un poisson de cuivre qui donne l\'heure. Son petit la répète.', famille='horloges',
                            faire=poisson_horloge, action=poisson_horloge_action, images=32, cadence=12, boucle='boucle',
                            son='tic-tac, puis « blou-coucou » trois fois', effet='notes dorées', lieu='mur des horloges', az=6, el=8, pose=0.6),
    'lampe-huile': _lampe('palier', 'La lampe à huile vacille ; quelqu\'un sort la saluer.', 'palier des horloges', 'génie de fumée et cœur', 'souffle, petit rire et « pouf »'),
    'lampe-meteo': _lampe('meteo', 'La lampe à huile vacille : il pleut au-dessus.', 'table de météo', 'petit nuage et pluie', 'gouttes'),
    'lampe-etabli': _lampe('etabli', 'La lampe de l\'établi éternue des étincelles.', 'établi du restaurateur', 'étincelles', 'atchoum de flamme'),
    'lampe-console': _lampe('console', 'La lampe de la console brûle vert et chantonne.', 'laboratoire caché', 'notes vertes', 'fredonnement'),
}
