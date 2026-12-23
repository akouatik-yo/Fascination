"""La Lutherie impossible · matières calculées (aucune photographie). python3 outils/textures.py → images/lu-*.webp"""
import numpy as np, os
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'images'); rng = np.random.default_rng(11)
def bruit(n, sx, sy, g=None):
    """bruit gaussien raccordable, écart-type 1"""
    a = gaussian_filter((g or rng).normal(size=(n, n)), (sy, sx), mode='wrap'); return (a - a.mean()) / a.std()
def lisse(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mel(a, b, t): return a + (b - a) * t[..., None]
def deforme(A, dx, dy): n = A.shape[0]; y, x = np.mgrid[0:n, 0:n]; return map_coordinates(A, [(y + dy) % n, (x + dx) % n], order=1, mode='grid-wrap')
def normale(h, force): gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * force; gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * force; l = np.sqrt(gx * gx + gy * gy + 1); return -gx / l * .5 + .5, gy / l * .5 + .5   # v vers le haut
def ecrit(nom, im, q=86):
    im = np.clip(im, 0, 1); im = Image.fromarray(np.round(im * 255).astype('u1')); f = os.path.join(D, nom + '.webp'); im.save(f, quality=q, method=6); print(nom, im.size, os.path.getsize(f) // 1024, 'Ko')
C = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
def paire(nom, coul, h, force, rug, n2=512, q=86):
    ecrit(nom + '-c', coul, q); nx, ny = normale(h, force); m = np.stack([nx, ny, rug], -1); m = np.asarray(Image.fromarray(np.round(np.clip(m, 0, 1) * 255).astype('u1')).resize((n2, n2), Image.LANCZOS)) / 255; ecrit(nom + '-n', m, 90)

# ---- noyer : le fil suit u (horizontal)
n = 1024
onde = bruit(n, 170, 60) * 16 + bruit(n, 60, 26) * 5
an = deforme(bruit(n, 400, 11), 0, onde); an2 = deforme(bruit(n, 260, 4.2), 0, onde * 1.1); fil = deforme(bruit(n, 48, 1.0), 0, onde * 1.05); fil2 = deforme(bruit(n, 20, .6), 0, onde)
pores = lisse(1.55, 2.5, deforme(bruit(n, 13, .75), 0, onde)); moire = bruit(n, 26, 90)
t = .5 + .20 * an + .13 * an2 + .08 * fil + .04 * fil2
c = mel(C('2c170d'), C('6b3f24'), lisse(0, .55, t)); c = mel(c, C('a06a3d'), lisse(.5, 1.05, t)); c = c * (1 + .05 * moire + .045 * bruit(n, 200, 200))[..., None]; c = mel(c, C('1a0d07'), pores * .75)
c[..., 0] *= 1 + .03 * an
hB = .5 * an2 + .55 * fil + .35 * fil2 - 2.6 * pores
paire('lu-noyer', c, hB, .32, .50 - .06 * an2 + .22 * pores + .03 * fil)
# ---- écorce et racine : sillons profonds, arêtes usées plus claires
onde = bruit(n, 120, 44) * 22 + bruit(n, 36, 18) * 6
s1 = 1 - np.abs(deforme(bruit(n, 90, 8), 0, onde)); s2 = 1 - np.abs(deforme(bruit(n, 42, 3.4), 0, onde * 1.1)); fi = deforme(bruit(n, 24, 1.0), 0, onde * 1.1)
sil = lisse(.55, 1, s1) * .7 + lisse(.6, 1, s2) * .45; fe = lisse(1.7, 2.6, deforme(bruit(n, 34, 1.5), 0, onde))
t = .62 - .42 * sil + .10 * fi + .08 * bruit(n, 60, 40)
c = mel(C('23120b'), C('7c4a2e'), lisse(.05, .62, t)); c = mel(c, C('b57f55'), lisse(.62, 1.0, t) * .8); c = mel(c, C('140a06'), fe * .8)
paire('lu-racine', c, -1.5 * sil + .42 * fi - 2 * fe, .62, .64 - .10 * fi + .15 * sil - .12 * lisse(.6, 1, t))
# ---- nacre : plaquettes, lignes de croissance ; B de la couleur ne sert à rien ici, l'irisation est faite dans le nuanceur (R épaisseur, V trouble, B éclat)
n = 512
ep = .5 + .16 * bruit(n, 60, 34) + .10 * deforme(bruit(n, 90, 6), 0, bruit(n, 50, 50) * 14) + .03 * bruit(n, 4, 2)
ecrit('lu-nacre', np.stack([ep, .5 + .17 * bruit(n, 22, 12), .5 + .15 * bruit(n, 3, 3) + .1 * bruit(n, 30, 2)], -1), 88)
# ---- métal : R usure (grandes taches), V rayures fines, B piqûres et vert-de-gris
ray = np.zeros((n, n)); 
for k in range(420):
    x, y, a, L = rng.uniform(0, n), rng.uniform(0, n), rng.normal(0, .5) + (rng.random() < .3) * 1.5, rng.uniform(20, 190); m = np.arange(0, L, .5); w = np.sin(np.pi * m / L) * rng.uniform(.2, 1); ray[((y + np.sin(a) * m) % n).astype(int), ((x + np.cos(a) * m) % n).astype(int)] += w
ray = np.clip(gaussian_filter(ray, .6, mode='wrap') * 1.5, 0, 1); us = .5 + .17 * bruit(n, 40, 40) + .10 * bruit(n, 12, 12) + .05 * bruit(n, 3, 3)
ecrit('lu-metal', np.stack([us, ray, lisse(1.0, 2.6, bruit(n, 5, 5) + .7 * bruit(n, 30, 30))], -1), 88)
# ---- mousse
g = np.zeros((n, n)); 
for k, s in ((1., 1.3), (1.2, 2.6), (1.3, 6), (.7, 16)): g += k * bruit(n, s, s)
g /= g.std(); t = lisse(-1.8, 2, g); c = mel(C('1a2607'), C('5b7319'), lisse(.1, .6, t)); c = mel(c, C('b4bd4a'), lisse(.6, 1, t) * .8); c = mel(c, C('6b4f22'), lisse(1.2, 2.4, bruit(n, 9, 9)) * .5)
paire('lu-mousse', c, g, .5, .95 - .1 * t, 256, 80)
# ---- cuir : petites cellules ridées
y, x = np.mgrid[0:n, 0:n]; P = rng.uniform(0, n, (1500, 2)); from scipy.spatial import cKDTree
PP = np.concatenate([P + [a * n, b * n] for a in (-1, 0, 1) for b in (-1, 0, 1)]); dx, dy = bruit(n, 9, 9) * 3, bruit(n, 9, 9) * 3; d, _ = cKDTree(PP).query(np.stack([y + dy, x + dx], -1).reshape(-1, 2), k=2); e = (d[:, 1] - d[:, 0]).reshape(n, n); cel = lisse(0, 4.5, e)
c = mel(C('2c0a0b'), C('7d1f22'), cel * (.75 + .1 * bruit(n, 40, 40))); c = mel(c, C('b5534a'), lisse(.8, 1.4, cel + .12 * bruit(n, 60, 60)) * .5); paire('lu-cuir', c, cel * 2.4 + .15 * bruit(n, 1.2, 1.2), .5, .62 - .16 * cel, 512, 82)
# ---- pierre : gris mêlé, veines claires (la teinte vient du nuanceur)
v = 1 - np.abs(deforme(bruit(n, 46, 46), bruit(n, 26, 26) * 22, bruit(n, 26, 26) * 22)); v = lisse(.955, 1, v) * lisse(-.6, .8, bruit(n, 50, 50)); v2 = 1 - np.abs(deforme(bruit(n, 22, 22), bruit(n, 12, 12) * 9, bruit(n, 12, 12) * 9)); v2 = lisse(.97, 1, v2) * .5
gr = .50 + .07 * bruit(n, 30, 30) + .05 * bruit(n, 7, 7) + .055 * bruit(n, 1.4, 1.4) + .03 * bruit(n, .6, .6); c = mel(np.stack([gr] * 3, -1), np.array([.95, .93, .9]), np.clip(v + v2, 0, 1) * .85); paire('lu-pierre', c, bruit(n, 1.6, 1.6) * .35 + bruit(n, 5, 5) * .5 + v * .8, .3, .55 - .15 * v + .05 * bruit(n, 4, 4), 512, 82)
# ---- os et ivoire végétal : fibres pâles
f = bruit(n, 60, 1.6); g2 = bruit(n, 200, 9); c = mel(C('d8c7a2'), C('f3ead3'), lisse(-1.6, 1.6, f * .5 + g2)); c = mel(c, C('8a6b42'), lisse(1.9, 3, bruit(n, 16, .8)) * .6); paire('lu-os', c, f * .4, .3, .42 + .04 * f, 256, 80)
# ---- une feuille vivante (transparence dans A)
N = 256; y, x = np.mgrid[0:N, 0:N] / (N - 1); u = x; w = np.interp(u, [0, .06, .2, .4, .65, .85, 1], [.01, .10, .30, .40, .31, .15, .0]); v = (y - .5) / np.maximum(w, 1e-3); dents = 1 + .035 * np.abs(((u * 26) % 1) - .5) * 2; al = lisse(1.02, .97, np.abs(v) / dents)
ner = np.exp(-((y - .5) / .007) ** 2); k = (u * 8.5 - np.abs(y - .5) * 7); ns = np.exp(-(((k % 1) - .5) / .06) ** 2) * (np.abs(v) < .93); k2 = (u * 40 - np.abs(y - .5) * 10); nt = np.exp(-(((k2 % 1) - .5) / .16) ** 2) * .25
t = .55 + .16 * bruit(N, 24, 24) - .25 * np.abs(v).clip(0, 1) + .06 * bruit(N, 3, 3); c = mel(C('2f5a14'), C('8fb83a'), np.clip(t, 0, 1)); c = mel(c, C('d3e08a'), np.clip(ner + ns * .55 + nt * .3, 0, 1) * .75); ecrit('lu-feuille', np.concatenate([c, al[..., None]], -1), 88)
# ---- étincelle douce et ombre de contact ronde sont calculées à la construction dans lu-atelier.js
