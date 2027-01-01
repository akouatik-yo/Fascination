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
        n = cone(P, (0, .012, -.085), (0, -.140, .012), .122, .080)
        n = uni(n, cone(P, (0, -.140, .010), tuple(mon((0, .025, -.015))), .082, .068), .04)
        n = uni(n, ell(P, (0, -.085, -.085), (.082, .078, .085)), .05)
        d = uni(d, n, .045)
        return np.maximum(d, P[:, 1] + .030)
    P, Q = sculpter(miroir(champ), (.0, -.50, -.28), (.17, -.02, .25), .0042) if False else sculpter(miroir(champ), (-.18, -.50, -.28), (.18, -.02, .25), .0043)
    q = loc(P)
    col = unie(P, (.27, .100, .028))
    col = teinte(col, lis(.35, .75, bruit(P, 9, 1)) * .6, (.20, .075, .028))
    col = teinte(col, gs(P, (0, -.17, -.075), (.052, .10, .11)) * 1.3, (.74, .52, .28))            # le plastron
    col = teinte(col, gs(q, (0, -.14, -.062), (.062, .075, .040)) * 1.3, (.58, .40, .22))         # menton, lèvre
    col = teinte(col, gs(q, (.056, -.066, .022), (.032, .04, .030)) * .9, (.66, .47, .28))        # tour de l'œil
    col = teinte(col, gs(q, (0, -.09, .05), (.022, .08, .05)) * .9, (.13, .055, .025))            # chanfrein
    col = teinte(col, gs(q, (0, -.175, -.025), (.045, .030, .040), False), (.16, .085, .055))
    w = lis(.07, .22, -P[:, 1])
    Tr.add(Piece('tete', P, Q, ('peau', .55, .45), col=col, w=w))
    face = lambda p: lis(-.20, -.30, p[:, 1])
    poitrail = lambda p: gs(p, (0, -.15, -.09), (.09, .10, .10))
    nez_ = mon((0, -.205, -.022))

    def lon(p):
        return (.024 - .015 * face(p)) + .028 * poitrail(p)

    def dens(p, n):
        return np.where(np.linalg.norm(p - nez_, axis=1) < .038, 0, 1) * (1 - .9 * (p[:, 1] > -.034)) * (1 + 1.6 * face(p))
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
    for nom, r, h, col, force in (('fl', .0078, .040, (1.0, .24, .02), 3.), ('fc', .0040, .019, (1.0, .66, .25), 9.)):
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


def _fumee(nom, pos, h, r, ctrl, graine, boucles=2.2, col=(.55, .56, .62), w=1.):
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
    return Piece(nom, P, Q, ('fumee',), col=col, local=local, ombre=False, w=w)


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
        n = cone(P, (0, .012, -.10), (0, -.115, .005), .104, .072)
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
            rad = (.014 + .006 * g.random()) * np.sin(np.pi * np.clip(t * .85 + .08, 0, 1))
            a = t * TAU * 3.0 + ph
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
        return (autour(V, M, (0, -.13, .02)) + A(0, -.022 * e, -.115 * e * k)).astype(F)
    for i, (Pa, Qa, ca) in enumerate(parts):
        Tr.add(Piece('echarpe%d' % i, Pa, Qa, ('laine',), col=ca, w=.30 + .2 * i, local=lambda V, c, k=1. - .45 * i: tombe(V, c, k)))
    # le pan qui pend
    chemin = K.spline([A(.046, -.200, -.045), A(.104, -.214, -.095), A(.122, -.205, -.170), A(.128, -.188, -.255)], 70)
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

    # les postillons de l'éternuement
    n = 70
    g2 = np.random.default_rng(9)
    dirs = unit(A(0, -1, -.45) + g2.normal(0, .34, (n, 3)).astype(F))
    loin = g2.uniform(.05, .17, n).astype(F)
    gros = g2.uniform(.0014, .0036, n).astype(F)
    grains = [ellipsoide((0, 0, 0), (1, 1, 1), nu=7, nv=5) for _ in range(n)]
    Pg, Qg = joindre(grains)
    m_ = len(grains[0][0])
    bouche_ = mon((0, -.205, -.095))

    def pchit(V, c):
        k = c.get('pchit', 0.)
        r = gros * (math.sin(math.pi * min(1, max(0, k))) ** .5 if 0 < k < 1 else 0.)
        pos = bouche_ + dirs * (loin * (k ** .6))[:, None] + A(0, 0, -.05 * k * k)
        return (np.repeat(pos, m_, 0) + V * np.repeat(r, m_)[:, None]).astype(F)
    Tr.add(Piece('postillons', Pg, Qg, ('lueur', .55), col=(.65, .75, .85), local=pchit, w=1, ombre=False))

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
        c['tangage'] = -16 * monte + 26 * tchoum
        c['avance'] = .02 * tchoum
        c['pchit'] = L((2.02, 0), (2.5, 1))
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

VUE = dict(cerf=(16, 4), licorne=(30, 6))
INSTANTS = dict(cerf=(.06, .22, .33, .42, .66, .86), licorne=(.08, .38, .47, .53, .64, .80))


# ---------------------------------------------------------------- ce qui se tord (trompe, corps du dragon)

class Serpent:
    """Un tube le long d'un chemin qui change : tout ce qui y tient (peau, poils, piquants) suit."""

    def __init__(self, chemin, rayons, n=90, cle=None):
        self.chemin, self.n, self.cle = chemin, n, cle
        u = np.linspace(0, 1, n)
        self.r = np.interp(u, np.linspace(0, 1, len(rayons)), rayons).astype(F)
        self.rep = self._reperes(chemin(T.REPOS))

    def _reperes(self, ctrl):
        p = K.spline(ctrl, self.n)
        t = unit(np.gradient(p, axis=0))
        n = unit(np.cross(t[0], A(0, 1, .05)))
        N = []
        for k in t:
            n = unit(n - k * (n @ k))
            N.append(n)
        N = np.array(N, F)
        return p, t.astype(F), N, np.cross(t, N).astype(F)

    def maille(self, cotes=28, anneaux=0., prof=0.):
        p, t, N, B = self.rep
        u = np.linspace(0, 1, self.n)
        r = self.r * (1 - prof + prof * np.abs(np.sin(u * anneaux * math.pi)) ** .3) if anneaux else self.r
        a = np.linspace(0, TAU, cotes, endpoint=False)
        P = p[:, None] + r[:, None, None] * (np.cos(a)[None, :, None] * N[:, None] + np.sin(a)[None, :, None] * B[:, None])
        return bouchons(P.reshape(-1, 3).astype(F), K.grille_quads(self.n, cotes, True), cotes)

    def accrocher(self, V):
        """Points au repos -> (anneau le plus proche, coordonnées dans son repère)."""
        p, t, N, B = self.rep
        i = np.concatenate([((V[s:s + 5000, None] - p[None]) ** 2).sum(-1).argmin(1) for s in range(0, len(V), 5000)])
        d = V - p[i]
        return i, np.stack([(d * t[i]).sum(-1), (d * N[i]).sum(-1), (d * B[i]).sum(-1)], -1)

    def anneaux_de(self, cotes):
        return np.concatenate([np.repeat(np.arange(self.n), cotes), [0, self.n - 1]])

    def local(self, V0, apres=None, i=None, k=1):
        """Fonction `local` d'une pièce dont les points au repos sont V0. `i` : l'anneau de chaque point ;
        `k` : points par poil (tout le poil suit l'anneau de sa racine)."""
        V0 = V0.reshape(-1, 3)
        if i is None:
            i = np.repeat(self.accrocher(V0[::k])[0], k)
        p, t, N, B = self.rep
        d = V0 - p[i]
        q = np.stack([(d * t[i]).sum(-1), (d * N[i]).sum(-1), (d * B[i]).sum(-1)], -1)
        memo = {}

        def f(V, c):
            cle = tuple(round(float(c.get(k, 0.)), 4) for k in self.cle)
            if cle not in memo:
                p, t, N, B = self._reperes(self.chemin(c))
                memo.clear()
                memo[cle] = (p[i] + t[i] * q[:, :1] + N[i] * q[:, 1:2] + B[i] * q[:, 2:]).astype(F)
            out = memo[cle]
            return apres(out, c) if apres else out
        return f


