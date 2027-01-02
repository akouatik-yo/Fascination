# Les cartes des escargots, calculées une fois : peau (tubercules, sillons, frange), coquilles (stries, bandes, usure).
# python3 atelier.py <dossier de sortie> [peau|coquilles|tout]    — numpy, scipy, Pillow ; aucune image d'autrui.
# Repères : peau u = queue → tête, v = tour du corps (0 milieu de la sole, .5 dos). Coquille : haut = dernier tour, bas = spire.
import sys, numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates, zoom
from scipy.spatial import cKDTree
from PIL import Image
OUT = sys.argv[1]; QUOI = sys.argv[2] if len(sys.argv) > 2 else 'tout'
rng = np.random.default_rng(7)
S = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, t: a + (b - a) * t

def bruit(h, w, fy, fx, g, octs=4, gain=.5, boucle=False):
    """bruit fractal ; fy, fx : mailles dans la hauteur et la largeur"""
    o = np.zeros((h, w), np.float32); k = 1; s = 0
    for i in range(octs):
        ny, nx = max(2, int(fy * 2**i)), max(2, int(fx * 2**i))
        a = g.standard_normal((ny + 3, nx + 3)).astype(np.float32)
        if boucle: a[:, -3:] = a[:, :3]
        y = np.linspace(0, ny, h, endpoint=False) + 1; x = np.linspace(0, nx, w, endpoint=False) + 1
        o += k * map_coordinates(a, np.meshgrid(y, x, indexing='ij'), order=3, mode='nearest'); s += k * k; k *= gain
    return o / np.sqrt(s) / .75

def normale(h, px, force=1):
    gy, gx = np.gradient(h); n = np.stack([-gx * px * force, -gy * px * force, np.ones_like(h)], -1)
    return n / np.linalg.norm(n, axis=-1, keepdims=True)

def sauver(nom, a, q=92):
    a = np.clip(a * 255 + .5, 0, 255).astype(np.uint8); Image.fromarray(a).save(f'{OUT}/{nom}.webp', quality=q, method=6); print(nom, a.shape)

def cellules(X, Y, pts, graine):
    t = cKDTree(pts); d, i = t.query(np.stack([X.ravel(), Y.ravel()], 1), k=3, workers=3)
    return [d[:, k].reshape(X.shape) for k in range(3)], i[:, 0].reshape(X.shape)

def semis(w, h, g, j=.36):
    xs = []
    for r in range(int(h / .866) + 3):
        for c in range(int(w) + 3): xs.append((c - 1 + (r % 2) * .5 + g.normal(0, j * .6), (r - 1) * .866 + g.normal(0, j * .55)))
    return np.array(xs)

