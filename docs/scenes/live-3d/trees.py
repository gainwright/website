"""Pictures of the tree from eight sides, lit by the same sun, for the far-off trees in the live scene. usage: trees.py [size] [only this one]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, math, numpy as np; from mathutils import Vector, Matrix; from PIL import Image; import school as S
from kit import *
T = int(sys.argv[1]) if len(sys.argv) > 1 else 1024; OUT = f"{HERE}/../out"
bpy.ops.wm.read_factory_settings(use_empty=True); S.light(False); sc = bpy.context.scene; S.cycles(48, T, T); sc.render.film_transparent = True; sc.view_settings.view_transform = "Raw"; sc.view_settings.look = "None"; sc.render.image_settings.file_format = "OPEN_EXR"; sc.render.image_settings.color_depth = "16"
me = S.leafy(load("jacaranda_tree")); c = np.array([v.co for v in me.vertices]); print(c.min(0), c.max(0)); R = float(np.abs(c[:, :2]).max()); H = float(c[:, 2].max())
W = max(2 * R, H * 1.05); cam = bpy.data.cameras.new("c"); cam.type = "ORTHO"; cam.ortho_scale = W; co = bpy.data.objects.new("c", cam); sc.collection.objects.link(co); sc.camera = co
gm = bpy.data.meshes.new("g"); gm.from_pydata([(-60, -60, 0), (60, -60, 0), (60, 60, 0), (-60, 60, 0)], [], [(0, 1, 2, 3)]); gm.materials.append(mat("grass")); go = bpy.data.objects.new("g", gm); sc.collection.objects.link(go); go.visible_camera = False
o = bpy.data.objects.new("t", me); sc.collection.objects.link(o)
for k, turn in enumerate(S.TURN):
    if len(sys.argv) > 2 and k != int(sys.argv[2]): continue
    o.matrix_world = Matrix.Rotation(turn, 4, "Z"); sheet = np.zeros((2 * T, 4 * T, 4), np.float32)
    for i in range(8):
        a = i / 8 * 2 * math.pi; e = math.radians(14); d = Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e))); mid = Vector((0, 0, W / 2 - .2)); co.location = mid + d * 80; co.rotation_euler = d.to_track_quat("Z", "Y").to_euler(); cam.clip_end = 300
        sc.render.filepath = "/tmp/tree.exr"; bpy.ops.render.render(write_still=True); im = bpy.data.images.load("/tmp/tree.exr", check_existing=False); p = np.empty(T * T * 4, np.float32); im.pixels.foreach_get(p); p = p.reshape(T, T, 4)[::-1]; bpy.data.images.remove(im)
        r, q = i // 4, i % 4; sheet[r * T:(r + 1) * T, q * T:(q + 1) * T] = p
    al = sheet[..., 3:]; rgb = sheet[..., :3] / np.maximum(al, .02); rgb = np.where(al > .02, rgb, 0); from oidn_run import fill
    rgb = np.where(al > .15, rgb, 0); rgb = fill(rgb, 10); top = 1.6; x = np.clip(rgb / top, 0, 1) ** (1 / 2.2)
    Image.fromarray((np.concatenate([x, np.clip(al, 0, 1)], 2) * 255 + .5).astype(np.uint8), "RGBA").save(f"{OUT}/tree{k}.png"); print("tree", k, "size", W, "median", np.median(sheet[..., :3][al[..., 0] > .5], 0))
import json; json.dump({"size": W, "max": 1.6, "base": .2}, open(f"{OUT}/tree.json", "w"))
