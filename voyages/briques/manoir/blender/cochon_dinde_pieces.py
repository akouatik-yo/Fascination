"""Cochon-dinde : contrôles, déformation, et toutes les pièces rapportées (numpy seul, sans Blender).

Une pose = un dictionnaire de contrôles (voir REPOS). `deformer(P, c)` s'applique à n'importe quel
point du repos : peau, racine d'un poil, pied d'une plume. Tout le reste en découle.
"""
import math
import os
import pickle

import numpy as np

import cochon_dinde_forme as C
from cochon_dinde_forme import A, F, lis, rotx, roty, rotz, unit

REPOS = dict(
    souffle=0., gonfle=0., frisson=0., joues=0., sourire=0., sourcil=0., machoire=0., groin=0., groin_x=0.,
    lacet=0., tangage=0., roulis=0.,                  # tête, en degrés (lacet > 0 : vers sa gauche)
    regard_x=30., regard_z=-4., paup_g=.40, paup_d=.40, paup_bas=.25,      # 0 grand ouvert, 1 fermé
    oreille_g=0., oreille_d=0., caroncule=0., caroncule_x=0., gland=0.,  # degrés
    roue=1., aile=0., tire=1.,                         # queue ouverte ; aile tombante ; 1 = bien serré
    corps_z=0., corps_x=0., corps_lacet=0., corps_tangage=0., corps_roulis=0.,
    avg_y=0., avg_z=0., avd_y=0., avd_z=0.,            # pieds : avant gauche, avant droit…
    arg_y=0., arg_z=0., ard_y=0., ard_z=0.,            # …arrière gauche, arrière droit (mètres)
    buee=0., t=0.,
)


def pose(**k):
    c = dict(REPOS)
    for n in k:
        assert n in c, n
    c.update(k)
    return c


def gs(Q, c, r):
    return np.exp(-(((Q - A(*c)) / A(*r)) ** 2).sum(-1))


def tourne(P, axe, ang, pivot):
    """Rotation d'axe fixe et d'angle variable par point (radians)."""
    k = unit(A(*axe))
    q = P - A(*pivot)
    c, s = np.cos(ang)[:, None], np.sin(ang)[:, None]
    return q * c + np.cross(k[None], q) * s + k * (q @ k)[:, None] * (1 - c) + A(*pivot)


AXE_COU = A(0, -.72, .69)
OREILLE = A(.070, .012, .082)
AX_OREILLE = unit(A(.66, -.10, .72))
TR_OREILLE = unit(A(-.69, 0, .72))


