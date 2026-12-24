"""Brace & Ledger's made-up building site on a bright morning: a six-storey concrete frame going up, a tower crane, scaffold, a digger and a site office.
The city round it is drawn by the page (lib/site). Metres. x east, y north, the ground is z = 0."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *; import kit
from garden import soft, tube, merge; from school import cycles; import numpy as np
from mathutils import noise
MATS.update({
  "conc": ("concrete_wall_008", 3.6, (1.28, 1.36, 1.66), .9, 0), "conc_f": ("brushed_concrete", 3.2, (1.62, 1.72, 1.86), .85, 0), "conc_c": ("concrete_layers_02", 2.4, (1.02, 1.0, .98), .9, 0), "screed": ("concrete_floor_worn_001", 3.0, (2.2, 2.15, 2.05), .8, 0),
  "mud": ("brown_mud_02", 4.2, (1.75, 1.58, 1.38), 1, 0), "gravel": ("gravel_floor_02", 2.4, (.80, .76, .70), 1, 0), "road": ("brushed_concrete", 4.0, (1.35, 1.40, 1.48), .9, 0), "brick": ("red_brick", 1.7, (.95, .92, .9), 1, 0), "block": (None, 1, (.40, .41, .41), .95, 0),
  "ply": ("plywood", 1.8, (1.15, 1.15, 1.1), .9, 0), "phen": ("plywood", 2.4, (1.0, .84, .70), .5, 0), "board": ("weathered_planks", 1.5, (6.6, 5.7, 4.5), 1, 0), "timber": ("plywood", 1.2, (1.5, 1.45, 1.35), 1, 0),
  "galv": (None, 1, (.50, .52, .54), .5, .3), "galv8": (None, 1, (.46, .48, .50), .5, .3), "rust": (None, 1, (.33, .155, .08), .9, 0), "crane": (None, 1, (.88, .50, .035), .45, 0), "crane3": (None, 1, (.88, .50, .035), .45, 0), "crane_w": (None, 1, (.72, .73, .72), .45, 0), "wire": (None, 1, (.05, .05, .055), .6, 0),
  "cat": (None, 1, (.86, .47, .03), .4, 0), "iron": (None, 1, (.035, .036, .04), .5, .2), "rubberk": (None, 1, (.03, .03, .032), .9, 0), "steelw": (None, 1, (.32, .31, .30), .4, .6), "blue": (None, 1, (.012, .055, .30), .5, 0), "bluem": (None, 1, (.02, .09, .42), .45, 0),
  "hoard": (None, 1, (.012, .052, .27), .6, 0), "hoardw": (None, 1, (.80, .80, .78), .6, 0), "cabin": ("cabin", 2.6, (1.0, 1.02, 1.04), .7, 0), "cabin_w": (None, 1, (.02, .075, .33), .6, 0), "pboard": (None, 1, (.66, .64, .60), .95, 0), "stud": (None, 1, (.60, .62, .64), .4, .5), "wall_o": (None, 1, (.80, .79, .75), .85, 0), "floor_o": ("laminate_floor_02", 2.4, (.72, .70, .68), .7, 0), "white": (None, 1, (.82, .82, .80), .5, 0),
  "hiviz": (None, 1, (.62, .92, .03), .8, 0), "hivizo": (None, 1, (.95, .24, .02), .8, 0), "hatw": (None, 1, (.85, .85, .83), .35, 0), "haty": (None, 1, (.90, .62, .03), .35, 0), "hatb": (None, 1, (.02, .13, .50), .35, 0), "cone": (None, 1, (.90, .17, .02), .5, 0), "yel": (None, 1, (.90, .66, .03), .5, 0), "red": (None, 1, (.60, .04, .03), .5, 0), "green": (None, 1, (.03, .28, .12), .5, 0), "cable": (None, 1, (.75, .30, .02), .6, 0), "copper": (None, 1, (.55, .24, .10), .35, .6), "mug": (None, 1, (.70, .71, .70), .3, 0),
  "meshp": (None, 1, (.90, .30, .03), .8, 0), "netb": (None, 1, (.05, .20, .55), .9, 0), "seatk": ("Fabric030", .5, (.35, .36, .40), 1, 0), "yart": ("@yard", 0, (1, 1, 1), .7, 0), "screen_e": (None, 1, (.3, .6, 1), .4, 0), "slotk": (None, 1, (.02, .02, .022), .8, 0),
  "e_bulb": (None, 1, (1, .85, .6), 1, 0), "e_led": (None, 1, (1, .97, .9), 1, 0), "e_tube": (None, 1, (1, .97, .92), 1, 0), "e_red": (None, 1, (1, .1, .05), 1, 0), "e_flood": (None, 1, (.95, .97, 1), 1, 0), "glass": (None, 1, (.8, .9, .9), .03, 0),
})
EMIT = {"e_bulb": (2.2, 1.9, 1.4), "e_led": (2.4, 2.35, 2.2), "e_tube": (3.4, 3.25, 2.95), "e_red": (5, .35, .16), "e_flood": (.8, .84, .88), "screen_e": (.5, 1.0, 1.7)}
ALPHA = {"meshp": (2, .34), "netb": (2, .42)}
# Things thinner than a dot on the screen. The page thickens and fades them, so they stay steady (radius in metres).
THIN = {"galv": .024, "galv8": .010, "rust": .009, "crane": .075, "crane3": .032, "wire": .009, "cable": .008}
TOP = [0, 3.6, 6.9, 10.2, 13.5, 16.8, 20.1]; T = .25; BX, BY = 15.0, 9.0; COLX = (-14.5, -9, -3, 3, 9, 14.5); COLY = (-8.5, -3, 3, 8.5); CORE = (-4.0, 3.4, 4.0, 8.4); CORETOP = 24.2
CR = (20.0, -2.0); MAST = 36.0; REACH = 19.4; START = math.radians(206); TRENCH = (4.0, -17.4, 23.0, -13.8); DIG = (12.5, -22.6, math.radians(10)); OFF = (-14.0, -29.0, -2.0, -23.0, 3.05); YARD = (-34, -36, 34, 18)
TARGET = (CR[0] + REACH * math.cos(math.radians(184)), CR[1] + REACH * math.sin(math.radians(184)))
B = {}; P = {}; LAMPS = []; GL = {}
def bucket(n): return B.setdefault(n, Bucket(n))
def props(n): return P.setdefault(n, Props(n))
class Rods:
    """Lots of straight rods in one mesh, each with a few rings along it to keep light at."""
    def __init__(s, n=6, step=2.0): s.v = []; s.f = []; s.m = []; s.names = []; s.n = n; s.step = step
    def add(s, a, b, r, m, n=None):
        a, b = Vector(a), Vector(b); L = (b - a).length
        if L < 1e-4: return
        n = n or s.n; d = (b - a) / L; p = d.cross(Vector((0, 0, 1)) if abs(d.z) < .9 else Vector((1, 0, 0))).normalized(); q = d.cross(p); k = max(1, round(L / s.step)); i = len(s.v)
        if m not in s.names: s.names.append(m)
        for j in range(k + 1): c = a + d * (L * j / k); s.v += [tuple(c + (p * math.cos(2 * math.pi * h / n) + q * math.sin(2 * math.pi * h / n)) * r) for h in range(n)]
        for j in range(k):
            for h in range(n): s.f.append((i + j * n + h, i + j * n + (h + 1) % n, i + (j + 1) * n + (h + 1) % n, i + (j + 1) * n + h)); s.m.append(s.names.index(m))
    def mesh(s, name="rods"):
        me = bpy.data.meshes.new(name); me.from_pydata(s.v, [], s.f); me.uv_layers.new(name="UVMap")
        for m in s.names: me.materials.append(mat(m))
        me.polygons.foreach_set("material_index", s.m); me.polygons.foreach_set("use_smooth", [True] * len(s.f)); me["keep"] = 1; return me
def slab(b, x0, y0, z0, x1, y1, z1, m): b.box(x0, y0, z0, x1, y1, z1, m)
def plate(poly, x0, x1, m, bev=.02):
    """A side view, y and z, pushed out from x0 to x1 with its edges taken off."""
    bm = bmesh.new(); a = [bm.verts.new((x0, y, z)) for y, z in poly]; f = bm.faces.new(a); e = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, vec=(x1 - x0, 0, 0), verts=[q for q in e["geom"] if isinstance(q, bmesh.types.BMVert)]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bev: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, segments=2, profile=.5, affect="EDGES")
    bm.loops.layers.uv.new("UVMap"); me = bpy.data.meshes.new("plate"); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4]); bm.to_mesh(me); bm.free(); me.materials.append(mat(m)); return me
def lathe(prof, m, n=24, cap=True):
    v = []; f = []
    for r, z in prof: v += [(math.cos(2 * math.pi * i / n) * r, math.sin(2 * math.pi * i / n) * r, z) for i in range(n)]
    for k in range(len(prof) - 1): f += [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for i in range(n)]
    sm = [True] * len(f)
    if cap: f += [tuple(range(n))[::-1], tuple(range((len(prof) - 1) * n, len(prof) * n))]; sm += [False] * 2
    me = bpy.data.meshes.new("lathe"); me.from_pydata(v, [], f); me.uv_layers.new(name="UVMap"); me.materials.append(mat(m)); me.polygons.foreach_set("use_smooth", sm); return me
def put(me, x=0, y=0, z=0, r=0, rx=0): me.transform(Matrix.Translation((x, y, z)) @ Matrix.Rotation(r, 4, "Z") @ Matrix.Rotation(rx, 4, "X")); return me
def cone(): return merge([soft([(-.19, -.19, 0, .19, .19, .035, .01, "rubberk")]), lathe([(.135, .035), (.10, .28)], "cone", cap=False), lathe([(.10, .28), (.078, .46)], "hatw", cap=False), lathe([(.078, .46), (.03, .72), (.022, .73)], "cone")])
def hat(m): return merge([lathe([(.145, 0), (.142, .05), (.122, .10), (.08, .14), (.03, .155), (.004, .157)], m, 24, cap=False), soft([(-.10, .08, -.008, .10, .195, .006, .004, m)]), soft([(-.012, -.13, .06, .012, .12, .165, .01, m)])])
def vest(m, h=.62):
    """A hi-vis vest on a hook, facing +y."""
    v = []; f = []; n = 12; rows = 9
    for k in range(rows + 1):
        z = -h * k / rows; w = .10 + .13 * min(1, k / 2.5) + .012 * k / rows
        for i in range(n + 1): t = i / n * 2 - 1; v.append((t * w, .035 + .035 * math.cos(t * 1.5) + .012 * math.sin(t * 9 + k * .4) * k / rows, z))
    for k in range(rows):
        for i in range(n): j = k * (n + 1) + i; f.append((j, j + n + 1, j + n + 2, j + 1))
    me = bpy.data.meshes.new("vest"); me.from_pydata(v, [], f); me.uv_layers.new(name="UVMap"); me.materials.append(mat(m)); me.materials.append(mat("hatw")); me.polygons.foreach_set("material_index", [1 if (q // n) in (4, 6) else 0 for q in range(len(f))]); me.polygons.foreach_set("use_smooth", [True] * len(f)); return me
def mug(m="mug"): return merge([lathe([(.036, 0), (.040, .01), (.040, .092), (.036, .092), (.034, .02)], m, 20, cap=False), lathe([(.035, .075), (.001, .075)], "timber", 16, cap=False), tube([(.038, 0, .075), (.062, 0, .068), (.066, 0, .045), (.056, 0, .025), (.038, 0, .02)], .005, m, 6)])
def drum(r=.28, w=.24, m="cone"): d = merge([lathe([(r, 0), (r, .025)], "ply", 28), lathe([(r * .8, .025), (r * .8, w - .025)], m, 28, cap=False), lathe([(r, w - .025), (r, w)], "ply", 28)]); return d
def bags(k, x, y, z, nx=2, ny=3, nz=3, r=0):
    me = light_("cement_bag"); q = np.array([v.co for v in me.vertices]); w, d, h = q.max(0) - q.min(0)
    for c in range(nz):
        for i in range(nx):
            for j in range(ny): k.add(me, x + (i - (nx - 1) / 2) * w * 1.02 + rnd.uniform(-.01, .01), y + (j - (ny - 1) / 2) * d * 1.02, z + c * h * .86 - q[:, 2].min(), r + (math.pi if c % 2 else 0) + rnd.uniform(-.03, .03))
def pallet(k, x, y, z=0, r=0):
    q = [(-.5, -.6 + i * .2, .11, .5, -.6 + i * .2 + .14, .13, .002, "timber") for i in range(6)] + [(-.5 + i * .45, -.6, .02, -.5 + i * .45 + .1, .58, .11, .002, "timber") for i in range(3)]; k.add(soft(q), x, y, z, r)
def light_(name, most=2600):
    """A downloaded model with no more corners than it needs from a few steps away."""
    k = ("l", name)
    if k not in kit._src: n = len(kit.load(name).polygons); kit._src[k] = kit.load(name) if n <= most else kit.load(name, decimate=most / n, key=name + "_l")
    return kit._src[k]
rnd = random.Random(7)

# ---- the frame
def festoon(k, pts, every=3.0, W=26, sag=.22, up=0):
    """A string of site bulbs through some points."""
    r = Rods(5, 1.0)
    for a, b in zip(pts, pts[1:]):
        a, b = Vector(a), Vector(b); L = (b - a).length; n = max(1, round(L / every)); prev = a
        for i in range(n):
            for h in (.5, 1): t = (i + h) / n; p = a.lerp(b, t) - Vector((0, 0, sag if h == .5 else 0)); r.add(prev, p, .008, "wire"); prev = p
            c = a.lerp(b, (i + .5) / n) - Vector((0, 0, sag + .02)); k.add(merge([lathe([(.02, 0), (.028, -.05)], "iron", 10), lathe([(.026, -.05), (.05, -.085), (.052, -.115), (.03, -.15), (.004, -.158)][::-1], "e_bulb", 12, cap=False)]), *c); LAMPS.append(("bulb", c.x, c.y, c.z - .24, W * 4))
    k.add(r.mesh(), 0, 0)
def rail(rods, a, b, z, panels=None):
    """Edge protection: posts, two rails and a toe board's height of mesh."""
    a, b = Vector((*a, z)), Vector((*b, z)); L = (b - a).length; n = max(1, round(L / 2.4)); u = (b - a) / L
    for i in range(n + 1): p = a + u * (L * i / n); rods.add(p, p + Vector((0, 0, 1.15)), .024, "galv")
    for h in (.15, .6, 1.12): rods.add(a + Vector((0, 0, h)), b + Vector((0, 0, h)), .024, "galv")
    if panels is not None: panels.flat(a + Vector((0, 0, .15)), b - a, (0, 0, .97), "meshp")
