# Showcase walkthrough: design

14 December 2026. Approved by Don in conversation.

## What it is

A private, stepped page we send to one client to show what AI could do on their own website. One
change per screen, each with something they can try. Address: `gainwright.ai/show/<id>`, where the id
ends in random characters, as with `/for/<id>`. Never listed, never indexed.

## What stays out of git

This repository is public. The code here is generic. Everything about the client (names, wording,
findings, FAQ, case studies, colours, phone number, the scenario) is one JSON file per showcase on
the data volume: `/data/showcase/<id>.json` in production, `.data/showcase/` in development,
`SHOWCASE_DIR` to change. Tests use made-up content.

## Screens

The content file lists the screens in order. Each has a `kind`:

- `intro`: a heading and a few lines.
- `findings`: a short list of "now" and "better" pairs.
- `table3d`: a 3D table with seats (three.js). It turns through a list of stages as the visitor
  steps through them; one seat lights at each. A still SVG shows when WebGL is missing or the
  visitor prefers reduced motion.
- `boardroom`: a scenario, a box for the visitor's recommendation, and an AI chair who asks two
  follow-up questions.
- `healthcheck`: a set of multiple-choice questions, then a one-page readout written by AI from
  the answers.
- `chat`: answers questions from the client's own FAQ and case studies, then offers a WhatsApp
  link (`wa.me/<number>?text=<summary>`) with the conversation summarised.
- `outro`: what happens next, and one button.

"Next" and "Back" move between screens; arrow keys work; the address keeps the screen number in the
hash so a link can open on any screen.

## AI

`POST /api/show/<id>/ai` with `{ demo, input }`. The server builds the prompt from the content file,
so the page cannot change the instructions. It calls OpenRouter (`OPENROUTER_API_KEY`;
`OPENROUTER_MODEL` picks the model). Each demo has a scripted fallback in the content file. The
fallback is returned when there is no key, when OpenRouter fails or times out, and when a limit is
reached, so a demo never shows an error.

Limits, held in memory: calls per address per hour, calls per showcase per day, and a cap on input
length and on reply length. Nothing a visitor types is stored.

The instructions for every demo say: you are an AI demo, say so if asked, never state fees, never
make a commitment on the client's behalf, answer only from the supplied material.

## Loading content

`PUT /api/show/<id>` on the admin address, behind the existing sign-in cookie, saves a content file
after checking its shape. `GET` returns it. `proxy.ts` serves `/api/show/<id>` (not `/ai`) on the
admin address only; `/show/<id>` and `/api/show/<id>/ai` stay on the public address.

## Parts

- `lib/showcase/store.ts`: the content type, the checks, load and save.
- `lib/showcase/page.ts`: the HTML for the page.
- `lib/showcase/ai.ts`: prompts, limits, the OpenRouter call, fallbacks.
- `public/showcase/show.css`, `show.js`, `table.js`: styles, stepping and demos, the 3D table.
- `app/show/[id]/route.ts`, `app/api/show/[id]/route.ts`, `app/api/show/[id]/ai/route.ts`.
- `tests/showcase.test.ts`.

## Order

1. Shell, store, upload, intro, findings, 3D table, outro.
2. AI endpoint, boardroom, chat with WhatsApp handover.
3. Health check.

## Not in this version

An editor for content files, email of the health check readout, a WhatsApp bot, analytics.
