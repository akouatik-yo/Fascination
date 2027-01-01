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


def soulier(graine=1):
    g = random.Random(graine)
    R = O._racine('soulier')
    cuir = grenu('cuir', (0.20, 0.048, 0.016), 0.33, 0.25, 160, Coat_Weight=0.4, Coat_Roughness=0.2)
    cuir2 = grenu('cuir_sombre', (0.055, 0.016, 0.008), 0.45, 0.3, 160)
    # coussin capitonné en potiron, cerclé de laiton sur trois pieds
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
    S = piece(R, 'soulier', (0, 0, 0.17))
    S.scale = (1.22, 1.22, 1.22)
    # empeigne : sections le long de x (pointe vers -X)
    n, m = 30, 28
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
    # tige montante
    O._tour(S, cuir, [(0.040, 0.05), (0.038, 0.085), (0.040, 0.12), (0.045, 0.145), (0.046, 0.152),
                      (0.039, 0.150), (0.034, 0.12)], 40, (0.05, 0, 0), ech=(1.12, 0.98, 1), fond=False)
    O._anneau(S, cuir2, 0.046, 0.009, 0.008, (0.05, 0, 0.15), seg=40)
    # semelle et talon
    for i in range(n - 1):
        pass
    sem = []
    for s in (1, -1):
        pts = [(a, s * b * 1.08, -0.011) for a, b, c in xs]
        sem += pts if s > 0 else pts[::-1]
    nn = len(sem)
    v = [(x, y, z) for x, y, z in sem] + [(x, y, z - 0.014) for x, y, z in sem]
    f = [tuple(range(nn)), tuple(range(2 * nn - 1, nn - 1, -1))]
    f += [(i, (i + 1) % nn, nn + (i + 1) % nn, nn + i) for i in range(nn)]
    O._maille('semelle', v, f, cuir2, S, angle=35)
    O._boite(S, cuir2, (0.062, 0.078, 0.028), (0.07, 0, -0.037), 0.008)
    # couture et bout
    for s in (1, -1):
        tube(S, pbr('fil', (0.75, 0.55, 0.25), 0.5), [(-0.115, s * 0.036, 0.004), (-0.07, s * 0.0465, 0.006),
             (0.0, s * 0.047, 0.006), (0.06, s * 0.047, 0.008), (0.095, s * 0.035, 0.01)], 0.0011, 30, 5)
        tube(S, cuir2, [(-0.072, s * 0.040, 0.004), (-0.07, s * 0.030, 0.043), (-0.068, 0.0, 0.052)], 0.0022, 12, 6)
    # lacets : croisillons sur le devant de la tige
    lacet = pbr('lacet', (0.80, 0.52, 0.12), 0.3, 0.8)
    rangs = [(-0.028, 0.064), (-0.004, 0.080), (0.004, 0.102), (0.003, 0.122), (0.004, 0.142)]
    for (x0, z0), (x1, z1) in zip(rangs, rangs[1:]):
        for s in (1, -1):
            tube(S, lacet, [(x0 + 0.004, s * 0.022, z0), ((x0 + x1) / 2 - 0.006, 0, (z0 + z1) / 2 + 0.002),
                            (x1 + 0.004, -s * 0.022, z1)], 0.0028, 10, 6)
            boule(S, or_(), 0.0048, (x0 + 0.006, s * 0.024, z0), 8)
    for s in (1, -1):
        tube(S, lacet, [(0.006, 0, 0.144), (-0.016, s * 0.03, 0.172), (-0.035, s * 0.036, 0.155),
                        (-0.008, s * 0.008, 0.145)], 0.0028, 24, 6)
        tube(S, lacet, [(0.006, 0, 0.144), (-0.028, s * 0.018, 0.13), (-0.04, s * 0.03, 0.09)], 0.0028, 16, 6)
    for i in range(5):          # œillets
        for s in (1, -1):
            O._anneau(S, or_(), 0.0052, 0.003, 0.0028, (-0.026 + 0.031 * min(1, i / 2), s * 0.032, 0.066 + 0.019 * i),
                      (math.pi / 2, 0, 0), 20)
    for k, x in enumerate((-0.074, -0.066)):       # bout rapporté, double couture
        tube(S, pbr('fil', (0.75, 0.55, 0.25), 0.5),
             [(x, 0.043, 0.0), (x - 0.002, 0.032, 0.036 + k * 0.002), (x - 0.004, 0, 0.0515 + k * 0.002),
              (x - 0.002, -0.032, 0.036 + k * 0.002), (x, -0.043, 0.0)], 0.0011, 30, 5)
    for sens, cle in ((1, 'aile_d'), (-1, 'aile_g')):
        A = piece(S, cle, (0.05 + sens * 0.04, 0.032, 0.10))
        A.scale = (0.74, 1, 0.9)
        _aile(A, sens, g)
        O._tour(S, or_(), [(0.001, 0), (0.017, 0), (0.017, 0.006), (0.008, 0.012), (0.001, 0.013)], 24,
                (0.05 + sens * 0.046, -0.028, 0.095), rot=(math.pi / 2, 0, 0))
    # sillage d'étincelles en spirale
    E = piece(R, 'sillage', (0, 0, 0))
    mat = lum('etincelle_or', (1.0, 0.62, 0.18), 7.0)
    for i in range(48):
        grains(E, mat, 1, 0.0036, lambda g_, k: (0, 0, 0), g, 'e%02d' % i)[0]['k'] = i
    lampe(S, (0.0, -0.09, 0.0), 0.35, (1.0, 0.7, 0.35))
    return R


