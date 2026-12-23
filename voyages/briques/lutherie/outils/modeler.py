"""La Lutherie impossible · sculpture hors ligne des formes organiques (arbre de l'Arche, mains de laiton).
   python3 outils/modeler.py  →  lu-modeles.js
   Champs de distance → surface nets → déplacement fin → simplification (fast_simplification, MIT, outil de fabrication seulement).
   Chaque sommet garde : position, normale, occlusion, mousse, et ses coordonnées dans le brin de bois (s le long, a et b en travers)."""
import numpy as np, base64, json, os, sys
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree
import fast_simplification as fs
ICI = os.path.dirname(os.path.abspath(__file__)); SORTIE = os.path.join(ICI, '..', 'lu-modeles.js')
rng = np.random.default_rng(7)

def catmull(P, n):
    P = np.asarray(P, float); m = len(P); t = np.linspace(0, m - 1 - 1e-9, n); i = t.astype(int); f = (t - i)[:, None]
    g = lambda k: P[np.clip(k, 0, m - 1)]
    a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
    return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f ** 2 + (3 * b - a - 3 * c + d) * f ** 3)

def reperes(C):
    T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]
    N = np.zeros_like(T); n = np.cross(T[0], [0, 0, 1.]); 
    if np.linalg.norm(n) < .1: n = np.cross(T[0], [1., 0, 0])
    for k in range(len(T)):
        n = n - T[k] * (n @ T[k]); n /= np.linalg.norm(n); N[k] = n
    return T, N, np.cross(T, N)

def surface(F, o, h):
    """surface nets vectorisé : F < 0 dedans"""
    S = F < 0; nx, ny, nz = F.shape
    coins = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    sub = lambda c: F[c[0]:nx - 1 + c[0], c[1]:ny - 1 + c[1], c[2]:nz - 1 + c[2]]
    n = sum((sub(c) < 0).astype(np.int8) for c in coins); act = (n > 0) & (n < 8)
    idx = -np.ones(act.shape, np.int64); I = np.argwhere(act); idx[act] = np.arange(len(I))
    acc = np.zeros((len(I), 3)); cnt = np.zeros(len(I))
    val = {c: sub(c)[act] for c in coins}
    for c in coins:
        for ax in range(3):
            if c[ax]: continue
            d = list(c); d[ax] = 1; d = tuple(d); a, b = val[c], val[d]; m = (a < 0) != (b < 0)
            t = a[m] / (a[m] - b[m]); p = np.tile(np.array(c, float), (m.sum(), 1)); p[:, ax] = t
            acc[m] += p; cnt[m] += 1
    V = (I + acc / cnt[:, None]) * h + o; Q = []
    for ax in range(3):
        a1, a2 = (ax + 1) % 3, (ax + 2) % 3
        s0 = [slice(1, -1)] * 3; s0[ax] = slice(0, -1); s1 = list(s0); s1[ax] = slice(1, None)
        A, B = S[tuple(s0)], S[tuple(s1)]; m = A != B; P = np.argwhere(m); 
        for q in range(3):
            if q != ax: P[:, q] += 1
        inv = A[m]; e1 = np.eye(3, dtype=int)[a1]; e2 = np.eye(3, dtype=int)[a2]
        g = lambda R: idx[tuple(np.minimum(R, np.array(idx.shape) - 1).T)]
        q = np.stack([g(P - e1 - e2), g(P - e2), g(P), g(P - e1)], 1)
        q[~inv] = q[~inv][:, ::-1]; Q.append(q)
    Q = np.concatenate(Q); Q = Q[(Q >= 0).all(1)]
    return V, np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]])

def normales(V, T):
    n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); N = np.zeros_like(V)
    for k in range(3): np.add.at(N, T[:, k], n)
    return N / np.maximum(np.linalg.norm(N, axis=1), 1e-12)[:, None]

# ---- bruit doux périodique en x (nombre entier de cellules) et libre en y
_G = rng.random((64, 4096))
def bruit(x, y, per, g=0):
    i = np.floor(x).astype(int); j = np.floor(y).astype(int); u = x - i; v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v)
    G = lambda a, b: _G[(np.mod(a, per) + g * 7) % 64, (b + 200 + g * 611) % 4096]
    return (G(i, j) * (1 - u) + G(i + 1, j) * u) * (1 - v) + (G(i, j + 1) * (1 - u) + G(i + 1, j + 1) * u) * v

