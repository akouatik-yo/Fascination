#!/usr/bin/env python3
"""Cuisson des données : sources brutes (/tmp/d) -> textures compactes (src/data/baked).

Repère (identique à src/core/geo.ts) : Y = pôle Nord, +Z = méridien 0, +X = 90° Est.
Grille : cube équi-angulaire, 6 faces (F,R,U) ; le texel i couvre s = -1 + 2i/(N-1)
(les bords de faces voisines portent donc les mêmes valeurs : aucune couture).
"""
import json, math, os, glob
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from patches import PATCHES, patch_bounds

Image.MAX_IMAGE_PIXELS = None
D = "/tmp/d"
OUT = os.path.join(os.path.dirname(__file__), "..", "src", "data", "baked")
os.makedirs(OUT, exist_ok=True)
NH = 2048   # faces relief / côtes / fleuves / lumières
NM = 1024   # faces matières
HMAX = 11000.0

FACES = [((0,0,1),(1,0,0),(0,1,0)), ((1,0,0),(0,0,-1),(0,1,0)), ((0,0,-1),(-1,0,0),(0,1,0)),
         ((-1,0,0),(0,0,1),(0,1,0)), ((0,1,0),(1,0,0),(0,0,-1)), ((0,-1,0),(1,0,0),(0,0,1))]

def face_lonlat(f, n, margin=0):
    F, R, U = [np.array(v, np.float32) for v in FACES[f]]
    i = np.arange(-margin, n + margin, dtype=np.float32)
    s = np.tan((-1 + 2 * i / (n - 1)) * math.pi / 4)
    S, T = np.meshgrid(s, s)
    x = F[0] + R[0]*S + U[0]*T; y = F[1] + R[1]*S + U[1]*T; z = F[2] + R[2]*S + U[2]*T
    l = np.sqrt(x*x + y*y + z*z)
    return np.degrees(np.arctan2(x, z)), np.degrees(np.arcsin(y / l))

def sample_eq(img, lon, lat, order=1):
    """Échantillonne une grille équirectangulaire (ligne 0 = nord, colonne 0 = 180° O)."""
    h, w = img.shape[:2]
    px = (lon + 180) / 360 * w - 0.5
    py = (90 - lat) / 180 * h - 0.5
    pad = 2
    wrapped = np.concatenate([img[:, -pad:], img, img[:, :pad]], axis=1)
    c = [py, np.mod(px + 0.5, w) - 0.5 + pad]
    return ndimage.map_coordinates(wrapped, c, order=order, mode="nearest", prefilter=False, output=np.float32)

def enc_h(h):
    return np.clip(np.round(128 + 127 * np.sign(h) * np.sqrt(np.abs(h) / HMAX)), 0, 255).astype(np.uint8)

def enc_sdf(mask, scale=16.0):
    """Distance signée en texels : 128 = rivage, >128 = terre."""
    inside = ndimage.distance_transform_edt(mask)
    outside = ndimage.distance_transform_edt(~mask)
    d = np.where(mask, inside - 0.5, -(outside - 0.5))
    return np.clip(np.round(128 + d * scale), 0, 255).astype(np.uint8)

def save(a, name, q=90):
    Image.fromarray(a).save(os.path.join(OUT, name + ".webp"), "WEBP", quality=q, method=5)

# ---------- rasterisation Natural Earth ----------
def rings_of(geom):
    if geom is None: return []
    t, c = geom["type"], geom["coordinates"]
    if t == "Polygon": return [c]
    if t == "MultiPolygon": return c
    return []

def lines_of(geom):
    if geom is None: return []
    t, c = geom["type"], geom["coordinates"]
    if t == "LineString": return [c]
    if t == "MultiLineString": return c
    return []

def load(name):
    return json.load(open(f"{D}/{name}.geojson"))["features"]

