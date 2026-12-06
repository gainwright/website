import { authorizeGet, authorizePost } from "@/lib/mcp/oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The page where Don approves a connection from Claude. */
export const GET = (req: Request) => authorizeGet(req);
export const POST = (req: Request) => authorizePost(req);
