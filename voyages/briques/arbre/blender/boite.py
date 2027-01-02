"""Arbre-Monde, outils communs des logis : la boîte de théâtre creusée dans l'arbre (cadre d'écorce, mousse,
fougères, coque de bois), les pendules, et la cuisson (image, distances, part des lampes, volume de lumière).

Repère : x droite, y vers le FOND, z haut, sol en 0, mètres. L'ouverture est dans le plan y = AVANT.
L'œil est fixe (`OEIL`) ; l'habitant, lui, n'est pas ici : il est joué en direct par l'appareil (../*.js).
"""
import json
import math
import os
import random
import sys

import bpy
import numpy as np
from mathutils import Vector

ICI = os.path.dirname(os.path.abspath(__file__))
MANOIR = os.path.join(ICI, '..', '..', 'manoir', 'blender')
sys.path[:0] = [ICI, MANOIR]
import mobilier as MB                                                      # noqa: E402
import mobilier2 as M2                                                     # noqa: E402
import objets as O                                                         # noqa: E402
import objets_matieres as M                                                # noqa: E402

TAU, PI = math.tau, math.pi
AVANT = -1.30
OEIL = (0., -6.20, 1.08)
VISE = (0., 0., .84)
CHAMP = 42.5                     # degrés, horizontal
RAPPORT = 1.6                    # largeur / hauteur


# ---------------------------------------------------------------- bruit vectoriel

def _h(i, j, k, s):
    n = (i * 374761393 + j * 668265263 + k * 2147483647 + s * 1274126177) & 0xffffffff
    n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff
    return ((n ^ (n >> 16)) & 0xffff) / 65535.


def bruit(P, s=0):
    """Bruit de valeur lissé, 0..1."""
    P = np.asarray(P, float)
    i = np.floor(P).astype(np.int64)
    f = P - i
    f = f * f * (3 - 2 * f)
    r = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = (f[..., 0] if a else 1 - f[..., 0]) * (f[..., 1] if b else 1 - f[..., 1]) * (f[..., 2] if c else 1 - f[..., 2])
                r = r + w * _h(i[..., 0] + a, i[..., 1] + b, i[..., 2] + c, s)
    return r


def fbm(P, n=4, s=0):
    r, a, t = 0, .5, 0
    for k in range(n):
        r = r + a * bruit(P * 2 ** k, s + k)
        t += a
        a *= .5
    return r / t


def crete(x):
    """Cordon d'écorce : dos rond, sillon étroit."""
    return np.abs(np.sin(x * PI)) ** .55


# ---------------------------------------------------------------- matières

def m_ecorce(nom='ecorce', mousse=.5):
    import matieres as H
    n = H.N(nom)
    L = n.loc('objet')
    h = n.attr('creux')
    gros, fin = n.bruit(L, 3., 5.), n.bruit(L, 26., 5., .65)
    fib = n.bruit(n.fois(n.attr('fil', 1), (1., 46., 1.)), 1., 5., .65)
    c = n.rampe(n.math('ADD', n.math('MULTIPLY', h, .60), n.math('ADD', n.math('MULTIPLY', fin, .20), n.math('MULTIPLY', fib, .30))),
                (.18, (.006, .0045, .004)), (.42, (.040, .024, .016)), (.62, (.110, .068, .042)), (.88, (.23, .155, .100)))
    c = n.mele(n.rampe(gros, (.38, 0), (.66, .45)), c, (.050, .046, .050))
    vert = n.mele(fin, (.018, .032, .004), (.090, .120, .016))
    nz = n('SeparateXYZ', 2, Vector=n('NewGeometry', 1))
    m = n.math('ADD', n.math('MULTIPLY', nz, .55), n.math('MULTIPLY', gros, .75))
    c = n.mele(n.math('MULTIPLY', n.attr('vert'), n.rampe(m, (.62 - .2 * mousse, 0), (.80 - .2 * mousse, .9 * min(1, mousse * 2)))), c, vert)
    n.p(Base_Color=c, Roughness=.82, Specular_IOR_Level=.3, Normal=n.relief(n.math('ADD', n.math('MULTIPLY', fib, 1.2), n.math('ADD', fin, n.math('MULTIPLY', n.bruit(L, 70., 4.), .5))), 1., .014))
    return n.m


def m_image(nom, chemin, rug=.8, teinte=(1, 1, 1), sombre=1., relief=.0, tissu=True):
    """Image posée par les coordonnées UV, assombrie et teintée."""
    import matieres as H
    n = H.N(nom)
    t = n.t.nodes.new('ShaderNodeTexImage')
    t.image = bpy.data.images.load(chemin, check_existing=True)
    c = n('VectorMath', _operation='MULTIPLY', i0=t.outputs[0], i1=tuple(x * sombre for x in teinte))
    k = dict(Base_Color=c, Roughness=rug, Specular_IOR_Level=.25)
    if tissu:
        k.update(Sheen_Weight=.5, Sheen_Roughness=.4)
    n.p(**k)
    return n.m


# ---------------------------------------------------------------- l'ouverture

def contour(n=720, demi=1.42, bas=-.03, haut=1.66, p=3.1, g=3):
    """Bord de l'ouverture (x, z) : super-ellipse un peu de guingois, fond presque plat."""
    t = np.linspace(0, TAU, n, endpoint=False)
    c, s = np.cos(t), np.sin(t)
    cz, rz = (bas + haut) / 2, (haut - bas) / 2
    r = (np.abs(c) ** p + np.abs(s) ** np.where(s < 0, 5.5, 2.5)) ** (-1 / np.where(s < 0, 4.2, p * .92))
    b = sum(a * np.sin(k * t + f) for k, a, f in ((2, .018, 1. + g), (3, .020, 2.1 * g), (5, .012, .7 * g), (7, .008, g)))
    r = r * (1 + b * np.where(s < -.5, .25, 1))
    return np.stack([c * r * demi, cz + s * r * rz], -1)


