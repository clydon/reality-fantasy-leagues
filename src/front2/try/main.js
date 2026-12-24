// The try-out (docs/design-round/front-page-2.md): the live page (../yours), with five of its parts each as it is now or another way (pick.js). When they're
// picked, what's picked goes into ../yours and this folder goes.
//
// Yours (docs/design-round/front-page-2.md, C): any show, so every part of the page is another one. Which ones, and what's said of when they're on, comes from
// the list beside the page (docs/FRONT-SHOWS.md, lead.js). Somebody's own, typed or picked, is all of it from then on.
import { $, $$, between, both, clamp, during, fade, go, make, mix, out, put, reduce, scroller, src, view, whileSeen, wideScreen } from "../kit/kit.js";
import { deal } from "../kit/deal.js";
import { PLAYS, changing } from "./was/games.js";
import { ROOMS, party as partyOf } from "./was/party.js";
import { doors, follow, night, talk, typed } from "../kit/pieces.js";
import { sports } from "../kit/seasons.js";
import { KINDS, anyShow, face, ours } from "../kit/shows.js";
import { LEAGUES, SPOKEN } from "../kit/sports.js";
import { SIDES, cityOf, lightOf, own, side } from "../kit/marks.js";
import { codeOf, doorOf } from "./was/codes.js";
import { castOf, lineup, standing } from "./was/lead.js";
import { IDEAS, dealt as inTurn } from "./was/ideas.js";
import { line } from "./was/line.js";
import { lift, steps } from "./was/steps.js";
import { BOOKS, ROUND, scoring } from "./was/scores.js";
import { channels, stats as statsOf } from "./was/watch.js";
import { H, set, stage, world } from "./was/world.js";
import { DEALS, FIRSTS, filled, games as fiveOf, way } from "./games.js";
import { once } from "./sport.js";
import { night as party1, round, thread } from "./party.js";
import { ahead, board, press, years } from "./pace.js";
import { nextGame } from "./tonight.js";
import { clutch } from "./clutch.js";
import { timed } from "./timed.js";
import { dress as choose, letters, now as WAY, rooms } from "./pick.js";

choose();
/** A part, as it is right now: one of its ways has the screen, the rest are put away. */
const part = (n) => $(`[data-part="${n}"]:not([hidden])`) ?? $(`[data-part="${n}"]`);
const ways = (n) => $$(`[data-part="${n}"]`);
const way0 = (n, v = "0") => ways(n).find((x) => x.dataset.v.includes(v));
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
  // What's just been typed, then one after another, the last with a place for a moment of your own (so never a sport: nobody looks a play up).
  const by = (k) => SPORTS.find((x) => x.key === k) ?? list.find((x) => x.key === k);
  used.add(TYPED.key);
  // (Shorter, the last of the four's Survivor: the moment you add is about its rice.)
  const [round, many] = WAY.made === "s" ? [["bigbrother", "nfl", "survivor"], 4] : [ROUND, 7];
  show.made = [...new Set([mine ?? TYPED, ...round.map(by).filter(Boolean)])].slice(0, many);
  if (mine && mine.kind !== "sport") show.made = [...show.made.slice(1, many - 1), mine];
  show.along = only(next(has("drama")));
  // The big ones again where a part's one show long (the user, 2026-12-23: "I want more popular shows shown first").
  const big = (k) => list.find((x) => x.key === k);
  show.pace = only(big("amazingrace") ?? next((s) => s.at.is === "on" && s.kind !== "sport"));
  show.night = only(big("dwts") ?? next((s) => s.kind === "baking" || s.kind === "competition"));
  show.typed = mine ?? list.find((s) => s.key === "bigbrother") ?? lead[0];
  show.games = [only(cast[1] ?? cast[0]), only(cast[2] ?? cast[0]), only(SPORTS[0]), only(cast[3] ?? cast[1] ?? cast[0]), only(cast[0]), only(cast[0])];
  show.soon = mine ? (mine.at?.is === "soon" ? mine : null) : (soon ?? null);
  // Four that anybody might have on: two everybody knows, one that's coming, and one you'd never heard of.
  const watched = [big("bigbrother") ?? next((s) => s.at.is === "on" && s.kind !== "sport"), number, soon ?? lead.find((s) => s.kind === "drama"), list.find((s) => s.key === "taskmaster")].filter(Boolean);
  show.watch = (mine ? [mine, ...watched.filter((s) => s.key !== mine.key)] : watched).slice(0, WAY.watch === "s" ? 3 : 4);
  show.end = mine;
}

