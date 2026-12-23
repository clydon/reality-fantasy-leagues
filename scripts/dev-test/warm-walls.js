// Dev-only: the wall's replays made ahead after a release (src/lib/server/what-ifs.ts warmWalls), on a machine the size of the live one, as
// cold-wall.js has it: a built release in a container held to one slow core and the live server's memory, on a throwaway local copy whose kept
// cards another release made. Two servers in turn:
//   without   the warm-up of the cards alone (WHAT_IFS=off): the memory the app holds after it
//   ahead     both warm-ups: what's put down to make and for how many shows, that nothing's made till nobody has been here a while, how long each
//             takes, the most memory in use. Then somebody opens Home while one's being made: it stops (within two seconds), nothing's made while
//             they're about, their pages answer as quickly as without it, and it goes on once they've gone
//
//   node scripts/dev-test/warm-walls.js --tgz=<release> --db=restore_<name> [--slow=3.2] [--memory=865] [--port=3153] [--nobody=20] [--minutes=6] [--visits=3] [--asked=5]
//
// --quiet (with --asked): the server told WHAT_IFS=quiet, so what somebody asks for waits till they've gone.
// --asked=<n>: instead, the replays somebody asks for by opening Games (made whoever's about): Home opened n times while one's being played and n times
// in the rest between two, turn about, on one server. It fails if a replay costs Home more than a second.
//
// --nobody: how many seconds count as nobody here (five minutes, live). The copy wants its people's cards kept, by looks on the build before (cards on), or the
// cards' warm-up has nothing to do. It empties that copy's what_ifs and marks its cards as another engine's; its
// session goes at the end. Local copies only (restore_*). Prints times, sizes and counts, never a name. Needs Docker; stops only its own container.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const { execFileSync } = require("child_process");
const crypto = require("crypto");
const path = require("path");
const { Client } = require("pg");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? "").split("=").slice(1).join("=") || d;
const [TGZ, DB] = [arg("tgz", ""), arg("db", "")];
const [SLOW, MEMORY, PORT, NOBODY, MINUTES, VISITS, ASKED] = [["slow", 3.2], ["memory", 865], ["port", 3153], ["nobody", 20], ["minutes", 6], ["visits", 3], ["asked", 0]].map(([k, d]) => Number(arg(k, d)));
const QUIET = process.argv.includes("--quiet");
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!TGZ || !/^restore_\w+$/.test(DB) || !/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("--tgz and --db=restore_<name>, on this machine");
url.pathname = `/${DB}`;
const NAME = `gys-warm-${PORT}`;
const BASE = `http://127.0.0.1:${PORT}`;
const docker = (...a) => execFileSync("docker", a, { encoding: "utf8", env: { ...process.env, MSYS_NO_PATHCONV: "1" }, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 26 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const mid = (xs, q = 0.5) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(xs.length * q))];
const logs = () => execFileSync("docker", ["logs", NAME], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 1 << 26 });
/** (The name in brackets, so the look doesn't find itself.) MB in use by the container's own processes (what can't be given back), and whether a replay is being played. */
const now = () => {
  const said = docker("exec", NAME, "bash", "-c", "grep -E '^(anon) ' /sys/fs/cgroup/memory.stat | cut -d' ' -f2; cat /proc/[0-9]*/cmdline 2>/dev/null | tr '\\0' ' ' | grep -c 'what-if-ru[n].cjs' || true").trim().split("\n");
  return { mb: Math.round(Number(said[0]) / 1048576), playing: Number(said[1]) > 0 };
};
let failed = 0;
const check = (ok, what, more = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${more === "" ? "" : `  (${more})`}`);
};

async function up(env) {
  try {
    docker("rm", "-f", NAME);
  } catch {
    // none up
  }
  const inUrl = new URL(url.toString());
  inUrl.hostname = "host.docker.internal";
  const cards = ["HOME", "HUB", "SPORTS", "GAMES", "EPISODES", "PAGE"].flatMap((k) => ["-e", `CARDS_${k}=on`]);
  docker(
    "run", "-d", "--name", NAME, "--dns", "127.0.0.1", "--add-host", "host.docker.internal:host-gateway", "--cpu-period=10000", `--cpu-quota=${Math.round(10000 / SLOW)}`, `--memory=${MEMORY}m`, `--memory-swap=${MEMORY + 2048}m`,
    "-p", `127.0.0.1:${PORT}:3000`, "-v", `${path.resolve(TGZ)}:/release.tgz:ro`, "-e", "NODE_ENV=production", "-e", "PORT=3000", "-e", "HOSTNAME=0.0.0.0", "-e", `BETTER_AUTH_URL=${BASE}`, "-e", `AUTH_DATABASE_URL=${inUrl}`,
    "-e", `BETTER_AUTH_SECRET=${process.env.BETTER_AUTH_SECRET}`, "-e", "CARDS_WARM=on", ...cards, ...Object.entries(env).flatMap(([k, v]) => ["-e", `${k}=${v}`]), "node:24-bookworm", "bash", "-c", "mkdir -p /app && tar -xzf /release.tgz -C /app && cd /app && exec node server.js"
  );
  for (const end = Date.now() + 240_000; Date.now() < end; await wait(1000)) if (await fetch(`${BASE}/api/me`).then(() => true, () => false)) return;
  throw new Error(`it never answered: ${logs().slice(-500)}`);
}

(async () => {
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  const q = async (s, p) => (await c.query(s, p)).rows;
  // A backup keeps no "last here": everybody on its couches was, today, and what they've watched they watched this week.
  await q(`INSERT INTO user_last_seen (user_id, last_seen_at) SELECT DISTINCT user_id, now() FROM couch_members ON CONFLICT (user_id) DO UPDATE SET last_seen_at = now()`);
  await q("UPDATE show_follows SET seen_at = now() - interval '2 days' WHERE seen_through >= 2 AND keep_up <> 'auto'");
  // As a release finds it: every kept card another engine's, no replay kept.
  const stale = async () => {
    await q("DELETE FROM what_ifs");
    for (const { t } of await q("SELECT table_name AS t FROM information_schema.columns WHERE table_schema = 'public' AND column_name = 'engine' AND table_name <> 'what_ifs'")) await q(`UPDATE "${t}" SET engine = 'before-release'`);
  };
  const token = crypto.randomBytes(24).toString("base64url");
  try {
    const warmed = async () => {
      let most = 0;
      for (const end = Date.now() + 25 * 60_000; Date.now() < end; await wait(3000)) {
        most = Math.max(most, now().mb);
        const line = logs().split("\n").find((l) => l.includes("[cards] warmed"));
        if (line) return { line, most };
      }
      throw new Error("the cards' warm-up never ended");
    };
    const [who] = await q(`SELECT m.user_id AS id FROM couch_members m JOIN user_last_seen l ON l.user_id = m.user_id GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT 1`);
    await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '2 hours', now(), now())`, [crypto.randomUUID(), token, who.id]);
    const cookie = `better-auth.session_token=${encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`)}`;
    const home = async () => {
      const t = Date.now();
      const r = await fetch(`${BASE}/api/me/home`, { headers: { cookie } });
      await r.text();
      return { ms: Date.now() - t, ok: r.ok };
    };
    if (ASKED) {
      await stale();
      await up({ ...(QUIET ? { WHAT_IFS: "quiet", WHAT_IF_NOBODY_MS: NOBODY * 1000 } : {}) });
      await warmed();
      const [{ season, couch }] = await q(
        `SELECT f.season_id AS season, (SELECT couch_id FROM couch_members WHERE user_id = $1 AND role <> 'viewer' ORDER BY joined_at LIMIT 1) AS couch
           FROM show_follows f JOIN show_seasons s ON s.id = f.season_id JOIN shows sh ON sh.id = s.show_id WHERE f.user_id = $1 AND sh.kind <> 'sport' AND f.seen_through >= 2 ORDER BY f.seen_through DESC LIMIT 1`,
        [who.id]
      );
      // The app awake first: a server's own first answers load what they need.
      for (let i = 0; i < 6; i++) await home();
      const ask = () => fetch(`${BASE}/api/seasons/${season}/what-ifs?couch=${couch}`, { headers: { cookie } }).then((r) => r.json());
      const asked = await ask();
      console.log(`      Games opened: ${asked.kinds?.length} kinds in, more on their way: ${asked.making}`);
      if (QUIET) {
        // Asked for, and not a thing made while they're about; made once they've gone.
        check(asked.making === false, "Games doesn't say they'll be here in a minute");
        const looks = [];
        let seen = 0;
        for (const end = Date.now() + 60_000; Date.now() < end; await wait(1500)) {
          looks.push(await home());
          if (now().playing) seen++;
        }
        check(seen === 0 && looks.every((x) => x.ok), "nothing's made while they're about", `${looks.length} looks, the middle one ${mid(looks.map((x) => x.ms))} ms`);
        let n = 0;
        for (const end = Date.now() + 240_000; Date.now() < end && n < 2; await wait(3000)) n = (await q("SELECT count(*)::int AS n FROM what_ifs"))[0].n;
        check(n >= 2, "and once they've gone, they are", `${n} in`);
        return;
      }
      const [during, between] = [[], []];
      const stopAt = Date.now() + 15 * 60_000;
      while (during.length < ASKED && Date.now() < stopAt) {
        while (!now().playing && Date.now() < stopAt) await wait(100);
        const x = await home();
        // Counted only where it was still playing as Home answered, or had been for most of it.
        during.push({ ...x, still: now().playing });
        while (now().playing && Date.now() < stopAt) await wait(100);
        await wait(1500);
        if (!now().playing) between.push(await home());
        if (!(await ask()).making) break;
      }
      const ms = (xs) => xs.map((x) => x.ms).join(", ");
      console.log(`      Home while a replay's played: ${ms(during)} ms (${during.filter((x) => x.still).length} of them over before the replay was)`);
      console.log(`      Home between two: ${ms(between)} ms`);
      const more = mid(during.map((x) => x.ms)) - mid(between.map((x) => x.ms));
      check(during.length === ASKED && during.every((x) => x.ok) && between.every((x) => x.ok), `${during.length} looks during, ${between.length} between, all answered`);
      check(more <= 1000, "a replay somebody asked for costs Home a second at most", `the middle one ${more} ms more`);
      return;
    }
    await stale();
    await up({ WHAT_IFS: "off" });
    const a = await warmed();
    await wait(8000);
    const without = now().mb;
    console.log(`      ${a.line.trim()}`);
    console.log(`      without: ${without} MB after it, ${a.most} at the most, of ${MEMORY}`);
    const alone = [];
    for (let i = 0; i < 15; i++, await wait(1500)) alone.push(await home());
    console.log(`      without, Home: the first ${alone[0].ms} ms, the middle one ${mid(alone.map((x) => x.ms))}, the slowest tenth ${mid(alone.map((x) => x.ms), 0.9)}`);

    await stale();
    await up({ WHAT_IFS_AHEAD: "on", WHAT_IF_NOBODY_MS: NOBODY * 1000 });
    const b = await warmed();
    await wait(8000);
    const put = /\[what-ifs\] (\d+) to make ahead/.exec(logs());
    check(!!put, "the walls are put down to make once the cards are done", put?.[1] ?? "nothing said");
    console.log(`      ahead: ${now().mb} MB with the walls' part of the app read too, against ${without}`);
    let most = b.most;
    const kept = async () => (await q("SELECT count(*)::int AS n, count(DISTINCT season_id)::int AS shows FROM what_ifs"))[0];
    let first = null;
    const t0 = Date.now();
    while (Date.now() - t0 < MINUTES * 60_000) {
      most = Math.max(most, now().mb);
      if (!first && (await kept()).n) first = Math.round((Date.now() - t0) / 1000);
      await wait(700);
    }
    const k = await kept();
    check(k.n > 0, `made with nobody here: ${k.n} kinds on ${k.shows} show${k.shows === 1 ? "" : "s"} in ${MINUTES} minutes, the first ${first} s after they were asked for`);
    console.log(`      the app and a replay together: ${most} MB at the most, of ${MEMORY}`);
    check(most < MEMORY * 0.9, "room left at the most of it", `${most} of ${MEMORY} MB`);

    // Somebody comes while one's being made (their first look at this server, as the other's was).
    const firsts = [];
    for (let v = 1; v <= VISITS; v++) {
      let caught = false;
      for (const end = Date.now() + 240_000; Date.now() < end && !caught; await wait(150)) caught = now().playing;
      if (!caught) {
        console.log("      nothing was being made to walk in on: every kind is in, or --minutes is too long");
        break;
      }
      // Asked, and not waited for: how long theirs takes, and how long the replay goes on, are two things.
      const came = Date.now();
      const look = home();
      let gone = null;
      for (const end = Date.now() + 20_000; Date.now() < end && gone === null; await wait(150)) if (!now().playing) gone = Date.now() - came;
      const looks = [await look];
      firsts.push(looks[0].ms);
      check(gone !== null, `visit ${v}: somebody opens Home while one's being made: it's given up`, gone === null ? "still going after 20 s" : `${gone} ms after they asked`);
      const n = (await kept()).n;
      let seen = 0;
      for (const end = Date.now() + 30_000; Date.now() < end; await wait(1500)) {
        looks.push(await home());
        if (now().playing) seen++;
      }
      check(seen === 0 && (await kept()).n === n, `visit ${v}: nothing's made while they're about`, `${looks.length} looks, ${seen} with one playing, ${(await kept()).n - n} kept`);
      check(looks.every((x) => x.ok), `visit ${v}: every one of their looks answered`);
      console.log(`      visit ${v}, Home: the first ${looks[0].ms} ms, the middle one ${mid(looks.map((x) => x.ms))}, the slowest tenth ${mid(looks.map((x) => x.ms), 0.9)}`);
      let on = false;
      for (const end = Date.now() + (NOBODY + 90) * 1000; Date.now() < end && !on; await wait(500)) on = now().playing || (await kept()).n > n;
      check(on, `visit ${v}: once they've gone, it goes on`);
    }
    check(firsts.every((ms) => ms < alone[0].ms * 2 + 1000), "a first Home isn't held up by a replay", `${firsts.join(", ")} ms, ${alone[0].ms} without`);
    const odd = logs().split("\n").filter((l) => /\[what-ifs\].*(stopped|rror)/.test(l));
    check(odd.length === 0, "no replay stopped partway or failed", odd.slice(0, 2).join(" / ").slice(0, 300));
    check(docker("inspect", NAME, "--format", "{{.State.OOMKilled}} {{.RestartCount}} {{.State.Running}}").trim() === "false 0 true", "the server's still up, nothing killed for memory");
  } finally {
    await c.query("DELETE FROM session WHERE token = $1", [token]).catch(() => {});
    await c.end();
    if (!process.argv.includes("--keep")) docker("rm", "-f", NAME);
  }
})().then(() => {
  console.log(failed ? `${failed} failed` : "all passed");
  process.exit(failed ? 1 : 0);
}, (e) => {
  console.error(e);
  process.exit(1);
});
