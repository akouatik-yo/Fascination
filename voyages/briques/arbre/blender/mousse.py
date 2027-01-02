"""L'être de mousse de la cloison.   <venv>/bin/python mousse.py sortie.bin
Une boule de mousse qui a pris l'habitude d'avoir des bras. Ses deux « oreilles » sont une fleur et une pousse : elles disent son humeur."""
import sys

import blaireau as B
from mousse_fleurs import fleur
from corps import *                                                       # noqa: F401,F403

T0 = B.T0
B.OE = T0 + A(.056, -.128, -.004)
B.RO = .0185
B.OR0 = A(.085, .010, .125)
B.NEZ, B.TNEZ = A(0, -.150, -.022), (.010, .006, .007)
B.LANGUE = A(0, -.02, -.02)
B.QUEUE, B.RQ = [(0, .150, .255), (0, .185, .235)], (.05, .04)
B.GM, B.BR = 1.12, (.064, .060, .060, .056)
FONCE, CLAIR, JAUNE, BLANC = A(.050, .070, .008), A(.235, .265, .022), A(.40, .36, .040), A(.88, .84, .78)


def coussins(P):
    """La mousse pousse en petits coussins bombés."""
    return .0115 * (np.abs(np.sin(bruit(P, 9., 31) * 7.5)) ** .7 - .5) + .004 * (bruit(P, 30., 8) - .5)


def tete(P):
    Q = P - T0
    Q[:, 0] = np.abs(Q[:, 0])
    d = ell(Q, (0, .004, .004), (.158, .150, .146))
    d = uni(d, ell(Q, (0, -.110, -.040), (.085, .052, .060)), .05)                   # le bas du visage avance un peu
    d = uni(d, ell(Q, (.072, -.070, -.058), (.055, .060, .048)), .05)
    vis = np.exp(-((Q[:, 0] / .085) ** 2 + ((Q[:, 2] + .03) / .065) ** 2)) * (Q[:, 1] < -.05)
    d = d - coussins(P) * (1 - .85 * vis)
    o = np.linalg.norm(Q - (B.OE - T0), axis=1)
    return ote(d, o - (B.RO + .002), .010)


def machoire(P):
    return ell(P - T0, (0, -.02, -.03), (.03, .03, .03))                            # cachée : il sourit la bouche fermée


def tronc(P):
    Q = P.copy()
    Q[:, 0] = np.abs(Q[:, 0])
    d = ell(Q, (0, .018, .610), (.158, .138, .160))
    d = uni(d, ell(Q, (0, .004, .420), (.215, .195, .185)), .10)
    d = uni(d, ell(Q, (0, .030, .325), (.205, .185, .125)), .08)
    return uni(d, cone(Q, (0, .010, .70), (0, .0, .840), .146, .142), .06) - coussins(P)


def jambes(P):
    Q = P.copy()
    Q[:, 0] = np.abs(Q[:, 0])
    d = uni(cone(Q, B.HA, B.GE, .094, .072), cone(Q, B.GE, B.CH, .070, .060), .03)
    d = uni(d, ell(Q, (.116, -.040, .038), (.064, .092, .040)), .025)
    return np.maximum(d, .001 - Q[:, 2])


def verts(P, graine=3):
    """Un vert de sous-bois : creux sombres, sommets clairs, un peu de jaune, rien en taches."""
    a, b, c_ = bruit(P, 9., 31), bruit(P, 3.2, graine), bruit(P, 24., graine + 4)
    bosse = np.abs(np.sin(a * 7.5)) ** .7
    c = FONCE + (CLAIR - FONCE) * np.clip(.15 + .62 * bosse + .30 * (b - .5) + .35 * (c_ - .5), 0, 1)[:, None]
    return c + (JAUNE - c) * (.42 * lis(.45, .8, c_) * lis(.35, .7, b))[:, None]


