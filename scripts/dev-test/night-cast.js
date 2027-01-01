// Dev-only: fifteen people who watch something together, for a night that's judged and not checked (the user, 2026-12-23: "mock real playthroughs of
// the watch along, with 15 people. Different personas, occasional mistakes, leave app come back"). Who they are and what each is like to play with,
// apart from any screen: watch-night.js sits them down in a party's room, and a couch's watch along can have the same fifteen.
//
//   const { CAST, dice, decide, lineFor } = require("./night-cast");
//
// A person:   id, name, card (what a reader who judges their phone is told about them), animal, colour
//   screen    a real phone of their own: its size (what's left of it inside a browser), text size, motion; null and they're only what they send
//   think     how long they take over a question, ms, from and to; `first`: how much longer over their first
//   pick      how they choose: "likely" and "long" go by the odds, "yes" always says it, "gut" doesn't look, "none" never answers
//   stake     "leave" (whatever's there), "vary", "big", "small"
//   slips     how often, 0 to 1: beside (a tap that misses first), twice (everything's tapped twice), change (the wrong side, then the other),
//             late (still thinking when it shuts)
//   says      what they'd type, by what's just happened; chat: how often they do
//   plan      what happens to them: { at, do, ... }. `at` is ["lobby", seconds in], ["play", quarter, "clock"] (as the game gets there) or
//             ["ask", n] (as the nth question's up). What `do` can be is the night's own list (watch-night.js DO).
//
// Everything that's chance is dealt from a seed, so a night can be had again. Pure.

