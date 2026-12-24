"""Cars for the streets round the building site, and two to park inside it. Every car's pictures go into one, with a second that says
where the paint is, so the page can paint each its own colour. The models are comrade1280's, CC BY 4.0: see ATTRIBUTION.md.
usage: cars.py <public folder>    After fetch_site.py and before yard.py, which parks the van and the pickup."""
import bpy, os, sys, json, struct, io, math, numpy as np
from mathutils import Vector, Matrix
from PIL import Image
H = os.path.dirname(os.path.abspath(__file__)); EXT = f"{H}/../assets/ext"; OUT = f"{H}/../out/cars"; os.makedirs(OUT, exist_ok=True); W = sys.argv[1] if len(sys.argv) > 1 else None
# the part names each is made of, whether it faces backwards as it comes, and which pack it is in
CARS = {"hatch": ("Hatchback Body", 1, 0), "compact": ("Compact Body", 0, 0), "sedan": ("Sedan Body", 0, 0), "wagon": ("Wagon Body", 0, 0), "minivan": ("minivan body", 1, 0), "suv": ("SUV Body", 0, 0), "pickup": ("Pickup Body", 1, 0), "van": ("postvan", 1, 1)}
PACKS = ("generic_passenger_cars", "generic_service_vehicles")
def pictures(f):
    b = open(f, "rb").read(); L = struct.unpack("<I", b[12:16])[0]; j = json.loads(b[20:20 + L]); o = 28 + L; r = {}
    for m in j["materials"]:
        t = m.get("pbrMetallicRoughness", {}).get("baseColorTexture")
        if t: v = j["bufferViews"][j["images"][j["textures"][t["index"]]["source"]]["bufferView"]]; q = o + v.get("byteOffset", 0); r[m["name"]] = Image.open(io.BytesIO(b[q:q + v["byteLength"]])).convert("RGB")
    return r
def painted(im):
    """Grey where the paint is, with its shading kept, and how much of each dot is paint."""
    a = np.asarray(im, np.float32) / 255; hi, lo = a.max(2), a.min(2); sat = np.where(hi > .04, (hi - lo) / np.maximum(hi, .01), 0); k = np.clip((sat - .22) / .2, 0, 1) * np.clip((hi - .05) / .06, 0, 1)
    if (k > .5).mean() < .1: return a, k * 0
    lum = hi; top = np.percentile(lum[k > .8], 80); g = np.clip(lum / top, 0, 1) ** .55; return a * (1 - k[..., None]) + g[..., None] * k[..., None], k
def bring():
    """Each car on its own: nose to +x, standing on the ground, one mesh with its own materials."""
    r = {}
    for p, pack in enumerate(PACKS):
        bpy.ops.wm.read_factory_settings(use_empty=True) if not p else None; before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f"{EXT}/{pack}.glb"); obs = [o for o in bpy.data.objects if o not in before and o.type == "MESH"]
        mid = lambda o: sum((o.matrix_world @ Vector(c) for c in o.bound_box), Vector()) / 8
        heads = {n: [o for o in obs if o.name.startswith(v[0])] for n, v in CARS.items() if v[2] == p}; pic = pictures(f"{EXT}/{pack}.glb")
        for n, l in heads.items():
            body = max(l, key=lambda o: len(o.data.polygons)); c = mid(body); R = max((mid(body) - (body.matrix_world @ v.co)).to_2d().length for v in body.data.vertices)
            l = l + [o for o in obs if o.name.startswith("Wheel") and (mid(o) - c).to_2d().length < R]; l = [o for o in l if "decal" not in o.name]
            P = np.array([(o.matrix_world @ v.co)[:] for o in [body] for v in o.data.vertices]); q = P[:, :2] - P[:, :2].mean(0); w, e = np.linalg.eigh(q.T @ q); a = math.atan2(e[1, 1], e[0, 1]); me = []
            M = Matrix.Rotation(-a + (math.pi if CARS[n][1] else 0), 4, "Z") @ Matrix.Translation((-c.x, -c.y, 0))
            for o in l: d = o.data.copy(); d.transform(M @ o.matrix_world); d.uv_layers[0].name = "UVMap"; k = bpy.data.objects.new(n, d); bpy.context.scene.collection.objects.link(k); me.append(k)
            bpy.ops.object.select_all(action="DESELECT"); [k.select_set(True) for k in me]; bpy.context.view_layer.objects.active = me[0]; bpy.ops.object.join(); o = bpy.context.view_layer.objects.active
            z = min(v.co.z for v in o.data.vertices); X = [v.co.x for v in o.data.vertices]; o.data.transform(Matrix.Translation((-(min(X) + max(X)) / 2, 0, -z))); r[n] = (o, pic)
        for o in obs: bpy.data.objects.remove(o)
    return r
