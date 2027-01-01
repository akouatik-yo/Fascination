"""Merveilles mécaniques, lot 1 : oiseau, horloge molle, planétaire, sablier, poisson, éléphant, balance, plume."""
import math
import random

import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

import objets as O
import studio as S
from merveilles_outils import *
import merveilles_meca_outils as X


def _socle(R, r, h=0.035, ton='noyer', z=0.0, filet=True, orne=True):
    if orne:
        pieds(R, orpoli(), r * 0.84, 4, z, r * 0.085)
        z += r * 0.11
        for i in range(3):
            a = math.radians(-90 + 42 * (i - 1))
            rinceau(R, orpoli(), (r * 1.01 * math.cos(a), r * 1.01 * math.sin(a), z + h * 0.45), min(h * 1.1, r * 0.25) * (1 if i == 1 else 0.75),
                    (0, 0, a + math.pi / 2))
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
    for i in range(0):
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
    corps.rotation_euler.z = math.radians(-42)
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
    teintes = [(laiton(), 8, 0.155, 0.0), (turq, 7, 0.112, -0.010), (orpoli(), 5, 0.062, -0.018)]
    for s in (-1, 1):
        a = O._racine('aile')
        a.parent = corps
        a.location = (s * 0.046, 0.012, 0.014)
        for r, (m, n, L, dy) in enumerate(teintes):
            for i in range(n):
                u = i / (n - 1)
                ang = math.radians(64 - 86 * u)
                l = L * (1.0 - 0.52 * u)
                w = l * 0.13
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
    rouage = engrenage(corps, orpoli(), 0.021, 16, 0.005, (0.046, -0.034, -0.014), (0, 0, math.radians(52)))
    rouage2 = engrenage(corps, laiton(), 0.012, 10, 0.005, (0.053, -0.018, -0.032), (0, 0, math.radians(66)))
    for i in range(5):
        a = math.radians(-90 + 34 * (i - 2))
        c = Vector((0.123 * math.cos(a), 0.123 * math.sin(a), z + 0.043))
        f = O._racine('fleur')
        f.parent, f.location = R, c
        f.rotation_euler.z = a + math.pi / 2
        for k in range(5):
            q = TAU * k / 5
            boule(f, email('ivoire_fleur', (0.9, 0.82, 0.66)), 0.006, (0.0075 * math.cos(q), -0.004, 0.0075 * math.sin(q)), (1, 0.45, 1), 10, 8)
        boule(f, orpoli(), 0.0045, (0, -0.008, 0), seg=10, ann=8)
        rinceau(f, orpoli(), (0, -0.002, -0.004), 0.027)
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
    oiseau.parties = (cle, corps, tete, becs, ailes, queue, notes, rouage, rouage2)
    return R


