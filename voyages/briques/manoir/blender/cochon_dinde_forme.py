"""Cochon-dinde, la sculpture : un champ de distance (numpy seul), maillé puis recollé à sa surface.

Repère : face vers -Y, Z haut, sol en 0, mètres (0,80 m au garrot du crâne). +X = son flanc GAUCHE.
`corps()` rend le maillage au repos + les masques de peau ; `deformer()` applique les contrôles.
Rien ici ne dépend de Blender : on sculpte et on regarde sans la file d'attente (voir `apercu`).
"""
import hashlib
import inspect
import math
import os

import numpy as np

F = np.float32


def A(*v):
    return np.array(v, F)


def lis(a, b, x):
    u = np.clip((x - a) / (b - a), 0, 1)
    return u * u * (3 - 2 * u)


def unit(v):
    return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)


def rotx(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]], F)


def roty(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]], F)


def rotz(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]], F)


# ---------------------------------------------------------------- briques du champ

def ell(P, c, r, R=None):
    q = P - A(*c)
    if R is not None:
        q = q @ R
    r = A(*r)
    k0 = np.linalg.norm(q / r, axis=-1)
    k1 = np.linalg.norm(q / (r * r), axis=-1)
    return k0 * (k0 - 1) / (k1 + 1e-9)


def cone(P, a, b, ra, rb):
    """Capsule à deux rayons."""
    a, b = A(*a), A(*b)
    ab = b - a
    t = np.clip(((P - a) @ ab) / (ab @ ab), 0, 1)
    return np.linalg.norm(P - a - t[..., None] * ab, axis=-1) - (ra + (rb - ra) * t)


