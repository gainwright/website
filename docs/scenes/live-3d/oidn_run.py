"""Clean the grain out of a baked lightmap with the denoiser that ships inside Blender."""
import ctypes as C, glob, os, bpy, numpy as np
def fill(a, n=24):
    """Spread the light a little past each piece, so the denoiser and the smaller mip levels never pull in black."""
    e = a.sum(2) <= 0; a = a.copy()
    for _ in range(n):
        if not e.any(): break
        s = np.zeros_like(a); c = np.zeros(e.shape, np.float32); k = (~e).astype(np.float32)
        for ax, d in ((0, 1), (0, -1), (1, 1), (1, -1)): s += np.roll(a * k[..., None], d, ax); c += np.roll(k, d, ax)
        g = e & (c > 0); a[g] = s[g] / c[g][:, None]; e = e & ~g
    a[e] = np.median(a[~e], 0) if (~e).any() else 0; return a
def run(a):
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
