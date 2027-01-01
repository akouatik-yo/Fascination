"""Décor insolite du manoir : meubles et statues qui ont leurs manies (Blender, module bpy).

Mêmes conventions que merveilles_voyages.py : `nom()` construit, `nom_action(obj, n)` anime.
Les statues sont « sculptées » par fusion de volumes (remaillage par voxels) puis grain de pierre.
"""
import math
import random

import bpy
import bmesh
from mathutils import Vector, Matrix, Euler, noise

import objets as O
import objets_matieres as M
from merveilles_voyages import (TAU, _D, _doux, _cloche, _phase, _anim, _formes, _deforme, _lum, _energie, _m,
                                _lueur, _grille, _extrude, _vide, _lampe, _grains, _monte, _spirale)


def _sculpte(parent, mat, formes, voxel=0.007, lisse=2, nom='pierre'):
    """Fusionne boules ('b', centre, r[, échelle]) et membres ('m', points, rayons) en une seule peau."""
    bm = bmesh.new()
    v, f = [], []
    for x in formes:
        if x[0] == 'b':
            _, c, r = x[:3]
            e = x[3] if len(x) > 3 else (1, 1, 1)
            bmesh.ops.create_icosphere(bm, subdivisions=3, radius=r,
                                       matrix=Matrix.Translation(c) @ Matrix.Diagonal((*e, 1)))
        else:
            pts = O._catmull(x[1], max(6, len(x[1]) * 5))
            O._tube_data(v, f, pts, x[2], 14)
            for p, r in ((pts[0], x[2][0]), (pts[-1], x[2][-1])):
                bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r * 0.99, matrix=Matrix.Translation(p))
    if v:
        tube = bpy.data.meshes.new('t')
        tube.from_pydata([tuple(p) for p in v], [], f)
        bm.from_mesh(tube)
        bpy.data.meshes.remove(tube)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(nom)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    o = O._lier(bpy.data.objects.new(nom, me))
    o.parent = parent
    r = o.modifiers.new('r', 'REMESH')
    r.mode, r.voxel_size, r.use_smooth_shade = 'VOXEL', voxel, True
    if lisse:
        s = o.modifiers.new('s', 'SMOOTH')
        s.iterations, s.factor = lisse, 0.6
    return o


def _pierre(nom='gres', c1=(0.11, 0.095, 0.075), c2=(0.36, 0.31, 0.23)):
    m = _m(nom, c2, 0.82)
    nt = m.node_tree
    N, L = nt.nodes.new, nt.links.new
    b = nt.nodes['Principled BSDF']
    tc = N('ShaderNodeTexCoord')

    def bruit(e, d, r):
        t = N('ShaderNodeTexNoise')
        t.inputs['Scale'].default_value, t.inputs['Detail'].default_value, t.inputs['Roughness'].default_value = e, d, r
        L(tc.outputs['Object'], t.inputs['Vector'])
        return t.outputs['Fac']
    rp = N('ShaderNodeValToRGB')
    el = rp.color_ramp.elements
    el[0].position, el[0].color = 0.38, (*c1, 1)
    el[1].position, el[1].color = 0.66, (*c2, 1)
    L(bruit(14, 8, 0.72), rp.inputs['Fac'])
    L(rp.outputs['Color'], b.inputs['Base Color'])
    bp = N('ShaderNodeBump')
    bp.inputs['Strength'].default_value, bp.inputs['Distance'].default_value = 0.8, 0.008
    L(bruit(48, 5, 0.6), bp.inputs['Height'])
    L(bp.outputs['Normal'], b.inputs['Normal'])
    return m


def _fige(R):
    """Reporte les transformations dans les maillages (pour déformer tout le meuble d'un bloc)."""
    bpy.context.view_layer.update()
    inv = R.matrix_world.inverted()
    m = [(o, inv @ o.matrix_world) for o in R.children_recursive if o.type == 'MESH']
    for o, mx in m:
        o.data.transform(mx)
        o.parent = R
        o.matrix_parent_inverse = Matrix()
        o.location, o.rotation_euler, o.scale = (0, 0, 0), (0, 0, 0), (1, 1, 1)


def _note(parent, mat, pos):
    """Une croche d'or."""
    N = _vide(parent, pos)
    O._sphere(N, mat, 0.022, (0, 0, 0), 12, 8, (1.25, 0.7, 0.9))
    O._tube(N, mat, [(0.024, 0, 0), (0.024, 0, 0.09)], 0.005, 2, 8)
    O._tube(N, mat, [(0.024, 0, 0.09), (0.05, 0, 0.07), (0.055, 0, 0.04)], [0.006, 0.002], 10, 8)
    return N


# ---------------------------------------------------------------- les gargouilles

