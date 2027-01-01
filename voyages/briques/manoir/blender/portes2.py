"""Les neuf portes de plus : coffre, manoir, terrier, livre, hublot, eau, rosace, paupière, ruche.
Même commande que portes.py (qui importe PORTES2), même contrat : `porte_x(ouverture=0..1)`.
Celles qui ne tournent pas simplement sur leurs gonds inscrivent leur geste dans `ANIMS`."""
import math
import random

import bpy
import bmesh
from mathutils import Vector, noise

import portes as P
from portes import (ANIMS, TAU, M, O, Porte, _math, _mix, brin, cercle, clarte, courbe, etoile, feuille,
                    fichier_monde, grumeau, haut, lisse, lumiere, martele, moulure, ogive, peinture, acajou, perle,
                    pierre, pierres, plaque, ruban, volute, flamme)

FACE = (math.pi / 2, 0, 0)          # un tournage qui regarde -Y


def doux(u):
    u = max(0.0, min(1.0, u))
    return u * u * (3 - 2 * u)


def phase(u, a, b):
    return doux((u - a) / (b - a))


def pivot(parent, nom, x=0.0, y=0.0, z=0.0):
    e = O._attacher(O._racine(nom), parent)
    e.location = (x, y, z)
    return e


def disque(parent, mat, r, y, z=0.0, x=0.0, ep=0.02, seg=96, nom='disque', ch=0.006):
    """Disque épais face à -Y, devant en y."""
    return O._tour(parent, mat, [(0.001, -ep), (r - ch, -ep), (r, -ep + ch), (r, 0), (r - ch, ch), (0.001, ch)], seg,
                   (x, y + ch, z), rot=FACE, nom=nom, angle=50)


def torre(parent, mat, R, e, x, y, z, seg=72, nom='tore'):
    return O._anneau(parent, mat, R, e, e, (x, y, z), FACE, seg, nom)


def lisiere(parent, mat, pts, y, e):
    """Filet à angles vifs autour d'un polygone (un tube par côté, une perle à chaque coin)."""
    for a, b in zip(pts, pts[1:] + pts[:1]):
        brin(parent, mat, [a, b], y, [e, e], 2, 7)
        perle(parent, mat, (a[0], y, a[1]), e, 7)


def racine_noueuse(parent, mat, pts, y, rayons, graine):
    """Vieille racine : tube cannelé, tordu, couvert de nœuds."""
    o = brin(parent, mat, pts, y, rayons, 160, 18)
    me = o.data
    normales = [Vector(n.vector) for n in me.vertex_normals]
    for v, n in zip(me.vertices, normales):
        p = v.co
        k = 0.020 * noise.noise(p * 7 + Vector((graine, 0, 0))) + 0.010 * noise.noise(p * 19)
        stries = abs(noise.noise(Vector((p.x * 24, p.y * 24, p.z * 9 + graine))))
        v.co = p + n * (k + 0.014 * stries)
    me.update()
    return o


def roue_dentee(parent, mat, x, z, r, n, y, ep=0.035, moyeu=None, rayons=5):
    """Roue d'horloge ajourée : denture, jante, rayons."""
    pts = []
    for i in range(n * 4):
        rr = r if i % 4 in (1, 2) else r * (1 - min(0.16, 2.4 / n))
        pts.append((x + rr * math.cos(TAU * i / (n * 4)), z + rr * math.sin(TAU * i / (n * 4))))
    # jante ajourée : des secteurs pleins autour d'un vide
    ri = r * 0.64
    for k in range(rayons):
        a0, a1 = TAU * k / rayons, TAU * (k + 1) / rayons
        dehors = [p for i, p in enumerate(pts) if a0 - 1e-6 <= TAU * i / (n * 4) <= a1 + 1e-6]
        dehors.append((x + r * 0.86 * math.cos(a1), z + r * 0.86 * math.sin(a1)))
        dedans = [(x + ri * math.cos(a1 - (a1 - a0) * i / 10), z + ri * math.sin(a1 - (a1 - a0) * i / 10))
                  for i in range(11)]
        plaque(parent, mat, dehors + dedans, y, y + ep, 0.004, 'denture')
        plaque(parent, mat, [(x + rr * math.cos(a0 + d), z + rr * math.sin(a0 + d)) for rr, d in
                             ((r * 0.12, -0.5), (ri + 0.006, -0.06), (ri + 0.006, 0.06), (r * 0.12, 0.5))],
               y + 0.002, y + ep - 0.004, 0.004, 'rais')
    disque(parent, moyeu or mat, r * 0.2, y - 0.008, z, x, ep * 0.6, 24)
    perle(parent, moyeu or mat, (x, y - 0.026, z), r * 0.08, 10)


# ---------------------------------------------------------------- 1. le coffre

def porte_coffre(ouverture=0.0, graine=12):
    """La porte de l'horloger : un coffre rond d'acier bleui ; les rouages tournent, les pênes rentrent, puis pivote."""
    r, cz = 1.0, 1.17
    c = cercle(r, cz, 120)
    Pt = Porte('porte-coffre', c, (1.0, 0.56, 0.12), graine)
    Pt.pieds = (-0.70, 0.70)
    Pt.large = Pt.w
    Pt.R['vue'] = 4.15
    acier = martele('acier_bleui', (0.085, 0.13, 0.20), 0.30, 46, 0.08)
    acier2 = lisse('acier_poli', (0.42, 0.46, 0.52), 0.24, 1.0)
    fonte = lisse('fonte', (0.115, 0.100, 0.092), 0.42, 1.0)
    laiton = lisse('laiton_coffre', (0.80, 0.50, 0.13), 0.24, 1.0)
    cuivre = lisse('cuivre_coffre', (0.72, 0.28, 0.10), 0.3, 1.0)
    noir = lisse('trou', (0.002, 0.001, 0.001), 0.8)
    email = lisse('cadran', (0.80, 0.70, 0.48), 0.25, 0.0, Coat_Weight=1.0)
    st = pierre()
    # rouages du mur, à demi cachés derrière le bâti : la silhouette
    mur = []
    for k, (x, z, rr, n, m) in enumerate(((-1.10, 2.16, 0.40, 22, laiton), (-0.66, 2.48, 0.20, 13, cuivre),
                                          (1.17, 1.98, 0.30, 18, cuivre), (1.30, 1.55, 0.17, 11, laiton),
                                          (-1.33, 0.62, 0.24, 15, cuivre), (1.20, 0.38, 0.36, 20, laiton))):
        g = pivot(Pt.F, f'mur{k}', x, 0.03, z)
        roue_dentee(g, m, 0, 0, rr, n, 0.0, 0.05, fonte)
        mur.append((g, (1 if k % 2 else -1) * 1.3 * 0.3 / rr))
    # bâti : pierre puis large couronne de fonte boulonnée
    pierres(Pt.F, st, cercle(r + 0.17, cz, 100), 0.17, 0.25, -0.05, 0.10)
    moulure(Pt.F, fonte, c, [(0.0, 0.08), (0.0, -0.09), (0.02, -0.125), (0.07, -0.135), (0.085, -0.11),
                             (0.17, -0.11), (0.185, -0.135), (0.215, -0.12), (0.22, 0.08), (0.0, 0.08)])
    moulure(Pt.F, laiton, c, [(0.004, -0.09), (0.006, -0.128), (0.026, -0.134), (0.028, -0.09)])
    for i in range(28):
        a = TAU * (i + 0.5) / 28
        x, z = (r + 0.128) * math.cos(a), cz + (r + 0.128) * math.sin(a)
        if z > 0.06:
            disque(Pt.F, laiton, 0.034, -0.128, z, x, 0.016, 16)
            perle(Pt.F, fonte, (x, -0.15, z), 0.012, 8)
    Pt.seuil(st)
    # la porte : un disque massif à degrés
    V = Pt.V
    disque(V, acier, r - 0.012, -0.075, cz, 0, 0.12, 120)
    for rr, e, m in ((r - 0.035, 0.034, acier2), (r - 0.20, 0.040, laiton), (r - 0.235, 0.014, fonte),
                     (0.40, 0.030, laiton)):
        torre(V, m, rr, e, 0, -0.082, cz, 110)
    for i in range(60):                          # graduations
        a = TAU * i / 60
        l = 0.085 if i % 5 == 0 else 0.045
        brin(V, laiton, [((r - 0.075) * math.cos(a), cz + (r - 0.075) * math.sin(a)),
                         ((r - 0.075 - l) * math.cos(a), cz + (r - 0.075 - l) * math.sin(a))], -0.082,
             [0.008 if i % 5 == 0 else 0.0045] * 2, 3, 6)
    # pênes : douze verrous ronds qui débordent dans le bâti, sur des glissières
    penes = []
    for i in range(12):
        a = TAU * (i + 0.5) / 12
        g = pivot(V, f'pene{i}', 0, -0.10, cz)
        d = Vector((math.cos(a), 0, math.sin(a)))
        for r0, r1, ray, m in ((r - 0.17, r + 0.045, 0.036, acier2), (r - 0.13, r - 0.09, 0.052, laiton),
                               (r + 0.030, r + 0.060, 0.042, laiton)):
            O._tube(g, m, [tuple(d * r0), tuple(d * ((r0 + r1) / 2)), tuple(d * r1)], ray, n=3, cotes=14, nom='pene')
        penes.append((g, d))
        x, z = (r - 0.23) * math.cos(a), cz + (r - 0.23) * math.sin(a)
        disque(V, fonte, 0.052, -0.10, z, x, 0.03, 20)
        perle(V, laiton, (x, -0.135, z), 0.018, 10)
    # horlogerie apparente
    rouages = []
    for k, (x, dz, rr, n, m, y) in enumerate(((-0.42, 0.25, 0.205, 20, laiton, -0.112),
                                              (-0.24, 0.53, 0.115, 12, cuivre, -0.104),
                                              (0.43, 0.22, 0.165, 16, cuivre, -0.118),
                                              (0.51, -0.09, 0.105, 11, laiton, -0.104),
                                              (-0.47, -0.22, 0.135, 14, cuivre, -0.104),
                                              (0.35, -0.40, 0.200, 19, laiton, -0.110),
                                              (0.08, -0.55, 0.095, 10, cuivre, -0.118),
                                              (-0.22, -0.46, 0.150, 15, laiton, -0.104))):
        g = pivot(V, f'rouage{k}', x, y, cz + dz)
        roue_dentee(g, m, 0, 0, rr, n, 0.0, 0.028, acier2)
        rouages.append((g, (1 if k % 2 else -1) * 2.4 * 0.15 / rr))
    # cadran à combinaison, en haut
    zc = cz + 0.53
    disque(V, laiton, 0.165, -0.11, zc, 0.20, 0.035, 56)
    disque(V, email, 0.135, -0.126, zc, 0.20, 0.02, 56)
    for i in range(24):
        a = TAU * i / 24
        brin(V, noir, [(0.20 + 0.128 * math.cos(a), zc + 0.128 * math.sin(a)),
                       (0.20 + (0.096 if i % 3 == 0 else 0.11) * math.cos(a),
                        zc + (0.096 if i % 3 == 0 else 0.11) * math.sin(a))], -0.133, [0.004] * 2, 3, 5)
    aiguille = pivot(V, 'aiguille', 0.20, -0.14, zc)
    plaque(aiguille, noir, [(-0.012, -0.03), (0.012, -0.03), (0.003, 0.105), (-0.003, 0.105)], 0, 0.006, 0.001)
    perle(aiguille, laiton, (0, -0.005, 0), 0.022, 12)
    # le volant à huit branches
    volant = pivot(V, 'volant', 0, -0.20, cz)
    torre(volant, laiton, 0.315, 0.062, 0, 0, 0, 80)
    torre(volant, acier2, 0.315, 0.018, 0, -0.035, 0, 80)
    for i in range(8):
        a = TAU * i / 8 + math.pi / 8
        d = Vector((math.cos(a), 0, math.sin(a)))
        O._tube(volant, acier2, [tuple(d * 0.05), tuple(d * 0.2), tuple(d * 0.31)], [0.030, 0.019, 0.026], n=10,
                cotes=10)
        O._tube(volant, laiton, [tuple(d * 0.31), tuple(d * 0.37), tuple(d * 0.425)], [0.020, 0.030, 0.014], n=12,
                cotes=10)
        perle(volant, laiton, tuple(d * 0.43), 0.034, 12)
    disque(volant, laiton, 0.115, -0.015, 0, 0, 0.05, 40)
    disque(volant, fonte, 0.072, -0.045, 0, 0, 0.02, 32)
    perle(volant, laiton, (0, -0.07, 0), 0.045, 20)
    O._tube(V, fonte, [(0, -0.08, cz), (0, -0.20, cz)], 0.065, n=2, cotes=20)
    # charnière monumentale
    for dz in (0.42, -0.42):
        plaque(V, fonte, [(-r + 0.02, cz + dz - 0.085), (-0.52, cz + dz - 0.045), (-0.48, cz + dz),
                          (-0.52, cz + dz + 0.045), (-r + 0.02, cz + dz + 0.085)], -0.135, -0.075, 0.015, 'charniere')
        for x in (-0.88, -0.73, -0.57):
            perle(V, laiton, (x, -0.14, cz + dz), 0.022, 10)
    O._tour(Pt.F, acier2, [(0.001, 0), (0.06, 0.02), (0.065, 1.10), (0.06, 1.12), (0.001, 1.15)], 24,
            (-r - 0.07, -0.15, cz - 0.57), nom='axe')
    for dz in (-0.57, -0.45, 0.42, 0.55):
        torre_h = O._anneau(Pt.F, laiton, 0.07, 0.05, 0.02, (-r - 0.07, -0.15, cz + dz), seg=24)
    Pt.derriere()

    def anim(u):
        t = phase(u, 0.0, 0.42)
        volant.rotation_euler.y = t * math.radians(200)
        for g, v in rouages:
            g.rotation_euler.y = t * v * 2.0
        for g, v in mur:
            g.rotation_euler.y = u * v * 1.6
        aiguille.rotation_euler.y = -t * TAU * 1.5
        rentre = phase(u, 0.12, 0.44)
        for g, d in penes:
            g.location = Vector((0, -0.10, cz)) - d * 0.095 * rentre
        for o in Pt.R.children:
            if o.name.startswith('gond'):
                o.rotation_euler.z = phase(u, 0.40, 1.0) * math.radians(100)
    ANIMS[Pt.R.name] = anim
    P.ouvrir(Pt.R, ouverture)
    return Pt.R


# ---------------------------------------------------------------- 2. le manoir