NOEUDS = [(-1.95, 1.62, .20), (1.72, 1.90, .17), (-1.86, .32, .15), (1.98, .55, .21), (.35, 2.05, .14), (-.75, -.42, .15), (1.15, -.40, .13)]


def cadre(C, graine=3, large=3.0):
    """Le bourrelet d'écorce autour de l'ouverture, puis l'écorce jusqu'au bord de l'image."""
    n = len(C)
    T = np.roll(C, -1, 0) - np.roll(C, 1, 0)
    N = np.stack([T[:, 1], -T[:, 0]], -1)
    N /= np.linalg.norm(N, axis=1, keepdims=True)
    for _ in range(60):                                             # les normales s'écartent sans se croiser
        N = (N + .5 * (np.roll(N, 1, 0) + np.roll(N, -1, 0))) / 2
        N /= np.linalg.norm(N, axis=1, keepdims=True)
    # profil : (écart vers l'extérieur, profondeur y)
    R = .22
    prof = [(-.02, .62), (-.012, .35)] + [(R - R * math.cos(a), .10 - R * 1.35 * math.sin(a)) for a in np.linspace(0, PI * .80, 46)]
    d0, y0 = prof[-1]
    for u in np.linspace(0, 1, 130)[1:]:
        prof.append((d0 + (large - d0) * u ** 1.5, y0 + .10 * (1 - math.exp(-u * 9)) - .25 * u))
    prof = np.array(prof)
    m = len(prof)
    d = prof[:, 0][:, None]
    X = C[None, :, 0] + N[None, :, 0] * d
    Z = C[None, :, 1] + N[None, :, 1] * d
    Y = AVANT + np.repeat(prof[:, 1][:, None], n, 1)
    P = np.stack([X, Y, Z], -1)
    # cordons qui tournent autour du trou, tordus
    q = np.stack([X * 1.1, Z * 1.1, 0 * X + graine], -1)
    w1, w2 = fbm(q * 1.3, 3, graine), fbm(q * 1.3 + 9.3, 3, graine + 5)
    s = np.arange(m)[:, None] / 46.
    dist = np.concatenate([[0], np.cumsum(np.hypot(np.diff(prof[:, 0]), np.diff(prof[:, 1])))])[:, None]      # le long du profil : les cordons tournent aussi dans la gorge
    a = dist * 7.0 + w1 * 3.4 + .35 * np.sin(np.linspace(0, TAU, n, endpoint=False) * 3 + graine)[None]
    b = dist * 21. + w2 * 7. + w1 * 4
    bosse = 0 * X
    for kx, kz, kr in NOEUDS:
        q_ = np.hypot(X - kx, (Z - kz) * .8) / kr
        w_ = np.exp(-(q_ / 1.5) ** 4)
        a = a * (1 - w_) + (q_ * 2.4 + w1 * .5) * w_
        b = b * (1 - w_) + (q_ * 7. + w2 * 1.5) * w_
        bosse += .085 * np.exp(-(q_ / .95) ** 2) * (1 - 1.25 * np.exp(-(q_ / .34) ** 2)) * (kr / .2)
    gros, fin = crete(a), crete(b)
    ecorce = fbm(np.stack([X * 2.2, Z * 2.2, Y * 2.2 + 4], -1) * 3.1, 4, 11)
    fente = np.clip(1 - np.abs(fbm(np.stack([a * 1.9, np.linspace(0, 26, n)[None] + w1 * 2, 0 * X], -1), 3, 21) - .5) * 9, 0, 1)
    h = .56 * gros + .40 * fin + .24 * ecorce - .42 * fente
    bas_ = np.clip((.10 - Z) / .12, 0, 1) * (Y > AVANT - .05)                  # là où il marche, c'est plat
    amp = np.clip(.060 + .075 * np.clip((s - .35) * 2.2, 0, 1), 0, 1) * np.clip(s * 14, 0, 1) * (1 - .8 * bas_)
    nx, ny = np.gradient(P, axis=0), np.gradient(P, axis=1)
    nr = np.cross(nx, ny)
    nr /= np.linalg.norm(nr, axis=-1, keepdims=True) + 1e-9
    if nr[m // 2, 0, 1] > 0:
        nr = -nr
    P = P + nr * (amp * (h - .55) + bosse)[..., None]
    creux = np.clip(h, 0, 1.2)
    i, j = np.meshgrid(np.arange(m - 1), np.arange(n), indexing='ij')
    i, j = i.ravel(), j.ravel()
    k = (j + 1) % n
    Q = np.stack([i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j], -1)
    fil = np.stack([np.linspace(0, 9, n)[None] + 0 * X, a * .5 + w2, 0 * X + 3], -1).reshape(-1, 3)
    vert = np.clip((AVANT - .02 - P[..., 1]) / .10, 0, 1)
    return P.reshape(-1, 3), Q, creux.ravel(), nr.reshape(-1, 3), fil, vert.ravel()


def racine(ctrl, rayons, g, cotes=150, n=420, tours=1.3):
    """Grosse racine torsadée, posée sur l'écorce."""
    pts = np.array([list(p) for p in O._catmull([Vector(p) for p in ctrl], n)])
    fr = O._reperes([Vector(p) for p in pts])
    r = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(rayons)), rayons)
    a = np.linspace(0, TAU, cotes, endpoint=False)
    U = np.array([list(f[1]) for f in fr])
    W = np.array([list(f[2]) for f in fr])
    u = np.linspace(0, 1, n)[:, None]
    lon = np.linalg.norm(pts[-1] - pts[0])
    tw = fbm(np.stack([np.cos(a)[None] * .8 + 0 * u, np.sin(a)[None] * .8 + 0 * u, u * lon * 2.2 + 0 * a], -1), 3, g)
    t1 = a[None] / TAU * 7 + u * tours * 2 + tw * 1.8
    h = .58 * crete(t1) + .36 * crete(a[None] / TAU * 19 + u * 4 * tours + tw * 6) + .22 * tw
    k = r[:, None] * (.66 + .46 * h)
    fil = np.stack([u * lon * 1.6 + 0 * a, a[None] / TAU * 3 + u * tours * .9 + tw, 0 * u + 0 * a + g], -1).reshape(-1, 3)
    P = pts[:, None] + U[:, None] * (np.cos(a)[None] * k)[..., None] + W[:, None] * (np.sin(a)[None] * k)[..., None]
    i, j = np.meshgrid(np.arange(n - 1), np.arange(cotes), indexing='ij')
    i, j = i.ravel(), j.ravel()
    q = (j + 1) % cotes
    return P.reshape(-1, 3), np.stack([i * cotes + j, i * cotes + q, (i + 1) * cotes + q, (i + 1) * cotes + j], -1), np.clip(h, 0, 1.2).ravel(), fil


