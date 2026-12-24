"""The sky over Skerryvane: the clouds of a real afternoon on a cleaner blue, turned so the sun is where the lamp in tower.py is."""
import numpy as np, bpy, os, math
from PIL import Image
H_ = os.path.dirname(os.path.abspath(__file__)) + "/.."; f = f"{H_}/assets/hdri/kloofendal_38d_partly_cloudy_puresky.hdr"  # Poly Haven, 4k
i = bpy.data.images.load(f); w, h = i.size; a = np.empty(w * h * 4, np.float32); i.pixels.foreach_get(a); a = a.reshape(h, w, 4)[::-1, :, :3].copy()
y, x = np.unravel_index(a.sum(2).argmax(), (h, w)); S = np.array([-.76, -.65, .70]); S /= np.linalg.norm(S)
at = lambda x, y: (.5 - math.atan2(y, x) / (2 * math.pi)) % 1
a = np.roll(a, int(round((at(S[0], S[1]) - x / w) * w)), 1); step = lambda e0, e1, t: (lambda k: k * k * (3 - 2 * k))(np.clip((t - e0) / (e1 - e0), 0, 1))
el = (90 - 180 * (np.arange(h) + .5) / h)[:, None] * math.pi / 180; az = -(((np.arange(w) + .5) / w) - .5)[None, :] * 2 * math.pi
d = np.stack([np.cos(el) * np.cos(az), np.cos(el) * np.sin(az), np.sin(el) * np.ones_like(az)], -1); up = np.maximum(d[..., 2:], .004)
mix = lambda p, q, t: p + (q - p) * t; c = lambda *q: np.array(q, np.float32)
g = mix(c(.50, .98, 1.70), c(.08, .46, 1.75), 1 - np.exp(-up * 5)); g = mix(g, c(.012, .19, 1.15), step(.15, 1, up))
L = a.mean(2, keepdims=True); L = L / np.median(L[: h // 2]); cloud = (step(.84, 1.10, a[..., :1] / np.maximum(a[..., 2:], .01)) * step(.03, .16, up)) ** 1.35
to = np.maximum(d @ S, 0)[..., None]
o = mix(g, c(1.95, 1.98, 2.02) * (.72 + .28 * step(.6, 2.2, L)), cloud * .86) + c(1, .9, .7) * (.22 * to ** 6 + 1.6 * to ** 90)
o = np.where(d[..., 2:] < 0, o[int(h * .497)][None] * c(.35, .5, .6), o).astype(np.float32); print("median", np.median(o[: h // 2], (0, 1)), "top", o.max())
q = bpy.data.images.new("day", w, h, float_buffer=True); q.pixels.foreach_set(np.concatenate([o, np.ones((h, w, 1), np.float32)], 2)[::-1].ravel()); q.filepath_raw = f"{H_}/art/day.hdr"; q.file_format = "HDR"; q.save()
Image.fromarray(((np.clip(o / 4, 0, 1) ** (1 / 2.2)) * 255 + np.random.uniform(0, 1, o.shape)).clip(0, 255).astype("uint8")).save(f"{H_}/art/day.png")  # what the page shows. Blender's own file comes out paler, which is fine for light but dull to look at
