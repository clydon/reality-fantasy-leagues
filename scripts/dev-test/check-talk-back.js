/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: the way back from Talk's first part (db/talk-back.js, scripts/server/talk-back.sh), tried on a throwaway copy of production. The release
// before is asked for every show's Chat and watch along by everybody on a couch: without the script it lists the watch along's lines in Chat; with
// it, none, and its watch along has them, one said since among them. Then up again (0510_watch_lines.after.sql, as a deploy runs it): this
// code answers as it did, and a line taken back meanwhile is gone. Counts only: nothing anybody said, nor who they are, is printed or kept.
//
//   node scripts/restore-leagues.js <backup> --into=restore_talk_<name>
//   git archive <the release before> src db | tar -x -C .ui-atlas/before55
//   node scripts/dev-test/check-talk-back.js --db=restore_talk_<name> [--before=.ui-atlas/before55]
//
// No server (in-process.js); pushes caught, outside services blanked. Drop the copy after.
const path = require("path");
const crypto = require("crypto");
const { fork } = require("child_process");

const opt = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || `--${k}=${d}`).slice(k.length + 3);
const DB = opt("db", "");
if (!/^restore_talk_\w+$/.test(DB)) throw new Error("--db must be a throwaway copy named restore_talk_<name>");
require("dotenv").config({ path: ".env.local", quiet: true });
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) throw new Error("a local database only");
url.pathname = `/${DB}`;
process.env.AUTH_DATABASE_URL = url.toString();
for (const k of Object.keys(process.env)) if (/ANTHROPIC|OPENAI|GEMINI|LLM_BROWSER|TMDB|KLIPY|GIPHY|REDDIT|RESEND|CRON_SECRET|VERCEL_OIDC|OLLAMA/.test(k)) process.env[k] = "";

const NIGHT = "said_in IN ('watch', 'note')";
const { Pool } = require("pg");

/** What each is answered, by the ids in it alone: `chat` and `along`, everybody's, on every show their couch has said anything on, all of it seen;
 *  and with `takeBack`, that line taken back by who said it, first. */
async function answers({ takeBack }) {
  const { app } = require("./in-process");
  const real = global.fetch;
  global.fetch = (u, ...a) => (/^https?:\/\/(localhost|127\.0\.0\.1)/.test(String(u?.url ?? u)) ? real(u, ...a) : Promise.reject(new Error("nothing outside")));
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const q = (sql, v) => pool.query(sql, v).then((r) => r.rows);
  const a = app();
  const as = async (id) => {
    const token = crypto.randomBytes(24).toString("base64url");
    await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '3 hours', now(), now())`, [crypto.randomUUID(), token, id]);
    const cookie = `better-auth.session_token=${encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`)}; gys_tour=off`;
    return (method, p) => a.ask(method, p, undefined, { cookie });
  };
  if (takeBack) {
    const r = await (await as(takeBack.user))("DELETE", `/api/seasons/${takeBack.season}/watch/${takeBack.episode}/${takeBack.id}`);
    if (r.status !== 200) throw new Error(`not taken back: ${r.status}`);
  }
  const out = { chat: [], along: [] };
  const nights = await q(`SELECT DISTINCT couch_id, season_id, episode FROM (SELECT couch_id, season_id, episode FROM watch_reactions UNION SELECT couch_id, season_id, episode FROM chat_messages WHERE ${NIGHT}) x WHERE couch_id IS NOT NULL ORDER BY 1, 2, 3`);
  for (const { user_id, couch_id } of await q("SELECT user_id, couch_id FROM couch_members ORDER BY 1, 2")) {
    const mine = nights.filter((n) => n.couch_id === couch_id);
    if (!mine.length) continue;
    const me = await as(user_id);
    for (const s of new Set(mine.map((n) => n.season_id))) out.chat.push((await me("GET", `/api/seasons/${s}/chat?couch=${couch_id}`)).json?.messages?.map((m) => m.id) ?? []);
    for (const n of mine) for (const at of [0, 30, 60, 300]) out.along.push((await me("GET", `/api/seasons/${n.season_id}/watch/${n.episode}?couch=${couch_id}&at=${at * 60000}&since=-1&open=1`)).json?.reactions?.map((m) => m.id) ?? []);
  }
  await a.close();
  await pool.end();
  return out;
}

if (process.send)
  process.once("message", (o) =>
    answers(o).then(
      (out) => process.send(out, () => process.exit(0)),
      (e) => (console.error(e), process.exit(1))
    )
  );
