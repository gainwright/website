# Gainwright website

Marketing site for gainwright.ai: a Next.js (App Router, TypeScript) app, plus the first guide and brand assets.

- `app/page.tsx` puts the page together from the section components in `components/sections/` (one file per numbered section), with `components/Header.tsx` and `components/Footer.tsx`. Edit copy there.
- `app/globals.css` holds all the styles.
- `lib/site.js` is the page's interactive behaviour (theme, menu, calculator, scorecard, forms, ledger demo, 3D model), carried over from the original single-file site. `components/SiteInteractions.tsx` starts it.
- `app/api/contact/route.ts` receives the two forms (the call booking questions and the scorecard) and emails each submission to `hello@gainwright.ai`.
- `public/` holds the images, the workshop film, `brand/` (mark, blueprint mark, lockup, favicon, dotted wordmark).
- `READ-ME-FIRST.txt` is the review note from before launch.

## Running it locally

```
npm install
npm run dev
```

Then open http://localhost:3000. Without mail settings, form submissions are printed in the terminal instead of being sent.

## Form email

The forms send through SMTP. Set these environment variables (see `.env.example`; use `.env.local` locally, the app's environment variables in Coolify for production):

- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`: the sending account. For Google Workspace: `smtp.gmail.com`, `465`, the mailbox address, and an app password.
- `CONTACT_TO` (optional, default `hello@gainwright.ai`) and `CONTACT_FROM` (optional).

In production, if these are missing the forms show their "could not send" message and ask the visitor to email instead.

## "Before our call" pages (one per prospect)

Lee's nine-slide pre-call deck, built as a template. Each prospect gets their own copy at `gainwright.ai/for/<id>`.

How it is used:

1. Someone submits the seven questions on `/book`. `app/api/contact/route.ts` drafts a page from the answers and adds a link to its editor in the notification email.
2. Don opens the editor at `/before/admin`, types in the call day and time (from the Calendly email), ticks whether Lee joins, and uploads a video recorded for that prospect.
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
