import { editorPage } from "@/lib/prepitch/editor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The editor for "Before our call" pages, at admin.gainwright.ai/before/admin (see proxy.ts). */
export const GET = () => editorPage("before");
