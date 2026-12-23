// The site's own address, for anything that leaves the server: the link inside a question carried to ChatGPT, where a link home lands
// (/r), a preview's buttons, and the desk's queue calling itself. Never the request's own address: on a server of our own Next sits
// behind Caddy and tells a route it was asked at the address it listens on ("https://localhost:3000"), where Vercel told it the
// site's. From the move (2026-12-17) to 2026-12-22 every ChatGPT link home opened on "localhost" on somebody's phone (the user found
// it). tests/site-address.test.js fails on a route that builds an address from its request again.

/** "https://www.gameyourshow.com": BETTER_AUTH_URL's in production (the one address a deployment has to know: signing in needs it),
 *  else the request's own (a development server, whatever port it's on). */
export function siteOf(req: Request): string {
  const own = process.env.NODE_ENV === "production" ? process.env.BETTER_AUTH_URL : undefined;
  return new URL(own || req.url).origin;
}
