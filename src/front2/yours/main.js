// Yours (docs/design-round/front-page-2.md, C): any show, so every part of the page is another one. Which ones, and what's said of when they're on, comes from
// the list beside the page (docs/FRONT-SHOWS.md, lead.js). Somebody's own, typed or picked, is all of it from then on.
//
// A swipe is a page of the story (beats.js): what a part shows is the beat's, and what moves by itself in it goes by the clock (timed.js), never by the thumb.
import "./fit.js";
import { $, $$, between, clamp, make, mix, out, put, reduce, scroller, src, view, whileSeen, wideScreen } from "../kit/kit.js";
import { deal } from "../kit/deal.js";
import { ROOMS } from "../kit/party.js";
import { doors, follow, night, talk, typed } from "../kit/pieces.js";
import { sports } from "../kit/seasons.js";
import { KINDS, anyShow, face, ours } from "../kit/shows.js";
import { LEAGUES, SPOKEN } from "../kit/sports.js";
import { SIDES, lightOf, own, side } from "../kit/marks.js";
import { beats } from "./beats.js";
import { codeOf, doorOf } from "./codes.js";
import { DEALS, FIRSTS, filled, games as fiveOf } from "./games.js";
import { castOf, lineup, standing } from "./lead.js";
import { IDEAS, dealt as inTurn } from "./ideas.js";
import { line } from "./line.js";
import { home as inHand, watched } from "./hand.js";
import { board } from "./pace.js";
import { party } from "./party.js";
import { match } from "./sport.js";
import { lift, steps } from "./steps.js";
import { BOOKS, OWN_ON, ROUND, scoring } from "./scores.js";
import { plays } from "./timed.js";
import { channels, stats as statsOf } from "./watch.js";
import { H, set, stage, world } from "./world.js";

const part = (n) => $(`[data-part="${n}"]`);
/** Phones with the app's own screens in them, a part at a time, till they've been chosen: ?phones=party-b,pace,along,watch, or ?phones=all. Without it the page is as it was. */
const asked = (/[?&]phones=([\w,-]*)/.exec(location.search) ?? [])[1]?.split(",") ?? [];
const phones = (k) => (asked.includes(`${k}-b`) ? "b" : asked.includes(k) || asked.includes("all") ? "a" : null);
const wide = wideScreen();
document.documentElement.classList.toggle("rooms-on", ROOMS);
const cap = (s) => s[0].toUpperCase() + s.slice(1);

// ---------- the list ----------

const d = new Date();
/** Today, on this phone's own calendar; ?on=2027-02-01 on a page of our own, to see another day's. */
const today = (/on=(\d{4}-\d\d-\d\d)/.exec(location.search) ?? [])[1] ?? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** A show with everything the page says of one: its own words, else its kind's. */
function dress(s) {
  const at = s.any ? null : standing(s, today);
  return { ...KINDS[s.kind ?? "contest"], ...s, cast: castOf(s), c: s.look?.c ?? s.colour, deep: s.look?.deep ?? s.deep, glow: s.look?.glow ?? s.glow, lines: s.lines ?? anyShow(s.name).lines, at, when: at && at.is !== "fresh" ? at.says : "" };
}
const list = JSON.parse($("#shows").textContent).shows.map(dress);
/** The four leagues, the one in season first (kit/seasons.js), each as the page has a show. */
const SPORTS = sports(today).map((x) => ({ ...dress(LEAGUES[x.league]), at: { is: x.on ? "on" : "any", says: x.says }, when: x.says, on: x.on }));
// One of the first four is a sport; the next ones come round later.
const lead = lineup(list, today);
SPORTS.filter((s) => s.on).forEach((s, i) => lead.splice(1 + i * 6, 0, s));
/** The one the page types and makes as you watch: people know it, it has a picture, and it isn't one of the first few they've just seen (nor on the wall). */
const TYPED = ["challenge", "bakeoff", "whitelotus", "taskmaster"].map((k) => list.find((s) => s.key === k)).find((s) => s?.art?.near && !lead.slice(0, 5).includes(s)) ?? lead[5];
const ownOf = (name) => dress({ ...anyShow(name) });