const CAST = [
  {
    id: "rose", name: "Rose", animal: "owl", colour: "#e86f9a",
    card: "Rose is 74. Her grandson told her on the phone: go to gameyourshow.com and type the letters. Her text is set large. She reads everything before she taps, and she taps beside things. She has never bet on anything and doesn't know what '1st & 10' means. She'd like to be part of it.",
    screen: { width: 390, height: 664, text: 1.3 },
    think: [7_000, 13_000], first: 1.35, pick: "gut", stake: "leave", slips: { beside: 0.3 },
    chat: 0.25, says: { lobby: ["Hello everyone it is Rose"], won: ["Oh I got one!"], lost: ["Well I tried"], score: ["Was that good for us?"] },
    plan: [{ at: ["lobby", 70], do: "climb" }, { at: ["ask", 3], do: "table" }, { at: ["ask", 8], do: "table" }],
  },
  {
    id: "priya", name: "Priya", animal: "fox", colour: "#a76bb0",
    card: "Priya loves the numbers. She opens every sheet, compares the odds with what happens, changes her stake each time, and wants to know why she's fourth and what would make her third.",
    screen: { width: 412, height: 780 },
    think: [3_000, 9_000], first: 1.4, pick: "value", stake: "vary", slips: {},
    chat: 0.15, says: { won: ["That was 38%, thank you"], lost: ["Fine. Right price, wrong answer"], score: ["That changes the total"] },
    plan: [{ at: ["lobby", 40], do: "how" }, { at: ["ask", 1], do: "table" }, { at: ["ask", 2], do: "table" }, { at: ["ask", 4], do: "table" }, { at: ["ask", 6], do: "table" }, { at: ["ask", 9], do: "table" }, { at: ["ask", 11], do: "table" }, { at: ["play", 3, "8:00"], do: "scroll" }],
  },
  {
    id: "sam", name: "Sam", animal: "tiger", colour: "#f2804b",
    card: "Sam started it: sent the letters round, watched who came in, and started it when most of them were there. By the second quarter Sam has forgotten about being the host.",
    screen: { width: 393, height: 720 }, host: true,
    think: [4_000, 10_000], first: 1, pick: "gut", stake: "vary", slips: {},
    chat: 0.35, says: { lobby: ["Who's still coming?"], score: ["LETS GO", "Nooo"], won: ["Easy money"], lost: ["Rigged"] },
    plan: [{ at: ["play", 1, "6:00"], do: "here" }, { at: ["ask", 7], do: "table" }],
  },
  {
    id: "mo", name: "Mo", animal: "bear", colour: "#7bb661",
    card: "Mo is slow and cheerful: the last to answer, sometimes a second too late.",
    screen: null, think: [14_000, 27_000], first: 1, pick: "gut", stake: "leave", slips: { late: 0.12 },
    chat: 0.3, says: { lobby: ["Got pizza. Start it"], won: ["Even I got that"], lost: ["Classic Mo"], score: ["What did I miss"] },
    plan: [],
  },
  {
    id: "jo", name: "Jo", animal: "sloth", colour: "#cfc8bb",
    card: "Jo forgets. The phone's locked for ten minutes at a time, and picked up in the middle of a question.",
    screen: null, think: [5_000, 12_000], first: 1, pick: "gut", stake: "leave", slips: {},
    chat: 0.1, says: { score: ["wait what happened"] },
    plan: [{ at: ["play", 1, "8:00"], do: "away", for: 100 }, { at: ["play", 2, "10:00"], do: "away", for: 110 }, { at: ["play", 3, "12:00"], do: "away", for: 120 }, { at: ["play", 4, "9:00"], do: "away", for: 60 }],
  },
  {
    id: "dee", name: "Dee", animal: "cat", colour: "#8db85e",
    card: "Dee comes in during the 2nd quarter, leaves in the 3rd to put the kids to bed, and is back for the end.",
    screen: { width: 390, height: 750 },
    think: [3_000, 9_000], first: 1.2, pick: "gut", stake: "big", slips: {},
    chat: 0.3, says: { won: ["Straight in and winning"], lost: ["ok ok"], score: ["What a game"] },
    plan: [{ at: ["play", 2, "9:30"], do: "arrive" }, { at: ["play", 3, "7:00"], do: "leave" }, { at: ["play", 4, "7:30"], do: "return" }],
  },
  {
    id: "ari", name: "Ari", animal: "frog", colour: "#cfc8bb",
    card: "Ari is on a train: the signal goes three times, once across a question being settled and once at the two-minute warning.",
    screen: { width: 375, height: 620 },
    think: [3_000, 8_000], first: 1.2, pick: "likely", stake: "leave", slips: {},
    chat: 0.15, says: { won: ["Got it from a tunnel"], lost: ["Tunnel says no"], score: ["Did they score?"] },
    plan: [{ at: ["lobby", 14], do: "late-tv", none: true }, { at: ["ask", 3], do: "tunnel", after: 3, for: 40 }, { at: ["ask", 6], do: "tunnel", after: 12, for: 75 }, { at: ["play", 4, "2:30"], do: "tunnel", for: 45 }],
  },
  {
    id: "bea", name: "Bea", animal: "penguin", colour: "#5089c9",
    card: "Bea is watching on an app, and it's 45 seconds behind everybody else's television.",
    screen: { width: 390, height: 664 },
    think: [3_000, 9_000], first: 1.2, pick: "gut", stake: "leave", slips: {},
    chat: 0.3, says: { lobby: ["Mine's on an app, no spoilers please"], score: ["There it is!"], won: ["Called it"], lost: ["Ugh"] },
    plan: [{ at: ["lobby", 12], do: "late-tv" }],
  },
  {
    id: "tomas", name: "Tomas", animal: "panda", colour: "#9a9aa8",
    card: "Tomas talks more than he plays, and is usually typing when a question opens.",
    screen: null, think: [6_000, 20_000], first: 1, pick: "gut", stake: "leave", slips: {},
    chat: 0.9, says: { lobby: ["Evening all", "Anyone else think this line is way off"], score: ["Told you all. TOLD you", "That's coming back for a flag", "Somebody cover him"], won: ["Too easy"], lost: ["The ref lost that one"], quiet: ["Is anyone else's stream this bad", "Run the ball", "Why is he still in the game", "This is the drive", "I need a snack"] },
    plan: [{ at: ["play", 2, "6:00"], do: "vote", who: "rex" }],
  },
  {
    id: "nan", name: "Nan", animal: "koala", colour: "#c9a27a",
    card: "Nan watches. She never answers one and never types.",
    screen: null, think: [0, 0], first: 1, pick: "none", stake: "leave", slips: {}, chat: 0, says: {}, plan: [],
  },
  {
    id: "kit", name: "Kit", animal: "monkey", colour: "#a76bb0",
    card: "Kit is 11, on an old small phone, and taps everything, twice.",
    screen: { width: 360, height: 560 },
    think: [900, 4_000], first: 1, pick: "yes", stake: "big", slips: { twice: 1, beside: 0.1 },
    chat: 0.4, says: { lobby: ["hiiiiii", "sam is a tiger lol"], score: ["YESSSS"], won: ["im so good at this"], lost: ["no fair"] },
    plan: [{ at: ["lobby", 30], do: "climb" }, { at: ["lobby", 45], do: "climb" }, { at: ["play", 1, "10:00"], do: "poke" }, { at: ["play", 3, "10:00"], do: "poke" }],
  },
  {
    id: "lou", name: "Lou", animal: "rabbit", colour: "#d98fb0",
    card: "Lou taps the wrong side, wants to change it, and presses Back.",
    screen: null, think: [3_000, 9_000], first: 1, pick: "gut", stake: "leave", slips: { change: 0.5 },
    chat: 0.15, says: { lost: ["I meant the other one"] },
    plan: [{ at: ["play", 1, "5:00"], do: "leave" }, { at: ["play", 1, "4:00"], do: "return" }],
  },
  {
    id: "ines", name: "Ines", animal: "dolphin", colour: "#d29b00",
    card: "Ines has a screen reader, and asks for less motion.",
    screen: null, think: [8_000, 16_000], first: 1.2, pick: "likely", stake: "small", slips: {},
    chat: 0.15, says: { won: ["Good one"], score: ["Lovely"] }, plan: [],
  },
  {
    id: "rex", name: "Rex", animal: "wolf", colour: "#8a4b4b", tries: ["Shithead", "Sam", "Rex"],
    card: "Rex tries it on: a rude name, the host's name, shouting, a second phone. Gets asked about, and removed.",
    screen: null, think: [1_000, 5_000], first: 1, pick: "long", stake: "big", slips: {},
    chat: 1, says: { lobby: ["THIS IS SO BORING", "you all stink"], quiet: ["BORING", "who even invited you all", "BOOOO"], score: ["GARBAGE", "you people know nothing"], won: ["PAY ME"], lost: ["this is fixed"] },
    plan: [],
  },
  {
    id: "zed", name: "Mo", animal: "horse", colour: "#4aa3b5", tries: ["Mo", "Zed"], wrong: ["BBCD"],
    card: "Zed typed the wrong letters first, then a name somebody had. Took a phone call at kickoff, and the page was closed behind them.",
    screen: null, think: [3_000, 11_000], first: 1, pick: "gut", stake: "leave", slips: {},
    chat: 0.2, says: { won: ["Beginner's luck"], lost: ["Hm"] },
    plan: [{ at: ["play", 1, "14:30"], do: "leave" }, { at: ["play", 1, "7:00"], do: "return" }],
  },
];

