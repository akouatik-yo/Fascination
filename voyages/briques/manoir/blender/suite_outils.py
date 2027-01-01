"""Aides communes des objets neufs (`p-…`, merveilles_suite.py)."""
import math
import os
import random

import bpy
from mathutils import Vector, Matrix, Euler, noise

import objets as O
import objets_matieres as M
import merveilles_jouets as J
from decor_insolite import _sculpte
from reprises_a import _nv, _maths, effacer, lisse, bosse, V3, PI, TAU, _longueur
from reprises_b import pbr, lum, maille, grille, vide, voile_fin
from reprises_c import mat_col, peindre
from merveilles_vivant import cle, cle_forme

IMG = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'merveilles', '_images')
CAT = {}
D = {}


def entree(ident, faire, action, etiquette, son, effet, lieu, **k):
    d = dict(etiquette=etiquette, famille='trouvailles', faire=faire, action=action, images=32, cadence=12,
             boucle='boucle', son=son, effet=effet, lieu=lieu, az=12, el=12, pose=0.5, marge=1.04)
    d.update(k)
    CAT[ident] = d


anime = J.anime            # anime(objet, attribut, f(t), n)


def voir(o, f, n):
    for x in [o, *o.children_recursive]:
        anime(x, 'hide_render', lambda t: not f(t), n)


def or_():
    return M.metal('vieilor', 0.22)


def or_vif():
    m = bpy.data.materials.get('p_or_vif')
    return m or pbr('p_or_vif', (1.0, 0.58, 0.13), 0.2, 1.0, 0.10, (1.0, 0.45, 0.05))


def bois(nom='acajou', sombre=(0.030, 0.007, 0.002), clair=(0.22, 0.065, 0.016), fil='x'):
    return J.bois_vrai('p_' + nom, sombre, clair, fil, 7, 0.25, 0.3, False)


def socle(R, r, h=0.045, mat=None, z=0.0, n=64):
    """Socle tourné de bois à filets d'or ; rend l'altitude du dessus."""
    m = mat or bois()
    O._tour(R, m, [(0.001, z), (r * 1.06, z), (r * 1.08, z + h * 0.22), (r * 0.96, z + h * 0.42), (r * 0.94, z + h * 0.72),
                   (r * 1.0, z + h * 0.86), (r * 0.97, z + h), (0.001, z + h)], n)
    for rr, zz in ((r * 0.975, z + h * 0.42), (r * 1.003, z + h * 0.87)):
        O._anneau(R, or_(), rr, h * 0.10, h * 0.09, (0, 0, zz), seg=n)
    return z + h


def tube(par, mat, pts, r, n=24, cotes=8, **k):
    return O._tube(par, mat, [V3(p) for p in pts], r, n, cotes, **k)


