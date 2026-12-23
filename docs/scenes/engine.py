"""A straight-six that lifts apart and goes back together. Near-monochrome, with one cobalt blue part."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from studio import *
import bpy

a = args(); reset(); sun = studio(sun=.6, sky="#c9ced6", sky_strength=.28, softness=20, catcher=False)
bpy.context.scene.world.node_tree.nodes  # reflections come from the panels below

def panel(size, at, look, power, col="#ffffff"):
    l = bpy.data.lights.new("panel", "AREA"); l.shape = "RECTANGLE"; l.size, l.size_y = size; l.energy = power; l.color = srgb(col)[:3]
    o = bpy.data.objects.new("panel", l); o.location = at
    o.rotation_euler = (Vector(look) - Vector(at)).to_track_quat("-Z", "Y").to_euler(); bpy.context.collection.objects.link(o)
panel((9, 2.2), (0, -6, 9), (0, 0, 2), 900)
panel((2, 7), (9, -5, 5), (0, 0, 2), 420)
panel((9, 1.2), (-3, 8, 6), (0, 0, 2.5), 700, "#dfe8ff")
panel((1.2, 6), (-9, -4, 4), (0, 0, 2), 260)

iron = material("iron", "#3a3d41", .55, metal=.75, bump=.22, bump_scale=60, vary=.12)
alu = material("alu", "#b4b7ba", .38, metal=1, bump=.06, bump_scale=90, vary=.05)
steel = material("steel", "#d5d7d9", .16, metal=1)
dark = material("dark", "#1b1c1e", .5, metal=.3, bump=.08, bump_scale=50)
rubber = material("rubber", "#121213", .75)
blue = material("blue", "#1b4fd8", .28, metal=.15, coat=1, bump=.02, bump_scale=120)
exh = material("exh", "#5b5d60", .55, metal=.85, bump=.2, bump_scale=40, vary=.18)

N, S = 6, .66; X = [(i - 2.5) * S for i in range(N)]; L = N * S + .3
def bolt(at, g, r=.045, h=.05, rot=(0, 0, 0), m=steel):
    cyl("washer", r * 1.55, h * .3, at, m, g, .004, rot, verts=24)
    o = cyl("bolt", r, h * 1.6, at, m, g, .006, rot, verts=6); o.data.polygons.foreach_set("use_smooth", [False] * len(o.data.polygons)); return o
def pipe(pts, r, mat, g, caps=True):
    c = bpy.data.curves.new("pipe", "CURVE"); c.dimensions = "3D"; c.bevel_depth, c.bevel_resolution, c.resolution_u, c.use_fill_caps = r, 8, 16, caps
    s = c.splines.new("BEZIER"); s.bezier_points.add(len(pts) - 1)
    for b, p in zip(s.bezier_points, pts): b.co = p; b.handle_left_type = b.handle_right_type = "AUTO"
    o = bpy.data.objects.new("pipe", c); bpy.context.collection.objects.link(o); c.materials.append(mat); o.parent = g; return o
QX, QY = (0, math.pi / 2, 0), (math.pi / 2, 0, 0)

# block
block = group("block")
box("b", (L, 1.25, 1.35), (0, 0, 1.75), iron, block, .06)
box("skirt", (L, 1.5, .5), (0, 0, 1.0), iron, block, .07)
box("deck", (L + .06, 1.32, .1), (0, 0, 2.42), alu, block, .015)
for x in X:
    for s in (-1, 1):
        cyl("jug", .3, 1.0, (x, s * .47, 1.85), iron, block, .02)
        cyl("plug", .13, .05, (x + S / 2 if x < X[-1] else x, s * .645, 1.55), alu, block, .015, QY)
    cyl("bore", .25, .03, (x, 0, 2.47), dark, block, 0); cyl("ring", .28, .02, (x, 0, 2.468), steel, block, 0)
for i in range(N + 1):
    for s in (-1, 1): bolt((-L / 2 + .1 + i * (L - .2) / N, s * .72, 1.27), block, .04)
    box("rib", (.05, 1.44, .9), (-L / 2 + .1 + i * (L - .2) / N, 0, 1.7), iron, block, .015)
cyl("filter", .24, .75, (-.9, -.98, 1.25), dark, block, .05); cyl("fcap", .27, .1, (-.9, -.98, 1.66), alu, block, .02)
cyl("start", .2, 1.0, (1.5, -.95, 1.05), dark, block, .04, QX); cyl("start2", .13, .5, (1.5, -.95, 1.37), alu, block, .03, QX)
# head
head = group("head")
box("h", (L, 1.3, .62), (0, 0, 2.82), alu, head, .05); box("gask", (L + .04, 1.34, .035), (0, 0, 2.49), dark, head, .004)
for x in X:
    for s in (-1, 1): box("port", (.44, .16, .34), (x, s * .7, 2.8), alu, head, .05)
    cyl("spark", .055, .3, (x + .2, -.62, 3.06), rubber, head, .015, (math.radians(35), 0, 0)); cyl("sparkb", .08, .06, (x + .2, -.52, 2.98), steel, head, .01, (math.radians(35), 0, 0), verts=6)
for i in range(N + 1):
    for s in (-1, 1): bolt((-L / 2 + .12 + i * (L - .24) / N, s * .56, 3.15), head)
for s in (-1, 1): cyl("cam", .06, L - .3, (0, s * .22, 3.2), steel, head, .01, QX)
for x in X:
    for s in (-1, 1):
        for d in (-.12, .12): cyl("lobe", .13, .1, (x + d, s * .22 + .02, 3.21), steel, head, .012, QX)
# the blue cover
cover = group("cover")
def loft(name, prof, x0, x1, mat, g):
    n = len(prof); v = [(x, y, z) for x in (x0, x1) for y, z in prof]
    return mesh(name, v, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))], mat, g, .05)
hump = [(-.62, 0), (-.62, .12)] + [(.6 * math.cos(math.pi - k * math.pi / 14), .14 + .34 * math.sin(k * math.pi / 14) ** .6) for k in range(15)] + [(.62, .12), (.62, 0)]
c = loft("cover", hump, -L / 2 + .02, L / 2 - .02, blue, cover); c.location.z = 3.16
for p in c.data.polygons: p.use_smooth = True
box("lip", (L + .06, 1.36, .07), (0, 0, 3.18), blue, cover, .025)
for i in range(13):
    r = loft("rib", [(y * 1.02, z * 1.045 + .003) for y, z in hump[2:-2]], -.022, .022, blue, cover); r.location = (-L / 2 + .3 + i * (L - .6) / 12, 0, 3.16)
for i in range(N + 1):
    for s in (-1, 1): bolt((-L / 2 + .12 + i * (L - .24) / N, s * .635, 3.24), cover, .042)
for x in (-1.35, 0, 1.35): cyl("nut", .075, .1, (x, 0, 3.69), steel, cover, .025)
cyl("neck", .17, .14, (.72, 0, 3.7), alu, cover, .02); cyl("cap", .21, .1, (.72, 0, 3.81), steel, cover, .03); box("grip", (.34, .07, .07), (.72, 0, 3.88), steel, cover, .03)
# crank, rods and pistons
crank = group("crank"); ph = [0, 120, 240, 240, 120, 0]; TH = .2
cyl("main", .11, L + .5, (0, 0, .95), steel, crank, .01, QX)
pist = group("pist")
for x, d in zip(X, ph):
    t = math.radians(d); y, z = TH * math.sin(t), TH * math.cos(t)
    for e in (-.13, .13):
        w = cyl("web", .27, .08, (x + e, y * -.35, .95 - z * .35), steel, crank, .015, QX)
    cyl("pin", .1, .22, (x, y, .95 + z), steel, crank, .01, QX)
    top = 1.95 + z
    cyl("piston", .245, .34, (x, 0, top), alu, pist, .02)
    for k in range(3): cyl("groove", .247, .014, (x, 0, top + .12 - k * .05), dark, pist, 0)
    cyl("gud", .06, .4, (x, 0, top - .08), steel, pist, .01, QY)
    ln = math.hypot(y, top - .1 - .95 - z); an = math.atan2(-y, top - .1 - .95 - z)
    box("rod", (.09, .13, ln), (x, y / 2, (top - .1 + .95 + z) / 2), steel, pist, .02, (-an, 0, 0)); cyl("big", .16, .1, (x, y, .95 + z), steel, pist, .015, QX)
# sump
sump = group("sump")
box("rail", (L + .04, 1.5, .08), (0, 0, .71), alu, sump, .02); box("pan", (L - .1, 1.25, .34), (0, 0, .52), alu, sump, .09); box("deep", (1.6, 1.15, .4), (1.05, 0, .28), alu, sump, .1)
for i in range(16): box("fin", (.03, 1.32, .3), (-L / 2 + .25 + i * (L - .5) / 15, 0, .5), alu, sump, .008)
# front: timing cover, pulley, fan
front = group("front"); fx = L / 2
box("tc", (.16, 1.2, 2.35), (fx + .08, 0, 1.85), alu, front, .07)
for z in (.85, 1.5, 2.15, 2.85):
    for s in (-1, 1): bolt((fx + .17, s * .52, z), front, .04, rot=QX)
cyl("p1", .36, .17, (fx + .32, 0, .95), dark, front, .02, QX); cyl("p1b", .3, .02, (fx + .415, 0, .95), steel, front, .005, QX); bolt((fx + .44, 0, .95), front, .09, .07, QX)
cyl("p2", .27, .15, (fx + .32, 0, 2.15), dark, front, .02, QX); cyl("p3", .2, .15, (fx + .32, .85, 1.75), dark, front, .02, QX); cyl("dyn", .24, .8, (fx - .2, .85, 1.75), alu, front, .04, QX)
fan = group("fan", front); fan.location = (fx + .5, 0, 2.15)
cyl("hub", .13, .16, (0, 0, 0), steel, fan, .02, QX)
for k in range(6):
    t = k * math.pi / 3
    b = box("blade", (.02, .2, .62), (0, -.42 * math.sin(t), .42 * math.cos(t)), alu, fan, .008, (t, 0, 0)); b.rotation_euler.z = .0; b.rotation_mode = "XYZ"
    bpy.context.view_layer.update(); b.matrix_local = b.matrix_local @ __import__("mathutils").Matrix.Rotation(math.radians(28), 4, "Z")
belt = [(fx + .32, -.37, .95), (fx + .32, -.28, 2.15), (fx + .32, 0, 2.43), (fx + .32, .28, 2.2), (fx + .32, 1.05, 1.78), (fx + .32, .9, 1.55), (fx + .32, .3, .72), (fx + .32, -.1, .58), (fx + .32, -.37, .95)]
pipe(belt, .035, rubber, front)
# carburettors on the near side
carb = group("carb")
for x in X: pipe([(x, -.76, 2.8), (x * .96, -1.0, 2.84), (x * .8, -1.18, 2.84)], .125, alu, carb)
cyl("rail", .15, L - 1.1, (0, -1.2, 2.84), alu, carb, .06, QX)
for x in (-.95, .95):
    cyl("throat", .2, .5, (x, -1.52, 2.84), alu, carb, .03, QY); cyl("fl", .28, .05, (x, -1.34, 2.84), alu, carb, .01, QY); cyl("tr", .29, .16, (x, -1.82, 2.84), steel, carb, .05, QY, r2=.22); cyl("hole", .19, .02, (x, -1.905, 2.84), dark, carb, 0, QY)
    cyl("dash", .25, .32, (x, -1.52, 3.12), steel, carb, .05); cyl("dash2", .12, .3, (x, -1.52, 3.42), steel, carb, .04); cyl("knob", .07, .08, (x, -1.52, 3.6), dark, carb, .02, verts=12)
    cyl("bowl", .16, .36, (x + .38, -1.5, 2.72), alu, carb, .04); cyl("bcap", .17, .05, (x + .38, -1.5, 2.92), steel, carb, .01)
pipe([(-.57, -1.5, 2.98), (-.3, -1.62, 3.08), (.6, -1.62, 3.08), (1.33, -1.5, 2.98)], .025, steel, carb)
# exhaust on the far side
ex = group("ex")
for i, x in enumerate(X): pipe([(x, .76, 2.8), (x * .95, 1.1, 2.74), (x * .75 - .25, 1.3, 2.3), (-.9 if i < 3 else .3, 1.32, 1.6)], .115, exh, ex)
for x in (-.9, .3): pipe([(x, 1.32, 1.65), (x, 1.32, 1.0), (x - .4, 1.3, .55)], .17, exh, ex)
# leads
leads = group("leads", head)
cyl("dist", .17, .3, (-.2, -.92, 3.05), dark, leads, .04); cyl("dist2", .12, .5, (-.2, -.92, 2.72), alu, leads, .02)
for i, x in enumerate(X):
    t = i * math.pi / 3; pipe([(-.2 + .1 * math.cos(t), -.92 + .1 * math.sin(t), 3.2), (-.2 + (x + .4) * .35, -.98, 3.46), (x + .2, -.82, 3.38), (x + .2, -.72, 3.2)], .022, rubber, leads)
# flywheel
fly = group("fly"); cyl("fw", .62, .12, (-fx - .16, 0, .98), steel, fly, .02, QX); cyl("teeth", .66, .06, (-fx - .16, 0, .98), iron, fly, .004, QX, verts=96); cyl("clutch", .48, .1, (-fx - .27, 0, .98), iron, fly, .03, QX)

for n, at, g in [("claude", (-.6, -.1, 3.72), cover), ("scheduling", (.9, -.1, 3.3), head), ("jobs", (.9, -.66, 1.5), block), ("quotes", (-.95, -1.52, 3.5), carb), ("invoicing", (1.0, -.1, .95), crank),
                 ("fan", (fx + .4, 0, 2.15), front), ("sump", (0, 0, .5), sump), ("exhaust", (0, 1.3, 1.6), ex)]: anchor(n, at, g)
cam = camera(60, (-.1, 0))
parts = {cover: (0, 0, 2.15), head: (0, 0, 1.15), block: (0, 0, 0), pist: (0, 0, 0), crank: (0, 0, -1.15), sump: (0, 0, -2.0), carb: (0, -2.1, 1.0), ex: (0, 1.9, .5), front: (1.9, 0, 0), fly: (-1.6, 0, -1.0)}
when = {cover: 0, carb: .1, ex: .12, front: .18, head: .22, fly: .34, sump: .3, crank: .4, pist: .4, block: 0}
def pose(p):
    q = value([(0, 0), (.05, 0), (.46, 1), (.68, 1), (.94, 0), (1, 0)], p)
    for g, v in parts.items():
        d = when[g]; k = ease((q - d) / (1 - .42)) if q < 1 else 1
        g.location = tuple(x * k for x in v)
    pist.location.z = -1.15 * ease((q - .5) / .5)
    fan.rotation_euler.x = -p * 9
    o = value([(0, 0), (.02, 0), (.32, 1), (.74, 1), (.97, 0), (1, 0)], p)
    for g in parts: g.location.z += 1.2 + 1.4 * o
    orbit(cam, (0, 0, 3.3 + 1.45 * o), 19 + 9.5 * o, value([(0, -56), (.7, -40), (1, -50)], p), 23 - 6 * o)
render(a, pose)