def oiseau_action(R, n):
    cle, corps, tete, becs, ailes, queue, notes, rouage, rouage2 = oiseau.parties
    zp = R['zp']

    def maj(t):
        chant = S.courbe(t, [(0.10, 0), (0.18, 1), (0.74, 1), (0.82, 0)])
        rouage.rotation_euler.y = TAU * 2 * t
        rouage2.rotation_euler.y = -TAU * 3.2 * t
        cle.rotation_euler.x = -TAU * 2 * S.lisse(0, 0.9, t)
        bat = S.courbe(t, [(0.18, 0), (0.25, 1), (0.34, -0.4), (0.43, 1), (0.52, -0.4), (0.61, 1), (0.74, 0)])
        for s, a in ailes:
            a.rotation_euler = (0, -s * (bat * 0.55 - 0.18), s * (0.12 + 0.25 * bat))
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
    boite(R, bois('acajou'), (0.40, 0.20, 0.32), (0, 0.10, 0.16), 0.012)
    boite(R, bois('noyer'), (0.43, 0.23, 0.028), (0, 0.10, 0.334), 0.008)
    boite(R, laiton(), (0.41, 0.004, 0.006), (0, -0.002, 0.312), 0.0015)
    for x in (-0.185, 0.185):
        for y in (0.022, 0.178):
            boule(R, orpoli(), 0.022, (x, y, -0.012), (1, 1, 0.75), 20, 14)
    # deux tiroirs moulurés sous le cadran, colonnes d'angle, tablier festonné
    for zt, ton in ((0.060, 'noyer'), (0.135, 'miel')):
        boite(R, bois(ton), (0.335, 0.012, 0.062), (0, -0.004, zt), 0.004)
        for dz, dx in ((0.026, 0.158), (-0.026, 0.158)):
            tube(R, orpoli(), [(-dx, -0.011, zt + dz), (dx, -0.011, zt + dz)], 0.0024, 2, 8)
        for x in (-0.158, 0.158):
            tube(R, orpoli(), [(x, -0.011, zt - 0.026), (x, -0.011, zt + 0.026)], 0.0024, 2, 8)
        for x in (-0.095, 0.095):
            rinceau(R, orpoli(), (x, -0.014, zt + 0.004), 0.030)
            tore(R, laiton(), 0.011, 0.0028, (x, -0.020, zt - 0.014), (math.pi / 2, 0, 0), 24, 8)
    for x in (-0.188, 0.188):
        tour(R, bois('miel'), [(0.016, 0), (0.019, 0.012), (0.012, 0.022), (0.015, 0.09), (0.011, 0.24), (0.014, 0.262), (0.019, 0.275), (0.019, 0.29)],
             32, (x, -0.012, 0.024), module=lambda t, i: 1.0 + (0.07 * math.cos(t * 10) if 2 < i < 5 else 0))
        for zz in (0.046, 0.286, 0.314):
            tore(R, orpoli(), 0.016, 0.0038, (x, -0.012, zz), seg=32, cotes=8)
        boule(R, orpoli(), 0.012, (x, -0.020, 0.318), seg=20, ann=14)
    tube(R, orpoli(), [(-0.17, -0.020, 0.026), (-0.12, -0.020, 0.012), (-0.06, -0.020, 0.024), (0, -0.020, 0.006),
                       (0.06, -0.020, 0.024), (0.12, -0.020, 0.012), (0.17, -0.020, 0.026)], 0.0048, 80, 10)
    nacre_ = nacre('incrust', (0.55, 0.75, 0.75), 420, 0.18, 0.5)
    for i in range(15):
        boule(R, nacre_ if i % 2 else orpoli(), 0.0048, (-0.161 + i * 0.023, -0.004, 0.314), (1, 0.6, 1), 12, 8)
    for x in (-0.202, 0.202):
        rinceau(R, orpoli(), (x, 0.10, 0.22), 0.06, (0, 0, math.copysign(math.pi / 2, x)))
        rinceau(R, orpoli(), (x, 0.10, 0.09), 0.045, (0, math.pi, math.copysign(math.pi / 2, x)))
    boite(R, bois('noyer'), (0.43, 0.23, 0.026), (0, 0.10, 0.012), 0.006)
    m_cadran = peinture('cadran_molle', 'cadran-ivoire.png', (0.72, 0.62, 0.42), 0.07, 0.0, 1.0)
    m_or = orpoli()
    rho = 0.150          # rayon
    bord_z = 0.360       # dessus du livre (+ demi-épaisseur)
    cz = 0.012           # où le centre du cadran tombe par rapport à l'arête (abscisse déroulée)

    def place(u, v, t, dy):
        """(u, v) sur le disque à plat (v>0 vers l'arrière) -> point 3D drapé ; dy = épaisseur."""
        u, v = np.asarray(u, float), np.asarray(v, float)
        s = -(v - cz)                                   # distance parcourue au-delà de l'arête
        rc = 0.028
        lon = rc * math.pi / 2
        bas = np.clip((-v) / rho, 0, 1)
        coul = 0.25 + t
        etire = coul * 0.16 * bas ** 3 * np.exp(-((u - 0.040) / 0.034) ** 2) + (0.04 + 0.08 * coul) * bas ** 2 * np.exp(-((u + 0.062) / 0.026) ** 2)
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

    eclats = [boule(R, m_or, 0.0045, seg=10, ann=8) for _ in range(9)]
    sol = -0.028
    flaque.location = (0.035, -0.06, sol)

    def pose(o, p):
        o.data.vertices.foreach_set('co', np.asarray(p, np.float32).ravel())
        o.data.update()

    def maj(t):
        # l'étirement monte, la goutte tombe (0,62), la pâte remonte d'un coup
        coul = S.courbe(t, [(0.0, 0.0), (0.62, 0.85), (0.70, -0.12), (0.80, 0.12), (0.88, -0.03), (1.0, 0.0)])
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
        tombe = t >= 0.62 and t < 0.92
        xg, yg = bas[0], min(bas[1] - 0.012, -0.062)
        if t < 0.62:
            pend = 0.005 + 0.105 * S.lisse(0.08, 0.62, t)
            g = Vector((bas[0], bas[1] - 0.006, max(sol + 0.02, bas[2] - pend)))
            gros = 0.4 + 0.85 * S.lisse(0.05, 0.6, t)
            ech = (0.9, 0.9, 1.3)
        elif tombe:
            h0 = max(0.02, bas[2] - 0.105 - sol)
            if t < 0.68:                       # chute
                u = (t - 0.62) / 0.06
                z, ech = sol + h0 * (1 - u * u), (0.8, 0.8, 1.7)
            elif t < 0.79:                     # premier rebond
                u = (t - 0.68) / 0.11
                z = sol + 0.085 * 4 * u * (1 - u)
                ech = (1.5, 1.5, 0.55) if u < 0.12 else (1.0, 1.0, 1.1)
            elif t < 0.86:                     # second rebond
                u = (t - 0.79) / 0.07
                z = sol + 0.030 * 4 * u * (1 - u)
                ech = (1.35, 1.35, 0.6) if u < 0.18 else (1.0, 1.0, 1.0)
            else:
                z, ech = sol, (1.6, 1.6, 0.4)
            v = S.lisse(0.62, 0.68, t)
            g = Vector((xg, bas[1] - 0.006 + (yg - bas[1] + 0.006) * v, z + 0.012))
            gros = 1.15 * (1 - S.lisse(0.86, 0.92, t))
        else:
            g = Vector((bas[0], bas[1] - 0.004, bas[2] - 0.004))
            gros = 0.4 * S.lisse(0.92, 1.0, t)
            ech = (0.9, 0.9, 1.15)
        goutte.location = g
        goutte.scale = [max(0.02, gros * e) for e in ech]
        for i, e in enumerate(eclats):
            u = (t - 0.68 - (i % 3) * 0.006) / 0.16
            montrer(e, 0 < u < 1)
            u = min(1, max(0, u))
            an = TAU * i / 9
            d = 0.085 * u * (0.7 + 0.3 * (i % 2))
            e.location = (xg + d * math.cos(an), yg + d * math.sin(an) * 0.6, sol + 0.004 + (0.08 + 0.02 * (i % 3)) * u * (1 - u) * 4 * 0.6)
            e.scale = [max(0.05, 1 - u * 0.8)] * 3
        haut = Vector((bas[0], bas[1], bas[2]))
        pts = []
        for i in range(5):
            u = i / 4
            p = haut.lerp(g, u)
            r = 0.009 * (1 - 0.72 * math.sin(math.pi * u * 0.9)) * (0 if t >= 0.62 else 1) + 0.00001
            for j in range(8):
                q = TAU * j / 8
                pts.append((p.x + r * math.cos(q), p.y + r * math.sin(q), p.z))
        pose(fil, pts)
        k = S.courbe(t, [(0.0, 0.9), (0.67, 0.9), (0.72, 1.9), (0.90, 2.0), (1.0, 0.9)])
        flaque.location = (xg, yg, sol)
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
    # étriers latéraux et rouages du pied
    for s in (-1, 1):
        tube(R, laiton(), [(s * 0.035, 0.02, 0.085), (s * 0.17, 0.02, 0.13), (s * 0.235, 0.02, 0.24), (s * 0.233, 0.02, cz)], [0.011, 0.007], 48, 12)
        boule(R, orpoli(), 0.019, (s * 0.231, 0.015, cz), seg=20, ann=14)
        boule(R, orpoli(), 0.011, (s * 0.235, 0.02, cz + 0.032), (0.7, 0.7, 1.4), 14, 10)
        tube(R, orpoli(), [(s * 0.16, 0.02, 0.122), (s * 0.19, 0.02, 0.095), (s * 0.165, 0.02, 0.085), (s * 0.155, 0.02, 0.102)], [0.006, 0.002], 24, 8)
    rinceau(R, orpoli(), (0, -0.046, cz + r + 0.058), 0.065)
    roues = [engrenage(R, laiton(), 0.034, 22, 0.006, (0.032, -0.012, cz - 0.122)),
             engrenage(R, orpoli(), 0.023, 15, 0.006, (-0.022, -0.016, cz - 0.128)),
             engrenage(R, vieux(), 0.017, 11, 0.006, (-0.052, -0.012, cz - 0.108))]
    # soleil
    soleil = O._racine('soleil')
    soleil.parent = R
    soleil.location = (0, -0.020, cz)
    m_sol = lueur('soleil', (1.0, 0.36, 0.02), 1.4)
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
        p.children[-1].scale = (1.28, 1.28, 1.28)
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
    orrery.parties = (soleil, planetes, com, m_sol, cz, roues)
    return R


