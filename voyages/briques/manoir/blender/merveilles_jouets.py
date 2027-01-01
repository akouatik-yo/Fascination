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
from mathutils import Matrix, Vector

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import objets as O
import objets_matieres as M

TAU = math.tau
TEX = os.path.join(ICI, '..', 'merveilles', '_tex')


# ---------------------------------------------------------------- animation

def lisse(a, b, t):
    """Marche douce de 0 à 1 entre a et b."""
    u = min(1.0, max(0.0, (t - a) / (b - a)))
    return u * u * (3 - 2 * u)


def bosse(a, b, t):
    """0, monte à 1 au milieu de [a, b], redescend."""
    return math.sin(math.pi * (t - a) / (b - a)) if a < t < b else 0.0


def anime(o, chemin, f, n):
    for i in range(n):
        setattr(o, chemin, f(i / n))
        o.keyframe_insert(chemin, frame=i)


def anime_val(prise, f, n):
    for i in range(n):
        prise.default_value = f(i / n)
        prise.keyframe_insert('default_value', frame=i)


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
    return M.uni('f_' + nom, couleur, rugo, 0.0, relief, ech, **k)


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
    n = 14
    d = Vector((math.cos(angle), 0, math.sin(angle)))
    p = Vector((-d.z, 0, d.x))
    v, f = [], []
    for i in range(n + 1):
        u = i / n
        l = larg * 1.18 * (math.sin(math.pi * min(0.94, u * 0.88 + 0.06)) ** 0.42) * (1 - 0.18 * u)
        c = Vector(base) + d * long * u + p * courbe * long * u * u + Vector((0, y - 0.012 * u * u, 0))
        dent = 1 + 0.06 * math.sin(u * 40)
        v += [c + p * l * dent, c + Vector((0, -l * 0.22, 0)), c - p * l * 0.8 * dent]
    for i in range(n):
        a = i * 3
        f += [(a, a + 1, a + 4, a + 3), (a + 1, a + 2, a + 5, a + 4)]
    O._maille('plume', v, f, mat, parent, angle=70, recalc=False)
    tube(parent, mat, [Vector(base) + Vector((0, y - 0.004, 0)),
                       Vector(base) + d * long * 0.5 + p * courbe * long * 0.25 + Vector((0, y - larg * 0.3, 0)),
                       Vector(base) + d * long * 0.92 + p * courbe * long * 0.85 + Vector((0, y - 0.014, 0))],
         [0.0022, 0.0006], 8, 5)


