// The OAuth 2.1 sign-in that lets Claude use the lead tools: discovery metadata, client registration,
// the consent page (always approved with the admin key, even when this browser is signed in to the
// board, so a link sent by someone else cannot be approved with one click), the token endpoint and revocation. Built to the MCP authorization spec (2025-11-25):
// PKCE with S256 only, tokens bound to the /mcp address they were issued for (RFC 8707), and
// refresh tokens that work once.
import { createHash } from "node:crypto";
import { passwordMatches, passwordSet } from "@/lib/crm/access";
import { clientAddress, forgiveFailure, keyMatches, lockedOut, recordFailure } from "@/lib/prepitch/auth";
import { ACCESS_TTL, CODE_TTL, CONSENT_TTL, mcpEnabled, origin, redirectAllowed, resourceUrl, SCOPE } from "./config";
import { issueRefresh, revokeRefresh, rotateRefresh } from "./grants";
import { consentPage, errorPage } from "./consent";
import { open, seal, useCodeOnce } from "./tokens";

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...headers } });
const oauthError = (error: string, description: string, status = 400) => json({ error, error_description: description }, status);
const off = () => json({ error: "temporarily_unavailable", error_description: "The MCP server is not switched on: PREPITCH_KEY and MCP_TOKEN_SECRET must both be set." }, 503);
/** A short fingerprint of a client id, stored with refresh tokens in place of the (long) id itself. */
const clientRef = (clientId: string) => createHash("sha256").update(clientId).digest("base64url").slice(0, 22);

export const prmUrl = (req: Request) => `${origin(req)}/.well-known/oauth-protected-resource/mcp`;

/** RFC 9728: tells Claude which sign-in server issues tokens for /mcp. */
export function protectedResourceMetadata(req: Request): Response {
  return json({
    resource: resourceUrl(req),
    authorization_servers: [origin(req)],
    scopes_supported: [SCOPE],
    bearer_methods_supported: ["header"],
    resource_name: "Gainwright lead board",
  });
}

/** RFC 8414: where the sign-in endpoints are and what they support. */
export function authorizationServerMetadata(req: Request): Response {
  const base = origin(req);
  return json({
    issuer: base,
    authorization_endpoint: `${base}/oauth/authorize`,
    token_endpoint: `${base}/oauth/token`,
    registration_endpoint: `${base}/oauth/register`,
    revocation_endpoint: `${base}/oauth/revoke`,
    scopes_supported: [SCOPE],
    response_types_supported: ["code"],
    response_modes_supported: ["query"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"],
    revocation_endpoint_auth_methods_supported: ["none"],
    authorization_response_iss_parameter_supported: true,
  });
}

type Client = { r: string[]; n: string };

/**
 * RFC 7591 dynamic registration. Nothing is stored: the client id is a signed note of the client's
 * name and its redirect addresses. Only redirect addresses we allow (Claude's) can be registered.
 */
export async function register(req: Request): Promise<Response> {
  if (!mcpEnabled()) return off();
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return oauthError("invalid_client_metadata", "The body must be JSON.");
  }
  const uris = body?.redirect_uris;
  if (!Array.isArray(uris) || !uris.length || uris.length > 5 || uris.some((u) => typeof u !== "string")) return oauthError("invalid_redirect_uri", "redirect_uris must be a list of one to five addresses.");
  const bad = uris.find((u) => !redirectAllowed(u));
  if (bad) return oauthError("invalid_redirect_uri", `This server only signs in to Claude; ${String(bad).slice(0, 200)} is not an allowed redirect address.`);
  const method = body.token_endpoint_auth_method;
  if (method !== undefined && method !== "none") return oauthError("invalid_client_metadata", "Only public clients are supported: token_endpoint_auth_method must be \"none\".");
  const name = typeof body.client_name === "string" && body.client_name.trim() ? body.client_name.trim().slice(0, 80) : "MCP client";
  const clientId = seal("client", { r: uris, n: name } satisfies Client);
  return json(
    {
      client_id: clientId,
      client_id_issued_at: Math.floor(Date.now() / 1000),
      client_name: name,
      redirect_uris: uris,
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
      scope: SCOPE,
    },
    201,
  );
}

type Request_ = { cid: string; ru: string; cc: string; st: string; sc: string; res: string; n: string };

