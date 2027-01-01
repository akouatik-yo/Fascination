"""Reprises (c) : le petit train, le coffre de la jungle, l'orage en bocal, l'oiseau de feu."""
import math
import random

import bpy
from mathutils import Vector, Matrix, Euler, noise

import objets as O
import objets_matieres as M
import merveilles_jouets as J
import merveilles_voyages as Vy
from decor_insolite import _sculpte
from reprises_a import verre_clair, _nv, _maths, effacer, lisse, bosse, V3, PI, TAU, _longueur, _gauss
from reprises_b import pbr, lum, maille, grille, vide, voile_fin
from merveilles_vivant import cle, cle_forme

_D = {}


def mat_col(nom, rugo=0.5, emis=0.12, metal=0.0, relief=0.0, ech=120.0, **k):
    """Matière dont la couleur vient des sommets ('col'), avec un grain en relief facultatif."""
    m = pbr(nom, (1, 1, 1), rugo, metal, emis, (1, 1, 1), **k)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    at = nt.nodes.new('ShaderNodeAttribute')
    at.attribute_name = 'col'
    nt.links.new(at.outputs['Color'], b.inputs['Base Color'])
    nt.links.new(at.outputs['Color'], b.inputs['Emission Color'])
    if relief:
        tc = nt.nodes.new('ShaderNodeTexCoord').outputs['Object']
        br = nt.nodes.new('ShaderNodeTexNoise')
        br.inputs['Scale'].default_value, br.inputs['Detail'].default_value = ech, 6
        nt.links.new(tc, br.inputs['Vector'])
        bp = nt.nodes.new('ShaderNodeBump')
        bp.inputs['Strength'].default_value, bp.inputs['Distance'].default_value = 1.0, relief
        nt.links.new(br.outputs['Fac'], bp.inputs['Height'])
        nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m


def figer(o):
    """Applique les modificateurs (remaillage…) : sans cela les couleurs par point sont perdues au rendu."""
    if not o.modifiers:
        return
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    o.modifiers.clear()
    o.data = me


def peindre(o, f):
    figer(o)
    a = o.data.color_attributes.get('col') or o.data.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
    nor = [v.normal.copy() for v in o.data.vertices]
    for i, v in enumerate(o.data.vertices):
        a.data[i].color = (*f(v.co, nor[i]), 1.0)


def _mats(o):
    return o.data.materials[0].name if o.type == 'MESH' and o.data.materials and o.data.materials[0] else ''


# ================================================================ 9. le petit train et sa montagne

RT, ZR, A0, A1, W_, HT = 0.205, 0.015, math.radians(42), math.radians(142), 0.034, 0.090


def _crete(x, y):
    p = V3((x * 14, y * 14, 0.3))
    return sum((1 - abs(noise.noise(p * k))) ** 2 / k for k in (1, 2.1, 4.3)) / 1.72


def _haut(x, y):
    r, a = math.hypot(x, y), math.atan2(y, x) % TAU
    d1 = math.hypot(x - 0.000, y - 0.050)
    d2 = math.hypot(x + 0.085, y - 0.015)
    d3 = math.hypot(x - 0.095, y - 0.030)
    h = max(0.285 * max(0, 1 - d1 / 0.170) ** 1.35, 0.170 * max(0, 1 - d2 / 0.105) ** 1.2, 0.150 * max(0, 1 - d3 / 0.100) ** 1.2)
    h *= 0.62 + 0.55 * _crete(x, y)
    # le tunnel : le rocher passe au-dessus de la voie
    dans = lisse(A0 - 0.16, A0, a) * (1 - lisse(A1, A1 + 0.16, a))
    couvre = (HT + 0.030 + 0.020 * _crete(x, y)) * (1 - lisse(W_ + 0.012, W_ + 0.045, abs(r - RT))) * dans
    h = max(h, couvre)
    # la voie reste libre ailleurs
    if not (A0 <= a <= A1):
        h *= lisse(W_ + 0.002, W_ + 0.035, RT - r)
    return max(0.0, h * (1 - lisse(0.232, 0.252, r)))


def _sapin(parent, pos, h, m, g):
    x, y, z = pos
    O._tube(parent, pbr('tronc%d' % g.randrange(1 << 30), (0.05, 0.025, 0.008), 0.9), [(x, y, z - 0.004), (x, y, z + h * 0.3)], h * 0.05, 2, 6)
    v, f, col = [], [], []
    for k in range(5):
        zz = z + h * (0.16 + 0.17 * k)
        rr = h * 0.33 * (1 - k * 0.165)
        n = 18
        base = len(v)
        for j in range(n):
            q = TAU * j / n + k
            rj = rr * (1 if j % 2 == 0 else 0.55) * g.uniform(0.85, 1.1)
            v.append(V3((x + rj * math.cos(q), y + rj * math.sin(q), zz - (0.10 * h if j % 2 == 0 else 0.02 * h))))
            col.append(V3((0.045, 0.22, 0.075)).lerp(V3((0.55, 0.68, 0.70)), 0.55 if (j % 2 == 0 and k > 1) else 0.0))
        v.append(V3((x, y, zz + h * 0.20)))
        col.append(V3((0.010, 0.07, 0.035)) if k < 4 else V3((0.7, 0.8, 0.85)))
        for j in range(n):
            f.append((base + j, base + (j + 1) % n, base + n))
    maille('sapin', v, f, m, parent, col=col, lisser=False)


