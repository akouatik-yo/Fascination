# motifs peints (PIL) : guirlandes d'or, cadran. Écrits dans le dossier donné.
import math, random, sys
from PIL import Image, ImageDraw, ImageFilter
D = sys.argv[1]; random.seed(4)
def feuille(d, x, y, a, l, w, v=255):
    pts = []
    for i in range(13):
        u = i / 12; s = math.sin(math.pi * u) * w
        pts.append((x + math.cos(a) * l * u - math.sin(a) * s, y + math.sin(a) * l * u + math.cos(a) * s))
    for i in range(12, -1, -1):
        u = i / 12; s = -math.sin(math.pi * u) * w
        pts.append((x + math.cos(a) * l * u - math.sin(a) * s, y + math.sin(a) * l * u + math.cos(a) * s))
    d.polygon(pts, fill=v)
def guirlande(nom, n, filets=True):
    W, H = 2048, 256; im = Image.new('L', (W, H), 0); d = ImageDraw.Draw(im)
    if filets:
        for y, e in ((8, 12), (236, 12), (34, 4), (214, 4)): d.rectangle([0, y, W, y + e], fill=255)
    P = W / n
    for k in range(n):
        tige = [(k * P + t / 40 * P, H / 2 + math.sin(t / 40 * math.tau) * 24) for t in range(41)]
        d.line(tige, fill=255, width=7)
        for i in range(2, 40, 5):
            x, y = tige[i]; pente = math.atan2(tige[i + 1][1] - y, tige[i + 1][0] - x)
            for s in (-1, 1): feuille(d, x, y, pente + s * .85, 46, 12)
        x, y = tige[20]
        for q in range(6): feuille(d, x, y, q * math.tau / 6, 30, 11)
        d.ellipse([x - 8, y - 8, x + 8, y + 8], fill=0); d.ellipse([x - 4, y - 4, x + 4, y + 4], fill=255)
        for i in (8, 31):
            x, y = tige[i]
            for q in (-34, -46, 38): d.ellipse([x + q * .2 - 6, y + q - 6, x + q * .2 + 6, y + q + 6], fill=255)
    im.filter(ImageFilter.GaussianBlur(1)).save(D + '/' + nom + '.png')
guirlande('guirlande', 6); guirlande('rameau', 8, False)
# le cadran : ivoire, index, chemin de fer ; aucun chiffre
S = 1024; im = Image.new('RGB', (S, S), (244, 233, 206)); d = ImageDraw.Draw(im); c = S / 2
for i in range(S // 2, 0, -8):
    k = i / (S / 2); v = int(12 * (1 - k))
    d.ellipse([c - i, c - i, c + i, c + i], fill=(min(255, 232 + v * 2), 219 + v * 2, 188 + v * 2))
for r, e in ((470, 8), (432, 3)): d.ellipse([c - r, c - r, c + r, c + r], outline=(70, 45, 35), width=e)
for i in range(60):
    a = i * math.tau / 60; gros = i % 5 == 0
    r0, r1 = (355, 425) if gros else (436, 466)
    d.line([(c + math.sin(a) * r0, c - math.cos(a) * r0), (c + math.sin(a) * r1, c - math.cos(a) * r1)], fill=(45, 30, 28), width=22 if gros else 5)
for q in range(12):
    feuille(d, c + math.sin(q * math.tau / 12) * 95, c - math.cos(q * math.tau / 12) * 95, q * math.tau / 12 - math.pi / 2, 80, 14, (190, 140, 60))
def aiguille(a, l, w):
    p = [(c + math.sin(a) * l, c - math.cos(a) * l), (c + math.cos(a) * w, c + math.sin(a) * w), (c - math.sin(a) * l * .18, c + math.cos(a) * l * .18), (c - math.cos(a) * w, c - math.sin(a) * w)]
    d.polygon(p, fill=(28, 18, 22))
aiguille(-1.05, 250, 26); aiguille(.55, 360, 18)
d.ellipse([c - 30, c - 30, c + 30, c + 30], fill=(196, 146, 60))
im.save(D + '/cadran.png')
