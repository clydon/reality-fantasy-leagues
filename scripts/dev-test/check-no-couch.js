/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: somebody on no couch is refused nothing (src/lib/server/start-game.ts, start-spec.ts, couches.ts ownCouch). A new account watches one show, and every read its pages make
// with no couch answers; then Start a game's page of the show answers for just them, a game started from it is on a couch of their own, taken back and started again it's on the same one,
// and two starts at once make one couch. No server and no browser: in-process.js.
//
//   AUTH_DATABASE_URL=<a local copy with shows in it> node scripts/dev-test/check-no-couch.js [--season=<id>,<id>]     (none: the newest on now, and the newest that's over, of the games there)
// Its account is zt_fh_*; it and what it made are taken out after. Exit 1 on a failure.
// Nothing here asks the bot, or anything that's paid for, or sends a letter.
for (const k of ["LLM_BROWSER_API_URL", "LLM_BROWSER_API_KEY", "ANTHROPIC_API_KEY", "OPENAI_KEY", "RESEND_API_KEY"]) process.env[k] = "";
const { app: make } = require("./in-process");
const { Pool } = require("pg");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
const G = ((m) => m.default ?? m)(jiti("../../src/lib/game/start-gallery/index.js"));
const arg = (k, d = null) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
let bad = 0;
const ok = (is, what, saw = "") => {
  if (!is) bad++;
  console.log(`${is ? "  ok  " : "  NO  "}${what}${is || saw === "" ? "" : `: ${typeof saw === "string" ? saw.slice(0, 300) : JSON.stringify(saw)?.slice(0, 300)}`}`);
};
const PASS = "zt-pass-12345";

(async () => {
  const app = make({ whole: true });
  const name = `zt_fh_${Math.random().toString(36).slice(2, 7)}`;
  const { rows: seasons } = await pool.query(
    arg("season")
      ? { text: "SELECT ss.id, s.name, ss.season_number AS n, ss.status FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = ANY($1::uuid[])", values: [arg("season").split(",")] }
      : `SELECT DISTINCT ON (ss.status) ss.id, s.name, ss.season_number AS n, ss.status FROM show_seasons ss JOIN shows s ON s.id = ss.show_id
          WHERE s.set_up_at IS NOT NULL AND s.kind = 'competition' AND ss.status IN ('airing', 'completed') AND EXISTS (SELECT 1 FROM season_cast c WHERE c.season_id = ss.id) ORDER BY ss.status, ss.premiere_date DESC`
  );
  // As better-auth makes one, by its own hash: a row each for the account and its password.
  const { hashPassword } = await import("better-auth/crypto");
  const id = `zt-${name}`;
  await pool.query('INSERT INTO "user" (id, name, email, "emailVerified", "createdAt", "updatedAt", username, "displayUsername", approved) VALUES ($1, $2, $3, false, now(), now(), $4, $2, true)', [id, "Robin", `${name}@no-email.invalid`, name]);
  await pool.query('INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") VALUES ($1, $2, \'credential\', $2, $3, now(), now())', [`${id}-a`, id, await hashPassword(PASS)]);
  const couches = async () => (await pool.query("SELECT c.id, c.name FROM couch_members m JOIN couches c ON c.id = m.couch_id WHERE m.user_id = $1", [id])).rows;
  try {
    const me = await app.signIn(name, PASS);
    for (const s of seasons) {
      console.log(`\n${s.name} ${s.n}, ${s.status}`);
      const at = `/api/seasons/${s.id}`;
      ok((await me("PUT", `/api/me/follows/${s.id}`, { following: true, seenThrough: 0 })).status === 200, "followed");
      const reads = ["/api/me/home", "/api/me/solo", "/api/catalog", "/api/me/profile", "/api/me/notifications", `${at}/space`, `${at}/games?running=1`, `${at}/episodes`, `${at}/stats`, `${at}/every-stat`, `${at}/how-it-works`, `${at}/waivers`, `${at}/draft`, `${at}/likes`, `${at}/trivia`, `${at}/watch`, `${at}/archive`, `${at}/story?ahead=1`, `${at}/counts?couch=`, `${at}/make`, `${at}/calls/1`, `${at}/bingo/1`, `${at}/start`, `${at}/start?wizard=1&start=here`];
      for (const r of reads) {
        const x = await me("GET", r);
        ok(x.status < 400, `GET ${r.replace(s.id, "…")}`, `${x.status} ${x.text}`);
      }
      const w = (await me("GET", `${at}/start?wizard=1&start=here`)).json;
      if (!w?.wizard) {
        ok(false, "there's a page to start from", w?.blocked ?? w);
        continue;
      }
      ok(w.couch.id === null && w.couch.members === 1 && w.wizard.page.ctx.couch === 1, "it's for just them", { couch: w.couch, ctx: w.wizard.page.ctx.couch });
      const pg = G.pageFacts ? G.pageFacts(w.wizard.page) : { ...w.wizard.page.ctx };
      const plays = G.galleryFor(pg, { from: w.from, to: null }).filter((v) => v.state === "plays");
      console.log(`      ${plays.length} kinds play by themselves: ${plays.map((v) => v.id).join(", ")}`);
      const base = G.BASES.find((b) => b.id === plays[0]?.id);
      if (!base) {
        ok(false, "a kind that plays alone");
        continue;
      }
      const spec = G.baseSpec(base, { from: w.from, to: null }, pg);
      const before = (await couches()).length;
      const start = (more = {}) => me("POST", `${at}/start`, { spec, name: base.name, tell: true, bots: G.botsFit(spec) ? 0 : 3, ...more });
      const one = await start();
      ok(one.status === 200 && !!one.json?.leagueId, `${base.name} started`, one.text);
      const mine = await couches();
      ok(mine.length === 1 && (before ? true : one.json?.couchId === mine[0].id), "on a couch of their own, which they're told of", { mine, said: one.json?.couchId });
      ok(/^Robin’s couch$/.test(mine[0]?.name ?? ""), "called theirs", mine[0]?.name);
      const page = await me("GET", `${at}/games?only=${one.json?.leagueId}&couch=${mine[0]?.id}`);
      ok(page.status === 200 && page.json?.games?.length === 1, "its page reads", `${page.status} ${page.text}`);
      const gone = await me("POST", `${at}/start`, { undo: one.json?.leagueId });
      ok(gone.status === 200, "taken back", gone.text);
      const [two, three] = await Promise.all([start(), start({ another: true, name: "A second" })]);
      ok(two.status === 200 && three.status === 200, "two at once, both started", [two.text, three.text]);
      ok((await couches()).length === 1, "and still the one couch", await couches());
    }
    await app.settled();
  } finally {
    const cs = (await couches()).map((c) => c.id);
    await pool.query("DELETE FROM leagues WHERE created_by = $1 OR couch_id = ANY($2::uuid[])", [id, cs]);
    await pool.query("DELETE FROM couches WHERE id = ANY($1::uuid[])", [cs]);
    await pool.query('DELETE FROM "user" WHERE id = $1', [id]);
  }
  console.log(bad ? `\n${bad} wrong` : "\nall right");
  process.exit(bad ? 1 : 0);
})().catch((e) => (console.error(e), process.exit(1)));
