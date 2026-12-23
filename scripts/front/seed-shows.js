/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// The front page's list of shows (docs/FRONT-SHOWS.md), until the show library makes it: each show's dates and poster from TVmaze's open API (no key), its
// words from src/front2/kit/shows.js, and its cut-out where scripts/front/pictures.py made one.
//
//   node scripts/front/seed-shows.js                 writes src/front2/shows.json, and the posters it needs to .ui-atlas/front2/tv (then pictures.py --tv)
//   node scripts/front/seed-shows.js --check [--on=2027-02-01] [--file=<shows.json>]
//                                                    says what the page leads with on that day, and exits 1 when nothing's on now or starting within a month
const fs = require("fs");
const path = require("path");
const esbuild = require("esbuild");
const ROOT = path.join(__dirname, "..", "..");
const MADE = path.join(ROOT, ".ui-atlas", "front2");
const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const FILE = arg("file", path.join(ROOT, "src", "front2", "shows.json"));

/** Cut out of a picture with people in it who've left the show since: its poster does instead. */
const STALE = new Set(["topchef", "bachelor"]);
/** key: [TVmaze's number, kind, name if it's said otherwise here] */
const LIST = {
  dragrace: [1526, "competition", "Drag Race"], traitors: [58177, "competition"], survivor: [114, "competition"], bakeoff: [2950, "baking", "Bake Off"], severance: [44933, "drama"],
  loveisland: [42289, "dating"], hellskitchen: [253, "competition"], maskedsinger: [38104, "competition"], pitt: [75632, "drama"], taskmaster: [2955, "comedy"],
  belowdeck: [2900, "reality"], bear: [54198, "drama"], whitelotus: [51394, "drama"], dwts: [71, "competition"], amazingrace: [18, "competition"], bigbrother: [1453, "competition"],
  abbott: [55350, "comedy"], challenge: [2100, "competition"], housewives: [49980, "reality"], loveisblind: [46167, "dating"], bachelor: [914, "dating"], topchef: [295, "competition"],
  jeopardy: [2193, "quiz"], thefloor: [69603, "quiz"], beastgames: [75430, "competition"], voice: [70, "competition"], idol: [288, "competition"], runway: [687, "competition"],
  nextlevelchef: [55426, "baking"], masterchef: [324, "baking"], isitcake: [60662, "baking"], pottery: [7520, "baking"], physical100: [66547, "competition"], squidgame: [43687, "drama"],
  bridgerton: [42966, "drama"], dragon: [44778, "drama"], strangerthings: [2993, "drama"], lastofus: [46562, "drama"], slowhorses: [45039, "drama"], diplomat: [60213, "drama"],
  euphoria: [28826, "drama"], industry: [45501, "drama"], pluribus: [86175, "drama"], shrinking: [58323, "comedy"], spectrum: [61474, "dating"], office: [526, "comedy", "The Office"],
  friends: [431, "comedy"], scrubs: [532, "comedy"],
};
const day = (d) => d.toISOString().slice(0, 10);
const plus = (d, n) => day(new Date(Date.parse(`${d}T12:00:00Z`) + n * 864e5));

/** What the page says of a show on a day (the page has the same rule: src/front2/yours/lead.js). */
async function rule() {
  const js = esbuild.buildSync({ entryPoints: [path.join(ROOT, "src", "front2", "yours", "lead.js")], bundle: true, write: false, format: "cjs", platform: "node" }).outputFiles[0].text;
  const m = { exports: {} };
  new Function("module", "exports", "require", js)(m, m.exports, require);
  return m.exports;
}

