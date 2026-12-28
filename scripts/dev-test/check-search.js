/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: what a search engine may list of the site, asked as Googlebot asks. The front page, the party game, About and Privacy have to be there to be found, each with
// words of its own, joined to one another and in the sitemap; and no address with somebody's code in it ever can be. It only reads: no sign-in, nothing changed,
// and the codes it asks for are made up. (It runs none of a page's code, so a room is never asked about.)
//
//   node scripts/dev-test/check-search.js                               the live site
//   node scripts/dev-test/check-search.js --site=http://localhost:3141  the app on this PC, with /play built (node scripts/play/build.js)
//   node scripts/dev-test/check-search.js --built                       only what's built: scripts/play/serve.js hands out .play, so /, /play and a room's letters
//
// Exits 1 if anything's wrong. After a release, and after scripts/server/caddy.sh --go (the rule for a room's letters is Caddy's: scripts/server/Caddyfile).
const path = require("path");

const LIVE = "https://www.gameyourshow.com";
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const BUILT = process.argv.includes("--built");
const AS = "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";

/** To be found, and what each has to lead to in plain links. */
const FOUND = [
  { at: "/", to: ["/play", "/about", "/privacy"] },
  { at: "/play", to: ["/", "/about", "/privacy"] },
  { at: "/about", to: ["/"] },
  { at: "/privacy", to: ["/"] },
];
/** Never: somebody's code, letters or way into an account, or a page that's only a sign-in. */
const HIDDEN = [
  ["/KQRM", "a party's four letters"],
  ["/kqrm", "the same, small"],
  ["/AKRM", "a friend's own watch along"],
  ["/join/ABCDEF", "an invitation, working or not"],
  ["/join/ABCDEF?game=1", "one with a game on it"],
  ["/b/aaaaaaaaaaaaaaaa", "a question carried to a chat"],
  ["/welcome/answer?s=in", "where its answer lands"],
  ["/reset-password?token=x", "a new password's link"],
  ["/signin", "signing in"],
  ["/start/1", "a new account"],
  ["/parties?page=night&night=1", "a night kept"],
  ["/home", "Home"],
  ["/terms", "Terms, till they're written"],
  ["/play/rooms.html", "the letters' page by its file"],
  ["/play/party.html", "/play by its file"],
  ["/play/index.html", "/play with the rooms shut, by its file"],
];
const IN_BUILT = /^\/(play.*|[a-z]{4})?$/i;

let bad = 0;
const ok = (is, what, saw) => {
  if (!is) bad++;
  console.log(`${is ? "  ok  " : "  NO  "}${what}${is || saw === undefined ? "" : `: ${JSON.stringify(saw)}`}`);
};
const plain = (s) => s?.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;/g, "'");
const attr = (tag, k) => plain(new RegExp(`\\s${k}="([^"]*)"`, "i").exec(tag)?.[1]);