def orrery_action(R, n):
    soleil, planetes, com, m_sol, cz, roues = orrery.parties

    def maj(t):
        soleil.rotation_euler.y = TAU * t / 8
        roues[0].rotation_euler.y = TAU * t
        roues[1].rotation_euler.y = -TAU * t * 22 / 15
        roues[2].rotation_euler.y = TAU * t * 2
        force_lueur(m_sol, 1.4 + 0.5 * math.sin(TAU * 2 * t))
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
    m_sable = mat('sable', (0.80, 0.40, 0.045), 0.42, 0.55, 0.22, (1.0, 0.44, 0.04))
    nt = m_sable.node_tree
    vo = nt.nodes.new('ShaderNodeTexVoronoi')
    vo.inputs['Scale'].default_value = 420
    nt.links.new(nt.nodes.new('ShaderNodeTexCoord').outputs['Object'], vo.inputs['Vector'])
    sep = nt.nodes.new('ShaderNodeSeparateColor')
    nt.links.new(vo.outputs['Color'], sep.inputs[0])
    mr = nt.nodes.new('ShaderNodeMapRange')
    mr.inputs['From Min'].default_value = 0.8
    mr.inputs['To Min'].default_value = 0.08
    mr.inputs['To Max'].default_value = 3.5
    nt.links.new(sep.outputs['Red'], mr.inputs['Value'])
    nt.links.new(mr.outputs['Result'], nt.nodes['Principled BSDF'].inputs['Emission Strength'])
    m_grain = lueur('grain_sable', (1.0, 0.55, 0.10), 2.4)
    tout = O._racine('tout')
    tout.parent = R
    tout.location = (0, 0, zc)

    def rayon(u):
        """Profil de l'ampoule ; u = distance au col / H."""
        u = min(1.0, max(0.0, u))
        return 0.0085 + (rb - 0.0085) * math.sin(math.pi / 2 * min(1, u / 0.62)) ** 1.6 * (1 - 0.22 * S.lisse(0.72, 1.0, u))

    prof = [(rayon(abs(i / 24 - 1)), (i / 24 - 1) * H) for i in range(49)]
    v = tour(tout, verre(), prof, 72, fond=False, angle=80)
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
        hmax = 0.52 * H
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

    paillettes = [(boule(tout, m_grain, g.uniform(0.0012, 0.0024), seg=6, ann=4), g.random(), g.uniform(0, TAU), g.random(), g.choice((-1, 1)))
                  for _ in range(160)]

    def maj(t):
        q = min(1.0, t / 0.76)                   # part montée
        tourne = S.lisse(0.78, 0.98, t)
        tas(bas, -1, 1 - q, -0.030)              # cône renversé : entonnoir qui se creuse en bas
        tas(haut, +1, q, 0.050)                  # le tas pend du plafond, pointe vers le bas
        tout.rotation_euler.y = math.pi * tourne
        h_bas = (0.985 - 0.52 * max(0.002, (1 - q) ** 0.7)) * H
        h_haut = (0.985 - 0.52 * max(0.002, q ** 0.7)) * H
        coule = 0.01 < t < 0.76
        for o, ph, a, k in grains:
            u = (ph + t * 9) % 1.0
            z = -h_bas + (h_bas + h_haut - 0.02) * u
            r = (0.0028 + 0.012 * k * (abs(z) / H) ** 2) * (1 if abs(z) > 0.03 else 0.4)
            o.location = (r * math.cos(a + u * 9), r * math.sin(a + u * 9), z)
            montrer(o, coule)
        for o, u, a, k, sg in paillettes:
            part = (1 - q) if sg < 0 else q
            niveau = (0.985 - 0.52 * max(0.002, part ** 0.7)) * H
            z = niveau - 0.002 - 0.05 * u * u * min(1, part * 3)
            rr = (rayon(z / H) - 0.006) * math.sqrt(k)
            o.location = (rr * math.cos(a), rr * math.sin(a), sg * z)
            o.scale = [0.3 + 1.2 * abs(math.sin(TAU * (3 * t + u * 7 + k)))] * 3
            montrer(o, part > 0.02 and 0.015 < z < H * 0.97)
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
    ambre = mat('ambre', (1.0, 0.50, 0.10), 0.06, 0.0, 0.10, (1.0, 0.35, 0.02), Transmission_Weight=1.0, IOR=1.08)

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
    for s, b in levres:
        b.parent = corps
        b.location = (-L / 2 + 0.010, 0, s * 0.004)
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
            p[:, 1] += 0.095 * u ** 2 * np.sin(TAU * (2 * t - u * 0.75))
            p[:, 2] += 0.062 * np.clip(u - 0.15, 0, None) ** 2 * np.cos(TAU * (2 * t - u * 0.75))
            p[:, 0] -= 0.030 * u ** 3 * np.abs(np.sin(TAU * (2 * t - u * 0.75)))
            p[:, 2] += 0.010 * np.clip(np.abs(p[:, 1]) - 0.05, 0, 1) / 0.05 * math.sin(TAU * 4 * t)
            return p
        souple(f)
        corps.location = (0, 0, zc + 0.007 * math.sin(TAU * t * 2 - 1))
        corps.rotation_euler = (0, 0.13 * math.sin(TAU * 2 * t), 0.17 * math.sin(TAU * 2 * t + 1.2))
        o = 0.5 + 0.5 * math.sin(TAU * 3 * t - 1.4)
        for s, b in levres:
            b.location.z = s * (0.004 + 0.008 * o)
        for b, ph, k in bulles:
            u = (t + ph) % 1.0
            b.location = (-L / 2 - 0.045 - 0.035 * math.sin(TAU * u + k) - 0.02 * u, -0.01 + 0.02 * k, zc + 0.01 + 0.17 * u)
            b.scale = [max(0.05, min(1, u * 5) * (1 - S.lisse(0.9, 1.0, u)) * (0.5 + u * 0.6))] * 3
    poisson.maj = maj
    maj(0)
    return R


def poisson_action(R, n):
    return poisson.maj


# ================================================================ l'éléphant-horloge

