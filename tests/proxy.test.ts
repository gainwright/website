// Where the MCP server and its sign-in answer: only on the admin address, never on the public site.
import "./setup";
import { test } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";

const at = (host: string, path: string) => proxy(new NextRequest(`https://${host}${path}`, { headers: { host } }));
const passes = (r: Response) => r.headers.get("x-middleware-next") === "1";
const PATHS = ["/mcp", "/oauth/authorize", "/oauth/token", "/oauth/register", "/.well-known/oauth-protected-resource/mcp", "/.well-known/oauth-authorization-server"];

test("on the admin address the MCP paths go through", () => {
  for (const p of PATHS) assert.ok(passes(at("admin.gainwright.ai", p)), p);
});

test("on the public address in production they answer 404", () => {
  const env = process.env as Record<string, string | undefined>;
  const was = env.NODE_ENV;
  env.NODE_ENV = "production";
  try {
    for (const p of PATHS) assert.equal(at("gainwright.ai", p).status, 404, p);
    // What was there before is unchanged.
    assert.equal(at("gainwright.ai", "/api/leads").status, 404);
    assert.ok(passes(at("gainwright.ai", "/")));
    assert.ok(passes(at("admin.gainwright.ai", "/api/before/login")));
  } finally {
    env.NODE_ENV = was;
  }
});

test("a showcase's content file is on the admin address only; its page and its AI stay public", () => {
  const env = process.env as Record<string, string | undefined>;
  const was = env.NODE_ENV;
  env.NODE_ENV = "production";
  try {
    assert.equal(at("gainwright.ai", "/api/show/brightwater-k7pm2xqa").status, 404);
    assert.ok(passes(at("gainwright.ai", "/api/show/brightwater-k7pm2xqa/ai")));
    assert.ok(passes(at("gainwright.ai", "/show/brightwater-k7pm2xqa")));
    assert.ok(passes(at("gainwright.ai", "/showcase/show.js")));
    assert.ok(passes(at("admin.gainwright.ai", "/api/show/brightwater-k7pm2xqa")));
    // The admin address does not serve the page itself or its AI: those go to the public site.
    assert.equal(at("admin.gainwright.ai", "/api/show/brightwater-k7pm2xqa/ai").status, 307);
  } finally {
    env.NODE_ENV = was;
  }
});
