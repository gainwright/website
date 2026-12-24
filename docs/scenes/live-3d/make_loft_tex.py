"""Surfaces for the lofts that aren't straight from the library: London stock brick, grey concrete tiles and standing seam zinc."""
import os, shutil, numpy as np; from PIL import Image, ImageEnhance, ImageFilter
T = os.path.dirname(os.path.abspath(__file__)) + "/../assets/tex"
def rd(n): return np.asarray(Image.open(f"{T}/{n}_col.jpg").convert("RGB"), np.float32) / 255
def wr(n, a, src=None):
    Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).save(f"{T}/{n}_col.jpg", quality=93)
    if src: [shutil.copy(f"{T}/{src}_{k}.jpg", f"{T}/{n}_{k}.jpg") for k in ("nor", "rough")]
# stock brick: the shape of a real red one, in yellows and browns that differ from brick to brick
a = rd("red_brick"); y = a.mean(2, keepdims=True); mortar = np.clip((a[..., 1:2] / np.maximum(a[..., :1], .01) - .62) / .2, 0, 1); c = y / y.mean() * np.array([.60, .49, .33]); wr("stock", c * (1 - mortar) + y * np.array([1.12, 1.06, .95]) * mortar, "red_brick")
# plain clay tiles, a little browner than the photograph
a = rd("clay_roof_tiles_03"); y = a.mean(2, keepdims=True); wr("clay", (a * .72 + y * .28) * np.array([1.0, .98, .98]), "clay_roof_tiles_03")
wr("concrete_tile", (a * .1 + y * .9) * np.array([1.12, 1.08, 1.04]), "clay_roof_tiles_03")
a = rd("grey_roof_tiles_02"); y = a.mean(2, keepdims=True); wr("slate", a * .75 + y * .25 * np.array([.97, 1, 1.06]), "grey_roof_tiles_02")
# zinc: one seam every tile (.43 m), a soft patina
n = 1024; g = np.random.default_rng(3); p = np.asarray(Image.fromarray((g.random((24, 24)) * 255).astype(np.uint8)).resize((n, n), 3), np.float32) / 255; col = .47 + .07 * (p - .5) + g.normal(0, .006, (n, n)); x = (np.arange(n) + .5) / n; seam = np.exp(-((x - .5) / .018) ** 2); col = col - .06 * np.exp(-((x - .535) / .02) ** 2)[None] + .10 * seam[None]
wr("zinc_seam", np.stack([col * .97, col, col * 1.03], 2)); dx = -np.gradient(seam, 1 / n) * .05; no = np.stack([np.broadcast_to(dx, (n, n)), np.zeros((n, n)), np.ones((n, n))], 2); no /= np.linalg.norm(no, axis=2, keepdims=True)
Image.fromarray(((no * .5 + .5) * 255).astype(np.uint8)).save(f"{T}/zinc_seam_nor.jpg", quality=95); Image.fromarray((np.clip(.52 + .12 * (p - .5), 0, 1) * 255).astype(np.uint8)).save(f"{T}/zinc_seam_rough.jpg", quality=92)