def _gargouille(nom, graine):
    R = O._racine(nom)
    p = _pierre()
    sombre = _m('gueule', (0.09, 0.012, 0.012), 0.6)
    corne = _pierre('corne', (0.05, 0.043, 0.035), (0.16, 0.13, 0.09))
    # socle mouluré
    O._tour(R, p, [(0.36, 0), (0.37, 0.03), (0.33, 0.05), (0.31, 0.10), (0.34, 0.115), (0.34, 0.14), (0.001, 0.145)], 8,
            rot=(0, 0, math.pi / 8), angle=30)
    corps = [('b', (0, 0.07, 0.33), 0.15, (1, 0.9, 1.05)), ('b', (0, 0.04, 0.48), 0.145, (1.15, 0.85, 1.0)),
             ('m', [(0, 0.04, 0.5), (0, 0.0, 0.62)], [0.09, 0.07]),
             ('m', [(0, 0.17, 0.27), (0.20, 0.20, 0.17), (0.31, 0.02, 0.17), (0.28, -0.16, 0.20), (0.33, -0.22, 0.26)],
              [0.05, 0.04, 0.03, 0.022, 0.012])]
    for s in (-1, 1):
        corps += [('m', [(s * 0.10, 0.08, 0.30), (s * 0.20, -0.14, 0.42)], [0.095, 0.062]),     # cuisse
                  ('m', [(s * 0.20, -0.14, 0.42), (s * 0.17, -0.09, 0.19)], [0.062, 0.042]),    # jambe
                  ('m', [(s * 0.17, -0.09, 0.19), (s * 0.18, -0.20, 0.165)], [0.045, 0.040]),
                  ('b', (s * 0.14, 0.02, 0.50), 0.072)]
        for k in (-1, 0, 1):
            corps += [('m', [(s * 0.18 + k * 0.035, -0.20, 0.17), (s * 0.18 + k * 0.048, -0.275, 0.155)], [0.026, 0.019])]
            O._tube(R, corne, [(s * 0.18 + k * 0.048, -0.278, 0.165), (s * 0.18 + k * 0.052, -0.305, 0.145)],
                    [0.012, 0.001], 5, 8)
    _sculpte(R, p, corps, 0.009, 3)

    def bras(s, epaule):
        P = _vide(R, epaule)
        e = Vector(epaule)
        loc = lambda q: Vector(q) - e
        pts = [loc((s * 0.165, 0.0, 0.50)), loc((s * 0.115, -0.10, 0.34)), loc((s * 0.065, -0.17, 0.19))]
        f = [('m', pts, [0.055, 0.038, 0.030]), ('b', pts[-1], 0.040, (1, 0.9, 0.8))]
        for k in (-1, 0, 1):
            f.append(('m', [pts[-1], loc((s * 0.065 + k * 0.028, -0.225, 0.155))], [0.022, 0.013]))
        _sculpte(P, p, f, 0.006, 2)
        return P
    brasG, brasD = bras(-1, (-0.165, 0.0, 0.50)), bras(1, (0.165, 0.0, 0.50))
    ailes = []
    for s in (-1, 1):
        A = _vide(R, (s * 0.08, 0.14, 0.48), (0, 0, s * 0.55))
        doigts = [(0.20, 0.30), (0.40, 0.18), (0.42, -0.03), (0.30, -0.20), (0.12, -0.24)]
        bord = [(0.0, 0.0), (0.08, 0.20)]
        for (a, b), (c, d) in zip(doigts, doigts[1:]):
            bord += [(a, b), ((a + c) / 2 * 0.80, (b + d) / 2 * 0.86)]
        bord += [doigts[-1], (0.02, -0.10)]
        _extrude(A, p, [(s * a * 0.82, b * 0.82) for a, b in bord], 0.012, 'voile', 0.004)
        for a, b in doigts:
            O._tube(A, p, [(0, -0.006, 0), (s * a * 0.41, -0.010, b * 0.41 + 0.05), (s * a * 0.82, -0.006, b * 0.82)], [0.024, 0.006], 12, 8)
        ailes.append(A)
    # la tête
    T = _vide(R, (0, -0.02, 0.66))
    tete = [('b', (0, 0, 0.065), 0.125, (1.05, 0.95, 0.95)), ('b', (0, -0.085, 0.052), 0.062, (1.25, 0.9, 0.62)),
            ('b', (0, -0.14, 0.072), 0.030, (1.15, 0.9, 0.9)),
            ('m', [(-0.085, -0.095, 0.125), (-0.03, -0.125, 0.115), (0, -0.115, 0.10), (0.03, -0.125, 0.115), (0.085, -0.095, 0.125)],
             [0.018, 0.028, 0.022, 0.028, 0.018])]
    for s in (-1, 1):
        tete += [('b', (s * 0.07, -0.085, 0.035), 0.042), ('m', [(s * 0.10, 0.01, 0.08), (s * 0.21, 0.03, 0.13)], [0.045, 0.018])]
        _extrude(T, p, [(s * 0.09, 0.03), (s * 0.20, 0.07), (s * 0.30, 0.19), (s * 0.19, 0.15), (s * 0.09, 0.12)], 0.016,
                 'oreille', 0.005, (0, 0.02, 0))
        O._tube(T, corne, [(s * 0.055, -0.01, 0.165), (s * 0.085, 0.0, 0.23), (s * 0.07, 0.04, 0.27)], [0.028, 0.002], 14, 10)
    _sculpte(T, p, tete, 0.0055, 2, 'tete')
    yeux, paup, pup = [], [], []
    oeil = _pierre('oeil_p', (0.35, 0.31, 0.24), (0.62, 0.55, 0.42))
    for s in (-1, 1):
        c = Vector((s * 0.048, -0.112, 0.085))
        O._sphere(T, oeil, 0.028, c, 20, 14)
        P = _vide(T, c)
        O._sphere(P, _m('pup', (0.006, 0.004, 0.002), 0.08), 0.011, (0, -0.025, 0), 12, 8, (1, 0.45, 1))
        pup.append(P)
        L = _vide(T, c)
        _grille(L, p, 16, 10, lambda u, v: Vector((math.cos(math.pi * u) * 0.033,
                -math.sin(math.pi * u) * 0.033 * math.cos(v * 1.45), math.sin(math.pi * u) * 0.033 * math.sin(v * 1.45))),
                nom='paupiere', epais=0.005)
        paup.append(L)
    J = _vide(T, (0, -0.01, 0.01))                                   # la mâchoire
    _sculpte(J, p, [('b', (0, -0.075, -0.012), 0.062, (1.2, 1.0, 0.45)), ('b', (0, -0.115, -0.01), 0.026, (1.7, 0.9, 0.7))],
             0.005, 2, 'machoire')
    for s in (-1, 1):
        O._tube(J, oeil, [(s * 0.040, -0.122, 0.0), (s * 0.042, -0.128, 0.028)], [0.009, 0.001], 4, 8)
        O._tube(T, oeil, [(s * 0.026, -0.138, 0.044), (s * 0.026, -0.142, 0.018)], [0.009, 0.001], 4, 8)
    gueule = O._sphere(J, sombre, 0.045, (0, -0.082, 0.014), 16, 10, (1.25, 1.1, 0.25))
    O._sphere(J, _m('langue_g', (0.30, 0.05, 0.05), 0.45), 0.028, (0, -0.09, 0.008), 14, 8, (1.0, 1.3, 0.25))
    O._sphere(T, sombre, 0.048, (0, -0.062, 0.002), 18, 12, (1.15, 1.0, 0.8))
    d = dict(T=T, J=J, paup=paup, pup=pup, brasG=brasG, brasD=brasD, ailes=ailes)
    _D[R.name] = d
    return R, d


def gargouille_baille():
    R, d = _gargouille('gargouille-baille', 1)
    d['air'] = _grains(R, _lueur('souffle', (0.6, 0.7, 1.0), 1.2), random.Random(1), 16, 0.007,
                       ((-0.06, 0.06), (-0.24, -0.20), (0.66, 0.70)))
    return R


def gargouille_baille_action(R, n):
    d = _D[R.name]
    b = lambda u: _phase(u, 0.18, 0.46) * (1 - _phase(u, 0.64, 0.80))
    _anim(d['T'], n, lambda u: Euler((-0.42 * b(u), 0.16 * b(u), 0.05 * math.sin(u * 40) * _cloche(u, 0.8, 0.97))), 'rotation_euler')
    _anim(d['J'], n, lambda u: Euler((1.15 * b(u) + 0.14 * abs(math.sin(u * 60)) * _cloche(u, 0.80, 0.96), 0, 0)), 'rotation_euler')
    for L in d['paup']:       # lourdes, puis closes pendant le bâillement
        _anim(L, n, lambda u: Euler((-0.55 + 0.35 * _phase(u, 0.05, 0.18) * (1 - _phase(u, 0.85, 1.0)) + 1.15 * _phase(u, 0.16, 0.34) * (1 - _phase(u, 0.68, 0.80)), 0, 0)), 'rotation_euler')
    _anim(d['brasD'], n, lambda u: Euler((-1.30 * b(u), 0.40 * b(u), 0)), 'rotation_euler')
    for s, A in zip((-1, 1), d['ailes']):
        _anim(A, n, lambda u, s=s: Euler((0, -s * 0.65 * b(u), s * (0.55 - 0.7 * b(u)))), 'rotation_euler')
        _anim(A, n, lambda u: Vector((1, 1, 1)) * (1 + 0.22 * b(u)), 'scale')
    _monte(d['air'], n, random.Random(2), 0.30, 0.45, 0.9, 0.05)


def gargouille_innocente():
    R, d = _gargouille('gargouille-innocente', 2)
    d['bouche'] = O._anneau(d['T'], _pierre('levres'), 0.017, 0.016, 0.013, (0, -0.150, 0.018), (math.pi / 2, 0, 0), 24)
    d['J'].scale = (0.9, 0.9, 0.9)
    d['notes'] = [_note(R, _lueur('note%d' % i, (1.0, 0.62, 0.12), 3.0), (0.25, -0.15, 0.7)) for i in range(3)]
    return R


