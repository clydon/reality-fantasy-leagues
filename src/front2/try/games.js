// The five games, each said so somebody who's never seen one gets it: what you do, then how you win. A swipe brings a game and nothing about it changes on that
// swipe; the first of them and the last are then played another way, on a swipe of its own, and what that takes is as big as the game's name. Three ways to show
// it (`mode`): a, it's said; b, the same team or the same pick in both games, side by side; c, it's asked. Then the number, with the rest of what can be changed
// going by behind it.
import { $, $$, between, both, clamp, fade, mix, out, put, reduce } from "../kit/kit.js";
import { face } from "../kit/shows.js";
import { timed } from "./timed.js";

const S = (v) => v / 100;
const away = (i, w, h) => ({ x: w * (i % 2 ? 1.28 : -0.28), y: h * (0.12 + (i % 5) * 0.17), s: 0.5, o: 0 });
const heart = `<svg viewBox="0 0 24 22" aria-hidden="true"><path class="full" d="M12 21C5 15.4 1 11.7 1 7.1 1 3.7 3.6 1 6.9 1 9 1 10.9 2 12 3.7 13.1 2 15 1 17.1 1 20.4 1 23 3.7 23 7.1c0 4.6-4 8.3-11 13.9z"/><path class="line" d="M12 19.700C5.500 14.500 2 11.100 2 7.200 2 4.200 4.200 2 6.900 2c1.800 0 3.500 1 4.400 2.600l.7 1.200.7-1.200C13.600 3 15.300 2 17.100 2 19.800 2 22 4.200 22 7.200c0 3.900-3.500 7.300-10 12.500z"/></svg>`;
const chip = (c) => `<svg viewBox="0 0 60 26" aria-hidden="true"><path fill="${c}" d="M2 10v7c0 4.400 12.500 8 28 8s28-3.600 28-8v-7z"/><ellipse cx="30" cy="10" rx="28" ry="9" fill="${c}"/><path fill="#fff" opacity=".9" d="M9 17.500l6 2.200v5l-6-2.200zM26 20h8v5h-8zM45 19.700l6-2.200v5l-6 2.200z"/><ellipse cx="30" cy="10" rx="17" ry="5" fill="none" stroke="#fff" stroke-width="2" opacity=".85"/></svg>`;
const NAMES = { you: "You", maya: "Maya", dev: "Dev", riley: "Riley" };
const who = (k, n = "", size = 44) => `<span class="v2-who${k === "you" ? " you" : ""}">${face(k, size)}<small>${NAMES[k]}</small>${n === "" ? "" : `<b class="num">${n}</b>`}</span>`;

let mode = "a";
export const way = (m) => (mode = m);

/** The bracket, whole and small enough to follow at a glance: four of them, the two who go through, and yours. By where each is on the list (main.js EIGHT). */
const FIRST = [0, 4, 7, 2];
const AFTER = [[4, 2], [4]];
const place = (round, n, w, h) => ({ x: w * [0.15, 0.5, 0.835][round], y: h * [(n + 0.5) / 4, (n + 0.5) / 2, 0.5][round], s: Math.min((h / 4 / 118) * 0.94, (w * 0.265) / 100) * (round === 2 ? 1.24 : 1) });