def frame():
    f, l, d = bucket("frame"), bucket("l3"), bucket("deck"); k = props("frame"); rods = Rods(); pan = bucket("mesh")
    x0, y0, x1, y1 = -BX, -BY, BX, BY; cx0, cy0, cx1, cy1 = CORE; hole = lambda: [(cx0 - x0, cx1 - x0, cy0 - y0, cy1 - y0)]
    f.flat((x0, y0, .10), (x1 - x0, 0, 0), (0, y1 - y0, 0), "conc_f", hole()); f.flat((x0, y0, -.02), (x1 - x0, 0, 0), (0, 0, .12), "conc_f"); f.flat((x1, y0, -.02), (0, y1 - y0, 0), (0, 0, .12), "conc_f"); f.flat((x0, y1, -.02), (0, y0 - y1, 0), (0, 0, .12), "conc_f")
    for L in range(1, 7):
        z = TOP[L]; t = d if L == 6 else l if L == 3 else f; u = l if L == 4 else f
        if L < 6: t.flat((x0, y0, z), (x1 - x0, 0, 0), (0, y1 - y0, 0), "conc_f", hole())
        else:  # the deck being made: ply on the west, poured on the east
            t.flat((x0, y0, z), (19, 0, 0), (0, y1 - y0, 0), "phen", hole()); t.flat((x0 + 19, y0, z + .22), (11, 0, 0), (0, y1 - y0, 0), "conc_f"); t.flat((x0 + 19, y1, z), (0, y0 - y1, 0), (0, 0, .22), "timber")
        u.flat((x0, y1, z - T), (x1 - x0, 0, 0), (0, y0 - y1, 0), "phen" if L == 6 else "conc", [(cx0 - x0, cx1 - x0, y1 - cy1, y1 - cy0)])
        for o, w in (((x0, y0), (x1 - x0, 0)), ((x1, y0), (0, y1 - y0)), ((x1, y1), (x0 - x1, 0)), ((x0, y1), (0, y0 - y1))): f.flat((*o, z - T), (*w, 0), (0, 0, T + (.22 if L == 6 else 0)), "timber" if L == 6 else "conc")
        base = .10 if L == 1 else TOP[L - 1]; c = l if L == 4 else f
        for x in COLX:
            for y in COLY:
                if cx0 - .3 < x < cx1 + .3 and y > 2.5: continue
                c.box(x - .2, y - .2, base, x + .2, y + .2, z - T, "conc", skip="tb")
    # the core, a storey ahead of everything else, with its climbing shutter at the top
    for L in range(1, 7):
        base = .10 if L == 1 else TOP[L - 1]; c = l if L == 4 else f; z = TOP[L] - T
        for o, w, h in (((cx0, cy0), (cx1 - cx0, 0), [(1.0, 2.1, 0, 2.2), (5.6, 6.7, 0, 2.2)]), ((cx1, cy0), (0, cy1 - cy0), []), ((cx1, cy1), (cx0 - cx1, 0), []), ((cx0, cy1), (0, cy0 - cy1), [])): c.flat((*o, base), (*w, 0), (0, 0, z - base), "conc", h)
        c.box(cx0 + 1.0, cy0, base, cx0 + 2.1, cy0 + .3, base + 2.2, "slotk", skip="sbt"); c.box(cx0 + 5.6, cy0, base, cx0 + 6.7, cy0 + .3, base + 2.2, "slotk", skip="sbt")
        for a, b_ in ((1.0, 2.1), (5.6, 6.7)): c.flat((cx0 + a, cy0 + .3, base), (b_ - a, 0, 0), (0, 0, 2.2), "slotk")
    zc = TOP[6] + .02; d.box(cx0, cy0, zc, cx1, cy1, CORETOP, "conc", skip="b"); d.box(cx0 - .16, cy0 - .16, CORETOP - 2.6, cx1 + .16, cy1 + .16, CORETOP - .1, "yel", skip="tb")
    for z in (CORETOP - 2.2, CORETOP - 1.3, CORETOP - .4): d.box(cx0 - .30, cy0 - .30, z - .08, cx1 + .30, cy1 + .30, z + .08, "iron")
    for i in range(9): x = cx0 + i; d.box(x - .05, cy0 - .26, CORETOP - 2.6, x + .05, cy0 - .16, CORETOP - .1, "iron", skip="n")
    d.box(cx0 - 1.0, cy0 - 1.1, CORETOP - 2.9, cx1 + 1.0, cy0 - .16, CORETOP - 2.82, "board"); d.box(cx0 - 1.0, cy0 - .16, CORETOP - 2.9, cx0 - .16, cy1 + .16, CORETOP - 2.82, "board"); d.box(cx1 + .16, cy0 - .16, CORETOP - 2.9, cx1 + 1.0, cy1 + .16, CORETOP - 2.82, "board")
    for a, b_ in (((cx0 - 1, cy0 - 1.1), (cx1 + 1, cy0 - 1.1)), ((cx0 - 1, cy0 - 1.1), (cx0 - 1, cy1)), ((cx1 + 1, cy0 - 1.1), (cx1 + 1, cy1))): rail(rods, a, b_, CORETOP - 2.82)
    # edge protection, where there is no scaffold
    for L in range(1, 7):
        z = TOP[L] + (.22 if L == 6 else 0)
        for a, b_ in (((-4.6, y0 + .08), (x1 - .08, y0 + .08)), ((x1 - .08, y0 + .08), (x1 - .08, y1 - .08)), ((x0 + .08, y1 - .08), (x1 - .08, y1 - .08))):
            if L in (1, 2) and a[1] < 0 and b_[1] < 0: continue
            rail(rods, a, b_, z, pan)
    # props and beams holding the top deck up
    for x in np.arange(-13.4, 14, 1.75):
        for y in np.arange(-7.6, 8, 1.9):
            if cx0 - .6 < x < cx1 + .6 and y > 2.6: continue
            rods.add((x, y, TOP[5]), (x, y, TOP[6] - T - .2), .035, "crane3" if (int(x * 4) % 3) else "galv")
        for a, b_ in ((-8.9, 8.9),) if not cx0 - .6 < x < cx1 + .6 else ((-8.9, 3.0),): k.add(soft([(x - .04, a, TOP[6] - T - .2, x + .04, b_, TOP[6] - T, .004, "yel")]), 0, 0)
    # floors two and one, further on: glass going in along the south, blockwork behind
    for L in (0, 1):
        z0 = .10 if L == 0 else TOP[1]; z1 = TOP[L + 1] - T; g = GL.setdefault("glass_front", [])
        for i in range(8):
            x = 2.8 + i * 1.5 if L == 0 else -.2 + i * 1.5
            if x > 14.6: break
            e = min(x + 1.5, 14.75); f.box(x - .035, y0 + .10, z0, x + .035, y0 + .24, z1, "iron"); f.box(x, y0 + .12, z1 - .07, e, y0 + .22, z1, "iron"); f.box(x, y0 + .12, z0, e, y0 + .22, z0 + .07, "iron"); g.append(((x + .03, y0 + .17), (e, y0 + .17), z0 + .07, z1 - .07))
        f.box(-14.9, 1.2, z0, -4.0, 1.42, z1, "block", skip="tb"); f.box(7.6, -2.8, z0, 7.8, 8.8, z1, "block", skip="tb")
    # brick on the west and the south west, behind the scaffold, up to the fourth floor
    for L in range(0, 4):
        z0 = -.02 if L == 0 else TOP[L] - T; z1 = TOP[L + 1] - T; H = z1 - z0; s = (TOP[L] if L else .1) + .9 - z0; hs = [(a, a + 1.5, s, s + 1.55) for a in (1.7, 5.0, 8.3, 11.6, 14.9)]
        if L == 3: H = 1.5; hs = [(a, b_, .9, 9) for a, b_, *_ in hs] if False else []
        f.flat((x0 - .12, y1, z0), (0, y0 - y1 - .12, 0), (0, 0, H), "brick", hs); f.flat((x0 - .12, y0 - .12, z0), (9.4, 0, 0), (0, 0, H), "brick", [(a, a + 1.5, s, s + 1.55) for a in (1.6, 5.9)] if L < 3 else []); f.flat((x0 - .12, y0 - .12, z0 + H), (.12, 0, 0), (0, y1 - y0, 0), "brick") if L == 3 else None
        for a, b_, p, q in hs:
            yy = y1 - a; f.box(x0 - .10, yy - 1.5, z0 + p, x0 + .10, yy, z0 + p + .05, "conc"); f.box(x0 - .02, yy - 1.5, z0 + p, x0 + .05, yy - 1.44, z0 + q, "iron"); f.box(x0 - .02, yy - .06, z0 + p, x0 + .05, yy, z0 + q, "iron"); f.box(x0 - .02, yy - 1.5, z0 + q - .06, x0 + .05, yy, z0 + q, "iron"); f.box(x0 - .02, yy - .78, z0 + p, x0 + .05, yy - .72, z0 + q, "iron")
    # bulbs on every floor
    for L in range(0, 6):
        z = TOP[L + 1] - T - .12
        if L == 3: continue
        festoon(k, [(-13.5, -6.0, z), (13.6, -6.0, z)], 3.4, 30 if L < 5 else 22); festoon(k, [(5.2, .5, z), (13.6, .5, z)], 4.2, 26); festoon(k, [(-13.5, 5.6, z), (-5.2, 5.6, z)], 4, 24)
    k.add(rods.mesh(), 0, 0); clutter(k)
