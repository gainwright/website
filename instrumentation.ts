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