def deformer(P, c, rigide=False, pieds=True):
    P = np.array(P, F)
    forme = P.shape
    P = P.reshape(-1, 3)
    R0 = P.copy()
    w = np.ones(len(P), F) if rigide else lis(-.045, .080, (P - C.COU) @ AXE_COU)
    # ---- visage, dans le repère de la tête
    if not rigide:
        m = np.where(w > .25)[0]
        if len(m):
            Q = C.vers_tete(P[m])
            x, f, z = Q[:, 0], -Q[:, 1], Q[:, 2]
            sx = np.sign(x)
            X = np.stack([np.abs(x), Q[:, 1], z], -1)
            D = np.zeros_like(Q)
            if c['joues']:
                g = gs(X, (.088, -.062, -.030), (.045, .050, .042)) * c['joues']
                D += unit(Q * A(1, .4, .6)) * (.021 * g)[:, None]
            if c['sourire']:
                g = gs(X, (.085, -.064, -.020), (.022, .026, .020)) * c['sourire']
                D += np.stack([sx * .006 * g, .004 * g, .009 * g], -1)
            if c['sourcil']:
                g = gs(X, (.052, -.075, .078), (.034, .040, .020)) * c['sourcil']
                D += np.stack([0 * g, 0 * g, .010 * g], -1)
            if c['groin'] or c['groin_x']:
                g = lis(.135, .180, f) * lis(-.060, -.040, z)
                D += np.stack([.010 * c['groin_x'] * g, -.003 * abs(c['groin']) * g, .010 * c['groin'] * g], -1)
            if c['machoire']:
                g = (z < C.levre(x, f)) * lis(.052, .115, f + .0 * x) * lis(-.150, -.085, z)
                q = tourne(Q, (1, 0, 0), g * math.radians(19) * c['machoire'], (0, -.02, -.030))
                D += q - Q
            for s, n in ((1, 'oreille_g'), (-1, 'oreille_d')):
                if c[n]:
                    o = OREILLE * A(s, 1, 1)
                    g = lis(.004, .060, (Q - o) @ (AX_OREILLE * A(s, 1, 1))) * (x * s > .045) * (z > .062)
                    D += tourne(Q, TR_OREILLE * A(s, 1, 1), g * math.radians(c[n]) * s, o) - Q
            P[m] = C.de_tete(Q + D)
    # ---- poitrine et plumage qui se gonflent
    g = np.exp(-(((R0 - A(0, -.05, .41)) / A(.30, .30, .22)) ** 2).sum(-1)) * (1 - w)
    b = .035 * c['souffle'] + .055 * c['gonfle']
    if b and not rigide:
        P = P + (R0 - A(0, .02, .40)) * A(1, .55, .9) * (g * b * 2.1)[:, None]
    # ---- cou
    for axe, n in (((0, 0, 1), 'lacet'), ((1, 0, 0), 'tangage'), ((0, -1, 0), 'roulis')):
        if c[n]:
            sg = -1 if n == 'tangage' else 1
            P = tourne(P, axe, w * math.radians(c[n]) * sg, C.COU)
    # ---- tout le corps, les pieds restant où ils sont
    M, T = corps_rigide(c)
    B = (P - A(0, 0, .38)) @ M.T + A(0, 0, .38) + T
    if pieds and not rigide:
        for s, n in ((1, 'avg'), (-1, 'avd')):
            pate = (R0[:, 0] * s > .03) & (R0[:, 1] < -.10) & (R0[:, 2] < .30)
            wf = pate * (1 - lis(.06, .29, R0[:, 2]))
            pied = A(0, c[n + '_y'], c[n + '_z'])
            leve = c[n + '_z']
            genou = np.exp(-((R0[:, 2] - .15) / .05) ** 2) * leve * -.9
            pv = P + pied
            # la patte levée plie : le sabot bascule
            if leve > 1e-4:
                piv = A(.098 * s, -.206, .07) + pied
                pv = np.where((pate & (R0[:, 2] < .11))[:, None],
                              tourne(pv, (1, 0, 0), (1 - lis(.05, .11, R0[:, 2])) * min(leve * 14, .7), piv), pv)
            B = B + (pv - B) * wf[:, None]
            B[:, 1] += genou * pate
        for s, n in ((1, 'arg'), (-1, 'ard')):          # les cuisses suivent un peu leur pied
            if c[n + '_y'] or c[n + '_z']:
                g = (R0[:, 0] * s > .02) * lis(.0, .08, R0[:, 1]) * (1 - lis(.17, .36, R0[:, 2])) * .42
                B = B + g[:, None] * A(0, c[n + '_y'], c[n + '_z'] * .6)
    return B.reshape(forme)


def corps_rigide(c):
    M = rotz(math.radians(c['corps_lacet'])) @ roty(math.radians(c['corps_roulis'])) @ rotx(-math.radians(c['corps_tangage']))
    return M, A(c['corps_x'], 0, c['corps_z'])


def sabot_place(P, c, s):
    n = 'avg' if s > 0 else 'avd'
    return deformer(P, c)


# ---------------------------------------------------------------- outils de maillage

def grille_quads(nv, nu, boucle=False):
    i, j = np.meshgrid(np.arange(nv - 1), np.arange(nu if boucle else nu - 1), indexing='ij')
    i, j = i.ravel(), j.ravel()
    k = (j + 1) % nu
    return np.stack([i * nu + j, i * nu + k, (i + 1) * nu + k, (i + 1) * nu + j], -1).astype(np.int32)


def tube(pts, r, cotes=10, bout=True):
    """Tube à rayon variable, repères transportés. Rend (P, Q)."""
    p = np.asarray(pts, F)
    r = np.broadcast_to(np.asarray(r, F), len(p))
    t = unit(np.gradient(p, axis=0))
    n = unit(np.cross(t[0], A(.3, .9, .2)))
    N = []
    for k in t:
        n = unit(n - k * (n @ k))
        N.append(n)
    N = np.array(N)
    B = np.cross(t, N)
    a = np.linspace(0, 2 * math.pi, cotes, endpoint=False)
    P = p[:, None] + r[:, None, None] * (np.cos(a)[None, :, None] * N[:, None] + np.sin(a)[None, :, None] * B[:, None])
    return P.reshape(-1, 3).astype(F), grille_quads(len(p), cotes, True)


def assembler(L):
    """[(P, Q, *attributs)] -> un seul maillage."""
    d, Ps, Qs = 0, [], []
    for P, Q in L:
        Ps.append(P)
        Qs.append(Q + d)
        d += len(P)
    return np.concatenate(Ps), np.concatenate(Qs)