def maillage(nom, P, Q, mat, creux=None, uv=None, lisse=True, fil=None, vert=None):
    me = bpy.data.meshes.new(nom)
    me.vertices.add(len(P))
    me.vertices.foreach_set('co', np.asarray(P, 'f4').ravel())
    me.loops.add(len(Q) * 4)
    me.loops.foreach_set('vertex_index', np.asarray(Q, 'i4').ravel())
    me.polygons.add(len(Q))
    me.polygons.foreach_set('loop_start', np.arange(len(Q), dtype='i4') * 4)
    me.update(calc_edges=True)
    if lisse:
        me.polygons.foreach_set('use_smooth', np.ones(len(Q), bool))
    if creux is not None:
        a = me.attributes.new('creux', 'FLOAT', 'POINT')
        a.data.foreach_set('value', np.asarray(creux, 'f4'))
    if creux is not None:
        a = me.attributes.new('vert', 'FLOAT', 'POINT')
        a.data.foreach_set('value', np.ones(len(P), 'f4') if vert is None else np.asarray(vert, 'f4'))
        a = me.attributes.new('fil', 'FLOAT_VECTOR', 'POINT')
        a.data.foreach_set('vector', np.asarray(P if fil is None else fil, 'f4').ravel())
    if uv is not None:
        u = me.uv_layers.new(name='uv')
        u.data.foreach_set('uv', np.asarray(uv, 'f4')[np.asarray(Q).ravel()].ravel())
    me.materials.append(mat)
    return O._lier(bpy.data.objects.new(nom, me))


def brins(nom, P, N, n, lon, mat, g, ray=.0035, leve=.5):
    """Mousse : touffes de brins courts (courbes de poil)."""
    rg = np.random.default_rng(g)
    d = N + rg.normal(0, leve, N.shape)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    L = lon * rg.uniform(.45, 1.3, len(P))[:, None]
    p = np.stack([P - N * .004, P + d * L * .55, P + d * L + np.array([0, 0, -.25]) * L], 1)
    h = bpy.data.hair_curves.new(nom)
    h.add_curves([3] * len(P))
    h.attributes['position'].data.foreach_set('vector', p.astype('f4').ravel())
    r = h.attributes.get('radius') or h.attributes.new('radius', 'FLOAT', 'POINT')
    r.data.foreach_set('value', np.tile([ray, ray * .8, ray * .15], len(P)).astype('f4'))
    h.materials.append(mat)
    return O._lier(bpy.data.objects.new(nom, h))


def m_mousse():
    import matieres as H
    n = H.N('mousse_brins')
    L = n.loc('objet')
    al = n('HairInfo', 'Random')
    c = n.mele(n.bruit(L, 7., 3.), (.085, .115, .008), (.33, .33, .030))
    c = n.mele(n.math('MULTIPLY', al, .5), c, (.48, .46, .07))
    n.p(Base_Color=c, Roughness=.75, Sheen_Weight=.3)
    return n.m


def fougere(R, mat, base, sens, lon, g, courbe=.5):
    """Une fronde : tige arquée, folioles de plus en plus courtes."""
    v, f = [], []
    b, d = Vector(base), Vector(sens).normalized()
    cote = d.cross(Vector((0, -1, .25))).normalized()
    nb = 26
    pts = [b + d * lon * t + Vector((0, -.05 * lon * math.sin(t * 3), -courbe * lon * t * t)) for t in [i / nb for i in range(nb + 1)]]
    for i in range(2, nb + 1):
        t = i / nb
        l = lon * .34 * math.sin(PI * min(1, .18 + .86 * t)) ** .8 * (1 - .55 * t)
        tg = (pts[i] - pts[i - 1]).normalized()
        for s in (-1, 1):
            M2._feuille(v, f, pts[i], (cote * s + tg * .55).normalized(), Vector((0, -1, .35)), l, l * .17, .2)
    O._maille('fronde', v, f, mat, R, angle=80, recalc=False)
    O._tube(R, mat, pts, [.006, .004, .0015], 20, 6, 'tige')


def coque(C, mat, fond=.92, recul=.06):
    """L'intérieur du creux : la paroi du trou continue jusqu'au fond."""
    n = len(C)
    c = C.mean(0)
    ys = np.linspace(AVANT + .2, fond, 40)
    L = []
    t = np.linspace(0, TAU, n, endpoint=False)
    for y in ys:
        u = (y - AVANT) / (fond - AVANT)
        k = 1.03 + recul * math.sin(u * PI * .9)
        q = c + (C - c) * k
        h = .007 * (crete(t / TAU * 46 + 1.2 * np.sin(y * 2 + t * 3)) - .5) + .03 * (fbm(np.stack([q[:, 0] * 2, q[:, 1] * 2, 0 * t + y * 2], -1), 3, 8) - .5)
        q = c + (q - c) * (1 + h[:, None])
        L.append(np.stack([q[:, 0], 0 * t + y, np.where(q[:, 1] < .02, np.minimum(q[:, 1], -.03), q[:, 1])], -1))
    P = np.array(L).reshape(-1, 3)
    i, j = np.meshgrid(np.arange(len(ys) - 1), np.arange(n), indexing='ij')
    i, j = i.ravel(), j.ravel()
    k = (j + 1) % n
    return maillage('coque', P, np.stack([i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j], -1)[:, ::-1], mat, 0 * P[:, 0] + .6)