class Brin:
    def __init__(s, C, R): 
        s.C, s.R = np.asarray(C, float), np.asarray(R, float); s.T, s.N, s.B = reperes(s.C)
        s.s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(s.C, axis=0), axis=1))])
    def dist(s, P):
        """distance signée approchée (cônes ronds), position le long, a, b"""
        best = np.full(len(P), 1e9); k0 = np.zeros(len(P), int); f0 = np.zeros(len(P))
        for k in range(len(s.C) - 1):
            a, b = s.C[k], s.C[k + 1]; ab = b - a; t = np.clip(((P - a) @ ab) / (ab @ ab), 0, 1)
            d = np.linalg.norm(P - a - t[:, None] * ab, axis=1) - (s.R[k] * (1 - t) + s.R[k + 1] * t)
            m = d < best; best[m] = d[m]; k0[m] = k; f0[m] = t[m]
        f = f0[:, None]; c = s.C[k0] * (1 - f) + s.C[k0 + 1] * f; q = P - c
        n = s.N[k0] * (1 - f) + s.N[k0 + 1] * f; b_ = s.B[k0] * (1 - f) + s.B[k0 + 1] * f
        return best, s.s[k0] * (1 - f0) + s.s[k0 + 1] * f0, (q * n).sum(1), (q * b_).sum(1)

def champ(brins, lo, hi, h, k, marge=.12):
    lo = np.asarray(lo, float); n = np.ceil((np.asarray(hi) - lo) / h).astype(int) + 1; E = np.zeros(n)
    for br in brins:
        D = {}
        L = np.full(n, 1e3, np.float32)
        for i in range(len(br.C) - 1):
            a, b = br.C[i], br.C[i + 1]; r = max(br.R[i], br.R[i + 1]) + marge
            p0 = np.maximum(((np.minimum(a, b) - r - lo) / h).astype(int), 0); p1 = np.minimum(((np.maximum(a, b) + r - lo) / h).astype(int) + 2, n)
            if (p1 <= p0).any(): continue
            g = np.stack(np.meshgrid(*[np.arange(p0[q], p1[q]) * h + lo[q] for q in range(3)], indexing='ij'), -1)
            ab = b - a; t = np.clip(((g - a) @ ab) / (ab @ ab), 0, 1)
            d = np.linalg.norm(g - a - t[..., None] * ab, axis=-1) - (br.R[i] * (1 - t) + br.R[i + 1] * t)
            s = tuple(slice(p0[q], p1[q]) for q in range(3)); L[s] = np.minimum(L[s], d)
        E += np.exp(-np.clip(L, -1, 1.5) / k)
    return -k * np.log(E + 1e-30), lo

def occlusion(V, N, F, o, h, portees=(.03, .07, .15, .3, .5)):
    dirs = rng.normal(size=(28, 3)); dirs /= np.linalg.norm(dirs, axis=1)[:, None]; occ = np.zeros(len(V)); w = 0
    G = np.minimum(F, .5)
    for d in dirs:
        D = np.where((N @ d)[:, None] < 0, -d, d); D = D * .75 + N * .45; D /= np.linalg.norm(D, axis=1)[:, None]
        v = np.ones(len(V))
        for p in portees:
            q = (V + N * .012 + D * p - o) / h; f = map_coordinates(G, q.T, order=1, mode='nearest'); v = np.minimum(v, np.clip(f / (p * .55) + .15, 0, 1))
        occ += v
    return occ / len(dirs)

def b64(a): return base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
def emballe(V, N, T, extra=None):
    lo, hi = V.min(0), V.max(0); pas = (hi - lo) / 65535; pas[pas == 0] = 1
    n = np.abs(N).sum(1); o = N[:, :2] / n[:, None]; neg = N[:, 2] < 0
    o[neg] = (1 - np.abs(o[neg][:, ::-1])) * np.where(o[neg] >= 0, 1, -1)
    m = dict(n=len(V), t=len(T), lo=[round(float(x), 6) for x in lo], pas=[float('%.6g' % x) for x in pas],
             p=b64(np.round((V - lo) / pas).astype('<u2')), o=b64(np.round(o * 32767).astype('<i2')), i=b64(T.astype('<u2' if len(V) < 65536 else '<u4')))
    m.update(extra or {}); return m

MODELES = {}

