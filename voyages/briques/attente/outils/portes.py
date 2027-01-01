#!/usr/bin/env python3
"""Copie les portes calculées (briques/manoir/portes/) vers briques/attente/portes/ : ce qui part avec l'application.
     python3 -I voyages/briques/attente/outils/portes.py [dossier des sources]
Réduit au plafond ci-dessous (jamais d'agrandissement ; sans réduction, le fichier est recopié tel quel) et écrit portes/fiches.json
(géométrie de chaque porte). À relancer après chaque nouveau calcul. Rien n'est supprimé."""
import json, shutil, sys
from pathlib import Path
from PIL import Image

ICI = Path(__file__).resolve().parent.parent
SOURCES = Path(sys.argv[1]) if len(sys.argv) > 1 else ICI.parent / 'manoir' / 'portes'
# plafonds (largeur, hauteur) d'UNE image, et qualité WebP ; « ouvre » est une planche : le plafond vaut pour chaque case
PLAFONDS = {'fermee': ((960, 1280), 80), 'lueur': ((480, 640), 80), 'ouvre': ((360, 480), 74), 'monde': ((720, 960), 74)}


def poser(src, dst, fiche, nom):
    (mx, my), q = PLAFONDS[nom]
    im = Image.open(src)
    col, lig = (fiche['colonnes'], -(-fiche['images'] // fiche['colonnes'])) if nom == 'ouvre' else (1, 1)
    w, h = im.width // col, im.height // lig
    k = min(1, mx / w, my / h)
    if k >= 1:
        shutil.copyfile(src, dst)
        return w, h
    w, h = round(w * k), round(h * k)
    im.convert('RGB').resize((w * col, h * lig), Image.LANCZOS).save(dst, 'WEBP', quality=q, method=6)
    return w, h


fiches, total = {}, 0
for d in sorted(p for p in SOURCES.iterdir() if p.is_dir()):
    if not all((d / f).is_file() for f in ('fiche.json', 'fermee.webp', 'lueur.webp')):
        print(f'  ! {d.name} : incomplète, laissée')
        continue
    f = json.loads((d / 'fiche.json').read_text())
    out = ICI / 'portes' / d.name
    out.mkdir(parents=True, exist_ok=True)
    e = {k: f[k] for k in ('couleur', 'sol', 'contour', 'images', 'colonnes')}
    for nom in PLAFONDS:
        src = d / f'{nom}.webp'
        e['a_' + nom] = src.is_file()
        if not src.is_file():
            continue
        w, h = poser(src, out / src.name, f, nom)
        if nom == 'fermee':
            e['l'], e['h'] = w, h
        if nom == 'ouvre':
            e['lo'], e['ho'] = w, h
        total += (out / src.name).stat().st_size
    fiches[d.name] = e
(ICI / 'portes' / 'fiches.json').write_text('{\n' + ',\n'.join(f' {json.dumps(k)}: {json.dumps(v, separators=(",", ":"))}' for k, v in fiches.items()) + '\n}\n')
print(f'{len(fiches)} portes, {total / 1024:.0f} Ko → {ICI / "portes"}')
