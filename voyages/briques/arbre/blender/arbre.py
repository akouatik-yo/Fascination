"""L'arbre entier, vu de loin, et son tronc vu de près (mêmes volumes, deux caméras).
   M/blender/bl.sh arbre.py --sortie=DOSSIER --vue=loin|pres|coupe [--l=960 --e=24 --seuil=.06] [--logis=DOSSIER des logis cuits]
Une unité = un mètre des logis. Les trois logis sont posés sur l'écorce comme des tableaux, au bord fondu : en s'approchant, l'image
d'un logis remplit l'écran et la vraie fenêtre prend sa place sans couture. Ni lune, ni croissant, ni autre île."""
import json
import math
import os
import random
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import boite
from boite import *                                                       # noqa: F401,F403

DEMI = math.tan(math.radians(boite.CHAMP) / 2) * 6.2                       # demi-largeur d'une image de logis, dans le plan y = 0 du logis
# centre (x, z) de chaque fenêtre vivante, et son avancée
VIVANTS = dict(blaireau=(-4.7, 15.0), cloison=(1.0, 12.1), nouks=(5.3, 16.2))
DEVANT = -6.9


def brin_geant(ctrl, rayons, g, mat, cotes=120, n=420, tours=1.1):
    P, Q, h, fil = racine(ctrl, rayons, g, cotes, n, tours)
    o = maillage('brin', P, Q, mat, h, fil=fil)
    nn = np.empty(len(P) * 3, 'f4')
    o.data.vertices.foreach_get('normal', nn)
    return P, nn.reshape(-1, 3)


def m_lueur(nom, c, f):
    """Une vitre éclairée : plus claire au milieu, un peu de vie dedans."""
    import matieres as H
    n = H.N(nom)
    L = n.loc('objet')
    b = n.bruit(L, 2.2, 3.)
    k = n.mele(n.rampe(b, (.3, 0), (.75, 1)), tuple(x * .45 for x in c), c)
    n.p(Base_Color=(0, 0, 0), Emission_Color=k, Emission_Strength=f, Roughness=.3)
    return n.m


def tableau(nom, dossier, x, z, y):
    """L'image cuite d'un logis, posée sur l'écorce, bord fondu dans la nuit."""
    import matieres as H
    n = H.N('logis_' + nom)
    im = bpy.data.images.load(os.path.join(dossier, nom, 'image.webp'))
    uv = n('TexCoord', 2)
    t = n('TexImage', 0, Vector=uv)
    n.t.nodes[-1].image = im
    s = n('SeparateXYZ', 0, Vector=uv)
    sz = n('SeparateXYZ', 1, Vector=uv)
    d = lambda a: n.math('MULTIPLY', n.math('ABSOLUTE', n.math('SUBTRACT', a, .5)), 2.)     # noqa: E731
    r = n.math('POWER', n.math('ADD', n.math('POWER', d(s), 4.), n.math('POWER', d(sz), 4.)), .25)
    a = n.rampe(r, (.70, 1), (.90, 0))
    e = n('Emission', Color=t, Strength=1.)
    m = n('MixShader', i0=a, i1=n('BsdfTransparent'), i2=e)
    n.t.links.new(m, n.sortie.inputs['Surface'])
    w, h = DEMI, DEMI / boite.RAPPORT
    o = maillage('tableau', np.array([(x - w, y, z - h), (x + w, y, z - h), (x + w, y, z + h), (x - w, y, z + h)]), np.array([[0, 1, 2, 3]]), n.m, uv=np.array([(0, 0), (1, 0), (1, 1), (0, 1)]), lisse=False)
    o.visible_diffuse = o.visible_glossy = o.visible_shadow = False
    point('halo_' + nom, (x, y - 1.2, z - .2), 60., (1., .50, .18), 'lampe', .8)


def sol_tronc(x, z):
    """Jusqu'où avance l'écorce en ce point du tronc (rayon qui s'évase au pied)."""
    r = 7.3 + 5.5 * math.exp(-max(z, 0) / 5.)
    return -math.sqrt(max(.2, r * r - x * x))


def fenetre(R, x, z, w, h, sorte, g, y=None, deborde=.12, cabane=False):
    """Une petite fenêtre éclairée : encadrement de bois, petits bois, quelqu'un derrière."""
    y = sol_tronc(x, z) - .55 if y is None else y
    K = O._racine('fenetre')
    K.parent, K.location, K.rotation_euler = R, (x, y, z), (0, 0, math.atan2(x, -y) * .55)
    n = 40
    if sorte == 'ronde':
        C = [(w / 2 * math.cos(TAU * i / n), h / 2 * math.sin(TAU * i / n)) for i in range(n)]
    else:                                                                # en arc, ou en ogive
        p = 1. if sorte == 'arc' else 1.5
        C = [(-w / 2, -h / 2), (w / 2, -h / 2)] + [(w / 2 * math.cos(PI * i / (n - 3)) , h / 2 - w / 2 * p + w / 2 * p * math.sin(PI * i / (n - 3)) ** (1. if p == 1. else .8)) for i in range(n - 2)]
    v = [(a, .10, b) for a, b in C]
    O._maille('vitre', v, [tuple(range(len(v)))], m_lueur('vitre%d' % g.randrange(4), g.choice([(1., .36, .055), (1., .42, .085), (1., .30, .040), (1., .50, .13)]), g.uniform(1.0, 1.5)), K, lisse=False, recalc=False)
    b = M.bois('noyer', 'x')
    pts = [Vector((a, -.02, c)) for a, c in C] + [Vector((C[0][0], -.02, C[0][1]))]
    O._tube(K, b, pts, .105, 90, 9, 'dormant')
    O._tube(K, M.bois('miel', 'x'), [p_ * 1.16 + Vector((0, .05, 0)) for p_ in pts], .060, 90, 8, 'moulure')
    for s in (-1, 1):                                                     # les rideaux, tirés sur les côtés
        v_, f_ = [], []
        for i in range(13):
            for j in range(9):
                u_, w_ = i / 12, j / 8
                v_.append((s * (w * .47 - w * .17 * u_ * (1 - .45 * math.sin(w_ * PI))), .075 + .018 * math.sin(u_ * 15), -h * .46 + h * .84 * w_))
        for i in range(12):
            for j in range(8):
                f_.append((i * 9 + j, i * 9 + j + 1, i * 9 + j + 10, i * 9 + j + 9))
        O._maille('voilage', v_, f_, M.uni('voilage%d' % g.randrange(4), g.choice([(.30, .035, .030), (.42, .20, .05), (.05, .11, .14), (.36, .28, .18)]), .9, 0, .3, 40), K, recalc=False)
    point('fen', (x + K.rotation_euler.z * .5, y - .75, z - h * .15), 11. * w * h, (1., .50, .17), 'bougies', .30)
    for k in range(1, 3 if w > .9 else 2):
        u = -w / 2 + w * k / (3 if w > .9 else 2)
        O._boite(K, b, (.035, .04, h * .96), (u, .05, -.01 * h), .006)
    O._boite(K, b, (w * .98, .04, .035), (0, .05, h * .05), .006)
    O._boite(K, b, (w * 1.28, .30, .07), (0, -.10, -h / 2 - .06), .015)
    # une silhouette : une tête, deux oreilles, des épaules
    if g.random() < .6:
        s, u = M.uni('ombre', (.035, .016, .006), 1.), g.uniform(-.22, .22) * w
        e = h * .17
        O._sphere(K, s, e, (u, .085, -h * .12), 14, 9, (1, .2, 1))
        O._sphere(K, s, e * 1.25, (u, .085, -h * .12 - e * 1.8), 14, 9, (1, .2, 1.2))
        for q in (-1, 1):
            O._sphere(K, s, e * .32, (u + q * e * .62, .085, -h * .12 + e * .95), 8, 6, (1, .3, g.choice([1, 2.4])))
    if g.random() < .7:                                                   # un pot au bord
        for k in range(7):
            O._sphere(K, M.uni('fleurs%d' % (k % 3), [(.30, .10, .28), (.42, .24, .06), (.05, .11, .02)][k % 3], .8), g.uniform(.04, .07), (-w * .5 + w * k / 6, -.20, -h / 2 + .02 + g.uniform(0, .07)), 8, 6)
    if cabane:
        for s in (-1, 1):
            O._tube(K, M.bois('noyer', 'y'), [(s * w * .5, .25, -h / 2 - .75), (s * w * .5, -.28, -h / 2 - .12)], .06, 2, 8, 'jambe')
        if cabane != 'caisse':
            toit(K, w, h / 2 + .10, g)
    return K


