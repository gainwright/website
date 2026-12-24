"""Skerryvane: one home in a made-up tower on a sea loch, at dusk. The tower itself, the water, the hills and the town are made in the page
(lib/tower), so every floor has its own view. This is the home that slides into whichever floor was picked.
Metres. x east, y north, the finished floor is z = 0. The living room is south west, the terrace is all of the west end."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *; import kit
import garden as GA; from garden import soft, ball, tube, bush, merge; import numpy as np
from school import cycles
MATS.clear() if False else None
MATS.update({
  "floor": ("laminate_floor_02", 2.6, (1.28, 1.16, 1.0), .55, 0), "plaster": (None, 1, (.74, .67, .575), .85, 0), "ceiling": (None, 1, (.80, .745, .66), .9, 0), "stone_t": ("marble_01", 3.0, (1.15, 1.08, 1.0), .5, 0),
  "walnut": ("black_walnut_veneer_01", 1.5, (.52, .36, .245), .55, 0), "walnut_d": ("black_walnut_veneer_01", 1.5, (.30, .195, .13), .5, 0), "green_m": (None, 1, (.022, .060, .050), .16, 0), "frame": (None, 1, (.022, .023, .025), .4, .4),
  "deckstone": ("concrete_tiles_02", 2.4, (1.75, 1.66, 1.52), .8, 0), "coping": (None, 1, (.60, .56, .50), .6, 0), "poolt": ("concrete_tiles_02", .8, (.55, 2.3, 2.5), .4, 0), "soffit": ("black_walnut_veneer_01", 1.5, (.62, .44, .30), .6, 0),
  "oat": ("Fabric030", .5, (3.3, 2.95, 2.6), 1, 0), "moss": ("Fabric030", .5, (.42, .95, .60), 1, 0), "amber": ("Fabric030", .5, (3.0, 1.25, .33), 1, 0), "slateb": ("Fabric030", .5, (.42, .70, .98), 1, 0), "linen": ("Fabric030", .5, (4.0, 3.75, 3.4), 1, 0),
  "rugw": ("Carpet016", 1.3, (1.55, 1.38, 1.12), 1, 0), "rugd": ("Carpet016", 1.3, (.30, .46, .44), 1, 0), "brass": (None, 1, (.62, .41, .17), .28, .9), "iron": (None, 1, (.03, .03, .033), .4, .5), "sheer": (None, 1, (.86, .79, .70), 1, 0),
  "shade": (None, 1, (.9, .8, .64), .9, 0), "cream_c": (None, 1, (.80, .73, .62), .35, 0), "inky": (None, 1, (.02, .034, .042), .3, 0), "terra": (None, 1, (.46, .20, .095), .7, 0), "hob": (None, 1, (.008, .008, .009), .08, 0), "steel_b": (None, 1, (.60, .55, .48), .3, .9),
  "leaf": (None, 1, (.085, .15, .055), .7, 0), "leaf2": (None, 1, (.12, .18, .09), .75, 0), "soil": (None, 1, (.05, .036, .026), 1, 0), "slot": (None, 1, (.012, .012, .012), .8, 0),
  "e_cove": (None, 1, (1, .8, .55), 1, 0), "e_lamp": (None, 1, (1, .8, .55), 1, 0), "e_fire": (None, 1, (1, .5, .15), 1, 0), "e_down": (None, 1, (1, .85, .6), 1, 0), "e_pool": (None, 1, (.5, .95, 1), 1, 0), "glass": (None, 1, (.8, .9, .9), .03, 0),
  "stone_b": ("marble_01", 3.0, (1.12, 1.24, 1.42), .4, 0), "tile_g": ("tile_slim", .62, (.10, .235, .18), 1, 0), "bathf": ("concrete_tiles_02", 2.4, (1.75, 1.62, 1.44), .55, 0), "china": (None, 1, (.86, .835, .79), .1, 0), "bathw": (None, 1, (.34, .56, .56), .03, 0), "towel": ("Fabric030", .35, (3.9, 3.6, 3.2), 1, 0),
})
# What the lit things look like on the page. The light they give comes from lamps below, which bake with less grain.
EMIT = {"e_cove": (3.6, 2.55, 1.45), "e_lamp": (2.6, 1.75, .95), "e_fire": (4.2, 1.7, .42), "e_down": (5, 3.9, 2.6), "e_pool": (1.6, 3.2, 3.4)}
ALPHA = {"sheer": (2, .42), "bathw": (2, .5)}
H = 3.0; TRAY = .28; WX, EX, SY = -8.5, 15.6, -10.1; R = 5.0; HEAD = 2.88
def arc(cx, cy, r, a0, a1, n): return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
# The line of the glass, from the north west corner round to the north east one.
LINE = [(WX, 10.1), (WX, .1), (WX, SY + R)] + arc(WX + R, SY + R, R, 180, 270, 6)[1:] + arc(EX - R, SY + R, R, 270, 360, 6) + [(EX, 0)]
ROOM = [(WX, 0), (WX, SY + R)] + arc(WX + R, SY + R, R, 180, 270, 18)[1:] + arc(EX - R, SY + R, R, 270, 360, 18) + [(EX, 0)]
SLAB = arc(-11, -5.5, 6, 180, 270, 16) + arc(11, -5.5, 6, 270, 360, 16) + arc(11, 5.5, 6, 0, 90, 16) + arc(-11, 5.5, 6, 90, 180, 16)
# The bathroom, north of the lobby: its walls, the way in from the bedroom, its window and where the shower starts.
BX0, BX1, BY0, BY1 = -.35, 5.25, 3.85, 9.95; BDOOR = (7.45, 8.4); BWIN = (.95, 3.15); SHX, SHY = 3.45, 7.35
B = {}; P = {}; LAMPS = []; SOLID = []; PANES = []; MIRRORS = []
def bucket(n): return B.setdefault(n, Bucket(n))
def props(n): return P.setdefault(n, Props(n))
def solid(*q): SOLID.append(q)
def clip(poly, x0, y0, x1, y1):
    for ax, lim, s in ((0, x0, 1), (0, x1, -1), (1, y0, 1), (1, y1, -1)):
        out = []; ins = lambda p: (p[ax] - lim) * s >= -1e-9
        for a, b in zip(poly, poly[1:] + poly[:1]):
            if ins(a): out.append(a)
            if ins(a) != ins(b): t = (lim - a[ax]) / (b[ax] - a[ax]); out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
        poly = out
        if len(poly) < 3: return []
    q = [p for i, p in enumerate(poly) if math.dist(p, poly[i - 1]) > 1e-6]; return q if len(q) > 2 else []
def sheet(b, poly, z, m, up=True, holes=(), turn=False):
    """A flat floor or ceiling of any shape, with square holes x0, y0, x1, y1."""
    X = sorted({-99, 99, *[q for h in holes for q in (h[0], h[2])]}); Y = sorted({-99, 99, *[q for h in holes for q in (h[1], h[3])]})
    for x0, x1 in zip(X, X[1:]):
        for y0, y1 in zip(Y, Y[1:]):
            c = ((x0 + x1) / 2, (y0 + y1) / 2)
            if any(h[0] < c[0] < h[2] and h[1] < c[1] < h[3] for h in holes): continue
            p = clip(poly, x0, y0, x1, y1)
            if not p: continue
            area = sum(a[0] * c_[1] - c_[0] * a[1] for a, c_ in zip(p, p[1:] + p[:1]))
            if (area > 0) != up: p = p[::-1]
            b.face([(x, y, z) for x, y in p], m, turn=turn)
def tray(b, x0, y0, x1, y1, power=13):
    """A raised middle to the ceiling, with a line of light hidden round its edge."""
    s = .16; z = H + TRAY; X0, Y0, X1, Y1 = x0 - s, y0 - s, x1 + s, y1 + s
    b.box(x0, y0, H, x1, y1, H + .05, "ceiling", skip="tb")  # the lip, seen from below; its faces point out, so turn them in
    for o, u in (((x0, y0), (0, y1 - y0)), ((x0, y1), (x1 - x0, 0)), ((x1, y1), (0, y0 - y1)), ((x1, y0), (x0 - x1, 0))): b.flat((*o, H), (*u, 0), (0, 0, .05), "ceiling")
    for a, c, d, e in ((X0, Y0, x0, Y1), (x1, Y0, X1, Y1), (x0, Y0, x1, y0), (x0, y1, x1, Y1)): b.flat((a, c, H + .05), (d - a, 0, 0), (0, e - c, 0), "ceiling")
    for o, u in (((X0, Y0), (0, Y1 - Y0)), ((X0, Y1), (X1 - X0, 0)), ((X1, Y1), (0, Y0 - Y1)), ((X1, Y0), (X0 - X1, 0))):
        o_ = Vector((*o, 0)); u_ = Vector((*u, 0)); L = u_.length; b.flat((*o, H + .05), (*u, 0), (0, 0, .05), "ceiling"); b.flat((*o, H + .10), (*u, 0), (0, 0, .055), "e_cove"); b.flat((*o, H + .155), (*u, 0), (0, 0, z - H - .155), "ceiling")
        n = u_.normalized().cross(Vector((0, 0, 1))); m = o_ + u_ / 2 + n * -.06; LAMPS.append(("strip", m.x, m.y, H + .12, L, math.atan2(u_.y, u_.x), power * L))
    b.flat((X0, Y1, z), (X1 - X0, 0, 0), (0, Y0 - Y1, 0), "ceiling")
def down(b, x, y, e=26, spot=1.25, aim=None):
    b.cyl(x, y, H - .012, H - .001, .062, "frame", 20); b.face([(x + .043 * math.cos(-a), y + .043 * math.sin(-a), H - .0135) for a in [i * math.pi / 8 for i in range(16)]], "e_down"); LAMPS.append(("spot", x, y, H - .03, e, spot, aim))
def wall(b, x0, x1, y, z1, m, holes=(), north=False, z0=0):
    """A wall along x. It faces south unless told otherwise."""
    if north: b.flat((x1, y, z0), (x0 - x1, 0, 0), (0, 0, z1 - z0), m, [(x1 - h[1], x1 - h[0], h[2] - z0, h[3] - z0) for h in holes])
    else: b.flat((x0, y, z0), (x1 - x0, 0, 0), (0, 0, z1 - z0), m, [(h[0] - x0, h[1] - x0, h[2] - z0, h[3] - z0) for h in holes])
def art(b, x0, x1, z0, z1, y, uv):
    b.box(x0 - .03, y - .045, z0 - .03, x1 + .03, y, z1 + .03, "walnut_d", skip="n"); b.flat((x0, y - .046, z0), (x1 - x0, 0, 0), (0, 0, z1 - z0), "art", uv=uv)
def glazing(b, gl, pts, z0=0, z1=HEAD, sill=True, end=True):
    """Slim black frames along a line, and the glass between them. Leave out the end post where another line starts with one."""
    for i, (p, q) in enumerate(zip(pts, pts[1:])):
        p, q = Vector((*p, 0)), Vector((*q, 0)); L = (q - p).length; n = max(1, round(L / 2.35)); u = (q - p) / L; w = Vector((-u.y, u.x, 0))
        for k in range(n + (1 if end and i == len(pts) - 2 else 0)):
            c = p + u * (L * k / n); box_on(b, c, u, w, -.03, .03, -.07, .07, z0, z1, "frame")
        c = (p + q) / 2; box_on(b, c, u, w, -L / 2, L / 2, -.05, .05, z0, z0 + .05, "frame"); box_on(b, c, u, w, -L / 2, L / 2, -.07, .07, z1 - .06, H, "frame"); gl.append((p, q, z0 + .05, z1 - .06))
def box_on(b, c, u, w, a0, a1, d0, d1, z0, z1, m):
    P_ = lambda a, d, z: tuple(c + u * a + w * d + Vector((0, 0, z)))
    for q in ([(a0, d1, z0), (a1, d1, z0), (a1, d0, z0), (a0, d0, z0)], [(a0, d0, z1), (a1, d0, z1), (a1, d1, z1), (a0, d1, z1)], [(a0, d0, z0), (a1, d0, z0), (a1, d0, z1), (a0, d0, z1)], [(a1, d1, z0), (a0, d1, z0), (a0, d1, z1), (a1, d1, z1)], [(a0, d1, z0), (a0, d0, z0), (a0, d0, z1), (a0, d1, z1)], [(a1, d0, z0), (a1, d1, z0), (a1, d1, z1), (a1, d0, z1)]): b.face([P_(*t) for t in q], m)
def curtain(p, q, amp=.055, wave=.19, z0=.02, z1=2.96, m="sheer"):
    """Linen hanging in folds from p to q."""
    p, q = Vector((*p, 0)), Vector((*q, 0)); L = (q - p).length; u = (q - p) / L; w = Vector((-u.y, u.x, 0)); n = int(L / wave * 8); v = []; f = []
    for i in range(n + 1):
        t = i / n; a = t * L / wave * 2 * math.pi
        for k, z in enumerate((z0, (z0 + z1) / 2, z1)): v.append(tuple(p + u * (t * L + math.sin(2 * a) * .012) + w * math.sin(a) * amp * (1.12, 1, .8)[k] + Vector((0, 0, z))))
    for i in range(n):
        for k in (0, 1): j = i * 3 + k; f.append((j, j + 3, j + 4, j + 1))
    me = bpy.data.meshes.new("curtain"); me.from_pydata(v, [], f); me.uv_layers.new(name="UVMap"); me.materials.append(mat(m)); me.polygons.foreach_set("use_smooth", [True] * len(f)); return me
def turned(prof, m, n=40, sx=1, sy=1, cap=True):
    """Something turned on a lathe: radius and height pairs from the bottom up."""
    v = []; f = []
    for r, z in prof: v += [(math.cos(2 * math.pi * i / n) * r * sx, math.sin(2 * math.pi * i / n) * r * sy, z) for i in range(n)]
    for k in range(len(prof) - 1): f += [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for i in range(n)]
    sm = [True] * len(f)
    if cap: f += [tuple(range(n))[::-1], tuple(range((len(prof) - 1) * n, len(prof) * n))]; sm += [False, False]
    me = bpy.data.meshes.new("turned"); me.from_pydata(v, [], f); me.uv_layers.new(name="UVMap"); me.materials.append(mat(m)); me.polygons.foreach_set("use_smooth", sm); return me
def moved(me, x=0, y=0, z=0, r=0): me.transform(Matrix.Translation((x, y, z)) @ Matrix.Rotation(r, 4, "Z")); return me
def couch(w, m, d=1.02, cushions=3, pillows=()):
    """A long low sofa. It faces +y, its back is at y = 0."""
    a = .26; i = (w - 2 * a) / cushions; q = [(-w / 2 + .05, .06, .06, w / 2 - .05, d - .06, .14, .01, "walnut_d"), (-w / 2, 0, .13, w / 2, d, .31, .06, m), (-w / 2, 0, .24, w / 2, .24, .74, .09, m), (-w / 2, .06, .24, -w / 2 + a, d, .56, .09, m), (w / 2 - a, .06, .24, w / 2, d, .56, .09, m)]
    for j in range(cushions): x = -w / 2 + a + j * i; q += [(x + .005, .20, .29, x + i - .005, d + .02, .46, .055, m), (x + .02, .17, .43, x + i - .02, .42, .80, .10, m)]
    for x, c in pillows: q.append((x - .25, .36, .47, x + .25, .56, .92, 0, c, .9))
    return soft(q)
def tub(m):
    """A round-backed armchair, facing +y."""
    v = []; f = []; n = 30; T_ = .10; pr = [(.40, .16), (.42, .30), (.42, .58), (.415, .70)]
    out = [turned([(.36, .12), (.40, .15), (.41, .36), (.39, .41), (.30, .43)], m)]
    for side, rr in ((1, 0), (-1, -T_)):
        pass
    def ring(r, z, k): t = math.radians(-205 + 230 * k / n); return (math.cos(t) * r, math.sin(t) * r, z)
    prof = [(.42, .16), (.45, .40), (.455, .64), (.44, .70), (.40, .715), (.36, .69), (.345, .62), (.34, .38)]
    for k in range(n + 1):
        fall = 1 - .30 * abs(2 * k / n - 1) ** 3
        v += [ring(r, .16 + (z - .16) * fall, k) for r, z in prof]
    c = len(prof)
    for k in range(n):
        for j in range(c - 1): f.append((k * c + j, (k + 1) * c + j, (k + 1) * c + j + 1, k * c + j + 1))
    f += [tuple(range(c))[::-1], tuple(range(n * c, n * c + c))]
    me = bpy.data.meshes.new("tub"); me.from_pydata(v, [], f); l = me.uv_layers.new(name="UVMap")
    for p in me.polygons:
        for li in p.loop_indices: w = me.vertices[me.loops[li].vertex_index].co; l.data[li].uv = ((math.atan2(w.y, w.x) * .45) / .5, w.z / .5)
    me.materials.append(mat(m)); me.polygons.foreach_set("use_smooth", [True] * len(f)); out.append(me)
    out.append(turned([(.22, .0), (.23, .015), (.05, .04), (.05, .13)], "brass")); return merge(out)
def seat(m, stool=False):
    """A dining chair with a wrapped back, facing +y, or the bar stool that goes with it."""
    z = .66 if stool else .46; out = [soft([(-.23, -.22, z - .09, .23, .24, z, .04, m), (-.24, -.27, z - .02, .24, -.19, z + (.24 if stool else .36), .038, m)])]
    for sx in (-1, 1):
        out.append(soft([(min(sx * .20, sx * .26), -.25, z - .02, max(sx * .20, sx * .26), .04, z + (.12 if stool else .19), .028, m)]))
        for y in (-.19, .19): out.append(tube([(sx * .19, y, z - .08), (sx * .215, y * 1.12, 0)], .013, "walnut_d", 8))
        if stool: out.append(tube([(sx * .205, -.2, .22), (sx * .205, .2, .22)], .008, "brass", 6))
    if stool: out.append(tube([(-.205, .205, .22), (.205, .205, .22)], .008, "brass", 6))
    return merge(out)
def lamp(h=.62, body="cream_c"):
    k = h / .62; return merge([turned([(.07 * k, 0), (.11 * k, .05 * k), (.12 * k, .14 * k), (.07 * k, .25 * k), (.018, .30 * k), (.012, .36 * k)], body), turned([(.19 * k, .33 * k), (.17 * k, .60 * k)], "e_lamp", cap=False), turned([(.168 * k, .60 * k), (.02, .604 * k)], "shade", cap=False)])
def table_oval(w, d, h, m, base="walnut_d"):
    n = 72; pw = .62; o = [(math.copysign(abs(math.cos(t)) ** pw, math.cos(t)) * w / 2, math.copysign(abs(math.sin(t)) ** pw, math.sin(t)) * d / 2) for t in [2 * math.pi * i / n for i in range(n)]]; v = []; f = []
    for s, z in ((.955, h - .05), (.99, h - .035), (1, h - .015), (.992, h)): v += [(x * s, y * s, z) for x, y in o]
    for k in range(3): f += [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for i in range(n)]
    f += [tuple(range(n))[::-1], tuple(range(3 * n, 4 * n))]; me = bpy.data.meshes.new("top"); me.from_pydata(v, [], f); l = me.uv_layers.new(name="UVMap")
    for p in me.polygons:
        for li in p.loop_indices: c = me.vertices[me.loops[li].vertex_index].co; l.data[li].uv = (c.y / 1.5, c.x / 1.5)
    me.materials.append(mat(m)); return merge([me] + [moved(turned([(.20, 0), (.17, .10), (.15, h * .5), (.2, h - .05)], base, 28, 1, 1.7), x) for x in (-w * .26, w * .26)])
def tree(seed, h=2.2, m="leaf"):
    """An indoor olive: a leaning stem, thin branches and small leaves."""
    g = random.Random(seed); out = []; tips = []; top = Vector((.10, .05, h * .52)); out.append(tube([(0, 0, 0), (.05, -.02, h * .22), (.02, .04, h * .4), tuple(top)], .021, "walnut_d", 7))
    for i in range(9):
        a = i * 2.4 + g.uniform(-.3, .3); e = top + Vector((math.cos(a) * g.uniform(.22, .55), math.sin(a) * g.uniform(.22, .55), h * g.uniform(.12, .46))); s = Vector((.03, .02, h * g.uniform(.36, .52))); mid = (s + e) / 2 + Vector((0, 0, .06)); out.append(tube([tuple(s), tuple(mid), tuple(e)], .008, "walnut_d", 5)); tips += [mid, e, e.lerp(mid, .5), e.lerp(mid, .25)]
    v = []; f = []
    for i in range(1500):
        c = g.choice(tips); d = Vector((g.gauss(0, 1), g.gauss(0, 1), g.gauss(.2, .8))).normalized(); p = c + d * abs(g.gauss(0, .13)); q = (d + Vector((g.uniform(-.8, .8), g.uniform(-.8, .8), g.uniform(-.2, .6)))).normalized(); s = q.cross(Vector((g.uniform(-1, 1), g.uniform(-1, 1), g.uniform(-1, 1)))).normalized(); L = g.uniform(.045, .085); w = s * L * .18; j = len(v); v += [p, p + q * L * .5 + w, p + q * L, p + q * L * .5 - w]; f.append((j, j + 1, j + 2, j + 3))
    me = bpy.data.meshes.new("leaves"); me.from_pydata([tuple(q) for q in v], [], f); me.uv_layers.new(name="UVMap"); me.materials.append(mat(m)); out.append(me); return merge(out)
def pot(r, h, m): return merge([turned([(r * .72, 0), (r * .96, h * .45), (r, h * .86), (r * .97, h), (r * .86, h), (r * .84, h * .9)], m, cap=False), turned([(r * .72, .001), (r * .02, .001)], m, cap=False), turned([(r * .85, h * .9), (.01, h * .92)], "soil", cap=False)])
def books(seed, n=3):
    g = random.Random(seed); b = []; z = 0
    for i in range(n): w, d, h = g.uniform(.24, .32), g.uniform(.19, .24), g.uniform(.022, .038); a = g.uniform(-.03, .03); b.append((-w / 2 + a, -d / 2, z, w / 2 + a, d / 2, z + h, .003, g.choice(["inky", "linen", "terra", "moss", "cream_c"]))); z += h
    return soft(b)
def scope():
    """A brass telescope on a wooden tripod, for the view."""
    d = Vector((-.62, -.42, .16)).normalized(); c = Vector((0, 0, 1.36)); out = [tube([tuple(c - d * .42), tuple(c + d * .18)], .034, "brass", 16), tube([tuple(c + d * .18), tuple(c + d * .62)], .045, "inky", 16), tube([tuple(c + d * .60), tuple(c + d * .66)], .052, "brass", 16), tube([tuple(c - d * .5), tuple(c - d * .42)], .02, "inky", 12), tube([(0, 0, 1.18), (0, 0, 1.34)], .022, "brass", 10)]
    for i in range(3): a = i * 2.094 + .4; out.append(tube([(0, 0, 1.22), (math.cos(a) * .42, math.sin(a) * .42, 0)], .016, "walnut", 8))
    return merge(out)

def home():
    b = bucket("home"); gl = []
    # ---- shell of the big room
    sheet(b, ROOM, 0, "floor"); T1 = (-6.1, -7.9, 1.3, -1.9); T2 = (3.7, -8.0, 8.3, -2.4); big = lambda t: (t[0], t[1], t[2], t[3]); sheet(b, ROOM, H, "ceiling", False, [T1, T2]); tray(b, *T1); tray(b, *T2)
    glazing(b, gl, LINE[1:]); door = (-8.2, -6.5, 0, 2.6); hall = (3.0, 4.5, 0, 2.6)
    # north wall: plaster, then stone round the fire, then plaster, walnut, kitchen
    wall(b, WX, -5.6, 0, H, "plaster", [door]); fx0, fx1 = -3.9, .3; wall(b, -5.6, 2.2, -.22, H, "stone_t", [(fx0, fx1, .42, .92)]); b.flat((-5.6, 0, 0), (0, -.22, 0), (0, 0, H), "stone_t"); b.flat((2.2, -.22, 0), (0, .22, 0), (0, 0, H), "stone_t")
    wall(b, 2.2, 9.0, 0, H, "walnut", [hall]); wall(b, 9.0, EX, 0, H, "plaster")
    x = 2.3
    while x < 8.95:  # slats
        if not (hall[0] - .05 < x < hall[1] + .02): b.box(x, -.035, 0, x + .032, 0, H, "walnut", skip="ntb")
        else: b.box(x, -.035, hall[3] + .03, x + .032, 0, H, "walnut", skip="nt")
        x += .075
    # the fire: a long slot with a bed of flame
    b.box(fx0, -.22, .42, fx1, .30, .92, "slot", skip="s"); [b.flat(*q, "slot") for q in (((fx0, .28, .42), (fx1 - fx0, 0, 0), (0, 0, .5)), ((fx0, -.22, .421), (fx1 - fx0, 0, 0), (0, .5, 0)), ((fx0, .28, .919), (fx1 - fx0, 0, 0), (0, -.5, 0)), ((fx0 + .001, -.22, .42), (0, .5, 0), (0, 0, .5)), ((fx1 - .001, .28, .42), (0, -.5, 0), (0, 0, .5)))]
    b.box(-5.6, -.66, .28, 2.2, -.22, .36, "green_m", skip="n"); LAMPS.append(("fire", (fx0 + fx1) / 2, .04, .62, fx1 - fx0 - .2, 0, 90)); art(b, -2.62, -.98, 1.28, 2.62, -.22, (0, 0, .5, 1))
    b.box(3.0, 0, 0, 3.0, .25, 2.6, "walnut_d") if False else None
    for a, c in ((door[0], door[1]), (hall[0], hall[1])):  # linings of the two openings
        b.flat((a, 0, 0), (0, .25, 0), (0, 0, 2.6), "walnut_d"); b.flat((c, .25, 0), (0, -.25, 0), (0, 0, 2.6), "walnut_d"); b.flat((a, .25, 2.6), (c - a, 0, 0), (0, -.25, 0), "walnut_d"); b.flat((a, 0, 0), (c - a, 0, 0), (0, .25, 0), "floor")
    # lights in the ceiling
    for x in (-5.0, -3.7, .2, 1.5): down(b, x, -.85, 60, 1.0, (x, -.24, 1.1))
    for x in (5.2, 6.4, 7.6): down(b, x, -.8, 45, 1.0, (x, 0, 1.2))
    for x in (-7.3, -3.6, .2, 2.5, 5.0, 7.5, 9.3): down(b, x, -8.95 if x > -5 else -4.2, 22)
    for x in (9.7, 14.6): down(b, x, -7.0, 24); down(b, x, -3.2, 24)
    kitchen(b)
    # ---- bedroom and the little lobby
    q = bucket("suite"); y1 = 9.95; x1 = -.6; box = [(WX, .25), (x1, .25), (x1, y1), (WX, y1)]; sheet(q, box, 0, "floor", turn=True); T3 = (-6.9, 2.6, -2.2, 7.8); sheet(q, box, H, "ceiling", False, [T3]); tray(q, *T3, 24); glazing(q, gl, [(WX, y1), (WX, .1)], end=False)
    wall(q, WX, x1, .25, H, "plaster", [door], north=True); wall(q, WX, x1, y1, H, "plaster"); q.flat((x1, y1, 0), (0, .25 - y1, 0), (0, 0, H), "walnut", [(y1 - BDOOR[1], y1 - BDOOR[0], 0, 2.6)])
    d0, d1 = BDOOR; q.flat((BX0, d0, 0), (x1 - BX0, 0, 0), (0, 0, 2.6), "walnut_d"); q.flat((x1, d1, 0), (BX0 - x1, 0, 0), (0, 0, 2.6), "walnut_d"); q.flat((x1, d0, 2.6), (0, d1 - d0, 0), (BX0 - x1, 0, 0), "walnut_d"); q.flat((x1, d0, 0), (BX0 - x1, 0, 0), (0, d1 - d0, 0), "floor")
    y = 1.4
    while y < 9.0: q.box(x1 - .09, y + .012, .1, x1, y + .74, 1.5, "moss_p" if False else "walnut_d", skip="e") if y < 2.8 else None; y += .76
    for i in range(6): pass
    hx0, hx1, hy = 2.4, 5.4, 3.6; hb = [(hx0, .25), (hx1, .25), (hx1, hy), (hx0, hy)]; sheet(q, hb, 0, "floor", turn=True); sheet(q, hb, 2.75, "ceiling", False); wall(q, hx0, hx1, .25, 2.75, "walnut", [hall], north=True); wall(q, hx0, hx1, hy, 2.75, "plaster"); q.flat((hx0, .25, 0), (0, hy - .25, 0), (0, 0, 2.75), "walnut") if False else q.flat((hx0, .25, 0), (0, hy - .25, 0), (0, 0, 2.75), "walnut"); q.flat((hx1, hy, 0), (0, .25 - hy, 0), (0, 0, 2.75), "walnut"); art(q, 3.35, 4.15, .95, 2.35, hy, (.5, 0, .75, 1)); LAMPS.append(("spot", 3.75, 2.5, 2.7, 60, 1.2, (3.75, hy, 1.4)))
    q.box(hx1 - .05, 1.3, 0, hx1, 2.5, 2.4, "frame", skip="eb"); q.box(hx1 - .07, 1.36, .005, hx1 - .05, 2.44, 2.34, "walnut_d", skip="eb"); q.box(hx1 - .11, 1.50, .85, hx1 - .09, 1.53, 1.45, "brass"); [q.box(hx1 - .09, 1.505, z, hx1 - .07, 1.525, z + .02, "brass", skip="we") for z in (.92, 1.36)]  # the front door
    art(q, -5.2, -4.2, .95, 2.45, y1, (.75, 0, 1, 1)); LAMPS.append(("spot", -4.7, 8.8, H - .03, 50, 1.0, (-4.7, y1, 1.5)))
    for y in (1.6, 8.7): down(q, -1.5, y, 45, 1.2, (-.7, y, 1.0)); down(q, -7.6, y, 22)
    for y in (3.2, 5.2, 7.2): down(q, -1.45, y, 40, 1.1, (-.62, y, 1.3))
    furnish(); bathroom(); return gl
def kitchen(b):
    k = props("kitchen"); y = -.66; x0, x1 = 9.1, 15.3; n0, n1 = 10.7, 13.9
    b.box(x0, y, 0, n0, 0, 2.7, "walnut", skip="nb"); b.box(n1, y, 0, x1, 0, 2.7, "walnut", skip="nb"); b.box(n0, y, 0, n1, 0, .9, "walnut", skip="nbt"); b.box(n0, y, 1.62, n1, 0, 2.7, "walnut", skip="n"); b.box(x0, y + .02, 2.7, x1, 0, H, "ceiling", skip="nt"); b.box(n0, y - .02, .9, n1, 0, .94, "green_m", skip="n"); b.flat((n0, -.012, .94), (n1 - n0, 0, 0), (0, 0, .68), "stone_t"); b.flat((n0 + .05, -.10, 1.612), (n1 - n0 - .1, 0, 0), (0, -.04, 0), "e_cove"); LAMPS.append(("bar", (n0 + n1) / 2, -.2, 1.60, n1 - n0 - .1, 0, 34))
    for x in [x0 + i * (n0 - x0) / 2 for i in range(3)] + [n1 + i * (x1 - n1) / 2 for i in range(3)]: b.box(x - .003, y - .001, .1, x + .003, y + .01, 2.7, "slot", skip="n")
    for x in [n0 + i * (n1 - n0) / 4 for i in range(5)]: b.box(x - .003, y - .001, .1, x + .003, y + .01, .88, "slot", skip="n"); b.box(x - .003, y - .001, 1.64, x + .003, y + .01, 2.7, "slot", skip="n")
    b.box(n1 + .10, y - .004, 1.0, n1 + .62, y, 1.52, "hob", skip="n"); b.box(n1 + .14, y - .05, 1.54, n1 + .58, y - .03, 1.56, "steel_b")
    ix0, ix1, iy0, iy1 = 10.4, 14.0, -5.3, -4.1; b.box(ix0 + .05, iy0 + .34, 0, ix1 - .05, iy1 - .03, .87, "green_m", skip="b"); b.box(ix0, iy0, .87, ix1, iy1, .93, "stone_t"); b.box(ix0, iy0, 0, ix0 + .06, iy1, .87, "stone_t", skip="tb"); b.box(ix1 - .06, iy0, 0, ix1, iy1, .87, "stone_t", skip="tb"); b.box(12.9, -4.85, .931, 13.6, -4.35, .936, "hob", skip="b")
    k.add(merge([tube([(0, 0, 0), (0, 0, .30), (0, .03, .37), (0, .10, .40), (0, .17, .37), (0, .19, .31)], .012, "brass", 10)]), 11.5, -4.35, .93, math.pi); b.box(11.25, -4.72, .9305, 11.75, -4.42, .9315, "slot", skip="b")
    for i in range(4): k.add(seat("amber", True), 10.95 + i * .84, -5.52, 0, 0)
    k.add(load("wooden_bowl_01", decimate=.3), 12.25, -4.75, .93, .4, .8); 
    for i, (dx, dy) in enumerate(((-.05, 0), (.06, .04), (.0, -.07), (.07, -.05))): k.add(ball(.036, "amber" if i % 2 else "terra", seg=14), 12.25 + dx, -4.75 + dy, 1.0 + .012 * i)
    k.add(load("ceramic_vase_03", decimate=.5), 13.55, -.32, .94, .3, .8); k.add(load("wooden_bowl_01", decimate=.3), 11.1, -.33, .94, 1.4, .55); k.add(books(4, 2), 11.75, -.3, .94, .2)
    # a slim walnut raft over the island, with a line of light
    b.box(10.7, -4.95, 2.18, 13.7, -4.45, 2.25, "walnut_d"); b.flat((10.8, -4.66, 2.1785), (2.8, 0, 0), (0, -.08, 0), "e_cove"); LAMPS.append(("bar", 12.2, -4.7, 2.17, 2.8, 0, 70))
    for x in (11.0, 13.4): k.add(tube([(x, -4.7, 2.25), (x, -4.7, H)], .004, "iron", 5), 0, 0)
    solid(ix0, iy0 - .5, ix1, iy1); solid(x0, y, x1, 0)
def furnish():
    b = bucket("home"); k = props("living"); cx = -2.3
    b.box(cx - 2.7, -6.7, 0, cx + 2.9, -2.2, .016, "rugw", skip="b")
    k.add(couch(3.7, "oat", cushions=3, pillows=((-1.25, "amber"), (1.2, "moss"), (.75, "linen"))), cx, -7.35, 0); solid(cx - 1.95, -7.85, cx + 1.95, -6.3)
    k.add(couch(2.5, "oat", cushions=2, pillows=((.75, "slateb"),)), 1.55, -4.35, 0, math.pi / 2); solid(.45, -5.7, 1.65, -3.0)
    for y, r in ((-3.55, -1.35), (-5.05, -1.75)): k.add(tub("moss"), cx - 2.75, y, .016, r)
    solid(cx - 3.2, -5.5, cx - 2.3, -3.1)
    k.add(turned([(.50, 0), (.52, .03), (.52, .27), (.50, .30)], "green_m", 56, 1.25, .85), cx - .1, -4.55, .016); k.add(turned([(.30, 0), (.32, .02), (.32, .40), (.305, .42)], "walnut", 44), cx + .95, -4.0, .016); solid(cx - .8, -5.1, cx + 1.3, -3.6)
    k.add(books(2), cx - .35, -4.6, .317, .3); k.add(load("ceramic_vase_01", decimate=.4), cx + .25, -4.45, .317, 0, .55); k.add(load("wooden_bowl_01", decimate=.3), cx + .95, -4.0, .437, 1, .7)
    # console behind the sofa, two lamps on it
    k.add(soft([(cx - 1.6, -7.80, .0, cx - 1.5, -7.46, .70, .006, "walnut_d"), (cx + 1.5, -7.80, .0, cx + 1.6, -7.46, .70, .006, "walnut_d"), (cx - 1.6, -7.80, .70, cx + 1.6, -7.46, .75, .008, "walnut_d")]), 0, 0)
    for x in (cx - 1.2, cx + 1.2): k.add(lamp(.66), x, -7.63, .75); LAMPS.append(("bulb", x, -7.63, 1.26, 22))
    k.add(books(7, 4), cx + .35, -7.63, .75, .1); k.add(load("marble_bust_01", decimate=.35), cx - .35, -7.63, .75, math.pi, .62)
    # floor lamp by the chairs, the telescope, the olive tree
    fl = merge([turned([(.16, 0), (.16, .025), (.012, .04)], "iron", 28), tube([(0, 0, .03), (0, 0, 1.45), (.05, 0, 1.62), (.22, 0, 1.70)], .011, "brass", 8), moved(turned([(.15, -.10), (.11, .06), (.03, .08)], "brass", 28, cap=False), .30, 0, 1.68), moved(turned([(.14, 0), (.01, .012)], "e_lamp", 24, cap=False), .30, 0, 1.585)]); k.add(fl, cx - 3.35, -4.3, 0, 0); LAMPS.append(("spotw", cx - 3.05, -4.3, 1.57, 28))
    k.add(scope(), -6.7, -6.9, 0); solid(-7.1, -7.3, -6.3, -6.5)
    k.add(pot(.32, .52, "cream_c"), 2.2, -9.0, 0); k.add(tree(5), 2.2, -9.0, .46); solid(1.8, -9.4, 2.6, -8.6); k.add(pot(.22, .34, "terra"), 1.75, -.95, 0); k.add(load("calathea_orbifolia_01", only=["calathea_orbifolia_01_a*"], decimate=.6), 1.75, -.95, .30, 0, 1.5) if os.path.exists(f"{ASSETS}/models/calathea_orbifolia_01") else None
    # linen at both ends of each run of glass
    c = props("curtain")
    for p, q in (((WX + .28, .0 - .1), (WX + .28, -1.3)), ((3.1, SY + .28), (4.7, SY + .28)), ((-3.5, SY + .28), (-4.35, SY + .36)), ((8.7, SY + .28), (10.1, SY + .28)), ((EX - .28, -.8), (EX - .28, -1.9))): c.add(curtain(p, q), 0, 0)
    d = props("dining"); tx, ty = 6.0, -5.2; b.box(tx - 2.5, ty - 1.6, 0, tx + 2.5, ty + 1.6, .014, "rugd", skip="b"); d.add(table_oval(3.5, 1.22, .75, "walnut"), tx, ty, .014)
    for i in range(3): d.add(seat("moss"), tx - 1.05 + i * 1.05, ty - .82, .014, 0); d.add(seat("moss"), tx - 1.05 + i * 1.05, ty + .82, .014, math.pi)
    d.add(seat("moss"), tx - 2.02, ty, .014, -math.pi / 2); d.add(seat("moss"), tx + 2.02, ty, .014, math.pi / 2); solid(tx - 2.35, ty - 1.15, tx + 2.35, ty + 1.15)
    d.add(load("ceramic_vase_03", decimate=.5), tx + .3, ty, .764, .4, 1); d.add(load("ceramic_vase_01", decimate=.4), tx + .02, ty + .1, .764, 0, .8); d.add(load("wooden_bowl_01", decimate=.3), tx - .55, ty, .764, 2, .9)
    # two brass hoops of light over the table
    for r, x, z in ((.62, tx - .35, 1.86), (.42, tx + .62, 2.12)):
        n = 64; ring = lambda R_, z_: [(x + math.cos(2 * math.pi * i / n) * R_, ty + math.sin(2 * math.pi * i / n) * R_, z_) for i in range(n + 1)]; d.add(tube(ring(r, z), .016, "brass", 10), 0, 0); d.add(tube(ring(r, z - .021), .011, "e_cove", 8), 0, 0)
        for i in range(3): a = i * 2.094; d.add(tube([(x + math.cos(a) * r, ty + math.sin(a) * r, z), (x, ty, H + TRAY)], .0025, "iron", 4), 0, 0)
        LAMPS.append(("disc", x, ty, z - .04, r, 0, 60 * r))
    sb = load("modern_wooden_cabinet"); ys = [v.co for v in sb.vertices]; dy = min(v.y for v in ys); d.add(sb, 6.5, -.04 - max(v.y for v in ys), 0, 0, 1); solid(5.3, -.75, 7.7, 0); art(b, 5.75, 7.25, 1.25, 2.45, -.035, (0, .1, .5, .85)) if False else None
    top = max(v.z for v in ys); d.add(lamp(.5, "inky"), 5.75, -.33, top); LAMPS.append(("bulb", 5.75, -.33, top + .39, 16)); d.add(load("brass_vase_02", decimate=.3), 7.2, -.33, top, 0, 1); d.add(turned([(.40, 0), (.42, .012), (.42, .024), (.40, .03)], "brass", 48), 6.55, -.05, 1.78) if False else None
    mir = turned([(.46, 0), (.48, .01), (.48, .03), (.455, .036), (.45, .03), (.01, .03)], "brass", 56, cap=False); mir.transform(Matrix.Rotation(math.pi / 2, 4, "X")); d.add(mir, 6.55, -.036, 1.75)
    bedroom(); terrace()
def bedroom():
    b = bucket("suite"); k = props("bed"); y = 5.2; X = -.6
    b.box(-4.6, y - 2.1, 0, -1.4, y + 2.1, .016, "rugw", skip="b")
    q = [(X - .16, y - 2.0 + i * .5 + .008, .28, X - .01, y - 2.0 + (i + 1) * .5 - .008, 1.42, .05, "moss") for i in range(8)]; w, L = 1.95, 2.15; h0 = X - .18
    q += [(h0 - L, y - w / 2, .10, h0, y + w / 2, .32, .03, "walnut_d"), (h0 - L + .02, y - w / 2 + .02, .32, h0, y + w / 2 - .02, .56, .07, "linen"), (h0 - L - .03, y - w / 2 - .05, .36, h0 - .72, y + w / 2 + .05, .63, .08, "linen"), (h0 - L - .045, y - w / 2 - .065, .34, h0 - L + .62, y + w / 2 + .065, .65, .07, "amber")]
    for s in (-1, 1): q += [(h0 - .30, y + s * .48 - .36, .54, h0 - .04, y + s * .48 + .36, .98, 0, "linen", .9), (h0 - .48, y + s * .46 - .31, .55, h0 - .26, y + s * .46 + .31, .90, 0, "oat", .9)]
    q += [(h0 - .62, y - .28, .56, h0 - .44, y + .28, .84, 0, "moss", .9)]
    for s in (-1, 1): c = y + s * 1.42; q += [(X - .50, c - .28, .22, X - .17, c + .28, .52, .02, "walnut")]; k.add(lamp(.52), X - .34, c, .52); LAMPS.append(("bulb", X - .34, c, .93, 20))
    q += [(h0 - L - .55, y - .75, .36, h0 - L - .12, y + .75, .47, .045, "oat")]; [q.append((h0 - L - .50 + a, y + e, 0, h0 - L - .46 + a, y + e + .04, .37, .004, "walnut_d")) for a in (0, .30) for e in (-.68, .64)]
    k.add(soft(q), 0, 0); solid(-3.55, y - 1.05, X, y + 1.05); solid(-1.2, y - 1.8, X, y + 1.8)
    k.add(tub("amber"), -6.9, 8.55, 0, -2.4); k.add(turned([(.2, 0), (.21, .02), (.03, .03), (.03, .48), (.22, .49), (.22, .51)], "walnut_d", 32), -6.1, 9.0, 0); k.add(books(9, 2), -6.1, 9.0, .51); solid(-7.4, 8.0, -5.8, 9.95)
    k.add(pot(.27, .42, "cream_c"), -7.7, 1.0 + 8.5, 0) if False else None; k.add(tree(11, 1.9), -1.35, 9.3, .36); k.add(pot(.27, .42, "terra"), -1.35, 9.3, 0); solid(-1.8, 8.9, X, 9.95)
    c = props("curtain"); c.add(curtain((WX + .28, 9.85), (WX + .28, 8.4)), 0, 0); c.add(curtain((WX + .28, 3.0), (WX + .28, 1.9)), 0, 0)
def terrace():
    b = bucket("terrace"); k = props("terrace"); poly = clip(SLAB, -17, -11.5, WX - .05, 11.5); px0, px1, py0, py1 = -15.9, -13.1, -6.4, 5.4; W = .42; e = .30
    sheet(b, poly, -.01, "deckstone", True, [(px0 - e, py0 - e, px1 + e, py1 + e)])
    for x0, y0, x1, y1 in ((px0 - e, py0 - e, px0, py1 + e), (px1, py0 - e, px1 + e, py1 + e), (px0, py0 - e, px1, py0), (px0, py1, px1, py1 + e)): b.flat((x0, y0, W + .03), (x1 - x0, 0, 0), (0, y1 - y0, 0), "coping")
    b.box(px0 - e, py0 - e, -.01, px1 + e, py1 + e, W + .03, "coping", skip="tb"); D = -.75
    b.flat((px0, py0, D), (px1 - px0, 0, 0), (0, py1 - py0, 0), "poolt")
    for o, u in (((px0, py0), (0, py1 - py0)), ((px0, py1), (px1 - px0, 0)), ((px1, py1), (0, py0 - py1)), ((px1, py0), (px0 - px1, 0))): b.flat((*o, D), (*u, 0), (0, 0, W + .03 - D), "poolt")
    for y in (-4.4, -1.6, 1.2, 4.0): LAMPS.append(("pool", px1 - .15, y, -.15, 55)); b.face([(px1 - .002, y + .10 * math.cos(a), -.15 + .10 * math.sin(a)) for a in [-i * math.pi / 8 for i in range(16)]][::-1], "e_pool")
    # the rest of the slab's edge, and the strip outside the glass on the south
    south = clip(SLAB, WX - .05, -11.5, 17, 11.5); inner = clip(ROOM, -99, -99, 99, 99); s = [p for p in ROOM if p[1] < -.01]
    out = [(WX - .05, -11.5)] + [p for p in arc(11, -5.5, 6, 270, 360, 16)] + [(17, 0)]; ring = s + [(EX, 0)]
    N = 60
    def along(pts, t):
        d = [math.dist(a, c) for a, c in zip(pts, pts[1:])]; L = sum(d) * t
        for (a, c), q in zip(zip(pts, pts[1:]), d):
            if L <= q or c is pts[-1]: return (a[0] + (c[0] - a[0]) * L / q, a[1] + (c[1] - a[1]) * L / q)
            L -= q
    I = [along(s + [(EX, 0)], i / N) for i in range(N + 1)]; O_ = [along(out, i / N) for i in range(N + 1)]
    for i in range(N): b.face([(*I[i], -.012), (*O_[i], -.012), (*O_[i + 1], -.012), (*I[i + 1], -.012)], "deckstone")
    # somewhere to sit: a low sofa and a fire bowl at the south end, loungers along the pool
    k.add(couch(2.6, "linen", cushions=2, pillows=((.8, "slateb"),)), -11.2, -10.35, 0, 0); solid(-12.6, -10.4, -9.8, -9.2); k.add(merge([turned([(.36, 0), (.46, .16), (.50, .34), (.46, .36), (.40, .30)], "inky", 48, cap=False), turned([(.40, .30), (.01, .31)], "e_fire", 32, cap=False)]), -11.2, -8.1, 0); LAMPS.append(("bulb", -11.2, -8.1, .55, 26)); solid(-11.8, -8.7, -10.6, -7.5)
    for y in (-3.3, -1.7): k.add(tub("linen"), -11.2, y + 3.9, 0, 1.2) if False else k.add(soft([(-1.0, -.36, .22, .35, .36, .34, .05, "linen"), (-1.02, -.38, .14, 1.0, .38, .22, .01, "walnut"), (-.95, -.33, 0, -.85, .33, .15, .006, "walnut_d"), (.85, -.33, 0, .95, .33, .15, .006, "walnut_d")]), -10.7, y, 0, 0); m_ = soft([(-.42, -.36, -.06, .42, .36, .06, .05, "linen")]); m_.transform(Matrix.Translation((-9.98 , y, .52)) @ Matrix.Rotation(-.72, 4, "Y")); k.add(m_, 0, 0); solid(-11.8, y - .45, -9.6, y + .45)
    for x, y, r in ((-9.4, 9.2, .4), (-10.5, 9.9, .33), (-14.6, 8.2, .4), (-13.6, 9.2, .33), (-9.35, -6.6, .33)): k.add(pot(r, r * 1.5, "inky" if r < .35 else "cream_c"), x, y, 0); k.add(bush(int(x * 7) % 9, r * 1.1, r * 2.0, 700, .075, "leaf" if r < .35 else "leaf2"), x, y, r * 1.25); solid(x - r, y - r, x + r, y + r)
    solid(px0 - e, py0 - e, px1 + e, py1 + e)
    for y in (-7.4, -2.6, 2.2, 7.0): LAMPS.append(("bulb", -9.0, y, .25, 5))

def loft(rings, m, n=64, p=.82):
    """Rounded shapes stacked up and joined, from the bottom: half width, half depth, height and how far back."""
    v = []; f = []; sg = lambda q: math.copysign(abs(q) ** p, q)
    for hx, hy, z, *o in rings: v += [(sg(math.cos(2 * math.pi * i / n)) * hx, sg(math.sin(2 * math.pi * i / n)) * hy + (o[0] if o else 0), z) for i in range(n)]
    for k in range(len(rings) - 1): f += [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for i in range(n)]
    f += [tuple(range(n))[::-1], tuple(range((len(rings) - 1) * n, len(rings) * n))]
    me = bpy.data.meshes.new("loft"); me.from_pydata(v, [], f); me.uv_layers.new(name="UVMap"); me.materials.append(mat(m)); me.polygons.foreach_set("use_smooth", [True] * len(f)); return me
def faced(me, axis, a): me.transform(Matrix.Rotation(a, 4, axis)); return me
def towels(n, w=.40, d=.28, m="towel"): return soft([(-w / 2 + .006 * (i % 2), -d / 2, i * .062, w / 2 - .004 * (i % 3), d / 2, i * .062 + .06, .026, m if i % 3 != 1 else "moss") for i in range(n)])
def arch(y, z0, z1, r, x, n=20): return [(x, y - r, z0)] + [(x, y - math.cos(math.pi * i / n) * r, z1 - r + math.sin(math.pi * i / n) * r) for i in range(n + 1)] + [(x, y + r, z0)]
def bathroom():
    """Off the bedroom: a bath under the window, a walk-in rain shower, two basins and a toilet behind a low marble wall."""
    b = bucket("bath"); k = props("bath"); x0, x1, y0, y1 = BX0, BX1, BY0, BY1; box = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]; T = (.75, 4.95, 3.75, 7.75)
    sheet(b, box, 0, "bathf"); sheet(b, box, H, "ceiling", False, [T]); tray(b, *T, 17)
    # ---- walls: plaster, marble behind the basins, slim green tiles in the shower
    b.flat((x0, y0, 0), (0, y1 - y0, 0), (0, 0, H), "plaster", [(BDOOR[0] - y0, BDOOR[1] - y0, 0, 2.6)]); wall(b, x0, x1, y0, H, "plaster", north=True)
    b.flat((x1, y1, 0), (0, SHY - y1, 0), (0, 0, H), "tile_g"); b.flat((x1, SHY, 0), (0, y0 - SHY, 0), (0, 0, H), "stone_b")
    n0, n1, nz0, nz1 = 3.85, 4.85, 1.12, 1.46; wall(b, x0, SHX, y1, H, "stone_b", [(*BWIN, 0, HEAD)]); wall(b, SHX, x1, y1, H, "tile_g", [(n0, n1, nz0, nz1)])
    yb = y1 + .12; b.flat((n0, yb, nz0), (n1 - n0, 0, 0), (0, 0, nz1 - nz0), "stone_b"); b.flat((n0, y1, nz0), (n1 - n0, 0, 0), (0, .12, 0), "stone_b"); b.flat((n0, y1, nz1), (0, .12, 0), (n1 - n0, 0, 0), "stone_b"); b.flat((n0, y1, nz0), (0, .12, 0), (0, 0, nz1 - nz0), "stone_b"); b.flat((n1, yb, nz0), (0, -.12, 0), (0, 0, nz1 - nz0), "stone_b")
    b.flat((n0 + .02, y1 + .10, nz1 - .004), (0, .012, 0), (n1 - n0 - .04, 0, 0), "e_cove"); LAMPS.append(("bar", (n0 + n1) / 2, y1 + .07, nz1 - .01, n1 - n0 - .06, 0, 5))
    # ---- the window, flush with the outside
    a, c = BWIN; b.flat((a, y1, 0), (0, .16, 0), (0, 0, HEAD), "stone_b"); b.flat((c, y1 + .16, 0), (0, -.16, 0), (0, 0, HEAD), "stone_b"); b.flat((a, y1, 0), (c - a, 0, 0), (0, .16, 0), "stone_b"); b.flat((a, y1, HEAD), (0, .16, 0), (c - a, 0, 0), "stone_b"); glazing(b, PANES, [(c, y1 + .085), (a, y1 + .085)])
    for p, q in (((a - .10, y1 - .10), (a + .30, y1 - .10)), ((c - .30, y1 - .10), (c + .10, y1 - .10))): k.add(curtain(p, q, .04, .13), 0, 0)
    # ---- the bath
    tx, ty = (a + c) / 2, 8.92
    k.add(loft([(.64, .27, 0), (.69, .30, .02), (.77, .345, .26), (.845, .385, .48), (.875, .405, .555), (.878, .407, .575), (.868, .398, .588), (.850, .381, .586), (.836, .366, .568), (.805, .345, .46), (.735, .305, .26), (.62, .23, .165), (.30, .10, .15)], "china", 72), tx, ty); k.add(loft([(.798, .340, .438), (.797, .339, .44)], "bathw", 72), tx, ty)
    k.add(soft([(-.11, -.45, .592, .11, .45, .614, .006, "walnut")]), tx - .28, ty); k.add(books(5, 1), tx - .28, ty + .18, .614, 1.5, .8); [k.add(q, tx - .28, ty - .20, .614) for q in (turned([(.034, 0), (.036, .07), (.032, .07), (.03, .05)], "cream_c", 24), turned([(.030, .05), (.004, .052)], "e_lamp", 20, cap=False))]
    fy = ty + .56; k.add(merge([turned([(.07, 0), (.07, .012), (.016, .02)], "brass", 28), tube([(0, 0, 0), (0, 0, .98), (0, -.02, 1.05), (0, -.07, 1.08), (0, -.24, 1.08), (0, -.27, 1.06), (0, -.28, 1.0)], .015, "brass", 14), tube([(-.09, 0, .86), (.09, 0, .86)], .016, "brass", 12), tube([(.09, 0, .86), (.09, -.03, .93), (.09, -.07, 1.02)], .011, "brass", 10), tube([(-.09, 0, .86), (-.12, 0, .90)], .009, "brass", 8)]), tx + .35, fy); solid(tx - .9, ty - .42, tx + .9, y1)
    k.add(merge([turned([(.17, .40), (.175, .41), (.175, .435), (.17, .44)], "walnut", 40), *[tube([(math.cos(t) * .10, math.sin(t) * .10, .41), (math.cos(t) * .16, math.sin(t) * .16, 0)], .012, "brass", 8) for t in (.4, 2.5, 4.6)]]), tx + .15, ty - .78); k.add(towels(3, .26, .22), tx + .15, ty - .78, .44, .3); solid(tx - .05, ty - .98, tx + .35, ty - .55)
    # ---- the rain shower: open at one end, so nothing to step over and no door
    g = .012
    for (p, q) in (((SHX, SHY), (x1, SHY)), ((SHX, y1), (SHX, 8.45))): PANES.append((Vector((*p, 0)), Vector((*q, 0)), .02, 2.3))
    b.box(SHX - g, SHY - g, 0, x1, SHY + g, .02, "brass", skip="be"); b.box(SHX - g, SHY - g, 2.3, x1, SHY + g, 2.325, "brass", skip="e"); b.box(SHX - g, SHY - g, .02, SHX + g, SHY + g, 2.3, "brass", skip="tb"); b.box(SHX - g, 8.45, 0, SHX + g, y1, .02, "brass", skip="bn"); b.box(SHX - g, SHY + g, 2.3, SHX + g, y1, 2.325, "brass", skip="ns"); b.box(SHX - g, 8.45, .02, SHX + g, 8.45 + 2 * g, 2.3, "brass", skip="tb")
    hx, hy, hz = RAIN; k.add(merge([tube([(0, 0, 0), (0, 0, H - hz)], .013, "brass", 12), turned([(.04, H - hz - .012), (.04, H - hz - .001)], "brass", 24), turned([(.195, -.012), (.20, -.008), (.20, .004), (.19, .012), (.03, .02)], "brass", 56), turned([(.01, -.0125), (.185, -.0125)], "slot", 48, cap=False)]), hx, hy, hz)
    b.box(SHX + .25, y1 - .16, .0005, x1 - .25, y1 - .10, .002, "slot", skip="b")
    for z in (1.02, 1.22): k.add(faced(turned([(.05, 0), (.052, .01), (.028, .014), (.026, .05), (.022, .055)], "brass", 28), "Y", -math.pi / 2), x1, hy, z)
    k.add(merge([tube([(-.05, 0, .95), (-.05, 0, 1.75)], .009, "brass", 10), tube([(0, 0, .98), (-.05, 0, .98)], .008, "brass", 8), tube([(0, 0, 1.72), (-.05, 0, 1.72)], .008, "brass", 8), tube([(-.06, 0, 1.44), (-.10, 0, 1.60), (-.13, 0, 1.68)], .012, "brass", 10), faced(turned([(.045, 0), (.05, .012), (.02, .03)], "brass", 24), "Y", .55), ][:4]), x1, 9.35); k.add(faced(turned([(.05, 0), (.052, .012), (.02, .03)], "brass", 28), "Y", .95), x1 - .15, 9.35, 1.68)
    for x, h, m in ((4.05, .17, "inky"), (4.17, .14, "terra"), (4.62, .15, "cream_c")): k.add(merge([turned([(.03, 0), (.032, .004), (.032, h * .72), (.012, h * .8), (.012, h)], m, 20)]), x, y1 + .055, nz0 + .001)
    solid(SHX - .03, SHY - .03, x1, SHY + .03); solid(SHX - .03, 8.45, SHX + .03, y1)
    # ---- his and hers: two basins, two taps, two mirrors
    vx, v0, v1 = 4.69, 4.42, 7.12; b.box(vx + .03, v0 + .02, .36, x1, v1 - .02, .80, "walnut_d", skip="e"); b.box(vx - .01, v0, .80, x1, v1, .84, "stone_b", skip="e"); y = v0 + .03
    while y < v1 - .04: b.box(vx + .008, y, .365, vx + .03, y + .024, .795, "walnut", skip="e"); y += .038
    b.box(vx + .004, (v0 + v1) / 2 - .003, .36, vx + .031, (v0 + v1) / 2 + .003, .80, "slot", skip="e"); LAMPS.append(("bar", (vx + x1) / 2 + .05, (v0 + v1) / 2, .355, .3, 0, 7))
    b.box(x1 - .30, v0 + .1, .3585, x1 - .27, v1 - .1, .36, "e_cove", skip="t")
    for s in (0, 1):
        y = (5.06, 6.48)[s]; bx = 4.95; k.add(turned([(.10, 0), (.17, .015), (.205, .07), (.212, .125), (.208, .132), (.198, .128), (.188, .08), (.14, .03), (.02, .022)], "china", 56, .92, 1.15), bx, y, .841); k.add(turned([(.022, .0225), (.022, .026), (.004, .027)], "brass", 20, cap=False), bx, y, .841)
        k.add(tube([(0, 0, 0), (-.20, 0, 0), (-.235, 0, -.012), (-.245, 0, -.05)], .013, "brass", 14), x1, y, 1.11); k.add(faced(turned([(.03, 0), (.03, .008), (.012, .012)], "brass", 24), "Y", -math.pi / 2), x1, y, 1.11)
        for e in (-.13, .13): k.add(faced(turned([(.026, 0), (.026, .008), (.011, .012), (.011, .035), (.022, .037), (.022, .055)], "brass", 24), "Y", -math.pi / 2), x1, y + e, 1.11)
        MIRRORS.append(arch(y, 1.26, 2.34, .37, x1 - .04)); k.add(tube(arch(y, 1.26, 2.34, .376, x1 - .036) + [(x1 - .036, y - .376, 1.26)], .011, "brass", 10), 0, 0); k.add(tube(arch(y, 1.27, 2.33, .355, x1 - .012), .010, "e_cove", 6), 0, 0)
    for y in (v0 + .04, 5.77, v1 - .06): k.add(faced(turned([(.045, 0), (.045, .012), (.012, .016), (.012, .10)], "brass", 24), "Y", -math.pi / 2), x1, y, 1.72); k.add(ball(.062, "e_lamp", seg=28), x1 - .13, y, 1.79); k.add(turned([(.03, 0), (.045, .012), (.012, .02)], "brass", 20), x1 - .115, y, 1.715) if False else None; LAMPS.append(("bulb", x1 - .15, y, 1.79, 11))
    k.add(soft([(-.09, -.17, 0, .09, .17, .014, .005, "walnut_d")]), 5.02, 5.77, .841)
    for i, (h, m) in enumerate(((.15, "inky"), (.12, "cream_c"))): k.add(merge([turned([(.03, 0), (.032, .004), (.032, h * .7), (.012, h * .8), (.012, h)], m, 24), tube([(0, 0, h), (0, 0, h + .03), (-.045, 0, h + .032)], .005, "brass", 8)]), 5.03, 5.70 + i * .10, .855)
    k.add(load("ceramic_vase_01", decimate=.4), 5.08, 6.98, .841, 0, .55); k.add(towels(3, .22, .30), 4.98, 4.60, .841); solid(vx, v0, x1, v1); b.box(3.72, 4.95, 0, 4.42, 6.60, .014, "towel", skip="b")
    # ---- the toilet, hung off a marble ledge, with a low wall for a bit of privacy
    cx = .16; w0 = y1 - .20; b.box(x0, w0, 0, .67, y1, 1.16, "stone_b", skip="bnwe"); b.box(.67, 9.02, 0, .77, y1, 1.16, "stone_b", skip="bn"); b.box(cx - .12, w0 - .012, .92, cx + .12, w0, 1.07, "brass", skip="n"); b.box(cx - .002, w0 - .0135, .93, cx + .002, w0 - .012, 1.06, "slot", skip="n")
    k.add(loft([(.10, .16, .09, .06), (.125, .20, .12, .05), (.165, .245, .25, .02), (.182, .27, .36), (.185, .275, .395), (.180, .27, .40)], "china", 56, .78), cx, w0 - .285); k.add(loft([(.180, .270, .402), (.187, .277, .406), (.187, .277, .418), (.182, .272, .422)], "china", 56, .78), cx, w0 - .285); k.add(loft([(.178, .268, .425), (.186, .276, .428), (.186, .276, .441), (.176, .266, .449), (.05, .08, .452)], "china", 56, .78), cx, w0 - .285)
    k.add(soft([(-.13, -.10, .16, .13, .005, .39, .03, "china")]), cx, w0); k.add(faced(merge([turned([(.05, -.05), (.05, .05)], "towel", 28), tube([(0, 0, -.07), (0, 0, .07)], .010, "brass", 10)]), "X", math.pi / 2), .61, 9.42, .72); k.add(tube([(.06, .065, 0), (0, .065, 0)], .008, "brass", 8), .61, 9.42, .72)
    k.add(pot(.085, .13, "terra"), -.12, y1 - .10, 1.161); k.add(bush(5, .10, .20, 260, .05, "leaf"), -.12, y1 - .10, 1.27); k.add(ball(.05, "e_lamp", seg=24), .50, y1 - .10, 1.215); k.add(turned([(.035, 0), (.035, .012), (.01, .015)], "brass", 24), .50, y1 - .10, 1.161); LAMPS.append(("bulb", .50, y1 - .12, 1.23, 4)); solid(x0, 9.02, .77, y1)
    # ---- warm rails with towels, a bench and a plant along the south wall
    lx = 3.55; k.add(merge([*[tube([(s * .26, 0, 0), (s * .26, 0, 1.75)], .012, "brass", 10) for s in (-1, 1)], *[tube([(x * .065, 0, z) for x in range(-4, 5)], .009, "brass", 8) for z in (.25, .60, .95, 1.30, 1.65)], *[tube([(s * .26, 0, z), (s * .26, -.07, z)], .008, "brass", 8) for s in (-1, 1) for z in (.2, 1.6)], soft([(-.21, -.022, .80, .21, .026, 1.32, .02, "towel"), (-.21, -.024, .28, .05, .028, .62, .02, "moss")])]), lx, y0 + .07); solid(lx - .3, y0, lx + .3, y0 + .15)
    k.add(soft([(-.60, -.17, .38, .60, .17, .43, .012, "walnut"), (-.55, -.14, 0, -.50, .14, .38, .006, "walnut_d"), (.50, -.14, 0, .55, .14, .38, .006, "walnut_d")]), 1.75, y0 + .22); k.add(towels(4), 1.42, y0 + .22, .43); k.add(load("wooden_bowl_01", decimate=.3), 2.05, y0 + .22, .43, .5, .8); solid(1.15, y0, 2.35, y0 + .4)
    b.box(1.37, y0, 1.12, 2.13, y0 + .045, 2.23, "walnut_d", skip="s"); b.flat((2.10, y0 + .046, 1.15), (-.70, 0, 0), (0, 0, 1.05), "art", uv=(.75, 0, 1, 1)); LAMPS.append(("spot", 1.75, y0 + .95, H - .03, 34, 1.0, (1.75, y0, 1.6)))
    k.add(pot(.20, .34, "cream_c"), 2.80, y0 + .32, 0); k.add(bush(3, .26, .62, 700, .085, "leaf"), 2.80, y0 + .32, .34); solid(2.55, y0, 3.05, y0 + .55)
    for x, y, e, sp in ((tx - .45, 8.75, 26, 1.1), (tx + .45, 8.75, 26, 1.1), (hx - .45, 8.9, 30, 1.2), (hx + .45, 8.9, 30, 1.2), (cx, 9.25, 20, 1.1), (4.35, 5.06, 24, 1.1), (4.35, 6.48, 24, 1.1), (.2, 6.2, 20, 1.2), (.2, 7.95, 18, 1.2), (3.4, 4.45, 18, 1.2)): down(b, x, y, e, sp)
RAIN = (4.38, 8.72, 2.32)

def finer(o, most=.34):
    """Light is kept at the corners of furniture, so a long plain side needs a few more of them."""
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    for _ in range(4):
        e = [q for q in bm.edges if q.calc_length() > most]
        if not e: break
        bmesh.ops.subdivide_edges(bm, edges=e, cuts=1, use_grid_fill=True); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bm.to_mesh(o.data); bm.free()
def build(only=None):
    gl = home(); obs = {n: b.build() for n, b in B.items()}; pr = {n: p.build() for n, p in P.items() if p.items}
    for n, o in pr.items(): o.name = n + "_props"
    for o in pr.values(): finer(o)
    def panes(name, quads, m="glass"):
        v = [p for q in quads for p in q]; f = []; i = 0
        for q in quads: f.append(tuple(range(i, i + len(q)))); i += len(q)
        g = bpy.data.meshes.new(name); g.from_pydata(v, [], f); g.materials.append(mat(m)); o = bpy.data.objects.new(name, g); bpy.context.scene.collection.objects.link(o); return o
    up = lambda l: [[(p.x, p.y, z0), (q.x, q.y, z0), (q.x, q.y, z1), (p.x, p.y, z1)] for p, q, z0, z1 in l]; o = [panes("glass_home", up(gl)), panes("glass_bath", up(PANES)), panes("glass_mirror", MIRRORS)]
    for n, e in EMIT.items():
        if n in bpy.data.materials: bs = bpy.data.materials[n].node_tree.nodes["Principled BSDF"]; bs.inputs["Emission Color"].default_value = (*e, 1); bs.inputs["Emission Strength"].default_value = 1
    if "sheer" in bpy.data.materials:  # lets half the light through
        m = bpy.data.materials["sheer"]; bs = m.node_tree.nodes["Principled BSDF"]; bs.inputs["Alpha"].default_value = .55
    return obs, pr, o
WARM = (1, .765, .52)
def light(trees=True):
    w = bpy.data.worlds.new("w"); bpy.context.scene.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes["Background"]; e = nt.nodes.new("ShaderNodeTexEnvironment"); e.image = bpy.data.images.load(f"{ART}/dusk.hdr"); nt.links.new(e.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = SKY
    def add(kind, name="lamp"): l = bpy.data.lights.new(name, kind); o = bpy.data.objects.new(name, l); bpy.context.scene.collection.objects.link(o); l.color = WARM; return l, o
    for q in LAMPS:
        k = q[0]
        if k == "strip": _, x, y, z, L, a, W = q; l, o = add("AREA"); l.shape = "RECTANGLE"; l.size = L; l.size_y = .05; l.energy = W; o.location = (x, y, z); o.rotation_euler = (math.pi, 0, a)
        if k == "bar": _, x, y, z, L, a, W = q; l, o = add("AREA"); l.shape = "RECTANGLE"; l.size = L; l.size_y = .06; l.energy = W; o.location = (x, y, z)
        if k == "disc": _, x, y, z, r, _a, W = q; l, o = add("AREA"); l.shape = "DISK"; l.size = r * 2; l.energy = W; o.location = (x, y, z)
        if k == "fire": _, x, y, z, L, a, W = q; l, o = add("AREA"); l.shape = "RECTANGLE"; l.size = L; l.size_y = .3; l.energy = W; l.color = (1, .45, .14); o.location = (x, y, z); o.rotation_euler = (math.radians(70), 0, 0)
        if k == "spot":
            _, x, y, z, W, sp, aim = q; l, o = add("SPOT"); l.energy = W * 2.4; l.spot_size = sp; l.spot_blend = .7; l.shadow_soft_size = .04; o.location = (x, y, z)
            if aim: o.rotation_euler = (Vector(aim) - Vector((x, y, z))).to_track_quat("-Z", "Y").to_euler()
        if k == "spotw": _, x, y, z, W = q; l, o = add("SPOT"); l.energy = W * 2; l.spot_size = 1.9; l.spot_blend = .5; l.shadow_soft_size = .06; o.location = (x, y, z)
        if k == "bulb": _, x, y, z, W = q; l, o = add("POINT"); l.energy = W; l.shadow_soft_size = .09; o.location = (x, y, z)
        if k == "pool": _, x, y, z, W = q; l, o = add("POINT"); l.energy = W; l.color = (.35, .92, 1); l.shadow_soft_size = .1; o.location = (x, y, z)
    for o in bpy.data.objects:  # shades glow, so the bulb inside has to get out
        if o.type == "MESH":
            for s in o.material_slots: pass
SKY = .55; SIZE = {"home": 2048, "suite": 1024, "bath": 1024, "terrace": 1024}; SAMPLES = lambda n: 64; CALM = lambda n: 0; VSAMPLES = lambda n: 400; SOFTEN = 3
HOMES = 34; SKYFILE = "dusk"; SKYTOP = 2.0; PUBLISH = ["SOLID"]
if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True); obs, pr, gl = build(); light()
    for n, o in [*obs.items(), *pr.items()]: print("PART", o.name, len(o.data.polygons), len(o.data.vertices))
    for o in gl: o.hide_render = True
    cycles(int(os.environ.get("S", 32)), 960, 540); sc = bpy.context.scene; c = bpy.data.cameras.new("c"); co = bpy.data.objects.new("c", c); sc.collection.objects.link(co); sc.camera = co
    V = {"living": ((1.6, -8.9, 1.6), (-4, -3, 1.2), 18), "fire": ((-5.6, -8.6, 1.6), (1.5, -2, 1.25), 18), "dining": ((2.6, -2.2, 1.6), (8, -7, 1.2), 18), "kitchen": ((8.9, -8.2, 1.6), (13, -2, 1.2), 18), "bed": ((-7.9, 1.6, 1.6), (-1.5, 6.8, 1.0), 17), "terrace": ((-9.3, 7.6, 1.6), (-14, -5, .6), 18), "west": ((3.0, -3.2, 1.6), (-7, -6, 1.2), 18), "bath": ((.1, 4.3, 1.6), (2.75, 8.1, 1.0), 14), "shower": ((1.6, 6.6, 1.6), (4.6, 8.9, 1.2), 18), "basins": ((1.9, 7.4, 1.6), (5.2, 5.4, 1.2), 18), "loo": ((1.0, 7.6, 1.6), (.1, 9.8, .7), 18), "south": ((1.6, 8.0, 1.6), (2.6, 3.9, 1.0), 16), "way": ((-4.6, 7.9, 1.6), (2, 8.2, 1.1), 18), "door": ((3.7, -1.5, 1.6), (4.6, 3, 1.2), 18)}
    for n in (sys.argv[1].split(",") if len(sys.argv) > 1 else V):
        p, t, f = V[n]; co.location = p; co.rotation_euler = (Vector(t) - Vector(p)).to_track_quat("-Z", "Y").to_euler(); c.lens = f; c.sensor_width = 36; sc.render.filepath = f"/tmp/t_{n}.png"; bpy.ops.render.render(write_still=True)
