// A scripted show's characters in costume, from its own wiki (src/lib/game/costume-match.ts, src/lib/server/costume-photos.ts): whose a file is, which of several goes with the others', and
// never somebody from another version of it. Made-up people and a wiki of its own; the real ones: scripts/dev-test/costume-photos.js. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the engine */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { matchCostumes, wikiNames } = jiti("../src/lib/game/costume-match.ts");
const { costumePhotos } = jiti("../src/lib/server/costume-photos.ts");

const file = (title, o = {}) => ({ title: `File:${title}`, width: 600, height: 750, mime: "image/jpeg", url: `https://static.wikia.nocookie.net/zt/images/${title.replace(/ /g, "_")}/revision/latest?cb=1`, ...o });
const names = (m) => Object.fromEntries([...m].map(([who, url]) => [who, decodeURIComponent(url.split("/").pop())]));
const CAST = ["Hal Potts", "Professor Minnie Gall", "Ron Wells", "Ginny Wells", "Neville Long"];

test("a file is whoever it's named for: whole names, a longer first name, a last name only one of them has", () => {
  const got = names(matchCostumes([file("Hal Potts promo ZTTV.jpg"), file("Professor Gall promo ZTTV.jpg"), file("Ronald Wells promo ZTTV.jpg"), file("Wells promo ZTTV.jpg")], CAST));
  assert.deepEqual(got, { "Hal Potts": "Hal_Potts_promo_ZTTV.jpg", "Professor Minnie Gall": "Professor_Gall_promo_ZTTV.jpg", "Ron Wells": "Ronald_Wells_promo_ZTTV.jpg" });
});
test("never the show's own name, a poster, a badge, two people, a wide still or a video", () => {
  const no = [
    file("Hal Potts and the Glass Door.jpg"),
    file("Hal Potts Christmas Poster.jpg"),
    file("Hal Potts Season 1.jpg"),
    file("Hal Potts badge.jpg"),
    file("Hal and Ginny.jpg"),
    file("Hal Potts Still 01.jpg", { width: 1600, height: 900 }),
    file("Hal Potts tiny.jpg", { width: 120, height: 150 }),
    file("Hal Potts trailer", { mime: "video/youtube" }),
  ];
  assert.deepEqual(names(matchCostumes(no, CAST)), {});
});
test("of several, the one that goes with the others'", () => {
  const got = names(matchCostumes([file("Hal Potts smiling.jpg"), file("Hal Potts promo.jpg"), file("Neville Long promo 2.jpg"), file("Ginny Wells promo.jpg")], CAST));
  assert.equal(got["Hal Potts"], "Hal_Potts_promo.jpg");
  assert.equal(got["Neville Long"], "Neville_Long_promo_2.jpg");
});
test("what a wiki's called", () => {
  assert.deepEqual(wikiNames("The Glass Door").slice(0, 4), ["theglassdoor", "glassdoor", "the-glass-door", "glass-door"]);
  assert.equal(wikiNames("Law & Order (US)")[0], "lawandorder");
});

// A wiki of the books and the films too: its people's own pages say nothing of this show's actors, and one page is this version's.
const PEOPLE = [
  { name: "Hal Potts", playedBy: "Al One" },
  { name: "Ginny Wells", playedBy: "Bea Two" },
  { name: "Neville Long", playedBy: "Cy Three" },
  { name: "Ron Wells", playedBy: "Di Four" },
];
const wiki = ({ page = [], own = {}, name = "halpotts" }) => {
  const asked = [];
  const read = async (w, q) => {
    asked.push(w);
    if (w !== name) return null;
    if (q.list === "search") return { query: { search: page.length || Object.keys(own).length ? [{ title: "The series" }, { title: "Al One" }] : [] } };
    if (q.generator === "images") return { query: { pages: Object.fromEntries((q.titles === "The series" ? page : []).map((f, i) => [i, { title: f.title, imageinfo: [f] }])) } };
    return { query: { pages: Object.fromEntries(Object.entries(own).map(([title, o], i) => [i, { title, original: { source: `https://static.wikia.nocookie.net/zt/images/${title.replace(/ /g, "_")}_own.png/revision/latest`, width: 400, height: 500 }, revisions: [{ slots: { main: { "*": o } } }] }])) } };
  };
  return { read, asked };
};
test("the page of this version, then whoever's own page says this show's actor plays them", async () => {
  const w = wiki({ page: [file("Hal Potts promo.jpg"), file("Ginny Wells promo.jpg"), file("Neville Long promo.jpg")], own: { "Ron Wells": "{{Infobox|name=Ron Wells|hair=red}}" } });
  assert.deepEqual(Object.keys(names(await costumePhotos("Hal Potts", PEOPLE, w.read))).sort(), ["Ginny Wells", "Hal Potts", "Neville Long"], "Ron's page is about every Ron there's been");
  const said = wiki({ page: [file("Hal Potts promo.jpg"), file("Ginny Wells promo.jpg"), file("Neville Long promo.jpg")], own: { "Ron Wells": "{{Infobox|name=Ron Wells|portrayer=[[Di Four]]}}" } });
  assert.equal(names(await costumePhotos("Hal Potts", PEOPLE, said.read))["Ron Wells"], "Ron_Wells_own.png");
});
test("a picture or two isn't a set, no wiki is nothing, and nobody's asked without the actors' names", async () => {
  assert.equal((await costumePhotos("Hal Potts", PEOPLE, wiki({ page: [file("Hal Potts promo.jpg")] }).read)).size, 0);
  const none = wiki({ name: "elsewhere" });
  assert.equal((await costumePhotos("Hal Potts", PEOPLE, none.read)).size, 0);
  assert.ok(none.asked.length >= 2, "it tried what the wiki could be called");
  const quiet = wiki({ page: [file("Hal Potts promo.jpg")] });
  assert.equal((await costumePhotos("Hal Potts", PEOPLE.map((p) => ({ name: p.name })), quiet.read)).size, 0);
  assert.deepEqual(quiet.asked, []);
});
