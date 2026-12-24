"""Download the CC0 models, surfaces and skies the scenes are made from (Poly Haven and ambientCG)."""
import json, os, sys, urllib.request, zipfile, io, concurrent.futures as cf
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets")
MODELS = "cement_bag concrete_road_barrier concrete_road_barrier_02 metal_toolbox plastic_crate_01 power_box_01 rubber_boots classic_laptop clipboard metal_office_desk plastic_thermos vintage_electric_kettle korean_fire_extinguisher_01 flood_lights cardboard_box_01 Drill_01 tool_cart industrial_pastic_container wooden_ladder_02 wall_clock portable_generator modern_arm_chair_01 old_tyre pot_enamel_01 shrub_02".split()
TEXTURES = "concrete_floor_worn_001 concrete_wall_007 concrete_wall_008 brushed_concrete brown_mud_02 muddy_tracks gravel_floor_02 plywood weathered_planks wood_planks_dirt box_profile_metal_sheet concrete_layers_02 red_brick laminate_floor_02 worn_asphalt gravelly_sand".split()
HDRIS = {"kloofendal_48d_partly_cloudy_puresky": "4k"}
ACG = ["Carpet016","Fabric030"]
# From Sketchfab, by way of the Objaverse set, all CC BY 4.0: who made each is in ATTRIBUTION.md, and that has to stay with them.
EXTRA = {"generic_passenger_cars": "20f9af9b8a404d5cb022ac6fe87f21f5", "generic_service_vehicles": "8ff2a13f30914932a70c7950cfa58465", "tower_crane": "49851dc7a51b43bda6aea06856c26a85", "excavator": "84cd8adb9d104010b10f3fa89e5f6a70"}
def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "curl/8"}), timeout=180).read()
def save(url, path):
    if os.path.exists(path): return
    os.makedirs(os.path.dirname(path), exist_ok=True); d = get(url); open(path, "wb").write(d)
def files(n): return json.loads(get(f"https://api.polyhaven.com/files/{n}"))
jobs = []
def model(n):
    g = files(n)["gltf"]["1k" if "tree" not in n else "2k"]["gltf"]; b = f"{OUT}/models/{n}"
    save(g["url"], f"{b}/{n}.gltf")
    for p, i in g["include"].items():
        assert ".." not in p and not p.startswith("/")
        save(i["url"], f"{b}/{p}")
def tex(n):
    f = files(n)
    for k, o in (("Diffuse", "col"), ("nor_gl", "nor"), ("Rough", "rough")): save(f[k]["2k"]["jpg"]["url"], f"{OUT}/tex/{n}_{o}.jpg")
def hdri(n): save(files(n)["hdri"][HDRIS[n]]["hdr"]["url"], f"{OUT}/hdri/{n}.hdr")
def acg(n):
    if os.path.exists(f"{OUT}/tex/{n}_col.jpg"): return
    z = zipfile.ZipFile(io.BytesIO(get(f"https://ambientcg.com/get?file={n}_2K-JPG.zip")))
    for i in z.namelist():
        for a, o in (("_Color.jpg", "col"), ("_NormalGL.jpg", "nor"), ("_Roughness.jpg", "rough")):
            if i.endswith(a): open(f"{OUT}/tex/{n}_{o}.jpg", "wb").write(z.read(i))
os.makedirs(f"{OUT}/tex", exist_ok=True)
with cf.ThreadPoolExecutor(8) as ex:
    fs = {ex.submit(f, n): n for f, l in ((model, MODELS), (tex, TEXTURES), (hdri, HDRIS), (acg, ACG)) for n in l}
    for f in cf.as_completed(fs):
        if f.exception(): print(fs[f], repr(f.exception()))
import gzip, struct; from PIL import Image
O = "https://huggingface.co/datasets/allenai/objaverse/resolve/main/"; where = json.loads(gzip.decompress(get(O + "object-paths.json.gz"))) if not all(os.path.exists(f"{OUT}/ext/{n}.glb") for n in EXTRA) else {}
for n, u in EXTRA.items(): save(O + where[u], f"{OUT}/ext/{n}.glb") if where else None
# the crane's own pictures, laid out the way the other surfaces are
b = open(f"{OUT}/ext/tower_crane.glb", "rb").read(); L = struct.unpack("<I", b[12:16])[0]; j = json.loads(b[20:20 + L]); m = next(q for q in j["materials"] if q["name"] == "material"); p = m["pbrMetallicRoughness"]
def picture(t): v = j["bufferViews"][j["images"][j["textures"][t["index"]]["source"]]["bufferView"]]; q = 28 + L + v.get("byteOffset", 0); return Image.open(io.BytesIO(b[q:q + v["byteLength"]])).convert("RGB")
picture(p["baseColorTexture"]).save(f"{OUT}/tex/crane_skin_col.jpg", quality=95); picture(m["normalTexture"]).save(f"{OUT}/tex/crane_skin_nor.jpg", quality=95); picture(p["metallicRoughnessTexture"]).save(f"{OUT}/tex/crane_skin_rough.jpg", quality=95)
