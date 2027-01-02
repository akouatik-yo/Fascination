"""Ce qui rend un logis foisonnant : merveilles du manoir mises à l'échelle, tissus, filets, bocaux, papiers peints, racines.
Rien ne s'exécute à l'import ; les logis appellent ces fonctions pendant leur construction."""
import math
import os
import random

import bpy
import numpy as np
from mathutils import Vector

import boite
from boite import AVANT, M2, MB, O, PI, TAU, brins, fbm, m_image, m_mousse, m_or, maillage, racine

M = boite.M


def etendue(R):
    """Boîte englobante (monde) d'une racine et de ses enfants visibles."""
    bpy.context.view_layer.update()
    P = []
    for o in R.children_recursive:
        if o.type == 'MESH' and len(o.data.vertices) and not o.hide_render:
            P += [o.matrix_world @ Vector(c) for c in o.bound_box]
    P = np.array([list(p) for p in P])
    return P.min(0), P.max(0)


def ranger(r, par, x, y, z, haut=None, large=None, rz=0., rx=0.):
    """Met un objet à la taille voulue et le pose sur (x, y, z), centré."""
    a, b = etendue(r)
    e = haut / (b[2] - a[2]) if haut else large / (b[0] - a[0])
    K = O._racine('pose')
    K.parent, K.location, K.rotation_euler, K.scale = par, (x, y, z), (rx, 0, rz), (e, e, e)
    r.parent, r.location = K, (-(a[0] + b[0]) / 2, -(a[1] + b[1]) / 2, -a[2])
    return K


def merveille(par, ident, x, y, z, haut=None, large=None, rz=0., pose=None):
    """Une merveille de la fabrique, figée ; absente ou cassée, on continue sans elle."""
    import hall
    try:
        r = hall.merveille(ident, pose)
        K = ranger(r, par, x, y, z, haut, large, rz)
        print('merveille', ident, flush=True)
        return K
    except Exception as e:
        print('merveille absente', ident, repr(e), flush=True)


def objet(par, nom, x, y, z, haut=None, large=None, rz=0., **k):
    """Un meuble ou un objet du manoir, à l'échelle des habitants."""
    f = next(getattr(m, nom) for m in (O, MB, M2) if hasattr(m, nom))
    r = f(**k)
    for o in r.children_recursive:
        if o.type == 'LIGHT':
            o.data.energy *= .12
    return ranger(r, par, x, y, z, haut, large, rz)


# ---------------------------------------------------------------- papiers peints (dessinés ici, sans texte)

def papier_ecailles(f, t=2048):
    """Écailles d'éventail, comme une mer repassée : ocre doux, crème, vert d'eau ; un poisson, un coquillage, une étoile de mer de loin en loin."""
    from PIL import Image, ImageDraw, ImageFilter
    im = Image.new('RGB', (t, t), (150, 104, 56))
    d = ImageDraw.Draw(im)
    n = 8
    c = t // n
    g = random.Random(4)
    tons = [(168, 120, 68), (156, 108, 60), (176, 132, 80), (146, 100, 58)]
    for j in range(-1, 2 * n + 2):
        for i in range(-1, n + 1):
            x, y = (i + (.5 if j % 2 else 0.)) * c + c / 2, j * c / 2 + c / 2
            fond = tons[(i * 3 + j * 5) % 4]
            for k, (r, col) in enumerate(((.50, (74, 92, 84)), (.475, fond), (.40, (196, 158, 104)), (.385, fond), (.30, (92, 112, 100)), (.285, tuple(int(a * .94) for a in fond)), (.19, (196, 158, 104)), (.175, fond))):
                d.ellipse((x - r * c, y - r * c, x + r * c, y + r * c), fill=col)
            q = ((i % n) * 7 + (j % (2 * n)) * 3) % 11
            e = c * .11
            yy = y - c * .10
            if q == 0:                                                       # un poisson
                d.ellipse((x - e, yy - e * .5, x + e * .7, yy + e * .5), fill=(150, 66, 46))
                d.polygon([(x + e * .5, yy), (x + e * 1.15, yy - e * .5), (x + e * 1.15, yy + e * .5)], fill=(150, 66, 46))
                d.ellipse((x - e * .6, yy - e * .2, x - e * .4, yy), fill=(40, 26, 18))
            elif q == 4:                                                     # un coquillage
                for k in range(7):
                    a = PI * (k + .5) / 7
                    d.line((x, yy + e * .6, x + math.cos(a) * e, yy + e * .6 - math.sin(a) * e * 1.25), fill=(222, 190, 142), width=max(2, int(e * .16)))
            elif q == 8:                                                     # une étoile de mer
                p = [(x + math.cos(TAU * k / 10 - PI / 2) * e * (1.05 if k % 2 == 0 else .42), yy + math.sin(TAU * k / 10 - PI / 2) * e * (1.05 if k % 2 == 0 else .42)) for k in range(10)]
                d.polygon(p, fill=(178, 88, 56))
    im = im.filter(ImageFilter.GaussianBlur(1.2))
    a = np.asarray(im).astype(float)
    P = np.stack([*np.meshgrid(np.linspace(0, 9, t), np.linspace(0, 9, t), indexing='ij'), np.zeros((t, t))], -1)[::4, ::4]
    u = fbm(P, 4, 3)
    u = np.repeat(np.repeat(u, 4, 0), 4, 1)[:t, :t]
    a *= (.80 + .34 * u)[..., None]                                          # l'usure
    Image.fromarray(a.clip(0, 255).astype('u1')).save(f)
    return f


