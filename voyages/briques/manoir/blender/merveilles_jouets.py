"""Merveilles « jouets, magie, tiroirs, curiosités de poche ».

Chaque merveille : `nom(**k)` construit (posée à l'origine, face vers -Y, en mètres) et rend sa racine ;
`nom_action(obj, n)` pose les images clés 0..n-1. FICHES décrit chaque identifiant (voir en bas).
Textures facultatives (images peintes) : ../merveilles/_tex/<nom>.png, sinon repli procédural.
"""
import math
import os
import random
import sys

import bpy
from mathutils import Euler, Matrix, Vector

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import objets as O
import objets_matieres as M

TAU = math.tau
TEX = os.path.join(ICI, '..', 'merveilles', '_textures')


# ---------------------------------------------------------------- animation

def lisse(a, b, t):
    """Marche douce de 0 à 1 entre a et b."""
    u = min(1.0, max(0.0, (t - a) / (b - a)))
    return u * u * (3 - 2 * u)


def bosse(a, b, t):
    """0, monte à 1 au milieu de [a, b], redescend."""
    return math.sin(math.pi * (t - a) / (b - a)) if a < t < b else 0.0


def anime(o, chemin, f, n):
    """Clés sur 1..n+1 (l'image n+1 reprend l'image 1)."""
    for i in range(n + 1):
        setattr(o, chemin, f((i % n) / n))
        o.keyframe_insert(chemin, frame=i + 1)


def anime_val(prise, f, n, chemin='default_value'):
    for i in range(n + 1):
        setattr(prise, chemin, f((i % n) / n))
        prise.keyframe_insert(chemin, frame=i + 1)


def pivot(parent, pos=(0, 0, 0), nom='pivot'):
    e = O._racine(nom)
    e.location = pos
    e.parent = parent
    return e


def parties(R):
    """Les pièces mobiles, retrouvées par leur nom de pivot."""
    d = {}
    for o in R.children_recursive:
        if 'piece' in o:
            d[o['piece']] = o
    return d


def piece(parent, cle, pos=(0, 0, 0)):
    e = pivot(parent, pos, cle)
    e['piece'] = cle
    return e


# ---------------------------------------------------------------- matières

def pbr(nom, couleur, rugo=0.4, metal=0.0, **k):
    m, nt, b = M._nouvelle('f_' + nom)
    if nt is None:
        return m
    M._set(b, Base_Color=(*couleur, 1), Roughness=rugo, Metallic=metal, **k)
    return m


def cristal(nom='cristal', teinte=(0.96, 0.99, 1.0), rugo=0.005, ior=1.45):
    return pbr(nom, teinte, rugo, Transmission_Weight=1.0, IOR=ior)


def lum(nom, couleur, force):
    m, nt, b = M._nouvelle('f_' + nom)
    if nt is None:
        return m
    M._set(b, Base_Color=(0, 0, 0, 1), Emission_Color=(*couleur, 1), Emission_Strength=force,
           Specular_IOR_Level=0.0)
    return m


def force_de(mat):
    return mat.node_tree.nodes['Principled BSDF'].inputs['Emission Strength']


def grenu(nom, couleur, rugo=0.6, relief=0.4, ech=120.0, **k):
    return M.uni('f_' + nom, couleur, rugo, k.pop('Metallic', 0.0), relief, ech, **k)


def velours_profond(nom='rouge'):
    c = {'rouge': (0.16, 0.004, 0.012), 'vert': (0.004, 0.06, 0.04)}[nom]
    return grenu('vel_' + nom, c, 0.9, 0.5, 260, Sheen_Weight=0.35, Specular_IOR_Level=0.05,
                 Sheen_Tint=(0.8, 0.08, 0.1, 1) if nom == 'rouge' else (0.1, 0.6, 0.4, 1))


def or_():
    return M.metal('or', 0.2)


def laiton():
    return M.metal('laiton', 0.25)


def texture_lum(fichier, force, repli):
    """Image émissive plein cadre (UV) ; `repli(x, y)` -> (r, v, b) si le fichier manque."""
    m, nt, b = M._nouvelle('f_tex_' + fichier)
    if nt is None:
        return m
    ch = os.path.join(TEX, fichier)
    if os.path.exists(ch):
        im = bpy.data.images.load(ch, check_existing=True)
    else:
        n = 512
        im = bpy.data.images.new(fichier, n, n)
        px = []
        for j in range(n):
            for i in range(n):
                px.extend((*repli(i / n * 2 - 1, j / n * 2 - 1), 1.0))
        im.pixels.foreach_set(px)
        im.pack()
    t = M._n(nt, 'ShaderNodeTexImage')
    t.image = im
    t.extension = 'CLIP'
    nt.links.new(t.outputs['Color'], b.inputs['Emission Color'])
    M._set(b, Base_Color=(0, 0, 0, 1), Specular_IOR_Level=0.0, Emission_Strength=force)
    return m


def plan_uv(parent, mat, lx, ly, pos=(0, 0, 0), nom='plan'):
    me = bpy.data.meshes.new(nom)
    me.from_pydata([(-lx / 2, -ly / 2, 0), (lx / 2, -ly / 2, 0), (lx / 2, ly / 2, 0), (-lx / 2, ly / 2, 0)], [],
                   [(0, 1, 2, 3)])
    uv = me.uv_layers.new()
    for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
        uv.data[i].uv = c
    me.materials.append(mat)
    o = O._lier(bpy.data.objects.new(nom, me))
    o.location = pos
    o.parent = parent
    return o


def lampe(parent, pos, energie, couleur, rayon=0.02):
    L = bpy.data.lights.new('l', 'POINT')
    L.energy, L.color, L.shadow_soft_size = energie, couleur, rayon
    o = O._lier(bpy.data.objects.new('l', L))
    o.visible_camera = o.visible_transmission = o.visible_glossy = False
    o.location = pos
    o.parent = parent
    return o


def boule(parent, mat, r, pos, seg=20, ech=(1, 1, 1), nom='boule'):
    return O._sphere(parent, mat, r, pos, seg, max(8, seg * 2 // 3), ech, nom)


def tube(parent, mat, pts, r, n=16, cotes=8, **k):
    return O._tube(parent, mat, [Vector(p) for p in pts], r, n, cotes, **k)


def grains(parent, mat, nb, r, loi, g, nom='grain'):
    """Petits grains (étincelles, poussières) : octaèdres indépendants placés par `loi(g, i)`."""
    v = [(r, 0, 0), (-r, 0, 0), (0, r, 0), (0, -r, 0), (0, 0, r), (0, 0, -r)]
    f = [(0, 2, 4), (2, 1, 4), (1, 3, 4), (3, 0, 4), (2, 0, 5), (1, 2, 5), (3, 1, 5), (0, 3, 5)]
    me = bpy.data.meshes.new(nom)
    me.from_pydata(v, [], f)
    me.materials.append(mat)
    r_ = []
    for i in range(nb):
        o = O._lier(bpy.data.objects.new(nom, me))
        o.location = loi(g, i)
        s = g.uniform(0.45, 1.3)
        o.scale = (s, s, s)
        o.parent = parent
        r_.append(o)
    return r_


# ---------------------------------------------------------------- aides des lots suivants

def loft(parent, mat, stations, m=28, nom='loft', angle=60, bouts=True):
    """Corps le long de x : stations (x, demi-largeur, z_bas, z_haut) ; section en ellipse."""
    v, f = [], []
    for x, w, zb, zh in stations:
        c, h = (zb + zh) / 2, (zh - zb) / 2
        for j in range(m):
            q = TAU * j / m
            v.append((x, w * math.cos(q), c + h * math.sin(q)))
    n = len(stations)
    for i in range(n - 1):
        for j in range(m):
            a, b = i * m + j, i * m + (j + 1) % m
            f.append((a, b, b + m, a + m))
    if bouts:
        f += [tuple(range(m - 1, -1, -1)), tuple(range((n - 1) * m, n * m))]
    return O._maille(nom, v, f, mat, parent, angle=angle)


def nappe(parent, mat, f_uv, nu=24, nv=12, nom='nappe'):
    """Surface paramétrée f_uv(u, v) -> point, u et v dans [0, 1]."""
    v = [f_uv(i / nu, j / nv) for i in range(nu + 1) for j in range(nv + 1)]
    f = []
    for i in range(nu):
        for j in range(nv):
            a = i * (nv + 1) + j
            f.append((a, a + 1, a + nv + 2, a + nv + 1))
    return O._maille(nom, v, f, mat, parent, angle=180, recalc=False)


def _maths(nt, op, a, b=None):
    m = M._n(nt, 'ShaderNodeMath', operation=op)
    for i, x in enumerate((a, b)):
        if x is None:
            continue
        if isinstance(x, (int, float)):
            m.inputs[i].default_value = x
        else:
            nt.links.new(x, m.inputs[i])
    return m.outputs[0]


def verre_lisible(nom, teinte=(0.94, 0.98, 1.0), lisere=(0.55, 0.72, 1.0), force=0.35, reflet=0.9):
    """Verre mince qui se voit sur fond noir : transparent de face, reflets et liseré en rasance."""
    m, nt, b = M._nouvelle('f_vl_' + nom)
    if nt is None:
        return m
    nt.nodes.remove(b)
    L = nt.links.new
    tr = M._n(nt, 'ShaderNodeBsdfTransparent')
    tr.inputs['Color'].default_value = (*teinte, 1)
    gl = M._n(nt, 'ShaderNodeBsdfGlossy')
    gl.inputs['Roughness'].default_value = 0.02
    lw = M._n(nt, 'ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = 0.3
    mix = M._n(nt, 'ShaderNodeMixShader')
    L(_maths(nt, 'MULTIPLY', lw.outputs['Fresnel'], reflet), mix.inputs['Fac'])
    L(tr.outputs[0], mix.inputs[1])
    L(gl.outputs[0], mix.inputs[2])
    em = M._n(nt, 'ShaderNodeEmission')
    em.inputs['Color'].default_value = (*lisere, 1)
    L(_maths(nt, 'MULTIPLY', _maths(nt, 'POWER', lw.outputs['Facing'], 4.0), force), em.inputs['Strength'])
    add = M._n(nt, 'ShaderNodeAddShader')
    L(mix.outputs[0], add.inputs[0])
    L(em.outputs[0], add.inputs[1])
    L(add.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    return m


def verre_couleur(nom, c, coeur=0.07, bord=0.55, foyer=1.4):
    """Bille de verre coloré : on voit dedans ; le bord s'allume et la lumière se concentre en bas."""
    m, nt, b = M._nouvelle('f_vc_' + nom)
    if nt is None:
        return m
    nt.nodes.remove(b)
    L = nt.links.new
    tr = M._n(nt, 'ShaderNodeBsdfTransparent')
    tr.inputs['Color'].default_value = (*[0.25 + 0.75 * x for x in c], 1)
    gl = M._n(nt, 'ShaderNodeBsdfGlossy')
    gl.inputs['Roughness'].default_value = 0.015
    lw = M._n(nt, 'ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = 0.35
    mix = M._n(nt, 'ShaderNodeMixShader')
    L(lw.outputs['Fresnel'], mix.inputs['Fac'])
    L(tr.outputs[0], mix.inputs[1])
    L(gl.outputs[0], mix.inputs[2])
    geo = M._n(nt, 'ShaderNodeNewGeometry')
    dot = M._n(nt, 'ShaderNodeVectorMath', operation='DOT_PRODUCT')
    L(geo.outputs['Normal'], dot.inputs[0])
    dot.inputs[1].default_value = Vector((0.45, -0.65, -0.62)).normalized()
    tache = _maths(nt, 'POWER', _maths(nt, 'MAXIMUM', dot.outputs['Value'], 0.0), 5.0)
    f = _maths(nt, 'ADD', coeur, _maths(nt, 'MULTIPLY', _maths(nt, 'POWER', lw.outputs['Facing'], 2.0), bord))
    f = _maths(nt, 'ADD', f, _maths(nt, 'MULTIPLY', tache, foyer))
    em = M._n(nt, 'ShaderNodeEmission', name='em')
    em.inputs['Color'].default_value = (*c, 1)
    gain = M._n(nt, 'ShaderNodeValue', name='gain')
    gain.outputs[0].default_value = 1.0
    L(_maths(nt, 'MULTIPLY', f, gain.outputs[0]), em.inputs['Strength'])
    add = M._n(nt, 'ShaderNodeAddShader')
    L(mix.outputs[0], add.inputs[0])
    L(em.outputs[0], add.inputs[1])
    L(add.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    return m


def bois_vrai(nom, sombre, clair, fil='z', veines=7.0, rugo=0.34, gouge=0.5, creux=True):
    """Bois sculpté : veines serrées, pores, traces de gouge, creux assombris."""
    m, nt, b = M._nouvelle('f_bv_' + nom)
    if nt is None:
        return m
    L = nt.links.new
    ech = {'x': (2.5, 16, 16), 'y': (16, 2.5, 16), 'z': (16, 16, 2.5)}[fil]
    n1 = M._bruit(nt, M._coord(nt, ech), 1.4, 3, 0.5, 0.5)
    anneaux = _maths(nt, 'FRACT', _maths(nt, 'MULTIPLY', n1, veines))
    moyen = tuple((a + c) / 2 for a, c in zip(sombre, clair))
    col = M._rampe(nt, anneaux, ((0.0, clair), (0.55, moyen), (0.86, sombre), (1.0, clair)))
    pores = M._bruit(nt, M._coord(nt, tuple(e * 12 for e in ech)), 1.6, 2)
    mul = M._n(nt, 'ShaderNodeVectorMath', operation='MULTIPLY')
    L(col, mul.inputs[0])
    L(M._rampe(nt, pores, ((0.36, (0.55, 0.5, 0.46)), (0.52, (1.08, 1.05, 1.02)))), mul.inputs[1])
    sortie = mul.outputs[0]
    if creux:
        ao = M._n(nt, 'ShaderNodeAmbientOcclusion')
        ao.inputs['Distance'].default_value = 0.018
        ao.samples = 4
        m2 = M._n(nt, 'ShaderNodeVectorMath', operation='MULTIPLY')
        L(sortie, m2.inputs[0])
        L(M._rampe(nt, ao.outputs['AO'], ((0.25, (0.22, 0.17, 0.14)), (0.95, (1.12, 1.1, 1.06)))), m2.inputs[1])
        sortie = m2.outputs[0]
    L(sortie, b.inputs['Base Color'])
    M._set(b, Roughness=rugo, Coat_Weight=0.35, Coat_Roughness=0.18)
    vo = M._n(nt, 'ShaderNodeTexVoronoi')
    vo.inputs['Scale'].default_value = 1.0
    L(M._coord(nt, tuple(e * 5 for e in ech)), vo.inputs['Vector'])
    haut = _maths(nt, 'ADD', _maths(nt, 'MULTIPLY', vo.outputs['Distance'], gouge), _maths(nt, 'MULTIPLY', pores, 0.3))
    M._relief(nt, b, haut, 0.6, 0.004)
    return m


def volume(nom, construire):
    """Matière purement volumique : `construire(nt, vecteur_objet)` -> (couleur (socket ou tuple), force)."""
    m, nt, b = M._nouvelle('f_vol_' + nom)
    if nt is None:
        return m
    nt.nodes.remove(b)
    tc = M._n(nt, 'ShaderNodeTexCoord')
    couleur, force = construire(nt, tc.outputs['Object'])
    em = M._n(nt, 'ShaderNodeEmission', name='em')
    if isinstance(couleur, tuple):
        em.inputs['Color'].default_value = (*couleur, 1)
    else:
        nt.links.new(couleur, em.inputs['Color'])
    gain = M._n(nt, 'ShaderNodeValue', name='gain')
    gain.outputs[0].default_value = 1.0
    nt.links.new(_maths(nt, 'MULTIPLY', force, gain.outputs[0]), em.inputs['Strength'])
    nt.links.new(em.outputs[0], nt.nodes['Material Output'].inputs['Volume'])
    return m


def xyz(nt, vec):
    s = M._n(nt, 'ShaderNodeSeparateXYZ')
    nt.links.new(vec, s.inputs[0])
    return s.outputs


def gain_de(mat):
    return mat.node_tree.nodes['gain'].outputs[0]


def image_pil(nom, pil):
    """Image PIL -> image Blender empaquetée."""
    import numpy as np
    a = np.asarray(pil.convert('RGBA'), np.float32)[::-1] / 255
    im = bpy.data.images.new(nom, pil.width, pil.height, alpha=True)
    im.pixels.foreach_set(a.ravel())
    im.pack()
    return im


def or_etincelle(force=2.6):
    return lum('etin_%d' % int(force * 10), (1.0, 0.48, 0.07), force)


def _etincelle_longue(mat, long=0.016, ep=0.0019):
    """Étincelle effilée le long de X (un fuseau)."""
    me = bpy.data.meshes.new('fuseau')
    v = [(long, 0, 0), (-long, 0, 0), (0, ep, 0), (0, -ep, 0), (0, 0, ep), (0, 0, -ep)]
    me.from_pydata(v, [], [(0, 2, 4), (2, 1, 4), (1, 3, 4), (3, 0, 4), (2, 0, 5), (1, 2, 5), (3, 1, 5), (0, 3, 5)])
    me.materials.append(mat)
    return me


# ---------------------------------------------------------------- 1. la chaussure ailée

def _plume(parent, mat, base, angle, long, larg, y, courbe):
    """Plume dans le plan XZ partant de `base` à `angle` (0 = +X, vers le haut > 0)."""
    n = 22
    d = Vector((math.cos(angle), 0, math.sin(angle)))
    p = Vector((-d.z, 0, d.x))
    v, f = [], []
    for i in range(n + 1):
        u = i / n
        l = larg * 1.18 * (math.sin(math.pi * min(0.94, u * 0.88 + 0.06)) ** 0.42) * (1 - 0.18 * u)
        c = Vector(base) + d * long * u + p * courbe * long * u * u + Vector((0, y - 0.012 * u * u, 0))
        dent = 1 + 0.025 * math.sin(u * 30)
        v += [c + p * l * dent, c + Vector((0, -l * 0.22, 0)), c - p * l * 0.8 * dent]
    for i in range(n):
        a = i * 3
        f += [(a, a + 1, a + 4, a + 3), (a + 1, a + 2, a + 5, a + 4)]
    O._maille('plume', v, f, mat, parent, angle=180, recalc=False)
    tube(parent, mat, [Vector(base) + Vector((0, y - 0.004, 0)),
                       Vector(base) + d * long * 0.5 + p * courbe * long * 0.25 + Vector((0, y - larg * 0.3, 0)),
                       Vector(base) + d * long * 0.92 + p * courbe * long * 0.85 + Vector((0, y - 0.014, 0))],
         [0.0022, 0.0006], 8, 5)


def _aile(parent, sens, g):
    mat = grenu('plume', (0.86, 0.80, 0.70), 0.55, 0.15, 260, Sheen_Weight=0.6, Emission_Color=(0.9, 0.7, 0.5, 1),
                Emission_Strength=0.03)
    bras = [Vector((0, 0, 0)), Vector((sens * 0.045, 0, 0.055)), Vector((sens * 0.10, 0, 0.085)),
            Vector((sens * 0.16, 0, 0.082))]
    tube(parent, mat, bras, [0.016, 0.009, 0.004], 20, 10, aplati=0.6)
    courbe = O._catmull(bras, 40)

    def sur(u):
        return courbe[int(u * 39)]
    for rang, (nb, long0, long1, larg, y, a0, a1) in enumerate((
            (11, 0.085, 0.165, 0.017, 0.008, -82, 12),
            (10, 0.065, 0.095, 0.015, -0.004, -86, 6),
            (9, 0.032, 0.048, 0.012, -0.015, -80, 10))):
        for i in range(nb):
            u = i / (nb - 1)
            a = math.radians(a0 + (a1 - a0) * u ** 1.3) + g.uniform(-0.04, 0.04)
            if sens < 0:
                a = math.pi - a
            _plume(parent, mat, sur(0.05 + 0.93 * u), a, long0 + (long1 - long0) * u ** 0.8, larg,
                   y + 0.0012 * i * (1 if rang == 0 else 0.5), sens * 0.16)


def _brogue(S, cuir2, fil, xs):
    """Coutures en points, perforations, plis : le travail du cordonnier."""
    def flanc(x, t):
        w = O._interp([(a, b) for a, b, c in xs], x)
        h = O._interp([(a, c) for a, b, c in xs], x)
        cy, sz = math.cos(t), math.sin(t)
        return Vector((x, w * math.copysign(abs(cy) ** 0.7, cy), h * abs(sz) ** 0.75))

    def points(courbe, nb, dx=0.0028):
        pts = O._catmull(courbe, nb * 2)
        for i in range(0, nb * 2 - 1, 2):
            a = pts[i]
            b = a.lerp(pts[i + 1], 0.75)
            tube(S, fil, [a, b], 0.00095, 2, 5)
    trou = pbr('perfo', (0.004, 0.0015, 0.0005), 0.8, Specular_IOR_Level=0.05)
    for s in (1, -1):
        q = lambda x, t, s=s: flanc(x, t if s > 0 else math.pi - t) * 1.012
        points([q(-0.115, 0.12), q(-0.08, 0.17), q(-0.02, 0.18), q(0.04, 0.2), q(0.092, 0.25)], 38)
        points([q(-0.092, 0.33), q(-0.05, 0.28), q(0.0, 0.30), q(0.045, 0.50), q(0.066, 0.86)], 30)
        points([q(0.062, 0.18), q(0.070, 0.5), q(0.076, 0.85), q(0.078, 1.2)], 16)
        for i in range(11):        # perforations du bout rapporté
            t = 0.2 + 1.34 * i / 10
            boule(S, trou, 0.0021, flanc(-0.080 - 0.010 * math.sin(t), t if s > 0 else math.pi - t) * 1.008, 8)
        for i in range(8):
            boule(S, trou, 0.0017, q(-0.062 + 0.0125 * i, 0.255 + 0.015 * math.sin(i * 1.3)), 8)
        for k, x0 in enumerate((-0.040, -0.027, -0.016)):      # plis de marche
            tube(S, cuir2, [q(x0, 0.45 + k * 0.08), q(x0 + 0.006, 0.75), q(x0 + 0.002, 1.05), q(x0 + 0.010, 1.3)],
                 [0.0002, 0.0017, 0.0002], 20, 6)
    for i in range(11):            # la fleur perforée sur le bout
        a = TAU * i / 10
        rr = 0.0 if i == 10 else 0.011
        x, y = -0.100 + rr * math.cos(a), rr * math.sin(a)
        w = O._interp([(a_, b) for a_, b, c in xs], x)
        h = O._interp([(a_, c) for a_, b, c in xs], x)
        boule(S, trou, 0.0019, (x, y, h * max(0, 1 - (abs(y) / w) ** (2 / 0.7)) ** 0.38 + 0.0003), 8)


def soulier(graine=1):
    g = random.Random(graine)
    R = O._racine('soulier')

    def patine(nom, a, b_, rugo):
        m, nt, b = M._nouvelle('f_cuir_' + nom)
        if nt is not None:
            br = M._bruit(nt, M._coord(nt), 26, 5, 0.65, 0.6)
            nt.links.new(M._rampe(nt, br, ((0.36, a), (0.62, b_))), b.inputs['Base Color'])
            vo = M._n(nt, 'ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE')
            vo.inputs['Scale'].default_value = 330
            nt.links.new(M._coord(nt), vo.inputs['Vector'])
            M._relief(nt, b, vo.outputs['Distance'], 0.35, 0.0022)
            M._set(b, Roughness=rugo, Coat_Weight=0.35, Coat_Roughness=0.18)
        return m
    cuir = patine('clair', (0.075, 0.017, 0.005), (0.30, 0.085, 0.022), 0.36)
    cuir2 = patine('sombre', (0.018, 0.005, 0.002), (0.075, 0.022, 0.009), 0.42)
    fil = pbr('fil', (0.85, 0.60, 0.26), 0.45, Emission_Color=(0.8, 0.55, 0.2, 1), Emission_Strength=0.05)
    O._tour(R, velours_profond('rouge'), [(0.006, 0.052), (0.05, 0.074), (0.105, 0.078), (0.142, 0.062), (0.153, 0.042),
                                          (0.14, 0.03), (0.001, 0.03)], 96, fond=False,
            module=lambda t, i: 1 + 0.07 * (abs(math.sin(t * 6)) ** 0.35 - 0.8))
    boule(R, velours_profond('rouge'), 0.013, (0, 0, 0.058), 20, (1, 1, 0.6))
    O._anneau(R, laiton(), 0.15, 0.028, 0.012, (0, 0, 0.026), seg=72)
    for i in range(24):
        a = TAU * i / 24
        boule(R, or_(), 0.005, (0.157 * math.cos(a), 0.157 * math.sin(a), 0.026), 8)
    for k in range(3):
        a = TAU * k / 3 - math.pi / 2
        boule(R, laiton(), 0.016, (0.135 * math.cos(a), 0.135 * math.sin(a), 0.013), 14, (1, 1, 0.9))
    S = piece(R, 'soulier', (0, 0, 0.15))
    S.scale = (1.35, 1.35, 1.35)
    n, m = 40, 36
    xs = [(-0.125, 0.012, 0.016), (-0.11, 0.032, 0.036), (-0.08, 0.042, 0.048), (-0.045, 0.043, 0.056),
          (-0.01, 0.042, 0.072), (0.02, 0.043, 0.094), (0.05, 0.043, 0.098), (0.08, 0.040, 0.094),
          (0.098, 0.030, 0.080), (0.104, 0.010, 0.050)]
    v, f = [], []
    for i in range(n):
        u = i / (n - 1)
        x = -0.125 + 0.229 * u
        w = O._interp([(a, b) for a, b, c in xs], x)
        h = O._interp([(a, c) for a, b, c in xs], x)
        for j in range(m):
            t = TAU * j / m
            cy, sz = math.cos(t), math.sin(t)
            y = w * math.copysign(abs(cy) ** 0.7, cy)
            z = (h * abs(sz) ** 0.75) if sz > 0 else -0.012 * abs(sz) ** 0.4
            v.append((x, y, z))
    for i in range(n - 1):
        for j in range(m):
            a, b = i * m + j, i * m + (j + 1) % m
            f.append((a, b, b + m, a + m))
    f += [tuple(range(m - 1, -1, -1)), tuple(range((n - 1) * m, n * m))]
    O._maille('empeigne', v, f, cuir, S)
    O._tour(S, cuir, [(0.040, 0.05), (0.038, 0.085), (0.040, 0.12), (0.045, 0.145), (0.046, 0.152),
                      (0.039, 0.150), (0.034, 0.12)], 56, (0.05, 0, 0), ech=(1.12, 0.98, 1), fond=False)
    O._anneau(S, cuir2, 0.046, 0.011, 0.009, (0.05, 0, 0.148), seg=56)
    for z, rr in ((0.138, 0.0462), (0.160 - 0.004, 0.0475)):
        for i in range(30):
            a, b = TAU * i / 30, TAU * (i + 0.6) / 30
            tube(S, fil, [(0.05 + rr * 1.12 * math.cos(q), rr * 0.98 * math.sin(q), z) for q in (a, b)], 0.0009, 2, 5)
    sem = []
    for s in (1, -1):
        pts = [(a, s * b * 1.10, -0.011) for a, b, c in xs]
        sem += pts if s > 0 else pts[::-1]
    nn = len(sem)
    v = [(x, y, z) for x, y, z in sem] + [(x, y, z - 0.014) for x, y, z in sem]
    f = [tuple(range(nn)), tuple(range(2 * nn - 1, nn - 1, -1))]
    f += [(i, (i + 1) % nn, nn + (i + 1) % nn, nn + i) for i in range(nn)]
    O._maille('semelle', v, f, cuir2, S, angle=35)
    O._boite(S, cuir2, (0.062, 0.082, 0.028), (0.07, 0, -0.037), 0.008)
    for z in (-0.031, -0.041):
        tube(S, cuir, [(0.040, -0.0415, z), (0.101, -0.0415, z)], 0.0011, 2, 5)
    for s in (1, -1):
        for i in range(44):
            x = -0.118 + 0.218 * i / 43
            w = O._interp([(a, b) for a, b, c in xs], x)
            boule(S, fil, 0.0012, (x, s * w * 1.12, -0.017), 6, (1.5, 0.7, 0.8))
    _brogue(S, cuir2, fil, xs)
    for s in (1, -1):
        tube(S, cuir2, [(-0.072, s * 0.040, 0.004), (-0.07, s * 0.030, 0.043), (-0.068, 0.0, 0.052)], 0.0022, 12, 6)
    lacet = pbr('lacet', (0.80, 0.50, 0.11), 0.32, 0.75)
    rangs = [(-0.028, 0.064), (-0.004, 0.080), (0.004, 0.102), (0.003, 0.122), (0.004, 0.142)]
    for (x0, z0), (x1, z1) in zip(rangs, rangs[1:]):
        for s in (1, -1):
            tube(S, lacet, [(x0 + 0.004, s * 0.022, z0), ((x0 + x1) / 2 - 0.006, 0, (z0 + z1) / 2 + 0.002),
                            (x1 + 0.004, -s * 0.022, z1)], 0.0028, 10, 8)
            boule(S, or_(), 0.0048, (x0 + 0.006, s * 0.024, z0), 10)
    for s in (1, -1):
        tube(S, lacet, [(0.006, 0, 0.144), (-0.016, s * 0.03, 0.172), (-0.035, s * 0.036, 0.155),
                        (-0.008, s * 0.008, 0.145)], 0.0028, 24, 8)
        tube(S, lacet, [(0.006, 0, 0.144), (-0.028, s * 0.018, 0.13), (-0.04, s * 0.03, 0.09)], 0.0028, 16, 8)
        boule(S, or_(), 0.0036, (-0.04, s * 0.03, 0.088), 8, (1, 1, 2))
    for i in range(5):
        for s in (1, -1):
            O._anneau(S, or_(), 0.0056, 0.003, 0.003, (-0.026 + 0.031 * min(1, i / 2), s * 0.033, 0.066 + 0.019 * i),
                      (math.pi / 2, 0, 0), 20)
    for sens, cle in ((1, 'aile_d'), (-1, 'aile_g')):
        A = piece(S, cle, (0.05 + sens * 0.04, 0.032, 0.10))
        A.scale = (0.74, 1, 0.9)
        _aile(A, sens, g)
        O._tour(S, or_(), [(0.001, 0), (0.017, 0), (0.017, 0.006), (0.008, 0.012), (0.001, 0.013)], 24,
                (0.05 + sens * 0.046, -0.028, 0.095), rot=(math.pi / 2, 0, 0))
    E = piece(R, 'sillage', (0, 0, 0))
    mat = or_etincelle(2.4)
    for i in range(48):
        o = grains(E, mat, 1, 0.0034, lambda g_, k: (0, 0, 0), g, 'e%02d' % i)[0]
        o['k'], o['hors_cadre'] = i, True
    lampe(S, (0.0, -0.09, 0.0), 0.35, (1.0, 0.7, 0.35))
    return R


def soulier_action(R, n):
    p = parties(R)
    saut = lambda t: lisse(0.36, 0.60, t) - lisse(0.74, 0.96, t)
    battre = lambda t: math.sin(TAU * 4 * t + 0.9)
    anime(p['soulier'], 'location', lambda t: (0, 0, 0.165 - 0.018 * battre(t + 0.04) + 0.090 * saut(t)), n)
    anime(p['soulier'], 'rotation_euler',
          lambda t: (0.06 * math.sin(TAU * t), -0.18 * bosse(0.34, 0.66, t) + 0.14 * bosse(0.7, 0.98, t),
                     0.60 + TAU * lisse(0.52, 0.86, t) + 0.06 * math.sin(TAU * t)), n)
    for s, c in ((1, 'aile_d'), (-1, 'aile_g')):
        anime(p[c], 'rotation_euler',
              lambda t, s=s: (0.1 * battre(t), -s * (0.62 * battre(t) + 0.08), s * (0.22 - 0.34 * battre(t))), n)
    for o in p['sillage'].children:
        i = o['k']
        bras, k = i % 2, i // 2

        def pos(t, k=k, bras=bras):
            a = TAU * (t - k / 24 * 0.22) * 2 + bras * math.pi
            u = k / 24
            r = 0.14 + 0.05 * u
            z = 0.145 + 0.090 * saut(max(0, t - u * 0.12)) - 0.09 * u + 0.012 * math.sin(a * 2)
            return (r * math.cos(a), r * math.sin(a) * 0.8, z)
        anime(o, 'location', pos, n)
        s = max(0.08, 1 - k / 24)
        anime(o, 'scale', lambda t, s=s, i=i: [s * (0.7 + 0.6 * math.sin(TAU * (3 * t + i * 0.37)) ** 2)
                                               * (1 + 0.8 * saut(t))] * 3, n)


# ---------------------------------------------------------------- 2. le tiroir-galaxie

def _galaxie_repli(x, y):
    r = math.hypot(x, y)
    a = math.atan2(y, x)
    bras = max(0.0, math.cos(2 * a - 9 * math.log(r + 0.08))) ** 2
    coeur = math.exp(-(r / 0.16) ** 2)
    v = bras * math.exp(-(r / 0.62) ** 2)
    et = 1.0 if math.sin(x * 913.1 + y * 377.7) * math.sin(x * 211.3 - y * 719.9) > 0.985 else 0.0
    et *= math.exp(-(r / 0.8) ** 2)
    return (coeur + v * 0.16 + et, coeur * 0.85 + v * 0.22 + et, coeur * 0.65 + v * 0.75 + et)


def tiroir_galaxie(graine=2):
    g = random.Random(graine)
    R = O._racine('tiroir_galaxie')
    bois = bois_vrai('vieux_acajou', (0.018, 0.004, 0.0015), (0.135, 0.040, 0.011), 'x', 6, 0.27, 0.35)
    sombre = bois_vrai('vieux_noyer', (0.006, 0.0025, 0.001), (0.058, 0.021, 0.008), 'x', 8, 0.30, 0.5)
    pat = M.metal('vieilor', 0.24)
    lx, ly, h = 0.46, 0.34, 0.13
    py = 0.33
    yc = ly / 2 - py / 2 + 0.06
    for x in (-1, 1):
        O._boite(R, sombre, (0.03, py, h + 0.07), (x * (lx / 2 + 0.019), yc, (h + 0.07) / 2), 0.006)
        # pilastres moulurés
        xf, yf0 = x * (lx / 2 + 0.019), yc - py / 2
        for dx in (-0.008, 0, 0.008):
            tube(R, bois, [(xf + dx, yf0 - 0.001, 0.028), (xf + dx, yf0 - 0.001, h + 0.045)], 0.0036, 2, 10)
        for z in (0.018, h + 0.056):
            O._boite(R, bois, (0.040, 0.014, 0.016), (xf, yf0 - 0.002, z), 0.004)
    O._boite(R, sombre, (lx + 0.068, 0.02, h + 0.07), (0, yc + py / 2 - 0.01, (h + 0.07) / 2), 0.004)
    # corniche en escalier et plinthe
    for dz, e, d in ((0.078, 0.012, 0.075), (0.091, 0.012, 0.100), (0.106, 0.018, 0.132), (0.121, 0.008, 0.112)):
        O._boite(R, bois if e > 0.015 else sombre, (lx + d, py + d - 0.07, e), (0, yc, h + dz), e * 0.42, 4)
    for dz, e, d in ((-0.004, 0.018, 0.09), (-0.020, 0.016, 0.12)):
        O._boite(R, sombre, (lx + d, py + d - 0.07, e), (0, yc, dz), 0.006, 3)
    for x in (-1, 1):
        for y in (-1, 1):
            boule(R, sombre, 0.026, (x * (lx / 2 + 0.028), yc + y * (py / 2 - 0.02), -0.042), 20, (1, 1, 0.75))
    T = piece(R, 'tiroir', (0, 0, 0.012))
    O._boite(T, sombre, (lx, ly, 0.012), (0, 0, 0.006), 0.002)
    for x in (-1, 1):
        O._boite(T, bois, (0.02, ly, h), (x * (lx / 2 - 0.01), 0, h / 2), 0.004)
    O._boite(T, bois, (lx, 0.02, h), (0, ly / 2 - 0.01, h / 2), 0.004)
    yf = -ly / 2 - 0.006
    O._boite(T, bois, (lx + 0.045, 0.026, h + 0.022), (0, yf, h / 2), 0.008)
    # panneau en relief et sa moulure
    O._boite(T, sombre, (lx - 0.07, 0.006, h - 0.05), (0, yf - 0.013, h / 2), 0.003)
    for inset, rr in ((0.062, 0.0048), (0.084, 0.0022)):
        w, hh = (lx - inset) / 2, (h + 0.022 - inset * 0.62) / 2
        for a, b in (((-w, -hh), (w, -hh)), ((w, -hh), (w, hh)), ((w, hh), (-w, hh)), ((-w, hh), (-w, -hh))):
            tube(T, bois, [(a[0], yf - 0.016, h / 2 + a[1]), (b[0], yf - 0.016, h / 2 + b[1])], rr, 2, 10)
    # poignée, rosaces, entrée de serrure
    for s in (-1, 1):
        tube(T, pat, [(0, yf - 0.040, h / 2 - 0.022), (s * 0.028, yf - 0.048, h / 2 - 0.024),
                      (s * 0.058, yf - 0.046, h / 2 - 0.006), (s * 0.055, yf - 0.026, h / 2 + 0.010),
                      (s * 0.076, yf - 0.026, h / 2 + 0.004)], [0.0085, 0.0068, 0.003], 30, 10)
        for i in range(10):
            a = TAU * i / 10
            boule(T, pat, 0.006, (s * 0.057 + 0.012 * math.cos(a), yf - 0.018, h / 2 + 0.009 + 0.012 * math.sin(a)), 8)
        boule(T, or_(), 0.0105, (s * 0.057, yf - 0.022, h / 2 + 0.009), 14, (1, 0.6, 1))
        for z in (0.008, h - 0.008):
            x0, dz = s * (lx / 2 + 0.008), 1 if z < h / 2 else -1
            tube(T, pat, [(x0, yf - 0.015, z + dz * 0.032), (x0, yf - 0.016, z), (x0 - s * 0.034, yf - 0.015, z)],
                 0.0042, 14, 8)
    trou = pbr('trou_serrure', (0.002, 0.001, 0.0005), 0.9)
    boule(T, or_(), 0.017, (0, yf - 0.015, h / 2 + 0.024), 20, (0.75, 0.3, 1.15))
    boule(T, trou, 0.0052, (0, yf - 0.0205, h / 2 + 0.028), 12, (1, 0.4, 1))
    O._boite(T, trou, (0.0048, 0.003, 0.012), (0, yf - 0.0205, h / 2 + 0.018), 0.0008)
    # la galaxie
    fond = pbr('fond_nuit', (0.001, 0.0015, 0.008), 0.8, Specular_IOR_Level=0.0,
               Emission_Color=(0.004, 0.005, 0.03, 1), Emission_Strength=0.2)
    O._boite(T, fond, (lx - 0.04, ly - 0.04, 0.002), (0, 0, 0.0135), 0)

    def disque(parent, z, ech, force, nom):
        """Disque peint dont les bords se perdent dans le noir (force radiale)."""
        m, nt, b = M._nouvelle('f_gal_' + nom)
        if nt is not None:
            nt.nodes.remove(b)
            tc = M._n(nt, 'ShaderNodeTexCoord')
            t = M._n(nt, 'ShaderNodeTexImage')
            t.image = bpy.data.images.load(os.path.join(TEX, 'galaxie.png'), check_existing=True)
            t.extension = 'CLIP'
            nt.links.new(tc.outputs['UV'], t.inputs['Vector'])
            uv = M._n(nt, 'ShaderNodeVectorMath', operation='DISTANCE')
            nt.links.new(tc.outputs['UV'], uv.inputs[0])
            uv.inputs[1].default_value = (0.5, 0.5, 0)
            chute = M._n(nt, 'ShaderNodeMapRange', interpolation_type='SMOOTHSTEP')
            nt.links.new(uv.outputs['Value'], chute.inputs['Value'])
            chute.inputs['From Min'].default_value = 0.22
            chute.inputs['From Max'].default_value = 0.49
            chute.inputs['To Min'].default_value = 1.0
            chute.inputs['To Max'].default_value = 0.0
            em = M._n(nt, 'ShaderNodeEmission')
            nt.links.new(t.outputs['Color'], em.inputs['Color'])
            nt.links.new(_maths(nt, 'MULTIPLY', chute.outputs['Result'], force), em.inputs['Strength'])
            tr = M._n(nt, 'ShaderNodeBsdfTransparent')
            add = M._n(nt, 'ShaderNodeAddShader')
            nt.links.new(tr.outputs[0], add.inputs[0])
            nt.links.new(em.outputs[0], add.inputs[1])
            nt.links.new(add.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
        nb, ra = 64, 0.215 * ech
        me = bpy.data.meshes.new('disque')
        me.from_pydata([(ra * math.cos(TAU * i / nb), ra * math.sin(TAU * i / nb), 0) for i in range(nb)], [],
                       [tuple(range(nb))])
        uvl = me.uv_layers.new()
        for i in range(nb):
            uvl.data[i].uv = (0.5 + 0.5 * math.cos(TAU * i / nb), 0.5 + 0.5 * math.sin(TAU * i / nb))
        me.materials.append(m)
        o = O._lier(bpy.data.objects.new('disque', me))
        o.parent = parent
        o.location = (0, 0, z)
        o.scale = (1.0, 0.74, 1.0)
        o.visible_shadow = False
        return o
    for i, (z, e, f_, cle) in enumerate(((0.017, 1.04, 2.2, 'galaxie'), (0.038, 0.78, 0.40, 'voile1'),
                                         (0.062, 0.46, 0.35, 'voile2'))):
        G = piece(T, cle, (0, 0.0, 0))
        disque(G, z, e, f_, cle)
    E = piece(T, 'etoiles', (0, 0, 0))
    mats = [lum('etoile_b', (0.30, 0.50, 1.0), 6), lum('etoile_o', (1.0, 0.62, 0.22), 6),
            lum('etoile_v', (0.60, 0.25, 1.0), 6)]
    for i in range(300):
        r = abs(g.gauss(0, 0.09))
        a = 1.9 * math.log(r + 0.03) * 2 + math.pi * (i % 2) + g.gauss(0, 0.34)
        z = 0.022 + abs(g.gauss(0, 0.032)) + 0.075 * math.exp(-(r / 0.06) ** 2) * g.random()
        o = grains(E, mats[i % 3], 1, 0.0017 if i % 7 else 0.0034, lambda g_, k: (0, 0, z), g, 'et%03d' % i)[0]
        o['r'], o['a'], o['z'], o['k'] = min(r, 0.18), a, z, i
    # étoile filante : un trait effilé, redessiné à chaque image
    m, nt, b = M._nouvelle('f_traine')
    if nt is not None:
        nt.nodes.remove(b)
        at = M._n(nt, 'ShaderNodeAttribute', attribute_name='col')
        u = M._n(nt, 'ShaderNodeAttribute', attribute_name='lueur')
        em = M._n(nt, 'ShaderNodeEmission')
        nt.links.new(at.outputs['Color'], em.inputs['Color'])
        force = _maths(nt, 'MULTIPLY', _maths(nt, 'POWER', u.outputs['Fac'], 1.6), 3.2)
        nt.links.new(force, em.inputs['Strength'])
        tr = M._n(nt, 'ShaderNodeBsdfTransparent')
        mix = M._n(nt, 'ShaderNodeMixShader')
        nt.links.new(u.outputs['Fac'], mix.inputs[0])
        add = M._n(nt, 'ShaderNodeAddShader')
        nt.links.new(tr.outputs[0], add.inputs[0])
        nt.links.new(em.outputs[0], add.inputs[1])
        nt.links.new(add.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    F = piece(R, 'filante', (0, 0, 0))
    me = bpy.data.meshes.new('traine')
    o = O._lier(bpy.data.objects.new('traine', me))
    o.parent = F
    o.visible_shadow = False
    H = piece(R, 'tete_filante', (0, 0, 0))
    boule(H, lum('tete_f', (0.55, 0.75, 1.0), 3.0), 0.0062, (0, 0, 0), 14)
    for a in (0, math.pi / 2):
        tube(H, lum('croix_f', (0.65, 0.8, 1.0), 2.0),
             [(-0.028 * math.cos(a), 0, -0.028 * math.sin(a)), (0, 0, 0), (0.028 * math.cos(a), 0, 0.028 * math.sin(a))],
             [0.0001, 0.0018, 0.0001], 13, 5)
    L = lampe(T, (0, 0.0, 0.1), 1.3, (0.32, 0.38, 1.0), 0.09)
    L['piece'] = 'halo'
    return R


def _trajet(u):
    return Vector((-0.17 + 0.36 * u, -0.17 - 0.07 * u + 0.05 * math.sin(math.pi * u),
                   0.06 + 0.28 * math.sin(math.pi * min(1, u * 0.92))))


def tiroir_galaxie_action(R, n):
    p = parties(R)
    ouv = lambda t: lisse(0.02, 0.24, t) - lisse(0.88, 0.99, t)
    anime(p['tiroir'], 'location', lambda t: (0, -0.02 - 0.17 * ouv(t), 0.012), n)
    for cle, v in (('galaxie', 1), ('voile1', 2), ('voile2', -2)):
        anime(p[cle].children[0], 'rotation_euler', lambda t, v=v: (0, 0, 0.10 * v * math.sin(TAU * t) + v), n)
    for o in p['etoiles'].children:
        r, a, z, k = o['r'], o['a'], o['z'], o['k']
        anime(o, 'location', lambda t, r=r, a=a, z=z: (r * math.cos(a - TAU * t / 2 * (1 + 0.5 * (r < 0.06))) * 1.12,
                                                       r * math.sin(a - TAU * t / 2 * (1 + 0.5 * (r < 0.06))) * 0.82,
                                                       z * (0.4 + 0.6 * ouv(t))), n)
        anime(o, 'scale', lambda t, k=k: [(0.3 + 0.9 * math.sin(math.pi * (2 * t + k * 0.618)) ** 2) * ouv(t)] * 3, n)
    tete = lambda t: min(1.0, max(0.0, (t - 0.36) / 0.40))
    anime(p['tete_filante'], 'location', lambda t: _trajet(tete(t)), n)
    anime(p['tete_filante'], 'scale', lambda t: [max(0.001, lisse(0.36, 0.42, t) - lisse(0.70, 0.80, t))] * 3, n)
    anime(p['halo'], 'location', lambda t: (0, 0, 0.02 + 0.09 * ouv(t)), n)
    trace = p['filante'].children[0]
    mat = bpy.data.materials['f_traine']

    def maj(t):
        u = tete(t)
        v, f, col, luu = [], [], [], []
        if 0.37 < t < 0.86:
            queue = max(0.0, u - 0.42 * (1 - lisse(0.72, 0.86, t)))
            fin = 1 - lisse(0.74, 0.86, t)
            pts = [_trajet(queue + (u - queue) * i / 40) for i in range(41)]
            O._tube_data(v, f, pts, [0.00005, 0.0012, 0.0045], 8, False)
            for i in range(41):
                w = i / 40
                c = Vector((0.35, 0.12, 0.9)).lerp(Vector((0.25, 0.55, 1.0)), min(1, w * 1.8))
                c = c.lerp(Vector((0.85, 0.93, 1.0)), max(0, w * 2.4 - 1.4))
                col += [c] * 8
                luu += [w * fin] * 8
        me = bpy.data.meshes.new('traine')
        me.from_pydata([tuple(q) for q in v], [], f)
        if v:
            a = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
            a.data.foreach_set('color', [x for c in col for x in (c[0], c[1], c[2], 1.0)])
            a = me.attributes.new('lueur', 'FLOAT', 'POINT')
            a.data.foreach_set('value', luu)
        me.materials.append(mat)
        trace.data = me
    maj(0.6)
    return maj


# ---------------------------------------------------------------- 3. la boîte à musique au cygne

def _note(parent, mat, double=False):
    for i, x in enumerate((0, 0.024) if double else (0,)):
        o = boule(parent, mat, 0.010, (x, 0, i * 0.004), 14, (1.25, 0.6, 0.9))
        tube(parent, mat, [(x + 0.011, 0, i * 0.004), (x + 0.011, 0, 0.046 + i * 0.004)], 0.0022, 2, 8)
    if double:
        tube(parent, mat, [(0.011, 0, 0.046), (0.035, 0, 0.05)], 0.0044, 2, 8)
    else:
        tube(parent, mat, [(0.011, 0, 0.046), (0.026, 0, 0.032), (0.022, 0, 0.016)], [0.004, 0.0012], 12, 8)


def _cygne(parent, mat):
    boule(parent, mat, 0.03, (0.006, 0, 0.032), 28, (1.5, 0.95, 0.82))
    tube(parent, mat, [(-0.022, 0, 0.038), (-0.048, 0, 0.052), (-0.046, 0, 0.082), (-0.026, 0, 0.100),
                       (-0.030, 0, 0.116), (-0.046, 0, 0.116)], [0.014, 0.0085, 0.0065, 0.0065], 32, 14)
    boule(parent, mat, 0.0105, (-0.047, 0, 0.114), 16, (1.25, 0.9, 0.95))
    bec = pbr('bec', (0.85, 0.32, 0.03), 0.3, Coat_Weight=0.5)
    tube(parent, bec, [(-0.056, 0, 0.114), (-0.068, 0, 0.106)], [0.005, 0.0006], 4, 10)
    for s in (-1, 1):
        boule(parent, pbr('oeil', (0.005, 0.004, 0.004), 0.05), 0.0018, (-0.052, s * 0.0082, 0.117), 8)
        for i in range(6):
            tube(parent, mat, [(-0.012, s * (0.027 - i * 0.001), 0.036 + i * 0.003),
                               (0.025, s * (0.03 - i * 0.002), 0.042 + i * 0.005),
                               (0.058 + i * 0.002, s * (0.012 - i * 0.001), 0.040 + i * 0.011)],
                 [0.005, 0.007, 0.001], 14, 8, aplati=0.45)


def boite_musique(graine=3):
    g = random.Random(graine)
    R = O._racine('boite_musique')
    bois, bois2 = M.bois('noyer'), M.bois('acajou')
    lx, ly, h = 0.30, 0.22, 0.10
    for x in (-1, 1):
        for y in (-1, 1):
            boule(R, laiton(), 0.018, (x * 0.135, y * 0.095, 0.012), 14, (1, 1, 0.75))
    z0 = 0.022
    O._boite(R, bois, (lx, ly, 0.02), (0, 0, z0 + 0.01), 0.006)
    for x in (-1, 1):
        O._boite(R, bois, (0.022, ly, h), (x * (lx / 2 - 0.011), 0, z0 + h / 2), 0.006)
    for y in (-1, 1):
        O._boite(R, bois, (lx - 0.03, 0.022, h), (0, y * (ly / 2 - 0.011), z0 + h / 2), 0.006)
    haut = z0 + h
    # marqueterie et filets
    O._boite(R, bois2, (lx - 0.07, 0.006, h - 0.045), (0, -ly / 2 - 0.001, z0 + h / 2), 0.002)
    for z in (z0 + 0.014, haut - 0.014):
        tube(R, laiton(), [(-lx / 2 + 0.02, -ly / 2 - 0.004, z), (lx / 2 - 0.02, -ly / 2 - 0.004, z)], 0.0028, 2, 8)
    for x in (-1, 1):
        for y in (-1, 1):
            tube(R, laiton(), [(x * lx / 2, y * ly / 2, z0 + 0.004), (x * lx / 2, y * ly / 2, haut)], 0.0075, 2, 10)
            boule(R, or_(), 0.010, (x * lx / 2, y * ly / 2, haut + 0.003), 12)
    for i in range(5):
        boule(R, or_(), 0.009 if i == 2 else 0.006,
              ((i - 2) * 0.022, -ly / 2 - 0.006, z0 + h / 2), 12, (1, 0.4, 1.4 if i == 2 else 1))
    # intérieur : miroir à l'arrière, cylindre à picots à l'avant
    O._boite(R, velours_profond('rouge'), (lx - 0.045, ly - 0.045, 0.008), (0, 0, haut - 0.048), 0.002)
    O._tour(R, pbr('miroir', (0.75, 0.80, 0.85), 0.02, 1.0), [(0.001, 0), (0.074, 0), (0.074, 0.004), (0.001, 0.004)],
            48, (-0.02, 0.018, haut - 0.012))
    O._anneau(R, laiton(), 0.076, 0.012, 0.007, (-0.02, 0.018, haut - 0.01), seg=56)
    C = piece(R, 'cylindre', (0.0, -0.07, haut - 0.014))
    O._tour(C, laiton(), [(0.001, -0.11), (0.021, -0.11), (0.021, 0.11), (0.001, 0.11)], 32, rot=(0, math.pi / 2, 0))
    for i in range(110):
        x, a = -0.098 + 0.196 * ((i * 0.618) % 1), g.uniform(0, TAU)
        boule(C, or_(), 0.0026, (x, 0.022 * math.cos(a), 0.022 * math.sin(a)), 6)
    for i in range(26):
        x = -0.10 + 0.2 * i / 25
        tube(R, M.metal('fer', 0.2), [(x, -0.035, haut - 0.018), (x, -0.052 + i * 0.0003, haut - 0.002)],
             0.0022, 2, 5, aplati=0.5)
    # manivelle
    K = piece(R, 'manivelle', (lx / 2 + 0.006, 0.0, z0 + h * 0.55))
    tube(K, laiton(), [(0, 0, 0), (0.03, 0, 0)], 0.007, 2, 10)
    tube(K, laiton(), [(0.028, 0, 0), (0.034, 0, 0.03), (0.034, 0, 0.052)], 0.0055, 12, 10)
    O._tour(K, M.bois('acajou', 'z'), [(0.006, 0), (0.013, 0.008), (0.012, 0.028), (0.005, 0.036)], 16,
            (0.034, 0, 0.052), rot=(0, math.pi / 2, 0))
    # couvercle ouvert
    V = piece(R, 'couvercle', (0, ly / 2, haut + 0.006))
    O._boite(V, bois, (lx + 0.012, ly + 0.008, 0.022), (0, -ly / 2, 0.011), 0.008)
    O._boite(V, velours_profond('rouge'), (lx - 0.05, ly - 0.05, 0.006), (0, -ly / 2, -0.002), 0.002)
    for x in (-1, 1):
        tube(V, laiton(), [(x * 0.122, -0.022, -0.006), (x * 0.122, -ly + 0.022, -0.006)], 0.004, 2, 8)
    for y in (-0.022, -ly + 0.022):
        tube(V, laiton(), [(-0.122, y, -0.006), (0.122, y, -0.006)], 0.004, 2, 8)
    for i in range(44):
        grains(V, or_(), 1, 0.0028, lambda g_, k: (g.uniform(-0.105, 0.105), g.uniform(-ly + 0.04, -0.04), -0.006), g)
    for s in (-1, 1):       # rinceaux dorés : au couvercle et sur la façade
        for pts, r0 in ((((0.004, 0.0), (0.028, 0.022), (0.052, 0.018), (0.05, 0.004), (0.04, 0.008)), 0.0045),
                        (((0.006, -0.006), (0.038, -0.022), (0.072, -0.008), (0.066, 0.004)), 0.0036),
                        (((0.0, 0.004), (0.01, 0.032), (0.024, 0.044)), 0.004)):
            tube(V, or_(), [(s * x, -ly / 2 - z, -0.008) for x, z in pts], [r0, r0 * 0.25], 24, 8)
            tube(R, or_(), [(s * x * 1.15, -ly / 2 - 0.006, z0 + h / 2 + z * 0.7) for x, z in pts],
                 [r0 * 0.8, r0 * 0.2], 24, 8)
    boule(V, or_(), 0.008, (0, -ly / 2, -0.008), 12, (1, 2.4, 0.5))
    Cy = piece(R, 'cygne', (-0.02, 0.018, haut - 0.008))
    _cygne(Cy, pbr('porcelaine', (0.86, 0.86, 0.90), 0.12, Coat_Weight=0.7, Coat_Roughness=0.03))
    for i in range(3):
        N = piece(R, 'note%d' % i, (0, 0, 0))
        _note(N, lum('note%d' % i, ((1.0, 0.62, 0.15), (0.35, 0.8, 1.0), (1.0, 0.35, 0.6))[i], 2.2), i == 1)
    lampe(R, (-0.02, -0.03, haut + 0.10), 0.5, (1.0, 0.68, 0.35), 0.04)
    return R


def boite_musique_action(R, n):
    p = parties(R)
    haut = 0.122
    anime(p['manivelle'], 'rotation_euler', lambda t: (-TAU * 2 * t, 0, 0), n)
    anime(p['cylindre'], 'rotation_euler', lambda t: (TAU * t, 0, 0), n)
    anime(p['cygne'], 'rotation_euler', lambda t: (0, 0, 0.45 + TAU * (t - 0.70)), n)
    anime(p['couvercle'], 'rotation_euler', lambda t: (-1.88 - 0.05 * math.sin(TAU * 3 * t), 0, 0), n)
    for i, (x0, x1) in enumerate(((-0.09, -0.17), (0.02, 0.01), (0.10, 0.17))):
        d = 0.06 + i * 0.26

        def pos(t, i=i, x0=x0, x1=x1, d=d):
            u = min(1, max(0, (t - d) / 0.42))
            return (x0 + (x1 - x0) * u + 0.02 * math.sin(u * 9 + i), -0.07, haut + 0.04 + 0.24 * u)
        anime(p['note%d' % i], 'location', pos, n)
        anime(p['note%d' % i], 'scale', lambda t, d=d: [1.5 * lisse(d, d + 0.08, t) * (1 - lisse(d + 0.33, d + 0.44, t))
                                                        + 0.001] * 3, n)
        anime(p['note%d' % i], 'rotation_euler', lambda t, i=i: (0, 0.3 * math.sin(TAU * 2 * t + i), 0), n)


# ---------------------------------------------------------------- 4. la boule de verre

def _fumee(nom, couleur, force):
    m, nt, b = M._nouvelle('f_' + nom)
    if nt is None:
        return m
    nt.nodes.remove(b)
    sortie = nt.nodes['Material Output']
    tc = M._n(nt, 'ShaderNodeTexCoord')
    mp = M._n(nt, 'ShaderNodeMapping', name='mapping')
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
    bruit = M._bruit(nt, mp.outputs['Vector'], 13, 4, 0.6, 2.4)
    r = M._n(nt, 'ShaderNodeMapRange')
    r.inputs['From Min'].default_value = 0.52
    r.inputs['From Max'].default_value = 0.72
    r.clamp = True
    nt.links.new(bruit, r.inputs['Value'])
    fort = M._n(nt, 'ShaderNodeMath', operation='MULTIPLY', name='force')
    fort.inputs[1].default_value = force
    nt.links.new(r.outputs['Result'], fort.inputs[0])
    em = M._n(nt, 'ShaderNodeEmission')
    em.inputs['Color'].default_value = (*couleur, 1)
    nt.links.new(fort.outputs[0], em.inputs['Strength'])
    nt.links.new(em.outputs[0], sortie.inputs['Volume'])
    return m


def _spirale_turquoise(nt, vec):
    L = nt.links.new
    x, y, z = xyz(nt, vec)
    r = _maths(nt, 'POWER', _maths(nt, 'ADD', _maths(nt, 'MULTIPLY', x, x), _maths(nt, 'MULTIPLY', z, z)), 0.5)
    a = _maths(nt, 'ARCTAN2', z, x)
    br = M._bruit(nt, vec, 20, 3, 0.55, 0.4)
    fin = M._bruit(nt, vec, 55, 3, 0.65, 1.8)
    phase = _maths(nt, 'ADD', _maths(nt, 'SUBTRACT', _maths(nt, 'MULTIPLY', a, 3), _maths(nt, 'MULTIPLY', r, 75)),
                   _maths(nt, 'MULTIPLY', br, 3.2))
    bras = _maths(nt, 'POWER', _maths(nt, 'ADD', 0.5, _maths(nt, 'MULTIPLY', _maths(nt, 'COSINE', phase), 0.5)), 3)
    fils = _maths(nt, 'POWER', _maths(nt, 'MAXIMUM', _maths(nt, 'SUBTRACT', 1.0, _maths(
        nt, 'MULTIPLY', _maths(nt, 'ABSOLUTE', _maths(nt, 'SUBTRACT', fin, 0.5)), 14)), 0), 2)
    chute = _maths(nt, 'MAXIMUM', _maths(nt, 'SUBTRACT', 1.0, _maths(nt, 'DIVIDE', r, 0.112)), 0)
    prof = _maths(nt, 'POWER', 2.718, _maths(nt, 'MULTIPLY', _maths(nt, 'POWER', _maths(
        nt, 'DIVIDE', _maths(nt, 'ADD', y, _maths(nt, 'MULTIPLY', _maths(nt, 'SUBTRACT', br, 0.5), 0.09)), 0.035), 2), -1))
    d = _maths(nt, 'ADD', _maths(nt, 'MULTIPLY', bras, _maths(nt, 'ADD', 0.55, _maths(nt, 'MULTIPLY', fils, 2.0))),
               _maths(nt, 'MULTIPLY', fils, 0.10))
    d = _maths(nt, 'MULTIPLY', _maths(nt, 'MULTIPLY', d, chute), prof)
    coeur = _maths(nt, 'POWER', 2.718, _maths(nt, 'MULTIPLY', _maths(nt, 'POWER', _maths(
        nt, 'DIVIDE', _maths(nt, 'ADD', r, _maths(nt, 'ABSOLUTE', y)), 0.024), 2), -1))
    d = _maths(nt, 'ADD', d, _maths(nt, 'MULTIPLY', coeur, 1.2))
    col = M._rampe(nt, d, ((0.05, (0.0, 0.07, 0.22)), (0.45, (0.0, 0.62, 0.48)), (1.3, (0.35, 1.0, 0.72))))
    halo = _maths(nt, 'MULTIPLY', _maths(nt, 'MULTIPLY', br, br), _maths(nt, 'MULTIPLY', chute, 0.06))
    return col, _maths(nt, 'MULTIPLY', _maths(nt, 'ADD', d, halo), 36.0)


def _poisson_or(P):
    m, nt, b = M._nouvelle('f_ecailles')
    if nt is not None:
        tc = M._n(nt, 'ShaderNodeTexCoord')
        z = xyz(nt, tc.outputs['Object'])[2]
        g = _maths(nt, 'ADD', _maths(nt, 'MULTIPLY', z, 38.0), 0.5)
        col = M._rampe(nt, g, ((0.1, (1.0, 0.72, 0.22)), (0.5, (1.0, 0.36, 0.02)), (0.92, (0.55, 0.055, 0.0))))
        vo = M._n(nt, 'ShaderNodeTexVoronoi')
        vo.inputs['Scale'].default_value = 260
        nt.links.new(M._coord(nt, (1, 0.6, 1.25)), vo.inputs['Vector'])
        mul = M._n(nt, 'ShaderNodeVectorMath', operation='MULTIPLY')
        nt.links.new(col, mul.inputs[0])
        nt.links.new(M._rampe(nt, vo.outputs['Distance'], ((0.25, (1.25, 1.2, 1.0)), (0.8, (0.4, 0.3, 0.2)))),
                     mul.inputs[1])
        nt.links.new(mul.outputs[0], b.inputs['Base Color'])
        nt.links.new(mul.outputs[0], b.inputs['Emission Color'])
        M._set(b, Metallic=0.65, Roughness=0.22, Emission_Strength=0.45, Coat_Weight=0.6)
        M._relief(nt, b, vo.outputs['Distance'], 0.8, 0.0025)
    voile = pbr('nageoire', (1.0, 0.30, 0.02), 0.3, Alpha=0.72, Emission_Color=(1.0, 0.22, 0.0, 1),
                Emission_Strength=0.5)
    rayon = pbr('rayon_n', (1.0, 0.62, 0.12), 0.3, 0.4, Emission_Color=(1.0, 0.45, 0.02, 1), Emission_Strength=0.7)
    st = []
    for x, w, h, c in ((-0.031, 0.001, 0.0015, -0.001), (-0.027, 0.0048, 0.0060, -0.0005), (-0.020, 0.0085, 0.0110, 0),
                       (-0.010, 0.0105, 0.0145, 0), (0.001, 0.0100, 0.0140, 0), (0.011, 0.0072, 0.0105, 0.0004),
                       (0.019, 0.0042, 0.0062, 0.001), (0.025, 0.0022, 0.0042, 0.0015)):
        st.append((x, w, c - h, c + h))
    loft(P, m, st, 32, 'corps_poisson', 80)
    Q = piece(P, 'queue', (0.024, 0, 0.001))
    for s in (1, -1):           # deux voiles de queue
        def q(u, v, s=s):
            l = 0.044 * (0.62 + 0.38 * math.sin(math.pi * (0.15 + 0.7 * v)) ** 0.5 + 0.28 * v ** 3)
            a = s * (0.05 + 0.95 * v)
            return (l * u * math.cos(a * 0.62), 0.006 * math.sin(u * 5 + v * 7) * u,
                    l * u * math.sin(a * 0.85) + s * 0.004 * (1 - u) - 0.008 * u * u)
        nappe(Q, voile, q, 20, 14, 'caudale')
        for k in range(6):
            tube(Q, rayon, [q(u / 6, k / 5) for u in range(7)], [0.0008, 0.0002], 14, 4)
    dos = lambda u, v: (-0.014 + 0.028 * u + 0.012 * v * u, 0.002 * math.sin(u * 9) * v,
                        0.0125 + 0.019 * v * math.sin(math.pi * min(1, u * 0.85 + 0.12)) ** 0.7 - 0.004 * u * u)
    nappe(P, voile, dos, 16, 6, 'dorsale')
    for k in range(7):
        tube(P, rayon, [dos(k / 7, v / 3) for v in range(4)], [0.0007, 0.0002], 8, 4)
    for s in (-1, 1):
        pec = lambda u, v, s=s: (-0.010 + 0.022 * u, s * (0.0095 + 0.010 * u), -0.004 - 0.016 * u * v + 0.002 * math.sin(u * 8))
        nappe(P, voile, pec, 10, 6, 'pectorale')
        boule(P, pbr('blanc_p', (0.75, 0.55, 0.25), 0.15), 0.0036, (-0.0215, s * 0.0078, 0.0028), 16, (1, 0.6, 1))
        boule(P, pbr('oeil', (0.005, 0.004, 0.004), 0.05), 0.0025, (-0.0222, s * 0.0094, 0.0028), 14)
        tube(P, rayon, [(-0.015, s * 0.0102, 0.010), (-0.012, s * 0.0115, 0.000), (-0.015, s * 0.0098, -0.009)],
             [0.0004, 0.0008, 0.0003], 12, 5)
    tube(P, rayon, [(-0.0312, -0.002, -0.002), (-0.0285, -0.0036, -0.0035), (-0.026, -0.0048, -0.0026)], 0.0006, 8, 5)


def boule_cristal(graine=4):
    g = random.Random(graine)
    R = O._racine('boule_cristal')
    O._tour(R, M.bois('noyer'), [(0.001, 0), (0.125, 0), (0.128, 0.014), (0.112, 0.022), (0.108, 0.034),
                                 (0.094, 0.04), (0.001, 0.04)], 72)
    O._tour(R, laiton(), [(0.095, 0.038), (0.099, 0.046), (0.090, 0.052), (0.066, 0.056), (0.046, 0.070),
                          (0.052, 0.080), (0.040, 0.090), (0.001, 0.090)], 64)
    for i in range(44):
        a = TAU * i / 44
        boule(R, or_(), 0.0046, (0.0985 * math.cos(a), 0.0985 * math.sin(a), 0.0465), 10)
    c, r = Vector((0, 0, 0.215)), 0.125
    cisele = M.metal('vieilor', 0.2)
    for k in range(3):          # trois serres fines, à écailles ciselées
        a = TAU * k / 3 - math.pi / 2 + 0.25
        d = Vector((math.cos(a), math.sin(a), 0))
        H = lambda x, z: d * x + Vector((0, 0, z))
        chemin = O._catmull([H(0.045, 0.072), H(0.098, 0.074), H(0.128, 0.102), H(0.118, 0.134), H(0.134, 0.168),
                             H(0.130, 0.200), H(0.108, 0.222)], 44)
        tube(R, cisele, chemin, [0.0115, 0.0105, 0.008, 0.0085, 0.0068, 0.005, 0.0004], 44, 14)
        for i in range(2, 34, 2):           # écailles du dos de la serre
            p, t = chemin[i], (chemin[i + 1] - chemin[i - 1]).normalized()
            dehors = t.cross(Vector((-d.y, d.x, 0))).normalized()
            if dehors.dot(d) < 0:
                dehors = -dehors
            e = boule(R, or_(), 0.0062 - i * 0.00006, p + dehors * (0.0075 - i * 0.0001), 10, (0.8, 0.8, 0.8))
        for i in (13, 27, 36):
            t = (chemin[i + 1] - chemin[i - 1]).normalized()
            o = O._anneau(R, or_(), 0.0100 - i * 0.00012, 0.0042, 0.0035, chemin[i], seg=28)
            o.rotation_euler = t.to_track_quat('Z', 'Y').to_euler()
        tube(R, or_(), [H(0.123, 0.106), H(0.150, 0.100), H(0.153, 0.082)], [0.005, 0.0003], 14, 8)
    o = boule(R, cristal('boule', (0.93, 0.99, 1.0), 0.0, 1.16), r, c, 96)
    o.visible_shadow = False
    F = piece(R, 'fumee', c)
    boule(F, volume('turquoise', _spirale_turquoise), r * 0.93, (0, 0, 0), 48)
    E = piece(R, 'paillettes', c)
    for i in range(110):
        d = Vector((g.gauss(0, 1), g.gauss(0, 1), g.gauss(0, 1))).normalized() * g.random() ** 0.5 * r * 0.84
        o = grains(E, lum('paillette', (0.25, 1.0, 0.75), 3.5), 1, 0.0017, lambda g_, k: d, g, 'pa%02d' % i)[0]
        o['k'] = i
    P = piece(R, 'poisson', c)
    _poisson_or(P)
    L = lampe(R, c, 0.35, (0.15, 1.0, 0.8), 0.07)
    L['piece'] = 'coeur'
    lampe(P, (0, -0.045, 0.02), 0.035, (1.0, 0.75, 0.45), 0.012)
    return R


def boule_cristal_action(R, n):
    p = parties(R)
    anime(p['fumee'], 'rotation_euler', lambda t: (0, -TAU * t, 0), n)
    for o in p['paillettes'].children:
        k = o['k']
        anime(o, 'scale', lambda t, k=k: [0.15 + 1.3 * max(0, math.sin(TAU * (2 * t + k * 0.618))) ** 3] * 3, n)
    anime(p['paillettes'], 'rotation_euler', lambda t: (0, -TAU * t, 0), n)
    c = Vector((0, 0, 0.215))
    ang = lambda t: TAU * t - 4.4
    anime(p['poisson'], 'location', lambda t: c + Vector((0.048 * math.cos(ang(t)), -0.02 + 0.05 * math.sin(ang(t)),
                                                          0.020 * math.sin(TAU * 2 * t) - 0.005)), n)
    # de profil devant nous, il fait demi-tour au fond
    anime(p['poisson'], 'rotation_euler', lambda t: (0, -0.18 * math.cos(TAU * 2 * t), ang(t) - math.pi / 2), n)
    anime(p['poisson'], 'scale', lambda t: [max(0.001, lisse(0.08, 0.24, t) - lisse(0.80, 0.95, t)) * 1.5] * 3, n)
    anime(p['queue'], 'rotation_euler', lambda t: (0, 0, 0.45 * math.sin(TAU * 5 * t)), n)
    f = gain_de(p['fumee'].children[0].data.materials[0])
    anime_val(f, lambda t: 0.8 + 0.55 * math.sin(math.pi * t) ** 2, n)
    anime(p['coeur'], 'location', lambda t: c + Vector((0.03 * math.sin(TAU * t), 0, 0.02 * math.sin(TAU * 2 * t))), n)


# ---------------------------------------------------------------- 5. le manège

def _cheval(parent, robe, selle, crin):
    """Cheval au galop, long de 10 cm, tête vers +X."""
    boule(parent, robe, 0.022, (0.0, 0, 0.0), 24, (1.65, 0.82, 0.95))
    tube(parent, robe, [(0.020, 0, 0.004), (0.038, 0, 0.026), (0.043, 0, 0.048)], [0.017, 0.010, 0.0085], 14, 12,
         aplati=0.7)
    tube(parent, robe, [(0.037, 0, 0.051), (0.052, 0, 0.048), (0.066, 0, 0.032)], [0.0105, 0.0075, 0.005], 14, 12,
         aplati=0.8)
    for s in (-1, 1):
        tube(parent, robe, [(0.041, s * 0.006, 0.056), (0.039, s * 0.008, 0.071)], [0.0042, 0.0004], 4, 8)
        boule(parent, pbr('oeil', (0.005, 0.004, 0.004), 0.05), 0.0022, (0.052, s * 0.0072, 0.050), 8)
        for pts in (((0.024, -0.008), (0.048, -0.018), (0.042, -0.040)), ((-0.024, -0.008), (-0.048, -0.028),
                                                                           (-0.060, -0.048))):
            d = 0.004 * s
            p = [(x + d, s * 0.012, z + (abs(d) if s > 0 else 0)) for x, z in pts]
            tube(parent, robe, p, [0.0075, 0.0042, 0.0036], 16, 8)
            boule(parent, or_(), 0.0046, p[-1], 8)
    for i in range(6):
        u = i / 5
        x, z = 0.022 + 0.022 * u, 0.020 + 0.042 * u
        tube(parent, crin, [(x, 0, z), (x - 0.016, 0.004, z + 0.002), (x - 0.027, -0.003, z - 0.012)],
             [0.0045, 0.0006], 10, 6)
    for k in (-1, 0, 1):
        tube(parent, crin, [(-0.032, 0, 0.006), (-0.055, k * 0.007, 0.018), (-0.062, k * 0.012, -0.018)],
             [0.007, 0.0008], 16, 8)
    boule(parent, selle, 0.0215, (-0.004, 0, 0.006), 20, (0.85, 0.94, 0.9))
    O._anneau(parent, or_(), 0.0195, 0.0035, 0.003, (-0.004, 0, 0.004), (0, math.pi / 2, 0), 32)
    tube(parent, or_(), [(0.062, 0, 0.040), (0.035, 0.012, 0.020), (0.004, 0.014, 0.026)], 0.0013, 12, 6)


def manege(graine=5):
    R = O._racine('manege')
    creme = pbr('creme', (0.80, 0.68, 0.44), 0.35, Coat_Weight=0.4)
    rouge = pbr('rouge_email', (0.38, 0.012, 0.014), 0.25, Coat_Weight=0.6)
    O._tour(R, M.bois('noyer'), [(0.001, 0), (0.215, 0), (0.22, 0.016), (0.20, 0.022), (0.196, 0.046),
                                 (0.182, 0.052), (0.001, 0.052)], 72)
    O._anneau(R, laiton(), 0.20, 0.022, 0.008, (0, 0, 0.034), seg=72)
    amp = lum('ampoule_m', (1.0, 0.66, 0.24), 12)
    for i in range(24):
        a = TAU * i / 24
        boule(R, amp, 0.0055, (0.206 * math.cos(a), 0.206 * math.sin(a), 0.034), 8)
    P = piece(R, 'plateau', (0, 0, 0.052))
    O._tour(P, M.bois('miel'), [(0.001, 0), (0.188, 0), (0.188, 0.008), (0.001, 0.012)], 72)
    O._anneau(P, or_(), 0.186, 0.008, 0.008, (0, 0, 0.008), seg=72)
    # colonne aux miroirs
    O._tour(P, creme, [(0.052, 0.01), (0.042, 0.03), (0.040, 0.205), (0.05, 0.225)], 8, angle=20)
    mir = pbr('miroir_m', (0.9, 0.78, 0.5), 0.05, 1.0)
    for i in range(8):
        a = TAU * (i + 0.5) / 8
        o = boule(P, mir, 0.020, (0.039 * math.cos(a), 0.039 * math.sin(a), 0.12), 16, (0.15, 0.6, 1.9))
        o.rotation_euler = (0, 0, a)
    for z in (0.045, 0.19):
        O._anneau(P, or_(), 0.046, 0.009, 0.007, (0, 0, z), seg=40)
    # toit : toile rayée
    nb, seg = 16, 128
    for k in range(2):
        v, f = [], []
        prof = [(0.228, 0.232), (0.18, 0.262), (0.115, 0.292), (0.06, 0.325), (0.018, 0.368)]
        for s in range(nb):
            if s % 2 != k:
                continue
            base = len(v)
            ns = 6
            for i, (r, z) in enumerate(prof):
                for j in range(ns + 1):
                    a = TAU * (s + j / ns) / nb
                    gonfle = 1 + 0.035 * math.sin(math.pi * j / ns)
                    v.append((r * gonfle * math.cos(a), r * gonfle * math.sin(a), z))
            for i in range(len(prof) - 1):
                for j in range(ns):
                    a = base + i * (ns + 1) + j
                    f.append((a, a + 1, a + ns + 2, a + ns + 1))
            # lambrequin festonné
            base = len(v)
            for j in range(ns + 1):
                a = TAU * (s + j / ns) / nb
                v.append((0.229 * math.cos(a), 0.229 * math.sin(a), 0.232))
                v.append((0.231 * math.cos(a), 0.231 * math.sin(a), 0.214 - 0.016 * math.sin(math.pi * j / ns)))
            for j in range(ns):
                a = base + j * 2
                f.append((a, a + 1, a + 3, a + 2))
            a = TAU * (s + 0.5) / nb
            boule(P, or_(), 0.007, (0.232 * math.cos(a), 0.232 * math.sin(a), 0.196), 10)
        O._maille('toit', v, f, (rouge, creme)[k], P, recalc=False)
    O._anneau(P, or_(), 0.229, 0.009, 0.009, (0, 0, 0.232), seg=96)
    for s in range(nb):
        a = TAU * s / nb
        tube(P, or_(), [(r * math.cos(a), r * math.sin(a), z + 0.002) for r, z in
                        ((0.229, 0.232), (0.18, 0.262), (0.115, 0.292), (0.06, 0.325), (0.018, 0.368))], 0.0027, 20, 6)
        boule(P, amp, 0.0048, (0.228 * math.cos(a), 0.228 * math.sin(a), 0.222), 8)
    O._tour(P, or_(), [(0.022, 0.365), (0.026, 0.378), (0.008, 0.388), (0.016, 0.402), (0.004, 0.418),
                       (0.001, 0.455)], 24)
    v = [(0, 0, 0.43), (0.055, 0, 0.447), (0.036, 0, 0.432), (0.058, 0, 0.42), (0, 0, 0.412)]
    F = piece(P, 'fanion')
    O._maille('fanion', v, [(0, 1, 2), (0, 2, 4), (2, 3, 4)], rouge, F, lisse=False, recalc=False)
    # chevaux
    blanc = pbr('cheval_blanc', (0.84, 0.80, 0.72), 0.22, Coat_Weight=0.6)
    dore = pbr('cheval_dore', (0.95, 0.58, 0.12), 0.30, 1.0, Emission_Color=(1.0, 0.5, 0.05, 1), Emission_Strength=0.05)
    crin = pbr('crin', (0.55, 0.30, 0.07), 0.3, 0.7)
    selles = (rouge, pbr('selle_bleue', (0.015, 0.10, 0.30), 0.25, Coat_Weight=0.5),
              pbr('selle_verte', (0.01, 0.17, 0.10), 0.25, Coat_Weight=0.5))
    for i in range(6):
        a = TAU * i / 6
        B = pivot(P, (0.137 * math.cos(a), 0.137 * math.sin(a), 0))
        B.rotation_euler = (0, 0, a + math.pi / 2)
        v, f = [], []
        for brin in range(2):
            pts = [Vector((0.0048 * math.cos(u * 40 + brin * math.pi), 0.0048 * math.sin(u * 40 + brin * math.pi),
                           0.008 + u * 0.24)) for u in [k / 90 for k in range(91)]]
            O._tube_data(v, f, pts, 0.0028, 6)
        O._maille('barre', v, f, laiton(), B)
        # le doré n'est pas rivé à sa barre : il vit sa vie, hors du plateau
        H = piece(R if i == 4 else B, 'cheval%d' % i, (0, 0, 0.105))
        H.scale = (1.3, 1.3, 1.3)
        _cheval(H, dore if i == 4 else blanc, selles[0] if i == 4 else selles[i % 3], crin)
    feuille = pbr('feuille_m', (0.02, 0.16, 0.06), 0.3)
    for i in range(12):
        a = TAU * (i + 0.5) / 12
        d, tg = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0))
        for par, ray, z in ((R, 0.1985, 0.012), (P, 0.231, 0.224)):
            c = d * ray + Vector((0, 0, z))
            boule(par, rouge if par is R else or_(), 0.0062, c, 10)
            boule(par, or_() if par is R else rouge, 0.0032, c + d * 0.005, 8)
            for s_ in (-1, 1):
                tube(par, feuille, [c + tg * s_ * 0.008, c + tg * s_ * 0.019 + Vector((0, 0, 0.004)),
                                    c + tg * s_ * 0.032], [0.001, 0.0033, 0.0004], 8, 6)
    E = piece(R, 'magie', (0, 0, 0))
    g = random.Random(graine)
    for i in range(44):
        o = grains(E, or_etincelle(), 1, 0.0042, lambda g_, k: (0, 0, 0), g, 'm%02d' % i)[0]
        o['k'] = i
    lampe(P, (0, -0.09, 0.19), 0.9, (1.0, 0.66, 0.3), 0.03)
    lampe(P, (0, 0.09, 0.19), 0.6, (1.0, 0.66, 0.3), 0.03)
    return R


def _vol_dore(t):
    """Position, cap, assiette, taille et envol du cheval doré."""
    A = lambda u: TAU * (u - 0.5) - math.pi / 2          # sa barre passe devant nous à mi-boucle
    w = lambda u: lisse(0.22, 0.40, u) - lisse(0.64, 0.82, u)

    def pos(u):
        a = A(u)
        barre = Vector((0.137 * math.cos(a), 0.137 * math.sin(a), 0.157 + 0.02 * math.sin(TAU * 3 * u)))
        q = (u - 0.50) * TAU / 0.34
        libre = Vector((0.150 * math.sin(q), -0.290 + 0.045 * math.cos(q), 0.150 + 0.035 * math.cos(q * 2)))
        return barre.lerp(libre, w(u))
    d = pos(t + 0.006) - pos(t - 0.006)
    cap = math.atan2(d.y, d.x)
    assiette = -math.atan2(d.z, math.hypot(d.x, d.y)) * 0.6
    return pos(t), cap, assiette, 1.3 + 0.50 * w(t), w(t)


def manege_action(R, n):
    p = parties(R)
    rot = lambda t: TAU * t
    anime(p['plateau'], 'rotation_euler', lambda t: (0, 0, rot(t) - math.pi - math.pi / 2 - TAU * 4 / 6 + TAU), n)
    anime(p['fanion'], 'rotation_euler', lambda t: (0, 0, -rot(t) + 0.3 * math.sin(TAU * 4 * t)), n)
    for i in range(6):
        H = p['cheval%d' % i]
        ph = TAU * i / 6 * 3
        if i == 4:
            anime(H, 'location', lambda t: _vol_dore(t)[0], n)
            anime(H, 'rotation_euler', lambda t: (0, _vol_dore(t)[2] - 0.10 * math.cos(TAU * 5 * t), _vol_dore(t)[1]), n)
            anime(H, 'scale', lambda t: [_vol_dore(t)[3]] * 3, n)
        else:
            anime(H, 'location', lambda t, ph=ph: (0, 0, 0.105 + 0.032 * math.sin(TAU * 3 * t + ph)), n)
            anime(H, 'rotation_euler', lambda t, ph=ph: (0, -0.16 * math.cos(TAU * 3 * t + ph), 0), n)
    for o in p['magie'].children:
        k = o['k']

        def pos(t, k=k):
            u = t - 0.006 - k * 0.0042
            return _vol_dore(u)[0] + Vector((0.016 * math.sin(k * 7), 0.016 * math.cos(k * 5),
                                             0.014 * math.sin(k * 3) - 0.0006 * k))
        anime(o, 'location', pos, n)
        anime(o, 'scale', lambda t, k=k: [max(0.001, _vol_dore(t)[4] * (1 - k / 44)) * 1.1] * 3, n)


# ---------------------------------------------------------------- 6. le singe aux cymbales

def _pelage(parent, mat, centre, rayons, nb, long, g, filtre=None):
    """Touffes courtes sur un ellipsoïde : la silhouette devient pelucheuse."""
    v, f = [], []
    c = Vector(centre)
    phi = math.pi * (3 - 5 ** 0.5)
    for i in range(nb):
        z = 1 - 2 * (i + 0.5) / nb
        r = math.sqrt(1 - z * z)
        d = Vector((math.cos(phi * i) * r, math.sin(phi * i) * r, z))
        p = Vector((d.x * rayons[0], d.y * rayons[1], d.z * rayons[2]))
        if filtre and filtre(p):
            continue
        nrm = Vector((d.x / rayons[0], d.y / rayons[1], d.z / rayons[2])).normalized()
        bas = Vector((g.uniform(-.5, .5), g.uniform(-.5, .5), g.uniform(-1.1, -.2)))
        bas -= nrm * bas.dot(nrm)
        a = nrm.orthogonal().normalized() * long * 0.16
        b = nrm.cross(a)
        pied = c + p * 0.985
        k = len(v)
        v += [pied + a, pied - a * 0.5 + b * 0.87, pied - a * 0.5 - b * 0.87,
              pied + (nrm * 0.75 + bas * 0.7) * long * g.uniform(0.7, 1.35)]
        f += [(k, k + 1, k + 3), (k + 1, k + 2, k + 3), (k + 2, k, k + 3)]
    O._maille('poils', v, f, mat, parent, lisse=False, recalc=False)


def singe(graine=6):
    g = random.Random(graine)
    R = O._racine('singe')
    poil = grenu('peluche', (0.17, 0.062, 0.020), 0.75, 0.6, 300, Sheen_Weight=0.8, Sheen_Tint=(1.0, 0.6, 0.3, 1))
    peau = grenu('museau', (0.72, 0.42, 0.20), 0.6, 0.25, 220, Sheen_Weight=0.5)
    rouge = velours_profond('rouge')
    noir = pbr('oeil_singe', (0.006, 0.003, 0.002), 0.04, Coat_Weight=1.0)
    # tambour
    O._tour(R, pbr('fut', (0.78, 0.62, 0.38), 0.3, Coat_Weight=0.6), [(0.001, 0.008), (0.138, 0.008), (0.138, 0.082),
                                                                         (0.001, 0.082)], 56)
    for z in (0.012, 0.08):
        O._anneau(R, laiton(), 0.14, 0.016, 0.012, (0, 0, z), seg=64)
    for i in range(12):
        a, b = TAU * i / 12, TAU * (i + 0.5) / 12
        v = [(0.1392 * math.cos(a + (TAU / 12) * k / 6), 0.1392 * math.sin(a + (TAU / 12) * k / 6), 0.018) for k in range(7)]
        v += [(0.1392 * math.cos(b), 0.1392 * math.sin(b), 0.076)]
        O._maille('fanions', v, [(k, k + 1, 7) for k in range(6)], velours_profond('rouge'), R, recalc=False)
        for c in (a, TAU * (i + 1) / 12):
            tube(R, or_(), [(0.141 * math.cos(c), 0.141 * math.sin(c), 0.076),
                 (0.142 * math.cos(b), 0.142 * math.sin(b), 0.018)], 0.0022, 2, 6)
    O._tour(R, grenu('peau_t', (0.70, 0.55, 0.32), 0.6, 0.2), [(0.001, 0.086), (0.132, 0.086)], 56, fond=False)
    z0 = 0.086
    # corps assis
    boule(R, poil, 0.062, (0, 0.005, z0 + 0.072), 32, (1.0, 0.85, 1.12))
    _pelage(R, poil, (0, 0.005, z0 + 0.072), (0.062, 0.053, 0.069), 1500, 0.011, g)
    for s in (-1, 1):
        # gilet ouvert et galon doré
        v, f = [], []
        na, nz = 14, 12
        for j in range(nz + 1):
            u = j / nz
            zz = z0 + 0.04 + 0.085 * u
            k = math.sqrt(max(0.05, 1 - ((zz - z0 - 0.072) / 0.071) ** 2))
            for i in range(na + 1):
                w = i / na
                ouv = 0.22 + 0.25 * (1 - u)
                a = -math.pi / 2 + s * (ouv + (math.pi - ouv) * w)
                v.append((0.066 * k * math.cos(a), 0.005 + 0.058 * k * math.sin(a), zz))
        for j in range(nz):
            for i in range(na):
                a = j * (na + 1) + i
                f.append((a, a + 1, a + na + 2, a + na + 1))
        O._maille('gilet', v, f, rouge, R, recalc=False)
        tube(R, or_(), [v[j * (na + 1)] for j in range(nz + 1)], 0.0036, 24, 8)
        tube(R, or_(), v[0:na + 1], 0.0036, 24, 8)
        for j in (3, 6, 9):
            boule(R, or_(), 0.0055, Vector(v[j * (na + 1)]) + Vector((s * 0.008, -0.002, 0)), 10)
        # jambes et pieds
        tube(R, poil, [(s * 0.035, -0.005, z0 + 0.035), (s * 0.078, -0.05, z0 + 0.038), (s * 0.068, -0.095, z0 + 0.022)],
             [0.028, 0.022, 0.016], 16, 14)
        boule(R, peau, 0.024, (s * 0.068, -0.11, z0 + 0.022), 20, (0.9, 1.15, 0.8))
        for k in (-1, 0, 1):
            boule(R, peau, 0.0085, (s * 0.068 + k * 0.012, -0.134, z0 + 0.024), 12)
    tube(R, poil, [(0.01, 0.05, z0 + 0.03), (0.09, 0.07, z0 + 0.015), (0.13, 0.01, z0 + 0.012),
                   (0.115, -0.03, z0 + 0.03), (0.10, -0.02, z0 + 0.045)], [0.012, 0.009, 0.007], 40, 10)
    # tête
    T = piece(R, 'tete', (0, -0.004, z0 + 0.142))
    boule(T, poil, 0.062, (0, 0, 0.045), 36, (1.04, 0.92, 0.98))
    _pelage(T, poil, (0, 0, 0.045), (0.0645, 0.057, 0.061), 2200, 0.012, g,
            filtre=lambda p: p.y < -0.022 and abs(p.x) < 0.048 and p.z < 0.032)
    for s in (-1, 1):
        boule(T, peau, 0.026, (s * 0.019, -0.044, 0.056), 24, (1.0, 0.55, 1.08))
        boule(T, pbr('blanc_oeil', (0.85, 0.82, 0.75), 0.15), 0.013, (s * 0.020, -0.054, 0.056), 20, (1, 0.6, 1.08))
        boule(T, noir, 0.0105, (s * 0.019, -0.0602, 0.0555), 20, (1, 0.6, 1.05))
        boule(T, lum('reflet', (1, 1, 1), 3), 0.0022, (s * 0.019 - 0.004, -0.0668, 0.061), 8)
        tube(T, pbr('sourcil', (0.05, 0.018, 0.008), 0.7), [(s * 0.010, -0.058, 0.084), (s * 0.022, -0.059, 0.088),
             (s * 0.034, -0.052, 0.080)], [0.0015, 0.0024, 0.001], 14, 8)
        boule(T, poil, 0.027, (s * 0.068, 0.002, 0.052), 24, (0.75, 0.42, 1.0))
        boule(T, peau, 0.018, (s * 0.070, -0.009, 0.052), 20, (0.72, 0.3, 1.0))
        _pelage(T, poil, (s * 0.068, 0.004, 0.052), (0.021, 0.012, 0.028), 260, 0.008, g,
                filtre=lambda p: p.y < -0.004)
    boule(T, peau, 0.038, (0, -0.046, 0.026), 32, (1.12, 0.72, 0.80))
    boule(T, noir, 0.0052, (-0.0065, -0.0735, 0.039), 12, (1, 0.5, 0.7))
    boule(T, noir, 0.0052, (0.0065, -0.0735, 0.039), 12, (1, 0.5, 0.7))
    # large sourire
    boule(T, pbr('bouche', (0.10, 0.008, 0.008), 0.4), 0.017, (0, -0.068, 0.013), 20, (1.35, 0.4, 0.55))
    tube(T, noir, [(-0.027, -0.066, 0.027), (-0.015, -0.0745, 0.019), (0, -0.076, 0.020), (0.015, -0.0745, 0.019),
                   (0.027, -0.066, 0.027)], 0.0022, 24, 8)
    boule(T, pbr('dents', (0.88, 0.83, 0.68), 0.2), 0.008, (0, -0.0735, 0.0165), 12, (1.7, 0.35, 0.5))
    # fez
    Fz = piece(T, 'fez', (0.006, 0.004, 0.100))
    O._tour(Fz, rouge, [(0.034, 0), (0.031, 0.018), (0.025, 0.042), (0.022, 0.046), (0.001, 0.047)], 40)
    O._anneau(Fz, or_(), 0.0335, 0.008, 0.004, (0, 0, 0.006), seg=40)
    tube(Fz, or_(), [(0, 0, 0.047), (0.022, -0.012, 0.052), (0.034, -0.02, 0.028)], 0.0018, 16, 6)
    O._tour(Fz, or_(), [(0.003, 0.03), (0.007, 0.022), (0.010, 0.002), (0.002, 0.0)], 12, (0.035, -0.021, 0.0))
    # bras et cymbales, tournées vers nous
    cym = pbr('cymbale', (0.96, 0.64, 0.18), 0.23, 1.0, Anisotropic=0.6, Emission_Color=(0.9, 0.5, 0.08, 1),
              Emission_Strength=0.015)
    for sens, cle in ((-1, 'bras_g'), (1, 'bras_d')):
        B = piece(R, cle, (sens * 0.056, 0.0, z0 + 0.108))
        tube(B, poil, [(0, 0, 0), (sens * 0.040, -0.028, -0.040), (sens * 0.012, -0.076, -0.030)],
             [0.021, 0.015, 0.012], 18, 12)
        boule(B, rouge, 0.025, (sens * 0.004, -0.002, -0.002), 20)
        O._anneau(B, or_(), 0.014, 0.008, 0.005, (sens * 0.016, -0.068, -0.030), (math.pi / 2, 0, sens * 0.35), 28)
        boule(B, peau, 0.017, (sens * 0.010, -0.080, -0.030), 18, (0.85, 1.0, 1.1))
        C = piece(B, 'cym%d' % (sens > 0), (sens * 0.004, -0.096, -0.022))
        O._tour(C, cym, [(0.001, 0.014), (0.014, 0.013), (0.020, 0.004), (0.044, 0.002), (0.066, -0.003),
                         (0.066, -0.006), (0.044, -0.001), (0.001, 0.006)], 80)
        for rr in (0.027, 0.035, 0.043, 0.051, 0.059):
            O._anneau(C, cym, rr, 0.001, 0.0020, (0, 0, 0.0036 - max(0, rr - 0.040) * 0.20), seg=72)
        boule(C, or_(), 0.0075, (0, 0, 0.015), 14)
        boule(C, peau, 0.012, (0, 0, -0.012), 14, (1, 1, 0.7))
    E = piece(R, 'eclats', (0, -0.115, z0 + 0.09))
    for i in range(34):
        o = O._lier(bpy.data.objects.new('etin', _etincelle_longue(or_etincelle(3.0))))
        o.parent = E
        o['a'] = TAU * i / 34 + g.uniform(-0.12, 0.12)
        o['l'] = g.uniform(0.55, 1.25)
    F = piece(R, 'flash', (0, -0.118, z0 + 0.09))
    ec = lum('flash_or', (1.0, 0.66, 0.16), 2.6)
    for k in range(8):
        a_ = TAU * k / 8 + 0.2
        l = 0.085 if k % 2 == 0 else 0.048
        tube(F, ec, [(0, 0, 0), (l * 0.4 * math.cos(a_), 0, l * 0.4 * math.sin(a_)), (l * math.cos(a_), 0, l * math.sin(a_))],
             [0.0045, 0.0024, 0.0001], 12, 5)
    return R


def singe_action(R, n):
    p = parties(R)
    coups = (0.155, 0.43, 0.66)

    def ecart(t):          # grand ouvert, puis claquement sec
        v = 1.0
        for c in coups:
            v = min(v, 1 - (lisse(c - 0.075, c, t) - lisse(c + 0.045, c + 0.13, t)))
        return v

    def choc(t):
        return max(math.exp(-((t - c - 0.012) / 0.04) ** 2) for c in coups)
    for sens, cle in ((-1, 'bras_g'), (1, 'bras_d')):
        beta = lambda t, sens=sens: sens * (-0.56 + 1.08 * ecart(t))
        anime(p[cle], 'rotation_euler', lambda t, beta=beta: (0.05 * choc(t), 0, beta(t)), n)
        anime(p['cym%d' % (sens > 0)], 'rotation_euler',
              lambda t, beta=beta, sens=sens: (math.pi / 2, 0, -sens * (1.45 - 0.95 * ecart(t)) - beta(t)), n)
    z = 0.086 + 0.142
    anime(p['tete'], 'location', lambda t: (0, -0.004, z + 0.008 * choc(t)), n)
    anime(p['tete'], 'rotation_euler',
          lambda t: (0.07 * choc(t), 0.20 * math.sin(TAU * t) * (1 - choc(t)), 0.08 * math.sin(TAU * 2 * t)), n)
    vol = lambda t: bosse(0.665, 0.97, t)
    anime(p['fez'], 'location', lambda t: (0.006 + 0.03 * vol(t), 0.004, 0.100 + 0.12 * vol(t)), n)
    anime(p['fez'], 'rotation_euler', lambda t: (0, TAU * lisse(0.68, 0.95, t), 0), n)

    def depuis(t):
        d = [t - c for c in coups if 0 <= t - c < 0.14]
        return d[-1] / 0.14 if d else None
    for o in p['eclats'].children:
        a, l = o['a'], o['l']

        def pos(t, a=a, l=l):
            u = depuis(t)
            r = 0.03 + 0.12 * l * (u or 0) ** 0.6
            return (r * math.cos(a), 0, r * math.sin(a) - 0.04 * (u or 0) ** 2)
        anime(o, 'location', pos, n)
        anime(o, 'rotation_euler', lambda t, a=a: (0, -a, 0), n)
        anime(o, 'scale', lambda t, l=l: [max(0.001, l * (1 - depuis(t))) if depuis(t) is not None else 0.001] * 3, n)
    anime(p['flash'], 'scale', lambda t: [max(0.001, 1 - (depuis(t) or 0) * 1.6) if depuis(t) is not None
                                          and depuis(t) < 0.5 else 0.001] * 3, n)


# ---------------------------------------------------------------- 7. la petite maison aux fenêtres éclairées

def _fenetre(parent, pos, l, h, mat_lum, cadre, rz=0.0, volets=None):
    """Fenêtre en plein cintre, face vers -Y avant rotation."""
    F = pivot(parent, pos, 'fenetre')
    F.rotation_euler = (0, 0, rz)
    pts = [(-l / 2, 0), (l / 2, 0)] + [(l / 2 * math.cos(a), h - l / 2 + l / 2 * math.sin(a))
                                       for a in [math.pi * i / 10 for i in range(11)]]
    O._maille('vitre', [(x, -0.001, z) for x, z in pts], [tuple(range(len(pts)))], mat_lum, F, lisse=False,
              recalc=False)
    tube(F, cadre, [(x, -0.003, z) for x, z in pts + [pts[0], pts[1]]], 0.0038, 60, 6)
    tube(F, cadre, [(0, -0.004, 0), (0, -0.004, h)], 0.0017, 2, 5)
    for z in (h * 0.33, h * 0.64):
        tube(F, cadre, [(-l / 2, -0.004, z), (l / 2, -0.004, z)], 0.0017, 2, 5)
    O._boite(F, cadre, (l * 1.35, 0.016, 0.007), (0, -0.007, -0.004), 0.002)
    if volets:
        for s in (-1, 1):
            O._boite(F, volets, (l * 0.42, 0.006, h * 0.86), (s * l * 0.76, -0.004, h * 0.44), 0.002,
                     rot=(0, 0, s * 0.25))
    return F


def _toit(parent, mats, ardoise_sombre, cx, cy, z0, demi, haut, prof, g, courbe=0.012):
    """Toit à deux pans, faîtage le long de Y, en ardoises posées une à une."""
    pente = math.atan2(haut, demi)
    long = math.hypot(demi, haut)
    rangs, par = 9, max(4, int(prof / 0.022))
    for s in (-1, 1):
        dessous = [(cx + s * demi, cy - prof / 2, z0), (cx, cy - prof / 2, z0 + haut),
                   (cx, cy + prof / 2, z0 + haut), (cx + s * demi, cy + prof / 2, z0)]
        O._maille('voliges', dessous, [(0, 1, 2, 3)], ardoise_sombre, parent, lisse=False, recalc=False)
        for j in range(rangs):
            u = j / rangs
            flex = -courbe * math.sin(math.pi * u) + courbe * 0.9 * (1 - u) ** 4
            for k in range(par + (j % 2)):
                y = cy - prof / 2 + (k + 0.5 - (j % 2) * 0.5) * prof / par
                x = cx + s * demi * (1 - u) * 1.06 - s * 0.006 * u
                z = z0 + haut * (u * 1.06 - 0.06) + flex + 0.009
                O._boite(parent, mats[g.randrange(len(mats))],
                         (long / rangs * 1.55, prof / par * 0.93, 0.0055),
                         (x - s * math.cos(pente) * 0.005, y, z + g.uniform(-.0015, .0015)), 0.0018, 1,
                         (g.uniform(-.06, .06), s * (pente - 0.10), g.uniform(-.06, .06)))
    for y in (cy - prof / 2, cy + prof / 2):      # rives et faîtage
        for s in (-1, 1):
            tube(parent, M.bois('noyer'), [(cx + s * demi * 1.1, y, z0 - 0.006), (cx + s * demi * 0.52, y, z0 + haut * 0.47),
                                           (cx, y, z0 + haut + 0.012)], 0.0085, 14, 8)
    tube(parent, ardoise_sombre, [(cx, cy - prof / 2 - 0.006, z0 + haut + 0.014), (cx, cy, z0 + haut + 0.006),
                                  (cx, cy + prof / 2 + 0.006, z0 + haut + 0.014)], 0.009, 16, 8)


def _mur_pierres(parent, mats, x0, x1, y, z0, z1, g, axe='x'):
    z = z0
    rang = 0
    while z < z1 - 0.004:
        hh = min(g.uniform(0.014, 0.019), z1 - z)
        x = x0 - (0.012 if rang % 2 else 0)
        while x < x1 - 0.004:
            lg = g.uniform(0.019, 0.032)
            a, b = max(x, x0), min(x + lg, x1)
            if b - a > 0.006:
                dim = (b - a - 0.002, 0.014, hh - 0.002)
                p = ((a + b) / 2, y + g.uniform(-.002, .002), z + hh / 2)
                if axe == 'y':
                    dim, p = (dim[1], dim[0], dim[2]), (p[1], p[0], p[2])
                O._boite(parent, mats[g.randrange(len(mats))], dim, p, 0.0048, 2)
            x += lg
        z += hh
        rang += 1


def maison(graine=7):
    g = random.Random(graine)
    R = O._racine('maison')
    pierres = [grenu('pierre%d' % i, c, 0.85, 0.5, 160) for i, c in enumerate(
        ((0.30, 0.23, 0.16), (0.22, 0.17, 0.13), (0.38, 0.28, 0.18), (0.17, 0.15, 0.14)))]
    ardoises = [grenu('ardoise%d' % i, c, 0.55, 0.4, 200) for i, c in enumerate(
        ((0.045, 0.06, 0.10), (0.075, 0.085, 0.13), (0.030, 0.038, 0.062), (0.085, 0.07, 0.095)))]
    crepi = grenu('crepi', (0.55, 0.40, 0.22), 0.9, 0.6, 140)
    poutre = M.bois('noyer')
    mousse = grenu('mousse', (0.055, 0.11, 0.018), 0.95, 1.0, 140, Sheen_Weight=0.5)
    # socle
    roc = [(0.001, 0), (0.185, 0), (0.20, 0.016), (0.188, 0.036), (0.001, 0.036)]
    O._tour(R, pierres[1], roc, 48, module=lambda t, i: 1 + 0.06 * math.sin(t * 5 + i) + 0.03 * math.sin(t * 11))
    O._tour(R, mousse, [(0.001, 0.05), (0.10, 0.047), (0.165, 0.042), (0.184, 0.032)], 72, fond=False,
            module=lambda t, i: 1 + 0.045 * math.sin(t * 7 + i * 2))
    z0 = 0.045
    # rez-de-chaussée en pierres
    O._boite(R, pierres[3], (0.176, 0.118, 0.10), (-0.012, 0.012, z0 + 0.05), 0.004)
    _mur_pierres(R, pierres, -0.104, 0.08, -0.049, z0, z0 + 0.102, g)
    _mur_pierres(R, pierres, -0.049, 0.07, -0.103, z0, z0 + 0.102, g, 'y')
    _mur_pierres(R, pierres, -0.049, 0.07, 0.080, z0, z0 + 0.102, g, 'y')
    z1 = z0 + 0.105
    O._boite(R, poutre, (0.215, 0.15, 0.012), (-0.012, 0.008, z1), 0.003, rot=(0, 0.015, 0))
    # étage à colombages, pignon de face
    cx, cy = -0.02, 0.006
    O._boite(R, crepi, (0.17, 0.124, 0.07), (cx, cy, z1 + 0.04), 0.004)
    zt = z1 + 0.075
    O._maille('pignon', [(cx - 0.085, cy - 0.062, zt), (cx + 0.085, cy - 0.062, zt), (cx, cy - 0.062, zt + 0.098)],
              [(0, 1, 2)], crepi, R, lisse=False, recalc=False)
    yf = cy - 0.066
    for a, b in (((-0.085, 0), (0.085, 0)), ((-0.083, -0.068), (-0.083, 0)), ((0.083, -0.068), (0.083, 0)),
                 ((-0.083, -0.066), (-0.04, -0.004)), ((0.083, -0.066), (0.04, -0.004)), ((-0.085, -0.068), (0.085, -0.068))):
        tube(R, poutre, [(cx + a[0], yf, zt + a[1]), (cx + b[0], yf, zt + b[1])], 0.0055, 2, 6)
    _toit(R, ardoises, ardoises[2], cx, cy, zt - 0.004, 0.107, 0.120, 0.158, g, 0.016)
    # aile de droite, plus basse, et son auvent
    ax = 0.105
    O._boite(R, pierres[3], (0.07, 0.096, 0.088), (ax, 0.006, z0 + 0.044), 0.004)
    _mur_pierres(R, pierres, 0.072, 0.142, -0.044, z0, z0 + 0.09, g)
    _mur_pierres(R, pierres, -0.04, 0.054, 0.140, z0, z0 + 0.09, g, 'y')
    O._maille('pignon2', [(ax - 0.035, -0.047, z0 + 0.088), (ax + 0.035, -0.047, z0 + 0.088), (ax, -0.047, z0 + 0.136)],
              [(0, 1, 2)], crepi, R, lisse=False, recalc=False)
    _toit(R, ardoises, ardoises[2], ax, 0.004, z0 + 0.084, 0.052, 0.062, 0.125, g, 0.008)
    # cheminée
    for i in range(9):
        for k in range(2):
            O._boite(R, pierres[(i + k) % 3], (0.017, 0.034, 0.014),
                     (0.046 + k * 0.017 + 0.002 * (i % 2), 0.03, zt + 0.02 + i * 0.0145), 0.004)
    for x in (0.046, 0.064):
        O._tour(R, grenu('terre', (0.35, 0.10, 0.045), 0.8, 0.3), [(0.008, 0), (0.007, 0.02), (0.009, 0.024)], 16,
                (x, 0.03, zt + 0.15), fond=False)
    # fenêtres (une matière par fenêtre : elles s'allument une à une)
    bois_p = pbr('boiserie', (0.09, 0.035, 0.012), 0.45)
    vert = pbr('volet', (0.03, 0.12, 0.13), 0.45)
    vit = [lum('vitre%d' % i, (1.0, 0.52, 0.11), 3.2) for i in range(4)]
    _fenetre(R, (cx, yf - 0.002, zt + 0.014), 0.036, 0.052, vit[0], bois_p, volets=vert)
    _fenetre(R, (cx - 0.046, yf - 0.002, z1 + 0.020), 0.030, 0.040, vit[1], bois_p)
    _fenetre(R, (cx + 0.046, yf - 0.002, z1 + 0.020), 0.030, 0.040, vit[1], bois_p)
    _fenetre(R, (ax, -0.054, z0 + 0.032), 0.036, 0.046, vit[2], bois_p, volets=vert)
    _fenetre(R, (0.144, 0.01, z0 + 0.032), 0.028, 0.038, vit[3], bois_p, rz=math.pi / 2)
    # porte rouge entrouvrable
    px = -0.048
    for i in range(13):
        a = math.pi * i / 12
        O._boite(R, pierres[i % 3], (0.013, 0.018, 0.012), (px + 0.031 * math.cos(a), -0.059, z0 + 0.056 + 0.031 * math.sin(a)),
                 0.003, rot=(0, -a + math.pi / 2, 0))
    O._boite(R, lum('dedans', (1.0, 0.45, 0.10), 2.5), (0.046, 0.002, 0.08), (px, -0.0575, z0 + 0.044), 0)
    P_ = piece(R, 'porte', (px - 0.024, -0.062, z0 + 0.004))
    rouge = pbr('porte_rouge', (0.30, 0.018, 0.012), 0.35, Coat_Weight=0.4)
    for i in range(4):
        x = 0.006 + i * 0.012
        O._boite(P_, rouge, (0.0112, 0.006, 0.056 + 0.022 * math.sin(math.pi * (i + 0.5) / 4)),
                 (x, 0, (0.056 + 0.022 * math.sin(math.pi * (i + 0.5) / 4)) / 2), 0.0018)
    O._anneau(P_, laiton(), 0.006, 0.0025, 0.002, (0.036, -0.005, 0.040), (math.pi / 2, 0, 0), 20)
    for i, (y, z, l) in enumerate(((-0.084, 0.052, 0.062), (-0.106, 0.044, 0.072))):
        O._boite(R, pierres[2], (l, 0.028, 0.009), (px, y, z), 0.003)
    for i in range(5):
        O._boite(R, pierres[i % 3], (g.uniform(.03, .045), 0.022, 0.005), (px + g.uniform(-.012, .012), -0.128 - i * 0.013, 0.047 - i * 0.002), 0.002)
    # lanterne sur potence
    fer = M.metal('fer', 0.35)
    tube(R, fer, [(-0.105, -0.055, z0 + 0.098), (-0.135, -0.07, z0 + 0.112), (-0.152, -0.078, z0 + 0.098)], 0.0024, 20, 6)
    tube(R, fer, [(-0.105, -0.055, z0 + 0.078), (-0.128, -0.066, z0 + 0.102)], 0.002, 2, 6)
    c = Vector((-0.152, -0.078, z0 + 0.07))
    O._tour(R, fer, [(0.002, 0.028), (0.016, 0.018), (0.012, 0.015)], 6, c)
    O._tour(R, fer, [(0.012, -0.016), (0.009, -0.02), (0.001, -0.022)], 6, c)
    for i in range(6):
        a = TAU * i / 6
        tube(R, fer, [c + Vector((0.012 * math.cos(a), 0.012 * math.sin(a), -0.016)),
                      c + Vector((0.012 * math.cos(a), 0.012 * math.sin(a), 0.016))], 0.0013, 2, 4)
    boule(R, lum('lanterne', (1.0, 0.55, 0.14), 14), 0.0075, c, 10, (1, 1, 1.5))
    L = lampe(R, c + Vector((0, -0.012, 0)), 0.12, (1.0, 0.6, 0.22), 0.01)
    L['piece'] = 'lanterne'
    # herbes, fleurs, lierre fleuri
    v, f = [], []
    for i in range(420):
        a, r = g.uniform(0, TAU), g.uniform(0.09, 0.182)
        p = Vector((r * math.cos(a), r * math.sin(a), 0.043 + 0.008 * (0.18 - r) * 10))
        if abs(p.x - px) < 0.03 and p.y < -0.06:
            continue
        for k in range(3):
            q = p + Vector((g.uniform(-.008, .008), g.uniform(-.008, .008), g.uniform(.010, .022)))
            n0 = len(v)
            v += [p + Vector((-0.0015, 0, 0)), p + Vector((0.0015, 0, 0)), q]
            f.append((n0, n0 + 1, n0 + 2))
    O._maille('herbe', v, f, grenu('herbe', (0.09, 0.19, 0.025), 0.7, 0.1), R, lisse=False, recalc=False)
    petales = [pbr('petale%d' % i, c_, 0.5, Emission_Color=(*c_, 1), Emission_Strength=0.12) for i, c_ in enumerate(
        ((0.90, 0.35, 0.45), (0.90, 0.86, 0.75), (0.95, 0.60, 0.08)))]
    coeur = pbr('coeur_fleur', (0.8, 0.45, 0.03), 0.6)

    def fleur(p, r, mat):
        for k in range(5):
            a = TAU * k / 5
            boule(R, mat, r, p + Vector((r * 1.05 * math.cos(a), -0.001, r * 1.05 * math.sin(a))), 8, (1, 0.45, 1))
        boule(R, coeur, r * 0.6, p + Vector((0, -r * 0.5, 0)), 8)
    for cx_, cy_ in ((-0.135, -0.085), (0.055, -0.125), (0.13, -0.10), (-0.16, 0.02), (0.165, -0.02)):
        m = petales[g.randrange(3)]
        for i in range(8):
            p = Vector((cx_ + g.uniform(-.024, .024), cy_ + g.uniform(-.014, .014), g.uniform(0.052, 0.078)))
            tube(R, mousse, [(p.x, p.y, 0.04), p], 0.0012, 2, 4)
            fleur(p, g.uniform(0.0038, 0.0056), m)
    vigne = [(0.066, -0.06, z0), (0.052, -0.064, z0 + 0.05), (0.066, -0.066, z1), (0.046, -0.072, z1 + 0.035),
             (0.07, -0.07, z1 + 0.07)]
    tube(R, mousse, vigne, 0.0026, 30, 6)
    chemin = O._catmull([Vector(p) for p in vigne], 60)
    for i in range(110):
        p = chemin[g.randrange(60)] + Vector((g.uniform(-.013, .013), g.uniform(-.008, .002), g.uniform(-.008, .008)))
        boule(R, mousse, 0.006, p, 6, (1, 0.3, 0.7))
        if i % 6 == 0:
            fleur(p + Vector((0, -0.005, 0)), 0.0034, petales[0])
    # fumée
    fm, nt, b = M._nouvelle('f_fumee_cheminee')
    if nt is not None:
        nt.nodes.remove(b)
        vol = M._n(nt, 'ShaderNodeVolumePrincipled')
        vol.inputs['Color'].default_value = (0.8, 0.82, 0.9, 1)
        vol.inputs['Density'].default_value = 9
        vol.inputs['Emission Color'].default_value = (0.5, 0.55, 0.7, 1)
        vol.inputs['Emission Strength'].default_value = 0.5
        nt.links.new(vol.outputs[0], nt.nodes['Material Output'].inputs['Volume'])
    for i in range(16):
        o = boule(R, fm, 0.014, (0, 0, 0), 12, (1.2, 1, 0.9))
        o['piece'] = 'fumee%d' % i
    # le chat qui n'est pas là
    C = piece(R, 'chat', (px + 0.004, -0.076, z0 + 0.012))
    noir = pbr('chat_noir', (0.012, 0.011, 0.016), 0.6, Sheen_Weight=0.5)
    boule(C, noir, 0.012, (0, 0.004, 0.012), 16, (0.9, 1.0, 1.15))
    boule(C, noir, 0.0095, (0, -0.002, 0.033), 16, (1.1, 1, 0.95))
    for s in (-1, 1):
        tube(C, noir, [(s * 0.006, -0.002, 0.039), (s * 0.009, -0.002, 0.049)], [0.0036, 0.0003], 3, 6)
        boule(C, lum('yeux_chat', (0.7, 1.0, 0.2), 6), 0.0021, (s * 0.0043, -0.0108, 0.0345), 8, (1, 0.6, 1.1))
    tube(C, noir, [(0.006, 0.01, 0.004), (0.026, 0.004, 0.006), (0.028, -0.006, 0.024), (0.022, -0.006, 0.034)], 0.0028, 20, 6)
    lampe(R, (px, -0.09, z0 + 0.05), 0.10, (1.0, 0.55, 0.18), 0.012)['piece'] = 'seuil'
    return R


def maison_action(R, n):
    p = parties(R)
    allume = lambda a: (lambda t: 0.12 + 3.1 * (lisse(a, a + 0.04, t) - lisse(0.93, 0.99, t)))
    for i, a in enumerate((0.34, 0.14, 0.02, 0.24)):
        anime_val(force_de(lum('vitre%d' % i, (1, 1, 1), 1)), allume(a), n)
    ouv = lambda t: lisse(0.42, 0.52, t) - lisse(0.80, 0.90, t)
    anime(p['porte'], 'rotation_euler', lambda t: (0, 0, -1.9 * ouv(t)), n)
    anime_val(force_de(lum('dedans', (1, 1, 1), 1)), lambda t: 0.05 + 2.6 * ouv(t), n)
    sort = lambda t: lisse(0.50, 0.62, t) - lisse(0.74, 0.84, t)
    anime(p['chat'], 'location', lambda t: (-0.044, -0.052 - 0.043 * sort(t), 0.057), n)
    anime(p['chat'], 'scale', lambda t: [max(0.001, lisse(0.47, 0.54, t) - lisse(0.80, 0.86, t)) * 1.15] * 3, n)
    anime(p['chat'], 'rotation_euler', lambda t: (0, 0, 0.5 * math.sin(TAU * 3 * t) * sort(t)), n)
    for i in range(16):
        def pos(t, i=i):
            u = (t * 2 + i / 16) % 1
            return (0.055 + 0.07 * u * u + 0.014 * math.sin(u * 11 + i * 2.4), 0.03 + 0.008 * math.cos(i * 1.7),
                    0.375 + 0.15 * u)
        anime(p['fumee%d' % i], 'location', pos, n)
        anime(p['fumee%d' % i], 'scale', lambda t, i=i: [max(0.05, math.sin(math.pi * ((t * 2 + i / 16) % 1)) ** 0.5)
                                                         * (0.4 + 0.95 * ((t * 2 + i / 16) % 1))] * 3, n)
    anime_val(p['lanterne'].data, lambda t: 0.12 * (1 + 0.25 * math.sin(TAU * 7 * t) + 0.15 * math.sin(TAU * 13 * t)),
              n, 'energy')
    anime_val(p['seuil'].data, lambda t: 0.003 + 0.14 * ouv(t), n, 'energy')


# ---------------------------------------------------------------- 8. la toupie

def _peinture_toupie(prof_z):
    """Le décor peint (PIL) : u autour, v le long du profil. Rend (couleur, masque métal)."""
    from PIL import Image, ImageDraw, ImageFilter
    W, H = 2304, 1152
    im = Image.new('RGB', (W, H))
    me = Image.new('L', (W, H), 0)
    d, dm = ImageDraw.Draw(im), ImageDraw.Draw(me)
    z0, z1 = prof_z
    Y = lambda z: H * (1 - (z - z0) / (z1 - z0))
    rouge, creme, bleu = (150, 22, 20), (228, 205, 150), (18, 92, 104)
    jaune, vert, or_c = (222, 148, 28), (46, 92, 44), (235, 178, 66)

    def bande(a, b, c):
        d.rectangle([0, Y(b), W, Y(a)], fill=c)

    def filet(z, e=7):
        d.rectangle([0, Y(z) - e / 2, W, Y(z) + e / 2], fill=or_c)
        dm.rectangle([0, Y(z) - e / 2, W, Y(z) + e / 2], fill=255)

    def orp(forme, pts, **k):
        getattr(d, forme)(pts, fill=or_c, **k)
        getattr(dm, forme)(pts, fill=255, **k)
    bande(z0, 0.062, rouge)
    bande(0.062, 0.104, creme)
    nb = 12
    pas = W / nb
    for i in range(nb + 1):       # pétales montants, tricolores, cernés d'or
        x = i * pas
        for larg, c in ((0.50, bleu), (0.36, creme), (0.27, rouge), (0.13, jaune)):
            hz = 0.046 + (0.104 - 0.046) * (0.55 + larg * 0.85)
            pts = [(x - larg * pas, Y(0.046))] + [(x - larg * pas * math.cos(t), Y(0.046) + (Y(hz) - Y(0.046)) * math.sin(t))
                                                  for t in [math.pi * k / 24 for k in range(25)]] + [(x + larg * pas, Y(0.046))]
            d.polygon(pts, fill=c)
            d.line(pts, fill=or_c, width=5)
            dm.line(pts, fill=255, width=5)
        for k in range(5):
            orp('ellipse', [x + pas / 2 - 7, Y(0.070 + k * 0.007) - 7, x + pas / 2 + 7, Y(0.070 + k * 0.007) + 7])
    bande(0.046, 0.054, bleu)
    for i in range(48):
        x = i * W / 48
        orp('ellipse', [x - 9, Y(0.050) - 9, x + 9, Y(0.050) + 9])
    for z in (0.046, 0.054, 0.104):
        filet(z, 8)
    bande(0.104, 0.114, jaune)
    for i in range(72):
        x = i * W / 72
        d.polygon([(x, Y(0.105)), (x + W / 144, Y(0.113)), (x + W / 72, Y(0.105))], fill=rouge)
    filet(0.114)
    # la grande frise fleurie
    bande(0.114, 0.150, creme)
    zc, amp = 0.132, 0.0085
    pts = [(x, Y(zc + amp * math.sin(TAU * 8 * x / W))) for x in range(0, W + 9, 6)]
    d.line(pts, fill=vert, width=9, joint='curve')

    def feuille(x, y, a, l, c):
        ca, sa = math.cos(a), math.sin(a)
        p = [(x + ca * l * u - sa * l * 0.28 * math.sin(math.pi * u) * s, y + sa * l * u + ca * l * 0.28 * math.sin(math.pi * u) * s)
             for s, us in ((1, range(11)), (-1, range(10, -1, -1))) for u in [k / 10 for k in us]]
        d.polygon(p, fill=c)
        d.line([(x, y), (x + ca * l * 0.8, y + sa * l * 0.8)], fill=(170, 190, 90), width=3)
    for i in range(64):
        x = i * W / 64 + 18
        pente = math.cos(TAU * 8 * x / W)
        a = -pente * 0.5 + (1 if i % 2 else -1) * 1.0
        feuille(x, Y(zc + amp * math.sin(TAU * 8 * x / W)), a, 46, vert if i % 3 else (86, 128, 52))

    def fleur(x, y, r, c, coeur):
        for k in range(6):
            a = TAU * k / 6
            d.ellipse([x + math.cos(a) * r * 0.62 - r * 0.46, y + math.sin(a) * r * 0.62 - r * 0.46,
                       x + math.cos(a) * r * 0.62 + r * 0.46, y + math.sin(a) * r * 0.62 + r * 0.46], fill=c,
                      outline=(250, 228, 180), width=3)
        orp('ellipse', [x - r * 0.38, y - r * 0.38, x + r * 0.38, y + r * 0.38])
        d.ellipse([x - r * 0.16, y - r * 0.16, x + r * 0.16, y + r * 0.16], fill=coeur)
    for i in range(16):
        x = (i + 0.5) * W / 16
        z = zc - amp * 0.55 * math.sin(TAU * 8 * x / W)
        fleur(x, Y(z), 44 if i % 2 == 0 else 30, rouge if i % 2 == 0 else bleu, jaune if i % 2 == 0 else rouge)
    for z in (0.116, 0.150):
        filet(z, 5)
    bande(0.151, 0.160, bleu)
    for i in range(36):
        x = i * W / 36
        orp('polygon', [(x, Y(0.1555)), (x + 16, Y(0.1592)), (x + 32, Y(0.1555)), (x + 16, Y(0.1518))])
    filet(0.160)
    bande(0.160, 0.186, rouge)
    for i in range(12):        # rinceaux d'or sur l'épaule
        x = (i + 0.5) * W / 12
        for s in (1, -1):
            for r0, dx, dz, w in ((44, 46, 0.171, 7), (26, 92, 0.176, 5)):
                sp = [(x + s * (dx + r0 * (1 - k / 44) * math.cos(k * 0.22 + 2.2)),
                       Y(dz) + r0 * (1 - k / 44) * math.sin(k * 0.22 + 2.2)) for k in range(36)]
                orp('line', sp, width=w)
        fleur(x, Y(0.172), 22, creme, rouge)
    filet(0.186, 8)
    bande(0.187, z1, creme)
    for i in range(24):
        x = i * W / 24
        d.polygon([(x, Y(0.188)), (x + W / 48, Y(0.205)), (x + W / 24, Y(0.188))], fill=bleu)
        orp('line', [(x, Y(0.188)), (x + W / 48, Y(0.205)), (x + W / 24, Y(0.188))], width=4)
    # patine : un léger voile d'usure
    import numpy as np
    rs = np.random.RandomState(8)
    bruit = Image.fromarray((rs.rand(H // 12, W // 12) * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)
    a = np.asarray(im, np.float32) * (0.82 + 0.3 * np.asarray(bruit, np.float32)[..., None] / 255)
    grain = rs.rand(H, W)
    a[grain > 0.996] *= 0.55
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), Image.merge('RGB', (me, me, me))


def toupie(graine=8):
    R = O._racine('toupie')
    P_ = piece(R, 'penche', (0, 0, 0))
    T = piece(P_, 'tourne', (0, 0, 0))
    prof = [(0.008, 0.03), (0.026, 0.044), (0.05, 0.062), (0.074, 0.08), (0.094, 0.098), (0.108, 0.116),
            (0.112, 0.132), (0.108, 0.150), (0.097, 0.167), (0.080, 0.182), (0.058, 0.195), (0.032, 0.206)]
    pts = O._catmull([Vector((r, z, 0)) for r, z in prof], 90)
    coul, masque = _peinture_toupie((0.03, 0.206))
    m, nt, b = M._nouvelle('f_toupie_peinte')
    if nt is not None:
        t = M._n(nt, 'ShaderNodeTexImage')
        t.image = image_pil('toupie_c', coul)
        nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
        t2 = M._n(nt, 'ShaderNodeTexImage')
        t2.image = image_pil('toupie_m', masque)
        t2.image.colorspace_settings.name = 'Non-Color'
        nt.links.new(t2.outputs['Color'], b.inputs['Metallic'])
        M._set(b, Roughness=0.24, Coat_Weight=0.7, Coat_Roughness=0.06)
        M._relief(nt, b, M._bruit(nt, M._coord(nt), 160, 3), 0.15, 0.002)
    seg = 128
    v = [(p.x * math.cos(TAU * j / seg), p.x * math.sin(TAU * j / seg), p.y) for p in pts for j in range(seg)]
    f = [(i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j)
         for i in range(len(pts) - 1) for j in range(seg)]
    me = bpy.data.meshes.new('corps_toupie')
    me.from_pydata(v, [], f)
    uv = me.uv_layers.new()
    k = 0
    for i in range(len(pts) - 1):
        for j in range(seg):
            for ii, jj in ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)):
                uv.data[k].uv = (jj / seg, (pts[ii].y - 0.03) / 0.176)
                k += 1
    me.shade_smooth()
    me.materials.append(m)
    o = O._lier(bpy.data.objects.new('corps_toupie', me))
    o.parent = T
    for z, r in ((0.115, 0.1082), (0.151, 0.1084)):
        O._anneau(T, laiton(), r, 0.0075, 0.0045, (0, 0, z), seg=128)
        for i in range(36):
            a = TAU * i / 36
            boule(T, or_(), 0.0028, ((r + 0.0026) * math.cos(a), (r + 0.0026) * math.sin(a), z), 8)
    O._tour(T, M.metal('vieilor', 0.22), [(0.001, 0), (0.004, 0.008), (0.010, 0.026), (0.014, 0.034), (0.008, 0.036)], 40)
    O._tour(T, laiton(), [(0.036, 0.203), (0.038, 0.211), (0.027, 0.217), (0.031, 0.225), (0.018, 0.232), (0.012, 0.236)], 48)
    O._tour(T, pbr('manche', (0.36, 0.010, 0.012), 0.2, Coat_Weight=0.7), [(0.011, 0.234), (0.014, 0.252), (0.010, 0.278)], 32)
    O._anneau(T, or_(), 0.0135, 0.004, 0.003, (0, 0, 0.255), seg=32)
    O._tour(T, or_(), [(0.012, 0.276), (0.015, 0.281), (0.012, 0.284), (0.024, 0.297), (0.026, 0.308), (0.018, 0.322),
                       (0.001, 0.327)], 48)
    E = piece(R, 'eclats', (0, 0, 0))
    mats = [or_etincelle(3.0), lum('etin_clair', (1.0, 0.70, 0.22), 2.4)]
    mes = [_etincelle_longue(mm, 0.011, 0.0012) for mm in mats]
    for i in range(130):
        o = O._lier(bpy.data.objects.new('etin', mes[i % 5 == 0]))
        o.parent = E
        o['k'] = i
        o['hors_cadre'] = True
    return R


def toupie_action(R, n):
    p = parties(R)
    vac = lambda t: 0.07 + 0.34 * (lisse(0.15, 0.55, t) - lisse(0.60, 0.70, t))
    prec = lambda t: TAU * (2 * t + lisse(0.2, 0.6, t)) + 2.2
    saut = lambda t: bosse(0.60, 0.90, t)
    anime(p['penche'], 'location', lambda t: (0, 0, 0.08 * saut(t)), n)
    anime(p['penche'], 'rotation_euler', lambda t: (vac(t) * math.cos(prec(t)), vac(t) * math.sin(prec(t)), 0), n)
    anime(p['tourne'], 'rotation_euler', lambda t: (0, 0, TAU * (5 * t + 3 * lisse(0.6, 0.85, t))), n)
    gerbe = lambda t: 0.62 <= t < 0.97

    def trajet(k, t):
        if gerbe(t):
            u = (t - 0.62) / 0.35
            a = k * 2.39996 + u * 2.2
            r = 0.02 + (0.06 + 0.09 * ((k * 0.618) % 1)) * u ** 0.55
            h = 0.012 + (0.10 + 0.22 * ((k * 0.381) % 1)) * u - 0.24 * u * u
            return Vector((r * math.cos(a), r * math.sin(a), max(0.004, h)))
        # filets d'or qui tournent autour de la pointe : cinq bras
        bras, j = k % 5, k // 5
        a = TAU * (2 * t + bras / 5) - j * 0.075
        r = 0.035 + 0.0052 * j
        return Vector((r * math.cos(a), r * math.sin(a), 0.006 + 0.0012 * j + 0.004 * math.sin(k)))
    for o in p['eclats'].children:
        k = o['k']

        def rot(t, k=k):
            d = trajet(k, t + 0.004) - trajet(k, t - 0.004)
            return d.to_track_quat('X', 'Z').to_euler()

        def ech(t, k=k):
            if gerbe(t):
                s = max(0.001, (1 - (t - 0.62) / 0.35)) * (0.7 + 0.6 * ((k * 0.73) % 1))
                return (s * 1.2, s, s)
            s = max(0.05, 1 - (k // 5) / 27) * 0.8
            return (s * 1.1, s * 0.75, s * 0.75)
        anime(o, 'location', lambda t, k=k: trajet(k, t), n)
        anime(o, 'rotation_euler', rot, n)
        anime(o, 'scale', ech, n)


# ---------------------------------------------------------------- 9. le bocal de billes

def _coque(parent, mat, profil, ep, seg=72, pos=(0, 0, 0), nom='coque'):
    """Récipient de verre à paroi épaisse : profil extérieur (r, z) ouvert en haut."""
    dedans = [(max(1e-4, r - ep), z + (ep if i < 2 else 0)) for i, (r, z) in enumerate(profil)]
    o = O._tour(parent, mat, list(profil) + dedans[::-1], seg, pos, nom=nom, fond=False, angle=60)
    o.visible_shadow = False
    return o


def _liege():
    return grenu('liege', (0.42, 0.22, 0.085), 0.9, 0.8, 130)


def _torsade(parent, mat, c, r, g, brins=2):
    """La veine colorée prise dans une bille : rubans vrillés autour d'un axe penché."""
    q = Euler((g.uniform(-1.2, 1.2), g.uniform(-1.2, 1.2), g.uniform(0, TAU))).to_matrix()
    for b in range(brins):
        a0 = math.pi * b / brins + g.uniform(-0.3, 0.3)

        def s_(u, w, a0=a0):
            z = (u * 2 - 1) * r * 0.80
            l = (w * 2 - 1) * r * 0.30 * max(0, math.sin(math.pi * u)) ** 0.6
            a = a0 + u * 4.6
            return c + q @ Vector((l * math.cos(a), l * math.sin(a), z))
        o = nappe(parent, mat, s_, 18, 3, 'torsade')
        o.visible_shadow = False


def _veine(nom, c, f=0.55):
    return pbr('veine_' + nom, c, 0.25, Emission_Color=(*c, 1), Emission_Strength=f)


def bocal_billes(graine=9):
    g = random.Random(graine)
    bpy.context.scene.cycles.transparent_max_bounces = 48
    R = O._racine('bocal_billes')
    verre = verre_lisible('bocal', (0.95, 0.99, 0.98), (0.55, 0.75, 1.0), 0.45)
    levre = verre_lisible('levre', (0.92, 0.98, 0.97), (0.8, 0.9, 1.0), 0.8, 1.0)
    prof = [(0.001, 0.0), (0.092, 0.0), (0.108, 0.012), (0.112, 0.04), (0.112, 0.19), (0.102, 0.214),
            (0.076, 0.228), (0.073, 0.250)]
    O._tour(R, verre, prof, 96, fond=False, angle=60).visible_shadow = False
    for z, rr, e in ((0.256, 0.076, 0.0075), (0.232, 0.0755, 0.003), (0.006, 0.103, 0.005)):
        tube(R, levre, [(rr * math.cos(TAU * i / 32), rr * math.sin(TAU * i / 32), z) for i in range(33)], e, 96,
             12).visible_shadow = False
    refl = lum('reflet_v', (0.75, 0.86, 1.0), 0.9)
    for az, z0, z1, ep in ((-52, 0.05, 0.17, 0.0034), (-42, 0.07, 0.13, 0.0012), (60, 0.04, 0.18, 0.0014)):
        q = math.radians(az)
        tube(R, refl, [(0.1127 * math.sin(q), -0.1127 * math.cos(q), z0 + (z1 - z0) * k / 4) for k in range(5)],
             [0.0001, ep, 0.0001], 16, 6)
    B = piece(R, 'bouchon', (0, 0, 0.252))
    O._tour(B, _liege(), [(0.001, 0), (0.062, 0), (0.068, 0.012), (0.075, 0.046), (0.07, 0.052), (0.001, 0.052)], 48)
    teintes = [((0.85, 0.015, 0.01), (1.0, 0.55, 0.20)), ((1.0, 0.36, 0.0), (1.0, 0.85, 0.35)),
               ((0.01, 0.50, 0.06), (0.75, 1.0, 0.15)), ((0.005, 0.07, 0.85), (0.75, 0.85, 1.0)),
               ((0.33, 0.01, 0.75), (1.0, 0.45, 0.85)), ((0.0, 0.48, 0.62), (0.85, 1.0, 0.95)),
               ((0.65, 0.80, 0.85), (0.9, 0.05, 0.02)), ((0.9, 0.55, 0.01), (0.9, 0.10, 0.01))]
    mats = [verre_couleur('b%d' % i, c, 0.018 if i != 6 else 0.006, 0.26, 0.65) for i, (c, _) in enumerate(teintes)]
    veines = [_veine('v%d' % i, v, 0.34) for i, (_, v) in enumerate(teintes)]
    posees = []
    for i in range(90):
        r = g.choice((0.024, 0.027, 0.031, 0.022, 0.035))
        meilleur = None
        for k in range(200):
            a, d = g.uniform(0, TAU), math.sqrt(g.random()) * (0.106 - r)
            x, y = d * math.cos(a), d * math.sin(a)
            z = 0.008 + r
            for (q, rq) in posees:
                h = (r + rq) ** 2 - (x - q.x) ** 2 - (y - q.y) ** 2
                if h > 0:
                    z = max(z, q.z + math.sqrt(h))
            if meilleur is None or z < meilleur.z:
                meilleur = Vector((x, y, z))
        if meilleur.z + r > 0.213:
            continue
        posees.append((meilleur, r))
        c = (int(meilleur.z * 60) * 3 + g.randrange(8)) % 8
        boule(R, mats[c], r, meilleur, 28).visible_shadow = False
        _torsade(R, veines[c], meilleur, r, g, 3)
    for i in range(4):
        x, y = ((-0.165, -0.07), (0.155, -0.10), (0.19, 0.03), (-0.135, -0.14))[i]
        c = (0, 5, 1, 4)[i]
        q = Vector((x, y, 0.023))
        boule(R, mats[c], 0.023, q, 32)
        _torsade(R, veines[c], q, 0.023, g, 3)
    S = piece(R, 'sauteuse', (0, 0, 0.2))
    boule(S, verre_couleur('saut', (0.005, 0.10, 0.95), 0.08, 0.55, 1.0), 0.030, (0, 0, 0), 40)
    _torsade(S, _veine('saut', (1.0, 0.72, 0.18), 0.8), Vector((0, 0, 0)), 0.030, g, 3)
    lampe(S, (0, -0.05, 0.02), 0.05, (0.75, 0.85, 1.0), 0.02)['piece'] = 'lueur_s'
    for i, (z, c) in enumerate(((0.07, (1.0, 0.55, 0.25)), (0.15, (0.45, 0.65, 1.0)))):
        lampe(R, (0.05 * (i * 2 - 1), 0.07, z), 0.12, c, 0.03)
    return R


def bocal_billes_action(R, n):
    p = parties(R)
    for i in range(8):
        gain = bpy.data.materials['f_vc_b%d' % i].node_tree.nodes['gain'].outputs[0]
        anime_val(gain, lambda t, i=i: 1.0 + 4.0 * max(0, math.cos(TAU * (t * 2 - i / 8))) ** 7, n)
    pop = lambda t: lisse(0.52, 0.70, t) - lisse(0.80, 0.97, t)
    anime(p['bouchon'], 'location', lambda t: (-0.10 * pop(t), 0, 0.252 + 0.085 * pop(t)), n)
    anime(p['bouchon'], 'rotation_euler', lambda t: (0, -1.1 * pop(t), 0), n)
    anime(p['sauteuse'], 'location', lambda t: (0.02 + 0.06 * pop(t), -0.02, 0.185 + 0.175 * bosse(0.52, 0.96, t)), n)
    anime(p['sauteuse'], 'rotation_euler', lambda t: (TAU * lisse(0.52, 0.96, t), 0, TAU * t), n)


# ---------------------------------------------------------------- 10. la grande bille tourbillon

def _ruban(parent, mat, a0, r0, r1, larg, tours, z0, z1):
    """Ruban de la tornade : étroit au pied, large en haut."""
    def s_(u, w):
        a = a0 + TAU * tours * u
        r = r0 + (r1 - r0) * u ** 1.35
        l = (w * 2 - 1) * larg * math.sin(math.pi * u) ** 0.5
        return ((r + l * 0.35) * math.cos(a + l * 2), (r + l * 0.35) * math.sin(a + l * 2), z0 + (z1 - z0) * u + l)
    nappe(parent, mat, s_, 64, 3, 'ruban').visible_shadow = False


def grande_bille(graine=10):
    g = random.Random(graine)
    bpy.context.scene.cycles.transparent_max_bounces = 40
    R = O._racine('grande_bille')
    O._tour(R, M.metal('vieilor', 0.24), [(0.001, 0), (0.105, 0), (0.112, 0.01), (0.102, 0.018), (0.086, 0.024),
                                          (0.080, 0.044), (0.090, 0.056), (0.082, 0.062), (0.072, 0.05), (0.001, 0.046)], 64)
    for i in range(40):
        a = TAU * i / 40
        boule(R, or_(), 0.0042, (0.105 * math.cos(a), 0.105 * math.sin(a), 0.012), 8)
    B = piece(R, 'bille', (0, 0, 0.178))
    boule(B, cristal('grande', (0.98, 0.99, 1.0), 0.0, 1.12), 0.130, (0, 0, 0), 96).visible_shadow = False
    V_ = piece(B, 'tourbillon')
    teintes = [(0.0, 0.008, 0.55), (0.0, 0.22, 0.20), (0.75, 0.24, 0.0), (0.32, 0.0, 0.006)]
    mats = [pbr('r_c%d' % i, c, 0.28, 0.1, Alpha=0.88, Emission_Color=(*c, 1), Emission_Strength=0.09,
                Coat_Weight=0.15, Specular_IOR_Level=0.2) for i, c in enumerate(teintes)]
    for i in range(22):
        _ruban(V_, mats[i % 4], TAU * i / 22 * 3 + g.uniform(-0.2, 0.2), g.uniform(0.004, 0.016),
               g.uniform(0.045, 0.098), g.uniform(0.0035, 0.0105), g.uniform(0.75, 1.25),
               g.uniform(-0.108, -0.080), g.uniform(0.045, 0.080))
    fil = lum('fil_or', (1.0, 0.50, 0.06), 1.2)
    for i in range(8):
        a0, r1 = g.uniform(0, TAU), g.uniform(0.07, 0.105)
        pts = [((0.006 + r1 * (k / 30) ** 1.3) * math.cos(a0 + TAU * 1.5 * k / 30),
                (0.006 + r1 * (k / 30) ** 1.3) * math.sin(a0 + TAU * 1.5 * k / 30), -0.095 + 0.165 * k / 30)
               for k in range(31)]
        tube(V_, fil, pts, [0.0001, 0.0009, 0.0001], 60, 4)
    E = piece(B, 'bulles')
    brillant = lum('eclat_bulle', (0.65, 0.8, 1.0), 2.2)
    for i in range(40):
        d = Vector((g.gauss(0, 1), g.gauss(0, 1), g.gauss(0, 1))).normalized() * (0.07 + 0.048 * g.random())
        boule(E, brillant, g.uniform(0.0006, 0.002), d, 8)
    refl = lum('reflet_v', (0.75, 0.86, 1.0), 0.9)
    for a0, a1, az, ep in ((45, 92, -48, 0.0034), (104, 112, -48, 0.0034)):
        pts = []
        for k in range(10):
            a, q = math.radians(180 - a0 - (a1 - a0) * k / 9), math.radians(az)
            pts.append((0.1305 * math.sin(a) * math.sin(q), -0.1305 * math.sin(a) * math.cos(q), -0.1305 * math.cos(a)))
        tube(B, refl, pts, [0.0001, ep, 0.0001], 20, 6)
    A = piece(R, 'orbite', (0, 0, 0.178))
    for i in range(48):
        o = grains(A, or_etincelle(), 1, 0.0036, lambda g_, k: (0, 0, 0), g, 'gb%02d' % i)[0]
        o['k'] = i
    lampe(B, (0, -0.02, 0), 0.05, (1.0, 0.85, 0.65), 0.05)
    return R


def grande_bille_action(R, n):
    p = parties(R)
    lev = lambda t: lisse(0.25, 0.45, t) - lisse(0.72, 0.92, t)
    z = lambda t: 0.178 + 0.07 * lev(t) + 0.006 * lev(t) * math.sin(TAU * 6 * t)
    anime(p['bille'], 'location', lambda t: (0, 0, z(t)), n)
    anime(p['tourbillon'], 'rotation_euler', lambda t: (0.14 * math.sin(TAU * t), 0.10 * math.cos(TAU * t),
                                                        -TAU * (t + 2 * lisse(0.2, 0.85, t))), n)
    anime(p['bulles'], 'rotation_euler', lambda t: (0, 0, -TAU * t), n)
    for i in range(4):
        anime_val(force_de(bpy.data.materials['f_r_c%d' % i]), lambda t, i=i: 0.09 + 0.30 * lev(t), n)
    anime(p['orbite'], 'location', lambda t: (0, 0, z(t)), n)
    for o in p['orbite'].children:
        k = o['k']

        def pos(t, k=k):
            a = TAU * (2 * t - k / 48 * 0.6) + (k % 2) * math.pi
            return (0.162 * math.cos(a), 0.162 * math.sin(a), 0.055 * math.sin(a + (k % 2) * 2.4))
        anime(o, 'location', pos, n)
        anime(o, 'scale', lambda t, k=k: [max(0.001, lev(t) * (1 - (k // 2) / 25))] * 3, n)


# ---------------------------------------------------------------- 11. le robot

def robot(graine=11):
    R = O._racine('robot')
    turq = grenu('turquoise', (0.035, 0.36, 0.34), 0.30, 0.15, 90, Coat_Weight=0.7, Metallic=0.35)
    rouge = grenu('rouge_robot', (0.48, 0.022, 0.012), 0.28, 0.15, 90, Coat_Weight=0.7, Metallic=0.25)
    acier = pbr('acier', (0.45, 0.40, 0.33), 0.3, 1.0)
    noir = pbr('noir_robot', (0.01, 0.008, 0.006), 0.5)

    def bte(par, mat, dim, pos, c=0.012, t=1.0):
        return O._boite(par, mat, dim, pos, c, 3, taper=t)

    def vis(par, x, y, z, r=0.006):
        boule(par, laiton(), r, (x, y, z), 10, (1, 0.6, 1))
    for s in (-1, 1):       # pieds et jambes
        bte(R, rouge, (0.068, 0.10, 0.036), (s * 0.044, -0.012, 0.019), 0.015, 0.85)
        bte(R, acier, (0.074, 0.106, 0.008), (s * 0.044, -0.012, 0.005), 0.003)
        bte(R, turq, (0.044, 0.046, 0.075), (s * 0.044, 0, 0.075), 0.008)
        O._anneau(R, acier, 0.022, 0.009, 0.007, (s * 0.044, 0, 0.044), seg=24)
    C = piece(R, 'corps', (0, 0, 0.11))
    bte(C, turq, (0.155, 0.10, 0.135), (0, 0, 0.068), 0.018, 0.96)
    bte(C, laiton(), (0.098, 0.012, 0.062), (0, -0.05, 0.075), 0.004)
    bte(C, rouge, (0.086, 0.012, 0.05), (0, -0.054, 0.075), 0.004)
    for x in (-0.026, 0, 0.026):
        vis(C, x, -0.062, 0.064, 0.0085)
    voy = [lum('voyant%d' % i, c, 1.0) for i, c in enumerate(((1.0, 0.5, 0.05), (0.2, 1.0, 0.35), (0.2, 0.6, 1.0)))]
    for i, x in enumerate((-0.026, 0, 0.026)):
        boule(C, voy[i], 0.0065, (x, -0.061, 0.088), 10, (1, 0.6, 1))
    for x in (-0.063, 0.063):
        for z in (0.016, 0.118):
            vis(C, x, -0.052, z, 0.0048)
    H = piece(C, 'tete', (0, 0, 0.152))
    bte(H, turq, (0.128, 0.095, 0.095), (0, 0, 0.052), 0.022)
    bte(H, rouge, (0.062, 0.05, 0.012), (0, 0, 0.103), 0.005)
    tube(H, acier, [(0, 0, 0.105), (0, 0, 0.130)], 0.0035, 2, 8)
    boule(H, lum('antenne', (1.0, 0.25, 0.08), 2), 0.011, (0, 0, 0.137), 16)
    oeil = lum('oeil_robot', (1.0, 0.48, 0.03), 3.5)
    for s in (-1, 1):
        O._tour(H, laiton(), [(0.026, 0), (0.028, 0.006), (0.021, 0.012), (0.018, 0.006)], 32, (s * 0.030, -0.047, 0.064),
                rot=(math.pi / 2, 0, 0), fond=False)
        boule(H, oeil, 0.019, (s * 0.030, -0.049, 0.064), 20, (1, 0.55, 1))
        boule(H, noir, 0.0065, (s * 0.030, -0.0588, 0.064), 10, (1, 0.5, 1))
        O._tour(H, rouge, [(0.001, 0), (0.025, 0), (0.025, 0.012), (0.012, 0.018), (0.001, 0.019)], 24,
                (s * 0.062, 0, 0.055), rot=(0, s * math.pi / 2, 0))
        vis(H, s * 0.082, 0, 0.055, 0.009)
    bte(H, laiton(), (0.058, 0.008, 0.022), (0, -0.048, 0.024), 0.003)
    for i in range(6):
        bte(H, noir, (0.005, 0.004, 0.015), (-0.021 + i * 0.0084, -0.0525, 0.024), 0.001)
    ressort = [Vector((0.022 * math.cos(u * 50), 0.022 * math.sin(u * 50), u)) for u in [k / 160 for k in range(161)]]
    v, f = [], []
    O._tube_data(v, f, ressort, 0.0035, 6)
    S = piece(C, 'ressort', (0, 0, 0.13))
    O._maille('spires', v, f, acier, S)
    for s, cle in ((-1, 'bras_g'), (1, 'bras_d')):
        A = piece(C, cle, (s * 0.094, 0, 0.108))
        boule(A, rouge, 0.026, (0, 0, 0), 24)
        vis(A, 0, -0.026, 0, 0.01)
        bte(A, turq, (0.032, 0.036, 0.062), (s * 0.014, 0, -0.038), 0.008)
        boule(A, acier, 0.015, (s * 0.018, -0.004, -0.074), 14)
        bte(A, turq, (0.028, 0.032, 0.046), (s * 0.018, -0.012, -0.104), 0.007)
        for k in (-1, 1):
            tube(A, acier, [(s * 0.018, -0.016, -0.126), (s * 0.018 + k * 0.022, -0.020, -0.140),
                            (s * 0.018 + k * 0.012, -0.022, -0.162)], [0.0095, 0.008, 0.004], 14, 8)
    K = piece(C, 'cle', (0.002, 0.055, 0.075))
    tube(K, laiton(), [(0, 0, 0), (0, 0.062, 0)], 0.009, 2, 10)
    for s in (-1, 1):
        O._anneau(K, laiton(), 0.024, 0.009, 0.013, (s * 0.030, 0.072, 0), (math.pi / 2, 0, 0), 32)
    boule(K, laiton(), 0.014, (0, 0.066, 0), 12)
    B = piece(R, 'bip', (0, -0.03, 0.46))
    for k, rr in enumerate((0.02, 0.036, 0.052)):
        for s in (-1, 1):
            pts = [(s * (rr + 0.035) * math.cos(a), 0, (rr + 0.035) * math.sin(a) - 0.03) for a in
                   (math.radians(x) for x in range(12, 66, 9))]
            tube(B, lum('onde', (1.0, 0.6, 0.15), 5), pts, [0.001, 0.0045 - k * 0.0008, 0.001], 20, 6)
    return R


def robot_action(R, n):
    p = parties(R)
    remonte = lambda t: lisse(0.0, 0.45, t)
    cran = lambda t: (math.floor(remonte(t) * 8) + lisse(0, 0.5, (remonte(t) * 8) % 1)) / 8
    anime(p['cle'], 'rotation_euler', lambda t: (0, TAU * 1.5 * cran(t) + TAU * 0.5 * lisse(0.5, 1.0, t), 0), n)
    pop = lambda t: lisse(0.52, 0.58, t) * (1 - lisse(0.84, 0.95, t))
    osc = lambda t: pop(t) * (1 + 0.25 * math.sin((t - 0.58) * 60) * math.exp(-max(0, t - 0.58) * 9))
    anime(p['tete'], 'location', lambda t: (0, 0, 0.152 + 0.095 * osc(t)), n)
    anime(p['ressort'], 'scale', lambda t: (1, 1, 0.02 + 0.115 * osc(t)), n)
    anime(p['tete'], 'rotation_euler', lambda t: (0, 0.16 * math.sin(TAU * 8 * t) * bosse(0.6, 0.86, t),
                                                  0.35 * math.sin(TAU * t) * (1 - pop(t))), n)
    anime(p['corps'], 'rotation_euler', lambda t: (0, 0.05 * math.sin(TAU * 8 * t) * bosse(0.02, 0.45, t), 0), n)
    for s, c in ((-1, 'bras_g'), (1, 'bras_d')):
        anime(p[c], 'rotation_euler', lambda t, s=s: (-1.35 * pop(t) - 0.35 * math.sin(TAU * 2 * t) * s * (1 - pop(t)),
                                                      -s * 0.35 * pop(t), 0), n)
    anime_val(force_de(bpy.data.materials['f_oeil_robot']), lambda t: 1.1 + 3 * pop(t), n)
    anime_val(force_de(bpy.data.materials['f_antenne']), lambda t: 1 + 12 * pop(t) * max(0, math.sin(TAU * 10 * t)) + 2 * bosse(0, 0.45, t), n)
    for i in range(3):
        anime_val(force_de(bpy.data.materials['f_voyant%d' % i]),
                  lambda t, i=i: 5.0 if int(t * 18) % 3 == i else 0.35, n)
    anime(p['bip'], 'scale', lambda t: [max(0.001, bosse(0.56, 0.72, t) + bosse(0.72, 0.86, t))] * 3, n)


# ---------------------------------------------------------------- 12. le sablier qui se ravise

def _rayon_ampoule(z):
    """Rayon intérieur du verre ; z compté depuis le col (symétrique)."""
    return O._interp([(0, 0.0045), (0.008, 0.008), (0.022, 0.024), (0.045, 0.052), (0.07, 0.066), (0.095, 0.064),
                      (0.115, 0.048), (0.128, 0.02), (0.130, 0.004)], abs(z))


def _sable_mesh(o, z0, z1, forme, nz=28, seg=48):
    """Remplit l'ampoule de z0 à z1 (relatif au col) ; surface `forme(r/R)` ajoutée à z1."""
    v, f = [], []
    for i in range(nz + 1):
        z = z0 + (z1 - z0) * i / nz
        r = max(0.0005, _rayon_ampoule(z) - 0.0022)
        for j in range(seg):
            a = TAU * j / seg
            v.append((r * math.cos(a), r * math.sin(a), z))
    ns = 10
    rb = max(0.0005, _rayon_ampoule(z1) - 0.0022)
    for k in range(1, ns + 1):
        q = 1 - k / ns
        for j in range(seg):
            a = TAU * j / seg
            v.append((rb * q * math.cos(a), rb * q * math.sin(a), z1 + forme(q) - forme(1)))
    for i in range(nz + ns):
        for j in range(seg):
            a, b = i * seg + j, i * seg + (j + 1) % seg
            f.append((a, b, b + seg, a + seg))
    f.append(tuple(range(seg - 1, -1, -1)))
    me = o.data
    mat = me.materials[0]
    me.clear_geometry()
    me.from_pydata(v, [], f)
    me.materials.clear()
    me.materials.append(mat)
    me.shade_smooth()


def sablier(graine=12):
    g = random.Random(graine)
    R = O._racine('sablier')
    zc = 0.17
    verre = cristal('verre_sab', (0.96, 0.99, 1.0), 0.0, 1.18)
    prof = [(_rayon_ampoule(z) + 0.0015, z) for z in [-0.130 + 0.26 * i / 72 for i in range(73)]]
    o = O._tour(R, verre, prof, 72, (0, 0, zc), fond=False, angle=80)
    o.visible_shadow = False
    bronze = M.metal('vieilor', 0.22)
    for z, s in ((zc - 0.138, 1), (zc + 0.138, -1)):
        O._tour(R, bronze, [(0.001, -0.014), (0.108, -0.014), (0.115, -0.006), (0.106, 0.002), (0.112, 0.01),
                            (0.10, 0.014), (0.001, 0.014)], 72, (0, 0, z))
        O._anneau(R, laiton(), 0.04, 0.008, 0.008, (0, 0, z + s * 0.016), seg=40)
    for k in range(3):
        a = TAU * k / 3 + math.radians(90)
        x, y = 0.088 * math.cos(a), 0.088 * math.sin(a)
        O._tour(R, laiton(), [(0.009, -0.125), (0.012, -0.112), (0.006, -0.095), (0.011, -0.05), (0.006, -0.018),
                              (0.012, -0.008), (0.006, 0), (0.012, 0.008), (0.006, 0.018), (0.011, 0.05),
                              (0.006, 0.095), (0.012, 0.112), (0.009, 0.125)], 20, (x, y, zc))
        for z in (zc - 0.158, zc + 0.158):
            boule(R, or_(), 0.011, (x, y, z), 14)
    for z in (zc - 0.006, zc + 0.006):
        O._anneau(R, bronze, 0.0085, 0.004, 0.004, (0, 0, z), seg=24)
    sable = grenu('sable_or', (0.80, 0.36, 0.015), 0.5, 1.0, 420, Metallic=0.3, Emission_Color=(1.0, 0.35, 0.0, 1),
                  Emission_Strength=0.06)
    for cle in ('haut', 'bas'):
        o = O._maille('sable_' + cle, [(0, 0, 0), (0.01, 0, 0), (0, 0.01, 0)], [(0, 1, 2)], sable, R, recalc=False)
        o.location.z = zc
        o['piece'] = cle
    F = piece(R, 'filet', (0, 0, zc))
    tube(F, lum('filet', (1.0, 0.55, 0.08), 1.6), [(0, 0, -0.105), (0, 0, 0.006)], 0.0017, 2, 6)
    E = piece(R, 'gouttes', (0, 0, zc))
    for i in range(44):
        o = grains(E, lum('grain_s', (1.0, 0.62, 0.15), 3), 1, 0.0022, lambda g_, k: (0, 0, 0), g, 'sg%02d' % i)[0]
        o['k'] = i
        o['a'], o['d'] = g.uniform(0, TAU), g.random()
    L = lampe(R, (0, -0.04, zc - 0.06), 0.06, (1.0, 0.6, 0.15), 0.01)
    L['piece'] = 'lueur_sable'
    return R


def sablier_action(R, n):
    p = parties(R)

    def coule(t):       # 0 : tout en haut ; descend, hésite, puis remonte trois fois plus vite
        return 0.12 + 0.76 * (lisse(0.02, 0.58, t) - lisse(0.70, 0.94, t))

    def maj(t):
        u = coule(t)
        monte = t > 0.66
        niveau = 0.088 * (1 - u) ** 0.62 + 0.006
        _sable_mesh(p['haut'], 0.005, niveau, lambda q: -0.018 * math.sin(math.pi * u) * (1 - q * q))
        bas = -0.129 + 0.082 * u ** 0.75
        _sable_mesh(p['bas'], -0.129, bas, lambda q: 0.034 * (1 - q) ** 1.1 * min(1, 2 * u))
        agit = lisse(0.02, 0.06, t) * (1 - lisse(0.58, 0.62, t)) + lisse(0.69, 0.72, t) * (1 - lisse(0.93, 0.96, t))
        p['filet'].scale = (agit, agit, 1)
        for o in p['gouttes'].children:
            k, a, d = o['k'], o['a'], o['d']
            q = (t * (11 if monte else 7) * (-1 if monte else 1) + d) % 1
            fond = bas + 0.03 * min(1, 2 * u)
            z = 0.004 + (fond - 0.004) * q * q
            r = 0.002 + 0.016 * max(0, q - 0.75) * 4 * (k % 3) / 2
            o.location = (r * math.cos(a), r * math.sin(a), z)
            o.scale = [agit * (0.5 + d)] * 3
        p['lueur_sable'].data.energy = 0.03 + (0.25 * bosse(0.68, 0.98, t))
    maj(0.0)
    return maj


# ---------------------------------------------------------------- 13. le globe doré

def _navire(Q):
    """Petite nef à trois mâts, proue vers +X, quille à z = 0, longueur 0,13."""
    bois = pbr('coque_nef', (0.30, 0.11, 0.022), 0.26, 0.55, Coat_Weight=0.6)
    dore = M.metal('or', 0.24)
    pont = pbr('pont_nef', (0.55, 0.30, 0.09), 0.4, 0.3)
    voile = pbr('voile_nef', (0.80, 0.62, 0.36), 0.55, 0.0, Emission_Color=(1.0, 0.66, 0.30, 1), Emission_Strength=0.10,
                Sheen_Weight=0.5)
    rouge = pbr('pavillon', (0.55, 0.012, 0.01), 0.35, Emission_Color=(0.8, 0.02, 0.0, 1), Emission_Strength=0.15)
    st = [(-0.050, 0.009, 0.015, 0.040), (-0.040, 0.014, 0.006, 0.036), (-0.022, 0.018, 0.001, 0.025),
          (0.002, 0.019, 0.000, 0.023), (0.024, 0.016, 0.002, 0.024), (0.040, 0.009, 0.007, 0.029),
          (0.052, 0.001, 0.018, 0.033)]
    m = 24
    v, f = [], []
    for x, w, k, p in st:
        for j in range(m + 1):
            u = j / m * 2 - 1
            v.append((x, w * math.copysign(math.sin(abs(u) * math.pi / 2) ** 0.62, u), k + (p - k) * abs(u) ** 2.4))
    for i in range(len(st) - 1):
        for j in range(m):
            a = i * (m + 1) + j
            f.append((a, a + m + 1, a + m + 2, a + 1))
    O._maille('coque', v, f, bois, Q, angle=60)
    pv, pf = [], []
    for x, w, k, p in st:
        pv += [(x, -w * 0.95, p - 0.003), (x, w * 0.95, p - 0.003)]
    for i in range(len(st) - 1):
        a = i * 2
        pf.append((a, a + 2, a + 3, a + 1))
    O._maille('pont', pv, pf, pont, Q, lisse=False, recalc=False)
    for s in (-1, 1):
        tube(Q, dore, [(x, s * w, p) for x, w, k, p in st], 0.0021, 40, 8)
        tube(Q, dore, [(x, s * w * 0.90, k + (p - k) * 0.55) for x, w, k, p in st], 0.0011, 40, 6)
        for i in range(7):
            boule(Q, lum('hublot', (1.0, 0.55, 0.14), 3), 0.0017, (-0.034 + 0.01 * i, s * 0.0186 - s * abs(i - 3.5) * 0.0008,
                                                                  0.0125), 8)
    O._boite(Q, bois, (0.022, 0.024, 0.012), (-0.040, 0, 0.040), 0.002)
    O._boite(Q, dore, (0.025, 0.027, 0.0025), (-0.040, 0, 0.047), 0.001)
    mat_ = bois
    for x, h, voiles in ((-0.026, 0.085, ((0.044, 0.072, 0.019), )), (0.002, 0.112, ((0.032, 0.070, 0.027), (0.074, 0.098, 0.019))),
                         (0.028, 0.096, ((0.033, 0.063, 0.022), (0.067, 0.085, 0.015)))):
        tube(Q, mat_, [(x, 0, 0.018), (x, 0, h)], [0.0019, 0.0011], 4, 8)
        for z0, z1, l in voiles:
            def s_(u, w, x=x, z0=z0, z1=z1, l=l):
                y = (u * 2 - 1) * l * (1 - 0.16 * w)
                ventre = math.sin(math.pi * u) ** 0.7 * math.sin(math.pi * (0.08 + 0.84 * w))
                return (x + 0.002 + 0.015 * ventre, y, z0 + (z1 - z0) * w + 0.004 * math.sin(math.pi * u) * (1 - w))
            nappe(Q, voile, s_, 16, 10, 'voile')
            tube(Q, mat_, [(x + 0.002, -l * 0.9, z1), (x + 0.002, l * 0.9, z1)], 0.0011, 2, 6)
            tube(Q, dore, [s_(u / 10, 0) for u in range(11)], 0.0006, 20, 4)
        boule(Q, dore, 0.0026, (x, 0, h + 0.002), 8)
    tube(Q, mat_, [(0.046, 0, 0.028), (0.080, 0, 0.046)], [0.0017, 0.0007], 2, 6)
    nappe(Q, voile, lambda u, w: (0.032 + 0.046 * u * (1 - w) + 0.002 * w, 0.006 * math.sin(math.pi * u) * (1 - w),
                                  0.030 + 0.016 * u + (0.094 - 0.030 - 0.016 * u) * w * (1 - u * 0.75)), 10, 10, 'foc')
    nappe(Q, rouge, lambda u, w: (0.002 - 0.030 * u, 0.004 * math.sin(u * 7) * u,
                                  0.112 + 0.012 * w * (1 - u * 0.8) - 0.003 * u), 14, 4, 'drapeau')
    nappe(Q, rouge, lambda u, w: (-0.026 - 0.020 * u, 0.003 * math.sin(u * 7) * u,
                                  0.085 + 0.008 * w * (1 - u) - 0.002 * u), 10, 3, 'flamme_drap')


def globe(graine=13):
    from mathutils import noise
    R = O._racine('globe')
    r = 0.128
    O._tour(R, M.metal('vieilor', 0.24), [(0.001, 0), (0.098, 0), (0.103, 0.01), (0.09, 0.018), (0.084, 0.028),
                                          (0.055, 0.04), (0.022, 0.052), (0.014, 0.07), (0.022, 0.082), (0.009, 0.10)], 64)
    for i in range(20):
        a = TAU * i / 20
        tube(R, laiton(), [(0.096 * math.cos(a), 0.096 * math.sin(a), 0.014),
                           (0.07 * math.cos(a + 0.16), 0.07 * math.sin(a + 0.16), 0.036),
                           (0.045 * math.cos(a), 0.045 * math.sin(a), 0.046)], [0.0035, 0.001], 14, 6)
    c = Vector((0, 0, 0.255))
    incl = 0.41
    axe = Vector((math.sin(incl), 0, math.cos(incl)))
    cote = Vector((math.cos(incl), 0, -math.sin(incl)))
    # le méridien passe derrière le globe : la nef a la voie libre devant
    arc = [c + (axe * math.cos(a) + (cote * 0.75 + Vector((0, 0.66, 0))) * math.sin(a)) * r * 1.09
           for a in [math.pi * i / 24 for i in range(25)]]
    tube(R, laiton(), arc, 0.0062, 60, 10, aplati=0.55)
    for s in (1, -1):
        tube(R, laiton(), [c + axe * s * r * 1.10, c + axe * s * r * 0.98], 0.0055, 2, 10)
        boule(R, or_(), 0.010, c + axe * s * r * 1.14, 14)
    bas = c - axe * r * 1.10
    tube(R, laiton(), [(0, 0, 0.095), (bas.x * 0.5, 0, 0.105), bas], [0.009, 0.007], 14, 10)
    A = piece(R, 'axe', c)
    A.rotation_euler = (0, incl, 0)
    G = piece(A, 'terre')
    nlat, nlon = 130, 220
    v, f, col = [], [], []
    for i in range(nlat + 1):
        th = math.pi * i / nlat
        for j in range(nlon):
            ph = TAU * j / nlon
            d = Vector((math.sin(th) * math.cos(ph), math.sin(th) * math.sin(ph), -math.cos(th)))
            h = noise.fractal(d * 2.1 + Vector((3.1, 1.7, 8.2)), 0.75, 2.1, 6)
            terre = h > 0.12
            relief = noise.fractal(d * 9, 0.6, 2.2, 5)
            rr = r * (1 + (0.014 + max(0, h - 0.17) * 0.05 * abs(relief) * 2.6 if terre else 0))
            v.append(d * rr)
            if terre:
                k = min(1, max(0, (h - 0.12) * 1.6 + relief * 0.5))
                col.append(Vector((1.0, 0.74, 0.28)).lerp(Vector((0.50, 0.25, 0.05)), k))
            else:
                col.append(Vector((0.012, 0.045, 0.060)) * (3.2 if h > 0.07 else 1.0 + 0.5 * max(0, relief)))
    for i in range(nlat):
        for j in range(nlon):
            a, b = i * nlon + j, i * nlon + (j + 1) % nlon
            f.append((a, b, b + nlon, a + nlon))
    m, nt, b = M._nouvelle('f_globe_or')
    if nt is not None:
        at = M._n(nt, 'ShaderNodeAttribute', attribute_name='col')
        nt.links.new(at.outputs['Color'], b.inputs['Base Color'])
        M._set(b, Metallic=1.0, Roughness=0.34)
        M._relief(nt, b, M._bruit(nt, M._coord(nt), 130, 3), 0.25, 0.002)
    O._maille('terre', v, f, m, G, angle=35, col=col)
    for lat in (0.0, 0.42, -0.42):
        O._anneau(G, laiton(), r * math.cos(lat) * 1.004, 0.0013, 0.0013, (0, 0, r * math.sin(lat)), seg=96)
    villes = [lum('ville%d' % i, (1.0, 0.55, 0.12), 0.2) for i in range(5)]
    g = random.Random(graine)
    nb = 0
    while nb < 45:
        k = g.randrange(len(v))
        if col[k].x > 0.4 and abs(v[k].z) < r * 0.75:
            boule(G, villes[nb % 5], 0.0022, v[k] * 1.012, 8)
            nb += 1
    N = piece(R, 'nef', c)
    Q = pivot(N, (0, 0, -0.035))
    _navire(Q)
    # une écume d'or sous la quille et derrière elle
    E = piece(R, 'sillage', c)
    for i in range(46):
        o = grains(E, or_etincelle(2.2), 1, 0.0028, lambda g_, k: (0, 0, 0), g, 'gl%02d' % i)[0]
        o['k'] = i
    return R


def globe_action(R, n):
    p = parties(R)
    anime(p['terre'], 'rotation_euler', lambda t: (0, 0, TAU * t), n)
    ang = lambda t: TAU * (t - 0.72) - math.pi / 2 + 0.55
    voie = lambda a: Vector((0.172 * math.cos(a), 0.19 * math.sin(a), 0.030 * math.cos(a) - 0.018))
    c = Vector((0, 0, 0.255))
    anime(p['nef'], 'location', lambda t: c + voie(ang(t)) + Vector((0, 0, 0.005 * math.sin(TAU * 4 * t))), n)
    anime(p['nef'], 'rotation_euler', lambda t: (0.08 * math.sin(TAU * 3 * t), 0.07 * math.sin(TAU * 4 * t + 1),
                                                 math.atan2(0.19 * math.cos(ang(t)), -0.172 * math.sin(ang(t))) - 0.30), n)
    for i in range(5):
        anime_val(force_de(bpy.data.materials['f_ville%d' % i]),
                  lambda t, i=i: 0.15 + 4 * (lisse(0.12 + i * 0.12, 0.18 + i * 0.12, t) - lisse(0.9, 0.98, t)), n)
    for o in p['sillage'].children:
        k = o['k']

        def pos(t, k=k):
            a = ang(t) - 0.24 - (k // 2) * 0.038
            s = (1 if k % 2 else -1) * (0.008 + 0.0009 * (k // 2))
            q = voie(a)
            return q + Vector((s * math.cos(a), s * math.sin(a), -0.040 + 0.004 * math.sin(k * 2.2 + TAU * 5 * t)))
        anime(o, 'location', pos, n)
        anime(o, 'scale', lambda t, k=k: [max(0.08, 1 - k / 46) * 1.15] * 3, n)


# ---------------------------------------------------------------- 14. la fiole qui bouillonne

def _potion(nt, vec):
    z = xyz(nt, vec)[2]
    br = M._bruit(nt, vec, 30, 3, 0.6, 1.4)
    h = _maths(nt, 'ADD', _maths(nt, 'MULTIPLY', _maths(nt, 'SUBTRACT', z, 0.12), 6.0),
               _maths(nt, 'MULTIPLY', _maths(nt, 'SUBTRACT', br, 0.5), 1.4))
    col = M._rampe(nt, h, ((0.02, (0.85, 1.0, 0.04)), (0.28, (0.28, 0.85, 0.0)), (0.62, (0.03, 0.30, 0.0)),
                           (0.95, (0.0, 0.08, 0.015))))
    veines = _maths(nt, 'POWER', _maths(nt, 'MULTIPLY', br, 1.7), 3)
    return col, _maths(nt, 'MULTIPLY', veines, 1.5)


def _anneau_fumee(nt, vec):
    br = M._bruit(nt, vec, 55, 4, 0.65, 1.6)
    d = _maths(nt, 'POWER', _maths(nt, 'MAXIMUM', _maths(nt, 'SUBTRACT', br, 0.42), 0), 1.4)
    col = M._rampe(nt, br, ((0.4, (0.16, 0.75, 0.30)), (0.68, (0.75, 1.0, 0.55))))
    return col, _maths(nt, 'MULTIPLY', d, 520.0)


def fiole(graine=14):
    g = random.Random(graine)
    R = O._racine('fiole')
    zc, r = 0.212, 0.104
    verre = verre_lisible('fiole', (0.97, 1.0, 0.99), (0.55, 0.75, 1.0), 0.5)
    epais = verre_lisible('col', (0.93, 0.98, 0.98), (0.75, 0.88, 1.0), 0.9, 1.0)
    prof = [(max(1e-4, r * math.sin(a)), zc - r * math.cos(a)) for a in [math.radians(x) for x in range(0, 161, 5)]]
    prof += [(0.032, zc + r + 0.006), (0.030, zc + r + 0.058)]
    O._tour(R, verre, prof, 96, fond=False, angle=70).visible_shadow = False
    O._tour(R, epais, [(0.026, zc + r - 0.002), (0.025, zc + r + 0.058)], 64, fond=False).visible_shadow = False
    haut = zc + r + 0.064
    for z, rr, e in ((haut, 0.033, 0.0068), (zc + r + 0.008, 0.032, 0.0025)):
        tube(R, epais, [(rr * math.cos(TAU * i / 24), rr * math.sin(TAU * i / 24), z) for i in range(25)], e, 64,
             12).visible_shadow = False
    # reflets de fenêtre sur la panse
    refl = lum('reflet_v', (0.75, 0.86, 1.0), 0.9)
    for a0, a1, az, ep in ((52, 112, -52, 0.0030), (122, 132, -52, 0.0030), (70, 100, 58, 0.0014)):
        pts = []
        for k in range(12):
            a, q = math.radians(a0 + (a1 - a0) * k / 11), math.radians(az)
            rr = r * 1.004
            pts.append((rr * math.sin(a) * math.sin(q), -rr * math.sin(a) * math.cos(q), zc - rr * math.cos(a)))
        tube(R, refl, pts, [0.0001, ep, 0.0001], 24, 6)
    ri = r - 0.005
    lp = [(max(1e-4, ri * math.sin(a)), zc - ri * math.cos(a)) for a in [math.radians(x) for x in range(0, 101, 5)]]
    liq = volume('potion', _potion)
    O._tour(R, liq, lp, 72, fond=True, angle=70).visible_shadow = False
    surf = lp[-1]
    tube(R, lum('menisque', (0.45, 1.0, 0.05), 1.1),
         [(surf[0] * math.cos(TAU * i / 24), surf[0] * math.sin(TAU * i / 24), surf[1]) for i in range(25)], 0.0016, 80, 6)
    perle = verre_couleur('mousse', (0.22, 0.85, 0.0), 0.03, 0.55, 0.9)
    E = piece(R, 'ecume', (0, 0, surf[1]))
    for i in range(110):
        a, q = g.uniform(0, TAU), math.sqrt(g.random()) * surf[0] * 0.94
        o = boule(E, perle, g.uniform(0.0028, 0.0095), (q * math.cos(a), q * math.sin(a), g.uniform(-.003, .005)), 12)
        o['k'] = i
    B = piece(R, 'bulles')
    bulle = verre_couleur('bulle_v', (0.55, 1.0, 0.08), 0.02, 1.0, 1.6)
    for i in range(26):
        o = boule(B, bulle, g.uniform(0.005, 0.0135), (0, 0, 0), 20)
        o['a'], o['q'], o['d'] = g.uniform(-2.6, -0.5), g.uniform(0.75, 1.0), g.random()
    for k in range(3):
        a = TAU * k / 3 + math.radians(90 + 60)
        d = Vector((math.cos(a), math.sin(a), 0))
        H = lambda x, z: d * x + Vector((0, 0, z))
        tube(R, laiton(), [H(0.125, 0.004), H(0.148, 0.016), H(0.126, 0.032), H(0.100, 0.065), H(0.086, 0.115),
                           H(0.090, 0.145), H(0.108, 0.158), H(0.100, 0.172)], [0.004, 0.0075, 0.0085, 0.003], 50, 10)
        boule(R, or_(), 0.009, H(0.090, 0.142), 12)
    O._anneau(R, laiton(), 0.083, 0.012, 0.008, (0, 0, zc - 0.066), seg=64)
    O._tour(R, M.metal('vieilor', 0.25), [(0.001, 0.004), (0.042, 0.004), (0.048, 0.022), (0.038, 0.04), (0.014, 0.046),
                                          (0.012, 0.058), (0.001, 0.059)], 40)
    F = piece(R, 'flamme_f', (0, 0, 0.060))
    O._tour(F, lum('flamme_o', (1.0, 0.36, 0.02), 3.5), [(0.001, 0), (0.010, 0.008), (0.011, 0.018), (0.005, 0.032),
                                                         (0.001, 0.045)], 20)
    boule(F, lum('flamme_b', (0.06, 0.25, 1.0), 4), 0.0072, (0, 0, 0.006), 12)
    C = piece(R, 'bouchon', (0, 0, haut - 0.002))
    O._tour(C, _liege(), [(0.001, -0.006), (0.024, -0.006), (0.033, 0.030), (0.031, 0.034), (0.001, 0.035)], 40)
    A = piece(R, 'rond', (0, 0, haut + 0.02))
    v, fc = [], []
    pts = [Vector((0.046 * math.cos(TAU * i / 48), 0.046 * math.sin(TAU * i / 48), 0)) for i in range(49)]
    O._tube_data(v, fc, pts, 0.0145, 16, False)
    O._maille('rond_fumee', v, fc, volume('rond', _anneau_fumee), A, angle=80)
    lampe(R, (0, -0.02, zc - 0.03), 0.30, (0.4, 1.0, 0.05), 0.04)['piece'] = 'verte'
    lampe(R, (0, -0.03, 0.09), 0.07, (1.0, 0.5, 0.12), 0.008)
    return R


def fiole_action(R, n):
    p = parties(R)
    zc = 0.212
    haut = zc + 0.104 + 0.062
    for o in p['bulles'].children:
        a, q, d = o['a'], o['q'], o['d']

        def pos(t, a=a, q=q, d=d):
            u = (t * 3 + d) % 1
            z = zc - 0.085 + 0.094 * u
            rm = math.sqrt(max(0.0004, 0.092 ** 2 - (z - zc) ** 2))
            return (q * rm * math.cos(a) + 0.006 * math.sin(u * 14 + a), q * rm * math.sin(a), z)
        anime(o, 'location', pos, n)
        anime(o, 'scale', lambda t, d=d: [(0.35 + 0.75 * ((t * 3 + d) % 1)) * (1 + 0.4 * bosse(0.4, 0.8, t))] * 3, n)
    for o in p['ecume'].children:
        k = o['k']
        anime(o, 'scale', lambda t, k=k: [0.35 + 0.8 * math.sin(math.pi * ((t * 4 + k * 0.618) % 1)) ** 2
                                          + 0.8 * bosse(0.48, 0.8, t) * (k % 3 == 0)] * 3, n)
    anime(p['flamme_f'], 'scale', lambda t: (1 - 0.12 * math.sin(TAU * 9 * t), 1,
                                             1 + 0.22 * math.sin(TAU * 7 * t) + 0.4 * bosse(0.3, 0.6, t)), n)
    pop = lambda t: lisse(0.48, 0.60, t) - lisse(0.86, 0.98, t)
    anime(p['bouchon'], 'location', lambda t: (0.095 * pop(t), 0, haut - 0.002 + 0.045 * pop(t)
                                               + 0.015 * bosse(0.86, 0.98, t)), n)
    anime(p['bouchon'], 'rotation_euler', lambda t: (0, 2.0 * pop(t), 0), n)
    u = lambda t: min(1, max(0, (t - 0.52) / 0.46))
    anime(p['rond'], 'location', lambda t: (-0.012 * u(t), 0, haut + 0.008 + 0.055 * u(t)), n)
    anime(p['rond'], 'rotation_euler', lambda t: (0.52, 0.18 * math.sin(TAU * t), TAU * u(t) * 0.3), n)
    anime(p['rond'], 'scale', lambda t: [max(0.001, lisse(0.0, 0.18, u(t)) * (0.55 + 0.7 * u(t)))] * 3, n)
    anime_val(gain_de(bpy.data.materials['f_vol_rond']), lambda t: max(0, 1 - lisse(0.6, 1.0, u(t))), n)
    anime_val(gain_de(bpy.data.materials['f_vol_potion']), lambda t: 1 + 0.5 * bosse(0.35, 0.75, t), n)


# ---------------------------------------------------------------- 15. le dragon de bois

def _flamme_vol(nt, vec):
    x, y, z = xyz(nt, vec)
    br = M._bruit(nt, vec, 60, 4, 0.65, 1.2)
    u = _maths(nt, 'MAXIMUM', _maths(nt, 'MINIMUM', _maths(nt, 'MULTIPLY', y, -1 / 0.16), 1.0), 0.0)
    rx = _maths(nt, 'POWER', _maths(nt, 'ADD', _maths(nt, 'MULTIPLY', x, x), _maths(nt, 'MULTIPLY', z, z)), 0.5)
    larg = _maths(nt, 'ADD', 0.006, _maths(nt, 'MULTIPLY', u, 0.046))
    q = _maths(nt, 'ADD', _maths(nt, 'DIVIDE', rx, larg), _maths(nt, 'MULTIPLY', _maths(nt, 'SUBTRACT', br, 0.5), 3.2))
    coeur = _maths(nt, 'MAXIMUM', _maths(nt, 'SUBTRACT', 1.0, q), 0.0)
    bout = _maths(nt, 'MAXIMUM', _maths(nt, 'SUBTRACT', 1.0, _maths(nt, 'POWER', u, 2)), 0.0)
    d = _maths(nt, 'MULTIPLY', coeur, bout)
    t = _maths(nt, 'ADD', u, _maths(nt, 'MULTIPLY', _maths(nt, 'SUBTRACT', 0.55, d), 0.75))
    col = M._rampe(nt, t, ((0.0, (0.12, 0.28, 1.0)), (0.17, (1.0, 0.78, 0.16)), (0.45, (1.0, 0.32, 0.005)),
                           (0.80, (0.75, 0.045, 0.0)), (1.0, (0.18, 0.004, 0.0))))
    return col, _maths(nt, 'MULTIPLY', _maths(nt, 'MINIMUM', _maths(nt, 'MULTIPLY', d, 2.2), 1.0), 30.0)


def dragon(graine=15):
    R = O._racine('dragon')
    b1 = bois_vrai('dragon', (0.060, 0.016, 0.004), (0.46, 0.20, 0.055), 'z', 7, 0.32, 0.55)
    b2 = bois_vrai('dragon_clair', (0.17, 0.062, 0.015), (0.68, 0.38, 0.13), 'x', 6, 0.34, 0.4)
    b3 = bois_vrai('dragon_brun', (0.022, 0.007, 0.002), (0.19, 0.062, 0.018), 'y', 8, 0.30, 0.6)
    noir = pbr('oeil_dragon', (0.012, 0.004, 0.002), 0.1, Coat_Weight=1.0)
    ivoire = pbr('ivoire', (0.85, 0.75, 0.52), 0.25, Coat_Weight=0.4)
    rose = pbr('langue', (0.62, 0.075, 0.095), 0.3, Coat_Weight=0.7, Emission_Color=(0.7, 0.04, 0.06, 1),
               Emission_Strength=0.12)
    gosier = pbr('gosier', (0.10, 0.006, 0.004), 0.5, Emission_Color=(0.45, 0.02, 0.005, 1), Emission_Strength=0.08)

    def cheville(par, p, r=0.012):
        boule(par, laiton(), r, p, 16, (1, 0.55, 1))
        boule(par, M.metal('vieilor', 0.3), r * 0.4, (p[0], p[1] - r * 0.5, p[2]), 8, (1, 0.6, 1))
    # un socle de bois tourné, fileté d'or
    O._tour(R, b3, [(0.001, -0.022), (0.205, -0.022), (0.212, -0.012), (0.206, -0.004), (0.192, 0.002),
                    (0.197, 0.010), (0.196, 0.022), (0.186, 0.030), (0.001, 0.030)], 96, ech=(1.2, 0.92, 1), angle=35)
    for rr, z in ((0.1975, 0.004), (0.150, 0.0305)):
        O._anneau(R, laiton(), rr, 0.004, 0.005, (0, 0, z), seg=128).scale = (1.2, 0.92, 1)
    z0 = 0.03
    C = piece(R, 'corps', (0, 0, z0))
    boule(C, b1, 0.062, (0.005, 0.012, 0.085), 40, (1.0, 0.95, 1.25))
    for i in range(7):
        u = i / 6
        z = 0.038 + 0.115 * u
        w = 0.043 * math.sin(math.pi * (0.22 + 0.62 * u))
        yb = -0.046 - 0.006 * math.sin(math.pi * u)
        tube(C, b2, [(-w, yb + 0.022, z + 0.006), (-w * 0.5, yb + 0.002, z), (0.0, yb - 0.004, z - 0.002),
                     (w * 0.5, yb + 0.002, z), (w, yb + 0.022, z + 0.006)], [0.007, 0.0102, 0.007], 24, 10, aplati=0.6)
    for s in (-1, 1):
        boule(C, b1, 0.043, (s * 0.062, 0.012, 0.045), 28, (0.8, 1.05, 1.05))
        O._anneau(C, b3, 0.030, 0.004, 0.005, (s * 0.094, 0.006, 0.052), (0, math.pi / 2, 0), 36)
        cheville(C, (s * 0.097, 0.005, 0.052), 0.013)
        tube(C, b1, [(s * 0.065, -0.01, 0.032), (s * 0.085, -0.07, 0.022)], [0.022, 0.017], 8, 14)
        boule(C, b1, 0.027, (s * 0.09, -0.085, 0.028), 24, (0.95, 0.65, 1.1))
        boule(C, b2, 0.016, (s * 0.09, -0.101, 0.023), 16, (0.95, 0.4, 1.0))
        for k in (-1, 0, 1):
            boule(C, b2, 0.0068, (s * 0.09 + k * 0.016, -0.096, 0.054 - abs(k) * 0.006), 10, (0.8, 1.1, 1.1))
        tube(C, b1, [(s * 0.04, -0.028, 0.13), (s * 0.052, -0.058, 0.085), (s * 0.028, -0.07, 0.022)],
             [0.019, 0.014, 0.012], 20, 14)
        cheville(C, (s * 0.056, -0.068, 0.086), 0.009)
        boule(C, b1, 0.018, (s * 0.027, -0.077, 0.015), 18, (1.1, 1.25, 0.75))
        for k in (-1, 0, 1):
            tube(C, ivoire, [(s * 0.027 + k * 0.012, -0.096, 0.016), (s * 0.027 + k * 0.014, -0.108, 0.005)],
                 [0.0048, 0.0006], 4, 8)
        cheville(C, (s * 0.048, -0.024, 0.138), 0.012)
    chemin = O._catmull([Vector(p) for p in ((0.03, 0.05, 0.045), (0.11, 0.07, 0.022), (0.18, 0.03, 0.016),
                                             (0.19, -0.05, 0.016), (0.15, -0.085, 0.03), (0.15, -0.08, 0.07))], 26)
    for i in range(25):
        rr = 0.030 * (1 - i / 30)
        a, b = chemin[i], chemin[i + 1]
        tube(C, b1 if i % 2 else b3, [a, a.lerp(b, 0.5), b.lerp(a, -0.05)], [rr * 0.82, rr, rr * 0.84], 6, 16)
        if i % 2 == 0:
            tube(C, b3, [a + Vector((0, 0, rr * 0.7)), a + Vector((0.004, 0, rr + 0.016))], [rr * 0.35, 0.0008], 4, 6)
    bout = chemin[-1]
    for s in (-1, 1):
        O._maille('feuille_q', [bout, bout + Vector((s * 0.028, 0, 0.024)), bout + Vector((0, 0, 0.065)),
                                bout + Vector((0, 0.002, 0.022))], [(0, 1, 3), (1, 2, 3)], b3, C, lisse=False, recalc=False)
    for s, cle in ((-1, 'aile_g'), (1, 'aile_d')):
        A = piece(C, cle, (s * 0.04, 0.052, 0.125))
        pts = [Vector((0, 0, 0)), Vector((s * 0.065, 0.01, 0.075)), Vector((s * 0.175, 0.012, 0.095))]
        tube(A, b3, pts, [0.012, 0.008, 0.002], 24, 10)
        cheville(A, pts[1] + Vector((0, -0.009, 0)), 0.012)
        bouts = [Vector((s * 0.175, 0.012, 0.095)), Vector((s * 0.15, 0.016, 0.0)), Vector((s * 0.098, 0.018, -0.028)),
                 Vector((s * 0.035, 0.018, -0.02))]
        for q in bouts[1:3]:
            tube(A, b3, [pts[1], pts[1].lerp(q, 0.55) + Vector((s * 0.012, 0, 0)), q], [0.005, 0.0012], 14, 8)
        v = [pts[1] + Vector((0, 0.004, 0))] + [pts[2]]
        for a_, b_ in zip(bouts, bouts[1:]):
            v += [a_.lerp(b_, 0.5).lerp(pts[1], 0.16), b_]
        v += [Vector((0, 0.004, 0)), pts[1].lerp(pts[0], 0.5) + Vector((0, 0.004, 0))]
        O._maille('membrane', v, [(0, i, i + 1) for i in range(1, len(v) - 1)], b2, A, lisse=False, recalc=False)
    N = piece(C, 'cou', (0, -0.008, 0.15))
    tube(N, b1, [(0, 0, -0.01), (0, -0.018, 0.035), (0, -0.012, 0.072)], [0.032, 0.025, 0.025], 16, 20)
    for i in range(4):
        tube(N, b2, [(-0.017, -0.022 - 0.008 * math.sin(i), 0.004 + i * 0.018), (0, -0.046 + i * 0.003, 0.002 + i * 0.018),
                     (0.017, -0.022 - 0.008 * math.sin(i), 0.004 + i * 0.018)], [0.005, 0.0085, 0.005], 14, 8, aplati=0.6)
        tube(N, b3, [(0, 0.012, 0.012 + i * 0.017), (0, 0.042, 0.022 + i * 0.019)], [0.008, 0.0008], 3, 6)
    H = piece(N, 'crane', (0, -0.012, 0.072))
    H.scale = (1.14, 1.14, 1.14)
    boule(H, b1, 0.05, (0, 0.002, 0.034), 40, (1.02, 0.95, 0.85))
    # mufle du haut, plat dessous : la gueule s'ouvre vraiment
    st = [(0.028, 0.030, 0.012, 0.052), (0.046, 0.030, 0.014, 0.048), (0.062, 0.027, 0.014, 0.044),
          (0.076, 0.021, 0.014, 0.041), (0.086, 0.009, 0.019, 0.034)]
    o = loft(H, b1, st, 28, 'mufle', 70)
    o.rotation_euler = (0, 0, -math.pi / 2)
    boule(H, gosier, 0.019, (0, -0.024, 0.012), 20, (1.0, 1.0, 0.6))
    for s in (-1, 1):
        boule(H, noir, 0.0040, (s * 0.011, -0.079, 0.0385), 10, (1, 0.9, 0.7))
        boule(H, b1, 0.017, (s * 0.027, -0.028, 0.051), 20)
        tube(H, noir, [(s * 0.014, -0.046, 0.054), (s * 0.028, -0.048, 0.046), (s * 0.042, -0.038, 0.054)],
             [0.0012, 0.0028, 0.0012], 16, 8)
        tube(H, b3, [(s * 0.012, -0.036, 0.064), (s * 0.030, -0.028, 0.071), (s * 0.045, -0.012, 0.064)],
             [0.004, 0.0078, 0.002], 14, 8)
        corne = [(s * 0.027, 0.01, 0.068), (s * 0.044, 0.034, 0.095), (s * 0.042, 0.062, 0.10)]
        tube(H, ivoire, corne, [0.012, 0.007, 0.001], 20, 12)
        for u in (3, 6, 9):
            pts = O._catmull([Vector(c) for c in corne], 20)
            o = O._anneau(H, b3, 0.0108 - u * 0.0006, 0.0016, 0.0018, pts[u], seg=24)
            o.rotation_euler = (pts[u + 1] - pts[u - 1]).normalized().to_track_quat('Z', 'Y').to_euler()
        for k in range(3):
            a_ = Vector((s * 0.046, 0.01, 0.040 - k * 0.017))
            O._maille('oreille', [a_, a_ + Vector((s * 0.048, 0.022, 0.018 - k * 0.012)), a_ + Vector((s * 0.008, 0.012, -0.014))],
                      [(0, 1, 2)], b3, H, lisse=False, recalc=False)
            tube(H, b1, [a_, a_ + Vector((s * 0.048, 0.022, 0.018 - k * 0.012))], [0.004, 0.0008], 3, 6)
        for y_, l in ((-0.072, 0.017), (-0.058, 0.010), (-0.046, 0.008)):
            tube(H, ivoire, [(s * 0.019, y_, 0.016), (s * 0.019, y_ - 0.001, 0.016 - l)], [0.0036, 0.0004], 4, 8)
    J = piece(H, 'machoire', (0, -0.006, 0.010))
    st = [(0.0, 0.030, -0.020, 0.000), (0.030, 0.027, -0.019, 0.000), (0.054, 0.022, -0.016, -0.001),
          (0.068, 0.009, -0.012, -0.003)]
    o = loft(J, b1, st, 28, 'mandibule', 70)
    o.rotation_euler = (0, 0, -math.pi / 2)
    tube(J, rose, [(0, -0.004, 0.000), (0, -0.032, 0.006), (0, -0.056, 0.003), (0, -0.068, 0.010)],
         [0.010, 0.015, 0.012, 0.004], 28, 14, aplati=0.38)
    for s in (-1, 1):
        for y_, l in ((-0.058, 0.014), (-0.042, 0.008)):
            tube(J, ivoire, [(s * 0.017, y_, -0.002), (s * 0.017, y_ - 0.001, -0.002 + l)], [0.0032, 0.0004], 4, 8)
        cheville(J, (s * 0.032, -0.006, -0.008), 0.0085)
    F = piece(H, 'souffle', (0, -0.080, 0.002))
    F.scale = (1.3, 1.3, 1.3)
    o = boule(F, volume('flamme', _flamme_vol), 0.09, (0, -0.085, 0), 24, (0.65, 1.0, 0.65))
    # coordonnées : la bouche est à y = 0 du maillage
    o.data.transform(Matrix.Translation((0, -0.085, 0)))
    o.location = (0, 0, 0)
    o.visible_shadow = False
    L = lampe(F, (0, -0.05, -0.01), 0.16, (1.0, 0.45, 0.08), 0.03)
    L['piece'] = 'lueur_f'
    return R


def dragon_action(R, n):
    p = parties(R)
    bail = lambda t: lisse(0.08, 0.34, t) - lisse(0.54, 0.68, t)
    hoquet = lambda t: lisse(0.70, 0.78, t) - lisse(0.90, 0.97, t)
    anime(p['machoire'], 'rotation_euler', lambda t: (0.98 * bail(t) + 0.62 * hoquet(t) + 0.04, 0, 0), n)
    anime(p['crane'], 'rotation_euler', lambda t: (-0.22 * bail(t) + 0.10 * hoquet(t) + 0.04 * math.sin(TAU * t), 0,
                                                   0.22 * math.sin(TAU * t) * (1 - bail(t)) + 0.85 * hoquet(t)), n)
    anime(p['cou'], 'rotation_euler', lambda t: (-0.14 * bail(t) + 0.16 * hoquet(t), 0.06 * math.sin(TAU * t), 0), n)
    anime(p['corps'], 'scale', lambda t: (1 + 0.035 * bail(t), 1 + 0.035 * bail(t), 1 + 0.06 * bail(t)
                                          - 0.035 * hoquet(t)), n)
    for s, c in ((-1, 'aile_g'), (1, 'aile_d')):
        anime(p[c], 'rotation_euler', lambda t, s=s: (0, s * (0.30 - 0.75 * bail(t) - 0.25 * hoquet(t)),
                                                      s * (0.45 - 0.5 * bail(t))), n)
    anime(p['souffle'], 'scale', lambda t: [max(0.001, 1.35 * hoquet(t) ** 0.7)] * 3, n)
    anime_val(gain_de(bpy.data.materials['f_vol_flamme']), lambda t: hoquet(t), n)


# ---------------------------------------------------------------- 16. la sphère armillaire

def armillaire(graine=16):
    g = random.Random(graine)
    R = O._racine('armillaire')
    r, cz = 0.14, 0.29
    vieux = M.metal('vieilor', 0.24)
    O._tour(R, M.bois('noyer'), [(0.001, 0), (0.108, 0), (0.11, 0.016), (0.096, 0.024), (0.001, 0.024)], 64)
    O._tour(R, vieux, [(0.09, 0.022), (0.093, 0.032), (0.062, 0.042), (0.028, 0.056), (0.017, 0.08), (0.031, 0.095),
                       (0.012, 0.115), (0.018, 0.135), (0.007, 0.14)], 48)
    for i in range(16):
        a = TAU * i / 16
        tube(R, laiton(), [(0.088 * math.cos(a), 0.088 * math.sin(a), 0.03),
                           (0.06 * math.cos(a + 0.2), 0.06 * math.sin(a + 0.2), 0.05),
                           (0.035 * math.cos(a), 0.035 * math.sin(a), 0.056)], [0.0045, 0.001], 14, 8)
    c = Vector((0, 0, cz))
    tube(R, laiton(), [(0, 0, 0.135), (0, 0, cz - r)], 0.006, 2, 10)
    O._anneau(R, laiton(), r, 0.016, 0.009, c, (math.pi / 2, 0, 0), 96)
    O._anneau(R, vieux, r * 1.07, 0.007, 0.022, c, (0, 0, 0), 96)
    for i in range(36):
        a = TAU * i / 36
        boule(R, or_(), 0.0026 if i % 3 else 0.0046, c + Vector((r * 1.07 * math.cos(a), r * 1.07 * math.sin(a), 0.004)), 8)
    boule(R, or_(), 0.012, c + Vector((0, 0, r + 0.012)), 14)
    tube(R, or_(), [c + Vector((0, 0, r + 0.02)), c + Vector((0, 0, r + 0.045))], [0.005, 0.0008], 4, 8)
    for i, rr in enumerate((0.87, 0.73, 0.59)):
        A = piece(R, 'cercle%d' % i, c)
        O._anneau(A, (laiton(), vieux, laiton())[i], r * rr, 0.012, 0.0065, (0, 0, 0), (math.pi / 2, 0, 0), 80)
        a = (0.9, 2.5, 4.4)[i]
        boule(A, pbr('planete%d' % i, ((0.05, 0.25, 0.65), (0.6, 0.08, 0.03), (0.05, 0.5, 0.3))[i], 0.08,
                     Coat_Weight=1.0, Emission_Color=(*((0.1, 0.4, 1.0), (1.0, 0.2, 0.05), (0.1, 0.9, 0.5))[i], 1),
                     Emission_Strength=0.5), 0.0125 - i * 0.0015, (r * rr * math.cos(a), 0, r * rr * math.sin(a)), 20)
    S = piece(R, 'soleil', c)
    boule(S, grenu('astre_or', (1.0, 0.6, 0.12), 0.28, 0.6, 60, Metallic=0.9, Emission_Color=(1.0, 0.5, 0.08, 1),
                   Emission_Strength=0.6), 0.036, (0, 0, 0), 40)
    tube(R, laiton(), [c + Vector((0, 0, -r)), c + Vector((0, 0, r))], 0.0022, 2, 8)
    E = piece(R, 'rayons', c)
    for i in range(70):
        d = Vector((g.gauss(0, 1), g.gauss(0, 1), g.gauss(0, 1))).normalized()
        o = grains(E, lum('etincelle_or', (1.0, 0.62, 0.18), 7.0), 1, 0.0045, lambda g_, k: (0, 0, 0), g, 'ar%02d' % i)[0]
        o['d'] = tuple(d)
    L = lampe(R, c + Vector((0, -0.05, 0)), 0.1, (1.0, 0.6, 0.2), 0.03)
    L['piece'] = 'feu'
    return R


def armillaire_action(R, n):
    p = parties(R)
    ali = lambda t: lisse(0.45, 0.60, t) - lisse(0.78, 0.92, t)      # les cercles s'alignent
    for i, (tx, tz) in enumerate(((1, 1), (-2, 1), (2, -1))):
        anime(p['cercle%d' % i], 'rotation_euler',
              lambda t, i=i, tx=tx, tz=tz: ((0.5 + 0.35 * i + TAU * tx * t) * (1 - ali(t)),
                                           0.3 * (i - 1) * (1 - ali(t)), (1.1 * i + TAU * tz * t) * (1 - ali(t))), n)
    anime(p['soleil'], 'scale', lambda t: [1 + 0.22 * ali(t)] * 3, n)
    anime(p['soleil'], 'rotation_euler', lambda t: (0, 0, TAU * t), n)
    anime_val(force_de(bpy.data.materials['f_astre_or']) if 'f_astre_or' in bpy.data.materials
              else force_de(bpy.data.materials['o_f_astre_or']), lambda t: 0.3 + 3.5 * ali(t), n)
    for o in p['rayons'].children:
        d = Vector(o['d'])
        u = lambda t: min(1, max(0, (t - 0.58) / 0.28))
        anime(o, 'location', lambda t, d=d: d * (0.04 + 0.16 * u(t) ** 0.6), n)
        anime(o, 'scale', lambda t: [max(0.001, math.sin(math.pi * u(t)))] * 3, n)
    anime_val(p['feu'].data, lambda t: 0.05 + 0.9 * ali(t), n, 'energy')


# ================================================================ lot 3

def tex_de(ident, fichier):
    return os.path.join(ICI, '..', 'merveilles', 'f-' + ident, 'tex', fichier)


def tex_mat(nom, chemin, rugo=0.4, metal=0.0, emit=0.0, relief=0.0, alpha_lum=False, repete=False, **k):
    """Matière peinte (UV) ; `alpha_lum` : le noir du fond devient transparent."""
    m, nt, b = M._nouvelle('f_t_' + nom)
    if nt is None:
        return m
    t = M._n(nt, 'ShaderNodeTexImage')
    t.image = bpy.data.images.load(chemin, check_existing=True)
    t.extension = 'REPEAT' if repete else 'EXTEND'
    nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    M._set(b, Roughness=rugo, Metallic=metal, **k)
    if emit:
        nt.links.new(t.outputs['Color'], b.inputs['Emission Color'])
        M._set(b, Emission_Strength=emit)
    gris = M._n(nt, 'ShaderNodeRGBToBW')
    nt.links.new(t.outputs['Color'], gris.inputs[0])
    if relief:
        M._relief(nt, b, gris.outputs[0], relief, 0.004)
    if alpha_lum:
        mr = M._n(nt, 'ShaderNodeMapRange', interpolation_type='SMOOTHSTEP')
        nt.links.new(gris.outputs[0], mr.inputs['Value'])
        mr.inputs['From Min'].default_value = 0.004
        mr.inputs['From Max'].default_value = 0.045
        nt.links.new(mr.outputs['Result'], b.inputs['Alpha'])
    return m


def grille_uv(parent, mat, f_uv, nu, nv, uv=None, nom='grille', angle=50):
    """Surface f_uv(u, v) avec UV ; `uv(u, v)` facultatif."""
    v = [f_uv(i / nu, j / nv) for i in range(nu + 1) for j in range(nv + 1)]
    f, uvs = [], []
    for i in range(nu):
        for j in range(nv):
            a = i * (nv + 1) + j
            f.append((a, a + nv + 1, a + nv + 2, a + 1))
            for ii, jj in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)):
                p = (ii / nu, jj / nv)
                uvs.append(uv(*p) if uv else p)
    me = bpy.data.meshes.new(nom)
    me.from_pydata([tuple(p) for p in v], [], f)
    l = me.uv_layers.new()
    for k, c in enumerate(uvs):
        l.data[k].uv = c
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(angle))
    me.materials.append(mat)
    o = O._lier(bpy.data.objects.new(nom, me))
    o.parent = parent
    return o


def luire(mat, f, n):
    anime_val(force_de(mat), f, n)


# ---------------------------------------------------------------- 17. l'oeuf de pierre qui regarde

def _r_oeuf(z):
    """Profil de l'oeuf : z de 0 à 1."""
    u = min(0.9995, max(0.0005, z))
    return math.sqrt(1 - (2 * u - 1) ** 2) * (1 - 0.13 * (u - 0.5) * 2)


OEUF_H, OEUF_R, OEUF_Z = 0.27, 0.098, 0.045


def _pt_oeuf(a, w, k=1.0):
    """a : angle (0 = face à la caméra), w : hauteur 0..1."""
    r = OEUF_R * _r_oeuf(w) * k
    return Vector((r * math.sin(a), -r * math.cos(a), OEUF_Z + OEUF_H * w))


def oeuf(graine=17):
    from mathutils import noise
    g = random.Random(graine)
    R = O._racine('oeuf')
    m, nt, b = M._nouvelle('f_granit')
    if nt is not None:
        c = M._coord(nt)
        gros = M._bruit(nt, c, 34, 4, 0.6, 0.4)
        vo = M._n(nt, 'ShaderNodeTexVoronoi')
        vo.inputs['Scale'].default_value = 170
        nt.links.new(c, vo.inputs['Vector'])
        melange = _maths(nt, 'ADD', gros, _maths(nt, 'MULTIPLY', _maths(nt, 'SUBTRACT', vo.outputs['Color'], 0.5), 0.35))
        nt.links.new(M._rampe(nt, melange, ((0.34, (0.020, 0.018, 0.020)), (0.47, (0.16, 0.13, 0.11)),
                                            (0.58, (0.34, 0.29, 0.24)), (0.72, (0.62, 0.55, 0.45)))), b.inputs['Base Color'])
        M._set(b, Roughness=0.52, Specular_IOR_Level=0.4)
        M._relief(nt, b, _maths(nt, 'ADD', M._bruit(nt, c, 60, 5, 0.65), _maths(nt, 'MULTIPLY', vo.outputs['Distance'], 0.3)),
                  0.5, 0.004)

    def surf(a, w, k=1.0):
        p = _pt_oeuf(a, w, k)
        n_ = noise.noise(p * 38) * 0.0016 + noise.noise(p * 11 + Vector((4, 1, 2))) * 0.0022
        d = Vector((p.x, p.y, 0))
        return p + (d.normalized() * n_ if d.length > 1e-6 else Vector((0, 0, 0)))
    # la coquille, et le volet qui se soulèvera
    AC, WC = 0.05, 0.60
    volet = lambda a, w: ((a - AC) / 0.44) ** 2 + ((w - WC) / 0.115) ** 2 \
        + 0.22 * math.sin(7 * math.atan2(w - WC, a - AC)) * 0.9 < 1.0
    na, nw = 220, 150
    coque = [[], []]
    faces = [[], []]
    idx = [{}, {}]

    def som(k, i, j):
        cle = (i % na, j)
        if cle not in idx[k]:
            a = -math.pi + TAU * (i % na) / na
            idx[k][cle] = len(coque[k])
            coque[k].append(surf(a, j / nw))
        return idx[k][cle]
    for i in range(na):
        for j in range(nw):
            a, w = -math.pi + TAU * (i + 0.5) / na, (j + 0.5) / nw
            k = 1 if volet(a, w) else 0
            faces[k].append((som(k, i, j), som(k, i + 1, j), som(k, i + 1, j + 1), som(k, i, j + 1)))
    O._maille('coquille', coque[0], faces[0], m, R, angle=50, recalc=False)
    charn = _pt_oeuf(AC, WC + 0.125)
    V_ = piece(R, 'volet', charn)
    O._maille('volet', [p - charn for p in coque[1]], faces[1], m, V_, angle=50, recalc=False)
    # dedans : la nuit chaude et un grand oeil
    creux = pbr('creux_oeuf', (0.012, 0.004, 0.002), 0.9, Specular_IOR_Level=0.0, Emission_Color=(0.5, 0.16, 0.02, 1),
                Emission_Strength=0.05)
    nid_int = lambda u, v: surf(AC + (u - 0.5) * 1.5, WC + (v - 0.5) * 0.40, 0.66)
    nappe(R, creux, nid_int, 30, 20, 'fond_oeuf')
    oc = _pt_oeuf(AC, WC - 0.005, 0.66)
    E = piece(R, 'oeil', oc)
    iris, nt2, b2 = M._nouvelle('f_iris_oiseau')
    if nt2 is not None:
        tc = M._n(nt2, 'ShaderNodeTexCoord')
        x, y, z = xyz(nt2, tc.outputs['Object'])
        r = _maths(nt2, 'POWER', _maths(nt2, 'ADD', _maths(nt2, 'MULTIPLY', x, x), _maths(nt2, 'MULTIPLY', z, z)), 0.5)
        br = M._bruit(nt2, M._coord(nt2, (1, 1, 1)), 420, 3, 0.6, 0.6)
        v = _maths(nt2, 'ADD', _maths(nt2, 'DIVIDE', r, 0.027), _maths(nt2, 'MULTIPLY', _maths(nt2, 'SUBTRACT', br, 0.5), 0.35))
        col = M._rampe(nt2, v, ((0.0, (0.0, 0.0, 0.0)), (0.34, (0.0, 0.0, 0.0)), (0.40, (1.0, 0.75, 0.06)),
                                (0.66, (1.0, 0.33, 0.0)), (0.92, (0.30, 0.03, 0.0)), (1.0, (0.02, 0.004, 0.0))))
        nt2.links.new(col, b2.inputs['Base Color'])
        nt2.links.new(col, b2.inputs['Emission Color'])
        M._set(b2, Roughness=0.05, Emission_Strength=0.85, Coat_Weight=1.0, Coat_Roughness=0.0)
    boule(E, iris, 0.029, (0, 0, 0), 48, (1, 0.55, 1))
    boule(E, lum('reflet_oeil', (1.0, 0.95, 0.85), 2.5), 0.0042, (-0.008, -0.0165, 0.009), 12)
    plume = grenu('duvet', (0.055, 0.022, 0.010), 0.8, 0.5, 300, Sheen_Weight=0.8, Sheen_Tint=(1.0, 0.55, 0.2, 1))
    for s, cle in ((1, 'paup_h'), (-1, 'paup_b')):
        P = piece(E, cle)
        prof_ = [(0.0315 * math.sin(a), s * 0.0315 * math.cos(a)) for a in [math.radians(x) for x in range(0, 62, 6)]]
        O._tour(P, plume, [(max(1e-4, r), z) for r, z in prof_], 40, ech=(1, 0.66, 1), fond=False)
    lampe(R, oc + Vector((0, 0.005, 0.03)), 0.08, (1.0, 0.55, 0.15), 0.01)['piece'] = 'lueur'
    # la fêlure : un trait de lumière sur la coque
    traits = []
    base = [(0.05, 0.93), (0.13, 0.86), (0.07, 0.82), (0.17, 0.765), (0.10, 0.745), (AC + 0.12, 0.70)]
    autre = [(AC - 0.18, 0.505), (-0.24, 0.46), (-0.17, 0.41), (-0.33, 0.36), (-0.27, 0.30), (-0.36, 0.25)]
    branche = [(-0.24, 0.46), (-0.38, 0.47), (-0.45, 0.43), (-0.55, 0.44)]
    bord = [(AC + 0.44 * math.cos(q) * 0.98, WC + 0.115 * math.sin(q) * (0.98 + 0.06 * math.sin(11 * q)))
            for q in [TAU * i / 36 for i in range(37)]]
    F = piece(R, 'felure')
    H_ = piece(R, 'halo_volet')
    for nom_, ligne, par, ep in (('a', base, F, 0.0022), ('b', autre, F, 0.0022), ('c', branche, F, 0.0015),
                                 ('d', bord, H_, 0.0011)):
        pts = []
        for (a0, w0), (a1, w1) in zip(ligne, ligne[1:]):
            for k in range(6):
                u = k / 6
                pts.append(surf(a0 + (a1 - a0) * u + g.uniform(-0.012, 0.012), w0 + (w1 - w0) * u + g.uniform(-0.004, 0.004),
                                1.004))
        v, f = [], []
        O._tube_data(v, f, pts, [ep * 0.5, ep, ep * 0.2], 6, False)
        O._maille('felure_' + nom_, v, f, lum('felure', (1.0, 0.50, 0.07), 3.0), par)
    # le nid de rameaux dorés
    mats = [pbr('brin%d' % i, c, 0.35, 0.75) for i, c in enumerate(((0.55, 0.30, 0.06), (0.28, 0.13, 0.03), (0.80, 0.50, 0.12)))]
    for i in range(150):
        a0 = g.uniform(0, TAU)
        r0 = g.uniform(0.075, 0.135)
        z0 = g.uniform(0.006, 0.085) * (0.45 + 0.55 * (r0 - 0.06) / 0.08)
        pts = []
        for k in range(5):
            a = a0 + k * g.uniform(0.22, 0.42)
            rr = r0 + g.uniform(-0.014, 0.018)
            pts.append((rr * math.cos(a), rr * math.sin(a), max(0.004, z0 + g.uniform(-0.014, 0.018))))
        tube(R, mats[i % 3], pts, [0.0008, g.uniform(0.0022, 0.0042), 0.0006], 20, 6)
    for i in range(22):
        a = TAU * i / 22 + g.uniform(-0.12, 0.12)
        d = Vector((math.cos(a), math.sin(a), 0))
        tg = Vector((-d.y, d.x, 0))
        p0 = d * g.uniform(0.118, 0.14) + Vector((0, 0, g.uniform(0.02, 0.07)))
        dr = (d * g.uniform(0.3, 1) + tg * g.uniform(-1, 1) + Vector((0, 0, g.uniform(-0.2, 1.1)))).normalized()
        cote = dr.orthogonal().normalized()
        L = g.uniform(0.030, 0.048)

        def feuille(u, v, p0=p0, dr=dr, cote=cote, L=L):
            l = math.sin(math.pi * u) ** 0.8 * L * 0.28
            return p0 + dr * L * u + cote * (v * 2 - 1) * l + Vector((0, 0, abs(v - 0.5) * 0.008 * math.sin(math.pi * u)))
        nappe(R, mats[2], feuille, 10, 4, 'feuille_or')
        tube(R, mats[0], [p0, p0 + dr * L * 0.9], [0.0009, 0.0002], 4, 5)
    return R


def oeuf_action(R, n):
    p = parties(R)
    ouv = lambda t: lisse(0.36, 0.48, t) - lisse(0.80, 0.90, t)
    anime(p['volet'], 'rotation_euler', lambda t: (-1.75 * ouv(t) - 0.05 * bosse(0.2, 0.36, t) * math.sin(TAU * 12 * t), 0, 0), n)
    anime(p['felure'], 'scale', lambda t: (1, 1, 1), n)
    mat = bpy.data.materials['f_felure']
    luire(mat, lambda t: 0.9 + 3.2 * max(bosse(0.08, 0.20, t), bosse(0.20, 0.32, t), lisse(0.30, 0.38, t) - lisse(0.82, 0.96, t)), n)
    anime(p['halo_volet'], 'scale', lambda t: [1 if 0.30 < t < 0.37 else 0.001] * 3, n)
    base = p['oeil'].location.copy()
    anime(p['oeil'], 'location', lambda t: base + Vector((0.006 * (lisse(0.56, 0.60, t) - lisse(0.66, 0.70, t))
                                                          - 0.006 * (lisse(0.70, 0.73, t) - lisse(0.76, 0.80, t)), 0, 0)), n)
    clin = lambda t: max(bosse(0.515, 0.565, t), bosse(0.72, 0.77, t), 1 - lisse(0.42, 0.50, t), lisse(0.80, 0.86, t))
    anime(p['paup_h'], 'rotation_euler', lambda t: (1.05 * clin(t), 0, 0), n)
    anime(p['paup_b'], 'rotation_euler', lambda t: (-0.50 * clin(t), 0, 0), n)
    L = p['lueur']
    anime(L.data, 'energy', lambda t: 0.04 + 0.20 * ouv(t), n)


# ---------------------------------------------------------------- 18. le pantin à la lanterne

def _lanterne(L_, mats_or, flamme):
    O._anneau(L_, mats_or, 0.010, 0.003, 0.003, (0, 0, -0.012), (math.pi / 2, 0, 0), 24)
    O._tour(L_, mats_or, [(0.004, -0.022), (0.012, -0.026), (0.030, -0.040), (0.031, -0.046), (0.001, -0.046)], 24, angle=30)
    for i in range(6):
        a = TAU * (i + 0.5) / 6
        tube(L_, mats_or, [(0.027 * math.cos(a), 0.027 * math.sin(a), -0.046), (0.027 * math.cos(a), 0.027 * math.sin(a), -0.105)],
             0.0022, 2, 6)
    O._tour(L_, mats_or, [(0.001, -0.105), (0.031, -0.105), (0.034, -0.112), (0.020, -0.118), (0.001, -0.118)], 24, angle=30)
    O._tour(L_, verre_lisible('lanterne', (1.0, 0.94, 0.80), (1.0, 0.7, 0.3), 0.6, 0.6), [(0.025, -0.048), (0.025, -0.104)],
            6, fond=False, angle=20).visible_shadow = False
    F = piece(L_, 'flamme', (0, 0, -0.100))
    O._tour(F, flamme, [(0.001, 0), (0.008, 0.008), (0.009, 0.016), (0.005, 0.028), (0.001, 0.040)], 16)


def pantin(graine=18):
    g = random.Random(graine)
    R = O._racine('pantin')
    bois = bois_vrai('pantin', (0.22, 0.10, 0.035), (0.72, 0.45, 0.20), 'z', 6, 0.38, 0.25)
    croix = bois_vrai('croix', (0.020, 0.007, 0.002), (0.16, 0.058, 0.018), 'x', 8, 0.35, 0.5)
    rouge = grenu('drap_rouge', (0.30, 0.012, 0.010), 0.75, 0.5, 380, Sheen_Weight=0.5, Sheen_Tint=(1.0, 0.3, 0.2, 1))
    vert = grenu('drap_vert', (0.012, 0.085, 0.040), 0.75, 0.5, 380, Sheen_Weight=0.5, Sheen_Tint=(0.3, 0.9, 0.5, 1))
    cuir = pbr('soulier_p', (0.09, 0.025, 0.008), 0.3, Coat_Weight=0.6)
    noir = pbr('oeil_p', (0.005, 0.003, 0.002), 0.05, Coat_Weight=1.0)
    joue = pbr('joue', (0.65, 0.12, 0.08), 0.5)
    boucle = pbr('boucles', (0.24, 0.085, 0.018), 0.45, Coat_Weight=0.3)
    orr = or_()
    ZC = 0.56
    X = piece(R, 'croix', (0, 0, ZC))
    for dim in ((0.23, 0.030, 0.016), (0.030, 0.13, 0.015)):
        O._boite(X, croix, dim, (0, 0, 0), 0.005)
    for x, y in ((-0.105, 0), (0.105, 0), (0, -0.055), (0, 0.055), (0, 0)):
        boule(X, orr, 0.0075, (x, y, 0.009), 12, (1, 1, 0.5))
    # le pantin
    P = piece(R, 'pantin', (0, 0, 0.225))
    # pourpoint
    O._tour(P, rouge, [(0.001, -0.002), (0.052, 0.0), (0.040, 0.030), (0.033, 0.045), (0.043, 0.075), (0.044, 0.095),
                       (0.030, 0.110), (0.012, 0.114)], 40, ech=(1, 0.72, 1), module=lambda t, i: 1 + 0.07 * (i < 2) * math.sin(t * 10))
    O._anneau(P, cuir, 0.035, 0.012, 0.006, (0, 0, 0.044), seg=40).scale = (1, 0.72, 1)
    boule(P, orr, 0.0075, (0, -0.028, 0.044), 10, (1.2, 0.5, 1))
    for z in (0.062, 0.078, 0.094):
        boule(P, orr, 0.0042, (0, -0.032 - 0.0005, z), 8)
    for i in range(11):          # collerette à pointes
        a = TAU * i / 11 - math.pi / 2
        d = Vector((math.cos(a), math.sin(a) * 0.75, 0))
        tg = Vector((-math.sin(a), math.cos(a) * 0.75, 0))
        p0 = d * 0.014 + Vector((0, 0, 0.115))
        bout = d * 0.052 + Vector((0, 0, 0.084))
        O._maille('col', [p0 - tg * 0.010, p0 + tg * 0.010, d * 0.040 + tg * 0.012 + Vector((0, 0, 0.100)), bout,
                          d * 0.040 - tg * 0.012 + Vector((0, 0, 0.100))], [(0, 1, 2, 4), (4, 2, 3)], vert, P, recalc=False)
        boule(P, orr, 0.0032, bout, 8)
    for i in range(36):          # ourlet doré
        a = TAU * i / 36
        boule(P, orr, 0.0023, (0.053 * math.cos(a), 0.039 * math.sin(a), 0.001), 6)
    T = piece(P, 'tete', (0, 0, 0.118))
    tube(T, bois, [(0, 0, -0.006), (0, 0, 0.012)], 0.009, 2, 10)
    boule(T, bois, 0.040, (0, 0, 0.045), 40, (1, 0.95, 1.02))
    for s in (-1, 1):
        boule(T, pbr('blanc_oeil', (0.85, 0.82, 0.75), 0.15), 0.0088, (s * 0.015, -0.0335, 0.050), 16, (1, 0.6, 1.1))
        boule(T, noir, 0.0058, (s * 0.0145, -0.0385, 0.0495), 14, (1, 0.6, 1.1))
        boule(T, lum('reflet', (1, 1, 1), 2), 0.0015, (s * 0.0145 - 0.002, -0.0420, 0.0525), 8)
        boule(T, joue, 0.008, (s * 0.024, -0.0300, 0.034), 14, (1.1, 0.35, 0.8))
        tube(T, boucle, [(s * 0.007, -0.037, 0.064), (s * 0.016, -0.0375, 0.068), (s * 0.026, -0.033, 0.063)],
             [0.0006, 0.0018, 0.0006], 12, 6)
        boule(T, bois, 0.009, (s * 0.040, 0.002, 0.044), 14, (0.45, 0.8, 1.1))
    boule(T, bois, 0.0075, (0, -0.040, 0.037), 16)
    tube(T, noir, [(-0.014, -0.0355, 0.025), (0, -0.0385, 0.019), (0.014, -0.0355, 0.025)], [0.0006, 0.0017, 0.0006], 16, 6)
    for i in range(70):          # bouclettes sous le bonnet
        a = g.uniform(0.75, TAU - 0.75) - math.pi / 2
        z = g.uniform(0.046, 0.074)
        c = Vector((0.040 * math.cos(a), 0.038 * math.sin(a), z))
        tube(T, boucle, [c + Vector((0.006 * math.cos(q), 0.006 * math.sin(q) * 0.5, 0.006 * math.sin(q))) for q in
                         [k * 1.1 for k in range(6)]], 0.0021, 14, 5)
    chemin = O._catmull([Vector(v) for v in ((0, 0.002, 0.070), (-0.004, 0.006, 0.100), (-0.022, 0.006, 0.122),
                                             (-0.052, 0.002, 0.118), (-0.062, 0.0, 0.096))], 24)
    tube(T, rouge, chemin, [0.041, 0.030, 0.019, 0.011, 0.004], 24, 20)
    O._anneau(T, vert, 0.040, 0.012, 0.007, (0, 0.001, 0.072), seg=48)
    boule(T, orr, 0.010, chemin[-1] + Vector((0, 0, -0.008)), 16)
    tube(T, noir, [chemin[-1] + Vector((-0.007, -0.009, -0.009)), chemin[-1] + Vector((0.007, -0.009, -0.009))], 0.0012, 2, 5)
    # bras
    for s, cle in ((-1, 'g'), (1, 'd')):
        A = piece(P, 'bras_' + cle, (s * 0.040, 0, 0.098))
        boule(A, rouge, 0.017, (0, 0, 0), 20)
        tube(A, rouge, [(0, 0, 0), (s * 0.050, 0, -0.008)], [0.014, 0.011], 8, 14)
        B = piece(A, 'coude_' + cle, (s * 0.054, 0, -0.009))
        boule(B, bois, 0.010, (0, 0, 0), 16)
        tube(B, rouge, [(s * 0.004, 0, 0), (s * 0.038, 0, 0.002)], [0.011, 0.013], 8, 14)
        O._anneau(B, pbr('manchette', (0.85, 0.75, 0.55), 0.6), 0.012, 0.007, 0.006, (s * 0.040, 0, 0.002), (0, math.pi / 2, 0), 24)
        tube(B, bois, [(s * 0.040, 0, 0.002), (s * 0.056, 0, 0.004)], 0.0062, 2, 10)
        boule(B, bois, 0.0105, (s * 0.062, 0, 0.005), 16, (1.15, 0.8, 0.9))
        tube(B, bois, [(s * 0.060, -0.006, 0.010), (s * 0.067, -0.006, 0.018)], 0.0034, 2, 8)
        J = piece(P, 'hanche_' + cle, (s * 0.022, 0, 0.002))
        tube(J, vert, [(0, 0, -0.002), (s * 0.006, 0, -0.030), (s * 0.010, 0, -0.052)], [0.019, 0.027, 0.011], 16, 20)
        for k in range(6):
            a = TAU * k / 6
            tube(J, orr, [(0.019 * math.cos(a), 0.019 * math.sin(a), -0.006), (s * 0.006 + 0.0272 * math.cos(a), 0.0272 * math.sin(a), -0.030),
                          (s * 0.010 + 0.0115 * math.cos(a), 0.0115 * math.sin(a), -0.052)], 0.0008, 14, 4)
        K = piece(J, 'genou_' + cle, (s * 0.010, 0, -0.055))
        boule(K, bois, 0.0105, (0, 0, 0), 16)
        tube(K, rouge, [(0, 0, -0.008), (0, 0, -0.050)], [0.009, 0.007], 6, 12)
        tube(K, cuir, [(0, 0.004, -0.056), (0, -0.012, -0.062), (0, -0.030, -0.060), (0, -0.036, -0.052)],
             [0.011, 0.012, 0.008, 0.003], 24, 14, aplati=0.8)
        boule(K, orr, 0.0038, (0, -0.015, -0.0505), 8)
    LP = piece(R, 'lanterne')
    _lanterne(LP, M.metal('laiton', 0.25), lum('flamme_lant', (1.0, 0.52, 0.08), 6))
    lampe(LP, (0, -0.01, -0.075), 0.16, (1.0, 0.6, 0.2), 0.015)['piece'] = 'lueur_l'
    fil = pbr('ficelle', (0.52, 0.36, 0.17), 0.7, Emission_Color=(0.6, 0.4, 0.18, 1), Emission_Strength=0.12)
    S = piece(R, 'ficelles')
    for i in range(6):
        me = bpy.data.meshes.new('ficelle%d' % i)
        o = O._lier(bpy.data.objects.new('ficelle%d' % i, me))
        o.parent = S
    E = piece(R, 'lucioles')
    for i in range(26):
        o = grains(E, lum('luciole', (0.80, 1.0, 0.12), 3.2), 1, 0.0042, lambda g_, k: (0, 0, 0), g, 'lu%02d' % i)[0]
        o['k'] = i
    return R


def pantin_action(R, n):
    p = parties(R)
    bal = lambda t: math.sin(TAU * t)
    salut = lambda t: lisse(0.52, 0.62, t) - lisse(0.82, 0.92, t)
    anime(p['croix'], 'rotation_euler', lambda t: (0.05 * math.sin(TAU * 2 * t), 0.13 * bal(t), 0.12 * math.sin(TAU * t + 1)), n)
    anime(p['pantin'], 'location', lambda t: (0.035 * bal(t - 0.06), 0, 0.225 + 0.012 * math.sin(TAU * 4 * t)), n)
    anime(p['pantin'], 'rotation_euler', lambda t: (0.0, -0.08 * bal(t - 0.1), 0.18 * math.sin(TAU * t - 0.6)), n)
    anime(p['tete'], 'rotation_euler', lambda t: (0.22 * salut(t), 0.12 * bal(t) + 0.28 * salut(t), 0.12 * bal(t) * (1 - salut(t))), n)
    # bras droit tendu : il porte la lanterne, et la lève pour regarder
    anime(p['bras_d'], 'rotation_euler', lambda t: (0, 0.10 - 0.65 * salut(t) + 0.08 * math.sin(TAU * 2 * t), -0.25), n)
    anime(p['coude_d'], 'rotation_euler', lambda t: (0, -0.35 - 0.45 * salut(t), 0), n)
    anime(p['bras_g'], 'rotation_euler', lambda t: (0, -0.55 - 0.45 * math.sin(TAU * 2 * t), 0.2), n)
    anime(p['coude_g'], 'rotation_euler', lambda t: (0, 0.3 + 0.6 * math.sin(TAU * 2 * t - 0.8), 0), n)
    for s, c, ph in ((-1, 'g', 0), (1, 'd', math.pi)):
        pas = lambda t, ph=ph: math.sin(TAU * 2 * t + ph)
        anime(p['hanche_' + c], 'rotation_euler', lambda t, pas=pas: (-0.35 - 0.35 * pas(t), -s * (0.12 + 0.18 * max(0, pas(t))), 0), n)
        anime(p['genou_' + c], 'rotation_euler', lambda t, pas=pas: (0.55 + 0.4 * pas(t), 0, 0), n)
    mats_eteint = lambda t: 1 - 0.94 * (lisse(0.38, 0.42, t) - lisse(0.55, 0.60, t))
    luire(bpy.data.materials['f_flamme_lant'], lambda t: 6 * mats_eteint(t) * (1 + 0.15 * math.sin(TAU * 9 * t)), n)
    anime(p['lueur_l'].data, 'energy', lambda t: 0.16 * mats_eteint(t), n)
    ech = lambda o: o.matrix_world
    fil_mat = bpy.data.materials['f_ficelle']
    fils = list(p['ficelles'].children)
    main_d = Vector((0.064, 0, 0.002))

    def maj(t):
        bpy.context.view_layer.update()
        w = lambda cle, q: p[cle].matrix_world @ Vector(q)
        # la lanterne pend à la main, toujours d'aplomb
        m = w('coude_d', main_d)
        p['lanterne'].location = m
        p['lanterne'].rotation_euler = (0, 0.22 * math.sin(TAU * 2 * t + 0.7) + 0.12 * math.cos(TAU * t), 0)
        paires = ((w('croix', (-0.105, 0, 0)), w('coude_g', (-0.062, 0, 0.012))),
                  (w('croix', (0.105, 0, 0)), w('coude_d', (0.062, 0, 0.012))),
                  (w('croix', (-0.018, -0.04, 0)), w('tete', (-0.034, 0, 0.07))),
                  (w('croix', (0.018, -0.04, 0)), w('tete', (0.034, 0, 0.07))),
                  (w('croix', (-0.075, 0.0, 0)), w('genou_g', (-0.008, 0, 0))),
                  (w('croix', (0.075, 0.0, 0)), w('genou_d', (0.008, 0, 0))))
        for o, (a, b_) in zip(fils, paires):
            v, f = [], []
            O._tube_data(v, f, [a.lerp(b_, k / 6) for k in range(7)], 0.00085, 5, False)
            me = bpy.data.meshes.new(o.name)
            me.from_pydata([tuple(q) for q in v], [], f)
            me.materials.append(fil_mat)
            o.data = me
        for o in p['lucioles'].children:
            k = o['k']
            u = min(1, max(0, (t - 0.56 - (k % 7) * 0.008) / 0.40))
            a = k * 2.39996 + u * 5
            r = 0.035 + 0.12 * math.sin(math.pi * u * 0.8) * (0.3 + (k * 0.618) % 1)
            o.location = m + Vector((r * math.cos(a), r * math.sin(a), -0.07 + (0.02 + 0.30 * ((k * 0.381) % 1)) * u
                                     + 0.06 * math.sin(k * 4.7) * min(1, 3 * u)))
            s = math.sin(math.pi * u) ** 0.5 * (0.6 + 0.5 * math.sin(TAU * (6 * t + k * 0.3)) ** 2) if 0 < u < 1 else 0.001
            o.scale = (max(0.001, s),) * 3
    maj(0.0)
    return maj


# ---------------------------------------------------------------- 19. le petit train

def _voiture(parent, mats, wagon=True):
    """Voiture ou locomotive, longueur le long de +X, roues à z = 0."""
    vert, rouge, orr, noir, vitre = mats

    def roue(x, y, r):
        o = O._tour(parent, rouge, [(0.001, -0.002), (r * 0.72, -0.002), (r * 0.72, -0.004), (r, -0.004), (r, 0.003),
                                    (0.001, 0.003)], 20, (x, y, r), rot=(math.pi / 2, 0, 0), angle=30)
        boule(parent, orr, r * 0.28, (x, y * 1.22, r), 8)
    if wagon:
        O._boite(parent, vert, (0.066, 0.036, 0.032), (0, 0, 0.031), 0.003)
        O._boite(parent, orr, (0.068, 0.038, 0.0025), (0, 0, 0.018), 0.001)
        O._boite(parent, orr, (0.068, 0.038, 0.0025), (0, 0, 0.046), 0.001)
        O._boite(parent, noir, (0.056, 0.022, 0.006), (0, 0, 0.012), 0.001)
        for i in range(4):
            x = -0.022 + 0.0148 * i
            for s in (-1, 1):
                O._boite(parent, vitre, (0.0095, 0.002, 0.015), (x, s * 0.0182, 0.033), 0.0006)
        o = boule(parent, rouge, 0.03, (0, 0, 0.047), 32, (1.20, 0.72, 0.36))
        for x in (-0.022, 0.022):
            for s in (-1, 1):
                roue(x, s * 0.017, 0.0095)
    else:
        O._boite(parent, noir, (0.092, 0.030, 0.008), (0.004, 0, 0.017), 0.002)
        O._tour(parent, vert, [(0.001, -0.026), (0.0165, -0.026), (0.0165, 0.028), (0.001, 0.028)], 28, (0.012, 0, 0.037),
                rot=(0, math.pi / 2, 0), angle=30)
        for x in (-0.008, 0.012, 0.030):
            O._anneau(parent, orr, 0.0170, 0.003, 0.0022, (x, 0, 0.037), (0, math.pi / 2, 0), 28)
        boule(parent, noir, 0.0155, (0.039, 0, 0.037), 20, (0.45, 1, 1))
        boule(parent, lum('phare', (1.0, 0.62, 0.18), 5), 0.0065, (0.047, 0, 0.040), 14, (0.6, 1, 1))
        O._anneau(parent, orr, 0.007, 0.003, 0.002, (0.047, 0, 0.040), (0, math.pi / 2, 0), 20)
        O._tour(parent, noir, [(0.0055, 0.0), (0.0048, 0.012), (0.0095, 0.022), (0.0095, 0.026), (0.001, 0.026)], 20, (0.028, 0, 0.052))
        O._anneau(parent, orr, 0.0096, 0.003, 0.0015, (0.028, 0, 0.076), seg=20)
        boule(parent, orr, 0.0075, (0.003, 0, 0.053), 16, (1, 1, 1.15))
        O._boite(parent, vert, (0.028, 0.036, 0.042), (-0.031, 0, 0.042), 0.003)
        for s in (-1, 1):
            O._boite(parent, vitre, (0.015, 0.002, 0.016), (-0.031, s * 0.0182, 0.050), 0.0006)
        O._boite(parent, rouge, (0.038, 0.044, 0.005), (-0.031, 0, 0.066), 0.002)
        for i in range(7):        # chasse-pierres
            y = -0.015 + 0.005 * i
            tube(parent, rouge, [(0.049, y * 0.7, 0.019), (0.064, y * 1.1, 0.003)], 0.0016, 2, 6)
        for x, r in ((-0.031, 0.0135), (-0.005, 0.0135), (0.022, 0.009), (0.040, 0.009)):
            for s in (-1, 1):
                roue(x, s * 0.0185, r)
        for s in (-1, 1):
            tube(parent, orr, [(-0.031, s * 0.0235, 0.0135), (0.022, s * 0.0235, 0.012)], 0.0017, 2, 6)


def train(graine=19):
    from mathutils import noise
    g = random.Random(graine)
    R = O._racine('train')
    RT = 0.205                 # rayon de la voie
    A0, A1 = math.radians(42), math.radians(142)      # la portion sous la montagne (0 = +X, 90 = fond)
    mousse, nt_, b_ = M._nouvelle('f_mousse_roc')
    if nt_ is not None:
        c_ = M._coord(nt_)
        t_ = _maths(nt_, 'ADD', M._bruit(nt_, c_, 22, 5, 0.65, 0.5), _maths(nt_, 'MULTIPLY', _maths(nt_, 'SUBTRACT', M._bruit(nt_, c_, 160, 2), 0.5), 0.35))
        nt_.links.new(M._rampe(nt_, t_, ((0.34, (0.035, 0.024, 0.016)), (0.41, (0.14, 0.10, 0.07)), (0.46, (0.016, 0.050, 0.003)),
                                         (0.66, (0.080, 0.160, 0.008)))), b_.inputs['Base Color'])
        M._set(b_, Roughness=0.9, Sheen_Weight=0.2)
        M._relief(nt_, b_, M._bruit(nt_, c_, 110, 5, 0.7), 0.9, 0.006)
    roche = grenu('roche', (0.13, 0.11, 0.09), 0.8, 1.0, 60)
    pierre = grenu('pierre_t', (0.34, 0.27, 0.19), 0.75, 0.8, 90)
    terre = grenu('terre_t', (0.045, 0.025, 0.010), 0.9, 0.8, 100)
    O._tour(R, terre, [(0.001, -0.026), (0.238, -0.026), (0.252, -0.012), (0.246, 0.0), (0.225, 0.004), (0.001, 0.004)], 96,
            module=lambda t, i: 1 + 0.02 * noise.noise(Vector((math.cos(t) * 4, math.sin(t) * 4, i))))
    # voie
    bois = bois_vrai('traverse', (0.030, 0.010, 0.003), (0.20, 0.085, 0.028), 'y', 7, 0.5, 0.5, False)
    rail = pbr('rail', (0.72, 0.68, 0.62), 0.22, 1.0)
    for i in range(72):
        a = TAU * i / 72
        O._boite(R, bois, (0.052, 0.0095, 0.006), (RT * math.cos(a), RT * math.sin(a), 0.007), 0.0015, rot=(0, 0, a))
    for d in (-0.0175, 0.0175):
        O._anneau(R, rail, RT + d, 0.005, 0.0036, (0, 0, 0.0125), seg=192)
    ZR = 0.015
    # la montagne : talus intérieur, talus extérieur, voûte
    W_, HT = 0.034, 0.090

    def dans(a):
        return lisse(A0 - 0.20, A0, a) * (1 - lisse(A1, A1 + 0.20, a))

    def relief(x, y):
        p = Vector((x, y, 0))
        return noise.fractal(p * 16 + Vector((2, 5, 1)), 0.7, 2.1, 5) * 0.028

    def crete(a):
        u = min(1, max(0, (a - A0) / (A1 - A0)))
        return 0.135 + 0.080 * math.sin(math.pi * u) ** 1.2 + 0.025 * math.sin(a * 5.3)

    def haut(a, r):
        """Hauteur de la montagne au point polaire (a dans [A0, A1])."""
        x, y = r * math.cos(a), r * math.sin(a)
        bords = lisse(A0 - 0.01, A0 + 0.16, a) * (1 - lisse(A1 - 0.16, A1 + 0.01, a))
        d = r - (RT - 0.045)
        prof = math.exp(-(d / 0.085) ** 2)
        h = crete(a) * prof * (0.62 + 0.38 * bords) + relief(x, y) * 1.3
        if abs(r - RT) < W_ + 0.02:
            h = max(h, HT + 0.022 + relief(x, y) * 0.4)
        h += abs(noise.noise(Vector((x * 34, y * 34, 3.0)))) * 0.034 * prof
        bord = max(0, (r - 0.235) / 0.03)
        return max(0.004, h * (1 - min(1, bord)) * lisse(0.015, 0.085, r))

    def terrain(r0, r1, nr, a0, a1, na, nom):
        v, f = [], []
        for i in range(na + 1):
            a = a0 + (a1 - a0) * i / na
            for j in range(nr + 1):
                r = r0 + (r1 - r0) * j / nr
                v.append((r * math.cos(a), r * math.sin(a), haut(a, r)))
        for i in range(na):
            for j in range(nr):
                k = i * (nr + 1) + j
                f.append((k, k + 1, k + nr + 2, k + nr + 1))
        O._maille(nom, v, f, mousse, R, angle=60, recalc=False)
        return v
    sommets = []
    sommets += terrain(0.015, RT - W_, 32, A0, A1, 60, 'mont_int')
    sommets += terrain(RT - W_, RT + W_, 10, A0, A1, 60, 'voute')
    sommets += terrain(RT + W_, 0.255, 12, A0, A1, 60, 'mont_ext')
    for a, sens in ((A0, 1), (A1, -1)):       # façades : le rocher autour de l'arche
        for r0, r1 in ((0.015, RT - W_), (RT + W_, 0.255), (RT - W_, RT + W_)):
            v, f = [], []
            nr = 16
            for j in range(nr + 1):
                r = r0 + (r1 - r0) * j / nr
                bas = 0.004
                if abs(r0 - (RT - W_)) < 1e-6:
                    u = (r - RT) / W_
                    bas = ZR + 0.046 + 0.030 * math.sqrt(max(0, 1 - u * u))
                v += [(r * math.cos(a), r * math.sin(a), bas), (r * math.cos(a), r * math.sin(a), max(bas, haut(a, r)))]
            for j in range(nr):
                k = j * 2
                f.append((k, k + 2, k + 3, k + 1))
            O._maille('facade', v, f, roche, R, lisse=False, recalc=False)
        # l'arche de pierres
        d = Vector((math.cos(a), math.sin(a), 0))
        tg = Vector((-d.y, d.x, 0)) * (-sens)
        centre = d * RT + Vector((0, 0, ZR + 0.046)) + tg * 0.004
        blocs = [centre + d * (W_ + 0.007) * math.cos(q) + Vector((0, 0, (0.037) * math.sin(q)))
                 for q in [math.pi * k / 10 for k in range(11)]]
        for s in (1, -1):
            blocs += [d * (RT + s * (W_ + 0.007)) + tg * 0.004 + Vector((0, 0, ZR + k * 0.0165)) for k in range(3)]
        for c in blocs:
            o = O._boite(R, pierre, (0.017, 0.019, 0.0165), (0, 0, 0), 0.003)
            o.location = c
            o.rotation_euler = (g.uniform(-0.1, 0.1), g.uniform(-0.1, 0.1), a + g.uniform(-0.1, 0.1))
    # parois du tunnel
    for s in (1, -1):
        v, f = [], []
        na = 60
        for i in range(na + 1):
            a = A0 + (A1 - A0) * i / na
            for q in range(9):
                u = q / 8
                ang = u * math.pi / 2
                rr = RT + s * W_ * math.cos(ang) if q > 0 else RT + s * W_
                z = ZR - 0.01 + (0.056 if q > 0 else 0) + 0.030 * math.sin(ang)
                v.append((rr * math.cos(a), rr * math.sin(a), z))
        for i in range(na):
            for q in range(8):
                k = i * 9 + q
                f.append((k, k + 1, k + 10, k + 9))
        O._maille('paroi', v, f, pierre, R, recalc=False)
    for a in (A0 + 0.35, (A0 + A1) / 2, A1 - 0.35):
        lampe(R, (RT * math.cos(a), RT * math.sin(a), 0.07), 0.035, (1.0, 0.5, 0.12), 0.008)
        boule(R, lum('lampe_tunnel', (1.0, 0.55, 0.12), 5), 0.004, ((RT + 0.028) * math.cos(a), (RT + 0.028) * math.sin(a), 0.062), 10)
    # touffes de mousse, cailloux, sapins
    touffe = bpy.data.meshes.new('touffe')
    v, f = [], []
    for i in range(7):
        a = TAU * i / 7
        k = len(v)
        d = Vector((math.cos(a), math.sin(a), 0))
        v += [d * 0.0016 + Vector((0, 0, -0.001)), Vector((-d.y, d.x, 0)) * 0.0016, d * 0.005 + Vector((0, 0, 0.0055 + 0.002 * (i % 3)))]
        f.append((k, k + 1, k + 2))
    touffe.from_pydata([tuple(q) for q in v], [], f)
    touffe.materials.append(pbr('brin_mousse', (0.060, 0.125, 0.010), 0.8))

    def pose_touffe(q, e):
        o = O._lier(bpy.data.objects.new('t', touffe))
        o.location = q
        o.scale = (e, e, e)
        o.rotation_euler = (0, 0, g.uniform(0, TAU))
        o.parent = R
    for i in range(1100):
        q = Vector(g.choice(sommets))
        if q.z > 0.02:
            pose_touffe(q + Vector((g.uniform(-.004, .004), g.uniform(-.004, .004), -0.001)), g.uniform(0.6, 1.5))
    nb = 0
    while nb < 700:
        a, r = g.uniform(0, TAU), math.sqrt(g.random()) * 0.24
        if abs(r - RT) > 0.036:
            pose_touffe((r * math.cos(a), r * math.sin(a), 0.004), g.uniform(0.6, 1.3))
            nb += 1
    for i in range(70):
        q = Vector(g.choice(sommets))
        if q.z > 0.04:
            o = boule(R, roche, g.uniform(0.007, 0.022), q, 8, (1.2, 1, 0.75))
            o.data.transform(Matrix.Diagonal((g.uniform(0.7, 1.4), g.uniform(0.7, 1.4), g.uniform(0.7, 1.3), 1)))
            o.data.shade_flat()
            o.rotation_euler = (g.uniform(-.5, .5), g.uniform(-.5, .5), g.uniform(0, 6))
    sapin = grenu('sapin', (0.012, 0.085, 0.028), 0.85, 0.8, 250)
    for x, y, h in ((-0.115, 0.0, 0.065), (-0.088, -0.028, 0.045), (0.105, -0.02, 0.055), (-0.015, 0.015, 0.075), (0.03, -0.01, 0.05)):
        tube(R, terre, [(x, y, 0), (x, y, h * 0.3)], 0.0035, 2, 8)
        for k in range(4):
            z = h * (0.22 + 0.2 * k)
            rr = h * 0.27 * (1 - k * 0.19)
            O._tour(R, sapin, [(0.001, z), (rr, z), (rr * 0.35, z + h * 0.16), (0.001, z + h * 0.3)], 20, (x, y, 0),
                    module=lambda t, i: 1 + 0.16 * math.sin(t * 9) * (i == 1), angle=35)
    # le train
    mats = (pbr('train_vert', (0.012, 0.16, 0.075), 0.22, 0.3, Coat_Weight=0.8),
            pbr('train_rouge', (0.48, 0.016, 0.010), 0.22, 0.2, Coat_Weight=0.8), or_(),
            pbr('train_noir', (0.012, 0.011, 0.012), 0.3, 0.6),
            lum('vitre_t', (1.0, 0.45, 0.05), 1.15))
    for i, cle in enumerate(('loco', 'w1', 'w2', 'w3')):
        V_ = piece(R, cle)
        corps = pivot(V_, (0, 0, 0))
        corps.scale = (1.30, 1.30, 1.30)
        _voiture(corps, mats, i > 0)
        if i == 3:      # le wagon en plus : une cargaison d'or
            for k in range(22):
                boule(corps, or_(), 0.0062, (g.uniform(-0.024, 0.024), g.uniform(-0.012, 0.012), 0.058 + g.uniform(0, 0.008)), 10)
    F = piece(R, 'fumee')
    fm = pbr('vapeur', (0.85, 0.83, 0.80), 1.0, Alpha=0.045, Emission_Color=(0.8, 0.74, 0.68, 1), Emission_Strength=0.45,
             Specular_IOR_Level=0.0)
    for i in range(12):
        B = pivot(F, (0, 0, 0))
        for k in range(6):
            boule(B, fm, g.uniform(0.006, 0.011), (g.uniform(-.008, .008), g.uniform(-.008, .008), g.uniform(-.006, .006)), 14)
        B['k'] = i
    return R


def train_action(R, n):
    p = parties(R)
    RT, ZR = 0.205, 0.015
    A0, A1 = math.radians(42), math.radians(142)
    # deux tours par boucle, dans le sens direct : devant (270°), à droite, sous la montagne, à gauche
    ang = lambda t: math.radians(292) + TAU * 2 * t
    ecart = 0.088 * 1.18 / RT
    for i, cle in enumerate(('loco', 'w1', 'w2', 'w3')):
        a_ = lambda t, i=i: ang(t) - i * ecart - (0.012 / RT if i else 0)
        anime(p[cle], 'location', lambda t, a_=a_: (RT * math.cos(a_(t)), RT * math.sin(a_(t)), ZR), n)
        anime(p[cle], 'rotation_euler', lambda t, a_=a_: (0, 0, a_(t) + math.pi / 2), n)
    # le troisième wagon n'existe qu'au second tour : il apparaît sous la montagne
    mil = lambda k: ((A0 + A1) / 2 + TAU * k - math.radians(292) + 3 * ecart) / (TAU * 2)
    t_on = mil(1) % 1
    anime(p['w3'], 'scale', lambda t: [1 if (t - t_on) % 1 < 0.5 else 0.001] * 3, n)

    def maj(t):
        for B in p['fumee'].children:
            k = B['k']
            age = ((t * 24 - k) % 12) / 12
            t0 = t - age * 12 / 24
            a = ang(t0) + 0.032 / RT
            cache = A0 - 0.05 < (a % TAU) < A1 + 0.05
            B.location = ((RT - 0.02 * age) * math.cos(a), (RT - 0.02 * age) * math.sin(a),
                          ZR + 0.092 + 0.105 * age)
            s = 0.001 if cache else (0.45 + 1.6 * age) * (1 - age ** 3)
            B.scale = (s, s, s)
    maj(0.0)
    return maj


# ---------------------------------------------------------------- 20. la boussole muette

def boussole_muette(graine=20):
    R = O._racine('boussole_muette')
    lt, vo, orr = M.metal('laiton', 0.22), M.metal('vieilor', 0.26), or_()
    O._tour(R, vo, [(0.001, 0), (0.112, 0), (0.126, 0.010), (0.128, 0.030), (0.122, 0.040), (0.126, 0.046),
                    (0.120, 0.053), (0.111, 0.052), (0.108, 0.040), (0.001, 0.040)], 96, angle=30)
    for i in range(30):
        a = TAU * i / 30
        pts = [(0.1285 * math.cos(a + 0.18 * k / 10), 0.1285 * math.sin(a + 0.18 * k / 10),
                0.020 + 0.008 * math.sin(math.pi * k / 5)) for k in range(11)]
        tube(R, orr, pts, [0.0004, 0.0017, 0.0004], 16, 5)
        boule(R, orr, 0.0028, (0.128 * math.cos(a), 0.128 * math.sin(a), 0.037), 8)
    # cadran peint
    cad = tex_mat('cadran', tex_de('boussole-muette', 'cadran.webp'), 0.35, emit=0.03, Coat_Weight=0.3)
    nb, ra = 96, 0.109
    me = bpy.data.meshes.new('cadran')
    me.from_pydata([(ra * math.cos(TAU * i / nb), ra * math.sin(TAU * i / nb), 0) for i in range(nb)], [], [tuple(range(nb))])
    uv = me.uv_layers.new()
    for i in range(nb):
        uv.data[i].uv = (0.5 + 0.497 * math.cos(TAU * i / nb), 0.5 + 0.497 * math.sin(TAU * i / nb))
    me.materials.append(cad)
    d = O._lier(bpy.data.objects.new('cadran', me))
    d.parent = R
    d.location = (0, 0, 0.0415)
    O._anneau(R, orr, 0.109, 0.005, 0.005, (0, 0, 0.043), seg=96)
    # anneau de suspension
    boule(R, lt, 0.015, (0, -0.138, 0.025), 20)
    o = O._anneau(R, lt, 0.027, 0.008, 0.008, (0, -0.172, 0.014), seg=48)
    # couvercle ciselé, dressé derrière
    V_ = piece(R, 'couvercle', (0, 0.128, 0.050))
    C = pivot(V_, (0, 0, 0))
    O._tour(C, vo, [(0.001, 0.010), (0.06, 0.012), (0.106, 0.008), (0.113, 0.000), (0.126, -0.002), (0.128, 0.006),
                    (0.118, 0.022), (0.070, 0.032), (0.001, 0.035)], 96, (0, -0.128, 0), angle=35)
    for rr in (0.105, 0.094):
        O._anneau(C, orr, rr, 0.003, 0.0026, (0, -0.128, 0.0085), seg=96)
    c0 = Vector((0, -0.128, 0.0092))
    for i in range(8):          # rinceaux du dedans
        a = TAU * i / 8
        q = Matrix.Rotation(a, 3, 'Z')
        for s in (1, -1):
            for ech_, dec in ((1.0, 0.0), (0.6, 0.030)):
                pts = []
                for k in range(22):
                    u = k / 21
                    th = s * (u * 4.4)
                    rr = 0.022 * ech_ * (1 - 0.75 * u)
                    pts.append(c0 + q @ Vector((0.030 + dec + 0.030 * min(1, u * 1.6) * ech_ - rr * math.sin(abs(th)) * 0.3,
                                                s * (0.004 + rr * (1 - math.cos(th)) * 0.62), 0)))
                tube(C, orr, pts, [0.0019 * ech_, 0.0005], 30, 5)
        boule(C, orr, 0.0042, c0 + q @ Vector((0.085, 0, 0)), 10, (1, 1, 0.5))
    boule(C, orr, 0.011, c0, 20, (1, 1, 0.4))
    tube(R, lt, [(-0.028, 0.128, 0.050), (0.028, 0.128, 0.050)], 0.008, 2, 16)
    for x in (-0.018, 0.0, 0.018):
        O._anneau(R, orr, 0.0085, 0.004, 0.002, (x, 0.128, 0.050), (0, math.pi / 2, 0), 24)
    # le mercure
    merc = pbr('mercure', (0.80, 0.83, 0.88), 0.035, 1.0)
    me = bpy.data.meshes.new('goutte')
    o = O._lier(bpy.data.objects.new('goutte', me))
    o.parent = R
    o['piece'] = 'goutte'
    S = piece(R, 'gouttelettes')
    for i in range(9):
        boule(S, merc, 0.010, (0, 0, 0), 24, (1, 1, 0.62))['k'] = i
    E = piece(R, 'fiole_fantome')     # la petite fiole de lumière que dessinent les gouttes
    verte = lum('labo_vert', (0.06, 1.0, 0.20), 2.0)
    forme = [(-0.007, 0.052), (-0.007, 0.030), (-0.027, -0.004), (-0.022, -0.012), (0.022, -0.012), (0.027, -0.004),
             (0.007, 0.030), (0.007, 0.052)]
    tube(E, verte, [(x, 0, z) for x, z in forme], 0.0022, 64, 6)
    tube(E, verte, [(-0.011, 0, 0.053), (0.011, 0, 0.053)], 0.0022, 2, 6)
    tube(E, verte, [(-0.018, 0, 0.005), (-0.006, 0, 0.008), (0.006, 0, 0.003), (0.018, 0, 0.006)], 0.0016, 12, 5)
    for x, z, r_ in ((-0.006, -0.002, 0.0035), (0.008, -0.004, 0.0026), (0.001, 0.018, 0.0030), (-0.002, 0.066, 0.0040)):
        boule(E, verte, r_, (x, 0, z), 10)
    lampe(R, (0.08, -0.04, 0.12), 0.12, (0.4, 1.0, 0.45), 0.02)['piece'] = 'labo'
    return R


def boussole_muette_action(R, n):
    p = parties(R)
    anime(p['couvercle'], 'rotation_euler', lambda t: (math.radians(-128) + 0.02 * math.sin(TAU * t), 0, 0), n)
    go = p['goutte']
    merc = bpy.data.materials['f_mercure']
    CAP = math.radians(22)          # le laboratoire est par là : à droite, un peu au fond
    z0 = 0.0415
    part = lambda t: lisse(0.08, 0.30, t) - lisse(0.80, 0.95, t)
    fleche = lambda t: lisse(0.30, 0.44, t) - lisse(0.72, 0.84, t)
    gouttes = lambda t: lisse(0.44, 0.56, t) - lisse(0.70, 0.80, t)

    def centre(t):
        errance = (bosse(0.0, 0.22, t) * 1.1 - bosse(0.16, 0.30, t) * 0.5) if t < 0.3 else 0
        a = CAP + errance
        r = 0.052 * part(t)
        return Vector((r * math.cos(a), r * math.sin(a), 0)), a

    def forme(t):
        c, a = centre(t)
        k = fleche(t)
        vit = bosse(0.08, 0.30, t) + bosse(0.80, 0.95, t)
        R0 = 0.041 * (1 - 0.14 * gouttes(t))
        v, f = [], []
        nu, nv = 64, 16
        for j in range(nv + 1):
            ph = math.pi / 2 * j / nv
            for i in range(nu):
                th = TAU * i / nu
                dth = math.atan2(math.sin(th - a), math.cos(th - a))
                pointe = math.exp(-(dth / 0.30) ** 2)
                aile = math.exp(-((abs(dth) - 2.45) / 0.30) ** 2)
                r = R0 * (1 + k * (1.35 * pointe + 0.28 * aile - 0.28) + 0.25 * vit * math.cos(dth) ** 2
                          + 0.035 * math.sin(3 * th + TAU * 7 * t) * (1 - k))
                h = R0 * 0.56 * (1 - 0.72 * k * pointe * math.cos(ph) ** 2) * (1 + 0.06 * math.sin(TAU * 6 * t))
                rr = r * math.cos(ph) ** 0.8
                v.append((c.x + rr * math.cos(th), c.y + rr * math.sin(th), z0 + h * math.sin(ph) ** 0.9))
        for j in range(nv):
            for i in range(nu):
                x, y = j * nu + i, j * nu + (i + 1) % nu
                f.append((x, y, y + nu, x + nu))
        me = bpy.data.meshes.new('goutte')
        me.from_pydata(v, [], f)
        me.shade_smooth()
        me.materials.append(merc)
        go.data = me

    def maj(t):
        forme(t)
        c, a = centre(t)
        s = gouttes(t)
        for o in p['gouttelettes'].children:
            k = o['k']
            if k < 6:       # elles filent dans la direction indiquée
                u = (k + 1) / 6
                d = 0.045 + 0.075 * u
                q = c + Vector((math.cos(a), math.sin(a), 0)) * d * s
                q.z = z0 + 0.004 + 0.05 * math.sin(math.pi * u) * bosse(0.44, 0.80, t)
                e = s * (0.62 - 0.38 * u)
            else:
                w = TAU * (2 * t + k / 3)
                q = c + Vector((math.cos(w), math.sin(w), 0)) * (0.02 + 0.045 * s)
                q.z = z0 + 0.004
                e = s * 0.35
            o.location = q
            o.scale = (max(0.001, e), max(0.001, e), max(0.001, e * 0.62))
        f_ = lisse(0.48, 0.60, t) - lisse(0.74, 0.84, t)
        E = p['fiole_fantome']
        E.location = (0.095, 0.035, 0.085 + 0.035 * f_ + 0.006 * math.sin(TAU * 4 * t))
        E.scale = (max(0.001, 1.5 * f_),) * 3
        p['labo'].data.energy = 0.001 + 0.10 * f_
    maj(0.6)
    return maj


# ---------------------------------------------------------------- 21. les plumes de paon

def plumes_paon(graine=21):
    g = random.Random(graine)
    bpy.context.scene.cycles.transparent_max_bounces = 40
    R = O._racine('plumes_paon')
    email = tex_mat('email_vase', tex_de('plumes-paon', 'email.webp'), 0.14, emit=0.14, repete=True, Coat_Weight=0.9)
    prof = [(0.046, 0.022), (0.050, 0.030), (0.082, 0.052), (0.100, 0.085), (0.102, 0.108), (0.090, 0.138),
            (0.062, 0.162), (0.043, 0.176), (0.042, 0.190), (0.052, 0.200)]
    pts = O._catmull([Vector((r, z, 0)) for r, z in prof], 60)
    grille_uv(R, email, lambda u, v: (pts[int(v * 59)].x * math.sin(TAU * u), -pts[int(v * 59)].x * math.cos(TAU * u),
                                      pts[int(v * 59)].y), 96, 59,
              lambda u, v: (u * 2, 0.04 + 0.92 * v), 'vase')
    lt, orr = M.metal('vieilor', 0.22), or_()
    O._tour(R, lt, [(0.001, 0), (0.060, 0), (0.063, 0.008), (0.050, 0.016), (0.048, 0.024), (0.001, 0.024)], 64, angle=30)
    for rr, z in ((0.0525, 0.200), (0.0455, 0.180), (0.0495, 0.031)):
        O._anneau(R, orr, rr, 0.006, 0.006, (0, 0, z), seg=72)
    for i in range(28):
        a = TAU * i / 28
        boule(R, orr, 0.0035, (0.063 * math.cos(a), 0.063 * math.sin(a), 0.008), 8)
    m = tex_mat('plume', tex_de('plumes-paon', 'plume.webp'), 0.32, metal=0.30, emit=0.34, alpha_lum=True)
    tige = pbr('tige_plume', (0.55, 0.36, 0.08), 0.35, 0.5)
    F = piece(R, 'plumes')
    places = [(-70, -0.020, 0.235), (-48, 0.014, 0.285), (-24, -0.014, 0.300), (0, 0.020, 0.325), (23, -0.016, 0.300),
              (47, 0.012, 0.290), (71, -0.022, 0.235), (-11, -0.036, 0.235), (13, -0.040, 0.215), (36, 0.030, 0.240),
              (-36, 0.032, 0.240)]
    for i, (ang, prof_y, L) in enumerate(places):
        P = pivot(F, (0.008 * math.sin(math.radians(ang)), prof_y * 0.3, 0.175))
        a = math.radians(ang)
        larg = L * 0.70

        def surf(u, v, L=L, larg=larg, a=a, py=prof_y):
            x = (u - 0.5) * larg
            courbe = math.sin(a) * 0.055 * v * v
            return (x + courbe, py * v - 0.030 * v ** 3 + 0.020 * math.sin(math.pi * u) * v - 0.018 * (2 * u - 1) ** 2 * v,
                    v * L - abs(math.sin(a)) * 0.030 * v * v)
        grille_uv(P, m, surf, 14, 22, None, 'plume')
        tube(P, tige, [surf(0.5, k / 8) for k in range(8)], [0.0026, 0.0009], 20, 6)
        P['a'], P['k'], P['L'] = a, i, L
    E = piece(R, 'poussiere_paon')
    mats = [lum('pp_v', (0.10, 1.0, 0.35), 2.6), lum('pp_b', (0.05, 0.35, 1.0), 3.0), or_etincelle(2.6)]
    for i in range(60):
        o = grains(E, mats[i % 3], 1, 0.0030, lambda g_, k: (0, 0, 0), g, 'pp%02d' % i)[0]
        o['k'], o['hors_cadre'] = i, True
    return R


def plumes_paon_action(R, n):
    p = parties(R)
    env = lambda t: lisse(0.18, 0.46, t) - lisse(0.66, 0.90, t)
    for P in p['plumes'].children:
        a, k, L = P['a'], P['k'], P['L']
        base = P.location.copy()
        retard = (k % 5) * 0.016
        e = lambda t, retard=retard: env(min(1, max(0, t - retard)))
        anime(P, 'location', lambda t, e=e, a=a, base=base, k=k: base + Vector((
            math.sin(a) * 0.095 * e(t), -0.015 * math.sin(a * 3) * e(t), (0.080 + 0.040 * math.cos(a)) * e(t)
            + 0.008 * math.sin(TAU * 4 * t + k) * e(t))), n)
        anime(P, 'rotation_euler', lambda t, e=e, a=a, k=k: (0, a * (1 + 0.32 * e(t)) + 0.04 * math.sin(TAU * t + k),
                                                              0.35 * math.sin(TAU * 2 * t + k) * e(t)), n)
    for o in p['poussiere_paon'].children:
        k = o['k']

        def pos(t, k=k):
            a = TAU * t + k * 2.39996
            r = 0.05 + 0.15 * ((k * 0.618) % 1)
            return (r * math.cos(a), r * math.sin(a) * 0.5, 0.20 + 0.27 * ((k * 0.381 + t) % 1))
        anime(o, 'location', pos, n)
        anime(o, 'scale', lambda t, k=k: [max(0.001, env(t) * (0.5 + 0.8 * math.sin(TAU * 5 * t + k) ** 2))] * 3, n)
    anime_val(force_de(bpy.data.materials['f_pp_v']), lambda t: 2.6, n)
    # la surprise : les yeux des plumes s'allument ensemble
    m = bpy.data.materials['f_t_plume']
    anime_val(force_de(m), lambda t: 0.34 + 0.75 * bosse(0.46, 0.66, t), n)


# ---------------------------------------------------------------- 22. le cube aux triangles

def cube(graine=22):
    R = O._racine('cube')
    peint = {}
    for nom, c in (('r', (0.38, 0.012, 0.012)), ('b', (0.010, 0.045, 0.22)), ('v', (0.008, 0.115, 0.050)),
                   ('j', (0.72, 0.34, 0.012))):
        peint[nom] = grenu('cube_' + nom, c, 0.28, 0.25, 55, Coat_Weight=0.7, Coat_Roughness=0.1)
    envers = M.bois('miel')
    filet = M.metal('laiton', 0.22)
    orr = or_()
    C = piece(R, 'cube', (0, 0, 0.215))
    d = 0.085
    ep = 0.012
    faces = [((0, -1, 0), (1, 0, 0), (0, 0, 1), 'rvbj'), ((1, 0, 0), (0, 1, 0), (0, 0, 1), 'vjrb'),
             ((0, 1, 0), (-1, 0, 0), (0, 0, 1), 'bjvr'), ((-1, 0, 0), (0, -1, 0), (0, 0, 1), 'jrbv'),
             ((0, 0, 1), (1, 0, 0), (0, 1, 0), 'vrjb'), ((0, 0, -1), (1, 0, 0), (0, -1, 0), 'rbvj')]
    for fi, (N_, U, W, cols) in enumerate(faces):
        N_, U, W = Vector(N_), Vector(U), Vector(W)
        coins = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
        for k in range(4):
            a = N_ * d + U * coins[k][0] * d + W * coins[k][1] * d
            b_ = N_ * d + U * coins[(k + 1) % 4][0] * d + W * coins[(k + 1) % 4][1] * d
            c = N_ * d
            milieu = (a + b_) / 2
            P = pivot(C, milieu)
            P['piece'] = 'p%02d' % (fi * 4 + k)
            axe = (b_ - a).normalized()
            P['ax'], P['ay'], P['az'], P['f'], P['k'] = axe.x, axe.y, axe.z, fi, k
            A, B_, Cc = a - milieu, b_ - milieu, c - milieu
            dedans = [A * 0.93 - N_ * ep, B_ * 0.93 - N_ * ep, Cc - N_ * ep]
            v = [A, B_, Cc] + dedans
            O._maille('tri', v, [(0, 1, 2)], peint[cols[k]], P, lisse=False, recalc=False)
            O._maille('envers', v, [(5, 4, 3)], peint[cols[(k + 2) % 4]], P, lisse=False, recalc=False)
            O._maille('chant', v, [(0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)], envers, P, lisse=False, recalc=False)
            for q0, q1 in ((dedans[0], dedans[1]), (dedans[1], dedans[2]), (dedans[2], dedans[0])):
                tube(P, filet, [q0, q1], 0.0022, 2, 6)
            for q0, q1 in ((A, B_), (B_, Cc), (Cc, A)):
                tube(P, filet, [q0, q1], 0.0033, 2, 8)
            boule(P, orr, 0.0055, A, 10)
            g_ = (A + B_ + Cc) / 3
            boule(P, orr, 0.0048, g_ + N_ * 0.002, 12, (1 - abs(N_.x) * 0.6, 1 - abs(N_.y) * 0.6, 1 - abs(N_.z) * 0.6))
    # le coeur : une étoile d'or
    S = piece(C, 'coeur')
    gemme = pbr('gemme', (1.0, 0.66, 0.15), 0.05, 0.6, Emission_Color=(1.0, 0.30, 0.0, 1), Emission_Strength=0.45)
    for axe in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)):
        a = Vector(axe)
        u = a.orthogonal().normalized()
        w = a.cross(u)
        v = [a * 0.075, u * 0.018, w * 0.018, -u * 0.018, -w * 0.018]
        O._maille('branche', v, [(0, 1, 2), (0, 2, 3), (0, 3, 4), (0, 4, 1)], gemme, S, lisse=False)
    boule(S, gemme, 0.022, (0, 0, 0), 8)
    lampe(C, (0, 0, 0), 0.5, (1.0, 0.65, 0.2), 0.02)['piece'] = 'feu'
    E = piece(C, 'etin')
    g = random.Random(graine)
    for i in range(40):
        o = grains(E, or_etincelle(), 1, 0.0034, lambda g_, k: (0, 0, 0), g, 'cu%02d' % i)[0]
        dv = Vector((g.gauss(0, 1), g.gauss(0, 1), g.gauss(0, 1))).normalized()
        o['hors_cadre'] = True
        o['x'], o['y'], o['z'] = dv.x, dv.y, dv.z
    return R


def cube_action(R, n):
    p = parties(R)
    ouv = lambda t: lisse(0.16, 0.46, t) - lisse(0.70, 0.94, t)
    anime(p['cube'], 'location', lambda t: (0, 0, 0.215 + 0.012 * math.sin(TAU * t) + 0.03 * ouv(t)), n)
    anime(p['cube'], 'rotation_euler', lambda t: (0.0, 0.0, 0.62 + TAU / 4 * lisse(0.0, 1.0, t) * 0 + TAU * lisse(0.2, 0.9, t)), n)
    for i in range(24):
        P = p['p%02d' % i]
        axe = Vector((P['ax'], P['ay'], P['az']))
        k, fi = P['k'], P['f']
        o_ = lambda t, k=k, fi=fi: ouv(min(1, max(0, t - 0.012 * ((k + fi) % 4))))
        P.rotation_mode = 'AXIS_ANGLE'
        # chaque triangle bascule autour de son arête : vers l'extérieur, en pointe d'étoile
        anime(P, 'rotation_axis_angle', lambda t, o_=o_, axe=axe: (1.95 * o_(t), axe.x, axe.y, axe.z), n)
    anime(p['coeur'], 'rotation_euler', lambda t: (TAU * t, TAU * t * 2, 0), n)
    anime(p['coeur'], 'scale', lambda t: [0.5 + 0.75 * ouv(t)] * 3, n)
    anime(p['feu'].data, 'energy', lambda t: 0.05 + 0.6 * ouv(t), n)
    for o in p['etin'].children:
        d = Vector((o['x'], o['y'], o['z']))
        anime(o, 'location', lambda t, d=d: d * (0.04 + 0.17 * ouv(t)), n)
        anime(o, 'scale', lambda t, d=d: [max(0.001, bosse(0.24, 0.84, t) * (0.4 + math.sin(TAU * 4 * t + d.x * 9) ** 2))] * 3, n)


# ---------------------------------------------------------------- 23. la lampe à huile

def _feu_goutte(nt, vec):
    x, y, z = xyz(nt, vec)
    br = M._bruit(nt, vec, 70, 3, 0.6, 0.8)
    u = _maths(nt, 'MAXIMUM', _maths(nt, 'MINIMUM', _maths(nt, 'DIVIDE', z, 0.095), 1.0), 0.0)
    rx = _maths(nt, 'POWER', _maths(nt, 'ADD', _maths(nt, 'MULTIPLY', x, x), _maths(nt, 'MULTIPLY', y, y)), 0.5)
    prof = _maths(nt, 'MULTIPLY', _maths(nt, 'POWER', _maths(nt, 'SINE', _maths(nt, 'ADD', 0.35, _maths(nt, 'MULTIPLY', u, 2.75))),
                                         1.0), 0.019)
    prof = _maths(nt, 'MULTIPLY', prof, _maths(nt, 'SUBTRACT', 1.0, _maths(nt, 'MULTIPLY', u, 0.55)))
    q = _maths(nt, 'ADD', _maths(nt, 'DIVIDE', rx, _maths(nt, 'MAXIMUM', prof, 0.0005)),
               _maths(nt, 'MULTIPLY', _maths(nt, 'SUBTRACT', br, 0.5), _maths(nt, 'MULTIPLY', u, 2.6)))
    d = _maths(nt, 'MAXIMUM', _maths(nt, 'SUBTRACT', 1.0, q), 0.0)
    t = _maths(nt, 'ADD', u, _maths(nt, 'MULTIPLY', _maths(nt, 'SUBTRACT', 0.5, d), 0.6))
    col = M._rampe(nt, t, ((0.0, (0.05, 0.16, 1.0)), (0.16, (1.0, 0.80, 0.24)), (0.55, (1.0, 0.40, 0.015)),
                           (0.95, (0.70, 0.05, 0.0))))
    return col, _maths(nt, 'MULTIPLY', _maths(nt, 'MINIMUM', _maths(nt, 'MULTIPLY', d, 2.0), 1.0), 130.0)


def _mat_oiseau_feu():
    """Plumes de flamme : la couleur vient du bord (attribut « lueur » = 0 à la base, 1 à la pointe)."""
    m, nt, b = M._nouvelle('f_oiseau_feu')
    if nt is None:
        return m
    nt.nodes.remove(b)
    u = M._n(nt, 'ShaderNodeAttribute', attribute_name='lueur')
    col = M._rampe(nt, u.outputs['Fac'], ((0.0, (1.0, 0.52, 0.04)), (0.45, (1.0, 0.16, 0.0)), (1.0, (0.40, 0.004, 0.0))))
    em = M._n(nt, 'ShaderNodeEmission')
    nt.links.new(col, em.inputs['Color'])
    nt.links.new(_maths(nt, 'SUBTRACT', 1.5, _maths(nt, 'MULTIPLY', u.outputs['Fac'], 0.7)), em.inputs['Strength'])
    tr = M._n(nt, 'ShaderNodeBsdfTransparent')
    mix = M._n(nt, 'ShaderNodeMixShader')
    nt.links.new(_maths(nt, 'SUBTRACT', 0.95, _maths(nt, 'MULTIPLY', u.outputs['Fac'], 0.35)), mix.inputs[0])
    nt.links.new(tr.outputs[0], mix.inputs[1])
    nt.links.new(em.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    return m


def _langue(parent, mat, base, bout, larg, courbure=Vector((0, 0, 0))):
    """Une plume-flamme de `base` à `bout`."""
    base, bout = Vector(base), Vector(bout)
    d = bout - base
    c = d.cross(Vector((0, -1, 0)))
    c = c.normalized() if c.length > 1e-6 else Vector((1, 0, 0))
    v, f, lu = [], [], []
    n = 14
    for i in range(n + 1):
        u = i / n
        p = base + d * u + courbure * math.sin(math.pi * u)
        l = larg * math.sin(math.pi * min(0.98, 0.12 + 0.86 * u)) ** 0.8 * (1 - 0.35 * u)
        v += [p + c * l, p + Vector((0, -l * 0.3, 0)), p - c * l]
        lu += [u, u * 0.6, u]
    for i in range(n):
        a = i * 3
        f += [(a, a + 1, a + 4, a + 3), (a + 1, a + 2, a + 5, a + 4)]
    o = O._maille('langue', v, f, mat, parent, angle=180, recalc=False, lueur=lu)
    o.visible_shadow = False
    return o


def lampe_huile(graine=23):
    g = random.Random(graine)
    R = O._racine('lampe_huile')
    vo, lt, orr = M.metal('vieilor', 0.24), M.metal('laiton', 0.2), or_()
    prof = [(0.001, 0), (0.078, 0), (0.082, 0.010), (0.066, 0.018), (0.040, 0.026), (0.036, 0.038), (0.058, 0.048),
            (0.092, 0.068), (0.100, 0.090), (0.090, 0.112), (0.058, 0.128), (0.036, 0.134), (0.038, 0.146), (0.046, 0.150),
            (0.046, 0.158), (0.030, 0.162), (0.026, 0.176), (0.001, 0.178)]
    O._tour(R, vo, prof, 96, angle=35)
    for rr, z in ((0.080, 0.012), (0.0375, 0.034), (0.0995, 0.093), (0.060, 0.128), (0.0465, 0.154)):
        O._anneau(R, orr, rr, 0.004, 0.005, (0, 0, z), seg=96)
    for i in range(16):         # ciselures du réservoir
        a = TAU * i / 16
        for s in (1, -1):
            pts = []
            for k in range(20):
                u = k / 19
                th = u * 4.6
                rr = 0.017 * (1 - 0.8 * u)
                q = a + s * (0.02 + (rr * (1 - math.cos(th))) * 4.0)
                z = 0.068 + 0.040 * min(1, u * 1.5) + rr * math.sin(th) * 0.6
                r_ = O._interp([(0.048, 0.058), (0.068, 0.092), (0.090, 0.100), (0.112, 0.090), (0.128, 0.058)], z)
                pts.append(((r_ + 0.001) * math.cos(q), (r_ + 0.001) * math.sin(q), z))
            tube(R, orr, pts, [0.0022, 0.0006], 24, 5)
        a2 = a + TAU / 32
        boule(R, orr, 0.0045, (0.097 * math.cos(a2), 0.097 * math.sin(a2), 0.074), 8)
        boule(R, orr, 0.006, (0.071 * math.cos(a2), 0.071 * math.sin(a2), 0.018), 8, (1, 1, 0.6))
    # anse, molette
    tube(R, lt, [(-0.088, 0, 0.108), (-0.125, 0, 0.140), (-0.165, 0, 0.125), (-0.162, 0, 0.080), (-0.128, 0, 0.060),
                 (-0.092, 0, 0.074)], [0.012, 0.009, 0.0075], 40, 14)
    tube(R, orr, [(-0.132, 0, 0.144), (-0.120, 0, 0.165), (-0.104, 0, 0.158), (-0.110, 0, 0.148)], [0.006, 0.0015], 20, 8)
    tube(R, lt, [(0.036, 0, 0.155), (0.080, 0, 0.155)], 0.0045, 2, 8)
    O._tour(R, orr, [(0.001, -0.004), (0.018, -0.004), (0.018, 0.004), (0.001, 0.004)], 14, (0.083, 0, 0.155),
            rot=(0, math.pi / 2, 0), angle=20)
    # couronne de la mèche
    O._tour(R, lt, [(0.030, 0.174), (0.036, 0.180), (0.036, 0.192)], 48, fond=False)
    for i in range(14):
        a = TAU * i / 14
        d = Vector((math.cos(a), math.sin(a), 0))
        t_ = Vector((-d.y, d.x, 0))
        O._maille('dent', [d * 0.036 - t_ * 0.007 + Vector((0, 0, 0.191)), d * 0.036 + t_ * 0.007 + Vector((0, 0, 0.191)),
                           d * 0.039 + Vector((0, 0, 0.207))], [(0, 1, 2)], lt, R, lisse=False, recalc=False)
        boule(R, orr, 0.0028, d * 0.039 + Vector((0, 0, 0.208)), 8)
    tube(R, pbr('meche', (0.02, 0.01, 0.006), 0.9), [(0, 0, 0.176), (0.002, 0, 0.197)], 0.0045, 4, 8)
    # le verre
    verre = verre_lisible('cheminee', (0.99, 0.97, 0.94), (1.0, 0.72, 0.40), 0.65, 0.55)
    O._tour(R, verre, [(0.031, 0.186), (0.052, 0.210), (0.068, 0.245), (0.060, 0.282), (0.036, 0.318), (0.028, 0.345),
                       (0.030, 0.375), (0.038, 0.402)], 96, fond=False, angle=70).visible_shadow = False
    epais = verre_lisible('lamp_col', (0.97, 0.98, 0.96), (1.0, 0.85, 0.65), 0.9, 1.0)
    tube(R, epais, [(0.038 * math.cos(TAU * i / 24), 0.038 * math.sin(TAU * i / 24), 0.402) for i in range(25)], 0.0028, 64, 8)
    refl = lum('reflet_c', (1.0, 0.86, 0.66), 0.9)
    for az, z0, z1, ep in ((-55, 0.222, 0.292, 0.0028), (62, 0.225, 0.285, 0.0012), (-45, 0.350, 0.392, 0.0012)):
        q = math.radians(az)
        pr = [(0.186, 0.031), (0.210, 0.052), (0.245, 0.068), (0.282, 0.060), (0.318, 0.036), (0.345, 0.028), (0.402, 0.038)]
        pts = []
        for k in range(8):
            z = z0 + (z1 - z0) * k / 7
            rr = O._interp(pr, z) + 0.001
            pts.append((rr * math.sin(q), -rr * math.cos(q), z))
        tube(R, refl, pts, [0.0001, ep, 0.0001], 24, 6)
    F = piece(R, 'flamme', (0, 0, 0.194))
    FF = pivot(F, (0, 0, 0))
    FF.scale = (1.25, 1.25, 1.25)
    o = O._tour(FF, volume('feu_goutte', _feu_goutte), [(0.001, -0.004), (0.026, 0.008), (0.028, 0.035), (0.018, 0.075),
                                                       (0.001, 0.100)], 24)
    o.visible_shadow = False
    L = lampe(R, (0, 0, 0.245), 0.35, (1.0, 0.55, 0.14), 0.012)
    L['piece'] = 'lueur'
    # l'oiseau de feu
    feu = _mat_oiseau_feu()
    B = piece(R, 'oiseau', (0, 0, 0.25))
    _langue(B, feu, (0, 0, -0.022), (0, 0, 0.036), 0.016)
    _langue(B, feu, (0, 0, 0.024), (0.008, 0, 0.056), 0.009)
    tube(B, lum('bec_f', (1.0, 0.75, 0.2), 2.4), [(0.012, -0.002, 0.052), (0.030, -0.002, 0.048)], [0.004, 0.0002], 4, 6)
    boule(B, pbr('oeil', (0.005, 0.004, 0.004), 0.05), 0.0022, (0.008, -0.009, 0.052), 8)
    for k, (dx, L_) in enumerate(((0, 0.085), (-0.018, 0.070), (0.018, 0.070))):
        _langue(B, feu, (0, 0.002, -0.014), (dx * 2.2, 0.004, -0.014 - L_), 0.010, Vector((dx, 0, 0)))
    for s, cle in ((-1, 'aile_g'), (1, 'aile_d')):
        W = piece(B, cle, (s * 0.008, 0.004, 0.008))
        for i in range(7):
            u = i / 6
            a = math.radians(62 - 92 * u)
            l = 0.105 - 0.052 * u
            base = (s * 0.012 * (1 - u), 0.001 * i, 0.012 - 0.022 * u)
            bout = (s * l * math.cos(a), 0.002 * i, 0.012 - 0.022 * u + l * math.sin(a))
            _langue(W, feu, base, bout, 0.0115, Vector((0, 0, 0.018 * (1 - u))))
    E = piece(R, 'braises')
    for i in range(44):
        o = grains(E, or_etincelle(3.0), 1, 0.0028, lambda g_, k: (0, 0, 0), g, 'br%02d' % i)[0]
        o['k'] = i
    return R


def _vol_oiseau(t):
    """Il naît de la flamme, sort par le haut, fait un tour et replonge."""
    u = min(1, max(0, (t - 0.20) / 0.64))
    sort = lisse(0.0, 0.22, u) - lisse(0.80, 1.0, u)
    monte = lisse(0.0, 0.18, u) - lisse(0.84, 1.0, u)
    a = TAU * lisse(0.12, 0.88, u)
    p = Vector((0.140 * math.sin(a) * sort, -0.075 * math.sin(a / 2) * sort, 0.245 + 0.105 * monte
                + 0.028 * math.sin(a * 2) * sort))
    return p, u, a, sort


def lampe_huile_action(R, n):
    p = parties(R)
    la = lambda t: lisse(0.20, 0.27, t) - lisse(0.80, 0.86, t)      # l'oiseau est là
    anime(p['oiseau'], 'location', lambda t: _vol_oiseau(t)[0], n)
    anime(p['oiseau'], 'rotation_euler', lambda t: (0, 0.5 * math.cos(_vol_oiseau(t)[2]) * _vol_oiseau(t)[3], 0), n)
    anime(p['oiseau'], 'scale', lambda t: [max(0.001, la(t) * (0.35 + 0.75 * _vol_oiseau(t)[3]))] * 3, n)
    for s, c in ((-1, 'aile_g'), (1, 'aile_d')):
        anime(p[c], 'rotation_euler', lambda t, s=s: (0, -s * (0.55 * math.sin(TAU * 7 * t + 0.6) - 0.05), 0), n)
    vac = lambda t: math.sin(TAU * 7 * t) * (bosse(0.0, 0.2, t) * 2 + 0.6)
    anime(p['flamme'], 'rotation_euler', lambda t: (0, 0.10 * vac(t), 0), n)
    anime(p['flamme'], 'scale', lambda t: (1 - 0.35 * la(t), 1 - 0.35 * la(t), (1 + 0.08 * math.sin(TAU * 11 * t))
                                           * (1 + 0.35 * bosse(0.10, 0.24, t)) * (1 - 0.6 * la(t))), n)
    anime(p['lueur'].data, 'energy', lambda t: 0.35 * (1 - 0.5 * la(t)) * (1 + 0.15 * math.sin(TAU * 9 * t)), n)
    for o in p['braises'].children:
        k = o['k']

        def pos(t, k=k):
            q = _vol_oiseau(t - 0.012 - (k % 22) * 0.008)[0]
            return q + Vector((0.016 * math.sin(k * 7 + t * 9), 0.016 * math.cos(k * 5), -0.02 - 0.0016 * (k % 22)))
        anime(o, 'location', pos, n)
        anime(o, 'scale', lambda t, k=k: [max(0.001, la(t) * _vol_oiseau(t)[3] * (1 - (k % 22) / 23))] * 3, n)


# ---------------------------------------------------------------- 24. le coffre de la jungle

def _relief(chemin, flou=1.6):
    """Hauteur 0..1 tirée de la peinture ; rend f(u, v)."""
    from PIL import Image, ImageFilter
    import numpy as np
    a = np.asarray(Image.open(chemin).convert('L').filter(ImageFilter.GaussianBlur(flou)), np.float32) / 255
    h, w = a.shape

    def f(u, v):
        return float(a[int(min(1, max(0, 1 - v)) * (h - 1)), int(min(1, max(0, u)) * (w - 1))])
    return f


def coffre_jungle(graine=24):
    g = random.Random(graine)
    R = O._racine('coffre_jungle')
    ch = tex_de('coffre-jungle', 'jungle.webp')
    sculpt = tex_mat('jungle', ch, 0.26, relief=0.9, emit=0.025, Coat_Weight=0.4, Coat_Roughness=0.15)
    rel = _relief(ch)
    cadre = bois_vrai('cadre_jungle', (0.012, 0.004, 0.0015), (0.11, 0.036, 0.010), 'x', 7, 0.28, 0.4)
    lt, orr = M.metal('vieilor', 0.24), or_()
    LX, LY, Z0, H = 0.36, 0.22, 0.028, 0.150

    def panneau(parent, origine, U, V, N_, lu, lv, uv0, nu, nv, prof=0.024):
        origine, U, V, N_ = Vector(origine), Vector(U), Vector(V), Vector(N_)
        uv = lambda u, v: (uv0[0] + uv0[2] * u, uv0[1] + uv0[3] * v)

        def s_(u, v):
            bord = min(1, min(u, 1 - u) * lu / 0.008, min(v, 1 - v) * lv / 0.008)
            return origine + U * (u - 0.5) * lu + V * (v - 0.5) * lv + N_ * (prof * rel(*uv(u, v)) * max(0, bord))
        return grille_uv(parent, sculpt, s_, nu, nv, uv, 'sculpture', 70)
    # la caisse : creuse
    O._boite(R, cadre, (LX + 0.014, LY + 0.014, 0.020), (0, 0, Z0 + 0.008), 0.006, 3)
    for s in (-1, 1):
        O._boite(R, cadre, (LX, 0.016, H), (0, s * (LY / 2 - 0.008), Z0 + H / 2), 0.003)
        O._boite(R, cadre, (0.016, LY - 0.03, H), (s * (LX / 2 - 0.008), 0, Z0 + H / 2), 0.003)
    for sx in (-1, 1):
        for sy in (-1, 1):
            O._boite(R, cadre, (0.028, 0.028, H + 0.004), (sx * (LX / 2 - 0.008), sy * (LY / 2 - 0.008), Z0 + H / 2), 0.008, 3)
            boule(R, cadre, 0.024, (sx * (LX / 2 - 0.014), sy * (LY / 2 - 0.014), 0.016), 20, (1, 1, 0.72))
    for z in (Z0 + 0.022, Z0 + H - 0.006):
        O._boite(R, cadre, (LX + 0.006, 0.010, 0.012), (0, -LY / 2 - 0.003, z), 0.003)
        for s in (-1, 1):
            O._boite(R, cadre, (0.010, LY + 0.006, 0.012), (s * (LX / 2 + 0.003), 0, z), 0.003)
    panneau(R, (0, -LY / 2 - 0.001, Z0 + H / 2 + 0.008), (1, 0, 0), (0, 0, 1), (0, -1, 0), LX - 0.034, H - 0.046,
            (0.12, 0.30, 0.76, 0.40), 220, 100)
    for s in (-1, 1):
        panneau(R, (s * (LX / 2 + 0.001), 0, Z0 + H / 2 + 0.008), (0, s, 0), (0, 0, 1), (s, 0, 0), LY - 0.034, H - 0.046,
                (0.2, 0.45, 0.6, 0.52), 130, 100)
    # couvercle bombé, charnière derrière
    zc = Z0 + H
    V_ = piece(R, 'couvercle', (0, LY / 2, zc))
    HC = 0.052
    bombe = lambda v: HC * math.sin(math.pi * (0.10 + 0.80 * v)) ** 0.7
    O._boite(V_, cadre, (LX + 0.012, LY + 0.012, 0.016), (0, -LY / 2, 0.010), 0.005, 3)
    uv = lambda u, v: (u, 0.30 + 0.70 * v)

    def dessus(u, v):
        bord = min(1, min(u, 1 - u) * LX / 0.012, min(v, 1 - v) * LY / 0.012)
        return Vector(((u - 0.5) * (LX - 0.012), -LY + 0.006 + v * (LY - 0.012), 0.016 + bombe(v)
                       + 0.015 * rel(*uv(u, v)) * max(0, bord)))
    grille_uv(V_, sculpt, dessus, 240, 150, uv, 'dessus', 70)
    for s in (-1, 1):
        x = s * (LX / 2 - 0.006)
        v = [(x, -LY + 0.006 + (k / 24) * (LY - 0.012), 0.016) for k in range(25)]
        v += [(x, -LY + 0.006 + (k / 24) * (LY - 0.012), 0.016 + bombe(k / 24)) for k in range(25)]
        O._maille('joue', v, [(k, k + 1, k + 26, k + 25) for k in range(24)], cadre, V_, recalc=False)
        tube(V_, cadre, [(x, -LY + 0.006 + (k / 16) * (LY - 0.012), 0.018 + bombe(k / 16)) for k in range(17)], 0.008, 40, 10)
    for v in (0.0, 1.0):
        tube(V_, cadre, [(s * (LX / 2 - 0.006), -LY + 0.006 + v * (LY - 0.012), 0.018 + bombe(v)) for s in (-1, 0, 1)], 0.008, 12, 10)
    for s in (-1, 1):
        tube(V_, lt, [(s * 0.10, -LY + 0.006 + (k / 16) * (LY - 0.012), 0.032 + bombe(k / 16)) for k in range(17)], 0.005, 40, 8, aplati=0.6)
    # ferrures
    for par, z in ((V_, None),):
        O._boite(V_, orr, (0.040, 0.006, 0.030), (0, -LY - 0.004, 0.014), 0.003)
        boule(V_, orr, 0.008, (0, -LY - 0.008, 0.004), 12)
    O._boite(R, orr, (0.044, 0.008, 0.034), (0, -LY / 2 - 0.018, zc - 0.022), 0.004)
    boule(R, pbr('trou_serrure', (0.002, 0.001, 0.0005), 0.9), 0.0055, (0, -LY / 2 - 0.022, zc - 0.022), 10, (1, 0.5, 1.5))
    # dedans : la nuit des feuilles
    noir = pbr('nuit_jungle', (0.002, 0.006, 0.003), 0.9, Specular_IOR_Level=0.0)
    O._boite(R, noir, (LX - 0.034, LY - 0.034, 0.004), (0, 0, zc - 0.062), 0)
    feuille = pbr('feuille_j', (0.010, 0.10, 0.025), 0.35, Coat_Weight=0.4, Emission_Color=(0.0, 0.2, 0.05, 1), Emission_Strength=0.03)
    for i in range(46):
        x, y = g.uniform(-0.145, 0.145), g.uniform(-0.085, 0.085)
        if abs(x) < 0.062 and y < 0.0:
            continue
        p0 = Vector((x, y, zc - 0.060))
        dr = Vector((g.uniform(-0.6, 0.6), g.uniform(-0.6, 0.3), 1)).normalized()
        c = dr.orthogonal().normalized()
        L = g.uniform(0.04, 0.062)
        nappe(R, feuille, lambda u, v, p0=p0, dr=dr, c=c, L=L: p0 + dr * L * u + c * (v * 2 - 1) * L * 0.26 * math.sin(math.pi * u) ** 0.8
              + Vector((0, -0.018 * u * u, 0)), 10, 4, 'feuille')
    Y_ = piece(R, 'yeux', (0, -LY / 2 + 0.032, zc - 0.006))
    oeil = lum('oeil_fauve', (1.0, 0.30, 0.0), 1.25)
    pupille = pbr('pupille_f', (0.0, 0.0, 0.0), 0.05)
    for s in (-1, 1):
        E_ = piece(Y_, 'oeil%d' % (s > 0), (s * 0.046, 0, 0))
        G_ = pivot(E_, (0, 0, 0))
        G_.scale = (1.55, 1.2, 1.55)
        boule(G_, oeil, 0.018, (0, 0, 0), 32, (1.0, 0.5, 0.74))
        boule(G_, pupille, 0.0115, (0, -0.0078, 0), 20, (0.30, 0.35, 1.0))
        boule(G_, lum('reflet_oeil', (1.0, 0.95, 0.85), 2.5), 0.0026, (-0.006, -0.0102, 0.0048), 8)
        tube(G_, noir, [(s * -0.022, -0.012, 0.004), (0, -0.014, 0.016), (s * 0.022, -0.010, 0.012)], [0.001, 0.0045, 0.001], 20, 8)
    lampe(R, (0, -0.06, zc + 0.004), 0.03, (1.0, 0.6, 0.1), 0.01)['piece'] = 'lueur_y'
    # les tambours
    peau = grenu('peau_tambour', (0.62, 0.47, 0.26), 0.55, 0.3, 140)
    fut = bois_vrai('fut', (0.040, 0.008, 0.002), (0.32, 0.085, 0.020), 'z', 9, 0.22, 0.2, False)
    corde = pbr('corde', (0.58, 0.40, 0.17), 0.7)
    for s, cle in ((-1, 'tambour_g'), (1, 'tambour_d')):
        T = piece(R, cle, (s * (LX / 2 + 0.050), -0.045, 0.040))
        O._tour(T, fut, [(0.001, 0), (0.028, 0), (0.034, 0.030), (0.041, 0.080), (0.001, 0.080)], 32, angle=35)
        for z, rr in ((0.004, 0.0295), (0.080, 0.0425)):
            O._anneau(T, lt, rr, 0.008, 0.006, (0, 0, z), seg=40)
        for i in range(8):
            a, b_ = TAU * i / 8, TAU * (i + 0.5) / 8
            tube(T, corde, [(0.043 * math.cos(a), 0.043 * math.sin(a), 0.076), (0.032 * math.cos(b_), 0.032 * math.sin(b_), 0.008)], 0.0017, 2, 6)
            tube(T, corde, [(0.043 * math.cos(a + TAU / 8), 0.043 * math.sin(a + TAU / 8), 0.076),
                            (0.032 * math.cos(b_), 0.032 * math.sin(b_), 0.008)], 0.0017, 2, 6)
        S_ = piece(T, 'peau_' + cle[-1], (0, 0, 0.083))
        O._tour(S_, peau, [(0.001, 0.002), (0.030, 0.001), (0.040, -0.002)], 32, fond=False)
    E = piece(R, 'ondes')
    for i in range(6):
        o = O._anneau(E, lum('onde', (1.0, 0.40, 0.03), 0.8), 0.044, 0.0011, 0.0011, (0, 0, 0), seg=48)
        o['k'] = i
        o['hors_cadre'] = True
    F = piece(R, 'lucioles')
    for i in range(22):
        o = grains(F, lum('luciole', (0.80, 1.0, 0.12), 3.2), 1, 0.0034, lambda g_, k: (0, 0, 0), g, 'cj%02d' % i)[0]
        o['k'] = i
    return R


def coffre_jungle_action(R, n):
    p = parties(R)
    LX, LY, zc = 0.36, 0.22, 0.178
    ouv = lambda t: 0.08 * bosse(0.06, 0.20, t) + (lisse(0.24, 0.40, t) - lisse(0.80, 0.90, t))
    anime(p['couvercle'], 'rotation_euler', lambda t: (-0.58 * ouv(t), 0, 0), n)
    ouvert = lambda t: lisse(0.36, 0.44, t) - lisse(0.76, 0.82, t)
    clin = lambda t: max(bosse(0.52, 0.57, t), bosse(0.66, 0.71, t))
    regard = lambda t: 0.010 * (lisse(0.57, 0.60, t) - lisse(0.63, 0.66, t)) - 0.010 * (lisse(0.71, 0.73, t) - lisse(0.75, 0.77, t))
    anime(p['yeux'], 'location', lambda t: (regard(t), -LY / 2 + 0.032, zc - 0.004 + 0.032 * ouvert(t)), n)
    for i in range(2):
        anime(p['oeil%d' % i], 'scale', lambda t: (1, 1, max(0.04, ouvert(t) * (1 - clin(t)))), n)
    anime(p['lueur_y'].data, 'energy', lambda t: 0.001 + 0.035 * ouvert(t), n)
    coups = {'g': (0.06, 0.16, 0.86), 'd': (0.11, 0.21, 0.91, 0.96)}
    for c, l in coups.items():
        frappe = lambda t, l=l: max(math.exp(-((t - x) / 0.022) ** 2) for x in l)
        anime(p['peau_' + c], 'location', lambda t, frappe=frappe: (0, 0, 0.083 - 0.007 * frappe(t)), n)
        anime(p['tambour_' + c], 'scale', lambda t, frappe=frappe: (1 + 0.07 * frappe(t), 1 + 0.07 * frappe(t), 1 - 0.07 * frappe(t)), n)
    for o in p['ondes'].children:
        k = o['k']
        c = 'g' if k < 3 else 'd'
        l = coups[c]
        s = -1 if k < 3 else 1

        def age(t, l=l, k=k):
            d = [t - x - (k % 3) * 0.018 for x in l]
            d = [v for v in d if 0 <= v < 0.09]
            return d[0] / 0.09 if d else None
        anime(o, 'location', lambda t, age=age, s=s: (s * (LX / 2 + 0.050), -0.045, 0.128 + 0.06 * (age(t) or 0)), n)
        anime(o, 'scale', lambda t, age=age: [0.001 if age(t) is None else (0.5 + 0.8 * age(t))] * 2
              + [0.001 if age(t) is None else 1 - age(t)], n)
    for o in p['lucioles'].children:
        k = o['k']

        def pos(t, k=k):
            u = (t - 0.34 - (k % 5) * 0.02) / 0.5
            u = min(1, max(0, u))
            a = k * 2.39996 + u * 4
            r = 0.03 + 0.14 * u * ((k * 0.618) % 1)
            return (r * math.cos(a), -0.08 + r * math.sin(a) * 0.5, zc + (0.06 + 0.15 * ((k * 0.381) % 1)) * u)
        anime(o, 'location', pos, n)
        anime(o, 'scale', lambda t, k=k: [max(0.001, ouvert(t) * math.sin(TAU * (3 * t + k * 0.17)) ** 2)] * 3, n)


# ================================================================ lot 4

def _me(o, v, f, mat, lisse=True, col=None, lueur=None):
    """Redessine le maillage de l'objet `o`."""
    me = bpy.data.meshes.new(o.name)
    me.from_pydata([tuple(p) for p in v], [], f)
    if lisse:
        me.shade_smooth()
    if col is not None:
        a = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
        a.data.foreach_set('color', [x for c in col for x in (c[0], c[1], c[2], 1.0)])
    if lueur is not None:
        a = me.attributes.new('lueur', 'FLOAT', 'POINT')
        a.data.foreach_set('value', list(lueur))
    me.materials.append(mat)
    o.data = me


def vide_maille(parent, nom):
    o = O._lier(bpy.data.objects.new(nom, bpy.data.meshes.new(nom)))
    o.parent = parent
    o.visible_shadow = False
    return o


# ---------------------------------------------------------------- 25. l'orage en bocal

def _nuees(nt, vec):
    x, y, z = xyz(nt, vec)
    br = M._bruit(nt, vec, 34, 6, 0.68, 0.9)
    gros = M._bruit(nt, vec, 11, 2, 0.5, 0.4)
    haut = _maths(nt, 'POWER', 2.718, _maths(nt, 'MULTIPLY', -1, _maths(nt, 'POWER', _maths(
        nt, 'DIVIDE', _maths(nt, 'SUBTRACT', z, 0.228), 0.040), 2)))
    d = _maths(nt, 'MAXIMUM', _maths(nt, 'SUBTRACT', _maths(nt, 'ADD', _maths(nt, 'MULTIPLY', br, 0.7),
                                                           _maths(nt, 'MULTIPLY', gros, 0.5)), 0.56), 0)
    d = _maths(nt, 'MULTIPLY', _maths(nt, 'MINIMUM', _maths(nt, 'MULTIPLY', d, 6), 1.0), haut)
    t = _maths(nt, 'ADD', _maths(nt, 'MULTIPLY', _maths(nt, 'SUBTRACT', z, 0.19), 9),
               _maths(nt, 'MULTIPLY', _maths(nt, 'SUBTRACT', br, 0.5), 2.5))
    col = M._rampe(nt, t, ((0.05, (0.42, 0.20, 0.75)), (0.40, (0.16, 0.07, 0.34)), (0.75, (0.085, 0.065, 0.17)),
                           (1.0, (0.22, 0.20, 0.34))))
    return col, _maths(nt, 'MULTIPLY', d, 17.0)


def bocal_orage(graine=25):
    g = random.Random(graine)
    bpy.context.scene.cycles.transparent_max_bounces = 40
    R = O._racine('bocal_orage')
    vo, orr, lt = M.metal('vieilor', 0.24), or_(), M.metal('laiton', 0.22)
    verre = verre_lisible('orage', (0.94, 0.97, 1.0), (0.45, 0.65, 1.0), 0.55)
    epais = verre_lisible('orage_e', (0.90, 0.95, 1.0), (0.7, 0.85, 1.0), 1.0, 1.0)
    prof = [(0.001, 0.0), (0.105, 0.0), (0.128, 0.016), (0.134, 0.050), (0.134, 0.230), (0.126, 0.262), (0.100, 0.282),
            (0.096, 0.300)]
    O._tour(R, verre, prof, 96, fond=False, angle=60).visible_shadow = False
    for z, rr, e in ((0.014, 0.1255, 0.0055), (0.296, 0.097, 0.005), (0.006, 0.112, 0.004)):
        tube(R, epais, [(rr * math.cos(TAU * i / 32), rr * math.sin(TAU * i / 32), z) for i in range(33)], e, 96,
             10).visible_shadow = False
    refl = lum('reflet_v', (0.75, 0.86, 1.0), 0.9)
    for az, z0, z1, ep in ((-52, 0.07, 0.21, 0.0040), (-43, 0.09, 0.16, 0.0014), (61, 0.05, 0.22, 0.0016)):
        q = math.radians(az)
        tube(R, refl, [(0.1348 * math.sin(q), -0.1348 * math.cos(q), z0 + (z1 - z0) * k / 4) for k in range(5)],
             [0.0001, ep, 0.0001], 16, 6)
    # couvercle de laiton ciselé
    O._tour(R, vo, [(0.001, 0.300), (0.106, 0.300), (0.110, 0.306), (0.108, 0.322), (0.112, 0.328), (0.104, 0.336),
                    (0.080, 0.346), (0.040, 0.355), (0.014, 0.358), (0.012, 0.366), (0.001, 0.366)], 96, angle=30)
    for z, rr in ((0.304, 0.110), (0.326, 0.1115)):
        O._anneau(R, orr, rr, 0.004, 0.005, (0, 0, z), seg=96)
    for i in range(40):
        a = TAU * i / 40
        boule(R, orr, 0.0048, (0.111 * math.cos(a), 0.111 * math.sin(a), 0.315), 8, (1, 1, 1.4))
    for i in range(10):
        a = TAU * i / 10
        pts = [(r * math.cos(a + w), r * math.sin(a + w), z) for r, w, z in
               ((0.100, 0, 0.3385), (0.075, 0.22, 0.348), (0.050, 0.16, 0.354), (0.052, -0.04, 0.354), (0.062, 0.02, 0.352))]
        tube(R, orr, pts, [0.0032, 0.0008], 24, 6)
    boule(R, orr, 0.019, (0, 0, 0.380), 24, (1, 1, 0.95))
    boule(R, lt, 0.006, (0, 0, 0.402), 12)
    # les nuées
    N_ = piece(R, 'nuees')
    O._tour(N_, volume('nuees', _nuees), [(0.001, 0.165), (0.105, 0.175), (0.128, 0.215), (0.122, 0.260), (0.096, 0.284),
                                          (0.001, 0.292)], 48).visible_shadow = False
    mer = vide_maille(R, 'mer')
    mer['piece'] = 'mer'
    fond = lum('abysse', (0.004, 0.035, 0.075), 1.0)
    O._tour(R, fond, [(0.001, 0.008), (0.104, 0.009), (0.124, 0.022), (0.128, 0.052)], 64, fond=False).visible_shadow = False
    # la barque
    B = piece(R, 'barque')
    papier = pbr('barque', (0.90, 0.80, 0.55), 0.6, Emission_Color=(1.0, 0.75, 0.40, 1), Emission_Strength=0.25)
    v = [(-0.040, 0, 0.018), (0.040, 0, 0.018), (0.022, -0.011, 0.001), (-0.022, -0.011, 0.001), (0.022, 0.011, 0.001),
         (-0.022, 0.011, 0.001)]
    O._maille('coque_p', v, [(0, 1, 2, 3), (0, 5, 4, 1), (3, 2, 4, 5), (1, 4, 2), (0, 3, 5)], papier, B, lisse=False, recalc=False)
    O._maille('voile_p', [(0, -0.002, 0.008), (0.022, 0, 0.012), (0.001, 0, 0.056), (-0.021, 0, 0.012)],
              [(0, 1, 2), (0, 2, 3)], papier, B, lisse=False, recalc=False)
    boule(B, lum('fanal', (1.0, 0.55, 0.10), 5), 0.0042, (-0.034, -0.004, 0.026), 10)
    # éclairs : tracés brisés, un groupe par coup
    ecl = lum('eclair', (0.36, 0.26, 1.0), 4.0)
    for c, (x0, y0) in enumerate(((0.060, -0.045), (-0.062, -0.030), (0.012, -0.070))):
        E = piece(R, 'eclair%d' % c)

        def zigzag(p0, p1, nb, amp):
            pts = [Vector(p0)]
            for k in range(1, nb):
                q = Vector(p0).lerp(Vector(p1), k / nb)
                pts.append(q + Vector((g.uniform(-amp, amp), g.uniform(-amp, amp) * 0.5, g.uniform(-amp, amp) * 0.3)))
            pts.append(Vector(p1))
            return pts

        def trait(pts, e0, e1):
            for i, (a, b_) in enumerate(zip(pts, pts[1:])):
                u = i / (len(pts) - 1)
                tube(E, ecl, [a, b_], [e0 + (e1 - e0) * u, e0 + (e1 - e0) * (u + 1 / (len(pts) - 1))], 2, 5)
        tr = zigzag((x0 * 0.6, y0, 0.218), (x0 * 1.15, y0 * 1.1, 0.085), 9, 0.012)
        trait(tr, 0.0030, 0.0006)
        for k in (3, 5, 6):
            trait(zigzag(tr[k], tr[k] + Vector((g.choice((-1, 1)) * g.uniform(0.018, 0.035), 0, -g.uniform(0.018, 0.045))),
                         5, 0.006), 0.0013, 0.0002)
        lampe(E, (x0, y0 + 0.02, 0.20), 0.22, (0.55, 0.45, 1.0), 0.03)['piece'] = 'flash%d' % c
    P = piece(R, 'pluie')
    goutte = lum('goutte_o', (0.30, 0.50, 0.95), 1.6)
    me = _etincelle_longue(goutte, 0.009, 0.00055)
    for i in range(130):
        o = O._lier(bpy.data.objects.new('g', me))
        o.parent = P
        a, r = g.uniform(0, TAU), math.sqrt(g.random()) * 0.115
        o['x'], o['y'], o['d'] = r * math.cos(a), r * math.sin(a), g.random()
        o.rotation_euler = (0, math.radians(78), 0)
    S = piece(R, 'etincelles')
    for i in range(26):
        o = grains(S, lum('arc', (0.55, 0.55, 1.0), 4), 1, 0.0035, lambda g_, k: (0, 0, 0), g, 'or%02d' % i)[0]
        o['k'] = i
    return R


def bocal_orage_action(R, n):
    p = parties(R)
    coups = (0.17, 0.48, 0.79)

    def coup(t, c):
        return max(math.exp(-((t - coups[c]) / 0.028) ** 2), 0.75 * math.exp(-((t - coups[c] - 0.06) / 0.016) ** 2))

    def houle(x, y, t):
        return (0.072 + 0.016 * math.sin(38 * x + TAU * 2 * t) * math.cos(22 * y + 0.7)
                + 0.009 * math.sin(71 * x - 45 * y - TAU * 3 * t) + 0.005 * math.sin(140 * y + TAU * 4 * t + 90 * x))
    mm, nt, b = M._nouvelle('f_houle')
    if nt is not None:
        at = M._n(nt, 'ShaderNodeAttribute', attribute_name='col')
        nt.links.new(at.outputs['Color'], b.inputs['Base Color'])
        nt.links.new(at.outputs['Color'], b.inputs['Emission Color'])
        M._set(b, Roughness=0.22, Emission_Strength=0.10, Specular_IOR_Level=0.2)
        M._relief(nt, b, M._bruit(nt, M._coord(nt), 70, 4, 0.6), 0.4, 0.004)
    mer = p['mer']

    def maj(t):
        na, nr = 120, 40
        v, f, col = [], [], []
        for j in range(nr + 1):
            r = 0.129 * j / nr
            for i in range(na):
                a = TAU * i / na
                x, y = r * math.cos(a), r * math.sin(a)
                z = houle(x, y, t)
                v.append((x, y, z))
                ec = lisse(0.084, 0.100, z + 0.004 * math.sin(230 * x + 170 * y))
                c = Vector((0.001, 0.008, 0.032)).lerp(Vector((0.004, 0.085, 0.135)), lisse(0.058, 0.090, z))
                col.append(c.lerp(Vector((0.45, 0.62, 0.85)), ec))
        for j in range(nr):
            for i in range(na):
                a, b_ = j * na + i, j * na + (i + 1) % na
                f.append((a, a + na, b_ + na, b_))
        base = len(v)
        for i in range(na):
            a = TAU * i / na
            v.append((0.128 * math.cos(a), 0.128 * math.sin(a), 0.052))
            col.append(Vector((0.002, 0.02, 0.05)))
        for i in range(na):
            f.append((nr * na + i, base + i, base + (i + 1) % na, nr * na + (i + 1) % na))
        _me(mer, v, f, mm, True, col)
        # la barque suit la houle
        x, y = 0.030 * math.sin(TAU * t) - 0.012, -0.072 + 0.018 * math.cos(TAU * t)
        z = houle(x, y, t)
        pente = (houle(x + 0.025, y, t) - houle(x - 0.025, y, t)) / 0.05
        p['barque'].location = (x, y, z + 0.002)
        p['barque'].rotation_euler = (0.12 * math.sin(TAU * 3 * t), -math.atan(pente) * 0.9, 0.25 * math.sin(TAU * t))
    maj(0.17)
    anime(p['nuees'], 'rotation_euler', lambda t: (0, 0, TAU * t), n)
    for c in range(3):
        anime(p['eclair%d' % c], 'scale', lambda t, c=c: (1, 1, 1) if coup(t, c) > 0.4 else (0.001,) * 3, n)
        anime(p['flash%d' % c].data, 'energy', lambda t, c=c: 0.001 + 0.25 * coup(t, c), n)
    anime_val(gain_de(bpy.data.materials['f_vol_nuees']), lambda t: 0.85 + 1.5 * max(coup(t, c) for c in range(3)), n)
    for o in p['pluie'].children:
        x, y, d = o['x'], o['y'], o['d']
        anime(o, 'location', lambda t, x=x, y=y, d=d: (x + 0.012 * (1 - (4 * t + d) % 1), y,
                                                       0.205 - 0.11 * ((4 * t + d) % 1)), n)
    for o in p['etincelles'].children:
        k = o['k']

        def pos(t, k=k):      # le dernier coup ressort par le bouton du couvercle
            u = min(1, max(0, (t - 0.80) / 0.17))
            a = k * 2.39996
            r = 0.015 + 0.10 * u ** 0.6 * (0.4 + (k * 0.618) % 1)
            return (r * math.cos(a), r * math.sin(a) * 0.6, 0.41 + 0.07 * u * ((k * 0.381) % 1) - 0.08 * u * u)
        anime(o, 'location', pos, n)
        anime(o, 'scale', lambda t: [max(0.001, (1 - (t - 0.80) / 0.17) if 0.80 <= t < 0.97 else 0.001)] * 3, n)
    return maj


# ---------------------------------------------------------------- 26. la théière aux étoiles

def _etoile(mat, r=0.012, ep=0.0035):
    me = bpy.data.meshes.new('etoile')
    v = [(0, -ep, 0), (0, ep, 0)]
    for i in range(10):
        a = math.pi / 2 + TAU * i / 10
        q = r if i % 2 == 0 else r * 0.42
        v.append((q * math.cos(a), 0, q * math.sin(a)))
    f = []
    for i in range(10):
        a, b = 2 + i, 2 + (i + 1) % 10
        f += [(0, a, b), (1, b, a)]
    me.from_pydata(v, [], f)
    me.materials.append(mat)
    return me


def _porcelaine(parent, email, profil, tours=2.0, seg=96, nom='porcelaine', nz=48):
    pts = O._catmull([Vector((r, z, 0)) for r, z in profil], nz)
    z0, z1 = pts[0].y, pts[-1].y
    return grille_uv(parent, email, lambda u, v: (pts[int(v * (nz - 1) + 0.5)].x * math.sin(TAU * u),
                                                  -pts[int(v * (nz - 1) + 0.5)].x * math.cos(TAU * u),
                                                  pts[int(v * (nz - 1) + 0.5)].y), seg, nz - 1,
                     lambda u, v: (u * tours, 0.05 + 0.9 * (pts[int(v * (nz - 1) + 0.5)].y - z0) / (z1 - z0)), nom, 60)


def theiere_etoiles(graine=26):
    g = random.Random(graine)
    R = O._racine('theiere_etoiles')
    email = tex_mat('email_the', tex_de('theiere-etoiles', 'email.webp'), 0.12, emit=0.09, repete=True, Coat_Weight=1.0)
    orr = pbr('dorure', (0.95, 0.62, 0.16), 0.18, 1.0)
    blanc = pbr('emaux_blanc', (0.82, 0.74, 0.58), 0.10, Coat_Weight=1.0)
    # soucoupe et tasse
    _porcelaine(R, email, [(0.001, 0.002), (0.052, 0.002), (0.060, 0.008), (0.096, 0.016), (0.102, 0.022)], 4, 96, 'soucoupe', 24)
    O._tour(R, pbr('email_uni', (0.006, 0.010, 0.085), 0.12, Coat_Weight=1.0),
            [(0.101, 0.0225), (0.096, 0.0215), (0.060, 0.0145), (0.001, 0.012)], 96, fond=False)
    O._anneau(R, orr, 0.066, 0.002, 0.003, (0, 0, 0.0157), seg=96)
    O._anneau(R, orr, 0.100, 0.004, 0.005, (0, 0, 0.022), seg=96)
    T_ = pivot(R, (0, 0, 0.014))
    _porcelaine(T_, email, [(0.028, 0.0), (0.030, 0.008), (0.044, 0.022), (0.056, 0.046), (0.062, 0.070), (0.070, 0.086)], 3)
    O._tour(T_, blanc, [(0.068, 0.085), (0.058, 0.068), (0.050, 0.044), (0.036, 0.022), (0.001, 0.016)], 96, fond=False)
    O._anneau(T_, orr, 0.069, 0.004, 0.005, (0, 0, 0.086), seg=96)
    O._anneau(T_, orr, 0.030, 0.008, 0.006, (0, 0, 0.004), seg=64)
    tube(T_, orr, [(-0.058, 0, 0.064), (-0.092, 0, 0.070), (-0.096, 0, 0.044), (-0.070, 0, 0.032), (-0.046, 0, 0.026)],
         [0.0065, 0.005, 0.004], 40, 10)
    thé = lum('the_etoile', (1.0, 0.40, 0.02), 0.7)
    N_ = piece(T_, 'niveau', (0, 0, 0.036))
    O._tour(N_, thé, [(0.001, 0), (0.049, 0)], 64, fond=False)
    lampe(R, (0, -0.01, 0.135), 0.08, (1.0, 0.65, 0.2), 0.02)['piece'] = 'lueur_t'
    # la théière, qui penche au-dessus
    TH = piece(R, 'theiere', (0.125, 0, 0.275))
    C = pivot(TH, (0, 0, -0.065))
    _porcelaine(C, email, [(0.038, 0.0), (0.042, 0.008), (0.068, 0.024), (0.084, 0.055), (0.082, 0.085), (0.064, 0.110),
                           (0.044, 0.122), (0.040, 0.128)], 2)
    for z, rr in ((0.001, 0.039), (0.008, 0.0425), (0.128, 0.041)):
        O._anneau(C, orr, rr, 0.005, 0.005, (0, 0, z), seg=96)
    _porcelaine(C, email, [(0.041, 0.128), (0.036, 0.138), (0.020, 0.147), (0.006, 0.150)], 1, 64, 'couvercle_t', 16)
    O._tour(C, orr, [(0.006, 0.149), (0.005, 0.154), (0.011, 0.163), (0.008, 0.172), (0.001, 0.177)], 24)
    bec = [(-0.070, 0, 0.040), (-0.100, 0, 0.052), (-0.112, 0, 0.085), (-0.128, 0, 0.108), (-0.148, 0, 0.116)]
    tube(C, blanc, bec, [0.022, 0.015, 0.010, 0.0075], 32, 18)
    O._anneau(C, orr, 0.0085, 0.006, 0.004, (-0.147, 0, 0.1155), (0, math.radians(-68), 0), 24)
    O._anneau(C, orr, 0.020, 0.008, 0.006, (-0.078, 0, 0.043), (0, math.radians(-62), 0), 32)
    tube(C, orr, [(0.076, 0, 0.100), (0.110, 0, 0.122), (0.134, 0, 0.095), (0.128, 0, 0.056), (0.106, 0, 0.038),
                  (0.074, 0, 0.036)], [0.0095, 0.0075, 0.006], 56, 12)
    boule(C, orr, 0.007, (0.100, 0, 0.130), 12)
    bouche = bpy.data.objects.new('bouche', None)
    O._lier(bouche)
    bouche.parent = C
    bouche.location = (-0.150, 0, 0.117)
    bouche['piece'] = 'bouche'
    mats = [lum('etoile_or', (1.0, 0.42, 0.01), 1.5), lum('etoile_claire', (1.0, 0.62, 0.10), 1.6)]
    mes = [_etoile(m_) for m_ in mats]
    S = piece(R, 'filet')
    for i in range(54):
        o = O._lier(bpy.data.objects.new('e', mes[i % 3 == 0]))
        o.parent = S
        o['k'] = i
    D = piece(R, 'poussiere_the')
    for i in range(90):
        o = grains(D, or_etincelle(3.0), 1, 0.0024, lambda g_, k: (0, 0, 0), g, 'td%02d' % i)[0]
        o['k'] = i
    K = piece(R, 'ronde')
    for i in range(12):
        o = O._lier(bpy.data.objects.new('r', mes[i % 2]))
        o.parent = K
        o['k'] = i
    return R


def theiere_etoiles_action(R, n):
    p = parties(R)
    verse = lambda t: lisse(0.04, 0.22, t) - lisse(0.58, 0.74, t)
    anime(p['theiere'], 'location', lambda t: (0.125 - 0.02 * verse(t), 0, 0.270 + 0.012 * math.sin(TAU * t) + 0.015 * verse(t)), n)
    anime(p['theiere'], 'rotation_euler', lambda t: (0, -0.08 - 0.46 * verse(t), 0), n)
    coule = lambda t: lisse(0.15, 0.24, t) - lisse(0.58, 0.68, t)
    anime(p['niveau'], 'location', lambda t: (0, 0, 0.030 + 0.046 * (lisse(0.18, 0.62, t) - lisse(0.74, 0.97, t))), n)
    anime(p['niveau'], 'scale', lambda t: [0.66 + 0.68 * (lisse(0.18, 0.62, t) - lisse(0.74, 0.97, t))] * 2 + [1], n)
    anime(p['lueur_t'].data, 'energy', lambda t: 0.02 + 0.10 * (lisse(0.2, 0.5, t) - lisse(0.76, 0.96, t)), n)

    def trajet(u, b):
        """de la bouche du bec au fond de la tasse, en tombant."""
        fin = Vector((-0.004, 0, 0.075))
        q = b.lerp(fin, u)
        q.x = b.x + (fin.x - b.x) * u ** 0.8
        q.z = b.z + (fin.z - b.z) * u ** 1.7
        return q

    def maj(t):
        bpy.context.view_layer.update()
        b = p['bouche'].matrix_world.translation.copy()
        c = coule(t)
        for o in p['filet'].children:
            k = o['k']
            u = (k / 54 + t * 5) % 1
            q = trajet(u, b)
            q += Vector((math.sin(k * 5.1 + TAU * 3 * t), math.cos(k * 3.7), 0)) * (0.004 + 0.012 * u * ((k * 0.618) % 1))
            o.location = q
            o.rotation_euler = (0, TAU * (u + k * 0.1), 0)
            s = c * (0.35 + 0.75 * ((k * 0.381) % 1)) * (1 if u < 0.97 else 0.2)
            o.scale = (max(0.001, s),) * 3
        for o in p['poussiere_the'].children:
            k = o['k']
            u = (k / 90 + t * 4) % 1
            if k < 60:
                q = trajet(u, b) + Vector((math.sin(k * 12.9), math.cos(k * 7.1) * 0.6, math.sin(k * 3.3) * 0.5)) * 0.02 * u
                s = c * (1 - 0.4 * u)
            else:       # éclaboussures au-dessus de la tasse
                a = k * 2.39996
                r = 0.015 + 0.055 * u
                q = Vector((r * math.cos(a), r * math.sin(a), 0.094 + 0.10 * u * (1 - u) * (1 + (k % 5) / 3)))
                s = c * (1 - u)
            o.location = q
            o.scale = (max(0.001, s),) * 3
        # la surprise : une ronde d'étoiles monte de la tasse
        m = lisse(0.60, 0.76, t) - lisse(0.90, 0.99, t)
        for o in p['ronde'].children:
            k = o['k']
            a = TAU * (k / 12 + t * 2)
            o.location = (0.090 * m * math.cos(a), 0.090 * m * math.sin(a), 0.095 + 0.075 * m + 0.010 * math.sin(a * 2 + k))
            o.rotation_euler = (0, TAU * t * 3 + k, 0)
            o.scale = (max(0.001, m * (0.9 + 0.3 * math.sin(TAU * 5 * t + k))),) * 3
    maj(0.4)
    return maj


# ---------------------------------------------------------------- 27. le nuage en cage

def _nuage(nt, vec):
    x, y, z = xyz(nt, vec)
    br = M._bruit(nt, vec, 34, 5, 0.62, 0.5)
    bosses = [(0.0, 0.0, 0.004, 0.058), (-0.052, 0.0, -0.010, 0.040), (0.052, 0.004, -0.010, 0.042),
              (-0.022, -0.014, 0.024, 0.038), (0.026, 0.010, 0.028, 0.040), (0.004, -0.028, -0.012, 0.040)]
    d = None
    for bx, by, bz, br_ in bosses:
        dx = _maths(nt, 'SUBTRACT', x, bx)
        dy = _maths(nt, 'SUBTRACT', y, by)
        dz = _maths(nt, 'SUBTRACT', z, bz)
        r = _maths(nt, 'POWER', _maths(nt, 'ADD', _maths(nt, 'ADD', _maths(nt, 'MULTIPLY', dx, dx), _maths(nt, 'MULTIPLY', dy, dy)),
                                       _maths(nt, 'MULTIPLY', dz, dz)), 0.5)
        v = _maths(nt, 'SUBTRACT', 1.0, _maths(nt, 'DIVIDE', r, br_))
        d = v if d is None else _maths(nt, 'MAXIMUM', d, v)
    d = _maths(nt, 'ADD', d, _maths(nt, 'MULTIPLY', _maths(nt, 'SUBTRACT', br, 0.5), 1.9))
    d = _maths(nt, 'MAXIMUM', _maths(nt, 'MINIMUM', _maths(nt, 'MULTIPLY', d, 5), 1.0), 0.0)
    d = _maths(nt, 'MULTIPLY', d, _maths(nt, 'MINIMUM', _maths(nt, 'MAXIMUM', _maths(
        nt, 'MULTIPLY', _maths(nt, 'ADD', z, 0.040), 60), 0), 1))
    t = _maths(nt, 'ADD', _maths(nt, 'ADD', _maths(nt, 'MULTIPLY', z, 7), 0.5),
               _maths(nt, 'SUBTRACT', _maths(nt, 'MULTIPLY', br, 1.4), _maths(nt, 'ADD', 0.7, _maths(nt, 'MULTIPLY', x, 1.5))))
    col = M._rampe(nt, t, ((0.05, (0.012, 0.018, 0.045)), (0.45, (0.060, 0.070, 0.125)), (0.75, (0.22, 0.21, 0.27)),
                           (1.0, (0.62, 0.48, 0.38))))
    return col, _maths(nt, 'MULTIPLY', d, 24.0)


def cage_nuage(graine=27):
    g = random.Random(graine)
    R = O._racine('cage_nuage')
    lt, orr, vo = M.metal('laiton', 0.2), or_(), M.metal('vieilor', 0.25)
    RC = 0.130
    O._tour(R, vo, [(0.001, 0), (0.132, 0), (0.144, 0.010), (0.136, 0.022), (0.142, 0.034), (0.136, 0.044), (0.001, 0.046)], 96,
            angle=30)
    for z, rr in ((0.012, 0.144), (0.042, 0.137)):
        O._anneau(R, orr, rr, 0.004, 0.005, (0, 0, z), seg=96)
    for i in range(32):
        a = TAU * i / 32
        boule(R, orr, 0.0052, (0.141 * math.cos(a), 0.141 * math.sin(a), 0.026), 8)
    for k in range(4):
        a = TAU * k / 4 + math.pi / 4
        boule(R, lt, 0.016, (0.120 * math.cos(a), 0.120 * math.sin(a), -0.006), 16)
    Z1 = 0.305
    for i in range(16):
        a = TAU * (i + 0.5) / 16
        d = Vector((math.cos(a), math.sin(a), 0))
        pts = [d * RC + Vector((0, 0, z)) for z in (0.044, 0.12, 0.22, Z1)]
        pts += [d * RC * math.cos(q) + Vector((0, 0, Z1 + 0.100 * math.sin(q))) for q in
                [math.pi / 2 * k / 8 for k in range(1, 9)]]
        tube(R, lt, pts, 0.0027, 48, 8)
    for z, e in ((0.075, 0.0036), (Z1, 0.0050), (0.288, 0.0028)):
        tube(R, lt, [(RC * math.cos(TAU * i / 32), RC * math.sin(TAU * i / 32), z) for i in range(33)], e, 128, 8)
    for i in range(16):         # arceaux ouvragés sous la coupole
        a, b = TAU * (i + 0.5) / 16, TAU * (i + 1.5) / 16
        m_ = (a + b) / 2
        tube(R, orr, [(RC * math.cos(a), RC * math.sin(a), 0.289), (RC * math.cos(m_), RC * math.sin(m_), 0.303),
                      (RC * math.cos(b), RC * math.sin(b), 0.289)], 0.0017, 14, 6)
        boule(R, orr, 0.0042, (RC * math.cos(m_), RC * math.sin(m_), 0.297), 8)
    O._tour(R, vo, [(0.026, 0.398), (0.028, 0.408), (0.012, 0.416), (0.016, 0.426), (0.001, 0.434)], 40)
    O._anneau(R, orr, 0.022, 0.006, 0.006, (0, 0, 0.456), (math.pi / 2, 0, 0), 48)
    # la vasque
    O._tour(R, vo, [(0.001, 0.046), (0.040, 0.046), (0.046, 0.056), (0.086, 0.074), (0.094, 0.092), (0.086, 0.092),
                    (0.078, 0.078), (0.001, 0.074)], 96, angle=35)
    O._anneau(R, orr, 0.090, 0.004, 0.009, (0, 0, 0.092), seg=96)
    for i in range(18):
        a = TAU * i / 18
        boule(R, orr, 0.0075, (0.079 * math.cos(a), 0.079 * math.sin(a), 0.070), 10, (1, 1, 1.3))
    eau = pbr('eau_cage', (0.01, 0.05, 0.09), 0.03, 0.6, Emission_Color=(0.02, 0.12, 0.25, 1), Emission_Strength=0.3)
    O._tour(R, eau, [(0.001, 0.0855), (0.084, 0.0855)], 96, fond=False)
    ronds = lum('rond_eau', (0.35, 0.65, 1.0), 1.4)
    E = piece(R, 'ronds')
    for i in range(8):
        o = O._anneau(E, ronds, 0.016, 0.0009, 0.0009, (0, 0, 0.0865), seg=40)
        o['k'] = i
    N_ = piece(R, 'nuage', (0, 0, 0.232))
    o = boule(N_, volume('nuage', _nuage), 0.108, (0, 0, 0), 32, (1.0, 0.72, 0.68))
    o.data.transform(Matrix.Diagonal((1.0, 0.72, 0.68, 1.0)))
    o.scale = (1, 1, 1)
    o.visible_shadow = False
    P = piece(R, 'pluie')
    gm = verre_couleur('goutte_pluie', (0.16, 0.45, 1.0), 0.30, 0.9, 1.0)
    me = bpy.data.meshes.new('goutte')
    prof = [(0.0001, -0.005), (0.0022, -0.0035), (0.0024, -0.001), (0.0012, 0.004), (0.0001, 0.012)]
    v = [(r * math.cos(TAU * j / 8), r * math.sin(TAU * j / 8), z) for r, z in prof for j in range(8)]
    me.from_pydata(v, [], [(i * 8 + j, i * 8 + (j + 1) % 8, (i + 1) * 8 + (j + 1) % 8, (i + 1) * 8 + j)
                           for i in range(4) for j in range(8)])
    me.materials.append(gm)
    for i in range(70):
        o = O._lier(bpy.data.objects.new('goutte', me))
        o.parent = P
        a, r = g.uniform(0, TAU), math.sqrt(g.random())
        o['x'], o['y'], o['d'] = 0.070 * r * math.cos(a), 0.048 * r * math.sin(a), g.random()
    F = piece(R, 'foudre')
    ecl = lum('eclair_c', (1.0, 0.80, 0.25), 5.0)
    for x0 in (-0.03, 0.035):
        pts = [(x0, -0.03, 0.200), (x0 + 0.012, -0.034, 0.177), (x0 - 0.004, -0.036, 0.169), (x0 + 0.010, -0.038, 0.135)]
        for i, (a, b) in enumerate(zip(pts, pts[1:])):
            tube(F, ecl, [a, b], [0.0028 - 0.0008 * i, 0.002 - 0.0007 * i], 2, 5)
    lampe(R, (0, -0.06, 0.27), 0.2, (0.8, 0.85, 1.0), 0.03)['piece'] = 'flash_n'
    A = piece(R, 'arc')
    for i, c in enumerate(((1.0, 0.03, 0.02), (1.0, 0.30, 0.0), (1.0, 0.80, 0.02), (0.05, 0.75, 0.10), (0.02, 0.35, 1.0),
                           (0.35, 0.03, 0.85))):
        m_, nt, b = M._nouvelle('f_arc%d' % i)
        if nt is not None:
            nt.nodes.remove(b)
            em = M._n(nt, 'ShaderNodeEmission')
            em.inputs['Color'].default_value = (*c, 1)
            em.inputs['Strength'].default_value = 1.1
            tr = M._n(nt, 'ShaderNodeBsdfTransparent')
            add = M._n(nt, 'ShaderNodeAddShader')
            nt.links.new(tr.outputs[0], add.inputs[0])
            nt.links.new(em.outputs[0], add.inputs[1])
            nt.links.new(add.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
        vide_maille(A, 'bande%d' % i)
    return R


def cage_nuage_action(R, n):
    p = parties(R)
    gronde = lambda t: lisse(0.30, 0.40, t) - lisse(0.52, 0.60, t)
    flash = lambda t: max(math.exp(-((t - c) / 0.016) ** 2) for c in (0.43, 0.49))
    pluie = lambda t: 1 - (lisse(0.56, 0.66, t) - lisse(0.90, 0.99, t))
    anime(p['nuage'], 'location', lambda t: (0.012 * math.sin(TAU * t), 0, 0.232 + 0.007 * math.sin(TAU * 2 * t)), n)
    anime(p['nuage'], 'scale', lambda t: (1 + 0.09 * gronde(t), 1 + 0.09 * gronde(t), 1 + 0.09 * gronde(t)
                                          + 0.03 * math.sin(TAU * 12 * t) * gronde(t)), n)
    anime_val(gain_de(bpy.data.materials['f_vol_nuage']), lambda t: 1 - 0.45 * gronde(t) + 2.0 * flash(t), n)
    anime(p['foudre'], 'scale', lambda t: (1, 1, 1) if flash(t) > 0.35 else (0.001,) * 3, n)
    anime(p['flash_n'].data, 'energy', lambda t: 0.001 + 0.25 * flash(t), n)
    for o in p['pluie'].children:
        x, y, d = o['x'], o['y'], o['d']
        anime(o, 'location', lambda t, x=x, y=y, d=d: (x, y, 0.205 - 0.115 * ((5 * t + d) % 1) ** 1.3), n)
        anime(o, 'scale', lambda t, d=d: [max(0.001, 0.68 * pluie(t) * (1 + 0.5 * gronde(t)))] * 3, n)
    for o in p['ronds'].children:
        k = o['k']
        x, y = 0.052 * math.cos(k * 2.4), 0.040 * math.sin(k * 2.4)
        anime(o, 'location', lambda t, x=x, y=y: (x, y, 0.0865), n)
        anime(o, 'scale', lambda t, k=k: [max(0.001, pluie(t) * (0.15 + 1.7 * ((5 * t + k / 8) % 1)))] * 2
              + [max(0.001, 1 - ((5 * t + k / 8) % 1))], n)
    bandes = list(p['arc'].children)
    arc = lambda t: lisse(0.60, 0.74, t) - lisse(0.88, 0.97, t)

    def maj(t):
        u = arc(t)
        fin = lisse(0.60, 0.76, t)
        for i, o in enumerate(bandes):
            r0 = 0.092 - 0.0062 * i
            v, f = [], []
            na = 48
            for k in range(na + 1):
                a = math.pi - math.pi * fin * k / na
                for r in (r0, r0 - 0.0056):
                    v.append((r * math.cos(a), -0.055, 0.094 + r * math.sin(a)))
            for k in range(na):
                q = k * 2
                f.append((q, q + 1, q + 3, q + 2))
            _me(o, v, f, bpy.data.materials['f_arc%d' % i])
            o.scale = (1, 1, 1) if u > 0.01 else (0.001,) * 3
        for i in range(6):
            bpy.data.materials['f_arc%d' % i].node_tree.nodes['Emission'].inputs['Strength'].default_value = 0.34 * u
    maj(0.75)
    return maj


# ---------------------------------------------------------------- 28. l'encrier au poisson d'encre

def _voile_encre():
    m, nt, b = M._nouvelle('f_encre_voile')
    if nt is None:
        return m
    nt.nodes.remove(b)
    u = M._n(nt, 'ShaderNodeAttribute', attribute_name='lueur')
    ray = M._n(nt, 'ShaderNodeAttribute', attribute_name='col')
    lw = M._n(nt, 'ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = 0.5
    em = M._n(nt, 'ShaderNodeEmission')
    nt.links.new(ray.outputs['Color'], em.inputs['Color'])
    face = _maths(nt, 'POWER', lw.outputs['Facing'], 2)
    nt.links.new(_maths(nt, 'ADD', 0.55, _maths(nt, 'MULTIPLY', face, 1.1)), em.inputs['Strength'])
    tr = M._n(nt, 'ShaderNodeBsdfTransparent')
    mix = M._n(nt, 'ShaderNodeMixShader')
    fx = _maths(nt, 'SUBTRACT', 0.82, _maths(nt, 'MULTIPLY', u.outputs['Fac'], 0.52))
    nt.links.new(_maths(nt, 'MINIMUM', _maths(nt, 'ADD', fx, _maths(nt, 'MULTIPLY', face, 0.3)), 1.0), mix.inputs[0])
    nt.links.new(tr.outputs[0], mix.inputs[1])
    nt.links.new(em.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    return m


def _teinte_encre(u, w):
    """Bleu d'encre à la racine, rayons clairs vers le bord."""
    c = Vector((0.002, 0.004, 0.10)).lerp(Vector((0.004, 0.040, 0.62)), min(1, u * 1.7))
    c = c.lerp(Vector((0.04, 0.24, 1.0)), lisse(0.55, 0.92, u))
    rayon = max(0.0, math.sin(w * 95 + 1.5 * math.sin(w * 17))) ** 6
    c = c.lerp(Vector((0.22, 0.55, 1.0)), rayon * lisse(0.12, 0.5, u) * 0.85)
    return c.lerp(Vector((0.45, 0.70, 1.0)), lisse(0.93, 1.0, u))


def encrier_poisson(graine=28):
    g = random.Random(graine)
    bpy.context.scene.cycles.transparent_max_bounces = 40
    R = O._racine('encrier_poisson')
    vo, orr = M.metal('vieilor', 0.22), or_()
    cris = verre_lisible('cristal_encre', (0.93, 0.96, 1.0), (0.55, 0.70, 1.0), 0.7, 1.0)
    # cristal taillé à huit pans
    pr = [(0.001, 0.0), (0.100, 0.0), (0.118, 0.018), (0.118, 0.078), (0.092, 0.104), (0.046, 0.112), (0.044, 0.122)]
    v, f = [], []
    n8 = 8
    for r, z in pr:
        for j in range(n8):
            a = TAU * (j + 0.5) / n8
            v.append((r * math.cos(a), r * math.sin(a), z))
    for i in range(len(pr) - 1):
        for j in range(n8):
            a, b = i * n8 + j, i * n8 + (j + 1) % n8
            f.append((a, b, b + n8, a + n8))
    O._maille('cristal', v, f, cris, R, lisse=False, recalc=False).visible_shadow = False
    arete = lum('arete', (0.55, 0.72, 1.0), 0.35)
    for j in range(n8):
        a = TAU * (j + 0.5) / n8
        tube_pts = [(r * math.cos(a), r * math.sin(a), z) for r, z in pr[1:6]]
        for p0, p1 in zip(tube_pts, tube_pts[1:]):
            tube(R, arete, [p0, p1], 0.0009, 2, 5)
    for r, z in pr[1:6]:
        for j in range(n8):
            a, b = TAU * (j + 0.5) / n8, TAU * (j + 1.5) / n8
            tube(R, arete, [(r * math.cos(a), r * math.sin(a), z), (r * math.cos(b), r * math.sin(b), z)], 0.0008, 2, 5)
    encre = pbr('encre', (0.002, 0.006, 0.10), 0.03, 0.4, Emission_Color=(0.004, 0.02, 0.45, 1), Emission_Strength=0.22,
                Coat_Weight=1.0)
    ev, ef = [], []
    for r, z in ((0.094, 0.010), (0.108, 0.022), (0.108, 0.070)):
        for j in range(n8):
            a = TAU * (j + 0.5) / n8
            ev.append((r * math.cos(a), r * math.sin(a), z))
    ef = [(i * 8 + j, i * 8 + (j + 1) % 8, (i + 1) * 8 + (j + 1) % 8, (i + 1) * 8 + j) for i in range(2) for j in range(8)]
    ef += [tuple(range(16, 24))]
    O._maille('encre', ev, ef, encre, R, lisse=False, recalc=False)
    O._tour(R, vo, [(0.046, 0.118), (0.052, 0.122), (0.050, 0.140), (0.055, 0.146), (0.044, 0.148), (0.040, 0.140)], 64,
            fond=False, angle=30)
    for z in (0.124, 0.142):
        O._anneau(R, orr, 0.052, 0.003, 0.005, (0, 0, z), seg=72)
    for i in range(20):
        a = TAU * i / 20
        boule(R, orr, 0.0046, (0.052 * math.cos(a), 0.052 * math.sin(a), 0.133), 8)
    O._tour(R, encre, [(0.001, 0.136), (0.044, 0.136)], 48, fond=False)
    # bouchon ouvert, sur le côté
    B = pivot(R, (-0.052, 0.0, 0.144))
    B.rotation_euler = (0, math.radians(-112), 0)
    O._tour(B, vo, [(0.052, 0.0), (0.056, 0.006), (0.050, 0.012), (0.044, 0.006)], 48, (-0.054, 0, 0), fond=False)
    O._tour(B, cris, [(0.046, 0.008), (0.040, 0.022), (0.014, 0.032), (0.001, 0.033)], 8, (-0.054, 0, 0), angle=15)
    for j in range(8):
        a = TAU * j / 8
        tube(B, arete, [(-0.054 + 0.046 * math.cos(a), 0.046 * math.sin(a), 0.009), (-0.054, 0, 0.033)], 0.0009, 2, 5)
    voile = _voile_encre()
    corps = pbr('encre_corps', (0.006, 0.030, 0.35), 0.14, 0.75, Emission_Color=(0.005, 0.05, 0.6, 1), Emission_Strength=0.28,
                Coat_Weight=1.0)
    P = piece(R, 'poisson', (0, 0, 0.30))
    st = []
    for x, w, h, c in ((-0.078, 0.001, 0.002, 0.000), (-0.068, 0.010, 0.014, 0.001), (-0.050, 0.019, 0.028, 0.002),
                       (-0.026, 0.021, 0.034, 0.002), (0.000, 0.018, 0.030, 0.000), (0.026, 0.011, 0.020, -0.002),
                       (0.048, 0.005, 0.011, -0.003), (0.062, 0.002, 0.008, -0.002)):
        st.append((x, w, c - h, c + h))
    loft(P, corps, st, 40, 'corps_encre', 80)
    for s in (-1, 1):
        boule(P, pbr('oeil_encre_b', (0.55, 0.70, 0.9), 0.1, Emission_Color=(0.4, 0.6, 1, 1), Emission_Strength=0.6), 0.0082,
              (-0.057, s * 0.0145, 0.008), 20, (1, 0.5, 1))
        boule(P, pbr('oeil', (0.005, 0.004, 0.004), 0.05), 0.0052, (-0.0578, s * 0.0180, 0.008), 16)
        boule(P, lum('reflet', (1, 1, 1), 2), 0.0014, (-0.060, s * 0.023, 0.0105), 8)
        for k in range(5):
            x = -0.040 + 0.014 * k
            tube(P, lum('ecaille_encre', (0.10, 0.32, 1.0), 1.0),
                 [(x, s * 0.0205, 0.022 - 0.001 * k), (x + 0.007, s * 0.0222, 0.002), (x, s * 0.0205, -0.018)], [0.0002, 0.0009, 0.0002], 10, 4)
    for nom_ in ('queue', 'dorsale', 'ventrale', 'pec_g', 'pec_d', 'barbe'):
        vide_maille(P, nom_)['piece'] = nom_
    J = vide_maille(R, 'jet')
    J['piece'] = 'jet'
    G = piece(R, 'gouttes')
    for i in range(46):
        boule(G, corps, g.uniform(0.0022, 0.0062), (0, 0, 0), 12)['k'] = i
    lampe(R, (0, -0.07, 0.06), 0.06, (0.25, 0.45, 1.0), 0.02)
    lampe(P, (0, -0.10, 0.05), 0.12, (0.45, 0.6, 1.0), 0.03)
    return R


def encrier_poisson_action(R, n):
    p = parties(R)
    voile = bpy.data.materials['f_encre_voile']
    nait = lambda t: lisse(0.06, 0.34, t) - lisse(0.78, 0.96, t)

    def eventail(o, t, base0, base1, a0, a1, long, ondes, y0, amp, nu=22, nv=30, chute=0.0):
        """Voile : de la ligne d'attache (base0-base1) vers des rayons d'angle a0..a1 (plan XZ)."""
        v, f, lu, col = [], [], [], []
        b0, b1 = Vector(base0), Vector(base1)
        for j in range(nv + 1):
            w = j / nv
            a = a0 + (a1 - a0) * w
            l = long(w)
            dr = Vector((math.cos(a), 0, math.sin(a)))
            for i in range(nu + 1):
                u = i / nu
                q = b0.lerp(b1, w) + dr * l * u
                q.y = y0 * (1 + u) + amp * u ** 1.2 * math.sin(ondes * w * 3.14 + u * 5.0 - TAU * 3 * t) \
                    + 0.3 * amp * u * math.sin(23 * w + TAU * 2 * t)
                q += Vector((0.22 * amp * math.sin(u * 7 - TAU * 3 * t + w * 5), 0,
                             0.35 * amp * math.sin(u * 6 - TAU * 3 * t + w * 9))) * u
                q.z -= chute * u * u
                v.append(q)
                lu.append(u)
                col.append(_teinte_encre(u, w))
        for j in range(nv):
            for i in range(nu):
                k = j * (nu + 1) + i
                f.append((k, k + 1, k + nu + 2, k + nu + 1))
        _me(o, v, f, voile, True, col, lu)

    def maj(t):
        s = max(0.001, nait(t))
        eventail(p['queue'], t, (0.056, 0, 0.006), (0.056, 0, -0.012), 1.05, -1.15,
                 lambda w: 0.125 + 0.045 * w + 0.014 * math.sin(w * 31) + 0.012 * math.sin(w * 11), 3, 0, 0.032, 30, 60, 0.050)
        eventail(p['dorsale'], t, (-0.038, 0, 0.030), (0.034, 0, 0.014), 1.85, 0.40,
                 lambda w: 0.055 + 0.085 * w ** 1.4 + 0.007 * math.sin(w * 37), 2, 0, 0.022, 24, 36, 0.018)
        eventail(p['ventrale'], t, (-0.030, 0, -0.026), (0.040, 0, -0.012), -1.80, -0.55,
                 lambda w: 0.060 + 0.090 * w + 0.010 * math.sin(w * 40), 2, 0, 0.022, 24, 36, 0.022)
        for c, y in (('pec_g', -0.021), ('pec_d', 0.021)):
            eventail(p[c], t + (0.17 if y > 0 else 0), (-0.032, 0, -0.002), (-0.028, 0, -0.018), -0.35, -1.25,
                     lambda w: 0.048 + 0.012 * math.sin(math.pi * w), 1, y, 0.010 * (1 if y > 0 else -1), 12, 10)
        eventail(p['barbe'], t, (-0.052, 0, -0.022), (-0.040, 0, -0.028), -1.75, -1.35, lambda w: 0.044, 1, 0, 0.006, 10, 6)
        c = Vector((-0.020 + 0.018 * math.sin(TAU * t), -0.005, 0.150 + 0.155 * s ** 0.7 + 0.010 * math.sin(TAU * 2 * t)))
        P = p['poisson']
        P.location = c
        P.rotation_euler = (0, -0.28 + 0.14 * math.sin(TAU * 2 * t + 1), 0.22 * math.sin(TAU * t))
        P.scale = (s, s, s)
        # le jet d'encre qui le relie à l'encrier
        pied = Vector((0, 0, 0.138))
        queue = c + Vector((0.045, 0, -0.030)) * s
        v, f = [], []
        coupe = lisse(0.40, 0.52, t) - lisse(0.70, 0.80, t)
        pts = []
        for k in range(25):
            u = k / 24 * (1 - 0.8 * coupe)
            q = pied.lerp(queue, u) + Vector((0.040 * math.sin(math.pi * u) * math.cos(u * 5 - TAU * 2 * t),
                                              0.024 * math.sin(math.pi * u) * math.sin(u * 7 - TAU * 2 * t), 0))
            pts.append(q)
        O._tube_data(v, f, pts, [0.027, 0.011, 0.0065, 0.010 * (1 - coupe) + 0.001], 14, True)
        _me(p['jet'], v, f, bpy.data.materials['f_encre_corps'])
        for o in p['gouttes'].children:
            k = o['k']
            a = TAU * (t + k * 0.381)
            if k < 16:       # autour de l'encrier, jaillissement
                u = (2 * t + k / 16) % 1
                q = Vector((0.075 * u * math.cos(k * 2.4), 0.06 * u * math.sin(k * 2.4), 0.142 + 0.14 * u * (1 - u) * (1 + k % 3 / 2)))
                e = math.sin(math.pi * u)
            else:            # en couronne autour du poisson
                r = 0.105 + 0.065 * ((k * 0.618) % 1)
                q = c + Vector((r * math.cos(a), 0.05 * math.sin(a * 2), r * 0.85 * math.sin(a))) * s
                e = s * (0.4 + 0.6 * math.sin(TAU * 2 * t + k) ** 2)
            o.location = q
            o.scale = (max(0.001, e),) * 3
    maj(0.5)
    return maj


# ---------------------------------------------------------------- 29. la lanterne à méduse

def lanterne_meduse(graine=29):
    g = random.Random(graine)
    bpy.context.scene.cycles.transparent_max_bounces = 40
    R = O._racine('lanterne_meduse')
    vo, orr, lt = M.metal('vieilor', 0.24), or_(), M.metal('laiton', 0.22)
    H0, H1, RL = 0.052, 0.310, 0.108

    def hexa(profil, mat, nom, angle=20):
        return O._tour(R, mat, profil, 6, (0, 0, 0), rot=(0, 0, math.pi / 6 * 0), fond=True, angle=angle, nom=nom)
    hexa([(0.001, 0.012), (0.132, 0.012), (0.138, 0.020), (0.118, 0.032), (0.122, 0.046), (0.114, 0.054), (0.001, 0.054)], vo, 'socle')
    hexa([(0.001, H1), (0.114, H1), (0.122, H1 + 0.008), (0.116, H1 + 0.022), (0.084, H1 + 0.040), (0.050, H1 + 0.052),
          (0.046, H1 + 0.058), (0.001, H1 + 0.060)], vo, 'toit')
    O._tour(R, lt, [(0.044, H1 + 0.058), (0.042, H1 + 0.078), (0.052, H1 + 0.082), (0.036, H1 + 0.096), (0.012, H1 + 0.104),
                    (0.012, H1 + 0.112), (0.001, H1 + 0.114)], 32, angle=30)
    trou = pbr('trou_serrure', (0.002, 0.001, 0.0005), 0.9)
    for i in range(12):
        a = TAU * i / 12
        boule(R, trou, 0.0065, (0.0425 * math.cos(a), 0.0425 * math.sin(a), H1 + 0.068), 10, (1, 1, 1.2))
    O._anneau(R, lt, 0.034, 0.008, 0.008, (0, 0, H1 + 0.142), (math.pi / 2, 0, 0), 48)
    for k in range(6):
        a = TAU * k / 6
        d = Vector((math.cos(a), math.sin(a), 0))
        boule(R, lt, 0.015, d * 0.122 + Vector((0, 0, 0.010)), 14)
        tube(R, vo, [d * RL + Vector((0, 0, H0)), d * RL + Vector((0, 0, H1))], 0.0068, 2, 8)
        for z in (H0 + 0.008, H1 - 0.008):
            boule(R, orr, 0.0095, d * RL + Vector((0, 0, z)), 10)
        boule(R, orr, 0.0068, d * 0.119 + Vector((0, 0, H1 + 0.012)), 8)
        a2 = TAU * (k + 1) / 6
        d2 = Vector((math.cos(a2), math.sin(a2), 0))
        m_ = (d + d2) / 2
        for z, s in ((H0, 1), (H1, -1)):
            tube(R, vo, [d * RL + Vector((0, 0, z)), d2 * RL + Vector((0, 0, z))], 0.0055, 2, 8)
            for q, r_ in ((d, d2), (d2, d)):
                tube(R, orr, [q.lerp(r_, 0.03) * RL + Vector((0, 0, z + s * 0.036)), q.lerp(r_, 0.14) * RL + Vector((0, 0, z + s * 0.012)),
                              q.lerp(r_, 0.34) * RL + Vector((0, 0, z + s * 0.010)), q.lerp(r_, 0.30) * RL + Vector((0, 0, z + s * 0.022))],
                     [0.0028, 0.0007], 20, 6)
        boule(R, orr, 0.0052, m_ * RL + Vector((0, 0, H1 - 0.010)), 8)
        boule(R, orr, 0.0052, m_ * 0.122 + Vector((0, 0, 0.026)), 8)
    vitre = verre_lisible('vitre_lant', (0.96, 0.98, 1.0), (0.45, 0.65, 1.0), 0.25, 0.55)
    O._tour(R, vitre, [(RL - 0.003, H0), (RL - 0.003, H1)], 6, fond=False, angle=20).visible_shadow = False
    # la méduse
    def gelee(nom, c0, c1, f0, f1, alpha):
        m, nt, b = M._nouvelle('f_gel_' + nom)
        if nt is None:
            return m
        nt.nodes.remove(b)
        lw = M._n(nt, 'ShaderNodeLayerWeight')
        lw.inputs['Blend'].default_value = 0.5
        col = M._rampe(nt, lw.outputs['Facing'], ((0.15, c0), (0.85, c1)))
        em = M._n(nt, 'ShaderNodeEmission', name='em')
        nt.links.new(col, em.inputs['Color'])
        gain = M._n(nt, 'ShaderNodeValue', name='gain')
        gain.outputs[0].default_value = 1.0
        nt.links.new(_maths(nt, 'MULTIPLY', _maths(nt, 'ADD', f0, _maths(nt, 'MULTIPLY', _maths(
            nt, 'POWER', lw.outputs['Facing'], 2), f1)), gain.outputs[0]), em.inputs['Strength'])
        tr = M._n(nt, 'ShaderNodeBsdfTransparent')
        tr.inputs['Color'].default_value = (alpha, alpha, alpha, 1)
        add = M._n(nt, 'ShaderNodeAddShader')
        nt.links.new(tr.outputs[0], add.inputs[0])
        nt.links.new(em.outputs[0], add.inputs[1])
        nt.links.new(add.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
        return m
    rose = gelee('rose', (1.0, 0.06, 0.28), (0.02, 0.85, 0.90), 0.16, 0.95, 0.80)
    bras = gelee('bras', (1.0, 0.10, 0.35), (1.0, 0.40, 0.65), 0.35, 0.8, 0.75)
    film = gelee('fil_med', (0.10, 0.75, 1.0), (0.5, 0.9, 1.0), 0.9, 0.6, 0.9)
    petit = [('grande', 1.0), ('petite', 0.42)]
    for nom_, e in petit:
        J = piece(R, 'med_' + nom_, (0, 0, 0.23))
        for s in ('cloche', 'coeur', 'bras', 'fils'):
            vide_maille(J, nom_ + '_' + s)['piece'] = nom_ + '_' + s
    P = piece(R, 'plancton')
    for i in range(60):
        o = grains(P, lum('plancton', (0.25, 0.9, 1.0), 2.6), 1, 0.0017, lambda g_, k: (0, 0, 0), g, 'pl%02d' % i)[0]
        o['k'] = i
    lampe(R, (0, -0.02, 0.22), 0.25, (1.0, 0.25, 0.55), 0.03)['piece'] = 'lueur_m'
    lampe(R, (0, -0.02, 0.09), 0.08, (0.2, 0.75, 1.0), 0.03)
    return R


def lanterne_meduse_action(R, n):
    p = parties(R)
    mats = {k: bpy.data.materials['f_gel_' + k] for k in ('rose', 'bras', 'fil_med')}

    def meduse(nom, t, e, ph):
        bat = math.sin(TAU * 3 * t + ph)          # la cloche pulse
        rx = 0.066 * (1 - 0.13 * bat) * e
        hz = 0.050 * (1 + 0.16 * bat) * e
        na, nr = 64, 18
        for cle, ech_, mat in (('cloche', 1.0, mats['rose']), ('coeur', 0.52, mats['bras'])):
            v, f = [], []
            for i in range(nr + 1):
                u = i / nr
                ang = u * math.radians(108)
                for j in range(na):
                    a = TAU * j / na
                    fest = 1 + (0.06 * math.cos(a * 16) + 0.03 * math.cos(a * 8)) * u ** 4
                    r = rx * math.sin(ang) * fest * ech_
                    z = hz * math.cos(ang) * ech_ - (0.006 * e * math.cos(a * 16) * u ** 6)
                    v.append((r * math.cos(a), r * math.sin(a), z + (0.006 * e if cle == 'coeur' else 0)))
            for i in range(nr):
                for j in range(na):
                    a, b = i * na + j, i * na + (j + 1) % na
                    f.append((a, b, b + na, a + na))
            if cle == 'cloche':      # les canaux rayonnants
                for k in range(16):
                    a = TAU * k / 16
                    pts = [Vector((rx * math.sin(q) * math.cos(a) * 1.012, rx * math.sin(q) * math.sin(a) * 1.012, hz * math.cos(q) * 1.012))
                           for q in [math.radians(108) * i / 12 for i in range(1, 13)]]
                    O._tube_data(v, f, pts, [0.0002 * e, 0.0011 * e], 5, False)
            _me(p[nom + '_' + cle], v, f, mat)
        bas = hz * math.cos(math.radians(108))
        v, f = [], []
        for k in range(5):                       # les bras frisés
            a = TAU * k / 5 + 0.4
            long = (0.115 + 0.02 * math.sin(k * 3)) * e
            nl = 30
            base = len(v)
            for i in range(nl + 1):
                u = i / nl
                c = Vector((0.020 * e * math.cos(a) * (1 - u * 0.4) + 0.020 * e * u * math.sin(u * 7 - TAU * 3 * t + k),
                            0.020 * e * math.sin(a) * (1 - u * 0.4) + 0.016 * e * u * math.cos(u * 6 - TAU * 3 * t + k * 2),
                            0.012 * e - long * u))
                lg = 0.014 * e * math.sin(math.pi * min(0.97, 0.1 + 0.9 * u)) ** 0.7
                tr = Vector((math.cos(a + 1.57 + u * 5), math.sin(a + 1.57 + u * 5), 0))
                frise = math.sin(u * 44 + k - TAU * 4 * t)
                v += [c + tr * lg + Vector((0, 0, 0.005 * e * frise)), c, c - tr * lg - Vector((0, 0, 0.005 * e * frise))]
            for i in range(nl):
                q = base + i * 3
                f += [(q, q + 1, q + 4, q + 3), (q + 1, q + 2, q + 5, q + 4)]
        _me(p[nom + '_bras'], v, f, mats['bras'])
        v, f = [], []
        for k in range(22):                      # les longs filaments
            a = TAU * k / 22
            long = (0.115 + 0.060 * ((k * 0.618) % 1)) * e
            pts = []
            for i in range(24):
                u = i / 23
                r = rx * (0.93 - 0.40 * u + 0.25 * math.sin(math.pi * u) * math.sin(TAU * 3 * t + ph - 1.2))
                w = 0.011 * e * u * math.sin(u * 11 - TAU * 3 * t + k * 2.1)
                pts.append(Vector((r * math.cos(a) - w * math.sin(a), r * math.sin(a) + w * math.cos(a), bas - long * u)))
            O._tube_data(v, f, pts, [0.00085 * e, 0.0003 * e], 4, False)
        _me(p[nom + '_fils'], v, f, mats['fil_med'])
    eclat = lambda t: bosse(0.55, 0.78, t)
    ne = lambda t: lisse(0.60, 0.72, t) - lisse(0.90, 0.98, t)

    def maj(t):
        meduse('grande', t, 0.94, 0.0)
        z = 0.228 + 0.016 * math.sin(TAU * 3 * t - 0.9) + 0.006 * math.sin(TAU * t)
        J = p['med_grande']
        J.location = (0.008 * math.sin(TAU * t) - 0.008 * ne(t), 0, z)
        J.rotation_euler = (0.06 * math.sin(TAU * t), 0.20 * math.sin(TAU * t + 1.3), TAU * t)
        meduse('petite', t, 0.42, 2.0)
        s = max(0.001, ne(t))
        a = TAU * lisse(0.6, 0.95, t) - 2.4
        Q = p['med_petite']
        Q.location = (0.050 * math.cos(a), 0.050 * math.sin(a), 0.125 + 0.13 * lisse(0.6, 0.92, t))
        Q.rotation_euler = (0, 0.3 * math.cos(a), a)
        Q.scale = (s, s, s)
    maj(0.7)
    for k in ('rose', 'bras', 'fil_med'):
        anime_val(mats[k].node_tree.nodes['gain'].outputs[0], lambda t: 1 + 0.9 * eclat(t), n)
    anime(p['lueur_m'].data, 'energy', lambda t: 0.16 + 0.35 * eclat(t), n)
    for o in p['plancton'].children:
        k = o['k']

        def pos(t, k=k):
            a = k * 2.39996 + TAU * t
            r = 0.02 + 0.075 * ((k * 0.618) % 1)
            return (r * math.cos(a), r * math.sin(a), 0.066 + 0.23 * ((k * 0.381 + t) % 1))
        anime(o, 'location', pos, n)
        anime(o, 'scale', lambda t, k=k: [max(0.05, math.sin(TAU * (3 * t + k * 0.17)) ** 4 * (1 + eclat(t)))] * 3, n)
    return maj


# ---------------------------------------------------------------- 30. le parapluie sous lequel il neige

def parapluie_neige(graine=30):
    from mathutils import noise
    g = random.Random(graine)
    R = O._racine('parapluie_neige')
    orr, vo = or_(), M.metal('vieilor', 0.25)
    neige = grenu('neige', (0.80, 0.86, 0.96), 0.55, 0.6, 160, Subsurface_Weight=0.3, Subsurface_Scale=0.01,
                  Emission_Color=(0.25, 0.40, 0.75, 1), Emission_Strength=0.05, Sheen_Weight=0.4)
    soie = grenu('soie_nuit', (0.004, 0.015, 0.085), 0.40, 0.35, 420, Sheen_Weight=0.25, Sheen_Tint=(0.35, 0.55, 1.0, 1), Specular_IOR_Level=0.25)
    doublure = pbr('doublure', (0.02, 0.05, 0.16), 0.6, Emission_Color=(0.03, 0.09, 0.35, 1), Emission_Strength=0.35)
    bois = bois_vrai('manche', (0.035, 0.009, 0.002), (0.34, 0.11, 0.028), 'z', 9, 0.18, 0.15, False)
    # la butte de neige
    na, nr = 128, 34

    def sol(r, a):
        x, y = r * math.cos(a), r * math.sin(a)
        h = 0.046 * max(0, 1 - (r / 0.225) ** 2) ** 0.6 + 0.012 * noise.fractal(Vector((x, y, 0)) * 18, 0.8, 2, 4) * (1 - (r / 0.23) ** 4)
        return max(0.002, h)
    v, f = [], []
    for j in range(nr + 1):
        r = 0.225 * j / nr
        for i in range(na):
            a = TAU * i / na
            rr = r * (1 + 0.07 * noise.noise(Vector((math.cos(a) * 3, math.sin(a) * 3, 1))) * (j / nr))
            v.append((rr * math.cos(a), rr * math.sin(a), sol(r, a)))
    for j in range(nr):
        for i in range(na):
            a, b = j * na + i, j * na + (i + 1) % na
            f.append((a, a + na, b + na, b))
    O._maille('butte', v, f, neige, R, angle=80, recalc=False)
    O._tour(R, grenu('terre_t', (0.045, 0.025, 0.010), 0.9, 0.8, 100), [(0.001, -0.022), (0.205, -0.022), (0.228, 0.001)], 96)
    for i in range(16):
        a, r = g.uniform(0, TAU), g.uniform(0.05, 0.2)
        boule(R, neige, g.uniform(0.010, 0.026), (r * math.cos(a), r * math.sin(a), sol(r, a) - 0.004), 16, (1.2, 1, 0.6))
    # sapins, certains s'illuminent
    sapin = grenu('sapin', (0.012, 0.085, 0.040), 0.85, 0.8, 250)
    L_ = piece(R, 'guirlandes')
    couleurs = [lum('guirl%d' % i, c, 0.05) for i, c in enumerate(((1.0, 0.55, 0.08), (1.0, 0.08, 0.04), (0.10, 0.55, 1.0)))]
    for x, y, h in ((-0.150, -0.020, 0.100), (-0.110, 0.055, 0.130), (-0.055, 0.095, 0.085), (0.095, 0.070, 0.115),
                    (0.150, -0.005, 0.135), (0.120, -0.085, 0.075), (-0.095, -0.095, 0.060)):
        r = math.hypot(x, y)
        z0 = sol(r, math.atan2(y, x)) - 0.006
        tube(R, bois, [(x, y, z0), (x, y, z0 + h * 0.25)], 0.004, 2, 8)
        for k in range(5):
            z = z0 + h * (0.16 + 0.155 * k)
            rr = h * 0.27 * (1 - k * 0.16)
            O._tour(R, sapin, [(0.001, z + 0.002), (rr, z), (rr * 0.38, z + h * 0.13), (0.001, z + h * 0.25)], 24, (x, y, 0),
                    module=lambda t, i: 1 + 0.18 * math.sin(t * 11) * (i == 1), angle=35)
            O._tour(R, neige, [(rr * 0.86, z + h * 0.035), (rr * 0.40, z + h * 0.138), (0.001, z + h * 0.252)], 24, (x, y, 0),
                    module=lambda t, i: 1 + 0.18 * math.sin(t * 11) * (i == 0), angle=35)
        for i in range(14):
            u = i / 14
            a = u * 12 + x * 30
            rr = h * 0.27 * (1 - u * 0.85)
            boule(L_, couleurs[i % 3], 0.0054, (x + rr * math.cos(a), y + rr * math.sin(a), z0 + h * (0.17 + 0.72 * u)), 8)
    # le manche, planté un peu de biais
    M_ = piece(R, 'parapluie')
    tige = [(0.066, -0.040, 0.100), (0.070, -0.040, 0.070), (0.040, -0.040, 0.046), (0.012, -0.034, 0.070), (0.008, -0.028, 0.120),
            (0.000, 0.000, 0.300), (-0.008, 0.006, 0.430)]
    tube(M_, bois, tige, 0.0085, 80, 16)
    for z, x, y in ((0.125, 0.0065, -0.025), (0.255, 0.0027, -0.0085)):
        O._anneau(M_, orr, 0.0092, 0.014, 0.004, (x, y, z), seg=32)
    boule(M_, orr, 0.0105, tige[0], 14)
    # la toile : huit fuseaux, bord festonné
    T = piece(M_, 'toile', (-0.006, 0.005, 0.405))
    T.rotation_euler = (0, -0.05, 0)
    RB, NF = 0.215, 8

    def toile(a, u, k=1.0):
        """a : angle, u : 0 au sommet, 1 au bord."""
        f_ = (a / (TAU / NF)) % 1
        creux = math.sin(math.pi * f_)
        r = RB * math.sin(u * 1.35) / math.sin(1.35) * (1 - 0.05 * creux * u)
        z = 0.105 * (math.cos(u * 1.35) - math.cos(1.35)) / (1 - math.cos(1.35)) - 0.105 * 0.55
        z += 0.016 * creux * u ** 3 - 0.008 * creux * u * (1 - u)
        return Vector((r * k * math.cos(a), r * k * math.sin(a), z))
    nappe(T, soie, lambda u, v_: toile(TAU * v_, u), 20, NF * 16, 'toile_dessus')
    nappe(T, doublure, lambda u, v_: toile(TAU * v_, u, 0.992) + Vector((0, 0, -0.0045)), 20, NF * 16, 'toile_dessous')
    for i in range(NF):
        a = TAU * i / NF
        tube(T, orr, [toile(a, k / 10) + Vector((0, 0, 0.0015)) for k in range(11)], 0.0026, 24, 8)
        boule(T, orr, 0.0085, toile(a, 1.0) + Vector((0, 0, -0.006)), 14)
        tube(T, vo, [Vector((0, 0, -0.065)), toile(a, 0.62) + Vector((0, 0, -0.012))], 0.0022, 2, 6)
        tube(T, orr, [toile(a + TAU / NF * k / 12, 1.0) for k in range(13)], 0.0022, 24, 6)
        sur = lambda f_, u_, i=i: toile(TAU * (i + f_) / NF, u_) * 1.005 + Vector((0, 0, 0.002))
        liane = [sur(0.08 + 0.84 * k / 24, 0.80 + 0.055 * math.sin(TAU * 1.5 * k / 24)) for k in range(25)]
        tube(T, orr, liane, 0.0016, 60, 6)
        for k in range(2, 24, 3):
            u_ = 0.80 + 0.055 * math.sin(TAU * 1.5 * k / 24)
            f_ = 0.08 + 0.84 * k / 24
            for du, df in ((-0.065, 0.03), (0.062, -0.02)):
                p0, p1 = sur(f_, u_), sur(f_ + df, u_ + du)
                tube(T, orr, [p0, p0.lerp(p1, 0.5), p1], [0.0004, 0.0036, 0.0003], 8, 6)
        for k in range(6):
            boule(T, orr, 0.0045, sur(0.5 + 0.05 * math.cos(TAU * k / 6), 0.56 + 0.045 * math.sin(TAU * k / 6)), 8, (1, 1, 0.6))
        boule(T, orr, 0.0042, sur(0.5, 0.56), 8)
        tube(T, orr, [sur(f_, 0.955) for f_ in [k / 12 for k in range(13)]], 0.0013, 24, 5)
        for k in range(12):          # neige posée sur le haut
            q = g.random() * 0.40
            boule(T, neige, g.uniform(0.007, 0.016), toile(a + g.uniform(0, TAU / NF), q) + Vector((0, 0, 0.001)), 12, (1, 1, 0.42))
    boule(T, neige, 0.030, toile(0, 0) + Vector((0, 0, -0.002)), 20, (1, 1, 0.45))
    O._tour(T, orr, [(0.012, 0.058), (0.008, 0.070), (0.012, 0.078), (0.005, 0.090), (0.001, 0.105)], 24)
    # les flocons, uniquement sous la toile
    F = piece(R, 'flocons')
    fm = lum('flocon', (0.75, 0.85, 1.0), 1.5)
    me = bpy.data.meshes.new('flocon')
    v, fc = [], []
    for k in range(3):
        a = math.pi * k / 3
        d = Vector((math.cos(a), 0, math.sin(a))) * 0.0062
        w = Vector((-math.sin(a), 0, math.cos(a))) * 0.0008
        q = len(v)
        v += [d + w, d - w, -d - w, -d + w]
        fc.append((q, q + 1, q + 2, q + 3))
    me.from_pydata([tuple(q) for q in v], [], fc)
    me.materials.append(fm)
    for i in range(230):
        o = O._lier(bpy.data.objects.new('flocon', me))
        o.parent = F
        a, r = g.uniform(0, TAU), math.sqrt(g.random()) * 0.19
        o['x'], o['y'], o['d'], o['s'] = r * math.cos(a), r * math.sin(a), g.random(), g.uniform(0.35, 1.0)
    lampe(R, (0.0, -0.08, 0.24), 0.20, (0.45, 0.62, 1.0), 0.03)
    lampe(R, (0.0, -0.10, 0.10), 0.05, (1.0, 0.7, 0.35), 0.02)['piece'] = 'lueur_s'
    return R


def parapluie_neige_action(R, n):
    p = parties(R)
    anime(p['toile'], 'rotation_euler', lambda t: (0.03 * math.sin(TAU * t), -0.05 + 0.03 * math.cos(TAU * t), TAU * t), n)
    for o in p['flocons'].children:
        x, y, d, s = o['x'], o['y'], o['d'], o['s']

        def pos(t, x=x, y=y, d=d):
            u = (2 * t + d) % 1
            return (x + 0.012 * math.sin(TAU * (u * 2 + d * 7)), y + 0.010 * math.cos(TAU * (u * 2 + d * 5)), 0.372 - 0.335 * u)
        anime(o, 'location', pos, n)
        anime(o, 'scale', lambda t, d=d, s=s: [max(0.001, s * min(1, 5 * ((2 * t + d) % 1), 6 * (1 - (2 * t + d) % 1)))] * 3, n)
        anime(o, 'rotation_euler', lambda t, d=d: (0, TAU * (t + d), TAU * (2 * t + d)), n)
    for i in range(3):
        m = bpy.data.materials['f_guirl%d' % i]
        anime_val(force_de(m), lambda t, i=i: 0.05 + 5.0 * (lisse(0.22 + 0.08 * i, 0.28 + 0.08 * i, t) - lisse(0.84, 0.94, t))
                  * (0.7 + 0.3 * math.sin(TAU * (6 * t + i / 3)) ** 2), n)
    anime(p['lueur_s'].data, 'energy', lambda t: 0.001 + 0.10 * (lisse(0.3, 0.5, t) - lisse(0.84, 0.94, t)), n)


# ---------------------------------------------------------------- 31. la colombe de papier

def _pli(parent, mat, pts, faces, nom='pli'):
    return O._maille(nom, [Vector(q) for q in pts], faces, mat, parent, lisse=False, recalc=False)


def colombe(graine=31):
    g = random.Random(graine)
    R = O._racine('colombe')
    papier = grenu('papier', (0.86, 0.80, 0.66), 0.75, 0.35, 520, Sheen_Weight=0.4, Emission_Color=(0.9, 0.7, 0.45, 1),
                   Emission_Strength=0.025)
    trait = pbr('pli_papier', (0.52, 0.45, 0.32), 0.8)
    feutre = grenu('feutre', (0.0025, 0.0022, 0.0032), 0.55, 0.6, 420, Sheen_Weight=0.12, Sheen_Tint=(0.35, 0.4, 0.6, 1), Specular_IOR_Level=0.25)
    ruban = pbr('ruban_chapeau', (0.35, 0.006, 0.012), 0.24, Coat_Weight=0.4, Sheen_Weight=0.5, Sheen_Tint=(1, 0.2, 0.2, 1))
    O._tour(R, feutre, [(0.001, 0.004), (0.138, 0.002), (0.150, 0.010), (0.152, 0.022), (0.144, 0.023), (0.134, 0.015),
                        (0.092, 0.017), (0.088, 0.030), (0.084, 0.080), (0.086, 0.125), (0.094, 0.152), (0.090, 0.158),
                        (0.001, 0.155)], 96, angle=50)
    O._anneau(R, feutre, 0.149, 0.006, 0.006, (0, 0, 0.020), seg=128)
    O._tour(R, ruban, [(0.0895, 0.020), (0.0885, 0.032), (0.0865, 0.056)], 96, fond=False)
    O._boite(R, ruban, (0.028, 0.008, 0.040), (0.048, -0.076, 0.037), 0.003, rot=(0, 0, 0.55))
    trou = pbr('dans_chapeau', (0.001, 0.001, 0.001), 0.9, Specular_IOR_Level=0.0)
    # les oreilles : la surprise
    E = piece(R, 'oreilles', (0, 0, 0.06))
    poil = grenu('lapin', (0.82, 0.78, 0.72), 0.85, 0.7, 380, Sheen_Weight=0.8)
    rose = grenu('lapin_rose', (0.75, 0.24, 0.24), 0.8, 0.4, 300, Sheen_Weight=0.4)
    for s, cle in ((-1, 'oreille_g'), (1, 'oreille_d')):
        P = piece(E, cle, (s * 0.026, -0.022, 0.0))
        loin = [(0, 0, 0), (s * 0.004, 0, 0.060), (s * 0.014, 0, 0.115), (s * 0.022, 0, 0.150)]
        tube(P, poil, loin, [0.014, 0.022, 0.019, 0.004], 28, 20, aplati=0.42)
        tube(P, rose, [(s * 0.002, -0.008, 0.035), (s * 0.006, -0.009, 0.070), (s * 0.014, -0.008, 0.110), (s * 0.020, -0.006, 0.136)],
             [0.004, 0.0115, 0.010, 0.001], 24, 14, aplati=0.35)
    # la colombe (tête vers +X)
    C = piece(R, 'colombe', (0, -0.01, 0.235))
    s_ = 1.25
    V = lambda *c: Vector(c) * s_
    bec, tete, nuque, gorge, dos, ventre, croupe, dessous = (V(0.100, 0, 0.056), V(0.072, 0, 0.074), V(0.048, 0, 0.056),
                                                             V(0.060, 0, 0.032), V(0.000, 0, 0.026), V(0.014, 0, -0.038),
                                                             V(-0.052, 0, 0.004), V(-0.030, 0, -0.026))
    for y, sens in ((-0.018 * s_, 1), (0.018 * s_, -1)):
        flanc = Vector((0.006 * s_, y, -0.002 * s_))
        epaule = Vector((0.038 * s_, y * 0.75, 0.020 * s_))
        faces = [[tete, nuque, epaule], [tete, epaule, gorge], [tete, gorge, bec], [nuque, dos, epaule], [dos, flanc, epaule],
                 [epaule, flanc, gorge], [gorge, flanc, ventre], [dos, croupe, flanc], [croupe, dessous, flanc], [dessous, ventre, flanc]]
        for fc in faces:
            _pli(C, papier, fc, [(0, 1, 2) if sens > 0 else (2, 1, 0)])
            for a, b in zip(fc, fc[1:] + fc[:1]):
                tube(C, trait, [a, b], 0.00042, 2, 4)
        boule(C, pbr('oeil', (0.005, 0.004, 0.004), 0.05), 0.0028, Vector((0.076 * s_, y * 0.30, 0.066 * s_)), 10)
    for i in range(5):        # queue en éventail plié
        a = math.radians(150 + 14 * i)
        b = math.radians(150 + 14 * (i + 1))
        pied = croupe + V(0.008, 0, 0)
        p1 = pied + Vector((math.cos(a), 0, math.sin(a))) * 0.085 * s_ + Vector((0, (i - 2.5) * 0.007, 0))
        p2 = pied + Vector((math.cos(b), 0, math.sin(b))) * 0.070 * s_ + Vector((0, (i - 1.5) * 0.007, 0.0))
        _pli(C, papier, [pied, p1, p2 + Vector((0, 0.006 * (-1) ** i, 0))], [(0, 1, 2)])
        tube(C, trait, [pied, p1], 0.0005, 2, 4)
    for sens, cle in ((-1, 'aile_g'), (1, 'aile_d')):
        W = piece(C, cle, (0.014 * s_, sens * 0.012 * s_, 0.018 * s_))
        bord = [V(0.030, 0, 0.0), V(0.018, sens * 0.062, 0.010), V(-0.004, sens * 0.118, 0.004), V(-0.026, sens * 0.165, 0.000)]
        arr = [V(-0.028, 0, 0.0), V(-0.046, sens * 0.030, -0.004), V(-0.052, sens * 0.060, 0.002), V(-0.064, sens * 0.086, -0.006),
               V(-0.060, sens * 0.112, 0.002), V(-0.066, sens * 0.136, -0.006), V(-0.026, sens * 0.165, 0.000)]
        # plis en accordéon : des bandes alternativement relevées
        tout = [(bord[0], arr[0]), (bord[0].lerp(bord[1], 0.6), arr[1]), (bord[1], arr[2]), (bord[1].lerp(bord[2], 0.5), arr[3]),
                (bord[2], arr[4]), (bord[2].lerp(bord[3], 0.5), arr[5]), (bord[3], arr[6])]
        for i, ((a0, b0), (a1, b1)) in enumerate(zip(tout, tout[1:])):
            h0, h1 = Vector((0, 0, 0.008 * (i % 2) * s_)), Vector((0, 0, 0.008 * ((i + 1) % 2) * s_))
            _pli(W, papier, [a0 + h0, a1 + h1, b1 + h1, b0 + h0], [(0, 1, 2), (0, 2, 3)])
            tube(W, trait, [a1 + h1, b1 + h1], 0.00045, 2, 4)
        tube(W, trait, [q + Vector((0, 0, 0.001)) for q in bord], 0.0009, 24, 5)
    S = piece(R, 'confettis')
    mats = [or_etincelle(2.4), lum('conf_r', (1.0, 0.10, 0.12), 1.8), lum('conf_b', (0.15, 0.45, 1.0), 1.8)]
    for i in range(54):
        o = grains(S, mats[i % 3], 1, 0.0055, lambda g_, k: (0, 0, 0), g, 'co%02d' % i)[0]
        o['k'], o['hors_cadre'] = i, True
    return R


def _vol_colombe(t):
    u = lisse(0.16, 0.86, t)
    sort = lisse(0.16, 0.34, t) - lisse(0.68, 0.86, t)
    a = TAU * u
    return Vector((0.125 * math.sin(a), -0.01 + 0.07 * (1 - math.cos(a)) * 0.9, 0.235 + 0.075 * sort
                   + 0.018 * math.sin(TAU * 7 * t) * sort)), a, sort


def colombe_action(R, n):
    p = parties(R)
    anime(p['colombe'], 'location', lambda t: _vol_colombe(t)[0], n)
    anime(p['colombe'], 'rotation_euler', lambda t: (0.25 * math.sin(_vol_colombe(t)[1]), -0.22 * _vol_colombe(t)[2],
                                                     0.15 + _vol_colombe(t)[1]), n)
    bat = lambda t: math.sin(TAU * 7 * t)
    for s, c in ((-1, 'aile_g'), (1, 'aile_d')):
        anime(p[c], 'rotation_euler', lambda t, s=s: (s * (0.75 + 0.55 * bat(t) * (0.4 + 0.6 * _vol_colombe(t)[2])), 0,
                                                      s * 0.10 * bat(t)), n)
    sorties = lambda t: lisse(0.34, 0.50, t) - lisse(0.66, 0.76, t)
    anime(p['oreilles'], 'location', lambda t: (0, 0, 0.005 + 0.150 * sorties(t)), n)
    anime(p['oreilles'], 'scale', lambda t: (1, 1, 1) if sorties(t) > 0.02 else (0.001,) * 3, n)
    anime(p['oreille_g'], 'rotation_euler', lambda t: (0, -0.14 - 0.5 * bosse(0.54, 0.62, t), 0), n)
    anime(p['oreille_d'], 'rotation_euler', lambda t: (0, 0.14 + 0.10 * math.sin(TAU * 5 * t), 0), n)
    for o in p['confettis'].children:
        k = o['k']

        def pos(t, k=k):
            u = min(1, max(0, (t - 0.14) / 0.6))
            a = k * 2.39996 + u * 2
            r = 0.04 + 0.17 * u ** 0.6 * (0.3 + (k * 0.618) % 1)
            return (r * math.cos(a), r * math.sin(a) * 0.5, 0.17 + (0.08 + 0.26 * ((k * 0.381) % 1)) * u - 0.16 * u * u)
        anime(o, 'location', pos, n)
        anime(o, 'rotation_euler', lambda t, k=k: (TAU * 3 * t + k, TAU * 2 * t, k), n)
        anime(o, 'scale', lambda t: [max(0.001, math.sin(math.pi * min(1, max(0, (t - 0.14) / 0.6))) ** 0.5)] * 2 + [0.15], n)


# ---------------------------------------------------------------- 32. la boîte à double fond

def boite_secrete(graine=32):
    g = random.Random(graine)
    R = O._racine('boite_secrete')
    ch = tex_de('boite-secrete', 'marqueterie.webp')
    marq = tex_mat('marqueterie', ch, 0.34, relief=0.10, Coat_Weight=0.35, Coat_Roughness=0.12)
    cadre = bois_vrai('cadre_marq', (0.020, 0.004, 0.0015), (0.17, 0.040, 0.012), 'x', 8, 0.18, 0.1, False)
    lt, orr = M.metal('laiton', 0.18), or_()
    LX, LY = 0.30, 0.24

    def face(parent, origine, U, V_, lu, lv, uv0):
        origine, U, V_ = Vector(origine), Vector(U), Vector(V_)
        return grille_uv(parent, marq, lambda u, v: origine + U * (u - 0.5) * lu + V_ * (v - 0.5) * lv, 1, 1,
                         lambda u, v: (uv0[0] + uv0[2] * u, uv0[1] + uv0[3] * v), 'marq')

    def filets(par, pts, r=0.0028):
        for a, b in zip(pts, pts[1:] + pts[:1]):
            tube(par, lt, [a, b], r, 2, 8)
    for sx in (-1, 1):
        for sy in (-1, 1):
            boule(R, lt, 0.019, (sx * (LX / 2 - 0.012), sy * (LY / 2 - 0.012), 0.015), 18, (1, 1, 0.82))
    # étage du double fond : un cadre autour du tiroir
    z0, zt = 0.030, 0.076
    O._boite(R, cadre, (LX + 0.012, LY + 0.012, 0.010), (0, 0, z0), 0.003)
    for s in (-1, 1):
        O._boite(R, cadre, (0.020, LY, zt - z0), (s * (LX / 2 - 0.010), 0, (z0 + zt) / 2), 0.003)
    O._boite(R, cadre, (LX, 0.020, zt - z0), (0, LY / 2 - 0.010, (z0 + zt) / 2), 0.003)
    O._boite(R, cadre, (LX + 0.012, LY + 0.012, 0.010), (0, 0, zt), 0.003)
    # le corps
    z1, z2 = zt + 0.005, 0.190
    O._boite(R, cadre, (LX - 0.004, LY - 0.004, z2 - z1), (0, 0, (z1 + z2) / 2), 0.003)
    hm = z2 - z1 - 0.018
    face(R, (0, -LY / 2 + 0.001, (z1 + z2) / 2), (1, 0, 0), (0, 0, 1), LX - 0.020, hm, (0.0, 0.30, 1.0, 0.36))
    for s in (-1, 1):
        face(R, (s * (LX / 2 - 0.001), 0, (z1 + z2) / 2), (0, s, 0), (0, 0, 1), LY - 0.020, hm, (0.1, 0.32, 0.8, 0.36))
    for sx in (-1, 1):
        for sy in (-1, 1):
            tube(R, lt, [(sx * LX / 2, sy * LY / 2, z0), (sx * LX / 2, sy * LY / 2, z2)], 0.0055, 2, 10)
    for z in (z1 + 0.006, z2 - 0.004):
        filets(R, [(-LX / 2, -LY / 2, z), (LX / 2, -LY / 2, z), (LX / 2, LY / 2, z), (-LX / 2, LY / 2, z)])
    # couvercle
    C = piece(R, 'couvercle', (0, LY / 2, z2 + 0.002))
    O._boite(C, cadre, (LX + 0.022, LY + 0.022, 0.018), (0, -LY / 2, 0.009), 0.007, 3)
    O._boite(C, cadre, (LX - 0.012, LY - 0.012, 0.016), (0, -LY / 2, 0.022), 0.006, 3)
    dessus = face(C, (0, -LY / 2, 0.0306), (1, 0, 0), (0, 1, 0), LX - 0.028, LY - 0.028, (0.0, 0.08, 1.0, 0.84))
    dessus.data.materials[0] = tex_mat('marqueterie_mate', ch, 0.55, relief=0.10, Specular_IOR_Level=0.12)
    filets(C, [(-LX / 2 + 0.014, -LY + 0.014, 0.031), (LX / 2 - 0.014, -LY + 0.014, 0.031), (LX / 2 - 0.014, -0.014, 0.031),
               (-LX / 2 + 0.014, -0.014, 0.031)])
    filets(C, [(-LX / 2 - 0.011, -LY - 0.011, 0.009), (LX / 2 + 0.011, -LY - 0.011, 0.009), (LX / 2 + 0.011, 0.011, 0.009),
               (-LX / 2 - 0.011, 0.011, 0.009)], 0.0024)
    O._boite(R, orr, (0.026, 0.006, 0.030), (0, -LY / 2 - 0.003, z2 - 0.022), 0.003)
    boule(R, pbr('trou_serrure', (0.002, 0.001, 0.0005), 0.9), 0.0042, (0, -LY / 2 - 0.007, z2 - 0.022), 10, (1, 0.5, 1.5))
    # le tiroir secret
    T = piece(R, 'tiroir', (0, 0, 0))
    lx, ly = LX - 0.046, LY - 0.036
    O._boite(T, cadre, (lx, ly, 0.005), (0, 0, z0 + 0.008), 0.001)
    for s in (-1, 1):
        O._boite(T, cadre, (0.007, ly, 0.028), (s * (lx / 2 - 0.0035), 0, z0 + 0.022), 0.0015)
    O._boite(T, cadre, (lx, 0.007, 0.028), (0, ly / 2 - 0.0035, z0 + 0.022), 0.0015)
    O._boite(T, cadre, (lx + 0.006, 0.012, 0.032), (0, -LY / 2 + 0.005, z0 + 0.023), 0.0035)
    face(T, (0, -LY / 2 - 0.0015, z0 + 0.023), (1, 0, 0), (0, 0, 1), lx - 0.016, 0.018, (0.0, 0.46, 1.0, 0.08))
    boule(T, orr, 0.0095, (0, -LY / 2 - 0.009, z0 + 0.023), 16, (1, 0.8, 1))
    nuit = pbr('violet_fond', (0.05, 0.004, 0.10), 0.9, Emission_Color=(0.24, 0.005, 1.0, 1), Emission_Strength=0.16)
    O._boite(T, nuit, (lx - 0.022, ly - 0.022, 0.002), (0, 0, z0 + 0.012), 0)
    L = lampe(T, (0, -0.03, z0 + 0.04), 0.06, (0.55, 0.15, 1.0), 0.03)
    L['piece'] = 'violette'
    # la petite clé
    K = piece(R, 'cle', (0, -0.16, 0.06))
    orc = pbr('cle_or', (1.0, 0.68, 0.18), 0.16, 1.0, Emission_Color=(1.0, 0.5, 0.05, 1), Emission_Strength=0.12)
    tube(K, orc, [(0, 0, -0.030), (0, 0, 0.032)], 0.0046, 2, 12)
    for c, r_ in (((0, 0, 0.056), 0.013), ((-0.016, 0, 0.040), 0.010), ((0.016, 0, 0.040), 0.010)):
        tube(K, orc, [(c[0] + r_ * math.cos(TAU * i / 12), 0, c[2] + r_ * math.sin(TAU * i / 12)) for i in range(13)], 0.0036, 36, 8)
    for z, l in ((-0.028, 0.019), (-0.014, 0.012)):
        O._boite(K, orc, (l, 0.006, 0.0075), (l / 2, 0, z), 0.0012)
    O._anneau(K, orc, 0.0062, 0.005, 0.003, (0, 0, 0.026), seg=24)
    E = piece(R, 'volutes')
    for i in range(110):
        o = grains(E, lum('violet_grain', (0.55, 0.14, 1.0), 4.0) if i % 4 else or_etincelle(3.0), 1, 0.0027,
                   lambda g_, k: (0, 0, 0), g, 'bs%02d' % i)[0]
        o['k'] = i
    V_ = piece(R, 'rubans_v')
    for i in range(3):
        vide_maille(V_, 'ruban_v%d' % i)['k'] = i
    return R


def boite_secrete_action(R, n):
    p = parties(R)
    ouv = lambda t: 0.10 * bosse(0.02, 0.12, t) + (lisse(0.16, 0.36, t) - lisse(0.80, 0.95, t))
    anime(p['tiroir'], 'location', lambda t: (0, -0.115 * ouv(t), 0), n)
    anime(p['couvercle'], 'rotation_euler', lambda t: (-0.16 * bosse(0.46, 0.60, t), 0, 0), n)
    anime(p['violette'].data, 'energy', lambda t: 0.005 + 0.12 * ouv(t), n)
    vol = lambda t: lisse(0.34, 0.54, t) - lisse(0.68, 0.84, t)
    def ou(t):
        v = vol(t)
        return Vector((0.02 * math.sin(TAU * t) * v, -0.120 - 0.015 * ouv(t) - 0.075 * v, 0.050 + 0.215 * v
                       + 0.006 * math.sin(TAU * 4 * t) * v))
    anime(p['cle'], 'location', ou, n)
    anime(p['cle'], 'rotation_euler', lambda t: (0, math.pi / 2 * (1 - vol(t)) + 0.2 * vol(t), TAU * 2 * lisse(0.40, 0.82, t)), n)
    anime(p['cle'], 'scale', lambda t: [max(0.001, lisse(0.28, 0.36, t) - lisse(0.82, 0.88, t))] * 3, n)
    m = lum('violet_ruban', (0.30, 0.015, 1.0), 1.5)
    rubans = list(p['rubans_v'].children)

    def maj(t):
        a_ = ouv(t) * (lisse(0.24, 0.40, t) - lisse(0.76, 0.90, t))
        fin = ou(t)
        depart = Vector((0, -0.10 - 0.10 * ouv(t), 0.062))
        for o in rubans:
            k = o['k']
            v, f = [], []
            if a_ > 0.02:
                pts = []
                for i in range(40):
                    u = i / 39
                    c = depart.lerp(fin + Vector((0, 0, -0.02)), u)
                    r = (0.012 + 0.040 * math.sin(math.pi * u)) * a_
                    q = u * 8 + k * TAU / 3 - TAU * 3 * t
                    pts.append(c + Vector((r * math.cos(q) * 1.6, r * math.sin(q) * 0.6, 0)))
                O._tube_data(v, f, pts, [0.00005, 0.0028 * a_, 0.00005], 6, False)
            _me(o, v, f, m)
    maj(0.6)
    for o in p['volutes'].children:
        k = o['k']

        def pos(t, k=k):
            u = (2 * t + k / 110) % 1
            a = k * 2.39996 + u * 5
            r = 0.02 + 0.10 * u * (0.4 + (k * 0.618) % 1)
            if k < 70:
                return (r * 1.5 * math.cos(a), -0.12 - 0.08 * ouv(t) + r * 0.5 * math.sin(a), 0.055 + 0.22 * u * ((k * 0.381) % 1 + 0.2))
            q = ou(t - 0.02 - (k - 70) * 0.004)
            return q + Vector((0.018 * math.sin(k * 7), 0.012 * math.cos(k * 5), 0.018 * math.sin(k * 3) - 0.02))
        anime(o, 'location', pos, n)
        anime(o, 'scale', lambda t, k=k: [max(0.001, ouv(t) * math.sin(math.pi * ((2 * t + k / 110) % 1))
                                              * (1 if k < 70 else vol(t) * 2))] * 3, n)
    return maj


# ---------------------------------------------------------------- fiches

def _f(fonction, etiquette, famille, boucle, son, effet, lieu, t, az=18, el=14, images=30, cadence=12, **opt):
    return dict(opt, fonction=fonction, etiquette=etiquette, famille=famille, boucle=boucle, son=son, effet=effet,
                lieu=lieu, t=t, az=az, el=el, images=images, cadence=cadence)


FICHES = {
    'soulier': _f('soulier', 'La chaussure ailée bat des ailes.', 'merveille', 'boucle',
                  'froissement de plumes, grelots', 'sillage d\'étincelles dorées', 'la vitrine', 0.03, 8, 12, expo=-0.25),
    'tiroir-galaxie': _f('tiroir_galaxie', 'Le tiroir du bas contient la nuit entière. Refermez doucement.',
                         'insolite', 'boucle', 'bois qui glisse, souffle cristallin', 'étoile filante',
                         'le mur de tiroirs', 0.52, 20, 47, expo=-0.15),
    'boite-musique-cygne': _f('boite_musique', 'Trois notes de boîte à musique.', 'boite-musique', 'boucle',
                              'trois notes de peigne d\'acier', 'notes lumineuses', 'la vitrine', 0.70, 20, 24, expo=-0.25),
    'boule-cristal': _f('boule_cristal', 'Dans la boule de verre, une lueur turquoise.', 'merveille', 'boucle',
                        'bourdon grave et verre frotté', 'lueur turquoise, poisson d\'or', 'l\'étagère des jeux',
                        0.42, 0, 10, expo=-0.35),
    'manege': _f('manege', 'Le petit manège de chevaux tourne.', 'merveille', 'boucle',
                 'orgue de Barbarie lointain', 'poussière d\'or du cheval qui s\'échappe', 'l\'étagère des jeux',
                 0.53, 14, 10, 36, 10),
    'singe': _f('singe', 'Le singe frappe ses cymbales !', 'merveille', 'boucle', 'trois coups de cymbales',
                'éclats dorés', 'l\'étagère des jeux', 0.57, 10, 8),
    'maison': _f('maison', 'Quelqu\'un vient d\'allumer. Le chat jure que ce n\'est pas lui.', 'insolite', 'boucle',
                 'cinq petits clics, une porte qui grince, un miaulement', 'fumée, fenêtres qui s\'allument',
                 'le rayon des jouets', 0.66, 14, 14, 36, 10),
    'toupie': _f('toupie', 'La toupie tourne sur sa pointe.', 'merveille', 'boucle',
                 'vrombissement qui ralentit, puis un « hop »', 'gerbe d\'étincelles', 'l\'étagère des jeux',
                 0.04, 10, 18, marge=1.0),
    'bocal-billes': _f('bocal_billes', 'Les billes de verre s\'allument.', 'merveille', 'boucle',
                       'tintements en cascade, puis « pop »', 'vague de couleurs, une bille qui saute', 'la vitrine',
                       0.64, 8, 14, 36, 12, expo=-0.2),
    'grande-bille': _f('grande_bille', 'La grande bille tourbillon.', 'bille', 'boucle', 'sifflement qui monte',
                       'elle lévite, anneau d\'étincelles', 'le champ de bataille du parquet', 0.52, 0, 12, expo=-0.25),
    'robot': _f('robot', 'Le robot remonte sa clé… bip.', 'merveille', 'boucle', 'crans de ressort, « bip bip »',
                'tête à ressort, ondes du bip', 'l\'étagère des jeux', 0.70, 28, 10, 36, 11),
    'sablier': _f('sablier', 'Le sable coule… puis se ravise, et remonte.', 'merveille', 'boucle',
                  'grésillement de sable, puis le même à l\'envers', 'grains d\'or', 'la table de magie', 0.32, 0, 10,
                  36, 10, expo=-0.3),
    'globe': _f('globe', 'Le globe doré tourne doucement. Une nef en fait le tour.', 'merveille', 'boucle',
                'vagues très lointaines', 'villes qui s\'allument, sillage d\'or', 'la vitrine', 0.72, 0, 12, 36, 9),
    'fiole': _f('fiole', 'La fiole bouillonne.', 'merveille', 'boucle', 'glouglous, bouchon qui saute',
                'bulles, rond de fumée verte', 'le grenier-laboratoire de la maison de poupée', 0.70, 0, 10, 36, 11, marge=1.02),
    'dragon': _f('dragon', 'Le dragon de bois bâille.', 'merveille', 'boucle',
                 'bâillement qui grince, puis « atchi »', 'petite flamme au réveil', 'le champ de bataille du parquet',
                 0.42, -30, 10, 36, 10),
    'armillaire': _f('armillaire', 'Une sphère armillaire. Parfois, tout s\'aligne.', 'armillaire', 'boucle',
                     'rouages fins, puis une note claire', 'éclat doré du soleil', 'la maison de poupée', 0.25, 10, 12,
                     36, 10, expo=-0.2),
}


FICHES.update({
    'oeuf': _f('oeuf', "L'œuf de pierre se fendille d'un cheveu.", 'insolite', 'boucle',
               'craquements minuscules, puis un petit « cui »', "fêlure de lumière, un grand œil d'oiseau", 'la vitrine',
               0.62, 0, 12, 36, 11, expo=-0.1),
    'pantin': _f('pantin', 'Le petit pantin balance sa lanterne.', 'merveille', 'boucle',
                 'bois qui claque, grelot', 'la lanterne s\'éteint, des lucioles en sortent', "l'étagère des jeux",
                 0.70, 6, 6, 36, 11),
    'train': _f('train', 'Le petit train fait un tour de piste.', 'merveille', 'boucle',
                'tchou-tchou, roues sur les traverses', 'vapeur ; il ressort du tunnel avec un wagon de plus',
                "l'étagère des jeux", 0.56, 0, 27, 36, 9),
    'boussole-muette': _f('boussole_muette', "La boussole n'a pas d'aiguille, mais elle montre le laboratoire.",
                          'insolite', 'boucle', 'roulement liquide, tintement', 'goutte de mercure en flèche, fiole de lumière',
                          'la table de magie', 0.62, 6, 40, 36, 10, expo=-0.25),
    'plumes-paon': _f('plumes_paon', "Les plumes de paon s'envolent un instant.", 'merveille', 'boucle',
                      'froissement soyeux, clochettes', "les yeux des plumes s'allument", 'la vitrine', 0.02, 0, 8, 36, 10,
                      expo=-0.15),
    'cube': _f('cube', 'Un cube de bois peint, tout en triangles. Il a un cœur.', 'merveille', 'boucle',
               'vingt-quatre petits claquements de bois', "il s'ouvre en étoile sur un cœur d'or", "l'étagère des jeux",
               0.52, 0, 24, 36, 11, expo=-0.2),
    'lampe-huile': _f('lampe_huile', "La lampe à huile vacille… quelque chose s'y réveille.", 'lampe', 'boucle',
                      'flamme qui souffle, cri d\'oiseau lointain', 'oiseau de feu et braises', 'la table de magie',
                      0.56, 0, 10, 36, 11, expo=-0.3, marge=1.04),
    'coffre-jungle': _f('coffre_jungle', 'Une boîte de jungle sculptée, avec ses tambours. Quelqu\'un y habite.',
                        'insolite', 'boucle', 'deux tambours, un feulement doux', 'yeux dans les feuilles, lucioles',
                        'le mur de tiroirs', 0.48, 16, 20, 36, 10, expo=-0.1),
})


FICHES.update({
    'bocal-orage': _f('bocal_orage', "L'orage tient dans un bocal. Ne secouez pas.", 'insolite', 'boucle',
                      'tonnerre lointain, vagues, pluie sur le verre', 'éclairs, petite barque de papier', 'la table de magie',
                      0.48, 0, 14, 36, 11, expo=-0.15),
    'theiere-etoiles': _f('theiere_etoiles', "La théière sert des étoiles. Une tasse ou deux ?", 'insolite', 'boucle',
                          'porcelaine, ruissellement de clochettes', "filet d'étoiles, ronde au-dessus de la tasse", 'la vitrine',
                          0.44, 0, 12, 36, 10, expo=-0.2),
    'cage-nuage': _f('cage_nuage', "Le nuage en cage boude et pleut. Puis il se fait pardonner.", 'insolite', 'boucle',
                     'pluie fine, grondement de mauvaise humeur, puis une harpe', 'éclairs puis arc-en-ciel', 'la vitrine',
                     0.76, 0, 10, 36, 10),
    'encrier-poisson': _f('encrier_poisson', "L'encre rêve qu'elle est un poisson.", 'insolite', 'boucle',
                          'bulles épaisses, froissement de soie', "poisson d'encre aux longues voiles", 'la table de magie',
                          0.50, 0, 10, 36, 11, expo=-0.1),
    'lanterne-meduse': _f('lanterne_meduse', "Dans la lanterne, une méduse veille. Elle n'est pas seule.", 'lampe', 'boucle',
                          "battements d'eau, chant grave", 'méduse lumineuse, une toute petite apparaît', 'la vitrine',
                          0.70, 12, 12, 36, 11, expo=-0.15),
    'parapluie-neige': _f('parapluie_neige', "Sous ce parapluie-là, il neige.", 'insolite', 'boucle',
                          'silence feutré, grelots', 'flocons, les sapins s\'illuminent', 'le rayon des jouets', 0.55, 0, 13,
                          36, 10, expo=-0.15),
    'colombe': _f('colombe', "La colombe de papier bat des ailes. Quelqu'un attendait qu'elle parte.", 'magie', 'boucle',
                  'froissement de papier, « plop »', 'envol, confettis, deux oreilles de lapin', 'la table de magie',
                  0.50, 12, 14, 36, 11, expo=-0.2),
    'boite-secrete': _f('boite_secrete', "La boîte à double fond s'entrouvre.", 'magie', 'boucle',
                        'déclic, bois qui glisse, murmure', 'lueur violette, une petite clé s\'envole', 'le mur de tiroirs',
                        0.60, 26, 24, 36, 10, expo=-0.15),
})


def _entree(d):
    e = {k: v for k, v in d.items() if k not in ('fonction', 't')}
    e.update(faire=globals()[d['fonction']], action=globals()[d['fonction'] + '_action'], pose=d['t'])
    return e


# préfixe « f- » : les identifiants sont aussi des noms de dossier, partagés entre les familles
MERVEILLES = {'f-' + k: _entree(v) for k, v in FICHES.items()}