/** `at(i, w, h, [on])`: where each of the twelve stands; `on`: 0 as it arrives, 1 once it's been changed (or, in one that isn't, once it's all been drawn). */
export const DEALS = [
  {
    id: "teams", set: 0,
    at(i, w, h, [on = 0]) {
      const s = S(Math.min(w * 0.31, h * 0.29));
      const two = mode === "b" ? both(on) : 0;
      const cap = mode === "b" ? 0 : out(on);
      const five = [0, 1, 2, 3, 7].indexOf(i);
      const twin = [4, 5, 6, 8, 9].indexOf(i);
      if (five < 0 && twin < 0) return away(i, w, h);
      const n = five < 0 ? twin : five;
      const y = 59 * s + 15;
      const alone = n < 3 ? { x: w * (0.165 + n * 0.335), y, s } : { x: w * (n === 3 ? 0.3325 : 0.6675), y: y + 118 * s + 12, s };
      // Side by side: the same five in both, two and two and one, theirs on the right with a captain.
      const t = S(Math.min(w * 0.215, h * 0.165));
      const lead = five < 0 && n === 1;
      const small = { x: (five < 0 ? w * 0.765 : w * 0.235) + (n === 4 ? 0 : (n % 2 ? 1 : -1) * 54 * t), y: h * 0.13 + 59 * t + Math.floor(n / 2) * 125 * t, s: t * (lead ? 1.24 : 1) };
      const at = { x: mix(alone.x, small.x, two), y: mix(alone.y, small.y, two) , s: mix(alone.s, small.s, two) * (n === 1 ? 1 + cap * 0.17 : 1 - cap * 0.06) };
      return { ...at, z: n === 1 ? 14 : n < 3 ? 8 : 10, o: five < 0 ? Number(two > 0) : 1, tag: n === 1 && (cap > 0.4 || (lead && two > 0.6)) ? (two ? "Captain" : "Captain, counts twice") : null };
    },
    over: `<em class="v2-tag cap">Your team</em><span class="v2-row">${[["maya", 36], ["you", 31], ["dev", 24], ["riley", 19]].map(([k, n]) => who(k, n)).join("")}</span>
      <span class="v2-heads"><b class="cap">No captain</b><b class="cap on">A captain</b></span><span class="v2-sum"><span><b class="num">31</b><small>points this week</small></span><span><b class="num">40</b><small>points this week</small></span></span>`,
    moved(el, w, h, [on = 0]) {
      const [tag, row, heads, sum] = el.children;
      const b = mode === "b";
      const s = S(Math.min(w * 0.31, h * 0.29));
      put(tag, { x: w / 2, y: 118 * s * 2 + 25, o: 1 - clamp(on * 4) });
      // Your points go up by what the captain made, and past Maya's.
      const up = b ? 0 : between(on, 0.42, 0.78);
      const [maya, you] = row.children;
      const n = String(Math.round(mix(31, 40, up)));
      const m = you.lastElementChild;
      if (m.textContent !== n) m.textContent = n;
      const past = b ? 0 : both(between(on, 0.72, 1));
      const far = you.offsetLeft - maya.offsetLeft;
      put(maya, { x: past * far, y: Math.sin(past * Math.PI) * 10 });
      put(you, { x: -past * far, y: -Math.sin(past * Math.PI) * 16, s: 1 + Math.sin(up * Math.PI) * 0.12 });
      fade(row, b ? 1 - clamp(on * 3) : 1);
      const g = out(between(on, 0.5, 0.9));
      [...heads.children].forEach((x, i) => put(x, { x: (i ? 1 : -1) * (1 - g) * 60, o: b ? g : 0 }));
      const t = S(Math.min(w * 0.215, h * 0.165));
      put(sum, { y: h * 0.13 + 368 * t + 16, o: b ? between(on, 0.72, 0.95) : 0 });
    },
  },
  {
    id: "pickem", set: 1,
    at(i, w, h) {
      const s = S(Math.min(w * 0.46, h * 0.5));
      if (i === 4 || i === 2) return { x: w * (i === 4 ? 0.25 : 0.75), y: h * 0.13 + 62 * s, s, r: i === 4 ? -2.5 : 2.5, z: 20, dim: i === 2 ? 0.5 : 0, tag: i === 4 ? "Your pick" : null };
      return away(i, w, h);
    },
    over: `<b class="v2-ask cap">Who lasts longer?</b><span class="v2-two"><span>${who("you")}${who("dev")}</span><span>${who("maya")}${who("riley")}</span></span>`,
    moved(el, w, h, [on = 1]) {
      const s = S(Math.min(w * 0.46, h * 0.5));
      put(el.children[1], { y: h * 0.13 + 62 * s + 59 * s + 30 });
      $$(".v2-who", el.children[1]).forEach((x, i) => put(x, { y: (1 - out(between(on, i * 0.16, 0.5 + i * 0.16))) * 46, o: clamp(between(on, i * 0.16, 0.3 + i * 0.16) * 2) }));
    },
  },
  {
    id: "four", set: 2,
    at(i, w, h) {
      const n = FIRST.indexOf(i);
      return n < 0 ? { x: w / 2, y: h * 1.2, s: 0.4, o: 0 } : { ...place(0, n, w, h), z: 10, dim: AFTER[0].includes(i) ? 0 : 0.5 };
    },
    // (What's on each card is main.js's to say: `filled`.)
    over: `<svg class="v2-path" aria-hidden="true"><g></g><path/></svg><span class="v2-got"></span>`,
    moved(el, w, h, [on = 1]) {
      const [svg, got] = el.children;
      const [back, road] = svg.children;
      if (svg.dataset.of !== `${w} ${h}`) {
        svg.dataset.of = `${w} ${h}`;
        svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
        const join = (a, b) => `M${a.x} ${a.y}H${(a.x + b.x) / 2}V${b.y}H${b.x}`;
        const all = [[0, 0, 0], [0, 1, 0], [0, 2, 1], [0, 3, 1], [1, 0, 0], [1, 1, 0]];
        const box = ({ x, y, s }) => `<rect x="${x - 54 * s}" y="${y - 44 * s}" width="${108 * s}" height="${88 * s}" rx="3"/>`;
        back.innerHTML = `<path d="${all.map(([r, n, to]) => join(place(r, n, w, h), place(r + 1, to, w, h))).join("")}"/>${[0, 1, 2, 3].map((n) => box(place(0, n, w, h))).join("")}${[0, 1].map((n) => box(place(1, n, w, h))).join("")}`;
        road.setAttribute("d", join(place(0, 1, w, h), place(1, 0, w, h)) + join(place(1, 0, w, h), place(2, 0, w, h)).replace(/^M[\d.]+ [\d.]+/, ""));
        road.style.strokeDasharray = road.getTotalLength();
      }
      road.style.strokeDashoffset = road.getTotalLength() * (1 - between(on, 0.1, 0.9));
      let k = 0;
      AFTER.forEach((l, r) =>
        l.forEach((_, n) => {
          const c = got.children[k++];
          if (!c) return;
          const p = place(r + 1, n, w, h);
          const t = between(on, 0.2 + r * 0.36, 0.52 + r * 0.36);
          put(c, { x: p.x - 50 - (1 - out(t)) * 26, y: p.y - 59, s: p.s * mix(0.7, 1, out(t)), o: clamp(t * 3) });
        })
      );
    },
  },
  {
    id: "bets", set: 3,
    at(i, w, h) {
      const s = S(Math.min(w * 0.31, h * 0.3));
      const row = [7, 4, 2].indexOf(i);
      if (row >= 0) return { x: w * (0.165 + row * 0.335), y: h * 0.13 + 68 * s, s: s * (row === 1 ? 1.1 : 0.96), dim: row === 1 ? 0 : 0.5, tag: row === 1 ? "Your bet" : null, z: row === 1 ? 20 : 10 };
      return away(i, w, h);
    },
    over: `<b class="v2-ask cap">Who goes home?</b><span class="v2-bet"><span class="v2-chips">${["#c25fd0", "#3a63e0", "#d8404f", "#3a63e0", "#c25fd0"].map(chip).join("")}</span><span><b class="num">50</b><small>points on it</small></span><svg class="v2-to" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h16M13 5l7 7-7 7"/></svg><span class="win"><b class="num">150</b><small>if you’re right</small></span></span>`,
    moved(el, w, h, [on = 1]) {
      const s = S(Math.min(w * 0.31, h * 0.3));
      const bet = el.children[1];
      put(bet, { y: h * 0.13 + 68 * s + 65 * s + 40 });
      [...bet.firstElementChild.children].forEach((c, i) => {
        const t = out(between(on, i * 0.09, 0.32 + i * 0.09));
        put(c, { y: -i * 9 - (1 - t) * 70, o: clamp(t * 3) });
      });
      const t = out(between(on, 0.6, 1));
      put(bet.children[2], { x: (1 - t) * -16, o: t });
      put(bet.children[3], { x: (1 - t) * -26, o: t });
    },
  },
  {
    id: "pool", set: 4,
    at(i, w, h, [on = 0]) {
      const two = mode === "b" ? both(on) : 0;
      const big = S(Math.min(w * 0.5, h * 0.47));
      const half = S(Math.min(w * 0.45, h * 0.46));
      const y = mix(h * 0.095 + 59 * big, h * 0.13 + 59 * half, two);
      // The same pick, in both: one card that turns out to be two.
      if (i === 4) return { x: mix(w / 2, w * 0.235, two), y, s: mix(big, half, two), tag: two > 0.5 ? "You’re out" : "Your pick", z: 20, dim: two * 0.62 };
      if (i === 8) return { x: mix(w / 2, w * 0.765, two), y, s: mix(big, half, two), tag: two > 0.5 ? "You’re still in" : null, z: 19, o: two > 0 ? 1 : 0 };
      const past = [1, 7, 9].indexOf(i);
      const s = S(Math.min(w * 0.255, h * 0.225));
      return past < 0 ? away(i, w, h) : { x: w * (0.165 + past * 0.335), y: h * 0.095 + 118 * big + 30 + 59 * s + two * h * 0.3, s, tag: ["Maya’s pick", "Dev’s pick", "Riley’s pick"][past], z: 10, o: 1 - clamp(two * 2) };
    },
    over: `<span class="v2-pals">${["maya", "dev", "riley"].map((k) => face(k, 32)).join("")}</span><span class="v2-lives">${heart.repeat(3)}</span><span class="v2-heads"><b class="cap">One life</b><b class="cap on">Three lives</b></span><span class="v2-left"><span>${heart}</span><span>${heart.repeat(3)}</span></span>`,
    moved(el, w, h, [on = 0]) {
      const [pals, lives, heads, left] = el.children;
      const b = mode === "b";
      const big = S(Math.min(w * 0.5, h * 0.47));
      const s = S(Math.min(w * 0.255, h * 0.225));
      const y = h * 0.095 + 118 * big + 30;
      [...pals.children].forEach((f, i) => put(f, { x: w * (0.165 + i * 0.335) - 50 * s - 9, y: y - 11, o: b ? 1 - clamp(on * 3) : 1 }));
      fade(lives, b ? 0 : 1);
      // They come down one after another; then the one that's gone, gone.
      [...lives.children].forEach((x, i) => {
        const t = out(between(on, i * 0.13, 0.3 + i * 0.13));
        const lost = i === 2 ? between(on, 0.78, 0.96) : 0;
        put(x, { y: mix(-46, 0, t) + Math.sin(lost * Math.PI) * 5, s: mix(0.5, 1, t) * (1 + Math.sin(lost * Math.PI) * 0.35), o: clamp(t * 3) });
        x.classList.toggle("gone", lost > 0.5);
      });
      const half = S(Math.min(w * 0.45, h * 0.46));
      const g = out(between(on, 0.5, 0.9));
      fade(heads, b ? 1 : 0);
      [...heads.children].forEach((x, i) => put(x, { x: (i ? 1 : -1) * (1 - g) * 60, o: b ? g : 0 }));
      put(left, { y: h * 0.13 + 118 * half + 26, o: b ? between(on, 0.72, 0.95) : 0 });
    },
  },
  { id: "all", set: 4, at: (i, w, h) => ({ x: w * (i % 2 ? 1.4 : -0.4), y: h * (-0.1 + (i / 11) * 1.1), s: 0.54, o: 0 }) },
];

