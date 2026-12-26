// The OAuth sign-in and the /mcp endpoint, end to end through the real handlers: discovery, client
// registration, the consent page, the token exchange, calling tools with the token, refreshing, and
// everything that must be refused.
import { ORIGIN, RESOURCE } from "./setup";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { authorizationServerMetadata, authorizeGet, authorizePost, protectedResourceMetadata, register, revoke, token } from "@/lib/mcp/oauth";
import { handleMcp } from "@/lib/mcp/server";
import { GET as mcpGet } from "@/app/mcp/route";
import { seal } from "@/lib/mcp/tokens";
import { cookieValue, COOKIE } from "@/lib/prepitch/auth";

const CALLBACK = "https://claude.ai/api/mcp/auth_callback";
const KEY = process.env.PREPITCH_KEY!;

const form = (o: Record<string, string>) => new URLSearchParams(o).toString();
const verifierPair = () => {
  const verifier = randomBytes(32).toString("base64url");
  return { verifier, challenge: createHash("sha256").update(verifier).digest("base64url") };
};
const formPost = (url: string, body: Record<string, string>, headers: Record<string, string> = {}) =>
  new Request(url, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", ...headers }, body: form(body) });

async function registerClient(redirect = CALLBACK) {
  const res = await register(new Request(`${ORIGIN}/oauth/register`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ client_name: "Claude", redirect_uris: [redirect], token_endpoint_auth_method: "none" }) }));
  return { res, body: await res.json() };
}
const authorizeUrl = (clientId: string, challenge: string, extra: Record<string, string> = {}) =>
  `${ORIGIN}/oauth/authorize?${form({ response_type: "code", client_id: clientId, redirect_uri: CALLBACK, code_challenge: challenge, code_challenge_method: "S256", state: "st4te", scope: "leads", resource: RESOURCE, ...extra })}`;
const requestField = (html: string) => /name="request" value="([^"]+)"/.exec(html)![1];

/** Runs the whole sign-in and returns the tokens. */
async function signIn() {
  const { body: client } = await registerClient();
  const { verifier, challenge } = verifierPair();
  const page = await (await authorizeGet(new Request(authorizeUrl(client.client_id, challenge)))).text();
  const approved = await authorizePost(formPost(`${ORIGIN}/oauth/authorize`, { request: requestField(page), decision: "allow", key: KEY }, { origin: ORIGIN }));
  const code = new URL(approved.headers.get("location")!).searchParams.get("code")!;
  const res = await token(formPost(`${ORIGIN}/oauth/token`, { grant_type: "authorization_code", code, redirect_uri: CALLBACK, client_id: client.client_id, code_verifier: verifier, resource: RESOURCE }));
  return { client, tokens: await res.json() };
}

const rpc = (body: unknown, headers: Record<string, string> = {}) =>
  new Request(`${ORIGIN}/mcp`, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream", ...headers }, body: typeof body === "string" ? body : JSON.stringify(body) });

test("discovery metadata says where to sign in and that PKCE S256 is required", async () => {
  const prm = await (await protectedResourceMetadata(new Request(`${ORIGIN}/.well-known/oauth-protected-resource/mcp`))).json();
  assert.equal(prm.resource, RESOURCE);
  assert.deepEqual(prm.authorization_servers, [ORIGIN]);
  const as = await (await authorizationServerMetadata(new Request(`${ORIGIN}/.well-known/oauth-authorization-server`))).json();
  assert.equal(as.issuer, ORIGIN);
  assert.deepEqual(as.code_challenge_methods_supported, ["S256"]);
  assert.equal(as.registration_endpoint, `${ORIGIN}/oauth/register`);
  assert.deepEqual(as.token_endpoint_auth_methods_supported, ["none"]);
});

test("a request with no token is refused with a 401 that points at the metadata", async () => {
  const res = await handleMcp(rpc({ jsonrpc: "2.0", id: 1, method: "tools/list" }));
  assert.equal(res.status, 401);
  assert.equal(res.headers.get("www-authenticate"), `Bearer resource_metadata="${ORIGIN}/.well-known/oauth-protected-resource/mcp", scope="leads"`);
  for (const bad of ["Bearer nonsense", "Bearer a.b", `Basic ${Buffer.from("x:y").toString("base64")}`]) {
    const r = await handleMcp(rpc({ jsonrpc: "2.0", id: 1, method: "tools/list" }, { authorization: bad }));
    assert.equal(r.status, 401, bad);
  }
  // A tools/call without a token does nothing at all.
  const call = await handleMcp(rpc({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "add_lead", arguments: { name: "Sneaky" } } }));
  assert.equal(call.status, 401);
});

