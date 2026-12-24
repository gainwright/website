"""Building blocks for the school: flat faces with holes, boxes, windows, imported models. Metres, z up, sun from the south west."""
import bpy, bmesh, os, math, random
from mathutils import Vector, Matrix
HERE = os.path.dirname(os.path.abspath(__file__)); ASSETS = os.path.join(HERE, "..", "assets"); ART = os.path.join(HERE, "..", "art")

# name: (texture or None, metres per tile, tint, roughness, metalness)
MATS = {
  "brick": ("red_brick", 1.7, (1, 1, 1), 1, 0), "grass": ("Grass004", 2.6, (.70, .76, .60), 1, 0), "paving": ("concrete_tiles_02", 2.4, (1.75, 1.7, 1.6), 1, 0),
  "asphalt": ("asphalt_04", 3, (.8, .8, .82), 1, 0), "oak": ("oak_veneer_01", 1.6, (1.15, 1.08, .98), 1, 0), "ply": ("plywood", 1.8, (1.9, 1.95, 1.95), 1, 0),
  "laminate": ("laminate_floor_02", 2.2, (1.22, 1.24, 1.26), .75, 0), "court": ("rectangular_parquet", 2.0, (1.7, 1.55, 1.35), .55, 0), "herring": ("herringbone_parquet", 1.6, (1, 1, 1), .8, 0),
  "vinyl": (None, 1, (.30, .345, .355), .35, 0), "stone": ("granite_tile", 2.4, (2.3, 2.25, 2.15), .8, 0), "carpet": ("Carpet016", 1.4, (.16, .26, .24), 1, 0),
  "carpet_o": ("Carpet016", 1.4, (.95, .52, .16), 1, 0), "fabric": ("Fabric030", .6, (.5, .95, 1.7), 1, 0), "fabric_o": ("Fabric030", .6, (3.6, 1.7, .5), 1, 0),
  "wall": (None, 1, (.80, .80, .775), .8, 0), "wall_blue": (None, 1, (.055, .125, .20), .75, 0), "wall_green": (None, 1, (.10, .20, .165), .75, 0),
  "wall_ochre": (None, 1, (.56, .32, .085), .75, 0),
  "white": (None, 1, (.82, .82, .80), .45, 0), "board": (None, 1, (.9, .9, .9), .12, 0), "frame": (None, 1, (.035, .037, .04), .42, .4), "zinc": (None, 1, (.10, .11, .12), .5, .55),
  "roofing": (None, 1, (.23, .24, .24), .85, 0), "steel": (None, 1, (.62, .62, .62), .3, 1), "black": (None, 1, (.02, .02, .022), .5, 0), "worktop": (None, 1, (.055, .06, .07), .28, 0),
  "navy": (None, 1, (.025, .06, .16), .5, 0), "red": (None, 1, (.55, .05, .04), .5, 0), "yellow": (None, 1, (.85, .55, .05), .5, 0), "cream": (None, 1, (.78, .72, .58), .6, 0),
  "line_w": (None, 1, (.85, .85, .83), .4, 0), "line_b": (None, 1, (.03, .12, .36), .4, 0), "mat_blue": (None, 1, (.02, .10, .36), .55, 0), "soil": (None, 1, (.06, .042, .03), 1, 0),
  "cut": (None, 1, (.60, .60, .58), .9, 0), "ceil": ("@ceil", 1.2, (.86, .86, .85), .95, 0), "panel": (None, 1, (1, 1, 1), 1, 0), "panel_h": (None, 1, (1, 1, 1), 1, 0), "glass": (None, 1, (.8, .9, .9), .03, 0),
  "art": ("@art", 0, (1, 1, 1), .6, 0), "net": ("@net", 0, (1, 1, 1), .8, 0), "ball": ("@ball", 0, (1, 1, 1), .6, 0),
  "bk0": (None, 1, (.28, .05, .05), .7, 0), "bk1": (None, 1, (.04, .10, .22), .7, 0), "bk2": (None, 1, (.05, .17, .12), .7, 0), "bk3": (None, 1, (.62, .42, .10), .7, 0), "bk4": (None, 1, (.62, .58, .48), .7, 0), "bk5": (None, 1, (.07, .07, .08), .7, 0), "bk6": (None, 1, (.55, .20, .06), .7, 0), "bk7": (None, 1, (.24, .36, .45), .7, 0),
}
LIFT = set()   # materials don't lift, faces do: see Bucket.lift
_mats = {}
def tex_path(t, k="col"):
    if t.startswith("@"): return os.path.join(ART, t[1:] + ".png")
    return os.path.join(ASSETS, "tex", f"{t}_{k}.jpg")