def spline(pts, n):
    """Catmull-Rom régulière par n points."""
    p = np.asarray(pts, float)
    p = np.concatenate([2 * p[:1] - p[1:2], p, 2 * p[-1:] - p[-2:-1]])
    m = len(p) - 3
    t = np.linspace(0, m - 1e-9, n)
    i = t.astype(int)
    u = (t - i)[:, None]
    a, b, c, d = p[i], p[i + 1], p[i + 2], p[i + 3]
    return (.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3)).astype(F)


# ---------------------------------------------------------------- yeux, paupières, cils

def repere_oeil(s):
    """Colonnes : axe des coins (vers l'extérieur), regard, haut. s = +1 gauche."""
    g = unit(A(.50, -.87, .06))
    a = unit(np.cross(A(0, 0, 1), g)) * 1           # vers l'extérieur ou l'intérieur ?
    if a[0] < 0:
        a = -a
    a = unit(a + A(0, 0, .16))                      # coin extérieur relevé
    g = unit(g - a * (g @ a))
    h = np.cross(a, g)
    h = h if h[2] > 0 else -h
    return np.stack([a, g, h], -1) * A(s, 1, 1)[:, None]


NB, NP = 33, 20


def bord(c, s, haut):
    """Élévation du bord de paupière (radians) selon β."""
    f = c['paup_g' if s > 0 else 'paup_d']
    beta = np.linspace(.10, math.pi - .10, NB)
    k = np.sin(beta) ** .55
    bas = math.radians(-36 + 24 * c['paup_bas'])
    if not haut:
        return beta, bas * k
    ouv = math.radians(46)
    return beta, (ouv + (bas + .03 - ouv) * f) * k


def paupiere(c, s, haut):
    beta, e = bord(c, s, haut)
    R = C.R_OEIL
    sg = 1 if haut else -1
    prof = [(.34, .0003), (.10, .0003), (0, .0005), (-.030, .0014), (-.028, .0026), (.02, .0036), (.09, .0039)]
    fin = math.radians(128)
    n = NP - len(prof)
    P = []
    for de, h in prof:
        P.append((e + sg * de, np.full(NB, R + h)))
    for k in range(n):
        u = (k + 1) / n
        phi = e + sg * .09 + (sg * fin - e - sg * .09) * u
        # un pli de peau court au milieu de la paupière du haut
        pli = .0009 * math.exp(-((u - .22) / .07) ** 2) if haut else .0006 * math.exp(-((u - .30) / .08) ** 2)
        # la paupière s'épaissit en s'éloignant du bord : elle entre dans la joue sans laisser de fossé
        P.append((phi, np.full(NB, R + .0037 + (.0014 if haut else .0030) * lis(.05, .45, np.float64(u)) + pli)))
    M = repere_oeil(s)
    out = []
    for phi, r in P:
        q = np.stack([np.cos(beta), np.sin(beta) * np.cos(phi), np.sin(beta) * np.sin(phi)], -1)
        out.append((q * r[:, None]) @ M.T + C.OEIL * A(s, 1, 1))
    P = np.array(out, F).reshape(-1, 3)
    Q = grille_quads(NP, NB)
    if (s > 0) == haut:
        Q = Q[:, ::-1]
    return deformer(C.de_tete(P), c, rigide=True), Q


def cils(c, s):
    """Grands cils du haut, petits cils du bas ; ils suivent le bord."""
    M = repere_oeil(s)
    L = []
    g = np.random.default_rng(5)
    for haut, n, lg in ((True, 28, .0210), (False, 11, .0062)):
        beta, e = bord(c, s, haut)
        sg = 1 if haut else -1
        for i in range(n):
            u = (i + .5) / n
            b = beta[0] + .12 + (beta[-1] - beta[0] - .24) * u
            ee = np.interp(b, beta, e)
            ext = math.cos(b)                          # +1 vers le coin extérieur
            l = lg * (.62 + .38 * (ext + 1) / 2 + .25 * max(ext, 0)) * g.uniform(.88, 1.08)
            base = A(math.cos(b), math.sin(b) * math.cos(ee - .02 * sg), math.sin(b) * math.sin(ee - .02 * sg))
            lat = A(1, 0, 0) * (ext * .9 + g.uniform(-.10, .10))
            t = np.linspace(0, 1, 7)[:, None]
            haut3 = A(0, 0, 1) * sg
            q = base * (C.R_OEIL + .0016) + l * (t * (base * .85 + lat * .55) + haut3 * (-.16 * t + .82 * t ** 2.1) + lat * .25 * t * t)
            P, Q = tube(C.de_tete((q @ M.T + C.OEIL * A(s, 1, 1)).astype(F)), .00062 * (1 - t[:, 0] * .93) * (1.35 if haut else 1), 4)
            L.append((P, Q))
    P, Q = assembler(L)
    return deformer(P, c, rigide=True), Q


