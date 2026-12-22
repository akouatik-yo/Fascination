"""Voyages — icônes d'un APK « un seul module » à partir d'une image carrée à fond plein.
  python3 -I voyages/outils/app/icone-module.py <image carrée> <dossier de ressources à créer>
Copie android/res puis remplace les icônes. À passer ensuite à construire-apk.mjs par VOYAGES_RES.
Icône adaptative : la vignette occupe 64 dp du calque de 108 dp (72 visibles), ses bords sont prolongés et adoucis au-delà."""
import os
import shutil
import sys
from PIL import Image, ImageDraw, ImageFilter

ICI = os.path.dirname(os.path.abspath(__file__))
src, res = sys.argv[1], sys.argv[2]
shutil.copytree(os.path.join(ICI, 'android', 'res'), res, dirs_exist_ok=True)
im = Image.open(src).convert('RGB')
n = min(im.size)
im = im.crop(((im.width - n) // 2, (im.height - n) // 2, (im.width + n) // 2, (im.height + n) // 2))
petit = im.resize((16, 16), Image.BOX)
bord = [petit.getpixel((i, j)) for i in range(16) for j in range(16) if i in (0, 15) or j in (0, 15)]
fond = tuple(sum(c[i] for c in bord) // len(bord) for i in range(3))


def masque(px, dessin):
    m = Image.new('L', (px * 4, px * 4), 0)
    dessin(ImageDraw.Draw(m), px * 4 - 1)
    s = im.resize((px, px), Image.LANCZOS).convert('RGBA')
    s.putalpha(m.resize((px, px), Image.LANCZOS))
    return s


def avant(px):
    cote = round(px * 64 / 108)
    d = (px - cote) // 2
    s = im.resize((cote, cote), Image.LANCZOS)
    # prolongement : les bords sont étirés vers l'extérieur puis adoucis
    f = Image.new('RGB', (px, px), fond)
    f.paste(s.crop((0, 0, cote, 1)).resize((cote, d)), (d, 0))
    f.paste(s.crop((0, cote - 1, cote, cote)).resize((cote, px - d - cote)), (d, d + cote))
    f.paste(s, (d, d))
    f.paste(f.crop((d, 0, d + 1, px)).resize((d, px)), (0, 0))
    f.paste(f.crop((d + cote - 1, 0, d + cote, px)).resize((px - d - cote, px)), (d + cote, 0))
    flou = f.filter(ImageFilter.GaussianBlur(px * 0.03))
    m = Image.new('L', (px, px), 0)
    e = px * 0.025
    ImageDraw.Draw(m).rectangle([d + e, d + e, d + cote - e, d + cote - e], fill=255)
    return Image.composite(f, flou, m.filter(ImageFilter.GaussianBlur(e / 2)))


for nom, k in {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}.items():
    dossier = os.path.join(res, 'mipmap-' + nom)
    px = round(48 * k)
    masque(px, lambda t, c: t.rounded_rectangle([0, 0, c, c], c * 0.18, fill=255)).save(os.path.join(dossier, 'ic_launcher.png'))
    masque(px, lambda t, c: t.ellipse([0, 0, c, c], fill=255)).save(os.path.join(dossier, 'ic_launcher_round.png'))
    avant(round(108 * k)).save(os.path.join(dossier, 'ic_launcher_foreground.png'))
with open(os.path.join(res, 'values', 'couleur-icone.xml'), 'w') as f:
    f.write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="voyages_icone_fond">#FF%02X%02X%02X</color>\n</resources>\n' % fond)
