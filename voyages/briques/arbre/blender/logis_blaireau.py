"""Le logis du blaireau horloger.   M/blender/bl.sh logis_blaireau.py --sortie=DOSSIER [--l=640 --e=24 --quoi=image,parts,distances,volume] [--mousse=0]"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from boite import *                                                       # noqa: F401,F403

IMAGES = os.environ.get('MANOIR_IMAGES', '')


def etagere(R, x0, x1, z, y, prof=.20):
    b = M.bois('noyer', 'x')
    O._boite(R, b, (x1 - x0, prof, .028), ((x0 + x1) / 2, y - prof / 2, z - .014), .006)
    for x in (x0 + .07, x1 - .07):
        O._tube(R, M.metal('vieilor'), [(x, y - .01, z - .15), (x, y - .03, z - .07), (x, y - .15, z - .03)], .008, 14, 8, 'console')


def porte(R, x, y, r=.50):
    """Porte ronde à petite vitre : c'est elle qu'il regarde à 17 h 12."""
    P = O._racine('porte')
    P.parent = R
    P.location = (x, y, r + .07)
    rx = (PI / 2, 0, 0)
    b1, b2, or_ = M.bois('noyer', 'z'), M.bois('miel', 'z'), M.metal('vieilor')
    O._tour(P, M.bois('acajou', 'z'), [(r * .98, -.02), (r * 1.02, .06), (r * 1.10, .075), (r * 1.20, .055), (r * 1.24, 0)], 72, (0, 0, 0), rot=rx, fond=False, nom='chambranle')
    n = 7
    for i in range(n):                                              # planches, coupées en rond
        u0, u1 = -1 + 2 * i / n, -1 + 2 * (i + 1) / n
        xs = [u0 + (u1 - u0) * k / 8 for k in range(9)]
        haut = [(u * r, math.sqrt(max(0, 1 - u * u)) * r) for u in xs]
        MB._prisme(P, b1, [(a + (.003 if k == 0 else -.003 if k == 8 else 0), max(b, .002)) for k, (a, b) in enumerate(haut)][::-1] + [(a + (.003 if k == 0 else -.003 if k == 8 else 0), -max(b, .002)) for k, (a, b) in enumerate(haut)], -.03, 0., .004, nom='planche')
    c = (0, -.031, .20)                                             # la petite vitre
    O._tour(P, M.emissif('nuit_vitre', (.030, .085, .26), .55, base=(.01, .02, .05), rugo=.1), [(.001, 0), (.125, 0)], 36, c, rot=rx, nom='vitre')
    O._tour(P, or_, [(.118, 0), (.122, .018), (.145, .022), (.155, .0)], 40, c, rot=rx, fond=False)
    for a in (0, PI / 2):
        O._boite(P, or_, (.24, .012, .010), (c[0], c[1] - .006, c[2]), .002, 1, (0, a, 0))
    for z in (-.24, .10):                                           # pentures
        O._tube(P, M.metal('fer'), [(r * .93, -.036, z), (r * .3, -.040, z), (r * .05, -.036, z + .02)], [.018, .014, .004], 20, 8, 'penture', aplati=.35)
    O._sphere(P, or_, .034, (-r * .74, -.075, -.03), 16, 10)
    O._tour(P, or_, [(.030, 0), (.034, .008), (.016, .016), (.014, .045)], 20, (-r * .74, -.03, -.03), rot=rx)
    O._tour(P, or_, [(.05, 0), (.056, .006), (.03, .02), (.012, .03)], 20, (.0, -.03, -.13), rot=rx, nom='heurtoir')
    return P


def table_the(R, x, y, r=.33, h=.50):
    T = O._racine('table')
    T.parent = R
    T.location = (x, y, 0)
    b = M.bois('acajou', 'x')
    O._tour(T, b, [(.001, h - .05), (r * .8, h - .045), (r, h - .03), (r * 1.01, h - .012), (r * .985, h)], 56)
    O._tour(T, b, [(.05, .07), (.075, .12), (.035, .18), (.055, .27), (.030, .34), (.045, .42), (.11, h - .05)], 28, nom='fut')
    for i in range(3):
        a = TAU * i / 3 + .5
        d = Vector((math.cos(a), math.sin(a), 0))
        O._tube(T, b, [d * .04 + Vector((0, 0, .14)), d * .14 + Vector((0, 0, .11)), d * .22 + Vector((0, 0, .02))], [.032, .026, .020], 18, 10, 'pied')
    # un napperon de dentelle, un peu trop petit
    O._tour(T, M.uni('napperon', (.72, .62, .44), .9, 0, .3), [(.001, h + .003), (r * .76, h + .003), (r * .80, h + .0015)], 120, module=lambda t, i: 1 + (.045 * abs(math.sin(t * 15)) if i == 2 else 0))
    return h + .004


def tabouret(R, x, y, h, coussin, noeud=False):
    T = O._racine('tabouret')
    T.parent = R
    T.location = (x, y, 0)
    b = M.bois('noyer', 'z')
    for i in range(3):
        a = TAU * i / 3 + .9
        O._tube(T, b, [(math.cos(a) * .10, math.sin(a) * .10, h - .03), (math.cos(a) * .15, math.sin(a) * .15, 0)], [.020, .016, .022], 10, 10, 'pied')
    O._tour(T, b, [(.001, h - .045), (.145, h - .04), (.155, h - .02), (.15, h - .008)], 36)
    O._tour(T, coussin, [(.001, h - .01), (.140, h - .008), (.155, h + .012), (.145, h + .035), (.08, h + .046), (.001, h + .042)], 40, module=lambda t, i: 1 + .02 * math.sin(t * 8))
    if noeud:                                                       # le ruban de l'invité : jamais défait
        s = M.uni('ruban', (.62, .16, .10), .5)
        for k in (-1, 1):
            O._tube(T, s, [(0, -.158, h + .012), (k * .035, -.172, h + .034), (k * .052, -.172, h + .012), (0, -.160, h + .010)], .007, 24, 8, 'boucle', aplati=.45)
            O._tube(T, s, [(0, -.160, h + .010), (k * .016, -.172, h - .02), (k * .030, -.168, h - .065)], [.007, .008, .005], 14, 8, 'pan', aplati=.4)
    return h + .042


def suspension(R, x, y, z, plafond, energie):
    """Lanterne de soie ambrée, au-dessus du fauteuil."""
    L = O._racine('suspension')
    L.parent = R
    L.location = (x, y, z)
    or_ = M.metal('vieilor')
    v, f, col = [], [], []
    seg, nn = 168, 16
    prof = [(0, .215), (.15, .235), (.35, .22), (.6, .165), (.85, .085), (1, .045)]
    for j in range(nn + 1):
        u = j / nn
        for i in range(seg):
            t = TAU * i / seg
            pan = abs(math.cos(t * 4))
            r = O._interp(prof, u) * (1 + .035 * pan ** .5 + .012 * abs(math.sin(t * 42)))
            v.append((r * math.cos(t), r * math.sin(t), -.06 + .22 * u - (1 - u) ** 5 * .030 * pan ** .5))
            k = math.exp(-((u - .22) / .42) ** 2) * (.72 + .28 * abs(math.sin(t * 42))) * (.35 if pan < .05 or u > .94 or u < .05 else 1)
            col.append((1.0 * k, .34 * k, .045 * k))
    for j in range(nn):
        for i in range(seg):
            a, b = j * seg + i, j * seg + (i + 1) % seg
            f.append((a, b, b + seg, a + seg))
    o = O._maille('abatjour', v, f, M.abatjour(), L, angle=35, col=col, recalc=False)
    o.lightgroup = 'lampe'
    o.visible_shadow = False
    for i in range(0, seg, 3):
        p = Vector(v[i])
        O._tube(L, M.uni('frange', (.55, .24, .05), .8), [p, p + Vector((0, 0, -.045))], .0035, 3, 4, 'frange').visible_shadow = False
    O._tour(L, or_, [(.05, .155), (.03, .18), (.012, .20), (.022, .22), (.002, .24)], 20)
    O._tube(L, M.metal('fer'), [(0, 0, .22), (0, 0, plafond - z)], .0055, 2, 6, 'chaine')
    point('lampe', (x, y, z + .01), energie, (1., .55, .20), 'lampe', .07)


def dessous_verre(R, x, y, z, g):
    """Cloche de verre : un mouvement de montre qu'il garde comme un bouquet."""
    lai = M.metal('laiton')
    O._tour(R, M.bois('acajou', 'x'), [(.001, 0), (.105, 0), (.112, .012), (.10, .028), (.001, .03)], 36, (x, y, z))
    for dx, dz, r, d in ((-.02, .07, .045, 14), (.030, .11, .032, 11), (-.005, .16, .024, 9)):
        M2._rouage(R, lai, (x + dx, y, z + .03 + dz), r, d, .008, (0, g.random(), 0))
    O._tube(R, lai, [(x, y + .01, z + .03), (x, y + .01, z + .22)], .004, 2, 6, 'axe')
    O._tour(R, M.verre('cloche'), [(.088, .03), (.090, .06), (.088, .20), (.070, .255), (.035, .28), (.001, .286)], 40, (x, y, z), fond=False).visible_shadow = False
    O._sphere(R, lai, .011, (x, y, z + .297), 10, 7)