def _aile(parent, sens, g):
    mat = grenu('plume', (0.86, 0.80, 0.70), 0.55, 0.5, 260, Sheen_Weight=0.6, Emission_Color=(0.9, 0.7, 0.5, 1),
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
    O._tour(R, M.velours('rouge'), [(0.006, 0.052), (0.05, 0.074), (0.105, 0.078), (0.142, 0.062), (0.153, 0.042),
                                    (0.14, 0.03), (0.001, 0.03)], 96, fond=False,
            module=lambda t, i: 1 + 0.07 * (abs(math.sin(t * 6)) ** 0.35 - 0.8))
    boule(R, M.velours('rouge'), 0.013, (0, 0, 0.058), 20, (1, 1, 0.6))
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
    fond = pbr('fond_nuit', (0.004, 0.006, 0.03), 0.4, Emission_Color=(0.02, 0.03, 0.16, 1), Emission_Strength=0.5)
    O._boite(T, fond, (lx - 0.04, ly - 0.04, 0.002), (0, 0, 0.0135), 0)
    G = piece(T, 'galaxie', (0, 0.0, 0.016))
    mat = texture_lum('galaxie.png', 2.6, _galaxie_repli)
    nb, ra = 64, 0.196
    me = bpy.data.meshes.new('disque')
    me.from_pydata([(ra * math.cos(TAU * i / nb), ra * math.sin(TAU * i / nb), 0) for i in range(nb)], [],
                   [tuple(range(nb))])
    uv = me.uv_layers.new()
    for i in range(nb):
        uv.data[i].uv = (0.5 + 0.5 * math.cos(TAU * i / nb), 0.5 + 0.5 * math.sin(TAU * i / nb))
    me.materials.append(mat)
    d = O._lier(bpy.data.objects.new('disque', me))
    d.parent = G
    d.scale = (1.0, 0.76, 1.0)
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
    O._boite(R, M.velours('rouge'), (lx - 0.045, ly - 0.045, 0.008), (0, 0, haut - 0.048), 0.002)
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
    O._boite(V, M.velours('rouge'), (lx - 0.05, ly - 0.05, 0.006), (0, -ly / 2, -0.002), 0.002)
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
    for k in range(3):
        a = TAU * k / 3 - math.pi / 2 + 0.5
        d = Vector((math.cos(a), math.sin(a), 0))
        tube(R, laiton(), [d * 0.055 + Vector((0, 0, 0.07)), d * 0.115 + Vector((0, 0, 0.09)),
                           d * 0.128 + Vector((0, 0, 0.14)), d * 0.116 + c * 0 + Vector((0, 0, 0.17))],
             [0.012, 0.010, 0.006, 0.003], 30, 10)
        boule(R, or_(), 0.008, d * 0.117 + Vector((0, 0, 0.172)), 10)
        tube(R, laiton(), [d * 0.10 + Vector((0, 0, 0.082)), d * 0.135 + Vector((0, 0, 0.07)),
                           d * 0.128 + Vector((0, 0, 0.052)), d * 0.112 + Vector((0, 0, 0.062))], [0.008, 0.002], 24, 8)
    o = boule(R, cristal('boule', (0.93, 0.99, 1.0), 0.0, 1.16), r, c, 96)
    o.visible_shadow = False
    F = piece(R, 'fumee', c)
    mat = _fumee('lueur_turquoise', (0.04, 0.85, 0.72), 55.0)
    boule(F, mat, r * 0.94, (0, 0, 0), 48)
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
    L = lampe(R, c, 1.2, (0.15, 1.0, 0.8), 0.07)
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
    anime_val(f, lambda t: 40 + 30 * math.sin(math.pi * t) ** 2, n)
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
        _cheval(H, dore if i == 4 else blanc, selles[i % 3], crin)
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
    rouge = M.velours('rouge')
    noir = pbr('oeil_singe', (0.006, 0.003, 0.002), 0.04, Coat_Weight=1.0)
    # tambour
    O._tour(R, pbr('fut', (0.02, 0.11, 0.22), 0.25, Coat_Weight=0.6), [(0.001, 0.008), (0.138, 0.008), (0.138, 0.082),
                                                                         (0.001, 0.082)], 56)
    for z in (0.012, 0.08):
        O._anneau(R, laiton(), 0.14, 0.016, 0.012, (0, 0, z), seg=64)
    for i in range(12):
        a, b = TAU * i / 12, TAU * (i + 0.5) / 12
        for c in (a, TAU * (i + 1) / 12):
            tube(R, pbr('corde', (0.75, 0.6, 0.35), 0.5), [(0.141 * math.cos(c), 0.141 * math.sin(c), 0.076),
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
        boule(T, pbr('blanc_oeil', (0.85, 0.82, 0.75), 0.15), 0.0135, (s * 0.020, -0.054, 0.057), 20, (1, 0.6, 1.1))
        boule(T, noir, 0.0095, (s * 0.019, -0.0605, 0.056), 20, (1, 0.6, 1.05))
        boule(T, lum('reflet', (1, 1, 1), 3), 0.0022, (s * 0.019 - 0.004, -0.0668, 0.061), 8)
        tube(T, pbr('sourcil', (0.05, 0.018, 0.008), 0.7), [(s * 0.006, -0.060, 0.074), (s * 0.020, -0.062, 0.081),
             (s * 0.035, -0.054, 0.075)], [0.002, 0.0032, 0.0015], 14, 8)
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
        C.rotation_euler = (0, -s * math.pi / 2, -s * 0.25)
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


# ---------------------------------------------------------------- fiches

def _f(fonction, etiquette, famille, boucle, son, effet, lieu, t, az=18, el=14, images=30, cadence=12):
    return dict(fonction=fonction, etiquette=etiquette, famille=famille, boucle=boucle, son=son, effet=effet,
                lieu=lieu, t=t, az=az, el=el, images=images, cadence=cadence)


FICHES = {
    'soulier': _f('soulier', 'La chaussure ailée bat des ailes.', 'merveille', 'boucle',
                  'froissement de plumes, grelots', 'sillage d\'étincelles dorées', 'la vitrine', 0.03, 8, 12),
    'tiroir-galaxie': _f('tiroir_galaxie', 'Le tiroir du bas contient la nuit entière. Refermez doucement.',
                         'insolite', 'boucle', 'bois qui glisse, souffle cristallin', 'étoile filante',
                         'le mur de tiroirs', 0.52, 22, 34),
    'boite-musique-cygne': _f('boite_musique', 'Trois notes de boîte à musique.', 'boite-musique', 'boucle',
                              'trois notes de peigne d\'acier', 'notes lumineuses', 'la vitrine', 0.70, 20, 24),
    'boule-cristal': _f('boule_cristal', 'Dans la boule de verre, une lueur turquoise.', 'merveille', 'boucle',
                        'bourdon grave et verre frotté', 'lueur turquoise, poisson d\'or', 'l\'étagère des jeux',
                        0.46, 0, 10),
    'manege': _f('manege', 'Le petit manège de chevaux tourne.', 'merveille', 'boucle',
                 'orgue de Barbarie lointain', 'poussière d\'or du cheval qui s\'échappe', 'l\'étagère des jeux',
                 0.53, 14, 10, 36, 10),
    'singe': _f('singe', 'Le singe frappe ses cymbales !', 'merveille', 'boucle', 'trois coups de cymbales',
                'éclats dorés', 'l\'étagère des jeux', 0.82, 14, 8),
}
