"""Le blaireau horloger : sculpture, vêtements, squelette.   <venv>/bin/python blaireau.py sortie.bin [--fin=1]"""
import sys

from corps import *                                                       # noqa: F401,F403

T0 = A(0, -.035, .920)                 # centre du crâne
EP, CO, PO = A(.158, .012, .685), A(.300, .030, .545), A(.415, .000, .400)     # épaule, coude, poignet
HA, GE, CH = A(.098, .012, .290), A(.112, -.012, .165), A(.112, .008, .060)     # hanche, genou, cheville
OE = T0 + A(.0655, -.118, .030)
RO = .0285
OR0 = A(.117, .034, .088)               # centre de l'oreille (repère tête)

NEZ, TNEZ = A(0, -.313, -.019), (.0285, .0200, .0205)     # la truffe : place, taille
MUZ = (.19, .235)                      # où commence le bout du museau (il remue)
LANGUE = A(0, -.155, -.049)
TAILLE = .385                          # sous cette hauteur, le poil se voit sous le gilet
ENCOLURE = .795                        # au-dessus, le cou
OURLET = .300
BR = .066, .061, .060, .055            # grosseur des bras nus (quand il n'y a pas de tricot)
QUEUE = [(0, .165, .300), (0, .275, .235)]; RQ = (.046, .022)          # axe et grosseur de la queue
GM = 1.22                              # de grandes mains : ce sont elles qui jouent
# le style : ce qu'une autre bête change (loutre.py, mousse.py)
ST = dict(nom='blaireau', gilet=True, tricot=True, chaine=True, noeud=True, sourcil=(.80, .76, .70), moustaches=7, main=(.026, .021, .019), paume=(.085, .055, .047), griffe=(.16, .12, .09),
          laine=None, etoffe=(.140, .085, .052), lon_tete=None, peigne_tete=None, col_bas=None, lon_bas=None, langue=True, peau={}, paupiere=(.085, .066, .055), ecart=None)


def preparer():
    """Squelette et repère de la main, d'après les mesures ci-dessus."""
    global SQ, MU, MN, MT
    SQ = Squelette()
    for nom, par, p in (('racine', None, (0, 0, 0)), ('bassin', 'racine', (0, .01, .32)), ('ventre', 'bassin', (0, .01, .42)), ('torse', 'ventre', (0, .012, .56)),
                        ('cou', 'torse', (0, .005, .76)), ('tete', 'cou', (0, -.005, .835)), ('machoire', 'tete', T0 + A(0, -.06, -.062)), ('museau', 'tete', T0 + A(0, -.20, -.02))):
        SQ.os(nom, par, p)
    for s, e in (('p', 1), ('m', -1)):
        k = A(e, 1, 1)
        SQ.os('oreille' + s, 'tete', (T0 + A(.102, .038, .066)) * k)
        SQ.os('bras' + s, 'torse', EP * k)
        SQ.os('avant' + s, 'bras' + s, CO * k)
        SQ.os('main' + s, 'avant' + s, PO * k)
        SQ.os('doigts' + s, 'main' + s, (PO + unit(PO - CO) * .076) * k)
        SQ.os('pouce' + s, 'main' + s, (PO + unit(PO - CO) * .034 + A(-.014, -.032, .010)) * k)
        SQ.os('cuisse' + s, 'bassin', HA * k)
        SQ.os('tibia' + s, 'cuisse' + s, GE * k)
        SQ.os('pied' + s, 'tibia' + s, CH * k)
        SQ.os('oeil' + s, 'tete', OE * k)
        SQ.os('pauph' + s, 'tete', OE * k)
        SQ.os('paupb' + s, 'tete', OE * k)
        SQ.os('sourcil' + s, 'tete', (OE + A(0, -.014, .040)) * k)
    SQ.os('queue', 'bassin', QUEUE[0])
    SQ.os('queue2', 'queue', A(*QUEUE[0]) * .45 + A(*QUEUE[-1]) * .55)
    MU = unit(PO - CO)                 # axe de la main
    MN = unit(np.cross(MU, A(0, 1, 0)))
    MN = MN if MN[0] < 0 else -MN      # la paume regarde le corps
    MT = unit(np.cross(MN, MU))        # travers de la main : doigts de l'avant (-y) vers l'arrière
    MT = MT if MT[1] < 0 else -MT


# ---------------------------------------------------------------- champs

def oreille(Q):
    """Petite oreille ronde en coquille (x replié)."""
    R = rotz(-.35) @ roty(.42)
    d = ell(Q, OR0, (.033, .020, .035), R)
    return ote(d, ell(Q, OR0 + A(.003, -.024, .003), (.022, .018, .024), R), .007)


