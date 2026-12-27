/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// The front page's list of shows (docs/FRONT-SHOWS.md), until the show library makes it: each show's dates and poster from TVmaze's open API (no key), its
// words from src/front2/kit/shows.js, and its cut-out where scripts/front/pictures.py made one.
//
//   node scripts/front/seed-shows.js [--library=<researched seasons, a JSON list: name, season, start, end, tvmazeId, front>]
//                                                    (their dates win over TVmaze's, their order leads, and shows only they have join the wall)
//   ... --front=<folder>                             the library's own folder for this page (scripts/library.js front): seasons.json and casts.json. A season that's
//                                                    coming brings its own poster, so none says last season's name; its casts go to casts.json for casts.py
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

/** The ones that are always first, whatever's on (the user, 2026-12-23: "more popular shows shown first"): on the first screen, the shelf and the wall. */
const TURN = { bigbrother: 1, amazingrace: 2, survivor: 3, dwts: 4, challenge: 5 };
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
  const known = arg("library", "") ? JSON.parse(fs.readFileSync(arg("library", ""), "utf8")) : [];
  const front = arg("front", "");
  const own = front ? JSON.parse(fs.readFileSync(path.join(front, "seasons.json"), "utf8")) : [];
  known.push(...own);
  // A show only the research has: its name, its kind by where it was put, and its poster.
  const mine = new Set(Object.values(LIST).map(([id]) => id));
  for (const s of known) {
    if (!s.tvmazeId || mine.has(s.tvmazeId)) continue;
    mine.add(s.tvmazeId);
    const key = s.name.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 24);
    if (!LIST[key]) LIST[key] = [s.tvmazeId, s.group === "scripted" ? "drama" : /love|bachelor|married|hot to|match|island|wife/i.test(s.name) ? "dating" : /bak|cake|kitchen|chef|cook|food|chopped/i.test(s.name) ? "baking" : "competition", s.name.replace(/\s*\(US\)$/, "").replace(/\s*\((UK|AU|Australia|NZ|Canada)\)$/, " $1")];
  }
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
    const told = known.filter((s) => s.tvmazeId === id);
    for (const s of told.filter((x) => x.start)) {
      let at = seasons.find((x) => x.n === s.season);
      if (!at) seasons.push((at = { n: s.season, from: s.start }));
      at.from = s.start;
      if (at.dates) at.dates = [...new Set([s.start, ...at.dates])].filter((x) => x >= s.start).sort();
      if (s.end && s.end < today) Object.assign(at, { to: s.end, dates: undefined });
    }
    seasons.sort((a, b) => (a.from < b.from ? -1 : 1));
    // Who's in it, a season at a time (scripts/front/casts.py): the page takes the latest that has a whole cast.
    for (const s of seasons) {
      const dir = path.join(MADE, "a", "cast", `${key}-${s.n}`);
      const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^\d+\.webp$/.test(f)).sort((a, b) => parseInt(a) - parseInt(b)) : [];
      if (files.length >= 12) s.cast = files.slice(0, 12).map((f) => `a/cast/${key}-${s.n}/${f}`);
    }
    const first = told.map((s) => s.front).filter(Boolean).sort((a, b) => a - b)[0];
    const jpg = path.join(MADE, "tv", `${key}.jpg`);
    // The season that's coming, in its own picture.
    const next = own.find((s) => s.tvmazeId === id && s.start > today && s.poster);
    if (next) fs.writeFileSync(jpg, Buffer.from(await (await fetch(next.poster.replace("/t/p/w500/", "/t/p/w342/"))).arrayBuffer()));
    else if (t.image && !fs.existsSync(jpg)) fs.writeFileSync(jpg, Buffer.from(await (await fetch(t.image.medium ?? t.image.original)).arrayBuffer()));
    const w = SHOWS[key];
    const has = STALE.has(key) ? null : where[key];
    const a = (f) => (fs.existsSync(path.join(MADE, "a", f)) ? `a/${f}` : undefined);
    const words = w && Object.fromEntries(["lines", "who", "one", "ask", "gone", "score", "say", "chat"].map((k) => [k, w[k]]));
    shows.push({
      key, name: called ?? w?.name ?? t.name, kind, ...(first ? { front: first } : {}), ...(TURN[key] ? { turn: TURN[key] } : {}), seasons,
      art: { poster: a(`${key}.small.webp`), ...(has ? { scene: a(`${key}.scene.webp`), near: a(`${key}.near.s.webp`), nearWide: a(`${key}.near.webp`), far: a(`${key}.far.webp`), wide: a(`${key}.wide.webp`), size: [has.w, has.h], at: has.near, over: { severance: -0.17, survivor: 0.02, bakeoff: 0.1, taskmaster: -0.02, pitt: -0.1, hellskitchen: 0 }[key] ?? 0 } : { big: a(`${key}.big.webp`) }) },
      look: w ? { c: w.colour, deep: w.deep, glow: w.glow } : looks[key],
      ...words,

    });
    console.log(`${key}: ${seasons.map((s) => `${s.n} ${s.from} ${s.to ? `over ${s.to}` : `next ${(s.dates ?? []).find((d) => d >= today) ?? "?"}`}`).join(", ") || "no season within a year"}${has ? ", cut out" : ""}`);
    await new Promise((r) => setTimeout(r, 300));
  }
  if (front) {
    const file = path.join(MADE, "casts.json");
    const casts = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
    for (const [at, list] of Object.entries(JSON.parse(fs.readFileSync(path.join(front, "casts.json"), "utf8")))) {
      const [id, n] = at.split("-").map(Number);
      const key = Object.keys(LIST).find((k) => LIST[k][0] === id);
      if (key && !casts[`${key}-${n}`]) casts[`${key}-${n}`] = list;
    }
    fs.writeFileSync(file, JSON.stringify(casts, null, 1));
  }
  fs.writeFileSync(FILE, JSON.stringify({ v: 1, made: today, shows }, null, 1) + "\n");
  // Which show each is in the listings, for whoever has to know (the page doesn't: src/lib/server/party-shows.ts).
  fs.writeFileSync(path.join(path.dirname(FILE), "tv-ids.json"), `${JSON.stringify(Object.fromEntries(shows.map((s) => [s.key, LIST[s.key][0]]))).replace(/,/g, ",\n")}\n`);
  console.log(`${shows.length} shows`);
})();