def clutter(k):
    for L, x, y in ((0, -9, -5), (1, -10, -4.5), (4, -11, -5), (4, 6, -6.4), (1, 11, 0)):
        z = TOP[L] or .1; pallet(k, x, y, z, .1); k.add(soft([(-.46, -.55, .14, .46, .55, .14 + .11 * h, .004, "block") for h in range(1, 8)][-1:]), x, y, z, .1)
    for L, x, y in ((4, -3, -6.8), (5, 9.6, -6.6), (2, 4, -5.4), (2, -10, -5)): 
        for h in range(9): k.add(soft([(-1.2, -.6, h * .021, 1.2, .6, h * .021 + .018, .002, "ply")]), x + rnd.uniform(-.03, .03), y, TOP[L] + .1, rnd.uniform(-.02, .02))

# ---- the third floor, where first fix has started
def third():
    b = bucket("l3"); k = props("l3"); z = TOP[3]; H = TOP[4] - T - z; r = Rods(6, 1.2)
    def studs(a, c, skin=None, gaps=(), side=1):
        """A partition: tracks, studs at 600, and board on one side where it has got that far."""
        a, c = Vector((*a, z)), Vector((*c, z)); L = (c - a).length; u = (c - a) / L; n = Vector((-u.y, u.x, 0)) * side; s = []
        inside = lambda t: any(g0 < t < g1 for g0, g1 in gaps)
        bx = lambda t0, t1, d0, d1, z0, z1, m: quad(b, a, u, n, t0, t1, d0, d1, z0, z1, m)
        t = 0
        while t <= L + .01:
            if not inside(t): bx(t - .022, t + .022, -.035, .035, 0, H, "stud")
            t += .6
        for t0, t1 in spans(L, gaps): bx(t0, t1, -.037, .037, 0, .03, "stud")
        bx(0, L, -.037, .037, H - .03, H, "stud")
        for g0, g1 in gaps: bx(g0 - .05, g0, -.036, .036, 0, 2.2, "stud"); bx(g1, g1 + .05, -.036, .036, 0, 2.2, "stud"); bx(g0, g1, -.036, .036, 2.15, 2.2, "stud")
        for t0, t1, top in skin or ():
            q = t0
            while q < t1 - .01: e = min(q + 1.2, t1); bx(q + .002, e - .002, .037, .050, .012, min(top, H - .01), "pboard"); q = e
    studs((-3.6, -.2), (13.6, -.2), [(0, 3.6, 9), (5.0, 8.4, 9)], [(3.8, 4.8)], -1); studs((2.6, -8.0), (2.6, -.3), [(3.6, 7.6, 9)], [(1.2, 2.2)], 1); studs((9.6, -6.6), (9.6, -.3), [(0, 2.4, 2.4)], [], 1); studs((-9.2, -.2), (-4.6, -.2), [(0, 2.4, 9)], [], -1)
    # cable tray, conduit and cables hanging where the sockets will be
    for y in (-2.3,):
        for s in (-.15, .15): r.add((-13.8, y + s, z + H - .34), (13.8, y + s, z + H - .34), .012, "galv8")
        for x in np.arange(-13.8, 13.9, .5): r.add((x, y - .15, z + H - .345), (x, y + .15, z + H - .345), .008, "galv8")
        for x in np.arange(-13, 14, 2.6): r.add((x, y - .15, z + H - .34), (x, y - .15, z + H), .006, "galv8"); r.add((x, y + .15, z + H - .34), (x, y + .15, z + H), .006, "galv8")
        for s, m in ((-.08, "wire"), (-.03, "hatb"), (.03, "wire"), (.07, "cable")): r.add((-13.8, y + s, z + H - .325), (13.8, y + s, z + H - .325), .009, m)
    for x, y, m in ((1.2, -.25, "wire"), (3.1, -.25, "cable"), (6.4, -.25, "wire"), (2.55, -4.4, "wire"), (2.55, -1.2, "cable"), (9.55, -3.2, "wire"), (-2.4, -.25, "wire")):
        k.add(tube([(x, -2.3 if y > -1 else y, z + H - .32), (x, y, z + H - .30), (x + .02, y, z + H - .8), (x, y, z + .75), (x + .05, y - .06, z + .5), (x + .13, y - .10, z + .55)], .009, m, 6), 0, 0); b.box(x - .06, y - .02, z + .42, x + .06, y + .01, z + .54, "stud")
    k.add(drum(.30, .26, "cone"), 4.6, -4.6, z, 0); k.add(put(drum(.30, .26, "iron"), 0, 0, .3, .6, math.pi / 2), 5.5, -3.6, z, 0); k.add(drum(.24, .22, "hatb"), 4.75, -4.55, z + .26, 1)
    k.add(light_("metal_toolbox"), 6.2, -4.7, z, 2.4); k.add(light_("tool_cart"), 7.6, -1.0, z, math.pi); k.add(light_("Drill_01"), 4.0, -5.35, z + .30, 1.0); k.add(load("cardboard_box_01"), 8.6, -5.2, z, .4); k.add(load("cardboard_box_01"), 8.9, -4.5, z, 1.2); k.add(light_("plastic_crate_01"), 3.7, -5.4, z, .2)
    # a podium to work from, stacks of board, a step ladder
    p = Rods(6, .8); 
    for sx in (0, 1.5):
        for sy in (0, .75): p.add((sx, sy, .08), (sx, sy, 2.0), .02, "galv")
        for h in (.35, 1.0, 1.5, 2.0): p.add((sx, 0, h), (sx, .75, h), .02, "galv")
    for h in (1.5, 2.0): p.add((0, .75, h), (1.5, .75, h), .02, "galv"); p.add((0, 0, h), (1.5, 0, h), .02, "galv")
    p.add((0, .75, .3), (1.5, .75, 1.0), .018, "galv"); k.add(merge([p.mesh(), soft([(-.03, -.03, 1.0, 1.53, .78, 1.05, .008, "yel")]), *[put(lathe([(.07, -.02), (.07, .02)], "rubberk", 14), sx, sy, .07, 0, math.pi / 2) for sx in (0, 1.5) for sy in (0, .75)]]), 6.6, -2.7, z, .08)
    for h in range(16): k.add(soft([(-1.2, -.6, h * .0135, 1.2, .6, h * .0135 + .0125, .001, "pboard")]), -1.0 + rnd.uniform(-.012, .012), -5.3, z + .09, rnd.uniform(-.006, .006))
    k.add(soft([(-1.0, -.55, 0, -.9, .55, .09, .003, "timber"), (-.05, -.55, 0, .05, .55, .09, .003, "timber"), (.9, -.55, 0, 1.0, .55, .09, .003, "timber")]), -1.0, -5.3, z)
    for i in range(16): k.add(soft([(0, 0, 0, .05, 3.0, .032, .002, "stud")]), -3.6 + (i % 8) * .056, -7.6, z + .02 + (i // 8) * .034, 0)
    bags(k, -8.2, -5.8, z + .13, 2, 3, 3); pallet(k, -8.2, -5.8, z)
    lad = load("wooden_ladder_02"); k.add(lad, 8.6, -.55, z, 0) if False else None
    k.add(vest("hiviz"), 2.75, -2.0, z + 1.75, -math.pi / 2); k.add(hat("hatw"), 7.4, -2.35, z + 1.05, .6); k.add(mug(), 6.35, -4.35, z, 0); k.add(cone(), 13.6, -7.2, z)
    festoon(k, [(-13.5, -6.2, z + H - .10), (13.6, -6.2, z + H - .10)], 3.4, 32); festoon(k, [(3.2, -3.4, z + H - .10), (13.6, -3.4, z + H - .10)], 3.4, 26); festoon(k, [(-13.5, 4.8, z + H - .1), (-5.2, 4.8, z + H - .1)], 4, 26); festoon(k, [(5.2, 3.5, z + H - .1), (13.6, 3.5, z + H - .1)], 4, 26); k.add(r.mesh(), 0, 0)
def spans(L, gaps):
    o = []; t = 0
    for g0, g1 in gaps: o.append((t, g0)); t = g1
    return o + [(t, L)]
def quad(b, a, u, n, t0, t1, d0, d1, z0, z1, m):
    P_ = lambda t, d, z: tuple(a + u * t + n * d + Vector((0, 0, z))); q = [[(t0, d1, z0), (t1, d1, z0), (t1, d0, z0), (t0, d0, z0)], [(t0, d0, z1), (t1, d0, z1), (t1, d1, z1), (t0, d1, z1)], [(t0, d0, z0), (t1, d0, z0), (t1, d0, z1), (t0, d0, z1)], [(t1, d1, z0), (t0, d1, z0), (t0, d1, z1), (t1, d1, z1)], [(t0, d1, z0), (t0, d0, z0), (t0, d0, z1), (t0, d1, z1)], [(t1, d0, z0), (t1, d1, z0), (t1, d1, z1), (t1, d0, z1)]]
    flip = u.cross(n).z < 0
    for f in q: p = [P_(*t) for t in f]; b.face(p[::-1] if flip else p, m)

# ---- the top deck: steel going in
def top():
    k = props("deck"); z = TOP[6]; r = Rods(4, 2.4); x0, x1 = -14.7, 3.9
    clear = lambda x, y: not (CORE[0] - .1 < x < CORE[2] + .1 and CORE[1] - .1 < y < CORE[3] + .1)
    for h in (.05, .17):
        for y in np.arange(-8.7, 8.8, .25 if h < .1 else .25):
            if CORE[1] - .1 < y < CORE[3] + .1: r.add((x0, y, z + h), (CORE[0] - .15, y, z + h), .009, "rust")
            else: r.add((x0 + (4.2 if h > .1 and y < -1 else 0), y, z + h), (x1 + .5, y, z + h), .009, "rust")
        for x in np.arange(x0 + (4.4 if h > .1 else 0), x1, .25):
            if CORE[0] - .1 < x < CORE[2] + .1: r.add((x, -8.7, z + h + .018), (x, CORE[1] - .15, z + h + .018), .009, "rust")
            else: r.add((x, -8.7, z + h + .018), (x, 8.7, z + h + .018), .009, "rust")
    for x in COLX:
        for y in COLY:
            if not clear(x, y) or (CORE[0] - .3 < x < CORE[2] + .3 and y > 2.5): continue
            b0 = z + (.22 if x > 4 else 0); h = 1.35
            for a in (-.14, 0, .14):
                for c in (-.14, 0, .14):
                    if a or c: r.add((x + a, y + c, b0), (x + a, y + c, b0 + h), .012, "rust"); k.add(lathe([(.024, h - .02), (.024, h + .03), (.012, h + .035)], "cone", 8), x + a, y + c, b0)
            for q in (.15, .35, .55, .75): [r.add((x + a, y + b_, b0 + q), (x + c, y + d, b0 + q), .006, "rust") for a, b_, c, d in ((-.16, -.16, .16, -.16), (.16, -.16, .16, .16), (.16, .16, -.16, .16), (-.16, .16, -.16, -.16))]
    k.add(r.mesh(), 0, 0)
    # scaffold boards to walk on, a bundle of bar, the tools of the job
    for i in range(3): k.add(soft([(-1.9, i * .235, 0, 1.9, i * .235 + .225, .038, .003, "board")]), -9.6, -5.6, z + .20, 0); k.add(soft([(-1.9, i * .235, 0, 1.9, i * .235 + .225, .038, .003, "board")]), -5.7, -5.55, z + .205, .02); k.add(soft([(-1.9, i * .235, 0, 1.9, i * .235 + .225, .038, .003, "board")]), -11.8, -3.4, z + .20, math.pi / 2)
    g = Rods(5, 3.0)
    for i in range(34): a = rnd.random() * 6.28; q = .13 * math.sqrt(rnd.random()); g.add((-7.4 + rnd.uniform(-.1, .1), -1.6 + math.cos(a) * q, z + .40 + math.sin(a) * q), (-1.4 + rnd.uniform(-.1, .1), -1.6 + math.cos(a) * q, z + .40 + math.sin(a) * q), .010, "rust")
    k.add(g.mesh(), 0, 0); [k.add(soft([(x - .05, -.35, 0, x + .05, .35, .09, .004, "timber")]), 0, -1.6, z + .19) for x in (-6.8, -4.4, -2.0)]
    k.add(light_("plastic_crate_01"), -8.6, -4.55, z + .20, .3); k.add(light_("metal_toolbox"), -7.4, -4.3, z + .20, 2.0); k.add(hat("haty"), -8.62, -5.35, z + .24, 2.2); k.add(light_("plastic_thermos"), -7.9, -5.3, z + .245, 0, 1); k.add(load("adjust") if False else mug("hatb"), -7.7, -5.2, z + .245)
    for x in np.arange(-13.6, 3.6, 1.0): [k.add(soft([(-.03, -.03, 0, .03, .03, .05, .004, "block")]), x, y, z, 0) for y in (-6.4, -4.4, -2.4, -.4, 1.6)]
    # where the crane sets things down: a painted square on the poured half? It is on the ply, marked with timber.
    tx, ty = TARGET; k.add(soft([(-1.8, -.85, 0, 1.8, -.75, .1, .004, "timber"), (-1.8, .75, 0, 1.8, .85, .1, .004, "timber"), (-1.3, -1.2, .1, -1.2, 1.2, .2, .004, "yel"), (1.2, -1.2, .1, 1.3, 1.2, .2, .004, "yel")]), tx, ty, z + .19)
    # two lamps on stands
    for x, y, t in ((-13.4, 7.4, -.9), (13.0, -7.6, 2.3), (13.0, 7.4, 2.6)): flood(k, x, y, z + (.22 if x > 4 else .19), t, 2.6, 1500, (x + 9 * math.cos(t), y + 9 * math.sin(t), z))
def flood(k, x, y, z, t, h, W, aim):
    r = Rods(6, 1.0); r.add((0, 0, .5), (0, 0, h), .024, "galv")
    for i in range(3): a = i * 2.094; r.add((0, 0, 1.0), (.55 * math.cos(a), .55 * math.sin(a), 0), .018, "galv")
    k.add(merge([r.mesh(), soft([(-.05, -.30, h - .02, .03, .30, h + .34, .02, "yel")]), soft([(.03, -.27, h + .01, .037, .27, h + .31, .002, "e_flood")])]), x, y, z, t); LAMPS.append(("spot", x + .12 * math.cos(t), y + .12 * math.sin(t), z + h + .16, W, 1.9, aim, "cool"))

# ---- scaffold on the west and round the corner
def scaffold():
    k = props("scaffold"); r = Rods(6, 2.0); lifts = [2.0 * i for i in range(1, 11)]; zt = 22.3; w0, w1 = -16.75, -15.45
    ys = [9.0 - i * 2.05 for i in range(10)]; xs = [-15.45 + i * 2.1 for i in range(6)]; s0, s1 = -10.75, -9.45; legs = [(x, y) for y in ys for x in (w0, w1)] + [(x, y) for x in xs for y in (s0, s1)]
    for x, y in legs: r.add((x, y, .03), (x, y, zt + (.5 if (int(x * 10 + y * 10)) % 2 else 0)), .024, "galv"); k.add(soft([(-.11, -.11, .0, .11, .11, .03, .003, "timber")]), x, y, 0)
    y0, y1 = ys[-1] - .3, ys[0] + .3; e0, e1 = xs[0] - .2, xs[-1] + .3
    for z in lifts:
        for x in (w0, w1): r.add((x, y0, z - .06), (x, y1, z - .06), .024, "galv")
        for y in (s0, s1): r.add((e0 - (1.3 if y == s0 else 0), y, z - .06), (e1, y, z - .06), .024, "galv")
        for y in ys: r.add((w0 - .15, y + .06, z - .02), (w1 + .2, y + .06, z - .02), .024, "galv")
        for x in xs: r.add((x + .06, s0 - .15, z - .02), (x + .06, s1 + .2, z - .02), .024, "galv")
        for h in (.5, 1.02): r.add((w0 + .05, y0, z + h), (w0 + .05, y1, z + h), .024, "galv"); r.add((w0, s0 + .05, z + h), (e1, s0 + .05, z + h), .024, "galv")
        if z % 4 < .1 or z > 17:
            for i in range(5):  # boards, five wide, lapped at the ends
                x = w0 + .08 + i * .24
                for j in range(5): a = y0 + .1 + j * (y1 - y0 - .2) / 5; k.add(soft([(x, a, z, x + .225, a + (y1 - y0 - .2) / 5 - .01, z + .038, .003, "board")]), 0, 0)
                y = s0 + .08 + i * .24
                for j in range(3): a = w1 + j * (e1 - w1) / 3; k.add(soft([(a, y, z, a + (e1 - w1) / 3 - .01, y + .225, z + .038, .003, "board")]), 0, 0)
            k.add(soft([(w0 + .02, y0, z + .04, w0 + .055, y1, z + .26, .003, "board")]), 0, 0); k.add(soft([(w0, s0 + .02, z + .04, e1, s0 + .055, z + .26, .003, "board")]), 0, 0)
    for i in range(0, 9, 4):
        for j in range(5): r.add((w0 - .03, ys[i], 4 * j + .1), (w0 - .03, ys[min(i + 1, 9)], 4 * j + 4), .024, "galv")
    for j in range(5): r.add((xs[1], s0 - .03, 4 * j + .1), (xs[2], s0 - .03, 4 * j + 4), .024, "galv"); r.add((xs[4], s0 - .03, 4 * j + .1), (xs[3], s0 - .03, 4 * j + 4), .024, "galv")
    for x, y in ((w1, ys[1]), (w1, ys[5]), (xs[3], s1)):  # ladders
        pass
    # top lift: ladder, tools and a green tag
    z = 20.04; lad = Rods(6, 1.0); [lad.add((sx, 0, 0), (sx, .62, 2.9), .018, "galv") for sx in (-.2, .2)]; [lad.add((-.2, .62 * q / 11, 2.9 * q / 11), (.2, .62 * q / 11, 2.9 * q / 11), .011, "galv8") for q in range(1, 11)]; k.add(lad.mesh(), -16.1, 6.4, z - 2, 0)
    k.add(light_("plastic_crate_01"), -16.4, -5.4, z, 1.5); fit = Rods(6, .3); [fit.add((rnd.uniform(-.12, .12), rnd.uniform(-.16, .16), .1), (rnd.uniform(-.12, .12), rnd.uniform(-.16, .16), .24), .03, "galv") for _ in range(16)]; k.add(fit.mesh(), -16.4, -5.4, z, 0)
    k.add(soft([(-.055, -.006, -.10, .055, .006, .12, .004, "green"), (-.042, -.008, -.07, .042, -.006, .05, .001, "hatw")]), -16.64, -4.62, z + 1.05, math.pi / 2)
    k.add(vest("hivizo"), -15.5, -2.6, z + 1.5, math.pi / 2); k.add(hat("hatb"), -16.35, -3.6, z, .5); bun = Rods(6, 2.0); [bun.add((-15.75 + (i % 4) * .055, 1.4, z + .03 + (i // 4) * .05), (-15.75 + (i % 4) * .055, 5.2, z + .03 + (i // 4) * .05), .024, "galv") for i in range(8)]; k.add(bun.mesh(), 0, 0)
    for q in (4.0, 8.0, 12.0, 16.0): 
        for y in (6, 1.5, -3, -7.5): c = (w0 + .2, y, q - .14 + 2 if False else q - .16); k.add(soft([(-.04, -.35, -.03, .04, .35, .02, .008, "e_led")]), *c); LAMPS.append(("point", c[0], c[1], c[2] - .12, 60))
    for y in (7, 2.6, -1.8, -6.2): k.add(soft([(-.04, -.35, -.03, .04, .35, .02, .008, "e_led")]), w1 + .05, y, z + 1.95); r.add((w1, y - .3, z + 1.99), (w1, y + .3, z + 1.99), .012, "galv8"); LAMPS.append(("point", w1 - .08, y, z + 1.8, 45))
    r.add((w1, y0, z + 1.99), (w1, y1, z + 1.99), .024, "galv")
    k.add(r.mesh(), 0, 0); n = bucket("net"); n.flat((w0 - .06, 9.2, 6.2), (0, -8.2, 0), (0, 0, 9.8), "netb")

# ---- the crane. Its top turns, so that is a part of its own, modelled as if it stood at the origin with the jib along +x.
def lattice(r, a, b, w, n, m="crane", d="crane3", rc=.075, rd=.032):
    """A square box of steel from a to b, which is straight up."""
    c = [(-w, -w), (w, -w), (w, w), (-w, w)]
    for x, y in c: r.add((a[0] + x, a[1] + y, a[2]), (a[0] + x, a[1] + y, b[2]), rc, m)
    h = (b[2] - a[2]) / n
    for i in range(n):
        z = a[2] + i * h
        for j in range(4):
            p, q = c[j], c[(j + 1) % 4]; r.add((a[0] + p[0], a[1] + p[1], z), (a[0] + q[0], a[1] + q[1], z), rd, d); s, t = (p, q) if (i + j) % 2 else (q, p); r.add((a[0] + s[0], a[1] + s[1], z), (a[0] + t[0], a[1] + t[1], z + h), rd, d)
def crane():
    k = props("mast"); r = Rods(6, 2.0); x, y = CR; lattice(r, (x, y, .5), (x, y, MAST), .95, 19); k.add(r.mesh(), 0, 0); k.add(soft([(-2.6, -2.6, -.05, 2.6, 2.6, .5, .03, "conc_f")]), x, y, 0)
    lad = Rods(5, 2.0); [lad.add((sx, .3, .5), (sx, .3, MAST), .018, "galv") for sx in (-.2, .2)]; [lad.add((-.2, .3, z), (.2, .3, z), .011, "galv8") for z in np.arange(.8, MAST, .3)]; k.add(lad.mesh(), x, y, 0)
    for z in np.arange(6.2, MAST, 5.6): k.add(soft([(-.85, -.85, 0, .85, .1, .04, .005, "steelw")]), x, y, z)
    s = props("slew"); r = Rods(6, 2.2); z = MAST; J = 44.0; C = -13.5; zj = z + 1.9
    s.add(lathe([(1.25, z - .1), (1.35, z + .1), (1.35, z + .55), (1.2, z + .7)], "crane_w", 40), 0, 0); s.add(soft([(-1.4, -1.25, z + .7, 1.5, 1.25, z + 1.1, .05, "crane")]), 0, 0)
    # the tower head, the jib (three-cornered), the back jib with its blocks, and the ties
    ap = Vector((-.2, 0, z + 8.6)); [r.add((a, b, z + 1.1), ap + Vector((a * .12, b * .12, 0)), .075, "crane") for a in (-1.1, 1.1) for b in (-1.0, 1.0)]
    for q in (.25, .5, .75):
        c = [Vector((a, b, z + 1.1)).lerp(ap + Vector((a * .12, b * .12, 0)), q) for a, b in ((-1.1, -1), (1.1, -1), (1.1, 1), (-1.1, 1))]; [r.add(c[i], c[(i + 1) % 4], .032, "crane3") for i in range(4)]
    n = 22; h = 1.55; w = .72; top_ = lambda i: Vector((1.4 + (J - 1.4) * (i + .5) / n, 0, zj + h * (1 - .35 * i / n))); low = lambda i, sd: Vector((1.4 + (J - 1.4) * i / n, sd * w, zj))
    for sd in (-1, 1): r.add(low(0, sd), low(n, sd), .06, "crane")
    r.add(top_(0), top_(n - 1), .075, "crane")
    for i in range(n):
        for sd in (-1, 1): r.add(low(i, sd), top_(i), .032, "crane3"); r.add(top_(i), low(i + 1, sd), .032, "crane3")
        r.add(low(i, -1), low(i, 1), .032, "crane3"); r.add(low(i, -1 if i % 2 else 1), low(i + 1, 1 if i % 2 else -1), .032, "crane3")
    r.add(low(n, -1), low(n, 1), .032, "crane3"); [r.add(low(n, sd), top_(n - 1), .032, "crane3") for sd in (-1, 1)]
    for i in (8, 17): r.add(ap, top_(i), .032, "crane3")
    for sd in (-1, 1): r.add((-1.4, sd * .8, zj - .35), (C, sd * .8, zj - .35), .075, "crane"); r.add((-1.4, sd * .8, zj + .75), (C, sd * .8, zj + .75), .024, "galv"); [r.add((q, sd * .8, zj - .35), (q, sd * .8, zj + .75), .024, "galv") for q in np.arange(-13, -1, 1.7)]; r.add(ap, (C + 2.2, sd * .8, zj - .35), .032, "crane3")
    s.add(soft([(C, -.75, zj - .33, -1.4, .75, zj - .28, .005, "steelw")]), 0, 0); [s.add(soft([(C + .1 + i * .62, -1.15, zj - 3.0, C + .66 + i * .62, 1.15, zj - .45, .03, "conc_f")]), 0, 0) for i in range(4)]; s.add(soft([(-8.6, -.6, zj - .28, -6.4, .6, zj + .75, .05, "crane_w"), (-5.6, -.45, zj - .28, -4.7, .45, zj + .5, .04, "iron")]), 0, 0); s.add(put(lathe([(.42, -.6), (.42, .6)], "iron", 24), 0, 0, 0, 0, math.pi / 2), -9.6, 0, zj + .2)
    s.add(r.mesh(), 0, 0)
    for i in range(15): x_ = 3.4 + i * 2.75; s.add(soft([(x_, -.03, zj - .05, x_ + 1.5, .03, zj + .005, .006, "e_led")]), 0, 0)  # the line of light under the jib
    s.add(lathe([(.07, 0), (.08, .05), (.05, .16), (.01, .18)], "e_red", 12), J - .1, 0, zj + 1.1); s.add(lathe([(.07, 0), (.08, .05), (.05, .16), (.01, .18)], "e_red", 12), ap.x, 0, ap.z + .02)
    s.add(soft([(REACH - .55, -.68, zj - .20, REACH + .55, .68, zj - .10, .02, "iron")]), 0, 0)
    cab(s, z)
    LAMPS_S.append(("spot", 1.2, -1.95, z + .2, 0, 1, (REACH, 0, 0)))
LAMPS_S = []
CABX = (1.0, -2.25)  # the cab hangs beside the jib, on its right
def cab(s, z):
    x0, x1, y0, y1 = CABX[0] - 1.0, CABX[0] + 1.05, CABX[1] - .72, CABX[1] + .72; z0, z1 = z - .55, z + 1.55; g = GL.setdefault("glass_cab", []); e = .035
    q = [(x0, y0, z0, x0 + .06, y1, z1, .015, "crane_w"), (x0, y0, z1, x1 + .12, y1, z1 + .09, .03, "crane_w"), (x0, y0, z0 - .07, x1 - .55, y1, z0, .02, "seatk"), (x0, y0, z0, x0 + .75, y0 + .05, z0 + .75, .01, "crane_w")]
    for y in (y0, y1 - .05): q += [(x1 - .05, y, z0 + .35, x1 + .02, y + .05, z1, .012, "iron"), (x0 + .72, y, z0, x0 + .77, y + .05, z1, .012, "iron"), (x0, y, z0 + .72, x1, y + .05, z0 + .78, .012, "iron") if y == y0 else (x1 - .1, y, z0 + .3, x1, y + .05, z0 + .36, .012, "iron")]
    q += [(x1 - .05, y0, z0 + .30, x1 + .02, y1, z0 + .36, .012, "iron")]
    s.add(soft(q), 0, 0); fr = Rods(6, .6)
    for y in (y0 + .025, y1 - .025): fr.add((x1 - .55, y, z0), (x1 - .02, y, z0 + .33), .024, "wire")
    fr.add((x1 - .55, y0, z0), (x1 - .55, y1, z0), .024, "wire"); s.add(fr.mesh(), 0, 0)
    # inside: the arms of the seat with a stick each, a screen, a radio, a flask
    cx, cy = CABX; seat = [(cx - .85, cy - .26, z0 + .42, cx - .28, cy + .26, z0 + .54, .05, "seatk"), (cx - .92, cy - .25, z0 + .5, cx - .78, cy + .25, z0 + 1.25, .05, "seatk"), (cx - .75, cy - .2, z0, cx - .4, cy + .2, z0 + .42, .03, "iron")]
    for sd in (-1, 1): seat += [(cx - .55, cy + sd * .42 - .09, z0 + .60, cx + .02, cy + sd * .42 + .09, z0 + .72, .03, "iron"), (cx - .45, cy + sd * .42 - .05, z0, cx - .3, cy + sd * .42 + .05, z0 + .6, .02, "iron")]
    seat += [(x1 - .16, y0 + .10, z0 + .62, x1 - .12, y0 + .42, z0 + .84, .012, "iron")]
    s.add(soft(seat), 0, 0); s.add(soft([(x1 - .166, y0 + .12, z0 + .64, x1 - .161, y0 + .40, z0 + .82, .001, "screen_e")]), 0, 0)
    for sd in (-1, 1): s.add(merge([tube([(cx - .04, cy + sd * .42, z0 + .70), (cx - .02, cy + sd * .42, z0 + .84)], .012, "steelw", 8), lathe([(.014, 0), (.026, .03), (.027, .08), (.018, .10)], "rubberk", 14)]) if False else merge([tube([(cx - .04, cy + sd * .42, z0 + .70), (cx - .02, cy + sd * .42, z0 + .84)], .012, "steelw", 8), put(lathe([(.014, 0), (.026, .03), (.027, .08), (.018, .10)], "rubberk", 14), cx - .02, cy + sd * .42, z0 + .82), put(lathe([(.007, 0), (.007, .012)], "red", 10), cx - .02, cy + sd * .42, z0 + .92)]), 0, 0)
    s.add(light_("plastic_thermos"), cx + .0, cy + .62, z0 + .0, 0, 1) if False else None
    g += [((x1 - .01, y0), (x1 - .01, y1), z0 + .36, z1), ((x0 + .77, y0 + .02), (x1, y0 + .02), z0 + .78, z1), ("floor", x1 - .55, x1 - .02, y0, y1, z0, z0 + .33)]
def load_():
    """What hangs from the hook: a bundle of bar in two slings. Its hook is the origin."""
    k = props("load"); r = Rods(6, 1.5)
    for i in range(46): a = rnd.random() * 6.28; q = .20 * math.sqrt(rnd.random()); r.add((-2.6 + rnd.uniform(-.12, .12), math.cos(a) * q, -2.35 + math.sin(a) * q * .8), (2.6 + rnd.uniform(-.12, .12), math.cos(a) * q, -2.35 + math.sin(a) * q * .8), .012, "rust")
    for x in (-1.3, 1.3):
        for s in (-1, 1): r.add((0, 0, -.1), (x, s * .2, -2.3), .012, "wire")
        r.add((x, -.2, -2.3), (x, 0, -2.57), .012, "wire"); r.add((x, .2, -2.3), (x, 0, -2.57), .012, "wire")
    k.add(r.mesh(), 0, 0); k.add(merge([soft([(-.22, -.10, .10, .22, .10, .62, .04, "crane")]), soft([(-.14, -.105, .24, .14, .105, .46, .01, "iron")]), tube([(0, 0, .1), (0, 0, 0), (.06, 0, -.07), (.09, 0, -.14), (.04, 0, -.22), (-.05, 0, -.2), (-.08, 0, -.14)], .022, "red", 8)]), 0, 0)

# ---- the digger, facing +y at the origin
def digger():
    k = props("digger"); out = []
    for s in (-1, 1):
        x0, x1 = (s * 1.35 - .30, s * 1.35 + .30); prof = [(-2.05, .12), (-1.75, .0), (1.75, .0), (2.05, .12), (2.22, .45), (2.02, .80), (1.75, .90), (-1.75, .90), (-2.02, .80), (-2.22, .45)]; out.append(plate(prof, x0, x1, "rubberk", .03))
        out.append(plate([(-1.8, .22), (1.8, .22), (1.95, .45), (1.8, .68), (-1.8, .68), (-1.95, .45)], x0 - .015, x1 + .015, "iron", .02))
        for q in np.arange(-1.7, 1.75, .19): out.append(soft([(x0 - .02, q - .035, .895, x1 + .02, q + .035, .935, .006, "steelw")]))
        for q in (-1.9, 1.9): out.append(put(lathe([(.30, -.32), (.30, .32)], "steelw", 20), s * 1.35, q, .45, 0, math.pi / 2) if False else soft([(x0 - .03, q - .12, .33, x1 + .03, q + .12, .57, .05, "steelw")]))
    out += [soft([(-1.05, -.9, .35, 1.05, .9, .8, .05, "iron")]), lathe([(.75, .8), (.75, 1.05)], "iron", 32)]
    H = Matrix.Rotation(0, 4, "Z"); body = [plate([(-2.55, 1.10), (1.15, 1.05), (1.15, 1.42), (-.45, 1.46), (-.55, 1.98), (-2.3, 2.02), (-2.62, 1.8)], -1.32, 1.32, "cat", .04), plate([(-2.95, 1.06), (-2.45, 1.06), (-2.45, 2.0), (-2.85, 1.96), (-3.02, 1.7)], -1.30, 1.30, "iron", .08), soft([(.30, -.45, 1.42, 1.30, 1.10, 1.86, .05, "cat")]), soft([(-1.2, -2.2, 2.0, 1.2, -.75, 2.16, .05, "cat")]), lathe([(.055, 2.1), (.055, 2.62), (.045, 2.62), (.045, 2.5)], "steelw", 14, cap=False)]
    put(body[-1], .8, -1.5); out += body
    for i in range(5): out.append(soft([(1.318, -2.1 + i * .24, 1.45, 1.335, -1.96 + i * .24, 1.85, .004, "slotk")]))
    # boom, stick and bucket: side views with thickness
    P0 = (1.0, 1.75); out.append(plate([(.85, 1.45), (1.15, 1.55), (2.15, 3.15), (3.0, 3.86), (5.35, 3.42), (5.5, 3.62), (5.4, 3.80), (2.95, 4.42), (1.95, 3.95), (.72, 1.95)], .02, .36, "cat", .025)); 
    out.append(plate([(5.15, 4.35), (5.45, 4.42), (6.85, .98), (6.72, .84), (6.55, .92), (5.25, 3.35)], .06, .32, "cat", .02))
    bk = [(6.80, 1.02), (6.52, .92), (6.02, .62), (5.80, .12), (5.95, -.36), (6.35, -.52), (6.72, -.40)]; out.append(plate(bk, -.42, .80, "iron", .015)); [out.append(soft([(-.40 + i * .29, 6.55, -.52, -.29 + i * .29, 6.92, -.44, .012, "steelw")])) for i in range(4)]
    def ram(a, b, x, r1=.062, r2=.036): m = tuple(np.array(a) * .42 + np.array(b) * .58); out.extend([tube([(x, *a), (x, *m)], r1, "iron", 12), tube([(x, *m), (x, *b)], r2, "steelw", 10)])
    ram((1.32, 1.35), (2.55, 3.35), -.06); ram((1.32, 1.35), (2.55, 3.35), .44); ram((2.9, 4.50), (5.15, 4.42), .19, .07, .04); ram((5.45, 3.9), (6.35, 1.55), .19, .055, .034); out.append(plate([(6.28, 1.62), (6.42, 1.62), (6.62, .80), (6.50, .78)], .08, .30, "iron", .01))
    for x in (.12, .26): out.append(tube([(x, 1.0, 1.9), (x, 1.9, 4.05), (x, 2.95, 4.5), (x, 4.9, 4.1), (x, 5.3, 4.55), (x, 5.6, 4.1)], .02, "rubberk", 6))
    # the cab
    x0, x1, y0, y1, z0, z1 = -1.30, -.28, -.42, 1.22, 1.38, 2.98; q = [(x0, y0, z1 - .10, x1, y1 - .02, z1, .045, "iron"), (x0, y0, z0 - .06, x1, y1, z0 + .02, .02, "iron"), (x0, y0, z0, x0 + .05, y0 + .5, z0 + .62, .015, "cat"), (x1 - .05, y0, z0, x1, y1 - .1, z0 + .62, .015, "cat"), (x0, y0, z0, x1, y0 + .05, z0 + .7, .015, "cat")]
    for x in (x0, x1 - .06): q += [(x, y1 - .09, z0, x + .06, y1 - .02, z1 - .05, .015, "iron"), (x, y0, z0, x + .06, y0 + .08, z1 - .05, .015, "iron"), (x, y0 + .52, z0, x + .05, y0 + .58, z1 - .05, .012, "iron") if x == x0 else (x, y0 + .7, z0 + .6, x + .05, y0 + .75, z1 - .05, .012, "iron")]
    q += [(x0, y1 - .08, z0 + .12, x1, y1 - .03, z0 + .18, .012, "iron"), (x0 + .22, y0 + .12, z0 + .30, x1 - .22, y0 + .62, z0 + .44, .05, "seatk"), (x0 + .22, y0 + .06, z0 + .4, x1 - .22, y0 + .18, z0 + 1.08, .05, "seatk")]
    for x in (x0 + .06, x1 - .22): q += [(x, y0 + .35, z0 + .02, x + .16, y0 + .92, z0 + .56, .04, "iron")]
    q += [(x1 - .20, y1 - .32, z0 + .62, x1 - .06, y1 - .27, z0 + .82, .012, "iron")]
    out.append(soft(q)); out.append(soft([(x1 - .195, y1 - .326, z0 + .64, x1 - .065, y1 - .322, z0 + .80, .001, "screen_e")]))
    for x in (x0 + .14, x1 - .14): out.append(merge([tube([(x, y0 + .80, z0 + .55), (x, y0 + .84, z0 + .70)], .011, "steelw", 8), put(lathe([(.014, 0), (.027, .03), (.028, .085), (.018, .11)], "rubberk", 14), x, y0 + .845, z0 + .68)]))
    for x in (-.86, -.68): out.append(tube([(x, y1 - .45, z0 + .02), (x, y1 - .42, z0 + .42)], .012, "steelw", 8)); out.append(soft([(x - .05, y1 - .50, z0 + .02, x + .05, y1 - .28, z0 + .05, .01, "rubberk")]))
    out.append(tube([(x0 - .02, y1 - .3, 2.1), (x0 - .16, y1 + .15, 2.15), (x0 - .16, y1 + .18, 2.5)], .013, "iron", 7)); out.append(soft([(x0 - .28, y1 + .16, 2.2, x0 - .06, y1 + .19, 2.52, .02, "iron")])); [out.append(soft([(x, y1 - .06, z1 - .02, x + .14, y1 + .03, z1 + .09, .015, "e_flood")])) for x in (x0 + .08, x1 - .24)]; out.append(lathe([(.05, z1), (.055, z1 + .05), (.045, z1 + .14), (.01, z1 + .16)], "cone", 12)); put(out[-1], x0 + .25, y0 + .3)
    x, y, a = DIG; me = merge(out); k.add(me, x, y, 0, a); g = GL.setdefault("glass_digger", []); M = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(a, 4, "Z"); pt = lambda u, v: tuple((M @ Vector((u, v, 0)))[:2])
    g += [(pt(x0 + .05, y1 - .05), pt(x1 - .05, y1 - .05), z0 + .18, z1 - .1), (pt(x1 - .03, y0 + .1), pt(x1 - .03, y1 - .1), z0 + .62, z1 - .1), (pt(x0 + .06, y0 + .03), pt(x1 - .06, y0 + .03), z0 + .7, z1 - .1)]
    for u in (x0 + .15, x1 - .17): p = M @ Vector((u, y1 + .08, z1 + .03)); q_ = M @ Vector((u, y1 + 6, -1)); LAMPS.append(("spot", *p, 700, 1.5, tuple(q_), "cool"))

# ---- the ground, the hoarding, the cabins
def ground():
    b = bucket("ground"); x0, y0, x1, y1 = YARD; tx0, ty0, tx1, ty1 = TRENCH; road = (-34, -21.4, 34, -15.4); s = 1.0
    def rise(x, y):
        e = min(1, max(0, min(x - x0, x1 - x, y - y0, y1 - y) / 1.5)); n = noise.noise(Vector((x * .23, y * .23, 1))) * .10 + noise.noise(Vector((x * .8, y * .8, 4))) * .035; d = max(0, 1 - max(0, max(abs(x) - BX - .6, abs(y) - BY - .6)) / 1.2); return n * e * (1 - d) * (0 if tx0 - 1.2 < x < tx1 + 1.2 and ty0 - 1.2 < y < ty1 + 1.2 else 1) * (0 if OFF[0] - 1.5 < x < OFF[2] + 3.6 and OFF[1] - 1 < y < OFF[3] + 1 else 1)
    X = sorted({*np.arange(x0, x1 + .1, 2.0), tx0, tx1, -BX, BX, 3.0, -16.0, 24.4}); Y = sorted({*np.arange(y0, y1 + .1, 2.0), ty0, ty1, -BY, BY, -20.6, -12.6})
    for a, c in zip(X, X[1:]):
        for d, e in zip(Y, Y[1:]):
            mx, my = (a + c) / 2, (d + e) / 2
            if (tx0 < mx < tx1 and ty0 < my < ty1) or (abs(mx) < BX and abs(my) < BY): continue
            m = "road" if (-16 < mx < 3 and -20.6 < my < -12.6) or mx < -18 and -20.6 < my < -12.6 or (-18 < mx < -16 and -20.6 < my < -12.6) else "gravel" if (mx < 3 or my > -12.6) and my > -22 or my > 9 else "mud"; p = [(a, d), (c, d), (c, e), (a, e)]; b.face([(u, v, rise(u, v)) for u, v in p], m)
    D = -1.7; b.flat((tx0, ty0, D), (tx1 - tx0, 0, 0), (0, ty1 - ty0, 0), "mud")
    for o, u in (((tx0, ty0), (0, ty1 - ty0)), ((tx0, ty1), (tx1 - tx0, 0)), ((tx1, ty1), (0, ty0 - ty1)), ((tx1, ty0), (tx0 - tx1, 0))): b.flat((*o, D), (*u, 0), (0, 0, -D), "mud")
    k = props("yard"); r = Rods(6, 2.0)
    for i in range(4):  # trench boxes, holding the sides up
        x = 5.0 + i * 3.1
        for y in (ty0 + .06, ty1 - .10): b.box(x, y, D, x + 2.9, y + .06, .28, "steelw" if False else "bluem", skip="b")
        for q in (x + .5, x + 2.4): r.add((q, ty0 + .1, -.35), (q, ty1 - .1, -.35), .045, "steelw") if False else k.add(tube([(q, ty0 + .1, -.35), (q, ty1 - .1, -.35)], .05, "steelw", 10), 0, 0)
    k.add(put(lathe([(.28, -7), (.28, 7.0)], "cone", 24, cap=False), 0, 0, 0, 0, 0), 0, 0, -50) if False else None
    pipe = tube([(5, -15.7, D + .32), (16.4, -15.7, D + .32)], .24, "cone", 20); k.add(pipe, 0, 0)
    for i in range(4): k.add(tube([(19.5, -27.4 + i * .55, .26), (25.5, -27.4 + i * .55, .26)], .24, "cone", 18), 0, 0)
    # spoil: a heap of what came out of the hole
    for hx, hy, hr, hh in ((26.2, -20.6, 4.2, 2.3), (29.0, -23.2, 3.2, 1.6), (20.8, -20.8, 2.2, .8)):
        v = []; f = []; n = 36; rings = 13
        for i in range(rings + 1):
            for j in range(n): t = i / rings; a = 2 * math.pi * j / n; q = hr * t * (1 + .22 * noise.noise(Vector((math.cos(a) * 1.3, math.sin(a) * 1.3, hx)))); x, y = hx + math.cos(a) * q, hy + math.sin(a) * q; v.append((x, y, hh * (1 - t) ** 1.25 * (1 - .15 * t) + .16 * noise.noise(Vector((x * 1.4, y * 1.4, 2))) * (1 - t) - .05 * t))
        for i in range(rings):
            for j in range(n): p = [v[i * n + j], v[(i + 1) * n + j], v[(i + 1) * n + (j + 1) % n], v[i * n + (j + 1) % n]]; b.face(p, "mud") if i else b.face([p[0], p[1], p[2]], "mud")
    # hoarding with a white stripe, and two gates
    h = 2.4; hb = bucket("hoard")
    for a, c in (((x0, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0))):
        a_, c_ = Vector((*a, -.1)), Vector((*c, -.1)); u = c_ - a_; w = Vector((u.y, -u.x, 0)).normalized() * .05
        for z_, hh, m in ((0, 1.75, "hoard"), (1.75, .22, "hoardw"), (1.97, .53, "hoard")): hb.flat(a_ + Vector((0, 0, z_)) + w, u, (0, 0, hh), m); hb.flat(c_ + Vector((0, 0, z_)) - w, -u, (0, 0, hh), "ply")
        hb.flat(a_ + Vector((0, 0, 2.5)) + w, u, -w * 2, "timber")
        n = int(u.length / 2.4)
        for i in range(1, n): p = a_ + u * i / n - w; hb.box(p.x - .05, p.y - .05, 0, p.x + .05, p.y + .05, 2.4, "timber", skip="b")
        for i in range(2, n, 6): p = a_ + u * i / n - w * 2; k.add(soft([(-.05, -.18, -.05, .05, .18, .05, .01, "e_led")]), p.x, p.y, 2.62, math.atan2(u.y, u.x) + math.pi / 2); LAMPS.append(("point", p.x - w.x * 5, p.y - w.y * 5, 2.7, 120))
    # stores: bricks, blocks, timber, bar, cones, a loo, a skip, bags
    for i in range(6): x, y = -22 + (i % 3) * 1.6, -9.6 + (i // 3) * 1.7; pallet(k, x, y); b.box(x - .46, y - .55, .14, x + .46, y + .55, .95, "brick", skip="b")
    for i in range(3): x, y = -22.6 + i * 1.7, -4.4; pallet(k, x, y); b.box(x - .48, y - .56, .14, x + .48, y + .56, 1.1, "block", skip="b")
    bags(k, -27, -9, .13, 2, 3, 4); pallet(k, -27, -9); bags(k, -27, -7.2, .13, 2, 3, 2); pallet(k, -27, -7.2)
    for h_ in range(4): [k.add(soft([(-2.0, 0, 0, 2.0, .10, .10, .004, "timber")]), -25.5, -1.2 + i * .13, .1 + h_ * .125, 0) for i in range(8)]
    st = Rods(4, 3.0)
    for j in range(3): [st.add((6.2 + rnd.uniform(-.1, .1), 11.4 + j * .8 + rnd.uniform(-.2, .2), .2 + rnd.uniform(0, .22)), (13.4 + rnd.uniform(-.1, .1), 11.4 + j * .8 + rnd.uniform(-.2, .2), .2 + rnd.uniform(0, .22)), .011, "rust") for _ in range(22)]
    k.add(st.mesh(), 0, 0); [k.add(cone(), x, y, 0, .3 * i) for i, (x, y) in enumerate(((4.2, -12.9), (7.6, -12.7), (11, -12.9), (14.6, -12.7), (18, -12.9), (21.6, -12.8), (2.9, -14.6), (2.8, -17), (3.4, -18.6), (-1, -21.9), (-16.6, -21.6)))]
    for i, x in enumerate((5.2, 7.7, 10.2, 12.7, 15.2, 17.7, 20.2)):  # chapter 8 barriers along the hole
        k.add(soft([(-1.1, -.02, .25, 1.1, .02, .42, .008, "cone"), (-1.1, -.02, .78, 1.1, .02, 1.0, .008, "hatw"), (-1.1, -.02, .12, -1.04, .02, 1.0, .01, "cone"), (1.04, -.02, .12, 1.1, .02, 1.0, .01, "cone"), (-1.0, -.25, 0, -.9, .25, .12, .01, "rubberk"), (.9, -.25, 0, 1.0, .25, .12, .01, "rubberk")]), x, -13.1, 0, .02 * (i % 3 - 1))
    k.add(merge([soft([(-.55, -.55, .05, .55, .55, 2.15, .04, "bluem")]), soft([(-.6, -.6, 2.15, .6, .6, 2.32, .06, "hatw")]), soft([(-.42, -.57, .15, .42, -.54, 2.0, .01, "hatw")])]), -29.5, -4.6, 0, 1.2)
    k.add(plate([(-1.8, 1.25), (-1.1, .1), (1.1, .1), (1.8, 1.25)], -.85, .85, "yel", .03), -29, 2, 0, .2); k.add(plate([(-1.68, 1.27), (1.68, 1.27), (1.6, 1.1), (-1.6, 1.1)], -.75, .75, "block", .03), -29, 2, 0, .2)
    k.add(light_("portable_generator"), 26.5, -8, 0, .4, 1.3); k.add(load("power_box_01"), 17.0, -5.5, 0, 0, 1) if False else None
    for x, y, t in ((-30, 14.5, -.8), (30.5, 14.5, -2.3), (30.5, -31.5, 2.5), (-30.5, -31, .7)): tower_light(k, x, y, t)
    k.add(r.mesh(), 0, 0) if r.v else None; cabins(k)
def tower_light(k, x, y, t):
    r = Rods(6, 1.5); r.add((0, 0, .4), (0, 0, 8), .045, "galv"); [r.add((0, 0, 1.4), (1.0 * math.cos(i * 1.57 + .78), 1.0 * math.sin(i * 1.57 + .78), .05), .024, "galv") for i in range(4)]
    k.add(merge([r.mesh(), soft([(-.6, -.45, .25, .6, .45, 1.2, .05, "yel")]), soft([(-.06, -.62, 7.9, .04, -.04, 8.3, .02, "iron"), (-.06, .04, 7.9, .04, .62, 8.3, .02, "iron")]), soft([(.04, -.58, 7.94, .05, -.08, 8.26, .002, "e_flood"), (.04, .08, 7.94, .05, .58, 8.26, .002, "e_flood")])]), x, y, 0, t); LAMPS.append(("spot", x + .2 * math.cos(t), y + .2 * math.sin(t), 8.1, 7500, 2.1, (x + 16 * math.cos(t), y + 16 * math.sin(t), 0), "cool"))
def cabins(k):
    b = bucket("cabins"); o = bucket("office"); p = props("office"); x0, y0, x1, y1, zf = OFF; t = .10; ztop = zf + 2.62
    ww = [(1.2, 4.0, 1.05, 2.15), (5.2, 8.0, 1.05, 2.15), (9.2, 10.6, 1.05, 2.15)]; g = GL.setdefault("glass_office", []); door = (4.2, 5.1, 0, 2.1)
    for lv, z in ((0, .22), (1, zf)):
        zz, H = z - .12, 2.86; m = "cabin"; wn = [(a, b_, c + .12, d + .12) for a, b_, c, d in ww]; 
        b.flat((x1, y1, zz), (x0 - x1, 0, 0), (0, 0, H), m, [(x1 - x0 - b_, x1 - x0 - a, c, d) for a, b_, c, d in wn]); b.flat((x0, y0, zz), (x1 - x0, 0, 0), (0, 0, H), m, [wn[0], wn[2]]); b.flat((x1, y0, zz), (0, y1 - y0, 0), (0, 0, H), m, [(door[0], door[1], .12, door[3] + .12)]); b.flat((x0, y1, zz), (0, y0 - y1, 0), (0, 0, H), m)
        for x, y in ((x0, y0), (x1, y0), (x0, y1), (x1, y1), (x0, (y0 + y1) / 2), (x1, (y0 + y1) / 2)): b.box(x - .06, y - .06, zz, x + .06, y + .06, zz + H, "cabin_w")
        for z_ in (zz, zz + H - .14): b.box(x0 - .05, y0 - .05, z_, x1 + .05, y0 + .02, z_ + .14, "cabin_w"); b.box(x0 - .05, y1 - .02, z_, x1 + .05, y1 + .05, z_ + .14, "cabin_w"); b.box(x0 - .05, y0, z_, x0 + .02, y1, z_ + .14, "cabin_w"); b.box(x1 - .02, y0, z_, x1 + .05, y1, z_ + .14, "cabin_w")
        for (a, b_, c, d), ys in [(w, y1) for w in ww] + [(ww[0], y0), (ww[2], y0)]:
            s = 1 if ys == y1 else -1; q0, q1 = sorted((ys + s * .03, ys - s * (.115 if lv else .07))); X0, X1, Z0, Z1 = x0 + a, x0 + b_, z + c, z + d
            for u0, u1, v0, v1 in ((X0 + .05, X1 - .05, Z0, Z0 + .05), (X0 + .05, X1 - .05, Z1 - .05, Z1), (X0, X0 + .05, Z0, Z1), (X1 - .05, X1, Z0, Z1), ((X0 + X1) / 2 - .025, (X0 + X1) / 2 + .025, Z0 + .05, Z1 - .05)): (o if lv else b).box(u0, q0, v0, u1, q1, v1, "white")
            g.append(((X0, ys), (X1, ys), Z0, Z1))
        if lv == 0:  # downstairs is only seen through its windows
            b.flat((x0 + t, y0 + t, z), (x1 - x0 - 2 * t, 0, 0), (0, y1 - y0 - 2 * t, 0), "floor_o"); b.flat((x0 + t, y1 - t, z + 2.5), (x1 - x0 - 2 * t, 0, 0), (0, y0 - y1 + 2 * t, 0), "wall_o"); shell(b, x0 + t, y0 + t, x1 - t, y1 - t, z, 2.5, ww, door, x0); LAMPS.append(("area", -8, -26, z + 2.45, 7, 60))
    b.flat((x0 - .1, y0 - .1, zf + 2.75), (x1 - x0 + .2, 0, 0), (0, y1 - y0 + .2, 0), "cabin_w")
    # upstairs, the office itself
    X0, Y0, X1, Y1 = x0 + t, y0 + t, x1 - t, y1 - t; H = 2.5; o.flat((X0, Y0, zf), (X1 - X0, 0, 0), (0, Y1 - Y0, 0), "floor_o"); o.flat((X0, Y1, zf + H), (X1 - X0, 0, 0), (0, Y0 - Y1, 0), "wall_o"); shell(o, X0, Y0, X1, Y1, zf, H, ww, door, x0)
    for x in (-11.4, -8.0, -4.6): o.box(x - .62, -26.25, zf + H - .06, x + .62, -25.75, zf + H, "white", skip="t"); o.flat((x - .58, -25.8, zf + H - .062), (1.16, 0, 0), (0, -.4, 0), "e_tube"); LAMPS.append(("area1", x, -26, zf + H - .08, 1.1, 60))
    def desk(x, y, w, d, r=0):
        q = [(-w / 2, -d / 2, .70, w / 2, d / 2, .735, .006, "wall_o")] + [(sx * (w / 2 - .06) - .02, sy * (d / 2 - .06) - .02, 0, sx * (w / 2 - .06) + .02, sy * (d / 2 - .06) + .02, .70, .004, "iron") for sx in (-1, 1) for sy in (-1, 1)]; p.add(soft(q), x, y, zf, r)
    zd = zf + .737; desk(-7.4, -23.75, 2.8, .85); desk(-11.4, -23.75, 2.6, .85); desk(-6.2, -26.6, 2.6, 1.3)
    mon = merge([soft([(-.31, -.02, .14, .31, .015, .52, .01, "iron"), (-.10, -.09, 0, .10, .09, .012, .004, "iron"), (-.02, .0, .01, .02, .03, .3, .004, "iron")]), soft([(-.295, -.024, .155, .295, -.021, .505, .001, "screen_e")])]); p.add(mon, -7.0, -23.55, zd, .12); p.add(mon, -7.72, -23.55, zd, -.1); p.add(soft([(-.22, -.07, 0, .22, .07, .018, .004, "wall_o"), (.30, -.05, 0, .36, .05, .03, .01, "iron")]), -7.35, -23.95, zd, 0); p.add(mon, -11.6, -23.55, zd, -.1)
    p.add(mug(), -6.35, -23.85, zd, 1); p.add(mug("hatb"), -8.05, -23.9, zd, 2.2); p.add(mug("red"), -5.3, -26.35, zd, 2.2); p.add(light_("clipboard"), -6.55, -24.0, zd, .3); p.add(hat("hatw"), -5.35, -26.85, zd, 1.8); p.add(hat("hatb"), -12.35, -23.7, zd, .4)
    # drawings: on the table and on the walls
    o.flat((-7.3, -27.1, zd + .001), (1.5, .06, 0), (-.03, .72, 0), "yart", uv=(0, .5 / 1, .5, 0)) if False else o.flat((-7.35, -27.08, zd + .002), (1.5, .07, 0), (-.035, .74, 0), "yart", uv=(.01, .51, .49, .99)); o.flat((-6.5, -26.95, zd + .004), (1.0, -.12, 0), (.06, .5, 0), "yart", uv=(.01, .015, .49, .49))
    o.flat((X1 - .012, Y0 + 2.62, zf + .95), (0, -2.3, 0), (0, 0, 1.15), "yart", uv=(.515, .023, .99, .49)) ; o.flat((-6.3, Y0 + .012, zf + .95), (-2.5, 0, 0), (0, 0, 1.25), "yart", uv=(.503, .515, .995, .99)); o.flat((-10.2, Y0 + .012, zf + 1.0), (-1.5, 0, 0), (0, 0, .75), "yart", uv=(.01, .49, .49, .01)) if False else None
    for w in ((-8.86, -6.24),): o.box(w[0], Y0, zf + .92, w[1], Y0 + .01, zf + .95, "stud", skip="b")
    o.flat((X0 + .012, Y1 - 2.8, zf + 1.0), (0, 1.6, 0), (0, 0, .78), "yart", uv=(.01, .51, .49, .99)); o.flat((X0 + .012, Y1 - 4.7, zf + 1.0), (0, 1.6, 0), (0, 0, .78), "yart", uv=(.01, .015, .49, .49))
    # chairs, hooks with vests and hats, boots, kettle, plan drawers, heater
    ch = merge([soft([(-.24, -.24, .44, .24, .24, .53, .035, "seatk"), (-.22, -.30, .60, .22, -.23, 1.05, .035, "seatk")]), tube([(0, -.24, .5), (0, -.31, .65)], .02, "iron", 8), lathe([(.03, .08), (.03, .44)], "iron", 12), *[soft([(-.02, 0, .05, .02, .30, .09, .008, "iron")]) for _ in range(1)]]); star = merge([put(soft([(-.02, 0, .05, .02, .30, .085, .008, "iron")]), 0, 0, 0, i * 1.2566) for i in range(5)]); ch = merge([ch, star])
    p.add(ch, -7.5, -24.65, zf, .15); p.add(ch, -11.2, -24.6, zf, -.3); p.add(ch, -6.4, -25.6, zf, math.pi - .2)
    o.box(X1 - .03, -26.2, zf + 1.72, X1, -24.95, zf + 1.80, "timber")
    for i, m in enumerate(("hiviz", "hivizo", "hiviz")): p.add(vest(m), X1 - .06, -26.0 + i * .40, zf + 1.66, math.pi / 2); p.add(hat(("haty", "hatw", "hatb")[i]), X1 - .17, -26.0 + i * .40, zf + 1.86, math.pi / 2 + .2 * i)
    o.box(X1 - .35, -26.3, zf + 1.82, X1, -24.95, zf + 1.85, "timber"); [p.add(light_("rubber_boots"), X1 - .3, -25.9 + i * .42, zf, math.pi / 2) for i in range(2)]
    desk(-12.9, -27.9, 1.5, .7, 0); p.add(light_("vintage_electric_kettle"), -13.2, -27.95, zd, .8); [p.add(mug(m), -12.8 + i * .13, -27.8 + .05 * (i % 2), zd, i) for i, m in enumerate(("mug", "hatb", "mug", "cone"))]; o.box(-10.6, Y0, zf, -9.4, Y0 + .75, zf + .95, "cabin_w", skip="b"); [o.box(-10.55, Y0 + .75, zf + .06 + i * .18, -9.45, Y0 + .765, zf + .21 + i * .18, "white", skip="n" if False else "") for i in range(5)]
    p.add(light_("korean_fire_extinguisher_01"), X1 - .22, -24.3 if False else -27.0 + .0, zf, 0); p.add(load("cardboard_box_01"), -9.9, -28.5, zf + .95, .3)
    # the landing and the stair up to it
    r = Rods(6, 1.2); ly0, ly1 = y0 + 3.6, y0 + 5.7; b.box(x1 + .05, ly0, zf - .10, x1 + 1.5, ly1, zf - .03, "steelw"); n = 14
    for i in range(n): z = (zf - .05) * (i + 1) / (n + 1); y = ly0 - (n - i) * .27; b.box(x1 + .15, y, z - .03, x1 + 1.15, y + .26, z, "steelw")
    for x in (x1 + .12, x1 + 1.2): 
        r.add((x, ly0 - n * .27, 1.0), (x, ly0, zf + 1.0), .024, "galv"); r.add((x, ly0 - n * .27, .02), (x, ly0, zf - .05), .035, "galv"); [r.add((x, ly0 - (n - i) * .27, (zf - .05) * i / n), (x, ly0 - (n - i) * .27, (zf - .05) * i / n + 1.0), .024, "galv") for i in range(0, n, 3)]
    for a, c in (((x1 + 1.45, ly0), (x1 + 1.45, ly1)), ((x1 + .1, ly1), (x1 + 1.45, ly1))): [r.add((*a, zf + h), (*c, zf + h), .024, "galv") for h in (.5, 1.0)]; [r.add((*q, zf - .05), (*q, zf + 1.0), .024, "galv") for q in (a, c)]
    for q in ((x1 + 1.45, ly0), (x1 + 1.45, ly1)): r.add((*q, 0), (*q, zf), .035, "galv")
    k.add(r.mesh(), 0, 0); k.add(soft([(-.05, -.18, -.05, .06, .18, .05, .01, "e_led")]), x1 + .10, -24.4, zf + 2.3); LAMPS.append(("point", x1 + .35, -24.4, zf + 2.2, 26))
def shell(b, X0, Y0, X1, Y1, z, H, ww, door, x0):
    b.flat((X0, Y1, z), (X1 - X0, 0, 0), (0, 0, H), "wall_o", [(a + x0 - X0, c + x0 - X0, d, e) for a, c, d, e in ww]); b.flat((X1, Y0, z), (X0 - X1, 0, 0), (0, 0, H), "wall_o", [(X1 - (c + x0), X1 - (a + x0), d, e) for a, c, d, e in (ww[0], ww[2])]); b.flat((X1, Y1, z), (0, Y0 - Y1, 0), (0, 0, H), "wall_o", [(Y1 - (OFF[1] + door[1]), Y1 - (OFF[1] + door[0]), 0, door[3])]); b.flat((X0, Y0, z), (0, Y1 - Y0, 0), (0, 0, H), "wall_o")
    y0, y1 = OFF[1] + door[0], OFF[1] + door[1]; b.flat((X1, y0, z), (.1, 0, 0), (0, 0, door[3]), "white") if False else b.flat((X1 + .1, y0, z), (-.1, 0, 0), (0, 0, door[3]), "white"); b.flat((X1, y1, z), (.1, 0, 0), (0, 0, door[3]), "white"); b.flat((X1, y0, z + door[3]), (0, y1 - y0, 0), (.1, 0, 0), "white"); b.flat((X1, y0, z + .001), (.1, 0, 0), (0, y1 - y0, 0), "floor_o")

def finer(o, most):
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    for _ in range(4):
        e = [q for q in bm.edges if q.calc_length() > most]
        if not e: break
        bmesh.ops.subdivide_edges(bm, edges=e, cuts=1, use_grid_fill=True); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bm.to_mesh(o.data); bm.free()
MOVED = {}
def build(only=None):
    ground(); frame(); third(); top(); scaffold(); crane(); load_(); digger()
    obs = {n: b.build() for n, b in B.items()}; pr = {n: p.build() for n, p in P.items() if p.items}
    for n, o in pr.items(): o.name = n + "_props"; finer(o, {"office": .4, "digger": .45, "l3": .8, "slew": 1.6, "scaffold": 2.2}.get(n, 2.5))
    # The part of the crane that turns, and what hangs from it, are put where they start, to be lit there. export() puts them back.
    turn = Matrix.Translation((*CR, 0)) @ Matrix.Rotation(START, 4, "Z"); hang = turn @ Matrix.Translation((REACH, 0, 29.0)); MOVED.update(slew_props=turn, load_props=hang); pr["slew"].matrix_world = turn; pr["load"].matrix_world = hang
    gl = []
    for n, q in GL.items():
        v = []; f = []
        for t in q:
            i = len(v)
            if t[0] == "floor": _, a, c, y0, y1, z0, z1 = t; v += [(a, y0, z0), (c, y0, z1), (c, y1, z1), (a, y1, z0)]
            else: p, r, z0, z1 = t; v += [(*p, z0), (*r, z0), (*r, z1), (*p, z1)]
            f.append((i, i + 1, i + 2, i + 3))
        g = bpy.data.meshes.new(n); g.from_pydata(v, [], f); g.materials.append(mat("glass")); o = bpy.data.objects.new(n, g); bpy.context.scene.collection.objects.link(o); gl.append(o)
        if n == "glass_cab": o.matrix_world = turn; MOVED[n] = turn
    for n, e in EMIT.items():
        if n in bpy.data.materials: bs = bpy.data.materials[n].node_tree.nodes["Principled BSDF"]; bs.inputs["Emission Color"].default_value = (*e, 1); bs.inputs["Emission Strength"].default_value = .25 if n in ("e_bulb", "e_flood", "e_red") else 1
    for n, a in (("meshp", .3), ("netb", .4)): bpy.data.materials[n].node_tree.nodes["Principled BSDF"].inputs["Alpha"].default_value = a
    return obs, pr, gl
WARM = (1, .80, .57); COOL = (.95, .97, 1.0); GAINK = 1.0
def light(trees=True):
    w = bpy.data.worlds.new("w"); bpy.context.scene.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes["Background"]; e = nt.nodes.new("ShaderNodeTexEnvironment"); e.image = bpy.data.images.load(f"{ART}/yard_sky.hdr"); nt.links.new(e.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = SKY
    def add(kind, c=WARM): l = bpy.data.lights.new("lamp", kind); o = bpy.data.objects.new("lamp", l); bpy.context.scene.collection.objects.link(o); l.color = c; return l, o
    l, o = add("SUN", (1, .955, .87)); l.energy = SUNK; l.angle = math.radians(.9); o.rotation_euler = Vector((-SUND[0], -SUND[1], -SUND[2])).to_track_quat("-Z", "Y").to_euler()
    for q in LAMPS:
        if q[0] == "spot" or (q[0] == "bulb" and not 10 < q[3] < 14): continue  # off in the daytime, but for the floor being worked on
        if q[0] in ("bulb", "point"): _, x, y, z, W = q; l, o = add("POINT", (1, .93, .82)); l.energy = W * (.75 if q[0] == "bulb" else LAMPK); l.shadow_soft_size = .07; o.location = (x, y, z)
        if q[0] == "spot": _, x, y, z, W, sp, aim, _c = q; l, o = add("SPOT", COOL); l.energy = W * LAMPK; l.spot_size = sp; l.spot_blend = .8; l.shadow_soft_size = .12; o.location = (x, y, z); o.rotation_euler = (Vector(aim) - Vector((x, y, z))).to_track_quat("-Z", "Y").to_euler()
        if q[0] in ("area", "area1"): _, x, y, z, L, W = q; l, o = add("AREA", (1, .95, .87)); l.shape = "RECTANGLE"; l.size = L; l.size_y = 1.5 if q[0] == "area" else .4; l.energy = W; o.location = (x, y, z)
SKY = .62; LAMPK = .35; SUND = (-.42, -.80, .85); SUNK = 6.4
SIZE = {"frame": 3072, "l3": 2048, "deck": 2048, "ground": 2048, "office": 1024, "cabins": 1024, "hoard": 1024, "mesh": 256, "net": 64}
SAMPLES = lambda n: {"frame": 32, "office": 72, "l3": 72}.get(n, 40); VSAMPLES = lambda n: 160; SOFTEN = 2; SKYFILE = "yard_sky"; SKYTOP = 2.6
PLACES = {}; PUBLISH = ["THIN", "CR", "MAST", "REACH", "START", "TARGET", "TOP"]
if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True); obs, pr, gl = build(); light()
    for n, o in [*obs.items(), *pr.items()]: print("PART", o.name, len(o.data.polygons), len(o.data.vertices))
    print("lamps", len(LAMPS))
    for o in gl: o.hide_render = True
    cycles(int(os.environ.get("S", 24)), int(os.environ.get("W", 960)), int(os.environ.get("H", 540))); sc = bpy.context.scene; sc.cycles.max_bounces = 4; c = bpy.data.cameras.new("c"); co = bpy.data.objects.new("c", c); sc.collection.objects.link(co); sc.camera = co; c.clip_end = 900
    turn = Matrix.Translation((*CR, 0)) @ Matrix.Rotation(START, 4, "Z"); T_ = lambda *p: tuple(turn @ Vector(p))
    V = {"hero": ((-34, -88, 27), (1, -5, 17), 32, 0), "crane": (T_(CABX[0] - .35, CABX[1], MAST + 1.12), T_(15, .2, 21), 18, 0), "deck": ((-12.6, -5.2, 21.9), (6, -1, 21.6), 20, 0), "scaffold": ((-16.05, 7.2, 21.75), (-16.9, -8, 20.6), 18, 0), "third": ((-1.4, -7.6, 11.85), (9, -1.6, 11.4), 18, 0), "digger": ((0, 0, 0), (0, 0, 0), 18, 0), "office": ((-10.6, -27.4, 4.75), (-5.2, -22, 4.3), 18, 0), "wide": ((-60, -40, 14), (0, -5, 14), 30, 0), "yard": ((30, -34, 9), (6, -14, 4), 28, 0), "desk": ((-3.4, -23.8, 4.75), (-11, -27, 3.9), 18, 0)}
    M = Matrix.Translation((DIG[0], DIG[1], 0)) @ Matrix.Rotation(DIG[2], 4, "Z"); V["digger"] = (tuple(M @ Vector((-.79, .02, 2.52))), tuple(M @ Vector((-.35, 6, 1.7))), 18, 0)
    for n in (sys.argv[1].split(",") if len(sys.argv) > 1 else V):
        p, t, f, ex = V[n]; co.location = p; co.rotation_euler = (Vector(t) - Vector(p)).to_track_quat("-Z", "Y").to_euler(); c.lens = f; c.sensor_width = 36; sc.view_settings.exposure = ex + .6; sc.render.filepath = f"/tmp/y_{n}.png"; bpy.ops.render.render(write_still=True)
