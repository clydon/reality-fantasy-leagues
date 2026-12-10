// Reddit's thread finder and a pasted link, against the real Reddit (the user, 2026-12-09: the E12 thread was missed; BACKLOG: pasted
// threads). Needs REDDIT_CLIENT_ID in .env.local and network; no database (nothing here keeps a row). Read-only: it asks Reddit only.
//   npx tsx scripts/dev-test/reddit-pick-check.ts [--sub=survivor] [--n=12] [--air=2026-12-10T01:00:00Z] [--link=<a thread link>]
// Prints the episode thread the finder picks (search + front page) and what each link form resolves to.
import { config } from "dotenv";
config({ path: ".env.local" });

const arg = (k: string, d: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;

async function main() {
  const r = await import("../../src/lib/server/reddit");
  const sub = arg("sub", "survivor");
  const n = Number(arg("n", "12"));
  const air = Date.parse(arg("air", "2026-12-10T01:00:00Z"));
  const found = await r.findEpisodeThread(sub, air, n);
  console.log("finder:", found ? `${found.sub} ${found.id} ${found.title}` : "none");
  const id = found?.id ?? "1yh5oq1";
  const forms = [
    arg("link", ""),
    `https://www.reddit.com/r/${sub}/comments/${id}/whatever/`,
    `old.reddit.com/r/${sub}/comments/${id}`,
    `https://redd.it/${id}`,
    `https://www.reddit.com/comments/${id}`,
    // An app share link (the one pasted 2026-12-09, E12's thread): resolved through the API host.
    "https://www.reddit.com/r/survivor/s/Kz5ty2yLDS",
    "https://example.com/r/x/comments/abc123",
    "not a link",
  ].filter(Boolean);
  for (const f of forms) console.log("link:", f, "->", await r.threadIdOf(f));
  const t = await r.threadById(id);
  console.log("byId:", t ? `${t.sub} ${t.title} posted ${new Date(t.at).toISOString()}` : "none");
  console.log("byId missing:", await r.threadById("zzzzzzz9"));
  const merged = r.withPicks([{ sub: "SurvivorUncensored", id: "x1", title: "t", url: "u" }], [found, null]);
  console.log("withPicks:", merged.map((m) => `${m.sub}${m.pasted ? " (pasted)" : ""}`).join(", "));
  console.log("gameKey:", r.gameKey("football/nfl", ["pit", "DEN"], Date.parse("2026-12-07T18:00:00Z")), "=", r.gameKey("football/nfl", ["DEN", "PIT"], Date.parse("2026-12-07T18:00:10Z")));
  process.exit(0);
}
main().catch((e) => (console.error(e), process.exit(1)));