def tete(P):
    Q = P - T0
    Q[:, 0] = np.abs(Q[:, 0])
    d = ell(Q, (0, .010, .010), (.134, .146, .114))
    d = uni(d, ell(Q, (.074, -.016, -.045), (.074, .094, .066)), .05)                # joues
    mus = cone(Q * A(1, 1, 1.02), (0, -.070, -.006), (0, -.272, -.034), .080, .0325)
    d = uni(d, mus, .050)
    d = uni(d, ell(Q, (.018, -.246, -.044), (.026, .034, .021)), .020)               # babines
    d = uni(d, ell(Q, (.056, -.090, .066), (.034, .030, .018)), .030)                # arcade
    d = uni(d, oreille(Q), .020)
    o = np.linalg.norm(Q - (OE - T0), axis=1)
    return ote(d, o - (RO + .0035), .010)


def machoire(P):
    Q = P - T0
    Q[:, 0] = np.abs(Q[:, 0])
    d = cone(Q, (0, -.070, -.066), (0, -.216, -.068), .050, .0215)
    return ote(d, -(Q[:, 2] + .050 + .004 * np.cos(Q[:, 1] * 40)), .006)


def tronc(P):
    """Poire : poitrail étroit, panse généreuse."""
    Q = P.copy()
    Q[:, 0] = np.abs(Q[:, 0])
    d = ell(Q, (0, .018, .630), (.148, .122, .150))
    d = uni(d, ell(Q, (0, -.010, .440), (.198, .180, .175)), .09)
    d = uni(d, ell(Q, (0, .035, .345), (.178, .160, .125)), .07)
    d = uni(d, cone(Q, (0, .010, .70), (0, -.004, .800), .100, .078), .05)
    return d


def jambes(P):
    Q = P.copy()
    Q[:, 0] = np.abs(Q[:, 0])
    d = cone(Q, HA, GE, .092, .064)
    d = uni(d, cone(Q, GE, CH, .060, .046), .03)
    d = uni(d, ell(Q, (.116, -.048, .036), (.054, .098, .038)), .025)
    for i, (x, r) in enumerate(((.084, .019), (.112, .022), (.140, .021))):           # orteils
        d = uni(d, ell(Q, (x + .004, -.135, .024), (r, .030, .022)), .010)
    return np.maximum(d, .001 - Q[:, 2])


def bas(P):
    Q = P.copy()
    Q[:, 0] = np.abs(Q[:, 0])
    d = uni(tronc(P), jambes(P), .045)
    n = len(QUEUE) - 1
    for i in range(n):
        d = uni(d, cone(Q, QUEUE[i], QUEUE[i + 1], RQ[0] + (RQ[1] - RQ[0]) * i / n, RQ[0] + (RQ[1] - RQ[0]) * (i + 1) / n), .03)
    return d


def main_loc(u, t, n):
    return PO + MU * u + MT * t + MN * n


def main(P):
    Q = P.copy()
    Q[:, 0] = np.abs(Q[:, 0])
    Q = PO + (Q - PO) / F(GM)
    R = np.stack([MU, MT, MN], 1)
    d = cone(Q, main_loc(-.05, 0, 0), main_loc(.01, 0, 0), .040, .034)
    d = uni(d, ell(Q, main_loc(.034, 0, .002), (.042, .040, .024), R), .020)
    for i, (t, l) in enumerate(((.026, .044), (.000, .052), (-.025, .044))):
        d = uni(d, cone(Q, main_loc(.058, t, .002), main_loc(.058 + l, t * 1.12, .008), .0160, .0125), .007)
    d = uni(d, cone(Q, main_loc(.020, .034, .006), main_loc(.054, .060, .016), .0165, .0125), .012)
    return d * F(GM)


