"""Les trophées du salon du feu : la boîte à outils (formes, pelage, yeux, écussons, matières).

Deux étages : la géométrie est en numpy pur (on sculpte et on regarde sans la file, voir
`trophees2.py --argile`) ; Blender n'intervient qu'à la fin (`monter`).

Un trophée = une liste de PIÈCES au repos + une fonction `etat(t, reve)` qui rend des contrôles. Chaque
image, chaque pièce est recalculée : d'abord son geste à elle (`local`), puis le mouvement de la tête,
dosé par point (`w` : 0 au col, 1 sur le crâne). Pas d'armature, pas de raccord qui craque.
Repère : origine au mur, face vers -Y, Z haut, mètres.
"""
import math
import os

import numpy as np

import cochon_dinde_forme as C
import cochon_dinde_pieces as K
from cochon_dinde_forme import A, F, cone, ell, lis, ote, rotx, roty, rotz, uni, unit

TAU = math.tau


# ---------------------------------------------------------------- contrôles communs

REPOS = dict(lacet=0., tangage=0., roulis=0., avance=0., souffle=0.,
             regard_x=0., regard_z=0., paup_g=.22, paup_d=.22, paup_bas=.12, sourcil=0.,  # sourcil : -1 fâché, +1 navré
             oreille_g=0., oreille_d=0., bouche=0., nez=0., t=0.)


def courbe(t, pts):
    if t <= pts[0][0]:
        return pts[0][1]
    for (a, x), (b, y) in zip(pts, pts[1:]):
        if t <= b:
            u = min(1., max(0., (t - a) / max(b - a, 1e-9)))
            return x + (y - x) * u * u * (3 - 2 * u)
    return pts[-1][1]


def clin(t, quand, d=.07):
    """0..1 : un clignement autour de `quand`."""
    return max(0., 1. - abs(t - quand) / d)


def R3(axe, deg):
    a = math.radians(deg)
    k = unit(A(*axe)).astype(float)
    X = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]])
    return (np.eye(3) + math.sin(a) * X + (1 - math.cos(a)) * X @ X).astype(F)


def autour(P, M, pivot):
    p = A(*pivot)
    return (P - p) @ M.T + p


def mouvement(P, w, c, pivot):
    """La tête : roulis, tangage, lacet autour du col, dosés par point."""
    if not (c['lacet'] or c['tangage'] or c['roulis'] or c['avance']):
        return P
    w = np.broadcast_to(np.asarray(w, F), len(P))
    for axe, n in (((0, 1, 0), 'roulis'), ((1, 0, 0), 'tangage'), ((0, 0, 1), 'lacet')):
        if c[n]:
            P = K.tourne(P, axe, w * math.radians(c[n]), pivot)
    if c['avance']:
        P = P + w[:, None] * A(0, -c['avance'], 0)
    return P.astype(F)


# ---------------------------------------------------------------- pièces

class Piece:
    def __init__(self, nom, P, Q, mat, col=None, w=1., local=None, ombre=True, **attrs):
        self.nom, self.P, self.Q, self.mat = nom, np.asarray(P, F), np.asarray(Q, np.int32), mat
        self.col = None if col is None else np.broadcast_to(np.asarray(col, F), self.P.shape).copy()
        self.w = np.broadcast_to(np.asarray(w, F), len(self.P)).copy()
        self.local, self.ombre, self.attrs = local, ombre, attrs

    def placer(self, c, pivot):
        P = self.P if self.local is None else self.local(self.P, c)
        return mouvement(P, self.w, c, pivot)


class Poils:
    """`pts` (n, k, 3) ; `w`, `col` par poil."""

    def __init__(self, nom, pts, rayons, col, w, local=None, rug=.35):
        self.nom, self.pts, self.r, self.col, self.w = nom, pts.astype(F), rayons.astype(F), col.astype(F), np.asarray(w, F)
        self.local, self.rug = local, rug

    def placer(self, c, pivot):
        n, k, _ = self.pts.shape
        P = self.pts.reshape(-1, 3)
        if self.local is not None:
            P = self.local(P, c)
        return mouvement(P, np.repeat(self.w, k), c, pivot)

    def triangles(self):
        return self.pts.shape[0] * (self.pts.shape[1] - 1) * 2


# ---------------------------------------------------------------- sculpture

def sculpter(champ, lo, hi, pas, recolle=4):
    X, Y, Z = [C.axe((a, b, pas)) for a, b in zip(lo, hi)]
    return C.mailler(champ, X, Y, Z, recolle)


def miroir(f):
    """Champ symétrique : on ne décrit que le côté +x."""
    def g(P):
        Q = P.copy()
        Q[:, 0] = np.abs(Q[:, 0])
        return f(Q)
    return g


def gs(P, c, r, sym=True):
    Q = P.copy()
    if sym:
        Q[:, 0] = np.abs(Q[:, 0])
    return np.exp(-(((Q - A(*c)) / np.asarray(r, F)) ** 2).sum(-1))


def teinte(col, poids, c):
    return col + (A(*c) - col) * np.clip(poids, 0, 1)[:, None]


