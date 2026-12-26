import type { Instrumentation } from "next";

/** Next.js calls this when a page or a request fails on the server. lib/crash/server.ts decides what may be sent. */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { reportServerCrash } = await import("./lib/crash/server");
  await reportServerCrash(error, request, context);
};
