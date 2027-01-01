"""Objets neufs du manoir (`p-…`) : inscrit au catalogue du studio ceux de suite_a, suite_b, suite_c et suite_d.

Un module en chantier ne prive pas les autres. Attention : l'empreinte d'un rendu --final ne suit que CE fichier ;
si un suite_*.py change, supprimer merveilles/p-*/_final/ avant de relancer.
"""
import importlib
import traceback

import suite_outils

for _nom in ('suite_a', 'suite_b', 'suite_c', 'suite_d'):
    try:
        importlib.import_module(_nom)
    except ModuleNotFoundError as err:
        if err.name != _nom:
            traceback.print_exc()
    except Exception:
        traceback.print_exc()

MERVEILLES = dict(suite_outils.CAT)
