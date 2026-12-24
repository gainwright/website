"""The tower crane and the digger, from two downloaded models (CC BY 4.0, see ATTRIBUTION.md), changed to suit the site: the crane is
mirrored, cut to our mast and given a cab you can sit in, the digger has its maker's names taken off."""
import bpy, os, math, numpy as np
from mathutils import Vector, Matrix
from kit import mat
EXT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "ext")
_got = {}
def bring(f):
    """Every piece of a file as (name, mesh in place), once."""
    if f not in _got:
        before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f"{EXT}/{f}.glb"); new = [o for o in bpy.data.objects if o not in before]; _got[f] = []
        for o in new:
            if o.type == "MESH": d = o.data.copy(); d.transform(o.matrix_world); _got[f].append((o.name, d))
        for o in new: bpy.data.objects.remove(o)
    return _got[f]
def pieces(me, keep):
    """A copy with only the loose pieces that `keep` says yes to, given each one's corners."""
    n = len(me.vertices); co = np.empty(n * 3, np.float32); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3); _, w = np.unique(np.round(co * 5000).astype(np.int64), axis=0, return_inverse=True); par = np.arange(w.max() + 1)
    def f(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    w = w.ravel()
    for p in me.polygons:
        a = f(w[p.vertices[0]])
        for q in p.vertices[1:]: par[f(w[q])] = a
    g = np.array([f(a) for a in w]); ok = {a: keep(co[g == a].min(0), co[g == a].max(0)) for a in np.unique(g)}
    import bmesh; bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[q for q in bm.faces if not ok[g[q.verts[0].index]]], context="FACES"); d = me.copy(); bm.to_mesh(d); bm.free(); return d
def give(me, name, M=None, flip=False):
    me = me.copy(); me.materials.clear(); me.materials.append(mat(name)); me.polygons.foreach_set("material_index", [0] * len(me.polygons))
    if M is not None: me.transform(M)
    if flip: me.flip_normals()
    if me.uv_layers: me.uv_layers[0].name = "UVMap"
    return me
def boxed(me, size):
    """Pictures laid on from whichever side a face looks to, for a model that came without."""
    l = me.uv_layers[0] if me.uv_layers else me.uv_layers.new(name="UVMap"); l.name = "UVMap"
    for p in me.polygons:
        a = max(range(3), key=lambda q: abs(p.normal[q]))
        for i in p.loop_indices: v = me.vertices[me.loops[i].vertex_index].co; l.data[i].uv = ((v.y, v.z) if a == 0 else (v.x, v.z) if a == 1 else (v.x, v.y)) if size == 1 else tuple(q / size for q in ((v.y, v.z) if a == 0 else (v.x, v.z) if a == 1 else (v.x, v.y)))
    return me
def lined(me, lo, hi):
    """Inside a cab, whatever faces you is grey plastic, not the paint outside."""
    c = (Vector(lo) + Vector(hi)) / 2; me.materials.append(mat("cabin"))
    for p in me.polygons:
        q = p.center
        if all(a < v < b for a, v, b in zip(lo, q, hi)) and p.normal.dot((c - q).normalized()) > .25: p.material_index = 1
    return me
def skin(me, eye):
    """Only the outer face of a thick pane, or the four of them you look through turn to fog."""
    import bmesh; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.dot((f.calc_center_median() - Vector(eye)).normalized()) < .35], context="FACES"); bm.to_mesh(me); bm.free(); return me
def cut(me, most=.45):
    """The ends of a brace are inside what it is welded to and get no light, so it needs some corners along the way that do."""
    import bmesh; bm = bmesh.new(); bm.from_mesh(me); l = [e for e in bm.edges if e.calc_length() > most]; bmesh.ops.subdivide_edges(bm, edges=l, cuts=2); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4]); bm.to_mesh(me); bm.free(); return me
