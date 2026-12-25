"""Régions de plongée en haute résolution : (identifiant, latitude, longitude, demi-hauteur en degrés)."""
import math

PATCHES = [
    ("alpes", 45.0, 7.2, 3.6),
    ("gibraltar", 36.1, -5.4, 3.2),
    ("himalaya", 28.3, 86.2, 3.6),
    ("andes", -33.0, -70.4, 3.6),
    ("hawaii", 20.5, -157.4, 3.4),
    ("rift", -3.2, 36.0, 3.6),
    ("japon", 35.4, 138.8, 3.4),
    ("norvege", 61.4, 7.4, 3.2),
    ("bosphore", 40.7, 28.6, 3.2),
    ("canyon", 36.3, -112.3, 3.2),
    ("cappadoce", 38.4, 34.6, 3.0),
    ("hongkong", 22.4, 114.0, 3.0),
]

def patch_bounds(p):
    _, lat, lon, h = p
    w = h / math.cos(math.radians(lat))
    return (lat - h, lat + h, lon - w, lon + w)
