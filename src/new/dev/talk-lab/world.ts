// The talk round's made-up couch (docs/design-round/talk/): people who don't exist, what they said, and the nights they said it on. What
// happened is Survivor 51's own Episodes 11 to 13 (the minutes are made up). Its pictures are the hub round's local ones
// (public/test-art, never committed). Local development only.

export type PersonId = string;
export type Person = { id: PersonId; name: string; face: string; colour: string };
/** Something that happened, and when we know it did. `short`: what a line says it's about ("the vote"). */
export type Moment = { id: string; at: number | null; name: string; what: string; short: string; photo?: string; pts?: string };
export type Line = {
  id: string;
  night: string;
  by: PersonId;
  /** The minute it was said at; none once the episode's over. */
  at?: number;
  text?: string;
  gif?: string;
  /** The line it answers. */
  answers?: string;
  /** The moment it was said on, where they chose one. */
  on?: string;
  emoji?: Record<string, PersonId[]>;
  /** A question's answers, and who's picked each. */
  picks?: { word: string; who: PersonId[] }[];
  /** Said between episodes, and when. */
  when?: string;
  /** On its way, or kept on the phone until there's a signal. */
  state?: "sending" | "kept";
  fresh?: boolean;
};
export type ShowKey = "survivor" | "traitors" | "challenge" | "belowdeck" | "patriots";
export type Night = {
  key: string;
  show: ShowKey;
  ep: number | null;
  title: string;
  /** "Wed Dec 9". */
  day: string;
  moments: Moment[];
  /** Who's seen it. */
  seen: PersonId[];
  minutes: number;
};

export const t = (s: string) => s.split(":").reduce((a, b) => a * 60 + Number(b), 0) * 1000;
export const clock = (ms: number) => {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h ? `${h}:${String(m).padStart(2, "0")}` : m}:${String(s % 60).padStart(2, "0")}`;
};

const ART = "/test-art/hub-r3";
export const SHOWS: Record<ShowKey, { name: string; full: string; poster: string; back: string; light: string; focus: string }> = {
  survivor: { name: "Survivor", full: "Survivor 51", poster: `${ART}/survivor-season.jpg`, back: `${ART}/survivor-back.jpg`, light: "#a8521a", focus: "50% 24%" },
  traitors: { name: "The Traitors", full: "The Traitors: New Blood", poster: `${ART}/traitors-season.jpg`, back: `${ART}/traitors-back.jpg`, light: "#7a1f1c", focus: "50% 30%" },
  challenge: { name: "The Challenge", full: "The Challenge 42", poster: `${ART}/challenge-season.jpg`, back: `${ART}/challenge-back.jpg`, light: "#35507c", focus: "50% 20%" },
  belowdeck: { name: "Below Deck", full: "Below Deck 13", poster: `${ART}/belowdeck-season.jpg`, back: `${ART}/belowdeck-back.jpg`, light: "#8a4a2c", focus: "60% 40%" },
  patriots: { name: "Patriots at Chiefs", full: "Patriots at Chiefs", poster: "", back: "", light: "#0a2a5e", focus: "" },
};
export const TEAMS = { away: { logo: `${ART}/logo-ne.png`, colour: "#0b2450" }, home: { logo: `${ART}/logo-kc.png`, colour: "#8e1220" } };

const P = (id: string, face: string, colour: string): Person => ({ id, name: id[0].toUpperCase() + id.slice(1), face, colour });
export const PEOPLE: Record<PersonId, Person> = Object.fromEntries(
  [
    P("alex", "fox", "#8db85e"),
    P("riley", "owl", "#5089c9"),
    P("casey", "panda", "#e86f9a"),
    P("jordan", "tiger", "#f2804b"),
    P("sam", "koala", "#a76bb0"),
    P("morgan", "penguin", "#cfc8bb"),
    P("quinn", "frog", "#5089c9"),
    P("nell", "rabbit", "#e86f9a"),
    P("theo", "bear", "#f2804b"),
    P("priya", "cat", "#a76bb0"),
    P("marcus", "lion", "#8db85e"),
    P("bartholomew", "whale", "#cfc8bb"),
  ].map((p) => [p.id, p])
);

const face = (n: string) => `/photos/s51/${n}.jpg`;
const G = (id: string) => `https://media.giphy.com/media/${id}/200w.gif`;