def boule(par, mat, r, pos=(0, 0, 0), ech=(1, 1, 1), seg=24):
    return O._sphere(par, mat, r, pos, seg, max(6, seg * 2 // 3), ech)


def boite(par, mat, dim, pos=(0, 0, 0), ch=0.003, rot=(0, 0, 0), seg=2):
    return O._boite(par, mat, dim, pos, ch, seg, rot)


def sculpte(par, mat, formes, voxel=0.004, lisse_=2, peinture=None, nom='sc'):
    o = _sculpte(par, mat, formes, voxel, lisse_, nom)
    if peinture:
        o.data.update()
        peindre(o, peinture)
    return o


def loft_x(par, mat, stations, m=40, n=48, nom='loft', f_col=None, module=None):
    """Corps le long de x : stations (x, demi-largeur, z centre, demi-hauteur) lissées."""
    a = O._catmull([V3((x, w, 0)) for x, w, c, h in stations], n)
    b = O._catmull([V3((x, c, h)) for x, w, c, h in stations], n)
    v, f, col = [], [], []
    for i, (p, q) in enumerate(zip(a, b)):
        for j in range(m):
            t = TAU * j / m
            k = module(i / (len(a) - 1), t) if module else 1.0
            pt = V3((p.x, max(0.0005, p.y) * math.cos(t) * k, q.y + max(0.0005, q.z) * math.sin(t) * k))
            v.append(pt)
            if f_col:
                col.append(f_col(pt, i / (len(a) - 1), t))
    for i in range(len(a) - 1):
        for j in range(m):
            f.append((i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j))
    f += [tuple(range(m - 1, -1, -1)), tuple(range((len(a) - 1) * m, len(a) * m))]
    return maille(nom, v, f, mat, par, col=col or None)


def revol(par, mat, profil, seg=72, n=48, nom='revol', f_col=None, module=None, pos=(0, 0, 0)):
    """Révolution lissée autour de z : profil [(r, z)] ; module(a, z) multiplie le rayon ; f_col(a, z)."""
    pts = O._catmull([V3((r, z, 0)) for r, z in profil], n)
    v, f, col = [], [], []
    for p in pts:
        for j in range(seg):
            a = TAU * j / seg
            r = max(0.0005, p.x) * (module(a, p.y) if module else 1.0)
            v.append(V3((r * math.cos(a), r * math.sin(a), p.y)) + V3(pos))
            if f_col:
                col.append(f_col(a, p.y))
    for i in range(len(pts) - 1):
        for j in range(seg):
            f.append((i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j))
    return maille(nom, v, f, mat, par, col=col or None)


def etoile(par, mat, r, pos=(0, 0, 0), ep=0.30, n=5):
    v = [V3((0, -r * ep, 0)), V3((0, r * ep, 0))]
    for i in range(2 * n):
        a = PI / 2 + PI * i / n
        q = r if i % 2 == 0 else r * 0.45
        v.append(V3((q * math.cos(a), 0, q * math.sin(a))))
    f = []
    for i in range(2 * n):
        a, b = 2 + i, 2 + (i + 1) % (2 * n)
        f += [(0, a, b), (1, b, a)]
    o = maille('etoile', v, f, mat, par, lisser=False)
    o.location = pos
    return o


def feuille(par, mat, base, bout, larg, normale=(0, -1, 0.3), creux=0.25, nom='fl'):
    base, bout = V3(base), V3(bout)
    d = bout - base
    nz = V3(normale).normalized()
    c = nz.cross(d)
    if c.length < 1e-6:
        c = V3((1, 0, 0))
    c.normalize()
    v, f = grille(10, 6, lambda a, b: base + d * a + c * ((2 * b - 1) * larg * math.sin(PI * min(0.97, a * 0.94 + 0.03)) ** 0.8)
                  + nz * (creux * larg * ((2 * b - 1) ** 2 + math.sin(PI * a))))
    return maille(nom, v, f, mat, par)


def lampe(par, pos, e, col, r=0.02):
    return J.lampe(par, pos, e, col, r)


def grains(par, mat, nb, r, g=None):
    return J.grains(par, mat, nb, r, lambda g_, k: (0, 0, 0), g or random.Random(nb))


def image_mat(nom, fichier, lueur=0.3, rugo=0.6, alpha=False, teinte=None):
    """Matière portant une image (UV) ; `alpha` : le noir devient transparent ; `teinte` multiplie."""
    m = pbr(nom, (0.5, 0.4, 0.3), rugo)
    chemin = os.path.join(IMG, fichier)
    if not os.path.exists(chemin):
        return m
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    t = nt.nodes.new('ShaderNodeTexImage')
    t.image = bpy.data.images.load(chemin, check_existing=True)
    t.extension = 'EXTEND'
    sortie = t.outputs['Color']
    if teinte:
        mul = nt.nodes.new('ShaderNodeVectorMath')
        mul.operation = 'MULTIPLY'
        nt.links.new(sortie, mul.inputs[0])
        mul.inputs[1].default_value = teinte
        sortie = mul.outputs[0]
    nt.links.new(sortie, b.inputs['Base Color'])
    nt.links.new(sortie, b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = lueur
    if alpha:
        gris = nt.nodes.new('ShaderNodeRGBToBW')
        nt.links.new(t.outputs['Color'], gris.inputs[0])
        r = nt.nodes.new('ShaderNodeMapRange')
        r.inputs['From Min'].default_value, r.inputs['From Max'].default_value = 0.01, 0.04
        nt.links.new(gris.outputs[0], r.inputs['Value'])
        nt.links.new(r.outputs['Result'], b.inputs['Alpha'])
        bpy.context.scene.cycles.transparent_max_bounces = 48
    return m


def panneau(par, mat, larg, haut, u=(0, 1), v=(0, 1), nom='pan', courbe=0.0, nu=8):
    """Rectangle vertical, base à z = 0, face -Y, UV choisis."""
    pts, uvs = [], []
    for j in range(2):
        for i in range(nu + 1):
            s = i / nu
            pts.append(V3(((s - 0.5) * larg, courbe * (2 * s - 1) ** 2, j * haut)))
            uvs.append((u[0] + (u[1] - u[0]) * s, v[0] + (v[1] - v[0]) * j))
    f = [(i, i + 1, i + nu + 2, i + nu + 1) for i in range(nu)]
    return maille(nom, pts, f, mat, par, uvs=uvs, lisser=False)


def souris(par, ech=1.0, echarpe=True, nom='souris'):
    """Petite souris assise, face -Y, pieds à z = 0, haute d'environ 0.075*ech."""
    S = vide(par, nom=nom)
    poil = pbr(nom + '_poil', (0.36, 0.22, 0.12), 0.85, 0.0, 0.10, Sheen_Weight=0.7)
    ventre = pbr(nom + '_ventre', (0.75, 0.60, 0.42), 0.85, 0.0, 0.14, Sheen_Weight=0.7)
    rose = pbr(nom + '_rose', (0.85, 0.30, 0.30), 0.5, 0.0, 0.14)
    noir = pbr(nom + '_noir', (0.004, 0.003, 0.003), 0.03)
    sculpte(S, poil, [('b', (0, 0, 0.022), 0.021, (1, 0.9, 1.1)), ('b', (0, 0.003, 0.012), 0.022, (1.05, 1, 0.75))], 0.0022, 1, nom='corps_s')
    boule(S, ventre, 0.015, (0, -0.011, 0.020), (0.9, 0.7, 1.15))
    T = vide(S, (0, -0.004, 0.048), nom + '_tete')
    sculpte(T, poil, [('b', (0, 0, 0), 0.017), ('m', [(0, -0.008, -0.002), (0, -0.027, -0.007)], [0.012, 0.0045])], 0.0017, 1, nom='tete_s')
    boule(T, rose, 0.0036, (0, -0.030, -0.006))
    for s in (-1, 1):
        boule(T, poil, 0.012, (s * 0.017, 0.002, 0.014), (1, 0.28, 1))
        boule(T, rose, 0.0078, (s * 0.017, -0.0018, 0.014), (1, 0.18, 1))
        boule(T, noir, 0.0040, (s * 0.0085, -0.0155, 0.003))
        boule(T, lum(nom + '_gl', (1, 1, 1), 4), 0.0011, (s * 0.0085 - 0.0014, -0.0190, 0.0045), seg=8)
        for k in (-1, 1):
            tube(T, ventre, [(s * 0.005, -0.025, -0.007), (s * 0.028, -0.022, -0.006 + k * 0.006)], [0.0004, 0.0001], 6, 4)
        tube(S, poil, [(s * 0.015, -0.006, 0.032), (s * 0.019, -0.018, 0.024)], [0.006, 0.004], 8, 8)
        boule(S, rose, 0.0042, (s * 0.019, -0.021, 0.022))
        boule(S, rose, 0.0065, (s * 0.013, -0.018, 0.004), (1, 1.5, 0.6))
    tube(S, rose, [(0, 0.018, 0.008), (0.030, 0.026, 0.005), (0.042, 0.002, 0.004), (0.030, -0.020, 0.004)], [0.0032, 0.0008], 24, 6)
    if echarpe:
        rouge = pbr(nom + '_echarpe', (0.55, 0.015, 0.02), 0.9, 0.0, 0.12, Sheen_Weight=0.8)
        O._anneau(S, rouge, 0.0145, 0.006, 0.006, (0, -0.002, 0.036), seg=24)
        tube(S, rouge, [(0.006, -0.018, 0.036), (0.016, -0.024, 0.022), (0.022, -0.022, 0.008)], [0.0055, 0.0045], 12, 8, aplati=0.45)
    S.scale = (ech,) * 3
    return S, T


def grenouille(par, ech=1.0, jade=False, nom='gren'):
    """Grenouille assise face -Y, posée à z = 0, haute d'environ 0.07*ech ; rend (racine, gorge, yeux)."""
    G = vide(par, nom=nom)
    if jade:
        peau = pbr(nom + '_jade', (0.10, 0.52, 0.22), 0.12, 0.0, 0.10, Coat_Weight=1.0, Subsurface_Weight=0.4, Subsurface_Scale=0.02)
    else:
        peau = mat_col(nom + '_peau', 0.22, 0.12, relief=0.001, ech=300, Coat_Weight=0.6)

    def teinte(co, no):
        c = V3((0.10, 0.34, 0.015)).lerp(V3((0.30, 0.55, 0.04)), 0.5 + 0.5 * noise.noise(co * 90))
        if noise.noise(co * 170) > 0.35:
            c = c * 0.45
        return c.lerp(V3((0.90, 0.82, 0.36)), lisse(0.026, 0.012, co.z) * lisse(0.0, -0.02, co.y))
    p = None if jade else teinte
    sculpte(G, peau, [('b', (0, 0.006, 0.024), 0.026, (1.1, 1.0, 0.85)), ('b', (0, -0.008, 0.042), 0.021, (1.25, 1, 0.75)),
                      ('b', (-0.015, -0.008, 0.056), 0.0095), ('b', (0.015, -0.008, 0.056), 0.0095),
                      ('m', [(-0.020, 0.012, 0.020), (-0.036, -0.004, 0.018), (-0.028, -0.020, 0.005)], [0.012, 0.008, 0.005]),
                      ('m', [(0.020, 0.012, 0.020), (0.036, -0.004, 0.018), (0.028, -0.020, 0.005)], [0.012, 0.008, 0.005]),
                      ('m', [(-0.017, -0.014, 0.026), (-0.022, -0.026, 0.004)], [0.007, 0.0042]),
                      ('m', [(0.017, -0.014, 0.026), (0.022, -0.026, 0.004)], [0.007, 0.0042])], 0.0021, 2, p, 'corps_g')
    for s in (-1, 1):
        for k in (-1, 0, 1):
            tube(G, peau if jade else pbr(nom + '_doigt%d%d' % (s, k), (0.45, 0.55, 0.06), 0.3, 0, 0.12),
                 [(s * 0.022, -0.027, 0.004), (s * 0.022 + k * 0.006, -0.036, 0.002)], [0.0028, 0.0021], 5, 6)
    yeux = []
    for s in (-1, 1):
        E = vide(G, (s * 0.0165, -0.0150, 0.058), '%s_oeil%d' % (nom, s + 1))
        boule(E, pbr(nom + '_iris', (1.0, 0.62, 0.03), 0.06, 0.4, 0.35, Coat_Weight=1.0), 0.0070, (0, 0, 0))
        boule(E, pbr(nom + '_pup', (0.002, 0.002, 0.001), 0.03), 0.0042, (0, -0.0048, 0), (1.35, 0.5, 0.75))
        boule(E, lum(nom + '_gl', (1, 1, 1), 5), 0.0013, (-0.0022, -0.0070, 0.0022), seg=8)
        yeux.append(E)
    tube(G, pbr(nom + '_bouche', (0.05, 0.10, 0.005), 0.4), [(-0.024, -0.018, 0.040), (-0.010, -0.028, 0.037), (0.010, -0.028, 0.037), (0.024, -0.018, 0.040)],
         0.0010, 24, 5)
    gorge = boule(G, peau if jade else pbr(nom + '_gorge', (0.90, 0.80, 0.30), 0.2, 0, 0.18, Coat_Weight=0.6), 0.0135, (0, -0.019, 0.028), (1.15, 0.75, 0.8))
    G.scale = (ech,) * 3
    return G, gorge, yeux
