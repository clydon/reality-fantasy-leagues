// Dev-only test bank: the UI review stage (docs/UI-REVIEW-RUBRIC.md). Any run that leaves shots in one folder per idea with a results
// file (e2e-create.js today; E3's marks next) is grouped here into review packets, one per kind of game, each with a manifest of what
// every shot is and what the game is in the engine's words. A reviewer (a person, or a Claude reviewer reading the packet) writes one
// verdict file per group in the rubric's shape; `report` merges them into the design list. Nothing here judges: it packs and merges.
//
//   node scripts/dev-test/ui-review.js pack   --run=<name> [--results=.ui-atlas/e2e/create/results.json,...] [--per=6]
//                                             groups by the idea's base (its first tap), up to --per ideas a group (the most different
//                                             paths first), every case's shots for each; writes .ui-atlas/review/<run>/<group>.manifest.json
//                                             and index.json (the groups, largest first)
//   node scripts/dev-test/ui-review.js pack   --from=play --run=e3 [--from-dir=.ui-atlas/e2e/play]
//                                             [--only=<run prefix>, e.g. lives-: one base's runs] [--looks]
//                                             --looks: a mark's latest look from a checkpoint (e2e-play.js look --mark: its
//                                             look-<checkpoint>/ frames and checks, its watch along too) in place of the run's own pass, where there is one
//                                             E3's runs (e2e-play.js) in three groups: marks-first-mid, marks-eve-end and moves, each
//                                             run's seats with their shots and the mark's objective checks beside them
//   node scripts/dev-test/ui-review.js report --run=<name>    merges .ui-atlas/review/<run>/verdicts/*.json into review.md (and each verdict's `missing`): the
//                                             verdicts per screen, then each asked-for change with how many groups ask it
//
// A manifest: { group, base, rubric, ideas: [{ id, what, words, tape, cases: { couch|solo|bots: { objective, shots: [{ file, screen }] } } }] }.
// Shots are absolute paths (nothing copied). Needs nothing running.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const path = require("path");

const args = process.argv.slice(2);
const cmd = args[0];
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const RUN = opt("run", "e2e-create");
const OUT = path.resolve(".ui-atlas/review", RUN);
const RUBRIC = path.resolve("docs/UI-REVIEW-RUBRIC.md");

/** What each shot file is, by its name (e2e-create.js's; E3's marks add theirs here). */
const SCREENS = { "1-setup.jpg": "the setup as set (the whole sheet)", "2-made.jpg": "Made, with Undo", "3-game.jpg": "the game page", "4-games-tab.jpg": "its Games tab row", "stopped.jpg": "where a tap stopped" };

function words(row) {
  // The engine's words for the game (the sheet's own check), where the idea's page reads here.
  try {
    const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
    const C = require("../../src/lib/game/start-gallery/index.js");
    const { pageCtx } = jiti("../../src/lib/game/capability-rows.ts");
    const v = C.check(row.spec, C.pageFacts(pageCtx(row.page)));
    return (v.short && v.short.line) || null;
  } catch {
    return null;
  }
}

