// The queue: one Codex job at a time, whoever asks, because the ChatGPT login can't be shared by two.
// Each job is a small JSON file, so answers outlive a restart.
import { randomBytes } from "node:crypto";
import { createWriteStream, existsSync, mkdirSync, readdirSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
import path from "node:path";
import { Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createGunzip } from "node:zlib";
import { CODEX_HOME, DATA, DEFAULT_MODEL, readJson, writeJson } from "./config.mjs";
import { run, signIn } from "./codex.mjs";

const JOBS = path.join(DATA, "jobs");
const FILES = path.join(DATA, "files");
for (const d of [JOBS, FILES]) mkdirSync(d, { recursive: true, mode: 0o700 });
const KEEP_MS = 14 * 86400_000;
const TIMEOUT_MS = 60 * 60_000;
const MAX_UPLOAD = 100_000_000;
const MAX_UNPACKED = 500_000_000;
export const EFFORTS = ["low", "medium", "high", "xhigh"];
const newId = (p) => `${p}_${randomBytes(9).toString("hex")}`;
const isId = (p, s) => typeof s === "string" && new RegExp(`^${p}_[0-9a-f]{18}$`).test(s);
const fileOf = (id) => path.join(JOBS, `${id}.json`);
const save = (j) => writeJson(fileOf(j.id), j);
export const getJob = (id) => (isId("job", id) ? readJson(fileOf(id), null) : null);

const queue = [];
let current = null;
let waiters = [];
const changed = () => {
  waiters.forEach((w) => w());
  waiters = [];
};
export const queueState = () => ({ running: current?.id || null, waiting: queue.length });
export const place = (id) => queue.indexOf(id) + 1;

// A job that was running or waiting when the box stopped won't finish by itself.
for (const f of readdirSync(JOBS).filter((f) => f.endsWith(".json"))) {
  const j = readJson(path.join(JOBS, f), null);
  if (j && ["running", "waiting"].includes(j.status)) save({ ...j, status: "failed", error: "The box restarted while this was going. Start it again.", ended: new Date().toISOString() });
}

export function ask({ prompt, model, effort, files, files_id, follow_up_of }) {
  if (typeof prompt !== "string" || !prompt.trim()) throw new Error("prompt is needed.");
  if (prompt.length > 200_000) throw new Error("The prompt is too long. Send the material as files.");
  if (model !== undefined && !/^[\w.-]{1,60}$/.test(model) || /^-/.test(model || "")) throw new Error("That model name isn't valid.");
  if (effort !== undefined && !EFFORTS.includes(effort)) throw new Error(`effort is one of ${EFFORTS.join(", ")}.`);
  if (!signIn().signedIn) throw new Error("Codex isn't signed in to ChatGPT. Call codex_sign_in and give Don the link and code.");
  if (queue.length >= 20) throw new Error("There are already 20 jobs waiting.");
  let resume = null;
  if (follow_up_of) {
    const old = getJob(follow_up_of);
    if (!old) throw new Error("There's no job with that id to follow up.");
    if (!old.session) throw new Error("That job never got going, so it can't be followed up. Start a new one.");
    if (["running", "waiting"].includes(old.status)) throw new Error("That job hasn't finished yet.");
    if (files || files_id) throw new Error("A follow-up keeps the first job's files. Start a new job to send others.");
    resume = old.session;
    files_id = old.files_id;
    model ??= old.model;
    effort ??= old.effort;
  }
  if (files_id && !(isId("files", files_id) && existsSync(path.join(FILES, files_id)))) throw new Error("Those files aren't here (they're kept for 14 days). Send them again.");
  if (files) files_id = saveInline(files);
  // Kept for 14 days from its last use. An archive can carry an old date of its own.
  if (files_id) utimesSync(path.join(FILES, files_id), new Date(), new Date());
  const job = { id: newId("job"), status: "waiting", prompt, model: model || DEFAULT_MODEL, effort: effort || "medium", files_id: files_id || null, resume, created: new Date().toISOString() };
  save(job);
  queue.push(job.id);
  next();
  return job;
}

async function next() {
  if (current || !queue.length) return;
  const job = getJob(queue.shift());
  if (!job) return next();
  current = { id: job.id, stop: () => {}, cancelled: false };
  const me = current;
  Object.assign(job, { status: "running", started: new Date().toISOString() });
  save(job);
  let r;
  try {
    const intro = job.files_id && !job.resume ? "The project's files are in the `files` tools (list_files, read_file, search). You can't run commands or change anything: read, then answer. Read AGENTS.md and README.md first if they're there.\n\n" : "";
    r = await run(
      { prompt: intro + job.prompt, model: job.model, effort: job.effort, resume: job.resume, filesDir: job.files_id && path.join(FILES, job.files_id) },
      { onStart: (stop) => (me.stop = stop), timeoutMs: TIMEOUT_MS },
    );
  } catch (e) {
    console.error("job failed to run", e.code || e.name);
    r = { error: "The box couldn't run this job." };
  }
  Object.assign(job, {
    status: me.cancelled ? "cancelled" : r.error ? "failed" : "done",
    answer: r.answer || null,
    error: me.cancelled ? null : r.error || null,
    session: r.session || null,
    usage: r.usage || null,
    ended: new Date().toISOString(),
  });
  save(job);
  current = null;
  changed();
  next();
}

export function cancel(id) {
  const job = getJob(id);
  if (!job) throw new Error("There's no job with that id.");
  const i = queue.indexOf(id);
  if (i >= 0) {
    queue.splice(i, 1);
    save({ ...job, status: "cancelled", ended: new Date().toISOString() });
    changed();
  } else if (current?.id === id) {
    current.cancelled = true;
    current.stop();
  }
}

/** Waits until the job ends or the time is up, then returns it as it stands. */
export async function waitFor(id, seconds) {
  const until = Date.now() + Math.min(50, Math.max(0, Number(seconds) || 0)) * 1000;
  for (;;) {
    const job = getJob(id);
    const left = until - Date.now();
    if (!job || !["running", "waiting"].includes(job.status) || left <= 0) return job;
    await new Promise((ok) => {
      const t = setTimeout(ok, left);
      waiters.push(() => (clearTimeout(t), ok()));
    });
  }
}

function saveInline(files) {
  if (!Array.isArray(files) || !files.length || files.length > 200) throw new Error("files is a list of 1 to 200 files.");
  const id = newId("files");
  const root = path.join(FILES, id);
  const checked = files.map((f) => {
    if (typeof f?.path !== "string" || typeof f?.content !== "string" || !f.path) throw new Error("Each file needs a path and content.");
    const full = path.resolve(root, f.path);
    if (!full.startsWith(root + path.sep)) throw new Error(`"${f.path.slice(0, 100)}" isn't a path inside the project.`);
    return [full, f.content];
  });
  mkdirSync(root, { mode: 0o700 });
  try {
    for (const [full, content] of checked) {
      mkdirSync(path.dirname(full), { recursive: true });
      writeFileSync(full, content);
    }
  } catch {
    rmSync(root, { recursive: true, force: true });
    throw new Error("Those file paths clash with each other.");
  }
  return id;
}

const limit = (max) => {
  let n = 0;
  return new Transform({
    transform(chunk, _, done) {
      n += chunk.length;
      done(n > max ? new Error("too big") : null, chunk);
    },
  });
};
let unpacking = false;
/** Unpacks an uploaded .tar.gz into a folder of its own and returns its id. */
export async function saveUpload(stream) {
  if (unpacking) throw new Error("Another upload is going. Try again in a minute.");
  unpacking = true;
  const id = newId("files");
  const root = path.join(FILES, id);
  const tar = path.join(FILES, `${id}.tar`);
  try {
    await pipeline(stream, limit(MAX_UPLOAD), createGunzip(), limit(MAX_UNPACKED), createWriteStream(tar, { mode: 0o600 }));
    mkdirSync(root, { mode: 0o700 });
    await new Promise((ok, no) => {
      const t = spawn("tar", ["-xf", tar, "-C", root, "--no-same-owner", "--no-same-permissions", "--exclude=.git"], { stdio: "ignore", env: { PATH: process.env.PATH } });
      t.on("error", no);
      t.on("close", (c) => (c === 0 ? ok() : no(new Error("tar"))));
    });
    utimesSync(root, new Date(), new Date());
    return id;
  } catch (e) {
    rmSync(root, { recursive: true, force: true });
    throw new Error(e.message === "too big" ? "That's too big: 100 MB packed or 500 MB unpacked is the limit. Leave out node_modules and videos." : "That isn't a .tar.gz this box can open.");
  } finally {
    unpacking = false;
    rmSync(tar, { force: true });
  }
}

/** Once a day: clears old jobs, and renews a ChatGPT sign-in that nobody has used for a week. */
export function daily() {
  const old = (f) => Date.now() - statSync(f).mtimeMs > KEEP_MS;
  const tidy = (f) => {
    try {
      rmSync(f, { recursive: true, force: true });
    } catch (e) {
      console.error("couldn't clear an old item", e.code);
    }
  };
  const live = [current?.id, ...queue].filter(Boolean);
  const busy = new Set([...live, ...live.map((id) => getJob(id)?.files_id)]);
  for (const dir of [JOBS, FILES]) for (const f of readdirSync(dir)) if (!busy.has(f.replace(/\.json$/, "")) && old(path.join(dir, f))) tidy(path.join(dir, f));
  const sessions = path.join(CODEX_HOME, "sessions");
  if (existsSync(sessions))
    for (const e of readdirSync(sessions, { recursive: true, withFileTypes: true })) {
      const f = path.join(e.parentPath, e.name);
      if (e.isFile() && old(f)) tidy(f);
    }
  const s = signIn();
  // Codex renews the login itself on a normal run, once it is about eight days old.
  if (s.signedIn && !current && Date.now() - Date.parse(s.lastRefresh || 0) > 8.5 * 86400_000) ask({ prompt: "Reply with the word ok.", effort: "low" });
}
