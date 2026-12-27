// Dev-only: Continue with Google with no Google, for a check on this PC. Two halves:
//   the server's: start it with NODE_OPTIONS="--require ./scripts/dev-test/google-stand-in.js" GOOGLE_CLIENT_ID=not-a-client GOOGLE_CLIENT_SECRET=not-a-secret, and what it would ask Google
//     (is this code good, whose is it) is answered here: the code says who;
//   the browser's: `await asGoogle(page, { sub, email, email_verified, name })`, and the next tap on the button comes straight back as them.
// Nothing goes to Google and no key is real. It does nothing in production.
if (process.env.NODE_ENV !== "production" && process.env.GOOGLE_CLIENT_ID === "not-a-client") {
  const real = globalThis.fetch;
  globalThis.fetch = async (u, o) => {
    if (!/^https:\/\/oauth2\.googleapis\.com\/token/.test(String(u?.url ?? u))) return real(u, o);
    const code = new URLSearchParams(String(o?.body ?? (await u.text()))).get("code");
    const part = (x) => Buffer.from(JSON.stringify(x)).toString("base64url");
    const now = Math.floor(Date.now() / 1000);
    const id_token = `${part({ alg: "none" })}.${part({ iss: "https://accounts.google.com", aud: "not-a-client", iat: now, exp: now + 600, ...JSON.parse(Buffer.from(code, "base64url")) })}.x`;
    return new Response(JSON.stringify({ access_token: "a", id_token, expires_in: 600, token_type: "Bearer", scope: "openid email profile" }), { headers: { "content-type": "application/json" } });
  };
}
async function asGoogle(page, who) {
  await page.unroute(/^https:\/\/accounts\.google\.com\//).catch(() => null);
  await page.route(/^https:\/\/accounts\.google\.com\//, (route) => {
    const q = new URL(route.request().url()).searchParams;
    const code = Buffer.from(JSON.stringify({ ...who, nonce: q.get("nonce") ?? undefined })).toString("base64url");
    // (A page and not a redirect: a route can't send one on to another site.)
    return route.fulfill({ contentType: "text/html", body: `<script>location.replace(${JSON.stringify(`${q.get("redirect_uri")}?code=${code}&state=${encodeURIComponent(q.get("state"))}`)})</script>` });
  });
}
module.exports = { asGoogle };
