"""Forge : maillages par lots (numpy), une pièce = un morceau de bois, une pierre, un barreau.
Chaque sommet porte `loc` (position dans la pièce, fil du bois selon x, décalée au hasard : bois veiné dans la masse),
`teinte` (hasard 0..1 de la pièce) ; chaque face porte `arete` (1 sur les chanfreins : usure claire).
Tout passe enfin par `gauchir` : rien n'est droit dans ce manoir."""
import numpy as np

A = lambda *p: np.array(p, float)
def unit(v): v = np.asarray(v, float); return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)

def gauchir(P):
    """Déformation douce de toute la pièce (mètres) ; nulle au sol et autour du sablier."""
    P = np.asarray(P, float); un = P.ndim == 1; P = np.atleast_2d(P).copy()
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    h = np.clip(z / 5, 0, 1) ** 1.3 * np.clip((np.hypot(x, y) - 2.9) / 2, 0, 1)
    dx = .085 * np.sin(.42 * z + .31 * y + .6) + .05 * np.sin(.93 * z - .7 * x + 2)
    dy = .085 * np.sin(.38 * z - .36 * x + 2.1) + .05 * np.sin(.81 * z + .6 * y)
    dz = .075 * np.sin(.62 * x + .4 * z + 1) + .06 * np.sin(.71 * y - .35 * z + .4) + .022 * np.sin(1.9 * (x - y))
    P[:, 0] += dx * h; P[:, 1] += dy * h; P[:, 2] += dz * h
    return P[0] if un else P

def rect(l, h, ch=.012):
    """Section rectangulaire chanfreinée, centrée ; rend (points, arêtes)."""
    a, b = l / 2, h / 2; c = min(ch, a * .8, b * .8)
    p = A((-a + c, -b), (a - c, -b), (a, -b + c), (a, b - c), (a - c, b), (-a + c, b), (-a, b - c), (-a, -b + c))
    return p, np.array([0, 1, 0, 1, 0, 1, 0, 1])

def coupe(poly, n, d):
    """Garde la part du polygone convexe où p·n <= d."""
    out = []; m = len(poly); s = poly @ np.asarray(n, float) - d
    for i in range(m):
        j = (i + 1) % m
        if s[i] <= 0: out.append(poly[i])
        if (s[i] < 0 < s[j]) or (s[j] < 0 < s[i]): out.append(poly[i] + (poly[j] - poly[i]) * s[i] / (s[i] - s[j]))
    return np.array(out) if len(out) > 2 else None

def dedans(poly, u, z):
    u, z = np.asarray(u, float), np.asarray(z, float); r = np.zeros(u.shape, bool); j = len(poly) - 1
    for i in range(len(poly)):
        (a, b), (c, d) = poly[i], poly[j]
        if b != d: r ^= ((b > z) != (d > z)) & (u < (c - a) * (z - b) / (d - b) + a)
        j = i
    return r

class Repere:
    """Plan d'ouvrage : u vers la droite, z vers le haut, v vers l'extérieur (on regarde la face depuis l'intérieur)."""
    def __init__(s, o, ex, ey, n): s.o, s.ex, s.ey, s.n = (np.asarray(q, float) for q in (o, ex, ey, n))
    def __call__(s, u, z, v=0.):
        u, z, v = np.broadcast_arrays(np.asarray(u, float), z, v)
        return s.o + u[..., None] * s.ex + z[..., None] * s.ey + v[..., None] * s.n
    def penche(s, u, z, a):
        c, k = np.cos(a), np.sin(a); ex, ey = s.ex * c + s.ey * k, s.ey * c - s.ex * k
        return Repere(s(u, z), ex, ey, s.n)

