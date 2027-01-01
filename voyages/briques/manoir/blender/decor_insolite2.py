"""Décor insolite du manoir, suite : paravent, vitrail, miroir, tapis, statue, rideau, échelle, tableau.

Mêmes conventions que decor_insolite.py (`nom()` construit, `nom_action(obj, n)` anime).
"""
import math
import random

import bpy
from mathutils import Vector, Matrix, Euler

import objets as O
import objets_matieres as M
from merveilles_voyages import (TAU, _D, _doux, _cloche, _phase, _anim, _formes, _deforme, _lum, _energie, _m,
                                _lueur, _grille, _extrude, _vide, _lampe, _grains, _monte, _spirale, _peinture, _voir)
from decor_insolite import _sculpte


def _cles(u, pts):
    """Interpolation amortie entre des points (u, valeur)."""
    if u <= pts[0][0]:
        return pts[0][1]
    for (a, x), (b, y) in zip(pts, pts[1:]):
        if u <= b:
            k = _doux((u - a) / (b - a))
            return x + (y - x) * k
    return pts[-1][1]


def _tube_anime(parent, mat, f_pts, rayon, n, cotes=8, nom='tube'):
    """Tube recalculé à chaque image : f_pts(u) -> points de contrôle."""
    def forme(u):
        v, f = [], []
        O._tube_data(v, f, O._catmull([Vector(p) for p in f_pts(u)], 24), rayon, cotes)
        return v, f
    v, f = forme(0.0)
    o = O._maille(nom, v, f, mat, parent, angle=60, recalc=False)
    _formes(o, n, lambda i: forme(i / n)[0])
    return o


def _decoupe(nom, fichier, secours, lueur=0.18, rugo=0.5):
    """Peinture découpée : le noir pur de l'image devient transparent."""
    m = _peinture(fichier, secours, rugo, 0, 0.25, lueur)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    t = next((x for x in nt.nodes if x.type == 'TEX_IMAGE'), None)
    if t:
        t.extension = 'CLIP'
        s = nt.nodes.new('ShaderNodeSeparateColor')
        nt.links.new(t.outputs['Color'], s.inputs[0])
        a = nt.nodes.new('ShaderNodeMath')
        a.operation = 'MAXIMUM'
        nt.links.new(s.outputs[0], a.inputs[0])
        nt.links.new(s.outputs[1], a.inputs[1])
        c = nt.nodes.new('ShaderNodeMath')
        c.operation = 'MAXIMUM'
        nt.links.new(a.outputs[0], c.inputs[0])
        nt.links.new(s.outputs[2], c.inputs[1])
        r = nt.nodes.new('ShaderNodeMapRange')
        r.inputs['From Min'].default_value, r.inputs['From Max'].default_value = 0.004, 0.016
        nt.links.new(c.outputs[0], r.inputs['Value'])
        nt.links.new(r.outputs['Result'], b.inputs['Alpha'])
    return m


# ---------------------------------------------------------------- 1. le paravent aux oiseaux

# (panneau, x local, z, échelle, sens, départ)
NIDS = ((0, -0.02, 1.02, 0.50, -1, 0.06), (2, 0.01, 0.98, 0.50, 1, 0.22), (1, 0.0, 0.56, 0.46, -1, 0.40))


