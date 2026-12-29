# Codex box

Codex (OpenAI's coding agent) on our own server, signed in once with Don's ChatGPT plan, so that Claude can give it jobs from any of Don's projects. No OpenAI API key. It has nothing to do with the website: it lives in this repo as its own small app with its own Dockerfile.

- **The connector** is `<address>/mcp` (Streamable HTTP, OAuth 2.1). Tools: `codex_status`, `codex_sign_in`, `start_codex_upload`, `ask_codex`, `get_codex_job`, `cancel_codex_job`.
- **The page** at `<address>/` shows Don whether Codex is signed in, and signs it in.
- **One job at a time**, whoever asks. Codex renews the ChatGPT login file itself, and two jobs renewing it at once would break it. A daily check runs a tiny job if nobody has used it for over eight days, so the login gets renewed. OpenAI can still end it: then sign in again on the page.

## Setting it up in Coolify

A Dockerfile app from this repo with base directory `/codex-box`, port 3000, health check path `/health` on host `127.0.0.1`, **a persistent volume at `/data`**, and automatic deploys off (every website change would otherwise restart it in the middle of a job).

| Variable | What it is |
|---|---|
| `PUBLIC_URL` | Its https address, no slash at the end |
| `TOKEN_SECRET` | 32 or more random characters. Changing it signs every connector out |
| `SETUP_CODE` | 12 or more characters, for the first visit only. It chooses the password, then stops working. Forgotten password: put a new code here and restart |
| `CODEX_MODEL` | Optional. `gpt-6.3-astra` if left out |

Then open the page, enter the setup code, choose a password, and sign in to ChatGPT. In Claude: Settings, Connectors, Add custom connector, the `/mcp` address, leave the OAuth fields empty, Connect, and enter the password.

## What keeps it safe

The server also runs live client systems, and the login file (`/data/codex/auth.json`) works like a password.

- Codex gets **no shell and can't change files**. It reads the files sent with a job through `src/files-mcp.mjs`, which refuses anything outside them, links included. So text hidden in a file can't make it run something or read the login.
- Don't add `--privileged` or loosen seccomp for this app. Codex's own command sandbox can't start without that, so if an update ever brought a shell back, its commands would fail.
- Jobs start in an empty folder, not in the uploaded project, because a project's own `.codex` settings could start programs.
- Uploads go to a one-time address that lasts 15 minutes. Jobs, answers and files are deleted 14 days after they were last used.
- Only Claude's own return addresses can sign in, and wrong passwords are limited to eight in 15 minutes.

**Before raising the Codex version** in `package.json`, run the tests. They run the real Codex against a stand-in for OpenAI and check which tools it is given.

## Tests

`npm ci && npm test` (needs `rg` and `tar`).