(async () => {
  if (args.includes("--check")) {
    const on = arg("on", day(new Date()));
    const { standing, lineup } = await rule();
    const { shows, made } = JSON.parse(fs.readFileSync(FILE, "utf8"));
    const said = shows.map((s) => [s, standing(s, on)]);
    const of = (k) => said.filter(([, w]) => w.is === k);
    for (const k of ["on", "soon", "fresh"]) console.log(`${k}: ${of(k).map(([s, w]) => `${s.name}${w.says ? ` (${w.says})` : ""}`).join(", ") || "nothing"}`);
    console.log(`leads with: ${lineup(shows, on).slice(0, 12).map((s) => s.name).join(", ")}`);
    console.log(`made ${made}, ${shows.length} shows, ${shows.filter((s) => s.art?.near).length} cut out`);
    const near = of("on").length + of("soon").filter(([, w]) => w.from <= plus(on, 31)).length;
    if (!near) {
      console.error(`On ${on} nothing in the list is on, or starts within a month: it's time to bring in new shows.`);
      process.exit(1);
    }
    return;
  }
  const kit = esbuild.buildSync({ entryPoints: [path.join(ROOT, "src", "front2", "kit", "shows.js")], bundle: true, write: false, format: "cjs", platform: "node" }).outputFiles[0].text;
  const m = { exports: {} };
  new Function("module", "exports", kit)(m, m.exports);
  const { SHOWS } = m.exports;
  const where = JSON.parse(fs.readFileSync(path.join(MADE, "a", "where.json"), "utf8"));
  const looks = fs.existsSync(path.join(MADE, "tv", "looks.json")) ? JSON.parse(fs.readFileSync(path.join(MADE, "tv", "looks.json"), "utf8")) : {};
  const today = day(new Date());
  fs.mkdirSync(path.join(MADE, "tv"), { recursive: true });
  const shows = [];
  for (const [key, [id, kind, called]] of Object.entries(LIST)) {
    const t = await (await fetch(`https://api.tvmaze.com/shows/${id}?embed[]=seasons&embed[]=episodes`)).json();
    // Its regular episodes' own dates (the list has no specials in it): the season's "end" may be a holiday special's, or not reached yet a week after the finale.
    const seasons = t._embedded.seasons
      .map((s) => {
        const dates = [...new Set(t._embedded.episodes.filter((e) => e.season === s.number && e.type === "regular" && e.airdate).map((e) => e.airdate))].sort();
        const from = dates[0] ?? s.premiereDate;
        const last = dates.at(-1);
        const over = last && last < today && (!s.episodeOrder || dates.length >= s.episodeOrder || t._embedded.episodes.filter((e) => e.season === s.number).length >= s.episodeOrder || (s.endDate ?? "") <= today);
        return { n: s.number, from, ...(over ? { to: last } : dates.length ? { dates: dates.filter((d) => d >= plus(today, -10)).slice(0, 20) } : {}) };
      })
      .filter((s) => s.from && (s.to ?? s.from) > plus(today, -365));
    const jpg = path.join(MADE, "tv", `${key}.jpg`);
    if (t.image && !fs.existsSync(jpg)) fs.writeFileSync(jpg, Buffer.from(await (await fetch(t.image.original)).arrayBuffer()));
    const w = SHOWS[key];
    const has = STALE.has(key) ? null : where[key];
    const a = (f) => (fs.existsSync(path.join(MADE, "a", f)) ? `a/${f}` : undefined);
    const words = w && Object.fromEntries(["lines", "who", "one", "ask", "gone", "score", "bingo", "say", "chat"].map((k) => [k, w[k]]));
    shows.push({
      key, name: called ?? w?.name ?? t.name, kind, seasons,
      art: { poster: `a/${key}.small.webp`, ...(has ? { near: a(`${key}.near.s.webp`), nearWide: a(`${key}.near.webp`), far: a(`${key}.far.webp`), wide: a(`${key}.wide.webp`), size: [has.w, has.h], at: has.near, over: { severance: -0.17, survivor: 0.02, bakeoff: 0.1, taskmaster: -0.02, pitt: -0.1, hellskitchen: 0 }[key] ?? 0 } : { big: a(`${key}.big.webp`) }) },
      look: w ? { c: w.colour, deep: w.deep, glow: w.glow } : looks[key],
      ...words,
      ...(key === "survivor" ? { cast: ["savannah-louie", "jawan-pitts", "sophi-balerdi", "steven-ramm", "mc-chukwujekwu", "alex-moore", "rizo-velovic", "kristina-mills", "nate-moore", "sage-ahrens-nichols", "jason-treul", "shannon-fairweather"].map((n) => `a/cast/survivor-49/${n}.webp`) } : {}),
    });
    console.log(`${key}: ${seasons.map((s) => `${s.n} ${s.from} ${s.to ? `over ${s.to}` : `next ${(s.dates ?? []).find((d) => d >= today) ?? "?"}`}`).join(", ") || "no season within a year"}${has ? ", cut out" : ""}`);
    await new Promise((r) => setTimeout(r, 300));
  }
  // The game on: no show, and it's on every week there's a season.
  shows.splice(5, 0, { key: "nfl", name: "The Big Game", kind: "sport", lines: ["The Big", "Game"], seasons: [{ from: "2026-09-10", dates: Array.from({ length: 19 }, (_, i) => plus("2026-12-20", i * 7)).filter((d) => d <= "2027-02-14") }], art: { far: "a/night-football.webp", wide: "a/night-football.webp" }, look: { c: "#2f7d3a", deep: "#06120c", glow: "#d9f27a" } });
  fs.writeFileSync(FILE, JSON.stringify({ v: 1, made: today, shows }, null, 1) + "\n");
  console.log(`${shows.length} shows`);
})();
