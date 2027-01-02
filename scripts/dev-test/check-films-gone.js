// Dev-only: somebody in a game of Out of a hat deletes their account (src/lib/server/gone.ts), before the show, while it's on and once it's over: somebody who plays, and whoever runs the game. The ballot and the
// show's games are read as everybody else has them, before and after: it opens for all of them, with their films, points and winners as they were; whoever left keeps their place, by the name they played under, in both tables, and no film is anybody's who
// isn't there; pressing Deal again moves nothing, and somebody who joins after is still dealt films of their own.
//
//   DB=<a throwaway copy with ballot-copy.js's ceremony in it> node scripts/dev-test/check-films-gone.js --season=<id> [--people=5] [--given=12: and this many of them in by the end, the rest still to come] [--when=over]
//
// Its people and games are ballot-copy.js's (zt_bal_), made afresh for each and taken away at the end. Prints PASS/FAIL; exit 1 on any.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const path = require("path");
const { execFileSync } = require("child_process");
const { Pool } = require("pg");

const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `=${d}`).split("=").slice(1).join("=");
const url = new URL(process.env.DB || "postgres://none");
if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname) || !/^\/(restore_small_|zt_)/.test(url.pathname)) throw new Error("check-films-gone is for a throwaway copy on this machine");
process.env.AUTH_DATABASE_URL = url.toString();
for (const k of ["ANTHROPIC_API_KEY", "GEMINI_API_KEY", "OPENAI_API_KEY", "XAI_API_KEY", "LLM_BROWSER_API_URL", "VAPID_PRIVATE_KEY", "RESEND_API_KEY"]) process.env[k] = "";
globalThis.__afterPending = [];
const root = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src"), "@db": path.join(root, "db"), "next/server": path.join(__dirname, "next-after-stub.js") } });
const lib = (p) => jiti(path.join(root, "src", p));
const pool = new Pool({ connectionString: url.toString() });
const q = async (s, p) => (await pool.query(s, p)).rows;
const season = arg("season");
const copy = (...args) => execFileSync(process.execPath, [path.join(__dirname, "ballot-copy.js"), args[0], `--season=${season}`, ...args.slice(1)], { env: process.env, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim().split("\n").pop();

let failures = 0;
const check = (ok, what, detail) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail !== undefined ? `\n        ${JSON.stringify(detail).slice(0, 900)}` : ""}`);
  if (!ok) failures++;
};

async function one(when, leaver) {
  const say = `${{ before: "before the show", on: "while it's on", over: "once it's over" }[when]}, ${leaver === "zt_bal_you" ? "whoever runs it" : "somebody who plays"}`;
  const { ballotPage, ballotBeside, dealHands } = lib("lib/server/ballot.ts");
  const { seasonGames } = lib("lib/server/season-games.ts");
  const gone = lib("lib/server/gone.ts");
  copy("down");
  copy("night", "--at=before");
  const { leagueId, couch } = JSON.parse(copy("game", `--people=${arg("people", "5")}`, "--way=hat", "--dealt=1"));
  copy("night", `--at=${when}`, ...(when === "on" ? ["--given=12"] : when === "over" && arg("given") ? [`--given=${arg("given")}`] : []));
  if (when !== "before") copy("told");
  const users = (await q(`SELECT u.id, u.name, u.username, u.email FROM "user" u JOIN league_memberships m ON m.user_id = u.id WHERE m.league_id = $1 ORDER BY u.id`, [leagueId]));
  const left = users.find((u) => u.id === leaver), rest = users.filter((u) => u.id !== leaver);
  const read = async () => {
    const out = {};
    for (const u of rest) {
      const b = await ballotPage(u, season, leagueId);
      const g = (await seasonGames(u, season, couch)).games.find((x) => x.leagueId === leagueId);
      out[u.id] = { b, g };
    }
    return out;
  };
  const before = await read();
  const seatOf = Object.fromEntries(before[rest[0].id].b.people.map((p) => [p.userId, p.id]));
  await gone.deleteFor(left, null);
  let after;
  try { after = await read(); } catch (e) { return check(false, `${say}: the game opens for everybody else`, e.stack.split("\n").slice(0, 3)); }
  check(rest.length === Number(arg("people", "5")) - 1 && Object.values(after).every((x) => x.b && x.g), `${say}: the game opens for the other ${rest.length}, and is on the show's page`);
  const mine = (x) => ({
    hands: Object.fromEntries(Object.entries(x.b.films.hands).sort()),
    points: Object.fromEntries(x.b.people.map((p) => [p.id, [p.name, p.points, p.right, p.place]]).sort()),
    won: x.b.awards.map((a) => [a.key, a.won?.winners ?? null]),
  });
  const off = rest.filter((u) => JSON.stringify(mine(before[u.id])) !== JSON.stringify(mine(after[u.id])));
  check(!off.length, `${say}: everybody's films, points, places and winners are as they were, whoever left's too, by their name`, off.length && [mine(before[off[0].id]), mine(after[off[0].id])]);
  const x = after[rest[0].id], people = new Set(x.b.people.map((p) => p.id));
  const inBallot = people.has(seatOf[leaver]), inTable = (x.g.table ?? []).some((r) => r.playerId === seatOf[leaver]);
  check(Object.keys(x.b.films.hands).every((k) => people.has(k)), `${say}: no film is anybody's who isn't there`, [Object.keys(x.b.films.hands), [...people]]);
  check(inBallot && inTable, `${say}: whoever left is ${inBallot ? "on the ballot's table" : "off the ballot's table"} and ${inTable ? "on the show's" : "off the show's"}`, x.g.table);
  const places = Object.fromEntries((x.g.table ?? []).map((r) => [r.playerId, r.place ?? r.rank])), ours = Object.fromEntries(x.b.people.map((p) => [p.id, p.place]));
  if (when === "over") check(x.b.people.every((p) => p.place === null || places[p.id] === undefined || places[p.id] === p.place), `${say}: both tables have everybody in the same place`, [ours, places]);
  const b = await ballotBeside(rest[0], season, leagueId, x.b.people.find((p) => !p.you).id).then(() => null, (e) => e.message);
  check(b === null, `${say}: two of them can be seen side by side`, b);
  const again = await dealHands(rest[0], season, leagueId).catch((e) => ({ dealt: 0, said: e.message }));
  const next = await ballotPage(rest[0], season, leagueId);
  check(again.dealt === 0 && JSON.stringify(next.films.hands) === JSON.stringify(x.b.films.hands), `${say}: pressing Deal again deals nobody anything`, again);
  if (when === "before") {
    await q(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", approved, "createdAt", "updatedAt") VALUES ('zt_bal_new', 'Nell', 'zt_bal_new@example.com', true, 'zt_bal_new', 'zt_bal_new', true, now(), now())`);
    await q("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, 'zt_bal_new', 'member')", [couch]);
    const nell = { id: "zt_bal_new", name: "Nell", username: "zt_bal_new" };
    await lib("lib/server/couch-joins.ts").joinGame(nell, couch, leagueId, {}, { quiet: true });
    while (globalThis.__afterPending.length) await globalThis.__afterPending.shift();
    const hers = await ballotPage(nell, season, leagueId), me = hers.people.find((p) => p.you);
    check(!!me && hers.films.hands[me.id]?.length > 0 && hers.people.length === users.length + 1, `${say}: somebody who joins after has ${hers.films.hands[me?.id]?.length ?? 0} films`, hers.films.hands);
  }
}

(async () => {
  for (const when of arg("when", "before,on,over").split(",")) for (const who of ["zt_bal_kim", "zt_bal_you"]) await one(when, who).catch((e) => check(false, `${when}, ${who}`, e.stack.split("\n").slice(0, 4)));
  copy("down");
  await q("DELETE FROM admin_changes WHERE entity_id LIKE 'zt\\_bal%'");
  await pool.end();
  console.log(failures ? `\n${failures} FAILED` : "\nall good");
  process.exit(failures ? 1 : 0);
})();