def soulier_action(R, n):
    p = parties(R)

    def battre(t):
        return math.sin(TAU * 3 * t)
    haut = lambda t: 0.018 * math.sin(TAU * 3 * t - 1.6) + 0.07 * bosse(0.55, 0.85, t)
    anime(p['soulier'], 'location', lambda t: (0, 0, 0.17 + haut(t)), n)
    anime(p['soulier'], 'rotation_euler',
          lambda t: (0, -0.08 * bosse(0.5, 0.9, t), 0.62 + TAU * lisse(0.55, 0.85, t) + 0.06 * math.sin(TAU * t)), n)
    for s, c in ((1, 'aile_d'), (-1, 'aile_g')):
        anime(p[c], 'rotation_euler',
              lambda t, s=s: (0, -s * (0.42 * battre(t) + 0.06), s * (0.25 - 0.22 * battre(t))), n)
    for o in p['sillage'].children:
        i = o['k']
        bras, k = i % 2, i // 2

        def pos(t, k=k, bras=bras):
            a = TAU * (t - k / 24 * 0.5) * 2 + bras * math.pi
            u = k / 24
            r = 0.13 + 0.07 * u
            return (r * math.cos(a), r * math.sin(a) * 0.8, 0.17 - 0.09 * u + 0.012 * math.sin(a * 2))
        anime(o, 'location', pos, n)
        s = max(0.08, 1 - k / 24)
        anime(o, 'scale', lambda t, s=s, i=i: [s * (0.75 + 0.6 * math.sin(TAU * (3 * t + i * 0.37)) ** 2)
                                               * (1 + 1.2 * bosse(0.55, 0.9, t))] * 3, n)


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
    bois, sombre = M.bois('acajou'), M.bois('noyer')
    lx, ly, h = 0.46, 0.34, 0.13
    # coffre du meuble, derrière : fermé de tous côtés sauf devant
    py = 0.33
    yc = ly / 2 - py / 2 + 0.06
    for x in (-1, 1):
        O._boite(R, sombre, (0.03, py, h + 0.07), (x * (lx / 2 + 0.019), yc, (h + 0.07) / 2), 0.006)
    O._boite(R, sombre, (lx + 0.068, 0.02, h + 0.07), (0, yc + py / 2 - 0.01, (h + 0.07) / 2), 0.004)
    O._boite(R, sombre, (lx + 0.09, py + 0.01, 0.03), (0, yc, h + 0.083), 0.008)
    O._boite(R, bois, (lx + 0.115, py + 0.03, 0.012), (0, yc, h + 0.103), 0.004)
    O._boite(R, sombre, (lx + 0.09, py + 0.01, 0.018), (0, yc, -0.002), 0.006)
    for x in (-1, 1):
        for z in (0.004, h + 0.083):
            boule(R, laiton(), 0.008, (x * (lx / 2 + 0.019), yc - py / 2 - 0.003, z), 10, (1, 0.5, 1))
    T = piece(R, 'tiroir', (0, 0, 0.012))
    O._boite(T, sombre, (lx, ly, 0.012), (0, 0, 0.006), 0.002)
    for x in (-1, 1):
        O._boite(T, bois, (0.02, ly, h), (x * (lx / 2 - 0.01), 0, h / 2), 0.004)
    O._boite(T, bois, (lx, 0.02, h), (0, ly / 2 - 0.01, h / 2), 0.004)
    yf = -ly / 2 - 0.006
    O._boite(T, bois, (lx + 0.045, 0.026, h + 0.022), (0, yf, h / 2), 0.008)
    O._boite(T, sombre, (lx - 0.05, 0.008, h - 0.045), (0, yf - 0.015, h / 2), 0.004)
    # poignée et équerres
    for s in (-1, 1):
        tube(T, laiton(), [(0, yf - 0.032, h / 2 - 0.018), (s * 0.028, yf - 0.04, h / 2 - 0.02),
                           (s * 0.058, yf - 0.038, h / 2 - 0.002), (s * 0.055, yf - 0.02, h / 2 + 0.014),
                           (s * 0.076, yf - 0.02, h / 2 + 0.008)], [0.0085, 0.007, 0.003], 30, 10)
        boule(T, laiton(), 0.011, (s * 0.056, yf - 0.022, h / 2 + 0.012), 12, (1, 0.6, 1))
        for z in (0.014, h - 0.014):
            x0, dz = s * (lx / 2 + 0.008), 1 if z < h / 2 else -1
            tube(T, laiton(), [(x0, yf - 0.015, z + dz * 0.035), (x0, yf - 0.016, z), (x0 - s * 0.036, yf - 0.015, z)],
                 0.004, 14, 8)
    # la galaxie
    fond = pbr('fond_nuit', (0.002, 0.003, 0.012), 0.8, Emission_Color=(0.01, 0.012, 0.06, 1), Emission_Strength=0.25,
               Specular_IOR_Level=0.0)
    O._boite(T, fond, (lx - 0.04, ly - 0.04, 0.002), (0, 0, 0.0135), 0)
    G = piece(T, 'galaxie', (0, 0.0, 0.016))
    mat = texture_lum('galaxie.png', 2.6, _galaxie_repli)
    nb, ra = 64, 0.208
    me = bpy.data.meshes.new('disque')
    me.from_pydata([(ra * math.cos(TAU * i / nb), ra * math.sin(TAU * i / nb), 0) for i in range(nb)], [],
                   [tuple(range(nb))])
    uv = me.uv_layers.new()
    for i in range(nb):
        uv.data[i].uv = (0.5 + 0.5 * math.cos(TAU * i / nb), 0.5 + 0.5 * math.sin(TAU * i / nb))
    me.materials.append(mat)
    d = O._lier(bpy.data.objects.new('disque', me))
    d.parent = G
    d.scale = (1.0, 0.72, 1.0)
    G.scale = (1, 1, 1)
    E = piece(T, 'etoiles', (0, 0, 0))
    mats = [lum('etoile_b', (0.45, 0.65, 1.0), 9), lum('etoile_o', (1.0, 0.75, 0.4), 9),
            lum('etoile_v', (0.75, 0.4, 1.0), 8)]
    for i in range(150):
        r = abs(g.gauss(0, 0.085))
        a = 1.9 * math.log(r + 0.03) * 2 + math.pi * (i % 2) + g.gauss(0, 0.28)
        z = 0.03 + abs(g.gauss(0, 0.035)) + 0.07 * math.exp(-(r / 0.06) ** 2) * g.random()
        o = grains(E, mats[i % 3], 1, 0.0028, lambda g_, k: (0, 0, z), g, 'et%03d' % i)[0]
        o['r'], o['a'], o['z'], o['k'] = min(r, 0.17), a, z, i
    # étoile filante
    F = piece(R, 'filante', (0, 0, 0))
    for i in range(22):
        o = grains(F, lum('filante', (0.8, 0.9, 1.0), 14), 1, 0.0065, lambda g_, k: (0, 0, 0), g, 'fi%02d' % i)[0]
        o['k'] = i
    L = lampe(T, (0, 0.0, 0.1), 1.6, (0.32, 0.42, 1.0), 0.09)
    L['piece'] = 'halo'
    return R


def tiroir_galaxie_action(R, n):
    p = parties(R)
    ouv = lambda t: lisse(0.02, 0.24, t) - lisse(0.86, 0.99, t)
    anime(p['tiroir'], 'location', lambda t: (0, -0.02 - 0.17 * ouv(t), 0.012), n)
    anime(p['galaxie'].children[0], 'rotation_euler', lambda t: (0, 0, 0), n)
    anime(p['galaxie'], 'rotation_euler', lambda t: (0, 0, 0.12 * math.sin(TAU * t)), n)
    for o in p['etoiles'].children:
        r, a, z, k = o['r'], o['a'], o['z'], o['k']
        anime(o, 'location', lambda t: (r * math.cos(a - TAU * t / 2 * (1 + 0.5 * (r < 0.06))) * 1.15,
                                        r * math.sin(a - TAU * t / 2 * (1 + 0.5 * (r < 0.06))) * 0.85,
                                        z * (0.4 + 0.6 * ouv(t))), n)
        anime(o, 'scale', lambda t: [(0.35 + 0.9 * math.sin(math.pi * (2 * t + k * 0.618)) ** 2) * ouv(t)] * 3, n)
    for o in p['filante'].children:
        k = o['k']

        def pos(t, k=k):
            u = (t - 0.40) / 0.42 - k * 0.014
            u = min(1, max(0, u))
            return (-0.08 + 0.34 * u + 0.05 * math.sin(TAU * u), -0.17 - 0.08 * u + 0.08 * math.sin(math.pi * u * 2),
                    0.07 + 0.30 * math.sin(math.pi * u * 0.85))
        anime(o, 'location', pos, n)
        anime(o, 'scale', lambda t, k=k: [max(0, 1 - k / 22) * (1 if 0.42 + k * 0.009 < t < 0.84 else 0)] * 3, n)
    anime(p['halo'], 'location', lambda t: (0, 0, 0.02 + 0.09 * ouv(t)), n)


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


def boule_cristal(graine=4):
    g = random.Random(graine)
    R = O._racine('boule_cristal')
    O._tour(R, M.bois('noyer'), [(0.001, 0), (0.125, 0), (0.128, 0.014), (0.112, 0.022), (0.108, 0.034),
                                 (0.094, 0.04), (0.001, 0.04)], 48)
    O._tour(R, laiton(), [(0.09, 0.038), (0.095, 0.048), (0.060, 0.058), (0.044, 0.074), (0.062, 0.086),
                          (0.070, 0.098), (0.055, 0.102), (0.001, 0.09)], 48,
            module=lambda t, i: 1 + 0.05 * abs(math.sin(t * 9)))
    c, r = Vector((0, 0, 0.215)), 0.125
    for k in range(3):          # trois serres
        a = TAU * k / 3 - math.pi / 2 + 0.25
        d = Vector((math.cos(a), math.sin(a), 0))
        H = lambda x, z: d * x + Vector((0, 0, z))
        tube(R, laiton(), [H(0.05, 0.07), H(0.105, 0.085), H(0.125, 0.115), H(0.110, 0.14)], [0.022, 0.018, 0.015], 20, 14)
        tube(R, laiton(), [H(0.110, 0.14), H(0.130, 0.165), H(0.130, 0.19), H(0.112, 0.208)], [0.016, 0.013, 0.002], 24, 12)
        for x, z, rr in ((0.117, 0.142, 0.017), (0.128, 0.172, 0.0135), (0.105, 0.09, 0.022)):
            boule(R, or_(), rr, H(x, z), 14, (1, 1, 0.75))
    o = boule(R, cristal('boule', (0.93, 0.99, 1.0), 0.0, 1.16), r, c, 96)
    o.visible_shadow = False
    F = piece(R, 'fumee', c)
    mat = _fumee('lueur_turquoise', (0.02, 0.75, 0.62), 12.0)
    boule(F, mat, r * 0.92, (0, 0, 0), 48)
    S = piece(R, 'spirale', c)
    fils = [lum('fil_t', (0.01, 0.85, 0.60), 1.1), lum('fil_c', (0.30, 1.0, 0.90), 1.8), lum('fil_b', (0.01, 0.30, 0.75), 1.4)]
    for i in range(30):
        a0 = TAU * (i % 5) / 5 + g.uniform(-0.35, 0.35)
        dz, e = g.uniform(-0.022, 0.022), g.uniform(0.8, 1.15)
        pts = []
        for k in range(12):
            u = k / 11
            rr = (0.008 + 0.088 * u ** 0.85) * e
            a = a0 + 3.4 * u
            pts.append((rr * math.cos(a), dz * u + 0.012 * math.sin(a * 2 + i), rr * math.sin(a)))
        ep = g.uniform(0.0004, 0.0018)
        tube(S, fils[i % 3], pts, [ep * 0.4, ep, ep * 0.1], 40, 5)
    boule(S, lum('coeur_t', (0.5, 1.0, 0.9), 4), 0.008, (0, 0, 0), 16)
    E = piece(R, 'paillettes', c)
    for i in range(90):
        d = Vector((g.gauss(0, 1), g.gauss(0, 1), g.gauss(0, 1))).normalized() * g.random() ** 0.5 * r * 0.82
        o = grains(E, lum('paillette', (0.6, 1.0, 0.9), 8), 1, 0.0022, lambda g_, k: d, g, 'pa%02d' % i)[0]
        o['k'] = i
    P = piece(R, 'poisson', c)
    or_lum = lum('poisson', (1.0, 0.55, 0.12), 5.0)
    boule(P, or_lum, 0.017, (0, 0, 0), 20, (1.6, 0.55, 1.0))
    Q = piece(P, 'queue', (0.024, 0, 0))
    v = [(0, 0, 0), (0.026, 0.002, 0.020), (0.016, 0, 0), (0.026, -0.002, -0.020)]
    O._maille('caudale', v, [(0, 1, 2), (0, 2, 3)], or_lum, Q, lisse=False, recalc=False)
    for s in (-1, 1):
        boule(P, pbr('oeil', (0.005, 0.004, 0.004), 0.05), 0.0035, (-0.017, s * 0.0085, 0.004), 8)
    L = lampe(R, c, 0.7, (0.15, 1.0, 0.8), 0.07)
    L['piece'] = 'coeur'
    return R