def matrice_oeil(c, s):
    """4×4 de l'œil : +Y local... l'objet œil regarde vers son -Y, Z haut."""
    # regard (repère tête) : azimut vers SA gauche, hauteur ; les yeux divergent un peu au repos
    rx = math.radians(c['regard_x'] + s * 15 * max(0, 1 - abs(c['regard_x']) / 40))
    rz = math.radians(c['regard_z'])
    d = C.RT @ A(math.sin(rx) * math.cos(rz), -math.cos(rx) * math.cos(rz), math.sin(rz))
    o = deformer(C.de_tete((C.OEIL * A(s, 1, 1))[None]), c, rigide=True)[0]
    e = 1e-2
    q = deformer(C.de_tete((C.OEIL * A(s, 1, 1))[None]) + d[None] * e, c, rigide=True)[0]
    g = unit(q - o)
    h = unit(A(0, 0, 1) - g * g[2])
    x = np.cross(-g, h)
    m = np.eye(4)
    m[:3, 0], m[:3, 1], m[:3, 2], m[:3, 3] = x, -g, h, o
    m[:3, :3] *= C.ET
    return m


def globe(R=C.R_OEIL, iris=.0150, n=56, m=64):
    """Œil (regard -Y) : sclère + iris en cuvette + pupille profonde ; puis la cornée."""
    lim = math.asin(iris / R)
    a = np.concatenate([np.linspace(0, lim, 20), np.linspace(lim, math.pi, n - 20)[1:]])
    L, I = [], []
    b = np.linspace(0, 2 * math.pi, m, endpoint=False)
    for t in a:
        r = R * math.sin(t)
        y = -R * math.cos(t)
        u = math.sin(t) / math.sin(lim)
        if t <= lim:
            y = -R * math.cos(lim) + .0022 * (1 - u) + (.004 if u < .40 else 0) * (1 - lis(.34, .40, u))
        L.append(np.stack([r * np.cos(b), np.full(m, y), r * np.sin(b)], -1))
        I.append(np.full(m, u if t <= lim else 1 + (t - lim)))
    P = np.array(L, F).reshape(-1, 3)
    # cornée : calotte bombée
    K = []
    for t in np.linspace(0, lim * 1.25, 18):
        u = t / (lim * 1.25)
        h = R * 1.004 + .0026 * (1 - u * u) ** 1.5
        K.append(np.stack([h * math.sin(t) * np.cos(b), np.full(m, -h * math.cos(t)), h * math.sin(t) * np.sin(b)], -1))
    return (P, grille_quads(len(a), m, True)[:, ::-1], np.array(I, F).ravel()), (np.array(K, F).reshape(-1, 3), grille_quads(18, m, True)[:, ::-1])


# ---------------------------------------------------------------- la bouche

def fendre(P, Q):
    """Retire les faces qui relient la lèvre du haut à celle du bas : la bouche s'ouvre pour de vrai."""
    H = C.vers_tete(P)
    x, f, z = H[:, 0], -H[:, 1], H[:, 2]
    e = z - C.levre(x, f)
    pres = (f > .053) & (np.abs(e) < .012) & (np.abs(x) < .11)
    a = np.where(pres, e, np.nan)[Q]
    with np.errstate(invalid='ignore'):
        pont = (a.min(1) < 0) & (a.max(1) >= 0)
    return Q[~pont]


