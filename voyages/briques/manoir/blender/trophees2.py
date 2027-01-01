"""Les trophées du salon du feu, un par un, et leur rendu.

  <venv>/bin/python trophees2.py --argile [ids] --sortie=dossier            (forme seule, sans Blender)
  M/blender/bl.sh trophees2.py ids --sortie=dossier --px=480 --spp=24       planche : empaillé + 6 instants du rêve
        --vues=empaille            une seule image (mise au point)
        --mur                      sur un mur sombre, feu à gauche
        --craque                   six instants de la demi-seconde (en vrai)
"""
import math
import os
import sys
import time

ICI = os.path.dirname(os.path.abspath(__file__))
if ICI not in sys.path:
    sys.path.insert(0, ICI)

import numpy as np

import cochon_dinde_forme as C
import cochon_dinde_pieces as K
import trophees as T
from cochon_dinde_forme import A, F, cone, ell, lis, ote, rotx, roty, rotz, uni, unit
from trophees import (Oeil, Piece, Poils, Trophee, autour, boite, bouchons, bruit, clin, courbe, ecusson, ellipsoide,
                      grille, gs, joindre, miroir, pelage, R3, sculpter, teinte, tube, unie)

TAU = math.tau
LAITON, LAITON2 = ('laiton', .3), ('laiton', .16)


# ---------------------------------------------------------------- morceaux communs

def oreille(racine, axe, face, L, W, col_dos, col_in, s, ctrl='oreille_g', creux=.35, pointe=.75, plie=0.,
            n_poils=1500, lon=.012, w=1., graine=5, gain=1.):
    """Une oreille en cornet : la face, le dos, son poil ; elle pivote autour de sa racine."""
    r = A(*racine)
    a = unit(A(*axe))
    f = A(*face)
    f = unit(f - a * (f @ a))
    b = np.cross(a, f)

    def surf(cote):
        def fonc(U, V):
            u = U * 2 - 1
            lg = W / 2 * (lis(-.35, .42, V) * np.maximum(1 - V ** 2.2, 0) ** pointe + .06 * (1 - V))
            p = r + a * (V * L)[..., None] + b * (u * lg)[..., None]
            p = p + f * (creux * W * (u * u - .4) * (1 - .5 * V) + cote * .0045 * (1 - u ** 4) * (1 - .6 * V) - plie * L * V ** 3)[..., None]
            return p
        return grille(17, 25, fonc)
    local = None
    axe_rot = f

    def local(V, c, s=s):
        ang = c[ctrl] * s * gain
        return autour(V, R3(axe_rot, ang), r) if ang else V
    Pf, Qf = surf(1)
    Pd, Qd = surf(-1)
    if np.mean((C.normales(Pf, Qf) * f).sum(1)) < 0:
        Qf = Qf[:, ::-1]
    if np.mean((C.normales(Pd, Qd) * f).sum(1)) > 0:
        Qd = Qd[:, ::-1]
    bord = np.tile(np.abs(np.linspace(-1, 1, 17)), 25)
    coli = unie(Pf, col_in)
    coli = teinte(coli, lis(.55, .95, bord), col_dos)
    cold = unie(Pd, col_dos)
    nom = 'oreille%+d' % s
    out = [Piece(nom + 'f', Pf, Qf, ('peau', .55, .3), col=coli, w=w, local=local),
           Piece(nom + 'd', Pd, Qd, ('peau', .6, .3), col=cold, w=w, local=local)]
    peigne = lambda P, N: unit(np.broadcast_to(a, P.shape).copy())
    if n_poils:
        out.append(pelage(Pd, Qd, cold, n_poils, lambda P: lon, peigne, leve=14, touffe=.4, retombe=0, local=local, w=w, graine=graine, nom=nom + 'pd'))
        out.append(pelage(Pf, Qf, coli, n_poils // 2, lambda P: lon * .9, peigne, leve=30, touffe=.5, retombe=0, local=local, w=w,
                          dens=lambda P, N: lis(.35, .9, np.abs((P - r) @ b) / (W / 2 + 1e-6)) + .03, graine=graine + 1, nom=nom + 'pf', rayon=.0003))
    return out


def moustaches(nom, bases, sens, L, n, r=.00045, col=(.8, .74, .65), w=1., graine=2, courbe_=.4):
    g = np.random.default_rng(graine)
    t = np.linspace(0, 1, 9, dtype=F)[:, None]
    P = []
    for s in (1, -1):
        for i in range(n):
            b = A(*bases) * A(s, 1, 1) + g.normal(0, .007, 3).astype(F)
            d = unit(A(*sens) * A(s, 1, 1) + g.normal(0, .25, 3).astype(F))
            l = L * g.uniform(.6, 1.1)
            P.append(b + d * (t * l) + A(0, 0, -courbe_ * l) * t ** 2)
    P = np.array(P, F)
    return Poils(nom, P, r * (1 - .8 * t[:, 0])[None] * np.ones((len(P), 1), F), np.tile(A(*col), (len(P), 1)), np.full(len(P), w, F), rug=.2)


def noeud_col(c, sens=1):
    """Pli commun : pelage qui se perd sous le bois."""
    return lis(c[1] - .02, c[1] + .02, -sens)


# ---------------------------------------------------------------- 1. le cerf-lustre