def mat(name):
    if name in _mats: return _mats[name]
    t, size, tint, rough, metal = MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    b.inputs["Roughness"].default_value = min(1, rough); b.inputs["Metallic"].default_value = metal
    if t:
        im = nt.nodes.new("ShaderNodeTexImage"); im.image = bpy.data.images.load(tex_path(t), check_existing=True)
        mx = nt.nodes.new("ShaderNodeVectorMath"); mx.operation = "MULTIPLY"; mx.inputs[1].default_value = tint
        nt.links.new(im.outputs[0], mx.inputs[0]); nt.links.new(mx.outputs[0], b.inputs["Base Color"])
        if name == "net": nt.links.new(im.outputs[1], b.inputs["Alpha"])
    else: b.inputs["Base Color"].default_value = (*tint, 1)
    if name.startswith("panel"): b.inputs["Emission Color"].default_value = (1, .95, .88, 1); b.inputs["Emission Strength"].default_value = PANEL * (6 if name == "panel_h" else 1)
    _mats[name] = m; return m
PANEL = 9.0

class Bucket:
    """One mesh that gets one lightmap. Faces marked `lift` go up with the roof."""
    def __init__(s, name): s.name = name; s.v = []; s.f = []; s.m = []; s.uv = []; s.lift = []; s.names = []; s.up = False
    def mi(s, n):
        if n not in s.names: s.names.append(n)
        return s.names.index(n)
    def face(s, pts, m, uv=None, turn=False):
        pts = [Vector(p) for p in pts]; n = (pts[1] - pts[0]).cross(pts[2] - pts[0]).normalized(); i = len(s.v); s.v += pts
        s.f.append(tuple(range(i, i + len(pts)))); s.m.append(s.mi(m)); s.lift.append(s.up)
        if uv is None:
            k = 1 / (MATS[m][1] or 1); a = max(range(3), key=lambda q: abs(n[q]))
            uv = [((p.y, p.z) if a == 0 else (p.x, p.z) if a == 1 else (p.x, p.y)) for p in pts]
            uv = [(q * k, r * k) if not turn else (r * k, q * k) for q, r in uv]
        s.uv += uv
    def flat(s, o, u, v, m, holes=(), uv=None, turn=False, step=0):
        """A rectangle from corner o along u and v, facing u x v, with holes (a0,a1,b0,b1) in metres along u and v."""
        o, u, v = Vector(o), Vector(u), Vector(v); L, H = u.length, v.length; du, dv = u / L, v / H
        A = sorted({0, L, *[min(max(q, 0), L) for h in holes for q in h[:2]]}); B = sorted({0, H, *[min(max(q, 0), H) for h in holes for q in h[2:4]]})
        for a0, a1 in zip(A, A[1:]):
            for b0, b1 in zip(B, B[1:]):
                if a1 - a0 < 1e-5 or b1 - b0 < 1e-5: continue
                ca, cb = (a0 + a1) / 2, (b0 + b1) / 2
                if any(h[0] < ca < h[1] and h[2] < cb < h[3] for h in holes): continue
                P = [o + du * a + dv * b for a, b in ((a0, b0), (a1, b0), (a1, b1), (a0, b1))]
                s.face(P, m, [(uv[0] + (uv[2] - uv[0]) * a / L, uv[1] + (uv[3] - uv[1]) * b / H) for a, b in ((a0, b0), (a1, b0), (a1, b1), (a0, b1))] if uv else None, turn)
    def box(s, x0, y0, z0, x1, y1, z1, m, skip="", turn=False, rot=None):
        c = Vector(((x0 + x1) / 2, (y0 + y1) / 2, 0)); R = Matrix.Rotation(rot or 0, 3, "Z")
        P = lambda x, y, z: R @ (Vector((x, y, z)) - c) + c
        q = {"b": [(x0, y1, z0), (x1, y1, z0), (x1, y0, z0), (x0, y0, z0)], "t": [(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)],
             "s": [(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], "n": [(x1, y1, z0), (x0, y1, z0), (x0, y1, z1), (x1, y1, z1)],
             "w": [(x0, y1, z0), (x0, y0, z0), (x0, y0, z1), (x0, y1, z1)], "e": [(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)]}
        for k, p in q.items():
            if k in skip: continue
            k_ = 1 / (MATS[m][1] or 1); a = {"b": 2, "t": 2, "s": 1, "n": 1, "w": 0, "e": 0}[k]
            uv = [((p_[1], p_[2]) if a == 0 else (p_[0], p_[2]) if a == 1 else (p_[0], p_[1])) for p_ in p]
            s.face([P(*p_) for p_ in p], m, [(g * k_, h * k_) if not turn else (h * k_, g * k_) for g, h in uv])
    def cyl(s, x, y, z0, z1, r, m, n=16, r1=None, cap=True):
        r1 = r if r1 is None else r1; a = [(math.cos(2 * math.pi * i / n), math.sin(2 * math.pi * i / n)) for i in range(n)]
        for i in range(n):
            c, d = a[i], a[(i + 1) % n]; s.face([(x + c[0] * r, y + c[1] * r, z0), (x + d[0] * r, y + d[1] * r, z0), (x + d[0] * r1, y + d[1] * r1, z1), (x + c[0] * r1, y + c[1] * r1, z1)], m)
        if cap: s.face([(x + c[0] * r1, y + c[1] * r1, z1) for c in a], m); s.face([(x + c[0] * r, y + c[1] * r, z0) for c in a[::-1]], m)
    def build(s):
        me = bpy.data.meshes.new(s.name); me.from_pydata([tuple(p) for p in s.v], [], s.f); me.update()
        for n in s.names: me.materials.append(mat(n))
        me.polygons.foreach_set("material_index", s.m); l = me.uv_layers.new(name="UVMap"); l.data.foreach_set("uv", [c for u in s.uv for c in u])
        at = me.attributes.new("lift", "INT", "FACE"); at.data.foreach_set("value", [int(q) for q in s.lift])
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bm.to_mesh(me); bm.free()
        o = bpy.data.objects.new(s.name, me); bpy.context.scene.collection.objects.link(o); return o

_src = {}
def load(name, only=None, decimate=None, join=True, key=None):
    """Import a downloaded model once and return one joined object, kept out of the scene."""
    k = key or name
    if k in _src: return _src[k]
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f"{ASSETS}/models/{name}/{name}.gltf")
    new = [o for o in bpy.data.objects if o not in before]; ms = [o for o in new if o.type == "MESH"]
    for o in ms:
        w = o.matrix_world.copy(); o.parent = None; o.data.transform(w); o.matrix_world = Matrix()
    for o in new:
        if o.type != "MESH" or (only and not any(q == o.name or (q.endswith("*") and o.name.startswith(q[:-1])) for q in only)): bpy.data.objects.remove(o)
    ms = [o for o in bpy.data.objects if o not in before]
    bpy.ops.object.select_all(action="DESELECT")
    for o in ms:
        o.select_set(True)
        if o.data.uv_layers: o.data.uv_layers[0].name = "UVMap"
    bpy.context.view_layer.objects.active = ms[0]
    if len(ms) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    if decimate:
        d = o.modifiers.new("d", "DECIMATE"); d.ratio = decimate; bpy.ops.object.modifier_apply(modifier="d")
    me = o.data; bpy.data.objects.remove(o); _src[k] = me; return me

class Props:
    """Imported models in one room. Light is baked per vertex, so they are joined into one mesh."""
    def __init__(s, name): s.name = name; s.items = []
    def add(s, me, x, y, z=0, rot=0, scale=1, sz=None):
        M = Matrix.Translation((x, y, z)) @ Matrix.Rotation(rot, 4, "Z") @ Matrix.Diagonal((scale, scale, sz or scale, 1)); s.items.append((me, M))
    def build(s):
        obs = []
        for me, M in s.items:
            d = me.copy(); d.transform(M)
            if d.uv_layers: d.uv_layers[0].name = "UVMap"  # joining matches layers by name
            pass; o = bpy.data.objects.new(s.name, d); bpy.context.scene.collection.objects.link(o); obs.append(o)
        bpy.ops.object.select_all(action="DESELECT")
        for o in obs: o.select_set(True)
        bpy.context.view_layer.objects.active = obs[0]
        if len(obs) > 1: bpy.ops.object.join()
        o = bpy.context.view_layer.objects.active; o.name = s.name
        for l in list(o.data.uv_layers)[1:]: o.data.uv_layers.remove(l)
        return o