test("registration only accepts Claude's callback", async () => {
  const good = await registerClient();
  assert.equal(good.res.status, 201);
  assert.ok(good.body.client_id);
  const bad = await registerClient("https://evil.example/callback");
  assert.equal(bad.res.status, 400);
  assert.equal(bad.body.error, "invalid_redirect_uri");
});

test("the whole sign-in, then tools work with the token", async () => {
  const { tokens } = await signIn();
  assert.equal(tokens.token_type, "Bearer");
  assert.equal(tokens.scope, "leads");
  assert.ok(tokens.refresh_token);
  const auth = { authorization: `Bearer ${tokens.access_token}` };

  const init = await (await handleMcp(rpc({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } } }, auth))).json();
  assert.equal(init.result.protocolVersion, "2025-06-18");
  assert.deepEqual(init.result.capabilities, { tools: { listChanged: false } });

  const list = await (await handleMcp(rpc({ jsonrpc: "2.0", id: 2, method: "tools/list" }, auth))).json();
  assert.deepEqual(list.result.tools.map((t: { name: string }) => t.name), ["list_leads", "get_lead", "add_lead", "update_lead", "log_conversations", "remove_conversation", "suggest_people", "list_proposals", "get_proposal", "create_proposal", "update_proposal", "delete_proposal", "start_proposal_upload", "list_showcases", "get_showcase", "get_showcase_visits", "save_showcase"]);

  const added = await (await handleMcp(rpc({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "add_lead", arguments: { name: "Over MCP" } } }, auth))).json();
  assert.equal(added.result.isError, undefined);
  assert.equal(added.result.structuredContent.lead.name, "Over MCP");
});

test("the consent page always needs the admin key, even with the board's sign-in cookie", async () => {
  const { body: client } = await registerClient();
  const { challenge } = verifierPair();
  const page = await authorizeGet(new Request(authorizeUrl(client.client_id, challenge)));
  assert.equal(page.status, 200);
  assert.equal(page.headers.get("x-frame-options"), "DENY");
  // no-referrer would make browsers send "Origin: null" when the form is posted, and the post be refused.
  assert.equal(page.headers.get("referrer-policy"), "same-origin");
  const html = await page.text();
  assert.match(html, /name="key"/);
  assert.match(html, /claude\.ai/);
  const request = requestField(html);

  const wrong = await authorizePost(formPost(`${ORIGIN}/oauth/authorize`, { request, decision: "allow", key: "not-the-key" }, { origin: ORIGIN }));
  assert.equal(wrong.status, 401);
  assert.match(await wrong.text(), /That is not right/);

  const noOrigin = await authorizePost(formPost(`${ORIGIN}/oauth/authorize`, { request, decision: "allow", key: KEY }));
  assert.equal(noOrigin.status, 403);
  const crossSite = await authorizePost(formPost(`${ORIGIN}/oauth/authorize`, { request, decision: "allow", key: KEY }, { origin: "https://evil.example" }));
  assert.equal(crossSite.status, 403);

  const forged = await authorizePost(formPost(`${ORIGIN}/oauth/authorize`, { request: request.slice(0, -2) + "xx", decision: "allow", key: KEY }, { origin: ORIGIN }));
  assert.equal(forged.status, 400);

  const denied = await authorizePost(formPost(`${ORIGIN}/oauth/authorize`, { request, decision: "deny" }, { origin: ORIGIN }));
  assert.equal(denied.status, 303);
  const back = new URL(denied.headers.get("location")!);
  assert.equal(`${back.origin}${back.pathname}`, CALLBACK);
  assert.equal(back.searchParams.get("error"), "access_denied");
  assert.equal(back.searchParams.get("state"), "st4te");

  // Signed in to the board in this browser: the key is still asked for, and Allow without it is refused,
  // so a link someone else started cannot be approved with one click.
  const cookie = `${COOKIE}=${cookieValue()}`;
  const signedInPage = await (await authorizeGet(new Request(authorizeUrl(client.client_id, challenge), { headers: { cookie } }))).text();
  assert.match(signedInPage, /name="key"/);
  assert.match(signedInPage, /If someone sent you this link, choose Deny/);
  const cookieOnly = await authorizePost(formPost(`${ORIGIN}/oauth/authorize`, { request: requestField(signedInPage), decision: "allow" }, { origin: ORIGIN, cookie }));
  assert.equal(cookieOnly.status, 401);
  assert.equal(cookieOnly.headers.get("location"), null);
  const ok = await authorizePost(formPost(`${ORIGIN}/oauth/authorize`, { request: requestField(signedInPage), decision: "allow", key: KEY }, { origin: ORIGIN, cookie }));
  assert.equal(ok.status, 303);
  const loc = new URL(ok.headers.get("location")!);
  assert.ok(loc.searchParams.get("code"));
  assert.equal(loc.searchParams.get("state"), "st4te");
  assert.equal(loc.searchParams.get("iss"), ORIGIN);
});

