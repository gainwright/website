import type { Instrumentation } from "next";

/** Next.js calls this when a page or a request fails on the server. lib/crash/server.ts decides what may be sent, and lib/crash/private.ts for the admin address. */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { reportServerCrash } = await import("./lib/crash/server");
  const { reportPrivateCrash } = await import("./lib/crash/private");
  // Each looks at the address asked for, and only one of them sends.
  await reportServerCrash(error, request, context);
  await reportPrivateCrash(error, request, context.routePath);
};

/** When the server starts: opens the database, which applies any new migrations (lib/db/client.ts). The public site needs no database, so it runs on if that fails, and the CRM tries again each time it is used. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build") return;
  const { errorLabel, getDb } = await import("./lib/db/client");
  await getDb().catch((e) => console.error("The database could not be opened:", errorLabel(e)));
}