def gargouille_innocente_action(R, n):
    d = _D[R.name]
    v = lambda u: _phase(u, 0.24, 0.34) * (1 - _phase(u, 0.86, 0.96))       # « qui, moi ? »
    _anim(d['T'], n, lambda u: Euler((-0.25 * v(u), 0.14 * v(u), 0.85 * v(u))), 'rotation_euler')
    for P in d['pup']:      # elle nous regarde, puis fixe le plafond
        _anim(P, n, lambda u: Euler((-0.55 * _phase(u, 0.18, 0.24) * (1 - _phase(u, 0.92, 1.0)), 0,
                                     0.4 * _phase(u, 0.18, 0.24) - 1.0 * _phase(u, 0.40, 0.48) + 0.6 * _phase(u, 0.9, 1.0))), 'rotation_euler')
    for L in d['paup']:
        _anim(L, n, lambda u: Euler((-0.45 + 1.25 * _cloche(u, 0.10, 0.20), 0, 0)), 'rotation_euler')
    _anim(d['bouche'], n, lambda u: Vector((1, 1, 1)) * max(0.0003, v(u)), 'scale')
    _anim(d['J'], n, lambda u: Euler((0.06 * v(u), 0, 0)), 'rotation_euler')
    _anim(d['brasG'], n, lambda u: Euler((0, 0, 0.12 * math.sin(u * 40) * v(u))), 'rotation_euler')
    for i, N_ in enumerate(d['notes']):
        t = lambda u, i=i: (u - 0.36 - i * 0.13) / 0.30
        k = lambda u, t=t: max(0, min(1, t(u)))
        _anim(N_, n, lambda u: Vector((0.18 + 0.20 * k(u) + 0.03 * math.sin(k(u) * 9 + i), -0.14, 0.70 + 0.34 * k(u))))
        _anim(N_, n, lambda u: Vector((1, 1, 1)) * (math.sin(math.pi * k(u)) if 0 < t(u) < 1 else 0.0003), 'scale')


# ---------------------------------------------------------------- l'armure qui dort debout

def armure():
    R = O._racine('armure-dort')
    acier = _m('acier', (0.22, 0.20, 0.17), 0.30, 1)
    or_ = M.metal('vieilor', 0.24)
    noir = _m('vide', (0.003, 0.002, 0.002), 0.9)
    rouge = M.velours('rouge')
    O._tour(R, M.bois('noyer', 'x'), [(0.42, 0), (0.43, 0.035), (0.39, 0.06), (0.001, 0.065)], 48)

    def lame(par, prof, pos=(0, 0, 0), ech=(1, 1, 1), bords=True):
        o = O._tour(par, acier, prof, 40, pos, ech, 'plaque', fond=False, angle=35)
        s = o.modifiers.new('e', 'SOLIDIFY')
        s.thickness = 0.008
        if bords:
            for r, z in (prof[0], prof[-1]):
                O._tour(par, or_, [(r, z * ech[2] - 0.008), (r + 0.010, z * ech[2]), (r, z * ech[2] + 0.008)], 40, pos,
                        (ech[0], ech[1], 1), 'filet', fond=False)
    for s in (-1, 1):
        x = s * 0.13
        _sculpte(R, acier, [('m', [(x, 0.03, 0.10), (x, -0.13, 0.085)], [0.06, 0.035]), ('b', (x, 0.03, 0.115), 0.066)], 0.007, 1, 'soleret')
        lame(R, [(0.052, 0.13), (0.060, 0.25), (0.078, 0.42), (0.064, 0.52)], (x, 0.02, 0))
        O._sphere(R, or_, 0.068, (x, 0.0, 0.57), 24, 16, (1, 1.05, 0.8))
        O._sphere(R, acier, 0.030, (x, -0.075, 0.57), 14, 10)
        lame(R, [(0.070, 0.60), (0.092, 0.75), (0.098, 0.86)], (x * 0.9, 0.02, 0))
    for i in range(4):      # braconnière en lames
        z = 0.80 + i * 0.055
        lame(R, [(0.255 - i * 0.022, z), (0.235 - i * 0.024, z + 0.075)], ech=(1, 0.70, 1))
    O._tour(R, rouge, [(0.17, 0.99), (0.185, 1.02), (0.17, 1.05)], 40, ech=(1, 0.72, 1), fond=False)
    B = _vide(R, (0, 0, 1.02))                                         # le buste
    lame(B, [(0.16, 0.02), (0.20, 0.14), (0.25, 0.28), (0.235, 0.37), (0.14, 0.44), (0.085, 0.47)], ech=(1, 0.72, 1))
    O._tube(B, or_, [(0, -0.115, 0.04), (0, -0.178, 0.22), (0, -0.175, 0.30), (0, -0.09, 0.44)], 0.008, 30, 8)
    for a, b_ in (((0.0, 0.33), 1), ((0.0, 0.33), -1)):
        pts = [(b_ * x, z) for x, z in ((0.02, 0.30), (0.08, 0.34), (0.14, 0.32), (0.15, 0.26), (0.11, 0.25), (0.10, 0.28), (0.12, 0.29))]
        O._tube(B, or_, [(x, -0.72 * math.sqrt(max(0, 0.246 ** 2 - x * x)) - 0.006, z) for x, z in pts], 0.006, 40, 8)
    bras = []
    for s in (-1, 1):
        P = _vide(B, (s * 0.255, 0, 0.34))
        for i in range(3):
            O._sphere(P, acier, 0.125 - i * 0.022, (s * (0.02 + i * 0.018), 0, 0.02 - i * 0.055), 32, 20, (1, 0.95, 0.62))
            O._anneau(P, or_, 0.122 - i * 0.022, 0.012, 0.012, (s * (0.02 + i * 0.018), 0, 0.015 - i * 0.055), seg=40)
        coude = Vector((s * 0.12, -0.04, -0.28))
        main = Vector((0.255 - s * 0.255 + s * 0.035 + 0.02, -0.27, -0.14))
        _sculpte(P, acier, [('m', [(s * 0.03, 0, -0.05), coude], [0.062, 0.048])], 0.007, 1, 'arriere-bras')
        _sculpte(P, acier, [('m', [coude, main], [0.048, 0.040])], 0.007, 1, 'avant-bras')
        O._sphere(P, or_, 0.058, coude, 20, 14)
        _sculpte(P, acier, [('b', main, 0.050, (1.1, 1, 0.9))] +
                 [('m', [main + Vector((k * 0.026, -0.01, 0.01)), main + Vector((k * 0.028, -0.062, -0.028))], [0.017, 0.012]) for k in (-1, 0, 1)],
                 0.005, 1, 'gantelet')
        bras.append(P)
    # le heaume
    T = _vide(B, (0, -0.01, 0.46))
    lame(T, [(0.09, 0.0), (0.105, 0.03), (0.08, 0.065)], bords=True)
    C = Vector((0, 0, 0.155))
    O._tour(T, acier, [(0.085, 0.05), (0.128, 0.09), (0.138, 0.16), (0.125, 0.23), (0.085, 0.275), (0.03, 0.30), (0.001, 0.305)], 48)
    O._tube(T, or_, [(0, 0.13, 0.14), (0, 0.11, 0.25), (0, 0.0, 0.322), (0, -0.09, 0.27), (0, -0.136, 0.19)], 0.012, 40, 8)
    V = _vide(T, (0, 0, 0.165))
    for z0, z1 in ((-0.012, 0.028), (-0.075, -0.030)):
        _grille(V, acier, 32, 6, lambda u, v: Vector(((0.145 + 0.018 * math.sin(math.pi * v)) * math.cos(math.pi * (1 + u)),
                (0.150 + 0.030 * math.sin(math.pi * v) * math.sin(math.pi * u)) * math.sin(math.pi * (1 + u)),
                z0 + (z1 - z0) * v)), nom='ventail', epais=0.008)
        O._tube(V, or_, [(0.146 * math.cos(math.pi * (1 + i / 24)), 0.151 * math.sin(math.pi * (1 + i / 24)), z1 if z0 > -0.05 else z0)
                         for i in range(25)], 0.006, 48, 8)
    O._tour(V, noir, [(0.134, -0.032), (0.134, -0.010)], 40, fond=False)
    for s in (-1, 1):
        O._sphere(V, or_, 0.022, (s * 0.143, 0, -0.022), 14, 10, (0.5, 1, 1))
    plume = _m('plume', (0.35, 0.01, 0.015), 0.6, 0, Sheen_Weight=0.6)
    pl = _vide(T, (0, 0.02, 0.30))
    g = random.Random(5)
    for i in range(22):
        a, l = g.uniform(-0.5, 0.5), g.uniform(0.18, 0.30)
        O._tube(pl, plume, [(0, 0, 0), (a * 0.10, 0.08 + g.uniform(-0.03, 0.03), l * 0.62), (a * 0.18, 0.22, l * 0.38),
                            (a * 0.22, 0.28, -0.02 + g.uniform(-0.04, 0.04))], [0.010, 0.020, 0.002], 18, 7, aplati=0.35)
    # la hallebarde
    H = _vide(R, (0.255, -0.31, 0.06))
    O._tube(H, M.bois('acajou', 'z'), [(0, 0, 0), (0, 0, 1.70)], 0.018, 2, 12)
    for z in (0.04, 0.5, 1.02, 1.62):
        O._tour(H, or_, [(0.022, 0), (0.030, 0.015), (0.022, 0.035)], 20, (0, 0, z))
    O._tube(H, acier, [(0, 0, 1.68), (0, 0, 1.80), (0, 0, 1.96)], [0.020, 0.030, 0.001], 20, 4, aplati=0.3)
    _extrude(H, acier, [(0.01, 1.62), (0.13, 1.56), (0.17, 1.66), (0.13, 1.78), (0.01, 1.73)], 0.012, 'fer', 0.004)
    _extrude(H, acier, [(-0.01, 1.70), (-0.13, 1.66), (-0.01, 1.64)], 0.012, 'croc', 0.004)
    bulle = _m('ronfle', (0.8, 0.9, 1.0), 0.02, 0, Alpha=0.35,
               Emission_Color=(0.2, 0.4, 1.0, 1), Emission_Strength=0.18)
    bu = _vide(T, (0.07, -0.17, 0.10))
    O._sphere(bu, bulle, 0.055, (0.03, -0.04, 0), 28, 18)
    _D[R.name] = dict(B=B, T=T, V=V, bu=bu, bras=bras, H=H)
    return R