def draw_polys(feats, w, h, bounds=(-180, 180, -90, 90), img=None, fill=255, hole=0):
    lon0, lon1, lat0, lat1 = bounds
    img = img or Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(img)
    def P(r): return [((p[0]-lon0)/(lon1-lon0)*w, (lat1-p[1])/(lat1-lat0)*h) for p in r]
    for f in feats:
        for poly in rings_of(f["geometry"]):
            d.polygon(P(poly[0]), fill=fill)
            for r in poly[1:]:
                d.polygon(P(r), fill=hole)
    return img

def draw_lines(feats, w, h, bounds=(-180, 180, -90, 90), maxrank=12, width=1):
    lon0, lon1, lat0, lat1 = bounds
    img = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(img)
    for f in feats:
        if (f["properties"].get("scalerank") or 0) > maxrank: continue
        if f["properties"].get("featurecla", "").startswith("Lake"): continue
        for l in lines_of(f["geometry"]):
            d.line([((p[0]-lon0)/(lon1-lon0)*w, (lat1-p[1])/(lat1-lat0)*h) for p in l], fill=255, width=width)
    return img

land_f = load("ne_10m_land") + load("ne_10m_minor_islands")
lakes_f = load("ne_10m_lakes")
rivers_f = load("ne_10m_rivers_lake_centerlines")
big_lakes = [f for f in lakes_f if (f["properties"].get("scalerank") or 0) <= 5]

# ---------- relief global ----------
def mosaic(z, x0, x1, y0, y1):
    W = (x1 - x0 + 1) * 256; H = (y1 - y0 + 1) * 256
    out = np.zeros((H, W), np.float32)
    n = 2 ** z
    for x in range(x0, x1 + 1):
        for y in range(y0, y1 + 1):
            a = np.asarray(Image.open(f"{D}/terr/{z}_{x % n}_{y}.png").convert("RGB"), np.float32)
            out[(y-y0)*256:(y-y0+1)*256, (x-x0)*256:(x-x0+1)*256] = a[...,0]*256 + a[...,1] + a[...,2]/256 - 32768
    return out

print("mosaïque z5")
def mosaic16(z, x0, x1, y0, y1):
    W = (x1 - x0 + 1) * 256; H = (y1 - y0 + 1) * 256
    out = np.zeros((H, W + 4), np.int16)
    for x in range(x0, x1 + 1):
        for y in range(y0, y1 + 1):
            a = np.asarray(Image.open(f"{D}/terr/{z}_{x}_{y}.png").convert("RGB"), np.int32)
            out[(y-y0)*256:(y-y0+1)*256, (x-x0)*256+2:(x-x0+1)*256+2] = np.clip(a[...,0]*256 + a[...,1] - 32768, -32000, 32000)
    out[:, :2] = out[:, -4:-2]; out[:, -2:] = out[:, 2:4]
    return out
mercW = mosaic16(5, 0, 31, 0, 31)

def read_nc(path):
    from scipy.io import netcdf_file
    f = netcdf_file(path, "r", mmap=False)
    return f.variables["latitude"][:].copy(), f.variables["longitude"][:].copy(), f.variables["altitude"][:].astype(np.float32).copy()
polar = {"south": read_nc(D + "/south.nc"), "north": read_nc(D + "/north.nc")}

def height_at(lon, lat):
    n = mercW.shape[0]
    lr = np.radians(np.clip(lat, -85.0, 85.0))
    px = (lon + 180) / 360 * n - 0.5
    py = (1 - np.arcsinh(np.tan(lr)) / math.pi) / 2 * n - 0.5
    h = ndimage.map_coordinates(mercW, [py, px + 2], order=1, mode="nearest", output=np.float32)
    for key, sign in (("south", -1), ("north", 1)):
        m = sign * lat > 82.5
        if not m.any(): continue
        la, lo, z = polar[key]
        fy = (lat[m] - la[0]) / (la[1] - la[0]); fx = (lon[m] - lo[0]) / (lo[1] - lo[0])
        v = ndimage.map_coordinates(z, [fy, fx], order=1, mode="nearest")
        w = np.clip((sign * lat[m] - 82.5) / 2.0, 0, 1)
        h[m] = h[m] * (1 - w) + v * w
    return h