/** Somebody's own, once they've said. */
let mine = null;
const used = new Set();
/** The next show in the page's order that's asked for, and that no other part has. */
const next = (want = () => true) => {
  const s = lead.find((x) => !used.has(x.key) && want(x)) ?? lead.find((x) => !used.has(x.key) && x.kind !== "sport") ?? lead.find(want) ?? lead[0];
  used.add(s.key);
  return s;
};
const show = {};
/** Their photos are of all of them, head to foot, under their names: too small on a card, so they're only on their own page. */
const SMALL = new Set(["dragrace", "traitors"]);
function plan() {
  used.clear();
  const only = (s) => mine ?? s;
  // The first screen has the first six to itself; the parts take theirs so that no two together are alike.
  const has = (k) => (s) => s.kind === k;
  const soon = lead.find((s) => s.at.is === "soon" && !s.turn && s.score !== KINDS[s.kind].score) ?? lead.find((s) => s.at.is === "soon");
  if (soon) used.add(soon.key);
  // Whoever's in a game is somebody: a show whose people we can show, a different one each time.
  // Survivor's always one: the number's Survivor's.
  const number = list.find((s) => s.key === "survivor");
  const cast = lead.filter((s) => s.cast && !SMALL.has(s.key) && s !== TYPED && (s === number || s.key !== soon?.key)).sort((a, b) => (b === number) - (a === number) || (a.turn ?? 9) - (b.turn ?? 9)).slice(0, 4);
  cast.forEach((s) => used.add(s.key));
  // What's just been typed, then one after another; and a moment of your own on a show, never a sport (nobody looks a play up). Theirs, on their own page: only it.
  const by = (k) => SPORTS.find((x) => x.key === k) ?? list.find((x) => x.key === k);
  used.add(TYPED.key);
  show.made = mine ? [mine] : [...new Set([TYPED, ...ROUND.map(by).filter(Boolean)])];
  show.own = mine && mine.kind !== "sport" ? mine : (by(OWN_ON) ?? lead[0]);
  show.along = only(next(has("drama")));
  // The big ones again where a part's one show long (the user, 2026-12-23: "I want more popular shows shown first").
  const big = (k) => list.find((x) => x.key === k);
  // (A season somebody's behind on is a show's: nobody's four episodes behind on football.)
  show.pace = mine && mine.kind !== "sport" ? mine : (big("amazingrace") ?? next((s) => s.at.is === "on" && s.kind !== "sport"));
  show.night = only(big("dwts") ?? next((s) => s.kind === "baking" || s.kind === "competition"));
  show.typed = mine ?? list.find((s) => s.key === "bigbrother") ?? lead[0];
  show.games = [only(cast[1] ?? cast[0]), only(cast[2] ?? cast[0]), only(SPORTS[0]), only(cast[3] ?? cast[1] ?? cast[0]), only(cast[0]), only(cast[0])];
  show.soon = mine ? (mine.at?.is === "soon" ? mine : null) : (soon ?? null);
  // Three that anybody might have on: two everybody knows, and one that's coming.
  const watched = [big("bigbrother") ?? next((s) => s.at.is === "on" && s.kind !== "sport"), number, soon ?? lead.find((s) => s.kind === "drama")].filter(Boolean);
  show.watch = (mine ? [mine, ...watched.filter((s) => s.key !== mine.key)] : watched).slice(0, 3);
  // (In a phone it's the couch's own three, whatever somebody's typed: what's in it is the app's.)
  if (phones("watch")) show.watch = ["dwts", "severance", "amazingrace"].map(big);
  show.end = mine;
}

// ---------- what each part says of its show ----------