def meches_qui_volent(k, ctrl, axe=(1, 0, 0), angle=-150.):
    """Les poils se relèvent chacun autour de sa racine (un souffle, une frange)."""
    ax = unit(A(*axe))

    def f(P, c):
        e = c.get(ctrl, 0.)
        if not e:
            return P
        Q = P.reshape(-1, k, 3)
        r = Q[:, :1]
        t = np.linspace(0, 1, k, dtype=F) ** .6
        n = len(Q)
        g = np.random.default_rng(6).uniform(.7, 1.15, n).astype(F)
        ang = (math.radians(angle) * e * g[:, None] * t[None]).ravel()
        rel = (Q - r).reshape(-1, 3)
        return (K.tourne(rel, ax, ang, (0, 0, 0)).reshape(n, k, 3) + r).reshape(-1, 3).astype(F)
    return f


def cone_(a, b, r, n=6, cotes=7):
    t = np.linspace(0, 1, n)[:, None]
    p = (A(*a) * (1 - t) + A(*b) * t).astype(F)
    return bouchons(*K.tube(p, r * (1 - .92 * t[:, 0] ** 1.2), cotes), cotes)


# ---------------------------------------------------------------- 3. le lièvre à faux col

def lievre():
    Tr = Trophee('lievre', pivot=(0, -.04, -.01), duree=4.)
    Tr.add(ecusson('festonne', .31, .39, (0, 0, -.055), 'chene'))
    H = A(0, -.165, .065)
    RT = rotx(math.radians(-8))

    def loc(P):
        return (P - H) @ RT

    def mon(q):
        return (np.asarray(q, F) @ RT.T + H).astype(F)

    def champ(P):
        Q = loc(P)
        d = ell(Q, (0, .004, .010), (.058, .064, .060))
        d = uni(d, ell(Q, (.022, -.046, -.018), (.033, .036, .029)), .022)
        d = uni(d, cone(Q, (0, -.01, .018), (0, -.068, -.002), .038, .018), .02)
        d = uni(d, ell(Q, (0, -.040, -.040), (.028, .030, .020)), .016)
        d = uni(d, ell(Q, (.034, -.028, .040), (.022, .020, .011), rotz(-.4)), .016)
        d = ote(d, np.linalg.norm(Q - A(.043, -.038, .016), axis=1) - .0205, .007)
        d = ote(d, cone(Q, (0, -.084, -.016), (0, -.074, -.036), .0014, .0014), .004)
        n = cone(P, (0, .012, -.100), (0, -.095, -.055), .074, .047)
        n = uni(n, cone(P, (0, -.095, -.055), tuple(mon((0, .012, -.012))), .047, .046), .03)
        d = uni(d, n, .028)
        return np.maximum(d, P[:, 1] + .028)
    P, Q = sculpter(miroir(champ), (-.11, -.28, -.20), (.11, -.02, .15), .0030)
    q = loc(P)
    col = unie(P, (.20, .135, .085))
    col = teinte(col, lis(.4, .75, bruit(P, 16, 3)) * .7, (.14, .095, .062))
    col = teinte(col, gs(q, (.024, -.060, -.024), (.034, .032, .026)) * 1.3, (.76, .68, .56))
    col = teinte(col, gs(q, (0, -.042, -.05), (.03, .04, .022), False) * 1.2, (.78, .70, .58))
    col = teinte(col, gs(q, (.046, -.036, .018), (.024, .026, .026)) * .85, (.64, .50, .34))
    col = teinte(col, gs(P, (0, -.08, -.10), (.05, .09, .08), False), (.70, .62, .50))
    w = lis(.045, .12, -P[:, 1])
    Tr.add(Piece('tete', P, Q, ('peau', .6, .35), col=col, w=w))
    nez_ = mon((0, -.084, -.004))
    Tr.add(pelage(P, Q, col, 24000, lambda p: .015 - .009 * lis(-.17, -.23, p[:, 1]), T.peigne_depuis(tuple(nez_), .7, .25),
                  leve=20, touffe=.55, retombe=.15, w=w, rayon=.00034, dens=lambda p, n: (p[:, 1] < -.030) * (np.linalg.norm(p - nez_, axis=1) > .014)))
    fronce = lambda V, c: (V + A(0, 0, 1) * (.0045 * c['nez'] * math.sin(c['t'] * 34)) * np.ones((len(V), 1), F)).astype(F)
    Pn, Qn = ellipsoide(mon((0, -.080, -.003)), (.0135, .009, .0085), RT, 24, 16)
    Pn = Pn.copy()
    Pn[:, 2] += .35 * np.abs(Pn[:, 0]) * np.sign(Pn[:, 2] - nez_[2])
    Tr.add(Piece('truffe', Pn, Qn, ('peau', .35, .4, .3), col=(.52, .17, .17), local=fronce))
    lv = [tube([mon(p) for p in ((0, -.0845, -.009), (0, -.0845, -.022))], [.0012, .0012], 6, 5),
          *[tube([mon(p) for p in ((0, -.0845, -.022), (s * .012, -.080, -.030), (s * .024, -.069, -.030))], [.0013, .0013, .0004], 14, 5) for s in (1, -1)]]
    Tr.add(Piece('bouche', *joindre(lv), ('peau', .4, .3), col=(.10, .035, .030), local=fronce))
    Tr.add(moustaches('moustaches', tuple(mon((.022, -.072, -.020))), (.95, -.45, .05), .085, 11, r=.00042))
    for s in (1, -1):
        Tr.add(Oeil(s, mon((s * .0425, -.0375, .0160)), .0182, 46, 2, iris=.70, peau=(.34, .22, .14), cils=.8,
                    couleurs=((.07, .022, .006), (.42, .18, .030))).pieces())
    Tr.add(oreille(mon((-.026, .016, .056)), (-.34, .16, .93), (.10, -1, .16), .200, .066, (.25, .17, .105), (.60, .34, .28), -1, 'oreille_g',
                   lon=.010, graine=31, pointe=.55))
    Tr.add(oreille(mon((.028, .018, .054)), (.52, .14, .84), (-.20, -1, .20), .190, .064, (.25, .17, .105), (.60, .34, .28), 1, 'oreille_d',
                   lon=.010, graine=33, pointe=.55, plie=.10))
    bois = []
    for s in (1, -1):
        m = lambda p: mon(A(*p) * A(s, 1, 1))
        tige = [m((.017, -.016, .062)), m((.027, -.022, .100)), m((.046, -.018, .130)), m((.046, -.022, .165))]
        bois.append(bouchons(*tube(tige, [.0085, .0068, .0052, .0022], 40, 10, torsade=2, cretes=4, prof=.14), 10))
        bois.append(bouchons(*tube([tige[1], m((.022, -.045, .120)), m((.022, -.050, .140))], [.0055, .004, .0016], 18, 8), 8))
        bois.append(bouchons(*tube([tige[2], m((.068, -.018, .143)), m((.076, -.020, .165))], [.0048, .0035, .0015], 18, 8), 8))
        for a in range(9):
            bois.append(ellipsoide(m((.017 + .0085 * math.cos(a * .7), -.016 + .0085 * math.sin(a * .7), .064)), (.0032,) * 3, nu=7, nv=5))
    Tr.add(Piece('bois', *joindre(bois), ('corne', .45), col=(.30, .165, .070)))
    # le faux col amidonné et le nœud papillon
    cen = A(0, -.092, -.058)
    axe = unit(A(0, -.80, .62))
    e1 = A(1, 0, 0)
    e2 = unit(np.cross(axe, e1))
    if e2[2] < 0:
        e2 = -e2

    def col_(U, V):
        a = U * TAU - math.pi / 2                      # U = 0 : sous le menton
        r = .053 + .008 * V
        h = (V - .5) * (.030 + .010 * np.cos(a + math.pi / 2))
        return cen + e1 * (np.cos(a) * r)[..., None] + e2 * (np.sin(a) * r)[..., None] + axe * h[..., None]
    Pc, Qc = grille(90, 8, col_, True)
    linge = [(Pc, Qc)]
    devant = cen - e2 * .060
    for s in (1, -1):
        def pointe(U, V, s=s):
            a0 = devant + A(s * .004, -.004, .010)
            a1 = devant + A(s * .052, .006, .012)
            b = devant + A(s * .040, -.014, -.030)
            p = a0[None, None] * (1 - U[..., None]) + a1[None, None] * U[..., None]
            return p * (1 - V[..., None]) + (b + (p - b) * .06) * V[..., None] + A(0, -.006, 0) * np.sin(V * math.pi)[..., None]
        linge.append(grille(14, 12, pointe))
    Tr.add(Piece('faux_col', *joindre(linge), ('tissu', .45), col=(.85, .83, .76), w=.15))
    nd = devant + A(0, -.016, -.022)
    noeud = []
    for s in (1, -1):
        def aile(U, V, s=s):
            u = U * TAU
            x = V
            haut = .006 + .020 * x ** .8 * (1 - .15 * np.cos(u * 2))
            ep = .005 + .006 * x * (1 - x * .6) * (1 + .35 * np.cos(u * 3))
            p = np.stack([s * x * .056, np.sin(u) * ep * np.where(x > .97, .2, 1), np.cos(u) * haut * np.where(x > .97, .75, 1)], -1)
            return p + nd
        noeud.append(grille(36, 16, aile, True))
    noeud.append(ellipsoide(nd + A(0, -.004, 0), (.012, .011, .013), nu=20, nv=14))
    Tr.add(Piece('noeud', *joindre(noeud), ('tissu', .85), col=(.085, .003, .010), w=.15))

    def etat(t, reve):
        if not reve:
            return dict(lacet=14, tangage=-3, paup_g=.48, paup_d=.12, regard_x=-10, regard_z=6, sourcil=-.2, t=t)
        L = lambda *p: courbe(t, p)
        c = dict(lacet=14, paup_g=.45, paup_d=.45, sourcil=-.35, regard_x=0, regard_z=0)
        c['nez'] = L((0, 0), (.15, 1), (.7, 1), (.85, 0), (3.4, 0), (3.5, 1), (3.9, 0))
        yeux = L((.6, 0), (.8, 1), (1.6, 1), (1.9, 0))                  # coup d'œil au voisin
        c['regard_x'] += -34 * yeux
        c['lacet'] += L((.9, 0), (1.3, -30), (2.0, -30), (2.4, 12), (3.2, 12), (3.8, 0))
        c['sourcil'] += -.4 * L((1.2, 0), (1.5, 1), (2.0, 1), (2.2, 0))
        moue = L((2.0, 0), (2.4, 1), (3.2, 1), (3.6, 0))                  # le menton haut
        c['tangage'] = -15 * moue
        c['paup_g'] = c['paup_d'] = min(1, .45 - .25 * yeux + .55 * moue)
        c['oreille_g'] = L((1.0, 0), (1.4, -12), (2.2, -6), (2.5, 14), (3.3, 10), (4, 0))
        c['oreille_d'] = L((1.9, 0), (2.25, 48), (2.4, 38), (2.55, 44), (3.3, 42), (3.7, 0))
        return c
    Tr.etat = etat
    return Tr


