"""A made-up street for a made-up loft firm: a terrace, a pair of semis and a detached house, each with its loft as it is now and three ways to convert it.
Metres. Each house is built in its own corner: x along the street, y = 0 the front wall, the back at y = d, z = 0 the ground floor. Sizes come from lib/loft/plan.json, which the page reads too."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *; import kit, garden as Gd
from garden import soft, ball, tube, bush, lavender, chair, merge
import numpy as np, json
PLAN = json.load(open(os.environ.get("LOFT_PLAN") or os.path.join(HERE, "../../../lib/loft/plan.json"))); BU = PLAN["build"]; HOUSES = PLAN["houses"]; LOFTS = PLAN["lofts"]
MATS.update({
  "cover": ("slate", 1.5, (.78, .80, .86), .8, 0), "slate": ("slate", 1.5, (.78, .80, .86), .8, 0), "clay": ("clay", 1.7, (1.0, .98, .95), 1, 0), "concrete": ("concrete_tile", 2.3, (1.0, .97, .94), 1, 0),
  "ridge": (None, 1, (.17, .175, .185), .8, 0), "ridge_s": (None, 1, (.17, .175, .185), .8, 0), "ridge_c": (None, 1, (.33, .115, .06), .8, 0),
  "cheek": ("slate", 1.5, (.78, .80, .86), .8, 0), "zinc_seam": ("zinc_seam", .43, (.86, .9, .95), .8, .35), "cedar": ("cedar", 1.5, (1.25, 1.2, 1.12), 1, 0), "flatroof": (None, 1, (.24, .245, .25), .8, 0), "lead": (None, 1, (.26, .275, .295), .55, .3),
  "stock": ("stock", 1.4, (1.32, 1.3, 1.22), 1, 0), "redb": ("red_brick", 1.4, (1.06, 1.0, .98), 1, 0), "warmb": ("brick_wall_006", 2.6, (.92, .98, 1.0), 1, 0), "render": ("white_stucco", 2.0, (1.06, 1.04, .99), .9, 0), "stonew": (None, 1, (.72, .69, .61), .8, 0),
  "upvc": (None, 1, (.86, .86, .85), .4, 0), "gutter": (None, 1, (.03, .032, .035), .4, 0), "dim": (None, 1, (.16, .15, .14), .9, 0), "curtain": (None, 1, (.66, .62, .55), .9, 0), "curtain_b": (None, 1, (.24, .32, .40), .9, 0), "blind": (None, 1, (.80, .79, .75), .8, 0), "pane": (None, 1, (.045, .055, .065), .05, 0),
  "door_t": (None, 1, (.022, .05, .11), .35, 0), "door_s": (None, 1, (.05, .16, .12), .35, 0), "door_d": (None, 1, (.58, .30, .03), .4, 0), "brass": (None, 1, (.62, .45, .18), .35, .9), "pot": (None, 1, (.52, .23, .12), .85, 0),
  "road": ("asphalt_04", 3, (.62, .62, .65), 1, 0), "pave": ("concrete_tiles_02", 1.8, (1.75, 1.68, 1.56), 1, 0), "drive": ("asphalt_04", 1.4, (1.55, 1.42, 1.22), 1, 0), "kerb": (None, 1, (.42, .41, .39), .9, 0), "paint": (None, 1, (.75, .75, .72), .8, 0), "patio": ("concrete_tiles_02", 2.0, (2.0, 1.85, 1.6), 1, 0),
  "lfloor": ("laminate_floor_02", 2.0, (1.75, 1.78, 1.76), .7, 0), "lwall": (None, 1, (.84, .835, .81), .8, 0), "accent": (None, 1, (.33, .46, .52), .8, 0), "tile_w": ("large_floor_tiles_02", 1.2, (1.6, 1.62, 1.6), .5, 0), "teal_t": (None, 1, (.10, .27, .27), .25, 0), "chrome": (None, 1, (.72, .73, .74), .15, .9), "cer": (None, 1, (.88, .88, .87), .12, 0),
  "linen": ("Fabric030", .5, (4.6, 4.3, 4.3), 1, 0), "duvet": ("Fabric030", .6, (3.0, 3.2, 3.7), 1, 0), "mustard": ("Fabric030", .5, (4.0, 2.05, .35), 1, 0), "blueb": ("Fabric030", .5, (.55, 1.0, 1.9), 1, 0), "rug2": ("Carpet016", 1.2, (1.9, 1.75, 1.55), 1, 0),
  "rafter": ("hinoki_planks", 1.6, (.72, .66, .56), 1, 0), "chip": ("plywood", 1.8, (1.45, 1.4, 1.25), 1, 0), "wool": ("Carpet016", .9, (1.75, 1.35, .62), 1, 0), "felt": (None, 1, (.085, .075, .065), .95, 0), "tank": (None, 1, (.03, .032, .036), .6, 0), "bulb": (None, 1, (1, .9, .7), 1, 0),
  "hedge": (None, 1, (.075, .15, .045), .8, 0), "hedge2": (None, 1, (.13, .21, .06), .8, 0), "bin_g": (None, 1, (.03, .10, .06), .5, 0), "bin_b": (None, 1, (.025, .05, .12), .5, 0),
})
G = -.12; EMIT = {"bulb": [4, 3.4, 2.2]}; TYPES = {h: ("now", *LOFTS[h]) for h in HOUSES}
B = {}; P = {}; GL = {}; TAG = {}; PORT = []; BULBS = []; rnd = random.Random(11)
def bucket(n): return B.setdefault(n, Bucket(n))
def props(n): return P.setdefault(n, Props(n))
tan = lambda d: math.tan(math.radians(d)); cos = lambda d: math.cos(math.radians(d)); sin = lambda d: math.sin(math.radians(d))

class Local:
    """A house's own corner, which can be mirrored left to right (mx) or front to back (my)."""
    def __init__(s, b, X, W, D, mx=False, my=False, swap=None): s.b, s.X, s.W, s.D, s.mx, s.my, s.swap = b, X, W, D, mx, my, swap or {}
    up = property(lambda s: s.b.up, lambda s, v: setattr(s.b, "up", v))
    def put(s, p): return Vector((s.X + (s.W - p[0] if s.mx else p[0]), s.D - p[1] if s.my else p[1], p[2]))
    def back(s): return Local(s.b, s.X, s.W, s.D, s.mx, not s.my, s.swap)
    def face(s, pts, m, uv=None, turn=False):
        m = s.swap.get(m, m); pts = [Vector(p) for p in pts]
        if uv is None:
            n = (pts[1] - pts[0]).cross(pts[2] - pts[0]); k = 1 / (MATS[m][1] or 1); a = max(range(3), key=lambda q: abs(n[q])); uv = [((p.y, p.z) if a == 0 else (p.x, p.z) if a == 1 else (p.x, p.y)) for p in pts]; uv = [(q * k, r * k) if not turn else (r * k, q * k) for q, r in uv]
        q = [s.put(p) for p in pts]
        if s.mx != s.my: q = q[::-1]; uv = uv[::-1]
        s.b.face(q, m, uv)
    flat = Bucket.flat; box = Bucket.box; cyl = Bucket.cyl
    def glass(s, part, pts): GL.setdefault(part, []).append([s.put(p) for p in pts])

def slope(l, o, u, v, H, W, la, ra, m, holes=(), flip=False, size=None):
    """A flat piece of roof: up from corner o, its sides leaning in by la and ra for each metre up. Holes are (along, along, up, up)."""
    o, u, v = Vector(o), Vector(u), Vector(v); k = 1 / (size or MATS[m][1] or 1); C = sorted({0, H, *[min(max(q, 0), H) for h in holes for q in h[2:]]})
    for b0, b1 in zip(C, C[1:]):
        if b1 - b0 < 1e-5: continue
        mid = (b0 + b1) / 2; cut = sorted((h[0], h[1]) for h in holes if h[2] < mid < h[3]); L = lambda b: la * b; R = lambda b: W - ra * b; at = [(L, None)]
        for a0, a1 in cut: at += [(None, a0), (None, a1)]
        at.append((R, None)); f = lambda e, b: e[0](b) if e[0] else e[1]
        for i in range(0, len(at), 2):
            p = [(f(at[i], b0), b0), (f(at[i + 1], b0), b0), (f(at[i + 1], b1), b1), (f(at[i], b1), b1)]
            if p[1][0] - p[0][0] < 1e-4 and p[2][0] - p[3][0] < 1e-4: continue
            if p[2][0] - p[3][0] < 1e-4: p = p[:3]
            if flip: p = p[::-1]
            l.face([o + u * a + v * b for a, b in p], m, [(a * k, b * k) for a, b in p])
def bar(l, o, u, v, n, a0, a1, b0, b1, c0, c1, m, skip=""):
    """A box lying on a slope."""
    o, u, v, n = Vector(o), Vector(u), Vector(v), Vector(n); q = lambda a, b, c: o + u * a + v * b + n * c
    F = {"t": [(a0, b0, c1), (a1, b0, c1), (a1, b1, c1), (a0, b1, c1)], "b": [(a0, b1, c0), (a1, b1, c0), (a1, b0, c0), (a0, b0, c0)], "s": [(a0, b0, c0), (a1, b0, c0), (a1, b0, c1), (a0, b0, c1)], "n": [(a1, b1, c0), (a0, b1, c0), (a0, b1, c1), (a1, b1, c1)], "w": [(a0, b1, c0), (a0, b0, c0), (a0, b0, c1), (a0, b1, c1)], "e": [(a1, b0, c0), (a1, b1, c0), (a1, b1, c1), (a1, b0, c1)]}
    for k, p in F.items():
        if k not in skip: l.face([q(*r) for r in p], m)

# ---- the numbers every roof is made from
class Geo:
    def __init__(s, h, t):
        s.h, s.t = h, t; q = HOUSES[h]; c = {} if t == "now" else LOFTS[h][t]; s.c = c; s.X, s.W, s.D, s.E, s.p = q["x"], q["w"], q["d"], q["eaves"], q["pitch"]; s.hl = q["hipL"] and not c.get("gableL"); s.hr = q["hipR"] and not c.get("gableR")
        s.t_ = tan(s.p); s.c_ = cos(s.p); s.s_ = sin(s.p); s.rise = s.D / 2 * s.t_; s.R = s.E + s.rise; s.F = s.E + BU["floor"]; s.tv = BU["roof"] / s.c_; s.gable = {"L": h == "detached" and not s.hl, "R": h != "terrace" and not s.hr}; s.st = q["stairs"]
    def y(s, h): return (h + BU["floor"] + s.tv) / s.t_      # how far in from the eaves the ceiling is h above the floor
    def x0(s, h): return s.y(h) if s.hl else BU["side"]
    def x1(s, h): return s.W - (s.y(h) if s.hr else BU["side"])
OV = BU["eaves"]; KN = BU["knee"]; CE = BU["ceiling"]
SX = .78; SY = 1.18  # a rooflight
def lights(g, side): return [(q[1], q[1] + SX) for q in g.c.get("lights", []) if q[0] == side]
def light_at(g): a = g.y(1.12) - BU["roof"] * g.s_; return a, a + SY * g.c_   # from where to where, in from the eaves