function pack() {
  // Every results file of e2e-create.js's three cases by default, shards included (results-<case>.shard<k>.json).
  const dirs = [".ui-atlas/e2e/create", ".ui-atlas/e2e/create/solo", ".ui-atlas/e2e/create/bots"];
  const files = opt("results", null)
    ? opt("results").split(",")
    : dirs.flatMap((d) => (fs.existsSync(d) ? fs.readdirSync(d).filter((f) => /^results(-[a-z]+)?(\.shard\d+)?\.json$/.test(f)).map((f) => path.join(d, f)) : []));
  const PER = Number(opt("per", 6));
  const Cap = require("../../src/lib/game/game-spec/capabilities.js");
  const rows = new Map(Cap.rowsOf(require("../../tests/fixtures/engine-capabilities.json")).map((r) => [r.id, r]));
  const byId = new Map();
  for (const f of files) {
    if (!fs.existsSync(f)) continue;
    const dir = path.dirname(path.resolve(f));
    for (const r of Object.values(JSON.parse(fs.readFileSync(f, "utf8")))) {
      if (!r.objective || r.objective.verdict === "skip") continue;
      const c = r.case || "couch";
      const folder = path.join(dir, r.id.replace(/[^a-z0-9._-]/gi, "_"));
      const shots = Object.keys(SCREENS)
        .map((n) => path.join(folder, n))
        .filter((p) => fs.existsSync(p) && fs.statSync(p).mtimeMs >= Date.parse(r.at) - 60_000)
        .map((p) => ({ file: p, screen: SCREENS[path.basename(p)] }));
      const e = byId.get(r.id) || { id: r.id, base: String(r.path[0] || "").split("@")[0], path: r.path, what: r.what, tape: r.tape, cases: {} };
      e.cases[c] = { objective: r.objective, shots };
      byId.set(r.id, e);
    }
  }
  const groups = new Map();
  for (const e of byId.values()) groups.set(e.base, [...(groups.get(e.base) || []), e]);
  fs.mkdirSync(path.join(OUT, "verdicts"), { recursive: true });
  const index = [];
  for (const [base, all] of [...groups].sort((a, b) => b[1].length - a[1].length)) {
    // The most different paths first: the bare base, then each new move.
    const seen = new Set();
    const ordered = [...all].sort((a, b) => a.path.length - b.path.length);
    const pick = [];
    for (const e of ordered) {
      const fresh = e.path.slice(1).some((m) => !seen.has(m)) || !pick.length;
      if (fresh && pick.length < PER) {
        pick.push(e);
        e.path.slice(1).forEach((m) => seen.add(m));
      }
    }
    for (const e of pick) e.words = words(rows.get(e.id) || {});
    const m = { group: base, base, rubric: RUBRIC, of: all.length, ideas: pick, verdict: path.join(OUT, "verdicts", `${base}.json`) };
    fs.writeFileSync(path.join(OUT, `${base}.manifest.json`), JSON.stringify(m, null, 1));
    index.push({ group: base, ideas: all.length, packed: pick.length, manifest: path.join(OUT, `${base}.manifest.json`) });
  }
  fs.writeFileSync(path.join(OUT, "index.json"), JSON.stringify(index, null, 1));
  console.log(`${index.length} groups from ${byId.size} ideas into ${OUT}`);
}

function report() {
  const dir = path.join(OUT, "verdicts");
  const vs = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"))) : [];
  const screens = new Map();
  const changes = new Map();
  for (const v of vs)
    for (const s of v.screens || []) {
      const k = s.screen || "?";
      const t = screens.get(k) || { works: {}, finished: {} };
      t.works[s.works] = (t.works[s.works] || 0) + 1;
      t.finished[s.finished] = (t.finished[s.finished] || 0) + 1;
      screens.set(k, t);
      for (const n of s.notes || []) {
        const key = `${k} · ${n.kind}: ${n.change}`;
        const c = changes.get(key) || { screen: k, kind: n.kind, change: n.change, what: n.what, groups: new Set() };
        c.groups.add(v.group);
        changes.set(key, c);
      }
    }
  const fmt = (o) => Object.entries(o).map(([k, n]) => `${n} ${k}`).join(", ");
  const lines = [`# UI review: ${RUN} (${new Date().toISOString().slice(0, 10)})`, "", `${vs.length} groups reviewed against docs/UI-REVIEW-RUBRIC.md.`, "", "## By screen", "", "| Screen | Works for a person | Feels finished |", "|---|---|---|"];
  for (const [k, t] of screens) lines.push(`| ${k} | ${fmt(t.works)} | ${fmt(t.finished)} |`);
  lines.push("", "## The changes asked for (most groups first)", "");
  for (const c of [...changes.values()].sort((a, b) => b.groups.size - a.groups.size)) lines.push(`- **${c.screen}** (${c.kind}, ${c.groups.size} group${c.groups.size === 1 ? "" : "s"}: ${[...c.groups].join(", ")}): ${c.change}. *Seen:* ${c.what}`);
  lines.push("", "## Each group", "");
  for (const v of vs) lines.push(`- **${v.group}:** ${v.summary || ""}`);
  // What each reviewer needed and the pack didn't carry (a verdict's `missing`): the packs' and the driver's gaps, not the game's.
  const gaps = vs.filter((v) => Array.isArray(v.missing) && v.missing.length);
  if (gaps.length) {
    lines.push("", "## What the packs didn't carry", "");
    for (const v of gaps) for (const x of v.missing) lines.push(`- **${v.group}:** ${x}`);
  }
  fs.writeFileSync(path.join(OUT, "review.md"), lines.join("\n") + "\n");
  console.log(`${vs.length} verdicts merged: ${path.join(OUT, "review.md")}`);
}

