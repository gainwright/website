# Showcase walkthrough implementation plan

**Goal:** Private stepped pages at `/show/<id>` that show one client what AI could do on their site.

**Architecture:** Route handlers return a full HTML page built from one content file per showcase on
the data volume. Plain scripts and styles in `public/showcase/`. One AI endpoint calls OpenRouter
with server-built prompts and falls back to scripted replies.

**Tech stack:** Next.js route handlers, TypeScript, three.js 0.128 (already installed), Node's test
runner (`npm test`). Spec: `docs/superpowers/specs/2026-12-14-showcase-walkthrough-design.md`.

Every task: write the test first, watch it fail, write the code, watch it pass, commit.

## Slice 1: shell, store, table

### Task 1: content store
- Create `lib/showcase/store.ts`, `tests/showcase.test.ts`; add `SHOWCASE_DIR` to `tests/setup.ts`.
- [x] Tests: `checkShowcase` accepts a full made-up showcase and names the field that is wrong
      (unknown screen kind, missing title, bad phone, too many screens); `save` then `load` round-trips;
      `load` of a bad or missing id is null.
- [x] Code: types `Showcase`, `Screen` (one per kind), `checkShowcase(value) -> { ok, value | error }`,
      `load(id)`, `save(showcase)`, `SHOWCASE_DIR`. Ids use `validId` from `lib/prepitch/store`.

### Task 2: the page
- Create `lib/showcase/page.ts`, `app/show/[id]/route.ts`.
- [x] Tests: GET of a saved showcase is 200 with `X-Robots-Tag: noindex, nofollow`, one `<section>`
      per screen, and client text HTML-escaped; unknown id is 404.
- [x] Code: `renderShowcase(showcase)`; every string through one `esc`; brand colours from the
      content file checked as hex before use; screens rendered by kind.

### Task 3: upload
- Create `app/api/show/[id]/route.ts`; modify `proxy.ts`, `tests/proxy.test.ts`.
- [x] Tests: PUT without the cookie is 401; with it, saves and GET returns it; a bad body is 400 with
      the field named; in production the public address answers 404 for `/api/show/<id>` but serves
      `/api/show/<id>/ai` and `/show/<id>`.

### Task 4: stepping, styles and the 3D table
- Create `public/showcase/show.css`, `show.js`, `table.js`.
- [x] `show.js`: Next, Back, arrow keys, hash keeps the screen, progress dots.
- [x] `table.js`: oval table, N seats, turns to the active stage, lights one seat; SVG fallback when
      WebGL is missing or `prefers-reduced-motion` is set.
- [x] Check in a browser at 1440 and 390 wide with a made-up showcase: no console errors, no
      sideways scroll, fallback shows with reduced motion.

## Slice 2: AI, boardroom, chat

### Task 5: AI endpoint
- Create `lib/showcase/ai.ts`, `app/api/show/[id]/ai/route.ts`.
- [x] Tests (fetch stubbed): the prompt contains the content's material and the rules, and none of the
      visitor's text in the system part; no key returns the fallback; an OpenRouter error or timeout
      returns the fallback; the per-address limit returns the fallback after N calls; over-long input
      is cut; an unknown demo is 400.
- [x] Code: `buildMessages(showcase, demo, input)`, `allow(address, id)`, `ask(...)` with a 20 second
      timeout. Confirm the OpenRouter request shape and model id against its docs before writing.

### Task 6: boardroom and chat screens
- Modify `lib/showcase/page.ts`, `public/showcase/show.js`, `show.css`.
- [x] Tests: the chat screen's WhatsApp link is `https://wa.me/<digits>?text=` with the summary
      URL-encoded; the page carries no prompt text.
- [x] Browser check with and without a key.

## Slice 3: health check

### Task 7: health check
- Modify the store (kind `healthcheck`), `ai.ts`, `page.ts`, `show.js`.
- [x] Tests: answers outside the listed options are refused; the fallback readout names the weakest
      answers; the prompt lists each question with the chosen answer.
- [x] Browser check.

## Finish
- [x] README section "Showcase pages"; `.env.example` gets `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`,
      `SHOWCASE_DIR`; Dockerfile makes `/data/showcase`.
- [x] `npm test`, `npm run typecheck`, `npm run build`.
