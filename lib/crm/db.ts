// How the CRM uses the database (lib/db/). Everything it keeps is there: people, conversations, calendar links,
// people put forward, its password and its link to Google.
import { eq, sql } from "drizzle-orm";
import { getDb, type Db, type Tx } from "@/lib/db/client";
import { crmSettings } from "@/lib/db/schema";
import { bringOver } from "./old-files";

/** Any fixed number: changes that read before they write take turns under it, across servers too. */
const CHANGE_LOCK = 7_302_118_053;
const inTurn = <R>(d: Db, fn: (tx: Tx) => Promise<R>): Promise<R> =>
  d.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(${CHANGE_LOCK})`);
    return fn(tx);
  });

// The first use, not the start of the server, brings the old files over: until then another copy of the server may still be saving to them.
const holder = globalThis as { __crmReady?: Promise<Db> };
export function db(): Promise<Db> {
  if (!holder.__crmReady) {
    const ready = getDb().then(async (d) => {
      await inTurn(d, bringOver);
      return d;
    });
    holder.__crmReady = ready;
    ready.catch(() => {
      if (holder.__crmReady === ready) holder.__crmReady = undefined;
    });
  }
  return holder.__crmReady;
}

/** Runs `fn` with nothing else changing the CRM meanwhile. All of it is saved, or none. */
export const alone = async <R>(fn: (tx: Tx) => Promise<R>): Promise<R> => inTurn(await db(), fn);

/** One row of settings, read whole and written whole. */
export function setting<T extends object>(key: string, empty: () => T, valid: (v: unknown) => v is T) {
  async function load(d: Tx): Promise<T> {
    const [row] = await d.select().from(crmSettings).where(eq(crmSettings.key, key));
    if (!row) return empty();
    // Never treated as empty: that would offer a new password to whoever asked first.
    if (!valid(row.value)) throw new Error(`The setting "${key}" is not in the shape expected`);
    return row.value;
  }
  return {
    read: async (): Promise<T> => load(await db()),
    change: <R>(fn: (data: T) => R | Promise<R>): Promise<R> =>
      alone(async (tx) => {
        const value = await load(tx), out = await fn(value);
        await tx.insert(crmSettings).values({ key, value }).onConflictDoUpdate({ target: crmSettings.key, set: { value } });
        return out;
      }),
  };
}