print("masques globaux")
land_eq = draw_polys(land_f, 8192, 4096)
draw_polys(big_lakes, 8192, 4096, img=land_eq, fill=0, hole=255)
# L'Antarctique de Natural Earth s'arrête à -85/-90 : on ferme le pôle.
land_eq = np.array(land_eq, np.float32) / 255
land_eq[int(4096 * (90 + 84.5) / 180):, :] = 1
riv_major = np.array(draw_lines(rivers_f, 8192, 4096, maxrank=4), np.float32) / 255
riv_minor = np.array(draw_lines(rivers_f, 8192, 4096, maxrank=7), np.float32) / 255

def lights8(im):
    a = np.asarray(im)
    out = np.zeros(a.shape[:2], np.uint8)
    for y in range(0, a.shape[0], 256):
        c = a[y:y+256].astype(np.float32)
        out[y:y+256] = np.clip((c[...,0] - np.maximum(c[...,2]-c[...,0], 0)*0.8 - 22) / 190, 0, 1) * 255
    return out
lum = lights8(Image.open(D + "/night.jpg").convert("RGB").resize((8192, 4096), Image.LANCZOS))
lum[int(4096 * (90 + 60) / 180):, :] = 0

M = 12
SKIP = os.environ.get("SKIP_FACES") == "1"
for f in range(0 if not SKIP else 6, 6):
    print("face", f)
    lon, lat = face_lonlat(f, NH)
    save(enc_h(height_at(lon, lat)), f"h{f}", 90)
    save((np.clip(sample_eq(lum, lon, lat) / 255, 0, 1) ** 0.8 * 255).astype(np.uint8), f"l{f}", 82)
    lonm, latm = face_lonlat(f, NH, M)
    land = sample_eq(land_eq, lonm, latm) > 0.5
    save(enc_sdf(land)[M:-M, M:-M], f"c{f}", 90)
    def river_dist(src):
        m = sample_eq(src, lonm, latm) > 0.22
        return ndimage.distance_transform_edt(~m) if m.any() else np.full(m.shape, 99.0)
    dr = np.minimum(river_dist(riv_major), river_dist(riv_minor) + 0.45)
    save(np.clip(255 - dr * 64, 0, 255).astype(np.uint8)[M:-M, M:-M], f"r{f}", 88)

# ---------- matières ----------
import gc; del riv_major, riv_minor, lum; gc.collect()
print("matières")
kg = np.asarray(Image.open(D + "/kgc/kgcpy/kmz_int_reshape.png"), np.uint8)
kg_small = kg[::4, ::4]  # ~12 km
# remplit l'océan par le climat terrestre le plus proche (évite les liserés côtiers)
oc = kg_small == 32
idx = ndimage.distance_transform_edt(oc, return_distances=False, return_indices=True)
kgf = kg_small[tuple(idx)]

def cls(ids): return np.isin(kgf, ids).astype(np.float32)
def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def soft(a, s=1.6): return ndimage.gaussian_filter(a, s, mode=("nearest", "wrap"))

trop_k = soft(cls([1,2,3,4]), 3); humid_sub = soft(cls([9,15,16,17]), 3)
cont_k = soft(cls(list(range(18,30))), 3); boreal_k = soft(cls([20,21,24,25,28,29,11,31,14]), 3)
temp_k = soft(cls([9,10,11,12,13,18,19,22,23,26,27]), 3)
steppe_k = soft(cls([5,6]), 2); desert_k = soft(cls([7,8]), 2); sav_k = soft(cls([3,4,12,13,15]), 2)
ice_k = soft(cls([30]), 2); tundra_k = soft(cls([31]), 2)
H_, W_ = kgf.shape
glon = (np.arange(W_) + 0.5) / W_ * 360 - 180
glat = 90 - (np.arange(H_) + 0.5) / H_ * 180
GLON, GLAT = np.meshgrid(glon.astype(np.float32), glat.astype(np.float32))
def bm(name):
    a = np.asarray(Image.open(f"{D}/{name}.jpg").convert("RGB"), np.float32)
    landm = sample_eq(land_eq, GLON_bm, GLAT_bm) > 0.5
    i = ndimage.distance_transform_edt(~landm, return_distances=False, return_indices=True)
    a = a[i[0], i[1]]
    return np.stack([sample_eq(a[...,c], GLON, GLAT) for c in range(3)], -1)