/** What each asks of you, and how it's won. `sport`: said of a sport, where nobody goes home. */
const SAYS = [
  { name: "Fantasy league", does: "Pick a team of five from the cast.", wins: "What they do on the show scores you points. Best team wins.", sport: ["Pick a team of five players.", "What they do in the game scores you points. Best team wins."] },
  { name: "Pick’em", does: "Two at a time: who lasts longer?", wins: "Most right wins.", sport: ["Two at a time: who wins?", "Most right wins."] },
  { name: "Bracket", does: "Pick who wins every game, right up to the last one.", wins: "Most right wins. Later games pay more." },
  { name: "Bet your points", does: "Everybody gets the same points, never money. Bet some on who goes home.", wins: "Right pays triple. Most points wins.", sport: ["Everybody gets the same points, never money. Bet some on who wins.", "Right pays triple. Most points wins."] },
  { name: "Survival pool", does: "Each week, pick somebody who won’t go home.", wins: "If they do, you’re out. Last one in wins.", sport: ["Each week, pick a team that’ll win.", "If they lose, you’re out. Last one in wins."] },
];
/** The two that are changed, by their place: said, side by side, or asked. */
const seg = (one, two) => `<div class="g2-seg" role="group"><i aria-hidden="true"></i><button type="button" data-n="0">${one}</button><button type="button" data-n="1">${two}</button></div>`;
const OR = {
  0: `<div class="g2-or a"><p class="g2-wedge cap">Or with a captain</p><p>Choose one of your five. Their points count twice.</p></div>
    <div class="g2-or b"><p class="g2-wedge cap">Play it either way</p><p>The same team, the same week:</p></div>
    <div class="g2-or c"><b class="cap">Who counts twice?</b>${seg("Nobody", "A captain")}<p>Choose one of your five each week.</p></div>`,
  4: `<div class="g2-or a"><p class="g2-wedge cap">Or with three lives</p><p>Your pick goes home? You lose a life, and you’re still in.</p></div>
    <div class="g2-or b"><p class="g2-wedge cap">Play it either way</p><p>Say your pick goes home:</p></div>
    <div class="g2-or c"><b class="cap">How many lives?</b>${seg("One", "Three")}<p>You lose one when your pick goes home.</p></div>`,
};
/** Everything else a game can be changed by, going by behind the number: each a setting or a game Start a game has (start-gallery's CHANGES and menu.js), said so
 *  somebody who's never seen it knows what it does. */