def boule_cristal_action(R, n):
    p = parties(R)
    anime(p['fumee'], 'rotation_euler', lambda t: (0.35, 0.15, TAU * t), n)
    for o in p['paillettes'].children:
        k = o['k']
        anime(o, 'scale', lambda t: [0.2 + 1.3 * max(0, math.sin(TAU * (2 * t + k * 0.618))) ** 3] * 3, n)
    anime(p['paillettes'], 'rotation_euler', lambda t: (0, 0, -TAU * t), n)
    c = Vector((0, 0, 0.215))
    anime(p['poisson'], 'location', lambda t: c + Vector((0.062 * math.cos(TAU * t - 1.2), 0.062 * math.sin(TAU * t - 1.2),
                                                           0.022 * math.sin(TAU * 2 * t))), n)
    anime(p['poisson'], 'rotation_euler', lambda t: (0, 0, TAU * t - 1.2 - math.pi / 2), n)
    anime(p['poisson'], 'scale', lambda t: [max(0.001, lisse(0.12, 0.3, t) - lisse(0.72, 0.9, t)) * 1.15] * 3, n)
    anime(p['queue'], 'rotation_euler', lambda t: (0, 0, 0.5 * math.sin(TAU * 7 * t)), n)
    f = p['fumee'].children[0].data.materials[0].node_tree.nodes['force'].inputs[1]
    anime_val(f, lambda t: 7 + 14 * math.sin(math.pi * t) ** 2, n)
    anime(p['spirale'], 'rotation_euler', lambda t: (0.12 * math.sin(TAU * t), -TAU * t, 0), n)
    anime(p['spirale'], 'scale', lambda t: [1 - 0.12 * math.sin(math.pi * t) ** 2] * 3, n)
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
    dore = pbr('cheval_dore', (0.95, 0.60, 0.15), 0.18, 1.0)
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
        H = piece(B, 'cheval%d' % i, (0, 0, 0.105))
        H.scale = (1.3, 1.3, 1.3)
        _cheval(H, dore if i == 4 else blanc, selles[i % 3], crin)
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
    for i in range(40):
        o = grains(E, lum('etincelle_or', (1.0, 0.62, 0.18), 7.0), 1, 0.004, lambda g_, k: (0, 0, 0), g, 'm%02d' % i)[0]
        o['k'] = i
    lampe(P, (0, -0.09, 0.19), 0.9, (1.0, 0.66, 0.3), 0.03)
    lampe(P, (0, 0.09, 0.19), 0.6, (1.0, 0.66, 0.3), 0.03)
    return R


def manege_action(R, n):
    p = parties(R)
    rot = lambda t: TAU * t
    anime(p['plateau'], 'rotation_euler', lambda t: (0, 0, rot(t)), n)
    anime(p['fanion'], 'rotation_euler', lambda t: (0, 0, -rot(t) + 0.3 * math.sin(TAU * 4 * t)), n)
    saut = lambda t: bosse(0.3, 0.75, t)
    for i in range(6):
        H = p['cheval%d' % i]
        ph = TAU * i / 6 * 3
        if i == 4:      # le cheval doré quitte sa barre et fait une voltige
            anime(H, 'location', lambda t: (0, -0.10 * saut(t), 0.105 + 0.02 * math.sin(TAU * 3 * t) + 0.04 * saut(t)), n)
            anime(H, 'rotation_euler', lambda t: (0, -TAU * lisse(0.34, 0.71, t), 0), n)
        else:
            anime(H, 'location', lambda t, ph=ph: (0, 0, 0.105 + 0.032 * math.sin(TAU * 3 * t + ph)), n)
            anime(H, 'rotation_euler', lambda t, ph=ph: (0, -0.16 * math.cos(TAU * 3 * t + ph), 0), n)
    # poussière d'or derrière le cheval volant
    for o in p['magie'].children:
        k = o['k']

        def pos(t, k=k):
            u = max(0, t - k * 0.004)
            a = TAU * 4 / 6 + rot(u)
            r = 0.137 + 0.10 * saut(u)
            return (r * math.cos(a) + 0.012 * math.sin(k * 7), r * math.sin(a) + 0.012 * math.cos(k * 5),
                    0.157 + 0.04 * saut(u) - 0.0012 * k)
        anime(o, 'location', pos, n)
        anime(o, 'scale', lambda t, k=k: [saut(t) * (1 - k / 40) + 0.001] * 3, n)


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
    # bras et cymbales
    for s, cle in ((-1, 'bras_g'), (1, 'bras_d')):
        B = piece(R, cle, (s * 0.056, 0.0, z0 + 0.108))
        tube(B, poil, [(0, 0, 0), (s * 0.038, -0.025, -0.032), (s * 0.018, -0.080, -0.012)], [0.021, 0.015, 0.012], 18, 12)
        boule(B, rouge, 0.025, (s * 0.004, -0.002, -0.002), 20)
        O._anneau(B, or_(), 0.014, 0.008, 0.005, (s * 0.022, -0.072, -0.015), (math.pi / 2, 0, s * 0.35), 28)
        boule(B, peau, 0.017, (s * 0.016, -0.087, -0.010), 18, (0.85, 1.0, 1.1))
        C = pivot(B, (s * 0.004, -0.094, -0.008))
        C.rotation_euler = (0, -s * math.pi / 2, -s * 0.85)
        cym = pbr('cymbale', (0.93, 0.62, 0.17), 0.22, 1.0, Anisotropic=0.6)
        O._tour(C, cym, [(0.001, 0.010), (0.012, 0.009), (0.016, 0.003), (0.035, 0.0015), (0.054, -0.002),
                         (0.054, -0.0045), (0.035, -0.001), (0.001, 0.005)], 64)
        for rr in (0.026, 0.034, 0.042):
            O._anneau(C, cym, rr, 0.001, 0.0018, (0, 0, 0.0022 - (rr - 0.026) * 0.2), seg=64)
        boule(C, laiton(), 0.006, (0, 0, 0.012), 12)
    E = piece(R, 'eclats', (0, -0.11, z0 + 0.10))
    for i in range(28):
        o = grains(E, lum('etincelle_or', (1.0, 0.62, 0.18), 7.0), 1, 0.005, lambda g_, k: (0, 0, 0), g, 'c%02d' % i)[0]
        o['a'] = TAU * i / 28 + g.uniform(-0.15, 0.15)
    return R


