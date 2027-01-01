"""Cochon-dinde : les plumes (vraies barbes, rachis, fentes), leur pose en rangs, le duvet (numpy seul).

Repère d'une plume : pied à l'origine, +Y vers la pointe, +Z face visible, mètres.
"""
import math

import numpy as np

import cochon_dinde_forme as C
import cochon_dinde_pieces as K
from cochon_dinde_forme import A, F, lis, rotx, roty, rotz, unit


# ---------------------------------------------------------------- une plume

def _contour(forme, s):
    s = np.clip(s, 0, 1)

    def bout(a, p, q):
        return np.maximum(1 - np.clip((s - a) / (1 - a), 0, 1) ** p, 0) ** q
    if forme == 'couverture':
        return lis(-.18, .50, s) * bout(.50, 2.4, .55)
    if forme == 'ecaille':                      # large et ronde, presque carrée au bout
        return lis(-.25, .48, s) * bout(.62, 2.6, .52)
    if forme == 'remige':
        return lis(-.22, .22, s) * (1 - .18 * s) * bout(.66, 2.0, .62)
    if forme == 'rectrice':
        return (.30 + .70 * lis(-.05, .88, s)) * lis(-.06, .06, s) * bout(.86, 2.2, .50)
    return lis(-.15, .35, s) * bout(.35, 1.9, .70)          # plumule


def plume(forme, L, W, nb=46, seg=4, courbe=.0, voute=.22, lache=.0, graine=0, rachis=.0011, fentes=2, dissym=0.):
    """L longueur, W demi-largeur, courbe = flèche au bout (m, vers le bas), lache = barbes libres 0..1."""
    g = np.random.default_rng(graine)
    Ps, Qs, B = [], [], []
    n0 = 0
    s0 = .07 if forme != 'rectrice' else .035
    for cote in (-1, 1):
        wc = W * (1 + dissym * cote)
        # les bouts des barbes sont semés régulièrement le long du contour ; les pieds s'en déduisent
        ss = 1 - np.linspace(1, 0, 900) ** 2
        cx, cy = wc * _contour(forme, ss), L * ss
        arc = np.concatenate([[0], np.cumsum(np.hypot(np.diff(cx), np.diff(cy)))])
        a0 = (52, 24) if forme != 'plumule' else (58, 30)
        pied = ss - cx / np.tan(np.radians(a0[0] + (a0[1] - a0[0]) * ss)) / L
        d0 = arc[np.argmax(pied > s0)]
        e = np.interp(d0 + (arc[-1] * .997 - d0) * (np.arange(nb) + .5) / nb, arc, ss)
        we = wc * _contour(forme, e)
        si = e - we / np.tan(np.radians(a0[0] + (a0[1] - a0[0]) * e)) / L
        si = np.clip(np.maximum.accumulate(np.minimum(si, .965 + .02 * e)), s0, None)
        si = si + np.linspace(0, .006, nb)
        # touffes : par endroits les barbes s'écartent
        saut = np.zeros(nb)
        for _ in range(fentes):
            k = g.integers(int(nb * .30), nb)
            saut[k:] += g.uniform(.5, 1.3) * g.choice((-1, 1))
        saut -= np.linspace(saut[0], saut[-1], nb)
        e = e + .010 * saut * (we / wc) + g.normal(0, .004 + .022 * lache, nb)
        we = we * (1 + g.normal(0, .018 + .10 * lache, nb)) + .0003
        t = np.linspace(0, 1, seg + 1)
        x = we[:, None] * (t ** (1 + .10 * lache))[None]
        y = L * (si[:, None] + (e - si)[:, None] * (.72 * t + .28 * t * t)[None])
        tx, ty = np.gradient(x, axis=1), np.gradient(y, axis=1)
        nn = np.hypot(tx, ty) + 1e-9
        px, py = -ty / nn, tx / nn
        # largeur : ce qui sépare une barbe de la suivante
        ec = np.abs(np.gradient(x, axis=0) * px + np.gradient(y, axis=0) * py)
        ec = np.clip(ec, .1 * L / nb, 2.2 * L / nb)
        larg = ec * (.68 - .36 * lache) * (1 - .10 * t - .45 * t ** 7)
        vague = lache * .0022 * np.sin(t[None] * g.uniform(3, 7, nb)[:, None] + g.uniform(0, 6, nb)[:, None]) * t[None]
        for k, sg in ((0, -1), (1, 1)):
            X = (x + sg * larg * px + vague) * cote
            Y = y + sg * larg * py
            Z = sg * larg * .22 + lache * .004 * g.normal(0, 1, nb)[:, None] * t[None] ** 1.5
            Ps.append(np.stack([X, Y, Z], -1))
        q = []
        m = seg + 1
        for k in range(seg):
            b = np.arange(nb) * m + k
            f = np.stack([b, b + 1, b + nb * m + 1, b + nb * m], -1) + n0
            q.append(f if cote < 0 else f[:, ::-1])
        Qs.append(np.concatenate(q))
        B.append(np.repeat(g.uniform(.05, 1, nb)[:, None], m, 1).ravel())
        B.append(B[-1])
        n0 += 2 * nb * m
    # rachis
    u = np.linspace(-.02, .985, 16)
    rp, rq = K.tube(np.stack([0 * u, u * L, 0 * u + .0003], -1), rachis * np.clip(1.25 - 1.15 * u, .12, 1.25), 5)
    Ps = [p.reshape(-1, 3) for p in Ps] + [rp]
    Qs.append(rq + n0)
    B.append(np.full(len(rp), 0.))
    P = np.concatenate(Ps).astype(F)
    u = np.clip(P[:, 1] / L, 0, 1.05)
    uv = np.stack([P[:, 0] / (2.2 * W) + .5, P[:, 1] / L], -1).astype(F)
    P[:, 2] += -voute * W * (P[:, 0] / W) ** 2 - courbe * u ** 2
    return P, np.concatenate(Qs), uv, np.concatenate(B).astype(F)