def peau():
    W, H = 2048, 1024; u = (np.arange(W) + .5) / W; v = (np.arange(H) + .5) / H
    vv = np.abs(v - .5) * 2            # 0 dos, 1 milieu de la sole
    flanc = 1 - vv                     # 0 sole … .14 bord du pied … 1 dos
    U, F = np.meshgrid(u, flanc); V = np.meshgrid(u, v)[1]
    mm = 100 * U                       # millimètres le long du corps
    g = np.random.default_rng(3)
    w1, w2 = bruit(H, W, 10, 20, g, 3), bruit(H, W, 10, 20, g, 3)
    # — grands pavés : allongés vers l'avant sur le cou, polygones sur les flancs —
    ay = np.interp(flanc, [0, .14, .3, .6, .85, 1], [1.7, 1.75, 1.6, 1.25, 1.0, .82])   # hauteur des pavés (mm)
    dv = 1 / H * 54; Yc = np.cumsum(dv / ay); Yc -= Yc[0]
    Y = np.repeat(Yc[:, None], W, 1); ax = np.interp(u, [0, .3, .62, .8, 1], [1.45, 1.75, 1.85, 1.9, 1.35]); Xc = np.cumsum(100 / W / ax); X = np.repeat(Xc[None], H, 0)
    # rangées obliques (elles descendent vers l'arrière)
    X = X + w1 * .13 + (F - .5) * 1.6 * np.sign(V - .5); Y = Y + w2 * .13
    pts = semis(Xc[-1] + 4, Yc[-1] + 4, g, .27); pts[:, 0] -= 2; pts[:, 1] -= 2
    (d1, d2, d3), id1 = cellules(X, Y, pts, 1)
    al = g.random(len(pts)).astype(np.float32); al2 = g.random(len(pts)).astype(np.float32)
    bord = d2 - d1
    dome = S(-.08, .62, bord)
    bombe = np.clip(1 - (d1 / .78) ** 2, 0, 1)
    grand = dome * (.35 + .65 * bombe ** .7) * (.72 + .28 * al[id1])
    # — petits grains, dans les sillons et sur un pavé sur quatre —
    pts2 = semis(Xc[-1] * 2.3 + 6, Yc[-1] * 2.3 + 6, g); pts2 -= 2
    (e1, e2, _), id2 = cellules(X * 2.3 + w2 * .1, Y * 2.3, pts2, 2)
    petit = S(0, .4, e2 - e1) * (.55 + .45 * np.clip(1 - (e1 / .8) ** 2, 0, 1))
    k = S(.86, .93, al2[id1]) * .6
    h = grand * (1 - k) + k * (petit * .78 * dome ** .5) + (1 - dome) * petit * .16
    # — sillons plus profonds, en réseau large —
    pts3 = semis(Xc[-1] / 3.1 + 5, Yc[-1] / 2.6 + 5, g, .5); pts3 -= 2
    (f1, f2, _), _ = cellules(X / 3.1 + w1 * .22, Y / 2.6 + w2 * .22 - X * .04, pts3, 3)
    sil = 1 - S(0, .17, f2 - f1); h -= .20 * sil * S(.16, .3, F) * (1 - S(.85, 1, U) * .6)
    # — ligne du dos : deux rangées de perles allongées et un sillon —
    dos = np.abs(V - .5) * 54; h -= .25 * np.exp(-(dos / .28) ** 2) * S(.5, .62, U)
    # — frange du pied : plis verticaux serrés, puis bord lisse —
    fr = S(.265, .17, F); pl = bruit(H, W, 3, 330, g, 2, .6) * .5 + bruit(H, W, 5, 130, g, 2) * .5
    h = mix(h, .46 + pl * .17 + petit * .1, fr * .86)
    h -= .5 * np.exp(-((F - .262) / .012) ** 2) * (.6 + .3 * w1)          # le sillon qui sépare la frange
    lisse = S(.155, .128, F); h = mix(h, .4 + bruit(H, W, 4, 90, g, 3) * .05, lisse)
    h = gaussian_filter(h, 2.6) + bruit(H, W, 160, 320, g, 2) * .006
    hh = np.clip(h * .8 + .08, 0, 1)
    px = W / 100                       # pixels par mm
    n = normale(gaussian_filter(h, .6) * .62, px)
    sauver('peau-n', np.dstack([n[..., 0] * .5 + .5, n[..., 1] * .5 + .5, hh]), 93)
    # pigment : par pavé, marbrures lentes, organes sombres en profondeur, points
    cell = np.clip(al[id1] * .6 + al2[id1] * .4, 0, 1) * dome + (1 - dome) * .3
    marb = np.clip(.5 + .22 * bruit(H, W, 5, 10, g, 5, .6), 0, 1)
    org = np.clip(.5 + .3 * bruit(H, W, 9, 14, g, 4, .55), 0, 1)
    sauver('peau-p', np.dstack([gaussian_filter(cell, 1.2), marb, org]), 90)

