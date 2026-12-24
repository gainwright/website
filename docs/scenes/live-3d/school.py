"""Tarnbeck, a made-up school: library, classroom, reception and science lab along the front, a sports hall behind."""
import json, math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from kit import _src
random.seed(4); PI = math.pi
ARTUV = json.load(open(f"{ART}/regions.json"))
CEIL, WALL, ROOF, HALL_Z, HALL_ROOF = 3.2, 3.42, 3.95, 7.6, 8.4
Y1 = 9.0; C0, C1 = 9.2, 11.5; HY0, HY1 = 11.7, 24.7; HX0, HX1 = 14.6, 36.6
ROOMS = {"library": (0, 11), "classroom": (11.2, 20.2), "lobby": (20.4, 26.4), "lab": (26.6, 36.6)}
B = {}; P = {}
def bucket(n): return B.setdefault(n, Bucket(n))
def props(n): return P.setdefault(n, Props(n + "_props"))

def inner(b, side, x0, x1, y0, y1, z0, z1, m, ops=(), depth=.1, rev="white"):
    """An inside wall face with openings (along, along, z, z) and the half of each reveal nearest the room."""
    if side in "sn":
        y = y0 if side == "s" else y1; q = -1 if side == "s" else 1; L = x1 - x0
        if side == "s": b.flat((x1, y, z0), (-L, 0, 0), (0, 0, z1 - z0), m, [(x1 - o[1], x1 - o[0], o[2] - z0, o[3] - z0) for o in ops])
        else: b.flat((x0, y, z0), (L, 0, 0), (0, 0, z1 - z0), m, [(o[0] - x0, o[1] - x0, o[2] - z0, o[3] - z0) for o in ops])
        for a0, a1, c0, c1 in ops: hole(b, "y", a0, a1, c0, c1, y, y + q * depth, rev, c0 > z0 + .01)
    else:
        x = x0 if side == "w" else x1; q = -1 if side == "w" else 1; L = y1 - y0
        if side == "w": b.flat((x, y0, z0), (0, L, 0), (0, 0, z1 - z0), m, [(o[0] - y0, o[1] - y0, o[2] - z0, o[3] - z0) for o in ops])
        else: b.flat((x, y1, z0), (0, -L, 0), (0, 0, z1 - z0), m, [(y1 - o[1], y1 - o[0], o[2] - z0, o[3] - z0) for o in ops])
        for a0, a1, c0, c1 in ops: hole(b, "x", a0, a1, c0, c1, x, x + q * depth, rev, c0 > z0 + .01)
def hole(b, ax, a0, a1, z0, z1, p, q, m, sill=True):
    lo, hi = min(p, q), max(p, q); T = (lambda a, d, z: (a, d, z)) if ax == "y" else (lambda a, d, z: (d, a, z)); s = 1 if ax == "y" else -1
    def f(pts): b.face(pts if s > 0 else pts[::-1], m)
    f([T(a0, hi, z0), T(a0, lo, z0), T(a0, lo, z1), T(a0, hi, z1)][::1]); f([T(a1, lo, z0), T(a1, hi, z0), T(a1, hi, z1), T(a1, lo, z1)])
    f([T(a0, lo, z1), T(a1, lo, z1), T(a1, hi, z1), T(a0, hi, z1)][::-1])
    f([T(a0, lo, z0), T(a1, lo, z0), T(a1, hi, z0), T(a0, hi, z0)])
G = []  # glass panes: (axis, a0, a1, z0, z1, position)
def window(ax, a0, a1, z0, z1, d, n, transom=None, w=.055, dep=.09, m="frame", gap=None):
    """Frame bars and one pane of glass, in the outside mesh."""
    b = bucket("ext"); bx = (lambda p, q, r, s: b.box(p, d - dep / 2, r, q, d + dep / 2, s, m)) if ax == "y" else (lambda p, q, r, s: b.box(d - dep / 2, p, r, d + dep / 2, q, s, m))
    bx(a0, a1, z0, z0 + w); bx(a0, a1, z1 - w, z1)
    for i in range(n + 1): c = a0 + w / 2 + (a1 - a0 - w) * i / n; bx(c - w / 2, c + w / 2, z0 + w, z1 - w)
    if transom:
        for i in range(n): c0 = a0 + w + (a1 - a0 - w) * i / n; bx(c0, c0 + (a1 - a0 - w) / n - w, transom, transom + w)
    G.append((ax, a0, a1, z0, z1, d))
def art(b, k, side, a, z, w, h, at, frame=None):
    """A poster or sign flat on a wall. side is the way it faces, a is its middle along the wall."""
    d = .012; s = {"n": 1, "s": -1, "e": 1, "w": -1}[side]
    if frame:
        t = .03; q = (a - w / 2 - t, a + w / 2 + t)
        (b.box(q[0], min(at, at + s * d), z - h / 2 - t, q[1], max(at, at + s * d), z + h / 2 + t, frame) if side in "ns" else b.box(min(at, at + s * d), q[0], z - h / 2 - t, max(at, at + s * d), q[1], z + h / 2 + t, frame)); d += .004
    p = at + s * d; z0 = z - h / 2
    o, u = {"s": ((a - w / 2, p, z0), (w, 0, 0)), "n": ((a + w / 2, p, z0), (-w, 0, 0)), "e": ((p, a - w / 2, z0), (0, w, 0)), "w": ((p, a + w / 2, z0), (0, -w, 0))}[side]
    b.flat(o, u, (0, 0, h), "art", uv=ARTUV[k])
def ceiling(b, x0, x1, y0, y1, panels, m="ceil", holes=()):
    b.up = True; ps = [(x - x0, x + w - x0, y1 - y - h, y1 - y) for x, y, w, h in panels]
    b.flat((x0, y1, CEIL), (x1 - x0, 0, 0), (0, y0 - y1, 0), m, ps + [(h[0] - x0, h[1] - x0, y1 - h[3], y1 - h[2]) for h in holes])
    for x, y, w, h in panels: b.flat((x, y + h, CEIL + .004), (w, 0, 0), (0, -h, 0), "panel")
    b.up = False
def skirting(b, x0, x1, y0, y1, gaps=(), m="white"):
    for side, (p, q) in {"s": (x0, x1), "n": (x0, x1), "w": (y0, y1), "e": (y0, y1)}.items():
        cuts = sorted([(g[1], g[2]) for g in gaps if g[0] == side]); a = p
        for c0, c1 in cuts + [(q, q)]:
            if c0 - a > .02: b.box(*{"s": (a, y0, 0, c0, y0 + .018, .11), "n": (a, y1 - .018, 0, c0, y1, .11), "w": (x0, a, 0, x0 + .018, c0, .11), "e": (x1 - .018, a, 0, x1, c0, .11)}[side], m, skip="b")
            a = c1
def small(b): return bucket(b.name + "_small")
def books(b, x0, x1, y, z, h, face, depth=.19, fill=.93, along="x"):
    """A run of cloth-bound books. face is the side the spines are on (+1 or -1)."""
    b = small(b); a = x0; end = x0 + (x1 - x0) * fill
    while a < end:
        t = random.uniform(.018, .05); q = h * random.uniform(.68, .96); d = depth * random.uniform(.78, 1); m = f"bk{random.randrange(8)}"; back = y - face * depth / 2; f = back + face * d
        lo, hi = min(back, f), max(back, f)
        (b.box(a, lo, z, a + t * .94, hi, z + q, m, skip="b") if along == "x" else b.box(lo, a, z, hi, a + t * .94, z + q, m, skip="b")); a += t