/** Where the eight of a sport's bracket are on the list of twelve, the last of them yours. */
const EIGHT = [0, 1, 5, 10, 9, 7, 2, 4];
const eightOf = (l) => Array.from({ length: 12 }, (_, i) => (EIGHT.includes(i) ? side(l, LEAGUES[l].eight[EIGHT.indexOf(i)]) : ""));
/** Who's on the cards, a set a game: this season's cast, each photo in its frame; the sides; or, for a show whose cast we've not been given, twelve numbers. */
const setsOf = () => {
  const people = (s) => s.kind === "sport" ? Object.keys(SIDES[s.league]).slice(0, 12).map((k) => side(s.league, k)) : (s.cast ? s.cast.map((u) => `<img class="d-photo" ${src(u)} alt="">`) : Array.from({ length: 12 }, (_, i) => `<b class="d-no wide">${i + 1}</b>`));
  return [people(show.games[0]), people(show.games[1]), mine ? people(mine) : eightOf(SPORTS[0].league), people(show.games[3]), people(show.games[4])];
};
let table;
let tallied;
let chat;
let home;
let played = false;
const type = typed(part("typed"));
const coat = (el, s) => [["--c", s.c], ["--deep", s.deep], ["--glow", s.glow]].forEach(([k, v]) => el.style.setProperty(k, v));
const booked = (x) => ({ name: x.name, rows: BOOKS[x.key] ?? x.score.map(([n, words]) => [Number(n.replace("−", "-")), words]), from: x.kind === "sport" ? "Straight from the game" : "", sides: x.pair?.map((k) => [x.league, k]) });
/** Another show's come up in a part that has several, by itself: behind it too, once its people can be drawn. */
function another(id, s) {
  const a = s.art ?? {};
  const pics = [wide ? a.wide : a.far, wide ? (a.nearWide ?? a.near) : a.near].filter(Boolean).map((u) => Object.assign(new Image(), { src: u }));
  Promise.race([Promise.all(pics.map((p) => p.decode().catch(() => {}))), new Promise((r) => setTimeout(r, 500))]).then(() => page.swap(id, s));
}
function say() {
  for (const n of ["pace", "along", "night", "typed"]) coat(part(n), show[n]);
  coat(part("made"), show.made[0]);
  tallied?.stop();
  tallied = scoring(part("made"), show.made.map(booked), booked(show.own), (i) => another("made0", whole(show.made[i])));
  chat = talk($(".y-talk"), show.along.chat);
  span = [show.along.chat[1][1] + 0.4, show.along.chat.at(-1)[1] + 0.6];
  $("[data-gone]").textContent = show.night.gone;
  home?.stop();
  home = phones("watch") ? inHand(part("watch"), (i) => another("watch", show.watch[i])) : channels(part("watch"), show.watch, (i) => another("watch", show.watch[i]));
  const soon = part("soon");
  soon.hidden = !show.soon;
  if (show.soon) {
    coat(soon, show.soon);
    $("[data-of]", soon).textContent = show.soon.name;
    $("[data-date]", soon).textContent = show.soon.at.date;
    $("[data-days]", soon).textContent = show.soon.at.days;
    $("h2", soon).classList.toggle("long", show.soon.name.length > 12);
  }
  const sets = setsOf();
  table = deal(dealt, { sets, games: GAMES, on: five.is });
  filled(dealt, sets[2]);
  coat(dealt, mine ?? SPORTS[0]);
  words();
  ideas = [];
  idea(!played);
}
/** Where what's true of a show isn't of a sport: its scores are the league's, not our AI's, and nobody goes home. */
const OTHERWISE = {
  "[data-made]": "The points come straight from the game as it’s played. Change what anything’s worth.",
  "[data-diy]": "<b>Nobody has to keep score.</b> Not on a show, and not on a Sunday.",
  "[data-night-says]": "The points add themselves up as they play. You still see yours only when you ask.",
};
const USUAL = Object.fromEntries(Object.keys(OTHERWISE).map((k) => [k, $(k).innerHTML]));
function words() {
  const sport = mine?.kind === "sport";
  for (const k of Object.keys(USUAL)) $(k).innerHTML = sport ? OTHERWISE[k] : USUAL[k];
  five.tell(sport);
}
let ideas = [];
let last;
/** The next idea, on its own show, and none comes round again till they've all been seen; on somebody's own page, the ones that are true of any show, on
 *  theirs. `quietly`: got ready, and not typed yet. */
function idea(quietly) {
  if (!ideas.length) ideas = inTurn(mine ? IDEAS.filter((x) => x.any === "all" || (x.any && mine.kind !== "sport")) : IDEAS, last);
  last = ideas.shift();
  const s = mine ?? SPORTS.find((x) => x.key === last.show) ?? list.find((x) => x.key === last.show) ?? lead[0];
  show.typed = s;
  coat(part("typed"), s);
  page?.swap("typed", s);
  const art = $(".s-art");
  $$("img, .mark", art).forEach((x) => x.remove());
  const a = s.art;
  if (a?.near) art.append(make(`<img alt="" ${src(a.near)} style="width:176px;height:${(176 * a.size[1] * a.at[3]) / (a.size[0] * a.at[2])}px;right:-6px;top:8px">`));
  else if (!s.pair) art.insertAdjacentHTML("beforeend", own(s));
  else art.insertAdjacentHTML("beforeend", side(s.league, (!mine && last.side) || s.pair[0]));
  held = [last.words, last.name, last.how];
  if (!quietly) type.play(held);
}
let held;
$("[data-again]").addEventListener("click", (e) => {
  const icon = $("svg", e.currentTarget);
  if (!reduce) icon.animate([{ transform: "none" }, { transform: "rotate(180deg) scale(1.15)" }, { transform: "rotate(360deg)" }], { duration: 420, easing: "cubic-bezier(.16,1,.3,1)" });
  idea();
});

