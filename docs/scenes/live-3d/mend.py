"""Vertices inside a joint, or behind a clock glass, get no light and show as black bands. Give them the light of their neighbours. usage: mend.py <module> [part,part]"""
import sys, os, glob, json, struct, numpy as np
D = f"{os.path.dirname(os.path.abspath(__file__))}/../out/{sys.argv[1]}"
for g in sorted(glob.glob(f"{D}/*_props.glb")):
    if len(sys.argv) > 2 and os.path.basename(g)[:-4] not in sys.argv[2].split(","): continue
    b = bytearray(open(g, "rb").read()); L = struct.unpack("<I", b[12:16])[0]; j = json.loads(b[20:20 + L]); o = 28 + L
    def acc(i, n):
        a = j["accessors"][i]; v = j["bufferViews"][a["bufferView"]]; return np.frombuffer(b, {5126: "<f4", 5125: "<u4", 5123: "<u2", 5121: "u1"}[a["componentType"]], a["count"] * n, o + v.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, n)
    t = 0
    for me in j["meshes"]:
        for p in me["primitives"]:
            C = acc(p["attributes"]["COLOR_0"], 4); P = acc(p["attributes"]["POSITION"], 3); T = acc(p["indices"], 1).reshape(-1, 3).astype(np.int64)
            _, w = np.unique(np.round(P * 2000).astype(np.int64), axis=0, return_inverse=True); w = w.ravel(); n = w.max() + 1; E = np.concatenate([w[T[:, [0, 1]]], w[T[:, [1, 2]]], w[T[:, [2, 0]]]]); E = np.concatenate([E, E[:, ::-1]])
            top = C[:, :3].max(1).astype(int); lit = top > min(60, .4 * np.median(top))  # where the lamps don't reach but daylight does, no lamplight is right
            for ch in ([0, 1, 2], [3]):
                c = C[:, ch].astype(np.float64)
                if lit.all() or not lit.any(): continue
                s = np.zeros((n, len(ch))); k = np.zeros(n); np.add.at(s, w[lit], c[lit]); np.add.at(k, w[lit], 1); f = s / np.maximum(k, 1)[:, None]; ok = k > 0
                for _ in range(12):
                    s = np.zeros_like(f); k = np.zeros(n); e = E[ok[E[:, 1]]]; np.add.at(s, e[:, 0], f[e[:, 1]]); np.add.at(k, e[:, 0], 1); new = ~ok & (k > 0); f[new] = s[new] / k[new][:, None]; ok |= new
                f[~ok] = np.median(c[lit], 0) if len(ch) == 3 else 0; C[np.ix_(~lit, ch)] = np.round(f[w[~lit]]); t += int((~lit).sum())
    open(g, "wb").write(b); print(os.path.basename(g), "mended", t, flush=True)