# ==================================================================  L'ARBRE
X = lambda x, y: (x, y)
axe = [(-2.62, .12, .02), (-2.66, .6, 0), (-2.76, 1.02, -.03), (-2.92, 1.46, -.02), (-2.93, 1.9, .05), (-2.84, 2.3, .08), (-2.92, 2.72, .04), (-3.08, 3.12, -.02), (-3.12, 3.56, -.05), (-2.96, 4.0, -.02), (-2.6, 4.34, .02), (-2.1, 4.58, .04), (-1.5, 4.70, .03), (-.9, 4.70, .02), (-.3, 4.61, 0), (.25, 4.46, 0), (.70, 4.28, 0), (1.02, 4.06, 0)]
AX = catmull(axe, 170); t = np.linspace(0, 1, 170)
T_, N_, B_ = reperes(AX)
env = np.interp(t, [0, .05, .13, .22, .30, .42, .65, .88, 1], [.48, .43, .39, .34, .35, .32, .28, .20, .10])   # rayon d'enveloppe
brins = []
nb = 6
for i in range(nb):
    ph = i * 2 * np.pi / nb + .35 * np.sin(i * 2.1); g = .8 + .45 * ((i * .618) % 1)
    tw = ph + 8.6 * t + .55 * np.sin(t * 9 + i * 1.7)
    ecart = np.interp(t, [0, .12, .24, .34, .45, .6, 1], [.74, .74, .88, .76, .64, .60, .56]) * (1 + .13 * np.sin(t * 15 + i * 2.6))
    rho = env * ecart; r = env * np.interp(t, [0, .2, .3, .45, .6, 1], [.44, .38, .34, .45, .52, .58]) * (g ** .5) * (1 + .10 * np.sin(t * 22 + i * 4))
    C = AX + (N_ * np.cos(tw)[:, None] + B_ * np.sin(tw)[:, None]) * rho[:, None]
    brins.append(Brin(C, r))
# un coeur qui bouche les jours de l'arche, mais laisse le bas ajouré
coeur = np.interp(t, [0, .12, .2, .33, .42, .6, 1], [.6, .30, .12, .22, .50, .56, .55]) * env
brins.append(Brin(AX, coeur))
# les racines : elles partent des brins, descendent et rampent
sol = .10
for i in range(13):
    a = i * 2 * np.pi / 13 + .24 * np.sin(i * 3.3); L = (.62 + .42 * ((i * .618 + .3) % 1)) * (1 - .22 * max(0, -np.cos(a))); base = AX[0] * [1, 0, 1]
    u = np.array([np.cos(a), 0, np.sin(a)]); w = np.array([-np.sin(a), 0, np.cos(a)]); sg = 1 if i % 2 else -1
    P = [base + u * .20 + [0, .95, 0] + w * .10 * sg, base + u * .29 + [0, .62, 0], base + u * .40 + [0, .34, 0] - w * .05 * sg, base + u * (.40 + .24 * L) + [0, .17, 0] + w * .08 * sg,
         base + u * (.42 + .52 * L) + [0, sol + .03, 0] + w * .02 * sg, base + u * (.42 + .80 * L) + [0, sol, 0] + w * .15 * sg, base + u * (.40 + 1.02 * L) + [0, sol - .06, 0] + w * .10 * sg]
    n = 34; C = catmull(P, n); q = np.linspace(0, 1, n); g = .85 + .4 * ((i * .381) % 1)
    r = np.interp(q, [0, .2, .4, .6, .8, 1], [.06, .115, .12, .085, .055, .022]) * g
    C[:, 1] += .018 * np.sin(q * 19 + i); brins.append(Brin(C, r))
    if i % 2 == 0:   # une fourche
        k = 17; d0 = C[k]; e = C[k + 1] - C[k]; e /= np.linalg.norm(e); v = u * .8 + w * -.75 * sg; v /= np.linalg.norm(v)
        P2 = [C[k - 3], d0, d0 + v * .17 + [0, -.03, 0], [*(d0 + v * .33)[[0]], sol - .01, (d0 + v * .33)[2]], [*(d0 + v * .50 + w * .05)[[0]], sol - .07, (d0 + v * .5 + w * .05)[2]]]
        brins.append(Brin(catmull(P2, 20), np.interp(np.linspace(0, 1, 20), [0, .3, .7, 1], [.07, .07, .045, .018]) * g))