// ---------- the parts ----------

/** Whether a part of one beat has the screen, by how far past its top the page is; and whether that was from below. */
const here = (px) => px > -view.h * 0.45 && px < view.h * 0.55;
const below = (px) => px > view.h * 0.2;

// Posters by the dozen, each row its own way; and a name that isn't on any of them goes into the box.
const rank = (s) => s.turn ?? (s.front ? 9 + s.front : s.art?.near ? 50 : 99);
// (A phone's has sixty: as many as go past, and no more to fetch.)
const posters = list.filter((s) => s.art?.poster && s !== TYPED).sort((a, b) => rank(a) - rank(b)).slice(0, wide ? 160 : 50);
/** A side's letters as a tile, as big as a poster: every sixth one on the wall. */
const tile = (l, k) => `<div class="y-tile" style="--b:${lightOf(l, k)}">${side(l, k)}<small class="cap">${LEAGUES[l].short}</small></div>`;
const tiles = [0, 1, 2, 3].flatMap((i) => SPORTS.filter((s) => s.on).map((s) => tile(s.league, LEAGUES[s.league].tiles[i])));
const LANES = wide ? 4 : 6;
let lanes = [];
const hang = () => {
  $(".y-rows").innerHTML = Array.from({ length: LANES }, (_, r) => {
    const row = posters.filter((_, i) => i % LANES === r).map((s) => `<img ${src(s.art.poster)} alt="" fetchpriority="low" decoding="async">`);
    [2, 6].forEach((at, i) => tiles.length && row.splice(at + (r % 3), 0, tiles[(r + i * LANES) % tiles.length]));
    return `<div class="y-lane"><div>${[...row, ...row, ...(wide ? row : [])].join("")}</div></div>`;
  }).join("");
  lanes = $$(".y-lane");
};
const box = $("[data-name-one] span");
/** The name that isn't on the wall, typing itself once the wall's there. */
const spell = plays([[0, 0], [650, 0], [650 + TYPED.name.length * 72, 1]], (t) => {
  const n = Math.round(t * TYPED.name.length);
  if (box.textContent.length !== n) box.textContent = TYPED.name.slice(0, n);
});
const wall = (px) => {
  // The rows go by as the page does, each its own way.
  const t = clamp(px / view.h, -1, 1);
  lanes.forEach((l, i) => put(l, { x: (i % 2 ? -1 : 1) * t * view.w * (0.3 + (i % 3) * 0.09) }));
  spell(here(px), below(px));
};
const nameIt = () => {
  scrollTo({ top: 0, behavior: "instant" });
  input.focus({ preventScroll: true });
};
$("[data-name-one]").addEventListener("click", nameIt);

/** Where a part's words end, on a phone: nobody's face is under them. */
const saidTo = {};
/** How far down somebody has to stand for their hair to be just under those words, drawn at `size` of themself. */
const under = (id, stands, size) => (wide || !stands ? 0 : saidTo[id] + 2 - stands.top - stands.h * (1 - size));
const scoreList = $(".a-lists");
const room = () => {
  for (const id of ["made", "watch"]) {
    const l = $(".y-say", part(id));
    saidTo[id] = l.offsetTop + l.offsetHeight;
  }
  // What's from there to the list is a game's two sides'.
  const pair = $(".a-sides", part("made"));
  if (pair) scoreList.style.setProperty("--room", `${Math.max(0, scoreList.offsetTop + scoreList.offsetHeight - pair.parentElement.offsetHeight - saidTo.made - 12)}px`);
};

/** The episode's clock goes by itself, from just after the second thing anybody said to the last of them. */
const tick = [$(".y-clock b"), $(".y-clock u")];
let span = [0, 45];
const along = plays([[0, 0], [900, 0], [6600, 1]], (t) => {
  const m = mix(...span, t);
  tick[0].textContent = `${Math.floor(m)}:${String(Math.floor((m % 1) * 60)).padStart(2, "0")}`;
  put(tick[1], { sx: Math.max(0.001, m / 62) });
  chat?.at(m);
});

const todo = $$(".y-todo li");
const soon = plays([[0, 0], [760, 0.6]], (p) => {
  put($(".y-days"), { y: mix(50, 0, out(between(p, 0, 0.3))), o: between(p, 0, 0.16) });
  todo.forEach((li, i) => put(li, { x: mix(view.w * 0.7, 0, out(between(p, 0.04 + i * 0.12, 0.3 + i * 0.12))), o: between(p, 0.04 + i * 0.12, 0.14 + i * 0.12) }));
});

