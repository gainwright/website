// Runs the real server and the real Codex against a stand-in for OpenAI.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { call, js, mockOpenAI, say } from "./mock-openai.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const SETUP = "setup-code-for-tests";
const PASSWORD = "a long test password";
const CB = "https://claude.ai/api/mcp/auth_callback";
const kids = [];
const mocks = [];
after(() => (kids.forEach((k) => k.kill()), mocks.forEach((m) => m.close())));

async function box({ script = [say("hello from codex")], signedIn = true } = {}) {
  const ai = await mockOpenAI(script);
  mocks.push(ai);
  const data = mkdtempSync(path.join(tmpdir(), "box-"));
  mkdirSync(path.join(data, "codex"));
  if (signedIn) {
    const jwt = ["{}", JSON.stringify({ exp: 4e9, "https://api.openai.com/auth": { chatgpt_account_id: "acc", chatgpt_plan_type: "pro" } }), "x"].map((s) => Buffer.from(s).toString("base64url")).join(".");
    writeFileSync(path.join(data, "codex/auth.json"), JSON.stringify({ auth_mode: "chatgpt", tokens: { id_token: jwt, access_token: jwt, refresh_token: "TOPSECRET", account_id: "acc" }, last_refresh: new Date().toISOString() }));
  }
  const port = 20000 + Math.floor(Math.random() * 20000);
  const base = `http://localhost:${port}`;
  const env = {
    PATH: process.env.PATH, PORT: port, PUBLIC_URL: base, DATA_DIR: data, TOKEN_SECRET: "t".repeat(40), SETUP_CODE: SETUP,
    CODEX_BIN: path.join(here, "../node_modules/.bin/codex"),
    CODEX_EXTRA_CONFIG: `model_provider = "mock"\nmodel_providers.mock = { name = "mock", base_url = "http://127.0.0.1:${ai.port}/v1", wire_api = "responses" }`,
  };
  const start = async () => {
    const k = spawn(process.execPath, [path.join(here, "../src/server.mjs")], { env, stdio: ["ignore", "ignore", "inherit"] });
    kids.push(k);
    for (let i = 0; i < 100; i++) {
      if (await fetch(`${base}/health`).then((r) => r.ok, () => false)) return k;
      await new Promise((ok) => setTimeout(ok, 50));
    }
    throw new Error("did not start");
  };
  const b = { ai, data, base, start, proc: await start() };
  b.post = (p, body, headers = {}) => fetch(base + p, { method: "POST", redirect: "manual", headers: { origin: base, ...headers }, body: new URLSearchParams(body) });
  b.register = async () => (await (await fetch(`${base}/oauth/register`, { method: "POST", body: JSON.stringify({ redirect_uris: [CB] }) })).json()).client_id;
  b.consent = async (id, challenge) => {
    const q = new URLSearchParams({ client_id: id, redirect_uri: CB, response_type: "code", code_challenge: challenge, code_challenge_method: "S256", state: "s", resource: `${base}/mcp` });
    const page = await (await fetch(`${base}/oauth/authorize?${q}`)).text();
    return /name="request" value="([^"]+)"/.exec(page)[1];
  };
  b.connect = async (form = { setup: SETUP, password: PASSWORD }) => {
    const id = await b.register();
    const verifier = randomBytes(40).toString("base64url");
    const request = await b.consent(id, createHash("sha256").update(verifier).digest("base64url"));
    const r = await b.post("/oauth/authorize", { request, decision: "allow", ...form });
    if (r.status !== 303) return { status: r.status };
    const code = new URL(r.headers.get("location")).searchParams.get("code");
    const swap = { grant_type: "authorization_code", client_id: id, code, redirect_uri: CB, code_verifier: verifier };
    const t = await (await b.post("/oauth/token", swap)).json();
    return { id, swap, ...t };
  };
  b.rpc = async (token, method, params) => {
    const r = await fetch(`${base}/mcp`, { method: "POST", headers: { authorization: `Bearer ${token}` }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
    return { status: r.status, headers: r.headers, body: await r.json() };
  };
  b.tool = async (token, name, args = {}) => {
    const { body } = await b.rpc(token, "tools/call", { name, arguments: args });
    return { text: body.result.content[0].text, bad: Boolean(body.result.isError) };
  };
  b.finish = async (token, args) => {
    let r = await b.tool(token, "ask_codex", { wait_seconds: 40, ...args });
    assert.ok(!r.bad, r.text);
    return r.text;
  };
  return b;
}

test("strangers are refused, and told where to sign in", async () => {
  const b = await box();
  for (const t of ["", "x", "y".repeat(80)]) {
    const r = await b.rpc(t, "tools/list");
    assert.equal(r.status, 401);
    assert.match(r.headers.get("www-authenticate"), /resource_metadata=/);
  }
  assert.equal((await fetch(`${b.base}/oauth/register`, { method: "POST", body: JSON.stringify({ redirect_uris: ["https://evil.example/cb"] }) })).status, 400);
  assert.equal((await fetch(`${b.base}/upload/abc`, { method: "PUT", body: "x" })).status, 403);
  assert.equal((await b.post("/", { setup: SETUP, password: PASSWORD }, { origin: "https://evil.example" })).status, 403);
  assert.equal((await b.connect({ setup: "wrong", password: PASSWORD })).status, 401);
});

test("the setup code works once, then only the password does, and guessing is limited", async () => {
  const b = await box();
  const one = await b.connect();
  assert.ok(one.access_token);
  assert.equal((await b.connect({ setup: SETUP, password: "another password entirely" })).status, 401);
  assert.ok((await b.connect({ password: PASSWORD })).access_token);
  for (let i = 0; i < 8; i++) await b.post("/", { password: "nope" });
  assert.match(await (await b.post("/", { password: PASSWORD })).text(), /Too many tries/);
});

test("codes work once, refresh tokens rotate, and one kind of token can't pass as another", async () => {
  const b = await box();
  const c = await b.connect();
  assert.equal((await b.post("/oauth/token", c.swap)).status, 400);
  assert.equal((await b.rpc(c.refresh_token, "tools/list")).status, 401);
  assert.equal((await b.rpc(c.id, "tools/list")).status, 401);
  const r = await (await b.post("/oauth/token", { grant_type: "refresh_token", client_id: c.id, refresh_token: c.refresh_token })).json();
  assert.equal((await b.rpc(r.access_token, "tools/list")).status, 200);
  assert.notEqual(r.refresh_token, c.refresh_token);
  assert.equal((await b.post("/oauth/token", { grant_type: "refresh_token", client_id: await b.register(), refresh_token: r.refresh_token })).status, 400);
});

const outputs = (b) => b.ai.seen.at(-1).input.filter((i) => /tool_call_output|function_call_output/.test(i.type)).map((i) => JSON.stringify(i.output));

test("a job answers, and Codex is given no way to run commands or change files", async () => {
  const b = await box({
    script: [
      js("text(ALL_TOOLS.map((t) => t.name).join(' '))"),
      js("text(await tools.apply_patch('*** Begin Patch\\n*** Add File: made.txt\\n+x\\n*** End Patch'))"),
      js("text(await tools.exec_command({ cmd: 'cat /etc/passwd' }))"),
      call("exec_command", { cmd: "cat /etc/passwd" }),
      call("shell", { command: ["cat", "/etc/passwd"] }),
      say("hello from codex"),
    ],
  });
  const { access_token: t } = await b.connect();
  const out = await b.finish(t, { prompt: "say hello", files: [{ path: "a.txt", content: "hi" }] });
  assert.match(out, /"status":"done"/);
  assert.match(out, /hello from codex/);
  const got = outputs(b);
  assert.equal(got.length, 5);
  assert.match(got[0], /mcp__files__read_file/);
  assert.doesNotMatch(got[0], /exec_command|shell|write_stdin|view_image|browser|computer/);
  assert.doesNotMatch(got.join(), /root:x/);
  assert.ok(!existsSync(path.join(b.data, "empty/made.txt")));
  // The top level, where the model could be handed a tool directly.
  const direct = JSON.stringify(b.ai.seen[0].input.find((i) => i.type === "additional_tools")?.tools ?? b.ai.seen[0].tools);
  assert.doesNotMatch(direct, /"name":"(exec_command|shell|write_stdin|spawn_agent|view_image)"/);
});

test("Codex reads uploaded files, and nothing outside them", async () => {
  const src = mkdtempSync(path.join(tmpdir(), "src-"));
  mkdirSync(path.join(src, "lib"));
  writeFileSync(path.join(src, "lib/one.ts"), "const marker = 42;\n");
  symlinkSync("/etc/passwd", path.join(src, "link"));
  symlinkSync("../../codex/auth.json", path.join(src, "auth"));
  const tar = execFileSync("tar", ["-czf", "-", "-C", src, "."]);
  const f = (name, args) => js(`text(JSON.stringify(await tools.mcp__files__${name}(${JSON.stringify(args)})))`);
  const b = await box({
    script: [f("read_file", { path: "lib/one.ts" }), f("search", { pattern: "mark.r" }), f("list_files", {}), f("read_file", { path: "link" }), f("read_file", { path: "auth" }), f("read_file", { path: "../../codex/auth.json" }), f("search", { pattern: "TOPSECRET", path: "auth" }), f("search", { pattern: "TOPSECRET" }), f("list_files", { path: "../../codex" }), say("reviewed")],
  });
  const { access_token: t } = await b.connect();
  const url = /http\S+upload\S+/.exec((await b.tool(t, "start_codex_upload")).text)[0];
  const up = await (await fetch(url, { method: "PUT", body: tar })).json();
  assert.ok(up.files_id, JSON.stringify(up));
  // The checks below need the real links there, whatever this machine's tar does with them.
  const root = path.join(b.data, "files", up.files_id);
  for (const [n, to] of [["link", "/etc/passwd"], ["auth", "../../codex/auth.json"]]) {
    rmSync(path.join(root, n), { force: true });
    symlinkSync(to, path.join(root, n));
  }
  assert.equal((await fetch(url, { method: "PUT", body: tar })).status, 403);
  assert.match(await b.finish(t, { prompt: "review", files_id: up.files_id }), /reviewed/);
  const got = outputs(b);
  assert.equal(got.length, 9);
  assert.match(got[0], /marker = 42/);
  assert.match(got[1], /lib\/one\.ts:1/);
  assert.match(got[2], /lib\/one\.ts/);
  for (const i of [3, 4, 5, 6, 8]) assert.match(got[i], /outside the files/);
  assert.match(got[7], /Nothing found/);
  // The word itself is echoed nowhere but in our own search patterns, which aren't in the outputs.
  assert.doesNotMatch(got.join(), /TOPSECRET|root:x/);
});

test("one job at a time, a waiting job can be cancelled, and a restart is reported", async () => {
  const b = await box({ script: [{ hang: true }] });
  const { access_token: t } = await b.connect();
  const id = (s) => /job_[0-9a-f]+/.exec(s)[0];
  const first = id((await b.tool(t, "ask_codex", { prompt: "one", wait_seconds: 3 })).text);
  const second = (await b.tool(t, "ask_codex", { prompt: "two", wait_seconds: 0 })).text;
  const third = (await b.tool(t, "ask_codex", { prompt: "three", wait_seconds: 0 })).text;
  assert.match(second, /"place_in_queue":1/);
  assert.equal(b.ai.seen.length, 1);
  assert.match((await b.tool(t, "cancel_codex_job", { job_id: id(third) })).text, /cancelled/);
  assert.match((await b.tool(t, "cancel_codex_job", { job_id: first })).text, /cancelled/);
  assert.match((await b.tool(t, "get_codex_job", { job_id: id(second), wait_seconds: 2 })).text, /running/);
  b.proc.kill("SIGKILL");
  await new Promise((ok) => setTimeout(ok, 300));
  await b.start();
  assert.match((await b.tool(t, "get_codex_job", { job_id: id(second) })).text, /restarted/);
});

test("a follow-up carries on the same conversation with its files", async () => {
  const b = await box();
  const { access_token: t } = await b.connect();
  const out = await b.finish(t, { prompt: "remember the word banana", files: [{ path: "a.txt", content: "hi" }] });
  await b.finish(t, { prompt: "which word?", follow_up_of: /job_[0-9a-f]+/.exec(out)[0] });
  const last = b.ai.seen.at(-1);
  assert.match(JSON.stringify(last.input), /banana/);
  assert.match(JSON.stringify(last), /mcp__files/);
});

test("bad input is refused, and a box that isn't signed in says so", async () => {
  const b = await box();
  const { access_token: t } = await b.connect();
  for (const args of [{ prompt: "" }, { prompt: "x", model: "--yolo" }, { prompt: "x", effort: "max; rm" }, { prompt: "x", files_id: "../codex" }, { prompt: "x", files: [{ path: "../../codex/auth.json", content: "" }] }]) assert.ok((await b.tool(t, "ask_codex", args)).bad, JSON.stringify(args));
  assert.match(readFileSync(path.join(b.data, "codex/auth.json"), "utf8"), /TOPSECRET/);
  const c = await box({ signedIn: false });
  const n = await c.connect();
  assert.match((await c.tool(n.access_token, "ask_codex", { prompt: "x" })).text, /isn't signed in/);
});
