#!/usr/bin/env python3
"""Turns the engine's three video clips into the pictures the homepage moves through with the scroll.

  python3 docs/scenes/engine_film.py <folder with the clips> --out public/scenes/engine --first public/images/plate-05-workshop

The clips fill the frame (a car in a dark workshop), and each one starts on the picture the last one ended on. The scene
plays them forwards to take the engine out and apart, holds, and plays the last two backwards to put it back. A picture
used twice is kept once: `of` in the manifest says which one goes in each place. lib/scroll-scene.ts reads the result.
Needs numpy and opencv-python-headless.
"""
import argparse, hashlib, json, os, pathlib, shutil
from multiprocessing.pool import ThreadPool
import cv2
import numpy as np

# file, first frame, last frame (None is the end), pictures to keep: more where more is moving
CLIPS = [("1-bonnet.mp4", 0, None, 30), ("2-lift.mp4", 0, None, 36), ("3-apart.mp4", 0, None, 56)]
# clip, from, to: places in the scene, 0 to 1. A clip whose end comes first is played backwards. In between, it holds still.
SCENE = [(0, .10, .22), (1, .32, .43), (2, .455, .62), (2, .95, .845), (1, .97, .95)]
# Where the names are pinned once the engine is apart, as shares of the picture.
PARTS = {"claude": (.63, .10), "scheduling": (.60, .25), "quotes": (.366, .30), "jobs": (.62, .47), "invoicing": (.70, .73)}
WIDE, SHARP, PHONE = (1056, 594), (2560, 1440), (690, 575)
PHONE_MIDDLE = .6475  # where the phone's narrower cut sits across the picture

p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
p.add_argument("clips", type=pathlib.Path)
p.add_argument("--out", required=True, type=pathlib.Path)
p.add_argument("--first", type=pathlib.Path, help="also save the first picture here, as <name>.webp and <name>-phone.webp, to stand in until the rest load")
a = p.parse_args()


def frames(n):
    name, first, last, _ = CLIPS[n]
    clip = cv2.VideoCapture(str(a.clips / name))
    i = 0
    while True:
        ok, pic = clip.read()
        if not ok or (last is not None and i > last): return
        if i >= first: yield pic
        i += 1


def choose(n):
    """Frames so that no step between two is much bigger than another, by what moves furthest in the picture."""
    small = [cv2.cvtColor(cv2.resize(f, (480, 270), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY) for f in frames(n)]
    def moved(i):
        flow = cv2.calcOpticalFlowFarneback(small[i - 1], small[i], None, .5, 3, 21, 3, 7, 1.5, 0)
        return float(np.percentile(np.hypot(flow[..., 0], flow[..., 1]), 98)) + .02
    with ThreadPool(os.cpu_count()) as pool: gone = np.concatenate([[0], np.cumsum(pool.map(moved, range(1, len(small))))])
    pick = sorted({int(np.argmin(np.abs(gone - g))) for g in np.linspace(0, gone[-1], CLIPS[n][3])} | {0, len(small) - 1})
    print(f"{CLIPS[n][0]}: {len(small)} frames, {len(pick)} kept, biggest step {max(gone[y] - gone[x] for x, y in zip(pick, pick[1:])) * 3:.1f} px at 1440 wide")
    return pick, [float(gone[i] / gone[-1]) for i in pick]


cv2.setNumThreads(1)
picks = [choose(n) for n in range(len(CLIPS))]
starts = np.concatenate([[0], np.cumsum([len(k) for k, _ in picks])]).tolist()

# The scene: [place in it, which picture].
scene = [(0., 0)]
for n, begin, end in SCENE:
    keep, gone = picks[n]
    leg = sorted((begin + (end - begin) * g, starts[n] + k) for k, g in enumerate(gone))
    # Holding still. The page comes to rest on one of these places, so there is one wherever the scroll may stop.
    while leg[0][0] - scene[-1][0] > .012: scene.append((scene[-1][0] + .01, scene[-1][1]))
    scene += [(t, k) for t, k in leg if t > scene[-1][0]]
while scene[-1][0] < .99: scene.append((scene[-1][0] + .01, scene[-1][1]))
if scene[-1][0] < 1: scene.append((1., scene[-1][1]))

if a.out.exists(): shutil.rmtree(a.out)
for name in ("desktop", "mobile", "sharp"): (a.out / name).mkdir(parents=True)


def save(job):
    i, pic = job
    # The blue cover is the only colour. The clips warm the bare metal a little, so all but the blue goes back to grey.
    blue = np.clip((pic[..., 0].astype(np.float32) - pic[..., 1:].max(axis=2) - 12) / 30, 0, 1)[..., None]
    pic = (pic * blue + cv2.cvtColor(pic, cv2.COLOR_BGR2GRAY)[..., None] * (1 - blue)).round().astype(np.uint8)
    h, w = pic.shape[:2]
    cut = round(h * PHONE[0] / PHONE[1]); left = round(PHONE_MIDDLE * w - cut / 2)
    for name, src, size, quality in (("desktop", pic, WIDE, 70), ("sharp", pic, SHARP, 60), ("mobile", pic[:, left:left + cut], PHONE, 64)):
        how = cv2.INTER_AREA if src.shape[1] >= size[0] else cv2.INTER_CUBIC
        if i == 0 and a.first and name != "desktop":
            still = cv2.resize(src, (1920, 1080) if name == "sharp" else (900, 750), interpolation=cv2.INTER_AREA)
            cv2.imwrite(f"{a.first}{'' if name == 'sharp' else '-phone'}.webp", still, [cv2.IMWRITE_WEBP_QUALITY, 72])
        cv2.imwrite(str(a.out / name / f"{i:04d}.webp"), cv2.resize(src, size, interpolation=how), [cv2.IMWRITE_WEBP_QUALITY, quality])


with ThreadPool(os.cpu_count()) as pool:
    for n, (keep, _) in enumerate(picks):
        batch = []
        for f, pic in enumerate(frames(n)):
            if f in keep: batch.append((starts[n] + keep.index(f), pic))
            if len(batch) == 8: pool.map(save, batch); batch = []
        pool.map(save, batch)


def made(name):
    files = sorted((a.out / name).iterdir())
    print(f"{name}: {len(files)} pictures, {sum(f.stat().st_size for f in files) / 1e6:.1f} MB")
    return hashlib.sha256(b"".join(f.read_bytes() for f in files)).hexdigest()[:8]


count, full = starts[-1], made("sharp")
at, of = [round(t, 5) for t, _ in scene], [k for _, k in scene]
cut = SHARP[1] * PHONE[0] / PHONE[1]; left = PHONE_MIDDLE * SHARP[0] - cut / 2


def entry(name, size, wide, move):
    pins = {k: [[0, round((x * SHARP[0] - move) / wide, 4), y]] for k, (x, y) in PARTS.items()}
    return {"dir": name, "count": count, "width": size[0], "height": size[1], "ext": "webp", "made": made(name), "at": at, "of": of, "tracks": pins,
            "sharp": {"dir": "sharp", "width": round(wide), "height": SHARP[1], "ext": "webp", "made": full, "boxes": [[-round(move), 0, *SHARP]] * count}}


(a.out / "manifest.json").write_text(json.dumps({"desktop": entry("desktop", WIDE, SHARP[0], 0), "mobile": entry("mobile", PHONE, cut, left)}))
print(f"{len(scene)} places in the scene")