# la racine qui porte les cordes : deux brins tressés, posés sur trois appuis
RX = catmull([(-2.45, .62, .05), (-2.05, .38, .06), (-1.5, .27, .04), (-.8, .27, .02), (-.1, .36, 0), (.5, .47, 0), (.98, .50, 0)], 90); q = np.linspace(0, 1, 90); Tr, Nr, Br = reperes(RX)
for i in range(3):
    a = i * 2 * np.pi / 3 + q * 7 + .3 * np.sin(q * 12 + i); e = np.interp(q, [0, .2, .9, 1], [.16, .115, .085, .05]); C = RX + (Nr * np.cos(a)[:, None] + Br * np.sin(a)[:, None]) * e[:, None]
    brins.append(Brin(C, np.interp(q, [0, .15, .6, .93, 1], [.13, .125, .105, .085, .05]) * (1 + .08 * np.sin(q * 30 + i * 2))))
for i, (x, sg) in enumerate([(-1.75, 1), (-1.25, -1), (-.75, 1), (-.2, -1), (.25, 1), (.62, -1), (.80, 1)]):
    k = np.argmin(np.abs(RX[:, 0] - x)); c = RX[k]; L = .30 + .16 * ((i * .618) % 1)
    P = [c + [-.05, .02, 0], c + [.04, -.05, sg * .12], [x + .13, .10 + c[1] * .25, sg * (.12 + L * .5)], [x + .22, .06, sg * (.12 + L * .85)], [x + .36, .02, sg * (.14 + L * 1.15)]]
    brins.append(Brin(catmull(P, 22), np.interp(np.linspace(0, 1, 22), [0, .4, .75, 1], [.085, .070, .045, .018])))
# des moignons de branche (les rameaux de feuilles y poussent)
for (px, py), d, R in [((-2.25, 4.5), (-.05, .34, .10), .07), ((-3.0, 2.85), (-.40, .14, .10), .07), ((-.75, 4.7), (.05, .30, .06), .045)]:
    x, y = X(px, py); k = np.argmin(np.hypot(AX[:, 0] - x, AX[:, 1] - y)); a = AX[k]; d = np.array(d); 
    C = catmull([a, a + d * .5 + [.02, 0, 0], a + d], 12); brins.append(Brin(C, np.linspace(R * 1.5, R * .45, 12)))

h = .017 if '--vite' not in sys.argv else .035
lo, hi = (-4.15, -.02, -1.3), (1.55, 5.25, 1.3)
F, o = champ(brins, lo, hi, h, .020)
V, T = surface(F, o, h); print('arbre brut', V.shape, T.shape, flush=True)
def coords(P):
    D = np.full((len(brins), len(P)), 9.); S = np.zeros_like(D); A = np.zeros_like(D); B = np.zeros_like(D)
    for i, br in enumerate(brins):
        l, m = br.C.min(0) - br.R.max() - .1, br.C.max(0) + br.R.max() + .1; q = ((P > l) & (P < m)).all(1)
        if q.any(): D[i, q], S[i, q], A[i, q], B[i, q] = br.dist(P[q])
    return D, S, A, B
D, S, A, B = coords(V); N = normales(V, T)
W = np.exp(-(D - D.min(0)) / .018); W /= W.sum(0); dep = np.zeros(len(V))
for i in range(len(brins)):
    m = W[i] > .01; 
    if not m.any(): continue
    th = np.arctan2(B[i, m], A[i, m]) / (2 * np.pi) + .5; s = S[i, m] + i * 13.7; r = np.hypot(A[i, m], B[i, m])
    K = 9; onde = .35 * (bruit(th * 3, s * 1.6, 3, 5) - .5)
    f1 = 1 - np.abs(2 * bruit((th + onde * .22) * K, s * 1.5, K, 1) - 1); f2 = 1 - np.abs(2 * bruit((th + onde * .3) * 22, s * 3.2, 22, 2) - 1); bo = bruit(th * 4, s * 4.5, 4, 3) - .5
    dep[m] += W[i, m] * np.clip(r / .16, .2, 1.3) * (-.030 * np.clip(f1 - .55, 0, 1) ** 1.1 * 2 - .012 * np.clip(f2 - .5, 0, 1) * 2 + .026 * bo + .006)
# des noeuds du bois
for (px, py), R in [((-2.80, 2.12), .10), ((-3.22, 3.3), .09), ((-2.80, 1.2), .08), ((-.35, 4.55), .07)]:
    x, y = X(px, py); c = V[(np.hypot(V[:, 0] - x, V[:, 1] - y) < .06)]; 
    if not len(c): continue
    c = c[np.argmax(c[:, 2])]; d = np.linalg.norm(V - c, axis=1) / R; dep += np.where(d < 2, .030 * np.exp(-(d - .75) ** 2 / .08) - .035 * np.exp(-d ** 2 / .09), 0)
