# Gainwright website

Marketing site for gainwright.ai: a Next.js (App Router, TypeScript) app, plus the first guide and brand assets.

- `app/page.tsx` puts the page together from the section components in `components/sections/` (one file per numbered section), with `components/Header.tsx` and `components/Footer.tsx`. Edit copy there.
- `app/globals.css` holds all the styles.
- `lib/site.js` is the page's interactive behaviour (theme, menu, calculator, forms, ledger demo, 3D model), carried over from the original single-file site. `components/SiteInteractions.tsx` starts it.
- `app/api/contact/route.ts` receives the two questions asked after someone books on `/book` and emails each submission to `hello@gainwright.ai`.
- `public/` holds the images, the workshop film, `brand/` (mark, blueprint mark, lockup, favicon, dotted wordmark).
- `proxy.ts` puts the CRM and the "Before our call" editor at admin.gainwright.ai (see below). `lib/leads/`, `lib/crm/`, `app/leads/`, `app/api/leads/` and `app/api/crm/` are the CRM.
- `READ-ME-FIRST.txt` is the review note from before launch.

## Running it locally

```
npm install
npm run dev
```

`npm test` runs the tests in `tests/` (Node's own test runner; each file gets fresh, empty data folders).

Then open http://localhost:3000. Without mail settings, form submissions are printed in the terminal instead of being sent.

## Form email

The forms send through SMTP. Set these environment variables (see `.env.example`; use `.env.local` locally, the app's environment variables in Coolify for production):

- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`: the sending account. For Google Workspace: `smtp.gmail.com`, `465`, the mailbox address, and an app password.
- `CONTACT_TO` (optional, default `hello@gainwright.ai`) and `CONTACT_FROM` (optional).

In production, if these are missing the forms show their "could not send" message and ask the visitor to email instead.

## The admin address (admin.gainwright.ai)

The parts that are for us live at `admin.gainwright.ai`: the CRM at its front page, the "Before our call" editor at `/before/admin`, and the proposals editor at `/proposals/admin`. It is the same app as the public site. `proxy.ts` lets that address reach only those two and sends anything else to `gainwright.ai`; in production, on the public address, `/leads` and `/before/admin` redirect to the admin one and their APIs answer 404. The pages prospects are sent (`/for/<id>`) stay on `gainwright.ai`.

- The two editors share one key and one cookie (`PREPITCH_KEY`). The CRM has a password of its own (below). The hostname is only an address: every request for leads or pages is refused without the cookie.
- **To put it live, in this order:** add a DNS record for `admin.gainwright.ai` pointing where `gainwright.ai` points, add `https://admin.gainwright.ai` to this app's domains in Coolify, check it answers, and only then deploy this code. Deployed first, the editor's old address would redirect to a hostname that does not exist yet.
- In development both answer on localhost: http://localhost:3000/leads and http://localhost:3000/before/admin. `ADMIN_HOST` and `SITE_URL` change the two hostnames.

### The CRM

Everyone we are talking to, or mean to, what has been said with each, and who needs chasing. It is the front page of the admin address: Today, Boards (sales, client work, partners and introductions), People and Calendar. It never sends anything.

- `lib/leads/store.ts`: one person, still called a lead in the code, and their stage on each board. An empty stage means they are not on that board. `lib/crm/conversations.ts`: what has been said, who is waiting for a reply, and the new names Claude suggests. One suggested with a LinkedIn post shows under "Asking for help" on Today, with a comment and a message to copy. One with only a LinkedIn profile shows under "People to message". The Scout page lists the heads of small firms Scout found, with search and filters; someone passed on stays off the list. Keep makes them a lead with the post and the words in their notes. `lib/crm/access.ts`: the sign-in. `app/api/leads/`, `app/api/crm/`: what the page calls. `lib/leads/page.ts`, `public/leads/`: the page, its script and styles.
- **Its own password.** The CRM holds what people wrote to us, so the editor key does not open it. The first visit asks for the editor key, then for a new password, kept only as a hash in the database. Changing it (People, at the bottom) signs every other browser out. **Forgotten it?** In Coolify, open the `gainwright-db` database's terminal and run `psql -U $POSTGRES_USER $POSTGRES_DB -c "delete from crm_settings where key = 'password'"`. The first visit then starts again; nothing else is lost.
- **Conversations are summaries**, with a link to the original. Claude logs them through the connector. Each has the original's id as its `source`, so logging the same email twice changes one entry.
- **Calendar.** `lib/crm/google.ts` holds the link to Google (a web client that is internal to our Workspace, uploaded and connected on the Calendar page; steps are there), `lib/crm/calendar.ts` the week and its rules. The link to Google is a secret, kept in the database's `crm_settings` and left out of the CRM's own backup file. Copies the calendar sync makes of other calendars are sent to the page only as "Busy" unless they are with someone in the CRM. Nobody is ever invited or told: an event with guests, booked through Calendly or copied from elsewhere is changed where it was booked. Once connected, the CRM puts booked calls on people's pages itself (every five minutes at most, when it is open).
- **Storage.** A Postgres database, set up the way Don's app template does it: tables in `lib/db/schema.ts`, numbered migrations in `drizzle/`, both through Drizzle. To change a table, edit the schema, run `npm run db:generate -- --name <what-changed>`, read the SQL it writes and commit both; the server applies it when it starts. Never edit a migration that has been live. In production `DATABASE_URL` points at the Coolify database `gainwright-db`, backed up daily; without it the CRM says it cannot be read, and the public site runs on. Local dev and tests need no Postgres: they use one that runs inside Node (`.data/pg`, or `PGLITE_DIR`). To run a test file against a real, empty one: `TEST_DATABASE_URL=postgres://… node --import tsx --test tests/crm.test.ts`. What people wrote to us must never be in git: this repository is public.
- **The old files.** Until January 2027 all of this was in `/data/leads/leads.json` and `/data/crm/`. `lib/crm/old-files.ts` read them in once, and left them where they are. Going back to code from before then would show them as they were that day.
- **Backups.** "Download a copy" on People saves everyone and everything said as one JSON file, and "Import a file" reads one back in. Importing skips anyone whose name is already there.

### Claude connector (MCP)

Claude can read and change the CRM as a custom connector, at `https://admin.gainwright.ai/mcp`. It has seven CRM tools (`list_leads`, `get_lead`, `add_lead`, `update_lead`, `log_conversations`, `remove_conversation`, `suggest_people`) and six proposal tools (`list_proposals`, `get_proposal`, `create_proposal`, `update_proposal`, `delete_proposal`, `start_proposal_upload`; see "Proposals" below). No tool emails anyone, and a lead cannot be deleted: removing a person stays in the CRM, and sending a proposal stays in the editor. `delete_proposal` removes only a proposal that has not been sent.

- **Same code as the board.** The tools (`lib/mcp/tools.ts`) save through `lib/leads/store.ts`, the same functions and the same queue the board's API uses, so a lead added from Claude is saved exactly as one added on the board. They check every value first (`checkEdits` in the store) and say which field is wrong instead of quietly dropping it. `update_lead`'s `note` adds a dated line to the end of the notes in the same save.
- **Sign-in.** OAuth 2.1, built to the MCP authorization spec (2025-11-25) and Claude's connector docs: protected-resource and authorization-server metadata under `/.well-known/`, dynamic client registration at `/oauth/register`, PKCE (S256) only, tokens bound to the `/mcp` address. Codes are only ever sent to Claude's callback (`https://claude.ai/api/mcp/auth_callback`; add others with `MCP_REDIRECT_URIS`). The approval page at `/oauth/authorize` asks for the CRM's password (or `PREPITCH_KEY` if none has been chosen yet), with the same limit on wrong tries as the CRM. A connection approved before the password was chosen keeps working. A token only works on `/mcp`; it does not open the board, the editor or anything else.
- **Tokens.** Access tokens are signed (with `MCP_TOKEN_SECRET`), last an hour and are not stored. Refresh tokens last 30 days, work once each, and only their hashes are kept, in `/data/mcp/grants.json` on the same volume (`.data/mcp` locally; `MCP_DIR` to change). Using a refresh token twice cancels that sign-in.
- **To sign Claude out everywhere**, change `MCP_TOKEN_SECRET` (or `PREPITCH_KEY`) and redeploy. Claude then asks to be approved again. Removing the connector in Claude also stops it.
- **Switched off** unless both `PREPITCH_KEY` and `MCP_TOKEN_SECRET` (32 characters or more) are set.
- Code: `lib/mcp/` (`server.ts` the endpoint, `oauth.ts` the sign-in, `consent.ts` the approval page, `tokens.ts`, `grants.ts`, `config.ts`), `app/mcp/`, `app/oauth/`, `app/.well-known/`. `proxy.ts` serves them on the admin address only.

To add it in Claude (web; it then works in the Claude apps too): Settings → Connectors → Add custom connector. Name it "Gainwright leads", URL `https://admin.gainwright.ai/mcp`, leave the OAuth client fields empty, and press Add, then Connect. Claude opens the approval page: enter the CRM password and press Allow.

To try it locally: `npm run dev`, then `npx @modelcontextprotocol/inspector` and connect to `http://localhost:3000/mcp` (Streamable HTTP). Outside production a callback on localhost is allowed, so the Inspector's sign-in works.

## "Before our call" pages (one per prospect)

Lee's nine-slide pre-call deck, built as a template. Each prospect gets their own copy at `gainwright.ai/for/<id>`.

How it is used:

1. Someone books a time on `/book` (straight to Calendly), then answers the two questions that appear underneath. `app/api/contact/route.ts` drafts a page from the answers and adds a link to its editor in the notification email.
2. Don opens the editor at `admin.gainwright.ai/before/admin` (`/before/admin` in development), types in the call day and time (from the Calendly email), ticks whether Lee joins, and uploads a video recorded for that prospect.
3. Don presses Send, about a day after the booking. The link is emailed from `don@gainwright.ai` over the same SMTP settings as the forms. Nothing is ever sent automatically.

Where things are:

- `lib/prepitch/store.ts`: the record for one page and how it is saved. `derive.ts`: turns the seven answers into the page's fields. `deck.ts`: the slides themselves and the default email; change wording here. `auth.ts`: editor sign-in. `video.ts`: video conversion.
- `app/for/[id]/`: the page and its video, served as plain HTML outside the site layout. `app/before/[id]/` only redirects old links to `/for/`.
- `app/before/admin/`, `app/proposals/admin/` and `app/api/before/`: the two sections of the editor (one page, `lib/prepitch/editor.ts`, and one script) and what they call.
- `public/before/`: the deck's styles, script, fonts and images, and the editor's script and styles.

**Calendly.** Set `CALENDLY_TOKEN` in Coolify (a personal access token from Calendly, Integrations, API and webhooks; the free plan has it). With it, the server reads the name, email, call time and reschedule link of each booking, so the questions after booking ask only about the business, and the "Before our call" page starts with the call time filled in. Without it, those questions also ask for name and email.

Things that are easy to break:

- **Privacy.** A page's address is its only lock. "Before our call" pages keep random letters on the end of their id. A proposal's id is the business, the day of the call and four random letters (`reed-co-2026-12-14-k7pm`): readable, but not findable from the business and the day alone. Keep the letters, never list pages publicly, and keep the `noindex` headers.
- **A booking always makes a new page.** It must never update an existing one, or anyone could change a page by submitting the public form with someone else's email.
- **Storage.** Pages and videos are files under `/data/prepitch/<id>/` on the Coolify volume `gainwright-data`. They are not in git and not in a database. Local dev uses `.data/prepitch`; set `PREPITCH_DIR` to use another folder (a local production build otherwise looks in `/data`).
- **Video.** Uploads arrive in 4 MB parts because Cloudflare refuses requests over 100 MB. The Dockerfile installs ffmpeg, which converts each video to 720p mp4.
- **The editor key** is the `PREPITCH_KEY` environment variable in Coolify (12 characters or more). It is not in this repo. Without it the editor is switched off.
- **Wording.** Where the deck and the site disagree, the site wins.

Not built yet:

- A client area. `/for/<id>` was chosen so later documents for the same client, such as Gain Audit findings, can sit beside this page.
- Slide 7 is waiting for a testimonial from Josh to replace its fourth row.

## Crashes

When something breaks, PostHog is told (project "Gainwright", Error tracking, as `$exception` events): which page, what went wrong and where in the code.

- **In the browser** (`lib/crash/browser.ts`, started by `instrumentation-client.ts`): anything nothing else caught, on gainwright.ai and the live 3D demos. A 3D demo also reports when it cannot open and when the graphics card gives up, with `reportCrash(error, "what the visitor lost")`. Use that in any new `catch` that shows a visitor an error.
- **On the server** (`lib/crash/server.ts`, called by `instrumentation.ts`): a public page or request that failed. The page is sent by its route (`/for/[id]`), never the private link.
- **On admin.gainwright.ai** (`lib/crash/private.ts`): the CRM, the editors and Claude's connector. What they hold is about real people, so a report has the route (`/api/crm/people/[id]`), the kind of error (`TypeError`), a system error's code (`ENOENT`) and where in our code it was. What the error said is left out. A `catch` that answers the person itself has to call `tellPrivately(e, req)`, as `guarded` does. In the browser, `public/leads/crash.js` tells `/api/crm/crash`, which checks every part and passes it on, so no PostHog code runs on those pages. A failed calendar sync or email is only in the server's log.
- **Never sent:** localhost; a visitor who pressed "Don't count my visits" or has Do Not Track on. `safeWords` in `lib/crash/words.ts` takes quoted text, emails, long numbers and query strings out of every message.
- The pages under `/for/`, `/proposal/` and `/show/` are plain HTML without this app's scripts, so only their server crashes are reported.
- Phones that close the whole tab for lack of memory leave no trace.
- Browser source maps are published, so PostHog can show our own code. The repo is public.

## Hosting

Served by Coolify on the Hetzner box, same as donlabs.ai. Pushes to `main`
trigger a redeploy through a GitHub webhook into Coolify (project "Gainwright",
app "gainwright-website", Dockerfile build pack, port 3000). DNS and TLS termination are on
Cloudflare, proxied, with SSL set to Full (strict); the box holds its own
Let's Encrypt certificates.

## Proposals (one per prospect, after the call)

The page sent after a call, setting down what was agreed on it: what they told us, what we agreed, what it costs, what could come after, and what happens next. It is the same deck as the "Before our call" page, with its own slides, at `gainwright.ai/proposal/<id>`.

How it is used:

1. After the call, Don gives Claude the transcript and asks for a proposal. Claude writes the words from what was said and saves them with the connector's `create_proposal` tool. It uses only what was said or agreed; it never invents a price, a date or a promise.
2. Don opens the editor link Claude gives back (`admin.gainwright.ai/proposals/admin?id=<id>`), checks every figure, and uploads a video saying what was agreed in his own words.
3. Don presses Send. Nothing is ever sent automatically, and no tool can send.

Where things are:

- A proposal is the same record as a "Before our call" page (`lib/prepitch/store.ts`) with `kind: "proposal"` and its words in `proposal`. That is why the video, the editor list and the send all work for it without code of their own. `checkProposal` in the store checks the words whoever sends them (Claude or the editor) and names the field that is wrong.
- `lib/prepitch/proposal.ts`: the slides and the covering email; change wording here. `page.ts` picks the right slides, address and email for a record.
- `app/proposal/[id]/`: the page. `/for/<id>` shows it too, which is what the editor's preview uses. The video is at `/for/<id>/video` for both.
- **The last slide.** They have already said yes on the call, so it does not ask again. With `bookUrl` set (a Calendly link for this piece of work) the main button is "Pick your date"; without it, "Message Don on WhatsApp" and "Email Don".
- **Ways to take it.** When `ways` holds two or three options (one full day, or two half days), they get a slide of their own after the offer, each with its booking link, and the last slide shows one button per option.
- **Uploads from Claude.** `start_proposal_upload` returns an address that takes one file (the cover film or Don's video) for one proposal for half an hour, so Claude can put it on without the editor key. The ticket in the address is signed (`lib/prepitch/ticket.ts`) and can only add or replace that file.
- **The cover.** Every proposal opens on the shared still `public/before/img/proposal-cover.jpg`, with "Gainwright × <their business>" beside the heading. A proposal can instead have its own cover film (a short silent MP4 with both logos on the drawing), uploaded in the editor under "Cover film". It is kept as sent and looped behind the first slide; its first frame is saved as the poster. `app/api/before/records/[id]/cover/` takes it, `/for/<id>/cover` and `/for/<id>/poster` serve it. The film holds a client's logo, so it lives on the data volume, not here.
- The words are on the server's data volume with the other pages, never in git: this repository is public.

## Showcase pages (one per client)

A stepped page that shows one client what AI could do on their own website:
`gainwright.ai/show/<id>`. One screen at a time, with Next and Back. Like the other private pages it
is never listed or indexed, and the address is the only key to it.

Everything about the client is in one content file, `<id>.json`, kept in `/data/showcase` on the
server (`.data/showcase` locally, or `SHOWCASE_DIR`). **Content files are never committed**: this
repository is public. `lib/showcase/store.ts` has the shape and the checks; `tests/showcase-sample.ts`
is a made-up example.

Screens: `intro`, `cards` (a plan set out by area), `findings` (what is there now, and what would be better), `scheme3d` (a 3D estate
whose homes sell as you step through stages), `table3d` (a 3D table whose seats fill the same way), `boardroom` (the visitor writes a recommendation and
an AI chair pushes back), `healthcheck` (multiple-choice questions, then a written readout), `chat`
(answers from the client's own material, then hands over to WhatsApp with the questions already
written) and `outro`. A screen can carry its own `theme` colours so a demo looks like the site it is for.
Give a demo `what` and `where` to say what it is and where on the client's site it would go, and
`frame` (the site's address) to draw it inside a window carrying that address.

Claude can put one up or change it through the connector (`save_showcase`, with `list_showcases` and
`get_showcase`). By hand, send the file to the admin address while signed in to the editor:

```sh
curl -X PUT https://admin.gainwright.ai/api/show/<id> \
  -H "Cookie: gw_before=<your sign-in cookie>" -H "Content-Type: application/json" \
  --data @.data/showcase/<id>.json
```

It is saved whole or not at all, and the answer names any field that is wrong. `GET` returns it.

The AI demos call `/api/show/<id>/ai`, which asks a model through OpenRouter (`OPENROUTER_API_KEY`,
and `OPENROUTER_MODEL` to change the model). The instructions are built on the server from the
content file; the browser only sends what the visitor typed or chose, and nothing typed is stored.
Each demo has a scripted reply in the content file, used when there is no key, the model fails or
takes over 20 seconds, or a limit is reached (30 calls an hour per visitor, 400 a day per showcase).

### Visits

A showcase page reports how it is used to `POST /api/show/<id>/visit`: opened, each screen reached, each demo tried, and buttons pressed on the last screen. They are kept in `SHOWCASE_DIR/visits/<id>.json`. A visitor is a salted hash of address and browser; neither is stored, nothing typed is stored, and nothing is put on the visitor's device. The first open by a new visitor sends a note to `CONTACT_TO` using the SMTP settings. Read or wipe the record with the `get_showcase_visits` tool. Open a page once with `?me=1` to stop your own device being counted (`?me=0` undoes it).
