"""Merveilles « livres et voyages » du manoir (Blender, module bpy).

`nom()` construit l'objet (vide parent, posé au sol, face vers -Y, en mètres) ; `nom_action(obj, n)`
pose n images clés (images 1..n) d'une action en boucle ou aller-retour.
Les peintures (carte, herbier, broderie, cuir…) sont lues dans le dossier IMAGES s'il existe ; sinon
une couleur unie les remplace (aucun fichier binaire au dépôt).
"""
import math
import os
import random
import sys

import bpy
from mathutils import Vector, Matrix, Euler, noise

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import objets as O
import objets_matieres as M

TAU = math.tau
_D = {}          # pièces à animer, par nom de racine
IMAGES = os.environ.get('MANOIR_IMAGES') or os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'merveilles', '_images')


# ---------------------------------------------------------------- outils d'animation

def _doux(x):
    x = max(0.0, min(1.0, x))
    return x * x * (3 - 2 * x)


def _cloche(u, a, b):
    """0 hors de [a, b], monte puis redescend en douceur."""
    return math.sin(math.pi * _doux((u - a) / (b - a))) if a < u < b else 0.0


def _phase(u, a, b):
    return _doux((u - a) / (b - a))


def _anim(o, n, f, attr='location'):
    """Images clés 1..n de l'attribut ; f(u) avec u dans [0, 1[."""
    for i in range(n):
        setattr(o, attr, f(i / n))
        o.keyframe_insert(attr, frame=i + 1)


def _formes(o, n, f):
    """Une clé de forme par image : f(i) -> toutes les positions de l'image i."""
    o.shape_key_add(name='base', from_mix=False)
    for i in range(n):
        k = o.shape_key_add(name='i%d' % i, from_mix=False)
        k.data.foreach_set('co', [x for p in f(i) for x in p])
        for j in range(n):
            k.value = 1.0 if i == j else 0.0
            k.keyframe_insert('value', frame=j + 1)


def _deforme(o, n, f):
    """f(co, u) -> nouvelle position de chaque sommet."""
    base = [v.co.copy() for v in o.data.vertices]
    _formes(o, n, lambda i: [f(p, i / n) for p in base])


def _voir(o, n, f):
    """Visibilité au rendu selon u."""
    for x in [o, *o.children_recursive]:
        for i in range(n):
            x.hide_render = not f(i / n)
            x.hide_viewport = x.hide_render
            x.keyframe_insert('hide_render', frame=i + 1)
            x.keyframe_insert('hide_viewport', frame=i + 1)


def _lum(mat, n, f):
    """Anime la force d'émission d'une matière."""
    s = mat.node_tree.nodes['Principled BSDF'].inputs['Emission Strength']
    for i in range(n):
        s.default_value = f(i / n)
        s.keyframe_insert('default_value', frame=i + 1)


def _energie(L, n, f):
    for i in range(n):
        L.data.energy = f(i / n)
        L.data.keyframe_insert('energy', frame=i + 1)


# ---------------------------------------------------------------- matières et formes

def _m(nom, col, rugo=0.5, metal_=0.0, **k):
    """Matière simple neuve (jamais partagée : on peut l'animer)."""
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1)
    b.inputs['Roughness'].default_value = rugo
    b.inputs['Metallic'].default_value = metal_
    for c, v in k.items():
        b.inputs[c.replace('_', ' ')].default_value = v
    return m


def _lueur(nom, col, force, base=(0, 0, 0)):
    return _m(nom, base, 0.5, 0, Emission_Color=(*col, 1), Emission_Strength=force)


def _peinture(fichier, secours, rugo=0.6, metal_=0.0, relief=0.3, lueur=0.0, seuil=None, **k):
    """Matière portant une image (UV). `seuil` : seuls les pixels clairs (broderie) sont métal et luisent."""
    m = _m('p_' + fichier, secours, rugo, metal_, **k)
    p = os.path.join(IMAGES, fichier)
    if not (IMAGES and os.path.exists(p)):
        return m
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    t = nt.nodes.new('ShaderNodeTexImage')
    t.image = bpy.data.images.load(p, check_existing=True)
    nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    bp = nt.nodes.new('ShaderNodeBump')
    bp.inputs['Strength'].default_value = relief
    bp.inputs['Distance'].default_value = 0.004
    nt.links.new(t.outputs['Color'], bp.inputs['Height'])
    nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    if lueur:
        nt.links.new(t.outputs['Color'], b.inputs['Emission Color'])
        b.inputs['Emission Strength'].default_value = lueur
    if seuil:
        r = nt.nodes.new('ShaderNodeMapRange')
        r.inputs['From Min'].default_value, r.inputs['From Max'].default_value = seuil
        nt.links.new(t.outputs['Color'], r.inputs['Value'])
        nt.links.new(r.outputs['Result'], b.inputs['Metallic'])
    return m


def _grille(parent, mat, nu, nv, f, uv=None, nom='nappe', epais=0.0):
    """Surface paramétrée f(u, v) -> point ; UV = (u, v) ou uv(u, v)."""
    pts = [f(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)]
    faces = [(j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i)
             for j in range(nv) for i in range(nu)]
    o = O._maille(nom, pts, faces, mat, parent, angle=75, recalc=False)
    couche = o.data.uv_layers.new()
    for p in o.data.polygons:
        for li in p.loop_indices:
            vi = o.data.loops[li].vertex_index
            u, v = (vi % (nu + 1)) / nu, (vi // (nu + 1)) / nv
            couche.data[li].uv = uv(u, v) if uv else (u, v)
    if epais:
        s = o.modifiers.new('e', 'SOLIDIFY')
        s.thickness = epais
        s.offset = 0
    return o


def _extrude(parent, mat, contour, ep, nom='plaque', chanfrein=0.004, pos=(0, 0, 0), rot=(0, 0, 0)):
    """Contour (x, z) extrudé en y sur l'épaisseur `ep`, bords adoucis."""
    n = len(contour)
    v = [(x, -ep / 2, z) for x, z in contour] + [(x, ep / 2, z) for x, z in contour]
    f = [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
    f += [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))]
    o = O._maille(nom, v, f, mat, parent, angle=40)
    if chanfrein:
        b = o.modifiers.new('b', 'BEVEL')
        b.width = chanfrein
        b.segments = 2
        b.limit_method = 'ANGLE'
    o.location = pos
    o.rotation_euler = rot
    return o


def _vide(parent, pos=(0, 0, 0), rot=(0, 0, 0), nom='pivot'):
    e = O._racine(nom)
    e.parent = parent
    e.location = pos
    e.rotation_euler = rot
    return e


def _lampe(parent, pos, e, col, r=0.02):
    L = bpy.data.lights.new('l', 'POINT')
    L.energy, L.color, L.shadow_soft_size = e, col, r
    o = O._lier(bpy.data.objects.new('l', L))
    o.parent = parent
    o.location = pos
    return o


def _grains(parent, mat, g, n, r, boite, nom='grain'):
    """Poussières ou bulles : petites sphères indépendantes, rendues pour les animer."""
    return [O._sphere(parent, mat, r * g.uniform(0.5, 1.3),
                      (g.uniform(*boite[0]), g.uniform(*boite[1]), g.uniform(*boite[2])), 8, 6, nom=nom)
            for _ in range(n)]


def _monte(objs, n, g, haut, debut=0.0, fin=1.0, derive=0.02):
    """Les grains montent, chacun à son heure, puis s'éteignent."""
    for o in objs:
        p0 = o.location.copy()
        d = g.uniform(0, 1)
        h = haut * g.uniform(0.5, 1.2)

        def ou(u):
            t = (u - debut) / (fin - debut)
            return ((t * 1.6 - d * 0.6) if 0 <= t <= 1 else -1)
        _anim(o, n, lambda u: p0 + Vector((derive * math.sin(9 * ou(u) + d * 20), 0, h * max(0, ou(u)))))
        _anim(o, n, lambda u: (Vector((1, 1, 1)) * (math.sin(math.pi * ou(u)) if 0 < ou(u) < 1 else 0.001)),
              'scale')


def _spirale(c, r0, a0, sens, tours=1.25, n=22):
    return [(c[0] + r0 * (1 - 0.75 * i / n) * math.cos(a0 + sens * TAU * tours * i / n),
             c[1] + r0 * (1 - 0.75 * i / n) * math.sin(a0 + sens * TAU * tours * i / n)) for i in range(n + 1)]


def _rinceaux(parent, mat, lx, ly, cy, hz, r=0.0032):
    """Filigrane symétrique en relief sur un plat lx × ly centré en y = cy ; hz(x, y) = hauteur."""
    def trait(pts2, ray):
        pts = [Vector((x, y, hz(x, y))) for x, y in pts2]
        v, f = [], []
        O._tube_data(v, f, pts, [ray, ray * 0.45], 6)
        O._maille('filigrane', v, f, mat, parent, angle=60)
    for sx in (-1, 1):
        for sy in (-1, 1):
            def P(pts, ray=r):
                trait([(sx * a * lx, cy + sy * b * ly) for a, b in pts], ray)
            P([(0.015, 0.40), (0.14, 0.39), (0.27, 0.34), (0.37, 0.39), (0.43, 0.30)], r * 1.3)
            P([(0.44, 0.015), (0.43, 0.12), (0.37, 0.21), (0.42, 0.29)], r * 1.3)
            for c, rad, a0, se in (((0.25, 0.27), 0.085, 1.4, -1), ((0.35, 0.14), 0.060, 0.2, 1),
                                   ((0.09, 0.30), 0.055, 2.6, 1)):
                P(_spirale((c[0], c[1]), rad, a0, se), r)
            P([(0.20, 0.02), (0.27, 0.07), (0.32, 0.03), (0.38, 0.06)])


# ---------------------------------------------------------------- 1. le livre rouge qui respire

def _plat(parent, mat, lx, ly, z, ep, nom, bombe=0.0):
    """Plat de reliure : coins arrondis, y de -ly (bord) à 0 (dos)."""
    o = O._boite(parent, mat, (lx, ly, ep), (0, -ly / 2, z), 0.012, 3, nom=nom)
    return o