// ---------- what each part says of its show ----------

/** Where the bracket's eight stand (deal.js), the last of them yours. */
const EIGHT = [0, 1, 5, 10, 9, 7, 2, 4];
const eightOf = (l) => Array.from({ length: 12 }, (_, i) => (EIGHT.includes(i) ? side(l, LEAGUES[l].eight[EIGHT.indexOf(i)]) : ""));
/** Who's on the cards, a set a game: this season's cast, each photo in its frame; the sides; or, for a show whose cast we've not been given, twelve numbers. */
const setsOf = () => {
  const people = (s) => s.kind === "sport" ? Object.keys(SIDES[s.league]).slice(0, 12).map((k) => side(s.league, k)) : (s.cast ? s.cast.map((u) => `<img class="d-photo" ${src(u)} alt="">`) : Array.from({ length: 12 }, (_, i) => `<b class="d-no wide">${i + 1}</b>`));
  return [people(show.games[0]), people(show.games[1]), mine ? people(mine) : eightOf(SPORTS[0].league), people(show.games[3]), people(show.games[4])];
};
let table;
let deal2;
let tallied;
let chat;
let played = false;
const type = typed(part("typed"));
const coat = (el, s) => [["--c", s.c], ["--deep", s.deep], ["--glow", s.glow]].forEach(([k, v]) => el.style.setProperty(k, v));
function say() {
  for (const n of ["pace", "along", "night", "typed"]) ways(n).forEach((x) => coat(x, show[n]));
  coat(part("made"), show.made[0]);
  tallied?.stop();
  tallied = scoring(part("made"), show.made.map((x) => ({ name: x.name, rows: BOOKS[x.key] ?? x.score.map(([n, words]) => [Number(n.replace("−", "-")), words]), from: x.kind === "sport" ? "Straight from the game" : "", sides: x.pair?.map((k) => [x.league, k]) })));
  chat = talk($(".y-talk"), show.along.chat);
  $("[data-gone]").textContent = show.night.gone;
  home = channels(part("watch"), show.watch);
  const soon = part("soon");
  soon.hidden = !show.soon;
  if (show.soon) {
    coat(soon, show.soon);
    $("[data-of]", soon).textContent = show.soon.name;
    $("[data-date]", soon).textContent = show.soon.at.date;
    $("[data-days]", soon).textContent = show.soon.at.days;
    $("h2", soon).classList.toggle("long", show.soon.name.length > 12);
  }
  table = deal($(".y-deal"), { sets: setsOf(), games: GAMES, on: changes.is });
  coat($(".y-deal"), mine ?? SPORTS[0]);
  // The same five sets, for the games said again: the pool's own pick is on two of its cards, and the league's team on ten.
  const again = setsOf().map((l) => [...l]);
  again[4][8] = again[4][4];
  [0, 1, 2, 3, 7].forEach((from, i) => (again[0][[4, 5, 6, 8, 9][i]] = again[0][from]));
  way(WAY.games);
  deal2 = deal($(".g2-deal"), { sets: again, games: FIVE, on: five.is });
  filled($(".g2-deal"), again[2]);
  coat($(".g2-deal"), mine ?? SPORTS[0]);
  five.tell(mine?.kind === "sport");
  HELD.pace.c.photo(again[1][4]);
  // Who's a man and who's a woman is said only of the cast the show itself says it of.
  changes.drop((i, k) => i === 4 && k === 2 && !!mine && mine.key !== "survivor");
  words();
  ideas = [];
  another(!played);
}
/** Where what's true of a show isn't of a sport: its scores are the league's, not our AI's, and it has no episodes. */
const OTHERWISE = {
  "[data-made]": "The points come straight from the game as it’s played. Change what anything’s worth.",
  "[data-diy]": "<b>Nobody has to keep score.</b> Not on a show, and not on a Sunday.",
  "[data-pace]": "Everybody’s on their own clock. Scores, standings and chat stay shut for you until you’ve watched.",
  "[data-night-says]": "The points add themselves up as they play. You still see yours only when you ask.",
};
const USUAL = Object.fromEntries(Object.keys(OTHERWISE).map((k) => [k, $(k).innerHTML]));
function words() {
  const sport = mine?.kind === "sport";
  for (const k of Object.keys(USUAL)) $(k).innerHTML = sport ? OTHERWISE[k] : USUAL[k];
  DAYS = sport ? LEAGUES[mine.league].days : ["Wed", "Thu", "Sat"];
  strips.forEach((s) => s.eps.forEach((e, i) => (e.textContent = sport ? ["Later", "Seen"][i] : `Ep ${4 + i}`)));
}
let ideas = [];
let last;
/** The next idea, on its own show, and none comes round again till they've all been seen; on somebody's own page, the ones that are true of any show, on
 *  theirs. `quietly`: got ready, and not typed yet. */