class Forge:
    def __init__(s, lod=0, graine=7): s.lod, s.r, s.m = lod, np.random.default_rng(graine), {}
    def al(s, a=0., b=1.): return s.r.uniform(a, b)
    @staticmethod
    def alea(p): return np.random.default_rng(np.abs(np.round(np.asarray(p, float) * 100)).astype(int).tolist())   # hasard attaché à un lieu

    def ajoute(s, mat, V, Q=None, T=None, loc=None, arete=(None, None), teinte=None, lisse=True):
        V = np.asarray(V, float); n = len(V)
        d = s.m.setdefault(mat, dict(V=[], Q=[], T=[], loc=[], te=[], aq=[], at=[], n=0))
        Q = np.zeros((0, 4), int) if Q is None else np.asarray(Q, int).reshape(-1, 4)
        T = np.zeros((0, 3), int) if T is None else np.asarray(T, int).reshape(-1, 3)
        loc = V if loc is None else np.asarray(loc, float)
        te = s.al() if teinte is None else teinte
        d['V'].append(V); d['Q'].append(Q + d['n']); d['T'].append(T + d['n'])
        d['loc'].append(loc + s.r.uniform(-50, 50, 3))
        d['te'].append(np.broadcast_to(np.asarray(te, float), (n,)))
        d['aq'].append(np.zeros(len(Q)) if arete[0] is None else np.broadcast_to(arete[0], (len(Q),)).astype(float))
        d['at'].append(np.zeros(len(T)) if arete[1] is None else np.broadcast_to(arete[1], (len(T),)).astype(float))
        d['n'] += n

    # ---- balayage d'une section le long d'un chemin
    def _balaye(s, P, sec, ar, haut=(0, 0, 1), vrille=0., ech=None, ferme=False, bouts=True, ch=.01):
        P = np.asarray(P, float); m = len(P); k = len(sec)
        if ferme: D = np.roll(P, -1, 0) - np.roll(P, 1, 0)
        else: D = np.gradient(P, axis=0)
        L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
        t = unit(D); ec = np.ones(m) if ech is None else np.broadcast_to(ech, (m,)).astype(float)
        tw = vrille * L / max(L[-1], 1e-6) if np.isscalar(vrille) else np.asarray(vrille, float)
        sx = np.repeat(ec[:, None], 2, 1)
        if bouts and not ferme and ch:
            dim = np.ptp(sec, axis=0) / 2 + 1e-6; f = np.clip(1 - ch / dim, .2, 1); c = min(ch, L[-1] * .3)
            P = np.vstack([P[0], P[0] + t[0] * c, P[1:-1], P[-1] - t[-1] * c, P[-1]]); t = np.vstack([t[0], t, t[-1]])
            tw = np.r_[tw[0], tw, tw[-1]]; L = np.r_[0, c, L[1:-1], L[-1] - c, L[-1]]
            sx = np.vstack([sx[0] * f, sx, sx[-1] * f]); m += 2
        H = np.broadcast_to(np.asarray(haut, float), t.shape); S = unit(np.cross(t, H)); U = np.cross(S, t)
        c, q = np.cos(tw)[:, None], np.sin(tw)[:, None]; S, U = S * c + U * q, U * c - S * q
        X = sec[None, :, 0] * sx[:, :1]; Y = sec[None, :, 1] * sx[:, 1:]
        V = P[:, None] + S[:, None] * X[..., None] + U[:, None] * Y[..., None]
        loc = np.stack([np.broadcast_to(L[:, None], X.shape), X, Y], -1)
        i = np.arange(m if ferme else m - 1)[:, None]; j = np.arange(k)[None]; j2, i2 = (j + 1) % k, (i + 1) % m
        Q = np.stack([i * k + j, i * k + j2, i2 * k + j2, i2 * k + j], -1).reshape(-1, 4)
        aq = np.broadcast_to(np.asarray(ar, float)[None], (len(i), k)).copy()
        T = np.zeros((0, 3), int)
        V, loc = V.reshape(-1, 3), loc.reshape(-1, 3)
        if bouts and not ferme:
            if ch: aq[0] = aq[-1] = 1
            n = len(V); V = np.vstack([V, P[0], P[-1]]); loc = np.vstack([loc, (L[0], 0, 0), (L[-1], 0, 0)])
            e = (m - 1) * k; jj = np.arange(k); T = np.vstack([np.c_[np.full(k, n), (jj + 1) % k, jj], np.c_[np.full(k, n + 1), e + jj, e + (jj + 1) % k]])
        return V, Q, T, loc, aq.reshape(-1)
    def balaye(s, mat, P, sec, ar=None, teinte=None, **k):
        V, Q, T, loc, aq = s._balaye(P, sec, np.zeros(len(sec)) if ar is None else ar, **k)
        s.ajoute(mat, V, Q, T, loc, (aq, None), teinte)
    def poutre(s, mat, a, b, l, h, haut=(0, 0, 1), ch=.014, n=1, vrille=0., tremble=0., ech=None, teinte=None):
        a, b = np.asarray(a, float), np.asarray(b, float); t = np.linspace(0, 1, n + 1)[:, None]; P = a + (b - a) * t
        if tremble and n > 1:
            f, g = s.alea(a).uniform(0, 6.3, 2); q = np.sin(np.pi * t[:, 0]); d = unit(b - a); x = unit(np.cross(d, haut)); y = np.cross(x, d)
            P = P + x * (q * np.sin(4 * t[:, 0] + f) * tremble)[:, None] + y * (q * np.sin(5 * t[:, 0] + g) * tremble)[:, None]
        if s.lod: sec, ar = A((-l / 2, -h / 2), (l / 2, -h / 2), (l / 2, h / 2), (-l / 2, h / 2)), np.zeros(4)
        else: sec, ar = rect(l, h, ch)
        s.balaye(mat, P, sec, ar, teinte, haut=haut, vrille=vrille, ch=0 if s.lod else ch, ech=ech)

    # ---- tournage
    def _tourne(s, prof, seg):
        prof = np.asarray(prof, float); m = len(prof); a = np.arange(seg) * 2 * np.pi / seg
        V = np.stack([prof[:, :1] * np.cos(a), prof[:, :1] * np.sin(a), np.broadcast_to(prof[:, 1:], (m, seg))], -1)
        i = np.arange(m - 1)[:, None]; j = np.arange(seg)[None]; j2 = (j + 1) % seg
        Q = np.stack([i * seg + j, i * seg + j2, (i + 1) * seg + j2, (i + 1) * seg + j], -1).reshape(-1, 4)
        V = V.reshape(-1, 3); return V, Q, V[:, [2, 0, 1]]
    def tourne(s, mat, c, prof, seg=16, axe=None, teinte=None):
        V, Q, loc = s._tourne(prof, max(5, seg // 3) if s.lod else seg)
        if axe is not None:
            z = unit(axe); x = unit(np.cross((0, 1, 0) if abs(z[1]) < .9 else (1, 0, 0), z)); V = V @ np.stack([x, np.cross(z, x), z])
        s.ajoute(mat, V + np.asarray(c, float), Q, None, loc, teinte=teinte)
    def semis(s, mat, V, Q, loc, pos, rot=None, ech=None):
        """Recopie un modèle (barreau…) en n lieux, chacun avec son bois et un rien de travers."""
        pos = np.asarray(pos, float).reshape(-1, 3); n, m = len(pos), len(V)
        if not n: return
        W = np.broadcast_to(V, (n, m, 3)).copy()
        if ech is not None: W = W * np.asarray(ech)[:, None, :]
        a = s.r.uniform(0, 6.3, n); c, q = np.cos(a)[:, None], np.sin(a)[:, None]
        if rot is None: W[..., 0], W[..., 1] = W[..., 0] * c - W[..., 1] * q, W[..., 0] * q + W[..., 1] * c
        W += pos[:, None]; t = s.r.normal(0, .010, (n, 2)); W[..., :2] += t[:, None] * (V[:, 2:] / (np.ptp(V[:, 2]) + 1e-9))[None]
        L = loc[None] + s.r.uniform(-50, 50, (n, 1, 3))
        d = (np.arange(n) * m)[:, None, None]; QQ = (Q[None] + d).reshape(-1, 4)
        s.ajoute(mat, W.reshape(-1, 3), QQ, None, L.reshape(-1, 3), teinte=np.repeat(s.r.uniform(0, 1, n), m))

    # ---- dalles, pierres
    def dalle(s, mat, R, poly, v0, v1, ch=.012, teinte=None, fil=0, creux=0.):
        """Prisme convexe dans le plan de R, de v0 (face vue) à v1 (dos)."""
        p = np.asarray(poly, float); k = len(p); c = p.mean(0); sg = np.sign(v1 - v0)
        ar = np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1])
        if ar < 0: p = p[::-1]
        d = p - c; r = np.linalg.norm(d, axis=1, keepdims=True); pin = c + d * np.clip(1 - 1.3 * ch / (r + 1e-9), .1, 1)
        uv = np.vstack([p, p, pin, c[None]]) if not s.lod else np.vstack([p, p, p, c[None]])
        v = np.r_[np.full(k, v1), np.full(k, v0 + sg * ch), np.full(k, v0), v0 + sg * creux]
        V = R(uv[:, 0], uv[:, 1], v); j = np.arange(k); j2 = (j + 1) % k
        Q = np.vstack([np.c_[j, j2, k + j2, k + j], np.c_[k + j, k + j2, 2 * k + j2, 2 * k + j]])
        T = np.c_[2 * k + j, 2 * k + j2, np.full(k, 3 * k)]
        if sg < 0: Q, T = Q[:, ::-1], T[:, ::-1]
        if s.lod:
            Q = np.c_[j, j2, k + j2, k + j]; T = np.array([(k, k + i, k + i + 1) for i in range(1, k - 1)]); V = V[:2 * k]
            if sg < 0: Q, T = Q[:, ::-1], T[:, ::-1]
            return s.ajoute(mat, V, Q, T)
        loc = np.c_[uv[:, fil], uv[:, 1 - fil], v]
        s.ajoute(mat, V, Q, T, loc, (np.r_[np.zeros(k), np.ones(k)], None), teinte)
    def pierre(s, mat, R, u0, u1, z0, z1, v=0., relief=.035, teinte=None):
        """Pierre de taille bombée, irrégulière."""
        if s.lod: return
        g = .009; u0 += g * s.al(.4, 1.6); u1 -= g * s.al(.4, 1.6); z0 += g * s.al(.4, 1.6); z1 -= g * s.al(.4, 1.6)
        if u1 - u0 < .04 or z1 - z0 < .04: return
        nx = 2 + int(np.clip((u1 - u0) / .11, 1, 5)); nz = 2 + int(np.clip((z1 - z0) / .11, 1, 4)); e = .016
        ax = np.r_[0, np.linspace(e, u1 - u0 - e, nx), u1 - u0]; az = np.r_[0, np.linspace(e, z1 - z0 - e, nz), z1 - z0]
        U, Z = np.meshgrid(ax, az, indexing='ij'); W = np.zeros_like(U); q = s.al(.4, 1) * relief
        bx = np.clip(np.minimum(U, U[-1, -1] - U) / .05, 0, 1); bz = np.clip(np.minimum(Z, Z[-1, -1] - Z) / .05, 0, 1)
        W = -(.25 + .75 * np.sqrt(np.clip(bx * bz, 0, 1))) * relief * 1.1 - q * .5
        W += s.r.normal(0, .0042, W.shape); W += (U / U[-1, -1] - .5) * s.al(-.014, .014) + (Z / Z[-1, -1] - .5) * s.al(-.014, .014)
        bord = np.zeros(U.shape, bool); bord[[0, -1]] = True; bord[:, [0, -1]] = True
        W[bord] = .05; co = s.al(.0, .012)
        U = U + np.where(bord, 0, s.r.normal(0, .004, U.shape)); uu = u0 + U + (Z - Z.mean()) * s.al(-.02, .02); zz = z0 + Z + (U - U.mean()) * s.al(-.02, .02)
        V = R(uu, zz, v + W).reshape(-1, 3); a, b = U.shape; i, j = np.meshgrid(np.arange(a - 1), np.arange(b - 1), indexing='ij')
        Q = np.stack([i * b + j, (i + 1) * b + j, (i + 1) * b + j + 1, i * b + j + 1], -1).reshape(-1, 4)
        ar = ((i == 0) | (j == 0) | (i == a - 2) | (j == b - 2)).reshape(-1)
        s.ajoute(mat, V, Q, None, np.stack([U, Z, W], -1).reshape(-1, 3), (ar * .6, None), teinte)
    def plan(s, mat, R, contour, trous=(), v=0.):
        from mathutils.geometry import tessellate_polygon
        from mathutils import Vector
        P = [np.asarray(contour, float)] + [np.asarray(t, float) for t in trous]
        T = tessellate_polygon([[Vector((x, y, 0)) for x, y in q] for q in P]); uv = np.vstack(P)
        s.ajoute(mat, R(uv[:, 0], uv[:, 1], v), None, np.array(T), np.c_[uv, np.full(len(uv), v)])
    def bande(s, mat, R, contour, v0, v1, ferme=False, teinte=None):
        """Tableau d'une ouverture : le contour tiré de v0 à v1."""
        c = np.asarray(contour, float); k = len(c); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]
        V = np.vstack([R(c[:, 0], c[:, 1], v0), R(c[:, 0], c[:, 1], v1)]); j = np.arange(k if ferme else k - 1); j2 = (j + 1) % k
        s.ajoute(mat, V, np.c_[j, j2, k + j2, k + j], None, np.vstack([np.c_[L, np.zeros(k), np.full(k, v0)], np.c_[L, np.zeros(k), np.full(k, v1)]]), teinte=teinte)

    def boule(s, mat, c, r, seg=12, aplati=1.):
        a = np.linspace(-np.pi / 2, np.pi / 2, seg // 2 + 2); s.tourne(mat, c, np.c_[np.maximum(r * np.cos(a), 1e-4), r * aplati * np.sin(a)], seg)
    def tube(s, mat, P, r, seg=8, haut=(0, 0, 1), ferme=False, ech=None):
        a = np.arange(seg) * 2 * np.pi / seg; s.balaye(mat, P, np.c_[r * np.cos(a), r * np.sin(a)], haut=haut, ferme=ferme, ch=0, ech=ech)

    # ---- vers Blender
    def objets(s, matieres, deforme=True, prefixe='hall'):
        import bpy
        out = []
        for nom, d in s.m.items():
            V = np.vstack(d['V']); Q = np.vstack(d['Q']); T = np.vstack(d['T'])
            if deforme: V = gauchir(V)
            me = bpy.data.meshes.new(f'{prefixe}-{nom}'); nq, nt = len(Q), len(T)
            me.vertices.add(len(V)); me.vertices.foreach_set('co', V.astype('f4').ravel())
            me.loops.add(4 * nq + 3 * nt); me.loops.foreach_set('vertex_index', np.r_[Q.ravel(), T.ravel()].astype('i4'))
            me.polygons.add(nq + nt); me.polygons.foreach_set('loop_start', np.r_[np.arange(nq) * 4, 4 * nq + np.arange(nt) * 3].astype('i4'))
            me.update(calc_edges=True); me.polygons.foreach_set('use_smooth', np.ones(nq + nt, bool))
            a = me.attributes.new('loc', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', np.vstack(d['loc']).astype('f4').ravel())
            a = me.attributes.new('teinte', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.concatenate(d['te']).astype('f4'))
            a = me.attributes.new('arete', 'FLOAT', 'FACE'); a.data.foreach_set('value', np.r_[np.concatenate(d['aq']), np.concatenate(d['at'])].astype('f4'))
            me.validate(clean_customdata=False); me.set_sharp_from_angle(angle=.62)
            o = bpy.data.objects.new(f'{prefixe}-{nom}', me); bpy.context.scene.collection.objects.link(o)
            if matieres: me.materials.append(matieres[nom])
            o['mat'] = nom; out.append(o)
        return out
    def compte(s): return {k: sum(2 * len(q) for q in d['Q']) + sum(len(t) for t in d['T']) for k, d in s.m.items()}