def elephant():
    R = O._racine('elephant')
    ivoire = mat('ivoire', (0.80, 0.66, 0.44), 0.28, 0.0, Subsurface_Weight=0.4, Subsurface_Scale=0.02, Coat_Weight=0.4)
    rouge = O.M.velours('rouge')
    z = _socle(R, 0.20, 0.035, 'noyer')
    # corps d'un seul tenant (tête à gauche, vers -x)
    parts = [boule(None, ivoire, 0.100, (0.030, 0, 0.190), (1.22, 0.92, 0.95), 48, 32),
             boule(None, ivoire, 0.062, (-0.100, 0, 0.238), (0.95, 0.95, 1.05), 40, 28),
             boule(None, ivoire, 0.060, (-0.075, 0, 0.212), (1, 0.9, 1), 32, 24)]
    for x in (-0.055, 0.100):
        for y in (-0.048, 0.048):
            parts.append(tour(None, ivoire, [(0.028, 0), (0.033, 0.004), (0.030, 0.02), (0.028, 0.06), (0.038, 0.115), (0.03, 0.14)],
                              32, (x, y, z)))
    arrondir(parts, 0.0042, 6, ivoire, R)
    for x in (-0.055, 0.100):
        for y in (-0.048, 0.048):
            tore(R, orpoli(), 0.032, 0.0055, (x, y, z + 0.014))
            tore(R, laiton(), 0.030, 0.0028, (x, y, z + 0.052))
    # yeux, défenses, frontail
    for s in (-1, 1):
        oe = (-0.138, s * 0.043, 0.252)
        boule(R, mat('oeil', (0.004, 0.002, 0.002), 0.03, 0.0, Coat_Weight=1.0), 0.0085, oe, seg=16, ann=12)
        tore(R, orpoli(), 0.0095, 0.002, oe, Vector((-0.7, s * 0.7, 0)).to_track_quat('Z', 'Y').to_euler(), 24, 6)
        tube(R, orpoli(), [(-0.140, s * 0.030, 0.205), (-0.180, s * 0.040, 0.180), (-0.215, s * 0.046, 0.197)], [0.0095, 0.0015], 20, 10)
        tore(R, laiton(), 0.0105, 0.0035, (-0.145, s * 0.031, 0.202), (0, math.radians(-55), 0), 24, 8)
    for i, (x, zz, r) in enumerate(((-0.150, 0.278, 0.010), (-0.135, 0.296, 0.007), (-0.160, 0.260, 0.006))):
        boule(R, email('rubis', (0.5, 0.005, 0.03), 0.03) if i == 0 else orpoli(), r, (x, 0, zz), seg=20, ann=14)
    # oreilles : deux grands éventails
    oreilles = []
    for s in (-1, 1):
        e = O._racine('oreille')
        e.parent = R
        e.location = (-0.082, s * 0.052, 0.255)
        c = [(0, 0.035), (0.030, 0.058), (0.068, 0.048), (0.082, 0.012), (0.070, -0.035), (0.045, -0.072), (0.022, -0.062), (0.008, -0.030), (0, -0.02)]
        lis = O._catmull([Vector((x, 0, y)) for x, y in c + [c[0]]], 48)[:47]
        plaque(e, ivoire, [(p.x, p.z) for p in lis], 0.010)
        plaque(e, email('oreille', (0.62, 0.17, 0.12)), [(0.008 + p.x * 0.72, p.z * 0.72) for p in lis], 0.004, (0, s * 0.006, 0))
        tube(e, orpoli(), [Vector((p.x, s * 0.006, p.z)) for p in lis[6:40]], 0.0035, 60, 8)
        oreilles.append((s, e))
    # tapis, palanquin-horloge
    prof = []
    v, f = [], []
    nu, nv = 14, 28
    for i in range(nu + 1):
        x = -0.035 + 0.145 * i / nu
        k = math.sqrt(max(0.05, 1 - ((x - 0.030) / 0.124) ** 2))
        for j in range(nv + 1):
            a = math.radians(-112 + 224 * j / nv)
            v.append((x, 0.097 * k * math.sin(a), 0.190 + 0.100 * k * math.cos(a)))
    for i in range(nu):
        for j in range(nv):
            a = i * (nv + 1) + j
            f.append((a, a + 1, a + nv + 2, a + nv + 1))
    maille(R, 'tapis', v, f, rouge, recalc=False)
    for i in (0, nu):
        tube(R, orpoli(), v[i * (nv + 1):(i + 1) * (nv + 1)], 0.0048, 60, 8)
    for j in (0, nv):
        bord = [v[i * (nv + 1) + j] for i in range(nu + 1)]
        tube(R, orpoli(), bord, 0.0048, 30, 8)
        for p in bord[::2]:
            tube(R, orpoli(), [p, (p[0], p[1] * 1.02, p[2] - 0.022)], [0.002, 0.0045], 4, 8)
    zt = 0.285
    boite(R, bois('acajou'), (0.105, 0.080, 0.014), (0.030, 0, zt + 0.004), 0.004)
    hx, hz = 0.030, zt + 0.062
    tour(R, laiton(), [(0.001, -0.030), (0.048, -0.030), (0.054, -0.022), (0.054, 0.022), (0.048, 0.030), (0.001, 0.030)],
         64, (hx, 0, hz), (math.pi / 2, 0, 0))
    disque(R, peinture('cadran_ivoire', 'cadran-ivoire.png', (0.80, 0.70, 0.50), 0.18), 0.044, (hx, -0.031, hz))
    lunette(R, orpoli(), 0.043, (hx, -0.030, hz), 0.006, grains=16)
    ha = aiguille(R, fer(), 0.026, 0.008, (hx, -0.037, hz))
    ma = aiguille(R, fer(), 0.038, 0.006, (hx, -0.040, hz))
    # dôme et cloche
    for s in (-1, 1):
        tube(R, laiton(), [(hx + s * 0.046, 0, zt + 0.008), (hx + s * 0.058, 0, zt + 0.09), (hx + s * 0.032, 0, zt + 0.145), (hx, 0, zt + 0.155)],
             0.0048, 30, 8)
    boule(R, orpoli(), 0.008, (hx, 0, zt + 0.160), seg=16, ann=10)
    cloche = O._racine('cloche')
    cloche.parent = R
    cloche.location = (hx, 0, zt + 0.150)
    tour(cloche, orpoli(), [(0.027, -0.038), (0.024, -0.034), (0.019, -0.020), (0.016, -0.006), (0.008, 0.0), (0.001, 0.001)], 40, fond=False)
    boule(cloche, laiton(), 0.0065, (0, 0, -0.036), seg=12, ann=8)
    # queue
    tube(R, ivoire, [(0.145, 0, 0.205), (0.178, 0, 0.185), (0.186, 0, 0.140)], [0.008, 0.004], 16, 10)
    boule(R, orpoli(), 0.010, (0.186, 0, 0.132), (0.7, 0.7, 1.4), 16, 10)
    # trompe : maillage recalculé
    nt_, nc = 48, 20
    fa = [(i * nc + j, i * nc + (j + 1) % nc, (i + 1) * nc + (j + 1) % nc, (i + 1) * nc + j) for i in range(nt_ - 1) for j in range(nc)]
    fa.append(tuple(range((nt_ - 1) * nc, nt_ * nc)))
    trompe = maille(R, 'trompe', [(0, 0, 0)] * (nt_ * nc), fa, ivoire, recalc=False, angle=80)
    bagues = [tore(R, orpoli(), 1.0, 0.16, seg=40, cotes=8) for _ in range(3)]
    ondes = []
    m_onde = lueur('onde', (1.0, 0.62, 0.20), 2.2)
    for i in range(3):
        g = O._racine('onde')
        g.parent = R
        g.location = (hx, -0.02, zt + 0.125)
        for s in (-1, 1):
            tube(g, m_onde, [(s * math.cos(a), 0, math.sin(a)) for a in np.linspace(-0.6, 0.6, 12)], [0.001, 0.035, 0.001], 20, 6)
        ondes.append(g)

    def maj(t):
        leve = S.courbe(t, [(0.05, 0), (0.18, -0.12), (0.42, 1.08), (0.50, 0.96), (0.58, 1.0), (0.80, 1.0), (1.0, 0)])
        # ligne de la trompe : angles (dans le plan XZ) qui tournent de « pendante » à « levée »
        p = Vector((-0.142, 0, 0.232))
        pts = [p.copy()]
        L = 0.245
        for i in range(1, nt_):
            u = i / (nt_ - 1)
            bas = math.radians(215 + 55 * S.lisse(0, 0.45, u) - 120 * S.lisse(0.72, 1.0, u))
            haut = math.radians(178 - 100 * S.lisse(0.0, 0.62, u) + 75 * S.lisse(0.74, 1.0, u))
            a = bas + (haut - bas) * leve
            p = p + Vector((math.cos(a), 0, math.sin(a))) * (L / (nt_ - 1))
            pts.append(p.copy())
        co = []
        reps = O._reperes(pts)
        for i, (tg, a, b) in enumerate(reps):
            u = i / (nt_ - 1)
            rr = 0.036 * (1 - u) ** 1.2 + 0.0125 - 0.001 * abs(math.sin(u * 62))
            if u > 0.96:
                rr *= 1.25
            for j in range(nc):
                q = TAU * j / nc
                co.append(pts[i] + a * (rr * math.cos(q)) + b * (rr * math.sin(q)))
        trompe.data.vertices.foreach_set('co', [c for v in co for c in v])
        trompe.data.update()
        for o, i in zip(bagues, (17, 40, 46)):
            u = i / (nt_ - 1)
            rr = 0.036 * (1 - u) ** 1.2 + 0.0135
            o.location = pts[i]
            o.rotation_euler = reps[i][0].to_track_quat('Z', 'Y').to_euler()
            o.scale = (rr, rr, rr)
        sonne = S.courbe(t, [(0.38, 0), (0.44, 1), (0.74, 0.7), (0.86, 0)])
        cloche.rotation_euler.y = 0.65 * sonne * math.sin(TAU * 9 * t)
        for i, g in enumerate(ondes):
            u = (t - 0.44 - i * 0.12) / 0.22
            montrer(g, 0 < u < 1)
            k = 0.035 + 0.065 * max(0, u)
            g.scale = (k, k * (1 - S.lisse(0.5, 1, u)) + 0.001, k)
        for s, e in oreilles:
            e.rotation_euler.z = s * (0.30 + 0.28 * leve * (0.6 + 0.4 * math.sin(TAU * 5 * t)))
        ma.rotation_euler.y = math.radians(-30) + TAU * S.lisse(0.40, 0.75, t)
        ha.rotation_euler.y = math.radians(-65) + TAU / 12 * S.lisse(0.40, 0.75, t)
    elephant.maj = maj
    maj(0)
    return R