const REST = [
  ["Three lives", "Start or sit", "Double or nothing", "Play in teams", "The finale counts double"],
  ["Two of you are traitors", "Head to head", "First to 50 points", "Split the pot", "Never the same pick twice"],
  ["Bid for your team", "Lowest score is out", "A captain", "All of you against the show", "Both right pays triple"],
  ["Rank who goes home", "Buy your way back in", "A team on a budget", "Names out of a hat", "Take turns asking"],
];

/** The states, a swipe each: which game, and whether it's been changed. The last is the number. */
const STATES = [[0, 0], [0, 1], [1, 0], [2, 0], [3, 0], [4, 0], [4, 1], [5, 0]];
/** Where each game is first on the screen, for whose show is behind it. */
export const FIRSTS = [0, 2, 3, 4, 5, 7];
const N = STATES.length - 1;
/** `table()`: the deal (kit/deal.js). */
export function games(el, table) {
  const words = $(".g2-words", el);
  words.innerHTML = SAYS.map((g, i) => `<div class="g2-game"><h2 class="cap">${g.name}</h2><div class="g2-say"><p></p><p class="win"></p></div>${OR[i] ?? ""}</div>`).join("");
  const blocks = [...words.children];
  const tell = (sport) => blocks.forEach((b, i) => $$(".g2-say p", b).forEach((p, k) => (p.textContent = (sport && SAYS[i].sport ? SAYS[i].sport : [SAYS[i].does, SAYS[i].wins])[k])));
  tell(false);
  const [same, count] = [$(".g2-same", el), $(".g2-count", el)];
  $(".g2-lanes", el).innerHTML = REST.map((l) => `<div><div>${[...l, ...l, ...l].map((x) => `<span class="cap">${x}</span>`).join("")}</div></div>`).join("");
  /** How far each has gone, by the clock: 0 as it arrives, 1 once it's drawn; for the two that are changed, how far that's got. */
  const clock = timed([1300, 900, 1500, 1200, 1300], () => (is.forEach((v, i) => i < 5 && (v[0] = clock.is[i])), table()?.again(), told()));
  const is = DEALS.map(() => [0]);
  let b = 0;
  /** What somebody's tapped, where it's asked: theirs till they've gone on. */
  const said = {};
  const changed = Object.keys(OR).map((g) => {
    const at = blocks[g];
    const s = $(".g2-seg", at);
    $$("button", s).forEach((x) => x.addEventListener("click", () => ((said[g] = Number(x.dataset.n)), run(b, 1))));
    return { g: Number(g), from: STATES.findIndex((x) => x[0] === Number(g)), say: $(".g2-say", at), ors: $$(".g2-or", at), seg: s };
  });
  /** The words of the two, by how far each has been changed; a game's name stays where it is. */
  function told() {
    let quiet = 0;
    changed.forEach(({ g, from, say, ors, seg }) => {
      const on = is[g][0];
      const t = reduce ? Number(b > from + 0.5) : between(b, from + 0.3, from + 0.62);
      put(say, { y: -t * 14, o: 1 - clamp(t * 2.4) });
      ors.forEach((x) => {
        const mine = x.classList.contains(mode);
        put(x, { o: mine ? clamp(t * 2.4 - 1.2) : 0 });
        if (mine && x.firstElementChild.classList.contains("g2-wedge")) put(x.firstElementChild, { x: (1 - out(clamp(t * 1.7 - 0.7))) * -90 });
      });
      const n = said[g] ?? Number(clock.want[g] > 0 && on > 0.12);
      seg.dataset.at = n;
      $$("button", seg).forEach((x) => x.setAttribute("aria-pressed", String(Number(x.dataset.n) === n)));
      quiet = Math.max(quiet, between(b, from + 0.7, from + 0.95) * (1 - between(b, from + 1.05, from + 1.3)));
    });
    fade(same, quiet);
  }
  function run(px, size) {
    b = clamp(px / size, 0, N);
    const k = Math.min(Math.floor(b), N - 1);
    const f = reduce ? Number(b - k > 0.5) : between(b - k, 0.12, 0.88);
    const [g, next] = [STATES[k][0], STATES[k + 1][0]];
    [1, 2, 3].forEach((i) => clock.to(i, Number(b > FIRSTS[i] - 0.35)));
    changed.forEach(({ g: i, from }) => {
      const over = b > from + 0.5;
      if (!over || b > from + 1.6) delete said[i];
      clock.to(i, Number(over && said[i] !== 0));
    });
    // One that's being changed stays where it is: the deal goes nowhere.
    table()?.go(g, Math.min(g + 1, DEALS.length - 1), g === next ? 0 : f);
    blocks.forEach((x, i) => {
      const [here, late] = i === g ? (next === g ? [1, 0] : [1 - clamp(f * 2.6), -f * 34]) : i === next ? [clamp(f * 2.6 - 1.6), (1 - out(clamp(f * 2.6 - 1.6))) * 30] : [0, 0];
      put(x, { y: late, o: here });
    });
    told();
    const last = k === N - 1 ? f : 0;
    put(count, { s: mix(0.82, 1, out(clamp(last * 1.6 - 0.6))), o: clamp(last * 2.4 - 1.4) });
  }
  return { is, run, tell };
}
/** The bracket's later rounds: who you've got in each, drawn as the first round's are. `set`: the eight, by their places on the list. */
export function filled(el, set) {
  const got = $(".v2-got", el);
  if (got) got.innerHTML = AFTER.flat().map((i, k, l) => `<span class="v2-side${k === l.length - 1 ? " last" : ""}"><span class="d-who"><span>${set[i]}</span></span>${k === l.length - 1 ? '<em class="d-tag cap">Your winner</em>' : ""}</span>`).join("");
}
