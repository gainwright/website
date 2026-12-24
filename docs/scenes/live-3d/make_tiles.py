"""Slim glazed tiles stood on end, for the shower in tower.py. Pale, so the tint in MATS gives the colour. Goes in ../assets/tex."""
import os, numpy as np
from PIL import Image, ImageFilter
N, ACROSS, UP = 1024, 20, 4; r = np.random.default_rng(4); y, x = np.mgrid[0:N, 0:N].astype(np.float32); w, h = N / ACROSS, N / UP
i, j = (x // w).astype(int), (y // h).astype(int); u, v = x % w, y % h; edge = np.minimum(np.minimum(u, w - u), np.minimum(v, h - v))
tile = np.clip((edge - 2.2) / 2, 0, 1); tone = r.uniform(.62, 1.0, (UP, ACROSS))[j, i]; hue = r.uniform(-.05, .05, (UP, ACROSS))[j, i]
soft = lambda s: np.asarray(Image.fromarray((r.random((N, N)) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(s)), np.float32) / 255 - .5
glaze = tone * (.90 + .10 * np.clip(edge / 12, 0, 1)) + soft(14) * 1.6; c = np.stack([glaze * (1 + hue), glaze, glaze * (1 - hue)], 2); grout = np.array([.40, .39, .37]); c = grout + (c - grout) * tile[..., None]
z = np.clip(edge / 9, 0, 1) ** .5 * 5 + soft(18) * 24 + tile * 2; gx = np.roll(z, -1, 1) - np.roll(z, 1, 1); gy = np.roll(z, -1, 0) - np.roll(z, 1, 0); n = np.stack([-gx * .5, gy * .5, np.full_like(z, 2.2)], 2); n /= np.linalg.norm(n, axis=2, keepdims=True)
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "tex"); os.makedirs(D, exist_ok=True); put = lambda a, k: Image.fromarray((a.clip(0, 1) * 255).astype(np.uint8)).convert("RGB").save(f"{D}/tile_slim_{k}.jpg", quality=95)
put(c, "col"); put(n * .5 + .5, "nor"); put(np.where(tile > .5, .16, .85), "rough")