def toit(K, w, h, g, prof=.75, y0=-.10):
    """Un toit à deux pans d'ardoises moussues, et sa cheminée."""
    ard = [M.uni('ardoise%d' % i, c, .8, 0, .5, 20) for i, c in enumerate([(.045, .065, .075), (.060, .085, .070), (.035, .050, .065), (.075, .090, .050)])]
    W, H = w * .5 + .34, .30 + w * .34
    a = math.atan2(H, W)
    L = math.hypot(W, H)
    nl, nr = max(4, int(prof / .17)), 6
    for s in (-1, 1):
        for j in range(nr):
            for i in range(nl + j % 2):
                u = (j + .5) / nr
                o = O._boite(K, ard[g.randrange(4)], (L / nr * 1.35, prof / nl * .95, .030), (0, 0, 0), .008, 1)
                o.location = (s * W * u, y0 + prof * ((i + .5 * (1 - j % 2)) / nl - .0) - .10, h + H * (1 - u) + .012 * (j % 2))
                o.rotation_euler = (g.uniform(-.04, .04), s * (a + .05), g.uniform(-.03, .03))
    O._tube(K, M.bois('noyer', 'y'), [(0, y0 - .22, h + H + .05), (0, y0 + prof + .1, h + H + .05)], .05, 2, 8, 'faite')
    for s in (-1, 1):
        O._tube(K, M.bois('noyer', 'x'), [(0, y0 - .20, h + H), (s * (W + .06), y0 - .20, h - .03)], .045, 2, 8, 'rive')
    O._maille('pignon', [(-W * .86, y0 - .10, h), (W * .86, y0 - .10, h), (0, y0 - .10, h + H * .94)], [(0, 1, 2)], M.bois('miel', 'x'), K, lisse=False, recalc=False)
    O._tour(K, M.uni('brique', (.22, .075, .045), .9, 0, .6, 30), [(.11, 0), (.11, .75), (.14, .78), (.13, .86), (.09, .86)], 14, (w * .34, y0 + prof * .6, h + H * .25), fond=False)
    e_ = O._racine('fumee_')
    e_.parent, e_.location = K, (w * .34, y0 + prof * .6, h + H * .25 + 1.0)


def pont(R, a, b, g, creux=.9):
    """Une passerelle de corde et ses lanternes."""
    a, b = Vector(a), Vector(b)
    n = max(10, int((b - a).length / .28))
    c = lambda t, h=0.: a.lerp(b, t) + Vector((0, 0, h - creux * 4 * t * (1 - t)))         # noqa: E731
    d = (b - a).cross(Vector((0, 0, 1))).normalized() * .38
    co, bo = M.uni('corde', (.30, .19, .08), .9), M.bois('miel', 'x')
    for i in range(n):
        o = O._boite(R, bo, (.20, .80, .035), (0, 0, 0), .006, 1)
        o.location = c((i + .5) / n)
        o.rotation_euler = (0, 0, math.atan2((b - a).y, (b - a).x))
    for s in (-1, 1):
        for h, r in ((0., .025), (.62, .022)):
            O._tube(R, co, [c(t / 24, h) + d * s for t in range(25)], r, 40, 6, 'corde')
        for i in range(0, n + 1, 2):
            O._tube(R, co, [c(i / n) + d * s, c(i / n, .62) + d * s], .016, 2, 5, 'corde')
    for t in (.25, .62):
        lanterne(R, c(t, .50) - d * 1.1, g, 1.2)


def lanterne(R, p, g, f=1.):
    p = Vector(p)
    o = O._tour(R, m_lueur('lanterne', (1., .50, .13), 9.), [(.05, -.13), (.085, -.06), (.085, .06), (.05, .12)], 10, p)
    o.visible_shadow = False
    O._tour(R, m_or(), [(.11, .11), (.02, .20), (.02, .28)], 10, p, fond=False)
    O._tour(R, m_or(), [(.001, -.17), (.09, -.15), (.09, -.12)], 10, p)
    point('lant', p - Vector((0, .25, 0)), 9. * f, (1., .52, .18), 'bougies', .12)


def feuillage(R, centres, g, n, taille=.34):
    """Des touffes de petites feuilles bleu-vert, comme des nuages bas."""
    rg = np.random.default_rng(g)
    C = np.array([c[:3] for c in centres])
    r = np.array([c[3] for c in centres])
    k = rg.choice(len(C), n, p=r ** 2.2 / (r ** 2.2).sum())
    d = rg.normal(0, 1, (n, 3))
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    P = C[k] + d * (r[k] * rg.uniform(.35, 1.06, n) ** .6)[:, None] * np.array([1, 1, .62])
    a = d + rg.normal(0, .7, (n, 3)) + np.array([0, -.2, -.1])
    a /= np.linalg.norm(a, axis=1, keepdims=True)
    b = np.cross(a, rg.normal(0, 1, (n, 3)))
    b /= np.linalg.norm(b, axis=1, keepdims=True)
    L = taille * rg.uniform(.6, 1.35, n)[:, None]
    nr = np.cross(a, b)
    V = np.stack([P, P + a * L * .5 + b * L * .30 + nr * L * .06, P + a * L, P + a * L * .5 - b * L * .30 + nr * L * .06], 1).reshape(-1, 3)
    import matieres as H
    m = H.N('feuilles_arbre')
    q = m.bruit(m.loc('objet'), .45, 4.)
    fin = m.bruit(m.loc('objet'), 5., 3.)
    c = m.mele(m.rampe(q, (.35, 0), (.68, 1)), (.010, .060, .060), (.040, .190, .165))
    m.p(Base_Color=m.mele(m.math('MULTIPLY', fin, .6), c, (.085, .26, .20)), Roughness=.6, Specular_IOR_Level=.25, Subsurface_Weight=0.)
    maillage('feuilles', V, np.arange(n * 4).reshape(-1, 4), m.m, lisse=False)