def _lanterne(parent, metal, x, z, y=-0.19):
    feu = lisse('flamme_lanterne', (1.0, 0.6, 0.15), 0.4, Emission_Color=(1.0, 0.50, 0.10, 1), Emission_Strength=7.0)
    brin(parent, metal, [(x, z + 0.20)] + volute(x, z + 0.25, 0.04, 1, -math.pi / 2, 1.0, 8), y + 0.05,
         [0.012, 0.005], 24, 6)
    O._tour(parent, metal, [(0.001, 0.20), (0.03, 0.185), (0.095, 0.12), (0.085, 0.11)], 6, (x, y, z), nom='toit')
    O._sphere(parent, feu, 0.035, (x, y, z + 0.01), 10, 8, (0.8, 0.8, 1.5))
    for i in range(6):
        a = TAU * i / 6
        O._tube(parent, metal, [(x + 0.075 * math.cos(a), y + 0.075 * math.sin(a), z + 0.11),
                                (x + 0.05 * math.cos(a), y + 0.05 * math.sin(a), z - 0.10)], 0.007, n=2, cotes=5)
    O._tour(parent, metal, [(0.065, -0.10), (0.055, -0.125), (0.02, -0.14), (0.015, -0.17), (0.001, -0.18)], 6,
            (x, y, z), nom='culot')
    L = bpy.data.lights.new('lanterne', 'POINT')
    L.energy, L.color, L.shadow_soft_size = 7.0, (1.0, 0.55, 0.18), 0.04
    o = O._lier(bpy.data.objects.new('lanterne', L))
    o.location = (x, y - 0.12, z)
    O._attacher(o, parent)


def porte_manoir(ouverture=0.0, graine=13):
    """La porte du manoir : portail à pignon, tourelles, rose d'or au tympan, lanternes et glycine."""
    c = ogive(1.22, 2.16, 1.35)
    Pt = Porte('porte-manoir', c, (1.0, 0.68, 0.20), graine)
    Pt.R['vue'] = 4.05
    g = Pt.g
    chene = peinture('chene_manoir', (0.24, 0.095, 0.032), 0.34, vernis=0.4)
    chene2 = peinture('chene_panneau', (0.34, 0.14, 0.045), 0.32, vernis=0.4)
    orv = lisse('or_manoir', (0.95, 0.62, 0.17), 0.22, 1.0)
    fer = lisse('fer_manoir', (0.10, 0.085, 0.07), 0.36, 1.0)
    st = pierre('blonde', (0.17, 0.115, 0.070), (0.46, 0.35, 0.21))
    st2 = pierre('blonde_claire', (0.30, 0.22, 0.135), (0.62, 0.50, 0.32))
    ardoise = lisse('ardoise_m', (0.035, 0.045, 0.115), 0.32, 0.3, Coat_Weight=0.5)
    Pt.planches(chene, 10)
    # ébrasement à trois voussures
    for k, (u0, u1, y) in enumerate(((0.0, 0.07, -0.05), (0.07, 0.15, -0.11), (0.15, 0.24, -0.16))):
        moulure(Pt.F, st if k % 2 == 0 else st2, c, [(u0, 0.10), (u0, y + 0.02), (u0 + 0.02, y), (u1 - 0.02, y),
                                                     (u1, y + 0.02), (u1, 0.10)])
    moulure(Pt.F, orv, c, [(0.068, -0.10), (0.072, -0.128), (0.086, -0.128), (0.09, -0.10)])
    # pignon plein au-dessus de l'arc
    apex = 2.98
    arc = [(x * (1 + 0.46 / 1.22), z + 0.24 * (z / 2.16) ** 3) for x, z in c if z >= 1.35]
    pign = [(-0.90, 1.70)] + [(-0.04, apex), (0.04, apex)] + [(0.90, 1.70)]
    plaque(Pt.F, st, pign + [(x, z) for x, z in reversed(arc) if abs(x) < 0.84], -0.07, 0.08, 0.012, 'pignon')
    for s in (-1, 1):
        brin(Pt.F, st2, [(s * 0.96, 1.66), (s * 0.02, 3.02)], -0.085, [0.05, 0.05], 2, 10)
        brin(Pt.F, ardoise, [(s * 1.00, 1.74), (s * 0.04, 3.10)], -0.04, [0.04, 0.04], 2, 10)
        for i in range(6):                          # crochets
            k = (i + 0.6) / 6.4
            x, z = s * (0.96 - 0.94 * k), 1.66 + 1.36 * k
            brin(Pt.F, st2, [(x + s * 0.02, z + 0.02)] + volute(x + s * 0.085, z + 0.075, 0.048, -s,
                                                               math.pi if s > 0 else 0, 0.9, 9), -0.085,
                 [0.030, 0.022, 0.012], 24, 8)
    etoile(Pt.F, orv, 0, 3.22, 0.16, -0.07, 4, 0.2)
    O._tube(Pt.F, orv, [(0, -0.06, 2.98), (0, -0.06, 3.14)], 0.012, n=2, cotes=8)
    # rose d'or au tympan
    zr = 2.52
    verres = [lumiere(f'rose_m{i}', col, (1.1, 2.6)) for i, col in
              enumerate(((1.0, 0.50, 0.04), (1.0, 0.72, 0.16), (1.0, 0.30, 0.02)))]
    disque(Pt.F, verres[1], 0.07, -0.10, zr, 0, 0.012, 32)
    for i in range(10):
        a = TAU * i / 10 + math.pi / 2
        pet = [(0.075, -0.018), (0.13, -0.045), (0.175, -0.035), (0.20, 0), (0.175, 0.035), (0.13, 0.045), (0.075, 0.018)]
        pts = [(u * math.cos(a) - v * math.sin(a), zr + u * math.sin(a) + v * math.cos(a)) for u, v in pet]
        plaque(Pt.F, verres[i % 2 * 2], pts, -0.085, -0.075, 0.002, 'petale')
        lisiere(Pt.F, orv, pts, -0.095, 0.009)
    for rr, e in ((0.078, 0.02), (0.235, 0.042), (0.285, 0.022)):
        torre(Pt.F, orv if rr < 0.28 else st2, rr, e, 0, -0.10, zr)
    for i in range(20):
        perle(Pt.F, orv, (0.258 * math.cos(TAU * i / 20), -0.10, zr + 0.258 * math.sin(TAU * i / 20)), 0.014, 8)
    # deux tourelles, leurs toits et leurs fenêtres allumées
    feu = lisse('fenetre', (1.0, 0.6, 0.2), 0.4, Emission_Color=(1.0, 0.55, 0.14, 1), Emission_Strength=3.5)
    for sx in (-1, 1):
        x = sx * 1.05
        ht = 2.22
        O._tour(Pt.F, st, [(0.22, 0), (0.22, 0.20), (0.18, 0.24), (0.165, ht), (0.215, ht + 0.07), (0.215, ht + 0.14)],
                8, (x, 0.0, 0), rot=(0, 0, math.pi / 8), nom='tour', angle=30)
        O._tour(Pt.F, ardoise, [(0.25, ht + 0.14), (0.15, ht + 0.34), (0.065, ht + 0.62), (0.001, ht + 0.98)], 8,
                (x, 0.0, 0), rot=(0, 0, math.pi / 8), nom='toit', angle=30)
        etoile(Pt.F, orv, x, ht + 1.07, 0.085, -0.02, 4, 0.22)
        for z in (0.30, 1.28, ht - 0.02):
            O._anneau(Pt.F, st2, 0.17, 0.055, 0.04, (x, 0, z), (0, 0, math.pi / 8), 8)
        for z in (1.86,):
            plaque(Pt.F, feu, [(x - 0.035, z), (x + 0.035, z), (x + 0.035, z + 0.13), (x, z + 0.19),
                               (x - 0.035, z + 0.13)], -0.17, -0.14, 0.003, 'baie')
            brin(Pt.F, fer, [(x, z), (x, z + 0.19)], -0.175, [0.007] * 2, 2, 5)
            brin(Pt.F, fer, [(x - 0.035, z + 0.08), (x + 0.035, z + 0.08)], -0.175, [0.007] * 2, 2, 5)
        _lanterne(Pt.F, fer, x, 1.10, -0.28)
    # glycine
    fleurs = [lisse(f'glycine{i}', col, 0.5, Emission_Color=(*col, 1), Emission_Strength=0.18) for i, col in
              enumerate(((0.22, 0.05, 0.50), (0.38, 0.12, 0.62), (0.55, 0.30, 0.75)))]
    vert = lisse('feuillage', (0.04, 0.12, 0.025), 0.55)
    for sx in (-1, 1):
        brin(Pt.F, lisse('sarment', (0.06, 0.035, 0.02), 0.7),
             [(sx * 1.24, 0.05), (sx * 1.18, 0.8), (sx * 1.27, 1.5), (sx * 1.08, 2.25), (sx * 0.74, 2.16),
              (sx * 0.52, 2.38)], -0.20, [0.025, 0.016, 0.006], 80, 7)
        for (x, z, n) in ((1.27, 1.62, 15), (1.14, 2.28, 17), (0.88, 2.17, 13), (0.64, 2.26, 10), (1.24, 0.95, 8)):
            x *= sx
            for i in range(n):
                k = i / n
                for j in range(3):
                    perle(Pt.F, fleurs[(i + j) % 3],
                          (x + g.uniform(-1, 1) * 0.07 * (1 - k * 0.75), -0.24 + g.uniform(-.03, .03),
                           z - k * 0.40 - g.uniform(0, 0.02)), 0.030 * (1 - k * 0.55), 7)
            for i in range(6):
                feuille(Pt.F, vert, x + g.uniform(-.09, .09), z + g.uniform(-0.02, 0.09), g.uniform(0, TAU), 0.085, -0.21)
    # marches
    for i, (w, z, y) in enumerate(((2.05, -0.022, -0.10), (2.35, -0.040, -0.20))):
        O._boite(Pt.F, st2, (w, 0.34 + 0.1 * i, 0.035), (0, y, z), 0.01, 2)
    # vantaux : panneaux en ogive, pentures en rinceaux, heurtoirs
    V = Pt.V
    for s in (-1, 1):
        x = s * 0.305
        for z0, z1, pointe in ((0.14, 0.74, False), (0.86, 1.46, True)):
            pts = [(x - 0.21, z0), (x + 0.21, z0), (x + 0.21, z1)]
            pts += [(x + 0.11, z1 + 0.13), (x, z1 + 0.19), (x - 0.11, z1 + 0.13)] if pointe else []
            pts += [(x - 0.21, z1)]
            plaque(V, chene2, pts, -0.048, -0.02, 0.016, 'panneau')
            lisiere(V, orv, pts, -0.052, 0.008)
        for z in (0.44, 1.16):
            for sz in (-1, 1):
                brin(V, fer, [(s * 0.59, z), (s * 0.45, z + sz * 0.015), (s * 0.34, z + sz * 0.10)]
                     + volute(s * 0.29, z + sz * 0.10, 0.052, s * sz, 0 if s > 0 else math.pi, 1.2, 10), -0.06,
                     [0.020, 0.015, 0.006], 60, 7)
            brin(V, fer, [(s * 0.59, z), (s * 0.40, z), (s * 0.20, z)], -0.06, [0.022, 0.014, 0.004], 30, 7)
        xm = s * 0.10
        disque(V, orv, 0.052, -0.07, 1.00, xm, 0.022, 24)
        torre(V, orv, 0.062, 0.017, xm, -0.095, 0.945, 40)
        perle(V, orv, (xm, -0.10, 1.01), 0.024, 12)
        for i in range(9):
            perle(V, orv, (s * 0.565, -0.03, 0.12 + 0.17 * i), 0.016, 8)
        etoile(V, orv, x, 1.54, 0.07, -0.062, 4, 0.22)
    plaque(V, orv, [(-0.014, 0.04), (0.014, 0.04), (0.014, 2.10), (-0.014, 2.10)], -0.056, -0.02, 0.005, 'joint')
    Pt.derriere()
    P.fendre(Pt)
    P.ouvrir(Pt.R, ouverture)
    return Pt.R


# ---------------------------------------------------------------- 3. le terrier

