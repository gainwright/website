# Live 3D: the school, the garden rooms, the tower, the building site and the lofts

Source for demo.gainwright.ai/school, /garden-rooms, /tower, /site-jobs and /loft. Blender works out the light, Three.js shows it, so a phone gets soft light and shadows without computing any.

1. `pip install bpy pillow numpy`, then `python3 fetch_assets.py`: furniture, trees, surfaces and skies from Poly Haven and ambientCG, all CC0. They go in `../assets`, which is not kept here.
2. `node make_art.js` draws whiteboards, posters and prints into `../art`. `python3 make_sky.py` makes the sky.
3. `school.py` and `garden.py` are the models, made from the blocks in `kit.py`. Run one with a view's name (`python3 garden.py out,snug`) for a quick picture.
4. `python3 bake.py garden "" .25` is a rough bake in minutes. Without the last number it is the real one: about an hour each on four cores. Name parts in the second place to redo only those.
5. `python3 trees.py 1024` takes the far-off trees' pictures. `python3 mats.py garden` lists the surfaces.
6. `python3 mend.py garden` gives light to corners of the furniture that got none. Run it once after each bake of a part ending `_props`. `python3 redo.py garden in_m_snug` cleans the grain again without baking, if you change how that is done.
7. `TOOLS=<folder with @gltf-transform/*, meshoptimizer, sharp> node pack.mjs out/garden public/scenes/garden-rooms` makes the files the page loads.

The page code is in `lib/live3d` (shared), `lib/school`, `lib/garden`, `lib/tower`, `lib/site` and `lib/loft`.

The tower (`tower.py`) is one home, lit here, in a building, bay, hills and town that the page draws itself (`lib/tower/building.ts` and `world.ts`). Before baking, run `make_dusk.py` for its sky, `make_prints.py` for its pictures and `make_tiles.py` for the green tiles in the bathroom. After `pack.mjs`, run `python3 tower_trees.py <website>/public/scenes`. The walls in `tower.py` and `lib/tower/plan.ts` have to match, and so do the floor plan's furniture and doors (`lib/tower/drawing.ts`).

The tower going up when the page opens is all drawn by the page. `lib/tower/rise.ts` is its timing, `site.ts` is the crane, netting and cloud, and each part in `building.ts` waits for its floor's turn. It has to end on the page's own first view. Change it and `tests/tower-build.test.ts` checks that. The page has a button to watch it again, and anyone who has asked for less motion starts at the finished tower. The mud, gravel and concrete are three small greys from `python3 make_ground.py`, coloured and lit in `glsl.ts`.

The building site (`yard.py`) is Brace & Ledger's, the recruiter demo. It wants its own downloads (`fetch_site.py`) and its sky and drawings (`yard_art.py`), and `cars.py` for the cars, then: bake, `mend.py yard`, `mats.py yard`, `yard_extra.py`, `pack.mjs`, `pack_cars.mjs ../out/cars <website>/public/scenes/site-jobs`, `tower_trees.py <website>/public/scenes site-jobs`. The crane, the digger and the vehicles are other people's models under CC BY 4.0 (`heavy.py`, `cars.py`): `ATTRIBUTION.md` says whose, and the page links to the same list. The page draws the sky, streets and town (`lib/site/world.ts`) and the traffic (`lib/site/traffic.ts`) and turns the crane, so the crane's top, its cab glass and its load are saved from the point they turn on (`MOVED`). The sum for the blue of the sky is in `yard_art.py` and `lib/site/glsl.ts`: change both. Where the jobs stand is in `lib/site/jobs.ts`, and what a flight has to go round is in `lib/site/path.ts`: move something in the model and those want checking (`tests/site.test.ts`).

The lofts (`loft.py`) are three houses on one street, each with its loft as it is and three ways to convert it. The sizes are in `lib/loft/plan.json`, which the page works out headroom, floor area and volume from, so change them there and bake again. Before baking, run `make_loft_tex.py` and `make_loft_sky.py`. Every loft has two bakes: the roof on, and the roof off with the sun falling in. The page fades from one to the other as the roof lifts. The far trees' pictures are the garden rooms' ones: put `tree0.png`, `tree1.png` and `tree.json` (the `tree` part of its `scene.json`) in `out/` before `mats.py`. To bake from a folder outside the repo, set `LOFT_PLAN` to the full path of `plan.json`.

