import { authorizationServerMetadata } from "@/lib/mcp/oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = (req: Request) => authorizationServerMetadata(req);
