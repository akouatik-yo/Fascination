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
NIDS = ((0, -0.01, 0.98, 0.60, -1, 0.04), (2, 0.01, 0.92, 0.60, 1, 0.22), (1, 0.0, 0.48, 0.54, -1, 0.40))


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
        ((0.10, -0.52, 0.16), (0.52, -0.60, 0.00)),
        ((-0.10, -0.46, 0.18), (-0.42, -0.58, 0.26)),
        ((-0.30, -0.50, 0.16), (0.30, -0.62, 0.04)),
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
        _anim(V, n, lambda u, vol=vol: Vector((1, 1, 1)) * (1 + 0.30 * vol(u)), 'scale')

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
    _anim(d['ois'], n, lambda u: Vector((0.19 - 0.30 * _cloche(u, 0.05, 0.95), -0.055, 0.95 + 0.09 * math.sin(TAU * u) - 0.22 * _cloche(u, 0.42, 0.66))))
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
        _anim(p['P'], n, lambda u, dec=dec: Euler((-2.55 * leve(u - dec), 0, 0.25 * math.sin(u * 50) * leve(u - dec))), 'rotation_euler')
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


# ---------------------------------------------------------------- 4. le tapis qui grouille

def _sol_tapis(x, y, t):
    onde = 0.022 * math.sin(x * 7 + y * 4 - TAU * 2 * t)
    coin = _doux((x - 0.25) / 0.50) * _doux((-y - 0.05) / 0.45)      # le coin avant droit se relève et claque
    coin2 = _doux((-x - 0.35) / 0.40) * _doux((y - 0.10) / 0.40)
    return 0.05 + onde + coin * (0.20 + 0.09 * math.sin(TAU * t * 2 - x * 6)) + coin2 * (0.10 + 0.06 * math.sin(TAU * t + 2))


def tapis():
    R = O._racine('tapis')
    laine = _peinture('tapis.png', (0.30, 0.03, 0.03), 0.95, 0, 0.6, 0.0, Specular_IOR_Level=0.1)
    or_ = M.metal('vieilor', 0.28)
    navy = _m('navy', (0.006, 0.012, 0.06), 0.85, 0, Sheen_Weight=0.5)
    frange = _m('frange', (0.62, 0.45, 0.22), 0.8)
    W, D = 0.78, 0.52
    P = lambda a, b, t, dz=0.0: Vector(((a * 2 - 1) * W, (b * 2 - 1) * D, _sol_tapis((a * 2 - 1) * W, (b * 2 - 1) * D, t) + dz))
    n_u, n_v = 100, 70
    nappe = _grille(R, laine, n_u, n_v, lambda a, b: P(a, b, 0), lambda a, b: (a * 1.25 - 0.125, b * 0.84 + 0.08), 'tapis', 0.014)
    bandes = []
    for marge, e, mat in ((0.012, 0.018, navy), (0.045, 0.007, or_), (0.095, 0.006, or_)):
        ma, mb = marge / (2 * W), marge / (2 * D)
        for cote in range(4):
            def f(t, cote=cote, ma=ma, mb=mb):
                pts = []
                for i in range(40):
                    k = i / 39
                    a, b = ((ma + k * (1 - 2 * ma), mb), (1 - ma, mb + k * (1 - 2 * mb)), (1 - ma - k * (1 - 2 * ma), 1 - mb), (ma, 1 - mb - k * (1 - 2 * mb)))[cote]
                    pts.append(P(a, b, t, 0.009))
                return pts
            bandes.append((f, e, mat))
    glands = []
    for s in (0, 1):
        for k in range(34):
            b = (k + 0.5) / 34
            def f(t, s=s, b=b, k=k):
                p = P(s, b, t)
                d = 1 if s else -1
                return [p, p + Vector((d * 0.035, 0.004 * math.sin(k), -0.012)), p + Vector((d * 0.085, 0.010 * math.sin(k * 2.3), -0.035))]
            glands.append(f)
    turq = _m('email_t', (0.0, 0.42, 0.40), 0.18, 0.35, Coat_Weight=1.0, Emission_Color=(0.0, 0.5, 0.45, 1), Emission_Strength=0.18)
    emer = _m('email_v', (0.0, 0.28, 0.07), 0.14, 0.75, Coat_Weight=1.0)
    emer.node_tree.nodes['Principled BSDF'].inputs['Thin Film Thickness'].default_value = 360
    corail = _m('corail_l', (0.85, 0.10, 0.02), 0.2, 0.2, Coat_Weight=1.0, Emission_Color=(1.0, 0.15, 0.0, 1), Emission_Strength=0.2)
    jaune = _lueur('oeil_l', (1.0, 0.72, 0.05), 2.0)
    pup = _m('pup_l', (0, 0, 0), 0.1)
    d = dict(nappe=nappe, P=P, n_u=n_u, n_v=n_v, bandes=bandes, glands=glands,
             mats=dict(or_=or_, frange=frange, turq=turq, emer=emer, corail=corail, jaune=jaune, pup=pup), lezards=[], scarabees=[])
    for i, (corps, tache) in enumerate(((turq, or_), (corail, or_))):
        d['lezards'].append((i, corps, tache))
    for k in range(2):
        S_ = _vide(R, nom='scarabee')
        O._sphere(S_, emer, 0.055, (-0.012, 0, 0.026), 24, 16, (1.35, 1, 0.62))
        O._sphere(S_, or_, 0.032, (0.068, 0, 0.022), 18, 12, (0.9, 1.15, 0.7))
        O._sphere(S_, emer, 0.020, (0.102, 0, 0.018), 14, 10, (1, 1.2, 0.7))
        O._tube(S_, or_, [(-0.085, 0, 0.03), (-0.04, 0, 0.061), (0.02, 0, 0.060), (0.052, 0, 0.042)], 0.005, 20, 8)
        pattes = []
        for s in (-1, 1):
            O._tube(S_, or_, [(0.108, s * 0.012, 0.02), (0.145, s * 0.035, 0.035), (0.152, s * 0.06, 0.028)], [0.005, 0.002], 10, 6)
            O._tube(S_, or_, [(-0.07, s * 0.03, 0.04), (-0.02, s * 0.062, 0.035), (0.045, s * 0.045, 0.03)], 0.004, 14, 6)
            for j, x in enumerate((0.050, 0.005, -0.045)):
                L_ = _vide(S_, (x, s * 0.042, 0.018))
                O._tube(L_, or_, [(0, 0, 0), (0.018 - j * 0.018, s * 0.048, 0.016), (0.030 - j * 0.032, s * 0.080, -0.012)], [0.009, 0.007, 0.003], 14, 8)
                pattes.append((L_, s, j))
        elytres = []
        for s in (-1, 1):
            E = _vide(S_, (0.035, s * 0.008, 0.055))
            _grille(E, emer, 12, 10, lambda a, b, s=s: Vector((-a * 0.135, s * (b * 0.058 * math.sin(math.pi * min(1, a * 0.85 + 0.1))),
                    0.012 * math.sin(math.pi * a) - 0.030 * b * b)), nom='elytre', epais=0.004)
            aile = _vide(E, (-0.02, 0, -0.004))
            _extrude(aile, _lueur('aile_s%d%d' % (k, s), (0.15, 0.75, 1.0), 0.8, (0.2, 0.6, 0.8)),
                     [(0, 0), (-0.06, 0.035), (-0.15, 0.03), (-0.16, -0.005), (-0.08, -0.015)], 0.002, 'voile', 0.0, (0, 0, 0), (math.pi / 2, 0, 0))
            elytres.append((E, aile, s))
        d['scarabees'].append((S_, pattes, elytres))
    d['R'] = R
    _D[R.name] = d
    return R


