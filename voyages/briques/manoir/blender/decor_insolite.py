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

def _pierre_usee(nom='gres_use'):
    """Pierre vieillie : veines, fissures, mousse sur les dessus, lichen, traits de ciseau."""
    m = _m(nom, (0.3, 0.27, 0.21), 0.86)
    nt = m.node_tree
    N, L = nt.nodes.new, nt.links.new
    b = nt.nodes['Principled BSDF']
    co = N('ShaderNodeTexCoord').outputs['Object']

    def bruit(e, d, r, ech=None):
        t = N('ShaderNodeTexNoise')
        t.inputs['Scale'].default_value, t.inputs['Detail'].default_value, t.inputs['Roughness'].default_value = e, d, r
        v = co
        if ech:
            mp = N('ShaderNodeMapping')
            mp.inputs['Scale'].default_value = ech
            mp.inputs['Rotation'].default_value = (0.4, 0.5, 0.3)
            L(co, mp.inputs['Vector'])
            v = mp.outputs['Vector']
        L(v, t.inputs['Vector'])
        return t.outputs['Fac']

    def voro(e, trait='F1', tord=0.0):
        t = N('ShaderNodeTexVoronoi')
        t.feature = trait
        t.inputs['Scale'].default_value = e
        v = co
        if tord:
            nz = N('ShaderNodeTexNoise')
            nz.inputs['Scale'].default_value = 9
            L(co, nz.inputs['Vector'])
            ad = N('ShaderNodeVectorMath')
            ad.operation = 'MULTIPLY_ADD'
            L(nz.outputs['Color'], ad.inputs[0])
            ad.inputs[1].default_value = (tord,) * 3
            L(co, ad.inputs[2])
            v = ad.outputs[0]
        L(v, t.inputs['Vector'])
        return t.outputs['Distance']

    def entre(src, a, b_, x=0.0, y=1.0):
        r = N('ShaderNodeMapRange')
        r.interpolation_type = 'SMOOTHSTEP'
        L(src, r.inputs['Value'])
        r.inputs['From Min'].default_value, r.inputs['From Max'].default_value = a, b_
        r.inputs['To Min'].default_value, r.inputs['To Max'].default_value = x, y
        return r.outputs['Result']

    def mele(fac, a, col):
        x = N('ShaderNodeMix')
        x.data_type = 'RGBA'
        L(fac, x.inputs[0])
        L(a, x.inputs[6])
        x.inputs[7].default_value = (*col, 1)
        return x.outputs[2]

    def fois(a, b_):
        x = N('ShaderNodeMath')
        x.operation = 'MULTIPLY'
        L(a, x.inputs[0])
        if isinstance(b_, float):
            x.inputs[1].default_value = b_
        else:
            L(b_, x.inputs[1])
        return x.outputs[0]
    rp = N('ShaderNodeValToRGB')
    el = rp.color_ramp.elements
    el.new(0.5)
    for e, (p, c) in zip(el, ((0.34, (0.055, 0.050, 0.045)), (0.50, (0.22, 0.19, 0.145)), (0.68, (0.43, 0.37, 0.27)))):
        e.position, e.color = p, (*c, 1)
    L(bruit(9, 10, 0.72), rp.inputs['Fac'])
    col = rp.outputs['Color']
    fissure = entre(voro(7.0, 'DISTANCE_TO_EDGE', 0.09), 0.004, 0.022, 1.0, 0.0)
    fissure = fois(fissure, entre(bruit(5, 3, 0.5), 0.42, 0.56))
    col = mele(fissure, col, (0.012, 0.010, 0.008))
    geo = N('ShaderNodeNewGeometry')
    sx = N('ShaderNodeSeparateXYZ')
    L(geo.outputs['Normal'], sx.inputs[0])
    dessus = entre(sx.outputs['Z'], 0.15, 0.85)
    mousse = fois(dessus, entre(bruit(13, 9, 0.75), 0.46, 0.56))
    col = mele(mousse, col, (0.060, 0.125, 0.012))
    lich = fois(entre(voro(34, 'F1', 0.05), 0.22, 0.36, 1.0, 0.0), entre(bruit(6, 4, 0.6), 0.52, 0.60))
    col = mele(lich, col, (0.62, 0.42, 0.10))
    L(col, b.inputs['Base Color'])

    def relief(h, force, dist, avant=None):
        bp = N('ShaderNodeBump')
        bp.inputs['Strength'].default_value, bp.inputs['Distance'].default_value = force, dist
        L(h, bp.inputs['Height'])
        if avant:
            L(avant, bp.inputs['Normal'])
        return bp.outputs['Normal']
    n1 = relief(bruit(45, 6, 0.65), 0.9, 0.010)
    n2 = relief(bruit(30, 2, 0.5, (1.0, 5.0, 0.35)), 0.55, 0.006, n1)          # coups de ciseau
    n3 = relief(entre(fissure, 0, 1, 1.0, 0.0), 1.0, 0.012, n2)
    n4 = relief(mousse, 0.8, 0.008, n3)
    L(n4, b.inputs['Normal'])
    return m


def _ebreche(o, force=0.016, taille=0.055):
    t = bpy.data.textures.new('ec', 'VORONOI')
    t.noise_scale = taille
    d = o.modifiers.new('ec', 'DISPLACE')
    d.texture, d.strength, d.mid_level = t, force, 0.35
    d.texture_coords = 'OBJECT'
    return o


def _bras_vers(bras, n, f, coude, main):
    """Anime un bras à deux segments : f(u) = 0 au repos, 1 bras levé (coude et main aux points donnés)."""
    P, Q, E, C, H = bras
    q1 = (C - E).rotation_difference(Vector(coude) - E)
    q2 = q1.inverted() @ (H - C).rotation_difference(Vector(main) - Vector(coude))
    un = Vector((0, 0, 0)).to_track_quat('Z', 'Y')
    un.identity()
    _anim(P, n, lambda u: un.slerp(q1, f(u)), 'rotation_quaternion')
    _anim(Q, n, lambda u: un.slerp(q2, f(u)), 'rotation_quaternion')