def porte_terrier(ouverture=0.0, graine=14):
    """La porte du terrier : petite et ronde, au flanc d'une butte moussue que tiennent de vieilles racines."""
    r, cz = 0.62, 0.64
    c = cercle(r, cz, 90)
    Pt = Porte('porte-terrier', c, (1.0, 0.62, 0.14), graine)
    Pt.pieds = (-0.38, 0.38)
    Pt.large = Pt.w
    Pt.R['vue'] = 3.75
    g = Pt.g
    bois = peinture('bois_miel', (0.55, 0.27, 0.075), 0.36, vernis=0.4)
    fer = lisse('fer', (0.17, 0.13, 0.09), 0.38, 1.0)
    orv = lisse('laiton_vieux', (0.72, 0.45, 0.12), 0.3, 1.0)
    ecorce = peinture('ecorce', (0.135, 0.070, 0.030), 0.65, 'tex-acajou.png', 1.4, 0.05, relief=1.0)
    terre = pierre('terre', (0.018, 0.010, 0.005), (0.075, 0.042, 0.020))
    mousses = [P.peinture(f'mousse_t{i}', col, 0.9, 'tex-mousse.png', 1.3, 0.0, relief=1.0) for i, col in
               enumerate(((0.10, 0.23, 0.020), (0.17, 0.33, 0.030), (0.06, 0.15, 0.022)))]
    Pt.planches(bois, 7)

    # la butte : un dôme bosselé percé à la forme de la porte
    def bord(a):                    # rayon extérieur selon l'angle, depuis le centre de la porte
        x, z = math.cos(a), math.sin(a)
        rx = 1.30 + 0.06 * math.sin(3 * a)
        rz = 1.52 + 0.12 * math.sin(2 * a + 1.0) + 0.05 * math.sin(7 * a)
        R_ = 1 / math.sqrt((x / rx) ** 2 + (z / rz) ** 2)
        if z < 0:
            R_ = min(R_, (cz - 0.0) / -z)
        return R_
    v, f = [], []
    na, nr = 120, 18
    for i in range(na + 1):
        a = -math.pi / 2 + TAU * i / na
        r0, r1 = r + 0.05, max(r + 0.10, bord(a))
        for j in range(nr + 1):
            k = j / nr
            rr = r0 + (r1 - r0) * k
            x, z = rr * math.cos(a), max(0.0, cz + rr * math.sin(a))
            y = -0.17 * math.sin(math.pi * min(1, k * 1.08)) ** 0.7 + 0.10 * k ** 3 - 0.02
            y += 0.06 * noise.noise(Vector((x * 3.1, z * 3.1, 0.3)))
            v.append((x, y, z))
    for i in range(na):
        for j in range(nr):
            a = i * (nr + 1) + j
            f.append((a, a + nr + 1, a + nr + 2, a + 1))
    O._maille('butte', v, f, terre, Pt.F, angle=70)
    # tapis de mousse en mille coussins
    for _ in range(1900):
        a = g.uniform(-math.pi / 2, 1.5 * math.pi)
        k = g.uniform(0.12, 1.0) ** 0.7
        r0, r1 = r + 0.12, bord(a)
        rr = r0 + max(0, r1 - r0) * k
        x, z = rr * math.cos(a), cz + rr * math.sin(a)
        if z < 0.04:
            continue
        y = -0.17 * math.sin(math.pi * min(1, (rr - r) / max(0.1, r1 - r) * 1.08)) ** 0.7 - 0.02 + 0.08 * k ** 3
        grumeau(Pt.F, mousses[int((noise.noise(Vector((x * 2.6, z * 2.6, 1.7))) + 0.5) * 2.999) % 3], (x, y - g.uniform(0, 0.02), z),
                g.uniform(0.024, 0.055), (1, 0.7, 0.9), 0.75, 2)
    vert = [lisse('brin_t', (0.08, 0.24, 0.025), 0.5), lisse('brin_t2', (0.20, 0.40, 0.05), 0.5)]
    for _ in range(260):                        # herbes folles sur la crête
        a = g.uniform(0.05, math.pi - 0.05)
        rr = bord(a) * g.uniform(0.86, 1.0)
        x, z = rr * math.cos(a), cz + rr * math.sin(a)
        d = g.uniform(-0.5, 0.5)
        l = g.uniform(0.07, 0.17)
        brin(Pt.F, vert[g.randrange(2)], [(x, z - 0.02), (x + d * l * 0.4, z + l * 0.7), (x + d * l, z + l)],
             g.uniform(-0.06, 0.03), [0.009, 0.005, 0.001], 8, 5)
    # cadre : anneau de bois taillé et racines qui l'étreignent
    moulure(Pt.F, ecorce, c, [(0.0, 0.08), (0.0, -0.13), (0.025, -0.17), (0.075, -0.19), (0.115, -0.15), (0.13, 0.08)])
    racines = (
        [(-1.38, 0.00), (-0.98, 0.28), (-0.82, 0.78), (-0.72, 1.28), (-0.38, 1.46), (0.02, 1.40), (0.30, 1.58),
         (0.42, 1.92), (0.30, 2.14), (0.14, 2.08)],
        [(1.40, 0.00), (1.00, 0.20), (0.86, 0.66), (0.76, 1.22), (0.48, 1.50), (0.05, 1.54), (-0.34, 1.68),
         (-0.62, 1.96), (-0.90, 1.92), (-0.90, 1.74)],
        [(-0.98, 0.28), (-1.12, 0.62), (-1.28, 0.90), (-1.24, 1.14), (-1.12, 1.10)],
        [(0.86, 0.66), (1.14, 0.94), (1.16, 1.32), (1.32, 1.44)],
        [(-0.72, 1.28), (-0.98, 1.48), (-1.00, 1.70)],
        [(0.98, 0.20), (0.74, 0.08), (0.56, 0.03)])
    for i, pts in enumerate(racines):
        gros = 0.115 if i < 2 else 0.055
        racine_noueuse(Pt.F, ecorce, pts, -0.185 - 0.01 * (i % 2), [gros, gros * 0.75, gros * 0.45, 0.012], i)
        if i < 2:
            racine_noueuse(Pt.F, ecorce, [(x + 0.07, z + 0.03) for x, z in pts[1:7]], -0.20, [0.04, 0.03, 0.008], i + 9)
    # champignons, chaumière du toit, cailloux
    chap = [lisse('chapeau_r', (0.65, 0.045, 0.012), 0.22, Coat_Weight=0.8),
            lisse('chapeau_o', (0.72, 0.30, 0.055), 0.3, Coat_Weight=0.5)]
    pied = lisse('pied', (0.72, 0.62, 0.45), 0.5, Subsurface_Weight=0.3)
    for x, y, z, h, R_, k in ((-1.06, -0.36, 0.0, 0.34, 0.15, 0), (-0.86, -0.46, 0.0, 0.17, 0.085, 0),
                              (-1.28, -0.34, 0.0, 0.14, 0.07, 0), (0.93, -0.44, 0.0, 0.16, 0.09, 1),
                              (1.10, -0.36, 0.0, 0.25, 0.11, 1), (-0.62, -0.17, 1.66, 0.13, 0.085, 1),
                              (-0.48, -0.17, 1.72, 0.09, 0.055, 1), (0.80, -0.18, 1.62, 0.11, 0.075, 0)):
        O._tube(Pt.F, pied, [(x, y, z), (x + 0.012, y, z + h * 0.55), (x - 0.006, y, z + h)],
                [R_ * 0.34, R_ * 0.22, R_ * 0.24], n=8, cotes=10)
        O._tour(Pt.F, chap[k], [(0.02, -0.012), (R_ * 0.93, -0.008), (R_, 0.012), (R_ * 0.8, R_ * 0.5),
                                (R_ * 0.45, R_ * 0.74), (0.001, R_ * 0.80)], 28, (x, y, z + h - 0.01), nom='chapeau')
        if k == 0:
            for i in range(11):
                a, e = g.uniform(0, TAU), g.uniform(0.35, 1.25)
                perle(Pt.F, pied, (x + R_ * 0.9 * math.cos(a) * math.cos(e), y + R_ * 0.9 * math.sin(a) * math.cos(e),
                                   z + h - 0.01 + R_ * 0.76 * math.sin(e)), R_ * g.uniform(0.07, 0.13), 8)
    st = pierre()
    for x, y, s_ in ((0.0, -0.34, 0.15), (0.17, -0.58, 0.12), (-0.04, -0.80, 0.14), (-0.62, -0.28, 0.09),
                     (0.66, -0.26, 0.10)):
        grumeau(Pt.F, st, (x, y, -0.015), s_, (1.5, 1.0, 0.28), 0.25)
    Pt.seuil(terre)
    _lanterne(Pt.F, fer, 0.98, 1.04, -0.36)
    brin(Pt.F, fer, [(0.80, 0.92), (0.82, 1.26), (0.92, 1.36), (0.98, 1.29)], -0.30, [0.016, 0.012], 30, 8)
    # le vantail : cerclage, fenêtre ronde, pentures, anneau
    moulure(Pt.V, fer, cercle(r - 0.075, cz), [(-0.022, -0.02), (-0.022, -0.042), (0.022, -0.042), (0.022, -0.02)])
    for x, z in cercle(r - 0.075, cz, 22):
        if z > 0.04:
            perle(Pt.V, orv, (x, -0.046, z), 0.011, 8)
    vitre = lumiere('vitre_terrier', (1.0, 0.55, 0.08), (1.6, 3.4))
    disque(Pt.V, vitre, 0.15, -0.04, cz + 0.17, 0, 0.006, 40)
    for a in (0, math.pi / 2):
        brin(Pt.V, orv, [(-0.15 * math.cos(a), cz + 0.17 - 0.15 * math.sin(a)),
                         (0.15 * math.cos(a), cz + 0.17 + 0.15 * math.sin(a))], -0.052, [0.013] * 2, 2, 8)
    torre(Pt.V, orv, 0.16, 0.04, 0, -0.05, cz + 0.17)
    torre(Pt.V, ecorce, 0.20, 0.035, 0, -0.04, cz + 0.17)
    for z in (cz - 0.20, cz + 0.30):
        P._penture(Pt, fer, -math.sqrt(max(0, r ** 2 - (z - cz) ** 2)) + 0.02, -0.24, z, 0.052)
    P._anneau_porte(Pt, orv, 0.34, cz - 0.17, 0.065)
    Pt.derriere()
    P.ouvrir(Pt.R, ouverture)
    return Pt.R


# ---------------------------------------------------------------- 4. le livre