Things that go wrong:
- Metal has no diffuse light, so it bakes black. `bake.py` turns it to paint first; the page adds the shine.
- Books and bottles touch each other, so light read at their corners is black. Parts ending `_small` read it a little way in.
- gltf-transform's `dedup` treats two surfaces as one when only their names differ. Leave materials out of it.
- The light doesn't depend on the colour of a wall much, so cladding swaps without another bake. Size and furniture do need their own.
- Garden rooms have two bakes: the sun and sky, and the lamps alone. Evening is the second plus a little of the first, turned blue.
- Blender darkens a texel by how much of it a wall covers, which leaves dark or speckled lines along every edge. `oidn_run.py` divides that out.
- In a dim room many texels are black by chance. Count them as light of nought, not as gaps, or the wall comes out blotchy.
- A tree that fades out of the way leaves a black patch where its trunk stood. `redo.py` fills it on the ground.
- In a shader, compare floors with a gap (`abs( vF - pick ) < 0.5`), never `==`: the number arrives a hair off and the surface goes to speckles. A plain `normalize` of something with no length gives white blots.
- Light kept at the corners of furniture is grainy with few samples, and a sofa looks like crumpled foil. The tower uses 400 and then `SOFTEN`.
- The ends of a crane's braces are inside the posts they are welded to, so with no corners in between a brace bakes black from end to end. `heavy.cut` adds some.
- Lettering on the digger is set into its panels like tiles. Taking it out leaves holes in the shape of the letters, so `heavy.py` paints it the colour of the panel instead.
- Scaffold, reinforcing bar and a crane's lattice are thinner than a dot on the screen, and twinkle. Materials named in `THIN` are never drawn thinner than a dot, and fade instead (`lib/site/thin.ts`). Use them for rods only: on a flat thing the edges swell.
- Two faces in the same place bake black, because each shades the other. Move one a few millimetres.
- `bake.py` renames a roof it splits off to `lift`. If that loses its tag, every roof stays on the house and all the rooms bake dark. `KEEP_LIFT` keeps the tag.
- A picture three.js takes all round a room (`WebGLCubeRenderTarget`) is read the way round it was taken. Flipping x, as for a loaded cube picture, swaps left and right in a mirror.
- A room's light is dimmer than a garden's, so `mend.py` goes by what is usual in that part. With one fixed limit it called half the furniture unlit.

## Making it look filmed

A scene asks for these in its `StageOptions`; one that asks for none looks as it was drawn.

- `film` (`lib/live3d/film.ts`): glow round lamps, fire and lit windows, then contrast, tinted darks and lights, and slightly darker corners. The scene is drawn once, straight to the screen, and copied from there, so its edges stay smooth.
- `floor` (`lib/live3d/mirror.ts`): floors and wet paving that show the room, from a second, smaller picture taken from below. `at()` gives the height, or null when it isn't worth drawing the scene twice, as from right across the road.
- `coat`: lacquer over paint. `worn`: surfaces that vary from place to place. `mist` in `surface.ts` is shared by everything drawn, trees and grass too.
- What a floor shows comes and goes over most of a second (`Stage.polish`). Switched on at a distance, it looked as if the floor's picture had only just loaded.
- Every new kind of surface is a shader more to prepare before a scene opens, and a phone takes longest. Give amounts as uniforms, not as numbers written into the shader. A phone goes without `coat`, and has bumps only on floors and what `bumps` names. `warm()` prepares the shaders for the room pictures as well, side by side with the rest.
- No motion blur and no film grain: you steer these yourself, and both look like a fault.
- A device that falls behind loses sharpness down to 1.5, then the floor reflections, then more sharpness, then the glow (`Stage`, the ticker).
- The floor picture is marked `isXRRenderTarget` so three.js draws it with the same shaders as the screen. It then needs `internalFormat = "RGBA8"` as well, or smoothing its edges fails (`glBlitFramebuffer` in the console) and the floors reflect nothing.
- A floor must be hidden while its own picture is taken. `Stage` does that for everything named in `floor.on`.
- `mend_loft_sky.py` touches up the lofts' sky after a bake. Run it again after `pack.mjs`.

## Keeping a phone smooth

- Only `Ticker` (`lib/live3d/ticker.ts`) asks for frames. Asking from inside a frame as well doubled the drawing every frame, which froze the school on the first basketball shot. `tests/ticker.test.ts` covers it.
- `scripts/lite.mjs` makes lighter furniture in `geo/lite/`. A phone shows that from outside and fetches the full copy when you walk in. Run it again after `pack.mjs`, and keep `LITE` in `lib/school/tour.ts` in step.
- `stage.warm()` unpacks pictures and prepares surfaces a little at a time behind the loading bar. Anything that turns up later (a ball, say) should be made before `stage.go()`.
- A test with reduced motion or a stopped draw loop can't see a frame fault. Take a shot with real motion.
- Scrolling through a scene is one path and one spring (`lib/live3d/rail.ts`). Separate moves between stops, each restarted by the next swipe, pull the camera back and stutter. Up and down walks and sideways looks: a swipe does one or the other.