def dress(cars, cell, name):
    """Puts the pictures of some cars in one, and points every corner at its place in it."""
    names = []; slot = {}; big = []; small = []
    for n, (o, pic) in cars.items():
        for m in o.data.materials:
            t = m.name.split(".")[0]; key = (n if "ptics" not in t else "", t if "ptics" not in t else "optics")
            if "lass" in t and "tex" not in t: continue
            if key not in slot: slot[key] = pic[t]; (big if "heel" not in t and "heek" not in t and "ptics" not in t else small).append(key)
    k = 1
    while k * k < len(big) + math.ceil((len(small) + 1) / 4): k += 1
    S = k * cell; A = np.zeros((S, S, 3), np.float32); B = np.zeros((S, S, 3), np.float32); at = {}
    def lay(key, x, y, s):
        a, m = painted(slot[key].resize((s, s), Image.LANCZOS)) if key in big else (np.asarray(slot[key].resize((s, s), Image.LANCZOS), np.float32) / 255, np.zeros((s, s))); A[y:y + s, x:x + s] = a; B[y:y + s, x:x + s, 0] = m; at[key] = (x / S, y / S, s / S)
    for i, q in enumerate(big): lay(q, i % k * cell, i // k * cell, cell)
    for i, q in enumerate(small): j = len(big) + i // 4; lay(q, j % k * cell + i % 2 * cell // 2, j // k * cell + i % 4 // 2 * cell // 2, cell // 2)
    j = len(big) + len(small) // 4; i = len(small) % 4; gx, gy = j % k * cell + i % 2 * cell // 2, j // k * cell + i // 2 * cell // 2; A[gy:gy + cell // 2, gx:gx + cell // 2] = .03; B[gy:gy + cell // 2, gx:gx + cell // 2, 1] = 1
    for n, (o, _) in cars.items():
        d = o.data; uv = np.empty(len(d.loops) * 2, np.float32); d.uv_layers[0].data.foreach_get("uv", uv); uv = uv.reshape(-1, 2); ls = np.empty(len(d.polygons), np.int32); d.polygons.foreach_get("loop_start", ls); lt = np.empty(len(d.polygons), np.int32); d.polygons.foreach_get("loop_total", lt); mi = np.empty(len(d.polygons), np.int32); d.polygons.foreach_get("material_index", mi); lm = np.repeat(mi, lt)
        for i, m in enumerate(d.materials):
            t = m.name.split(".")[0]; key = (n if "ptics" not in t else "", t if "ptics" not in t else "optics"); s = lm == i
            if not s.any(): continue
            if key not in at: uv[s] = ((gx + cell / 4) / S, 1 - (gy + cell / 4) / S); continue
            x, y, w = at[key]; q = uv[s]; q = np.where((q < -.001) | (q > 1.001), q % 1, np.clip(q, .002, .998)); uv[s] = np.c_[x + q[:, 0] * w, 1 - y - w + q[:, 1] * w]
        d.uv_layers[0].data.foreach_set("uv", uv.ravel()); d.materials.clear(); m = bpy.data.materials.get(name) or bpy.data.materials.new(name); d.materials.append(m); d.polygons.foreach_set("material_index", np.zeros(len(d.polygons), np.int32)); d.update()
    return A, B
def pick(a): return Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))
def thinner(o, most, name):
    d = o.data.copy(); k = bpy.data.objects.new(name, d); bpy.context.scene.collection.objects.link(k); bpy.ops.object.select_all(action="DESELECT"); k.select_set(True); bpy.context.view_layer.objects.active = k; bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.mesh.customdata_custom_splitnormals_clear(); bpy.ops.mesh.remove_doubles(threshold=.002); bpy.ops.mesh.quads_convert_to_tris(); bpy.ops.object.mode_set(mode="OBJECT")
    n = len(d.polygons)
    if n > most: q = k.modifiers.new("d", "DECIMATE"); q.ratio = most / n; bpy.ops.object.modifier_apply(modifier="d")
    d = k.data; d.validate(); d.name = name; bpy.ops.object.shade_smooth_by_angle(angle=.7); return k
if __name__ == "__main__":
    bpy.context.preferences.view.show_splash = False; cars = bring(); own = {}
    for n in ("van", "pickup"): o, pic = cars[n]; k = bpy.data.objects.new("site_" + n, o.data.copy()); bpy.context.scene.collection.objects.link(k); own[n] = (k, pic)
    A, B = dress(cars, 512, "cars"); pick(A).save(f"{OUT}/cars.png"); pick(B).save(f"{OUT}/cars_mask.png"); keep = []
    for n, (o, _) in cars.items(): keep += [thinner(o, 2600, n + "_near"), thinner(o, 1300, n + "_far")]
    def save(l, f, fmt): bpy.ops.object.select_all(action="DESELECT"); [q.select_set(True) for q in l]; bpy.ops.export_scene.gltf(filepath=f, use_selection=True, export_format=fmt, export_image_format="NONE" if fmt == "GLB" else "AUTO", export_yup=True, export_animations=False)
    save(keep, f"{OUT}/cars.glb", "GLB"); print({q.name: (len(q.data.polygons), [round(v, 2) for v in q.dimensions]) for q in keep})
    # the two on the site are part of the bake, so they are saved the way the other downloaded models are
    for n, (k, pic) in own.items():
        A, B = dress({n: (k, pic)}, 1024, "site_" + n); A = A * (1 - B[..., :1]) + A * B[..., :1] * np.array([.86, .87, .87]); f = f"{H}/../assets/models/site_{n}"; os.makedirs(f, exist_ok=True); pick(A).resize((1024, 1024), Image.LANCZOS).save(f"{f}/site_{n}.jpg", quality=93)
        m = k.data.materials[0]; m.use_nodes = True; t = m.node_tree.nodes.new("ShaderNodeTexImage"); t.image = bpy.data.images.load(f"{f}/site_{n}.jpg"); b = m.node_tree.nodes["Principled BSDF"]; m.node_tree.links.new(t.outputs[0], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = .32; save([k], f"{f}/site_{n}.gltf", "GLTF_SEPARATE")