function another(quietly) {
  if (!ideas.length) ideas = inTurn(mine ? IDEAS.filter((x) => x.any === "all" || (x.any && mine.kind !== "sport")) : IDEAS, last);
  last = ideas.shift();
  const s = mine ?? SPORTS.find((x) => x.key === last.show) ?? list.find((x) => x.key === last.show) ?? lead[0];
  const idea = [last.words, last.name, last.how];
  show.typed = s;
  coat(part("typed"), s);
  page?.swap("typed", s);
  const art = $(".s-art");
  $$("img, .mark", art).forEach((x) => x.remove());
  const a = s.art;
  if (a?.near) art.append(make(`<img alt="" ${src(a.near)} style="width:176px;height:${(176 * a.size[1] * a.at[3]) / (a.size[0] * a.at[2])}px;right:-6px;top:8px">`));
  else if (!s.pair) art.insertAdjacentHTML("beforeend", own(s));
  else art.insertAdjacentHTML("beforeend", side(s.league, (!mine && last.side) || s.pair[0]));
  held = idea;
  if (!quietly) type.play(idea);
}
let held;
$("[data-again]").addEventListener("click", (e) => {
  const icon = $("svg", e.currentTarget);
  if (!reduce) icon.animate([{ transform: "none" }, { transform: "rotate(180deg) scale(1.15)" }, { transform: "rotate(360deg)" }], { duration: 420, easing: "cubic-bezier(.16,1,.3,1)" });
  // What's typed is what there is to see: up it comes, if it's gone by.
  const at = $(".s-line").getBoundingClientRect().top;
  if (at < 84) go(scrollY + at - 96);
  another();
});

// ---------- the parts, as you go through them ----------

// Posters by the dozen, each row its own way; then a name that isn't on any of them goes into the box.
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
/** What's come to rest still gives a little under a thumb: a held picture goes by a few pixels with it, whatever else it's doing. */
const give = (el, real) => put(el, { y: mix(17, -17, real) });
/** The name that isn't on the wall, typed: by the clock where the part's short, else as far as you've scrolled. */
const write = (t) => {
  const n = Math.round(t * TYPED.name.length);
  if (box.textContent.length !== n) box.textContent = TYPED.name.slice(0, n);
};
const typing = timed([TYPED.name.length * 75], () => write(typing.is[0]));
const wall = (p) => {
  lanes.forEach((l, i) => put(l, { x: (i % 2 ? -1 : 1) * (p - 0.5) * view.w * (0.7 + (i % 3) * 0.16) }));
  if (WAY.wall === "s") typing.to(0, Number(p > 0.36));
  else write(between(p, 0.4, 0.7));
  put($(".y-notin"), { y: mix(90, 0, out(between(p, 0.14, 0.32))), o: between(p, 0.14, 0.24) });
  fade($(".y-wall .y-say p"), 1 - between(p, 0.2, 0.32));
};
const nameIt = () => {
  scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  setTimeout(() => input.focus({ preventScroll: true }), reduce ? 0 : 700);
};
$("[data-name-one]").addEventListener("click", nameIt);

/** Where a part's words end, on a phone: nobody's face is under them. */
const saidTo = {};
/** How far down somebody has to stand for their hair to be just under those words, drawn at `size` of themself. */
const under = (id, stands, size) => (wide || !stands ? 0 : saidTo[id] + 2 - stands.top - stands.h * (1 - size));
const room = () => {
  for (const id of ["made", "pace", "watch"]) {
    const words = $(".y-say", part(id));
    saidTo[id] = words.offsetTop + words.offsetHeight;
  }
  // What's from there to the list is a game's two sides'.
  const sport = $(".a-sides", part("made"));
  if (sport) scoreList.style.setProperty("--room", `${Math.max(0, scoreList.offsetTop + scoreList.offsetHeight - sport.parentElement.offsetHeight - saidTo.made - 12)}px`);
};
const scoreList = $(".a-lists");
const scoresIn = (p, _, __, real) => {
  give(scoreList, real);
  tallied?.run(p);
};