def cerf():
    Tr = Trophee('cerf', pivot=(0, -.06, .0), duree=5.)
    Tr.add(ecusson('blason', .44, .56, (0, 0, -.07), 'acajou'))
    H = A(0, -.255, .135)
    RT = rotx(math.radians(-6))

    def loc(P):
        return (P - H) @ RT

    def mon(q):
        return (np.asarray(q, F) @ RT.T + H).astype(F)

    def champ(P):
        Q = loc(P)
        d = ell(Q, (0, .0, .008), (.082, .092, .082))
        d = uni(d, ell(Q, (.040, -.035, -.022), (.052, .065, .052)), .035)
        d = uni(d, cone(Q * A(1, 1, 1.06), (0, -.05, -.008), (0, -.175, -.030), .060, .036), .032)
        d = uni(d, ell(Q, (.018, -.178, -.022), (.030, .030, .028)), .018)
        d = uni(d, ell(Q, (.046, -.052, .050), (.034, .030, .016), rotz(-.4)), .022)
        d = uni(d, ell(Q, (.032, .012, .078), (.022, .026, .018)), .02)
        d = ote(d, np.linalg.norm(Q - A(.056, -.066, .020), axis=1) - .0262, .010)
        d = ote(d, ell(Q, (.022, -.205, -.014), (.008, .020, .011), rotz(-.5)), .006)
        # le cou, épais, sort du bois
        n = cone(P, (0, .010, -.120), (0, -.140, .010), .140, .082)
        n = uni(n, cone(P, (0, -.140, .010), tuple(mon((0, .025, -.015))), .082, .068), .04)
        n = uni(n, ell(P, (0, -.075, -.115), (.095, .085, .10)), .06)
        d = uni(d, n, .045)
        return np.maximum(d, P[:, 1] + .030)
    P, Q = sculpter(miroir(champ), (.0, -.50, -.28), (.17, -.02, .25), .0042) if False else sculpter(miroir(champ), (-.18, -.50, -.28), (.18, -.02, .25), .0043)
    q = loc(P)
    col = unie(P, (.30, .125, .042))
    col = teinte(col, lis(.35, .75, bruit(P, 9, 1)) * .6, (.20, .075, .028))
    col = teinte(col, gs(P, (0, -.16, -.10), (.075, .12, .13)) * 1.4, (.78, .64, .45))            # le plastron
    col = teinte(col, gs(q, (0, -.14, -.062), (.062, .075, .040)) * 1.5, (.80, .68, .50))         # menton, lèvre
    col = teinte(col, gs(q, (.056, -.066, .022), (.032, .04, .030)) * .9, (.66, .47, .28))        # tour de l'œil
    col = teinte(col, gs(q, (0, -.09, .05), (.022, .08, .05)) * .9, (.13, .055, .025))            # chanfrein
    col = teinte(col, gs(q, (0, -.175, -.025), (.045, .030, .040), False), (.16, .085, .055))
    w = lis(.07, .22, -P[:, 1])
    Tr.add(Piece('tete', P, Q, ('peau', .55, .45), col=col, w=w))
    face = lambda p: lis(-.20, -.30, p[:, 1])
    poitrail = lambda p: gs(p, (0, -.15, -.09), (.09, .10, .10))
    nez_ = mon((0, -.205, -.022))

    def lon(p):
        return (.024 - .017 * face(p)) + .030 * poitrail(p)

    def dens(p, n):
        return np.where(np.linalg.norm(p - nez_, axis=1) < .038, 0, 1) * (1 - .9 * (p[:, 1] > -.034))
    Tr.add(pelage(P, Q, col, 30000, lon, T.peigne_depuis(tuple(nez_), .9, .25), leve=17, touffe=.6, retombe=.22, w=w, dens=dens, rayon=.0005))
    # la truffe
    Pn, Qn = ellipsoide(mon((0, -.196, -.012)), (.028, .019, .020), rotx(math.radians(-14)) @ RT, 30, 20)
    Pn = Pn.copy()
    for s in (1, -1):
        d = np.linalg.norm(loc(Pn) - A(s * .017, -.213, -.012), axis=1)
        Pn += A(0, .011, 0) * np.exp(-(d / .0075) ** 2)[:, None]
    Tr.add(Piece('truffe', Pn, Qn, ('peau', .22, .6, .5), col=unie(Pn, (.030, .014, .012))))
    # la bouche pincée et la mâchoire
    charn = tuple(mon((0, -.05, -.05)))
    jaw = lambda V, c: autour(V, R3((1, 0, 0), 26 * c['bouche']), charn) if c['bouche'] else V

    def machoire(Pm):
        Z = loc(Pm)
        d = cone(Z * A(1, 1, 1.35), (0, -.055, -.080), (0, -.160, -.084), .038, .022)
        return uni(d, ell(Z, (0, -.05, -.056), (.045, .04, .022)), .02)
    Pm, Qm = sculpter(machoire, (-.07, -.48, .03), (.07, -.25, .14), .0045)
    cm = teinte(unie(Pm, (.62, .47, .30)), lis(-.058, -.050, loc(Pm)[:, 2]), (.10, .030, .026))
    Tr.add(Piece('machoire', Pm, Qm, ('peau', .5, .4), col=cm, local=jaw))
    Tr.add(pelage(Pm, Qm, cm, 1800, lambda p: .008, T.peigne_depuis(tuple(nez_), .6, .3), leve=20, touffe=.4, local=jaw, graine=7, nom='pm',
                  dens=lambda p, n: (loc(p)[:, 2] < -.062) * 1.))
    levres = []
    for s in (1, -1):
        pts = [mon(p) for p in ((0, -.188, -.056), (s * .022, -.172, -.060), (s * .040, -.135, -.060), (s * .048, -.095, -.052), (s * .052, -.075, -.060))]
        levres.append(tube(pts, [.0028, .0036, .0034, .0028, .001], 22, 6))
    Tr.add(Piece('levres', *joindre(levres), ('peau', .35, .3), col=(.07, .028, .022)))
    for s in (1, -1):
        Tr.add(Oeil(s, mon((s * .0555, -.0655, .020)), .0232, 38, 2, iris=.66, peau=(.36, .17, .07), cils=.8,
                    couleurs=((.045, .016, .005), (.30, .13, .030))).pieces())
        Tr.add(oreille(mon((s * .066, .008, .052)), (s * .90, .06, .38), (s * .10, -1, .15), .135, .078, (.30, .125, .045), (.62, .36, .28),
                       s, 'oreille_g' if s < 0 else 'oreille_d', graine=11 + s, gain=-1))
    # ---- les bois : un lustre
    bois, coupes, cire, flammes, cristal, fils = [], [], [], [], [], []
    bougies = []
    g = np.random.default_rng(8)
    for s in (1, -1):
        m = lambda p: A(*p) * A(s, 1, 1) + H
        base = m((.030, .012, .078))
        perche = [base, m((.065, .030, .150)), m((.155, .040, .175)), m((.250, .015, .190)), m((.320, -.010, .245))]
        bois.append(bouchons(*tube(perche, [.021, .018, .016, .013, .010], 60, 14, torsade=2., cretes=5, prof=.10), 14))
        bois.append(ellipsoide(base, (.027, .027, .018), nu=18, nv=10))
        andouillers = [
            [perche[1], m((.052, -.040, .190)), m((.065, -.105, .188)), m((.070, -.125, .222))],
            [perche[2], m((.150, .045, .235)), m((.128, .040, .275)), m((.130, .040, .305))],
            [perche[2], m((.185, -.040, .178)), m((.205, -.090, .185)), m((.215, -.100, .222))],
            [perche[3], m((.262, .030, .235)), m((.245, .035, .270))],
        ]
        bouts = [perche[-1]] + [a[-1] for a in andouillers]
        for a in andouillers:
            bois.append(bouchons(*tube(a, [.014, .011, .0085, .0075], 30, 10, torsade=1.5, cretes=4, prof=.08), 10))
        for j, b in enumerate(bouts):
            h = float(g.uniform(.042, .070))
            coupes.append(_tournage(b, [(.004, -.006), (.012, .0), (.023, .006), (.025, .012), (.020, .010), (.004, .008)]))
            pied = b + A(0, 0, .009)
            cire.append(_tournage(pied, [(.0115, 0), (.0110, h * .7), (.0113, h * .97), (.009, h), (.002, h - .006)], module=g.uniform(0, 6)))
            for k in range(4):                                     # les coulures
                a = g.uniform(0, TAU)
                d = A(math.cos(a), math.sin(a), 0)
                zb = g.uniform(-.028, h * .55)
                cire.append(bouchons(*tube([pied + d * .010 + A(0, 0, h - .004), pied + d * .0125 + A(0, 0, (h + zb) / 2), pied + d * .0125 + A(0, 0, zb)],
                                           [.0022, .0024, .0042], 12, 6), 6))
            bougies.append((pied + A(0, 0, h), len(bougies)))
        for k, (a_, t_) in enumerate(((perche[1], .045), (perche[2], .075), (perche[3], .055), (andouillers[0][2], .040), (andouillers[2][2], .050), (perche[4], .065))):
            bas = a_ + A(0, -.004, -t_)
            fils.append(tube([a_, bas], [.0009, .0009], 2, 5))
            for q in range(int(t_ / .012)):
                cristal.append(ellipsoide(a_ + A(0, -.004, -.012 * (q + .6)), (.0036,) * 3, nu=7, nv=5))
            cristal.append(_goutte(bas + A(0, 0, -.022), .010, .030))
        # guirlande entre les bois et le front
    chaine = [H + A(x, -.035, .175 - .055 * (1 - (x / .09) ** 2)) for x in np.linspace(-.09, .09, 19)]
    cristal += [ellipsoide(p, (.0042,) * 3, nu=8, nv=6) for p in chaine]
    cristal.append(_goutte(chaine[9] + A(0, 0, -.028), .012, .036))
    Tr.add(Piece('bois', *joindre(bois), ('corne', .42), col=(.20, .095, .038)))
    Tr.add(Piece('coupes', *joindre(coupes), LAITON))
    Tr.add(Piece('cire', *joindre(cire), ('cire',), col=(.86, .70, .44)))
    Tr.add(Piece('fils', *joindre(fils), LAITON))
    Tr.add(Piece('cristal', *joindre(cristal), ('verre',), ombre=False))
    for pos, i in bougies:
        Tr.add(_flamme(pos, i))
        Tr.lampes.append((tuple(pos + A(0, -.014, .022)), .16, (1.0, .55, .22), 1., 'f%d' % i))
        Tr.add(_fumee('fil%d' % i, pos + A(0, 0, .004), .085, .0030, 'v%d' % i, i))

    def etat(t, reve):
        if not reve:
            return dict(lacet=-9, tangage=-3, paup_g=.18, paup_d=.52, paup_bas=.2, regard_x=6, regard_z=4, t=t)
        c = dict(paup_g=.52, paup_d=.52, sourcil=.0, lacet=-6, tangage=-7, regard_x=-8, regard_z=-6)
        L = lambda *p: courbe(t, p)
        c['regard_x'] += L((0, 0), (.35, -14), (1.0, -14), (1.3, 10), (3.2, 12), (3.6, 0))
        grand = L((.5, 0), (.9, 1), (1.2, 1), (1.4, 0))                  # il prend son souffle
        c['tangage'] += -9 * grand + L((1.2, 0), (1.45, 12), (2.3, 8), (2.7, 0), (3.7, 0), (4.1, -7), (4.7, -5), (5, 0))
        c['lacet'] += L((0, 0), (1.2, -14), (1.4, -16), (2.3, 22), (2.9, 0))  # il balaie les mèches
        souffle = L((1.3, 0), (1.45, 1), (2.3, 1), (2.45, 0))
        c['bouche'] = .34 * souffle + .10 * grand
        c['paup_g'] = c['paup_d'] = c['paup_g'] - .34 * grand + .42 * souffle + L((3.6, 0), (3.9, .38), (4.7, .38), (4.9, 0))
        c['paup_bas'] = .12 + .45 * L((3.6, 0), (4.0, 1), (4.6, 1), (4.95, 0))
        c['oreille_g'] = c['oreille_d'] = L((.4, 0), (.9, -10), (1.5, 20), (2.4, 16), (3.0, -4), (3.5, 0))
        for i in range(10):
            ordre = [4, 2, 3, 1, 0, 5, 7, 6, 8, 9][i]
            eteint = 1.50 + .075 * ordre
            rallume = 3.05 + .085 * ordre
            v = 1 - courbe(t, [(eteint - .06, 0), (eteint, 1)]) + courbe(t, [(rallume, 0), (rallume + .12, 1)])
            v = min(1., v) * (1 + .5 * courbe(t, [(rallume + .05, 0), (rallume + .14, 1), (rallume + .3, 0)]))
            c['f%d' % i] = v * (1 + .10 * math.sin(t * 31 + i * 2))
            c['v%d' % i] = courbe(t, [(eteint, 0), (eteint + .18, 1), (rallume - .25, 1), (rallume, 0)])
        return c
    Tr.etat = etat
    return Tr