def paravent():
    R = O._racine('paravent')
    or_ = M.metal('vieilor', 0.22)
    bois = M.bois('acajou', 'z')
    laque = _m('laque', (0.012, 0.030, 0.028), 0.22, 0, Coat_Weight=0.8)
    fond = _peinture('paravent.png', (0.55, 0.32, 0.06), 0.34, 0.35, 0.45, 0.06)
    L_, H = 0.48, 1.30
    panneaux = []
    x0 = -L_ * 1.5 * 0.93
    pos = Vector((-0.70, 0.07, 0))
    for i, ang in enumerate((-0.36, 0.30, -0.36)):
        d = Vector((math.cos(ang), math.sin(ang), 0))
        P = _vide(R, pos + d * L_ / 2, (0, 0, ang), 'panneau')
        pos = pos + d * (L_ + 0.012)
        haut = lambda x: H + 0.10 * math.cos(x / L_ * math.pi) ** 2 + 0.035 * math.cos(x / L_ * 3 * math.pi) ** 2
        bord = [(-L_ / 2, 0.09), (L_ / 2, 0.09)] + [(L_ / 2 - L_ * k / 30, haut(L_ / 2 - L_ * k / 30)) for k in range(31)]
        _extrude(P, laque, bord, 0.030, 'fond', 0.006)
        li, z0, z1 = L_ - 0.075, 0.155, H - 0.01
        _grille(P, fond, 2, 2, lambda u, v: ((u - .5) * li, -0.019, z0 + (z1 - z0) * v),
                lambda u, v, i=i: ((i + u) * 0.31 + 0.035, v), 'toile')
        cadre = [(-li / 2, -0.022, z0), (li / 2, -0.022, z0), (li / 2, -0.022, z1), (-li / 2, -0.022, z1), (-li / 2, -0.022, z0)]
        for a, b in zip(cadre, cadre[1:]):
            O._tube(P, or_, [a, b], 0.012, 2, 10)
        O._tube(P, or_, [(x, -0.012, haut(x)) for x in [-L_ / 2 + L_ * k / 40 for k in range(41)]], 0.018, 90, 10)
        for s in (-1, 1):
            O._tube(P, or_, [(s * L_ / 2, -0.012, 0.02), (s * L_ / 2, -0.012, H)], 0.016, 2, 10)
            O._sphere(P, or_, 0.026, (s * L_ / 2, -0.012, H + 0.015), 14, 10)
            O._tube(P, or_, [(s * (L_ / 2), -0.012, 0.09), (s * (L_ / 2 - 0.02), -0.04, 0.035), (s * (L_ / 2 - 0.07), -0.05, 0.012)],
                    [0.022, 0.018, 0.010], 16, 10)
            for cz, r, a0, se in ((H + 0.065, 0.036, 0.3, 1), (0.122, 0.030, -0.3, -1)):
                O._tube(P, or_, [(s * x, -0.028, z) for x, z in _spirale((0.075, cz), r, a0, se, 1.3, 22)], [0.009, 0.003], 40, 8)
        O._sphere(P, or_, 0.040, (0, -0.02, haut(0) + 0.025), 10, 8, (1, 0.5, 1.2))
        for a in range(-3, 4):
            O._tube(P, or_, [(0, -0.02, haut(0) + 0.01), (a * 0.030, -0.02, haut(0) + 0.07 - abs(a) * 0.012)], [0.008, 0.002], 4, 6)
        panneaux.append(P)
    toile = _decoupe('oiseau', 'oiseau.png', (0.05, 0.4, 0.4), 0.22)
    oiseaux = []
    for k, (p, x, z, e, sens, dep) in enumerate(NIDS):
        P = panneaux[p]
        base = P.matrix_basis
        depart = base @ Vector((x, -0.028 - 0.001 * k, z))

        def sommet(a, b, batt, ondule, t, sens=sens, e=e):
            # a : 0 bec .. 1 queue ; b : 0 bas .. 1 haut de l'image
            px, pz = (a - 0.5) * e, (b - 0.5) * e
            zr = (0.49 - 0.5) * e                       # racine de l'aile
            poids = _doux((a - 0.22) / 0.14)
            dy = 0.0
            if pz > zr and poids > 0:
                h = pz - zr
                pz = zr + h * (1 + (batt - 1) * poids)
                dy -= h * poids * math.sqrt(max(0, 1 - batt * batt)) * 0.55
            if a > 0.55 and b < 0.5:
                pz += 0.06 * e * (a - 0.55) * 2 * math.sin(a * 9 - TAU * 4 * t) * ondule
            return Vector((px * (-sens), dy - 0.035 * e * math.sin(math.pi * a) * ondule, pz))
        V = _vide(R, depart)
        o = _grille(V, toile, 48, 48, lambda a, b: sommet(a, b, 1, 0, 0), lambda a, b: (a, b), 'oiseau')
        o.visible_shadow = False
        oiseaux.append((V, o, sommet, depart, P.rotation_euler.z, e, sens, dep))
    eclats = _grains(R, _lueur('plume_or', (1.0, 0.55, 0.06), 6), random.Random(8), 60, 0.006,
                     ((-0.62, 0.62), (-0.45, -0.2), (0.5, 1.3)))
    _D[R.name] = dict(oiseaux=oiseaux, eclats=eclats)
    return R


def paravent_action(R, n):
    d = _D[R.name]
    vols = (   # déplacement en vol à partir du nid : (x, y, z)
        ((-0.18, -0.42, 0.48), (0.38, -0.65, 0.52)),
        ((0.14, -0.40, 0.46), (-0.30, -0.62, 0.62)),
        ((-0.40, -0.55, 0.06), (0.30, -0.70, -0.02)),
    )
    for k, (V, o, sommet, depart, ang, e, sens, dep) in enumerate(d['oiseaux']):
        A, B = (Vector(v) for v in vols[k])
        t = lambda u, dep=dep: max(0.0, min(1.0, (u - dep) / 0.55))
        vol = lambda u, t=t: _doux(min(t(u) * 3.2, (1 - t(u)) * 3.2, 1))

        def pos(u, t=t, A=A, B=B, depart=depart):
            s = t(u)
            if s <= 0 or s >= 1:
                return depart.copy()
            return depart + A * _cles(s, ((0, 0), (0.3, 1), (0.7, 0), (1, 0))) + B * _cles(s, ((0, 0), (0.3, 0), (0.7, 1), (1, 0)))
        _anim(V, n, pos)
        _anim(V, n, lambda u, t=t, vol=vol, ang=ang, sens=sens:
              Euler((0, 0.25 * sens * math.sin(TAU * t(u)) * vol(u), ang * (1 - vol(u)))), 'rotation_euler')
        _anim(V, n, lambda u, vol=vol: Vector((1, 1, 1)) * (1 + 0.20 * vol(u)), 'scale')

        def forme(i, vol=vol, sommet=sommet, k=k):
            u = i / n
            v = vol(u)
            batt = 1 - v * (0.95 - 0.95 * math.cos(TAU * 7 * u + k * 2.1) * 0.9 - 0.0)
            batt = 1 + v * (math.cos(TAU * 6 * u + k * 2.1) * 0.75 - 0.25)
            return [sommet(a / 48, b / 48, max(-0.6, min(1, batt)), v, u) for b in range(49) for a in range(49)]
        _formes(o, n, forme)
    _monte(d['eclats'], n, random.Random(9), 0.40, 0.08, 1.0, 0.07)


