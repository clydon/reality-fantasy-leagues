// Every moment scores itself (the user, 2026-12-23: "highlight how we automatically score moments. It'll show a bunch of shows and the moments and their scoring.
// And the ability to add your own moment"): a show, what scores on it, and the points going to whoever has them, show after show by itself; then, a swipe later,
// one of your own in the same list. What the games part's changes are to how you play, this is to who does the maths.
//
// The moments and their points are the shows' own rulebooks', shortened to fit: Survivor's, Below Deck's, The Challenge's and
// The Amazing Race's in the app (by capability-rows.ts), Big Brother 28's, Dancing with the Stars 35's, Bake Off 17's, Drag Race 19's and The Pitt 3's as our
// research wrote them (the library's season.json: a rung of rulebook-scores.js's ladder, and half a point or one
// more for what's rare), football's from src/lib/sports/defaults/football.json. They're what always happens, never what did. tests/front-scores.test.js.
import { $, $$, between, both, clamp, mix, out, put, reduce, view } from "../kit/kit.js";
import { side } from "../kit/marks.js";
import { PEOPLE, face } from "../kit/shows.js";
import { timed, turns } from "./timed.js";

export const BOOKS = {
  bigbrother: [[8, "Head of Household"], [4, "Wins the veto"], [-1, "Put on the block"], [-4, "Evicted"]],
  amazingrace: [[4, "First to the mat"], [4, "Wins the Roadblock"], [2, "Plays a U-Turn"], [-2, "Last to the mat"]],
  challenge: [[6, "Wins an elimination"], [4, "Wins the daily"], [2, "Nominated, and survives"], [-6, "Sent home"]],
  dwts: [[5, "A perfect score"], [4, "Top of the board"], [2, "A standing ovation"], [-1, "Misses a step"]],
  bakeoff: [[8, "Star Baker"], [5, "A Hollywood handshake"], [4, "Wins the technical"], [-1, "A soggy bottom"]],
  dragrace: [[8, "Wins the lip sync"], [5, "Wins the mini challenge"], [1, "A reveal on the runway"], [-1, "The wig comes off"]],
  nfl: [[6, "A touchdown"], [5, "A field goal from 50"], [2, "Picks off a pass"], [-2, "Loses a fumble"]],
  pitt: [[5, "Spots what nobody else did"], [4, "Saves a patient"], [2, "Stands up to the boss"], [-2, "Makes a mistake"]],
  belowdeck: [[4, "Praised by the captain"], [2, "A tip over $20,000"], [2, "Cries on camera"], [-2, "Called to the captain’s office"]],
  survivor: [[6, "Wins immunity"], [6, "Gets an idol"], [2, "Survives the vote"], [-4, "Voted out"]],
};
/** The shows that go by, by key, after the one just typed on the wall (main.js): a sport among them; and the one your own moment goes into. */
export const ROUND = ["bigbrother", "nfl", "amazingrace"];
export const OWN_ON = "survivor";
const OWN = "Cries over the rice";
export const points = (n) => {
  const a = Math.abs(n);
  return `${n < 0 ? "−" : "+"}${a % 1 ? `${Math.floor(a) || ""}½` : a}`;
};
/** A half, small, so a total's no wider for it. */
const HALF = "<i>½</i>";
const sum = (n) => `${Math.floor(n)}${n % 1 ? HALF : ""}`;
const FOUR = ["you", "maya", "dev", "riley"];
const START = [42, 37, 46, 32];
/** Who a show's moments go to, in turn. */
const WHOSE = [[1, 0, 2, 3], [0, 3, 1, 2], [2, 1, 0, 3], [3, 0, 1, 2]];

/** `shows`: [{ name, rows: [[points, words]], from, sides }], one after another by themselves; `own`: the one a moment of yours goes into, a swipe later.
 *  `turn(i)`: another of them is up. */