def _tournage(p, profil, seg=14, module=None):
    r, z = np.array(profil, F).T

    def f(U, V):
        i = np.arange(len(r))
        rr = r[:, None] * np.ones(U.shape, F)
        if module is not None:
            rr = rr * (1 + .06 * np.sin(U * TAU * 3 + module) * np.sin(i[:, None] * 1.7))
        a = U * TAU
        return np.stack([rr * np.cos(a), rr * np.sin(a), np.broadcast_to(z[:, None], U.shape)], -1) + p
    return grille(seg, len(r), f, True)


def _goutte(c, r, h):
    """Pendeloque taillée."""
    return _tournage(A(*c), [(.0001, -h / 2), (r * .75, -h * .28), (r, -h * .10), (r * .55, h * .18), (r * .18, h * .42), (.0001, h / 2)], 8)


def _flamme(pos, i):
    p = A(*pos)
    ps = p + A(0, 0, .001)
    out = []
    for nom, r, h, col, force in (('fl', .0078, .040, (1.0, .36, .06), 5.), ('fc', .0040, .019, (1.0, .82, .50), 14.)):
        P, Q = _tournage(ps, [(.0006, 0), (r * .8, h * .10), (r, h * .26), (r * .68, h * .50), (r * .30, h * .76), (.0002, h)], 10)

        def local(V, c, i=i):
            k = c.get('f%d' % i, 1.)
            q = (V - ps) * A(min(1, k), min(1, k), k)
            q[:, 0] += .006 * math.sin(c['t'] * 13 + i) * (q[:, 2] / .04) ** 2
            return (q + ps).astype(F)
        out.append(Piece('%s%d' % (nom, i), P, Q, ('lueur', force), col=col, local=local, ombre=False))
    meche = tube([p + A(0, 0, -.004), p + A(0, .001, .008)], [.0009, .0007], 3, 5)
    out.append(Piece('meche%d' % i, *meche, ('uni', (.004, .003, .002), .8)))
    return out


