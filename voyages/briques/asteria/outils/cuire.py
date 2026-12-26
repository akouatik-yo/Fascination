#!/usr/bin/env python3
"""Cuisson des donnees pour GLOBE.terrain (asteria-globe.js).

Usage (depuis un autre script) :
    import sys; sys.path.insert(0, ".../systeme/P1"); import cuire
    faces = cuire.monde(hauteurs=alt, couleurs=rgb, n=1024, q=82)      # alt : grille plate carree en METRES ou None
    cuire.ecrire("asteria-roches-donnees-mars.js", "mars", faces)      # -> GLOBE.donnees.mars = {...}

Grilles d'entree : plate carree, ligne 0 = pole Nord, colonne 0 = `ouest` (180 O par defaut ; donner ouest=0 pour une
carte qui commence a 0 E). alt : float32/int16 [H, W] ; rgb : uint8 [H, W, 3] ; masque : uint8 [H, W] facultatif.
Repere du terrain : +Y pole Nord, +Z longitude 0, +X 90 E. Cube gnomonique, faces dans l'ordre WebGL (+X -X +Y -Y +Z -Z).
Relief : une base reduite 8 fois, 16 bits sans perte, plus un reste sur 8 bits (racine signee), compresse : fin et leger.
"""
import base64, io, json, math
import numpy as np
from PIL import Image
from scipy import ndimage

MARGE = 16
# (direction, sens des colonnes, sens des lignes) : convention des textures cubiques
CF = [((1,0,0),(0,0,-1),(0,-1,0)), ((-1,0,0),(0,0,1),(0,-1,0)), ((0,1,0),(1,0,0),(0,0,1)),
      ((0,-1,0),(1,0,0),(0,0,-1)), ((0,0,1),(1,0,0),(0,-1,0)), ((0,0,-1),(-1,0,0),(0,-1,0))]

def face_lonlat(f, n, m=0):
    F, C, L = [np.array(v, np.float64) for v in CF[f]]
    a = (np.arange(-m, n + m) + 0.5) / n * 2 - 1
    S, T = np.meshgrid(a, a)
    x, y, z = [F[k] + C[k]*S + L[k]*T for k in range(3)]
    return (np.degrees(np.arctan2(x, z)).astype(np.float32), np.degrees(np.arctan2(y, np.hypot(x, z))).astype(np.float32))

def lire(img, lon, lat, ouest=-180.0, ordre=1):
    """Echantillonne une grille plate carree complete."""
    h, w = img.shape[:2]
    px = np.mod((lon - ouest) / 360.0 * w - 0.5, w) + 2
    py = np.clip((90 - lat) / 180.0 * h - 0.5, 0, h - 1)
    un = lambda a: ndimage.map_coordinates(np.concatenate([a[:, -2:], a, a[:, :3]], 1).astype(np.float32), [py, px], order=ordre, mode="nearest", prefilter=ordre > 1)
    return un(img) if img.ndim == 2 else np.stack([un(img[..., c]) for c in range(img.shape[2])], -1)

