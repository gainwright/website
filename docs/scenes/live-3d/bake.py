"""Bake the light. Flat building parts get a lightmap, furniture gets light per vertex. Then write one GLB per part.
usage: bake.py <module> [parts,comma] [scale]   scale .25 for a quick look"""
import sys, os, json, time, importlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh, numpy as np
from PIL import Image
M = importlib.import_module(sys.argv[1]); only = [q for q in (sys.argv[2] if len(sys.argv) > 2 else "").split(",") if q]; K = float(sys.argv[3]) if len(sys.argv) > 3 else 1
OUT = os.path.join(M.HERE, "..", "out", sys.argv[1]); os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True); obs, pr, gl = M.build(); M.light(); sc = bpy.context.scene
for o in gl: o.hide_render = True
M.cycles(128); sc.cycles.use_adaptive_sampling = False; bk = sc.render.bake; bk.use_pass_direct = bk.use_pass_indirect = True; bk.use_pass_color = False; bk.margin = 6; bk.use_clear = True
for m in bpy.data.materials:
    for n in (m.node_tree.nodes if m.node_tree else []):
        if n.type == "BSDF_PRINCIPLED" and not n.inputs["Metallic"].links: n.inputs["Metallic"].default_value = 0
        elif n.type == "BSDF_PRINCIPLED": m.node_tree.links.remove(n.inputs["Metallic"].links[0]); n.inputs["Metallic"].default_value = 0
def active(o):
    bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o
def srgb(x): return np.where(x <= .0031308, x * 12.92, 1.055 * np.power(np.maximum(x, 1e-9), 1 / 2.4) - .055)
meta = f"{OUT}/light.json"; light = json.load(open(meta)) if os.path.exists(meta) else {}
def export(name, objs):
    put = {o: o.matrix_world.copy() for o in objs if o.name in getattr(M, "MOVED", {})}  # lit where it stands, saved where it turns from
    for o in put: o.matrix_world.identity()
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=f"{OUT}/{name}.glb", use_selection=True, export_image_format="NONE", export_animations=False, export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_tangents=False, export_apply=False, export_yup=True)
    for o, w in put.items(): o.matrix_world = w
def denoise(a, cover=None):
    """Blender's own denoiser, run on the baked picture."""
    import oidn_run; return oidn_run.run(a, cover)
def calm(name, a):
    """Light that has bounced off grass and timber is yellower than the eye would have it, so some parts are pulled back towards white."""
    k = getattr(M, "CALM", lambda n: 0)(name); return a + (a @ np.array([.2126, .7152, .0722], np.float32)[:, None] - a) * k if k else a
