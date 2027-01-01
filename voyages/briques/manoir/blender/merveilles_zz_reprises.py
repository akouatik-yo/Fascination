"""Inscrit les douze reprises (reprises_a, _b, _c). Passe APRÈS les autres merveilles_*.py (ordre alphabétique) :
ses entrées remplacent les anciennes, sans rien changer aux fichiers d'origine.

Attention : l'empreinte d'un rendu --final ne suit que CE fichier ; si un reprises_*.py change,
supprimer merveilles/<id>/_final/ avant de relancer.
"""
import importlib
import traceback

MERVEILLES = {}
for _nom in ('reprises_a', 'reprises_b', 'reprises_c'):
    try:
        MERVEILLES.update(importlib.import_module(_nom).REPRISES)
    except Exception:
        traceback.print_exc()