def armure_action(R, n):
    d = _D[R.name]
    # s'affaisse, ronfle (la bulle gonfle), la bulle éclate : sursaut au garde-à-vous, visière qui claque
    dodo = lambda u: _phase(u, 0.02, 0.62) * (1 - _phase(u, 0.70, 0.73))
    saut = lambda u: _cloche(u, 0.70, 0.84)
    souffle = lambda u: math.sin(u * TAU * 3) * (1 - _phase(u, 0.6, 0.7))
    _anim(d['B'], n, lambda u: Euler((0.40 * dodo(u) - 0.08 * saut(u), 0.12 * dodo(u), 0)), 'rotation_euler')
    _anim(d['B'], n, lambda u: Vector((0, 0, 1.02 - 0.035 * dodo(u) + 0.012 * souffle(u) + 0.045 * saut(u))))
    _anim(d['T'], n, lambda u: Euler((0.50 * dodo(u) - 0.2 * saut(u), 0.48 * dodo(u),
                                      0.6 * math.sin(u * 55) * _cloche(u, 0.74, 0.96))), 'rotation_euler')
    _anim(d['V'], n, lambda u: Euler((0.16 * _cloche(u, 0.40, 0.62) - 0.75 * _phase(u, 0.69, 0.72) * (1 - _phase(u, 0.80, 0.83)), 0, 0)), 'rotation_euler')
    _anim(d['bu'], n, lambda u: Vector((1, 1, 1)) * max(0.0003, _phase(u, 0.08, 0.66) * (1 + 0.16 * souffle(u)) * (u < 0.70)), 'scale')
    _anim(d['H'], n, lambda u: Euler((0, 0.07 * dodo(u), 0)), 'rotation_euler')


# ---------------------------------------------------------------- le porte-manteau qui salue

def porte_manteau():
    R = O._racine('porte-manteau')
    bois = M.bois('acajou', 'z')
    laiton = M.metal('laiton')
    for i in range(3):
        a = TAU * i / 3 + math.pi / 2
        d = Vector((math.cos(a), math.sin(a), 0))
        O._tube(R, bois, [Vector((0, 0, 0.42)), d * 0.10 + Vector((0, 0, 0.30)), d * 0.17 + Vector((0, 0, 0.07)),
                          d * 0.30 + Vector((0, 0, 0.035)), d * 0.34 + Vector((0, 0, 0.09)), d * 0.29 + Vector((0, 0, 0.12))],
                [0.040, 0.030, 0.026, 0.024, 0.018, 0.012], 48, 14)
    O._tour(R, bois, [(0.04, 0.36), (0.062, 0.42), (0.030, 0.50), (0.052, 0.62), (0.060, 0.70), (0.030, 0.88), (0.045, 0.92), (0.032, 0.95)], 28)
    O._tour(R, laiton, [(0.033, 0.945), (0.047, 0.96), (0.033, 0.975)], 28)
    H = _vide(R, (0, 0, 0.96))                                           # la taille : il se plie ici
    O._tour(H, bois, [(0.030, 0), (0.038, 0.04), (0.024, 0.18), (0.030, 0.48), (0.036, 0.60), (0.020, 0.66), (0.034, 0.70),
                      (0.030, 0.76), (0.001, 0.80)], 24)

    def patere(par, a, z, lg=0.20):
        d = Vector((math.cos(a), math.sin(a), 0))
        pts = [d * 0.02 + Vector((0, 0, z)), d * lg * 0.6 + Vector((0, 0, z - 0.03)), d * lg + Vector((0, 0, z + 0.04)),
               d * lg * 0.86 + Vector((0, 0, z + 0.10))]
        O._tube(par, bois, pts, [0.022, 0.017, 0.013, 0.010], 28, 10)
        O._sphere(par, laiton, 0.021, pts[-1], 14, 10)
    for a, z in ((0.2, 0.62), (2.9, 0.62), (1.6, 0.66), (-2.2, 0.42), (-0.7, 0.36)):
        patere(H, a, z)
    # le bras au chapeau
    B = _vide(H, (0.02, 0, 0.36))
    coude = Vector((0.24, -0.04, 0.02))
    O._tube(B, bois, [(0, 0, 0), (0.13, -0.02, -0.07), coude], [0.028, 0.022, 0.019], 24, 12)
    A = _vide(B, coude)
    O._sphere(A, laiton, 0.024, (0, 0, 0), 14, 10)
    O._tube(A, bois, [(0, 0, 0), (0.08, -0.03, 0.08), (0.09, -0.05, 0.22)], [0.019, 0.015, 0.012], 24, 10)
    main = Vector((0.09, -0.05, 0.22))
    for k in (-1, 0, 1):
        O._tube(A, bois, [main, main + Vector((-0.025 + 0.012 * k, k * 0.035, 0.035)), main + Vector((-0.060, k * 0.04, 0.035))],
                [0.011, 0.006], 12, 8)
    C = _vide(A, main + Vector((-0.07, -0.02, 0.07)), (0, -0.35, 0))
    feutre = _m('feutre', (0.014, 0.010, 0.016), 0.62, 0, Sheen_Weight=0.8, Sheen_Tint=(0.5, 0.35, 0.7, 1))
    ruban = _m('ruban_h', (0.35, 0.008, 0.03), 0.35, 0, Sheen_Weight=0.6)
    O._tour(C, feutre, [(0.001, -0.004), (0.15, -0.004), (0.172, 0.008), (0.17, 0.018), (0.150, 0.012), (0.098, 0.012),
                        (0.092, 0.08), (0.102, 0.20), (0.095, 0.212), (0.001, 0.205)], 48)
    O._tour(C, ruban, [(0.098, 0.018), (0.097, 0.066)], 48, fond=False)
    O._anneau(C, laiton, 0.016, 0.010, 0.006, (0.03, -0.095, 0.042), (math.pi / 2, 0, 0.3), 20)
    # une écharpe qui suit
    laine = M.uni('laine', (0.03, 0.18, 0.16), 0.9, 0, 0.9, 200)
    E = _vide(H, (-0.18, 0.04, 0.66))
    for s, l in ((0, 0.52), (1, 0.38)):
        o = _grille(E, laine, 6, 30, lambda u, v: Vector((-0.02 * s + (u - .5) * 0.085 + 0.015 * math.sin(v * 7 + s),
                    -0.035 - 0.012 * s + 0.020 * math.sin(u * 9) * v, 0.02 - l * v)), nom='echarpe', epais=0.006)
    _D[R.name] = dict(H=H, B=B, A=A, C=C, E=E)
    return R


