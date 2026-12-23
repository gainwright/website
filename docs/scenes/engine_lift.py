#!/usr/bin/env python3
"""Makes 2-lift.mp4, the engine coming out of the car, from still pictures. engine_film.py takes it from there.

  python3 docs/scenes/engine_lift.py <folder>

A video model turned the engine to mush on the way up, as the car hides most of it at the start. Here it is cut out of the
stills and moved, so it stays solid. The folder holds the stills (all from one camera, so they line up) and the two clips
either side of this one: lift-1-in-car.png, lift-2-out.png, lift-empty-bay.png, 1-bonnet.mp4, 3-apart.mp4.
Needs numpy, opencv-python-headless and ffmpeg.
"""
import os, pathlib, subprocess, sys
from multiprocessing.pool import ThreadPool
import cv2
import numpy as np

folder = pathlib.Path(sys.argv[1])
W, H, STEPS = 2560, 1440, 121
AT = np.array([820, 20], np.float32)  # the points below are measured from here, in the stills' own 2048 pixels
K = W / 2048
read = lambda name: cv2.resize(cv2.imread(str(folder / name)), (W, H), interpolation=cv2.INTER_CUBIC).astype(np.float32)
inside, outside, empty = read("lift-1-in-car.png"), read("lift-2-out.png"), read("lift-empty-bay.png")
points = lambda p: (np.array(p, np.float32) + AT) * K


def shape(*polygons):
    m = np.zeros((H, W), np.uint8)
    for p in polygons: cv2.fillPoly(m, [points(p).round().astype(np.int32)], 255)
    return m