def etabli(R, x, y, g, l=.92, h=.58):
    b, lai, or_ = M.bois('miel', 'x'), M.metal('laiton'), M.metal('vieilor')
    O._boite(R, b, (l, .40, .035), (x, y, h - .018), .008)
    for sx in (-1, 1):
        for sy in (-1, 1):
            O._tour(R, M.bois('noyer', 'z'), [(.022, 0), (.030, .03), (.018, .07), (.028, .3), (.020, .4), (.032, h - .04)], 14, (x + sx * (l / 2 - .05), y + sy * .15, 0))
    O._boite(R, M.bois('noyer', 'x'), (l - .08, .34, .11), (x, y + .01, h - .09), .006)
    for k in (-1, 0, 1):
        O._boite(R, b, (l * .27, .012, .078), (x + k * l * .29, y - .165 - (.05 if k == 1 else 0), h - .09), .005)
        O._sphere(R, or_, .010, (x + k * l * .29, y - .178 - (.05 if k == 1 else 0), h - .09), 10, 6)
    for dx, dy, r, d in ((-.30, -.10, .055, 13), (-.20, -.02, .034, 10), (.10, -.12, .042, 12), (.02, -.04, .024, 9), (.32, -.09, .030, 10)):
        M2._rouage(R, lai if d % 2 else or_, (x + dx, y + dy, h + .007), r, d, .011, (PI / 2, 0, g.random()))
    O._tour(R, or_, [(.001, 0), (.075, 0), (.08, .012), (.07, .02), (.001, .022)], 30, (x + .18, y + .03, h))
    M2._rouage(R, lai, (x + .18, y + .03, h + .034), .05, 15, .010, (PI / 2, 0, 0))
    # le pot à outils
    O._tour(R, M.uni('pot', (.035, .085, .090), .25, 0, 0, 9, Coat_Weight=.6), [(.034, 0), (.045, .03), (.040, .09), (.046, .10)], 26, (x - .36, y + .08, h), fond=False)
    for i in range(6):
        a = TAU * i / 6
        p = Vector((x - .36 + math.cos(a) * .022, y + .08 + math.sin(a) * .022, h + .02))
        q = p + Vector((math.cos(a) * .04, math.sin(a) * .04, g.uniform(.16, .22)))
        O._tube(R, M.bois('miel', 'z') if i % 2 else or_, [p, q], [.005, .006, .008], 6, 6, 'outil')
    # loupe sur bras
    O._tour(R, or_, [(.05, 0), (.052, .01), (.02, .022), (.008, .03)], 24, (x + .36, y + .10, h))
    O._tube(R, lai, [(x + .36, y + .10, h + .02), (x + .38, y + .11, h + .20), (x + .26, y + .03, h + .24)], .007, 20, 8, 'bras')
    O._anneau(R, or_, .055, .012, .010, (x + .215, y + .0, h + .20), (1.1, .3, 0), 28)
    O._tour(R, M.verre('loupe', (.86, .95, 1.)), [(.001, -.006), (.05, 0), (.001, .006)], 28, (x + .215, y, h + .20), rot=(1.1, .3, 0)).visible_shadow = False