def porte_manteau_action(R, n):
    d = _D[R.name]
    s = lambda u: _phase(u, 0.28, 0.52) * (1 - _phase(u, 0.66, 0.86))            # la révérence
    o = lambda u: _phase(u, 0.08, 0.28) * (1 - _phase(u, 0.80, 0.94))            # le chapeau ôté
    _anim(d['H'], n, lambda u: Euler((0.12 * s(u), 0.80 * s(u) - 0.06 * _cloche(u, 0.06, 0.26), 0)), 'rotation_euler')
    _anim(d['B'], n, lambda u: Euler((0, -0.55 * o(u) + 0.75 * s(u), -0.35 * s(u))), 'rotation_euler')
    _anim(d['A'], n, lambda u: Euler((0, -0.35 * o(u) + 0.35 * s(u), 0)), 'rotation_euler')
    _anim(d['C'], n, lambda u: Euler((0, -0.35 - 0.35 * o(u) + 0.9 * s(u) + 0.2 * math.sin(u * 45) * _cloche(u, 0.86, 1.0), 0)), 'rotation_euler')
    _anim(d['E'], n, lambda u: Euler((-0.35 * s(u), -0.48 * s(u), 0)), 'rotation_euler')


# ---------------------------------------------------------------- l'horloge penchée

def _penche(z):
    """Déport en x à la hauteur z quand l'horloge est tout à fait penchée (forme en S)."""
    u = max(0.0, min(1.0, (z - 0.25) / 1.75))
    return -0.115 * math.sin(math.pi * u * 1.25) + 0.40 * u ** 2.2


def horloge_penchee():
    R = O._racine('horloge-penchee')
    bois, b2 = M.bois('acajou', 'z'), M.bois('noyer', 'x')
    laiton = M.metal('laiton')
    noir = _m('fond_h', (0.012, 0.006, 0.003), 0.7)
    larg = [(0, .27), (.07, .27), (.09, .235), (.40, .22), (.43, .25), (.48, .17), (.62, .135), (.90, .19), (1.15, .21),
            (1.35, .15), (1.40, .25), (1.44, .235), (1.90, .235), (1.93, .27), (1.97, .24), (2.02, .14), (2.07, .03)]
    v, f = [], []
    nz = 120
    for i in range(nz + 1):
        z = 2.07 * i / nz
        w = O._interp(larg, z)
        p = 0.12 if z > 0.45 else 0.15
        for x, y in ((-w, -p), (-w * 0.9, -p - 0.018), (w * 0.9, -p - 0.018), (w, -p), (w, p), (-w, p)):
            v.append(Vector((x, y, z)))
    for i in range(nz):
        for j in range(6):
            a, b = i * 6 + j, i * 6 + (j + 1) % 6
            f.append((a, b, b + 6, a + 6))
    f += [tuple(range(5, -1, -1)), tuple(nz * 6 + j for j in range(6))]
    O._maille('caisse', v, f, bois, R, angle=30)
    for s in (-1, 1):        # moulures qui suivent la taille
        pts = [Vector((s * (O._interp(larg, 2.04 * i / 80) * 0.97), -(0.15 if 2.04 * i / 80 <= 0.45 else 0.12) - 0.014, 2.04 * i / 80)) for i in range(81)]
        O._tube(R, b2, pts, 0.016, 160, 8)
    for z in (0.08, 0.42, 1.39, 1.925):
        w = O._interp(larg, z) + 0.01
        O._tube(R, laiton, [Vector((x, -0.17 if z < 0.45 else -0.14, z)) for x in (-w, -w / 2, 0, w / 2, w)], 0.012, 24, 8)
    for s in (-1, 1):
        for cx, cz, r, a in ((0.10, 0.25, 0.07, 2.4), (0.13, 1.86, 0.05, 1.0), (0.13, 1.47, 0.05, -1.0)):
            pts = _spirale((cx, cz), r, a, 1, 1.3, 26)
            O._tube(R, laiton, [Vector((s * x, -0.178 if cz < 0.45 else -0.148, z)) for x, z in pts], [0.006, 0.002], 52, 8)
        O._tour(R, laiton, [(0.03, 0), (0.018, 0.025), (0.035, 0.05), (0.012, 0.08), (0.001, 0.11)], 20, (s * 0.20, -0.09, 1.95))
    O._tour(R, laiton, [(0.04, 0), (0.022, 0.03), (0.046, 0.065), (0.016, 0.10), (0.001, 0.14)], 20, (0, -0.06, 2.06))
    # la fenêtre du balancier
    fen = [(0.085 * math.cos(TAU * i / 48), 0.92 + 0.30 * math.sin(TAU * i / 48)) for i in range(48)]
    _extrude(R, noir, fen, 0.006, 'fenetre', 0.0, (0, -0.141, 0))
    O._tube(R, laiton, [Vector((x, -0.148, z)) for x, z in fen + fen[:1]], 0.012, 100, 8)
    # le cadran
    c = Vector((0, -0.14, 1.665))
    rx = (math.pi / 2, 0, 0)
    _email = _m('email', (0.80, 0.68, 0.45), 0.2, 0, Coat_Weight=0.8, Emission_Color=(1.0, 0.75, 0.4, 1), Emission_Strength=0.06)
    O._tour(R, _email, [(0.185, 0), (0.17, 0.012), (0.001, 0.014)], 64, c, rot=rx)
    for r, e in ((0.19, 0.022), (0.215, 0.012), (0.13, 0.004)):
        O._anneau(R, laiton, r, 0.022, e, c + Vector((0, -0.010, 0)), rx, 64)
    encre = _m('encre', (0.008, 0.005, 0.003), 0.4)
    for i in range(60):
        a = TAU * i / 60
        d = Vector((math.sin(a), 0, math.cos(a)))
        O._sphere(R, encre if i % 5 else laiton, 0.0035 if i % 5 else 0.012, c + d * 0.155 + Vector((0, -0.016, 0)), 8, 6, (1, 0.5, 1))
    _fige(R)
    aig = []
    for lg, e, dy in ((0.095, 0.013, -0.024), (0.145, 0.008, -0.030)):
        P = _vide(R, c + Vector((0, dy, 0)))
        _extrude(P, encre, [(-e, 0), (-e * 0.4, lg * 0.7), (-e * 1.4, lg * 0.75), (0, lg), (e * 1.4, lg * 0.75), (e * 0.4, lg * 0.7),
                            (e, 0), (0, -lg * 0.2)], 0.004, 'aiguille', 0.0)
        O._sphere(P, laiton, 0.012, (0, -0.003, 0), 12, 8, (1, 0.6, 1))
        aig.append(P)
    B = _vide(R, (0, -0.156, 1.20))
    tige = _vide(B)
    O._tube(tige, laiton, [(0, 0, 0), (0, 0, -0.42)], 0.007, 2, 8)
    O._sphere(tige, laiton, 0.062, (0, 0, -0.44), 32, 20, (1, 0.25, 1))
    O._anneau(tige, M.metal('vieilor'), 0.040, 0.008, 0.008, (0, -0.017, -0.44), rx, 32)
    meshes = [(o, [q.co.copy() for q in o.data.vertices]) for o in R.children if o.type == 'MESH']
    _D[R.name] = dict(meshes=meshes, B=B, aig=aig, c=c)
    return R