# ---------------------------------------------------------------- 2. le vitrail vivant

def _verre(nom, col, force=0.85, echelle=16):
    """Verre de vitrail : couleur dense, éclairée par derrière, avec ses nuages et ses bulles."""
    m = _m(nom, tuple(c * 0.25 for c in col), 0.12, 0, Coat_Weight=0.6, Emission_Strength=force)
    nt = m.node_tree
    N, L = nt.nodes.new, nt.links.new
    co = N('ShaderNodeTexCoord').outputs['Object']
    br = N('ShaderNodeTexNoise')
    br.inputs['Scale'].default_value, br.inputs['Distortion'].default_value, br.inputs['Detail'].default_value = echelle, 1.6, 5
    L(co, br.inputs['Vector'])
    rp = N('ShaderNodeValToRGB')
    el = rp.color_ramp.elements
    el.new(0.5)
    r, g, b = col
    for e, (p, c) in zip(el, ((0.30, (r * 0.22, g * 0.22, b * 0.30)), (0.50, (r * 0.75, g * 0.75, b * 0.75)),
                              (0.72, (min(1, r * 1.1 + 0.08), min(1, g * 1.1 + 0.06), b * 1.05)))):
        e.position, e.color = p, (*c, 1)
    L(br.outputs['Fac'], rp.inputs['Fac'])
    L(rp.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Emission Color'])
    return m


def _piece(parent, mat, plomb, contour, y=0.0, ep=0.012, trait=0.007):
    """Une pièce de verre et son plomb."""
    o = _extrude(parent, mat, contour, ep, 'verre', 0.002, (0, y, 0))
    pts = [Vector((x, y - ep / 2, z)) for x, z in contour]
    v, f = [], []
    for a, b in zip(pts, pts[1:] + pts[:1]):
        O._tube_data(v, f, [a, b], trait, 6)
    O._maille('plomb', v, f, plomb, parent, angle=60)
    return o


def _ovale(cx, cz, rx, rz, n=20, ang=0.0):
    c, s = math.cos(ang), math.sin(ang)
    return [(cx + rx * math.cos(TAU * i / n) * c - rz * math.sin(TAU * i / n) * s,
             cz + rx * math.cos(TAU * i / n) * s + rz * math.sin(TAU * i / n) * c) for i in range(n)]


def vitrail():
    R = O._racine('vitrail')
    g = random.Random(12)
    plomb = _m('plomb', (0.035, 0.035, 0.04), 0.38, 0.9)
    or_ = M.metal('vieilor', 0.24)
    pierre = _m('pierre_v', (0.16, 0.12, 0.085), 0.75)
    La, H0 = 0.46, 0.98          # demi-largeur, naissance de l'arc

    def demi(z):
        if z <= H0:
            return La
        r = 2 * La
        return max(0.0, math.sqrt(max(0, r * r - (z - H0) ** 2)) - La)
    HMAX = H0 + math.sqrt((2 * La) ** 2 - La ** 2)
    # le fond : ciel en éventail autour du soleil, collines d'eau
    ciel = [_verre('ciel%d' % i, c, 0.62) for i, c in enumerate(((0.02, 0.10, 0.75), (0.03, 0.28, 0.80), (0.16, 0.06, 0.62), (0.0, 0.36, 0.55)))]
    centre = Vector((0.0, 1.22))

    def borne(p):
        x, z = p
        z = max(0.08, min(HMAX - 0.004, z))
        d = demi(z) - 0.002
        return (max(-d, min(d, x)), z)
    rayons = [0.155, 0.31, 0.50, 0.85]
    for j, (r0, r1) in enumerate(zip(rayons, rayons[1:])):
        ns = (10, 16, 20)[j]
        for i in range(ns):
            a0, a1 = TAU * (i + 0.5 * j) / ns, TAU * (i + 1 + 0.5 * j) / ns
            pts = [(centre.x + r * math.cos(a), centre.y + r * math.sin(a)) for r, a in
                   [(r0, a0), (r1, a0), (r1, (a0 + a1) / 2), (r1, a1), (r0, a1), (r0, (a0 + a1) / 2)]]
            pts = [borne(p) for p in pts]
            if max(p[0] for p in pts) - min(p[0] for p in pts) < 0.015 or max(p[1] for p in pts) - min(p[1] for p in pts) < 0.015:
                continue
            _piece(R, ciel[(i + 2 * j) % 4], plomb, pts, 0.012)
    # le soleil qui tourne
    sol = _vide(R, (centre.x, -0.008, centre.y))
    jaune, orange, rouge = _verre('soleil', (1.0, 0.55, 0.0), 1.0, 22), _verre('rayon_o', (1.0, 0.22, 0.0), 0.95), _verre('rayon_r', (0.85, 0.02, 0.02), 0.9)
    for i in range(12):
        a = TAU * i / 12
        lg = 0.235 if i % 2 == 0 else 0.185
        pts = [(0.095 * math.cos(a - 0.22), 0.095 * math.sin(a - 0.22)), (lg * math.cos(a), lg * math.sin(a)),
               (0.095 * math.cos(a + 0.22), 0.095 * math.sin(a + 0.22))]
        _piece(sol, orange if i % 2 == 0 else rouge, plomb, pts)
    _piece(sol, jaune, plomb, _ovale(0, 0, 0.10, 0.10, 28), -0.006)
    for s in (-1, 1):       # le soleil a un visage : yeux clos et sourire
        O._tube(sol, plomb, [(s * 0.060, -0.016, 0.022), (s * 0.038, -0.016, 0.008), (s * 0.016, -0.016, 0.022)], 0.006, 12, 6)
    O._tube(sol, plomb, [(-0.035, -0.016, -0.035), (0, -0.016, -0.055), (0.035, -0.016, -0.035)], 0.006, 12, 6)
    # la mer : trois bandes de vagues qui glissent
    vagues = []
    mers = (_verre('mer1', (0.0, 0.62, 0.45), 0.72), _verre('mer2', (0.0, 0.30, 0.62), 0.75), _verre('mer3', (0.03, 0.10, 0.52), 0.8))
    for k, (z, y) in enumerate(((0.50, -0.020), (0.38, -0.036), (0.24, -0.052))):
        W = _vide(R, (0, y, 0))
        nb = 7
        lg = 2 * La / nb
        pieces = []
        for i in range(nb):
            x0 = -La + i * lg
            crete = lambda x, z=z, k=k: z + 0.055 * abs(math.sin((x / lg + 0.5 * k) * math.pi)) ** 0.6
            haut = [(x0 + lg * j / 8, crete(x0 + lg * j / 8)) for j in range(9)]
            _piece(W, mers[(i + k) % 3], plomb, [(x0, 0.08)] + haut + [(x0 + lg, 0.08)], 0)
        vagues.append((W, k))
    # la nef qui tangue
    nef = _vide(R, (-0.20, -0.034, 0.55))
    brun, voile, voile2 = _verre('coque', (0.55, 0.14, 0.01), 0.6), _verre('voile_v', (0.95, 0.70, 0.30), 0.62), _verre('voile_r', (0.80, 0.03, 0.05), 0.85)
    _piece(nef, brun, plomb, [(-0.15, 0.05), (-0.07, -0.035), (0.08, -0.035), (0.16, 0.07), (0.07, 0.04), (-0.07, 0.035)])
    _piece(nef, voile, plomb, [(-0.005, 0.06), (-0.005, 0.30), (-0.06, 0.20), (-0.11, 0.07)])
    _piece(nef, voile2, plomb, [(0.012, 0.06), (0.012, 0.26), (0.10, 0.15), (0.12, 0.08)])
    O._tube(nef, plomb, [(0.003, -0.008, 0.03), (0.003, -0.008, 0.33)], 0.006, 2, 6)
    _piece(nef, voile2, plomb, [(0.006, 0.325), (0.075, 0.305), (0.006, 0.285)])
    # l'oiseau de verre, ailes battantes
    ois = _vide(R, (0.20, -0.046, 0.92))
    vert, turq, bec = _verre('ois_v', (0.0, 0.70, 0.20), 0.85), _verre('ois_t', (0.0, 0.75, 0.80), 0.85), _verre('ois_b', (1.0, 0.30, 0.0), 1.0)
    _piece(ois, turq, plomb, _ovale(0, 0, 0.105, 0.055, 22, 0.25))
    _piece(ois, vert, plomb, _ovale(-0.115, 0.055, 0.047, 0.047, 16), -0.006)
    _piece(ois, bec, plomb, [(-0.155, 0.070), (-0.225, 0.040), (-0.155, 0.038)], -0.004)
    O._sphere(ois, plomb, 0.010, (-0.125, -0.016, 0.066), 10, 8)
    for i, c in enumerate((vert, turq, vert)):
        a = -0.35 + i * 0.32
        _piece(ois, c, plomb, _ovale(0.09 + 0.08 * math.cos(a), -0.03 + 0.08 * math.sin(a), 0.085, 0.024, 16, a), -0.002 - i * 0.002)
    ailes = []
    for s, y in ((1, 0.012), (-1, -0.022)):
        A = _vide(ois, (-0.01, y, 0.02))
        for i, c in enumerate((bec, voile2, _verre('ois_j%d' % s, (1.0, 0.60, 0.0), 0.9))):
            a = 1.15 - i * 0.36
            lg = 0.105 - i * 0.012
            _piece(A, c, plomb, _ovale(lg * math.cos(a), lg * math.sin(a), lg, 0.030, 16, a), -0.004 * i)
        ailes.append((A, s))
    # le poisson qui saute hors de la fenêtre
    poi = _vide(R, (0.2, -0.08, 0.3))
    ecail, nage = _verre('poi_e', (1.0, 0.38, 0.0), 1.05, 40), _verre('poi_n', (0.95, 0.06, 0.20), 1.0)
    _piece(poi, ecail, plomb, [(0.115 * math.cos(TAU * i / 24), 0.052 * math.sin(TAU * i / 24) * (1 - 0.3 * max(0, -math.cos(TAU * i / 24)))) for i in range(24)], 0, 0.02)
    _piece(poi, nage, plomb, [(-0.09, 0), (-0.18, 0.065), (-0.155, 0), (-0.18, -0.065)], 0)
    _piece(poi, nage, plomb, [(-0.03, 0.04), (-0.01, 0.10), (0.05, 0.045)], 0.006)
    _piece(poi, voile, plomb, _ovale(0.066, 0.012, 0.018, 0.018, 12), -0.016, 0.008, 0.004)
    O._sphere(poi, plomb, 0.009, (0.07, -0.026, 0.012), 10, 8)
    # le cadre de pierre et d'or
    def arc(e, n=60):
        gauche = [(-La - e, 0.05)]
        pts = [(-La - e, 0.05)]
        r = 2 * La + e
        a1 = math.acos(La / r)
        pts += [(La - r * math.cos(a1 * i / n), H0 + r * math.sin(a1 * i / n)) for i in range(n + 1)]
        pts += [(-La + r * math.cos(a1 * i / n), H0 + r * math.sin(a1 * i / n)) for i in range(n, -1, -1)]
        pts.append((La + e, 0.05))
        return pts
    for e, ray, mat, y in ((0.012, 0.022, or_, -0.05), (0.06, 0.050, pierre, 0.0), (0.11, 0.018, or_, -0.03)):
        O._tube(R, mat, [(x, y, z) for x, z in arc(e)], ray, 240, 12, 'cadre')
    O._boite(R, pierre, (2 * La + 0.30, 0.18, 0.075), (0, -0.02, 0.042), 0.022)
    O._boite(R, or_, (2 * La + 0.34, 0.20, 0.018), (0, -0.02, 0.088), 0.007)
    for x in (-La - 0.06, La + 0.06):
        O._tour(R, or_, [(0.060, 0), (0.075, 0.03), (0.055, 0.06)], 20, (x, -0.02, H0 - 0.03))
    O._tour(R, or_, [(0.05, 0), (0.025, 0.04), (0.055, 0.085), (0.018, 0.13), (0.001, 0.18)], 20, (0, 0, HMAX + 0.10))
    gouttes = _grains(R, _lueur('goutte_v', (0.1, 0.65, 1.0), 2.5), g, 30, 0.010, ((-0.1, 0.1), (-0.12, -0.08), (0.34, 0.38)))
    feu = _lampe(R, (0, -0.35, 0.9), 4.0, (0.5, 0.6, 1.0), 0.3)
    _D[R.name] = dict(sol=sol, vagues=vagues, nef=nef, ois=ois, ailes=ailes, poi=poi, gouttes=gouttes, feu=feu)
    return R


def vitrail_action(R, n):
    d = _D[R.name]
    _anim(d['sol'], n, lambda u: Euler((0, TAU / 6 * u, 0)), 'rotation_euler')
    for W, k in d['vagues']:
        y = W.location.y
        _anim(W, n, lambda u, k=k, y=y: Vector((0.022 * math.sin(TAU * u + k * 2.1), y, 0.018 * math.sin(TAU * 2 * u + k * 1.7))))
    x = lambda u: -0.20 + 0.10 * math.sin(TAU * u)
    _anim(d['nef'], n, lambda u: Vector((x(u), -0.034, 0.565 + 0.028 * math.sin(TAU * 2 * u))))
    _anim(d['nef'], n, lambda u: Euler((0, 0.24 * math.sin(TAU * 2 * u + 1.2), 0)), 'rotation_euler')
    _anim(d['ois'], n, lambda u: Vector((0.17 - 0.38 * _cloche(u, 0.05, 0.95), -0.055, 0.86 + 0.14 * math.sin(TAU * u) - 0.22 * _cloche(u, 0.42, 0.66))))
    _anim(d['ois'], n, lambda u: Euler((0, -0.5 * math.sin(TAU * _phase(u, 0.38, 0.70)), 0)), 'rotation_euler')
    for A, s in d['ailes']:
        _anim(A, n, lambda u, s=s: Euler((0, (-0.2 if s > 0 else 0.45) + s * 0.9 * math.sin(TAU * 3 * u), 0)), 'rotation_euler')
    t = lambda u: max(0.0, min(1.0, (u - 0.30) / 0.46))
    en = lambda u: 0.30 < u < 0.76
    # il jaillit de la vague, sort franchement du plomb, replonge
    _anim(d['poi'], n, lambda u: Vector((0.40 - 0.50 * t(u), -0.075 - 0.30 * math.sin(math.pi * t(u)), 0.30 + 0.52 * math.sin(math.pi * t(u)))))
    _anim(d['poi'], n, lambda u: Euler((0, (-1.1 * math.cos(math.pi * t(u))), math.pi)), 'rotation_euler')
    _anim(d['poi'], n, lambda u: Vector((1, 1, 1)) * (1.2 if en(u) else 0.0003), 'scale')
    for i, o in enumerate(d['gouttes']):
        p0 = o.location.copy()
        dep = 0.31 if i % 2 == 0 else 0.73
        x0 = 0.38 if i % 2 == 0 else -0.08
        a = i * 2.4
        s = lambda u, dep=dep: (u - dep) / 0.20
        _anim(o, n, lambda u, a=a, x0=x0, s=s, p0=p0: Vector((x0 + math.cos(a) * 0.17 * max(0, s(u)), p0.y - 0.05, 0.34 + (0.30 + 0.1 * math.sin(a * 3)) * max(0, s(u)) - 0.36 * max(0, s(u)) ** 2)))
        _anim(o, n, lambda u, s=s: Vector((1, 1, 1)) * (1 - s(u) if 0 <= s(u) < 1 else 0.0003), 'scale')
    _energie(d['feu'], n, lambda u: 3 + 3 * math.sin(math.pi * u))


# ---------------------------------------------------------------- 3. le miroir en retard

def _chat(parent, nom):
    """Un chat de porcelaine sur son tabouret. Rend la racine et les pièces mobiles."""
    C = _vide(parent, nom=nom)
    email = _m('porcelaine', (0.70, 0.60, 0.44), 0.10, 0, Coat_Weight=1.0)
    roux = _m('roux', (0.75, 0.22, 0.015), 0.10, 0, Coat_Weight=1.0)
    bleu = _m('bleu_p', (0.008, 0.05, 0.30), 0.10, 0, Coat_Weight=1.0)
    or_ = M.metal('laiton')
    velours = M.velours('rouge')
    O._tour(C, velours, [(0.001, 0.30), (0.17, 0.30), (0.20, 0.325), (0.18, 0.365), (0.001, 0.375)], 40)
    O._anneau(C, or_, 0.195, 0.018, 0.018, (0, 0, 0.325), seg=48)
    for i in range(3):
        a = TAU * i / 3 - math.pi / 2 + 0.4
        d = Vector((math.cos(a), math.sin(a), 0))
        O._tube(C, M.bois('acajou', 'z'), [d * 0.12 + Vector((0, 0, 0.30)), d * 0.17 + Vector((0, 0, 0.16)), d * 0.15 + Vector((0, 0, 0.06)), d * 0.20],
                [0.024, 0.017, 0.015, 0.022], 24, 10)
    _sculpte(C, email, [('b', (0, 0.03, 0.47), 0.115, (1, 1.05, 1.0)), ('b', (0, 0.0, 0.56), 0.080, (1, 0.9, 1.15)),
                        ('b', (0.08, 0.04, 0.43), 0.062), ('b', (-0.08, 0.04, 0.43), 0.062),
                        ('m', [(-0.045, -0.055, 0.54), (-0.048, -0.095, 0.39)], [0.038, 0.027]),
                        ('b', (-0.048, -0.11, 0.39), 0.033, (1, 1.2, 0.7)), ('b', (0.075, -0.07, 0.39), 0.033, (1, 1.2, 0.7))], 0.006, 2, 'chat')
    for c, r, e in (((0.085, -0.045, 0.47), 0.034, (0.6, 1, 1.2)), ((-0.09, 0.07, 0.50), 0.040, (0.7, 1, 1)), ((0.02, 0.13, 0.50), 0.045, (1.2, 0.5, 1))):
        O._sphere(C, roux, r, c, 20, 14, e)
    for a in range(6):
        O._sphere(C, bleu, 0.009, (0.088 + 0.016 * math.cos(a), -0.06, 0.43 + 0.016 * math.sin(a)), 8, 6)
    # la patte qui se lève
    P = _vide(C, (0.048, -0.05, 0.545))
    O._tube(P, email, [(0, 0, 0), (0.002, -0.03, -0.08), (0.004, -0.05, -0.15)], [0.036, 0.030, 0.027], 16, 14)
    O._sphere(P, email, 0.033, (0.004, -0.062, -0.155), 16, 12, (1, 1.2, 0.75))
    for k in (-1, 0, 1):
        O._sphere(P, roux, 0.009, (0.004 + k * 0.017, -0.095, -0.158), 8, 6)
    O._anneau(C, M.velours('rouge'), 0.068, 0.024, 0.014, (0, -0.005, 0.612), (0.25, 0, 0), 40)
    O._sphere(C, or_, 0.022, (0, -0.082, 0.587), 14, 10)
    T = _vide(C, (0, -0.005, 0.625))
    _sculpte(T, email, [('b', (0, 0, 0.065), 0.092, (1.12, 0.92, 0.95)), ('b', (0.028, -0.072, 0.040), 0.032), ('b', (-0.028, -0.072, 0.040), 0.032)], 0.0045, 2, 'tete_chat')
    for s in (-1, 1):
        _extrude(T, roux if s > 0 else email, [(s * 0.028, 0.125), (s * 0.095, 0.205), (s * 0.100, 0.095)], 0.028, 'oreille', 0.010)
        _extrude(T, _m('rose', (0.55, 0.12, 0.12), 0.3), [(s * 0.050, 0.128), (s * 0.088, 0.180), (s * 0.090, 0.118)], 0.004, 'oreille_i', 0.0, (0, -0.016, 0))
        O._sphere(T, _lueur('oeil_chat', (0.25, 0.85, 0.30), 0.55, (0.1, 0.4, 0.1)), 0.026, (s * 0.040, -0.075, 0.082), 18, 12, (1.05, 0.5, 1.0))
        O._sphere(T, _m('pup_c', (0.002, 0.002, 0.002), 0.05), 0.010, (s * 0.040, -0.090, 0.082), 10, 8, (0.55, 0.4, 2.0))
        for k in (-1, 0, 1):
            O._tube(T, or_, [(s * 0.040, -0.098, 0.040 + k * 0.008), (s * 0.135, -0.085, 0.038 + k * 0.028)], [0.0025, 0.0006], 6, 5)
    O._sphere(T, _m('rose2', (0.55, 0.08, 0.10), 0.2), 0.012, (0, -0.104, 0.056), 10, 8, (1.3, 0.8, 0.8))
    clin = _vide(T, (0.040, -0.097, 0.082))
    _extrude(clin, email, [(0.030 * math.cos(TAU * i / 20), 0.028 * math.sin(TAU * i / 20)) for i in range(20)], 0.006, 'clin', 0.002)
    O._tube(clin, _m('cil_c', (0.005, 0.003, 0.002), 0.4), [(-0.024, -0.006, -0.002), (0, -0.008, -0.012), (0.024, -0.006, -0.002)], 0.004, 10, 6)
    langue = _vide(T, (0, -0.096, 0.030))
    O._sphere(langue, _m('langue_c', (0.70, 0.08, 0.14), 0.3), 0.020, (0, -0.008, -0.022), 14, 10, (0.9, 0.45, 1.4))
    clin.scale = langue.scale = (1e-3, 1e-3, 1e-3)
    Q = _vide(C, (0.07, 0.09, 0.40))
    O._tube(Q, email, [(0, 0, 0), (0.10, 0.02, 0.0), (0.15, -0.06, 0.04), (0.13, -0.10, 0.14), (0.16, -0.08, 0.21)], [0.032, 0.028, 0.024, 0.022, 0.018], 50, 12)
    O._sphere(Q, roux, 0.026, (0.16, -0.08, 0.215), 14, 10)
    return C, dict(P=P, T=T, Q=Q, clin=clin, langue=langue)


def miroir():
    R = O._racine('miroir')
    or_ = M.metal('vieilor', 0.18)
    bois = M.bois('acajou', 'z')
    noir = _m('abime', (0.0, 0.0, 0.0), 1.0, 0, Specular_IOR_Level=0.0)
    cz, rx, rz = 0.90, 0.41, 0.56

    def ell(a, k=1.0, y=0.0):
        return Vector((rx * k * math.cos(a), y, cz + rz * k * math.sin(a)))
    # le fond du « monde d'en face » : bleu de nuit, un rideau de lumière
    glace = _lueur('glace', (0.0, 0.0, 0.0), 1.0, (0.01, 0.03, 0.05))
    nt = glace.node_tree
    N, L = nt.nodes.new, nt.links.new
    co = N('ShaderNodeTexCoord').outputs['Object']
    sx = N('ShaderNodeSeparateXYZ')
    L(co, sx.inputs[0])
    mr = N('ShaderNodeMapRange')
    mr.inputs['From Min'].default_value, mr.inputs['From Max'].default_value = 0.3, 1.5
    L(sx.outputs['Z'], mr.inputs['Value'])
    rp = N('ShaderNodeValToRGB')
    el = rp.color_ramp.elements
    el.new(0.5)
    for e, (p, c) in zip(el, ((0.0, (0.004, 0.012, 0.022)), (0.5, (0.012, 0.075, 0.11)), (1.0, (0.035, 0.02, 0.10)))):
        e.position, e.color = p, (*c, 1)
    L(mr.outputs['Result'], rp.inputs['Fac'])
    L(rp.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Emission Color'])
    n_ = 72
    v = [ell(TAU * i / n_, 1.01, 0.26) for i in range(n_)]
    O._maille('fond', v, [tuple(range(n_))], glace, R, recalc=False)
    v = [ell(TAU * i / n_, 1.01, y) for y in (0.0, 0.26) for i in range(n_)]
    O._maille('paroi', v, [(i, (i + 1) % n_, (i + 1) % n_ + n_, i + n_) for i in range(n_)], glace, R, recalc=False)
    for k, ray, y in ((1.04, 0.030, -0.015), (1.13, 0.052, 0.01), (1.23, 0.022, 0.0)):
        O._tube(R, or_, [ell(TAU * i / 120, k, y) for i in range(121)], ray, 240, 14, 'cadre')
    for i in range(52):
        O._sphere(R, or_, 0.022, ell(TAU * i / 52, 1.185, -0.025), 12, 8)
    for i in range(16):
        a = TAU * i / 16 + math.pi / 16
        c = ell(a, 1.27, 0)
        t = Vector((-math.sin(a) * rx, math.cos(a) * rz)).normalized()
        for s in (-1, 1):
            pts = _spirale((c.x + s * t.x * 0.04, c.z + s * t.y * 0.04), 0.040, a + s * 1.4, -s, 1.3, 20)
            O._tube(R, or_, [(x, -0.005, z) for x, z in pts], [0.011, 0.003], 30, 8)
    haut = cz + rz * 1.28
    O._sphere(R, or_, 0.065, (0, -0.02, haut + 0.02), 12, 8, (1.2, 0.5, 1))
    for a in range(-4, 5):
        O._tube(R, or_, [(0, -0.02, haut), (a * 0.045, -0.02, haut + 0.14 - abs(a) * 0.018), (a * 0.062, -0.02, haut + 0.12 - abs(a) * 0.022)], [0.018, 0.010, 0.004], 14, 8)
    # la psyché : deux montants et leurs pieds
    for s in (-1, 1):
        x = s * (rx * 1.23 + 0.06)
        O._tour(R, bois, [(0.03, 0.08), (0.045, 0.14), (0.025, 0.24), (0.034, 0.55), (0.024, 0.86), (0.045, 0.92), (0.02, 0.98), (0.001, 1.03)], 20, (x, 0.02, 0))
        O._tube(R, bois, [(x, -0.24, 0.025), (x, -0.12, 0.05), (x, 0.02, 0.13), (x, 0.16, 0.05), (x, 0.28, 0.025)], [0.018, 0.028, 0.032, 0.028, 0.018], 30, 10)
        O._tube(R, or_, [(x, 0.02, cz), (x - s * 0.07, 0.02, cz)], 0.022, 2, 12)
        O._sphere(R, or_, 0.035, (x, -0.03, cz), 14, 10)
    O._tube(R, bois, [(-rx * 1.23 - 0.06, 0.06, 0.14), (rx * 1.23 + 0.06, 0.06, 0.14)], 0.022, 2, 12)
    # le chat, et son reflet
    vrai, pv = _chat(R, 'chat_vrai')
    vrai.location = (-0.35, -0.46, 0.0)
    vrai.rotation_euler = (0, 0, 0.75)
    refl, pr = _chat(R, 'chat_reflet')
    refl.location = (0.02, 0.15, 0.22)
    refl.scale = (-0.92, 0.55, 0.92)
    refl.rotation_euler = (0, 0, -0.25)
    L1 = _lampe(R, (0.25, 0.02, 1.25), 3.0, (0.35, 0.65, 1.0), 0.08)
    L2 = _lampe(R, (-0.28, 0.02, 0.55), 1.2, (1.0, 0.6, 0.25), 0.06)
    eclats = _grains(R, _lueur('reflet_p', (0.25, 0.75, 1.0), 4), random.Random(6), 30, 0.006, ((-0.3, 0.3), (-0.07, -0.04), (0.5, 1.3)))
    _D[R.name] = dict(pv=pv, pr=pr, refl=refl, eclats=eclats)
    return R


def miroir_action(R, n):
    d = _D[R.name]
    retard = 0.17
    leve = lambda u: _cles(u, ((0.05, 0), (0.17, 1), (0.30, 1), (0.40, 0)))
    tete = lambda u: _cles(u, ((0.0, 0), (0.14, 0.7), (0.34, 0.7), (0.46, -0.5), (0.58, -0.5), (0.72, 0)))
    for qui, dec in (('pv', 0.0), ('pr', retard)):
        p = d[qui]
        vrai = qui == 'pv'
        _anim(p['P'], n, lambda u, dec=dec: Euler((-2.0 * leve(u - dec), 0, 0.25 * math.sin(u * 50) * leve(u - dec))), 'rotation_euler')
        _anim(p['Q'], n, lambda u, dec=dec: Euler((0, 0, 0.35 * math.sin(TAU * 2 * (u - dec)))), 'rotation_euler')
        if vrai:
            # il attend son reflet... puis sursaute quand celui-ci lui tire la langue
            _anim(p['T'], n, lambda u: Euler((-0.18 * _cloche(u, 0.64, 0.90), 0.22 * tete(u), -0.75 * _cloche(u, 0.44, 0.60))), 'rotation_euler')
        else:
            _anim(p['T'], n, lambda u: Euler((0.12 * _cloche(u, 0.64, 0.92), -0.22 * tete(u - retard) + 0.30 * _cloche(u, 0.64, 0.92), 0)), 'rotation_euler')
            _anim(p['clin'], n, lambda u: Vector((1, 1, 1)) * (1 if 0.62 < u < 0.90 else 1e-3), 'scale')
            _anim(p['langue'], n, lambda u: Vector((1, 1, 1)) * max(1e-3, 1.35 * _cloche(u, 0.60, 0.94) ** 0.4), 'scale')
    # le reflet s'avance hors du cadre pour narguer
    av = lambda u: _cloche(u, 0.56, 0.96)
    _anim(d['refl'], n, lambda u: Vector((0.02 - 0.03 * av(u), 0.15 - 0.22 * av(u), 0.22)))
    _anim(d['refl'], n, lambda u: Vector((-0.92, 0.55, 0.92)) * (1 + 0.14 * av(u)), 'scale')
    _monte(d['eclats'], n, random.Random(4), 0.18, 0.56, 1.0, 0.03)


# ---------------------------------------------------------------- catalogue

MERVEILLES = {}


def _m_(ident, faire, action, etiquette, son, effet, lieu, **k):
    d = dict(etiquette=etiquette, famille='décor insolite', faire=faire, action=action, images=32, cadence=11,
             boucle='boucle', son=son, effet=effet, lieu=lieu)
    d.update(k)
    MERVEILLES[ident] = d


_m_('paravent', paravent, paravent_action, 'Les oiseaux du paravent prennent l\'air.', 'battements d\'ailes, clochettes',
    'oiseaux qui quittent la peinture, plumes d\'or', 'chambre', az=4, el=8, pose=0.40, marge=1.03)
_m_('vitrail', vitrail, vitrail_action, 'Dans le vitrail, quelque chose a sauté.', 'verre qui tinte, plouf',
    'poisson de verre qui jaillit', 'palier de l\'escalier', az=10, el=6, pose=0.50, marge=1.04, contre=0.6, cle=0.6)
_m_('miroir', miroir, miroir_action, 'Le miroir répond en retard. Et il se moque.', 'miaulement, puis le même, plus tard',
    'reflet qui tire la langue', 'vestibule', az=20, el=9, pose=0.72, marge=1.03)