def porte_livre(ouverture=0.0, graine=15):
    """La porte-livre : un grand volume relié debout entre les rayons ; le fermoir saute, la couverture s'ouvre,
    puis les pages tournent l'une après l'autre."""
    w, h = 1.24, 2.34
    c = [(-w / 2, 0.0), (-w / 2, h / 2), (-w / 2, h - 0.01), (-w / 2 + 0.01, h), (0, h), (w / 2 - 0.01, h),
         (w / 2, h - 0.01), (w / 2, h / 2), (w / 2, 0.0)]
    Pt = Porte('porte-livre', c, (1.0, 0.76, 0.36), graine)
    Pt.R['vue'] = 3.55
    g = Pt.g
    cuir, nt, b = M._nouvelle('p_cuir_livre')
    M._set(b, Base_Color=(0.125, 0.008, 0.014, 1), Roughness=0.34, Coat_Weight=0.35, Coat_Roughness=0.25)
    vo = M._n(nt, 'ShaderNodeTexVoronoi', feature='SMOOTH_F1')
    vo.inputs['Scale'].default_value = 55
    nt.links.new(M._coord(nt), vo.inputs['Vector'])
    pat = M._bruit(nt, M._coord(nt), 2.5, 6, 0.65, 0.6)
    nt.links.new(M._rampe(nt, pat, ((0.36, (0.045, 0.003, 0.006)), (0.62, (0.18, 0.012, 0.018)))), b.inputs['Base Color'])
    M._relief(nt, b, vo.outputs['Distance'], 0.45, 0.008)
    orv = lisse('or_livre', (0.95, 0.60, 0.15), 0.24, 1.0)
    papier = lisse('papier', (0.72, 0.56, 0.32), 0.75)
    encre = lisse('encre', (0.10, 0.055, 0.025), 0.7)
    bois = acajou('rayon', (0.20, 0.065, 0.025))
    # les rayonnages
    teintes = [lisse(f'dos{i}', col, 0.42, Coat_Weight=0.3) for i, col in enumerate(
        ((0.15, 0.012, 0.012), (0.012, 0.06, 0.035), (0.012, 0.022, 0.10), (0.17, 0.075, 0.012), (0.07, 0.015, 0.075),
         (0.30, 0.19, 0.07), (0.015, 0.085, 0.10)))]

    def rangee(x0, x1, z, haut_max, y=-0.02):
        x = x0
        while x < x1 - 0.035:
            lg = min(g.uniform(0.045, 0.095), x1 - x)
            hh = g.uniform(haut_max * 0.62, haut_max)
            penche = g.random() < 0.08 and x + lg + 0.07 < x1
            rot = math.radians(13) if penche else 0.0
            m = teintes[g.randrange(len(teintes))]
            cx = x + lg / 2 + (0.035 if penche else 0)
            O._boite(Pt.F, m, (lg - 0.007, 0.16, hh), (cx, y + g.uniform(-.015, .015), z + hh / 2), 0.012, 2, (0, rot, 0))
            if not penche:
                for k in (0.18, 0.80):
                    O._boite(Pt.F, orv, (lg - 0.004, 0.165, 0.009), (cx, y, z + hh * k), 0.003, 1)
                if g.random() < 0.45:
                    etoile(Pt.F, orv, cx, z + hh * 0.52, lg * 0.28, y - 0.085, 4, 0.35)
            x += lg + (0.065 if penche else 0)
    for sx in (-1, 1):
        x0, x1 = sorted((sx * (w / 2 + 0.085), sx * 1.12))
        for z in (0.06, 0.50, 0.94, 1.38, 1.82, 2.26):
            rangee(x0, x1, z + 0.02, 0.36)
            O._boite(Pt.F, bois, (0.47, 0.24, 0.045), ((x0 + x1) / 2, -0.03, z), 0.008, 2)
        for x in (sx * (w / 2 + 0.05), sx * 1.15):
            O._boite(Pt.F, bois, (0.075, 0.28, 2.74), (x, -0.03, 1.37), 0.016, 3)
            for z in (0.16, 2.72):
                perle(Pt.F, orv, (x, -0.185, z), 0.03, 14)
    O._boite(Pt.F, bois, (2.40, 0.30, 0.09), (0, -0.04, h + 0.40), 0.02, 3)
    O._boite(Pt.F, bois, (2.52, 0.34, 0.06), (0, -0.05, h + 0.47), 0.02, 3)
    rangee(-w / 2 - 0.04, w / 2 + 0.04, h + 0.075, 0.27)
    O._boite(Pt.F, bois, (w + 0.10, 0.26, 0.055), (0, -0.03, h + 0.045), 0.012, 2)
    # piles de livres au pied et au sommet
    for x, y, z, n, s_ in ((-0.90, -0.30, 0.0, 4, 1), (0.95, -0.34, 0.0, 3, 1), (-0.55, -0.03, h + 0.50, 2, 0.8),
                           (0.70, -0.03, h + 0.50, 3, 0.8)):
        for i in range(n):
            lx, hz = g.uniform(0.30, 0.42) * s_, g.uniform(0.055, 0.085) * s_
            rot = (0, 0, g.uniform(-0.22, 0.22))
            O._boite(Pt.F, teintes[g.randrange(len(teintes))], (lx, 0.24 * s_, hz), (x, y, z + hz / 2), 0.012, 2, rot)
            O._boite(Pt.F, papier, (lx * 0.94, 0.245 * s_, hz * 0.68), (x + 0.012, y - 0.004, z + hz / 2), 0.004, 1, rot)
            z += hz
    Pt.seuil(bois)

    # les pages : cinq feuillets qui attendent derrière la couverture
    pages = []
    for k in range(5):
        y = 0.020 + 0.016 * k
        piv = pivot(Pt.R, f'feuillet{k}', -w / 2 + 0.01, y, 0)
        nx, larg = 24, w - 0.03 - 0.006 * k
        v, f = [], []
        for i in range(nx + 1):
            x = larg * i / nx
            for z in (0.035, h / 3, 2 * h / 3, h - 0.035 - 0.004 * k):
                v.append((x, 0.0, z))
        for i in range(nx):
            for j in range(3):
                a = i * 4 + j
                f.append((a, a + 4, a + 5, a + 1))
        o = O._maille('feuillet', v, f, papier, piv, angle=70)
        lignes = []
        # une enluminure différente à chaque feuillet : on les voit tourner une à une
        rouge, bleu_e = lisse('enlum_r', (0.35, 0.02, 0.012), 0.45), lisse('enlum_b', (0.012, 0.07, 0.24), 0.45)
        xm, zm = larg * 0.52, h * 0.62
        enl = (rouge, bleu_e, orv)[k % 3]
        for rr in (0.34, 0.30):
            lignes.append(brin(piv, orv if rr > 0.32 else enl, [(xm + rr * math.cos(TAU * i / 48),
                          zm + rr * math.sin(TAU * i / 48)) for i in range(49)], -0.004, [0.008, 0.008], 80, 5))
        n_ = (8, 5, 12, 6, 16)[k]
        for i in range(n_):
            a = TAU * i / n_ + math.pi / 2
            lignes.append(brin(piv, (enl, orv)[i % 2], [(xm, zm), (xm + 0.13 * math.cos(a + 0.35), zm + 0.13 * math.sin(a + 0.35)),
                          (xm + 0.28 * math.cos(a), zm + 0.28 * math.sin(a))], -0.005, [0.006, 0.022, 0.001], 24, 6))
        for j in range(22):                       # des lignes d'écriture illisible
            z = h - 0.22 - j * 0.092
            if abs(z - zm) < 0.40:
                continue
            x = 0.12
            while x < larg - 0.16:
                lg = g.uniform(0.03, 0.11)
                lignes.append(brin(piv, encre, [(x, z), (min(x + lg, larg - 0.1), z + g.uniform(-.006, .006))], -0.003,
                                   [0.0055, 0.0045], 4, 4))
                x += lg + 0.028
        pages.append((piv, o, [v_.co.copy() for v_ in o.data.vertices],
                      [(l, [v_.co.copy() for v_ in l.data.vertices]) for l in lignes]))

    # la couverture
    V = Pt.V
    O._boite(V, cuir, (w - 0.012, 0.075, h - 0.012), (0, -0.04, h / 2), 0.022, 3)
    O._boite(V, cuir, (0.16, 0.115, h - 0.004), (-w / 2 + 0.085, -0.045, h / 2), 0.052, 4)
    for z in (0.20, 0.62, h / 2 + 0.05, h - 0.62, h - 0.20):
        O._boite(V, cuir, (0.185, 0.14, 0.055), (-w / 2 + 0.085, -0.048, z), 0.022, 3)
        O._boite(V, orv, (0.19, 0.145, 0.009), (-w / 2 + 0.085, -0.048, z + 0.038), 0.003, 1)
        O._boite(V, orv, (0.19, 0.145, 0.009), (-w / 2 + 0.085, -0.048, z - 0.038), 0.003, 1)
    y = -0.082
    for dx, e in ((0.075, 0.012), (0.115, 0.006)):     # encadrements dorés
        x0, x1, z0, z1 = -w / 2 + 0.14 + dx, w / 2 - dx, dx + 0.02, h - dx - 0.02
        brin(V, orv, [(x0, z0), (x1, z0)], y, [e] * 2, 2, 8)
        brin(V, orv, [(x0, z1), (x1, z1)], y, [e] * 2, 2, 8)
        brin(V, orv, [(x0, z0), (x0, z1)], y, [e] * 2, 2, 8)
        brin(V, orv, [(x1, z0), (x1, z1)], y, [e] * 2, 2, 8)
    for x, sx in ((-w / 2 + 0.20, 1), (w / 2 - 0.035, -1)):      # coins de laiton
        for z, sz in ((0.035, 1), (h - 0.035, -1)):
            plaque(V, orv, [(x, z), (x + sx * 0.23, z), (x + sx * 0.18, z + sz * 0.035), (x + sx * 0.10, z + sz * 0.05),
                            (x + sx * 0.05, z + sz * 0.10), (x + sx * 0.035, z + sz * 0.18), (x, z + sz * 0.23)],
                   -0.105, -0.07, 0.01, 'coin')
            for a, b_ in ((0.045, 0.045), (0.15, 0.018), (0.018, 0.15)):
                perle(V, orv, (x + sx * a, -0.107, z + sz * b_), 0.014, 10)
    xm, zm = 0.07, h * 0.60
    for i in range(16):
        a = TAU * i / 16
        l = 0.30 if i % 2 == 0 else 0.215
        plaque(V, orv, [(xm + rr * math.cos(a + d), zm + rr * math.sin(a + d)) for rr, d in
                        ((0.13, -0.10), (l, 0), (0.13, 0.10))], -0.092, -0.07, 0.004, 'rayon')
    for rr, e in ((0.145, 0.028), (0.105, 0.012)):
        torre(V, orv, rr, e, xm, -0.09, zm)
    gemme = lisse('rubis_livre', (0.05, 0.25, 0.55), 0.04, Transmission_Weight=0.4, IOR=1.7, Coat_Weight=1.0,
                  Emission_Color=(0.02, 0.18, 0.5, 1), Emission_Strength=0.7)
    O._sphere(V, gemme, 0.085, (xm, -0.085, zm), 10, 6, (1, 0.55, 1))
    for sz in (1, -1):
        z = zm + sz * 0.52
        for sx in (-1, 1):
            brin(V, orv, [(xm, z - sz * 0.14), (xm + sx * 0.03, z), (xm + sx * 0.14, z + sz * 0.05)]
                 + volute(xm + sx * 0.18, z - sz * 0.005, 0.068, -sx * sz, math.pi / 2 * sz, 1.15, 14), -0.09,
                 [0.017, 0.013, 0.004], 70, 8)
        etoile(V, orv, xm, z + sz * 0.09, 0.075, -0.075, 4, 0.22)
    plaque(V, orv, [(-0.22, 0.30), (0.36, 0.30), (0.39, 0.36), (0.36, 0.42), (-0.22, 0.42), (-0.25, 0.36)], -0.092,
           -0.07, 0.008, 'cartouche')
    plaque(V, cuir, [(-0.18, 0.325), (0.32, 0.325), (0.32, 0.395), (-0.18, 0.395)], -0.096, -0.08, 0.004, 'champ')
    for x in (-0.08, 0.07, 0.22):
        etoile(V, orv, x, 0.36, 0.032, -0.095, 4, 0.3)
    # le fermoir
    fermoir = pivot(V, 'fermoir', w / 2 - 0.015, -0.10, h * 0.46)
    plaque(fermoir, cuir, [(-0.24, -0.06), (0.03, -0.06), (0.03, 0.06), (-0.24, 0.06)], -0.02, 0.012, 0.012, 'sangle')
    disque(fermoir, orv, 0.085, -0.03, 0, -0.23, 0.022, 32)
    torre(fermoir, orv, 0.055, 0.012, -0.23, -0.055, 0, 32)
    noir = lisse('trou', (0.002, 0.001, 0.001), 0.8)
    perle(fermoir, noir, (-0.23, -0.056, 0.006), 0.018, 12)
    plaque(fermoir, noir, [(-0.238, 0.006), (-0.222, 0.006), (-0.217, -0.035), (-0.243, -0.035)], -0.06, -0.05, 0)
    for z in (-0.04, 0.04):
        perle(fermoir, orv, (-0.01, -0.025, z), 0.014, 8)
    Pt.derriere()

    def courbure(x, larg, u):
        k = x / larg
        return 0.30 * math.sin(math.pi * u) * math.sin(math.pi * k) + 0.09 * math.sin(math.pi * u) * k * k

    def anim(u):
        fermoir.location.x = w / 2 - 0.015 + 0.10 * phase(u, 0.0, 0.18)
        fermoir.rotation_euler.y = math.radians(75) * phase(u, 0.02, 0.22)
        for o in Pt.R.children:
            if o.name.startswith('gond'):
                o.rotation_euler.z = phase(u, 0.10, 0.46) * math.radians(97)
        for k, (piv, o, base, lignes) in enumerate(pages):
            t = phase(u, 0.24 + 0.115 * k, 0.52 + 0.115 * k)
            piv.rotation_euler.z = t * math.radians(96)
            larg = w - 0.03 - 0.006 * k
            for ob, b0 in [(o, base)] + lignes:
                for vert, q in zip(ob.data.vertices, b0):
                    vert.co = Vector((q.x, q.y - courbure(min(max(q.x, 0), larg), larg, t), q.z))
                ob.data.update()
    ANIMS[Pt.R.name] = anim
    P.ouvrir(Pt.R, ouverture)
    return Pt.R


# ---------------------------------------------------------------- 5. le hublot des abysses