def singe_action(R, n):
    p = parties(R)
    coups = (0.17, 0.42, 0.70)

    def choc(t):
        return max(math.exp(-((t - c) / 0.035) ** 2) for c in coups)

    def ecart(t):          # ouvert au repos, claque sur chaque coup
        return 1.0 - choc(t)
    for s, c in ((-1, 'bras_g'), (1, 'bras_d')):
        anime(p[c], 'rotation_euler', lambda t, s=s: (0.05 * choc(t), 0, s * (-0.13 + 0.62 * ecart(t))), n)
    z = 0.086 + 0.142
    anime(p['tete'], 'location', lambda t: (0, -0.004, z + 0.007 * choc(t)), n)
    anime(p['tete'], 'rotation_euler',
          lambda t: (0.07 * choc(t), 0.20 * math.sin(TAU * t) * (1 - choc(t)), 0.08 * math.sin(TAU * 2 * t)), n)
    vol = lambda t: bosse(0.70, 0.97, t)
    anime(p['fez'], 'location', lambda t: (0.006 + 0.03 * vol(t), 0.004, 0.100 + 0.14 * vol(t)), n)
    anime(p['fez'], 'rotation_euler', lambda t: (0, TAU * lisse(0.72, 0.95, t), 0), n)
    for o in p['eclats'].children:
        a = o['a']

        def pos(t, a=a):
            u = max([min(1, (t - c) / 0.12) for c in coups if t >= c] or [0]) if any(0 <= t - c < 0.12 for c in coups) else 0
            r = 0.02 + 0.09 * u ** 0.6
            return (r * math.cos(a), 0, r * math.sin(a))
        anime(o, 'location', pos, n)
        anime(o, 'scale', lambda t: [max([1 - (t - c) / 0.12 for c in coups if 0 <= t - c < 0.12] or [0.001])] * 3, n)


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

def toupie(graine=8):
    R = O._racine('toupie')
    P_ = piece(R, 'penche', (0, 0, 0))
    T = piece(P_, 'tourne', (0, 0, 0))
    bois = M.peint('toupie', 0.22, 0.15, 220, 0.8)
    rouge, creme = (0.36, 0.010, 0.012), (0.80, 0.66, 0.40)
    bleu, jaune = (0.008, 0.17, 0.21), (0.85, 0.44, 0.02)
    prof = [(0.008, 0.03), (0.026, 0.044), (0.05, 0.062), (0.074, 0.08), (0.094, 0.098), (0.108, 0.116),
            (0.112, 0.132), (0.108, 0.150), (0.097, 0.167), (0.080, 0.182), (0.058, 0.195), (0.032, 0.204)]
    pts = []
    for i in range(121):
        u = i / 120 * (len(prof) - 1)
        k = min(int(u), len(prof) - 2)
        a, b = prof[k], prof[k + 1]
        pts.append((a[0] + (b[0] - a[0]) * (u - k), a[1] + (b[1] - a[1]) * (u - k)))

    def col(t, i):
        z = pts[i][1]
        if z < 0.105:
            return (rouge, creme, bleu, jaune)[int((t / TAU * 12 + (z - 0.03) * 45) % 4)]
        for lim, c in ((0.114, jaune), (0.126, rouge), (0.150, creme), (0.159, bleu), (0.166, creme), (0.184, rouge)):
            if z < lim:
                return c
        return creme
    O._tour(T, bois, pts, 96, col=col, angle=70)
    for z, r in ((0.127, 0.1125), (0.108, 0.1025)):
        O._anneau(T, laiton(), r, 0.008, 0.004, (0, 0, z), seg=96)
        for i in range(24):
            a = TAU * i / 24
            boule(T, or_(), 0.0036, ((r + 0.002) * math.cos(a), (r + 0.002) * math.sin(a), z), 8)
    for i in range(8):          # couronne de fleurs peintes
        a = TAU * i / 8
        d = Vector((math.cos(a), math.sin(a), 0))
        tg = Vector((-d.y, d.x, 0))
        c = d * 0.111 + Vector((0, 0, 0.141))
        for k in range(5):
            b = TAU * k / 5
            boule(T, pbr('fleur_r', (0.42, 0.012, 0.02), 0.3), 0.0036, c + tg * 0.0048 * math.cos(b)
                  + Vector((0, 0, 0.0048 * math.sin(b))), 8)
        boule(T, or_(), 0.003, c + d * 0.002, 8)
        for s in (-1, 1):
            tube(T, pbr('feuille_p', (0.02, 0.13, 0.04), 0.35), [c + tg * s * 0.009, c + tg * s * 0.019 + Vector((0, 0, 0.004)),
                 c + tg * s * 0.030 - d * 0.004 + Vector((0, 0, -0.001))], [0.0012, 0.0036, 0.0004], 10, 6)
    O._tour(T, M.metal('vieilor', 0.22), [(0.001, 0), (0.004, 0.008), (0.010, 0.026), (0.014, 0.034), (0.008, 0.036)], 32)
    O._tour(T, laiton(), [(0.036, 0.202), (0.038, 0.210), (0.027, 0.216), (0.031, 0.224), (0.018, 0.232), (0.012, 0.236)], 40)
    O._tour(T, pbr('manche', (0.36, 0.010, 0.012), 0.2, Coat_Weight=0.7), [(0.011, 0.234), (0.014, 0.252), (0.010, 0.278)], 32)
    O._tour(T, or_(), [(0.012, 0.276), (0.015, 0.281), (0.012, 0.284), (0.024, 0.297), (0.026, 0.308), (0.018, 0.322), (0.001, 0.327)], 40)
    E = piece(R, 'eclats', (0, 0, 0))
    g = random.Random(graine)
    for i in range(60):
        o = grains(E, lum('etincelle_or', (1.0, 0.62, 0.18), 7.0), 1, 0.0042, lambda g_, k: (0, 0, 0), g, 'to%02d' % i)[0]
        o['k'] = i
    return R


def toupie_action(R, n):
    p = parties(R)
    vac = lambda t: 0.07 + 0.34 * (lisse(0.15, 0.55, t) - lisse(0.60, 0.70, t))
    prec = lambda t: TAU * (2 * t + 0.5 * lisse(0.2, 0.6, t)) + 2.2
    saut = lambda t: bosse(0.60, 0.86, t)
    anime(p['penche'], 'location', lambda t: (0, 0, 0.13 * saut(t)), n)
    anime(p['penche'], 'rotation_euler', lambda t: (vac(t) * math.cos(prec(t)), vac(t) * math.sin(prec(t)), 0), n)
    anime(p['tourne'], 'rotation_euler', lambda t: (0, 0, TAU * (5 * t + 3 * lisse(0.6, 0.85, t))), n)
    for o in p['eclats'].children:
        k = o['k']

        def pos(t, k=k):
            u = min(1, max(0, (t - 0.62) / 0.34))
            a = k * 2.39996 + u * 3
            r = 0.04 + 0.17 * u ** 0.6 * (0.6 + 0.4 * (k % 3) / 2)
            if t < 0.6:                                  # filet de poussière autour de la pointe
                a, r = TAU * (3 * t + k / 60), 0.05 + 0.08 * (k / 60)
                return (r * math.cos(a), r * math.sin(a), 0.006 + 0.0003 * k)
            return (r * math.cos(a), r * math.sin(a), 0.01 + 0.25 * u * (1 - u) * (1 + (k % 5) / 3))
        anime(o, 'location', pos, n)
        anime(o, 'scale', lambda t, k=k: [(0.55 * (k % 2) if t < 0.6 else max(0.001, 1 - (t - 0.62) / 0.34))] * 3, n)


# ---------------------------------------------------------------- 9. le bocal de billes

def _coque(parent, mat, profil, ep, seg=72, pos=(0, 0, 0), nom='coque'):
    """Récipient de verre à paroi épaisse : profil extérieur (r, z) ouvert en haut."""
    dedans = [(max(1e-4, r - ep), z + (ep if i < 2 else 0)) for i, (r, z) in enumerate(profil)]
    o = O._tour(parent, mat, list(profil) + dedans[::-1], seg, pos, nom=nom, fond=False, angle=60)
    o.visible_shadow = False
    return o


def _liege():
    return grenu('liege', (0.42, 0.22, 0.085), 0.9, 0.8, 130)