def shell(l, g, part, cover="cover", ridge="ridge", plain=False):
    """The outside of a roof, with holes for its rooflights and dormer."""
    W, D, E = g.W, g.D, g.E; dm = g.c.get("dormer"); x0 = -OV if g.hl else -.06 if g.gable["L"] else 0; x1 = W + OV if g.hr else W + .06 if g.gable["R"] else W; H = (D / 2 + OV) / g.c_; z0 = E - OV * g.t_; ya, yb = light_at(g)
    for side in "fb":
        q = l if side == "f" else l.back(); hs = [(a - x0, b - x0, (ya + OV) / g.c_, (yb + OV) / g.c_) for a, b in lights(g, side)]
        if side == "b" and dm: hs.append((dm[0] - x0, dm[1] - x0, (BU["setback"] + OV) / g.c_, ((g.rise - dm[2]) / g.t_ + OV) / g.c_))
        slope(q, (x0, -OV, z0), (1, 0, 0), (0, g.c_, g.s_), H, x1 - x0, g.c_ if g.hl else 0, g.c_ if g.hr else 0, cover, hs)
        for a, b in lights(g, side): rooflight(q, g, a, b, ya, yb, part)
        # fascia, soffit, gutter
        q.flat((x0, -OV + .03, z0 - .16), (x1 - x0, 0, 0), (0, 0, .17), "upvc"); q.flat((x0, 0, z0 - .15), (x1 - x0, 0, 0), (0, -OV + .03, 0), "upvc")
        gutter(q, x0, x1, -OV - .03, z0 - .03)
    for hip, sx in ((g.hl, 0), (g.hr, 1)):
        if hip:
            o, u, v = ((-OV, D + OV, z0), (0, -1, 0), (g.c_, 0, g.s_)) if not sx else ((W + OV, -OV, z0), (0, 1, 0), (-g.c_, 0, g.s_)); slope(l, o, u, v, H, D + 2 * OV, g.c_, g.c_, cover); xx = -OV + .03 if not sx else W + OV - .03; w = 0 if not sx else W
            if sx: l.flat((xx, -OV, z0 - .16), (0, D + 2 * OV, 0), (0, 0, .17), "upvc"); l.flat((w, D + OV, z0 - .15), (xx - w, 0, 0), (0, -D - 2 * OV, 0), "upvc"); l.box(xx, -OV, z0 - .1, xx + .1, D + OV, z0 - .02, "gutter")
            else: l.flat((xx, D + OV, z0 - .16), (0, -D - 2 * OV, 0), (0, 0, .17), "upvc"); l.flat((xx, D + OV, z0 - .15), (w - xx, 0, 0), (0, -D - 2 * OV, 0), "upvc"); l.box(xx - .1, -OV, z0 - .1, xx, D + OV, z0 - .02, "gutter")
            xe = -OV if not sx else W + OV; xr = D / 2 if not sx else W - D / 2
            for ye in (-OV, D + OV): round_ridge(l, (xe, ye, z0 + .01), (xr, D / 2, g.R + .01), ridge)
    round_ridge(l, (D / 2 if g.hl else x0, D / 2, g.R + .01), (W - D / 2 if g.hr else x1, D / 2, g.R + .01), ridge)
    for sd, x in (("L", 0), ("R", W)):   # a gable end: the wall above the eaves and its boards
        if not g.gable[sd]: continue
        m = {"semi": "render", "detached": "warmb"}[g.h]; T = [(x, 0, E), (x, D, E), (x, D / 2, g.R)]; l.face(T if sd == "R" else T[::-1], m); s = 1 if sd == "R" else -1
        for q in (l, l.back()):
            xo = x + s * .06; b = [(xo, -OV, z0 - .15), (xo, D / 2, g.R - .15), (xo, D / 2, g.R + .02), (xo, -OV, z0 + .02)]; q.face(b if (s > 0) else b[::-1], "upvc"); b = [(x, -OV, z0 - .15), (x, D / 2, g.R - .15), (xo, D / 2, g.R - .15), (xo, -OV, z0 - .15)]; q.face(b if s < 0 else b[::-1], "upvc")
            b = [(x, 0, z0 - .15), (x, 0, E - .0), (xo, 0, E), (xo, 0, z0 - .15)]
    if dm: dormer(l, g, part)
def round_ridge(l, a, b, m, r=.085):
    a, b = Vector(a), Vector(b); d = (b - a); L = d.length; d /= L; s = d.cross(Vector((0, 0, 1))).normalized(); n = s.cross(d); N = 6; ring = [(math.cos(math.pi * i / N), math.sin(math.pi * i / N)) for i in range(N + 1)]
    for i in range(N): p = [a + (s * ring[i][0] + n * ring[i][1]) * r, a + (s * ring[i + 1][0] + n * ring[i + 1][1]) * r, b + (s * ring[i + 1][0] + n * ring[i + 1][1]) * r, b + (s * ring[i][0] + n * ring[i][1]) * r]; l.face(p[::-1], m)
    k = int(L / .45)
    for j in range(1, k):   # a joint between each pair of tiles
        c = a + d * L * j / k
        for i in range(N): p = [c + (s * ring[i][0] + n * ring[i][1]) * r * 1.13 - d * .025, c + (s * ring[i + 1][0] + n * ring[i + 1][1]) * r * 1.13 - d * .025, c + (s * ring[i + 1][0] + n * ring[i + 1][1]) * r * 1.13 + d * .025, c + (s * ring[i][0] + n * ring[i][1]) * r * 1.13 + d * .025]; l.face(p[::-1], m)
def gutter(l, x0, x1, y, z):
    N = 6; r = .055; p = [(y + math.cos(math.pi + math.pi * i / N) * r, z + math.sin(math.pi + math.pi * i / N) * r) for i in range(N + 1)]
    for (a, b), (c, d) in zip(p, p[1:]): l.face([(x0, a, b), (x0, c, d), (x1, c, d), (x1, a, b)], "gutter")
    l.flat((x0, y - r, z - .012), (x1 - x0, 0, 0), (0, 2 * r, 0), "gutter")
def rooflight(l, g, a, b, ya, yb, part):
    t = BU["roof"]; o = (a, ya, g.E + ya * g.t_); u, v, n = (1, 0, 0), (0, g.c_, g.s_), (0, -g.s_, g.c_); w = b - a; H = (yb - ya) / g.c_; e = .055
    for q in ((-e, w + e, -e, .03), (-e, w + e, H - .03, H + e), (-e, .03, .03, H - .03), (w - .03, w + e, .03, H - .03)): bar(l, o, u, v, n, *q, -.02, .07, "gutter", skip="b")
    bar(l, o, u, v, n, -.16, w + .16, -.2, -e, -.0, .012, "lead", skip="b")
    O, U, V, N = map(Vector, (o, u, v, n)); q = lambda x, y, z: O + U * x + V * y + N * z
    for f in ([(0, 0, 0), (w, 0, 0), (w, 0, -t), (0, 0, -t)], [(w, H, 0), (0, H, 0), (0, H, -t), (w, H, -t)], [(0, H, 0), (0, 0, 0), (0, 0, -t), (0, H, -t)], [(w, 0, 0), (w, H, 0), (w, H, -t), (w, 0, -t)]): l.face([q(*r) for r in f], "white")
    for r in ((0, .05, 0, H), (w - .05, w, 0, H), (0, w, 0, .05), (0, w, H - .05, H)): bar(l, o, u, v, n, *r, -.05, .0, "white")
    bar(l, o, u, v, n, w / 2 - .12, w / 2 + .12, H - .075, H - .055, -.075, -.055, "chrome")
    l.glass(part, [q(.03, .03, .035), q(w - .03, .03, .035), q(w - .03, H - .03, .035), q(.03, H - .03, .035)]); c = l.put(q(w / 2, H / 2, .02)); nn = l.put(q(w / 2, H / 2, 1.02)) - c; PORT.append((g.h, g.t, c, nn, w, H))

def casement(l, x0, x1, z0, z1, y, n, part, m="upvc", top=None, dep=.07, port=None, w=.05):
    """A window: a frame, n lights and glass. It looks out along -y."""
    bx = lambda a, b, c, d, y0=y, y1=y + dep: l.box(a, y0, c, b, y1, d, m); bx(x0, x1, z0, z0 + w); bx(x0, x1, z1 - w, z1)
    for i in range(n + 1): c = x0 + w / 2 + (x1 - x0 - w) * i / n; bx(c - w / 2, c + w / 2, z0 + w, z1 - w)
    for i in range(n):
        a = x0 + w + (x1 - x0 - w) * i / n; b = a + (x1 - x0 - w) / n - w; e = .032
        for q in ((a, b, z0 + w, z0 + w + e), (a, b, z1 - w - e, z1 - w), (a, a + e, z0 + w + e, z1 - w - e), (b - e, b, z0 + w + e, z1 - w - e)): l.box(q[0], y - .012, q[2], q[1], y + dep * .7, q[3], m, skip="n")
        if top: bx(a, b, top - w / 2, top + w / 2)
    l.glass(part, [(x0 + w, y + dep / 2, z0 + w), (x1 - w, y + dep / 2, z0 + w), (x1 - w, y + dep / 2, z1 - w), (x0 + w, y + dep / 2, z1 - w)])
    if port: c = l.put(((x0 + x1) / 2, y + .01, (z0 + z1) / 2)); PORT.append((*port, c, l.put(((x0 + x1) / 2, y - 1, (z0 + z1) / 2)) - c, x1 - x0, z1 - z0))
def dormer(l, g, part):
    """The box on the back, seen from the back garden: its face, its sides and a flat roof. Drawn as if it were on the front, then turned round."""
    q = l.back(); a, b, drop = g.c["dormer"]; sb = BU["setback"]; zr = g.R - drop; zf = g.E + sb * g.t_; yt = (g.rise - drop) / g.t_; ws = g.c["windows"]; s0, s1 = g.F + .85, g.F + 2.1; e = .1
    # Under a covering that is hung on it, the face sits a little proud of the slope it stands on.
    q.flat((a, sb, zf), (b - a, 0, 0), (0, 0, zr - zf), "cheek", [(x0 - a, x1 - a, s0 - zf, s1 - zf) for x0, x1 in ws])
    q.face([(a, yt, zr), (a, sb, zf), (a, sb, zr)][::1], "cheek"); q.face([(b, sb, zf), (b, yt, zr), (b, sb, zr)], "cheek")
    q.flat((a - e, sb - e, zr + .1), (b - a + 2 * e, 0, 0), (0, yt - sb + e, 0), "flatroof")
    q.flat((a - e, sb - e, zr - .06), (b - a + 2 * e, 0, 0), (0, 0, .16), "upvc"); q.flat((a - e, yt, zr - .06), (0, sb - e - yt, 0), (0, 0, .16), "upvc"); q.flat((b + e, sb - e, zr - .06), (0, yt - sb + e, 0), (0, 0, .16), "upvc"); q.flat((a - e, sb, zr - .06), (b - a + 2 * e, 0, 0), (0, -e, 0), "upvc"); q.flat((a - e, yt, zr - .06), (e, 0, 0), (0, sb - yt, 0), "upvc"); q.flat((b, yt, zr - .06), (e, 0, 0), (0, sb - yt, 0), "upvc")
    q.box(a - e, sb - e - .02, zr + .08, b + e, sb - e + .05, zr + .13, "lead"); q.box(a - .05, sb - .16, zf - .13, b + .05, sb + .0, zf + .005, "lead", skip="b")
    gutter(q, a - e, b + e, sb - e - .055, zr + .04)
    for x0, x1 in ws: opening(q, g, part, x0, x1, s0, s1, sb, BU["wall"])
def opening(q, g, part, x0, x1, z0, z1, y, deep):
    """A window in an outside wall of the loft, and the plaster round it inside."""
    q.flat((x0, y, z0), (0, .05, 0), (0, 0, z1 - z0), "upvc"); q.flat((x1, y + .05, z0), (0, -.05, 0), (0, 0, z1 - z0), "upvc"); q.flat((x0, y + .05, z1), (x1 - x0, 0, 0), (0, -.05, 0), "upvc"); q.box(x0 - .05, y - .05, z0 - .05, x1 + .05, y + .05, z0, "upvc", skip="b")
    casement(q, x0, x1, z0, z1, y + .05, max(1, round((x1 - x0) / .78)), part, port=(g.h, g.t)); a, b = y + .12, y + deep
    q.flat((x0, a, z0), (0, b - a, 0), (0, 0, z1 - z0), "lwall"); q.flat((x1, b, z0), (0, a - b, 0), (0, 0, z1 - z0), "lwall"); q.flat((x0, b, z1), (x1 - x0, 0, 0), (0, a - b, 0), "lwall"); q.box(x0 - .03, a, z0 - .025, x1 + .03, b + .05, z0, "white")
def mansard(l, g, part):
    m = g.c["mansard"]; tm = tan(m); cm, sm = cos(m), sin(m); zt = 2.78; y0 = .16; yt = y0 + (zt - .08) / tm; E, W, D = g.E, g.W, g.D; n = (0, -sm, cm)
    for q in (l, l.back()):
        H = (zt - .08) / sm; hs = [((x0 - .08), (x1 + .08), (.62) / sm, (2.12) / sm) for x0, x1 in g.c["windows"]]
        slope(q, (0, y0, E + .08), (1, 0, 0), (0, cm, sm), H, W, 0, 0, "cover", hs); q.box(0, -.06, E - .22, W, .2, E + .1, "stonew", skip="b"); q.box(0, yt - .06, E + zt - .02, W, yt + .1, E + zt + .1, "lead")
        for x0, x1 in g.c["windows"]:
            yf = .27; z0, z1 = E + .70, E + 2.20; a, b = x0 - .08, x1 + .08; Y = lambda z: y0 + (z - E - .08) / tm
            q.flat((a, yf, z0), (b - a, 0, 0), (0, 0, z1 - z0), "upvc", [(x0 - a, x1 - a, .08, z1 - z0 - .12)])
            q.face([(a, Y(z1), z1), (a, Y(z0), z0), (a, yf, z0), (a, yf, z1)], "lead"); q.face([(b, yf, z0), (b, Y(z0), z0), (b, Y(z1), z1), (b, yf, z1)], "lead"); q.box(a - .07, yf - .09, z1, b + .07, Y(z1) + .05, z1 + .07, "lead"); q.flat((a, yf, z0 + .001), (b - a, 0, 0), (0, Y(z0) - yf, 0), "lead")
            opening(q, g, part, x0, x1, z0 + .08, z1 - .12, yf, .20)
    l.flat((0, yt, E + zt + .05), (W, 0, 0), (0, D - 2 * yt, 0), "flatroof")
    for x in (0, W):   # the party walls go up with it
        T = [(x, 0, E + .1), (x, D, E + .1), (x, D - yt, E + zt + .3), (x, yt, E + zt + .3)]; s = .22 if x == 0 else -.22; U = [(p[0] + s, p[1], p[2]) for p in T]; l.face(T if x else T[::-1], "stock"); l.face(U[::-1] if x else U, "stock")
        for i in (0, 1, 2, 3): j = (i + 1) % 4; f = [T[i], T[j], U[j], U[i]]; l.face(f[::-1] if x else f, "stonew" if i else "stock")

