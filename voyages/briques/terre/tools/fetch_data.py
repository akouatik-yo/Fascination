#!/usr/bin/env python3
"""Télécharge les données sources (licences libres / domaine public) dans /tmp/d."""
import os, math, subprocess, concurrent.futures as cf, urllib.request, time
from patches import PATCHES, patch_bounds

D = "/tmp/d"
NE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/"
NASA = "https://assets.science.nasa.gov/content/dam/science/esd/eo/images/"

def get(url, path):
    if os.path.exists(path) and os.path.getsize(path) > 0:
        return
    for i in range(5):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "diorama-build/1.0"})
            with urllib.request.urlopen(req, timeout=60) as r:
                data = r.read()
            with open(path, "wb") as f:
                f.write(data)
            return
        except Exception as e:
            err = e
            time.sleep(1 + i)
    print("ECHEC", url, err)

def tile_range(z, lat0, lat1, lon0, lon1):
    n = 2 ** z
    def ty(lat):
        lat = max(-85.05, min(85.05, lat))
        return int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n)
    x0 = int((lon0 + 180) / 360 * n); x1 = int((lon1 + 180) / 360 * n)
    return [(z, x % n, y) for x in range(x0, x1 + 1) for y in range(ty(lat1), ty(lat0) + 1)]

jobs = []
os.makedirs(D + "/terr", exist_ok=True)
tiles = [(5, x, y) for x in range(32) for y in range(32)]
for p in PATCHES:
    tiles += tile_range(8, *patch_bounds(p))
for z, x, y in tiles:
    jobs.append((f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png", f"{D}/terr/{z}_{x}_{y}.png"))
for name in ["ne_10m_land", "ne_10m_minor_islands", "ne_10m_lakes", "ne_10m_rivers_lake_centerlines",
             "ne_10m_glaciated_areas", "ne_10m_antarctic_ice_shelves_polys", "ne_10m_populated_places_simple",
             "ne_10m_populated_places", "ne_50m_geography_marine_polys", "ne_50m_geography_regions_polys",
             "ne_10m_geography_regions_polys"]:
    jobs.append((NE + name + ".geojson", f"{D}/{name}.geojson"))
jobs.append((NASA + "imagerecords/144000/144898/BlackMarble_2016_3km.jpg", D + "/night.jpg"))
for m, mm in [("january", "01"), ("july", "07")]:
    jobs.append((NASA + f"bmng/bmng-base/{m}/world.2004{mm}.3x5400x2700.jpg", f"{D}/bm{mm}.jpg"))
for lat0, lat1, n in [(-90, -82, "south"), (82, 90, "north")]:
    jobs.append((f"https://coastwatch.pfeg.noaa.gov/erddap/griddap/etopo180.nc?altitude%5B({lat0}):10:({lat1})%5D%5B(-180):10:(180)%5D", f"{D}/{n}.nc"))

print(len(jobs), "fichiers")
with cf.ThreadPoolExecutor(24) as ex:
    list(ex.map(lambda j: get(*j), jobs))
print("fini")
subprocess.run(["du", "-sh", D])