# ---------------------------------------------------------------- 4. le mammouth à frange

def mammouth():
    Tr = Trophee('mammouth', pivot=(0, -.05, .0), duree=5.)
    Tr.add(ecusson('blason', .50, .60, (0, 0, -.085), 'noyer'))
    H = A(0, -.195, .065)

    def champ(P):
        Q = P - H
        d = ell(Q, (0, .010, .000), (.112, .095, .110))
        d = uni(d, ell(Q, (0, .020, .085), (.085, .080, .072)), .045)
        d = uni(d, ell(Q, (.050, -.055, -.050), (.048, .050, .050)), .035)
        d = uni(d, cone(Q, (0, -.062, -.020), (0, -.115, -.070), .052, .040), .025)
        d = uni(d, ell(Q, (.052, -.074, .040), (.040, .028, .018), rotz(-.35)), .02)
        d = ote(d, np.linalg.norm(Q - A(.052, -.086, .004), axis=1) - .0275, .008)
        n = cone(P, (0, .012, -.13), (0, -.13, .02), .150, .10)
        d = uni(d, n, .05)
        return np.maximum(d, P[:, 1] + .030)
    P, Q = sculpter(miroir(champ), (-.18, -.36, -.30), (.18, -.02, .24), .0055)
    col = unie(P, (.40, .135, .032))
    col = teinte(col, lis(.4, .75, bruit(P, 10, 5)) * .8, (.23, .070, .020))
    col = teinte(col, lis(.5, .8, bruit(P, 14, 9)) * .5, (.62, .27, .070))
    col = teinte(col, gs(P - H, (.052, -.085, .004), (.036, .036, .032)) * .9, (.20, .085, .050))
    w = lis(.06, .17, -P[:, 1])
    Tr.add(Piece('tete', P, Q, ('peau', .7, .4), col=col * .8, w=w))
    flux = lambda p, n: unit((p - (H + A(0, -.02, .20))) + A(0, .25, -.55))
    yeux_ = [H + A(s * .052, -.084, .004) for s in (1, -1)]
    nez_ = H + A(0, -.11, -.075)
    Tr.add(pelage(P, Q, col, 17000, lambda p: (.052 - .022 * lis(-.23, -.30, p[:, 1])) * (.35 + .65 * lis(.05, .11, np.linalg.norm(p - nez_, axis=1))), flux, leve=20, touffe=.7, retombe=.45, k=5, w=w,
                  rayon=.00065, frise=.05, vari=.22,
                  dens=lambda p, n: (p[:, 1] < -.036) * np.minimum(1, np.minimum(np.linalg.norm(p - yeux_[0], axis=1), np.linalg.norm(p - yeux_[1], axis=1)) > .038) * (np.linalg.norm((p - nez_) * A(1, .7, 1), axis=1) > .045)))
    for s in (1, -1):
        Tr.add(Oeil(s, H + A(s * .051, -.085, .004), .0258, 27, -2, iris=.72, peau=(.30, .12, .055), cils=.9,
                    couleurs=((.05, .018, .004), (.34, .13, .022))).pieces())
        Tr.add(oreille(H + A(s * .092, .028, .030), (s * .95, -.06, -.22), (s * .18, -1, .05), .125, .155, (.34, .11, .030), (.46, .24, .16), s,
                       'oreille_g' if s < 0 else 'oreille_d', creux=.22, pointe=.32, lon=.024, n_poils=1100, graine=41 + s, gain=-1))
    # la trompe : enroulée, ou dressée pour souffler dans la frange
    r0 = H + A(0, -.075, -.015)
    enroule = [A(0, 0, 0), A(0, -.080, -.035), A(0, -.120, -.100), A(.004, -.122, -.168), A(.040, -.124, -.194), A(.072, -.128, -.162),
               A(.052, -.132, -.132), A(.028, -.134, -.148), A(.038, -.136, -.168)]
    dresse = [A(0, 0, 0), A(0, -.075, -.045), A(-.012, -.140, -.075), A(-.040, -.188, -.065), A(-.072, -.212, -.030), A(-.096, -.212, .012),
              A(-.108, -.198, .048), A(-.112, -.182, .074), A(-.108, -.168, .096)]

    def chemin(c):
        e = c.get('trompe', 0.)
        bal = c.get('balance', 0.)
        return np.array([r0 + a + (b - a) * e + A(bal * .03 * (i / 8) ** 2, 0, 0) for i, (a, b) in enumerate(zip(enroule, dresse))], F)
    Se = Serpent(chemin, [.056, .048, .040, .034, .029, .025, .023, .022, .021], 110, ('trompe', 'balance'))
    Pt, Qt = Se.maille(32, 30, .07)
    ct = unie(Pt, (.46, .19, .065))
    Tr.add(Piece('trompe', Pt, Qt, ('peau', .6, .6), col=ct, w=1, local=Se.local(Pt, i=Se.anneaux_de(32))))
    pt = pelage(Pt[:-2], Qt[:len(Qt) - 64], unie(Pt[:-2], (.52, .21, .065)), 3000, lambda p: .010, lambda p, n: unit(p - (r0 + A(0, .03, .02))),
                leve=24, touffe=.4, retombe=0, rayon=.0004, graine=12, nom='poils_trompe')
    pt.local = Se.local(pt.pts, k=pt.pts.shape[1])
    Tr.add(pt)
    ivoire = []
    for s in (1, -1):
        pts = [H + A(s * x, y, z) for x, y, z in ((.040, -.060, -.055), (.070, -.115, -.100), (.112, -.138, -.098), (.140, -.135, -.060), (.138, -.128, -.030))]
        ivoire.append(bouchons(*tube(pts, [.0165, .0155, .0125, .0085, .0025], 44, 14), 14))
    Tr.add(Piece('defenses', *joindre(ivoire), ('corne', .22), col=(.86, .74, .50)))
    # la frange : elle tombe sur les yeux ; le toupet dessus
    g = np.random.default_rng(12)
    n, k = 1700, 10
    t = np.linspace(0, 1, k, dtype=F)[None, :, None]
    x = g.uniform(-1, 1, n)
    chefs = (np.round(x * 11) + g.normal(0, .12, n)) / 11
    r = H + np.stack([x * .078, -.050 + .035 * np.abs(x) ** 2 + g.normal(0, .008, n), .128 - .030 * x * x + g.normal(0, .008, n)], -1)
    bout = H + np.stack([chefs * .100 + g.normal(0, .007, n), -.135 + .040 * np.abs(chefs) ** 2 + g.normal(0, .006, n),
                         g.uniform(-.015, .045, n) + .03 * np.abs(chefs) ** 2], -1)
    # une mèche s'est écartée : un œil regarde
    ec = np.exp(-((chefs - .42) / .16) ** 2)
    bout[:, 2] += ec * .040
    bout[:, 0] += ec * np.where(chefs > .42, .022, -.022)
    mil = (r + bout) / 2 + A(0, -.052, .030) + g.normal(0, .005, (n, 3))
    fr = (1 - t) ** 2 * r[:, None] + 2 * t * (1 - t) * mil[:, None] + t ** 2 * bout[:, None]
    cf = A(.38, .125, .026) * g.uniform(.65, 1.35, n)[:, None]
    ray = .00075 * (1 - .75 * t[0, :, 0] ** 2)[None] * np.ones((n, 1))
    Tr.add(Poils('frange', fr.astype(F), ray, np.clip(cf, 0, 1), np.ones(n), local=meches_qui_volent(k, 'frange', angle=-140), rug=.32))
    n = 700
    r = H + np.stack([g.normal(0, .035, n), g.normal(-.005, .028, n), .150 + g.normal(0, .004, n)], -1)
    d = unit((r - (H + A(0, .02, .07))) + g.normal(0, .02, (n, 3))).astype(F)
    t1 = np.linspace(0, 1, 7, dtype=F)[None, :, None]
    tp = r[:, None] + (g.uniform(.04, .08, n)[:, None, None] * d[:, None]) * t1 + A(0, -.025, -.045) * t1 ** 2.2
    Tr.add(Poils('toupet', tp.astype(F), ray[0, :7][None] * np.ones((n, 1)), np.clip(A(.40, .14, .03) * g.uniform(.7, 1.3, n)[:, None], 0, 1), np.ones(n),
                 local=meches_qui_volent(7, 'frange', angle=-35), rug=.32))

    def etat(t, reve):
        if not reve:
            return dict(lacet=-9, paup_g=.35, paup_d=.08, paup_bas=.3, regard_x=8, regard_z=2, t=t)
        L = lambda *p: courbe(t, p)
        c = dict(lacet=-9, paup_g=.3, paup_d=.3, paup_bas=.2, regard_x=4, regard_z=0)
        c['trompe'] = L((.4, 0), (1.25, 1), (2.6, 1), (3.6, 0))
        souffle = L((1.25, 0), (1.4, 1), (1.7, .55), (1.9, 1.05), (2.9, .9), (3.5, 0))
        c['frange'] = souffle * (1 + .07 * math.sin(t * 23) * (1 if 1.4 < t < 2.9 else 0))
        c['tangage'] = L((.6, 0), (1.25, 6), (1.45, -7), (2.8, -4), (3.4, 0))
        c['lacet'] += L((1.9, 0), (2.2, 14), (2.7, 14), (3.4, 0))
        c['paup_bas'] = .2 + .6 * L((2.2, 0), (2.5, 1), (3.0, 1), (3.3, 0))
        c['paup_g'] = c['paup_d'] = .25 - .22 * L((1.4, 0), (1.55, 1), (2.6, 1), (2.9, 0)) + .7 * (clin(t, 1.95, .12) + clin(t, 2.25, .1))
        c['regard_x'] += L((1.7, 0), (2.0, 20), (2.4, -8), (2.9, -8), (3.3, 0))
        c['sourcil'] = .4 * souffle
        c['balance'] = math.sin(t * TAU / 2.5) * L((3.5, 0), (3.9, 1), (4.6, 1), (5, 0))
        c['oreille_g'] = c['oreille_d'] = L((1.3, 0), (1.6, 16), (2.0, -6), (2.4, 14), (2.9, -4), (3.4, 0))
        return c
    Tr.etat = etat
    return Tr