_w, _h = 5400, 2700
GLON_bm, GLAT_bm = np.meshgrid(((np.arange(_w)+0.5)/_w*360-180).astype(np.float32), (90-(np.arange(_h)+0.5)/_h*180).astype(np.float32))
jan = bm("bm01"); gc.collect(); jul = bm("bm07"); gc.collect()

def snowiness(a):
    mn = a.min(-1); mx = a.max(-1)
    return smooth(mn, 105, 205) * (1 - smooth(mx - mn, 35, 80))
sj, sl = snowiness(jan), snowiness(jul)
# couleur « sans neige » : on prend le mois le moins enneigé
col = np.where((sj < sl)[..., None], jan, jul) * 0.65 + (jan + jul) * 0.175
r, g, b = col[...,0], col[...,1], col[...,2]
L = 0.3*r + 0.6*g + 0.1*b
green = smooth(g - r, -8, 12)
forest = smooth(L, 92, 48) * np.clip(0.35 + green, 0, 1)
forest = np.clip(forest * (1 - desert_k) * (1 - ice_k), 0, 1)
tropW = np.clip(trop_k + humid_sub * smooth(30 - np.abs(GLAT), 0, 8), 0, 1)
conW = np.clip(boreal_k + 0.35 * cont_k * smooth(np.abs(GLAT), 45, 58), 0, 1) * (1 - tropW)
F_trop = forest * tropW; F_con = forest * conW; F_temp = forest * np.clip(1 - tropW - conW, 0, 1)
bright = smooth(L, 100, 160)
sand = np.clip(desert_k * (0.25 + 0.75*bright) + steppe_k * bright * 0.5, 0, 1)
grass = np.clip((steppe_k*0.85 + sav_k*0.8 + temp_k*0.75 + tundra_k*0.45 + trop_k*0.5 + cont_k*0.6) *
                (1 - forest) * (1 - sand) * (0.55 + 0.45*smooth(g - b, 5, 30)), 0, 1)