/** Checks an authorization request. Problems with the client or redirect are shown on the page; the rest go back to Claude. */
function checkAuthorize(req: Request, p: URLSearchParams): { ok: Request_ } | { page: Response } | { redirect: Response } {
  const clientId = p.get("client_id") || "";
  const client = open<Client>("client", clientId);
  if (!client) return { page: errorPage("This connection request is from a client this server does not recognise. Remove the connector in Claude and add it again.", 400) };
  const ru = p.get("redirect_uri") || "";
  if (!client.r.includes(ru) || !redirectAllowed(ru)) return { page: errorPage("This connection request names a return address it did not register. Nothing was approved.", 400) };
  const state = p.get("state") || "";
  const back = (error: string, description: string) => {
    const to = new URL(ru);
    to.searchParams.set("error", error);
    to.searchParams.set("error_description", description);
    if (state) to.searchParams.set("state", state);
    to.searchParams.set("iss", origin(req));
    return { redirect: Response.redirect(to.toString(), 302) };
  };
  if (p.get("response_type") !== "code") return back("unsupported_response_type", "response_type must be code.");
  const cc = p.get("code_challenge") || "";
  if (p.get("code_challenge_method") !== "S256" || !/^[A-Za-z0-9_-]{43}$/.test(cc)) return back("invalid_request", "PKCE is required: send code_challenge with code_challenge_method S256.");
  // offline_access is ignored rather than refused: refresh tokens are always issued.
  const scopes = (p.get("scope") || SCOPE).split(" ").filter((s) => s && s !== "offline_access");
  if (scopes.some((s) => s !== SCOPE)) return back("invalid_scope", `The only scope is "${SCOPE}".`);
  const res = p.get("resource") || resourceUrl(req);
  if (res.replace(/\/+$/, "") !== resourceUrl(req)) return back("invalid_target", `This server only issues tokens for ${resourceUrl(req)}.`);
  return { ok: { cid: clientId, ru, cc, st: state, sc: SCOPE, res: resourceUrl(req), n: client.n } };
}

export function authorizeGet(req: Request): Response {
  if (!mcpEnabled()) return errorPage("The MCP server is not switched on: PREPITCH_KEY and MCP_TOKEN_SECRET must both be set.", 503);
  const checked = checkAuthorize(req, new URL(req.url).searchParams);
  if ("page" in checked) return checked.page;
  if ("redirect" in checked) return checked.redirect;
  const r = checked.ok;
  return consentPage({ clientName: r.n, redirectHost: new URL(r.ru).host, request: seal("consent", r, CONSENT_TTL) });
}

export async function authorizePost(req: Request): Promise<Response> {
  if (!mcpEnabled()) return errorPage("The MCP server is not switched on.", 503);
  // The form is only ever posted from our own page. A browser always says where a form came from.
  const from = req.headers.get("origin");
  if (from !== origin(req)) return errorPage("This approval did not come from this page. Nothing was approved.", 403);
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return errorPage("The form did not arrive properly. Start again from Claude.", 400);
  }
  const r = open<Request_>("consent", form.get("request"));
  if (!r) return errorPage("This approval page has expired. Start again from Claude.", 400);
  const back = (params: Record<string, string>) => {
    const to = new URL(r.ru);
    for (const [k, v] of Object.entries(params)) to.searchParams.set(k, v);
    if (r.st) to.searchParams.set("state", r.st);
    to.searchParams.set("iss", origin(req));
    return new Response(null, { status: 303, headers: { Location: to.toString(), "Cache-Control": "no-store" } });
  };
  if (form.get("decision") !== "allow") return back({ error: "access_denied", error_description: "Don declined the connection." });

  // Always the key, never the board's sign-in cookie: otherwise anyone could start a connection in their
  // own Claude, send Don the link, and one click on Allow from his signed-in browser would approve it.
  // The same limit on wrong tries as the CRM's own sign-in.
  const address = clientAddress(req);
  const key = String(form.get("key") || "").trim().slice(0, 200);
  const again = (note: string, status: number) => consentPage({ clientName: r.n, redirectHost: new URL(r.ru).host, request: String(form.get("request")), error: note }, status);
  if (lockedOut(address)) return again("Too many tries. Wait a quarter of an hour.", 429);
  // Once the CRM has its own password, that is what opens it to Claude too: a connection reads what people wrote.
  recordFailure(address);
  if (!((await passwordSet()) ? await passwordMatches(key) : keyMatches(key))) return again("That is not right.", 401);
  forgiveFailure(address);
  const code = seal("code", { cid: r.cid, ru: r.ru, cc: r.cc, sc: r.sc, res: r.res }, CODE_TTL);
  return back({ code });
}

async function formOf(req: Request): Promise<URLSearchParams | null> {
  const type = req.headers.get("content-type") || "";
  try {
    if (type.includes("application/json")) {
      const body = await req.json();
      return new URLSearchParams(Object.entries(body || {}).map(([k, v]) => [k, String(v)]));
    }
    return new URLSearchParams(await req.text());
  } catch {
    return null;
  }
}
const s256 = (verifier: string) => createHash("sha256").update(verifier).digest("base64url");

