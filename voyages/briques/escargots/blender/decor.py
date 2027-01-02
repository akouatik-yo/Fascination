# L'autour des escargots : lumière (env), fond flou de macrophotographie, bois ciré.  python3 decor.py <sortie> <dossier des sources CC0>
# Sources Poly Haven (CC0) : warm_restaurant_night (HDRI 1k), wood_table_001 (diffuse 4k).
import sys, numpy as np, cv2
from scipy.ndimage import gaussian_filter
from PIL import Image
OUT, SRC = sys.argv[1], sys.argv[2]
def sauver(n, a, q=92): Image.fromarray(np.clip(a * 255 + .5, 0, 255).astype(np.uint8)).save(f'{OUT}/{n}.webp', quality=q, method=6); print(n, a.shape)
e = cv2.imread(SRC + '/warm_restaurant_night.hdr', -1)[..., ::-1].astype(np.float32); e /= e.mean() * 4
# la nuit bleue : les fenêtres, et un peu de ciel sur les murs d'en face
h, w = e.shape[:2]; y, x = np.mgrid[0:h, 0:w]; az = x / w; el = .5 - y / h
lum = e.mean(-1, keepdims=True); e = lum + (e - lum) * .62; e = e * np.array([.90, 1.0, 1.16])   # moins orangé
for c, l in [(.345, .030), (.56, .030), (.93, .05)]:
    m = np.clip(1 - np.abs((az - c) / l), 0, 1) ** .3 * (np.abs(el - .03) < .085); e += m[..., None] * np.array([.16, .30, .75]) * .9
SC = 24.0
code = lambda a: np.sqrt(np.clip(a / SC, 0, 1))
sauver('env', code(cv2.resize(e, (512, 256), interpolation=cv2.INTER_AREA)), 95)
# fond : flou de diaphragme (disque), les ampoules deviennent des pastilles
b = np.minimum(cv2.resize(e, (1024, 512), interpolation=cv2.INTER_AREA), 90); p = 60; b = np.concatenate([b[:, -p:], b, b[:, :p]], 1); r = 15
yy, xx = np.mgrid[-r:r + 1, -r:r + 1]; d = np.hypot(yy, xx); k = np.clip(r - d, 0, 1) * (1 + .35 * np.clip((d / r), 0, 1) ** 6); k /= k.sum()
b = cv2.filter2D(b, -1, k.astype(np.float32)); b = cv2.GaussianBlur(b, (0, 0), 1.2)[:, p:-p]
b = cv2.resize(b * np.array([.86, 1.0, 1.25]), (512, 256), interpolation=cv2.INTER_AREA); Image.fromarray(np.clip(np.sqrt(np.clip(b / 5, 0, 1)) * 255 + .5, 0, 255).astype(np.uint8)).save(OUT + '/fond.webp', lossless=True, method=6)
# bois : fil dans la longueur, 2048 points pour 180 mm
a = np.asarray(Image.open(SRC + '/wood_table_001.jpg').convert('RGB')).astype(np.float32) / 255
a = np.rot90(a)[1180:1180 + 1024, 1024:1024 + 2048]; lin = a ** 2.2
g = lin.mean(-1); moy = gaussian_filter(g, 40); rel = g / (moy + .01); pores = np.clip(1 - rel * .8, 0, 1)
hgt = gaussian_filter(-pores * .9 + .25 * gaussian_filter(rel, 1.5), .8); gy, gx = np.gradient(hgt); n = np.stack([-gx * 1.3, -gy * 1.3, np.ones_like(hgt)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
c = np.clip(a * 1.25, 0, 1); sauver('bois', c, 90); sauver('bois-n', np.dstack([n[..., 0] * .5 + .5, n[..., 1] * .5 + .5, np.clip(1 - pores, 0, 1)]), 90)
