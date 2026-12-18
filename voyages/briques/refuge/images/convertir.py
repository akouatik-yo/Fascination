"""Le refuge vivant : copies WebP des images générées (les originaux PNG ne sont jamais modifiés).
Usage : python3 -I convertir.py <dossier des PNG> <dossier de sortie>
Tailles d'origine gardées (textures 1024, panoramas 1536 x 1024), planches détourées gardées sur fond blanc (qualité plus haute)."""
import os
import sys
from PIL import Image

QUALITE = 74
REGLES = {
    # nom : (largeur, hauteur, qualité)  ; None = garder la taille d'origine
    'rf-desert-ciel': (1536, 1024, 72), 'rf-desert-crepuscule': (1536, 1024, 72),
    'rf-foret-ciel': (1536, 1024, 72), 'rf-foret-nuit': (1536, 1024, 72), 'rf-terre-coupe': (1536, 1024, 74),
    'rf-palmes-decoupe': (None, None, 84), 'rf-feuillage-decoupe': (None, None, 84), 'rf-touffes-decoupe': (None, None, 84),
}
INUTILES = {'rf-mousse', 'rf-eau-fond'}  # pas encore lues par les décors


def main(src, dst):
    os.makedirs(dst, exist_ok=True)
    total = 0
    for f in sorted(os.listdir(src)):
        nom, ext = os.path.splitext(f)
        if ext.lower() != '.png' or not nom.startswith('rf-') or nom in INUTILES:
            continue
        im = Image.open(os.path.join(src, f)).convert('RGB')
        l, h, q = REGLES.get(nom, (None, None, QUALITE))
        if l and im.size != (l, h):
            im = im.resize((l, h), Image.LANCZOS)
        sortie = os.path.join(dst, nom + '.webp')
        im.save(sortie, 'WEBP', quality=q, method=6)
        n = os.path.getsize(sortie)
        total += n
        print(f'{nom}.webp {im.size[0]}x{im.size[1]} q{q} {n // 1024} Ko')
    print(f'total {total / 1048576:.2f} Mo')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