def bocal_billes(graine=9):
    g = random.Random(graine)
    R = O._racine('bocal_billes')
    verre = cristal('verre_bocal', (0.94, 0.99, 0.98), 0.0, 1.22)
    _coque(R, verre, [(0.001, 0.0), (0.09, 0.0), (0.104, 0.012), (0.107, 0.04), (0.107, 0.19), (0.098, 0.212),
                      (0.072, 0.228), (0.070, 0.250), (0.078, 0.256), (0.076, 0.264)], 0.004)
    for z in (0.238,):
        O._anneau(R, laiton(), 0.072, 0.012, 0.006, (0, 0, z), seg=64)
    B = piece(R, 'bouchon', (0, 0, 0.252))
    O._tour(B, _liege(), [(0.001, 0), (0.062, 0), (0.068, 0.012), (0.075, 0.046), (0.07, 0.052), (0.001, 0.052)], 48)
    teintes = [(0.75, 0.02, 0.01), (0.9, 0.35, 0.0), (0.02, 0.45, 0.04), (0.01, 0.10, 0.75), (0.35, 0.02, 0.65),
               (0.0, 0.55, 0.55), (0.9, 0.65, 0.02), (0.75, 0.05, 0.30)]
    mats = []
    for i, c in enumerate(teintes):
        mats.append(pbr('bille%d' % i, c, 0.015, 0.0, Transmission_Weight=0.75, IOR=1.5, Coat_Weight=0.6,
                        Emission_Color=(*c, 1), Emission_Strength=0.06))
    blanc = pbr('veine', (0.9, 0.9, 0.85), 0.2, Emission_Color=(1, 0.95, 0.85, 1), Emission_Strength=0.25)
    # empilement par tirage : chaque bille tombe au plus bas parmi plusieurs essais
    posees = []
    for i in range(110):
        r = g.choice((0.017, 0.022, 0.026, 0.019, 0.029))
        meilleur = None
        for k in range(160):
            a, d = g.uniform(0, TAU), math.sqrt(g.random()) * (0.099 - r)
            x, y = d * math.cos(a), d * math.sin(a)
            z = 0.006 + r
            for (q, rq) in posees:
                h = (r + rq) ** 2 - (x - q.x) ** 2 - (y - q.y) ** 2
                if h > 0:
                    z = max(z, q.z + math.sqrt(h))
            if meilleur is None or z < meilleur.z:
                meilleur = Vector((x, y, z))
        if meilleur.z + r > 0.208:
            continue
        posees.append((meilleur, r))
        c = (int(meilleur.z * 55) + g.randrange(3)) % 8
        o = boule(R, mats[c], r, meilleur, 24)
        o.visible_shadow = False
        if i % 3 == 0:
            vr = []
            for k in range(14):
                u = k / 13 * 2 - 1
                vr.append(meilleur + Vector((0.55 * r * math.sin(u * 2.6), 0.55 * r * math.cos(u * 2.6), u * r * 0.65)))
            tube(R, blanc, vr, [r * 0.02, r * 0.14, r * 0.02], 20, 6)
    for i in range(4):
        x, y = ((-0.16, -0.07), (0.15, -0.10), (0.19, 0.02), (-0.14, -0.13))[i]
        boule(R, mats[(i * 3) % 8], 0.02, (x, y, 0.02), 28)
    S = piece(R, 'sauteuse', (0, 0, 0.2))
    boule(S, lum('sauteuse', (1.0, 0.55, 0.06), 2.0), 0.022, (0, 0, 0), 28)
    lampe(S, (0, 0, 0), 0.12, (1.0, 0.7, 0.3), 0.02)['piece'] = 'lueur_s'
    for i, (z, c) in enumerate(((0.06, (1.0, 0.5, 0.2)), (0.14, (0.4, 0.6, 1.0)))):
        lampe(R, (0.02 * (i * 2 - 1), 0.02, z), 0.10, c, 0.03)
    return R


def bocal_billes_action(R, n):
    p = parties(R)
    for i in range(8):
        m = bpy.data.materials['f_bille%d' % i]
        anime_val(force_de(m), lambda t, i=i: 0.015 + 1.1 * max(0, math.cos(TAU * (t * 2 - i / 8))) ** 7, n)
    pop = lambda t: bosse(0.52, 0.94, t)
    anime(p['bouchon'], 'location', lambda t: (-0.085 * pop(t), 0, 0.252 + 0.13 * pop(t)), n)
    anime(p['bouchon'], 'rotation_euler', lambda t: (0, -1.1 * pop(t), 0), n)
    anime(p['sauteuse'], 'location', lambda t: (0.02 + 0.07 * pop(t), -0.01, 0.185 + 0.20 * pop(t)
                                                - 0.02 * bosse(0.94, 1.0, t)), n)
    anime(p['sauteuse'], 'scale', lambda t: [1 + 0.2 * pop(t)] * 3, n)


# ---------------------------------------------------------------- 10. la grande bille tourbillon

def _ruban(parent, mat, a0, r, larg, tours=0.9, h=0.115):
    n = 60
    v, f = [], []
    for i in range(n + 1):
        u = i / n
        z = -h + 2 * h * u
        a = a0 + TAU * tours * u
        rr = r * math.sin(math.pi * (0.04 + 0.92 * u)) ** 0.9
        l = larg * math.sin(math.pi * u) ** 0.6 + 0.003
        for j, (dr, da) in enumerate(((-l, -0.28), (0, 0), (l, 0.28))):
            v.append(((rr + dr * 0.5) * math.cos(a + da * l / larg), (rr + dr * 0.5) * math.sin(a + da * l / larg),
                      z + dr * 0.35))
    for i in range(n):
        for j in range(2):
            k = i * 3 + j
            f.append((k, k + 1, k + 4, k + 3))
    O._maille('ruban', v, f, mat, parent, angle=180, recalc=False)


def grande_bille(graine=10):
    g = random.Random(graine)
    R = O._racine('grande_bille')
    O._tour(R, M.metal('vieilor', 0.24), [(0.001, 0), (0.105, 0), (0.112, 0.01), (0.102, 0.018), (0.086, 0.024),
                                          (0.080, 0.044), (0.090, 0.056), (0.082, 0.062), (0.072, 0.05), (0.001, 0.046)], 64)
    for i in range(40):
        a = TAU * i / 40
        boule(R, or_(), 0.0042, (0.105 * math.cos(a), 0.105 * math.sin(a), 0.012), 8)
    B = piece(R, 'bille', (0, 0, 0.175))
    o = boule(B, cristal('grande', (0.98, 0.99, 1.0), 0.0, 1.14), 0.128, (0, 0, 0), 96)
    o.visible_shadow = False
    V_ = piece(B, 'tourbillon')
    orange = pbr('r_orange', (0.75, 0.10, 0.0), 0.18, Emission_Color=(1.0, 0.13, 0.0, 1), Emission_Strength=0.2,
                 Coat_Weight=1.0)
    blanc = pbr('r_blanc', (0.92, 0.88, 0.80), 0.18, Emission_Color=(1.0, 0.9, 0.75, 1), Emission_Strength=0.03)
    ambre = pbr('r_ambre', (0.9, 0.55, 0.02), 0.1, Emission_Color=(1.0, 0.4, 0.0, 1), Emission_Strength=0.15)
    for i in range(3):
        a = TAU * i / 3
        _ruban(V_, orange, a, 0.075, 0.042)
        _ruban(V_, blanc, a + 0.75, 0.068, 0.020)
        _ruban(V_, ambre, a + 1.35, 0.040, 0.010, 1.2, 0.10)
    E = piece(B, 'bulles')
    bm = cristal('bulle', (1, 1, 1), 0.0, 1.0)
    brillant = lum('eclat_bulle', (0.9, 0.95, 1.0), 3)
    for i in range(34):
        d = Vector((g.gauss(0, 1), g.gauss(0, 1), g.gauss(0, 1))).normalized() * (0.06 + 0.05 * g.random())
        boule(E, brillant, g.uniform(0.0008, 0.0024), d, 8)
    A = piece(R, 'orbite', (0, 0, 0.175))
    for i in range(48):
        o = grains(A, lum('etincelle_or', (1.0, 0.62, 0.18), 7.0), 1, 0.004, lambda g_, k: (0, 0, 0), g, 'gb%02d' % i)[0]
        o['k'] = i
    lampe(B, (0, 0, 0), 0.04, (1.0, 0.6, 0.25), 0.03)
    return R