# ---- inside
def endwall(l, x, prof, m, right):
    """A flat end to the room, from its outline (y, height), and a pale cut edge along the top of it."""
    pts = [(x, y, z) for y, z in prof]; l.face(pts if not right else pts[::-1], m)
def loft(g):
    n = f"in_{g.h}_{g.t}"; b = Local(bucket(n), g.X, g.W, g.D); k = props(n); W, D, F = g.W, g.D, g.F; put = lambda me, x, y, z=0, rot=0, sc=1, sz=None: k.add(me, g.X + x, y, F + z, rot, sc, sz); st = g.st
    if g.t == "now": return attic(g, b, put)
    man = g.c.get("mansard"); dm = g.c.get("dormer"); yk = g.y(KN); yc = g.y(CE); part = f"roof_{g.h}_{g.t}"; sd = BU["side"] if not man else .24
    if man: tm = tan(man); Y = lambda h: .40 + h / tm; y0, y1 = Y(0), D - Y(0); x0, x1 = sd, W - sd; floor = [(x0, x1, y0, y1)]
    else: y0, y1 = yk, D - yk; x0, x1 = g.x0(KN), g.x1(KN); floor = [(x0, x1, y0, y1)]
    hole = lambda X0, Y0: [(st[0] - X0, st[2] - X0, st[1] - Y0, st[3] - Y0)]
    b.flat((x0, y0, F), (x1 - x0, 0, 0), (0, y1 - y0, 0), "lfloor", hole(x0, y0)); stairs(g, b, x0, x1)
    top = lambda a, c, d, e: b.box(a, d, F, c, e, F + KN, "lwall", skip="b")
    if man:
        prof = [(Y(0), F), (D - Y(0), F), (D - Y(CE), F + CE), (Y(CE), F + CE)]; endwall(b, x0, prof, "lwall", 0); endwall(b, x1, prof, "accent", 1); b.up = True; b.flat((x1, Y(CE), F + CE), (x0 - x1, 0, 0), (0, D - 2 * Y(CE), 0), "lwall")
        for q in (b, b.back()):
            H = CE / sin(man); ws = g.c["windows"]; z0, z1 = g.E + .78, g.E + 2.08; hs = [(p - x0, r - x0, (z0 - F) / sin(man), (z1 - F) / sin(man)) for p, r in ws]; slope(q, (x0, Y(0), F), (1, 0, 0), (0, cos(man), sin(man)), H, x1 - x0, 0, 0, "lwall", hs, True)
            for p, r in ws:   # from the window back to the slope
                yy = .27 + .20; A, C = Y(z0 - F), Y(z1 - F); q.face([(p, yy, z0), (p, A, z0), (p, C, z1), (p, yy, z1)][::1], "lwall") ; q.face([(r, A, z0), (r, yy, z0), (r, yy, z1), (r, C, z1)], "lwall"); q.flat((p, C, z1), (r - p, 0, 0), (0, yy - C, 0), "lwall"); q.flat((p, yy, z0), (r - p, 0, 0), (0, A - yy, 0), "white") if A > yy else None
        b.up = False
    else:
        # low walls at the eaves
        a0, a1 = (dm[0] + BU["cheek"], dm[1] - BU["cheek"]) if dm else (0, 0); t = .08; top(x0 - (t if g.hl else 0), x1 + (t if g.hr else 0), yk - t, yk)
        for p, r in ((x0 - (t if g.hl else 0), a0), (a1, x1 + (t if g.hr else 0))) if dm else ((x0 - (t if g.hl else 0), x1 + (t if g.hr else 0)),): top(p + (.004 if dm and p == a1 else 0), r - (.004 if dm and r == a0 else 0), y1, y1 + t)
        if g.hl: top(x0 - t, x0, y0, y1)
        if g.hr: top(x1, x1 + t, y0, y1)
        prof = [(yk, F), (D - yk, F), (D - yk, F + KN), (D - yc, F + CE), (yc, F + CE), (yk, F + KN)]
        if not g.hl: endwall(b, x0, prof, "lwall", 0)
        if not g.hr: endwall(b, x1, prof, "accent" if not dm or g.h == "terrace" else "lwall", 1)
        b.up = True; H = (CE - KN) / g.s_; la, ra = g.c_ if g.hl else 0, g.c_ if g.hr else 0; ya, yb = light_at(g); sh = BU["roof"] * g.s_
        for side, q in (("f", b), ("b", b.back())):
            hs = [(p - x0, r - x0, (ya + sh - yk) / g.c_, (yb + sh - yk) / g.c_) for p, r in lights(g, side)]
            if side == "b" and dm: hs.append((a0 - x0, a1 - x0, 0, H))
            slope(q, (x0, yk, F + KN), (1, 0, 0), (0, g.c_, g.s_), H, x1 - x0, la, ra, "lwall", hs, True)
        if g.hl: slope(b, (x0, y1, F + KN), (0, -1, 0), (g.c_, 0, g.s_), H, y1 - y0, g.c_, g.c_, "lwall", (), True)
        if g.hr: slope(b, (x1, y0, F + KN), (0, 1, 0), (-g.c_, 0, g.s_), H, y1 - y0, g.c_, g.c_, "lwall", (), True)
        X0, X1 = g.x0(CE), g.x1(CE); b.flat((X1, yc, F + CE), (X0 - X1, 0, 0), (0, D - 2 * yc, 0), "lwall")
        if dm:
            q = b.back(); yi = BU["setback"] + BU["wall"]; b.up = False; q.flat((a0, yi, F), (a1 - a0, 0, 0), (0, yk - yi, 0), "lfloor", ()) ; b.up = True
            q.flat((a1, yi, F + CE), (a0 - a1, 0, 0), (0, yc - yi, 0), "lwall"); z0, z1 = .85, 2.1
            q.flat((a1, yi, F), (a0 - a1, 0, 0), (0, 0, CE), "lwall", [(a1 - r, a1 - p, z0, z1) for p, r in g.c["windows"]])
            for xx, s in ((a0, 0), (a1, 1)):
                for f in ([(xx, yc, F + CE), (xx, yk, F + CE), (xx, yk, F + KN)], [(xx, yk, F), (xx, yk, F + CE), (xx, yi, F + CE), (xx, yi, F)]): q.face(f[::-1] if s else f, "lwall")
        b.up = False
    # skirting along the front
    b.box(x0, y0, F, x1, y0 + .015, F + .09, "white", skip="bs"); furnish(g, b, put, x0, x1, y0, y1)
def stairs(g, b, x0, x1):
    a, c, d, e = g.st; F = g.F; n = 9; r = .22; L = e - c; m = "lwall"; Z = F - 2.3
    b.flat((a, c, Z), (0, L, 0), (0, 0, F - Z), m); b.flat((d, e, Z), (0, -L, 0), (0, 0, F - Z), m); b.flat((d, c, Z), (a - d, 0, 0), (0, 0, F - Z), m); b.flat((a, e, Z), (d - a, 0, 0), (0, 0, F - Z), m) if False else b.flat((a, e, Z), (d - a, 0, 0), (0, 0, F - Z), m); b.flat((a, c, Z), (d - a, 0, 0), (0, L, 0), "lfloor")
    for i in range(n): z = F - r * (i + 1); y = e - .235 * i; b.box(a + .03, y - .245, z - .03, d - .03, y, z, "lfloor", turn=True); b.box(a + .03, y - .235, z - r, d - .03, y - .215, z - .03, "white", skip="n")
    # posts, a rail and thin spindles round the hole
    lines = [((a - .03 if a > x0 + .1 else a), c, (a - .03 if a > x0 + .1 else a), e)] if a > x0 + .1 else []; lines += [(d + .03, c, d + .03, e)] if d < x1 - .1 else []; H = .92
    for X0, Y0, X1, Y1 in lines:
        b.box(X0 - .035, Y1 - .035, F, X0 + .035, Y1 + .035, F + H + .06, "oakv"); b.box(X0 - .022, Y0, F + H - .03, X0 + .022, Y1, F + H + .015, "oakv"); y = Y0 + .06
        while y < Y1 - .06: b.box(X0 - .008, y, F, X0 + .008, y + .016, F + H - .03, "iron", skip="tb"); y += .105
def bed(w, m="duvet", throw="mustard"):
    q = [(-w / 2 - .04, .02, .1, w / 2 + .04, 2.08, .30, .02, "oakv"), (-w / 2, .06, .28, w / 2, 2.04, .50, .06, "linen"), (-w / 2 - .06, .62, .40, w / 2 + .06, 2.10, .60, .075, m), (-w / 2 - .075, 1.45, .43, w / 2 + .075, 1.93, .622, .07, throw), (-w / 2 - .06, -.02, .1, w / 2 + .06, .05, .96, .03, "blueb")]
    n = 2 if w > 1.2 else 1
    for i in range(n): c = -w / 2 + w * (i + .5) / n; q += [(c - .33, .12, .49, c + .33, .56, .70, 0, "linen", .85)]
    for x in (-w / 2 + .05, w / 2 - .1):
        for y in (.1, 1.95): q.append((x, y, 0, x + .05, y + .05, .11, .004, "oakv"))
    return soft(q)
def lampy(): return merge([soft([(-.06, -.06, 0, .06, .06, .02, .006, "brass")]), tube([(0, 0, .01), (0, 0, .24)], .008, "brass", 8), soft([(-.10, -.10, .20, .10, .10, .36, .05, "linen")])])
def plant(): return load("potted_plant_01", decimate=.16)
def chest(l, x0, x1, y0, y1, h, F, n=3, drawers=3):
    l.box(x0, y0, F + .08, x1, y1, F + h, "oakv", skip="b"); l.box(x0 + .03, y0 + .03, F, x1 - .03, y1 - .03, F + .08, "black", skip="tb")
    for i in range(n):
        for j in range(drawers): a = x0 + .015 + (x1 - x0 - .03) * i / n; c = x0 + .015 + (x1 - x0 - .03) * (i + 1) / n - .012; z = F + .095 + (h - .11) * j / drawers; l.box(a, y0 - .018, z, c, y0, z + (h - .11) / drawers - .012, "white", skip="n"); l.box((a + c) / 2 - .05, y0 - .034, z + .06, (a + c) / 2 + .05, y0 - .018, z + .072, "brass", skip="n")
