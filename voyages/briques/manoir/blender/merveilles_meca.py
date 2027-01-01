"""Merveilles mécaniques, lot 1 : oiseau, horloge molle, planétaire, sablier, poisson, éléphant, balance, plume."""
import math
import random

import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

import objets as O
import studio as S
from merveilles_outils import *


def _socle(R, r, h=0.035, ton='noyer', z=0.0, filet=True):
    tour(R, bois(ton), [(r * 0.98, 0), (r * 1.06, h * 0.18), (r * 1.02, h * 0.36), (r * 0.94, h * 0.5),
                        (r * 0.94, h * 0.78), (r * 0.86, h), (0.001, h)], 64, (0, 0, z))
    if filet:
        tore(R, orpoli(), r * 0.945, h * 0.07, (0, 0, z + h * 0.52))
    return z + h


# ================================================================ l'oiseau mécanique

def oiseau(ouvert=False):
    R = O._racine('oiseau')
    turq = email('turq', (0.005, 0.28, 0.33))
    bleu = email('bleu', (0.008, 0.05, 0.30))
    creme = email('creme', (0.85, 0.68, 0.40))
    z = _socle(R, 0.155, 0.032)
    # boîte à musique
    tour(R, laiton(), [(0.125, 0), (0.135, 0.008), (0.120, 0.016), (0.118, 0.018)], 72, (0, 0, z))
    tour(R, turq, [(0.118, 0), (0.121, 0.025), (0.118, 0.05)], 72, (0, 0, z + 0.018), fond=False)
    tour(R, laiton(), [(0.120, 0), (0.132, 0.008), (0.122, 0.018), (0.085, 0.030), (0.03, 0.036), (0.001, 0.037)],
         72, (0, 0, z + 0.068))
    for i in range(20):
        a = TAU * i / 20
        c = (0.121 * math.cos(a), 0.121 * math.sin(a), z + 0.043)
        tore(R, orpoli(), 0.012, 0.0022, c, (math.pi / 2, 0, a + math.pi / 2), 24, 6)
        boule(R, creme, 0.006, (c[0] * 1.004, c[1] * 1.004, c[2]), seg=10, ann=8)
    for i in range(40):
        a = TAU * i / 40
        boule(R, orpoli(), 0.0042, (0.128 * math.cos(a), 0.128 * math.sin(a), z + 0.076), seg=8, ann=6)
    # clé de remontage, sur le côté droit
    cle = O._racine('cle')
    cle.parent = R
    cle.location = (0.122, -0.02, z + 0.043)
    tube(cle, laiton(), [(0, 0, 0), (0.045, 0, 0)], 0.006, 2, 12)
    for s in (-1, 1):
        tore(cle, orpoli(), 0.017, 0.0048, (0.058, 0, s * 0.019), (math.pi / 2, 0, 0), 32, 10)
    zp = z + 0.105
    # pattes
    for s in (-1, 1):
        tube(R, vieux(), [(s * 0.025, 0.0, zp), (s * 0.028, 0.008, zp + 0.025), (s * 0.022, 0.0, zp + 0.055)], 0.0048, 10, 8)
        for a in (-0.5, 0.0, 0.5):
            tube(R, vieux(), [(s * 0.025, 0.0, zp + 0.004), (s * 0.025 + math.sin(a) * 0.022, -math.cos(a) * 0.024, zp + 0.001)],
                 [0.004, 0.0015], 4, 8)
    # corps
    corps = O._racine('corps')
    corps.parent = R
    corps.location = (0, 0, zp + 0.097)
    parts = [boule(None, turq, 0.055, (0, 0.006, -0.004), (1.0, 1.18, 0.98), 48, 32),
             boule(None, turq, 0.040, (0, -0.030, 0.030), (1, 1, 1.05), 32, 24),
             boule(None, turq, 0.034, (0, 0.050, -0.006), (0.8, 1.4, 0.7), 32, 24)]
    arrondir(parts, 0.0045, 5, turq, corps)
    # plastron en écailles crème
    plume_c = [creme, email('peche', (0.75, 0.30, 0.10))]
    for rang in range(6):
        el = math.radians(-46 + rang * 13)
        n = 6 + (rang % 2)
        for i in range(n):
            a = math.radians(-46 + 92 * i / (n - 1)) * (0.75 + 0.25 * math.cos(el))
            d = Vector((math.sin(a) * math.cos(el), -math.cos(a) * math.cos(el), math.sin(el)))
            p = Vector((0, 0.006, -0.004)) + Vector((d.x * 0.055, d.y * 0.065, d.z * 0.054))
            if rang >= 4:
                p.y -= (rang - 3) * 0.006
            o = boule(corps, plume_c[(rang // 2) % 2], 0.011, p, (1, 0.35, 1.15), 14, 10)
            o.rotation_euler = d.to_track_quat('-Y', 'Z').to_euler()
    tete = O._racine('tete')
    tete.parent = corps
    tete.location = (0, -0.045, 0.062)
    boule(tete, turq, 0.036, (0, 0, 0.004), seg=48, ann=32)
    tore(tete, orpoli(), 0.031, 0.0033, (0, 0.006, -0.019), (math.radians(-18), 0, 0), 48, 8)
    for s in (-1, 1):
        oe = (s * 0.0235, -0.026, 0.011)
        tore(tete, orpoli(), 0.0085, 0.0022, oe, Vector((s * 0.6, -0.75, 0.2)).to_track_quat('Z', 'Y').to_euler(), 32, 8)
        boule(tete, mat('oeil', (0.004, 0.002, 0.002), 0.03, 0.0, Coat_Weight=1.0), 0.0082, oe, seg=16, ann=12)
        boule(tete, lueur('reflet_oeil', (1, 0.95, 0.9), 3), 0.0016, (oe[0] + s * 0.004, oe[1] - 0.0072, oe[2] + 0.003), seg=8, ann=6)
    becs = []
    for s, l in ((1, 0.042), (-1, 0.033)):
        b = O._racine('bec')
        b.parent = tete
        b.location = (0, -0.030, 0.0)
        tour(b, orpoli(), [(0.0125, 0), (0.009, l * 0.4), (0.004, l * 0.75), (0.0004, l)], 24, (0, 0, s * 0.0035),
             (math.pi / 2, 0, 0), (1, 0.48, 1))
        becs.append(b)
    for i, (dx, h, c) in enumerate(((0, 0.062, orpoli()), (-0.012, 0.048, turq), (0.012, 0.048, turq))):
        tube(tete, vieux(), [(dx * 0.3, 0, 0.035), (dx * 0.8, 0.006, 0.035 + h * 0.6), (dx * 1.8, 0.022, 0.035 + h)], 0.0016, 10, 6)
        boule(tete, c, 0.0068, (dx * 1.8, 0.022, 0.035 + h), seg=12, ann=10)
    # ailes : trois rangs de plumes d'émail
    ailes = []
    teintes = [(turq, 7, 0.115, 0.0), (bleu, 6, 0.090, -0.010), (orpoli(), 5, 0.052, -0.018)]
    for s in (-1, 1):
        a = O._racine('aile')
        a.parent = corps
        a.location = (s * 0.048, 0.008, 0.012)
        for r, (m, n, L, dy) in enumerate(teintes):
            for i in range(n):
                u = i / (n - 1)
                ang = math.radians(72 - 118 * u)
                l = L * (1.0 - 0.38 * u)
                w = l * 0.17
                c = [(0, -w * 0.4), (l * 0.35, -w), (l * 0.75, -w * 0.85), (l, -w * 0.1), (l * 0.92, w * 0.55),
                     (l * 0.6, w * 0.8), (0, w * 0.4)]
                ca, sa = math.cos(ang), math.sin(ang)
                plaque(a, m, [(s * (x * ca - y * sa), x * sa + y * ca) for x, y in c], 0.0036,
                       (0, dy - i * 0.0009, 0))
                if r == 0:
                    tube(a, orpoli(), [(0, dy - i * 0.0009 - 0.003, 0), (s * ca * l * 0.9, dy - i * 0.0009 - 0.003, sa * l * 0.9)],
                         [0.0015, 0.0004], 3, 6)
        boule(a, orpoli(), 0.012, (0, -0.022, 0), (1, 0.6, 1), 20, 14)
        ailes.append((s, a))
    # queue
    queue = O._racine('queue')
    queue.parent = corps
    queue.location = (0, 0.075, -0.004)
    for i in range(5):
        ang = math.radians(-34 + 17 * i)
        m = turq if i % 2 == 0 else bleu
        bout = Vector((math.sin(ang) * 0.075, 0.075, 0.055 + math.cos(ang) * 0.055))
        tube(queue, m, [(0, 0, 0), bout * 0.55 + Vector((0, 0.01, 0)), bout], [0.005, 0.012, 0.004], 18, 10, aplati=0.3)
        boule(queue, orpoli(), 0.0085, bout, (1, 0.45, 1), 14, 10)
    notes = []
    mn = lueur('note_or', (1.0, 0.58, 0.14), 3.0)
    for i in range(4):
        notes.append(note(R, mn, 0.030, (0, -0.1, zp + 0.17)))
    R['_d'] = 1
    R.__setitem__('zp', zp)
    oiseau.parties = (cle, corps, tete, becs, ailes, queue, notes)
    return R


def oiseau_action(R, n):
    cle, corps, tete, becs, ailes, queue, notes = oiseau.parties
    zp = R['zp']

    def maj(t):
        chant = S.courbe(t, [(0.10, 0), (0.18, 1), (0.74, 1), (0.82, 0)])
        cle.rotation_euler.x = -TAU * 2 * S.lisse(0, 0.9, t)
        bat = S.courbe(t, [(0.18, 0), (0.25, 1), (0.34, -0.4), (0.43, 1), (0.52, -0.4), (0.61, 1), (0.74, 0)])
        for s, a in ailes:
            a.rotation_euler = (0, -s * (bat * 0.50 - 0.05), s * (0.28 + 0.20 * bat))
        ouvre = chant * (0.5 + 0.5 * math.sin(TAU * 5 * t - 1.2))
        becs[0].rotation_euler.x = -0.38 * ouvre
        becs[1].rotation_euler.x = 0.30 * ouvre
        tete.rotation_euler = (-0.28 * chant, 0, 0.38 * math.sin(TAU * t) * (1 - chant * 0.5)
                               + 0.5 * S.courbe(t, [(0.84, 0), (0.89, 1), (0.96, 0)]))
        corps.location.z = zp + 0.097 + 0.008 * math.sin(TAU * 3 * t) * chant
        queue.rotation_euler.x = 0.22 * chant * math.sin(TAU * 4 * t)
        for i, o in enumerate(notes):
            u = (t - 0.16 - i * 0.14) / 0.42
            montrer(o, 0 < u < 1)
            s = -1 if i % 2 else 1
            o.location = (s * (0.075 + 0.07 * u + 0.012 * math.sin(TAU * u * 1.5)), -0.07, zp + 0.14 + 0.14 * u)
            o.rotation_euler.y = 0.35 * math.sin(TAU * u + i)
            o.scale = [max(0.01, math.sin(math.pi * min(1, max(0, u))) ** 0.5)] * 3
    return maj


# ================================================================ l'horloge molle

def molle():
    R = O._racine('molle')
    # un vieux livre épais posé sur un coin de meuble : l'horloge s'y avachit
    boite(R, bois('acajou'), (0.44, 0.20, 0.20), (0, 0.10, 0.10), 0.012)
    boite(R, bois('noyer'), (0.47, 0.23, 0.028), (0, 0.10, 0.214), 0.008)
    boite(R, laiton(), (0.45, 0.004, 0.006), (0, -0.002, 0.193), 0.0015)
    boite(R, bois('noyer'), (0.47, 0.23, 0.026), (0, 0.10, 0.012), 0.006)
    tore(R, orpoli(), 0.030, 0.006, (0, -0.006, 0.085), (math.pi / 2, 0, 0))
    boule(R, orpoli(), 0.012, (0, -0.004, 0.116), seg=16, ann=10)
    m_cadran = peinture('cadran_ivoire', 'cadran-ivoire.png', (0.72, 0.62, 0.42), 0.18)
    m_or = orpoli()
    rho = 0.150          # rayon
    bord_z = 0.240       # dessus du livre (+ demi-épaisseur)
    cz = 0.012           # où le centre du cadran tombe par rapport à l'arête (abscisse déroulée)

    def place(u, v, t, dy):
        """(u, v) sur le disque à plat (v>0 vers l'arrière) -> point 3D drapé ; dy = épaisseur."""
        u, v = np.asarray(u, float), np.asarray(v, float)
        s = -(v - cz)                                   # distance parcourue au-delà de l'arête
        rc = 0.028
        lon = rc * math.pi / 2
        bas = np.clip((-v) / rho, 0, 1)
        coul = 0.30 + t
        etire = coul * 0.11 * bas ** 3 * np.exp(-((u - 0.035) / 0.05) ** 2) + 0.05 * bas ** 2 * np.exp(-((u + 0.05) / 0.035) ** 2)
        sp = s + etire * (s > 0)
        x = u * (1 + 0.10 * np.clip(s / rho, 0, 1) - 0.16 * np.exp(-((s - 0.15) / 0.07) ** 2))
        ang = np.clip(sp / rc, 0, math.pi / 2)
        y = np.where(sp <= 0, -sp, -rc * np.sin(ang))
        z = np.where(sp <= 0, bord_z, bord_z - rc * (1 - np.cos(ang)) - np.maximum(0, sp - lon))
        y = y - 0.020 * np.sin(np.clip((sp - lon) / 0.22, 0, 1) * math.pi) * (sp > lon)
        # la partie arrière gondole un peu
        z = z + 0.006 * np.sin(u * 22) * np.clip(-sp / 0.08, 0, 1)
        # normale (vers l'extérieur de l'horloge)
        ny = -np.sin(ang)
        nz = np.cos(ang)
        return np.stack([x, y + ny * dy, z + nz * dy], axis=-1)

    # maillage polaire
    na, nr = 128, 40
    radii = np.linspace(0, 1, nr + 1)[1:]
    uv_plat = [(0.0, 0.0)]
    for k in radii:
        for i in range(na):
            a = TAU * i / na
            uv_plat.append((rho * k * math.cos(a), rho * k * math.sin(a)))
    uv_plat = np.array(uv_plat)
    faces = [(0, 1 + i, 1 + (i + 1) % na) for i in range(na)]
    for r in range(nr - 1):
        for i in range(na):
            a, b = 1 + r * na + i, 1 + r * na + (i + 1) % na
            faces.append((a, a + na, b + na, b))
    dessus = maille(R, 'dessus', place(uv_plat[:, 0], uv_plat[:, 1], 0, 0.009), faces, m_cadran, recalc=False, angle=80)
    uvs(dessus, [(0.5 + u / rho / 2 * 1.06, 0.5 + v / rho / 2 * 1.06) for u, v in uv_plat])
    dessous = maille(R, 'dessous', place(uv_plat[:, 0], uv_plat[:, 1], 0, -0.009), [f[::-1] for f in faces], laiton(),
                     recalc=False, angle=80)
    # cerclage : boudin le long du bord
    nb, nc = 128, 12
    ang = np.linspace(0, TAU, nb, endpoint=False)

    def bord(t, gros=0.012):
        c = place(rho * np.cos(ang), rho * np.sin(ang), t, 0)
        tg = np.roll(c, -1, 0) - np.roll(c, 1, 0)
        tg /= np.linalg.norm(tg, axis=1)[:, None]
        n1 = place(rho * np.cos(ang), rho * np.sin(ang), t, 0.01) - c
        n1 -= tg * (n1 * tg).sum(1)[:, None]
        n1 /= np.linalg.norm(n1, axis=1)[:, None]
        n2 = np.cross(tg, n1)
        q = np.linspace(0, TAU, nc, endpoint=False)
        return (c[:, None, :] + gros * (np.cos(q)[None, :, None] * n1[:, None, :] + np.sin(q)[None, :, None] * n2[:, None, :])).reshape(-1, 3)
    fb = []
    for i in range(nb):
        for j in range(nc):
            a, b = i * nc + j, i * nc + (j + 1) % nc
            c, d = ((i + 1) % nb) * nc + j, ((i + 1) % nb) * nc + (j + 1) % nc
            fb.append((a, c, d, b))
    tourd = maille(R, 'cercle', bord(0), fb, m_or, angle=80)

    def aig(long, larg, a):
        """Aiguille couchée sur le cadran, angle a (0 = 12 h, sens horaire)."""
        l = [(-larg, -0.15), (larg, -0.15), (larg * 0.45, 0.6), (larg * 1.5, 0.72), (0, 1.0), (-larg * 1.5, 0.72), (-larg * 0.45, 0.6)]
        pts = []
        for i in range(len(l)):
            (x0, y0), (x1, y1) = l[i], l[(i + 1) % len(l)]
            for k in range(8):
                x = (x0 + (x1 - x0) * k / 8) * long
                y = (y0 + (y1 - y0) * k / 8) * long
                pts.append((x * math.cos(a) + y * math.sin(a), -x * math.sin(a) + y * math.cos(a)))
        return np.array(pts)
    m_noir = mat('aig_noire', (0.012, 0.008, 0.02), 0.22, 0.8)
    aigs = []
    for long, larg in ((0.085, 0.07), (0.122, 0.045)):
        p = aig(long, larg, 0)
        o = maille(R, 'aig', place(p[:, 0], p[:, 1] + cz - 0.0, 0, 0.0125), [tuple(range(len(p)))], m_noir,
                   lisse=False, recalc=False)
        aigs.append((long, larg, o))
    moyeu = boule(R, m_or, 0.012, place(0, cz, 0, 0.012), seg=20, ann=12)
    goutte = boule(R, m_or, 0.014, seg=24, ann=18)
    fil = maille(R, 'fil', [(0, 0, 0)] * 40, [(i * 8 + j, i * 8 + (j + 1) % 8, (i + 1) * 8 + (j + 1) % 8, (i + 1) * 8 + j)
                                            for i in range(4) for j in range(8)], m_or, angle=80, recalc=False)
    flaque = tour(R, m_or, [(0.030, 0), (0.026, 0.003), (0.012, 0.005), (0.001, 0.0055)], 48, (0.035, -0.03, 0))
    flaque.parent = R

    def pose(o, p):
        o.data.vertices.foreach_set('co', np.asarray(p, np.float32).ravel())
        o.data.update()

    def maj(t):
        # l'étirement monte, la goutte tombe (0,62), la pâte remonte d'un coup
        coul = S.courbe(t, [(0.0, 0.0), (0.62, 0.40), (0.70, -0.06), (0.80, 0.05), (1.0, 0.0)])
        pose(dessus, place(uv_plat[:, 0], uv_plat[:, 1], coul, 0.009))
        pose(dessous, place(uv_plat[:, 0], uv_plat[:, 1], coul, -0.009))
        pose(tourd, bord(coul))
        gliss = S.courbe(t, [(0.0, 0.0), (0.55, 0.0), (0.66, 1.0), (0.75, 1.0), (0.98, 2.0)])
        for (long, larg, o), a in zip(aigs, (math.radians(-55), math.radians(70))):
            a2 = a + (math.radians(100) if long > 0.1 else math.radians(25)) * gliss * 0.5 + (0.3 * math.sin(math.pi * gliss) if long > 0.1 else 0)
            p = aig(long, larg, a2 if gliss < 2 else a)
            pose(o, place(p[:, 0], p[:, 1] + cz, coul, 0.0128))
        # point le plus bas du bord
        c = place(rho * np.cos(ang), rho * np.sin(ang), coul, 0)
        bas = c[np.argmin(c[:, 2])]
        tombe = t >= 0.62 and t < 0.80
        if t < 0.62:
            pend = 0.005 + 0.05 * S.lisse(0.1, 0.62, t)
            g = Vector((bas[0], bas[1] - 0.004, bas[2] - pend))
            gros = 0.4 + 0.75 * S.lisse(0.05, 0.6, t)
            g.z = max(g.z, 0.018)
        elif tombe:
            u = (t - 0.62) / 0.18
            g = Vector((bas[0], bas[1] - 0.006, max(0.008, 0.085 * (1 - u * u * 2.2))))
            gros = 1.1 * (1 - S.lisse(0.6, 1.0, u))
        else:
            g = Vector((bas[0], bas[1] - 0.004, bas[2] - 0.004))
            gros = 0.4 * S.lisse(0.8, 1.0, t)
        goutte.location = g
        goutte.scale = (gros * 0.9, gros * 0.9, gros * (1.35 if tombe else 1.15))
        haut = Vector((bas[0], bas[1], bas[2]))
        pts = []
        for i in range(5):
            u = i / 4
            p = haut.lerp(g, u)
            r = 0.0075 * (1 - 0.75 * math.sin(math.pi * u * 0.9)) * (0 if t >= 0.62 else 1) + 0.00001
            for j in range(8):
                q = TAU * j / 8
                pts.append((p.x + r * math.cos(q), p.y + r * math.sin(q), p.z))
        pose(fil, pts)
        k = S.courbe(t, [(0.0, 0.8), (0.68, 0.8), (0.76, 1.5), (1.0, 0.8)])
        flaque.location = (bas[0], bas[1] - 0.006, 0)
        flaque.scale = (k, k, 1)
    maj(0)
    return_fn = maj
    molle.maj = return_fn
    return R


def molle_action(R, n):
    return molle.maj


# ================================================================ le planétaire dans l'horloge

def orrery():
    R = O._racine('orrery')
    cz, r = 0.30, 0.17
    m_nuit = peinture('cadran_nuit', 'cadran-nuit.png', (0.004, 0.008, 0.045), 0.22, emis=0.12)
    _socle(R, 0.15, 0.04, 'acajou')
    tour(R, laiton(), [(0.07, 0), (0.05, 0.018), (0.022, 0.04), (0.030, 0.06), (0.018, 0.075), (0.045, 0.095)], 48, (0, 0, 0.04))
    # caisson rond
    tour(R, bois('acajou'), [(0.001, -0.02), (r * 1.02, -0.02), (r + 0.045, -0.01), (r + 0.045, 0.062), (r + 0.030, 0.075),
                             (r + 0.004, 0.066), (r + 0.002, 0.012), (r, 0.012)], 96, (0, 0.03, cz), (math.pi / 2, 0, 0), fond=False)
    disque(R, m_nuit, r + 0.003, (0, 0.017, cz))
    lunette(R, laiton(), r, (0, -0.040, cz), 0.014, grains=48)
    tore(R, orpoli(), r + 0.040, 0.005, (0, -0.045, cz), (math.pi / 2, 0, 0), 96)
    # couronnement et volutes
    for a in (90, 150, 30, 210, 330):
        a = math.radians(a)
        p = Vector((math.cos(a) * (r + 0.052), -0.008, cz + math.sin(a) * (r + 0.052)))
        boule(R, laiton(), 0.017, p, seg=24, ann=16)
        boule(R, orpoli(), 0.008, p + Vector((math.cos(a) * 0.022, 0, math.sin(a) * 0.022)), seg=16, ann=10)
    for s in (-1, 1):
        tube(R, laiton(), [(s * 0.02, 0.0, 0.118), (s * 0.085, -0.01, 0.075), (s * 0.125, -0.01, 0.060), (s * 0.115, -0.015, 0.100),
                           (s * 0.095, -0.012, 0.088)], [0.010, 0.007, 0.003], 40, 10)
    # soleil
    soleil = O._racine('soleil')
    soleil.parent = R
    soleil.location = (0, -0.020, cz)
    m_sol = lueur('soleil', (1.0, 0.50, 0.08), 2.2)
    boule(soleil, m_sol, 0.026, seg=32, ann=24)
    plaque(soleil, orpoli(), etoile_pts(16, 0.049, 0.027), 0.004, (0, 0.012, 0))
    # planètes : (rayon d'orbite, taille, matière, tours, phase)
    plan = [(0.052, 0.0095, email('mercure', (0.65, 0.30, 0.12)), 4, 0.4),
            (0.078, 0.0135, nacre('venus', (0.9, 0.72, 0.5), 380, 0.15, 0.5), 3, 2.4),
            (0.108, 0.0155, email('terre', (0.01, 0.14, 0.55)), 2, 4.5),
            (0.142, 0.0195, email('geante', (0.55, 0.09, 0.03)), 1, 1.2)]
    planetes = []
    for i, (d, s, m, k, ph) in enumerate(plan):
        tore(R, orpoli(), d, 0.0014, (0, -0.004 - i * 0.003, cz), (math.pi / 2, 0, 0), 128, 6)
        p = O._racine('orbite')
        p.parent = R
        p.location = (0, -0.022 - i * 0.004, cz)
        tube(p, laiton(), [(0, 0.012, 0), (d * 0.5, 0.012, 0), (d, 0.012, 0), (d, 0, 0)], 0.0024, 24, 8)
        boule(p, m, s, (d, -0.004, 0), seg=32, ann=24)
        if i == 2:
            boule(p, email('continent', (0.05, 0.28, 0.05)), s * 0.55, (d - s * 0.3, -0.004 - s * 0.55, s * 0.3), (1, 0.5, 0.8))
            boule(p, nacre('perle', (0.9, 0.9, 0.95), 300), s * 0.33, (d + s * 1.5, -0.008, s * 1.1))
        if i == 3:
            an = tore(p, orpoli(), s * 1.65, 0.0022, (d, -0.004, 0), (math.radians(68), math.radians(20), 0), 64, 6)
            tore(p, nacre('anneau', (0.8, 0.6, 0.4), 500), s * 1.4, 0.0028, (d, -0.004, 0), (math.radians(68), math.radians(20), 0), 64, 6)
        planetes.append((p, k, ph))
    # comète
    com = O._racine('comete')
    com.parent = R
    m_com = lueur('comete', (0.45, 0.75, 1.0), 4.0)
    boule(com, m_com, 0.008, seg=12, ann=10)
    for i in range(1, 16):
        boule(com, m_com, 0.0068 * (1 - i / 17), (-i * 0.0085, 0, 0.0004 * i * i), (1.4, 0.6, 0.7), 8, 6)
    # verre bombé
    v = disque(R, verre(), r, (0, -0.062, cz), bombe=0.022)
    v['hors_cadre'] = True
    orrery.parties = (soleil, planetes, com, m_sol, cz)
    return R


def orrery_action(R, n):
    soleil, planetes, com, m_sol, cz = orrery.parties

    def maj(t):
        soleil.rotation_euler.y = TAU * t / 8
        force_lueur(m_sol, 2.2 + 0.9 * math.sin(TAU * 2 * t))
        for p, k, ph in planetes:
            p.rotation_euler.y = ph + TAU * k * t
        u = (t - 0.35) / 0.4
        montrer(com, 0 < u < 1)
        com.location = (-0.135 + 0.27 * u, -0.052, cz + 0.105 - 0.09 * u * u)
        com.rotation_euler.y = math.atan(0.65 * u)
        com.scale = [max(0.05, math.sin(math.pi * min(1, max(0, u))) ** 0.4)] * 3
    return maj


# ================================================================ le sablier à rebours

def sablier():
    R = O._racine('sablier')
    H, rb = 0.20, 0.088           # demi-hauteur des ampoules, rayon max
    zc = 0.05 + H                 # col
    m_sable = mat('sable', (0.95, 0.55, 0.10), 0.5, 0.35, 0.9, (1.0, 0.48, 0.06))
    m_grain = lueur('grain_sable', (1.0, 0.62, 0.16), 4.0)
    tout = O._racine('tout')
    tout.parent = R
    tout.location = (0, 0, zc)

    def rayon(u):
        """Profil de l'ampoule ; u = distance au col / H."""
        u = min(1.0, max(0.0, u))
        return 0.0085 + (rb - 0.0085) * math.sin(math.pi / 2 * min(1, u / 0.62)) ** 1.6 * (1 - 0.22 * S.lisse(0.72, 1.0, u))

    prof = [(rayon(abs(i / 24 - 1)), (i / 24 - 1) * H) for i in range(49)]
    v = tour(tout, cristal(), prof, 72, fond=False, angle=80)
    for s in (-1, 1):
        z = s * (H + 0.022)
        disqp = [(0.001, -0.024), (0.108, -0.024), (0.122, -0.012), (0.118, 0.002), (0.110, 0.008), (0.112, 0.020), (0.001, 0.022)]
        tour(tout, bois('acajou'), disqp, 72, (0, 0, z + s * 0.004))
        tore(tout, orpoli(), 0.115, 0.0055, (0, 0, z + s * 0.002))
        tore(tout, orpoli(), 0.055, 0.007, (0, 0, s * (H - 0.002)))
        tore(tout, laiton(), 0.0125, 0.005, (0, 0, s * 0.010))
        boule(tout, orpoli(), 0.018, (0, 0, z + s * 0.030), (1, 1, 0.7))
    tore(tout, orpoli(), 0.0105, 0.0045, (0, 0, 0))
    for k in range(4):
        a = math.radians(45 + 90 * k)
        x, y = 0.104 * math.cos(a), 0.104 * math.sin(a)
        col = [(0.008, -H), (0.014, -H + 0.012), (0.007, -H + 0.030)]
        for i in range(1, 12):
            z = -H + 0.03 + (2 * H - 0.06) * i / 12
            col.append((0.0058 + 0.0045 * abs(math.sin(math.pi * i / 3)) ** 3, z))
        col += [(0.007, H - 0.030), (0.014, H - 0.012), (0.008, H)]
        tour(tout, laiton(), col, 20, (x, y, 0))
    # tas de sable : surfaces de révolution recalculées
    na, nr, nh = 64, 8, 20

    def faces():
        f = []
        tot = nh + 1 + nr
        for i in range(tot - 1):
            for j in range(na):
                a, b = i * na + j, i * na + (j + 1) % na
                f.append((a, b, b + na, a + na))
        return f
    bas = maille(tout, 'tas_bas', [(0, 0, 0)] * ((nh + 1 + nr) * na), faces(), m_sable, angle=50, recalc=False)
    haut = maille(tout, 'tas_haut', [(0, 0, 0)] * ((nh + 1 + nr) * na), faces(), m_sable, angle=50, recalc=False)

    def tas(o, signe, q, creux):
        """q = part du sable ; signe -1 : ampoule du bas (posé), +1 : ampoule du haut (collé au plafond)."""
        hmax = 0.58 * H
        h = max(0.002, hmax * q ** 0.7)
        pts = []
        u0, u1 = 0.985, 0.985 - h / H
        for i in range(nh + 1):
            u = u0 + (u1 - u0) * i / nh
            r = rayon(u) - 0.003
            for j in range(na):
                a = TAU * j / na
                pts.append((r * math.cos(a), r * math.sin(a), signe * u * H))
        R1 = rayon(u1) - 0.003
        for k in range(1, nr + 1):
            w = 1 - k / nr
            r = max(0.0003, R1 * w)
            relief = (1 - w) * creux * (0.35 + 0.65 * math.sin(math.pi * min(1, q)))
            for j in range(na):
                a = TAU * j / na
                gr = 0.0018 * math.sin(a * 7 + k * 2.4) * math.sin(a * 13 - k) * w
                z = u1 * H - relief + gr
                z = min(u0 * H, max(0.015, z))
                pts.append((r * math.cos(a), r * math.sin(a), signe * z))
        o.data.vertices.foreach_set('co', np.asarray(pts, np.float32).ravel())
        o.data.update()
        montrer(o, q > 0.005)
    g = random.Random(5)
    grains = []
    for i in range(90):
        o = boule(tout, m_grain, g.uniform(0.0022, 0.0036), seg=6, ann=4)
        grains.append((o, i / 90, g.uniform(0, TAU), g.random()))
    eclats = []
    for i in range(10):
        e = etincelle(R, lueur('eclat_or', (1.0, 0.75, 0.3), 5), 0.014)
        a = g.uniform(-1.4, 1.4)
        eclats.append((e, Vector((0.14 * math.sin(a), -0.10, zc + g.uniform(-0.15, 0.22))), g.random()))

    def maj(t):
        q = min(1.0, t / 0.76)                   # part montée
        tourne = S.lisse(0.78, 0.98, t)
        tas(bas, -1, 1 - q, -0.030)              # cône renversé : entonnoir qui se creuse en bas
        tas(haut, +1, q, 0.050)                  # le tas pend du plafond, pointe vers le bas
        tout.rotation_euler.y = math.pi * tourne
        h_bas = (0.985 - 0.58 * max(0.002, (1 - q) ** 0.7)) * H
        h_haut = (0.985 - 0.58 * max(0.002, q ** 0.7)) * H
        coule = 0.01 < t < 0.76
        for o, ph, a, k in grains:
            u = (ph + t * 9) % 1.0
            z = -h_bas + (h_bas + h_haut - 0.02) * u
            r = (0.0028 + 0.012 * k * (abs(z) / H) ** 2) * (1 if abs(z) > 0.03 else 0.4)
            o.location = (r * math.cos(a + u * 9), r * math.sin(a + u * 9), z)
            montrer(o, coule)
        for e, p, ph in eclats:
            u = (ph + t * 2) % 1.0
            e.location = p + Vector((0, 0, 0.05 * u))
            e.scale = [max(0.02, math.sin(math.pi * u) ** 3)] * 3
    sablier.maj = maj
    maj(0.3)
    return R


def sablier_action(R, n):
    return sablier.maj


# ================================================================ le poisson de laiton

def poisson():
    R = O._racine('poisson')
    zc = 0.25
    _socle(R, 0.12, 0.035, 'noyer')
    tube(R, laiton(), [(0.0, 0, 0.035), (0.012, 0, 0.09), (-0.008, 0, 0.14), (0.005, 0, zc - 0.07)], [0.014, 0.007], 24, 12)
    for k in range(3):
        a = TAU * k / 3 + 0.4
        tube(R, orpoli(), [(0, 0, 0.075), (0.06 * math.cos(a), 0.06 * math.sin(a), 0.052),
                           (0.045 * math.cos(a), 0.045 * math.sin(a), 0.037)], [0.006, 0.003], 20, 8)
    L = 0.36          # tête à -x

    def sect(u):
        """u de 0 (museau) à 1 (pédoncule) : (demi-hauteur, demi-largeur, axe z)."""
        h = S.courbe(u, [(0, 0.014), (0.16, 0.070), (0.36, 0.092), (0.62, 0.066), (0.86, 0.026), (1.0, 0.020)])
        return h, h * 0.52, 0.004 * math.sin(math.pi * u)

    def pt(u, a, k=1.0):
        h, w, dz = sect(u)
        return Vector((-L / 2 + L * u, -w * k * math.cos(a), dz + h * k * math.sin(a)))
    parts = []
    corps = O._racine('corps')
    corps.parent = R
    nu, na = 48, 40
    v = [pt(i / nu, TAU * j / na, 0.96) for i in range(nu + 1) for j in range(na)]
    f = [(i * na + j, i * na + (j + 1) % na, (i + 1) * na + (j + 1) % na, (i + 1) * na + j) for i in range(nu) for j in range(na)]
    f += [tuple(range(na)), tuple(range(nu * na, (nu + 1) * na))]
    parts.append(maille(corps, 'flanc', v, f, vieux(), angle=70))
    # écailles : tuiles rivetées
    teintes = [laiton(), orpoli(), mat('cuivre', (0.75, 0.22, 0.08), 0.24, 1.0)]
    for i in range(12):
        u = 0.285 + i * 0.056
        h = sect(u)[0]
        n = max(8, int(TAU * h * 0.8 / 0.019))
        for j in range(n):
            a = TAU * (j + 0.5 * (i % 2)) / n
            du, da = 0.075, TAU / n * 0.72
            vs = [pt(u - du * 0.35, a - da, 0.99), pt(u - du * 0.35, a, 1.0), pt(u - du * 0.35, a + da, 0.99),
                  pt(min(1, u + du * 0.35), a - da * 0.8, 1.05), pt(min(1, u + du * 0.55), a, 1.09), pt(min(1, u + du * 0.35), a + da * 0.8, 1.05)]
            m = teintes[2] if math.sin(a) < -0.55 else teintes[(i // 2 + (1 if math.sin(a) > 0.6 else 0)) % 2]
            if math.sin(a) > 0.75:
                m = teintes[2]
            parts.append(maille(corps, 'ecaille', vs, [(0, 1, 4, 3), (1, 2, 5, 4)], m, angle=30, recalc=False))
            if i % 2 == 0:
                parts.append(boule(corps, orpoli(), 0.0026, pt(u - du * 0.05, a, 1.06), seg=6, ann=4))
    # tête : casque lisse
    v = [pt(0.02 + 0.28 * i / 12, TAU * j / na, 1.06) for i in range(13) for j in range(na)]
    f = [(i * na + j, i * na + (j + 1) % na, (i + 1) * na + (j + 1) % na, (i + 1) * na + j) for i in range(12) for j in range(na)]
    parts.append(maille(corps, 'casque', v, f, orpoli(), angle=70, recalc=False))
    for u in (0.30, 0.055):
        parts.append(tube(corps, laiton(), [pt(u, TAU * j / 24, 1.08) for j in range(25)], 0.0048, 60, 8))
    for s in (-1, 1):
        ouie = [pt(0.235 + 0.05 * math.cos(q), math.pi * (0 if s < 0 else 1) * 0 + (q - math.pi / 2) * 0.62, 1.08) for q in np.linspace(0.1, math.pi - 0.1, 12)]
        oe = pt(0.135, 0.42 if s < 0 else math.pi - 0.42, 1.08)
        oe.y = s * abs(oe.y)
        o = tore(corps, laiton(), 0.021, 0.0055, oe, (math.pi / 2, 0, 0), 40, 10)
        parts += [o, boule(corps, email('oeil_blanc', (0.9, 0.82, 0.6)), 0.0195, oe, (1, 0.6, 1)),
                  boule(corps, mat('oeil', (0.004, 0.002, 0.002), 0.03, 0.0, Coat_Weight=1.0), 0.0115, oe + Vector((-0.003, s * 0.010, 0)), (1, 0.6, 1)),
                  boule(corps, lueur('reflet_oeil', (1, 0.95, 0.9), 3), 0.0025, oe + Vector((-0.007, s * 0.0175, 0.006)), seg=8, ann=6)]
    # lèvres
    levres = []
    for s in (1, -1):
        b = O._racine('levre')
        b.parent = R
        b.location = (-L / 2 + 0.010, 0, zc + s * 0.004)
        tube(b, orpoli(), [(0.012, -0.013, 0), (-0.010, -0.010, s * 0.003), (-0.017, 0, s * 0.005), (-0.010, 0.010, s * 0.003), (0.012, 0.013, 0)],
             0.0058, 24, 10)
        levres.append((s, b))
    # nageoires : membranes d'ambre à rayons de laiton
    ambre = mat('ambre', (1.0, 0.42, 0.05), 0.08, 0.0, 0.25, (1.0, 0.35, 0.02), Transmission_Weight=0.85, IOR=1.3)

    def nageoire(base, bouts, par):
        """base : liste de points d'attache ; bouts : extrémités des rayons (même nombre)."""
        pts, fs = [], []
        n = len(base)
        bord = []
        for i in range(n - 1):
            for k in range(6):
                w = k / 6
                a, b = Vector(base[i]).lerp(Vector(base[i + 1]), w), Vector(bouts[i]).lerp(Vector(bouts[i + 1]), w)
                b = a + (b - a) * (1 - 0.14 * math.sin(math.pi * w))
                bord.append((a, b))
        bord.append((Vector(base[-1]), Vector(bouts[-1])))
        for a, b in bord:
            for k in range(9):
                pts.append(a.lerp(b, k / 8))
        for i in range(len(bord) - 1):
            for k in range(8):
                a = i * 9 + k
                fs.append((a, a + 9, a + 10, a + 1))
        par.append(maille(corps, 'membrane', pts, fs, ambre, angle=80, recalc=False))
        for a, b in zip(base, bouts):
            par.append(tube(corps, orpoli(), [a, Vector(a).lerp(Vector(b), 0.5), b], [0.0042, 0.0016], 14, 8))
            par.append(boule(corps, orpoli(), 0.0036, b, seg=8, ann=6))
    ue = pt(1.0, 0)
    x1 = L / 2
    nageoire([(x1 - 0.015, 0, 0.015), (x1 - 0.005, 0, 0.007), (x1, 0, 0), (x1 - 0.005, 0, -0.007), (x1 - 0.015, 0, -0.015)],
             [(x1 + 0.105, 0, 0.125), (x1 + 0.080, 0, 0.065), (x1 + 0.050, 0, 0.0), (x1 + 0.080, 0, -0.060), (x1 + 0.100, 0, -0.105)], parts)
    top = [pt(u, math.pi / 2, 0.98) for u in (0.28, 0.40, 0.52, 0.66)]
    nageoire(top, [top[0] + Vector((0.015, 0, 0.060)), top[1] + Vector((0.045, 0, 0.082)),
                   top[2] + Vector((0.062, 0, 0.058)), top[3] + Vector((0.050, 0, 0.022))], parts)
    bot = [pt(u, -math.pi / 2, 0.98) for u in (0.55, 0.64, 0.73)]
    nageoire(bot, [bot[0] + Vector((0.010, 0, -0.052)), bot[1] + Vector((0.040, 0, -0.048)), bot[2] + Vector((0.045, 0, -0.018))], parts)
    flanc = []
    for s in (-1, 1):
        base = [pt(0.32, s and (-0.15 if s < 0 else math.pi + 0.15), 1.08), pt(0.33, -0.45 if s < 0 else math.pi + 0.45, 1.08)]
        for p in base:
            p.y = s * abs(p.y)
        m = (base[0] + base[1]) / 2
        bouts = [m + Vector((0.075, s * 0.040, 0.010)), m + Vector((0.062, s * 0.035, -0.052))]
        nageoire([base[0], m, base[1]], [bouts[0], m + Vector((0.085, s * 0.045, -0.022)), bouts[1]], flanc)
    objs = list(corps.children)
    corps.location = (0, 0, zc)
    souple = Souple(objs)          # repos dans le repère du corps (museau à -x)
    bulles = []
    g = random.Random(2)
    for i in range(6):
        b = boule(R, cristal('bulle', (0.9, 0.97, 1.0), 0.0, 1.12), g.uniform(0.009, 0.019), seg=20, ann=14)
        bulles.append((b, i / 6, g.uniform(-1, 1)))

    def maj(t):
        def f(p):
            u = np.clip((p[:, 0] + L / 2) / L, 0, 1.5)
            p[:, 1] += 0.052 * u ** 2 * np.sin(TAU * (2 * t - u * 0.75))
            p[:, 0] -= 0.014 * u ** 3 * np.abs(np.sin(TAU * (2 * t - u * 0.75)))
            p[:, 2] += 0.010 * np.clip(np.abs(p[:, 1]) - 0.05, 0, 1) / 0.05 * math.sin(TAU * 4 * t)
            return p
        souple(f)
        corps.location = (0, 0, zc + 0.007 * math.sin(TAU * t * 2 - 1))
        corps.rotation_euler = (0, 0.05 * math.sin(TAU * t), 0)
        o = 0.5 + 0.5 * math.sin(TAU * 3 * t - 1.4)
        for s, b in levres:
            b.location.z = zc + s * (0.004 + 0.008 * o)
        for b, ph, k in bulles:
            u = (t + ph) % 1.0
            b.location = (-L / 2 - 0.045 - 0.035 * math.sin(TAU * u + k) - 0.02 * u, -0.01 + 0.02 * k, zc + 0.01 + 0.17 * u)
            b.scale = [max(0.05, min(1, u * 5) * (1 - S.lisse(0.9, 1.0, u)) * (0.5 + u * 0.6))] * 3
    poisson.maj = maj
    maj(0)
    return R


def poisson_action(R, n):
    return poisson.maj


# ================================================================ inscription

MERVEILLES = {
    'oiseau': dict(etiquette='L\'oiseau mécanique chante et bat des ailes.', famille='automate',
                   faire=oiseau, action=oiseau_action, images=32, cadence=12, boucle='boucle',
                   son='ressort que l\'on remonte puis trilles de boîte à musique', effet='notes dorées',
                   lieu='vitrine des automates', az=14, el=13, pose=0.43),
    'molle': dict(etiquette='L\'horloge molle dégouline.', famille='horloges',
                  faire=molle, action=molle_action, images=32, cadence=10, boucle='boucle',
                  son='tic-tac qui ralentit puis « ploc »', effet='goutte d\'or', lieu='mur des horloges', az=17, el=25, pose=0.45),
    'orrery': dict(etiquette='Un petit système solaire tourne dans l\'horloge.', famille='horloges',
                   faire=orrery, action=orrery_action, images=36, cadence=10, boucle='boucle',
                   son='carillon très doux, rouages', effet='comète', lieu='horloge de parquet', az=10, el=8, pose=0.55),
    'sablier': dict(etiquette='Le sable coule vers le haut.', famille='sablier',
                    faire=sablier, action=sablier_action, images=36, cadence=12, boucle='boucle',
                    son='pluie de sable à l\'envers, puis un « vlouf » quand il se retourne', effet='paillettes dorées',
                    lieu='palier des horloges', el=9, pose=0.45, expo=-0.1),
    'poisson': dict(etiquette='Le poisson de laiton nage sur place.', famille='automate',
                    faire=poisson, action=poisson_action, images=32, cadence=14, boucle='boucle',
                    son='bulles et petits cliquetis', effet='bulles', lieu='vitrine des automates', az=16, el=8, pose=0.08),
}
