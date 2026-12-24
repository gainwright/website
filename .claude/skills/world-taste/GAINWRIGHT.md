# Our notes on this skill

This is our own copy of [StarKnightt/world-taste](https://github.com/StarKnightt/world-taste) by Prasenjit Nayak, version 1.2.0, commit `1b2dd55` (23 December 2026). MIT, see `LICENSE`. The photos in `assets/gallery/refs/` keep their own licences, listed in `CREDITS.md` there.

Edit any file here. Git shows what we changed: the first commit of this folder is the original, untouched. Their `examples/` and `tests/` folders were left out.

## What to know when using it on our work

- **The kit needs WebGPU, our site uses WebGL.** `assets/lib/` and `templates/valley/` show an error page to a visitor whose browser has no WebGPU. For anything on demo.gainwright.ai, use the WebGL recipes in `references/systems.md`, or the code in `lib/live3d`.
- **It is about outdoor places.** For rooms, baked light and furniture, start from `docs/scenes/live-3d/README.md` and use this skill for the light, the reference photos and the check.
- **No graphics card in the cloud container.** `world-check.mjs` works there, but ignore its frame rates. `capture.mjs` does not: with `--allow-software` it finished without an error but the valley's still was completely black (tried once, 24 December 2026). Run anything built on the kit on a computer with a graphics card.
- **Playwright is already in the cloud container.** Link it into the project (`ln -s /opt/node-tools/node_modules/playwright node_modules/playwright`) instead of installing another version, which won't find the browser.
- **Reference photos:** short searches work ("lake shore sunset"), and Wikimedia limits how often you can ask. Look at each photo, because the first results are often the wrong mood.