def rocher(R, g, x0, x1, y0, y1, h, mat, n=220):
    """La falaise : un dessus plat, des pans à pic, du lierre de mousse."""
    u, v = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, n), indexing='ij')
    t = u * PI * 1.25 - .35
    rx, ry = (x1 - x0) / 2, (y1 - y0) / 2
    k = np.clip(v * 2, 0, 1)
    f = np.clip(v * 2 - 1, 0, 1)
    b = fbm(np.stack([np.cos(t) * 3, np.sin(t) * 3, f * 5], -1), 5, g) - .5
    pan = np.floor(t * 7 + b * 3) * 1.7
    r = k * (1 + .16 * b + .05 * np.sin(pan)) - .10 * f * (.4 + b)
    X = (x0 + x1) / 2 + rx * r * np.cos(t)
    Y = (y0 + y1) / 2 - ry * r * np.sin(t)
    Z = .35 * (fbm(np.stack([X * .5, Y * .5, 0 * X], -1), 4, g + 3) - .5) * (f == 0) - f * h + b * 1.4 * f
    i, j = np.meshgrid(np.arange(n - 1), np.arange(n - 1), indexing='ij')
    i, j = i.ravel(), j.ravel()
    maillage('falaise', np.stack([X, Y, Z], -1).reshape(-1, 3), np.stack([i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j], -1), mat)


def m_roche():
    import matieres as H
    n = H.N('roche')
    L = n.loc('objet')
    a, b = n.bruit(L, .5, 6., .6), n.bruit(L, 4., 6., .6)
    c = n.mele(a, (.060, .062, .070), (.19, .18, .17))
    nz = n('SeparateXYZ', 2, Vector=n('NewGeometry', 1))
    w = n.math('ADD', n.math('MULTIPLY', nz, .8), n.math('MULTIPLY', a, .6))
    c = n.mele(n.rampe(w, (.55, 0), (.80, .92)), c, n.mele(b, (.030, .055, .008), (.10, .13, .02)))
    n.p(Base_Color=c, Roughness=.9, Normal=n.relief(n.math('ADD', a, n.math('MULTIPLY', b, .5)), .9, .25))
    return n.m


def guirlandes(R, g, pres):
    """Ce qui se tend d'un bout à l'autre : lampions, lessives, échelles, paniers."""
    import decor_logis as D
    import logis_cloison as LC
    co = M.uni('corde', (.30, .19, .08), .9)
    L = [((-7.6, 19.6), (-1.2, 19.3), .9), ((2.0, 13.9), (7.6, 14.4), .5), ((-6.8, 12.6), (-1.3, 11.9), .6), ((1.2, 22.6), (7.4, 23.6), 1.0), ((-7.2, 7.2), (-.6, 6.6), .8)]
    for k, ((xa, za), (xb, zb), c) in enumerate(L):
        a, b = Vector((xa, sol_tronc(xa, za) - 1.35, za)), Vector((xb, sol_tronc(xb, zb) - 1.35, zb))
        pt = lambda t: a.lerp(b, t) - Vector((0, .5 * math.sin(t * PI), c * 4 * t * (1 - t)))      # noqa: E731
        O._tube(R, co, [pt(i / 20) for i in range(21)], .016, 40, 5, 'corde')
        for i in range(1, 9):
            p = pt(i / 9)
            if k % 2 == 0:
                col = [(1., .44, .09), (1., .22, .07), (.45, .80, .28), (1., .62, .18)][i % 4]
                O._sphere(R, m_lueur('lampion%d' % (i % 4), col, 2.0), .11, p - Vector((0, 0, .15)), 12, 9, (1, 1, 1.15)).visible_shadow = False
                if i % 3 == 1:
                    point('lampion', p - Vector((0, .25, .15)), 6., col, 'bougies', .1)
            else:
                e = g.uniform(1.8, 2.7)
                if i % 3:
                    D.chaussette(R, p.x, p.y, p.z - .02, e, g.choice([[(.34, .06, .04), (.56, .46, .32)], [(.045, .105, .19), (.56, .46, .32)], [(.05, .15, .13), (.46, .25, .05)]]), g)
                else:
                    o = D.pan(R, p.x - .24, p.x + .24, p.y, p.z - .62, p.z - .03, 2, g.choice([[(.56, .46, .32)], [(.30, .05, .05), (.56, .46, .32)], [(.10, .20, .26)]]), g, None, 8, .03)
                    o.visible_shadow = True
    if pres:
        for x, z in ((-6.9, 12.9), (3.6, 17.6), (7.3, 11.0), (-2.5, 13.4), (-1.6, 18.9), (3.4, 10.7)):
            y = sol_tronc(x, z) - .75
            champignons(R, x, y, z, g, 4, 3.2)
            LC.lierre(R, g, [(x - .5, y + .1, z + 1.5), (x - .15, y, z + .6), (x + .2, y - .05, z - .5), (x - .1, y, z - 1.6)], 46, M.uni('lierre', (.085, .205, .028), .45, 0, 0, 20), M.uni('lierre2', (.16, .29, .045), .45, 0, 0, 20), .15)