def uni(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def ote(a, b, k):
    return -uni(-a, b, k)


# ---------------------------------------------------------------- la tête (repère tête : f = -y devant)

TETE = A(0, -.275, .655)             # centre du crâne
TANGAGE = math.radians(13)           # le port altier
RT = rotx(-TANGAGE)                  # tête -> monde (le groin se lève)
ET = 1.10                            # grosse tête : il est jeune de caractère
OEIL = A(.0650, -.0730, .034)        # centre de l'œil gauche (repère tête)
R_OEIL = .0300
COU = A(0, -.165, .545)              # pivot du cou


def vers_tete(P):
    return (P - TETE) @ RT / ET


def de_tete(Q):
    return Q @ RT.T * ET + TETE


def levre(x, f):
    """Hauteur de la fente de la bouche (repère tête) : plate devant, elle remonte en sourire."""
    t = np.clip((.185 - f) / .13, 0, 1.15)
    return -.0490 - .007 * np.sin(np.clip(t, 0, 1) * math.pi) + .050 * np.clip(t - .40, 0, 1) ** 1.7 * 1.5


def oreille_feuille(nu=17, nv=23):
    """Feuille moyenne de l'oreille gauche (repère tête) + épaisseur. Grille nv × nu."""
    v = np.linspace(0, 1, nv)[:, None]
    u = np.linspace(-1, 1, nu)[None, :]
    racine = A(.068, .012, .080)
    L = .172
    # axe : monte vers l'extérieur, puis la pointe retombe vers l'avant
    th = np.radians(46 - 8 * v)
    pli = lis(.50, 1.0, v)
    dx, dz = np.cos(th), np.sin(th)
    ax = np.cumsum(dx * (1 - .10 * pli), 0) / nv * L
    az = np.cumsum(dz * (1 - 1.05 * pli), 0) / nv * L
    ay = np.cumsum(-.10 - .95 * pli, 0) / nv * L
    larg = .064 * lis(-.45, .36, v) * np.maximum(1 - v ** 2.3, 0) ** .72 + .003
    # travers de l'oreille : perpendiculaire à l'axe dans le plan du visage
    bx, bz = -np.sin(np.radians(46)), np.cos(np.radians(46))
    creux = (.50 * (1 - .55 * v)) * (u * u - .35) * larg          # cornet ouvert vers l'avant
    X = racine[0] + ax + u * larg * bx
    Z = racine[2] + az + u * larg * bz
    Y = racine[1] + ay - creux - .012 * v - .010 * u * (1 - v)
    ep = .0050 * (1 - .40 * v) * (1 - .40 * np.abs(u) ** 3) + .0006
    return np.stack([np.broadcast_to(a, (nv, nu)) for a in (X, Y, Z)], -1).astype(F), ep.astype(F)


_OR = None


def oreille(Q):
    """Distance à la feuille épaissie : plus proche point grossier, puis voisinage fin, puis plan tangent."""
    global _OR
    k = 4
    if _OR is None:
        p, e = oreille_feuille(61, 101)
        gu, gv = np.gradient(p, axis=1), np.gradient(p, axis=0)
        n = unit(np.cross(gu, gv)).astype(F)
        _OR = p, e, n, p[::k, ::k].reshape(-1, 3)
    p, e, n, g = _OR
    nv, nu = p.shape[:2]
    gu = (nu - 1) // k + 1
    d = np.full(len(Q), 1., F)
    pres = np.where(np.linalg.norm(Q - g.mean(0), axis=1) < .145)[0]
    q = Q[pres]
    o = np.arange(-k, k + 1)
    oi, oj = [a.ravel() for a in np.meshgrid(o, o, indexing='ij')]
    for i in range(0, len(q), 6000):
        b = q[i:i + 6000]
        m = ((b ** 2).sum(1)[:, None] + (g ** 2).sum(1)[None] - 2 * b @ g.T).argmin(1)
        I = np.clip((m // gu)[:, None] * k + oi, 0, nv - 1)
        J = np.clip((m % gu)[:, None] * k + oj, 0, nu - 1)
        h = b[:, None] - p[I, J]
        m = (h ** 2).sum(-1).argmin(1)
        r = np.arange(len(b))
        I, J, h = I[r, m], J[r, m], h[r, m]
        dn = (h * n[I, J]).sum(-1)
        dt = np.sqrt(np.maximum((h ** 2).sum(-1) - dn * dn, 0))
        d[pres[i:i + 6000]] = np.hypot(dn, np.maximum(dt - .0012, 0)) - e[I, J]
    return d


GROIN = A(0, -.203, .001)            # centre du disque
RG = rotx(math.radians(-7))


def tete(Q, sans_oreille=False):
    """Champ de la tête, symétrique (Q : x replié en |x|)."""
    x, f, z = Q[:, 0], -Q[:, 1], Q[:, 2]
    d = ell(Q, (0, .012, .022), (.114, .116, .098))                       # crâne
    d = uni(d, ell(Q, (.054, -.040, -.046), (.070, .084, .062)), .045)    # joues
    d = uni(d, ell(Q, (.046, .020, -.062), (.078, .092, .070)), .05)      # bajoues
    mus = cone(Q * A(1, 1, 1.05), (0, -.060, -.008), (0, -.180, -.002), .078, .0500)
    d = uni(d, mus, .035)                                                 # museau
    d = uni(d, ell(Q, (0, -.095, -.064), (.056, .072, .034)), .030)       # menton
    d = uni(d, ell(Q, (.050, -.066, .078), (.034, .026, .014), rotz(-.25) @ roty(.34)), .034)    # arcade, haute et étonnée
    d = uni(d, ell(Q, (.068, -.080, -.022), (.028, .024, .016)), .026)    # pommette
    # plis au-dessus du museau
    pl = np.exp(-((z - .048) / .022) ** 2) * np.exp(-(x / .038) ** 2) * lis(.100, .120, f) * (1 - lis(.160, .175, f))
    d = d + .0012 * pl * np.sin(f * 2 * math.pi / .0155)
    # groin : disque à bord roulé
    q = (Q - GROIN) @ RG
    rx = np.sqrt((q[:, 0] / 1.20) ** 2 + (q[:, 2] * (1 - .10 * np.sign(q[:, 2]))) ** 2)
    a, b = rx - .0345, np.abs(q[:, 1] - .004) - .007
    disque = np.sqrt(np.maximum(a, 0) ** 2 + np.maximum(b, 0) ** 2) + np.minimum(np.maximum(a, b), 0) - .0105
    disque = disque + .0035 * np.exp(-(rx / .018) ** 2) * (q[:, 1] < 0)    # creux du milieu
    d = uni(d, disque, .010)
    nar = ell(q, (.0185, -.020, .001), (.0078, .022, .0118), roty(.30))
    d = ote(d, nar, .006)
    # fente de la bouche
    bouche = np.abs(z - levre(x, f)) - .0013
    bouche = np.maximum(bouche, .058 - f + .10 * x)                      # commissure
    bouche = np.maximum(bouche, -d - .016)                                # peu profonde
    coin = ell(Q, (.0920, -.0600, -.0130), (.010, .008, .007))            # fossette du sourire
    d = ote(d, coin, .010)
    d = ote(d, bouche, .0035)
    # orbite
    o = np.linalg.norm(Q - OEIL, axis=1)
    d = ote(d, o - (R_OEIL + .0036), .005 + .011 * lis(.030, .008, z))
    if not sans_oreille:
        d = uni(d, oreille(Q), .016)
    return d


# ---------------------------------------------------------------- le corps

def champ(P):
    P = P.copy()
    P[:, 0] = np.abs(P[:, 0])
    x, y, z = P.T
    d = ell(P, (0, -.155, .405), (.158, .165, .180))                     # poitrail
    d = uni(d, ell(P, (0, .030, .385), (.186, .230, .192)), .07)          # panse
    d = uni(d, ell(P, (0, .150, .415), (.168, .165, .172)), .06)          # croupe
    d = uni(d, cone(P, (0, -.215, .590), (0, -.110, .480), .104, .150), .06)      # encolure
    d = uni(d, cone(P, (0, -.262, .565), (0, -.235, .450), .082, .100), .05)      # gorge
    # pattes avant
    d = uni(d, ell(P, (.088, -.175, .315), (.072, .085, .105)), .045)     # épaule
    j = cone(P, (.098, -.190, .275), (.098, -.200, .165), .061, .0385)
    j = uni(j, ell(P, (.098, -.206, .150), (.0375, .0385, .034)), .018)     # genou
    j = uni(j, cone(P, (.098, -.200, .140), (.098, -.204, .068), .0315, .0295), .016)
    j = uni(j, ell(P, (.098, -.206, .056), (.0365, .038, .023)), .014)     # boulet
    d = uni(d, j, .035)
    # cuisses
    d = uni(d, cone(P, (.092, .125, .320), (.103, .150, .205), .098, .040), .05)
    # plis de peau : épaule, flanc, cou
    d = d + .0016 * np.exp(-((np.hypot(y + .175, (z - .305) * .8) - .112) / .011) ** 2) * lis(.06, .11, x) * lis(.20, .28, z)
    for k, (h, pr) in enumerate(((.0, .004), (.030, .0035), (.058, .003))):
        s = (z - .545) * .78 + (y + .275) * .62 + h
        d = d + pr * np.exp(-(s / .0065) ** 2) * lis(.02, .07, x + .03) * lis(-.34, -.30, -y * 0 + y + .02) * (y < -.12) * lis(.44, .50, z)
    t = tete(vers_tete(P)) * ET
    d = uni(d, t, .030)
    return np.maximum(d, .030 - z)


# ---------------------------------------------------------------- maillage (filets de surface + recollage)

def axe(*morceaux):
    """(début, fin, pas), ... -> coordonnées, transitions douces."""
    v = [morceaux[0][0]]
    for a, b, p in morceaux:
        while v[-1] < b - 1e-9:
            v.append(v[-1] + p)
    return np.array(v, F)


def mailler(f, X, Y, Z, recolle=4):
    nx, ny, nz = len(X), len(Y), len(Z)
    V = np.full((nx, ny, nz), 1., F)
    b = 6
    # cubes grossiers : on n'évalue que près de la surface
    bx, by, bz = [np.arange(0, n, b) for n in (nx, ny, nz)]
    cx, cy, cz = [np.array([(C[i] + C[min(i + b, len(C)) - 1]) / 2 for i in B], F) for C, B in ((X, bx), (Y, by), (Z, bz))]
    G = np.stack(np.meshgrid(cx, cy, cz, indexing='ij'), -1).reshape(-1, 3)
    dg = f(G).reshape(len(bx), len(by), len(bz))
    for i, j in np.ndindex(len(bx), len(by)):
        ks = np.where(np.abs(dg[i, j]) < .032)[0]
        V[bx[i]:bx[i] + b, by[j]:by[j] + b] = np.repeat(np.sign(dg[i, j]), b)[:nz] * .5
        if not len(ks):
            continue
        kk = np.concatenate([np.arange(bz[k], min(bz[k] + b, nz)) for k in ks])
        xs, ys = X[bx[i]:bx[i] + b], Y[by[j]:by[j] + b]
        g = np.stack(np.meshgrid(xs, ys, Z[kk], indexing='ij'), -1)
        V[bx[i]:bx[i] + b, by[j]:by[j] + b, kk] = f(g.reshape(-1, 3)).reshape(g.shape[:3])
    S = V < 0
    c = [S[a:nx - 1 + a, e:ny - 1 + e, g:nz - 1 + g] for a in (0, 1) for e in (0, 1) for g in (0, 1)]
    n = sum(k.astype(np.int8) for k in c)
    act = np.where((n > 0) & (n < 8))
    idx = np.full((nx - 1, ny - 1, nz - 1), -1, np.int32)
    idx[act] = np.arange(len(act[0]))
    # sommet = moyenne des croisements d'arêtes
    som, poids = np.zeros((len(act[0]), 3)), np.zeros(len(act[0]))
    ax = (X, Y, Z)
    for d in range(3):
        for a in (0, 1):
            for e in (0, 1):
                o = [0, 0, 0]
                u, w = [k for k in range(3) if k != d]
                o[u], o[w] = a, e
                i0 = [act[k] + o[k] for k in range(3)]
                i1 = list(i0)
                i1[d] = i0[d] + 1
                v0, v1 = V[tuple(i0)], V[tuple(i1)]
                m = (v0 < 0) != (v1 < 0)
                t = np.where(m, v0 / np.where(m, v0 - v1, 1), 0)
                p = np.stack([ax[k][i0[k]] for k in range(3)], -1).astype(float)
                p[:, d] += t * (ax[d][i1[d]] - ax[d][i0[d]])
                som += p * m[:, None]
                poids += m
    P = (som / poids[:, None]).astype(F)
    Q = []
    for d in range(3):
        u, w = (d + 1) % 3, (d + 2) % 3
        sl = [slice(1, -1)] * 3
        sl[d] = slice(0, -1)
        s0 = S[tuple(sl)]
        sl2 = list(sl)
        sl2[d] = slice(1, None)
        s1 = S[tuple(sl2)]
        for sens in (0, 1):
            w0 = np.where(s0 & ~s1 if sens == 0 else ~s0 & s1)
            g = [w0[k] + (1 if k != d else 0) for k in range(3)]

            def cel(du, dw):
                h = list(g)
                h[u] = g[u] + du
                h[w] = g[w] + dw
                return idx[tuple(h)]
            q = np.stack([cel(-1, -1), cel(0, -1), cel(0, 0), cel(-1, 0)], -1)
            Q.append(q if sens == 0 else q[:, ::-1])
    Q = np.concatenate(Q)
    for k in range(recolle):
        P = lisser(P, Q, 1, .5)
        P = coller(f, P, 2 if k < recolle - 1 else 3)
    return P, Q


def lisser(P, Q, n=1, a=.5):
    for _ in range(n):
        s, w = np.zeros_like(P), np.zeros(len(P), F)
        for i in range(4):
            j, k = Q[:, i], Q[:, (i + 1) % 4]
            for p, q in ((j, k), (k, j)):
                for c in range(3):
                    s[:, c] += np.bincount(p, P[q, c], len(P)).astype(F)
                w += np.bincount(p, minlength=len(P)).astype(F)
        P = P + a * (s / np.maximum(w, 1)[:, None] - P)
    return P


def gradient(f, P, h=.0012):
    g = np.empty_like(P)
    for c in range(3):
        e = np.zeros(3, F)
        e[c] = h
        g[:, c] = f(P + e) - f(P - e)
    return g / (2 * h)


def coller(f, P, n=2):
    for _ in range(n):
        d = f(P)
        g = gradient(f, P)
        m = np.linalg.norm(g, axis=1, keepdims=True)
        P = P - np.clip(d[:, None] / np.maximum(m, .3), -.004, .004) * g / np.maximum(m, 1e-6) * .9
    return P


def normales(P, Q):
    d1, d2 = P[Q[:, 2]] - P[Q[:, 0]], P[Q[:, 3]] - P[Q[:, 1]]
    n = np.cross(d1, d2)
    r = np.zeros_like(P)
    for i in range(4):
        for c in range(3):
            r[:, c] += np.bincount(Q[:, i], n[:, c], len(P)).astype(F)
    return unit(r)


def empreinte(*choses):
    """Clé de cache : le source des fonctions et la valeur des constantes qui comptent."""
    t = ''.join(inspect.getsource(x) if callable(x) else repr(x) for x in choses)
    return hashlib.sha1(t.encode()).hexdigest()[:12]


def corps(cache=None, fin=.0026, gros=.0048):
    """Maillage du corps (sommets, quads). `cache` : dossier où garder le résultat."""
    cle = empreinte(vers_tete, levre, oreille_feuille, oreille, tete, champ, mailler, lisser, coller, corps, TETE, TANGAGE, ET, OEIL, GROIN, RG, fin, gros)
    fi = cache and os.path.join(cache, f'corps-{cle}.npz')
    if fi and os.path.exists(fi):
        z = np.load(fi)
        return z['P'], z['Q']
    d = axe((0, .30, fin))
    X = np.concatenate([-d[:0:-1], d]) + F(fin * .5)
    Y = axe((-.60, -.14, fin), (-.14, .36, gros))
    Z = axe((.02, .50, gros), (.50, .93, fin))
    P, Q = mailler(champ, X, Y, Z)
    # les raccords de volumes s'adoucissent sur le tronc ; la tête et les jambes gardent leur détail
    w = (lis(-.30, -.16, P[:, 1]) * lis(.20, .27, P[:, 2]) * (1 - lis(.52, .60, P[:, 2])))[:, None]
    w = np.maximum(w, .8 * (lis(.22, .28, P[:, 2]) * (1 - lis(.45, .50, P[:, 2])))[:, None])
    for _ in range(45):
        P = P + w * (lisser(P, Q) - P)
    if fi:
        os.makedirs(cache, exist_ok=True)
        np.savez(fi, P=P, Q=Q)
    return P, Q


# ---------------------------------------------------------------- regard rapide, sans Blender

def apercu(nuages, az, el, cible, l=.5, px=420, jour=(-.5, -.6, .7)):
    """nuages : [(P, N, couleur)] projetés en points ; rend une image float (px, px, 3)."""
    a, e = math.radians(az), math.radians(el)
    v = A(math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))
    dr = A(math.cos(a), math.sin(a), 0)
    ht = np.cross(v, dr) * 1
    ht = ht if ht[2] >= 0 else -ht
    im = np.zeros((px * px, 3), F)
    zb = np.full(px * px, -1e9, F)
    jour = unit(dr * jour[0] + v * .55 + ht * jour[2])
    contre = unit(dr * .9 - v * .35 + ht * .3)
    for P, N, col in nuages:
        q = P - A(*cible)
        u = ((q @ dr) / l * .5 + .5) * px
        w = (.5 - (q @ ht) / l * .5) * px
        z = q @ v
        face = N @ v
        ec = np.clip(N @ jour, 0, 1) * .85 + np.clip(N @ contre, 0, 1) ** 2 * .35 + .10 + .12 * (1 - np.clip(face, 0, 1)) ** 3
        c = np.clip(ec[:, None] * np.asarray(col, F), 0, 1)
        ok = face > -.05
        for du in (0, .5):
            for dw in (0, .5):
                i, j = np.floor(u + du).astype(int), np.floor(w + dw).astype(int)
                m = ok & (i >= 0) & (i < px) & (j >= 0) & (j < px)
                k = j[m] * px + i[m]
                o = np.argsort(z[m], kind='stable')
                k, zz, cc = k[o], z[m][o], c[m][o]
                # le dernier écrit gagne : trié par profondeur
                _, der = np.unique(k[::-1], return_index=True)
                der = len(k) - 1 - der
                g = zz[der] > zb[k[der]]
                zb[k[der][g]] = zz[der][g]
                im[k[der][g]] = cc[der][g]
    return im.reshape(px, px, 3) ** (1 / 2.0)


def densifier(P, N, Q, n=3):
    """Points supplémentaires dans les quads, pour l'aperçu."""
    out = []
    a = (np.arange(n) + .5) / n
    for s in a:
        for t in a:
            w = A((1 - s) * (1 - t), s * (1 - t), s * t, (1 - s) * t)
            out.append((sum(P[Q[:, i]] * w[i] for i in range(4)), sum(N[Q[:, i]] * w[i] for i in range(4))))
    return np.concatenate([o[0] for o in out]), unit(np.concatenate([o[1] for o in out]))
