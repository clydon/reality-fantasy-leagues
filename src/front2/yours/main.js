// Yours (docs/design-round/front-page-2.md, C): any show, so every part of the page is another one. Which ones, and what's said of when they're on, comes from
// the list beside the page (docs/FRONT-SHOWS.md, lead.js). Somebody's own, typed or picked, is all of it from then on.
import { $, $$, between, both, clamp, during, fade, go, make, mix, out, put, reduce, scroller, src, whileSeen, wideScreen } from "../kit/kit.js";
import { GAMES as ALL, deal } from "../kit/deal.js";
import { SAYINGS, doors, follow, match, night, talk, typed } from "../kit/pieces.js";
import { KINDS, anyShow, face, ours } from "../kit/shows.js";
import { side } from "../kit/marks.js";
import { castOf, lineup, standing } from "./lead.js";
import { set, stage, world, worlds } from "./world.js";

const H = () => worlds.clientHeight;
const part = (n) => $(`[data-part="${n}"]`);
const wide = wideScreen();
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
const lead = lineup(list, today);
/** One that's in no list, for the page to make as you watch. */
const NOTIN = "The Great British Sewing Bee";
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
/** Photos are of people: a team's a row of them, every face whole, and whose it is at its head. Letters have no card behind them, and one that's out is fainter. */
const OWN = {
  teams(i, w, h) {
    const [team, k] = [i % 3, Math.floor(i / 3)];
    const [cw, rh] = [(w - 62) / 4, h / 3];
    return { x: 62 + (k + 0.5) * cw, y: (team + 0.5) * rh, s: Math.min(cw - 7, (rh - 9) / 1.18) / 100, z: 2 };
  },
  bracket(...a) {
    const p = ALL[3].at(...a);
    return mine ? p : { ...p, plate: 0, dim: 0, o: (p.o ?? 1) * (p.dim ? 0.8 : 1) };
  },
};
const PLAYS = ALL.map((g, i) => ({ ...g, at: OWN[g.id] ?? g.at, set: [0, 1, 2, 3, null, 0][i] }));
const GAMES = wide
  ? [...PLAYS.slice(0, 5), { ...PLAYS[5], at(i, w, h) {
      // On a computer the people go all the way round the number, not only round the side they play on.
      const a = (i / 12) * Math.PI * 2 + 0.26;
      return { x: innerWidth / 2 - $(".y-deal").offsetLeft + Math.cos(a) * innerWidth * 0.43, y: h / 2 + Math.sin(a) * h * 0.56, s: 0.9, r: Math.cos(a) * 9 };
    } }]
  : PLAYS;
function plan() {
  used.clear();
  const only = (s) => mine ?? s;
  // The first screen has the first six to itself; the parts take theirs so that no two together are alike.
  const has = (k) => (s) => s.kind === k;
  const soon = lead.find((s) => s.at.is === "soon" && s.score !== KINDS[s.kind].score) ?? lead.find((s) => s.at.is === "soon");
  if (soon) used.add(soon.key);
  // Whoever's in a game is somebody: a show whose people we can show, a different one each time.
  const cast = lead.filter((s) => s.cast && s.key !== soon?.key).sort((a, b) => (a.turn ?? 9) - (b.turn ?? 9)).slice(0, 3);
  cast.forEach((s) => used.add(s.key));
  const sides = lead.find((s) => s.kind === "sport");
  show.made = only(ownOf(NOTIN));
  show.along = only(next(has("drama")));
  show.pace = only(next((s) => s.at.is === "on" && s.kind !== "sport"));
  show.night = only(next((s) => s.kind === "baking" || s.kind === "competition"));
  show.typed = only(next(has("comedy")));
  show.games = [only(cast[0]), only(cast[1] ?? cast[0]), only(cast[2] ?? cast[0]), only(sides), only(next(has("dating")))];
  show.soon = mine ? (mine.at?.is === "soon" ? mine : null) : (soon ?? null);
  show.end = mine;
}

// ---------- what each part says of its show ----------