def potence(R, g):
    """Le monte-charge du port : une potence au bord du vide, son panier, ses poulies ; et l'escalier de corde."""
    b, co, fe = M.bois('noyer', 'x'), M.uni('corde', (.30, .19, .08), .9), M.metal('vieilor')
    x, y = 16.5, -9.5
    O._tube(R, M.bois('noyer', 'z'), [(x, y, 0), (x + .2, y, 6), (x + .1, y, 12.6)], [.42, .34, .26], 20, 14, 'mat')
    O._tube(R, b, [(x - 2.2, y, 11.3), (x + 3.5, y, 12.3), (x + 8.6, y, 12.8)], [.20, .24, .15], 20, 12, 'bras')
    O._tube(R, b, [(x + .1, y, 8.6), (x + 3.9, y, 12.1)], .13, 2, 10, 'jambe')
    for dx in (4.4, 8.1):
        O._anneau(R, fe, .36, .12, .07, (x + dx, y, 12.2), rot=(PI / 2, 0, 0))
    for dx, dz in ((7.9, 0), (8.3, 0)):
        O._tube(R, co, [(x + dx, y, 12.1), (x + dx, y, 5.1)], .035, 2, 6, 'corde')
    for a, c in ((-1.1, -.6), (1.1, -.6), (-1.1, .6), (1.1, .6)):
        O._tube(R, co, [(x + 8.1, y, 5.1), (x + 8.1 + a, y + c, 3.3)], .030, 2, 6, 'elingue')
    for i in range(5):
        for s in (-1, 1):
            O._boite(R, M.bois('miel', 'x'), (2.3, .07, .24), (x + 8.1, y + s * .62, 2.1 + i * .27), .02)
            O._boite(R, M.bois('miel', 'y'), (.07, 1.3, .24), (x + 8.1 + s * 1.15, y, 2.1 + i * .27), .02)
    for k in range(7):
        O._sphere(R, M.uni('ballot%d' % (k % 3), [(.42, .28, .14), (.30, .07, .05), (.10, .20, .20)][k % 3], .9, 0, .4, 20), g.uniform(.32, .5), (x + 7.3 + .28 * k, y + g.uniform(-.3, .3), 3.4), 14, 9, (1, 1, .8))
    lanterne(R, (x + 9.5, y - .7, 3.3), g, 5.)
    lanterne(R, (x + .1, y - .6, 7.4), g, 5.)


def sapin(v, f, x, y, z, h, g):
    for k in range(7):
        t = k / 7
        r, z0 = h * .24 * (1 - t) ** .9, z + h * (.12 + .84 * t)
        for i in range(11):
            a = TAU * (i + g.random() * .7) / 11
            c, s = math.cos(a), math.sin(a)
            b = len(v)
            w = r * .34
            v += [(x, y, z0 + h * .10), (x + c * r - s * w, y + s * r + c * w, z0 - h * .045), (x + c * r * 1.2, y + s * r * 1.2, z0 - h * .075), (x + c * r + s * w, y + s * r - c * w, z0 - h * .045)]
            f.append((b, b + 1, b + 2, b + 3))


def ciel():
    """Bleu profond, plus clair à l'horizon, des étoiles ; jamais de lune."""
    import matieres as H                                                  # noqa: F401
    w = bpy.context.scene.world
    t = w.node_tree
    N = t.nodes.new
    co, sep = N('ShaderNodeTexCoord'), N('ShaderNodeSeparateXYZ')
    t.links.new(co.outputs['Generated'], sep.inputs[0])
    r = N('ShaderNodeValToRGB')
    r.color_ramp.elements[0].position, r.color_ramp.elements[0].color = .0, (.018, .046, .125, 1)
    r.color_ramp.elements[1].position, r.color_ramp.elements[1].color = .45, (.0016, .0042, .017, 1)
    m_ = r.color_ramp.elements.new(.085)                                    # une lueur de fin de crépuscule, au ras de la mer
    m_.color = (.010, .030, .092, 1)
    r.color_ramp.elements[0].color = (.040, .095, .165, 1)
    t.links.new(sep.outputs[2], r.inputs[0])
    vo = N('ShaderNodeTexVoronoi')
    vo.inputs['Scale'].default_value = 95.
    t.links.new(co.outputs['Generated'], vo.inputs['Vector'])
    e = N('ShaderNodeValToRGB')
    e.color_ramp.elements[0].position, e.color_ramp.elements[0].color = .0, (1.5, 1.6, 1.9, 1)
    e.color_ramp.elements[1].position, e.color_ramp.elements[1].color = .034, (0, 0, 0, 1)
    t.links.new(vo.outputs['Distance'], e.inputs[0])
    no = N('ShaderNodeMix')
    no.data_type, no.blend_type = 'RGBA', 'ADD'
    no.inputs[0].default_value = 1.
    t.links.new(r.outputs[0], no.inputs[6])
    t.links.new(e.outputs[0], no.inputs[7])
    t.links.new(no.outputs[2], t.nodes['Background'].inputs[0])
    t.nodes['Background'].inputs[1].default_value = .75


# ---------------------------------------------------------------- la coupe : le même cadre que « près », l'écorce en moins

CHAMBRES = (                                                                # x, z, largeur, hauteur, couleur des murs, ce qu'on y trouve (objet, x relatif, taille, décalage de fond)
    (-5.9, 11.0, 2.7, 1.75, (.20, .050, .030), (('fourneau', -.55, 1.15, .1), ('batterie_cuivre', .35, .62, 0), ('vaisselier', .85, 1.35, .1))),
    (-2.55, 10.55, 2.1, 1.55, (.045, .075, .120), (('lit_baldaquin', -.15, 1.30, .1), ('lampe', .80, .55, 0))),
    (4.35, 10.6, 2.3, 1.60, (.095, .080, .030), (('piano', -.45, 1.05, .1), ('fauteuil', .65, .85, -.2), ('cadre', .55, .45, 'mur'))),
    (6.9, 12.2, 1.7, 1.70, (.050, .090, .060), (('commode', -.35, 1.35, .1), ('commode', .45, 1.25, .1))),
    (4.35, 13.35, 2.3, 1.45, (.16, .060, .030), (('canape', -.30, .85, .1), ('gueridon', .75, .55, -.1), ('plante', .75, .45, 'pose'))),
    (-.90, 14.65, 2.5, 1.65, (.070, .050, .110), (('telescope', -.25, 1.25, -.1), ('globe_sur_pied', .80, .90, 0), ('cabinet_curiosites', -.95, 1.35, .2))),
    (-2.05, 17.15, 2.0, 1.60, (.120, .095, .040), (('baignoire', .10, .95, 0), ('paravent', -.75, 1.20, .2))),
    (1.55, 17.05, 2.3, 1.75, (.13, .035, .050), (('bureau', -.25, .95, 0), ('horloge_parquet', .85, 1.50, .2), ('livres', .55, .30, -.1))),
    (-5.6, 18.1, 2.0, 1.20, (.070, .045, .025), (('malle', -.45, .60, 0), ('cage_oiseaux', .45, .90, .1))),
)


