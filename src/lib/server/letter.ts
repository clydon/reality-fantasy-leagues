// An email from us: a few plain lines and one button, the same in words for a mail app that shows no more than those. Tables and styles in the tags
// are what mail apps read; nothing's fetched as it opens. (Who sends them: lib/auth.ts sendAuthEmail.)
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export interface Letter {
  /** First, before the button. */
  lines: string[];
  button: string;
  url: string;
  /** After it, small. */
  small: string[];
}

export function letter({ lines, button, url, small }: Letter): { text: string; html: string } {
  const text = [...lines, `${button}: ${url}`, ...small, "Game Your Show"].join("\n\n");
  const p = (s: string, style: string) => `<p style="margin:0 0 16px;${style}">${esc(s)}</p>`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="dark light"></head>
<body style="margin:0;padding:0;background:#0b0e15"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0b0e15"><tr><td align="center" style="padding:28px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;font-family:Arial,Helvetica,sans-serif;color:#f3f6fb"><tr><td style="padding:0 0 26px;font-size:17px;font-weight:bold;letter-spacing:.02em">GAME <span style="background:#f3f6fb;color:#0b0e15;padding:3px 8px">YOUR</span> SHOW</td></tr>
<tr><td style="font-size:17px;line-height:1.5">${lines.map((l) => p(l, "color:#f3f6fb")).join("")}
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 26px"><tr><td style="background:#ffc531;border-radius:3px"><a href="${esc(url)}" style="display:inline-block;padding:16px 26px;font-size:17px;font-weight:bold;color:#121018;text-decoration:none">${esc(button)}</a></td></tr></table>
${small.map((l) => p(l, "font-size:14px;color:#aab3c6")).join("")}</td></tr></table></td></tr></table></body></html>`;
  return { text, html };
}
