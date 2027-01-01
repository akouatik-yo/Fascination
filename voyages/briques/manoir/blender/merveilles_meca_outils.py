"""Outils propres aux merveilles mécaniques : lueurs à dégradé (jamais d'aplat), flamme, couleurs par point,
cristaux à facettes, étoile taillée."""
import math
import random

import bpy
import numpy as np
from mathutils import Vector, noise

import objets as O
from merveilles_outils import *


def _vide(nom):
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    m.node_tree.nodes.clear()
    return m, m.node_tree.nodes.new, m.node_tree.links.new


def _rampe(N, couleurs):
    r = N('ShaderNodeValToRGB')
    el = r.color_ramp.elements
    while len(el) < len(couleurs):
        el.new(1.0)
    for e, (p, c) in zip(el, couleurs):
        e.position, e.color = p, (*c, 1)
    return r


def _maths(N, L, op, a, b):
    m = N('ShaderNodeMath')
    m.operation = op
    for i, x in enumerate((a, b)):
        if isinstance(x, (int, float)):
            m.inputs[i].default_value = x
        else:
            L(x, m.inputs[i])
    return m.outputs[0]


def degrade(nom, couleurs, rayon, force=1.4, centre=(0, 0, 0)):
    """Émission en dégradé radial (repère de l'objet) : couleurs = [(0, c), ..., (1, c)]."""
    m = bpy.data.materials.get('g_' + nom)
    if m:
        return m
    m, N, L = _vide('g_' + nom)
    tc = N('ShaderNodeTexCoord')
    d = N('ShaderNodeVectorMath')
    d.operation = 'DISTANCE'
    L(tc.outputs['Object'], d.inputs[0])
    d.inputs[1].default_value = centre
    r = _rampe(N, couleurs)
    L(_maths(N, L, 'DIVIDE', d.outputs['Value'], rayon), r.inputs['Fac'])
    b = N('ShaderNodeBsdfPrincipled')
    b.inputs['Base Color'].default_value = (0.02, 0.01, 0.005, 1)
    b.inputs['Roughness'].default_value = 0.25
    L(r.outputs['Color'], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = force
    L(b.outputs[0], N('ShaderNodeOutputMaterial').inputs['Surface'])
    return m


def voile(nom, coeur, bord, force=1.0, dense=0.15, plein=0.85):
    """Matière de fumée lumineuse : transparente de face, plus dense et d'une autre teinte sur les bords."""
    m = bpy.data.materials.get('v_' + nom)
    if m:
        return m
    m, N, L = _vide('v_' + nom)
    lw = N('ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = 0.4
    r = _rampe(N, [(0.0, coeur), (1.0, bord)])
    L(lw.outputs['Facing'], r.inputs['Fac'])
    em = N('ShaderNodeEmission')
    L(r.outputs['Color'], em.inputs['Color'])
    no = N('ShaderNodeTexNoise')
    no.inputs['Scale'].default_value = 28
    no.inputs['Detail'].default_value = 3
    L(N('ShaderNodeNewGeometry').outputs['Position'], no.inputs['Vector'])
    em.inputs['Strength'].default_value = force
    a = _maths(N, L, 'ADD', _maths(N, L, 'MULTIPLY', _maths(N, L, 'POWER', lw.outputs['Facing'], 1.6), plein - dense), dense)
    a = _maths(N, L, 'MULTIPLY', a, _maths(N, L, 'ADD', _maths(N, L, 'MULTIPLY', no.outputs['Fac'], 1.6), 0.2))
    mix = N('ShaderNodeMixShader')
    L(a, mix.inputs[0])
    L(N('ShaderNodeBsdfTransparent').outputs[0], mix.inputs[1])
    L(em.outputs[0], mix.inputs[2])
    L(mix.outputs[0], N('ShaderNodeOutputMaterial').inputs['Surface'])
    return m


def _m_flamme(nom, couleurs, h, force, alpha):
    m = bpy.data.materials.get('f_' + nom)
    if m:
        return m
    m, N, L = _vide('f_' + nom)
    sep = N('ShaderNodeSeparateXYZ')
    L(N('ShaderNodeTexCoord').outputs['Object'], sep.inputs[0])
    r = _rampe(N, couleurs)
    u = _maths(N, L, 'DIVIDE', sep.outputs['Z'], h)
    L(u, r.inputs['Fac'])
    em = N('ShaderNodeEmission')
    L(r.outputs['Color'], em.inputs['Color'])
    em.inputs['Strength'].default_value = force
    lw = N('ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = 0.35
    a = _maths(N, L, 'MULTIPLY', _maths(N, L, 'POWER', _maths(N, L, 'SUBTRACT', 1.0, lw.outputs['Facing']), 0.8), alpha)
    mix = N('ShaderNodeMixShader')
    L(a, mix.inputs[0])
    L(N('ShaderNodeBsdfTransparent').outputs[0], mix.inputs[1])
    L(em.outputs[0], mix.inputs[2])
    L(mix.outputs[0], N('ShaderNodeOutputMaterial').inputs['Surface'])
    return m


def flamme(par, h, r, pos=(0, 0, 0), nom='or', teintes=None):
    """Vraie flamme : bleue à la base, orange, pointe effilée ; cœur doré. Origine à la base."""
    e = O._racine('flamme')
    e.parent = par
    e.location = pos
    t = teintes or [(0.0, (0.01, 0.08, 1.0)), (0.17, (0.02, 0.08, 0.8)), (0.30, (1.0, 0.13, 0.0)),
                    (0.65, (1.0, 0.16, 0.0)), (1.0, (0.55, 0.02, 0.0))]
    prof = [(0.06, 0.0), (0.55, 0.05), (0.92, 0.15), (1.0, 0.27), (0.82, 0.43), (0.52, 0.60), (0.28, 0.76), (0.10, 0.90), (0.004, 1.0)]
    tour(e, _m_flamme(nom, t, h, 1.25, 0.88), [(r * x, h * z) for x, z in prof], 32, angle=80, fond=False)
    coeur = [(0.0, (1.0, 0.25, 0.005)), (0.5, (1.0, 0.48, 0.02)), (1.0, (1.0, 0.22, 0.0))]
    tour(e, _m_flamme(nom + '_c', coeur, h * 0.6, 1.9, 0.95),
         [(r * 0.5 * x, h * 0.12 + h * 0.5 * z) for x, z in prof], 24, angle=80, fond=False)
    for o in e.children:
        o.visible_shadow = False
    return e


def colorer(o, f):
    """Couleur par point : f(co) -> (r, v, b)."""
    me = o.data
    a = me.color_attributes.new('couleur_p', 'FLOAT_COLOR', 'POINT')
    for i, v in enumerate(me.vertices):
        a.data[i].color = (*f(v.co), 1.0)


def mat_points(nom, rugo=0.4, metal=0.0, emis=0.0, vernis=0.0, relief=0.0):
    """Matière dont la couleur vient des points (voir colorer)."""
    m = bpy.data.materials.get('p_' + nom)
    if m:
        return m
    m = bpy.data.materials.new('p_' + nom)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    at = nt.nodes.new('ShaderNodeAttribute')
    at.attribute_name = 'couleur_p'
    nt.links.new(at.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rugo
    b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = vernis
    b.inputs['Coat Roughness'].default_value = 0.04
    if emis:
        nt.links.new(at.outputs['Color'], b.inputs['Emission Color'])
        b.inputs['Emission Strength'].default_value = emis
    if relief:
        no = nt.nodes.new('ShaderNodeTexNoise')
        no.inputs['Scale'].default_value = 140
        bp = nt.nodes.new('ShaderNodeBump')
        bp.inputs['Strength'].default_value = relief
        bp.inputs['Distance'].default_value = 0.003
        nt.links.new(nt.nodes.new('ShaderNodeTexCoord').outputs['Object'], no.inputs['Vector'])
        nt.links.new(no.outputs['Fac'], bp.inputs['Height'])
        nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m


def grille(par, nu, nv, f, m, nom='grille', ferme_u=False):
    """Maillage régulier : f(u, v) -> point, u et v dans [0,1]."""
    nnu = nu if ferme_u else nu + 1
    v = [f(i / nu, j / nv) for j in range(nv + 1) for i in range(nnu)]
    faces = []
    for j in range(nv):
        for i in range(nu):
            a, b = j * nnu + i, j * nnu + (i + 1) % nnu
            faces.append((a, b, b + nnu, a + nnu))
    return maille(par, nom, v, faces, m, recalc=False, angle=80)


def reformer(o, pts):
    o.data.vertices.foreach_set('co', np.asarray([tuple(p) for p in pts], np.float32).ravel())
    o.data.update()


def ruban(par, m, n, cotes, nom='ruban'):
    """Tube vide à topologie fixe, à remplir avec couler()."""
    f = [(i * cotes + j, i * cotes + (j + 1) % cotes, (i + 1) * cotes + (j + 1) % cotes, (i + 1) * cotes + j)
         for i in range(n - 1) for j in range(cotes)]
    return maille(par, nom, [(0, 0, 0)] * (n * cotes), f, m, recalc=False, angle=80)


def couler(o, pts, rayons, cotes):
    co = []
    for (tg, a, b), p, r in zip(O._reperes(pts), pts, rayons):
        for j in range(cotes):
            q = math.tau * j / cotes
            co.append(p + a * (r * math.cos(q)) + b * (r * math.sin(q)))
    reformer(o, co)


def aiguille_cristal(par, m, p0, p1, larg, ep=None):
    """Bipyramide allongée à facettes franches entre p0 et p1 (dans le plan XZ)."""
    p0, p1 = Vector(p0), Vector(p1)
    d = p1 - p0
    n = Vector((-d.z, 0, d.x)).normalized()
    y = Vector((0, (ep or larg * 0.8), 0))
    a, b = p0 + d * 0.16, p0 + d * 0.72
    v = [p0, a + n * larg, a - y, a - n * larg, a + y, b + n * larg * 0.72, b - y * 0.72, b - n * larg * 0.72, b + y * 0.72, p1]
    f = [(0, 1, 2), (0, 2, 3), (0, 3, 4), (0, 4, 1)]
    for i in range(4):
        j = (i + 1) % 4
        f.append((1 + i, 5 + i, 5 + j, 1 + j))
        f.append((5 + i, 9, 5 + j))
    return maille(par, 'cristal', v, f, m, lisse=False, recalc=True)


def etoile_taillee(par, m, R, r, h, n=5, pos=(0, 0, 0)):
    """Étoile à facettes : un sommet au centre de chaque face."""
    e = O._racine('etoile_t')
    e.parent = par
    e.location = pos
    c = etoile_pts(n, R, r)
    k = len(c)
    v = [(x, 0, z) for x, z in c] + [(0, -h, 0), (0, h, 0)]
    f = []
    for i in range(k):
        j = (i + 1) % k
        f += [(i, k, j), (j, k + 1, i)]
    maille(e, 'facettes', v, f, m, lisse=False, recalc=True)
    return e


def or_vivant(nom='or_vivant', lueur_=0.35):
    """Or qui brille de lui-même sans blanchir."""
    return mat(nom, (1.0, 0.55, 0.10), 0.14, 1.0, lueur_, (1.0, 0.30, 0.02))


def bruit(p, echelle):
    return noise.noise(Vector(p) * echelle)