let DAYS = ["Wed", "Thu", "Sat"];
/** Who watches Episode 5 when: the two who couldn't wait, then the train home, then Saturday. */
const WEEK = [["maya", "Wed"], ["dev", "Wed"], ["riley", "Thu"], ["sam", "Sat"]];
$(".y-strips").innerHTML = WEEK.map(([who], i) => `<div class="y-strip1" style="--i:${i}"><i></i><span>${face(who, 52)}<b>${cap(who)}</b><small><em class="num">Ep 4</em><em class="num">Ep 5</em></small></span></div>`).join("");
const strips = $$(".y-strip1").map((el) => ({ blind: el.children[0], who: el.children[1], eps: $$("em", el) }));
const day = $(".y-day b");
const WHEN = [0.12, 0.18, 0.4, 0.62];
const pace = (p) => {
  const word = DAYS[p < 0.34 ? 0 : p < 0.56 ? 1 : 2];
  if (day.textContent !== word) day.textContent = word;
  const beat = p < 0.34 ? 0.06 : p < 0.56 ? 0.34 : 0.56;
  put(day, { x: mix(70, 0, out(between(p, beat, beat + 0.06))), o: during(p, 0.06, 0.1, 0.78, 0.82) });
  strips.forEach((s, k) => {
    const t = both(between(p, WHEN[k], WHEN[k] + 0.12));
    put(s.blind, { y: -t * view.h * 1.1 });
    fade(s.eps[0], 1 - between(p, WHEN[k], WHEN[k] + 0.03));
    fade(s.eps[1], between(p, WHEN[k] + 0.03, WHEN[k] + 0.06));
    put(s.who, { y: -Math.sin(between(p, WHEN[k], WHEN[k] + 0.14) * Math.PI) * 26 });
  });
  fade($(".y-pace .y-say"), 1 - between(p, 0.76, 0.82));
  put($(".y-whole"), { y: mix(40, 0, out(between(p, 0.8, 0.92))), o: between(p, 0.8, 0.88) });
};

const along = (p) => {
  const m = p * 62;
  $(".y-clock b").textContent = `${Math.floor(m)}:${String(Math.floor((m % 1) * 60)).padStart(2, "0")}`;
  put($(".y-clock u"), { sx: Math.max(0.001, p) });
  chat?.at(m);
};

const soon = (p) => {
  put($(".y-days"), { y: mix(50, 0, out(between(p, 0, 0.3))), o: between(p, 0, 0.16) });
  $$(".y-todo li").forEach((li, i) => put(li, { x: mix(view.w * 0.7, 0, out(between(p, 0.12 + i * 0.14, 0.36 + i * 0.14))), o: between(p, 0.12 + i * 0.14, 0.22 + i * 0.14) }));
};

/** On a computer the people go all the way round the number, not only down its sides. */
/** Letters have no card behind them, and one that's out is fainter; somebody's own people do. */
PLAYS[2] = { ...PLAYS[2], at: ((at) => (...a) => { const p = at(...a); return mine ? p : { ...p, plate: 0, dim: 0, o: (p.o ?? 1) * (p.dim ? 0.8 : 1) }; })(PLAYS[2].at) };
const GAMES = wide
  ? [...PLAYS.slice(0, 5), { ...PLAYS[5], at(i, w, h) {
      const a = (i / 12) * Math.PI * 2 + 0.26;
      return { x: view.w / 2 - $(".y-deal").offsetLeft + Math.cos(a) * view.w * 0.43, y: h / 2 + Math.sin(a) * h * 0.56, s: 0.9, r: Math.cos(a) * 9 };
    } }]
  : PLAYS;