/** Eight sides for the bracket, where its eight stand (deal.js), Denver yours. */
const EIGHT = { 0: "BUF", 1: "KC", 5: "DET", 10: "GB", 9: "BAL", 7: "SF", 2: "PHI", 4: "DEN" };
/** Who's on the cards, a set a game: this season's cast, each photo in its frame; the sides; or, for a show whose cast we've not been given, twelve numbers. */
const setsOf = () => {
  const people = (s) => (s.cast ? s.cast.map((u) => `<img class="d-photo" ${src(u)} alt="">`) : Array.from({ length: 12 }, (_, i) => `<b class="d-no wide">${i + 1}</b>`));
  return [people(show.games[0]), people(show.games[1]), people(show.games[2]), mine ? people(mine) : Array.from({ length: 12 }, (_, i) => (EIGHT[i] ? side(EIGHT[i]) : ""))];
};
let table;
let chat;
let said = 0;
let played = false;
const type = typed(part("typed"));
const coat = (el, s) => [["--c", s.c], ["--deep", s.deep], ["--glow", s.glow]].forEach(([k, v]) => el.style.setProperty(k, v));
function say() {
  for (const n of ["made", "pace", "along", "night", "typed"]) coat(part(n), show[n]);
  const made = part("made");
  $("[data-of]", made).textContent = show.made.name;
  $("h2", made).classList.toggle("long", show.made.name.length > 14);
  const scores = $(".y-scores");
  scores.innerHTML = show.made.score.map(([n]) => `<li${n.startsWith("−") ? ' class="bad"' : ""}><b class="wide">${n}</b><span class="cap"></span></li>`).join("");
  $$("span", scores).forEach((x, i) => (x.textContent = show.made.score[i][1]));
  chat = talk($(".y-talk"), show.along.chat);
  $("[data-gone]").textContent = show.night.gone;
  const soon = part("soon");
  soon.hidden = !show.soon;
  if (show.soon) {
    coat(soon, show.soon);
    $("[data-of]", soon).textContent = show.soon.name;
    $("[data-date]", soon).textContent = show.soon.at.date;
    $("[data-days]", soon).textContent = show.soon.at.days;
    $("h2", soon).classList.toggle("long", show.soon.name.length > 12);
  }
  table = deal($(".y-deal"), { sets: setsOf(), squares: show.games[4].bingo, games: GAMES });
  const art = $(".s-art");
  $("img", art)?.remove();
  const a = show.typed.art;
  if (a?.near) art.append(make(`<img alt="" ${src(a.near)} style="width:176px;height:${(176 * a.size[1] * a.at[3]) / (a.size[0] * a.at[2])}px;right:-6px;top:8px">`));
  said = 0;
  if (played) type.play(show.typed.say);
}
$("[data-again]").addEventListener("click", () => type.play([show.typed.say, ...SAYINGS][++said % (SAYINGS.length + 1)]));

// ---------- the parts, as you go through them ----------

// Posters by the dozen, each row its own way; then a name that isn't on any of them goes into the box.
const rank = (s) => s.front ?? (s.art?.near ? 50 : 99);
// (A phone's has sixty: as many as go past, and no more to fetch.)
const posters = list.filter((s) => s.art?.poster).sort((a, b) => rank(a) - rank(b)).slice(0, wide ? 200 : 60);
const LANES = wide ? 4 : 6;
let lanes = [];
const hang = () => {
  $(".y-rows").innerHTML = Array.from({ length: LANES }, (_, r) => {
  const row = posters.filter((_, i) => i % LANES === r);
  return `<div class="y-lane"><div>${[...row, ...row, ...(wide ? row : [])].map((s) => `<img ${src(s.art.poster)} alt="" fetchpriority="low" decoding="async">`).join("")}</div></div>`;
}).join("");
  lanes = $$(".y-lane");
};
const box = $("[data-name-one] span");
const wall = (p) => {
  lanes.forEach((l, i) => put(l, { x: (i % 2 ? -1 : 1) * (p - 0.5) * innerWidth * (0.7 + (i % 3) * 0.16) }));
  const n = Math.round(between(p, 0.4, 0.8) * NOTIN.length);
  if (box.textContent.length !== n) box.textContent = NOTIN.slice(0, n);
  put($(".y-notin"), { y: mix(90, 0, out(between(p, 0.14, 0.32))), o: between(p, 0.14, 0.24) });
  fade($(".y-wall .y-say p"), 1 - between(p, 0.2, 0.32));
};
const nameIt = () => {
  scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  setTimeout(() => input.focus({ preventScroll: true }), reduce ? 0 : 700);
};
$("[data-name-one]").addEventListener("click", nameIt);

const scoresIn = (p) => {
  $$(".y-scores li").forEach((li, i) => {
    const t = out(between(p, i * 0.11, 0.16 + i * 0.11));
    put(li, { x: mix(innerWidth * 0.9, 0, t), o: clamp(t * 3) });
  });
  put($(".y-diy"), { y: mix(26, 0, out(between(p, 0.6, 0.76))), o: between(p, 0.6, 0.72) });
};