/** An address as a search engine ends up with it: what answered, after any sending on, and what that says of itself. */
async function ask(site, at) {
  let url = new URL(at, site);
  let r;
  for (let hop = 0; hop < 5; hop++) {
    r = await fetch(url, { redirect: "manual", headers: { "user-agent": AS } });
    const on = r.status >= 300 && r.status < 400 && r.headers.get("location");
    if (!on) break;
    // (Behind Caddy the app says the site's own name, and on this PC its own.)
    url = new URL(on, url);
  }
  const html = /html/.test(r.headers.get("content-type") ?? "") ? await r.text() : "";
  const tags = html.match(/<(?:meta|link|a)\s[^>]*>/gi) ?? [];
  const meta = (k) => attr(tags.find((t) => /^<meta/i.test(t) && (attr(t, "name") ?? attr(t, "property")) === k) ?? "", "content");
  const says = [r.headers.get("x-robots-tag"), ...tags.filter((t) => /^<meta/i.test(t) && /^(robots|googlebot)$/i.test(attr(t, "name") ?? "")).map((t) => attr(t, "content"))].filter(Boolean);
  return {
    status: r.status,
    at: url.pathname + url.search,
    html,
    meta,
    noindex: says.some((s) => /noindex|none/i.test(s)),
    title: plain(/<title>([^<]*)</i.exec(html)?.[1]),
    canonical: attr(tags.find((t) => /^<link/i.test(t) && attr(t, "rel") === "canonical") ?? "", "href"),
    links: tags.filter((t) => /^<a/i.test(t)).map((t) => attr(t, "href")).filter(Boolean).map((h) => new URL(h, LIVE)).filter((u) => /^(www\.)?gameyourshow\.com$/.test(u.hostname)).map((u) => u.pathname),
    data: [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map((m) => m[1]),
  };
}

(async () => {
  const served = BUILT ? await require("../play/serve").serve({ port: 0, rooms: true, dir: path.resolve(arg("dir", path.join(__dirname, "..", "..", ".play"))) }) : null;
  const site = served ? served.front : arg("site", LIVE);
  console.log(site);
  // What it's asked not to ask for at all (src/app/robots.ts): an address in there can still be listed, and its noindex is never read.
  const robots = BUILT ? "" : await (await fetch(new URL("/robots.txt", site))).text();
  const barred = [...robots.matchAll(/^disallow:\s*(\S+)/gim)].map((m) => m[1]);
  const mayAsk = (at) => !barred.some((b) => at.startsWith(b));
  const map = BUILT ? "" : await (await fetch(new URL("/sitemap.xml", site))).text();
  const mapped = [...map.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => new URL(m[1]).pathname);

  const words = [];
  for (const { at, to } of FOUND.filter((f) => !BUILT || IN_BUILT.test(f.at))) {
    const p = await ask(site, at);
    const listed = p.status === 200 && !p.noindex && mayAsk(at);
    console.log(`\n${at}  ${listed ? "can be listed" : "CAN'T be listed"}\n        ${p.title}\n        ${p.meta("description")}\n        ${p.canonical ?? "no address of its own"}`);
    ok(listed, "it can be listed", [p.status, p.noindex ? "noindex" : "", mayAsk(at) ? "" : "robots.txt"]);
    ok(p.canonical && new URL(p.canonical).href === new URL(at, LIVE).href, "it says its own address", p.canonical);
    const [t, d] = [p.title ?? "", p.meta("description") ?? ""];
    ok(t.length >= 10 && t.length <= 60 && /Game Your Show/.test(t) && d.length >= 50 && d.length <= 165, "a title and a line a search shows whole", [t.length, d.length]);
    ok((p.html.match(/<h1[\s>]/g) ?? []).length === 1, "one heading");
    ok(to.every((x) => p.links.includes(x)), `a plain link to ${to.join(" and ")}`, p.links);
    if (at !== "/about" && at !== "/privacy") {
      const pic = new URL(p.meta("og:image") ?? "/none", LIVE);
      const r = await fetch(new URL(pic.pathname + pic.search, site));
      ok(r.ok && /^image\//.test(r.headers.get("content-type") ?? "") && p.meta("og:title") && p.meta("og:description"), "a link to it has words and a picture, and the picture's there", [r.status, pic.pathname]);
      let kinds = null;
      try {
        kinds = p.data.flatMap((x) => ((o) => o["@graph"] ?? [o])(JSON.parse(x))).map((x) => x["@type"]);
      } catch {}
      ok(kinds?.length, "it says what it is, in a search engine's own words", kinds);
    }
    if (!BUILT) ok(mapped.includes(at), "it's in the sitemap", mapped);
    words.push(t, d);
  }
  console.log("");
  ok(new Set(words).size === words.length, "no two of them say the same");
  if (!BUILT) ok(mapped.every((m) => FOUND.some((f) => f.at === m)), "nothing else is in the sitemap", mapped);

  console.log("\nNever to be listed:");
  for (const [at, what] of HIDDEN.filter(([a]) => !BUILT || (IN_BUILT.test(a) && !/^\/a/i.test(a) && a !== "/home"))) {
    const p = await ask(site, at);
    // Sent on to sign in, or gone: either way it's that answer that says it. Behind robots.txt nobody's told, but it's nobody's code either (Home).
    const gone = p.status >= 400 && p.status < 500;
    ok(gone || p.noindex, `${at.padEnd(30)}${what}${gone ? ` (${p.status})` : ""}${p.at !== at ? `, sent to ${p.at.split("?")[0]}` : ""}`, [p.status, p.at, p.title]);
    if (!/^\/home/.test(at)) ok(mayAsk(at), `${" ".repeat(30)}and it may be asked, so that's read`, barred);
  }
  if (site === LIVE) {
    const r = await fetch("https://room.gameyourshow.com/look/KQRM", { headers: { "user-agent": AS } });
    ok(r.status === 403, "the rooms' own address tells a search engine nothing", r.status);
  }
  await served?.close();
  console.log(bad ? `\n${bad} wrong` : "\nall as it should be");
  process.exitCode = bad ? 1 : 0;
})();
