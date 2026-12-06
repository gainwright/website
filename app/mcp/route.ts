import { handleMcp, methodNotAllowed } from "@/lib/mcp/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The MCP server Claude connects to as a custom connector (see README). POST only. */
export const POST = (req: Request) => handleMcp(req);
export const GET = () => methodNotAllowed();
export const DELETE = () => methodNotAllowed();
