/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// A back season of The Challenge as far as its two wikis go (docs/SURVEY-challenge.md), for `scripts/library.js challenge <season>`: the cast with their
// sides and photos, the episodes, and what happened to everybody, read and held together by src/lib/game/sources/challenge-season.js.
//
//   pages(key)        its two pages, each fetched once into ~/.gys/challenge-sources (CHALLENGE_SOURCES), never into this repo
//   build(file, key)  { file, facts, unsure }: the file with its cast; and what happened, for <season's folder>/facts.json
//
// What happened isn't in the file yet: it's poured into the season's own questions once it has rules, and most seasons change shape in a way a
// rulebook can't say (docs/SHOW-GAPS.md, row 2). So a file made here has no rules, and can't go in as it is.
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const Season = require("../src/lib/game/sources/challenge-season.js");
const Wiki = require("../src/lib/game/sources/wiki-challenge.js");

const DIR = process.env.CHALLENGE_SOURCES || path.join(os.homedir(), ".gys", "challenge-sources");
const UA = { headers: { "user-agent": "Mozilla/5.0 (compatible; GameYourShow library; +https://www.gameyourshow.com)" } };
const SOURCES = { wikipedia: "w", "fan-wiki": "f" };

/** Where the listings have each of its shows: [their show, the season there]. */
function listed(key) {
  const m = /^(AS|USA|WC)?(\d*)$/.exec(key);
  if (!m || !Wiki.TITLES[key]) throw new Error("Which season: challenge 34, or AS5, USA2, WC");
  return [{ AS: 54162, USA: 60545, WC: 67255 }[m[1]] || 2100, Number(m[2] || 1)];
}

async function page(source, key) {
  const p = path.join(DIR, "wiki", `${SOURCES[source]}-${key}.json`);
  if (!fs.existsSync(p)) {
    const r = await fetch(Wiki.urlOf(source, key), UA);
    const t = await r.text();
    // One wiki hasn't a page for every season; the other's is read alone, and says so.
    if (!r.ok || !/^\{"parse"/.test(t)) return null;
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, t);
  }
  return JSON.parse(fs.readFileSync(p, "utf8"));
}
const pages = async (key) => ({ wikipedia: await page("wikipedia", key), "fan-wiki": await page("fan-wiki", key) });

/** Asked of the fan wiki once and kept, 50 at a time: `titles` to { url, width, height }, or null where it hasn't one. */
async function pictures(kind, titles) {
  const p = path.join(DIR, `${kind}.json`);
  const have = fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : {};
  const want = [...new Set(titles)].filter((t) => !(t in have));
  for (let i = 0; i < want.length; i += 50) {
    const some = want.slice(i, i + 50);
    const ask = kind === "files" ? "prop=imageinfo&iiprop=url|size" : "redirects=1&prop=pageimages&piprop=original&pilimit=50";
    const { query } = await (await fetch(`https://thechallenge.fandom.com/api.php?action=query&${ask}&format=json&formatversion=2&titles=${encodeURIComponent(some.join("|"))}`, UA)).json();
    const of = new Map(query.pages.map((x) => [x.title, x.imageinfo?.[0] ?? (x.original ? { ...x.original, url: x.original.source } : null)]));
    const via = new Map([...(query.normalized ?? []), ...(query.redirects ?? [])].map((x) => [x.from, x.to]));
    for (const t of some) {
      let at = t;
      for (let hops = 0; via.has(at) && hops < 3; hops++) at = via.get(at);
      const x = of.get(at);
      have[t] = x ? { url: x.url, width: x.width, height: x.height } : null;
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  if (want.length) fs.writeFileSync(p, JSON.stringify(have, null, 1));
  return have;
}
/** Big enough for a face on somebody's own page. */
const clear = (x) => x && Math.min(x.width, x.height) >= 150;
const sized = (x) => (x.width <= 400 ? x.url : x.url.replace(/\/revision\/latest(?=\?|$)/, "/revision/latest/scale-to-width-down/400"));

/** The season's own portrait of each of its cast, else the one on their own page: { by full name: address }. */
async function faces(fanWiki, cast) {
  const out = new Map();
  if (!fanWiki) return out;
  const listed = Wiki.facesOf(fanWiki);
  const EXT = ["jpg", "png", "jpeg"];
  // (Two seasons' portraits go by a shorter name than their icons do.)
  const named = (x) => [x.file, x.file.replace(/(Gauntlet|Inferno)3$/, (m) => `${m[0]}3`)].flatMap((n) => EXT.map((e) => `File:${n}.${e}`));
  const files = await pictures("files", listed.flatMap((x) => [...named(x), `File:${x.icon}`]));
  const own = await pictures("pages", listed.map((x) => x.who));
  const who = Season.placed(listed.map((x) => x.who), cast);
  for (const x of listed) {
    const c = who.get(x.who);
    // The small one is a face still, where there's no other.
    const hit = named(x).map((f) => files[f]).find(clear) || (clear(own[x.who]) ? own[x.who] : null) || files[`File:${x.icon}`];
    if (c && hit) out.set(c.name, sized(hit));
  }
  return out;
}

async function build(file, key, { make, photo }) {
  const ps = await pages(key);
  const read = Season.factsOf(ps);
  if (!read.facts.length) throw new Error(`No chart on either page for ${key}: it wants a reader (docs/SURVEY-challenge.md)`);
  // Everybody's been on the men's list or the women's of some season's page.
  const all = [];
  for (const k of Object.keys(Wiki.TITLES)) all.push(await page("wikipedia", k));
  const f = structuredClone(file);
  const credits = f.cast?.credits?.length ? f.cast.credits : await make.creditsOf(f);
  const people = Season.libraryCast(read, Season.genderIndex(all.filter(Boolean)));
  // Their faces from the one place that has everybody's: a season with only some would say who mattered. Then the season's credits, and the whole show's.
  const face = await faces(ps["fan-wiki"], people);
  const shown = await make.photosOf(f, people.map((c) => c.name));
  const cast = people.map((c) => {
    const its = face.get(c.name);
    if (its) return { ...c, photoUrl: its, photoFrom: "The Challenge Wiki" };
    const p = photo(c.name, credits) || (c.goesBy.includes(" ") && photo(c.goesBy, credits)) || shown.get(c.name) || null;
    return { ...c, photoUrl: p || "", photoFrom: !p ? "" : /tvmaze/.test(p) ? "TVmaze" : "TMDB" };
  });
  const sources = Object.keys(SOURCES).filter((s) => ps[s]).map((s) => `https://${s === "wikipedia" ? "en.wikipedia.org" : "thechallenge.fandom.com"}/wiki/${encodeURIComponent(ps[s].parse.title.replace(/ /g, "_"))}`);
  f.cast = { from: "chat", answer: { castaways: cast, sources: [...sources, "https://www.themoviedb.org"] }, credits };
  const guide = Season.againstGuide(ps, read);
  return {
    file: f,
    facts: { season: key, sources, charts: read.charts, how: read.how, odd: read.odd, facts: read.facts.map((x) => ({ ...x, name: Season.fullOf(x.name) })) },
    guide,
    read,
  };
}

module.exports = { build, pages, listed, DIR };