def _fumee(nom, pos, h, r, ctrl, graine, boucles=2.2, col=(.55, .56, .62), monte=True):
    """Un filet de fumée qui monte ; `ctrl` (0..1) le fait paraître."""
    p = A(*pos)
    u = np.linspace(0, 1, 40)
    base = [p + A(.014 * math.sin(x * boucles * TAU + graine) * x, .008 * math.cos(x * boucles * 5 + graine) * x, h * x) for x in u]
    P, Q = tube(base, [r * .35, r, r * 1.5, r * .9, r * .15], 40, 8)

    def local(V, c):
        k = c.get(ctrl, 0.)
        if k < .02:
            return np.broadcast_to(p, V.shape).astype(F) * 1.
        z = (V[:, 2] - p[2]) / h
        q = V.copy()
        q[:, 0] += .010 * np.sin(z * 9 - c['t'] * 7 + graine) * z
        q = p + (q - p) * A(1, 1, .35 + .65 * k)
        vis = lis(.0, .25, k - z * .6)[:, None]
        axe = p + (q - p) * A(0, 0, 1)
        return (axe + (q - axe) * vis).astype(F)
    return Piece(nom, P, Q, ('fumee',), col=col, local=local, ombre=False)


# ---------------------------------------------------------------- 2. la licorne enrhumée