def construire(o):
    g = random.Random(17)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    nuit_dehors()
    racines = [
        ([(-2.64, -1.45, 2.38), (-1.88, -1.66, 1.93), (-1.70, -1.70, 1.07), (-1.80, -1.72, 0.20), (-1.40, -1.78, -0.34), (-0.72, -1.72, -0.74)], [.30, .24, .20, .22, .24, .30]),
        ([(2.72, -1.45, 2.13), (2.00, -1.62, 1.80), (1.70, -1.68, 1.11), (1.78, -1.72, 0.37), (2.00, -1.70, -0.20), (1.84, -1.66, -0.74)], [.26, .22, .19, .20, .26, .32]),
        ([(-2.08, -1.50, 2.25), (-1.12, -1.66, 1.89), (-0.16, -1.72, 1.94), (0.88, -1.66, 1.85), (1.84, -1.55, 2.15), (2.56, -1.45, 2.05)], [.20, .17, .15, .15, .18, .24]),
        ([(-2.32, -1.50, -0.12), (-1.28, -1.68, -0.30), (-0.24, -1.72, -0.25), (0.80, -1.70, -0.32), (1.60, -1.66, -0.23), (2.56, -1.50, -0.45)], [.20, .16, .145, .15, .17, .22]),
        ([(0.32, -1.62, 2.54), (0.60, -1.74, 2.05), (1.20, -1.78, 1.82), (1.64, -1.82, 1.41), (1.96, -1.72, 0.82), (2.64, -1.55, 0.49)], [.16, .12, .10, .09, .10, .13]),
    ]
    foug = [((-1.24, -1.70, 1.80), (.5, -.35, -.10), .50), ((-1.28, -1.68, 1.84), (-.25, -.5, -.25), .46), ((-1.20, -1.70, 1.85), (.9, -.3, .25), .42),
            ((1.62, -1.80, -0.10), (.2, -.5, .7), .44), ((1.60, -1.80, -0.11), (-.6, -.45, .45), .40), ((1.66, -1.78, -0.08), (.8, -.3, .4), .46),
            ((-1.76, -1.85, -0.04), (-.6, -.4, .55), .42), ((-1.72, -1.85, -0.04), (.25, -.5, .8), .36)]
    C = boite_arbre(3, racines, int(o.get('mousse', 210000)), foug)
    R = O._racine('logis')
    coque(C, m_ecorce('coque', .0))
    plancher(R, C, g)
    FOND = .78
    # le mur de velours, tendu entre deux montants
    br = os.path.join(IMAGES, 'brocart.png')
    mur = m_image('tenture', br, .9, (1., .55, .50), .36) if os.path.exists(br) else M.velours('rouge')
    nu, nv = 100, 20
    P, uv = [], []
    for j in range(nv):
        for i in range(nu):
            u, v = i / (nu - 1), j / (nv - 1)
            x, z = -1.6 + 3.2 * u, .34 + 1.5 * v
            P.append((x, FOND + .006 * math.sin(x * 23 + math.sin(z * 2)) + .004 * math.sin(x * 51), z))
            uv.append((x / .62, z / .62))
    Q = [(j * nu + i, j * nu + i + 1, (j + 1) * nu + i + 1, (j + 1) * nu + i) for j in range(nv - 1) for i in range(nu - 1)]
    maillage('tenture', P, Q, mur, uv=uv)
    lam = M.bois('noyer', 'z')
    x = -1.6
    while x < 1.6:                                                  # le lambris
        O._boite(R, lam, (.118, .03, .36), (x, FOND + .002, .17), .008)
        x += .124
    O._boite(R, M.bois('acajou', 'x'), (3.2, .055, .035), (0, FOND - .01, .365), .008)
    O._boite(R, M.bois('acajou', 'x'), (3.2, .045, .05), (0, FOND - .01, .03), .008)
    for x, t in ((-1.30, .05), (1.50, -.04)):                       # montants et poutres
        O._tube(R, M.bois('noyer', 'z'), [(x, FOND - .04, 0), (x + t, FOND - .05, .9), (x, FOND - .04, 1.75)], [.07, .060, .07], 20, 12, 'montant')
    for y in (.45, -.35):
        O._tube(R, M.bois('noyer', 'x'), [(-1.6, y, 1.50), (-.5, y, 1.605), (.55, y, 1.61), (1.6, y, 1.51)], [.065, .055, .065], 30, 12, 'poutre')

    porte(R, 1.07, FOND, .43)
    # paillasson et tapis
    O._boite(R, M.uni('paillasson', (.30, .19, .08), .95, 0, .8, 200), (.54, .28, .018), (1.02, .50, .010), .006)
    tp = os.path.join(IMAGES, 'tapis-rond.png')
    if os.path.exists(tp):
        n = 72
        P, uv = [], []
        for k in (.001, .5, 1.):
            for i in range(n):
                a = TAU * i / n
                P.append((-.06 + .74 * k * math.cos(a), -.22 + .50 * k * math.sin(a), .012 + .002 * k * math.sin(a * 9)))
                uv.append((.5 + .498 * k * math.cos(a), .5 + .498 * k * math.sin(a)))
        Q = [(j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n) for j in range(2) for i in range(n)]
        maillage('tapis', P, Q, m_image('tapis', tp, .95, (1, .86, .74), .50, tissu=False), uv=uv, lisse=False)

    # ---- les pendules
    F = []
    W = FOND - .006
    F.append(dict(pendule(R, -.12, 1.08, .178, 'baroque', W, g, .44), id='grande'))
    F.append(dict(pendule(R, .375, 1.03, .082, 'bois', W, g), id='sienne'))
    F.append(dict(pendule(R, -.58, .83, .115, 'coucou', W, g, .24), id='coucou'))
    for x, z, r, s, b in ((-.90, 1.36, .074, 'laiton', .20), (-.33, 1.46, .078, 'baroque', .22), (.05, 1.49, .058, 'laiton', 0), (.28, 1.33, .102, 'baroque', .26), (.62, 1.42, .078, 'bois', .20),
                          (.90, 1.36, .060, 'oeuf', 0), (1.20, 1.30, .056, 'laiton', .15), (-.62, 1.24, .075, 'oeuf', 0), (.14, .62, .050, 'laiton', 0), (-.66, 1.50, .050, 'bois', 0),
                          (.56, .66, .050, 'bois', 0), (.48, 1.24, .046, 'laiton', .12), (-.40, 1.27, .050, 'laiton', .12), (.05, 1.335, .040, 'bois', 0), (.84, 1.20, .044, 'laiton', 0), (-.86, 1.14, .050, 'laiton', .12), (1.34, 1.14, .042, 'bois', 0)):
        F.append(pendule(R, x, z, r, s, W, g, b, g.uniform(-.05, .05)))
    O._boite(R, M.bois('noyer', 'x'), (.28, .13, .022), (.375, W - .065, .895), .005)      # la tablette de la sienne
    # une fleur séchée devant la sienne
    for k, (dx, l) in enumerate(((.085, .13), (.10, .10), (.07, .09))):
        O._tube(R, M.uni('tige', (.16, .15, .05), .8), [(.375 + dx, W - .08, .910), (.375 + dx + .02, W - .085, .915 + l * .6), (.375 + dx + .03 * (k - .5), W - .09, .915 + l)], .002, 10, 5, 'tige')
        O._sphere(R, M.uni('fleur_seche', (.60, .30, .22), .9, 0, .5), .013, (.375 + dx + .03 * (k - .5), W - .09, .915 + l + .006), 10, 7)
    O._tour(R, M.uni('fiole', (.10, .18, .16), .15, 0, 0, 9, Coat_Weight=.7), [(.014, 0), (.02, .012), (.016, .03), (.008, .042), (.011, .046)], 18, (.455, W - .082, .906), fond=False)

    # ---- le coin du fauteuil
    b = MB.bergere(103, (.16, .050, .010))
    b.parent = R
    b.location, b.rotation_euler, b.scale = (-1.10, -.46, 0), (0, 0, math.radians(40)), (.72,) * 3
    # un plaid jeté sur l'accoudoir
    def plaid(u, v):
        s = u * 1.0 - .5
        y = -.40 + v * .36
        x = .31 + .17 * math.sin(s * PI)
        z = .57 - .36 * abs(s) ** 1.4 - .03 * abs(s) + .008 * math.sin(v * 17 + u * 3)
        return (x + .008 * math.sin(v * 21), y + .012 * math.sin(u * 9), z + .012)
    plm = M.uni('plaid', (.055, .10, .13), .95, 0, .6, 160, Sheen_Weight=.6)
    pl = MB._grille(b, plm, plaid, 40, 30, 'plaid', 80)
    suspension(R, -.84, -.52, 1.33, 1.63, 46.)

    # ---- l'établi, derrière, et l'étagère
    etabli(R, -1.05, .52, g, .62, .56)
    etagere(R, -1.24, -.93, 1.03, W)
    bl = O.livres(21, 3)
    bl.parent, bl.location, bl.scale = R, (-1.12, W - .10, 1.03), (.50,) * 3
    dessous_verre(R, -.86, .62, .56, g)
    etagere(R, 1.26, 1.60, 1.12, W, .22) if False else None

    # ---- la table du thé
    TX, TY = .70, -.50
    zt = table_the(R, TX, TY, .31)
    s1 = tabouret(R, .18, -.43, .36, M.uni('coussin_lui', (.050, .075, .035), .9, 0, .4, 90, Sheen_Weight=.5))
    s2 = tabouret(R, 1.17, -.45, .36, M.uni('coussin_invite', (.40, .075, .040), .9, 0, .4, 90, Sheen_Weight=.5), True)
    bg = O.bougie(5, .13, 5., True)
    bg.parent, bg.location, bg.scale = R, (TX - .245, TY - .13, zt), (.80,) * 3
    bpy.context.view_layer.update()
    fl = [[round(float(v), 4) for v in e.matrix_world.translation] + [round(e.get('taille', .05) * .80, 4)] for e in bg.children_recursive if e.name.startswith('flamme')]
    for e in bg.children_recursive:
        if e.type == 'LIGHT':
            e.data.energy, e.lightgroup, e.visible_camera = 11., 'bougies', False

    champignons(R, -1.50, -1.66, -.16, g, 4, 1.25)
    champignons(R, 1.34, -1.62, -.20, g, 3, .9)
    baies(R, -1.62, -1.72, .02, g, 16, 1)
    # ce qu'il n'a pas encore réparé : un grand rouage, un petit sablier
    M2._rouage(R, m_or(), (-.40, -.74, .085), .085, 22, .016, (.28, 0, .1))
    O._tour(R, m_or(), [(.001, 0), (.040, 0), (.044, .010), (.036, .016), (.001, .016)], 28, (.50, -.90, .0))
    O._tour(R, m_or(), [(.001, 0), (.036, 0), (.044, .006), (.040, .016), (.001, .018)], 28, (.50, -.90, .124))
    O._tour(R, M.verre('sablier'), [(.030, .016), (.033, .035), (.022, .058), (.005, .070), (.022, .082), (.033, .105), (.030, .124)], 28, (.50, -.90, 0), fond=False).visible_shadow = False
    O._tour(R, M.emissif('sable_s', (1., .55, .10), .25, base=(.7, .42, .09)), [(.001, .018), (.030, .018), (.022, .034), (.001, .046)], 20, (.50, -.90, 0))
    for k in range(3):
        O._tube(R, m_or(), [(.50 + .038 * math.cos(k * 2.1), -.90 + .038 * math.sin(k * 2.1), .012), (.50 + .038 * math.cos(k * 2.1), -.90 + .038 * math.sin(k * 2.1), .128)], .0035, 2, 6, 'colonne')
    # ---- par terre : livres, rouages tombés, une pantoufle
    lv = O.livres(33, 4)
    lv.parent, lv.location, lv.rotation_euler, lv.scale = R, (-.60, -.78, .0), (0, 0, .35), (.52,) * 3
    for x, y, r, d in ((-.38, -.80, .032, 10), (-.33, -.72, .020, 8), (.52, -.80, .026, 9)):
        M2._rouage(R, M.metal('laiton'), (x, y, .016), r, d, .009, (PI / 2, 0, g.random()))
    # lumière d'ambiance : le rebond d'un feu qu'on ne voit pas, très doux, depuis l'avant droit
    aire('foyer', (1.45, -.9, .7), (0, .3, .6), .5, 7., (1., .42, .14), 'lampe')

    for p in F:                                                            # le bois du coucou avance sur son cadran, joué en direct
        if p.get('id') == 'coucou':
            p['c'][1] = round(p['c'][1] - .017, 4)
    fiche = dict(pendules=F, flammes=fl, table=dict(p=[TX, TY, round(zt, 4)], r=.31), tabourets=[[.18, -.43, round(s1, 4)], [1.17, -.45, round(s2, 4)]],
                 porte=[1.07, FOND, .50, .43], lampe=[-.84, -.52, 1.34], bougie=fl[0][:3], fauteuil=[-1.10, -.46, 40.],
                 bornes=[[-1.4, -1.25, 0.], [1.4, .75, 1.55]], fond=FOND)
    return fiche


if __name__ == '__main__':
    o = dict((a[2:].split('=') + ['1'])[:2] for a in sys.argv[1:] if a.startswith('--'))
    f = construire(o)
    print('objets', len(bpy.data.objects), 'faces', sum(len(m.polygons) for m in bpy.data.meshes))
    cuire(f, o['sortie'], o)
