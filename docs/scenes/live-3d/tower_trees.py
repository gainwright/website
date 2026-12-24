"""Run after pack.mjs. The tower's quay and the building site's streets have the same trees as the garden, smaller: python3 tower_trees.py <website>/public/scenes [tower|site-jobs]"""
import json, sys
from PIL import Image
S = sys.argv[1]; T = sys.argv[2] if len(sys.argv) > 2 else "tower"
for i in (0, 1):
    im = Image.open(f"{S}/garden-rooms/tex/tree{i}.webp")
    for d, k in (("tex", .5), ("half", .3)): im.resize((int(im.width * k) // 8 * 8, int(im.height * k) // 8 * 8), Image.LANCZOS).save(f"{S}/{T}/{d}/tree{i}.webp", quality=82, method=6)
p = f"{S}/{T}/scene.json"; s = json.load(open(p)); s["tree"] = json.load(open(f"{S}/garden-rooms/scene.json"))["tree"]; json.dump(s, open(p, "w"))