V = V + N * dep[:, None]; N = normales(V, T)
oc = occlusion(V, N, F, o, h); oc = np.clip(oc * (1 + np.clip(dep * 14, -.45, .12)), 0, 1)
# ce qui est sous le socle ne se voit pas
haut = (V[T][:, :, 1] > .055).any(1); T = T[haut]
u, inv = np.unique(T, return_inverse=True); V, N, oc = V[u], N[u], oc[u]; T = inv.reshape(T.shape)
cible = 72000 if '--vite' not in sys.argv else 20000
def habille_arbre(nom, cible):
    V2, T2 = fs.simplify(V.astype('f4'), T.astype('i4'), target_count=cible, agg=4); V2 = V2.astype(float); print('arbre simplifié', V2.shape, T2.shape, flush=True)
    _, j = cKDTree(V).query(V2, k=4); N2 = N[j].mean(1); Ng = normales(V2, T2); m = (N2 * Ng).sum(1) < .2; N2[m] = Ng[m]; N2 /= np.linalg.norm(N2, axis=1)[:, None]; oc2 = oc[j].mean(1)
    D, S, A, B = coords(V2); br = D.argmin(0)
    # chaque triangle parle la langue d'un seul brin : on dédouble les sommets des frontières
    bt = np.sort(br[T2], 1)[:, 1]; cle = T2.astype(np.int64) * len(brins) + bt[:, None]; u, inv = np.unique(cle, return_inverse=True); T3 = inv.reshape(T2.shape); vi = u // len(brins); bi = u % len(brins)
    P, Nn, O = V2[vi], N2[vi], oc2[vi]
    q = np.arange(len(vi)); s = S[bi, vi]; a = A[bi, vi]; b = B[bi, vi]
    manque = D[bi, vi] > 8
    if manque.any(): print('brins manquants', manque.sum())
    s = (s + bi * .737) % 16
    # un bord de triangle ne doit pas chevaucher le repli de s (impossible : s + décalage < 16 sauf rares longs brins)
    mousse = np.clip((Nn[:, 1] - .15) * 1.6, 0, 1) * np.clip((.95 - P[:, 1]) / .7, 0, 1) * np.clip(1.5 - np.hypot(np.minimum(P[:, 0] + 2.6, 0) + np.maximum(P[:, 0] + 2.6, 0) * .3, P[:, 2]) * .55, 0, 1)
    nb_ = np.clip(bruit(P[:, 0] * 5 + 40, P[:, 2] * 5 + P[:, 1] * 4 + 90, 64, 4) * 2.4 - .75, 0, 1); mousse *= nb_
    tl = cKDTree(AX).query(P)[1] / 169.
    tl = np.where((P[:, 1] < .9) & (P[:, 0] > -2.5), 0, tl)
    MODELES[nom] = emballe(P, Nn, T3, dict(c=b64(np.round(np.stack([s / 16 * 32767, a / 1 * 32767, b / 1 * 32767], 1)).clip(-32767, 32767).astype('<i2')),
        k=b64(np.round(np.stack([O, mousse, tl, (bi * .618) % 1], 1) * 255).clip(0, 255).astype('u1'))))
    print(nom, len(P), len(T3), flush=True)
habille_arbre('arbre', cible); habille_arbre('arbreMini', 2300)


# les incrustations de nacre et leur tige de laiton, plaquées sur le devant du tronc
gx = np.arange(lo[0], hi[0], .01); gy = np.arange(0, 5.3, .01)
sel = N[:, 2] > .1; ix = ((V[sel, 0] - lo[0]) / .01).astype(int); iy = (V[sel, 1] / .01).astype(int); H = np.full((len(gx) + 2, len(gy) + 2), -9.); np.maximum.at(H, (ix, iy), V[sel, 2])
from scipy.ndimage import grey_closing, distance_transform_edt
H = grey_closing(H, 7); trou = H < -5; ii = distance_transform_edt(trou, return_distances=False, return_indices=True); H = gaussian_filter(H[tuple(ii)], 2.2)
Zs = lambda x, y: (lambda r, s: r.reshape(s))(map_coordinates(H, [np.atleast_1d((np.asarray(x) - lo[0]) / .01).ravel(), np.atleast_1d(np.asarray(y) / .01).ravel()], order=1, mode='nearest'), np.shape(x)) if np.ndim(x) else map_coordinates(H, [[(x - lo[0]) / .01], [y / .01]], order=1, mode='nearest')[0]
VV, TT, UU = [], [], []; tiges = []
def feuille(x, y, ang, L, l):
    nu, nv = 15, 9; u = np.linspace(0, 1, nu); prof = np.sin(np.pi * u ** .78) ** .85 * (1 - .15 * u); prof[0] = prof[-1] = .02; n0 = sum(len(v) for v in VV)
    ca, sa = np.cos(ang), np.sin(ang); v = np.linspace(-1, 1, nv); U, W_ = np.meshgrid(u, v, indexing='ij'); lx = U * L; ly = W_ * prof[:, None] * l * .5 + .10 * L * np.sin(U * np.pi) * .5
    x_ = x + lx * ca - ly * sa; y_ = y + lx * sa + ly * ca; z = Zs(x_, y_) + .020 * (1 - np.abs(W_) ** 4) + .008
    VV.append(np.stack([x_, y_, z], -1).reshape(-1, 3)); UU.append(np.stack([U, W_ * .5 + .5], -1).reshape(-1, 2))
    q = np.arange(nu * nv).reshape(nu, nv) + n0; a, b, c, d = q[:-1, :-1].ravel(), q[1:, :-1].ravel(), q[1:, 1:].ravel(), q[:-1, 1:].ravel(); TT.append(np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)]))