const changes = changing($(".y-kinds"), () => table, $(".y-tally"));
const kinds = changes.kinds;
/** How long each has the screen, the number last: the two everybody asks for (the first and the last of them) the longest. */
const HOLDS = [1.35, 1.05, 0.6, 1.1, 1.45, 0.14];
const ENDS = HOLDS.reduce((l, h) => [...l, l.at(-1) + h], [0]);
const LONG = ENDS.at(-1);
/** How far through the part a game is: 1.5 is halfway through the second. And back. */
const gameAt = (p) => {
  const i = Math.max(0, ENDS.findLastIndex((e) => e <= p * LONG));
  return i >= HOLDS.length ? HOLDS.length - 0.7 : i + ((p * LONG - ENDS[i]) / HOLDS[i]) * (i === HOLDS.length - 1 ? 0.3 : 1);
};
const partAt = (t) => {
  const i = Math.min(Math.floor(t), HOLDS.length - 1);
  return (ENDS[i] + (t - i) * HOLDS[i]) / LONG;
};
const dealt = $(".y-deal");
/** Letters have no card behind them (as above). */
const FIVE = DEALS.map((g, i) => (i === 2 ? { ...g, at: (...a) => { const p = g.at(...a); return mine ? p : { ...p, plate: 0, dim: 0, o: (p.o ?? 1) * (1 - (p.dim ?? 0)) }; } } : g));
const five = fiveOf(way0("games", "a"), () => deal2);
/** A part that's gone through a state at a time: how far it's held for, its last state, and so how much of it each has. */
const holdOf = (el) => Math.max(1, el.offsetHeight - $(".pin", el).offsetHeight);
const lastOf = (el) => Number(el.style.getPropertyValue("--n")) || 0;
const stepOf = (el) => holdOf(el) / Math.max(1, lastOf(el));
const games = (p, _, __, real) => {
  give(dealt, real);
  const t = gameAt(p);
  changes.set(t);
  table?.run(Math.min(t, 5));
  fade($(".y-tally"), during(t, -1, -0.99, 4.5, 4.7));
  kinds.forEach((k, i) => {
    const d = t - i;
    put(k, { y: d > 0 ? mix(0, -30, between(d, 0.5, 0.74)) : mix(30, 0, between(d, -0.26, -0.02)), o: i === 0 && d < 0.5 ? 1 : during(d, -0.26, -0.04, 0.5, 0.72) });
  });
  put($(".y-count"), { s: mix(0.7, 1, out(between(t, 4.78, 5.05))), o: between(t, 4.78, 4.97) });
};

$(".m-fields").innerHTML = SPORTS.map((s, i) => {
  const l = s.league;
  return `<div class="m-field" style="z-index:${i}" data-league="${l}">${LEAGUES[l].pair.map((k, n) => `<button type="button" class="m-half ${"ab"[n]}" data-team="${cityOf(l, k)}" style="--s:${lightOf(l, k)}" aria-label="${cityOf(l, k)}" aria-pressed="false"><span class="m-mark" aria-hidden="true">${side(l, k)}</span></button>`).join("")}<p class="m-tag"><b class="cap">${LEAGUES[l].short}</b><span>${s.says ?? s.when}</span></p></div>`;
}).join("");
const fields = $$(".m-field").map((el) => ({ el, halves: $$(".m-half", el), tag: $(".m-tag", el) }));
const allFields = $(".m-fields");
const asks = $(".m-said");
const ASKS = asks.innerHTML;
let league = 0;
const sport = (p, _, __, real) => {
  // The next league's two sides come in from their own ends, over the last one's, and meet.
  const at = p * (fields.length - 0.72);
  // Never quite still: a swipe that finds a match just looked at still moves it.
  put(allFields, { s: mix(1, 1.05, real) });
  fields.forEach((f, i) => {
    const t = i ? both(clamp((at - i + 0.66) / 0.66)) : 1;
    const far = view.w * 1.12;
    put(f.halves[0], { x: mix(-far, 0, t) });
    put(f.halves[1], { x: mix(far, 0, t) });
    // One tag at a time: the last one's gone before the next's there.
    f.come = t;
    f.el.style.pointerEvents = t > 0.5 ? "" : "none";
  });
  fields.forEach((f, i) => fade(f.tag, Math.min(clamp(f.come * 5 - 4), 1 - clamp((fields[i + 1]?.come ?? 0) * 5))));
  const now = clamp(Math.floor(at + 0.25), 0, fields.length - 1);
  if (now !== league) {
    league = now;
    asks.innerHTML = ASKS;
    $$(".m-half").forEach((b) => b.setAttribute("aria-pressed", "false"));
  }
};
$(".m-fields").addEventListener("click", (e) => {
  const b = e.target.closest(".m-half");
  if (!b) return;
  const [a, z] = $$(".m-half", b.parentElement);
  [a, z].forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  asks.innerHTML = `<b>You’ve got ${b.dataset.team}.</b> Sam’s got ${(b === a ? z : a).dataset.team}. It’s on.`;
});