def cut(pic, near, sure):
    """The engine alone: what differs from the empty car near where it is, with the holes in it filled."""
    m = ((np.abs(pic - empty).max(axis=2) > 20) * 255).astype(np.uint8) & near
    m = cv2.morphologyEx(m | sure, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
    count, marks, stats, _ = cv2.connectedComponentsWithStats(m)
    m = np.where(marks == 1 + np.argmax(stats[1:, 4]), 255, 0).astype(np.uint8)
    edges, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    cv2.drawContours(m, edges, -1, 255, cv2.FILLED)
    m = cv2.erode(m, np.ones((3, 3), np.uint8))
    return cv2.GaussianBlur(m, (0, 0), 1.1).astype(np.float32)[..., None] / 255


whole = cut(outside, shape([(30, 60), (560, 60), (560, 440), (400, 468), (150, 360), (120, 240), (30, 220)]),
            shape([(150, 130), (480, 200), (497, 230), (497, 425), (400, 448), (172, 345), (152, 300)]))
top = cut(inside, shape([(205, 490), (580, 490), (590, 690), (440, 672), (300, 662), (205, 645)]), shape([(358, 515), (560, 600), (570, 630), (470, 635)]))
# What stands in front of the engine while it is in the car: the radiator, and the bodywork below it.
front = cv2.GaussianBlur(shape([(-820, 1140), (-820, 700), (40, 672), (180, 652), (205, 650), (480, 684), (496, 700), (520, 652), (552, 648), (606, 655), (615, 720), (1228, 1140)]), (0, 0), 1.2).astype(np.float32)[..., None] / 255

# The same two ends of the blue cover, out of the car and in it, say how it has to turn and shrink to go back in.
(a, b), (c, d) = points([(160, 95), (485, 190)]), points([(358, 512), (575, 625)])
turn = complex(*(d - c)) / complex(*(b - a))
size, angle, middle = abs(turn), np.angle(turn), (a + b) / 2
home = (c + d) / 2


# The same places on the engine in the two stills. It was photographed from a little higher in the car, so on the way up
# one picture is bent to the other while it fades into it, or every edge shows twice.
IN = points([(351, 539), (360, 511), (420, 504), (474, 642), (577, 630), (490, 606), (560, 595), (511, 576), (329, 580), (279, 635), (330, 630), (282, 532), (225, 609), (430, 642), (477, 679)])
OUT = points([(144, 129), (155, 97), (202, 78), (393, 207), (487, 187), (398, 170), (473, 157), (363, 115), (220, 148), (172, 220), (223, 200), (100, 118), (57, 187), (300, 212), (397, 260)])
LOW = points([(172, 345), (400, 448), (440, 440), (497, 400), (545, 290), (145, 300)])  # out of sight in the car, so nothing to match


def through(m, p):
    return p @ m[:2, :2].T + m[:2, 2]


def bend(pic, alpha, old, new):
    """Moves the points `old` of a picture to `new`, and all between them smoothly (a thin-plate spline)."""
    dist = lambda a_, b_: (lambda q: q * np.log(q + 1e-9))(((a_[:, None] - b_[None]) ** 2).sum(-1) / W ** 2)
    n = len(new); one = np.column_stack([np.ones(n), new / W])
    left = np.block([[dist(new, new) + np.eye(n) * 1e-4, one], [one.T, np.zeros((3, 3))]])
    way = np.linalg.solve(left, np.vstack([old, np.zeros((3, 2))]))
    x, y = np.meshgrid(np.linspace(0, W - 1, 161), np.linspace(0, H - 1, 91)); spots = np.column_stack([x.ravel(), y.ravel()])
    found = (np.column_stack([dist(spots, new), np.ones(len(spots)), spots / W]) @ way).reshape(91, 161, 2).astype(np.float32)
    # Read the coarse map at every pixel, so that its first and last points fall on the picture's own.
    u, v = np.meshgrid(np.linspace(0, 160, W, dtype=np.float32), np.linspace(0, 90, H, dtype=np.float32))
    full = cv2.remap(found, u, v, cv2.INTER_LINEAR)
    take = lambda what: cv2.remap(what, full, None, cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT)
    return np.clip(take(pic * alpha), 0, 255), np.clip(take(alpha), 0, 1)[..., None]


def pose(t):
    """Where the engine is from 0, in the car, to 1, out of it: up first, then towards us and level."""
    ease = lambda v: v * v * (3 - 2 * v)
    rise, level = ease(t), ease(np.clip((t - .1) / .9, 0, 1))
    k, r = size + (1 - size) * level, angle * (1 - level)
    m = np.array([[np.cos(r), -np.sin(r)], [np.sin(r), np.cos(r)]]) * k
    at = np.array([home[0] + (middle[0] - home[0]) * level, home[1] + (middle[1] - home[1]) * rise])
    return np.vstack([np.column_stack([m, at - m @ middle]), [0, 0, 1]])


def layer(pic, alpha, m):
    move = lambda what: cv2.warpAffine(what, m[:2].astype(np.float32), (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT)
    return np.clip(move(pic * alpha), 0, 255), np.clip(move(alpha), 0, 1)[..., None]


def tones(pic, like):
    """The curve that gives one picture the greys of another."""
    share = lambda p: np.cumsum(np.bincount(cv2.cvtColor(np.clip(p, 0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY).ravel(), minlength=256)) / (p.shape[0] * p.shape[1])
    line = np.interp(share(pic), share(like), np.arange(256))
    return cv2.GaussianBlur(line.astype(np.float32).reshape(1, -1), (0, 0), 6).ravel()


def end(name, last):
    clip = cv2.VideoCapture(str(folder / name))
    if last: clip.set(cv2.CAP_PROP_POS_FRAMES, clip.get(cv2.CAP_PROP_FRAME_COUNT) - 1)
    return cv2.resize(clip.read()[1], (W, H), interpolation=cv2.INTER_AREA)


before, after = end("1-bonnet.mp4", True), end("3-apart.mp4", False)
greys = tones(inside, before), tones(outside, after)
down = np.arange(H, dtype=np.float32)[:, None, None]
rim = points([(0, 560)])[0][1]


def picture(i):
    t = i / (STEPS - 1)
    fade = lambda a_, b_: float(np.clip((t - a_) / (b_ - a_), 0, 1))
    m = pose(t)
    pic = empty.copy()
    w = fade(.04, .4); w = w * w * (3 - 2 * w)
    there, back = through(m, OUT), through(m @ np.linalg.inv(pose(0)), IN)
    now = back + (there - back) * w
    colour, solid = layer(outside, whole, m) if w == 1 else bend(outside, whole, np.vstack([OUT, LOW]), np.vstack([now, through(m, LOW)]))
    shade = 1 - .6 * np.clip((down - rim) / 170, 0, 1)  # less light reaches it down there
    come = fade(.01, .1)
    pic = pic * (1 - solid * come) + colour * shade * come
    if (go := 1 - fade(.14, .23)) > 0:  # the engine as it was photographed in the car, over the one taken out
        colour, solid = bend(inside, top, IN, now)
        pic = pic * (1 - solid * go) + colour * go
    pic = pic * (1 - front) + empty * front
    if (first := fade(0, .1)) < 1: pic = inside * (1 - first) + pic * first
    if (late := fade(.9, 1)) > 0: pic = pic * (1 - late) + outside * late
    line = greys[0] * (1 - t) + greys[1] * t
    return cv2.LUT(np.clip(pic, 0, 255).astype(np.uint8), np.clip(line, 0, 255).astype(np.uint8))


if len(sys.argv) > 2:  # just these pictures, to look at
    for i in map(int, sys.argv[2].split(",")): cv2.imwrite(str(folder / f"look-{i:03d}.png"), picture(i))
    sys.exit()
out = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", "24", "-i", "-",
                        "-c:v", "libx264", "-preset", "fast", "-crf", "8", "-pix_fmt", "yuv444p", str(folder / "2-lift.mp4")], stdin=subprocess.PIPE)
cv2.setNumThreads(1)
with ThreadPool(os.cpu_count()) as pool:
    for pic in pool.imap(picture, range(STEPS)): out.stdin.write(pic.tobytes())
out.stdin.close(); sys.exit(out.wait())
