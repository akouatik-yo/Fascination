#!/usr/bin/env python3
"""Recuit la face antarctique (h5) : ETOPO1 « surface de la glace » au sud de 78° S, fondu jusqu'à 72° S."""
import math, urllib.request, os
import numpy as np
from PIL import Image
from scipy import ndimage
from scipy.io import netcdf_file
exec(open(os.path.join(os.path.dirname(__file__), "bake.py")).read().split("def sample_eq")[0])
url = "https://coastwatch.pfeg.noaa.gov/erddap/griddap/etopo180.nc?altitude%5B(-90):5:(-70)%5D%5B(-180):5:(180)%5D"
if not os.path.exists(D + "/south2.nc"):
    urllib.request.urlretrieve(url, D + "/south2.nc")
f = netcdf_file(D + "/south2.nc", "r", mmap=False)
la, lo, z = f.variables["latitude"][:].copy(), f.variables["longitude"][:].copy(), f.variables["altitude"][:].astype(np.float32).copy()
old = np.asarray(Image.open(OUT + "/h5.webp").convert("L"), np.float32)
lon, lat = face_lonlat(5, NH)
v = ndimage.map_coordinates(z, [(lat - la[0]) / (la[1] - la[0]), (lon - lo[0]) / (lo[1] - lo[0])], order=1, mode="nearest")
e = 128 + 127 * np.sign(v) * np.sqrt(np.abs(v) / HMAX)
w = np.clip((-lat - 72) / 6, 0, 1)
Image.fromarray(np.clip(np.round(old * (1 - w) + e * w), 0, 255).astype(np.uint8)).save(OUT + "/h5.webp", "WEBP", quality=90, method=5)
print("ok", z.shape)