# type -> (fabrique, matière) ; plusieurs exemplaires de chaque pour que rien ne se répète
TYPES = {
    'plumule': [dict(forme='plumule', L=.066, W=.0210, nb=84, seg=6, courbe=.014, lache=.55, graine=i, fentes=4, rachis=.00035) for i in range(4)],
    'passage': [dict(forme='couverture', L=.066, W=.0205, nb=52, seg=4, courbe=.002, lache=.28, graine=10 + i, fentes=3, rachis=.0007) for i in range(4)],
    'couverture': [dict(forme='ecaille', L=.082, W=.0265, nb=64, seg=4, courbe=.009, lache=.05, graine=20 + i, fentes=2, rachis=.0009) for i in range(5)],
    'culotte': [dict(forme='couverture', L=.052, W=.0170, nb=38, seg=4, courbe=.004, lache=.35, graine=30 + i, fentes=2, rachis=.0006) for i in range(3)],
    'aile': [dict(forme='ecaille', L=.055, W=.0185, nb=48, seg=4, courbe=.004, lache=.04, graine=40 + i, fentes=1, rachis=.0008) for i in range(3)],
    'remige': [dict(forme='remige', L=.190, W=.0165, nb=110, seg=4, courbe=.012, voute=.15, lache=.03, graine=50 + i, fentes=3, rachis=.0017, dissym=.28) for i in range(3)],
    'rectrice': [dict(forme='rectrice', L=.430, W=.0520, nb=180, seg=6, courbe=.020, voute=.13, lache=.02, graine=60 + i, fentes=4, rachis=.0022) for i in range(5)],
    'suscaudale': [dict(forme='rectrice', L=.248, W=.0440, nb=124, seg=5, courbe=.016, voute=.16, lache=.04, graine=70 + i, fentes=3, rachis=.0017) for i in range(4)],
    'croupion': [dict(forme='ecaille', L=.155, W=.0330, nb=80, seg=5, courbe=.012, voute=.2, lache=.10, graine=80 + i, fentes=3, rachis=.0013) for i in range(4)],
}


# ---------------------------------------------------------------- les rangs sur le corps

def _surface(O, D, loin=.34, n=70):
    """Premier point du corps rencontré en venant de l'extérieur, le long de O + r D."""
    r = np.linspace(loin, .02, n, dtype=F)
    P = (O[:, None] + D[:, None] * r[None, :, None]).reshape(-1, 3)
    d = C.champ(P).reshape(len(O), n)
    i = (d < 0).argmax(1)
    ok = (d.min(1) < 0) & (d[:, 0] > 0)
    i = np.maximum(i, 1)
    k = np.arange(len(O))
    a, b = d[k, i - 1], d[k, i]
    rr = r[i - 1] + (r[i] - r[i - 1]) * a / (a - b + 1e-9)
    return O + D * rr[:, None], ok, rr