def bouche(c):
    """Le fond du palais et la langue, derrière les lèvres. Rend ((P, Q), (P, Q))."""
    def oeuf(ct, r, creux=0.):
        u, v = np.linspace(0, math.pi, 18), np.linspace(0, 2 * math.pi, 28, endpoint=False)
        q = np.stack([np.sin(u)[:, None] * np.cos(v), -np.cos(u)[:, None] * np.ones(28), np.sin(u)[:, None] * np.sin(v)], -1).reshape(-1, 3)
        p = q * A(*r) + A(*ct)
        p[:, 2] -= creux * np.exp(-(q[:, 0] / .22) ** 2) * (q[:, 2] > 0)
        return p.astype(F)
    Q = grille_quads(18, 28, True)[:, ::-1]
    a = oeuf((0, -.078, -.050), (.066, .074, .024))
    l = oeuf((0, -.112, -.0655), (.027, .050, .0095), .0025)
    ouv = math.radians(19) * c['machoire']
    bas = lis(0, -.020, a[:, 2] + .050) * ouv
    a = tourne(a, (1, 0, 0), bas, (0, -.02, -.030))
    l = tourne(l, (1, 0, 0), np.full(len(l), ouv * .88), (0, -.02, -.030))
    l[:, 2] += .006 * c['machoire'] * lis(.10, .16, -l[:, 1])
    return tuple((deformer(C.de_tete(p), c, rigide=True), Q) for p in (a, l))


# ---------------------------------------------------------------- caroncules

def _grappe(branches, graine, pas=.62):
    """Boules serrées autour d'une ligne (pts, rayons) -> (centres, rayons, t, n° de branche)."""
    g = np.random.default_rng(graine)
    c, r, t, n = [], [], [], []
    for k, (pts, ray, gros) in enumerate(branches):
        p = spline(pts, 60)
        lg = np.linalg.norm(np.diff(p, axis=0), axis=1).sum()
        rr = np.interp(np.linspace(0, 1, 60), np.linspace(0, 1, len(ray)), ray)
        aire = 2 * math.pi * rr.mean() * lg
        nb = int(aire / (gros * gros * 2.3))
        for i in range(nb):
            u = min(.999, (i + g.uniform(.1, .9)) / nb)
            j = int(u * 59)
            a = i * 2.39996 + g.uniform(-.9, .9)
            ta = unit(p[min(j + 1, 59)] - p[max(j - 1, 0)])
            n1 = unit(np.cross(ta, A(.2, .97, .1)))
            n2 = np.cross(ta, n1)
            q = gros * g.choice((.55, .8, 1., 1.25, 1.5), p=(.2, .25, .25, .2, .1)) * (.72 + .55 * rr[j] / max(ray))
            c.append(p[j] + (n1 * math.cos(a) + n2 * math.sin(a)) * max(rr[j] - q * .55, 0))
            r.append(q)
            t.append(u)
            n.append(k)
        for j in range(0, 60, 2):
            c.append(p[j])
            r.append(max(rr[j] * .86, .002))
            t.append(j / 59)
            n.append(k)
    return np.array(c, F), np.array(r, F), np.array(t, F), np.array(n)


def _champ_grappe(c, r, k=.0016):
    def f(P):
        out = np.empty(len(P), F)
        for i in range(0, len(P), 3000):
            b = P[i:i + 3000]
            d = np.sqrt(np.maximum((b ** 2).sum(1)[:, None] + (c ** 2).sum(1)[None] - 2 * b @ c.T, 0)) - r[None]
            m = d.min(1)
            out[i:i + 3000] = m - k * np.log(np.exp(-(d - m[:, None]) / k).sum(1)) * .55
        return out
    return f


# barbillons (repère monde, au repos) : (ligne, rayons, grosseur des grains)
BARBILLONS = [
    ([(.003, -.356, .574), (.002, -.384, .510), (.004, -.394, .450), (.008, -.392, .385), (.010, -.386, .362)], (.006, .0105, .0140, .0240, .0170), .0078),
    ([(.022, -.350, .574), (.031, -.376, .505), (.037, -.380, .460), (.040, -.374, .425)], (.005, .0100, .0180, .0150), .0068),
    ([(-.020, -.350, .574), (-.026, -.380, .500), (-.032, -.386, .440), (-.034, -.380, .402)], (.005, .0105, .0155, .0205), .0072),
    ([(.046, -.296, .622), (.060, -.330, .562), (.062, -.339, .530), (.066, -.336, .490), (.066, -.328, .468)], (.009, .0120, .0165, .0120), .0070),
    ([(-.044, -.296, .622), (-.057, -.332, .562), (-.060, -.342, .530), (-.061, -.342, .486)], (.009, .0130, .0160), .0070),
    ([(.014, -.350, .535), (.018, -.358, .470), (.014, -.352, .415)], (.012, .0140, .0110), .0066),
    ([(-.012, -.350, .535), (-.014, -.358, .470), (-.014, -.352, .400)], (.012, .0145, .0115), .0066),
    # la peau grumeleuse remonte vers les bajoues
    ([(.072, -.300, .575), (.085, -.290, .590), (.094, -.272, .612)], (.0085, .0075, .0045), .0056),
    ([(-.072, -.300, .575), (-.085, -.290, .590), (-.094, -.272, .612)], (.0085, .0075, .0045), .0056),
]
GLAND = [  # l'appendice du front (repère tête) : il monte, puis retombe avec panache
    ([(0, -.130, .054), (0, -.113, .076), (0, -.095, .102), (.002, -.090, .126), (.006, -.104, .144), (.011, -.122, .141), (.014, -.130, .126)],
     (.0040, .0115, .0160, .0145, .0118, .0098, .0070), .0043),
    ([(.006, -.100, .078), (.012, -.088, .094)], (.008, .006), .0050),
    ([(-.006, -.100, .078), (-.013, -.086, .096)], (.008, .006), .0050)]


