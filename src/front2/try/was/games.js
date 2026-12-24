// The ways to play, each one changed in front of you: two or three of the settings Start a game really has for a show, in its words, and the picture answers.
// They turn on as you scroll and answer a tap. (The app's own: src/lib/game/start-gallery, "standing" with lives, "second", confidence, "knockouts", "double",
// "parlay", who plays, "captain", "spread" by men and women; a bracket's rounds double by themselves.)
//
// The count beside them is how many different games there are with what's been shown so far, and nothing's multiplied out: scripts/count-games.js --page walks
// what the maker accepts on Survivor's rules and writes counts.json. As a game goes by, the rest of what can be changed about it is counted too.
import { GAMES as OLD } from "../../kit/deal.js";
import { $$, between, clamp, fade, mix, out, put, reduce } from "../../kit/kit.js";
import { face } from "../../kit/shows.js";
import COUNTS from "../../counts.json";

const heart = `<svg viewBox="0 0 24 22" aria-hidden="true"><path fill="#ff4d5e" d="M12 21C5 15.4 1 11.7 1 7.1 1 3.7 3.6 1 6.9 1 9 1 10.9 2 12 3.7 13.1 2 15 1 17.1 1 20.4 1 23 3.7 23 7.1c0 4.6-4 8.3-11 13.9z"/></svg>`;
const chip = (c) => `<svg viewBox="0 0 60 26" aria-hidden="true"><path fill="${c}" d="M2 10v7c0 4.400 12.500 8 28 8s28-3.600 28-8v-7z"/><ellipse cx="30" cy="10" rx="28" ry="9" fill="${c}"/><path fill="#fff" opacity=".9" d="M9 17.500l6 2.200v5l-6-2.200zM26 20h8v5h-8zM45 19.700l6-2.200v5l-6 2.200z"/><ellipse cx="30" cy="10" rx="17" ry="5" fill="none" stroke="#fff" stroke-width="2" opacity=".85"/></svg>`;
const S = (v) => v / 100;
const away = (i, w, h) => ({ x: w * (i % 2 ? 1.28 : -0.28), y: h * (0.12 + (i % 5) * 0.17), s: 0.5, o: 0 });