def tricot(P):
    Q = P.copy()
    Q[:, 0] = np.abs(Q[:, 0])
    d = tronc(P) - .004
    ax = Q - EP
    b = uni(cone(Q, EP + A(-.02, 0, .0), CO, .070, .061), cone(Q, CO, PO - MU * .018, .060, .055), .02)
    # le tricot tombe et fait des plis au coude et au-dessus du poignet
    u = (Q - CO) @ MU
    b = b - .0055 * np.sin(u * 105 + np.sin(Q[:, 1] * 30)) * np.exp(-(u / .055) ** 2)
    v = (Q - PO) @ MU
    b = uni(b, ell(Q, PO - MU * .050, (.064, .064, .034), np.stack([MT, MN, MU], 1)), .02)
    b = uni(b, cone(Q, PO - MU * .030, PO + MU * .006, .046, .044), .008)
    b = ote(b, cone(Q, PO - MU * .006, PO + MU * .06, .037, .041), .004)
    d = uni(d, b, .030)
    # col roulé
    q = Q - A(0, -.002, .790)
    col = np.hypot(np.hypot(q[:, 0], q[:, 1] * 1.05) - .088, q[:, 2] * .72) - .024
    if ST.get('col', True):
        d = uni(d, col, .008)
    else:                                                                             # encolure dégagée : le poil du cou se voit
        d = np.maximum(d, Q[:, 2] - .715 - .03 * (np.abs(Q[:, 0]) > .12))
    d = np.maximum(d, .40 - Q[:, 2])
    return d


def gilet(P):
    Q = P.copy()
    Q[:, 0] = np.abs(Q[:, 0])
    x, y, z = Q.T
    d = np.abs(tronc(P) - .0175) - .0105
    ourlet = OURLET + .030 * np.clip(y / .15, -1, 1) - .030 * np.exp(-((x - .045) / .05) ** 2) * (y < 0)
    d = -uni(-d, -(ourlet - z), .004)
    cou = np.hypot(x, y * 1.05) - (.098 + .0 * z)
    d = np.where(z > .68, ote(d, np.maximum(cou, .70 - z), .006), d)
    v = np.maximum(x - (z - .585) * .62, y)                                           # encolure en V
    d = ote(d, np.maximum(v, .585 - z), .006)
    d = ote(d, ell(Q, EP + A(.010, .0, .0), (.075, .082, .098)), .008)                # emmanchures
    d = ote(d, np.maximum(np.maximum(x - (.0045 + .020 * lis(.36, .29, z)), y), z - .60), .004)          # la fente du devant
    return np.where(z > .765, np.maximum(d, z - .765), d)


# ---------------------------------------------------------------- couleurs (linéaire)

BLANC, NOIR, GRIS, CREME = A(.97, .95, .92), A(.012, .0105, .0105), A(.090, .072, .058), A(.70, .59, .43)


def teinte_tete(P):
    Q = P - T0
    x, y, z = np.abs(Q[:, 0]), Q[:, 1], Q[:, 2]
    a = np.degrees(np.arctan2(x, z + .028 - .05 * np.clip(-y - .1, 0, .2)))            # 0 au sommet, 90 sur le côté
    flou = 2.2
    c0 = np.interp(-y, [-.15, .0, .10, .20, .26], [13., 17., 22., 27., 33.])
    c1 = np.interp(-y, [-.15, .0, .10, .20, .26], [63., 64., 69., 62., 52.])
    raie = lis(c0 - flou, c0 + flou, a) * (1 - lis(c1 - flou, c1 + flou, a)) * (1 - lis(.236, .252, -y))
    col = BLANC + (NOIR - BLANC) * raie[:, None]
    gorge = lis(150, 168, a) * (1 - lis(.05, .12, -y))
    col = col + (A(.16, .13, .105) - col) * gorge[:, None]
    nuque = lis(.030, .085, y + .30 * np.clip(-z - .02, 0, .1))
    col = col + (GRIS * .85 - col) * (nuque * lis(8., 20., a + 60 * lis(.13, .09, y)))[:, None]
    # les oreilles : noires, liseré blanc
    o = np.linalg.norm(Q * A(1, 1, 1) * np.where(Q[:, :1] < 0, A(-1, 1, 1), A(1, 1, 1)) - OR0, axis=1)
    m = (z > .060) & (x > .070) & (o < .048)
    dh = lis(.004, .024, (z - OR0[2]) + .35 * (x - OR0[0])) * lis(.017, .025, np.hypot(x - OR0[0] - .003, z - OR0[2] - .002))
    col[m] = (NOIR * 1.6 + (BLANC - NOIR * 1.6) * np.clip(dh, 0, 1)[:, None])[m]
    # autour de l'œil, un cerne un peu plus clair : on lit le regard dans la bande noire
    d = np.linalg.norm(np.stack([x, y, z], -1) - (OE - T0), axis=1)
    col = col + (A(.060, .046, .038) - col) * (.75 * np.exp(-((d - RO) / .010) ** 2) * (d < .06))[:, None]
    bout = lis(.262, .298, -y)
    return col * (1 - .25 * bout)[:, None]


