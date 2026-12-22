# Refait cy-cuve-images.js (textures en data:) depuis les originaux générés : python3 -I cy-cuve-convertir.py <dossier des PNG>
import base64, os, sys
from PIL import Image
ici = os.path.dirname(os.path.abspath(__file__))
lignes = ["/* La Note qu'on peut ramasser — bois de la table (texture générée en décembre 2026). FICHIER PRODUIT par images/cy-cuve-convertir.py. */", "(function () { 'use strict'; const CY = (window.CY = window.CY || {}); CY.images = CY.images || {};"]
for nom, src, cote in [('cuve-noyer', 'tx-noyer-verni.png', 768)]:
    f = os.path.join(ici, 'cy-' + nom + '.webp')
    Image.open(os.path.join(sys.argv[1], src)).convert('RGB').resize((cote, cote), Image.LANCZOS).save(f, quality=80, method=6)
    lignes.append("  CY.images['%s'] = 'data:image/webp;base64,%s';" % (nom, base64.b64encode(open(f, 'rb').read()).decode()))
lignes += ['})();', '']
open(os.path.join(ici, '..', 'cy-cuve-images.js'), 'w').write('\n'.join(lignes))
