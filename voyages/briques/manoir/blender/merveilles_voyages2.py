"""Merveilles « livres et voyages », suite (Blender, module bpy). Mêmes conventions que merveilles_voyages.py."""
import math
import random

import bpy
from mathutils import Vector, Matrix, Euler

import objets as O
import objets_matieres as M
from merveilles_voyages import (TAU, _D, _doux, _cloche, _phase, _anim, _formes, _deforme, _lum, _energie, _m,
                                _lueur, _grille, _extrude, _vide, _lampe, _grains, _monte, _spirale, _peinture)
from decor_insolite2 import _cles, _tube_anime


def _taille(o, n, f):
    _anim(o, n, lambda u: Vector((1, 1, 1)) * max(1e-3, f(u)), 'scale')


def _nuance(nom, points, axe='Z', de=0.0, a=1.0, force=1.0):
    """Lueur en dégradé le long d'un axe de l'objet (jamais d'aplat)."""
    m = _m(nom, (0, 0, 0), 0.6, 0, Emission_Strength=force)
    nt = m.node_tree
    N, L = nt.nodes.new, nt.links.new
    co = N('ShaderNodeTexCoord').outputs['Object']
    sx = N('ShaderNodeSeparateXYZ')
    L(co, sx.inputs[0])
    mr = N('ShaderNodeMapRange')
    mr.inputs['From Min'].default_value, mr.inputs['From Max'].default_value = de, a
    L(sx.outputs[axe], mr.inputs['Value'])
    rp = N('ShaderNodeValToRGB')
    el = rp.color_ramp.elements
    while len(el) < len(points):
        el.new(0.5)
    for e, (p, c) in zip(el, points):
        e.position, e.color = p, (*c, 1)
    L(mr.outputs['Result'], rp.inputs['Fac'])
    L(rp.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Emission Color'])
    return m


def _etoile(parent, mat, r, branches=4, ep=0.008, pos=(0, 0, 0)):
    pts = []
    for k in range(branches * 2):
        a = TAU * k / (branches * 2)
        q = r if k % 2 == 0 else r * 0.24
        pts.append((q * math.sin(a), q * math.cos(a)))
    return _extrude(parent, mat, pts, ep, 'etoile', 0.002, pos)


# ---------------------------------------------------------------- 1. le livre rouge qu'on tire

def livre_rouge():
    R = O._racine('livre-rouge')
    g = random.Random(41)
    bois, b2 = M.bois('acajou', 'z'), M.bois('noyer', 'x')
    or_ = M.metal('vieilor', 0.24)
    L_, H = 0.50, 1.50
    # le passage : marches et lumière chaude en dégradé
    ciel = _nuance('passage', ((0.0, (0.9, 0.16, 0.01)), (0.35, (1.0, 0.45, 0.04)), (0.65, (0.35, 0.05, 0.20)), (1.0, (0.02, 0.02, 0.12))), 'Z', 0.2, 1.4, 0.9)
    O._boite(R, ciel, (2 * L_ - 0.02, 0.01, H - 0.08), (0, 0.30, H / 2), 0.0)
    marche = _m('marche', (0.20, 0.09, 0.03), 0.4)
    for i in range(7):
        O._boite(R, marche, (0.62 - i * 0.05, 0.035, 0.05), (0, 0.05 + i * 0.036, 0.11 + i * 0.085), 0.006)
    for s in (-1, 1):
        O._boite(R, b2, (0.11, 0.38, H), (s * (L_ + 0.045), 0.12, H / 2), 0.016)
        O._tour(R, or_, [(0.045, 0), (0.055, 0.03), (0.032, 0.06), (0.026, H - 0.30), (0.04, H - 0.26), (0.055, H - 0.22), (0.001, H - 0.21)], 20, (s * (L_ + 0.045), -0.10, 0.10))
    O._boite(R, b2, (2 * L_ + 0.28, 0.42, 0.10), (0, 0.12, H + 0.05), 0.026)
    O._boite(R, b2, (2 * L_ + 0.24, 0.42, 0.11), (0, 0.12, 0.055), 0.026)
    fronton = [(-0.42, 0), (0.42, 0), (0.33, 0.055), (0.18, 0.07), (0.08, 0.15), (0, 0.17), (-0.08, 0.15), (-0.18, 0.07), (-0.33, 0.055)]
    _extrude(R, b2, fronton, 0.10, 'fronton', 0.012, (0, -0.02, H + 0.10))
    for s in (-1, 1):
        O._tube(R, or_, [(s * x, -0.08, H + 0.10 + z) for x, z in _spirale((0.20, 0.045), 0.045, 1.4, 1, 1.5, 24)], [0.011, 0.003], 40, 8)
    O._sphere(R, _m('gemme', (0.35, 0.01, 0.005), 0.05, 0.4, Coat_Weight=1.0, Emission_Color=(1.0, 0.12, 0.01, 1), Emission_Strength=0.25), 0.035, (0, -0.075, H + 0.185), 10, 8, (1, 0.6, 1.2))
    # la porte-bibliothèque, qui pivote sur son bord gauche
    P = _vide(R, (-L_ + 0.02, -0.02, 0))
    D = _vide(P, (L_ - 0.02, 0, 0))
    w = 2 * L_ - 0.05
    O._boite(D, M.uni('fond_etg', (0.035, 0.012, 0.005), 0.6, 0, 0.4, 60), (w, 0.025, H - 0.14), (0, 0.07, H / 2 + 0.03), 0.004)
    for s in (-1, 1):
        O._boite(D, bois, (0.045, 0.17, H - 0.13), (s * (w / 2 - 0.022), 0, H / 2 + 0.03), 0.01)
    rangs = [0.13, 0.47, 0.81, 1.15]
    cuirs = [M.uni('livre%d' % i, c, 0.45, 0, 0.5, 120) for i, c in enumerate((
        (0.008, 0.07, 0.055), (0.01, 0.025, 0.16), (0.24, 0.11, 0.01), (0.09, 0.008, 0.08), (0.45, 0.30, 0.10), (0.05, 0.02, 0.008)))]
    place = (2, 0.04)
    for k, z in enumerate(rangs + [H - 0.09]):
        O._boite(D, bois, (w, 0.18, 0.032), (0, 0, z - 0.016), 0.007)
        O._tube(D, or_, [(-w / 2, -0.092, z - 0.016), (w / 2, -0.092, z - 0.016)], 0.005, 2, 8)
        if k == 4:
            break
        x = -w / 2 + 0.05
        while x < w / 2 - 0.09:
            l, h = g.uniform(0.038, 0.082), g.uniform(0.21, 0.29)
            if k == place[0] and place[1] - 0.10 < x < place[1] + 0.06:
                x = place[1] + 0.065
                continue
            B = _vide(D, (x + l / 2, g.uniform(-0.012, 0.012), z), (0, g.uniform(-0.18, 0.18) if g.random() < 0.08 else 0, 0))
            O._boite(B, g.choice(cuirs), (l - 0.005, 0.14, h), (0, 0, h / 2), 0.012)
            for zz in (0.15, 0.27, 0.82):
                O._boite(B, or_, (l - 0.002, 0.145, 0.007), (0, -0.001, h * zz), 0.002)
            if g.random() < 0.4:
                O._sphere(B, or_, l * 0.22, (0, -0.072, h * 0.56), 10, 8, (1, 0.2, 1.3))
            x += l
    rouge = _m('cuir_tire', (0.62, 0.008, 0.012), 0.3, 0, Coat_Weight=0.7, Emission_Color=(1.0, 0.03, 0.02, 1), Emission_Strength=0.18)
    liv = _vide(D, (place[1], 0, rangs[2]))
    O._boite(liv, rouge, (0.11, 0.16, 0.31), (0, 0, 0.155), 0.018)
    for zz in (0.04, 0.062, 0.25, 0.272):
        O._boite(liv, or_, (0.114, 0.165, 0.009), (0, 0, zz), 0.002)
    _etoile(liv, _lueur('etoile_liv', (1.0, 0.60, 0.08), 1.6, (0.5, 0.3, 0.05)), 0.038, 8, 0.006, (0, -0.085, 0.155))
    eclats = _grains(R, _lueur('magie', (1.0, 0.55, 0.06), 6), g, 70, 0.007, ((-0.25, 0.40), (-0.10, 0.04), (0.18, 0.9)))
    yeux = _vide(R, (0.36, 0.22, 0.86))
    oe = _lueur('oeil_p', (0.15, 1.0, 0.55), 4)
    for x in (-0.035, 0.035):
        O._sphere(yeux, oe, 0.032, (x * 1.35, 0, 0), 14, 10, (1.1, 0.4, 0.75))
        O._sphere(yeux, _m('pup_y', (0, 0, 0), 0.1), 0.012, (x * 1.35, -0.016, 0), 8, 6, (0.5, 0.6, 1.6))
    feu = _lampe(R, (0.15, 0.18, 0.7), 2.0, (1.0, 0.5, 0.1), 0.1)
    _D[R.name] = dict(P=P, liv=liv, eclats=eclats, yeux=yeux, feu=feu, place=place, z=rangs[2])
    return R


def livre_rouge_action(R, n):
    d = _D[R.name]
    tire = lambda u: _cles(u, ((0.04, 0), (0.22, 1), (0.88, 1), (0.98, 0)))
    ouvre = lambda u: _cles(u, ((0.28, 0), (0.33, 0.06), (0.36, 0.02), (0.58, 1), (0.74, 1), (0.90, 0)))
    x, z = d['place'][1], d['z']
    _anim(d['liv'], n, lambda u: Vector((x, -0.13 * tire(u), z + 0.006 * tire(u))))
    _anim(d['liv'], n, lambda u: Euler((0.42 * tire(u), 0, 0)), 'rotation_euler')
    _anim(d['P'], n, lambda u: Euler((0, 0, -0.95 * ouvre(u))), 'rotation_euler')
    _energie(d['feu'], n, lambda u: 0.5 + 14 * ouvre(u))
    _anim(d['yeux'], n, lambda u: Vector((1, 1, max(0.05, 1 - _cloche(u, 0.69, 0.73)))) * (1 if 0.50 < u < 0.82 else 1e-3), 'scale')
    _monte(d['eclats'], n, random.Random(2), 0.65, 0.36, 0.92, 0.09)


# ---------------------------------------------------------------- 2. l'astrolabe qui cherche

def astrolabe():
    R = O._racine('astrolabe')
    or_ = M.metal('vieilor', 0.20)
    laiton = M.metal('laiton')
    nuit = _m('email_n', (0.004, 0.016, 0.085), 0.12, 0.3, Coat_Weight=1.0)
    bois = M.bois('noyer', 'x')
    C = Vector((0, 0, 0.80))
    O._tour(R, bois, [(0.30, 0), (0.31, 0.04), (0.24, 0.07), (0.16, 0.09), (0.001, 0.09)], 48)
    O._tour(R, or_, [(0.15, 0.09), (0.045, 0.13), (0.028, 0.19), (0.05, 0.22), (0.022, 0.26), (0.001, 0.27)], 32)
    for s in (-1, 1):
        O._tube(R, or_, [(0, 0, 0.24), (s * 0.22, 0, 0.27), (s * 0.43, 0, 0.45), (s * 0.49, 0, 0.66), (s * 0.49, 0, 0.80)], [0.028, 0.022, 0.018], 40, 12)
        O._sphere(R, or_, 0.040, (s * 0.49, 0, 0.80), 16, 12)
        O._tube(R, laiton, [(s * x, 0, z) for x, z in _spirale((0.26, 0.34), 0.065, -1.6, 1, 1.5, 26)], [0.012, 0.004], 40, 8)
    anneaux = []
    for i, (r, h) in enumerate(((0.45, 0.042), (0.385, 0.028))):
        A = _vide(R, C)
        O._anneau(A, or_ if i == 0 else laiton, r, h, 0.024, (0, 0, 0), (math.pi / 2, 0, 0), 96)
        for k in range(48 if i == 0 else 24):
            a = TAU * k / (48 if i == 0 else 24)
            O._sphere(A, laiton if i == 0 else or_, 0.009 if k % 4 else 0.017, (r * math.cos(a), -h * 0.55, r * math.sin(a)), 8, 6, (1, 0.5, 1))
        anneaux.append(A)
    D = _vide(R, C)
    O._tour(D, nuit, [(0.001, -0.012), (0.325, -0.012), (0.335, 0), (0.325, 0.012), (0.001, 0.012)], 72, rot=(math.pi / 2, 0, 0))
    O._anneau(D, or_, 0.327, 0.044, 0.022, (0, 0, 0), (math.pi / 2, 0, 0), 96)
    for r in (0.11, 0.20, 0.27):
        O._anneau(D, laiton, r, 0.008, 0.004, (0, -0.013, 0), (math.pi / 2, 0, 0), 72)
    for k in range(12):
        a = TAU * k / 12
        O._tube(D, laiton, [(0.07 * math.cos(a), -0.014, 0.07 * math.sin(a)), (0.305 * math.cos(a + 0.28), -0.014, 0.305 * math.sin(a + 0.28))], 0.0025, 2, 6)
    semis = _lueur('semis', (0.35, 0.65, 1.0), 2.5)
    g = random.Random(7)
    for i in range(36):
        a, r = g.uniform(0, TAU), g.uniform(0.04, 0.30)
        O._sphere(D, semis, g.uniform(0.0035, 0.008), (r * math.cos(a), -0.015, r * math.sin(a)), 8, 6)
    # le « rete » ajouré, qui tourne
    E = _vide(R, C + Vector((0, -0.030, 0)))
    O._anneau(E, or_, 0.160, 0.012, 0.018, (0, 0, -0.075), (math.pi / 2, 0, 0), 72)
    for k in range(5):
        a0 = TAU * k / 5
        pts = [((0.04 + 0.22 * t) * math.cos(a0 + 1.9 * t), 0, (0.04 + 0.22 * t) * math.sin(a0 + 1.9 * t)) for t in [i / 16 for i in range(17)]]
        O._tube(E, or_, pts, [0.013, 0.007, 0.001], 30, 7)
        p = Vector(pts[9])
        O._tube(E, or_, [p, p * 1.15 + Vector((-p.z * 0.35, 0, p.x * 0.35))], [0.008, 0.001], 6, 6)
    al = _vide(R, C + Vector((0, -0.058, 0)))
    _extrude(al, laiton, [(-0.40, 0), (-0.06, 0.022), (0, 0.035), (0.06, 0.022), (0.40, 0.004), (0.47, -0.004), (0.40, -0.012), (0.06, -0.022), (0, -0.035), (-0.06, -0.022)], 0.012, 'alidade', 0.003)
    O._sphere(al, _lueur('saphir_a', (0.05, 0.30, 1.0), 1.6, (0, 0.03, 0.2)), 0.030, (0, -0.012, 0), 10, 8, (1, 0.6, 1))
    for x in (-0.26, 0.26):
        O._anneau(al, or_, 0.024, 0.010, 0.008, (x, -0.004, 0.030), (math.pi / 2, 0, 0), 20)
    O._tour(R, or_, [(0.02, 0), (0.035, 0.02), (0.012, 0.05), (0.001, 0.06)], 20, C + Vector((0, 0, 0.47)))
    O._anneau(R, or_, 0.05, 0.016, 0.014, C + Vector((0, 0, 0.57)), (math.pi / 2, 0, 0), 32)
    # l'étoile qu'il cherche
    S_ = _vide(R)
    coeur = _lueur('etoile_c', (1.0, 0.45, 0.02), 1.6)
    bleu = _lueur('etoile_b', (0.10, 0.55, 1.0), 2.5)
    _etoile(S_, coeur, 0.085, 4, 0.016)
    e2 = _etoile(S_, bleu, 0.058, 4, 0.010)
    e2.rotation_euler = (0, math.pi / 4, 0)
    O._sphere(S_, coeur, 0.020, (0, -0.012, 0), 14, 10)
    traine = _grains(R, _lueur('traine', (0.25, 0.65, 1.0), 4), g, 26, 0.012, ((0, 0), (0, 0), (0, 0)))
    liens = _vide(R)
    orl = _lueur('lien', (1.0, 0.55, 0.08), 3.0)
    pts = [(-0.52, -0.10, 1.12), (-0.38, -0.12, 1.36), (-0.13, -0.10, 1.40), (0.18, -0.12, 1.47), (0.42, -0.10, 1.30), (0.55, -0.12, 1.05)]
    for a, b in zip(pts, pts[1:]):
        O._tube(liens, orl, [a, b], 0.0035, 2, 6)
    for p in pts:
        _etoile(liens, orl, 0.035, 4, 0.006, p)
    halo = _lampe(S_, (0, -0.05, 0), 2.0, (1.0, 0.65, 0.2), 0.04)
    _D[R.name] = dict(anneaux=anneaux, E=E, al=al, S=S_, traine=traine, liens=liens, C=C, halo=halo)
    return R


def astrolabe_action(R, n):
    d = _D[R.name]
    C = d['C']

    def etoile(u):
        # elle file autour de l'instrument puis se pose au bout de l'alidade
        if u < 0.62:
            a = 2.6 - TAU * 1.25 * u / 0.62 * 0.9
            return C + Vector((0.55 * math.cos(a), -0.15, 0.52 * math.sin(a)))
        fin = C + Vector((0.47 * math.cos(0.80), -0.12, 0.47 * math.sin(0.80)))
        a = 2.6 - TAU * 1.25 * 0.9
        depart = C + Vector((0.55 * math.cos(a), -0.15, 0.52 * math.sin(a)))
        if u < 0.90:
            return depart.lerp(fin, _phase(u, 0.62, 0.72))
        a0 = C + Vector((0.55 * math.cos(2.6), -0.15, 0.52 * math.sin(2.6)))
        return fin.lerp(a0, _phase(u, 0.90, 1.0))
    _anim(d['S'], n, etoile)
    _anim(d['S'], n, lambda u: Euler((0, TAU * u * 2, 0)), 'rotation_euler')
    _taille(d['S'], n, lambda u: 1 + 0.6 * _cloche(u, 0.66, 0.92))

    def visee(u):
        p = etoile(max(0.0, u - 0.07)) - C
        a = math.atan2(p.z, p.x)
        if u > 0.74:
            a = 0.80 + 0.25 * math.exp(-(u - 0.74) * 20) * math.sin((u - 0.74) * 70)
        return -a
    _anim(d['al'], n, lambda u: Euler((0, visee(u), 0)), 'rotation_euler')
    _anim(d['E'], n, lambda u: Euler((0, TAU / 5 * 2 * _doux(u), 0)), 'rotation_euler')
    for i, A in enumerate(d['anneaux']):
        _anim(A, n, lambda u, i=i: Euler((0, 0, (1.15 if i == 0 else -1.35) * math.sin(math.pi * _phase(u, 0.04, 0.72)) * math.sin(TAU * u * (1 + i)))), 'rotation_euler')
    for i, o in enumerate(d['traine']):
        _anim(o, n, lambda u, i=i: etoile(max(0.0, u - 0.006 * i)) + Vector((0, 0.02, 0.012 * math.sin(i * 2.4))))
        _taille(o, n, lambda u, i=i: (1 - i / 28) if 0.03 < u < 0.66 else 1e-3)
    _taille(d['liens'], n, lambda u: 1 if 0.74 < u < 0.96 else 1e-3)
    _energie(d['halo'], n, lambda u: 1.5 + 5 * _cloche(u, 0.66, 0.92))


# ---------------------------------------------------------------- 3. le coquillage où la mer déborde

def coquillages():
    R = O._racine('coquillages')
    g = random.Random(19)
    nacre = _m('nacre', (0.85, 0.55, 0.42), 0.18, 0.15, Coat_Weight=0.8)
    nt = nacre.node_tree
    tc = nt.nodes.new('ShaderNodeTexCoord')
    br = nt.nodes.new('ShaderNodeTexNoise')
    br.inputs['Scale'].default_value, br.inputs['Detail'].default_value, br.inputs['Distortion'].default_value = 5, 6, 1.4
    nt.links.new(tc.outputs['Object'], br.inputs['Vector'])
    rp = nt.nodes.new('ShaderNodeValToRGB')
    el = rp.color_ramp.elements
    for _ in range(3):
        el.new(0.5)
    for e, (pp, c) in zip(el, ((0.36, (0.48, 0.10, 0.045)), (0.45, (0.80, 0.34, 0.14)), (0.51, (0.85, 0.58, 0.36)), (0.57, (0.62, 0.20, 0.28)), (0.66, (0.22, 0.20, 0.48)))):
        e.position, e.color = pp, (*c, 1)
    nt.links.new(br.outputs['Fac'], rp.inputs['Fac'])
    nt.links.new(rp.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
    nacre.node_tree.nodes['Principled BSDF'].inputs['Thin Film Thickness'].default_value = 420
    interieur = _m('nacre_i', (0.85, 0.28, 0.30), 0.06, 0.25, Coat_Weight=1.0, Emission_Color=(1.0, 0.25, 0.30, 1), Emission_Strength=0.16)
    interieur.node_tree.nodes['Principled BSDF'].inputs['Thin Film Thickness'].default_value = 330
    roux = _m('coq_r', (0.48, 0.12, 0.035), 0.28, 0.1, Coat_Weight=0.8)
    or_ = M.metal('vieilor', 0.22)
    # un écueil de corail et de sable sous le coquillage
    sable = M.uni('sable_c', (0.22, 0.12, 0.05), 0.85, 0, 0.9, 40)
    O._tour(R, sable, [(0.46, 0), (0.44, 0.03), (0.30, 0.07), (0.16, 0.10), (0.001, 0.11)], 48, ech=(1, 0.75, 1),
            module=lambda t, i: 1 + 0.06 * math.sin(5 * t + i))
    corail = _m('corail_c', (0.70, 0.04, 0.03), 0.4, 0, Emission_Color=(1.0, 0.1, 0.05, 1), Emission_Strength=0.1)
    for bx, by, h in ((-0.33, 0.06, 0.26), (0.30, 0.10, 0.34), (0.38, -0.08, 0.16), (-0.25, -0.17, 0.13)):
        for k in range(5):
            a = (k - 2) * 0.4
            O._tube(R, corail, [(bx, by, 0.02), (bx + a * h * 0.25, by + g.uniform(-0.03, 0.03), h * 0.55), (bx + a * h * 0.55 + g.uniform(-0.02, 0.02), by, h * g.uniform(0.75, 1.05))], [0.022, 0.014, 0.007], 14, 8)
    # la spirale : axe incliné, l'ouverture regarde vers la droite et nous
    S_ = _vide(R, (-0.06, 0.02, 0.50), (0.0, 0.0, 0))
    nu, nv = 220, 48
    tours = 3.2

    def coque(u, v, dr=0.0):
        t = u * tours * TAU
        k = math.exp(0.115 * (t - tours * TAU))
        rc, rt = 0.30 * k, 0.215 * k
        a = -t + tours * TAU - 0.9
        q = TAU * v
        bosse = 1 + 0.16 * max(0, math.cos(q)) * max(0, math.sin(t * 5)) ** 8 * (u > 0.35) + 0.025 * math.sin(q * 22)
        levre = 1 + 0.22 * _doux((u - 0.965) / 0.035)
        rr = (rt * bosse * levre + dr) * (1.0)
        r = rc + rr * math.cos(q)
        return Vector((r * math.cos(a), rr * math.sin(q) * 1.05 - (1 - k) * 0.13, r * math.sin(a)))
    _grille(S_, nacre, nu, nv, coque, nom='coquille', epais=0.004)
    _grille(S_, interieur, 60, nv, lambda u, v: coque(0.72 + 0.278 * u, v, -0.012), nom='nacre_dedans')
    O._tube(S_, or_, [coque(1.0, i / 60, 0.002) for i in range(61)], 0.012, 90, 8, 'levre')
    for i in range(0, 28):
        t = 0.30 + 0.69 * i / 28
        O._sphere(S_, or_, 0.008 + 0.012 * t, coque(t, 0.0, 0.012), 10, 8)
    for v0 in (0.14, 0.86):
        O._tube(S_, roux, [coque(0.15 + 0.80 * i / 120, v0, 0.003) for i in range(121)], [0.003, 0.012], 200, 7)
    for i in range(22):
        t = 0.28 + 0.68 * i / 22
        O._tube(S_, roux, [coque(t, -0.36 + 0.72 * j / 12 , 0.003) for j in range(13)], [0.003, 0.024 * t, 0.003], 24, 8)
    # la mer qui déborde de l'ouverture
    bouche = S_.location + coque(1.0, 0.5) .lerp(coque(1.0, 0.0), 0.5)
    eau = _m('eau_c', (0.004, 0.22, 0.38), 0.05, 0, Transmission_Weight=0.65, IOR=1.33, Coat_Weight=0.6, Emission_Color=(0.0, 0.28, 0.48, 1), Emission_Strength=0.28)
    ecume = _m('ecume_c', (0.70, 0.88, 0.95), 0.6, 0, Emission_Color=(0.35, 0.65, 0.85, 1), Emission_Strength=0.3)
    B = Vector((bouche.x, -0.05, bouche.z))

    def flot(a, b, t):
        flux = _cles(t, ((0.0, 0.25), (0.28, 1.0), (0.80, 1.0), (1.0, 0.25)))
        # a : de la bouche (0) à la flaque (1) ; b : en travers
        x = B.x - 0.06 + 0.46 * flux * a ** 0.8 + 0.02 * math.sin(a * 9 - TAU * 3 * t)
        z = max(0.07, B.z - (B.z - 0.07) * (a * 1.25) ** 2)
        larg = (0.10 + 0.30 * a ** 1.3) * (0.6 + 0.4 * flux)
        y = B.y - 0.24 * a + (b - 0.5) * 2 * larg
        z += 0.020 * math.sin(b * 11 + a * 14 - TAU * 4 * t) * (0.3 + a) + 0.03 * math.sin(math.pi * b) * (1 - a)
        return Vector((x, y, z))
    nappe = _grille(R, eau, 48, 30, lambda a, b: flot(a, b, 0), nom='flot', epais=0.012)
    mousses = []
    for i in range(90):
        a, b = g.uniform(0.15, 1.0) if i > 30 else g.uniform(0.82, 1.0), g.choice((g.uniform(0, 0.08), g.uniform(0.92, 1.0), g.random()))
        o = O._sphere(R, ecume, g.uniform(0.006, 0.016), flot(a, b, 0), 8, 6, (1, 1, 0.6))
        mousses.append((o, a, b))
    # la baleine minuscule
    W = _vide(R)
    bleu = _m('baleine', (0.03, 0.09, 0.24), 0.22, 0, Coat_Weight=1.0)
    ventre = _m('ventre_b', (0.55, 0.65, 0.75), 0.3)
    O._sphere(W, bleu, 0.085, (0, 0, 0), 32, 22, (1.55, 0.85, 0.90))
    O._sphere(W, ventre, 0.078, (0.012, -0.004, -0.018), 28, 18, (1.50, 0.84, 0.70))
    O._tube(W, bleu, [(-0.10, 0, 0.0), (-0.17, 0, 0.015), (-0.205, 0, 0.065)], [0.045, 0.022, 0.012], 20, 12)
    for s in (-1, 1):
        _extrude(W, bleu, [(0, 0), (-0.045, s * 0.015 + 0.055), (-0.062, 0.020), (-0.020, -0.010)] if s < 0 else [(0, 0), (0.020, 0.062), (-0.012, 0.055), (-0.020, -0.006)], 0.014, 'queue', 0.004, (-0.205, 0, 0.065))
        O._sphere(W, _m('oeil_w', (0.0, 0.0, 0.0), 0.05), 0.012, (0.085, s * 0.058, 0.012), 10, 8)
        O._sphere(W, _lueur('reflet_w', (0.9, 0.95, 1.0), 1.5), 0.003, (0.091, s * 0.068, 0.018), 6, 4)
        O._tube(W, bleu, [(0.02, s * 0.065, -0.03), (-0.01, s * 0.11, -0.06), (-0.05, s * 0.12, -0.065)], [0.022, 0.016, 0.004], 12, 8)
    jet = _grains(R, _lueur('jet', (0.20, 0.70, 1.0), 2.5), g, 46, 0.010, ((0, 0), (0, 0), (0, 0)))
    bulles = _grains(R, _lueur('bulle_c', (0.15, 0.80, 0.85), 2.0), g, 24, 0.008, ((B.x - 0.05, B.x + 0.10), (-0.14, -0.06), (B.z - 0.06, B.z + 0.08)))
    feu = _lampe(R, (B.x, -0.20, B.z), 2.0, (0.2, 0.7, 1.0), 0.08)
    _D[R.name] = dict(flot=flot, nappe=nappe, mousses=mousses, W=W, jet=jet, bulles=bulles, B=B, feu=feu)
    return R


def coquillages_action(R, n):
    d = _D[R.name]
    flot = d['flot']
    _formes(d['nappe'], n, lambda i: [flot(a / 48, b / 30, i / n) for b in range(31) for a in range(49)])
    for o, a, b in d['mousses']:
        _anim(o, n, lambda u, a=a, b=b: flot(a, b, u) + Vector((0, 0, 0.012)))
    t = lambda u: max(0.0, min(1.0, (u - 0.22) / 0.68))
    ou = lambda u: flot(0.80, 0.45, u) + Vector((0.06, -0.05, -0.08 + _cles(u, ((0.22, 0), (0.38, 0.19), (0.62, 0.17), (0.78, 0.36), (0.90, 0.0)))))
    _anim(d['W'], n, ou)
    _anim(d['W'], n, lambda u: Euler((0, _cles(u, ((0.22, -0.5), (0.40, 0), (0.62, 0), (0.70, -0.65), (0.80, 0.1), (0.90, 0.8))), -0.45)), 'rotation_euler')
    _taille(d['W'], n, lambda u: 1.35 * _cles(u, ((0.20, 0), (0.30, 1), (0.86, 1), (0.94, 0))))
    for i, o in enumerate(d['jet']):
        a = i * 2.4
        ph = (i % 23) / 23
        s = lambda u, ph=ph: ((u - 0.40) * 5 + ph) % 1.0
        _anim(o, n, lambda u, a=a, s=s: ou(u) + Vector((0.02 + 0.13 * math.cos(a) * s(u), 0.07 * math.sin(a) * s(u), 0.08 + 0.46 * s(u) - 0.30 * s(u) ** 2)))
        _taille(o, n, lambda u, s=s: (1 - 0.6 * s(u)) if 0.38 < u < 0.66 else 1e-3)
    g = random.Random(5)
    for o in d['bulles']:
        p0, ph = o.location.copy(), g.random()
        s = lambda u, ph=ph: (u * 2 + ph) % 1.0
        _anim(o, n, lambda u, p0=p0, s=s, ph=ph: p0 + Vector((0.05 * math.sin(s(u) * 8 + ph * 9), 0, 0.45 * s(u))))
        _taille(o, n, lambda u, s=s: math.sin(math.pi * s(u)))
    _energie(d['feu'], n, lambda u: 2 + 2 * math.sin(TAU * u))


# ---------------------------------------------------------------- 4. les lettres qui se détachent

def lettres():
    R = O._racine('lettres')
    g = random.Random(29)
    papiers = [M.uni('papier%d' % i, c, 0.75, 0, 0.5, 240) for i, c in enumerate(((0.72, 0.50, 0.24), (0.80, 0.62, 0.36), (0.55, 0.36, 0.17), (0.38, 0.52, 0.55), (0.66, 0.34, 0.30)))]
    cire = _m('cire_l', (0.45, 0.005, 0.008), 0.25, 0, Coat_Weight=0.8, Emission_Color=(1, 0.02, 0.01, 1), Emission_Strength=0.06)
    ruban = _m('ruban_l', (0.52, 0.006, 0.02), 0.32, 0, Sheen_Weight=0.8, Sheen_Tint=(1, 0.3, 0.3, 1))
    trait = _m('trait_l', (0.16, 0.08, 0.03), 0.8)
    or_ = M.metal('vieilor', 0.25)
    O._boite(R, M.bois('noyer', 'x'), (0.92, 0.60, 0.06), (0, 0, 0.03), 0.02)
    O._tube(R, or_, [(-0.44, -0.302, 0.03), (0.44, -0.302, 0.03)], 0.008, 2, 8)

    def enveloppe(par, mat, w=0.42, h=0.27):
        O._boite(par, mat, (w, h, 0.016), (0, 0, 0), 0.005)
        for a, b in (((-w / 2, h / 2), (0, -0.02)), ((w / 2, h / 2), (0, -0.02)), ((-w / 2, -h / 2), (-0.05, -0.005)), ((w / 2, -h / 2), (0.05, -0.005))):
            O._tube(par, trait, [(a[0], a[1], 0.0095), (b[0], b[1], 0.0095)], 0.0022, 2, 5)
        O._tour(par, cire, [(0.040, 0), (0.044, 0.008), (0.030, 0.016), (0.001, 0.016)], 24, (0, -0.02, 0.007),
                module=lambda t, i: 1 + 0.10 * math.sin(5 * t + 1))
        _etoile_plate = [(0.018 * math.sin(TAU * k / 10) * (1 if k % 2 == 0 else 0.45), 0.018 * math.cos(TAU * k / 10) * (1 if k % 2 == 0 else 0.45)) for k in range(10)]
        _extrude(par, cire, _etoile_plate, 0.006, 'sceau', 0.002, (0, -0.02, 0.026), (math.pi / 2, 0, 0))
    pile = []
    for i in range(9):
        E = _vide(R, (g.uniform(-0.025, 0.025), g.uniform(-0.02, 0.02), 0.07 + i * 0.020), (0, 0, g.uniform(-0.16, 0.16)))
        enveloppe(E, papiers[i % 5], 0.44, 0.29)
        pile.append(E)
    # le ruban et son nœud
    N_ = _vide(R)
    z1 = 0.07 + 8 * 0.020 + 0.030
    for pts in ([(-0.24, 0, 0.065), (-0.232, 0, z1), (0, 0, z1 + 0.006), (0.232, 0, z1), (0.24, 0, 0.065)],
                [(0.02, -0.165, 0.065), (0.02, -0.158, z1), (0.02, 0, z1 + 0.008), (0.02, 0.158, z1), (0.02, 0.165, 0.065)]):
        O._tube(N_, ruban, pts, 0.020, 60, 8, aplati=0.25)
    boucles = _vide(R, (0.02, 0, z1 + 0.012))
    for s in (-1, 1):
        O._tube(boucles, ruban, [(0, 0, 0), (s * 0.08, -0.02, 0.085), (s * 0.165, 0, 0.065), (s * 0.12, 0.02, 0.005), (0, 0, 0)], 0.022, 40, 8, aplati=0.25)
        O._tube(boucles, ruban, [(0, 0, 0), (s * 0.05, -0.09, -0.004), (s * 0.12, -0.17, -0.02), (s * 0.15, -0.20, -0.16)], 0.020, 30, 8, aplati=0.25)
    O._sphere(boucles, ruban, 0.032, (0, 0, 0.004), 16, 12, (1.2, 1, 0.8))
    # les lettres-oiseaux : deux ailes pliées, un corps, un petit sceau
    oiseaux = []
    for i in range(5):
        V = _vide(R)
        m = papiers[(i * 2 + 1) % 5]
        ailes = []
        for s in (-1, 1):
            A = _vide(V)
            pts = [(0.10, 0, 0.004), (-0.07, 0, 0.004), (-0.085, s * 0.20, 0.004), (0.02, s * 0.085, 0.004)]
            O._maille('aile_l', pts, [(0, 1, 2, 3)], m, A, lisse=False, recalc=False)
            for a, b in ((0, 2), (1, 2), (0, 3), (2, 3)):
                O._tube(A, or_, [pts[a], pts[b]], 0.003, 2, 5)
            ailes.append((A, s))
        pts = [(0.17, 0, 0.035), (0.06, 0, 0.0), (-0.09, 0, 0.0), (-0.17, 0, 0.075), (-0.02, 0, -0.055)]
        O._maille('corps_l', pts, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (0, 1, 2, 3)], m, V, lisse=False, recalc=False)
        O._sphere(V, cire, 0.022, (-0.005, -0.012, -0.018), 12, 8, (1, 0.4, 1))
        O._sphere(V, trait, 0.007, (0.125, -0.006, 0.022), 8, 6)
        oiseaux.append((V, ailes))
    plume = _grains(R, _lueur('poussiere_l', (1.0, 0.55, 0.08), 5), g, 60, 0.006, ((-0.3, 0.3), (-0.2, 0.05), (0.25, 0.4)))
    for o in plume:
        o['hors_cadre'] = True
    _D[R.name] = dict(pile=pile, N=N_, boucles=boucles, oiseaux=oiseaux, z1=z1, plume=plume)
    return R


def lettres_action(R, n):
    d = _D[R.name]
    z1 = d['z1']
    defait = lambda u: _cles(u, ((0.06, 0), (0.18, 1), (0.86, 1), (0.97, 0)))
    _anim(d['boucles'], n, lambda u: Vector((0.02 + 0.30 * defait(u), -0.10 * defait(u), z1 + 0.012 + 0.30 * math.sin(math.pi * defait(u)) - (z1 - 0.06) * defait(u))))
    _anim(d['boucles'], n, lambda u: Euler((0.3 * defait(u), 0.5 * defait(u), 2.2 * defait(u))), 'rotation_euler')
    _anim(d['N'], n, lambda u: Vector((1, 1, max(0.02, 1 - defait(u) * 1.4))), 'scale')
    _taille(d['boucles'], n, lambda u: max(1e-3, 1.15 * (1 - 1.25 * defait(u))))
    for i, (V, ailes) in enumerate(d['oiseaux']):
        dep = 0.16 + i * 0.065
        t = lambda u, dep=dep: max(0.0, min(1.0, (u - dep) / (0.90 - dep)))
        rayon = 0.31 + 0.04 * (i % 2)

        def pos(u, t=t, i=i, rayon=rayon):
            s = t(u)
            bas = Vector((0, 0, 0.23 - i * 0.012))
            if s <= 0 or s >= 1:
                return bas
            m = _doux(min(s * 3.0, (1 - s) * 3.0, 1))
            a = -1.4 + i * 1.28 + 4.2 * s
            haut = Vector((rayon * math.cos(a), -0.06 + 0.18 * math.sin(a), 0.45 + i * 0.080 + 0.05 * math.sin(a * 2)))
            return bas.lerp(haut, m) + Vector((0, 0, 0.18 * math.sin(math.pi * m) * (1 - m)))

        def cap(u, pos=pos):
            v = pos(u + 0.01) - pos(u - 0.01)
            if v.length < 1e-4:
                return Euler((0, 0, 0))
            # on garde l'oiseau de trois quarts pour qu'on voie ses ailes
            return Euler((0.55, -0.4 * math.atan2(v.z, math.hypot(v.x, v.y)), math.atan2(v.y, v.x)))
        _anim(V, n, pos)
        _anim(V, n, cap, 'rotation_euler')
        _taille(V, n, lambda u, t=t: _cles(t(u), ((0, 0), (0.10, 1.25), (0.90, 1.25), (1, 0))))
        for A, s in ailes:
            _anim(A, n, lambda u, s=s, i=i: Euler((s * (0.25 + 0.75 * math.sin(TAU * 5 * u + i * 1.7)), 0, 0)), 'rotation_euler')
    for k, E in enumerate(d['pile']):
        p0, r0 = E.location.copy(), E.rotation_euler.copy()
        if k >= 5:      # les lettres du dessus se soulèvent et frémissent
            lev = lambda u, k=k: _cloche(u, 0.14, 0.90) ** 0.6 * (k - 4) * 0.045
            _anim(E, n, lambda u, p0=p0, lev=lev, k=k: p0 + Vector((0.03 * math.sin(TAU * u * 2 + k), 0, lev(u))))
            _anim(E, n, lambda u, r0=r0, k=k: Euler((0.10 * math.sin(TAU * u * 3 + k) * _cloche(u, 0.14, 0.9), 0, r0.z + 0.5 * math.sin(k * 2.1) * _cloche(u, 0.14, 0.90))), 'rotation_euler')
    _monte(d['plume'], n, random.Random(3), 0.45, 0.14, 0.95, 0.08)


# ---------------------------------------------------------------- 5. la boussole qui montre la porte

def boussole():
    R = O._racine('boussole')
    bois = M.bois('acajou', 'x')
    or_ = M.metal('vieilor', 0.20)
    laiton = M.metal('laiton')
    email = _m('email_b', (0.58, 0.42, 0.20), 0.2, 0, Coat_Weight=1.0, Emission_Color=(1.0, 0.65, 0.3, 1), Emission_Strength=0.05)
    rouge = _m('rose_r', (0.40, 0.006, 0.008), 0.15, 0.2, Coat_Weight=1.0)
    bleu = _m('rose_b', (0.004, 0.030, 0.17), 0.15, 0.2, Coat_Weight=1.0)
    encre = _m('encre_b', (0.01, 0.006, 0.003), 0.4)
    # le coffret
    for x, y, lx, ly in ((0, -0.37, 0.80, 0.06), (0, 0.37, 0.80, 0.06), (-0.37, 0, 0.06, 0.68), (0.37, 0, 0.06, 0.68)):
        O._boite(R, bois, (lx, ly, 0.22), (x, y, 0.11), 0.018, 3)
    O._boite(R, bois, (0.76, 0.76, 0.04), (0, 0, 0.02), 0.01)
    for sx in (-1, 1):
        for sy in (-1, 1):
            O._boite(R, laiton, (0.09, 0.09, 0.05), (sx * 0.365, sy * 0.365, 0.205), 0.012)
            O._sphere(R, or_, 0.016, (sx * 0.365, sy * 0.365, 0.235), 10, 8)
            O._sphere(R, or_, 0.045, (sx * 0.34, sy * 0.34, 0.0), 14, 10)
    O._tube(R, laiton, [(-0.34, -0.402, 0.11), (0.34, -0.402, 0.11)], 0.006, 2, 8)
    for s in (-1, 1):
        O._tube(R, or_, [(x, -0.405, z) for x, z in _spirale((s * 0.14, 0.11), 0.06, 0 if s < 0 else math.pi, -s, 1.4, 26)], [0.009, 0.003], 40, 8)
    # le cadran
    z = 0.235
    O._anneau(R, laiton, 0.335, 0.075, 0.035, (0, 0, z - 0.02), seg=96)
    O._anneau(R, or_, 0.345, 0.030, 0.030, (0, 0, z + 0.022), seg=96)
    O._tour(R, email, [(0.325, z - 0.03), (0.001, z - 0.03)], 96, fond=False)
    zc = z - 0.026
    for i in range(72):
        a = TAU * i / 72
        r0 = 0.285 if i % 9 else 0.262
        O._tube(R, encre, [(r0 * math.cos(a), r0 * math.sin(a), zc), (0.305 * math.cos(a), 0.305 * math.sin(a), zc)], 0.0025 if i % 9 else 0.004, 2, 4)
    for rr in (0.308, 0.255, 0.075):
        O._anneau(R, laiton, rr, 0.004, 0.006, (0, 0, zc), seg=96)

    def pointe(a, lg, la, dz):
        c, s = math.cos(a), math.sin(a)
        n = Vector((-s, c, 0))
        d = Vector((c, s, 0))
        base = Vector((0, 0, zc + dz))
        for k, m in ((1, rouge if abs(s) > 0.5 else bleu), (-1, or_)):
            O._maille('rose', [base + d * lg, base + d * la + n * k * la, base + Vector((0, 0, 0.012))], [(0, 1, 2)], m, R, lisse=False, recalc=False)
    for k in range(8):
        pointe(TAU * k / 8 + math.pi / 8, 0.17, 0.040, 0.001)
    for k in range(4):
        pointe(TAU * k / 4 + math.pi / 4, 0.215, 0.055, 0.003)
    for k in range(4):
        pointe(TAU * k / 4 + math.pi / 2, 0.255, 0.065, 0.005)
    # l'aiguille
    A = _vide(R, (0, 0, z + 0.012))
    aim_r = _m('aiguille_r', (0.75, 0.012, 0.008), 0.12, 0.6, Emission_Color=(1.0, 0.03, 0.01, 1), Emission_Strength=0.5)
    acier = _m('aiguille_b', (0.05, 0.10, 0.28), 0.12, 1.0)
    for sens, m in ((1, aim_r), (-1, acier)):
        v = [(sens * 0.28, 0, 0.005), (sens * 0.04, 0.042, 0.005), (0, 0, 0.026), (sens * 0.04, -0.042, 0.005), (sens * 0.02, 0, -0.004)]
        O._maille('aiguille', v, [(0, 1, 2), (0, 2, 3), (0, 4, 1), (0, 3, 4), (1, 4, 2), (3, 2, 4)], m, A, lisse=False)
    O._sphere(A, or_, 0.030, (0, 0, 0.024), 18, 12, (1, 1, 0.7))
    # le couvercle dressé derrière, avec sa petite porte
    K = _vide(R, (0, 0.40, 0.22), (-0.10, 0, 0))
    contour = [(-0.40, 0.0), (0.40, 0.0), (0.40, 0.50)] + [(0.40 * math.cos(math.pi * i / 24), 0.50 + 0.22 * math.sin(math.pi * i / 24)) for i in range(25)] + [(-0.40, 0.50)]
    _extrude(K, bois, contour, 0.05, 'couvercle', 0.014)
    O._tube(K, or_, [(x * 0.92, -0.03, 0.03 + zz * 0.93) for x, zz in contour + contour[:1]], 0.012, 200, 8)
    nuit = _lueur('porte_nuit', (0.02, 0.01, 0.05), 1.0)
    porte_c = [(-0.125, 0.0), (0.125, 0.0)] + [(0.125 * math.cos(math.pi * i / 20), 0.30 + 0.125 * math.sin(math.pi * i / 20)) for i in range(21)]
    chaud = _m('derriere', (0, 0, 0), 0.6, 0, Emission_Strength=0.75, Specular_IOR_Level=0.0)
    nt = chaud.node_tree
    tc = nt.nodes.new('ShaderNodeTexCoord')
    gr = nt.nodes.new('ShaderNodeTexGradient')
    gr.gradient_type = 'SPHERICAL'
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Location'].default_value = (0, 0, -0.55)
    mp.inputs['Scale'].default_value = (4.0, 4.0, 3.0)
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
    nt.links.new(mp.outputs['Vector'], gr.inputs['Vector'])
    rp = nt.nodes.new('ShaderNodeValToRGB')
    el = rp.color_ramp.elements
    el.new(0.5)
    for e, (p, c) in zip(el, ((0.0, (0.07, 0.01, 0.16)), (0.35, (0.85, 0.07, 0.02)), (0.9, (1.0, 0.40, 0.01)))):
        e.position, e.color = p, (*c, 1)
    nt.links.new(gr.outputs['Fac'], rp.inputs['Fac'])
    nt.links.new(rp.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Emission Color'])
    _extrude(K, chaud, porte_c, 0.004, 'passage', 0.0, (0, -0.027, 0.17))
    O._tube(K, or_, [(x, -0.038, 0.17 + zz) for x, zz in porte_c + porte_c[:1]], 0.016, 120, 10)
    V = _vide(K, (-0.125, -0.040, 0.17))
    vantail = _m('vantail', (0.012, 0.10, 0.085), 0.25, 0, Coat_Weight=0.8)
    _extrude(V, vantail, [(x + 0.125, zz) for x, zz in porte_c], 0.016, 'vantail', 0.004)
    for zz in (0.06, 0.22):
        O._tube(V, laiton, [(0.01, -0.012, zz), (0.17, -0.012, zz)], 0.008, 2, 8)
    O._sphere(V, or_, 0.018, (0.205, -0.018, 0.18), 12, 8)
    eclats = _grains(R, _lueur('magie_b', (1.0, 0.55, 0.06), 6), random.Random(8), 44, 0.008, ((-0.10, 0.10), (0.30, 0.34), (0.45, 0.70)))
    feu = _lampe(R, (0, 0.28, 0.55), 1.0, (1.0, 0.5, 0.1), 0.05)
    _D[R.name] = dict(A=A, V=V, eclats=eclats, feu=feu)
    return R


def boussole_action(R, n):
    d = _D[R.name]
    # tourne, tourne... ralentit, dépasse, revient, se fige vers la porte : la porte s'ouvre
    def angle(u):
        but = math.pi / 2
        if u < 0.40:
            t = u / 0.40
            return but - TAU * 2 * (1 - t) ** 2
        if u < 0.80:
            t = u - 0.40
            return but + 0.55 * math.exp(-t * 11) * math.sin(t * 42)
        return but - TAU * 2 * _phase(u, 0.82, 1.0) + TAU * 2 * _phase(u, 0.82, 1.0) - 0.0 + TAU * _phase(u, 0.82, 1.0) ** 2 * 0
    _anim(d['A'], n, lambda u: Euler((0, 0, angle(u) if u < 0.80 else math.pi / 2 - TAU * 2 * _phase(u, 0.80, 1.0) ** 2)), 'rotation_euler')
    ouvre = lambda u: _cles(u, ((0.46, 0), (0.62, 1), (0.84, 1), (0.96, 0)))
    _anim(d['V'], n, lambda u: Euler((0, 0, -2.0 * ouvre(u))), 'rotation_euler')
    _energie(d['feu'], n, lambda u: 0.4 + 2.2 * ouvre(u))
    for i, o in enumerate(d['eclats']):
        p0, a = o.location.copy(), i * 2.4
        s = lambda u, i=i: (u - 0.52 - (i % 11) * 0.018) / 0.22
        _anim(o, n, lambda u, p0=p0, a=a, s=s: p0 + Vector((0.22 * math.cos(a) * max(0, s(u)), -0.45 * max(0, s(u)), 0.20 * math.sin(a * 1.7) * max(0, s(u)))))
        _taille(o, n, lambda u, s=s: math.sin(math.pi * s(u)) if 0 < s(u) < 1 else 1e-3)


# ---------------------------------------------------------------- 6. la Voie lactée en coffret

def voie_lactee():
    R = O._racine('voie-lactee')
    g = random.Random(77)
    bleu = _m('coffret_b', (0.004, 0.018, 0.085), 0.18, 0.2, Coat_Weight=1.0)
    or_ = M.metal('vieilor', 0.20)
    velours = _m('velours_n', (0.012, 0.004, 0.05), 0.8, 0, Sheen_Weight=0.8, Sheen_Tint=(0.4, 0.3, 1.0, 1))
    for x, y, lx, ly in ((0, -0.23, 0.76, 0.04), (0, 0.23, 0.76, 0.04), (-0.36, 0, 0.04, 0.44), (0.36, 0, 0.04, 0.44)):
        O._boite(R, bleu, (lx, ly, 0.26), (x, y, 0.17), 0.012)
        O._boite(R, or_, (lx + 0.012, ly + 0.012, 0.028), (x, y, 0.30), 0.007)
        O._boite(R, or_, (lx + 0.012, ly + 0.012, 0.028), (x, y, 0.05), 0.007)
    O._boite(R, velours, (0.72, 0.44, 0.03), (0, 0, 0.06), 0.006)
    for sx in (-1, 1):
        O._tube(R, or_, [(x, -0.258, z) for x, z in _spirale((sx * 0.19, 0.175), 0.085, 0 if sx < 0 else math.pi, -sx, 1.6, 34)], [0.011, 0.003], 60, 8)
        for sy in (-1, 1):
            O._sphere(R, or_, 0.040, (sx * 0.34, sy * 0.21, 0.025), 14, 10)
    for k in range(3):
        a = k * math.pi / 3
        O._tube(R, or_, [(-0.06 * math.cos(a), -0.262, 0.175 - 0.06 * math.sin(a)), (0.06 * math.cos(a), -0.262, 0.175 + 0.06 * math.sin(a))], [0.001, 0.009, 0.001], 8, 6)
    K = _vide(R, (0, 0.245, 0.31), (-0.22, 0, 0))
    O._boite(K, bleu, (0.76, 0.045, 0.48), (0, 0, 0.24), 0.018)
    O._tube(K, or_, [(-0.35, -0.027, 0.03), (0.35, -0.027, 0.03), (0.35, -0.027, 0.45), (-0.35, -0.027, 0.45), (-0.35, -0.027, 0.03)], 0.011, 2, 8)
    carte = _lueur('ciel_peint', (0.25, 0.55, 1.0), 1.8)
    for i in range(46):
        O._sphere(K, carte, g.uniform(0.003, 0.009), (g.uniform(-0.31, 0.31), -0.026, g.uniform(0.06, 0.42)), 6, 4)

    def ruban(s, t):
        """Le fleuve : une spirale qui s'élargit en montant."""
        a = s * TAU * 1.75 - TAU * t / 1.0 * 0.0
        r = 0.08 + 0.36 * s ** 0.8
        return Vector((r * math.cos(a - 1.4), r * math.sin(a - 1.4) * 0.55, 0.16 + 1.12 * s ** 1.05))
    couleurs = (((0.05, 0.55, 1.0), 2.4), ((0.10, 0.95, 0.80), 2.0), ((0.45, 0.12, 1.0), 2.8), ((1.0, 0.55, 0.06), 3.0), ((1.0, 0.18, 0.45), 2.2))
    mats = [_lueur('astre%d' % i, c, f) for i, (c, f) in enumerate(couleurs)]
    astres = []
    for i in range(700):
        k = g.choices(range(5), (34, 24, 20, 14, 8))[0]
        grosse = g.random() < 0.035
        r = g.uniform(0.016, 0.028) if grosse else g.uniform(0.0035, 0.0095)
        if grosse:
            o = _etoile(R, mats[k], r * 2.1, 4, 0.004)
        else:
            o = O._sphere(R, mats[k], r, (0, 0, 0), 6, 4)
        astres.append((o, i / 700, g.gauss(0, 0.040), g.gauss(0, 0.032), g.uniform(0, TAU)))
    # une barque de papier qui navigue dessus
    B = _vide(R)
    pap = _m('barque', (0.55, 0.24, 0.06), 0.7, 0, Emission_Color=(1.0, 0.30, 0.04, 1), Emission_Strength=0.025)
    v = [(-0.16, 0, 0.035), (0.16, 0, 0.035), (0.07, -0.045, -0.035), (-0.07, -0.045, -0.035), (0.07, 0.045, -0.035), (-0.07, 0.045, -0.035)]
    O._maille('coque_p', v, [(0, 1, 2, 3), (1, 0, 5, 4), (3, 2, 4, 5), (1, 4, 2), (0, 3, 5)], pap, B, lisse=False)
    O._maille('voile_p', [(-0.06, 0, 0.035), (0.06, 0, 0.035), (0.005, 0, 0.165)], [(0, 1, 2)], pap, B, lisse=False, recalc=False)
    O._sphere(B, _lueur('lanterne_p', (1.0, 0.42, 0.03), 7), 0.016, (0.125, -0.02, 0.06), 10, 8)
    feu = _lampe(R, (0, -0.05, 0.35), 5.0, (0.25, 0.5, 1.0), 0.15)
    _D[R.name] = dict(astres=astres, ruban=ruban, B=B, K=K, feu=feu)
    return R


def voie_lactee_action(R, n):
    d = _D[R.name]
    ruban = d['ruban']
    sorti = lambda u: _cles(u, ((0.0, 0.18), (0.38, 1.0), (0.76, 1.0), (1.0, 0.18)))
    for o, s0, dx, dz, ph in d['astres']:
        def pos(u, s0=s0, dx=dx, dz=dz, ph=ph):
            s = (s0 + u * 0.25) % 1.0
            p = ruban(s * sorti(u), u)
            e = 0.35 + 0.9 * s
            return p + Vector((dx * e, dx * 0.5 * math.sin(ph) * e, dz * e + 0.008 * math.sin(TAU * 2 * u + ph)))
        _anim(o, n, pos)
        _taille(o, n, lambda u, s0=s0, ph=ph: min(1.0, 8 * (1 - (s0 + u * 0.25) % 1.0)) * (0.75 + 0.45 * math.sin(TAU * 3 * u + ph)))
    s = lambda u: _cles(u, ((0.0, 0.10), (0.42, 0.28), (0.72, 0.72), (1.0, 0.10)))
    _anim(d['B'], n, lambda u: ruban(s(u), u) + Vector((0, -0.07, 0.07 + 0.012 * math.sin(TAU * 3 * u))))
    _anim(d['B'], n, lambda u: Euler((0, -0.25 * math.cos(s(u) * TAU * 1.75 - 1.4), 0.25 * math.sin(TAU * u))), 'rotation_euler')
    _taille(d['B'], n, lambda u: 1.15)
    _energie(d['feu'], n, lambda u: 2 + 6 * sorti(u))


# ---------------------------------------------------------------- 7. le casque d'aviateur

def casque():
    R = O._racine('casque')
    cuir = M.uni('cuir_av', (0.23, 0.075, 0.020), 0.42, 0, 0.9, 75, Coat_Weight=0.25)
    fonce = M.uni('cuir_av2', (0.085, 0.028, 0.010), 0.45, 0, 0.7, 90)
    mouton = M.uni('mouton', (0.70, 0.52, 0.28), 0.95, 0, 1.4, 38, Sheen_Weight=0.8)
    laiton = M.metal('vieilor', 0.18)
    bois = M.bois('noyer', 'x')
    fil = _m('couture', (0.75, 0.52, 0.22), 0.6)
    O._tour(R, bois, [(0.24, 0), (0.25, 0.035), (0.18, 0.065), (0.06, 0.09), (0.035, 0.18), (0.055, 0.22), (0.032, 0.30), (0.08, 0.34), (0.001, 0.35)], 48)
    C = Vector((0, 0, 0.66))

    def calotte(u, v, dr=0.0):
        a = TAU * u
        # v : 0 sommet .. 1 bord ; le devant dégage le visage
        devant = max(0.0, -math.sin(a)) ** 3
        cote = abs(math.cos(a)) ** 4
        e = math.pi / 2 - v * (math.pi / 2 + 0.38 - 0.66 * devant + 0.70 * cote)
        r = 0.275 + dr
        return C + Vector((r * math.cos(e) * math.cos(a), r * 0.98 * math.cos(e) * math.sin(a), r * 1.02 * math.sin(e)))
    _grille(R, cuir, 96, 36, lambda u, v: calotte(u, v), nom='calotte', epais=0.018)
    O._tube(R, mouton, [calotte(i / 96, 1.0, 0.004) for i in range(97)], 0.030, 190, 10, 'fourrure')
    for u0 in (0.0, 0.25, 0.5, 0.75, 0.125, 0.375):
        pts = [calotte(u0, v / 20, 0.014) for v in range(0, 20)]
        O._tube(R, fonce, pts, 0.008, 40, 8, 'couture_b')
        for i in range(2, 38, 2):
            p = calotte(u0 + 0.012, i / 40, 0.013)
            O._sphere(R, fil, 0.0045, p, 6, 4)
    for s in (-1, 1):
        a = C + Vector((s * 0.262, -0.01, -0.12))
        O._sphere(R, fonce, 0.085, a, 24, 16, (0.42, 0.9, 1.15))
        O._anneau(R, laiton, 0.045, 0.016, 0.014, a + Vector((s * 0.034, 0, 0)), (0, math.pi / 2, 0), 32)
        O._sphere(R, laiton, 0.018, a + Vector((s * 0.038, 0, 0)), 12, 8)
        O._tube(R, fonce, [a + Vector((0, 0, -0.07)), a + Vector((-s * 0.03, -0.07, -0.19)), a + Vector((-s * 0.13, -0.12, -0.23))], 0.022, 24, 8, aplati=0.35)
    O._anneau(R, laiton, 0.030, 0.014, 0.010, (-0.13, -0.135, 0.31), (math.pi / 2, 0, 0.3), 24)
    # la tête de bois, devant, sous le casque
    O._sphere(R, M.bois('miel', 'z'), 0.215, C + Vector((0, -0.01, -0.05)), 40, 28, (0.94, 0.96, 1.10))
    # les lunettes, relevées sur le front
    verre = _m('verre_l', (0.02, 0.22, 0.30), 0.02, 0.6, Coat_Weight=1.0, Emission_Color=(0.02, 0.22, 0.35, 1), Emission_Strength=0.25)
    L_ = _vide(R, C)
    for s in (-1, 1):
        P = _vide(L_, (s * 0.100, -0.272, 0.105), (-0.38, 0, s * 0.30))
        O._tour(P, laiton, [(0.092, 0), (0.094, 0.026), (0.080, 0.044), (0.068, 0.040), (0.066, 0.02)], 48, rot=(math.pi / 2, 0, 0), fond=False)
        O._sphere(P, verre, 0.068, (0, -0.022, 0), 32, 18, (1, 0.40, 1))
        O._sphere(P, _lueur('reflet_l', (0.4, 0.75, 1.0), 1.6), 0.010, (-0.025, -0.050, 0.028), 8, 6, (1.4, 0.3, 0.7))
        O._tour(P, mouton, [(0.096, -0.004), (0.104, 0.008), (0.090, 0.016)], 40, rot=(math.pi / 2, 0, 0), fond=False)
        for k in range(6):
            a = TAU * k / 6
            O._sphere(P, laiton, 0.008, (0.086 * math.cos(a), -0.035, 0.086 * math.sin(a)), 8, 6)
    O._tube(L_, laiton, [(-0.028, -0.295, 0.115), (0, -0.305, 0.135), (0.028, -0.295, 0.115)], 0.010, 16, 8)
    for s in (-1, 1):
        O._tube(L_, fonce, [(s * 0.17, -0.245, 0.11), (s * 0.275, -0.11, 0.09), (s * 0.282, 0.06, 0.05), (s * 0.20, 0.205, 0.02)], 0.028, 40, 8, aplati=0.3)
    # l'écharpe qui claque au vent
    rouge = _m('soie', (0.50, 0.008, 0.012), 0.42, 0, Sheen_Weight=0.8, Sheen_Tint=(1, 0.35, 0.3, 1))
    creme = _m('soie_c', (0.75, 0.55, 0.25), 0.45, 0, Sheen_Weight=0.5)
    noeud = O._anneau(R, rouge, 0.075, 0.075, 0.045, (0, 0, 0.335), seg=40)

    def echarpe(a, b, t, v0, v1):
        v = v0 + (v1 - v0) * b
        x = 0.05 + 0.52 * a
        z = 0.345 - 0.10 * a + a * 0.13 * math.sin(a * 8 - TAU * 3 * t) + (v - 0.5) * (0.13 + 0.05 * a)
        y = -0.07 + a * 0.08 * math.cos(a * 7 - TAU * 3 * t) + a * 0.03 * math.sin(v * 5)
        return Vector((x, y, z))
    bandes = []
    for v0, v1, m in ((0.0, 0.24, rouge), (0.24, 0.36, creme), (0.36, 1.0, rouge)):
        o = _grille(R, m, 36, 4, lambda a, b: echarpe(a, b, 0, v0, v1), nom='echarpe', epais=0.004)
        bandes.append((o, v0, v1))
    # le petit biplan rouge
    P = _vide(R)
    rouge2 = _m('avion_r', (0.60, 0.01, 0.008), 0.18, 0.1, Coat_Weight=1.0, Emission_Color=(1, 0.02, 0.0, 1), Emission_Strength=0.08)
    O._sphere(P, rouge2, 0.040, (0.005, 0, 0), 24, 16, (2.5, 0.85, 0.95))
    O._sphere(P, laiton, 0.030, (0.095, 0, 0), 20, 14, (0.8, 1.05, 1.05))
    for z in (-0.022, 0.062):
        _extrude(P, rouge2, [(0.055 * math.cos(TAU * i / 32), 0.175 * math.sin(TAU * i / 32)) for i in range(32)], 0.009, 'aile', 0.003, (0.025, 0, z), (math.pi / 2, 0, 0))
        for s in (-1, 1):
            O._anneau(P, creme, 0.022, 0.003, 0.012, (0.025, s * 0.11, z + 0.006), seg=24)
    for s in (-1, 1):
        O._tube(P, laiton, [(0.045, s * 0.12, -0.02), (0.045, s * 0.12, 0.062)], 0.005, 2, 6)
        O._tube(P, laiton, [(0.035, s * 0.028, -0.03), (0.035, s * 0.055, -0.075)], 0.005, 2, 6)
        O._sphere(P, fonce, 0.020, (0.035, s * 0.058, -0.078), 12, 8, (1, 0.5, 1))
    _extrude(P, rouge2, [(-0.075, 0), (-0.11, 0.065), (-0.135, 0.060), (-0.125, 0)], 0.008, 'derive', 0.002)
    _extrude(P, rouge2, [(0.030 * math.cos(TAU * i / 20), 0.075 * math.sin(TAU * i / 20)) for i in range(20)], 0.006, 'empennage', 0.002, (-0.11, 0, 0), (math.pi / 2, 0, 0))
    O._sphere(P, M.bois('miel', 'z'), 0.018, (-0.02, 0, 0.045), 12, 8)
    H = _vide(P, (0.122, 0, 0))
    for a in (0, math.pi / 2):
        o = _vide(H, rot=(a, 0, 0))
        O._sphere(o, creme, 0.062, (0, 0, 0), 16, 10, (0.06, 0.13, 1.0))
    O._sphere(H, laiton, 0.012, (0.005, 0, 0), 10, 8, (1.5, 1, 1))
    sillage = _grains(R, _lueur('sillage', (0.30, 0.70, 1.0), 2.5), random.Random(3), 34, 0.010, ((0, 0), (0, 0), (0, 0)))
    _D[R.name] = dict(L=L_, bandes=bandes, echarpe=echarpe, P=P, H=H, sillage=sillage, C=C)
    return R


def casque_action(R, n):
    d = _D[R.name]
    for o, v0, v1 in d['bandes']:
        _formes(o, n, lambda i: [d['echarpe'](a / 36, b / 4, i / n, v0, v1) for b in range(5) for a in range(37)])
    C = d['C']

    def vol(u):
        a = TAU * u - 1.9
        return C + Vector((0.50 * math.cos(a), 0.44 * math.sin(a), 0.16 + 0.22 * math.sin(a + 0.8) + 0.05 * math.sin(TAU * 2 * u)))

    def cap(u):
        v = vol(u + 0.01) - vol(u - 0.01)
        looping = TAU * _phase(u, 0.62, 0.80)
        return Euler((0.35 + looping, -math.atan2(v.z, math.hypot(v.x, v.y)), math.atan2(v.y, v.x)))
    _anim(d['P'], n, vol)
    _anim(d['P'], n, cap, 'rotation_euler')
    _taille(d['P'], n, lambda u: 1.25)
    _anim(d['H'], n, lambda u: Euler((u * TAU * 7.3, 0, 0)), 'rotation_euler')
    # quand l'avion frôle le front, les lunettes sursautent et retombent sur le nez
    tombe = lambda u: _cles(u, ((0.22, 0), (0.36, 1), (0.74, 1), (0.88, 0)))
    _anim(d['L'], n, lambda u: Euler((0.42 * tombe(u) - 0.06 * _cloche(u, 0.34, 0.46), 0, 0)), 'rotation_euler')
    for i, o in enumerate(d['sillage']):
        _anim(o, n, lambda u, i=i: vol(u - 0.008 * (i + 3)) + Vector((0, 0, 0.012 * math.sin(i * 2.4))))
        _taille(o, n, lambda u, i=i: max(0.05, 1 - i / 36))


# ---------------------------------------------------------------- 8. la malle et sa lampe

def lampe_malle():
    R = O._racine('lampe-malle')
    g = random.Random(51)
    toile = M.uni('toile_m', (0.018, 0.085, 0.085), 0.65, 0, 0.5, 220)
    cuir = M.uni('cuir_m', (0.23, 0.07, 0.018), 0.4, 0, 0.6, 80)
    laiton = M.metal('vieilor', 0.24)
    doublure = M.uni('doubl_m', (0.16, 0.012, 0.028), 0.75, 0, 0.5, 200)
    W, D, H = 0.94, 0.50, 0.34
    for x, y, lx, ly in ((0, -D / 2, W, 0.035), (0, D / 2, W, 0.035), (-W / 2, 0, 0.035, D), (W / 2, 0, 0.035, D)):
        O._boite(R, toile, (lx, ly, H), (x, y, H / 2), 0.012)
        O._boite(R, cuir, (lx + 0.014, ly + 0.014, 0.040), (x, y, H), 0.012)
        O._boite(R, cuir, (lx + 0.014, ly + 0.014, 0.045), (x, y, 0.022), 0.012)
    O._boite(R, doublure, (W - 0.04, D - 0.04, 0.03), (0, 0, 0.06), 0.006)
    for sx in (-1, 1):
        for sy in (-1, 1):
            O._boite(R, laiton, (0.07, 0.07, 0.07), (sx * (W / 2 - 0.015), sy * (D / 2 - 0.015), 0.035), 0.018)
            O._boite(R, laiton, (0.06, 0.06, 0.05), (sx * (W / 2 - 0.012), sy * (D / 2 - 0.012), H), 0.014)
        x = sx * 0.28
        O._boite(R, cuir, (0.065, 0.016, H + 0.02), (x, -D / 2 - 0.022, H / 2), 0.005)
        O._boite(R, laiton, (0.085, 0.016, 0.075), (x, -D / 2 - 0.032, H - 0.09), 0.008)
        O._sphere(R, laiton, 0.012, (x, -D / 2 - 0.045, H - 0.09), 10, 8)
    K = _vide(R, (0, D / 2 + 0.01, H + 0.02), (-0.22, 0, 0))
    O._boite(K, toile, (W, 0.07, 0.52), (0, 0.01, 0.26), 0.022)
    O._boite(K, doublure, (W - 0.10, 0.012, 0.44), (0, -0.030, 0.26), 0.006)
    for x in (-W / 2 + 0.012, W / 2 - 0.012):
        O._boite(K, cuir, (0.045, 0.09, 0.53), (x, 0.01, 0.262), 0.012)
    O._boite(K, cuir, (W + 0.012, 0.09, 0.045), (0, 0.01, 0.52), 0.012)
    # étiquettes de voyage, sans un mot : montagnes, soleil, voilier, ballon
    coul = [_m('etq%d' % i, c, 0.45, 0, Coat_Weight=0.4, Emission_Color=(*c, 1), Emission_Strength=0.07) for i, c in enumerate((
        (0.75, 0.48, 0.16), (0.65, 0.03, 0.02), (0.02, 0.20, 0.45), (0.04, 0.30, 0.10), (0.90, 0.28, 0.01)))]

    def etiquette(par, x, z, y, forme, motif, ang=0.0, ech=1.0):
        E = _vide(par, (x, y, z), (0, ang, 0))
        E.scale = (ech, 1, ech)
        if forme == 0:
            c = [(0.085 * math.cos(TAU * i / 28), 0.062 * math.sin(TAU * i / 28)) for i in range(28)]
        elif forme == 1:
            c = [(-0.085, -0.055), (0.085, -0.055), (0.085, 0.055), (-0.085, 0.055)]
        else:
            c = [(0.09 * math.cos(TAU * i / 6), 0.075 * math.sin(TAU * i / 6)) for i in range(6)]
        _extrude(E, coul[0], c, 0.004, 'etq', 0.002)
        O._tube(E, coul[motif % 4 + 1], [(a * 0.86, -0.005, b * 0.86) for a, b in c + c[:1]], 0.004, 2 * len(c), 6)

        def pl(mat, pts, dy):
            _extrude(E, mat, pts, 0.003, 'motif', 0.0, (0, dy, 0))
        if motif == 0:
            pl(coul[2], [(-0.065, -0.035), (-0.018, 0.028), (0.008, -0.006), (0.030, 0.018), (0.066, -0.035)], -0.006)
            pl(coul[4], [(0.032 + 0.016 * math.cos(TAU * i / 14), 0.032 + 0.016 * math.sin(TAU * i / 14)) for i in range(14)], -0.008)
        elif motif == 1:
            pl(coul[1], [(-0.005, -0.012), (-0.005, 0.040), (-0.045, -0.012)], -0.006)
            pl(coul[3], [(0.006, -0.012), (0.006, 0.028), (0.038, -0.012)], -0.006)
            pl(coul[2], [(-0.060, -0.020), (0.060, -0.020), (0.038, -0.038), (-0.038, -0.038)], -0.006)
        elif motif == 2:
            pl(coul[1], [(0.030 * math.cos(TAU * i / 18), 0.014 + 0.032 * math.sin(TAU * i / 18)) for i in range(18)], -0.006)
            pl(coul[3], [(-0.012, -0.042), (0.012, -0.042), (0.010, -0.026), (-0.010, -0.026)], -0.006)
        else:
            pl(coul[3], [(0.0, 0.045), (0.025, 0.005), (0.012, 0.008), (0.040, -0.035), (-0.040, -0.035), (-0.012, 0.008), (-0.025, 0.005)], -0.006)
    for x, z, f, m, a, e in ((-0.34, 0.37, 0, 0, -0.25, 1.25), (-0.33, 0.14, 1, 1, 0.18, 1.1), (0.34, 0.36, 2, 2, 0.20, 1.2), (0.33, 0.13, 0, 3, -0.15, 1.15)):
        etiquette(K, x, z, -0.040, f, m, a, e)
    for x, z, f, m, a, e in ((-0.11, 0.16, 2, 1, -0.2, 1.2), (0.11, 0.15, 1, 0, 0.14, 1.15), (-0.40, 0.17, 0, 2, 0.3, 0.8), (0.41, 0.19, 1, 3, -0.3, 0.8)):
        etiquette(R, x, z, -D / 2 - 0.022, f, m, a, e)
    # la lampe, qui se déplie et monte hors de la malle
    L_ = _vide(R, (0, 0.02, 0.10))
    O._tour(L_, laiton, [(0.11, 0), (0.115, 0.025), (0.035, 0.06), (0.018, 0.14), (0.040, 0.18), (0.014, 0.24), (0.012, 0.44), (0.028, 0.47), (0.001, 0.48)], 32)
    abat = _vide(L_, (0, 0, 0.47))
    verres = []
    for i, c in enumerate(((1.0, 0.30, 0.01), (0.90, 0.03, 0.04), (1.0, 0.55, 0.02), (0.02, 0.40, 0.55))):
        m = _m('verre_a%d' % i, tuple(x * 0.3 for x in c), 0.1, 0, Coat_Weight=0.8, Emission_Color=(*c, 1), Emission_Strength=0.7)
        verres.append(m)

    def dome(a, v, dr=0.0):
        r = 0.035 + 0.205 * math.sin(v * math.pi / 2) ** 0.9 + dr
        return Vector((r * math.cos(a), r * math.sin(a), 0.19 * math.cos(v * math.pi / 2) ** 0.8 - 0.02))
    for k in range(12):
        for j, (v0, v1) in enumerate(((0.0, 0.42), (0.42, 0.72), (0.72, 1.0))):
            _grille(abat, verres[(k + j * 1) % 3 if j < 2 else (3 if k % 2 else 2)], 6, 5,
                    lambda u, v, k=k, v0=v0, v1=v1: dome(TAU * (k + u) / 12, v0 + (v1 - v0) * v), nom='vitre', epais=0.004)
        O._tube(abat, laiton, [dome(TAU * k / 12, i / 14, 0.004) for i in range(15)], 0.006, 20, 6)
        O._sphere(abat, _lueur('perle%d' % k, (1.0, 0.45, 0.05) if k % 2 else (0.1, 0.7, 1.0), 2.5), 0.016, dome(TAU * k / 12, 1.0, 0.004) + Vector((0, 0, -0.035)), 10, 8, (1, 1, 1.5))
    for v in (0.0, 0.42, 0.72, 1.0):
        O._tube(abat, laiton, [dome(TAU * i / 48, v, 0.004) for i in range(49)], 0.007, 96, 6)
    O._tour(abat, laiton, [(0.04, 0.165), (0.018, 0.20), (0.028, 0.225), (0.001, 0.25)], 20)
    feu = _lampe(L_, (0, 0, 0.44), 10.0, (1.0, 0.55, 0.15), 0.05)
    # les souvenirs projetés : ballon, voilier, oiseau, poisson en lumière
    def silhouette(pts, col):
        V = _vide(R)
        _extrude(V, _nuance('proj%d' % len(bpy.data.materials), ((0.0, tuple(c * 0.25 for c in col)), (0.55, col), (1.0, (min(1, col[0] + 0.25), col[1] * 0.8 + 0.15, col[2]))), 'Z', -0.07, 0.08, 1.15), pts, 0.006, 'silhouette', 0.002)
        return V
    ombres = [
        silhouette([(0.062 * math.cos(a), 0.030 + 0.068 * math.sin(a)) for a in [-1.25 + (math.pi + 2.5) * i / 20 for i in range(21)]] + [(-0.014, -0.052), (-0.014, -0.080), (0.014, -0.080), (0.014, -0.052)], (1.0, 0.45, 0.03)),
        silhouette([(-0.005, -0.015), (-0.005, 0.075), (-0.062, -0.015), (-0.085, -0.028), (-0.05, -0.060), (0.05, -0.060), (0.085, -0.028), (0.052, -0.015), (0.008, 0.052), (0.008, -0.015)], (0.10, 0.75, 1.0)),
        silhouette([(-0.095, 0.045), (-0.038, 0.030), (0, 0.0), (0.038, 0.030), (0.095, 0.045), (0.050, 0.0), (0.012, -0.030), (0.0, -0.050), (-0.012, -0.030), (-0.050, 0.0)], (1.0, 0.10, 0.25)),
        silhouette([(0.075, 0.0), (0.035, 0.038), (-0.03, 0.026), (-0.080, 0.045), (-0.065, 0.0), (-0.080, -0.045), (-0.03, -0.026), (0.035, -0.038)], (0.15, 0.95, 0.35)),
        silhouette([((0.062 if i % 2 == 0 else 0.026) * math.sin(TAU * i / 10), (0.062 if i % 2 == 0 else 0.026) * math.cos(TAU * i / 10)) for i in range(10)], (1.0, 0.65, 0.05)),
    ]
    poussiere = _grains(R, _lueur('p_malle', (1.0, 0.55, 0.08), 5), g, 50, 0.006, ((-0.35, 0.35), (-0.15, 0.08), (0.35, 0.5)))
    _D[R.name] = dict(L=L_, abat=abat, feu=feu, ombres=ombres, verres=verres, poussiere=poussiere)
    return R


def lampe_malle_action(R, n):
    d = _D[R.name]
    mont = lambda u: _cles(u, ((0.04, 0), (0.24, 1.08), (0.30, 1.0), (0.84, 1), (0.97, 0)))
    _anim(d['L'], n, lambda u: Vector((0, 0.02, -0.17 + 0.44 * mont(u))))
    _anim(d['abat'], n, lambda u: Euler((0, 0.07 * math.sin(TAU * 3 * u) * mont(u), TAU / 12 * 6 * _doux(u))), 'rotation_euler')
    _energie(d['feu'], n, lambda u: 1 + 14 * mont(u))
    for m in d['verres']:
        _lum(m, n, lambda u: 0.12 + 0.52 * mont(u))
    for i, V in enumerate(d['ombres']):
        dep = 0.22 + i * 0.03
        s = lambda u, dep=dep: max(0.0, min(1.0, (u - dep) / (0.92 - dep)))

        def ou(u, i=i, s=s):
            a = TAU * i / 5 + 2.6 * s(u)
            m = _doux(min(1.0, s(u) * 2.6))
            return Vector((0.60 * math.cos(a) * m, -0.20 + 0.14 * math.sin(a), 0.62 + (0.24 + 0.36 * math.sin(a)) * m + 0.10 * (i % 2)))
        _anim(V, n, ou)
        _anim(V, n, lambda u, i=i: Euler((0, 0.25 * math.sin(TAU * 2 * u + i), 0)), 'rotation_euler')
        _taille(V, n, lambda u, s=s: 1.35 * min(1.0, s(u) * 5, (1 - s(u)) * 6))
    _monte(d['poussiere'], n, random.Random(6), 0.60, 0.15, 0.95, 0.06)


# ---------------------------------------------------------------- catalogue

MERVEILLES = {}


def _m_(ident, faire, action, etiquette, famille, son, effet, lieu, **k):
    d = dict(etiquette=etiquette, famille=famille, faire=faire, action=action, images=32, cadence=11,
             boucle='boucle', son=son, effet=effet, lieu=lieu)
    d.update(k)
    MERVEILLES[ident] = d


_m_('livre-rouge', livre_rouge, livre_rouge_action, 'Tu tires le livre rouge… clac !', 'livres', 'clac, puis un grincement de gonds',
    'lumière dorée et deux yeux', 'la bibliothèque étroite', az=16, el=8, pose=0.66, marge=1.03)
_m_('astrolabe', astrolabe, astrolabe_action, 'Un astrolabe qui cherche une étoile.', 'voyages', 'cliquetis d\'engrenages, puis un tintement',
    'étoile filante et constellation', 'rayonnages de la mezzanine', az=8, el=8, pose=0.80, marge=1.03)
_m_('coquillages', coquillages, coquillages_action, 'Des coquillages : on entend la mer. Trop bien.', 'voyages', 'ressac, puis un souffle de baleine',
    'la mer déborde, une baleine minuscule', 'malle aux souvenirs du grenier', az=6, el=16, pose=0.50, marge=1.04)
_m_('lettres', lettres, lettres_action, 'Des lettres attachées d\'une ficelle.', 'livres', 'froissement de papier, battements d\'ailes',
    'les lettres s\'envolent en oiseaux', 'malle aux souvenirs du grenier', az=8, el=20, pose=0.55, marge=1.03)
_m_('boussole', boussole, boussole_action, 'La boussole tourne, tourne… et se fige.', 'voyages', 'aiguille qui ferraille, puis un grincement de porte',
    'une petite porte s\'ouvre, éclats dorés', 'malle aux souvenirs du grenier', az=12, el=30, pose=0.68, marge=1.03)
_m_('voie-lactee', voie_lactee, voie_lactee_action, 'La Voie lactée.', 'voyages', 'nappe de carillons',
    'fleuve d\'étoiles et barque de papier', 'lucarne du grenier', az=8, el=12, pose=0.60, marge=1.03)
_m_('casque', casque, casque_action, 'Un casque d\'aviateur et ses lunettes.', 'voyages', 'petit moteur qui bourdonne',
    'biplan qui tourne et sillage', 'malle aux souvenirs du grenier', az=14, el=12, pose=0.52, marge=1.07)
_m_('lampe-malle', lampe_malle, lampe_malle_action, 'Une lampe qui éclaire la malle.', 'voyages', 'ressort, puis boîte à musique',
    'souvenirs de lumière qui dansent', 'malle aux souvenirs du grenier', az=10, el=16, pose=0.58, marge=1.02)
