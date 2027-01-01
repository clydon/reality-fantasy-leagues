// The five games, each said so somebody who's never seen one gets it: what you do, then how you win. A swipe brings a game, and nothing about it changes on that
// swipe; the first of them and the last are then played another way, on a swipe of its own, and what that takes is as big as the game's name (the user,
// 2026-12-24: "The transition to modifications is too fast, and it doesn't read explicitly like a different way to play"). Then the number, with the rest of what
// can be changed going by behind it.
import { $, $$, between, both, clamp, fade, mix, out, put, reduce, shortScreen } from "../kit/kit.js";
import { face } from "../kit/shows.js";
import { timed } from "./timed.js";

const S = (v) => v / 100;
const away = (i, w, h) => ({ x: w * (i % 2 ? 1.28 : -0.28), y: h * (0.12 + (i % 5) * 0.17), s: 0.5, o: 0 });
const heart = `<svg viewBox="0 0 24 22" aria-hidden="true"><path class="full" d="M12 21C5 15.4 1 11.7 1 7.1 1 3.7 3.6 1 6.9 1 9 1 10.9 2 12 3.7 13.1 2 15 1 17.1 1 20.4 1 23 3.7 23 7.1c0 4.6-4 8.3-11 13.9z"/><path class="line" d="M12 19.7C5.5 14.5 2 11.1 2 7.2 2 4.2 4.2 2 6.9 2c1.8 0 3.5 1 4.4 2.6l.7 1.2.7-1.2C13.6 3 15.3 2 17.1 2 19.8 2 22 4.2 22 7.2c0 3.9-3.5 7.3-10 12.5z"/></svg>`;
const NAMES = { you: "You", maya: "Maya", dev: "Dev", riley: "Riley" };
const who = (k, n = "", size = 44) => `<span class="v-who${k === "you" ? " you" : ""}">${face(k, size)}<small>${NAMES[k]}</small>${n === "" ? "" : `<b class="num">${n}</b>`}</span>`;

/** A phone with little height has less for the picture: everybody in it a bit smaller, so nothing's on anything. */
/** Your team is two rows, its label over the foot of the second, and everybody's scores under that. */
const teamSize = (w, h) => S(Math.min(w * 0.31, (h - (shortScreen() ? 78 : 97) - 58) / 2.36));
const duelSize = (w, h) => S(Math.min(w * 0.46, h * 0.5));
const betSize = (w, h) => S(Math.min(w * 0.31, h * 0.3));
const pickSize = (w, h) => S(Math.min(w * 0.5, h * (h < 380 ? 0.43 : 0.47)));
const palSize = (w, h) => S(Math.min(w * 0.255, h * (h < 380 ? 0.205 : 0.225)));

/** Your team, by where each is on the list of twelve. */
const TEAM = [0, 1, 2, 3, 7];
/** The bracket, whole and small enough to follow at a glance: four of them, the two who go through, and yours. By where each is on the list (main.js EIGHT). */
const FIRST = [0, 4, 7, 2];
const AFTER = [[4, 2], [4]];
const place = (round, n, w, h) => ({ x: w * [0.15, 0.5, 0.835][round], y: h * [(n + 0.5) / 4, (n + 0.5) / 2, 0.5][round], s: Math.min((h / 4 / 118) * 0.94, (w * 0.265) / 100) * (round === 2 ? 1.24 : 1) });

