// The two pages people see: the box's own page, and "let Claude use this box?".
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const html = (body, status = 200) =>
  new Response(
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Codex box</title>
<style>body{font:17px/1.5 system-ui,sans-serif;background:#0b1530;color:#eef2ff;margin:0;padding:32px 20px}main{max-width:420px;margin:auto}h1{font-size:26px;margin:0 0 12px}
label{display:block;margin:16px 0 6px}input{box-sizing:border-box;width:100%;font:inherit;padding:12px;border-radius:10px;border:1px solid #5b6b9c;background:#fff;color:#111}
button,.b{display:block;box-sizing:border-box;width:100%;text-align:center;font:inherit;font-weight:600;padding:13px;margin-top:16px;border:0;border-radius:10px;background:#5b8cff;color:#04102e;text-decoration:none}
button.q{background:transparent;color:#cfd9ff;border:1px solid #5b6b9c}.e{background:#5a1a2a;padding:10px 12px;border-radius:10px}.c{font:700 30px ui-monospace,monospace;letter-spacing:2px;text-align:center;background:#16234a;padding:14px;border-radius:10px;user-select:all}</style>
<main>${body}</main></html>`,
    {
      status,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        // Not no-referrer: that makes browsers hide which page a form came from, which the server checks.
        "Referrer-Policy": "same-origin",
        "X-Frame-Options": "DENY",
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
      },
    },
  );
export const error = (text, status = 400) => html(`<h1>Codex box</h1><p class="e">${esc(text)}</p>`, status);
export const passwordFields = (setup) =>
  setup
    ? `<label>Setup code<input name="setup" autocomplete="off" autocapitalize="none" required></label><label>Choose a password (10 characters or more)<input type="password" name="password" autocomplete="new-password" minlength="10" required></label>`
    : `<label>Password<input type="password" name="password" autocomplete="current-password" required></label>`;