const dealt = $(".g-deal");
/** Letters have no card behind them, and one that's out is fainter; somebody's own people do. */
const GAMES = DEALS.map((g, i) => (i === 2 ? { ...g, at: (...a) => { const p = g.at(...a); return mine ? p : { ...p, plate: 0, dim: 0, o: (p.o ?? 1) * (1 - (p.dim ?? 0)) }; } } : g));
const five = fiveOf(part("games"), () => table);
const sport = match(part("sport"), SPORTS);
const playing = party(part("party"), phones("party"));
const pace = board(part("pace"), phones("pace"));
const beside = phones("along") && watched(part("along"));
const counted = statsOf(part("stats"));
/** An episode at a time to where you are, then sorted another way, and another: for whoever asks for less, sorted once. */
const stats = plays([[0, 0], [350, 0.04], [2500, 0.56], [4300, 0.56], [4301, 0.7], [6200, 0.7], [6201, 0.9]], (p) => counted.run(p), 0.56);

// ---------- the stops ----------

const top = (n) => () => part(n).getBoundingClientRect().top + scrollY;
/** The first screen's world is several by turns, each going over the last; the page comes with "any show" in it. */
const heroes = $(".heroes");
let turn = -1;
function hero(s) {
  const el = world(s);
  const come = () => {
    heroes.append(el);
    set(el, s);
    if (reduce) return $$(".world", heroes).slice(0, -1).forEach((o) => o.remove());
    el.classList.add("coming");
    setTimeout(() => {
      el.classList.remove("coming");
      while (heroes.firstElementChild !== el && heroes.contains(el)) heroes.firstElementChild.remove();
    }, 620);
  };
  stops[0].show = s;
  coat($("#hero"), s);
  // Once its people can be drawn, so nobody's late to their own entrance.
  const near = $(".w-near", el);
  return Promise.race([near?.decode ? near.decode().catch(() => {}) : null, new Promise((r) => setTimeout(r, 900))]).then(() => stops[0].show === s && (come(), clock.draw()));
}
let unset = false;
const aside = wide ? 0 : -view.w * 0.3;
const stops = [
  { id: "hero", show: lead[0], at: () => 0, world: () => heroes, pose(p, s) {
    if (unset && heroes.offsetParent !== null) {
      set(heroes.lastElementChild, stops[0].show);
      unset = false;
    }
    return { name: 1 - clamp(s * 2.2), nameY: -s * H() * 0.5, y: 0 };
  } },
  { id: "wall", show: { ...lead[0], c: "#1c2236", deep: "#07080d", glow: "#8f9bbd", kind: "sport", lines: [], art: null, when: "" }, at: top("wall"), pose: () => ({}) },
];
/** A poster that's a scene of its own is shown as it is (pictures.py, SCENES). */
const whole = (s) => (wide || !s.art?.scene ? s : { ...s, scene: true, lines: [], art: { far: s.art.scene } });
function lay() {
  stops.length = 2;
  const add = (id, s, pose, at = top(id), over = null) => {
    const stop = { id, show: s, at, over, pose: (...a) => pose(...a, stop.show) };
    stops.push(stop);
  };
  // In a part that's held, the next one's comes in with its state.
  const held = (id, k) => top(id)() + k * grip.step(part(id));
  const within = (id, k) => [() => held(id, k), () => [held(id, k - 0.84), held(id, k - 0.2)]];
  // Whoever's in it is seen between the words and the list, their hair just under the words: one of them to the left, more across. A game's two sides are the
  // list's own (scores.js).
  const scored = (p, _, stands, s) => {
    const a = s.art;
    const crowd = a?.near && (a.size[0] * a.at[2]) / (a.size[1] * a.at[3]) > 1.6;
    const size = wide || !stands ? 1 : crowd ? 0.88 : 0.72;
    return { x: a?.near && !crowd ? aside * 0.62 : 0, y: under("made", stands, size), s: size, o: s.kind === "sport" ? (wide ? 0.9 : 0) : a?.near ? 1 : 0.6, veil: s.scene ? 0 : 0.18, far: s.scene ? 1 : 1.04 };
  };
  add("made0", whole(show.made[0]), scored, top("made"));
  add("made1", whole(show.own), scored, ...within("made", 1));
  show.games.forEach((s, i) => add(`games${i}`, s, () => ({ x: wide ? 0 : view.w * 0.2, o: s.art?.near ? 0.26 : 0, veil: 0.76 }), ...(i ? within("games", FIRSTS[i]) : [top("games")])));
  add("typed", show.typed, () => ({ x: wide ? -view.w * 0.3 : view.w * 0.1, o: 0.3, veil: 0.74 }));
  add("sport", { ...lead[0], c: "#123", deep: "#07080c", glow: "#fff", kind: "sport", lines: [], art: null, when: "", name: "Any game" }, () => ({ o: 0 }));
  add("party", { ...lead[0], c: "#2f7d3a", deep: "#06120c", glow: "#d9f27a", kind: "sport", lines: [], when: "", name: "Football", art: SPORTS.find((x) => x.league === "nfl").art }, (p) => ({ o: 0, far: mix(1.02, 1.12, p), foot: 0.5, veil: 0.2 }));
  if (phones("pace")) add("pace", list.find((x) => x.key === "amazingrace"), () => ({ o: 0, veil: 0.4 }));
  else add("pace", show.pace, () => ({ x: view.w * 0.2, o: 0.24, veil: 0.66 }));
  if (phones("along")) add("along", list.find((x) => x.key === "severance"), () => ({ o: 0, far: 1.3, veil: 0.62 }));
  else add("along", show.along, () => ({ x: wide ? 0 : view.w * 0.1, s: 1.04, veil: 0.22 }));
  add("night", show.night, () => ({ x: 0, y: wide ? 0 : -H() * 0.2, veil: 0.1 }));
  if (phones("watch")) add("watch", show.watch[0], () => ({ o: 0, far: 1.2, veil: 0.5 }));
  else add("watch", show.watch[0], (p, _, stands) => ({ x: wide ? view.w * 0.1 : view.w * 0.08, y: under("watch", stands, 0.84), s: wide ? 1 : 0.84, veil: 0.06 }));
  add("stats", { ...lead[0], c: "#23315c", deep: "#080c18", glow: "#ffb45a", kind: "sport", lines: [], art: null, when: "", name: "Survivor" }, () => ({ veil: 0 }));
  if (show.soon) add("soon", show.soon, () => ({ x: wide ? 0 : view.w * 0.16, veil: 0.12 }));
  stops.push({ id: "end", get show() { return show.end ?? stops[0].show; }, at: top("end"), pose: () => ({ x: wide ? 0 : view.w * 0.14, y: wide ? 0 : -H() * 0.12, veil: wide ? 0.1 : 0.24 }) });
}
const showing = $("[data-showing]");
const roof = $(".k-top");
const bar = $(".y-bar");
const page = stage(stops, (i) => {
  const s = stops[i].show;
  // Only what's drawn in the show's own light and isn't in a part of its own: said to the whole page, every element on it would be worked out again as you go.
  roof.style.setProperty("--deep", s.deep);
  // One yellow button a screen: the party has its own, so the bar's steps back.
  bar.classList.toggle("quiet", stops[i].id === "party" || (stops[i].id === "watch" && !!phones("watch")));
  if (stops[i].id === "end") coat(part("end"), s);
  const name = mine?.name ?? (i > 1 && s.name ? s.name : "Any show");
  showing.textContent = name;
  // One that's wider than the button has two lines of it, smaller: nothing's cut.
  showing.classList.toggle("long", name.length * (wide ? 13.5 : 11.3) > (wide ? 200 : view.w * 0.5 - 64));
});