def tapis_action(R, n):
    d = _D[R.name]
    m, P = d['mats'], d['P']
    nu, nv = d['n_u'], d['n_v']
    _formes(d['nappe'], n, lambda i: [P(a / nu, b / nv, i / n) for b in range(nv + 1) for a in range(nu + 1)])
    for f, e, mat in d['bandes']:
        _tube_anime(R, mat, f, e, n, 8, 'bande')
    for f in d['glands']:
        _tube_anime(R, m['frange'], f, [0.007, 0.0025], n, 5, 'frange')
    # les lézards : corps qui ondule le long d'une ronde
    for i, corps, tache in d['lezards']:
        def chemin(s, i=i):
            a = TAU * s
            if i == 0:
                return Vector((-0.14 + 0.46 * math.cos(a), 0.06 + 0.27 * math.sin(a), 0))
            return Vector((0.26 - 0.34 * math.cos(a), -0.20 - 0.22 * math.sin(a) ** 3 - 0.10 * math.sin(a), 0))
        ph = 0.0 if i == 0 else 0.35
        sens = 1 if i == 0 else -1

        def pt(u, recul, lat=0.0, dz=0.0, chemin=chemin, ph=ph, sens=sens):
            s = sens * (u + ph) - sens * recul * 0.21
            p, q = chemin(s), chemin(s + sens * 0.004)
            t = (q - p).normalized()
            nrm = Vector((-t.y, t.x, 0))
            onde = 0.040 * math.sin(recul * 7.5 - TAU * 5 * u) * (0.3 + recul)
            x, y = p.x + nrm.x * (onde + lat), p.y + nrm.y * (onde + lat)
            return Vector((x, y, _sol_tapis(x, y, u) + 0.038 + dz)), t, nrm
        _tube_anime(R, corps, lambda u, pt=pt: [pt(u, k / 9)[0] for k in range(10)],
                    [0.018, 0.050, 0.036, 0.056, 0.060, 0.045, 0.028, 0.016, 0.009, 0.002], n, 14, 'lezard')
        _tube_anime(R, tache, lambda u, pt=pt: [pt(u, k / 9, 0, 0.042)[0] for k in range(1, 8)],
                    [0.006, 0.014, 0.012, 0.008, 0.004], n, 8, 'echine')
        for j, rec in enumerate((0.20, 0.50)):
            for s in (-1, 1):
                def patte_(u, rec=rec, s=s, j=j, pt=pt):
                    pas = math.sin(TAU * 5 * u + (math.pi if (s > 0) ^ (j > 0) else 0))
                    a = pt(u, rec)[0]
                    b = pt(u, rec + 0.01 - 0.07 * pas, s * 0.095, -0.004)[0]
                    c = pt(u, rec - 0.04 - 0.11 * pas, s * 0.135, -0.022)[0]
                    return [a, b, c]
                _tube_anime(R, corps, patte_, [0.024, 0.016, 0.011], n, 8, 'patte_l')
                for k in (-1, 0, 1):
                    def doigt(u, k=k, patte_=patte_, pt=pt, rec=rec):
                        c = patte_(u)[2]
                        _, t, nrm = pt(u, rec)
                        return [c, c + t * 0.028 + nrm * k * 0.022 + Vector((0, 0, -0.006))]
                    _tube_anime(R, tache, doigt, [0.007, 0.002], n, 6, 'doigt')
        tete = _vide(R)
        for s in (-1, 1):
            O._sphere(tete, m['jaune'], 0.015, (0.0, s * 0.032, 0.034), 14, 10)
            O._sphere(tete, m['pup'], 0.006, (0.004, s * 0.034, 0.047), 8, 6)
        _anim(tete, n, lambda u, pt=pt: pt(u, 0.09)[0])
        _anim(tete, n, lambda u, pt=pt: pt(u, 0.09)[1].to_track_quat('X', 'Z').to_euler(), 'rotation_euler')
    for k, (S_, pattes, elytres) in enumerate(d['scarabees']):
        if k == 0:       # il fait sa ronde, puis ouvre les élytres et décolle
            envol = lambda u: _cloche(u, 0.42, 0.94)
            ou = lambda u: Vector((0.30 + 0.20 * math.sin(TAU * u), 0.20 + 0.14 * math.cos(TAU * u), 0))
        else:
            envol = lambda u: 0.0
            ou = lambda u: Vector((-0.46 + 0.16 * math.cos(TAU * u + 2), -0.25 + 0.15 * math.sin(TAU * u + 2), 0))
        _anim(S_, n, lambda u, ou=ou, envol=envol: ou(u) + Vector((-0.10 * envol(u), -0.12 * envol(u), _sol_tapis(ou(u).x, ou(u).y, u) + 0.028 + 0.46 * envol(u))))
        _anim(S_, n, lambda u, ou=ou, envol=envol: Euler((0.5 * envol(u), -0.25 * envol(u), math.atan2(*(lambda t: (t.y, t.x))(ou(u + 0.004) - ou(u))))), 'rotation_euler')
        _anim(S_, n, lambda u, envol=envol: Vector((1, 1, 1)) * (1.2 + 0.5 * envol(u)), 'scale')
        for L_, s, j in pattes:
            _anim(L_, n, lambda u, s=s, j=j: Euler((0, 0, 0.35 * math.sin(TAU * 7 * u + j * 2.1 + (s > 0) * 3.1))), 'rotation_euler')
        for E, aile, s in elytres:
            o_ = lambda u, envol=envol: min(1.0, envol(u) * 2.2)
            _anim(E, n, lambda u, s=s, o_=o_: Euler((s * 0.5 * o_(u), 0.45 * o_(u), -s * 0.9 * o_(u))), 'rotation_euler')
            _anim(aile, n, lambda u, s=s, o_=o_: Euler((s * (0.5 + 0.6 * math.sin(TAU * 11 * u)) * o_(u), 0, -s * 0.9 * o_(u))), 'rotation_euler')
            _anim(aile, n, lambda u, o_=o_: Vector((1, 1, 1)) * max(1e-3, o_(u)), 'scale')


# ---------------------------------------------------------------- 5. la statue qui change de pose