# ---------------------------------------------------------------- 5. la truite à fourrure

def truite():
    Tr = Trophee('truite', pivot=(-.03, -.085, 0), duree=4.)
    Tr.add(ecusson('ovale', .64, .40, (0, 0, 0), 'acajou'))
    X = [-.262, -.250, -.228, -.19, -.13, -.05, .03, .10, .15, .19, .215]
    RZ = [.006, .030, .052, .070, .083, .086, .072, .050, .032, .025, .028]
    ZC = [-.010, -.006, -.002, .002, .004, .002, .000, .000, .002, .006, .008]
    Y0 = -.095

    def prof(x):
        return np.interp(x, X, RZ).astype(F), np.interp(x, X, ZC).astype(F)

    def corps(U, V):
        x = np.interp(U, np.linspace(0, 1, len(X)), X)
        x = K.spline(np.stack([X, RZ, ZC], -1), U.shape[1])
        a = V[:, :1] * 0 + 0
        a = U * 0 + V * TAU
        rz, zc = x[None, :, 1], x[None, :, 2]
        return np.stack([np.broadcast_to(x[None, :, 0], U.shape), Y0 + np.cos(a) * rz * .66, zc + np.sin(a) * rz * (1 + .04 * np.sin(a))], -1)
    # grille : u le long du poisson, v le tour
    V_ = np.linspace(0, 1, 64, endpoint=False)
    sp = K.spline(np.stack([X, RZ, ZC], -1), 110)
    a = V_ * TAU
    P = np.stack([np.repeat(sp[:, 0:1], 64, 1), Y0 + np.cos(a)[None] * sp[:, 1:2] * .68, sp[:, 2:3] + np.sin(a)[None] * sp[:, 1:2]], -1).reshape(-1, 3).astype(F)
    P, Q = bouchons(P, K.grille_quads(110, 64, True), 64)
    if np.mean(C.normales(P, Q)[:, 1][P[:, 1] < Y0 - .03]) > 0:
        Q = Q[:, ::-1]

    def queue_(V, c):
        e = c.get('queue', 0.)
        if not e:
            return V
        k = lis(.04, .28, V[:, 0])
        return K.tourne(V, (0, 0, 1), k * math.radians(-50 * e), (.06, Y0 + .02, 0)).astype(F)
    col = unie(P, (.33, .17, .060))
    col = teinte(col, lis(.02, .07, P[:, 2]), (.14, .075, .032))
    col = teinte(col, lis(.0, -.055, P[:, 2]) , (.74, .56, .30))
    g = np.random.default_rng(3)
    for _ in range(110):
        x = g.uniform(-.17, .17)
        rz, zc = prof(x)
        an = g.uniform(-.25, 1.1)
        c0 = A(x, Y0 - math.cos(an) * float(rz) * .68, float(zc) + math.sin(an) * float(rz))
        col = teinte(col, np.exp(-(np.linalg.norm(P - c0, axis=1) / g.uniform(.0045, .0075)) ** 4), (.030, .012, .006))
    w = 1 - lis(-.16, .02, P[:, 0])
    Tr.add(Piece('corps', P, Q, ('peau', .55, .4), col=col, w=w, local=queue_))
    peigne = lambda p, n: unit(A(1, 0, -.18) * np.ones((len(p), 1), F))
    yeux_ = [A(-.188, -.140, .028), A(-.212, -.062, .058)]
    Tr.add(pelage(P, Q, col, 27000, lambda p: .019 - .012 * lis(-.18, -.25, p[:, 0]), peigne, leve=17, touffe=.5, retombe=.12, w=w, local=queue_,
                  rayon=.00040, vari=.12,
                  dens=lambda p, n: (p[:, 1] < -.040) * (np.linalg.norm(p - yeux_[0], axis=1) > .029) * (p[:, 0] > -.248)))

    def nageoire(nom, base0, base1, bout0, bout1, n_rayons, onde=.0018):
        b0, b1, t0, t1 = A(*base0), A(*base1), A(*bout0), A(*bout1)

        def f(U, V):
            bord = b0 + (b1 - b0) * U[..., None]
            bo = t0 + (t1 - t0) * U[..., None]
            bo = bo - (bo - bord) * (.16 * np.sin(U * math.pi * n_rayons) ** 2 * .5)[..., None] - (bo - bord) * (.10 * np.sin(U * math.pi))[..., None]
            p = bord + (bo - bord) * V[..., None]
            return p + A(0, -1, 0) * (onde * np.cos(U * math.pi * 2 * n_rayons) * (.3 + V) + .006 * V * V * np.sin(U * 3))[..., None]
        Pf, Qf = grille(n_rayons * 10, 16, f)
        u = np.tile(np.linspace(0, 1, n_rayons * 10), 16)
        v = np.repeat(np.linspace(0, 1, 16), n_rayons * 10)
        cf = unie(Pf, (.34, .19, .065))
        cf = teinte(cf, np.abs(np.cos(u * math.pi * n_rayons)) ** 8, (.13, .065, .022))
        cf = teinte(cf, lis(.25, 0, v), (.28, .13, .040))
        return Piece(nom, Pf, Qf, ('peau', .3, .25, .5), col=cf, w=1 - lis(-.16, .02, Pf[:, 0]), local=queue_)
    Tr.add(nageoire('caudale', (.207, -.095, .034), (.207, -.095, -.020), (.305, -.115, .105), (.305, -.115, -.082), 9))
    Tr.add(nageoire('dorsale', (-.085, -.097, .082), (.025, -.097, .070), (-.020, -.100, .152), (.075, -.100, .110), 8))
    Tr.add(nageoire('adipeuse', (.105, -.095, .045), (.135, -.095, .033), (.140, -.097, .072), (.168, -.097, .050), 4))
    Tr.add(nageoire('pectorale', (-.135, -.150, -.030), (-.115, -.148, -.058), (-.062, -.188, -.040), (-.072, -.178, -.112), 7))
    Tr.add(nageoire('ventrale', (-.020, -.140, -.052), (.040, -.130, -.056), (.075, -.158, -.075), (.040, -.140, -.120), 6))
    Tr.add(nageoire('anale', (.085, -.100, -.044), (.130, -.100, -.026), (.125, -.103, -.105), (.172, -.103, -.062), 6))
    # la lippe boudeuse
    charn = A(-.215, Y0, -.022)

    def bas(V, c):
        if c['bouche']:
            V = autour(V, R3((0, 1, 0), -22 * c['bouche']), charn)
        return V.astype(F)
    haut = [A(-.205, -.122, -.052), A(-.236, -.128, -.026), A(-.262, -.108, -.006), A(-.268, -.095, -.004), A(-.262, -.080, -.006), A(-.236, -.060, -.026)]
    Tr.add(Piece('levre_h', *bouchons(*tube(haut, [.004, .009, .012, .012, .012, .007], 50, 14), 14), ('peau', .35, .5, .25), col=(.46, .17, .12), w=1))
    inf = [p + A(.004, .002, -.018) for p in haut]
    Tr.add(Piece('levre_b', *bouchons(*tube(inf, [.003, .008, .011, .011, .011, .006], 50, 14), 14), ('peau', .35, .5, .25), col=(.40, .14, .10), w=1, local=bas))
    Tr.add(Oeil(-1, yeux_[0], .027, 16, 4, iris=.50, peau=(.36, .18, .070), penche=-20, ouv=46,
                couleurs=((.08, .028, .004), (.62, .30, .030))).pieces())
    Tr.add(Oeil(1, yeux_[1], .020, 35, 24, iris=.50, peau=(.22, .11, .045), ouv=46,
                couleurs=((.08, .028, .004), (.62, .30, .030))).pieces())

    def etat(t, reve):
        base = dict(paup_g=.46, paup_d=.46, sourcil=-1.0, regard_x=-6, regard_z=-4, t=t)
        if not reve:
            return dict(base, paup_g=.36, regard_x=14, paup_bas=.2)
        L = lambda *p: courbe(t, p)
        c = dict(base)
        toise = L((.2, 0), (.5, 1), (1.0, 1), (1.3, 0))
        c['regard_x'] += 22 * toise
        c['paup_g'] = c['paup_d'] = .46 - .1 * toise
        snob = L((1.1, 0), (1.5, 1), (2.7, 1), (3.1, 0))
        c['roulis'] = 20 * snob
        c['lacet'] = 22 * snob
        c['paup_g'] = c['paup_d'] = min(1, c['paup_g'] + .6 * snob - .75 * L((2.1, 0), (2.25, 1), (2.45, 1), (2.6, 0)))
        c['queue'] = L((1.6, 0), (1.85, 1), (1.98, -.1), (2.15, .85), (2.3, 0))
        c['bouche'] = L((.5, 0), (.65, .55), (.8, 0), (.9, .45), (1.05, 0), (3.1, 0), (3.4, .7), (3.6, 0))
        c['sourcil'] = -1.0 + .3 * L((3.0, 0), (3.4, 1), (3.8, 0))
        return c
    Tr.etat = etat
    return Tr