test("bad authorization requests are refused", async () => {
  const { body: client } = await registerClient();
  const { challenge } = verifierPair();
  const unknownClient = await authorizeGet(new Request(authorizeUrl("made-up", challenge)));
  assert.equal(unknownClient.status, 400);
  const otherRedirect = await authorizeGet(new Request(authorizeUrl(client.client_id, challenge, { redirect_uri: "https://claude.com/api/mcp/auth_callback" })));
  assert.equal(otherRedirect.status, 400, "a redirect the client did not register is never used");
  const back = async (extra: Record<string, string>) => new URL((await authorizeGet(new Request(authorizeUrl(client.client_id, challenge, extra)))).headers.get("location")!).searchParams.get("error");
  assert.equal(await back({ code_challenge_method: "plain" }), "invalid_request");
  assert.equal(await back({ scope: "admin" }), "invalid_scope");
  assert.equal(await back({ resource: "https://admin.gainwright.ai/api/leads" }), "invalid_target");
  assert.equal(await back({ response_type: "token" }), "unsupported_response_type");
});

test("a code works once, only with its verifier, client and redirect", async () => {
  const { body: client } = await registerClient();
  const { verifier, challenge } = verifierPair();
  const page = await (await authorizeGet(new Request(authorizeUrl(client.client_id, challenge)))).text();
  const approved = await authorizePost(formPost(`${ORIGIN}/oauth/authorize`, { request: requestField(page), decision: "allow", key: KEY }, { origin: ORIGIN }));
  const code = new URL(approved.headers.get("location")!).searchParams.get("code")!;
  const exchange = (o: Record<string, string>) => token(formPost(`${ORIGIN}/oauth/token`, { grant_type: "authorization_code", code, redirect_uri: CALLBACK, client_id: client.client_id, code_verifier: verifier, ...o }));

  assert.equal((await (await exchange({ code_verifier: verifierPair().verifier })).json()).error, "invalid_grant");
  assert.equal((await (await exchange({ redirect_uri: "https://claude.com/api/mcp/auth_callback" })).json()).error, "invalid_grant");
  const other = (await registerClient()).body.client_id;
  assert.equal((await (await exchange({ client_id: other })).json()).error, "invalid_grant");
  assert.equal((await exchange({ client_id: "made-up" })).status, 401);

  const first = await exchange({});
  assert.equal(first.status, 200);
  const again = await (await exchange({})).json();
  assert.equal(again.error, "invalid_grant");
});

test("refresh tokens work once; using one twice cancels the sign-in", async () => {
  const { client, tokens } = await signIn();
  const refresh = (t: string) => token(formPost(`${ORIGIN}/oauth/token`, { grant_type: "refresh_token", refresh_token: t, client_id: client.client_id }));
  const second = await (await refresh(tokens.refresh_token)).json();
  assert.ok(second.access_token);
  assert.notEqual(second.refresh_token, tokens.refresh_token);
  const list = await handleMcp(rpc({ jsonrpc: "2.0", id: 1, method: "tools/list" }, { authorization: `Bearer ${second.access_token}` }));
  assert.equal(list.status, 200);

  // The first refresh token used again: refused, and the newer one stops working too.
  assert.equal((await (await refresh(tokens.refresh_token)).json()).error, "invalid_grant");
  assert.equal((await (await refresh(second.refresh_token)).json()).error, "invalid_grant");
});

