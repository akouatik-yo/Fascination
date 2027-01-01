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
    cuir = _m('cuir', (0.20, 0.008, 0.010), 0.38, 0, Coat_Weight=0.35)
    or_ = _m('or', (0.85, 0.55, 0.14), 0.24, 1)
    pages = M.uni('pages_h', (0.80, 0.62, 0.36), 0.75, 0, 0.5, 600)
    velours = _m('velours', (0.12, 0.004, 0.02), 0.85, 0, Sheen_Weight=0.6, Sheen_Tint=(1, 0.25, 0.25, 1))
    # coussin
    def coussin(u, v, s):
        x, y = (u * 2 - 1), (v * 2 - 1)
        h = (1 - abs(x) ** 4) ** 0.5 * (1 - abs(y) ** 4) ** 0.5
        pince = 1 - 0.07 * (1 - abs(x) ** 2) * abs(y) ** 3
        pince2 = 1 - 0.07 * (1 - abs(y) ** 2) * abs(x) ** 3
        return (x * 0.36 * pince2, y * 0.29 * pince - 0.0, 0.062 + s * 0.060 * h)
    for s in (1, -1):
        _grille(R, velours, 36, 36, lambda u, v: coussin(u, v, s), nom='coussin')
    bord = [coussin(u / 24, 0, 1) for u in range(25)] + [coussin(1, v / 24, 1) for v in range(1, 25)]
    bord += [coussin(u / 24, 1, 1) for u in range(23, -1, -1)] + [coussin(0, v / 24, 1) for v in range(23, -1, -1)]
    O._tube(R, or_, bord, 0.008, 120, 10, 'passepoil')
    for sx in (-1, 1):
        for sy in (-1, 1):
            c = Vector((sx * 0.36, sy * 0.29, 0.062))
            O._sphere(R, or_, 0.022, c, 14, 10)
            for k in range(22):
                a = TAU * k / 22
                O._tube(R, or_, [c, c + Vector((sx * 0.03 + math.cos(a) * 0.014, sy * 0.03 + math.sin(a) * 0.014, -0.06))],
                        0.0022, 4, 5, 'gland')
    # livre : plat du bas, pages, plat du haut sur charnière au dos (y = +0.2)
    L = _vide(R, (0, 0, 0.125), (0, 0, -0.16), 'livre')
    lx, ly = 0.54, 0.40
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
    face = _peinture('cuir.png', (0.20, 0.008, 0.010), 0.36, 0, 0.9, seuil=(0.22, 0.5))
    couv = _grille(P, face, 40, 30, lambda u, v: ((u - .5) * (lx - .012), -ly + .006 + v * (ly - .012),
                   0.0262 + 0.024 * (math.sin(math.pi * u) * math.sin(math.pi * v)) ** 0.5), nom='couverture')
    def hz(x, y):
        u, v = x / (lx - .012) + .5, (y + ly - .006) / (ly - .012)
        return 0.0272 + 0.024 * max(0, math.sin(math.pi * u) * math.sin(math.pi * v)) ** 0.5
    orn = _vide(P)
    _rinceaux(orn, or_, lx, ly, -ly / 2, hz)
    for rr, e in ((0.060, 0.007), (0.040, 0.004)):
        O._anneau(orn, or_, rr, 0.006, e, (0, -ly / 2, hz(0, -ly / 2) + 0.001), seg=40)
    O._sphere(orn, _m('rubis', (0.35, 0.0, 0.02), 0.06, 0.3, Coat_Weight=1.0), 0.030,
              (0, -ly / 2, hz(0, -ly / 2)), 10, 8, (1, 1, 0.55))
    # dos arrondi
    def dos(u, v):
        a = math.pi * (v - 0.5)
        return ((u - .5) * lx, -0.012 + 0.048 * math.cos(a), 0.0745 + 0.073 * math.sin(a))
    d = _grille(D, cuir, 4, 20, dos, epais=0.008, nom='dos')
    for x in (-0.19, -0.11, 0.11, 0.19):
        O._tube(D, or_, [(x, -0.012 + 0.052 * math.cos(a), 0.0745 + 0.077 * math.sin(a))
                         for a in [math.pi * (i / 10 - 0.5) for i in range(11)]], 0.006, 30, 8, 'nerf')
    # coins et fermoir
    for sx in (-1, 1):
        for par, z in ((P, 0.028), (D, 0.001)):
            for y0, sy in ((-ly, 1), (-0.035, -1)):
                x0 = sx * lx / 2
                v = [(x0, y0, z), (x0 - sx * 0.075, y0, z), (x0 - sx * 0.03, y0 + sy * 0.03, z), (x0, y0 + sy * 0.075, z)]
                o = O._maille('coin', v + [(a, b, c + 0.006) for a, b, c in v],
                              [(0, 1, 2, 3), (7, 6, 5, 4)] + [(i, (i + 1) % 4, (i + 1) % 4 + 4, i + 4) for i in range(4)],
                              or_, par)
                O._sphere(par, or_, 0.007, (x0 - sx * 0.018, y0 + sy * 0.018, z + 0.007), 10, 6)
    ruban = _m('ruban', (0.45, 0.005, 0.02), 0.4, 0, Sheen_Weight=0.5)
    rb = _grille(D, ruban, 2, 30, lambda u, v: (0.08 + (u - .5) * 0.035 + 0.03 * v * v,
                 -ly + 0.02 - 0.12 * math.sin(v * 1.5) - 0.02 * v,
                 0.068 - 0.19 * v ** 1.6 + (0.008 * abs(u - .5) * 2 if v > .95 else 0)), epais=0.002, nom='ruban')
    poussiere = _grains(R, _lueur('poussiere', (1.0, 0.62, 0.18), 9), g, 46, 0.0042,
                        ((-0.3, 0.3), (-0.3, -0.12), (0.2, 0.27)))
    _D[R.name] = dict(P=P, dessus=dessus, corps=corps, ruban=rb, grains=poussiere, couv=couv, orn=orn)
    return R


