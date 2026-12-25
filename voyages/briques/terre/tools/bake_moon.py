#!/usr/bin/env python3
"""Cuisson des données lunaires réelles NASA LRO (LOLA + LROC WAC) -> src/data/baked/m{h,a}{0..5}.webp.

Sources (/tmp/d_moon) — Domaine public (NASA SVS CGI Moon Kit, ID 4720) :
  - ldem_16_uint.tif (5760x2880, 16-bit, demi-mètres relatifs à 1 727 400 m ; rayon moyen = 1 737 400 m)
  - lroc_color_poles_4k.tif (4096x2048, RGB, centrée sur 0° longitude)

Repère sélénographique (identique à src/core/geo.ts) :
  - +Y = pôle Nord lunaire
  - +Z = méridien 0° (Sinus Medii, face tournée vers la Terre)
  - +X = 90° Est (Mare Crisium à +59° E)
Grille : cube équi-angulaire 6 faces (aucune couture au méridien 180°, aucun pincement aux pôles).
"""
import math, os
import numpy as np
import tifffile
from PIL import Image
from scipy import ndimage

D = "/tmp/d_moon"
OUT = os.path.join(os.path.dirname(__file__), "..", "src", "data", "baked")
os.makedirs(OUT, exist_ok=True)
N = 1024  # ~2,6 km par texel sur toute la Lune

FACES = [
    ((0, 0, 1), (1, 0, 0), (0, 1, 0)),
    ((1, 0, 0), (0, 0, -1), (0, 1, 0)),
    ((0, 0, -1), (-1, 0, 0), (0, 1, 0)),
    ((-1, 0, 0), (0, 0, 1), (0, 1, 0)),
    ((0, 1, 0), (1, 0, 0), (0, 0, -1)),
    ((0, -1, 0), (1, 0, 0), (0, 0, 1)),
]

def face_lonlat(f, n):
    F, R, U = [np.array(v, np.float32) for v in FACES[f]]
    i = np.arange(n, dtype=np.float32)
    s = np.tan((-1.0 + 2.0 * i / (n - 1)) * math.pi / 4.0)
    S, T = np.meshgrid(s, s)
    x = F[0] + R[0] * S + U[0] * T
    y = F[1] + R[1] * S + U[1] * T
    z = F[2] + R[2] * S + U[2] * T
    l = np.sqrt(x * x + y * y + z * z)
    return np.degrees(np.arctan2(x, z)), np.degrees(np.arcsin(np.clip(y / l, -1.0, 1.0)))

def sample_eq(img, lon, lat):
    h, w = img.shape[:2]
    px = (lon + 180.0) / 360.0 * w - 0.5
    py = (90.0 - lat) / 180.0 * h - 0.5
    pad = 2
    wrapped = np.concatenate([img[:, -pad:], img, img[:, :pad]], axis=1)
    c = [np.clip(py, 0.0, h - 1.0), np.mod(px + 0.5, w) - 0.5 + pad]
    return ndimage.map_coordinates(wrapped, c, order=1, mode="nearest", prefilter=False, output=np.float32)

print("Chargement LRO LOLA DEM & LROC WAC...")
dem_raw = tifffile.imread(os.path.join(D, "ldem_16_uint.tif"))
# Conversion en mètres par rapport au rayon moyen 1 737 400 m
elev = dem_raw.astype(np.float32) * 0.5 - 10000.0
del dem_raw
print("Élévation min/max (m):", float(elev.min()), float(elev.max()))

col_raw = tifffile.imread(os.path.join(D, "lroc_color_poles_4k.tif")).astype(np.float32)

for f in range(6):
    lon, lat = face_lonlat(f, N)
    # 1. Relief 10-bit sans perte : pas de 20 m sur [-10 000 m .. +10 460 m] -> zéro escalier, léger !
    h = sample_eq(elev, lon, lat)
    q = np.clip(np.round((h + 10000.0) / 20.0), 0, 1023).astype(np.uint16)
    h_rgb = np.dstack([q >> 2, (q & 3) << 6, np.zeros_like(q)]).astype(np.uint8)
    Image.fromarray(h_rgb).save(os.path.join(OUT, f"mh{f}.webp"), "WEBP", lossless=True, quality=100, method=5)

    # 2. Albédo minéral (LROC WAC) — encodage WebP propre
    rgb = np.dstack([np.clip(sample_eq(col_raw[..., c], lon, lat), 0, 255) for c in range(3)]).astype(np.uint8)
    Image.fromarray(rgb).save(os.path.join(OUT, f"ma{f}.webp"), "WEBP", quality=84, method=5)
    print(f"Face lunaire {f} ok (h={int(h.min())}..{int(h.max())} m)")

os.system(f"du -ch {OUT}/mh*.webp {OUT}/ma*.webp | tail -1")