/** Every part by the name it goes by. (page.html says how many states one that's held has.) */
const PARTS = [["hero", "The top"], ["wall", "Literally any show"], ["made", "It scores itself"], ["games", "Ways to play"], ["typed", "Your own idea"], ["sport", "Works for sports, too"], ["party", ROOMS ? "Throw a watch party" : "Call what happens next"], ["pace", "At your own pace"], ["along", "The comments waited"], ["night", "No peeking"], ["watch", "Or just watch"], ["stats", "The stats"], ["soon", "Starting soon"], ["end", "Get started"]].map(([id, name]) => ({ name, el: id === "hero" ? $("#hero") : part(id) }));
const grip = beats(PARTS.map(({ el }) => ({ el, n: Number(el.style.getPropertyValue("--n")) || 0, free: el === part("end") })));
grip.size();
plan();
lay();
let barAt;
const where = steps(PARTS, grip.all, grip.to);
const one = (id, run) => ({ el: part(id), run: (_, px) => run(px) });
const states = (id, run) => ({ el: part(id), run: (_, px) => run(px, grip.step(part(id))) });
const clock = scroller([
  { el: $("#page"), run: (_, y, real) => (page.draw(y), barAt?.(real), where.run(y)) },
  one("wall", wall),
  states("made", (px, size) => tallied?.run(px, size)),
  states("games", (px, size) => five.run(px, size)),
  one("sport", (px) => sport.run(px)),
  states("party", (px, size) => playing.run(px, size)),
  states("pace", (px, size) => pace.run(px, size)),
  one("along", (px) => (beside ? beside.run(here(px)) : along(here(px), below(px)))),
  one("watch", (px) => home?.run(px)),
  one("stats", (px) => stats(here(px), below(px))),
  one("soon", (px) => soon(here(px), below(px))),
// With a wheel, nothing stays between two: one world and the next, one state and the next. A state's drawn no faster than it can be seen.
], () => [...page.wipes(), ...grip.held().flatMap(({ el, top: t, n }) => Array.from({ length: n }, (_, k) => [t + (k + 0.1) * grip.step(el), t + (k + 0.9) * grip.step(el)]))], () => grip.held().map(({ el, top: t, hold }) => [t, t + hold, grip.step(el) / 520]));