def rameau(pts, n, L0, L1, cote0=1):
    C = catmull([(*X(*p), 0) for p in pts], 60)[:, :2]; tiges.append([[round(float(x), 4), round(float(y), 4), round(float(Zs(x, y)) + .010, 4)] for x, y in C[::3]]); c = cote0
    for i in range(n):
        k = int(4 + (54 * i) / n); d = C[min(k + 2, 59)] - C[k]; a = np.arctan2(d[1], d[0]); f = i / max(1, n - 1); L = L0 * (1 - f) + L1 * f; feuille(C[k][0], C[k][1], a + c * .62, L, L * .46); c = -c
    d = C[-1] - C[-3]; feuille(C[-1][0], C[-1][1], np.arctan2(d[1], d[0]), L1 * 1.05, L1 * .46)
rameau([(-2.74, 2.32), (-2.86, 2.66), (-3.0, 3.0), (-3.08, 3.4), (-3.02, 3.78)], 7, .27, .21, 1)
rameau([(-2.88, 3.98), (-2.62, 4.20), (-2.2, 4.43), (-1.7, 4.58), (-1.25, 4.64)], 7, .25, .19, -1)
rameau([(-.95, 4.66), (-.6, 4.62), (-.2, 4.55), (.2, 4.44)], 5, .17, .12, 1)
VI, TI, UI = np.concatenate(VV), np.concatenate(TT), np.concatenate(UU); NI = normales(VI, TI)
if NI[:, 2].mean() < 0: TI = TI[:, ::-1]; NI = -NI
MODELES['nacre'] = emballe(VI, NI, TI, dict(u=b64(np.round(UI * 65535).astype('<u2')), tiges=tiges)); print('nacre', len(VI))
# des repères utiles au jeu : le dessous de l'arche et le dessus de la racine, au-dessus de z = 0
def colonne(x, haut_):
    m = (np.abs(V[:, 0] - x) < .025) & (np.abs(V[:, 2]) < .05) & ((V[:, 1] > 3.6) if haut_ else (V[:, 1] < 1.1)); y = V[m][:, 1]; return round(float(y.min() if haut_ else y.max()), 3)
MODELES['arbre']['xs'] = [round(float(x), 2) for x in np.arange(-2.2, .95, .1)]
MODELES['arbre']['sous'] = [colonne(x, 1) for x in np.arange(-2.2, .95, .1)]; MODELES['arbre']['sur'] = [colonne(x, 0) for x in np.arange(-2.2, .95, .1)]
print(MODELES['arbre']['sous'], MODELES['arbre']['sur'])
MODELES['arbre']['axe'] = [[round(float(x), 3) for x in p] for p in AX[::5]]
MODELES['arbre']['rameaux'] = [[[round(float(x), 3) for x in b.C[-1]], [round(float(x), 3) for x in b.T[-1]]] for b in brins[-3:]]

# la mousse en coussins entre les racines
cous = []; r2 = np.random.default_rng(3)
class Boule: pass
bl = []
for i in range(84):
    a = r2.uniform(0, 6.28); d = r2.uniform(.42, 1.02); y0 = .10 + max(0, .62 - d) * .75; R = r2.uniform(.06, .135) * (1.25 - .4 * d); c = np.array([AX[0, 0] + np.cos(a) * d, y0, AX[0, 2] + np.sin(a) * d]) if i < 60 else np.array([r2.uniform(-1.9, .7), .11, r2.uniform(-.28, .34)]); bl.append(Brin([c, c + [.02, .012, .02]], [R, R * .9]))
