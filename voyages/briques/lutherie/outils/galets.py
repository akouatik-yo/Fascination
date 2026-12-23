"""L'Orchestre impossible · la peau des cinq galets de la Chorale.
   python3 outils/galets.py  →  images/galet-1..5-c.webp (couleur) et galet-1..5-n.webp (relief xy, rugosité)
   Bruits en trois dimensions lus sur la surface même du galet : pas de couture ni de pôle pincé. u = tour (0,5 = devant), v = bas → haut."""
import numpy as np, os
from scipy.ndimage import map_coordinates, gaussian_filter
from PIL import Image
ICI = os.path.dirname(os.path.abspath(__file__)); L, H = 1024, 512
rng = np.random.default_rng(11); G = [rng.random((64, 64, 64)).astype('f4') for _ in range(6)]
u, v = np.meshgrid((np.arange(L) + .5) / L, (np.arange(H) + .5) / H); ph = (u - .5) * 2 * np.pi; th = (v - .5) * np.pi
def n3(P, f, g=0): return map_coordinates(G[g % 6], [(P[..., k] * f + 31.7 * (k + 1) + g * 5.3) for k in range(3)], order=1, mode='grid-wrap')
def lis(x):  return x * x * (3 - 2 * x)
def fbm(P, f, o=5, g=0, r=.5):
    s = 0; a = 1; t = 0
    for i in range(o): s = s + a * n3(P, f, g + i); t += a; a *= r; f *= 2.03
    return s / t
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def vor(P, f, g=0):
    """cellules : distance aux deux plus proches grains, et leur numéro"""
    Q = P * f; I = np.floor(Q).astype(int); d1 = np.full(Q.shape[:-1], 9.); d2 = d1.copy(); idc = np.zeros(Q.shape[:-1])
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            for c in (-1, 0, 1):
                C = I + [a, b, c]; h = lambda k: G[(g + k) % 6][C[..., 0] % 64, C[..., 1] % 64, C[..., 2] % 64]
                d = np.sqrt(((C + np.stack([h(0), h(1), h(2)], -1) - Q) ** 2).sum(-1)); m = d < d1; d2 = np.where(m, d1, np.minimum(d2, d)); idc = np.where(m, h(3), idc); d1 = np.minimum(d1, d)
    return d1, d2, idc
def veine(P, n, larg, g, ond=.5):
    """plans de cassure ressoudés : des filets clairs qui font le tour de la pierre"""
    r = np.random.default_rng(g); W = np.stack([fbm(P, 1.7, 4, g + k) for k in range(3)], -1) - .5; m = 0
    for i in range(n):
        d = r.normal(size=3); d /= np.linalg.norm(d); o = r.uniform(-.7, .7); e = np.abs((P + W * ond) @ d - o) + .02 * np.abs(n3(P, 23, g) - .5); w = larg * r.uniform(.35, 1.3) * (.35 + 1.3 * n3(P, 3.1, g + i)); m = np.maximum(m, ss(w, w * .35, e) * ss(.18, .42, n3(P, 1.4, g + i + 2)))
    return m
