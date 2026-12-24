# Live 3D: the school, the garden rooms and the tower

Source for demo.gainwright.ai/school, /garden-rooms and /tower. Blender works out the light, Three.js shows it, so a phone gets soft light and shadows without computing any.

1. `pip install bpy pillow numpy`, then `python3 fetch_assets.py`: furniture, trees, surfaces and skies from Poly Haven and ambientCG, all CC0. They go in `../assets`, which is not kept here.
2. `node make_art.js` draws whiteboards, posters and prints into `../art`. `python3 make_sky.py` makes the sky.
3. `school.py` and `garden.py` are the models, made from the blocks in `kit.py`. Run one with a view's name (`python3 garden.py out,snug`) for a quick picture.
4. `python3 bake.py garden "" .25` is a rough bake in minutes. Without the last number it is the real one: about an hour each on four cores. Name parts in the second place to redo only those.
5. `python3 trees.py 1024` takes the far-off trees' pictures. `python3 mats.py garden` lists the surfaces.
6. `python3 mend.py garden` gives light to corners of the furniture that got none. Run it once after each bake of a part ending `_props`. `python3 redo.py garden in_m_snug` cleans the grain again without baking, if you change how that is done.
7. `TOOLS=<folder with @gltf-transform/*, meshoptimizer, sharp> node pack.mjs out/garden public/scenes/garden-rooms` makes the files the page loads.

The page code is in `lib/live3d` (shared), `lib/school`, `lib/garden` and `lib/tower`.

The tower (`tower.py`) is one home, lit here, in a building, bay, hills and town that the page draws itself (`lib/tower/building.ts` and `world.ts`). Before baking, run `make_day.py` for its sky and `make_prints.py` for its pictures. The terrace looks flat in the light that suits the rooms, so bake it again by itself with less sky and more sun: `SKY=.85 SUN=12 python3 bake.py tower terrace,terrace_props`, then `python3 mend.py tower terrace_props`. After `pack.mjs`, run `python3 tower_trees.py <website>/public/scenes`. The walls in `tower.py` and `lib/tower/plan.ts` have to match.

Things that go wrong:
- Metal has no diffuse light, so it bakes black. `bake.py` turns it to paint first; the page adds the shine.
- Books and bottles touch each other, so light read at their corners is black. Parts ending `_small` read it a little way in.
- gltf-transform's `dedup` treats two surfaces as one when only their names differ. Leave materials out of it.
- The light doesn't depend on the colour of a wall much, so cladding swaps without another bake. Size and furniture do need their own.
- Garden rooms have two bakes: the sun and sky, and the lamps alone. Evening is the second plus a little of the first, turned blue.
- Blender darkens a texel by how much of it a wall covers, which leaves dark or speckled lines along every edge. `oidn_run.py` divides that out.
- In a dim room many texels are black by chance. Count them as light of nought, not as gaps, or the wall comes out blotchy.
- A tree that fades out of the way leaves a black patch where its trunk stood. `redo.py` fills it on the ground.
- Light kept at the corners of furniture is grainy with few samples, and a sofa looks like crumpled foil. The tower uses 400 and then `SOFTEN`.

## Keeping a phone smooth

- Only `Ticker` (`lib/live3d/ticker.ts`) asks for frames. Asking from inside a frame as well doubled the drawing every frame, which froze the school on the first basketball shot. `tests/ticker.test.ts` covers it.
- `scripts/lite.mjs` makes lighter furniture in `geo/lite/`. A phone shows that from outside and fetches the full copy when you walk in. Run it again after `pack.mjs`, and keep `LITE` in `lib/school/tour.ts` in step.
- `stage.warm()` unpacks pictures and prepares surfaces a little at a time behind the loading bar. Anything that turns up later (a ball, say) should be made before `stage.go()`.
- A test with reduced motion or a stopped draw loop can't see a frame fault. Take a shot with real motion.
- Scrolling through a scene is one path and one spring (`lib/live3d/rail.ts`). Separate moves between stops, each restarted by the next swipe, pull the camera back and stutter. Up and down walks and sideways looks: a swipe does one or the other.