const playing = partyOf(way0("party"));
const sportNew = once(way0("sport", "a"), SPORTS);
/** Each way a part can be, by its letter: what runs it. */
const HELD = {
  party: { a: party1(way0("party", "a"), rooms), b: round(way0("party", "b"), rooms), c: thread(way0("party", "c"), rooms, nextGame(Date.now())) },
  pace: { a: ahead(way0("pace", "a")), b: years(way0("pace", "b")), c: press(way0("pace", "c")), d: board(way0("pace", "d")) },
};
const runs = (id) => Object.entries(HELD[id]).map(([v, x]) => ({ el: way0(id, v), run: (_, px) => x.run(px, stepOf(way0(id, v))) }));
const scene = $(".g-scene");
const party = (p, _, __, real) => {
  give(scene, real);
  playing.run(p);
};
let home;
/** How many times it goes on to the next show, and a bit to rest on the last. */
const rests = () => show.watch.length - 0.75;
// (It's written for four, watch.js: three of them are the first of its way.)
const watch = (p) => home?.run(Math.min(p * rests(), show.watch.length - 0.85) / 3.25);
const counted = statsOf(part("stats"));
const numbers = $(".q-box");
const stats = (p, _, __, real) => {
  give(numbers, real);
  counted.run(p);
};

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
function lay() {
  stops.length = 2;
  const add = (id, s, pose, at = top(id), over = null) => stops.push({ id, show: s, at, pose, over });
  // Inside a held part, the next one's comes in with it.
  const within = (id, a, b) => () => [a, b].map((x) => top(id)() + (part(id).offsetHeight - view.h) * x);
  // Whoever's in it is seen between the words and the list, their hair just under the words: one of them to the left, more across. A poster that's a scene of
  // its own is shown as it is (pictures.py, SCENES), and a game's two sides are the list's own (scores.js).
  const whole = (s) => (wide || !s.art?.scene ? s : { ...s, scene: true, lines: [], art: { far: s.art.scene } });
  const n = show.made.length + 1;
  const turnAt = (i) => (i - 0.5) / (n - 0.4);
  [...show.made, show.made.at(-1)].map(whole).forEach((s, i) => {
    const a = s.art;
    const crowd = a?.near && (a.size[0] * a.at[2]) / (a.size[1] * a.at[3]) > 1.6;
    add(`made${i}`, s, (p, _, stands) => {
      const size = wide || !stands ? 1 : crowd ? 0.88 : 0.72;
      const y = under("made", stands, size);
      return { x: a?.near && !crowd ? aside * 0.62 : 0, y, s: size, o: s.kind === "sport" ? (wide ? 0.9 : 0) : a?.near ? 1 : 0.6, veil: s.scene ? 0 : 0.18, far: s.scene ? 1 : 1.04 };
    }, i ? () => within("made", turnAt(i) + 0.5 / (n - 0.4), 1)()[0] : top("made"), i ? within("made", turnAt(i), turnAt(i) + 0.5 / (n - 0.4)) : null);
  });
  // Said again, they're a state each, the fifth of them two, and then the number.
  const held = (id, k) => top(id)() + k * stepOf(part(id));
  const again = () => WAY.games !== "0";
  show.games.forEach((s, i) => add(`games${i}`, s, () => ({ x: wide ? 0 : view.w * 0.2, o: s.art?.near ? (again() ? 0.26 : 0.34) : 0, veil: again() ? 0.76 : 0.72 }), i ? () => (again() ? held("games", FIRSTS[i]) : within("games", partAt(i), 1)()[0]) : top("games"), i ? () => (again() ? [held("games", FIRSTS[i] - 0.84), held("games", FIRSTS[i] - 0.2)] : within("games", partAt(i - 0.59), partAt(i))()) : null));
  add("typed", show.typed, () => ({ x: wide ? -view.w * 0.3 : view.w * 0.1, o: 0.3, veil: 0.74 }));
  add("sport", { ...lead[0], c: "#123", deep: "#07080c", glow: "#fff", kind: "sport", lines: [], art: null, when: "", name: "Any game" }, () => ({ o: 0 }));
  add("party", { ...lead[0], c: "#2f7d3a", deep: "#06120c", glow: "#d9f27a", kind: "sport", lines: [], when: "", name: "Football", art: SPORTS.find((x) => x.league === "nfl").art }, (p) => ({ o: 0, far: mix(1.02, 1.12, p), foot: 0.5, veil: 0.2 }));
  add("pace", show.pace, (p, _, stands) => (WAY.pace === "0" ? { x: wide ? -view.w * 0.06 : 0, y: under("pace", stands, 0.9), s: wide ? mix(1, 1.07, p) : 0.9, foot: 0.8 } : { x: view.w * 0.2, o: 0.24, veil: 0.66 }));
  add("along", show.along, (p) => ({ x: wide ? 0 : view.w * 0.1, s: mix(1.02, 1.14, p), veil: 0.22 }));
  add("night", show.night, () => ({ x: 0, y: wide ? 0 : -H() * 0.2, veil: 0.1 }));
  show.watch.forEach((s, i) => add(`watch${i}`, s, (p, _, stands) => ({ x: wide ? view.w * 0.1 : view.w * 0.08, y: under("watch", stands, 0.84), s: wide ? mix(1, 1.05, p) : 0.84, veil: 0.06 }), i ? () => within("watch", (i + 0.03) / rests(), 1)()[0] : top("watch"), i ? () => within("watch", (i - 0.65) / rests(), (i + 0.03) / rests())() : null));
  add("stats", { ...lead[0], c: "#23315c", deep: "#080c18", glow: "#ffb45a", kind: "sport", lines: [], art: null, when: "", name: "Survivor" }, () => ({ veil: 0 }));
  if (show.soon) add("soon", show.soon, (p) => ({ x: wide ? 0 : view.w * 0.16, s: mix(1, 1.05, p), veil: 0.12 }));
  stops.push({ id: "end", get show() { return show.end ?? stops[0].show; }, at: top("end"), pose: () => ({ x: wide ? 0 : view.w * 0.14, y: wide ? 0 : -H() * 0.12, veil: wide ? 0.1 : 0.24 }) });
}
const showing = $("[data-showing]");
let pickOf = null;
const quiet = (id) => bar.classList.toggle("quiet", id === "party" && WAY.party !== "0");
const roof = $(".k-top");
const bar = $(".y-bar");
const page = stage(stops, (i) => {
  const s = stops[i].show;
  // Only what's drawn in the show's own light and isn't in a part of its own: said to the whole page, every element on it would be worked out again as you go.
  roof.style.setProperty("--deep", s.deep);
  // One yellow button a screen: where a part has its own, the bar's steps back.
  quiet(stops[i].id);
  pickOf?.(stops[i].id.replace(/\d+$/, ""));
  if (stops[i].id === "end") coat(part("end"), s);
  const name = mine?.name ?? (i > 1 && s.name ? s.name : "Any show");
  showing.textContent = name;
  // One that's wider than the button has two lines of it, smaller: nothing's cut.
  showing.classList.toggle("long", name.length * (wide ? 13.5 : 11.3) > (wide ? 200 : view.w * 0.5 - 64));
});