/** `at(i, w, h, [on])`: where each of the twelve stands; `on`: 0 as it arrives, 1 once it's been changed (or, in one that isn't, once it's all been drawn). */
export const DEALS = [
  {
    id: "teams", set: 0,
    at(i, w, h, [on = 0]) {
      const n = TEAM.indexOf(i);
      if (n < 0) return away(i, w, h);
      const s = teamSize(w, h);
      const [y, lead, cap] = [59 * s + 15, n === 1, out(on)];
      const at = n < 3 ? { x: w * (0.165 + n * 0.335), y } : { x: w * (n === 3 ? 0.3325 : 0.6675), y: y + 118 * s + 12 };
      return { ...at, s: s * (lead ? 1 + cap * 0.17 : 1 - cap * 0.06), z: lead ? 14 : n < 3 ? 8 : 10, tag: lead && cap > 0.4 ? "Captain, counts twice" : null };
    },
    over: `<em class="v-tag cap">Your team</em><span class="v-row">${[["maya", 36], ["you", 31], ["dev", 24], ["riley", 19]].map(([k, n]) => who(k, n)).join("")}</span>`,
    moved(el, w, h, [on = 0]) {
      const [tag, row] = el.children;
      put(tag, { x: w / 2, y: 118 * teamSize(w, h) * 2 + 25, o: 1 - clamp(on * 4) });
      // Your points go up by what the captain made, and past Maya's.
      const up = between(on, 0.42, 0.78);
      const [maya, you] = row.children;
      const n = String(Math.round(mix(31, 40, up)));
      const b = you.lastElementChild;
      if (b.textContent !== n) b.textContent = n;
      const past = both(between(on, 0.72, 1));
      const far = you.offsetLeft - maya.offsetLeft;
      put(maya, { x: past * far, y: Math.sin(past * Math.PI) * 10 });
      put(you, { x: -past * far, y: -Math.sin(past * Math.PI) * 16, s: 1 + Math.sin(up * Math.PI) * 0.12 });
    },
  },
  {
    id: "pickem", set: 1,
    at(i, w, h) {
      if (i !== 4 && i !== 2) return away(i, w, h);
      const s = duelSize(w, h);
      const yours = i === 4;
      return { x: w * (yours ? 0.25 : 0.75), y: h * 0.13 + 62 * s, s, r: yours ? -2.5 : 2.5, z: 20, dim: yours ? 0 : 0.5, tag: yours ? "Your pick" : null };
    },
    over: `<b class="v-ask cap">Who lasts longer?</b><span class="v-two"><span>${who("you")}${who("dev")}</span><span>${who("maya")}${who("riley")}</span></span>`,
    moved(el, w, h, [on = 1]) {
      put(el.children[1], { y: h * 0.13 + 121 * duelSize(w, h) + 30 });
      $$(".v-who", el.children[1]).forEach((x, i) => put(x, { y: (1 - out(between(on, i * 0.16, 0.5 + i * 0.16))) * 46, o: clamp(between(on, i * 0.16, 0.3 + i * 0.16) * 2) }));
    },
  },
  {
    id: "four", set: 2,
    at(i, w, h) {
      const n = FIRST.indexOf(i);
      return n < 0 ? { x: w / 2, y: h * 1.2, s: 0.4, o: 0 } : { ...place(0, n, w, h), z: 10, dim: AFTER[0].includes(i) ? 0 : 0.5 };
    },
    // (What's on each card is main.js's to say: `filled`.)
    over: `<svg class="v-path" aria-hidden="true"><g></g><path/></svg><span class="v-got"></span>`,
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
        svg.long = road.getTotalLength();
        road.style.strokeDasharray = svg.long;
      }
      road.style.strokeDashoffset = svg.long * (1 - between(on, 0.1, 0.9));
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
      const row = [7, 4, 2].indexOf(i);
      if (row < 0) return away(i, w, h);
      const [s, yours] = [betSize(w, h), row === 1];
      return { x: w * (0.165 + row * 0.335), y: h * 0.13 + 68 * s, s: s * (yours ? 1.1 : 0.96), dim: yours ? 0 : 0.5, tag: yours ? "Your bet" : null, z: yours ? 20 : 10 };
    },
    over: `<b class="v-ask cap">Who goes home?</b><span class="v-bet"><span><b class="num">50</b><small>points on it</small></span><svg class="v-to" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h16M13 5l7 7-7 7"/></svg><span class="win"><b class="num">150</b><small>if you’re right</small></span></span>`,
    moved(el, w, h, [on = 1]) {
      const bet = el.children[1];
      put(bet, { y: h * 0.13 + 133 * betSize(w, h) + 40 });
      const down = out(between(on, 0, 0.4));
      put(bet.children[0], { y: (1 - down) * -40, o: clamp(down * 2) });
      const t = out(between(on, 0.5, 1));
      put(bet.children[1], { x: (1 - t) * -16, o: t });
      put(bet.children[2], { x: (1 - t) * -26, o: t });
    },
  },
  {
    id: "pool", set: 4,
    at(i, w, h) {
      const big = pickSize(w, h);
      if (i === 4) return { x: w / 2, y: h * 0.095 + 59 * big, s: big, tag: "Your pick", z: 20 };
      const past = [1, 7, 9].indexOf(i);
      const s = palSize(w, h);
      return past < 0 ? away(i, w, h) : { x: w * (0.165 + past * 0.335), y: h * 0.095 + 118 * big + 30 + 59 * s, s, tag: ["Maya’s pick", "Dev’s pick", "Riley’s pick"][past], z: 10 };
    },
    over: `<span class="v-pals">${["maya", "dev", "riley"].map((k) => face(k, 32)).join("")}</span><span class="v-lives">${heart.repeat(3)}</span>`,
    moved(el, w, h, [on = 0]) {
      const [pals, lives] = el.children;
      const y = h * 0.095 + 118 * pickSize(w, h) + 30;
      [...pals.children].forEach((f, i) => put(f, { x: w * (0.165 + i * 0.335) - 50 * palSize(w, h) - 9, y: y - 11 }));
      // They come down one after another; then the one that's gone, gone.
      [...lives.children].forEach((x, i) => {
        const t = out(between(on, i * 0.13, 0.3 + i * 0.13));
        const lost = i === 2 ? between(on, 0.78, 0.96) : 0;
        put(x, { y: mix(-46, 0, t) + Math.sin(lost * Math.PI) * 5, s: mix(0.5, 1, t) * (1 + Math.sin(lost * Math.PI) * 0.35), o: clamp(t * 3) });
        x.classList.toggle("gone", lost > 0.5);
      });
    },
  },
  { id: "all", set: 4, at: (i, w, h) => ({ x: w * (i % 2 ? 1.4 : -0.4), y: h * (-0.1 + (i / 11) * 1.1), s: 0.54, o: 0 }) },
];