def respire():
    R = O._racine('respire')
    g = random.Random(3)
    cuir = M.uni('cuir_r', (0.22, 0.008, 0.010), 0.36, 0, 0.55, 110, Coat_Weight=0.35)
    peau = M.uni('cuir_visage', (0.33, 0.018, 0.016), 0.38, 0, 0.35, 160, Coat_Weight=0.4)
    or_ = _m('or', (0.85, 0.55, 0.14), 0.24, 1)
    pages = M.uni('pages_h', (0.80, 0.62, 0.36), 0.75, 0, 0.5, 600)
    velours = M.velours('rouge')
    coussin_m = _m('coussin_n', (0.012, 0.018, 0.085), 0.6, 0, Sheen_Weight=0.8, Sheen_Tint=(0.25, 0.4, 1.0, 1))

    def coussin(u, v, s):
        x, y = (u * 2 - 1), (v * 2 - 1)
        h = (1 - abs(x) ** 4) ** 0.5 * (1 - abs(y) ** 4) ** 0.5
        pince = 1 - 0.07 * (1 - abs(x) ** 2) * abs(y) ** 3
        pince2 = 1 - 0.07 * (1 - abs(y) ** 2) * abs(x) ** 3
        return (x * 0.35 * pince2, y * 0.28 * pince, 0.07 + s * 0.068 * h)
    cous = []
    for s in (1, -1):
        cous.append(_grille(R, coussin_m, 36, 36, lambda u, v: coussin(u, v, s), nom='coussin'))
    bord = [coussin(u / 24, 0, 1) for u in range(25)] + [coussin(1, v / 24, 1) for v in range(1, 25)]
    bord += [coussin(u / 24, 1, 1) for u in range(23, -1, -1)] + [coussin(0, v / 24, 1) for v in range(23, -1, -1)]
    O._tube(R, or_, bord, 0.008, 120, 10, 'passepoil')
    for sx in (-1, 1):
        for sy in (-1, 1):
            c = Vector((sx * 0.35, sy * 0.28, 0.07))
            O._sphere(R, or_, 0.022, c, 14, 10)
            for k in range(22):
                a = TAU * k / 22
                O._tube(R, or_, [c, c + Vector((sx * 0.03 + math.cos(a) * 0.014, sy * 0.03 + math.sin(a) * 0.014, -0.06))],
                        0.0022, 4, 5, 'gland')
    L = _vide(R, (0, 0, 0.135), (0, 0, -0.10), 'livre')
    lx, ly = 0.56, 0.46
    D = _vide(L, (0, ly / 2, 0))
    _plat(D, cuir, lx, ly, 0.012, 0.022, 'bas')
    bloc = _vide(D, (0, -0.008, 0.023))

    def tranche(u, v):
        a = u * TAU
        c, s = math.cos(a), math.sin(a)
        x = math.copysign(abs(c) ** 0.12, c) * (lx / 2 - 0.018)
        y = math.copysign(abs(s) ** 0.12, s) * (ly - 0.032) / 2 - (ly - 0.032) / 2 - 0.006
        creux = 0.012 * math.sin(math.pi * v) if y < -0.05 else 0
        return (x * (1 - creux / 0.3), y + creux, v * 0.092 + 0.0012 * math.sin(v * 140))
    corps = _grille(bloc, pages, 72, 30, tranche, nom='pages')
    dessus = _vide(D, (0, 0, 0.115))
    P = _vide(dessus, (0, 0, 0))
    _plat(P, cuir, lx, ly, 0.013, 0.024, 'haut')

    cy = -ly / 2

    def relief(x, y):
        """Le visage endormi modelé dans le cuir."""
        def b(x0, y0, rx, ry, h):
            q = ((x - x0) / rx) ** 2 + ((y - y0) / ry) ** 2
            return h * math.exp(-q)
        u, v = x / (lx - .012) + .5, (y + ly - .006) / (ly - .012)
        bord_ = max(0, math.sin(math.pi * u) * math.sin(math.pi * v)) ** 0.5
        h = 0.020 * bord_ + b(0, cy - 0.005, 0.135, 0.165, 0.030)                 # le visage
        h += b(0, cy - 0.005, 0.022, 0.065, 0.019) + b(0, cy - 0.050, 0.032, 0.022, 0.010)   # nez
        for s in (-1, 1):
            h += b(s * 0.070, cy + 0.040, 0.048, 0.026, 0.017)                    # paupières
            h += b(s * 0.072, cy + 0.082, 0.062, 0.014, 0.012)                    # arcades
            h += b(s * 0.090, cy - 0.045, 0.045, 0.038, 0.010)                    # joues
        h += b(0, cy - 0.093, 0.050, 0.012, 0.015) + b(0, cy - 0.118, 0.038, 0.013, 0.015)   # lèvres
        return h

    def hz(x, y):
        return 0.0262 + relief(x, y)
    face = _grille(P, peau, 90, 80, lambda u, v: ((u - .5) * (lx - .012), -ly + .006 + v * (ly - .012),
                   hz((u - .5) * (lx - .012), -ly + .006 + v * (ly - .012))), nom='couverture')
    orn = _vide(P)

    def trait(pts, e, mat=or_, par=orn):
        v_, f_ = [], []
        O._tube_data(v_, f_, O._catmull([Vector((x, y, hz(x, y) + e * 0.6)) for x, y in pts], 30), e, 7)
        return O._maille('trait', v_, f_, mat, par, angle=60)
    noir_c = _m('cil', (0.012, 0.002, 0.002), 0.35)
    levre = _m('levre', (0.10, 0.0, 0.008), 0.12, 0, Coat_Weight=1.0)
    for s in (-1, 1):
        arc = [(s * (0.070 + 0.042 * k), cy + 0.040 - 0.014 * (1 - k * k)) for k in (-1, -0.5, 0, 0.5, 1)]
        trait(arc, 0.0075)
        trait([(s * (0.070 + 0.046 * k), cy + 0.054 - 0.008 * (1 - k * k)) for k in (-1, -0.5, 0, 0.5, 1)], 0.0055, noir_c)
        for k in (-0.8, -0.35, 0.1, 0.55, 0.95):
            x0, y0 = s * (0.070 + 0.042 * k), cy + 0.040 - 0.014 * (1 - k * k)
            trait([(x0, y0), (x0 + s * 0.005 * (k + 0.6), y0 - 0.017), (x0 + s * 0.012 * (k + 0.6), y0 - 0.027)], 0.0025)
        trait([(s * 0.022, cy + 0.078), (s * 0.065, cy + 0.096), (s * 0.122, cy + 0.078)], 0.0050)
        trait([(s * 0.052, cy - 0.104), (s * 0.018, cy - 0.089), (0, cy - 0.097)], 0.0085, levre)
        trait([(s * 0.050, cy - 0.105), (s * 0.020, cy - 0.108), (0, cy - 0.109)], 0.0050, noir_c)
        # rinceaux autour du visage
        for c, rad, a0, se in (((0.210, cy + 0.145), 0.036, 2.2, 1), ((0.212, cy - 0.145), 0.036, -2.2, -1)):
            trait([(s * x, y) for x, y in _spirale(c, rad, a0, se, 1.35, 26)], 0.0042)
        trait([(s * 0.012, cy + 0.185), (s * 0.085, cy + 0.165), (s * 0.150, cy + 0.185), (s * 0.235, cy + 0.17)], 0.0046)
        trait([(s * 0.232, cy + 0.10), (s * 0.214, cy), (s * 0.232, cy - 0.10)], 0.0046)
        trait([(s * 0.012, cy - 0.180), (s * 0.085, cy - 0.160), (s * 0.150, cy - 0.185), (s * 0.235, cy - 0.17)], 0.0046)
    trait([(-0.046, cy - 0.110), (-0.018, cy - 0.126), (0.018, cy - 0.126), (0.046, cy - 0.110)], 0.0095, levre)
    rubis = _m('rubis', (0.35, 0.0, 0.02), 0.06, 0.3, Coat_Weight=1.0, Emission_Color=(1, 0.02, 0.02, 1), Emission_Strength=0.4)
    O._sphere(orn, rubis, 0.024, (0, cy + 0.15, hz(0, cy + 0.15) + 0.004), 10, 8, (1, 1, 0.6))
    # l'œil droit s'entrouvre sur le grand soupir
    oeil = _vide(orn, (0.070, cy + 0.032, hz(0.070, cy + 0.032) + 0.002))
    O._sphere(oeil, _lueur('blanc_oeil', (1.0, 0.75, 0.35), 0.9, (0.8, 0.6, 0.3)), 0.028, (0, 0, 0), 20, 12, (1.35, 0.75, 0.4))
    O._sphere(oeil, _lueur('iris', (1.0, 0.30, 0.0), 1.2, (0.3, 0.1, 0.0)), 0.014, (0, -0.002, 0.009), 14, 10, (1, 1, 0.45))
    O._sphere(oeil, noir_c, 0.0065, (0, -0.002, 0.015), 10, 8, (0.6, 1.1, 0.5))
    oeil.scale = (1e-3, 1e-3, 1e-3)

    def dos(u, v):
        a = math.pi * (v - 0.5)
        return ((u - .5) * lx, -0.012 + 0.048 * math.cos(a), 0.0745 + 0.073 * math.sin(a))
    _grille(D, cuir, 4, 20, dos, epais=0.008, nom='dos')
    for x in (-0.19, -0.11, 0.11, 0.19):
        O._tube(D, or_, [(x, -0.012 + 0.052 * math.cos(a), 0.0745 + 0.077 * math.sin(a))
                         for a in [math.pi * (i / 10 - 0.5) for i in range(11)]], 0.006, 30, 8, 'nerf')
    for sx in (-1, 1):
        for par, z in ((P, 0.028), (D, 0.001)):
            for y0, sy in ((-ly, 1), (-0.035, -1)):
                x0 = sx * lx / 2
                v = [(x0, y0, z), (x0 - sx * 0.075, y0, z), (x0 - sx * 0.03, y0 + sy * 0.03, z), (x0, y0 + sy * 0.075, z)]
                O._maille('coin', v + [(a, b, c + 0.006) for a, b, c in v],
                          [(0, 1, 2, 3), (7, 6, 5, 4)] + [(i, (i + 1) % 4, (i + 1) % 4 + 4, i + 4) for i in range(4)],
                          or_, par)
                O._sphere(par, or_, 0.008, (x0 - sx * 0.018, y0 + sy * 0.018, z + 0.007), 10, 6)
    ruban = _m('ruban', (0.75, 0.45, 0.08), 0.4, 0, Sheen_Weight=0.5)
    rb = _grille(D, ruban, 2, 30, lambda u, v: (0.14 + (u - .5) * 0.045 + 0.03 * v * v,
                 -ly + 0.02 - 0.11 * math.sin(v * 1.5) - 0.02 * v,
                 0.068 - 0.17 * v ** 1.6 + (0.014 * abs(u - .5) * 2 if v > .95 else 0)), epais=0.002, nom='ruban')
    poussiere = _grains(R, _lueur('poussiere', (1.0, 0.55, 0.12), 6), g, 60, 0.0055,
                        ((-0.18, 0.18), (-0.30, -0.22), (0.24, 0.30)))
    _D[R.name] = dict(P=P, dessus=dessus, corps=corps, ruban=rb, grains=poussiere, face=face, orn=orn, L=L, cous=cous, oeil=oeil)
    return R


def _souffle(u):
    pts = ((0, 0.0), (0.12, 0.45), (0.31, 1.15), (0.38, 1.15), (0.50, -0.06), (0.65, 1.55), (0.72, 1.55), (1.0, 0.0))
    for (a, x), (b, y) in zip(pts, pts[1:]):
        if u <= b:
            return x + (y - x) * _doux((u - a) / (b - a))
    return 0.0


def respire_action(R, n):
    d = _D[R.name]
    s = _souffle
    _anim(d['P'], n, lambda u: Euler((-0.13 * s(u), 0, 0)), 'rotation_euler')
    _anim(d['dessus'], n, lambda u: Vector((0, 0, 0.115 + 0.022 * s(u))))
    _deforme(d['corps'], n, lambda p, u: (p.x, p.y, p.z * (1 + (0.35 + 0.80 * (-p.y / 0.43)) * s(u))))
    gonfle = lambda p, u: (p.x, p.y, p.z + max(0, p.z - 0.027) * 0.55 * s(u))
    _deforme(d['face'], n, gonfle)
    for o in d['orn'].children:
        if o.type == 'MESH' and o.name.startswith('trait'):
            _deforme(o, n, gonfle)
        else:
            z0 = o.location.z
            _anim(o, n, lambda u, z0=z0, o=o, x=o.location.x, y=o.location.y: Vector((x, y, z0 + max(0, z0 - 0.027) * 0.55 * s(u))))
    _anim(d['oeil'], n, lambda u: Vector((1, _cloche(u, 0.60, 0.94) ** 0.5 if 0.6 < u < 0.94 else 1e-3, 1)) *
          (1 if 0.6 < u < 0.94 else 1e-3), 'scale')
    _anim(d['L'], n, lambda u: Vector((1 + 0.07 * s(u), 1 + 0.05 * s(u), 1)), 'scale')
    _deforme(d['cous'][0], n, lambda p, u: (p.x * (1 + 0.035 * s(u)), p.y * (1 + 0.035 * s(u)),
                                            p.z - 0.028 * s(u) * max(0, 1 - (p.x / 0.30) ** 2 - (p.y / 0.25) ** 2)))
    _deforme(d['ruban'], n, lambda p, u: (p.x + 0.07 * max(0, s(u)) * max(0, -(p.y + .42)) / .11, p.y - 0.03 * max(0, s(u)), p.z))
    _monte(d['grains'], n, random.Random(5), 0.36, 0.34, 1.0, 0.05)


# ---------------------------------------------------------------- 2. le livre qui gronde

