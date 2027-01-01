"""Merveilles vivantes, suite : mer, flammes, fioles, plantes et inventions (lots 3 et 4).

Même convention que merveilles_vivant.py, dont les aides sont reprises ici.
"""
import math
import os
import random
import sys

import bpy
from mathutils import Matrix, Vector, noise

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import objets as O
import objets_matieres as M
from merveilles_vivant import (TAU, PI, V3, doux, bosse, cle, cle_cache, cle_val, cle_forme, mat, valeur, verre, lumiere, laiton,
                               bois_sombre, grille, ajoute, boule, point, paroi, socle, hors, nacre_m, lisere, reflet, lueur, goutte,
                               bulle_nette, _halo_m, _sphere_data, _sculpte)

INFOS = {}
MERVEILLES = {}


def info(nom, etiquette, famille, son, effet, lieu, moment=0.5, boucle='boucle', cadence=12, **k):
    INFOS[nom] = dict(etiquette=etiquette, famille=famille, son=son, effet=effet, lieu=lieu, moment=moment,
                      boucle=boucle, cadence=cadence, **k)


def enfants(R):
    return {o.name.split('.')[0]: o for o in R.children_recursive}


def vide(parent, nom, pos=(0, 0, 0)):
    e = O._racine(nom)
    e.parent = parent
    e.location = pos
    return e


def tube(v, f, pts, rayon, n=24, cotes=8):
    O._tube_data(v, f, O._catmull([V3(p) for p in pts], n), rayon, cotes)


def vieux_laiton(nom='vieux_laiton', clair=(0.72, 0.45, 0.16), sombre=(0.10, 0.075, 0.035), rugo=0.27):
    m = bpy.data.materials.get(nom)
    if m:
        return m
    m = mat(nom, clair, rugo, Metallic=1.0)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord').outputs['Object']
    nt.links.new(M._rampe(nt, M._bruit(nt, tc, 28.0, 6.0, 0.7), [(0.36, sombre), (0.52, clair)]), b.inputs['Base Color'])
    M._relief(nt, b, M._bruit(nt, tc, 160.0, 3.0), 0.3, 0.002)
    return m


def taches(m, tons, ech, bosses=0.0, force=0.5):
    """Couleur marbrée (rampe sur un bruit) et grain."""
    if m.get('fait'):
        return m
    m['fait'] = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord').outputs['Object']
    nt.links.new(M._rampe(nt, M._bruit(nt, tc, ech, 6.0, 0.7), tons), b.inputs['Base Color'])
    if bosses:
        M._relief(nt, b, M._bruit(nt, tc, ech * 5, 4.0), force, bosses)
    return m


# ---------------------------------------------------------------- flammes

