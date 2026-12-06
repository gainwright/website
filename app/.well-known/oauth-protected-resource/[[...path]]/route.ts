import { NextResponse } from "next/server";
import { protectedResourceMetadata } from "@/lib/mcp/oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ path?: string[] }> };

/** Served at the root and at /mcp after it, the two places MCP clients look. */
export async function GET(req: Request, { params }: Ctx) {
  const { path } = await params;
  if (path && path.join("/") !== "mcp") return NextResponse.json({ error: "Not found" }, { status: 404 });
  return protectedResourceMetadata(req);
}
