// The watch along's Reddit thread finder over real show episodes (the user, 2026-12-20: "find reddit threads better. For instance,
// traitors Australia isn't always found"). Read-only against the real Reddit with the app's own app-only token (REDDIT_CLIENT_ID in
// .env.local); no database, nothing kept, nothing posted. Each case is a show episode as the app has it (its name, its listing's
// country, the season's number and name, the episode's airtime from the schedule) and, when it's been checked by eye on Reddit, the
// thread it should find (`expect`: an id; null: none should be found, e.g. a show whose only threads are post-episode ones).
//   npx tsx scripts/dev-test/reddit-finder-check.ts [--only=<text in a case's name>] [--json]
// Prints each case: found (the right thread), wrong (another thread), missed (none, where one exists), none (rightly none), or
// unchecked (no `expect`: what it found, to look at). Big Brother's threads go by date, The Amazing Race's finale says "Finale", The
// Challenge's schedule keeps noon for a 3 AM drop (the thread's own time is used): each case says what it covers. Exits 1 on any wrong or missed. About three Reddit asks a subreddit a case
// (two searches, and the front page near airtime), plus one a show without a desk subreddit (its subreddits found by name).
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

type Case = {
  name: string;
  show: string;
  country: string | null;
  season: number | null;
  seasonName?: string;
  n: number;
  air: string;
  network?: string;
  finale?: boolean;
  tz?: string;
  /** The desk's subreddits as typed there; none: found by the show's name, as the app does. */
  desk?: string;
  expect?: string | null;
  why?: string;
};

export const CASES: Case[] = [
  // The Traitors Australia: its threads are in the format's shared r/TheTraitors, beside New Zealand's S03E02 and the USA's Episode 2.
  { name: "Traitors AU S3 E2 (desk empty)", show: "The Traitors", country: "AU", season: 3, n: 2, air: "2026-08-05T09:30Z", expect: "1vg27qc" },
  { name: "Traitors AU S3 E2 (desk TheTraitors)", show: "The Traitors", country: "AU", season: 3, n: 2, air: "2026-08-05T09:30Z", desk: "TheTraitors", expect: "1vg27qc" },
  { name: "Traitors AU S3 E3", show: "The Traitors", country: "AU", season: 3, n: 3, air: "2026-08-11T09:30Z", expect: "1vlcepz" },
  { name: "Traitors AU S3 E11", show: "The Traitors", country: "AU", season: 3, n: 11, air: "2026-09-08T09:30Z", expect: "1wajazb" },
  { name: "Traitors AU S3 E12 (finale)", show: "The Traitors", country: "AU", season: 3, n: 12, air: "2026-09-09T09:30Z", expect: "1wbgh2u" },
  // The USA's: "The Traitors (USA) New Blood Episode 2 ... Discussion Thread"; a double episode's "Episodes 11 + 12 [FINALE]" thread is
  // post-episode only, so none (a post-episode thread's comments are from people who've seen the end: never in a watch along).
  { name: "Traitors US S5 E2 (New Blood)", show: "The Traitors", country: "US", season: 5, seasonName: "New Blood", n: 2, air: "2026-09-18T01:00Z", expect: "1wjbwi2" },
  { name: "Traitors US S5 E12 (finale)", show: "The Traitors", country: "US", season: 5, seasonName: "New Blood", n: 12, air: "2026-11-20T02:00Z", expect: "1y0rd1r" },
  // Survivor: an Eastern and a Pacific thread a night; the one nearest the app's (Eastern) airtime.
  { name: "Survivor 51 E12", show: "Survivor", country: "US", season: 51, n: 12, air: "2026-12-10T01:00Z", desk: "survivor", expect: "1yh5oq1" },
  { name: "Survivor 51 E12 (desk empty)", show: "Survivor", country: "US", season: 51, n: 12, air: "2026-12-10T01:00Z", expect: "1yh5oq1" },
  { name: "Survivor 51 E8", show: "Survivor", country: "US", season: 51, n: 8, air: "2026-11-12T01:00Z", desk: "survivor", expect: "1xtytso" },
  { name: "Big Brother 28 E3", show: "Big Brother", country: "US", season: 28, seasonName: "Time Trip", n: 3, air: "2026-07-16T00:00Z", tz: "America/New_York", network: "CBS", expect: "1uxm3f7" },
  { name: "Big Brother 28 E35", show: "Big Brother", country: "US", season: 28, seasonName: "Time Trip", n: 35, air: "2026-09-28T02:15Z", tz: "America/New_York", network: "CBS", expect: "1wryzii" },
  { name: "Amazing Race 39 E2", show: "The Amazing Race", country: "US", season: 39, n: 2, air: "2026-10-02T01:30Z", network: "CBS", expect: "1wvh3z7" },
  { name: "Amazing Race 39 E12", show: "The Amazing Race", country: "US", season: 39, n: 12, air: "2026-12-10T02:30Z", finale: true, network: "CBS", expect: "1yh7pcz" },
  { name: "Below Deck 13 E10", show: "Below Deck", country: "US", season: 13, n: 10, air: "2026-12-15T01:00Z", expect: "1yl036t" },
  { name: "The Challenge 42 E13", show: "The Challenge", country: null, season: 42, seasonName: "Cutthroat", n: 13, air: "2026-10-21T12:00Z", network: "MTV", why: "the schedule keeps noon; the thread is the 3 AM drop's", expect: "1xbg6yp" },
  // Rightly none: another season's number, an edition with no thread, an episode not yet aired.
  { name: "Traitors AU S4 E2 (no such season yet)", show: "The Traitors", country: "AU", season: 4, n: 2, air: "2026-08-05T09:30Z", expect: null },
  { name: "Traitors NZ S3 E2 (another edition's)", show: "The Traitors", country: "NZ", season: 3, n: 2, air: "2026-08-05T09:30Z", desk: "TheTraitors", expect: null },
  { name: "Survivor 51 E14 (not aired)", show: "Survivor", country: "US", season: 51, n: 14, air: "2026-12-24T01:00Z", desk: "survivor", expect: null },
];