def _souffle(u):
    # deux respirations ; à la seconde, un grand soupir
    return 0.65 * _cloche(u, 0.02, 0.42) + 1.0 * _cloche(u, 0.48, 0.96)


def respire_action(R, n):
    d = _D[R.name]
    _anim(d['P'], n, lambda u: Euler((-0.22 * _souffle(u), 0, 0)), 'rotation_euler')
    _anim(d['dessus'], n, lambda u: Vector((0, 0, 0.115 + 0.012 * _souffle(u))))
    _deforme(d['corps'], n, lambda p, u: (p.x, p.y, p.z * (1 + (0.12 + 0.75 * (-p.y / 0.37)) * _souffle(u))))
    _deforme(d['couv'], n, lambda p, u: (p.x, p.y, p.z + max(0, p.z - 0.027) * 1.1 * _souffle(u)))
    _anim(d['orn'], n, lambda u: Vector((1, 1, 1 + 0.9 * _souffle(u))), 'scale')
    _anim(d['orn'], n, lambda u: Vector((0, 0, -0.0272 * 0.9 * _souffle(u))))
    _deforme(d['ruban'], n, lambda p, u: (p.x + 0.035 * _cloche(u, 0.6, 1.0) * (p.y + .38) / -.14, p.y, p.z))
    _monte(d['grains'], n, random.Random(5), 0.30, 0.5, 1.0)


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
    O._anneau(haut, dent, 0.075, 0.02, 0.022, (0, -0.2, 0.024), seg=48)
    O._anneau(haut, dent, 0.052, 0.014, 0.008, (0, -0.2, 0.030), seg=40)
    globe = O._sphere(haut, oeil, 0.05, (0, -0.2, 0.014), 24, 14, (1, 1, 0.55))
    pupille = O._sphere(haut, _m('pupille', (0.002, 0.001, 0.0), 0.06), 0.015, (0, -0.2, 0.040), 14, 10, (0.45, 1.7, 0.45))
    paup = []
    for s in (-1, 1):
        p = _vide(haut, (0, -0.2, 0.022))
        _grille(p, cuir, 24, 6, lambda u, v: (math.cos(math.pi * u) * 0.056,
                s * math.sin(math.pi * u) * 0.056 * (1 - v * 0.55), 0.012 + 0.022 * math.sin(math.pi * u) * v),
                epais=0.005, nom='paupiere')
        paup.append(p)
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
    O._sphere(cad, _m('trou', (0.003, 0.002, 0.001), 0.8), 0.012, (0, -0.022, 0.045), 10, 8, (1, 0.3, 1))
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
        _anim(p, n, lambda u: Vector((1, 0.12 + 0.88 * (1 - _phase(u, 0.1, 0.28) * (1 - _phase(u, 0.9, 1.0))), 1)), 'scale')
    _lum(d['oeil'], n, lambda u: 0.5 + 4 * _ouvre(u) + 1.5 * tremble(u))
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
            prof = [(0, .10), (.2, .20), (.35, .13), (.5, .18), (.65, .10), (.8, .12), (1.0, .005)]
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
    vive = _fronde(V, vert, tige(-0.5), 26, 0.115, random.Random(2), 'vive')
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
        tmp = _fronde(V, d['vert'], d['tige'](courb), 26, 0.115, random.Random(2), 'tmp')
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


# ---------------------------------------------------------------- catalogue

MERVEILLES = {}


def _m_(ident, faire, action, etiquette, famille, son, effet, lieu, **k):
    d = dict(etiquette=etiquette, famille=famille, faire=faire, action=action, images=32, cadence=12,
             boucle='boucle', son=son, effet=effet, lieu=lieu)
    d.update(k)
    MERVEILLES[ident] = d


_m_('respire', respire, respire_action, 'Ce livre rouge respire. Il dort.', 'livres', 'deux souffles lents de dormeur',
    'poussière dorée au second soupir', 'rayonnages de la mezzanine', az=24, el=40, cadence=10, pose=0.7)
_m_('cadenas', cadenas, cadenas_action, 'Ce livre gronde quand on approche.', 'livres', 'grondement sourd puis claquement',
    'étincelles rouges', 'rayonnages de la mezzanine', az=-16, el=26, cadence=14, pose=0.66, marge=1.06)
_m_('herbier', herbier, herbier_action, 'Un herbier : une fougère a bougé.', 'livres', 'froissement de papier, petit tintement',
    'spores vertes', 'rayonnages de la mezzanine', az=0, el=30, pose=0.6)