def chambre(R, x, z, w, h, teinte, objets, g):
    """Une pièce de maison de poupée, ouverte vers nous : sol, murs, plafond cintré, une lampe, trois meubles."""
    import decor_logis as D
    K = O._racine('chambre')
    K.parent, K.location = R, (x, DEVANT + .2, z - h / 2)
    p = 1.15
    murs = M.uni('mur%d' % int(x * 100), teinte, .9, 0, .4, 9)
    n = 26
    arc = [(-w / 2, 0)] + [(w / 2 * math.cos(PI - PI * i / n) * (1.0), h * .62 + h * .38 * max(0., math.sin(PI * i / n)) ** .7) for i in range(n + 1)] + [(w / 2, 0)]
    v = [(a, -p / 2, b) for a, b in arc] + [(a, p / 2, b) for a, b in arc]
    m = len(arc)
    O._maille('voute', v, [(i, i + 1, m + i + 1, m + i) for i in range(m - 1)], murs, K, recalc=False)
    O._maille('fond', [(a, p / 2, b) for a, b in arc], [tuple(range(m))], murs, K, lisse=False, recalc=False)
    O._boite(K, M.bois('miel', 'x'), (w, p, .06), (0, 0, -.03), .006)
    O._tube(K, M.bois('noyer', 'x'), [Vector((a, -p / 2, b)) for a, b in arc], .060, 90, 9, 'bord')
    O._boite(K, M.bois('noyer', 'x'), (w + .10, .10, .11), (0, -p / 2, -.05), .012)
    for nom, dx, taille, fond in objets:
        y = .28 if not isinstance(fond, float) else min(.34, .18 + fond)
        zz = 0. if fond != 'mur' else h * .48
        if fond == 'mur':
            y = p / 2 - .08
        if fond == 'pose':
            zz = .55
        try:
            D.objet(K, nom, dx * w / 2, y, zz, haut=taille)
        except Exception as e:
            print('meuble absent', nom, repr(e))
    point('chambre', (x + .1 * w, DEVANT - .05, z + h * .28), 34., (1., .54, .20), 'lampe', .10)
    lanterne(K, (.12 * w, -.18, h * .80), g, .2)


def escalier(R, x, y, z0, z1, r, g):
    """Un colimaçon étroit qui relie tout le monde."""
    b, n = M.bois('miel', 'x'), int((z1 - z0) / .17)
    O._tube(R, M.bois('noyer', 'z'), [(x, y, z0), (x, y, z1)], .085, 3, 14, 'noyau')
    main = []
    for i in range(n):
        a = i * TAU / 15
        c, s, z = math.cos(a), math.sin(a), z0 + i * .17
        o = O._boite(R, b, (r, .26, .045), (0, 0, 0), .008, 1)
        o.location, o.rotation_euler = (x + c * r / 2, y + s * r / 2, z), (0, 0, a)
        if i % 13 == 6:
            point('palier', (x, y - 1.0, z + .6), 13., (1., .54, .20), 'lampe', .10)
        O._tube(R, M.metal('vieilor'), [(x + c * r * .96, y + s * r * .96, z), (x + c * r * .96, y + s * r * .96, z + .52)], .012, 2, 5, 'barreau')
        main.append((x + c * r * .96, y + s * r * .96, z + .53))
    O._tube(R, M.bois('acajou', 'x'), main, .024, n * 4, 7, 'rampe')


def coupe(R, g, o):
    """Dedans : le bois en long, les pièces des autres, l'escalier, et le fil de sable qui descend sans qu'on sache pourquoi."""
    bois = m_ecorce('coeur_du_bois', .0)
    rg = random.Random(3)
    for k in range(46):                                                   # les fibres du cœur, derrière les pièces
        x = -9.5 + 19. * (k + .5) / 46
        brin_geant([(x + rg.uniform(-.3, .3), -5.1 + rg.uniform(0, .4), 5.), (x + rg.uniform(-.5, .5), -5.3, 11.), (x + rg.uniform(-.5, .5), -5.3, 17.), (x + rg.uniform(-.3, .3), -5.1, 23.)], [rg.uniform(.26, .42), rg.uniform(.24, .40), rg.uniform(.26, .42)], 300 + k, bois, 70, 260, .5)
    O._boite(R, M.uni('noir_du_bois', (.020, .012, .008), .95), (30., .1, 24.), (0, -4.6, 14.), .01)
    for c in CHAMBRES:
        chambre(R, *c, g)
    escalier(R, 2.95, DEVANT + .35, 8.6, 15.2, .62, g)
    escalier(R, -7.9, DEVANT + .35, 8.6, 19.5, .58, g)
    for (x0, z0, x1, z1) in ((-3.75, 11.9, -3.45, 16.3), (3.25, 15.5, 3.05, 18.9)):      # des échelles
        for s in (-.13, .13):
            O._tube(R, M.bois('miel', 'z'), [(x0 + s, DEVANT - .35, z0), (x1 + s, DEVANT - .35, z1)], .026, 2, 7, 'montant')
        for i in range(int((z1 - z0) / .24)):
            u = (i + .5) * .24 / (z1 - z0)
            O._tube(R, M.bois('miel', 'x'), [(x0 + (x1 - x0) * u - .13, DEVANT - .35, z0 + (z1 - z0) * u), (x0 + (x1 - x0) * u + .13, DEVANT - .35, z0 + (z1 - z0) * u)], .018, 2, 6, 'echelon')
    fil = [(-1.95 + .9 * math.sin(z * .55) * (.4 + .6 * math.sin(z * .21) ** 2), DEVANT - .30 + .1 * math.cos(z), z) for z in np.linspace(19.5, 8.3, 40)]
    fil = [(x * .5 - 2.6 if z < 13.4 else x * .35 - 3.05, y, z) for x, y, z in fil]
    f = O._tube(R, m_lueur('sable_dore', (1., .46, .07), 1.5), fil, [.014, .022, .013, .024], 300, 8, 'fil_de_sable')
    f.visible_shadow = False
    gr = m_lueur('grain_dore', (1., .55, .12), 2.6)
    for _ in range(1100):
        a = fil[rg.randrange(len(fil))]
        O._sphere(R, gr, rg.uniform(.005, .014), (a[0] + rg.gauss(0, .11), a[1] + rg.gauss(0, .06), a[2] + rg.uniform(-.2, .2)), 6, 4)
    for z in (9.4, 11.6, 14.0, 16.4, 18.2):
        point('sable', (fil[0][0], DEVANT - .7, z), 5., (1., .62, .20), 'lampe', .15)