def rangs(graine=4):
    """Pose au repos : pied, sens, normale, type, échelle, teinte (0 rose, 1 bronze), tangage, hasard."""
    g = np.random.default_rng(graine)
    O, D, T, E, TE, PI, FL = [], [], [], [], [], [], []

    def rang(o, psi, lam, demi, thmax, typ, ech, teinte, pitch, dec, flot, trou=0.):
        e2 = A(0, math.sin(psi), math.cos(psi))
        axe = A(0, math.cos(psi), -math.sin(psi))        # vers l'arrière
        # combien de plumes : d'après la largeur et le rayon local
        ray = .19 * math.cos(lam) + .02
        pas = demi * 1.18 * ech / ray
        k = int(thmax / pas)
        th = (np.arange(-k, k + 1) + (.5 if dec else 0)) * pas
        th = th + g.normal(0, .10 * pas, len(th))
        d = math.cos(lam) * (np.sin(th)[:, None] * A(1, 0, 0) + np.cos(th)[:, None] * e2) + math.sin(lam) * axe
        bord = np.abs(th) / thmax
        for i in range(len(th)):
            if g.random() < trou * bord[i] ** 4:
                continue
            O.append(A(*o))
            D.append(d[i])
            T.append(typ)
            E.append(ech * g.uniform(.93, 1.08) * (1 - .22 * lis(.80, 1, bord[i])))
            TE.append(np.clip(teinte - .30 * lis(.86, 1, bord[i]) + g.normal(0, .06), 0, 1))
            PI.append(math.radians(pitch) * g.uniform(.8, 1.25))
            FL.append(flot + A(g.normal(0, .12), 0, -.75 * abs(math.sin(th[i])) ** 1.5 * (.55 + .45 * (lam < .6))))
    ar = A(0, 1, 0)
    dg = math.radians
    # collerette rose : les rangs avancent régulièrement au sommet du dos comme sur l'épaule
    for k, (o, psi, th, e) in enumerate((((0, -.225, .530), 30, 104, .78), ((0, -.199, .515), 27, 114, .90), ((0, -.173, .498), 24, 120, 1.0),
                                         ((0, -.146, .480), 20, 120, 1.05), ((0, -.120, .462), 16, 116, 1.08), ((0, -.093, .447), 12, 110, 1.08),
                                         ((0, -.068, .438), 8, 106, 1.04))):
        rang(o, dg(psi), 0, .0165, dg(th), 'plumule', e, .0 + .02 * k, 21, k % 2, ar + A(0, 0, -.25), 0. if k else .1)
    # passage : rose cerné de bronze
    for k, (y, psi, th, te) in enumerate(((-.046, 5, 103, .20), (-.027, 3, 101, .40), (-.007, 1, 99, .60))):
        rang((0, y, .43), dg(psi), 0, .0190, dg(th), 'passage', 1.08, te, 17, k % 2, ar, .15)
    # manteau
    y = .014
    k = 0
    while y < .150:
        u = (y - .014) / .136
        rang((0, y, .425), 0, 0, .0245, dg(97 + 32 * u), 'couverture', .92 + .20 * u, .84 + .25 * u, 13 - 4 * min(1., u * 2), k % 2, ar, .1)
        y += .0285 + .004 * u
        k += 1
    for lam in (8, 17.5, 27, 37, 47, 57, 67, 77):
        rang((0, .150, .425), 0, dg(lam), .0255, dg(136 if lam < 20 else 166), 'couverture', 1.14 - .10 * lam / 70, 1.0, 10, k % 2, ar * (1 - lam / 95) + A(0, 0, -.55 * lam / 70), .1)
        k += 1
    O, D = np.array(O, F), np.array(D, F)
    P, ok, _ = _surface(O, D)
    T, E, TE, PI, FL = np.array(T), np.array(E, F), np.array(TE, F), np.array(PI, F), np.array(FL, F)
    # culottes : manchons de plumes sur les cuisses
    o2, d2, t2, e2, te2, pi2, f2 = [], [], [], [], [], [], []
    for s in (1, -1):
        for k, z in enumerate((.345, .325, .305, .285, .265, .246, .230, .216, .204)):
            n = 16 - k
            c = A(s * (.092 + .011 * k / 7), .125 + .022 * k / 7, z)
            for i in range(n):
                a = 2 * math.pi * (i + .5 * (k % 2)) / n + g.normal(0, .05)
                o2.append(c)
                d2.append(A(math.cos(a), math.sin(a), 0))
                t2.append('culotte')
                e2.append((1.18 - .045 * k) * g.uniform(.92, 1.08))
                te2.append(.95 - .035 * k)
                pi2.append(math.radians(11) * g.uniform(.7, 1.3))
                f2.append(A(0, .25, -1) + A(math.cos(a), math.sin(a), 0) * .1)
    o2, d2 = np.array(o2, F), np.array(d2, F)
    p2, ok2, r2 = _surface(o2, d2, .125, 50)
    ok2 &= r2 < .118
    P = np.concatenate([P, p2])
    ok = np.concatenate([ok, ok2])
    T = np.concatenate([T, t2])
    E, TE, PI = [np.concatenate([a, np.array(b, F)]) for a, b in ((E, e2), (TE, te2), (PI, pi2))]
    FL = np.concatenate([FL, np.array(f2, F)])
    # rien sur les jambes de devant
    ok &= ~((P[:, 1] < -.10) & (P[:, 2] < .30))
    P, T, E, TE, PI, FL = [a[ok] for a in (P, T, E, TE, PI, FL)]
    N = unit(C.gradient(C.champ, P, .004))
    d = unit(FL - N * (FL * N).sum(1)[:, None])
    return dict(P=P, D=d, N=N, T=T, E=E, TE=TE, PI=PI, H=g.random(len(P)).astype(F), G=g.integers(0, 60, len(P)))