SPOTS = {}; SOLID = {}
def furnish(g, b, put, x0, x1, y0, y1):
    """A bed with its head at the low front wall, looking at the back windows. Drawers under the slope, where nobody can stand anyway."""
    h, t, F, D = g.h, g.t, g.F, g.D; dm = g.c.get("dormer"); man = g.c.get("mansard"); K = f"{h}_{t}"; full = dm and h != "detached" and not (h == "semi" and t == "dormer"); yi = D - BU["setback"] - BU["wall"] if dm else y1
    bx = {"terrace": 2.0, "semi": 3.0, "detached": 3.15 if t != "hip" else 2.3}[h]; w = 1.5; yb = y0 + (.38 if man else .03); put(bed(w), bx, yb); solid = [(bx - w / 2 - .1, yb, bx + w / 2 + .1, yb + 2.15)]
    b.box(bx - 1.35, yb + .9, F, bx + 1.35, yb + 2.75, F + .012, "rug2", skip="b")
    for s in (-1, 1):
        xx = bx + s * (w / 2 + .32)
        if xx - .2 < x0: continue
        b.box(xx - .2, yb, F + .12, xx + .2, yb + .36, F + .46, "oakv"); b.box(xx - .19, yb + .36, F + .14, xx + .19, yb + .375, F + .44, "white"); [b.box(xx + q, yb + r, F, xx + q + .03, yb + r + .03, F + .12, "oakv", skip="tb") for q in (-.19, .16) for r in (.02, .31)]; put(lampy(), xx, yb + .18, .46); solid.append((xx - .22, yb, xx + .22, yb + .4))
    a0, a1 = (dm[0] + .15, dm[1] - .15) if dm else (0, 0)
    if man: q = b.back(); chest(b, 2.05, 3.15, y1 - .52, y1 - .06, .78, F, 2, 3); put(load("ceramic_vase_01", decimate=.3), 2.3, y1 - .3, .78, 0, .8); put(plant(), x1 - .35, y1 - .45, 0, .6, 1.0); put(plant(), x0 + .32, y1 - .5, 0, 2.6, .8); put(load("mid_century_lounge_chair"), 1.0, 5.9, 0, 2.6, .82); solid += [(2.0, y1 - .6, 3.2, y1), (.6, 5.5, 1.4, 6.4)]
    elif h == "terrace" and t == "light": chest(b, .6, 3.6, y1 - .42, y1 - .02, .82, F, 4, 3); put(load("ceramic_vase_01", decimate=.3), 1.0, y1 - .24, .82, 0, .8); put(plant(), x1 - .4, y1 - .5, 0, .6, .75); put(load("wicker_basket_01", decimate=.3), x1 - .45, y0 + .3 + 2.6, 0, .3, 1.2); solid += [(.5, y1 - .5, 3.7, y1)]; BOOK(b, 2.6, 3.4, y1 - .25, F + .82)
    elif h == "terrace": desk(g, b, put, 3.0, yi - .72, F); put(load("mid_century_lounge_chair"), 1.0, yi - .75, 0, 2.7, .82); put(plant(), a0 + .28, yi - .3, 0, .6, .95); chest(b, x0, x0 + .001, 0, 0, 0, F, 0, 0) if False else None; solid += [(2.3, yi - .75, 3.8, yi), (.6, yi - 1.2, 1.45, yi - .3)]
    elif h == "semi" and t == "light": chest(b, 1.0, 3.6, y1 - .42, y1 - .02, .82, F, 4, 3); put(load("ceramic_vase_01", decimate=.3), 1.3, y1 - .24, .82, 0, .8); BOOK(b, 2.6, 3.4, y1 - .25, F + .82); put(plant(), .45, y1 - .45, 0, .6, .75); solid += [(.9, y1 - .5, 3.7, y1)]
    elif h == "semi" and t == "dormer": desk(g, b, put, 1.58, yi - .72, F); put(plant(), 2.45, y1 - .3, 0, .6, .9); put(load("wicker_basket_01", decimate=.3), 3.5, y1 - .3, 0, .3, 1.2); solid += [(.8, yi - .75, 2.3, yi)]
    elif h == "semi": desk(g, b, put, 1.75, yi - .72, F); put(load("mid_century_lounge_chair"), 3.35, yi - .85, 0, -2.7, .82); put(plant(), 3.95, yi - .32, 0, .6, .95); shower(g, b, put, F, 4.25, 4.72, x1, yi); solid += [(4.25, 4.72, x1, 4.81), (4.25, 4.81, 4.34, 5.05), (4.25, 5.75, 4.34, yi), (4.34, 5.75, 4.39, 6.46), (x1 - .95, 4.81, x1, 5.66), (4.72, yi - .45, 5.42, yi), (x1 - .85, 5.95, x1, 6.4), (1.0, yi - .75, 2.5, yi), (2.9, yi - 1.3, 3.8, yi - .4)]
    elif t == "light": chest(b, 2.6, 5.0, y1 - .42, y1 - .02, .82, F, 4, 3); BOOK(b, 3.9, 4.8, y1 - .25, F + .82); put(load("mid_century_lounge_chair"), 6.9, 4.3, 0, -2.2, .82); put(plant(), 7.7, 5.2, 0, .6, .7); b.box(5.9, 3.3, F, 7.7, 5.2, F + .012, "rug2", skip="b"); solid += [(2.5, y1 - .5, 5.1, y1), (6.5, 3.9, 7.3, 4.7)]
    elif t == "dormer": desk(g, b, put, 5.0, yi - .72, F); put(plant(), 3.95, yi - .32, 0, .6, .85); put(load("mid_century_lounge_chair"), 6.9, 4.3, 0, -2.2, .82); b.box(5.9, 3.3, F, 7.7, 5.2, F + .012, "rug2", skip="b"); solid += [(4.2, yi - .75, 5.8, yi), (6.5, 3.9, 7.3, 4.7)]
    else:
        chest(b, 1.0, 4.2, y1 - .42, y1 - .02, .82, F, 5, 3); BOOK(b, 3.0, 3.9, y1 - .25, F + .82); put(load("ceramic_vase_01", decimate=.3), 1.3, y1 - .24, .82, 0, .8); put(load("mid_century_lounge_chair"), 6.7, 3.2, 0, 2.6, .82); put(plant(), 7.55, 2.6, 0, .6, .85); b.box(5.75, 2.4, F, 7.6, 4.4, F + .012, "rug2", skip="b"); put(plant(), .5, y1 - .4, 0, 1.6, .8)
        shower(g, b, put, F, 8.0, None, x1, y1); solid += [(8.0, y0, 8.09, 3.85), (8.0, 4.55, 8.09, y1), (8.09, 4.55, 8.14, 5.26), (x1 - .9, 3.55, x1, 4.85), (8.4, y1 - .45, 9.1, y1), (8.55, y0, 8.95, y0 + .56), (.9, y1 - .5, 4.3, y1), (6.3, 2.8, 7.1, 3.6)]
    st = g.st; solid += [(st[0], st[1], st[2], st[3])]; SOLID[K] = solid
    if not man and h != "detached" and not (h == "semi" and t == "hip"): pass
def BOOK(b, x0, x1, y, z):
    r = random.Random(int(x0 * 100)); x = x0
    while x < x1: w = r.uniform(.018, .045); hh = r.uniform(.17, .26); b.box(x, y - .09, z, x + w - .002, y + .07, z + hh, f"bk{r.randrange(8)}", skip="b"); x += w
def desk(g, b, put, cx, y, F):
    w = 1.35; t = .74; b.box(cx - w / 2, y + .08, F + t - .03, cx + w / 2, y + .70, F + t, "oakv")
    for ex in (cx - w / 2 + .04, cx + w / 2 - .08):
        for ey in (y + .12, y + .62): b.box(ex, ey, F, ex + .035, ey + .035, F + t - .03, "iron", skip="b")
    me = chair(); put(me, cx - .05, y - .12, 0, math.pi); b.box(cx - .20, y + .26, F + t, cx + .14, y + .49, F + t + .014, "alu"); b.face([(cx + .14, y + .49, F + t + .014), (cx - .20, y + .49, F + t + .014), (cx - .20, y + .57, F + t + .23), (cx + .14, y + .57, F + t + .23)][::-1], "screen"); b.face([(cx + .14, y + .50, F + t + .014), (cx - .20, y + .50, F + t + .014), (cx - .20, y + .58, F + t + .23), (cx + .14, y + .58, F + t + .23)], "alu"); put(lampy(), cx + w / 2 - .2, y + .45, t); BOOK(b, cx - w / 2 + .08, cx - w / 2 + .32, y + .52, F + t)
def shower(g, b, put, F, X, Y, x1, y1):
    """A shower room behind a partition. In the semi it is the back corner; in the detached house, the whole end."""
    t = .09; c = "lwall"; BULBS.append((g.h, g.t, (g.X + (X + x1) / 2 + .1, (Y + y1) / 2 if Y else g.D / 2, F + CE - .25), 14))
    if Y is not None:
        z = F + CE - .004; d0, d1 = 5.05, 5.75; b.flat((X, y1, F), (0, Y - y1, 0), (0, 0, CE), c, [(y1 - d1, y1 - d0, -1, 2.0)]); b.flat((X + t, Y + t, F), (0, y1 - Y - t, 0), (0, 0, CE), c, [(d0 - Y - t, d1 - Y - t, -1, 2.0)]); b.flat((X, Y, F), (x1 - X, 0, 0), (0, 0, CE), c); b.flat((x1, Y + t, F), (X + t - x1, 0, 0), (0, 0, CE), "teal_t")
        b.flat((X, d0, F), (t, 0, 0), (0, 0, 2.0), "white") ; b.flat((X + t, d1, F), (-t, 0, 0), (0, 0, 2.0), "white"); b.flat((X, d1, F + 2.0), (t, 0, 0), (0, d0 - d1, 0), "white"); b.flat((X, Y, z), (t, 0, 0), (0, y1 - Y, 0), "white"); b.flat((X + t, Y, z), (x1 - X - t, 0, 0), (0, t, 0), "white"); b.flat((X, d0 - .09, F), (0, 0, 0.0001), (0, .001, 0), "white") if False else None
        fx0, fx1, fy0, fy1 = X + t, x1, Y + t, D_(g) - g.y(KN); b.flat((fx0, fy0, F + .006), (fx1 - fx0, 0, 0), (0, fy1 - fy0, 0), "tile_w"); a1 = g.c["dormer"][1] - .15; b.flat((fx0, fy1, F + .006), (a1 - fx0, 0, 0), (0, y1 - fy1, 0), "tile_w")
        b.box(X + t + .015, d1 + .01, F, X + t + .05, d1 + .71, F + 1.98, "white", skip="b"); b.box(X + t + .05, d1 + .58, F + .98, X + t + .08, d1 + .66, F + 1.0, "brass")
        # tray, screen and rose in the front corner; basin under the window; loo beside it
        sx = x1; b.box(sx - .95, fy0, F, sx, fy0 + .85, F + .05, "cer", skip="b"); b.box(sx - .97, fy0, F + .05, sx - .955, fy0 + .85, F + 1.95, "chrome") if False else None; GL.setdefault(f"glass_in_{g.h}_{g.t}", []).append([Vector((g.X + sx - .96, y, F + z_)) for y, z_ in ((fy0, .05), (fy0 + .85, .05), (fy0 + .85, 2.0), (fy0, 2.0))]); b.box(sx - .97, fy0 + .84, F, sx - .95, fy0 + .86, F + 2.0, "chrome")
        put(tube([(sx - .45, fy0 + .02, 1.05), (sx - .45, fy0 + .05, 2.0), (sx - .45, fy0 + .28, 2.08)], .011, "chrome", 8), 0, 0); b.cyl(sx - .45, fy0 + .28, F + 2.05, F + 2.065, .11, "chrome", 20)
        bx = 5.07; by = y1; vanity(g, b, put, F, bx, by, -1); loo(put, 5.72 if False else x1 - .33, fy0 + 1.35, math.pi / 2)
    else:
        D = g.D; yk, yc = g.y(KN), g.y(CE); d0, d1 = 3.85, 4.55; P_ = lambda x, r: endwall(b, x, [(yk, F), (d0, F), (d0, F + CE), (yc, F + CE), (yk, F + KN)], c if r else c, r) or endwall(b, x, [(d1, F), (D - yk, F), (D - yk, F + KN), (D - yc, F + CE), (d1, F + CE)], c, r) or endwall(b, x, [(d0, F + 2.0), (d1, F + 2.0), (d1, F + CE), (d0, F + CE)], c, r)
        P_(X, 1); P_(X + t, 0); b.flat((X, d0, F), (t, 0, 0), (0, 0, 2.0), "white"); b.flat((X + t, d1, F), (-t, 0, 0), (0, 0, 2.0), "white"); b.flat((X, d1, F + 2.0), (t, 0, 0), (0, d0 - d1, 0), "white"); b.flat((X, yc, F + CE - .004), (t, 0, 0), (0, D - 2 * yc, 0), "white")
        b.flat((X + t, yk, F + .006), (x1 - X - t, 0, 0), (0, D - 2 * yk, 0), "tile_w"); prof = [(yk, F), (D - yk, F), (D - yk, F + KN), (D - yc, F + CE), (yc, F + CE), (yk, F + KN)]; endwall(b, x1 - .004, prof, "teal_t", 1); b.box(X + t + .015, d1 + .01, F, X + t + .05, d1 + .71, F + 1.98, "white", skip="b")
        b.box(x1 - .9, 3.55, F, x1, 4.85, F + .05, "cer", skip="b"); GL.setdefault(f"glass_in_{g.h}_{g.t}", []).append([Vector((g.X + x, 3.55, F + z)) for x, z in ((x1 - .9, .05), (x1, .05), (x1, 2.0), (x1 - .9, 2.0))]); put(tube([(x1 - .02, 4.2, 1.05), (x1 - .05, 4.2, 2.05), (x1 - .3, 4.2, 2.12)], .011, "chrome", 8), 0, 0); b.cyl(x1 - .3, 4.2, F + 2.09, F + 2.105, .11, "chrome", 20)
        q = b; vanity(g, b, put, F, 8.75, D - yk, -1); loo(put, 8.75, yk + .02, math.pi, False)