def teinte_tete(P):
    Q = P - T0
    c = verts(P)
    vis = lis(-.085, -.125, Q[:, 1]) * lis(.105, .070, np.abs(Q[:, 0])) * lis(.045, .015, Q[:, 2])
    c = c + (A(.215, .235, .045) - c) * (vis * .55)[:, None]
    o = np.linalg.norm(np.stack([np.abs(Q[:, 0]), Q[:, 1], Q[:, 2]], -1) - (B.OE - T0), axis=1)
    return c * (1 - .55 * np.exp(-((o - B.RO) / .008) ** 2))[:, None]


def feuille(b, d, n, lon, larg):
    d, n = unit(A(*d)), unit(A(*n))
    tr = np.cross(n, d)
    V, U = np.meshgrid(np.linspace(0, 1, 9), np.linspace(-1, 1, 7), indexing='ij')
    la = larg * np.sin(np.clip(V * .96 + .03, 0, 1) * math.pi) ** .8
    p = A(*b) + d * (V * lon)[..., None] + tr * (U * la)[..., None] + n * (larg * .5 * U ** 2 - lon * .25 * V ** 2)[..., None]
    q = grille_quads(9, 7)
    return joindre([(p.reshape(-1, 3).astype(F), q), ((p - n * .0012).reshape(-1, 3).astype(F), q[:, ::-1])])


def sur(champ, p, d):
    """Le point de la surface, en partant de p vers d."""
    d = unit(A(*d))
    t = np.linspace(0, .4, 600, dtype=F)
    q = A(*p) + d * t[:, None]
    i = int(np.argmax(champ(q) > 0))
    return q[i], C.gradient(champ, q[i:i + 1])[0]