def cadenas():
    R = O._racine('cadenas')
    g = random.Random(11)
    cuir = _m('cuir_noir', (0.018, 0.028, 0.022), 0.42, 0, Coat_Weight=0.3)
    ecaille = M.uni('ecaille', (0.035, 0.065, 0.045), 0.38, 0.2, 0.9, 38)
    dent = _m('dent', (0.80, 0.60, 0.22), 0.22, 1)
    pages = M.uni('pages_h2', (0.70, 0.50, 0.28), 0.8, 0, 0.5, 600)
    gorge = _lueur('gorge', (1.0, 0.22, 0.03), 1.2, (0.15, 0.01, 0.0))
    z0 = 0.06
    # lutrin bas
    O._boite(R, M.bois('noyer', 'x'), (0.70, 0.52, 0.05), (0, 0, 0.025), 0.014)
    L = _vide(R, (0, 0.19, z0), nom='livre')
    lx, ly = 0.56, 0.40

    def machoire(par, sens, z):
        O._boite(par, cuir, (lx, ly, 0.028), (0, -ly / 2, z), 0.012, 3)
        zp = z + sens * 0.036
        O._boite(par, pages, (lx - 0.04, ly - 0.05, 0.045), (0, -ly / 2, zp), 0.006, 2)
        # dents en rang sur le bord avant et les côtés
        bords = [(-lx / 2 + 0.035 + i * (lx - 0.07) / 10, -ly + 0.012) for i in range(11)]
        bords += [(s * (lx / 2 - 0.012), -ly + 0.06 + i * 0.055) for s in (-1, 1) for i in range(4)]
        for i, (x, y) in enumerate(bords):
            h = (0.062 if i in (1, 9) else 0.036) * g.uniform(0.85, 1.15)
            base = z + sens * 0.012
            O._tube(par, dent, [(x, y, base), (x, y - 0.004, base + sens * h * .55), (x, y + 0.006, base + sens * h)],
                    [0.014, 0.009, 0.0005], 8, 8, 'dent')
        for sx in (-1, 1):
            for y0 in (-ly + 0.035, -0.04):
                O._boite(par, dent, (0.07, 0.07, 0.036), (sx * (lx / 2 - 0.032), y0, z), 0.008)
    bas = _vide(L)
    machoire(bas, 1, 0.014)
    rouge = _m('palais', (0.22, 0.008, 0.012), 0.35, 0, Coat_Weight=0.6)
    O._boite(bas, rouge, (lx - 0.07, ly - 0.08, 0.008), (0, -ly / 2, 0.074), 0.004)
    fer_h = M.metal('vieilor', 0.30)
    charn = _vide(L, (0, 0, 0.115))
    haut = _vide(charn)
    machoire(haut, -1, 0.0)
    O._boite(haut, rouge, (lx - 0.07, ly - 0.08, 0.008), (0, -ly / 2, -0.060), 0.004)
    _rinceaux(haut, dent, lx, ly, -ly / 2, lambda x, y: 0.022, 0.0042)
    # couverture à écailles et l'œil-serrure sur le dessus
    for k in range(7):
        for i in range(9 - k % 2):
            x = (i - (8 - k % 2) / 2) * 0.052
            y = -0.035 - k * 0.048
            if math.hypot(x, y + 0.2) < 0.095:
                continue
            O._sphere(haut, ecaille, 0.031, (x, y, 0.012), 12, 8, (1, 1.25, 0.45))
    oeil = _lueur('oeil', (1.0, 0.55, 0.05), 2.5, (0.8, 0.4, 0.02))
    # le gros cadenas à œil, pendu au bord du plat du haut : il regarde en face
    K = _vide(haut, (0, -ly - 0.030, -0.005))
    O._tube(K, fer_h, [(-0.052, 0.012, 0.03), (-0.052, 0.012, 0.095), (0, 0.012, 0.128), (0.052, 0.012, 0.095),
                       (0.052, 0.012, 0.03)], 0.015, 40, 12, 'anse')
    O._boite(K, fer_h, (0.18, 0.045, 0.15), (0, 0, -0.025), 0.03, 4)
    O._anneau(K, dent, 0.056, 0.016, 0.016, (0, -0.026, -0.008), (math.pi / 2, 0, 0), 48)
    oeil = _lueur('oeil', (1.0, 0.22, 0.0), 1.0, (0.04, 0.01, 0.0))
    O._sphere(K, oeil, 0.050, (0, -0.016, -0.008), 24, 14, (1, 0.45, 1))
    pupille = O._sphere(K, _m('pupille', (0.002, 0.001, 0.0), 0.06), 0.012, (0, -0.040, -0.008), 14, 10, (0.55, 0.4, 2.6))
    paup = []
    for se in (-1, 1):
        pa = _vide(K, (0, -0.032, -0.008))
        _grille(pa, fer_h, 24, 6, lambda u, v: (math.cos(math.pi * u) * 0.052,
                -0.012 * math.sin(math.pi * u) * math.sin(math.pi * v * 0.9) - 0.004,
                se * math.sin(math.pi * u) * 0.052 * (1 - v * 0.65)), epais=0.005, nom='paupiere')
        paup.append(pa)
    O._boite(K, _m('trou', (0.003, 0.002, 0.001), 0.8), (0.012, 0.006, 0.026), (0, -0.026, -0.082), 0.005)
    # dos, gorge, chaîne rompue et cadenas ouvert
    O._tube(L, cuir, [(-lx / 2, 0.005, 0.06), (lx / 2, 0.005, 0.06)], 0.072, 2, 20)
    for x in (-0.18, 0, 0.18):
        O._anneau(L, dent, 0.075, 0.02, 0.008, (x, 0.005, 0.06), (0, math.pi / 2, 0), 32)
    fond = O._boite(L, gorge, (lx - 0.08, 0.012, 0.06), (0, -0.045, 0.064), 0.005)
    langue = _vide(L, (0, -0.07, 0.066))
    rose = _m('langue', (0.30, 0.012, 0.03), 0.3, 0, Coat_Weight=0.8)
    _grille(langue, rose, 10, 20, lambda u, v: ((u - .5) * 0.11 * (1 - v ** 4 * 0.8),
            -v * 0.33, 0.004 - 0.09 * max(0, v - 0.7) ** 2 * 5 + 0.012 * math.sin(math.pi * u)), epais=0.016, nom='langue')
    fer = M.metal('vieilor', 0.35)
    pos = Vector((0.31, -0.16, 0.115))
    for i in range(9):
        pos2 = pos + Vector((0.012 * i, -0.010 * i, -0.013 * i))
        O._anneau(R, fer, 0.017, 0.007, 0.006, pos2 - Vector((0.0, -0.17, 0)), (math.pi / 2, 0, (i % 2) * math.pi / 2), 16)
    cad = _vide(R, (0.40, -0.14, 0.0))
    O._boite(cad, fer, (0.09, 0.045, 0.08), (0, 0, 0.04), 0.014, 3)
    O._tube(cad, dent, [(-0.028, 0, 0.075), (-0.028, 0, 0.125), (0.01, 0, 0.15), (0.045, 0, 0.125)], 0.008, 24, 10)
    O._sphere(cad, _m('trou2', (0.003, 0.002, 0.001), 0.8), 0.012, (0, -0.022, 0.045), 10, 8, (1, 0.3, 1))
    feu = _lampe(L, (0, -0.16, 0.07), 0.4, (1.0, 0.3, 0.05), 0.03)
    braise = _grains(R, _lueur('etinc', (1.0, 0.3, 0.02), 14), g, 30, 0.004, ((-0.24, 0.24), (-0.24, -0.16), (0.11, 0.16)))
    _D[R.name] = dict(charn=charn, langue=langue, oeil=oeil, paup=paup, L=L, feu=feu, grains=braise, cad=cad, pupille=pupille)
    return R


def _ouvre(u):
    return _phase(u, 0.34, 0.55) * (1 - _phase(u, 0.80, 0.85))


def cadenas_action(R, n):
    d = _D[R.name]
    tremble = lambda u: _cloche(u, 0.12, 0.44) + 0.5 * _cloche(u, 0.84, 1.0)
    _anim(d['charn'], n, lambda u: Euler((-0.62 * _ouvre(u) - 0.09 * tremble(u) * abs(math.sin(u * 70)), 0, 0)), 'rotation_euler')
    _anim(d['L'], n, lambda u: Vector((0.009 * tremble(u) * math.sin(u * 113), 0.19, 0.06 + 0.012 * tremble(u) * abs(math.sin(u * 83)))))
    _anim(d['langue'], n, lambda u: Vector((1, 0.05 + 0.95 * _phase(u, 0.5, 0.68) * (1 - _phase(u, 0.74, 0.82)), 1)), 'scale')
    _anim(d['langue'], n, lambda u: Euler((0, 0.25 * math.sin(u * 30) * _ouvre(u), 0)), 'rotation_euler')
    for s, p in zip((-1, 1), d['paup']):
        _anim(p, n, lambda u: Vector((1, 1, 0.12 + 0.88 * (1 - _phase(u, 0.1, 0.28) * (1 - _phase(u, 0.9, 1.0))))), 'scale')
    _lum(d['oeil'], n, lambda u: 0.3 + 0.35 * _ouvre(u) + 0.25 * tremble(u))
    _energie(d['feu'], n, lambda u: 0.15 + 5 * _ouvre(u))
    _monte(d['grains'], n, random.Random(6), 0.35, 0.42, 1.0, 0.04)


# ---------------------------------------------------------------- 3. l'herbier : une fougère a bougé

def _fronde(parent, mat, tige, n_p, long_p, g, nom='fronde'):
    """Fronde de fougère le long de `tige` (liste de Vector dans le plan de la page)."""
    v, f = [], []
    O._tube_data(v, f, tige, [0.0052, 0.001], 6)
    n = len(tige)
    for k in range(1, n_p):
        u = k / n_p
        i = min(n - 2, int(u * (n - 1)))
        p = tige[i].lerp(tige[i + 1], u * (n - 1) - i)
        t = (tige[i + 1] - tige[i]).normalized()
        lat = t.cross(Vector((0, 0, 1))).normalized()
        lg = long_p * (1 - u) ** 0.6 * min(1, 0.4 + u * 3)
        for s in (-1, 1):
            d = (lat * s + t * 0.55).normalized()
            w = t.cross(Vector((0, 0, 1))).normalized()
            b = len(v)
            prof = [(0, .03), (.2, .15), (.35, .075), (.5, .13), (.65, .06), (.8, .085), (1.0, .003)]
            for a, l in prof:
                m = p + d * a * lg + Vector((0, 0, 0.010 * math.sin(a * 3) + 0.002))
                v += [m - t * l * lg, m + Vector((0, 0, 0.003)), m + t * l * lg]
            for j in range(len(prof) - 1):
                a = b + j * 3
                f += [(a, a + 1, a + 4, a + 3), (a + 1, a + 2, a + 5, a + 4)]
    return O._maille(nom, v, f, mat, parent, angle=60, recalc=False)


def _crosse(base, ang, long, courbure, z, n=40):
    """Tige qui part de `base` vers `ang` et s'enroule selon `courbure`."""
    p, a = Vector(base), ang
    r = [p.copy()]
    for i in range(1, n):
        u = i / (n - 1)
        a += courbure * u ** 2.2 / n * 3.2
        p += Vector((math.cos(a), math.sin(a), 0)) * long / (n - 1)
        r.append(Vector((p.x, p.y, z(u))))
    return r


def herbier():
    R = O._racine('herbier')
    g = random.Random(8)
    bois = M.bois('noyer', 'x')
    laiton = M.metal('laiton')
    # pupitre incliné
    for s in (-1, 1):
        O._tube(R, bois, [(s * 0.30, -0.20, 0.0), (s * 0.30, -0.16, 0.10)], [0.028, 0.018], 2, 12)
        O._tube(R, bois, [(s * 0.30, 0.18, 0.0), (s * 0.30, 0.16, 0.30)], [0.032, 0.020], 2, 12)
        for y in (-0.20, 0.18):
            O._sphere(R, laiton, 0.026, (s * 0.30, y, 0.022), 12, 8)
    T = _vide(R, (0, 0, 0.215), (0.52, 0, 0), 'plan')
    O._boite(T, bois, (0.84, 0.56, 0.030), (0, 0, -0.035), 0.012)
    O._boite(T, bois, (0.84, 0.035, 0.035), (0, -0.28, -0.008), 0.010)
    cuir = _m('cuir_vert', (0.016, 0.07, 0.04), 0.45, 0, Coat_Weight=0.25)
    O._boite(T, cuir, (0.80, 0.52, 0.012), (0, 0, -0.012), 0.005)
    papier = _peinture('herbier.png', (0.62, 0.48, 0.27), 0.85, 0, 0.15)
    blanc = M.uni('page_unie', (0.70, 0.55, 0.32), 0.85, 0, 0.3, 300)

    def page(s):
        def f(u, v):
            x = s * (0.004 + u * 0.375)
            h = 0.004 + 0.030 * math.sin(math.pi * min(1, u * 1.15)) ** 0.7 * (1 - u * 0.5)
            return (x, (v - .5) * 0.49, h)
        return f
    for s, mat in ((-1, papier), (1, blanc)):
        _grille(T, mat, 30, 12, page(s), (lambda u, v: (1 - u, v)) if s < 0 else None, 'page')
        for k in range(1, 6):
            O._boite(T, blanc, (0.375, 0.49, 0.0016), (s * 0.19, 0, -0.005 + k * 0.0018), 0.0)
    sec = _m('fougere_seche', (0.23, 0.12, 0.025), 0.7)
    sec2 = _m('fougere_olive', (0.11, 0.11, 0.022), 0.7)
    for base, a, l, c, m in (((-0.31, -0.19, 0), 1.45, 0.31, -0.7, sec), ((-0.16, -0.20, 0), 1.1, 0.33, 0.9, sec2),
                             ((-0.08, -0.10, 0), 2.1, 0.22, 0.6, sec)):
        _fronde(T, m, _crosse(base, a, l, c, lambda u: 0.040), 18, 0.062, g)
    # pages de droite : fleurs séchées et petites bandes
    fl = [_m('fleur%d' % i, c, 0.6) for i, c in enumerate(((0.30, 0.03, 0.07), (0.55, 0.28, 0.02), (0.08, 0.06, 0.22)))]
    for i, (x, y) in enumerate(((0.30, 0.15), (0.25, -0.15), (0.33, -0.01))):
        O._tube(T, sec2, [(x - 0.08, y - 0.07, 0.035), (x - 0.03, y - 0.02, 0.037), (x, y, 0.034)], 0.0028, 12, 6)
        for k in range(7):
            a = TAU * k / 7
            O._sphere(T, fl[i], 0.022, (x + math.cos(a) * 0.022, y + math.sin(a) * 0.022, 0.034), 10, 6,
                      (1, 0.62, 0.18))
        O._sphere(T, laiton, 0.009, (x, y, 0.040), 10, 6)
    for x, y, a in ((-0.29, -0.14, 0.2), (-0.19, -0.12, -0.5), (0.24, 0.10, 0.8)):
        O._boite(T, blanc, (0.07, 0.016, 0.002), (x, y, 0.047), 0.0005, 1, (0, 0, a))
    # la fougère vivante, page de droite : couchée et brune, puis elle se déroule, se dresse, salue
    vert = _m('fougere_vive', (0.16, 0.11, 0.02), 0.5, 0, Emission_Color=(0.18, 0.75, 0.08, 1), Emission_Strength=0.0)
    V = _vide(T, (0.005, -0.235, 0.030))
    mousse = M.uni('mousse', (0.08, 0.17, 0.015), 0.9, 0, 1.0, 90)
    for _ in range(70):
        O._sphere(T, mousse, g.uniform(0.006, 0.015), (0.005 + g.gauss(0, 0.022), -0.235 + g.gauss(0, 0.016), 0.028), 7, 5)
    for s in (-1, 1):
        O._boite(T, laiton, (0.030, 0.07, 0.026), (s * 0.402, -0.05, -0.006), 0.006)
    for base, a, l, c in (((0.17, -0.22, 0), 1.25, 0.24, -0.6), ((0.23, 0.02, 0), 2.0, 0.2, -0.8),
                          ((-0.24, 0.03, 0), 0.6, 0.2, 0.7)):
        _fronde(T, sec, _crosse(base, a, l, c, lambda u: 0.040), 14, 0.045, g)

    def tige(courb):
        return _crosse((0, 0, 0), 1.57, 0.44, courb, lambda u: 0.0)
    vive = _fronde(V, vert, tige(-0.5), 19, 0.120, random.Random(2), 'vive')
    lueur = _lampe(T, (0.12, -0.02, 0.15), 0.0, (0.45, 1.0, 0.25), 0.05)
    spores = _grains(T, _lueur('spore', (0.5, 1.0, 0.2), 8), g, 34, 0.0038, ((0.02, 0.24), (-0.14, 0.14), (0.06, 0.2)))
    _D[R.name] = dict(V=V, vive=vive, vert=vert, lum=lueur, grains=spores, tige=tige)
    return R