def aile_plumes(graine=8):
    """Plumes d'une aile (gauche) dans son plan : p le long de l'aile, q vers le haut, h l'épaisseur."""
    g = np.random.default_rng(graine)
    L = []

    def h(p, q):
        return .026 * np.sqrt(np.clip(1 - ((p - .055) / .115) ** 2 - (q / .085) ** 2, 0, 1)) + .004
    # primaires et secondaires, la plus haute dessus
    for i in range(12):
        u = i / 11
        L.append(('remige', .052 + .050 * u - .012 * u * u, -.050 + .088 * u - .022 * u * u, .003 + .0015 * i, -15 + 17 * u, .84 + .18 * math.sin(math.pi * (.15 + .62 * u)), .9, 2.0))
    for k, (p0, n, e, a0, a1) in enumerate(((.080, 9, 1.32, -17, 6), (.058, 9, 1.16, -19, 6), (.037, 8, 1.06, -22, 7), (.016, 8, .96, -25, 8), (-.004, 7, .86, -28, 9), (-.022, 6, .78, -32, 10), (-.038, 5, .72, -36, 12))):
        for i in range(n):
            u = (i + .5 * (k % 2) * .6) / (n - 1)
            hq = .060 * math.sqrt(max(.05, 1 - ((p0 - .04) / .105) ** 2))
            q = -hq + 2 * hq * min(u, 1)
            p = p0 + .022 * math.sin(math.pi * min(u, 1)) + g.normal(0, .0015)
            L.append(('aile', p, q, float(h(p, q)) + .007 + .0020 * k, a0 + (a1 - a0) * u + g.normal(0, 2), e * g.uniform(.95, 1.06), .95 - .07 * k, 7))
    for k, (p0, n, hq) in enumerate(((-.024, 7, .056), (-.042, 6, .050), (-.056, 5, .040), (-.066, 4, .026))):       # duvet rose de l'épaule
        for i in range(n):
            u = (i + .5 * (k % 2)) / (n - .5)
            L.append(('plumule', p0 + g.normal(0, .002), -hq + 2 * hq * u, .014 + .0035 * k, -34 + 44 * u, .92, .16 - .06 * k, 8))
    return L


EPAULE = A(.176, -.085, .470)


def repere_aile(c):
    """Colonnes p, q, h de l'aile gauche, et son origine. Tombante quand il parade."""
    a = c['aile']
    p = unit(A(.10 + .20 * a, 1.0 - .30 * a, -.26 - .62 * a))
    h = unit(A(1, -.06 + .05 * a, .16 + .10 * a))
    h = unit(h - p * (h @ p))
    q = np.cross(h, p)
    return np.stack([p, q, h], -1), EPAULE + A(.006 + .030 * a + .010 * c['gonfle'] + .005 * c['souffle'], 0, -.02 * a)