def _acier_grave(nom='acier_g'):
    """Acier patiné : bruni dans les creux, reflets dorés, rinceaux gravés."""
    m = _m(nom, (0.25, 0.22, 0.18), 0.3, 1)
    nt = m.node_tree
    N, L = nt.nodes.new, nt.links.new
    b = nt.nodes['Principled BSDF']
    co = N('ShaderNodeTexCoord').outputs['Object']
    br = N('ShaderNodeTexNoise')
    br.inputs['Scale'].default_value, br.inputs['Detail'].default_value, br.inputs['Roughness'].default_value = 8, 10, 0.7
    L(co, br.inputs['Vector'])
    on = N('ShaderNodeTexWave')
    on.wave_type = 'RINGS'
    on.inputs['Scale'].default_value, on.inputs['Distortion'].default_value = 7, 14.0
    on.inputs['Detail'].default_value = 2
    L(co, on.inputs['Vector'])
    gr = N('ShaderNodeMapRange')
    L(on.outputs['Fac'], gr.inputs['Value'])
    gr.inputs['From Min'].default_value, gr.inputs['From Max'].default_value = 0.44, 0.56
    rp = N('ShaderNodeValToRGB')
    el = rp.color_ramp.elements
    el.new(0.5)
    for e, (p, c) in zip(el, ((0.38, (0.055, 0.032, 0.020)), (0.50, (0.20, 0.18, 0.16)), (0.64, (0.48, 0.38, 0.22)))):
        e.position, e.color = p, (*c, 1)
    L(br.outputs['Fac'], rp.inputs['Fac'])
    mx = N('ShaderNodeMix')
    mx.data_type, mx.blend_type = 'RGBA', 'MULTIPLY'
    mx.inputs[0].default_value = 0.6
    L(rp.outputs['Color'], mx.inputs[6])
    mr = N('ShaderNodeMapRange')
    L(gr.outputs['Result'], mr.inputs['Value'])
    mr.inputs['To Min'].default_value, mr.inputs['To Max'].default_value = 0.35, 1.3
    cc = N('ShaderNodeCombineColor')
    for i in range(3):
        L(mr.outputs['Result'], cc.inputs[i])
    L(cc.outputs[0], mx.inputs[7])
    L(mx.outputs[2], b.inputs['Base Color'])
    ru = N('ShaderNodeMapRange')
    L(br.outputs['Fac'], ru.inputs['Value'])
    ru.inputs['From Min'].default_value, ru.inputs['From Max'].default_value = 0.35, 0.65
    ru.inputs['To Min'].default_value, ru.inputs['To Max'].default_value = 0.52, 0.18
    L(ru.outputs['Result'], b.inputs['Roughness'])
    bp = N('ShaderNodeBump')
    bp.inputs['Strength'].default_value, bp.inputs['Distance'].default_value = 0.7, 0.004
    L(gr.outputs['Result'], bp.inputs['Height'])
    L(bp.outputs['Normal'], b.inputs['Normal'])
    return m