/**
 * E3's runs (e2e-play.js: .ui-atlas/e2e/play/<run>/run.json), packed for the three reviewers (PLAN-e2e-games.md, "Three reviewers,
 * not five"): the first move with mid-season (marks-first-mid), the finale's eve with the end (marks-eve-end), and the playing seat's
 * moves (the draft, the lineup sheet, somebody new, the watch along). Each marks group holds, by mark,
 * for every run (a base, a case, a pace), the seats' shots at that mark with what each shot is, and the mark's objective checks beside
 * them (pass/fail by script, from the run: never this stage's). Couch runs keep every seat (the archetypes); solo and bots their playing
 * seat (and bots' standings show the computer player).
 */
// Each page twice (the user, 2026-12-10): its first view (the phone's first screen, no scrolling: what's noticed first) and its whole
// length (everything a person may need, below the fold included).
const PLAY_SCREENS = { "1-game": "the game page, first view (its first tab: My team, My pick)", "1-game-full": "the game page, its whole length", "2-standings": "the standings, first view", "2-standings-full": "the standings, their whole length", "3-tonight": "Tonight, first view", "3-tonight-full": "Tonight, its whole length", "4-move-sheet": "the move sheet from Tonight's strip (Your moves)", "6-games": "the Games tab, first view", "6-games-full": "the Games tab, its whole length" };
const ARCH = { live: "the Tinkerer, watching live (the playing seat)", behind: "the Fan, a couple of episodes behind", binge: "the Drive-by, who binges", forgets: "the Forgetter, who forgets a week" };
function packPlay() {
  const root = path.resolve(opt("from-dir", ".ui-atlas/e2e/play"));
  // --only=<prefix>: one base's runs (lives-, fantasy-), when the folder holds several.
  const only = opt("only", null);
  const runs = fs.existsSync(root) ? fs.readdirSync(root).filter((d) => fs.existsSync(path.join(root, d, "run.json")) && (!only || d.startsWith(only))) : [];
  const groups = { "marks-first-mid": [], "marks-eve-end": [], moves: [] };
  const groupOf = { first: "marks-first-mid", forgot: "marks-first-mid", binging: "marks-first-mid", mid: "marks-first-mid", eve: "marks-eve-end", final: "marks-eve-end", end: "marks-eve-end" };
  for (const name of runs) {
    const r = JSON.parse(fs.readFileSync(path.join(root, name, "run.json"), "utf8"));
    const keep = (arch) => r.case === "couch" || arch === "live";
    // forgot and binging: the archetypes' own moments (e2e-play.js cpName), from looks only (a pass has no folder for them).
    // (final: a one-game base's, e2e-play.js --base=matchup: the game's final, between halftime's mid and two days on's end.)
    for (const mark of ["first", "forgot", "binging", "mid", "eve", "final", "end"]) {
      // --looks: the mark's latest look (fresh frames after a fix), else the pass.
      const lk = args.includes("--looks") ? Object.values(r.looks || {}).filter((x) => x.label === mark && fs.existsSync(path.join(root, name, `look-${x.checkpoint}`))).sort((a, b) => Date.parse(b.when) - Date.parse(a.when))[0] : null;
      const dir = path.join(root, name, lk ? `look-${lk.checkpoint}` : `mark-${mark}`);
      if (!fs.existsSync(dir)) continue;
      const files = fs.readdirSync(dir).filter((f) => f.endsWith(".jpg"));
      // look --open's screens (e2e-play.js EXTRAS): what each frame is, and which rows didn't open and why (BACKLOG 462).
      const extras = fs.existsSync(path.join(dir, "extras.json")) ? JSON.parse(fs.readFileSync(path.join(dir, "extras.json"), "utf8")) : [];
      const extraWhat = Object.fromEntries(extras.filter((x) => x.file).flatMap((x) => [[path.basename(x.file), x.what + (x.warned === false ? " (nothing on screen warned of the empty spot)" : "")], [path.basename(x.file).replace(/\.jpg$/, "-full.jpg"), `${x.what}, its whole length`], ...(x.before ? [[path.basename(x.before), `${x.what}: before the change`]] : [])]));
      // The flows' steps between (e2e-play.js FLOWS).
      for (const f of files) {
        const step = /-f-fa-1-list\.jpg$/.test(f) ? "a free-agent pickup: who's free" : /-f-fa-2-drop\.jpg$/.test(f) ? "a free-agent pickup: who goes for them" : null;
        if (step && !extraWhat[f]) extraWhat[f] = step;
      }
      const seats = [];
      for (const seat of r.seats) {
        if (!keep(seat.arch)) continue;
        for (const tag of [seat.arch, `${seat.arch}-after`]) {
          const shots = files
            .filter((f) => f.startsWith(`${tag}-`) && (tag.endsWith("-after") || !f.startsWith(`${seat.arch}-after-`)))
            .map((f) => {
              const k = f.replace(`${tag}-`, "").replace(/\.jpg$/, "");
              return { file: path.join(dir, f), screen: extraWhat[f] || PLAY_SCREENS[k] || (/^reveal-/.test(k) ? `the reveal (${k.replace(/^reveal-\d+-/, "")})` : /^replay-/.test(k) ? `the reveal of their latest episode, replayed (${k.replace(/^replay-\d+-/, "")})` : k) };
            });
          if (!shots.length) continue;
          const m = lk || (r.marks && r.marks[mark]);
          const look = m && m.seats && (m.seats[tag.endsWith("-after") ? `${seat.label} at the end` : seat.label]);
          // What this seat was told up to this mark (the bell's rows, what each push said): the reviewers judge the words too.
          const prev = { first: 0, mid: r.marks?.first?.at ?? 0, eve: r.marks?.mid?.at ?? 0, final: 0, end: r.marks?.eve?.at ?? 0 }[mark] ?? 0;
          // The first mark is the moves before Ep 1 airs: that episode's results and claims come after it.
          const at = (r.marks && r.marks[mark] && r.marks[mark].at) ?? 99;
          const told = (r.pushes || []).filter((x) => x.seat === seat.label && x.episode > prev && x.episode <= at && !(mark === "first" && x.episode === at && /^(episodeResults|waivers)$/.test(x.type))).map((x) => `Ep ${x.episode} · ${x.type}: ${x.title} · ${x.body}`);
          const notOpened = extras.filter((x) => x.seat === seat.label && !x.file && !tag.endsWith("-after")).map((x) => `${x.what}: ${x.why}`);
          seats.push({ seat: seat.label, who: ARCH[seat.arch] + (tag.endsWith("-after") ? ", after catching up" : ""), watched: look && look.seen, checks: (look && look.checks) || [], shots, pushes: told, ...(notOpened.length ? { notOpened } : {}) });
        }
      }
      // The app's clock when the frames were taken (a look's restore moves every time to then): the lock times on screen are read against it.
      const clock = lk ? lk.when : (r.marks && r.marks[mark] && r.marks[mark].when) || null;
      if (seats.length) groups[groupOf[mark]].push({ mark, clock, run: name, case: r.case, pace: r.pace, base: r.base, at: r.marks && r.marks[mark] && r.marks[mark].at, ...(lk ? { look: { checkpoint: lk.checkpoint, when: lk.when } } : {}), seats });
    }
    // The moves sampled: the making and the draft whole; the weeks the walks differ (Episodes 1 to 3: the strip, the game page, Back, a
    // mis-tap), the first somebody was replaced and the finale's.
    const firstNew = fs.existsSync(path.join(root, name, "moves")) ? fs.readdirSync(path.join(root, name, "moves")).map((f) => /^ep(\d+)-replace/.exec(f)).filter(Boolean).map((m) => Number(m[1])).sort((a, b) => a - b)[0] : null;
    const sampled = (d, f) => d !== "moves" || new RegExp(`^ep(1|2|3|${firstNew || 0}|${r.season ? r.season.episodeCount : 13})-`).test(f);
    // The watch along while an episode airs (e2e-play.js watch/: the first episode, mid-season, the finale's eve).
    const mv = ["0-made", "0-draft", "moves", "watch"].flatMap((d) => (fs.existsSync(path.join(root, name, d)) ? fs.readdirSync(path.join(root, name, d)).filter((f) => f.endsWith(".jpg") && sampled(d, f)).map((f) => ({ file: path.join(root, name, d, f), screen: `${d.replace(/^0-/, "")}: ${f.replace(/\.jpg$/, "")}` })) : []));
    // --looks: a look's watch along (look --watch: look-<checkpoint>/watch/) in place of the pass's, the newest of each episode's frame.
    if (args.includes("--looks")) {
      const newer = fs.readdirSync(path.join(root, name)).filter((d) => d.startsWith("look-") && fs.existsSync(path.join(root, name, d, "watch"))).flatMap((d) => fs.readdirSync(path.join(root, name, d, "watch")).filter((f) => f.endsWith(".jpg")).map((f) => ({ f, file: path.join(root, name, d, "watch", f) })));
      for (const x of newer) {
        const at = mv.findIndex((m) => m.screen === `watch: ${x.f.replace(/\.jpg$/, "")}`);
        const shot = { file: x.file, screen: `watch: ${x.f.replace(/\.jpg$/, "")}` };
        if (at < 0) mv.push(shot);
        else if (fs.statSync(x.file).mtimeMs > fs.statSync(mv[at].file).mtimeMs) mv[at] = shot;
      }
    }
    if (mv.length) groups.moves.push({ run: name, case: r.case, pace: r.pace, base: r.base, guards: [...((r.draft && r.draft.guards) || []), ...(r.guards || [])], steps: r.steps, shots: mv });
  }
  fs.mkdirSync(path.join(OUT, "verdicts"), { recursive: true });
  const index = [];
  for (const [g, runsIn] of Object.entries(groups)) {
    if (!runsIn.length) continue;
    // What the frames can't show, said once so a reviewer doesn't hunt for it (the e3-fast review's `missing` lists, 2026-12-11).
    const notes = [
      "pushes are the words each seat was sent between marks in the run's own season (their send time isn't kept); the bell's inbox as the seat reads it is a frame where the look opened it (look --open: 'the bell's inbox')",
      "each run entry's clock is the app's time when its frames were taken: read a frame's lock times and 'in N hours' against it",
      "a seat's notOpened lists the screens look --open tried and couldn't open at that moment, and why (not on the seat's screen then)",
    ];
    const m = { group: g, rubric: RUBRIC, notes, runs: runsIn, verdict: path.join(OUT, "verdicts", `${g}.json`) };
    fs.writeFileSync(path.join(OUT, `${g}.manifest.json`), JSON.stringify(m, null, 1));
    index.push({ group: g, runs: runsIn.length, shots: runsIn.reduce((n, x) => n + (x.shots ? x.shots.length : x.seats.reduce((k, y) => k + y.shots.length, 0)), 0), manifest: path.join(OUT, `${g}.manifest.json`) });
  }
  fs.writeFileSync(path.join(OUT, "index.json"), JSON.stringify(index, null, 1));
  console.log(`${index.length} groups from ${runs.length} runs into ${OUT}`);
}

if (cmd === "pack" && opt("from", null) === "play") packPlay();
else if (cmd === "pack") pack();
else if (cmd === "report") report();
else console.log("Usage: node scripts/dev-test/ui-review.js pack|report --run=<name> (see the header comment)");
