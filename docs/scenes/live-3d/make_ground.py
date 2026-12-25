"""Mud, gravel and concrete for the ground outside the tower, as shades of grey the page colours itself. usage: make_ground.py <website>/public/scenes
Slow changes in tone are taken out, so the same few metres can be repeated without showing."""
import os, sys, numpy as np
from PIL import Image, ImageFilter
A = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "tex"); D = sys.argv[1]; N = 512
for src, out, k in (("brown_mud_02", "mud", .24), ("gravel_floor_02", "gravel", .24), ("concrete_wall_008", "concrete", .15)):
    im = Image.open(f"{A}/{src}_col.jpg").convert("L").resize((N, N), 3); a = np.asarray(im, np.float32); big = Image.new("L", (N * 3, N * 3)); [big.paste(im, (x * N, y * N)) for x in range(3) for y in range(3)]
    a = a - np.asarray(big.filter(ImageFilter.GaussianBlur(70)), np.float32)[N:2 * N, N:2 * N]; a = .5 + a / a.std() * k / 1.6
    p = Image.fromarray((a.clip(0, 1) * 255).astype(np.uint8))
    p.save(f"{D}/tower/tex/site_{out}.webp", quality=88); p.resize((384, 384), 1).save(f"{D}/tower/half/site_{out}.webp", quality=86)