/** What each asks of you, and how it's won. `sport`: said of a sport, where nobody goes home. */
const SAYS = [
  { name: "Fantasy league", does: "Pick a team of five from the cast.", wins: "What they do on the show scores you points. Best team wins.", sport: ["Pick a team of five players.", "What they do in the game scores you points. Best team wins."] },
  { name: "Pick’em", does: "Two at a time: who lasts longer?", wins: "Most right wins.", sport: ["Two at a time: who wins?", "Most right wins."] },
  { name: "Bracket", does: "Pick who wins every game, right up to the last one.", wins: "Most right wins. Later games count more." },
  { name: "Bet your points", does: "Everybody gets the same points, never money. Bet some on who goes home.", wins: "Right pays triple. Most points wins.", sport: ["Everybody gets the same points, never money. Bet some on who wins.", "Right pays triple. Most points wins."] },
  { name: "Survival pool", does: "Each week, pick somebody who won’t go home.", wins: "If they do, you’re out. Last one in wins.", sport: ["Each week, pick a team that’ll win.", "If they lose, you’re out. Last one in wins."] },
];
/** The two that are played another way, by their place: what it's called, how it goes, and that said of a sport. */
const OR = {
  0: ["Or with a captain", "Choose one of your five. Their points count twice."],
  4: ["Or with three lives", "Your pick goes home? You lose a life, and you’re still in.", "Your pick loses? You lose a life, and you’re still in."],
};
/** Everything else a game can be changed by, going by behind the number: each a setting or a game Start a game has (start-gallery's CHANGES and menu.js), said so
 *  somebody who's never seen it knows what it does. */
const REST = [
  ["Three lives", "Start or sit", "Double or nothing", "Play in teams", "The finale counts double"],
  ["Two of you are traitors", "Head to head", "First to 50 points", "Split the pot", "Never the same pick twice"],
  ["Bid for your team", "Lowest score is out", "A captain", "All of you against the show", "Both right pays triple"],
  ["Rank who goes home", "Buy your way back in", "Three people for $100", "Names out of a hat", "Take turns asking"],
];