def porte_hublot(ouverture=0.0, graine=16):
    """Le hublot des abysses : cuivre riveté, vitre bombée sur les grands fonds ; les taquets basculent, le volant
    tourne, l'écoutille pivote."""
    r, cz = 0.90, 1.18
    c = cercle(r, cz, 110)
    Pt = Porte('porte-hublot', c, (0.04, 0.55, 0.80), graine)
    Pt.pieds = (-0.62, 0.62)
    Pt.large = Pt.w
    Pt.R['vue'] = 4.05
    g = Pt.g
    cuivre = martele('cuivre_hublot', (0.55, 0.17, 0.055), 0.34, 38, 0.2)
    laiton = lisse('laiton_hublot', (0.74, 0.48, 0.13), 0.24, 1.0)
    vdg = lisse('vert_de_gris', (0.06, 0.36, 0.27), 0.7, 0.35)
    fonte = lisse('fonte_h', (0.055, 0.060, 0.065), 0.42, 1.0)
    nacre = lisse('nacre_h', (0.85, 0.62, 0.50), 0.25, 0.0, Coat_Weight=1.0)
    corail = lisse('corail', (0.75, 0.085, 0.045), 0.4, Coat_Weight=0.4)
    # socle et tuyaux (la silhouette)
    for s in (-1, 1):
        for z, ray, dy, xf in ((1.90, 0.085, 0.03, 1.42), (1.55, 0.045, -0.02, 1.30)):
            pts = [(s * 0.80, dy, z - 0.12), (s * 1.08, dy, z + 0.02), (s * 1.22, dy, z + 0.22),
                   (s * (xf - 0.14), dy, z + 0.50), (s * xf, dy, z + 0.48)]
            if ray < 0.06:
                pts = [(s * 0.90, dy, z - 0.25), (s * 1.18, dy, z - 0.30), (s * 1.26, dy, z - 0.70),
                       (s * 1.24, dy, 0.30), (s * 1.24, dy, -0.02)]
            O._tube(Pt.F, cuivre, pts, ray, n=40, cotes=16)
            for i in (0, -1):
                q = Vector(pts[i])
                d = (Vector(pts[i]) - Vector(pts[1 if i == 0 else -2])).normalized()
                O._tube(Pt.F, laiton, [tuple(q - d * 0.04), tuple(q + d * 0.03)], ray * 1.4, n=2, cotes=16)
        O._boite(Pt.F, fonte, (0.40, 0.36, 0.26), (s * 0.72, -0.02, 0.11), 0.03, 3)
        O._boite(Pt.F, laiton, (0.44, 0.38, 0.045), (s * 0.72, -0.02, 0.25), 0.012, 2)
        for x in (s * 0.60, s * 0.84):
            disque(Pt.F, laiton, 0.026, -0.205, 0.11, x, 0.014, 14)
    # manomètres
    email = lisse('cadran', (0.80, 0.70, 0.48), 0.25, 0.0, Coat_Weight=1.0)
    noir = lisse('trou', (0.002, 0.001, 0.001), 0.8)
    aiguilles = []
    for k, (x, z, R_) in enumerate(((-1.06, 2.22, 0.17), (1.14, 0.88, 0.125))):
        disque(Pt.F, laiton, R_, -0.10, z, x, 0.07, 40)
        disque(Pt.F, email, R_ * 0.78, -0.118, z, x, 0.014, 40)
        for i in range(11):
            a = math.radians(225 - 27 * i)
            brin(Pt.F, noir, [(x + R_ * 0.72 * math.cos(a), z + R_ * 0.72 * math.sin(a)),
                              (x + R_ * 0.57 * math.cos(a), z + R_ * 0.57 * math.sin(a))], -0.121, [0.004] * 2, 2, 5)
        piv = pivot(Pt.F, f'aig{k}', x, -0.135, z)
        plaque(piv, lisse('rouge_aig', (0.5, 0.02, 0.01), 0.3), [(-0.012, -0.02), (0.012, -0.02), (0.002, R_ * 0.68),
                                                                  (-0.002, R_ * 0.68)], 0, 0.006, 0.001)
        piv.rotation_euler.y = -0.9 + k
        aiguilles.append(piv)
        perle(Pt.F, laiton, (x, -0.14, z), R_ * 0.11, 10)
    # la collerette
    moulure(Pt.F, cuivre, c, [(0.0, 0.10), (0.0, -0.08), (0.025, -0.14), (0.065, -0.16), (0.095, -0.13),
                              (0.20, -0.13), (0.235, -0.16), (0.275, -0.14), (0.29, 0.10), (0.0, 0.10)])
    moulure(Pt.F, laiton, c, [(0.005, -0.08), (0.01, -0.145), (0.035, -0.165), (0.045, -0.13)])
    for i in range(30):
        a = TAU * (i + 0.5) / 30
        x, z = (r + 0.148) * math.cos(a), cz + (r + 0.148) * math.sin(a)
        if z > 0.08:
            perle(Pt.F, laiton, (x, -0.135, z), 0.032, 14)
    # concrétions : anatifes, coquilles, étoile de mer, corail
    for a0, n in ((math.radians(128), 24), (math.radians(325), 20), (math.radians(40), 9)):
        for _ in range(n):
            a = a0 + g.gauss(0, 0.17)
            rr = r + g.uniform(0.17, 0.30)
            x, z = rr * math.cos(a), cz + rr * math.sin(a)
            s_ = g.uniform(0.018, 0.045)
            O._tour(Pt.F, nacre if g.random() < 0.35 else vdg, [(s_, 0), (s_ * 0.75, s_ * 0.8), (s_ * 0.35, s_ * 0.95),
                                                              (s_ * 0.2, s_ * 0.5)], 10, (x, -0.13, z), rot=FACE,
                    nom='anatife', fond=False)
        for _ in range(n // 3):
            a = a0 + g.gauss(0, 0.2)
            grumeau(Pt.F, vdg, ((r + 0.22) * math.cos(a), -0.12, cz + (r + 0.22) * math.sin(a)), g.uniform(.03, .06),
                    (1, 0.4, 1), 0.6, 2)

    def branche(x, z, a, l, e, n):
        x2, z2 = x + l * math.cos(a), z + l * math.sin(a)
        brin(Pt.F, corail, [(x, z), ((x + x2) / 2 + g.uniform(-.02, .02), (z + z2) / 2), (x2, z2)], -0.17,
             [e, e * 0.75], 10, 7)
        perle(Pt.F, corail, (x2, -0.17, z2), e * 0.8, 8)
        if n > 0:
            for d in (-0.55, 0.5):
                branche(x2, z2, a + d + g.uniform(-.2, .2), l * 0.72, e * 0.7, n - 1)
    branche(-1.04, 0.25, math.radians(112), 0.23, 0.032, 3)
    branche(-0.92, 0.25, math.radians(80), 0.13, 0.022, 2)
    branche(0.98, 0.22, math.radians(68), 0.14, 0.025, 2)
    mer = lisse('etoile_mer', (0.85, 0.24, 0.025), 0.45)
    etoile(Pt.F, mer, 0.88, 2.02, 0.17, -0.17, 5, 0.42, math.pi / 2 + 0.3)
    for i in range(5):
        a = math.pi / 2 + 0.3 + TAU * i / 5
        for k in range(1, 5):
            perle(Pt.F, nacre, (0.88 + k * 0.028 * math.cos(a), -0.20, 2.02 + k * 0.028 * math.sin(a)),
                  0.013 - k * 0.0018, 7)
    # l'écoutille
    V = Pt.V
    zv, rv = cz + 0.10, 0.52

    def couronne(parent, mat, r0, r1, y0, y1, nom):
        for i in range(8):
            plaque(parent, mat, P._secteur(0, cz if nom == 'porte' else zv, r0, r1, TAU * i / 8, TAU * (i + 1) / 8, 14),
                   y0, y1, 0, nom)
    # porte annulaire autour de la vitre (le centre reste ouvert sur le verre)
    bm_pts = []
    for i in range(96):
        a = TAU * i / 96
        bm_pts.append(a)
    v, f = [], []
    for a in bm_pts:
        x, z = math.cos(a), math.sin(a)
        v += [(rv * x, -0.06, zv + rv * z), ((r - 0.012) * x, -0.06, cz + (r - 0.012) * z),
              ((r - 0.012) * x, 0.02, cz + (r - 0.012) * z), (rv * x, 0.02, zv + rv * z)]
    for i in range(96):
        a, b_ = 4 * i, 4 * ((i + 1) % 96)
        for k in range(4):
            f.append((a + k, a + (k + 1) % 4, b_ + (k + 1) % 4, b_ + k))
    O._maille('ecoutille', v, f, cuivre, V, angle=30)
    torre(V, laiton, r - 0.05, 0.045, 0, -0.07, cz, 110)
    for e, ey, m in ((0.085, -0.085, laiton), (0.030, -0.135, cuivre)):
        torre(V, m, rv + 0.015, e, 0, ey, zv, 96)
    for i in range(20):
        a = TAU * i / 20
        perle(V, cuivre, ((rv + 0.05) * math.cos(a), -0.125, zv + (rv + 0.05) * math.sin(a)), 0.021, 10)
    # la vitre : les abysses, vus à travers le verre bombé
    abysse = clarte('vitre_abysses', (0.04, 0.45, 0.80), 1.0, fichier_monde('hublot'), 0.15)
    abysse['f0'], abysse['f1'], abysse['plein'] = 0.42, 1.25, 0.4
    abysse.node_tree.nodes['em'].inputs['Strength'].default_value = 0.42
    v, f, uvs = [], [], []
    na, nr = 72, 10
    for j in range(nr + 1):
        k = j / nr
        for i in range(na):
            a = TAU * i / na
            v.append((rv * k * math.cos(a), -0.055 - 0.075 * math.sqrt(max(0, 1 - k * k)), zv + rv * k * math.sin(a)))
            uvs.append((0.5 + 0.48 * k * math.cos(a), 0.45 + 0.32 * k * math.sin(a)))
    for j in range(nr):
        for i in range(na):
            a, b_ = j * na + i, j * na + (i + 1) % na
            f.append((a, a + na, b_ + na, b_))
    o = O._maille('vitre', v, f, abysse, V, angle=80)
    uv = o.data.uv_layers.new(name='uv')
    for boucle in o.data.loops:
        uv.data[boucle.index].uv = uvs[boucle.vertex_index]
    reflet = lisse('reflet', (0.6, 0.9, 1.0), 0.05, 0.0, Emission_Color=(0.6, 0.9, 1.0, 1), Emission_Strength=0.35)
    for a0, a1, k, e in ((1.85, 2.70, 0.80, 0.016), (2.85, 3.05, 0.80, 0.010), (5.0, 5.45, 0.86, 0.007)):
        O._tube(V, reflet, [(rv * k * math.cos(a), -0.06 - 0.075 * math.sqrt(1 - k * k), zv + rv * k * math.sin(a))
                            for a in [a0 + (a1 - a0) * i / 6 for i in range(7)]], [0.001, e, 0.001], n=30, cotes=6)
    # taquets
    taquets = []
    for i in range(6):
        a = TAU * i / 6 + math.pi / 6
        x, z = (r - 0.085) * math.cos(a), cz + (r - 0.085) * math.sin(a)
        piv = pivot(V, f'taquet{i}', x, -0.10, z)
        d = Vector((math.cos(a), 0, math.sin(a)))
        O._tube(piv, laiton, [(0, 0, 0), tuple(d * 0.08 + Vector((0, -0.07, 0))), tuple(d * 0.16 + Vector((0, -0.06, 0)))],
                [0.034, 0.028, 0.030], n=14, cotes=12)
        perle(piv, cuivre, tuple(d * 0.165 + Vector((0, -0.06, 0))), 0.046, 14)
        disque(V, fonte, 0.062, -0.085, z, x, 0.03, 20)
        perle(piv, laiton, (0, -0.02, 0), 0.028, 10)
        taquets.append((piv, i))
    # volant en bas
    volant = pivot(V, 'volant', 0, -0.15, cz - 0.62)
    torre(volant, laiton, 0.17, 0.042, 0, 0, 0, 56)
    for i in range(6):
        a = TAU * i / 6
        d = Vector((math.cos(a), 0, math.sin(a)))
        O._tube(volant, laiton, [(0, 0, 0), tuple(d * 0.17)], 0.018, n=2, cotes=10)
        perle(volant, cuivre, tuple(d * 0.205), 0.026, 10)
    disque(volant, cuivre, 0.062, -0.025, 0, 0, 0.035, 28)
    perle(volant, laiton, (0, -0.045, 0), 0.025, 12)
    O._tube(V, fonte, [(0, -0.05, cz - 0.62), (0, -0.15, cz - 0.62)], 0.035, n=2, cotes=12)
    # charnière
    for dz in (0.30, -0.30):
        plaque(V, laiton, [(-r + 0.01, cz + dz - 0.07), (-0.60, cz + dz - 0.035), (-0.58, cz + dz),
                           (-0.60, cz + dz + 0.035), (-r + 0.01, cz + dz + 0.07)], -0.10, -0.06, 0.014, 'charniere')
    O._tour(Pt.F, laiton, [(0.001, 0), (0.045, 0.02), (0.05, 0.80), (0.045, 0.82), (0.001, 0.85)], 20,
            (-r - 0.04, -0.17, cz - 0.42), nom='axe')
    Pt.derriere()
    bulle_m = P.bulle()
    bulles = []
    for x, y, z, R_ in ((-1.22, -0.2, 1.05, 0.045), (-1.30, -0.2, 1.22, 0.025), (1.10, -0.3, 2.35, 0.055),
                        (1.25, -0.25, 2.55, 0.03), (-0.62, -0.25, 2.38, 0.035), (1.33, -0.2, 1.45, 0.022)):
        bulles.append((O._sphere(Pt.F, bulle_m, R_, (x, y, z), 20, 14), z))

    def anim(u):
        for piv, i in taquets:
            piv.rotation_euler.y = phase(u, 0.02 + 0.02 * i, 0.24 + 0.02 * i) * math.radians(80)
        volant.rotation_euler.y = -phase(u, 0.05, 0.42) * math.radians(300)
        aiguilles[0].rotation_euler.y = -0.9 + 3.4 * phase(u, 0, 0.7)
        aiguilles[1].rotation_euler.y = 0.1 - 2.6 * phase(u, 0.1, 0.8)
        for o, z in bulles:
            o.location.z = z + 0.22 * u
        for o in Pt.R.children:
            if o.name.startswith('gond'):
                o.rotation_euler.z = phase(u, 0.34, 1.0) * math.radians(100)
    ANIMS[Pt.R.name] = anim
    P.ouvrir(Pt.R, ouverture)
    return Pt.R


# ---------------------------------------------------------------- 6. la porte d'eau

def porte_eau(ouverture=0.0, graine=17):
    """La porte d'eau : faïences, robinetterie de laiton et un rideau d'eau vive qui s'écarte à deux mains."""
    w, h, zs = 1.34, 2.56, 1.78
    c = ogive(w, h, zs)
    c = [(-w / 2, 0.0), (-w / 2, zs / 2)] + [(-w / 2 * math.cos(math.pi * i / 48),
                                                  zs + w / 2 * math.sin(math.pi * i / 48)) for i in range(49)] + \
        [(w / 2, zs / 2), (w / 2, 0.0)]
    h = zs + w / 2
    Pt = Porte('porte-eau', c, (0.06, 0.78, 0.66), graine)
    Pt.R['vue'] = 3.45
    g = Pt.g
    blanc = lisse('faience', (0.74, 0.80, 0.80), 0.08, Coat_Weight=1.0, Coat_Roughness=0.03)
    bleu = lisse('faience_bleue', (0.012, 0.085, 0.27), 0.08, Coat_Weight=1.0, Coat_Roughness=0.03)
    turq = lisse('faience_turq', (0.02, 0.30, 0.32), 0.08, Coat_Weight=1.0, Coat_Roughness=0.03)
    laiton = lisse('laiton_bain', (0.88, 0.58, 0.18), 0.17, 1.0)
    # encadrement : carreaux un à un
    P_ = [Vector((x, z)) for x, z in c]
    L = [0.0]
    for a, b_ in zip(P_, P_[1:]):
        L.append(L[-1] + (b_ - a).length)

    def point(s, u):
        i = 0
        while i < len(P_) - 2 and L[i + 1] < s:
            i += 1
        a, b_ = P_[i], P_[i + 1]
        t = (b_ - a).normalized()
        p = a + t * (s - L[i])
        return (p.x - t.y * u, p.y + t.x * u)
    n = round(L[-1] / 0.105)
    for i in range(n):
        s0, s1 = L[-1] * i / n + 0.004, L[-1] * (i + 1) / n - 0.004
        for u0, u1, m, y in ((0.035, 0.135, (blanc, bleu)[i % 2], -0.085), (0.143, 0.215, (turq, blanc)[i % 2], -0.07)):
            pts = [point(s0, u0), point(s1, u0), point(s1, u1), point(s0, u1)]
            pts = [(x, max(0.0, z)) for x, z in pts]
            plaque(Pt.F, m, pts, y, 0.08, 0.012, 'carreau')
            if u0 < 0.1:
                q = point((s0 + s1) / 2, (u0 + u1) / 2)
                etoile(Pt.F, (bleu, blanc)[i % 2], q[0], q[1], 0.032, y - 0.004, 4, 0.35, math.pi / 4)
    for u, e in ((0.018, 0.026), (0.228, 0.022)):
        brin(Pt.F, laiton, [point(L[-1] * i / 90, u) for i in range(91)], -0.09, [e, e], 150, 10)
    # coquille de faîte et dauphins-robinets
    zt = h + 0.23
    for i in range(11):
        a = math.radians(10 + 16 * i)
        ruban(Pt.F, blanc, [(0, zt), (0.13 * math.cos(a), zt + 0.13 * math.sin(a)),
                            (0.30 * math.cos(a), zt + 0.30 * math.sin(a))], [0.015, 0.08, 0.105], -0.09, ep=0.04,
              filet=laiton)
        perle(Pt.F, laiton, (0.31 * math.cos(a), -0.10, zt + 0.31 * math.sin(a)), 0.026, 10)
    perle(Pt.F, lisse('perle_bain', (0.85, 0.90, 0.95), 0.06, 0.3, Coat_Weight=1.0), (0, -0.16, zt + 0.02), 0.085, 28)
    eau_jet = lisse('eau_jet', (0.75, 0.98, 1.0), 0.02, 0.0, Transmission_Weight=0.9, IOR=1.33,
                    Emission_Color=(0.15, 0.75, 0.75, 1), Emission_Strength=0.55)
    for s in (-1, 1):
        x = s * 1.08
        # col de cygne et robinet à croisillon
        O._tube(Pt.F, laiton, [(s * 0.90, -0.02, 1.86), (x, -0.08, 1.88), (x + s * 0.02, -0.14, 2.12),
                               (x - s * 0.08, -0.20, 2.20), (x - s * 0.17, -0.22, 2.06)], 0.038, n=40, cotes=14)
        torre(Pt.F, laiton, 0.05, 0.024, x - s * 0.17, -0.22, 2.05, 24)
        for dz in (0.0,):
            cx, cz_ = x + s * 0.01, 1.62
            O._tube(Pt.F, laiton, [(s * 0.90, -0.08, cz_), (cx, -0.14, cz_)], 0.030, n=2, cotes=12)
            for i in range(4):
                a = TAU * i / 4 + 0.4
                O._tube(Pt.F, laiton, [(cx, -0.16, cz_), (cx + 0.085 * math.cos(a), -0.16, cz_ + 0.085 * math.sin(a))],
                        0.016, n=2, cotes=10)
                perle(Pt.F, blanc, (cx + 0.095 * math.cos(a), -0.16, cz_ + 0.095 * math.sin(a)), 0.026, 12)
            disque(Pt.F, blanc, 0.032, -0.18, cz_, cx, 0.016, 20)
        xj = x - s * 0.17
        O._tube(Pt.F, eau_jet, [(xj, -0.22, 2.05), (xj - s * 0.006, -0.225, 1.4), (xj + s * 0.004, -0.23, 0.8),
                                (xj, -0.23, 0.36)], [0.020, 0.026, 0.017, 0.032], n=60, cotes=10, nom='jet')
        # vasque en coquille
        O._tour(Pt.F, blanc, [(0.04, 0), (0.07, 0.03), (0.05, 0.10), (0.05, 0.17), (0.20, 0.29), (0.235, 0.34),
                              (0.215, 0.35), (0.18, 0.31), (0.02, 0.27)], 40, (xj, -0.23, 0.0), nom='vasque',
                module=None)
        torre_ = O._anneau(Pt.F, laiton, 0.228, 0.022, 0.018, (xj, -0.23, 0.345), seg=48)
        disque_eau = O._tour(Pt.F, eau_jet, [(0.001, 0), (0.19, 0)], 32, (xj, -0.23, 0.335), nom='plan', fond=False)
        for _ in range(16):
            perle(Pt.F, eau_jet, (xj + g.uniform(-.16, .16), -0.23 + g.uniform(-.14, .14), g.uniform(0.34, 0.47)),
                  g.uniform(0.008, 0.019), 8)
    Pt.seuil(bleu)
    for i in range(13):
        x = -0.84 + 0.14 * i
        plaque(Pt.F, (blanc, turq)[i % 2], [(x - 0.066, -0.035), (x + 0.066, -0.035), (x + 0.066, 0.012),
                                             (x - 0.066, 0.012)], -0.215, -0.19, 0.006, 'nez')
    # le rideau d'eau : deux nappes
    m, nt, b = M._nouvelle('p_rideau')
    M._set(b, Base_Color=(0.55, 0.92, 0.92, 1), Roughness=0.06, IOR=1.18, Transmission_Weight=0.92,
           Specular_IOR_Level=0.8)
    stries = M._bruit(nt, M._coord(nt, (9, 9, 0.9)), 1.6, 4, 0.62, 0.9)
    nt.links.new(M._rampe(nt, stries, ((0.46, (0.001, 0.018, 0.030)), (0.60, (0.015, 0.23, 0.27)),
                                       (0.70, (0.55, 0.95, 0.92)))), b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = 0.85
    M._relief(nt, b, _math(nt, 'ADD', stries, M._bruit(nt, M._coord(nt, (13, 13, 3.5)), 1.5, 2)), 0.5, 0.05)
    bas, nx, nz = 0.025, 40, 90
    nappes = []
    for s in (-1, 1):
        v, f, base = [], [], []
        for i in range(nx + 1):
            k = i / nx                      # 0 au bord, 1 au milieu
            x = s * (w / 2 - 0.004) * (1 - k)
            top = haut(c, x * 0.999) - 0.004
            for j in range(nz + 1):
                z = bas + (top - bas) * j / nz
                base.append((k, x, z))
                v.append((x, 0, z))
        for i in range(nx):
            for j in range(nz):
                a = i * (nz + 1) + j
                f.append((a, a + nz + 1, a + nz + 2, a + 1))
        o = O._maille('nappe', v, f, m, Pt.R, angle=80)
        nappes.append((o, base, s))
    # fils de perles d'eau au bord des nappes
    gouttes = []
    for _ in range(90):
        x = g.uniform(-w / 2 + 0.03, w / 2 - 0.03)
        z = g.uniform(0.05, haut(c, x) - 0.05)
        gouttes.append((O._sphere(Pt.R, eau_jet, g.uniform(0.006, 0.016), (x, -0.05 - g.random() * 0.03, z), 8, 6,
                                  (0.8, 0.8, 1.7)), x, z))

    def forme(u):
        t = doux(u)
        for o, base, s in nappes:
            for vert, (k, x, z) in zip(o.data.vertices, base):
                zz = z / h
                # la nappe se ramasse contre le montant, serrée à mi-hauteur comme un rideau qu'on noue
                serre = t * (0.90 - 0.34 * zz ** 2 - 0.22 * (1 - zz) ** 3 + 0.08 * math.sin(math.pi * zz))
                xx = s * (w / 2 - 0.004) * (1 - k * (1 - min(0.93, serre)))
                plis = math.sin(k * 38 + z * 1.3) * (0.010 + 0.075 * t) + math.sin(k * 17 - z * 4.0) * 0.012
                y = plis + 0.010 * math.sin(z * 23 + k * 9) * (1 + t)
                zz_ = min(z, haut(c, xx * 0.999) - 0.004)
                vert.co = (xx, y + 0.02 * t, zz_)
            o.data.update()
        for o, x, z in gouttes:
            s = 1 if x > 0 else -1
            o.location.x = x + s * t * max(0.0, w / 2 - abs(x)) * 0.75
            o.location.z = max(0.05, z - 0.30 * u)
    forme(0)
    Pt.derriere()
    ANIMS[Pt.R.name] = forme
    P.ouvrir(Pt.R, ouverture)
    return Pt.R


# ---------------------------------------------------------------- 7. la porte-rosace

def _verres(nom, teintes, f):
    return [lumiere(f'vit_{nom}{i}', t, f) for i, t in enumerate(teintes)]


def porte_rosace(ouverture=0.0, graine=18):
    """La porte-rosace : un portail de pierre claire, lancettes de vitrail et grande rose qui tourne à l'ouverture."""
    c = ogive(1.14, 2.02, 1.30)
    Pt = Porte('porte-rosace', c, (0.62, 0.42, 1.0), graine)
    Pt.R['vue'] = 4.40
    st = pierre('calcaire', (0.30, 0.255, 0.20), (0.62, 0.55, 0.45))
    st2 = pierre('calcaire_ombre', (0.17, 0.145, 0.115), (0.42, 0.36, 0.29))
    orv = lisse('or_rosace', (0.95, 0.66, 0.22), 0.22, 1.0)
    plomb = lisse('plomb', (0.035, 0.030, 0.028), 0.4, 1.0)
    chene = peinture('chene_gris', (0.13, 0.095, 0.075), 0.4, vernis=0.3)
    verres = _verres('ros', ((0.02, 0.07, 0.75), (0.62, 0.010, 0.030), (0.015, 0.42, 0.13), (0.95, 0.48, 0.012),
                             (0.30, 0.018, 0.50), (0.01, 0.36, 0.60)), (1.1, 2.4))
    # le portail : trois voussures
    for k, (u0, u1, y) in enumerate(((0.0, 0.065, -0.05), (0.065, 0.14, -0.11), (0.14, 0.225, -0.16))):
        moulure(Pt.F, (st, st2, st)[k], c, [(u0, 0.10), (u0, y + 0.025), (u0 + 0.022, y), (u1 - 0.022, y),
                                            (u1, y + 0.025), (u1, 0.10)])
    for u in (0.062, 0.140):
        moulure(Pt.F, st, c, [(u - 0.012, -0.10), (u - 0.008, -0.17), (u + 0.008, -0.17), (u + 0.012, -0.10)])
    # contreforts et pinacles
    for s in (-1, 1):
        x = s * 0.93
        O._boite(Pt.F, st, (0.22, 0.30, 2.45), (x, -0.02, 1.225), 0.018, 3)
        for z, dx in ((0.09, 0.07), (0.22, 0.035), (1.30, 0.05), (2.47, 0.07)):
            O._boite(Pt.F, st, (0.22 + dx, 0.31 + dx, 0.06), (x, -0.02, z), 0.016, 3)
        for z0, z1 in ((0.40, 1.15), (1.45, 2.28)):
            pts = [(x - 0.055, z0), (x + 0.055, z0), (x + 0.055, z1 - 0.09), (x, z1), (x - 0.055, z1 - 0.09)]
            plaque(Pt.F, st2, pts, -0.185, -0.16, 0.008, 'niche')
            lisiere(Pt.F, st, pts, -0.19, 0.012)
        for sx, hh, dx, ray in ((s, 2.50, 0, 0.14), (s, 2.50, -0.13, 0.055), (s, 2.50, 0.13, 0.055)):
            ht = 0.92 if ray > 0.1 else 0.40
            O._tour(Pt.F, st, [(ray, 0), (ray * 0.75, ht * 0.2), (0.012, ht)], 4, (x + dx, -0.04, hh),
                    rot=(0, 0, math.pi / 4), nom='fleche', angle=30)
            perle(Pt.F, orv, (x + dx, -0.04, hh + ht + 0.015), 0.028 if ray > 0.1 else 0.018, 10)
            if ray > 0.1:
                for i in range(1, 4):
                    z = hh + ht * 0.2 * i
                    rr = ray * 0.75 * (1 - (0.2 * i - 0.2) / 0.8) * 0.72
                    for d in (-1, 1):
                        grumeau(Pt.F, st, (x + d * rr, -0.04, z), 0.035, (1.3, 1, 0.8), 0.5, 2)
    # le gâble : deux rampants à crochets et le mur de la rose
    zr, R_ = 2.66, 0.50
    arc = [(x, z) for x, z in c if z >= 1.30]
    haut_arc = [(x * 1.38, z + 0.23 - 0.17 * (1 - (z - 1.30) / 0.72)) for x, z in arc]
    mur = [(-0.80, 1.72), (-0.80, 2.40), (-0.05, 3.55), (0.05, 3.55), (0.80, 2.40), (0.80, 1.72)]
    plaque(Pt.F, st2, mur + [(x, z) for x, z in reversed(haut_arc) if abs(x) < 0.78], -0.05, 0.09, 0.01, 'mur')
    for s in (-1, 1):
        brin(Pt.F, st, [(s * 0.82, 2.38), (s * 0.02, 3.60)], -0.08, [0.055, 0.055], 2, 10)
        for i in range(6):
            k = (i + 0.6) / 6.4
            x, z = s * (0.82 - 0.80 * k), 2.38 + 1.22 * k
            brin(Pt.F, st, [(x + s * 0.02, z + 0.02)] + volute(x + s * 0.085, z + 0.072, 0.045, -s,
                                                              math.pi if s > 0 else 0, 0.9, 9), -0.08,
                 [0.030, 0.022, 0.011], 24, 8)
    for a in (0, math.pi / 2):
        etoile(Pt.F, orv, 0, 3.80, 0.15 if a == 0 else 0.07, -0.08, 4, 0.2, math.pi / 2 + a / 2)
    O._tube(Pt.F, orv, [(0, -0.07, 3.57), (0, -0.07, 3.70)], 0.016, n=2, cotes=8)
    # la rose : sa verrière tourne sur son moyeu
    torre(Pt.F, st, R_ + 0.045, 0.10, 0, -0.10, zr, 96)
    torre(Pt.F, orv, R_ - 0.012, 0.022, 0, -0.145, zr, 96)
    for i in range(36):
        a = TAU * i / 36
        perle(Pt.F, st, ((R_ + 0.115) * math.cos(a), -0.10, zr + (R_ + 0.115) * math.sin(a)), 0.026, 8)
    rose = pivot(Pt.F, 'rose', 0, -0.09, zr)
    n = 12
    disque(rose, verres[3], 0.085, -0.01, 0, 0, 0.012, 32)
    torre(rose, orv, 0.088, 0.03, 0, -0.03, 0, 48)
    etoile(rose, orv, 0, 0, 0.07, -0.022, 6, 0.4)
    for i in range(n):
        a = TAU * i / n

        def pol(u, v_, a=a):
            return (u * math.cos(a) - v_ * math.sin(a), u * math.sin(a) + v_ * math.cos(a))
        pet = [pol(u, v_) for u, v_ in ((0.095, -0.016), (0.19, -0.045), (0.27, -0.052), (0.315, -0.028), (0.33, 0),
                                        (0.315, 0.028), (0.27, 0.052), (0.19, 0.045), (0.095, 0.016))]
        plaque(rose, verres[(i % 2) * 1], pet, -0.008, 0.006, 0.002, 'petale')
        lisiere(rose, st, pet, -0.022, 0.012)
        a2 = a + math.pi / n
        cx, cz_ = 0.40 * math.cos(a2), 0.40 * math.sin(a2)
        disque(rose, verres[2 + (i % 3) * 1 if i % 2 else 5], 0.066, -0.006, cz_, cx, 0.012, 24)
        torre(rose, st, 0.072, 0.024, cx, -0.022, cz_, 32)
        etoile(rose, plomb, cx, cz_, 0.05, -0.008, 4, 0.28)
        disque(rose, verres[4 if i % 2 else 3], 0.030, -0.006, 0.375 * math.sin(a), 0.375 * math.cos(a), 0.012, 16)
        torre(rose, st, 0.034, 0.016, 0.375 * math.cos(a), -0.018, 0.375 * math.sin(a), 20)
        brin(rose, st, [pol(0.085, 0.03), pol(0.465, 0.118)], -0.01, [0.012, 0.012], 3, 6)
    disque(rose, lisse('fond_rose', (0.012, 0.010, 0.030), 0.3), R_ - 0.02, 0.012, 0, 0, 0.012, 64)
    # écoinçons
    for s in (-1, 1):
        torre(Pt.F, st, 0.085, 0.036, s * 0.56, -0.07, 2.08, 32)
        disque(Pt.F, verres[5], 0.075, -0.055, 2.08, s * 0.56, 0.012, 24)
        etoile(Pt.F, st, s * 0.56, 2.08, 0.075, -0.068, 4, 0.22, math.pi / 4)
    for i, (w_, z, y) in enumerate(((2.20, -0.022, -0.08), (2.45, -0.040, -0.20))):
        O._boite(Pt.F, st, (w_, 0.34 + 0.1 * i, 0.035), (0, y, z), 0.01, 2)
    # les vantaux à lancettes
    Pt.planches(chene, 8)
    V = Pt.V
    for s in (-1, 1):
        for x, z0, z1, k0 in ((s * 0.155, 0.46, 1.42, 0), (s * 0.405, 0.46, 1.30, 2)):
            la = 0.095
            contour = [(x - la, z0), (x + la, z0), (x + la, z1), (x + la * 0.62, z1 + 0.115), (x, z1 + 0.20),
                       (x - la * 0.62, z1 + 0.115), (x - la, z1)]
            plaque(V, plomb, contour, -0.032, -0.018, 0, 'fond_lancette')
            nz = 7
            for j in range(nz):
                a, b_ = z0 + (z1 - z0) * j / nz, z0 + (z1 - z0) * (j + 1) / nz
                col = verres[(k0 + j + (1 if s > 0 else 0)) % 6]
                col2 = verres[(k0 + j + 3) % 6]
                m = (a + b_) / 2
                plaque(V, col, [(x, a + 0.006), (x + la * 0.62, m), (x, b_ - 0.006), (x - la * 0.62, m)], -0.04, -0.03,
                       0.002, 'losange')
                for d in (-1, 1):
                    plaque(V, col2, [(x + d * 0.010, a + 0.002), (x + d * (la - 0.008), a + 0.002),
                                     (x + d * (la - 0.008), m - 0.012), (x + d * la * 0.66, m - 0.002)], -0.038, -0.03,
                           0.001, 'eclat')
                    plaque(V, col2, [(x + d * la * 0.66, m + 0.002), (x + d * (la - 0.008), m + 0.012),
                                     (x + d * (la - 0.008), b_ - 0.002), (x + d * 0.010, b_ - 0.002)], -0.038, -0.03,
                           0.001, 'eclat')
            plaque(V, verres[3], [(x - la * 0.55, z1 + 0.008), (x + la * 0.55, z1 + 0.008), (x + la * 0.38, z1 + 0.095),
                                  (x, z1 + 0.165), (x - la * 0.38, z1 + 0.095)], -0.04, -0.03, 0.002, 'pointe')
            lisiere(V, orv, contour, -0.046, 0.012)
        for z, r_ in ((0.24, 0.085),):
            for x in (s * 0.155, s * 0.405):
                torre(V, orv, r_, 0.018, x, -0.04, z, 32)
                etoile(V, orv, x, z, r_ * 0.95, -0.026, 4, 0.25)
        torre(V, orv, 0.052, 0.018, s * 0.055, -0.07, 0.98, 32)
        disque(V, orv, 0.035, -0.05, 1.035, s * 0.055, 0.025, 20)
    plaque(V, orv, [(-0.012, 0.04), (0.012, 0.04), (0.012, 1.98), (-0.012, 1.98)], -0.05, -0.02, 0.004, 'joint')
    Pt.derriere()
    P.fendre(Pt)

    def anim(u):
        rose.rotation_euler.y = doux(u) * TAU / 6
    ANIMS[Pt.R.name] = anim
    P.ouvrir(Pt.R, ouverture)
    return Pt.R


# ---------------------------------------------------------------- 8. la porte-paupière

def porte_paupiere(ouverture=0.0, graine=19):
    """La porte du couloir en rêve : un grand œil clos ; les paupières de velours s'écartent sur le rêve."""
    a_, zc, hh, hb = 1.12, 1.34, 0.80, 0.70

    def dessus(x):
        return zc + hh * max(0.0, 1 - (x / a_) ** 2) ** 0.80

    def dessous(x):
        return zc - hb * max(0.0, 1 - (x / a_) ** 2) ** 0.88

    def ligne(x):                               # là où les cils se joignent
        return zc - 0.22 * max(0.0, 1 - (x / a_) ** 2)
    n = 40
    xs = [a_ * math.sin(math.pi / 2 * i / n) for i in range(n + 1)]
    c = [(-x, dessous(x)) for x in xs] + [(-x, dessus(x)) for x in reversed(xs[:-1])] + \
        [(x, dessus(x)) for x in xs[1:]] + [(x, dessous(x)) for x in reversed(xs[:-1])]
    c[0], c[-1] = (-0.001, dessous(0)), (0.001, dessous(0))
    Pt = Porte('porte-paupiere', c, (0.55, 0.42, 1.0), graine)
    Pt.pieds = (-0.75, 0.75)
    Pt.R['vue'] = 3.75
    g = Pt.g
    nacre = lisse('nacre_oeil', (0.62, 0.58, 0.80), 0.18, 0.35, Coat_Weight=1.0, Coat_Roughness=0.05)
    orv = lisse('or_oeil', (0.96, 0.68, 0.24), 0.2, 1.0)
    velours = lisse('velours_nuit', (0.022, 0.018, 0.115), 0.62, 0.0, Sheen_Weight=1.0, Sheen_Roughness=0.35,
                    Sheen_Tint=(0.35, 0.35, 0.95, 1))
    peau = lisse('paupiere', (0.085, 0.045, 0.20), 0.40, 0.25, Sheen_Weight=0.8, Sheen_Roughness=0.3,
                 Sheen_Tint=(0.75, 0.55, 1.0, 1), Coat_Weight=0.3)
    # le bord de l'œil
    moulure(Pt.F, nacre, c, [(0.0, 0.08), (0.0, -0.07), (0.025, -0.125), (0.065, -0.14), (0.095, -0.10), (0.105, 0.08)])
    moulure(Pt.F, orv, c, [(-0.004, -0.07), (0.002, -0.125), (0.018, -0.14), (0.026, -0.10)])
    moulure(Pt.F, orv, c, [(0.10, -0.08), (0.105, -0.12), (0.125, -0.12), (0.135, -0.07), (0.135, 0.06)])
    # le sourcil : une branche d'orfèvre chargée de feuilles, de perles et de volutes
    def sourcil(x):
        return dessus(x) + 0.25 * (1 - 0.30 * (x / a_) ** 2) + 0.03
    for s in (-1, 1):
        pts = [(s * x, sourcil(x)) for x in [0.02 + 1.06 * i / 14 for i in range(15)]]
        brin(Pt.F, orv, pts + volute(s * 1.14, sourcil(1.08) - 0.085, 0.085, -s, math.pi / 2, 1.15, 12)[1:], -0.07,
             [0.040, 0.034, 0.018, 0.005], 120, 10)
        for i in range(1, 11):
            x = 0.095 * i + 0.03
            ang = math.atan2(sourcil(x + 0.03) - sourcil(x - 0.03), 0.06)
            l = 0.17 * (1 - 0.35 * x / a_)
            feuille(Pt.F, orv if i % 2 else nacre, s * x, sourcil(x) + 0.015,
                    (ang + 0.75) if s > 0 else (math.pi - ang - 0.75), l, -0.085)
            perle(Pt.F, nacre, (s * (x + 0.045), -0.09, sourcil(x + 0.045) - 0.062), 0.022, 10)
    etoile(Pt.F, orv, 0, sourcil(0) + 0.12, 0.17, -0.09, 4, 0.2)
    perle(Pt.F, nacre, (0, -0.12, sourcil(0) + 0.12), 0.05, 20)
    for s in (-1, 1):
        brin(Pt.F, orv, [(s * 1.12, zc), (s * 1.30, zc + 0.02), (s * 1.42, zc + 0.16)]
             + volute(s * 1.33, zc + 0.19, 0.09, s, 0 if s > 0 else math.pi, 1.2, 14), -0.08, [0.040, 0.025, 0.006], 60, 10)
        brin(Pt.F, orv, [(s * 1.14, zc - 0.04), (s * 1.30, zc - 0.14)]
             + volute(s * 1.28, zc - 0.22, 0.07, -s, math.pi / 2, 1.15, 12), -0.07, [0.024, 0.016, 0.004], 44, 8)
    for i in range(17):                          # perles-larmes sous l'œil
        x = -0.92 + 0.115 * i
        z = dessous(x) - 0.165
        perle(Pt.F, nacre, (x, -0.09, z), 0.030 - 0.012 * abs(x), 14)
    # goutte d'or qui pend, et étoiles
    for x, l in ((0.0, 0.20), (-0.34, 0.12), (0.34, 0.12), (-0.64, 0.07), (0.64, 0.07)):
        z0 = dessous(x) - 0.19
        O._tube(Pt.F, orv, [(x, -0.09, z0), (x, -0.09, z0 - l)], 0.006, n=2, cotes=6)
        etoile(Pt.F, orv, x, z0 - l - 0.045, 0.055 if x == 0 else 0.038, -0.09, 4, 0.24)
    for x, z, r in ((-1.20, 2.20, 0.09), (1.28, 2.05, 0.065), (-0.62, 2.72, 0.05),
                    (0.70, 2.66, 0.055), (-1.38, 0.72, 0.05), (1.36, 0.62, 0.075)):
        etoile(Pt.F, orv, x, z, r, -0.06, 4, 0.18)
    # pied : deux volutes qui portent l'œil
    for s in (-1, 1):
        brin(Pt.F, nacre, [(s * 0.12, 0.52), (s * 0.34, 0.42), (s * 0.40, 0.22), (s * 0.62, 0.07)]
             + volute(s * 0.68, 0.17, 0.11, s, -math.pi / 2 if s > 0 else -math.pi / 2, 1.2, 14), -0.05,
             [0.050, 0.055, 0.045, 0.012], 70, 12)
    O._boite(Pt.F, velours, (1.75, 0.34, 0.07), (0, -0.03, 0.0), 0.03, 3)
    O._boite(Pt.F, orv, (1.79, 0.36, 0.016), (0, -0.03, 0.02), 0.005, 2)

    # les deux paupières : des surfaces qu'on recalcule
    nx, nz = 96, 26

    def nappe(nom, mat):
        v = [(0, 0, 0)] * ((nx + 1) * (nz + 1))
        f = []
        for i in range(nx):
            for j in range(nz):
                q = i * (nz + 1) + j
                f.append((q, q + nz + 1, q + nz + 2, q + 1))
        return O._maille(nom, v, f, mat, Pt.R, angle=75, recalc=False)
    haute_, basse = nappe('paupiere-haute', peau), nappe('paupiere-basse', velours)
    bords = [O._racine(f'bord{k}') for k in range(2)]
    cils = []
    for i in range(29):                          # longs cils d'or de la paupière haute, recourbés
        x = -0.99 + 1.98 * i / 28
        d = x / a_
        k = (1 - abs(d) * 0.45) * (1.0 if i % 2 == 0 else 0.68) * g.uniform(0.9, 1.1)
        e = pivot(Pt.R, f'cil{i}', x, -0.115 - 0.012 * (i % 2), ligne(x))
        brin(e, orv, [(0, 0), (d * 0.07 * k, -0.17 * k), (d * 0.19 * k + 0.01, -0.31 * k),
                      (d * 0.36 * k + 0.025 * (1 if d >= 0 else -1), -0.35 * k),
                      (d * 0.48 * k + 0.05 * (1 if d >= 0 else -1), -0.27 * k)], 0.0,
             [0.026 * k + 0.004, 0.019 * k, 0.012 * k, 0.001], 48, 8)
        perle(e, nacre, (0, -0.012, 0.004), 0.019 * k, 8)
        cils.append((e, x, 0))
    for i in range(21):                          # petits cils de la paupière basse
        x = -0.90 + 1.80 * i / 20
        d = x / a_
        k = (1 - abs(d) * 0.6) * (1.0 if i % 2 == 0 else 0.65)
        e = pivot(Pt.R, f'cib{i}', x, -0.085, ligne(x))
        brin(e, nacre, [(0, 0), (d * 0.08 * k, -0.07 * k), (d * 0.20 * k, -0.10 * k), (d * 0.27 * k, -0.07 * k)], 0.0,
             [0.012 * k, 0.001], 24, 6)
        cils.append((e, x, 1))
    liseres = []
    for k in range(2):
        cu = bpy.data.curves.new(f'lisere{k}', 'CURVE')
        cu.dimensions, cu.bevel_depth, cu.bevel_resolution, cu.use_fill_caps = '3D', 0.026 - 0.008 * k, 4, True
        sp = cu.splines.new('POLY')
        sp.points.add(60)
        cu.materials.append(orv)
        o = O._attacher(O._lier(bpy.data.objects.new(cu.name, cu)), Pt.R)
        liseres.append(sp)
    trait = lumiere('porte-paupiere_fente', (0.60, 0.48, 1.0), (0.0, 3.6))
    fente = O._tube(Pt.R, trait, [(x, -0.015, ligne(x) - 0.012) for x in [-1.02 + 2.04 * i / 40 for i in range(41)]],
                    [0.004, 0.022, 0.004], n=90, cotes=6, nom='fente')
    fente['lueur'] = 1
    # broderies d'or qui suivent l'étoffe : rinceaux sous le pli, semis d'étoiles, liseré du pli
    broderies = []

    def broder(motif, haute_ou, e, mat=orv):
        cu = bpy.data.curves.new('broderie', 'CURVE')
        cu.dimensions, cu.bevel_depth, cu.bevel_resolution, cu.use_fill_caps = '3D', e, 3, True
        sp = cu.splines.new('POLY')
        sp.points.add(len(motif) - 1)
        for i, pt in enumerate(sp.points):
            pt.radius = 0.25 + 0.75 * math.sin(math.pi * (i + 0.5) / len(motif)) ** 0.6
        cu.materials.append(mat)
        O._attacher(O._lier(bpy.data.objects.new(cu.name, cu)), Pt.R)
        broderies.append((sp, motif, haute_ou))
    broder([(-0.99 + 1.98 * i / 60, 0.56) for i in range(61)], 1, 0.011)
    for s_ in (-1, 1):
        broder([(s_ * (0.03 + 0.80 * i / 50), 0.30 + 0.13 * math.sin(i / 50 * math.pi * 2.6)) for i in range(51)], 1, 0.010)
        for x0, k0, sens in ((0.17, 0.33, 1), (0.40, 0.25, -1), (0.62, 0.36, 1)):
            broder([(s_ * (x0 + 0.085 * (1 - i / 34) * math.cos(sens * (i / 34 * 8.5) + 1.5)),
                     k0 + 0.14 * (1 - i / 34) * math.sin(sens * (i / 34 * 8.5) + 1.5)) for i in range(35)], 1, 0.007)
    for x, k, rr in ((0.0, 0.33, 0.085), (0.0, 0.79, 0.055), (-0.34, 0.74, 0.040), (0.34, 0.74, 0.040),
                     (-0.66, 0.72, 0.030), (0.66, 0.72, 0.030), (-0.52, 0.14, 0.028), (0.52, 0.14, 0.028),
                     (-0.25, 0.13, 0.022), (0.25, 0.13, 0.022)):
        for a0 in (0.0, math.pi / 2):
            broder([(x + rr * (i / 4 - 1) * math.cos(a0) * (1 if a0 == 0 else 0.6),
                     k + rr * 1.7 * (i / 4 - 1) * math.sin(a0)) for i in range(9)], 1, 0.010 + rr * 0.08, orv)

    def forme(u):
        t = doux(u)

        def bh(x):                               # bord libre de la paupière haute
            return ligne(x) + (dessus(x) - 0.085 * max(0, 1 - (x / a_) ** 2) - ligne(x)) * t

        def bb(x):
            return ligne(x) - (ligne(x) - dessous(x) - 0.055 * max(0, 1 - (x / a_) ** 2)) * t
        def surface(x, k, haute_ou):              # k : 0 au bord libre, 1 sous le cadre
            bord, loin = (bh, dessus) if haute_ou else (bb, dessous)
            z = bord(x) + (loin(x) - bord(x)) * k
            m_ = max(0, 1 - (x / a_) ** 2)
            bombe = math.sin(math.pi * min(1, k * 0.85 + 0.12)) * m_ ** 0.5
            y = -0.015 - (0.095 if haute_ou else 0.06) * bombe
            # le pli de la paupière, et les drapés qui se serrent à mesure qu'elle se relève
            if haute_ou:
                y += 0.050 * math.exp(-((k - 0.56) / 0.055) ** 2) * m_ ** 0.3
                y -= (0.016 + 0.020 * t) * math.sin(x * 19 + 1.2 * math.sin(k * 3)) * max(0, k - 0.56) * 2.2 * m_ ** 0.4
            else:
                y -= 0.016 * math.sin(x * 15 + 2 * k) * k * m_ ** 0.4
            y -= (0.004 + 0.032 * t) * math.sin(k * math.pi * (6 if haute_ou else 4) + 0.6 * math.sin(x * 4)) * m_
            return (x, y, z)
        for ob, haute_ou in ((haute_, 1), (basse, 0)):
            for i in range(nx + 1):
                x = -a_ * math.cos(math.pi * i / nx) * 0.999
                for j in range(nz + 1):
                    ob.data.vertices[i * (nz + 1) + j].co = surface(x, j / nz, haute_ou)
            ob.data.update()
        for sp, motif, haute_ou in broderies:
            for pt, (x, k) in zip(sp.points, motif):
                q = surface(x, k, haute_ou)
                pt.co = (q[0], q[1] - 0.008, q[2], 1)
        for sp, bord, y in ((liseres[0], bh, -0.075), (liseres[1], bb, -0.055)):
            for i, pt in enumerate(sp.points):
                x = -1.09 + 2.18 * i / 60
                pt.co = (x, y, bord(x), 1)
                pt.radius = 0.25 + 0.75 * max(0, 1 - (x / a_) ** 2) ** 0.5
        for e, x, k in cils:
            e.location.z = (bh if k == 0 else bb)(x)
            e.scale = (1, 1, 1 - (1.75 if k == 0 else 0) * t * (0.55 + 0.45 * (1 - abs(x) / a_)))
        fente.scale = (1, 1, 1) if u < 0.02 else (0, 0, 0)
    forme(0)
    Pt.derriere()
    for o in list(Pt.R.children):                 # pas de seuil : ni trait au sol ni liseré bas de porte
        if o.name.startswith('trait'):
            bpy.data.objects.remove(o)
    ANIMS[Pt.R.name] = forme
    P.ouvrir(Pt.R, ouverture)
    return Pt.R


# ---------------------------------------------------------------- 9. la porte-ruche

def porte_ruche(ouverture=0.0, graine=20):
    """La porte des jardins : une ruche de paille et de cire ; les rayons de miel s'envolent alvéole par alvéole."""
    c = courbe([(-0.60, 0.0), (-0.70, 0.42), (-0.735, 0.95), (-0.66, 1.52), (-0.43, 2.00), (0.0, 2.24), (0.43, 2.00),
                (0.66, 1.52), (0.735, 0.95), (0.70, 0.42), (0.60, 0.0)], 100)
    Pt = Porte('porte-ruche', c, (1.0, 0.60, 0.06), graine)
    Pt.R['vue'] = 3.55
    g = Pt.g
    paille = peinture('paille', (0.62, 0.36, 0.070), 0.55, 'tex-acajou.png', 2.5, 0.15, relief=0.9)
    paille2 = peinture('paille2', (0.44, 0.23, 0.040), 0.55, 'tex-acajou.png', 2.5, 0.15, relief=0.9)
    lien = lisse('lien', (0.16, 0.065, 0.018), 0.6)
    cire = lisse('cire', (0.95, 0.55, 0.055), 0.30, 0.0, Subsurface_Weight=0.6, Subsurface_Scale=0.05, Coat_Weight=0.4)
    miel = [lumiere(f'vit_miel{i}', col, f) for i, (col, f) in enumerate(
        (((0.95, 0.40, 0.006), (0.45, 1.9)), ((1.0, 0.58, 0.022), (0.65, 2.3)), ((0.70, 0.19, 0.002), (0.35, 1.5))))]
    ambre = lisse('miel_plein', (1.0, 0.36, 0.006), 0.06, 0.0, Transmission_Weight=0.55, IOR=1.45, Coat_Weight=1.0,
                  Emission_Color=(0.75, 0.22, 0.0, 1), Emission_Strength=0.35)
    orv = lisse('or_ruche', (0.95, 0.64, 0.18), 0.22, 1.0)
    noir = lisse('abeille_noir', (0.012, 0.008, 0.005), 0.25, 0.6)
    aile = lisse('aile', (0.85, 0.93, 1.0), 0.08, 0.0, Transmission_Weight=0.85, IOR=1.1, Alpha=0.75,
                 Emission_Color=(0.4, 0.55, 0.7, 1), Emission_Strength=0.12)
    # les boudins de paille qui suivent la forme, puis la calotte
    pts = [Vector((x, 0, z)) for x, z in c]
    L = [0.0]
    for a, b_ in zip(pts, pts[1:]):
        L.append(L[-1] + (b_ - a).length)

    def point(s, u):
        i = 0
        while i < len(pts) - 2 and L[i + 1] < s:
            i += 1
        a, b_ = pts[i], pts[i + 1]
        t = (b_ - a).normalized()
        p = a + t * (s - L[i])
        return (p.x - t.z * u, max(0.0, p.z + t.x * u))
    for k, (u, ray, y) in enumerate(((0.045, 0.058, -0.075), (0.150, 0.066, -0.10), (0.268, 0.062, -0.055),
                                     (0.372, 0.050, 0.0))):
        ch = [point(L[-1] * i / 80, u) for i in range(81)]
        brin(Pt.F, paille if k % 2 == 0 else paille2, ch, y, [ray, ray], 160, 14)
        for i in range(1, 40):
            s = L[-1] * (i + 0.5 * (k % 2)) / 40
            q0, q1 = point(s, u - ray * 0.92), point(s + 0.035, u + ray * 0.92)
            qm = point(s + 0.017, u)
            O._tube(Pt.F, lien, [(q0[0], y - ray * 0.35, q0[1]), (qm[0], y - ray * 1.05, qm[1]),
                                 (q1[0], y - ray * 0.35, q1[1])], 0.009, n=8, cotes=5, nom='lien')
    brin(Pt.F, paille, [(0, 2.62), (0.02, 2.74), (0.09, 2.80), (0.15, 2.75)], -0.02, [0.075, 0.045, 0.016], 30, 12)
    torre(Pt.F, lien, 0.075, 0.035, 0, -0.02, 2.66, 24)
    moulure(Pt.F, cire, c, [(0.0, 0.08), (0.0, -0.10), (0.012, -0.13), (0.035, -0.12), (0.045, 0.08)])
    for s_ in range(26):                          # coulures de miel
        s = L[-1] * (0.22 + 0.56 * g.random())
        x, z = point(s, 0.01)
        l = g.uniform(0.025, 0.14)
        O._tube(Pt.F, ambre, [(x, -0.125, z + 0.005), (x, -0.14, z - l * 0.6), (x, -0.14, z - l)],
                [0.018, 0.009, 0.015], n=12, cotes=8, nom='coulure')
        perle(Pt.F, ambre, (x, -0.14, z - l), 0.019, 10)
    # planche d'envol et pots
    bois = peinture('planche_ruche', (0.40, 0.17, 0.045), 0.45)
    O._boite(Pt.F, bois, (2.30, 0.52, 0.06), (0, -0.07, -0.031), 0.014, 2)
    # abeilles d'orfèvre
    abeilles = []

    def abeille(x, z, ech, ang, y=-0.22):
        e = pivot(Pt.F, 'abeille', x, y, z)
        e.scale = (ech,) * 3
        e.rotation_euler.y = ang
        O._sphere(e, orv, 0.055, (0, 0, 0), 20, 14, (1, 0.8, 1.05))
        O._sphere(e, noir, 0.040, (0, -0.005, 0.072), 16, 12)
        for k, (dz, R_) in enumerate(((-0.062, 0.058), (-0.103, 0.052), (-0.138, 0.040), (-0.166, 0.022))):
            O._sphere(e, noir if k % 2 == 0 else orv, R_, (0, 0, dz), 20, 10, (1, 0.8, 0.75))
        for s in (-1, 1):
            brin(e, noir, [(s * 0.012, 0.10), (s * 0.045, 0.15), (s * 0.085, 0.155)], -0.01, [0.007, 0.004], 12, 5)
            for l, a, w_ in ((0.20, 0.55, 0.085), (0.135, -0.25, 0.062)):
                ca, sa = math.cos(a), math.sin(a)
                pet = [(0, 0), (0.25, 0.32), (0.6, 0.5), (0.92, 0.36), (1.0, 0.05), (0.8, -0.22), (0.45, -0.28)]
                q = [(s * (u * l * ca - v_ * w_ * sa), 0.02 + u * l * sa + v_ * w_ * ca) for u, v_ in pet]
                plaque(e, aile, q, 0.012, 0.018, 0.002, 'aile')
                lisiere(e, orv, q, 0.011, 0.0035)
            for dz in (0.02, -0.02, -0.06):
                brin(e, noir, [(s * 0.035, dz), (s * 0.085, dz - 0.01), (s * 0.105, dz - 0.05)], 0.01, [0.007, 0.004], 10, 5)
        abeilles.append((e, Vector((x, y, z))))
    abeille(0.0, 2.44, 1.45, 0.0, -0.17)
    for x, z, s_, a in ((-1.05, 1.90, 0.95, 0.7), (1.10, 1.55, 0.80, -0.8), (-1.08, 0.98, 0.62, -0.4),
                        (0.90, 2.35, 0.68, 0.5), (-0.62, 2.50, 0.52, -0.9)):
        abeille(x, z, s_, a)
    # fleurs au pied
    coeur = lisse('pistil', (0.95, 0.52, 0.01), 0.55)
    petales = [lisse(f'petale{i}', col, 0.4, Coat_Weight=0.3, Emission_Color=(*col, 1), Emission_Strength=0.08)
               for i, col in enumerate(((0.90, 0.88, 0.80), (0.75, 0.08, 0.22), (0.32, 0.10, 0.65), (0.95, 0.38, 0.03)))]
    vert = lisse('tige', (0.045, 0.17, 0.020), 0.55)
    for x, z, r, k, y in ((-1.02, 0.44, 0.115, 0, -0.22), (-0.86, 0.24, 0.085, 1, -0.30), (-1.18, 0.20, 0.075, 2, -0.26),
                          (-0.90, 0.68, 0.062, 3, -0.14), (1.04, 0.36, 0.105, 1, -0.24), (0.86, 0.17, 0.075, 0, -0.32),
                          (1.20, 0.58, 0.070, 2, -0.18), (0.96, 0.72, 0.055, 3, -0.12), (-1.24, 0.52, 0.055, 1, -0.16)):
        brin(Pt.F, vert, [(x * 0.94, 0.0), (x * 1.02, z * 0.55), (x, z)], y + 0.04, [0.014, 0.010], 24, 6)
        for i in range(8):
            a = TAU * i / 8 + x
            feuille(Pt.F, petales[k], x, z, a, r, y + 0.012 * (i % 2))
        grumeau(Pt.F, coeur, (x, y - 0.02, z), r * 0.32, (1, 0.7, 1), 0.25)
        for d in (-1, 1):
            feuille(Pt.F, vert, x * 0.99, z * 0.45, math.pi / 2 + d * 0.9, r * 1.5, y + 0.055)
    # le rayon : des alvéoles une à une
    R_ = 0.098
    dx, dz = R_ * math.sqrt(3), R_ * 1.5
    cellules = []
    centre = Vector((0.0, 1.05))
    for j in range(-2, 18):
        for i in range(-6, 7):
            x = i * dx + (dx / 2 if j % 2 else 0)
            z = 0.08 + j * dz
            coins = [(x + R_ * math.cos(math.pi / 2 + TAU * k / 6), z + R_ * math.sin(math.pi / 2 + TAU * k / 6))
                     for k in range(6)]

            def dans(p):
                px, pz = p
                bas_ = 0.022
                px = max(-0.735, min(0.735, px))
                top = haut(c, px) - 0.012
                bord = max((abs(q[0]) for q in c if abs(q[1] - pz) < 0.07), default=0.0) - 0.012
                return (max(-bord, min(bord, px)), max(bas_, min(top, pz)))
            cc = [dans(p) for p in coins]
            aire = 0.5 * abs(sum(cc[k][0] * cc[(k + 1) % 6][1] - cc[(k + 1) % 6][0] * cc[k][1] for k in range(6)))
            if aire < R_ * R_ * 0.35:
                continue
            mx = sum(p[0] for p in cc) / 6
            mz = sum(p[1] for p in cc) / 6
            e = pivot(Pt.R, f'alveole{len(cellules)}', mx, 0, mz)
            loc = [(px - mx, pz - mz) for px, pz in cc]
            ren = [(px * 0.74, pz * 0.74) for px, pz in loc]
            for k in range(6):
                q = [loc[k], loc[(k + 1) % 6], ren[(k + 1) % 6], ren[k]]
                if math.dist(loc[k], loc[(k + 1) % 6]) > 0.012:
                    plaque(e, cire, [(a * 0.985, b_ * 0.985) for a, b_ in q], -0.055, 0.015, 0.007, 'paroi')
            operc = g.random() < 0.16
            if operc:
                grumeau(e, cire, (0, -0.025, 0), R_ * 0.66, (1, 0.45, 1), 0.12)
            else:
                m = miel[g.choice((0, 0, 1, 1, 2))]
                plaque(e, m, [(a * 1.02, b_ * 1.02) for a, b_ in ren], -0.012, 0.012, 0, 'fond_alveole')
                if g.random() < 0.28:
                    O._sphere(e, ambre, R_ * 0.55, (0, -0.012, 0), 18, 10, (1, 0.45, 1))
            d = Vector((mx, mz)) - centre
            cellules.append((e, Vector((mx, 0, mz)), d.length, d.normalized() if d.length > 1e-3 else Vector((1, 0)),
                             g.uniform(-1, 1)))
    # la serrure : un médaillon à l'abeille au cœur du rayon
    serrure = pivot(Pt.R, 'serrure', 0, -0.07, 1.05)
    disque(serrure, orv, 0.16, -0.01, 0, 0, 0.03, 6)
    disque(serrure, ambre, 0.12, -0.03, 0, 0, 0.02, 6)
    torre(serrure, orv, 0.125, 0.016, 0, -0.05, 0, 48)
    trou = lisse('trou', (0.002, 0.001, 0.001), 0.8)
    perle(serrure, trou, (0, -0.058, 0.022), 0.030, 16)
    plaque(serrure, trou, [(-0.016, 0.022), (0.016, 0.022), (0.030, -0.062), (-0.030, -0.062)], -0.064, -0.04, 0)
    Pt.derriere()
    loin = max(c_[2] for c_ in cellules)

    def anim(u):
        serrure.rotation_euler.y = phase(u, 0, 0.18) * math.radians(120)
        s = 1 - phase(u, 0.14, 0.34)
        serrure.scale = (s, s, s)
        for e, p0, d, dir_, alea in cellules:
            t = phase(u, 0.10 + 0.55 * d / loin, 0.42 + 0.55 * d / loin)
            e.location = p0 + Vector((dir_.x * 0.30 * t, -0.20 * math.sin(math.pi * t), dir_.y * 0.30 * t))
            e.rotation_euler = (alea * 1.5 * t, t * math.pi * (1 if p0.x >= 0 else -1), alea * t)
            k = 1 - t ** 2
            e.scale = (k, k, k)
        for i, (e, p0) in enumerate(abeilles):
            a = u * 5 + i * 2.1
            e.location = p0 + Vector((0.07 * math.sin(a) - 0.07 * math.sin(i * 2.1), 0,
                                      0.07 * math.cos(a) - 0.07 * math.cos(i * 2.1) + 0.05 * u))
    ANIMS[Pt.R.name] = anim
    P.ouvrir(Pt.R, ouverture)
    return Pt.R


PORTES2 = {
    'coffre': (porte_coffre, 'La porte de l’horloger'),
    'manoir': (porte_manoir, 'La porte du manoir'),
    'terrier': (porte_terrier, 'La porte du terrier'),
    'livre': (porte_livre, 'La porte-livre'),
    'hublot': (porte_hublot, 'Le hublot des abysses'),
    'eau': (porte_eau, 'La porte d’eau'),
    'rosace': (porte_rosace, 'La porte-rosace'),
    'paupiere': (porte_paupiere, 'La porte-paupière'),
    'ruche': (porte_ruche, 'La porte-ruche'),
}
