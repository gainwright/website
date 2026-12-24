"""One sky: the field and trees from noon_grass, the clouds from a partly cloudy sky, turned so the sun is where the lamp is."""
import numpy as np, bpy, math, os, urllib.request
H = os.path.dirname(os.path.abspath(__file__)) + "/.."; f = f"{H}/assets/hdri/cloud.hdr"
if not os.path.exists(f): open(f, "wb").write(urllib.request.urlopen(urllib.request.Request("https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/4k/kloofendal_38d_partly_cloudy_puresky_4k.hdr", headers={"User-Agent": "curl/8"})).read())
def rd(p): i = bpy.data.images.load(p); w, h = i.size; a = np.empty(w * h * 4, np.float32); i.pixels.foreach_get(a); return a.reshape(h, w, 4)[::-1, :, :3].copy()
c, g = rd(f), rd(f"{H}/assets/hdri/noon_grass.hdr"); h, w = c.shape[:2]
y, x = np.unravel_index(c.sum(2).argmax(), (h, w)); print("cloud sun", x / w, 90 - 180 * y / h)
# Blender: direction (sin az, cos az) for compass az; image u = .5 - atan2(y, x) / 2pi  (centre looks along +x... u grows clockwise seen from above)
az = math.radians(238); dx, dy = math.sin(az), math.cos(az); u = (.5 - math.atan2(dy, dx) / (2 * math.pi)) % 1; c = np.roll(c, int(round((u - x / w) * w)), 1)
print("clouds median", np.median(c[:h // 2], (0, 1)), "field sky", np.median(g[h // 4:h // 2], (0, 1)))
c = np.minimum(c, 6.0); c *= .55 / np.median(c[:h // 2].mean(2)) * .75
g *= 1.25; g[..., 0] *= 1.02; g[..., 2] *= .8
b = g[..., 2] / np.maximum(g[..., 1], 1e-4); yy = np.arange(h)[:, None] / h
sky = np.clip((b - 1.12) / .22, 0, 1); sky[: int(h * .28)] = 1; sky[int(h * .515):] = 0
out = c * sky[..., None] + g * (1 - sky[..., None]); out = np.concatenate([out, np.ones((h, w, 1), np.float32)], 2)[::-1].astype(np.float32)
i = bpy.data.images.new("sky", w, h, float_buffer=True); i.pixels.foreach_set(out.ravel()); i.filepath_raw = f"{H}/art/sky.hdr"; i.file_format = "HDR"; i.save()
from PIL import Image; o = out[::-1, :, :3][::2, ::2]; o = o / (1 + o) * 1.3; Image.fromarray((np.clip(o, 0, 1) ** (1 / 2.2) * 255).astype("uint8")).save("/tmp/ph/thumb/sky.png")
