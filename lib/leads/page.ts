// The CRM's page: a shell with nothing private in it. Every request its script makes needs the CRM's
// sign-in. Kept free of imports because proxy.ts serves it too.
const HTML = `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>CRM · Gainwright</title>
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/before/admin.css?v=4">
<link rel="stylesheet" href="/leads/crm.css?v=3">
</head>
<body>
<header><a href="#/today"><b>Gainwright</b> · CRM</a><nav><a href="#/today">Today</a><a href="#/scout">Scout</a><a href="#/boards">Boards</a><a href="#/people">People</a><a href="#/calendar">Calendar</a><a class="apart" href="/before/admin">Before our call</a><a href="/proposals/admin">Proposals</a></nav></header>
<main id="app" class="wide"><p class="muted">Loading…</p></main>
<script src="/leads/crash.js?v=1"></script>
<script src="/leads/crm.js?v=4"></script>
</body>
</html>`;

export const boardPage = () => new Response(HTML, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" } });
