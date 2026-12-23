// Yours (docs/design-round/front-page-2.md, C): say a show and the page is that show's. One world stands behind everything (world.js); the next one wipes in
// over it wherever down the page you are, and every word on the page is that show's from then on.
import { $, $$, between, both, clamp, during, fade, go, make, mix, out, put, reduce, scroller, src, whileSeen, wideScreen } from "../kit/kit.js";
import { FACES49, GAMES as ALL, deal } from "../kit/deal.js";
import { SAYINGS, doors, follow, match, night, talk, typed } from "../kit/pieces.js";
import { SHOWS, anyShow, face, ours } from "../kit/shows.js";
import { at, set, stand, where, world, worlds } from "./world.js";

const root = document.documentElement;
const H = () => worlds.clientHeight;
const part = (n) => $(`[data-part="${n}"]`);
const wide = wideScreen();
/** On a computer the people go all the way round the number, not only round the side they play on. */
const GAMES = wide
  ? [...ALL.slice(0, 5), { ...ALL[5], at(i, w, h) {
      const a = (i / 12) * Math.PI * 2 + 0.26;
      return { x: innerWidth / 2 - $(".y-deal").offsetLeft + Math.cos(a) * innerWidth * 0.43, y: h / 2 + Math.sin(a) * h * 0.56, s: 0.9, r: Math.cos(a) * 9 };
    } }]
  : ALL;

// ---------- the show, and everything it says ----------

let now = null;
let nowKey = null;
let table;
let chat;
let said = 0;
const type = typed(part("typed"));
const last = () => worlds.lastElementChild;
const gone = (el) => {
  while (worlds.firstElementChild !== el) worlds.firstElementChild.remove();
};
function show(key, other) {
  const s = other ?? SHOWS[key];
  if (now && now.name === s.name) return;
  const first = !now;
  now = s;
  nowKey = where[key] ? key : null;
  const el = world(key, s);
  worlds.append(el);
  set(el, key, s);
  stand(el);
  const come = () => {
    if (!first && !reduce) {
      el.classList.add("coming");
      el.addEventListener("animationend", (e) => {
        if (e.target !== el) return;
        el.classList.remove("coming");
        gone(el);
      });
    } else gone(el);
    for (const [k, v] of [["--c", s.colour], ["--deep", s.deep], ["--glow", s.glow]]) root.style.setProperty(k, v);
    say(s);
  };
  if (first || !nowKey) return come();
  // It wipes in once its people can be drawn, so nobody's late to their own entrance.
  el.style.visibility = "hidden";
  Promise.race([$(".w-near", el).decode().catch(() => {}), new Promise((r) => setTimeout(r, 900))]).then(() => {
    if (now !== s) return el.remove();
    el.style.visibility = "";
    come();
  });
}
function say(s) {
  $$("[data-name]").forEach((x) => (x.textContent = s.name));
  $(".y-made h2").classList.toggle("long", s.name.length > 14);
  $("[data-gone]").textContent = s.gone;
  const scores = $(".y-scores");
  scores.innerHTML = s.score.map(([n]) => `<li${n.startsWith("−") ? ' class="bad"' : ""}><b class="wide">${n}</b><span class="cap"></span></li>`).join("");
  $$("span", scores).forEach((x, i) => (x.textContent = s.score[i][1]));
  // The people in the deal are Survivor 49's own on Survivor; on any other show they're whoever's in it.
  table = deal($(".y-deal"), { faces: s.name === "Survivor" ? FACES49.map((n) => `a/cast/survivor-49/${n}.webp`) : null, squares: s.bingo, games: GAMES });
  chat = talk($(".y-talk"), s.chat);
  const art = $(".s-art");
  $("img", art)?.remove();
  if (nowKey) {
    const w = where[nowKey];
    art.append(make(`<img alt="" ${src(`a/${nowKey}.near.webp`)} style="width:176px;height:${(176 * w.h * w.near[3]) / (w.w * w.near[2])}px;right:-6px;top:8px">`));
  }
  said = 0;
  if (played) type.play(s.say);
  clock.size();
}
$("[data-again]").addEventListener("click", () => type.play([now.say, ...SAYINGS][++said % (SAYINGS.length + 1)]));

