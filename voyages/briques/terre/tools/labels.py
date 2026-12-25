#!/usr/bin/env python3
"""Noms en français depuis Natural Earth -> src/data/baked/labels.json  [nom, lat, lon, rang, type]."""
import json, os
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

D = "/tmp/d"
OUT = os.path.join(os.path.dirname(__file__), "..", "src", "data", "baked", "labels.json")
W, H = 1440, 720

def anchor(geom):
    """Point le plus « intérieur » d'un polygone (pour poser l'étiquette)."""
    polys = [geom["coordinates"]] if geom["type"] == "Polygon" else geom["coordinates"]
    im = Image.new("L", (W, H), 0); d = ImageDraw.Draw(im)
    for p in polys:
        d.polygon([((x + 180) * 4, (90 - y) * 4) for x, y in p[0]], fill=1)
    a = np.pad(np.array(im), ((1, 1), (1, 1)))
    if a.max() == 0:
        x, y = polys[0][0][0]; return y, x
    dist = ndimage.distance_transform_edt(a)[1:-1, 1:-1]
    j, i = np.unravel_index(dist.argmax(), dist.shape)
    return 90 - (j + .5) / 4, (i + .5) / 4 - 180

def load(n): return json.load(open(f"{D}/{n}.geojson"))["features"]
def prop(p, k): return p[k] if p.get(k) is not None else p.get(k.upper())
out = []
seen = set()
for f in load("ne_50m_geography_marine_polys"):
    p = f["properties"]; n = prop(p, "name_fr") or prop(p, "name"); r = prop(p, "scalerank"); r = 9 if r is None else r
    if not n or r > 3 or n in seen: continue
    seen.add(n); la, lo = anchor(f["geometry"])
    out.append([n, round(la, 2), round(lo, 2), int(r), "mer"])
for f in load("ne_10m_geography_regions_polys"):
    p = f["properties"]; n = prop(p, "name_fr") or prop(p, "name"); r = prop(p, "scalerank"); r = 9 if r is None else r
    cla = prop(p, "featurecla")
    if not n or n in seen or r > 5 or cla not in ("Range/mtn", "Desert", "Plateau", "Island group"): continue
    seen.add(n); la, lo = anchor(f["geometry"])
    out.append([n, round(la, 2), round(lo, 2), int(r), {"Range/mtn": "mont", "Island group": "iles"}.get(cla, "region")])
cities = []
for f in load("ne_10m_populated_places"):
    p = f["properties"]; n = prop(p, "name_fr") or prop(p, "name")
    pop = prop(p, "pop_max") or 0; r = prop(p, "scalerank"); r = 9 if r is None else r
    if r <= 6 or pop > 700000 or n in ("Nice", "Monaco", "Gibraltar", "Tanger", "Hilo", "Katmandou"):
        x, y = f["geometry"]["coordinates"]
        cities.append([n, round(y, 2), round(x, 2), int(r), "ville", pop])
cities.sort(key=lambda c: (c[3], -c[5]))
out += [c[:5] for c in cities[:900]]
have = {o[0] for o in out}
for c in cities[900:]:
    if c[0] in ("Nice", "Monaco", "Gibraltar", "Tanger", "Hilo", "Katmandou") and c[0] not in have: out.append(c[:5])
for n, la, lo, r, t in [("Alpes", 46.3, 9.8, 1, "mont"), ("Cordillère des Andes", -22, -68, 1, "mont"), ("Himalaya", 28.6, 84, 1, "mont"),
    ("Vallée du Grand Rift", -1.0, 36.0, 1, "mont"), ("Hawaï", 19.9, -155.9, 1, "iles"), ("Everest · 8 849 m", 27.99, 86.93, 5, "sommet"),
    ("Mont Blanc · 4 806 m", 45.83, 6.86, 5, "sommet"), ("Aconcagua · 6 961 m", -32.65, -70.01, 5, "sommet"),
    ("Kilimandjaro · 5 895 m", -3.07, 37.35, 4, "sommet"), ("Mont Fuji · 3 776 m", 35.36, 138.73, 5, "sommet"), ("Mauna Kea · 4 207 m", 19.82, -155.47, 5, "sommet")]:
    out = [o for o in out if o[0] != n]
    out.append([n, la, lo, r, t])
json.dump(out, open(OUT, "w"), ensure_ascii=False, separators=(",", ":"))
print(len(out), os.path.getsize(OUT))
for o in out:
    if o[4] in ("mer",) and o[3] == 0: print(o)
