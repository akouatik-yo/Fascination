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
                      grille, gs, joindre, laiton_plaque, miroir, pelage, R3, sculpter, teinte, tube, unie)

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
        Tr.add(Oeil(s, mon((s * .0555, -.0655, .020)), .0232, 38, 2, iris=.66, cils=.8, tete=(P, col), poil=420, mat=('peau', .55, .45),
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
        Tr.add(Oeil(s, mon((s * .0535, -.0600, .020)), .0262, 38, 0, iris=.58, cils=1.1, penche=4, tete=(P, col), poil=320, mat=('peau', .5, .35),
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
        Tr.add(Oeil(s, mon((s * .0425, -.0375, .0160)), .0182, 46, 2, iris=.70, cils=.8, tete=(P, col), poil=380, mat=('peau', .6, .35),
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
        Tr.add(Oeil(s, H + A(s * .051, -.085, .004), .0258, 27, -2, iris=.72, cils=.9, tete=(P, col * .8), poil=420, mat=('peau', .7, .4),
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
        uo, vo = u.astype(F), v.astype(F)

        def ondule(V, c, uo=uo, vo=vo, ample=.020 if nom == 'caudale' else .013):
            k = c.get('nage', 0.)
            if k:                      # l'onde court de la racine au bord, et d'un rayon à l'autre
                ph = TAU * 1.5 * c['t'] - 4.2 * vo - 5.5 * uo
                V = (V + A(0, -1, 0) * (k * ample * vo ** 1.2 * np.sin(ph))[:, None]
                     + A(0, 0, 1) * (k * ample * .35 * vo ** 2 * np.cos(ph))[:, None]).astype(F)
            return queue_(V, c)
        return Piece(nom, Pf, Qf, ('peau', .3, .25, .5), col=cf, w=1 - lis(-.16, .02, Pf[:, 0]), local=ondule)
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
    Tr.add(Oeil(-1, yeux_[0], .027, 16, 4, iris=.50, penche=-20, ouv=46, tete=(P, col), poil=500, mat=('peau', .55, .4),
                couleurs=((.08, .028, .004), (.62, .30, .030))).pieces())
    Tr.add(Oeil(1, yeux_[1], .020, 35, 24, iris=.50, ouv=46, tete=(P, col), poil=260, mat=('peau', .55, .4),
                couleurs=((.08, .028, .004), (.62, .30, .030))).pieces())

    def etat(t, reve):
        base = dict(paup_g=.46, paup_d=.46, sourcil=-1.0, regard_x=-6, regard_z=-4, t=t)
        if not reve:
            return dict(base, paup_g=.36, regard_x=14, paup_bas=.2)
        L = lambda *p: courbe(t, p)
        c = dict(base, nage=1.)
        toise = L((.2, 0), (.5, 1), (1.0, 1), (1.3, 0))
        c['regard_x'] += 22 * toise
        c['paup_g'] = c['paup_d'] = .46 - .1 * toise
        snob = L((1.1, 0), (1.5, 1), (2.7, 1), (3.1, 0))
        c['roulis'] = 20 * snob
        c['lacet'] = 22 * snob
        c['paup_g'] = c['paup_d'] = min(1, c['paup_g'] + .6 * snob - .75 * L((2.1, 0), (2.25, 1), (2.45, 1), (2.6, 0)))
        c['queue'] = .55 * L((1.6, 0), (1.85, 1), (1.98, -.1), (2.15, .85), (2.3, 0))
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
        Tr.add(Oeil(s, m((.0285, -.031, .0120)), .0158, 40, 6, iris=.66, penche=-3, tete=(Pt, ct), mat=('ecaille', 150),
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


# ================================================================ lot 2

def _plume(pied, sens, face, forme='rectrice', L=.18, W=.03, courbe_=.03, graine=0, nb=40, lache=.25):
    """Une plume du cochon-dinde posée où l'on veut : pied, sens vers la pointe, face visible."""
    import cochon_dinde_plumes as U
    P, Q, uv, brin = U.plume(forme, L, W, nb=nb, seg=3, courbe=courbe_, lache=lache, graine=graine, rachis=L * .006, fentes=3)
    y = unit(A(*sens))
    z = A(*face)
    z = unit(z - y * (z @ y))
    x = np.cross(y, z)
    V = (P[:, :1] * x + P[:, 1:2] * y + P[:, 2:] * z + A(*pied)).astype(F)
    return V, Q, uv


def _plumes(nom, liste, teinte_, w=0, local=None, mat=('peau', .55, .2)):
    """liste = [(P, Q, uv)] ; teinte_(u, v) -> couleurs."""
    P, Q = joindre([(p, q) for p, q, _ in liste])
    uv = np.concatenate([u for _, _, u in liste])
    return Piece(nom, P, Q, mat, col=teinte_(uv[:, 0], uv[:, 1]), w=w, local=local)


def _tore(c, R, r, M=None, n=72, k=12, ry=None):
    a = np.linspace(0, TAU, n + 1)
    q = np.stack([np.cos(a) * R, np.zeros(n + 1), np.sin(a) * (ry or R)], -1).astype(F)
    if M is not None:
        q = q @ M.T
    return tube(q + A(*c), [r, r], n, k)


# ---------------------------------------------------------------- 7. l'écusson vide

def ecusson_vide():
    Tr = Trophee('ecusson', pivot=(0, -.02, -.02), duree=5.)
    Tr.add(ecusson('blason', .40, .52, (0, 0, 0), 'acajou'))
    y0 = -.0335
    trous, rond = [], []
    for s in (1, -1):
        c = A(s * .072, y0, .070)
        trous.append(ellipsoide(c, (.0085, .0025, .0085), nu=16, nv=8))
        rond.append(_tore(c + A(0, -.001, 0), .0105, .0024, n=24, k=8))
    Tr.add(Piece('trous', *joindre(trous), ('uni', (.002, .001, .001), .9), w=0))
    Tr.add(Piece('rondelles', *joindre(rond), ('laiton', .45), w=0))
    # les griffures : le bois clair sous le vernis
    g = np.random.default_rng(2)
    grif = []
    for cx, cz, ang, n, L in ((-.055, .125, -62, 3, .085), (.060, -.040, -58, 4, .105), (-.070, -.055, -35, 3, .055)):
        a = math.radians(ang)
        d = A(math.cos(a), 0, math.sin(a))
        o = A(-math.sin(a), 0, math.cos(a))
        for i in range(n):
            c = A(cx, y0 + .0006, cz) + o * (i - (n - 1) / 2) * .015 + d * g.uniform(-.008, .008)
            l = L * g.uniform(.7, 1.05)
            pts = [c - d * l / 2, c - d * l / 6 + o * .003, c + d * l / 6 + o * .004, c + d * l / 2]
            grif.append(tube([A(*p) for p in pts], [.0002, .0019, .0022, .0004], 20, 6))
    Tr.add(Piece('griffures', *joindre(grif), ('peau', .6, .3), col=(.50, .27, .11), w=0))

    # une touffe de poils roux, restée prise dans un trou de vis
    n = 260
    t = np.linspace(0, 1, 5, dtype=F)[None, :, None]
    r0 = A(.072, y0 - .002, .066) + g.normal(0, .003, (n, 3)).astype(F)
    d = unit(A(.35, -.35, -.85) + g.normal(0, .30, (n, 3))).astype(F)
    tf = r0[:, None] + d[:, None] * (g.uniform(.02, .055, n)[:, None, None]) * t + A(0, 0, -.018) * t ** 2
    roux = A(.55, .13, .018)
    ray = .0004 * (1 - .85 * t[0, :, 0])[None] * np.ones((n, 1), F)
    Tr.add(Poils('touffe', tf.astype(F), ray, np.clip(roux * g.uniform(.7, 1.6, n)[:, None], 0, 1), np.zeros(n), rug=.3))

    # ---- le locataire : il remonte du bois comme de l'eau
    H = A(0, -.105, .005)
    CACHE_ = .175

    def sorti(V, c, point=(0, .03, -.01)):
        k = c.get('coucou', 0.)
        if k <= 0:
            return np.broadcast_to(A(*point), V.shape).astype(F) * 1.
        return (V + A(0, CACHE_ * (1 - k), -.03 * (1 - k))).astype(F)

    def champ(P):
        Q = P - H
        Q[:, 0] = np.abs(Q[:, 0])
        d = ell(Q, (0, .008, .004), (.064, .058, .056))
        d = uni(d, ell(Q, (.032, -.020, -.020), (.040, .036, .030)), .022)
        d = uni(d, cone(Q, (0, -.030, -.010), (0, -.068, -.020), .028, .013), .018)
        d = ote(d, np.linalg.norm(Q - A(.028, -.045, .010), axis=1) - .0188, .006)
        d = uni(d, cone(P, (0, -.085, -.020), (0, .05, -.035), .050, .062), .025)
        return d
    P, Q = sculpter(miroir(champ), (-.11, -.20, -.11), (.11, .08, .09), .0032)
    q = P - H
    col = unie(P, (.52, .125, .016))
    col = teinte(col, gs(q, (.028, -.050, -.028), (.036, .040, .024)) * 1.4, (.82, .72, .56))
    col = teinte(col, gs(q, (0, -.065, -.030), (.026, .03, .02), False) * 1.3, (.85, .76, .60))
    col = teinte(col, gs(q, (.030, -.046, .012), (.026, .026, .028)) * .7, (.70, .30, .07))
    w = 1 - lis(-.06, .02, P[:, 1])
    Tr.add(Piece('tete', P, Q, ('peau', .6, .35), col=col, w=w, local=sorti))
    nez_ = H + A(0, -.078, -.018)
    Tr.add(pelage(P, Q, col, 15000, lambda p: .017 - .009 * lis(-.14, -.18, p[:, 1]) + .016 * gs(p - H, (.065, -.01, -.022), (.02, .03, .02)),
                  T.peigne_depuis(tuple(nez_), .35, .2), leve=22, touffe=.6, retombe=.1, w=w, local=sorti, rayon=.00036,
                  dens=lambda p, n: (p[:, 1] < -.02) * (np.linalg.norm(p - nez_, axis=1) > .012)))
    Tr.add(Piece('truffe', *ellipsoide(H + A(0, -.076, -.016), (.012, .009, .0085)), ('peau', .25, .4, .4), col=(.02, .01, .01), w=1, local=sorti))
    bouche_ = joindre([tube([H + A(*p) for p in ((0, -.075, -.024), (0, -.071, -.034))], [.0011, .0011], 5, 5),
                       tube([H + A(*p) for p in ((-.016, -.063, -.033), (0, -.071, -.034), (.016, -.063, -.033))], [.0005, .0014, .0005], 14, 5)])
    Tr.add(Piece('bouche', *bouche_, ('peau', .4, .3), col=(.08, .02, .015), w=1, local=sorti))
    m = moustaches('moustaches', tuple(H + A(.018, -.062, -.026)), (1, -.4, .05), .07, 8, r=.0004)
    m.local = sorti
    Tr.add(m)
    for s in (1, -1):
        Tr.add(Oeil(s, H + A(s * .028, -.043, .011), .0172, 26, 2, iris=.70, cils=.8, local=sorti, peau=(.50, .145, .024), poil=380,
                    mat=('peau', .6, .35), couleurs=((.16, .052, .006), (.78, .36, .035))).pieces())
        for p in oreille(H + A(s * .040, .004, .040), (s * .58, .05, .82), (s * .1, -1, .12), .085, .062, (.50, .11, .014), (.75, .45, .34), s,
                         'oreille_g' if s < 0 else 'oreille_d', pointe=.9, lon=.012, n_poils=600, graine=51 + s):
            anc = p.local
            p.local = (lambda V, c, anc=anc: sorti(anc(V, c), c))
            Tr.add(p)
        # le pinceau noir au bout des oreilles
        bout = H + A(s * .089, .007, .110)
        k = 90
        t5 = np.linspace(0, 1, 4, dtype=F)[None, :, None]
        pp = bout[None, None] - A(s * .008, 0, .012) + (unit(A(s * .5, 0, .85) + g.normal(0, .25, (k, 3))).astype(F) * g.uniform(.012, .03, k)[:, None].astype(F))[:, None] * t5
        Tr.add(Poils('pinceau%+d' % s, pp.astype(F), .0004 * (1 - .8 * t5[0, :, 0])[None] * np.ones((k, 1), F), np.tile(A(.012, .006, .004), (k, 1)), np.ones(k), local=sorti))
    # les deux pattes, agrippées au rebord du bois
    pattes = []
    for s in (1, -1):
        base = A(s * .055, -.050, -.080)
        pattes.append(ellipsoide(base + A(0, -.006, .002), (.021, .019, .015), nu=18, nv=12))
        for j in (-1, 0, 1):
            pattes.append(ellipsoide(base + A(j * .012, -.020, -.006), (.0068, .0095, .0068), nu=10, nv=8))
    Pp, Qp = joindre(pattes)
    Tr.add(Piece('pattes', Pp, Qp, ('peau', .6, .4), col=(.46, .11, .016), w=0, local=sorti))
    Tr.add(pelage(Pp, Qp, unie(Pp, (.52, .125, .016)), 1600, lambda p: .010, lambda p, n: unit(np.tile(A(0, -1, -.5), (len(p), 1))),
                  leve=25, touffe=.4, retombe=0, w=0, local=sorti, rayon=.0003, graine=61, nom='poils_pattes'))

    # la queue en panache : au repos son bout dépasse, juste un peu (le détail qui trahit)
    def chemin(c):
        k = c.get('queue', 0.)
        bat = c.get('bat', 0.)
        cache_ = [(.06, -.010, -.10), (.11, -.012, -.15), (.160, -.014, -.175), (.197, -.016, -.170), (.222, -.018, -.150)]
        dehors = [(.08, -.020, -.12), (.165, -.075, -.17), (.245, -.100, -.13), (.255, -.105, -.035), (.215, -.100, .035)]
        pts = [A(*a) + (A(*b) - A(*a)) * k for a, b in zip(cache_, dehors)]
        return np.array([p + A(.035, 0, .015) * bat * (i / 4) ** 2 for i, p in enumerate(pts)], F)
    Se = Serpent(chemin, [.006, .016, .022, .020, .004], 40, ('queue', 'bat'))
    Pq, Qq = Se.maille(16)
    i = Se.anneaux_de(16)
    cq = teinte(unie(Pq, (.50, .12, .015)), lis(.78, .86, i / 39), (.84, .74, .58))
    Tr.add(Piece('queue', Pq, Qq, ('peau', .7, .3), col=cq, w=0, local=Se.local(Pq, i=i)))
    pq = pelage(Pq[:-2], Qq[:len(Qq) - 32], cq[:-2], 3200, lambda p: .030, lambda p, n: unit(np.gradient(Se.rep[0], axis=0)[Se.accrocher(p)[0]]),
                leve=30, touffe=.5, retombe=.05, w=0, rayon=.00048, graine=63, nom='panache', dens=None)
    pq.local = Se.local(pq.pts, k=pq.pts.shape[1])
    Tr.add(pq)
    # l'onde : le bois fait des ronds quand il passe
    Po, Qo = _tore((0, y0 - .001, -.005), 1., .012, n=96, k=8)

    def onde(V, c):
        k = c.get('onde', 0.)
        if k <= 0 or k >= 1:
            return np.broadcast_to(A(0, .02, 0), V.shape).astype(F) * 1.
        cc = A(0, y0 - .001, -.005)
        a = V - cc
        rad = unit(a * A(1, 0, 1))
        axe_ = rad * 1.0
        tube_ = a - axe_
        return (cc + axe_ * (.05 + .10 * k) * A(1, 0, 1.15) + tube_ * .35 * math.sin(math.pi * k)).astype(F)
    Tr.add(Piece('onde', Po, Qo, ('bois', 'chene'), w=0, local=onde))

    def etat(t, reve):
        if not reve:
            return dict(coucou=0., queue=0., t=t)
        L = lambda *p: courbe(t, p)
        c = dict(paup_g=.30, paup_d=.30, paup_bas=.15, sourcil=.2, regard_x=0, regard_z=0)
        # le bout de la queue sort d'abord, puis le panache ; puis lui
        c['queue'] = L((.15, 0), (.8, 1), (3.9, 1), (4.45, 0))
        c['bat'] = math.sin(t * TAU * 1.1) * c['queue']
        c['coucou'] = L((.5, 0), (.75, .45), (.95, .40), (1.45, 1), (3.45, 1), (3.65, 1.06), (3.95, 0))
        c['onde'] = L((.45, 0), (1.5, 1)) if t < 2.5 else L((3.75, 0), (4.5, 1))
        c['regard_x'] = L((1.4, 0), (1.6, -28), (2.0, -28), (2.25, 28), (2.6, 28), (2.85, 0))
        c['lacet'] = L((1.4, 0), (1.7, -22), (2.05, -22), (2.35, 22), (2.65, 22), (2.9, 0))
        surpris = L((2.95, 0), (3.1, 1), (3.5, 1), (3.7, 0))                # on l'a vu
        c['paup_g'] = c['paup_d'] = min(1, max(0, .30 - .26 * surpris + .85 * (clin(t, 1.55, .09) + clin(t, 2.95, .07))))
        c['sourcil'] = .2 + .8 * surpris
        c['oreille_g'] = c['oreille_d'] = L((1.0, 30), (1.5, 0), (2.9, 0), (3.1, -14), (3.6, -14), (3.8, 40))
        c['tangage'] = -6 * surpris
        return c
    Tr.etat = etat
    return Tr


# ---------------------------------------------------------------- 8. l'autruche-zèbre

def autruche():
    Tr = Trophee('autruche', pivot=(0, 0, 0), duree=4.5)
    Tr.add(ecusson('blason', .50, .58, (0, 0, -.02), 'chene', plaque=False))
    Tr.add(laiton_plaque(A(0, -.034, -.255), .15, .044))
    Tr.add(Piece('col_bois', *_tore((0, -.036, .02), .118, .022, n=72, k=14, ry=.130), ('bois', 'noyer'), w=0))
    Tr.add(Piece('ombre', *ellipsoide((0, -.030, .02), (.112, .006, .124)), ('uni', (.002, .001, .001), 1.), w=0))
    G = A(0, -.04, .02)                                      # le trou

    def rentre(V, c):
        """Le derrière : il recule dans le mur, se dandine."""
        r = c.get('rentre', 0.)
        dand = c.get('dandine', 0.)
        if dand:
            V = autour(V, R3((0, 1, 0), dand * 9), tuple(G))
            V = autour(V, R3((0, 0, 1), dand * 5), tuple(G))
        if r:
            V = V + A(0, .10 * r, 0)
        return V.astype(F)

    def champ(P):
        Q = P.copy()
        Q[:, 0] = np.abs(Q[:, 0])
        d = cone(P, (0, .02, .02), (0, -.13, .005), .100, .115)
        d = uni(d, ell(P, (0, -.17, .000), (.115, .115, .108)), .05)
        d = uni(d, ell(Q, (.052, -.20, -.015), (.068, .080, .085)), .03)
        d = uni(d, cone(Q, (.062, -.19, -.05), (.070, -.185, -.135), .052, .030), .035)
        return d
    P, Q = sculpter(champ, (-.17, -.31, -.18), (.17, .04, .14), .0048)

    def raies(p):
        v = p[:, 1] * 1.0 + p[:, 2] * .55 + .022 * np.sin(p[:, 0] * 26) + .012 * np.sin(p[:, 2] * 40)
        bas = p[:, 2] < -.075
        v = np.where(bas, p[:, 2] * 1.5 + .006 * np.sin(p[:, 0] * 60), v)
        return lis(-.25, .25, np.sin(v * TAU / .056))
    blanc, noir = A(.80, .74, .62), A(.018, .012, .010)
    col = (noir + (blanc - noir) * raies(P)[:, None]).astype(F)
    Tr.add(Piece('croupe', P, Q, ('peau', .65, .3), col=col, w=0, local=rentre))
    Tr.add(pelage(P, Q, col, 17000, lambda p: .014, lambda p, n: unit(np.tile(A(0, -.5, -1), (len(p), 1))), leve=14, touffe=.35, retombe=.05,
                  w=0, local=rentre, rayon=.00045, vari=.08, dens=lambda p, n: (p[:, 1] < -.03) * 1.))
    # les pattes : longues, rayées, trois doigts ; elles pendent et pédalent
    for s, nom in ((1, 'd'), (-1, 'g')):
        hanche = A(s * .068, -.185, -.125)
        pts = [hanche, A(s * .080, -.150, -.255), A(s * .078, -.178, -.330), A(s * .082, -.188, -.430)]
        Pt, Qt = tube(pts, [.030, .019, .0165, .0125, .0135], 90, 16, prof=.05, anneaux=24)
        pied = pts[-1]
        morceaux = [(Pt, Qt), ellipsoide(pts[1], (.022,) * 3, nu=14, nv=10), ellipsoide(pied, (.019, .022, .015), nu=14, nv=10)]
        ongles = []
        for j, (dx, dy) in enumerate(((0, -1), (.75, -.6), (-.7, -.55))):
            bt = pied + A(dx * .055, dy * .062, -.030)
            morceaux.append(bouchons(*tube([pied, pied + A(dx * .030, dy * .034, -.010), bt], [.012, .0095, .007], 20, 9, prof=.08, anneaux=5), 9))
            ongles.append(cone_(bt, bt + A(dx * .016, dy * .018, -.014), .0065))
        Pm, Qm = joindre(morceaux)
        cm = (noir + (blanc - noir) * lis(-.2, .2, np.sin(Pm[:, 2] * TAU / .040))[:, None]).astype(F)
        cm = teinte(cm, lis(-.40, -.425, Pm[:, 2]), (.35, .27, .19))

        def jambe(V, c, s=s, hanche=hanche, nom=nom):
            a = c.get('patte_' + nom, 0.)
            if a:
                k = lis(-.13, -.30, V[:, 2])
                V = K.tourne(V, (1, 0, 0), np.radians(-34 * a) * (.45 + .55 * k), tuple(hanche)).astype(F)
            return rentre(V, c)
        Tr.add(Piece('patte' + nom, Pm, Qm, ('peau', .55, .45), col=cm, w=0, local=jambe))
        Po, Qo = joindre(ongles)
        Tr.add(Piece('ongles' + nom, Po, Qo, ('corne', .3), col=(.05, .03, .02), w=0, local=jambe))
    # le panache
    g = np.random.default_rng(14)
    liste = []
    base = A(0, -.215, .065)
    for i in range(44):
        a = g.uniform(-1.35, 1.35)
        e = g.uniform(-.25, 1.25)
        d = A(math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e) * .75, math.sin(e) + .25)
        p0 = base + A(math.sin(a) * .05, g.uniform(-.015, .03), g.uniform(-.02, .025))
        liste.append(_plume(p0, d, (0, -.5, .8), 'rectrice', g.uniform(.12, .20), g.uniform(.028, .040), g.uniform(.04, .09), i % 7, 34, .5))

    def teinte_pl(u, v):
        c = unie(u[:, None] * np.ones((1, 3), F), (.014, .011, .012))
        return teinte(c, lis(.72, .98, v), (.30, .28, .30))

    def panache(V, c):
        o = c.get('panache', 0.)
        if o:
            r = V - base
            d = np.linalg.norm(r, axis=1)
            V = (base + r * (1 + .10 * o * lis(0, .1, d))[:, None] + A(0, 0, 1) * (.07 * o * lis(.02, .18, d))[:, None]).astype(F)
        return rentre(V, c)
    Tr.add(_plumes('panache', liste, teinte_pl, local=panache, mat=('peau', .5, .1)))
    # ---- la tête, qui ressort ailleurs
    S0 = A(.085, -.005, .215)                                # le second passage, dans le haut du bois

    def chemin(c):
        k = max(.001, c.get('coucou', 0.))
        pts = [(.085, .040, .215), (.130, -.080, .295), (.165, -.140, .400), (.150, -.185, .505)]
        return np.array([S0 + (A(*p) - S0) * k for p in pts], F)

    class _S(Serpent):
        pass
    plein = dict(T.REPOS, coucou=1.)
    Se = Serpent(lambda c: chemin(c if c is not T.REPOS else plein), [.032, .025, .024, .027], 60, ('coucou',))
    Pn, Qn = Se.maille(18)
    cache_ = lambda V, c: V if c.get('coucou', 0.) > .02 else np.broadcast_to(S0 + A(0, .05, 0), V.shape).astype(F) * 1.
    cn = (noir + (blanc - noir) * lis(-.2, .2, np.sin(Se.anneaux_de(18) / 59 * TAU * 7))[:, None]).astype(F)
    Tr.add(Piece('cou', Pn, Qn, ('peau', .65, .3), col=cn, w=0, local=Se.local(Pn, apres=cache_, i=Se.anneaux_de(18))))
    H = A(.150, -.200, .522)
    GROS = 2.1

    def tete_(V, c):
        k = c.get('coucou', 0.)
        if k <= .02:
            return np.broadcast_to(S0 + A(0, .05, 0), V.shape).astype(F) * 1.
        sh = (S0 - H) * (1 - min(1, k))
        q = (V - H) * min(1., k * 1.4) * GROS
        if c.get('penche', 0.):
            q = q @ R3((0, 1, 0), c['penche']).T
        return (H + q + sh).astype(F)
    yeux_a = A(.022, -.031, .011)

    def crane(V):
        Z = V - H
        Z[:, 0] = np.abs(Z[:, 0])
        d = ell(Z, (0, 0, 0), (.040, .043, .038))
        d = uni(d, cone(Z, (0, -.020, -.008), (0, -.040, -.012), .022, .017), .012)
        return ote(d, np.linalg.norm(Z - yeux_a, axis=1) - .0158, .004)
    Pt, Qt = sculpter(crane, tuple(H - .06), tuple(H + .06), .0026)
    ct = unie(Pt, (.46, .34, .26))
    Tr.add(Piece('tete', Pt, Qt, ('peau', .6, .45), col=ct, w=0, local=tete_))
    bec_h = bouchons(*tube([H + A(0, -.030, -.002), H + A(0, -.062, -.010), H + A(0, -.092, -.016)], [.021, .014, .006], 24, 16), 16)
    bec_b = bouchons(*tube([H + A(0, -.028, -.018), H + A(0, -.058, -.022), H + A(0, -.082, -.024)], [.014, .009, .004], 20, 14), 14)
    Tr.add(Piece('bec', *bec_h, ('corne', .3), col=(.62, .30, .06), w=0, local=tete_))
    charn = H + A(0, -.03, -.015)

    def bas(V, c):
        if c.get('bouche', 0.):
            V = autour(V, R3((1, 0, 0), 24 * c['bouche']), tuple(charn)).astype(F)
        return tete_(V, c)
    Tr.add(Piece('bec_bas', *bec_b, ('corne', .3), col=(.50, .22, .045), w=0, local=bas))
    for s in (1, -1):
        Tr.add(Oeil(s, H + yeux_a * A(s, 1, 1), .0146, 34, 4, iris=.70, cils=1.4, local=tete_, w=0, poil=260, mat=('peau', .6, .45),
                    peau=(.44, .32, .24), couleurs=((.16, .052, .006), (.78, .36, .035))).pieces())
    n = 160
    t = np.linspace(0, 1, 6, dtype=F)[None, :, None]
    r0 = H + A(0, .004, .034) + g.normal(0, .008, (n, 3)).astype(F) * A(1, 1, .3)
    d = unit(A(0, 0, 1) + g.normal(0, .5, (n, 3))).astype(F)
    tp = r0[:, None] + d[:, None] * g.uniform(.02, .06, n)[:, None, None].astype(F) * t + A(0, -.015, -.012) * t ** 2
    Tr.add(Poils('houppe', tp.astype(F), .00045 * (1 - .85 * t[0, :, 0])[None] * np.ones((n, 1), F), np.tile(A(.07, .05, .045), (n, 1)),
                 np.zeros(n), local=tete_))

    def etat(t, reve):
        if not reve:
            return dict(t=t)
        L = lambda *p: courbe(t, p)
        c = dict(paup_g=.30, paup_d=.30, regard_x=0, regard_z=0, sourcil=.3)
        ped = L((0, 0), (.25, 1), (1.3, 1), (1.6, 0))
        c['patte_d'] = ped * math.sin(t * TAU * 1.9)
        c['patte_g'] = -ped * math.sin(t * TAU * 1.9)
        c['dandine'] = ped * math.sin(t * TAU * .95)
        c['coucou'] = L((1.35, 0), (1.9, 1.05), (2.05, 1), (3.4, 1), (3.62, 0))
        c['rentre'] = L((3.55, 0), (3.8, 1), (4.1, 1), (4.45, 0))
        c['panache'] = L((1.4, 0), (1.8, 1), (3.3, .8), (3.55, 1.2), (4.3, 0))
        c['penche'] = L((1.9, 0), (2.2, -24), (2.7, -24), (2.95, 18), (3.3, 18))
        c['regard_x'] = L((2.0, 0), (2.25, -20), (2.6, 14), (2.9, 0))
        c['paup_g'] = c['paup_d'] = min(1, max(-.1, .30 + .75 * clin(t, 2.45, .1) + .75 * clin(t, 2.75, .08) - .28 * L((2.95, 0), (3.1, 1), (3.5, 1))))
        c['bouche'] = L((3.0, 0), (3.15, 1), (3.4, .8), (3.55, 0))
        c['sourcil'] = .3 + .7 * L((3.0, 0), (3.15, 1))
        return c
    Tr.etat = etat
    return Tr


# ---------------------------------------------------------------- 9. le morse aux moustaches cirées

def morse():
    Tr = Trophee('morse', pivot=(0, -.07, -.02), duree=5.)
    Tr.add(ecusson('festonne', .52, .60, (0, 0, -.05), 'noyer'))
    H = A(0, -.195, .055)

    def champ(P):
        Q = P - H
        d = ell(Q, (0, .02, .025), (.105, .088, .095))
        d = uni(d, ell(Q, (.046, -.060, -.032), (.060, .054, .047)), .030)       # les babines
        d = uni(d, ell(Q, (0, -.055, -.080), (.045, .045, .036)), .030)           # le menton
        d = uni(d, ell(Q, (0, -.082, .010), (.040, .034, .028)), .018)            # le nez
        d = uni(d, ell(Q, (.046, -.064, .062), (.040, .026, .018), rotz(-.3)), .02)
        d = ote(d, np.linalg.norm(Q - A(.046, -.072, .034), axis=1) - .0215, .007)
        d = ote(d, ell(Q, (.016, -.115, .016), (.006, .014, .008), roty(-.5)), .004)
        n = cone(P, (0, .012, -.16), (0, -.12, -.01), .155, .112)
        d = uni(d, n, .05)
        for k, z in enumerate((-.10, -.135, -.17)):                               # les bourrelets
            d = d + .0045 * np.exp(-((P[:, 2] - z + .25 * P[:, 0] ** 2) / .007) ** 2)
        return np.maximum(d, P[:, 1] + .030)
    P, Q = sculpter(miroir(champ), (-.18, -.36, -.30), (.18, -.02, .20), .0052)
    col = unie(P, (.255, .125, .062))
    col = teinte(col, lis(.4, .75, bruit(P, 11, 21)) * .7, (.17, .080, .042))
    col = teinte(col, gs(P - H, (.046, -.108, -.034), (.060, .045, .045)) * 1.2, (.50, .31, .18))
    col = teinte(col, gs(P - H, (0, -.115, .014), (.032, .025, .024), False) * 1.3, (.10, .045, .035))
    w = lis(.065, .18, -P[:, 1])
    Tr.add(Piece('tete', P, Q, ('peau', .6, .5), col=col, w=w))
    nez_ = H + A(0, -.118, .012)
    Tr.add(pelage(P, Q, col, 26000, lambda p: .016 - .006 * lis(-.25, -.30, p[:, 1]), T.peigne_depuis(tuple(nez_), .8, .3), leve=18, touffe=.5,
                  retombe=.2, w=w, rayon=.00045, dens=lambda p, n: (p[:, 1] < -.036) * (np.linalg.norm((p - nez_) * A(1, 1, 1.2), axis=1) > .036)))
    for s in (1, -1):
        Tr.add(Oeil(s, H + A(s * .045, -.070, .033), .0200, 25, 2, iris=.70, cils=.8, tete=(P, col), poil=340, mat=('peau', .6, .5),
                    couleurs=((.04, .015, .004), (.28, .12, .02))).pieces())
    # les sourcils en brosse
    g = np.random.default_rng(31)
    t = np.linspace(0, 1, 7, dtype=F)[None, :, None]
    for s in (1, -1):
        n = 280
        r0 = H + np.stack([s * (.048 + g.uniform(-.028, .028, n)), -.096 + g.normal(0, .004, n), .070 + g.normal(0, .004, n)], -1).astype(F)
        d = unit(A(s * .85, -.35, .35) + g.normal(0, .18, (n, 3))).astype(F)
        pp = r0[:, None] + d[:, None] * g.uniform(.025, .055, n)[:, None, None].astype(F) * t + A(0, 0, -.018) * t ** 2
        Tr.add(Poils('sourcil%+d' % s, pp.astype(F), .0005 * (1 - .8 * t[0, :, 0])[None] * np.ones((n, 1), F),
                     np.clip(A(.62, .46, .28) * g.uniform(.8, 1.25, n)[:, None], 0, 1), np.ones(n), local=lambda V, c: (V + A(0, 0, .010) * c.get('hausse', 0.)).astype(F)))
    # les moustaches : deux grands crocs cirés
    for s in (1, -1):
        racine = H + A(s * .012, -.118, -.012)

        def chemin(c, s=s, racine=racine):
            k = c.get('croc', 0.)
            pts = [(0, 0, 0), (s * .050, -.022, -.022), (s * .110, -.004, -.034), (s * .165, .018, -.008), (s * .186, .020, .040),
                   (s * .160, .016, .068), (s * .140, .016, .048)]
            out = []
            for i, p in enumerate(pts):
                u = i / 6
                out.append(racine + A(*p) + A(-s * .02 * k, 0, .055 * k) * u ** 2)
            return np.array(out, F)
        Se = Serpent(chemin, [.020, .023, .017, .011, .0065, .004, .002], 60, ('croc',))
        n, k = 420, 16
        p, tg, N, B = Se.rep
        a = g.uniform(0, TAU, n)[:, None]
        rr = np.sqrt(g.random(n))[:, None]
        u0 = g.uniform(0, .12, n)
        u1 = g.uniform(.68, 1.0, n)
        ii = ((u0[:, None] + (u1 - u0)[:, None] * np.linspace(0, 1, k)[None]) * (Se.n - 1)).astype(int)
        off = (rr * Se.r[ii] * np.cos(a))[..., None] * N[ii] + (rr * Se.r[ii] * np.sin(a))[..., None] * B[ii]
        pts = (p[ii] + off).astype(F)
        m = Poils('moustache%+d' % s, pts, .0006 * (1 - .6 * np.linspace(0, 1, k) ** 3)[None] * np.ones((n, 1), F),
                  np.clip(A(.78, .60, .36) * g.uniform(.75, 1.25, n)[:, None], 0, 1), np.ones(n), rug=.22)
        m.local = Se.local(pts, i=ii.ravel())
        Tr.add(m)
    # les défenses
    ivoire = []
    for s in (1, -1):
        pts = [H + A(s * x, y, z) for x, y, z in ((.030, -.098, -.052), (.037, -.118, -.115), (.043, -.122, -.180), (.040, -.112, -.232))]
        ivoire.append(bouchons(*tube(pts, [.0175, .0155, .0115, .0028], 50, 16), 16))
    Tr.add(Piece('defenses', *joindre(ivoire), ('corne', .24), col=(.84, .70, .45), w=1))
    # le monocle et sa chaîne
    mc = H + A(.052, -.104, .035)
    incl = rotz(.30).astype(F)

    def tombe(V, c):
        k = c.get('monocle', 0.)
        if not k:
            return V
        att = H + A(.105, -.06, .035)
        V = autour(V, R3((0, 1, 0), -(72 * k + 10 * math.sin(c['t'] * 11) * k)), tuple(att))
        return (V + A(0, -.025 * min(1, k), 0)).astype(F)
    Tr.add(Piece('monocle', *_tore(mc, .029, .0034, incl, 48, 10), ('laiton', .16), w=1, local=tombe))

    def disque(U, V):
        a = U * TAU
        q = np.stack([np.cos(a) * V * .027, -.004 * (1 - V * V), np.sin(a) * V * .027], -1)
        return q @ incl.T + mc
    Tr.add(Piece('verre', *grille(40, 10, disque, True), ('cornee',), w=1, local=tombe, ombre=False))
    att = H + A(.120, -.040, -.075)
    perles = [ellipsoide((0, 0, 0), (.0028, .0028, .0036), nu=7, nv=5) for _ in range(46)]
    Pc, Qc = joindre(perles)
    mp = len(perles[0][0])

    def chaine(V, c):
        a = tombe((mc + A(.029, 0, 0))[None].astype(F), c)[0]
        u = np.linspace(0, 1, 46, dtype=F)[:, None]
        pos = a + (att - a) * u + A(.015, -.022, -.085) * np.sin(u * math.pi)
        return (np.repeat(pos, mp, 0) + V).astype(F)
    Tr.add(Piece('chaine', Pc, Qc, ('laiton', .2), w=1, local=chaine))

    def etat(t, reve):
        if not reve:
            return dict(lacet=-12, tangage=-9, paup_g=.30, paup_d=.55, sourcil=.0, regard_x=10, regard_z=-6, t=t)
        L = lambda *p: courbe(t, p)
        c = dict(lacet=-12, tangage=-9, paup_g=.42, paup_d=.42, sourcil=0, regard_x=6, regard_z=-4)
        renifle = L((.2, 0), (.4, 1), (.6, 0), (.75, 1), (.95, 0))
        c['croc'] = .35 * renifle + L((1.0, 0), (1.5, 1), (2.0, .2), (2.4, .9), (2.9, 0))
        c['hausse'] = .5 * renifle + L((1.0, 0), (1.4, 1), (2.6, .6), (2.75, -.6), (3.6, 0))
        c['tangage'] += L((.9, 0), (1.4, -8), (2.2, -6), (2.6, 12), (3.0, 8), (3.6, -4), (4.2, 0))
        c['monocle'] = L((2.45, 0), (2.75, 1.15), (2.95, .9), (3.1, 1), (3.9, 1), (4.4, 0))
        c['paup_g'] = c['paup_d'] = min(1, max(0, .42 - .30 * L((2.5, 0), (2.65, 1), (3.2, 1), (3.5, 0)) + .55 * L((3.5, 0), (3.8, 1), (4.6, 1), (4.9, 0))))
        c['regard_z'] += -20 * L((2.6, 0), (2.85, 1), (3.3, 1), (3.6, 0))
        c['regard_x'] += 16 * L((2.6, 0), (2.85, 1), (3.3, 1), (3.6, 0))
        c['lacet'] += L((1.0, 0), (1.5, 20), (2.2, 20), (2.7, 0))
        return c
    Tr.etat = etat
    return Tr


# ---------------------------------------------------------------- 10. le phacochère-papillon

def phacochere():
    Tr = Trophee('phacochere', pivot=(0, -.06, -.01), duree=4.5)
    Tr.add(ecusson('octogone', .44, .52, (0, 0, -.06), 'acajou'))
    H = A(0, -.215, .040)
    RT = rotx(math.radians(-5))

    def loc(P):
        return (P - H) @ RT

    def mon(q):
        return (np.asarray(q, F) @ RT.T + H).astype(F)

    def champ(P):
        Q = loc(P)
        d = ell(Q, (0, .012, .012), (.082, .078, .078))
        d = uni(d, ell(Q, (.042, -.020, -.032), (.055, .055, .045)), .03)
        d = uni(d, cone(Q, (0, -.04, -.005), (0, -.125, -.018), .056, .046), .03)
        d = uni(d, ell(Q, (0, -.138, -.018), (.056, .022, .044)), .012)          # le groin
        d = uni(d, ell(Q, (.068, -.045, -.020), (.020, .020, .018)), .012)        # les verrues
        d = uni(d, ell(Q, (.045, -.100, .012), (.012, .012, .012)), .008)
        d = uni(d, ell(Q, (.040, -.052, .052), (.030, .022, .015), rotz(-.3)), .016)
        d = ote(d, np.linalg.norm(Q - A(.040, -.064, .026), axis=1) - .0242, .007)
        d = ote(d, ell(Q, (.022, -.160, -.016), (.010, .022, .014), rotz(-.25)), .004)
        n = cone(P, (0, .012, -.14), (0, -.13, -.02), .128, .078)
        d = uni(d, n, .045)
        return np.maximum(d, P[:, 1] + .030)
    P, Q = sculpter(miroir(champ), (-.16, -.40, -.28), (.16, -.02, .15), .0048)
    q = loc(P)
    col = unie(P, (.165, .095, .062))
    col = teinte(col, lis(.4, .75, bruit(P, 12, 41)) * .7, (.095, .055, .040))
    col = teinte(col, gs(q, (.040, -.06, -.055), (.05, .06, .035)) * 1.2, (.45, .32, .20))
    groin = gs(q, (0, -.155, -.018), (.062, .030, .050), False)
    col = teinte(col, np.clip(groin * 2.2, 0, 1), (.55, .19, .15))
    w = lis(.065, .18, -P[:, 1])
    Tr.add(Piece('tete', P, Q, ('peau', .55, .55), col=col, w=w))
    nez_ = mon((0, -.165, -.018))
    yeux_ = [mon((s * .040, -.066, .026)) for s in (1, -1)]
    Tr.add(pelage(P, Q, col, 17000, lambda p: .026 - .017 * lis(-.27, -.33, p[:, 1]), T.peigne_depuis(tuple(nez_), .55, .3), leve=24, touffe=.7,
                  retombe=.15, w=w, rayon=.0005, vari=.25,
                  dens=lambda p, n: (p[:, 1] < -.036) * (np.linalg.norm(p - nez_, axis=1) > .066) *
                  (np.minimum(np.linalg.norm(p - yeux_[0], axis=1), np.linalg.norm(p - yeux_[1], axis=1)) > .033)))
    # la tignasse
    g = np.random.default_rng(43)
    n = 900
    t = np.linspace(0, 1, 6, dtype=F)[None, :, None]
    r0 = mon(np.stack([g.normal(0, .022, n), g.uniform(-.06, .04, n), .080 + g.normal(0, .005, n)], -1))
    d = unit(A(0, .1, 1) + g.normal(0, .45, (n, 3))).astype(F)
    pp = r0[:, None] + d[:, None] * g.uniform(.035, .085, n)[:, None, None].astype(F) * t + A(0, .01, -.02) * t ** 2
    Tr.add(Poils('tignasse', pp.astype(F), .00055 * (1 - .8 * t[0, :, 0])[None] * np.ones((n, 1), F),
                 np.clip(A(.13, .062, .030) * g.uniform(.6, 1.7, n)[:, None], 0, 1), np.ones(n)))
    for s in (1, -1):
        Tr.add(Oeil(s, mon((s * .0390, -.064, .027)), .0235, 24, 4, iris=.58, cils=.9, tete=(P, col), poil=300, mat=('peau', .55, .5),
                    couleurs=((.07, .022, .004), (.36, .15, .025))).pieces())
    # la bouche fendue d'un grand sourire
    charn = mon((0, -.03, -.045))
    jaw = lambda V, c: autour(V, R3((1, 0, 0), 22 * c['bouche']), tuple(charn)).astype(F) if c['bouche'] else V

    def mach(V):
        z = loc(V)
        return uni(cone(z * A(.72, 1, 1.4), (0, -.030, -.082), (0, -.112, -.083), .030, .019), ell(z, (0, -.03, -.062), (.04, .04, .02)), .02)
    Pm, Qm = sculpter(mach, (-.08, -.40, -.08), (.08, -.22, .02), .0044)
    cm = teinte(unie(Pm, (.40, .28, .18)), lis(-.068, -.058, loc(Pm)[:, 2]), (.34, .040, .045))
    Tr.add(Piece('machoire', Pm, Qm, ('peau', .45, .4), col=cm, local=jaw))
    Tr.add(pelage(Pm, Qm, cm, 1500, lambda p: .012, T.peigne_depuis(tuple(nez_), .6, .3), leve=24, touffe=.5, local=jaw, graine=47, nom='pm',
                  dens=lambda p, n: (loc(p)[:, 2] < -.074) * 1.))
    lv = [tube([mon(p) for p in ((-.062, -.052, -.030), (-.040, -.095, -.060), (0, -.118, -.062), (.040, -.095, -.060), (.062, -.052, -.030))],
               [.002, .0052, .0055, .0052, .002], 40, 8)]
    Tr.add(Piece('levre', *joindre(lv), ('peau', .35, .4, .2), col=(.30, .075, .070), w=1))
    langue = ellipsoide(mon((0, -.085, -.068)), (.022, .040, .007), RT)
    Tr.add(Piece('langue', *langue, ('peau', .35, .3, .4), col=(.55, .10, .11), local=lambda V, c: jaw((V + A(0, -.03, -.004) * c.get('langue', 0.)).astype(F), c)))
    ivoire = []
    for s in (1, -1):
        pts = [mon((s * x, y, z)) for x, y, z in ((.045, -.098, -.050), (.075, -.130, -.052), (.098, -.138, -.020), (.096, -.130, .018))]
        ivoire.append(bouchons(*tube(pts, [.0135, .0120, .0085, .0018], 40, 12), 12))
    Tr.add(Piece('defenses', *joindre(ivoire), ('corne', .22), col=(.86, .74, .50), w=1))

    # les oreilles : de grandes ailes de papillon
    def aile(s):
        racine = mon((s * .055, .015, .055))
        ex, ez = A(s * .93, .05, .36), A(s * -.30, .0, .95)

        def surface(lobe, ang, Lg, Wd):
            a = math.radians(ang)
            ax = unit(ex * math.cos(a) + ez * math.sin(a))
            b = unit(np.cross(ax, A(0, 1, 0)))

            def f(U, V):
                u = U * 2 - 1
                lg = Wd * lis(-.05, .55, V) ** 1.2 * np.maximum(1 - V ** 2.6, 0) ** .45 + .004
                bord = 1 + .04 * np.cos(u * 14) * V ** 4
                p = racine + ax * (V * Lg * bord)[..., None] + b * (u * lg)[..., None]
                return p + A(0, -1, 0) * (.020 * V * V + .004 * np.sin(V * 5) * u + (.002 if lobe else 0))[..., None]
            Pa, Qa = grille(60, 60, f)
            U = np.tile(np.linspace(-1, 1, 60), 60)
            V = np.repeat(np.linspace(0, 1, 60), 60)
            cc = unie(Pa, (.78, .22, .012))
            cc = teinte(cc, lis(.30, .52, V) * lis(.78, .60, V) * lis(.75, .45, np.abs(U)), (.015, .36, .38))
            nerv = np.abs(np.sin((U / (V + .35)) * 5.2 + np.sin(V * 7) * .25))
            cc = teinte(cc, lis(.22, .08, nerv), (.012, .006, .004))
            bordure = np.maximum(lis(.76, .86, V), lis(.80, .93, np.abs(U)))
            cc = teinte(cc, bordure, (.012, .006, .004))
            pois = (np.sin(U * 17) * np.sin(V * 60) > .45) * (bordure > .8)
            cc = teinte(cc, pois * 1., (.88, .80, .62))
            cc = teinte(cc, lis(.14, .02, V), (.10, .045, .022))
            return Pa, Qa, cc
        pieces = [surface(0, 26, .215, .085), surface(1, -34, .140, .066)]
        Pa, Qa = joindre([(p, q) for p, q, _ in pieces])
        cc = np.concatenate([c for _, _, c in pieces])

        def bat(V, c, s=s, racine=racine):
            k = c.get('ailes', 0.)
            if not k:
                return V
            r = V - racine
            d = np.linalg.norm(r, axis=1)
            return (racine + K.tourne(r.astype(F), (0, 0, 1), np.full(len(r), math.radians(-48 * k * s), F) * (.7 + .3 * lis(0, .15, d)), (0, 0, 0))).astype(F)
        Tr.add(Piece('aile%+d' % s, Pa, Qa, ('peau', .45, .15, .15), col=cc, w=1, local=bat))
    aile(1)
    aile(-1)
    ant, boules = [], []
    for s in (1, -1):
        pts = [mon((s * x, y, z)) for x, y, z in ((.018, -.035, .085), (.030, -.060, .165), (.055, -.085, .215), (.080, -.085, .235))]
        ant.append(tube(pts, [.0026, .0018], 40, 7))
        boules.append(ellipsoide(pts[-1], (.0095,) * 3, nu=16, nv=10))

    def vibre(V, c):
        k = c.get('antenne', 0.)
        h = lis(.12, .28, V[:, 2])[:, None]
        return (V + A(.028, 0, 0) * (k * h)).astype(F)
    Tr.add(Piece('antennes', *joindre(ant), ('uni', (.02, .01, .006), .4), w=1, local=vibre))
    Tr.add(Piece('boutons', *joindre(boules), ('peau', .35, .3, .4), col=(.75, .38, .03), w=1, local=vibre))

    def etat(t, reve):
        if not reve:
            return dict(lacet=15, tangage=2, paup_g=.10, paup_d=.42, regard_x=-18, regard_z=8, bouche=.25, ailes=.0, t=t)
        L = lambda *p: courbe(t, p)
        c = dict(lacet=12, tangage=0, paup_g=.14, paup_d=.14, sourcil=.5, regard_x=0, regard_z=0)
        vol = L((.5, 0), (.9, 1), (3.0, 1), (3.4, 0))
        c['ailes'] = vol * math.sin(t * TAU * 3.1) + .12 * math.sin(t * TAU / 2.25) * (1 - vol)
        c['avance'] = .055 * L((.9, 0), (1.7, 1), (2.8, 1), (3.35, 0))                # il décolle presque
        c['tangage'] = -12 * L((.8, 0), (1.6, 1), (2.8, 1), (3.4, -.4), (3.8, 0))
        c['roulis'] = 9 * math.sin(t * TAU * .8) * vol
        c['bouche'] = .25 + .55 * L((1.0, 0), (1.4, 1), (2.9, 1), (3.3, 0))
        c['langue'] = L((1.7, 0), (2.0, 1), (2.8, 1), (3.0, 0))
        c['paup_g'] = c['paup_d'] = min(1, .14 + .8 * L((1.9, 0), (2.1, 1), (2.75, 1), (2.9, 0)) + .8 * clin(t, 3.8, .1))
        c['paup_bas'] = .1 + .8 * L((1.9, 0), (2.1, 1), (2.75, 1), (2.9, 0))
        c['regard_x'] = L((3.3, 0), (3.6, 24), (4.0, -18), (4.3, 0))
        c['antenne'] = math.sin(t * TAU * 2.2) * (.35 + .65 * vol)
        return c
    Tr.etat = etat
    return Tr


# ---------------------------------------------------------------- 11. la grenouille-lion sous cloche

def grenouille():
    Tr = Trophee('grenouille', pivot=(0, -.02, .24), duree=5.)
    # le socle, le coussin, sa cordelière
    def tour(nom, mat, profil, col=None, seg=96, plis=0.):
        r, z = np.array(profil, F).T

        def f(U, V):
            a = U * TAU
            rr = r[:, None] * (1 + plis * np.cos(a * 8) * np.sin(np.linspace(0, math.pi, len(r)))[:, None])
            return np.stack([rr * np.cos(a), rr * np.sin(a), np.broadcast_to(z[:, None], U.shape)], -1)
        P, Q = grille(seg, len(r), f, True)
        return Piece(nom, P, Q, mat, col=col, w=0)
    Tr.add(tour('socle', ('bois', 'acajou'), [(.002, 0), (.196, 0), (.200, .012), (.200, .030), (.186, .040), (.190, .048), (.176, .060), (.176, .082),
                                             (.184, .088), (.178, .096), (.160, .098), (.002, .098)]))
    Tr.add(Piece('jonc', *_tore((0, 0, .090), .182, .0042, rotx(math.pi / 2), 96, 10), ('laiton', .2), w=0))
    Tr.add(tour('coussin', ('tissu', .9), [(.002, .096), (.105, .097), (.138, .112), (.142, .128), (.128, .145), (.095, .152), (.002, .150)],
                col=(.16, .006, .016), plis=.035))
    Tr.add(Piece('cordon', *_tore((0, 0, .128), .1435, .0062, rotx(math.pi / 2), 140, 10), ('corne', .35), col=(.72, .46, .11), w=0))
    glands = []
    for a in (-2.35, -.79):
        p = A(math.cos(a) * .146, math.sin(a) * .146, .128)
        glands += [ellipsoide(p + A(0, -.004, -.006), (.011,) * 3, nu=12, nv=8),
                   bouchons(*tube([p + A(0, -.005, -.012), p + A(0, -.010, -.048)], [.007, .014], 8, 14, torsade=0, cretes=7, prof=.18), 14)]
    Tr.add(Piece('glands', *joindre(glands), ('corne', .4), col=(.70, .44, .10), w=0))
    plaque = laiton_plaque(A(0, -.200, .021), .115, .030)
    Tr.add(plaque)
    # la grenouille
    H = A(0, -.040, .285)

    def champ(P):
        Q = P.copy()
        Q[:, 0] = np.abs(Q[:, 0])
        d = ell(P, (0, .012, .200), (.066, .070, .058))                      # le ventre
        d = uni(d, ell(P, (0, -.012, .245), (.052, .050, .050)), .035)
        h = Q - H
        d = uni(d, ell(h, (0, .004, .000), (.068, .055, .040)), .022)          # la tête, large et plate
        d = uni(d, ell(h, (.034, .002, .034), (.025, .024, .022)), .012)       # les bosses des yeux
        d = ote(d, np.linalg.norm(h - A(.035, -.012, .040), axis=1) - .0205, .004)
        d = ote(d, np.maximum(np.abs(h[:, 2] + .008 - 5.0 * h[:, 0] ** 2) - .0014, h[:, 1] + .022), .003)
        d = ote(d, np.linalg.norm(h - A(.012, -.053, .012), axis=1) - .004, .002)
        # pattes de derrière repliées, pattes de devant
        d = uni(d, ell(Q, (.072, .015, .180), (.038, .056, .032), roty(.45)), .012)
        d = uni(d, cone(Q, (.085, -.030, .170), (.100, .010, .156), .018, .013), .01)
        d = uni(d, cone(Q, (.048, -.040, .220), (.056, -.068, .162), .022, .012), .014)
        return d
    P, Q = sculpter(champ, (-.14, -.14, .13), (.14, .11, .36), .0032)
    col = unie(P, (.125, .225, .030))
    col = teinte(col, lis(.45, .75, bruit(P, 20, 51)) * .9, (.050, .115, .018))
    ventre = gs(P, (0, -.060, .215), (.055, .050, .070), False) + gs(P - H, (0, -.045, -.032), (.060, .040, .022), False)
    col = teinte(col, np.clip(ventre * 1.6, 0, 1), (.72, .60, .28))
    col = teinte(col, (np.abs(P[:, 2] - H[2] + .008 - 5.0 * P[:, 0] ** 2) < .0026) * (P[:, 1] < -.062) * 1., (.05, .03, .01))
    gonfle = lambda V, c: (V + unit(V - A(0, .01, .215)) * (.004 * c.get('souffle', 0.)) * np.exp(-((V[:, 2] - .215) / .05) ** 2)[:, None]).astype(F)
    w = lis(.235, .270, P[:, 2])
    Tr.add(Piece('corps', P, Q, ('ecaille', 120), col=col, w=w, local=gonfle))
    doigts = []
    for s in (1, -1):
        for base, d0, n, L in (((.056, -.068, .160), (.15, -1, -.12), 4, .030), ((.098, .008, .155), (.75, -.65, -.05), 4, .038)):
            b = A(*base) * A(s, 1, 1)
            for j in range(n):
                a = (j - (n - 1) / 2) * .38
                dx, dy, dz = d0
                v = unit(A(s * (dx + a), dy, dz))
                bt = b + v * L
                bt[2] = .1525
                doigts += [tube([b, (b + bt) / 2 + A(0, 0, .004), bt], [.0065, .0045, .0035], 10, 8), ellipsoide(bt, (.0052,) * 3, nu=10, nv=8)]
    Tr.add(Piece('doigts', *joindre(doigts), ('peau', .35, .3, .35), col=(.36, .38, .065), w=0))
    # le sac vocal
    gp = H + A(0, -.028, -.040)
    Pg, Qg = ellipsoide(gp, (.040, .030, .024), nu=36, nv=24)

    def sac(V, c):
        k = c.get('gorge', 0.)
        return (gp + (V - gp) * A(1 + .35 * k, 1 + .75 * k, 1 + .95 * k) + A(0, -.018, -.010) * k).astype(F)
    Tr.add(Piece('gorge', Pg, Qg, ('peau', .35, .35, .4), col=(.76, .62, .30), w=.6, local=sac))
    for s in (1, -1):
        Tr.add(Oeil(s, H + A(s * .035, -.012, .040), .0192, 20, 6, iris=.74, cils=.6, tete=(P, col), mat=('peau', .4, .45, .25),
                    couleurs=((.20, .07, .004), (.80, .42, .02))).pieces())
    # la crinière de lion : des mèches autour de la tête, la face dégagée
    g = np.random.default_rng(53)
    cm_, k = 30000, 9
    u = unit(g.normal(0, 1, (cm_, 3))).astype(F)
    ovale = (u[:, 0] / .92) ** 2 + ((u[:, 2] + .05) / .80) ** 2
    u = u[~((u[:, 1] < -.30) & (ovale < .95))]
    u = u[~((u[:, 2] < -.62) & (u[:, 1] < .2))]
    u = u[:5200]
    n = len(u)
    r0 = H + A(0, .018, -.004) + u * A(.070, .052, .048)
    chefs = unit(g.normal(0, 1, (170, 3))).astype(F)
    att = (u @ chefs.T).argmax(1)
    t = np.linspace(0, 1, k, dtype=F)[None, :, None]
    L = (g.uniform(.055, .095, n) * (1 + .5 * np.clip(-u[:, 2], 0, 1))).astype(F)[:, None, None]
    dd = unit(u * .8 + chefs[att] * .55 + A(0, .15, -.15)).astype(F)[:, None]
    pts = r0[:, None] + dd * L * t + A(0, 0, -1) * (.55 * L) * t ** 2.2
    pts = pts + (np.sin(t * 7 + g.uniform(0, TAU, 170)[att][:, None, None]) * .007 * t) * A(1, 1, 0)
    pts[..., 2] = np.maximum(pts[..., 2], .154)
    base_ = np.where(u[:, 2:3] < -.1, A(.20, .042, .006), A(.33, .095, .012))
    cc = np.clip(base_ * g.uniform(.55, 1.45, 170)[att][:, None] * g.uniform(.85, 1.15, n)[:, None], 0, 1)
    ray = .00055 * (1 - .82 * t[0, :, 0] ** 1.5)[None] * np.ones((n, 1), F)

    def crin(V, c):
        k_ = c.get('criniere', 0.)
        if not k_:
            return V
        R_ = V.reshape(n, k, 3)
        return (R_ + (R_ - R_[:, :1]) * (.55 * k_) + A(0, 0, .03 * k_) * t ** 2).reshape(-1, 3).astype(F)
    wm = np.full(n, .7, F)
    Tr.add(Poils('criniere', pts.astype(F), ray, cc, wm, local=crin, rug=.3))
    oreilles = []
    for s in (1, -1):
        oreilles += oreille(H + A(s * .062, -.012, .052), (s * .55, -.1, .83), (s * .15, -1, .1), .048, .046, (.48, .19, .035), (.40, .16, .09), s,
                            'oreille_g' if s < 0 else 'oreille_d', pointe=.45, lon=.012, n_poils=500, graine=55 + s, w=.7)
    Tr.add(oreilles)
    # la cloche de verre : mince, et qui se voile quand il rugit
    prof = [(.166, .096), (.166, .20), (.166, .30), (.166, .352)] + [(.166 * math.cos(a), .352 + .128 * math.sin(a)) for a in np.linspace(.08, math.pi / 2, 24)]
    prof[-1] = (.002, .480)
    v = tour('cloche', ('cornee',), prof)
    v.ombre = False
    Tr.add(v)
    bouton = [ellipsoide((0, 0, .498), (.022, .022, .019)), tube([A(0, 0, .476), A(0, 0, .488)], [.014, .009], 4, 16)]
    Tr.add(Piece('bouton', *joindre(bouton), ('verre',), w=0, ombre=False))
    def voile(U, V):
        an = -math.pi / 2 - .15 + (U - .5) * 1.1
        return np.stack([np.cos(an) * .1655, np.sin(an) * .1655, .215 + V * .135], -1)
    Pv, Qv = grille(30, 24, voile)
    u_, v_ = np.tile(np.linspace(0, 1, 30), 24), np.repeat(np.linspace(0, 1, 24), 30)
    force = np.clip(1 - np.hypot((u_ - .5) * 2.1, (v_ - .45) * 2.2), 0, 1) ** 1.3
    loin = lambda V, c: V if c.get('buee', 0.) > .02 else (V * 0 + A(0, 0, .12)).astype(F)
    Tr.add(Piece('buee', Pv, Qv, ('buee',), col=np.stack([force] * 3, -1), w=0, local=loin, ombre=False))

    def etat(t, reve):
        if not reve:
            return dict(paup_g=.35, paup_d=.58, regard_x=0, regard_z=6, tangage=-4, gorge=.0, t=t)
        L = lambda *p: courbe(t, p)
        c = dict(paup_g=.45, paup_d=.45, paup_bas=.2, regard_x=0, regard_z=4, tangage=-4, sourcil=-.2)
        c['souffle'] = math.sin(t * TAU / 1.25)
        croa = L((1.2, 0), (1.6, 1), (2.5, 1), (2.75, 0))                    # il rugit (un tout petit croa)
        c['gorge'] = .25 * max(0, math.sin(t * TAU * 1.6)) * L((0, 1), (.9, 1), (1.1, 0), (3.6, 0), (4.0, 1), (5, 1)) + croa * (1 + .12 * math.sin(t * 38))
        c['criniere'] = croa * (1 + .08 * math.sin(t * 30))
        c['tangage'] = -4 - 10 * croa
        c['buee'] = L((1.6, 0), (2.2, 1), (3.2, .9), (4.0, 0))
        fier = L((2.8, 0), (3.1, 1), (4.0, 1), (4.4, 0))
        c['paup_g'] = c['paup_d'] = min(1, max(0, .45 - .35 * croa + .55 * fier))
        c['lacet'] = 14 * fier
        c['regard_x'] = L((.2, 0), (.5, -20), (.9, -20), (1.15, 0))
        c['oreille_g'] = c['oreille_d'] = L((1.2, 0), (1.5, -18), (2.6, -12), (3.0, 10), (3.6, 0))
        return c
    Tr.etat = etat
    return Tr


# ---------------------------------------------------------------- 12. le poisson-globe suspendu

def globe_poisson():
    """Origine : l'accroche au plafond ; il pend vers -Z."""
    Tr = Trophee('globe', pivot=(0, 0, 0), duree=5.)
    C0 = A(0, 0, -.46)
    R = .135
    corde = tube([A(0, 0, 0), A(.002, 0, -.14), A(0, 0, -.300)], [.0062, .0062], 90, 12, torsade=22, cretes=3, prof=.22)
    nd = [ellipsoide((0, 0, -.296), (.013, .013, .016), nu=14, nv=10), _tore((0, 0, -.004), .014, .0035, n=32, k=8)]

    def glisse(V, c):
        """La corde s'allonge quand il se dégonfle : il tombe un peu."""
        d = c.get('chute', 0.)
        return (V + A(0, 0, -d) * np.clip(-V[:, 2] / .30, 0, 1)[:, None]).astype(F)
    Tr.add(Piece('corde', *joindre([corde] + nd), ('corne', .55), col=(.42, .27, .12), w=1, local=glisse))
    Tr.add(Piece('anneau', *_tore((0, 0, -.318), .018, .0042, n=32, k=8), ('laiton', .25), w=1, local=glisse))

    def gonfle_(V, c):
        k = c.get('gonfle', 1.)
        tour_ = c.get('tourne', 0.)
        V = C0 + (V - C0) * A(k, k, k * (1 + .08 * (1 - k)))
        V[:, 2] += R * (1 - k)                                # il reste pendu par le haut
        if tour_:
            V = autour(V, R3((0, 0, 1), tour_), (0, 0, 0))
        V[:, 2] -= c.get('chute', 0.)
        return V.astype(F)

    def champ(P):
        Q = P.copy()
        Q[:, 0] = np.abs(Q[:, 0])
        h = Q - C0
        d = ell(h, (0, 0, 0), (R * 1.04, R, R * .97))
        d = uni(d, ell(h, (.062, -.096, -.030), (.050, .040, .042)), .022)          # les joues
        d = uni(d, ell(h, (.052, -.100, .052), (.036, .030, .030)), .02)
        d = ote(d, np.linalg.norm(h - A(.050, -.119, .042), axis=1) - .031, .006)
        d = uni(d, cone(h, (0, .09, 0), (0, .165, .010), .060, .024), .03)
        return d
    P, Q = sculpter(champ, (-.19, -.19, -.66), (.19, .20, -.28), .0056)
    h = P - C0
    col = unie(P, (.78, .62, .36))
    haut = lis(-.005, .065, h[:, 2] + .25 * h[:, 1] + .014 * np.sin(h[:, 0] * 55))
    col = teinte(col, haut, (.34, .165, .040))
    col = teinte(col, haut * lis(.55, .75, bruit(P, 22, 61)), (.11, .055, .018))
    col = teinte(col, gs(h, (.066, -.125, -.030), (.035, .03, .03)) * .8, (.86, .38, .22))
    Tr.add(Piece('corps', P, Q, ('peau', .42, .5, .3), col=col, w=1, local=gonfle_))
    # les piquants
    g = np.random.default_rng(63)
    N = C.normales(P, Q)
    idx = []
    for i in g.permutation(len(P)):
        v = h[i]
        if v[1] < -.075 and v[2] > -.065 and abs(v[0]) < .11:
            continue
        if all(np.linalg.norm(P[i] - P[j]) > .030 for j in idx):
            idx.append(i)
    pics, cp = [], []
    for i in idx:
        m = cone_(P[i] - N[i] * .002, P[i] + N[i] * g.uniform(.016, .026) + A(0, .006, 0), .0062, 5, 8)
        pics.append(m)
        cp.append(np.tile(col[i] * .4 + A(.85, .74, .52) * .6, (len(m[0]), 1)))
    Tr.add(Piece('piquants', *joindre(pics), ('corne', .3), col=np.concatenate(cp), w=1, local=gonfle_))
    for s in (1, -1):
        Tr.add(Oeil(s, C0 + A(s * .050, -.117, .043), .0295, 22, 6, iris=.55, cils=.7, local=gonfle_, tete=(P, col), mat=('peau', .42, .5, .3),
                    couleurs=((.10, .035, .005), (.70, .34, .03))).pieces())
    # la toute petite bouche en cul de poule
    bp = C0 + A(0, -.146, -.016)

    def moue(V, c):
        o = c.get('moue', 0.)
        return gonfle_((bp + (V - bp) * A(1 - .25 * o, 1 + 1.2 * o, 1 - .25 * o) + A(0, -.006, 0) * o).astype(F), c)
    Tr.add(Piece('bouche', *_tore(bp, .0120, .0080, n=40, k=14), ('peau', .3, .4, .4), col=(.55, .17, .13), w=1, local=moue))
    Tr.add(Piece('gorge_', *ellipsoide(bp + A(0, .004, 0), (.010, .004, .010)), ('uni', (.03, .004, .004), .6), w=1, local=moue))
    # la queue et deux petites ailes de canard
    def eventail(U, V):
        a = (U - .5) * 1.5
        r = .075 * V * (1 - .10 * np.sin(U * math.pi * 7) ** 2)
        return C0 + np.stack([.004 * np.cos(U * math.pi * 14) * V, .155 + np.cos(a) * r, .010 + np.sin(a) * r], -1)
    Pf, Qf = grille(70, 12, eventail)
    u = np.tile(np.linspace(0, 1, 70), 12)
    cf = teinte(unie(Pf, (.62, .36, .08)), np.abs(np.cos(u * math.pi * 7)) ** 8, (.25, .12, .03))
    Tr.add(Piece('queue', Pf, Qf, ('peau', .35, .2, .3), col=cf, w=1, local=gonfle_))
    for s in (1, -1):
        ep = C0 + A(s * .122, .012, .040)
        liste = []
        for i in range(9):                                   # les rémiges
            a = math.radians(62 - i * 12.5)
            liste.append(_plume(ep + A(s * .012, .004 + i * .0012, -i * .002), (s * math.cos(a), .12, math.sin(a)), (0, -1, .1),
                                'remige', .150 - .0055 * i, .017, .016, i, 40, .06))
        for i in range(8):                                   # les couvertures
            a = math.radians(58 - i * 13)
            liste.append(_plume(ep + A(s * .004, -.008, -i * .002), (s * math.cos(a), .06, math.sin(a)), (0, -1, .15),
                                'couverture', .070 - .002 * i, .018, .008, 10 + i, 36, .12))

        def bat(V, c, s=s, ep=ep):
            k = c.get('ailes', 0.)
            if k:
                V = autour(V, R3((0, 1, 0), -38 * k * s), tuple(ep))
            return gonfle_(V.astype(F), c)

        def tp(u, v):
            cc = unie(u[:, None] * np.ones((1, 3), F), (.76, .68, .52))
            cc = teinte(cc, lis(.55, .95, v), (.32, .20, .095))
            return cc
        Tr.add(_plumes('aile%+d' % s, liste, tp, w=1, local=bat))

    def etat(t, reve):
        if not reve:
            return dict(paup_g=.12, paup_d=.42, regard_x=14, regard_z=10, gonfle=1.0, moue=.4, lacet=10, t=t)
        L = lambda *p: courbe(t, p)
        c = dict(paup_g=.15, paup_d=.15, sourcil=.5, regard_x=0, regard_z=0, moue=.4)
        c['gonfle'] = L((0, 1), (1.0, 1.10), (1.5, 1.13), (1.75, .70), (2.6, .66), (3.4, .72), (4.4, 1))
        c['chute'] = L((1.55, 0), (1.95, .075), (2.15, .050), (2.35, .065), (3.4, .065), (4.4, 0))
        c['moue'] = L((0, .4), (1.4, .8), (1.65, 1), (2.6, 0), (4.4, .4))
        c['tourne'] = L((1.55, 0), (2.2, 34), (2.8, -22), (3.4, 12), (4.2, 0))
        c['ailes'] = L((2.4, 0), (2.8, 1), (4.2, 1), (4.6, 0)) * math.sin(t * TAU * 3.4) + .18 * math.sin(t * TAU / 2.5)
        c['roulis'] = 7 * math.sin(t * TAU / 2.5)
        retient = L((.4, 0), (1.3, 1), (1.6, 1), (1.75, 0))
        soupire = L((1.8, 0), (2.1, 1), (3.1, 1), (3.5, 0))
        c['paup_g'] = c['paup_d'] = min(1, max(-.1, .15 - .22 * retient + .7 * soupire))
        c['sourcil'] = .5 + .5 * retient - .9 * soupire
        c['regard_x'] = L((.5, 0), (.8, -22), (1.2, 20), (1.5, 0))
        return c
    Tr.etat = etat
    return Tr


CONSTRUCTEURS.update(ecusson=ecusson_vide, autruche=autruche, morse=morse, phacochere=phacochere, grenouille=grenouille, globe=globe_poisson)
VUE.update(ecusson=(18, 5), autruche=(34, 6), morse=(18, 4), phacochere=(16, 5), grenouille=(16, 10), globe=(18, 5))
INSTANTS.update(ecusson=(.08, .19, .33, .46, .65, .77), autruche=(.12, .30, .46, .58, .69, .84), morse=(.10, .30, .46, .57, .68, .82),
                phacochere=(.08, .28, .42, .52, .62, .85), grenouille=(.14, .36, .46, .54, .70, .90), globe=(.20, .30, .36, .46, .58, .72))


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
    if opt.get('vues') == 'reve':
        plans = plans[1:]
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
