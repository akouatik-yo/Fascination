"""L'Auberge · peint les nuits de montagne et la Lune (à relancer seulement pour changer le paysage) :
     python3 peindre-nuit.py            → images/au-nuit.webp, images/au-panorama.webp, images/au-lune.webp
   Le relief est un vrai terrain (bruit à crêtes), vu d'un point par lancer de rayons, éclairé par la Lune, enneigé en haut, boisé en
   bas, noyé de brume dans les vallées. Projection cylindrique : la hauteur dans l'image suit la tangente de l'élévation ; l'horizon
   est à 42 % du bas. Le disque lunaire vient de la carte de la brique « ciel » (Solar System Scope, CC BY 4.0)."""
import base64, io, os, re, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
ICI = os.path.dirname(os.path.abspath(__file__)); IM = os.path.join(ICI, 'images'); HZ = 0.42

rng = np.random.default_rng(12); PERM = rng.permutation(4096); ANG = rng.uniform(0, 2 * np.pi, 4096); GX, GY = np.cos(ANG), np.sin(ANG)
def bruit(x, y):
    """bruit de gradient (Perlin 2002), -1..1"""
    i, j = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64); fx, fy = x - i, y - j; u, v = fx**3 * (fx * (fx * 6 - 15) + 10), fy**3 * (fy * (fy * 6 - 15) + 10)
    def g(a, b): k = PERM[(PERM[(i + a) & 4095] + j + b) & 4095]; return GX[k] * (fx - a) + GY[k] * (fy - b)
    return 1.5 * ((1 - v) * ((1 - u) * g(0, 0) + u * g(1, 0)) + v * ((1 - u) * g(0, 1) + u * g(1, 1)))