def grappes(fin=.0016):
    """Rend {nom: (P, Q, t, teinte, pivot)} ; teinte 0 = rouge, 1 = bleu-violet."""
    R = {}
    for nom, br, gr in (('barbillons', BARBILLONS, 3), ('gland', GLAND, 7)):
        c, r, t, n = _grappe(br, gr)
        if nom == 'barbillons':                       # semis de grains sur la gorge : la peau devient caroncule
            g = np.random.default_rng(11)
            k = 150
            p = np.stack([g.normal(0, .046, k), g.normal(-.335, .030, k), g.normal(.545, .030, k)], -1).astype(F)
            p = C.coller(C.champ, C.coller(C.champ, p, 6), 6)
            loin = np.linalg.norm((p - A(0, -.345, .548)) / A(.095, .07, .065), axis=1)
            ok = (loin < 1) & (np.abs(C.champ(p)) < .001) & (C.vers_tete(p)[:, 2] < -.060)
            p, loin = p[ok], loin[ok]
            c = np.concatenate([c, p])
            r = np.concatenate([r, (.0062 - .0038 * loin) * g.uniform(.7, 1.2, len(p)).astype(F)])
            t = np.concatenate([t, np.zeros(len(p), F)])
            n = np.concatenate([n, np.full(len(p), len(br))])
        if nom == 'gland':
            c = C.de_tete(c)
            r = r * C.ET
        f = _champ_grappe(c, r)
        lo, hi = c.min(0) - r.max() - .004, c.max(0) + r.max() + .004
        P, Q = C.mailler(f, *[np.arange(lo[i], hi[i], fin, F) for i in range(3)], recolle=2)
        tt, te = np.empty(len(P), F), np.empty(len(P), F)
        bleu = A(.10, .55, .12, 1.0, .85, .95, .80, 1.0, 1.0, .45) if nom == 'barbillons' else A(.10, .5, .5)
        g = np.random.default_rng(2)
        gr_ = g.uniform(-.28, .28, len(c)).astype(F)
        for i in range(0, len(P), 3000):
            d = np.linalg.norm(P[i:i + 3000, None] - c[None], axis=-1) - r[None]
            j = d.argmin(1)
            tt[i:i + 3000] = t[j]
            te[i:i + 3000] = np.clip(bleu[n[j]] * (1 - .75 * t[j]) + gr_[j] * .8, 0, 1)
        R[nom] = P, Q, tt, te
    return R


def caroncule_pose(nom, P, t, c):
    P = deformer(P, c) if nom == 'barbillons' else deformer(P, c, rigide=True)
    if nom == 'barbillons':
        piv = deformer(A(0, -.355, .565)[None], c)[0]
        ph = np.sin(P[:, 0] * 60) * .25
        w = lis(.05, 1.0, t)
        P = tourne(P, (1, 0, 0), w * np.radians(c['caroncule']) * (1 + ph), piv)
        P = tourne(P, (0, 1, 0), w * np.radians(c['caroncule_x']) * (1 + ph), piv)
    elif c['gland']:
        piv = deformer(C.de_tete(A(0, -.090, .095)[None]), c, rigide=True)[0]
        P = tourne(P, (1, 0, 0), lis(.1, .9, t) * np.radians(c['gland']), piv)
    return P


# ---------------------------------------------------------------- sabots, pattes de dindon, tire-bouchon

