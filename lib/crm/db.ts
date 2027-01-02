// The CRM's database: one SQLite file on the data volume, using the SQLite built into Node. It holds the
// people put forward for Don to keep or pass on.
import { chmodSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { CRM_DIR } from "./file";

const COLUMNS = ["id", "name", "email", "company", "why", "linkedin", "link", "comment", "message", "near", "via", "role", "place", "staff", "createdAt", "ignored"] as const;
type Row = Partial<Record<(typeof COLUMNS)[number], unknown>>;

// Kept on globalThis: the server may load this module more than once, and every copy should share one connection.
const open = globalThis as { __crmDb?: DatabaseSync };

export function db(): DatabaseSync {
  if (open.__crmDb) return open.__crmDb;
  mkdirSync(CRM_DIR, { recursive: true });
  const file = path.join(CRM_DIR, "crm.db");
  const d = new DatabaseSync(file);
  try {
    chmodSync(file, 0o600);
    d.exec("PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL");
    setUp(d);
  } catch (e) {
    d.close();
    throw e;
  }
  return (open.__crmDb = d);
}

/** Runs `fn` so that all of it is saved, or none. */
export function together<R>(d: DatabaseSync, fn: () => R): R {
  d.exec("BEGIN IMMEDIATE");
  try {
    const out = fn();
    d.exec("COMMIT");
    return out;
  } catch (e) {
    d.exec("ROLLBACK");
    throw e;
  }
}

function setUp(d: DatabaseSync) {
  together(d, () => {
    if ((d.prepare("PRAGMA user_version").get() as { user_version: number }).user_version > 0) return;
    d.exec(`CREATE TABLE suggestions (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL DEFAULT '', company TEXT NOT NULL DEFAULT '', why TEXT NOT NULL DEFAULT '',
      linkedin TEXT NOT NULL DEFAULT '', link TEXT NOT NULL DEFAULT '', comment TEXT NOT NULL DEFAULT '', message TEXT NOT NULL DEFAULT '',
      near TEXT CHECK (near IN ('connected', 'mutual', 'commented')), via TEXT NOT NULL DEFAULT '', role TEXT NOT NULL DEFAULT '', place TEXT NOT NULL DEFAULT '',
      staff INTEGER CHECK (staff > 0), createdAt TEXT NOT NULL, ignored INTEGER NOT NULL DEFAULT 0
    ) STRICT`);
    for (const row of before()) put(d, row);
    d.exec("PRAGMA user_version = 1");
  });
}

/** These were kept in a file until January 2027. It is read in once and left where it is. */
function before(): Row[] {
  let raw: string;
  try {
    raw = readFileSync(path.join(CRM_DIR, "suggestions.json"), "utf8");
  } catch (e) {
    // Only a missing file means there was nothing. Anything else stops here, so no names are lost.
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw e;
  }
  const rows: unknown = JSON.parse(raw);
  if (!Array.isArray(rows)) throw new Error("suggestions.json is not in the shape expected");
  return rows;
}

/** Adds a suggestion, or saves it again. */
export function put(d: DatabaseSync, row: Row) {
  const given = COLUMNS.filter((c) => row[c] !== undefined);
  const values = given.map((c) => (c === "ignored" ? Number(row[c]) : row[c])) as SQLInputValue[];
  d.prepare(`INSERT INTO suggestions (${given.join(", ")}) VALUES (${given.map(() => "?").join(", ")})
    ON CONFLICT (id) DO UPDATE SET ${given.map((c) => `${c} = excluded.${c}`).join(", ")}`).run(...values);
}
