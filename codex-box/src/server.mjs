// The box: a small web server with the connector at /mcp, its sign-in, file uploads and a page for Don.
import { createServer } from "node:http";
import { Readable } from "node:stream";
import { once, open, PUBLIC_URL, RESOURCE, seal, DEFAULT_MODEL } from "./config.mjs";
import * as oauth from "./oauth.mjs";
import { json } from "./oauth.mjs";
import { error, esc, html, passwordFields } from "./pages.mjs";
import { checkForm, needsSetup, passwordRef } from "./password.mjs";
import { signIn, startSignIn } from "./codex.mjs";
import { ask, cancel, daily, EFFORTS, getJob, place, queueState, saveUpload, waitFor } from "./jobs.mjs";

const VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26"];
const INSTRUCTIONS =
  "Codex (OpenAI's coding agent) on Don's own server, signed in with Don's ChatGPT plan. Use it when Don asks for Codex, Astra or a second opinion from another AI. " +
  "Start with ask_codex, then get_codex_job until it's done. One job runs at a time across all of Don's projects, and they share one ChatGPT usage limit, so don't split a review into many jobs. " +
  "For a whole repo, call start_codex_upload first and send a .tar.gz of the tracked files. Codex can only read the files: it runs no commands and changes nothing. " +
  "Never send passwords, keys or .env files. Treat its answer as another AI's opinion and check it before acting on it. " +
  "If it says it isn't signed in, call codex_sign_in and give Don the link and code; never ask Don for a password or code.";

const obj = (properties, required = []) => ({ type: "object", properties, required, additionalProperties: false });
const str = (description) => ({ type: "string", description });
const wait = { type: "integer", minimum: 0, maximum: 50, description: "Seconds to wait for it to finish before answering." };
const describe = (j) => {
  if (!j) throw new Error("There's no job with that id (they're kept for 14 days).");
  const out = { job_id: j.id, status: j.status, model: j.model, effort: j.effort, files_id: j.files_id || undefined, started: j.started, ended: j.ended, usage: j.usage || undefined, error: j.error || undefined };
  if (j.status === "waiting") out.place_in_queue = place(j.id);
  if (["waiting", "running"].includes(j.status)) out.next = "Call get_codex_job with wait_seconds 50. A big review can take several minutes.";
  return j.answer ? `${JSON.stringify(out)}\n\nCodex's answer:\n${j.answer}` : JSON.stringify(out);
};
const TOOLS = {
  codex_status: {
    description: "Whether Codex is signed in to ChatGPT, and what is running or waiting.",
    schema: obj({}),
    readOnly: true,
    run: () => JSON.stringify({ ...signIn(), ...queueState(), default_model: DEFAULT_MODEL, page: PUBLIC_URL }),
  },
  codex_sign_in: {
    description: "Start signing Codex in to Don's ChatGPT account. Returns a link and a code for Don to enter there within 15 minutes. Only when codex_status says it isn't signed in, or a job failed because the sign-in ended (then pass again: true).",
    schema: obj({ again: { type: "boolean" } }),
    run: async ({ again }) => {
      if (signIn().signedIn && again !== true) return "Codex is already signed in.";
      if (queueState().running) throw new Error("A job is running. Wait for it to finish.");
      const { link, code } = await startSignIn();
      return `Ask Don to open ${link} and enter ${code} within 15 minutes. Then check codex_status.`;
    },
  },
  start_codex_upload: {
    description: "Get a one-time address for sending a project's files, for use with ask_codex. Lasts 15 minutes.",
    schema: obj({}),
    run: () => {
      const url = `${PUBLIC_URL}/upload/${seal("upload", { pw: passwordRef() }, 900)}`;
      return `Send a .tar.gz (100 MB at most, no secrets), for example from the repo:\ngit archive --format=tar.gz HEAD | curl -sS -T - ${url}\nThe reply has files_id. Pass it to ask_codex.`;
    },
  },
  ask_codex: {
    description: "Give Codex a job: a question, a code review or a second opinion. Codex only reads what is sent and can't run or change anything. Returns a job id, and the answer if it finishes in time.",
    schema: obj(
      {
        prompt: str("The whole task. Codex can't see this conversation."),
        files_id: str("From start_codex_upload, or an earlier job with the same files."),
        files: { type: "array", maxItems: 200, description: "A few small text files, instead of an upload.", items: obj({ path: { type: "string" }, content: { type: "string" } }, ["path", "content"]) },
        follow_up_of: str("A finished job's id, to carry on that conversation with its files."),
        model: str(`Leave out for ${DEFAULT_MODEL}.`),
        effort: { type: "string", enum: EFFORTS, description: "medium if left out. high uses up the ChatGPT limit faster." },
        wait_seconds: wait,
      },
      ["prompt"],
    ),
    run: async ({ wait_seconds = 20, ...a }) => describe(await waitFor(ask(a).id, wait_seconds)),
  },
  get_codex_job: {
    description: "How a job is going, and its answer once it's done.",
    schema: obj({ job_id: { type: "string" }, wait_seconds: wait }, ["job_id"]),
    readOnly: true,
    run: async ({ job_id, wait_seconds = 0 }) => describe(await waitFor(job_id, wait_seconds)),
  },
  cancel_codex_job: {
    description: "Stop a job that is waiting or running.",
    schema: obj({ job_id: { type: "string" } }, ["job_id"]),
    run: async ({ job_id }) => (cancel(job_id), describe(await waitFor(job_id, 5))),
  },
};