export const NIGHTS: Night[] = [
  {
    key: "s11",
    show: "survivor",
    ep: 11,
    title: "Episode 11",
    day: "Wed Dec 2",
    minutes: 90,
    seen: ["alex", "riley", "casey"],
    moments: [
      { id: "s11-imm", at: t("48:20"), name: "Sharonda", what: "Won Immunity and an advantage", short: "Immunity", photo: face("sharonda"), pts: "+3" },
      { id: "s11-back", at: t("1:02:10"), name: "Devin", what: "Sent back to camp before Tribal Council", short: "Devin going back to camp", photo: face("devin"), pts: "0" },
      { id: "s11-out", at: t("1:20:30"), name: "Cristian", what: "Voted out with an idol in his pocket", short: "the vote", photo: face("cristian"), pts: "−3" },
    ],
  },
  {
    key: "s12",
    show: "survivor",
    ep: 12,
    title: "Episode 12",
    day: "Wed Dec 9",
    minutes: 90,
    seen: ["alex", "riley"],
    moments: [
      { id: "s12-visit", at: t("8:10"), name: "The loved ones visit", what: "Everybody cried", short: "the visit", photo: face("eric") },
      { id: "s12-rew", at: t("24:30"), name: "Jelly", what: "Won the reward, chose Mike and Sharonda", short: "the reward", photo: face("jelly"), pts: "+2" },
      { id: "s12-imm", at: t("51:05"), name: "Mike", what: "Won Immunity", short: "Immunity", photo: face("mike"), pts: "+3" },
      { id: "s12-devin", at: t("1:14:20"), name: "Devin", what: "Said it to their faces at Tribal Council", short: "Tribal Council", photo: face("devin") },
      { id: "s12-out", at: t("1:21:40"), name: "Thien An", what: "Voted out, 4 to 2", short: "the vote", photo: face("thien_an"), pts: "−3" },
    ],
  },
  {
    key: "s13",
    show: "survivor",
    ep: 13,
    title: "Episode 13",
    day: "Wed Dec 16",
    minutes: 120,
    seen: ["alex", "riley", "casey", "jordan", "sam", "morgan", "quinn", "nell", "theo", "priya", "marcus", "bartholomew"],
    moments: [
      { id: "s13-imm", at: t("21:10"), name: "Sharonda", what: "Won Immunity", short: "Immunity", photo: face("sharonda"), pts: "+3" },
      { id: "s13-mike", at: t("40:15"), name: "Mike", what: "Voted out", short: "the vote", photo: face("mike"), pts: "−3" },
      { id: "s13-fimm", at: t("1:02:30"), name: "Eric", what: "Won the last Immunity", short: "the last Immunity", photo: face("eric"), pts: "+3" },
      { id: "s13-fire", at: t("1:20:05"), name: "Devin", what: "Beat Jelly at making fire, at the second try", short: "the fire", photo: face("devin"), pts: "+3" },
      { id: "s13-win", at: t("1:52:40"), name: "Sharonda", what: "Won Survivor 51", short: "the win", photo: face("sharonda"), pts: "+10" },
    ],
  },
  { key: "t12", show: "traitors", ep: 12, title: "Episode 12", day: "Nov 26", minutes: 60, seen: ["alex", "riley"], moments: [] },
  {
    key: "c3",
    show: "challenge",
    ep: 3,
    title: "Episode 3",
    day: "Last seen Sunday",
    minutes: 60,
    seen: ["alex", "casey"],
    moments: [
      { id: "c3-day", at: null, name: "The daily challenge", what: "Two teams shared it", short: "the daily" },
      { id: "c3-gul", at: null, name: "The Gulag", what: "Keanu beat Brad", short: "the Gulag" },
    ],
  },
  { key: "b4", show: "belowdeck", ep: 4, title: "Episode 4", day: "Mon", minutes: 45, seen: ["alex", "riley", "casey"], moments: [] },
  { key: "b5", show: "belowdeck", ep: 5, title: "Episode 5", day: "Mon", minutes: 45, seen: ["riley", "casey"], moments: [] },
  {
    key: "p15",
    show: "patriots",
    ep: null,
    title: "Patriots at Chiefs",
    day: "Sunday",
    minutes: 60,
    seen: ["alex", "riley"],
    moments: [
      { id: "p15-q1", at: t("0:01"), name: "First quarter", what: "", short: "the 1st quarter" },
      { id: "p15-q2", at: t("15:00"), name: "Second quarter", what: "", short: "the 2nd quarter" },
    ],
  },
];
/** A minute as you'd say it: the episode's clock, or a game's quarter and what's left in it. */
export const minuteOf = (n: Night, at: number) => (n.show === "patriots" ? `Q${Math.floor(at / 900_000) + 1} ${clock(900_000 - (at % 900_000))}` : clock(at));
/** The same in words, for where a number alone would read as the time of day: "12 minutes in". */
export const minutesIn = (n: Night, at: number) => {
  if (n.show === "patriots") return minuteOf(n, at);
  const m = Math.max(1, Math.round(at / 60_000));
  return m < 60 ? `${m} ${m === 1 ? "minute" : "minutes"} in` : `${Math.floor(m / 60)} hr ${m % 60} min in`;
};
export const night = (key: string) => NIGHTS.find((n) => n.key === key)!;