/** Who watches Episode 5 when: the two who couldn't wait, then the train home, then Saturday. */
const WEEK = [["maya", "Wed"], ["dev", "Wed"], ["riley", "Thu"], ["sam", "Sat"]];
$(".y-strips").innerHTML = WEEK.map(([who], i) => `<div class="y-strip1" style="--i:${i}"><i></i><span>${face(who, 52)}<b>${cap(who)}</b><small><em class="num">Ep 4</em><em class="num">Ep 5</em></small></span></div>`).join("");
const strips = $$(".y-strip1").map((el) => ({ blind: el.children[0], who: el.children[1], eps: $$("em", el) }));
const day = $(".y-day b");
const WHEN = [0.12, 0.18, 0.4, 0.62];
const pace = (p) => {
  const word = p < 0.34 ? "Wed" : p < 0.56 ? "Thu" : "Sat";
  if (day.textContent !== word) day.textContent = word;
  const beat = p < 0.34 ? 0.06 : p < 0.56 ? 0.34 : 0.56;
  put(day, { x: mix(70, 0, out(between(p, beat, beat + 0.06))), o: during(p, 0.06, 0.1, 0.78, 0.82) });
  strips.forEach((s, k) => {
    const t = both(between(p, WHEN[k], WHEN[k] + 0.12));
    put(s.blind, { y: -t * innerHeight * 1.1 });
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
  $$(".y-todo li").forEach((li, i) => put(li, { x: mix(innerWidth * 0.7, 0, out(between(p, 0.12 + i * 0.14, 0.36 + i * 0.14))), o: between(p, 0.12 + i * 0.14, 0.22 + i * 0.14) }));
};

$(".y-kinds").innerHTML = GAMES.slice(0, 5).map((g) => `<div><h2 class="cap">${g.name}</h2><p>${g.line}</p></div>`).join("");
const kinds = $$(".y-kinds > div");
const SPAN = 5.25;
const games = (p) => {
  const t = p * SPAN;
  table?.run(Math.min(t, 5));

  kinds.forEach((k, i) => {
    const d = t - i;
    put(k, { y: d > 0 ? mix(0, -30, between(d, 0.5, 0.74)) : mix(30, 0, between(d, -0.26, -0.02)), o: i === 0 && d < 0.5 ? 1 : during(d, -0.26, -0.04, 0.5, 0.72) });
  });
  put($(".y-count"), { s: mix(0.7, 1, out(between(t, 4.78, 5.05))), o: between(t, 4.78, 4.97) });
};

const halves = $$(".m-half");
halves.forEach((b) => ($(".m-mark", b).innerHTML = side(b.dataset.side)));
const sport = (p, px) => {
  // The two sides come in from their own ends and meet.
  const t = out(clamp((px + innerHeight * 0.75) / (innerHeight * 0.95)));
  put(halves[0], { x: mix(-innerWidth * 0.62, 0, t) });
  put(halves[1], { x: mix(innerWidth * 0.62, 0, t) });
  put($(".m-bug"), { y: mix(26, 0, out(between(p, 0.02, 0.2))), o: between(p, 0.02, 0.14) });
};

/** The couch's shelf: something on, something coming, something from any time. Each says when, by today's date. */
const shelfOf = () => {
  const by = (k) => list.filter((s) => s.art?.poster && s.at.is === k && s.kind !== "sport" && s.key !== mine?.key).sort((a, b) => rank(a) - rank(b));
  return [...(mine?.art?.poster ? [mine] : []), ...by("on").slice(0, 2), ...by("soon").slice(0, 2), ...by("any")].slice(0, 4);
};
const WHO = [[["maya", 1], ["dev", 0.88], ["you", 0.6], ["sam", 0.3]], [["riley", 0.9], ["you", 0.75], ["maya", 0.45]], [["sam", 0], ["dev", 0], ["you", 0]], [["riley", 0], ["you", 0]]];
const shelf = $(".y-shelf");
let runs = [];
let rows = [];
function stock() {
  shelf.innerHTML = shelfOf().map((s, i) => {
    const waits = s.at.is === "soon";
    // Everybody's at the start of one that hasn't begun, side by side.
    return `<li style="--c:${s.c}" data-key="${s.key}"><img ${src(s.art.poster)} alt="" width="84" height="118"><div><b class="cap"></b><small>${s.when || "Whenever you like"}</small><p class="y-run"><i></i>${WHO[waits ? 2 : i % 2].map(([f, x], n) => `<span data-to="${waits ? n * 0.13 : x}">${face(f, 34)}</span>`).join("")}</p></div></li>`;
  }).join("");
  rows = $$("li", shelf);
  $$("b", shelf).forEach((b, i) => (b.textContent = shelfOf()[i].name));
  runs = $$(".y-run span", shelf).map((el) => ({ el, to: Number(el.dataset.to) }));
}
const couch = () => {
  if (!rows.length) return;
  const t = clamp((innerHeight * 0.95 - shelf.getBoundingClientRect().top) / (innerHeight * 0.7));
  const w = $(".y-run").clientWidth - 34;
  runs.forEach((r, i) => put(r.el, { x: w * r.to * out(clamp(t * 1.5 - (i % 5) * 0.08)) }));
  rows.forEach((li, i) => put(li, { x: mix(i % 2 ? 90 : -90, 0, out(clamp(t * 2.4 - i * 0.28))), r: mix(i % 2 ? 3 : -3, 0, out(clamp(t * 2.4 - i * 0.28))) }));
};

// ---------- the stops ----------

const top = (n) => () => part(n).getBoundingClientRect().top + scrollY;
/** The first screen's world is several by turns, each going over the last. */
const heroes = make(`<div class="heroes"></div>`);
let turn = -1;
function hero(s) {
  const el = world(s);
  const first = !heroes.firstElementChild;
  const come = () => {
    heroes.append(el);
    set(el, s);
    if (first || reduce) return $$(".world", heroes).slice(0, -1).forEach((o) => o.remove());
    el.classList.add("coming");
    setTimeout(() => {
      el.classList.remove("coming");
      while (heroes.firstElementChild !== el && heroes.contains(el)) heroes.firstElementChild.remove();
    }, 620);
  };
  stops[0].show = s;
  coat($("#hero"), s);
  if (first) return come();
  // Once its people can be drawn, so nobody's late to their own entrance.
  const near = $(".w-near", el);
  return Promise.race([near?.decode ? near.decode().catch(() => {}) : null, new Promise((r) => setTimeout(r, 900))]).then(() => stops[0].show === s && (come(), page.draw(scrollY)));
}
let unset = false;
const aside = wide ? 0 : -innerWidth * 0.3;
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
  const add = (id, s, pose, at = top(id)) => stops.push({ id, show: s, at, pose });
  add("made", show.made, () => ({ x: show.made.art?.near ? aside : 0, o: show.made.art?.near ? 1 : 0.5, y: wide ? 0 : H() * 0.05, veil: 0.3, far: 1.06 }));
  add("pace", show.pace, (p) => ({ x: wide ? -innerWidth * 0.06 : 0, y: wide ? 0 : -H() * 0.02, s: mix(1, 1.07, p), foot: 0.8 }));
  add("along", show.along, (p) => ({ x: wide ? 0 : innerWidth * 0.1, s: mix(1.02, 1.14, p), veil: 0.22 }));
  add("night", show.night, () => ({ x: 0, y: wide ? 0 : -H() * 0.2, veil: 0.1 }));
  if (show.soon) add("soon", show.soon, (p) => ({ x: wide ? 0 : innerWidth * 0.16, s: mix(1, 1.05, p), veil: 0.12 }));
  show.games.forEach((s, i) => add(`games${i}`, s, () => ({ x: wide ? 0 : innerWidth * 0.2, o: s.art?.near ? 0.34 : 0, veil: 0.72 }), i ? () => top("games")() + ((part("games").offsetHeight - innerHeight) * (i - 0.06)) / SPAN + innerHeight * 0.36 : top("games")));
  add("typed", show.typed, () => ({ x: wide ? -innerWidth * 0.3 : innerWidth * 0.1, o: 0.3, veil: 0.74 }));
  add("sport", { ...lead[0], c: "#123", deep: "#07080c", glow: "#fff", kind: "sport", lines: [], art: null, when: "", name: "Any game" }, () => ({ o: 0 }));
  add("couch", { ...lead[0], c: "#31406e", deep: "#0a0e1a", glow: "#a9b8e8", kind: "sport", lines: [], art: null, when: "", name: "Any show" }, () => ({ veil: 0 }));
  stops.push({ id: "end", get show() { return show.end ?? stops[0].show; }, at: top("end"), pose: () => ({ x: wide ? 0 : innerWidth * 0.14, y: wide ? 0 : -H() * 0.12, veil: wide ? 0.1 : 0.24 }) });
}
const showing = $("[data-showing]");
const roof = $(".k-top");
const page = stage(stops, (i) => {
  const s = stops[i].show;
  // Only what's drawn in the show's own light and isn't in a part of its own: said to the whole page, every element on it would be worked out again as you go.
  roof.style.setProperty("--deep", s.deep);
  if (stops[i].id.startsWith("games")) coat($(".y-deal"), s);
  if (stops[i].id === "end") coat(part("end"), s);
  showing.textContent = mine?.name ?? (i > 1 && s.name ? s.name : "Any show");
});

plan();
lay();
const clock = scroller([
  { el: $("#page"), run: (_, y) => page.draw(y) },
  { el: part("wall"), run: wall },
  { el: part("made"), run: scoresIn },
  { el: part("pace"), run: pace },
  { el: part("along"), run: along },
  { el: part("soon"), run: soon },
  { el: part("games"), run: games },
  { el: part("sport"), run: sport },
  { el: part("couch"), run: couch },
]);

// ---------- saying a show ----------

const input = $("#show");
let alone = !reduce;
/** The first screen goes on to the next show by itself, every second and a half, till somebody says theirs. */
let wait;
const roll = (soonest) => {
  clearTimeout(wait);
  if (!alone || mine) return;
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
const looked = () => scrollY > innerHeight * 0.9;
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
  stock();
  measure();
  page.again();
  clock.size();
  $(".y-now small").textContent = "Your show";
}
let pause;
const named = (on) => {
  clearTimeout(pause);
  const t = input.value;
  const s = ours(t, list) ?? (t.trim().length > 1 ? ownOf(t) : null);
  if (s) claim(s);
  if (!on || !s) return;
  input.blur();
  // To where its scoring's all in.
  const made = part("made");
  go(top("made")() + (made.offsetHeight - innerHeight) * 0.72);
};
input.addEventListener("input", () => {
  clearTimeout(pause);
  // One of the list's the moment it's surely that; anything else once they've stopped for a breath.
  if (ours(input.value, list)) return named();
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

const bar = $(".y-bar");
const nowBtn = $(".y-now");
const strip = $(".y-strip");
const open = (o) => {
  bar.classList.toggle("open", o);
  nowBtn.setAttribute("aria-expanded", String(o));
  strip.inert = !o;
};
nowBtn.addEventListener("click", () => open(!bar.classList.contains("open")));
const fillStrip = () => (strip.innerHTML = `<button type="button" class="y-other" data-type>Type<br>any<br>show</button>${lead.filter((s) => s.art.poster).map((s) => `<button type="button" data-k="${s.key}" aria-label="${s.name}"><img ${src(s.art.poster)} alt="" width="72" height="104"></button>`).join("")}`);
strip.addEventListener("click", (e) => {
  if (e.target.closest("[data-type]")) return open(false), nameIt();
  const b = e.target.closest("[data-k]");
  if (!b) return;
  claim(list.find((s) => s.key === b.dataset.k));
  input.value = mine.name;
  open(false);
});
open(false);

// ---------- and it starts ----------

$(".s-who").innerHTML = ["you", "maya", "riley", "dev"].map((p) => face(p, 30)).join("");
$(".n-table").innerHTML = [["you", "102"], ["maya", "97"], ["sam", "91"]].map(([p, n]) => `<li>${face(p, 38)}<b>${cap(p)}</b><i class="num">${n}</i></li>`).join("");
night(part("night"));
match(part("sport"));
doors(part("end"));
follow(bar, $("#hero"), part("end"));

const measure = () => {
  page.measure();
  table?.measure();
  chat?.measure();
};
const again = () => {
  $$(".world", heroes).forEach((el) => set(el, stops[0].show));
  page.resize();
  measure();
  clock.size();
};
hero(lead[0]);
turn = 0;
addEventListener("load", () => setTimeout(page.ahead, 700));
measure();
clock.size();
document.fonts.ready.then(again);
addEventListener("resize", again);
const asked = decodeURIComponent(location.hash.slice(1)).replace(/[+-]/g, " ");
if (asked && !document.getElementById(location.hash.slice(1))) {
  input.value = asked;
  named();
} else {
  // The second one's fetched with the first.
  const a = lead[1].art;
  addEventListener("load", () => {
    for (const u of [wide ? a.wide : a.far, wide ? (a.nearWide ?? a.near) : a.near]) if (u) new Image().src = u;
    wait = setTimeout(roll, 1100);
  });
}
whileSeen($(".y-type"), () => {
  if (played) return;
  played = true;
  type.play(show.typed.say);
}, null, 0.3);

// The first screen's drawn before anything under it is made.
requestAnimationFrame(() =>
  setTimeout(() => {
    say();
    stock();
    hang();
    fillStrip();
    measure();
    clock.size();
  })
);
