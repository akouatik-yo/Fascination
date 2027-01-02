# formes paramétriques, en repère three (x devant, y haut, z vers le joueur), en mètres
import math, random
import numpy as np
TAU = math.tau

def M(v, f, uv=None): return [np.asarray(v, float), f, uv]

def tourner(a, b, c):
    ca, sa, cb, sb, cc, sc = math.cos(a), math.sin(a), math.cos(b), math.sin(b), math.cos(c), math.sin(c)
    X = np.array([[1, 0, 0], [0, ca, -sa], [0, sa, ca]]); Y = np.array([[cb, 0, sb], [0, 1, 0], [-sb, 0, cb]]); Z = np.array([[cc, -sc, 0], [sc, cc, 0], [0, 0, 1]])
    return X @ Y @ Z

def T(m, pos=(0, 0, 0), rot=(0, 0, 0), ech=(1, 1, 1)):
    e = np.array([ech] * 3 if np.isscalar(ech) else ech, float)
    return [(m[0] * e) @ tourner(*rot).T + np.array(pos), m[1], m[2]]

def grille(P, nu, nv, ferme_u=True, uv=None):
    F = []
    for j in range(nv - 1):
        for i in range(nu - (0 if ferme_u else 1)):
            a, b = j * nu + i, j * nu + (i + 1) % nu
            F.append((a, b, b + nu, a + nu))
    return M(P, F, uv)

def tour(profil, seg, mod=None, v_uv=None):
    """profil [(rayon, y)] de bas en haut ; uv = (angle, hauteur) avec couture"""
    n = len(profil); P = []; U = []
    y0, y1 = (v_uv or (min(p[1] for p in profil), max(p[1] for p in profil)))
    for r, y in profil:
        for i in range(seg + 1):
            a = i / seg * TAU
            k = mod(a, y) if mod else 1
            P.append((math.cos(a) * r * k, y, -math.sin(a) * r * k))
            U.append((i / seg, (y - y0) / max(1e-6, y1 - y0)))
    F = []
    for j in range(n - 1):
        for i in range(seg):
            a = j * (seg + 1) + i
            F.append((a, a + 1, a + seg + 2, a + seg + 1))
    return M(P, F, U)

def lisser(pts, k=4):
    """profil adouci (Catmull-Rom)"""
    p = [np.array(q, float) for q in pts]; p = [2 * p[0] - p[1]] + p + [2 * p[-1] - p[-2]]; out = []
    for i in range(1, len(p) - 2):
        for j in range(k):
            t = j / k; a, b, c, d = p[i - 1], p[i], p[i + 1], p[i + 2]
            out.append(tuple(.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t ** 3)))
    out.append(tuple(p[-2])); return out

def sphere(r, nu=32, nv=24, t0=0.0, t1=math.pi):
    P = []
    for j in range(nv + 1):
        t = t1 - (t1 - t0) * j / nv
        for i in range(nu):
            a = i / nu * TAU
            P.append((r * math.sin(t) * math.cos(a), r * math.cos(t), -r * math.sin(t) * math.sin(a)))
    return grille(P, nu, nv + 1)

def boite(w, h, d, e=.25, nu=32, nv=20):
    m = sphere(1, nu, nv)
    P = np.sign(m[0]) * np.abs(m[0]) ** e * np.array([w / 2, h / 2, d / 2])
    return [P, m[1], None]

def courbe(pts, n):
    p = [np.array(q, float) for q in pts]; p = [2 * p[0] - p[1]] + p + [2 * p[-1] - p[-2]]; seg = len(p) - 3; out = []
    for i in range(n + 1):
        u = i / n * seg; k = min(int(u), seg - 1); t = u - k
        a, b, c, d = p[k], p[k + 1], p[k + 2], p[k + 3]
        out.append(.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t ** 3))
    return out

def tube(pts, r, n=32, k=10, plat=1.0, bouts=True, cote=(0, 0, 1)):
    C = courbe(pts, n); P = []
    for i in range(n + 1):
        t = C[min(i + 1, n)] - C[max(i - 1, 0)]; t /= np.linalg.norm(t) + 1e-12
        a = np.array(cote, float) - t * np.dot(cote, t)
        if np.linalg.norm(a) < 1e-4: a = np.array((1.0, 0, 0)) - t * t[0]
        a /= np.linalg.norm(a); b = np.cross(t, a)
        ray = r(i / n) if callable(r) else r
        for j in range(k):
            q = j / k * TAU
            P.append(C[i] + ray * (a * math.cos(q) * plat + b * math.sin(q)))
    m = grille(P, k, n + 1)
    if bouts:
        m[1] += [tuple(range(k))[::-1], tuple(range(n * k, n * k + k))]
    return m

def tore(R, r, nu=48, nv=8, arc=TAU):
    plein = arc >= TAU - 1e-6; P = []; n = nu if plein else nu + 1
    for j in range(nv):
        b = j / nv * TAU
        for i in range(n):
            a = i / nu * arc
            P.append(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b)))
    F = []
    for j in range(nv):
        for i in range(n if plein else n - 1):
            a, b = j * n + i, j * n + (i + 1) % n; c, d = ((j + 1) % nv) * n + (i + 1) % n, ((j + 1) % nv) * n + i
            F.append((a, b, c, d))
    return M(P, F)

def couche(R, r, y, nu=48, nv=8, pos=(0, 0)):
    return T(tore(R, r, nu, nv), (pos[0], y, pos[1]), (math.pi / 2, 0, 0))

def cone(r0, r1, h, k=12):
    return tour([(0, 0), (r0, 0), (r1, h), (0, h)], k)

def extrude(forme, prof, biseau=.0, anneaux=1):
    if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(forme, list(forme[1:]) + [forme[0]])) < 0: forme = list(forme)[::-1]
    n = len(forme); c = np.mean(forme, axis=0); P = []
    couches = [(-prof / 2 - biseau, .93), (-prof / 2, 1.0), (prof / 2, 1.0), (prof / 2 + biseau, .93)] if biseau else [(-prof / 2, 1.0), (prof / 2, 1.0)]
    for z, k in couches:
        for q in forme:
            p = c + (np.array(q) - c) * k
            P.append((p[0], p[1], z))
    m = grille(P, n, len(couches))
    m[1] += [tuple(range(n))[::-1], tuple(range((len(couches) - 1) * n, len(couches) * n))]
    return m

def joindre(*ms):
    P = []; F = []; d = 0
    for m in ms:
        P.append(m[0]); F += [tuple(i + d for i in f) for f in m[1]]; d += len(m[0])
    return [np.concatenate(P), F, None]
