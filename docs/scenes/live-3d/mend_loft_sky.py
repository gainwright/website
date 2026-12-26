"""The loft street's sky, touched up in place after the bake: its field trees brought right down, so none looms over the
roofs as a smear, and a cleaner blue between the clouds. Run it once on a freshly packed sky:
    python3 mend_loft_sky.py public/scenes/loft/tex/sky.webp public/scenes/loft/half/sky.webp
"""
import sys

import numpy as np
from PIL import Image

for path in sys.argv[1:]:
    a = np.asarray(Image.open(path).convert("RGB")).astype(np.float32)
    h, w = a.shape[:2]
    mid = h // 2
    # Heights above the horizon, in rows of a picture 800 high. Low things are pressed to a third, and the sky above eases back to its own place.
    el = (mid - 1 - np.arange(mid)) * 800 / h
    src = np.interp(el, [0, 20, 200, 400], [0, 60, 214, 400]) * h / 800
    row = np.clip(mid - 1 - src, 0, mid - 1)
    lo = np.floor(row).astype(int)
    t = (row - lo)[:, None, None]
    up = a[lo] * (1 - t) + a[np.minimum(lo + 1, mid - 1)] * t
    # Only what is bluer than it is green is sky; clouds are nearly grey and keep their colour.
    blue = np.clip((up[..., 2] - up[..., 1]) / 14, 0, 1)[..., None] * np.clip((el - 8) / 30, 0, 1)[:, None, None]
    grey = up.mean(2, keepdims=True)
    up = up + blue * ((grey + (up - grey) * 1.5) * np.array([0.95, 1.02, 1.09], np.float32) - up)
    a[:mid] = np.clip(up, 0, 255)
    Image.fromarray(a.round().astype(np.uint8)).save(path, quality=90, method=6)