def licorne():
    Tr = Trophee('licorne', pivot=(0, -.08, .02), duree=4.5)
    Tr.add(ecusson('goutte', .42, .54, (0, 0, -.08), 'noyer'))
    H = A(0, -.225, .165)
    RT = (rotz(math.radians(0)) @ rotx(math.radians(-4))).astype(F)

    def loc(P):
        return (P - H) @ RT

    def mon(q):
        return (np.asarray(q, F) @ RT.T + H).astype(F)

    def champ(P):
        Q = loc(P)
        d = ell(Q, (0, .005, .006), (.078, .082, .085))
        d = uni(d, ell(Q, (.035, -.030, -.040), (.052, .062, .062)), .04)
        d = uni(d, cone(Q, (0, -.035, -.012), (0, -.150, -.085), .058, .043), .035)
        d = uni(d, ell(Q, (.026, -.162, -.090), (.038, .038, .038)), .022)
        d = uni(d, ell(Q, (.046, -.050, .050), (.028, .030, .016), rotz(-.4)), .022)
        d = ote(d, np.linalg.norm(Q - A(.054, -.060, .020), axis=1) - .029, .008)
        d = ote(d, ell(Q, (.031, -.198, -.076), (.010, .022, .016), rotz(-.6) @ roty(.5)), .007)
        d = ote(d, np.maximum(np.abs(Q[:, 2] + .112 - .006 * np.cos(Q[:, 0] * 30)) - .0012, Q[:, 1] + .125), .004)
        n = cone(P, (0, .01, -.13), (0, -.115, .00), .118, .074)
        n = uni(n, cone(P, (0, -.115, .00), tuple(mon((0, .02, -.02))), .074, .064), .04)
        d = uni(d, n, .04)
        return np.maximum(d, P[:, 1] + .030)
    P, Q = sculpter(miroir(champ), (-.16, -.50, -.28), (.16, -.02, .29), .0042)
    q = loc(P)
    col = unie(P, (.84, .79, .72))
    rose = np.clip(gs(q, (0, -.185, -.088), (.085, .048, .055), False) * 1.7, 0, 1)
    col = teinte(col, rose, (.72, .22, .21))
    col = teinte(col, gs(q, (.054, -.066, .018), (.036, .036, .032)) * .8, (.70, .30, .30))
    nar = gs(q, (.031, -.196, -.076), (.014, .022, .018))
    col = teinte(col, nar, (.30, .035, .040))
    w = lis(.07, .20, -P[:, 1])
    Tr.add(Piece('tete', P, Q, ('peau', .5, .35), col=col, w=w))
    nez_ = mon((0, -.20, -.09))

    def lon(p):
        return .011 - .006 * lis(-.25, -.33, p[:, 1])

    def dens(p, n):
        z = loc(p)
        return np.clip(1 - 2.2 * gs(z, (0, -.19, -.086), (.065, .05, .05), False), 0, 1) * (p[:, 1] < -.034)
    Tr.add(pelage(P, Q, col, 19000, lon, T.peigne_depuis(tuple(nez_), .7, .3), leve=16, touffe=.4, retombe=.1, w=w, dens=dens, rayon=.0004, vari=.06))
    for s in (1, -1):
        Tr.add(Oeil(s, mon((s * .0535, -.0600, .020)), .0262, 38, 0, iris=.58, peau=(.76, .36, .37), cils=1.1, penche=4,
                    couleurs=((.05, .07, .22), (.28, .42, .80))).pieces())
        Tr.add(oreille(mon((s * .050, .030, .064)), (s * .38, .12, .92), (s * .15, -1, .05), .115, .055, (.82, .77, .70), (.74, .40, .40),
                       s, 'oreille_g' if s < 0 else 'oreille_d', plie=.06, graine=21 + s))
    # la corne : une vis nacrée
    corne = [mon((0, -.062, .068)), mon((0, -.092, .150)), mon((0, -.122, .235)), mon((0, -.150, .315))]
    Tr.add(Piece('corne', *tube(corne, [.021, .016, .0105, .0012], 150, 30, torsade=6.5, cretes=2, prof=.17), ('corne', .16), col=(.93, .80, .58)))
    # la crinière, bouclée
    g = np.random.default_rng(4)
    meches, cm = [], []
    crete = K.spline([mon((0, -.060, .078)), mon((0, -.005, .094)), mon((0, .050, .065)), A(0, -.095, .115), A(0, -.055, .075), A(0, -.040, -.01)], 60)
    for m in range(110):
        i = int(g.integers(0, 60))
        dev = i < 10                                                          # le toupet
        s = g.choice((-1, 1), p=(.68, .32))
        r0 = crete[i] + A(g.normal(0, .012), g.normal(0, .006), g.normal(0, .004))
        Ln = g.uniform(.07, .11) if dev else g.uniform(.13, .25)
        bout = r0 + (A(s * g.uniform(.02, .07), -g.uniform(.005, .03), -.045) if dev else A(s * g.uniform(.08, .14), g.uniform(-.06, .04), -Ln))
        mil = r0 * .5 + bout * .5 + A(s * g.uniform(.02, .06), 0, g.uniform(.01, .05))
        gu = K.spline([r0, mil, bout], 11)
        ph = g.uniform(0, TAU)
        for h in range(40):
            t = np.linspace(0, 1, 11, dtype=F)[:, None]
            rad = (.011 + .004 * g.random()) * np.sin(np.pi * np.clip(t * .85 + .08, 0, 1))
            a = t * TAU * 2.4 + ph
            onde = np.concatenate([np.cos(a), np.sin(a) * .7, np.sin(a * .9) * .6], 1) * rad
            ec = g.normal(0, .0048, 3).astype(F)
            meches.append(gu + onde + ec * (1 - .6 * t ** 2))
            cm.append(A(.93, .82, .62) * g.uniform(.86, 1.08))
    meches = np.array(meches, F)
    r = .00055 * (1 - .7 * np.linspace(0, 1, 11) ** 2)[None] * np.ones((len(meches), 1))
    wm = lis(.07, .20, -meches[:, 0, 1])
    Tr.add(Poils('criniere', meches, r, np.clip(np.array(cm), 0, 1), wm, rug=.3))
    # l'écharpe
    def raye(P, u, pas, c1=(.28, .012, .016), c2=(.72, .60, .40)):
        return np.where((np.floor(u / pas) % 2 == 0)[:, None], A(*c1), A(*c2)).astype(F)
    na, nb = 220, 40
    a = np.linspace(0, TAU, na, endpoint=False)
    parts = []
    for tour, (yc, zc, rx, rz_, dz) in enumerate(((-.112, -.022, .096, .084, .0), (-.135, .018, .080, .066, .006))):
        # l'anneau entoure un cou qui monte vers l'avant
        axe = unit(A(0, -.58, .81))
        e1 = A(1, 0, 0)
        e2 = unit(np.cross(axe, e1))
        cen = A(0, yc, zc)
        pts = cen + e1 * (np.cos(a) * rx)[:, None] + e2 * (np.sin(a) * rz_)[:, None] + axe * (dz * np.sin(a * 3 + tour))[:, None]

        def anneau(U, V, pts=pts, cen=cen, axe=axe):
            i = np.arange(na)
            p = pts[i]
            out = unit(p - cen)
            b = V * TAU
            cote = 1 + .05 * np.cos(U * TAU * 46)            # les côtes du tricot
            rr = .027 * cote * (1 + .10 * np.sin(b * 2 + U * 11))
            return p[None] + out[None] * (np.cos(b) * rr)[..., None] + axe * (np.sin(b) * rr * 1.18)[..., None]
        V = np.linspace(0, 1, nb, dtype=F)
        U = np.linspace(0, 1, na, endpoint=False, dtype=F)
        UU, VV = np.meshgrid(U, V)
        Pa = anneau(UU, VV).reshape(-1, 3).astype(F)
        parts.append((Pa, K.grille_quads(nb, na, True), raye(Pa, UU.ravel() + tour * .04, .085)))

    def tombe(V, c, k=1.):
        e = c.get('echarpe', 0.)
        if not e:
            return V
        M = R3((0, 1, 0), 17 * e * k) @ R3((1, 0, 0), 10 * e)
        return (autour(V, M, (0, -.13, .02)) + A(0, -.012 * e, -.085 * e * k)).astype(F)
    for i, (Pa, Qa, ca) in enumerate(parts):
        Tr.add(Piece('echarpe%d' % i, Pa, Qa, ('laine',), col=ca, w=.30 + .2 * i, local=lambda V, c, k=1. - .45 * i: tombe(V, c, k)))
    # le pan qui pend
    chemin = K.spline([A(.040, -.205, -.045), A(.088, -.222, -.095), A(.100, -.215, -.170), A(.104, -.200, -.255)], 70)
    larg = np.linspace(.052, .072, 70)

    def pan(cote):
        def f(U, V):
            u = U * 2 - 1
            p = chemin[None, :, :] if False else None
            p = chemin[(U * 69 + .5).astype(int)]
            l = np.interp(U, np.linspace(0, 1, 70), larg)
            x = (V * 2 - 1)
            off = A(1, 0, 0) * (x * l / 2)[..., None] + A(0, -1, 0) * (cote * .008 * np.maximum(1 - x * x, 0) ** .5 + .006 * np.sin(x * 3 + U * 9) + .0022 * np.cos(x * 22))[..., None]
            return p + off
        return grille(70, 20, f)
    Pp, Qp = joindre([pan(1), pan(-1)])
    u = np.tile(np.linspace(0, 1, 70), 40)
    local_pan = lambda V, c: tombe((V + A(0, 0, 0)).astype(F), c, 1.25)
    Tr.add(Piece('pan', Pp, Qp, ('laine',), col=raye(Pp, u, .135), w=.30, local=local_pan))
    fr = []
    for i in range(20):
        x = (i / 19 - .5) * .070
        b = chemin[-1] + A(x, -.004, .004)
        fr.append(bouchons(*tube([b, b + A(g.normal(0, .004), -.004, -.028), b + A(x * .15 + g.normal(0, .005), 0, -.056)], [.0028, .0032, .0022], 14, 6, torsade=2, cretes=2, prof=.25), 6))
    Tr.add(Piece('franges', *joindre(fr), ('laine',), col=(.74, .64, .44), w=.30, local=local_pan))
    # la goutte au nez
    gp = mon((-.031, -.198, -.094))

    def goutte(V, c):
        k = c.get('goutte', 1.)
        return (gp + (V - gp) * A(k, k, k * 1.25)).astype(F)
    Tr.add(Piece('goutte', *ellipsoide(gp, (.0075, .0075, .0085), nu=20, nv=14), ('verre',), local=goutte, ombre=False))

    def etat(t, reve):
        if not reve:
            return dict(lacet=13, tangage=-2, paup_g=.55, paup_d=.30, sourcil=.5, regard_x=-8, regard_z=-6, goutte=.75, t=t)
        L = lambda *p: courbe(t, p)
        c = dict(lacet=12, paup_g=.50, paup_d=.50, sourcil=.8, regard_x=-12, regard_z=-4)
        c['nez'] = 0
        renifle = L((.2, 0), (.35, 1), (.5, 0), (.65, 1), (.8, 0))
        c['goutte'] = .9 + .45 * L((0, 0), (.6, .3), (1.5, 1), (2.0, 1), (2.05, -2), (3.9, -2), (4.5, 0))
        c['goutte'] = max(0., c['goutte'] - .35 * renifle)
        monte = L((.9, 0), (1.4, .55), (1.55, .40), (1.95, 1), (2.05, 0))       # a… a… aaa…
        tchoum = L((1.97, 0), (2.08, 1), (2.35, .8), (2.8, 0))
        c['tangage'] = -14 * monte + 22 * tchoum
        c['lacet'] += -10 * monte - 6 * tchoum + L((2.9, 0), (3.1, 8), (3.3, -8), (3.5, 5), (3.8, 0))
        c['roulis'] = L((2.6, 0), (3.0, -7), (3.6, -5), (4.2, 0))
        c['bouche'] = .5 * monte + .25 * tchoum
        ferme = max(L((1.0, 0), (1.5, .35), (1.9, .5)) if t < 1.97 else 0, L((1.97, 0), (2.06, .55), (2.4, .55), (2.7, 0)))
        c['paup_g'] = c['paup_d'] = .50 - .30 * monte + ferme - .38 * L((2.5, 0), (2.75, 1), (3.4, 1), (3.8, 0))
        c['sourcil'] = .8 - .2 * tchoum
        c['regard_x'] += L((2.6, 0), (2.8, 24), (3.2, 24), (3.6, 0))
        c['regard_z'] += -18 * L((2.7, 0), (2.95, 1), (3.5, 1), (3.9, 0))
        c['echarpe'] = L((2.0, 0), (2.22, 1.15), (2.34, .92), (2.46, 1), (3.5, 1), (4.3, 0))
        c['oreille_g'] = L((.9, 0), (1.9, -14), (2.08, 40), (2.4, 30), (3.3, 12), (4.2, 0))
        c['oreille_d'] = L((.9, 0), (1.9, -10), (2.12, 34), (2.5, 22), (3.2, 2), (4.2, 0))
        return c
    Tr.etat = etat
    return Tr


