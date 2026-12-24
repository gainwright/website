"""Clean the grain out of a baked lightmap with the denoiser that ships inside Blender."""
from PIL import Image
import ctypes as C, glob, os, bpy, numpy as np
def fill(a, n=24):
    """Spread the light a little past each piece, so the denoiser and the smaller mip levels never pull in black."""
    e = a.max(2) <= 0; a = a.copy()
    for _ in range(n):
        if not e.any(): break
        s = np.zeros_like(a); c = np.zeros(e.shape, np.float32); k = (~e).astype(np.float32)
        for ax, d in ((0, 1), (0, -1), (1, 1), (1, -1)): s += np.roll(a * k[..., None], d, ax); c += np.roll(k, d, ax)
        g = e & (c > 0); a[g] = s[g] / c[g][:, None]; e = e & ~g
    a[e] = np.median(a[~e], 0) if (~e).any() else 0; return a
def blur(a, m, sig):
    """A blur that only counts texels with light worked out for them."""
    r = int(sig * 2.5 + .5); k = np.exp(-.5 * (np.arange(-r, r + 1) / sig) ** 2).astype(np.float32); n = a * m[..., None]; w = m.astype(np.float32)
    for ax in (0, 1):
        q = np.zeros_like(n); v = np.zeros_like(w)
        for i, g in enumerate(k): q += g * np.roll(n, i - r, ax); v += g * np.roll(w, i - r, ax)
        n, w = q, v
    return n / np.maximum(w, 1e-6)[..., None]
def settle(a, m):
    """The denoiser takes grain on small pieces for texture and leaves it. Smooth it wherever there is no real edge."""
    for lo, hi, t in ((1.0, 2.6, .22), (1.3, 5.0, .11)):
        g, h = blur(a, m, lo), blur(a, m, hi); d = np.abs(g - h).max(2) / np.maximum(h.max(2), .02); d = blur(d[..., None], m, 1.5)[..., 0]
        k = np.clip((t - d) / (t * .5), 0, 1)[..., None]; a = np.where(m[..., None], h * k + a * (1 - k), a)
    return a
def run(a, cover=None):
    """Blender darkens a texel by how little of it is covered, so divide that out first. Covered but black is real shade, not a gap."""
    if cover is None: m = a.sum(2) > 0
    else: m = cover > .04; a = a / np.maximum(cover, .04)[..., None]
    a = np.where(m[..., None], np.maximum(a, 1e-5), 0); return fill(settle(clean(a), m) * m[..., None] + np.where(m[..., None], 1e-6, 0))
def patch(a, dark):
    """Fill whole dark patches, such as the ground under a tree trunk that fades out of the way."""
    m = a.max(2) > dark; h, w = m.shape; q = 8; g = (a * m[..., None]).reshape(h // q, q, w // q, q, 3).sum((1, 3)); n = m.reshape(h // q, q, w // q, q).sum((1, 3)); f = g / np.maximum(n, 1)[..., None]
    for sig in (1.5, 4, 12): f = np.where((n > 0)[..., None], f, blur(f, f.max(2) > 0, sig))
    f = blur(f, f.max(2) > 0, .8); up = np.stack([np.asarray(Image.fromarray(f[..., c].astype(np.float32)).resize((w, h), 2)) for c in range(3)], 2); f = np.where(m[..., None], a, up)
    return f
def clean(a):
    a = np.ascontiguousarray(fill(a), np.float32); o = np.zeros_like(a); h, w = a.shape[:2]
    L = C.CDLL(next(q for p in __import__("site").getsitepackages() + [__import__("site").getusersitepackages()] for q in glob.glob(p + "/bpy/lib/libOpenImageDenoise.so.2")), mode=C.RTLD_GLOBAL); P = C.c_void_p
    L.oidnNewDevice.restype = P; L.oidnNewFilter.restype = P; L.oidnNewFilter.argtypes = [P, C.c_char_p]; L.oidnGetDeviceError.argtypes = [P, C.POINTER(C.c_char_p)]
    for f in ("oidnCommitDevice", "oidnCommitFilter", "oidnExecuteFilter", "oidnReleaseFilter", "oidnReleaseDevice"): getattr(L, f).argtypes = [P]
    L.oidnSetSharedFilterImage.argtypes = [P, C.c_char_p, P, C.c_int] + [C.c_size_t] * 5; L.oidnSetFilterBool.argtypes = [P, C.c_char_p, C.c_bool]
    d = L.oidnNewDevice(1); L.oidnCommitDevice(d)
    for kind in (b"RT",):
        f = L.oidnNewFilter(d, kind)
        if not f: continue
        for n, q in ((b"color", a), (b"output", o)): L.oidnSetSharedFilterImage(f, n, q.ctypes.data, 3, w, h, 0, 0, 0)
        if kind == b"RT": L.oidnSetFilterBool(f, b"hdr", True)
        L.oidnCommitFilter(f); L.oidnExecuteFilter(f); m = C.c_char_p(); e = L.oidnGetDeviceError(d, C.byref(m))
        if not e: print("denoised with", kind.decode()); L.oidnReleaseFilter(f); return np.maximum(o, 0)
        print("denoiser:", m.value)
    return a
