"""List every surface the page needs: our own from kit.MATS, and the ones that came with the downloaded models."""
import json, glob, os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import MATS, ASSETS, ART, tex_path
import numpy as np, bpy; from PIL import Image
name = sys.argv[1]; import importlib; MOD = importlib.import_module(name); MATS = MOD.MATS; EMIT = getattr(MOD, "EMIT", {}); ALPHA = getattr(MOD, "ALPHA", {}); OUT = f"{os.path.dirname(os.path.abspath(__file__))}/../out/{name}"; r = {}
for n, (t, s, c, ro, me) in MATS.items():
    e = {"color": c, "rough": ro, "metal": me}
    if t: e["map"] = os.path.abspath(tex_path(t))
    if t and not t.startswith("@"): e["nor"] = os.path.abspath(tex_path(t, "nor")); e["arm"] = os.path.abspath(tex_path(t, "rough")); e["armK"] = "g"
    if t in ("@art", "@net", "@ceil", "@ball") and os.path.exists(e["map"]): e["size"] = Image.open(e["map"]).size
    if n == "net": e["alpha"] = 1
    if n.startswith("panel") or n == "lampdisc": e["emit"] = 1
    if n in EMIT: e["emit"] = EMIT[n]
    if n in ALPHA: e["alpha"], e["opacity"] = ALPHA[n]
    r[n] = e
for g in glob.glob(f"{ASSETS}/models/*/*.gltf"):
    d = json.load(open(g)); b = os.path.dirname(g); im = lambda i: os.path.abspath(f"{b}/{d['images'][d['textures'][i['index']].get('source', 0)]['uri']}")
    for m in d["materials"]:
        p = m.get("pbrMetallicRoughness", {}); e = {"color": p.get("baseColorFactor", [1, 1, 1])[:3], "rough": p.get("roughnessFactor", 1), "metal": p.get("metallicFactor", 1), "size": 1024, "nsize": 1024}
        if "baseColorTexture" in p: e["map"] = im(p["baseColorTexture"])
        if "metallicRoughnessTexture" in p: e["arm"] = im(p["metallicRoughnessTexture"]); e["armK"] = "gb"
        if "normalTexture" in m: e["nor"] = im(m["normalTexture"])
        if m.get("alphaMode", "OPAQUE") != "OPAQUE": e["alpha"] = 1 if "leaves" in m["name"] or "shrub" in m["name"] else 2
        r[m["name"]] = e
json.dump(r, open(f"{OUT}/mats.json", "w"))
# the sky, once for looking at and once small for reflections; brights are kept up to 4
i = bpy.data.images.load(f"{ART}/{getattr(MOD, 'SKYFILE', 'sky')}.hdr"); w, h = i.size; a = np.empty(w * h * 4, np.float32); i.pixels.foreach_get(a); a = a.reshape(h, w, 4)[::-1, :, :3]; TOP = getattr(MOD, "SKYTOP", 4)
Image.fromarray((np.clip(a / TOP, 0, 1) ** (1 / 2.2) * 255 + np.random.uniform(0, 1, a.shape)).clip(0, 255).astype(np.uint8)).save(f"{OUT}/../sky.png")
if getattr(MOD, "SKYPIC", None): Image.open(f"{ART}/{MOD.SKYPIC}").save(f"{OUT}/../sky.png")  # one painted for looking at
O = os.path.abspath(f"{OUT}/.."); ex = [[f"{O}/sky.png", 4096, 2048, 86]]; more = {"sky": {"max": TOP}}
if os.path.exists(f"{O}/tree0.png"): s = Image.open(f"{O}/tree0.png").size; ex += [[f"{O}/tree{k}.png", *s, 84] for k in (0, 1)]; more["tree"] = json.load(open(f"{O}/tree.json"))
if name == "school": ex.append([os.path.abspath(f"{ART}/ball.png"), 512, 256, 85])
if name == "garden": more["also"] = ["clad_black", "clad_sage", "clad_silver", "frame"]
json.dump(ex, open(f"{OUT}/extra.json", "w")); json.dump(more, open(f"{OUT}/more.json", "w"))
