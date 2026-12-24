"""The sky over Skerryvane: a real sunset turned to twenty minutes after, blue overhead with the last of the warmth along the horizon."""
import numpy as np, bpy, os, sys
from PIL import Image
H_ = os.path.dirname(os.path.abspath(__file__)) + "/.."; n = "industrial_sunset_02_puresky"
i = bpy.data.images.load(f"{H_}/assets/hdri/{n}.hdr"); w, h = i.size; a = np.empty(w * h * 4, np.float32); i.pixels.foreach_get(a); a = a.reshape(h, w, 4)[::-1, :, :3].copy()
y, x = np.unravel_index(a.sum(2).argmax(), (h, w)); print("sun at", x / w, y / h, "median", np.median(a[: h // 2], (0, 1)))
a = np.minimum(a, np.percentile(a, 99.5)); L = a @ np.array([.2126, .7152, .0722], np.float32); L = L / np.median(L[: h // 2]); el = np.clip(1 - np.arange(h) / (h / 2), 0, 1)[:, None]
hue = a / np.maximum(a.mean(2), 1e-5)[..., None]; ramp = lambda t, c: np.stack([np.interp(t, [0, .06, .16, .38, 1], [q[k] for q in c]) for k in range(3)], -1)
base = ramp(el[:, 0], [(.74, .50, .42), (.62, .52, .56), (.30, .43, .68), (.095, .215, .50), (.030, .085, .27)])[:, None, :]
az = np.arange(w) / w; west = np.exp(-(np.minimum(np.abs(az - x / w), 1 - np.abs(az - x / w)) / .16) ** 2)[None, :]  # warm towards where the sun went
base = base * (1 + west[..., None] * np.exp(-el / .13)[..., None] * np.array([.75, .30, -.05])) * (.80 + .20 * west[..., None])
detail = np.clip(L, .35, 2.4)[..., None] ** .55; o = base * detail * (.72 + .28 * hue)
out = np.roll(o, int(round((.5 + .5 - .06 - x / w) * w)), 1)  # u = .5 is Blender's -x? see the test print
low = np.arange(h) > h * .5; out[low] = out[int(h * .5) - 1][None] * np.array([.35, .45, .6]); out = np.concatenate([out, np.ones((h, w, 1), np.float32)], 2)[::-1].astype(np.float32)
q = bpy.data.images.new("dusk", w, h, float_buffer=True); q.pixels.foreach_set(out.ravel()); q.filepath_raw = f"{H_}/art/dusk.hdr"; q.file_format = "HDR"; q.save()
p = out[::-1, :, :3]; Image.fromarray((np.clip(p[::2, ::2], 0, 1) ** (1 / 2.2) * 255).astype("uint8")).save("/tmp/ref/dusk.jpg", quality=90)