def champ_sabot(P):
    """Patte avant gauche : deux onglons et deux ergots."""
    d = np.full(len(P), 1., F)
    for s in (-1, 1):
        q = P - A(.098 + .0172 * s, -.217, 0)
        q = q @ rotz(.10 * s)
        o = C.cone(q, (0, .010, .062), (0, -.0135, .010), .0150, .0178)
        o = np.maximum(o, .0005 - q[:, 2])
        o = np.maximum(o, (q[:, 2] - .050 + .30 * (q[:, 1])) * .95)
        o = np.maximum(o, -(q[:, 0] * s + .0165))
        strie = .0004 * np.sin(q[:, 2] * 2 * math.pi / .0062)
        d = C.uni(d, o + strie, .002)
        d = np.minimum(d, C.cone(P, (.098 + .019 * s, -.171, .066), (.098 + .0215 * s, -.160, .050), .0085, .0050))
    return d


def sabots(fin=.0015):
    P, Q = C.mailler(champ_sabot, np.arange(.045, .152, fin, F), np.arange(-.262, -.142, fin, F), np.arange(-.004, .082, fin, F), 2)
    return P, Q


HANCHE, JARRET, PIED = A(.100, .135, .300), A(.108, .172, .185), A(.124, .138, .036)
DOIGTS = [(-34, .090), (1, .112), (36, .088), (176, .046)]


def champ_patte(P):
    """Patte arrière gauche au repos : tarse à écussons, doigts à coussinets."""
    def ecusson(t, lg, a, pas, prof):
        s = t * lg / pas
        e = np.abs(s - np.round(s)) * pas
        devant = lis(-.15, .25, a)
        sil = np.exp(-(e / .0014) ** 2)
        # derrière : petites écailles rondes en quinconce
        return prof * (sil * devant - .35 * (1 - (e / (pas / 2)) ** 2) * devant)

    def seg(a, b, ra, rb, pas, prof, avant):
        ab = b - a
        l = np.linalg.norm(ab)
        t = np.clip(((P - a) @ ab) / (l * l), 0, 1)
        q = P - a - t[:, None] * ab
        dd = np.linalg.norm(q, axis=1)
        cosa = (q @ avant) / (dd + 1e-6)
        ang = np.arctan2(q @ np.cross(unit(ab), avant), q @ avant)
        arr = (1 - lis(-.15, .25, cosa)) * .0007 * np.sin(ang * 7 + 3.14 * (np.floor(t * l / .0062) % 2)) * np.sin(t * l / .0062 * math.pi)
        return dd - (ra + (rb - ra) * t) + ecusson(t, l, cosa, pas, prof) - arr
    dev = A(0, -1, .12)
    d = seg(JARRET + A(0, -.008, .055), JARRET, .0215, .0190, .0105, .0016, dev)
    d = C.uni(d, C.ell(P, JARRET, (.0200, .0215, .0220)), .008)
    d = C.uni(d, seg(JARRET, PIED, .0172, .0150, .0100, .0019, dev), .008)
    d = C.uni(d, C.ell(P, PIED + A(0, -.003, -.010), (.0230, .0240, .0165)), .008)
    for a, l in DOIGTS:
        a = math.radians(a)
        u = A(math.sin(a), -math.cos(a), 0)
        o = PIED + A(0, 0, -.014)
        h = .0132
        b = A(*(PIED[:2] + u[:2] * l * .5), h + .006)
        e = A(*(PIED[:2] + u[:2] * l), h - .0010)
        q = C.uni(seg(o, b, .0140, .0112, .0088, .0015, A(0, 0, 1)), seg(b, e, .0110, .0078, .0080, .0014, A(0, 0, 1)), .004)
        for k in (.30, .62, .92):                         # coussinets
            m = A(*(PIED[:2] + u[:2] * l * k), .0085)
            q = C.uni(q, C.ell(P, m, (.0105, .0105, .0080)), .005)
        d = C.uni(d, q, .006)
    d = C.uni(d, C.cone(P, JARRET * .45 + PIED * .55 + A(-.010, .010, 0), JARRET * .45 + PIED * .55 + A(-.014, .030, -.004), .0065, .0028), .004)  # ergot
    return np.maximum(d, .0008 - P[:, 2])


def patte(fin=.0016):
    return C.mailler(champ_patte, np.arange(.020, .215, fin, F), np.arange(.012, .225, fin, F), np.arange(-.004, .270, fin, F), 2)


def griffes():
    L = []
    for a, l in DOIGTS:
        a = math.radians(a)
        u = A(math.sin(a), -math.cos(a), 0)
        k = .8 if l < .06 else 1
        t = np.linspace(0, 1, 12)[:, None]
        p = A(*(PIED[:2] + u[:2] * (l - .004)), .0145) + u * .034 * k * t + A(0, 0, 1) * (.006 * np.sin(t * 2.2) - .0175 * t ** 2.2)
        L.append(tube(p, .0062 * k * (1 - t[:, 0] ** 1.6) + .0004, 10))
    return assembler(L)