def _flamme_m(nom='flamme_m', force=5.0):
    m = bpy.data.materials.get(nom)
    if m:
        return m
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.remove(nt.nodes['Principled BSDF'])
    N, L = nt.nodes.new, nt.links.new
    at = N('ShaderNodeAttribute')
    at.attribute_name = 'col'
    lw = N('ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = 0.5
    un = N('ShaderNodeMath')
    un.operation = 'SUBTRACT'
    un.inputs[0].default_value = 1.0
    L(lw.outputs['Facing'], un.inputs[1])
    pw = N('ShaderNodeMath')
    pw.operation = 'POWER'
    L(un.outputs[0], pw.inputs[0])
    pw.inputs[1].default_value = 1.6
    mu = N('ShaderNodeMath')
    mu.operation = 'MULTIPLY'
    L(pw.outputs[0], mu.inputs[0])
    mu.inputs[1].default_value = force
    em = N('ShaderNodeEmission')
    L(at.outputs['Color'], em.inputs['Color'])
    L(mu.outputs[0], em.inputs['Strength'])
    tr = N('ShaderNodeBsdfTransparent')
    ad = N('ShaderNodeAddShader')
    L(tr.outputs[0], ad.inputs[0])
    L(em.outputs[0], ad.inputs[1])
    L(ad.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    return m


def _flamme_geo(u, h, r, ph=0.0, penche=(0.0, 0.0), long_=1.0):
    """Larme de feu : ventre rond, langue qui ondule et se penche."""
    NA, NQ = 26, 20
    v = []
    for i in range(NA):
        a = i / (NA - 1)
        ray = r * max(0.02, math.sin(PI * min(0.999, a ** 0.62)) ** 1.1 * (1 - a * 0.45))
        x = penche[0] * a * a + r * 0.75 * a * a * math.sin(TAU * (u * 5 + ph) - a * 5)
        y = penche[1] * a * a + r * 0.35 * a * a * math.cos(TAU * (u * 4 + ph) - a * 4)
        zz = h * a * long_ * (1 + 0.10 * math.sin(TAU * (u * 7 + ph)) * a) - 0.5 * abs(penche[0]) * a * a
        v += [V3((x + ray * math.cos(TAU * j / NQ), y + ray * math.sin(TAU * j / NQ), zz)) for j in range(NQ)]
    f = []
    for i in range(NA - 1):
        for j in range(NQ):
            a, b = i * NQ + j, i * NQ + (j + 1) % NQ
            f.append((a, b, b + NQ, a + NQ))
    return v, f


def _flamme_col(NA=26, NQ=20, coeur=False):
    tab = [(0.0, (0.03, 0.10, 0.9)), (0.14, (0.35, 0.10, 0.25)), (0.28, (1.0, 0.40, 0.02)), (0.55, (1.0, 0.24, 0.005)), (1.0, (0.55, 0.035, 0.0))]
    if coeur:
        tab = [(0.0, (0.20, 0.20, 0.5)), (0.25, (1.0, 0.66, 0.14)), (0.7, (1.0, 0.44, 0.02)), (1.0, (1.0, 0.22, 0.0))]
    col = []
    for i in range(NA):
        a = i / (NA - 1)
        for (x, c), (y, d) in zip(tab, tab[1:]):
            if a <= y:
                k = (a - x) / (y - x)
                col.append([tuple(c[t] + (d[t] - c[t]) * k for t in range(3))] * NQ)
                break
    return [c for rang in col for c in rang]


def flamme(parent, pos, h, r, nom='flamme', lum=0.35):
    """Vide « nom » portant l'enveloppe, le cœur et sa lumière."""
    F = vide(parent, nom, pos)
    for suf, m, kh, kr, dz in (('_env', _flamme_m('flamme_m', 2.6), 1.0, 1.0, 0.0), ('_coeur', _flamme_m('flamme_c', 2.2), 0.52, 0.48, 0.14)):
        v, f = _flamme_geo(0, h * kh, r * kr)
        o = O._maille(nom + suf, v, f, m, F, col=_flamme_col(coeur=suf == '_coeur'), recalc=False, angle=80)
        o.location.z = h * dz
        o.visible_shadow = False
    l = point(F, (0, 0, h * 0.35), lum, (1.0, 0.52, 0.15), 0.01)
    l.name = nom + '_lum'
    F['h'], F['r'], F['lum'] = h, r, lum
    return F


def anime_flamme(F, n, ph=0.0, penche=lambda u: (0.0, 0.0), long_=lambda u: 1.0, vie=lambda u: 1.0):
    h, r, lum = F['h'], F['r'], F['lum']
    nom = F.name.split('.')[0]
    for o in F.children:
        k = o.name.split('.')[0]
        if k.endswith('_env') or k.endswith('_coeur'):
            kh, kr = (1.0, 1.0) if k.endswith('_env') else (0.52, 0.48)
            cle_forme(o, lambda u, kh=kh, kr=kr: _flamme_geo(u, h * kh, r * kr, ph, penche(u), long_(u))[0], n)
            cle_cache(o, lambda u: vie(u) > 0.03, n)
        else:
            cle(o.data, 'energy', lambda u: lum * vie(u) * (1 + 0.22 * math.sin(TAU * (u * 5 + ph)) + 0.12 * math.sin(TAU * (u * 11 + ph))), n)
    cle(F, 'scale', lambda u: V3((1, 1, 1)) * max(0.001, vie(u)), n)


# ================================================================ 17. l'hippocampe de laiton

_HC = [(0.118, 0.292), (0.092, 0.297), (0.058, 0.306), (0.030, 0.320), (0.000, 0.318), (-0.024, 0.292), (-0.022, 0.258), (0.002, 0.230),
       (0.022, 0.198), (0.016, 0.162), (-0.010, 0.132), (-0.028, 0.104), (-0.018, 0.075), (0.014, 0.065), (0.044, 0.078), (0.048, 0.108),
       (0.026, 0.120), (0.010, 0.106), (0.018, 0.094)]
_HR = [(0, 0.0085), (0.06, 0.0078), (0.12, 0.012), (0.17, 0.030), (0.23, 0.026), (0.29, 0.023), (0.37, 0.040), (0.45, 0.044), (0.53, 0.031),
       (0.62, 0.021), (0.72, 0.016), (0.82, 0.011), (0.91, 0.007), (1.0, 0.003)]


def _hc_axe(defroule):
    pts = [V3((x, 0, z)) for x, z in _HC]
    for i in range(12, len(pts)):           # la queue se déroule autour de son attache
        k = (i - 11) / (len(pts) - 12)
        a = defroule * 1.9 * k
        d = pts[i] - pts[11]
        pts[i] = pts[11] + V3((d.x * math.cos(a) + d.z * math.sin(a), 0, -d.x * math.sin(a) + d.z * math.cos(a))) * (1 + 0.30 * defroule * k)
    return O._catmull(pts, 150)


def _hc_geo(defroule):
    """(nacre, laiton) : les anneaux de l'armure et leurs cerclages, les pointes, la crinière."""
    axe = _hc_axe(defroule)
    rep = [((axe[min(i + 1, 149)] - axe[max(i - 1, 0)]).normalized()) for i in range(150)]
    ray = lambda i: O._interp(_HR, i / 149) * (1.30 if i > 18 else 1.0 + 0.30 * i / 18)
    nv, nf, lv, lf = [], [], [], []
    Q = 20

    def anneau(i, k, ky=0.82):
        t = rep[i]
        nor = V3((-t.z, 0, t.x))
        r = ray(i) * k
        return [axe[i] + nor * (r * math.cos(TAU * j / Q)) + V3((0, r * ky * math.sin(TAU * j / Q), 0)) for j in range(Q)]

    def pont(v, f, anneaux):
        base = len(v)
        for a in anneaux:
            v.extend(a)
        for s in range(len(anneaux) - 1):
            for j in range(Q):
                x, y = base + s * Q + j, base + s * Q + (j + 1) % Q
                f.append((x, y, y + Q, x + Q))
    coupes = [22]
    while coupes[-1] < 146:
        coupes.append(coupes[-1] + max(3, int(3 + 170 * ray(coupes[-1]) * 0.7)))
    coupes[-1] = 149
    for a, b in zip(coupes, coupes[1:]):
        m = (a + b) // 2
        pont(nv, nf, [anneau(a, 0.90), anneau(a + 1, 1.08), anneau(m, 1.04), anneau(b, 0.86)])
        r = anneau(a + 1, 1.11)
        O._tube_data(lv, lf, r + r[:1], max(0.0006, ray(a) * 0.075), 5, False)
        t = rep[m]
        nor = V3((-t.z, 0, t.x))
        dos = axe[m] + nor * ray(m) * 0.98 * (1 if nor.x < 0 or (m > 90 and nor.x < 0.5) else -1)
        d = (dos - axe[m]).normalized()
        O._tube_data(lv, lf, [dos, dos + d * ray(m) * 0.38 + t * 0.002, dos + d * ray(m) * 0.58 + t * ray(m) * 0.35], [ray(m) * 0.16, 0.0005], 6)
    # tête : museau de laiton, crâne et pavillon
    pont(lv, lf, [anneau(i, 1.0, 0.95) for i in range(0, 25, 2)])
    r = anneau(1, 1.35, 1.0)
    O._tube_data(lv, lf, r + r[:1], 0.0022, 8, False)
    for i in (9, 14):
        r = anneau(i, 1.08, 1.0)
        O._tube_data(lv, lf, r + r[:1], 0.0011, 5, False)
    return (nv, nf), (lv, lf)


def _engrenage(R, m, r, dents, pos, nom, ep=0.004):
    v, f = [], []
    n = dents * 4
    for y in (-ep / 2, ep / 2):
        for i in range(n):
            a = TAU * i / n
            rr = r * (1.0 if i % 4 in (0, 1) else 0.80)
            v.append(V3((rr * math.cos(a), y, rr * math.sin(a))))
        for i in range(n):
            a = TAU * i / n
            v.append(V3((r * 0.55 * math.cos(a), y, r * 0.55 * math.sin(a))))
    K = 2 * n
    for i in range(n):
        j = (i + 1) % n
        f += [(i, j, n + j, n + i), (K + i, K + n + i, K + n + j, K + j), (i, K + i, K + j, j), (n + i, n + j, K + n + j, K + n + i)]
    for k in range(4):
        a = TAU * k / 4
        O._tube_data(v, f, [V3((0, 0, 0)), V3((r * 0.6 * math.cos(a), 0, r * 0.6 * math.sin(a)))], r * 0.09, 6)
    ajoute(v, f, *_sphere_data(r * 0.18, 10, 6))
    o = O._maille(nom, v, f, m, R, angle=30)
    o.location = pos
    return o


info('hippocampe', 'Un hippocampe de laiton. Il se remonte tout seul, puis va faire un tour.', 'mer',
     'cliquetis d’horloger, puis trois bulles', 'bulles, reflets de nacre', 'salle des curiosités, vitrines bombées', moment=0.56, az=4, el=8)


def hippocampe(graine=21):
    R = O._racine('hippocampe')
    lt = vieux_laiton()
    O._tour(R, lt, [(0.092, 0), (0.096, 0.006), (0.084, 0.012), (0.080, 0.022), (0.060, 0.030), (0.052, 0.042), (0.056, 0.048), (0.040, 0.054), (0.001, 0.056)], 56, angle=35)
    for i in range(14):
        a = TAU * i / 14
        boule((0.089 * math.cos(a), 0.089 * math.sin(a), 0.009), 0.0085, R, nacre_m(), 12, (1, 1, 0.8))
    O._tube(R, lt, [(0.018, 0.012, 0.052), (0.014, 0.010, 0.078), (0.018, 0.004, 0.092)], [0.006, 0.004], 10, 8)
    H = vide(R, 'corps_h', (0.012, 0, 0))
    (nv, nf), (lv, lf) = _hc_geo(0)
    nac = mat('nacre_hc', (0.76, 0.72, 0.80), 0.16, Metallic=0.6, Coat_Weight=1.0, Thin_Film_Thickness=420.0)
    nt = nac.node_tree
    tc = nt.nodes.new('ShaderNodeTexCoord').outputs['Object']
    mr = nt.nodes.new('ShaderNodeMapRange')
    mr.inputs['From Min'].default_value, mr.inputs['From Max'].default_value = 0.3, 0.7
    mr.inputs['To Min'].default_value, mr.inputs['To Max'].default_value = 260, 720
    nt.links.new(M._bruit(nt, tc, 22.0, 3.0), mr.inputs['Value'])
    nt.links.new(mr.outputs['Result'], nt.nodes['Principled BSDF'].inputs['Thin Film Thickness'])
    T = vide(H, 'decale', (-0.012, 0, 0))
    O._maille('armure', nv, nf, nac, T, angle=40)
    O._maille('cercles', lv, lf, lt, T, angle=50)
    # l'œil : perle noire cerclée d'or
    for s in (-1, 1):
        boule((0.022, s * 0.027, 0.322), 0.012, T, mat('noir', (0.005, 0.005, 0.005), 0.05), 20)
        O._tube(T, lt, [(0.022 + 0.014 * math.cos(a), s * 0.031, 0.322 + 0.014 * math.sin(a)) for a in [TAU * i / 10 for i in range(11)]], 0.0028, 30, 8)
        boule((0.018, s * 0.0395, 0.327), 0.0028, T, lumiere('eclat', (1, 1, 1), 6), 8)
    # la crinière en volutes et la couronne
    for i, (x, z, ech, dir_) in enumerate(((0.010, 0.345, 1.0, 0.3), (-0.018, 0.332, 1.25, 0.9), (-0.040, 0.306, 1.35, 1.4), (-0.046, 0.275, 1.15, 1.8), (-0.042, 0.248, 0.9, 2.2))):
        d = V3((-math.sin(dir_), 0, math.cos(dir_)))
        e = V3((-d.z, 0, d.x))
        p0 = V3((x - d.x * 0.012, 0, z - d.z * 0.012))
        pts = [p0, p0 + d * 0.022 * ech, p0 + d * 0.036 * ech + e * 0.014 * ech, p0 + d * 0.030 * ech + e * 0.028 * ech, p0 + d * 0.019 * ech + e * 0.022 * ech, p0 + d * 0.022 * ech + e * 0.014 * ech]
        O._tube(T, lt, pts, [0.0052, 0.0034, 0.0012], 36, 8)
    # le ventre ouvert : ses rouages
    fond_ = mat('ventre', (0.025, 0.015, 0.008), 0.5, Metallic=0.7, Emission_Color=(1.0, 0.45, 0.08), Emission_Strength=0.15)
    boule((0.012, -0.040, 0.196), 0.030, T, fond_, 28, (0.90, 0.30, 1.28))
    O._tube(T, lt, [(0.012 + 0.029 * math.cos(a), -0.050, 0.196 + 0.041 * math.sin(a)) for a in [TAU * i / 16 for i in range(17)]], 0.0032, 60, 8)
    cu = mat('cuivre_rouage', (0.85, 0.36, 0.16), 0.25, Metallic=1.0)
    or_ = mat('or_rouage', (1.0, 0.70, 0.22), 0.18, Metallic=1.0, Emission_Color=(1.0, 0.55, 0.1), Emission_Strength=0.08)
    for k, (x, z, r, d, m) in enumerate(((0.008, 0.210, 0.0175, 12, or_), (0.022, 0.182, 0.0140, 10, cu), (-0.003, 0.177, 0.0115, 8, or_), (0.027, 0.206, 0.0080, 7, cu))):
        _engrenage(T, m, r, d, (x, -0.0520 - 0.0016 * (k % 2), z), 'roue%d' % k)
    # nageoire de nacre en éventail, sur son pivot
    N_ = vide(T, 'nageoire', (-0.034, -0.040, 0.220))
    N_.scale = (1.15, 1.15, 1.15)
    v, f = grille(25, 8, lambda a, b: V3((-0.070 * b * math.cos(-0.95 + 1.9 * a) * (1 - 0.14 * abs(math.sin(a * PI * 6)) * b),
                                          -0.006 * b * math.cos(a * PI * 12), 0.060 * b * math.sin(-0.95 + 1.9 * a) * (1 - 0.14 * abs(math.sin(a * PI * 6)) * b))))
    O._maille('voile_n', v, f, nac, N_, angle=60)
    v, f = [], []
    for i in range(7):
        a = -0.95 + 1.9 * i / 6
        tube(v, f, [(0, -0.002, 0), (-0.04 * math.cos(a), -0.008, 0.034 * math.sin(a)), (-0.072 * math.cos(a), -0.002, 0.062 * math.sin(a))], [0.0024, 0.0007], 10, 6)
    O._maille('rayons', v, f, lt, N_)
    for i in range(9):
        o = hors(boule((0, 0, 0), 0.004 + 0.0011 * i, R, bulle_nette('bulle_hc', (0.6, 0.9, 1.0), 1.5, 2.5), 16))
        o.name = 'bulle%d' % i
        rb_ = 0.004 + 0.0011 * i
        boule((-0.35 * rb_, -0.86 * rb_, 0.36 * rb_), 0.15 * rb_, o, lumiere('eclat_bulle', (0.8, 1.0, 1.0), 2.0), 8)
    point(R, (0.01, -0.09, 0.19), 0.06, (1.0, 0.6, 0.2), 0.01)
    point(R, (-0.10, 0.04, 0.30), 0.4, (0.35, 0.65, 1.0), 0.02)
    return R


def hippocampe_action(R, n):
    e = enfants(R)
    nage = lambda u: bosse(0.22, 0.45, 0.70, 0.90, u)
    defr = lambda u: bosse(0.24, 0.46, 0.64, 0.86, u)
    cle_forme(e['armure'], lambda u: _hc_geo(defr(u))[0][0], n)
    cle_forme(e['cercles'], lambda u: _hc_geo(defr(u))[1][0], n)
    H = e['corps_h']
    cle(H, 'location', lambda u: V3((0.012 + 0.012 * nage(u) * math.sin(TAU * u * 2), 0, 0.075 * nage(u) + 0.006 * nage(u) * math.sin(TAU * u * 5))), n)
    cle(H, 'rotation_euler', lambda u: V3((0, -0.16 * nage(u) + 0.06 * math.sin(TAU * u * 3) * nage(u), 0.75 * nage(u) * math.sin(TAU * (u - 0.2)))), n)
    cran = lambda u: (math.floor(u * 24) + doux(0, 0.5, (u * 24) % 1)) / 24
    for k, (sens, tr) in enumerate(((1, 2), (-1, 3), (1, 3), (-1, 4))):
        cle(e['roue%d' % k], 'rotation_euler', lambda u, sens=sens, tr=tr: V3((0, sens * TAU * tr * cran(u), 0)), n)
    cle(e['nageoire'], 'rotation_euler', lambda u: V3((0, 0, 0.15 + 0.9 * abs(math.sin(TAU * u * 7)) * (0.25 + 0.75 * nage(u)))), n)
    for i in range(9):
        o = e['bulle%d' % i]
        t0 = 0.40 + 0.055 * i
        age = lambda u, t0=t0: ((u - t0) % 1) / 0.34
        cle(o, 'location', lambda u, age=age, i=i: V3((0.14 + 0.025 * age(u) + 0.012 * math.sin(age(u) * 7 + i), -0.01, 0.34 + 0.12 * age(u))), n)
        cle_cache(o, lambda u, age=age: age(u) < 1.0, n)
        for c in o.children:
            cle_cache(c, lambda u, age=age: age(u) < 1.0, n)


# ================================================================ 18. le corail

def _corail_arbre(graine):
    """Branches en éventail : liste de (points, rayons, profondeur) et les bouts."""
    g = random.Random(graine)
    branches, bouts = [], []

    def pousse(p, ang, yaw, lg, r, prof):
        d = V3((math.sin(ang), yaw, math.cos(ang))).normalized()
        c = V3((g.uniform(-0.012, 0.012), g.uniform(-0.010, 0.010), g.uniform(-0.006, 0.006)))
        q = p + d * lg
        branches.append(([p, (p + q) / 2 + c, q], [r, r * 0.80]))
        if prof >= 4 or (prof >= 3 and g.random() < 0.25):
            bouts.append((q, d, r * 0.80))
            return
        ecart = g.uniform(0.38, 0.62)
        for s in (-1, 1):
            pousse(q, ang + s * ecart * g.uniform(0.7, 1.3), yaw * 0.5 + g.uniform(-0.32, 0.32), lg * g.uniform(0.74, 0.92), r * 0.80, prof + 1)
        if g.random() < 0.45:
            m = (p + q) / 2 + c
            a2 = ang + g.choice((-1, 1)) * g.uniform(0.8, 1.2)
            q2 = m + V3((math.sin(a2), g.uniform(-0.4, 0.4), math.cos(a2))).normalized() * lg * 0.45
            branches.append(([m, q2], [r * 0.55, r * 0.40]))
            bouts.append((q2, (q2 - m).normalized(), r * 0.40))
    for a, y, lg, r in ((-0.62, 0.05, 0.062, 0.0125), (-0.05, -0.04, 0.085, 0.0150), (0.58, 0.08, 0.066, 0.0125), (0.15, 0.55, 0.055, 0.010)):
        pousse(V3((a * 0.018, y * 0.02, 0.0)), a, y, lg, r, 1)
    return branches, bouts


def _corail_maille(R, branches, m, clair, fonce, nom='arbre'):
    v, f = [], []
    g = random.Random(2)
    for pts, ray in branches:
        pl = O._catmull(pts, 14) if len(pts) > 2 else [pts[0].lerp(pts[1], i / 9) for i in range(10)]
        O._tube_data(v, f, pl, ray, 11)
        ajoute(v, f, *_sphere_data(ray[-1] * 1.22, 10, 7, c=tuple(pl[-1])))
        for i in range(1, len(pl) - 1, 2):           # verrues
            r = ray[0] + (ray[-1] - ray[0]) * i / len(pl)
            a = g.uniform(0, TAU)
            d = V3((math.cos(a) * 0.5, -abs(math.sin(a)), math.sin(a) * 0.5)).normalized()
            ajoute(v, f, *_sphere_data(r * 0.48, 8, 6, c=tuple(pl[i] + d * r * 0.8)))
    col = []
    for p in v:
        k = doux(0.02, 0.24, p.z)
        c = V3(fonce).lerp(V3(clair), k)
        c *= 1 + 0.28 * noise.noise(p * 90)
        col.append(tuple(c))
    return O._maille(nom, v, f, m, R, col=col, angle=70, recalc=False)


def _corail(nom, clair, fonce, lueur_, graine):
    R = O._racine(nom)
    z = socle(R, 0.085, 0.044)
    O._tour(R, bois_sombre(), [(0.066, z), (0.060, z + 0.012), (0.001, z + 0.014)], 40)
    A = vide(R, 'arbre_v', (0, 0, z + 0.012))
    m = mat('corail_' + nom, col=True, rugo=0.24, Coat_Weight=0.8, Coat_Roughness=0.08, Subsurface_Weight=0.35, Subsurface_Scale=0.012,
            Emission_Strength=0.045)
    branches, bouts = _corail_arbre(graine)
    _corail_maille(A, branches, m, clair, fonce)
    rocher = mat('corail_pied_' + nom, fonce, 0.4, Coat_Weight=0.5)
    for i in range(22):
        a = TAU * i / 22
        boule((0.020 * math.cos(a), 0.014 * math.sin(a), 0.008), 0.011, A, rocher, 10, (1, 1, 1.3))
    # polypes : étoiles pâles qui s'ouvrent au bout des branches
    pm = mat('polype_' + nom, (1.0, 0.60, 0.40), 0.3, Emission_Color=lueur_, Emission_Strength=0.7)
    for k, (p, d, r) in enumerate(bouts):
        P = vide(A, 'polype%02d' % k, p + d * r * 0.9)
        P.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
        v, f = [], []
        for j in range(8):
            a = TAU * j / 8
            ex = V3((math.cos(a), math.sin(a), 0))
            tube(v, f, [(0, 0, 0), ex * 0.0055 + V3((0, 0, 0.006)), ex * 0.0105 + V3((0, 0, 0.0065))], [0.0013, 0.0007], 8, 5)
            ajoute(v, f, *_sphere_data(0.0014, 6, 4, c=tuple(ex * 0.0105 + V3((0, 0, 0.0065)))))
        O._maille('pet%02d' % k, v, f, pm, P)
        P['k'] = 0.75
        P['h'] = p.z
    # un petit poisson bleu et or qui se faufile
    F = vide(R, 'poisson_c')
    F.scale = (1.35, 1.35, 1.35)
    pc = mat('poisson_bleu', (0.02, 0.22, 0.85), 0.18, Metallic=0.6, Emission_Color=(0.0, 0.18, 0.8), Emission_Strength=0.5)
    jaune = mat('poisson_or', (1.0, 0.65, 0.04), 0.25, Metallic=0.5, Emission_Color=(1.0, 0.55, 0.0), Emission_Strength=0.6)
    O._sphere(F, pc, 0.017, (0, 0, 0), 20, 12, (1.35, 0.48, 0.85))
    Q = vide(F, 'queue_c', (-0.021, 0, 0))
    for s in (-1, 1):
        O._maille('caud', [V3((0.003, 0, 0)), V3((-0.022, 0, 0.018 * s)), V3((-0.012, 0, 0.001 * s))], [(0, 1, 2)], jaune, Q)
    O._maille('dors', [V3((0.006, 0, 0.012)), V3((-0.012, 0, 0.025)), V3((-0.012, 0, 0.010))], [(0, 1, 2)], jaune, F)
    for s in (-1, 1):
        boule((0.012, -0.0078 * s, 0.003), 0.0042, F, mat('blanc_c', (0.9, 0.9, 0.9), 0.1), 10)
        boule((0.0132, -0.0108 * s, 0.003), 0.0024, F, mat('noir', (0.005, 0.005, 0.005), 0.05), 8)
    point(R, (0, -0.10, z + 0.14), 0.12, (1.0, 0.65, 0.45), 0.02)
    point(R, (0.02, 0.09, z + 0.15), 0.5, tuple(lueur_), 0.03)
    R['z'] = z
    return R


def _corail_action(R, n, leger=False):
    z = R['z']
    e = enfants(R)
    A = e['arbre_v']
    vol = (lambda u: 0.030 + 0.028 * math.sin(TAU * u - 1.2)) if leger else (lambda u: 0.0)
    cle(A, 'location', lambda u: V3((0, 0, z + 0.012 + vol(u))), n)
    cle(A, 'rotation_euler', lambda u: V3((0.05 * math.sin(TAU * u * 2), 0.09 * math.sin(TAU * u), 0.20 * math.sin(TAU * u + 1) if leger else 0.0)), n)
    for k, P in e.items():
        if k.startswith('polype') and len(k) == 8:
            t = 0.08 + 1.5 * P['h']
            ouv = lambda u, t=t: bosse(t, t + 0.12, t + 0.42, t + 0.54, u)
            cle(P, 'scale', lambda u, ouv=ouv: V3((1, 1, 1)) * (0.14 + 0.85 * ouv(u) * (1 + 0.15 * math.sin(TAU * u * 6))), n)
    F = e['poisson_c']

    def traj(u):
        return V3((0.135 * math.sin(TAU * u), -0.065 * math.cos(TAU * u) - 0.005, z + 0.115 + 0.045 * math.sin(TAU * u * 2) + vol(u)))
    cle(F, 'location', traj, n)
    prec = [0.0]

    def cap(u):
        d = traj(u + 0.01) - traj(u)
        a = math.atan2(d.y, d.x)
        while a - prec[0] > PI:
            a -= TAU
        while a - prec[0] < -PI:
            a += TAU
        prec[0] = a
        return V3((0, 0, a))
    cle(F, 'rotation_euler', cap, n)
    cle(e['queue_c'], 'rotation_euler', lambda u: V3((0, 0, 0.7 * math.sin(TAU * u * 12))), n)


info('corail', 'Du corail rouge. Il fleurit quand un petit poisson passe.', 'mer', 'bruissement d’eau, petites clochettes',
     'polypes lumineux, un poisson', 'salle des curiosités, vitrines bombées', moment=0.52, az=0, el=10)
info('corail-orange', 'Du corail orange, si léger qu’il oublie son socle.', 'mer', 'eau et notes flûtées', 'il flotte et fleurit',
     'laboratoire, étagère des spécimens', moment=0.55, az=12, el=10)


def corail(graine=5):
    return _corail('corail', (0.72, 0.030, 0.012), (0.20, 0.003, 0.004), (1.0, 0.30, 0.18), graine)


def corail_orange(graine=11):
    return _corail('corail_orange', (0.90, 0.30, 0.015), (0.36, 0.03, 0.003), (0.45, 1.0, 0.85), graine)


def corail_action(R, n):
    _corail_action(R, n, False)


def corail_orange_action(R, n):
    _corail_action(R, n, True)


# ================================================================ 19. la lampe à huile (famille)

def _papillon_nuit(parent):
    P = vide(parent, 'phalene')
    brun = mat('phalene_corps', (0.22, 0.13, 0.06), 0.8)
    O._sphere(P, brun, 0.008, (0, 0, 0), 14, 10, (0.75, 0.75, 2.0))
    O._sphere(P, brun, 0.0062, (0, -0.001, 0.019), 12, 8)
    for s in (-1, 1):
        boule((0.0035 * s, -0.006, 0.021), 0.0022, P, mat('noir', (0.005, 0.005, 0.005), 0.05), 8)
        O._tube(P, brun, [(0.002 * s, -0.002, 0.023), (0.010 * s, -0.004, 0.036), (0.022 * s, -0.004, 0.040)], [0.0011, 0.0004], 10, 5)
        A = vide(P, 'aile_n%d' % (s + 1))
        v, f, col = [], [], []

        def lobe(ang, long_, larg):
            base = len(v)
            NA, NB = 12, 9
            d = V3((math.cos(ang) * s, 0, math.sin(ang)))
            e = V3((-math.sin(ang) * s, 0, math.cos(ang)))
            for i in range(NA):
                a = i / (NA - 1)
                w = larg * math.sin(PI * min(0.97, a * 0.85 + 0.03)) ** 0.7
                for j in range(NB):
                    b = 2 * j / (NB - 1) - 1
                    v.append(d * (a * long_ * (1 - 0.08 * b * b)) + e * (b * w) + V3((0, -0.002 * math.sin(PI * a), 0)))
                    oc = math.hypot((a - 0.70) * long_, b * w - 0.002) / 0.0062
                    c = V3((0.72, 0.52, 0.28)).lerp(V3((0.25, 0.12, 0.05)), 0.5 + 0.5 * math.sin(a * 17 + b * 2))
                    if a > 0.86 or abs(b) > 0.9:
                        c = V3((0.85, 0.70, 0.45))
                    if oc < 1:
                        c = V3((0.03, 0.01, 0.005)) if oc < 0.55 else V3((0.75, 0.14, 0.02))
                    col.append(tuple(c))
            for i in range(NA - 1):
                for j in range(NB - 1):
                    f.append((base + i * NB + j, base + (i + 1) * NB + j, base + (i + 1) * NB + j + 1, base + i * NB + j + 1))
        lobe(0.48, 0.046, 0.017)
        lobe(-0.55, 0.030, 0.013)
        O._maille('aile_pn', v, f, mat('aile_phalene', col=True, rugo=0.7, Emission_Strength=0.08), A, col=col, recalc=False)
    return P


def _lampe(nom, metal, patine, huile, graine):
    R = O._racine(nom)
    lt = vieux_laiton('lampe_' + nom, metal, patine)
    O._tour(R, lt, [(0.060, 0), (0.064, 0.007), (0.046, 0.014), (0.028, 0.024), (0.026, 0.034), (0.040, 0.040), (0.068, 0.056), (0.074, 0.078),
                    (0.066, 0.100), (0.040, 0.112), (0.034, 0.118), (0.036, 0.124), (0.028, 0.128), (0.028, 0.140), (0.034, 0.144), (0.032, 0.150)], 56, angle=40)
    for i in range(20):         # godrons
        a = TAU * i / 20
        O._tube(R, lt, [(0.046 * math.cos(a), 0.046 * math.sin(a), 0.043), (0.076 * math.cos(a), 0.076 * math.sin(a), 0.076),
                        (0.046 * math.cos(a), 0.046 * math.sin(a), 0.110)], [0.002, 0.0055, 0.002], 16, 6)
    for h, ray in ((0.040, 0.043), (0.113, 0.041), (0.150, 0.034)):
        O._anneau(R, laiton(), ray, 0.006, 0.006, (0, 0, h))
    for i in range(10):         # galerie ajourée
        a = TAU * i / 10
        O._tube(R, lt, [(0.032 * math.cos(a), 0.032 * math.sin(a), 0.150), (0.037 * math.cos(a), 0.037 * math.sin(a), 0.166), (0.031 * math.cos(a), 0.031 * math.sin(a), 0.176)], [0.0035, 0.0015], 10, 6)
    # anse, molette
    O._tube(R, lt, [(-0.062, 0, 0.096), (-0.098, 0, 0.118), (-0.122, 0, 0.096), (-0.112, 0, 0.060), (-0.078, 0, 0.050), (-0.068, 0, 0.060)], [0.008, 0.0065, 0.006], 40, 10)
    O._tube(R, lt, [(0.030, 0, 0.134), (0.058, 0, 0.134)], 0.004, 4, 8)
    Mo = vide(R, 'molette', (0.062, 0, 0.134))
    _engrenage(Mo, lt, 0.015, 16, (0, 0, 0), 'crans', 0.006).rotation_euler = (0, 0, PI / 2)
    V = lisere(verre('chem_' + nom, (1.0, 0.97, 0.92), 1.08), 0.55, (1.0, 0.75, 0.45), 3.0)
    O._tour(R, V, [(0.028, 0.160), (0.034, 0.172), (0.052, 0.198), (0.054, 0.214), (0.042, 0.244), (0.024, 0.272), (0.022, 0.305), (0.027, 0.330)], 48, fond=False, angle=70)
    O._anneau(R, V, 0.027, 0.004, 0.003, (0, 0, 0.330))
    reflet(R, 0.055, 0.185, 0.245, -52, 24, 0.5, (1.0, 0.85, 0.65), 1)
    O._tour(R, mat('meche', (0.02, 0.01, 0.005), 0.9), [(0.006, 0.152), (0.005, 0.176), (0.001, 0.177)], 12)
    flamme(R, (0, 0, 0.174), 0.076, 0.0185, 'flamme_l', 0.55)
    _papillon_nuit(R)
    for i in range(12):
        o = hors(lueur(R, 0.0013, huile, 3.0, 3.8, 0.7, 'escarbille%02d' % i))
    point(R, (0.10, -0.12, 0.10), 0.08, (1.0, 0.65, 0.35), 0.02)
    return R


def _lampe_action(R, n):
    e = enfants(R)
    P = e['phalene']
    # la phalène tourne, s'approche, la flamme se penche vers elle… et éternue
    def vol(u):
        pr = bosse(0.20, 0.44, 0.56, 0.74, u)
        a = TAU * u + 0.5
        loin = V3((0.135 * math.cos(a), -0.06 + 0.050 * math.sin(a), 0.250 + 0.045 * math.sin(TAU * u * 2)))
        return loin.lerp(V3((0.078, -0.030, 0.262)), pr) + V3((0.005 * math.sin(TAU * u * 9), 0, 0.007 * math.sin(TAU * u * 13))) \
            + V3((0.07, -0.02, 0.05)) * bosse(0.62, 0.68, 0.72, 0.86, u)
    cle(P, 'location', vol, n)
    cle(P, 'rotation_euler', lambda u: V3((0.35, -0.35 * math.cos(TAU * u + 0.5), 0.3 * math.sin(TAU * u * 2))), n)
    for s in (-1, 1):
        cle(e['aile_n%d' % (s + 1)], 'rotation_euler', lambda u, s=s: V3((0, 0, s * (0.15 + 0.85 * math.sin(TAU * u * 11)))), n)
    vers = lambda u: bosse(0.28, 0.46, 0.56, 0.62, u)
    atchoum = lambda u: bosse(0.60, 0.65, 0.67, 0.74, u)
    anime_flamme(e['flamme_l'], n, 0.1, lambda u: (0.030 * vers(u) - 0.012 * atchoum(u), -0.008 * vers(u)),
                 lambda u: 1 + 0.25 * vers(u) - 0.45 * bosse(0.56, 0.60, 0.61, 0.64, u) + 0.8 * atchoum(u))
    cle(e['molette'], 'rotation_euler', lambda u: V3((TAU * doux(0.74, 0.92, u), 0, 0)), n)
    g = random.Random(8)
    for i in range(12):
        o = e['escarbille%02d' % i]
        vx, vz, t0 = g.uniform(-0.04, 0.07), g.uniform(0.02, 0.12), g.uniform(0.62, 0.70)
        cle(o, 'location', lambda u, vx=vx, vz=vz, t0=t0: V3((vx * (u - t0) / .2, -0.02, 0.33 + vz * (u - t0) / .2 - 0.05 * ((u - t0) / .2) ** 2)), n)
        cle_cache(o, lambda u, t0=t0: t0 <= u < t0 + 0.2, n)


info('lampe', 'Une lampe à huile sur le rebord. Une phalène vient aux nouvelles.', 'lampes', 'froufrou d’ailes, petit « pff » de flamme',
     'flamme dansante, escarbilles', 'serre de l’arrière-cour, le rebord', moment=0.46, az=0, el=10)
info('lampe-serre', 'La lampe à huile de la serre. Même les phalènes y jardinent.', 'lampes', 'froufrou d’ailes, grillon',
     'flamme dansante, escarbilles', 'serre, la table de rempotage', moment=0.46, az=-14, el=12)


def lampe(graine=7):
    return _lampe('lampe', (0.74, 0.46, 0.15), (0.11, 0.085, 0.04), (1.0, 0.45, 0.03), graine)


def lampe_serre(graine=8):
    return _lampe('lampe_serre', (0.62, 0.30, 0.16), (0.05, 0.20, 0.13), (0.75, 0.75, 0.05), graine)


def lampe_action(R, n):
    _lampe_action(R, n)


def lampe_serre_action(R, n):
    _lampe_action(R, n)


# ================================================================ 20. le chandelier

_BOUGIES = [(-0.115, 0.222, 0.072), (0.0, 0.268, 0.090), (0.115, 0.222, 0.066)]   # x, dessus de la bobèche, hauteur de cire


def _cire():
    return mat('cire', (0.72, 0.47, 0.19), 0.33, Subsurface_Weight=0.7, Subsurface_Scale=0.02, Coat_Weight=0.2,
               Emission_Color=(1.0, 0.55, 0.18), Emission_Strength=0.05)


info('chandelier', 'Trois bougies, trois flammes. Quand l’une s’éteint, sa voisine la rallume.', 'flammes',
     'souffle, silence, puis « fsh » d’allumette', 'flammes et filet de fumée', 'salle des curiosités, manteau de la cheminée',
     moment=0.08, az=0, el=8)


def chandelier(graine=23):
    R = O._racine('chandelier')
    lt = vieux_laiton()
    O._tour(R, lt, [(0.082, 0), (0.086, 0.008), (0.070, 0.016), (0.040, 0.024), (0.022, 0.040), (0.014, 0.052), (0.020, 0.062), (0.012, 0.072),
                    (0.018, 0.090), (0.030, 0.112), (0.024, 0.134), (0.010, 0.150), (0.016, 0.160), (0.010, 0.170), (0.010, 0.230), (0.016, 0.245), (0.012, 0.256)], 48, angle=40)
    for i in range(16):
        a = TAU * i / 16
        boule((0.074 * math.cos(a), 0.074 * math.sin(a), 0.012), 0.0075, R, lt, 10)
        O._tube(R, lt, [(0.012 * math.cos(a), 0.012 * math.sin(a), 0.082), (0.032 * math.cos(a), 0.032 * math.sin(a), 0.112), (0.011 * math.cos(a), 0.011 * math.sin(a), 0.146)], [0.0015, 0.004, 0.0015], 14, 6)
    for s in (-1, 1):       # bras en S et leurs volutes
        O._tube(R, lt, [(0.008 * s, 0, 0.165), (0.040 * s, 0, 0.140), (0.078, 0, 0.142), (0.108 * s, 0, 0.165), (0.115 * s, 0, 0.198)] if s > 0 else
                [(-0.008, 0, 0.165), (-0.040, 0, 0.140), (-0.078, 0, 0.142), (-0.108, 0, 0.165), (-0.115, 0, 0.198)], [0.0085, 0.006, 0.0075], 50, 10)
        O._tube(R, lt, [(0.040 * s, 0, 0.142), (0.046 * s, 0, 0.170), (0.030 * s, 0, 0.184), (0.022 * s, 0, 0.170), (0.032 * s, 0, 0.164)], [0.005, 0.0035, 0.0012], 36, 8)
        O._tube(R, lt, [(0.096 * s, 0, 0.152), (0.130 * s, 0, 0.140), (0.142 * s, 0, 0.158), (0.132 * s, 0, 0.170), (0.126 * s, 0, 0.158)], [0.005, 0.0035, 0.0012], 36, 8)
    cire = _cire()
    g = random.Random(graine)
    for k, (x, z, h) in enumerate(_BOUGIES):
        O._tour(R, lt, [(0.010, z - 0.028), (0.016, z - 0.018), (0.012, z - 0.008), (0.030, z - 0.002), (0.034, z + 0.004), (0.028, z + 0.006), (0.001, z + 0.005)], 32, (x, 0, 0))
        O._tour(R, cire, [(0.020, 0), (0.0195, h * 0.6), (0.020, h), (0.017, h + 0.004), (0.012, h - 0.002), (0.001, h - 0.004)], 36, (x, 0, z + 0.004), angle=60,
                module=lambda t, i: 1 + 0.07 * math.sin(3 * t + i * 0.35 + k * 2) + 0.04 * math.sin(7 * t - i))
        for i in range(11):         # coulures
            a = g.uniform(-2.9, -0.2) if i < 8 else g.uniform(0, TAU)
            lg = g.uniform(0.018, h * 0.95)
            c, s_ = math.cos(a), math.sin(a)
            O._tube(R, cire, [(x + 0.018 * c, 0.018 * s_, z + h + 0.004), (x + 0.0225 * c, 0.0225 * s_, z + h - 0.006),
                              (x + 0.022 * c, 0.022 * s_, z + h - lg)], [0.0045, 0.0028, 0.0030], 14, 7)
            boule((x + 0.022 * c, 0.022 * s_, z + h - lg), 0.0042, R, cire, 10, (1, 1, 1.35))
        O._tube(R, mat('meche', (0.02, 0.01, 0.005), 0.9), [(x, 0, z + h), (x, 0, z + h + 0.012), (x + 0.003, 0, z + h + 0.017)], [0.0016, 0.0009], 8, 6)
        flamme(R, (x, 0, z + h + 0.011), 0.064, 0.0135, 'flamme%d' % k, 0.30)
    G = goutte(R, 0.0062, (1.0, 0.70, 0.35), 0.35, 'larme')
    G.location = (0.022, -0.012, 0.35)
    for i in range(3):
        v, f = _fil_geo(0)
        o = hors(O._maille('fil%d' % i, v, f, _halo_m((0.55, 0.65, 0.95), 0.11, 'fumee_fil', 1.4), R, angle=80))
        o.visible_shadow = False
    return R


def _fil_geo(age, x=0.115, z=0.31, ph=0.0):
    """Le filet de fumée d'une mèche soufflée."""
    pts = []
    for i in range(36):
        s = i / 35
        pts.append(V3((x + 0.013 * math.sin(s * 9 + age * 5 + ph) * s - 0.01 * age * s, 0.006 * math.cos(s * 7 + ph) * s, z + s * (0.03 + 0.12 * age))))
    v, f = [], []
    O._tube_data(v, f, pts, [(0, 0.001), (0.3, 0.0035), (0.7, 0.006 * (0.4 + age)), (1.0, 0.001)], 8, False)
    return v, f


def chandelier_action(R, n):
    e = enfants(R)
    souffle = lambda u: bosse(0.16, 0.22, 0.26, 0.32, u)
    # la flamme de droite est soufflée, celle du milieu se penche jusqu'à elle
    vie2 = lambda u: 1.0 if u < 0.22 or u >= 0.70 else (1 - doux(0.22, 0.28, u)) if u < 0.5 else doux(0.62, 0.70, u)
    pont_ = lambda u: bosse(0.46, 0.60, 0.66, 0.76, u)
    anime_flamme(e['flamme0'], n, 0.0, lambda u: (0.018 * souffle(u), 0), vie=lambda u: 1.0)
    anime_flamme(e['flamme1'], n, 0.37, lambda u: (0.030 * souffle(u) + 0.095 * pont_(u), 0), long_=lambda u: 1 + 0.45 * pont_(u))
    anime_flamme(e['flamme2'], n, 0.71, lambda u: (0.045 * souffle(u), 0), long_=lambda u: 1 + 0.9 * bosse(0.70, 0.73, 0.75, 0.86, u), vie=vie2)
    # la flamme du milieu descend saluer : elle s'incline
    F = e['flamme1']
    cle(F, 'rotation_euler', lambda u: V3((0, 1.05 * pont_(u), 0)), n)
    x, z, h = _BOUGIES[2]
    for i in range(3):
        o = e['fil%d' % i]
        age = lambda u, i=i: min(1.0, max(0.0, (u - 0.24 - i * 0.09) / 0.30))
        cle_forme(o, lambda u, i=i, age=age: _fil_geo(age(u), x, z + h + 0.028 + 0.05 * age(u), i * 2.1)[0], n)
        cle_cache(o, lambda u, age=age: 0 < age(u) < 1, n)
    chute = lambda u: (u * 1.0) % 1
    xm, zm, hm = _BOUGIES[1]
    cle(e['larme'], 'location', lambda u: V3((xm + 0.004, -0.0245, zm + hm - 0.002 - 0.070 * doux(0.25, 1.0, chute(u)))), n)
    cle(e['larme'], 'scale', lambda u: V3((1, 1, 1)) * (0.25 + 0.85 * doux(0, 0.35, chute(u))), n)


# ================================================================ 21. le serpentin qui gargouille

_SX0, _SX1, _SZ = -0.085, 0.095, 0.205


def _serp_axe():
    pts = [(-0.150, 0, 0.232), (-0.138, 0, 0.255), (-0.112, 0, 0.262)]
    for i in range(0, 161):
        k = i / 160
        a = TAU * 4 * k + PI / 2
        pts.append((_SX0 + (_SX1 - _SX0) * k, -0.042 * math.cos(a), _SZ + 0.042 * math.sin(a)))
    pts += [(0.122, 0, 0.240), (0.140, 0, 0.205), (0.150, 0, 0.170), (0.150, 0, 0.142)]
    return O._catmull([V3(p) for p in pts], 300)


def _serp_geo(u, k, rayon):
    """Le tube se gonfle là où passent les gros hoquets."""
    axe = _serp_axe()

    def r(s):
        g = 0.0
        for d in (0.0, 0.5):
            p = ((u * 2 + d) % 1) * 1.15 - 0.07
            g += math.exp(-((s - p) / 0.030) ** 2)
        return rayon * (1 + k * min(1, g))
    v, f = [], []
    O._tube_data(v, f, axe, [(i / 299, r(i / 299)) for i in range(300)], 14)
    return v, f


info('serpentin', 'Le serpentin de verre gargouille. Parfois, il a le hoquet.', 'fioles', 'glouglou qui monte, hoquet, « bloup »',
     'bulles, lueur verte', 'laboratoire, la paillasse', moment=0.34, az=0, el=11)


def serpentin(graine=27):
    R = O._racine('serpentin')
    lt = vieux_laiton()
    bo = bois_sombre()
    O._boite(R, bo, (0.40, 0.13, 0.030), (0, 0, 0.026), 0.008, 3)
    O._boite(R, bo, (0.37, 0.11, 0.008), (0, 0, 0.045), 0.002)
    for x in (-0.18, 0.18):
        for y in (-0.048, 0.048):
            boule((x, y, 0.008), 0.011, R, lt, 12)
    V = lisere(verre('serp_v', (0.94, 1.0, 0.95), 1.12), 0.8, (0.45, 0.75, 1.0), 2.5)
    v, f = _serp_geo(0, 0.6, 0.0115)
    O._maille('tube_v', v, f, V, R, angle=80)
    liq = mat('liq_vert', (0.10, 0.65, 0.008), 0.03, Transmission_Weight=0.75, IOR=1.1, Emission_Color=(0.07, 0.55, 0.0), Emission_Strength=0.30)
    v, f = _serp_geo(0, 0.6, 0.0078)
    O._maille('liquide_s', v, f, liq, R, angle=80)
    for k, (x, z, r, niv) in enumerate(((-0.150, 0.190, 0.043, 0.05), (0.150, 0.100, 0.046, 0.15))):
        O._sphere(R, V, r, (x, 0, z), 48, 30, nom='ballon%d' % k)
        a1 = math.acos(-niv)
        pl = [(max(0.001, r * 0.93 * math.sin(a1 * i / 16)), -r * 0.93 * math.cos(a1 * i / 16)) for i in range(17)] + [(0.001, r * 0.93 * niv + 0.002)]
        L_ = vide(R, 'niveau%d' % k, (x, 0, z - r * 0.93))
        O._tour(L_, liq, [(a, b + r * 0.93) for a, b in pl], 48, nom='liq_b%d' % k, fond=False, angle=35)
        O._anneau(R, lt, r * 0.40, 0.014, 0.008, (x, 0, z + r * 0.94))
        O._tour(R, lt, [(r * 0.38, 0), (r * 0.42, 0.012), (r * 0.16, 0.018), (r * 0.12, 0.030), (0.001, 0.031)], 24, (x, 0, z + r * 0.95))
        O._tour(R, lt, [(r * 0.62, -0.006), (r * 0.55, 0.004), (0.008, 0.008), (0.006, -0.004), (0.001, -0.005)], 32, (x, 0, z - r * 0.96))
        O._tube(R, lt, [(x, 0, z - r), (x, 0, 0.049)], 0.006, 2, 10)
        O._tour(R, lt, [(0.026, 0), (0.022, 0.008), (0.009, 0.012), (0.001, 0.013)], 28, (x, 0, 0.049))
        reflet(R, r * 1.015, -r * 0.5, r * 0.7, -46, 26, 0.8, carreaux=1, pos=(x, 0, z))
    B = vide(R, 'bouchon_s', (0.150, 0, 0.100 + 0.046 * 0.95 + 0.032))
    boule((0, 0, 0.004), 0.010, B, V, 24)
    # potence au milieu
    O._tube(R, lt, [(0.005, 0.005, 0.049), (0.005, 0.005, 0.150)], 0.007, 2, 10)
    O._tube(R, lt, [(_SX0, 0.01, 0.150), (_SX1, 0.01, 0.150)], 0.0055, 2, 10)
    for x in (_SX0 + 0.02, _SX1 - 0.02):
        O._tube(R, lt, [(x, 0.01, 0.150), (x, 0.004, 0.166)], 0.004, 2, 8)
        boule((x, 0.01, 0.150), 0.009, R, lt, 12)
    bm_ = bulle_nette('bulle_serp', (0.85, 1.0, 0.55), 2.2, 2.2)
    for i in range(44):
        boule((0, 0, 0), random.Random(i).uniform(0.0030, 0.0068), R, bm_, 10, nom='bs%02d' % i)
    for i in range(24):
        boule((0, 0, 0), random.Random(100 + i).uniform(0.0025, 0.006), R, bm_, 10, nom='bb%02d' % i)
    # la grosse bulle du hoquet, qui s'échappe du second ballon
    G = boule((0, 0, 0), 1.0, R, bulle_nette('bulle_grosse', (0.55, 1.0, 0.45), 1.5, 2.6), 36, nom='grosse')
    boule((-0.4, -0.78, 0.45), 0.13, G, lumiere('eclat_vert', (0.85, 1.0, 0.8), 2.0), 12, (1.5, 1, 0.9))
    for i in range(14):
        hors(lueur(R, 0.0016, (0.35, 1.0, 0.05), 3.0, 3.5, 0.7, 'pop%02d' % i))
    point(R, (0.0, -0.02, 0.205), 0.10, (0.4, 1.0, 0.15), 0.03)
    point(R, (0.15, -0.01, 0.10), 0.12, (0.4, 1.0, 0.15), 0.02)
    point(R, (-0.15, -0.01, 0.19), 0.08, (0.4, 1.0, 0.15), 0.02)
    return R


def serpentin_action(R, n):
    e = enfants(R)
    axe = _serp_axe()
    cle_forme(e['tube_v'], lambda u: _serp_geo(u, 0.6, 0.0115)[0], n)
    cle_forme(e['liquide_s'], lambda u: _serp_geo(u, 0.6, 0.0078)[0], n)
    g = random.Random(3)
    for i in range(44):
        o = e['bs%02d' % i]
        ph, dy = i / 44 + g.uniform(-0.01, 0.01), g.uniform(0.0, 0.004)
        cle(o, 'location', lambda u, ph=ph, dy=dy: axe[int(((u + ph) % 1) * 299)] + V3((0, -0.0085 - dy, 0.002 * math.sin(TAU * (u * 5 + ph * 7)))), n)
    for i in range(24):
        o = e['bb%02d' % i]
        x, z, r = ((-0.150, 0.190, 0.043) if i % 2 else (0.150, 0.100, 0.046))
        dx, ph = g.uniform(-0.6, 0.6) * r, g.random()
        cle(o, 'location', lambda u, x=x, z=z, r=r, dx=dx, ph=ph: V3((x + dx, -r * 0.90 * math.cos(math.asin(min(0.9, abs(dx) / r))), z - r * 0.65 + r * 0.72 * ((u * 3 + ph) % 1))), n)
    for k in (0, 1):
        s = (lambda u, k=k: V3((1, 1, 1 + (0.18 if k else -0.16) * math.sin(TAU * u * 2 + 1.0))))
        cle(e['niveau%d' % k], 'scale', s, n)
    saut = lambda u: bosse(0.42, 0.50, 0.52, 0.64, u)
    cle(e['bouchon_s'], 'location', lambda u: V3((0.150 + 0.030 * saut(u), 0, 0.176 + 0.060 * saut(u))), n)
    age = lambda u: min(1.0, max(0.0, (u - 0.46) / 0.42))
    G = e['grosse']
    cle(G, 'location', lambda u: V3((0.150 - 0.085 * age(u) + 0.010 * math.sin(age(u) * 11), -0.01, 0.180 + 0.155 * age(u) ** 0.8)), n)
    cle(G, 'scale', lambda u: V3((1 + 0.10 * math.sin(age(u) * 19), 1, 1 - 0.10 * math.sin(age(u) * 19))) * (0.006 + 0.034 * age(u) ** 0.5), n)
    for o in [G] + list(G.children):
        cle_cache(o, lambda u: 0.46 < u < 0.88, n)
    for i in range(14):
        a = TAU * i / 14
        o = e['pop%02d' % i]
        cle(o, 'location', lambda u, a=a: V3((0.065 + math.cos(a) * (0.03 + 0.05 * (u - 0.88) / 0.1), -0.01, 0.332 + math.sin(a) * (0.03 + 0.05 * (u - 0.88) / 0.1))), n)
        cle_cache(o, lambda u: 0.88 <= u < 0.97, n)


# ================================================================ 22. le livre aux molécules

def _page(cote, a, b, leve=0.0):
    """Point de la page : a du pli (0) au bord (1), b du bas au haut ; cote = -1 (gauche) ou 1."""
    x = cote * 0.165 * a
    y = -0.115 + 0.230 * b
    z = 0.040 + 0.032 * math.sin(PI * min(1, a * 1.5)) * (1 - a) + 0.010 * a - 0.006 * math.sin(PI * a)
    return V3((x, y, z + 0.004 + leve))


def _feuille_tourne(k):
    """La page qui se tourne de droite à gauche : k dans [0, 1]."""
    def f(a, b):
        p = _page(1, a, b, 0.002)
        q = _page(-1, a, b, 0.002)
        th = PI * min(1.0, max(0.0, k * 1.35 - 0.35 * (1 - a) * 0 - 0.22 * a * (1 - k)))
        r = 0.165 * a
        arc = V3((r * math.cos(th), p.y, 0.046 + r * math.sin(th) * 0.92))
        return p.lerp(arc, doux(0, 0.15, k)).lerp(q, doux(0.86, 1.0, k))
    return grille(20, 12, f)


def _molecule(parent, nom, coul, atomes, liens):
    Mo = vide(parent, nom)
    Mo.scale = (1.22, 1.22, 1.22)
    m = mat('atome_' + nom, coul, 0.03, Transmission_Weight=0.85, IOR=1.4, Coat_Weight=1.0, Emission_Color=coul, Emission_Strength=0.28)
    lt = laiton()
    for i, (p, r) in enumerate(atomes):
        boule(p, r, Mo, m, 20)
    for a, b in liens:
        O._tube(Mo, lt, [atomes[a][0], atomes[b][0]], 0.0028, 2, 8)
    return Mo


info('livre-molecules', 'Les molécules se promènent sur la page. Deux d’entre elles font connaissance.', 'livres',
     'pages qui bruissent, petits « ploc » de billes', 'lueurs colorées, un éclat', 'laboratoire, la paillasse', moment=0.62, az=0, el=27)


def livre_molecules(graine=31):
    R = O._racine('livre_molecules')
    cuir = mat('cuir_livre', (0.085, 0.022, 0.012), 0.38, Coat_Weight=0.4)
    taches(cuir, [(0.35, (0.035, 0.010, 0.006)), (0.65, (0.16, 0.045, 0.020))], 24.0, 0.004)
    lt = vieux_laiton()
    pap = mat('parchemin', (0.52, 0.37, 0.18), 0.75, Emission_Color=(0.6, 0.42, 0.18), Emission_Strength=0.01)
    taches(pap, [(0.34, (0.22, 0.12, 0.045)), (0.52, (0.50, 0.35, 0.16)), (0.70, (0.64, 0.49, 0.27))], 14.0, 0.0015)
    tranche = mat('tranche', (0.55, 0.38, 0.16), 0.5, Metallic=0.4)
    for s in (-1, 1):
        O._boite(R, cuir, (0.178, 0.252, 0.012), (s * 0.090, 0, 0.010), 0.004, 2, rot=(0, -s * 0.045, 0))
        for k in range(9):      # l'épaisseur des pages
            v, f = grille(18, 2, lambda a, b, s=s, k=k: _page(s, a * (0.995 - 0.002 * k), b * 0.99 + 0.005, -0.004 - 0.0026 * k))
            O._maille('tr%d' % k, v, f, tranche if k % 2 else pap, R, recalc=False)
        for b in (0.0, 1.0):
            v, f = [], []
            O._tube_data(v, f, [_page(s, i / 16, b, -0.012) for i in range(17)], 0.0095, 8)
            O._maille('chant', v, f, tranche, R)
        v, f = grille(22, 14, lambda a, b, s=s: _page(s, a, b))
        O._maille('page%d' % (s + 1), v, f, pap, R, recalc=False, angle=70)
        for x, y in ((0.176, -0.122), (0.176, 0.122)):
            O._boite(R, lt, (0.030, 0.030, 0.016), (s * (x - 0.008), y * 0.97, 0.014), 0.003)
            boule((s * (x - 0.008), y * 0.97, 0.024), 0.005, R, lt, 10)
        for i in range(3):
            o = boule((s * 0.176, -0.05 + 0.05 * i, 0.016), 0.011, R, nacre_m(), 14, (0.5, 1.6, 0.7))
    O._tube(R, cuir, [(0, -0.126, 0.012), (0, 0.126, 0.012)], 0.016, 2, 16)
    O._tube(R, mat('signet', (0.45, 0.01, 0.02), 0.45), [(0.0, 0.10, 0.048), (0.004, -0.03, 0.050), (0.006, -0.118, 0.040), (0.012, -0.140, 0.004)], [0.005, 0.005], 30, 4)
    # croquis : hexagones et liaisons tracés sur les pages
    encre = mat('encre_page', (0.10, 0.045, 0.02), 0.5)
    g = random.Random(graine)
    for s in (-1, 1):
        for cx, cy, r in ((0.35, 0.74, 0.14), (0.64, 0.38, 0.11), (0.36, 0.22, 0.09), (0.70, 0.78, 0.07)):
            pts = [(cx + r * math.cos(TAU * i / 6 + s), cy + r * 1.1 * math.sin(TAU * i / 6 + s)) for i in range(7)]
            for (a0, b0), (a1, b1) in zip(pts, pts[1:]):
                v, f = [], []
                O._tube_data(v, f, [_page(s, a0 + (a1 - a0) * i / 5, b0 + (b1 - b0) * i / 5, 0.0006) for i in range(6)], 0.0007, 4)
                O._maille('trait', v, f, encre, R)
            for a0, b0 in pts[0:6:2]:
                boule(_page(s, a0, b0, 0.0008), 0.0030, R, encre, 8, (1, 1, 0.3))
    v, f = _feuille_tourne(0)
    O._maille('tournante', v, f, pap, R, recalc=False, angle=70)
    # les molécules : rouge, ambre, bleue
    C6 = [((0.026 * math.cos(TAU * i / 5), 0, 0.026 * math.sin(TAU * i / 5)), 0.0095) for i in range(5)]
    _molecule(R, 'mol_r', (0.85, 0.01, 0.02), [((0, 0, 0), 0.020), ((0.036, 0, 0.010), 0.0095), ((-0.034, 0.004, 0.014), 0.0095),
                                           ((0.006, -0.020, 0.032), 0.0085), ((-0.012, 0.012, -0.033), 0.0095)], [(0, 1), (0, 2), (0, 3), (0, 4)])
    _molecule(R, 'mol_a', (1.0, 0.40, 0.0), [((0, 0, 0), 0.019), ((0.032, 0, 0.018), 0.009), ((-0.032, -0.004, 0.018), 0.009),
                                         ((0.004, 0.002, -0.035), 0.009)], [(0, 1), (0, 2), (0, 3)])
    _molecule(R, 'mol_b', (0.01, 0.16, 0.95), C6, [(0, 1), (1, 2), (2, 3), (3, 4), (4, 0)])
    _molecule(R, 'mol_v', (0.0, 0.65, 0.42), [((0, 0, 0), 0.013), ((0.022, 0, 0.012), 0.008), ((-0.022, 0, 0.012), 0.008)], [(0, 1), (0, 2)])
    for i in range(22):
        hors(lueur(R, 0.0018, (1.0, 0.6, 0.15), 3.0, 3.6, 0.7, 'eclat%02d' % i))
    point(R, (0, -0.02, 0.17), 0.16, (1.0, 0.70, 0.40), 0.04)
    return R


def livre_molecules_action(R, n):
    e = enfants(R)
    tourne = lambda u: doux(0.10, 0.34, u)
    cle_forme(e['tournante'], lambda u: _feuille_tourne(tourne(u))[0], n)
    cle_cache(e['tournante'], lambda u: 0.08 < u < 0.36, n)
    rencontre = lambda u: bosse(0.40, 0.58, 0.72, 0.88, u)

    def marche(nom, base, ph, but):
        o = e[nom]

        def pos(u):
            a = TAU * (u + ph)
            p = V3((base[0] + 0.035 * math.cos(a), base[1] + 0.035 * math.sin(a), base[2] + 0.018 * abs(math.sin(TAU * u * 4 + ph * 9))))
            return p.lerp(V3(but), rencontre(u))
        cle(o, 'location', pos, n)
        cle(o, 'rotation_euler', lambda u: V3((0.3 * math.sin(TAU * u * 2 + ph * 7), TAU * (u + ph) * (1 if ph < 0.5 else -1), TAU * u)), n)
    marche('mol_r', (-0.092, -0.02, 0.125), 0.0, (-0.026, -0.03, 0.225))
    marche('mol_a', (0.085, 0.00, 0.165), 0.35, (0.026, -0.03, 0.225))
    marche('mol_b', (0.080, 0.02, 0.285), 0.70, (0.105, 0.0, 0.305))
    marche('mol_v', (-0.060, 0.03, 0.250), 0.55, (-0.105, 0.0, 0.300))
    for i in range(22):
        a = TAU * i / 22
        o = e['eclat%02d' % i]
        k = lambda u: (u - 0.58) / 0.14
        cle(o, 'location', lambda u, a=a, i=i, k=k: V3((0.0, -0.035, 0.225)) + V3((math.cos(a), 0, math.sin(a))) * (0.02 + (0.09 + 0.03 * (i % 3)) * max(0, k(u)) ** 0.5), n)
        cle(o, 'scale', lambda u, k=k: V3((1, 1, 1)) * max(0.05, 1 - max(0, k(u))), n)
        cle_cache(o, lambda u, k=k: 0 <= k(u) < 1, n)


# ================================================================ 23. la plante en spirales

def _crosse_axe(base, az, haut, penche, r_enr, deroule, tours=2.3):
    """Tige puis spirale : deroule = 0 enroulée serré, 1 presque droite."""
    N = 70
    pts = [V3(base)]
    d = V3((math.sin(az), math.cos(az) * 0.6, 0))
    L = haut + r_enr * 8
    ds = L / (N - 1)
    phi = 0.08
    s0 = haut / L
    for i in range(1, N):
        s = i / (N - 1)
        if s < s0 * 0.85:
            courbure = penche / (s0 * 0.85 * (N - 1))
        else:
            k = (s - s0 * 0.85) / (1 - s0 * 0.85)
            poids = (0.25 + 1.75 * k)
            courbure = TAU * tours * (1 - 0.66 * deroule) * poids / ((1 - s0 * 0.85) * (N - 1) * 1.125)
        phi += courbure
        pts.append(pts[-1] + (d * math.sin(phi) + V3((0, 0, math.cos(phi)))) * ds)
    return pts


def _crosse_geo(par, deroule):
    base, az, haut, penche, r_enr, ep = par
    pts = _crosse_axe(base, az, haut, penche, r_enr, deroule)
    v, f = [], []
    O._tube_data(v, f, pts, [(0, ep), (0.6, ep * 0.72), (1.0, ep * 0.30)], 10)
    col = []
    for p in v:
        col.append((0.06, 0.20, 0.015))
    for i in range(len(v)):
        k = (i // 10) / 69
        c = V3((0.20, 0.035, 0.12)).lerp(V3((0.07, 0.24, 0.015)), doux(0.0, 0.5, k))
        c = c.lerp(V3((0.38, 0.52, 0.04)), doux(0.6, 1.0, k))
        if i < len(col):
            col[i] = tuple(c)
    # duvet perlé le long du dos
    for i in range(6, 70, 2):
        t = (pts[min(i + 1, 69)] - pts[i - 1]).normalized()
        nor = t.cross(V3((0, 1, 0))).normalized()
        r = ep * (1 - 0.6 * i / 69)
        for s in (-1, 1):
            base_ = len(v)
            a, b = _sphere_data(r * 0.38, 6, 4, c=tuple(pts[i] + nor * r * 1.05 * s))
            ajoute(v, f, a, b)
            col += [(0.80, 0.85, 0.40) if s < 0 else (0.45, 0.10, 0.25)] * (len(v) - base_)
    return v, f, col


def _large_feuille(parent, m, L, W, cambre, nom='feuille_l'):
    NA, NB = 22, 17
    v, col = [], []
    for i in range(NA):
        a = i / (NA - 1)
        w = W * math.sin(PI * min(0.97, a * 0.88 + 0.04)) ** 0.8 * doux(0.0, 0.25, a) + 0.001
        for j in range(NB):
            s = 2 * j / (NB - 1) - 1
            ond = 0.009 * math.sin(a * 30 + abs(s) * 4) * abs(s) ** 1.5
            bulle = 0.0028 * math.sin(a * 38) * math.sin(s * 14)
            th = cambre * a * a
            v.append(V3((s * w * (1 + 0.04 * math.sin(a * 31)), -L * a * math.sin(th * 0.9) + bulle * 0.5, L * a * math.cos(th * 0.9) + 0.22 * w * abs(s) + ond + bulle)))
            lat = abs(((a * 5.5 - abs(s) * 1.5) % 1) - 0.5)
            nerv = max(math.exp(-(s / 0.08) ** 2), math.exp(-(lat / 0.10) ** 2) * (a > 0.15) * (1 - abs(s) * 0.6))
            base = V3((0.018, 0.105, 0.012)).lerp(V3((0.20, 0.012, 0.135)), doux(0.35, 0.85, abs(s)))
            col.append(tuple(base.lerp(V3((0.22, 0.34, 0.05)), nerv * 0.75)))
    f = [(i * NB + j, (i + 1) * NB + j, (i + 1) * NB + j + 1, i * NB + j + 1) for i in range(NA - 1) for j in range(NB - 1)]
    return O._maille(nom, v, f, m, parent, col=col, angle=70, recalc=False)


_CROSSES = [((0.000, 0.020, 0.135), -0.35, 0.135, 0.30, 0.020, 0.0085), ((-0.030, 0.000, 0.135), -1.45, 0.090, 0.80, 0.015, 0.0065),
            ((0.032, -0.010, 0.135), 1.40, 0.085, 0.75, 0.016, 0.0065), ((-0.012, -0.030, 0.135), -0.9, 0.045, 1.0, 0.012, 0.0055),
            ((0.018, 0.030, 0.135), 0.8, 0.125, 0.50, 0.013, 0.0055), ((0.008, -0.045, 0.135), 2.2, 0.030, 0.9, 0.010, 0.0048)]


info('plante-spirale', 'Les feuilles s’enroulent en spirale. L’une d’elles cachait un bouton.', 'vivant',
     'froissement, trois notes montantes', 'duvet perlé, lueur au cœur', 'serre, la table de rempotage', moment=0.10, az=0, el=16)


def plante_spirale(graine=33):
    R = O._racine('plante_spirale')
    pot = mat('porcelaine_pot', (0.80, 0.70, 0.52), 0.14, Coat_Weight=1.0)
    taches(pot, [(0.40, (0.66, 0.53, 0.34)), (0.62, (0.85, 0.78, 0.62))], 9.0)
    lt = vieux_laiton()
    O._tour(R, lt, [(0.052, 0), (0.055, 0.008), (0.044, 0.016), (0.001, 0.017)], 48)
    O._tour(R, pot, [(0.046, 0.016), (0.044, 0.026), (0.070, 0.048), (0.084, 0.080), (0.086, 0.108), (0.094, 0.130), (0.100, 0.140), (0.090, 0.144), (0.080, 0.134)], 96, fond=False, angle=50,
            module=lambda t, i: 1 + 0.045 * abs(math.sin(t * 8)) * (1 if i > 1 else 0))
    for h, ray in ((0.046, 0.0715), (0.141, 0.101)):
        O._anneau(R, laiton(), ray, 0.005, 0.005, (0, 0, h))
    # fleurs peintes
    vp = mat('peint_vert', (0.05, 0.14, 0.03), 0.15, Coat_Weight=1.0)
    mauve = mat('peint_mauve', (0.22, 0.04, 0.32), 0.15, Coat_Weight=1.0)
    for a0 in (-PI / 2 - 0.65, -PI / 2 + 0.62, PI / 2):
        def sur(da, z, a0=a0):
            r = O._interp([(0.0, 0.070), (0.5, 0.086), (1.0, 0.092)], (z - 0.048) / 0.08) * 1.03
            return V3((r * math.cos(a0 + da), r * math.sin(a0 + da), z))
        O._tube(R, vp, [sur(0, 0.052), sur(0.08, 0.075), sur(-0.02, 0.100), sur(0.04, 0.118)], [0.0017, 0.0008], 20, 5)
        for da, z, k in ((0.20, 0.080, 1), (-0.18, 0.092, -1), (0.16, 0.108, 1), (-0.14, 0.066, -1)):
            o = boule(sur(da * 0.6, z), 0.008, R, vp, 10, (0.5, 0.22, 1.2))
            o.rotation_euler = (0, k * 0.9, a0 + PI / 2)
        for da, z in ((0.04, 0.119), (-0.22, 0.104), (0.24, 0.096)):
            for i in range(5):
                q = TAU * i / 5
                boule(sur(da + math.cos(q) * 0.085, z + math.sin(q) * 0.0065), 0.0048, R, mauve, 8, (1, 0.5, 1))
            boule(sur(da, z) * 1.01, 0.0028, R, laiton(), 8)
    terre = mat('terre_pot', (0.035, 0.018, 0.008), 0.9)
    O._tour(R, terre, [(0.083, 0.128), (0.05, 0.142), (0.001, 0.146)], 40)
    g = random.Random(graine)
    mo = [mat('mousse_%d' % i, c, 0.95, Emission_Color=c, Emission_Strength=0.08) for i, c in enumerate(((0.035, 0.09, 0.006), (0.10, 0.20, 0.012), (0.22, 0.30, 0.03)))]
    paq = [([], []) for _ in range(3)]
    for i in range(1000):
        a, d = g.uniform(0, TAU), math.sqrt(g.random()) * 0.088
        ajoute(*paq[i % 3], *_sphere_data(g.uniform(0.002, 0.0048), 6, 4, c=(d * math.cos(a), d * math.sin(a), 0.140 + 0.008 * (1 - d / 0.09) + g.uniform(-0.002, 0.005))))
    for k, (v, f) in enumerate(paq):
        O._maille('mousse%d' % k, v, f, mo[k], R, recalc=False)
    fm = mat('feuille_pourpre', col=True, rugo=0.38, Coat_Weight=0.25, Emission_Strength=0.025)
    for i, (az, incl, L, W, cambre) in enumerate(((-1.75, 0.78, 0.105, 0.042, 1.1), (-0.65, 0.70, 0.095, 0.046, 1.2), (0.40, 0.78, 0.085, 0.044, 1.2),
                                                  (1.6, 0.72, 0.110, 0.040, 1.0), (2.8, 0.60, 0.130, 0.044, 1.0), (-2.9, 0.55, 0.120, 0.040, 1.0))):
        F = vide(R, 'fe%d' % i, (0.028 * math.sin(az), -0.028 * math.cos(az), 0.140))
        F.rotation_euler = (incl, 0, az)
        F['incl'], F['az'] = incl, az
        _large_feuille(F, fm, L, W, cambre, 'lf%d' % i)
        O._tube(F, fm, [(0, 0.004, -0.01), (0, 0, L * 0.25)], [0.0045, 0.002], 6, 6, col=(0.22, 0.06, 0.08))
    cm = mat('crosse_m', col=True, rugo=0.38, Coat_Weight=0.3, Emission_Strength=0.12)
    for i, par in enumerate(_CROSSES):
        v, f, col = _crosse_geo(par, 0)
        O._maille('crosse%d' % i, v, f, cm, R, col=col, angle=70, recalc=False)
    # le bouton qui se cachait au cœur de la grande spirale
    B = vide(R, 'bouton')
    rose = mat('bouton_rose', (1.0, 0.25, 0.45), 0.35, Emission_Color=(1.0, 0.18, 0.35), Emission_Strength=0.7)
    for i in range(6):
        P = vide(B, 'petb%d' % i)
        P.rotation_euler = (0.35, 0, TAU * i / 6)
        boule((0, -0.002, 0.012), 0.008, P, rose, 14, (1, 0.35, 1.8))
    lueur(B, 0.005, (1.0, 0.60, 0.05), 2.5, 3.5, 0.8, 'coeur_b')
    point(R, (-0.05, -0.12, 0.28), 0.14, (1.0, 0.75, 0.45), 0.02)
    return R


def plante_spirale_action(R, n):
    e = enfants(R)
    ouv = lambda u, d: bosse(0.06 + d, 0.40 + d, 0.56 + d, 0.88 + d, u)
    for i, par in enumerate(_CROSSES):
        d = (0.0, 0.07, 0.035, 0.10, 0.05, 0.09)[i]
        cle_forme(e['crosse%d' % i], lambda u, par=par, d=d: _crosse_geo(par, ouv(u, d))[0], n)
    for i in range(6):
        F = e['fe%d' % i]
        i0, az = F['incl'], F['az']
        cle(F, 'rotation_euler', lambda u, i0=i0, az=az, i=i: V3((i0 * (1 - 0.22 * ouv(u, 0.02 * i)) + 0.05 * math.sin(TAU * (u * 2 + i / 6)), 0, az)), n)
    par = _CROSSES[0]
    B = e['bouton']

    def bout(u):
        pts = _crosse_axe(par[0], par[1], par[2], par[3], par[4], ouv(u, 0.0))
        return pts[-1] + V3((0, -0.012, 0))
    cle(B, 'location', bout, n)
    cle(B, 'scale', lambda u: V3((1, 1, 1)) * (0.25 + 1.15 * bosse(0.34, 0.46, 0.58, 0.70, u)), n)
    for i in range(6):
        cle(e['petb%d' % i], 'rotation_euler', lambda u, i=i: V3((0.15 + 1.1 * bosse(0.38, 0.52, 0.56, 0.68, u), 0, TAU * i / 6 + u * 2)), n)


# ================================================================ 24. les pots empilés qui éternuent

def _pot_r(z):
    return O._interp([(0.0, 0.056), (0.70, 0.074), (0.74, 0.086), (1.0, 0.088)], z / 0.115)


def _visage_pot(P, m, trait, rose, ouvrable):
    """Visage endormi modelé sur le flanc du pot (origine au pied, face vers -Y)."""
    def s(x, z, sail=0.0):
        r = _pot_r(z)
        return V3((x, -math.sqrt(max(1e-6, r * r - x * x)) - sail, z))
    for c in (-1, 1):
        O._tube(P, m, [s(c * 0.042, 0.056), s(c * 0.026, 0.060, 0.003), s(c * 0.010, 0.055)], [0.002, 0.0062, 0.002], 16, 10, nom='paup%d' % (c + 1))
        O._tube(P, trait, [s(c * 0.040, 0.050, 0.001), s(c * 0.026, 0.045, 0.0035), s(c * 0.012, 0.050, 0.001)], [0.0009, 0.0023, 0.0009], 16, 6, nom='cils%d' % (c + 1))
        for x in (0.036, 0.027, 0.018):
            O._tube(P, trait, [s(c * x, 0.046, 0.003), s(c * (x + 0.004), 0.040, 0.0015)], [0.0009, 0.0002], 4, 4, nom='cil%d' % (c + 1))
        boule(s(c * 0.038, 0.032, -0.006), 0.012, P, rose, 16, (1.15, 0.65, 0.85))
        if ouvrable:
            Y = vide(P, 'oeil%d' % (c + 1), s(c * 0.025, 0.051, 0.0015))
            boule((0, 0, 0), 0.0105, Y, mat('blanc_pot', (0.9, 0.85, 0.72), 0.15, Emission_Color=(0.8, 0.7, 0.5), Emission_Strength=0.25), 18, (1.1, 0.5, 0.85))
            boule((-c * 0.002, -0.0055, -0.001), 0.0052, Y, mat('noir', (0.005, 0.005, 0.005), 0.05), 14, (1, 0.45, 1))
            boule((-c * 0.002 - 0.0016, -0.0080, 0.0012), 0.0013, Y, lumiere('eclat', (1, 1, 1), 5), 8)
            O._tube(Y, m, [(-0.013, 0.0, 0.006), (0, -0.007, 0.008 - c * 0), (0.013, 0.0, 0.006)], [0.002, 0.0045, 0.002], 14, 8)
    nez = vide(P, 'nez', s(0, 0.038, 0.001))
    boule((0, 0, 0), 0.0095, nez, m, 18, (1.0, 1.15, 0.95))
    O._tube(P, m, [s(0, 0.062, 0.000), s(0, 0.048, 0.005)], [0.003, 0.0055], 8, 8)
    O._tube(P, trait, [s(-0.013, 0.020, 0.0012), s(0, 0.015, 0.002), s(0.013, 0.020, 0.0012)], [0.0008, 0.002, 0.0008], 16, 6, nom='sourire')
    o = boule(s(0, 0.018, -0.002), 0.0075, P, trait, 16, (1.0, 0.6, 1.15))
    o.name = 'bouche_o'


def _un_pot(parent, nom, m, ech, graine, ouvrable=False):
    P = vide(parent, nom)
    O._tour(P, m, [(0.001, 0), (0.054, 0.0), (0.058, 0.006), (0.066, 0.040), (0.074, 0.080), (0.085, 0.085), (0.088, 0.090), (0.088, 0.113), (0.083, 0.117), (0.076, 0.112), (0.070, 0.080)], 64, fond=False, angle=35)
    rose = mat('joue_pot', (0.62, 0.17, 0.09), 0.75)
    trait = mat('trait_pot', (0.070, 0.022, 0.008), 0.7)
    _visage_pot(P, m, trait, rose, ouvrable)
    g = random.Random(graine)
    mo = [mat('mousse_%d' % i, c, 0.95, Emission_Color=c, Emission_Strength=0.08) for i, c in enumerate(((0.035, 0.09, 0.006), (0.10, 0.20, 0.012), (0.22, 0.30, 0.03)))]
    paq = [([], []) for _ in range(3)]
    for _ in range(11):
        a = g.uniform(0, TAU)
        z = g.choice((0.115, 0.115, 0.006, 0.086))
        r = _pot_r(z) * 0.99
        if z < 0.1 and -2.6 < ((a + PI) % TAU) - PI < -0.5:
            continue
        for i in range(40):
            da, dz = g.gauss(0, 0.11), -abs(g.gauss(0, 0.009))
            ajoute(*paq[i % 3], *_sphere_data(g.uniform(0.0011, 0.0028), 6, 4, c=(r * math.cos(a + da), r * math.sin(a + da), z + dz + 0.002)))
    for k, (v, f) in enumerate(paq):
        O._maille('mousse%d' % k, v, f, mo[k], P, recalc=False)
    P.scale = (ech, ech, ech)
    return P


def _fleurs(parent, graine):
    g = random.Random(graine)
    tige = mat('tige_f', (0.08, 0.22, 0.02), 0.5, Emission_Color=(0.08, 0.22, 0.02), Emission_Strength=0.1)
    rose = mat('petale_f', (1.0, 0.24, 0.42), 0.4, Emission_Color=(1.0, 0.18, 0.35), Emission_Strength=0.3)
    jaune = mat('coeur_f', (1.0, 0.65, 0.02), 0.4, Emission_Color=(1.0, 0.55, 0.0), Emission_Strength=0.6)
    for i, (x, y, h) in enumerate(((-0.045, 0.01, 0.052), (-0.012, -0.020, 0.070), (0.030, 0.000, 0.048), (0.050, 0.025, 0.066), (0.005, 0.040, 0.085))):
        F = vide(parent, 'fleur%d' % i, (x * 0.6, y * 0.6, 0.100))
        O._tube(F, tige, [(0, 0, 0), (x * 0.3, y * 0.3, h * 0.6), (x * 0.5, y * 0.5, h)], [0.002, 0.0013], 10, 6)
        T = vide(F, 'tetef%d' % i, (x * 0.5, y * 0.5, h))
        T.rotation_euler = (0.9 + g.uniform(-0.2, 0.2), g.uniform(-0.4, 0.4), 0)
        for k in range(5):
            a = TAU * k / 5
            boule((0.0085 * math.cos(a), 0.0085 * math.sin(a), 0.001), 0.0068, T, rose, 10, (1, 1, 0.32))
        boule((0, 0, 0.003), 0.0042, T, jaune, 10)
    for i in range(16):
        a, d = g.uniform(0, TAU), g.uniform(0.02, 0.072)
        o = boule((d * math.cos(a), d * math.sin(a), 0.114 + g.uniform(0, 0.022)), 0.011, parent, tige, 10, (1.3, 0.75, 0.25))
        o.rotation_euler = (g.uniform(-.7, .7), g.uniform(-.7, .7), a)


info('pots', 'Des pots empilés. Celui du haut est allergique à ses propres fleurs.', 'vivant', 'ah… ah… ATCHOUM, puis deux grognements',
     'terre et pétales qui volent', 'serre, la table de rempotage', moment=0.53, az=0, el=9)


def pots(graine=35):
    R = O._racine('pots')
    terre = []
    for i, c in enumerate(((0.50, 0.165, 0.055), (0.55, 0.20, 0.07), (0.60, 0.22, 0.085))):
        m = mat('terre_cuite%d' % i, c, 0.72)
        taches(m, [(0.34, tuple(x * 0.55 for x in c)), (0.50, c), (0.66, (0.68, 0.46, 0.30))], 19.0 + 3 * i, 0.004, 0.8)
        terre.append(m)
    bas = _un_pot(R, 'pot0', terre[0], 1.06, graine, True)
    mil = _un_pot(R, 'pot1', terre[1], 1.0, graine + 1, True)
    mil.location = (0.004, 0, 0.119)
    mil.rotation_euler = (0, 0.035, 0.12)
    haut = _un_pot(R, 'pot2', terre[2], 0.98, graine + 2, False)
    haut.location = (-0.004, 0, 0.232)
    haut.rotation_euler = (0, -0.05, -0.12)
    O._tour(haut, mat('terre_pot', (0.035, 0.018, 0.008), 0.9), [(0.075, 0.102), (0.04, 0.113), (0.001, 0.116)], 32)
    _fleurs(haut, graine)
    petale = mat('petale_vol', (1.0, 0.30, 0.46), 0.45, Emission_Color=(1.0, 0.2, 0.35), Emission_Strength=0.35)
    brun = mat('grain_terre', (0.26, 0.12, 0.045), 0.9, Emission_Color=(0.26, 0.12, 0.045), Emission_Strength=0.12)
    g = random.Random(graine)
    for i in range(22):
        o = boule((0, 0, 0), g.uniform(0.007, 0.011), R, petale, 10, (1.0, 0.18, 0.72), nom='pv%02d' % i)
    for i in range(110):
        boule((0, 0, 0), g.uniform(0.0012, 0.0040), R, brun, 6, nom='gt%03d' % i)
    point(R, (-0.10, -0.15, 0.36), 0.12, (1.0, 0.75, 0.45), 0.02)
    return R


def pots_action(R, n):
    e = {o.name.split('.')[0]: o for o in R.children}
    inspire = lambda u: bosse(0.08, 0.40, 0.44, 0.48, u)
    choc = lambda u: bosse(0.46, 0.50, 0.54, 0.74, u)
    H = e['pot2']
    tourne = lambda u: 0.62 * bosse(0.06, 0.30, 0.66, 0.90, u)       # de trois quarts pour éternuer
    cle(H, 'rotation_euler', lambda u: V3((0, -0.05 - 0.34 * inspire(u) * (1 + 0.18 * math.sin(TAU * u * 7) * doux(0.18, 0.40, u)) + 0.55 * choc(u), -0.12 + tourne(u))), n)
    cle(H, 'location', lambda u: V3((-0.004 - 0.022 * inspire(u) + 0.034 * choc(u), 0, 0.232 + 0.014 * inspire(u) + 0.030 * bosse(0.47, 0.51, 0.52, 0.60, u))), n)
    cle(H, 'scale', lambda u: V3((1, 1, 1)) * 0.98 + V3((-0.05, -0.05, 0.13)) * inspire(u) + V3((0.13, 0.13, -0.17)) * bosse(0.47, 0.50, 0.52, 0.62, u), n)
    ht = {o.name.split('.')[0]: o for o in H.children_recursive}
    bo = lambda u: max(0.35 * bosse(0.14, 0.40, 0.44, 0.47, u), bosse(0.46, 0.49, 0.58, 0.70, u))
    cle(ht['bouche_o'], 'scale', lambda u: V3((1.0, 0.6, 1.15)) * max(0.001, bo(u) * 1.6), n)
    cle_cache(ht['sourire'], lambda u: bo(u) < 0.15, n)
    cle(ht['nez'], 'scale', lambda u: V3((1, 1, 1)) * (1 + 0.45 * inspire(u) + 0.12 * math.sin(TAU * u * 12) * inspire(u)), n)
    for i in range(5):
        F = ht['fleur%d' % i]
        cle(F, 'rotation_euler', lambda u, i=i: V3((0.08 * math.sin(TAU * (u * 2 + i / 5)), 0.9 * choc(u) * math.sin((u - 0.46) * 40 + i) - 0.25 * inspire(u), 0)), n)
    # les deux du bas se réveillent, vexés
    for k, (nom, t) in enumerate((('pot1', 0.58), ('pot0', 0.66))):
        P = e[nom]
        ouvert = lambda u, t=t: t <= u < 0.90
        l = {o.name.split('.')[0]: o for o in P.children}
        for c in (0, 2):
            Y = l['oeil%d' % c]
            for o in Y.children:
                cle_cache(o, ouvert, n)
            for o in P.children:
                if o.name.startswith(('cils%d' % c, 'cil%d' % c, 'paup%d' % c)):
                    cle_cache(o, lambda u, ouvert=ouvert: not ouvert(u), n)
        cle(l['bouche_o'], 'scale', lambda u: V3((0.001, 0.001, 0.001)), n)
        base = P.rotation_euler.copy()
        cle(P, 'rotation_euler', lambda u, base=base, t=t: V3((-0.08 * bosse(t, t + 0.08, 0.84, 0.94, u), base.y + 0.05 * choc(u - 0.02 * k), base.z)), n)
    # gerbe
    g = random.Random(12)

    def bouche():
        return V3((0.060, -0.072, 0.262))
    for i in range(22):
        o = e['pv%02d' % i]
        v = V3((g.uniform(0.05, 0.22), g.uniform(-0.09, 0.02), g.uniform(-0.03, 0.17)))
        t0 = g.uniform(0.47, 0.54)
        a0 = g.uniform(0, 6)
        age = lambda u, t0=t0: (u - t0) / 0.40
        cle(o, 'location', lambda u, v=v, age=age, a0=a0: bouche() + v * min(1, max(0, age(u))) ** 0.55 + V3((0.012 * math.sin(age(u) * 12 + a0), 0, -0.13 * max(0, age(u)) ** 2)), n)
        cle(o, 'rotation_euler', lambda u, age=age, a0=a0: V3((a0 + 7 * age(u), a0 * 2 + 5 * age(u), a0)), n)
        cle_cache(o, lambda u, age=age: 0 <= age(u) < 1, n)
    for i in range(110):
        o = e['gt%03d' % i]
        v = V3((g.uniform(0.03, 0.17), g.uniform(-0.05, 0.02), g.uniform(-0.035, 0.06)))
        t0 = g.uniform(0.47, 0.56)
        age = lambda u, t0=t0: (u - t0) / 0.20
        cle(o, 'location', lambda u, v=v, age=age: bouche() + v * min(1, max(0, age(u))) ** 0.6 + V3((0, 0, -0.09 * max(0, age(u)) ** 2)), n)
        cle_cache(o, lambda u, age=age: 0 <= age(u) < 1, n)


# ================================================================ 25. la tasse où il pleut à l'envers

def _nuage(R, nom, boules, voxel=0.0024, rose=(1.0, 0.80, 0.72), bleu=(0.55, 0.62, 0.90), lueur_=0.18):
    """Nuage floconneux et plein : boules fondues puis bosselées, ventre bleuté, dos rosé."""
    v, f = [], []
    for p, r in boules:
        ajoute(v, f, *_sphere_data(r, 20, 14, c=p))
    m = mat('nuage_m', col=True, rugo=0.95, Subsurface_Weight=0.8, Subsurface_Scale=0.03, Emission_Strength=lueur_)
    zs = [p[2] for p, r in boules]
    z0, z1 = min(zs) - 0.015, max(zs) + 0.025

    def deplace(p, n):
        d = 0.0052 * abs(noise.noise(p * 70)) + 0.0026 * abs(noise.noise(p * 160)) - 0.0025
        k = doux(z0, z1, p.z)
        return d, tuple(V3(bleu).lerp(V3(rose), k))
    return _sculpte(R, v, f, m, voxel, deplace, nom)


def _the_geo(u, z, r, imp):
    """Surface du thé : des ronds partent de l'endroit d'où les gouttes s'arrachent."""
    def f(a, b):
        q = TAU * a
        d = r * b
        p = V3((d * math.cos(q), d * math.sin(q), z))
        for x, y, t0 in imp:
            age = (u - t0) % 1
            if age < 0.25:
                dd = math.hypot(p.x - x, p.y - y)
                p.z += 0.0050 * (1 - age / 0.25) * math.cos(dd * 380 - age * 90) * math.exp(-((dd - age * 0.22) / 0.018) ** 2)
                p.z += 0.009 * math.exp(-(dd / 0.007) ** 2) * max(0, 1 - age / 0.08)
        return p
    return grille(60, 22, f, True)


_GOUTTES_T = [((i * 0.371) % 1 * 0.07 - 0.035, (i * 0.613) % 1 * 0.05 - 0.035, (i * 0.0833 + 0.02) % 1) for i in range(12)]


info('tasse-envers', 'Dans cette tasse, il pleut à l’envers. Après l’averse, un arc-en-ciel.', 'inventions',
     'gouttes qui montent en gamme, puis carillon', 'gouttes d’ambre, arc-en-ciel', 'salle des curiosités, manteau de la cheminée',
     moment=0.66, az=0, el=13)


def tasse_envers(graine=41):
    R = O._racine('tasse_envers')
    lt = laiton()
    porc = mat('porcelaine_t', (0.88, 0.83, 0.76), 0.08, Coat_Weight=1.0, Thin_Film_Thickness=380.0, Subsurface_Weight=0.2, Subsurface_Scale=0.01)
    O._tour(R, porc, [(0.001, 0.004), (0.050, 0.002), (0.075, 0.006), (0.115, 0.018), (0.126, 0.026), (0.118, 0.026), (0.080, 0.016), (0.052, 0.012), (0.001, 0.012)], 96, angle=50,
            module=lambda t, i: 1 + 0.035 * abs(math.sin(t * 6)) * (1 if 2 < i < 7 else 0))
    O._tube(R, lt, [(0.124 * (1 + 0.035 * abs(math.sin(a * 6))) * math.cos(a), 0.124 * (1 + 0.035 * abs(math.sin(a * 6))) * math.sin(a), 0.027) for a in [TAU * i / 72 for i in range(73)]], 0.0022, 200, 6)
    prof = [(0.001, 0.014), (0.036, 0.014), (0.040, 0.024), (0.036, 0.030), (0.058, 0.040), (0.072, 0.062), (0.078, 0.092), (0.088, 0.115),
            (0.083, 0.117), (0.073, 0.094), (0.066, 0.064), (0.050, 0.045), (0.001, 0.040)]
    O._tour(R, porc, prof, 96, angle=50, fond=False)
    for h, ray in ((0.117, 0.0866), (0.031, 0.0385)):
        O._anneau(R, lt, ray, 0.004, 0.004, (0, 0, h))
    O._tube(R, lt, [(0.074, 0, 0.100), (0.104, 0, 0.112), (0.122, 0, 0.092), (0.112, 0, 0.060), (0.082, 0, 0.048), (0.064, 0, 0.050)], [0.0085, 0.0065, 0.0045], 40, 10)
    O._tube(R, lt, [(0.104, 0, 0.112), (0.100, 0, 0.128), (0.088, 0, 0.130), (0.088, 0, 0.120)], [0.0045, 0.002], 14, 8)
    blanc = mat('fleur_peinte', (1.0, 0.97, 0.9), 0.1, Coat_Weight=1.0, Emission_Color=(1, 0.9, 0.8), Emission_Strength=0.1)

    def sur(a, z):
        r = O._interp([(0.0, 0.058), (0.42, 0.072), (1.0, 0.0795)], (z - 0.040) / 0.052) + 0.0012
        return V3((r * math.cos(a), r * math.sin(a), z))
    for a0 in (-PI / 2 - 0.35, -PI / 2 + 0.75, PI / 2, PI):
        O._tube(R, lt, [sur(a0 - 0.75, 0.048), sur(a0 - 0.3, 0.068), sur(a0 + 0.1, 0.060), sur(a0 + 0.55, 0.086), sur(a0 + 0.35, 0.096)], [0.0015, 0.0009], 40, 5)
        for da, z, e in ((0.06, 0.070, 1.0), (-0.40, 0.084, 0.65), (0.52, 0.062, 0.6)):
            for i in range(5):
                q = TAU * i / 5
                boule(sur(a0 + da + math.cos(q) * 0.085 * e, z + math.sin(q) * 0.0068 * e), 0.0058 * e, R, blanc, 10, (1, 0.6, 1))
            boule(sur(a0 + da, z) * 1.012, 0.003 * e, R, lt, 8)
    the = mat('the', (0.20, 0.035, 0.002), 0.02, Transmission_Weight=0.35, IOR=1.33, Emission_Color=(0.40, 0.08, 0.002), Emission_Strength=0.08)
    v, f = _the_geo(0, 0.104, 0.0765, _GOUTTES_T)
    O._maille('the_s', v, f, the, R, recalc=False, angle=80)
    N_ = vide(R, 'nuage_v', (0, -0.01, 0.262))
    _nuage(N_, 'nuage', [((0, 0, 0.006), 0.040), ((-0.040, 0.004, -0.004), 0.030), ((0.042, 0, -0.002), 0.032), ((-0.068, 0, -0.012), 0.019),
                          ((0.072, 0.003, -0.012), 0.020), ((-0.018, -0.012, 0.024), 0.028), ((0.020, 0.010, 0.028), 0.027), ((0.0, -0.018, -0.008), 0.028)])
    for i in range(24):
        goutte(R, 0.0056, (0.80, 0.22, 0.004), 0.28, 'montee%02d' % i)
    for k, c in enumerate(((1.0, 0.02, 0.02), (1.0, 0.30, 0.0), (1.0, 0.85, 0.0), (0.05, 0.85, 0.10), (0.0, 0.45, 1.0), (0.22, 0.05, 0.9))):
        v, f = _arc_geo(1.0, 0.150 - 0.0085 * k)
        o = O._maille('arc%d' % k, v, f, _halo_m(c, 0.6, 'arc_%d' % k, 0.9), R, angle=80)
        o.visible_shadow = False
        o.location = (0.0, 0.03, 0.185)
    for i in range(10):
        hors(lueur(R, 0.0016, (1.0, 0.65, 0.2), 3.0, 3.6, 0.7, 'paillette_t%d' % i))
    point(R, (0.0, -0.05, 0.19), 0.08, (1.0, 0.65, 0.35), 0.02)
    point(R, (0.08, 0.08, 0.30), 0.35, (0.45, 0.6, 1.0), 0.02)
    return R


def _arc_geo(k, ray):
    pts = [V3((ray * math.cos(a), 0, ray * 0.86 * math.sin(a))) for a in [PI - (PI * 0.93) * max(0.02, k) * i / 40 - 0.1 for i in range(41)]]
    v, f = [], []
    O._tube_data(v, f, pts, [(0, 0.0008), (0.15, 0.0062), (0.85, 0.0062), (1.0, 0.0008)], 8, False)
    return v, f


def tasse_envers_action(R, n):
    e = enfants(R)
    pluie = lambda u: 1 - doux(0.52, 0.58, u) + doux(0.94, 1.0, u)
    cle_forme(e['the_s'], lambda u: _the_geo(u, 0.104, 0.0765, _GOUTTES_T)[0], n)
    for i in range(24):
        o = e['montee%02d' % i]
        x, y, t0 = _GOUTTES_T[i % 12]
        t0 = (t0 + 0.5 * (i // 12)) % 1
        age = lambda u, t0=t0: ((u - t0) % 1) / 0.36
        cle(o, 'location', lambda u, x=x, y=y, age=age: V3((x * (1 + 0.5 * age(u)), y, 0.108 + 0.135 * min(1, age(u)) ** 1.5)), n)
        cle(o, 'scale', lambda u, age=age: V3((1, 1, 0.75 + 0.9 * min(1, age(u)))) * (0.5 + 0.6 * math.sin(PI * min(0.9, age(u)))), n)
        cle(o, 'rotation_euler', lambda u: V3((PI, 0, 0)), n)
        cle_cache(o, lambda u, age=age, t0=t0: age(u) < 0.96 and (t0 < 0.52 or t0 > 0.94), n)
    gonfle = lambda u: bosse(0.02, 0.50, 0.56, 0.90, u)
    N_ = e['nuage_v']
    cle(N_, 'scale', lambda u: V3((0.82, 0.82, 0.82)) * (1 + 0.36 * gonfle(u) + 0.10 * math.sin(PI * doux(0.54, 0.64, u))), n)
    cle(N_, 'location', lambda u: V3((0.008 * math.sin(TAU * u), -0.01, 0.262 + 0.006 * math.sin(TAU * u * 2) + 0.012 * gonfle(u))), n)
    for k in range(6):
        o = e['arc%d' % k]
        cle_forme(o, lambda u, k=k: _arc_geo(doux(0.54 + 0.006 * k, 0.72, u), 0.150 - 0.0085 * k)[0], n)
        cle_cache(o, lambda u: 0.55 < u < 0.93, n)
        cle_val(o.data.materials[0], 'force', lambda u: 0.75 * bosse(0.54, 0.66, 0.82, 0.93, u), n)
    g = random.Random(4)
    for i in range(10):
        o = e['paillette_t%d' % i]
        x, t0 = g.uniform(-0.11, 0.12), g.uniform(0.6, 0.72)
        cle(o, 'location', lambda u, x=x, t0=t0: V3((x, -0.03, 0.25 - 0.13 * (u - t0) / 0.22)), n)
        cle_cache(o, lambda u, t0=t0: t0 <= u < t0 + 0.22, n)


# ================================================================ 26. le poisson dans l'ampoule

_AC, _AR = 0.235, 0.115          # centre et rayon de la panse


def _voile_geo(u, L, H, ondes, ph=0.0, courbe_=0.0):
    """Nageoire en voile : part de l'origine vers -X et ondule de plus en plus."""
    def f(a, b):
        s = 2 * b - 1
        x = -L * a * (1 - 0.18 * abs(s) ** 3 - 0.16 * (1 - abs(s)) ** 4)
        y = ondes * a ** 1.4 * math.sin(a * 5.5 - TAU * u * 4 + ph + s * 1.5) + 0.2 * ondes * a * math.sin(b * 25 + TAU * u * 3)
        z = s * (0.004 + H * a ** 0.75) + courbe_ * a * a
        return V3((x, y, z))
    return grille(18, 13, f)


def _poisson_rouge(parent, nom='rouge'):
    P = vide(parent, nom)
    corps = mat('ecailles', col=True, rugo=0.16, Metallic=0.55, Coat_Weight=1.0, Emission_Strength=0.06)
    NA, NQ = 30, 28
    v, col = [], []
    for i in range(NA):
        a = i / (NA - 1)
        x = 0.040 - 0.075 * a
        h = O._interp([(0.0, 0.003), (0.12, 0.017), (0.38, 0.027), (0.65, 0.019), (0.85, 0.008), (1.0, 0.0065)], a)
        for j in range(NQ):
            q = TAU * j / NQ
            v.append(V3((x, h * 0.62 * math.cos(q), h * math.sin(q) - 0.002 * math.sin(PI * a))))
            ec = 0.5 + 0.5 * math.sin(i * 2.4) * math.sin(j * 1.6 + (i % 2) * 1.6)
            c = V3((1.0, 0.18, 0.005)).lerp(V3((1.0, 0.62, 0.06)), doux(0.2, -1.0, math.sin(q)) * 0.9 + 0.1 * ec)
            if a > 0.22:
                c *= 0.72 + 0.4 * ec
            col.append(tuple(c))
    f = [(i * NQ + j, i * NQ + (j + 1) % NQ, (i + 1) * NQ + (j + 1) % NQ, (i + 1) * NQ + j) for i in range(NA - 1) for j in range(NQ)]
    O._maille('corps_r', v, f, corps, P, col=col, angle=80)
    for s in (-1, 1):
        boule((0.024, s * 0.0118, 0.006), 0.0080, P, mat('oeil_or', (1.0, 0.75, 0.2), 0.1, Metallic=0.8), 16, (1, 0.7, 1))
        boule((0.0255, s * 0.0170, 0.006), 0.0048, P, mat('noir', (0.005, 0.005, 0.005), 0.04), 14, (1, 0.5, 1))
        boule((0.0265, s * 0.0193, 0.0082), 0.0014, P, lumiere('eclat', (1, 1, 1), 5), 8)
    O._tube(P, mat('levre_r', (0.9, 0.25, 0.08), 0.3), [(0.0395, -0.003, -0.004), (0.042, 0, -0.002), (0.0395, 0.003, -0.004)], 0.0022, 8, 8)
    vm = mat('voile_rouge', (0.95, 0.16, 0.02), 0.25, Transmission_Weight=0.65, IOR=1.04, Emission_Color=(0.9, 0.07, 0.0), Emission_Strength=0.22)
    Q = vide(P, 'queue_r', (-0.031, 0, 0))
    v, f = _voile_geo(0, 0.062, 0.034, 0.012, 0.0, -0.008)
    O._maille(nom + '_q1', v, f, vm, Q, recalc=False, angle=80)
    D = vide(P, 'dos_r', (0.006, 0, 0.023))
    D.rotation_euler = (0, 0.75, 0)
    v, f = _voile_geo(0, 0.045, 0.013, 0.005, 1.0)
    O._maille(nom + '_q2', v, f, vm, D, recalc=False, angle=80)
    for s in (-1, 1):
        A = vide(P, 'flanc%d' % (s + 1), (0.006, s * 0.013, -0.012))
        A.rotation_euler = (s * 0.5, -0.55, -s * 0.45)
        v, f = _voile_geo(0, 0.032, 0.012, 0.004, s)
        O._maille(nom + '_p%d' % (s + 1), v, f, vm, A, recalc=False)
    # filets clairs dans les voiles
    return P


def _algue_geo(u, k):
    x0, y0, h, ph = ((0.0, 0.004, 0.150, 0.0), (-0.030, -0.002, 0.105, 2.0), (0.034, 0.002, 0.088, 4.1))[k]
    z0 = 0.133
    pts = []
    for i in range(30):
        s = i / 29
        pts.append(V3((x0 * (1 + 0.8 * s) + 0.022 * math.sin(s * 6 + ph) * s + 0.008 * math.sin(TAU * u * 2 + s * 4 + ph) * s,
                       y0 + 0.008 * math.cos(s * 5 + ph) * s, z0 + h * s)))
    v, f = [], []
    O._tube_data(v, f, pts, [0.0034, 0.0022, 0.0008], 8)
    for i in range(5, 29, 4):
        s = -1 if (i // 4) % 2 else 1
        p = pts[i]
        d = V3((s * 0.8, 0.1, 0.65)).normalized()
        q = p + d * 0.030
        base = len(v)
        cote = d.cross(V3((0, 1, 0))).normalized()
        for a, w in ((0, 0.0006), (0.3, 0.0040), (0.65, 0.0034), (1.0, 0.0002)):
            c = p.lerp(q, a) + V3((0, 0, 0.004 * math.sin(PI * a)))
            v += [c + cote * w, c, c - cote * w]
        for r in range(3):
            for j in range(2):
                x = base + r * 3 + j
                f.append((x, x + 1, x + 4, x + 3))
    return v, f


def _trajet(u):
    """Le poisson tourne, plonge embrasser le filament, sursaute, reprend sa ronde."""
    a = TAU * u - PI / 2
    rond = V3((0.062 * math.cos(a), 0.040 * math.sin(a) - 0.008, _AC + 0.018 + 0.028 * math.sin(a * 2 + 0.6)))
    baiser = bosse(0.34, 0.50, 0.54, 0.60, u)
    saut = bosse(0.56, 0.61, 0.66, 0.84, u)
    return rond.lerp(V3((0.040, -0.014, 0.275)), baiser) + V3((0.014, 0, 0.020)) * saut


info('poisson-ampoule', 'Un poisson rouge habite l’ampoule. Quand il embrasse le filament, elle s’allume.', 'inventions',
     'eau, petit « poc », puis grésillement joyeux', 'éclat doré, bulles', 'laboratoire, étagère des spécimens', moment=0.52, az=0, el=7)


def poisson_ampoule(graine=43):
    R = O._racine('poisson_ampoule')
    lt = vieux_laiton()
    O._tour(R, mat('porcelaine_noire', (0.02, 0.016, 0.022), 0.1, Coat_Weight=1.0), [(0.060, 0), (0.063, 0.008), (0.044, 0.018), (0.022, 0.022), (0.001, 0.022)], 48)
    O._anneau(R, laiton(), 0.056, 0.007, 0.007, (0, 0, 0.010))
    prof = [(0.018, 0.020), (0.030, 0.030)]
    for i in range(6):
        z = 0.034 + i * 0.0105
        prof += [(0.040, z), (0.043, z + 0.004), (0.040, z + 0.008), (0.035, z + 0.0095)]
    prof += [(0.042, 0.100), (0.044, 0.108)]
    O._tour(R, lt, prof, 48, fond=False, angle=50)
    V = lisere(verre('verre_ampoule', (0.97, 0.99, 1.0), 1.10), 0.7, (0.45, 0.68, 1.0), 2.8)
    a0 = math.radians(38)
    pr = [(0.042, 0.108), (0.046, 0.122)] + [(_AR * math.sin(a), _AC - _AR * math.cos(a)) for a in [a0 + (PI - a0) * i / 22 for i in range(23)]]
    pr[-1] = (0.001, _AC + _AR)
    O._tour(R, V, pr, 72, fond=False, angle=80)
    reflet(R, _AR * 1.012, _AC - 0.055, _AC + 0.082, -50, 24, 0.75)
    reflet(R, _AR * 1.012, _AC - 0.04, _AC + 0.06, 60, 7, 0.6, (0.4, 0.65, 1.0), 1)
    # l'eau et sa surface
    zs = _AC + 0.078
    ri = math.sqrt(_AR * _AR - 0.078 ** 2)
    eau = lumiere('surface_eau', (0.5, 0.85, 1.0), 0.9)
    O._anneau(R, eau, ri - 0.002, 0.0022, 0.002, (0, 0, zs))
    O._tour(R, _halo_m((0.20, 0.55, 1.0), 0.10, 'eau_voile', 0.6), [(0.001, zs - 0.003), (ri - 0.004, zs), (0.001, zs + 0.001)], 48, fond=False, angle=80)
    al = mat('filament', (0.75, 0.40, 0.04), 0.22, Metallic=0.9, Emission_Color=(1.0, 0.36, 0.004), Emission_Strength=0.35)
    valeur(al, 'force', 1.0, 'Emission Strength')
    for k in range(3):
        v, f = _algue_geo(0, k)
        O._maille('algue%d' % k, v, f, al, R, angle=70)
    O._tour(R, lt, [(0.030, 0.108), (0.022, 0.128), (0.008, 0.136), (0.001, 0.137)], 32)
    _poisson_rouge(R).scale = (0.86, 0.86, 0.86)
    v, f = _sphere_data(0.100, 40, 28, c=(0.0, 0.0, _AC - 0.006))
    O._maille('embrasement', v, f, _halo_m((1.0, 0.42, 0.02), 0.01, 'halo_ampoule', 1.8), R, angle=80).visible_shadow = False
    bm_ = bulle_nette('bulle_amp', (0.65, 0.92, 1.0), 1.5, 2.5)
    g = random.Random(graine)
    for i in range(16):
        boule((0, 0, 0), g.uniform(0.0022, 0.0068), R, bm_, 12, nom='ba%02d' % i)
    for i in range(16):
        hors(lueur(R, 0.0015, (1.0, 0.65, 0.12), 3.0, 3.5, 0.7, 'etin%02d' % i))
    l = point(R, (0.0, 0.0, 0.205), 0.10, (1.0, 0.62, 0.15), 0.02)
    l.name = 'lum_fil'
    point(R, (-0.05, -0.08, _AC + 0.07), 0.08, (1.0, 0.75, 0.5), 0.01)
    point(R, (0.06, 0.08, _AC + 0.02), 0.35, (0.3, 0.6, 1.0), 0.02)
    return R


def poisson_ampoule_action(R, n):
    e = enfants(R)
    allume = lambda u: bosse(0.50, 0.54, 0.62, 0.86, u)
    for k in range(3):
        cle_forme(e['algue%d' % k], lambda u, k=k: _algue_geo(u, k)[0], n)
    cle_val(bpy.data.materials['filament'], 'force', lambda u: 0.18 + 2.2 * allume(u), n)
    cle(e['lum_fil'].data, 'energy', lambda u: 0.06 + 1.6 * allume(u), n)
    cle_val(e['embrasement'].data.materials[0], 'force', lambda u: 0.005 + 0.34 * allume(u), n)
    cle_cache(e['embrasement'], lambda u: allume(u) > 0.02, n)
    P = e['rouge']
    cle(P, 'location', _trajet, n)
    prec = [0.0]

    def cap(u):
        d = _trajet(u + 0.015) - _trajet(u)
        a = math.atan2(d.y, d.x)
        baiser = bosse(0.38, 0.50, 0.56, 0.66, u)
        vise = math.atan2(0.02, -0.042)           # la tête vers le filament
        while a - vise > PI:
            a -= TAU
        while a - vise < -PI:
            a += TAU
        a = a + (vise - a) * baiser
        while a - prec[0] > PI:
            a -= TAU
        while a - prec[0] < -PI:
            a += TAU
        prec[0] = a
        pente = -math.atan2(d.z, math.hypot(d.x, d.y)) * (1 - baiser)
        return V3((0, max(-0.6, min(0.6, pente)), a))
    cle(P, 'rotation_euler', cap, n)
    nerf = lambda u: 1 + 1.2 * bosse(0.54, 0.58, 0.66, 0.80, u)
    q = e['rouge_q1']
    cle_forme(q, lambda u: _voile_geo(u, 0.062, 0.034, 0.012 * nerf(u), 0.0, -0.008)[0], n)
    cle_forme(e['rouge_q2'], lambda u: _voile_geo(u, 0.045, 0.013, 0.005, 1.0)[0], n)
    for s in (-1, 1):
        cle_forme(e['rouge_p%d' % (s + 1)], lambda u, s=s: _voile_geo(u, 0.032, 0.012, 0.006, s * 2.0)[0], n)
    g = random.Random(5)
    for i in range(16):
        o = e['ba%02d' % i]
        x, y, ph = g.uniform(-0.07, 0.07), g.uniform(-0.05, 0.02), g.random()
        cle(o, 'location', lambda u, x=x, y=y, ph=ph: V3((x * (1 - 0.35 * ((u * 2 + ph) % 1)) + 0.005 * math.sin(TAU * (u * 5 + ph)), y,
                                                          _AC - 0.065 + 0.138 * ((u * 2 + ph) % 1))), n)
    for i in range(16):
        a = TAU * i / 16
        o = e['etin%02d' % i]
        k = lambda u: (u - 0.52) / 0.18
        cle(o, 'location', lambda u, a=a, i=i, k=k: V3((0.0, -0.04, 0.285)) + V3((math.cos(a), 0, math.sin(a))) * (0.03 + (0.10 + 0.03 * (i % 2)) * max(0, k(u)) ** 0.5), n)
        cle(o, 'scale', lambda u, k=k: V3((1, 1, 1)) * max(0.05, 1 - max(0, k(u))), n)
        cle_cache(o, lambda u, k=k: 0 <= k(u) < 1, n)


# ================================================================ 27. la clé qui respire

def _poumon_branches(graine):
    """Arbre de filigrane dans un lobe : liste de (points 2D, rayons)."""
    g = random.Random(graine)
    branches = []

    def dedans(x, z):
        return ((x - 0.060) / 0.056) ** 2 + ((z - 0.012 + 0.2 * (x - 0.06)) / 0.074) ** 2 < 0.93

    def pousse(x, z, ang, lg, r, prof):
        x1, z1 = x + lg * math.cos(ang), z + lg * math.sin(ang)
        k = 0
        while not dedans(x1, z1) and k < 5:
            lg *= 0.75
            x1, z1 = x + lg * math.cos(ang), z + lg * math.sin(ang)
            k += 1
        courbe_ = g.uniform(-0.3, 0.3)
        m = ((x + x1) / 2 - courbe_ * (z1 - z) * 0.5, (z + z1) / 2 + courbe_ * (x1 - x) * 0.5)
        branches.append(([(x, z), m, (x1, z1)], [r, r * 0.68]))
        if prof >= 4:
            return
        for s in (-1, 1):
            pousse(x1, z1, ang + s * g.uniform(0.45, 0.9), lg * 0.78, r * 0.68, prof + 1)
    for ang, lg in ((0.75, 0.040), (0.0, 0.038), (-0.80, 0.034)):
        pousse(0.014, -0.002, ang, lg, 0.0042, 1)
    return branches


def _poumon(parent, s, lt, orf):
    L_ = vide(parent, 'poumon%d' % (s + 1))
    contour = [(0.012, 0.012), (0.022, 0.052), (0.050, 0.082), (0.084, 0.078), (0.108, 0.045), (0.118, 0.000), (0.112, -0.046), (0.090, -0.068),
               (0.058, -0.056), (0.030, -0.052), (0.014, -0.022), (0.012, 0.012)]
    O._tube(L_, lt, [(s * x, 0, z) for x, z in contour], 0.0045, 90, 10)
    v, f = [], []
    for pts, ray in _poumon_branches(17 + (s > 0)):
        tube(v, f, [(s * x, 0, z) for x, z in pts], ray, 10, 7)
        ajoute(v, f, *_sphere_data(ray[-1] * 1.5, 8, 6, c=(s * pts[-1][0], 0, pts[-1][1])))
    O._maille('bronches%d' % (s + 1), v, f, orf, L_)
    g = random.Random(3 + s)
    for i in range(24):          # volutes de filigrane entre les branches
        x, z = g.uniform(0.025, 0.105), g.uniform(-0.045, 0.062)
        if ((x - 0.060) / 0.05) ** 2 + ((z - 0.012) / 0.068) ** 2 > 0.9:
            continue
        a0 = g.uniform(0, TAU)
        O._tube(L_, lt, [(s * (x + 0.009 * (1 - k / 14) * math.cos(a0 + k * 0.55)), 0.003, z + 0.009 * (1 - k / 14) * math.sin(a0 + k * 0.55)) for k in range(12)], [0.0016, 0.0007], 24, 5)
    voile = _halo_m((1.0, 0.45, 0.08), 0.05, 'souffle_poumon', 0.4)
    v, f = _sphere_data(1.0, 24, 16, (0.052, 0.012, 0.068), (s * 0.062, 0.004, 0.010))
    o = O._maille('voile_p%d' % (s + 1), v, f, voile, L_, angle=80)
    o.visible_shadow = False
    return L_


info('cle-qui-respire', 'Une vieille clé qui respire. Quand elle soupire, une serrure apparaît.', 'inventions',
     'inspiration profonde, expiration, « clic »', 'lueur d’or dans les bronches, serrure de lumière', 'alcôve, étagère des bocaux', moment=0.34, az=0, el=8)


def cle_qui_respire(graine=47):
    R = O._racine('cle_qui_respire')
    lt = vieux_laiton()
    z = socle(R, 0.085, 0.034)
    O._tour(R, lt, [(0.046, z), (0.040, z + 0.008), (0.020, z + 0.012), (0.012, z + 0.022), (0.001, z + 0.022)], 40)
    for i in range(12):
        a = TAU * i / 12
        boule((0.070 * math.cos(a), 0.070 * math.sin(a), z + 0.002), 0.0055, R, nacre_m(), 10)
    K = vide(R, 'cle_v', (0, 0, z + 0.020))
    O._tour(K, lt, [(0.010, 0), (0.014, 0.010), (0.009, 0.018), (0.0085, 0.150), (0.014, 0.158), (0.010, 0.166), (0.009, 0.185), (0.015, 0.193), (0.006, 0.205), (0.001, 0.206)], 32, angle=40)
    for k in range(2):       # rinceau en hélice sur la tige
        O._tube(K, laiton(), [(0.0095 * math.cos(k * PI + i * 0.42), 0.0095 * math.sin(k * PI + i * 0.42), 0.025 + i * 0.0034) for i in range(36)], 0.0017, 100, 5)
    # le panneton
    for x, z_, w, h in ((0.022, 0.044, 0.030, 0.052), (0.045, 0.060, 0.022, 0.012), (0.043, 0.026, 0.018, 0.012), (0.052, 0.044, 0.012, 0.010)):
        O._boite(K, lt, (w, 0.012, h), (x, 0, z_), 0.0025)
    # la trachée annelée et les deux poumons
    for i in range(6):
        O._anneau(K, lt, 0.0085, 0.006, 0.005, (0, 0, 0.214 + i * 0.0105))
    O._tube(K, lt, [(0, 0, 0.200), (0, 0, 0.280)], 0.0065, 2, 10)
    boule((0, 0, 0.283), 0.010, K, nacre_m(), 16)
    orf = mat('or_bronches', (1.0, 0.66, 0.20), 0.22, Metallic=0.9, Emission_Color=(1.0, 0.45, 0.04), Emission_Strength=0.5)
    valeur(orf, 'force', 0.5, 'Emission Strength')
    for s in (-1, 1):
        O._tube(K, lt, [(0, 0, 0.236), (s * 0.008, 0, 0.222), (s * 0.016, 0, 0.214)], [0.0065, 0.0045], 10, 8)
        P = _poumon(K, s, lt, orf)
        P.location = (s * 0.004, 0, 0.214)
    # la serrure de lumière
    S = vide(R, 'serrure', (0, -0.075, z + 0.105))
    pts = [(0.020 * math.cos(a), 0.018 + 0.020 * math.sin(a)) for a in [-1.05 + (TAU - 1.05) * i / 30 for i in range(31)]]
    pts += [(-0.022, -0.040), (0.022, -0.040)]
    pts.append(pts[0])
    v, f = [], []
    O._tube_data(v, f, [V3((x, 0, zz)) for x, zz in pts], 0.0032, 8, False)
    O._maille('serrure_t', v, f, lumiere('serrure_lum', (1.0, 0.58, 0.06), 3.0), S)
    v, f = [], []
    O._tube_data(v, f, [V3((x, 0, zz)) for x, zz in pts], 0.014, 10, False)
    O._maille('serrure_h', v, f, _halo_m((1.0, 0.45, 0.02), 0.20, 'serrure_halo', 1.8), S).visible_shadow = False
    for i in range(40):
        hors(lueur(R, 0.0011, (1.0, 0.62, 0.10) if i % 3 else (0.35, 0.65, 1.0), 3.0, 3.6, 0.7, 'air%02d' % i))
    l = point(R, (0, -0.05, z + 0.25), 0.05, (1.0, 0.55, 0.12), 0.02)
    l.name = 'lum_p'
    point(R, (0.09, 0.07, z + 0.25), 0.35, (0.35, 0.6, 1.0), 0.02)
    R['z'] = z
    return R


def cle_qui_respire_action(R, n):
    z = R['z']
    e = enfants(R)
    souffle = lambda u: bosse(0.02, 0.30, 0.38, 0.62, u) + 0.35 * bosse(0.80, 0.88, 0.90, 0.99, u)
    for s in (-1, 1):
        P = e['poumon%d' % (s + 1)]
        cle(P, 'scale', lambda u: V3((0.70 + 0.42 * souffle(u), 1 + 0.9 * souffle(u), 0.82 + 0.28 * souffle(u))), n)
        cle(P, 'rotation_euler', lambda u, s=s: V3((0, s * (0.22 - 0.34 * souffle(u)), 0)), n)
        cle_val(e['voile_p%d' % (s + 1)].data.materials[0], 'force', lambda u: 0.002 + 0.028 * souffle(u), n)
    cle_val(bpy.data.materials['or_bronches'], 'force', lambda u: 0.02 + 1.0 * souffle(u), n)
    cle(e['lum_p'].data, 'energy', lambda u: 0.02 + 0.30 * souffle(u), n)
    ser = lambda u: bosse(0.50, 0.62, 0.78, 0.86, u)
    S = e['serrure']
    cle(S, 'scale', lambda u: V3((1, 1, 1)) * max(0.001, ser(u) * 1.1), n)
    cle_cache(e['serrure_t'], lambda u: ser(u) > 0.02, n)
    cle_cache(e['serrure_h'], lambda u: ser(u) > 0.02, n)
    K = e['cle_v']
    tourne = lambda u: PI / 2 * bosse(0.62, 0.68, 0.76, 0.82, u)
    cle(K, 'rotation_euler', lambda u: V3((0, 0, tourne(u))), n)
    cle(K, 'location', lambda u: V3((0, 0, z + 0.020 + 0.022 * bosse(0.06, 0.34, 0.56, 0.72, u))), n)
    g = random.Random(9)
    for i in range(40):           # l'air entre puis sort
        o = e['air%02d' % i]
        s = -1 if i % 2 else 1
        dx, dz, ph = s * g.uniform(0.10, 0.19), g.uniform(-0.09, 0.12), g.random()
        entre = i < 24

        def pos(u, dx=dx, dz=dz, ph=ph, entre=entre):
            t0, d = (0.02 + ph * 0.18, 0.14) if entre else (0.40 + ph * 0.14, 0.18)
            k = min(1, max(0, (u - t0) / d))
            k = 1 - k if entre else k
            return V3((0, -0.02, z + 0.285)) + V3((dx * k, 0, dz * k + 0.02 * math.sin(k * 7) * k))
        cle(o, 'location', pos, n)
        cle_cache(o, lambda u, ph=ph, entre=entre: (0.02 + ph * 0.18 <= u < 0.16 + ph * 0.18) if entre else (0.40 + ph * 0.14 <= u < 0.58 + ph * 0.14), n)


# ================================================================ 28. la théière à moutons

def _mouton(R):
    S = vide(R, 'mouton')
    C = vide(S, 'laine')
    _nuage(C, 'toison', [((0, 0, 0), 0.036), ((-0.028, 0, -0.002), 0.027), ((0.026, 0, 0.002), 0.026), ((-0.010, 0, 0.022), 0.024), ((0.012, -0.006, 0.020), 0.021),
                          ((-0.042, 0, 0.012), 0.016), ((0.0, -0.016, -0.006), 0.024), ((-0.018, 0.012, -0.012), 0.022)], 0.0028, (1.0, 0.93, 0.86), (0.62, 0.70, 0.95), 0.24)
    peau = mat('peau_mouton', (0.85, 0.55, 0.40), 0.7, Emission_Color=(0.85, 0.55, 0.40), Emission_Strength=0.12)
    T = vide(S, 'tete_mt', (0.048, -0.008, 0.014))
    boule((0, 0, 0), 0.019, T, peau, 22, (1.05, 0.92, 1.0))
    boule((0.010, -0.003, -0.009), 0.011, T, peau, 16, (1.1, 0.95, 0.85))
    _nuage(T, 'houppe', [((-0.002, 0, 0.018), 0.011), ((0.008, 0, 0.016), 0.008), ((-0.011, 0, 0.014), 0.009)], 0.0018, (1.0, 0.95, 0.90), (0.8, 0.82, 0.95), 0.24)
    trait = mat('trait_mouton', (0.05, 0.02, 0.015), 0.6)
    for x in (-0.002, 0.012):
        O._tube(T, trait, [(x - 0.005, -0.0178, 0.004), (x, -0.0192, 0.001), (x + 0.005, -0.0176, 0.004)], 0.0012, 10, 6)
    O._tube(T, trait, [(0.014, -0.0128, -0.010), (0.019, -0.0118, -0.012), (0.0215, -0.009, -0.009)], 0.0008, 8, 5)
    boule((0.021, -0.006, -0.006), 0.0028, T, mat('truffe', (0.45, 0.12, 0.10), 0.4), 8)
    for s in (-1, 1):
        o = boule((-0.012, s * 0.016, 0.004), 0.010, T, peau, 14, (0.5, 0.35, 1.25))
        o.rotation_euler = (s * -0.75, 0.35, 0)
        boule((0.004, s * 0.0125 - 0.006, -0.003), 0.0042, T, mat('joue_mt', (0.9, 0.3, 0.3), 0.6, Emission_Color=(0.8, 0.2, 0.2), Emission_Strength=0.2), 10, (1, 0.5, 0.7))
    for i, (x, y) in enumerate(((0.024, -0.016), (0.022, 0.014), (-0.024, -0.016), (-0.026, 0.014))):
        J = vide(S, 'patte%d' % i, (x, y, -0.020))
        O._tube(J, peau, [(0, 0, 0), (0.002, 0, -0.016), (0.001, 0, -0.030)], [0.0062, 0.0050], 8, 10)
        boule((0.002, 0, -0.031), 0.0062, J, trait, 12, (1.15, 1, 0.8))
    boule((-0.056, 0, 0.002), 0.011, C, mat('queue_mt', (0.95, 0.92, 0.9), 0.9, Emission_Color=(0.8, 0.82, 0.95), Emission_Strength=0.2), 14)
    return S


_BEC = V3((-0.150, 0.0, 0.160))


def _fil_vapeur(k, u):
    """Le ruban de vapeur entre le bec et le mouton."""
    p = _mouton_pos(u) + V3((-0.02, 0.008, -0.02))
    pts = []
    for i in range(30):
        s = i / 29
        pts.append(_BEC.lerp(p, s * k) + V3((0.022 * math.sin(s * 8 - TAU * u * 3) * math.sin(PI * s) * min(1, k * 2), 0, 0.028 * math.sin(PI * s) * k)))
    v, f = [], []
    O._tube_data(v, f, pts, [(0, 0.0035), (0.4, 0.009), (0.75, 0.007), (1.0, 0.002)], 10, False)
    return v, f


def _mouton_pos(u):
    """Sorti du bec, trois bonds en arc, retour."""
    if u < 0.14:
        return _BEC.copy()
    if u < 0.24:
        k = doux(0.14, 0.24, u)
        return _BEC.lerp(V3((-0.125, -0.01, 0.260)), k)
    if u < 0.78:
        k = (u - 0.24) / 0.54
        return V3((-0.125 + 0.235 * k, -0.01, 0.255 + 0.062 * abs(math.sin(PI * 3 * k))))
    if u < 0.92:
        k = doux(0.78, 0.92, u)
        return V3((0.110, -0.01, 0.255)).lerp(_BEC, k) + V3((0, 0, 0.085 * math.sin(PI * k)))
    return _BEC.copy()


info('theiere-nuage', 'La théière souffle un mouton. Il saute trois fois, puis rentre dormir.', 'inventions',
     'bouilloire douce, « bêê » minuscule, trois notes', 'vapeur et mouton de nuage', 'salle des curiosités, manteau de la cheminée',
     moment=0.50, az=0, el=8)


def theiere_nuage(graine=53):
    R = O._racine('theiere_nuage')
    lt = laiton()
    bleu = mat('porcelaine_bleue', (0.006, 0.018, 0.22), 0.07, Coat_Weight=1.0, Coat_Roughness=0.03)
    taches(bleu, [(0.38, (0.004, 0.008, 0.12)), (0.62, (0.012, 0.040, 0.36))], 22.0)
    prof = [(0.001, 0.006), (0.048, 0.006), (0.050, 0.016), (0.066, 0.028), (0.092, 0.058), (0.098, 0.082), (0.088, 0.112), (0.064, 0.132), (0.048, 0.138), (0.001, 0.138)]
    O._tour(R, bleu, prof, 72, angle=50)
    for h, ray in ((0.008, 0.051), (0.018, 0.0515), (0.136, 0.052)):
        O._anneau(R, lt, ray, 0.006, 0.006, (0, 0, h))
    L_ = vide(R, 'couvercle_t', (0, 0, 0.139))
    O._tour(L_, bleu, [(0.050, 0), (0.046, 0.012), (0.030, 0.022), (0.010, 0.026), (0.001, 0.026)], 56)
    O._anneau(L_, lt, 0.050, 0.006, 0.006, (0, 0, 0.002))
    O._tour(L_, lt, [(0.006, 0.026), (0.012, 0.032), (0.007, 0.036), (0.013, 0.046), (0.008, 0.056), (0.001, 0.060)], 24)
    O._tube(R, bleu, [(-0.080, 0, 0.055), (-0.118, 0, 0.066), (-0.128, 0, 0.100), (-0.132, 0, 0.130), (-0.150, 0, 0.152)], [0.022, 0.014, 0.0085, 0.0075], 50, 16)
    O._anneau(R, lt, 0.0085, 0.006, 0.004, tuple(_BEC - V3((0.001, 0, 0.002))), rot=(0, -0.72, 0))
    O._tube(R, lt, [(0.086, 0, 0.110), (0.130, 0, 0.130), (0.146, 0, 0.096), (0.128, 0, 0.060), (0.092, 0, 0.052)], [0.010, 0.0075, 0.007], 40, 12)
    O._tube(R, lt, [(0.130, 0, 0.130), (0.120, 0, 0.150), (0.106, 0, 0.144), (0.110, 0, 0.134)], [0.005, 0.002], 16, 8)

    def sur(a, z):
        r = O._interp([(p[1], p[0]) for p in prof[2:-1]], z) + 0.0012
        return V3((r * math.cos(a), r * math.sin(a), z))
    blanc = mat('fleur_peinte', (1.0, 0.97, 0.9), 0.1, Coat_Weight=1.0, Emission_Color=(1, 0.9, 0.8), Emission_Strength=0.1)
    for a0 in (-PI / 2 + 0.18, PI / 2):
        for s in (-1, 1):
            O._tube(R, lt, [sur(a0, 0.040), sur(a0 + s * 0.35, 0.050), sur(a0 + s * 0.65, 0.072), sur(a0 + s * 0.55, 0.102), sur(a0 + s * 0.80, 0.116)], [0.0019, 0.0009], 40, 5)
            for da, z in ((0.28, 0.062), (0.72, 0.062), (0.48, 0.092), (0.38, 0.110), (0.80, 0.100)):
                o = boule(sur(a0 + s * da, z), 0.0085, R, lt, 10, (0.55, 0.25, 1.3))
                o.rotation_euler = (0, s * 0.9, a0 + s * da + PI / 2)
        for i in range(6):
            q = TAU * i / 6
            boule(sur(a0 + math.cos(q) * 0.12, 0.082 + math.sin(q) * 0.012), 0.0100, R, blanc, 12, (0.9, 0.5, 0.9))
        boule(sur(a0, 0.082) * 1.015, 0.0062, R, lt, 10)
    v, f = _fil_vapeur(1, 0.3)
    o = O._maille('ruban', v, f, _halo_m((0.72, 0.80, 1.0), 0.13, 'vapeur_mouton', 1.8), R, angle=80)
    o.visible_shadow = False
    _mouton(R)
    point(R, (-0.06, -0.14, 0.32), 0.10, (1.0, 0.75, 0.5), 0.02)
    point(R, (0.0, 0.10, 0.28), 0.30, (0.4, 0.6, 1.0), 0.02)
    return R


def theiere_nuage_action(R, n):
    e = enfants(R)
    S = e['mouton']
    taille = lambda u: doux(0.13, 0.26, u) * (1 - doux(0.80, 0.93, u))
    k3 = lambda u: min(1, max(0, (u - 0.24) / 0.54))
    saut = lambda u: abs(math.sin(PI * 3 * k3(u)))
    cle(S, 'location', _mouton_pos, n)
    cle(S, 'scale', lambda u: V3((1, 1, 1)) * max(0.001, taille(u)) * 1.05, n)
    cle(S, 'rotation_euler', lambda u: V3((0, 0.24 * math.cos(PI * ((k3(u) * 3) % 1)) * -1 * (0.24 < u < 0.78), 0)), n)
    for o in S.children_recursive:
        cle_cache(o, lambda u: 0.14 < u < 0.92, n)
    cle(e['laine'], 'scale', lambda u: V3((1 + 0.10 * (1 - saut(u)), 1, 1 - 0.10 * (1 - saut(u)) + 0.05 * saut(u))), n)
    for i in range(4):
        av = 1 if i < 2 else -1
        cle(e['patte%d' % i], 'rotation_euler', lambda u, av=av: V3((0, -av * 0.95 * saut(u), 0)), n)
    ruban = lambda u: bosse(0.08, 0.22, 0.28, 0.42, u) + bosse(0.72, 0.80, 0.90, 0.97, u)
    cle_forme(e['ruban'], lambda u: _fil_vapeur(min(1, 0.15 + ruban(u)), u)[0], n)
    cle_cache(e['ruban'], lambda u: ruban(u) > 0.04, n)
    L_ = e['couvercle_t']
    bout = lambda u: bosse(0.02, 0.10, 0.20, 0.28, u) + bosse(0.90, 0.93, 0.95, 0.99, u)
    cle(L_, 'location', lambda u: V3((0, 0, 0.139 + 0.026 * bout(u) * abs(math.sin(u * 70)))), n)
    cle(L_, 'rotation_euler', lambda u: V3((0, 0.22 * bout(u) * math.sin(u * 95), 0)), n)


# ================================================================ 29. l'escargot à la maison éclairée

def _escargot_corps(u_e, u):
    """Le pied qui s'étire (u_e) et le cou qui se dresse."""
    e = u_e
    ctrl = [(-0.150 + 0.004 * e, 0, 0.012), (-0.085, 0, 0.022), (-0.010, 0, 0.026), (0.055 + 0.012 * e, 0, 0.028), (0.095 + 0.030 * e, -0.004, 0.040),
            (0.116 + 0.038 * e, -0.010, 0.072), (0.126 + 0.042 * e, -0.016, 0.104), (0.134 + 0.044 * e, -0.020, 0.120)]
    pts = O._catmull([V3(p) for p in ctrl], 70)
    ray = [(0, 0.004), (0.08, 0.018), (0.25, 0.034), (0.45, 0.036), (0.62, 0.031), (0.76, 0.024), (0.90, 0.026), (0.97, 0.022), (1.0, 0.008)]
    reps = O._reperes(pts)
    v, f = [], []
    Q = 28
    for i, (c, (t, a, b)) in enumerate(zip(pts, reps)):
        s = i / 69
        cote = V3((0, 1, 0))
        haut = t.cross(cote).normalized()
        if haut.z < 0 and abs(haut.z) > abs(haut.x) or haut.x > 0:
            haut = -haut
        r = O._interp(ray, s)
        plat = 1.35 if s < 0.6 else 1.35 - 0.35 * doux(0.6, 0.85, s)
        for j in range(Q):
            q = TAU * j / Q
            z = math.sin(q)
            ride = 1 + 0.035 * math.sin(i * 2.1 + e * 3) * (s < 0.75) + 0.025 * math.sin(j * 5 + i)
            p = c + cote * (r * plat * math.cos(q) * ride) + haut * (r * z * (1.0 if z > 0 else 0.55) * ride)
            p.z = max(p.z, 0.004)
            v.append(p)
    for i in range(69):
        for j in range(Q):
            x, y = i * Q + j, i * Q + (j + 1) % Q
            f.append((x, y, y + Q, x + Q))
    f.append(tuple(range(Q))[::-1])
    f.append(tuple(range(69 * Q, 70 * Q)))
    return v, f


def _fenetre(parent, nom, pos, r, cadre, vitre, normale=(0, -1, 0)):
    F = vide(parent, nom, pos)
    F.rotation_euler = V3(normale).to_track_quat('-Y', 'Z').to_euler()
    v, f = _sphere_data(r, 24, 12, (1, 0.25, 1.1))
    O._maille('vitre', v, f, vitre, F, angle=80)
    O._tube(F, cadre, [(r * 1.08 * math.cos(a), -r * 0.16, r * 1.18 * math.sin(a)) for a in [TAU * i / 16 for i in range(17)]], r * 0.17, 48, 8)
    for a, b in (((-r, 0), (r, 0)), ((0, -r * 1.1), (0, r * 1.1))):
        O._tube(F, cadre, [(a[0], -r * 0.30, a[1]), (b[0], -r * 0.30, b[1])], r * 0.08, 2, 6)
    O._boite(F, cadre, (r * 2.5, r * 0.6, r * 0.22), (0, -r * 0.2, -r * 1.28), r * 0.06)
    return F


info('escargot-maison', 'Un escargot qui ne rentre jamais tard : sa maison reste allumée.', 'inventions',
     'petit glissement, porte qui grince, clochette', 'fenêtres chaudes, fumée de cheminée', 'serre, la table de rempotage', moment=0.52, az=-6, el=9)


def escargot_maison(graine=59):
    R = O._racine('escargot_maison')
    lt = vieux_laiton()
    chair = mat('chair_escargot', (0.66, 0.43, 0.22), 0.22, Coat_Weight=0.8, Coat_Roughness=0.08, Subsurface_Weight=0.6, Subsurface_Scale=0.015,
                Emission_Color=(0.6, 0.35, 0.15), Emission_Strength=0.05)
    taches(chair, [(0.36, (0.45, 0.24, 0.10)), (0.62, (0.74, 0.52, 0.28))], 90.0, 0.0022, 0.7)
    v, f = _escargot_corps(0, 0)
    O._maille('pied', v, f, chair, R, angle=70)
    # la tête : yeux sur tiges, sourire
    T = vide(R, 'tete_es', (0.134, -0.020, 0.118))
    boule((0.004, 0, 0.002), 0.027, T, chair, 28, (1.05, 0.95, 0.95))
    trait = mat('trait_es', (0.10, 0.035, 0.012), 0.5)
    O._tube(T, trait, [(0.018, -0.0245, -0.008), (0.026, -0.019, -0.012), (0.030, -0.010, -0.009)], [0.0006, 0.0016, 0.0006], 14, 6)
    for s in (-1, 1):
        A = vide(T, 'corne%d' % (s + 1), (0.006, s * 0.012, 0.018))
        O._tube(A, chair, [(0, 0, 0), (0.004 * s, s * 0.008, 0.026), (0.010 * s + 0.004, s * 0.014, 0.052)], [0.0062, 0.0035], 16, 10)
        E = vide(A, 'oeil_es%d' % (s + 1), (0.010 * s + 0.004, s * 0.014, 0.060))
        boule((0, 0, 0), 0.0115, E, mat('blanc_es', (0.92, 0.88, 0.78), 0.12, Emission_Color=(0.9, 0.8, 0.6), Emission_Strength=0.18), 20)
        boule((0.003, -0.0090, 0), 0.0062, E, mat('noir', (0.005, 0.005, 0.005), 0.05), 16, (1, 0.6, 1))
        boule((0.001, -0.0128, 0.0025), 0.0018, E, lumiere('eclat', (1, 1, 1), 6), 8)
        boule(( 0.014, s * 0.021, -0.006), 0.0072, T, mat('joue_es', (0.75, 0.22, 0.14), 0.4), 12, (1, 0.5, 0.75))
    # la coquille-maison
    H = vide(R, 'maison_es', (-0.040, 0, 0.040))
    nac = mat('coquille_es', col=True, rugo=0.18, Metallic=0.45, Coat_Weight=1.0, Thin_Film_Thickness=430.0, Emission_Strength=0.05)
    NT, NQ = 200, 30
    v, col = [], []
    for i in range(NT):
        s = i / (NT - 1)
        th = -4.4 * PI + 4.4 * PI * s - 0.55
        rr = 0.078 * math.exp(0.16 * (th + 0.55))
        c = V3((rr * 0.92 * math.cos(th), 0, 0.083 + rr * 0.92 * math.sin(th)))
        rad = V3((math.cos(th), 0, math.sin(th)))
        a = rr * 0.52 * (1 + 0.03 * math.sin(th * 20))
        for j in range(NQ):
            q = TAU * j / NQ
            v.append(c + rad * a * math.cos(q) + V3((0, a * 1.05 * math.sin(q), 0)))
            raie = doux(0.25, 0.8, math.sin(th * 10 + math.sin(q * 3)))
            h = th * 1.4 + q * 2
            base = V3((0.66 + 0.10 * math.sin(h), 0.56 + 0.08 * math.sin(h + 2.1), 0.52 + 0.12 * math.sin(h + 4.2)))
            col.append(tuple(base.lerp(V3((0.42, 0.15, 0.05)), raie * 0.75)))
    f = [(i * NQ + j, i * NQ + (j + 1) % NQ, (i + 1) * NQ + (j + 1) % NQ, (i + 1) * NQ + j) for i in range(NT - 1) for j in range(NQ)]
    O._maille('spire', v, f, nac, H, col=col, angle=70, recalc=False)
    fil = []
    for i in range(NT):
        s = i / (NT - 1)
        th = -4.4 * PI + 4.4 * PI * s - 0.55
        rr = 0.078 * math.exp(0.16 * (th + 0.55))
        fil.append(V3((rr * 0.44 * math.cos(th), -rr * 0.46, 0.083 + rr * 0.44 * math.sin(th))))
    v, f = [], []
    O._tube_data(v, f, fil, [0.0008, 0.0030], 6)
    O._maille('filet', v, f, lt, H)
    vitre = mat('vitre_es', (0.9, 0.5, 0.1), 0.1, Emission_Color=(1.0, 0.33, 0.01), Emission_Strength=1.0)
    valeur(vitre, 'force', 1.0, 'Emission Strength')
    vitre2 = mat('vitre_es2', (0.9, 0.5, 0.1), 0.1, Emission_Color=(1.0, 0.40, 0.02), Emission_Strength=1.0)
    valeur(vitre2, 'force', 1.0, 'Emission Strength')
    bo = M.bois('acajou', 'z')
    _fenetre(H, 'fen0', (-0.052, -0.052, 0.078), 0.017, lt, vitre)
    _fenetre(H, 'fen1', (0.000, -0.046, 0.132), 0.011, lt, vitre2)
    # la porte au bas de la coquille
    D = vide(H, 'porte_es', (0.040, -0.052, 0.040))
    profil = [(-0.019, -0.026), (0.019, -0.026), (0.019, 0.010)] + [(0.019 * math.cos(a), 0.010 + 0.019 * math.sin(a)) for a in [PI * i / 10 for i in range(1, 10)]] + [(-0.019, 0.010)]
    n_ = len(profil)
    v = [V3((x, -0.004, z)) for x, z in profil] + [V3((x, 0.004, z)) for x, z in profil]
    f = [tuple(range(n_)), tuple(range(n_, 2 * n_))[::-1]] + [(i, i + n_, (i + 1) % n_ + n_, (i + 1) % n_) for i in range(n_)]
    P = vide(D, 'battant', (-0.019, -0.006, 0))
    O._maille('panneau', [p + V3((0.019, 0, 0)) for p in v], f, bo, P, angle=30)
    for x in (0.010, 0.019, 0.028):
        O._boite(P, mat('rainure', (0.04, 0.015, 0.006), 0.6), (0.0012, 0.002, 0.040), (x, -0.005, -0.004), 0.0003)
    boule((0.031, -0.007, -0.002), 0.0030, P, laiton(), 10)
    v, f = [], []
    O._tube_data(v, f, [V3((x * 1.14, -0.006, z * 1.06)) for x, z in profil] + [V3((profil[0][0] * 1.14, -0.006, profil[0][1] * 1.06))], 0.0038, 8, False)
    O._maille('chambranle', v, f, lt, D)
    O._boite(D, mat('dedans_es', (0.05, 0.02, 0.0), 0.8, Emission_Color=(1.0, 0.50, 0.08), Emission_Strength=1.6), (0.034, 0.002, 0.048), (0, 0.001, -0.002), 0.001)
    O._boite(D, lt, (0.050, 0.020, 0.007), (0, -0.006, -0.031), 0.002)
    # toit de tuiles et cheminée
    Ty = vide(H, 'toit', (-0.008, -0.008, 0.158))
    tuile = mat('tuile', (0.28, 0.14, 0.18), 0.3, Coat_Weight=0.5, Metallic=0.3)
    mur = mat('mur_es', (0.40, 0.25, 0.12), 0.75)
    O._boite(Ty, mur, (0.072, 0.056, 0.050), (0, 0, 0.012), 0.003)
    _fenetre(Ty, 'fen2', (-0.004, -0.030, 0.018), 0.0115, lt, vitre)
    v, f = [V3((-0.044, -0.034, 0.036)), V3((0.044, -0.034, 0.036)), V3((0.044, 0.034, 0.036)), V3((-0.044, 0.034, 0.036)), V3((0, -0.030, 0.082)), V3((0, 0.030, 0.082))], \
        [(0, 1, 4), (3, 5, 2), (0, 4, 5, 3), (1, 2, 5, 4)]
    O._maille('pignon', v, f, mur, Ty, lisse=False)
    for s in (-1, 1):
        for i in range(6):
            for j in range(8):
                k = i / 5.5
                x = s * (0.050 * (1 - k))
                z = 0.032 + 0.054 * k
                y = -0.034 + 0.0096 * j + (0.0048 if i % 2 else 0)
                o = boule((x, y, z + 0.002), 0.0085, Ty, tuile, 10, (0.95, 0.70, 0.30))
                o.rotation_euler = (0, s * 0.82, 0)
    O._tube(Ty, lt, [(0, -0.040, 0.089), (0, 0.040, 0.089)], 0.0035, 2, 8)
    brique = mat('brique', (0.32, 0.08, 0.035), 0.8)
    O._boite(Ty, brique, (0.018, 0.018, 0.050), (-0.027, 0.008, 0.070), 0.002)
    O._boite(Ty, lt, (0.023, 0.023, 0.006), (-0.027, 0.008, 0.096), 0.001)
    # lierre et fleurs
    vert = mat('lierre', (0.07, 0.19, 0.02), 0.4, Emission_Color=(0.07, 0.19, 0.02), Emission_Strength=0.12)
    rose = mat('fleurette', (1.0, 0.75, 0.75), 0.4, Emission_Color=(1.0, 0.6, 0.65), Emission_Strength=0.25)
    g = random.Random(graine)
    lierre = [(0.066, -0.056, 0.018), (0.070, -0.055, 0.060), (0.046, -0.056, 0.092), (0.028, -0.052, 0.112), (0.030, -0.040, 0.150)]
    pl = O._catmull([V3(p) for p in lierre], 40)
    v, f = [], []
    O._tube_data(v, f, pl, 0.0016, 5)
    O._maille('tige_l', v, f, vert, H)
    for i, p in enumerate(pl):
        o = boule(p + V3((g.uniform(-.008, .008), -0.003, g.uniform(-.006, .006))), 0.0075, H, vert, 10, (0.8, 0.22, 1.1))
        o.rotation_euler = (0, g.uniform(-1.2, 1.2), 0)
        if i % 6 == 2:
            c = p + V3((g.uniform(-.006, .006), -0.007, 0))
            for k in range(5):
                boule(c + V3((0.0048 * math.cos(TAU * k / 5), 0, 0.0048 * math.sin(TAU * k / 5))), 0.0036, H, rose, 8, (1, 0.5, 1))
            boule(c + V3((0, -0.002, 0)), 0.0026, H, lumiere('coeur_fl', (1.0, 0.6, 0.05), 1.5), 8)
    for i in range(7):
        v, f = _sphere_data(1.0, 14, 10)
        o = O._maille('fumee%d' % i, v, f, _halo_m((0.60, 0.68, 0.95), 0.07, 'fumee_es', 2.2), R, angle=80)
        o.visible_shadow = False
    point(H, (0.040, -0.075, 0.045), 0.05, (1.0, 0.55, 0.12), 0.01)
    point(H, (-0.052, -0.085, 0.078), 0.03, (1.0, 0.55, 0.12), 0.01)
    point(R, (0.16, -0.10, 0.22), 0.10, (1.0, 0.75, 0.5), 0.02)
    return R


def escargot_maison_action(R, n):
    e = enfants(R)
    etire = lambda u: 0.75 - 0.75 * math.cos(TAU * u * 2)
    cle_forme(e['pied'], lambda u: _escargot_corps(etire(u), u)[0], n)
    regarde = lambda u: bosse(0.40, 0.50, 0.70, 0.80, u)
    T = e['tete_es']
    cle(T, 'location', lambda u: V3((0.134 + 0.044 * etire(u), -0.020, 0.118 + 0.002 * etire(u))), n)
    cle(T, 'rotation_euler', lambda u: V3((0, 0.12 * math.sin(TAU * u * 2), -1.05 * regarde(u))), n)
    for s in (-1, 1):
        A = e['corne%d' % (s + 1)]
        rentre = lambda u, s=s: bosse(0.18, 0.23, 0.26, 0.34, u - (0.03 if s > 0 else 0))
        cle(A, 'scale', lambda u, rentre=rentre: V3((1, 1, 1 - 0.65 * rentre(u))), n)
        cle(A, 'rotation_euler', lambda u, s=s: V3((s * 0.20 * math.sin(TAU * u * 2 + s), 0.22 * math.sin(TAU * u * 3 + s * 2), 0)), n)
        cle(e['oeil_es%d' % (s + 1)], 'scale', lambda u: V3((1, 1, 0.10 if 0.62 <= u < 0.66 else 1)), n)
    H = e['maison_es']
    cle(H, 'location', lambda u: V3((-0.040 + 0.014 * etire((u - 0.12) % 1), 0, 0.040 + 0.005 * abs(math.sin(TAU * u * 2)))), n)
    cle(H, 'rotation_euler', lambda u: V3((0, 0.075 * math.sin(TAU * u * 2 - 0.8), 0)), n)
    cle(e['battant'], 'rotation_euler', lambda u: V3((0, 0, -1.7 * bosse(0.42, 0.52, 0.70, 0.80, u))), n)
    cle_val(bpy.data.materials['vitre_es'], 'force', lambda u: 0.06 if (0.10 < u < 0.22) else 1.0 + 0.2 * math.sin(TAU * u * 7), n)
    cle_val(bpy.data.materials['vitre_es2'], 'force', lambda u: 0.06 if (0.16 < u < 0.34) else 1.0 + 0.2 * math.sin(TAU * u * 5), n)
    for i in range(7):
        o = e['fumee%d' % i]
        age = lambda u, i=i: (u * 2 + i / 7) % 1
        cle(o, 'location', lambda u, age=age: V3((-0.080 - 0.075 * age(u) + 0.012 * math.sin(age(u) * 9), 0, 0.300 + 0.075 * age(u))), n)
        cle(o, 'scale', lambda u, age=age: V3((1, 1, 1)) * (0.006 + 0.022 * age(u)) * (1 - doux(0.75, 1.0, age(u)) * 0.8), n)


# ================================================================ 30. la géode au cœur battant

def _coque_geode(R, s, roche, cristal_m, bord):
    """Demi-géode : écorce brute dehors, coupe cernée d'or, cavité hérissée de cristaux (face vers -Y)."""
    H = vide(R, 'demi%d' % (s + 1))

    def contour(a):      # a : de bas en haut, côté s
        t = -PI / 2 + PI * a
        r = 0.135 * (1 + 0.10 * noise.noise((a * 5, s, 0)) + 0.05 * noise.noise((a * 14, s, 2)))
        return V3((s * (0.012 + r * 0.86 * math.cos(t)), 0, r * math.sin(t) * (1.0 + 0.10 * math.cos(t))))
    NA, NB = 40, 16

    def dehors(a, b):
        c = contour(a)
        prof = math.sin(b * PI / 2)
        p = c.lerp(V3((s * 0.012, 0, 0)), 1 - math.cos(b * PI / 2))
        p.y = 0.085 * prof * math.sin(PI * min(0.98, a * 0.96 + 0.02)) ** 0.5
        d = 1 + 0.10 * noise.noise(p * 40) + 0.05 * noise.noise(p * 110)
        return V3((s * 0.012 + (p.x - s * 0.012) * d, p.y * d, p.z * d)) if b > 0.02 else c
    v, f = grille(NA, NB, dehors)
    O._maille('ecorce', v, f, roche, H, lisse=False, recalc=False)

    def dedans(a, b):
        c = contour(a)
        k = 0.86 * math.cos(b * PI / 2) + 0.0
        p = V3((s * 0.012, 0, 0)).lerp(c, k)
        p.y = 0.060 * math.sin(b * PI / 2) * math.sin(PI * min(0.98, a * 0.96 + 0.02)) ** 0.5
        return p
    v, f = grille(NA, NB, dedans)
    O._maille('cavite', v, f, mat('fond_geode', (0.16, 0.004, 0.05), 0.25, Emission_Color=(0.5, 0.0, 0.10), Emission_Strength=0.06), H, recalc=False)
    v, f = grille(NA, 3, lambda a, b: contour(a).lerp(V3((s * 0.012, 0, 0)).lerp(contour(a), 0.86), b))
    O._maille('tranche', v, f, mat('agate', (0.75, 0.55, 0.50), 0.12, Coat_Weight=1.0), H, recalc=False)
    O._tube(H, bord, [contour(i / 40) + V3((0, -0.001, 0)) for i in range(41)], 0.0030, 80, 6)
    g = random.Random(7 + s)
    for i in range(150):
        a, b = g.uniform(0.01, 0.99), g.choice((g.uniform(0.0, 0.35), g.uniform(0.2, 0.9)))
        base = dedans(a, b)
        cible = V3((s * 0.040, -0.075, 0.0))
        d = (cible - base).normalized()
        L = g.uniform(0.012, 0.030) * (1.0 - 0.3 * b)
        o = _pointe(H, cristal_m[g.randrange(len(cristal_m))], L, L * 0.30, 'cr')
        o.location = base
        o.rotation_euler = (d + V3((g.uniform(-.35, .35), g.uniform(-.2, .2), g.uniform(-.35, .35)))).to_track_quat('Z', 'Y').to_euler()
    return H


def _pointe(parent, m, L, r, nom):
    v = [V3((r * math.cos(TAU * j / 6), r * math.sin(TAU * j / 6), z)) for z in (-r, L * 0.65) for j in range(6)] + [V3((0, 0, L))]
    f = [(j, (j + 1) % 6, 6 + (j + 1) % 6, 6 + j) for j in range(6)] + [(6 + j, 6 + (j + 1) % 6, 12) for j in range(6)]
    return O._maille(nom, v, f, m, parent, lisse=False)


def _coeur_gemme(parent, m, ech, ep, nom):
    """Cœur taillé à facettes."""
    N = 22
    cont = []
    for i in range(N):
        t = TAU * i / N
        x = 16 * math.sin(t) ** 3
        z = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        cont.append(V3((x / 16 * ech, 0, (z + 2.5) / 16 * ech)))
    v, f = [], []
    for k, dy in ((1.0, 0.0), (0.80, 0.62), (0.46, 0.94)):
        for s in ((-1, 1) if dy else (1,)):
            v += [p * k + V3((0, s * ep * dy, 0)) for p in cont]
    # 0 : bord, 1 : avant k=.8, 2 : arrière k=.8, 3 : avant k=.46, 4 : arrière k=.46
    av, ar = len(v), len(v) + 1
    v += [V3((0, -ep, 0.05 * ech)), V3((0, ep, 0.05 * ech))]
    for i in range(N):
        j = (i + 1) % N
        f += [(i, j, N + j), (i, N + j, N + i), (i, 2 * N + i, 2 * N + j), (i, 2 * N + j, j),
              (N + i, N + j, 3 * N + j, 3 * N + i), (2 * N + j, 2 * N + i, 4 * N + i, 4 * N + j), (3 * N + i, 3 * N + j, av), (4 * N + j, 4 * N + i, ar)]
    return O._maille(nom, v, f, m, parent, lisse=False)


info('pierre-qui-bat', 'Une pierre qui bat. Approche-toi : elle s’emballe.', 'minéraux', 'boum-boum grave, de plus en plus vite',
     'pulsations rouges, éclats', 'salle des curiosités, vitrines bombées', moment=0.62, az=0, el=8)


def pierre_qui_bat(graine=61):
    R = O._racine('pierre_qui_bat')
    z = socle(R, 0.110, 0.042)
    lt = vieux_laiton()
    for i in range(3):
        a = TAU * i / 3 - PI / 2
        d = V3((math.cos(a), math.sin(a), 0))
        O._tube(R, lt, [d * 0.096 + V3((0, 0, 0.034)), d * 0.118 + V3((0, 0, 0.018)), d * 0.130 + V3((0, 0, 0.004)), d * 0.144 + V3((0, 0, 0.014))], [0.010, 0.006, 0.004], 20, 8)
        boule(d * 0.101 + V3((0, 0, 0.026)), 0.012, R, nacre_m(), 12, (1, 1, 1.2))
    roche = mat('roche_geode', (0.12, 0.085, 0.065), 0.75)
    taches(roche, [(0.34, (0.030, 0.022, 0.018)), (0.52, (0.13, 0.09, 0.062)), (0.70, (0.36, 0.28, 0.20))], 34.0, 0.005, 1.0)
    crist = []
    for i, (c, em) in enumerate((((0.92, 0.50, 0.66), 0.04), ((0.70, 0.10, 0.34), 0.10), ((0.32, 0.03, 0.30), 0.09))):
        m = mat('cr_geode%d' % i, c, 0.04, Transmission_Weight=0.85, IOR=1.55, Emission_Color=c, Emission_Strength=em)
        valeur(m, 'force', em, 'Emission Strength')
        crist.append(m)
    for s in (-1, 1):
        H = _coque_geode(R, s, roche, crist, laiton())
        H.location = (s * 0.004, 0, z + 0.138)
    C = vide(R, 'coeur_v', (0, -0.062, z + 0.150))
    rubis = mat('rubis', (0.50, 0.001, 0.004), 0.012, Transmission_Weight=0.85, IOR=1.76, Coat_Weight=1.0, Emission_Color=(0.7, 0.0, 0.004), Emission_Strength=0.08)
    valeur(rubis, 'force', 0.3, 'Emission Strength')
    _coeur_gemme(C, rubis, 0.058, 0.028, 'gemme')
    feu = mat('veines_coeur', (1.0, 0.1, 0.02), 0.3, Emission_Color=(1.0, 0.10, 0.015), Emission_Strength=2.0)
    valeur(feu, 'force', 2.0, 'Emission Strength')
    g = random.Random(graine)
    v, f = [], []
    for k in range(7):
        a = TAU * k / 7 + 0.4
        p = V3((0, 0, -0.004))
        pts = [p]
        for i in range(4):
            p = p + V3((math.cos(a) * 0.010 + g.uniform(-.005, .005), g.uniform(-.004, .004), math.sin(a) * 0.010 + g.uniform(-.005, .005)))
            pts.append(p)
        O._tube_data(v, f, pts, [0.0022, 0.0004], 5)
    O._maille('veines', v, f, feu, C)
    O._maille('onde', *_onde_geo(), _halo_m((1.0, 0.03, 0.08), 0.5, 'onde_rouge', 1.4), R).visible_shadow = False
    for i in range(30):
        hors(lueur(R, 0.0017, (1.0, 0.08, 0.10), 3.0, 3.6, 0.7, 'goutte_l%02d' % i))
    l = point(R, (0, -0.075, z + 0.15), 0.1, (1.0, 0.06, 0.05), 0.02)
    l.name = 'lum_c'
    point(R, (-0.12, -0.14, z + 0.28), 0.15, (1.0, 0.78, 0.55), 0.02)
    R['z'] = z
    return R


def _onde_geo():
    v, f = [], []
    pts = []
    for i in range(49):
        t = TAU * i / 48
        x = 16 * math.sin(t) ** 3
        z = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        pts.append(V3((x / 16 * 0.058, 0, (z + 2.5) / 16 * 0.058)))
    O._tube_data(v, f, pts, 0.006, 10, False)
    return v, f


def pierre_qui_bat_action(R, n):
    z = R['z']
    e = enfants(R)
    temps = [0.06, 0.28, 0.47, 0.62, 0.73, 0.82]

    def bat(u):
        v = 0.0
        for t in temps:
            v += math.exp(-((u - t) / 0.026) ** 2) + 0.6 * math.exp(-((u - t - 0.060) / 0.022) ** 2)
        return min(1.0, v)
    emballe = lambda u: bosse(0.30, 0.74, 0.88, 0.98, u)
    C = e['coeur_v']
    cle(C, 'scale', lambda u: V3((1, 1, 1)) * (0.90 + 0.28 * bat(u)), n)
    cle(C, 'location', lambda u: V3((0, -0.062 - 0.020 * emballe(u), z + 0.150 + 0.006 * math.sin(TAU * u * 2))), n)
    cle(C, 'rotation_euler', lambda u: V3((0, 0, 0.20 * math.sin(TAU * u))), n)
    for s in (-1, 1):
        H = e['demi%d' % (s + 1)]
        ouvre = lambda u: bosse(0.20, 0.66, 0.84, 0.98, u)
        cle(H, 'location', lambda u, s=s: V3((s * (0.004 + 0.018 * ouvre(u) + 0.006 * bat(u)), 0, z + 0.138)), n)
        cle(H, 'rotation_euler', lambda u, s=s: V3((0, s * 0.16 * ouvre(u), -s * 0.22 * ouvre(u))), n)
    cle_val(bpy.data.materials['rubis'], 'force', lambda u: 0.02 + 0.34 * bat(u), n)
    cle_val(bpy.data.materials['veines_coeur'], 'force', lambda u: 0.25 + 1.8 * bat(u), n)
    for i, em in enumerate((0.04, 0.10, 0.09)):
        cle_val(bpy.data.materials['cr_geode%d' % i], 'force', lambda u, em=em: em * (0.4 + 1.9 * bat(u - 0.015 * (i + 1))), n)
    cle(e['lum_c'].data, 'energy', lambda u: 0.01 + 0.25 * bat(u), n)

    def age(u):
        prec = [t for t in temps if t <= u]
        return (u - prec[-1]) / 0.13 if prec else 2.0
    o = e['onde']
    cle(o, 'location', lambda u: V3((0, -0.075, z + 0.150)), n)
    cle(o, 'scale', lambda u: V3((1, 1, 1)) * (1.15 + 1.1 * min(1, age(u))), n)
    cle_cache(o, lambda u: age(u) < 1.0, n)
    cle_val(o.data.materials[0], 'force', lambda u: 0.6 * max(0, 1 - age(u)), n)
    g = random.Random(5)
    for i in range(30):
        p = e['goutte_l%02d' % i]
        a, d, ph = g.uniform(0, TAU), g.uniform(0.07, 0.16), g.random()
        cle(p, 'location', lambda u, a=a, d=d, ph=ph: V3((d * math.cos(a) * (0.6 + 0.6 * ((u + ph) % 1)), -0.08, z + 0.15 + d * math.sin(a) * (0.6 + 0.6 * ((u + ph) % 1)))), n)
        cle(p, 'scale', lambda u, ph=ph: V3((1, 1, 1)) * (0.15 + emballe(u) * math.sin(PI * ((u + ph) % 1))), n)


# ================================================================ 31. le gramophone à pétales

def _fleur_geo(ouv, u):
    """Le pavillon : un calice à cinq grands pétales fondus, au bord ondulé ; axe = +Z local."""
    NQ, NT = 100, 30
    v, col = [], []
    for i in range(NT):
        s = i / (NT - 1)
        for j in range(NQ):
            q = TAU * j / NQ
            lobe = abs(math.cos(q * 2.5)) ** 0.45
            fente = doux(0.45, 1.0, s)
            r = 0.010 + (0.020 * s + 0.105 * s ** 2.6 * (0.25 + 0.75 * ouv)) * (1 - fente * 0.22 * (1 - lobe))
            z = 0.115 * s - 0.040 * ouv * s ** 5 * lobe + 0.007 * fente * math.sin(q * 25 + u * TAU * 2) * s ** 2
            tw = (1 - ouv) * 1.6 * s
            v.append(V3((r * math.cos(q + tw), r * math.sin(q + tw), z)))
            veine = math.exp(-((((q * 25 / TAU + 0.3 * math.sin(s * 9)) % 1) - 0.5) / 0.10) ** 2) * doux(0.1, 0.5, s)
            nerf = math.exp(-((1 - lobe) / 0.05) ** 2)
            base = V3((0.30, 0.002, 0.04)).lerp(V3((0.80, 0.055, 0.15)), doux(0.15, 0.75, s))
            base = base.lerp(V3((0.95, 0.35, 0.38)), doux(0.85, 1.0, s) * 0.8)
            base = base.lerp(V3((0.28, 0.0, 0.05)), veine * 0.75 + nerf * 0.5)
            col.append(tuple(base))
    f = [(i * NQ + j, i * NQ + (j + 1) % NQ, (i + 1) * NQ + (j + 1) % NQ, (i + 1) * NQ + j) for i in range(NT - 1) for j in range(NQ)]
    return v, f, col


info('gramophone-petales', 'Un gramophone en fleur : il joue, et ses pétales s’en vont danser.', 'inventions',
     'manivelle, valse grêle, un hoquet', 'pétales et perles de musique', 'alcôve, l’étagère', moment=0.42, az=0, el=11)


def gramophone_petales(graine=67):
    R = O._racine('gramophone_petales')
    lt = vieux_laiton()
    bois = mat('ronce', (0.16, 0.05, 0.018), 0.22, Coat_Weight=0.8)
    taches(bois, [(0.36, (0.050, 0.014, 0.006)), (0.62, (0.28, 0.095, 0.032))], 30.0)
    O._boite(R, bois, (0.190, 0.150, 0.075), (0, 0, 0.056), 0.008, 3)
    for h, w in ((0.018, 0.206), (0.094, 0.204)):
        O._boite(R, bois, (w, w - 0.040, 0.013), (0, 0, h), 0.004, 2)
    for x in (-0.088, 0.088):
        for y in (-0.068, 0.068):
            O._tour(R, lt, [(0.006, 0), (0.014, 0.004), (0.008, 0.012), (0.001, 0.013)], 16, (x, y, 0))
            O._tube(R, lt, [(x * 1.04, y * 1.05, 0.022), (x * 1.04, y * 1.05, 0.092)], 0.0055, 2, 8)
    for s in (-1, 1):       # rinceaux de façade
        O._tube(R, lt, [(0, -0.077, 0.040), (s * 0.030, -0.078, 0.048), (s * 0.058, -0.078, 0.066), (s * 0.044, -0.078, 0.076), (s * 0.034, -0.078, 0.066)], [0.0035, 0.0028, 0.001], 30, 6)
    boule((0, -0.078, 0.056), 0.012, R, nacre_m(), 16, (1, 0.35, 1.2))
    D = vide(R, 'disque', (-0.022, -0.004, 0.108))
    noir = mat('vinyle', (0.006, 0.005, 0.008), 0.12, Coat_Weight=1.0)
    O._tour(D, noir, [(0.001, 0), (0.070, 0), (0.070, 0.004), (0.001, 0.0045)], 72)
    for r in (0.030, 0.040, 0.050, 0.060):
        O._anneau(D, mat('sillon', (0.05, 0.045, 0.07), 0.08, Metallic=0.8), r, 0.0008, 0.0016, (0, 0, 0.0046))
    O._tour(D, mat('etiquette_d', (0.85, 0.55, 0.15), 0.3, Metallic=0.5), [(0.001, 0.0046), (0.022, 0.0046), (0.001, 0.0062)], 32)
    O._maille('repere', [V3((0.004, 0.004, 0.0066)), V3((0.019, 0.002, 0.0056)), V3((0.015, 0.012, 0.0056))], [(0, 1, 2)], mat('repere_m', (0.8, 0.1, 0.15), 0.3), D)
    O._tube(R, laiton(), [(-0.022, -0.004, 0.108), (-0.022, -0.004, 0.124)], 0.003, 2, 8)
    # le col : du coffre au calice
    O._tube(R, lt, [(0.072, 0.040, 0.098), (0.076, 0.040, 0.150), (0.076, 0.035, 0.190), (0.066, 0.025, 0.222), (0.045, 0.010, 0.232)], [0.016, 0.012, 0.010], 50, 14)
    for p, ray in (((0.073, 0.040, 0.104), 0.017), ((0.076, 0.040, 0.152), 0.013)):
        O._anneau(R, laiton(), ray, 0.008, 0.005, p)
    axe = V3((-0.72, -0.64, 0.27)).normalized()
    F = vide(R, 'fleur_g', (0.046, 0.010, 0.232))
    F.rotation_euler = axe.to_track_quat('Z', 'Y').to_euler()
    F['rot'] = list(F.rotation_euler)
    fm = mat('petale_g', col=True, rugo=0.34, Subsurface_Weight=0.4, Subsurface_Scale=0.012, Coat_Weight=0.2, Emission_Strength=0.035)
    v, f, col = _fleur_geo(1, 0)
    O._maille('calice', v, f, fm, F, col=col, angle=70, recalc=False)
    or_ = mat('pistil', (1.0, 0.65, 0.05), 0.35, Emission_Color=(1.0, 0.55, 0.0), Emission_Strength=0.7)
    O._tube(F, or_, [(0, 0, 0.01), (0.004, 0.002, 0.080), (0.010, 0.006, 0.142)], [0.0045, 0.0025], 20, 8)
    g = random.Random(graine)
    for i in range(14):
        a = TAU * i / 14
        bout = V3((0.010 + 0.024 * math.cos(a), 0.006 + 0.024 * math.sin(a), g.uniform(0.118, 0.142)))
        O._tube(F, or_, [(0.002, 0.001, 0.05), (bout + V3((0, 0, 0.05))) / 2, bout], 0.0011, 10, 4)
        boule(bout, 0.0036, F, or_, 8, (1, 1, 1.5))
    for i in range(5):       # sépales
        a = TAU * i / 5 + 0.3
        O._tube(F, mat('sepale', (0.10, 0.22, 0.03), 0.4), [(0.010 * math.cos(a), 0.010 * math.sin(a), -0.004), (0.024 * math.cos(a), 0.024 * math.sin(a), 0.026), (0.040 * math.cos(a), 0.040 * math.sin(a), 0.052)],
                [0.007, 0.005, 0.0004], 16, 6, aplati=0.35)
    # manivelle
    O._tube(R, lt, [(0.095, -0.01, 0.056), (0.122, -0.01, 0.056)], 0.006, 2, 10)
    M_ = vide(R, 'manivelle', (0.122, -0.01, 0.056))
    O._tube(M_, lt, [(0, 0, 0), (0.002, 0, 0.022), (0.004, 0, 0.042)], 0.0042, 8, 8)
    O._tube(M_, M.bois('acajou', 'x'), [(0.004, 0, 0.042), (0.016, 0, 0.042), (0.034, 0, 0.042)], [0.005, 0.008, 0.005], 8, 10)
    boule((0, 0, 0), 0.010, M_, lt, 16)
    rose = mat('petale_vol_g', (1.0, 0.28, 0.44), 0.4, Emission_Color=(1.0, 0.16, 0.34), Emission_Strength=0.4)
    for i in range(16):
        v, f = grille(8, 7, lambda a, b: V3(((2 * b - 1) * 0.013 * math.sin(PI * min(0.96, a * 0.85 + 0.08)), 0.006 * math.sin(PI * a) + 0.004 * (2 * b - 1) ** 2, (a - 0.5) * 0.034)))
        O._maille('vole%02d' % i, v, f, rose, R, recalc=False)
    for i in range(7):       # des notes : perles d'or à hampe
        N_ = vide(R, 'note%d' % i)
        c = lumiere('note_or', (1.0, 0.55, 0.05), 2.2)
        o = boule((0, 0, 0), 0.0075, N_, c, 14, (1.25, 0.7, 0.9))
        O._tube(N_, c, [(0.008, 0, 0.001), (0.008, 0, 0.032)], 0.0012, 2, 6)
        O._tube(N_, c, [(0.008, 0, 0.032), (0.017, 0, 0.026), (0.018, 0, 0.016)], [0.0022, 0.0004], 10, 6)
    point(R, (-0.10, -0.13, 0.30), 0.10, (1.0, 0.70, 0.55), 0.02)
    point(R, (0.10, 0.09, 0.28), 0.35, (0.4, 0.6, 1.0), 0.02)
    return R


def gramophone_petales_action(R, n):
    e = enfants(R)
    hoquet = lambda u: bosse(0.60, 0.70, 0.72, 0.76, u)
    ouv = lambda u: 1 - hoquet(u)
    cle_forme(e['calice'], lambda u: _fleur_geo(ouv(u), u)[0], n)
    cle(e['disque'], 'rotation_euler', lambda u: V3((0, 0, -TAU * 3 * u)), n)
    cle(e['manivelle'], 'rotation_euler', lambda u: V3((TAU * 3 * u, 0, 0)), n)
    F = e['fleur_g']
    rx, ry, rz = F['rot']
    atchoum = lambda u: bosse(0.76, 0.80, 0.82, 0.92, u)
    cle(F, 'rotation_euler', lambda u: V3((rx + 0.07 * math.sin(TAU * u * 4), ry + 0.06 * math.sin(TAU * u * 4 + 1.5), rz)), n)
    cle(F, 'scale', lambda u: V3((1, 1, 1)) * (1 + 0.06 * abs(math.sin(TAU * u * 4)) - 0.10 * hoquet(u) + 0.22 * atchoum(u)), n)
    axe = V3((-0.72, -0.64, 0.27)).normalized()
    bouche = V3((0.046, 0.010, 0.232)) + axe * 0.12
    g = random.Random(6)
    for i in range(16):
        o = e['vole%02d' % i]
        flot = i < 7
        t0 = i / 7 if flot else g.uniform(0.76, 0.80)
        d = V3((g.uniform(-0.12, -0.01), g.uniform(-0.06, 0.02), g.uniform(-0.04, 0.12)))
        a0 = g.uniform(0, 6)
        age = (lambda u, t0=t0: ((u - t0) % 1) / 0.60) if flot else (lambda u, t0=t0: ((u - t0) % 1) / 0.24)
        cle(o, 'location', lambda u, age=age, d=d, a0=a0: bouche + d * min(1, age(u)) ** 0.7 + V3((0.022 * math.sin(age(u) * 8 + a0), 0, 0.028 * math.sin(age(u) * 6 + a0) - 0.06 * age(u) ** 2)), n)
        cle(o, 'rotation_euler', lambda u, age=age, a0=a0: V3((a0 + 4 * age(u), 1.5 * math.sin(age(u) * 7 + a0), a0 * 2 + 3 * age(u))), n)
        cle(o, 'scale', lambda u, age=age: V3((1, 1, 1)) * 1.45 * max(0.05, doux(0, 0.15, age(u))), n)
        cle_cache(o, lambda u, age=age: age(u) < 1.0, n)
    for i in range(7):
        o = e['note%d' % i]
        age = lambda u, i=i: (u * 2 + i / 7) % 1
        cle(o, 'location', lambda u, age=age, i=i: bouche + V3((-0.02 - 0.09 * age(u) + 0.035 * math.sin(age(u) * 7 + i), -0.02, 0.03 + 0.13 * age(u) - 0.02 * (i % 3))), n)
        cle(o, 'rotation_euler', lambda u, age=age, i=i: V3((0, 0.4 * math.sin(age(u) * 9 + i), 0)), n)
        cle(o, 'scale', lambda u, age=age: V3((1, 1, 1)) * math.sin(PI * min(0.98, max(0.02, age(u)))) ** 0.5, n)
        for c in [o] + list(o.children):
            cle_cache(c, lambda u: not (0.62 < u < 0.76), n)


# ================================================================ 32. l'encrier à la petite pieuvre

def _bras_geo(par, u, leve=None):
    """Un bras de pieuvre sortant du goulot, avec ses ventouses."""
    az, L, h, enroule, ph = par
    d = V3((math.cos(az), math.sin(az), 0))
    N = 40
    pts = [V3((0, 0, 0.125)) + d * 0.012]
    phi = 0.12
    ds = L / (N - 1)
    for i in range(1, N):
        s = i / (N - 1)
        courbure = (2.7 * math.exp(-((s - 0.42) / 0.22) ** 2) * h + enroule * 9.5 * s ** 3.2) * (1 + 0.16 * math.sin(TAU * u * 2 + ph))
        phi += courbure / (N - 1) * 1.7
        lat = V3((-d.y, d.x, 0))
        pts.append(pts[-1] + (d * math.sin(phi) + V3((0, 0, math.cos(phi))) + lat * 0.22 * math.sin(s * 6 + TAU * u * 3 + ph) * s).normalized() * ds)
    if leve is not None:            # ce bras tient la plume : son bout suit la main
        dep = pts[0]
        ctrl = [dep, dep + V3((d.x * 0.03, d.y * 0.03, 0.055)), (dep + leve) / 2 + V3((d.x * 0.055, d.y * 0.02, 0.01)), leve + V3((0.014, 0, -0.014)),
                leve, leve + V3((-0.010, -0.004, 0.006))]
        pts = O._catmull(ctrl, N)
    ray = [(0, 0.0165), (0.4, 0.0105), (0.75, 0.0062), (1.0, 0.0020)]
    v, f, col = [], [], []
    O._tube_data(v, f, pts, ray, 12)
    for p in v:
        k = 0.5 + 0.5 * noise.noise(p * 130)
        col.append((0.018 + 0.03 * k, 0.014 + 0.02 * k, 0.16 + 0.17 * k))
    for i in range(6, N - 1, 2):
        t = (pts[i + 1] - pts[i - 1]).normalized()
        face = V3((0, -1, 0)) + d * 0.3
        nor = (face - t * face.dot(t)).normalized()
        r = O._interp(ray, i / (N - 1))
        c = pts[i] + nor * r * 0.88
        base = len(v)
        a_, f_ = _sphere_data(r * 0.46, 8, 5, c=tuple(c))
        ajoute(v, f, a_, f_)
        col += [(0.50, 0.42, 0.75)] * (len(v) - base)
    return v, f, col


_BRAS = [(-2.75, 0.135, 1.0, 1.0, 0.0), (-2.05, 0.115, 1.25, 0.9, 1.4), (-1.15, 0.105, 1.3, 0.85, 2.8), (-0.30, 0.125, 1.0, 1.0, 4.2), (2.85, 0.120, 0.6, 1.0, 5.0)]


def _main(u):
    """La pointe de la plume trace une boucle ; la main suit."""
    k = min(1.0, max(0.0, (u - 0.10) / 0.66))
    return _encre_pt(k) + V3((0.0, 0.004, 0.0))


def _encre_pt(k):
    a = TAU * 2.25 * k
    return V3((0.045 + 0.085 * k - 0.030 * math.sin(a), -0.035, 0.230 + 0.030 * (1 - math.cos(a)) + 0.018 * k))


def _encre_geo(k, u):
    pts = [_encre_pt(max(0.002, k) * i / 90) + V3((0, 0.002 * math.sin(i / 7 + TAU * u * 2), 0)) for i in range(91)]
    v, f = [], []
    O._tube_data(v, f, pts, [(0, 0.0008), (0.1, 0.0032), (0.9, 0.0030), (1.0, 0.0010)], 8)
    return v, f


info('encrier-pieuvre', 'L’encrier est habité. La pensionnaire écrit mieux que toi.', 'inventions',
     'plume qui gratte, « plop » d’encre', 'boucles d’encre lumineuses', 'alcôve, la table', moment=0.58, az=0, el=9)


def encrier_pieuvre(graine=71):
    R = O._racine('encrier_pieuvre')
    V = lisere(verre('cristal_encrier', (0.93, 0.97, 1.0), 1.22), 0.8, (0.45, 0.62, 1.0), 2.2)
    prof = [(0.001, 0.004), (0.062, 0.004), (0.082, 0.024), (0.084, 0.060), (0.062, 0.090), (0.034, 0.100), (0.032, 0.118), (0.042, 0.122), (0.042, 0.132), (0.028, 0.134)]
    v, f = [], []
    Q = 12
    for i, (r, z) in enumerate(prof):
        for j in range(Q):
            a = TAU * (j + (0.5 if i in (3,) else 0)) / Q
            v.append(V3((r * math.cos(a), r * math.sin(a), z)))
    for i in range(len(prof) - 1):
        for j in range(Q):
            a, b = i * Q + j, i * Q + (j + 1) % Q
            f.append((a, b, b + Q, a + Q))
    o = O._maille('flacon', v, f, V, R, lisse=False)
    lt = vieux_laiton()
    for h, ray in ((0.004, 0.065), (0.132, 0.043)):
        O._anneau(R, lt, ray, 0.008, 0.007, (0, 0, h))
    reflet(R, 0.0855, 0.022, 0.066, -48, 22, 0.8, carreaux=1)
    reflet(R, 0.0855, 0.022, 0.062, 58, 8, 0.7, (0.4, 0.65, 1.0), 1)
    encre = mat('encre_bleue', (0.006, 0.02, 0.40), 0.02, Coat_Weight=1.0, Emission_Color=(0.006, 0.02, 0.45), Emission_Strength=0.18)
    nt = encre.node_tree
    tc = nt.nodes.new('ShaderNodeTexCoord').outputs['Object']
    nt.links.new(M._rampe(nt, M._bruit(nt, tc, 22.0, 4.0, 0.7, 3.0), [(0.40, (0.002, 0.006, 0.12)), (0.55, (0.008, 0.035, 0.55)), (0.72, (0.08, 0.30, 1.0))]),
                 nt.nodes['Principled BSDF'].inputs['Emission Color'])
    O._tour(R, encre, [(0.001, 0.012), (0.058, 0.012), (0.074, 0.030), (0.074, 0.056), (0.001, 0.057)], 12, angle=25)
    peau = mat('peau_pieuvre', col=True, rugo=0.20, Coat_Weight=0.8, Coat_Roughness=0.06, Emission_Strength=0.20, Subsurface_Weight=0.3, Subsurface_Scale=0.012)
    for i, par in enumerate(_BRAS):
        v, f, col = _bras_geo(par, 0)
        O._maille('bras%d' % i, v, f, peau, R, col=col, angle=70, recalc=False)
    v, f, col = _bras_geo((0.15, 0.14, 1, 1, 0), 0, _main(0))
    O._maille('bras_main', v, f, peau, R, col=col, angle=70, recalc=False)
    T = vide(R, 'tete_p', (-0.012, 0.006, 0.172))
    v, f = [], []
    ajoute(v, f, *_sphere_data(0.043, 32, 22, (1.0, 0.95, 1.08), (-0.004, 0.006, 0.014)))
    ajoute(v, f, *_sphere_data(0.031, 24, 16, (1.05, 1.0, 0.9), (0.006, -0.006, -0.014)))
    for s in (-1, 1):
        ajoute(v, f, *_sphere_data(0.018, 20, 14, c=(0.022 * s, -0.026, 0.000)))
    ajoute(v, f, *_sphere_data(0.018, 16, 12, (1, 1, 1.4), (0, 0, -0.038)))

    def peau_f(p, nrm):
        k = 0.5 + 0.5 * noise.noise(p * 90)
        tache = doux(0.62, 0.80, 0.5 + 0.5 * noise.noise(p * 230))
        c = V3((0.015, 0.012, 0.15)).lerp(V3((0.08, 0.03, 0.36)), k).lerp(V3((0.20, 0.45, 1.0)), tache * 0.6)
        return 0.0008 * noise.noise(p * 260), tuple(c)
    _sculpte(T, v, f, peau, 0.0022, peau_f, 'crane_p')
    for s in (-1, 1):
        E = vide(T, 'oeil_p%d' % (s + 1), (0.022 * s, -0.040, 0.002))
        boule((0, 0, 0), 0.0135, E, mat('oeil_ambre', (1.0, 0.55, 0.02), 0.04, Coat_Weight=1.0, Emission_Color=(1.0, 0.45, 0.0), Emission_Strength=0.55), 24, (1, 0.75, 1))
        boule((0, -0.0095, 0), 0.0070, E, mat('noir', (0.005, 0.005, 0.005), 0.04), 16, (1.25, 0.45, 0.75))
        boule((-0.0038, -0.0130, 0.0042), 0.0022, E, lumiere('eclat', (1, 1, 1), 5), 8)
        O._tube(E, peau, [(-0.015, -0.002, 0.004), (0, -0.010, 0.015), (0.015, -0.002, 0.004)], [0.002, 0.0042, 0.002], 16, 8, nom='paup_p', col=(0.03, 0.02, 0.22))
        boule((0.036 * s, -0.030, -0.014), 0.0068, T, mat('joue_p', (0.55, 0.12, 0.45), 0.4, Emission_Color=(0.5, 0.08, 0.4), Emission_Strength=0.3), 12, (1, 0.5, 0.7))
    # la plume
    P = vide(R, 'plume_p')
    axe = lambda s: V3((0.018 * math.sin(s * 2.4), 0, 0.165 * s))
    O._tube(P, mat('hampe', (0.85, 0.75, 0.55), 0.3), [axe(-0.06), axe(0.3), axe(0.65), axe(1.0)], [0.0032, 0.0022, 0.0004], 30, 8)
    barbe = mat('barbe', col=True, rugo=0.45, Emission_Strength=0.18)
    v, f, col = [], [], []
    for s_ in (-1, 1):
        for i in range(46):
            s = 0.30 + 0.70 * i / 46
            w = 0.036 * math.sin(PI * min(0.97, (s - 0.30) / 0.72)) ** 0.6 * (1 - 0.3 * (s > 0.8)) + 0.002
            a = axe(s)
            b = a + V3((s_ * w, 0.002, 0.020))
            base = len(v)
            v += [a, a + V3((0, 0, 0.0036)), b + V3((0, 0, 0.0008)), b]
            f.append((base, base + 1, base + 2, base + 3))
            c1, c2 = (0.75, 0.70, 0.66), (1.0, 0.90, 0.80) if i % 11 else (0.35, 0.50, 0.95)
            col += [c1, c1, c2, c2]
    O._maille('barbes', v, f, barbe, P, col=col, recalc=False, lisse=False)
    v, f = _encre_geo(1, 0)
    o = O._maille('ecrit', v, f, mat('encre_air', (0.02, 0.08, 0.9), 0.1, Emission_Color=(0.03, 0.22, 1.0), Emission_Strength=2.0), R, angle=70)
    for i in range(10):
        goutte(R, 0.0045, (0.02, 0.10, 0.95), 0.9, 'tache%02d' % i)
    point(R, (0, -0.02, 0.045), 0.12, (0.1, 0.3, 1.0), 0.03)
    point(R, (-0.10, -0.12, 0.26), 0.10, (1.0, 0.75, 0.55), 0.02)
    point(R, (0.10, 0.10, 0.24), 0.40, (0.35, 0.55, 1.0), 0.02)
    return R


def encrier_pieuvre_action(R, n):
    e = enfants(R)
    for i, par in enumerate(_BRAS):
        cle_forme(e['bras%d' % i], lambda u, par=par: _bras_geo(par, u)[0], n)
    range_ = lambda u: doux(0.80, 0.94, u)

    def main(u):
        if u < 0.10:
            return _main(0.86).lerp(_main(0), doux(0.0, 0.10, u))
        if u < 0.78:
            return _main(u) + V3((0.003 * math.sin(u * 160), 0, 0.003 * math.cos(u * 190)))
        return _main(0.78).lerp(_main(0.86), doux(0.78, 0.86, u))
    cle_forme(e['bras_main'], lambda u: _bras_geo((0.15, 0.14, 1, 1, 0), u, main(u))[0], n)
    P = e['plume_p']
    cle(P, 'location', main, n)
    cle(P, 'rotation_euler', lambda u: V3((0, 0.55 + 0.22 * math.sin(TAU * u * 5) * (0.10 < u < 0.78), 0)), n)
    ecrit = lambda u: min(1.0, max(0.0, (u - 0.10) / 0.66))
    cle_forme(e['ecrit'], lambda u: _encre_geo(ecrit(u), u)[0], n)
    cle_cache(e['ecrit'], lambda u: 0.11 < u < 0.86, n)
    g = random.Random(3)
    for i in range(10):
        o = e['tache%02d' % i]
        p0 = _encre_pt(i / 9)
        vx = g.uniform(-0.02, 0.02)
        age = lambda u: (u - 0.86) / 0.14
        cle(o, 'location', lambda u, p0=p0, vx=vx, age=age: p0 + V3((vx * age(u), 0, -0.11 * max(0, age(u)) ** 2)), n)
        cle_cache(o, lambda u: 0.86 <= u < 0.99, n)
    T = e['tete_p']
    cle(T, 'location', lambda u: V3((-0.012, 0.006, 0.172 + 0.008 * math.sin(TAU * u * 2) - 0.026 * bosse(0.86, 0.90, 0.92, 0.98, u))), n)
    cle(T, 'rotation_euler', lambda u: V3((0, 0.20 * bosse(0.06, 0.18, 0.72, 0.82, u) + 0.05 * math.sin(TAU * u * 5), 0.42 * bosse(0.06, 0.18, 0.72, 0.82, u) - 0.1)), n)
    for s in (-1, 1):
        cle(e['oeil_p%d' % (s + 1)], 'scale', lambda u, s=s: V3((1, 1, 0.08 if (0.44 <= u < 0.48) or (s > 0 and 0.80 <= u < 0.88) else 1)), n)


# ---------------------------------------------------------------- registre pour studio.py

def _registre():
    for ident, i in INFOS.items():
        f = ident.replace('-', '_')
        MERVEILLES[ident] = dict(
            etiquette=i['etiquette'], famille=i['famille'], son=i['son'], effet=i['effet'], lieu=i['lieu'],
            faire=globals()[f], action=globals()[f + '_action'], images=30, cadence=i['cadence'], boucle=i['boucle'],
            az=i.get('az', 10), el=i.get('el', 12), pose=i['moment'], marge=i.get('marge', 1.10),
            **{k: i[k] for k in ('k', 'sol', 'expo', 'cle', 'contre', 'env', 'poussiere') if k in i})


_registre()