def table(b, x0, y0, x1, y1, h, top="oak", leg="frame", t=.035, r=.04):
    b.box(x0, y0, h - t, x1, y1, h, top)
    for x in (x0 + .05, x1 - .05 - r):
        for y in (y0 + .05, y1 - .05 - r): b.box(x, y, 0, x + r, y + r, h - t, leg, skip="tb")
def laptop(b, x, y, z, rot):
    c, s = math.cos(rot), math.sin(rot); T = lambda u, v, w: (x + c * u - s * v, y + s * u + c * v, z + w)
    b.box(x - .16, y - .11, z, x + .16, y + .11, z + .016, "steel", rot=rot)
    b.face([T(-.15, .115, .02), T(.15, .115, .02), T(.15, .19, .225), T(-.15, .19, .225)], "art", [(ARTUV["screen"][i], ARTUV["screen"][j]) for i, j in ((0, 1), (2, 1), (2, 3), (0, 3))])
    b.face([T(.16, .122, .01), T(-.16, .122, .01), T(-.16, .198, .235), T(.16, .198, .235)], "steel")

SEATS = {}; DOOR = 2.35
# ---- openings, shared by the inside and outside faces
FRONT = {"library": [(.7, 10.3, .42, 3.0)], "classroom": [(11.9, 19.5, .85, 3.0)], "lobby": [(20.7, 26.1, 0, 3.05)], "lab": [(27.3, 35.9, 1.0, 3.0)]}
CORR = {"library": [(8.6, 10.4, 0, DOOR), (1, 7.6, 2.45, 3.0)], "classroom": [(18.6, 19.7, 0, DOOR), (11.8, 17.9, 2.45, 3.0)], "lab": [(27.1, 28.2, 0, DOOR), (29, 35.9, 2.45, 3.0)]}
WESTLIB = [(2.2, 6.8, .42, 3.0)]; HALLDOOR = (22.4, 24.4, 0, DOOR); YARD = [(1, 6, .5, 3.0), (7.4, 9.2, 0, DOOR), (10, 13.4, .5, 3.0)]
SOUTHCL = [(15.4, 35.8, 4.7, 6.9)]; NORTHCL = [(15.4, 35.8, 3.6, 6.9)]; EASTH = [(20.3, 24.0, 0, 3.2)]; ENDW = [(9.5, 11.2, 0, 3.0)]; ENDE = [(9.5, 11.2, .5, 3.0)]
LIGHTWELL = [(x, x + 1.6, 9.65, 11.05) for x in (3, 8.4, 14, 29, 33.4)]

def shell(n, wm, floor, panels, gaps=(), fins=None, west=None, east=None, turn=False, ceil="ceil"):
    b = bucket(n); x0, x1 = ROOMS[n]
    b.flat((x0, 0, 0), (x1 - x0, 0, 0), (0, Y1, 0), floor, turn=turn)
    inner(b, "s", x0, x1, 0, Y1, 0, CEIL, wm[0], FRONT[n], .16); inner(b, "n", x0, x1, 0, Y1, 0, CEIL, wm[1], CORR[n])
    inner(b, "w", x0, x1, 0, Y1, 0, CEIL, wm[2], west or []); inner(b, "e", x0, x1, 0, Y1, 0, CEIL, wm[3], east or [])
    ceiling(b, x0, x1, 0, Y1, panels, ceil)
    skirting(b, x0, x1, 0, Y1, [("n", CORR[n][0][0], CORR[n][0][1]), *gaps]); return b
def door(ax, a0, a1, d, leafs=1, m="oak", swing=None):
    """A leaf with a narrow window, standing open against the wall or shut."""
    b = bucket("ext"); w = (a1 - a0) / leafs
    for i in range(leafs):
        p, q = a0 + i * w + .03, a0 + (i + 1) * w - .03; g = (p + w * .60, p + w * .78) if i == 0 else (p + w * .16, p + w * .34)
        for u0, u1, z0, z1 in ((p, g[0], 0.01, DOOR - .05), (g[1], q, .01, DOOR - .05), (g[0], g[1], .01, .8), (g[0], g[1], 1.9, DOOR - .05)):
            b.box(*((u0, d - .022, z0, u1, d + .022, z1) if ax == "y" else (d - .022, u0, z0, d + .022, u1, z1)), m)
        G.append((ax, g[0], g[1], .8, 1.9, d)); h = q - .1 if i == 0 else p + .06
        for s in (-1, 1): b.box(*((h, d + s * .06 - .012, .85, h + .03, d + s * .06 + .012, 1.35) if ax == "y" else (d + s * .06 - .012, h, .85, d + s * .06 + .012, h + .03, 1.35)), "steel")