def bras_nus(mar):
    """Les bras en poil, quand aucune manche ne les couvre."""
    f = lambda P: uni(cone(P * A(1, 1, 1) if False else np.stack([np.abs(P[:, 0]), P[:, 1], P[:, 2]], -1), EP + A(-.03, 0, 0), CO, BR[0], BR[1]),
                      cone(np.stack([np.abs(P[:, 0]), P[:, 1], P[:, 2]], -1), CO, PO + MU * .006, BR[2], BR[3]), .02)
    P, Q = sculpter(f, (-.50, -.14, .30), (.50, .16, .80), .0115)
    N = C.normales(P, Q)
    X = np.stack([np.abs(P[:, 0]), P[:, 1], P[:, 2]], -1)
    av = lis(-.045, .045, (X - CO) @ unit(MU + unit(CO - EP)))
    ma = lis(-.020, .004, (X - PO) @ MU) * .6
    to = lis(.030, -.015, (X - EP) @ unit(CO - EP)) * .6
    d = lambda w: (w * (P[:, 0] >= 0), w * (P[:, 0] < 0))
    (b1, b2), (a1, a2), (m1, m2) = d((1 - av) * (1 - to)), d(av * (1 - ma)), d(av * ma)
    W = poids(len(P), SQ, torse=to, brasp=b1, brasm=b2, avantp=a1, avantm=a2, mainp=m1, mainm=m2)
    pe = np.stack([np.sign(P[:, 0]) * MU[0], 0 * P[:, 0] + MU[1], 0 * P[:, 0] + MU[2]], -1)
    pe = unit(pe - N * (pe * N).sum(1)[:, None]) * ST.get('couche', .85)
    mar.peau('bras', P, Q, ST['col_bas'](P, X[:, 0], P[:, 1], P[:, 2], 0 * P[:, 0]), W, 'poil', ST.get('lon_bras', .022), pe, ao=occlusion(f, P, N), N=N, **ST['peau'])


