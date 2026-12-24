"""The sky over the building site on a bright morning, and the drawings pinned up in the site office."""
import numpy as np, bpy, os, math, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter
H_ = os.path.dirname(os.path.abspath(__file__)) + "/.."; os.makedirs(f"{H_}/art", exist_ok=True)
# ---- sky. The clouds are from a photographed sky: how much cloud there is, and how bright. The blue is a sum of our own,
# the same one as in lib/site/glsl.ts, so the baked light and the sky on the page agree. The sun itself is a lamp in yard.py.
W, H = 2048, 1024
i = bpy.data.images.load(f"{H_}/assets/hdri/kloofendal_48d_partly_cloudy_puresky.hdr"); i.scale(W, H); a = np.empty(W * H * 4, np.float32); i.pixels.foreach_get(a); a = a.reshape(H, W, 4)[::-1, :, :3]
sun = np.unravel_index(np.argmax(a.sum(2)), (H, W)); want = int((.5 - math.atan2(-.80, -.42) / 2 / math.pi) % 1 * W); a = np.roll(a, want - sun[1], 1)
r_, b_ = a[..., 0], np.maximum(a[..., 2], 1e-4); white = np.clip((r_ / b_ - .50) / .42, 0, 1); L = a @ np.array([.2126, .7152, .0722], np.float32); shade = np.clip(L / np.percentile(L[:H // 2], 88), .45, 1.25)
u = (np.arange(W) + .5) / W; v = (np.arange(H) + .5) / H; az = (.5 - u) * 2 * math.pi; el = (.5 - v) * math.pi  # Blender's own layout: u = .5 looks along +x, and grows clockwise
dx, dy, dz = np.cos(el)[:, None] * np.cos(az)[None], np.cos(el)[:, None] * np.sin(az)[None], np.repeat(np.sin(el)[:, None], W, 1)
sund = np.array([-.42, -.80, .85]); sund /= np.linalg.norm(sund); glow = np.clip(dx * sund[0] + dy * sund[1] + dz * sund[2], 0, 1)
white *= 1 - np.clip((glow - .93) / .05, 0, 1) * .75; white *= np.clip(dz / .05, 0, 1); white[H // 2:] = 0
up = np.maximum(dz, .004); mix = lambda a, b, t: a + (b - a) * t[..., None]; c = lambda *q: np.array(q, np.float32)
g = mix(np.broadcast_to(c(.66, 1.00, 1.50), (H, W, 3)), c(.105, .44, 1.46), 1 - np.exp(-up * 4.2)); s = np.clip((up - .1) / .9, 0, 1); g = mix(g, c(.025, .20, 1.08), s * s * (3 - 2 * s))
g = g + c(1.0, .92, .78) * (glow ** 24 * .55)[..., None]; g = mix(g, c(1.72, 1.76, 1.84), white * .92) * (1 + (white * (shade - 1) * .6)[..., None])
o = np.where((dz > 0)[..., None], g, c(.30, .30, .29)); o = np.concatenate([o, np.ones((H, W, 1))], 2)[::-1].astype(np.float32)
q = bpy.data.images.new("day", W, H, float_buffer=True); q.pixels.foreach_set(o.ravel()); q.filepath_raw = f"{H_}/art/yard_sky.hdr"; q.file_format = "HDR"; q.save()
Image.fromarray((np.stack([white, shade / 1.25, white * 0], 2) * 255).astype(np.uint8)).save(f"{H_}/art/yard_cloud.png")
os.makedirs("/tmp/ref", exist_ok=True); Image.fromarray((np.clip(o[::-1][:, :, :3] / (1 + o[::-1][:, :, :3]) * 1.5, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).save("/tmp/ref/yard_sky.jpg")
# ---- drawings: a floor plan, an elevation, the programme, a whiteboard
S = 1024; im = Image.new("RGB", (S * 2, S), "#f4f3ee"); d = ImageDraw.Draw(im); rnd = random.Random(3)
fn = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"; F = lambda s: ImageFont.truetype(fn, s) if os.path.exists(fn) else ImageFont.load_default(s)
def plan(x, y, w, h, title):
    d.rectangle((x, y, x + w, y + h), fill="#f6f5f0", outline="#8d9299", width=2); d.rectangle((x + 14, y + 14, x + w - 14, y + h - 14), outline="#20262e", width=3); d.rectangle((x + w - 190, y + 14, x + w - 14, y + h - 14), outline="#20262e", width=2)
    d.text((x + w - 178, y + h - 96), title, fill="#20262e", font=F(19)); [d.line((x + w - 178, y + 50 + k * 22, x + w - 40 - rnd.random() * 60, y + 50 + k * 22), fill="#a4a9b0", width=3) for k in range(9)]
X, Y = 20, 20; plan(X, Y, 980, 470, "LEVEL 03\nGA PLAN"); px, py, pw, ph = X + 70, Y + 80, 660, 330
d.rectangle((px, py, px + pw, py + ph), outline="#20262e", width=7)
for a_ in range(6):
    cx = px + pw * a_ / 5; d.line((cx, py - 40, cx, py + ph + 40), fill="#7fa1c9", width=1); d.ellipse((cx - 13, py - 62, cx + 13, py - 36), outline="#2b5fa8", width=2)
    for b_ in range(4): cy = py + ph * b_ / 3; d.rectangle((cx - 6, cy - 6, cx + 6, cy + 6), fill="#20262e")
for q in ((.36, 0, .62, .38), (0, .52, .3, 1), (.3, .52, .5, 1), (.7, .45, 1, 1), (0, 0, .2, .4)): d.rectangle((px + pw * q[0], py + ph * q[1], px + pw * q[2], py + ph * q[3]), outline="#3a424c", width=4)
for _ in range(16): x, y = px + rnd.random() * pw, py + rnd.random() * ph; d.arc((x - 18, y - 18, x + 18, y + 18), 0, 90, fill="#c2473a", width=2)
plan(20, 520, 980, 480, "SOUTH\nELEVATION")
for k in range(7): d.line((90, 900 - k * 52, 750, 900 - k * 52), fill="#20262e", width=4)
for k in range(11): d.line((90 + k * 66, 588, 90 + k * 66, 900), fill="#59626d", width=2)
d.line((800, 900, 800, 540), fill="#d08a1d", width=6); d.line((830, 548, 300, 548), fill="#d08a1d", width=5)
# programme
d.rectangle((1030, 20, 2028, 490), fill="#fbfbf8", outline="#8d9299", width=2); d.text((1052, 34), "FOUR WEEK LOOK AHEAD", fill="#20262e", font=F(26))
for k in range(13): d.line((1290 + k * 60, 86, 1290 + k * 60, 480), fill="#d5d8dc", width=2)
for k, n in enumerate(["Core walls", "Deck L6", "Rebar L6", "Pour L6", "Scaffold", "Brickwork", "First fix L3", "Drainage", "Crane down"]):
    y = 94 + k * 42; d.text((1052, y + 4), n, fill="#20262e", font=F(20)); x = 1290 + k * 62 + rnd.randint(-20, 20); w = rnd.randint(110, 260); d.rectangle((x, y, min(x + w, 2016), y + 26), fill=["#2458c9", "#e0922a", "#3e8f5b", "#c2473a"][k % 4])
# whiteboard
d.rectangle((1030, 520, 2028, 1000), fill="#fbfcfd"); d.text((1060, 540), "TODAY", fill="#2458c9", font=F(44))
for k, n in enumerate(["07.30  Briefing, tea, boots on", "09.00  Rebar delivery, gate 2", "11.15  Crane: lift 40 bars to L6", "13.00  Scaffold tag check, west face", "15.30  Sweep up L3", "Site clear and locked by 17.00"]): d.text((1062, 612 + k * 58), n, fill=["#1d2530", "#1d2530", "#c2473a"][k % 3], font=F(32))
im.save(f"{H_}/art/yard.png")
# the cabins' ribbed steel, painted a pale grey
import shutil
i = Image.open(f"{H_}/assets/tex/box_profile_metal_sheet_col.jpg").convert("L"); m = np.asarray(i, np.float32); m = np.clip(178 * (m / np.median(m)) ** .6, 0, 235); Image.fromarray(m.astype(np.uint8)).convert("RGB").save(f"{H_}/assets/tex/cabin_col.jpg", quality=92)
for q in ("nor", "rough"): shutil.copy(f"{H_}/assets/tex/box_profile_metal_sheet_{q}.jpg", f"{H_}/assets/tex/cabin_{q}.jpg")
