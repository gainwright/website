"""A fresh blue sky with small clouds, its sun at 47 degrees, over a low line of trees."""
import numpy as np, bpy, math, os, urllib.request
H = os.path.dirname(os.path.abspath(__file__)) + "/.."; f = f"{H}/assets/hdri/cloud48.hdr"
if not os.path.exists(f): open(f, "wb").write(urllib.request.urlopen(urllib.request.Request("https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/4k/kloofendal_48d_partly_cloudy_puresky_4k.hdr", headers={"User-Agent": "curl/8"})).read())
def rd(p): i = bpy.data.images.load(p); w, h = i.size; a = np.empty(w * h * 4, np.float32); i.pixels.foreach_get(a); return a.reshape(h, w, 4)[::-1, :, :3].copy()
c, g = rd(f), rd(f"{H}/assets/hdri/noon_grass.hdr"); h, w = c.shape[:2]; y, x = np.unravel_index(c.sum(2).argmax(), (h, w)); print("sun", x / w, 90 - 180 * y / h)
az = math.radians(238); u = (.5 - math.atan2(math.cos(az), math.sin(az)) / (2 * math.pi)) % 1; c = np.roll(c, int(round((u - x / w) * w)), 1); c = np.minimum(c, 5.0); up = c[:h // 2]; print("median", np.median(up, (0, 1)))
c *= .46 / np.median(up.mean(2)); c *= np.array([.88, .98, 1.10], np.float32)
g *= 1.25; g[..., 0] *= 1.02; g[..., 2] *= .8
# the trees round the field, brought down to a third of their height
el = np.arange(h // 2)[::-1]; src = np.clip(h // 2 - 1 - el * 3, 0, h // 2 - 1); g[: h // 2] = g[src]; b = g[..., 2] / np.maximum(g[..., 1], 1e-4); sky = np.clip((b - 1.12) / .22, 0, 1); sky[: int(h * .43)] = 1; sky[int(h * .503):] = 0
haze = np.clip(1 - (h / 2 - np.arange(h)) / (h * .10), 0, 1)[:, None, None] ** 2 * .35; c = c * (1 - haze) + np.array([.62, .74, .86], np.float32) * haze
out = c * sky[..., None] + g * (1 - sky[..., None]); out = np.concatenate([out, np.ones((h, w, 1), np.float32)], 2)[::-1].astype(np.float32); i = bpy.data.images.new("sky", w, h, float_buffer=True); i.pixels.foreach_set(out.ravel()); i.filepath_raw = f"{H}/art/sky_loft.hdr"; i.file_format = "HDR"; i.save()
from PIL import Image; o = out[::-1, :, :3][::3, ::3]; Image.fromarray((np.clip(o, 0, 1) ** (1 / 2.2) * 255).astype("uint8")).save("/tmp/sky_loft.jpg")