// ---------- the parts ----------

const scoresIn = (p) =>
  $$(".y-scores li").forEach((li, i) => {
    const t = out(between(p, 0.06 + i * 0.12, 0.22 + i * 0.12));
    put(li, { x: mix(innerWidth * 0.9, 0, t), o: clamp(t * 3) });
  });

/** Who watches Episode 5 when: the two who couldn't wait, then the train home, then Saturday. */
const WEEK = [["maya", "Wed"], ["dev", "Wed"], ["riley", "Thu"], ["sam", "Sat"]];
$(".y-strips").innerHTML = WEEK.map(([who], i) => `<div class="y-strip1" style="--i:${i}"><i></i><span>${face(who, 52)}<b>${who[0].toUpperCase() + who.slice(1)}</b><small><em class="num">Ep 4</em><em class="num">Ep 5</em></small></span></div>`).join("");
const strips = $$(".y-strip1").map((el) => ({ blind: el.children[0], who: el.children[1], eps: $$("em", el) }));
const day = $(".y-day b");
const WHEN = [0.2, 0.26, 0.46, 0.66];
const pace = (p) => {
  const word = p < 0.4 ? "Wed" : p < 0.6 ? "Thu" : "Sat";
  if (day.textContent !== word) day.textContent = word;
  const beat = p < 0.4 ? 0.12 : p < 0.6 ? 0.4 : 0.6;
  put(day, { x: mix(70, 0, out(between(p, beat, beat + 0.05))), o: during(p, 0.12, 0.16, 0.8, 0.84) });
  strips.forEach((s, k) => {
    const t = both(between(p, WHEN[k], WHEN[k] + 0.1));
    put(s.blind, { y: -t * innerHeight * 1.1 });
    fade(s.eps[0], 1 - between(p, WHEN[k], WHEN[k] + 0.03));
    fade(s.eps[1], between(p, WHEN[k] + 0.03, WHEN[k] + 0.06));
    put(s.who, { y: -Math.sin(between(p, WHEN[k], WHEN[k] + 0.12) * Math.PI) * 26 });
  });
  fade($(".y-pace .y-say"), 1 - between(p, 0.78, 0.84));
  put($(".y-whole"), { y: mix(40, 0, out(between(p, 0.84, 0.94))), o: between(p, 0.84, 0.92) });
};

$(".y-kinds").innerHTML = GAMES.slice(0, 5).map((g) => `<div><h2 class="cap">${g.name}</h2><p>${g.line}</p></div>`).join("");
const kinds = $$(".y-kinds > div");
const games = (p) => {
  const t = p * 5.25;
  table?.run(Math.min(t, 5));
  kinds.forEach((k, i) => {
    const d = t - i;
    put(k, { y: d > 0 ? mix(0, -30, between(d, 0.5, 0.74)) : mix(30, 0, between(d, -0.26, -0.02)), o: i === 0 && d < 0.5 ? 1 : during(d, -0.26, -0.04, 0.5, 0.72) });
  });
  put($(".y-count"), { s: mix(0.7, 1, out(between(t, 4.62, 5))), o: between(t, 4.62, 4.9) });
};

const along = (p) => {
  const m = p * 62;
  $(".y-clock b").textContent = `${Math.floor(m)}:${String(Math.floor((m % 1) * 60)).padStart(2, "0")}`;
  put($(".y-clock u"), { sx: Math.max(0.001, p) });
  chat?.at(m);
};

