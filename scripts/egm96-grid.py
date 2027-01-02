"""Builds public/egm96-1deg.bin, the geoid the Google landscape mode needs (T27).

Source: EGM96 15' grid of the US National Geospatial-Intelligence Agency (NGA), public
domain, as distributed by PROJ-data: https://cdn.proj.org/us_nga_egm96_15.tif

Output: 181 rows (latitude 90 to -90) x 360 columns (longitude -180 to 179), every
degree, as little-endian int16 in decimetres. Over Europe, bilinear interpolation of this
grid is within 0.29 m of the 15' grid on average (99 % within 1.8 m).

Usage: python3 scripts/egm96-grid.py <us_nga_egm96_15.tif> public/egm96-1deg.bin
Needs Pillow and NumPy. The download is not kept in the repo.
"""
import sys

import numpy as np
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
grid = np.array(Image.open(src), dtype=np.float64)  # 721 x 1440, 0.25 degrees, from -180, 90
assert grid.shape == (721, 1440), grid.shape
coarse = grid[::4, ::4]  # 181 x 360, every degree
assert coarse.shape == (181, 360), coarse.shape
np.round(coarse * 10).astype("<i2").tofile(out)
print(out, coarse.size, "values")
