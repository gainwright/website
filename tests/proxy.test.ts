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
    assert.equal(at("gainwright.ai", "/api/crm/people/abc").status, 404);
    assert.ok(passes(at("admin.gainwright.ai", "/api/crm/login")));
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

test("the demo's address sends old demo links to Fieldhouse, and anything else to the public site", () => {
  const env = process.env as Record<string, string | undefined>;
  const was = env.NODE_ENV;
  env.NODE_ENV = "production";
  const to = (path: string, status = 308) => {
    const r = at("demo.gainwright.ai", path);
    assert.equal(r.status, status, path);
    return r.headers.get("location");
  };
  try {
    for (const p of ["/", "/leads", "/leads/", "/demos", "/demos/leads"]) assert.equal(to(p, 307), "https://demo.gainwright.ai/fieldhouse/gate", p);
    assert.equal(to("/leads?x=1", 307), "https://demo.gainwright.ai/fieldhouse/gate?x=1");
    assert.equal(to("/book"), "https://gainwright.ai/book");
    // The real board stays on the admin address alone.
    assert.equal(to("/api/leads"), "https://gainwright.ai/api/leads");
  } finally {
    env.NODE_ENV = was;
  }
});

test("the demos' old addresses on the public site go to Fieldhouse, and the real lead board is left alone", () => {
  const env = process.env as Record<string, string | undefined>;
  const was = env.NODE_ENV;
  env.NODE_ENV = "production";
  try {
    for (const p of ["/demos", "/demos/leads"]) {
      const r = at("gainwright.ai", p);
      assert.equal(r.status, 307, p);
      assert.equal(r.headers.get("location"), "https://demo.gainwright.ai/fieldhouse/gate", p);
    }
    const board = at("gainwright.ai", "/leads");
    assert.equal(board.status, 307);
    assert.equal(board.headers.get("location"), "https://admin.gainwright.ai/");
    assert.equal(at("admin.gainwright.ai", "/leads").status, 200);
    assert.ok(passes(at("admin.gainwright.ai", "/leads/crm.js")));
  } finally {
    env.NODE_ENV = was;
  }
});

test("the live 3D demos answer on the demo's address, and the public site sends people there", () => {
  const env = process.env as Record<string, string | undefined>;
  const was = env.NODE_ENV;
  env.NODE_ENV = "production";
  try {
    for (const p of ["/school", "/garden-rooms", "/tower", "/site-jobs", "/loft", "/scenes/loft/scene.json", "/scenes/site-jobs/scene.json", "/scenes/tower/scene.json", "/scenes/school/scene.json", "/scenes/garden-rooms/geo/room.glb", "/icon.svg"]) assert.ok(passes(at("demo.gainwright.ai", p)), p);
    assert.equal(at("demo.gainwright.ai", "/schools").headers.get("location"), "https://gainwright.ai/schools");
    for (const p of ["/school", "/garden-rooms", "/tower", "/site-jobs", "/loft"]) {
      const r = at("gainwright.ai", `${p}?x=1`);
      assert.equal(r.status, 308, p);
      assert.equal(r.headers.get("location"), `https://demo.gainwright.ai${p}?x=1`);
    }
  } finally {
    env.NODE_ENV = was;
  }
});
