"""Reprises (a) : la lampe au chat de fumée, la théière aux étoiles, le héron du tableau, la statue.

Rien n'est modifié dans les fichiers d'origine : on réemploie leurs constructeurs et on remplace les pièces faibles.
REPRISES = {identifiant: entrée du catalogue} ; inscrit par merveilles_zz_reprises.py.
"""
import math
import os
import random

import bpy
from mathutils import Vector, Matrix, Euler, noise

import objets as O
import objets_matieres as M
import merveilles_meca2 as C2
import merveilles_jouets as J
import decor_insolite2 as D2
from decor_insolite import _sculpte
from merveilles_voyages import (TAU, _D, _doux, _cloche, _phase, _anim, _formes, _energie, _m, _lueur, _grille,
                                _vide, _lampe, _grains, IMAGES)

PI = math.pi
V3 = Vector


def lisse(a, b, t):
    u = min(1.0, max(0.0, (t - a) / (b - a)))
    return u * u * (3 - 2 * u)


def bosse(a, b, t):
    return math.sin(PI * (t - a) / (b - a)) if a < t < b else 0.0


def effacer(objs):
    tout = []
    for o in objs:
        tout += [o, *o.children_recursive]
    for o in list(dict.fromkeys(tout)):
        bpy.data.objects.remove(o, do_unlink=True)


def _nv(nom):
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    return m, nt, out


def _maths(nt, op, a, b=None):
    m = nt.nodes.new('ShaderNodeMath')
    m.operation = op
    for i, x in enumerate((a, b)):
        if x is None:
            continue
        if isinstance(x, (int, float)):
            m.inputs[i].default_value = x
        else:
            nt.links.new(x, m.inputs[i])
    return m.outputs[0]