def grande_bille_action(R, n):
    p = parties(R)
    lev = lambda t: lisse(0.25, 0.45, t) - lisse(0.72, 0.92, t)
    anime(p['bille'], 'location', lambda t: (0, 0, 0.175 + 0.085 * lev(t) + 0.006 * lev(t) * math.sin(TAU * 6 * t)), n)
    anime(p['tourbillon'], 'rotation_euler', lambda t: (0.22 * math.sin(TAU * t), 0, TAU * (t + 2 * lisse(0.2, 0.85, t))), n)
    anime(p['bulles'], 'rotation_euler', lambda t: (0, 0, -TAU * t), n)
    anime_val(force_de(bpy.data.materials['f_r_orange']), lambda t: 0.15 + 0.7 * lev(t), n)
    anime(p['orbite'], 'location', lambda t: (0, 0, 0.175 + 0.085 * lev(t)), n)
    for o in p['orbite'].children:
        k = o['k']

        def pos(t, k=k):
            a = TAU * (2 * t - k / 48 * 0.6) + (k % 2) * math.pi
            return (0.165 * math.cos(a), 0.165 * math.sin(a), 0.055 * math.sin(a + (k % 2) * 2.4))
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
    arc = [c + (axe * math.cos(a) + cote * math.sin(a)) * r * 1.13 for a in [math.pi * i / 24 for i in range(25)]]
    tube(R, laiton(), arc, 0.0065, 60, 10, aplati=0.55)
    for s in (1, -1):
        tube(R, laiton(), [c + axe * s * r * 1.14, c + axe * s * r * 0.98], 0.0055, 2, 10)
        boule(R, or_(), 0.010, c + axe * s * r * 1.18, 14)
    bas = c - axe * r * 1.14
    tube(R, laiton(), [(0, 0, 0.095), (bas.x * 0.5, 0, 0.11), bas], [0.009, 0.007], 14, 10)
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
            rr = r * (1 + (0.012 + min(0.035, max(0, h - 0.18) * 0.05) * abs(noise.noise(d * 14)) * 2 if terre else 0))
            v.append(d * rr)
            if terre:
                k = min(1, (h - 0.12) * 1.5)
                col.append(Vector((1.0, 0.76, 0.30)).lerp(Vector((0.62, 0.36, 0.09)), k))
            else:
                col.append(Vector((0.10, 0.062, 0.022)) * (2.4 if h > 0.06 else 1.0))
    for i in range(nlat):
        for j in range(nlon):
            a, b = i * nlon + j, i * nlon + (j + 1) % nlon
            f.append((a, b, b + nlon, a + nlon))
    m, nt, b = M._nouvelle('f_globe_or')
    if nt is not None:
        at = M._n(nt, 'ShaderNodeAttribute', attribute_name='col')
        nt.links.new(at.outputs['Color'], b.inputs['Base Color'])
        M._set(b, Metallic=1.0, Roughness=0.46)
        M._relief(nt, b, M._bruit(nt, M._coord(nt), 130, 3), 0.25, 0.002)
    O._maille('terre', v, f, m, G, angle=35, col=col)
    for lat in (0.0, 0.42, -0.42):
        O._anneau(G, laiton(), r * math.cos(lat) * 1.004, 0.0016, 0.0016, (0, 0, r * math.sin(lat)), seg=96)
    villes = [lum('ville%d' % i, (1.0, 0.72, 0.3), 0.2) for i in range(5)]
    g = random.Random(graine)
    nb = 0
    while nb < 45:
        k = g.randrange(len(v))
        if col[k].x > 0.4 and abs(v[k].z) < r * 0.75:
            boule(G, villes[nb % 5], 0.0024, v[k] * 1.012, 8)
            nb += 1
    N = piece(A, 'nef')
    B = pivot(N, (r * 1.18, 0, 0))
    B.scale = (1.7, 1.7, 1.7)
    B.rotation_euler = (0, math.pi / 2, 0)
    coque = pbr('coque_nef', (0.14, 0.04, 0.01), 0.35)
    voile = pbr('voile_nef', (0.9, 0.85, 0.72), 0.5, Emission_Color=(1, 0.85, 0.6, 1), Emission_Strength=0.35)
    # repère local : z = vers l'extérieur du globe, y = sens de la marche
    B.rotation_euler = (0, math.pi / 2, 0)
    Q = pivot(B, (0, 0, 0))
    Q.rotation_euler = (0, 0, 0)
    tube(Q, coque, [(0, -0.022, 0.010), (0, -0.008, 0.003), (0, 0.014, 0.004), (0, 0.026, 0.013)],
         [0.003, 0.009, 0.008, 0.001], 16, 10, aplati=1.0)
    for y, h_ in ((-0.007, 0.036), (0.010, 0.046)):
        tube(Q, coque, [(0, y, 0.006), (0, y, h_ + 0.006)], 0.0011, 2, 6)
        vv = [(-0.014, y, 0.016), (0.014, y, 0.016), (0.010, y + 0.006, h_), (-0.010, y + 0.006, h_), (0, y + 0.011, h_ * 0.65)]
        O._maille('voile', vv, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], voile, Q, recalc=False)
    E = piece(A, 'sillage')
    for i in range(30):
        o = grains(E, lum('etincelle_or', (1.0, 0.62, 0.18), 7.0), 1, 0.0028, lambda g_, k: (0, 0, 0), g, 'gl%02d' % i)[0]
        o['k'] = i
    return R


def globe_action(R, n):
    p = parties(R)
    anime(p['terre'], 'rotation_euler', lambda t: (0, 0, TAU * t), n)
    nef = lambda t: TAU * 2 * t - 2.4
    anime(p['nef'], 'rotation_euler', lambda t: (0.28 * math.sin(nef(t)), 0, nef(t)), n)
    for i in range(5):
        anime_val(force_de(bpy.data.materials['f_ville%d' % i]),
                  lambda t, i=i: 0.15 + 9 * (lisse(0.12 + i * 0.12, 0.18 + i * 0.12, t) - lisse(0.9, 0.98, t)), n)
    for o in p['sillage'].children:
        k = o['k']

        def pos(t, k=k):
            a = nef(t) - 0.10 - k * 0.055
            q = Euler((0.28 * math.sin(nef(t)), 0, 0)).to_matrix()
            return q @ Vector((0.147 * math.cos(a), 0.147 * math.sin(a), 0.004 * math.sin(k * 2.2)))
        anime(o, 'location', pos, n)
        anime(o, 'scale', lambda t, k=k: [1 - k / 31] * 3, n)


# ---------------------------------------------------------------- 14. la fiole qui bouillonne