def bave():
    """le ruban d'argent : 1024 points pour 130 mm (raccord dans la longueur), v = largeur"""
    W, H = 1024, 256; g = np.random.default_rng(31); x = np.arange(W) / W * 130; y = (np.arange(H) + .5) / H * 26; X, Y = np.meshgrid(x, y)
    def cel(ech, j=.4):
        n = int(round(130 / ech)); e = 130 / n; p = semis(n, 26 / e + 3, g, j); p = p[(p[:, 0] >= 0) & (p[:, 0] < n)]; q = np.concatenate([p, p + [n, 0], p - [n, 0]]); t = cKDTree(q); d, i = t.query(np.stack([X.ravel() / e, Y.ravel() / e + 1], 1), k=2); return d[:, 0].reshape(H, W), d[:, 1].reshape(H, W), (i[:, 0] % len(p)).reshape(H, W), len(p)
    v = np.abs(Y / 26 * 2 - 1); on = bruit(H, W, 2, 9, g, 4, .6, True) * .10
    bord = np.exp(-((v - .80 + on) / .055) ** 2) + .45 * np.exp(-((v - .68 + on * .7) / .03) ** 2)
    fil = bruit(H, W, 60, 5, g, 3, .6, True); pouls = np.sin(X / 130 * 2 * np.pi * 15 + bruit(H, W, 3, 8, g, 2, .5, True) * 1.3 + v * v * 2)
    nappe = bruit(H, W, 6, 26, g, 4, .5, True)
    b = np.zeros((H, W), np.float32)
    for e, seuil in ((2.6, .84), (1.4, .78), (.8, .74)):
        d1, d2, i, n = cel(e); al = g.random(n)[i]; ray = .18 + .26 * (al - seuil) / (1 - seuil); o = (al > seuil) & (bruit(H, W, 3, 12, g, 3, .6, True) > -.1); q = d1 / np.maximum(ray, .05); b = np.maximum(b, np.where(o, np.clip(1 - q ** 6, 0, 1) * (.45 + .55 * np.clip(q, 0, 1) ** 2), 0))
    d1, d2, i, n = cel(3.1); e1, e2, _, _ = cel(1.15); cr = np.minimum(S(0, .16, d2 - d1), .45 + .55 * S(0, .2, e2 - e1)); pl = g.random(n)[i]
    h = bord * 1.0 + fil * .010 + pouls * .055 * (1 - v) + nappe * .15 + b * .9
    nn = normale(gaussian_filter(h, 1.3, mode=('nearest', 'wrap')) * .5, W / 130)
    ma = np.clip(.92 - v + on * 1.6 + nappe * .02, -.5, .5) + .5
    sauver('bave-n', np.dstack([nn[..., 0] * .5 + .5, nn[..., 1] * .5 + .5, np.clip(h * .5 + .25, 0, 1)]), 92)
    sauver('bave-p', np.dstack([ma, cr * .75 + pl * .25, np.clip(.5 + .28 * nappe + .12 * fil, 0, 1)]), 90)

# ———————————————————————————————————————— coquilles
TOURS = 5.1
def reperes(W=2048, H=1024):
    """θ (tours avant l'ouverture, ≤ 0) et phi (v : 0 base … 1 vers l'apex) des deux bandes"""
    x = (np.arange(W) + .5) / W; v = 1 - (np.arange(H) + .5) / H
    t1 = -1.5 * (1 - x); t2 = -TOURS + (TOURS - 1.15) * x
    return np.meshgrid(t1, v)[0], np.meshgrid(t2, v)[0], np.meshgrid(x, v)[1]

def stries(T, V, g):
    """lignes de croissance : mêmes stries quelle que soit la bande (fonction de θ), un peu ondulées"""
    k = np.exp(.62 * T)               # la taille du tour : les stries s'espacent en grandissant
    s = (1 - k) * 40                  # « millimètres » de croissance
    n = 60000; t = np.linspace(0, 42, n); a = np.zeros(n, np.float32); b = a.copy()
    for f, am in [(.35, .5), (.9, .6), (2.2, .8), (5, .8), (11, .55)]:
        m = int(42 * f) + 4; q = np.interp(t * f, np.arange(m), g.standard_normal(m)); a += am * q.astype(np.float32)
    for f, am in [(2.0, .6), (4.5, .8), (9, .6)]:
        m = int(42 * f) + 4; q = g.standard_normal(m); i = t * f; fr = i - np.floor(i); q = q[np.floor(i).astype(int)] * (1 - fr) ** 1.5; b += am * np.abs(q).astype(np.float32)
    H, W = T.shape; on = bruit(H, W, 3, 9, g, 2) * .07 + bruit(H, W, 26, 12, g, 2) * .022
    ss = np.clip(s + on, 0, 41.9)
    return np.interp(ss, t, a), np.interp(ss, t, b), ss