plan();
lay();
let barAt;
/** Every part by the name it goes by, and how far into it there's the most to see. */
const PARTS = [["hero", "The top"], ["wall", "Literally any show", 0.5], ["made", "It scores itself", 0.02], ["games", "Ways to play", 0.02], ["typed", "Your own idea", 0.4], ["sport", "Works for sports, too", 0.02], ["party", ROOMS ? "Call the game together" : "Beat the bots", 0.5], ["pace", "Watch it whenever", 0.3], ["along", "The comments waited", 0.6], ["night", "No peeking", 0.5], ["watch", "Or just watch", 0.1], ["stats", "The stats", 0.5], ["soon", "Starting soon", 0.8], ["end", "Get started", 0.3]];
const NEW = { party: "Throw a watch party", pace: "At your own pace" };
const where = steps(PARTS.flatMap(([id, name, to]) => (id === "hero" ? [{ el: $("#hero"), name, to }] : ways(id).map((el) => ({ el, name: el.dataset.v && el.dataset.v !== "0" ? (NEW[id] ?? name) : name, to: el.classList.contains("y-held") ? 0 : to })))));
const grip = clutch(() => [...document.querySelectorAll(".y-held:not([hidden])")].filter(lastOf).map((el) => ({ el, top: el.getBoundingClientRect().top + scrollY, hold: holdOf(el), n: lastOf(el) })));
const asIs = (l) => l.map((x) => ({ ...x, run: (...a) => x.el.hidden || x.run(...a) }));
const clock = scroller(asIs([
  { el: $("#page"), run: (_, y, real) => (page.draw(y), barAt?.(real), where?.run(real)) },
  { el: part("wall"), run: wall },
  { el: part("made"), run: scoresIn },
  { el: way0("pace"), run: pace },
  ...runs("pace"),
  { el: part("along"), run: along },
  { el: part("soon"), run: soon },
  { el: way0("games"), run: games },
  { el: way0("games", "a"), run: (_, px) => five.run(px, stepOf(way0("games", "a"))) },
  { el: way0("sport"), run: sport },
  { el: way0("sport", "a"), run: sportNew.run },
  { el: way0("party"), run: party },
  ...runs("party"),
  { el: part("watch"), run: watch },
  { el: part("stats"), run: stats },
]), () => {
  /** A stretch of a held part, from one share of it to another, as places on the page. */
  const of = (id, ...l) => {
    const e = part(id);
    if (e.hidden) return [];
    const [t, long] = [e.getBoundingClientRect().top + scrollY, e.offsetHeight - view.h];
    return l.map(([a, b]) => [t + a * long, t + b * long]);
  };
  const n = fields.length;
  return [
    ...page.wipes(),
    ...of("wall", [0.13, 0.33]),
    ...of("made", ...Array.from({ length: (tallied?.count ?? 1) - 1 }, (_, i) => tallied.between(i))),
    ...(WAY.games === "0" ? of("games", ...[0, 1, 2, 3].map((i) => [partAt(i + 0.41), partAt(i + 1)]), [partAt(4.41), 1]) : steady("games", 0.1, 0.9)),
    ...(WAY.sport === "0" ? of("sport", ...Array.from({ length: n - 1 }, (_, i) => [(i + 0.34) / (n - 0.72), (i + 1) / (n - 0.72)])) : []),
    ...(WAY.party === "0" ? of("party", [0, 0.185], [0.195, 0.55], [0.65, 0.91]) : []),
    ...(WAY.pace === "0" ? of("pace", [0.05, 0.12], [0.12, 0.31], [0.33, 0.53], [0.55, 0.75], [0.76, 0.93]) : []),
    ...of("watch", ...show.watch.slice(1).map((_, i) => [(i + 0.35) / rests(), (i + 1.03) / rests()])),
    ...of("soon", [0, 0.55]),
  ];
}, () => [...document.querySelectorAll(".y-held:not([hidden])")].map((el) => {
  const t = el.getBoundingClientRect().top + scrollY;
  return [t, t + holdOf(el), stepOf(el) / 880];
}), grip.through);
const sized = () => (grip.size(), clock.size());
/** Between one state and the next, in a part gone through a state at a time: from `a` to `b` of the way. */
function steady(id, a, b) {
  const el = part(id);
  const [t, size] = [el.getBoundingClientRect().top + scrollY, stepOf(el)];
  return Array.from({ length: lastOf(el) }, (_, k) => [t + (k + a) * size, t + (k + b) * size]);
}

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
  sized();
  $(".y-now small").textContent = "Your show";
}
let pause;
/** One of the list's or a league, if that's surely what's been typed. */
const known = (t) => SPORTS.find((s) => s.league === SPOKEN[t.trim().toLowerCase()] || s.name.toLowerCase() === t.trim().toLowerCase()) ?? ours(t, list);
let asked = false;
let code = null;
const other = $(".y-or");
/** What the box makes of it: a show, or a friend's code and Join, with the other one offered under it. */
function read() {
  const t = input.value;
  code = codeOf(t, { known: !!known(t), asked, rooms: ROOMS });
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
  asked = true;
  input.value = "";
  input.placeholder = "Your friend’s code";
  input.autocapitalize = "characters";
  read();
  nameIt();
};
other.addEventListener("click", () => {
  if (!code?.first) return (location.href = doorOf(code));
  asked = false;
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
  const made = part("made");
  go(top("made")() + (made.offsetHeight - view.h) * tallied.at(show.made.indexOf(s)) + 2);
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
  room();
  page.measure();
  where.measure();
  table?.measure();
  chat?.measure();
  playing.measure();
  deal2?.measure();
  for (const k of ["pace", "party"]) Object.entries(HELD[k]).forEach(([v, x]) => way0(k, v).hidden || x.measure());
  home?.measure();
  counted.measure();
};
const again = () => {
  $$(".world", heroes).forEach((el) => set(el, stops[0].show));
  page.resize();
  measure();
  sized();
};
pickOf = letters($(".y-pick"), (id, opened) => {
  if (opened) Object.values(HELD.party).forEach((x) => x.again());
  // One with fewer shows in it is laid out again, as when somebody names their own.
  if (id === "made" || id === "watch") {
    plan();
    lay();
    say();
    page.again();
  }
  if (id === "games") way(WAY.games);
  quiet(id);
  grip.jump();
  measure();
  page.measure();
  sized();
  // From its start: that's what there is to judge.
  scrollTo(0, top(id)() + 1);
  requestAnimationFrame(() => clock.draw());
});
line($("#hero"));
addEventListener("load", () => setTimeout(() => scrollY < 4 && lift($("#hero"), part("wall")), 2600));
hero(lead[0]);
turn = 0;
addEventListener("load", () => setTimeout(page.ahead, 700));
measure();
sized();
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
if (shownPart && $(`[data-part="${shownPart}"]`)) addEventListener("load", () => setTimeout(() => scrollTo(0, top(shownPart)() + 2), 900));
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
    sized();
  })
);