def D_(g): return g.D
def vanity(g, b, put, F, x, y, s):
    b.box(x - .35, y - .44, F + .38, x + .35, y - .01, F + .80, "oakv"); put(soft([(-.36, -.45, .80, .36, 0, .88, .02, "cer"), (-.24, -.36, .872, .24, -.10, .884, .01, "chrome")]), x, y - .01); put(tube([(0, 0, .88), (0, 0, 1.03), (0, -.11, 1.04)], .012, "chrome", 8), x, y - .07)
def loo(put, x, y, rot, wall=True):
    """Seen from in front it faces -y; rot turns it."""
    put(soft([(-.18, -.52, .02, .18, -.02, .39, .09, "cer"), (-.19, -.54, .39, .19, -.02, .43, .02, "cer"), (-.21, -.17, .42, .21, 0, .80, .03, "cer")]), x, y, 0, rot + math.pi if not wall else -rot)
def attic(g, b, put):
    """The loft before anyone has touched it."""
    F = g.E; W, D = g.W, g.D; r = random.Random(3); h, st = g.h, g.st; x0, x1 = (.35 if g.hl else .02), W - (.35 if g.hr else .02); n = int((x1 - x0) / .45)
    b.flat((x0, .35, F + .02), (x1 - x0, 0, 0), (0, D - .7, 0), "wool")
    for i in range(n + 1): x = x0 + (x1 - x0 - .05) * i / n; b.box(x, .35, F, x + .05, D - .35, F + .11, "rafter", skip="b")
    c0, c1 = W / 2 - 1.5, W / 2 + 1.5; y = D / 2 - 1.2
    while y < D / 2 + 1.15: b.box(c0 + r.uniform(-.06, .06), y, F + .11, c1 + r.uniform(-.08, .08), y + .58, F + .132, "chip", skip="b"); y += .6
    b.up = True; ns = int(W / .55)
    for q in (b, b.back()):
        for i in range(ns + 1):
            x = .02 + (W - .09) * i / ns; top = min(D / 2, (x if g.hl else 9), (W - x if g.hr else 9)); L = top / g.c_ - .05
            if L > .3: bar(q, (x, .03, g.E + .03 * g.t_ - .06), (1, 0, 0), (0, g.c_, g.s_), (0, -g.s_, g.c_), 0, .05, 0, L, -.1, 0, "rafter")
        H = (D / 2) / g.c_; slope(q, (0, 0, g.E - .03), (1, 0, 0), (0, g.c_, g.s_), H, W, g.c_ if g.hl else 0, g.c_ if g.hr else 0, "felt", (), True)
        b.up = True; q.box(.05 if not g.hl else D / 4, D / 4 - .05, g.E + g.rise / 2 - .20, W - (.05 if not g.hr else D / 4), D / 4 + .05, g.E + g.rise / 2 - .10, "rafter")
    for hp, s in ((g.hl, 0), (g.hr, 1)):
        if hp: slope(b, (0, D, g.E - .03) if not s else (W, 0, g.E - .03), (0, -1, 0) if not s else (0, 1, 0), (g.c_, 0, g.s_) if not s else (-g.c_, 0, g.s_), (D / 2) / g.c_, D, g.c_, g.c_, "felt", (), True)
    b.up = False
    for x, right, hp in ((.005, 0, g.hl), (W - .005, 1, g.hr)):
        if not hp: endwall(b, x, [(0, g.E), (D, g.E), (D / 2, g.R - .04)], "redb", right)
    # what everyone keeps up there
    box_ = load("cardboard_box_01", decimate=.05); cx, cy = W / 2, D / 2; z = .132 - BU["floor"]
    for dx, dy, dz, ro, s in ((-1.1, .5, 0, .2, .95), (-.6, .72, 0, -.3, .85), (-1.05, .5, .36, .5, .8), (.95, -.7, 0, .1, .95), (.4, -.85, 0, .8, .8)): put(box_, cx + dx, cy + dy, z + dz, ro, s)
    put(load("vintage_suitcase", decimate=.12), cx + 1.05, cy + .45, z, .5, .9); put(load("wicker_basket_01", decimate=.3), cx - 1.1, cy - .7, z, 1, 1.1)
    if h != "detached": b.cyl(cx + (1.15 if h == "terrace" else -.9) , cy + 1.0 - (0 if h == "terrace" else 2.1), F + .132, F + .8, .34, "tank", 28)
    put(tube([(0, 0, g.rise - .15), (0, 0, g.rise - .75)], .006, "black", 6), cx, cy, 0); put(merge([ball(.035, "bulb", seg=14)]), cx, cy, g.rise - .8); BULBS.append((g.h, "now", (g.X + cx, cy, g.E + g.rise - .72), 240))
    SOLID[f"{h}_now"] = [(cx - 1.5, cy + .3, cx - .3, cy + 1.2), (cx + .1, cy - 1.2, cx + 1.3, cy - .4)]

# ---- the houses below their roofs
def window(l, x0, x1, z0, z1, part, style, wall_y=0, full=True, n=None):
    """In a wall that faces the street: the reveal, the frame, a curtain and a dim room behind."""
    y = wall_y; s = .11; q = l; q.flat((x0, y, z0), (0, s, 0), (0, 0, z1 - z0), style["wall"]); q.flat((x1, y + s, z0), (0, -s, 0), (0, 0, z1 - z0), style["wall"]); q.flat((x0, y + s, z1), (x1 - x0, 0, 0), (0, -s, 0), style["trim"])
    q.box(x0 - .08, y - .06, z0 - .08, x1 + .08, y + s, z0, style["trim"], skip="b")
    if style["kind"] == "sash":
        q.box(x0 - .1, y - .015, z1, x1 + .1, y + .01, z1 + .2, style["trim"]); N = n or max(1, round((x1 - x0) / 1.0)); w = (x1 - x0) / N; zm = (z0 + z1) / 2
        for i in range(N):
            a, b = x0 + i * w, x0 + (i + 1) * w; e = .06
            for p in ((a, a + e, z0, z1), (b - e, b, z0, z1), (a + e, b - e, z0, z0 + .08), (a + e, b - e, z1 - e, z1), (a + e, b - e, zm - .025, zm + .025)): q.box(p[0], y + .05, p[2], p[1], y + .11, p[3], "upvc")
            l.glass(part, [(a + e, y + .08, z0 + .08), (b - e, y + .08, z0 + .08), (b - e, y + .08, z1 - e), (a + e, y + .08, z1 - e)])
    else: casement(q, x0, x1, z0, z1, y + .04, n or max(1, round((x1 - x0) / .62)), part, top=z1 - .38 if z1 - z0 > 1 and style["kind"] == "thirties" else None)
    if not full: return
    d = .55; y0 = y + .13; y1 = y0 + d; m = "dim"; e = .25; a, b, c, t = x0 - e, x1 + e, z0 - .12, z1 + .05
    q.flat((a, y1, c), (b - a, 0, 0), (0, 0, t - c), m); q.flat((a, y0, c), (b - a, 0, 0), (0, d, 0), m); q.flat((a, y1, t), (b - a, 0, 0), (0, -d, 0), m); q.flat((a, y0, c), (0, d, 0), (0, 0, t - c), m); q.flat((b, y1, c), (0, -d, 0), (0, 0, t - c), m)
    kind = rnd.random(); cw = min(.34, (x1 - x0) * .24); cm = "curtain" if rnd.random() < .7 else "curtain_b"
    if kind < .72:
        for lo in (x0 - .08, x1 + .08 - cw):
            k = max(4, int(cw / .05))
            for i in range(k): u0, u1 = lo + cw * i / k, lo + cw * (i + 1) / k; f = (.05, .12); q.face([(u0, y0 + f[i % 2], z0 - .06), (u1, y0 + f[(i + 1) % 2], z0 - .06), (u1, y0 + f[(i + 1) % 2], z1), (u0, y0 + f[i % 2], z1)], cm)
    else: q.flat((x0 - .02, y0 + .04, z1 - (z1 - z0) * .3), (x1 - x0 + .04, 0, 0), (0, 0, (z1 - z0) * .3), "blind")
def door(l, x0, x1, z1, m, y=0, y1=.14, trim="stonew", wall="stock"):
    l.flat((x0, y, 0), (0, y1, 0), (0, 0, z1), wall); l.flat((x1, y + y1, 0), (0, -y1, 0), (0, 0, z1), wall); l.flat((x0, y + y1, z1), (x1 - x0, 0, 0), (0, -y1, 0), trim); yy = y + y1 - .05; h = 2.0
    l.box(x0, yy - .03, 0, x0 + .06, yy + .05, z1, "upvc"); l.box(x1 - .06, yy - .03, 0, x1, yy + .05, z1, "upvc"); l.box(x0, yy - .03, z1 - .06, x1, yy + .05, z1, "upvc"); l.box(x0, yy - .03, h, x1, yy + .05, h + .05, "upvc") if z1 > 2.2 else None
    if z1 > 2.2: l.flat((x0, yy + .02, h), (x1 - x0, 0, 0), (0, 0, z1 - h), "pane")
    a, b = x0 + .06, x1 - .06; l.flat((a, yy, .0), (b - a, 0, 0), (0, 0, min(h, z1)), m); mid = (a + b) / 2; g = .07
    for p, q, c, d in ((a + g, mid - g / 2, .18, .82), (mid + g / 2, b - g, .18, .82), (a + g, mid - g / 2, .98, 1.86), (mid + g / 2, b - g, .98, 1.86)):
        l.flat((p, yy - .001, c), (q - p, 0, 0), (0, 0, d - c), "pane" if c > .9 else m)
        for r in ((p - .02, q + .02, c - .02, c), (p - .02, q + .02, d, d + .02), (p - .02, p, c, d), (q, q + .02, c, d)): l.box(r[0], yy - .014, r[2], r[1], yy, r[3], m, skip="n")
    l.box(mid - .03, yy - .05, .90, mid + .03, yy, .95, "brass"); l.box(x0 - .15, y - .3, G, x1 + .15, y + y1, -.0, "stonew", skip="b"); l.box(x0 - .15, y - .6, G, x1 + .15, y - .3, G + .06, "stonew", skip="b")
