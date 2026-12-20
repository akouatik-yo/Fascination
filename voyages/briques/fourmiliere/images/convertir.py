# Convertit les images générées (PNG) en WebP pour la Fourmilière : sols raccordables, coupes, décors, gravure.
# Les planches d'objets passent par ../../../outils/detourer.py (atlas transparents), pas par ici.
# Usage : python3 -I convertir.py <dossier des fo-*.png> [<dossier de sortie>]
# Les originaux ne sont jamais modifiés. Sorties : sol-<id>.webp, coupe-<id>.webp, decor-<id>.webp, gravure-fourmi.webp.
import sys, os, glob
from PIL import Image
src = sys.argv[1]
dst = sys.argv[2] if len(sys.argv) > 2 else os.path.dirname(os.path.abspath(__file__))
os.makedirs(dst, exist_ok=True)
REGLES = {  # préfixe : (préfixe de sortie, côté maximal, qualité)
    'fo-sol-': ('sol-', 1024, 80),          # raccordables : pas de réduction (le motif doit rester net)
    'fo-coupe-': ('coupe-', 1280, 84),
    'fo-decor-': ('decor-', 1400, 80),
    'fo-gravure-': ('gravure-', 1400, 84),
}
for f in sorted(glob.glob(os.path.join(src, 'fo-*.png'))):
    base = os.path.basename(f)
    for pre, (sortie_pre, cote, q) in REGLES.items():
        if not base.startswith(pre): continue
        nom = sortie_pre + base[len(pre):-4] + '.webp'
        sortie = os.path.join(dst, nom)
        if os.path.exists(sortie) and os.path.getmtime(sortie) >= os.path.getmtime(f):
            print('à jour   ', nom); break
        im = Image.open(f).convert('RGB')
        if max(im.size) > cote:
            k = cote / max(im.size); im = im.resize((round(im.size[0] * k), round(im.size[1] * k)), Image.LANCZOS)
        im.save(sortie, 'WEBP', quality=q, method=6)
        print('converti ', nom, im.size, os.path.getsize(sortie) // 1024, 'Ko')
        break
