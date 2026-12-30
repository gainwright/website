// OAuth 2.1 sign-in for the connector, to the MCP authorization spec (2025-11-25) and Claude's connector
// docs. The same shape as the CRM's connector in ../../lib/mcp, kept separate so that neither can open the other.
import path from "node:path";
import { randomBytes } from "node:crypto";
import { DATA, once, open, PUBLIC_URL, readJson, RESOURCE, seal, sha, writeJson } from "./config.mjs";
import { error, esc, html, passwordFields } from "./pages.mjs";
import { checkForm, needsSetup, passwordRef } from "./password.mjs";

const SCOPE = "codex";
const HOUR = 3600;
const REFRESH_MS = 60 * 24 * HOUR * 1000;
const GRACE_MS = 60_000;
const CALLBACKS = ["https://claude.ai/api/mcp/auth_callback", "https://claude.com/api/mcp/auth_callback"];
const GRANTS = path.join(DATA, "grants.json");

export const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...headers } });
const bad = (e, d, status = 400) => json({ error: e, error_description: d }, status);

export const resourceMetadata = () =>
  json({ resource: RESOURCE, authorization_servers: [PUBLIC_URL], scopes_supported: [SCOPE], bearer_methods_supported: ["header"], resource_name: "Codex box" });
export const serverMetadata = () =>
  json({
    issuer: PUBLIC_URL,
    authorization_endpoint: `${PUBLIC_URL}/oauth/authorize`,
    token_endpoint: `${PUBLIC_URL}/oauth/token`,
    registration_endpoint: `${PUBLIC_URL}/oauth/register`,
    scopes_supported: [SCOPE],
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"],
    authorization_response_iss_parameter_supported: true,
  });

/** Nothing is stored: the client id is a sealed note of its return addresses, and only Claude's are allowed. */
export async function register(req) {
  const body = await req.json().catch(() => null);
  const uris = body?.redirect_uris;
  if (!Array.isArray(uris) || !uris.length || uris.some((u) => !CALLBACKS.includes(u))) return bad("invalid_redirect_uri", "This box only signs in to Claude.");
  if (body.token_endpoint_auth_method && body.token_endpoint_auth_method !== "none") return bad("invalid_client_metadata", "Only public clients are supported.");
  return json({ client_id: seal("client", { r: uris }), redirect_uris: uris, grant_types: ["authorization_code", "refresh_token"], response_types: ["code"], token_endpoint_auth_method: "none", scope: SCOPE }, 201);
}

const consent = (request, note, status) =>
  html(
    `<h1>Let Claude use Codex?</h1>${note ? `<p class="e">${esc(note)}</p>` : ""}<p>Claude (claude.ai) will be able to run Codex jobs on your ChatGPT plan. Only allow this if you have just pressed Connect in Claude.</p>
<form method="post" action="/oauth/authorize"><input type="hidden" name="request" value="${esc(request)}">${passwordFields(needsSetup())}<button name="decision" value="allow">Allow</button><button class="q" name="decision" value="deny" formnovalidate>Don't allow</button></form>`,
    status,
  );

export function authorizeGet(url) {
  const p = url.searchParams;
  const ru = p.get("redirect_uri") || "";
  if (!open("client", p.get("client_id"))?.r.includes(ru) || !CALLBACKS.includes(ru)) return error("This request didn't come from a connector this box knows. Remove the connector in Claude and add it again.");
  const back = (e) => {
    const to = new URL(ru);
    to.searchParams.set("error", e);
    if (p.get("state")) to.searchParams.set("state", p.get("state"));
    to.searchParams.set("iss", PUBLIC_URL);
    return Response.redirect(to.href, 302);
  };
  if (p.get("response_type") !== "code") return back("unsupported_response_type");
  if (p.get("code_challenge_method") !== "S256" || !/^[\w-]{43}$/.test(p.get("code_challenge") || "")) return back("invalid_request");
  if ((p.get("scope") || SCOPE).split(" ").some((s) => s && s !== SCOPE && s !== "offline_access")) return back("invalid_scope");
  if ((p.get("resource") || RESOURCE).replace(/\/+$/, "") !== RESOURCE) return back("invalid_target");
  return consent(seal("consent", { cid: sha(p.get("client_id")), ru, cc: p.get("code_challenge"), st: p.get("state") || "" }, 900));
}