def faire(sortie, fin=1.):
    mar = Marionnette(ST['nom'], SQ)
    mar.info['os_plus'] = dict(ep=[float(v) for v in EP], co=[float(v) for v in CO], po=[float(v) for v in PO], ha=[float(v) for v in HA], ge=[float(v) for v in GE], ch=[float(v) for v in CH],
                               mu=[float(v) for v in MU], mn=[float(v) for v in MN], mt=[float(v) for v in MT], oeil=[float(v) for v in OE], ro=RO)
    s = lambda P: np.where(P[:, 0] >= 0, 1, 0)

    def cote(w, P):
        return w * (P[:, 0] >= 0), w * (P[:, 0] < 0)

    # ---- tête
    P, Q = sculpter(tete, (-.20, -.36, .74), (.20, .16, 1.12), .0062 * fin)
    N = C.normales(P, Q)
    q = P - T0
    x, y, z = np.abs(q[:, 0]), q[:, 1], q[:, 2]
    do = np.linalg.norm(np.stack([x, y, z], -1) - OR0, axis=1)
    wo = lis(.050, .030, do) * lis(.052, .070, z)
    if not ST.get('oreilles', True):
        wo = wo * 0
    op, om = cote(wo, P)
    wm = lis(MUZ[0], MUZ[1], -y) * lis(-.075, -.05, z)
    W = poids(len(P), SQ, tete=(1 - wo) * (1 - wm), oreillep=op, oreillem=om, museau=wm)
    lon = .0062 + .013 * lis(.20, .05, -y) + .034 * lis(.03, .11, x) * lis(.03, -.05, z) * lis(.13, -.01, -y) + .016 * lis(.0, .12, y)
    if ST['lon_tete']:
        lon = ST['lon_tete'](x, y, z)
    lon = np.where(wo > .2, .0060, lon)
    dd = np.linalg.norm(np.stack([x, y, z], -1) - (OE - T0), axis=1)
    lon = lon * np.clip(.18 + .82 * lis(RO + .002, RO + .024, dd), 0, 1)
    pe = unit(q - A(0, -.30, .03)) + A(0, .25, -.18) + A(0, .05, -1.1) * (lis(.05, .11, x) * lis(.02, -.06, z))[:, None]
    if ST['peigne_tete']:
        pe = ST['peigne_tete'](q)
    pe = np.where((wo > .3)[:, None], A(0, 0, 1) + N * .2, pe)
    pe = unit(pe - N * (pe * N).sum(1)[:, None]) * .88
    mar.peau('tete', P, Q, teinte_tete(P), W, 'poil', lon, pe, ao=occlusion(tete, P, N), N=N, **ST['peau'])

    # ---- mâchoire, langue, intérieur
    P, Q = sculpter(machoire, (-.08, -.28, .78), (.08, .02, .92), .0062 * fin)
    N = C.normales(P, Q)
    q = P - T0
    col = np.tile(BLANC * .92 if not ST.get('menton') else A(*ST['menton']), (len(P), 1))
    dedans = lis(-.056, -.050, q[:, 2])[:, None]
    col = col * (1 - dedans) + A(.11, .018, .016) * dedans
    pe = unit(A(0, .9, -.3) - N * (N @ A(0, .9, -.3))[:, None]) * .7
    mar.peau('machoire', P, Q, col, poids(len(P), SQ, machoire=np.ones(len(P), F)), 'poil', .009 * (1 - dedans[:, 0]) + .001, pe, N=N, ao=.85)
    P, Q = boule(T0 + LANGUE, (.022, .050, .009), 16, 10)
    mar.peau('langue', P, Q, (.42, .070, .062), poids(len(P), SQ, machoire=np.ones(len(P), F)), 'luisant', ao=.55)
    # truffe
    P, Q = boule(T0 + NEZ, TNEZ, 26, 18)
    q = P - (T0 + NEZ)
    P = P + A(0, 1, 0) * (.006 * np.exp(-((np.abs(q[:, 0]) - .013) / .006) ** 2 - ((q[:, 2] + .004) / .006) ** 2))[:, None] * (q[:, 1] < 0)[:, None]
    mar.peau('truffe', P, Q, (.010, .008, .008), poids(len(P), SQ, museau=np.ones(len(P), F)), 'luisant', rug=.22)

    # ---- yeux et paupières
    for s_, e in (('p', 1), ('m', -1)):
        c = OE * A(e, 1, 1)
        g = unit(A(.42 * e, -1, .05))
        P, Q = boule((0, 0, 0), RO, 34, 24)
        P = P @ rotx(math.pi / 2).T                                       # pôle vers -y
        mar.peau('oeil' + s_, P + c, Q, (.5, .5, .5), poids(len(P), SQ, **{'oeil' + s_: np.ones(len(P), F)}), 'oeil', N=unit(P), uv=P[:, [0, 2]] / RO, oeil=ST.get('oeil', .75), axe=[float(v) for v in g])
        for haut in (1, -1):
            b = np.linspace(-.06, 1.02, 11)[:, None] * math.pi / 2 * 1.02  # du bord de la paupière vers l'arrière
            a = np.linspace(0, math.pi, 26)[None]
            r = (RO * 1.07 + .0016 * np.exp(-(b / .12) ** 2)) * np.ones_like(a)
            L = np.stack([np.cos(a) * r, -np.sin(a) * np.cos(b) * r, haut * np.sin(a) * np.sin(b) * r], -1)
            L = np.concatenate([(L * np.array([.985, .96, .96]))[:1], L]).reshape(-1, 3)
            Q = grille_quads(12, 26)
            if haut < 0:
                Q = Q[:, ::-1]
            Rl = rotz(-math.atan2(g[0], -g[1]) * -1)
            L = (L @ Rl.T).astype(F)
            nn = unit(L) 
            bord = np.repeat(np.exp(-(np.concatenate([[0], np.arange(11)]) / 1.0) ** 2), 26)
            cc = A(*ST['paupiere']) * (1 - .75 * bord)[:, None]
            mar.peau('paup%s%s' % ('h' if haut > 0 else 'b', s_), L + c, Q, cc, poids(len(L), SQ, **{'paup%s%s' % ('h' if haut > 0 else 'b', s_): np.ones(len(L), F)}), 'poil', .0035, unit(np.cross(nn, A(1, 0, 0)) * -haut) * .6, N=nn, ao=.8)
        if not ST['sourcil']:
            continue
        # sourcil : une touffe claire, tout ce qu'il ressent
        P, Q = boule((0, 0, 0), (.0230, .0060, .0062), 18, 10)
        M_ = rotz(.42 * e) @ roty(.16 * e)
        P = P @ M_.T + (OE + A(-.002, -.006, .0455)) * A(e, 1, 1)
        nn = C.normales(P, Q)
        mar.peau('sourcil' + s_, P, Q, ST['sourcil'], poids(len(P), SQ, **{'sourcil' + s_: np.ones(len(P), F)}), 'poil', .017, np.tile(unit(A(.75 * e, -.35, .55)), (len(P), 1)) * .9, N=nn, ao=.95)
    # moustaches
    L = []
    rg = np.random.default_rng(4)
    for e in (1, -1):
        for i in range(ST['moustaches']):
            o = T0 + ST.get('dm', 0) + A(e * (.027 + .003 * (i % 3)), -.240 + .012 * (i // 3), -.036 + .007 * (i % 3))
            d = unit(A(e * 1., -.10 + .18 * rg.random(), .28 * rg.random() - .16))
            l = rg.uniform(.075, .120)
            L.append(tube([o, o + d * l * .5 + A(0, 0, .004), o + d * l + A(0, .01, -.014)], [ST.get('gm', .0009), ST.get('gm', .0009) * .7, .0002], 7, 4))
    P, Q = joindre(L or [boule(T0, .001, 4, 3)])
    mar.peau('moustaches', P, Q, (.62, .58, .50), poids(len(P), SQ, museau=np.ones(len(P), F)), 'luisant', rug=.5)

    # ---- bas du corps : ce que le gilet ne cache pas
    P, Q = sculpter(bas, (-.24, -.24, 0), (.24, .32, .86), .0100 * fin)
    P, Q, _ = garder(P, Q, (P[:, 2] < TAILLE) | (P[:, 2] > ENCOLURE) | (not ST['gilet']))
    N = C.normales(P, Q)
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    dj = np.minimum(cone(np.stack([x, y, z], -1), HA, GE, .092, .064), cone(np.stack([x, y, z], -1), GE, CH, .060, .046))
    wj = lis(.30, .215, z + .25 * np.clip(.03 - x, 0, 1)) * lis(.0, .05, x + .02)
    gen = lis(GE[2] + .035, GE[2] - .035, z)
    pie = lis(CH[2] + .026, CH[2] - .008, z - .35 * np.clip(-y - .02, 0, .1))
    que = lis(QUEUE[0][1] + .02, QUEUE[0][1] + .07, y)
    ax = A(*QUEUE[-1]) - A(*QUEUE[0])
    qu2 = lis(.35, .75, (P - A(*QUEUE[0])) @ ax / (ax @ ax))
    c1, c2 = cote(wj * (1 - gen), P)
    t1, t2 = cote(wj * gen * (1 - pie), P)
    f1, f2 = cote(wj * gen * pie, P)
    v = lis(.33, .42, z)
    hautc = (z > .6).astype(F) if ST['gilet'] else lis(.70, .80, z)
    tor = (1 - hautc) * lis(.47, .60, z)
    v = v * (1 - tor)
    W = poids(len(P), SQ, torse=(1 - wj) * tor * (1 - que), bassin=(1 - wj) * (1 - v - tor) * (1 - que) * (1 - hautc), ventre=(1 - wj) * v * (1 - que) * (1 - hautc), queue=que * (1 - qu2), queue2=que * qu2, cuissep=c1, cuissem=c2, tibiap=t1, tibiam=t2, piedp=f1, piedm=f2,
              cou=hautc * lis(.86, .78, z), tete=hautc * lis(.78, .86, z))
    col = GRIS * (.72 + .4 * bruit(P, 6.)[:, None])
    dev = lis(.06, -.08, y) * lis(.16, .30, z)
    col = col + (A(.050, .042, .036) - col) * (.85 * dev)[:, None]
    col = col + (A(.036, .030, .026) - col) * lis(.19, .08, z)[:, None]
    col = col + (A(.20, .17, .14) - col) * (que * .8)[:, None]
    gr = lis(.110, .140, -y) * lis(.045, .03, z)
    col = col + (A(.20, .15, .12) - col) * (gr * .6)[:, None]
    lon = .012 + .020 * lis(.06, .20, z) + .040 * que
    lon = np.where(z < .004, .001, lon)
    pe = np.tile(A(0, .12, -1), (len(P), 1)) + N * .1 + A(0, .8, .2) * que[:, None]
    pe = unit(pe - N * (pe * N).sum(1)[:, None]) * ST.get('couche', .85)
    if ST['col_bas']:
        col = ST['col_bas'](P, x, y, z, que)
    if ST['lon_bas']:
        lon = np.where(z < .004, .001, ST['lon_bas'](P, x, y, z, que))
    mar.peau('bas', P, Q, col, W, 'poil', lon, pe, ao=np.clip(occlusion(bas, P, N) * lis(-.02, .10, z) ** .3, 0, 1), N=N, **ST['peau'])

    # ---- mains
    P, Q = sculpter(main, (.34, -.13, .19), (.55, .12, .47), .0066 * fin)
    l = (P - PO) @ MU
    P, Q, _ = garder(P, Q, l > -.022)
    Qm = Q[:, ::-1]
    for s_, e in (('p', 1), ('m', -1)):
        p = P * A(e, 1, 1)
        N = C.normales(p, Q if e > 0 else Qm)
        Pg = PO + (P - PO) / F(GM)
        l, t, n = (Pg - PO) @ MU, (Pg - PO) @ MT, (Pg - PO) @ MN
        po = lis(.006, .018, cone(Pg, main_loc(.058, .026, .002), main_loc(.10, .03, .008), .016, .0125) - cone(Pg, main_loc(.022, .036, .006), main_loc(.054, .060, .016), .016, .0125)) * lis(.022, .034, t)
        do_ = lis(.048, .066, l) * (1 - po)
        av = lis(.004, -.022, l)
        W = poids(len(P), SQ, **{'pouce' + s_: po, 'doigts' + s_: do_, 'avant' + s_: av * (1 - po), 'main' + s_: (1 - po) * (1 - do_) * (1 - av)})
        col = np.tile(A(*ST['main']), (len(P), 1))
        paume = lis(.010, .020, n) * lis(.0, .02, l)
        col = col + (A(*ST['paume']) - col) * (.8 * paume)[:, None]
        griffe = lis(.098, .106, l + .012 * (np.abs(t) > .018)) * (1 - paume * .3)
        col = col + (A(*ST['griffe']) - col) * griffe[:, None]
        pe = np.tile(MU * A(e, 1, 1), (len(P), 1))
        mar.peau('main' + s_, p, Q if e > 0 else Qm, col, W, 'poil', (.0075 - .006 * np.maximum(paume, griffe)), pe * .7, ao=occlusion(main, P, C.normales(P, Q), (.006, .014, .03)), N=N)

    if ST.get('mains_plus'):
        ST['mains_plus'](mar)
    # ---- tricot
    if not ST['tricot']:
        bras_nus(mar)
        if ST.get('plus'):
            ST['plus'](mar)
        mar.ecrire(sortie)
        return mar
    P, Q = sculpter(tricot, (-.47, -.23, .38), (.47, .23, .85), .0112 * fin)
    N = C.normales(P, Q)
    X = P * np.where(P[:, :1] < 0, A(-1, 1, 1), A(1, 1, 1))
    x = X[:, 0]
    sb = (X - EP) @ unit(CO - EP)
    dt, db = tronc(P) - .004, np.minimum(cone(X, EP, CO, .066, .061), cone(X, CO, PO, .060, .055))
    bras = lis(-.018, .030, dt - db) * lis(-.02, .05, x - .125)
    av = lis(-.045, .045, (X - CO) @ unit(MU + unit(CO - EP)))
    ma = lis(-.020, .004, (X - PO) @ MU) * .6
    b1, b2 = cote(bras * (1 - av), P)
    a1, a2 = cote(bras * av * (1 - ma), P)
    m1, m2 = cote(bras * av * ma, P)
    vt = lis(.56, .46, P[:, 2])
    co = lis(.760, .800, P[:, 2]) * .6
    W = poids(len(P), SQ, torse=(1 - bras) * (1 - vt) * (1 - co), ventre=(1 - bras) * vt, cou=(1 - bras) * co, brasp=b1, brasm=b2, avantp=a1, avantm=a2, mainp=m1, mainm=m2)
    # mailles : u autour, v le long
    Rb = np.stack([MT, MN], 1)
    ang = np.arctan2((X - CO) @ MN, (X - CO) @ MT)
    lo1 = np.where(av > .5, .21 + (X - CO) @ MU, .21 + (X - CO) @ unit(CO - EP))
    u = np.where(bras > .5, ang * .060, np.arctan2(P[:, 0], -P[:, 1]) * .135)
    v = np.where(bras > .5, -lo1, P[:, 2])
    z = P[:, 2]
    col = (CREME if ST['laine'] is None else A(*ST['laine'])) * (.86 + .22 * bruit(P, 5., 3))[:, None]
    bordc = lis(.016, .0, np.abs((X - PO) @ MU + .012)) * bras
    col = col * (1 - .10 * bordc)[:, None]
    ao = occlusion(tricot, P, N) * np.where((bras < .5) & (z < .74), .8, 1)
    mar.peau('tricot', P, Q, col, W, 'laine', .0045, uv=np.stack([u, v], -1), ao=ao, N=N)

    # ---- gilet de tweed
    P, Q = sculpter(gilet, (-.24, -.23, .25), (.24, .24, .80), .0108 * fin)
    N = C.normales(P, Q)
    z = P[:, 2]
    vt, ba = lis(.60, .46, z), lis(.40, .32, z)
    W = poids(len(P), SQ, torse=1 - vt, ventre=vt * (1 - ba), bassin=vt * ba)
    col = np.tile(A(*ST['etoffe']), (len(P), 1))
    dedans = lis(.016, .009, tronc(P))
    col = col * (1 - .6 * dedans)[:, None]
    uv = np.stack([np.arctan2(P[:, 0], -P[:, 1]) * .17, z], -1)
    mar.peau('gilet', P, Q, col, W, ST.get('sorte_gilet', 'tissu'), .0030, uv=uv, ao=np.clip(occlusion(gilet, P, N) + .1, 0, 1) * (1 - .5 * dedans), N=N)

    # ---- boutons, chaîne de montre
    def pose(x, z, h=.026):
        """Point posé sur le gilet, devant."""
        y = np.linspace(-.30, 0, 400, dtype=F)
        p = np.stack([0 * y + x, y, 0 * y + z], -1)
        d = tronc(p) - F(h)
        i = int(np.argmax(d < 0))
        return p[i]
    L = []
    for k in range(5):
        c = pose(.0, .375 + k * .048)
        p, q = boule((0, 0, 0), (.0088, .0042, .0088), 16, 10)
        L.append((p + c + A(0, .001, 0), q))
    P, Q = joindre(L)
    wz = lambda P: poids(len(P), SQ, torse=1 - lis(.60, .46, P[:, 2]), ventre=lis(.60, .46, P[:, 2]) * (1 - lis(.40, .32, P[:, 2])), bassin=lis(.60, .46, P[:, 2]) * lis(.40, .32, P[:, 2]))
    L2 = []
    a, b = pose(.0, .470), pose(.098, .445)
    for i in range(27):
        t = i / 26
        x_ = .004 + .096 * t
        z_ = .470 - .025 * t - .046 * math.sin(t * math.pi)
        p = pose(x_, z_, .024)
        o = rotx(.5) if i % 2 else rotz(.9)
        r = np.linspace(0, TAU, 9)
        d = unit(A(.096, 0, -.025 - .046 * math.pi * math.cos(t * math.pi)))
        e1 = unit(np.cross(d, A(0, 1, 0))) if i % 2 else A(0, -1, 0)
        ring = [p + d * math.cos(w) * .0036 + e1 * math.sin(w) * .0026 for w in r]
        L2.append(tube(ring, .0009, 12, 5))
    P2, Q2 = joindre(L2)
    P, Q = joindre([(P, Q), (P2, Q2)])
    if not ST['chaine']:
        P, Q = joindre(L)
    mar.peau('laiton', P, Q, (.83, .52, .17), wz(P), 'laiton', rug=.25)

    # ---- la montre de gousset (os de la main gauche quand il la sort), le nœud papillon (17 h 10), la loupe plus tard
    c = T0 + A(0, -.0, 0)
    c = A(0, -.108, .782)
    L = []
    for e in (1, -1):
        b_ = np.linspace(0, 1, 14)[:, None]
        a_ = np.linspace(0, TAU, 18, endpoint=False)[None]
        larg = .012 + .024 * b_ ** .8
        ep = .0085 * (1 - .15 * b_) * np.sin(np.clip(b_ * 1.02, 0, 1) * math.pi * .97 + .05) ** .25
        p = np.stack([e * b_ * .052 + 0 * a_, -np.sin(a_) * ep - .004 * np.sin(b_ * 6) * 0, np.cos(a_) * larg * (1 + .05 * np.cos(a_ * 3))], -1).reshape(-1, 3)
        q = grille_quads(14, 18, True)
        L.append((p + c, q if e > 0 else q[:, ::-1]))
    L.append(tuple([boule(c + A(0, -.004, 0), (.0125, .0115, .0135), 16, 12)[0], boule(c, 1, 16, 12)[1]]))
    P, Q = joindre(L)
    mar.peau('noeud', P, Q, (.30, .018, .030), poids(len(P), SQ, torse=np.full(len(P), .5, F), cou=np.full(len(P), .5, F)), 'tissu', .001, uv=P[:, [0, 2]] * 2, groupe='noeud')
    if ST.get('plus'):
        ST['plus'](mar)
    mar.ecrire(sortie)
    return mar


preparer()

if __name__ == '__main__':
    o = dict((a[2:].split('=') + ['1'])[:2] for a in sys.argv[1:] if a.startswith('--'))
    faire([a for a in sys.argv[1:] if a[:2] != '--'][0], float(o.get('fin', 1)))