srgb = lambda c: np.array([int(c[i:i + 2], 16) / 255 for i in (0, 2, 4)])
mix = lambda a, b, t: a * (1 - t[..., None]) + b * t[..., None]
FORME = [(.92, 1.16, .86), (.70, 1.12, .70), (.82, .98, .78), (.68, .80, .66), (1.06, .80, .90)]   # doyen, nasillard, chevrotant, petite, bougon
def galet(i):
    e = FORME[i]; P = np.stack([np.sin(ph) * np.cos(th) * e[0], np.sin(th) * e[1], np.cos(ph) * np.cos(th) * e[2]], -1); w = fbm(P, 2.2, 5, 1); w2 = fbm(P, 9, 4, 2); grain = n3(P, 55, 3) * .5 + n3(P, 90, 4) * .5; h = (w - .5) * .30 + (w2 - .5) * .10; rug = .50 + (w2 - .5) * .25
    if i == 0:     # le doyen : ardoise presque noire, grandes veines de quartz
        c = mix(srgb('34383d'), srgb('5d636a'), ss(.32, .70, w)); c = mix(c, srgb('23262b'), ss(.55, .75, w2) * .6); d1, d2, k = vor(P, 26, 1); c *= (.88 + .24 * k)[..., None]; V = veine(P, 7, .034, 3); V2 = veine(P, 9, .010, 9, .8); c = mix(c, srgb('dcd6c8') * (.82 + .3 * n3(P, 40, 2))[..., None], V * .93); c = mix(c, srgb('b9b2a4'), V2 * .6); h += V * .055 + V2 * .02; rug -= V * .12
        mo = ss(.50, .72, fbm(P, 3.2, 5, 4)) * ss(.62, .98, P[..., 1] / e[1] + .35 * (w - .5)); li = n3(P, 30, 1); c = mix(c, mix(srgb('6d7a3a'), srgb('a6ad62'), li), mo * .9); h += mo * (.12 + .10 * li); rug += mo * .4
    elif i == 1:   # le nasillard : calcaire crème, fossiles et coulures rousses
        c = mix(srgb('c9b48e'), srgb('eadcc0'), ss(.3, .68, w)); c = mix(c, srgb('a97a45'), ss(.60, .80, fbm(P * [1, .35, 1], 3.4, 5, 3)) * .55); V = veine(P, 6, .011, 21, .9); c = mix(c, srgb('6e4a28'), V * .8); h -= V * .06; d1, d2, k = vor(P, 6.5, 2); r = np.abs(d1 - .30) ; f = ss(.045, .015, r) * (k > .72); f2 = ss(.30, .26, d1) * (k > .72); c = mix(c, srgb('f6ecd6'), f * .75); c = mix(c, srgb('b99e74'), f2 * .35); h += f * .05 - f2 * .02
    elif i == 2:   # le chevrotant : jaspe rouge, filets blancs et taches sombres
        d1, d2, k = vor(P + (w[..., None] - .5) * .35, 4.6, 3); c = mix(srgb('8a3626'), srgb('b8583e'), ss(.3, .7, w)); c = mix(c, srgb('5f1f1a'), k * .5); jo = ss(.055, .012, d2 - d1) * ss(.3, .55, n3(P, 2.2, 4)); V = veine(P, 7, .015, 33, .7); c = mix(c, srgb('e6c4ac'), np.maximum(jo * .28, V * .9)); c = mix(c, srgb('c98a4a'), ss(.62, .8, w2) * .35); h += np.maximum(jo, V) * .03; rug -= .10
    elif i == 3:   # la petite : serpentine verte, laiteuse, un cristal clair
        t = fbm(P + (w[..., None] - .5) * .9, 3.0, 5, 2); c = mix(srgb('41624c'), srgb('9db78f'), ss(.30, .66, t)); c = mix(c, srgb('24402f'), ss(.58, .72, fbm(P, 6, 4, 5)) * .75); V = veine(P, 8, .012, 45, 1.); c = mix(c, srgb('e6efd2'), V * .85); h += V * .03; rug -= .17; c = mix(c, srgb('c7d9b4'), ss(.70, .85, w2) * .5)
    else:          # le bougon : granite gris moucheté, ventre lourd, lichen orangé
        d1, d2, k = vor(P, 30, 0); c = mix(srgb('6f6f70'), srgb('a6a29c'), k); c = mix(c, srgb('26262a'), (k > .80) * ss(.55, .3, d1)); c = mix(c, srgb('cf9f8c'), ((k > .22) & (k < .34)) * .75); c = mix(c, srgb('e8e4da'), (k < .12) * .8); c *= (.80 + .4 * w)[..., None]; h += (k - .5) * .012 + ss(.05, .0, d2 - d1) * -.03; rug += .10
        li = ss(.60, .66, fbm(P, 3.7, 6, 1, .62)) * ss(-.5, .2, P[..., 1] + (w - .5)); an = .5 + .5 * np.sin(fbm(P, 3.7, 6, 1, .62) * 150); c = mix(c, mix(srgb('c9822c'), srgb('e3b355'), an), li * .85); h += li * (.03 + .03 * grain); rug += li * .2
    # petits éclats, grain, crasse dans les creux
    d1, d2, k = vor(P + (w2[..., None] - .5) * .06, 7.5, 4); ec = ss(.24, .15, d1) * (k > .80); h -= ec * .06; c = mix(c, np.clip(c * 1.28 + .03, 0, 1), ec * .7); h += (grain - .5) * .012; creux = ss(.0, .035, gaussian_filter(h, 6, mode=('nearest', 'wrap')) - h); c = c * (1 - .28 * creux)[..., None] * (.93 + .14 * grain)[..., None]
    ech = np.maximum(np.cos(th), .12); gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * L / (4 * np.pi) / ech; gy = np.gradient(h, axis=0) * H / np.pi * 1.0; k = 1.05; n = np.stack([.5 - .5 * np.tanh(gx * k * .5), .5 - .5 * np.tanh(gy * k * .5), np.clip(rug, .05, 1)], -1)
    for nom, a, q in (('c', c, 82), ('n', n, 72)): (lambda im: im if nom == 'c' else im.resize((768, 384), Image.LANCZOS))(Image.fromarray((np.clip(a, 0, 1)[::-1] * 255 + .5).astype('u1'))).save(f'{ICI}/../images/galet-{i + 1}-{nom}.webp', quality=q, method=6)
for i in range(5): galet(i); print('galet', i + 1, flush=True)