CROUPION = A(0, .262, .515)
RANGS_QUEUE = [  # type, nombre, longueur relative, avance (m), inclinaison en plus, ouverture relative
    ('rectrice', 19, 1.0, .000, 0, 1.0), ('suscaudale', 16, 1.0, .010, 3, .98), ('croupion', 13, .98, .019, 7, .94), ('croupion', 10, .62, .026, 13, .88)]


def queue(c):
    """Matrices de la roue : (type, n° , base 3x3, pied, échelle)."""
    r = c['roue']
    out = []
    for typ, n, e, av, inc, rel in RANGS_QUEUE:
        for i in range(n):
            u = (i + .5) / n * 2 - 1
            o = lis(0, 1, np.float64(r * 1.22 - .22 * (1 - abs(u))))
            el = math.radians(-56 + (56 + 74) * lis(0, .85, np.float64(r)) + inc * (.4 + .6 * r))
            ouv = math.radians(13 + (104 - 13) * o) * rel
            phi = u * ouv
            up = A(0, math.cos(el), math.sin(el))
            nr = A(0, -math.sin(el), math.cos(el))              # face visible : vers l'avant et le haut
            d = math.cos(phi) * up + math.sin(phi) * A(1, 0, 0)
            d = unit(d + nr * (.05 - .10 * abs(u) * r))
            pi = nr * (av + .0011 * (n / 2 - abs(u) * n / 2)) + A(1, 0, 0) * (.030 * u) + up * .012
            fr = c['frisson'] * .035 * math.sin(c['t'] * 2 * math.pi * 9 + i * 1.3)
            toit = 1 - lis(.10, .60, np.float64(r))             # repliée, la queue fait le toit
            nn = unit(nr + A(1, 0, 0) * (.16 * u + fr + 1.25 * u * toit))
            pi = pi - nr * (.040 * u * u * toit)
            nn = unit(nn - d * (nn @ d))
            out.append((typ, i, np.stack([np.cross(d, nn), d, nn], -1), pi, e * (1 - .05 * u * u + .010 * math.sin(i * 7.3)), i * 5 + n))
    return out


