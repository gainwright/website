# Gainwright website

Marketing site for gainwright.ai: a Next.js (App Router, TypeScript) app, plus the first guide and brand assets.

- `app/page.tsx` puts the page together from the section components in `components/sections/` (one file per numbered section), with `components/Header.tsx` and `components/Footer.tsx`. Edit copy there.
- `app/globals.css` holds all the styles.
- `lib/site.js` is the page's interactive behaviour (theme, menu, calculator, forms, ledger demo, 3D model), carried over from the original single-file site. `components/SiteInteractions.tsx` starts it.
- `app/api/contact/route.ts` receives the call booking questions and emails each submission to `hello@gainwright.ai`.
- `public/` holds the images, the workshop film, `brand/` (mark, blueprint mark, lockup, favicon, dotted wordmark).
- `proxy.ts` puts the lead board and the "Before our call" editor at admin.gainwright.ai (see below). `lib/leads/`, `app/leads/` and `app/api/leads/` are the lead board.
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

The parts that are for us live at `admin.gainwright.ai`: the lead board at its front page, and the "Before our call" editor at `/before/admin`. It is the same app as the public site. `proxy.ts` lets that address reach only those two and sends anything else to `gainwright.ai`; in production, on the public address, `/leads` and `/before/admin` redirect to the admin one and their APIs answer 404. The pages prospects are sent (`/for/<id>`) stay on `gainwright.ai`.

- Sign-in is one key and one cookie for both (`PREPITCH_KEY`). The hostname is only an address: every request for leads or pages is refused without the cookie.
- **To put it live, in this order:** add a DNS record for `admin.gainwright.ai` pointing where `gainwright.ai` points, add `https://admin.gainwright.ai` to this app's domains in Coolify, check it answers, and only then deploy this code. Deployed first, the editor's old address would redirect to a hostname that does not exist yet.
- In development both answer on localhost: http://localhost:3000/leads and http://localhost:3000/before/admin. `ADMIN_HOST` and `SITE_URL` change the two hostnames.

### The lead board

Everyone we are talking to, or mean to, as a board with one column per status.

- `lib/leads/store.ts`: the record for one lead and how the board is saved. `lib/leads/page.ts`: the page. `app/api/leads/`: what the board calls. `public/leads/`: its script and styles.
- **Storage.** One file, `/data/leads/leads.json`, on the same Coolify volume as the pages. It is not in git and must never be: this repository is public. Local dev uses `.data/leads`; set `LEADS_DIR` to use another folder.
- **Backups.** "Download a copy" saves the whole board as a JSON file, and "Import a file" reads one back in. Importing skips anyone whose name is already on the board, so the same file can be imported twice safely.

### Claude connector (MCP)

Claude can read and change the lead board as a custom connector, at `https://admin.gainwright.ai/mcp`. It has four tools: `list_leads`, `get_lead`, `add_lead` and `update_lead`. There is no delete: removing a lead stays on the board.

- **Same code as the board.** The tools (`lib/mcp/tools.ts`) save through `lib/leads/store.ts`, the same functions and the same queue the board's API uses, so a lead added from Claude is saved exactly as one added on the board. They check every value first (`checkEdits` in the store) and say which field is wrong instead of quietly dropping it. `update_lead`'s `note` adds a dated line to the end of the notes in the same save.
- **Sign-in.** OAuth 2.1, built to the MCP authorization spec (2025-11-25) and Claude's connector docs: protected-resource and authorization-server metadata under `/.well-known/`, dynamic client registration at `/oauth/register`, PKCE (S256) only, tokens bound to the `/mcp` address. Codes are only ever sent to Claude's callback (`https://claude.ai/api/mcp/auth_callback`; add others with `MCP_REDIRECT_URIS`). The approval page at `/oauth/authorize` asks for the admin key (`PREPITCH_KEY`), with the same limit on wrong tries as the board, or just asks you to Allow if this browser is already signed in to the board. A token only works on `/mcp`; it does not open the board, the editor or anything else.
- **Tokens.** Access tokens are signed (with `MCP_TOKEN_SECRET`), last an hour and are not stored. Refresh tokens last 30 days, work once each, and only their hashes are kept, in `/data/mcp/grants.json` on the same volume (`.data/mcp` locally; `MCP_DIR` to change). Using a refresh token twice cancels that sign-in.
- **To sign Claude out everywhere**, change `MCP_TOKEN_SECRET` (or `PREPITCH_KEY`) and redeploy. Claude then asks to be approved again. Removing the connector in Claude also stops it.
- **Switched off** unless both `PREPITCH_KEY` and `MCP_TOKEN_SECRET` (32 characters or more) are set.
- Code: `lib/mcp/` (`server.ts` the endpoint, `oauth.ts` the sign-in, `consent.ts` the approval page, `tokens.ts`, `grants.ts`, `config.ts`), `app/mcp/`, `app/oauth/`, `app/.well-known/`. `proxy.ts` serves them on the admin address only.