def _bulle_irisee():
    m = _m('bulle_i', (0.9, 0.95, 1.0), 0.0, 0, Transmission_Weight=1.0, IOR=1.12)
    nt = m.node_tree
    N, L = nt.nodes.new, nt.links.new
    b = nt.nodes['Principled BSDF']
    b.inputs['Thin Film Thickness'].default_value = 430
    lw = N('ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = 0.35
    co = N('ShaderNodeTexCoord').outputs['Object']
    br = N('ShaderNodeTexNoise')
    br.inputs['Scale'].default_value, br.inputs['Distortion'].default_value = 14, 1.5
    L(co, br.inputs['Vector'])
    rp = N('ShaderNodeValToRGB')
    el = rp.color_ramp.elements
    for _ in range(3):
        el.new(0.5)
    for e, (p, c) in zip(el, ((0.34, (0.05, 0.4, 1.0)), (0.43, (0.0, 0.9, 0.7)), (0.50, (0.9, 0.8, 0.1)),
                              (0.57, (1.0, 0.15, 0.5)), (0.66, (0.4, 0.15, 1.0)))):
        e.position, e.color = p, (*c, 1)
    L(br.outputs['Fac'], rp.inputs['Fac'])
    L(rp.outputs['Color'], b.inputs['Emission Color'])
    pw = N('ShaderNodeMath')
    pw.operation = 'POWER'
    L(lw.outputs['Facing'], pw.inputs[0])
    pw.inputs[1].default_value = 2.2
    mu = N('ShaderNodeMath')
    mu.operation = 'MULTIPLY_ADD'
    L(pw.outputs[0], mu.inputs[0])
    mu.inputs[1].default_value, mu.inputs[2].default_value = 2.2, 0.04
    L(mu.outputs[0], b.inputs['Emission Strength'])
    return m


def _gargouille(nom, graine):
    R = O._racine(nom)
    p = _pierre_usee()
    sombre = _m('gueule', (0.09, 0.012, 0.012), 0.6)
    corne = _pierre('corne', (0.05, 0.043, 0.035), (0.16, 0.13, 0.09))
    g = random.Random(graine)
    # socle mouluré, avec sa frise sculptée et un éclat manquant
    O._tour(R, p, [(0.36, 0), (0.37, 0.03), (0.33, 0.05), (0.31, 0.10), (0.34, 0.115), (0.34, 0.14), (0.001, 0.145)], 8,
            rot=(0, 0, math.pi / 8), angle=30)
    for k in range(5):
        cx = -0.20 + k * 0.10
        O._tube(R, p, [(cx + x, -0.300, z) for x, z in _spirale((0, 0.076), 0.030, 1.5 if k % 2 else 1.6, 1 if k % 2 else -1, 1.4, 20)],
                [0.009, 0.004], 30, 6)
    corps = [('b', (0, 0.07, 0.33), 0.15, (1, 0.9, 1.05)), ('b', (0, 0.04, 0.48), 0.145, (1.15, 0.85, 1.0)),
             ('m', [(0, 0.04, 0.5), (0, 0.0, 0.62)], [0.09, 0.07]),
             ('m', [(0, 0.17, 0.27), (0.20, 0.20, 0.17), (0.31, 0.02, 0.17), (0.28, -0.16, 0.20), (0.33, -0.22, 0.26)],
              [0.05, 0.04, 0.03, 0.022, 0.012])]
    for i in range(6):                                                           # les côtes et l'échine
        corps.append(('b', (0, 0.19 - 0.006 * (i - 3) ** 2, 0.27 + i * 0.060), 0.026))
    for s in (-1, 1):
        for i in range(3):
            corps.append(('m', [(s * 0.035, -0.085, 0.43 - i * 0.045), (s * 0.12, -0.045, 0.42 - i * 0.045)], [0.015, 0.010]))
        corps += [('m', [(s * 0.012, -0.07, 0.52), (s * 0.09, -0.085, 0.51), (s * 0.15, -0.02, 0.52)], [0.038, 0.050, 0.03]),
                  ('m', [(s * 0.10, 0.08, 0.30), (s * 0.20, -0.14, 0.42)], [0.095, 0.060]),
                  ('b', (s * 0.20, -0.14, 0.42), 0.064),
                  ('m', [(s * 0.20, -0.14, 0.42), (s * 0.17, -0.09, 0.19)], [0.058, 0.036]),
                  ('m', [(s * 0.17, -0.09, 0.19), (s * 0.18, -0.20, 0.165)], [0.042, 0.038]),
                  ('b', (s * 0.15, 0.02, 0.50), 0.070)]
        for k in (-1, 0, 1):
            corps += [('m', [(s * 0.18 + k * 0.038, -0.20, 0.17), (s * 0.18 + k * 0.054, -0.28, 0.152)], [0.025, 0.018])]
            O._tube(R, corne, [(s * 0.18 + k * 0.054, -0.283, 0.165), (s * 0.18 + k * 0.060, -0.318, 0.142)],
                    [0.013, 0.001], 5, 8)
    _ebreche(_sculpte(R, p, corps, 0.0075, 2))

    def membre(par, pts, rays, voxel=0.005, extra=()):
        return _ebreche(_sculpte(par, p, [('m', pts, rays)] + list(extra), voxel, 1), 0.008, 0.035)

    def bras(s):
        E = Vector((s * 0.165, 0.0, 0.50))
        C = Vector((s * 0.115, -0.10, 0.34))
        H = Vector((s * 0.065, -0.17, 0.19))
        P = _vide(R, E)
        P.rotation_mode = 'QUATERNION'
        membre(P, [(0, 0, 0), C - E], [0.056, 0.036], extra=[('b', C - E, 0.040)])
        Q = _vide(P, C - E)
        Q.rotation_mode = 'QUATERNION'
        h = H - C
        f = [('b', h, 0.040, (1, 0.9, 0.8))]
        for k in (-1.5, -0.5, 0.5, 1.5):
            f.append(('m', [h, h + Vector((k * 0.024, -0.052, -0.018)), h + Vector((k * 0.028, -0.068, -0.042))], [0.017, 0.014, 0.008]))
        membre(Q, [(0, 0, 0), h], [0.040, 0.028], 0.004, f)
        return P, Q, E, C, H
    brasG, brasD = bras(-1), bras(1)
    ailes = []
    for s in (-1, 1):
        A = _vide(R, (s * 0.08, 0.14, 0.48), (0, 0, s * 0.55))
        doigts = [(0.20, 0.30), (0.40, 0.18), (0.42, -0.03), (0.30, -0.20), (0.12, -0.24)]
        bord = [(0.0, 0.0), (0.08, 0.20)]
        for (a, b), (c, d) in zip(doigts, doigts[1:]):
            bord += [(a, b), ((a + c) / 2 * 0.76, (b + d) / 2 * 0.82)]
        bord += [doigts[-1], (0.02, -0.10)]
        if s > 0:                                                     # une aile est ébréchée
            bord[3:4] = [(0.17, 0.20), (0.22, 0.13)]
        _extrude(A, p, [(s * a * 0.82, b * 0.82) for a, b in bord], 0.014, 'voile', 0.005)
        for a, b in doigts:
            O._tube(A, p, [(0, -0.007, 0), (s * a * 0.41, -0.014, b * 0.41 + 0.05), (s * a * 0.82, -0.008, b * 0.82)], [0.028, 0.007], 12, 8)
            O._tube(A, corne, [(s * a * 0.82, -0.008, b * 0.82), (s * a * 0.88, -0.014, b * 0.86 + 0.012)], [0.008, 0.001], 4, 6)
        ailes.append(A)
    # la tête
    T = _vide(R, (0, -0.02, 0.66))
    tete = [('b', (0, 0, 0.065), 0.122, (1.05, 0.95, 0.95)), ('b', (0, -0.085, 0.052), 0.058, (1.25, 0.9, 0.62)),
            ('b', (0, -0.142, 0.070), 0.027, (1.2, 0.9, 0.9)),
            ('m', [(-0.095, -0.088, 0.135), (-0.04, -0.128, 0.112), (0, -0.115, 0.098), (0.04, -0.128, 0.112), (0.095, -0.088, 0.135)],
             [0.014, 0.027, 0.018, 0.027, 0.014])]
    for s in (-1, 1):
        tete += [('b', (s * 0.074, -0.082, 0.038), 0.040), ('m', [(s * 0.10, 0.01, 0.08), (s * 0.22, 0.03, 0.125)], [0.043, 0.016]),
                 ('b', (s * 0.020, -0.150, 0.062), 0.015)]
        for i in range(2):       # rides du front
            tete.append(('m', [(s * 0.005, -0.112 + i * 0.012, 0.142 + i * 0.022), (s * 0.075, -0.088 + i * 0.012, 0.152 + i * 0.020)],
                         [0.008, 0.005]))
        _extrude(T, p, [(s * 0.09, 0.03), (s * 0.21, 0.07), (s * 0.33, 0.20), (s * 0.24, 0.16), (s * 0.20, 0.175), (s * 0.09, 0.12)], 0.018,
                 'oreille', 0.006, (0, 0.02, 0))
        O._tube(T, p, [(s * 0.10, 0.0, 0.07), (s * 0.19, 0.004, 0.105), (s * 0.28, 0.014, 0.175)], [0.014, 0.003], 14, 7)
        O._tube(T, corne, [(s * 0.055, -0.01, 0.165), (s * 0.095, 0.0, 0.235), (s * 0.085, 0.055, 0.285), (s * 0.055, 0.085, 0.27)],
                [0.030, 0.018, 0.002], 24, 10)
        for i in range(4):
            O._anneau(T, corne, 0.026 - i * 0.005, 0.006, 0.006, (s * (0.066 + i * 0.009), -0.007 + i * 0.004, 0.183 + i * 0.019), (0, s * 0.5, 0), 16)
    for i in range(7):   # la crinière en boucles de pierre
        cx = (i - 3) * 0.032
        tete.append(('m', [(cx, -0.055 + abs(i - 3) * 0.012, 0.180 - abs(i - 3) * 0.008), (cx * 1.3, 0.03, 0.195 - abs(i - 3) * 0.012),
                           (cx * 1.4, 0.105, 0.11)], [0.015, 0.017, 0.008]))
    _ebreche(_sculpte(T, p, tete, 0.0045, 1, 'tete'), 0.006, 0.03)
    yeux, paup, pup = [], [], []
    oeil = _pierre('oeil_p', (0.35, 0.31, 0.24), (0.62, 0.55, 0.42))
    for s in (-1, 1):
        c = Vector((s * 0.048, -0.110, 0.085))
        O._sphere(T, oeil, 0.023, c, 20, 14)
        P = _vide(T, c)
        O._sphere(P, _m('pup', (0.006, 0.004, 0.002), 0.08), 0.008, (0, -0.021, 0), 12, 8, (1, 0.45, 1))
        pup.append(P)
        L = _vide(T, c)
        _grille(L, p, 16, 10, lambda u, v: Vector((math.cos(math.pi * u) * 0.029,
                -math.sin(math.pi * u) * 0.029 * math.cos(v * 1.45), math.sin(math.pi * u) * 0.029 * math.sin(v * 1.45))),
                nom='paupiere', epais=0.006)
        paup.append(L)
    J = _vide(T, (0, -0.01, 0.01))                                   # la mâchoire
    _ebreche(_sculpte(J, p, [('b', (0, -0.075, -0.012), 0.060, (1.2, 1.0, 0.45)), ('b', (0, -0.115, -0.01), 0.025, (1.7, 0.9, 0.7)),
                             ('m', [(0, -0.115, -0.025), (0, -0.125, -0.075)], [0.016, 0.003])],
                      0.0045, 1, 'machoire'), 0.005, 0.03)
    ivoire = _pierre('croc_p', (0.45, 0.38, 0.24), (0.75, 0.66, 0.45))
    for s in (-1, 1):
        O._tube(J, ivoire, [(s * 0.040, -0.122, 0.0), (s * 0.042, -0.130, 0.032)], [0.010, 0.001], 4, 8)
        O._tube(T, ivoire, [(s * 0.028, -0.138, 0.044), (s * 0.028, -0.144, 0.014)], [0.010, 0.001], 4, 8)
        for k in (1, 2):
            O._tube(J, ivoire, [(s * 0.012 * k, -0.138, 0.0), (s * 0.012 * k, -0.140, 0.012)], [0.005, 0.001], 3, 6)
    O._sphere(J, sombre, 0.045, (0, -0.082, 0.014), 16, 10, (1.25, 1.1, 0.25))
    O._sphere(J, _m('langue_g', (0.35, 0.05, 0.06), 0.4), 0.028, (0, -0.09, 0.010), 14, 8, (1.0, 1.4, 0.28))
    O._sphere(T, sombre, 0.046, (0, -0.062, 0.002), 18, 12, (1.15, 1.0, 0.8))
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
    b = lambda u: _phase(u, 0.14, 0.36) * (1 - _phase(u, 0.74, 0.90))          # la gueule
    m = lambda u: _phase(u, 0.38, 0.52) * (1 - _phase(u, 0.68, 0.80))          # la main, après
    tape = lambda u: 0.14 * abs(math.sin((u - 0.52) * 38)) * (1 if 0.52 < u < 0.68 else 0)
    _anim(d['T'], n, lambda u: Euler((-0.40 * b(u), 0.16 * b(u), 0.05 * math.sin(u * 40) * _cloche(u, 0.86, 1.0))), 'rotation_euler')
    _anim(d['J'], n, lambda u: Euler((1.25 * b(u) + 0.14 * abs(math.sin(u * 60)) * _cloche(u, 0.88, 0.99), 0, 0)), 'rotation_euler')
    for L in d['paup']:
        _anim(L, n, lambda u: Euler((-0.55 + 0.35 * _phase(u, 0.03, 0.14) * (1 - _phase(u, 0.9, 1.0)) + 1.15 * _phase(u, 0.14, 0.30) * (1 - _phase(u, 0.78, 0.90)), 0, 0)), 'rotation_euler')
    _bras_vers(d['brasD'], n, lambda u: max(0.0, m(u) - tape(u)), (0.27, -0.10, 0.50), (0.17, -0.19, 0.64))
    for s, A in zip((-1, 1), d['ailes']):
        _anim(A, n, lambda u, s=s: Euler((0, -s * 0.70 * b(u), s * (0.55 - 0.75 * b(u)))), 'rotation_euler')
        _anim(A, n, lambda u: Vector((1, 1, 1)) * (1 + 0.24 * b(u)), 'scale')
    _monte(d['air'], n, random.Random(2), 0.30, 0.36, 0.82, 0.05)


def gargouille_innocente():
    R, d = _gargouille('gargouille-innocente', 2)
    d['bouche'] = O._anneau(d['T'], _pierre('levres'), 0.016, 0.016, 0.013, (0, -0.150, 0.018), (math.pi / 2, 0, 0), 24)
    d['J'].scale = (0.9, 0.9, 0.9)
    d['notes'] = [_note(R, _lueur('note%d' % i, c, 2.2), (0.25, -0.15, 0.7))
                  for i, c in enumerate(((1.0, 0.45, 0.04), (0.10, 0.75, 0.90), (0.95, 0.15, 0.35)))]
    for N_ in d['notes']:
        N_.scale = (1.4, 1.4, 1.4)
    return R


def gargouille_innocente_action(R, n):
    d = _D[R.name]
    v = lambda u: _phase(u, 0.24, 0.34) * (1 - _phase(u, 0.86, 0.96))       # « qui, moi ? »
    _anim(d['T'], n, lambda u: Euler((-0.25 * v(u), 0.14 * v(u), 0.85 * v(u))), 'rotation_euler')
    for P in d['pup']:
        _anim(P, n, lambda u: Euler((-0.55 * _phase(u, 0.18, 0.24) * (1 - _phase(u, 0.92, 1.0)), 0,
                                     0.4 * _phase(u, 0.18, 0.24) - 1.0 * _phase(u, 0.40, 0.48) + 0.6 * _phase(u, 0.9, 1.0))), 'rotation_euler')
    for L in d['paup']:
        _anim(L, n, lambda u: Euler((-0.45 + 1.25 * _cloche(u, 0.10, 0.20), 0, 0)), 'rotation_euler')
    _anim(d['bouche'], n, lambda u: Vector((1, 1, 1)) * max(0.0003, v(u)), 'scale')
    _anim(d['J'], n, lambda u: Euler((0.06 * v(u), 0, 0)), 'rotation_euler')
    for bras in (d['brasG'], d['brasD']):
        bras[0].rotation_mode = 'XYZ'
    _anim(d['brasG'][0], n, lambda u: Euler((0, 0, 0.10 * math.sin(u * 40) * v(u))), 'rotation_euler')
    for i, N_ in enumerate(d['notes']):
        t = lambda u, i=i: (u - 0.36 - i * 0.13) / 0.34
        k = lambda u, t=t: max(0, min(1, t(u)))
        _anim(N_, n, lambda u: Vector((0.18 + 0.20 * k(u) + 0.03 * math.sin(k(u) * 9 + i), -0.14, 0.70 + 0.34 * k(u))))
        _anim(N_, n, lambda u: Vector((1, 1, 1)) * (1.5 * math.sin(math.pi * k(u)) ** 0.5 if 0 < t(u) < 1 else 0.0003), 'scale')


# ---------------------------------------------------------------- l'armure qui dort debout

def armure():
    R = O._racine('armure-dort')
    acier = _acier_grave()
    cuir = M.uni('cuir_arm', (0.16, 0.045, 0.014), 0.55, 0, 0.6, 180)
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
    # cuirs : baudrier, tassettes, sangles à boucles
    def sangle(par, pts, larg=0.022):
        O._tube(par, cuir, pts, larg, 30, 8, aplati=0.3)
    sangle(B, [(-0.19, -0.115, 0.34), (-0.05, -0.192, 0.22), (0.07, -0.180, 0.11), (0.165, -0.11, 0.035)], 0.026)
    for t, pt in enumerate(((-0.12, -0.165, 0.28), (-0.01, -0.193, 0.18), (0.09, -0.170, 0.09))):
        O._sphere(B, or_, 0.016, (pt[0], pt[1] - 0.012, pt[2]), 12, 8, (1, 0.6, 1))
    O._anneau(B, or_, 0.030, 0.012, 0.010, (-0.05, -0.205, 0.22), (math.pi / 2, 0, 0), 24)
    for s in (-1, 1):
        for i in range(3):
            x = s * (0.045 + i * 0.062)
            yy = -0.19 + 0.018 * i * i
            sangle(R, [(x, yy * 0.95, 0.99), (x * 1.08, yy - 0.012, 0.87), (x * 1.12, yy - 0.006, 0.76)], 0.020)
            O._sphere(R, or_, 0.015, (x * 1.12, yy - 0.016, 0.755), 12, 8, (1, 0.5, 1.4))
    for x in (-0.13, 0.13):
        for z, r in ((0.40, 0.080), (0.20, 0.062)):
            O._anneau(R, cuir, r, 0.022, 0.008, (x, 0.02, z), seg=32)
        for sx, a0 in ((-1, 2.0), (1, 1.1)):
            O._tube(R, or_, [(x + qx, -0.062 - 0.012, z) for qx, z in _spirale((sx * 0.022, 0.72), 0.026, a0, sx, 1.3, 22)], [0.004, 0.0015], 30, 6)
    for s in (-1, 1):
        for c_, a0, r in (((0.105, 0.17), 2.4, 0.045), ((0.075, 0.10), 0.5, 0.032)):
            pts = _spirale((s * c_[0], c_[1]), r, a0 if s > 0 else math.pi - a0, s, 1.4, 26)
            O._tube(B, or_, [(x, -0.72 * math.sqrt(max(0, (0.16 + z * 0.34) ** 2 - x * x)) - 0.006, z) for x, z in pts], [0.0045, 0.0015], 40, 6)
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
    # la bulle de sommeil : une bulle de savon au bord du casque
    bu = _vide(T, (0.115, -0.125, 0.085))
    O._sphere(bu, _bulle_irisee(), 0.072, (0.062, -0.035, 0.0), 40, 28)
    eclats = _grains(R, _lueur('eclat', (0.25, 0.8, 1.0), 4), random.Random(9), 22, 0.010,
                     ((0.17, 0.26), (-0.42, -0.34), (1.44, 1.56)), 'eclat')
    for o in eclats:
        o['hors_cadre'] = True
    _D[R.name] = dict(B=B, T=T, V=V, bu=bu, bras=bras, H=H, eclats=eclats)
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
    # chaque ronflement soulève la visière ; au réveil elle claque grande ouverte
    ronfle = lambda u: max(0.0, -math.sin(u * TAU * 3)) * (_phase(u, 0.05, 0.2) * (u < 0.66))
    _anim(d['V'], n, lambda u: Euler((-0.55 * ronfle(u) - 0.85 * _phase(u, 0.69, 0.72) * (1 - _phase(u, 0.82, 0.85)), 0, 0)), 'rotation_euler')
    gonfle = lambda u: (_phase(u, 0.08, 0.64) * (1 + 0.22 * ronfle(u)) * 1.25) if u < 0.70 else 0.0
    _anim(d['bu'], n, lambda u: Vector((1, 1, 1)) * max(0.0003, gonfle(u)), 'scale')
    for i, o in enumerate(d['eclats']):
        p0, a_ = o.location.copy(), i * 2.4
        t = lambda u: (u - 0.70) / 0.18
        _anim(o, n, lambda u: p0 + Vector((math.cos(a_), 0, math.sin(a_))) * (0.03 + 0.16 * max(0, min(1, t(u)))))
        _anim(o, n, lambda u: Vector((1, 1, 1)) * (1 - t(u) if 0 <= t(u) < 1 else 0.0003), 'scale')
    _anim(d['H'], n, lambda u: Euler((0, 0.07 * dodo(u), 0)), 'rotation_euler')


# ---------------------------------------------------------------- le porte-manteau qui salue

def _paires(pts, v):
    for (a, x), (b, y) in zip(pts, pts[1:]):
        if v <= b:
            return x + (y - x) * _doux((v - a) / (b - a))
    return pts[-1][1]


def porte_manteau():
    R = O._racine('porte-manteau')
    bois = M.bois('acajou', 'z')
    laiton = M.metal('laiton')
    for i in range(3):
        a = TAU * i / 3 + math.pi / 2
        d = Vector((math.cos(a), math.sin(a), 0))
        O._tube(R, bois, [Vector((0, 0, 0.46)), d * 0.10 + Vector((0, 0, 0.32)), d * 0.18 + Vector((0, 0, 0.07)),
                          d * 0.31 + Vector((0, 0, 0.038)), d * 0.36 + Vector((0, 0, 0.10)), d * 0.30 + Vector((0, 0, 0.13))],
                [0.044, 0.033, 0.028, 0.026, 0.020, 0.013], 48, 14)
    O._tour(R, bois, [(0.04, 0.38), (0.066, 0.45), (0.032, 0.54), (0.055, 0.66), (0.062, 0.74), (0.032, 0.86), (0.048, 0.90), (0.030, 0.95)], 28)
    O._tour(R, laiton, [(0.033, 0.945), (0.050, 0.96), (0.033, 0.975)], 28)
    H = _vide(R, (0, 0, 0.96))                                           # la taille : il se plie ici
    O._tour(H, bois, [(0.030, 0), (0.034, 0.60), (0.022, 0.66), (0.036, 0.72), (0.020, 0.76), (0.052, 0.82), (0.055, 0.86),
                      (0.001, 0.92)], 24)
    drap = M.uni('drap_manteau', (0.015, 0.125, 0.115), 0.72, 0, 0.35, 260, Sheen_Weight=0.8, Sheen_Tint=(0.3, 1.0, 0.85, 1))
    revers = _m('revers_m', (0.006, 0.050, 0.048), 0.3, 0, Sheen_Weight=0.8, Sheen_Tint=(0.3, 0.9, 0.8, 1))
    doublure = _m('doublure_m', (0.28, 0.008, 0.03), 0.4, 0, Sheen_Weight=0.7, Sheen_Tint=(1.0, 0.35, 0.35, 1))
    or_ = M.metal('vieilor', 0.22)
    # le manteau : épaules carrées, taille cintrée, basques évasées, ouvert devant
    profil = [(0.0, 0.060, 0.055), (0.05, 0.20, 0.085), (0.11, 0.225, 0.105), (0.30, 0.175, 0.100), (0.47, 0.130, 0.085),
              (0.62, 0.175, 0.105), (0.82, 0.225, 0.135), (1.0, 0.265, 0.155)]
    haut, long = 0.66, 0.98

    def lire(v, k):
        return _paires([(a, (b, c)[k]) for a, b, c in profil], v)

    def corps_m(u, v, dr=0.0):
        ouv = 0.18 + 0.15 * max(0, 1 - v * 5) + 0.9 * max(0, v - 0.5) ** 1.3
        a = -math.pi / 2 + ouv / 2 + u * (TAU - ouv)
        rx, ry = lire(v, 0), lire(v, 1)
        pli = 1 + 0.085 * math.sin(a * 9) * max(0, v - 0.42)
        return Vector(((rx + dr) * math.cos(a) * pli, (ry + dr) * math.sin(a) * pli, haut - long * v - 0.02 * math.cos(a) ** 2 * max(0, 1 - v * 8)))
    _grille(H, drap, 90, 60, lambda u, v: corps_m(u, v), nom='manteau', epais=0.008)
    _grille(H, doublure, 90, 40, lambda u, v: corps_m(u, 0.4 + 0.6 * v, -0.012), nom='doublure_m')
    for s in (-1, 1):
        u0 = 0.0 if s < 0 else 1.0
        bord = [corps_m(u0, i / 40, 0.012) for i in range(41)]
        O._tube(H, or_, bord, 0.008, 80, 8, 'galon_m')
        # revers en pointe
        _grille(H, revers, 6, 20, lambda u, v: corps_m(u0, v * 0.44, 0.016).lerp(
            corps_m(u0 - s * 0.13 * math.sin(math.pi * min(1, v * 0.85 + 0.12)) * (1.35 if v < 0.28 else 1), v * 0.44, 0.022), u),
            nom='revers', epais=0.006)
        for k in range(3):
            p = corps_m(u0 - s * 0.028, 0.52 + k * 0.10, 0.018)
            O._sphere(H, or_, 0.021, p, 16, 10, (1, 0.6, 1))
        # poches à rabat
        O._tube(H, or_, [corps_m(u0 - s * (0.07 + 0.10 * i / 10), 0.70, 0.012) for i in range(11)], 0.007, 20, 6)
    O._tube(H, or_, [corps_m(i / 90, 1.0, 0.006) for i in range(91)], 0.008, 180, 8, 'ourlet_m')
    O._tour(H, _m('col_m', (0.80, 0.70, 0.48), 0.7), [(0.060, 0.62), (0.052, 0.70), (0.068, 0.715)], 32, fond=False)
    noeud = _m('noeud', (0.45, 0.01, 0.03), 0.35, 0, Sheen_Weight=0.8)
    for s in (-1, 1):
        _extrude(H, noeud, [(0, 0), (s * 0.085, 0.045), (s * 0.095, -0.005), (s * 0.085, -0.045)], 0.025, 'noeud', 0.008, (0, -0.092, 0.615))
    O._sphere(H, noeud, 0.020, (0, -0.105, 0.615), 14, 10)
    # manche gauche qui pend, manche droite animée (elle tient le chapeau)
    def manche(ctrl):
        v, f = [], []
        O._tube_data(v, f, O._catmull(ctrl, 24), [0.068, 0.055, 0.046, 0.050], 16)
        return v, f
    gch = [Vector((-0.17, 0, 0.58)), Vector((-0.27, -0.01, 0.40)), Vector((-0.285, -0.03, 0.20)), Vector((-0.27, -0.05, 0.08))]
    v, f = manche(gch)
    O._maille('manche_g', v, f, drap, H, angle=60)
    O._tour(H, revers, [(0.056, 0), (0.058, 0.055)], 24, (-0.27, -0.05, 0.07), fond=False)
    O._sphere(H, bois, 0.030, (-0.268, -0.055, 0.045), 16, 12, (1, 0.8, 1.2))
    v, f = manche([Vector((0.17, 0, 0.58)), Vector((0.30, -0.02, 0.5)), Vector((0.33, -0.05, 0.35)), Vector((0.30, -0.08, 0.25))])
    md = O._maille('manche_d', v, f, drap, H, angle=60)
    poignet = _vide(H)
    O._tour(poignet, revers, [(0.056, -0.03), (0.060, 0.03)], 24, fond=False)
    O._sphere(poignet, bois, 0.034, (0, 0, 0.055), 16, 12, (1, 0.8, 1.2))
    for k in (-1, 0, 1):
        O._tube(poignet, bois, [(0.016 * k, -0.01, 0.07), (0.026 * k, -0.03, 0.105), (0.020 * k, -0.055, 0.115)], [0.013, 0.008], 12, 8)
    C = _vide(H, (0, 0, 0.86))
    feutre = _m('feutre', (0.016, 0.011, 0.020), 0.55, 0, Sheen_Weight=0.9, Sheen_Tint=(0.55, 0.38, 0.8, 1))
    ruban = _m('ruban_h', (0.45, 0.008, 0.035), 0.35, 0, Sheen_Weight=0.6)
    O._tour(C, feutre, [(0.001, -0.006), (0.16, -0.006), (0.195, 0.010), (0.192, 0.024), (0.165, 0.014), (0.108, 0.012),
                        (0.100, 0.09), (0.116, 0.235), (0.108, 0.25), (0.001, 0.24)], 48)
    O._tour(C, ruban, [(0.108, 0.018), (0.103, 0.072)], 48, fond=False)
    O._anneau(C, laiton, 0.020, 0.012, 0.007, (0.03, -0.106, 0.045), (math.pi / 2, 0, 0.3), 20)
    _D[R.name] = dict(H=H, md=md, poignet=poignet, C=C, manche=manche)
    return R


def porte_manteau_action(R, n):
    d = _D[R.name]
    pr = lambda u: _phase(u, 0.06, 0.17)                                             # la main va au chapeau
    lev = lambda u: _phase(u, 0.18, 0.34) * (1 - _phase(u, 0.80, 0.94))              # le chapeau quitte la tête
    s = lambda u: _phase(u, 0.40, 0.56) * (1 - _phase(u, 0.70, 0.84))                # le grand salut
    repos = Vector((0.31, -0.08, 0.22))
    tete, levee, basse = Vector((0, 0, 0.86)), Vector((0.31, -0.08, 1.02)), Vector((0.46, -0.30, 0.34))

    def chapeau(u):
        p = tete.lerp(levee, lev(u))
        return p.lerp(basse, s(u))

    def angle(u):
        return Euler((-0.25 * lev(u) + 0.15 * s(u), 0.35 * lev(u) + 1.55 * s(u), 0))

    def main(u):
        tient = pr(u) * (1 - _phase(u, 0.93, 1.0))
        prise = chapeau(u) + angle(u).to_matrix() @ Vector((0.18, -0.01, 0.01))
        return repos.lerp(prise, tient)
    _anim(d['H'], n, lambda u: Euler((0.30 * s(u), 0.50 * s(u) - 0.07 * _cloche(u, 0.24, 0.42), 0)), 'rotation_euler')
    _anim(d['C'], n, chapeau)
    _anim(d['C'], n, angle, 'rotation_euler')

    def ctrl(u):
        e, m = Vector((0.17, 0, 0.58)), main(u)
        coude = (e + m) / 2 + Vector((0.13, -0.04, -0.12 + 0.05 * lev(u)))
        return [e, e.lerp(coude, 0.75) + Vector((0.04, 0, 0.02)), coude.lerp(m, 0.35), m]
    _formes(d['md'], n, lambda i: d['manche'](ctrl(i / n))[0])

    def dirm(u):
        c = ctrl(u)
        return (c[3] - c[2]).normalized()
    _anim(d['poignet'], n, main)
    _anim(d['poignet'], n, lambda u: dirm(u).to_track_quat('Z', 'Y').to_euler(), 'rotation_euler')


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
    fer = _m('fer_v', (0.16, 0.115, 0.045), 0.34, 1)
    vert = _m('feuille_f', (0.045, 0.17, 0.065), 0.38, 0.7)
    for i in range(3):
        a = TAU * i / 3 - math.pi / 2
        d = Vector((math.cos(a), math.sin(a), 0))
        O._tube(R, fer, [Vector((0, 0, 0.32)), d * 0.06 + Vector((0, 0, 0.20)), d * 0.17 + Vector((0, 0, 0.05)),
                         d * 0.27 + Vector((0, 0, 0.03)), d * 0.30 + Vector((0, 0, 0.09)), d * 0.25 + Vector((0, 0, 0.10))],
                [0.036, 0.030, 0.028, 0.022, 0.015, 0.009], 50, 12)
    # un tapis rond de marbre sombre qui reçoit la lumière
    O._tour(R, _m('dalle', (0.16, 0.11, 0.07), 0.6), [(0.50, -0.03), (0.52, -0.015), (0.50, 0.0), (0.001, 0.002)], 72, (-0.12, -0.05, 0))
    for r in (0.47, 0.38):
        O._anneau(R, fer, r, 0.006, 0.012, (-0.12, -0.05, 0.003), seg=96)
    tige = [(0, 0, 0.25), (0.07, 0, 0.62), (-0.02, 0, 0.98), (0.08, 0, 1.33), (0.02, 0, 1.56)]
    O._tube(R, fer, tige, [0.042, 0.034, 0.028, 0.024, 0.021], 60, 12)
    liane = O._catmull(tige, 140)
    O._tube(R, vert, [p + Vector((math.cos(i * 0.22) * 0.045, math.sin(i * 0.22) * 0.045, 0)) for i, p in enumerate(liane[:118])], [0.012, 0.004], 240, 7)

    def feuille(par, pos, dirx, dirz, lg):
        d = Vector((dirx, -0.15, dirz)).normalized()
        lat = d.cross(Vector((0, -1, 0))).normalized()
        P = Vector(pos)

        def f(u, v):
            w = math.sin(math.pi * u) ** 0.8 * (1 - 0.4 * u) * lg * 0.32 * (1 + 0.12 * math.sin(u * 22))
            return P + d * u * lg + lat * (v - .5) * 2 * w + Vector((0, -0.06 * lg * math.sin(math.pi * u) - abs(v - .5) * 0.05 * lg, 0.10 * lg * math.sin(u * 3)))
        _grille(par, vert, 24, 6, f, nom='feuille', epais=0.004)
        O._tube(par, fer, [f(i / 12, 0.5) + Vector((0, -0.005, 0)) for i in range(13)], [0.008, 0.0015], 24, 6)
    for pos, dx, dz, lg in (((0.05, 0, 0.55), 1, 0.6, 0.40), ((0.0, 0, 0.85), -1, 0.4, 0.40), ((0.05, 0, 1.15), 1, 0.8, 0.34),
                            ((0.02, 0, 0.36), -1, 0.8, 0.28)):
        feuille(R, pos, dx, dz, lg)
    for x0, z0, s, r in ((0.12, 1.18, 1, 0.09), (-0.10, 0.72, -1, 0.08)):
        O._tube(R, fer, [(x, 0, z) for x, z in _spirale((x0 + s * 0.02, z0), r, math.pi / 2 + s * 1.2, -s, 1.4, 30)], [0.012, 0.004], 60, 8)
    C = _vide(R, (0.02, 0, 1.56))
    O._tube(C, fer, [(0, 0, 0), (-0.06, 0, 0.19), (-0.23, 0, 0.26), (-0.38, 0, 0.19), (-0.42, 0, 0.08)], [0.021, 0.017, 0.013], 50, 12)
    feuille(C, (-0.10, 0, 0.23), 0.6, 1, 0.23)
    O._tube(C, fer, [(x, 0, z) for x, z in _spirale((-0.02, 0.24), 0.065, 3.6, -1, 1.4, 30)], [0.010, 0.004], 60, 8)
    F = _vide(C, (-0.42, 0, 0.08))
    F.scale = (1.85, 1.85, 1.85)
    O._tour(F, vert, [(0.001, 0.035), (0.03, 0.03), (0.055, 0.005), (0.06, -0.015)], 40, module=lambda t, i: 1 + 0.10 * math.cos(6 * t))
    abat = _m('petale', (0.30, 0.05, 0.10), 0.32, 0, Transmission_Weight=0.35, IOR=1.2, Emission_Strength=1.0)
    nt = abat.node_tree
    b_ = nt.nodes['Principled BSDF']
    uv = nt.nodes.new('ShaderNodeUVMap')
    sp = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(uv.outputs['UV'], sp.inputs[0])
    rp = nt.nodes.new('ShaderNodeValToRGB')
    el = rp.color_ramp.elements
    for _ in range(2):
        el.new(0.5)
    for e, (p_, c) in zip(el, ((0.05, (0.10, 0.30, 0.04)), (0.32, (1.0, 0.55, 0.05)), (0.68, (0.95, 0.12, 0.08)), (1.0, (0.42, 0.04, 0.40)))):
        e.position, e.color = p_, (*c, 1)
    nt.links.new(sp.outputs['Y'], rp.inputs['Fac'])
    nt.links.new(rp.outputs['Color'], b_.inputs['Emission Color'])

    def petale(a, v, ouv):
        pointe = math.cos(6 * a)
        r = 0.045 + 0.075 * v ** 0.45 + ouv * 0.10 * v ** 3 + 0.014 * pointe * v
        z = -0.01 - 0.215 * v - 0.040 * v ** 2 * pointe + ouv * 0.035 * v ** 3
        return Vector((r * math.cos(a), r * math.sin(a), z))
    nu, nv = 96, 20
    fleur = _grille(F, abat, nu, nv, lambda u, v: petale(TAU * u, v, 0.3), nom='fleur')
    nerfs = []
    nervure = _m('nervure', (0.55, 0.30, 0.06), 0.25, 1)
    for k in range(6):
        for dec, e in ((0.0, 0.0045), (0.52, 0.003)):
            a = TAU * k / 6 + dec
            o = O._tube(F, nervure, [petale(a, i / 16, 0.3) for i in range(17)], e, 17, 6, 'nerf')
            nerfs.append((o, a, e))
    coeur = _lueur('coeur', (1.0, 0.62, 0.12), 6)
    O._sphere(F, coeur, 0.032, (0, 0, -0.17), 20, 14, (1, 1, 1.25))
    O._tube(F, fer, [(0, 0, 0), (0, 0, -0.14)], 0.004, 2, 6)
    for k in range(5):
        a = TAU * k / 5
        pts = [(0, 0, -0.08), (0.03 * math.cos(a), 0.03 * math.sin(a), -0.20), (0.055 * math.cos(a), 0.055 * math.sin(a), -0.275)]
        O._tube(F, nervure, pts, 0.0025, 10, 5)
        O._sphere(F, coeur, 0.009, pts[-1], 10, 8)
    feu = _lampe(F, (0, 0, -0.25), 12.0, (1.0, 0.55, 0.20), 0.06)
    pollen = _grains(F, _lueur('pollen', (1.0, 0.62, 0.12), 5), random.Random(3), 44, 0.0055, ((-0.14, 0.14), (-0.14, 0.10), (-0.34, -0.25)))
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
    _lum(d['abat'], n, lambda u: 0.22 + 0.95 * ouv(u))
    _energie(d['feu'], n, lambda u: 6 + 26 * ouv(u))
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
    'vestibule', az=-26, el=8, pose=0.58)
_m_('porte-manteau', porte_manteau, porte_manteau_action, 'Le porte-manteau salue.', 'craquement de bois poli', '',
    "à côté de la porte d'entrée", az=8, el=8, pose=0.62)
_m_('horloge-penchee', horloge_penchee, horloge_penchee_action, "L'horloge penche. Le temps aussi.", 'tic… tac… boïng',
    '', 'fond du couloir', az=10, el=6, pose=0.25)
_m_('dragon-chauffe', dragon, dragon_action, 'Le chauffe-pieds ronronne.', 'ronronnement et crépitement', 'braises et fumée',
    'devant la cheminée', az=14, el=16, pose=0.68, cadence=10)
_m_('campanule', campanule, campanule_action, "Le lampadaire s'incline pour éclairer.", 'tintement de clochette',
    'pollen lumineux', 'coin de lecture', az=0, el=14, pose=0.6, marge=1.06)