def elephant_action(R, n):
    return elephant.maj


# ================================================================ la balance

def balance():
    R = O._racine('balance')
    z = _socle(R, 0.14, 0.04, 'acajou')
    zf = 0.42
    for i in range(18):
        a = TAU * i / 18
        boule(R, email('rubis', (0.5, 0.005, 0.03), 0.03) if i % 3 == 0 else email('ivoire_fleur', (0.9, 0.82, 0.66)), 0.0065,
              (0.047 * math.cos(a), 0.047 * math.sin(a), z + 0.018), seg=12, ann=8)
    rinceau(R, orpoli(), (0, -0.018, z + 0.115), 0.04)
    tour(R, laiton(), [(0.062, 0), (0.060, 0.012), (0.030, 0.022), (0.016, 0.045), (0.024, 0.062), (0.012, 0.085), (0.010, 0.20),
                       (0.018, 0.215), (0.009, 0.235), (0.008, zf - z - 0.035), (0.020, zf - z - 0.012), (0.010, zf - z + 0.012)],
         40, (0, 0, z))
    # secteur gradué et index
    ang = np.linspace(math.radians(62), math.radians(118), 24)
    tube(R, orpoli(), [(0.105 * math.cos(a), -0.012, zf + 0.105 * math.sin(a)) for a in ang], 0.0035, 40, 8)
    for i, a in enumerate(ang[1::3]):
        tube(R, orpoli(), [(0.105 * math.cos(a), -0.015, zf + 0.105 * math.sin(a)), (0.119 * math.cos(a), -0.015, zf + 0.119 * math.sin(a))],
             0.0022 if i != 3 else 0.0035, 2, 6)
    for a in (ang[0], ang[-1]):
        tube(R, laiton(), [(0, -0.008, zf), (0.105 * math.cos(a), -0.012, zf + 0.105 * math.sin(a))], 0.0025, 2, 6)
    fleau = O._racine('fleau')
    fleau.parent = R
    fleau.location = (0, -0.022, zf)
    L = 0.19
    for s in (-1, 1):
        tube(fleau, laiton(), [(0, 0, 0.004), (s * L * 0.35, 0, 0.016), (s * L * 0.7, 0, -0.004), (s * L, 0, 0.004)], [0.009, 0.0045], 40, 10)
        tube(fleau, orpoli(), [(s * 0.02, 0, -0.006), (s * 0.075, 0, -0.028), (s * 0.12, 0, -0.016), (s * 0.098, 0, -0.005), (s * 0.085, 0, -0.016)],
             [0.004, 0.0018], 40, 8)
        boule(fleau, orpoli(), 0.010, (s * L, 0, 0.004), seg=20, ann=12)
    plaque(fleau, fer(), [(-0.0045, 0), (0.0045, 0), (0.0012, 0.100), (0, 0.112), (-0.0012, 0.100)], 0.004, (0, -0.004, 0))
    boule(fleau, orpoli(), 0.016, (0, -0.006, 0), (1, 0.7, 1), 24, 16)
    boule(fleau, email('rubis', (0.5, 0.005, 0.03), 0.03), 0.0065, (0, -0.018, 0), seg=16, ann=10)
    plateaux = []
    drop = 0.20
    for s in (-1, 1):
        p = O._racine('plateau')
        p.parent = R
        tour(p, orpoli(), [(0.001, -drop - 0.012), (0.035, -drop - 0.010), (0.062, -drop + 0.002), (0.072, -drop + 0.014),
                           (0.069, -drop + 0.015), (0.058, -drop + 0.005), (0.034, -drop - 0.003), (0.001, -drop - 0.004)], 64, fond=False)
        tore(p, orpoli(), 0.0715, 0.003, (0, 0, -drop + 0.015))
        tore(p, laiton(), 0.008, 0.002, (0, 0, -0.012), (math.pi / 2, 0, 0), 24, 6)
        for k in range(3):
            a = TAU * k / 3 + math.pi / 2 + 0.35
            bout = Vector((0.069 * math.cos(a), 0.069 * math.sin(a), -drop + 0.015))
            deb = Vector((0, 0, -0.018))
            for i in range(11):
                c = deb.lerp(bout, (i + 0.5) / 11)
                d = (bout - deb).normalized()
                o = tore(p, laiton(), 0.0062, 0.0015, c, d.to_track_quat('X', 'Z').to_euler(), 16, 5)
                o.rotation_euler.rotate_axis('X', math.pi / 2 * (i % 2))
        plateaux.append((s, p))
    # à gauche un caillou, à droite une plume
    cail = boule(plateaux[0][1], X.mat_points('caillou', 0.38, 0.0, 0.0, 0.35, 0.6), 0.053, (0, 0, -drop + 0.036), (1.1, 1.0, 0.82), 64, 44)
    for v in cail.data.vertices:
        v.co *= 1 + 0.17 * X.bruit(v.co, 40) + 0.06 * X.bruit(v.co, 110)

    def pierre(c):
        k = 0.5 + 0.5 * X.bruit(c, 75) + 0.25 * X.bruit(c, 210)
        veine = max(0.0, 1 - abs(c.x * 1.3 + c.z - 0.006 + 0.020 * X.bruit(c, 45)) / 0.0055)
        base = (0.008 + 0.045 * k, 0.012 + 0.048 * k, 0.022 + 0.060 * k)
        return tuple(b_ + (v_ - b_) * veine for b_, v_ in zip(base, (0.75, 0.62, 0.42)))
    X.colorer(cail, pierre)
    blanc = mat('plume_blanche', (0.86, 0.86, 0.92), 0.45, 0.0, 0.10, (0.8, 0.85, 1.0))
    creme = mat('plume_creme', (0.92, 0.84, 0.72), 0.45, 0.0, 0.08, (1.0, 0.85, 0.6))
    pl = plume(plateaux[1][1], 0.175, 0.036, [creme, blanc, blanc], (-0.035, -0.01, -drop + 0.028), 0.18, 70, 4)
    pl.rotation_euler = (0, math.radians(52), 0)
    bx = plateaux[1][1]
    eclats = [etincelle(R, X.degrade('eclat_plume', [(0, (1.0, 0.8, 0.35)), (0.35, (1.0, 0.45, 0.06)), (1, (0.35, 0.10, 0.02))], 0.018, 2.0), 0.022) for _ in range(6)]

    def maj(t):
        # équilibre, hésite vers le caillou, puis la plume l'emporte d'un coup ; retour
        # le caillou triomphe trop tôt ; puis la plume s'enfonce, lentement, sans un tremblement
        a = S.courbe(t, [(0.0, 0.0), (0.08, -0.30), (0.13, -0.24), (0.18, -0.28), (0.30, -0.27), (0.46, -0.08), (0.62, 0.14),
                         (0.76, 0.33), (0.88, 0.33), (1.0, 0.0)])
        fleau.rotation_euler.y = a                       # +a : le côté droit (+x) descend
        for s, p in plateaux:
            p.location = (s * L * math.cos(a), -0.022, zf - s * L * math.sin(a))
            p.rotation_euler.y = -s * 0.05 * math.sin(TAU * 4 * t) * S.courbe(t, [(0.05, 0), (0.10, 1), (0.24, 0.1), (0.3, 0)])
        pl.rotation_euler.y = math.radians(52) + 0.05 * math.sin(TAU * 2 * t)
        for i, e in enumerate(eclats):
            u = (t - 0.74 - i * 0.025) / 0.18
            montrer(e, 0 < u < 1)
            p = plateaux[1][1].location
            ph = i * 2.4
            e.location = p + Vector((0.08 * math.cos(ph), -0.05, -drop + 0.08 + 0.05 * math.sin(ph) + 0.03 * u))
            e.scale = [max(0.05, math.sin(math.pi * min(1, max(0, u))))] * 3
    balance.maj = maj
    maj(0)
    return R


