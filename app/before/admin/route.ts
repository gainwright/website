export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The editor for "Before our call" pages, at admin.gainwright.ai/before/admin (see proxy.ts). The page itself holds nothing private; every request it makes needs the sign-in cookie. */
export async function GET() {
  const html = `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>Before our call · Gainwright</title>
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/before/admin.css?v=2">
</head>
<body>
<header><a href="/before/admin"><b>Gainwright</b> · Before our call</a><nav><a href="/leads">Leads</a><a href="/before/admin" aria-current="page">Before our call</a></nav></header>
<main id="app"><p class="muted">Loading…</p></main>
<script src="/before/admin.js?v=2"></script>
</body>
</html>`;
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" } });
}