export async function authorizePost(form, from) {
  const r = open("consent", form.get("request"));
  if (!r) return error("This page has expired. Start again from Claude.");
  const back = (params) => {
    const to = new URL(r.ru);
    for (const [k, v] of Object.entries({ ...params, ...(r.st ? { state: r.st } : {}), iss: PUBLIC_URL })) to.searchParams.set(k, v);
    return new Response(null, { status: 303, headers: { Location: to.href, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  };
  if (form.get("decision") !== "allow") return back({ error: "access_denied" });
  const wrong = await checkForm(form, from);
  if (wrong) return consent(String(form.get("request")), wrong, 401);
  return back({ code: seal("code", { cid: r.cid, ru: r.ru, cc: r.cc, pw: passwordRef() }, 120) });
}

/** Refresh tokens work once (plus a minute, for a reply that got lost). Using an old one ends that sign-in. */
function newRefresh(grants, cid, family) {
  const token = randomBytes(32).toString("base64url");
  grants[sha(token)] = { cid, family, pw: passwordRef(), exp: Date.now() + REFRESH_MS };
  return token;
}
const issue = (refresh_token) =>
  json({ access_token: seal("access", { aud: RESOURCE, pw: passwordRef() }, HOUR), token_type: "Bearer", expires_in: HOUR, refresh_token, scope: SCOPE });

export async function token(req) {
  const p = new URLSearchParams(await req.text());
  if (!open("client", p.get("client_id"))) return bad("invalid_client", "Unknown client. Register again.", 401);
  const cid = sha(p.get("client_id"));
  // Read, changed and written without waiting in between, so two requests can't both spend one token.
  const grants = readJson(GRANTS, {});
  for (const [k, g] of Object.entries(grants)) if (g.exp < Date.now()) delete grants[k];

  if (p.get("grant_type") === "authorization_code") {
    const c = open("code", p.get("code"));
    if (!c || c.cid !== cid || c.ru !== p.get("redirect_uri") || c.pw !== passwordRef() || sha(p.get("code_verifier") || "") !== c.cc || !once(c.jti, c.exp)) return bad("invalid_grant", "The code is wrong, used or expired.");
    const t = newRefresh(grants, cid, randomBytes(9).toString("base64url"));
    writeJson(GRANTS, grants);
    return issue(t);
  }
  if (p.get("grant_type") === "refresh_token") {
    const g = grants[sha(p.get("refresh_token") || "")];
    if (!g || g.cid !== cid || g.pw !== passwordRef()) return bad("invalid_grant", "Sign in again.");
    if (g.used && Date.now() - g.used > GRACE_MS) {
      for (const [k, v] of Object.entries(grants)) if (v.family === g.family) delete grants[k];
      writeJson(GRANTS, grants);
      return bad("invalid_grant", "That token was already used. Sign in again.");
    }
    g.used ||= Date.now();
    const t = newRefresh(grants, cid, g.family);
    writeJson(GRANTS, grants);
    return issue(t);
  }
  return bad("unsupported_grant_type", "Use authorization_code or refresh_token.");
}

/** Null when the caller holds a good token, otherwise the 401 that tells Claude where to sign in. */
export function refuse(req) {
  const m = /^Bearer ([\w-]+)$/i.exec(req.headers.get("authorization") || "");
  const t = m && open("access", m[1]);
  if (t && t.aud === RESOURCE && t.pw === passwordRef()) return null;
  return json({ jsonrpc: "2.0", id: null, error: { code: -32001, message: "Sign in first." } }, 401, {
    "WWW-Authenticate": `Bearer resource_metadata="${PUBLIC_URL}/.well-known/oauth-protected-resource/mcp", scope="${SCOPE}"${m ? ', error="invalid_token"' : ""}`,
  });
}
