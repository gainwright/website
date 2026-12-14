// The lead board's page: a shell with nothing private in it. Every request its script makes needs
// the editor's sign-in cookie. Kept free of imports because proxy.ts serves it too.
const HTML = `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>Leads · Gainwright</title>
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/before/admin.css?v=2">
<link rel="stylesheet" href="/leads/board.css?v=1">
</head>
<body>
<header><span><b>Gainwright</b> · Leads</span><nav><a href="" aria-current="page">Leads</a><a href="/before/admin">Before our call</a><a href="/proposals/admin">Proposals</a></nav></header>
<main id="app" class="wide"><p class="muted">Loading…</p></main>
<script src="/leads/board.js?v=1"></script>
</body>
</html>`;

export const boardPage = () => new Response(HTML, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" } });