def _marbre():
    m = _m('marbre_s', (0.75, 0.72, 0.66), 0.24, 0, Coat_Weight=0.4, Subsurface_Weight=0.15, Subsurface_Scale=0.03)
    nt = m.node_tree
    N, L = nt.nodes.new, nt.links.new
    co = N('ShaderNodeTexCoord').outputs['Object']
    br = N('ShaderNodeTexNoise')
    br.inputs['Scale'].default_value, br.inputs['Distortion'].default_value, br.inputs['Detail'].default_value = 3.5, 2.2, 8
    L(co, br.inputs['Vector'])
    rp = N('ShaderNodeValToRGB')
    el = rp.color_ramp.elements
    for _ in range(3):
        el.new(0.5)
    for e, (p, c) in zip(el, ((0.30, (0.46, 0.43, 0.37)), (0.47, (0.42, 0.38, 0.33)), (0.50, (0.09, 0.10, 0.13)),
                              (0.53, (0.40, 0.37, 0.33)), (0.75, (0.54, 0.50, 0.43)))):
        e.position, e.color = p, (*c, 1)
    L(br.outputs['Fac'], rp.inputs['Fac'])
    L(rp.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
    return m


def statue():
    R = O._racine('statue')
    ma = _marbre()
    vert = _m('marbre_v', (0.012, 0.075, 0.055), 0.14, 0, Coat_Weight=0.8)
    or_ = M.metal('vieilor', 0.24)
    O._tour(R, vert, [(0.30, 0), (0.31, 0.04), (0.25, 0.07), (0.21, 0.12), (0.20, 0.34), (0.25, 0.37), (0.27, 0.42), (0.001, 0.43)], 64)
    for z in (0.065, 0.125, 0.335, 0.40):
        O._anneau(R, or_, {0.065: 0.262, 0.125: 0.212, 0.335: 0.205, 0.40: 0.262}[z], 0.014, 0.012, (0, 0, z), seg=64)
    for k in range(10):
        a = TAU * k / 10
        O._tube(R, or_, [(0.207 * math.cos(a + da), 0.207 * math.sin(a + da), z) for da, z in ((-0.22, 0.29), (-0.12, 0.23), (0, 0.205), (0.12, 0.23), (0.22, 0.29))], [0.004, 0.009, 0.004], 20, 6)
    z0 = 0.43
    # la robe aux plis profonds
    nu, nv = 120, 40

    def robe(u, v):
        a = TAU * u
        r = _cles(v, ((0, 0.215), (0.35, 0.160), (0.70, 0.120), (0.88, 0.085), (1.0, 0.078)))
        pli = 1 + 0.16 * (1 - v) ** 0.6 * math.copysign(abs(math.sin(a * 10 + v * 4)) ** 0.7, math.sin(a * 10 + v * 4)) + 0.05 * math.sin(a * 4 - v * 7)
        return Vector((r * pli * math.cos(a), r * pli * math.sin(a) * 0.85, z0 + 0.55 * v + (0.02 * math.sin(a * 5) * (1 - v) ** 4)))
    _grille(R, ma, nu, nv, robe, epais=0.006, nom='robe')
    O._tour(R, or_, [(0.086, 0), (0.092, 0.016), (0.084, 0.032)], 40, (0, 0, z0 + 0.49), (1, 0.85, 1), fond=False)
    for s in (-1, 1):
        _sculpte(R, ma, [('b', (s * 0.055, -0.19, z0 + 0.022), 0.032, (1, 1.7, 0.7))], 0.006, 1, 'pied')
    zb = z0 + 0.55
    _sculpte(R, ma, [('m', [(0, 0, zb - 0.03), (0, 0, zb + 0.09), (0, -0.004, zb + 0.17)], [0.072, 0.092, 0.060]),
                     ('m', [(-0.10, 0, zb + 0.16), (0, 0, zb + 0.17), (0.10, 0, zb + 0.16)], [0.042, 0.055, 0.042]),
                     ('b', (0.035, -0.055, zb + 0.10), 0.043), ('b', (-0.035, -0.055, zb + 0.10), 0.043),
                     ('m', [(0, 0, zb + 0.17), (0, -0.006, zb + 0.27)], [0.036, 0.031])], 0.006, 2, 'buste')
    O._tube(R, ma, [(-0.09, -0.04, zb + 0.18), (0.0, -0.10, zb + 0.07), (0.09, -0.06, zb - 0.02)], [0.018, 0.030, 0.014], 30, 10, aplati=0.4)
    # la tête
    T = _vide(R, (0, -0.006, zb + 0.27))
    _sculpte(T, ma, [('b', (0, 0, 0.085), 0.090, (0.92, 0.95, 1.08)), ('b', (0, -0.04, 0.05), 0.052, (1, 1, 0.9)),
                     ('m', [(0, -0.083, 0.095), (0, -0.102, 0.068)], [0.008, 0.012]),
                     ('b', (0, 0.075, 0.135), 0.062), ('b', (0, 0.11, 0.17), 0.040)], 0.004, 2, 'tete_s')
    for i in range(24):           # les boucles
        a = -2.2 + 4.4 * (i % 12) / 11
        rang = i // 12
        c = Vector((0.084 * math.sin(a), -0.055 * math.cos(a) + 0.012 + rang * 0.035, 0.150 - 0.060 * (1 - math.cos(a)) + rang * 0.022))
        O._tube(T, ma, [(c.x + x, c.y, c.z + z) for x, z in _spirale((0, 0), 0.022, a, 1 if a > 0 else -1, 1.4, 14)], [0.012, 0.005], 20, 7)
    O._anneau(T, or_, 0.078, 0.010, 0.008, (0, 0.012, 0.158), (-0.35, 0, 0), 48)
    T.scale = (1.25, 1.25, 1.25)
    trait = _m('trait_s', (0.05, 0.04, 0.035), 0.5)
    yeux_o = _vide(T)
    for s in (-1, 1):
        O._sphere(yeux_o, _m('blanc_s', (0.82, 0.80, 0.74), 0.1), 0.017, (s * 0.032, -0.074, 0.098), 16, 10, (1.15, 0.6, 0.8))
        O._sphere(yeux_o, trait, 0.0078, (s * 0.032, -0.085, 0.098), 10, 8, (1, 0.5, 1))
    yeux_f = _vide(T)
    for s in (-1, 1):
        O._tube(yeux_f, trait, [(s * 0.050, -0.076, 0.100), (s * 0.032, -0.087, 0.090), (s * 0.014, -0.083, 0.100)], 0.0038, 14, 6)
    for s in (-1, 1):
        O._tube(T, ma, [(s * 0.056, -0.072, 0.118), (s * 0.032, -0.088, 0.125), (s * 0.008, -0.085, 0.113)], 0.006, 12, 7)
    levres = _m('levres_s', (0.45, 0.22, 0.20), 0.25)
    O._tube(T, levres, [(-0.020, -0.082, 0.048), (0, -0.092, 0.043), (0.020, -0.082, 0.048)], 0.0055, 14, 7)
    langue = _vide(T, (0, -0.090, 0.038))
    O._sphere(langue, _m('langue_s', (0.75, 0.10, 0.16), 0.3), 0.018, (0, -0.006, -0.018), 12, 8, (0.9, 0.45, 1.45))

    def bras(par, s, coude, main, doigts):
        E = Vector((s * 0.112, 0, zb + 0.155))
        C, H = Vector(coude), Vector(main)
        _sculpte(par, ma, [('m', [E, C], [0.035, 0.025]), ('m', [C, H], [0.025, 0.017]), ('b', H, 0.027, (1, 0.75, 1))], 0.0042, 1, 'bras')
        for fin in doigts:
            O._tube(par, ma, [H, H.lerp(H + Vector(fin), 0.6) + Vector((0, -0.006, 0)), H + Vector(fin)], [0.0105, 0.009, 0.0065], 12, 8)
    poses = [_vide(R, nom='pose%d' % i) for i in range(3)]
    # A : « chut », un doigt sur les lèvres
    bras(poses[0], 1, (0.17, -0.07, zb + 0.07), (0.045, -0.125, zb + 0.255), [(-0.040, -0.004, 0.062), (-0.035, -0.004, -0.012), (-0.022, -0.01, -0.030)])
    bras(poses[0], -1, (-0.17, -0.03, zb + 0.02), (-0.16, -0.12, zb - 0.09), [(0.01, -0.03, -0.055), (0.035, -0.035, -0.04), (-0.015, -0.025, -0.055)])
    # B : les mains sur les yeux, un œil entre les doigts
    for s in (-1, 1):
        bras(poses[1], s, (s * 0.20, -0.09, zb + 0.17), (s * 0.075, -0.135, zb + 0.325),
             [(-s * 0.060, -0.006, 0.058), (-s * 0.066, -0.006, 0.030), (-s * 0.064, -0.004, -0.006 if s < 0 else 0.004)])
    # C : le pied de nez, l'autre bras en anse
    bras(poses[2], 1, (0.21, -0.08, zb + 0.15), (0.085, -0.215, zb + 0.330),
         [(-0.062, 0.062, 0.005), (-0.010, -0.005, 0.075), (0.030, -0.010, 0.070), (0.062, -0.008, 0.045), (0.075, -0.005, 0.010)])
    bras(poses[2], -1, (-0.26, -0.02, zb + 0.09), (-0.115, -0.06, zb + 0.005), [(0.030, -0.02, -0.02), (0.032, -0.02, 0.002), (0.028, -0.02, -0.040)])
    # la bougie qui la surveille
    O._tour(R, or_, [(0.085, 0), (0.09, 0.015), (0.022, 0.035), (0.016, 0.50), (0.030, 0.54), (0.016, 0.57), (0.046, 0.60), (0.05, 0.62), (0.001, 0.62)], 24, (-0.40, -0.10, 0))
    O._tour(R, _m('cire', (0.75, 0.62, 0.40), 0.35, 0, Subsurface_Weight=0.4, Subsurface_Scale=0.05), [(0.025, 0.62), (0.025, 0.80), (0.018, 0.815), (0.001, 0.81)], 20, (-0.40, -0.10, 0))
    F = _vide(R, (-0.40, -0.10, 0.815))
    O._sphere(F, _lueur('flamme_s', (1.0, 0.36, 0.02), 7), 0.022, (0, 0, 0.045), 16, 12, (0.9, 0.9, 2.2))
    O._sphere(F, _lueur('flamme_c', (1.0, 0.80, 0.30), 9), 0.010, (0, -0.016, 0.030), 10, 8, (1, 1, 1.8))
    feu = _lampe(R, (-0.38, -0.20, 0.90), 5.0, (1.0, 0.55, 0.2), 0.03)
    fume = _grains(R, _lueur('fume_s', (0.18, 0.35, 0.9), 1.4), random.Random(3), 16, 0.011, ((-0.41, -0.39), (-0.11, -0.09), (0.84, 0.88)))
    mystere = _grains(R, _lueur('mystere', (0.25, 0.65, 1.0), 5), random.Random(5), 50, 0.007, ((-0.3, 0.3), (-0.25, 0.05), (0.5, 1.4)))
    _D[R.name] = dict(T=T, poses=poses, yeux_o=yeux_o, yeux_f=yeux_f, langue=langue, F=F, feu=feu, fume=fume, mystere=mystere)
    return R


_BASCULES = (0.27, 0.60, 0.93)


def statue_action(R, n):
    d = _D[R.name]
    quelle = lambda u: 0 if u < 0.27 or u >= 0.93 else 1 if u < 0.60 else 2
    for i, P in enumerate(d['poses']):
        _voir(P, n, lambda u, i=i: quelle(u) == i)
    _voir(d['yeux_o'], n, lambda u: quelle(u) != 0)
    _voir(d['yeux_f'], n, lambda u: quelle(u) == 0)
    tetes = (Euler((0.16, 0.10, -0.10)), Euler((0.05, -0.16, 0.14)), Euler((-0.14, 0.24, -0.06)))
    _anim(d['T'], n, lambda u: tetes[quelle(u)], 'rotation_euler')
    _anim(d['langue'], n, lambda u: Vector((1, 1, 1)) * (1.15 if quelle(u) == 2 else 1e-3), 'scale')
    # la flamme se couche quand elle bouge : « personne ne regardait »
    noir = lambda u: max(_cloche(u, b - 0.07, b + 0.05) for b in _BASCULES)
    _anim(d['F'], n, lambda u: Vector((1, 1, max(0.12, 1 - 0.9 * noir(u) + 0.08 * math.sin(u * 60)))), 'scale')
    _anim(d['F'], n, lambda u: Euler((0, 0.9 * noir(u) + 0.10 * math.sin(TAU * 5 * u), 0)), 'rotation_euler')
    _energie(d['feu'], n, lambda u: 6 * (1 - 0.85 * noir(u)))
    for i, o in enumerate(d['mystere']):
        b = _BASCULES[i % 3]
        p0, a = o.location.copy(), i * 2.4
        s = lambda u, b=b: ((u - b + 0.02) % 1.0) / 0.16
        _anim(o, n, lambda u, p0=p0, a=a, s=s: p0 + Vector((0.13 * math.cos(a) * s(u), 0, 0.13 * math.sin(a) * s(u))))
        _anim(o, n, lambda u, s=s: Vector((1, 1, 1)) * (1 - s(u) if s(u) < 1 else 0.0003), 'scale')
    for i, o in enumerate(d['fume']):
        p0 = o.location.copy()
        s = lambda u, i=i: ((u - 0.27 - i * 0.012) % 0.33) / 0.20
        _anim(o, n, lambda u, p0=p0, s=s, i=i: p0 + Vector((0.04 * math.sin(s(u) * 7 + i), 0, 0.26 * s(u))))
        _anim(o, n, lambda u, s=s: Vector((1, 1, 1)) * (math.sin(math.pi * s(u)) if s(u) < 1 else 0.0003), 'scale')


# ---------------------------------------------------------------- 6. le rideau qui cache quelqu'un

def rideau():
    R = O._racine('rideau')
    or_ = M.metal('vieilor', 0.24)
    velours = _m('velours_r', (0.23, 0.002, 0.012), 0.62, 0, Sheen_Weight=1.0, Sheen_Tint=(1.0, 0.18, 0.20, 1), Sheen_Roughness=0.3)
    envers = _m('envers_r', (0.06, 0.0, 0.006), 0.7)
    noir = _m('coulisse', (0.0, 0.0, 0.0), 1.0, 0, Specular_IOR_Level=0.0)
    O._boite(R, noir, (1.14, 0.01, 1.52), (0, 0.13, 0.80), 0.0)
    O._boite(R, M.bois('noyer', 'x'), (1.52, 0.55, 0.05), (0, -0.02, 0.005), 0.014)
    for s in (-1, 1):
        O._tour(R, or_, [(0.07, 0.03), (0.08, 0.06), (0.035, 0.09), (0.028, 1.62), (0.05, 1.65), (0.03, 1.69), (0.06, 1.74), (0.03, 1.79), (0.001, 1.82)], 24, (s * 0.69, 0.02, 0))
    O._tube(R, or_, [(-0.69, -0.02, 1.65), (0.69, -0.02, 1.65)], 0.030, 2, 16)
    # la cantonnière à festons
    def canton(a, b):
        x = (a - 0.5) * 1.34
        f = abs(math.sin(a * math.pi * 4))
        return Vector((x, -0.125 - 0.045 * math.sin(a * math.pi * 24) * (0.4 + b) * 0.5 - 0.04 * b * f, 1.68 - b * (0.15 + 0.13 * f)))
    _grille(R, velours, 160, 14, canton, epais=0.008, nom='cantonniere')
    O._tube(R, or_, [canton(i / 160, 1.0) for i in range(161)], 0.012, 320, 8, 'galon')
    O._tube(R, or_, [canton(i / 160, 0.02) for i in range(161)], 0.018, 160, 8, 'galon2')
    for i in range(110):
        p = canton((i + 0.5) / 110, 1.0)
        O._tube(R, or_, [p, p + Vector((0, -0.004, -0.06))], [0.006, 0.0025], 3, 5, 'frange')
    for i in range(5):
        p = canton(i / 4, 0.75)
        O._sphere(R, or_, 0.030, p + Vector((0, -0.03, 0)), 16, 12)
        O._tour(R, or_, [(0.012, 0), (0.028, -0.03), (0.042, -0.12), (0.001, -0.125)], 20, p + Vector((0, -0.03, -0.02)))

    def corps(x, z, xp):
        """La bosse de quelqu'un : tête, épaules, ventre, et un nez."""
        dx = x - xp

        def b(cx, cz, rx, rz):
            q = ((dx - cx) / rx) ** 2 + ((z - cz) / rz) ** 2
            return math.sqrt(max(0, 1 - q))
        return max(0.21 * b(0, 1.19, 0.105, 0.135), 0.225 * b(0, 0.86, 0.265, 0.185), 0.20 * b(0, 0.60, 0.15, 0.33),
                   0.13 * b(0.05, 0.25, 0.09, 0.30), 0.13 * b(-0.07, 0.25, 0.09, 0.30), 0.29 * b(0.025, 1.17, 0.030, 0.036))

    def drap(s, a, b, o_, xp, t):
        # a : 0 bord extérieur .. 1 bord central ; b : 0 haut .. 1 bas
        z = 1.62 - 1.51 * b
        serre = _cles(z, ((0.1, 0.52), (0.45, 0.80), (0.72, 1.0), (1.05, 0.78), (1.62, 0.0)))
        k = a * (1 - o_ * serre * 0.84)
        x = s * (0.65 * (1 - k)) + (-s) * 0.012 * k * (1 - o_)
        pli = (0.040 + 0.020 * o_) * math.sin(a * 34 + 2 * math.sin(a * 7 + s) + 0.7 * b) * (0.45 + 0.55 * b) + 0.012 * math.sin(a * 71 + b * 3)
        bosse = corps(x, z, xp) * (1 - min(1, o_ * 2.5))
        bosse_d = bosse * (0.80 + 0.20 * math.sin(a * 34 + 1))
        return Vector((x, -0.02 + pli * (1 - min(0.7, bosse * 5)) - bosse_d, z + 0.012 * math.sin(a * 40) * b ** 8))
    na, nb = 110, 80
    draps = []
    for s in (-1, 1):
        o = _grille(R, velours, na, nb, lambda a, b, s=s: drap(s, a, b, 0, -0.25, 0), nom='rideau', epais=0.006)
        draps.append((o, s))
    # les souliers sous l'ourlet
    cuir = _m('verni', (0.012, 0.008, 0.006), 0.08, 0, Coat_Weight=1.0)
    blanc = _m('guetre', (0.75, 0.62, 0.40), 0.5)
    souliers = []
    for k in (-1, 1):
        S_ = _vide(R)
        O._sphere(S_, cuir, 0.055, (0, -0.045, 0.062), 24, 16, (1, 2.0, 0.68))
        O._sphere(S_, cuir, 0.048, (0, 0.035, 0.075), 20, 14, (1, 1, 0.85))
        O._tour(S_, blanc, [(0.044, 0.08), (0.040, 0.16), (0.046, 0.175)], 24, (0, 0.03, 0))
        O._tour(S_, cuir, [(0.036, 0.16), (0.036, 0.26)], 20, (0, 0.03, 0))
        for j in range(3):
            O._sphere(S_, or_, 0.009, (0, -0.010 - j * 0.0, 0.095 + j * 0.028), 8, 6)
        O._boite(S_, or_, (0.052, 0.012, 0.030), (0, -0.095, 0.092), 0.005)
        souliers.append((S_, k))
    gant = _m('gant', (0.85, 0.78, 0.62), 0.4)
    main = _vide(R)
    for i in range(4):
        z = i * 0.042
        O._tube(main, gant, [(-0.075, 0.03, z), (-0.01, -0.035, z), (0.045, -0.02, z - 0.004), (0.060, 0.012, z - 0.008)], [0.022, 0.019, 0.017, 0.015], 20, 12)
        O._sphere(main, gant, 0.017, (0.060, 0.012, z - 0.008), 10, 8)
    O._sphere(main, gant, 0.045, (-0.085, 0.035, 0.06), 16, 12, (1, 0.8, 1.7))
    yeux = _vide(R)
    oe = _lueur('oeil_r', (1.0, 0.72, 0.05), 3.5)
    for x in (-0.062, 0.062):
        O._sphere(yeux, oe, 0.045, (x, 0, 0), 24, 14, (1, 0.35, 1.15))
        O._sphere(yeux, _m('pup_r', (0, 0, 0), 0.05), 0.017, (x, -0.020, -0.004), 12, 8, (0.8, 0.5, 1.2))
    _D[R.name] = dict(draps=draps, drap=drap, na=na, nb=nb, souliers=souliers, main=main, yeux=yeux)
    return R


def rideau_action(R, n):
    d = _D[R.name]
    drap, na, nb = d['drap'], d['na'], d['nb']
    xp = lambda u: _cles(u, ((0.0, -0.36), (0.14, -0.36), (0.36, 0.30), (0.46, 0.14), (0.90, 0.14), (1.0, -0.36)))
    ouv = lambda u: _cles(u, ((0.54, 0), (0.64, 1), (0.84, 1), (0.92, 0)))
    for o, s in d['draps']:
        _formes(o, n, lambda i, s=s: [drap(s, a / na, b / nb, ouv(i / n), xp(i / n), i / n) for b in range(nb + 1) for a in range(na + 1)])
    for S_, k in d['souliers']:
        pas = lambda u, k=k: max(0.0, math.sin(TAU * 6 * u + (k > 0) * math.pi)) * (1 if 0.14 < u < 0.42 or 0.68 < u < 0.90 else 0)
        # à la fin les souliers s'avancent, seuls, et font trois petits pas
        seul = lambda u: _cloche(u, 0.64, 0.94)
        _anim(S_, n, lambda u, k=k, pas=pas, seul=seul: Vector((xp(u) + k * 0.085 + 0.14 * seul(u) * math.sin(TAU * 2 * u), -0.16 - 0.06 * seul(u), 0.055 * pas(u))))
        _anim(S_, n, lambda u, k=k, pas=pas: Euler((-0.3 * pas(u), 0, k * 0.22)), 'rotation_euler')
    m_v = lambda u: 0.40 < u < 0.58
    _anim(d['main'], n, lambda u: Vector((-0.02 - 0.05 * (1 - _phase(u, 0.40, 0.48)) - 0.35 * ouv(u), -0.115, 0.82)))
    _anim(d['main'], n, lambda u: Vector((1, 1, 1)) * (1.15 if m_v(u) else 1e-3), 'scale')
    _anim(d['yeux'], n, lambda u: Vector((0.05 * math.sin(TAU * 3 * u), 0.05, 1.08 + 0.015 * math.sin(TAU * 2 * u))))
    _anim(d['yeux'], n, lambda u: Vector((1, 1, max(0.06, 1 - 0.95 * _cloche(u, 0.74, 0.78)))) * (1 if 0.57 < u < 0.90 else 1e-3), 'scale')


# ---------------------------------------------------------------- 7. l'échelle qui se promène

def echelle():
    R = O._racine('echelle')
    bois, clair = M.bois('noyer', 'x'), M.bois('miel', 'z')
    or_, laiton = M.metal('vieilor', 0.24), M.metal('laiton')
    g = random.Random(23)
    fond = _m('fond_b', (0.012, 0.007, 0.004), 0.8)
    L_, H = 0.70, 1.56
    O._boite(R, fond, (2 * L_, 0.02, H), (0, 0.16, H / 2), 0.0)
    for s in (-1, 1):
        O._boite(R, bois, (0.07, 0.24, H), (s * (L_ + 0.035), 0.06, H / 2), 0.012)
        O._tube(R, or_, [(s * (L_ + 0.035), -0.063, 0.14), (s * (L_ + 0.035), -0.063, H - 0.10)], 0.008, 2, 8)
    O._boite(R, bois, (2 * L_ + 0.20, 0.30, 0.09), (0, 0.05, H + 0.045), 0.022)
    O._boite(R, bois, (2 * L_ + 0.16, 0.28, 0.10), (0, 0.05, 0.05), 0.022)
    cuirs = [M.uni('livre%d' % i, c, 0.45, 0, 0.5, 120) for i, c in enumerate((
        (0.30, 0.01, 0.015), (0.008, 0.07, 0.055), (0.01, 0.025, 0.16), (0.24, 0.11, 0.01), (0.09, 0.008, 0.08), (0.45, 0.30, 0.10), (0.05, 0.02, 0.008)))]
    rangs = [0.10, 0.46, 0.82, 1.18]
    trou = (3, 0.22)       # la place du livre qui saute
    for k, z in enumerate(rangs):
        if k:
            O._boite(R, bois, (2 * L_, 0.25, 0.035), (0, 0.05, z - 0.018), 0.006)
        x = -L_ + 0.01
        while x < L_ - 0.07:
            l = g.uniform(0.035, 0.080)
            h = g.uniform(0.22, 0.31)
            if k == trou[0] and trou[1] - 0.06 < x < trou[1] + 0.03:
                x += 0.09
                continue
            penche = g.uniform(-0.22, 0.22) if g.random() < 0.10 else 0.0
            m = g.choice(cuirs)
            B = _vide(R, (x + l / 2, 0.04 + g.uniform(-0.012, 0.012), z), (0, penche, 0))
            O._boite(B, m, (l - 0.005, 0.15, h), (0, 0, h / 2), 0.012)
            for zz in (0.18, 0.30, 0.80):
                O._boite(B, or_, (l - 0.002, 0.155, 0.007), (0, -0.001, h * zz), 0.002)
            if g.random() < 0.5:
                O._sphere(B, or_, l * 0.22, (0, -0.076, h * 0.56), 10, 8, (1, 0.2, 1.3))
            x += l + (0.03 if penche else 0.0)
    O._tube(R, laiton, [(-L_ - 0.04, -0.17, 1.50), (L_ + 0.04, -0.17, 1.50)], 0.016, 2, 12)
    for x in (-L_, 0, L_):
        O._tube(R, laiton, [(x, -0.06, 1.55), (x, -0.17, 1.50)], 0.012, 2, 8)
        O._sphere(R, laiton, 0.024, (x, -0.17, 1.50), 12, 8)
    saute = _vide(R)
    rouge = _m('livre_saut', (0.55, 0.03, 0.02), 0.35, 0, Coat_Weight=0.5, Emission_Color=(1.0, 0.1, 0.02, 1), Emission_Strength=0.12)
    O._boite(saute, rouge, (0.062, 0.15, 0.24), (0, 0, 0.12), 0.012)
    for zz in (0.045, 0.075, 0.19):
        O._boite(saute, or_, (0.065, 0.155, 0.008), (0, 0, zz), 0.002)
    for x in (-0.017, 0.017):
        O._sphere(saute, _lueur('oeil_livre', (1.0, 0.75, 0.25), 3), 0.011, (x, -0.078, 0.14), 12, 8, (1, 0.5, 1))
        O._sphere(saute, _m('pup_livre', (0, 0, 0), 0.1), 0.005, (x, -0.085, 0.14), 8, 6)
    roues = []
    for s in (-1, 1):
        W = _vide(R)
        O._anneau(W, laiton, 0.030, 0.020, 0.012, (0, 0, 0), (0, math.pi / 2, 0), 32)
        O._sphere(W, or_, 0.012, (0, 0, 0), 10, 8)
        roues.append((W, s))
    souliers = []
    for s in (-1, 1):
        S_ = _vide(R)
        O._sphere(S_, _m('patin', (0.25, 0.02, 0.02), 0.2, 0, Coat_Weight=1.0), 0.046, (0, -0.030, 0.026), 20, 14, (1, 1.8, 0.62))
        O._tour(S_, laiton, [(0.032, 0.03), (0.027, 0.075), (0.034, 0.088)], 20)
        souliers.append((S_, s))
    _D[R.name] = dict(roues=roues, souliers=souliers, saute=saute, clair=clair, laiton=laiton)
    return R


def echelle_action(R, n):
    d = _D[R.name]
    xm = lambda u: -0.36 * math.cos(TAU * u)                    # promenade d'un bout à l'autre et retour
    saut = lambda u: _cloche(u, 0.44, 0.58)                     # elle sursaute quand le livre lui tombe dessus

    def pied(u, s):
        ph = TAU * 5 * u + (math.pi if s > 0 else 0)
        marche = 1 - saut(u)
        lev = max(0.0, math.sin(ph)) * marche
        x = xm(u) + s * 0.17 + 0.075 * math.cos(ph) * marche * (1 if math.sin(TAU * u) >= 0 else -1) * -1
        return Vector((x, -0.52 - 0.04 * lev, 0.012 + 0.12 * lev + 0.10 * saut(u)))

    def haut(u, s):
        return Vector((xm(u) + s * 0.125 + 0.05 * math.sin(TAU * 5 * u) * (1 - saut(u)), -0.17, 1.50 + 0.035 + 0.01 * s * 0))

    def montant(u, s):
        a, b = pied(u, s) + Vector((0, 0, 0.07)), haut(u, s)
        mi = a.lerp(b, 0.45) + Vector((0.055 * math.sin(TAU * 5 * u + s) + s * 0.05 * saut(u), -0.06 * max(0, math.sin(TAU * 5 * u + (math.pi if s > 0 else 0))), 0))
        return [a, a.lerp(mi, 0.5) + Vector((0, -0.01, 0)), mi, mi.lerp(b, 0.5), b]
    for s in (-1, 1):
        _tube_anime(R, d['clair'], lambda u, s=s: montant(u, s), 0.030, n, 12, 'montant')
    for i in range(6):
        k = 0.10 + i * 0.145

        def barreau(u, k=k):
            def sur(s):
                pts = O._catmull(montant(u, s), 40)
                return pts[int(k * 39)]
            return [sur(-1), (sur(-1) + sur(1)) / 2, sur(1)]
        _tube_anime(R, d['clair'], barreau, 0.022, n, 10, 'barreau')
    for W, s in d['roues']:
        _anim(W, n, lambda u, s=s: haut(u, s) + Vector((0, -0.005, 0)))
        _anim(W, n, lambda u: Euler((xm(u) * 20, 0, 0)), 'rotation_euler')
    for S_, s in d['souliers']:
        _anim(S_, n, lambda u, s=s: pied(u, s))
        _anim(S_, n, lambda u, s=s: Euler((-0.5 * max(0, math.sin(TAU * 5 * u + (math.pi if s > 0 else 0))), 0, s * 0.35)), 'rotation_euler')
    # un livre sort de son rang, fait un looping et se perche sur un barreau
    place = Vector((0.22, 0.04, 1.18))

    def livre(u):
        def perche(u):
            pts = O._catmull(montant(u, 0), 40)
            return pts[int((0.10 + 4 * 0.145) * 39)] + Vector((0, -0.03, 0.02))
        if u < 0.22:
            return place + Vector((0, -0.10 * _phase(u, 0.08, 0.22), 0))
        if u < 0.50:
            t = _phase(u, 0.22, 0.50)
            return (place + Vector((0, -0.10, 0))).lerp(perche(0.50), t) + Vector((0, -0.35 * math.sin(math.pi * t), 0.28 * math.sin(math.pi * t)))
        if u < 0.78:
            return perche(u)
        t = _phase(u, 0.78, 0.96)
        return perche(0.78).lerp(place, t) + Vector((0, -0.30 * math.sin(math.pi * t), 0.15 * math.sin(math.pi * t)))
    _anim(d['saute'], n, livre)
    _anim(d['saute'], n, lambda u: Euler((0, TAU * _phase(u, 0.22, 0.50) + 0.12 * math.sin(TAU * 8 * u) * (0.5 < u < 0.78), 0)), 'rotation_euler')
    _anim(d['saute'], n, lambda u: Vector((1, 1, 1)) * (1 + 0.35 * _cloche(u, 0.10, 0.95) ** 0.5), 'scale')


# ---------------------------------------------------------------- 8. le personnage qui sort du tableau

def tableau():
    R = O._racine('tableau')
    or_ = M.metal('vieilor', 0.20)
    toile = _peinture('tableau-heron.png', (0.06, 0.04, 0.02), 0.5, 0, 0.35, 0.40)
    zc, lw, lh = 0.90, 0.92, 1.227
    _grille(R, toile, 2, 2, lambda u, v: ((u - .5) * lw, 0.0, zc + (v - .5) * lh), nom='toile')
    O._boite(R, M.bois('noyer', 'x'), (lw + 0.16, 0.05, lh + 0.16), (0, 0.032, zc), 0.01)

    def rect(e, y):
        a, b = lw / 2 + e, lh / 2 + e
        return [(-a, y, zc - b), (a, y, zc - b), (a, y, zc + b), (-a, y, zc + b), (-a, y, zc - b)]
    for e, ray, y in ((0.010, 0.020, -0.02), (0.065, 0.052, -0.015), (0.125, 0.020, -0.025)):
        pts = rect(e, y)
        for a, b in zip(pts, pts[1:]):
            O._tube(R, or_, [a, b], ray, 2, 14)
            O._sphere(R, or_, ray * 1.15, a, 14, 10)
    for sx in (-1, 1):
        for sz in (-1, 1):
            c = (sx * (lw / 2 + 0.075), zc + sz * (lh / 2 + 0.075))
            O._sphere(R, or_, 0.055, (c[0], -0.04, c[1]), 12, 8, (1, 0.6, 1))
            for a0, se in ((0.0, 1), (math.pi / 2, -1)):
                dx, dz = (0.11, 0) if se > 0 else (0, 0.11)
                O._tube(R, or_, [(x, -0.062, z) for x, z in _spirale((c[0] - sx * dx, c[1] - sz * dz), 0.045, math.atan2(sz * dz, sx * dx), se * sx * sz, 1.3, 20)], [0.012, 0.004], 30, 8)
    for i in range(30):
        for x, z in ((-lw / 2 + lw * i / 29, zc - lh / 2 - 0.068), (-lw / 2 + lw * i / 29, zc + lh / 2 + 0.068)):
            O._sphere(R, or_, 0.016, (x, -0.07, z), 10, 8)
    for i in range(1, 39):
        for s in (-1, 1):
            O._sphere(R, or_, 0.016, (s * (lw / 2 + 0.068), -0.07, zc - lh / 2 + lh * i / 39), 10, 8)
    O._sphere(R, or_, 0.07, (0, -0.04, zc + lh / 2 + 0.16), 12, 8, (1.3, 0.5, 1))
    for a in range(-4, 5):
        O._tube(R, or_, [(0, -0.04, zc + lh / 2 + 0.14), (a * 0.05, -0.04, zc + lh / 2 + 0.28 - abs(a) * 0.02), (a * 0.07, -0.04, zc + lh / 2 + 0.25 - abs(a) * 0.024)], [0.02, 0.011, 0.004], 14, 8)
    # le guéridon et la tasse, bien réels, devant le tableau
    acajou = M.bois('acajou', 'x')
    G = Vector((0.40, -0.42, 0))
    zt = 0.42
    O._tour(R, acajou, [(0.16, 0), (0.17, 0.02), (0.04, 0.06), (0.025, 0.18), (0.045, 0.24), (0.022, 0.38), (0.15, 0.40), (0.155, zt), (0.001, zt)], 40, G)
    porcel = _m('porcel_t', (0.70, 0.66, 0.55), 0.08, 0, Coat_Weight=1.0)
    tasse = _vide(R, G + Vector((0, 0, zt)))
    O._tour(tasse, porcel, [(0.001, 0.004), (0.095, 0.008), (0.11, 0.022), (0.075, 0.018), (0.001, 0.016)], 40)
    O._tour(tasse, porcel, [(0.035, 0.018), (0.058, 0.035), (0.075, 0.105), (0.068, 0.108), (0.052, 0.045), (0.001, 0.038)], 40, fond=False)
    O._tour(tasse, _m('the', (0.20, 0.06, 0.004), 0.05), [(0.062, 0.088), (0.001, 0.089)], 40, fond=False)
    O._anneau(tasse, or_, 0.072, 0.006, 0.006, (0, 0, 0.108), seg=40)
    O._anneau(tasse, or_, 0.108, 0.005, 0.006, (0, 0, 0.022), seg=40)
    O._tube(tasse, porcel, [(0.066, 0, 0.09), (0.108, 0, 0.085), (0.100, 0, 0.048), (0.055, 0, 0.040)], 0.009, 20, 8)
    # le héron : col empesé, cou, tête
    col = _m('col_h', (0.72, 0.62, 0.42), 0.6)
    base = Vector((-0.075, -0.012, zc + 0.09))
    for s in (-1, 1):
        _extrude(R, col, [(0, -0.01), (s * 0.13, 0.155), (s * 0.055, 0.135), (0.0, 0.05)], 0.012, 'col_d', 0.004, (base.x, -0.075, base.z - 0.015), (0, 0, -s * 0.5))
    plume = M.uni('plume_h', (0.33, 0.25, 0.15), 0.85, 0, 1.4, 90, Sheen_Weight=0.7)
    noir = _m('plume_n', (0.008, 0.008, 0.012), 0.4)
    bec = _m('bec_h', (0.72, 0.30, 0.03), 0.28, 0, Coat_Weight=0.5)
    T = _vide(R)                                       # la tête, museau vers +X local
    O._sphere(T, plume, 0.078, (0, 0, 0), 40, 28, (1.28, 0.82, 0.90))
    O._sphere(T, noir, 0.052, (-0.018, 0, 0.040), 28, 18, (1.65, 0.85, 0.62))
    O._sphere(T, plume, 0.048, (0.002, 0, 0.058), 24, 16, (1.55, 0.62, 0.52))
    O._tube(T, bec, [(0.065, 0, 0.004), (0.17, 0, -0.008), (0.29, 0, -0.030)], [0.032, 0.020, 0.002], 20, 14, aplati=0.75)
    O._tube(T, noir, [(0.08, -0.020, -0.006), (0.18, -0.013, -0.018), (0.27, -0.004, -0.028)], 0.003, 12, 5)
    for s in (-1, 1):
        O._tube(T, noir, [(0.055, s * 0.050, 0.034), (0.005, s * 0.066, 0.045), (-0.065, s * 0.045, 0.040), (-0.105, s * 0.012, 0.028)], [0.008, 0.020, 0.012, 0.003], 20, 10, aplati=0.4)
        O._sphere(T, _lueur('oeil_h%d' % s, (1.0, 0.55, 0.0), 0.9, (0.7, 0.35, 0.0)), 0.024, (0.042, s * 0.056, 0.012), 20, 14, (1, 0.55, 1))
        O._sphere(T, _m('pup_h', (0, 0, 0), 0.05), 0.012, (0.046, s * 0.070, 0.012), 12, 8, (1, 0.5, 1))
        O._sphere(T, col, 0.0035, (0.052, s * 0.076, 0.020), 6, 4)
    for i in range(5):
        O._tube(T, noir, [(-0.075, (i - 2) * 0.008, 0.035), (-0.16 - i * 0.008, (i - 2) * 0.018, 0.05 - i * 0.012), (-0.23 + i * 0.006, (i - 2) * 0.030, -0.005 - i * 0.022)], [0.007, 0.004, 0.0008], 20, 6)
    gouttes = _grains(R, _lueur('goutte_t', (1.0, 0.45, 0.03), 3), random.Random(4), 20, 0.008, ((0.37, 0.43), (-0.45, -0.39), (0.54, 0.56)))
    _D[R.name] = dict(T=T, base=base, zc=zc, plume=plume, noir=noir, tasse=tasse, G=G, zt=zt, gouttes=gouttes)
    return R


def tableau_action(R, n):
    d = _D[R.name]
    base, zc = d['base'], d['zc']
    peint = Vector((-0.095, -0.035, zc + 0.43))                 # la tête à sa place dans la peinture
    dehors = Vector((-0.06, -0.50, zc + 0.36))                  # elle sort et nous dévisage
    boit = Vector((0.19, -0.42, 0.74))                          # elle plonge le bec dans la tasse

    def tete(u):
        a = _cles(u, ((0.08, 0), (0.24, 1)))
        b = _cles(u, ((0.34, 0), (0.48, 1), (0.60, 1), (0.74, 0)))
        r = _cles(u, ((0.82, 0), (0.95, 1)))
        p = peint.lerp(dehors, a).lerp(boit, b)
        return p.lerp(peint, r)

    def visee(u):
        dirs = ((0.0, Vector((1, 0, -0.38))), (0.08, Vector((1, 0, -0.38))), (0.24, Vector((0.45, -1, -0.12))), (0.34, Vector((0.45, -1, -0.12))),
                (0.48, Vector((0.62, -0.02, -0.80))), (0.60, Vector((0.62, -0.02, -0.80))), (0.70, Vector((0.5, -0.8, 0.75))),
                (0.80, Vector((0.5, -0.8, 0.45))), (0.95, Vector((1, 0, -0.38))), (1.0, Vector((1, 0, -0.38))))
        for (a, x), (b, y) in zip(dirs, dirs[1:]):
            if u <= b:
                return x.normalized().slerp(y.normalized(), _doux((u - a) / (b - a)))
        return dirs[-1][1].normalized()
    sorti = lambda u: _cles(u, ((0.08, 0), (0.22, 1), (0.82, 1), (0.94, 0)))
    _anim(d['T'], n, tete)
    _anim(d['T'], n, lambda u: visee(u).to_track_quat('X', 'Z').to_euler(), 'rotation_euler')
    _anim(d['T'], n, lambda u: Vector((1, 0.35 + 0.65 * sorti(u), 1)) * (1.16 + 0.20 * sorti(u)), 'scale')

    def cou(u):
        h = tete(u) - visee(u) * 0.055
        s = sorti(u)
        m1 = base + Vector((0.08 - 0.06 * s, -0.05 - 0.12 * s, 0.13 + 0.07 * s))
        m2 = base.lerp(h, 0.58) + Vector((-0.17, -0.02 * s, 0.10 + 0.20 * s))
        return [base + Vector((0, 0.005, -0.09)), base + Vector((0, -0.035, 0.03)), m1, m2, h]
    _tube_anime(R, d['plume'], cou, [0.080, 0.060, 0.042, 0.035, 0.044], n, 18, 'cou')
    _tube_anime(R, d['noir'], lambda u: [p + Vector((0.012, -r, 0)) for p, r in zip(cou(u)[1:], (0.060, 0.046, 0.037, 0.046))], [0.004, 0.012, 0.004], n, 7, 'moucheture')
    # la tasse tinte, des gouttes dorées sautent ; à la fin il la soulève un peu
    _anim(d['tasse'], n, lambda u: d['G'] + Vector((0, 0, d['zt'] + 0.012 * abs(math.sin(TAU * 10 * u)) * (0.48 < u < 0.60))))
    for i, o in enumerate(d['gouttes']):
        p0, a = o.location.copy(), i * 2.4
        s = lambda u, i=i: (u - 0.52 - (i % 3) * 0.04) / 0.16
        _anim(o, n, lambda u, p0=p0, a=a, s=s: p0 + Vector((math.cos(a) * 0.14 * max(0, s(u)), math.sin(a) * 0.08 * max(0, s(u)), 0.32 * max(0, s(u)) - 0.34 * max(0, s(u)) ** 2)))
        _anim(o, n, lambda u, s=s: Vector((1, 1, 1)) * (1 - s(u) * 0.6 if 0 <= s(u) < 1 else 0.0003), 'scale')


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
_m_('tapis', tapis, tapis_action, 'Sur le tapis, les motifs se promènent.', 'petites pattes sur la laine, bourdonnement',
    'motifs qui rampent, un scarabée s\'envole', 'salon', az=10, el=43, pose=0.62, marge=1.02, cle=0.65, expo=-0.15)
_m_('statue', statue, statue_action, 'La statue a changé de pose. Vous n\'avez rien vu.', 'frottement de pierre, un petit rire',
    'la flamme se couche, éclats bleus', 'galerie', az=10, el=7, pose=0.68, marge=1.04, cle=0.75)
_m_('rideau', rideau, rideau_action, 'Le rideau cache quelqu\'un. Ou ses souliers.', 'froissement de velours, claquement de talons',
    'deux yeux dans le noir', 'bout du couloir', az=6, el=8, pose=0.46, marge=1.03)
_m_('echelle', echelle, echelle_action, 'L\'échelle de la bibliothèque se promène.', 'roulettes et petits souliers',
    'un livre qui se perche', 'bibliothèque', az=16, el=8, pose=0.62, marge=1.03)
_m_('tableau', tableau, tableau_action, 'Il sort du cadre pour prendre le thé.', 'porcelaine qui tinte, gorgée',
    'gouttes de thé dorées', 'salle à manger', az=22, el=10, pose=0.54, marge=1.03)