/** The states, a swipe each: which game, and whether it's been changed. The last is the number. (page.html says how many: --n.) */
const STATES = [[0, 0], [0, 1], [1, 0], [2, 0], [3, 0], [4, 0], [4, 1], [5, 0]];
/** Where each game is first on the screen, for whose show is behind it. */
export const FIRSTS = [0, 2, 3, 4, 5, 7];
const N = STATES.length - 1;
/** `table()`: the deal (kit/deal.js). */
export function games(el, table) {
  const words = $(".g-words", el);
  words.innerHTML = SAYS.map((g, i) => `<div class="g-game"><h2 class="cap">${g.name}</h2><div class="g-say"><p></p><p class="win"></p></div>${OR[i] ? `<div class="g-or"><p class="g-wedge cap">${OR[i][0]}</p><p>${OR[i][1]}</p></div>` : ""}</div>`).join("");
  const blocks = [...words.children];
  const tell = (sport) => {
    blocks.forEach((b, i) => {
      $$(".g-say p", b).forEach((p, k) => (p.textContent = (sport && SAYS[i].sport ? SAYS[i].sport : [SAYS[i].does, SAYS[i].wins])[k]));
      if (OR[i]) $(".g-or", b).lastElementChild.textContent = (sport && OR[i][2]) || OR[i][1];
    });
    // (What the deal itself asks: it's dealt again whenever somebody names theirs, so only a sport has it changed.)
    if (sport) $$(".v-ask", el).forEach((x) => (x.textContent = "Who wins?"));
  };
  tell(false);
  const [same, count] = [$(".g-same", el), $(".g-count", el)];
  $(".g-lanes", el).innerHTML = REST.map((l) => `<div><div>${[...l, ...l, ...l].map((x) => `<span class="cap">${x}</span>`).join("")}</div></div>`).join("");
  /** How far each has gone, by the clock: 0 as it arrives, 1 once it's drawn; for the two that are changed, how far that's got. */
  const clock = timed([1000, 620, 900, 740, 1050], () => (is.forEach((v, i) => i < 5 && (v[0] = clock.is[i])), table()?.again()));
  const is = DEALS.map(() => [0]);
  const changed = Object.keys(OR).map((g) => ({ g: Number(g), from: STATES.findIndex((x) => x[0] === Number(g)), say: $(".g-say", blocks[g]), or: $(".g-or", blocks[g]) }));
  function run(px, size) {
    const b = clamp(px / size, 0, N);
    const k = Math.min(Math.floor(b), N - 1);
    const f = reduce ? Number(b - k > 0.5) : between(b - k, 0.12, 0.88);
    const [g, next] = [STATES[k][0], STATES[k + 1][0]];
    [1, 2, 3].forEach((i) => clock.to(i, Number(b > FIRSTS[i] - 0.5)));
    changed.forEach(({ g: i, from }) => clock.to(i, Number(b > from + 0.4)));
    // One that's being changed stays where it is: the deal goes nowhere.
    table()?.go(g, Math.min(g + 1, DEALS.length - 1), g === next ? 0 : f);
    blocks.forEach((x, i) => {
      const [here, late] = i === g ? (next === g ? [1, 0] : [1 - clamp(f * 2.6), -f * 34]) : i === next ? [clamp(f * 2.6 - 1.6), (1 - out(clamp(f * 2.6 - 1.6))) * 30] : [0, 0];
      put(x, { y: late, o: here });
    });
    // The words of the two, by how far each has been changed; a game's name stays where it is.
    let quiet = 0;
    changed.forEach(({ from, say, or }) => {
      const t = reduce ? Number(b > from + 0.5) : between(b, from + 0.24, from + 0.62);
      put(say, { y: -t * 14, o: 1 - clamp(t * 2.4) });
      put(or, { o: clamp(t * 2.4 - 1.2) });
      put(or.firstElementChild, { x: (1 - out(clamp(t * 1.7 - 0.7))) * -90 });
      quiet = Math.max(quiet, between(b, from + 0.7, from + 0.95) * (1 - between(b, from + 1.05, from + 1.3)));
    });
    fade(same, quiet);
    const last = k === N - 1 ? f : 0;
    put(count, { s: mix(0.82, 1, out(clamp(last * 1.6 - 0.6))), o: clamp(last * 2.4 - 1.4) });
  }
  return { is, run, tell };
}
/** The bracket's later rounds: who you've got in each, drawn as the first round's are. `set`: the eight, by their places on the list. */
export function filled(el, set) {
  const got = $(".v-got", el);
  if (got) got.innerHTML = AFTER.flat().map((i, k, l) => `<span class="v-side"><span class="d-who"><span>${set[i]}</span></span>${k === l.length - 1 ? '<em class="d-tag cap">Your winner</em>' : ""}</span>`).join("");
}