const SHELF = [["survivor", "Wednesdays", [["maya", 1], ["dev", 0.88], ["you", 0.6], ["sam", 0.3]]], ["dragrace", "Tonight, 8 PM", [["riley", 0.9], ["you", 0.75], ["maya", 0.45]]], ["bear", "Whenever", [["sam", 1], ["dev", 0.35], ["you", 0.18]]], ["bakeoff", "Sundays", [["riley", 0.8], ["you", 0.66]]]];
$(".y-shelf").innerHTML = SHELF.map(([k, when, who]) => `<li style="--c:${SHOWS[k].colour}"><img ${src(`a/${k}.poster.webp`)} alt="" width="84" height="126"><div><b class="cap">${SHOWS[k].name}</b><small>${when}</small><p class="y-run"><i></i>${who.map(([f, x]) => `<span data-to="${x}">${face(f, 34)}</span>`).join("")}</p></div></li>`).join("");
const runs = $$(".y-run span").map((el) => ({ el, to: Number(el.dataset.to) }));
const shelf = $(".y-shelf");
const rows = $$("li", shelf);
const couch = () => {
  const t = clamp((innerHeight * 0.95 - shelf.getBoundingClientRect().top) / (innerHeight * 0.8));
  const w = $(".y-run").clientWidth - 34;
  runs.forEach((r, i) => put(r.el, { x: w * r.to * out(clamp(t * 1.5 - (i % 5) * 0.08)) }));
  rows.forEach((li, i) => put(li, { x: mix(i % 2 ? 90 : -90, 0, out(clamp(t * 2.4 - i * 0.28))), r: mix(i % 2 ? 3 : -3, 0, out(clamp(t * 2.4 - i * 0.28))) }));
};

const halves = $$(".m-half");

/** The world as each part comes up from the foot of the screen: `into` goes 0 to 1 as it arrives, and the last one says how it stands from there. */
const come = (px) => both(clamp((px + innerHeight) / innerHeight));
const side = wide ? 0 : -innerWidth * 0.3;
const clock = scroller([
  { el: part("made"), run: (p, px) => {
    const t = come(px);
    if (part("pace").getBoundingClientRect().top > innerHeight) at({ near: { x: side * t, y: wide ? 0 : H() * 0.05 * t, s: 1, o: 1 }, name: { y: -t * H() * 0.5, o: 1 - between(t, 0.3, 0.8) }, veil: 0.36 * t, far: 1 + t * 0.08, foot: 1 });
    scoresIn(p);
    put($(".y-diy"), { y: mix(26, 0, out(between(p, 0.72, 0.86))), o: between(p, 0.72, 0.84) });
  } },
  { el: part("pace"), run: (p, px) => {
    const t = come(px);
    if (t > 0 && p < 1) at({ near: { x: wide ? -innerWidth * 0.06 * t : mix(side, 0, t), y: mix(wide ? 0 : H() * 0.05, wide ? 0 : -H() * 0.02, t), s: mix(1, 1.07, p), o: 1 }, name: { o: 0 }, veil: mix(0.36, 0, t), far: 1.08, foot: mix(1, 0.8, t) });
    pace(p);
  } },
  { el: part("games"), run: (p, px) => {
    const t = come(px);
    if (t > 0 && p < 1) at({ near: { x: wide ? -innerWidth * 0.06 : 0, y: t * H() * 0.3, s: 1.07, o: 1 - between(t, 0.4, 0.9) }, name: { o: 0 }, veil: mix(0, 0.88, t), foot: 0.8, far: 1.08 });
    games(p);
  } },
  { el: part("along"), run: (p, px) => {
    const t = come(px);
    if (t > 0 && p < 1) at({ near: { x: wide ? 0 : innerWidth * 0.1, y: mix(H() * 0.3, 0, t), s: mix(1.04, 1.16, p), o: t }, name: { o: 0 }, veil: mix(0.88, 0.3, t), foot: 1, far: 1.1 });
    along(p);
  } },
  { el: part("night"), run: (p, px) => {
    const t = come(px);
    if (t > 0) at({ near: { x: wide ? 0 : innerWidth * 0.1, y: 0, s: 1.16, o: 1 - t }, name: { o: 0 }, veil: mix(0.3, 0.88, t), foot: 1 });
  } },
  { el: part("sport"), run: (p, px) => {
    // The two sides come in from their own ends and meet.
    const t = out(clamp((px + innerHeight * 0.75) / (innerHeight * 0.95)));
    put(halves[0], { x: mix(-innerWidth * 0.62, 0, t) });
    put(halves[1], { x: mix(innerWidth * 0.62, 0, t) });
    put($(".m-bug"), { y: mix(26, 0, out(between(p, 0.02, 0.2))), o: between(p, 0.02, 0.14) });
  } },
  { el: part("couch"), run: couch },
  { el: part("end"), run: (p, px) => {
    const t = come(px);
    if (t > 0) at({ near: { x: wide ? 0 : innerWidth * 0.14, y: wide ? 0 : -H() * 0.12, s: 1, o: t }, name: { o: 0 }, veil: mix(0.88, wide ? 0.1 : 0.3, t), foot: 1, far: 1 });
  } },
]);