def classroom():
    x0, x1 = ROOMS["classroom"]; pan = [(x, y, 1.2, .6) for x in (12.4, 14.8, 17.2) for y in (1.8, 4.2, 6.6)] + [(18.9, y, .6, .6) for y in (1.8, 4.2, 6.6)]
    b = shell("classroom", ("wall", "wall", "wall", "wall_blue"), "laminate", pan); p = props("classroom")
    b.box(x0, 2.35, .86, x0 + .035, 6.65, 2.24, "frame"); art(b, "wb_class", "e", 4.5, 1.55, 4.2, 1.31, x0 + .035); b.box(x0, 2.4, .8, x0 + .11, 6.6, .83, "steel")
    b.box(x0 + .02, 4.1, 2.62, x0 + .5, 4.9, 2.72, "white")  # projector
    for i, y in enumerate((.95, 1.72, 7.25, 8.0)): art(b, f"p{(i, 1, 3, 5)[i] if i else 0}", "e", y, 1.62, .6, .85, x0)
    # back wall: work on display, low shelves
    b.box(x1 - .025, 1.2, 1.15, x1, 6.4, 2.6, "cream")
    for i in range(10): art(b, f"k{i}", "w", 1.75 + (i % 5) * 1.02, 2.22 - (i // 5) * .68, .42, .6, x1 - .025 + random.uniform(-.002, 0))
    sh = load("wooden_display_shelves_01")
    for y in (7.0, 8.15): p.add(sh, x1 - .2, y, 0, PI)
    for y in (6.65, 7.0, 7.35, 7.8, 8.15, 8.5):
        for z in (.44, .82, 1.19): 
            if random.random() < .8: books(b, y - .14, y + .15, x1 - .2, z, .3, -1, fill=random.uniform(.5, 1), along="y")
    # window sill counter
    b.box(x0 + .3, 0, .79, x1 - .3, .34, .83, "oak"); 
    for x in (13.2, 15.4, 17.7): b.box(x - .02, 0, 0, x + .02, .32, .79, "white")
    ch, dk = load("SchoolChair_01", decimate=.5), load("SchoolDesk_01", decimate=.6); nb = load("binder_notebook", only=["binder_notebook_closed"], decimate=.12, key="nb"); SEATS["classroom"] = []
    for r in range(5):
        for c in range(5):
            x, y = 14.25 + r * 1.22, 1.35 + c * 1.42; j = random.uniform(-.05, .05)
            p.add(dk, x, y, 0, PI / 2 + j); p.add(ch, x + .52 + random.uniform(-.04, .1), y + random.uniform(-.04, .04), 0, -PI / 2 + random.uniform(-.16, .16))
            SEATS["classroom"].append((round(x + .55, 2), round(y, 2), r + 1, c + 1))
            if random.random() < .55: b.box(x - .1, y - .15, .885, x + .1, y + .13, .895 + random.random() * .02, random.choice(["bk1", "bk0", "bk3", "bk7", "white"]), rot=random.uniform(-.4, .4))
    table(b, 12.35, 6.7, 13.1, 8.3, .76); laptop(b, 12.72, 7.5, .76, -PI / 2 + .1); p.add(ch, 12.1 - .1, 7.5, 0, PI / 2)
    b.cyl(12.6, 8.1, .76, .86, .04, "navy"); b.box(12.55, 6.8, .76, 12.85, 7.0, .80, "bk6")
    p.add(load("wall_clock"), 15, Y1, 2.24, 0); p.add(load("potted_plant_02", only=["potted_plant_02_leaves", "potted_plant_02_pot"], key="pp2"), 19.75, .5, 0, 1); p.add(load("stationery_supplies", only=["stationery_supplies_pencilcup"], key="cup"), 14.6, .17, .90)

def lab():
    x0, x1 = ROOMS["lab"]; pan = [(x, y, 1.2, .6) for x in (28, 30.6, 33.2) for y in (1.8, 4.2, 6.6)]
    b = shell("lab", ("wall", "wall", "wall_green", "wall"), "vinyl", pan); p = props("lab")
    b.box(x1 - .035, 1.12, .94, x1, 4.18, 2.36, "frame"); art(b, "wb_lab", "w", 2.65, 1.65, 3.0, 1.36, x1 - .035); art(b, "periodic", "w", 6.3, 1.75, 2.9, 1.65, x1, "oak")
    st = load("metal_stool_02", decimate=.3); mic, vm = load("industrial_microscope", only=["industrial_microscope"], decimate=.3), load("vintage_microscope", decimate=.3)
    glass = load("chemistry_set", only=["chemistry_set_beaker*", "chemistry_set_clamp_stand", "chemistry_set_clamp", "chemistry_set_test_tube_stand_a", "chemistry_set_bottle_dark*", "chemistry_set_bottle_label*"], key="glass", decimate=.4); bun = load("bunsen_burner", decimate=.3); SEATS["lab"] = []
    for r, x in enumerate((29.3, 31.5, 33.7)):
        for c, y in enumerate((1.3, 4.9)):
            b.box(x - .38, y + .05, .1, x + .02, y + 2.55, .86, "white"); b.box(x - .36, y + .07, 0, x, y + 2.53, .1, "black", skip="tb"); b.box(x - .42, y, .86, x + .42, y + 2.6, .9, "worktop")
            for q in (y + .06, y + 2.5): b.box(x + .02, q, 0, x + .38, q + .04, .86, "white", skip="t")
            for q in range(4): b.box(x - .395, y + .11 + q * .61, .14, x - .38, y + .69 + q * .61, .83, "ply")
            b.box(x - .3, y + 1.16, .901, x + .02, y + 1.46, .903, "steel"); b.cyl(x - .32, y + 1.31, .9, 1.18, .014, "steel", 8); b.box(x - .325, y + 1.3, 1.17, x - .16, y + 1.32, 1.19, "steel")
            b.cyl(x + .3, y + 1.31, .9, 1.02, .018, "yellow", 10); b.box(x + .24, y + 1.295, .99, x + .36, y + 1.325, 1.015, "yellow")
            for q in (.45, 1.0, 1.65, 2.2): p.add(st, x + .72 + random.uniform(-.05, .08), y + q, 0, random.random() * 6, 1, 1.38); SEATS["lab"].append((round(x + .72, 2), round(y + q, 2), r + 1, c * 4 + [.45, 1.0, 1.65, 2.2].index(q) + 1))
            p.add(random.choice([mic, mic, vm]), x + .05, y + .5, .9, -PI / 2 + random.uniform(-.3, .3)); p.add(bun, x - .02, y + 1.8, .9, random.random() * 6)
            if (r + c) % 2 == 0: p.add(glass, x - .05, y + 2.0, .9, PI / 2 + .08, .8)
            else: p.add(mic, x + .05, y + 2.15, .9, -PI / 2 + .2)
            b.box(x + .05, y + .8, .9, x + .33, y + 1.02, .912, random.choice(["bk1", "bk3", "bk0"]), rot=.2)
    b.box(28.6, 8.4, .1, 36.4, Y1, .86, "white"); b.box(28.6, 8.46, 0, 36.4, Y1, .1, "black", skip="tn"); b.box(28.55, 8.34, .86, 36.45, Y1, .9, "worktop"); b.box(28.6, 8.985, .9, 36.4, Y1, 1.3, "cut")
    for i in range(12): b.box(28.63 + i * .65, 8.385, .14, 29.23 + i * .65, 8.4, .83, "ply")
    for z in (1.55, 1.95):
        b.box(29, 8.72, z, 35.8, Y1, z + .03, "oak")
        for i in range(34):
            x = 29.15 + i * .196 + random.uniform(-.03, .03); q = random.choice([.10, .14, .19]); small(b).cyl(x, 8.86, z + .03, z + .03 + q, random.uniform(.03, .05), random.choice(["bk5", "bk6", "white", "bk7", "bk5", "yellow"]), 10)
    p.add(glass, 30.2, 8.65, .9, 0, 1); p.add(glass, 33.6, 8.65, .9, 0, 1); p.add(load("wall_clock"), 28.55, Y1, 2.65, 0)
    table(b, 35.2, 5.5, 36.0, 7.2, .92, "worktop"); laptop(b, 35.6, 6.3, .92, PI / 2); art(b, "p3", "e", 3.2, 1.7, .65, .92, x0); art(b, "p1", "e", 4.2, 1.7, .65, .92, x0); art(b, "p0", "e", 5.2, 1.7, .65, .92, x0)
    p.add(load("fire_alarm"), 28.45, Y1, 1.45, 0)

def library():
    x0, x1 = ROOMS["library"]; b = shell("library", ("wall", "wall", "wall", "wall_ochre"), "carpet", [], west=WESTLIB, ceil="ceil"); p = props("library")
    b.up = True
    for i in range(26): b.box(x0 + .25 + i * .42, .15, CEIL - .24, x0 + .30 + i * .42, Y1 - .15, CEIL - .03, "oak", skip="t", turn=True)
    b.up = False
    def case(xa, xb, y, h, face, rows, both=False):
        d = .3; ya, yb = (y - d / 2, y + d / 2) if not both else (y - d, y + d); b.box(xa, ya, 0, xb, yb, .08, "black", skip="tb"); n = max(1, round((xb - xa) / .9)); w = (xb - xa) / n
        for i in range(n + 1): b.box(xa + i * w - .012, ya, .08, xa + i * w + .012, yb, h, "ply", turn=True)
        for r in range(rows + 1): z = .08 + (h - .1) * r / rows; b.box(xa, ya, z, xb, yb, z + .022, "ply")
        if both: b.box(xa, y - .01, .08, xb, y + .01, h, "ply")
        elif face < 0: b.box(xa, yb - .012, .08, xb, yb, h, "ply")
        else: b.box(xa, ya, .08, xb, ya + .012, h, "ply")
        for r in range(rows):
            z = .102 + (h - .1) * r / rows; rh = (h - .1) / rows - .03
            for i in range(n):
                for s in ((1, -1) if both else (face,)):
                    if random.random() < .94: books(b, xa + i * w + .02, xa + (i + 1) * w - .02, y + (s * .15 if both else 0) , z, rh, s, .22, random.uniform(.7, 1))
    case(.3, 8.1, Y1 - .16, 2.3, -1, 6); case(2.4, 6.0, 6.3, 1.25, 1, 3, True); case(2.4, 6.0, 4.3, 1.25, 1, 3, True)
    # window seat along the front
    b.box(.7, .02, .08, 10.3, .62, .40, "ply"); b.box(.7, .02, .40, 10.3, .60, .47, "fabric_o")
    for x, m in ((1.2, "fabric"), (4.6, "cream"), (9.6, "fabric")): b.box(x, .05, .48, x + .42, .2, .86, m, rot=.12)
    b.cyl(3.6, 2.35, .004, .012, 1.55, "carpet_o", 48)
    ac = load("modern_arm_chair_01", decimate=.6); SEATS["library"] = []
    for x, y, r in ((2.45, 2.2, PI / 2), (4.7, 2.75, -PI / 2 - .3), (3.75, 3.35, PI + .1)): p.add(ac, x, y, 0, r); 
    p.add(load("coffee_table_round_01", decimate=.6), 3.6, 2.2, 0, .4, .72)
    b.box(3.4, 2.1, .356, 3.62, 2.36, .385, "bk0", rot=.3); b.box(3.45, 2.12, .385, 3.63, 2.33, .41, "bk3", rot=-.1)
    # reading tables with lamps
    ch = load("SchoolChair_01", decimate=.5); lamp = load("desk_lamp_arm_01", decimate=.35)
    for y in (2.5, 5.2):
        table(b, 7.4, y - .5, 10.0, y + .5, .74)
        for i, x in enumerate((8.05, 9.35)):
            for s in (-1, 1): p.add(ch, x, y + s * .78, 0, (0 if s < 0 else PI) + PI + random.uniform(-.15, .15), .94)
        b.box(8.0, y - .3, .74, 8.24, y - .02, .765, "bk7", rot=.2); b.box(9.2, y + .08, .74, 9.42, y + .36, .775, "bk6", rot=-.3); p.add(lamp, 8.75, y, .74 + .09, 1.2, .85)
    b.box(x1 - .32, 6.6, 0, x1, 8.2, 1.06, "ply"); 
    art(b, "lib", "w", 4.2, 2.35, 2.9, .57, x1); art(b, "p2", "w", 1.6, 1.7, .75, 1.06, x1, "oak"); art(b, "p4", "w", 6.6, 2.0, .6, .85, x1, "oak")
    p.add(load("potted_plant_01", only=["potted_plant_01_leaves", "potted_plant_01_pot", "potted_plant_01_stem"], decimate=.3, key="pp1"), .55, 7.5, 0, .3); p.add(load("pp2k", key="pp2") if "pp2" in _src else load("potted_plant_02", only=["potted_plant_02_leaves", "potted_plant_02_pot"], key="pp2"), 10.4, 1.05, 0, 2, 1.1)
    p.add(load("marble_bust_01", decimate=.4), x1 - .16, 7.4, 1.06, -PI / 2)
    lam = load("modern_ceiling_lamp_01", only=["modern_ceiling_lamp_01"], decimate=.7); pu = props("library_up")
    for x, y in ((3.6, 2.3), (8.7, 2.5), (8.7, 5.2), (4.2, 5.3)): pu.add(lam, x, y, CEIL - 1.42, 0, 1.2); LAMPS.append((x, y, CEIL - 1.0))
LAMPS = []

def lobby():
    x0, x1 = ROOMS["lobby"]; b = bucket("lobby"); p = props("lobby")
    b.flat((x0, 0, 0), (x1 - x0, 0, 0), (0, Y1 + .2, 0), "stone"); b.flat((-.0, C0, 0), (36.6, 0, 0), (0, C1 - C0, 0), "stone")
    inner(b, "s", x0, x1, 0, C1, 0, CEIL, "wall", FRONT["lobby"], .16); inner(b, "w", x0, x1, 0, C0, 0, CEIL, "oak"); inner(b, "e", x0, x1, 0, C0, 0, CEIL, "wall")
    ceiling(b, x0, x1, 0, C0, [(x, y, .3, 1.8) for x in (21.4, 23.25, 25.1) for y in (1.6, 5.2)])
    # corridor
    inner(b, "s", 0, x0, C0, C1, 0, CEIL, "wall", CORR["library"] + CORR["classroom"]); inner(b, "s", x1, 36.6, C0, C1, 0, CEIL, "wall", CORR["lab"])
    inner(b, "n", 0, 36.6, C0, C1, 0, CEIL, "wall", YARD + [HALLDOOR]); inner(b, "w", 0, 36.6, C0, C1, 0, CEIL, "wall_ochre", ENDW, .16); inner(b, "e", 0, 36.6, C0, C1, 0, CEIL, "wall_blue", ENDE, .16)
    ceiling(b, 0, 36.6, C0, C1, [(x, 10.2, 1.2, .3) for x in (.9, 5.9, 11.2, 17.2, 20.2, 24.4, 27, 31.4)], holes=LIGHTWELL)
    b.up = True
    for h in LIGHTWELL:
        a0, a1, c0, c1 = h
        for q in ([(a0, c1), (a0, c0)], [(a1, c0), (a1, c1)], [(a0, c0), (a1, c0)], [(a1, c1), (a0, c1)]): (px, py), (qx, qy) = q; b.face([(qx, qy, CEIL), (px, py, CEIL), (px, py, ROOF + .15), (qx, qy, ROOF + .15)][::-1], "white")
    b.up = False
    # reception desk
    b.box(23.9, 5.3, 0, 24.5, 8.6, 1.08, "oak", turn=True); b.box(23.8, 5.2, 1.08, 24.62, 8.7, 1.13, "white"); b.box(24.5, 5.4, .72, 25.2, 8.5, .75, "ply"); laptop(b, 24.85, 6.6, .75, PI / 2)
    art(b, "rec", "w", 7, 2.3, 2.2, .55, x1); art(b, "crest", "e", 3.2, 1.9, 1.3, 1.3, x0, "steel")
    for i, y in enumerate((5.6, 6.7, 7.8)): art(b, f"k{(0, 3, 6)[i]}", "e", y, 1.7, .72, 1.02, x0, "white")
    b.box(20.55, 1.2, .1, 21.15, 5.0, .38, "ply"); b.box(20.55, 1.2, .38, 21.15, 5.0, .46, "fabric")
    p.add(load("pp2k", key="pp2"), 25.8, .8, 0, 2, 1.3); p.add(load("pp2k", key="pp2"), 20.95, .7, 0, 4, 1.15); p.add(load("pp2k", key="pp2"), 24.2, 5.5, 1.13, 1, .55); p.add(load("wall_clock"), 21.6, C1, 2.55, 0, 1.3)
    for x in (1.2, 11.4, 15.2, 17.2):  # lockers
        pass
    for i in range(16):
        x = 28.9 + i * .42; b.box(x, C1 - .42, .08, x + .405, C1, 1.86, ("navy", "wall_blue", "navy", "bk7")[i % 4]); b.box(x + .33, C1 - .435, 1.0, x + .35, C1 - .42, 1.14, "steel")
    b.box(28.9, C1 - .4, 0, 35.62, C1, .08, "black"); 
    for i, x in enumerate((12.4, 13.2, 14.0, 14.8, 15.6, 16.4)): art(b, f"k{i}", "n", x, 1.6, .5, .7, C0, "oak")
    door("y", *CORR["library"][0][:2], Y1 + .1, 2); door("y", *CORR["classroom"][0][:2], Y1 + .1); door("y", *CORR["lab"][0][:2], Y1 + .1); door("y", *HALLDOOR[:2], C1 + .1, 2, "navy")
    for n in ("library", "classroom", "lab"): o = CORR[n][1]; window("y", *o, Y1 + .1, 5, dep=.06)

def hall():
    b = bucket("hall"); p = props("hall"); H = HALL_Z
    b.flat((HX0, HY0, 0), (HX1 - HX0, 0, 0), (0, HY1 - HY0, 0), "court")
    inner(b, "s", HX0, HX1, HY0, HY1, 0, 3.2, "ply", [HALLDOOR]); inner(b, "s", HX0, HX1, HY0, HY1, 3.2, H, "wall", SOUTHCL, .16); inner(b, "n", HX0, HX1, HY0, HY1, 0, 3.2, "ply"); inner(b, "n", HX0, HX1, HY0, HY1, 3.2, H, "wall", NORTHCL, .16)
    inner(b, "w", HX0, HX1, HY0, HY1, 0, 3.2, "ply"); inner(b, "w", HX0, HX1, HY0, HY1, 3.2, H, "wall_blue"); inner(b, "e", HX0, HX1, HY0, HY1, 0, 3.2, "ply", EASTH, .16); inner(b, "e", HX0, HX1, HY0, HY1, 3.2, H, "wall")
    b.up = True; b.flat((HX0, HY1, H), (HX1 - HX0, 0, 0), (0, HY0 - HY1, 0), "ply")
    for i in range(6): x = HX0 + 1.9 + i * 3.64; b.box(x - .11, HY0, H - .75, x + .11, HY1, H, "oak", skip="t")
    for x in (18.3, 21.9, 25.6, 29.2, 32.9):
        for y in (14.2, 18.2, 22.2): b.box(x - .6, y - .16, H - .95, x + .6, y + .16, H - .86, "white"); b.flat((x - .56, y + .13, H - .951), (1.12, 0, 0), (0, -.26, 0), "panel_h"); b.cyl(x - .5, y, H - .86, H, .008, "frame", 5, cap=False); b.cyl(x + .5, y, H - .86, H, .008, "frame", 5, cap=False)
    b.up = False
    # court lines
    cx, cy = (HX0 + HX1) / 2, (HY0 + HY1) / 2; e = .0025; w = .05; X0, X1, Y0_, Y1_ = HX0 + 1.4, HX1 - 1.4, HY0 + .9, HY1 - .9
    ln = lambda a, c, d, f, m="line_w", z=e: b.flat((a, c, z), (d - a, 0, 0), (0, f - c, 0), m)
    ln(X0, Y0_, X1, Y0_ + w); ln(X0, Y1_ - w, X1, Y1_); ln(X0, Y0_, X0 + w, Y1_); ln(X1 - w, Y0_, X1, Y1_); ln(cx - w / 2, Y0_, cx + w / 2, Y1_)
    def arc(x, y, r, a0, a1, m="line_w", n=48):
        for i in range(n):
            t, u = a0 + (a1 - a0) * i / n, a0 + (a1 - a0) * (i + 1) / n; b.face([(x + math.cos(t) * (r - w), y + math.sin(t) * (r - w), e), (x + math.cos(t) * r, y + math.sin(t) * r, e), (x + math.cos(u) * r, y + math.sin(u) * r, e), (x + math.cos(u) * (r - w), y + math.sin(u) * (r - w), e)], m)
    arc(cx, cy, 1.8, 0, 2 * PI)
    for s, x in ((1, X0), (-1, X1)):
        q = x + s * 4.6; ln(min(x + s * w, q), cy - 1.9, max(x + s * w, q), cy + 1.9, "line_b", .0015)
        ln(min(x, q), cy - 1.95, max(x, q), cy - 1.9); ln(min(x, q), cy + 1.9, max(x, q), cy + 1.95); ln(min(q, q + w), cy - 1.95, max(q, q + w), cy + 1.95)
        arc(q, cy, 1.8, -PI / 2 if s > 0 else PI / 2, PI / 2 if s > 0 else 1.5 * PI, n=24); hx = x + s * 1.35; arc(hx, cy, 5.3, -PI / 2 if s > 0 else PI / 2, PI / 2 if s > 0 else 1.5 * PI, n=40)
        ln(min(x, hx), cy - 5.3, max(x, hx), cy - 5.3 + w); ln(min(x, hx), cy + 5.3 - w, max(x, hx), cy + 5.3)
        # hoop
        bx = x + s * .95; b.box(bx - .02, cy - .9, 2.9, bx + .02, cy + .9, 3.95, "board"); f = bx + s * .021
        for a, c, z, k in ((-.3, .3, 3.05, 3.1), (-.3, .3, 3.47, 3.52), (-.3, -.25, 3.05, 3.52), (.25, .3, 3.05, 3.52), (-.9, .9, 2.9, 2.95), (-.9, .9, 3.9, 3.95), (-.9, -.85, 2.9, 3.95), (.85, .9, 2.9, 3.95)): b.box(min(bx, f + s * .002), cy + a, z, max(bx, f + s * .002), cy + c, k, "red" if abs(a) < .5 else "black")
        rx = bx + s * .38; n = 28; R = .23
        for i in range(n):
            t, u = 2 * PI * i / n, 2 * PI * (i + 1) / n
            for j in range(6):
                v, v2 = 2 * PI * j / 6, 2 * PI * (j + 1) / 6; Q = lambda t_, v_: (rx + math.cos(t_) * (R + .011 * math.cos(v_)), cy + math.sin(t_) * (R + .011 * math.cos(v_)), 3.05 + .011 * math.sin(v_)); b.face([Q(t, v), Q(u, v), Q(u, v2), Q(t, v2)], "red")
            for j in range(3):
                r0, r1 = (R, .185, .15)[j], (.185, .15, .14)[j]; z0, z1 = 3.05 - j * .15, 2.90 - j * .15
                b.face([(rx + math.cos(t) * r1, cy + math.sin(t) * r1, z1), (rx + math.cos(u) * r1, cy + math.sin(u) * r1, z1), (rx + math.cos(u) * r0, cy + math.sin(u) * r0, z0), (rx + math.cos(t) * r0, cy + math.sin(t) * r0, z0)], "net", [(i / 7, j / 3 + .33), ((i + 1) / 7, j / 3 + .33), ((i + 1) / 7, j / 3), (i / 7, j / 3)][::1])
        b.box(min(bx, bx - s * .05), cy - .15, 3.0, max(bx, rx - s * R), cy + .15, 3.045, "red"); wx = HX0 if s > 0 else HX1
        for y in (cy - .5, cy + .5): b.box(min(wx, bx), y - .04, 3.7, max(wx, bx), y + .04, 3.78, "frame"); b.box(min(wx, bx), y - .04, 3.05, max(wx, bx), y + .04, 3.13, "frame")
        b.box(min(wx, wx + s * .12), cy - 1.6, .02, max(wx, wx + s * .12), cy + 1.6, 2.0, "mat_blue")
    HOOPS.extend([(X0 + 1.33, cy, 3.05), (X1 - 1.33, cy, 3.05)])
    # wall bars on the north side
    for i in range(6):
        xa = 16.4 + i * .95 + (0 if i < 3 else 11.6)
        for q in (xa, xa + .9): b.box(q - .03, HY1 - .16, 0, q + .03, HY1, 2.75, "oak", turn=True)
        for k in range(14): b.cyl_x = None; b.box(xa, HY1 - .14, .2 + k * .185, xa + .9, HY1 - .105, .235 + k * .185, "oak")
    for x in (17, 20, 26.6, 29.6): 
        b.box(x, HY0 + .12, .38, x + 2.4, HY0 + .45, .43, "oak")
        for q in (x + .3, x + 2.05): b.box(q, HY0 + .16, 0, q + .05, HY0 + .41, .38, "frame")
    art(b, "score", "s", cx, 2.55, 1.8, .9, HY1 - .02, "black")
    b.box(33.3, 23.1, 0, 35.3, 24.4, .25, "mat_blue"); b.box(33.35, 23.15, .25, 35.32, 24.42, .5, "mat_blue")
    for i in range(3): b.box(32.0 - i * .06, 24.1 - i * 0, 0, 32.0, 24.2, .1, "red")
    door("y", 0, 0.001, 0) if False else None

HOOPS = []
def outside():
    b = bucket("ext"); W = .3
    def outer(side, a0, a1, z0, z1, at, m, ops=(), d=.14, rev="frame"):
        if side == "s": b.flat((a0, at, z0), (a1 - a0, 0, 0), (0, 0, z1 - z0), m, [(o[0] - a0, o[1] - a0, o[2] - z0, o[3] - z0) for o in ops])
        if side == "n": b.flat((a1, at, z0), (a0 - a1, 0, 0), (0, 0, z1 - z0), m, [(a1 - o[1], a1 - o[0], o[2] - z0, o[3] - z0) for o in ops])
        if side == "e": b.flat((at, a0, z0), (0, a1 - a0, 0), (0, 0, z1 - z0), m, [(o[0] - a0, o[1] - a0, o[2] - z0, o[3] - z0) for o in ops])
        if side == "w": b.flat((at, a1, z0), (0, a0 - a1, 0), (0, 0, z1 - z0), m, [(a1 - o[1], a1 - o[0], o[2] - z0, o[3] - z0) for o in ops])
        for o in ops: q = at + (d if side in "sw" else -d); hole(b, "y" if side in "sn" else "x", *o, at, q, rev, o[2] > z0 + .01)
    g = -.08; fr = [o for v in FRONT.values() for o in v]
    outer("s", -W, 36.9, g, WALL, -W, "brick", fr); outer("w", -W, 11.8, g, WALL, -W, "brick", WESTLIB + ENDW); outer("e", -W, HY1 + W, g, WALL, 36.9, "brick", ENDE + EASTH); outer("n", -W, HX0 - W, g, WALL, 11.8, "brick", YARD)
    outer("w", 11.8, HY1 + W, g, WALL, HX0 - W, "brick"); outer("n", HX0 - W, 36.9, g, WALL, HY1 + W, "brick")
    # upper hall in dark standing seam metal
    a, z = WALL, HALL_ROOF - .4; outer("s", HX0 - W, 36.9, a, z, HY0 - .2, "zinc", SOUTHCL); outer("n", HX0 - W, 36.9, a, z, HY1 + W, "zinc", NORTHCL); outer("e", HY0 - .2, HY1 + W, a, z, 36.9, "zinc"); outer("w", HY0 - .2, HY1 + W, a, z, HX0 - W, "zinc")
    x = HX0 - W + .1
    while x < 36.9:
        hit = 15.35 < x < 35.85
        for y0, y1, zz in ((HY0 - .235, HY0 - .2, ((a + .5, 4.68), (6.92, z)) if hit else ((a + .5, z),)), (HY1 + W, HY1 + W + .035, ((a, 3.58), (6.92, z)) if hit else ((a, z),))):
            for p0, p1 in zz: b.box(x, y0, p0, x + .025, y1, p1, "zinc", skip="tb")
        x += .43
    y = HY0
    while y < HY1 + W:
        for x0, x1 in ((36.9, 36.935), (HX0 - W - .035, HX0 - W)): b.box(x0, y, a, x1, y + .025, z, "zinc", skip="tb")
        y += .43
    # tops of the walls, seen when the roof is off
    T = WALL; cap = lambda x0, y0, x1, y1, z=T: b.flat((x0, y0, z), (x1 - x0, 0, 0), (0, y1 - y0, 0), "cut")
    cap(-W, -W, 36.9, 0); cap(-W, 0, 0, 11.8); cap(36.6, 0, 36.9, 11.6); cap(0, C1, HX0 - W, 11.8); cap(HX0 - W, C1, 36.6, HY0)
    for n, m in (("library", "classroom"), ("classroom", "lobby"), ("lobby", "lab")): cap(ROOMS[n][1], 0, ROOMS[m][0], C0)
    for n in ("library", "classroom", "lab"): cap(ROOMS[n][0], Y1, ROOMS[n][1], C0)
    for r in ((HX0 - W, HY0 - .2, 36.9, HY0), (HX0 - W, HY1, 36.9, HY1 + W), (HX0 - W, HY0, HX0, HY1), (HX1, HY0, 36.9, HY1)): cap(*r, z=HALL_ROOF - .4)
    # inner faces between ceiling and wall top, so there is no gap when the roof is off
    for n, (x0, x1) in ROOMS.items():
        yy = C1 if n == "lobby" else Y1
        b.flat((x1, 0, CEIL), (x0 - x1, 0, 0), (0, 0, T - CEIL), "cut"); b.flat((x0, 0, CEIL), (0, yy, 0), (0, 0, T - CEIL), "cut"); b.flat((x1, yy, CEIL), (0, -yy, 0), (0, 0, T - CEIL), "cut")
        if n != "lobby": b.flat((x0, Y1, CEIL), (x1 - x0, 0, 0), (0, 0, T - CEIL), "cut"); b.flat((x1, C0, CEIL), (x0 - x1, 0, 0), (0, 0, T - CEIL), "cut")
    b.flat((0, C1, CEIL), (36.6, 0, 0), (0, 0, T - CEIL), "cut")
    # windows
    window("y", *FRONT["library"][0], -.15, 6, 2.35); window("y", *FRONT["classroom"][0], -.15, 5, 2.35); window("y", 20.7, 22.3, 0, 3.05, -.15, 1, DOOR); window("y", 24.5, 26.1, 0, 3.05, -.15, 1, DOOR); window("y", 22.3, 24.5, DOOR, 3.05, -.15, 2); window("y", 22.3, 24.5, 0, DOOR, -.15, 2, w=.08); window("y", *FRONT["lab"][0], -.15, 5, 2.35)
    window("x", *WESTLIB[0], -.15, 3, 2.35); window("x", *ENDW[0], -.15, 1, DOOR); window("x", *ENDE[0], 36.75, 1); window("y", *YARD[0], 11.65, 4); window("y", *YARD[1], 11.65, 2, DOOR - .5, w=.07); window("y", *YARD[2], 11.65, 3)
    window("y", *SOUTHCL[0], HY0 - .1, 14); window("y", *NORTHCL[0], HY1 + .15, 14, 5.2); window("x", *EASTH[0], 36.75, 4, DOOR)
    # roofs
    r = bucket("roof"); r.up = True; h = LIGHTWELL
    def slab(x0, y0, x1, y1, z0, z1, over, holes=()):
        r.flat((x0, y0, z1), (x1 - x0, 0, 0), (0, y1 - y0, 0), "roofing", [(q[0] - x0, q[1] - x0, q[2] - y0, q[3] - y0) for q in holes]); r.flat((x0, y1, z0), (x1 - x0, 0, 0), (0, y0 - y1, 0), "oak", [(over[0] - x0, over[2] - x0, y1 - over[3], y1 - over[1])], turn=True)
        for s, o, u in (("s", (x0, y0), (x1 - x0, 0)), ("e", (x1, y0), (0, y1 - y0)), ("n", (x1, y1), (x0 - x1, 0)), ("w", (x0, y1), (0, y0 - y1))): r.flat((*o, z0), (*u, 0), (0, 0, z1 + .06 - z0), "zinc")
        for q in ((x0, y0, x1, y0 + .14), (x0, y1 - .14, x1, y1), (x0, y0 + .14, x0 + .14, y1 - .14), (x1 - .14, y0 + .14, x1, y1 - .14)): r.box(q[0], q[1], z1, q[2], q[3], z1 + .06, "zinc", skip="b")
    slab(-.7, -.95, 37.3, 11.45, WALL + .002, ROOF, (0, 0, 36.6, 11.4), h); slab(HX0 - .7, HY0 - .6, 37.3, HY1 + .7, HALL_ROOF - .398, HALL_ROOF, (HX0, HY0, HX1, HY1))
    r.flat((-.7, 11.9, ROOF), (HX0 - W + .7 - .05, 0, 0), (0, -.45, 0), "roofing") if False else r.box(-.7, 11.45, WALL + .002, HX0 - W - .05, 12.1, ROOF + .06, "zinc")
    for a0, a1, c0, c1 in h: 
        for q in ((a0 - .1, c0 - .1, a1 + .1, c0), (a0 - .1, c1, a1 + .1, c1 + .1), (a0 - .1, c0, a0, c1), (a1, c0, a1 + .1, c1)): r.box(q[0], q[1], ROOF, q[2], q[3], ROOF + .16, "zinc", skip="b")
    for i in range(10):  # solar panels
        for j in range(2): x = 1 + i * 1.75 + (1.0 if i > 5 else 0); y = 2.2 + j * 2.6; r.face([(x, y, ROOF + .15), (x + 1.65, y, ROOF + .15), (x + 1.65, y + 1.0, ROOF + .55), (x, y + 1.0, ROOF + .55)], "navy"); r.face([(x + 1.65, y + 1.0, ROOF), (x, y + 1.0, ROOF), (x, y + 1.0, ROOF + .55), (x + 1.65, y + 1.0, ROOF + .55)], "steel")
    # entrance canopy
    r.box(20.2, -3.6, 3.05, 26.6, -.95, 3.32, "zinc"); r.flat((20.35, -.95, 3.045), (6.1, 0, 0), (0, -2.5, 0), "oak", turn=True); r.up = False
    for x in (20.55, 26.25): b.cyl(x, -3.3, g, 3.05, .06, "frame", 16)
    # ground
    y = bucket("ground"); y.flat((-62, -62, g), (162, 0, 0), (0, 146, 0), "grass", [(q[0] + 30, q[1] + 30, q[2] + 28, q[3] + 28) for q in [(32 - 2, 72.5, 34 - 4.6, 34 - .3 + .0), (53.4, 57.4, 0, 34 - 4.6), (32 - 2, 32 + HX0 - W, 34 + 11.8, 34 + 25), (32 - .3, 68.9, 34 - .3, 34 + 11.8), (32 + HX0 - W, 68.9, 34 + 11.8, 34 + 25), (68.9, 72.5, 34 - .3, 34 + 25)]])
    y.flat((-2, -4.6, g), (42.5, 0, 0), (0, 4.3, 0), "paving", [(3, 21.4, 2.9, 4.3), (29.6, 38.3, 2.9, 4.3)]); y.flat((21.4, -34, g), (4, 0, 0), (0, 29.4, 0), "paving"); y.flat((36.9, -.3, g), (3.6, 0, 0), (0, 25.3, 0), "paving"); y.flat((-2, 11.8, g), (HX0 - W + 2, 0, 0), (0, 13.2, 0), "asphalt"); y.flat((-.3, 11.8, g), (HX0, 0, 0), (0, -.001, 0), "asphalt")
    for x0, x1 in ((1, 19.4), (27.6, 36.3)): y.flat((x0, -1.7, g + .06), (x1 - x0, 0, 0), (0, 1.4, 0), "soil"); y.box(x0 - .06, -1.76, g, x1 + .06, -1.7, g + .12, "frame", skip="b"); y.box(x0 - .06, -1.7, g, x0, -.3, g + .12, "frame", skip="b"); y.box(x1, -1.7, g, x1 + .06, -.3, g + .12, "frame", skip="b")
    for i in range(8): x, q = 3 + i * .62, 15.0; y.flat((x, q - (.3 if i % 3 == 2 else 0), g + .004), (.56, 0, 0), (0, 1.1 if i % 3 == 2 else .56, 0), ("yellow", "line_w", "red")[i % 3])
    arcs = [(6.5, 20.5, 2.2)]
    for cx, cy, R in arcs:
        for i in range(48): t, u = 2 * PI * i / 48, 2 * PI * (i + 1) / 48; y.face([(cx + math.cos(t) * (R - .08), cy + math.sin(t) * (R - .08), g + .004), (cx + math.cos(t) * R, cy + math.sin(t) * R, g + .004), (cx + math.cos(u) * R, cy + math.sin(u) * R, g + .004), (cx + math.cos(u) * (R - .08), cy + math.sin(u) * (R - .08), g + .004)], "line_w")
    p = props("ext"); pic = load("wooden_picnic_table", decimate=.4)
    for x, q, r_ in ((1.2, 17.4, .1), (11.6, 15.2, 1.5), (11.8, 21.6, 1.7), (31, -9, .3)): p.add(pic, x, q, g, r_)
    sh = [load("shrub_02", only=[f"shrub_02_{c}"], key=c) for c in "abcd"]; off = {"a": -1.45, "b": 0, "c": 1.7, "d": 3.4}
    for x0, x1 in ((1.4, 19.0), (28, 36.0)):
        x = x0
        while x < x1: c = random.choice("bdbda"); s = random.uniform(.55, .78); t = random.random() * 6.28; p.add(sh["abcd".index(c)], x - s * off[c] * math.cos(t), -1.0 + random.uniform(-.15, .15) - s * off[c] * math.sin(t), g + .05, t, s); x += random.uniform(.6, .95)
TREES = [(-9, 4, .62, 0), (-6.5, 20, .72, 1), (5, 33, .8, 0), (18.5, 34, .66, 1), (33, 35, .78, 0), (46, 22, .7, 1), (47.5, 5, .55, 0), (55, -17, .5, 1), (7.5, -13, .5, 0), (-13, -12, .74, 1)]  # x, y, size, which way it is turned
TURN = (0, 2.2)

def build(only=None):
    for f in (classroom, lab, library, lobby, hall, outside): f()
    obs = {n: b.build() for n, b in B.items()}; pr = {n: p.build() for n, p in P.items() if p.items}
    g = bpy.data.meshes.new("glass"); v = []; f = []
    for ax, a0, a1, z0, z1, d in G: i = len(v); v += [(a0, d, z0), (a1, d, z0), (a1, d, z1), (a0, d, z1)] if ax == "y" else [(d, a0, z0), (d, a1, z0), (d, a1, z1), (d, a0, z1)]; f.append((i, i + 1, i + 2, i + 3))
    g.from_pydata(v, [], f); g.materials.append(mat("glass")); go = bpy.data.objects.new("glass", g); bpy.context.scene.collection.objects.link(go)
    v = []; f = []
    for a0, a1, c0, c1 in LIGHTWELL: i = len(v); v += [(a0, c0, ROOF + .15), (a1, c0, ROOF + .15), (a1, c1, ROOF + .15), (a0, c1, ROOF + .15)]; f.append((i, i + 1, i + 2, i + 3))
    g = bpy.data.meshes.new("rooflights"); g.from_pydata(v, [], f); g.materials.append(mat("glass")); ro = bpy.data.objects.new("rooflights", g); bpy.context.scene.collection.objects.link(ro)
    return obs, pr, [go, ro]
def light(trees=True):
    """A clamped sky picture for soft light, and a sun lamp in the same place as the sun in it."""
    import numpy as np
    w = bpy.data.worlds.new("w"); bpy.context.scene.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes["Background"]; e = nt.nodes.new("ShaderNodeTexEnvironment")
    e.image = bpy.data.images.load(f"{ART}/sky.hdr"); nt.links.new(e.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = 1.0
    s = bpy.data.lights.new("sun", "SUN"); s.energy = SUN; s.angle = .012; s.color = (1, .93, .83); o = bpy.data.objects.new("sun", s); bpy.context.scene.collection.objects.link(o); o.rotation_euler = Vector(SUNDIR).to_track_quat("Z", "Y").to_euler()
    for x, y, z in LAMPS: l = bpy.data.lights.new("p", "POINT"); l.energy = 45; l.color = (1, .82, .6); l.shadow_soft_size = .16; q = bpy.data.objects.new("p", l); q.location = (x, y, z - .28); bpy.context.scene.collection.objects.link(q)
    if trees:
        me = leafy(load("jacaranda_tree"))
        for i, (x, y, s_, r) in enumerate(TREES): t = bpy.data.objects.new(f"tree{i}", me); t.matrix_world = Matrix.Translation((x, y, -.1)) @ Matrix.Rotation(TURN[r], 4, "Z") @ Matrix.Scale(s_, 4); bpy.context.scene.collection.objects.link(t)
def leafy(me):
    """Let light through the leaves and lift their colour: straight from the download they render almost black."""
    for m in me.materials:
        nt = m.node_tree; b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"); l = b.inputs["Base Color"].links
        if not l or "trunk" in m.name.lower() or "bark" in m.name.lower() or not b.inputs["Alpha"].links: continue
        src = l[0].from_socket; g = nt.nodes.new("ShaderNodeVectorMath"); g.operation = "MULTIPLY"; g.inputs[1].default_value = (1.7, 2.3, 1.4); nt.links.new(src, g.inputs[0]); nt.links.new(g.outputs[0], b.inputs["Base Color"])
        t = nt.nodes.new("ShaderNodeBsdfTranslucent"); q = nt.nodes.new("ShaderNodeVectorMath"); q.operation = "MULTIPLY"; q.inputs[1].default_value = (1.3, 1.6, .55); nt.links.new(g.outputs[0], q.inputs[0]); nt.links.new(q.outputs[0], t.inputs[0])
        mx = nt.nodes.new("ShaderNodeMixShader"); mx.inputs[0].default_value = .45; tr = nt.nodes.new("ShaderNodeBsdfTransparent"); am = nt.nodes.new("ShaderNodeMixShader"); out = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")
        a = b.inputs["Alpha"].links[0].from_socket; nt.links.new(b.outputs[0], mx.inputs[1]); nt.links.new(t.outputs[0], mx.inputs[2]); nt.links.new(a, am.inputs[0]); nt.links.new(tr.outputs[0], am.inputs[1]); nt.links.new(mx.outputs[0], am.inputs[2]); nt.links.new(am.outputs[0], out.inputs[0]); nt.links.remove(b.inputs["Alpha"].links[0]); b.inputs["Alpha"].default_value = 1
    return me
SIZE = {"library": 3072, "ext": 3072, "roof": 1024, "ground": 3072}; SAMPLES = lambda n: 28 if n in ("ext", "ground", "roof") else 64; VSAMPLES = lambda n: 48 if n == "ext_props" else 110; PUBLISH = ["SEATS", "HOOPS", "TREES", "TURN", "ROOMS"]
AZ, EL = math.radians(238), math.radians(36)  # sun from the south west: 180 is south, 270 is west
SUNDIR = (math.sin(AZ) * math.cos(EL), math.cos(AZ) * math.cos(EL), math.sin(EL)); SUN = 7.0
def cycles(samples, w=1280, h=720):
    s = bpy.context.scene; s.render.engine = "CYCLES"; s.cycles.samples = samples; s.cycles.use_denoising = True; s.cycles.max_bounces = 8; s.cycles.diffuse_bounces = 5; s.cycles.caustics_reflective = s.cycles.caustics_refractive = False; s.cycles.sample_clamp_indirect = 6; s.render.resolution_x = w; s.render.resolution_y = h; s.view_settings.view_transform = "AgX"; s.view_settings.look = "AgX - Medium High Contrast"
if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True); obs, pr, gl = build(); light()
    for n, o in [*obs.items(), *pr.items()]: print(o.name, len(o.data.polygons), len(o.data.vertices))
    for o in gl: o.hide_render = True
    cycles(48, 960, 540); sc = bpy.context.scene; c = bpy.data.cameras.new("c"); co = bpy.data.objects.new("c", c); sc.collection.objects.link(co); sc.camera = co
    V = {"out": ((46, -26, 14), (18, 5, 1), 32, 0), "class": ((19.7, 8.0, 1.65), (12, 3.2, 1.2), 20, 1.3), "lab": ((27.2, .8, 1.7), (35, 6, 1.1), 20, 1.3), "lib": ((10.5, .9, 1.7), (2, 6.5, 1.1), 20, 1.3), "hall": ((15.6, 12.6, 1.8), (32, 21, 2.6), 20, 1.3), "lobby": ((23.4, .8, 1.7), (24, 10, 1.3), 20, 1.3), "top": ((18, -20, 34), (18, 10, 0), 32, .5)}
    for n in (sys.argv[1].split(",") if len(sys.argv) > 1 else V):
        p, t, f, ex = V[n]; co.location = p; co.rotation_euler = (Vector(t) - Vector(p)).to_track_quat("-Z", "Y").to_euler(); c.lens = f; c.sensor_width = 36; sc.view_settings.exposure = ex
        if n == "top":
            for o in obs.values():
                bm = bmesh.new(); bm.from_mesh(o.data); L = bm.faces.layers.int["lift"]; bmesh.ops.delete(bm, geom=[q for q in bm.faces if q[L]], context="FACES"); bm.to_mesh(o.data); bm.free()
        sc.render.filepath = f"/tmp/r_{n}.png"; bpy.ops.render.render(write_still=True)
