// One JSON file on the data volume, read whole and written whole. Changes run one after another, and the
// new file is written beside the old one and moved into place, so a crash cannot leave half a file.
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";

export const CRM_DIR = process.env.CRM_DIR || (process.env.NODE_ENV === "production" ? "/data/crm" : path.join(process.cwd(), ".data", "crm"));

// Kept on globalThis: the server may load this module more than once (one copy per route), and every copy must share one queue.
const queues: Map<string, Promise<unknown>> = ((globalThis as { __crmQueues?: Map<string, Promise<unknown>> }).__crmQueues ??= new Map());

export function jsonFile<T>(name: string, empty: () => T, valid: (v: unknown) => v is T) {
  const file = path.join(CRM_DIR, name);
  async function load(): Promise<T> {
    let raw: string;
    try {
      raw = await fs.readFile(file, "utf8");
    } catch (e) {
      // Not there yet is empty. Anything else must not look empty, or the next save would write over the real file.
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return empty();
      throw e;
    }
    const parsed: unknown = JSON.parse(raw);
    if (!valid(parsed)) throw new Error(`${name} is not in the shape expected`);
    return parsed;
  }
  return {
    read: (): Promise<T> => (queues.get(file) ?? Promise.resolve()).then(load),
    change<R>(fn: (data: T) => R | Promise<R>): Promise<R> {
      const run = (queues.get(file) ?? Promise.resolve()).then(async () => {
        const data = await load();
        const out = await fn(data);
        await fs.mkdir(CRM_DIR, { recursive: true });
        const tmp = `${file}.${randomBytes(4).toString("hex")}.tmp`;
        await fs.writeFile(tmp, JSON.stringify(data, null, 1), { mode: 0o600 });
        await fs.rename(tmp, file);
        return out;
      });
      queues.set(file, run.catch(() => {}));
      return run;
    },
  };
}
