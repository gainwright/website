"""A made-up garden room firm's showroom garden: one room in three sizes, three ways to use it, in a back garden with a fence, a deck and lavender.
Metres. The front of the room is y = 0 and looks south (towards -y). The floor inside is z = 0, the lawn is G."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *; import kit
import numpy as np, json
MATS.update({
  "clad": ("cedar", 1.5, (1.2, 1.18, 1.15), 1, 0), "clad_black": ("weathered_plank_siding", 1.3, (.30, .31, .33), 1, 0), "clad_sage": ("white_planks_clean", 1.35, (.34, .42, .35), .9, 0), "clad_silver": ("wood_planks_grey", 1.5, (1.75, 1.62, 1.45), 1, 0),
  "soffit": ("cedar", 1.5, (1.1, 1.1, 1.1), 1, 0), "deck": ("wood_planks_grey", 1.0, (1.0, 1.0, 1.04), 1, 0), "fence": ("wood_planks_grey", 1.25, (1.35, 1.0, .68), 1, 0), "post": ("hinoki_planks", 1.6, (1.1, .95, .74), 1, 0),
  "tiles": ("grey_roof_tiles_02", 2.6, (.9, .8, .75), 1, 0), "floor": ("laminate_floor_02", 2.0, (1.32, 1.28, 1.2), .7, 0), "oakv": ("white_oak_veneer", 1.4, (1.35, 1.2, 1.0), .8, 0), "rope": (None, 1, (.045, .042, .04), .9, 0), "slate": ("asphalt_04", .9, (.95, .92, 1.05), 1, 0),
  "teal": ("Fabric030", .5, (.20, .95, 1.55), 1, 0), "oat": ("Fabric030", .5, (3.4, 3.0, 2.9), 1, 0), "rust": ("Fabric030", .5, (2.6, .75, .35), 1, 0), "rug": ("Carpet016", 1.2, (1.7, 1.6, 1.45), 1, 0), "rubber": ("Carpet016", 1.2, (.16, .17, .18), 1, 0),
  "wall_sage": (None, 1, (.20, .27, .22), .8, 0), "wall_clay": (None, 1, (.50, .24, .15), .8, 0), "screen": (None, 1, (.008, .009, .011), .12, 0), "alu": (None, 1, (.55, .56, .58), .35, .9), "iron": (None, 1, (.03, .03, .033), .45, .5), "mirror": (None, 1, (.86, .88, .88), .02, 1),
  "epdm": (None, 1, (.13, .135, .14), .85, 0), "leaf2": (None, 1, (.085, .15, .07), .7, 0), "leaf3": (None, 1, (.20, .25, .08), .8, 0),
  "stem": (None, 1, (.17, .24, .12), .9, 0), "lav": (None, 1, (.24, .15, .50), .9, 0), "leaf": (None, 1, (.12, .20, .075), .8, 0), "mat_a": (None, 1, (.20, .33, .38), .8, 0), "ball_g": (None, 1, (.36, .42, .37), .5, 0), "lampdisc": (None, 1, (1, .92, .8), 1, 0), "upvc": (None, 1, (.85, .85, .84), .4, 0), "pane": (None, 1, (.02, .025, .03), .05, 0),
})
R = json.load(open(f"{ART}/regions.json")); G = -.32; T = .18; CEIL = 2.3; DOOR = 2.1; WALL = 2.42; ROOF = 2.70; DY = 2.7
SIZES = {"s": (4.0, 3.0, 2.4), "m": (5.5, 3.5, 3.3), "l": (7.0, 4.2, 4.2)}; USES = ("office", "snug", "gym"); LIGHTWELL = []
def opening(s): W, D, O = SIZES[s]; return -W / 2 + .5, -W / 2 + .5 + O
def slim(s): W = SIZES[s][0]; return (W / 2 - .78, W / 2 - .42)
B = {}; P = {}; TAG = {}; GL = {}; LAMPS_AT = []; rnd = random.Random(4)
def bucket(n): return B.setdefault(n, Bucket(n))
def props(n): return P.setdefault(n, Props(n))

# ---- soft and round things made here
def soft(boxes):
    """Boxes with round edges, for cushions and upholstery: (x0, y0, z0, x1, y1, z1, radius, material[, puff])."""
    out = bpy.data.meshes.new("soft"); bm = bmesh.new(); names = []; uvl = bm.loops.layers.uv.new("UVMap")
    for q in boxes:
        x0, y0, z0, x1, y1, z1, r, m = q[:8]; puff = q[8] if len(q) > 8 else 0
        if m not in names: names.append(m); out.materials.append(mat(m))
        t = bmesh.new(); bmesh.ops.create_cube(t, size=1)
        for v in t.verts: v.co = Vector(((x0 + x1) / 2 + v.co.x * (x1 - x0), (y0 + y1) / 2 + v.co.y * (y1 - y0), (z0 + z1) / 2 + v.co.z * (z1 - z0)))
        if puff: bmesh.ops.subdivide_edges(t, edges=t.edges[:], cuts=5, use_grid_fill=True)
        else: bmesh.ops.bevel(t, geom=t.edges[:] + t.verts[:], offset=r, segments=3, profile=.5, affect="EDGES")
        if puff:
            c = Vector(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); h = Vector((x1 - x0, y1 - y0, z1 - z0)) / 2
            for v in t.verts:
                u = Vector([(v.co[i] - c[i]) / h[i] for i in range(3)]); n = u.length and (abs(u.x) ** 5 + abs(u.y) ** 5 + abs(u.z) ** 5) ** .2; w = u / n if n else u
                thin = min(range(3), key=lambda i: h[i]); a, b = [i for i in range(3) if i != thin]; w[thin] *= 1 - .75 * max(abs(w[a]), abs(w[b])) ** 4 * puff; v.co = Vector([c[i] + w[i] * h[i] for i in range(3)])
        k = 1 / (MATS[m][1] or 1); vs = {v: bm.verts.new(v.co) for v in t.verts}; t.normal_update()
        for f in t.faces:
            g = bm.faces.new([vs[v] for v in f.verts]); g.material_index = names.index(m); g.smooth = True; ax = max(range(3), key=lambda i: abs(f.normal[i]))
            for l in g.loops: p = l.vert.co; l[uvl].uv = (p.y * k, p.z * k) if ax == 0 else (p.x * k, p.z * k) if ax == 1 else (p.x * k, p.y * k)
        t.free()
    bm.to_mesh(out); bm.free(); return out
def ball(r, m, sx=1, sy=1, sz=1, seg=24):
    me = bpy.data.meshes.new("ball"); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=r, calc_uvs=False); bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    bm.loops.layers.uv.new("UVMap")
    for f in bm.faces: f.smooth = True
    bm.to_mesh(me); bm.free(); me.materials.append(mat(m)); return me
def tube(pts, r, m, n=8):
    """A bent rod or rope through some points."""
    pts = [Vector(p) for p in pts]; v = []; f = []
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized(); a = d.cross(Vector((0, 0, 1)) if abs(d.z) < .9 else Vector((1, 0, 0))).normalized(); b = d.cross(a)
        v += [p + (a * math.cos(2 * math.pi * j / n) + b * math.sin(2 * math.pi * j / n)) * r for j in range(n)]
    for i in range(len(pts) - 1): f += [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for j in range(n)]
    f += [tuple(range(n))[::-1], tuple(range((len(pts) - 1) * n, len(pts) * n))]
    me = bpy.data.meshes.new("tube"); me.from_pydata([tuple(q) for q in v], [], f); me.uv_layers.new(name="UVMap"); me.materials.append(mat(m)); me.polygons.foreach_set("use_smooth", [True] * len(f)); return me
def lavender(seed, h=.5, n=78, spread=.24):
    """A clump of lavender: grey-green stems leaning out, a purple spike on most of them, and a low skirt of leaves."""
    g = random.Random(seed); v = []; f = []; mi = []
    def spike(a, b, r0, r1, m, k=3):
        d = (b - a).normalized(); s = d.cross(Vector((0, 0, 1)) if abs(d.z) < .95 else Vector((1, 0, 0))).normalized(); t = d.cross(s); i = len(v)
        for p, r in ((a, r0), (b, r1)): v.extend(p + (s * math.cos(2 * math.pi * j / k) + t * math.sin(2 * math.pi * j / k)) * r for j in range(k))
        for j in range(k): f.append((i + j, i + (j + 1) % k, i + k + (j + 1) % k, i + k + j)); mi.append(m)
    for i in range(n):
        a = g.random() * 6.283; r = spread * .35 * math.sqrt(g.random()); lean = g.random() ** .7 * .62; H = h * g.uniform(.72, 1.05) * (1 - .25 * lean); b = Vector((math.cos(a) * r, math.sin(a) * r, 0)); a += g.uniform(-.5, .5)
        m = b + Vector((math.cos(a) * lean * H * .35, math.sin(a) * lean * H * .35, H * .55)); e = b + Vector((math.cos(a) * lean * H * .95, math.sin(a) * lean * H * .95, H)); spike(b, m, .0022, .002, 0); spike(m, e, .002, .0016, 0)
        d = (e - m).normalized(); L = g.uniform(.05, .085); w = g.uniform(.0065, .0095)
        for q in range(2): c = e - d * (L * (1 - q * .5)); spike(c, c + d * L * .3, w * .5, w * (1.15 - q * .25), 1, 4); spike(c + d * L * .3, c + d * L * .52, w * (1.15 - q * .25), w * .35, 1, 4)
    for i in range(n):
        a = g.random() * 6.283; r = spread * .5 * math.sqrt(g.random()); b = Vector((math.cos(a) * r, math.sin(a) * r, 0)); e = b + Vector((math.cos(a) * g.uniform(.02, .12), math.sin(a) * g.uniform(.02, .12), g.uniform(.10, .24))); spike(b, e, .0045, .001, 0)
    me = bpy.data.meshes.new("lav"); me.from_pydata([tuple(q) for q in v], [], f); me.uv_layers.new(name="UVMap"); me.materials.append(mat("stem")); me.materials.append(mat("lav")); me.polygons.foreach_set("material_index", mi); return me

def bush(seed, r=.5, h=.8, n=1500, leaf=.052, m="leaf"):
    """A garden shrub: a rounded shell of small leaves over a dark middle."""
    g = random.Random(seed); v = []; f = []; mi = []; lumps = [(Vector((g.uniform(-.5, .5) * r, g.uniform(-.5, .5) * r, h * g.uniform(.4, .72))), g.uniform(.45, .68)) for _ in range(6)]
    for i in range(n):
        c, k = g.choice(lumps); d = Vector((g.gauss(0, 1), g.gauss(0, 1), g.gauss(.25, 1))).normalized(); p = c + Vector((d.x * r * k, d.y * r * k, d.z * h * k * .62)) * g.uniform(.72, 1.04)
        if p.z < .02: continue
        q = (d + Vector((g.uniform(-.7, .7), g.uniform(-.7, .7), g.uniform(-.2, .8)))).normalized(); s = q.cross(Vector((g.uniform(-1, 1), g.uniform(-1, 1), g.uniform(-1, 1)))).normalized(); L = leaf * g.uniform(.7, 1.25); j = len(v); w = s * L * .27; m_ = p + q * L * .5 + d * L * .1
        v += [p, m_ + w, p + q * L, m_ - w]; f.append((j, j + 1, j + 2, j + 3)); mi.append(0)
    me = bpy.data.meshes.new("bush"); me.from_pydata([tuple(q) for q in v], [], f); me.uv_layers.new(name="UVMap"); me.materials.append(mat(m)); return me

def outside(s):
    W, D, O = SIZES[s]; b = bucket(f"out_{s}"); x0, x1 = -W / 2, W / 2; a, c = opening(s); q0, q1 = slim(s); lo = -.26; H = WALL - lo; gl = GL.setdefault(s, [])
    b.flat((x0, 0, lo), (W, 0, 0), (0, 0, H), "clad", [(a - x0, c - x0, -lo - .02, DOOR - lo), (q0 - x0, q1 - x0, .28 - lo, DOOR - lo)])
    b.flat((x1, 0, lo), (0, D, 0), (0, 0, H), "clad", [(.55, .95, .28 - lo, DOOR - lo)]); b.flat((x1, D, lo), (-W, 0, 0), (0, 0, H), "clad"); b.flat((x0, D, lo), (0, -D, 0), (0, 0, H), "clad")
    # reveals and the frames of the two tall windows
    b.flat((a, 0, -.02), (0, T, 0), (0, 0, DOOR + .02), "frame"); b.flat((c, T, -.02), (0, -T, 0), (0, 0, DOOR + .02), "frame"); b.flat((a, T, DOOR), (c - a, 0, 0), (0, -T, 0), "frame"); b.flat((a, 0, -.02), (c - a, 0, 0), (0, T, 0), "frame")
    e = .045
    for p0, p1, y0, y1, z0, z1 in ((q0, q0 + e, .02, .11, .28, DOOR), (q1 - e, q1, .02, .11, .28, DOOR), (q0, q1, .02, .11, .28, .28 + e), (q0, q1, .02, .11, DOOR - e, DOOR)): b.box(p0, y0, z0, p1, y1, z1, "frame")
    for y0, y1, z0, z1 in ((.55, .55 + e, .28, DOOR), (.95 - e, .95, .28, DOOR), (.55, .95, .28, .28 + e), (.55, .95, DOOR - e, DOOR)): b.box(x1 - .11, y0, z0, x1 - .02, y1, z1, "frame")
    gl += [("y", q0, q1, .28, DOOR, .06), ("x", .55, .95, .28, DOOR, x1 - .065)]
    # roof: a cedar soffit reaching over the deck, clad edge, dark trim
    r = b; r.up = True; X0, X1, Y0, Y1 = x0 - .28, x1 + .28, -.85, D + .12; Z = WALL
    r.flat((X0, Y1, Z), (X1 - X0, 0, 0), (0, Y0 - Y1, 0), "soffit", [(x0 - X0 + T, x1 - X0 - T, Y1 - D + T, Y1 - T)], turn=False)
    for o, u, L in (((X0, Y0), (1, 0), X1 - X0), ((X1, Y0), (0, 1), Y1 - Y0), ((X1, Y1), (-1, 0), X1 - X0), ((X0, Y1), (0, -1), Y1 - Y0)): r.flat((*o, Z), (u[0] * L, u[1] * L, 0), (0, 0, ROOF - Z), "clad")
    for k0, l0, k1, l1 in ((X0 - .02, Y0 - .02, X1 + .02, Y0 + .06), (X0 - .02, Y1 - .06, X1 + .02, Y1 + .02), (X0 - .02, Y0 + .06, X0 + .06, Y1 - .06), (X1 - .06, Y0 + .06, X1 + .02, Y1 - .06)): r.box(k0, l0, ROOF, k1, l1, ROOF + .05, "zinc")
    r.flat((X0, Y0, ROOF), (X1 - X0, 0, 0), (0, Y1 - Y0, 0), "epdm"); n = {"s": 3, "m": 4, "l": 5}[s]
    for i in range(n): x = x0 + .45 + (W - .9) * i / (n - 1); disc(r, x, -.45, Z - .003, .042); LAMPS_AT.append((s, None, "down", x, -.45, Z - .03, 16))
    r.up = False; b.flat((x0 + T, T, WALL), (W - 2 * T, 0, 0), (0, D - 2 * T, 0), "cut") if False else None
    for y0, y1, k0, k1 in ((0, T, x0, x1), (D - T, D, x0, x1), (T, D - T, x0, x0 + T), (T, D - T, x1 - T, x1)): b.flat((k0, y0, WALL - .001), (k1 - k0, 0, 0), (0, y1 - y0, 0), "cut")
    # up and down light by the door
    x = (c + q0) / 2 if q0 - c > .3 else x0 + .25
    b.cyl(x, -.075, 1.62, 1.84, .036, "frame", 14); b.box(x - .02, -.05, 1.7, x + .02, 0, 1.76, "frame"); disc(b, x, -.075, 1.619, .026); disc(b, x, -.075, 1.841, .026, True); LAMPS_AT.extend([(s, None, "down", x, -.075, 1.6, 7), (s, None, "up", x, -.075, 1.86, 7)])
    # deck, its edge, a step and the rope rail
    d0, d1, z = x0 - .3, x1 + .3, -.03; b.flat((d0, -DY, z), (d1 - d0, 0, 0), (0, DY, 0), "deck", turn=True); b.flat((d0, -DY, G), (d1 - d0, 0, 0), (0, 0, z - G), "deck", turn=True); b.flat((d1, -DY, G), (0, DY, 0), (0, 0, z - G), "deck", turn=True); b.flat((d0, 0, G), (0, -DY, 0), (0, 0, z - G), "deck", turn=True)
    b.flat((d0, 0, z), (x0 - d0, 0, 0), (0, .3, 0), "deck", turn=True) ; b.flat((x1, 0, z), (d1 - x1, 0, 0), (0, .3, 0), "deck", turn=True); b.flat((d0, .3, G), (.3, 0, 0), (0, 0, z - G), "deck") if False else None
    b.box(-.75, -DY - .32, G, .75, -DY, G + .145, "deck", skip="nb", turn=True); b.box(x0 + .02, .02, G, x1 - .02, D - .02, -.26, "black", skip="tb")
    k = props(f"deck_{s}"); posts = [(d0 + .06, -.12), (d0 + .06, -DY / 2), (d0 + .06, -DY + .06), ((d0 - .8) / 2, -DY + .06) if W > 4.5 else None, (-.86, -DY + .06), (.86, -DY + .06), ((d1 + .8) / 2, -DY + .06) if W > 4.5 else None, (d1 - .06, -DY + .06), (d1 - .06, -DY / 2), (d1 - .06, -.12)]; posts = [p for p in posts if p]
    for x, y in posts: b.box(x - .048, y - .048, z, x + .048, y + .048, .86, "post", skip="b"); b.box(x - .055, y - .055, .86, x + .055, y + .055, .885, "post")
    for (ax, ay), (bx, by) in zip(posts, posts[1:]):
        if ax == -.86 and bx == .86: continue
        for zz in (.74, .38): L = math.hypot(bx - ax, by - ay); k.add(tube([(ax + (bx - ax) * t / 14, ay + (by - ay) * t / 14, zz - .10 * L / 1.35 * (1 - (2 * t / 14 - 1) ** 2)) for t in range(15)], .013, "rope", 7), 0, 0)
    # lavender in front of the deck, pots by the door, a table outside
    lav = [LAV[i] for i in range(4)]
    for u0, u1, y in ((d0 + .1, -1.1, -DY - .42), (1.1, d1 - .1, -DY - .42)):
        x = u0 + .15
        while x < u1: k.add(rnd.choice(lav), x, y + rnd.uniform(-.1, .12), G + .03, rnd.random() * 6.28, rnd.uniform(.85, 1.12)); x += rnd.uniform(.27, .36)
    y = -DY
    while y < -.2: k.add(rnd.choice(lav), d0 - .33 + rnd.uniform(-.08, .08), y, G + .03, rnd.random() * 6.28, rnd.uniform(.8, 1.05)); y += rnd.uniform(.28, .38)
    pot = load("potted_plant_02", decimate=.22); k.add(pot, a - .27 if a - x0 > .45 else x0 + .22, -.36, z, .4, .85)
    if s != "s": ts = load("outdoor_table_chair_set_01"); k.add(ts, d1 - 1.05, -1.45, z, .5)
    else: k.add(load("watering_can_metal_01", decimate=.5), d1 - .4, -.5, z, .8, 1.3)
    # the lawn, with this room's shadow on it
    y = bucket(f"lawn_{s}"); y.flat((-7, -13.5, G), (14, 0, 0), (0, 19.3, 0), "grass")
    y.flat((-.6, -13.5, G + .012), (1.2, 0, 0), (0, 13.5 - DY - .32, 0), "paving")
    for u in ((d0 - .62, -DY - .75, -.95, -DY + 0), (.95, -DY - .75, d1 + .1, -DY + 0), (d0 - .62, -DY, d0, .3)): y.flat((u[0], u[1], G + .03), (u[2] - u[0], 0, 0), (0, u[3] - u[1], 0), "slate")
    e = .07
    for u in ((d0 - .62 - e, -DY - .75 - e, -.95, -DY - .75), (d0 - .62 - e, -DY - .75, d0 - .62, .3), (-.95, -DY - .75 - e, -.95 + e, -DY), (.95 - e, -DY - .75 - e, d1 + .1 + e, -DY - .75), (.95 - e, -DY - .75, .95, -DY), (d1 + .1, -DY - .75, d1 + .1 + e, -DY)): y.box(u[0], u[1], G, u[2], u[3], G + .07, "post", skip="b")
def disc(b, x, y, z, r, up=False):
    pts = [(x + math.cos(a) * r, y + math.sin(a) * r, z) for a in [2 * math.pi * i / 16 for i in range(16)]]; b.face(pts if up else pts[::-1], "lampdisc")

def room(s, u):
    W, D, O = SIZES[s]; n = f"in_{s}_{u}"; b = bucket(n); k = props(n); x0, x1, y0, y1 = -W / 2 + T, W / 2 - T, T, D - T; L, M = x1 - x0, y1 - y0; a, c = opening(s); q0, q1 = slim(s)
    feat = {"office": "wall_sage", "snug": "wall_clay", "gym": "wall"}[u]
    b.flat((x0, y0, 0), (L, 0, 0), (0, M, 0), "rubber" if u == "gym" else "floor", turn=u != "gym")
    b.flat((x0, y1, 0), (L, 0, 0), (0, 0, CEIL), feat); b.flat((x1, y0, 0), (-L, 0, 0), (0, 0, CEIL), "wall", [(x1 - c, x1 - a, -1, DOOR), (x1 - q1, x1 - q0, .28, DOOR)])
    b.flat((x0, y0, 0), (0, M, 0), (0, 0, CEIL), "wall"); b.flat((x1, y1, 0), (0, -M, 0), (0, 0, CEIL), "wall", [(y1 - .95, y1 - .55, .28, DOOR)])
    for w0, w1 in ((q0, q1),): b.flat((w0, T, .28), (w1 - w0, 0, 0), (0, -.07, 0), "wall") if False else b.box(w0, .11, .27, w1, T, .28, "wall", skip="b"); b.flat((w0, .11, .28), (0, T - .11, 0), (0, 0, DOOR - .28), "wall"); b.flat((w1, T, .28), (0, .11 - T, 0), (0, 0, DOOR - .28), "wall"); b.flat((w0, T, DOOR), (w1 - w0, 0, 0), (0, .11 - T, 0), "wall")
    xx = W / 2 - .11; b.flat((x1, .55, .28), (xx - x1, 0, 0), (0, .4, 0), "wall"); b.flat((xx, .55, .28), (x1 - xx, 0, 0), (0, 0, DOOR - .28), "wall") ; b.flat((x1, .95, .28), (xx - x1, 0, 0), (0, 0, DOOR - .28), "wall"); b.flat((xx, .55, DOOR), (x1 - xx, 0, 0), (0, .4, 0), "wall")
    h = .09
    if u != "gym": b.box(x0, y1 - .015, 0, x1, y1, h, "white", skip="bn"); b.box(x0, y0, 0, x0 + .015, y1, h, "white", skip="bw"); b.box(x1 - .015, y0, 0, x1, y1, h, "white", skip="be")
    b.up = True; b.flat((x0, y1, CEIL), (L, 0, 0), (0, -M, 0), "white"); nx = {"s": 2, "m": 3, "l": 4}[s]
    for i in range(nx):
        for j in range(2): x = x0 + L * (i + .5) / nx; y = y0 + M * (.27 + .5 * j); disc(b, x, y, CEIL - .003, .042); LAMPS_AT.append((s, u, "down", x, y, CEIL - .03, 15))
    b.up = False; big = s != "s"; pic = lambda key, x, z, w, hh, side="n": art(b, key, x, z, w, hh, side, x0, x1, y1)
    if u == "office":
        # a desk that looks out at the garden
        w = min(1.7, L * .5); cx = x0 + L * (.46 if s == "s" else .42); dy = y0 + M * (.42 if s == "s" else .45); t = .745
        b.box(cx - w / 2, dy, t - .03, cx + w / 2, dy + .72, t, "oakv", turn=False)
        for ex in (cx - w / 2 + .06, cx + w / 2 - .1):
            for ey in (dy + .06, dy + .62): b.box(ex, ey, 0, ex + .04, ey + .04, t - .03, "iron", skip="b")
            b.box(ex, dy + .1, t - .07, ex + .04, dy + .62, t - .03, "iron")
        k.add(chair(), cx - .05, dy + .95, 0, 0)
        b.box(cx - .34, dy + .14, t + .13, cx + .34, dy + .16, t + .52, "alu"); b.face([(cx + .33, dy + .1605, t + .14), (cx - .33, dy + .1605, t + .14), (cx - .33, dy + .1605, t + .51), (cx + .33, dy + .1605, t + .51)], "screen"); b.box(cx - .03, dy + .11, t, cx + .03, dy + .14, t + .36, "alu"); b.box(cx - .13, dy + .06, t, cx + .13, dy + .24, t + .008, "alu")
        b.box(cx - .23, dy + .36, t, cx + .2, dy + .49, t + .012, "white"); b.box(cx + .27, dy + .38, t, cx + .33, dy + .48, t + .02, "white")
        k.add(load("desk_lamp_arm_01", decimate=.25), cx + w / 2 - .2, dy + .3, t + .09, 2.2, .85); b.cyl(cx - w / 2 + .3, dy + .42, t, t + .095, .04, "rust" if False else "wall_clay", 20)
        for i, (m, hh) in enumerate((("bk1", .03), ("bk4", .025), ("bk6", .02))): b.box(cx - w / 2 + .12, dy + .12 + i * .01, t + sum(q[1] for q in (("", .03), ("", .025), ("", .02))[:i]), cx - w / 2 + .36, dy + .29, t + sum(q for q in (.03, .025, .02)[:i + 1]), m)
        shelf(b, k, x1 - .36 - (1.1 if big else .95), x1 - .34 + .0, y1)
        if big: k.add(load("modern_wooden_cabinet", decimate=.35), x0 + 1.35 if s == "l" else x0 + 1.3, y1 - .3, 0, 0, 1 if s == "l" else .85); pic("rec", x0 + (1.0 if s == "l" else .9), 1.45, 0, 0) if False else None
        X = x0 + (1.35 if s == "l" else 1.3); 
        if big:
            for i, key in enumerate(("k0", "k3")): pic(key, X - .42 + i * .84, 1.5, .56, .74)
            k.add(load("ceramic_vase_01", decimate=.3), X - .55, y1 - .28, .68 * (1 if s == "l" else .85), 0, .8)
        else: pic("k3", x0 + .75, 1.5, .5, .66)
        k.add(load("potted_plant_01", decimate=.16), x0 + .36, y0 + (.5 if big else .42), 0, .7, 1.0)
        if big: b.box(cx - 1.2, dy - .35, 0, cx + 1.2, dy + 1.35, .012, "rug", skip="b")
        if s == "l": k.add(load("mid_century_lounge_chair"), x1 - .85, y0 + 1.35, 0, -.9, .85)
        SEATS[s, u] = [(cx - .05, dy + 1.0, 1.2, (cx - .05, -6, .7), "At the desk")]
    if u == "snug":
        w = {"s": 1.75, "m": 2.15, "l": 2.5}[s]; cx = x0 + w / 2 + .3 + (.35 if s == "l" else 0); yb = y1 - .06
        b.box(x0 + .02, yb - 2.05, 0, min(x1 - .3, cx + w / 2 + .5), yb - .25, .014, "rug", skip="b"); k.add(sofa(w), cx, yb, 0)
        k.add(load("throw_pillows_01", decimate=.5), cx - w / 2 + .52, yb - .45, .43, 0, .8); k.add(load("modern_coffee_table_01", decimate=.6), cx, yb - 1.45, .014, math.pi / 2, .95)
        # telly on oak slats, on the right hand wall
        t0 = y0 + max(1.0, M * .42); t1 = y1 - .12; b.box(x1 - .02, t0, .0, x1 - .001, t1, 2.3, "black", skip="e"); yy = t0
        while yy < t1 - .02: b.box(x1 - .045, yy, .0, x1 - .02, yy + .028, 2.3, "oakv", skip="etb"); yy += .046
        tc = (t0 + t1) / 2; tw = min(1.23, t1 - t0 - .12); th = tw * .5625; b.box(x1 - .09, tc - tw / 2, 1.0, x1 - .05, tc + tw / 2, 1.0 + th, "black"); b.face([(x1 - .0905, tc + tw / 2 - .008, 1.008), (x1 - .0905, tc - tw / 2 + .008, 1.008), (x1 - .0905, tc - tw / 2 + .008, .992 + th), (x1 - .0905, tc + tw / 2 - .008, .992 + th)], "screen")
        b.box(x1 - .40, t0 + .1, .18, x1 - .05, t1 - .1, .46, "oakv"); k.add(load("potted_plant_04"), x1 - .22, t0 + .3, .46, 0, 1.3)
        for i, key in enumerate(("k0", "k5") if big else ("k5",)): pic(key, cx - (.42 if big else 0) + i * .84, 1.62, .56, .74)
        k.add(load("wicker_basket_01", decimate=.3), x0 + .3, y0 + .55, 0, .3, 1.35)
        k.add(tube([(cx + w / 2 + .22, yb - .16, .02), (cx + w / 2 + .22, yb - .16, 1.62), (cx + w / 2 + .16, yb - .2, 1.74), (cx + w / 2 + .02, yb - .28, 1.78)], .011, "iron"), 0, 0); b.cyl(cx + w / 2 + .22, yb - .16, 0, .02, .13, "iron", 24); b.cyl(cx + w / 2 - .04, yb - .31, 1.6, 1.76, .10, "iron", 24, .045); LAMPS_AT.append((s, u, "bulb", cx + w / 2 - .04, yb - .31, 1.62, 5))
        if s == "l": k.add(load("mid_century_lounge_chair"), x0 + .75, y0 + 1.05, 0, 2.5, .85)
        k.add(load("potted_plant_01", decimate=.16), x1 - .4, y0 + 1.0 - .55 + .0, 0, 2.1, .95) if False else None
        SEATS[s, u] = [(cx, yb - .42, 1.12, (cx + .5, -6, .7), "On the sofa")]
    if u == "gym":
        # mirror on the left, weights along the back
        b.box(x0, y0 + .35, .12, x0 + .012, y1 - .3, 2.08, "black", skip="w"); b.flat((x0 + .0125, y0 + .36, .13), (0, M - .67, 0), (0, 0, 1.94), "mirror"); rx = x0 + (.9 if s == "s" else 1.15); w = 1.3
        for ex in (rx - w / 2, rx + w / 2 - .05): b.box(ex, y1 - .5, 0, ex + .05, y1 - .1, .05, "iron"); b.box(ex, y1 - .18, .05, ex + .05, y1 - .12, .86, "iron")
        for zz in (.36, .74): b.box(rx - w / 2, y1 - .42, zz, rx + w / 2, y1 - .12, zz + .03, "iron")
        for j, zz in enumerate((.39, .77)):
            for i in range(5): r_ = .075 - .012 * j - .004 * i; k.add(dumbbell(r_), rx - w / 2 + .15 + i * .25, y1 - .27, zz + r_)
        k.add(kettle(.115), rx + w / 2 + .3, y1 - .3, 0, .3); k.add(kettle(.095), rx + w / 2 + .58, y1 - .28, 0, 1.0)
        if s != "s":
            bx = x1 - .62  # wall bars
            for ex in (bx - .45, bx + .41): b.box(ex, y1 - .16, 0, ex + .04, y1, 2.2, "oakv", skip="bn")
            for i in range(11): k.add(tube([(bx - .42, y1 - .10, .25 + i * .18), (bx + .42, y1 - .10, .25 + i * .18)], .017, "post", 10), 0, 0)
        mx = x0 + L * (.55 if s == "s" else .5); my = y0 + M * .30; b.box(mx - .92, my - .31, 0, mx + .92, my + .31, .012, "mat_a", skip="b"); k.add(tube([(mx + .55, my + .62, .06), (mx + .55 + .61, my + .62, .06)], .06, "wall_clay", 20), 0, 0)
        k.add(ball(.32, "ball_g", seg=36), x1 - .5, y0 + 1.25 if s != "s" else y1 - .5, .32)
        if s != "s": k.add(bench(), x0 + L * .5, y0 + M * .66, 0, math.pi / 2)
        k.add(load("potted_plant_02", decimate=.22), x1 - .4, y0 + .34 if s != "s" else y0 + .3, 0, .5, .95); SEATS[s, u] = []
SEATS = {}; SEATS_OUT = {}; SOLID = {}
def solids():
    """Where the furniture is, so nobody walks through it: x0, y0, x1, y1."""
    for (s, u), v in SEATS.items():
        SEATS_OUT[f"{s}_{u}"] = v; r = []; x0, x1, y1 = -SIZES[s][0] / 2 + T, SIZES[s][0] / 2 - T, SIZES[s][1] - T
        if u == "office": cx, cy = v[0][0] + .05, v[0][1]; w = min(1.7, (x1 - x0) * .5) / 2; r = [(cx - w, cy - 1.0, cx + w, cy + .25), (x0, y1 - .7, x1, y1)] if s != "s" else [(cx - w, cy - 1.0, cx + w, cy + .25), (x1 - 1.4, y1 - .4, x1, y1)]
        if u == "snug": r = [(x0, v[0][1] - 1.75, v[0][0] + 1.3, y1)]
        if u == "gym": r = [(x0, y1 - .7, x1, y1)] + ([((x0 + x1) / 2 - .4, y1 - 1.6, (x0 + x1) / 2 + .4, y1)] if s != "s" else [])
        SOLID[f"{s}_{u}"] = r
def art(b, key, x, z, w, h, side, x0, x1, y1):
    q = R[key]; b.box(x - w / 2 - .02, y1 - .025, z - h / 2 - .02, x + w / 2 + .02, y1, z + h / 2 + .02, "oakv", skip="n"); b.flat((x - w / 2, y1 - .0255, z - h / 2), (w, 0, 0), (0, 0, h), "white"); m = .06; U = [q[0], q[1], q[2], q[3]]
    b.flat((x - w / 2 + m, y1 - .026, z - h / 2 + m), (w - 2 * m, 0, 0), (0, 0, h - 2 * m), "art", uv=U)
def shelf(b, k, x0, x1, y1):
    d = .3; g = random.Random(9)
    for ex in (x0, x1 - .03):
        for ey in (y1 - d, y1 - .03): b.box(ex, ey, 0, ex + .03, ey + .03, 1.95, "iron", skip="b")
    for i in range(5):
        z = .12 + i * .44; b.box(x0, y1 - d, z, x1, y1, z + .028, "oakv"); x = x0 + .05
        if i == 4: k.add(load("potted_plant_04"), x0 + .25, y1 - .16, z + .028, 0, 1.2); continue
        end = x1 - .05 - g.uniform(.15, .45)
        while x < end and i != 1: w = g.uniform(.018, .042); h = g.uniform(.19, .29); b.box(x, y1 - .05 - g.uniform(.15, .19), z + .028, x + w - .002, y1 - .05, z + .028 + h, f"bk{g.randrange(8)}", skip="b"); x += w
        if i == 1: b.box(x0 + .06, y1 - .27, z + .028, x0 + .40, y1 - .03, z + .25, "oat"); b.box(x0 + .46, y1 - .27, z + .028, x0 + .80, y1 - .03, z + .25, "oat")
def sofa(w):
    d = .92; n = 3 if w > 2.2 else 2; a = .17; i = (w - 2 * a) / n; q = [(-w / 2 + .02, -d + .04, .13, w / 2 - .02, -.02, .30, .03, "teal"), (-w / 2, -d, .12, -w / 2 + a, 0, .60, .05, "teal"), (w / 2 - a, -d, .12, w / 2, 0, .60, .05, "teal"), (-w / 2 + a - .01, -.2, .28, w / 2 - a + .01, 0, .76, .05, "teal")]
    for j in range(n): x = -w / 2 + a + j * i; q += [(x + .004, -d + .02, .29, x + i - .004, -.19, .46, .045, "teal"), (x + .01, -.37, .44, x + i - .01, -.16, .84, .075, "teal")]
    q += [(w / 2 - .62, -.52, .47, w / 2 - .22, -.34, .85, 0, "rust", .9)]
    for x in (-w / 2 + .1, w / 2 - .14):
        for y in (-d + .1, -.14): q.append((x, y, 0, x + .04, y + .04, .13, .005, "oakv"))
    return soft(q)
def chair():
    """A plain office chair, facing south."""
    q = [(-.24, -.25, .42, .24, .24, .50, .035, "oat"), (-.22, .20, .56, .22, .27, 1.02, .032, "oat"), (-.03, .24, .40, .03, .28, .62, .008, "iron"), (-.03, 0, .10, .03, .05, .42, .01, "iron")]
    for i in range(5): a = i * 1.2566; q.append((min(0, math.cos(a) * .28) - .018, min(0, math.sin(a) * .28) - .018, .05, max(0, math.cos(a) * .28) + .018, max(0, math.sin(a) * .28) + .018, .085, .004, "iron")) if False else None
    m = soft([x for x in q if x]); bm = bmesh.new(); bm.from_mesh(m); names = [z.name for z in m.materials]
    for i in range(5):
        a = i * 1.2566 + .3; t = tube([(0, 0, .10), (math.cos(a) * .15, math.sin(a) * .15, .085), (math.cos(a) * .29, math.sin(a) * .29, .06)], .016, "iron", 6); o = ball(.03, "iron", seg=10); o.transform(Matrix.Translation((math.cos(a) * .29, math.sin(a) * .29, .03)))
        for z in (t, o):
            c = len(bm.faces); bm.from_mesh(z); bm.faces.ensure_lookup_table()
            for f in bm.faces[c:]: f.material_index = names.index("iron")
    bm.to_mesh(m); bm.free(); return m
def merge(ms):
    out = bpy.data.meshes.new("m"); bm = bmesh.new(); names = []
    for m in ms:
        ns = [z.name for z in m.materials]; c = len(bm.faces); bm.from_mesh(m); bm.faces.ensure_lookup_table()
        for n in ns:
            if n not in names: names.append(n); out.materials.append(mat(n))
        for f in bm.faces[c:]: f.material_index = names.index(ns[f.material_index])
    bm.to_mesh(out); bm.free(); return out
def dumbbell(r):
    y = .09; return merge([tube([(0, -y - .055, 0), (0, -y, 0)], r, "rope", 6), tube([(0, y, 0), (0, y + .055, 0)], r, "rope", 6), tube([(0, -y, 0), (0, y, 0)], .015, "alu", 10)])
def kettle(r):
    b = ball(r, "iron", sz=.92); b.transform(Matrix.Translation((0, 0, r * .9))); pts = [(math.cos(t) * r * .72, 0, r * 1.62 + math.sin(t) * r * .82) for t in [-.35 + (math.pi + .7) * i / 14 for i in range(15)]]; return merge([b, tube(pts, r * .135, "iron", 10)])
def bench():
    q = [(-.6, -.14, .38, .6, .14, .45, .03, "black"), (-.5, -.03, .33, .5, .03, .38, .006, "iron")]
    for x in (-.48, .44): q += [(x, -.02, .04, x + .04, .02, .34, .004, "iron"), (x, -.24, 0, x + .04, .24, .04, .006, "iron")]
    return soft(q)

def garden():
    b = bucket("garden"); k = props("garden"); H = 1.5
    def fence(o, d, L, flip):
        o = Vector((*o, 0)); d = Vector((*d, 0)); n = Vector((d.y, -d.x, 0)); i = 0
        for side in (1, -1): b.flat(tuple(o + Vector((0, 0, G + .18)) + (d * L if side < 0 else Vector()) + n * .02 * side), tuple(d * L * side), (0, 0, H - .18 - G), "fence"); b.flat(tuple(o + Vector((0, 0, G)) + (d * L if side < 0 else Vector()) + n * .03 * side), tuple(d * L * side), (0, 0, .18), "cut")
        q = [o + n * .045, o + d * L - n * .045]; b.box(min(q[0].x, q[1].x), min(q[0].y, q[1].y), H, max(q[0].x, q[1].x), max(q[0].y, q[1].y), H + .03, "fence")
        while i <= L + .01: p = o + d * i; b.box(p.x - .05, p.y - .05, G, p.x + .05, p.y + .05, H + .08, "post", skip="b"); i += 1.83
    fence((-6.6, 5.4), (1, 0), 13.2, 0); fence((-6.6, -13.0), (0, 1), 18.4, 0); fence((6.6, 5.4), (0, -1), 18.4, 0)
    # the back of the house, for looking out at
    x0, x1, y1, y0, h = -5.4, 5.4, -13.5, -20.5, 5.0; win = [(-4.4, -1.4, G, 2.05), (1.2, 3.4, .9, 2.05), (-4.0, -2.4, 3.1, 4.3), (-.6, .5, 3.1, 4.3), (2.0, 3.6, 3.1, 4.3)]
    b.flat((x1, y1, G), (x0 - x1, 0, 0), (0, 0, h - G), "brick", [(x1 - w[1], x1 - w[0], w[2] - G, w[3] - G) for w in win])
    b.flat((x1, y0, G), (0, y1 - y0, 0), (0, 0, h - G), "brick"); b.flat((x0, y1, G), (0, y0 - y1, 0), (0, 0, h - G), "brick"); b.flat((x0, y0, G), (x1 - x0, 0, 0), (0, 0, h - G), "brick"); ym = (y0 + y1) / 2; hr = h + 2.7
    for x, s_ in ((x1, 1), (x0, -1)): b.face([(x, y0, h), (x, y1, h), (x, ym, hr)][::s_], "brick")
    sl = math.hypot(ym - y0 + .3, 2.9); b.flat((x1 + .2, y1 + .3, h - .12), (x0 - x1 - .4, 0, 0), (0, ym - y1 - .3, hr - h + .12), "tiles"); b.flat((x0 - .2, y0 - .3, h - .12), (x1 - x0 + .4, 0, 0), (0, ym - y0 + .3, hr - h + .12), "tiles")
    b.box(x0 - .2, y1 + .2, h - .3, x1 + .2, y1 + .32, h - .1, "upvc"); b.flat((x1 + .2, y1, h - .3), (x0 - x1 - .4, 0, 0), (0, .2, 0), "upvc")
    for a, c, z0, z1 in win:
        b.flat((c, y1 - .08, z0), (a - c, 0, 0), (0, 0, z1 - z0), "pane"); n = max(1, round((c - a) / .8))
        for i in range(n + 1): x = a + (c - a - .06) * i / n; b.box(x, y1 - .08, z0, x + .06, y1 - .01, z1, "upvc")
        for z in (z0, z1 - .06): b.box(a, y1 - .08, z, c, y1 - .01, z + .06, "upvc")
        b.box(a - .04, y1, z0 - .07, c + .04, y1 + .05, z0, "cut")
    # planting along the fences
    bs = [bush(1, n=1100, leaf=.06), bush(2, .42, .62, 950, .054, "leaf2"), bush(3, .55, 1.05, 1350, .07, "leaf"), bush(4, .4, .5, 850, .058, "leaf3"), bush(5, .5, .9, 1200, .065, "leaf2")]
    for x in (-6.02, 6.02):
        y = -12.2
        while y < 4.7: k.add(rnd.choice(bs), x + rnd.uniform(-.1, .1), y, G, rnd.random() * 6.28, rnd.uniform(.72, 1.15)); y += rnd.uniform(.55, .95)
    for x in (-5.4, -4.7, 5.3, 4.5): k.add(rnd.choice(bs), x, 4.85, G, x, .9)
    for x in (-4.6, -3.9, 4.4, 5.0): k.add(LAV[rnd.randrange(4)], x, -12.7, G, x, 1.1)
TREES = [(4.9, -10.2, .34, 0), (-9.8, 7.5, .5, 1), (-6, 9.8, .55, 0), (0, 11.5, .6, 1), (5.6, 9.4, .52, 0), (10.2, 4.5, .55, 1), (10.8, -4.5, .5, 0), (-12.5, -13, .52, 1)]; TURN = (0, 2.2); LAV = []

def build(only=None):
    global LAV; LAV[:] = [lavender(i) for i in range(4)]
    for s in SIZES: outside(s); [room(s, u) for u in USES]
    garden(); solids(); obs = {n: b.build() for n, b in B.items()}; pr = {n: p.build() for n, p in P.items() if p.items}; gl = []
    for n, o in pr.items(): o.name = n + "_props"
    for s, L in GL.items():
        v = []; f = []
        for ax, a0, a1, z0, z1, d in L: i = len(v); v += [(a0, d, z0), (a1, d, z0), (a1, d, z1), (a0, d, z1)] if ax == "y" else [(d, a0, z0), (d, a1, z0), (d, a1, z1), (d, a0, z1)]; f.append((i, i + 1, i + 2, i + 3))
        g = bpy.data.meshes.new("glass"); g.from_pydata(v, [], f); g.materials.append(mat("glass")); o = bpy.data.objects.new(f"glass_{s}", g); bpy.context.scene.collection.objects.link(o); gl.append(o)
    for n, o in [*obs.items(), *pr.items()]: TAG[o.name] = tags(n)
    return obs, pr, gl
def tags(n): q = n.split("_"); s = next((w for w in q if w in SIZES), None); u = next((w for w in q if w in USES), None); return s, u
def show(name):
    """Only the size and the use that this part belongs to."""
    s, u = tags(name); s = s or "m"; u = u or "office"
    for o in bpy.data.objects:
        t = TAG.get(o.name) or o.get("tag") and (o["tag"][0] or None, o["tag"][1] or None)
        if t: o.hide_render = not ((t[0] in (None, s)) and (t[1] in (None, u))) or (o.type == "LIGHT" and not ON and not o.get("always"))
ON = False
def lamps(on):
    """Day is the sun and the sky. Evening is the lamps alone; the page adds a little of the day, turned blue, for the last of the light."""
    global ON; ON = on; bpy.context.scene.world.node_tree.nodes["Background"].inputs[1].default_value = 0 if on else 1; bpy.data.objects["sun"].hide_render = on
def light(trees=True):
    import school as S
    S.LAMPS = []; keep = S.TREES; S.TREES = [(x, y, z, t) for x, y, z, t in TREES]; S.light(trees); S.TREES = keep
    for o in bpy.data.objects:
        if o.name.startswith("tree"): o.location.z = G - .02
    for s, u, kind, x, y, z, e in LAMPS_AT:
        l = bpy.data.lights.new("lamp", "POINT" if kind == "bulb" else "SPOT"); l.energy = e; l.color = (1, .74, .46); l.shadow_soft_size = .03
        if kind != "bulb": l.spot_size = 1.75 if kind == "down" and e > 10 else 1.1; l.spot_blend = .8
        o = bpy.data.objects.new("lamp", l); o.location = (x, y, z); o.rotation_euler = (math.pi if kind == "up" else 0, 0, 0); o["tag"] = [s, u or ""]; bpy.context.scene.collection.objects.link(o)
    for s in SIZES:  # tells Cycles where the daylight gets in, which takes most of the grain off the walls
        for a, c, z0, z1 in ((*opening(s), 0, DOOR), (*slim(s), .28, DOOR)):
            l = bpy.data.lights.new("portal", "AREA"); l.shape = "RECTANGLE"; l.size = c - a; l.size_y = z1 - z0; l.cycles.is_portal = True; o = bpy.data.objects.new("portal", l); o.location = ((a + c) / 2, .09, (z0 + z1) / 2); o.rotation_euler = (math.pi / 2, 0, math.pi); o["tag"] = [s, ""]; o["always"] = 1; bpy.context.scene.collection.objects.link(o)
    lamps(False); show("out_m")
from school import cycles
SIZE = {"garden": 2048, "lawn_s": 2048, "lawn_m": 2048, "lawn_l": 2048, **{f"in_{s}_{u}": 1024 for s in SIZES for u in USES}}; SAMPLES = lambda n: 48 if n[:3] == "in_" else 24; LAMP_K = .5; CALM = lambda n: .6 if n[:3] == "in_" else 0; VSAMPLES = lambda n: 28 if n[:4] in ("deck", "gard") else 110
DIMS = {s: {"w": w, "d": d, "open": opening(s), "slim": slim(s)} for s, (w, d, o) in SIZES.items()}; PUBLISH = ["TREES", "SEATS_OUT", "SOLID", "DIMS"]
ALSO = ["clad_black", "clad_sage", "clad_silver", "frame"]  # looks the page swaps in, which no part wears when it is baked
if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True); obs, pr, gl = build(); light(); me = sys.modules["__main__"]
    for n, o in [*obs.items(), *pr.items()]: print("PART", o.name, len(o.data.polygons), len(o.data.vertices))
    for o in gl: o.hide_render = True
    cycles(24, 800, 450); sc = bpy.context.scene; c = bpy.data.cameras.new("c"); co = bpy.data.objects.new("c", c); sc.collection.objects.link(co); sc.camera = co
    V = {"out": ((-4.2, -8.6, 1.5), (.2, 0, 1.0), 30, 0, "out_m"), "high": ((6.5, -9.5, 5.5), (0, -.5, .4), 32, 0, "out_l"), "office": ((1.9, .4, 1.6), (-1, 3.2, .8), 18, 1.6, "in_m_office"), "snug": ((2.2, .4, 1.6), (-1, 3.2, .7), 18, 1.6, "in_m_snug"), "gym": ((2.2, .4, 1.6), (-1.2, 3.2, .8), 18, 1.6, "in_m_gym"), "back": ((-.8, 3.1, 1.3), (-.6, -8, .9), 20, .6, "in_m_office"), "eve": ((-4.2, -8.6, 1.5), (.2, 0, 1.0), 30, 1.5, "out_m")}
    for n in (sys.argv[1].split(",") if len(sys.argv) > 1 else V):
        p, t, f, ex, part = V[n]; lamps(n == "eve"); show(part); co.location = p; co.rotation_euler = (Vector(t) - Vector(p)).to_track_quat("-Z", "Y").to_euler(); c.lens = f; c.sensor_width = 36; sc.view_settings.exposure = ex; sc.render.filepath = f"/tmp/g_{n}.png"; bpy.ops.render.render(write_still=True)