export function scoring(el, shows, own, turn) {
  const lists = $(".a-lists", el);
  const row = ([n, words]) => `<li${n < 0 ? ' class="bad"' : ""}><b class="wide">${points(n).replace("½", HALF)}</b><span class="cap">${words}</span></li>`;
  const name = `<li class="a-name"><em class="cap"></em><small></small></li>`;
  const theirs = `<li class="a-mine"><b class="wide">+2</b><input aria-label="A moment of your own" maxlength="30" autocomplete="off" enterkeyhint="done" placeholder="Anything that happens"><button type="button" aria-label="Worth more">+</button></li>`;
  lists.innerHTML =
    shows.map((s) => `<ol>${s.sides ? `<li class="a-sides" aria-hidden="true">${s.sides.map(([l, k]) => side(l, k)).join("")}</li>` : ""}${name}${s.rows.slice(0, 4).map(row).join("")}</ol>`).join("") +
    `<ol class="a-own">${name}${theirs}${own.rows.slice(0, 3).map(row).join("")}</ol>`;
  const all = [...lists.children];
  all.forEach((l, i) => {
    const s = shows[i] ?? own;
    $("em", l).textContent = s.name;
    $("small", l).textContent = s.from ?? "";
  });
  const words = $$(".y-say > *", el);
  const board = $(".a-board", el);
  board.innerHTML = FOUR.map((k) => `<span>${face(k, 40)}<b class="num">0</b><small>${PEOPLE[k].name}</small></span>`).join("");
  const seats = [...board.children];
  const has = [...START];
  const tell = (i) => ($("b", seats[i]).innerHTML = sum(has[i]));
  FOUR.forEach((_, i) => tell(i));
  const line = $(".a-mine", lists);
  const [worth, input, more] = line.children;
  let mine = 2;
  let taken = false;

  /** One happens: its line lights, its points go to whoever has them, and theirs is added up. */
  function happen(li, n, who) {
    li.classList.remove("on");
    void li.offsetWidth;
    li.classList.add("on");
    has[who] = Math.max(0, has[who] + n);
    if (reduce) return tell(who);
    const [a, b, c] = [$("b", li), seats[who], $(".pin", el)].map((e) => e.getBoundingClientRect());
    const chip = Object.assign(document.createElement("b"), { className: `a-fly wide${n < 0 ? " bad" : ""}`, textContent: points(n) });
    $(".pin", el).append(chip);
    const [x0, y0, x1, y1] = [a.left - c.left, a.top - c.top, b.left - c.left + b.width / 2 - 26, b.top - c.top - 4];
    chip.animate(
      [{ transform: `translate3d(${x0}px,${y0}px,0) scale(1)` }, { transform: `translate3d(${mix(x0, x1, 0.35)}px,${y0 - 26}px,0) scale(1.25)`, offset: 0.4 }, { transform: `translate3d(${x1}px,${y1}px,0) scale(.72)` }],
      { duration: 560, easing: "cubic-bezier(.5,0,.3,1)" }
    ).onfinish = () => {
      chip.remove();
      tell(who);
      seats[who].animate([{ transform: "scale(1.22)" }, { transform: "none" }], { duration: 320, easing: "cubic-bezier(.16,1,.3,1)" });
    };
  }

  /** Which one's up, which it's taking over from, and how far a swipe's gone to your own. */
  let [now, before, over] = [0, -1, 0];
  let [seen, state, typed] = [false, -1, false];
  let waits = [];
  const later = (ms, fn) => waits.push(setTimeout(fn, ms));
  const quiet = () => (waits.forEach(clearTimeout), (waits = []));
  const say = (n) => ((mine = n), (worth.textContent = points(n)));
  /** What's on the one that's up happens, a line at a time; or your own's typed, once. */
  function begin() {
    quiet();
    if (!seen) return;
    if (!state) {
      const i = now;
      return $$("li:not(.a-name, .a-sides)", all[i]).forEach((li, k) => later(300 + k * 540, () => happen(li, shows[i].rows[k][0], WHOSE[i % WHOSE.length][k])));
    }
    if (taken || typed) return;
    typed = true;
    say(2);
    input.value = reduce ? OWN : "";
    if (reduce) return say(4);
    for (let n = 1; n <= OWN.length; n++) later(120 + n * 36, () => taken || (input.value = OWN.slice(0, n)));
    const done = 120 + OWN.length * 36;
    later(done + 300, () => taken || say(4));
    later(done + 900, () => taken || happen(line, 4, 1));
  }
  input.addEventListener("focus", () => {
    if (taken) return;
    taken = true;
    quiet();
    input.value = "";
    say(2);
  });
  /** Theirs scores once they've stopped: typed, or its points changed. */
  const add = () => {
    quiet();
    if (taken && input.value.trim()) later(450, () => happen(line, mine, 0));
  };
  input.addEventListener("keydown", (e) => e.key === "Enter" && input.blur());
  input.addEventListener("blur", add);
  more.addEventListener("click", () => {
    say(mine >= 12 ? 2 : mine + 2);
    add();
    worth.animate?.([{ transform: "scale(1.3)" }, { transform: "none" }], { duration: 260 });
  });

  const clock = timed([440], draw);
  /** The next comes in from the right as the one before goes: the same slant every part of the page turns on. */
  function draw() {
    const t = before < 0 ? 1 : both(clock.is[0]);
    all.forEach((l, i) => {
      if (i === shows.length) put(l, { x: mix(view.w * 1.05, 0, over), o: over });
      else if (i === now) put(l, { x: mix(view.w * 1.05, 0, t) - over * view.w * 0.3, o: t * (1 - out(over)) });
      else put(l, { x: -view.w * 0.3 * (i === before ? t : 1), o: i === before ? (1 - out(t)) * (1 - over) : 0 });
    });
  }
  const rolls = turns(3100, () => {
    [before, now] = [now, (now + 1) % shows.length];
    // Round again, and the points with them.
    if (!now) START.forEach((n, i) => ((has[i] = n), tell(i)));
    clock.is[0] = clock.want[0] = 0;
    clock.to(0, 1);
    turn(now);
    begin();
  });
  /** `px`: how far into the part the page is; `size`: how much of it a state has. */
  function run(px, size) {
    const b = clamp(px / size);
    const s = Number(b > 0.5);
    const here = px > -view.h * 0.4 && px < size + view.h * 0.6;
    const g = both(between(b, 0.12, 0.88));
    if (g !== over) {
      over = g;
      draw();
    }
    if (s === state && here === seen) return;
    if (s !== state) words.forEach((x, i) => x.classList.toggle("on", i === s));
    [state, seen] = [s, here];
    rolls(here && !s && shows.length > 1);
    begin();
  }
  draw();
  return { run, stop: () => (quiet(), rolls(false)) };
}
