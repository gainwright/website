// The only tools Codex has: list, read and search the files sent with a job. Started by Codex over stdio,
// with the folder as its one argument. Nothing outside that folder can be read, links included.
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline";

const ROOT = realpathSync(process.argv[2]);
const MAX = 60_000;
function inside(p) {
  const full = realpathSync(path.resolve(ROOT, String(p || ".").replace(/^\/+/, "")));
  if (full !== ROOT && !full.startsWith(ROOT + path.sep)) throw new Error("That path is outside the files for this job.");
  return full;
}
const cut = (s) => (s.length > MAX ? `${s.slice(0, MAX)}\n[cut here: ask for less at a time]` : s);
const rg = (args, cwd) => {
  const r = spawnSync("rg", ["--no-config", "--no-messages", "--hidden", "--glob", "!.git", ...args], { cwd, encoding: "utf8", maxBuffer: 50_000_000, timeout: 30_000 });
  if (r.error) throw new Error(r.error.code === "ETIMEDOUT" ? "The search took too long." : "The search failed.");
  if (r.status === 2 && !r.stdout) throw new Error("The search failed: check the pattern.");
  return r.stdout;
};

const TOOLS = {
  list_files: {
    description: "List every file under a folder of the project (from its root), or just one level with recursive false.",
    properties: { path: { type: "string" }, recursive: { type: "boolean" }, glob: { type: "string", description: "For example **/*.ts" } },
    run: ({ path: p, recursive = true, glob }) => {
      const dir = inside(p);
      if (!recursive) return readdirSync(dir, { withFileTypes: true }).map((e) => e.name + (e.isDirectory() ? "/" : "")).sort().join("\n");
      return rg(["--files", "--no-ignore", "--sort", "path", ...(glob ? ["--glob", String(glob)] : [])], dir) || "No files.";
    },
  },
  read_file: {
    description: "Read a text file of the project, with line numbers. Long files: give start and end lines.",
    properties: { path: { type: "string" }, start: { type: "integer" }, end: { type: "integer" } },
    required: ["path"],
    run: ({ path: p, start = 1, end }) => {
      const f = inside(p);
      const s = statSync(f);
      if (!s.isFile()) throw new Error("That is not a file.");
      if (s.size > 20_000_000) throw new Error("That file is too big to read.");
      const buf = readFileSync(f);
      if (buf.subarray(0, 8000).includes(0)) return "This is a binary file.";
      const lines = buf.toString("utf8").split("\n");
      const from = Math.max(1, start);
      return `${lines.length} lines\n${lines.slice(from - 1, end ?? from + 1499).map((l, i) => `${from + i}\t${l}`).join("\n")}`;
    },
  },
  search: {
    description: "Search the project's files with a regular expression (ripgrep). Gives file:line:text.",
    properties: { pattern: { type: "string" }, path: { type: "string" }, glob: { type: "string" }, ignore_case: { type: "boolean" }, context: { type: "integer", minimum: 0, maximum: 10 } },
    required: ["pattern"],
    run: ({ pattern, path: p, glob, ignore_case, context }) => {
      const at = inside(p);
      return rg(["--no-ignore", "-n", "--with-filename", "--max-columns", "400", "--sort", "path", ...(ignore_case ? ["-i"] : []), ...(context ? ["-C", String(Math.min(10, Number(context) || 0))] : []), ...(glob ? ["--glob", String(glob)] : []), "-e", String(pattern), "--", path.relative(ROOT, at) || "."], ROOT) || "Nothing found.";
    },
  },
};

const send = (id, body) => process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", id, ...body })}\n`);
createInterface({ input: process.stdin }).on("line", (line) => {
  let m;
  try {
    m = JSON.parse(line);
  } catch {
    return;
  }
  if (m.id === undefined || !m.method) return;
  if (m.method === "initialize") return send(m.id, { result: { protocolVersion: m.params?.protocolVersion || "2025-06-18", capabilities: { tools: {} }, serverInfo: { name: "files", version: "1" } } });
  if (m.method === "ping") return send(m.id, { result: {} });
  if (m.method === "tools/list")
    return send(m.id, {
      result: { tools: Object.entries(TOOLS).map(([name, t]) => ({ name, description: t.description, inputSchema: { type: "object", properties: t.properties, required: t.required || [] }, annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false } })) },
    });
  if (m.method === "tools/call") {
    const t = Object.hasOwn(TOOLS, m.params?.name) && TOOLS[m.params.name];
    try {
      if (!t) throw new Error("No such tool.");
      return send(m.id, { result: { content: [{ type: "text", text: cut(t.run(m.params.arguments || {})) }] } });
    } catch (e) {
      const text = e.code ? "No such file." : e.message;
      return send(m.id, { result: { content: [{ type: "text", text }], isError: true } });
    }
  }
  send(m.id, { error: { code: -32601, message: "Method not found" } });
});