let k = 0;
const L = (on: string, by: PersonId, at: string | null, text: string, more: Partial<Line> = {}): Line => ({ id: `${on}-${++k}`, night: on, by, ...(at ? { at: t(at) } : {}), text, ...more });

/** The couch of three: Riley and Alex watched Wednesday, live. Casey's a day behind. */
const THREE: Line[] = [
  L("t12", "riley", "41:12", "I called this in week two and nobody listened", { emoji: { "👏": ["alex"] } }),
  L("t12", "alex", "41:40", "you called four different people in week two"),
  L("t12", "riley", null, "", { gif: G("7rj2ZgttvgomY") }),
  L("b4", "casey", null, "Somebody watch this boat show with me, I have nobody to yell at", { when: "Mon 9:14 PM" }),
  L("b5", "riley", "12:00", "I need a chart of who isn't speaking to who"),
  L("b5", "casey", "12:40", "give me ten minutes and a marker"),
  L("s11", "casey", "1:20:55", "he had it IN HIS POCKET", { id: "pocket", emoji: { "💀": ["riley", "alex"] } }),
  L("s11", "alex", "1:21:10", "I can't look"),
  L("s11", "riley", null, "Sharonda is going to win this whole thing"),
  L("s12", "riley", "8:41", "every year I say I won't cry at this one"),
  L("s12", "alex", "9:03", "are you crying"),
  L("s12", "riley", "9:12", "yes"),
  L("s12", "alex", "25:02", "how do you not pick Devin"),
  L("s12", "riley", "25:31", "she's going to pay for that"),
  L("s12", "riley", "51:22", "MIKE??"),
  L("s12", "riley", "1:14:48", "he's saying it right to her face", { id: "face", emoji: { "🔥": ["alex"] } }),
  L("s12", "alex", "1:15:06", "I would simply leave the island"),
  L("s12", "riley", "1:21:49", "no. no no no"),
  L("s12", "alex", "1:21:58", "I've had her on my team since September", { id: "september" }),
  L("s12", "riley", "1:22:31", "4 to 2? who was the other one", { id: "other" }),
  L("s12", "riley", null, "Best one since the merge", { emoji: { "👍": ["alex"] } }),
  L("s12", "alex", null, "", { gif: G("5VKbvrjxpVJCM") }),
];
/** What Casey said when they got there, on Thursday night. */
export const CAUGHT: Line[] = [
  L("s12", "casey", "1:21:59", "me too. we did this to ourselves", { id: "me-too", answers: "september" }),
  L("s12", "casey", "1:22:40", "Devin. watch his face when Jeff reads it", { id: "devin", answers: "other", emoji: { "😮": ["riley"] } }),
];
const SINCE: Line[] = [
  L("s12", "riley", null, "Still thinking about that speech", { id: "speech", when: "Thu 9:12 AM" }),
  L("s12", "alex", null, "Who wins this thing", { id: "poll", when: "Thu 12:40 PM", picks: [{ word: "Sharonda", who: ["riley"] }, { word: "Mike", who: [] }, { word: "Somebody else", who: ["alex"] }] }),
];
const SUNDAY: Line[] = [
  L("p15", "riley", "6:20", "they came to run the ball today"),
  L("p15", "alex", "7:05", "I have to leave at halftime so be good"),
  L("p15", "riley", "21:15", "that was a hold. that was a HOLD", { id: "hold" }),
  L("p15", "alex", "21:40", "I heard you from my house", { answers: "hold", emoji: { "😂": ["riley"] } }),
  L("p15", "riley", "29:10", "two minutes, somebody hold my hand"),
];