STYLE = {"terrace": {"wall": "stock", "trim": "stonew", "kind": "sash"}, "semi": {"wall": "redb", "trim": "upvc", "kind": "thirties"}, "detached": {"wall": "warmb", "trim": "stonew", "kind": "plain"}}
def body(h, l, part, col=None, far=False, stairs=None):
    q = HOUSES[h]; W, D, E = q["w"], q["d"], q["eaves"]; s = STYLE[h]; H = E - G; m = s["wall"]; full = not far; bk = l.back(); LO = [(stairs[0], stairs[2], stairs[1], stairs[3])] if stairs else []
    l.flat((0, D, G), (0, -D, 0), (0, 0, H), m); l.flat((W, 0, G), (0, D, 0), (0, 0, H), m); stairs or l.flat((0, 0, E), (W, 0, 0), (0, D, 0), "cut")
    def wall(q_, holes, mats=((G, E, m),)):
        for z0, z1, mm in mats: q_.flat((0, 0, z0), (W, 0, 0), (0, 0, z1 - z0), mm, [(a, b, c - z0, d - z0) for a, b, c, d in holes])
    if h == "terrace":
        up = [(.75, 1.65, 3.2, 4.85), (2.1, 2.95, 3.2, 4.85), (3.75, 4.65, 3.2, 4.85)] if False else [(1.0, 2.0, 3.2, 4.85), (3.55, 4.45, 3.2, 4.85)]; wall(l, [*up, (3.5, 4.5, 0, 2.55), (.45, 2.75, G, 2.6)])
        for a, b, c, d in up: window(l, a, b, c, d, part, s, 0, full, 1)
        door(l, 3.5, 4.5, 2.55, col or "door_t"); l.box(3.4, -.03, 2.55, 4.6, .02, 2.78, "stonew"); l.box(0, -.035, 2.98, W, 0, 3.06, "stonew", skip="n"); l.box(0, -.05, E - .3, W, 0, E - .22, "stonew", skip="n")
        # a bay with slanting sides
        y = -.75; a, b, c, d = .45, 1.0, 2.2, 2.75; z0, z1 = .75, 2.45
        for (px, py), (qx, qy), wn in (((a, 0), (b, y), 1), ((b, y), (c, y), 1), ((c, y), (d, 0), 1)):
            u = Vector((qx - px, qy - py, 0)); L = u.length; u /= L; n = Vector((u.y, -u.x, 0)); o = Vector((px, py, 0)); P = lambda t, z, k=0: o + u * t + n * k + Vector((0, 0, z)); l.flat(P(0, G), u * L, (0, 0, z0 - G), m); l.flat(P(0, z1), u * L, (0, 0, .17), "stonew"); bar(l, P(0, z0 - .06), u, (0, 0, 1), n, -.02, L + .02, 0, .07, -.02, .07, "stonew"); e = .07
            for t0, t1, r0, r1 in ((0, .1, z0, z1), (L - .1, L, z0, z1), (.1, L - .1, z0, z0 + e), (.1, L - .1, z1 - e, z1), (.1, L - .1, (z0 + z1) / 2 - .025, (z0 + z1) / 2 + .025)): bar(l, P(0, 0), u, (0, 0, 1), n, t0, t1, r0, r1, -.08, -.02, "upvc")
            l.glass(part, [P(.1, z0, -.05), P(L - .1, z0, -.05), P(L - .1, z1, -.05), P(.1, z1, -.05)]) if full else l.face([P(.1, z0, -.05), P(L - .1, z0, -.05), P(L - .1, z1, -.05), P(.1, z1, -.05)], "pane")
        z = 2.62; r = 3.0; T0, T1 = (.75, 0, r), (2.45, 0, r); e = .1; A = [(a - e, 0, z), (b - e * .4, y - e, z), (c + e * .4, y - e, z), (d + e, 0, z)]; l.face([A[0], A[1], T0], "slate_" if False else "slate"); l.face([A[1], A[2], T1, T0], "slate"); l.face([A[2], A[3], T1], "slate"); l.face(A[::-1], "upvc")
        for i in range(3): p, w = Vector(A[i]), Vector(A[i + 1]); l.face([p - Vector((0, 0, .1)), w - Vector((0, 0, .1)), w + Vector((0, 0, .005)), p + Vector((0, 0, .005))], "upvc")
        l.face([(a - e, 0, z - .1), (b - e * .4, y - e, z - .1), (c + e * .4, y - e, z - .1), (d + e, 0, z - .1)][::-1], "upvc")
        if full: l.flat((.45, .6, G), (2.3, 0, 0), (0, 0, 2.7 - G), "dim"); l.flat((.45, -.0, G), (0, .6, 0), (0, 0, 2.7), "dim"); l.flat((2.75, .6, G), (0, -.6, 0), (0, 0, 2.7), "dim"); l.face([(.5, 0, .72), (1.02, -.7, .72), (2.18, -.7, .72), (2.7, 0, .72), (2.7, .6, .72), (.5, .6, .72)], "dim"); [l.flat((x, -.02, z0), (.34, 0, 0), (0, 0, z1 - z0 + .1), "curtain") for x in (.55, 2.31)]
        bw = [(.7, 1.6, 3.3, 4.75), (3.4, 4.3, 3.3, 4.75), (3.35, 4.35, 1.0, 2.2), (.6, 2.6, 0, 2.2)]
    elif h == "semi":
        g0, g1 = 1.0 + 2.2, 6.1; g0 = 3.2; fl = 2.75; top = "render"; ups = [(1.1, 2.0, 3.55, 4.6)]; wall(l, [(g0, g1, 0.0, E), (.75, 1.75, 0, 2.1), (.35, .62, .9, 2.05), (1.88, 2.15, .9, 2.05), *ups], ((G, fl, m), (fl, E, top)))
        for a, b, c, d in ups: window(l, a, b, c, d, part, {**s, "wall": top}, 0, full, 1)
        for a, b in ((.35, .62), (1.88, 2.15)): window(l, a, b, .9, 2.05, part, s, 0, False, 1); l.flat((a, .16, .9), (b - a, 0, 0), (0, 0, 1.15), "dim")
        door(l, .75, 1.75, 2.1, col or "door_s", wall=m); l.box(.2, -.75, 2.32, 2.3, .0, 2.44, "upvc", skip="n"); l.face([(.15, -.8, 2.44), (2.35, -.8, 2.44), (2.35, 0, 2.8), (.15, 0, 2.8)], "clay"); [l.face(f, "upvc") for f in ([(.15, -.8, 2.44), (.15, 0, 2.8), (.15, 0, 2.44)], [(2.35, -.8, 2.44), (2.35, 0, 2.44), (2.35, 0, 2.8)])]
        for x in (.28, 2.16): l.box(x, -.7, G, x + .09, -.61, 2.32, "upvc", skip="b")
        # the bay goes up both floors, with hung tiles between the windows
        y = -.7; bz = [(G, .8, m), (2.15, 3.35, "clay"), (4.7, E, "upvc")]
        for z0, z1, mm in bz: l.flat((g0, y, z0), (g1 - g0, 0, 0), (0, 0, z1 - z0), mm); l.flat((g0, 0, z0), (0, y, 0), (0, 0, z1 - z0), mm); l.flat((g1, y, z0), (0, -y, 0), (0, 0, z1 - z0), mm)
        for z0, z1 in ((.8, 2.15), (3.35, 4.7)):
            l.box(g0 - .05, y - .05, z0 - .05, g1 + .05, 0, z0, "upvc", skip="bn"); casement(l, g0, g1, z0, z1, y, 4, part, top=z1 - .36, w=.055)
            for x, r in ((g0, 0), (g1, 1)):
                sg = lambda ya, yb, za, zb: l.box(x - (.06 if r else .004), ya, za, x + (.004 if r else .06), yb, zb, "upvc"); sg(y + .004, -.06, z0, z0 + .06); sg(y + .004, -.06, z1 - .06, z1); sg(-.06, 0, z0, z1); sg(y + .004, -.06, z1 - .39, z1 - .33); X = x - .03 if r else x + .03; l.glass(part, [(X, y, z0), (X, 0, z0), (X, 0, z1), (X, y, z1)])
            l.flat((g0, .5, z0 - .1), (g1 - g0, 0, 0), (0, 0, z1 - z0 + .1), "dim"); l.flat((g0, y, z0 - .001), (g1 - g0, 0, 0), (0, .5 - y, 0), "dim"); l.flat((g0, .5, z1), (g1 - g0, 0, 0), (0, y - .5, 0), "dim"); l.flat((g0, 0, z0), (0, .5, 0), (0, 0, z1 - z0), "dim"); l.flat((g1, .5, z0), (0, -.5, 0), (0, 0, z1 - z0), "dim")
            for lo in (g0 + .08, g1 - .5): [l.face([(lo + .07 * i, y + .12 + .06 * (i % 2), z0), (lo + .07 * (i + 1), y + .12 + .06 * ((i + 1) % 2), z0), (lo + .07 * (i + 1), y + .12 + .06 * ((i + 1) % 2), z1), (lo + .07 * i, y + .12 + .06 * (i % 2), z1)], "curtain") for i in range(6)]
        l.flat((g0, y + .01, E), (g1 - g0, 0, 0), (0, -y + .2, 0), "cut")  # its top, seen when the roof is off
        bw = [(.8, 1.7, 3.5, 4.6), (3.6, 5.6, 3.3, 4.6), (4.6, 5.6, 1.0, 2.1), (.7, 3.5, 0, 2.15)]
    else:
        ups = [(1.2, 2.9, 3.3, 4.6), (4.45, 5.55, 3.3, 4.6), (7.1, 8.8, 3.3, 4.6)]; dn = [(1.1, 3.0, .7, 2.2), (7.0, 8.9, .7, 2.2)]; wall(l, [*ups, *dn, (4.45, 5.55, 0, 2.15)])
        for a, b, c, d in [*ups, *dn]: window(l, a, b, c, d, part, s, 0, full); l.box(a - .12, -.012, d, b + .12, .01, d + .2, "stonew")
        door(l, 4.45, 5.55, 2.15, col or "door_d", wall=m); l.box(0, -.04, 2.72, W, 0, 2.84, "stonew", skip="n")
        # an open porch with its own little gable
        for x in (4.02, 5.84): l.box(x, -1.15, G, x + .14, -1.01, 2.3, "upvc", skip="b"); l.box(x - .03, -1.18, G, x + .17, -.98, G + .3, "upvc", skip="b")
        l.box(3.95, -1.2, 2.3, 6.05, 0, 2.42, "upvc", skip="n"); r = 3.15
        l.face([(3.95, -1.2, 2.42), (6.05, -1.2, 2.42), (5.0, -1.2, r)], "upvc"); l.face([(3.85, 0, 2.38), (3.85, -1.28, 2.38), (5.0, -1.28, r + .03), (5.0, 0, r + .03)], "clay"); l.face([(6.15, -1.28, 2.38), (6.15, 0, 2.38), (5.0, 0, r + .03), (5.0, -1.28, r + .03)], "clay"); l.box(4.1, -1.15, G, 5.9, 0, 0, "stonew", skip="b")
        bw = [(1.0, 2.4, 3.3, 4.6), (4.5, 5.5, 3.4, 4.6), (7.4, 8.9, 3.3, 4.6), (1.0, 4.4, 0, 2.2), (6.8, 8.2, 1.0, 2.2)]
    top = ((G, 2.75, m), (2.75, E, "render")) if h == "semi" else ((G, E, m),); wall(bk, bw, top)
    for a, b, c, d in bw: window(bk, a, b, c, d, part, {**s, "wall": "render" if h == "semi" and c > 3 else m, "kind": "sash" if h == "terrace" and c > .5 else "plain"}, 0, full, 3 if c == 0 else None)
    if far: return
    for q_, x in ((l, .12 if h != "semi" else 2.6), (bk, W - .3)): q_.cyl(x, -.06, G, E - .35, .035, "gutter", 10); [q_.box(x - .05, -.07, z, x + .05, 0, z + .04, "gutter") for z in (.6, 2.4, 4.2)]; tb = [(x, -.06, E - .37), (x, -.2, E - .22), (x, -.33, E - .24)]
def stack(l, x0, x1, y, z0, z1, m, pots=2):
    d = .95 if pots > 2 else .7; l.box(x0, y - d / 2, z0, x1, y + d / 2, z1, m, skip="b"); l.box(x0 - .05, y - d / 2 - .05, z1 - .28, x1 + .05, y + d / 2 + .05, z1 - .14, m); l.box(x0 - .04, y - d / 2 - .04, z1, x1 + .04, y + d / 2 + .04, z1 + .07, "stonew")
    for i in range(pots): yy = y - d / 2 + d * (i + .5) / pots; l.cyl((x0 + x1) / 2, yy, z1 + .07, z1 + .5, .115, "pot", 16, .09); l.cyl((x0 + x1) / 2, yy, z1 + .44, z1 + .52, .125, "pot", 16)
def baygable(l, g, cover="cover", ridge="ridge"):
    """The 1930s semi's front gable, over its bay."""
    # Each slope stops where it meets the main roof. Square at the back, it would come through into the loft.
    a, b = 3.05, 6.25; y = -.98; E = g.E; c = (a + b) / 2; hw = (b - a) / 2; R = E - .1 + hw * 1.0; yb = (R - E) / g.t_ + .1; z = E - .1
    for s in (1, -1):
        x = a if s > 0 else b; f = [(x, (z - E) / g.t_ + .1, z), (x, y, z), (c, y, R), (c, yb, R)]; k = 1 / MATS[cover][1]; uv = [(p[1] * k, (p[2] - z) * 1.414 * k) for p in f]; l.face(f if s > 0 else f[::-1], cover, uv if s > 0 else uv[::-1]); o = .12; f = [(x, y, z - .13), (c, y, R - .13), (c, y, R + .02), (x, y, z + .02)]; l.face(f if s > 0 else f[::-1], "upvc")
        f = [(x, y, z - .02), (x, 0.0, z - .02), (c, 0.0, R - .02), (c, y, R - .02)]; l.face(f if s > 0 else f[::-1], "upvc")
    f = -.7; l.face([(a + .12, f, z), (b - .12, f, z), (c, f, R - .12)], "render"); l.flat((a, y, z - .02), (b - a, 0, 0), (0, 0, .001), "upvc") if False else None; round_ridge(l, (c, y, R), (c, yb, R), ridge); l.flat((a, .0, z - .06), (b - a, 0, 0), (0, f - .03, 0), "upvc")
    for x in (c - .75, c, c + .75): hh = (1 - abs(x - c) / hw) * (R - z) - .2; l.box(x - .06, f - .02, z, x + .06, f, z + hh, "black", skip="bn")
    l.box(a + .2, f - .02, z, b - .2, f, z + .12, "black", skip="n")
