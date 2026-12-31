<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## House rules for anything a visitor sees

These come from Don, the owner. Each one is here because he had to say it. Follow them without being asked, and add to this list when he gives a new one.

**Words**
- Short. One or two sentences where a paragraph would go. If it needs more, put it in a fold or cut it.
- Plain British English, as Don would say it out loud on a call. No em dashes. No "it's not X, it's Y". No lists of three for rhythm. No hype.
- Say what we do, straight off. No opening that tells the reader what they are thinking ("You know AI could change how your business works. You're just not sure where to start"). Don: "it feels too AI". The line under the hero headline, "Every company needs AI, they just don't know how to use it yet", is Don's own and stays.
- The angle is that businesses don't know what to do with AI, are falling behind, and we help them catch up (Don, 17 December 2026). Where the hours go is supporting detail, kept in a fold and in the audit. No scare lines and no made-up figures.
- No "eight weeks" or any other single timescale for the work. Claude, training and a CRM take very different times, so say it depends on the job.
- The one day option is The Wright Day, described as in the proposals: Claude set up, where the hours go, skills in your words.
- The offer runs in this order (Don, 31 December 2026): free call, then The Wright Day or the Gain Audit, then the monthly plan, then builds, only after an audit. It is "For small to medium, owner-run firms". Do not name or list industries in the wording; the jobs we take off people and the demos show it. No prices on the site, and none in this repo, which is public.
- The Gain Audit runs up to five days. The one day version is The Wright Day. Never "three to five days".
- No full stop at the end of a headline, heading, card title or page title. A two-sentence headline keeps its middle stop and loses the last one ("Not consultants. Wrights").
- No arrow glyph (↗) and no diagonal arrow icon on links, anywhere.
- Do not quote real people other than clients' own testimonials. Clients stay anonymous in posts.
- Keep "Not consultants. Wrights" and "engineers, not developers". Never "technical partner": Don, 31 December 2026, "sounds desparate". We help firms run it themselves so they don't rely on us, and the monthly plan is there to build up their team.
- What we build goes in this order wherever it is listed: Claude, set up properly; your team, trained; custom CRM and software (singular "CRM" in the title).

**Visuals**
- A visual before a paragraph. Every option, card or service gets a picture or icon of its own, and what can be interactive is.
- Photographs are "plates": near-monochrome with one cobalt blue object. Nothing cartoony.
- One link to the Fieldhouse demo in the body of the home page, plus "Demo Showcase" in the header: a button where there is room, and in the dropdown menu (Don, 22 December 2026), and one main button per section.
- One testimonial per row, each with a big figure.

**Layout, checked before shipping**
- Look at every change in a browser at 1440, 1024, 768 and 390 wide, in light and in dark. Screenshots are looked at, not just taken.
- Things that sit in a row are the same height and line up (tiles, cards, buttons), whichever label wraps.
- Sections use the full width. The small numbered label sits above the headline, never in a column of its own on the left. No giant "gainwright." in the footer.
- Nothing scrolls sideways, nothing is covered by a control, and the last row of a wrapped grid does not leave an odd gap.
- Lighthouse on a phone stays above 90: lazy-load what is below the fold, WebP at the size shown, no third-party fonts or scripts in the first paint.

**Privacy**
- No cookies and nothing kept in the visitor's browser beyond their own light or dark choice, and one cookie if they ask on /privacy not to be counted. The one exception is Calendly on /book, which is covered in the privacy policy. Nothing goes between a visitor and the calendar: no banner, no button to show it (Don, 17 December 2026). Analytics is PostHog in memory mode; nothing a visitor types goes to it, and addresses are sent without query strings. Heatmaps are on; visit recordings stay off, because those need consent and we do not ask for it (Don, 17 December 2026). Keep the opt-out button on /privacy: heatmaps without consent depend on it.
- Crashes on the site and the live 3D demos go to PostHog (Don, 26 December 2026): the page, the error with anything quoted taken out, and the browser. From admin.gainwright.ai (the CRM and the editors), added 29 December 2026, only the page, the kind of error and where in the code: never what the error said, and never a name, contact detail or conversation. See "Crashes" in the README.
- `.data/` never goes in git. The repo is public.