def _eveil(u):
    return _phase(u, 0.16, 0.48) * (1 - _phase(u, 0.80, 0.98))


def herbier_action(R, n):
    d = _D[R.name]
    V, vive = d['V'], d['vive']
    def forme(i):
        u = i / n
        courb = -0.5 - 3.6 * _cloche(u, 0.08, 0.36) + 0.9 * math.sin(u * 22) * _cloche(u, 0.4, 0.82)
        tmp = _fronde(V, d['vert'], d['tige'](courb), 19, 0.120, random.Random(2), 'tmp')
        pts = [v.co.copy() for v in tmp.data.vertices]
        me = tmp.data
        bpy.data.objects.remove(tmp)
        bpy.data.meshes.remove(me)
        return pts
    _formes(vive, n, forme)
    _anim(V, n, lambda u: Euler((0.05 + 1.15 * _eveil(u) + 0.12 * math.sin(u * 30) * _cloche(u, .5, .8), 0,
                                 0.22 * math.sin(u * 14) * _eveil(u))), 'rotation_euler')
    _lum(d['vert'], n, lambda u: 0.22 * _eveil(u))
    _energie(d['lum'], n, lambda u: 0.7 * _eveil(u))
    _monte(d['grains'], n, random.Random(9), 0.22, 0.3, 0.98)


# ---------------------------------------------------------------- 4. la cape d'étoiles

def cape():
    R = O._racine('cape')
    g = random.Random(4)
    bois, or_ = M.bois('acajou', 'z'), M.metal('laiton')
    lin = M.uni('lin', (0.55, 0.40, 0.22), 0.85, 0, 0.6, 300)
    for i in range(3):
        a = TAU * i / 3 - math.pi / 2
        d = Vector((math.cos(a), math.sin(a), 0))
        O._tube(R, bois, [Vector((0, 0, 0.30)), d * 0.13 + Vector((0, 0, 0.10)), d * 0.24 + Vector((0, 0, 0.025)),
                          d * 0.29 + Vector((0, 0, 0.055))], [0.028, 0.02, 0.018, 0.012], 20, 10)
    O._tour(R, bois, [(0.035, 0.28), (0.022, 0.34), (0.034, 0.50), (0.018, 0.58), (0.030, 0.9), (0.020, 0.95)], 20)
    O._tour(R, lin, [(0.05, 0.93), (0.12, 0.96), (0.105, 1.08), (0.13, 1.22), (0.17, 1.33), (0.15, 1.40),
                     (0.07, 1.445), (0.045, 1.46), (0.043, 1.52), (0.001, 1.525)], 32, ech=(1, 0.65, 1))
    O._tour(R, bois, [(0.05, 1.52), (0.052, 1.535), (0.018, 1.55), (0.014, 1.58), (0.038, 1.615), (0.001, 1.655)], 20)
    drap = _peinture('broderie.png', (0.012, 0.018, 0.085), 0.55, 0, 0.5, 0.28, (0.16, 0.5),
                     Sheen_Weight=1.0, Sheen_Tint=(0.18, 0.34, 1.0, 1), Sheen_Roughness=0.35)
    # le velours reste bleu de nuit même dans l'ombre : on ajoute du bleu à la broderie
    nt = drap.node_tree
    b_ = nt.nodes['Principled BSDF']
    for nom_, ajout in (('Base Color', (0.004, 0.022, 0.14, 1)), ('Emission Color', (0.004, 0.030, 0.22, 1))):
        if b_.inputs[nom_].is_linked:
            src = b_.inputs[nom_].links[0].from_socket
            mx = nt.nodes.new('ShaderNodeMix')
            mx.data_type, mx.blend_type = 'RGBA', 'ADD'
            mx.inputs[0].default_value = 1.0
            nt.links.new(src, mx.inputs[6])
            mx.inputs[7].default_value = ajout
            nt.links.new(mx.outputs[2], b_.inputs[nom_])
    doublure = _m('doublure', (0.23, 0.006, 0.035), 0.38, 0, Sheen_Weight=0.8, Sheen_Tint=(1.0, 0.3, 0.35, 1))

    def point(u, v, t, dr=0.0):
        """u : tour (ouvert devant), v : 0 aux épaules, 1 au bout de la traîne ; t : temps."""
        ouv = 0.10 + 0.50 * _doux(v * 1.15) ** 1.5
        a = -math.pi / 2 + ouv / 2 + u * (TAU - ouv)
        h = min(1.0, v / 0.86)                                     # la partie qui pend
        sol = max(0.0, (v - 0.86) / 0.14)                          # ce qui traîne par terre
        r = 0.090 + 0.200 * min(1, h * 7) ** 0.6 - 0.085 * math.sin(math.pi * min(1, max(0, h - 0.12) / 0.60)) + 0.30 * h ** 2.6 + 0.17 * sol * (1 + 0.7 * max(0, math.sin(a)))
        s = math.sin(a * 8 + 1.7 * math.sin(a * 2.3))
        pli = (0.012 + 0.095 * h ** 1.2) * math.copysign(abs(s) ** 0.6, s) * min(1, h * 4) * (1 - 0.6 * sol)
        # la bourrasque : un pan se soulève largement
        souffle = _cloche(t, 0.08, 0.92)
        cote = max(0.0, math.cos(a + 0.35)) ** 2                   # côté droit vu de face
        gonfle = 0.34 * souffle * cote * h ** 2
        onde = 0.030 * h ** 1.4 * math.sin(a * 3 - TAU * 2 * t + h * 5)
        r += pli + onde + gonfle + dr
        z = 1.43 - 1.41 * h ** 1.04 + 0.012 * max(0, s) * sol + 0.30 * souffle * cote * h ** 3 * (1 + 0.25 * math.sin(TAU * 3 * t))
        return Vector((r * math.cos(a), r * math.sin(a) * (0.62 + 0.26 * h), max(0.012, z)))
    nu, nv = 150, 64
    ext = _grille(R, drap, nu, nv, lambda u, v: point(u, v, 0), lambda u, v: (u * 2.4, (1 - v) * 1.45), 'cape')
    int_ = _grille(R, doublure, nu, nv, lambda u, v: point(u, v, 0, -0.009), nom='doublure')

    def revers(s, k, v, t):
        """Le devant retourné : il montre la doublure."""
        u = 0.002 if s < 0 else 0.998
        p = point(u, v, t, 0.006)
        q = point(u + (-s) * 0.040 * k, v, t, 0.006 + 0.028 * math.sin(math.pi * min(1, k * 0.9)))
        larg = min(1.0, v * 3.0)
        return p.lerp(q, larg) + Vector((0, -0.012 * k, 0))
    rev = []
    for s in (-1, 1):
        o = _grille(R, doublure, 8, 60, lambda k, v, s=s: revers(s, k, v * 0.9, 0), nom='revers', epais=0.004)
        rev.append((o, s))
    galons = []
    for nom, f, n_, e in (('g0', lambda k, t: point(0.002, k, t, 0.012), 60, 0.012),
                          ('g1', lambda k, t: point(0.998, k, t, 0.012), 60, 0.012),
                          ('r0', lambda k, t: revers(-1, 1.0, k * 0.9, t), 50, 0.009),
                          ('r1', lambda k, t: revers(1, 1.0, k * 0.9, t), 50, 0.009),
                          ('ourlet', lambda k, t: point(k, 0.998, t, 0.004), 180, 0.013),
                          ('frise', lambda k, t: point(k, 0.90, t, 0.014) + Vector((0, 0, 0.012 * abs(math.sin(k * 90)))), 240, 0.005)):
        o = O._tube(R, or_, [f(i / (n_ - 1), 0) for i in range(n_)], e, n_, 8, nom)
        galons.append((o, f, n_, e))
    # pèlerine à bord festonné
    def pel(u, v, dr=0.0):
        return point(u, v * (0.22 + 0.025 * abs(math.sin(u * 28))), 0, 0.026 + 0.016 * math.sin(u * 60) * v + dr)
    _grille(R, drap, 120, 14, pel, lambda u, v: (u * 2.4, v * 0.4), 'pelerine', 0.006)
    O._tube(R, or_, [pel(i / 160, 1.0, 0.004) for i in range(161)], 0.010, 240, 8, 'galon')
    O._tube(R, or_, [point(i / 60, 0.005, 0, 0.030) for i in range(61)], 0.018, 100, 10, 'col')
    _grille(R, drap, 40, 12, lambda u, v: (math.cos(math.pi * u) * (0.18 - 0.06 * v),
            0.07 + math.sin(math.pi * u) * (0.10 + 0.08 * math.sin(math.pi * v)), 1.48 - 0.22 * v * math.sin(math.pi * u) - 0.04 * (1 - math.sin(math.pi * u))),
            lambda u, v: (u, v * 0.4), 'capuche', 0.012)
    O._tube(R, or_, [(math.cos(math.pi * i / 30) * 0.182, 0.07 + math.sin(math.pi * i / 30) * 0.10,
                      1.485 - 0.04 * (1 - math.sin(math.pi * i / 30))) for i in range(31)], 0.010, 60, 8)
    ag = Vector((0, -0.135, 1.375))
    for s_ in (-1, 1):
        O._anneau(R, or_, 0.036, 0.012, 0.011, ag + Vector((s_ * 0.042, 0, 0)), (math.pi / 2, 0, 0), 24)
    saphir = _lueur('saphir', (0.1, 0.35, 1.0), 2.0, (0.0, 0.02, 0.2))
    O._sphere(R, saphir, 0.032, ag + Vector((0, -0.012, 0)), 10, 8, (1, 0.6, 1.2))
    O._tube(R, or_, [ag + Vector((-0.07, 0, -0.01)), ag + Vector((0, -0.05, -0.13)), ag + Vector((0.07, 0, -0.01))], 0.005, 30, 6)

    # cinq constellations brodées qui s'allument l'une après l'autre
    def etoile(m, r):
        pts = [((r if k % 2 == 0 else r * 0.25) * (1 if k % 4 == 0 else 0.6 if k % 2 == 0 else 1) * math.sin(TAU * k / 16),
                (r if k % 2 == 0 else r * 0.25) * (1 if k % 4 == 0 else 0.6 if k % 2 == 0 else 1) * math.cos(TAU * k / 16))
               for k in range(16)]
        return _extrude(R, m, pts, 0.006, 'etoile', 0.0)
    plans = (
        [(0.045, 0.34), (0.085, 0.43), (0.055, 0.53), (0.115, 0.60)],
        [(0.955, 0.36), (0.905, 0.45), (0.950, 0.55), (0.890, 0.60)],
        [(0.085, 0.70), (0.150, 0.66), (0.170, 0.78), (0.100, 0.81), (0.055, 0.74)],
        [(0.915, 0.70), (0.855, 0.74), (0.890, 0.82), (0.945, 0.80)],
        [(0.120, 0.26), (0.170, 0.37), (0.205, 0.50), (0.185, 0.88)],
    )
    consts = []
    for k, pl in enumerate(plans):
        m = _lueur('const%d' % k, (0.12, 0.55, 1.0) if k % 2 else (1.0, 0.55, 0.06), 0.4, (0.5, 0.33, 0.08))
        ml = _lueur('fil%d' % k, (0.12, 0.55, 1.0) if k % 2 else (1.0, 0.50, 0.04), 0.2, (0.3, 0.2, 0.05))
        et = [(etoile(m, 0.072 if i % 2 == 0 else 0.050), u, v) for i, (u, v) in enumerate(pl)]
        fils = []
        for (u0, v0), (u1, v1) in zip(pl, pl[1:]):
            chemin = lambda t, u0=u0, v0=v0, u1=u1, v1=v1: [point(u0 + (u1 - u0) * i / 12, v0 + (v1 - v0) * i / 12, t, 0.018) for i in range(13)]
            fils.append((O._tube(R, ml, chemin(0), 0.0065, 13, 6, 'fil'), chemin))
        consts.append((m, ml, et, fils))
    _D[R.name] = dict(ext=ext, int=int_, rev=rev, revers=revers, consts=consts, point=point, galons=galons, nu=nu, nv=nv,
                      poudre=_grains(R, _lueur('poudre', (1.0, 0.70, 0.22), 7), g, 60, 0.0055,
                                     ((-0.5, 0.5), (-0.45, -0.28), (0.1, 1.2))))
    return R