def street():
    b = bucket("row"); sw = {"cover": "slate", "ridge": "ridge_s"}; cl = {"cover": "clay", "ridge": "ridge_c"}
    def fill(h, X, mx, bk, part, col=None, far=False, my=False, Y=None, colours=sw):
        g = Geo(h, "now"); l = Local(bk, X, g.W, g.D, mx, my, colours)
        if Y is not None: put = l.put; l.put = lambda p, put=put: put(p) + Vector((0, Y, 0)); bk_ = l.back; l.back = lambda: shifted(l, Y)
        body(h, l, part, col, far); shell(l, g, part, plain=True)
        if h == "semi": baygable(l, g)
        return l, g
    def shifted(l, Y):
        q = Local(l.b, l.X, l.W, l.D, l.mx, not l.my, l.swap); put = q.put; q.put = lambda p: put(p) + Vector((0, Y, 0)); q.back = lambda: l; return q
    T = HOUSES["terrace"]; R = Geo("terrace", "now").R
    for i, (X, mx, col) in enumerate(((T["x"] - 10.4, False, "door_s"), (T["x"] - 5.2, True, "door_d"), (T["x"] + 5.2, True, "bin_b"))):
        l, g = fill("terrace", X, mx, b, "glass_row", col); stack(l, 0.0 if mx else g.W - .55, .55 if mx else g.W, 4.1, g.E + 1.5, g.R + .9, "stock", 4) if i != 1 else stack(l, 0, .55, 4.1, g.E + 1.5, g.R + .9, "stock", 4)
    l, g = fill("semi", -6.6, True, b, "glass_row", "door_t", colours=cl); stack(l, 0.0, .8, 3.0, g.E + 1.4, g.R + .8, "redb", 4)
    l, g = fill("semi", 27.4, True, b, "glass_row", "door_d", colours=cl); l, g = fill("semi", 34, False, b, "glass_row", "bin_b", colours=cl); stack(l, -.4, .4, 3.0, g.E + 1.4, g.R + .8, "redb", 4)
    f = bucket("far"); x = -46; r = random.Random(2)
    for Y, my in ((-23.6 - 8.4, True), (37.5, False)):   # across the road, and the street behind
        x = -47 if my else -44
        while x < 46:
            h = r.choice(("semi", "semi", "detached", "terrace"))
            if h == "semi": fill("semi", x, True, f, "glass_far", "door_t", True, my, Y, cl); l, g = fill("semi", x + 6.6, False, f, "glass_far", "door_s", True, my, Y, cl); stack(l, -.4, .4, 3, g.E + 1.4, g.R + .8, "redb", 3); x += 13.2 + 3
            elif h == "detached": fill("detached", x, False, f, "glass_far", None, True, my, Y, cl); x += 13
            else:
                for i in range(3): l, g = fill("terrace", x, bool(i % 2), f, "glass_far", ("door_t", "door_d", "door_s")[i], True, my, Y, sw); stack(l, 0, .5, 4.1, g.E + 1.5, g.R + .9, "stock", 3); x += 5.2
                x += 3
def ground():
    b = bucket("ground"); k = props("street"); e = 48; H = G
    def lay(x0, y0, x1, y1, m, z=0): b.flat((x0, y0, H + z), (x1 - x0, 0, 0), (0, y1 - y0, 0), m)
    lay(-e, -14, e, -7.2, "road", -.1); lay(-e, -7.2, e, -5.2, "pave"); lay(-e, -16, e, -14, "pave"); b.box(-e, -7.32, H - .1, e, -7.2, H + .005, "kerb", skip="bn"); b.box(-e, -14, H - .1, e, -13.88, H + .005, "kerb", skip="bs"); x = -e
    while x < e: b.flat((x, -10.65, H - .096), (2.2, 0, 0), (0, .1, 0), "paint"); x += 5
    lay(-e, -21, e, -16, "grass"); plots = [(-31.2, 5.2, "t"), (-26, 5.2, "t"), (-20.8, 5.2, "t"), (-15.6, 5.2, "t"), (-8.5, 8.5, "s"), (0, 9.3, "s"), (9.3, 15.4, "d"), (24.7, 9.3, "s"), (34, 9.3, "s")]
    lay(-e, -5.2, -31.2, 22.8, "grass"); lay(43.3, -5.2, e, 22.8, "grass"); lay(-10.4, -5.2, -8.5, 22.8, "drive")
    bs = [bush(1, n=420, leaf=.098, m="hedge"), bush(2, .42, .62, 360, .09, "hedge2"), bush(3, .55, 1.05, 480, .11, "hedge"), bush(5, .5, .9, 420, .103, "leaf2")]
    def hedge(x0, y0, x1, y1, h, m="hedge"):
        """A clipped hedge: a dark block with leaves standing off it."""
        r = random.Random(int(x0 * 7 + y0 * 13)); v = []; f = []; A = [((x0, y0), (x1 - x0, 0), (0, -1)), ((x1, y0), (0, y1 - y0), (1, 0)), ((x1, y1), (x0 - x1, 0), (0, 1)), ((x0, y1), (0, y0 - y1), (-1, 0))]; b.box(x0 + .04, y0 + .04, H, x1 - .04, y1 - .04, H + h - .05, "hedge", skip="b")
        def leaf(p, n): d = (Vector(n) + Vector((r.uniform(-.8, .8), r.uniform(-.8, .8), r.uniform(-.3, .9)))).normalized(); s = d.cross(Vector((r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(-1, 1)))).normalized(); L = r.uniform(.062, .105); p = Vector(p); i = len(v); w = s * L * .3; v.extend([p, p + d * L * .5 + w, p + d * L, p + d * L * .5 - w]); f.append((i, i + 1, i + 2, i + 3))
        for (ox, oy), (ux, uy), n in A:
            L = math.hypot(ux, uy)
            for _ in range(int(L * h * 100)): t = r.random(); leaf((ox + ux * t - n[0] * .03, oy + uy * t - n[1] * .03, H + r.random() * h), (*n, 0))
        for _ in range(int((x1 - x0) * (y1 - y0) * 110)): leaf((r.uniform(x0, x1), r.uniform(y0, y1), H + h - .05), (0, 0, 1))
        me = bpy.data.meshes.new("hedge"); me.from_pydata([tuple(q) for q in v], [], f); me.uv_layers.new(name="UVMap"); me.materials.append(mat(m)); k.add(me, 0, 0, 0)
    def low(x0, x1, y, m, h=.62): b.box(x0, y - .11, H, x1, y + .11, H + h, m, skip="b"); b.box(x0 - .02, y - .14, H + h, x1 + .02, y + .14, H + h + .06, "stonew")
    for x, w, t in plots:
        x1 = x + w; r = random.Random(int(x * 3 + 500))
        if t == "t":
            m = int(round((x + 31.2) / 5.2)) % 2; p0, p1 = (x + 3.45, x + 4.55) if not m else (x + .65, x + 1.75)
            lay(x, -5.2, p0, 0, "slate2" if False else "patio"); lay(p0, -5.2, p1, 0, "pave", .01); lay(p1, -5.2, x1, 0, "patio"); low(x + .12, p0 - .05, -5.05, "stock"); low(p1 + .05, x1 - .02, -5.05, "stock"); b.box(x - .1, -5, H, x + .1, -.1, H + .62, "stock", skip="b"); b.box(x - .13, -5, H + .62, x + .13, -.1, H + .68, "stonew")
            a, c = (x + .25, p0 - .25) if not m else (p1 + .25, x1 - .25); [k.add(r.choice(bs[:2]), q, -4.55, H, q, .62) for q in np.arange(a + .3, c - .2, .62)]
        else:
            side = x if x < 0 or 24 < x < 30 else x1; dr = (x, x + 2.6) if side == x and t != "d" else (x1 - 2.9, x1); gx = (dr[1], x1) if dr[0] == x else (x, dr[0]); lay(*[dr[0], -5.2, dr[1], 0], "drive"); lay(gx[0], -5.2, gx[1], 0, "grass"); hc = "redb" if t == "s" else "warmb"
            dx = {"s": 1.25 if x in (0, 34) else 8.5 - 1.25 if x < 0 else 8.05, "d": 12 + 5 - 9.3}[t] + x; lay(dx - .6, -5.2, dx + .6, -.3, "pave", .012)
            if t == "d": hedge(gx[0] + .1, -5.1, dx - .75, -4.45, 1.0); hedge(dx + .75, -5.1, gx[1] - .1, -4.45, 1.0)
            else: [low(a, c, -5.05, hc) for a, c in ((gx[0] + .1, dx - .7), (dx + .7, gx[1] - .1)) if c - a > .3]
            y = -.55; [k.add(r.choice(bs), q, -1.35 if t == "s" else -.5, H, q, r.uniform(.55, .85)) for q in np.arange(gx[0] + .5, gx[1] - .3, .75) if abs(q - dx) > 1.3]
        # behind: a patio, a lawn, a fence each side
        lay(x, 8.0, x1, 11.2, "patio"); lay(x, 11.2, x1, 22.8, "grass"); lay(x, 0, x1, 8.0, "drive")
        for fx in (x,) if x < 34 else (x, x1): fence(b, fx, 8.6, fx, 22.8)
        fence(b, x, 22.8, x1, 22.8)
        for y in np.arange(12, 22.3, 1.0): k.add(r.choice(bs), x + .55 + r.uniform(-.1, .15), y + r.uniform(-.2, .2), H, y, r.uniform(.7, 1.1)); k.add(r.choice(bs), x1 - .55 - r.uniform(-.1, .15), y + r.uniform(-.2, .2), H, y * 2, r.uniform(.7, 1.1)) if r.random() < .75 else None
        for q in np.arange(x + 1.2, x1 - .8, .9): k.add(r.choice(bs), q, 22.2, H, q, r.uniform(.8, 1.25)) if r.random() < .8 else None
    lay(-e, 22.8, e, 37.5, "grass"); lay(-e, 37.5, e, 46, "grass"); lay(-e, -29, e, -21, "grass")
    for x in (-18.4, 2.9, 17.0): k.add(load("outdoor_table_chair_set_01"), x, 9.8, H, .4)
    k.add(load("covered_car"), 23.2, -2.9, H, 0, 1.0)
    for x, m in ((-9.8, "bin_g"), (-9.1, "bin_b"), (8.7, "bin_g"), (-17.0, "bin_b")):
        y = .9 if x != -17.0 else -.55; k.add(soft([(-.27, -.33, .08, .27, .33, .95, .04, m), (-.29, -.38, .93, .29, .36, 1.03, .03, m), (-.24, .24, 0, .24, .34, .16, .04, "black")]), x, y, H)
    for x in (-29.4, 26, 40): k.add(tube([(x, -7.0, H), (x, -7.0, 5.6), (x, -7.12, 5.85), (x, -7.6, 5.95)], .045, "gutter", 10), 0, 0); k.add(soft([(x - .11, -8.05, 5.9, x + .11, -7.55, 5.98, .02, "gutter")]), 0, 0)
    # A downpipe where the two semis meet: the join between them is a hairline that twinkles.
    for y in (-.05, 8.45): k.add(tube([(0, y, H), (0, y, 5.05)], .04, "gutter", 10), 0, 0)
    for i in range(12): hedge(-46 + i * 8, -16.9, -46 + i * 8 + 5.6, -16.3, 1.0) if i % 3 else None
def fence(b, x0, y0, x1, y1):
    h = 1.7; w = max(abs(x1 - x0), abs(y1 - y0)); b.box(x0 - .02, y0 - .02, G, x1 + .02, y1 + .02, G + h, "fence", skip="b"); n = int(w / 1.83)
    for i in range(n + 1): t = i / max(n, 1); x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t; b.box(x - .05, y - .05, G, x + .05, y + .05, G + h + .08, "post", skip="b")
TREES = [(-24, 20.5, .5, 0), (-12.5, 21, .55, 1), (-5.2, 19.8, .42, 0), (7.6, 20.8, .5, 1), (22.5, 19.5, .55, 0), (30, 21, .5, 1), (-33.5, 14, .6, 1), (44, 12, .6, 0), (-28, 27.5, .6, 1), (-8, 29, .62, 0), (6, 28, .55, 1), (19, 28.5, .6, 0), (35, 29, .6, 1), (-37, -3.5, .5, 0), (45, -4, .55, 1), (-30, -17.8, .42, 1), (-3.5, -17.6, .45, 0), (24.5, -17.8, .42, 1), (10, -17.9, .36, 0)]; TREES = [(x, y, round(z * (.62 if y > 18 else 1), 3), k) for x, y, z, k in TREES]; TURN = (0, 2.2)