def lightmap(name, o):
    t = time.time(); size = int(M.SIZE.get(name, 2048) * K); active(o); l = o.data.uv_layers.new(name="light"); o.data.uv_layers.active = l
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.smart_project(angle_limit=.6, island_margin=2.2 / (M.SIZE.get(name, 2048)), margin_method="FRACTION", area_weight=0, correct_aspect=False, scale_to_bounds=False); bpy.ops.object.mode_set(mode="OBJECT")
    im = bpy.data.images.new("lm_" + name, size, size, float_buffer=True, alpha=True)
    for m in o.data.materials:
        nt = m.node_tree; n = nt.nodes.get("BAKE") or nt.nodes.new("ShaderNodeTexImage"); n.name = "BAKE"; n.image = im
        for q in nt.nodes: q.select = False
        n.select = True; nt.nodes.active = n
    sc.cycles.samples = int((M.SAMPLES(name) if callable(M.SAMPLES) else M.SAMPLES) * (1 if K == 1 else .4)); bk.target = "IMAGE_TEXTURES"
    if hasattr(M, "lamps") and getattr(M, "LAMPY", lambda n: True)(name): evening(name, o, size)
    if os.environ.get("LAMPS_ONLY"): return  # when only the evening picture has to be done again
    bpy.ops.object.bake(type="DIFFUSE")
    a = np.empty(size * size * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(size, size, 4)[::-1].copy(); getattr(M, "tidy", lambda *q: 0)(name, o, a); np.save(f"{OUT}/{name}_raw.npy", a.astype(np.float16)); cover = a[..., 3].copy(); a = a[..., :3]
    print(name, size, "baked", round(time.time() - t), "s  covered", round(float((a.sum(2) > 0).mean()), 2), "median", np.median(a[a.sum(2) > 0], 0).round(3), "p99", np.percentile(a, 99).round(2), flush=True)
    a = calm(name, denoise(a, cover)); top = float(min(max(np.percentile(a, 99.9), .5), 4)); light.setdefault(name, {})["max"] = round(top, 4)
    x = srgb(np.clip(a / top, 0, 1)) * 255 + np.random.uniform(-.5, .5, a.shape); Image.fromarray(np.clip(x + .5, 0, 255).astype(np.uint8)).save(f"{OUT}/{name}_light.png")
    lift = o.data.attributes["lift"].data; idx = [i for i, q in enumerate(lift) if q.value]; parts = [o]
    if idx and len(idx) < len(lift):
        bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="DESELECT"); bpy.ops.object.mode_set(mode="OBJECT"); s = np.zeros(len(lift), bool); s[idx] = True; o.data.polygons.foreach_set("select", s)
        bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.separate(type="SELECTED"); bpy.ops.object.mode_set(mode="OBJECT"); parts = list(bpy.context.selected_objects)
        for q in parts: q.name = "lift" if q is not o else name
    elif idx:
        o.name = "lift"
        if getattr(M, "KEEP_LIFT", False): M.TAG[o.name] = M.tags(name)  # it goes by its name when parts are shown and hidden
    export(name, parts)
    for q in parts[1:] if hasattr(M, "show") else []:
        if getattr(M, "KEEP_LIFT", False): M.TAG[q.name] = M.tags(name)  # still a ceiling for the furniture under it
        else: q.hide_render = True  # a roof split off here would shade the next size