def train():
    R = J.train()
    g = random.Random(7)
    p = J.parties(R)
    mauvais = ('f_mousse_roc', 'f_roche', 'f_sapin', 'f_brin_mousse')
    effacer([o for o in R.children if any(x in _mats(o) for x in mauvais) or o.name.startswith('paroi')])
    # la montagne : falaises stratifiées, alpages, neige
    roche = mat_col('montagne', 0.75, 0.05, relief=0.007, ech=75)

    def teinte(co, no):
        z = co.z + 0.010 * noise.noise(co * 30)
        bande = 0.5 + 0.5 * math.sin(z * 260 + 3 * noise.noise(co * 22))
        c = V3((0.20, 0.125, 0.085)).lerp(V3((0.50, 0.36, 0.23)), bande)
        pente = no.z
        if pente > 0.60 and z < 0.175:
            c = c.lerp(V3((0.10, 0.22, 0.022)), lisse(0.60, 0.80, pente))
        neige = lisse(0.165, 0.195, z + 0.030 * (pente - 0.4) + 0.018 * noise.noise(co * 55))
        return c.lerp(V3((0.82, 0.86, 0.95)), neige)
    nr, na = 90, 240
    v, f = [], []
    for j in range(nr + 1):
        r = 0.004 + 0.250 * j / nr
        for i in range(na):
            a = TAU * i / na
            x, y = r * math.cos(a), r * math.sin(a)
            dans = A0 <= a <= A1
            h = _haut(x, y)
            if not dans and abs(r - RT) < W_:
                h = 0.0
            v.append(V3((x, y, 0.0035 + h)))
    for j in range(nr):
        for i in range(na):
            k, k2 = j * na + i, j * na + (i + 1) % na
            f.append((k, k + na, k2 + na, k2))
    o = maille('montagne', v, f, roche, R, col=[(0.1, 0.1, 0.1)] * len(v))
    o.data.set_sharp_from_angle(angle=math.radians(38))
    o.data.update()
    peindre(o, teinte)
    # les deux bouches du tunnel : le rocher plein autour de l'arche
    for a, sens in ((A0, 1), (A1, -1)):
        v, f = [], []
        n = 40
        for j in range(n + 1):
            r = RT - 0.075 + 0.120 * j / n
            u = (r - RT) / W_
            bas = ZR + 0.046 + 0.030 * math.sqrt(max(0, 1 - u * u)) if abs(u) <= 1 else 0.003
            x, y = r * math.cos(a), r * math.sin(a)
            haut = max(bas, 0.0035 + _haut(r * math.cos(a + sens * 0.005), r * math.sin(a + sens * 0.005)))
            v += [V3((x, y, bas)), V3((x, y, (bas + haut) / 2)), V3((x, y, haut))]
        for j in range(n):
            for k in range(2):
                q = j * 3 + k
                f.append((q, q + 3, q + 4, q + 1))
        o = maille('front', v, f, roche, R, col=[(0.24, 0.16, 0.10)] * len(v), lisser=False)
        peindre(o, lambda co, no: V3((0.17, 0.11, 0.075)).lerp(V3((0.40, 0.29, 0.19)), 0.5 + 0.5 * math.sin(co.z * 260)))
        d = V3((math.cos(a), math.sin(a), 0))
        O._sphere(R, pbr('fond_tunnel%d' % sens, (0.002, 0.001, 0.0005), 1.0), 0.030,
                  d * RT + V3((0, 0, 0.035)) + V3((-d.y, d.x, 0)) * sens * 0.075, 16, 12)
    vert = mat_col('aiguilles', 0.8, 0.22)
    nb = 0
    while nb < 95:
        a, r = g.uniform(0, TAU), math.sqrt(g.random()) * 0.24
        x, y = r * math.cos(a), r * math.sin(a)
        h = _haut(x, y)
        if abs(r - RT) < W_ + 0.012 and not (A0 <= a <= A1):
            continue
        if h > 0.135 or (abs(x - 0.030) < 0.040 and y < 0.03):
            continue
        _sapin(R, (x, y, 0.002 + h), g.uniform(0.028, 0.055) * (1.15 if h < 0.02 else 0.9), vert, g)
        nb += 1
    # herbes et cailloux sur le plateau
    herbe = mat_col('herbe', 0.85, 0.14)
    v, f, col = [], [], []
    for i in range(2600):
        a, r = g.uniform(0, TAU), math.sqrt(g.random()) * 0.242
        x, y = r * math.cos(a), r * math.sin(a)
        if abs(r - RT) < 0.034:
            continue
        z = 0.003 + _haut(x, y)
        if z > 0.06:
            continue
        b = len(v)
        e = g.uniform(0.6, 1.4)
        q = g.uniform(0, TAU)
        d = V3((math.cos(q), math.sin(q), 0)) * 0.0022 * e
        v += [V3((x, y, z)) - d, V3((x, y, z)) + d, V3((x + g.uniform(-.003, .003), y, z + 0.0075 * e))]
        f.append((b, b + 1, b + 2))
        c = V3((0.07, 0.17, 0.01)).lerp(V3((0.28, 0.36, 0.03)), g.random())
        col += [c * 0.6, c * 0.6, c]
    maille('herbes', v, f, herbe, R, col=col, lisser=False)
    # la cascade et son petit lac
    eau = voile_fin('cascade', 1.25, 0.85, 0.4)

    def chute(t):
        v, col, al = [], [], []
        nu, nv = 10, 46
        for j in range(nv + 1):
            u = j / nv
            y = 0.020 - 0.135 * u
            x = 0.030 + 0.010 * math.sin(u * 5)
            z = max(0.004, _haut(x, y)) + 0.012 if u < 0.86 else 0.007
            larg = 0.007 + 0.013 * u
            for i in range(nu + 1):
                s = i / nu - 0.5
                xx = x + s * larg * 2
                zz = max(0.006, 0.006 + _haut(xx, y)) if u < 0.9 else 0.007
                v.append(V3((xx, y - 0.004, max(zz, z - 0.012))))
                raie = 0.5 + 0.5 * math.sin(TAU * (u * 5 - t * 8) + i * 2.3 + 2 * math.sin(i * 5.1))
                col.append(V3((0.08, 0.30, 0.55)).lerp(V3((0.85, 0.96, 1.0)), raie ** 2))
                al.append(0.75 + 0.25 * raie)
        f = [(j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i) for j in range(nv) for i in range(nu)]
        return v, f, col, al
    v, f, col, al = chute(0.0)
    casc = maille('cascade', v, f, eau, R, col=col, alpha=al)
    casc.visible_shadow = False
    lac = pbr('lac', (0.02, 0.16, 0.26), 0.04, 0.3, 0.12, (0.05, 0.3, 0.45), Coat_Weight=1.0)
    O._tour(R, lac, [(0.001, 0.0072), (0.044, 0.0068), (0.050, 0.0035)], 48, (0.036, -0.120, 0), ech=(1.25, 0.85, 1), fond=False)
    ecume = lum('ecume_c', (0.75, 0.90, 1.0), 0.9)
    for i in range(34):
        O._sphere(R, ecume, g.uniform(0.0016, 0.0042), (0.036 + g.gauss(0, 0.014), -0.108 + g.gauss(0, 0.006), 0.008), 8, 6)
    # un chalet éclairé
    chx, chy = -0.085, -0.095
    bois = pbr('chalet', (0.26, 0.11, 0.035), 0.6, 0.0, 0.05)
    O._boite(R, bois, (0.046, 0.034, 0.030), (chx, chy, 0.018), 0.003)
    toit = pbr('toit_ch', (0.45, 0.035, 0.02), 0.5, 0.0, 0.08)
    for s in (-1, 1):
        O._boite(R, toit, (0.058, 0.028, 0.005), (chx, chy + s * 0.010, 0.040), 0.002, 1, (-s * 0.62, 0, 0))
    for dx in (-0.012, 0.012):
        O._boite(R, lum('fenetre_ch', (1.0, 0.55, 0.08), 5), (0.009, 0.002, 0.011), (chx + dx, chy - 0.0175, 0.020), 0.0008)
    # la vapeur : des bouffées cotonneuses, éclairées par-dessus
    effacer([o for B in p['fumee'].children for o in B.children])
    vap, nt, out = _nv('vapeur3')             # pas de volume : une peau de coton, éclairée par-dessus
    N, L = nt.nodes.new, nt.links.new
    geo = N('ShaderNodeNewGeometry')
    sz = N('ShaderNodeSeparateXYZ')
    L(geo.outputs['Normal'], sz.inputs[0])
    rp = N('ShaderNodeValToRGB')
    el = rp.color_ramp.elements
    el.new(0.5)
    for e, (pos, c) in zip(el, ((0.15, (0.28, 0.27, 0.32)), (0.55, (0.66, 0.62, 0.62)), (0.95, (1.0, 0.93, 0.82)))):
        e.position, e.color = pos, (*c, 1)
    L(_maths(nt, 'ADD', _maths(nt, 'MULTIPLY', sz.outputs['Z'], 0.5), 0.5), rp.inputs['Fac'])
    em = N('ShaderNodeEmission')
    L(rp.outputs['Color'], em.inputs['Color'])
    lw = N('ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = 0.5
    tr = N('ShaderNodeBsdfTransparent')
    mix = N('ShaderNodeMixShader')
    L(_maths(nt, 'MULTIPLY', _maths(nt, 'POWER', _maths(nt, 'SUBTRACT', 1.0, lw.outputs['Facing']), 1.4), 0.9), mix.inputs[0])
    L(tr.outputs[0], mix.inputs[1])
    L(em.outputs[0], mix.inputs[2])
    L(mix.outputs[0], out.inputs['Surface'])
    bpy.context.scene.cycles.transparent_max_bounces = 32
    ico = O._sphere(R, vap, 1.0, (0, 0, 0), 20, 14)
    me = ico.data
    bpy.data.objects.remove(ico)
    for B in p['fumee'].children:
        k = B['k']
        for i, (dx, dz, r) in enumerate(((0, 0, 0.018), (0.012, 0.007, 0.013), (-0.011, 0.005, 0.012))):
            o = O._lier(bpy.data.objects.new('bouffee', me))
            o.parent, o.location, o.scale = B, (dx, 0.002 * i, dz), (r, r, r * 0.9)
            o.visible_shadow = False
    _D[R.name] = (casc, chute)
    return R


def train_action(R, n):
    maj = J.train_action(R, n)
    casc, chute = _D[R.name]

    def maj2(t):
        maj(t)
        v, f, col, al = chute(t)
        a = casc.data.color_attributes['col']
        a.data.foreach_set('color', [x for c in col for x in (c[0], c[1], c[2], 1.0)])
        casc.data.update()
    maj2(0.0)
    return maj2


# ================================================================ 10. le coffre de la jungle

def _feuille_sculptee(parent, base, bout, normale, larg, mat, nervure, epais=0.006, nom='f_sc'):
    """Grande feuille en relief : bord denté, limbe bombé, nervures saillantes. Détachée du fond."""
    base, bout, nz = V3(base), V3(bout), V3(normale).normalized()
    d = bout - base
    c = nz.cross(d).normalized()

    def pt(a, s, plus=0.0):
        w = larg * math.sin(PI * min(0.97, a ** 0.72)) ** 0.9 * (1 - 0.25 * a)
        dent = 1 + 0.09 * abs(math.sin(a * 28)) * (abs(s) > 0.9)
        h = 0.002 + epais * math.sin(PI * min(0.95, a * 0.9 + 0.05)) * (0.45 + 0.55 * abs(math.sin(PI * s * 0.9)))
        h += 0.0028 * abs(s) ** 2 + plus
        return base + d * a + c * (s * w * dent) + nz * h
    v, f = grille(20, 8, lambda a, b: pt(a, 2 * b - 1))
    maille(nom, v, f, mat, parent)
    v, f = grille(20, 8, lambda a, b: pt(a, 2 * b - 1, -0.0035))
    maille(nom, v, f, mat, parent)
    for s in (-1, 1):
        O._tube(parent, mat, [pt(i / 20, s, -0.0017) for i in range(21)], 0.0021, 36, 5)
    O._tube(parent, nervure, [pt(i / 12, 0, 0.0012) for i in range(13)], [0.0036, 0.0022, 0.0006], 30, 8)
    for i in range(1, 6):
        a = 0.10 + 0.13 * i
        for s in (-1, 1):
            O._tube(parent, nervure, [pt(a - 0.05, 0.03 * s, 0.001), pt(a + 0.04, 0.45 * s, 0.0012), pt(a + 0.12, 0.85 * s, 0.001)],
                    [0.0018, 0.0012, 0.0003], 16, 6)


def _tigre(parent):
    peau = mat_col('pelage', 0.75, 0.16, relief=0.0025, ech=420, Sheen_Weight=0.35)
    T = vide(parent, nom='tigre')

    def sculpte(par, formes, voxel, f):
        o = _sculpte(par, peau, formes, voxel, 2, 'tg')
        o.data.update()
        peindre(o, f)
        return o
    orange, creme, noir_c = V3((0.95, 0.30, 0.012)), V3((0.95, 0.78, 0.48)), V3((0.015, 0.006, 0.003))

    def pelage(co, no):
        x, y, z = co.x, co.y, co.z
        c = orange.lerp(V3((0.75, 0.16, 0.005)), 0.5 + 0.5 * noise.noise(co * 60))
        museau = math.exp(-((x / 0.036) ** 2 + ((z + 0.026) / 0.024) ** 2) ** 2) * (y < -0.015)
        joues = math.exp(-(((abs(x) - 0.052) / 0.024) ** 2 + ((z + 0.030) / 0.022) ** 2))
        sourc = math.exp(-(((abs(x) - 0.028) / 0.015) ** 2 + ((z - 0.032) / 0.008) ** 2)) * (y < -0.01)
        c = c.lerp(creme, min(1, museau + joues + sourc * 1.2))
        # rayures : front, joues, crâne
        w = noise.noise(co * 45) * 0.8
        front = math.sin(x * 300 + w * 3 + 1.6) > 0.55 and z > 0.040 and abs(x) < 0.052
        cote = math.sin(z * 260 + abs(x) * 60 + w * 2) > 0.62 and abs(x) > 0.043 and z < 0.052
        dos = math.sin(x * 190 + w * 2) > 0.5 and y > 0.02
        if (front or cote or dos) and museau < 0.3:
            c = c.lerp(noir_c, 0.92)
        return c
    sculpte(T, [('b', (0, 0, 0), 0.070, (1.10, 0.86, 0.94)), ('b', (-0.040, -0.014, -0.026), 0.034), ('b', (0.040, -0.014, -0.026), 0.034),
                ('b', (-0.017, -0.052, -0.026), 0.021), ('b', (0.017, -0.052, -0.026), 0.021), ('b', (0, -0.040, -0.048), 0.020),
                ('m', [(0, -0.050, 0.030), (0, -0.068, -0.006)], [0.012, 0.012])], 0.0032, pelage)
    for s in (-1, 1):
        sculpte(T, [('b', (s * 0.060, 0.004, 0.058), 0.027, (1, 0.55, 1.05))], 0.0028,
                lambda co, no: creme * 0.8 if (no.y < -0.6 and (co.z - 0.058) ** 2 + (abs(co.x) - 0.060) ** 2 < 0.016 ** 2) else (noir_c if co.z > 0.068 else orange))
    rose = pbr('truffe', (0.75, 0.12, 0.14), 0.25, 0.0, 0.15)
    O._sphere(T, rose, 0.0105, (0, -0.0765, -0.010), 20, 14, (1.35, 0.7, 0.8))
    trait = pbr('trait_t', (0.01, 0.003, 0.002), 0.5)
    O._tube(T, trait, [(0, -0.076, -0.018), (0, -0.074, -0.032)], 0.0017, 6, 6)
    for s in (-1, 1):
        O._tube(T, trait, [(0, -0.074, -0.032), (s * 0.012, -0.072, -0.039), (s * 0.026, -0.062, -0.034)], [0.0017, 0.0015, 0.0005], 14, 6)
        for k, dz in enumerate((0.006, -0.004, -0.013)):
            O._tube(T, lum('moustache', (1.0, 0.93, 0.80), 0.9), [(s * 0.028, -0.071, -0.024 + dz * 0.4), (s * 0.075, -0.070, -0.022 + dz),
                                                                    (s * 0.120, -0.048, -0.028 + dz * 2.4)], [0.0008, 0.0002], 16, 5)
    yeux = []
    for s in (-1, 1):
        E = vide(T, (s * 0.029, -0.0585, 0.010), 'oeil_t%d' % (s + 1))
        O._sphere(E, pbr('iris_t%d' % (s + 1), (1.0, 0.62, 0.02), 0.08, 0.2, 0.85, (1.0, 0.55, 0.0), Coat_Weight=1.0), 0.0150, (0, 0, 0), 28, 18, (1.1, 0.55, 0.92))
        O._sphere(E, trait, 0.0078, (0, -0.0070, 0), 20, 14, (0.62, 0.35, 1.1))
        O._sphere(E, lum('gl_t', (1, 1, 1), 5), 0.0025, (-0.0045, -0.0100, 0.0050), 8, 6)
        O._tube(E, trait, [(-0.019, 0.000, -0.001), (-0.008, -0.008, 0.013), (0.008, -0.008, 0.013), (0.019, 0.000, 0.002)], [0.001, 0.0033, 0.0033, 0.001], 20, 6)
        yeux.append(E)
    # la patte
    P = vide(parent, nom='patte_t')
    sculpte(P, [('m', [(0, 0.055, -0.010), (0, 0.010, 0.002), (0, -0.018, -0.010)], [0.020, 0.022, 0.024]),
                ('b', (-0.014, -0.030, -0.016), 0.011), ('b', (0.000, -0.035, -0.015), 0.012), ('b', (0.014, -0.030, -0.016), 0.011)],
            0.0028, lambda co, no: noir_c if (math.sin(co.y * 260) > 0.75 and co.y > 0.0) else (creme if co.y < -0.022 else orange))
    return T, yeux, P


def coffre_jungle():
    R = J.coffre_jungle()
    p = J.parties(R)
    V_ = p['couvercle']
    LX, LY, Z0, H = 0.36, 0.22, 0.028, 0.150
    zc = Z0 + H
    effacer([o for o in list(R.children) + list(V_.children) if o.name.startswith(('sculpture', 'dessus', 'feuille'))])
    effacer(list(p['oeil0'].children) + list(p['oeil1'].children))
    fond = J.bois_vrai('panneau_sombre', (0.008, 0.0025, 0.001), (0.055, 0.017, 0.006), 'x', 9, 0.3, 0.35, False)
    O._boite(R, fond, (LX - 0.030, 0.004, H - 0.030), (0, -LY / 2 + 0.002, Z0 + H / 2), 0.001)
    for s in (-1, 1):
        O._boite(R, fond, (0.004, LY - 0.030, H - 0.030), (s * (LX / 2 - 0.002), 0, Z0 + H / 2), 0.001)
    clair = J.bois_vrai('feuille_claire', (0.26, 0.085, 0.012), (0.80, 0.42, 0.11), 'z', 6, 0.24, 0.15, False)
    vert = J.bois_vrai('feuille_verte', (0.012, 0.075, 0.030), (0.10, 0.33, 0.09), 'z', 6, 0.22, 0.15, False)
    nerv = pbr('nervure_or', (1.0, 0.66, 0.22), 0.25, 1.0, 0.06)
    yb = -LY / 2 - 0.002
    for base, bout, larg, m in (((-0.010, yb, Z0 + 0.052), (-0.150, yb, Z0 + 0.128), 0.034, clair), ((-0.016, yb, Z0 + 0.048), (-0.140, yb, Z0 + 0.022), 0.024, vert),
                                ((0.010, yb, Z0 + 0.052), (0.150, yb, Z0 + 0.126), 0.034, clair), ((0.016, yb, Z0 + 0.048), (0.142, yb, Z0 + 0.020), 0.024, vert),
                                ((-0.004, yb, Z0 + 0.052), (-0.056, yb, Z0 + 0.138), 0.022, vert), ((0.004, yb, Z0 + 0.052), (0.058, yb, Z0 + 0.138), 0.022, vert),
                                ((0.000, yb, Z0 + 0.052), (0.000, yb, Z0 + 0.104), 0.020, clair)):
        _feuille_sculptee(R, base, bout, (0, -1, 0), larg, m, nerv)
    for s in (-1, 1):
        O._tube(R, nerv, [(0, yb - 0.010, Z0 + 0.048), (s * 0.05, yb - 0.014, Z0 + 0.034), (s * 0.10, yb - 0.008, Z0 + 0.062), (s * 0.150, yb - 0.006, Z0 + 0.050),
                          (s * 0.142, yb - 0.006, Z0 + 0.068)], [0.0050, 0.0038, 0.0022, 0.0008], 40, 8)
        x = s * (LX / 2 + 0.002)
        _feuille_sculptee(R, (x, 0.02 * s, Z0 + 0.030), (x, -0.070, Z0 + 0.130), (s, 0, 0), 0.032, clair, nerv)
        _feuille_sculptee(R, (x, -0.01 * s, Z0 + 0.030), (x, 0.075, Z0 + 0.120), (s, 0, 0), 0.030, vert, nerv)
    for i in range(3):
        a = TAU * i / 3
        O._sphere(R, pbr('fruit_j', (0.65, 0.04, 0.02), 0.15, 0.2, 0.15, Coat_Weight=1.0), 0.0105, (0.014 * math.cos(a), yb - 0.012, Z0 + 0.044 + 0.012 * math.sin(a)), 16, 12)
    # le couvercle (repère à la charnière : y de 0 à -LY)
    HC = 0.052
    zh = lambda y: 0.018 + HC * math.sin(PI * (0.10 + 0.80 * max(0, min(1, (y + LY - 0.006) / (LY - 0.012))))) ** 0.7
    v, f = grille(36, 30, lambda u, vv: V3(((u - 0.5) * (LX - 0.016), -LY + 0.006 + vv * (LY - 0.012), zh(-LY + 0.006 + vv * (LY - 0.012)) - 0.002)))
    maille('dos', v, f, fond, V_)
    for x0, y0, x1, y1, larg, m in ((-0.006, -0.12, -0.150, -0.180, 0.036, clair), (0.006, -0.12, 0.150, -0.175, 0.036, clair),
                                    (-0.008, -0.11, -0.145, -0.055, 0.030, vert), (0.008, -0.11, 0.146, -0.052, 0.030, vert),
                                    (0.000, -0.10, 0.010, -0.205, 0.028, clair), (0.000, -0.12, -0.030, -0.030, 0.028, vert),
                                    (-0.01, -0.13, -0.085, -0.210, 0.022, vert), (0.01, -0.13, 0.090, -0.210, 0.022, vert)):
        a, b = V3((x0, y0, zh(y0))), V3((x1, y1, zh(y1)))
        ym = (y0 + y1) / 2
        d = (zh(ym + 0.01) - zh(ym - 0.01)) / 0.02
        _feuille_sculptee(V_, a, b, (0, -d, 1), larg, m, nerv, 0.010)
    # l'intérieur et son habitant
    mousse = mat_col('lianes', 0.7, 0.14)
    g = random.Random(4)
    for i in range(34):
        x = g.choice((-1, 1)) * g.uniform(0.085, 0.160)
        y = g.uniform(-0.080, 0.080)
        base = V3((x, y, zc - 0.062))
        c = (0.015, 0.09, 0.02) if i % 2 else (0.10, 0.22, 0.02)
        _feuille_sculptee(R, base, base + V3((g.uniform(-0.02, 0.02), g.uniform(-0.035, 0.01), g.uniform(0.035, 0.068))), (0, -1, 0.35), 0.016,
                          pbr('fj%d' % i, c, 0.35, 0.0, 0.10, Coat_Weight=0.4), pbr('fjn%d' % i, (0.35, 0.50, 0.08), 0.4, 0.0, 0.1), 0.004)
    T, yeux, P = _tigre(R)
    p['lueur_y'].data.color = (1.0, 0.62, 0.28)
    p['lueur_y'].location = (0, -LY / 2 - 0.02, zc + 0.09)
    _D[R.name] = dict(T=T, yeux=yeux, P=P)
    return R


def coffre_jungle_action(R, n):
    J.coffre_jungle_action(R, n)
    d = _D[R.name]
    p = J.parties(R)
    LY, zc = 0.22, 0.178
    p['couvercle'].animation_data_clear()
    ouv = lambda t: 0.08 * bosse(0.06, 0.20, t) + (lisse(0.22, 0.40, t) - lisse(0.84, 0.95, t))
    J.anime(p['couvercle'], 'rotation_euler', lambda t: (-0.92 * ouv(t), 0, 0), n)
    monte = lambda t: lisse(0.28, 0.48, t) - lisse(0.78, 0.90, t)
    J.anime(d['T'], 'location', lambda t: (0.008 * math.sin(TAU * 2 * t) * monte(t), -0.022, zc - 0.082 + 0.125 * monte(t)), n)
    J.anime(d['T'], 'rotation_euler', lambda t: (0, 0.16 * bosse(0.62, 0.80, t), 0.18 * bosse(0.46, 0.60, t) - 0.16 * bosse(0.60, 0.74, t)), n)
    clin = lambda t: max(bosse(0.52, 0.57, t), bosse(0.70, 0.75, t))
    for E in d['yeux']:
        J.anime(E, 'scale', lambda t: (1, 1, max(0.08, 1 - 0.95 * clin(t))), n)
    # la patte passe par-dessus le bord et tape un tambour
    sort = lambda t: lisse(0.54, 0.62, t) - lisse(0.80, 0.88, t)
    J.anime(d['P'], 'location', lambda t: (0.100 + 0.020 * sort(t), -0.030 - LY * 0.40 * sort(t),
                                           zc - 0.070 + 0.100 * sort(t) + 0.035 * abs(math.sin(TAU * 7 * t)) * bosse(0.62, 0.80, t)), n)
    J.anime(p['lueur_y'].data, 'energy', lambda t: 0.01 + 0.16 * ouv(t), n)


# ================================================================ 11. l'orage en bocal

def _mer_geo(t):
    na, nr = 140, 54
    v, col = [], []
    for j in range(nr + 1):
        r = 0.129 * (j / nr) ** 0.8
        for i in range(na):
            a = TAU * i / na
            x, y = r * math.cos(a), r * math.sin(a)

            def vague(kx, ky, w, ph, amp, pointe=2.6):
                s = math.sin(kx * x + ky * y - TAU * w * t + ph)
                return amp * (((s + 1) / 2) ** pointe - 0.35)
            z = 0.052 + vague(52, 18, 2, 0.0, 0.030) + vague(-30, 68, 3, 1.7, 0.015, 2.0) + vague(110, -70, 4, 0.5, 0.008, 1.6)
            # la lame de fond qui se dresse à gauche
            cx, cy = -0.055 + 0.020 * math.sin(TAU * t), 0.015
            z += 0.055 * math.exp(-((x - cx) / 0.034) ** 2 - ((y - cy) / 0.075) ** 2)
            z += 0.004 * noise.noise(V3((x * 90, y * 90, math.sin(TAU * t) * 1.5)))
            v.append(V3((x, y, z)))
            fr = noise.noise(V3((x * 150, y * 150, math.cos(TAU * t) * 2))) + 0.6 * noise.noise(V3((x * 60, y * 60, math.sin(TAU * t))))
            ec = lisse(0.092, 0.112, z + 0.020 * fr)
            filet = max(0.0, 1 - abs(noise.noise(V3((x * 75 + z * 30, y * 75, 2.0)))) * 7) * lisse(0.046, 0.078, z)
            c = V3((0.001, 0.010, 0.035)).lerp(V3((0.002, 0.085, 0.105)), lisse(0.032, 0.068, z))
            c = c.lerp(V3((0.035, 0.46, 0.36)), lisse(0.068, 0.108, z))
            c = c.lerp(V3((0.30, 0.65, 0.65)), filet * 0.45)
            col.append(c.lerp(V3((0.92, 0.97, 1.0)), ec))
    f = []
    for j in range(nr):
        for i in range(na):
            a, b = j * na + i, j * na + (i + 1) % na
            f.append((a, a + na, b + na, b))
    base = len(v)
    for i in range(na):
        a = TAU * i / na
        v.append(V3((0.127 * math.cos(a), 0.127 * math.sin(a), 0.020)))
        col.append(V3((0.001, 0.012, 0.035)))
    for i in range(na):
        f.append((nr * na + i, base + i, base + (i + 1) % na, nr * na + (i + 1) % na))
    return v, f, col


def _z_mer(x, y, t):
    s = lambda kx, ky, w, ph, amp, p=2.6: amp * (((math.sin(kx * x + ky * y - TAU * w * t + ph) + 1) / 2) ** p - 0.35)
    cx, cy = -0.055 + 0.020 * math.sin(TAU * t), 0.015
    return (0.052 + s(52, 18, 2, 0.0, 0.030) + s(-30, 68, 3, 1.7, 0.015, 2.0) + s(110, -70, 4, 0.5, 0.008, 1.6)
            + 0.055 * math.exp(-((x - cx) / 0.034) ** 2 - ((y - cy) / 0.075) ** 2))


def bocal_orage():
    R = J.bocal_orage()
    g = random.Random(6)
    p = J.parties(R)
    p['nuees'].hide_render = True
    for o in p['nuees'].children:
        o.hide_render = True
    # les nuages : des choux-fleurs modelés, clairs dessus, noirs dessous
    m, nt, out = _nv('nuage_orage')
    N, L = nt.nodes.new, nt.links.new
    at = N('ShaderNodeAttribute')
    at.attribute_name = 'col'
    em = N('ShaderNodeEmission')
    L(at.outputs['Color'], em.inputs['Color'])
    gain = N('ShaderNodeValue')
    gain.name = 'gain'
    gain.outputs[0].default_value = 1.0
    L(gain.outputs[0], em.inputs['Strength'])
    ao = N('ShaderNodeAmbientOcclusion')
    ao.inputs['Distance'].default_value = 0.02
    mul = N('ShaderNodeVectorMath')
    mul.operation = 'SCALE'
    L(at.outputs['Color'], mul.inputs[0])
    L(_maths(nt, 'POWER', ao.outputs['AO'], 0.9), mul.inputs['Scale'])
    L(mul.outputs[0], em.inputs['Color'])
    L(em.outputs[0], out.inputs['Surface'])
    nuages = []
    for k, (cx, cy, cz, rr) in enumerate(((-0.058, 0.010, 0.232, 0.034), (0.010, 0.030, 0.250, 0.040), (0.062, -0.004, 0.228, 0.032),
                                          (-0.010, -0.040, 0.244, 0.028), (0.040, -0.035, 0.258, 0.022))):
        formes = [('b', (0, 0, 0), rr, (1.25, 1.0, 0.72))]
        for i in range(18):
            d = V3((g.gauss(0, 1), g.gauss(0, 1), g.gauss(0, 0.6))).normalized()
            d.z = abs(d.z) * g.choice((1, 1, -0.25))
            formes.append(('b', (d.x * rr * 1.1, d.y * rr * 0.85, d.z * rr * 0.75), rr * g.uniform(0.30, 0.55)))
        o = _sculpte(R, m, formes, 0.0030, 1, 'nuage%d' % k)
        o.location = (cx, cy, cz)
        figer(o)
        for v in o.data.vertices:
            v.co += v.normal * (0.0045 * abs(noise.noise(v.co * 130 + V3((k, 0, 0)))))
        o.data.update()
        lum_ = V3((-0.6, -0.35, 0.72)).normalized()
        peindre(o, lambda co, no, rr=rr: V3((0.018, 0.016, 0.050)).lerp(V3((0.15, 0.12, 0.32)), lisse(-0.6, 0.6, no.dot(lum_))).lerp(
            V3((0.50, 0.42, 0.75)), lisse(0.45, 1.0, no.dot(lum_)) * lisse(-0.2, 0.6, co.z / rr)))
        o.visible_shadow = False
        nuages.append(o)
    mer = mat_col('mer_or', 0.12, 0.30, 0.0, 0.0025, 130, Coat_Weight=0.5)
    # la crête qui déferle : une volute d'écume
    volute = vide(R, nom='volute')
    mv = mat_col('deferlante', 0.18, 0.34)

    def rouleau(u, s):
        a = -0.55 + u * 4.3
        r = 0.026 * (1 - 0.62 * u) * (1 - 0.5 * (2 * s - 1) ** 2)
        y = (s - 0.5) * 0.115
        return V3((r * math.cos(a) * 0.95, y + 0.005 * math.sin(u * 5 + s * 9), r * math.sin(a) + 0.004 * math.sin(s * 22 + u * 7) * u))
    v, f = grille(46, 30, rouleau)
    col = []
    for j in range(31):
        for i in range(47):
            u = i / 46
            fr = noise.noise(V3((u * 14, j * 0.7, 0)))
            col.append(V3((0.003, 0.14, 0.15)).lerp(V3((0.06, 0.55, 0.45)), lisse(0.05, 0.5, u)).lerp(V3((0.93, 0.98, 1.0)), lisse(0.52, 0.80, u + 0.30 * fr)))
    maille('rouleau', v, f, mv, volute, col=col)
    embruns = lum('embrun', (0.75, 0.92, 1.0), 1.3)
    gouttes = []
    for i in range(70):
        o = O._sphere(R, embruns, g.uniform(0.0009, 0.0026), (0, 0, 0), 6, 4)
        gouttes.append((o, g.uniform(0, 1), g.uniform(-1, 1), g.uniform(-1, 1)))
    _D[R.name] = dict(nuages=nuages, gain=gain, mm=mer, volute=volute, gouttes=gouttes)
    return R


def bocal_orage_action(R, n):
    maj0 = J.bocal_orage_action(R, n)
    d = _D[R.name]
    p = J.parties(R)
    coups = (0.17, 0.48, 0.79)
    coup = lambda t: max(math.exp(-((t - c) / 0.028) ** 2) + 0.75 * math.exp(-((t - c - 0.06) / 0.016) ** 2) for c in coups)
    J.anime_val(d['gain'].outputs[0], lambda t: 0.62 + 3.4 * coup(t), n)
    for k, o in enumerate(d['nuages']):
        p0 = o.location.copy()
        J.anime(o, 'location', lambda t, p0=p0, k=k: (p0.x + 0.008 * math.sin(TAU * t + k * 2), p0.y, p0.z + 0.004 * math.sin(TAU * 2 * t + k)), n)

    def maj(t):
        maj0(t)
        v, f, col = _mer_geo(t)
        J._me(p['mer'], v, f, d['mm'], True, col)
        x, y = 0.030 * math.sin(TAU * t) + 0.012, -0.068 + 0.016 * math.cos(TAU * t)
        z = _z_mer(x, y, t)
        pente = (_z_mer(x + 0.022, y, t) - _z_mer(x - 0.022, y, t)) / 0.044
        B = p['barque']
        B.location = (x, y, max(z, 0.050) + 0.008)
        B.scale = (1.1, 1.1, 1.1)
        B.rotation_euler = (0.18 * math.sin(TAU * 3 * t), -math.atan(pente) * 0.8, 0.30 * math.sin(TAU * t))
        cx = -0.055 + 0.020 * math.sin(TAU * t)
        d['volute'].location = (cx + 0.014, 0.008, _z_mer(cx, 0.015, t) - 0.012)
        d['volute'].scale = (1 + 0.22 * math.sin(TAU * 2 * t),) * 3
        d['volute'].rotation_euler = (0, 0.35 * math.sin(TAU * 2 * t + 1), 0)
        for o, ph, dx, dy in d['gouttes']:
            u = (ph + t * 3) % 1
            o.location = (cx + 0.030 + 0.050 * u + 0.012 * dx, 0.010 + 0.050 * dy, 0.150 + 0.055 * u - 0.085 * u * u + 0.010 * dx * dy)
            o.scale = (1 - u * 0.7,) * 3
    maj(0.17)
    return maj


# ================================================================ 12. l'oiseau de feu

def _feu_mat():
    m, nt, out = _nv('plume_feu')
    N, L = nt.nodes.new, nt.links.new
    col = N('ShaderNodeAttribute')
    col.attribute_name = 'col'
    al = N('ShaderNodeAttribute')
    al.attribute_name = 'alpha'
    geo = N('ShaderNodeNewGeometry')
    dot = N('ShaderNodeVectorMath')
    dot.operation = 'DOT_PRODUCT'
    L(geo.outputs['Normal'], dot.inputs[0])
    dot.inputs[1].default_value = V3((-0.5, -0.6, 0.62)).normalized()
    em = N('ShaderNodeEmission')
    L(col.outputs['Color'], em.inputs['Color'])
    L(_maths(nt, 'ADD', 0.58, _maths(nt, 'MULTIPLY', _maths(nt, 'ABSOLUTE', dot.outputs['Value']), 0.65)), em.inputs['Strength'])
    tr = N('ShaderNodeBsdfTransparent')
    mix = N('ShaderNodeMixShader')
    L(al.outputs['Fac'], mix.inputs[0])
    L(tr.outputs[0], mix.inputs[1])
    L(em.outputs[0], mix.inputs[2])
    L(mix.outputs[0], out.inputs['Surface'])
    return m


def _feu(u):
    """Dégradé de flamme le long d'une plume : or à la racine, orange, carmin."""
    tab = ((0.0, (1.0, 0.72, 0.16)), (0.30, (1.0, 0.36, 0.008)), (0.62, (0.85, 0.075, 0.004)), (1.0, (0.36, 0.004, 0.045)))
    for (a, x), (b, y) in zip(tab, tab[1:]):
        if u <= b:
            k = (u - a) / (b - a)
            return V3(x).lerp(V3(y), k)
    return V3(tab[-1][1])


def _plume(sortie, base, axe, cote, larg, courbe, t0=0.0, t1=1.0, nom_n=16):
    """Ajoute une plume (lame fuselée à rachis clair) aux listes (v, f, col, al)."""
    v, f, col, al = sortie
    base, axe, cote, courbe = V3(base), V3(axe), V3(cote).normalized(), V3(courbe)
    nr = cote.cross(axe).normalized()
    b0 = len(v)
    for i in range(nom_n + 1):
        u = i / nom_n
        p = base + axe * u + courbe * (u * u)
        w = larg * math.sin(PI * min(0.985, 0.10 + 0.88 * u)) ** 0.75 * (1 - 0.30 * u)
        for k, s in enumerate((-1, -0.5, 0, 0.5, 1)):
            v.append(p + cote * (s * w) + nr * (0.35 * w * (1 - s * s)))
            c = _feu(t0 + (t1 - t0) * u)
            if s == 0:
                c = c.lerp(V3((1.0, 0.90, 0.45)), 0.75 * (1 - u))
            elif abs(s) == 1:
                c = c * 0.62
            col.append(c)
            al.append(1.0 - 0.45 * max(0, u - 0.7) / 0.3)
    for i in range(nom_n):
        for k in range(4):
            q = b0 + i * 5 + k
            f.append((q, q + 1, q + 6, q + 5))


def _aile(parent, s, m):
    d = ([], [], [], [])
    epaule = V3((0, 0, 0))
    coude = V3((s * 0.040, 0.004, 0.034))
    main = V3((s * 0.082, 0.006, 0.042))
    os_ = O._catmull([epaule, coude, main], 20)

    def sur(q):
        return os_[int(q * (len(os_) - 1))]
    # rémiges (longues), puis moyennes, puis couvertures : trois rangs superposés
    for rang, (nb, lg0, lg1, larg, t0, t1, dy) in enumerate(((13, 0.060, 0.125, 0.0105, 0.12, 1.0, 0.003), (12, 0.046, 0.072, 0.0100, 0.05, 0.72, -0.002),
                                                             (11, 0.028, 0.040, 0.0090, 0.0, 0.40, -0.007))):
        for i in range(nb):
            q = i / (nb - 1)
            base = sur(0.08 + 0.92 * q) + V3((0, dy + i * 0.0002, -0.003 * rang))
            a = math.radians(-104 + 148 * q ** 1.6)          # pend près du corps, s'étale au bout
            axe = V3((s * math.cos(a), 0, math.sin(a))) * (lg0 + (lg1 - lg0) * q ** 1.3)
            cote = V3((-s * math.sin(a), 0, math.cos(a)))
            _plume(d, base, axe, cote, larg, (0, -0.004, 0.022 * q), t0, t1)
    _plume(d, (0, 0, 0), main - epaule, (0, 0, 1), 0.012, (0, 0, 0.004), 0.0, 0.2)
    v, f, col, al = d
    o = maille('aile', v, f, m, parent, col=col, alpha=al)
    o.visible_shadow = False


def _queue(t):
    d = ([], [], [], [])
    for k, (ecart, lg, larg, ph) in enumerate(((0.0, 0.200, 0.014, 0.0), (-0.40, 0.165, 0.011, 1.6), (0.40, 0.170, 0.011, 3.1),
                                               (-0.80, 0.115, 0.009, 4.4), (0.80, 0.120, 0.009, 2.2), (0.15, 0.140, 0.006, 5.2), (-0.20, 0.135, 0.006, 0.9))):
        v, f, col, al = d
        b0 = len(v)
        N_ = 40
        pts = []
        for i in range(N_ + 1):
            u = i / N_
            a = -2.20 + ecart * (0.35 + 0.65 * u) + 0.42 * math.sin(u * 5.0 - TAU * 2 * t + ph) * u
            base = pts[-1] if pts else V3((-0.018, 0.004 + k * 0.0006, -0.026))
            pts.append(base + V3((math.cos(a), 0.10 * math.sin(u * 6 + ph), math.sin(a))) * (lg / N_))
        for i, p in enumerate(pts):
            u = i / N_
            tg = (pts[min(i + 1, N_)] - pts[max(i - 1, 0)]).normalized()
            c_ = V3((-tg.z, 0, tg.x)).normalized()
            w = larg * (0.30 + 0.70 * math.sin(PI * min(1, u * 1.05)) ** 0.7)
            if k < 3:
                w *= 1 + 0.9 * math.exp(-((u - 0.84) / 0.09) ** 2)          # l'œil au bout de la plume
            w *= 1 - lisse(0.90, 1.0, u)
            frange = 1 + 0.22 * math.sin(i * 2.6)
            for s in (-1, -0.45, 0, 0.45, 1):
                v.append(p + c_ * (s * w * (frange if abs(s) == 1 else 1)) + V3((0, -0.004 * (1 - s * s), 0)))
                c = _feu(0.10 + 0.9 * u)
                if s == 0:
                    c = c.lerp(V3((1.0, 0.82, 0.25)), 0.85 * (1 - u * 0.6))
                if k < 3 and abs(s) < 0.6 and abs(u - 0.84) < 0.055:
                    c = V3((1.0, 0.92, 0.45)) if s == 0 else V3((0.95, 0.42, 0.01))
                col.append(c)
                al.append(1.0 - 0.35 * abs(s) * u)
        for i in range(N_):
            for j in range(4):
                q = b0 + i * 5 + j
                f.append((q, q + 1, q + 6, q + 5))
    return d


def _oiseau(B, m):
    # le corps, le col et la tête, d'un seul tenant
    axe = O._catmull([V3(p) for p in ((-0.030, 0, -0.032), (-0.008, 0, -0.016), (0.010, 0, 0.006), (0.012, 0, 0.032), (0.012, -0.002, 0.052), (0.024, -0.004, 0.064))], 40)
    ray = [p.x for p in O._catmull([V3((r, 0, 0)) for r in (0.005, 0.020, 0.023, 0.012, 0.0085, 0.012)], 40)]
    v, f, col, al = [], [], [], []
    m_ = 20
    for i, ((tg, a, b), p) in enumerate(zip(O._reperes(axe), axe)):
        u = i / (len(axe) - 1)
        for j in range(m_):
            q = TAU * j / m_
            d = a * math.cos(q) + b * math.sin(q)
            v.append(p + d * ray[int(u * (len(ray) - 1))])
            c = V3((1.0, 0.48, 0.02)).lerp(V3((0.90, 0.10, 0.004)), 0.5 - 0.5 * d.x)
            c = c.lerp(V3((1.0, 0.85, 0.30)), max(0, -d.y) * 0.5 * (1 - abs(u - 0.4)))
            ecaille = 0.75 + 0.25 * abs(math.sin(u * 34 + j * 0.8))
            col.append(c * ecaille)
            al.append(1.0)
    for i in range(len(axe) - 1):
        for j in range(m_):
            f.append((i * m_ + j, i * m_ + (j + 1) % m_, (i + 1) * m_ + (j + 1) % m_, (i + 1) * m_ + j))
    maille('corps_f', v, f, m, B, col=col, alpha=al)
    O._sphere(B, lum('bec_feu', (1.0, 0.62, 0.05), 1.5), 0.0055, (0.036, -0.005, 0.063), 14, 10, (1.6, 0.7, 0.55))
    O._tube(B, lum('bec_feu2', (1.0, 0.70, 0.10), 1.6), [(0.034, -0.005, 0.065), (0.052, -0.005, 0.066), (0.060, -0.005, 0.060)], [0.0048, 0.0028, 0.0002], 14, 8)
    for s in (-1, 1):
        O._sphere(B, lum('oeil_ivoire', (1.0, 0.95, 0.75), 1.6), 0.0038, (0.027, -0.004 + s * 0.0105, 0.068), 12, 8)
        O._sphere(B, pbr('pupille_feu', (0.005, 0.002, 0.002), 0.03), 0.0022, (0.0282, -0.004 + s * 0.0136, 0.068), 10, 8)
    d = ([], [], [], [])
    for i, (a, lg) in enumerate(((2.05, 0.052), (2.40, 0.066), (2.75, 0.050), (1.75, 0.036))):
        axe_ = V3((math.cos(a), 0, math.sin(a))) * lg
        _plume(d, (0.016, -0.004, 0.072), axe_, (-math.sin(a), 0, math.cos(a)), 0.0048, (0.006, 0, -0.012), 0.0, 0.8)
    for i in range(16):           # jabot de petites plumes
        u = i / 15
        _plume(d, (0.016 - 0.012 * u, -0.014 - 0.004 * math.sin(PI * u), 0.036 - 0.038 * u + 0.006 * (i % 2)),
               (-0.016 - 0.004 * (i % 3), -0.004, -0.018), (1, 0, -0.8), 0.0050, (-0.004, 0, -0.002), 0.0, 0.55, 8)
    v, f, col, al = d
    maille('huppe', v, f, m, B, col=col, alpha=al)


def lampe_feu():
    R = J.lampe_huile()
    p = J.parties(R)
    B = p['oiseau']
    effacer([o for o in B.children if o.name.split('.')[0] not in ('aile_g', 'aile_d')])
    effacer(list(p['aile_g'].children) + list(p['aile_d'].children))
    m = _feu_mat()
    verre = verre_clair('feu_verre', (1.0, 0.97, 0.92), (1.0, 0.72, 0.38), 1.1, 0.03)
    for o in R.children:
        if o.type == 'MESH' and 'cheminee' in _mats(o):
            o.data.materials[0] = verre
    bpy.context.scene.cycles.transparent_max_bounces = 48
    _oiseau(B, m)
    _aile(p['aile_g'], -1, m)
    _aile(p['aile_d'], 1, m)
    v, f, col, al = _queue(0.0)
    q = maille('queue_feu', v, f, m, B, col=col, alpha=al)
    q.visible_shadow = False
    _D[R.name] = q
    return R


def lampe_feu_action(R, n):
    J.lampe_huile_action(R, n)
    p = J.parties(R)
    cle_forme(_D[R.name], lambda t: _queue(t)[0], n)
    la = lambda t: lisse(0.18, 0.28, t) - lisse(0.80, 0.88, t)
    B = p['oiseau']
    B.animation_data_clear()

    def pos(t):
        u = min(1, max(0, (t - 0.18) / 0.68))
        sort = lisse(0.0, 0.24, u) - lisse(0.80, 1.0, u)
        a = TAU * lisse(0.15, 0.85, u)
        return V3((0.115 * math.sin(a) * sort + 0.030 * sort, -0.060 * math.sin(a / 2) * sort, 0.255 + 0.195 * (lisse(0.0, 0.2, u) - lisse(0.84, 1.0, u)) + 0.020 * math.sin(a * 2) * sort)), a, sort
    J.anime(B, 'location', lambda t: pos(t)[0], n)
    J.anime(B, 'rotation_euler', lambda t: (0, -0.18 * math.sin(pos(t)[1]) * pos(t)[2], 0.35 * math.sin(pos(t)[1])), n)
    J.anime(B, 'scale', lambda t: [max(0.001, la(t) * (0.35 + 0.80 * pos(t)[2]))] * 3, n)
    for s, c in ((-1, 'aile_g'), (1, 'aile_d')):
        p[c].animation_data_clear()
        J.anime(p[c], 'rotation_euler', lambda t, s=s: (0, -s * (0.40 * math.sin(TAU * 5 * t + 0.6) - 0.02), 0), n)
    for o in p['braises'].children:
        k = o['k']
        o.animation_data_clear()
        J.anime(o, 'location', lambda t, k=k: pos(t - 0.010 - (k % 22) * 0.008)[0] + V3((0.020 * math.sin(k * 7 + t * 9), 0.016 * math.cos(k * 5), -0.05 - 0.002 * (k % 22))), n)
        J.anime(o, 'scale', lambda t, k=k: [max(0.001, la(t) * pos(t)[2] * (1 - (k % 22) / 23))] * 3, n)


# ---------------------------------------------------------------- catalogue

REPRISES = {
    'f-train': dict(J.MERVEILLES['f-train'], faire=train, action=train_action),
    'f-coffre-jungle': dict(J.MERVEILLES['f-coffre-jungle'], faire=coffre_jungle, action=coffre_jungle_action,
                            etiquette="Une boîte de jungle sculptée, avec ses tambours. Quelqu'un y habite.",
                            effet='un jeune tigre passe la tête, cligne et joue du tambour', pose=0.66, az=16, el=16),
    'f-bocal-orage': dict(J.MERVEILLES['f-bocal-orage'], faire=bocal_orage, action=bocal_orage_action),
    'f-lampe-huile': dict(J.MERVEILLES['f-lampe-huile'], faire=lampe_feu, action=lampe_feu_action, pose=0.52, marge=1.04),
}
