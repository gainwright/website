// Everything that starts the Codex command line: the ChatGPT sign-in and one job.
//
// Codex here has no shell and can change nothing. It gets one set of tools, files-mcp.mjs, which reads the
// files sent with the job. (The tool called "exec" that some models are given only runs JavaScript in an
// empty box to call its other tools; the tests check which ones it can reach.) That matters: this server also runs live client systems, and auth.json works
// like a password. If a Codex update ever brought a shell back, its sandbox can't start inside a normal
// Docker container, so commands would fail rather than run.
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CODEX_BIN, CODEX_HOME, DATA, readJson } from "./config.mjs";

const FILES_MCP = fileURLToPath(new URL("./files-mcp.mjs", import.meta.url));
const EMPTY = path.join(DATA, "empty");
mkdirSync(EMPTY, { recursive: true });
const OFF = ["shell_tool", "unified_exec", "view_image", "apps", "plugins", "remote_plugin", "browser_use", "browser_use_external", "computer_use", "image_generation", "hooks", "multi_agent", "goals", "tool_suggest", "skill_mcp_dependency_install"];

// Only what Codex needs: the box's own secrets are never handed on.
const env = () => {
  const keep = ["PATH", "HTTPS_PROXY", "SSL_CERT_FILE", "CODEX_CA_CERTIFICATE", "LANG"];
  return { ...Object.fromEntries(keep.filter((k) => process.env[k]).map((k) => [k, process.env[k]])), HOME: DATA, CODEX_HOME };
};
const toml = (s) => JSON.stringify(s);

export function writeConfig(filesDir) {
  const files = filesDir
    ? `[mcp_servers.files]\ncommand = ${toml(process.execPath)}\nargs = [${toml(FILES_MCP)}, ${toml(filesDir)}]\nrequired = true\ndefault_tools_approval_mode = "approve"\ntool_timeout_sec = 60\n`
    : "";
  writeFileSync(
    path.join(CODEX_HOME, "config.toml"),
    `cli_auth_credentials_store = "file"\nforced_login_method = "chatgpt"\napproval_policy = "never"\nsandbox_mode = "read-only"\nproject_doc_max_bytes = 0\ncheck_for_update_on_startup = false\n${process.env.CODEX_EXTRA_CONFIG || ""}\n[features]\n${OFF.map((f) => `${f} = false\n`).join("")}\n${files}`,
    { mode: 0o600 },
  );
}

export function signIn() {
  let a = null;
  try {
    a = readJson(path.join(CODEX_HOME, "auth.json"), null);
  } catch {}
  const t = a?.tokens?.refresh_token;
  return { signedIn: Boolean(t), lastRefresh: t ? a.last_refresh || null : null };
}

let pending = null;
/** Starts ChatGPT's "enter this code" sign-in and returns the link and code to show Don. */
export function startSignIn() {
  if (pending && pending.expires > Date.now() && pending.info) return Promise.resolve(pending.info);
  pending?.child.kill();
  writeConfig(null);
  const child = spawn(CODEX_BIN, ["login", "--device-auth"], { env: env(), cwd: EMPTY, stdio: ["ignore", "pipe", "pipe"] });
  const mine = (pending = { child, expires: Date.now() + 14 * 60_000, info: null });
  return new Promise((resolve, reject) => {
    let out = "";
    const timer = setTimeout(() => (child.kill(), reject(new Error("ChatGPT didn't answer. Try again."))), 25_000);
    const read = (d) => {
      out += d.toString().replace(/\x1b\[[0-9;]*m/g, "");
      const link = /https:\/\/auth\.openai\.com\/\S+/.exec(out)?.[0];
      const code = /\b[A-Z0-9]{4}-[A-Z0-9]{4,6}\b/.exec(out)?.[0];
      if (link && code && !mine.info) {
        clearTimeout(timer);
        resolve((mine.info = { link, code }));
      }
    };
    child.stdout.on("data", read);
    child.stderr.on("data", read);
    child.on("error", reject);
    child.on("close", () => {
      clearTimeout(timer);
      if (pending === mine) pending = null;
      reject(new Error("The ChatGPT sign-in stopped before it gave a code. Try again."));
    });
  });
}

/** Runs one job to its end. The caller makes sure there is only ever one. */
export function run({ prompt, model, effort, filesDir, resume }, { onStart, timeoutMs }) {
  writeConfig(filesDir);
  const common = ["--json", "--skip-git-repo-check", "--no-subagents", "-m", model, "--effort", effort];
  const args = resume ? ["exec", "resume", ...common, resume, "-"] : ["exec", "--sandbox", "read-only", ...common, "-"];
  const child = spawn(CODEX_BIN, args, { env: env(), cwd: EMPTY, stdio: ["pipe", "pipe", "pipe"], detached: true });
  const stop = () => {
    try {
      process.kill(-child.pid, "SIGKILL");
    } catch {}
  };
  onStart(stop);
  child.stdin.on("error", () => {});
  child.stdin.end(prompt);
  const got = { session: resume || null, answer: "", error: "", usage: null };
  return new Promise((resolve) => {
    const timer = setTimeout(() => ((got.error = "Stopped: it ran past the time limit."), stop()), timeoutMs);
    let buf = "";
    let err = "";
    child.stdout.on("data", (d) => {
      buf += d;
      let nl;
      while ((nl = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, nl);
        buf = buf.slice(nl + 1);
        let e;
        try {
          e = JSON.parse(line);
        } catch {
          continue;
        }
        if (e.type === "thread.started") got.session = e.thread_id;
        else if (e.type === "item.completed" && e.item?.type === "agent_message") got.answer = e.item.text || got.answer;
        else if (e.type === "turn.completed") got.usage = e.usage || null;
        else if (e.type === "turn.failed") got.error ||= e.error?.message || "Codex failed.";
        else if (e.type === "error") err = e.message || err;
      }
    });
    child.stderr.on("data", (d) => (err = (err + d).slice(-2000)));
    child.on("error", (e) => (got.error = `Codex couldn't start: ${e.code || "unknown"}`));
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code !== 0 && !got.error) got.error = err.trim() || `Codex stopped with code ${code}.`;
      resolve(got);
    });
  });
}