def coquilles():
    W, H = 2048, 1024; T1, T2, V = reperes(); g = np.random.default_rng(11)
    bandes = []
    for T, gr in ((T1, 21), (T2, 22)):
        g = np.random.default_rng(99); a, b, ss = stries(T, V, g); g = np.random.default_rng(gr)
        k = np.exp(.62 * T)
        rides = b * .5 + np.maximum(a, 0) * .25
        fines = bruit(H, W, 200, 30, g, 2) * .10 * S(.1, .4, V)           # fines lignes en spirale
        mart = bruit(H, W, 26, 40, g, 3) * .18                            # petits méplats
        h = rides + fines + mart
        # usure : le périostracum s'écaille le long des stries, surtout près de l'apex
        vieux = S(-.9, -3.6, T)
        u1 = bruit(H, W, 7, 60, g, 5, .62) * .75 + a * .6 + bruit(H, W, 40, 220, g, 2) * .3
        usure = S(1.75 - vieux * 1.5, 2.6 - vieux * 1.3, u1) * .8
        # éclats et rayures
        ec = bruit(H, W, 40, 70, g, 4, .6); eclat = S(2.9, 3.15, ec)
        ray = np.zeros((H, W), np.float32)
        for _ in range(26):
            x, y, d, L = g.random() * W, g.random() * H, g.normal(0, .9), 40 + g.random() * 190; t = np.linspace(0, 1, 400)
            xs = np.clip(x + np.cos(d) * L * t, 0, W - 1).astype(int); ys = np.clip(y + np.sin(d) * L * t + np.sin(t * 5) * 4, 0, H - 1).astype(int); ray[ys, xs] = .4 + g.random() * .6
        ray = gaussian_filter(ray, .7) * 1.6
        h = h - usure * .25 - eclat * .9 - ray * .8
        bandes.append(dict(T=T, V=V, a=a, b=b, ss=ss, usure=np.clip(usure + eclat + ray * .5, 0, 1), h=h, k=k, g=g, vieux=vieux))
    N = []
    for d in bandes:
        n = normale(gaussian_filter(d['h'], .8), 1.0, .42); N.append(np.dstack([n[..., 0] * .5 + .5, n[..., 1] * .5 + .5, d['usure']]))
    def raccord(L):
        # la spire se fond dans le début du dernier tour (θ de −1,5 à −1,2)
        t2 = T2[0]; x1 = (1 + t2 / 1.5) * W - .5; m = S(-1.46, -1.2, t2)[None, :, None]; i = np.clip(x1, 0, W - 2); i0 = i.astype(int); f = (i - i0)[None, :, None]
        return [L[0], L[1] * (1 - m) + (L[0][:, i0] * (1 - f) + L[0][:, i0 + 1] * f) * m]
    N = raccord(N); sauver('coquille-n', np.vstack(N), 92)
    for nom, f in ROBES.items():
        sauver('coquille-' + nom, np.vstack(raccord([np.clip(f(d, np.random.default_rng(5 + i)), 0, 1) for i, d in enumerate(bandes)])), 90)