To add it in Claude (web; it then works in the Claude apps too): Settings → Connectors → Add custom connector. Name it "Gainwright leads", URL `https://admin.gainwright.ai/mcp`, leave the OAuth client fields empty, and press Add, then Connect. Claude opens the approval page: enter the admin key and press Allow.

To try it locally: `npm run dev`, then `npx @modelcontextprotocol/inspector` and connect to `http://localhost:3000/mcp` (Streamable HTTP). Outside production a callback on localhost is allowed, so the Inspector's sign-in works.

## "Before our call" pages (one per prospect)

Lee's nine-slide pre-call deck, built as a template. Each prospect gets their own copy at `gainwright.ai/for/<id>`.

How it is used:

1. Someone submits the seven questions on `/book`. `app/api/contact/route.ts` drafts a page from the answers and adds a link to its editor in the notification email.
2. Don opens the editor at `admin.gainwright.ai/before/admin` (`/before/admin` in development), types in the call day and time (from the Calendly email), ticks whether Lee joins, and uploads a video recorded for that prospect.
3. Don presses Send, about a day after the booking. The link is emailed from `don@gainwright.ai` over the same SMTP settings as the forms. Nothing is ever sent automatically.

Where things are:

- `lib/prepitch/store.ts`: the record for one page and how it is saved. `derive.ts`: turns the seven answers into the page's fields. `deck.ts`: the slides themselves and the default email; change wording here. `auth.ts`: editor sign-in. `video.ts`: video conversion.
- `app/for/[id]/`: the page and its video, served as plain HTML outside the site layout. `app/before/[id]/` only redirects old links to `/for/`.
- `app/before/admin/` and `app/api/before/`: the editor and what it calls.
- `public/before/`: the deck's styles, script, fonts and images, and the editor's script and styles.

Things that are easy to break:

- **Privacy.** A page's address is its only lock. Keep the random letters on the end of each id, never list pages publicly, and keep the `noindex` headers.
- **A booking always makes a new page.** It must never update an existing one, or anyone could change a page by submitting the public form with someone else's email.
- **Storage.** Pages and videos are files under `/data/prepitch/<id>/` on the Coolify volume `gainwright-data`. They are not in git and not in a database. Local dev uses `.data/prepitch`; set `PREPITCH_DIR` to use another folder (a local production build otherwise looks in `/data`).
- **Video.** Uploads arrive in 4 MB parts because Cloudflare refuses requests over 100 MB. The Dockerfile installs ffmpeg, which converts each video to 720p mp4.
- **The editor key** is the `PREPITCH_KEY` environment variable in Coolify (12 characters or more). It is not in this repo. Without it the editor is switched off.
- **Wording.** Where the deck and the site disagree, the site wins.

Not built yet:

- Filling in the call time from Calendly (needs a Calendly API token and a webhook).
- A client area. `/for/<id>` was chosen so later documents for the same client, such as Gain Audit findings, can sit beside this page.
- Slide 7 is waiting for a testimonial from Josh to replace its fourth row.

## Hosting

Served by Coolify on the Hetzner box, same as donlabs.ai. Pushes to `main`
trigger a redeploy through a GitHub webhook into Coolify (project "Gainwright",
app "gainwright-website", Dockerfile build pack, port 3000). DNS and TLS termination are on
Cloudflare, proxied, with SSL set to Full (strict); the box holds its own
Let's Encrypt certificates.