def construire(o):
    g = random.Random(12)
    vue = o.get('vue', 'loin')
    if vue == 'coupe':
        bpy.ops.wm.read_factory_settings(use_empty=True)
        nuit_dehors()
        for n in ('soir', 'soir2'):
            bpy.data.objects.remove(bpy.data.objects[n])
        aire('bleu', (-9, -24, 20), (0, -6, 13), 9, 1500, (.18, .34, 1.), 'nuit')
        R = O._racine('coupe')
        coupe(R, g, o)
        for nom, (x, z) in VIVANTS.items():
            if os.path.exists(os.path.join(o.get('logis', ''), nom, 'image.webp')):
                tableau(nom, o['logis'], x, z, DEVANT - .9)
        return dict(vue=vue, demi=DEMI, vivants={k: [x, DEVANT - .9, z] for k, (x, z) in VIVANTS.items()})
    pres = vue == 'pres'
    bpy.ops.wm.read_factory_settings(use_empty=True)
    nuit_dehors()
    for n in ('soir', 'soir2'):
        bpy.data.objects.remove(bpy.data.objects[n])
    ciel()
    aire('soir', (-38, -46, 52), (0, -4, 14), 26, 21000, (.17, .34, 1.), 'nuit')
    aire('soir2', (40, -30, 22), (2, -4, 16), 16, 9000, (.34, .36, 1.), 'nuit')
    aire('ventre', (4, -30, 2), (0, -5, 10), 12, 3200, (1., .46, .18), 'lampe')
    R = O._racine('arbre')
    ec = m_ecorce('ecorce_arbre', .55)
    n, c = (900, 190) if pres else (520, 110)
    nuages = []
    # le cœur du tronc, puis vingt-deux cordes qui montent des racines aux branches
    for k in range(5):
        a = TAU * k / 5
        nuages.append(brin_geant([(4.0 * math.cos(a), 1 + 3.6 * math.sin(a), -3), (3.8 * math.cos(a + .3), 1 + 3.4 * math.sin(a + .3), 12), (3.0 * math.cos(a + .7), 1 + 2.8 * math.sin(a + .7), 30), (2.6 * math.cos(a + 1.), 1 + 2.6 * math.sin(a + 1.), 44)], [4.6, 4.0, 3.2, 2.2], 60 + k, ec, 90, 200))
    N = 30
    for k in range(N):
        a0 = TAU * (k + .5 * g.random()) / N
        av = math.sin(a0) < .35                                           # côté regard : plus fin, plus détaillé
        tw = g.uniform(.25, .6)
        ray = [g.uniform(.45, .8), g.uniform(.9, 1.25), g.uniform(1.15, 1.6), g.uniform(1.1, 1.5), g.uniform(.95, 1.25), g.uniform(.6, .9), g.uniform(.30, .5), .10]
        lo = g.uniform(13, 24)
        c0, s0 = math.cos(a0), math.sin(a0)
        at = lambda r, da, z: (r * math.cos(a0 + da), 1 + r * .95 * math.sin(a0 + da), z)          # noqa: E731
        ho = g.uniform(33, 46)
        bo = g.uniform(13, 27) * (1 + .35 * max(0, c0))
        pts = [(lo * c0, lo * .8 * s0, g.uniform(-7, -2.5)), at(11.6, -.06, .2), at(8.4, .0, 4.5), at(6.7, tw * .35, 13), at(6.0, tw * .7, 24), at(5.9, tw, ho - 6), (bo * .62 * c0, bo * .55 * s0, ho + g.uniform(-1, 3)), (bo * c0, bo * .8 * s0, ho + g.uniform(-4, 5))]
        nuages.append(brin_geant(pts, ray, 80 + k, ec, c if av else 60, n if av else 260))
    # de grosses branches qui partent vers la droite, au-dessus du vide
    br = [([(3, -2, 24), (9, -4, 27), (17, -5, 28.5), (27, -5, 27), (35, -6, 30)], [1.9, 1.5, 1.1, .7, .2]), ([(3, -1, 32), (10, -2, 37), (18, -2, 42), (26, -3, 44)], [1.7, 1.2, .8, .2]),
          ([(-3, -2, 27), (-9, -4, 31), (-17, -5, 33), (-25, -6, 37)], [1.7, 1.3, .8, .2]), ([(0, -3, 33), (-4, -6, 41), (-9, -7, 48)], [1.5, 1., .3]), ([(1, -3, 34), (5, -6, 43), (12, -7, 50)], [1.5, 1., .3])]
    for i, (p, r) in enumerate(br):
        nuages.append(brin_geant(p, r, 130 + i, ec, 110, 360))
    # devant, des lianes de bois qui bordent les fenêtres vivantes
    for i, (x, z, s) in enumerate(((-7.6, 15, 1), (-1.9, 13.6, -1), (3.6, 14.6, 1), (8.4, 14, -1), (-2.2, 9.2, 1), (4.2, 9.4, -1))):
        y = sol_tronc(x, z)
        nuages.append(brin_geant([(x * 1.35, y - 1.6, 1.), (x + .5 * s, y - .6, z - 6), (x, y - .55, z - 2), (x - .25 * s, y - .6, z + 2), (x + .5 * s, y - .2, z + 7), (x * .7, y + .8, z + 15)], [.8, .55, .46, .44, .5, .3], 150 + i, ec, 150 if pres else 90, 900 if pres else 360))
    for i, (x, z) in enumerate(VIVANTS.values()):
        for k in range(4):
            a0 = TAU * (k / 4 + .07 * i) + g.uniform(-.2, .2)
            lo, q = g.uniform(2.3, 3.4), []
            for j in range(9):
                u = j / 8
                a = a0 + lo * u
                e = 1.0 + .10 * math.sin(u * 5 + k) + 1.2 * max(0, u - .78) + 1.0 * max(0, .16 - u)
                q.append((x + 2.16 * e * math.cos(a), DEVANT - .85 + .25 * abs(u - .5) + 1.6 * max(0, u - .8) + 1.6 * max(0, .14 - u), z + 1.34 * e * math.sin(a) + .04))
            nuages.append(brin_geant(q, [.10, .26, .34, .30, .24, .08], 400 + i * 10 + k, ec, 90 if pres else 50, 420 if pres else 160, 1.6))
    roc = m_roche()
    rocher(R, 7, -34, 19, -26, 20, 46, roc)
    if not pres:
        for k in range(13):
            th = -.10 + 1.75 * (k + g.uniform(.2, .8)) / 13
            ex, ey = -7.5 + 26.5 * math.cos(th), -3 - 23 * math.sin(th)
            l_ = math.hypot(ex, ey)
            bx, by = ex / l_ * 9., ey / l_ * 9.
            v_ = g.uniform(7, 20)
            nuages.append(brin_geant([(bx * .7, by * .7, 3.2), (bx * 1.15, by * 1.15, 1.0), ((bx + ex) * .55 + g.uniform(-1.5, 1.5), (by + ey) * .55 + g.uniform(-1.5, 1.5), .75), (ex * .97, ey * .97, .55), (ex * 1.035, ey * 1.035, -1.8), (ex * 1.03 + g.uniform(-1, 1), ey * 1.03, -v_ * .6), (ex * 1.05 + g.uniform(-2, 2), ey * 1.05, -v_)], [1.25, 1.05, .80, .68, .60, .40, .10], 500 + k, ec, 90, 360))
    # la mousse, là où ça regarde le ciel
    P, Nn = np.concatenate([a for a, _ in nuages]), np.concatenate([b for _, b in nuages])
    rg = np.random.default_rng(4)
    w = np.clip(Nn[:, 2] * 1.2 + .25, 0, 1) * np.clip((fbm(P * .9, 3, 44) - .45) * 8, 0, 1) * (P[:, 1] < 2)
    if pres:
        w = w * (np.abs(P[:, 0]) < 11) * (P[:, 2] > 7) * (P[:, 2] < 23)
    nb = int(o.get('mousse', 260000))
    if nb:
        i = rg.choice(len(P), nb, p=w / w.sum())
        brins('mousse', P[i] + rg.normal(0, .02 if pres else .06, (nb, 3)), Nn[i], nb, .055 if pres else .16, m_mousse(), 3, .0035 if pres else .012, .7)
    # les trois fenêtres vivantes
    for nom, (x, z) in VIVANTS.items():
        if os.path.exists(os.path.join(o.get('logis', ''), nom, 'image.webp')):
            tableau(nom, o['logis'], x, z, DEVANT - .9)
    # les autres : une quarantaine de vies
    F = [(-8.3, 9.0, 1.1, 1.5, 'ogive'), (-5.6, 9.4, .8, .8, 'ronde'), (-2.9, 17.4, .9, 1.3, 'arc'), (1.4, 17.6, 1.1, 1.6, 'ogive'), (-.6, 20.8, 1.3, 1.5, 'arc'), (3.1, 20.9, .8, .8, 'ronde'), (-4.2, 20.6, .9, 1.2, 'arc'), (6.6, 12.1, .9, 1.3, 'ogive'),
         (4.6, 8.9, .9, .9, 'ronde'), (-7.6, 19.0, .8, 1.1, 'arc'), (7.0, 20.0, .9, 1.2, 'arc'), (-1.9, 8.2, .8, 1.1, 'arc'), (1.6, 24.4, 1.0, 1.4, 'ogive'), (-2.8, 25.4, 1.1, 1.1, 'ronde'), (4.4, 26.3, 1., 1.4, 'arc'), (-5.4, 27.0, 1., 1.3, 'arc'), (.2, 29.6, 1.2, 1.6, 'arc'), (-3.2, 32.0, .9, .9, 'ronde'), (3.0, 32.4, .9, 1.2, 'arc'),
         (-9.8, 5.2, 1., 1.2, 'arc'), (7.6, 6.2, 1.1, 1.3, 'arc'), (10.4, 3.4, .9, .9, 'ronde'), (-5.2, 4.9, .9, 1.3, 'ogive'), (4.0, 4.4, .8, 1.1, 'arc')]
    for x, z, w_, h_, s in F:
        fenetre(R, x, z, w_ * 1.30, h_ * 1.30, s, g, cabane=s == 'arc' and g.random() < .6)
    pris = [(x, z, 1.5) for x, z, *_ in F] + [(x, z, 3.1) for x, z in VIVANTS.values()]
    for _ in range(900):                                                  # et toutes celles qu'on ne comptera jamais
        x, z = g.uniform(-9.5, 9.5), g.uniform(2.2, 35.)
        e = g.uniform(.55, .95)
        if abs(x) > 6.9 + 3.2 * math.exp(-z / 5.) or any(math.hypot(x - a, (z - b) * 1.1) < r + e * .9 for a, b, r in pris) or (pres and abs(z - 13.9) > 7):
            continue
        pris.append((x, z, e))
        fenetre(R, x, z, e, e * g.uniform(1., 1.45), g.choice(['ronde', 'arc', 'arc', 'ogive']), g, cabane=g.random() < .15)
        if len(pris) > 74:
            break
    guirlandes(R, g, pres)
    if not pres:
        potence(R, g)
        for k in range(16):                                                # des lanternes le long des racines et des branches
            th = -.2 + 1.8 * k / 16
            lanterne(R, (-7 + 19.5 * math.cos(th), -3 - 17 * math.sin(th), 1.7), g, 2.2)
        for p in ((11, -4.6, 26.0), (19.5, -5.6, 26.3), (29, -5.4, 25.4), (33.5, -5.8, 27.6), (-11, -4.6, 29.6), (-20, -5.6, 32.0), (12.5, -2.6, 36.6), (22, -3.2, 41.0)):
            O._tube(R, M.uni('corde', (.30, .19, .08), .9), [(p[0], p[1], p[2] + 1.6), (p[0], p[1], p[2] + .2)], .018, 2, 5, 'corde')
            lanterne(R, p, g, 2.6)
    for x, y, z in ((15.5, -6.4, 27.0), (24., -6.6, 26.6), (-15, -6.6, 31.6), (17, -3.6, 40.4), (9.4, -5.6, 25.0)):
        K = fenetre(R, x, z, 1.5, 1.5, 'arc', g, y=y, cabane='caisse')
        toit(K, 2.0, .92, g, 1.75, .05)
        O._boite(K, M.bois('miel', 'z'), (2.0, 1.5, 1.9), (0, .88, -.05), .03)
        O._boite(K, M.bois('noyer', 'x'), (2.9, 2.5, .12), (0, .35, -1.05), .03)
        point('cab', (x, y - 1.2, z), 30., (1., .52, .18), 'bougies', .4)
    pont(R, (6.2, -7.0, 23.2), (14.2, -7.2, 25.4), g, 1.1)
    pont(R, (-6.0, -7.2, 24.2), (-13.6, -7.4, 30.2), g, 1.3)
    if pres:
        pont(R, (-3.2, -8.2, 10.1), (-9.5, -7.4, 11.4), g, .5)
    # le pied : la porte, des marches, la loge du concierge, des lanternes
    y = sol_tronc(0, 1.5) - 1.1
    import logis_cloison as LC
    LC.porte_logis(R, -.6, y - .1, 1.65, M.bois('miel', 'z'), 1)
    O._tour(R, m_lueur('hublot', (1., .42, .09), 1.3), [(.001, .0), (.46, .0)], 30, (-.6, y - .32, 2.35), rot=(PI / 2, 0, 0)).visible_shadow = False
    O._tube(R, m_or(), [Vector((-.6 + .47 * math.cos(TAU * i / 30), y - .36, 2.35 + .47 * math.sin(TAU * i / 30))) for i in range(31)], .055, 60, 8, 'cercle')
    point('porte', (-.6, y - 2.4, 3.2), 90., (1., .52, .19), 'bougies', .4)
    for i in range(11):
        O._boite(R, roc, (3.2 + i * .12, .75, .30), (-.6 + .22 * i + .03 * i * i, y - .8 - i * .72, .18 - i * .27), .05)
    for p in ((-3.2, y - .5, 2.6), (2.0, y - .5, 2.6), (-3.0, y - 5, .9), (3.4, y - 5.6, .4)):
        lanterne(R, p, g, 4.)
    KL = fenetre(R, -6.4, 1.9, 1.7, 1.3, 'arc', g, y=y - 3.4, cabane='caisse')
    toit(KL, 2.4, .92, g, 1.95, .05)
    O._boite(KL, M.bois('miel', 'z'), (2.3, 1.7, 2.7), (0, 1.0, -.45), .03)
    point('loge', (-6.4, y - 5., 2.), 40., (1., .52, .18), 'bougies', .4)
    # feuillages : en nuages au bout des branches, très loin au-dessus
    L = []
    for p, r in br:
        q = O._catmull([Vector(a) for a in p], 14)
        for i, a in enumerate(q[5:]):
            for _ in range(5):
                L.append((a.x + g.uniform(-3, 3), a.y + g.uniform(-2, 3.5), a.z + g.uniform(.4, 4.6), g.uniform(1.6, 3.2)))
    for k in range(60):                                                   # des grappes qui retombent devant le ciel, à gauche et à droite
        s = 1 if k % 3 else -1
        L.append((s * g.uniform(12, 34) + 4, g.uniform(-9, 6), g.uniform(30, 41) - .004 * abs(s * 20) ** 2, g.uniform(1.6, 3.4)))
    for k in range(190):
        a, d = g.uniform(0, TAU), g.uniform(5, 30)
        L.append((d * math.cos(a) * 1.05, d * .7 * math.sin(a) + 2, 43 + 11 * (1 - (d / 30) ** 2) + g.uniform(-4, 4), g.uniform(1.8, 3.8)))
    if not pres:
        feuillage(R, L, 8, int(o.get('feuilles', 420000)), .42)
        feuillage(R, [(g.uniform(-30, 17), g.uniform(-22, -6), .25, g.uniform(.5, 1.3)) for _ in range(70)], 9, 60000, .22)
        fl = [M.uni('campanule%d' % i, c, .6, 0, .2, 10) for i, c in enumerate([(.30, .16, .55), (.60, .20, .36), (.62, .44, .12)])]
        for _ in range(420):
            a_, d_ = g.uniform(.1, 3.0), g.uniform(11, 21)
            O._sphere(R, fl[g.randrange(3)], g.uniform(.10, .20), (-5 + d_ * math.cos(a_), -2 - d_ * .9 * math.sin(a_), g.uniform(.25, .7)), 7, 5)
        aire('foret', (52, -60, 26), (44, -6, -24), 30, 24000, (.16, .42, .95), 'nuit')
        # la mer, la forêt en bas
        import matieres as H
        m = H.N('mer')
        LL = m.loc('objet')
        m.p(Base_Color=(.004, .012, .035), Roughness=.16, Specular_IOR_Level=.5, Normal=m.relief(m.bruit(m.fois(LL, (1., 2.4, 1.)), .35, 6., .6), .30, .8))
        maillage('mer', np.array([(-4000, -60, -44.), (4000, -60, -44.), (4000, 6000, -44.), (-4000, 6000, -44.)]), np.array([[0, 1, 2, 3]]), m.m, lisse=False)
        v, f = [], []
        for _ in range(1500):
            x, yy = g.uniform(-30, 96), g.uniform(-46, 44)
            if x < 21 and yy > -28:
                continue
            sapin(v, f, x, yy, -18.5 - .07 * max(0, x - 20) - .20 * max(0, -yy - 20) + 3 * math.sin(x * .13 + yy * .09), g.uniform(7, 14), g)
        O._maille('sapins', v, f, M.uni('sapin', (.018, .070, .060), .9, 0, 0, 3), R, lisse=False, recalc=False)
    fiche = dict(vue=vue, demi=DEMI, vivants={k: [x, DEVANT - .9, z] for k, (x, z) in VIVANTS.items()})
    return fiche


