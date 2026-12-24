/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: nobody is told what someone past them said or sent, on any route that returns a word or a GIF of the couch's (docs/PLAN-hub.md,
// slice 2; couch-talk.ts, chat-fold.ts, episode-gifs.ts), on the world hub-i-world.js has up at stage A3.
//   BASE=http://localhost:3035 node scripts/dev-test/check-couch-talk.js
// A word and a GIF of riley's, each with a phrase of its own, on an episode of The Traitors, Below Deck (while each is on) and The Challenge
// (over, at everyone's own pace). alex is put one behind it, at it and past it; riley hides where they are; riley watches it privately; alex
// is taken off the couch; riley is. Each time every route is read as alex and its whole answer searched for the phrases:
//   the hub's read, the show's chat (and its earlier messages), the episode's GIFs, the Episodes tab's, the show's own read, and Home's page.
// And a question asked from Home: it lands in the show's chat, whoever's behind it is told there's something and not what, and the hub's
// read says so of it too.
// Needs the app at BASE on the world's clock and a local database; writes to zt_hi_ people's rows only, and puts back what it changes. Exit 1
// on a failure.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");

const BASE = process.env.BASE || "http://localhost:3035";
const WORLD = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "hub-i", "world.json"), "utf8"));
const url = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(url)) throw new Error("a local database only");
if (WORLD.stage !== "A3") throw new Error("needs hub-i-world.js up --stage=A3");
const pool = new Pool({ connectionString: url });
const q = (sql, v) => pool.query(sql, v).then((r) => r.rows);
const { alex, riley, casey } = WORLD.users;
const couch = WORLD.couchId;