CONSTRUCTEURS = {'cerf': cerf, 'licorne': licorne}


def construire(nom):
    if nom not in CONSTRUCTEURS:
        import trophees3  # noqa
    t0 = time.time()
    Tr = CONSTRUCTEURS[nom]()
    print(nom, 'sculpté', round(time.time() - t0, 1), 's ;', Tr.triangles(), 'triangles, poils compris', flush=True)
    return Tr


# ---------------------------------------------------------------- regard sans Blender

COUL = dict(bois=(.22, .07, .03), laiton=(.7, .5, .2), verre=(.75, .8, .9), cornee=None, lueur=(1, .8, .4), fumee=None, uni=(.05, .04, .03))


def argile(Tr, c, px=520, az=(0, 38), cadre=None):
    nuages = []
    for p in Tr.pieces:
        if p.mat[0] in ('cornee', 'fumee'):
            continue
        V = p.placer(c, Tr.pivot)
        N = C.normales(V, p.Q)
        if p.col is not None:
            col = p.col
        elif p.mat[0] == 'oeil':
            col = np.where((p.attrs['iris'] < .5)[:, None], A(0, 0, 0), np.where((p.attrs['iris'] < 1)[:, None], A(*p.mat[1][1]), A(.85, .8, .75)))
        else:
            col = unie(V, COUL.get(p.mat[0], (.5, .5, .5)))
        i = p.Q
        pts, ns, cs = [], [], []
        ar = np.linalg.norm(V[i[:, 2]] - V[i[:, 0]], axis=1)
        n = 3 if np.median(ar) < .012 else 7
        for s in (np.arange(n) + .5) / n:
            for t in (np.arange(n) + .5) / n:
                w = A((1 - s) * (1 - t), s * (1 - t), s * t, (1 - s) * t)
                pts.append(sum(V[i[:, k]] * w[k] for k in range(4)))
                ns.append(sum(N[i[:, k]] * w[k] for k in range(4)))
                cs.append(sum(col[i[:, k]] * w[k] for k in range(4)))
        nuages.append((np.concatenate(pts), unit(np.concatenate(ns)), np.concatenate(cs)))
    for p in Tr.poils:
        V = p.placer(c, Tr.pivot).reshape(p.pts.shape)
        a, b = V[:, :-1], V[:, 1:]
        pts = np.concatenate([a + (b - a) * f for f in (0, .33, .66)], 1)
        cs = np.repeat(p.col, pts.shape[1], 0)
        nuages.append((pts.reshape(-1, 3), np.tile(unit(A(-.2, -1, .3)), (len(cs), 1)), cs * .9))
    tout = np.concatenate([n[0] for n in nuages])
    lo, hi = tout.min(0), tout.max(0)
    cible = (lo + hi) / 2 if cadre is None else cadre[0]
    l = max(hi[0] - lo[0], hi[2] - lo[2]) * .54 if cadre is None else cadre[1]
    return np.concatenate([C.apercu(nuages, a, 6, tuple(cible), l, px) for a in az], 1)