class Plumage:
    def __init__(self):
        self.R = rangs()
        self.aile = aile_plumes()
        c = K.pose()
        q = queue(c)
        R = self.R
        g = np.random.default_rng(3)
        L = [(t, int(n) % len(TYPES[t])) for t, n in zip(R['T'], R['G'])]
        col = [np.stack([R['TE'], R['H']], -1)]
        for s in (1, -1):
            L += [(a[0], (i * 7 + (s > 0)) % len(TYPES[a[0]])) for i, a in enumerate(self.aile)]
            col.append(np.array([(a[6], g.random()) for a in self.aile]))
        L += [(a[0], a[5] % len(TYPES[a[0]])) for a in q]
        col.append(np.array([(1, g.random()) for a in q]))
        self.liste, self.couleur = L, np.concatenate(col).astype(F)

    def matrices(self, c):
        R = self.R
        e = .004
        p = K.deformer(R['P'], c)
        d = (K.deformer(R['P'] + R['D'] * e, c) - p) / e
        n = unit(K.deformer(R['P'] + R['N'] * e, c) - p)
        d = unit(d - n * (d * n).sum(1)[:, None])
        ph = R['H'] * 6.28 + R['P'][:, 1] * 20
        loc = np.exp(-((R['P'][:, 1] - .05) / .16) ** 2)
        a = R['PI'] + math.radians(24) * c['gonfle'] * (.7 + .5 * R['H'])
        a = a + c['frisson'] * .16 * np.sin(c['t'] * 2 * math.pi * 7 + ph) * loc
        ca, sa = np.cos(a)[:, None], np.sin(a)[:, None]
        d, n = d * ca + n * sa, n * ca - d * sa
        ech = R['E'] * (1 + .06 * c['gonfle'])
        M = np.zeros((len(self.liste), 4, 4))
        M[:, 3, 3] = 1
        k = len(p)
        M[:k, :3, 0] = np.cross(d, n) * ech[:, None]
        M[:k, :3, 1] = d * ech[:, None]
        M[:k, :3, 2] = n * ech[:, None]
        M[:k, :3, 3] = p - n * .0015
        RB, T = K.corps_rigide(c)
        B, o = repere_aile(c)
        for s in (1, -1):
            S = np.diag([s, 1., 1.])
            for i, (typ, pp, q, h, ang, ech, te, pit) in enumerate(self.aile):
                al = math.radians(ang * (1 + .35 * c['aile']) - 14 * c['aile'] * (typ == 'remige'))
                pr = math.radians(pit + 7 * c['gonfle'])
                dl = A(math.cos(al) * math.cos(pr), math.sin(al) * math.cos(pr), math.sin(pr) - .03)
                dl = unit(dl)
                nl = unit(A(0, -.10 if typ == 'remige' else 0, 1) - dl * (dl @ A(0, -.10 if typ == 'remige' else 0, 1)))
                x = np.cross(dl, nl)
                m = S @ B @ np.stack([x, dl, nl], -1)
                m[:, 0] *= s                                  # garde un repère direct
                M[k, :3, :3] = RB @ m * ech
                M[k, :3, 3] = RB @ (S @ (o + B @ A(pp, q, h)) - A(0, 0, .38)) + A(0, 0, .38) + T
                k += 1
        pq = K.deformer(CROUPION[None], c)[0]
        for typ, i, m, off, ech, _ in queue(c):
            M[k, :3, :3] = RB @ m * ech
            M[k, :3, 3] = pq + RB @ off
            k += 1
        return M

    def moignon(self, c, s):
        """Corps de l'aile, sous les plumes (ellipsoïde aplati)."""
        u = np.linspace(0, math.pi, 14)
        v = np.linspace(0, 2 * math.pi, 24, endpoint=False)
        q = np.stack([(np.cos(u)[:, None] * np.ones(24)) * .066 + .068, np.sin(u)[:, None] * np.cos(v) * .046, np.sin(u)[:, None] * np.sin(v) * .010 + .002], -1).reshape(-1, 3)
        B, o = repere_aile(c)
        M, T = K.corps_rigide(c)
        S = np.diag([s, 1., 1.])
        P = (o + q @ B.T) @ S
        Q = K.grille_quads(14, 24, True)
        return ((P - A(0, 0, .38)) @ M.T + A(0, 0, .38) + T).astype(F), Q if s > 0 else Q[:, ::-1]

    def couvert(self, P, teinte=False):
        """1 sous le plumage, 0 sur la peau nue (pour le poil et la couleur) ; et la teinte de la plume voisine."""
        R = self.R
        m = R['P'] + R['D'] * (.030 * R['E'])[:, None]
        out, te = np.empty(len(P), F), np.empty(len(P), F)
        for i in range(0, len(P), 4000):
            b = P[i:i + 4000]
            d = (b ** 2).sum(1)[:, None] + (m ** 2).sum(1)[None] - 2 * b @ m.T
            j = d.argmin(1)
            out[i:i + 4000] = np.sqrt(np.maximum(d[np.arange(len(b)), j], 0))
            te[i:i + 4000] = R['TE'][j]
        o = 1 - lis(.014, .034, out)
        return (o, te) if teinte else o


# ---------------------------------------------------------------- le duvet