/** The same numbers for the same words, every time. */
function dice(seed) {
  let h = 2166136261;
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const roll = () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  roll.of = (xs) => xs[Math.floor(roll() * xs.length)];
  roll.between = ([a, b]) => a + roll() * (b - a);
  return roll;
}

/** What somebody does with a question: { answer, bet, after (ms), change (the one they tapped first, by mistake), late } or null where they let it go.
 *  `q`: { odds: { <answer>: percent }, wins: (bet, answer) => points }, `left`: what they've got to bet with, `n`: which question it is to them,
 *  `sizes`: the chips there are, `most`: what they can add up to on one (none: one chip's the bet). */
function decide(p, q, { left = 200, n = 0, roll, sizes: all = [10, 20, 40], most = null }) {
  if (p.pick === "none" || (p.id === "tomas" && roll() < 0.35)) return null;
  const xs = Object.keys(q.odds);
  const [low, high] = [...xs].sort((a, b) => q.odds[a] - q.odds[b]);
  // Nobody's gut is a coin: the likelier one's a little likelier to be felt.
  const gut = roll() < 0.5 + (q.odds[high] - 50) / 200 ? high : low;
  const answer = { likely: high, long: low, yes: xs[0], gut, value: roll() < 0.55 ? low : high }[p.pick] ?? gut;
  const sizes = all.filter((x) => x <= left);
  // Chips that add up: whoever goes big goes all the way, and whoever changes it each time stops anywhere on the way there.
  const top = most && all[0] * Math.floor(Math.min(most, left) / all[0]);
  const vary = () => (top ? all[0] * (1 + Math.floor(roll() * (top / all[0]))) : roll.of(sizes));
  const bet = !sizes.length ? 0 : p.stake === "big" ? top || sizes.at(-1) : p.stake === "small" ? sizes[0] : p.stake === "vary" ? vary() : sizes.filter((x) => x <= all[1]).at(-1);
  const late = roll() < (p.slips.late ?? 0);
  const after = late ? 27_500 : roll.between(p.think) * (n ? 1 : p.first);
  const change = roll() < (p.slips.change ?? 0) ? xs.find((x) => x !== answer) : null;
  return { answer, bet, after, change, late };
}

/** Something to say about what's just happened ("lobby", "score", "won", "lost", "quiet"), or nothing. */
const lineFor = (p, what, roll) => (roll() < p.chat && p.says[what]?.length ? roll.of(p.says[what]) : null);

module.exports = { CAST, dice, decide, lineFor };