def voir_argile(ids, sortie, opt):
    from PIL import Image
    for nom in ids:
        Tr = construire(nom)
        lignes = [argile(Tr, Tr.controles(0, False), int(opt.get('px') or 520))]
        if 'instants' in opt:
            vues = [argile(Tr, Tr.controles(float(t), True), 360, az=(20,)) for t in opt['instants'].split(',')]
            vues = np.concatenate(vues, 1)
            im = Image.fromarray((np.clip(vues, 0, 1) * 255).astype(np.uint8))
            im.save(os.path.join(sortie, nom + '-argile-reve.jpg'), quality=90)
        im = Image.fromarray((np.clip(lignes[0], 0, 1) * 255).astype(np.uint8))
        im.save(os.path.join(sortie, nom + '-argile.jpg'), quality=90)


# ---------------------------------------------------------------- rendu

def _scene(px, spp):
    import bpy
    import studio as S
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    S._regler(s)
    s.render.resolution_x = s.render.resolution_y = px
    s.cycles.samples = spp
    s.cycles.max_bounces = 7
    s.cycles.transparent_max_bounces = 24
    s.cycles.transmission_bounces = 6
    s.cycles.volume_bounces = 0
    s.render.use_persistent_data = False
    return s


def _mur(s, centre, R, bas):
    """Le salon en petit : un mur de boiserie sombre, un feu à gauche, une bougie de fond."""
    import bpy
    import cochon_dinde as D
    me = bpy.data.meshes.new('mur')
    k = 6.
    me.from_pydata([(-k, .004, -k), (k, .004, -k), (k, .004, k), (-k, .004, k)], [], [(0, 1, 2, 3)])
    n = D.N('mur')
    o = n.obj()
    v = n.vec(o, (9, 1, 1.2))
    f = n.bruit(v, 2.0, 6, .6, 1.0)
    planche = n.math('PINGPONG', n.n('SeparateXYZ').outputs[0], .11)
    sx = n.n('SeparateXYZ')
    n.l(o, sx.inputs[0])
    planche = n.borne(n.math('PINGPONG', sx.outputs[0], .11), 0, .004)
    col = n.rampe(f, ((.35, (.016, .007, .005)), (.6, (.050, .022, .013))))
    n.pose(Base_Color=n.mix(planche, (.004, .002, .002), col), Roughness=.42, Normal=n.relief(n.math('ADD', planche, n.math('MULTIPLY', f, .2)), .5, .006))
    me.materials.append(n.m)
    mur = bpy.data.objects.new('mur', me)
    s.collection.objects.link(mur)
    mur.location.z = 0
    w = bpy.data.worlds.new('salon')
    s.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bg.inputs[0].default_value = (.045, .035, .055, 1)
    bg.inputs[1].default_value = .8

    def aire(pos, taille, puissance, couleur):
        L = bpy.data.lights.new('a', 'AREA')
        L.shape, L.size, L.energy, L.color = 'DISK', taille, puissance, couleur
        o = bpy.data.objects.new('a', L)
        s.collection.objects.link(o)
        from mathutils import Vector
        o.location = Vector(pos)
        o.rotation_euler = (centre - o.location).to_track_quat('-Z', 'Y').to_euler()
        o.visible_camera = False
    aire((centre.x - 2.2 * R - .35, -.75 * R - .35, centre.z - 2.4 * R), .45 * R + .1, 62 * (R + .15) ** 2, (1.0, .42, .13))   # le feu
    aire((centre.x + 2.5 * R, -2.0 * R - .5, centre.z + 1.5 * R), 1.2 * R, 12 * (R + .15) ** 2, (.40, .55, 1.0))             # la fenêtre
    aire((centre.x - R, -2.4 * R - .6, centre.z + 2.0 * R), 1.0 * R, 16 * (R + .15) ** 2, (1.0, .72, .45))