hm = .017; Fm, om = champ(bl, (-4.1, 0.03, -1.3), (1.3, .75, 1.3), hm, .02); Vm, Tm = surface(Fm, om, hm); Nm = normales(Vm, Tm)
dm = map_coordinates(F, ((Vm - o) / h).T, order=1, mode='nearest')
b3 = lambda P, f, g: bruit(P[:, 0] * f + P[:, 1] * f * .7 + 50, P[:, 2] * f - P[:, 1] * f * .6 + 90, 64, g)
Vm = Vm + Nm * (.045 * (b3(Vm, 14, 1) - .5) + .035 * (b3(Vm, 33, 2) - .5))[:, None]
garde = ((dm > -.05) & (Vm[:, 1] > .06))[Tm].any(1); Tm = Tm[garde]; u, inv = np.unique(Tm, return_inverse=True); Vm = Vm[u]; Tm = inv.reshape(Tm.shape)
Vm, Tm = fs.simplify(Vm.astype('f4'), Tm.astype('i4'), target_count=14000, agg=4); Vm = Vm.astype(float); Nm = normales(Vm, Tm); occ = occlusion(Vm, Nm, np.minimum(F, 1), o, h, (.03, .08, .16, .3))
occ *= np.clip(.55 + (b3(Vm, 33, 2) - .3) * .9, .3, 1)
MODELES['mousse'] = emballe(Vm, Nm, Tm, dict(k=b64(np.round(np.stack([occ, occ * 0 + 1, occ * 0, occ * 0], 1) * 255).clip(0, 255).astype('u1')))); print('mousse', len(Vm), len(Tm), flush=True)

# ==================================================================  LA MAIN (droite, doigts vers +y, paume vers +z, pouce vers +x)
def grille(f, lo, hi, h, cible, douceur=0):
    lo = np.array(lo, float); n = np.ceil((np.array(hi) - lo) / h).astype(int) + 1; g = np.stack(np.meshgrid(*[np.arange(n[q]) * h + lo[q] for q in range(3)], indexing='ij'), -1)
    F = f(g[..., 0], g[..., 1], g[..., 2]); V, T = surface(F, lo, h); N = normales(V, T)
    if douceur: pass
    # projection sur l'iso (le maillage perd ses facettes), normale du champ
    G = np.gradient(F, h); 
    for _ in range(2):
        q = ((V - lo) / h).T; v = map_coordinates(F, q, order=1); n_ = np.stack([map_coordinates(a, q, order=1) for a in G], 1); l = np.maximum(np.linalg.norm(n_, axis=1), 1e-6); V = V - n_ * (v / l ** 2)[:, None] * .8
    n_ /= np.maximum(np.linalg.norm(n_, axis=1), 1e-9)[:, None]; oc = occlusion(V, n_, F, lo, h, (.02, .05, .1, .18))
    V2, T2 = fs.simplify(V.astype('f4'), T.astype('i4'), target_count=cible, agg=3); V2 = V2.astype(float); _, j = cKDTree(V).query(V2, k=3); N2 = n_[j].mean(1); N2 /= np.linalg.norm(N2, axis=1)[:, None]
    return V2, N2, T2, oc[j].mean(1)
def smin(a, b, k): h_ = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h_) + a * h_ - k * h_ * (1 - h_)
def smax(a, b, k): return -smin(-a, -b, k)
def cone(x, y, z, a, b, ra, rb, ez=1.):
    a, b = np.array(a, float), np.array(b, float); ab = b - a; px, py, pz = x - a[0], y - a[1], z - a[2]; t = np.clip((px * ab[0] + py * ab[1] + pz * ab[2]) / (ab @ ab), 0, 1)
    return np.sqrt((px - t * ab[0]) ** 2 + (py - t * ab[1]) ** 2 + ((pz - t * ab[2]) / ez) ** 2) - (ra * (1 - t) + rb * t)
