"""Download the CC0 models, surfaces and skies the scenes are made from (Poly Haven and ambientCG)."""
import json, os, sys, urllib.request, zipfile, io, concurrent.futures as cf
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets")
MODELS = """brass_vase_02 wooden_bowl_01 ceramic_vase_03
SchoolChair_01 SchoolDesk_01 jacaranda_tree tree_small_02 shrub_04 shrub_02 metal_stool_02 wooden_display_shelves_01 steel_frame_shelves_01
decorative_book_set_01 book_encyclopedia_set_01 wall_clock potted_plant_01 potted_plant_02 modern_arm_chair_01 chemistry_set industrial_microscope
vintage_microscope bunsen_burner wooden_picnic_table coffee_table_round_01 modern_ceiling_lamp_01 stationery_supplies binder_notebook
modular_street_seating desk_lamp_arm_01 fire_alarm marble_bust_01 painted_wooden_bench
mid_century_lounge_chair modern_coffee_table_01 modern_wooden_cabinet throw_pillows_01 wicker_basket_01 outdoor_table_chair_set_01 ceramic_vase_01 watering_can_metal_01 pachira_aquatica_01 calathea_orbifolia_01 planter_pot_clay grass_medium_01 potted_plant_04
cardboard_box_01 vintage_suitcase covered_car""".split()
TEXTURES = "black_walnut_veneer_01 marble_01 red_brick laminate_floor_02 laminate_floor_03 wood_floor oak_veneer_01 plywood linoleum_brown granite_tile large_floor_tiles_02 painted_plaster_wall asphalt_04 concrete_tiles_02 rectangular_parquet herringbone_parquet japanese_cedar_planks weathered_plank_siding white_planks_clean wood_planks_grey grey_roof_tiles_02 white_oak_veneer hinoki_planks brick_wall_006 white_stucco clay_roof_tiles_03".split()
HDRIS = {"noon_grass": "4k", "meadow_2": "4k", "industrial_sunset_02_puresky": "4k"}
ACG = ["Grass004", "Grass001", "Carpet016", "Carpet013", "Fabric030", "PavingStones138"]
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
# The cedar cladding: the planks above, less orange and a little lighter.
from PIL import Image, ImageEnhance; import shutil
i = Image.open(f"{OUT}/tex/japanese_cedar_planks_col.jpg").convert("RGB"); ImageEnhance.Brightness(ImageEnhance.Color(i).enhance(.42)).enhance(1.25).save(f"{OUT}/tex/cedar_col.jpg", quality=92)
for q in ("nor", "rough"): shutil.copy(f"{OUT}/tex/japanese_cedar_planks_{q}.jpg", f"{OUT}/tex/cedar_{q}.jpg")