def horloge_penchee_action(R, n):
    d = _D[R.name]

    def k(u):    # penchée, penche encore un peu... d'un coup se redresse, frémit, puis fond de nouveau
        if u < 0.40:
            return 0.80 + 0.35 * _phase(u, 0.05, 0.40)
        if u < 0.72:
            t = u - 0.40
            return 1.15 * math.exp(-t * 22) * math.cos(t * 55) if t > 0.03 else 1.15 * (1 - _phase(t, 0, 0.045))
        return 0.80 * _phase(u, 0.74, 0.99)
    for o, base in d['meshes']:
        _formes(o, n, lambda i: [Vector((p.x + k(i / n) * _penche(p.z), p.y, p.z - 0.04 * abs(k(i / n)) * max(0, (p.z - 0.25) / 1.8)))
                                 for p in base])
    suit = lambda u, z: Vector((k(u) * _penche(z), 0, -0.04 * abs(k(u)) * max(0, (z - 0.25) / 1.8)))
    c = d['c']
    for i, (P, dy) in enumerate(zip(d['aig'], (-0.024, -0.030))):
        _anim(P, n, lambda u: c + Vector((0, dy, 0)) + suit(u, c.z))
        _anim(P, n, lambda u, i=i: Euler((0, (-1.0 if i == 0 else 1.1) + (TAU * _phase(u, 0.40, 0.62) * (1 if i else 0))
                                         - 0.5 * _cloche(u, 0.40, 0.70) * (i == 0), 0)), 'rotation_euler')
    _anim(d['B'], n, lambda u: Vector((0, -0.156, 1.20)) + suit(u, 0.9))
    _anim(d['B'], n, lambda u: Euler((0, -0.10 * k(u) + 0.13 * math.sin(TAU * 4 * u) * (1 - 0.7 * _cloche(u, 0.40, 0.5)), 0)), 'rotation_euler')


# ---------------------------------------------------------------- le chauffe-pieds dragon

def dragon():
    R = O._racine('dragon-chauffe')
    g = random.Random(17)
    bronze = _m('bronze_d', (0.55, 0.30, 0.07), 0.30, 1)
    fonce = M.metal('vieilor', 0.35)
    braise = _lueur('braises', (1.0, 0.18, 0.0), 5.0, (0.1, 0.01, 0.0))
    charbon = _m('charbon', (0.012, 0.008, 0.007), 0.9)
    for sx in (-1, 1):
        for sy in (-1, 1):
            O._sphere(R, fonce, 0.035, (0.14 + sx * 0.25, sy * 0.15, 0.035), 16, 12)
    O._tour(R, fonce, [(0.31, 0.055), (0.32, 0.075), (0.29, 0.09), (0.30, 0.125), (0.31, 0.135)], 64, (0.14, 0, 0), (1, 0.66, 1))
    for i in range(26):
        a = TAU * i / 26
        O._sphere(R, bronze, 0.014, (0.14 + 0.305 * math.cos(a), 0.66 * 0.305 * math.sin(a), 0.108), 10, 8)
    for _ in range(150):
        a, r = g.uniform(0, TAU), g.random() ** 0.5 * 0.25
        O._sphere(R, braise if g.random() < 0.42 else charbon, g.uniform(0.018, 0.032),
                  (0.14 + r * math.cos(a), r * 0.62 * math.sin(a), 0.14 + g.uniform(0, 0.045) * (1 - r / 0.3)), 7, 5)
    D = _vide(R, (0.14, 0, 0.135))                                         # le dos ajouré qui respire

    def dome(a, e, dr=1.0):
        return Vector((0.29 * math.cos(a) * math.cos(e) * dr, 0.19 * math.sin(a) * math.cos(e) * dr, 0.21 * math.sin(e) * dr))
    for i in range(14):
        a = TAU * i / 14
        O._tube(D, bronze, [dome(a, e * 1.45 / 8) for e in range(9)], 0.010, 24, 8)
    for e in (0.04, 0.55, 1.05, 1.45):
        O._tube(D, bronze, [dome(TAU * i / 40, e) for i in range(41)], 0.009, 90, 8)
    for i in range(14):
        a = TAU * (i + 0.5) / 14
        for e0, s in ((0.30, 1), (0.80, -1)):
            pts = _spirale((0, 0), 0.20, 1.5 * s, s, 1.2, 20)
            O._tube(D, fonce, [dome(a + x * 0.9, e0 + y * 0.9) for x, y in pts], 0.006, 36, 6)
    O._tour(D, fonce, [(0.05, 0.205), (0.032, 0.23), (0.044, 0.252), (0.012, 0.278), (0.001, 0.29)], 24)
    for i in range(9):       # crête
        e = 1.45 - i * 0.17
        p = dome(0, e)
        O._tube(D, fonce, [p, p * 1.10 + Vector((0.01, 0, 0.03)), p * 1.08 + Vector((0.05, 0, 0.045))], [0.022, 0.001], 8, 6, aplati=0.4)
    ailes = []
    for s in (-1, 1):
        A = _vide(D, dome(s * math.pi / 2 - s * 0.4, 0.85, 1.04))
        bord = [(0, 0), (0.05, 0.13), (0.22, 0.17), (0.20, 0.08), (0.24, 0.02), (0.17, 0.02), (0.18, -0.05), (0.08, -0.03)]
        _extrude(A, bronze, bord, 0.008, 'aile', 0.003)
        for q in ((0.22, 0.17), (0.24, 0.02), (0.18, -0.05)):
            O._tube(A, fonce, [(0, -0.005, 0), (q[0] * 0.5, -0.008, q[1] * 0.5 + 0.06), (q[0], -0.005, q[1])], [0.012, 0.003], 10, 8)
        ailes.append(A)
    # queue enroulée, pattes, cou
    O._tube(R, bronze, [(0.42, 0.04, 0.13), (0.54, -0.04, 0.09), (0.46, -0.20, 0.06), (0.22, -0.255, 0.05),
                        (0.02, -0.24, 0.05), (-0.04, -0.20, 0.075)], [0.060, 0.045, 0.034, 0.024, 0.014, 0.004], 80, 16)
    _extrude(R, fonce, [(-0.02, 0), (0.03, 0.045), (0.11, 0), (0.03, -0.045)], 0.012, 'dard', 0.004, (-0.07, -0.19, 0.08), (0, 0, 2.5))
    for s in (-1, 1):
        _sculpte(R, bronze, [('m', [(-0.14, s * 0.09, 0.14), (-0.20, s * 0.13, 0.075), (-0.33, s * 0.12, 0.055)], [0.060, 0.042, 0.034])] +
                 [('m', [(-0.33, s * 0.12, 0.055), (-0.40, s * 0.12 + k * 0.035, 0.035)], [0.022, 0.012]) for k in (-1, 0, 1)],
                 0.007, 1, 'patte_d')
    Cou = _vide(R, (-0.13, 0, 0.17))
    cou = [(0, 0, 0), (-0.11, 0, 0.04), (-0.13, -0.01, 0.17), (-0.15, -0.02, 0.24)]
    _sculpte(Cou, bronze, [('m', cou, [0.095, 0.075, 0.056, 0.052])], 0.008, 2, 'cou')
    pts = O._catmull(cou, 20)
    for i in range(1, 19):
        r = 0.095 - 0.043 * i / 19
        for k in (-2, -1, 0, 1, 2):
            t = (pts[i + 1] - pts[i - 1]).normalized()
            up = Vector((0, 1, 0)).cross(t).normalized()
            if up.x > 0:
                up = -up
            q = Matrix.Rotation(k * 0.55, 4, t) @ up
            O._sphere(Cou, bronze if k else fonce, r * 0.30, pts[i] + q * r * 0.90, 8, 6, (1, 1, 0.7))
    T = _vide(Cou, (-0.15, -0.02, 0.255), (0, 0, 0.45))
    _sculpte(T, bronze, [('b', (0, 0, 0), 0.080, (1.05, 0.95, 0.9)), ('m', [(-0.03, 0, 0.0), (-0.17, 0, -0.012)], [0.058, 0.036]),
                         ('b', (-0.17, 0, 0.008), 0.028),
                         ('m', [(0.01, -0.055, 0.045), (-0.065, -0.048, 0.055)], [0.022, 0.014]),
                         ('m', [(0.01, 0.055, 0.045), (-0.065, 0.048, 0.055)], [0.022, 0.014])], 0.005, 2, 'crane')
    paup = []
    for s in (-1, 1):
        O._tube(T, fonce, [(0.03, s * 0.040, 0.055), (0.09, s * 0.07, 0.11), (0.15, s * 0.075, 0.115)], [0.024, 0.002], 16, 10)
        O._tube(T, fonce, [(0.03, s * 0.07, 0.0), (0.09, s * 0.12, 0.02)], [0.018, 0.001], 6, 8)
        O._sphere(T, _m('narine', (0.02, 0.005, 0.002), 0.8), 0.009, (-0.185, s * 0.017, 0.022), 10, 8)
        c = Vector((-0.045, s * 0.060, 0.026))
        O._sphere(T, _lueur('oeil_d%d' % s, (1.0, 0.45, 0.0), 2.5), 0.017, c, 16, 10)
        L = _vide(T, c)
        _grille(L, bronze, 16, 10, lambda u, v: Vector((math.cos(math.pi * u) * 0.022,
                s * math.sin(math.pi * u) * 0.022 * math.cos(v * 1.5), math.sin(math.pi * u) * 0.022 * math.sin(v * 1.5))),
                nom='paupiere', epais=0.004)
        paup.append((L, s))
    J = _vide(T, (0.0, 0, -0.03))
    _sculpte(J, bronze, [('m', [(0, 0, -0.012), (-0.15, 0, -0.024)], [0.040, 0.022])], 0.005, 2, 'gueule_d')
    O._sphere(J, braise, 0.022, (-0.07, 0, 0.004), 12, 8, (2.2, 1, 0.4))
    for i in range(4):
        for s in (-1, 1):
            O._tube(J, _m('croc', (0.8, 0.7, 0.45), 0.3), [(-0.06 - i * 0.028, s * (0.032 - i * 0.003), 0.004),
                                                             (-0.063 - i * 0.028, s * (0.033 - i * 0.003), 0.028)], [0.006, 0.0005], 3, 6)
    fm = []
    fumee = _m('fumee', (0.6, 0.62, 0.7), 1.0, 0, Alpha=0.07, Emission_Color=(0.6, 0.65, 0.8, 1), Emission_Strength=0.5)
    for i in range(12):
        o = O._sphere(R, fumee, 0.035, (-0.48, -0.08, 0.40), 14, 10, nom='fumee')
        o.data.materials[0] = fumee
        tx = o.modifiers.new('s', 'SUBSURF')
        tx.levels = tx.render_levels = 1
        fm.append(o)
    feu = _lampe(R, (0.14, -0.02, 0.27), 3.0, (1.0, 0.3, 0.03), 0.06)
    _D[R.name] = dict(D=D, Cou=Cou, T=T, J=J, paup=paup, ailes=ailes, braise=braise, feu=feu, fumee=fm)
    return R