def duvet(P, Q, plumage, nombre=70000, graine=1, pts=5):
    """Racines, directions et longueurs des poils au repos ; rend un dict prêt pour `duvet_pose`."""
    g = np.random.default_rng(graine)
    a = np.linalg.norm(np.cross(P[Q[:, 2]] - P[Q[:, 0]], P[Q[:, 3]] - P[Q[:, 1]]), axis=1)
    c = P[Q].mean(1)
    H = C.vers_tete(c)
    f, z, ax = -H[:, 1], H[:, 2], np.abs(H[:, 0])
    tete = (np.linalg.norm(H, axis=1) < .15) | (ax > .06) & (z > .06)
    # densité
    dens = np.ones(len(Q), F)
    dens[tete] = 2.3
    dens *= 1 - .97 * lis(.172, .186, f)                                   # groin nu
    X = np.stack([ax, H[:, 1], z], -1)
    dens *= lis(.0345, .046, np.linalg.norm(X - C.OEIL, axis=1))
    dens *= np.where(tete & (f > .05) & (np.abs(z - C.levre(ax, f)) < .0035), 0, 1)
    or_ = (ax > .075) & (z > .085)
    N = C.normales(P, Q)
    nc = unit(N[Q].mean(1))
    dedans = or_ & ((nc @ (C.RT @ A(0, -1, 0))) > .25)
    dens[dedans] *= .35
    co, te = plumage.couvert(c, True)
    col_ = co * (1 - lis(.10, .22, te))                                    # bourre de duvet entre les plumes roses
    dens *= np.maximum(1 - co, .30 * col_)
    dens *= lis(.040, .050, c[:, 2])
    p = a * dens
    i = g.choice(len(Q), nombre, p=p / p.sum())
    w = g.random((nombre, 2))
    w = np.stack([(1 - w[:, 0]) * (1 - w[:, 1]), w[:, 0] * (1 - w[:, 1]), w[:, 0] * w[:, 1], (1 - w[:, 0]) * w[:, 1]], -1)[:, :, None]
    R = (P[Q[i]] * w).sum(1).astype(F)
    n = unit((N[Q[i]] * w).sum(1))
    H = C.vers_tete(R)
    f, z, ax = -H[:, 1], H[:, 2], np.abs(H[:, 0])
    t = tete[i]
    # longueur (m)
    L = np.full(nombre, .0200)
    L = np.where(R[:, 2] < .25, .0125, L)
    L = np.where(R[:, 2] < .075, .0165, L)
    joue = np.exp(-(((np.stack([ax, H[:, 1], z], -1) - A(.095, .010, -.050)) / .060) ** 2).sum(-1))
    Lt = .0100 + .0190 * joue + .007 * lis(.05, -.06, f) - .0062 * lis(.06, .15, f)
    Lt = np.where(or_[i], np.where(dedans[i], .0075, .0125), Lt)
    L = np.where(t, Lt, L) * g.uniform(.55, 1.25, nombre)
    bourre = col_[i]
    L = L * (1 - bourre) + .027 * bourre * g.uniform(.5, 1.2, nombre)
    # sens
    dt = np.stack([np.sign(H[:, 0]) * (.35 + .5 * lis(.0, .1, ax)), np.full(nombre, 1.), -.55 + 0 * z], -1)
    o = np.stack([np.sign(H[:, 0]) * .70, np.full(nombre, .25), np.full(nombre, .68)], -1)
    dt = np.where(or_[i][:, None], o, dt) @ C.RT.T
    dc = np.stack([.25 * np.sign(R[:, 0]), np.full(nombre, .55), np.full(nombre, -.80)], -1)
    dc = dc + bourre[:, None] * A(0, .9, .35)
    d = np.where(t[:, None], dt, dc) + g.normal(0, .24, (nombre, 3))
    # épis : le poil tourne doucement d'un endroit à l'autre
    k = np.sin(R * A(61, 47, 53) @ A(1, 1, 1))[:, None]
    d = d + np.cross(n, d) * k * .35
    d = unit(d - n * (d * n).sum(1)[:, None])
    lev = g.uniform(.35, .85, nombre) + .20 * or_[i] + .35 * bourre
    # couleur : joues et oreilles rosies, museau plus chaud, crinière de paille
    rose = np.clip(.85 * joue * t + .55 * or_[i] + .45 * lis(.06, .15, f) * t + .55 * bourre + .15, 0, 1)
    return dict(rose=rose.astype(F), R=R, n=n, d=d, L=L.astype(F), lev=lev.astype(F), pts=pts, h=g.random(nombre).astype(F), t=t)


def duvet_pose(U, c):
    e = .003
    p = K.deformer(U['R'], c)
    n = unit(K.deformer(U['R'] + U['n'] * e, c) - p)
    d = unit(K.deformer(U['R'] + U['d'] * e, c) - p)
    d = unit(d - n * (d * n).sum(1)[:, None])
    t = np.linspace(0, 1, U['pts'], dtype=F)[None, :, None]
    lev = (U['lev'] * (1 + .6 * c['gonfle']))[:, None, None]
    L = U['L'][:, None, None]
    q = d[:, None] * (t * (1 - .35 * lev) + .25 * lev * t * t) + n[:, None] * lev * (t - .42 * t * t)
    q = q + A(0, 0, -.10) * t * t
    return (p[:, None] + q * L - n[:, None] * .0004).astype(F)