def fiole(graine=14):
    g = random.Random(graine)
    R = O._racine('fiole')
    zc, r = 0.205, 0.092
    verre = cristal('verre_fiole', (0.97, 1.0, 0.98), 0.0, 1.16)
    prof = [(max(1e-4, r * math.sin(a)), zc - r * math.cos(a)) for a in [math.radians(x) for x in range(0, 163, 6)]]
    prof += [(0.028, zc + r + 0.012), (0.027, zc + r + 0.062), (0.036, zc + r + 0.07)]
    o = O._tour(R, verre, prof, 72, fond=False, angle=70)
    o.visible_shadow = False
    O._anneau(R, verre, 0.032, 0.012, 0.008, (0, 0, zc + r + 0.068), seg=48)
    # liquide : une lueur dans un volume clair
    liq = lum('liquide', (0.16, 0.85, 0.0), 0.55)
    m, nt, b = M._nouvelle('f_potion')
    if nt is not None:
        nt.nodes.remove(b)
        vol = M._n(nt, 'ShaderNodeEmission', name='em')
        tc = M._n(nt, 'ShaderNodeTexCoord')
        mp = M._n(nt, 'ShaderNodeMapping', name='mapping')
        nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
        br = M._bruit(nt, mp.outputs['Vector'], 24, 3, 0.6, 1.2)
        col = M._rampe(nt, br, ((0.38, (0.02, 0.22, 0.0)), (0.55, (0.14, 0.75, 0.0)), (0.70, (0.75, 1.0, 0.08))))
        nt.links.new(col, vol.inputs['Color'])
        vol.inputs['Strength'].default_value = 9.0
        nt.links.new(vol.outputs[0], nt.nodes['Material Output'].inputs['Volume'])
    niveau = 0.018
    lp = [(max(1e-4, (r - 0.004) * math.sin(a)), zc - (r - 0.004) * math.cos(a)) for a in
          [math.radians(x) for x in range(0, 103, 6)]]
    O._tour(R, m, lp, 72, fond=True, angle=70).visible_shadow = False
    ecume = lum('ecume', (0.55, 1.0, 0.08), 1.1)
    surf = lp[-1]
    E = piece(R, 'ecume', (0, 0, surf[1]))
    for i in range(120):
        a, q = g.uniform(0, TAU), math.sqrt(g.random()) * surf[0] * 0.95
        o = boule(E, ecume, g.uniform(0.0025, 0.0085), (q * math.cos(a), q * math.sin(a), g.uniform(-.004, .004)), 10)
        o['k'] = i
    B = piece(R, 'bulles')
    bulle = pbr('bulle_v', (0.6, 1.0, 0.3), 0.02, Transmission_Weight=1.0, IOR=0.75, Emission_Color=(0.5, 1.0, 0.1, 1),
                Emission_Strength=0.35)
    for i in range(34):
        o = boule(B, bulle, g.uniform(0.004, 0.012), (0, 0, 0), 14)
        o['a'], o['q'], o['d'] = g.uniform(0, TAU), math.sqrt(g.random()), g.random()
    # trépied et brûleur
    for k in range(3):
        a = TAU * k / 3 + math.radians(90 + 60)
        d = Vector((math.cos(a), math.sin(a), 0))
        H = lambda x, z: d * x + Vector((0, 0, z))
        tube(R, laiton(), [H(0.118, 0.004), H(0.138, 0.016), H(0.118, 0.032), H(0.094, 0.065), H(0.080, 0.12),
                           H(0.084, 0.15), H(0.098, 0.162), H(0.092, 0.174)], [0.004, 0.007, 0.008, 0.003], 50, 8)
        boule(R, or_(), 0.008, H(0.084, 0.148), 10)
    O._anneau(R, laiton(), 0.079, 0.012, 0.008, (0, 0, 0.148), seg=64)
    O._tour(R, M.metal('vieilor', 0.25), [(0.001, 0.004), (0.042, 0.004), (0.048, 0.022), (0.038, 0.04), (0.014, 0.046),
                                          (0.012, 0.062), (0.001, 0.063)], 40)
    F = piece(R, 'flamme_f', (0, 0, 0.062))
    O._tour(F, lum('flamme_o', (1.0, 0.42, 0.04), 7), [(0.001, 0), (0.010, 0.008), (0.011, 0.018), (0.006, 0.032), (0.001, 0.048)], 20)
    boule(F, lum('flamme_b', (0.1, 0.35, 1.0), 5), 0.0075, (0, 0, 0.007), 12)
    C = piece(R, 'bouchon', (0, 0, zc + r + 0.066))
    O._tour(C, _liege(), [(0.001, -0.004), (0.025, -0.004), (0.033, 0.034), (0.001, 0.036)], 32)
    A = piece(R, 'rond', (0, 0, zc + r + 0.08))
    mf = lum('fumee_v', (0.25, 1.0, 0.1), 1.6)
    v, fc = [], []
    pts = [Vector((0.03 * math.cos(TAU * i / 40), 0.03 * math.sin(TAU * i / 40), 0.004 * math.sin(TAU * i / 40 * 5)))
           for i in range(41)]
    O._tube_data(v, fc, pts, 0.0055, 8, False)
    O._maille('rond_fumee', v, fc, mf, A)
    lampe(R, (0, -0.02, zc - 0.03), 0.35, (0.35, 1.0, 0.05), 0.04)['piece'] = 'verte'
    lampe(R, (0, -0.03, 0.09), 0.08, (1.0, 0.5, 0.12), 0.008)
    return R


def fiole_action(R, n):
    p = parties(R)
    zc = 0.205
    for o in p['bulles'].children:
        a, q, d = o['a'], o['q'], o['d']

        def pos(t, a=a, q=q, d=d):
            u = (t * 3 + d) % 1
            z = zc - 0.082 + 0.095 * u
            rm = math.sqrt(max(0.0004, 0.080 ** 2 - (z - zc) ** 2))
            return (q * rm * math.cos(a) + 0.006 * math.sin(u * 14 + a), q * rm * math.sin(a), z)
        anime(o, 'location', pos, n)
        anime(o, 'scale', lambda t, d=d: [(0.35 + 0.9 * ((t * 3 + d) % 1)) * (1 + 0.5 * bosse(0.4, 0.8, t))] * 3, n)
    for o in p['ecume'].children:
        k = o['k']
        anime(o, 'scale', lambda t, k=k: [0.35 + 0.9 * math.sin(math.pi * ((t * 4 + k * 0.618) % 1)) ** 2
                                          + 0.9 * bosse(0.48, 0.8, t) * (k % 3 == 0)] * 3, n)
    anime(p['flamme_f'], 'scale', lambda t: (1 - 0.12 * math.sin(TAU * 9 * t), 1,
                                             1 + 0.22 * math.sin(TAU * 7 * t) + 0.5 * bosse(0.3, 0.6, t)), n)
    pop = lambda t: bosse(0.55, 0.93, t)
    anime(p['bouchon'], 'location', lambda t: (0.07 * pop(t), 0, zc + 0.158 + 0.11 * pop(t)), n)
    anime(p['bouchon'], 'rotation_euler', lambda t: (0, TAU * lisse(0.57, 0.9, t), 0), n)
    u = lambda t: min(1, max(0, (t - 0.56) / 0.40))
    anime(p['rond'], 'location', lambda t: (-0.01 * u(t), 0, zc + 0.175 + 0.14 * u(t)), n)
    anime(p['rond'], 'scale', lambda t: [max(0.001, math.sin(math.pi * u(t)) ** 0.4 * (0.6 + 1.5 * u(t)))] * 2
          + [max(0.001, 1 - u(t))], n)
    em = bpy.data.materials['f_potion'].node_tree.nodes
    anime_val(em['em'].inputs['Strength'], lambda t: 7 + 6 * bosse(0.35, 0.75, t), n)
    for i in range(n + 1):
        t = (i % n) / n
        em['mapping'].inputs['Location'].default_value = (0.01 * math.sin(TAU * t), 0, -0.05 * math.sin(math.pi * t))
        em['mapping'].inputs['Location'].keyframe_insert('default_value', frame=i + 1)


# ---------------------------------------------------------------- 15. le dragon de bois

