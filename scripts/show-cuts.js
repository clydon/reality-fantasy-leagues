/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// The person in front of a show's name on Channels (docs/PLAN-hub.md, slice 6; db/migrations/0499): cut out of each show's header picture on
// this machine, kept with the show. The app's own server never runs the model. Run it when a show's art changes, or a show's added: a show
// whose cut-out is of another picture has its name in front, whole, till then, and its desk page (Art and photos) says so.
//
//   node scripts/show-cuts.js                     every show with a header picture that has no cut-out of it yet, from those made on this machine
//                                                 already (--out): the model isn't run. One that isn't made is named.
//        --make                                   the model run for those that aren't made: one picture at a time, each in a process that ends after
//                                                 it, held to 7.5 GB (2 of it real memory), a minute and a half each. It doesn't start without twice
//                                                 that free (show-cuts.py says why, and what was measured). Never with --production: make them on a
//                                                 copy first.
//        --show=<slug>[,<slug>]                   only these
//        --again                                  put there again, whether or not there's one; with --make, made again
//        --dry-run                                writes nothing to the database
//        --out=<folder>                           where the pictures are worked on, and kept: one made here before is used again, whatever the
//                                                 database (default: .ui-atlas/show-cuts; never committed)
//        --production                             needed for a database that isn't on this machine: only with the owner's say-so
//   PYTHON=<python with onnxruntime> (default ~/.gys/cuts-venv's, else python); show-cuts.py says what it needs, and the model
//
// Reads and writes AUTH_DATABASE_URL's database (.env.local, or set it): shows.cut and show_cuts, for shows only, never a sport. A cut-out made
// again of the same picture keeps the desk's switch; of a new one, it's on. Prints a line a show.
require("dotenv").config({ path: require("path").join(__dirname, "..", ".env.local"), quiet: true });
const crypto = require("crypto");
const { spawnSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { Client } = require("pg");

const args = process.argv.slice(2);
const has = (k) => args.includes(`--${k}`);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const OUT = arg("out", path.join(__dirname, "..", ".ui-atlas", "show-cuts"));
const VENV = path.join(os.homedir(), ".gys", "cuts-venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
const PYTHON = process.env.PYTHON || (fs.existsSync(VENV) ? VENV : "python");
const SCRIPT = path.join(__dirname, "show-cuts.py");
/** Both pictures of a show together, at the most. */
const MOST = 700 * 1024;
const kb = (n) => `${Math.round(n / 1024)} KB`;

/** One picture, by the model, in a process of its own that's over before the next begins. */
async function make(s) {
  const got = await fetch(s.backdrop_url).catch(() => null);
  if (!got?.ok) return void console.log(`${s.name}: its picture didn't come (${got?.status ?? "no answer"})`);
  fs.writeFileSync(s.file, Buffer.from(await got.arrayBuffer()));
  const run = spawnSync(PYTHON, [SCRIPT], { input: JSON.stringify({ id: s.id, name: s.name, file: s.file }), encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] });
  if (run.status === 3) throw new Error(`${run.stderr.trim()}. ${s.name} wasn't made, nor anything after it`);
  if (run.status !== 0) return { none: (run.stderr.trim().split("\n").at(-1) || `stopped (${run.status})`).slice(0, 200) };
  const m = JSON.parse(run.stdout);
  if (!m.none) fs.writeFileSync(`${s.file}.json`, JSON.stringify(m));
  return m;
}

(async () => {
  const url = new URL(process.env.AUTH_DATABASE_URL || "");
  if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) && !has("production")) throw new Error("That database isn't on this machine: say --production, with the owner's word");
  if (has("make") && has("production")) throw new Error("Make them on this machine's own database first (--make), then keep them there (--production)");
  if (has("make") && spawnSync(PYTHON, [SCRIPT, "--need"], { stdio: "inherit" }).status !== 0) throw new Error("Nothing was made");
  const db = new Client({ connectionString: url.toString() });
  await db.connect();
  try {
    const { rows } = await db.query(
      `SELECT s.id, s.slug, s.name, s.backdrop_url, s.cut FROM shows s LEFT JOIN show_cuts c ON c.show_id = s.id
        WHERE s.kind <> 'sport' AND NOT s.art_off AND COALESCE(s.backdrop_url, '') <> '' AND (cardinality($1::text[]) = 0 OR s.slug = ANY($1))
          AND ($2 OR s.cut IS NULL OR s.cut->>'of' <> s.backdrop_url OR (c.show_id IS NULL AND NOT (s.cut->>'crowd')::boolean)) ORDER BY s.name`,
      [arg("show", "").split(",").filter(Boolean), has("again")]
    );
    if (!rows.length) return console.log("Every show has its cut-out");
    fs.mkdirSync(OUT, { recursive: true });
    for (const s of rows) {
      s.file = path.join(OUT, crypto.createHash("sha256").update(`${s.backdrop_url}|${s.name}`).digest("hex").slice(0, 16));
      const kept = fs.existsSync(`${s.file}.json`) && !(has("make") && has("again"));
      if (!kept && !has("make")) {
        console.log(`${s.name}: not made on this machine yet (--make), so its name stays in front`);
        continue;
      }
      const m = kept ? JSON.parse(fs.readFileSync(`${s.file}.json`, "utf8")) : await make(s);
      if (!m) continue;
      if (m.none) {
        console.log(`${s.name}: no cut-out (${m.none})`);
        continue;
      }
      // (A crowd has no pictures: only where the faces are.)
      const [near, far] = ["near", "far"].map((k) => (m.crowd ? Buffer.alloc(0) : fs.readFileSync(`${s.file}.${k}.webp`)));
      if (near.length + far.length > MOST) {
        console.log(`${s.name}: too big (${kb(near.length + far.length)})`);
        continue;
      }
      const v = crypto.createHash("sha256").update(near).update(far).digest("hex").slice(0, 12);
      const cut = { of: s.backdrop_url, v, x: m.x, top: m.top, crowd: m.crowd, cover: m.cover, ...(s.cut?.off && s.cut.of === s.backdrop_url ? { off: true } : {}) };
      if (!has("dry-run")) {
        await db.query("BEGIN");
        if (m.crowd) await db.query("DELETE FROM show_cuts WHERE show_id = $1", [s.id]);
        else await db.query(
          "INSERT INTO show_cuts (show_id, v, near, far) VALUES ($1, $2, $3, $4) ON CONFLICT (show_id) DO UPDATE SET v = EXCLUDED.v, near = EXCLUDED.near, far = EXCLUDED.far, made_at = now()",
          [s.id, v, near, far]
        );
        // Not if its picture changed while this ran: that's the next run's.
        await db.query("UPDATE shows SET cut = $2::jsonb WHERE id = $1 AND backdrop_url = $3", [s.id, JSON.stringify(cut), s.backdrop_url]);
        await db.query("COMMIT");
      }
      const how = m.crowd ? "a crowd, so the name's in front" : `hides ${Math.round(m.cover * 100)}% of the name${m.cover > 0.25 ? ", so it's in front" : ""}`;
      console.log(`${s.name}: ${how}${m.crowd ? "" : ` (${kb(near.length)} and ${kb(far.length)})`}${has("dry-run") ? ", not kept" : ""}`);
    }
  } finally {
    await db.end();
  }
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