def ajoute(nom, r): V, N, T, O = r; MODELES[nom] = emballe(V, N, T, dict(k=b64(np.round(np.stack([O, O * 0, O * 0, O * 0], 1) * 255).clip(0, 255).astype('u1')))); print(nom, len(V), len(T), flush=True)
# racines des doigts (index → auriculaire), en unités « main » (la main mesure ~1 du poignet au bout du majeur)
BASES = [(.150, .485, 0), (.050, .520, .006), (-.050, .500, .004), (-.142, .450, -.006)]
def paume(x, y, z):
    d = None
    for (bx, by, bz), r in zip(BASES, (.056, .058, .055, .050)):
        c = cone(x, y, z, (bx * .42, .10, 0), (bx, by - .05, bz), .062, r, .92); d = c if d is None else smin(d, c, .035)
    d = smin(d, cone(x, y, z, (.05, .10, .018), (.165, .27, .035), .072, .060), .05)          # le mont du pouce
    d = smin(d, cone(x, y, z, (0, -.02, 0), (0, .10, 0), .072, .085, .85), .05)              # le poignet
    d = smax(d, -(z - .072), .02) if False else d
    creux = np.sqrt((x + .01) ** 2 + (y - .33) ** 2 * .8 + (z - .165) ** 2) - .115; d = smax(d, -creux, .04)
    # les plaques : des rainures fines sur le dos, entre les métacarpiens, et un poignet
    for xa in (.095, 0., -.095):
        xl = xa * (.45 + (y - .10) * 1.25); r = np.sqrt((x - xl) ** 2 + (np.minimum(z, 0) + .062) ** 2 * .15); g = np.abs(x - xl) - .0035; g = np.maximum(g, z + .0); g = np.maximum(g, .16 - y); d = smax(d, -np.maximum(g, -(d + .012)), .004)
    g = np.abs(y - .135 - .25 * x * x) - .004; d = smax(d, -np.maximum(g, -(d + .012)), .004)
    d = np.maximum(d, -(y + .03)); 
    # les logements des articulations
    for (bx, by, bz) in BASES: d = smax(d, -(np.sqrt((x - bx) ** 2 + (y - by - .012) ** 2 + (z - bz) ** 2) - .050), .008)
    d = smax(d, -(np.sqrt((x - .215) ** 2 + (y - .335) ** 2 + (z - .045) ** 2) - .050), .008)
    return d
ajoute('paume', grille(paume, (-.24, -.06, -.12), (.26, .56, .14), .0062, 5600))
def phal(x, y, z):   # longueur 1 selon y (étirée ensuite), rayon ~0.30
    r = np.sqrt(x * x + (z * 1.06) ** 2); prof = np.interp(np.clip(y, 0, 1), [0, .08, .22, .5, .78, .92, 1], [.20, .27, .285, .245, .262, .25, .19]); d = r - prof; d = np.maximum(d, .10 - y); d = np.maximum(d, y - .93)
    d = smax(d, (np.abs(y - .5) - .40), .06)
    for yy in (.225, .80): d = smax(d, -np.maximum(np.abs(y - yy) - .012, -(d + .022)), .008)
    # la fente de la charnière, dessous
    d = smax(d, -np.maximum(np.maximum(np.abs(x) - .10, .78 - y), -.02 - z), .02)
    return d * .8
ajoute('phalange', grille(phal, (-.36, 0, -.36), (.36, 1.02, .36), .021, 1000))
def bout(x, y, z):
    prof = np.interp(np.clip(y, 0, 1), [0, .10, .22, .45, .7, .86, .95, 1.0], [.20, .27, .28, .255, .225, .165, .10, .0]); zz = z + np.clip(y - .4, 0, 1) ** 2 * .10; d = np.sqrt(x * x + (zz * 1.12) ** 2) - prof; d = np.maximum(d, .10 - y)
    d = smax(d, -np.maximum(np.abs(y - .235) - .012, -(d + .022)), .008)
    # l'ongle : une plaque sertie sur le dos (z < 0)
    ong = np.maximum(np.sqrt((x / .15) ** 2 + ((y - .70) / .20) ** 2) - 1, z) * .12; pl = np.maximum(d - .020, ong); sil = np.abs(ong + .004) - .009
    d = smax(d, -np.maximum(np.maximum(sil, z), -(d + .018)), .006); d = smin(d, smax(pl, -(d + .03), .01), .008)
    return d * .7
ajoute('bout', grille(bout, (-.36, 0, -.36), (.36, 1.02, .36), .019, 1700))
MODELES['paume']['bases'] = BASES + [(.215, .335, .045)]

js = "/* Généré par outils/modeler.py : les formes sculptées hors ligne (ne pas modifier à la main). */\nwindow.LU = window.LU || {};\nLU.modeles = " + json.dumps(MODELES, separators=(',', ':')) + ";\n"
open(SORTIE, 'w').write(js); print('écrit', len(js) // 1024, 'Ko')