def unie(P, c):
    return np.tile(A(*c), (len(P), 1))


def bruit(P, ech, graine=0):
    """Bruit doux 0..1 par sommes d'ondes (numpy)."""
    g = np.random.default_rng(graine)
    s = np.zeros(len(P), F)
    for i in range(7):
        d = unit(g.normal(0, 1, 3).astype(F))
        s += np.sin((P @ d) * ech * g.uniform(.7, 1.5) * TAU + g.uniform(0, TAU))
    return np.clip(.5 + s / 7, 0, 1)


def peigne_depuis(foyer, bas=.5, dos=.3):
    """Sens du poil : il fuit le museau (`foyer`), tire vers l'arrière et retombe."""
    def f(P, N):
        d = unit(P - A(*foyer))
        return unit(d + A(0, dos, -bas))
    return f


def pelage(P, Q, col, n, lon, peigne, leve=20., touffe=.55, retombe=.25, k=4, rayon=.00045,
           graine=1, dens=None, w=1., local=None, vari=.16, par_touffe=16, nom='poils', frise=0., rug=.35):
    """Poils semés sur le maillage, peignés, réunis en touffes. `lon(P)` longueur, `dens(P, N)` 0..1."""
    g = np.random.default_rng(graine)
    N = C.normales(P, Q)
    a = P[Q]
    aire = .5 * np.linalg.norm(np.cross(a[:, 2] - a[:, 0], a[:, 3] - a[:, 1]), axis=1)
    if dens is not None:
        aire = aire * np.clip(dens(a.mean(1), unit(N[Q].sum(1))), 0, 1)
    i = g.choice(len(Q), n, p=aire / aire.sum())
    u, v = g.random((2, n)).astype(F)
    ww = np.stack([(1 - u) * (1 - v), u * (1 - v), u * v, (1 - u) * v], -1)

    def interp(V):
        return np.einsum('ij,ij...->i...', ww, V[Q[i]])
    p0 = interp(P)
    nn = unit(interp(N))
    cc = interp(np.broadcast_to(np.asarray(col, F), P.shape))
    wv = interp(np.broadcast_to(np.asarray(w, F), len(P)))
    L = np.broadcast_to(np.asarray(lon(p0), F), n) * g.uniform(.72, 1.25, n).astype(F)
    d = peigne(p0, nn)
    d = d - nn * (d * nn).sum(-1)[:, None]
    d = unit(d + g.normal(0, .14, (n, 3)).astype(F))
    lv = np.radians(leve(p0) if callable(leve) else np.full(n, leve)) * g.uniform(.6, 1.4, n)
    d = unit(d * np.cos(lv)[:, None] + nn * np.sin(lv)[:, None]).astype(F)
    t = np.linspace(0, 1, k, dtype=F)
    pts = p0[:, None] - nn[:, None] * .0015 + L[:, None, None] * d[:, None] * t[None, :, None]
    pts = pts + (L[:, None] * retombe)[:, :, None] * (t ** 2)[None, :, None] * A(0, 0, -1)
    if frise:
        o = unit(np.cross(d, nn))
        ph = g.uniform(0, TAU, n).astype(F)[:, None]
        pts = pts + (np.sin(t[None] * 9 + ph) * t[None])[:, :, None] * (frise * L)[:, None, None] * o[:, None]
    if touffe:
        m = max(8, n // par_touffe)
        chefs = g.choice(n, m, replace=False)
        cp = p0[chefs]
        att = np.empty(n, np.int64)
        for s in range(0, n, 4000):
            att[s:s + 4000] = ((p0[s:s + 4000, None] - cp[None]) ** 2).sum(-1).argmin(1)
        bout = pts[chefs][att]
        f = (touffe * t ** 1.5)[None, :, None] * g.uniform(.6, 1.15, n).astype(F)[:, None, None]
        pts = pts + (bout - pts) * np.clip(f, 0, 1)
        clair = g.uniform(1 - vari, 1 + vari, m).astype(F)[att]
    else:
        clair = np.ones(n, F)
    cc = np.clip(cc * (clair * g.uniform(1 - vari * .6, 1 + vari * .6, n).astype(F))[:, None], 0, 1)
    r = rayon * (1 - .9 * t ** 1.6)[None] * g.uniform(.75, 1.25, n)[:, None]
    return Poils(nom, pts, r, cc, wv, local, rug)


def grille(nu, nv, fonction, boucle=False):
    """Surface paramétrée : fonction(u, v) -> points (nv, nu, 3)."""
    u = np.linspace(0, 1, nu, endpoint=not boucle, dtype=F)
    v = np.linspace(0, 1, nv, dtype=F)
    U, V = np.meshgrid(u, v)
    return fonction(U, V).reshape(-1, 3).astype(F), K.grille_quads(nv, nu, boucle)


def tube(ctrl, rayon, n=24, cotes=10, torsade=0., cretes=1, prof=0., anneaux=0., aplati=None):
    """Tube lisse par les points `ctrl` ; `rayon` = liste interpolée. `torsade` : tours de la vis."""
    p = K.spline(ctrl, n)
    u = np.linspace(0, 1, n)
    r = np.interp(u, np.linspace(0, 1, len(np.atleast_1d(rayon))), np.atleast_1d(rayon)).astype(F)
    if anneaux:
        r = r * (1 + prof * np.abs(np.sin(u * anneaux * math.pi)) ** .35 - prof)
    P, Q = K.tube(p, r, cotes)
    if torsade:
        P = P.reshape(n, cotes, 3)
        a = np.linspace(0, TAU, cotes, endpoint=False)
        k = 1 + prof * np.sin(cretes * a[None] + u[:, None] * torsade * TAU * cretes)
        P = (p[:, None] + (P - p[:, None]) * k[:, :, None].astype(F)).reshape(-1, 3).astype(F)
    return P, Q


def bouchons(P, Q, cotes):
    """Ferme un tube par deux calottes plates (quads dégénérés)."""
    n = len(P)
    P = np.concatenate([P, P[:cotes].mean(0)[None], P[n - cotes:n].mean(0)[None]])
    q = []
    for j in range(cotes):
        k = (j + 1) % cotes
        q.append((n, j, k, n))
        q.append((n + 1, n - cotes + k, n - cotes + j, n + 1))
    return P.astype(F), np.concatenate([Q, np.array(q, np.int32)])


def ellipsoide(c, r, M=None, nu=28, nv=18):
    def f(U, V):
        a, b = U * TAU, (V - .5) * math.pi
        q = np.stack([np.cos(b) * np.cos(a), np.cos(b) * np.sin(a), np.sin(b)], -1) * A(*r)
        if M is not None:
            q = q @ M.T
        return q + A(*c)
    return grille(nu, nv, f, True)


def boite(c, dim, ray=.004, M=None, n=4):
    """Pavé à coins ronds (surface d'une « super-sphère » dilatée)."""
    d = np.maximum(np.asarray(dim, F) / 2 - ray, 0)

    def f(U, V):
        a, b = U * TAU + math.pi / (4 * n), (V - .5) * math.pi
        s = np.stack([np.cos(b) * np.cos(a), np.cos(b) * np.sin(a), np.sin(b)], -1)
        q = s * ray + np.sign(np.where(np.abs(s) < 1e-4, 0, s)) * d
        if M is not None:
            q = q @ M.T
        return q + A(*c)
    return grille(8 * n, 8 * n, f, True)


def joindre(L):
    return K.assembler(L)


# ---------------------------------------------------------------- yeux

class Oeil:
    """Un œil de verre avec ses deux paupières. s : +1 celui de droite pour qui regarde (x > 0)."""

    def __init__(self, s, pos, R, az, el=0., iris=.52, peau=(.3, .18, .12), couleurs=((.10, .035, .008), (.60, .28, .05)),
                 local=None, w=1., cils=0., penche=0., ouv=50., pupille='ronde', tete=None, poil=0, mat=None):
        self.s, self.pos, self.R, self.az, self.el, self.peau = s, A(*pos), R, az, el, peau
        self.local, self.w, self.cils, self.penche, self.ouv = local, w, cils, penche, ouv
        self.iris, self.couleurs, self.pupille = iris, couleurs, pupille
        self.poil, self.mat, self.cils = poil, mat or ('peau', .55, .45), max(cils, .6)
        if tete is not None:                                  # le ton de la tête tout autour de l'œil
            P, col = tete
            d = np.linalg.norm(P - self.pos, axis=1)
            m = (d > R * .9) & (d < R * 1.7)
            if m.sum() > 8:
                self.peau = tuple(float(v) for v in col[m].mean(0))

    def base(self):
        """Colonnes : côté (x), arrière (y), haut (z) : l'œil regarde vers son -Y."""
        return (rotz(math.radians(self.az * self.s)) @ rotx(math.radians(-self.el)) @ roty(math.radians(-self.penche * self.s))).astype(F)

    def _ferme(self, c):
        return min(1., max(0., c['paup_g' if self.s < 0 else 'paup_d']))

    def _monde(self, q, c=REPOS):
        """Repère de l'œil -> monde ; il s'aplatit d'un quart en se fermant."""
        q = q.copy()
        k = 1 - .34 * self._ferme(c)
        q[:, 1] = np.where(q[:, 1] < 0, q[:, 1] * k, q[:, 1])
        return (q @ self.base().T + self.pos).astype(F)

    def pieces(self):
        R = self.R
        (P, Q, I), (Pc, Qc) = K.globe(1., self.iris, 40, 48)

        def regard(V, c, m=None):
            M = rotz(math.radians(c['regard_x'])) @ rotx(math.radians(-c['regard_z']))
            V = self._monde(V @ M.T * R, c)
            return self.local(V, c) if self.local else V
        nom = 'oeil%+d' % self.s
        out = [Piece(nom, P, Q, ('oeil', self.couleurs, self.iris), w=self.w, local=regard, iris=I, uvw=P.copy()),
               Piece(nom + 'c', Pc, Qc, ('cornee',), w=self.w, local=regard, ombre=False)]
        for haut in (True, False):
            P0, Q0 = self._paupiere(REPOS, haut)

            def loc(V, c, haut=haut):
                V = self._paupiere(c, haut)[0]
                return self.local(V, c) if self.local else V
            col = unie(P0, self.peau)
            col[:K.NB * 3] *= .30                                 # le bord, net et sombre
            u = np.repeat(np.arange(K.NP), K.NB)
            col[u == 11] *= .55                                   # le pli
            out.append(Piece(nom + ('h' if haut else 'b'), P0, Q0, self.mat, col=col, w=self.w, local=loc))
            if self.poil:
                out.append(self._duvet(haut, nom))
        P0, Q0 = self._trait(REPOS)

        def lt(V, c):
            V = self._trait(c)[0]
            return self.local(V, c) if self.local else V
        out.append(Piece(nom + 't', P0, Q0, ('uni', (.012, .005, .004), .45), w=self.w, local=lt))
        if self.cils:
            P0, Q0 = self._cils(REPOS)

            def lc(V, c):
                V = self._cils(c)[0]
                return self.local(V, c) if self.local else V
            out.append(Piece(nom + 'l', P0, Q0, ('uni', (.006, .004, .003), .3), w=self.w, local=lc))
        return out

    def _bord(self, c, haut):
        f = c['paup_g' if self.s < 0 else 'paup_d']
        beta = np.linspace(.06, math.pi - .06, K.NB)
        k = np.sin(beta) ** .55
        bas = math.radians(-40 + 30 * c['paup_bas'])
        bas += (math.radians(-9) - bas) * min(1., max(0., f)) ** 3     # fermé, les bords se rejoignent au milieu
        if not haut:
            return beta, bas * k
        ouv = math.radians(self.ouv)
        e = (ouv + (bas + .02 - ouv) * f) * k
        # le sourcil penche la paupière : < 0 le coin intérieur tombe (fâché), > 0 l'extérieur (navré)
        x = np.cos(beta) * self.s                                # +1 côté extérieur
        return beta, np.maximum(e + .30 * c['sourcil'] * (-x) * k, bas * k + .02)

    def _paupiere(self, c, haut):
        beta, e = self._bord(c, haut)
        R = self.R
        sg = 1 if haut else -1
        prof = [(.30, 1.010), (.08, 1.010), (0, 1.022), (-.022, 1.045), (-.014, 1.068), (.03, 1.072), (.10, 1.070)]
        n = K.NP - len(prof)
        P = [(e + sg * de, h) for de, h in prof]
        fin = math.radians(118 if haut else 105)
        for k in range(n):
            u = (k + 1) / n
            phi = e + sg * .10 + (sg * fin - e - sg * .10) * u
            pli = -.035 * math.exp(-((u - .30) / .07) ** 2)
            P.append((phi, 1.072 + .075 * lis(.25, .80, np.float64(u)) + pli))
        out = []
        for phi, h in P:
            r = R * h
            q = np.stack([np.cos(beta) * r, -np.sin(beta) * np.cos(phi) * r, np.sin(beta) * np.sin(phi) * r], -1)
            out.append(q)
        q = np.array(out, F).reshape(-1, 3)
        Q = K.grille_quads(K.NP, K.NB)
        if haut:
            Q = Q[:, ::-1]
        return self._monde(q, c), Q

    def _trait(self, c):
        """Le trait sombre au bord de la paupière du haut : fin ouvert, franc fermé."""
        beta, e = self._bord(c, True)
        R = self.R
        r = R * 1.092
        q = np.stack([np.cos(beta) * r, -np.sin(beta) * np.cos(e) * r, np.sin(beta) * np.sin(e) * r], -1).astype(F)
        u = np.linspace(0, 1, len(beta))
        return K.tube(self._monde(q, c), R * (.022 + .065 * self._ferme(c)) * np.sin(math.pi * (u * .9 + .05)) ** .6, 6)

    def _duvet(self, haut, nom):
        """Poil ras sur la paupière : il la suit."""
        g = np.random.default_rng(17 + haut + 3 * (self.s > 0))
        n = self.poil if haut else self.poil // 2
        a = g.integers(7, K.NP - 2, n)
        b = g.integers(1, K.NB - 2, n)
        f = g.random((n, 2)).astype(F)
        bruit_ = g.normal(0, .18, (n, 3)).astype(F)
        L = self.R * .22 * g.uniform(.7, 1.3, n).astype(F)
        t = np.linspace(0, 1, 3, dtype=F)[None, :, None]
        R = self.R

        def pts(c):
            V = self._paupiere(c, haut)[0].reshape(K.NP, K.NB, 3)
            r = (V[a, b] * (1 - f[:, :1]) + V[a + 1, b] * f[:, :1]) * (1 - f[:, 1:]) + (V[a, b + 1] * (1 - f[:, :1]) + V[a + 1, b + 1] * f[:, :1]) * f[:, 1:]
            nr = unit(r - self.pos)
            d = unit(nr * .35 + A(self.s * .6, .2, .5 if haut else -.6) + bruit_)
            d = unit(d - nr * np.minimum((d * nr).sum(-1), 0)[:, None])
            return (r[:, None] + d[:, None] * (L[:, None, None] * t)).reshape(-1, 3).astype(F)

        def loc(V, c):
            V = pts(c)
            return self.local(V, c) if self.local else V
        col = np.clip(np.tile(A(*self.peau), (n, 1)) * g.uniform(.82, 1.18, n)[:, None], 0, 1)
        ray = R * .011 * (1 - .9 * t[0, :, 0])[None] * np.ones((n, 1), F)
        return Poils(nom + ('vh' if haut else 'vb'), pts(REPOS).reshape(n, 3, 3), ray, col, np.broadcast_to(self.w, n), local=loc)

    def _cils(self, c):
        beta, e = self._bord(c, True)
        g = np.random.default_rng(3)
        L = []
        R = self.R
        for i in range(13):
            u = (i + .5) / 13
            b = .25 + (math.pi - .5) * u
            ee = np.interp(b, beta, e)
            base = A(math.cos(b), -math.sin(b) * math.cos(ee), math.sin(b) * math.sin(ee))
            ext = math.cos(b) * self.s
            lg = R * self.cils * (.55 + .45 * max(0, ext + .5)) * g.uniform(.85, 1.1)
            t = np.linspace(0, 1, 6, dtype=F)[:, None]
            courbe_ = 1 - 2.0 * self._ferme(c) ** 2              # fermé, le cil retombe
            q = base * R * 1.095 + lg * (t * (base * .8 + A(.6 * math.cos(b), 0, 0)) + A(0, 0, 1) * (-.2 * t + .8 * t ** 2.2) * courbe_)
            L.append(K.tube(self._monde(q.astype(F), c), R * .048 * (1 - .92 * t[:, 0]), 4))
        return joindre(L)


# ---------------------------------------------------------------- écussons et laiton

def contour(forme, larg, haut, n=160):
    """Bord d'un écusson (x, z), étoilé autour du centre."""
    a = np.linspace(0, TAU, n, endpoint=False) + math.pi / 2
    c, s = np.cos(a), np.sin(a)
    if forme == 'ovale':
        r = 1 + .035 * np.abs(np.sin(a * 10)) ** .5 * 0
        x, z = c * r, s * r
    elif forme == 'blason':                      # épaules larges, pointe en bas, trois festons en haut
        p = np.where(s > 0, 3.6, 1.7)
        r = (np.abs(c) ** p + np.abs(s) ** p) ** (-1 / p)
        r = r * (1 + .06 * np.where(s > 0, np.abs(np.cos(a * 3)), 0) - .03 * (s > 0))
        x, z = c * r, s * r
    elif forme == 'festonne':
        r = 1 + .055 * np.abs(np.sin(a * 6)) ** .6 - .03
        x, z = c * r, s * r
    elif forme == 'octogone':
        r = np.minimum(1 / np.maximum(np.maximum(np.abs(c), np.abs(s)), 1e-6), 1.34 / (np.abs(c) + np.abs(s)))
        x, z = c * r, s * r
    else:                                        # 'goutte' : ogive en haut
        r = 1 + .16 * np.maximum(s, 0) ** 8 + .07 * np.maximum(-s, 0) ** 10
        x, z = c * r, s * r
    return np.stack([x * larg / 2, z * haut / 2], -1).astype(F)


def _anneaux(B, profil, centre):
    """Surface par contours concentriques : [(échelle, y), ...]."""
    n = len(B)
    P = []
    for k, y in profil:
        P.append(np.stack([B[:, 0] * k, np.full(n, y), B[:, 1] * k], -1) + A(*centre))
    return np.array(P, F).reshape(-1, 3), K.grille_quads(len(profil), n, True)


def ecusson(forme='blason', larg=.42, haut=.55, centre=(0, 0, 0), bois='acajou', plaque=True, ep=.032, decor=True):
    """Écusson de bois mouluré, volutes en haut, plaque de laiton vierge en bas. Dos sur le plan y = 0."""
    B = contour(forme, larg, haut)
    m = min(larg, haut)
    e = ep
    prof = [(1.000, .0), (1.004, -e * .35), (.992, -e * .62), (.965, -e * .74), (.945, -e * .66), (.925, -e * .70), (.905, -e * 1.02),
            (.875, -e * 1.10), (.850, -e * .92), (.835, -e * .88), (.80, -e * .94), (.50, -e * 1.0), (.20, -e * 1.0), (.004, -e * 1.0)]
    P, Q = _anneaux(B, prof, centre)
    out = [Piece('ecu', P, Q, ('bois', bois), w=0)]
    c = A(*centre)
    if decor:
        L = []
        # perles dorées dans la gorge
        pas = B[::4] * .935
        for x, z in pas:
            L.append(ellipsoide(c + A(x, -e * .70, z), (m * .0085,) * 3, nu=8, nv=6))
        out.append(Piece('perles', *joindre(L), ('laiton', .42), w=0))
        # volutes sculptées au sommet et en bas
        V = []
        for sz, k in ((1, 1.), (-1, .72)):
            zt = float(B[:, 1].max() if sz > 0 else -B[:, 1].min()) * sz
            for sx in (1, -1):
                t = np.linspace(0, 1, 26)
                a = t * 3.6 * math.pi
                r = m * .072 * k * (1 - .85 * t)
                q = np.stack([sx * (m * .095 * k + r * np.cos(a + math.pi)), np.full(26, -e * .75) - t * .008, zt - sz * (.004 - r * np.sin(a) * .9)], -1)
                q = np.concatenate([[[0, -e * .6, zt + sz * .004]], q])
                V.append(bouchons(*tube((c + q).astype(F)[::2], [m * .020 * k, m * .016 * k, m * .006 * k], 44, 8), 8))
            V.append(ellipsoide(c + A(0, -e * .85, zt + sz * .008), (m * .030 * k, m * .022, m * .040 * k)))
        out.append(Piece('volutes', *joindre(V), ('bois', bois), w=0))
    if plaque:
        z = -haut * .355
        out += laiton_plaque(c + A(0, -e * 1.02, z), min(larg * .44, .19), .046)
    return out


def laiton_plaque(pos, l, h):
    p = A(*pos)
    P, Q = boite(p, (l, .007, h), .003)
    V = [ellipsoide(p + A(s * (l / 2 - .010), -.004, 0), (.0048, .003, .0048), nu=10, nv=7) for s in (-1, 1)]
    F_ = [boite(p + A(0, -.0036, s * (h / 2 - .007)), (l - .034, .0016, .0018), .0006) for s in (-1, 1)]
    return [Piece('plaque', P, Q, ('laiton', .22), w=0), Piece('vis', *joindre(V + F_), ('laiton', .45), w=0)]


# ---------------------------------------------------------------- un trophée

class Trophee:
    """`pieces`, `poils`, `lampes` [(pos, énergie, couleur, w, groupe)], `pivot` de la tête,
    `etat(t, reve)` -> contrôles ; `duree` de la boucle en secondes."""

    def __init__(self, nom, pivot=(0, -.04, 0), duree=4.):
        self.nom, self.pivot, self.duree = nom, pivot, duree
        self.pieces, self.poils, self.lampes = [], [], []

    def add(self, *p):
        for x in p:
            (self.poils if isinstance(x, Poils) else self.pieces).extend([x]) if not isinstance(x, list) else self.add(*x)

    def triangles(self):
        return sum(2 * len(p.Q) for p in self.pieces) + sum(p.triangles() for p in self.poils)

    def controles(self, t, reve, craque=None):
        c = dict(REPOS)
        c['t'] = t
        c.update(self.etat(t, reve))
        if craque is not None and not reve:              # une demi-seconde : l'œil glisse
            u = courbe(craque, [(0, 0), (.15, 1), (.35, 1), (.5, 0)])
            c['regard_x'] += 28 * u
            c['regard_z'] -= 7 * u
        return c


# ---------------------------------------------------------------- côté Blender

def _noeuds():
    import cochon_dinde as D
    return D.N


def _attr(n, nom, sortie='Vector'):
    return n.n('Attribute', attribute_name=nom).outputs[sortie]


def matiere(cle):
    """cle = (sorte, *réglages). La couleur de base vient de l'attribut « col » quand il y en a une."""
    import cochon_dinde as D
    N = D.N
    sorte = cle[0]
    if sorte == 'oeil':
        (c1, c2), iris = cle[1], cle[2]
        n = N('tr_oeil')
        u = _attr(n, 'iris', 'Fac')
        s = n.n('SeparateXYZ')
        n.l(_attr(n, 'uvw'), s.inputs[0])
        ang = n.math('ARCTAN2', s.outputs[0], s.outputs[2])
        v = n.n('CombineXYZ')
        n.l(n.math('MULTIPLY', n.math('SINE', ang), 9.), v.inputs[0])
        n.l(n.math('MULTIPLY', n.math('COSINE', ang), 9.), v.inputs[1])
        n.l(n.math('MULTIPLY', u, 1.6), v.inputs[2])
        fib = n.borne(n.bruit(v.outputs[0], 1.6, 4, .65), .32, .68)
        col = n.mix(fib, c1, c2)
        col = n.mix(n.borne(u, .74, .98), col, (.015, .007, .004))
        col = n.mix(n.borne(u, .44, .48, 1, 0), col, (.002, .002, .002))
        col = n.mix(n.borne(u, .985, 1.03), col, n.mix(n.borne(u, 1.0, 2.1), (.80, .74, .66), (.52, .28, .22)))
        n.pose(Base_Color=col, Roughness=.28, Coat_Weight=.7, Coat_Roughness=.03)
        return n.m
    if sorte == 'cornee':
        return D.m_cornee()
    if sorte == 'uni':
        return D.uni_('tr_uni', cle[1], cle[2])
    n = N('tr_' + sorte)
    o = _attr(n, 'repos')
    col = _attr(n, 'col', 'Color')
    if sorte == 'peau':                     # ('peau', rugosité, relief, verni)
        rug, rel = cle[1], cle[2]
        col = n.mix(n.borne(n.bruit(o, 70, 4), .35, .65, 0, .22), col, (.06, .025, .02))
        h = n.math('ADD', n.voro(o, 260), n.math('MULTIPLY', n.bruit(o, 110, 5), .8))
        n.pose(Base_Color=col, Roughness=rug, Normal=n.relief(h, rel, .0016), Subsurface_Weight=.25, Subsurface_Scale=.006,
               Subsurface_Radius=(1., .35, .22), Coat_Weight=cle[3] if len(cle) > 3 else .08, Coat_Roughness=.2)
    elif sorte == 'ecaille':                # ('ecaille', taille)
        v = n.n('TexVoronoi', feature='DISTANCE_TO_EDGE')
        n.l(o, v.inputs['Vector'])
        v.inputs['Scale'].default_value = cle[1]
        bord = n.borne(v.outputs['Distance'], 0, .16)
        cel = n.n('TexVoronoi', feature='F1')
        n.l(o, cel.inputs['Vector'])
        cel.inputs['Scale'].default_value = cle[1]
        hasard = n.n('SeparateColor')
        n.l(cel.outputs['Color'], hasard.inputs[0])
        k = n.n('VectorMath', operation='SCALE')
        n.l(col, k.inputs[0])
        n.l(n.borne(hasard.outputs[0], 0, 1, .7, 1.35, False), k.inputs['Scale'])
        dome = n.math('SUBTRACT', bord, n.math('MULTIPLY', cel.outputs['Distance'], .6))
        n.pose(Base_Color=n.mix(bord, n.mix(.65, col, (.004, .012, .006)), k.outputs[0]), Roughness=.30, Metallic=.18,
               Normal=n.relief(dome, .9, .25 / cle[1]), Coat_Weight=.35, Coat_Roughness=.12)
    elif sorte == 'corne':                  # stries en long et anneaux
        f = n.bruit(n.vec(o, (1, 1, .22)), 150, 4)
        f2 = n.bruit(o, 420, 3)
        k = n.n('VectorMath', operation='SCALE')
        n.l(col, k.inputs[0])
        n.l(n.borne(f, .35, .65, .62, 1.25), k.inputs['Scale'])
        n.pose(Base_Color=k.outputs[0], Roughness=cle[1], Normal=n.relief(n.math('ADD', f, n.math('MULTIPLY', f2, .4)), .45, .0016),
               Coat_Weight=.2, Coat_Roughness=.25, Subsurface_Weight=.12, Subsurface_Scale=.004)
    elif sorte == 'bois':
        essence = dict(acajou=((.022, .0048, .0026), (.075, .015, .0062), (.155, .040, .014)),
                       noyer=((.014, .0070, .0035), (.048, .022, .010), (.115, .058, .026)),
                       chene=((.050, .024, .009), (.135, .066, .024), (.26, .145, .058)))[cle[1]]
        o = n.obj()
        f = n.bruit(n.vec(o, (13, 13, 2.4)), 2.0, 7, .62, 1.3)
        n.pose(Base_Color=n.rampe(f, ((.32, essence[0]), (.50, essence[1]), (.70, essence[2]))), Roughness=.34,
               Coat_Weight=.6, Coat_Roughness=.08, Normal=n.relief(f, .12, .002))
    elif sorte == 'laiton':
        f = n.bruit(n.obj(), 45, 4)
        n.pose(Base_Color=n.mix(n.borne(f, .45, .7), (.72, .50, .19), (.36, .22, .08)), Metallic=1.,
               Roughness=n.borne(n.bruit(n.obj(), 120), .3, .7, cle[1] * .7, cle[1] * 1.3))
    elif sorte == 'laine':                  # mailles de tricot
        v = n.n('Mapping')
        n.l(o, v.inputs['Vector'])
        h = n.math('ADD', n.voro(o, 190), n.math('MULTIPLY', n.bruit(o, 600, 3), .7))
        n.pose(Base_Color=col, Roughness=.95, Normal=n.relief(h, 1., .004), Sheen_Weight=.6, Sheen_Roughness=.35, Sheen_Tint=(1., .8, .7))
    elif sorte == 'tissu':
        n.pose(Base_Color=col, Roughness=cle[1], Normal=n.relief(n.voro(o, 500), .3, .0006), Sheen_Weight=.35)
    elif sorte == 'cire':
        n.pose(Base_Color=col, Roughness=.35, Subsurface_Weight=1., Subsurface_Scale=.02, Subsurface_Radius=(1., .6, .35))
    elif sorte == 'fumee':
        pt = n.n('LayerWeight').outputs['Facing']
        tr, em, mx = n.n('BsdfTransparent'), n.n('Emission'), n.n('MixShader')
        n.l(col, em.inputs[0])
        em.inputs[1].default_value = .22
        n.l(n.math('MULTIPLY', n.math('POWER', n.math('SUBTRACT', 1., pt), 1.6), .55), mx.inputs[0])
        n.l(tr.outputs[0], mx.inputs[1])
        n.l(em.outputs[0], mx.inputs[2])
        n.l(mx.outputs[0], n.out.inputs[0])
    elif sorte == 'buee':                   # un voile sur le verre ; « col » dit où
        sep = n.n('SeparateColor')
        n.l(col, sep.inputs[0])
        f = n.math('MULTIPLY', sep.outputs[0], n.borne(n.bruit(o, 38, 5), .35, .7, .15, 1.))
        tr, em, mx = n.n('BsdfTransparent'), n.n('Emission'), n.n('MixShader')
        em.inputs[0].default_value = (.62, .68, .80, 1)
        em.inputs[1].default_value = .55
        n.l(n.math('MULTIPLY', f, .42), mx.inputs[0])
        n.l(tr.outputs[0], mx.inputs[1])
        n.l(em.outputs[0], mx.inputs[2])
        n.l(mx.outputs[0], n.out.inputs[0])
    elif sorte == 'verre':
        n.pose(Base_Color=(.92, .95, .98), Roughness=.04, Transmission_Weight=1., IOR=1.5)
    elif sorte == 'lueur':                  # ('lueur', force)
        n.t.nodes.remove(n.b)
        e = n.n('Emission')
        n.l(col, e.inputs[0])
        e.inputs[1].default_value = cle[1]
        n.l(e.outputs[0], n.out.inputs[0])
    return n.m


def m_poil(rug):
    import cochon_dinde as D
    n = D.N('tr_pelage')
    n.t.nodes.remove(n.b)
    h = n.n('BsdfHairPrincipled')
    h.parametrization = 'COLOR'
    n.l(_attr(n, 'col', 'Color'), h.inputs['Color'])
    h.inputs['Roughness'].default_value = rug
    h.inputs['Radial Roughness'].default_value = .5
    n.l(h.outputs[0], n.out.inputs[0])
    return n.m


class Montage:
    """Le trophée dans la scène Blender ; `appliquer(c)` le remet en pose."""

    def __init__(self, T, parent=None):
        import bpy
        import cochon_dinde as D
        s = bpy.context.scene
        s.cycles_curves.shape = 'RIBBONS'
        self.T = T
        self.R = bpy.data.objects.new('trophee_' + T.nom, None)
        s.collection.objects.link(self.R)
        if parent:
            self.R.parent = parent
        mats = {}

        def mat(cle):
            if cle not in mats:
                mats[cle] = matiere(cle)
            return mats[cle]
        self.objets = []
        for p in T.pieces:
            at = dict(p.attrs)
            at['repos'] = p.P
            if p.col is not None:
                at['col'] = p.col
            me = D.maille(p.nom, p.P, p.Q, mat(p.mat), None, **{k: v for k, v in at.items() if k not in ('repos', 'uvw')})
            for k in ('repos', 'uvw'):
                if k in at:
                    a = me.attributes.new(k, 'FLOAT_VECTOR', 'POINT')
                    a.data.foreach_set('vector', np.asarray(at[k], F).ravel())
            o = bpy.data.objects.new(p.nom, me)
            s.collection.objects.link(o)
            o.parent = self.R
            o.visible_shadow = p.ombre
            self.objets.append(o)
        self.cheveux = []
        for p in T.poils:
            n, k, _ = p.pts.shape
            h = bpy.data.hair_curves.new(p.nom)
            h.add_curves([k] * n)
            h.materials.append(m_poil(p.rug))
            a = h.attributes.get('radius') or h.attributes.new('radius', 'FLOAT', 'POINT')
            a.data.foreach_set('value', p.r.ravel())
            a = h.attributes.new('col', 'FLOAT_COLOR', 'CURVE')
            a.data.foreach_set('color', np.concatenate([p.col, np.ones((n, 1), F)], 1).ravel())
            o = bpy.data.objects.new(p.nom, h)
            s.collection.objects.link(o)
            o.parent = self.R
            self.cheveux.append(o)
        self.lampes = []
        for pos, en, coul, w, groupe in T.lampes:
            L = bpy.data.lights.new('flamme', 'POINT')
            L.energy, L.color, L.shadow_soft_size = en, coul, .012
            o = bpy.data.objects.new('flamme', L)
            s.collection.objects.link(o)
            o.parent = self.R
            o.location = tuple(float(v) for v in pos)
            self.lampes.append(o)

    def appliquer(self, c):
        T = self.T
        for p, o in zip(T.pieces, self.objets):
            V = p.placer(c, T.pivot)
            o.data.vertices.foreach_set('co', np.ascontiguousarray(V, F).ravel())
            o.data.update()
        for p, o in zip(T.poils, self.cheveux):
            h = o.data
            h.attributes['position'].data.foreach_set('vector', np.ascontiguousarray(p.placer(c, T.pivot), F).ravel())
            h.update_tag()
        for (pos, en, coul, w, groupe), o in zip(T.lampes, self.lampes):
            v = mouvement(A(*pos)[None], w, c, T.pivot)[0]
            o.location = tuple(float(x) for x in v)
            o.data.energy = en * c.get(groupe, 1.)