MID = (.4, 1.4); DROP = -2.2; TROLLEY = 29.45
BARS = {*range(74, 86), *range(88, 100), 102, 103, 57, 58}
def crane(reach):
    """Meshes for the mast, for what turns (as if it stood at the origin, jib along +x, cab on the right) and for the hook."""
    M = Matrix.Diagonal((1, -1, 1, 1)) @ Matrix.Translation((-MID[0], -MID[1], DROP)); out = {"mast": [], "slew": [], "hook": [], "glass": []}
    for n, me in bring("tower_crane"):
        k, i = n.split(".")[0], int(n.split(".")[1][:3]); m = "tc"
        if "ROPE" in n or i in (56, 73): continue
        if "GLASS" in n: out["glass"].append(skin(give(me, "glass", M, True), (2.2, -2.75, 38.6))); continue
        if "CONCRETE" in n: m = "conc_f"
        elif k == "Cube" and i in BARS: m = "tcbar"
        elif k == "Cylinder" and i in (16, 14, 15, 18, 19): m = "tcbar"
        elif k == "Plane" and i in (24, 26, 28, 29, 30, 32, 34, 35, 40, 41, 43, 44, 45): m = "tcbar"
        elif "IRON" in n: m = "iron"
        if (k == "Cube" and i == 68) or (k == "Plane" and i == 25): out["hook"].append(give(me, m if i == 68 else "steelw", Matrix.Diagonal((1, -1, 1, 1)) @ Matrix.Translation((-TROLLEY, -MID[1], -38.78)), True)); continue
        T = M
        if (k == "Cube" and i in range(62, 68)) or (k == "Cylinder" and i in (10, 11)): T = Matrix.Translation((reach - TROLLEY + MID[0], 0, 0)) @ M
        still = (k == "Cube" and (i == 52 or i == 86 or 74 <= i <= 85)) or (k == "Cylinder" and i in (16, 17)) or (k == "Plane" and i == 29)
        me = give(me, m, T, True); me = cut(me) if m == "tcbar" else lined(me, (1.3, -4.2, 36.9), (3.4, -1.3, 39.9)) if m == "tc" else me; out["mast" if still else "slew"].append(boxed(me, 3.2) if m == "conc_f" else me)
    return out
BACK = 2.54
def digger():
    """The digger, facing +y over the middle of its tracks, and its glass."""
    T = Matrix.Translation((0, BACK, 0)) @ Matrix.Rotation(-math.pi / 2, 4, "Z"); by = {"HEAVY_WHEIGHT_A": "cat", "GREY_METAL": "track", "CHROME": "chrome", "BLACK_MATE": "iron", "METAL_DARK_GRAY": "frame_d"}; out = []; glass = []
    for n, me in bring("excavator"):
        m = me.materials[0].name.split(".")[0]
        if m == "CAR_GLASS": glass.append(give(me, "glass", T)); continue
        # The maker's name and the model number are set into the panels like tiles, so they stay, in the colour of the panel around them.
        if m == "WHITE_MATE": out.append(boxed(give(me, "iron", T), 1)); continue
        if m == "BLACK_BLACK": out.append(boxed(give(me, "iron", T), 1)); continue
        if m == "HEAVY_WHEIGHT_A":  # the corner of its badge
            def badge(a, b): return max(b - a) < .3 and a[0] > 4 and 1.4 < a[2] and b[2] < 1.72
            out.append(boxed(give(pieces(me, badge), "iron", T), 1)); me = pieces(me, lambda a, b: not badge(a, b))
        if m == "BLACK_MATE":
            def name(a, b): return (3.1 < a[0] and b[0] < 3.7 and a[2] > 1.9 and b[2] < 2.25) or (a[0] > -1 and b[0] < 0 and a[2] > 4)
            out.append(boxed(give(pieces(me, name), "cat", T), 1.6)); me = pieces(me, lambda a, b: not name(a, b))
        me = boxed(give(me, by[m], T), 1.6 if m == "HEAVY_WHEIGHT_A" else 1); out.append(lined(me, (-1.3, 0, 1.44), (-.18, 1.75, 3.15)) if m == "HEAVY_WHEIGHT_A" else me)
    return out, glass
