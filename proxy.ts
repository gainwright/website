// admin.gainwright.ai is the same app as gainwright.ai, showing only the parts that are for us: the
// CRM at its front page, the "Before our call" editor at /before/admin and the proposals
// editor at /proposals/admin. In production
// neither is served on the public address. Everything on the admin address still needs a sign-in
// cookie (the CRM has its own); the hostname is a tidy address, not a lock. The MCP server Claude connects to (/mcp) and its
// OAuth sign-in (/oauth/*, /.well-known/oauth-*) also live only on the admin address.
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { boardPage } from "@/lib/leads/page";
import { DEMO_HOST, FIELDHOUSE, LIVE_3D, demoUrl, servedOnDemo } from "@/lib/demos";

const bare = (host: string) => host.toLowerCase().replace(/:\d+$/, "");
const ADMIN_HOST = bare(process.env.ADMIN_HOST || "admin.gainwright.ai");
const SITE = (process.env.SITE_URL || "https://gainwright.ai").replace(/\/+$/, "");

/** The MCP server and its sign-in. On the public address they answer 404 in production. */
const MCP_PATHS = /^\/(mcp$|oauth\/|\.well-known\/oauth-)/;

/** A showcase's content file (not its page, and not the AI its page calls). For us only. */
const SHOW_CONTENT = /^\/api\/show\/[^/]+\/?$/;

/** What the admin address serves. Anything else on it is sent to the public site. */
const ADMIN_PATHS = [/^\/$/, /^\/leads(\/|$)/, /^\/before\//, /^\/proposals\/admin$/, /^\/for\//, /^\/api\/(leads|crm|before)(\/|$)/, SHOW_CONTENT, MCP_PATHS, /^\/brand\//, /^\/(icon\.svg|favicon\.ico|apple-icon\.png|robots\.txt)$/];

/** Where the demos home and the leads board used to be. Both are retired: Fieldhouse has a leads board of its own. */
const OLD_DEMOS = /^\/demos(\/leads)?\/?$/;

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const host = bare(req.headers.get("host") || "");
  // www is the same site: one address for people and for search engines.
  if (host === `www.${bare(new URL(SITE).host)}`) return NextResponse.redirect(`${SITE}${pathname}${search}`, 308);
  // The demo's address is Fieldhouse's. /fieldhouse never reaches this app (the host's proxy sends it to
  // the Fieldhouse app), so what does is one of the live 3D demos, an old link to the demos home or the leads
  // board, or a page of the site.
  if (host === DEMO_HOST) {
    if (servedOnDemo(pathname)) return NextResponse.next();
    const old = /^\/(leads\/?)?$/.test(pathname) || OLD_DEMOS.test(pathname);
    // Not a permanent redirect for the demos: browsers keep those for good, so where it goes could never change.
    return old ? NextResponse.redirect(`${FIELDHOUSE}${search}`, 307) : NextResponse.redirect(`${SITE}${pathname}${search}`, 308);
  }
  const onAdmin = host === ADMIN_HOST;
  if (onAdmin) {
    // Answered here, not rewritten to /leads: when tried, a rewrite came back through this function
    // without the admin hostname and was redirected to this address again, in a loop.
    if (pathname === "/" || pathname === "/leads") return boardPage();
    if (!ADMIN_PATHS.some((p) => p.test(pathname))) return NextResponse.redirect(`${SITE}${pathname}${search}`, 307);
    return NextResponse.next();
  }
  // The board and the editor have one address each. In development they also answer on whatever
  // host is running, at /leads and /before/admin. The pages people are sent (/for/<id>), and the
  // old /before/<id> links to them, stay on the public address.
  if (process.env.NODE_ENV === "production") {
    if (pathname === "/leads") return NextResponse.redirect(`https://${ADMIN_HOST}/`, 307);
    if (OLD_DEMOS.test(pathname)) return NextResponse.redirect(`${FIELDHOUSE}${search}`, 307);
    if (LIVE_3D.includes(pathname)) return NextResponse.redirect(`${demoUrl(pathname)}${search}`, 308);
    if (pathname === "/before/admin" || pathname === "/proposals/admin") return NextResponse.redirect(`https://${ADMIN_HOST}${pathname}${search}`, 307);
    if (/^\/api\/(leads|crm|before)(\/|$)/.test(pathname) || SHOW_CONTENT.test(pathname) || MCP_PATHS.test(pathname)) return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }
  return NextResponse.next();
}

export const config = { matcher: ["/((?!_next/static|_next/image).*)"] };