// ---------- saying a show ----------

const input = $("#show");
let alone = !reduce;
/** The first screen goes on to the next show by itself, every second and a half, till somebody says theirs. */
let wait;
const roll = (soonest) => {
  clearTimeout(wait);
  if (!alone || mine) return;
  // Gone by, it waits: nobody's looking, and it's work for a phone that's scrolling.
  if (looked()) return void (wait = setTimeout(roll, 700));
  turn = (turn + 1) % lead.length;
  const s = lead[turn];
  const ahead = lead[(turn + 1) % lead.length].art;
  const start = performance.now();
  Promise.resolve(turn || heroes.firstElementChild ? hero(s) : null).then(() => {
    // The one after's fetched while this one's looked at.
    for (const u of [wide ? ahead?.wide : ahead?.far, wide ? (ahead?.nearWide ?? ahead?.near) : ahead?.near]) if (u) new Image().src = u;
    wait = setTimeout(roll, Math.max(500, 1500 - (soonest ? 0 : Math.min(400, performance.now() - start))));
  });
};
const looked = () => scrollY > view.h * 0.9;
/** The page is theirs: every part of it, from the top to the doors. */
function claim(s) {
  if (mine?.name === s.name) return;
  mine = s;
  clearTimeout(wait);
  plan();
  if (!looked()) hero(s);
  else {
    heroes.replaceChildren();
    const el = world(s);
    heroes.append(el);
    stops[0].show = s;
    // Its name's measured once it can be seen: there's no width to it while it's away.
    unset = true;
  }
  lay();
  say();
  measure();
  page.again();
  clock.size();
  $(".y-now small").textContent = "Your show";
}
let pause;
/** One of the list's or a league, if that's surely what's been typed. */
const known = (t) => SPORTS.find((s) => s.league === SPOKEN[t.trim().toLowerCase()] || s.name.toLowerCase() === t.trim().toLowerCase()) ?? ours(t, list);
let friend = false;
let code = null;
const other = $(".y-or");
/** What the box makes of it: a show, or a friend's code and Join, with the other one offered under it. */
function read() {
  const t = input.value;
  code = codeOf(t, { known: !!known(t), asked: friend, rooms: ROOMS });
  $(".y-ask").classList.toggle("join", !!code?.first);
  $(".y-make").setAttribute("aria-label", code?.first ? "Join your friend" : "See it as a game");
  other.hidden = !code;
  $(".y-how").classList.toggle("off", !!code);
  if (code) other.innerHTML = code.first ? "<b>That looks like a friend’s code.</b> Or make a game of “<span></span>”" : "Is it a friend’s code? <b>Join with <span></span></b>";
  if (code) $("span", other).textContent = code.first ? t.trim() : code.code;
  return code?.first;
}
/** The box asks for a friend's code: from Got a code? at the top. */
const wantCode = () => {
  friend = true;
  input.value = "";
  input.placeholder = "Your friend’s code";
  input.autocapitalize = "characters";
  read();
  nameIt();
};
other.addEventListener("click", () => {
  if (!code?.first) return (location.href = doorOf(code));
  friend = false;
  const t = input.value;
  claim(known(t) ?? ownOf(t));
  $(".y-ask").classList.remove("join");
  other.hidden = true;
  $(".y-how").classList.remove("off");
  code = null;
});
const named = (on) => {
  clearTimeout(pause);
  if (code?.first) return on && (location.href = doorOf(code));
  const t = input.value;
  const s = known(t) ?? (t.trim().length > 1 ? ownOf(t) : null);
  if (s) claim(s);
  if (!on || !s) return;
  input.blur();
  // To where it's scoring.
  grip.to(part("made"));
};
input.addEventListener("input", () => {
  clearTimeout(pause);
  if (read()) return;
  // One of the list's the moment it's surely that; anything else once they've stopped for a breath.
  if (known(input.value)) return named();
  pause = setTimeout(named, 480);
});
input.addEventListener("focus", () => (alone = false));
input.addEventListener("blur", () => {
  if (mine) return;
  alone = !reduce;
  roll();
});
$(".y-ask").addEventListener("submit", (e) => {
  e.preventDefault();
  named(true);
});
// The first touch of the page turns it at once: it isn't a picture.
addEventListener("pointerdown", (e) => e.target.closest?.("a,button,input,form") || looked() || roll(true), { once: true, passive: true });