def reduire(img, n):
    """Ramene une grille trop fine a environ 1,3 fois la finesse d'une face de n points (evite le crenelage)."""
    k = max(1, int(img.shape[1] / (n * 4 * 1.3)))
    if k == 1: return img
    h, w = img.shape[0] // k * k, img.shape[1] // k * k
    a = img[:h, :w]
    s = np.zeros((h // k, w // k) + img.shape[2:], np.float32)
    for j in range(k):
        for i in range(k): s += a[j::k, i::k]
    return s / (k * k)

def b64(a, **o):
    f = io.BytesIO(); Image.fromarray(a).save(f, "WEBP", method=5, **o)
    return base64.b64encode(f.getvalue()).decode()

def agrandir8(b, N):
    i = np.clip((np.arange(N) + 0.5) / 8 - 0.5, 0, b.shape[0] - 1)
    j = np.minimum(i.astype(int), b.shape[0] - 2); f = (i - j).astype(np.float32)
    r = b[j] * (1 - f)[:, None] + b[j + 1] * f[:, None]
    return r[:, j] * (1 - f)[None] + r[:, j + 1] * f[None]

def relief(h, q=80):
    """h carre, cote multiple de 8, en metres -> {b, r, a, z0, pas}"""
    N = h.shape[0]; h = h.astype(np.float32)
    b = h.reshape(N // 8, 8, N // 8, 8).mean((1, 3))
    z0 = math.floor(float(b.min())); pas = max(1e-3, (float(b.max()) - z0) / 65535)
    k = np.round((b - z0) / pas).astype(np.uint16)
    r = h - agrandir8(k.astype(np.float32) * np.float32(pas) + z0, N)
    A = max(1e-3, float(np.abs(r).max()))
    r8 = np.clip(np.round(128 + 127 * np.sign(r) * np.sqrt(np.abs(r) / A)), 0, 255).astype(np.uint8)
    rg = np.dstack([k >> 8, k & 255, np.zeros_like(k)]).astype(np.uint8)
    return dict(b=b64(rg, lossless=True, quality=100), r=b64(np.dstack([r8]*3), quality=q), a=round(A, 3), z0=z0, pas=pas)

u8 = lambda a: np.clip(np.round(a), 0, 255).astype(np.uint8)
gris = lambda a: np.dstack([a] * 3)

def monde(hauteurs=None, couleurs=None, masque=None, n=1024, nc=None, q=82, qh=80, ouest=-180.0, couches=None):
    """couches : {nom: (grille uint8, cote, qualite)} -> cartes grises supplementaires (uniformes samplerCube)."""
    nc = nc or n
    d = dict(n=n, nc=nc, marge=MARGE, faces=[])
    H = reduire(hauteurs, n) if hauteurs is not None else None
    C = reduire(couleurs, nc) if couleurs is not None else None
    M = reduire(masque, nc) if masque is not None else None
    X = {k: (reduire(v[0], v[1]), v[1], v[2]) for k, v in (couches or {}).items()}
    for f in range(6):
        o = {}
        if H is not None: o["h"] = relief(lire(H, *face_lonlat(f, n, MARGE), ouest), qh)
        lon, lat = face_lonlat(f, nc)
        if C is not None: o["c"] = b64(u8(lire(C, lon, lat, ouest)), quality=q)
        if M is not None: o["m"] = b64(gris(u8(lire(M, lon, lat, ouest))), quality=q)
        for k, (g, cote, qx) in X.items():
            o.setdefault("x", {})[k] = b64(gris(u8(lire(g, *face_lonlat(f, cote), ouest))), quality=qx)
        d["faces"].append(o)
    if X: d["nx"] = {k: v[1] for k, v in X.items()}
    return d

def encart(nom, lat0, lat1, lon0, lon1, h, rgb, masque=None, q=82, qh=80):
    """Region fine. h [n, n] metres (n multiple de 8), rgb [n, n, 3], ligne 0 = nord ; rectangle en degres (-180..180)."""
    e = dict(id=nom, lat0=lat0, lat1=lat1, lon0=lon0, lon1=lon1, n=h.shape[0], h=relief(h, qh), c=b64(rgb, quality=q))
    if masque is not None: e["m"] = b64(gris(masque), quality=q)
    return e

def ecrire(chemin, nom, d, note=""):
    t = "/* " + (note or "Donnees de " + nom) + " (cuites par cuire.py ; format : en-tete d'asteria-globe.js) */\n"
    k = json.dumps(nom)
    t += "GLOBE.donnees[" + k + "] = Object.assign(GLOBE.donnees[" + k + "] || {}, " + json.dumps(d, separators=(",", ":")) + ");\n"
    open(chemin, "w").write(t)
    print(chemin, round(len(t) / 1e6, 2), "Mo")