C = lambda s: np.array([int(s[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)
def teinte(t, *arrets):
    xs = [a[0] for a in arrets]; cs = np.stack([C(a[1]) for a in arrets]); return np.stack([np.interp(t, xs, cs[:, i]) for i in range(3)], -1).astype(np.float32)
def sur(c, d, m): return c * (1 - m[..., None]) + (C(d) if isinstance(d, str) else d) * m[..., None]
def bande(V, c, l, flou=.012, on=0): return S(l + flou, l - flou, np.abs(V - c + on))

def bourgogne(d, g):
    V, T, a = d['V'], d['T'], d['a']; H, W = V.shape
    t = .46 + .15 * a + .07 * bruit(H, W, 5, 7, g, 3) + .11 * bruit(H, W, 9, 500, g, 2) + .05 * np.clip(d['b'], 0, 2)
    for c, l, f in [(.80, .05, .16), (.60, .07, .2), (.36, .06, .12)]: t += f * bande(V, c, l, .05)
    t -= .10 * S(.25, .05, V)
    c = teinte(np.clip(t, 0, 1), (0, '#dcc08e'), (.25, '#c89a5c'), (.5, '#a9733c'), (.72, '#824f28'), (1, '#552e17'))
    c = sur(c, '#d8cdbb', np.clip(d['usure'] * .8 + d['vieux'] * .30, 0, 1))
    return sur(c, '#8a8378', S(-4.0, -4.9, T) * .5)

def petitgris(d, g):
    V, T, a = d['V'], d['T'], d['a']; H, W = V.shape
    fl = bruit(H, W, 42, 60, g, 4, .62) * .75 + bruit(H, W, 110, 90, g, 2) * .45 + a * .30
    som = np.zeros_like(V)
    for c, l in [(.86, .05), (.69, .075), (.50, .07), (.33, .06), (.17, .06)]: som = np.maximum(som, bande(V, c, l, .05))
    m = S(-.25, .25, fl + 1.35 - 1.55 * som - .25 * d['vieux'])           # 1 : flamme ocre
    brun = teinte(np.clip(.5 + .2 * a + .1 * bruit(H, W, 12, 20, g, 3), 0, 1), (0, '#4a2c20'), (.5, '#2b1913'), (1, '#170f0e'))
    ocre = teinte(np.clip(.5 + .22 * a + .2 * bruit(H, W, 20, 40, g, 3), 0, 1), (0, '#d2b066'), (.5, '#a97c33'), (1, '#7a4f20'))
    c = brun * (1 - m[..., None]) + ocre * m[..., None]
    c = sur(c, '#6d4a34', d['vieux'] * .35)
    return sur(c, '#c9bda6', d['usure'] * .7)

def bois(fond, lev, bandes_):
    def f(d, g):
        V, T, a = d['V'], d['T'], d['a']; H, W = V.shape
        c = teinte(np.clip(.5 + .13 * a + .08 * bruit(H, W, 8, 12, g, 4), 0, 1), *fond)
        on = .004 * bruit(H, W, 10, 22, g, 3); m = np.zeros_like(V)
        for ce, l in bandes_: m = np.maximum(m, bande(V, ce, l * (1 - .12 * d['vieux']), .007, on))
        m *= S(-.012, -.045, T + .012 * bruit(H, W, 14, 3, g, 2)) * (.93 + .07 * np.clip(a, -1, 1))
        br = teinte(np.clip(.5 + .2 * a, 0, 1), (0, '#52261a'), (.6, '#2c130f'), (1, '#180b0b'))
        c = c * (1 - m[..., None]) + br * m[..., None]
        c = sur(c, lev, S(-.05, -.008, T) * .85)
        return sur(c, '#e6dcc8', d['usure'] * .55)
    return f

def blanche(d, g):
    V, T, a = d['V'], d['T'], d['a']; H, W = V.shape
    c = teinte(np.clip(.5 + .14 * a + .1 * bruit(H, W, 7, 9, g, 4), 0, 1), (0, '#fbf5ea'), (.5, '#efe4d0'), (1, '#d8c3a0'))
    tir = bruit(H, W, 5, 46, g, 2); m = np.zeros_like(V)
    for i, (ce, l) in enumerate([(.90, .018), (.82, .012), (.74, .024), (.655, .010), (.60, .020), (.50, .012), (.445, .022), (.36, .010), (.28, .016), (.20, .010)]):
        r = bruit(H, W, 2, 30 + 7 * i, g, 2); m = np.maximum(m, bande(V, ce, l * (.75 + .3 * r), .010, .004 * tir) * S(-.45, .15, r + .5 * tir + .2))
    br = teinte(np.clip(.5 + .25 * a + .2 * tir, 0, 1), (0, '#a8703c'), (.5, '#6d3a20'), (1, '#3c1c16'))
    c = c * (1 - m[..., None] * .93) + br * m[..., None] * .93
    c = sur(c, '#4a4650', S(-4.25, -4.8, T) * .8)
    return sur(c, '#fffaf0', d['usure'] * .5)

ROBES = {
    'bourgogne': bourgogne, 'petitgris': petitgris,
    'jaune': bois([(0, '#f0dc7c'), (.5, '#dcb944'), (1, '#b88a2a')], '#3a1a14', [(.89, .022), (.76, .024), (.58, .046), (.38, .05), (.20, .055)]),
    'rose': bois([(0, '#edb6a2'), (.5, '#d98a78'), (1, '#b4604f')], '#4a2018', [(.58, .05)]),
    'blanche': blanche }
if QUOI in ('peau', 'tout'): peau()
if QUOI in ('bave', 'tout'): bave()
if QUOI in ('coquilles', 'tout'): coquilles()
