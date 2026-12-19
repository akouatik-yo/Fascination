"""Voyages — fabrique les icônes de l'application à partir de voyages/boutique/images/ui/ui-icone.webp (image carrée, non recadrée).
  python3 -I voyages/outils/app/icone.py
Écrit dans android/res : mipmap-<densité>/ic_launcher.png (carré à coins arrondis), ic_launcher_round.png (rond),
ic_launcher_foreground.png (calque d'une icône adaptative, 108 dp) et values/couleur-icone.xml (le fond, couleur moyenne des bords).
Le calque de premier plan garde l'image dans la zone sûre (66 dp sur 108) avec un fondu sur ses bords, pour que le masque du lanceur
(rond, carré, goutte…) ne coupe jamais la façade."""
import os
import sys
from PIL import Image, ImageDraw, ImageFilter

ICI = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ICI, '..', '..', 'boutique', 'images', 'ui', 'ui-icone.webp')
RES = os.path.join(ICI, 'android', 'res')
DENS = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}

im = Image.open(SRC).convert('RGB')
w, h = im.size
# couleur de fond : moyenne des pixels du bord
bord = [im.getpixel((x, y)) for x in range(0, w, 8) for y in (0, 1, h - 2, h - 1)] + [im.getpixel((x, y)) for y in range(0, h, 8) for x in (0, 1, w - 2, w - 1)]
fond = tuple(sum(c[i] for c in bord) // len(bord) for i in range(3))

def carre(px, rayon):
    s = im.resize((px, px), Image.LANCZOS).convert('RGBA')
    m = Image.new('L', (px * 4, px * 4), 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, px * 4 - 1, px * 4 - 1], rayon * 4, fill=255)
    s.putalpha(m.resize((px, px), Image.LANCZOS)); return s

def rond(px):
    s = im.resize((px, px), Image.LANCZOS).convert('RGBA')
    m = Image.new('L', (px * 4, px * 4), 0); ImageDraw.Draw(m).ellipse([0, 0, px * 4 - 1, px * 4 - 1], fill=255)
    s.putalpha(m.resize((px, px), Image.LANCZOS)); return s

def avant(px):
    c = Image.new('RGBA', (px, px), (0, 0, 0, 0))
    cote = int(px * 66 / 108)
    s = im.resize((cote, cote), Image.LANCZOS).convert('RGBA')
    m = Image.new('L', (cote, cote), 0)
    ImageDraw.Draw(m).ellipse([cote * 0.04, cote * 0.04, cote * 0.96, cote * 0.96], fill=255)
    s.putalpha(m.filter(ImageFilter.GaussianBlur(cote * 0.05)))
    c.alpha_composite(s, ((px - cote) // 2, (px - cote) // 2)); return c

for d, k in DENS.items():
    dossier = os.path.join(RES, 'mipmap-' + d); os.makedirs(dossier, exist_ok=True)
    px = round(48 * k)
    carre(px, round(px * 0.18)).save(os.path.join(dossier, 'ic_launcher.png'))
    rond(px).save(os.path.join(dossier, 'ic_launcher_round.png'))
    avant(round(108 * k)).save(os.path.join(dossier, 'ic_launcher_foreground.png'))
os.makedirs(os.path.join(RES, 'values'), exist_ok=True)
with open(os.path.join(RES, 'values', 'couleur-icone.xml'), 'w') as f:
    f.write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="voyages_icone_fond">#FF%02X%02X%02X</color>\n</resources>\n' % fond)
print('icônes écrites, fond #%02X%02X%02X' % fond)
