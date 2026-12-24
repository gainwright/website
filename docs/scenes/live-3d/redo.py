"""Clean the baked pictures again from what was saved, without baking again. usage: redo.py <module> part,part"""
import sys, os, json, importlib; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, oidn_run; from PIL import Image
M = importlib.import_module(sys.argv[1]); OUT = f"{M.HERE}/../out/{sys.argv[1]}"; Y = np.array([.2126, .7152, .0722], np.float32)[:, None]
srgb = lambda x: np.where(x <= .0031308, x * 12.92, 1.055 * np.power(np.maximum(x, 1e-9), 1 / 2.4) - .055)
for n in sys.argv[2].split(","):
    r = np.load(f"{OUT}/{n}_raw.npy").astype(np.float32); a = oidn_run.run(r[..., :3].copy(), r[..., 3]); a = oidn_run.patch(a, .03) if n in ("ground", "garden") else a; k = getattr(M, "CALM", lambda n: 0)(n); a += (a @ Y - a) * k; top = float(min(max(np.percentile(a, 99.9), .5), 4))
    Image.fromarray(np.clip(srgb(np.clip(a / top, 0, 1)) * 255 + np.random.uniform(0, 1, a.shape), 0, 255).astype(np.uint8)).save(f"{OUT}/{n}_light.png")
    j = json.load(open(f"{OUT}/light.json")); j[n]["max"] = round(top, 4); json.dump(j, open(f"{OUT}/light.json", "w"), indent=1); print(n, top, flush=True)
