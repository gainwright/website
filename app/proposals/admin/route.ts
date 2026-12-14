import { editorPage } from "@/lib/prepitch/editor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The editor for proposals, at admin.gainwright.ai/proposals/admin (see proxy.ts). */
export const GET = () => editorPage("proposal");
