// The editor's page. One script (public/before/admin.js) serves two sections of the admin address:
// "Before our call" pages at /before/admin and proposals at /proposals/admin. The page itself holds
// nothing private; every request it makes needs the sign-in cookie.

const SECTIONS = {
  before: { title: "Before our call", path: "/before/admin" },
  proposal: { title: "Proposals", path: "/proposals/admin" },
} as const;

export function editorPage(kind: keyof typeof SECTIONS): Response {
  const here = SECTIONS[kind];
  const link = (k: keyof typeof SECTIONS) => `<a href="${SECTIONS[k].path}"${k === kind ? ' aria-current="page"' : ""}>${SECTIONS[k].title}</a>`;
  const html = `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>${here.title} · Gainwright</title>
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/before/admin.css?v=4">
</head>
<body data-kind="${kind}">
<header><a href="${here.path}"><b>Gainwright</b> · ${here.title}</a><nav><a href="/leads">CRM</a>${link("before")}${link("proposal")}</nav></header>
<main id="app"><p class="muted">Loading…</p></main>
<script src="/leads/crash.js?v=1"></script>
<script src="/before/admin.js?v=6"></script>
</body>
</html>`;
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" } });
}