/** `at(i, w, h, on)`: where each of the twelve stands, by how far each switch is on (0 to 1); `over`: what's drawn with them; `moved`: its places. */
export const PLAYS = [
  {
    id: "pool", name: "Survival pool", line: "Say who’s safe this week. Get it wrong and you’re out.", set: 0, switches: ["Three lives", "Two picks"],
    at(i, w, h, [, two]) {
      if (i === 4) return { x: mix(w / 2, w * 0.27, two), y: h * 0.42, s: S(mix(Math.min(w * 0.52, h * 0.46), Math.min(w * 0.44, h * 0.44), two)), tag: two > 0.5 ? "Safe" : "Your pick", z: 20 };
      if (i === 8) return { x: mix(w * 1.4, w * 0.73, two), y: h * 0.42, s: S(Math.min(w * 0.44, h * 0.44)), tag: "Safe", z: 19, o: clamp(two * 3) };
      const past = [1, 7, 9].indexOf(i);
      return past < 0 ? away(i, w, h) : { x: w * (0.18 + past * 0.32), y: h * 0.86, s: S(Math.min(w * 0.22, h * 0.21)), tag: ["Maya", "Dev", "Riley"][past], z: 10 };
    },
    over: `<span class="v-hearts">${heart.repeat(3)}</span>`,
    moved(el, w, h, [lives]) {
      [...el.firstElementChild.children].forEach((x, i) => {
        const t = out(between(lives, i * 0.2, 0.6 + i * 0.2));
        put(x, { y: mix(-46, 0, t), s: mix(0.5, 1, t), o: clamp(t * 3) });
      });
    },
  },
  {
    id: "pickem", name: "Pick’em", line: "This one or that one? Everybody calls it before it airs.", set: 1, switches: ["Say how sure", "Lowest is out"],
    at(i, w, h) {
      const s = S(Math.min(w * 0.46, h * 0.52));
      if (i === 4 || i === 2) return { x: w * (i === 4 ? 0.25 : 0.75), y: h * (i === 4 ? 0.33 : 0.4), s, r: i === 4 ? -3 : 3, z: 20, dim: i === 2 ? 0.55 : 0, tag: i === 4 ? "Your pick" : null };
      return away(i, w, h);
    },
    over: `<span class="v-sure"><b class="num">3</b>points if you’re sure</span><span class="v-table">${[["you", 11], ["maya", 9], ["dev", 8], ["riley", 4]].map(([k, n]) => `<span>${face(k, 40)}<b class="num">${n}</b></span>`).join("")}<em class="cap">Out</em></span>`,
    moved(el, w, h, [sure, low]) {
      const [badge, table] = el.children;
      put(badge, { x: 0, y: h * 0.33 + Math.min(w * 0.46, h * 0.52) * 0.59 + 14 + (1 - out(sure)) * 18, o: clamp(sure * 2) });
      fade(table, 1);
      const last = table.children[3];
      put(last, { y: out(low) * 14, r: out(low) * 13, o: 1 - low * 0.45 });
      put(table.children[4], { s: mix(1.8, 1, out(low)), r: -8, o: clamp(low * 2) });
    },
  },
  { ...OLD[3], line: "Guess who beats who, all the way to the winner.", set: 2, switches: [], says: "Every round pays double the last" },
  {
    id: "bets", name: "Bet your points", line: "Everybody gets the same points. Back who’s going home, and right pays three times.", set: 3, switches: ["Double or nothing", "Both or nothing"],
    at(i, w, h, [, both]) {
      const s = S(Math.min(w * 0.3, h * 0.3));
      const row = [7, 4, 2].indexOf(i);
      if (row >= 0) return { x: w * (0.17 + row * 0.33), y: h * mix(0.3, 0.2, both) - (row === 1 ? 8 : 0), s: s * (row === 1 ? 1.12 : 0.94), dim: row === 1 ? 0 : 0.35, tag: row === 1 ? "Goes home" : null, z: row === 1 ? 20 : 10 };
      if (i === 10) return { x: w / 2, y: h * mix(1.2, 0.83, both), s: s * 1.02, tag: "Wins the week", z: 18, o: clamp(both * 3) };
      return away(i, w, h);
    },
    over: `<span class="v-link"></span><span class="v-chips">${["#c25fd0", "#3a63e0", "#d8404f", "#3a63e0", "#c25fd0", "#d8404f"].map(chip).join("")}</span><b class="v-stake num"></b><span class="v-both cap">Both right? Triple again</span>`,
    moved(el, w, h, [more, both]) {
      const [link, chips, stake, words] = el.children;
      const y = h * mix(0.62, 0.5, both);
      put(link, { x: w / 2 - 2, y: h * 0.34, sy: Math.max(0.001, out(both)) * h * 0.34, o: both });
      [...chips.children].forEach((c, i) => {
        const t = i < 3 ? 1 : out(between(more, (i - 3) * 0.18, 0.55 + (i - 3) * 0.18));
        put(c, { x: mix(w / 2 - 34, w * 0.06, both), y: y - i * 9 - (1 - t) * 60, o: i < 3 ? 1 : clamp(t * 3) });
      });
      put(stake, { x: mix(w / 2 + 42, w * 0.06 + 76, both), y: y - 22 });
      const n = more > 0.5 ? "100" : "50";
      if (stake.textContent !== n) stake.textContent = n;
      put(words, { x: w * 0.55, y: h * 0.47, o: clamp(both * 2 - 0.6) });
    },
  },
  {
    id: "teams", name: "Fantasy league", line: "Pick a team of them. When they do well, you score.", set: 4, switches: ["Start or sit", "Captain", "A man, a woman"],
    at(i, w, h, [sit, cap, one = 0]) {
      const five = [0, 1, 2, 3, 7].indexOf(i);
      if (five < 0) return away(i, w, h);
      const s = S(Math.min(w * 0.31, h * 0.34));
      if (five < 3) {
        const lead = five === 1;
        const tag = lead && cap > 0.5 ? "Captain ×2" : one > 0.5 && !lead ? (five ? "A man" : "A woman") : null;
        return { x: w * (0.17 + five * 0.33), y: h * 0.3 - (lead ? cap * h * 0.05 : 0), s: s * (lead ? 1 + cap * 0.2 : 1 + (cap ? -0.05 * cap : 0)), z: lead ? 22 : 12, tag };
      }
      return { x: w * (five === 3 ? 0.335 : 0.665), y: h * mix(0.72, 0.79, sit), s: s * mix(1, 0.8, sit), dim: sit * 0.62, z: 8, tag: sit > 0.5 ? "Sits this week" : null };
    },
    over: "",
    moved() {},
  },
  { id: "all", name: "", line: "", set: 4, switches: [], at: (i, w, h) => ({ x: i % 2 ? w * 1.01 : -w * 0.01, y: h * (-0.3 + (i / 11) * 1.28), s: 0.54, r: i % 2 ? 7 : -7 }) },
];