def dragon_action(R, n):
    d = _D[R.name]
    souf = lambda u: math.sin(math.pi * u * 2) ** 2                                   # deux respirations
    bail = lambda u: _phase(u, 0.50, 0.64) * (1 - _phase(u, 0.76, 0.86))
    _anim(d['D'], n, lambda u: Vector((1 + 0.04 * souf(u), 1 + 0.07 * souf(u), 1 + 0.15 * souf(u))), 'scale')
    _lum(d['braise'], n, lambda u: 0.5 + 2.2 * souf(u) + 0.25 * math.sin(u * 90))
    _energie(d['feu'], n, lambda u: 0.4 + 1.8 * souf(u))
    _anim(d['Cou'], n, lambda u: Euler((0, 0.30 * bail(u) - 0.03 * souf(u), 0)), 'rotation_euler')
    _anim(d['T'], n, lambda u: Euler((0, 0.25 * bail(u), 0.45 + 0.1 * math.sin(TAU * u))), 'rotation_euler')
    _anim(d['J'], n, lambda u: Euler((0, -0.70 * bail(u), 0)), 'rotation_euler')
    for L, s in d['paup']:
        _anim(L, n, lambda u, s=s: Euler((-s * (0.15 + 1.4 * max(bail(u), 1 - _phase(u, 0.24, 0.36) * (1 - _phase(u, 0.9, 1.0)))), 0, 0)), 'rotation_euler')
    for s, A in zip((-1, 1), d['ailes']):
        _anim(A, n, lambda u, s=s: Euler((s * (0.15 - 0.5 * bail(u)), -0.25 * bail(u), -s * 0.15)), 'rotation_euler')
    for i, o in enumerate(d['fumee']):
        t = lambda u, i=i: ((u - 0.60 - i * 0.022) % 1.0) / 0.36
        _anim(o, n, lambda u: Vector((-0.50 - 0.06 * t(u) + 0.07 * math.sin(t(u) * 7 + i * 2.4), -0.10 + 0.05 * math.cos(i * 1.9), 0.40 + 0.30 * t(u) + 0.04 * math.sin(i * 4.1))))
        _anim(o, n, lambda u: Vector((1, 1, 1)) * (math.sin(math.pi * t(u)) * (0.4 + 1.1 * t(u)) if t(u) < 1 else 0.0003), 'scale')


# ---------------------------------------------------------------- le lampadaire campanule