def cape_action(R, n):
    d = _D[R.name]
    point, revers = d['point'], d['revers']
    nu, nv = d['nu'], d['nv']
    for o, dr in ((d['ext'], 0.0), (d['int'], -0.009)):
        _formes(o, n, lambda i: [point(a / nu, b / nv, i / n, dr) for b in range(nv + 1) for a in range(nu + 1)])
    for o, s in d['rev']:
        _formes(o, n, lambda i: [revers(s, a / 8, b / 60 * 0.9, i / n) for b in range(61) for a in range(9)])
    for o, f, n_, e in d['galons']:
        def forme(i):
            v, fa = [], []
            O._tube_data(v, fa, [f(k / (n_ - 1), i / n) for k in range(n_)], e, 8)
            return v
        _formes(o, n, forme)
    for k, (m, ml, et, fils) in enumerate(d['consts']):
        a = 0.02 + k * 0.165
        allume = lambda t, a=a: _phase(t, a, a + 0.10) * (1 - _phase(t, 0.93, 1.0))
        eclat = lambda t, a=a: _cloche(t, a, a + 0.22)
        _lum(m, n, lambda t: 0.10 + 2.0 * allume(t) + 2.5 * eclat(t))
        _lum(ml, n, lambda t: 0.05 + 2.2 * allume(t))
        for e, u, v in et:
            def pos(t, u=u, v=v):
                return point(u, v, t, 0.022)
            _anim(e, n, pos)
            _anim(e, n, lambda t: (lambda c: Vector((c.x, c.y * 1.4, 0)).to_track_quat('-Y', 'Z').to_euler())(pos(t)),
                  'rotation_euler')
            _anim(e, n, lambda t: Vector((1, 1, 1)) * (0.55 + 0.45 * allume(t) + 0.7 * eclat(t)), 'scale')
        for o, chemin in fils:
            def forme(i):
                v, fa = [], []
                O._tube_data(v, fa, chemin(i / n), 0.0065, 6)
                return v
            _formes(o, n, forme)
    _monte(d['poudre'], n, random.Random(12), 0.30, 0.0, 1.0)


# ---------------------------------------------------------------- 5. la carte au trésor

CHEMIN = [(310, 725), (345, 694), (440, 675), (465, 630), (450, 590), (480, 560), (560, 560), (650, 575), (720, 545),
          (750, 480), (800, 455), (880, 465), (950, 487), (1005, 460), (1030, 390), (1095, 370), (1130, 345),
          (1090, 290), (1100, 245), (1135, 225), (1190, 212)]


def carte():
    R = O._racine('carte-tresor')
    g = random.Random(21)
    W, H, inc = 0.90, 0.60, 0.80
    P = _vide(R, (0, 0.02, 0.33), (inc - math.pi / 2, 0, 0), 'plan')   # plan local : x à droite, z vers le haut

    def surf(x, z, lev=0.0):
        ride = 0.010 * noise.noise(Vector((x * 7, z * 7, 0.3))) + 0.022 * (abs(x) / (W / 2)) ** 6
        return Vector((x, -ride - lev, z))

    def uvpt(px, py, lev=0.0):
        return surf((px / 1536 - .5) * W, (.5 - py / 1024) * H, lev)

    def bord(u, v):
        x, z = (u - .5) * W, (v - .5) * H
        if u in (0, 1):
            x += 0.010 * noise.noise(Vector((z * 25, u, 1)))
        if v in (0, 1):
            z += 0.018 * noise.noise(Vector((x * 22, v, 2))) + 0.006 * noise.noise(Vector((x * 90, v, 3)))
        return surf(x, z)
    papier = _peinture('carte.png', (0.55, 0.33, 0.11), 0.75, 0, 0.25)
    dos = M.uni('parchemin', (0.45, 0.25, 0.08), 0.8, 0, 0.8, 35)
    _grille(P, papier, 90, 60, bord, nom='carte', epais=0.003)
    for s in (-1, 1):                                    # les deux rouleaux
        v, f = [], []
        n_, m_ = 90, 30
        for j in range(m_ + 1):
            z = (j / m_ - .5) * H * 1.02 + 0.008 * noise.noise(Vector((j * 0.7, s, 0)))
            for i in range(n_ + 1):
                a = i / n_ * TAU * 2.6
                r = 0.058 - 0.040 * i / n_ + 0.002 * noise.noise(Vector((a, j * 0.3, s)))
                v.append(Vector((s * (W / 2 + r * math.sin(a)), -0.022 - 0.058 + r * math.cos(a), z)))
        for j in range(m_):
            for i in range(n_):
                a = j * (n_ + 1) + i
                f.append((a, a + 1, a + n_ + 2, a + n_ + 1))
        O._maille('rouleau', v, f, dos, P, angle=60, recalc=False)
    laiton = M.metal('laiton')
    bois = M.bois('noyer', 'x')
    O._boite(R, bois, (1.06, 0.20, 0.035), (0, -0.16, 0.0175), 0.012)
    O._boite(R, bois, (0.96, 0.03, 0.04), (0, -0.20, 0.052), 0.010)
    for s in (-1, 1):
        O._tube(R, bois, [(s * 0.33, -0.10, 0.03), (s * 0.30, 0.20, 0.50)], 0.016, 2, 10)
        O._tube(R, bois, [(s * 0.33, 0.33, 0.01), (s * 0.30, 0.20, 0.50)], 0.016, 2, 10)
        O._sphere(R, laiton, 0.022, (s * 0.30, 0.20, 0.50), 12, 8)
    # les pas d'or
    chemin = O._catmull([uvpt(x, y, 0.008) for x, y in CHEMIN], 60)
    pas = []
    for i in range(20):
        k = 1 + i * 3
        t = (chemin[k + 1] - chemin[k - 1]).normalized()
        lat = t.cross(Vector((0, -1, 0))).normalized() * (0.010 if i % 2 else -0.010)
        e = _vide(P, chemin[k] + lat)
        m = _lueur('pas%d' % i, (1.0, 0.30, 0.0), 2.2, (0.6, 0.25, 0.0))
        e.rotation_euler = (0, math.atan2(t.x, t.z), 0)
        O._sphere(e, m, 0.012, (0, 0, 0.004), 10, 8, (0.75, 0.35, 1.25))
        O._sphere(e, m, 0.007, (0, 0, -0.016), 8, 6, (0.9, 0.5, 1.0))
        pas.append(e)
    # la croix, le coffre et son or
    X = uvpt(1232, 198, 0.012)
    croix = _vide(P, X)
    rouge = _lueur('croix', (1.0, 0.06, 0.01), 0.8, (0.6, 0.01, 0.0))
    for s in (-1, 1):
        O._tube(croix, rouge, [(-0.034, 0, -0.034 * s), (0.034, 0, 0.034 * s)], [0.006, 0.012, 0.006], 10, 8)
    C = _vide(P, X)
    coffre = _vide(C, (0, -0.075, 0), (math.pi / 2 - inc, 0, -0.15), 'coffre')
    b2 = M.bois('acajou', 'x')
    or_ = _m('or_vif', (1.0, 0.66, 0.15), 0.18, 1)
    O._boite(coffre, b2, (0.15, 0.095, 0.07), (0, 0, 0.035), 0.008)
    couv = _vide(coffre, (0, 0.047, 0.07))
    O._tour(couv, b2, [(0.047, -0.075), (0.047, 0.075)], 24, (0, -0.047, 0), rot=(0, math.pi / 2, 0))
    for x in (-0.055, 0.055):
        O._boite(coffre, or_, (0.014, 0.100, 0.074), (x, 0, 0.036), 0.002)
        O._anneau(couv, or_, 0.049, 0.014, 0.004, (x, -0.047, 0), (0, math.pi / 2, 0), 32)
    O._boite(coffre, or_, (0.028, 0.008, 0.032), (0, -0.050, 0.060), 0.004)
    for _ in range(45):
        O._sphere(coffre, or_, 0.014, (g.uniform(-0.062, 0.062), g.uniform(-0.035, 0.035), 0.066 + g.uniform(0, 0.014)), 10, 6, (1, 1, 0.35))
    feu = _lampe(coffre, (0, -0.01, 0.13), 0.0, (1.0, 0.68, 0.2), 0.03)
    eclats = _grains(P, _lueur('eclat', (1.0, 0.72, 0.2), 14), g, 40, 0.0045,
                     ((X.x - 0.09, X.x + 0.09), (X.y - 0.16, X.y - 0.07), (X.z + 0.03, X.z + 0.09)))
    _D[R.name] = dict(pas=pas, croix=croix, rouge=rouge, C=C, couv=couv, feu=feu, grains=eclats)
    return R


def carte_action(R, n):
    d = _D[R.name]
    for i, e in enumerate(d['pas']):
        a = 0.05 + i * 0.022
        _anim(e, n, lambda u, a=a: Vector((1, 1, 1)) * (0.0003 if u < a or u > 0.95 else
                                                        1.0 + 0.8 * _cloche(u, a, a + 0.09)), 'scale')
    sort = lambda u: _phase(u, 0.50, 0.62) * (1 - _phase(u, 0.88, 0.97))
    _anim(d['C'], n, lambda u: Vector((1, 1, 1)) * max(0.0003, sort(u) + 0.25 * _cloche(u, 0.58, 0.70)), 'scale')
    _anim(d['couv'], n, lambda u: Euler((-1.9 * _phase(u, 0.62, 0.70) * (1 - _phase(u, 0.86, 0.90)), 0, 0)), 'rotation_euler')
    _anim(d['croix'], n, lambda u: Vector((1, 1, 1)) * (1 + 0.5 * _cloche(u, 0.47, 0.60)), 'scale')
    _lum(d['rouge'], n, lambda u: 0.8 + 6 * _cloche(u, 0.46, 0.64))
    _energie(d['feu'], n, lambda u: 2.0 * _phase(u, 0.62, 0.70) * (1 - _phase(u, 0.86, 0.92)))
    _monte(d['grains'], n, random.Random(13), 0.18, 0.64, 0.95, 0.03)


# ---------------------------------------------------------------- 6. la longue-vue