else {
  const ask = (root, o = {}) =>
    new Promise((done, no) => {
      const child = fork(__filename, process.argv.slice(2), { env: { ...process.env, IN_PROCESS_ROOT: root }, stdio: ["ignore", "ignore", "inherit", "ipc"] });
      let got = null;
      child.on("message", (m) => (got = m));
      child.on("exit", (code) => (got && code === 0 ? done(got) : no(new Error(`stopped (${code})`))));
      child.send(o);
    });
  let failed = 0;
  const check = (ok, what, got) => {
    console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || got === undefined ? "" : `  (${JSON.stringify(got).slice(0, 300)})`}`);
    if (!ok) failed++;
  };
  (async () => {
    const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
    const q = (sql, v) => pool.query(sql, v).then((r) => r.rows);
    const { back } = require("../../db/talk-back");
    const { migrate } = require("../../db/migrate");
    const before = path.resolve(opt("before", ".ui-atlas/before55"));
    const ours = [];
    try {
      // Everybody's seen everything, so nothing's held for a reason of its own.
      await q("UPDATE show_follows SET seen_through = 1000 WHERE season_id IN (SELECT DISTINCT season_id FROM watch_reactions)");
      // One said on this release, never in the old table: a comment and a GIF.
      const [l] = await q(`SELECT season_id, couch_id, episode, user_id FROM chat_messages WHERE ${NIGHT} AND couch_id IS NOT NULL ORDER BY id LIMIT 1`);
      const say = async (gif) =>
        (await q("INSERT INTO chat_messages (season_id, couch_id, episode, at_ms, user_id, author_name, type, text, gif, author_seen, said_in) VALUES ($1, $2, $3, 1000, $4, 'zt', 'message', $5, $6, $3, 'watch') RETURNING id", [l.season_id, l.couch_id, l.episode, l.user_id, gif ? "GIF" : "zt since", gif ? JSON.stringify({ id: "zt", url: "https://static.klipy.com/zt.gif", w: 1, h: 1, title: "zt" }) : null]))[0].id;
      const [since, gif] = [await say(false), await say(true)];
      ours.push(since, gif);
      // One that's on no couch here, though its old row says one: said watching privately, by somebody who doesn't any more.
      const [kept] = await q(`SELECT id FROM chat_messages WHERE ${NIGHT} AND couch_id IS NOT NULL AND author_name <> 'zt' ORDER BY id DESC LIMIT 1`);
      const [{ couch_id: onCouch }] = await q("SELECT couch_id FROM watch_reactions WHERE id = $1", [kept.id]);
      await q("UPDATE chat_messages SET couch_id = NULL WHERE id = $1", [kept.id]);
      const ids = new Set((await q(`SELECT id FROM chat_messages WHERE ${NIGHT}`)).map((r) => r.id));
      const listed = (a) => new Set(a.chat.flat().filter((x) => ids.has(x))).size;
      const now = await ask("");
      check(listed(now) === 0 && now.along.flat().includes(since), "this release: none of them in Chat, all of them in the watch along", listed(now));
      const bare = await ask(before);
      check(bare.along.flat().includes(kept.id), "(and its watch along plays everybody one that's its writer's alone)");
      check(listed(bare) > 0, `the release before, with nothing done: ${listed(bare)} of ${ids.size} are listed in Chat (which is why there's a script)`);

      const n = await back(pool);
      check(n.away === ids.size && n.copied === 2, `the script: ${n.away} put away, the 2 said since copied to the old table`, n);
      const again = await back(pool);
      check(again.away === 0 && again.copied === 0, "run again, it does nothing more", again);
      const gone = await ask(before, { takeBack: { id: gif, user: l.user_id, season: l.season_id, episode: l.episode } });
      check(listed(gone) === 0, "the release before, after it: none in Chat", listed(gone));
      check(!gone.along.flat().includes(kept.id), "nor is that one heard on a couch");
      check(gone.along.flat().includes(since) && !gone.along.flat().includes(gif), "and its watch along has what was said since, and not the one taken back there");
      check(gone.chat.reduce((k, x) => k + x.length, 0) === now.chat.reduce((k, x) => k + x.length, 0), "with everything else in Chat as it was");

      await q("INSERT INTO chat_messages (league_id, user_id, author_name, type, text) SELECT g.id, $2, 'zt-55', 'message', 'zt meanwhile' FROM leagues g JOIN shows s ON s.slug = g.settings->>'showId' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = g.settings->>'wikiSeason' WHERE g.couch_id = $1 AND s.kind <> 'sport' LIMIT 1", [l.couch_id, l.user_id]);
      await migrate(pool, { before: true });
      // (What was typed in the release before's Chat, knowing no episode, is given one.)
      const [{ placed }] = await q("SELECT count(*)::int AS placed FROM chat_messages WHERE author_name = 'zt-55' AND episode IS NOT NULL AND couch_id IS NOT NULL");
      check(placed === 1, "and a line typed in Chat meanwhile knows its place", placed);
      const [{ away }] = await q(`SELECT count(*)::int AS away FROM chat_messages WHERE ${NIGHT} AND type = 'system'`);
      check(away === ids.size, "up again: still put away till the switch", away);
      await migrate(pool);
      await q("DELETE FROM chat_messages WHERE author_name = 'zt-55'");
      const up = await ask("");
      const without = (a) => JSON.stringify(a).replaceAll(`"${gif}",`, "").replaceAll(`,"${gif}"`, "").replaceAll(`"${gif}"`, "");
      await q("UPDATE watch_reactions SET couch_id = $2 WHERE id = $1", [kept.id, onCouch]);
      check((await q("SELECT couch_id FROM chat_messages WHERE id = $1", [kept.id]))[0].couch_id === null, "up again, that one's still its writer's alone");
      check(without(up) === without(now) && !up.along.flat().includes(gif), "then this release answers as it did, but for the one taken back", ["chat", "along"].map((k) => up[k].map((x, i) => [i, x.length, now[k][i].length]).filter(([, a, b]) => a !== b).slice(0, 6)));
    } finally {
      // Both tables: a line put away is in the old one too, and would come back with the next copy.
      await q("DELETE FROM watch_reactions WHERE id = ANY($1::uuid[])", [ours]).catch(() => {});
      await q("DELETE FROM chat_messages WHERE author_name LIKE 'zt%' OR id = ANY($1::uuid[])", [ours]).catch(() => {});
      await pool.end();
    }
    console.log(failed ? `\n${failed} failed` : "\nThere's a way back.");
    process.exit(failed ? 1 : 0);
  })().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