const W = "s13";
const FINALE: Line[] = [
  L(W, "jordan", "0:40", "Everybody here?"),
  L(W, "nell", "0:52", "here with snacks"),
  L(W, "bartholomew", "1:10", "Two minutes late, what did I miss"),
  L(W, "sam", "1:18", "Jeff walking"),
  L(W, "priya", "21:16", "SHE DID IT AGAIN"),
  L(W, "theo", "21:20", "that's it, it's over, send everyone home"),
  L(W, "alex", "21:33", "Mike looks like he knows"),
  L(W, "quinn", "21:50", "he knows"),
  L(W, "marcus", "40:20", "bye Mike"),
  L(W, "riley", "40:24", "I'm not ready"),
  L(W, "jordan", "40:31", "there goes my whole season", { id: "whole" }),
  L(W, "nell", "40:44", "sorry Jordan", { answers: "whole" }),
  L(W, "casey", "41:02", "we should do a moment of silence for Jordan", { emoji: { "😂": ["alex", "riley", "sam", "nell"] } }),
  L(W, "bartholomew", "41:30", "Respectfully I had him out in week four"),
  L(W, "sam", "1:02:41", "ERIC"),
  L(W, "morgan", "1:02:44", "Eric!!!"),
  L(W, "priya", "1:03:10", "so who does he send to fire"),
  L(W, "theo", "1:03:40", "please not Devin please not Devin"),
  L(W, "alex", "1:14:30", "my hands are sweating and I'm on a sofa"),
  L(W, "quinn", "1:17:05", "neither of them can do it"),
  L(W, "casey", "1:17:12", "THEY'RE STARTING AGAIN", { emoji: { "💀": ["alex", "sam", "theo"] } }),
  L(W, "nell", "1:17:30", "has that ever happened"),
  L(W, "marcus", "1:19:50", "come on come on"),
  // The minute itself: twelve people at once.
  L(W, "sam", "1:20:06", "DEVIN"),
  L(W, "riley", "1:20:07", "DEVIN!!!!"),
  L(W, "nell", "1:20:08", "omg"),
  L(W, "jordan", "1:20:10", "I'm shaking"),
  L(W, "theo", "1:20:11", "YES"),
  L(W, "priya", "1:20:13", "Jelly's face"),
  L(W, "quinn", "1:20:15", "I knew it I knew it"),
  L(W, "casey", "1:20:19", "He made up with her this morning and then burned her torch", { id: "torch", emoji: { "🔥": ["alex", "riley", "nell", "theo", "sam"], "💀": ["priya"] } }),
  L(W, "marcus", "1:20:22", "cold"),
  L(W, "morgan", "1:20:30", "who had this on their card"),
  L(W, "bartholomew", "1:20:41", "I did, and I'd like it noted", { id: "noted" }),
  L(W, "alex", "1:20:52", "noted", { answers: "noted" }),
  L(W, "marcus", "1:20:58", "that's the coldest thing anyone's said tonight", { answers: "torch" }),
  L(W, "sam", "1:52:41", "SHARONDA"),
  L(W, "riley", "1:52:42", "SHE WON"),
  L(W, "priya", "1:52:43", "crying"),
  L(W, "nell", "1:52:44", "screaming"),
  L(W, "theo", "1:52:46", "the RIGHT person won for once"),
  L(W, "jordan", "1:52:50", "okay who won the couch", { id: "couch" }),
  L(W, "quinn", "1:52:58", "not you", { answers: "couch" }),
  L(W, "casey", "1:53:04", "My neighbours just knocked on the wall", { emoji: { "😂": ["alex", "sam", "priya"] } }),
  L(W, "marcus", "1:53:20", "Best season in years and I'll fight about it"),
  L(W, "morgan", "1:53:31", "same time in February?", { id: "feb" }),
  L(W, "alex", "1:53:40", "same sofa", { answers: "feb" }),
  L(W, "riley", null, "", { gif: G("7rj2ZgttvgomY") }),
  L(W, "casey", null, "", { gif: G("26ufdipQqU2lhNA4g") }),
  L(W, "nell", null, "", { gif: G("6nWhy3ulBL7GSCvKw6") }),
  L(W, "theo", null, "Ten out of ten. No notes"),
  L(W, "jordan", null, "February 24. I'm booking the sofa now", { when: "Thu 8:30 AM" }),
];

/** three: Casey hasn't got there yet · caught: they have, and answered · behind: Casey's own phone · few: a night of four lines · plain: a
 *  night whose minutes nobody marked · empty: a show nobody's said a word about · twelve: the finale · sport: a game day */
export type Case = "three" | "caught" | "twelve" | "empty" | "sport" | "behind" | "plain" | "few";
/** Everything said, for each couch the round is judged on. */
export function linesFor(c: Case): Line[] {
  if (c === "twelve") return FINALE;
  if (c === "sport") return [...THREE, ...CAUGHT, ...SINCE, ...SUNDAY];
  if (c === "few") return THREE.filter((l) => l.night !== "s12" || l.id === "face" || l.id === "september" || l.text === "MIKE??" || (l.at == null && !!l.text));
  if (c === "caught") return [...THREE, ...CAUGHT, ...SINCE];
  return [...THREE, ...SINCE];
}
export const couchFor = (c: Case): PersonId[] => (c === "twelve" ? Object.keys(PEOPLE) : ["alex", "riley", "casey"]);

/** What strangers said, for the watch along: Reddit's rows, folded as built (made up). */
export const REDDIT: { from: number; n: number; body: string }[] = [
  { from: t("1:14:55"), n: 64, body: "Somebody needed to say it to her and he said it" },
  { from: t("1:18:00"), n: 38, body: "The music just changed, I don't like it" },
  { from: t("1:21:52"), n: 112, body: "She had no idea at all, that's brutal" },
  { from: t("1:22:45"), n: 71, body: "Jeff took his time with that last one" },
];