def longue_vue():
    R = O._racine('longue-vue')
    laiton, vieux = M.metal('laiton', 0.2), M.metal('vieilor', 0.3)
    bois = M.bois('acajou', 'z')
    cuir = M.uni('cuir_lv', (0.16, 0.042, 0.012), 0.4, 0, 0.9, 130, Coat_Weight=0.3)
    H = 0.62
    for i in range(3):
        a = TAU * i / 3 + math.pi / 2 + 0.25
        d = Vector((math.cos(a), math.sin(a), 0))
        haut, bas = d * 0.055 + Vector((0, 0, H - 0.08)), d * 0.34 + Vector((0, 0, 0.07))
        O._tube(R, bois, [haut, bas], [0.034, 0.024], 2, 14)
        for t, r in ((0.02, 0.039), (0.52, 0.034), (0.98, 0.029)):
            c = haut.lerp(bas, t)
            O._tube(R, laiton, [c - (bas - haut).normalized() * 0.022, c + (bas - haut).normalized() * 0.022], r, 2, 14)
        O._tube(R, laiton, [bas, d * 0.375 + Vector((0, 0, 0.006))], [0.022, 0.001], 2, 12)
        O._tube(R, vieux, [haut.lerp(bas, 0.52), Vector((0, 0, 0.30))], 0.008, 2, 8)
    O._tour(R, laiton, [(0.03, 0.24), (0.02, 0.28), (0.032, 0.30), (0.018, 0.33), (0.022, H - 0.10), (0.085, H - 0.085),
                        (0.085, H - 0.05), (0.04, H - 0.03), (0.022, H + 0.005)], 28)
    tete = _vide(R, (0, 0, H), nom='tete')
    O._tube(tete, laiton, [(0, -0.09, 0.115), (0, -0.085, 0.03), (0, 0, 0.0), (0, 0.085, 0.03), (0, 0.09, 0.115)], 0.017, 30, 10)
    el = _vide(tete, (0, 0, 0.115), nom='el')          # le tube : axe local x, objectif vers +x
    ry = (0, math.pi / 2, 0)
    for y in (-0.09, 0.09):
        O._sphere(el, laiton, 0.030, (0, y, 0), 18, 12, (1, 0.6, 1))

    def troncon(par, x0, x1, r, mat):
        O._tour(par, mat, [(r * 0.96, 0), (r, 0.006), (r, x1 - x0 - 0.006), (r * 0.96, x1 - x0)], 40, (x0, 0, 0), rot=ry)
        for x, e in ((x0 + 0.010, 0.012), (x1 - 0.010, 0.012)):
            O._anneau(par, laiton, r * 1.05, e * 1.6, r * 0.10, (x, 0, 0), ry, 40)
    troncon(el, -0.12, 0.30, 0.082, cuir)
    O._tour(el, laiton, [(0.084, 0), (0.092, 0.01), (0.102, 0.06), (0.108, 0.075), (0.108, 0.095), (0.094, 0.098)], 40,
            (0.29, 0, 0), rot=ry, fond=False)
    lentille = _lueur('lentille', (0.05, 0.35, 0.55), 0.35, (0.01, 0.06, 0.12))
    O._sphere(el, lentille, 0.096, (0.355, 0, 0), 36, 16, (0.28, 1, 1))
    coulisses = []
    x = -0.12
    for i, (r, lg) in enumerate(((0.060, 0.20), (0.045, 0.18), (0.033, 0.16))):
        c = _vide(el, (0, 0, 0))
        troncon(c, x - lg, x + 0.02, r, laiton if i < 2 else vieux)
        coulisses.append((c, lg))
        x -= lg
    oeil = _vide(coulisses[-1][0], (x, 0, 0))
    for par in (oeil,):
        O._tour(par, vieux, [(0.030, 0), (0.046, 0.012), (0.048, 0.035), (0.032, 0.045)], 28, (-0.045, 0, 0), rot=ry)
    # éclat dans l'objectif : une étoile à quatre branches
    m = _lueur('eclat_lv', (0.75, 0.9, 1.0), 12)
    pts = [((1 if k % 2 == 0 else 0.07) * math.sin(TAU * k / 8), (1 if k % 2 == 0 else 0.07) * math.cos(TAU * k / 8)) for k in range(8)]
    et = _vide(el, (0.40, -0.04, 0.03))
    e = _extrude(et, m, [(a * 0.14, b * 0.14) for a, b in pts], 0.002, 'etoile', 0.0)
    O._sphere(et, m, 0.012, (0, 0, 0), 10, 8)
    L = _lampe(el, (0.46, -0.05, 0.02), 0.0, (0.6, 0.8, 1.0), 0.02)
    for c, lg in coulisses:
        c.location = (0, 0, 0)
    _D[R.name] = dict(tete=tete, el=el, coul=coulisses, et=et, L=L)
    return R


def longue_vue_action(R, n):
    d = _D[R.name]
    # repliée, elle s'étire tube par tube, cherche à gauche, à droite, trouve : éclat
    rentre = []
    for i, (c, lg) in enumerate(d['coul']):
        f = lambda u, i=i: 1 - _phase(u, 0.06 + 0.08 * i, 0.17 + 0.08 * i) * (1 - _phase(u, 0.80 + 0.03 * (2 - i), 0.90 + 0.03 * (2 - i)))
        rentre.append((f, lg))
        # chaque tube glisse dans le précédent (les décalages s'ajoutent)
        _anim(c, n, lambda u, i=i: Vector((sum(g(u) * (l - 0.015) for g, l in rentre[:i + 1]), 0, 0)))
    cherche = lambda u: 0.55 * math.sin(TAU * _phase(u, 0.30, 0.62)) * (1 if 0.3 < u < 0.62 else 0)
    _anim(d['tete'], n, lambda u: Euler((0, 0, -0.25 + cherche(u) - 0.35 * _phase(u, 0.6, 0.68) * (1 - _phase(u, 0.9, 1.0)))),
          'rotation_euler')
    _anim(d['el'], n, lambda u: Euler((0, -0.30 - 0.20 * _phase(u, 0.6, 0.68) * (1 - _phase(u, 0.9, 1.0)), 0)), 'rotation_euler')
    ec = lambda u: _cloche(u, 0.64, 0.82)
    _anim(d['et'], n, lambda u: Vector((1, 1, 1)) * max(0.0003, ec(u)), 'scale')
    _anim(d['et'], n, lambda u: Euler((0, 1.6 * _phase(u, 0.64, 0.82), 0)), 'rotation_euler')
    _energie(d['L'], n, lambda u: 3.0 * ec(u))


# ---------------------------------------------------------------- 7. le scaphandre au hublot vert