const nowBtn = $(".y-now");
const strip = $(".y-strip");
const open = (o) => {
  bar.classList.toggle("open", o);
  nowBtn.setAttribute("aria-expanded", String(o));
  strip.inert = !o;
};
nowBtn.addEventListener("click", () => open(!bar.classList.contains("open")));
// A show, a show, a league: whatever they came for is in the first few.
const strung = lead.filter((s) => s.art?.poster);
SPORTS.forEach((s, i) => strung.splice(2 + i * 3, 0, s));
const fillStrip = () => (strip.innerHTML = `<button type="button" class="y-other" data-type>Type<br>any<br>show</button>${strung.map((s) => `<button type="button" data-k="${s.key}" aria-label="${s.name}">${s.kind === "sport" ? tile(s.league, s.pair[0]) : `<img ${src(s.art.poster)} alt="" width="72" height="104">`}</button>`).join("")}`);
strip.addEventListener("click", (e) => {
  if (e.target.closest("[data-type]")) return open(false), nameIt();
  const b = e.target.closest("[data-k]");
  if (!b) return;
  claim(strung.find((s) => s.key === b.dataset.k));
  input.value = mine.name;
  open(false);
});
open(false);

// ---------- and it starts ----------

$(".s-who").innerHTML = ["you", "maya", "riley", "dev"].map((p) => face(p, 30)).join("");
$(".n-table").innerHTML = [["you", "102"], ["maya", "97"], ["sam", "91"]].map(([p, n]) => `<li>${face(p, 38)}<b>${cap(p)}</b><i class="num">${n}</i></li>`).join("");
night(part("night"));
const got = $(".k-top a[href='#code']");
got.setAttribute("href", "#show");
got.addEventListener("click", (e) => (e.preventDefault(), wantCode()));
doors(part("end"));
barAt = follow(bar, $("#hero"), part("end"));

const measure = () => {
  grip.size();
  room();
  page.measure();
  where.measure();
  table?.measure();
  chat?.measure();
  playing.measure();
  pace.measure();
  counted.measure();
};
const again = () => {
  $$(".world", heroes).forEach((el) => set(el, stops[0].show));
  page.resize();
  measure();
  clock.size();
};
line($("#hero"));
addEventListener("load", () => setTimeout(() => scrollY < 4 && lift($("#hero"), part("wall")), 2600));
hero(lead[0]);
turn = 0;
addEventListener("load", () => setTimeout(page.ahead, 700));
measure();
clock.size();
document.fonts.ready.then(again);
// (That's said at once when nothing's asked for the lettering yet: this is when it's here, and a name can be made to fit.)
document.fonts.load('900 99px Archivo').then(again, () => {});
document.body.classList.add("up");
addEventListener("resize", again);
const shown = decodeURIComponent(location.hash.slice(1)).replace(/[+-]/g, " ");
if (shown && !shown.startsWith("see ") && !document.getElementById(location.hash.slice(1))) {
  input.value = shown;
  named();
} else {
  // The second one's fetched with the first.
  const a = lead[1].art;
  addEventListener("load", () => {
    for (const u of [wide ? a.wide : a.far, wide ? (a.nearWide ?? a.near) : a.near]) if (u) new Image().src = u;
    wait = setTimeout(roll, 1100);
  });
}
// On a page of our own, #see-made opens on that part.
const shownPart = /^#see-(\w+)$/.exec(location.hash)?.[1];
if (shownPart && part(shownPart)) addEventListener("load", () => setTimeout(() => grip.to(part(shownPart)), 900));
whileSeen($(".y-type"), () => {
  if (played) return;
  played = true;
  type.play(held);
}, null, 0.3);

// The first screen's drawn before anything under it is made.
requestAnimationFrame(() =>
  setTimeout(() => {
    say();
    hang();
    fillStrip();
    measure();
    clock.size();
  })
);