def plus(mar):
    SQ = B.SQ
    un = lambda P, os_: poids(len(P), SQ, **{os_: np.ones(len(P), F)})
    vert = A(.115, .215, .030)
    # la fleur du front (oreille p) et la pousse (oreille m)
    p, n = sur(tete, T0, (.55, -.45, .80))
    tige = tube([p - n * .01, p + n * .020, p + n * .034 + A(.004, -.004, 0)], [.0035, .0030], 8, 6)
    mar.peau('tige_p', *tige, vert, un(tige[0], 'oreillep'), 'luisant', rug=.7)
    (a, q), (a2, q2) = fleur(p + n * .034, n + A(.1, -.5, .1), .056, .3)
    mar.peau('fleur_tete', a, q, BLANC, un(a, 'oreillep'), 'luisant', rug=.75)
    mar.peau('coeur_tete', a2, q2, (.75, .42, .04), un(a2, 'oreillep'), 'luisant', rug=.7)
    p, n = sur(tete, T0, (-.35, -.05, 1.))
    h = p + n * .075 + A(-.012, -.012, 0)
    L = [tube([p - n * .01, p + n * .04, h], [.0042, .0030], 12, 6), feuille(h, (-.9, -.2, .55), (.3, -.3, 1), .060, .017), feuille(h, (.75, -.35, .6), (-.3, -.3, 1), .052, .015)]
    a, q = joindre(L)
    mar.peau('pousse', a, q, vert * 1.2, un(a, 'oreillem'), 'luisant', rug=.6)
    # fleurs et trèfles du flanc et du dos
    for d, z, r, g in (((.75, -.65, 0), .52, .040, 1), ((.95, -.1, 0), .41, .046, 2), ((-.8, -.6, 0), .37, .038, 3), ((-.5, .85, 0), .52, .042, 4), ((.45, .9, 0), .40, .040, 5), ((.30, -.95, 0), .35, .032, 6)):
        p, n = sur(tronc, (0, .01, z), d)
        n = unit(A(*d) + A(0, 0, .15))
        (a, q), (a2, q2) = fleur(p + n * .022, n + A(0, -.25, .25), r, g, graine=g)
        o = 'ventre' if z > .38 else 'bassin'
        mar.peau('fleur%d' % g, a, q, BLANC, un(a, o), 'luisant', rug=.75)
        mar.peau('coeur%d' % g, a2, q2, (.75, .42, .04), un(a2, o), 'luisant', rug=.7)
    for d, z, r, g in (((.55, -.85, 0), .44, .044, 1), ((-.95, -.3, 0), .47, .046, 2), ((-.45, -.9, 0), .50, .038, 3), ((.9, .45, 0), .50, .042, 4)):
        p, n = sur(tronc, (0, .01, z), d)
        n = unit(A(*d) + A(0, -.1, .25))
        u = unit(np.cross(n, A(0, .2, 1)))
        w = np.cross(n, u)
        L = [feuille(p + n * .018, u * math.cos(k * TAU / 4 + g) + w * math.sin(k * TAU / 4 + g), n, r, r * .46) for k in range(4)]
        a, q = joindre(L)
        mar.peau('trefle%d' % g, a, q, vert * .9, un(a, 'ventre'), 'luisant', rug=.6)
    # l'écharpe qu'on lui tricotera peut-être : deux tours et un pan
    L, K = [], []
    for z, r0, g in ((.772, .172, .0), (.742, .186, .9)):
        pts = [(r0 * math.sin(t), .004 - r0 * .93 * math.cos(t), z + .012 * math.sin(2 * t + g)) for t in np.linspace(0, TAU, 40)]
        L.append(tube(pts, .027, 60, 12, .72))
    L.append(tube([(.09, -.165, .742), (.105, -.205, .66), (.100, -.222, .56), (.108, -.226, .46)], [.030, .032, .034], 30, 12, .34))
    a, q = joindre(L)
    lo = np.arange(len(a)) / len(a)
    raie = (np.sin(np.arctan2(a[:, 0], -a[:, 1]) * 9 + a[:, 2] * 60) > .55)[:, None]
    col = np.where(raie, A(.66, .52, .33), A(.50, .055, .045))
    pan = lis(.72, .64, a[:, 2])
    mar.peau('echarpe', a, q, col, poids(len(a), SQ, cou=(1 - pan) * .5, torse=.5 + .5 * pan * 0 + pan * .5), 'laine', .004, uv=np.stack([np.arctan2(a[:, 0], -a[:, 1]) * .18, a[:, 2]], -1), groupe='echarpe')
    # le sourire : un pli sombre, large et doux
    L = []
    for x in np.linspace(-.056, .056, 15):
        z = -.060 + 5.2 * x * x
        q, n = sur(tete, T0 + A(x * .6, -.02, z * .8), (x * .55, -.13, z * .25))
        L.append(q + n * .0045)
    a, q = tube(L, [.0015, .0036, .0040, .0036, .0015], 30, 6)
    mar.peau('sourire', a, q, (.035, .045, .010), un(a, 'museau'), 'luisant', rug=.9)


def faire(s):
    B.faire(s)


B.tete, B.machoire, B.tronc, B.jambes, B.teinte_tete, B.oreille = tete, machoire, tronc, jambes, teinte_tete, lambda Q: np.full(len(Q), 1., F)
B.ST.update(nom='mousse', oreilles=False, gilet=False, tricot=False, chaine=False, noeud=False, sourcil=(.30, .32, .05), moustaches=0, main=(.13, .165, .022), paume=(.24, .24, .070), griffe=(.17, .20, .03), paupiere=(.20, .22, .045),
            col_bas=lambda P, x, y, z, que: verts(P), couche=.22, lon_bras=.015, oeil=.32, peau=dict(cell=.9, ecart=.010, herbe=1),
            lon_tete=lambda x, y, z: .0065 + .0105 * np.maximum(lis(.02, .09, z), lis(-.10, -.03, y)),
            peigne_tete=lambda q: unit(q) * .1 + A(0, 0, -.16) + .30 * np.stack([np.sin(q[:, 1] * 60), np.sin(q[:, 2] * 55), np.sin(q[:, 0] * 58)], -1),
            lon_bas=lambda P, x, y, z, que: .011 + .008 * bruit(P, 8., 9), plus=plus)
B.preparer()

if __name__ == '__main__':
    faire([a for a in sys.argv[1:] if a[:2] != '--'][0])