def plancher(R, C, g, mat_=None):
    bois = mat_ or M.bois('noyer', 'y')
    x = -1.7
    while x < 1.7:
        l = g.uniform(.10, .15)
        O._boite(R, bois, (l - .005, 1.80, .04), (x + l / 2, .08 + g.uniform(-.03, .03), -.02 + g.uniform(-.002, .002)), .004, 1, (0, g.uniform(-.006, .006), 0))
        x += l


# ---------------------------------------------------------------- lumières, caméra

def point(nom, pos, energie, couleur, groupe, rayon=.05):
    L = bpy.data.lights.new(nom, 'POINT')
    L.energy, L.color, L.shadow_soft_size = energie, couleur, rayon
    o = O._lier(bpy.data.objects.new(nom, L))
    o.location = pos
    o.lightgroup = groupe
    o.visible_camera = False
    return o


def aire(nom, pos, vers, taille, energie, couleur, groupe):
    L = bpy.data.lights.new(nom, 'AREA')
    L.shape, L.size, L.energy, L.color = 'DISK', taille, energie, couleur
    o = O._lier(bpy.data.objects.new(nom, L))
    o.location = pos
    o.rotation_euler = (Vector(vers) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    o.lightgroup = groupe
    o.visible_camera = False
    return o


def camera():
    s = bpy.context.scene
    k = bpy.data.cameras.new('oeil')
    k.sensor_fit, k.angle = 'HORIZONTAL', math.radians(CHAMP)
    o = O._lier(bpy.data.objects.new('oeil', k))
    o.location = OEIL
    o.rotation_euler = (Vector(VISE) - Vector(OEIL)).to_track_quat('-Z', 'Y').to_euler()
    k.clip_start, k.clip_end = .1, 60
    s.camera = o
    return o


def nuit_dehors():
    """Le ciel du soir, sans lune : un bleu qui vient d'en haut à gauche, et un souffle violet à droite."""
    s = bpy.context.scene
    w = bpy.data.worlds.new('dehors')
    s.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (.020, .045, .13, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = .55
    w.lightgroup = 'nuit'
    for g in ('nuit', 'lampe', 'bougies'):
        s.view_layers[0].lightgroups.add(name=g)
    aire('soir', (-4.5, -5.0, 5.0), (0, -1.3, .8), 2.2, 480, (.17, .33, 1.0), 'nuit')
    aire('soir2', (4.6, -3.6, 1.0), (0.8, -1.5, .6), 1.6, 110, (.35, .30, 1.0), 'nuit')


def boite_arbre(g=3, racines=(), mousse=12000, fougeres=(), fond=.92):
    """Tout le creux, vide. Rend le contour."""
    C = contour(g=g)
    ec = m_ecorce()
    P, Q, creux, N, fil, vert = cadre(C, g)
    maillage('cadre', P, Q, ec, creux, fil=fil, vert=vert)
    nuages = [(P, N)]
    for i, (ctrl, r) in enumerate(racines):
        p, q, h, fil = racine(ctrl, r, g * 7 + i)
        o = maillage('racine', p, q, ec, h, fil=fil)
        nn = np.empty(len(p) * 3, 'f4')
        o.data.vertices.foreach_get('normal', nn)
        nuages.append((p, nn.reshape(-1, 3)))
    P, N = np.concatenate([a for a, _ in nuages]), np.concatenate([b for _, b in nuages])
    # la mousse pousse sur ce qui regarde le ciel, par plaques
    rg = np.random.default_rng(g)
    pl = fbm(P * 2.1, 3, 40 + g)
    w = np.clip(N[:, 2] * 1.1 + .32, 0, 1) * np.clip((pl - .44) * 9, 0, 1) * (P[:, 1] < AVANT + .10) * (np.abs(P[:, 0]) < 2.6) * (P[:, 2] > -.7) * (P[:, 2] < 2.5)
    if mousse and w.sum() > 0:
        i = rg.choice(len(P), mousse, p=w / w.sum())
        brins('mousse', P[i] + rg.normal(0, .006, (mousse, 3)), N[i], mousse, .030, m_mousse(), g, .0016, .7)
    R = O._racine('verdure')
    vert = M.uni('fougere', (.045, .105, .014), .75, 0, 0, 20, Specular_IOR_Level=.15)
    for base, sens, lon in fougeres:
        fougere(R, vert, base, sens, lon, g)
    return C


def champignons(R, x, y, z, g, n=3, ech=1.):
    chap, pied = M.uni('chapeau_ch', (.40, .25, .26), .45, 0, .2, 30, Subsurface_Weight=.3), M.uni('pied_ch', (.55, .46, .38), .7, 0, .2)
    for i in range(n):
        dx, h, r = (i - n / 2 + .5) * .085 * ech + g.uniform(-.015, .015), ech * g.uniform(.06, .13), ech * g.uniform(.035, .060)
        O._tube(R, pied, [(x + dx, y, z), (x + dx * 1.1, y - .01, z + h * .6), (x + dx * 1.15, y - .015, z + h)], [.012 * ech, .009 * ech, .010 * ech], 12, 10, 'pied')
        O._tour(R, chap, [(.004, -r * .10), (r * .6, -r * .02), (r * .98, -r * .08), (r, .0), (r * .85, r * .32), (r * .45, r * .58), (.001, r * .66)], 28, (x + dx * 1.15, y - .015, z + h), rot=(.10, g.uniform(-.2, .2), 0), nom='chapeau')


def baies(R, x, y, z, g, n=14, s=1):
    """Une grappe de baies roses au bord."""
    r_, t_ = M.uni('baie', (.50, .030, .075), .22, 0, 0, 20, Coat_Weight=.5), M.uni('tige_baie', (.10, .06, .02), .7)
    for i in range(n):
        d = Vector((s * g.uniform(.0, .16), -g.uniform(.0, .08), g.uniform(-.02, .24)))
        b = Vector((x, y, z))
        O._tube(R, t_, [b, b + d * .5 + Vector((0, -.02, .03)), b + d], .0028, 8, 5, 'tige')
        O._sphere(R, r_, g.uniform(.013, .021), b + d, 12, 8)


# ---------------------------------------------------------------- pendules

def m_or(nom='or_vieux', clair=(.86, .53, .16), sombre=(.15, .065, .016)):
    """Laiton ancien : chaud, creux noircis, arêtes usées."""
    import matieres as H
    if nom in bpy.data.materials:
        return bpy.data.materials[nom]
    n = H.N(nom)
    L = n.loc('objet')
    u = n.bruit(L, 22., 5., .6)
    n.p(Base_Color=n.rampe(u, (.34, sombre), (.56, clair), (.78, tuple(min(1, x * 1.25) for x in clair))), Metallic=1., Roughness=n.rampe(u, (.3, .46), (.7, .20)), Normal=n.relief(n.bruit(L, 120., 3.), .18, .002))
    return n.m


def pendule(par, x, z, r, sorte, y, g, balancier=0., pench=0.):
    """Le corps d'une pendule au mur ; aiguilles et balancier sont joués en direct. Rend sa fiche."""
    R = O._racine('pendule')
    R.parent = par
    R.location = (x, y, z)
    R.rotation_euler = (0, pench, 0)
    rx = (PI / 2, 0, 0)
    or_, lai, bois, noir = m_or(), m_or('or_rouge', (.70, .34, .10), (.16, .055, .018)), M.bois('acajou' if g.random() < .6 else 'noyer', 'z'), M.uni('tick', (.02, .012, .008), .5)
    ep0 = .05 + r * .14
    ep = ep0                                                        # le cadran est en retrait, la lunette avance et lui fait de l'ombre
    cr = .012 + r * .10
    email = M.uni('cadran%d' % g.randrange(3), g.choice([(.56, .43, .25), (.62, .50, .32), (.50, .36, .19)]), .25, 0, 0, 9, Coat_Weight=.5)
    O._tour(R, email, [(.001, .010), (r * .95, .002), (r, -.004)], 48, (0, -ep + cr, 0), rot=rx, nom='cadran', fond=False)
    O._tour(R, or_, [(r * .93, -.002), (r * .955, .006), (r * .985, .004), (r * .99, -.004)], 56, (0, -ep + cr, 0), rot=rx, fond=False, nom='filet')
    for i in range(12):
        a = TAU * i / 12
        O._boite(R, noir, (r * (.050 if i % 3 == 0 else .026), .003, r * (.19 if i % 3 == 0 else .11)),
                 (math.sin(a) * r * .80, -ep + cr - .007, math.cos(a) * r * .80), .0006, 1, (0, a, 0))
    O._tour(R, M.uni('anneau_cadran', (.10, .035, .012), .5), [(r * .50, .0), (r * .515, .0)], 40, (0, -ep + cr - .0078, 0), rot=rx, fond=False)
    jante = [(r * .985, -cr - .004), (r * 1.0, -.004), (r * 1.015, .020), (r * 1.06, .030), (r * 1.10, .024), (r * 1.115, .010), (r * 1.15, .016), (r * 1.20, .008), (r * 1.23, -.014), (r * 1.22, -ep)]
    if sorte == 'laiton':
        O._tour(R, or_, jante, 56, (0, -ep, 0), rot=rx, fond=False)
        O._tour(R, or_, [(.001, .035), (.016, .028), (.020, .012), (.010, 0)], 12, (0, -ep * .6, r * 1.22), nom='anse')
        O._anneau(R, or_, r * .20, .012, .010, (0, -ep * .6, r * 1.36), rx, 24)
    elif sorte == 'bois':
        O._tour(R, bois, [(r * .985, -cr - .004), (r * 1.02, .018), (r * 1.10, .036), (r * 1.20, .034), (r * 1.25, .018), (r * 1.33, .020), (r * 1.38, .002), (r * 1.39, -.02), (r * 1.34, -ep)], 56, (0, -ep, 0), rot=rx, fond=False)
        O._tour(R, or_, [(r * .965, -.002), (r * .98, .012), (r * 1.01, .012), (r * 1.02, .0)], 56, (0, -ep, 0), rot=rx, fond=False)
    elif sorte == 'baroque':
        O._tour(R, or_, jante, 56, (0, -ep, 0), rot=rx, fond=False)
        O._tour(R, M.bois('acajou', 'z'), [(r * 1.1, .004), (r * 1.24, .022), (r * 1.34, .018), (r * 1.42, -.006), (r * 1.42, -ep)], 56, (0, -ep, 0), rot=rx, fond=False)
        for i in range(8):                                          # volutes tout autour
            a = TAU * i / 8 + TAU / 16
            for s in (-1, 1):
                pts = []
                for k in range(15):
                    t = k / 14
                    ro = r * .17 * (1 - .8 * t)
                    b = a + s * (.20 - .05 * t) + 0
                    c = Vector((math.cos(b) * r * 1.42, 0, math.sin(b) * r * 1.42))
                    w = b * 1 + s * (PI * .2 + t * 5.0)
                    pts.append(c + Vector((math.cos(w) * ro, -ep * .7 - .010 * (1 - t), math.sin(w) * ro)))
                O._tube(R, or_, pts, [r * .075, r * .066, r * .030], 26, 9, 'volute')
            O._sphere(R, or_, r * .060, (math.cos(a) * r * 1.50, -ep * .7, math.sin(a) * r * 1.50), 10, 7)
        for s, h in ((1, .36), (-1, .24)):
            for k in (-1, 0, 1):
                O._tube(R, or_, [(k * r * .05, -ep * .8, s * r * 1.36), (k * r * .20, -ep, s * r * (1.5 + .1 * (k == 0))), (k * r * .30, -ep * .8, s * r * (1.40 + h + .12 * (k == 0)))], [r * .07, r * .06, r * .012], 14, 8, 'palme')
    elif sorte == 'oeuf':
        O._tour(R, bois, [(r * .985, -cr - .004), (r * 1.02, .016), (r * 1.10, .036), (r * 1.30, .024), (r * 1.45, -.02), (r * 1.42, -ep)], 56, (0, -ep, 0), ech=(1, 1, 1), rot=rx, fond=False, module=lambda t, i: 1 + .12 * abs(math.sin(t)) ** 3)
        O._tour(R, lai, [(r * .965, -.002), (r * .98, .014), (r * 1.02, .014), (r * 1.03, .0)], 56, (0, -ep, 0), rot=rx, fond=False)
    elif sorte in ('portique', 'coucou'):
        l, hb, hh = r * 1.32, r * (1.35 if sorte == 'coucou' else 3.0), r * 1.45
        O._boite(R, bois, (2 * l, ep * 1.0, hh + hb), (0, -ep * .48, (hh - hb) / 2), .006)
        O._tour(R, lai, [(r * .965, -.002), (r * .98, .014), (r * 1.06, .014), (r * 1.09, .0)], 56, (0, -ep, 0), rot=rx, fond=False)
        for s in (-1, 1):
            O._tour(R, bois, [(r * .10, 0), (r * .14, r * .10), (r * .08, r * .2), (r * .09, hh + hb - r * .35), (r * .14, hh + hb - r * .2), (r * .10, hh + hb)], 12, (s * l * .96, -ep * .95, -hb), nom='colonnette')
            O._tour(R, or_, [(r * .11, 0), (r * .15, r * .08), (r * .05, r * .2), (.001, r * .36)], 12, (s * l * .96, -ep * .7, hh + .01))
        if sorte == 'portique':
            O._boite(R, bois, (2 * l + .05, ep * 1.35, .026), (0, -ep * .55, hh + .008), .008)
            O._boite(R, bois, (2 * l + .05, ep * 1.35, .026), (0, -ep * .55, -hb - .008), .008)
            MB._prisme(R, bois, [(-l, hh + .02), (l, hh + .02), (0, hh + r * .75)], -ep * .9, 0, .008, nom='fronton')
            O._sphere(R, or_, r * .13, (0, -ep * .95, hh + r * .28), 12, 8)
            O._boite(R, M.uni('fond_caisse', (.012, .005, .003), .7), (2 * l * .72, .004, hb - r * 1.25), (0, -ep * 1.0, -r * 1.12 - (hb - r * 1.2) / 2), .001)
            O._tube(R, or_, [(-l * .74, -ep * 1.02, -r * 1.15), (-l * .74, -ep * 1.02, -hb + r * .12), (l * .74, -ep * 1.02, -hb + r * .12), (l * .74, -ep * 1.02, -r * 1.15), (-l * .74, -ep * 1.02, -r * 1.15)], .005, 120, 6, 'filet')
        else:                                                       # le chalet du coucou
            tuile = M.uni('tuile_coucou', (.050, .075, .035), .7, 0, .3)
            for s in (-1, 1):
                O._boite(R, tuile, (r * 2.35, ep * 1.9, .022), (s * r * .86, -ep * .7, hh + r * .62), .006, 2, (0, s * .78, 0))
            MB._prisme(R, bois, [(-l, hh), (l, hh), (0, hh + r * 1.34)], -ep * .98, 0, .005, nom='pignon')
            O._tour(R, M.uni('trou_coucou', (.008, .004, .003), .8), [(.001, .0), (r * .36, .0)], 28, (0, -ep * 1.0, hh + r * .42), rot=rx, nom='trou')
            O._tour(R, or_, [(r * .35, .0), (r * .37, .010), (r * .43, .010), (r * .45, 0)], 28, (0, -ep * 1.0, hh + r * .42), rot=rx, fond=False)
            vf, ff = [], []
            for s in (-1, 1):
                for k in range(4):
                    M2._feuille(vf, ff, Vector((s * r * (.3 + .32 * k), -ep * 1.05, -hb + r * .1)), Vector((s * .8, -.2, .5 - .4 * k)), Vector((0, -1, .2)), r * .52, r * .26, .2)
            O._maille('feuilles', vf, ff, M.uni('feuille_coucou', (.035, .085, .020), .5), R, angle=80, recalc=False)
            for s, l_ in ((-1, 2.1), (1, 2.9)):
                O._tube(R, lai, [(s * r * .35, -ep * .5, -hb), (s * r * .35, -ep * .5, -hb - r * l_)], .0022, 2, 5, 'chainette')
                O._tour(R, bois, [(.001, 0), (r * .09, r * .08), (r * .13, r * .3), (r * .08, r * .55), (.001, r * .62)], 12, (s * r * .35, -ep * .5, -hb - r * (l_ + .6)))
    if sorte in ('laiton', 'bois', 'oeuf'):                          # une couronne en haut, une larme en bas : aucune n'est nue
        k0 = 1.22 if sorte == 'laiton' else 1.37
        for k in (-1, 0, 1):
            O._tube(R, or_, [(k * r * .10, -ep * .8, r * (k0 - .04)), (k * r * .26, -ep * .95, r * (k0 + .10)), (k * r * .40, -ep * .8, r * (k0 + .16 + .16 * (k == 0)))], [r * .085, r * .070, r * .016], 14, 8, 'palme')
        O._tour(R, or_, [(.001, r * .20), (r * .05, r * .14), (r * .09, r * .04), (r * .05, -r * .05), (.001, -r * .09)], 12, (0, -ep * .8, -r * (k0 + .10)), nom='larme')
    f = dict(c=[round(x, 4), round(y - ep + cr - .009, 4), round(z, 4)], r=round(r, 4), p=round(pench, 4), s=sorte)
    if balancier:
        f['b'] = round(balancier, 4)
        f['by'] = round(y - (ep * 1.06 if sorte == 'portique' else .030), 4)
    return f


# ---------------------------------------------------------------- cuisson

def regler(s, l, h, e, seuil=.02):
    s.render.engine = 'CYCLES'
    c = s.cycles
    c.device, c.samples, c.use_adaptive_sampling, c.adaptive_threshold = 'CPU', e, True, seuil
    c.use_denoising, c.denoiser = True, 'OPENIMAGEDENOISE'
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transmission_bounces, c.transparent_max_bounces = 6, 4, 3, 4, 16
    c.caustics_reflective = c.caustics_refractive = False
    c.sample_clamp_indirect, c.blur_glossy, c.use_light_tree = 4., .6, True
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = l, h, 100
    s.render.use_persistent_data = True
    s.view_settings.view_transform = 'AgX'
    s.view_settings.look = 'AgX - Medium High Contrast'
    s.view_settings.exposure = EXPO
    s.render.image_settings.file_format = 'PNG'


EXPO = .55


def groupes(s):
    """Lampes, matières lumineuses et ciel, par groupe."""
    d = {}
    for o in s.objects:
        if o.type == 'LIGHT':
            d.setdefault(o.lightgroup or 'nuit', []).append(o)
    return d


def parts(s, f, l=1280):
    """Part de chaque lampe : trois petits rendus, une lampe allumée à la fois (R pendeloque, V bougie, B nuit)."""
    from PIL import Image
    h = round(l / RAPPORT)
    regler(s, l, h, 48, .04)
    s.view_settings.view_transform, s.view_settings.look, s.view_settings.exposure = 'Standard', 'None', -1.
    G = groupes(s)
    bg = s.world.node_tree.nodes['Background'].inputs[1]
    bg0 = bg.default_value
    em = [(m, m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'], m.get('groupe', 'lampe')) for m in bpy.data.materials
          if m.node_tree and 'Principled BSDF' in m.node_tree.nodes and m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value > 0]
    L = {}
    for g in ('lampe', 'bougies', 'nuit'):
        for k, v in G.items():
            for o in v:
                o.hide_render = k != g
        bg.default_value = bg0 if g == 'nuit' else 0.
        f0 = f + '.' + g + '.png'
        s.render.filepath = f0
        bpy.ops.render.render(write_still=True)
        a = (np.asarray(Image.open(f0).convert('RGB'), float) / 255) ** 2.2
        L[g] = a @ np.array([.2126, .7152, .0722])
        os.remove(f0)
    for v in G.values():
        for o in v:
            o.hide_render = False
    bg.default_value = bg0
    t = sum(L.values()) + 1e-4 * max(x.max() for x in L.values())
    im = np.stack([L[g] / t for g in ('lampe', 'bougies', 'nuit')], -1)
    Image.fromarray((np.clip(im, 0, 1) * 255 + .5).astype('u1')).save(f, quality=88, method=6)


def distances(s, f, l=2048):
    """Distance le long du regard (axe de la caméra), 16 bits en deux canaux, sans perte. 2..16 m, en 1/d.
    Cycles, un rayon par point, matière unique dont la lueur vaut la distance."""
    from PIL import Image
    h = round(l / RAPPORT)
    regler(s, l, h, 1)
    c = s.cycles
    c.use_denoising = c.use_adaptive_sampling = False
    c.pixel_filter_type, c.max_bounces = 'BOX', 0
    s.render.filter_size = c.filter_width = .01
    m = bpy.data.materials.new('distance')
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    e, k, o = nt.nodes.new('ShaderNodeEmission'), nt.nodes.new('ShaderNodeCameraData'), nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(k.outputs['View Z Depth'], e.inputs['Strength'])
    nt.links.new(e.outputs[0], o.inputs['Surface'])
    v = s.view_layers[0]
    v.material_override = m
    vis = [x for x in s.objects if x.type == 'LIGHT']
    for x in vis:
        x.hide_render = True
    bg = s.world.node_tree.nodes['Background'].inputs[1]
    b0, bg.default_value = bg.default_value, 0.
    s.render.image_settings.file_format, s.render.image_settings.color_depth = 'OPEN_EXR', '32'
    s.render.filepath = f + '.exr'
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(f + '.exr')
    im.colorspace_settings.name = 'Non-Color'
    D = np.array(im.pixels[:], 'f4').reshape(h, l, 4)[::-1, :, 0]
    os.remove(f + '.exr')
    v.material_override = None
    bg.default_value = b0
    for x in vis:
        x.hide_render = False
    D = np.where(D < .5, 16., D)
    print('distances', D.min(), np.median(D), D.max(), flush=True)
    q = np.clip(65535 * (1 / D - 1 / 16) / (1 / 2. - 1 / 16), 0, 65535).astype(int)
    Image.fromarray(np.stack([q >> 8, q & 255, 0 * q], -1).astype('u1')).save(f, lossless=True, method=6)


def volume(s, f, lo, hi, n, groupe_sep=True):
    """Volume de lumière : en chaque nœud, l'éclairement reçu par six petites faces (±x ±y ±z), direct et indirect à part.
    Un cube de 1 cm par nœud, cuit d'un coup. Sortie : .bin (octets, racine carrée)."""
    nx, ny, nz = n
    v, fa, uv = [], [], []
    e = .006
    faces = [((1, 0, 0), (0, 1, 0), (0, 0, 1)), ((-1, 0, 0), (0, 0, 1), (0, 1, 0)), ((0, 1, 0), (0, 0, 1), (1, 0, 0)),
             ((0, -1, 0), (1, 0, 0), (0, 0, 1)), ((0, 0, 1), (1, 0, 0), (0, 1, 0)), ((0, 0, -1), (0, 1, 0), (1, 0, 0))]
    W, H = nx * 6, ny * nz
    K = 2                                                       # 2 x 2 points par face
    for k in range(nz):
        for j in range(ny):
            for i in range(nx):
                c = [lo[a] + (hi[a] - lo[a]) * ([i, j, k][a] + .5) / n[a] for a in range(3)]
                for q, (nn, a, b) in enumerate(faces):
                    b0 = len(v)
                    for sa, sb in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                        v.append(tuple(c[m] + e * (nn[m] + sa * a[m] + sb * b[m]) for m in range(3)))
                    fa.append((b0, b0 + 1, b0 + 2, b0 + 3))
                    x, y = (i * 6 + q) / W, (k * ny + j) / H
                    uv += [(x, y), (x + 1 / W, y), (x + 1 / W, y + 1 / H), (x, y + 1 / H)]
    me = bpy.data.meshes.new('sondes')
    me.from_pydata(v, [], fa)
    u = me.uv_layers.new(name='uv')
    u.data.foreach_set('uv', np.array(uv, 'f4').ravel())
    m = bpy.data.materials.new('sonde')
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (1, 1, 1, 1)
    b.inputs['Specular IOR Level'].default_value = 0
    b.inputs['Roughness'].default_value = 1
    im = bpy.data.images.new('sondes', W * K, H * K, float_buffer=True, is_data=True)
    t = m.node_tree.nodes.new('ShaderNodeTexImage')
    t.image = im
    m.node_tree.nodes.active = t
    me.materials.append(m)
    o = O._lier(bpy.data.objects.new('sondes', me))
    for a in ('visible_diffuse', 'visible_glossy', 'visible_shadow', 'visible_transmission', 'visible_camera'):
        setattr(o, a, False)
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    s.cycles.samples = 200
    s.cycles.use_adaptive_sampling = False
    s.render.bake.margin = 0
    def cuit(quoi, allumees):
        for L in s.objects:
            if L.type == 'LIGHT':
                L.hide_render = not allumees(L)
        bpy.ops.object.bake(type='DIFFUSE', pass_filter=quoi, margin=0, use_clear=True)
        a = np.array(im.pixels[:], 'f4').reshape(H * K, W * K, 4)[..., :3]
        a = a.reshape(H, K, W, K, 3).mean((1, 3)).reshape(nz, ny, nx, 6, 3)
        print('volume', quoi, a.mean(), a.max(), flush=True)
        return a
    la = lambda L: L.name in ('lampe', 'lampe2')
    fond = s.world.node_tree.nodes['Background'].inputs[1]
    f0, fond.default_value = fond.default_value, 0.
    B = cuit({'DIRECT'}, la)                                    # bloc 0 : la lampe seule
    fond.default_value = f0
    out = [B, cuit({'DIRECT'}, lambda L: not la(L)) + cuit({'INDIRECT'}, lambda L: True)]
    for L in s.objects:
        L.hide_render = False
    bpy.data.objects.remove(o)
    V = np.stack(out)                                           # (2, nz, ny, nx, 6, 3)
    mx = float(np.percentile(V, 99.7))
    V = V * np.minimum(1, mx / np.maximum(V.max(-1, keepdims=True), 1e-6))      # trop vif : on garde la teinte
    q = (np.sqrt(np.clip(V / mx, 0, 1)) * 255 + .5).astype('u1')
    q.transpose(0, 1, 2, 4, 3, 5).tofile(f)                     # (bloc, z, y, face, x, rvb)
    return dict(n=[nx, ny, nz], lo=lo, hi=hi, max=mx)


def cuire(fiche, sortie, options):
    """options : apercu=largeur | tout."""
    s = bpy.context.scene
    camera()
    os.makedirs(sortie, exist_ok=True)
    l = int(options.get('l', 2560))
    fiche['oeil'] = dict(p=OEIL, v=VISE, champ=CHAMP, rapport=RAPPORT)
    quoi = options.get('quoi', 'image').split(',')
    from PIL import Image
    import time
    t0 = time.time()
    if 'image' in quoi:
        regler(s, l, round(l / RAPPORT), int(options.get('e', 48)), float(options.get('seuil', .03)))
        s.render.filepath = sortie + '/image.png'
        bpy.ops.render.render(write_still=True)
        Image.open(s.render.filepath).convert('RGB').save(sortie + '/image.webp', quality=90, method=6)
        print('image', round(time.time() - t0), 's', flush=True)
    if 'parts' in quoi:
        parts(s, sortie + '/parts.webp', int(options.get('lp', 1024)))
        print('parts', round(time.time() - t0), 's', flush=True)
    if 'distances' in quoi:
        distances(s, sortie + '/loin.webp', int(options.get('ld', 2048)))
        print('distances', round(time.time() - t0), 's', flush=True)
    vf = sortie + '/volume.json'
    if 'volume' in quoi:
        regler(s, 64, 40, 64)
        fiche['volume'] = volume(s, sortie + '/volume.bin', fiche['bornes'][0], fiche['bornes'][1], [18, 10, 12])
        json.dump(fiche['volume'], open(vf, 'w'))
        print('volume', round(time.time() - t0), 's', flush=True)
    elif os.path.exists(vf):
        fiche['volume'] = json.load(open(vf))
    json.dump(fiche, open(sortie + '/logis.json', 'w'))