let failed = 0;
const check = (ok, what, got) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || got === undefined ? "" : `  (${JSON.stringify(got).slice(0, 400)})`}`);
  if (!ok) failed++;
};
async function signIn(who) {
  const res = await fetch(`${BASE}/api/auth/sign-in/username`, { method: "POST", headers: { "content-type": "application/json", origin: BASE }, body: JSON.stringify({ username: `zt_hi_${who}`, password: "zt-pass-12345" }) });
  const cookie = res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  if (!res.ok) throw new Error(`sign in ${who}: ${res.status}`);
  return async (p, body) => {
    const r = await fetch(`${BASE}${p}`, { method: body ? "POST" : "GET", headers: { cookie, origin: BASE, ...(body ? { "content-type": "application/json" } : {}) }, body: body && JSON.stringify(body) });
    const text = await r.text();
    return { status: r.status, text, json: (() => { try { return JSON.parse(text); } catch { return null; } })() };
  };
}

const GIF = (title) => JSON.stringify({ id: "7rj2ZgttvgomY", url: "https://media.giphy.com/media/7rj2ZgttvgomY/200w.gif", w: 200, h: 114, title });

(async () => {
  const get = await signIn("alex");
  const before = await q("SELECT * FROM show_follows WHERE user_id = ANY($1::text[])", [[alex, riley, casey]]);
  const gifs = await q("SELECT * FROM episode_gifs WHERE user_id = $1", [riley]);
  const made = [];
  const set = (who, key, n) => q("UPDATE show_follows SET seen_through = $3 WHERE user_id = $1 AND season_id = $2", [who, WORLD.seasons[key].seasonId, n]);
  try {
    for (const [key, n, marked] of [["the-traitors", 8, false], ["below-deck", 4, false], ["the-challenge", 12, true]]) {
      const id = WORLD.seasons[key].seasonId;
      const [WORD, PIC] = [`zqx word ${key}`, `zqx gif ${key}`];
      const air = (await q("SELECT number, air_at FROM season_episodes WHERE season_id = $1 AND number = ANY($2::int[]) ORDER BY number", [id, [n, n + 1]])).map((r) => r.air_at.getTime());
      made.push((await q("INSERT INTO chat_messages (couch_id, season_id, user_id, author_name, type, text, created_at, author_seen) VALUES ($1, $2, $3, 'Riley', 'message', $4, $5, $6) RETURNING id", [couch, id, riley, WORD, new Date(Math.min(air[0] + 3 * 3600_000, (air[1] ?? Infinity) - 60_000)), marked ? n : null]))[0].id);
      await q("INSERT INTO episode_gifs (user_id, season_id, episode, gif) VALUES ($1, $2, $3, $4) ON CONFLICT (user_id, season_id, episode) DO UPDATE SET gif = $4", [riley, id, n, GIF(PIC)]);
      await set(riley, key, Math.max(n, 9));
      const read = async () => {
        const hub = await get(`/api/couches/${couch}/hub`);
        const chat = await get(`/api/seasons/${id}/chat?couch=${couch}`);
        const last = chat.json?.messages?.at(-1);
        return {
          hub,
          chat,
          earlier: last ? await get(`/api/seasons/${id}/chat?couch=${couch}&before=${last.id}`) : chat,
          gif: await get(`/api/seasons/${id}/gifs/${n}?couch=${couch}`),
          episodes: await get(`/api/seasons/${id}/episodes?couch=${couch}`),
          space: await get(`/api/seasons/${id}/space?couch=${couch}`),
          page: await get("/home"),
        };
      };
      const leaks = (r) => Object.entries(r).filter(([, x]) => x.text.includes(WORD) || x.text.includes(PIC)).map(([k]) => k);
      const talk = (r) => ({ bits: r.hub.json.talk.bits.filter((b) => b.seasonId === id && b.userId === riley), waiting: r.hub.json.talk.waiting.filter((x) => x.seasonId === id && x.userId === riley) });

      await set(alex, key, n - 1);
      const behind = await read();
      check(behind.hub.status === 200 && !leaks(behind).length, `${key}: one behind it, no route says the word or shows the GIF`, leaks(behind));
      check(behind.gif.status === 403, "  the episode's GIFs are refused");
      check(talk(behind).waiting.some((x) => x.episode === n && !("n" in x)), "  the hub's read says something of riley's waits there, not how much", talk(behind));
      for (const [at, m] of [["at it", n], ["past it", n + 1]]) {
        await set(alex, key, m);
        const r = await read();
        const t = talk(r);
        const word = t.bits.find((b) => b.text === WORD) ?? t.bits.find((b) => b.text);
        check(r.chat.text.includes(WORD) && !!word && word.episode <= m, `  ${at}: the word, with its episode`, t);
        if (at === "at it") check(word.text === WORD && word.episode === n && t.bits.some((b) => b.gif?.title === PIC && b.episode === n), "    each the right one's", t);
        check(!t.waiting.some((x) => x.episode <= m), "    and nothing I've reached waits", t);
      }
      for (const [how, on, off] of [
        ["riley hides where they are", "UPDATE user_settings SET share_where = false WHERE user_id = $1", "UPDATE user_settings SET share_where = true WHERE user_id = $1"],
        ["riley watches it privately", `UPDATE show_follows SET private = true WHERE user_id = $1 AND season_id = '${id}'`, `UPDATE show_follows SET private = false WHERE user_id = $1 AND season_id = '${id}'`],
      ]) {
        await q(on, [riley]);
        await set(alex, key, n - 1);
        const r = await read();
        check(!leaks(r).length && !talk(r).waiting.length && !talk(r).bits.some((b) => b.episode != null), `  ${how}: behind, no word, and riley is at no episode`, { leaks: leaks(r), ...talk(r) });
        await set(alex, key, n);
        const seen = talk(await read());
        check(seen.bits.every((b) => b.episode == null && !b.gif) && !seen.waiting.length, "    level, riley's words without an episode, and no GIF of one", seen);
        await q(off, [riley]);
      }
    }

    // Asked from Home, as the page does it (data.ts postToCouch): on The Challenge, over, so it keeps how far alex was.
    const id = WORLD.seasons["the-challenge"].seasonId;
    await set(alex, "the-challenge", 14);
    const asked = await get(`/api/seasons/${id}/chat?couch=${couch}`, { text: "zqx Casey, what did you think of Episode 14?" });
    made.push(asked.json?.message?.id);
    check(asked.status === 200, "a question asked lands in the show's chat", asked.text);
    const was = (await q("SELECT seen_through FROM show_follows WHERE user_id = $1 AND season_id = $2", [casey, id]))[0].seen_through;
    const as = await signIn("casey");
    await set(casey, "the-challenge", 12);
    const [hub, chat] = [await as(`/api/couches/${couch}/hub`), await as(`/api/seasons/${id}/chat?couch=${couch}`)];
    check(!hub.text.includes("zqx Casey") && !chat.text.includes("zqx Casey") && hub.json.talk.waiting.some((x) => x.userId === alex && x.episode === 14), "whoever's behind it is told there's something, not what");
    await set(casey, "the-challenge", 14);
    check((await as(`/api/couches/${couch}/hub`)).json.talk.bits.some((b) => /^zqx Casey/.test(b.text ?? "") && b.episode === 14), "and there, they read it, with its episode");
    await set(casey, "the-challenge", was);

    // Asked on one that's on, a newer one out than either of them has seen: it says which episode it's about, so it reaches casey (the chat
    // keeps anything else said since then from her). In my own words from further on, it doesn't.
    const t = WORLD.seasons["the-traitors"].seasonId;
    await set(alex, "the-traitors", 9);
    for (const [text, about, sees] of [["Casey, what did you think of Episode 8?", 8, true], ["zqx Casey, the feast, wow", 8, false]]) {
      const r = await get(`/api/seasons/${t}/chat?couch=${couch}`, { text, about });
      made.push(r.json?.message?.id);
      const c = await as(`/api/seasons/${t}/chat?couch=${couch}`);
      check(r.status === 200 && c.text.includes(text) === sees, sees ? "a ready question about Episode 8 reaches casey there, though 9 is out" : "my own words from Episode 9 don't, whatever they say they're about");
    }
    await set(casey, "the-traitors", 7);
    check(!(await as(`/api/seasons/${t}/chat?couch=${couch}`)).text.includes("think of Episode 8"), "nor the question, one behind it");
    await set(casey, "the-traitors", 8);

    // Off the couch: the one who said it, then the one who reads.
    for (const [who, uid] of [["riley", riley], ["alex", alex]]) {
      const [row] = await q("DELETE FROM couch_members WHERE couch_id = $1 AND user_id = $2 RETURNING *", [couch, uid]);
      try {
        const [h, c, g] = [await get(`/api/couches/${couch}/hub`), await get(`/api/seasons/${id}/chat?couch=${couch}`), await get(`/api/seasons/${id}/gifs/12?couch=${couch}`)];
        if (who === "riley") check(h.status === 200 && !h.json.talk.bits.some((b) => b.userId === riley) && !h.json.talk.waiting.some((x) => x.userId === riley) && !g.text.includes("zqx"), "riley off the couch: nothing of riley's on Home, nor their GIFs");
        else check(h.status === 404 && c.status === 404 && g.status === 404, "alex off it: none of it is alex's to read", [h.status, c.status, g.status]);
      } finally {
        await q("INSERT INTO couch_members (couch_id, user_id, role, joined_at, via) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING", [row.couch_id, row.user_id, row.role, row.joined_at, row.via]);
      }
    }
  } finally {
    await q("DELETE FROM chat_messages WHERE id = ANY($1::uuid[])", [made.filter(Boolean)]);
    await q("DELETE FROM episode_gifs WHERE user_id = $1", [riley]);
    for (const g of gifs) await q("INSERT INTO episode_gifs (user_id, season_id, episode, gif, updated_at) VALUES ($1, $2, $3, $4, $5)", [g.user_id, g.season_id, g.episode, JSON.stringify(g.gif), g.updated_at]);
    // (Twice: a mark that moves on is timed by the database, 0497.)
    for (const f of [...before, ...before]) await q("UPDATE show_follows SET seen_through = $3, private = $4, seen_at = $5, updated_at = $6, finished_at = $7 WHERE user_id = $1 AND season_id = $2", [f.user_id, f.season_id, f.seen_through, f.private, f.seen_at, f.updated_at, f.finished_at]);
    await q("UPDATE user_settings SET share_where = true WHERE user_id = $1", [riley]);
    await pool.end();
  }
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