def balance_action(R, n):
    return balance.maj


# ================================================================ la plume qui dessine seule

def plume_encrier():
    R = O._racine('plume-encrier')
    pente = math.radians(38)          # pupitre incliné vers la caméra
    m_par = X.mat_points('parchemin', 0.72, 0.0, 0.0, 0.0, 0.5)
    base = Vector((-0.04, -0.07, 0.045))
    ux = Vector((1, 0, 0))
    uy = Vector((0, math.cos(pente), math.sin(pente)))
    nz = Vector((0, -math.sin(pente), math.cos(pente)))

    def P(x, y, h=0.0):
        return base + ux * x + uy * y + nz * h
    # pupitre
    e = O._racine('pupitre')
    e.parent = R
    e.location = P(0, 0.105, -0.022)
    e.rotation_euler.x = pente
    boite(e, bois('acajou'), (0.34, 0.245, 0.028), (0, 0, 0), 0.006)
    boite(e, bois('noyer'), (0.34, 0.016, 0.020), (0, -0.125, 0.022), 0.004)
    boite(R, bois('noyer'), (0.34, 0.04, 0.16), (0, 0.105, 0.06), 0.005)
    boite(R, bois('acajou'), (0.38, 0.25, 0.022), (-0.0, 0.03, 0.011), 0.006)
    # parchemin gondolé aux bords
    nx, ny = 150, 110
    v, f, cols = [], [], []
    for j in range(ny + 1):
        for i in range(nx + 1):
            a_, b_ = i / nx, j / ny
            bx, by = a_ * 2 - 1, b_ * 2 - 1
            bord = max(abs(bx), abs(by))
            dec = 1 - 0.045 * max(0, bord - 0.80) / 0.20 * max(0, 0.5 + 1.6 * X.bruit((a_, b_, 0), 9) + 0.8 * X.bruit((a_, b_, 3), 31))
            x = 0.142 * bx * dec
            y = 0.110 + 0.100 * by * dec
            h = -0.005 + 0.022 * max(0, bord - 0.86) / 0.14 * (1 if bx * by < 0 else 0.25)
            v.append(P(x, y, h))
            # fibres, taches, bords brûlés
            fib = X.bruit((a_ * 2.5, b_ * 30, 0), 3.0) * 0.55 + X.bruit((a_ * 40, b_ * 6, 1), 2.0) * 0.40 + X.bruit((a_, b_, 5), 7) * 0.6
            k = 1 + 0.55 * fib
            c = [0.36 * k, 0.205 * k, 0.078 * k]
            rb = bord + 0.07 * X.bruit((a_, b_, 7), 11) + 0.035 * X.bruit((a_, b_, 9), 37)
            br = S.lisse(0.76, 0.93, rb)
            nr_ = S.lisse(0.92, 1.0, rb)
            c = [c[q] + ((0.085, 0.028, 0.006)[q] - c[q]) * br for q in range(3)]
            c = [c[q] + ((0.006, 0.003, 0.002)[q] - c[q]) * nr_ for q in range(3)]
            cols.append(c)
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i
            f.append((a, a + 1, a + nx + 2, a + nx + 1))
    par_ = maille(R, 'parchemin', v, f, m_par, recalc=False)
    att = par_.data.color_attributes.new('couleur_p', 'FLOAT_COLOR', 'POINT')
    for i, c in enumerate(cols):
        att.data[i].color = (*[max(0, q) for q in c], 1)
    for x in (-0.155, 0.155):
        for y in (0.01, 0.20):
            boule(R, orpoli(), 0.009, P(x, y, -0.004), (1, 1, 0.8), 16, 10)
    # la fleur, d'un seul trait
    cx, cy = -0.015, 0.125
    chemin = []
    for k in range(241):
        u = k / 240
        a = TAU * u + math.pi * 1.5
        rr = 0.020 + 0.048 * abs(math.sin(2.5 * a + 0.4)) ** 0.6
        chemin.append((cx + rr * math.cos(a), cy + rr * math.sin(a) * 0.95))
    for k in range(1, 61):
        a = k / 60 * TAU * 2.2
        rr = 0.019 * (1 - k / 75)
        chemin.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    x0, y0 = chemin[240]
    for k in range(1, 41):
        u = k / 40
        chemin.append((x0 + 0.075 * u + 0.012 * math.sin(u * 5), y0 - 0.005 - 0.052 * u ** 0.6))
    # reprise sur une feuille
    m_trait = lueur('trait_or', (1.0, 0.36, 0.015), 2.4)
    pts = [P(x, y, 0.001) for x, y in chemin]
    N = len(pts)
    nc = 6
    trait = maille(R, 'trait', [(0, 0, 0)] * (N * nc),
                   [(i * nc + j, i * nc + (j + 1) % nc, (i + 1) * nc + (j + 1) % nc, (i + 1) * nc + j) for i in range(N - 1) for j in range(nc)],
                   m_trait, recalc=False, angle=80)
    reps = O._reperes(pts)
    # la plume (pointe à l'origine)
    turq = nacre('plume_paon', (0.05, 0.55, 0.62), 480, 0.3, 0.35)
    viol = nacre('plume_violet', (0.28, 0.10, 0.65), 380, 0.3, 0.35)
    ivo = mat('plume_ivoire', (0.90, 0.80, 0.62), 0.4, 0.0, 0.12, (1.0, 0.8, 0.5))
    pl = plume(R, 0.255, 0.043, [ivo, turq, turq, viol], (0, 0, 0), 0.16, 80, 9)
    tour(pl, orpoli(), [(0.0003, 0), (0.0035, 0.012), (0.0048, 0.030), (0.0035, 0.034)], 16)
    # encrier de cristal
    ix, iy = 0.185, -0.045
    tour(R, mat('encre', (0.01, 0.015, 0.09), 0.05, 0.0, Coat_Weight=1.0), [(0.001, 0.028), (0.031, 0.028), (0.033, 0.045), (0.001, 0.045)],
         8, (ix, iy, 0), angle=10)
    tour(R, cristal('encrier', (0.75, 0.85, 1.0), 0.0, 1.5), [(0.001, 0.022), (0.040, 0.024), (0.044, 0.036), (0.043, 0.062), (0.030, 0.076), (0.020, 0.080), (0.020, 0.084),
                               (0.016, 0.084), (0.016, 0.075), (0.028, 0.068), (0.036, 0.055), (0.036, 0.032), (0.001, 0.030)], 8, (ix, iy, 0), angle=10, fond=False)
    tore(R, orpoli(), 0.020, 0.0042, (ix, iy, 0.084))
    tour(R, bois('noyer'), [(0.052, 0), (0.055, 0.010), (0.046, 0.022), (0.001, 0.022)], 48, (ix, iy, 0))
    tore(R, orpoli(), 0.052, 0.003, (ix, iy, 0.012))
    pot = Vector((ix, iy, 0.062))
    g = random.Random(3)
    poudre = [(boule(R, lueur('poudre_or', (1.0, 0.6, 0.12), 4), g.uniform(0.0012, 0.0028), seg=6, ann=4), g.random(), g.uniform(-1, 1), g.uniform(0, 1))
              for _ in range(45)]
    # pétales pleins : du cœur orange profond à la pointe d'or pâle
    fc = P(-0.015, 0.125, 0.0016)
    mp = [X.degrade('petale_%d' % k, [(0.0, (0.30, 0.015, 0.001)), (0.40, (0.80, 0.09, 0.001)), (0.75, (1.0, 0.27, 0.004)), (1.0, (1.0, 0.55, 0.05))],
                    r_, 0.72) for k, r_ in ((0, 0.068), (1, 0.040))]
    petales = []
    for rang, (nb, lg, lr, ph, h) in enumerate(((5, 0.068, 0.028, 0.0, 0.0), (5, 0.040, 0.015, TAU / 10, 0.0022))):
        for k in range(nb):
            e = O._racine('petale_f')
            e.parent = R
            e.location = fc + nz * h
            e.rotation_euler.x = pente
            ang_ = TAU * k / nb + ph - math.pi / 2 - 0.16

            def pf(u, v_, a=ang_, lg=lg, lr=lr):
                w = lr * math.sin(math.pi * min(1.0, u ** 0.75 * 0.94)) ** 0.8 * (v_ * 2 - 1)
                d = 0.006 + lg * u - (0.16 * lg * max(0, u - 0.8) / 0.2 * (1 - abs(v_ * 2 - 1)) ** 2)
                return (d * math.cos(a) - w * math.sin(a), d * math.sin(a) + w * math.cos(a), 0.004 * u * (v_ * 2 - 1) ** 2 + 0.001 * u)
            X.grille(e, 16, 10, pf, mp[rang])
            for v_ in (0.0, 1.0):
                tube(e, mp[rang], [pf(u / 10, v_) for u in range(11)], 0.0009, 24, 5)
            tube(e, orpoli(), [pf(u / 8 * 0.7, 0.5) for u in range(9)], [0.0011, 0.0002], 16, 5)
            petales.append((e, rang, k))
    coeur_f = O._racine('coeur_fleur')
    coeur_f.parent = R
    coeur_f.location = fc + nz * 0.005
    boule(coeur_f, X.or_vivant('coeur_fleur', 0.5), 0.011, (0, 0, 0), (1, 1, 0.55), 24, 16)
    for k in range(10):
        a = TAU * k / 10
        boule(coeur_f, orpoli(), 0.0030, (0.0135 * math.cos(a), 0.0135 * math.sin(a), 0), seg=10, ann=8)

    def maj(t):
        d0, d1 = 0.14, 0.76
        prog = max(0.0, min(1.0, (t - d0) / (d1 - d0)))
        fin = S.lisse(0.88, 0.99, t)                           # le dessin s'efface en poussière
        k = max(1, int(prog * (N - 1)))
        co = []
        for i in range(N):
            j = min(i, k)
            tg, a, b = reps[j]
            w = (0.0018 + 0.0009 * math.sin(i * 0.11)) * (1 - fin) * (1 if prog > 0 else 0) * (0.3 if i >= k else 1) + 1e-6
            if i > k:
                w = 1e-6
            for q in range(nc):
                an = TAU * q / nc
                co += list(pts[j] + a * (w * math.cos(an)) + b * (w * math.sin(an)))
        trait.data.vertices.foreach_set('co', co)
        trait.data.update()
        for e, rang, i in petales:
            deb = 0.24 + i * 0.075 + rang * 0.28
            o = S.courbe(t, [(deb, 0), (deb + 0.11, 1.15), (deb + 0.15, 1.0), (0.87, 1.0), (0.96, 0)])
            montrer(e, o > 0.02)
            e.scale = (max(0.01, o), max(0.01, o), max(0.01, o))
        o = S.courbe(t, [(0.66, 0), (0.74, 1.3), (0.78, 1.0), (0.87, 1.0), (0.96, 0)])
        montrer(coeur_f, o > 0.02)
        coeur_f.scale = (max(0.01, o),) * 3
        pointe = pts[k]
        trempe = Vector((ix, iy, 0.062))
        # trempe, vole, dessine, salue, retourne
        if t < d0:
            u = S.lisse(0.02, d0, t)
            p = trempe.lerp(pts[0], u) + Vector((0, 0, 0.09 * math.sin(math.pi * u)))
        elif t <= d1:
            p = pointe + nz * 0.001
        else:
            u = S.lisse(d1, 0.97, t)
            p = pts[-1].lerp(trempe, u) + Vector((0, 0, 0.11 * math.sin(math.pi * u)))
        pl.location = p
        ecrit = 1 if d0 < t < d1 else 0
        dans = 1 - S.lisse(0.02, d0, t) + S.lisse(d1, 0.97, t)
        incl = 0.62 + 0.10 * math.sin(TAU * 9 * t) * ecrit - 0.52 * dans
        pl.rotation_euler = (-0.25 * (1 - dans), incl + 0.06 * math.sin(TAU * 13 * t) * ecrit, 0.15 * math.sin(TAU * 5 * t) * ecrit)
        for o, ph, dx, h in poudre:
            if t < 0.86:
                u = (ph + t * 4) % 1.0
                o.location = pointe + Vector((dx * 0.035 * u, -0.015 * u, 0.06 * u * h + 0.004))
                montrer(o, ecrit == 1 and u < 0.85)
            else:
                u = (t - 0.86) / 0.14
                q = pts[int(ph * (N - 1))]
                o.location = q + Vector((dx * 0.04 * u, -0.02 * u, (0.04 + h * 0.10) * u))
                montrer(o, u < 0.95)
    plume_encrier.maj = maj
    maj(0.5)
    return R