/** When each switch turns on by itself, by how far into its game you are. */
const WHEN = { 2: [0.02, 0.2], 3: [-0.04, 0.11, 0.25], 0: [] };
/** Runs the switches of a deal (kit/deal.js): `set(t)` as you scroll, a tap over it till you've gone on. */
export function changing(el, table, many) {
  const names = PLAYS.slice(0, 5);
  el.innerHTML = names.map((g) => `<div><h2 class="cap">${g.name}</h2><p>${g.line}</p><span class="y-sw${g.switches.length > 2 ? " many" : ""}">${g.switches.map((s, k) => `<button type="button" data-k="${k}" aria-pressed="false"><i aria-hidden="true"></i>${s}</button>`).join("")}${g.says ? `<em>${g.says}</em>` : ""}</span></div>`).join("");
  const kinds = [...el.children];
  const buttons = kinds.map((k) => $$("button", k));
  const want = names.map((g) => g.switches.map(() => false));
  const is = names.map((g) => g.switches.map(() => 0));
  const said = names.map(() => ({}));
  let going = false;
  const step = () => {
    going = false;
    names.forEach((g, i) =>
      want[i].forEach((w, k) => {
        const d = Number(w) - is[i][k];
        if (!d) return;
        is[i][k] = reduce || Math.abs(d) < 0.02 ? Number(w) : is[i][k] + Math.sign(d) * Math.min(Math.abs(d), 0.045);
        going = true;
      })
    );
    if (!going) return;
    table()?.again();
    requestAnimationFrame(step);
  };
  const flip = (i, k, v) => {
    if (want[i][k] === v) return;
    want[i][k] = v;
    buttons[i][k].setAttribute("aria-pressed", String(v));
    count(i);
    if (!going) {
      going = true;
      requestAnimationFrame(step);
    }
  };
  buttons.forEach((l, i) => l.forEach((b, k) => b.addEventListener("click", () => ((said[i][k] = !want[i][k]), flip(i, k, said[i][k])))));
  const tally = many.querySelector("b");
  let shown = 0;
  /** How many there are with what's on: each switch on its own adds its own. */
  function count(i) {
    const [base, ...more] = COUNTS.steps[names[i].id];
    const n = base + more.slice(0, want[i].filter(Boolean).length).reduce((a, b) => a + b, 0);
    if (n === shown) return;
    shown = n;
    tally.textContent = n.toLocaleString("en-US");
    if (!reduce) tally.animate([{ transform: "scale(1.35)" }, { transform: "none" }], { duration: 340, easing: "cubic-bezier(.16,1,.3,1)" });
  }
  let last = -1;
  return {
    kinds,
    is,
    drop: (n) => buttons.forEach((l, i) => l.forEach((b, k) => (b.hidden = n(i, k)))),
    set(t) {
      const now = clamp(Math.round(t), 0, names.length - 1);
      names.forEach((g, i) => {
        // (Gone past, it's as it was when you left it; not come to yet, it's plain.)
        const d = t - i;
        const by = WHEN[g.switches.length];
        g.switches.forEach((_, k) => flip(i, k, said[i][k] !== undefined && Math.abs(d) < 0.8 ? said[i][k] : d > by[k]));
        if (Math.abs(d) >= 0.8) said[i] = {};
      });
      if (now !== last) {
        last = now;
        count(now);
      }
    },
  };
}