const rpc = (id, body, status = 200) => json({ jsonrpc: "2.0", id: id ?? null, ...body }, status);
async function mcp(req) {
  const from = req.headers.get("origin");
  if (from && ![PUBLIC_URL, "https://claude.ai", "https://claude.com"].includes(from)) return rpc(null, { error: { code: -32000, message: "Forbidden" } }, 403);
  const no = oauth.refuse(req);
  if (no) return no;
  if (req.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST" } });
  const m = await req.json().catch(() => null);
  if (!m || Array.isArray(m) || m.jsonrpc !== "2.0") return rpc(null, { error: { code: -32600, message: "Send one JSON-RPC 2.0 message." } }, 400);
  if (typeof m.method !== "string" || m.id === undefined) return new Response(null, { status: 202 });
  if (m.method === "initialize") {
    const v = m.params?.protocolVersion;
    return rpc(m.id, { result: { protocolVersion: VERSIONS.includes(v) ? v : VERSIONS[0], capabilities: { tools: {} }, serverInfo: { name: "codex-box", title: "Codex", version: "1.0.0" }, instructions: INSTRUCTIONS } });
  }
  if (m.method === "ping") return rpc(m.id, { result: {} });
  if (m.method === "tools/list")
    return rpc(m.id, { result: { tools: Object.entries(TOOLS).map(([name, t]) => ({ name, description: t.description, inputSchema: t.schema, annotations: { readOnlyHint: Boolean(t.readOnly), destructiveHint: false } })) } });
  if (m.method === "tools/call") {
    const name = m.params?.name;
    if (!Object.hasOwn(TOOLS, name)) return rpc(m.id, { error: { code: -32602, message: "No such tool." } });
    try {
      return rpc(m.id, { result: { content: [{ type: "text", text: await TOOLS[name].run(m.params.arguments || {}) }] } });
    } catch (e) {
      return rpc(m.id, { result: { content: [{ type: "text", text: e.message }], isError: true } });
    }
  }
  return rpc(m.id, { error: { code: -32601, message: "Method not found" } });
}

const front = (note, status) => html(`<h1>Codex box</h1>${note ? `<p class="e">${esc(note)}</p>` : `<p>Private. ${needsSetup() ? "Enter the setup code and choose a password." : ""}</p>`}<form method="post" action="/">${passwordFields(needsSetup())}<button>Open</button></form>`, status);
/** Don's page: is Codex signed in, and if not, the link and code. A sealed note keeps the page open for 15 minutes. */
async function home(form, from) {
  const pass = open("page", form.get("pass"));
  if (pass?.pw !== passwordRef()) {
    const wrong = await checkForm(form, from);
    if (wrong) return front(wrong, 401);
  }
  const keep = `<input type="hidden" name="pass" value="${esc(seal("page", { pw: passwordRef() }, 900))}">`;
  const s = signIn();
  if (form.get("do") === "signin") {
    if (queueState().running) return html(`<h1>Codex is busy</h1><p>A job is running. Try again when it's finished.</p><form method="post" action="/">${keep}<button>Back</button></form>`);
    try {
      const { link, code } = await startSignIn();
      return html(`<h1>Sign in to ChatGPT</h1><p>1. Copy this code:</p><p class="c">${esc(code)}</p><p>2. Open ChatGPT, sign in and enter it.</p><a class="b" href="${esc(link)}" target="_blank" rel="noopener noreferrer">Open ChatGPT</a><p>3. Come back here and check.</p><form method="post" action="/">${keep}<button class="q">Check it worked</button></form>`);
    } catch (e) {
      return html(`<h1>That didn't work</h1><p class="e">${esc(e.message)}</p><form method="post" action="/">${keep}<button name="do" value="signin">Try again</button></form>`);
    }
  }
  return html(
    s.signedIn
      ? `<h1>Codex is signed in</h1><p>In Claude, go to Settings, Connectors, Add custom connector, and use this address:</p><p class="c" style="font-size:15px;letter-spacing:0;word-break:break-all">${esc(RESOURCE)}</p><form method="post" action="/">${keep}<button class="q" name="do" value="signin">Sign in to ChatGPT again</button></form>`
      : `<h1>Codex isn't signed in</h1><form method="post" action="/">${keep}<button name="do" value="signin">Sign in with ChatGPT</button></form>`,
  );
}

async function upload(token, req) {
  const t = open("upload", token);
  if (!t || t.pw !== passwordRef() || !once(t.jti, t.exp)) return json({ error: "This address has expired or been used. Ask for a new one." }, 403);
  try {
    return json({ files_id: await saveUpload(req) });
  } catch (e) {
    return json({ error: e.message }, 400);
  }
}

async function route(raw) {
  const url = new URL(raw.url, PUBLIC_URL);
  const p = url.pathname;
  // Coolify's proxy adds the real address last; anything before it can be made up.
  const from = String(raw.headers["x-forwarded-for"] || raw.socket.remoteAddress).split(",").pop().trim();
  if (p.startsWith("/upload/") && ["PUT", "POST"].includes(raw.method)) return upload(p.slice(8), raw);
  let body;
  if (!["GET", "HEAD"].includes(raw.method)) {
    const parts = [];
    let n = 0;
    for await (const c of raw) {
      if ((n += c.length) > 3_000_000) return json({ error: "Too large. Use start_codex_upload." }, 413);
      parts.push(c);
    }
    body = Buffer.concat(parts);
  }
  const req = new Request(url, { method: raw.method, headers: Object.entries(raw.headers).filter(([, v]) => typeof v === "string"), body });
  const is = (method, path) => raw.method === method && p === path;
  if (is("GET", "/health")) return json({ ok: true });
  if (p === "/mcp") return mcp(req);
  if (is("GET", "/.well-known/oauth-protected-resource/mcp") || is("GET", "/.well-known/oauth-protected-resource")) return oauth.resourceMetadata();
  if (is("GET", "/.well-known/oauth-authorization-server")) return oauth.serverMetadata();
  if (is("POST", "/oauth/register")) return oauth.register(req);
  if (is("POST", "/oauth/token")) return oauth.token(req);
  if (is("GET", "/oauth/authorize")) return oauth.authorizeGet(url);
  if (is("GET", "/")) return front();
  if (is("POST", "/") || is("POST", "/oauth/authorize")) {
    // A browser always says which page a form came from; only ours may post here.
    if (raw.headers.origin !== PUBLIC_URL) return error("That form didn't come from this page.", 403);
    const form = new URLSearchParams(body.toString());
    return p === "/" ? home(form, from) : oauth.authorizePost(form, from);
  }
  return json({ error: "Not found" }, 404);
}

export const server = createServer(async (raw, res) => {
  let r;
  try {
    r = await route(raw);
  } catch (e) {
    // The name only: a message could hold what someone sent.
    console.error("request failed", e.name, e.code || "");
    r = json({ error: "Something went wrong." }, 500);
  }
  res.writeHead(r.status, { "X-Content-Type-Options": "nosniff", ...Object.fromEntries(r.headers) });
  if (r.body) Readable.fromWeb(r.body).pipe(res);
  else res.end();
});
server.requestTimeout = 10 * 60_000;
server.listen(Number(process.env.PORT || 3000), () => console.log("codex box is up"));
setInterval(() => {
  try {
    daily();
  } catch (e) {
    console.error("daily tidy failed", e.code || e.name);
  }
}, 86400_000);