def campanule():
    R = O._racine('campanule')
    fer = _m('fer_v', (0.10, 0.075, 0.035), 0.38, 1)
    vert = _m('feuille_f', (0.07, 0.10, 0.045), 0.40, 0.85)
    for i in range(3):
        a = TAU * i / 3 - math.pi / 2
        d = Vector((math.cos(a), math.sin(a), 0))
        O._tube(R, fer, [Vector((0, 0, 0.32)), d * 0.06 + Vector((0, 0, 0.20)), d * 0.17 + Vector((0, 0, 0.05)),
                         d * 0.27 + Vector((0, 0, 0.03)), d * 0.30 + Vector((0, 0, 0.09)), d * 0.25 + Vector((0, 0, 0.10))],
                [0.028, 0.024, 0.022, 0.018, 0.012, 0.007], 50, 12)
    tige = [(0, 0, 0.25), (0.06, 0, 0.62), (-0.02, 0, 0.98), (0.07, 0, 1.33), (0.02, 0, 1.56)]
    O._tube(R, fer, tige, [0.030, 0.024, 0.020, 0.016, 0.014], 60, 12)
    liane = O._catmull(tige, 140)
    O._tube(R, vert, [p + Vector((math.cos(i * 0.22) * 0.032, math.sin(i * 0.22) * 0.032, 0)) for i, p in enumerate(liane[:118])], [0.008, 0.002], 240, 7)

    def feuille(par, pos, dirx, dirz, lg):
        d = Vector((dirx, -0.15, dirz)).normalized()
        lat = d.cross(Vector((0, -1, 0))).normalized()
        P = Vector(pos)

        def f(u, v):
            w = math.sin(math.pi * u) ** 0.8 * (1 - 0.4 * u) * lg * 0.26 * (1 + 0.12 * math.sin(u * 22))
            return P + d * u * lg + lat * (v - .5) * 2 * w + Vector((0, -0.06 * lg * math.sin(math.pi * u) - abs(v - .5) * 0.05 * lg, 0.10 * lg * math.sin(u * 3)))
        _grille(par, vert, 24, 6, f, nom='feuille', epais=0.003)
        O._tube(par, fer, [f(i / 12, 0.5) + Vector((0, -0.004, 0)) for i in range(13)], [0.006, 0.001], 24, 6)
    for pos, dx, dz, lg in (((0.05, 0, 0.55), 1, 0.7, 0.26), ((0.0, 0, 0.85), -1, 0.5, 0.30), ((0.04, 0, 1.15), 1, 0.9, 0.22),
                            ((0.02, 0, 0.36), -1, 0.9, 0.20)):
        feuille(R, pos, dx, dz, lg)
    for x0, z0, s, r in ((0.10, 1.18, 1, 0.07), (-0.08, 0.72, -1, 0.06)):
        O._tube(R, fer, [(x, 0, z) for x, z in _spirale((x0 + s * 0.02, z0), r, math.pi / 2 + s * 1.2, -s, 1.4, 30)], [0.008, 0.003], 60, 8)
    # la crosse qui se penche
    C = _vide(R, (0.02, 0, 1.56))
    O._tube(C, fer, [(0, 0, 0), (-0.06, 0, 0.17), (-0.21, 0, 0.23), (-0.34, 0, 0.17), (-0.37, 0, 0.07)], [0.015, 0.012, 0.009], 50, 12)
    feuille(C, (-0.10, 0, 0.20), 0.6, 1, 0.17)
    O._tube(C, fer, [(x, 0, z) for x, z in _spirale((-0.02, 0.215), 0.055, 3.6, -1, 1.4, 30)], [0.007, 0.003], 60, 8)
    F = _vide(C, (-0.37, 0, 0.07))
    O._tour(F, vert, [(0.001, 0.035), (0.03, 0.03), (0.055, 0.005), (0.06, -0.015)], 40, module=lambda t, i: 1 + 0.10 * math.cos(6 * t))
    abat = _m('petale', (0.55, 0.16, 0.02), 0.35, 0, Transmission_Weight=0.55, IOR=1.2,
              Emission_Color=(1.0, 0.42, 0.06, 1), Emission_Strength=1.3)

    def petale(a, v, ouv):
        pointe = math.cos(6 * a)
        r = 0.045 + 0.075 * v ** 0.45 + ouv * 0.09 * v ** 3 + 0.012 * pointe * v
        z = -0.01 - 0.215 * v - 0.035 * v ** 2 * pointe + ouv * 0.030 * v ** 3
        return Vector((r * math.cos(a), r * math.sin(a), z))
    nu, nv = 96, 20
    fleur = _grille(F, abat, nu, nv, lambda u, v: petale(TAU * u, v, 0.3), nom='fleur')
    nerfs = []
    for k in range(6):
        for dec, e in ((0.0, 0.005), (0.52, 0.0035)):
            a = TAU * k / 6 + dec
            o = O._tube(F, fer, [petale(a, i / 16, 0.3) for i in range(17)], e, 17, 6, 'nerf')
            nerfs.append((o, a, e))
    coeur = _lueur('coeur', (1.0, 0.72, 0.30), 14)
    O._sphere(F, coeur, 0.035, (0, 0, -0.15), 20, 14, (1, 1, 1.25))
    O._tube(F, fer, [(0, 0, 0), (0, 0, -0.12)], 0.004, 2, 6)
    feu = _lampe(F, (0, 0, -0.23), 4.0, (1.0, 0.55, 0.15), 0.04)
    pollen = _grains(F, _lueur('pollen', (1.0, 0.68, 0.18), 8), random.Random(3), 34, 0.0055, ((-0.12, 0.12), (-0.12, 0.10), (-0.34, -0.24)))
    _D[R.name] = dict(C=C, F=F, fleur=fleur, nerfs=nerfs, petale=petale, nu=nu, nv=nv, abat=abat, feu=feu, pollen=pollen)
    return R


def campanule_action(R, n):
    d = _D[R.name]
    petale, nu, nv = d['petale'], d['nu'], d['nv']
    pl = lambda u: _phase(u, 0.14, 0.46) * (1 - _phase(u, 0.74, 0.96))            # elle s'incline
    ouv = lambda u: _phase(u, 0.34, 0.54) * (1 - _phase(u, 0.74, 0.90))
    _anim(d['C'], n, lambda u: Euler((0, -0.62 * pl(u) + 0.08 * _cloche(u, 0.02, 0.16), 0)), 'rotation_euler')
    _anim(d['F'], n, lambda u: Euler((0, 0.20 * pl(u) + 0.12 * math.sin(u * 40) * _cloche(u, 0.76, 1.0), 0)), 'rotation_euler')
    _formes(d['fleur'], n, lambda i: [petale(TAU * a / nu, b / nv, ouv(i / n)) for b in range(nv + 1) for a in range(nu + 1)])
    for o, a, e in d['nerfs']:
        def forme(i):
            v, f = [], []
            O._tube_data(v, f, [petale(a, k / 16, ouv(i / n)) for k in range(17)], e, 6)
            return v
        _formes(o, n, forme)
    _lum(d['abat'], n, lambda u: 0.35 + 0.65 * ouv(u))
    _energie(d['feu'], n, lambda u: 2.5 + 7 * ouv(u))
    for o in d['pollen']:
        p0 = o.location.copy()
        ph = (p0.x * 7.3 + p0.y * 3.1) % 1.0
        t = lambda u, ph=ph: (u - 0.46 - ph * 0.22) / 0.34
        _anim(o, n, lambda u: p0 + Vector((0.03 * math.sin(t(u) * 7 + ph * 9), 0, -0.34 * max(0, min(1, t(u))))))
        _anim(o, n, lambda u: Vector((1, 1, 1)) * (math.sin(math.pi * t(u)) if 0 < t(u) < 1 else 0.0003), 'scale')


# ---------------------------------------------------------------- catalogue

MERVEILLES = {}


def _m_(ident, faire, action, etiquette, son, effet, lieu, **k):
    d = dict(etiquette=etiquette, famille='décor insolite', faire=faire, action=action, images=32, cadence=11,
             boucle='boucle', son=son, effet=effet, lieu=lieu)
    d.update(k)
    MERVEILLES[ident] = d


_m_('gargouille-baille', gargouille_baille, gargouille_baille_action, 'La gargouille bâille.', 'long bâillement caverneux',
    'buée froide', 'palier de la deuxième galerie', az=24, el=3, pose=0.55, marge=1.05)
_m_('gargouille-innocente', gargouille_innocente, gargouille_innocente_action, "Elle n'a rien fait. Rien du tout.",
    'petit air sifflé', "croches d'or", 'en haut du grand escalier', az=-8, el=8, pose=0.62)
_m_('armure-dort', armure, armure_action, "L'armure dort debout.", 'ronflement de ferraille, puis clac', 'bulle de sommeil',
    'vestibule', az=-42, el=8, pose=0.58)
_m_('porte-manteau', porte_manteau, porte_manteau_action, 'Le porte-manteau salue.', 'craquement de bois poli', '',
    "à côté de la porte d'entrée", az=4, el=8, pose=0.52)
_m_('horloge-penchee', horloge_penchee, horloge_penchee_action, "L'horloge penche. Le temps aussi.", 'tic… tac… boïng',
    '', 'fond du couloir', az=10, el=6, pose=0.25)
_m_('dragon-chauffe', dragon, dragon_action, 'Le chauffe-pieds ronronne.', 'ronronnement et crépitement', 'braises et fumée',
    'devant la cheminée', az=14, el=16, pose=0.68, cadence=10)
_m_('campanule', campanule, campanule_action, "Le lampadaire s'incline pour éclairer.", 'tintement de clochette',
    'pollen lumineux', 'coin de lecture', az=0, el=6, pose=0.6)
