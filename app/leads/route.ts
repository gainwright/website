import { boardPage } from "@/lib/leads/page";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The lead board, where it answers in development. In production proxy.ts serves the same page at the front of admin.gainwright.ai. */
export const GET = () => boardPage();
