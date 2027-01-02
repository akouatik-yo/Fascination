"""Détoure une planche de broderies peintes sur noir et en fait une planche à transparence.
   python3 -I detourer.py planche.png colonnes lignes sortie.webp [--miroir] [--trous=3]
   Chaque case (de gauche à droite, de haut en bas) devient une vignette carrée de 384 points."""
import sys
from PIL import Image, ImageDraw, ImageFilter, ImageChops

def garder_le_grand(case):
    """efface les bouts des voisins qui dépassent dans la case"""
    m = case.getchannel('A').point(lambda v: 255 if v > 60 else 0)
    tailles, n = {}, 0
    while True:
        b = m.point(lambda v: 255 if v == 255 else 0).getbbox()
        if not b or n > 200:
            break
        y = b[1]
        x = next(x for x in range(b[0], b[2]) if m.getpixel((x, y)) == 255)
        n += 1
        ImageDraw.floodfill(m, (x, y), n)
        tailles[n] = m.histogram()[n]
    grand = max(tailles, key=tailles.get)
    net = m.point(lambda v: 255 if v == grand else 0).filter(ImageFilter.MaxFilter(5))
    case.putalpha(ImageChops.multiply(case.getchannel('A'), net))

def detourer(source, cols, ligs, sortie, miroir=False, cote=384, trous=()):
    im = Image.open(source).convert('RGB')
    r, g, b = im.split()
    clair = ImageChops.lighter(ImageChops.lighter(r, g), b).point(lambda v: 255 if v > 34 else 0)
    clair = clair.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3))
    # le fond est le noir qu'on atteint depuis le bord ; le noir brodé à l'intérieur est gardé
    ImageDraw.floodfill(clair, (0, 0), 128)
    alpha = clair.point(lambda v: 0 if v == 128 else 255).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(.8))
    rgba = im.convert('RGBA'); rgba.putalpha(alpha)
    w, h = im.width / cols, im.height / ligs
    planche = Image.new('RGBA', (cote * cols, cote * ligs), (0, 0, 0, 0))
    for j in range(ligs):
        for i in range(cols):
            case = rgba.crop((round(i * w), round(j * h), round((i + 1) * w), round((j + 1) * h)))
            garder_le_grand(case)
            boite = case.getchannel('A').point(lambda v: 255 if v > 128 else 0).getbbox()
            if not boite:
                continue
            m = case.crop(boite)
            if j * cols + i in trous:   # un anneau de clé : on voit au travers
                r2, g2, b2, a2 = m.split()
                noir = ImageChops.lighter(ImageChops.lighter(r2, g2), b2).point(lambda v: 0 if v < 26 else 255).filter(ImageFilter.MedianFilter(3))
                m.putalpha(ImageChops.multiply(a2, noir))
            if miroir:
                m = m.transpose(Image.FLIP_LEFT_RIGHT)
            k = cote * .95 / max(m.size)
            m = m.resize((round(m.width * k), round(m.height * k)), Image.LANCZOS)
            planche.paste(m, (i * cote + (cote - m.width) // 2, j * cote + (cote - m.height) // 2), m)
    planche.save(sortie, quality=88, method=6)

if __name__ == '__main__':
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    trous = [int(v) for x in sys.argv if x.startswith('--trous=') for v in x[8:].split(',')]
    detourer(a[0], int(a[1]), int(a[2]), a[3], '--miroir' in sys.argv, trous=trous)
