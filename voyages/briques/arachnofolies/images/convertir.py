# Convertit les images générées (PNG) en WebP de bonne qualité pour le module.
# Usage : python3 -I convertir.py <dossier des ar-*.png> [<dossier de sortie>]
# Les originaux ne sont jamais modifiés. Qualité 92 (méthode 6), sans réduction : au plus 1536 px de large.
import sys, os, glob
from PIL import Image
src = sys.argv[1]
dst = sys.argv[2] if len(sys.argv) > 2 else os.path.dirname(os.path.abspath(__file__))
os.makedirs(dst, exist_ok=True)
# Décors des fiches sans scène (néphile, fils de la Vierge) : générés, mais non employés (ces fiches gardent leur planche à l'encre) ; non convertis.
SANS = ('ar-nephile.png', 'ar-vierge.png')
for f in sorted(glob.glob(os.path.join(src, 'ar-*.png'))):
    if os.path.basename(f) in SANS: continue
    nom = os.path.splitext(os.path.basename(f))[0] + '.webp'
    sortie = os.path.join(dst, nom)
    if os.path.exists(sortie) and os.path.getmtime(sortie) >= os.path.getmtime(f):
        print('à jour   ', nom); continue
    im = Image.open(f)
    im = im.convert('RGB')
    if max(im.size) > 1536:
        k = 1536 / max(im.size); im = im.resize((round(im.size[0] * k), round(im.size[1] * k)), Image.LANCZOS)
    q = 90 if 'papier' in nom else 92
    im.save(sortie, 'WEBP', quality=q, method=6)
    print('converti ', nom, im.size, os.path.getsize(sortie) // 1024, 'Ko')