def plume_action(R, n):
    return plume_encrier.maj


# ================================================================ inscription

MERVEILLES = {
    'oiseau': dict(etiquette='L\'oiseau mécanique chante et bat des ailes.', famille='automate',
                   faire=oiseau, action=oiseau_action, images=32, cadence=12, boucle='boucle',
                   son='ressort que l\'on remonte puis trilles de boîte à musique', effet='notes dorées',
                   lieu='vitrine des automates', az=30, el=11, pose=0.43),
    'molle': dict(etiquette='L\'horloge molle dégouline.', famille='horloges',
                  faire=molle, action=molle_action, images=32, cadence=10, boucle='boucle',
                  son='tic-tac qui ralentit puis « ploc »', effet='goutte d\'or', lieu='mur des horloges', az=17, el=22, pose=0.52),
    'orrery': dict(etiquette='Un petit système solaire tourne dans l\'horloge.', famille='horloges',
                   faire=orrery, action=orrery_action, images=36, cadence=10, boucle='boucle',
                   son='carillon très doux, rouages', effet='comète', lieu='horloge de parquet', az=10, el=8, pose=0.55),
    'sablier': dict(etiquette='Le sable coule vers le haut.', famille='sablier',
                    faire=sablier, action=sablier_action, images=36, cadence=12, boucle='boucle',
                    son='pluie de sable à l\'envers, puis un « vlouf » quand il se retourne', effet='paillettes dorées',
                    lieu='palier des horloges', el=9, pose=0.45, expo=-0.1),
    'poisson': dict(etiquette='Le poisson de laiton nage sur place.', famille='automate',
                    faire=poisson, action=poisson_action, images=32, cadence=14, boucle='boucle',
                    son='bulles et petits cliquetis', effet='bulles', lieu='vitrine des automates', az=28, el=13, pose=0.08),
    'elephant': dict(etiquette='L\'éléphant lève la trompe, l\'horloge sonne.', famille='automate',
                     faire=elephant, action=elephant_action, images=32, cadence=12, boucle='boucle',
                     son='barrissement de jouet puis trois coups de cloche', effet='ondes dorées', lieu='vitrine des automates',
                     az=-8, el=11, pose=0.64),
    'balance': dict(etiquette='La balance pèse une plume contre un caillou. La plume gagne.', famille='instruments',
                    faire=balance, action=balance_action, images=32, cadence=12, boucle='boucle',
                    son='tintements de plateaux, puis un « cling » surpris', effet='éclats dorés', lieu='comptoir', el=10, pose=0.80),
    'plume-encrier': dict(etiquette='La plume chatouille l\'air, puis dessine toute seule.', famille='écriture',
                          faire=plume_encrier, action=plume_action, images=36, cadence=10, boucle='boucle',
                          son='grattement de plume et carillon', effet='poussière d\'or', lieu='comptoir', az=-6, el=24, pose=0.80),
}
