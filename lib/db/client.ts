// The database: the Postgres at DATABASE_URL, or, in development and tests, an in-process Postgres (PGlite) kept
// in PGLITE_DIR. Either way the migrations in drizzle/ are applied when it opens, which instrumentation.ts does
// when the server starts. From Don's app template (addons/auth-db).
import path from "node:path";
import { sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;
/** A transaction, or the database itself. */
export type Tx = Pick<Db, "select" | "insert" | "update" | "delete" | "execute" | "$count">;

const MIGRATIONS = path.join(process.cwd(), "drizzle");
/** Any fixed number: the key of the advisory lock the migrations run under. */
const MIGRATION_LOCK = 7_302_118_052;

async function openLocalDb(dataDir: string): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  if (!dataDir.includes("://")) (await import("node:fs")).mkdirSync(path.dirname(dataDir), { recursive: true });
  const db = drizzle(new PGlite(dataDir), { schema });
  await migrate(db, { migrationsFolder: MIGRATIONS });
  return db;
}

async function openServerDb(url: string): Promise<Db> {
  const { Pool } = await import("pg");
  const { drizzle } = await import("drizzle-orm/node-postgres");
  const { migrate } = await import("drizzle-orm/node-postgres/migrator");
  const pool = new Pool({ connectionString: url, max: 5, connectionTimeoutMillis: 10_000 });
  // A dropped idle connection must not end the process: logged in one line, without the connection string.
  pool.on("error", (err: Error & { code?: string }) => console.error(`Postgres pool: an idle connection was lost (${err.code ?? err.name})`));
  const db = drizzle(pool, { schema });
  try {
    // Drizzle's migrator takes no lock, so two servers starting at once would both apply a new migration and one
    // would fail. This lock, held on a connection of its own, makes the second wait, then find nothing to do.
    const client = await pool.connect();
    try {
      const lock = drizzle(client);
      await lock.execute(sql`select pg_advisory_lock(${MIGRATION_LOCK})`);
      try {
        await migrate(db, { migrationsFolder: MIGRATIONS });
      } finally {
        await lock.execute(sql`select pg_advisory_unlock(${MIGRATION_LOCK})`);
      }
    } finally {
      client.release();
    }
  } catch (e) {
    await pool.end().catch(() => {});
    throw e;
  }
  return db;
}

function openDb(env = process.env): Promise<Db> {
  if (env.DATABASE_URL) return openServerDb(env.DATABASE_URL);
  // Never quietly in production: what was saved would go with the container.
  if (env.NODE_ENV === "production" && !env.PGLITE_DIR) return Promise.reject(new Error("DATABASE_URL is not set"));
  return openLocalDb(env.PGLITE_DIR || path.join(process.cwd(), ".data", "pg"));
}

// One database per server process, kept across hot reloads in development. A failed open is forgotten, so the next
// call tries again rather than every later call getting the same failure.
const holder = globalThis as { __siteDb?: Promise<Db> };
export function getDb(): Promise<Db> {
  if (!holder.__siteDb) {
    const opening = openDb();
    holder.__siteDb = opening;
    opening.catch(() => {
      if (holder.__siteDb === opening) holder.__siteDb = undefined;
    });
  }
  return holder.__siteDb;
}

/** An error's kind and code, for the log. A database error's own words can hold the values being saved, so they are left out. */
export function errorLabel(e: unknown): string {
  const parts: string[] = [];
  for (let at = e; at instanceof Error && parts.length < 3; at = at.cause) parts.push([at.name, (at as { code?: unknown }).code].filter((x) => typeof x === "string").join(" "));
  return parts.join(", caused by ") || "unknown";
}