// ---------- saying a show ----------

/** The page shows a few by itself until somebody touches it. */
const ROLL = ["survivor", "loveisland", "dragrace", "severance", "bear", "traitors", "bakeoff"];
let turn = 0;
let alone = !reduce && !location.hash.slice(1);
const stop = () => (alone = false);
["pointerdown", "keydown", "focusin", "wheel"].forEach((e) => addEventListener(e, stop, { passive: true, once: true }));
addEventListener("scroll", () => scrollY > 40 && stop(), { passive: true });

const input = $("#show");
let wait;
const named = (on) => {
  clearTimeout(wait);
  const t = input.value;
  const k = ours(t);
  if (k) show(k);
  else if (t.trim().length > 1) show("x", anyShow(t));
  if (!on) return;
  input.blur();
  go(part("made"));
};
input.addEventListener("input", () => {
  clearTimeout(wait);
  // One of ours the moment it's surely that; anything else once they've stopped for a breath.
  if (ours(input.value)) return named();
  wait = setTimeout(named, 520);
});
$(".y-ask").addEventListener("submit", (e) => {
  e.preventDefault();
  named(true);
});

const bar = $(".y-bar");
const nowBtn = $(".y-now");
const strip = $(".y-strip");
const open = (o) => {
  bar.classList.toggle("open", o);
  nowBtn.setAttribute("aria-expanded", String(o));
  strip.inert = !o;
};
nowBtn.addEventListener("click", () => open(!bar.classList.contains("open")));
strip.innerHTML = Object.entries(SHOWS).map(([k, s]) => `<button type="button" data-k="${k}" aria-label="${s.name}"><img ${src(`a/${k}.poster.webp`)} alt="" width="72" height="108"></button>`).join("");
strip.addEventListener("click", (e) => {
  const b = e.target.closest("[data-k]");
  if (!b) return;
  show(b.dataset.k);
  input.value = "";
});
open(false);

// ---------- and it starts ----------

let played = false;
$(".s-who").innerHTML = ["you", "maya", "riley", "dev"].map((p) => face(p, 30)).join("");
$(".n-table").innerHTML = [["you", "102"], ["maya", "97"], ["sam", "91"]].map(([p, n]) => `<li>${face(p, 38)}<b>${p === "you" ? "You" : p[0].toUpperCase() + p.slice(1)}</b><i class="num">${n}</i></li>`).join("");
night(part("night"));
match(part("sport"));
doors(part("end"));
follow(bar, $("#hero"), part("end"));

const asked = decodeURIComponent(location.hash.slice(1)).replace(/\+/g, " ");
const known = asked in SHOWS ? asked : ours(asked);
if (known || !asked || document.getElementById(asked)) show(known ?? "survivor");
else show("x", anyShow(asked));
const again = () => {
  set(last(), nowKey ?? "x", now);
  table?.measure();
  chat?.measure();
};
document.fonts.ready.then(() => {
  again();
  clock.size();
});
addEventListener("resize", again);
whileSeen($(".y-type"), () => {
  if (played) return;
  played = true;
  type.play(now.say);
}, null, 0.3);
if (alone) {
  // The next one's fetched while this one's looked at.
  const next = () => {
    const k = ROLL[++turn % ROLL.length];
    const i = new Image();
    i.src = `a/${k}.near.webp`;
    i.decode()
      .catch(() => {})
      .then(() =>
        setTimeout(() => {
          if (!alone) return;
          if (!document.hidden) show(k);
          next();
        }, 2500)
      );
  };
  addEventListener("load", next);
}
