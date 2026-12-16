// admin.gainwright.ai is the same app as gainwright.ai, showing only the parts that are for us: the
// lead board at its front page, the "Before our call" editor at /before/admin and the proposals
// editor at /proposals/admin. In production
// neither is served on the public address. Everything on the admin address still needs the sign-in
// cookie; the hostname is a tidy address, not a lock. The MCP server Claude connects to (/mcp) and its
// OAuth sign-in (/oauth/*, /.well-known/oauth-*) also live only on the admin address.
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { boardPage } from "@/lib/leads/page";
import { DEMO_HOST, DEMO_PAGES, DEMO_SITE } from "@/lib/demos";

const bare = (host: string) => host.toLowerCase().replace(/:\d+$/, "");
const ADMIN_HOST = bare(process.env.ADMIN_HOST || "admin.gainwright.ai");
const SITE = (process.env.SITE_URL || "https://gainwright.ai").replace(/\/+$/, "");

/** The MCP server and its sign-in. On the public address they answer 404 in production. */
const MCP_PATHS = /^\/(mcp$|oauth\/|\.well-known\/oauth-)/;

/** A showcase's content file (not its page, and not the AI its page calls). For us only. */
const SHOW_CONTENT = /^\/api\/show\/[^/]+\/?$/;

/** What the admin address serves. Anything else on it is sent to the public site. */
const ADMIN_PATHS = [/^\/$/, /^\/leads(\/|$)/, /^\/before\//, /^\/proposals\/admin$/, /^\/for\//, /^\/api\/(leads|before)(\/|$)/, SHOW_CONTENT, MCP_PATHS, /^\/brand\//, /^\/(icon\.svg|favicon\.ico|apple-icon\.png|robots\.txt)$/];

/** Files any page may load: the build's, the brand's and the site icons. */
const ASSET = /^\/(_next\/|brand\/|.*\.(svg|png|ico|jpg|jpeg|webp|txt|js|css|woff2?)$)/;

/** demo.gainwright.ai/<path> for a demo page of this app found at its own path, such as /demos/leads. */
const demoAddressOf = (pathname: string) => {
  const at = Object.entries(DEMO_PAGES).find(([, page]) => page === pathname.replace(/\/+$/, ""));
  return at ? `${DEMO_SITE}${at[0] === "/" ? "" : at[0]}` : null;
};

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const host = bare(req.headers.get("host") || "");
  // The demos' address serves the demos home and this app's demos (DEMO_PAGES; next.config.ts maps
  // them to their pages after this). A demo page asked for at its own path goes to its demo address;
  // anything else goes to the public site. /fieldhouse never reaches this app: the host's proxy sends
  // it to the Fieldhouse app.
  // www is the same site: one address for people and for search engines.
  if (host === `www.${bare(new URL(SITE).host)}`) return NextResponse.redirect(`${SITE}${pathname}${search}`, 308);
  if (host === DEMO_HOST) {
    if (pathname in DEMO_PAGES || ASSET.test(pathname)) return NextResponse.next();
    const demo = demoAddressOf(pathname);
    return NextResponse.redirect(demo ? `${demo}${search}` : `${SITE}${pathname}${search}`, 308);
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
    // The demos moved to their own address; their old links (gainwright.ai/demos/leads) follow them.
    const demo = demoAddressOf(pathname);
    if (demo) return NextResponse.redirect(`${demo}${search}`, 308);
    if (pathname === "/before/admin" || pathname === "/proposals/admin") return NextResponse.redirect(`https://${ADMIN_HOST}${pathname}${search}`, 307);
    if (/^\/api\/(leads|before)(\/|$)/.test(pathname) || SHOW_CONTENT.test(pathname) || MCP_PATHS.test(pathname)) return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }
  return NextResponse.next();
}

export const config = { matcher: ["/((?!_next/static|_next/image).*)"] };
