// The MCP endpoint at admin.gainwright.ai/mcp: Streamable HTTP, stateless, answering every POST with
// one JSON reply (no event streams, no sessions). Every request needs a bearer token from the OAuth
// sign-in in ./oauth.ts; without one it gets a 401 that tells Claude where to sign in.
import { tellPrivately } from "@/lib/crash/private";
import { checkBearer } from "./oauth";
import { mcpEnabled, origin } from "./config";
import { callTool, hasTool, TOOLS } from "./tools";

/** The protocol revisions this server speaks, newest first. All use the initialize handshake. */
export const PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26"];
const MAX_BODY = 1_000_000;

const INSTRUCTIONS =
  "Don's Gainwright CRM: everyone he is talking to about Gainwright, or means to, his clients and the partners who send him work, with what has been said with each. " +
  "When Don mentions a new prospect, add them with add_lead straight away, even with only a name; put any context in notes. " +
  "When he reports progress with someone, find them with list_leads and change them with update_lead (use note to add to their notes). " +
  "Leads cannot be deleted here; that is done in the CRM at admin.gainwright.ai. " +
  "Conversations: log_conversations keeps a short summary of each email, call or message, matched to a person by id or email address. It is safe to log the same thing twice when source is given. " +
  "Someone not in the CRM comes back as unmatched: pass real people worth knowing to suggest_people for Don to add or ignore, and do not add them yourself unless he says so. " +
  "get_lead gives everything said with one person: read it before preparing Don for a call. " +
  "Proposals: when Don gives a call transcript or notes and asks for a proposal, write it with create_proposal, using only what was said or agreed on the call, " +
  "and give him the editor address it returns. He adds his video and sends it from there; these tools never email anyone. " +
  "Showcase pages (gainwright.ai/show/<id>) are put up or replaced with save_showcase, only when Don asks; get_showcase first when changing one. get_showcase_visits says who has opened one and how far they got.";

const reply = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(body === null ? null : JSON.stringify(body), { status, headers: { ...(body === null ? {} : { "Content-Type": "application/json" }), "Cache-Control": "no-store", ...headers } });
const rpcError = (id: unknown, code: number, message: string, status = 200, data?: unknown) =>
  reply({ jsonrpc: "2.0", id: id ?? null, error: { code, message, ...(data === undefined ? {} : { data }) } }, status);

/**
 * Browsers send Origin; a page on another site must not be able to talk to this endpoint through
 * someone's browser. Claude calls from its servers (no Origin, or its own). Locally the MCP Inspector
 * runs on this machine.
 */
function originAllowed(req: Request): boolean {
  const from = req.headers.get("origin");
  if (!from) return true;
  if (from === origin(req) || from === "https://claude.ai" || from === "https://claude.com") return true;
  if (process.env.NODE_ENV === "production") return false;
  try {
    return ["localhost", "127.0.0.1", "[::1]"].includes(new URL(from).hostname);
  } catch {
    return false;
  }
}

export const methodNotAllowed = () =>
  reply({ jsonrpc: "2.0", id: null, error: { code: -32000, message: "Method not allowed. This server answers POST only; it has no event stream and no sessions." } }, 405, { Allow: "POST" });

export async function handleMcp(req: Request): Promise<Response> {
  if (!originAllowed(req)) return rpcError(null, -32000, "Forbidden: this Origin may not call the MCP server.", 403);
  if (!mcpEnabled()) return rpcError(null, -32000, "The MCP server is not switched on: PREPITCH_KEY and MCP_TOKEN_SECRET must both be set.", 503);
  const auth = checkBearer(req);
  if ("response" in auth) return auth.response;

  const asked = req.headers.get("mcp-protocol-version");
  if (asked && !PROTOCOL_VERSIONS.includes(asked)) return rpcError(null, -32600, `Unsupported MCP-Protocol-Version "${asked.slice(0, 40)}". Supported: ${PROTOCOL_VERSIONS.join(", ")}.`, 400, { supported: PROTOCOL_VERSIONS, requested: asked.slice(0, 40) });

  const raw = await req.text();
  if (raw.length > MAX_BODY) return rpcError(null, -32600, "Request too large.", 413);
  let msg: unknown;
  try {
    msg = JSON.parse(raw);
  } catch {
    return rpcError(null, -32700, "Parse error: the body is not JSON.", 400);
  }
  if (Array.isArray(msg)) return rpcError(null, -32600, "Batches are not supported: send one JSON-RPC message per request.", 400);
  if (!msg || typeof msg !== "object" || (msg as { jsonrpc?: unknown }).jsonrpc !== "2.0") return rpcError(null, -32600, "Invalid request: expected a JSON-RPC 2.0 message.", 400);
  const { id, method, params } = msg as { id?: unknown; method?: unknown; params?: Record<string, unknown> };

  // Notifications (no id) and responses (no method) need no answer.
  if (typeof method !== "string" || id === undefined) return reply(null, 202);
  if (typeof id !== "string" && typeof id !== "number") return rpcError(null, -32600, "Invalid request: id must be a string or number.", 400);

  switch (method) {
    case "initialize": {
      const wanted = typeof params?.protocolVersion === "string" ? params.protocolVersion : "";
      return reply({
        jsonrpc: "2.0",
        id,
        result: {
          // The client's version if we speak it, otherwise our newest; the client then decides.
          protocolVersion: PROTOCOL_VERSIONS.includes(wanted) ? wanted : PROTOCOL_VERSIONS[0],
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: "gainwright-leads", title: "Gainwright leads", version: "1.0.0" },
          instructions: INSTRUCTIONS,
        },
      });
    }
    case "ping":
      return reply({ jsonrpc: "2.0", id, result: {} });
    case "tools/list":
      return reply({ jsonrpc: "2.0", id, result: { tools: TOOLS } });
    case "tools/call": {
      const name = params?.name;
      if (!hasTool(name)) return rpcError(id, -32602, `Unknown tool ${JSON.stringify(name)}. The tools are: ${TOOLS.map((t) => t.name).join(", ")}.`);
      return reply({ jsonrpc: "2.0", id, result: await callTool(name, params?.arguments, (e) => tellPrivately(e, req)) });
    }
    default:
      return rpcError(id, -32601, `Method not found: ${method.slice(0, 60)}.`);
  }
}
