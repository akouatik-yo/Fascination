"""Inscrit le décor insolite (decor_insolite.py et decor_insolite2.py) au catalogue du studio, qui lit les merveilles_*.py."""
from decor_insolite import MERVEILLES as _A
from decor_insolite2 import MERVEILLES as _B

MERVEILLES = {**_A, **_B}