def fumee(nom, sombre, clair, liseret, force=1.0, alpha=0.86):
    """Fumée qui garde un modelé : teinte selon l'orientation (lumière d'en haut à gauche), bord lumineux,
    volutes par un bruit ; un peu transparente."""
    m, nt, out = _nv('fum_' + nom)
    N, L = nt.nodes.new, nt.links.new
    geo = N('ShaderNodeNewGeometry')
    dot = N('ShaderNodeVectorMath')
    dot.operation = 'DOT_PRODUCT'
    L(geo.outputs['Normal'], dot.inputs[0])
    dot.inputs[1].default_value = V3((-0.55, -0.55, 0.63)).normalized()
    tc = N('ShaderNodeTexCoord')
    br = N('ShaderNodeTexNoise')
    br.inputs['Scale'].default_value, br.inputs['Detail'].default_value, br.inputs['Distortion'].default_value = 28, 5, 1.6
    L(tc.outputs['Object'], br.inputs['Vector'])
    t = _maths(nt, 'ADD', _maths(nt, 'MULTIPLY', dot.outputs['Value'], 0.5), 0.40)
    t = _maths(nt, 'ADD', t, _maths(nt, 'MULTIPLY', _maths(nt, 'SUBTRACT', br.outputs['Fac'], 0.5), 0.9))
    rp = N('ShaderNodeValToRGB')
    el = rp.color_ramp.elements
    el.new(0.5)
    for e, (p, c) in zip(el, ((0.05, sombre), (0.52, tuple((a + b) / 2 for a, b in zip(sombre, clair))), (0.95, clair))):
        e.position, e.color = p, (*c, 1)
    L(t, rp.inputs['Fac'])
    lw = N('ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = 0.35
    bord = _maths(nt, 'POWER', lw.outputs['Facing'], 3.0)
    mix = N('ShaderNodeMix')
    mix.data_type = 'RGBA'
    L(bord, mix.inputs[0])
    L(rp.outputs['Color'], mix.inputs[6])
    mix.inputs[7].default_value = (*liseret, 1)
    em = N('ShaderNodeEmission')
    L(mix.outputs[2], em.inputs['Color'])
    em.inputs['Strength'].default_value = force
    tr = N('ShaderNodeBsdfTransparent')
    ms = N('ShaderNodeMixShader')
    ms.inputs['Fac'].default_value = alpha
    L(tr.outputs[0], ms.inputs[1])
    L(em.outputs[0], ms.inputs[2])
    L(ms.outputs[0], out.inputs['Surface'])
    return m


def verre_clair(nom, teinte, lisere, force=0.9, voile=0.03):
    """Verre de lampe lisible sur fond noir : transparent de face, bords dessinés, reflets."""
    m = J.verre_lisible(nom, teinte, lisere, force, 1.0)
    nt = m.node_tree
    out = nt.nodes['Material Output']
    src = out.inputs['Surface'].links[0].from_socket
    em = nt.nodes.new('ShaderNodeEmission')
    em.inputs['Color'].default_value = (*lisere, 1)
    em.inputs['Strength'].default_value = voile
    add = nt.nodes.new('ShaderNodeAddShader')
    nt.links.new(src, add.inputs[0])
    nt.links.new(em.outputs[0], add.inputs[1])
    nt.links.new(add.outputs[0], out.inputs['Surface'])
    return m


# ================================================================ 1. la lampe : un chat de fumée en bonnet de nuit

def _chat(R, bouche):
    peau = fumee('chat', (0.055, 0.012, 0.16), (0.62, 0.36, 0.88), (0.85, 0.66, 1.0), 1.0, 0.90)
    pale = fumee('chat_pale', (0.30, 0.16, 0.48), (0.92, 0.75, 1.0), (1.0, 0.9, 1.0), 1.05, 0.9)
    queue = fumee('chat_queue', (0.06, 0.012, 0.22), (0.45, 0.25, 0.85), (0.70, 0.55, 1.0), 0.95, 0.62)
    trait = _lueur('chat_trait', (0.06, 0.004, 0.10), 1.0, (0.02, 0.0, 0.03))
    rose = _lueur('chat_rose', (1.0, 0.18, 0.34), 0.8, (0.35, 0.03, 0.08))
    blanc = _lueur('chat_blanc', (1.0, 0.92, 1.0), 1.3, (0.8, 0.7, 0.8))
    bleu = _m('bonnet_b', (0.012, 0.035, 0.22), 0.85, 0, Sheen_Weight=0.8, Emission_Color=(0.02, 0.06, 0.38, 1), Emission_Strength=0.35)
    creme = _m('bonnet_c', (0.80, 0.66, 0.40), 0.8, 0, Sheen_Weight=0.6, Emission_Color=(0.8, 0.6, 0.3, 1), Emission_Strength=0.30)

    G = _vide(R, bouche, nom='chat_g')
    # le panache qui sort de la cheminée et devient l'arrière-train
    Q = _vide(G, nom='chat_queue')
    _sculpte(Q, queue, [('m', [(0.0, 0, -0.035), (0.030, 0.006, 0.010), (0.082, 0.004, 0.022), (0.105, 0.0, 0.062), (0.092, 0, 0.100)],
                         [0.007, 0.018, 0.034, 0.048, 0.050])], 0.0036, 1, 'panache')
    # le corps, qui s'étire
    B = _vide(G, (0.092, 0, 0.095), nom='chat_corps')
    _sculpte(B, peau, [('b', (0, 0, 0.005), 0.058, (1.05, 0.95, 1.0)),
                       ('m', [(0.0, 0, 0.005), (-0.055, 0, -0.002), (-0.100, -0.004, 0.022)], [0.050, 0.036, 0.046])], 0.0036, 2, 'corps')
    # les pattes, tendues en avant
    P = _vide(G, (-0.012, 0, 0.100), nom='chat_pattes')
    for s in (-1, 1):
        _sculpte(P, peau, [('m', [(0.085, s * 0.016, 0.004), (0.020, s * 0.032, -0.012), (-0.040, s * 0.038, -0.052), (-0.100, s * 0.040, -0.062)], [0.030, 0.025, 0.016, 0.014]),
                           ('b', (-0.108, s * 0.040, -0.062), 0.022, (1.25, 1.0, 0.75))], 0.0030, 1, 'patte%d' % (s + 1))
        for k in (-1, 0, 1):
            O._tube(P, pale, [(-0.128, s * 0.040 + k * 0.009, -0.052), (-0.134, s * 0.040 + k * 0.009, -0.064)], 0.0028, 4, 6)
    # la tête
    T = _vide(G, (-0.012, -0.012, 0.185), nom='chat_tete')
    _sculpte(T, peau, [('b', (0, 0, 0), 0.062, (1.12, 0.95, 0.94)),
                       ('b', (-0.035, -0.012, -0.020), 0.032, (1.1, 1, 0.9)), ('b', (0.035, -0.012, -0.020), 0.032, (1.1, 1, 0.9)),
                       ('m', [(-0.042, 0.0, 0.028), (-0.068, 0.0, 0.080)], [0.027, 0.004]),
                       ('m', [(0.042, 0.0, 0.028), (0.068, 0.0, 0.080)], [0.027, 0.004])], 0.0030, 2, 'tete_chat')
    for s in (-1, 1):
        O._tube(T, rose, [(s * 0.046, -0.022, 0.038), (s * 0.060, -0.016, 0.064)], [0.0085, 0.001], 8, 8, aplati=0.45)
        boule_ = O._sphere(T, pale, 0.020, (s * 0.017, -0.055, -0.020), 20, 14, (1.1, 0.8, 0.8))
        for k, dz in enumerate((0.006, -0.004, -0.014)):
            O._tube(T, blanc, [(s * 0.030, -0.068, -0.019 + dz * 0.4), (s * 0.072, -0.058, -0.016 + dz), (s * 0.108, -0.032, -0.018 + dz * 2.2)],
                    [0.0011, 0.0002], 14, 5)
    O._sphere(T, rose, 0.0085, (0, -0.073, -0.008), 16, 10, (1.25, 0.8, 0.8))
    # les yeux fermés (arcs) ; ils se plissent plus fort quand il bâille
    yeux = _vide(T, (0, -0.058, 0.010), nom='chat_yeux')
    for s in (-1, 1):
        O._tube(yeux, trait, [(s * 0.046, 0.005, 0.004), (s * 0.028, -0.004, -0.008), (s * 0.010, 0.001, 0.002)], [0.0012, 0.0048, 0.0012], 20, 8)
        for k in (0, 1):
            O._tube(yeux, trait, [(s * (0.042 - k * 0.010), 0.0, -0.002 - k * 0.003), (s * (0.052 - k * 0.010), -0.001, -0.012 - k * 0.004)], [0.0018, 0.0003], 4, 5)
    # la gueule : petite au repos, grande au bâillement
    gueule = _vide(T, (0, -0.058, -0.033), nom='chat_gueule')
    O._sphere(gueule, _lueur('gueule', (0.25, 0.005, 0.06), 1.0, (0.1, 0.0, 0.02)), 0.022, (0, 0.002, -0.004), 24, 16, (1.0, 0.55, 1.15))
    O._sphere(gueule, rose, 0.012, (0, -0.008, -0.017), 16, 12, (1.15, 0.6, 0.7))
    for s in (-1, 1):
        O._tube(gueule, blanc, [(s * 0.012, -0.012, 0.010), (s * 0.010, -0.014, -0.003)], [0.0038, 0.0002], 6, 6)
    O._anneau(gueule, trait, 0.022, 0.003, 0.003, (0, -0.004, -0.004), (PI / 2, 0, 0), 32)
    # le bonnet de nuit à rayures, la pointe qui retombe
    H = _vide(T, (0.008, 0.006, 0.050), nom='chat_bonnet')
    H.rotation_euler = (0, 0.16, 0)
    axe = O._catmull([V3(p) for p in ((0, 0, 0.0), (0.004, 0, 0.040), (0.026, 0, 0.068), (0.064, 0, 0.074), (0.096, -0.004, 0.048), (0.108, -0.008, 0.016))], 48)
    reps = O._reperes(axe)
    m_ = 28
    v, fc = [], []
    for i, ((tg, a, b), p) in enumerate(zip(reps, axe)):
        u = i / (len(axe) - 1)
        r = 0.046 * (1 - u) ** 0.9 + 0.004 + 0.0022 * math.sin(u * 40) * (1 - u)
        v += [p + (a * math.cos(TAU * j / m_) + b * math.sin(TAU * j / m_)) * r for j in range(m_)]
    for i in range(len(axe) - 1):
        f_ = [(i * m_ + j, i * m_ + (j + 1) % m_, (i + 1) * m_ + (j + 1) % m_, (i + 1) * m_ + j) for j in range(m_)]
        fc.append(f_)
    for k, mm in enumerate((bleu, creme)):
        O._maille('bonnet%d' % k, v, [q for i, f_ in enumerate(fc) if (i // 5) % 2 == k for q in f_], mm, H, recalc=False)
    O._tube(H, creme, [(0.049 * math.cos(TAU * i / 32), 0.049 * math.sin(TAU * i / 32), 0.002) for i in range(33)], 0.0095, 80, 10)
    g = random.Random(2)
    for i in range(46):
        d = V3((g.gauss(0, 1), g.gauss(0, 1), g.gauss(0, 1))).normalized()
        O._sphere(H, creme, 0.0065, V3((0.110, -0.008, 0.006)) + d * 0.012, 8, 6)
    for o in G.children_recursive:
        if o.type == 'MESH':
            o.visible_shadow = False
    # petits « z » d'or et volutes
    z_m = _lueur('zzz', (1.0, 0.62, 0.15), 2.2)
    zz = []
    for i in range(3):
        Z = _vide(R, nom='z%d' % i)
        t = 0.018 + 0.006 * i
        for a, b in (((-t, t), (t, t)), ((t, t), (-t, -t)), ((-t, -t), (t, -t))):
            O._tube(Z, z_m, [(a[0], 0, a[1]), (b[0], 0, b[1])], 0.0032, 4, 6)
        zz.append(Z)
    volutes = _grains(R, _lueur('volute_c', (0.55, 0.30, 1.0), 1.6), random.Random(8), 30, 0.0032, ((0, 0), (0, 0), (0, 0)))

    def maj(t):
        sort = lisse(0.10, 0.34, t) - lisse(0.84, 0.97, t)
        etire = lisse(0.40, 0.52, t) - lisse(0.68, 0.78, t)
        G.scale = (max(0.002, sort),) * 2 + (max(0.002, sort ** 0.8),)
        G.location = bouche + V3((0, 0, -0.02 * (1 - sort) + 0.008 * math.sin(TAU * 2 * t)))
        for o in G.children_recursive:
            o.hide_render = sort < 0.03
        B.scale = (1 + 0.38 * etire, 1, 1 - 0.14 * etire)
        B.rotation_euler = (0, 0.55 * etire, 0)
        B.location = V3((0.092, 0, 0.095 + 0.030 * etire))
        P.location = V3((-0.012 - 0.065 * etire, 0, 0.100 - 0.030 * etire))
        P.rotation_euler = (0, -0.38 * etire, 0)
        T.location = V3((-0.012 - 0.022 * etire, -0.012, 0.185 + 0.030 * etire))
        T.rotation_euler = (-0.55 * etire, 0.10 * math.sin(TAU * t) + 0.08 * etire, -0.10)
        yeux.scale = (1 + 0.12 * etire, 1, 1 + 0.5 * etire)
        k = 0.22 + 1.05 * etire
        gueule.scale = (0.45 + 0.75 * etire, 1, k)
        gueule.location = (0, -0.058 - 0.008 * etire, -0.030 - 0.010 * etire)
        H.rotation_euler = (0, 0.16 + 0.35 * etire + 0.10 * math.sin(TAU * 3 * t), 0)
        for i, Z in enumerate(zz):
            w = (t - 0.70 - i * 0.05) / 0.17
            vis = 0 < w < 1
            for o in [Z, *Z.children_recursive]:
                o.hide_render = not vis
            w = min(1, max(0, w))
            Z.location = bouche + V3((-0.09 - 0.06 * w + 0.02 * math.sin(w * 6), -0.03, 0.22 + 0.10 * w + 0.02 * i))
            Z.scale = (0.5 + 0.9 * math.sin(PI * w) ** 0.5,) * 3
        for i, o in enumerate(volutes):
            u = (i / 30 + t * 2) % 1
            a = i * 2.4 + TAU * t
            o.location = bouche + V3((0.035 * u * math.cos(a) + 0.01, 0.025 * u * math.sin(a), -0.01 + 0.07 * u))
            o.scale = (max(0.001, (1 - u) * (0.4 + sort)),) * 3
    return maj


def lampe_huile():
    R = C2.lampe_huile('palier')
    var, molette, flamme, L, ancien, zs, zf = C2.lampe_huile.parties
    effacer([o for o in list(R.children) if o.name.startswith(('genie', 'queue', 'volute', 'coeur'))])
    verre = verre_clair('chat_verre', (1.0, 0.97, 0.92), (1.0, 0.72, 0.38), 1.1, 0.025)
    for o in R.children:
        if o.type == 'MESH' and o.data.materials and 'verre_lampe' in o.data.materials[0].name:
            o.data.materials[0] = verre
            o.visible_shadow = False
    refl = _lueur('refl_lampe', (1.0, 0.86, 0.62), 1.6)
    zv = zs - 0.200
    for az, z0, z1, e, r in ((-48, 0.030, 0.095, 0.0036, 0.080), (52, 0.040, 0.085, 0.0018, 0.082)):
        a = math.radians(az)
        pts = [(r * math.sin(a), -r * math.cos(a), zv + z0 + (z1 - z0) * k / 4) for k in range(5)]
        O._tube(R, refl, pts, [0.0002, e, 0.0002], 20, 6)
    chat = _chat(R, V3((0, 0, zs - 0.012)))
    C2.lampe_huile.parties = (var, molette, flamme, L, chat, zs, zf)
    return R


def lampe_action(R, n):
    maj = C2.lampe_action(R, n)
    return maj


# ================================================================ 2. la théière : des étoiles en volume

def _etoile_ronde(mat, R=1.0, r=0.50, h=0.42):
    """Étoile à cinq branches, bombée, à facettes douces (biseau)."""
    v = [(0, -h, 0), (0, h, 0)]
    for i in range(10):
        a = PI / 2 + TAU * i / 10
        q = R if i % 2 == 0 else r
        v.append((q * math.cos(a), 0, q * math.sin(a)))
    f = []
    for i in range(10):
        a, b = 2 + i, 2 + (i + 1) % 10
        f += [(0, a, b), (1, b, a)]
    me = bpy.data.meshes.new('etoile_vol')
    me.from_pydata(v, [], f)
    me.materials.append(mat)
    o = bpy.data.objects.new('tmp', me)
    bpy.context.scene.collection.objects.link(o)
    mod = o.modifiers.new('b', 'BEVEL')
    mod.width, mod.segments, mod.limit_method, mod.angle_limit = 0.10, 3, 'ANGLE', math.radians(25)
    me2 = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o)
    bpy.data.meshes.remove(me)
    me2.shade_smooth()
    me2.set_sharp_from_angle(angle=math.radians(22))
    return me2


def _lueur_etoile(nom, clair, fonce):
    """Facettes : métal chaud qui luit, dégradé du cœur (clair) vers les pointes (soutenu)."""
    m, nt, out = _nv('et_' + nom)
    N, L = nt.nodes.new, nt.links.new
    tc = N('ShaderNodeTexCoord')
    ln = N('ShaderNodeVectorMath')
    ln.operation = 'LENGTH'
    L(tc.outputs['Object'], ln.inputs[0])
    rp = N('ShaderNodeValToRGB')
    el = rp.color_ramp.elements
    el[0].position, el[0].color = 0.15, (*clair, 1)
    el[1].position, el[1].color = 0.90, (*fonce, 1)
    L(ln.outputs['Value'], rp.inputs['Fac'])
    b = N('ShaderNodeBsdfPrincipled')
    L(rp.outputs['Color'], b.inputs['Base Color'])
    L(rp.outputs['Color'], b.inputs['Emission Color'])
    b.inputs['Metallic'].default_value = 0.75
    b.inputs['Roughness'].default_value = 0.16
    b.inputs['Emission Strength'].default_value = 0.34
    L(b.outputs[0], out.inputs['Surface'])
    return m


def theiere_etoiles():
    R = J.theiere_etoiles()
    g = random.Random(31)
    p = J.parties(R)
    mats = [_lueur_etoile('or', (1.0, 0.80, 0.22), (1.0, 0.30, 0.01)), _lueur_etoile('rose', (1.0, 0.62, 0.45), (0.85, 0.10, 0.12)),
            _lueur_etoile('ciel', (0.75, 0.92, 1.0), (0.05, 0.30, 0.90)), _lueur_etoile('miel', (1.0, 0.92, 0.55), (1.0, 0.52, 0.02))]
    mes = [_etoile_ronde(m) for m in mats]
    halos = [J.volume('halo_et%d' % i, lambda nt, vec, c=c: (c, J._maths(nt, 'MULTIPLY', J._maths(nt, 'POWER', J._maths(
        nt, 'MAXIMUM', J._maths(nt, 'SUBTRACT', 1.0, _longueur(nt, vec)), 0.0), 2.0), 4.0)))
        for i, c in enumerate(((1.0, 0.45, 0.03), (1.0, 0.22, 0.16), (0.12, 0.45, 1.0), (1.0, 0.62, 0.08)))]
    effacer(list(p['filet'].children) + list(p['ronde'].children))
    etoiles = []
    for groupe, nb in ((p['filet'], 13), (p['ronde'], 9)):
        for i in range(nb):
            k = (0, 1, 0, 3, 2, 3)[i % 6]
            o = bpy.data.objects.new('et', mes[k])
            bpy.context.scene.collection.objects.link(o)
            o.parent = groupe
            o['k'] = i
            o['t'] = (0.019, 0.032, 0.023, 0.038, 0.016)[i % 5] if groupe == p['filet'] else (0.026, 0.040, 0.032)[i % 3]
    return R


def _longueur(nt, vec):
    ln = nt.nodes.new('ShaderNodeVectorMath')
    ln.operation = 'LENGTH'
    nt.links.new(vec, ln.inputs[0])
    return ln.outputs['Value']


def theiere_etoiles_action(R, n):
    maj0 = J.theiere_etoiles_action(R, n)
    p = J.parties(R)
    coule = lambda t: lisse(0.08, 0.20, t) - lisse(0.60, 0.72, t)
    g = random.Random(5)
    # poussière en fuseau : de petites lueurs autour de chaque étoile
    eclats = []
    for o in list(p['filet'].children) + list(p['ronde'].children):
        s = J.grains(o, J.or_etincelle(3.0), 3, 0.10, lambda g_, k: V3((g_.uniform(-1.9, 1.9), 0, g_.uniform(-1.9, 1.9))), g, 'ec')
        eclats += s

    def maj(t):
        maj0(t)
        bpy.context.view_layer.update()
        b = p['bouche'].matrix_world.translation.copy()
        c = coule(t)
        fin = V3((-0.004, 0, 0.100))
        for o in p['filet'].children:
            k = o['k']
            u = (k / 13 + t * 2) % 1
            q = b.lerp(fin, u)
            q.x = b.x + (fin.x - b.x) * u ** 0.7
            q.z = b.z + (fin.z - b.z) * u ** 1.5
            a = k * 2.39996 + TAU * t * 2
            ray = 0.050 * math.sin(PI * u) ** 0.8 + 0.004
            q += V3((math.cos(a) * ray, math.sin(a) * ray * 0.6, 0.010 * math.sin(a * 1.7)))
            o.location = q
            o.rotation_euler = (0.5 * math.sin(a), TAU * (t * 3 + k * 0.13), 0.9 * math.sin(a * 0.7 + TAU * t))
            s = c * o['t'] * min(1.0, u * 6 + 0.25) * (1 if u < 0.92 else (1 - u) / 0.08)
            o.scale = (max(1e-4, s),) * 3
        m = lisse(0.58, 0.74, t) - lisse(0.90, 0.99, t)
        for o in p['ronde'].children:
            k = o['k']
            a = TAU * (k / 9 + t * 1.5)
            r = 0.060 + 0.085 * m + 0.022 * (k % 3 - 1)
            o.location = (r * math.cos(a) - 0.015, r * math.sin(a) * 0.7, 0.085 + 0.115 * m + 0.040 * math.sin(a * 2 + k) * m)
            o.rotation_euler = (0.4 * math.sin(a), 0.5 * math.sin(TAU * t * 2 + k), 0.7 * math.cos(a))
            o.scale = (max(1e-4, m * o['t']),) * 3
    maj(0.42)
    return maj


# ================================================================ 3. le héron sort de sa toile

LW, LH, ZC = 0.92, 1.227, 0.90
IW, IH = 1086, 1448


def _px(x, y, prof=0.0):
    return V3(((x / IW - .5) * LW, prof, ZC + LH * (0.5 - y / IH)))


def _uv(p):
    return (p.x / LW + .5, (p.z - ZC) / LH + .5)


def _toile_mat(nom, fichier, lueur=0.40, relief=0.55):
    m = _m(nom, (0.3, 0.2, 0.1), 0.48, 0, Coat_Weight=0.25, Coat_Roughness=0.3)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    t = nt.nodes.new('ShaderNodeTexImage')
    t.image = bpy.data.images.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'merveilles', '_images', fichier), check_existing=True)
    t.extension = 'EXTEND'
    nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    nt.links.new(t.outputs['Color'], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = lueur
    bp = nt.nodes.new('ShaderNodeBump')
    bp.inputs['Strength'].default_value = relief
    bp.inputs['Distance'].default_value = 0.006
    nt.links.new(t.outputs['Color'], bp.inputs['Height'])
    nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m


def _anneaux_maille(nom, anneaux, mat, parent, uvs):
    """Anneaux de points reliés ; UV par sommet (projection de la peinture au repos)."""
    m_ = len(anneaux[0])
    v = [p for a in anneaux for p in a]
    f = []
    for i in range(len(anneaux) - 1):
        for j in range(m_):
            f.append((i * m_ + j, (i + 1) * m_ + j, (i + 1) * m_ + (j + 1) % m_, i * m_ + (j + 1) % m_))
    f.append(tuple(range(m_)))
    f.append(tuple(range((len(anneaux) - 1) * m_ + m_ - 1, (len(anneaux) - 1) * m_ - 1, -1)))
    me = bpy.data.meshes.new(nom)
    me.from_pydata([tuple(p) for p in v], [], f)
    l = me.uv_layers.new()
    for poly in me.polygons:
        for li in poly.loop_indices:
            l.data[li].uv = uvs[me.loops[li].vertex_index]
    me.shade_smooth()
    me.materials.append(mat)
    o = O._lier(bpy.data.objects.new(nom, me))
    o.parent = parent
    return o


def _profil_loft(stations, n=48):
    """Interpole des tranches (x_px, haut_px, bas_px)."""
    pts = O._catmull([V3((x, h, b)) for x, h, b in stations], n)
    return [(p.x, p.y, p.z) for p in pts]


def _tete_heron(parent, mat, pivot):
    """Crâne et bec en tranches qui suivent exactement la silhouette peinte."""
    def loft(stations, epais, nom, prof0):
        anneaux, uvs = [], []
        for x, h, b in _profil_loft(stations):
            c, d = _px(x, (h + b) / 2), max(0.6, (b - h) / 2) * LH / IH
            e = d * epais
            an = []
            for j in range(28):
                q = TAU * j / 28
                p = V3((c.x, prof0 - e * math.sin(q), c.z + d * math.cos(q)))
                an.append(p - pivot)
                u, v = _uv(p)
                uvs.append((u, v))
            anneaux.append(an)
        return _anneaux_maille(nom, anneaux, mat, parent, uvs)
    loft([(252, 215, 240), (262, 150, 262), (285, 92, 268), (320, 55, 272), (365, 36, 262), (410, 34, 250), (450, 44, 232),
          (485, 60, 238), (520, 82, 232), (548, 105, 226), (566, 140, 212), (574, 172, 190)], 0.70, 'crane', -0.012)
    loft([(420, 166, 222), (455, 164, 238), (500, 174, 250), (545, 200, 266), (590, 232, 284), (635, 266, 301), (668, 297, 314),
          (688, 312, 317)], 0.55, 'bec', -0.028)


def tableau():
    R = D2.tableau()
    d = _D[R.name]
    effacer([d['T']] + [o for o in R.children if o.name.startswith('col_d')])
    toile = _toile_mat('p_heron_fond', 'p-heron-fond.png', 0.40, 0.35)
    for o in R.children:
        if o.name.startswith('toile'):
            o.data.materials[0] = toile
    peau = _toile_mat('p_heron_vif', 'p-heron.png', 0.48, 0.9)
    pivot = _px(335, 262, -0.012)
    T = _vide(R, pivot, nom='tete_h')
    _tete_heron(T, peau, pivot)
    # les aigrettes noires, en fils
    noir = _m('aigrette', (0.006, 0.006, 0.009), 0.35)
    for pts in ([(385, 48), (300, 22), (245, 34), (222, 52)], [(330, 60), (240, 78), (180, 140), (150, 215), (120, 245)],
                [(300, 85), (235, 135), (190, 205), (158, 300)], [(340, 55), (270, 45), (200, 85), (165, 130)]):
        O._tube(T, noir, [_px(x, y, -0.02 - 0.012 * i / len(pts)) - pivot for i, (x, y) in enumerate(pts)], [0.0055, 0.0035, 0.0003], 36, 6)
    # l'oeil : une cornée luisante sur l'oeil peint
    for x, y, r in ((413, 147, 0.0185),):
        c = _px(x, y, -0.012 - 0.055) - pivot
        O._sphere(T, _lueur('oeil_or', (1.0, 0.52, 0.01), 0.9, (0.6, 0.3, 0.0)), r, c, 32, 20, (1, 0.55, 1))
        O._sphere(T, _m('pupille_h', (0.002, 0.001, 0.0), 0.03), r * 0.55, c + V3((0.002, -r * 0.45, 0)), 24, 16, (1, 0.45, 1))
        O._sphere(T, _lueur('glint', (1.0, 0.95, 0.85), 4.0), r * 0.16, c + V3((-r * 0.22, -r * 0.78, r * 0.25)), 10, 8)
        O._tube(T, noir, [c + V3((-r * 1.25, -0.004, r * 0.35)), c + V3((0, -r * 0.55, r * 1.12)), c + V3((r * 1.35, -0.004, r * 0.55))], [0.001, 0.0045, 0.001], 20, 7)
    d.update(T=T, pivot=pivot, peau=peau)
    return R


# le cou au repos : (x, y, demi-largeur) en pixels, du col vers la nuque
_COU = ((466, 520, 56), (458, 478, 62), (428, 432, 54), (386, 386, 46), (352, 340, 41), (338, 296, 42), (336, 262, 50), (346, 235, 52))


def tableau_action(R, n):
    d = _D[R.name]
    T, pivot, peau = d['T'], d['pivot'], d['peau']
    NB, M_ = 60, 26
    axe = O._catmull([_px(x, y, -0.010) for x, y, _ in _COU], NB)
    larg = [p.x for p in O._catmull([V3((w * LW / IW, 0, 0)) for _, _, w in _COU], NB)]
    NB = len(axe)

    def anneaux(pts, rond):
        res = []
        for i, p in enumerate(pts):
            tg = (pts[min(i + 1, NB - 1)] - pts[max(i - 1, 0)]).normalized()
            a = V3((tg.z, 0, -tg.x))
            if a.length < 1e-4:
                a = V3((1, 0, 0))
            a.normalize()
            b = tg.cross(a).normalized()
            if b.y > 0:
                b = -b
            r = larg[i] * (1 - 0.10 * rond)
            res.append([p + a * (r * math.cos(TAU * j / M_)) + b * (r * (0.55 + 0.4 * rond) * math.sin(TAU * j / M_)) for j in range(M_)])
        return res
    uvs = [_uv(p) for an in anneaux(axe, 0.0) for p in an]
    cou = _anneaux_maille('cou', anneaux(axe, 0.0), peau, R, uvs)

    repos = pivot
    dehors = V3((0.52, -0.80, 1.23))
    boit = V3((0.20, -0.42, 0.82))
    haut = V3((-0.02, -0.40, 1.33))

    def pose(u):
        """(position de la nuque, rotation de la tête, sortie de 0 à 1)"""
        cles = ((0.00, repos, (0, 0, 0), 0.0), (0.06, repos, (0, 0, 0), 0.0),
                (0.22, dehors, (0, -0.04, -0.12), 1.0), (0.34, dehors, (0.04, 0.14, -0.30), 1.0),
                (0.47, boit, (0, 1.02, -0.08), 1.0), (0.60, boit, (0, 1.12, -0.08), 1.0),
                (0.73, haut, (0, -0.55, -0.25), 1.0), (0.80, haut, (0, -0.45, -0.20), 1.0),
                (0.95, repos, (0, 0, 0), 0.0), (1.0, repos, (0, 0, 0), 0.0))
        for (a, p, r, s), (b, q, r2, s2) in zip(cles, cles[1:]):
            if u <= b:
                k = _doux((u - a) / (b - a))
                return p.lerp(q, k), V3(r).lerp(V3(r2), k), s + (s2 - s) * k
        return repos, V3((0, 0, 0)), 0.0

    def chemin(u):
        h, rot, s = pose(u)
        if s < 1e-3:
            return axe
        base = axe[0]
        mx = Euler(rot).to_matrix()
        nuque = h + mx @ (axe[-1] - pivot)
        avant = h + mx @ (V3((0.01, 0, -0.075)))
        pts = [base, axe[int(NB * 0.14)],
               base.lerp(avant, 0.33) + V3((-0.10, -0.05, 0.08)) * s,
               base.lerp(avant, 0.70) + V3((-0.075, -0.015, 0.11)) * s,
               avant, nuque]
        lib = O._catmull([V3(p) for p in pts], NB)
        # rééchantillonnage au même nombre de points, mêlé au cou peint tant qu'il sort
        lg = [0.0]
        for a, b in zip(lib, lib[1:]):
            lg.append(lg[-1] + (b - a).length)
        res, j = [], 0
        for i in range(NB):
            x = lg[-1] * i / (NB - 1)
            while j < len(lg) - 2 and lg[j + 1] < x:
                j += 1
            p = lib[j].lerp(lib[j + 1], (x - lg[j]) / max(1e-6, lg[j + 1] - lg[j]))
            res.append(axe[i].lerp(p, min(1.0, s * 2.5)))
        return res

    _formes(cou, n, lambda i: [p for an in anneaux(chemin(i / n), pose(i / n)[2]) for p in an])
    _anim(T, n, lambda u: pose(u)[0])
    _anim(T, n, lambda u: Euler(pose(u)[1]), 'rotation_euler')
    _anim(T, n, lambda u: Vector((1, 0.55 + 0.45 * pose(u)[2], 1)) * (1 + 0.22 * pose(u)[2] * (1 - _cloche(u, 0.40, 0.72))), 'scale')
    # la tasse tinte, des gouttes dorées sautent
    _anim(d['tasse'], n, lambda u: d['G'] + Vector((0, 0, d['zt'] + 0.012 * abs(math.sin(TAU * 10 * u)) * (0.48 < u < 0.60))))
    for i, o in enumerate(d['gouttes']):
        p0, a = o.location.copy(), i * 2.4
        s = lambda u, i=i: (u - 0.52 - (i % 3) * 0.04) / 0.16
        _anim(o, n, lambda u, p0=p0, a=a, s=s: p0 + Vector((math.cos(a) * 0.14 * max(0, s(u)), math.sin(a) * 0.08 * max(0, s(u)),
                                                          0.32 * max(0, s(u)) - 0.34 * max(0, s(u)) ** 2)))
        _anim(o, n, lambda u, s=s: Vector((1, 1, 1)) * (1 - s(u) * 0.6 if 0 <= s(u) < 1 else 0.0003), 'scale')


# ================================================================ 4. la statue : un buste au visage fin

def _gauss(x, z, cx, cz, sx, sz):
    return math.exp(-((x - cx) / sx) ** 2 - ((z - cz) / sz) ** 2)


def _visage(x, z):
    """Relief (vers l'avant) d'un visage adulte, en unités de hauteur de tête, x et z mesurés du centre."""
    d = 0.0
    # arête du nez, plus saillante vers la pointe
    if -0.17 < z < 0.12:
        k = (0.12 - z) / 0.29
        d += (0.022 + 0.085 * k ** 1.6) * math.exp(-(x / (0.028 + 0.014 * k)) ** 2) * min(1, (z + 0.17) / 0.035)
    for s in (-1, 1):
        d += 0.030 * _gauss(x, z, s * 0.045, -0.132, 0.030, 0.028)       # ailes du nez
        d -= 0.062 * _gauss(x, z, s * 0.140, 0.030, 0.085, 0.055)        # orbites
        d += 0.022 * _gauss(x, z, s * 0.135, 0.120, 0.11, 0.035)         # arcades
        d += 0.020 * _gauss(x, z, s * 0.190, -0.085, 0.085, 0.075)       # pommettes
        d -= 0.012 * _gauss(x, z, s * 0.160, -0.230, 0.07, 0.08)         # creux des joues
    d += 0.030 * _gauss(x, z, 0, -0.232, 0.085, 0.026)                   # lèvre haute
    d += 0.026 * _gauss(x, z, 0, -0.292, 0.070, 0.030)                   # lèvre basse
    d -= 0.020 * _gauss(x, z, 0, -0.262, 0.11, 0.009)                    # fente
    d -= 0.008 * _gauss(x, z, 0, -0.195, 0.012, 0.030)                   # philtrum
    d -= 0.018 * _gauss(x, z, 0, -0.350, 0.09, 0.022)
    d += 0.032 * _gauss(x, z, 0, -0.420, 0.085, 0.050)                   # menton
    return d


def _tete(par, mat, h):
    nz, na = 110, 130
    v, f = [], []
    for i in range(nz + 1):
        ph = -PI / 2 + PI * i / nz
        z = 0.5 * math.sin(ph)
        c = math.cos(ph)
        etroit = 1 - 0.46 * max(0, -z * 2 - 0.05) ** 1.7        # mâchoire qui s'affine
        for j in range(na):
            a = TAU * j / na
            x = 0.355 * c * math.sin(a) * etroit
            face = math.cos(a)
            y = -(0.40 if face > 0 else 0.44) * c * face * (1 - 0.10 * max(0, -z * 2) ** 2)
            if face > 0:
                y -= _visage(x, z) * min(1, face * 1.6)
                y -= 0.030 * max(0, -z - 0.15) * face          # le menton reste en avant
            v.append(V3((x * h, y * h, z * h)))
    for i in range(nz):
        for j in range(na):
            f.append((i * na + j, i * na + (j + 1) % na, (i + 1) * na + (j + 1) % na, (i + 1) * na + j))
    return O._maille('visage', v, f, mat, par, angle=70, recalc=True)


def _face_y(x, z):
    """Surface du visage (unités de tête) : ordonnée à l'avant."""
    c = math.sqrt(max(0.0, 1 - (z / 0.5) ** 2))
    etroit = 1 - 0.46 * max(0, -z * 2 - 0.05) ** 1.7
    s = max(-1.0, min(1.0, x / max(1e-4, 0.355 * c * etroit)))
    face = math.sqrt(1 - s * s)
    return -0.40 * c * face * (1 - 0.10 * max(0, -z * 2) ** 2) - _visage(x, z) * min(1, face * 1.6) - 0.030 * max(0, -z - 0.15) * face


def _marbre_blanc():
    m = _m('marbre_blanc', (0.62, 0.58, 0.50), 0.30, 0, Coat_Weight=0.35, Subsurface_Weight=0.25, Subsurface_Scale=0.025)
    nt = m.node_tree
    N, L = nt.nodes.new, nt.links.new
    br = N('ShaderNodeTexNoise')
    br.inputs['Scale'].default_value, br.inputs['Distortion'].default_value, br.inputs['Detail'].default_value = 4.0, 2.6, 8
    L(N('ShaderNodeTexCoord').outputs['Object'], br.inputs['Vector'])
    L(M._rampe(nt, br.outputs['Fac'], ((0.35, (0.66, 0.61, 0.52)), (0.485, (0.60, 0.55, 0.47)), (0.50, (0.33, 0.31, 0.30)), (0.515, (0.60, 0.55, 0.47)),
                                       (0.70, (0.70, 0.65, 0.56)))), m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    return m


def statue():
    R = O._racine('statue')
    ma = _marbre_blanc()
    vert = _m('marbre_v', (0.012, 0.075, 0.055), 0.14, 0, Coat_Weight=0.8)
    or_ = M.metal('vieilor', 0.22)
    trait = _m('marbre_ombre', (0.16, 0.14, 0.13), 0.35)
    iris = _m('iris_s', (0.05, 0.10, 0.13), 0.08, 0, Coat_Weight=1.0)
    blanc = _m('blanc_oeil', (0.70, 0.68, 0.62), 0.12, 0, Coat_Weight=1.0)
    levres = _m('levres_s', (0.50, 0.24, 0.21), 0.22, 0, Coat_Weight=0.6, Subsurface_Weight=0.2, Subsurface_Scale=0.02)
    O._tour(R, vert, [(0.17, 0.16), (0.18, 0.18), (0.14, 0.195), (0.125, 0.21), (0.16, 0.245), (0.175, 0.285), (0.001, 0.29)], 72)
    for z, r in ((0.175, 0.178), (0.270, 0.172)):
        O._anneau(R, or_, r, 0.010, 0.009, (0, 0, z), seg=72)
    for k in range(0):
        a = TAU * k / 9
        O._tube(R, or_, [(0.132 * math.cos(a + da), 0.132 * math.sin(a + da), z) for da, z in ((-0.25, 0.185), (-0.13, 0.135), (0, 0.118), (0.13, 0.135), (0.25, 0.185))], [0.003, 0.006, 0.003], 24, 6)
    # le buste drapé
    nu, nv = 150, 60

    def buste(u, v):
        a = TAU * u
        rx = D2._cles(v, ((0, 0.150), (0.18, 0.105), (0.40, 0.118), (0.62, 0.150), (0.78, 0.175), (0.88, 0.120), (0.95, 0.052), (1.0, 0.045)))
        ry = D2._cles(v, ((0, 0.120), (0.18, 0.078), (0.40, 0.085), (0.62, 0.100), (0.78, 0.082), (0.88, 0.062), (0.95, 0.046), (1.0, 0.042)))
        pli = max(0.0, 1 - v / 0.62)
        s = math.sin(a * 11 + v * 9 + 1.5 * math.sin(a * 3))
        k = 1 + 0.10 * pli ** 0.6 * math.copysign(abs(s) ** 0.6, s)
        if 0.40 < v < 0.76:
            s2 = math.sin((v * 22 + math.cos(a) * 5 * (1 if math.sin(a) < 0 else 0)) * 2.0)
            k += 0.035 * s2 * math.sin(PI * (v - 0.40) / 0.36)
        y = ry * k * math.sin(a)
        if math.sin(a) < 0 and 0.5 < v < 0.8:
            x_ = math.cos(a)
            y -= 0.030 * sum(math.exp(-((x_ - c) / 0.30) ** 2) for c in (-0.38, 0.38)) * math.sin(PI * (v - 0.5) / 0.3)
        return V3((rx * k * math.cos(a), y, 0.29 + 0.385 * v))
    _grille(R, ma, nu, nv, buste, nom='buste')
    O._tube(R, or_, [buste(i / 60, 0.40) * 1.0 for i in range(61)], 0.0075, 120, 8)
    O._tube(R, or_, [buste(i / 60, 0.815) for i in range(61)], 0.0055, 120, 8)
    O._sphere(R, or_, 0.020, buste(0.75, 0.815) + V3((0, -0.006, 0)), 16, 10, (1, 0.55, 1))
    # le cou
    O._tour(R, ma, [(0.052, 0.655), (0.040, 0.690), (0.036, 0.730), (0.040, 0.765)], 40, ech=(1, 0.92, 1), fond=False)
    # la tête
    h = 0.262
    T = _vide(R, (0, -0.008, 0.745), nom='tete_s')
    H = _vide(T, (0, -0.006, 0.105), nom='crane')
    _tete(H, ma, h)
    P = lambda x, z, av=0.0: V3((x * h, (_face_y(x, z) - av) * h, z * h))

    def ligne(par, mat, pts, ray, av=0.004, n=24):
        O._tube(par, mat, [P(x, z, av) for x, z in pts], ray, n, 8)
    # sourcils fins
    for s in (-1, 1):
        ligne(H, trait, [(s * 0.052, 0.118), (s * 0.120, 0.145), (s * 0.190, 0.140), (s * 0.235, 0.108)], [0.0012, 0.0021, 0.0003], 0.006)

    def oeil(par, s, ouv, regard=0.0):
        cx, cz = s * 0.138, 0.040
        E = _vide(par, nom='oeil%d' % (s + 1))
        if ouv <= 0.05:
            ligne(E, trait, [(cx - 0.068, cz + 0.004), (cx, cz - 0.026), (cx + 0.068, cz + 0.010)], [0.0008, 0.0028, 0.0008], 0.008)
            ligne(E, ma, [(cx - 0.070, cz + 0.020), (cx, cz + 0.004), (cx + 0.070, cz + 0.026)], [0.002, 0.0062, 0.002], 0.004)
            return E
        y = _face_y(cx, cz)
        O._sphere(E, blanc, 0.060 * h, V3((cx * h, (y + 0.028) * h, cz * h)), 28, 18, (1.18, 0.62, 0.72 * ouv))
        yi = y + 0.028 - 0.060 * 0.62
        O._sphere(E, iris, 0.031 * h, V3(((cx + regard) * h, (yi - 0.001) * h, cz * h)), 20, 14, (1, 0.32, 1))
        O._sphere(E, _lueur('glint_s', (1.0, 0.95, 0.9), 2.5), 0.0075 * h, V3(((cx + regard - 0.010) * h, (yi - 0.014) * h, (cz + 0.012) * h)), 8, 6)
        hz = 0.040 * ouv
        haut = [(cx - s * 0.070, cz - 0.004), (cx - s * 0.020, cz + hz), (cx + s * 0.030, cz + hz * 0.92), (cx + s * 0.080, cz + 0.014)]
        bas = [(cx - s * 0.070, cz - 0.004), (cx, cz - hz * 0.78), (cx + s * 0.080, cz + 0.014)]
        O._tube(E, ma, [P(x, z + 0.012, 0.004) for x, z in haut], [0.0022, 0.0040, 0.0022], 24, 8)
        O._tube(E, trait, [P(x, z, 0.010) for x, z in haut], [0.0006, 0.0022, 0.0008], 24, 6)
        O._tube(E, ma, [P(x, z - 0.008, 0.002) for x, z in bas], [0.001, 0.0028, 0.001], 24, 8)
        return E

    def bouche(par, kind):
        B = _vide(par, nom='bouche')
        if kind == 'moue':
            ligne(B, levres, [(-0.052, -0.250), (-0.020, -0.226), (0, -0.234), (0.020, -0.226), (0.052, -0.250)], [0.0012, 0.0042, 0.0034, 0.0042, 0.0012], 0.006)
            ligne(B, levres, [(-0.046, -0.262), (0, -0.292), (0.046, -0.262)], [0.0012, 0.0055, 0.0012], 0.006)
        elif kind == 'o':
            c = P(0, -0.262, 0.004)
            O._anneau(B, levres, 0.028 * h, 0.017 * h, 0.017 * h, c, (PI / 2, 0, 0), 28)
            O._sphere(B, _m('creux_b', (0.03, 0.008, 0.008), 0.6), 0.024 * h, c + V3((0, 0.004, 0)), 14, 10, (1, 0.4, 1.1))
        else:   # sourire en coin
            ligne(B, levres, [(-0.085, -0.262), (-0.030, -0.232), (0, -0.244), (0.030, -0.228), (0.108, -0.205)], [0.0008, 0.0038, 0.0032, 0.004, 0.0008], 0.007)
            ligne(B, trait, [(-0.082, -0.262), (0, -0.264), (0.104, -0.207)], [0.0006, 0.0018, 0.0006], 0.009)
            ligne(B, levres, [(-0.060, -0.274), (0.005, -0.300), (0.080, -0.232)], [0.001, 0.0048, 0.001], 0.006)
        return B
    # expressions : A « chut » (regard de côté), B surprise d'un œil entre les doigts, C clin d'œil
    expr = []
    for i, (og, od, regard, kb) in enumerate(((0.80, 0.80, 0.022, 'moue'), (1.15, 1.15, -0.004, 'o'), (0.0, 1.0, -0.014, 'sourire'))):
        E = _vide(H, nom='expr%d' % i)
        oeil(E, -1, og, regard)
        oeil(E, 1, od, regard)
        bouche(E, kb)
        expr.append(E)
    # la chevelure : mèches qui partent de la raie et rejoignent le chignon
    g = random.Random(6)
    for s in (-1, 1):
        for k in range(22):
            q = k / 21
            depart = V3((s * 0.004, -0.33 + 0.55 * q * q, 0.40 + 0.09 * math.sin(PI * min(1, q * 1.4)) - 0.10 * q * q))
            milieu = V3((s * (0.30 + 0.06 * math.sin(k * 2.1)), -0.25 + 0.48 * q, 0.31 - 0.36 * q))
            bas = V3((s * (0.34 - 0.10 * q), 0.04 + 0.34 * q, 0.02 - 0.12 * q))
            fin = V3((s * 0.07, 0.42, 0.14))
            pts = [depart * h, depart.lerp(milieu, 0.5) * 1.10 * h, milieu * 1.06 * h, bas * 1.05 * h, fin * h]
            O._tube(H, ma, pts, [0.0045, 0.0095, 0.0085, 0.006, 0.003], 36, 7)
        # une boucle qui s'échappe devant l'oreille
        pts = [V3((s * (0.34 + 0.030 * math.sin(i / 30 * 4 * PI)), -0.16 - 0.030 * math.cos(i / 30 * 4 * PI), 0.10 - i / 30 * 0.55)) * h for i in range(31)]
        O._tube(H, ma, pts, [0.0050, 0.0040, 0.0008], 90, 7)
    for k in range(5):
        r = 0.20 - k * 0.028
        O._tube(H, ma, [V3((r * math.cos(a), 0.44 + k * 0.045 + 0.02 * math.sin(a * 3), 0.16 + r * math.sin(a))) * h
                        for a in [TAU * i / 24 + k for i in range(27)]], [0.012, 0.010, 0.004], 54, 8)
    # diadème de feuilles d'or
    arc = lambda a: V3((0.325 * math.sin(a), -0.355 * math.cos(a) + 0.02, 0.335 - 0.07 * (1 - math.cos(a)))) * h
    O._tube(H, or_, [arc(-1.9 + 3.8 * i / 30) for i in range(31)], 0.0030, 60, 8)
    for i in range(17):
        a = -1.6 + 3.2 * i / 16
        p = arc(a)
        s = -1 if a > 0 else 1
        t = 0.030 if i != 8 else 0.0
        if t:
            O._tube(H, or_, [p, p + V3((s * 0.012, -0.004, 0.016)), p + V3((s * 0.022, -0.003, 0.028))], [0.0015, 0.0075, 0.0003], 12, 7, aplati=0.3)
    O._sphere(H, _lueur('gemme_s', (0.15, 0.55, 1.0), 1.4, (0.0, 0.05, 0.2)), 0.0095, arc(0) + V3((0, -0.006, 0.004)), 14, 10, (1, 0.6, 1.3))

    # les bras : de l'épaule au coude, puis la main aux doigts déliés
    def bras(par, s, coude, main, doigts, paume_r=0.021):
        E = V3((s * 0.150, 0.004, 0.565))
        C, H_ = V3(coude), V3(main)
        _sculpte(par, ma, [('m', [E, E.lerp(C, 0.5), C], [0.044, 0.035, 0.027]), ('m', [C, C.lerp(H_, 0.55), H_], [0.027, 0.023, 0.015]),
                           ('b', H_, paume_r, (0.9, 0.6, 1.1))], 0.0028, 2, 'bras')
        for base, mi, fin in doigts:
            O._tube(par, ma, [H_ + V3(base), H_ + V3(mi), H_ + V3(fin)], [0.0112, 0.0092, 0.0064], 20, 10)
    poses = [_vide(R, nom='pose%d' % i) for i in range(3)]
    bouche_p = V3((0, -0.014 - 0.47 * h, 0.850 - 0.262 * h))
    # A : « chut », l'index dressé devant les lèvres, les autres repliés
    m = bouche_p + V3((0.028, -0.020, -0.066))
    bras(poses[0], 1, (0.165, -0.075, 0.395), m, [
        ((-0.006, -0.004, 0.012), (-0.022, -0.010, 0.052), (-0.026, -0.004, 0.098)),
        ((-0.010, 0.004, 0.012), (-0.034, -0.006, 0.026), (-0.020, 0.004, 0.008)),
        ((-0.008, 0.006, 0.000), (-0.032, -0.002, 0.008), (-0.016, 0.006, -0.008)),
        ((-0.006, 0.006, -0.010), (-0.026, 0.000, -0.010), (-0.012, 0.008, -0.022)),
        ((0.012, -0.004, 0.006), (0.002, -0.022, 0.030), (-0.016, -0.018, 0.036))])
    bras(poses[0], -1, (-0.195, -0.015, 0.430), (-0.075, -0.115, 0.400), [
        ((0.012, -0.004, 0.006 - k * 0.012), (0.038, -0.006, 0.006 - k * 0.013), (0.058, 0.004, 0.000 - k * 0.014)) for k in range(4)])
    # B : les mains sur les yeux, un œil entre deux doigts écartés
    yz = 0.850 + 0.040 * h
    yy = -0.014 - 0.47 * h - 0.012
    for s in (-1, 1):
        m = V3((s * 0.085, yy - 0.002, yz - 0.052))
        cibles = ((0.014, 0.060), (0.036, 0.072), (0.060, 0.064), (0.080, 0.046))
        doigts = []
        for k, (x, dz) in enumerate(cibles):
            fin = V3((s * x, yy - 0.006, yz + dz - 0.018))
            if s > 0 and k == 1:
                fin.x, fin.z = s * 0.052, yz + 0.062
            if s > 0 and k == 0:
                fin.x, fin.z = s * 0.004, yz + 0.048
            b = m + V3((-s * (0.010 - k * 0.006), -0.004, 0.012))
            doigts.append((tuple(b - m), tuple(b.lerp(fin, 0.5) + V3((0, -0.008, 0)) - m), tuple(fin - m)))
        doigts.append(((-s * 0.012, -0.002, -0.004), (-s * 0.038, -0.004, -0.016), (-s * 0.056, 0.002, -0.014)))
        bras(poses[1], s, (s * 0.205, -0.085, 0.545), m, doigts)
    # C : le pied de nez, le pouce au bout du nez, les doigts en éventail
    nez = V3((0, -0.014 - 0.50 * h, 0.850 - 0.12 * h))
    m = nez + V3((0.052, -0.052, -0.018))
    doigts = [((-0.010, 0, 0.004), (-0.028, 0.022, 0.012), (-0.046, 0.046, 0.016))]
    for k, a in enumerate((1.95, 1.40, 0.85, 0.30)):
        d = V3((math.cos(a), 0, math.sin(a)))
        doigts.append((tuple(d * 0.014 + V3((0, -0.002 * k, 0))), tuple(d * 0.048 + V3((0, -0.012, 0))), tuple(d * 0.082 + V3((0, -0.010, 0)))))
    bras(poses[2], 1, (0.210, -0.085, 0.510), m, doigts)
    bras(poses[2], -1, (-0.255, 0.000, 0.475), (-0.135, -0.075, 0.385), [
        ((0.010, -0.004, 0.006 - k * 0.012), (0.028, -0.010, -0.006 - k * 0.012), (0.030, -0.006, -0.030 - k * 0.010)) for k in range(4)])
    # la bougie qui la surveille
    bx, by = -0.31, -0.08
    O._tour(R, or_, [(0.056, 0.16), (0.060, 0.172), (0.016, 0.188), (0.012, 0.37), (0.024, 0.40), (0.012, 0.43), (0.034, 0.455), (0.038, 0.470), (0.001, 0.47)], 32, (bx, by, 0))
    O._tour(R, _m('cire', (0.75, 0.62, 0.40), 0.35, 0, Subsurface_Weight=0.4, Subsurface_Scale=0.05), [(0.019, 0.47), (0.019, 0.61), (0.013, 0.622), (0.001, 0.618)], 24, (bx, by, 0))
    F = _vide(R, (bx, by, 0.622), nom='flamme_s')
    O._sphere(F, _lueur('flamme_s', (1.0, 0.33, 0.02), 4.5), 0.017, (0, 0, 0.034), 16, 12, (0.85, 0.85, 2.2))
    O._sphere(F, _lueur('flamme_c', (1.0, 0.75, 0.25), 6), 0.008, (0, -0.012, 0.022), 10, 8, (1, 1, 1.8))
    feu = _lampe(R, (bx + 0.02, by - 0.08, 0.68), 2.2, (1.0, 0.55, 0.2), 0.03)
    fume = _grains(R, _lueur('fume_s', (0.18, 0.35, 0.9), 1.4), random.Random(3), 16, 0.008, ((bx - 0.01, bx + 0.01), (by - 0.01, by + 0.01), (0.65, 0.67)))
    mystere = _grains(R, _lueur('mystere', (0.25, 0.65, 1.0), 4), random.Random(5), 45, 0.0048, ((-0.22, 0.22), (-0.2, 0.0), (0.45, 1.0)))
    _D[R.name] = dict(T=T, poses=poses, expr=expr, F=F, feu=feu, fume=fume, mystere=mystere)
    return R


def statue_action(R, n):
    d = _D[R.name]
    quelle = lambda u: 0 if u < 0.27 or u >= 0.93 else 1 if u < 0.60 else 2
    for i in range(3):
        D2._voir(d['poses'][i], n, lambda u, i=i: quelle(u) == i)
        D2._voir(d['expr'][i], n, lambda u, i=i: quelle(u) == i)
    tetes = (Euler((0.06, 0.09, -0.16)), Euler((0.02, -0.07, 0.06)), Euler((-0.08, 0.17, 0.05)))
    _anim(d['T'], n, lambda u: tetes[quelle(u)], 'rotation_euler')
    noir = lambda u: max(_cloche(u, b - 0.07, b + 0.05) for b in D2._BASCULES)
    _anim(d['F'], n, lambda u: Vector((1, 1, max(0.12, 1 - 0.9 * noir(u) + 0.08 * math.sin(u * 60)))), 'scale')
    _anim(d['F'], n, lambda u: Euler((0, 0.9 * noir(u) + 0.10 * math.sin(TAU * 5 * u), 0)), 'rotation_euler')
    _energie(d['feu'], n, lambda u: 2.6 * (1 - 0.85 * noir(u)))
    for i, o in enumerate(d['mystere']):
        b = D2._BASCULES[i % 3]
        p0, a = o.location.copy(), i * 2.4
        s = lambda u, b=b: ((u - b + 0.02) % 1.0) / 0.16
        _anim(o, n, lambda u, p0=p0, a=a, s=s: p0 + Vector((0.11 * math.cos(a) * s(u), 0, 0.11 * math.sin(a) * s(u))))
        _anim(o, n, lambda u, s=s: Vector((1, 1, 1)) * (1 - s(u) if s(u) < 1 else 0.0003), 'scale')
    for i, o in enumerate(d['fume']):
        p0 = o.location.copy()
        s = lambda u, i=i: ((u - 0.27 - i * 0.012) % 0.33) / 0.20
        _anim(o, n, lambda u, p0=p0, s=s, i=i: p0 + Vector((0.035 * math.sin(s(u) * 7 + i), 0, 0.22 * s(u))))
        _anim(o, n, lambda u, s=s: Vector((1, 1, 1)) * (math.sin(math.pi * s(u)) if s(u) < 1 else 0.0003), 'scale')


# ---------------------------------------------------------------- catalogue

REPRISES = {
    'lampe-huile': dict(C2.MERVEILLES['lampe-huile'], faire=lampe_huile, action=lampe_action, k={},
                        etiquette='La lampe à huile vacille ; le chat de fumée se réveille, bâille, et se recouche.',
                        effet='chat de fumée mauve, petits « z » d\'or', son='souffle, long bâillement, « pouf »',
                        pose=0.58, marge=1.06, az=6, el=9),
    'f-theiere-etoiles': dict(J.MERVEILLES['f-theiere-etoiles'], faire=theiere_etoiles, action=theiere_etoiles_action),
    'tableau': dict(D2.MERVEILLES['tableau'], faire=tableau, action=tableau_action, pose=0.24, az=20),
    'statue': dict(D2.MERVEILLES['statue'], faire=statue, action=statue_action, az=10, el=5, pose=0.10, marge=1.05, cle=0.62, contre=1.2, expo=-0.15),
}