function accessToken(resource: string, scope: string, clientId: string): string {
  return seal("access", { aud: resource, scope, cid: clientRef(clientId) }, ACCESS_TTL);
}

export async function token(req: Request): Promise<Response> {
  if (!mcpEnabled()) return off();
  const p = await formOf(req);
  if (!p) return oauthError("invalid_request", "Send the request as application/x-www-form-urlencoded.");
  const clientId = p.get("client_id") || "";
  if (!open<Client>("client", clientId)) return oauthError("invalid_client", "Unknown client_id. Register again.", 401);
  const grant = p.get("grant_type");

  if (grant === "authorization_code") {
    const code = open<{ cid: string; ru: string; cc: string; sc: string; res: string }>("code", p.get("code"));
    if (!code || code.cid !== clientId) return oauthError("invalid_grant", "The code is unknown, expired or for another client.");
    if (code.ru !== p.get("redirect_uri")) return oauthError("invalid_grant", "redirect_uri does not match the one the code was issued for.");
    const verifier = p.get("code_verifier") || "";
    if (!/^[A-Za-z0-9._~-]{43,128}$/.test(verifier) || s256(verifier) !== code.cc) return oauthError("invalid_grant", "code_verifier does not match the code_challenge.");
    const res = p.get("resource");
    if (res && res.replace(/\/+$/, "") !== code.res) return oauthError("invalid_target", `The code was issued for ${code.res}.`);
    if (!useCodeOnce(code.jti, code.exp || 0)) return oauthError("invalid_grant", "The code has already been used.");
    const refresh = await issueRefresh({ clientId: clientRef(clientId), resource: code.res, scope: code.sc });
    return json({ access_token: accessToken(code.res, code.sc, clientId), token_type: "Bearer", expires_in: ACCESS_TTL, refresh_token: refresh, scope: code.sc });
  }

  if (grant === "refresh_token") {
    const given = p.get("refresh_token") || "";
    const turned = given ? await rotateRefresh(given, clientRef(clientId)) : null;
    if (!turned) return oauthError("invalid_grant", "The refresh token is unknown, expired, already used or for another client. Sign in again.");
    const res = p.get("resource");
    if (res && res.replace(/\/+$/, "") !== turned.grant.resource) return oauthError("invalid_target", `The token was issued for ${turned.grant.resource}.`);
    const { resource, scope } = turned.grant;
    return json({ access_token: accessToken(resource, scope, clientId), token_type: "Bearer", expires_in: ACCESS_TTL, refresh_token: turned.token, scope });
  }

  return oauthError("unsupported_grant_type", "grant_type must be authorization_code or refresh_token.");
}

/** RFC 7009. Revoking a refresh token cancels its sign-in; access tokens run out within the hour. */
export async function revoke(req: Request): Promise<Response> {
  if (!mcpEnabled()) return off();
  const p = await formOf(req);
  const t = p?.get("token");
  if (t) await revokeRefresh(t);
  return new Response(null, { status: 200, headers: { "Cache-Control": "no-store" } });
}

/**
 * Checks the bearer token on a request to /mcp. A token is accepted only if this server signed it,
 * it has not expired, it was issued for this /mcp address, and it carries the leads scope.
 */
export function checkBearer(req: Request): { ok: true } | { response: Response } {
  const challenge = (extra: string) => `Bearer resource_metadata="${prmUrl(req)}", scope="${SCOPE}"${extra}`;
  const header = req.headers.get("authorization") || "";
  const m = /^Bearer ([A-Za-z0-9._~+/-]+=*)$/i.exec(header.trim());
  const deny = (extra = "", description = "Sign in first.") =>
    ({ response: json({ jsonrpc: "2.0", id: null, error: { code: -32001, message: description } }, 401, { "WWW-Authenticate": challenge(extra) }) });
  if (!m) return deny();
  const t = open<{ aud: string; scope: string }>("access", m[1]);
  if (!t) return deny(', error="invalid_token", error_description="The token is invalid or has expired."', "The token is invalid or has expired.");
  if (t.aud !== resourceUrl(req)) return deny(', error="invalid_token", error_description="The token was issued for another server."', "The token was issued for another server.");
  if (!String(t.scope).split(" ").includes(SCOPE)) {
    return { response: json({ jsonrpc: "2.0", id: null, error: { code: -32001, message: "The token does not allow the lead tools." } }, 403, { "WWW-Authenticate": challenge(', error="insufficient_scope"') }) };
  }
  return { ok: true };
}