def evening(name, o, size):
    """A second, smaller picture: the light of the lamps alone, in one shade, for after dark."""
    M.lamps(True); M.show(name); z = int(size * M.LAMP_K); im = bpy.data.images.new("lamp_" + name, z, z, float_buffer=True, alpha=True); day = None
    for m in o.data.materials: n = m.node_tree.nodes["BAKE"]; day = n.image; n.image = im
    bpy.ops.object.bake(type="DIFFUSE"); a = np.empty(z * z * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(z, z, 4)[::-1].copy(); np.save(f"{OUT}/{name}_lamp_raw.npy", a.astype(np.float16)); a = denoise(a[..., :3].copy(), a[..., 3].copy())[..., :3].max(2); top = float(min(max(np.percentile(a, 99.8), .02), 6)); light.setdefault(name, {})["lamp"] = round(top, 4)
    x = srgb(np.clip(a / top, 0, 1)) * 255 + np.random.uniform(-.5, .5, a.shape); Image.fromarray(np.clip(x + .5, 0, 255).astype(np.uint8)).save(f"{OUT}/{name}_lamp.png")
    for m in o.data.materials: m.node_tree.nodes["BAKE"].image = day
    M.lamps(False); M.show(name)
def small(name, o):
    """Books and bottles touch each other, so light read at their corners is black. Read it a little way in from each corner instead."""
    t = time.time(); me = o.data; v = []; f = []
    for p in me.polygons:
        c = p.center; i = len(v); v += [me.vertices[q].co.lerp(c, .3) + p.normal * .0025 for q in p.vertices]; f.append(tuple(range(i, i + len(p.vertices))))
    g = bpy.data.meshes.new("in"); g.from_pydata(v, [], f); g.materials.append(M.mat("white")); q = bpy.data.objects.new("in", g); sc.collection.objects.link(q); q.visible_diffuse = q.visible_shadow = q.visible_glossy = False
    vertex(name, q, False, False); a = np.empty(len(v) * 4, np.float32); g.color_attributes["light"].data.foreach_get("color", a)
    c = me.color_attributes.new("light", "FLOAT_COLOR", "CORNER"); c.data.foreach_set("color", a); me.color_attributes.active_color = c; me.attributes.active_color_name = "light"; bpy.data.objects.remove(q); export(name, [o])
def soften(o, a, times):
    """Evens out light kept at corners with its neighbours', so furniture doesn't look like crumpled foil. Not across a sharp edge."""
    me = o.data; n = len(me.vertices); no = np.empty(n * 3, np.float32); me.vertices.foreach_get("normal", no); no = no.reshape(-1, 3)
    co = np.empty(n * 3, np.float32); me.vertices.foreach_get("co", co); e = np.empty(len(me.edges) * 2, np.int64); me.edges.foreach_get("vertices", e); e = e.reshape(-1, 2)
    # Corners split for their pictures sit in the same place: give each the light of all that face the same way.
    _, same = np.unique(np.c_[np.round(co.reshape(-1, 3) * 2000), np.round(no * 4)].astype(np.int64), axis=0, return_inverse=True); same = same.ravel(); m = same.max() + 1
    count = np.bincount(same, minlength=m); group = lambda x: np.stack([np.bincount(same, x[:, k], m) / count for k in range(3)], 1); g = group(a); gn = group(no); i, j = same[e[:, 0]], same[e[:, 1]]; w = np.clip((gn[i] * gn[j]).sum(1), 0, 1) ** 2
    for _ in range(times):
        s = g.copy(); t = np.ones(m)
        for k in range(3): s[:, k] += np.bincount(i, g[j, k] * w, m) + np.bincount(j, g[i, k] * w, m)
        t += np.bincount(i, w, m) + np.bincount(j, w, m); g = s / t[:, None]
    return g[same]
def vertex(name, o, corner, write=True):
    t = time.time(); active(o); 
    for q in list(o.data.color_attributes): o.data.color_attributes.remove(q)
    c = o.data.color_attributes.new("light", "FLOAT_COLOR", "CORNER" if corner else "POINT"); o.data.color_attributes.active_color = c; o.data.attributes.active_color_name = "light"; o.data.attributes.render_color_index = 0
    sc.cycles.samples = int(getattr(M, "VSAMPLES", lambda n: 160)(name) * (1 if K == 1 else .3)); bk.target = "VERTEX_COLORS"; dusk = None
    if hasattr(M, "lamps") and getattr(M, "LAMPY", lambda n: True)(name): M.lamps(True); M.show(name); bpy.ops.object.bake(type="DIFFUSE"); q = o.data.color_attributes["light"]; dusk = np.empty(len(q.data) * 4, np.float32); q.data.foreach_get("color", dusk); dusk = dusk.reshape(-1, 4)[:, :3].max(1); M.lamps(False); M.show(name)
    bpy.ops.object.bake(type="DIFFUSE")
    c = o.data.color_attributes["light"]; a = np.empty(len(c.data) * 4, np.float32); c.data.foreach_get("color", a); a = a.reshape(-1, 4); a[:, :3] = calm(name, a[:, :3]); a[:, :3] = soften(o, a[:, :3], getattr(M, "SOFTEN", 0)) if not corner and getattr(M, "SOFTEN", 0) else a[:, :3]; top = float(min(max(np.percentile(a[:, :3], 99.7), .3), 4))
    print(name, len(o.data.vertices), "verts", round(time.time() - t), "s median", np.median(a[:, :3], 0).round(3), "top", round(top, 2), flush=True)
    a[:, :3] = np.sqrt(np.clip(a[:, :3] / top, 0, 1)); a[:, 3] = 1; light[name] = {"max": round(top, 4), "vertex": 1}
    if dusk is not None: d = float(min(max(np.percentile(dusk, 99.7), .02), 6)); a[:, 3] = np.sqrt(np.clip(dusk / d, 0, 1)); light[name]["lamp"] = round(d, 4)
    c.data.foreach_set("color", a.ravel())
    if name.endswith("_up_props"): o.name = "lift"
    if write: export(name, [o])
for n, o in [*obs.items(), *[(o.name, o) for o in pr.values()]]:
    if only and n not in only: continue
    if hasattr(M, "show"): M.show(n)
    if n.endswith("_small"): small(n, o)
    elif n.endswith("_props"): vertex(n, o, False)
    else: lightmap(n, o)
    cur = json.load(open(meta)) if os.path.exists(meta) else {}; cur.update({n: light[n]}); json.dump(cur, open(meta, "w"), indent=1)  # another run may be writing too
if not only or "glass" in only: 
    for o in gl: export(o.get("part", o.name), [o])
    json.dump({k: getattr(M, k) for k in getattr(M, "PUBLISH", [])}, open(f"{OUT}/places.json", "w"))