test("revoking a refresh token ends the sign-in", async () => {
  const { client, tokens } = await signIn();
  const res = await revoke(formPost(`${ORIGIN}/oauth/revoke`, { token: tokens.refresh_token, client_id: client.client_id }));
  assert.equal(res.status, 200);
  const after = await token(formPost(`${ORIGIN}/oauth/token`, { grant_type: "refresh_token", refresh_token: tokens.refresh_token, client_id: client.client_id }));
  assert.equal((await after.json()).error, "invalid_grant");
});

test("tokens for another resource, expired tokens and other kinds of signed token are refused", async () => {
  const call = (t: string) => handleMcp(rpc({ jsonrpc: "2.0", id: 1, method: "tools/list" }, { authorization: `Bearer ${t}` }));
  assert.equal((await call(seal("access", { aud: "https://admin.gainwright.ai/other", scope: "leads", cid: "x" }, 3600))).status, 401);
  assert.equal((await call(seal("access", { aud: RESOURCE, scope: "leads", cid: "x", exp: 1 }))).status, 401);
  assert.equal((await call(seal("code", { aud: RESOURCE, scope: "leads" }, 3600))).status, 401, "a sign-in code is not an access token");
  const narrow = await call(seal("access", { aud: RESOURCE, scope: "profile", cid: "x" }, 3600));
  assert.equal(narrow.status, 403);
  assert.match(narrow.headers.get("www-authenticate")!, /error="insufficient_scope"/);
});

test("changing the admin key signs Claude out", async () => {
  const { tokens } = await signIn();
  const call = () => handleMcp(rpc({ jsonrpc: "2.0", id: 1, method: "tools/list" }, { authorization: `Bearer ${tokens.access_token}` }));
  assert.equal((await call()).status, 200);
  process.env.PREPITCH_KEY = "a-different-admin-key";
  try {
    assert.equal((await call()).status, 401);
  } finally {
    process.env.PREPITCH_KEY = KEY;
  }
});

test("switched off without MCP_TOKEN_SECRET", async () => {
  const secret = process.env.MCP_TOKEN_SECRET;
  delete process.env.MCP_TOKEN_SECRET;
  try {
    assert.equal((await handleMcp(rpc({ jsonrpc: "2.0", id: 1, method: "tools/list" }))).status, 503);
    assert.equal((await registerClient()).res.status, 503);
  } finally {
    process.env.MCP_TOKEN_SECRET = secret;
  }
});

test("transport rules: POST only, one message, notifications get 202, Origin checked, versions checked", async () => {
  const { tokens } = await signIn();
  const auth = { authorization: `Bearer ${tokens.access_token}` };
  assert.equal((await mcpGet()).status, 405);
  assert.equal((await handleMcp(rpc({ jsonrpc: "2.0", method: "notifications/initialized" }, auth))).status, 202);
  assert.equal((await handleMcp(rpc([{ jsonrpc: "2.0", id: 1, method: "ping" }], auth))).status, 400);
  assert.equal((await (await handleMcp(rpc("{not json", auth))).json()).error.code, -32700);
  assert.equal((await handleMcp(rpc({ jsonrpc: "2.0", id: 1, method: "ping" }, { ...auth, origin: "https://evil.example" }))).status, 403);
  assert.equal((await handleMcp(rpc({ jsonrpc: "2.0", id: 1, method: "ping" }, { ...auth, origin: "https://claude.ai" }))).status, 200);
  assert.equal((await handleMcp(rpc({ jsonrpc: "2.0", id: 1, method: "ping" }, { ...auth, "mcp-protocol-version": "2099-01-01" }))).status, 400);
  assert.equal((await handleMcp(rpc({ jsonrpc: "2.0", id: 1, method: "ping" }, { ...auth, "mcp-protocol-version": "2025-11-25" }))).status, 200);
  const init = await (await handleMcp(rpc({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2024-01-01" } }, auth))).json();
  assert.equal(init.result.protocolVersion, "2025-11-25", "an unknown version gets our newest");
  const unknown = await (await handleMcp(rpc({ jsonrpc: "2.0", id: 9, method: "tools/call", params: { name: "delete_lead", arguments: { id: "x" } } }, auth))).json();
  assert.equal(unknown.error.code, -32602);
  assert.equal((await (await handleMcp(rpc({ jsonrpc: "2.0", id: 9, method: "resources/list" }, auth))).json()).error.code, -32601);
});