def dragon(graine=15):
    R = O._racine('dragon')
    b1 = M.bois('miel')
    b2 = grenu('bois_ventre', (0.55, 0.30, 0.10), 0.35, 0.3, 60, Coat_Weight=0.4)
    b3 = M.bois('acajou')
    noir = pbr('oeil_dragon', (0.012, 0.004, 0.002), 0.1, Coat_Weight=1.0)
    ivoire = pbr('ivoire', (0.85, 0.75, 0.52), 0.25, Coat_Weight=0.4)
    rose = pbr('langue', (0.55, 0.07, 0.09), 0.35, Coat_Weight=0.5)

    def cheville(par, p, r=0.012):
        boule(par, laiton(), r, p, 14, (1, 0.55, 1))
    O._tour(R, velours_profond('vert'), [(0.001, 0), (0.19, 0), (0.205, 0.014), (0.19, 0.028), (0.001, 0.034)], 64,
            ech=(1.2, 0.92, 1))
    O._anneau(R, laiton(), 0.20, 0.007, 0.007, (0, 0, 0.010), seg=96).scale = (1.2, 0.92, 1)
    z0 = 0.03
    C = piece(R, 'corps', (0, 0, z0))
    boule(C, b1, 0.062, (0.005, 0.012, 0.085), 36, (1.0, 0.95, 1.25))
    for i in range(7):         # plaques du ventre
        u = i / 6
        z = 0.038 + 0.115 * u
        w = 0.043 * math.sin(math.pi * (0.22 + 0.62 * u))
        yb = -0.046 - 0.006 * math.sin(math.pi * u)
        tube(C, b2, [(-w, yb + 0.022, z + 0.006), (-w * 0.5, yb + 0.002, z), (0.0, yb - 0.004, z - 0.002),
                     (w * 0.5, yb + 0.002, z), (w, yb + 0.022, z + 0.006)], [0.007, 0.010, 0.007], 20, 8, aplati=0.6)
    for s in (-1, 1):          # pattes
        boule(C, b1, 0.043, (s * 0.062, 0.012, 0.045), 28, (0.8, 1.05, 1.05))
        cheville(C, (s * 0.092, 0.005, 0.052), 0.015)
        tube(C, b1, [(s * 0.065, -0.01, 0.032), (s * 0.085, -0.07, 0.022)], [0.022, 0.017], 8, 14)
        boule(C, b1, 0.027, (s * 0.09, -0.085, 0.028), 24, (0.95, 0.65, 1.1))
        boule(C, b2, 0.016, (s * 0.09, -0.101, 0.023), 16, (0.95, 0.4, 1.0))
        for k in (-1, 0, 1):
            boule(C, ivoire, 0.0065, (s * 0.09 + k * 0.016, -0.096, 0.054 - abs(k) * 0.006), 10, (0.8, 1.1, 1.1))
        tube(C, b1, [(s * 0.04, -0.028, 0.13), (s * 0.052, -0.058, 0.085), (s * 0.028, -0.07, 0.022)],
             [0.019, 0.014, 0.012], 20, 12)
        cheville(C, (s * 0.056, -0.066, 0.086), 0.009)
        boule(C, b1, 0.018, (s * 0.027, -0.077, 0.015), 18, (1.1, 1.25, 0.75))
        for k in (-1, 0, 1):
            tube(C, ivoire, [(s * 0.027 + k * 0.012, -0.096, 0.016), (s * 0.027 + k * 0.014, -0.108, 0.005)],
                 [0.0048, 0.0006], 4, 8)
        cheville(C, (s * 0.048, -0.022, 0.138), 0.012)
    # queue en anneaux
    chemin = O._catmull([Vector(p) for p in ((0.03, 0.05, 0.045), (0.11, 0.07, 0.022), (0.18, 0.03, 0.016),
                                             (0.19, -0.05, 0.016), (0.15, -0.085, 0.03), (0.15, -0.08, 0.07))], 26)
    for i in range(25):
        rr = 0.030 * (1 - i / 30)
        a, b = chemin[i], chemin[i + 1]
        tube(C, b1 if i % 2 else b3, [a, a.lerp(b, 0.5), b.lerp(a, -0.05)], [rr * 0.82, rr, rr * 0.84], 5, 14)
        if i % 2 == 0:
            tube(C, b3, [a + Vector((0, 0, rr * 0.7)), a + Vector((0.004, 0, rr + 0.016))], [rr * 0.35, 0.0008], 4, 6)
    bout = chemin[-1]
    for s in (-1, 1):
        O._maille('feuille_q', [bout, bout + Vector((s * 0.028, 0, 0.024)), bout + Vector((0, 0, 0.065)),
                                bout + Vector((0, 0.002, 0.022))], [(0, 1, 3), (1, 2, 3)], b3, C, lisse=False, recalc=False)
    # ailes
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
    # cou et tête
    N = piece(C, 'cou', (0, -0.008, 0.15))
    tube(N, b1, [(0, 0, -0.01), (0, -0.018, 0.035), (0, -0.012, 0.072)], [0.032, 0.025, 0.025], 16, 18)
    for i in range(4):
        tube(N, b2, [(-0.017, -0.022 - 0.008 * math.sin(i), 0.004 + i * 0.018), (0, -0.046 + i * 0.003, 0.002 + i * 0.018),
                     (0.017, -0.022 - 0.008 * math.sin(i), 0.004 + i * 0.018)], [0.005, 0.0085, 0.005], 14, 8, aplati=0.6)
        tube(N, b3, [(0, 0.012, 0.012 + i * 0.017), (0, 0.042, 0.022 + i * 0.019)], [0.008, 0.0008], 3, 6)
    H = piece(N, 'crane', (0, -0.012, 0.072))
    boule(H, b1, 0.05, (0, 0.002, 0.032), 36, (1.02, 0.95, 0.88))
    boule(H, b1, 0.030, (0, -0.048, 0.022), 28, (1.08, 1.25, 0.72))
    boule(H, b2, 0.024, (0, -0.05, 0.010), 24, (1.1, 1.2, 0.35))
    for s in (-1, 1):
        boule(H, noir, 0.0042, (s * 0.013, -0.080, 0.031), 10, (1, 0.7, 0.8))
        boule(H, b1, 0.017, (s * 0.027, -0.028, 0.049), 20)
        tube(H, noir, [(s * 0.014, -0.046, 0.052), (s * 0.028, -0.047, 0.043), (s * 0.042, -0.038, 0.052)],
             [0.0012, 0.0028, 0.0012], 16, 8)
        tube(H, b3, [(s * 0.012, -0.036, 0.062), (s * 0.030, -0.028, 0.069), (s * 0.045, -0.012, 0.062)],
             [0.004, 0.0075, 0.002], 14, 8)
        tube(H, ivoire, [(s * 0.027, 0.01, 0.068), (s * 0.044, 0.034, 0.095), (s * 0.042, 0.062, 0.10)],
             [0.012, 0.007, 0.001], 20, 10)
        for k in range(3):
            a_ = Vector((s * 0.046, 0.01, 0.040 - k * 0.017))
            O._maille('oreille', [a_, a_ + Vector((s * 0.048, 0.022, 0.018 - k * 0.012)), a_ + Vector((s * 0.008, 0.012, -0.014))],
                      [(0, 1, 2)], b3, H, lisse=False, recalc=False)
            tube(H, b1, [a_, a_ + Vector((s * 0.048, 0.022, 0.018 - k * 0.012))], [0.004, 0.0008], 3, 6)
        tube(H, ivoire, [(s * 0.020, -0.068, 0.008), (s * 0.020, -0.070, -0.008)], [0.0036, 0.0004], 4, 8)
    J = piece(H, 'machoire', (0, -0.008, 0.008))
    boule(J, b1, 0.026, (0, -0.035, -0.006), 24, (1.0, 1.35, 0.42))
    boule(J, rose, 0.018, (0, -0.032, 0.003), 20, (0.9, 1.5, 0.3))
    for s in (-1, 1):
        tube(J, ivoire, [(s * 0.015, -0.060, 0.0), (s * 0.015, -0.062, 0.014)], [0.0032, 0.0004], 4, 8)
        cheville(J, (s * 0.044, 0.006, 0.006), 0.009)
    # l'éternuement : petite flamme et fumée
    F = piece(H, 'souffle', (0, -0.09, 0.004))
    fo, fj = lum('souffle_o', (1.0, 0.30, 0.02), 6), lum('souffle_j', (1.0, 0.75, 0.15), 9)
    g = random.Random(graine)
    for i in range(46):
        u = g.random()
        boule(F, fj if u < 0.35 else fo, 0.003 + 0.010 * u,
              (g.uniform(-1, 1) * 0.035 * u, -u * 0.11, g.uniform(-1, 1) * 0.03 * u - 0.012 * u), 8)
    return R


def dragon_action(R, n):
    p = parties(R)
    bail = lambda t: lisse(0.08, 0.38, t) - lisse(0.52, 0.68, t)
    hoquet = lambda t: bosse(0.70, 0.90, t)
    anime(p['machoire'], 'rotation_euler', lambda t: (0.80 * bail(t) + 0.45 * hoquet(t) + 0.03, 0, 0), n)
    anime(p['crane'], 'rotation_euler', lambda t: (-0.48 * bail(t) + 0.15 * hoquet(t) + 0.04 * math.sin(TAU * t), 0,
                                                   0.22 * math.sin(TAU * t) * (1 - bail(t))), n)
    anime(p['cou'], 'rotation_euler', lambda t: (-0.28 * bail(t) + 0.22 * hoquet(t), 0.06 * math.sin(TAU * t), 0), n)
    anime(p['corps'], 'scale', lambda t: (1 + 0.035 * bail(t), 1 + 0.035 * bail(t), 1 + 0.06 * bail(t)
                                          - 0.035 * hoquet(t)), n)
    for s, c in ((-1, 'aile_g'), (1, 'aile_d')):
        anime(p[c], 'rotation_euler', lambda t, s=s: (0, s * (0.30 - 0.75 * bail(t) - 0.25 * hoquet(t)),
                                                      s * (0.45 - 0.5 * bail(t))), n)
    anime(p['souffle'], 'scale', lambda t: [max(0.001, hoquet(t) ** 0.7)] * 3, n)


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
                        0.46, 0, 10, expo=-0.35),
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
                 0.04, 10, 18),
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
                'bulles, rond de fumée verte', 'le grenier-laboratoire de la maison de poupée', 0.47, 0, 10, 36, 11),
    'dragon': _f('dragon', 'Le dragon de bois bâille.', 'merveille', 'boucle',
                 'bâillement qui grince, puis « atchi »', 'petite flamme au réveil', 'le champ de bataille du parquet',
                 0.42, -30, 10, 36, 10),
    'armillaire': _f('armillaire', 'Une sphère armillaire. Parfois, tout s\'aligne.', 'armillaire', 'boucle',
                     'rouages fins, puis une note claire', 'éclat doré du soleil', 'la maison de poupée', 0.25, 10, 12,
                     36, 10, expo=-0.2),
}


def _entree(d):
    e = {k: v for k, v in d.items() if k not in ('fonction', 't')}
    e.update(faire=globals()[d['fonction']], action=globals()[d['fonction'] + '_action'], pose=d['t'])
    return e


# préfixe « f- » : les identifiants sont aussi des noms de dossier, partagés entre les familles
MERVEILLES = {'f-' + k: _entree(v) for k, v in FICHES.items()}