def papier_semis(f, t=2048):
    """Semis du soir : feuilles, champignons et pois sur un fond de prune."""
    from PIL import Image, ImageDraw, ImageFilter
    im = Image.new('RGB', (t, t), (84, 56, 66))
    d = ImageDraw.Draw(im)
    g = random.Random(8)
    n = 12
    c = t // n
    for j in range(n):
        for i in range(-1, n + 1):
            x, y = (i + (.5 if j % 2 else 0.) + .5) * c, (j + .5) * c
            q = ((i % n) * 5 + j * 3) % 4
            e = c * .26
            if q in (0, 2):                                                  # un rameau de trois feuilles
                col = (122, 108, 78) if q == 0 else (96, 104, 92)
                d.line((x, y + e, x, y - e * .6), fill=col, width=5)
                for s, h in ((-1, .35), (1, .05), (-1, -.35)):
                    d.ellipse((x + (0 if s > 0 else -e * .8), y + h * e - e * .22, x + (e * .8 if s > 0 else 0), y + h * e + e * .22), fill=col)
            elif q == 1:                                                     # un champignon
                d.rounded_rectangle((x - e * .18, y - e * .1, x + e * .18, y + e * .8), 9, fill=(176, 142, 104))
                d.pieslice((x - e * .8, y - e * .9, x + e * .8, y + e * .6), 180, 360, fill=(158, 74, 58))
                for u, v in ((-.4, -.35), (.1, -.6), (.45, -.3)):
                    d.ellipse((x + u * e - 7, y + v * e - 7, x + u * e + 7, y + v * e + 7), fill=(206, 176, 136))
            else:
                for k in range(5):
                    b = TAU * k / 5
                    d.ellipse((x + math.cos(b) * e * .5 - 9, y + math.sin(b) * e * .5 - 9, x + math.cos(b) * e * .5 + 9, y + math.sin(b) * e * .5 + 9), fill=(170, 124, 78))
            d.ellipse((x + c * .5 - 6, y + c * .5 - 6, x + c * .5 + 6, y + c * .5 + 6), fill=(140, 96, 84))
    a = np.asarray(im.filter(ImageFilter.GaussianBlur(1.1))).astype(float)
    P = np.stack([*np.meshgrid(np.linspace(0, 9, t // 4), np.linspace(0, 9, t // 4), indexing='ij'), np.zeros((t // 4, t // 4))], -1)
    u = np.repeat(np.repeat(fbm(P, 4, 5), 4, 0), 4, 1)
    a *= (.78 + .36 * u + 0 * g.random())[..., None]
    Image.fromarray(a.clip(0, 255).astype('u1')).save(f)
    return f


def photo(f, k):
    """Une petite photographie sépia : des silhouettes de loutres, une barque, une plage."""
    from PIL import Image, ImageDraw, ImageFilter
    w, h = 360, 460
    im = Image.new('RGB', (w, h), (196, 160, 112))
    d = ImageDraw.Draw(im)
    for y in range(h):
        u = y / h
        d.line((0, y, w, y), fill=tuple(int(a + (b - a) * u) for a, b in zip((214, 182, 134), (150, 108, 66))))
    s, c = (70, 42, 24), (224, 198, 156)

    def loutre(x, y, e):
        d.ellipse((x - e * .55, y - e * .2, x + e * .55, y + e * 1.9), fill=s)
        d.ellipse((x - e * .45, y - e, x + e * .45, y - e * .15), fill=s)
        for q in (-1, 1):
            d.ellipse((x + q * e * .36 - e * .12, y - e * 1.0, x + q * e * .36 + e * .12, y - e * .76), fill=s)
        d.ellipse((x - e * .24, y - e * .5, x + e * .24, y - e * .18), fill=c)
        d.ellipse((x - e * .07, y - e * .50, x + e * .07, y - e * .38), fill=(40, 22, 12))
    if k == 0:
        loutre(130, 190, 84)
        loutre(240, 230, 66)
        loutre(182, 320, 40)
    elif k == 1:
        d.rectangle((0, 300, w, h), fill=(140, 104, 66))
        d.polygon([(70, 300), (290, 300), (250, 350), (110, 350)], fill=s)
        d.polygon([(180, 290), (180, 110), (270, 270)], fill=c)
        loutre(140, 250, 40)
    elif k == 2:
        loutre(180, 190, 110)
    else:                                                                    # les dessins des nouks : trois ronds, puis un seul
        d.rectangle((0, 0, w, h), fill=(222, 200, 160))
        for x, y, r, c_ in (((90, 300, 62, (206, 92, 74)), (190, 290, 66, (70, 150, 140)), (284, 304, 58, (214, 158, 62))) if k == 3 else ((180, 250, 128, (206, 92, 74)), (150, 226, 74, (70, 150, 140)), (220, 290, 66, (214, 158, 62)))):
            for a in range(70):
                b = TAU * a / 70
                d.line((x + math.cos(b) * r * .72, y + math.sin(b) * r * .72, x + math.cos(b + .1) * r * (1.05 + .08 * math.sin(a * 7)), y + math.sin(b + .1) * r * (1.05 + .08 * math.sin(a * 5))), fill=c_, width=5)
            d.ellipse((x - r * .8, y - r * .8, x + r * .8, y + r * .8), fill=c_)
        d.line((30, 372, 330, 366), fill=(120, 84, 56), width=6)
    im.filter(ImageFilter.GaussianBlur(2)).save(f)
    return f


# ---------------------------------------------------------------- tissus

def grille(n, m):
    i, j = np.meshgrid(np.arange(n - 1), np.arange(m - 1), indexing='ij')
    i, j = i.ravel(), j.ravel()
    return np.stack([i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j], -1)


def teindre(ob, col):
    a = ob.data.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
    a.data.foreach_set('color', np.concatenate([np.asarray(col, 'f4').reshape(-1, 3), np.ones((np.size(col) // 3, 1), 'f4')], 1).ravel())


def m_laine(nom='laine_mailles', fin=260.):
    import matieres as H
    if bpy.data.materials.get(nom):
        return bpy.data.materials[nom]
    n = H.N(nom)
    L = n.loc('objet')
    c = n.attr('col', 0)
    b = n.bruit(L, fin, 4., .7)
    c = n.mele(n.rampe(b, (.35, 0), (.7, 1)), n.mele(.45, c, (.02, .012, .008)), c)
    n.p(Base_Color=c, Roughness=.95, Specular_IOR_Level=.12, Sheen_Weight=.55, Sheen_Roughness=.4, Normal=n.relief(b, .6, .0015))
    return n.m


def rayures(u, tons, n):
    k = np.floor(u * n).astype(int) % len(tons)
    return np.array(tons)[k]


def pan(R, x0, x1, y, z0, z1, plis, tons, g, mat=None, rayures_h=14, ampl=.018, retenu=0.):
    """Un rideau ou un linge : plis, rayures tissées, ourlet."""
    n, m = 90, 70
    u, v = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, m), indexing='ij')
    f = g.uniform(0, TAU)
    serre = 1 - retenu * np.exp(-((v - .42) / .20) ** 2)
    x = x0 + (x1 - x0) * u * serre
    yy = y + ampl * np.sin(u * plis * TAU + f + np.sin(v * 2.4) * .5) * (.45 + .55 * v) + .010 * np.sin(v * 5 + u * 3)
    z = z1 - (z1 - z0) * v + .008 * np.sin(u * plis * TAU * .5 + f) * v
    ob = maillage('tissu', np.stack([x, yy, z], -1).reshape(-1, 3), grille(n, m), mat or m_laine())
    teindre(ob, rayures(v, tons, rayures_h))
    ob.parent = R
    O._tube(R, M.bois('noyer', 'x'), [(min(x0, x1) - .03, y, z1 + .008), (max(x0, x1) + .03, y, z1 + .008)], .009, 2, 8, 'tringle')
    return ob


def plaid(R, x0, x1, y, z, tombe, g, tons, mat=None, carres=(9, 6), bord=.30):
    """Un plaid de carrés tricotés, posé sur une arête et qui retombe."""
    n, m = 130, 100
    u, v = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, m), indexing='ij')
    s = v * (bord + tombe)
    pl = fbm(np.stack([u * 5, v * 4, 0 * u], -1), 3, 4) - .5
    yy = np.where(s < bord, y - s, y - bord - .018 * np.sin((s - bord) * 9) - .025 * np.sin(u * 19 + 1) * np.clip((s - bord) * 4, 0, 1))
    zz = np.where(s < bord, z + .020 + .03 * np.sin(u * 11 + v * 5) * np.sin(v * 9 + 1) + .05 * pl, z + .016 - np.clip(s - bord, 0, 9))
    c, l = np.floor(u * carres[0]).astype(int), np.floor(v * carres[1]).astype(int)
    col = np.array(tons)[(c * 5 + l * 3 + (c * l) % 4) % len(tons)]
    b = np.minimum(np.abs(u * carres[0] - np.round(u * carres[0])), np.abs(v * carres[1] - np.round(v * carres[1])))
    col = np.where((b < .07)[..., None], np.array([.46, .37, .24]), col)
    zz = zz + .005 * np.sin(u * carres[0] * 9 * PI) * np.sin(v * carres[1] * 9 * PI)
    ob = maillage('plaid', np.stack([x0 + (x1 - x0) * u + .02 * np.sin(v * 7), yy, zz], -1).reshape(-1, 3), grille(n, m), mat or m_laine())
    teindre(ob, col)
    ob.parent = R
    return ob


def chaussette(R, x, y, z, e, tons, g):
    """Une chaussette tricotée qui sèche, pincée à la poutre."""
    n, m = 40, 22
    t, a = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, TAU, m, endpoint=False), indexing='ij')
    cx = np.where(t < .62, 0, np.sin((t - .62) / .38 * PI / 2) * .075)
    cz = np.where(t < .62, -t / .62 * .13, -.13 - .020 * np.sin((t - .62) / .38 * PI))
    r = .024 * np.where(t > .9, np.sqrt(np.clip(1 - ((t - .9) / .1) ** 2, .001, 1)), 1) * (1 + .12 * np.exp(-((t - .66) / .10) ** 2))
    pi_ = np.where(t < .62, 0., (t - .62) / .38 * PI / 2)
    X = cx + r * np.cos(a) * np.cos(pi_)
    Z = cz + r * np.cos(a) * np.sin(pi_)
    Y = r * .62 * np.sin(a)
    P = np.stack([X, Y, Z], -1).reshape(-1, 3) * e
    i, j = np.meshgrid(np.arange(n - 1), np.arange(m), indexing='ij')
    i, j = i.ravel(), j.ravel()
    k = (j + 1) % m
    ob = maillage('chaussette', P + np.array([x, y, z]), np.stack([i * m + j, i * m + k, (i + 1) * m + k, (i + 1) * m + j], -1), m_laine())
    teindre(ob, rayures(t, tons, g.choice([8, 10, 12])))
    ob.parent = R
    O._boite(R, M.bois('miel', 'z'), (.008 * e, .018, .034 * e), (x, y, z + .008), .002)


def filet(R, pts, creux, mailles, g, y):
    """Un filet de pêche tendu entre deux clous, qui fait ventre ; flotteurs de liège et boules de verre."""
    (x0, z0), (x1, z1), h = pts
    n, m = mailles
    co = M.uni('filet', (.30, .24, .15), .9, 0, .5, 200)

    def P(u, v):
        z = z0 + (z1 - z0) * u - creux * 4 * u * (1 - u) - h * v * (1 + .25 * math.sin(u * 5))
        x = x0 + (x1 - x0) * (u + .04 * math.sin(v * 4 + u * 3) * v)
        return Vector((x, y - .012 - .05 * math.sin(u * PI) * v, z))
    for i in range(n):
        for s in (-1, 1):
            q = []
            for k in range(m + 1):
                u = (i + s * k * .5) / n + (.5 / n if s < 0 else 0)
                if 0 <= u <= 1:
                    q.append(P(u, k / m))
            if len(q) > 1:
                O._tube(R, co, q, .0022, len(q) * 2, 4, 'maille')
    for i in range(n * 2 + 1):                                               # les fils qui commencent plus bas que le bord
        pass
    O._tube(R, co, [P(k / 30, 0) for k in range(31)], .0055, 40, 6, 'ralingue')
    O._tube(R, co, [P(k / 30, 1) for k in range(31)], .0045, 40, 6, 'ralingue')
    li = M.uni('liege', (.34, .20, .095), .9, 0, .8, 70)
    for k in range(7):
        p = P((k + .5) / 7, 0)
        O._tour(R, li, [(.001, -.016), (.017, -.016), (.020, 0), (.017, .016), (.001, .016)], 14, p, rot=(0, PI / 2, 0))
    for u, c, r in ((.22, (.10, .34, .30), .038), (.55, (.16, .30, .12), .046), (.80, (.12, .26, .38), .034)):
        p = P(u, 1.0) + Vector((0, -.030, -r * .9))
        O._sphere(R, verre_teinte('flotteur%d' % int(u * 100), c), r, p, 26, 16)
        for a in range(3):
            O._tube(R, co, [p + Vector((math.cos(t) * r * 1.02 * math.cos(a * PI / 3), math.cos(t) * r * 1.02 * math.sin(a * PI / 3), math.sin(t) * r * 1.02)) for t in [TAU * k / 20 for k in range(21)]], .0022, 24, 4, 'noeuds')


def verre_teinte(nom, c):
    return M.uni('v_' + nom, c, .06, 0, 0, 5, Coat_Weight=1., Transmission_Weight=.55, IOR=1.3, Emission_Color=(*c, 1), Emission_Strength=.10)


def bocal(R, x, y, z, r, h, g, sorte='coquillages', couvercle='liege'):
    """Un bocal et ce qu'il garde : coquillages, perles de verre, sable en couches, mousse, graines."""
    K = O._racine('bocal')
    K.parent, K.location = R, (x, y, z)
    if sorte == 'coquillages':
        tons = [(.72, .50, .36), (.66, .30, .22), (.74, .66, .54), (.40, .30, .34), (.62, .44, .22)]
        for k in range(int(46 * (r / .05) ** 2 * h / .12)):
            a, q = g.uniform(0, TAU), r * .80 * math.sqrt(g.random())
            zz = .008 + h * .70 * (k / (46 * (r / .05) ** 2 * h / .12))
            m = M.uni('coq%d' % (k % 5), tons[k % 5], .28, 0, .2, 80, Coat_Weight=.5)
            e = g.uniform(.009, .014)
            if k % 3:
                v, f = [], []
                for i in range(9):                                           # un éventail bombé
                    b = PI * i / 8
                    v += [(0, 0, 0), (e * math.cos(b), -.35 * e * math.sin(b) * (1 if i % 2 else .7), e * 1.1 * math.sin(b))]
                for i in range(8):
                    f.append((i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2))
                o = O._maille('coquille', v, f, m, K)
                o.location, o.rotation_euler = (q * math.cos(a), q * math.sin(a), zz), (g.uniform(-1, 1), g.uniform(-1, 1), g.uniform(0, TAU))
            else:                                                            # un bigorneau
                O._tour(K, m, [(.001, -.4 * e), (e * .7, -.2 * e), (e * .62, .2 * e), (e * .34, .5 * e), (e * .36, .65 * e), (.001, 1.3 * e)], 12, (q * math.cos(a), q * math.sin(a), zz), rot=(g.uniform(0, 3), g.uniform(0, 3), 0))
    elif sorte == 'sable':
        zz = .006
        for k, c in enumerate([(.56, .40, .22), (.44, .17, .10), (.66, .56, .40), (.12, .24, .24), (.60, .44, .22)]):
            e = h * .74 / 5
            O._tour(K, M.uni('sable%d' % k, c, .95, 0, .8, 300), [(.001, 0), (r * .88, 0), (r * .88, e), (.001, e + .002)], 30, (0, 0, zz), rot=(.05 * (-1) ** k, 0, 0))
            zz += e
    elif sorte == 'perles':
        for k in range(60):
            a, q = g.uniform(0, TAU), r * .82 * math.sqrt(g.random())
            O._sphere(K, verre_teinte('perle%d' % (k % 4), [(.50, .10, .08), (.08, .32, .32), (.60, .40, .08), (.18, .22, .46)][k % 4]), g.uniform(.006, .010), (q * math.cos(a), q * math.sin(a), .010 + h * .6 * k / 60), 10, 7)
    elif sorte == 'graines':
        gr = [M.uni('graine%d' % i, c, .6, 0, .4, 60) for i, c in enumerate([(.30, .14, .05), (.52, .36, .14), (.12, .07, .03)])]
        for k in range(90):
            a, q = g.uniform(0, TAU), r * .82 * math.sqrt(g.random())
            O._sphere(K, gr[k % 3], g.uniform(.005, .008), (q * math.cos(a), q * math.sin(a), .008 + h * .62 * k / 90), 8, 6, (1, 1, .7))
    elif sorte == 'mousse':
        O._sphere(K, M.uni('terre', (.07, .045, .02), .9), r * .82, (0, 0, .012), 18, 10, (1, 1, .55))
        n = 900
        rg = np.random.default_rng(int(x * 1000) % 97)
        a, q = rg.uniform(0, TAU, n), r * .80 * rg.uniform(0, 1, n) ** .5
        P = np.stack([x + q * np.cos(a), y + q * np.sin(a), z + .012 + r * .45 * np.sqrt(np.clip(1 - (q / (r * .84)) ** 2, 0, 1))], -1)
        brins('bocal_mousse', P, np.tile([0., -.1, 1.], (n, 1)), n, .024, m_mousse(), 5, .0012, .5)
    O._tour(K, M.verre('cloche'), [(r * .6, .002), (r * .96, .004), (r, .02), (r, h * .80), (r * .80, h * .90), (r * .78, h)], 34, fond=False).visible_shadow = False
    O._anneau(K, M.verre('cloche'), r * .80, .008, .004, (0, 0, h)).visible_shadow = False
    if couvercle == 'liege':
        O._tour(K, M.uni('liege', (.34, .20, .095), .9, 0, .8, 70), [(.001, -.018), (r * .70, -.018), (r * .76, .020), (.001, .022)], 22, (0, 0, h))
    elif couvercle == 'tissu':
        v, f, n = [], [], 36
        for j, (q, dz) in enumerate(((.001, .012), (.70, .012), (.86, .002), (1.18, -.022))):
            for i in range(n):
                t = TAU * i / n
                e = 1 + (.07 * math.sin(t * 9) if j == 3 else 0)
                v.append((q * r * e * math.cos(t), q * r * e * math.sin(t), h + dz + (.006 * math.sin(t * 9) if j == 3 else 0)))
        for j in range(3):
            for i in range(n):
                f.append((j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i))
        O._maille('coiffe', v, f, M.uni('coiffe%d' % g.randrange(3), g.choice([(.36, .05, .045), (.07, .14, .22), (.44, .28, .08)]), .95, 0, .4, 90), K)
        O._anneau(K, M.uni('ficelle', (.42, .30, .15), .9), r * .84, .006, .005, (0, 0, h - .002))
    return K


def photo_cadre(R, x, y, z, w, h, f, rot=0.):
    K = O._racine('photo')
    K.parent, K.location, K.rotation_euler = R, (x, y, z), (0, rot, 0)
    maillage('image', np.array([(-w / 2, -.010, -h / 2), (w / 2, -.010, -h / 2), (w / 2, -.010, h / 2), (-w / 2, -.010, h / 2)]), np.array([[0, 1, 2, 3]]), m_image('photo_' + os.path.basename(f)[:-4], f, .5, tissu=False), uv=np.array([(0, 0), (1, 0), (1, 1), (0, 1)]), lisse=False).parent = K
    b = M.bois('acajou', 'x')
    for dx, dz, l, e in ((0, h / 2, w + .030, 'h'), (0, -h / 2, w + .030, 'h'), (-w / 2, 0, h + .030, 'v'), (w / 2, 0, h + .030, 'v')):
        O._boite(K, b if e == 'h' else M.bois('acajou', 'z'), (l, .022, .018) if e == 'h' else (.018, .022, l), (dx, -.010, dz), .004)
    O._sphere(K, m_or(), .006, (0, -.016, h / 2 + .016), 8, 6)


# ---------------------------------------------------------------- bois vivant

def racines_pendantes(R, points, g, mat):
    """Des racines qui percent le plafond et cherchent l'eau."""
    for k, (x, y, z, l) in enumerate(points):
        p = [Vector((x, y, z))]
        for i in range(1, 7):
            u = i / 6
            p.append(Vector((x + .05 * math.sin(u * 4 + k) + g.uniform(-.012, .012), y + .03 * math.cos(u * 5 + k * 2), z - l * u)))
        q = O._catmull(p, 40)
        O._tube(R, mat, q, [.017, .012, .008, .0035, .0012], 40, 8, 'racine')
        for _ in range(7):
            b = q[g.randrange(8, 38)]
            d = Vector((g.uniform(-1, 1), g.uniform(-.6, .3), -g.uniform(.5, 1.4))) * g.uniform(.03, .075)
            O._tube(R, mat, [b, b + d * .5 + Vector((0, 0, .006)), b + d], [.0035, .002, .0007], 9, 5, 'radicelle')


def coussin_mousse(points, n, g, lon=.026):
    """Des coussins de mousse : (x, y, z, rayon, aplati, normale)."""
    rg = np.random.default_rng(g)
    P, N = [], []
    w = np.array([p[3] ** 2 for p in points])
    k = rg.choice(len(points), n, p=w / w.sum())
    d = rg.normal(0, 1, (n, 3))
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    c = np.array([p[:3] for p in points])[k]
    r = np.array([p[3] for p in points])[k][:, None]
    nr = np.array([p[5] for p in points], float)[k]
    nr /= np.linalg.norm(nr, axis=1, keepdims=True)
    s = (d * nr).sum(1, keepdims=True)
    d = np.where(s < 0, d - 2 * s * nr, d)                                    # la moitié qui sort du mur
    s = np.abs(s)
    a = np.array([p[4] for p in points])[k][:, None]
    P = c + r * (d - s * nr + a * s * nr)
    brins('coussins', P, d, n, lon, m_mousse(), g, .0014, .5)


def casier(R, x, y, z, w, h, nx, nz, g, feuille_mat):
    """La collection de cailloux : un casier de bois, un caillou par case, une feuille en guise d'étiquette."""
    b = M.bois('noyer', 'x')
    O._boite(R, b, (w + .03, .012, h + .03), (x, y - .006, z), .004)
    for i in range(nx + 1):
        O._boite(R, M.bois('noyer', 'z'), (.010, .060, h + .02), (x - w / 2 + w * i / nx, y - .034, z), .003)
    for j in range(nz + 1):
        O._boite(R, b, (w + .02, .062, .010), (x, y - .034, z - h / 2 + h * j / nz), .003)
    tons = [(.30, .27, .23), (.13, .16, .15), (.44, .34, .22), (.20, .23, .27), (.36, .18, .12), (.52, .48, .42), (.10, .22, .18), (.28, .22, .32), (.58, .44, .26), (.16, .12, .10)]
    v, f = [], []
    k = 0
    for j in range(nz):
        for i in range(nx):
            cx, cz = x - w / 2 + w * (i + .5) / nx, z - h / 2 + h * (j + .5) / nz
            e = min(w / nx, h / nz)
            if k == 7:                                                       # une case vide : il cherche encore
                k += 1
                continue
            O._sphere(R, M.uni('pierre%d' % (k % 10), tons[k % 10], g.uniform(.25, .7), 0, .4, 22, Coat_Weight=.3), e * g.uniform(.20, .29), (cx, y - .040, cz - h / nz / 2 + .005 + e * .18), 16, 10, (1.25, .9, g.uniform(.62, .85)))
            M2._feuille(v, f, Vector((cx - e * .16, y - .066, cz - h / nz / 2 + .002)), Vector((1, 0, .22)), Vector((0, -1, .2)), e * .36, e * .10, .10)
            k += 1
    O._maille('etiquettes', v, f, feuille_mat, R, angle=80, recalc=False)