def peindre(L, H, tours, lune_az, graine, lune_el=.15, ny=560):
    """tours : combien de fois l'image fait le tour de l'horizon (1 : panorama entier)"""
    az = (np.arange(L) + .5) / L * 2 * np.pi / tours; ech = 2 * np.pi / tours / L          # tangente par pixel
    ds = 1.0 * (46 / 1.0) ** (np.linspace(0, 1, ny)); obs = .34; X0 = graine * 37.0
    img = np.zeros((H, L, 3)); y_haut = np.full(L, HZ * H - .5 / ech * .2); vu = np.full(L, -1.0)
    # ciel : dégradé, lueur de Lune, Voie lactée discrète, étoiles laissées au nuanceur
    yy = (np.arange(H) + .5 - HZ * H)[:, None] * ech; el = np.arctan(yy); A = az[None, :]
    t = np.clip(el / .75, 0, 1); ciel = (1 - t)[..., None]**1.6 * np.array([.105, .170, .315]) + (1 - (1 - t)**1.6)[..., None] * np.array([.007, .015, .048])
    da = np.angle(np.exp(1j * (A - lune_az))); lu = np.exp(-(da**2 + (el - lune_el)**2) / .10) * .8 + np.exp(-(da**2 + (el - lune_el)**2) / .012); ciel = ciel + lu[..., None] * np.array([.085, .105, .135])
    # voiles de nuages hauts
    c = 0
    for k in range(6): c = c + bruit(np.cos(A * tours) * 1.6 * 2**k + 5 * k + graine, np.sin(A * tours) * 1.6 * 2**k + el * 9 * 2**k) * .55**k
    c = np.clip(c * .9 + .02, 0, 1) * np.clip(el * 7, 0, 1) * np.exp(-el * 2.0); ciel = ciel * (1 - .35 * c[..., None]) + c[..., None] * (.05 + .30 * np.exp(-(da**2 + (el - lune_el)**2) / .25))[..., None] * np.array([.62, .74, .95])
    # terrain : rayon après rayon, du plus proche au plus lointain ; chaque point plus haut que les précédents peint sa bande
    ca, sa = np.cos(az * 1.0), np.sin(az * 1.0); XX = ds[:, None] * sa + X0; YY = ds[:, None] * ca - X0 * .6
    if tours > 1:   # secteur raccordé : fondu entre les deux bords
        w = np.clip((np.arange(L) / L - .86) / .14, 0, 1); w = w * w * (3 - 2 * w); az2 = az - 2 * np.pi / tours; X2, Y2 = ds[:, None] * np.sin(az2) + X0, ds[:, None] * np.cos(az2) - X0 * .6
    def terrain_d(x, y, d, n):
        wx, wy = x + .9 * bruit(x * .23 + 7, y * .23), y + .9 * bruit(x * .23, y * .23 + 31); h, a, f, p = 0, 1.0, .17, 1.0
        for k in range(n): r = 1 - np.abs(bruit(wx * f + 13 * k, wy * f - 7 * k)); r = r * r; h = h + a * r * p; p = np.clip(r * 1.5, 0, 1); a *= .47; f *= 2.07
        return np.clip(h - .60, -1, 9) * 2.35 * (1 - np.exp(-(d / 7.0)**2)) * np.exp(-np.maximum(0, d - 22) / 40) - .03
    D = ds[:, None] * np.ones(L); h = terrain_d(XX, YY, D, 9)
    if tours > 1: h = h * (1 - w) + terrain_d(X2, Y2, D, 9) * w
    # normale (différences dans le plan du terrain) et ombre portée approchée vers la Lune
    e = .02 + ds[:, None] * .0016; hx = (terrain_d(XX + e, YY, D, 9) - terrain_d(XX - e, YY, D, 9)) / (2 * e); hy = (terrain_d(XX, YY + e, D, 9) - terrain_d(XX, YY - e, D, 9)) / (2 * e)
    n = np.stack([-hx, -hy, np.ones_like(hx)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    lx, ly = np.sin(lune_az + .9), np.cos(lune_az + .9); lz = .55; ln = np.sqrt(1 + lz * lz); nl = np.clip((n[..., 0] * lx + n[..., 1] * ly + n[..., 2] * lz) / ln, 0, 1)
    om = np.ones_like(h)
    for s in (.12, .28, .55, 1.0, 1.7): om = np.minimum(om, np.clip(1.15 - 5 * np.clip(terrain_d(XX + lx * s, YY + ly * s, D, 6) - h - s * lz, 0, 1), 0, 1))
    pente = 1 - n[..., 2]; neige = np.clip((h - .42 + .26 * bruit(XX * 3, YY * 3)) * 3.2, 0, 1) * np.clip((.52 - pente) * 5, .06, 1)
    foret = np.clip((.95 - h + .25 * bruit(XX * 1.7 + 3, YY * 1.7)) * 4, 0, 1) * np.clip((.42 - pente) * 6, 0, 1); grain = .62 + .30 * bruit(XX * 46, YY * 46) + .25 * bruit(XX * 17, YY * 17)
    roche = np.array([.105, .115, .135]); blanc = np.array([.66, .74, .86]); vert = np.array([.010, .019, .021]); alb = roche * (1 - neige)[..., None] + blanc * neige[..., None]; f2 = np.clip(foret * (.72 + .5 * grain), 0, 1)[..., None]; alb = alb * (1 - f2) + (vert * (.5 + grain)[..., None] + .20 * np.clip(neige, 0, 1)[..., None] * np.clip(grain * 2 - .9, 0, 1)[..., None]) * f2
    lum = nl * om; col = alb * (lum[..., None] * np.array([1.05, 1.22, 1.45]) * 1.15 + np.array([.075, .115, .215]) * (.55 + .45 * n[..., 2:]))
    brume = 1 - np.exp(-D * (.016 + .34 * np.exp(-np.clip(h + .05, 0, 9) / .17) * (1 + .5 * bruit(XX * .6, YY * .6 + 9)) * np.clip(D / 7, .1, 1))); teinte = np.array([.082, .128, .225]) + .06 * np.exp(-np.angle(np.exp(1j * (az - lune_az)))**2 / .3)[None, :, None] * np.array([1, 1.1, 1.2])
    col = col * (1 - brume)[..., None] + teinte * brume[..., None]
    tan = (h - obs) / D; yp = HZ * H + tan / ech; ymax = np.maximum.accumulate(yp, 0); out = ciel.copy()
    for x in range(L):
        ys = np.arange(H); k = np.searchsorted(ymax[:, x], ys + .5); ok = k < ny; k = np.minimum(k, ny - 1); k0 = np.maximum(k - 1, 0); a, b = ymax[k0, x], ymax[k, x]; m = np.clip((ys + .5 - a) / np.maximum(1e-6, b - a), 0, 1)[:, None]; c2 = col[k0, x] * (1 - m) + col[k, x] * m; out[ok, x] = c2[ok]
    # crêtes lissées à un demi-pixel
    out = gaussian_filter(out, (.45, .45, 0), mode=('nearest', 'wrap', 'nearest'))
    return out
def ecrire(lin, nom, q):
    s = np.where(lin <= .0031308, lin * 12.92, 1.055 * np.clip(lin, 1e-9, None)**(1 / 2.4) - .055); s = np.clip(s * 255 + rng.uniform(-.5, .5, s.shape), 0, 255).astype(np.uint8)[::-1]   # rangée 0 = haut
    p = os.path.join(IM, nom + '.webp'); Image.fromarray(s[::-1]).save(p, quality=q, method=6)                                                                                      # retournée : la carte graphique compte de bas en haut
    print(nom, s.shape, os.path.getsize(p) // 1024, 'Ko'); return s
def lune(N=256):
    j = open(os.path.join(ICI, '..', 'ciel', 'lune-carte.js')).read(); m = np.asarray(Image.open(io.BytesIO(base64.b64decode(re.search(r'base64,([^\'"]+)', j).group(1)))).convert('L'), float) / 255
    y, x = np.mgrid[0:N, 0:N]; u, v = (x + .5) / N * 2 - 1, 1 - (y + .5) / N * 2; r2 = u * u + v * v; z = np.sqrt(np.clip(1 - r2, 0, 1)); lon, lat = np.arctan2(u, z), np.arcsin(np.clip(v, -1, 1)); X, Y = (lon / (2 * np.pi) + .5) * m.shape[1], (.5 - lat / np.pi) * m.shape[0]
    c = map_coordinates(gaussian_filter(m, .4), [Y - .5, X - .5], order=1, mode='wrap'); c = np.clip((c - .12) * 1.25, 0, 1) * (.72 + .28 * np.clip(z * 3, 0, 1)); im = np.stack([c * 1.0, c * .985, c * .94], -1); im = (np.clip(im, 0, 1) * 255).astype(np.uint8)
    p = os.path.join(IM, 'au-lune.webp'); Image.fromarray(im[::-1]).save(p, quality=88); print('au-lune', os.path.getsize(p) // 1024, 'Ko'); return im
if __name__ == '__main__':
    lune(); a = ecrire(peindre(1024, 1024, 360 / 51.43, -.253 % (2 * np.pi / 7), 1), 'au-nuit', 80); b = ecrire(peindre(4096, 1024, 1, np.deg2rad(-52.6) % (2 * np.pi), 2, .47), 'au-panorama', 78)
    if len(sys.argv) > 1: Image.fromarray(a).save(sys.argv[1] + '-nuit.png'); Image.fromarray(b).resize((2048, 512)).save(sys.argv[1] + '-pano.png')