def poser_patte(P, c, s):
    """Cinématique inverse à deux os : hanche portée par le corps, pied posé où l'on veut."""
    n = 'arg' if s > 0 else 'ard'
    P = P * A(s, 1, 1)
    S = A(s, 1, 1)
    M, T = corps_rigide(c)
    h = (HANCHE * S - A(0, 0, .38)) @ M.T + A(0, 0, .38) + T
    lv = c[n + '_z']
    f = PIED * S + A(0, c[n + '_y'], lv)
    l1, l2 = np.linalg.norm(JARRET - HANCHE), np.linalg.norm(PIED - JARRET)
    v = f - h
    D = min(np.linalg.norm(v), (l1 + l2) * .999)
    k = (l1 * l1 - l2 * l2 + D * D) / (2 * D)
    b = math.sqrt(max(l1 * l1 - k * k, 1e-9))
    e = unit(v)
    arr = A(.10 * s, 1, .15)
    arr = unit(arr - e * (arr @ e))
    j = h + e * k + arr * b

    def base(a, b):
        z = unit(b - a)
        x = unit(np.cross(A(0, 1, 0), z)) if abs(z[1]) < .95 else A(1, 0, 0)
        return np.stack([x, np.cross(z, x), z], -1)
    J0, H0, F0 = JARRET * S, HANCHE * S, PIED * S
    R1 = base(H0, h * 0 + J0) @ np.eye(3)
    T1 = base(h, j) @ base(H0, J0).T
    T2 = base(j, f) @ base(J0, F0).T
    # doigts : à plat quand le pied pose, repliés quand il se lève
    wj = lis(-.018, .018, (P - J0) @ unit(unit(H0 - J0) - unit(F0 - J0)))[:, None]
    wp = lis(.030, .062, P[:, 2])[:, None]
    a = (P - J0) @ T1.T + j
    q = (P - J0) @ T2.T + j
    r = P - F0 + f
    if lv > 1e-4:
        r = tourne(r, (1, 0, 0), np.full(len(P), min(lv * 12, .62)), f)
        loin = np.linalg.norm((P - F0)[:, :2], axis=1)
        r[:, 2] -= lis(.02, .11, loin) * min(lv * .7, .024)
        r[:, 2] = np.maximum(r[:, 2], .0015)
    return (r * (1 - wp) + q * wp) * (1 - wj) + a * wj


def tire_bouchon(c, n=90):
    """La queue de cochon : sort du croupion, monte, s'enroule. Serrage réglable."""
    k = c['tire']
    tr = 1.72 * (.20 + .80 * k)
    t = np.linspace(0, 1, n)
    p = [A(0, .222, .565)]
    lg = .470
    ds = lg / n
    cote, prof = A(.84, .54, 0), A(.54, -.84, 0)      # le plan de la spirale regarde de trois quarts
    for i in range(1, n):
        u = t[i]
        th = math.radians(62) + 2 * math.pi * tr * max(0, (u - .12) / .88) ** .88
        v = cote * math.cos(th) + A(0, 0, math.sin(th)) + A(0, .9, .2) * max(0, 1 - u / .16) + prof * (.30 * u)
        p.append(p[-1] + ds * v * (1.12 - .74 * u))
    p = np.array(p, F)
    p[:, 1] += .004 * np.sin(c['t'] * 2 * math.pi) * t
    r = .0118 * (1 - .50 * t) * np.sqrt(np.clip((1 - t) / .03, 0.02, 1))
    P, Q = tube(p, r, 14)
    M, T = corps_rigide(c)
    return ((P - A(0, 0, .38)) @ M.T + A(0, 0, .38) + T), Q


def sculptures(cache):
    """Caroncules, sabots, patte : calculés une fois, gardés en cache."""
    cle = C.empreinte(spline, _grappe, _champ_grappe, grappes, champ_sabot, sabots, champ_patte, patte, C.mailler, C.coller, C.ell, C.cone, C.uni,
                      BARBILLONS, GLAND, HANCHE, JARRET, PIED, DOIGTS, C.TETE, C.TANGAGE, C.ET)
    f = os.path.join(cache, 'pieces-%s.pkl' % cle)
    if os.path.exists(f):
        return pickle.load(open(f, 'rb'))
    os.makedirs(cache, exist_ok=True)
    g = dict(g=grappes(), s=sabots(), p=patte())
    pickle.dump(g, open(f + '.t', 'wb'))
    os.replace(f + '.t', f)
    return g