def rendre(nom, ou, opt):
    import bpy
    from mathutils import Vector
    from PIL import Image, ImageDraw
    import studio as S
    t0 = time.time()
    px, spp = int(opt.get('px') or 400), int(opt.get('spp') or 24)
    Tr = construire(nom)
    s = _scene(px, spp)
    M = T.Montage(Tr)
    d = Tr.duree
    plans = [('vrai', 0., False, None)] + [('r%d' % i, float(x), True, None) for i, x in enumerate(
        opt['instants'].split(',') if 'instants' in opt else [d * k for k in INSTANTS.get(nom, (.03, .22, .34, .45, .62, .88))])]
    if 'craque' in opt:
        plans = [('c%d' % i, 0., False, x) for i, x in enumerate((0, .1, .2, .3, .4, .5))]
    if opt.get('vues') == 'empaille':
        plans = plans[:1]
    # cadrage : les sommets de tous les instants
    pts = []
    for _, t, reve, cr in plans:
        c = Tr.controles(t, reve, cr)
        for p in Tr.pieces:
            if p.mat[0] != 'fumee':
                V = p.placer(c, Tr.pivot)
                pts += [V.min(0), V.max(0)] + [V[i] for i in (V[:, 0].argmin(), V[:, 0].argmax(), V[:, 2].argmin(), V[:, 2].argmax(), V[:, 1].argmin())]
        for p in Tr.poils:
            V = p.placer(c, Tr.pivot)
            pts += [V[i] for i in (V[:, 0].argmin(), V[:, 0].argmax(), V[:, 2].argmin(), V[:, 2].argmax(), V[:, 1].argmin())]
    pts = [Vector([float(v) for v in p]) for p in pts]
    # les coins des boîtes ne sont pas des sommets : on garde les extrêmes réels
    P_ = np.array([tuple(p) for p in pts])
    lo, hi = Vector(P_.min(0)), Vector(P_.max(0))
    centre, R = (lo + hi) / 2, max(hi - lo) / 2 * 1.1
    e = dict(az=float(opt.get('az') or VUE.get(nom, (20, 6))[0]), el=float(opt.get('el') or VUE.get(nom, (20, 6))[1]), sol=None, marge=1.04, lentille=85)
    if 'mur' in opt:
        _mur(s, centre, R, lo.z)
    else:
        S._monde(s, .9)
        S._lampes(s, centre, R, dict(cle=.92, contre=.85), None)
    S._camera(s, [p for i, p in enumerate(pts) if i % 7 > 1], e)
    fs = []
    suff = '-mur' if 'mur' in opt else '-craque' if 'craque' in opt else ''
    for etiq, t, reve, cr in plans:
        t1 = time.time()
        M.appliquer(Tr.controles(t, reve, cr))
        f = os.path.join(ou, '%s%s-%s.png' % (nom, suff, etiq))
        brut = f + '.brut.png'
        s.render.filepath = brut
        bpy.ops.render.render(write_still=True)
        S._finir(brut, f, px)
        os.remove(brut)
        fs.append(f)
        print(nom, etiq, round(time.time() - t1, 1), 's', flush=True)
    if len(fs) > 1:
        ims = [Image.open(f).convert('RGB') for f in fs]
        m = Image.new('RGB', (len(ims) * (px + 4), px), (38, 30, 44))
        dr = ImageDraw.Draw(m)
        for i, im in enumerate(ims):
            m.paste(im, (i * (px + 4), 0))
        dr.text((6, 5), nom + ('  (mur, feu à gauche)' if 'mur' in opt else ''), fill=(255, 220, 150))
        m.save(os.path.join(ou, nom + suff + '-bande.jpg'), quality=91)
    print(nom, 'rendu', round(time.time() - t0, 1), 's ;', Tr.triangles(), 'triangles', flush=True)


VUE = dict(cerf=(16, 4), licorne=(30, 6))
INSTANTS = dict(cerf=(.06, .22, .33, .42, .66, .86), licorne=(.08, .38, .47, .53, .64, .80))


def main(argv):
    ids = [a for a in argv if not a.startswith('--')]
    opt = dict((a[2:].split('=', 1) + [''])[:2] for a in argv if a.startswith('--'))
    ou = opt.get('sortie') or os.getcwd()
    os.makedirs(ou, exist_ok=True)
    if 'argile' in opt:
        return voir_argile(ids, ou, opt)
    for nom in ids:
        try:
            rendre(nom, ou, opt)
        except Exception:
            import traceback
            traceback.print_exc()
            print('ÉCHEC', nom, flush=True)


if __name__ == '__main__':
    a = sys.argv
    sys.modules['trophees2'] = sys.modules['__main__']
    main(a[a.index('--') + 1:] if '--' in a else a[1:])