def build(only=None):
    street(); ground()
    for h in HOUSES:
        q = HOUSES[h]; l = Local(bucket(f"body_{h}"), q["x"], q["w"], q["d"]); body(h, l, "glass_body", stairs=q["stairs"])
        if h == "detached": stack(l, -.62, 0, 4.2, G, Geo(h, "now").R + .8, "warmb", 2); l.box(-.68, 3.5, G, 0, 4.9, 3.0, "warmb", skip="b")
        for t in TYPES[h]:
            g = Geo(h, t); part = f"roof_{h}_{t}"; l = Local(bucket(part), g.X, g.W, g.D); l.up = True; gp = f"glass_{h}_{t}"
            if g.c.get("mansard"): mansard(l, g, gp)
            else: shell(l, g, gp)
            if h == "semi": baygable(l, g)
            l.up = False; loft(g)
            # What shows once the roof is off, lit along with the room: the tops of the walls, and the ends of next door's roof.
            i = Local(bucket(f"in_{h}_{t}"), g.X, g.W, g.D); q_ = q["stairs"]; st_ = [(q_[0], q_[2], q_[1], q_[3])] if t != "now" else []; e = .3
            i.flat((0, 0, g.E), (g.W, 0, 0), (0, g.D, 0), "cut", [(e, g.W - e, e, g.D - e)]); i.flat((e, e, g.E - .04), (g.W - 2 * e, 0, 0), (0, g.D - 2 * e, 0), "wool", [tuple(v - e for v in w) for w in st_])
            for p, d in (((e, e), (g.W - 2 * e, 0)), ((g.W - e, e), (0, g.D - 2 * e)), ((g.W - e, g.D - e), (2 * e - g.W, 0)), ((e, g.D - e), (0, 2 * e - g.D))): i.flat((*p, g.E), (*d, 0), (0, 0, -.04), "cut")
            for x, m, right in {"terrace": ((-.001, "stock", 0), (g.W + .001, "stock", 1)), "semi": ((-.001, "redb", 0),), "detached": ()}[h]:
                f = [(x, 0, g.E - .1), (x, g.D, g.E - .1), (x, g.D / 2, Geo(h, "now").R)]; i.face(f if not right else f[::-1], m)
    obs = {n: b.build() for n, b in B.items()}; pr = {n: p.build() for n, p in P.items() if p.items}; gl = []
    for n, o in pr.items(): o.name = n + "_props"
    for n, L in GL.items():
        v = []; f = []
        for q in L: i = len(v); v += q; f.append(tuple(range(i, i + len(q))))
        me = bpy.data.meshes.new("glass"); me.from_pydata([tuple(p) for p in v], [], f); me.materials.append(mat("glass")); o = bpy.data.objects.new(n, me); bpy.context.scene.collection.objects.link(o); gl.append(o); o["part"] = n
        if tags(n)[1] and not n.startswith("glass_in"): o.name = "lift_" + n
    for n, o in [*obs.items(), *pr.items()]: TAG[o.name] = tags(n)
    return obs, pr, gl
def tags(n): q = n.split("_"); h = next((w for w in q if w in HOUSES), None); t = next((w for w in q if w in ("now", "light", "dormer", "mansard", "hip")), None); return (h, t) if t else (None, None)
OPEN = [False]; LAMP_K = .8; LAMPY = lambda n: n[:3] == "in_"; LIFT = {}
def lamps(on):
    """The second light every loft gets: the sun and sky falling straight in, with its roof off."""
    OPEN[0] = on
    for o in bpy.data.objects:
        if o.type != "MESH" or not o.name.startswith("in_") or "lift" not in o.data.attributes: continue
        if o.name not in LIFT:
            v = np.zeros(len(o.data.vertices), bool); up = np.zeros(len(o.data.polygons), np.int32 if o.data.attributes["lift"].data_type == "INT" else bool); o.data.attributes["lift"].data.foreach_get("value", up)
            for p in np.nonzero(up)[0]: v[list(o.data.polygons[p].vertices)] = True
            LIFT[o.name] = np.zeros(len(v), bool), v
        was, v = LIFT[o.name]
        if len(v) != len(o.data.vertices): continue  # its ceiling is a thing of its own by now
        if bool(was.any()) == on: continue
        co = np.empty(len(v) * 3, np.float32); o.data.vertices.foreach_get("co", co); co = co.reshape(-1, 3); co[v, 2] += 90 if on else -90; o.data.vertices.foreach_set("co", co.ravel()); o.data.update(); LIFT[o.name] = (v if on else np.zeros(len(v), bool)), v
def show(name):
    """The loft this part belongs to, and the other two houses as they are now."""
    h, t = tags(name); on = {k: "now" for k in HOUSES}; room = name.startswith("in_") and t != "now" and not OPEN[0]; w = bpy.context.scene.world
    # Rooms get a brighter sky than the street does, as a photographer would light them: softer shadows, and white walls that look white.
    if w: w.node_tree.nodes["Background"].inputs[1].default_value = 2.8 if room else 1; bpy.data.objects["sun"].data.energy = 9.5 if room else 7.4
    if h: on[h] = t
    for o in bpy.data.objects:
        q = TAG.get(o.name) or ((o["tag"][0], o["tag"][1]) if o.get("tag") else None)
        if q and q[0]: o.hide_render = on[q[0]] != q[1] or (OPEN[0] and q[0] == h and (o.type == "LIGHT" or o.name[:4] in ("lift", "roof")))
AZ, EL = math.radians(238), math.radians(47); SUNDIR = (math.sin(AZ) * math.cos(EL), math.cos(AZ) * math.cos(EL), math.sin(EL))
def tidy(name, o, a):
    """The top of a wall is lit boxed in by its eaves, so it bakes black, and shows once the roof is off or a gable takes the eaves' place. Give it the light from just under them."""
    if name[:5] != "body_": return
    q = HOUSES[name[5:]]; zb = q["eaves"] - OV * tan(q["pitch"]) - .17; me = o.data; me.calc_loop_triangles(); uv = me.uv_layers["light"].data; S = a.shape[0]; at = []; pos = []; nor = []
    for t in me.loop_triangles:
        n = t.normal; P = np.array([me.vertices[v].co for v in t.vertices])
        lid = n.z > .9 and P[:, 2].min() > q["eaves"] - .01
        if (abs(n.z) > .1 and not lid) or P[:, 2].max() < zb - .08 or (P[:, 1].max() < -.3 and not lid): continue
        U = np.array([uv[i].uv for i in t.loops]) * S - .5; lo = np.floor(U.min(0) - 1).astype(int).clip(0, S - 1); hi = np.ceil(U.max(0) + 1).astype(int).clip(0, S - 1); X, Y = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1)); A = np.c_[U, np.ones(3)].T
        if abs(np.linalg.det(A)) < 1e-6: continue
        w = np.linalg.solve(A, np.stack([X.ravel(), Y.ravel(), np.ones(X.size)])).T; e = 1.2 / max(np.ptp(U, 0).min(), 1); k = w.min(1) > -min(e, .5); at.append(np.c_[S - 1 - Y.ravel()[k], X.ravel()[k]]); pos.append(w[k] @ P); nor.append(np.tile(np.array(n), (k.sum(), 1)))
    at, pos, nor = map(np.concatenate, (at, pos, nor)); c = a[at[:, 0], at[:, 1], :3]; src = (pos[:, 2] > zb - .08) & (pos[:, 2] < zb - .01) & (c.max(1) > .02); done = 0
    # What faces up at that height only ever shows in open sun, so it gets the light of the brightest walls.
    lid = nor[:, 2] > .9; lum = a[..., :3].max(2); a[at[lid, 0], at[lid, 1], :3] = np.median(a[lum > np.percentile(lum[lum > 0], 95)], 0)[:3]
    for n in np.unique(np.round(nor, 1), axis=0):
        if n[2] > .5: continue
        same = np.abs(nor - n).max(1) < .1; i = np.nonzero(same & (pos[:, 2] >= zb - .01))[0]; j = np.nonzero(same & src)[0]
        if not len(i) or not len(j): continue
        for b in np.array_split(i, len(i) // 2000 + 1): d = ((pos[b][:, None, :2] - pos[j][None, :, :2]) ** 2).sum(2); near = np.argpartition(d, min(8, len(j) - 1), 1)[:, :8]; a[at[b, 0], at[b, 1], :3] = c[j][near].mean(1); done += len(b)
    print(name, "wall tops lit from below the eaves:", done, flush=True)
def light(trees=True):
    import school as S
    S.LAMPS = []; keep = S.TREES, S.SUNDIR, S.SUN; S.TREES = TREES; S.SUNDIR = SUNDIR; S.SUN = 7.4; S.light(trees); bpy.context.scene.world.node_tree.nodes["Environment Texture"].image = bpy.data.images.load(f"{ART}/{SKYFILE}.hdr"); S.TREES, S.SUNDIR, S.SUN = keep; bpy.data.objects["sun"].data.color = (1, .945, .87)
    for h, t, c, n, w, H in PORT:
        l = bpy.data.lights.new("portal", "AREA"); l.shape = "RECTANGLE"; l.size = w; l.size_y = H; l.cycles.is_portal = True; o = bpy.data.objects.new("portal", l); n = Vector(n).normalized(); o.location = Vector(c) + n * .08; o.rotation_euler = n.to_track_quat("Z", "Y").to_euler(); o["tag"] = [h, t]; bpy.context.scene.collection.objects.link(o)
    for h, t, c, e in BULBS: l = bpy.data.lights.new("bulb", "POINT"); l.energy = e; l.color = (1, .87, .72); l.shadow_soft_size = .05; o = bpy.data.objects.new("bulb", l); o.location = c; o["tag"] = [h, t]; bpy.context.scene.collection.objects.link(o)
    show("roof_terrace_now")
from school import cycles
SKYFILE = "sky_loft"; KEEP_LIFT = True; EXACT = ["row", "body_semi", "body_terrace", *[f"roof_{h}_{t}" for h in ("terrace", "semi") for t in TYPES[h]]]; ALSO = ["slate", "clay", "concrete", "zinc_seam", "cedar"]
SIZE = {"ground": 4096, "row": 2560, "far": 2560, **{f"body_{h}": 1792 for h in HOUSES}, **{f"roof_{h}_{t}": 1152 for h in HOUSES for t in TYPES[h]}, **{f"in_{h}_{t}": 1408 if t != "now" else 896 for h in HOUSES for t in TYPES[h]}}
SAMPLES = lambda n: 56 if n[:3] == "in_" else 24; CALM = lambda n: .55 if n[:3] == "in_" else 0; VSAMPLES = lambda n: 28 if n[:6] == "street" else 120; SOFTEN = 2; PUBLISH = ["TREES", "SOLID"]
if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True); obs, pr, gl = build(); light()
    for n, o in [*obs.items(), *pr.items()]: print("PART", o.name, len(o.data.polygons), len(o.data.vertices))
    for o in gl: o.hide_render = True
    q_ = int(os.environ.get("W", 960)); cycles(24, q_, int(q_ * .625)); sc = bpy.context.scene; c = bpy.data.cameras.new("c"); co = bpy.data.objects.new("c", c); sc.collection.objects.link(co); sc.camera = co
    V = {"t": ((-23, -11.5, 2.2), (-18.4, 3, 4.6), 30, 0, "roof_terrace_now"), "s": ((9, -11, 2.4), (3.3, 3, 4.2), 30, 0, "roof_semi_light"), "d": ((9, -12, 2.4), (17, 3, 4.2), 28, 0, "roof_detached_hip"), "tb": ((-13, 20, 8), (-18.2, 4, 5), 32, .4, "roof_terrace_dormer"), "sb": ((9, 20, 8), (3.3, 4, 5), 32, .4, "roof_semi_hip"), "tm": ((-23, -12, 5), (-18.4, 3, 5.6), 32, 0, "roof_terrace_mansard"), "db": ((22, 20, 9), (17, 4, 5), 32, .4, "roof_detached_dormer"), "all": ((6, -34, 22), (0, 6, 2), 26, 0, "roof_semi_now"),
         "it": ((-18.6 + 2.2, 7.4, 7.25), (-19.5, 2, 6.4), 17, 1.4, "in_terrace_dormer"), "il": ((-16.2, 4.9, 7.2), (-19.8, 3.4, 6.3), 17, 1.4, "in_terrace_light"), "idb": ((20.2, 4.2, 7.1), (21.6, 6.0, 6.0), 15, 1.4, "in_detached_hip"), "im": ((-16.2, 7.0, 7.2), (-19.6, 3, 6.3), 17, 1.4, "in_terrace_mansard"), "ish": ((4.0, 3.2, 7.1), (1.8, 7.5, 6.3), 17, 1.4, "in_semi_hip"), "ib": ((4.45, 5.4, 7.05), (6.1, 6.3, 6.1), 15, 1.4, "in_semi_hip"), "id": ((19.6, 5.0, 7.1), (13.5, 3.8, 6.2), 17, 1.4, "in_detached_hip"), "now": ((-16.4, 5.4, 6.9), (-19.6, 3.6, 6), 17, 2.4, "in_terrace_now")}
    for n in (sys.argv[1].split(",") if len(sys.argv) > 1 else V):
        p, t, f, ex, part = V[n]; show(part); co.location = p; co.rotation_euler = (Vector(t) - Vector(p)).to_track_quat("-Z", "Y").to_euler(); c.lens = f; c.sensor_width = 36; sc.view_settings.exposure = ex; sc.render.filepath = f"/tmp/l_{n}.png"; bpy.ops.render.render(write_still=True)