glac = np.array(draw_polys(load("ne_10m_glaciated_areas") + load("ne_10m_antarctic_ice_shelves_polys"), W_, H_), np.float32) / 255
ice = np.clip(np.maximum(glac, ice_k), 0, 1)
ice[GLAT < -62] = np.maximum(ice[GLAT < -62], 0.97)
red = smooth(r - b, 25, 100)
layers = [F_trop, F_con, F_temp, grass, sand, ice, sj, sl, red]
layers = [soft(x.astype(np.float32), 0.7) for x in layers]
for f in range(0 if os.environ.get("SKIP_MATS") != "1" else 6, 6):
    lon, lat = face_lonlat(f, NM)
    sheet = np.zeros((NM*3, NM*3), np.uint8)
    for k, lay in enumerate(layers):
        sheet[(k//3)*NM:(k//3+1)*NM, (k%3)*NM:(k%3+1)*NM] = np.clip(sample_eq(lay, lon, lat)*255, 0, 255).astype(np.uint8)
    save(sheet, f"m{f}", 84)

# ---------- encarts régionaux ----------
print("encarts")
del land_eq, mercW, kg, kgf, kg_small, jan, jul, col, layers, glac, ice, GLON, GLAT, GLON_bm, GLAT_bm; gc.collect()
lf = lights8(Image.open(D + "/night.jpg").convert("RGB"))
PN = 1024
meta = []
for k, p in enumerate(PATCHES):
    lat0, lat1, lon0, lon1 = patch_bounds(p)
    bounds = (lon0, lon1, lat0, lat1)
    LON, LAT = np.meshgrid((lon0 + (np.arange(PN)+0.5)/PN*(lon1-lon0)).astype(np.float32),
                           (lat1 - (np.arange(PN)+0.5)/PN*(lat1-lat0)).astype(np.float32))
    n = 256
    def ty(la): return int((1 - math.asinh(math.tan(math.radians(la))) / math.pi) / 2 * n)
    x0, x1 = int((lon0+180)/360*n), int((lon1+180)/360*n)
    y0, y1 = ty(lat1), ty(lat0)
    mz = mosaic(8, x0, x1, y0, y1)
    px = ((LON + 180)/360*n - x0)*256 - 0.5
    py = ((1 - np.arcsinh(np.tan(np.radians(LAT)))/math.pi)/2*n - y0)*256 - 0.5
    h = ndimage.map_coordinates(mz, [py, px], order=1, mode="nearest")
    im = draw_polys(land_f, PN*2, PN*2, bounds)
    draw_polys(lakes_f, PN*2, PN*2, bounds, img=im, fill=0, hole=255)
    # détroits plus étroits qu'un texel : creusés à la main (tracés approximatifs, largeur élargie)
    STRAITS = [[(29.15,41.25),(29.11,41.19),(29.05,41.17),(29.07,41.12),(29.04,41.09),(29.06,41.06),(29.00,41.03),(28.99,40.98)],
               [(26.14,39.99),(26.30,40.06),(26.40,40.15),(26.40,40.20),(26.55,40.28),(26.68,40.40),(26.80,40.45)]]
    cut = Image.new("L", (PN, PN), 0); dc = ImageDraw.Draw(cut)
    for st in STRAITS:
        dc.line([((x-lon0)/(lon1-lon0)*PN, (lat1-y)/(lat1-lat0)*PN) for x, y in st], fill=255, width=3, joint="curve")
    cut = np.asarray(cut) > 127
    land = (np.asarray(im.resize((PN, PN), Image.BOX)) > 127) & ~cut
    h[cut] = np.minimum(h[cut], -40)
    rv = np.asarray(draw_lines(rivers_f, PN, PN, bounds, maxrank=9)) > 0
    dr = ndimage.distance_transform_edt(~rv) if rv.any() else np.full((PN,PN), 99.0)
    hh, ww = lf.shape
    lights = ndimage.map_coordinates(lf, [(90-LAT)/180*hh-0.5, (LON+180)/360*ww-0.5], order=1, mode="wrap", output=np.float32) / 255
    sheet = np.zeros((PN*2, PN*2), np.uint8)
    # relief des encarts : 16 bits sans perte (pas de 8 m) — c'est là que l'on plonge
    q = np.clip(np.round(h / 8.0) + 2048, 0, 4095).astype(np.uint16)
    Image.fromarray(np.dstack([q >> 4, (q & 15) << 4, np.zeros_like(q)]).astype(np.uint8)).save(
        os.path.join(OUT, f"e{k:02d}.webp"), "WEBP", lossless=True, quality=100, method=4)
    sheet[:PN,PN:] = enc_sdf(land)
    sheet[PN:,:PN] = np.clip(255 - dr*64, 0, 255).astype(np.uint8)
    sheet[PN:,PN:] = (np.clip(lights**0.8, 0, 1)*255).astype(np.uint8)
    save(sheet, f"p{k:02d}", 88)
    meta.append(dict(id=p[0], lat0=lat0, lat1=lat1, lon0=lon0, lon1=lon1))
    print(p[0], int(h.min()), int(h.max()))
json.dump(meta, open(OUT + "/patches.json", "w"))
os.system(f"du -sh {OUT}")