def scaphandre():
    R = O._racine('scaphandre')
    g = random.Random(31)
    cuivre = _m('cuivre', (0.6, 0.2, 0.08), 0.32, 1)
    nt = cuivre.node_tree
    N, L_ = nt.nodes.new, nt.links.new
    tc = N('ShaderNodeTexCoord')
    br = N('ShaderNodeTexNoise')
    br.inputs['Scale'].default_value, br.inputs['Detail'].default_value, br.inputs['Roughness'].default_value = 7, 8, 0.68
    L_(tc.outputs['Object'], br.inputs['Vector'])
    rp = N('ShaderNodeValToRGB')
    el = rp.color_ramp.elements
    el.new(0.5)
    el.new(0.6)
    for e, (pp, c) in zip(el, ((0.36, (0.20, 0.06, 0.025)), (0.47, (0.72, 0.27, 0.10)), (0.56, (0.45, 0.20, 0.07)), (0.66, (0.06, 0.26, 0.19)))):
        e.position, e.color = pp, (*c, 1)
    L_(br.outputs['Fac'], rp.inputs['Fac'])
    b = nt.nodes['Principled BSDF']
    L_(rp.outputs['Color'], b.inputs['Base Color'])
    bp = N('ShaderNodeBump')
    bp.inputs['Strength'].default_value, bp.inputs['Distance'].default_value = 0.35, 0.004
    L_(br.outputs['Fac'], bp.inputs['Height'])
    L_(bp.outputs['Normal'], b.inputs['Normal'])
    laiton = M.metal('vieilor', 0.24)
    C = Vector((0, 0, 0.50))
    O._boite(R, M.bois('noyer', 'x'), (0.66, 0.46, 0.05), (0, 0, 0.025), 0.016)
    # plastron en col, évasé
    O._tour(R, cuivre, [(0.36, 0.05), (0.365, 0.075), (0.33, 0.12), (0.27, 0.165), (0.20, 0.20), (0.185, 0.25)], 64, ech=(1, 0.74, 1))
    for a in range(12):
        t = TAU * a / 12 + 0.13
        O._sphere(R, laiton, 0.024, (0.325 * math.cos(t), 0.325 * 0.74 * math.sin(t), 0.122), 14, 10, (1, 1, 0.75))
    for z, r, h in ((0.075, 0.362, 0.022), (0.25, 0.195, 0.05), (0.285, 0.215, 0.018)):
        o = O._anneau(R, laiton, r, h, 0.018, (0, 0, z), seg=64)
        if z < 0.1:
            o.scale = (1, 0.74, 1)
    O._sphere(R, cuivre, 0.245, C, 56, 36)

    def hublot(dirz, r, vert_mat, grille):
        d = Vector(dirz).normalized()
        P = _vide(R, C + d * 0.228)
        P.rotation_euler = d.to_track_quat('-Y', 'Z').to_euler()     # face locale : -Y
        O._tour(P, laiton, [(r * 1.34, 0), (r * 1.36, 0.022), (r * 1.22, 0.048), (r * 1.02, 0.052), (r * 0.96, 0.03)], 48,
                rot=(math.pi / 2, 0, 0), fond=False)
        O._sphere(P, vert_mat, r, (0, -0.012, 0), 40, 18, (1, 0.34, 1))
        for k in range(8):
            t = TAU * k / 8 + 0.39
            O._sphere(P, laiton, r * 0.10, (math.cos(t) * r * 1.20, -0.050, math.sin(t) * r * 1.20), 10, 8)
        if grille:
            for x in (-0.4, 0.4):
                for vert in (False, True):
                    pts = []
                    for i in range(9):
                        w = (i / 8 * 2 - 1) * math.sqrt(1 - x * x) * r
                        dy = -0.050 - 0.028 * math.sqrt(max(0, 1 - (w / r) ** 2))
                        pts.append((x * r, dy, w) if vert else (w, dy, x * r))
                    O._tube(P, laiton, pts, 0.008, 18, 8)
        return P
    # le hublot de face : verre vert éclairé de l'intérieur, le poisson passe devant la lueur
    vert = _m('vert', (0.0, 0.10, 0.05), 0.04, 0, Emission_Color=(0.0, 0.75, 0.30, 1), Emission_Strength=0.5)
    nt = vert.node_tree
    N, L_ = nt.nodes.new, nt.links.new
    tc = N('ShaderNodeTexCoord')
    br = N('ShaderNodeTexNoise')
    br.inputs['Scale'].default_value, br.inputs['Distortion'].default_value = 9, 2.0
    L_(tc.outputs['Object'], br.inputs['Vector'])
    rp = N('ShaderNodeValToRGB')
    rp.color_ramp.elements[0].position, rp.color_ramp.elements[0].color = 0.38, (0.0, 0.10, 0.07, 1)
    rp.color_ramp.elements[1].position, rp.color_ramp.elements[1].color = 0.68, (0.04, 0.85, 0.30, 1)
    L_(br.outputs['Fac'], rp.inputs['Fac'])
    L_(rp.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Emission Color'])
    P = hublot((0, -1, 0.08), 0.128, vert, False)
    petit = _lueur('vert2', (0.0, 0.5, 0.25), 0.35, (0.0, 0.06, 0.04))
    for s_ in (-1, 1):
        hublot((s_ * 0.92, -0.40, 0.05), 0.062, petit, True)
    hublot((0, -0.05, 1), 0.085, petit, True)
    O._tube(P, laiton, [(-0.165, -0.02, -0.06), (-0.165, -0.02, 0.06)], 0.018, 2, 12)
    for s_ in (-1, 1):
        a_ = C + Vector((s_ * 0.17, -0.16, -0.075))
        O._tube(R, laiton, [a_, a_ + Vector((s_ * 0.025, -0.045, -0.005))], [0.028, 0.028], 2, 14)
        O._sphere(R, cuivre, 0.020, a_ + Vector((s_ * 0.03, -0.052, -0.006)), 12, 8)
    # le poisson-clown (orange, trois bandes blanches, nageoires bordées), les bulles
    poisson = _vide(P, (0, -0.062, 0))
    orange = _lueur('poisson', (1.0, 0.17, 0.0), 0.75, (0.6, 0.10, 0.0))
    blanc = _lueur('bande', (0.75, 0.85, 1.0), 0.55, (0.8, 0.85, 0.9))
    noir = _m('liser', (0.004, 0.002, 0.002), 0.25)
    rx, rz = 0.070, 0.046

    def corps_p(u, v):
        x = (u * 2 - 1) * rx
        h = math.sin(math.pi * u) ** 0.65 * (0.75 + 0.25 * u)
        a = TAU * v
        return Vector((x, 0.016 * h * math.sin(a), rz * h * math.cos(a)))
    for i0, i1, m_ in ((0, 7, orange), (7, 10, blanc), (10, 16, orange), (16, 20, blanc), (20, 27, orange), (27, 30, blanc), (30, 32, orange)):
        _grille(poisson, m_, i1 - i0, 24, lambda u, v, i0=i0, i1=i1: corps_p((i0 + (i1 - i0) * u) / 32, v), nom='corps_poisson')
    for i in (7, 10, 16, 20, 27, 30):
        O._tube(poisson, noir, [corps_p(i / 32, k / 24) for k in range(25)], 0.0022, 30, 6)
    queue = _vide(poisson, (-rx + 0.004, 0, 0))

    def nageoire(par, contour, pos=(0, 0, 0)):
        _extrude(par, orange, contour, 0.004, 'nageoire', 0.0, pos)
        O._tube(par, noir, [Vector((x, 0, z)) + Vector(pos) for x, z in contour[1:]], 0.0028, 24, 6)
    nageoire(queue, [(0.006, 0.006), (-0.030, 0.040), (-0.048, 0.022), (-0.046, -0.022), (-0.030, -0.040), (0.006, -0.006)])
    nageoire(poisson, [(-0.028, 0.030), (-0.040, 0.066), (-0.010, 0.068), (0.018, 0.043)])
    nageoire(poisson, [(-0.026, -0.030), (-0.038, -0.060), (-0.004, -0.056), (0.006, -0.038)])
    nageoire(poisson, [(0.004, -0.006), (-0.026, -0.022), (-0.020, 0.004), (0.006, 0.008)], (0.012, -0.018, -0.006))
    O._sphere(poisson, blanc, 0.012, (0.046, -0.013, 0.010), 14, 10, (1, 0.5, 1))
    O._sphere(poisson, noir, 0.007, (0.049, -0.020, 0.010), 10, 8, (1, 0.6, 1))
    O._tube(poisson, noir, [(0.066, -0.008, -0.008), (0.056, -0.013, -0.014), (0.046, -0.015, -0.012)], 0.0022, 8, 5)
    bulle = _m('bulle', (0.8, 1.0, 0.95), 0.02, 0, Transmission_Weight=1.0, IOR=1.25,
               Emission_Color=(0.3, 1.0, 0.7, 1), Emission_Strength=0.35)
    bulles = _grains(R, bulle, g, 22, 0.014, ((-0.16, 0.16), (-0.33, -0.27), (0.50, 0.62)), 'bulle')
    for i in range(3):
        bulles += _grains(R, bulle, g, 5, 0.012, ((-0.07, 0.07), (-0.12, 0.02), (0.76, 0.80)), 'bulle')
    feu = _lampe(R, (0, -0.36, 0.52), 0.8, (0.15, 1.0, 0.5), 0.08)
    _D[R.name] = dict(poisson=poisson, queue=queue, bulles=bulles, vert=vert, feu=feu)
    return R


def scaphandre_action(R, n):
    d = _D[R.name]
    # le poisson traverse de gauche à droite, s'arrête au milieu pour nous regarder, repart
    x = lambda u: -0.20 + 0.20 * _phase(u, 0.14, 0.38) + 0.20 * _phase(u, 0.62, 0.82)
    vu = lambda u: 1 if 0.2 < u < 0.78 else 0.0003
    _anim(d['poisson'], n, lambda u: Vector((x(u), -0.066, 0.012 * math.sin(u * 19))))
    _anim(d['poisson'], n, lambda u: Vector((1, 1, 1)) * (vu(u) * (1 - 0.35 * min(1, (abs(x(u)) / 0.09) ** 2))), 'scale')
    _anim(d['poisson'], n, lambda u: Euler((0, 0, -0.35 * _cloche(u, 0.40, 0.60))), 'rotation_euler')
    _anim(d['queue'], n, lambda u: Euler((0, 0, 0.6 * math.sin(u * 75))), 'rotation_euler')
    _lum(d['vert'], n, lambda u: 0.45 + 0.20 * math.sin(TAU * 2 * u) + 0.4 * _cloche(u, 0.4, 0.6))
    _energie(d['feu'], n, lambda u: 0.8 + 0.5 * _cloche(u, 0.4, 0.6))
    g = random.Random(14)
    for o in d['bulles']:
        p0, ph, h = o.location.copy(), g.random(), g.uniform(0.25, 0.45)
        t = lambda u, ph=ph: (u * 1.0 + ph) % 1.0
        _anim(o, n, lambda u: p0 + Vector((0.022 * math.sin(t(u) * 14 + ph * 9), 0, h * t(u))))
        _anim(o, n, lambda u: Vector((1, 1, 1)) * max(0.0003, min(1, t(u) * 6) * (1 - _phase(t(u), 0.8, 1.0))), 'scale')


# ---------------------------------------------------------------- 8. le petit voilier

def voilier():
    R = O._racine('voilier')
    bois, sombre = M.bois('miel', 'x'), M.bois('acajou', 'x')
    laiton = M.metal('laiton')
    toile = M.uni('toile', (0.80, 0.66, 0.42), 0.8, 0, 0.5, 220)
    cordage = _m('cordage', (0.25, 0.15, 0.06), 0.8)
    # berceau sculpté
    for x in (-0.21, 0.21):
        c = [(-0.16, 0.0), (-0.13, 0.0), (-0.09, 0.035), (0.09, 0.035), (0.13, 0.0), (0.16, 0.0), (0.135, 0.07),
             (0.16, 0.16), (0.12, 0.175), (0.07, 0.10), (0.0, 0.085), (-0.07, 0.10), (-0.12, 0.175), (-0.16, 0.16), (-0.135, 0.07)]
        _extrude(R, sombre, c, 0.040, 'berceau', 0.010, (x, 0, 0), (0, 0, math.pi / 2))
    O._boite(R, sombre, (0.46, 0.035, 0.035), (0, 0, 0.055), 0.01)
    for s in (-1, 1):
        O._tube(R, laiton, [(-0.21, s * 0.075, 0.07), (0, s * 0.085, 0.045), (0.21, s * 0.075, 0.07)], 0.006, 30, 8)
    mer = _m('mer', (0.02, 0.30, 0.38), 0.07, 0, Transmission_Weight=0.85, IOR=1.33, Coat_Weight=0.5,
             Emission_Color=(0.0, 0.25, 0.35, 1), Emission_Strength=0.12)
    ecume = _m('ecume', (0.75, 0.9, 0.95), 0.6, 0, Emission_Color=(0.5, 0.75, 0.85, 1), Emission_Strength=0.25)

    def vague(x, y, t):
        r = math.hypot(x / 0.46, y / 0.17)
        h = 0.020 * math.sin(x * 22 - TAU * 2 * t) + 0.012 * math.sin(x * 11 + y * 30 + TAU * t) + 0.006 * math.sin(y * 55 - x * 40 - TAU * 3 * t)
        h += 0.060 * math.exp(-((x - (-0.65 + 1.3 * _phase(t, 0.4, 0.75))) / 0.07) ** 2) * (1 if 0.4 < t < 0.75 else 0)
        return 0.17 + h * max(0, 1 - r ** 4)

    def nappe(u, v, t, haut=True):
        a = TAU * u
        x, y = v * 0.46 * math.cos(a), v * 0.17 * math.sin(a)
        return Vector((x, y, vague(x, y, t) if haut else 0.17 - 0.09 * (1 - v ** 2)))
    dessus = _grille(R, mer, 96, 22, lambda u, v: nappe(u, v, 0), nom='mer')
    _grille(R, mer, 96, 8, lambda u, v: nappe(u, v, 0, False), nom='fond')
    mousses = []
    g = random.Random(6)
    for i in range(110):
        a, rr = g.uniform(0, TAU), 1.0 if i < 60 else g.uniform(0.45, 0.9)
        x, y = 0.46 * rr * math.cos(a), 0.17 * rr * math.sin(a)
        o = O._sphere(R, ecume, g.uniform(0.004, 0.010), (x, y, vague(x, y, 0)), 7, 5, (1.3, 1, 0.5))
        mousses.append((o, x, y))
    N_ = _vide(R, (0, 0, 0.19), nom='navire')
    # coque
    def coque(u, v):
        x = (u - .5) * 0.62
        a = math.pi * (v - 0.5)
        larg = 0.085 * max(0.04, 1 - abs(u * 2 - 1.0) ** 2.4) * (1 - 0.35 * max(0, 0.3 - u) / 0.3)
        tirant = 0.085 * max(0.15, 1 - abs(u * 2 - 1) ** 3)
        return (x, larg * math.sin(a), 0.035 * (u * 2 - 1) ** 2 + 0.015 * u + 0.045 - tirant * math.cos(a) ** 0.7
                if abs(math.cos(a)) > 1e-6 else 0.035 * (u * 2 - 1) ** 2 + 0.015 * u + 0.045)
    _grille(N_, sombre, 48, 24, coque, epais=0.006, nom='coque')
    _grille(N_, bois, 30, 6, lambda u, v: Vector(coque(u, 1)) .lerp(Vector(coque(u, 0)), v) - Vector((0, 0, 0.008)), nom='pont')
    for v in (0.0, 1.0, 0.16, 0.84):
        pts = [coque(i / 30, v) for i in range(31)]
        O._tube(N_, laiton if v in (0, 1) else bois, pts, 0.006 if v in (0, 1) else 0.004, 60, 8)
    O._boite(N_, bois, (0.09, 0.07, 0.045), (-0.20, 0, 0.068), 0.008)
    fen = _lueur('fenetre', (1.0, 0.55, 0.12), 3.0)
    for x in (-0.22, -0.185):
        O._boite(N_, fen, (0.018, 0.004, 0.020), (x, -0.037, 0.070), 0.002)
    voiles = []

    def voile(x, z0, z1, l0, l1, creux):
        def f(u, v, t):
            gonf = creux * (0.65 + 0.35 * math.sin(TAU * t - 1.0) + 0.5 * _cloche(t, 0.45, 0.75))
            l = l0 + (l1 - l0) * v
            return Vector((x + gonf * math.sin(math.pi * u) ** 0.8 * math.sin(math.pi * (v * 0.85 + 0.08)),
                           (u - .5) * l - 0.012, z0 + (z1 - z0) * v - 0.012 * math.sin(math.pi * u) * (1 - v)))
        # voile carrée tournée de trois quarts pour qu'on voie la toile
        piv = _vide(N_, (x, 0, 0), (0, 0, -0.85))
        o = _grille(piv, toile, 18, 14, lambda u, v: f(u, v, 0) - Vector((x, 0, 0)), nom='voile', epais=0.0015)
        voiles.append((o, f, x))
        for v, l in ((0, l0), (1, l1)):
            O._tube(piv, sombre, [(0.0, -l / 2 - 0.018, z0 + (z1 - z0) * v), (0.0, l / 2 + 0.018, z0 + (z1 - z0) * v)], 0.0055, 2, 8)
    for x, hm, fo in ((-0.09, 0.47, 0.9), (0.09, 0.56, 1.0)):
        O._tube(N_, bois, [(x, 0, 0.03), (x, 0, hm)], [0.011, 0.005], 2, 10)
        voile(x, 0.135, 0.285, 0.235 * fo, 0.20 * fo, 0.055)
        voile(x, 0.300, hm - 0.045, 0.19 * fo, 0.13 * fo, 0.042)
        O._sphere(N_, laiton, 0.011, (x, 0, hm + 0.006), 10, 8)
    beau = Vector((0.43, 0, 0.15))
    O._tube(N_, bois, [(0.27, 0, 0.085), beau], [0.008, 0.004], 2, 8)
    foc = _grille(N_, toile, 12, 12, lambda u, v: Vector((0.098, 0, 0.47)).lerp(beau.lerp(Vector((0.14, 0, 0.13)), u), v)
                  + Vector((0, -0.04 * math.sin(math.pi * v) * math.sin(math.pi * u), 0)), nom='foc', epais=0.0015)
    for a_, b_ in (((0.09, 0, 0.56), tuple(beau)), ((0.09, 0, 0.55), (-0.09, 0, 0.47)), ((-0.09, 0, 0.47), (-0.30, 0, 0.095)),
                   ((0.09, 0, 0.47), (0.04, -0.082, 0.06)), ((0.09, 0, 0.47), (0.14, -0.08, 0.06)),
                   ((-0.09, 0, 0.40), (-0.14, -0.08, 0.06)), ((-0.09, 0, 0.40), (-0.04, -0.082, 0.06))):
        O._tube(N_, cordage, [a_, b_], 0.0018, 2, 5)
    rouge = _m('fanion', (0.45, 0.01, 0.01), 0.6)
    fanion = _grille(N_, rouge, 14, 2, lambda u, v: Vector((0.09 - 0.13 * u, 0.014 * math.sin(u * 9), 0.575 + (v - .5) * 0.045 * (1 - u))),
                     nom='fanion', epais=0.001)
    # un petit poisson volant, la surprise
    P = _vide(R, (0, -0.15, 0.1))
    argent = _m('argent', (0.75, 0.82, 0.9), 0.2, 1)
    O._sphere(P, argent, 0.022, (0, 0, 0), 16, 10, (1.8, 0.5, 0.75))
    for s in (1, -1):
        _extrude(P, argent, [(-0.005, 0), (0.012, 0), (-0.032, s * 0.040)], 0.002, 'aile', 0.0)
    _extrude(P, argent, [(-0.034, 0), (-0.062, 0.020), (-0.054, 0), (-0.062, -0.020)], 0.002, 'queue', 0.0)
    _D[R.name] = dict(navire=N_, dessus=dessus, nappe=nappe, voiles=voiles, mousses=mousses, vague=vague, fanion=fanion, P=P)
    return R


def voilier_action(R, n):
    d = _D[R.name]
    nappe = d['nappe']
    _formes(d['dessus'], n, lambda i: [nappe(a / 96, b / 22, i / n) for b in range(23) for a in range(97)])
    for o, x, y in d['mousses']:
        _anim(o, n, lambda u: Vector((x, y, d['vague'](x, y, u) + 0.002)))
    for o, f, x in d['voiles']:
        _formes(o, n, lambda i: [f(a / 18, b / 14, i / n) - Vector((x, 0, 0)) for b in range(15) for a in range(19)])
    gros = lambda u: 1 + 1.3 * _cloche(u, 0.42, 0.80)
    _anim(d['navire'], n, lambda u: Euler((0.11 * gros(u) * math.sin(TAU * u * 2), 0.10 * gros(u) * math.sin(TAU * u * 2 + 1.4), 0)),
          'rotation_euler')
    _anim(d['navire'], n, lambda u: Vector((0, 0, 0.19 + 0.012 * math.sin(TAU * u * 2 - 0.8) + 0.035 * _cloche(u, 0.50, 0.68))))
    _deforme(d['fanion'], n, lambda p, u: (p.x, p.y + 0.03 * (0.09 - p.x) / 0.13 * math.sin(TAU * 3 * u + p.x * 60), p.z))
    s = lambda u: (u - 0.62) / 0.28
    en_l = lambda u: 0 < s(u) < 1
    _anim(d['P'], n, lambda u: Vector((-0.36 + 0.72 * max(0, min(1, s(u))), -0.17, 0.14 + 0.24 * math.sin(math.pi * max(0, min(1, s(u)))))))
    _anim(d['P'], n, lambda u: Euler((0, -0.9 * math.cos(math.pi * max(0, min(1, s(u)))), 0)), 'rotation_euler')
    _anim(d['P'], n, lambda u: Vector((1, 1, 1)) * (1 if en_l(u) else 0.0003), 'scale')


# ---------------------------------------------------------------- 9. la patte de meuble

def patte():
    R = O._racine('patte')
    bois = M.uni('bois_patte', (0.26, 0.072, 0.017), 0.22, 0, 0.35, 45, Coat_Weight=0.8)
    creux = M.uni('bois_creux', (0.12, 0.028, 0.008), 0.3, 0, 0.3, 60, Coat_Weight=0.5)
    ongle = _m('ongle', (0.05, 0.02, 0.008), 0.12, 0.2, Coat_Weight=1.0)
    laiton = M.metal('laiton')
    P = _vide(R, nom='patte')
    J = _vide(P, (0, 0, 0.16))                                    # la jambe, au-dessus de la cheville

    def gal(pts, r, cotes=24, n=70, mat=bois, par=J, nom='galbe'):
        return O._tube(par, mat, [Vector(q) - Vector((0, 0, 0.16)) for q in pts], r, n, cotes, nom)
    axe = [(0.0, 0, 0.115), (0.055, 0, 0.24), (0.045, 0, 0.36), (-0.045, 0, 0.55), (-0.10, 0, 0.72), (-0.065, 0, 0.84), (0.0, 0, 0.89)]
    gal(axe, [0.052, 0.040, 0.047, 0.072, 0.115, 0.105, 0.075])
    ligne = O._catmull(axe, 60)
    ray = lambda i: O._interp([0.052, 0.040, 0.047, 0.072, 0.115, 0.105, 0.075], i / 59)
    for k, a0 in enumerate((-2.5, -1.57, -0.65)):                  # nervures sculptées
        gal([ligne[i] + Vector((ray(i) * math.cos(a0 + 0.5 * math.sin(i / 14)), ray(i) * math.sin(a0 + 0.5 * math.sin(i / 14)), 0))
             for i in range(6, 56)], [0.003, 0.009, 0.004], 8, 90, creux)
    for cz, rr, s_, dx in ((0.74, 0.060, 1, -0.10), (0.62, 0.040, -1, -0.065), (0.83, 0.038, -1, -0.07)):
        pts = _spirale((dx, cz), rr, 1.6 * s_, s_, 1.5, 30)
        i = min(range(60), key=lambda i: abs(ligne[i].z - cz))
        gal([(x, -ray(i) - 0.004 + (x - dx) ** 2 * 2, z) for x, z in pts], [0.012, 0.003], 10, 70, bois)
    for z, w in ((0.90, 0.25), (0.945, 0.22)):
        O._boite(J, bois, (w, w * 0.85, 0.035), (0, 0, z - 0.16), 0.014, 3)
    O._boite(J, creux, (0.09, 0.09, 0.09), (0, 0, 1.00 - 0.16), 0.006)
    O._anneau(J, laiton, 0.060, 0.022, 0.012, (0.012, 0, 0.165 - 0.16), seg=32)
    # le pied : paume, quatre doigts griffus
    O._sphere(P, bois, 0.085, (-0.005, 0, 0.082), 28, 18, (1.05, 1.0, 0.8))
    doigts = []
    for a in (-2.45, -1.78, -1.20, -0.55):
        d = Vector((math.cos(a), math.sin(a), 0))
        D = _vide(P, d * 0.045 + Vector((0, 0, 0.085)))
        O._tube(D, bois, [Vector((0, 0, 0)), d * 0.06 + Vector((0, 0, 0.002)), d * 0.105 + Vector((0, 0, -0.045))], [0.042, 0.034, 0.026], 20, 16)
        O._sphere(D, bois, 0.035, d * 0.062 + Vector((0, 0, 0.004)), 16, 12)
        O._tube(D, ongle, [d * 0.100 + Vector((0, 0, -0.038)), d * 0.148 + Vector((0, 0, -0.045)), d * 0.162 + Vector((0, 0, -0.083))],
                [0.023, 0.014, 0.001], 14, 10)
        doigts.append((D, d))
    # le meuble au-dessus : un coin de commode galbée, avec son tiroir
    acajou = M.bois('acajou', 'x')
    K = _vide(J, (0.20, 0.07, 0.945 - 0.16))
    O._boite(K, bois, (0.66, 0.36, 0.24), (0, 0, 0.14), 0.035, 3)
    O._boite(K, creux, (0.72, 0.42, 0.045), (0, 0, 0.285), 0.018, 3)
    O._boite(K, bois, (0.70, 0.40, 0.030), (0, 0, 0.016), 0.012, 3)
    O._boite(K, _m('dedans', (0.006, 0.003, 0.002), 0.9), (0.50, 0.012, 0.14), (0.02, -0.178, 0.14), 0.004)
    T = _vide(K, (0.02, -0.188, 0.14))                              # le tiroir
    O._boite(T, acajou, (0.52, 0.028, 0.15), (0, 0, 0), 0.012, 3)
    for x in (-0.18, 0.18):
        O._anneau(T, laiton, 0.030, 0.008, 0.008, (x, -0.022, 0), (math.pi / 2, 0, 0), 24)
        O._sphere(T, laiton, 0.012, (x, -0.024, 0.028), 10, 8)
    O._sphere(T, laiton, 0.017, (0, -0.022, 0), 12, 8, (1, 0.6, 1.4))
    for s_ in (-1, 1):
        for cx, cz in ((0.085, 0.0),):
            pts = _spirale((s_ * cx, cz), 0.038, 0.0 if s_ < 0 else math.pi, -s_, 1.3, 22)
            O._tube(T, laiton, [(x, -0.018, z) for x, z in pts], [0.005, 0.0015], 30, 6)
    O._tube(K, laiton, [(x, -0.184, 0.035 + 0.022 * math.sin(x * 22) ** 2) for x in [-0.30 + i * 0.02 for i in range(31)]], 0.006, 90, 8)
    yeux = _vide(K, (0.02, -0.190, 0.233))
    oe = _lueur('oeil_t', (1.0, 0.62, 0.05), 3.0)
    for x in (-0.055, 0.055):
        O._sphere(yeux, oe, 0.022, (x, -0.008, 0), 16, 10, (1.3, 0.4, 0.8))
        O._sphere(yeux, _m('pup_t', (0, 0, 0), 0.1), 0.008, (x, -0.018, 0), 10, 8, (0.5, 0.6, 1.5))
    # la poussière qu'elle soulève
    poussiere = _grains(R, _lueur('pouss', (0.9, 0.65, 0.35), 2.5), random.Random(2), 30, 0.006,
                        ((-0.16, 0.14), (-0.18, 0.04), (0.012, 0.03)))
    _D[R.name] = dict(P=P, J=J, doigts=doigts, grains=poussiere, T=T, yeux=yeux)
    return R


def patte_action(R, n):
    d = _D[R.name]
    # immobile. Un doigt tapote. Personne ? Elle bondit d'un pas, puis fait la morte.
    saut = lambda u: _cloche(u, 0.42, 0.62) + 0.7 * _cloche(u, 0.78, 0.96)
    x = lambda u: -0.20 * _phase(u, 0.42, 0.62) + 0.20 * _phase(u, 0.78, 0.96)
    _anim(d['P'], n, lambda u: Vector((x(u), 0, 0.17 * saut(u))))
    _anim(d['P'], n, lambda u: Euler((0, -0.18 * _cloche(u, 0.36, 0.50) + 0.20 * _cloche(u, 0.52, 0.66), -0.3 * _phase(u, 0.64, 0.70) * (1 - _phase(u, 0.74, 0.80)))), 'rotation_euler')
    ecr = lambda u: _cloche(u, 0.34, 0.44) + _cloche(u, 0.60, 0.70) + 0.7 * _cloche(u, 0.94, 1.0)
    _anim(d['J'], n, lambda u: Vector((1 + 0.10 * ecr(u), 1 + 0.10 * ecr(u), 1 - 0.12 * ecr(u) + 0.04 * saut(u))), 'scale')
    _anim(d['J'], n, lambda u: Euler((0, 0.20 * math.sin(TAU * _phase(u, 0.62, 0.78)), 0)), 'rotation_euler')
    for i, (D, dr) in enumerate(d['doigts']):
        axe = Vector((dr.y, -dr.x, 0))
        tape = lambda u, i=i: _cloche(u, 0.08 + 0.035 * (3 - i), 0.16 + 0.035 * (3 - i)) + _cloche(u, 0.22 + 0.03 * (3 - i), 0.29 + 0.03 * (3 - i))
        D.rotation_mode = 'AXIS_ANGLE'
        _anim(D, n, lambda u: (0.65 * tape(u) - 0.35 * saut(u), axe.x, axe.y, 0), 'rotation_axis_angle')
    _monte(d['grains'], n, random.Random(3), 0.10, 0.58, 0.80, 0.06)
    # au premier bond, le tiroir s'entrouvre : deux yeux
    ouvre = lambda u: _phase(u, 0.46, 0.60) * (1 - _phase(u, 0.88, 0.96))
    _anim(d['T'], n, lambda u: Vector((0.02, -0.188 - 0.07 * ouvre(u), 0.14 - 0.075 * ouvre(u))))
    _anim(d['yeux'], n, lambda u: Vector((1, 1, ouvre(u) * (1 - _cloche(u, 0.70, 0.76)) + 0.001)) * (1 if ouvre(u) > 0.2 else 1e-3), 'scale')


# ---------------------------------------------------------------- catalogue

MERVEILLES = {}


def _m_(ident, faire, action, etiquette, famille, son, effet, lieu, **k):
    d = dict(etiquette=etiquette, famille=famille, faire=faire, action=action, images=32, cadence=12,
             boucle='boucle', son=son, effet=effet, lieu=lieu)
    d.update(k)
    MERVEILLES[ident] = d


_m_('respire', respire, respire_action, 'Ce livre rouge respire. Il dort.', 'livres', 'deux souffles lents de dormeur',
    'poussière dorée au second soupir', 'rayonnages de la mezzanine', az=5, el=55, cadence=10, pose=0.76, marge=1.12)
_m_('cadenas', cadenas, cadenas_action, 'Ce livre gronde quand on approche.', 'livres', 'grondement sourd puis claquement',
    'étincelles rouges', 'rayonnages de la mezzanine', az=-14, el=30, cadence=14, pose=0.66, marge=1.06)
_m_('herbier', herbier, herbier_action, 'Un herbier : une fougère a bougé.', 'livres', 'froissement de papier, petit tintement',
    'spores vertes', 'rayonnages de la mezzanine', az=0, el=30, pose=0.6)
_m_('cape', cape, cape_action, "Une cape d'étoiles brodées.", 'malle', 'carillon très doux', 'étoiles qui s\'allument en spirale',
    'malle aux souvenirs du grenier', az=6, el=11, cadence=12, pose=0.80, contre=2.2, cle=0.85, marge=1.05)
_m_('carte-tresor', carte, carte_action, 'Une carte au trésor : une croix, là-bas.', 'voyages',
    'petits pas, puis un coffre qui grince et des pièces', "pas d'or et éclats", 'malle aux souvenirs du grenier',
    az=6, el=22, cadence=10, pose=0.78, marge=1.06)
_m_('longue-vue', longue_vue, longue_vue_action, 'Une longue-vue de laiton. Elle cherche.', 'voyages',
    'tubes qui coulissent, puis un « ting » clair', 'éclat dans la lentille', 'malle aux souvenirs du grenier',
    az=10, el=12, cadence=10, pose=0.73, marge=1.04)
_m_('scaphandre', scaphandre, scaphandre_action, 'Un casque de scaphandre, au hublot vert.', 'voyages',
    'bulles et respiration sourde', 'bulles, poisson rouge au hublot', 'malle aux souvenirs du grenier', az=16, el=10, pose=0.5)
_m_('voilier', voilier, voilier_action, 'Le petit voilier tangue.', 'voyages', 'bois qui craque, clapotis',
    'vague, poisson volant', 'malle aux souvenirs du grenier', az=12, el=14, cadence=12, pose=0.74)
_m_('patte', patte, patte_action, 'Une patte de meuble… elle a bougé ?', 'arrière-boutique', 'griffes qui tapotent, puis « toc »',
    'poussière', "caisses de l'arrière-boutique", az=-12, el=10, cadence=12, pose=0.8, marge=1.06)