const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}`))?.split("=")[1] ?? (process.argv.includes(`--${k}`) ? "" : undefined);

async function main() {
  const r = await import("../../src/lib/server/reddit");
  const only = arg("only");
  const rows: { name: string; verdict: string; subs: string[]; got: string | null; title: string | null; why?: string }[] = [];
  for (const c of CASES.filter((x) => !only || x.name.toLowerCase().includes(only.toLowerCase()))) {
    const airAt = Date.parse(c.air);
    const subs = c.desk ? r.subsOf(c.desk) : await r.subredditsFor(c.show, c.country, undefined, c.network);
    const ask = { n: c.n, airAt, season: c.season, show: c.show, country: c.country, names: c.seasonName ?? "", finale: c.finale, tz: c.tz };
    const found = (await Promise.all(subs.map((s) => r.findEpisodeThread(s, ask)))).filter((t): t is NonNullable<typeof t> => !!t);
    const got = found[0] ?? null;
    const ids = found.map((t) => t.id);
    const verdict =
      c.expect === undefined ? (got ? "unchecked" : "none?") : c.expect === null ? (got ? "wrong" : "none") : ids.includes(c.expect) ? "found" : got ? "wrong" : "missed";
    rows.push({ name: c.name, verdict, subs, got: ids.join(",") || null, title: found.map((t) => `r/${t.sub}: ${t.title}`).join(" | ") || null, why: c.why });
  }
  if (arg("json") !== undefined) console.log(JSON.stringify(rows, null, 2));
  else
    for (const x of rows)
      console.log(`${x.verdict.padEnd(9)} ${x.name.padEnd(40)} ${x.subs.map((s) => `r/${s}`).join(",").padEnd(36)} ${x.got ?? "-"}  ${x.title ?? ""}`);
  const bad = rows.filter((x) => x.verdict === "wrong" || x.verdict === "missed");
  console.log(`\n${rows.length} cases: ${rows.filter((x) => x.verdict === "found").length} found, ${rows.filter((x) => x.verdict === "none").length} rightly none, ${bad.length} wrong or missed, ${rows.filter((x) => x.verdict === "unchecked" || x.verdict === "none?").length} unchecked`);
  process.exit(bad.length ? 1 : 0);
}
main().catch((e) => (console.error(e), process.exit(1)));
