// The page Don sees when Claude asks to connect: what is asking, where it will send him back, and an
// Allow button, and the CRM's password. It is asked for every time, even
// when this browser is signed in. Plain HTML in the admin pages' own style.
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const HEADERS = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow",
  // Never shown inside another site's frame, so nobody can trick a click on Allow.
  "X-Frame-Options": "DENY",
  "Content-Security-Policy": "default-src 'self'; frame-ancestors 'none'; base-uri 'none'",
  "Referrer-Policy": "same-origin", // not no-referrer: with that, browsers send "Origin: null" on the form post
};

function shell(title: string, body: string, status: number): Response {
  const html = `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>${esc(title)} · Gainwright</title>
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/before/admin.css?v=2">
</head>
<body>
<header><span><b>Gainwright</b> · CRM</span></header>
<main>${body}</main>
</body>
</html>`;
  return new Response(html, { status, headers: HEADERS });
}

export function consentPage(
  o: { clientName: string; redirectHost: string; request: string; error?: string },
  status = 200,
): Response {
  const key = `<label class="f"><span>CRM password</span><input type="password" name="key" autocomplete="current-password" required autofocus><small>The password you open the CRM with. If you have not chosen one yet, the editor key.</small></label>`;
  return shell(
    "Connect to Claude",
    `<form class="card narrow" method="post" action="/oauth/authorize">
<h1>Connect the CRM?</h1>
<p><b>${esc(o.clientName)}</b> is asking to read and change this CRM: the people in it, what has been said with them, and the proposals and showcase pages. It cannot delete a person, and it cannot send anything to anyone.</p>
<p><b>Only allow this if you have just clicked Connect in your own Claude.</b> If someone sent you this link, choose Deny: allowing it would give their Claude everything in here.</p>
<p class="muted">After you allow it you go back to <b>${esc(o.redirectHost)}</b>. If that is not where you started, choose Deny.</p>
${key}
<input type="hidden" name="request" value="${esc(o.request)}">
<p class="err" role="alert">${esc(o.error || "")}</p>
<div class="bar"><button class="btn" type="submit" name="decision" value="allow">Allow</button><button class="btn ghost" type="submit" name="decision" value="deny" formnovalidate>Deny</button></div>
</form>`,
    status,
  );
}

export const errorPage = (message: string, status: number) =>
  shell("Cannot connect", `<div class="card narrow"><h1>Cannot connect</h1><p>${esc(message)}</p></div>`, status);