CAMERAS = dict(loin=((24., -86., 14.5), (9.2, 0., 14.6), 46.), pres=((.3, -27.5, 13.9), (.3, 0., 13.9), 39.5))
CAMERAS['coupe'] = CAMERAS['pres']


def cuire_vue(f, sortie, o):
    s = bpy.context.scene
    os.makedirs(sortie, exist_ok=True)
    p, v, ch = CAMERAS[f['vue']]
    k = bpy.data.cameras.new('oeil')
    k.sensor_fit, k.angle, k.clip_start, k.clip_end = 'HORIZONTAL', math.radians(ch), .5, 2000
    c = O._lier(bpy.data.objects.new('oeil', k))
    c.location, c.rotation_euler = p, (Vector(v) - Vector(p)).to_track_quat('-Z', 'Y').to_euler()
    s.camera = c
    l = int(o.get('l', 2560))
    t0 = time.time()
    regler(s, l, round(l / RAPPORT), int(o.get('e', 48)), float(o.get('seuil', .04)))
    s.render.filepath = f'{sortie}/{f["vue"]}.png'
    bpy.ops.render.render(write_still=True)
    from PIL import Image
    Image.open(s.render.filepath).convert('RGB').save(f'{sortie}/{f["vue"]}.webp', quality=88, method=6)
    # où tombent les fenêtres vivantes dans l'image : centre et demi-largeur, en fractions
    from bpy_extras.object_utils import world_to_camera_view as proj
    f['cheminees'] = []
    for q_ in bpy.data.objects:
        if q_.name.startswith('fumee_'):
            m = proj(s, c, q_.matrix_world.translation)
            if 0 < m.x < 1 and 0 < m.y < 1:
                f['cheminees'].append([round(m.x, 4), round(1 - m.y, 4)])
    f['fenetres'] = {}
    for n, (x, y, z) in f['vivants'].items():
        a, b = proj(s, c, Vector((x - DEMI, y, z))), proj(s, c, Vector((x + DEMI, y, z)))
        m = proj(s, c, Vector((x, y, z)))
        f['fenetres'][n] = [round(m.x, 5), round(1 - m.y, 5), round((b.x - a.x) / 2, 5)]
    if f['vue'] == 'loin':                                                 # ce que montre la vue de près, reporté dans celle de loin
        q, _, cq = CAMERAS['pres']
        y = DEVANT - .9
        w = math.tan(math.radians(cq) / 2) * (y - q[1])
        a, b, m = (proj(s, c, Vector((q[0] + k * w, y, q[2]))) for k in (-1, 1, 0))
        f['pres'] = [round(m.x, 5), round(1 - m.y, 5), round((b.x - a.x) / 2, 5)]
    f['oeil'] = dict(p=p, v=v, champ=ch)
    json.dump(f, open(f'{sortie}/{f["vue"]}.json', 'w'))
    print('image', f['vue'], round(time.time() - t0), 's', flush=True)


if __name__ == '__main__':
    o = dict((a[2:].split('=') + ['1'])[:2] for a in sys.argv[1:] if a.startswith('--'))
    f = construire(o)
    print('objets', len(bpy.data.objects), 'faces', sum(len(m.polygons) for m in bpy.data.meshes), flush=True)
    cuire_vue(f, o['sortie'], o)