# ---------------------------------------------------------------- 6. le petit dragon sur sa poutre

def dragon():
    Tr = Trophee('dragon', pivot=(.085, -.13, .06), duree=5.)
    Tr.add(ecusson('octogone', .40, .46, (-.02, 0, -.015), 'chene', decor=True))
    yP, zP, rP = -.105, -.045, .052
    P, Q = tube([A(-.19, yP, zP), A(-.02, yP, zP + .006), A(.15, yP, zP - .002), A(.285, yP, zP + .002)], [rP, rP * .97, rP * 1.02, rP * .95], 70, 40)
    n = P.reshape(70, 40, 3)
    a = np.linspace(0, TAU, 40, endpoint=False)
    ecorce = 1 + .05 * np.sin(a * 13)[None] + .04 * np.sin(a * 7 + np.linspace(0, 9, 70)[:, None])
    axe_ = n.mean(1, keepdims=True)
    P = (axe_ + (n - axe_) * ecorce[:, :, None]).reshape(-1, 3).astype(F)
    Tr.add(Piece('poutre', P, Q, ('bois', 'noyer'), w=0))
    bout = []
    for x, s in ((-.19, -1), (.285, 1)):
        cc = A(x, yP, zP)

        def disque(U, V, x=x, cc=cc):
            a = U * TAU
            r = V * rP * .97
            return cc + np.stack([s * .004 * (1 - V), np.cos(a) * r, np.sin(a) * r], -1)
        Pd, Qd = grille(40, 14, disque, True)
        r = np.linalg.norm(Pd - cc, axis=1)
        cd = unie(Pd, (.36, .21, .095))
        cd = teinte(cd, (np.sin(r * 620) > .35) * .8, (.17, .085, .035))
        cd = teinte(cd, lis(rP * .80, rP * .92, r), (.07, .035, .018))
        Tr.add(Piece('cerne%+d' % s, Pd, Qd, ('peau', .6, .3), col=cd, w=0))
    Tr.add(Piece('chevilles', *joindre([ellipsoide((-.155, -.052, zP), (.012, .03, .012)), ellipsoide((.14, -.052, zP), (.012, .03, .012))]), ('bois', 'noyer'), w=0))

    # le corps : une seule coulée du cou à la pointe de la queue
    def chemin(c):
        e = c.get('queue', 0.)
        fixe = [(.100, -.128, .070), (.055, -.118, .048), (-.015, -.108, .052), (-.085, -.112, .045), (-.150, -.140, .010)]
        enr = [(-.172, -.168, -.065), (-.140, -.180, -.122), (-.088, -.182, -.122), (-.074, -.182, -.080), (-.104, -.182, -.066), (-.117, -.182, -.090)]
        lib = [(-.178, -.170, -.062), (-.172, -.182, -.128), (-.140, -.190, -.170), (-.100, -.195, -.185), (-.062, -.200, -.165), (-.046, -.205, -.128)]
        s = c.get('souffle', 0.)
        pts = [A(*p) + A(0, 0, .004 * s * (1 <= i <= 2)) for i, p in enumerate(fixe)]
        pts += [A(*a) + (A(*b) - A(*a)) * e for a, b in zip(enr, lib)]
        return np.array(pts, F)
    Se = Serpent(chemin, [.030, .040, .058, .056, .040, .028, .021, .016, .012, .008, .003], 130, ('queue', 'souffle'))
    Pc, Qc = Se.maille(40)
    p, tg, N, B = Se.rep
    i, _ = Se.accrocher(Pc)
    vers = unit(Pc - p[i])
    ventre = lis(.1, .75, (vers @ unit(A(0, -.65, -.75))))
    vert = unie(Pc, (.060, .215, .055))
    vert = teinte(vert, lis(.4, .75, bruit(Pc, 13, 2)) * .9, (.035, .125, .055))
    vert = teinte(vert, lis(.5, .8, bruit(Pc, 19, 4)) * .6, (.16, .30, .050))
    cv = teinte(vert, ventre, (.62, .50, .22))
    cv = teinte(cv, ventre * (np.sin(i * 1.25) > .75), (.33, .24, .09))
    Tr.add(Piece('corps', Pc, Qc, ('ecaille', 105), col=cv, w=0, local=Se.local(Pc, i=Se.anneaux_de(40))))
    pics, ou_pics = [], []
    for k in range(3, 118, 5):
        haut = unit(A(0, .05, 1) - tg[k] * tg[k][2]) if k < 65 else unit(unit(p[k] - A(-.11, -.17, -.07)) + A(0, .1, .1))
        r = float(Se.r[k])
        pics.append(cone_(p[k] + haut * r * .88, p[k] + haut * (r + .010 + r * .42) - tg[k] * -.008, .003 + r * .13))
        ou_pics += [k] * len(pics[-1][0])
    Pp, Qp = joindre(pics)
    Tr.add(Piece('crete', Pp, Qp, ('corne', .35), col=(.72, .52, .22), w=0, local=Se.local(Pp, i=np.array(ou_pics))))
    # la tête, posée au bout de la poutre
    H = A(.140, -.150, .078)
    RT = (rotz(math.radians(38)) @ rotx(math.radians(4))).astype(F)

    def loc(V):
        return (V - H) @ RT

    def mon(q):
        return (np.asarray(q, F) @ RT.T + H).astype(F)

    def champ(V):
        q = loc(V)
        q[:, 0] = np.abs(q[:, 0])
        d = ell(q, (0, .006, .004), (.047, .050, .041))
        d = uni(d, ell(q, (.020, -.012, -.016), (.030, .040, .024)), .02)
        d = uni(d, cone(q, (0, -.02, -.006), (0, -.088, -.014), .030, .022), .016)
        d = uni(d, ell(q, (.014, -.092, -.002), (.012, .014, .011)), .010)
        d = uni(d, ell(q, (.029, -.024, .032), (.018, .022, .010), rotz(-.3)), .012)
        d = ote(d, np.linalg.norm(q - A(.029, -.032, .012), axis=1) - .0172, .005)
        d = ote(d, ell(q, (.0135, -.100, .000), (.0042, .010, .0050)), .003)
        d = uni(d, cone(V, (.082, -.126, .068), tuple(mon((0, .02, -.008))), .031, .030), .018)
        return np.maximum(d, -(q[:, 2] + .026 - .002 * np.cos(q[:, 0] * 90)) + 0 * q[:, 1]) if False else d
    Pt, Qt = sculpter(champ, (.05, -.28, .00), (.24, -.08, .16), .0028)
    q = loc(Pt)
    ct = unie(Pt, (.070, .235, .060))
    ct = teinte(ct, lis(.4, .75, bruit(Pt, 17, 2)) * .8, (.040, .140, .060))
    ct = teinte(ct, lis(-.012, -.026, q[:, 2]), (.62, .50, .22))
    ct = teinte(ct, gs(q, (.014, -.098, .000), (.007, .012, .007)), (.02, .03, .015))
    w = lis(.075, .115, Pt[:, 0])
    Tr.add(Piece('tete', Pt, Qt, ('ecaille', 150), col=ct, w=w))
    charn = mon((0, -.01, -.022))
    jaw = lambda V, c: autour(V, RT @ R3((1, 0, 0), 30 * c['bouche']) @ RT.T, charn).astype(F) if c['bouche'] else V

    def mach(V):
        z = loc(V)
        return cone(z * A(.75, 1, 1.4), (0, -.015, -.036), (0, -.080, -.036), .022, .012)
    Pm, Qm = sculpter(mach, (.07, -.27, .00), (.24, -.09, .09), .0028)
    Tr.add(Piece('machoire', Pm, Qm, ('ecaille', 170), col=teinte(unie(Pm, (.58, .46, .20)), lis(-.024, -.018, loc(Pm)[:, 2]), (.30, .05, .04)), local=jaw))
    dents = [cone_(mon((s * .010, -.080, -.020)), mon((s * .011, -.082, -.036)), .0030) for s in (1, -1)]
    Tr.add(Piece('dents', *joindre(dents), ('corne', .25), col=(.90, .85, .70)))
    cornes, ailerons = [], []
    for s in (1, -1):
        m = lambda p: mon(A(*p) * A(s, 1, 1))
        cornes.append(bouchons(*tube([m((.022, .012, .036)), m((.036, .040, .066)), m((.040, .072, .076)), m((.036, .096, .070))],
                                     [.011, .0085, .0055, .0012], 40, 12, anneaux=11, prof=.16), 12))
        Tr.add(Oeil(s, m((.0285, -.031, .0120)), .0158, 40, 6, iris=.66, peau=(.07, .19, .05), penche=-3,
                    couleurs=((.20, .055, .003), (.85, .45, .030))).pieces())
        ailerons += oreille(m((.040, .022, .006)), (s * .85, .45, .12), (s * .3, -.7, .65), .060, .045, (.06, .20, .06), (.55, .36, .10), s,
                            'oreille_g' if s < 0 else 'oreille_d', creux=.15, pointe=.9, n_poils=0)
    Tr.add(Piece('cornes', *joindre(cornes), ('corne', .3), col=(.70, .52, .26)))
    Tr.add(ailerons)
    # les pattes, posées sur le devant de la poutre, et leurs griffes
    ongles = []
    for nom, epaule, coude, main in (('pa', (.050, -.135, .040), (.085, -.178, .012), (.105, -.165, .000)),
                                     ('pb', (.000, -.135, .030), (.030, -.184, .004), (.052, -.170, -.006)),
                                     ('pc', (-.075, -.130, .030), (-.052, -.185, .012), (-.064, -.168, -.010))):
        pm = [bouchons(*tube([A(*epaule), A(*coude), A(*main)], [.024, .015, .012], 24, 14), 14)]
        for j in range(3):
            d = A((j - 1) * .017, -.006, -.020)
            bt = A(*main) + d
            pm.append(bouchons(*tube([A(*main), A(*main) + d * .55 + A(0, -.010, .004), bt], [.0095, .0070, .0050], 10, 9), 9))
            ongles.append(cone_(bt, bt + A((j - 1) * .005, .006, -.015), .0042))
        Pm_, Qm_ = joindre(pm)
        Tr.add(Piece(nom, Pm_, Qm_, ('ecaille', 150), col=(.066, .225, .058), w=0))
    Tr.add(Piece('griffes', *joindre(ongles), ('corne', .22), col=(.85, .74, .48), w=0))
    # les ailes repliées
    for nom, y0, k in (('aile_av', -.135, 1.), ('aile_ar', -.075, .85)):
        ep = A(-.005, y0, .095)
        doigts = [A(*d) * k for d in ((-.028, -.006, .092), (-.115, -.004, .088), (-.150, .004, .040), (-.130, .008, -.010))]
        coude = ep + A(-.018, 0, .052) * k
        bouts = [coude + (d - A(-.018, 0, .052) * k) for d in doigts]

        def vole(V, c, ep=ep):
            e = c.get('aile', 0.)
            if not e:
                return V
            r = V - ep
            d = np.linalg.norm(r, axis=1)
            r = r * (1 + .22 * e * lis(0, .12, d))[:, None]
            return (r @ (R3((1, 0, 0), -14 * e) @ R3((0, 1, 0), -30 * e)).T + ep).astype(F)
        os_ = [bouchons(*tube([ep, (ep + coude) / 2 + A(.004, 0, 0), coude], [.011, .008, .007], 12, 9), 9)]
        for b in bouts:
            os_.append(bouchons(*tube([coude, (coude + b) / 2 + A(0, 0, .010), b], [.0055, .0036, .0014], 16, 7), 7))
        os_.append(cone_(coude, coude + A(.012, 0, .018), .005))

        def voile(U, V, coude=coude, bouts=bouts, ep=ep):
            chefs = np.array(bouts + [ep + A(-.075, 0, -.022)])
            m = len(chefs) - 1
            s = np.clip(U * m, 0, m - 1e-4)
            j = s.astype(int)
            f = (s - j)[..., None]
            bord = chefs[j] * (1 - f) + chefs[j + 1] * f
            bord = bord + (coude - bord) * (.24 * np.sin(f[..., 0] * math.pi))[..., None]       # le feston
            p = coude + (bord - coude) * V[..., None]
            return p + A(0, 1, 0) * (.004 + .006 * np.sin(f[..., 0] * math.pi) * V)[..., None]
        Pv, Qv = grille(80, 14, voile)
        cvl = teinte(unie(Pv, (.30, .33, .075)), lis(.35, 1.0, np.repeat(np.linspace(0, 1, 14), 80)), (.115, .24, .065))
        Tr.add(Piece(nom + '_os', *joindre(os_), ('ecaille', 180), col=(.055, .19, .050), w=0, local=vole))
        Tr.add(Piece(nom, Pv, Qv, ('peau', .45, .4, .2), col=cvl, w=0, local=vole))
    nar = mon((.0135, -.103, .004))
    Tr.add(_fumee('fumee', nar, .13, .0045, 'fume', 2, w=1.))
    # l'anneau de fumée du bâillement
    a = np.linspace(0, TAU, 41)
    centre = mon((0, -.125, -.010))
    ring = [centre + A(math.cos(x), 0, math.sin(x)) * .016 for x in a]
    Pr, Qr = tube(ring, [.0045] * 2, 60, 8)

    def anneau(V, c):
        k = c.get('rond', 0.)
        if k <= 0 or k >= 1:
            return np.broadcast_to(nar, V.shape).astype(F) * 1.
        q = (V - centre) * (.35 + 1.15 * k) * (1 if k < .85 else max(.01, (1 - k) / .15))
        return (centre + q + A(.035 * k, -.02 * k, .13 * k)).astype(F)
    Tr.add(Piece('rond', Pr, Qr, ('fumee',), col=(.60, .62, .68), w=0, local=anneau, ombre=False))

    def etat(t, reve):
        if not reve:
            return dict(paup_g=.62, paup_d=.40, regard_x=10, regard_z=2, fume=.8, t=t)
        L = lambda *p: courbe(t, p)
        c = dict(paup_g=.5, paup_d=.5, paup_bas=.2, regard_x=6, regard_z=0)
        c['souffle'] = math.sin(t * TAU / 2.5)
        c['fume'] = L((0, .8), (.9, .6), (1.1, 0), (3.6, 0), (4.4, .8))
        baille = L((.7, 0), (1.5, 1), (2.1, 1), (2.45, 0))
        c['bouche'] = baille
        c['tangage'] = -17 * baille
        c['paup_g'] = c['paup_d'] = min(1, .5 + .55 * baille - .42 * L((2.6, 0), (2.9, 1), (4.0, 1), (4.5, 0)))
        c['rond'] = L((2.2, 0), (2.25, .04), (3.8, 1.0))
        c['aile'] = L((1.0, 0), (1.6, 1), (2.0, .75), (2.3, 1), (2.9, 0))
        c['queue'] = L((1.2, 0), (2.0, 1), (3.4, .8), (4.2, 0))
        c['lacet'] = L((2.8, 0), (3.2, -22), (4.2, -22), (4.8, 0))
        c['regard_x'] += L((2.7, 0), (3.0, -22), (4.2, -22), (4.6, 0))
        c['oreille_g'] = c['oreille_d'] = L((1.2, 0), (1.6, 20), (2.5, -8), (3.0, 0))
        return c
    Tr.etat = etat
    return Tr


CONSTRUCTEURS.update(lievre=lievre, mammouth=mammouth, truite=truite, dragon=dragon)
VUE.update(lievre=(14, 5), mammouth=(22, 5), truite=(-6, 5), dragon=(8, 8))
INSTANTS.update(lievre=(.09, .35, .45, .58, .72, .86), mammouth=(.12, .23, .32, .45, .55, .8),
                truite=(.08, .18, .38, .46, .56, .86), dragon=(.14, .30, .40, .52, .66, .82))


def construire(nom):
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
