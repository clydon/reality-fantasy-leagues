// The watch along's drawing, its evening (docs/design-round/watch-along-one-spec.md): a made-up night of Survivor 51's Episode 9, with the real cast and the season's real numbers for a moment.
// Nothing that happens in it happened. What the page says about a game is worked out here from what's been called so far, so every total is the sum of its lines; nothing else is known.

export interface Cast { id: string; name: string; full: string; photo: string }
const c = (id: string, full: string, name = full.split(" ")[0]): Cast => ({ id, name, full, photo: `/landing/survivor-51/${id}.jpg` });
export const CAST: Cast[] = [
  c("jelly-loblack", "Jelly Loblack"),
  c("sharonda-cox", "Sharonda Cox"),
  c("mike-pinsky", "Mike Pinsky"),
  c("maggie-nestor", "Maggie Nestor"),
  c("devin-way", "Devin Way"),
  c("thien-an-nguyen", "Thien An Nguyen", "Thien An"),
  c("carter-krull", "Carter Krull"),
  c("eric-macksoud", "Eric Macksoud"),
  c("cristian-chavez", "Cristian Chavez"),
  c("lewis-kelly", "Lewis Kelly"),
];
export const castOf = (id: string) => CAST.find((x) => x.id === id)!;

/** What somebody can have done. `points`: what it's worth; `at`: where in an episode it usually is, 0 to 1; `once`: it happens once a night, so once it's been called it's not likely again. */
export interface Moment { id: string; card: string; said: string; points: number; at: [number, number]; once?: true }
export const MOMENTS: Moment[] = [
  { id: "idol", card: "Found an idol", said: "found an idol", points: 6, at: [0.05, 0.75] },
  { id: "reward", card: "Won the reward", said: "won the reward", points: 2, at: [0.2, 0.5], once: true },
  { id: "journey", card: "Went on a journey", said: "went on a journey", points: 1, at: [0.15, 0.5] },
  { id: "immunity", card: "Won immunity", said: "won immunity", points: 6, at: [0.45, 0.75], once: true },
  { id: "second", card: "2nd in immunity", said: "came 2nd in immunity", points: 2, at: [0.45, 0.75], once: true },
  { id: "satout", card: "Sat out", said: "sat out", points: -1, at: [0.4, 0.52] },
  { id: "votes", card: "Got votes, stayed", said: "got votes and stayed", points: 2, at: [0.85, 1] },
  { id: "saved", card: "Played an idol", said: "played an idol that saved somebody", points: 10, at: [0.85, 1] },
  { id: "lostvote", card: "Lost their vote", said: "lost their vote", points: -1, at: [0.3, 1] },
  { id: "out", card: "Voted out", said: "was voted out", points: -4, at: [0.9, 1], once: true },
];
export const momentOf = (id: string) => MOMENTS.find((m) => m.id === id)!;
/** The likeliest first: how near where you are is to where it usually is, and what's been called already not again. */
export function likely(t: number, calls: Call[], who: string | null): Moment[] {
  const at = t / LENGTH;
  const far = (m: Moment) => (at < m.at[0] ? m.at[0] - at : at > m.at[1] ? (at - m.at[1]) * 1.4 : Math.abs(at - (m.at[0] + m.at[1]) / 2) * 0.1);
  const gone = (m: Moment) => (m.once && calls.some((x) => x.moment === m.id) ? 1 : 0) + (calls.some((x) => x.moment === m.id && x.who === who) ? 1 : 0);
  return [...MOMENTS].sort((a, b) => gone(a) + far(a) - (gone(b) + far(b)) || b.points - a.points);
}
/** Yours: what you've called, at the time it was. `on`: it put a clock that had fallen behind right, by this many seconds. */
export interface Call { id: number; who: string; moment: string; t: number; on?: number }

/** An hour and six minutes with no adverts, and how long it was on television with them. */
export const LENGTH = 66 * 60;
export const AIRED = 90 * 60;
/** "Any ads in it?", which is all that has to be known: what the number on their television counts, and whether anything stops it. `stream`: none in it, or none they see. */
export type Copy = "live" | "stream" | "ads" | "rec";
/** `secs`: how long we'd guess theirs says it is. */
export const COPIES: Record<Copy, { name: string; secs: number | null }> = { live: { name: "I’m watching live", secs: null }, stream: { name: "None", secs: LENGTH }, ads: { name: "I have to watch them", secs: LENGTH }, rec: { name: "I can skip them", secs: AIRED } };
/** Chosen for somebody who's never said: wrong this way is only ever late. */
export const UNSAID: Copy = "ads";
/** Where the commercials fell in the episode, and how long each was: learned from the same moment scored on a copy with them and on one without, and from where people said they'd skipped. */
export const BREAKS: [from: number, secs: number][] = [[570, 200], [1060, 205], [1450, 210], [1880, 205], [2360, 200], [2830, 210], [3360, 210]];
/** Of an hour on television, the ads: 17 minutes, almost without change, in 582 episodes (how long each was on for, against how long it runs without them). So a night's total is known from its length, and only each break's isn't. */
export const ADS_OF = 17 / 60;
/** What a break nobody's shown us is taken for: a sixth less than that channel's usual one, or two minutes where we don't know it. Three minutes, for this one. */
export const breakOf = (usual: number | null) => (usual ? Math.round(usual / 12) * 10 : 120);
export const USUAL = 218;
/** A second of ours, where the ads can't be skipped and the number stops for them: a little less than one, so they're spread through the evening and nobody's asked for any. Eleven minutes of them an hour, more than any service
 *  was measured at. */
const SLOW = 60 / 71;

/* ---- How long theirs says it is ---- */
/** How their television's number runs, from what they answered and how long they say it is. */
export interface Reading {
  copy: Copy;
  /** Of the ads it was on with, the share their number counts: 1, all of them; 0, none. */
  ads: number;
  /** A second of ours. */
  pace: number;
  /** Skipped ads is there for them. */
  skips: boolean;
  /** How much later than usual the talk comes, in seconds: what their length leaves unsure. */
  hold: number;
  /** The number on their television when it's over. */
  end: number;
  /** What they've typed doesn't go with what they answered: there are ads in that long, or there are none. */
  odd: "ads" | "none" | null;
}
/** A length this far from what we'd expect is somebody's rounding, or a minute of something at the end. */
const ABOUT = 180;
/** A slip: under six tenths of how long it was on television, or three times it. */
export const slip = (secs: number): "short" | "long" | null => (secs < AIRED * 0.6 ? "short" : secs > AIRED * 3 ? "long" : null);
/** `typed`: how long they say it is; null, our guess. Late is safe and early is a spoiler, so what doesn't fit takes the later of what it could be. */
export function reading(copy: Copy, typed: number | null = null): Reading {
  if (copy === "live") return { copy, ads: 1, pace: 1, skips: false, hold: 0, end: AIRED, odd: null };
  const long = typed ?? COPIES[copy].secs!, over = long - LENGTH;
  // Longer than the episode, so its number has ads in it.
  if (over <= ABOUT) return { copy, ads: 0, pace: copy === "stream" ? 1 : SLOW, skips: false, hold: 0, end: long, odd: copy === "rec" ? "none" : null };
  // Over what it was on for: a recording's spare minutes, which could all be at the front. Under it: fewer ads than it was on with, and nobody's shown us which.
  // And with no way past them, it could still be one that stops for them, with a break before any of the airing's: a minute and a half.
  const hold = Math.max(copy === "rec" ? 0 : 90, long > AIRED ? Math.min(300, long - AIRED) : Math.min(ABOUT, AIRED - long));
  return { copy, ads: Math.min(1, over / (AIRED - LENGTH)), pace: 1, skips: copy === "rec", hold, end: long, odd: copy === "stream" ? "ads" : null };
}
type How = Copy | Reading;
const as = (how: How): Reading => (typeof how === "string" ? reading(how) : how);
const before = (t: number) => BREAKS.reduce((n, [from, secs]) => n + (from < t ? secs : 0), 0);
const allOf = (r: Reading) => Math.round(r.ads * before(Infinity));
/** The number on their television: it's been through the commercials it counts. Fewer than it was on with, and they're taken to be the first ones, whole: the latest they could be. */
export const onTv = (t: number, how: How) => t + Math.min(before(t), allOf(as(how)));
/** And back: where in the episode that is (in the middle of a break, its start). */
export const fromTv = (n: number, how: How) => {
  let t = n, left = allOf(as(how));
  for (const [from, all] of BREAKS) {
    const secs = Math.min(all, left);
    if (t <= from || !secs) return t;
    if (t - from < secs) return from;
    t -= secs;
    left -= secs;
  }
  return t;
};
/** They've said something else about it, or typed another length: what their number is then. Never further on. One that counts ads is what it is, and so is one we'd thought didn't; one that doesn't is where they were in the episode. */
export const carry = (n: number, from: How, to: How) => Math.min(as(to).end, as(to).ads || !as(from).ads ? n : Math.floor(fromTv(n, from)));
/** "1 hr 6 min". */
export const long = (secs: number) => ((h, m) => [h && `${h} hr`, (m || !h) && `${m} min`].filter(Boolean).join(" "))(Math.floor(Math.round(secs / 60) / 60), Math.round(secs / 60) % 60);
/** What's in the two boxes, hours and minutes, after one of them's been typed in, and which is typed in next. Nobody has to know which way their player says it: an hour is never four, so 66 or 130 typed under hours goes over
 *  to the minutes by itself (`over`), and three digits that did are 1:30 or 130 min, whichever this episode could be (`likelier`). Typed in the minutes' own box they're minutes. One that's all there at once ("1:06:12",
 *  "1h 6m", "66 min") goes where it belongs; seconds are left out. */
export interface Boxes { h: string; m: string; over?: boolean }
export function typedIn(was: Boxes, box: "h" | "m", typed: string): Boxes & { next: "h" | "m" } {
  const parts = typed.match(/\d+/g) ?? [], one = (parts[0] ?? "").slice(0, 5), mins = /^\D*\d+\s*m/i.test(typed);
  if (parts.length > 1 && !mins && (box === "h" || Number(one) < 4)) return { h: String(Number(one)), m: parts[1].slice(0, 2), next: "m" };
  // (A clock's digits with nothing between them: 10612, or 0106.)
  if (one.length > 4) return { h: one.slice(0, -4), m: one.slice(-4, -2), next: "m" };
  if (one.length > 2 && one[0] === "0" && box === "m") return { h: was.h, m: one.slice(0, 2), next: "m" };
  if (one.length > 2 && one[0] === "0") return { h: String(Number(one.slice(0, 2))), m: one.slice(2, 4), next: "m" };
  // (Read as a clock's already, and still typing: its seconds.)
  if (box === "m" && was.over && was.h) return { ...was, m: one.slice(0, 2), next: "m" };
  if (one.length === 3 && !mins && (box === "h" || was.over) && likelier(one)) return { h: one[0], m: one.slice(1), over: true, next: "m" };
  if (box === "m") return { h: was.h, m: one, over: was.over, next: "m" };
  if (mins || Number(one) > 3) return { h: "", m: one, over: !mins, next: "m" };
  return { h: one, m: was.m, next: one && /\D\s*$/.test(typed) ? "m" : "h" };
}
/** 130: an hour and a half, or 130 minutes? The one nearer to how long this episode is or to how long it was on for. Nothing's shorter than the episode itself, give or take its credits. */
function likelier(three: string): boolean {
  const hour = Number(three[0]) * 3600 + Number(three.slice(1)) * 60, flat = Number(three) * 60;
  const near = (secs: number) => (secs < LENGTH - 180 ? Infinity : Math.min(Math.abs(secs - LENGTH), Math.abs(secs - AIRED)));
  return Number(three.slice(1)) < 60 && near(hour) <= near(flat) && near(hour) < Infinity;
}
/** The two boxes, in seconds; null with nothing in them. */
export const boxed = ({ h, m }: { h: string; m: string }) => (h || m ? Number(h) * 3600 + Number(m) * 60 : null);

/** Where a clock is, and which breaks it knows they're past; where nobody's shown us the breaks, where it was after each tap. */
export interface Spot { n: number; told: number[]; taps?: number[] }
/** Skipped ads, tapped on a recording: the last break behind them that they haven't told us of (or one just ahead, our clock being slow), and on by its length. Never further than where that break's known to end or, if that's
 *  gone by, its length less the half minute it takes to skip one: what's left over is late. Nothing it could have been (tapped again, for the one just told): where it is already. */
export function skipAds({ n, told }: Spot): Spot {
  const all = BREAKS.map(([from, secs], i) => ({ i, secs, from: onTv(from, "rec") }));
  const open = all.filter((x) => !told.includes(x.i));
  const one = open.filter((x) => x.from <= n).at(-1) ?? open.find((x) => x.from - n < 90);
  if (!one) return { n, told };
  const end = one.from + one.secs + 1, by = n + one.secs - 30;
  // At the very break we thought: the clock was right, so whatever came before it has been sat through or told.
  return end >= by ? { n: end, told: all.filter((x) => x.i <= one.i).map((x) => x.i) } : { n: by, told: [...told, one.i] };
}
/** Skipped ads, where nobody's shown us this episode's breaks. That long from where the break began, so on by half a minute less: our clock ran while they skipped it. Not past the night's whole total; and again within four
 *  minutes only if that many ads could have gone by, since somebody who isn't sure the first one took taps twice. `length`, and the `share` of it that's ads. */
export function skipBlind({ n, told, taps = [] }: Spot, worth = breakOf(USUAL), length = AIRED, share = ADS_OF): Spot {
  const ads = (taps.length + 1) * worth, again = taps.length > 0 && n - taps.at(-1)! < 240;
  if (ads > length * share + 60 || (again && ads > n * share + 60)) return { n, told, taps };
  const to = n + Math.max(10, worth - 30);
  return { n: to, told, taps: [...taps, to] };
}
/** Theirs has fewer ads than it was on with: nobody's shown us which, and each break's worth that much less. */
export const worthOf = (r: Reading) => Math.round((breakOf(USUAL) * r.ads) / 10) * 10;
export const skipFewer = (x: Spot, r: Reading) => skipBlind(x, worthOf(r), r.end, (r.end - LENGTH) / r.end);
/** Who's been timed doing what, by somebody whose clock counts nothing but the episode. */
export const TIMED: Record<string, number> = { "maggie-nestor:idol": 14 * 60 + 5, "mike-pinsky:reward": 24 * 60 + 10, "jelly-loblack:immunity": 38 * 60 + 12 };
/** They've just scored something somebody else has timed, so their television's there: on to it. Only ever on, and never further than the breaks that could have gone by. */
export function rightBy(what: string, { n, told }: Spot, how: How): (Spot & { on: number }) | null {
  const at = TIMED[what], r = as(how);
  if (at === undefined || (!r.skips && r.pace === 1)) return null;
  const to = at + Math.round(r.ads * before(at)) + 2, on = to - n;
  const owed = r.skips ? BREAKS.reduce((x, [from, secs], i) => x + (from < at && !told.includes(i) ? secs * r.ads : 0), 60) : 240;
  return on < 30 || on > owed ? null : { n: to, told: BREAKS.flatMap(([from], i) => (from < at ? [i] : [])), on };
}
/** Where their television could have got to by now, if every break we haven't heard of was skipped: what they say or score is kept here for friends, and the card's likeliest looks as far. They never see it. */
export const couldBe = ({ n, told, taps = [] }: Spot, how: How) => ((r) => (r.skips ? Math.min(LENGTH, n - (taps.length ? taps.length * breakOf(USUAL) : told.reduce((x, i) => x + BREAKS[i][1], 0)) * r.ads) : fromTv(n, r)))(as(how));
/** How far a clock was moved, either way, said: to the nearest half minute, "30 sec", "3 min", "2½ min". */
export const span = (secs: number) => {
  const half = Math.max(1, Math.round(secs / 30));
  return half === 1 ? "30 sec" : `${Math.floor(half / 2)}${half % 2 ? "½" : ""} min`;
};
/** The same, for how far past the mark a thumb is: "40 sec", "20 min", "1 hr 5 min". */
export const far = (secs: number) => (secs < 60 ? `${Math.round(secs)} sec` : long(secs));
export const at = (m: number, s = 0) => m * 60 + s;
export const clock = (t: number) => {
  const [h, m, s] = [Math.floor(t / 3600), Math.floor((t % 3600) / 60), Math.floor(t % 60)];
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
};

/* ---- Your ten games ---- */
const sum = (calls: Call[], who: string) => calls.filter((x) => x.who === who).reduce((n, x) => n + momentOf(x.moment).points, 0);
const team = (calls: Call[], who: string[]) => who.reduce((n, x) => n + sum(calls, x), 0);
const place = (mine: number, others: number[]) => 1 + others.filter((x) => x > mine).length;
export const th = (n: number) => `${n}${["th", "st", "nd", "rd"][n] ?? "th"}`;
export const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");

export interface GameRow {
  id: string;
  name: string;
  /** Your place, or null where a game has none. */
  place: number | null;
  /** Who it turns on. */
  faces: string[];
  /** Ahead or behind, and of whom. */
  gap?: string;
  /** What you need, or where it stands, in words. */
  need: string;
  /** Tonight's, where the game has points for what somebody does. */
  tonight: number | null;
  /** Head to head's own row. */
  versus?: { who: string; you: number; them: number };
  /** Nothing in it can move tonight. */
  quiet?: boolean;
}
const MINE = { fantasy: ["jelly-loblack", "maggie-nestor", "devin-way"], h2h: ["jelly-loblack", "maggie-nestor", "thien-an-nguyen"], few: ["jelly-loblack", "sharonda-cox", "mike-pinsky"] };
export const GUESS = { home: "carter-krull", immunity: "devin-way" };

/** Everybody else in a game, and what they'd scored before tonight. `friends`: with Rose and Dev in them; alone, computers. */
export const rivals = (friends: boolean) => (friends ? ["rose", "dev"] : ["bot-max", "bot-ida"]);
export function gamesOf(calls: Call[], friends: boolean): GameRow[] {
  const [first, second] = rivals(friends);
  const fantasy = team(calls, MINE.fantasy);
  const us = team(calls, MINE.h2h), them = team(calls, ["mike-pinsky", "eric-macksoud", "devin-way"]);
  const few = team(calls, MINE.few);
  const won = calls.find((x) => x.moment === "immunity");
  const gap = (mine: number, others: [string, number][]) => {
    const [who, top] = [...others].sort((a, z) => z[1] - a[1])[0], n = mine - top;
    return n > 0 ? `${n} ahead of ${nameOf(who)}` : n < 0 ? `${-n} behind ${nameOf(who)}` : `Level with ${nameOf(who)}`;
  };
  const league: [string, number][] = [[first, 89 + team(calls, ["mike-pinsky", "eric-macksoud", "sharonda-cox"])], [second, 86 + team(calls, ["sharonda-cox", "carter-krull", "mike-pinsky"])], ["bot-gus", 80], ["bot-lou", 71], ["bot-ivy", 66]];
  const small: [string, number][] = [[second, 64], [first, 58], ["bot-gus", 52], ["bot-lou", 40]];
  const at = (mine: number, others: [string, number][]) => place(mine, others.map((x) => x[1]));
  const line = (who: string[]) => who.map((w) => `${castOf(w).name} ${signed(sum(calls, w))}`).join(" · ");
  const rows: GameRow[] = [
    { id: "fantasy", name: "Fantasy league", place: at(84 + fantasy, league), gap: gap(84 + fantasy, league), faces: MINE.fantasy, need: line(MINE.fantasy), tonight: fantasy },
    { id: "h2h", name: "Head to head", place: null, faces: [], need: "", tonight: null, versus: { who: first, you: us, them } },
    { id: "survival", name: "Survival pool", place: null, faces: ["sharonda-cox"], need: "Sharonda has to stay", tonight: null },
    { id: "home", name: "Who’s going home", place: 3, gap: "2 right so far", faces: [GUESS.home], need: "You guessed Carter", tonight: null },
    { id: "bank", name: "Betting pool", place: 1, gap: "640 left", faces: [GUESS.home], need: "100 on Carter to go", tonight: null },
    { id: "outlast", name: "Outlast", place: 2, faces: MINE.few, need: "All 3 of yours still in", tonight: null },
    { id: "few", name: "Pick a few", place: at(61 + few, small), gap: gap(61 + few, small), faces: MINE.few, need: line(MINE.few), tonight: few },
    { id: "three", name: "Three guesses", place: 4, faces: won ? [GUESS.home] : [GUESS.home, GUESS.immunity], need: won ? (won.who === GUESS.immunity ? "Right on immunity, Carter to go" : "Wrong on immunity, Carter to go") : "You guessed Devin for immunity", tonight: null },
    { id: "bingo", name: "Bingo", place: 1, faces: [], need: "1 square from a line: somebody cries", tonight: null },
    { id: "season", name: "Season guesses", place: 2, faces: [], need: "Nothing tonight", tonight: null, quiet: true },
  ];
  return rows;
}
/** How many you're in front in. */
export const firsts = (rows: GameRow[]) => rows.filter((r) => r.place === 1 || (r.versus && r.versus.you > r.versus.them)).length;
/** What somebody helps you in, the game it would end for you first. Somebody who can't go home tonight is done with in those that only need them to stay. */
const HELPS: Record<string, string[]> = { "jelly-loblack": ["fantasy", "h2h", "few", "outlast", "three"], "sharonda-cox": ["survival", "few", "outlast"], "mike-pinsky": ["few", "outlast"], "maggie-nestor": ["fantasy", "h2h"], "devin-way": ["fantasy"], "thien-an-nguyen": ["h2h"] };
const STAYS = new Set(["survival", "outlast", "three"]);
export function rootFor(calls: Call[]): { who: string; games: number } | null {
  const safe = calls.find((x) => x.moment === "immunity")?.who, gone = calls.find((x) => x.moment === "out")?.who;
  const all = Object.entries(HELPS).filter(([who]) => who !== gone).map(([who, g]) => ({ who, games: who === safe ? g.filter((x) => !STAYS.has(x) && x !== "few").length : g.length }));
  return all.sort((a, b) => b.games - a.games)[0] ?? null;
}
/** What a moment did, a game at a time. */
export const didTo = (x: Call, friends: boolean): { game: string; points: number }[] => {
  const p = momentOf(x.moment).points;
  void friends;
  return (["fantasy", "h2h", "few"] as const).filter((g) => MINE[g].includes(x.who)).map((g) => ({ game: { fantasy: "Fantasy league", h2h: "Head to head", few: "Pick a few" }[g], points: p }));
};

/* ---- What's said ---- */
export type Said =
  | { id: string; t: number; kind: "friend"; who: string; text: string; behind?: string }
  | { id: string; t: number; kind: "reddit"; text: string; up: number; faces?: string[]; best?: true; /** Only with everything on, or folded. */ more?: true }
  | { id: string; t: number; kind: "theirs"; who: string; cast: string; moment: string };
const r = (m: number, s: number, up: number, text: string, more: { faces?: string[]; best?: true } = {}): Said => ({ id: `r${m}-${s}`, t: at(m, s), kind: "reddit", text, up, ...more });
const f = (m: number, s: number, who: string, text: string, behind?: string): Said => ({ id: `f${m}-${s}`, t: at(m, s), kind: "friend", who, text, ...(behind && { behind }) });
const REDDIT: Said[] = [
  r(-9, 0, 64, "Is it eight yet"),
  r(-7, 10, 230, "Nine of them left after tonight. I’m not ready", { best: true }),
  r(-6, 0, 31, "Made the good popcorn"),
  r(-4, 20, 118, "My whole house has to be quiet for an hour now", { best: true }),
  r(-2, 30, 52, "Dog’s fed, phone’s charged"),
  r(-1, 10, 97, "Here we go here we go"),
  r(0, 20, 41, "Everybody ready? I have snacks"),
  r(0, 48, 212, "That opening shot of the beach, wow", { best: true }),
  r(1, 30, 18, "Rain again. Those poor people"),
  r(2, 40, 77, "I could not sleep on bamboo for one night"),
  r(4, 10, 130, "Camp is so quiet this morning. Too quiet", { best: true }),
  r(6, 30, 25, "Is that the same pot from week one?"),
  r(9, 5, 64, "Everybody’s counting votes already"),
  r(12, 20, 90, "She’s walking off by herself. Here we go", { best: true }),
  r(14, 20, 388, "IN THE TREE. It was in the tree the whole time", { best: true }),
  r(14, 50, 45, "Put it in your sock. Everybody puts it in their sock"),
  r(16, 10, 171, "Please don’t tell anybody", { best: true }),
  r(17, 40, 33, "My mother just yelled at the television"),
  r(20, 15, 58, "I’d last four minutes before I told somebody"),
  r(22, 30, 26, "Reward time. I hope it’s food"),
  r(24, 30, 240, "The way he looked at that sandwich", { best: true }),
  r(26, 10, 39, "Now I want a sandwich"),
  r(28, 45, 84, "They’re all sitting a little too close to the fire"),
  r(31, 20, 51, "Oh it’s the balance beam one. I love this one"),
  r(33, 30, 19, "Anybody else standing on one leg right now"),
  r(35, 5, 147, "Nobody has moved in three minutes. This is great", { best: true }),
  r(36, 30, 44, "My legs hurt watching this"),
  r(37, 50, 96, "TWO LEFT"),
  r(38, 25, 402, "Did not even wobble. Not once", { best: true }),
  r(38, 50, 120, "So that’s the plan gone, then"),
  r(39, 30, 61, "The walk back to camp is going to be awkward"),
  r(40, 20, 215, "Every single person just changed their vote", { best: true }),
  r(40, 55, 34, "I need a second to work out who’s safe"),
  r(41, 10, 52, "Somebody is lying and I can’t tell who"),
  r(46, 0, 88, "They’re whispering with the whole camp right there"),
  r(51, 30, 64, "Torches. Here we go"),
  r(54, 20, 137, "Nobody’s looking at anybody", { best: true }),
  r(58, 10, 42, "That was a very long pause"),
  r(61, 30, 301, "My heart is going so fast", { best: true }),
  r(63, 40, 73, "Read them slower, why don’t you"),
  r(65, 20, 256, "What a night. Same time next week", { best: true }),
];
/** The rest of them: there with friends talking, folded, and with everything turned on. */
const MORE: Said[] = ([
  [38, 14, "WOW"], [38, 18, "Called it, ask my sister"], [38, 22, "That was four hours on a log"], [38, 29, "My coffee’s gone cold"], [38, 41, "So happy right now"], [38, 46, "Give everybody a blanket"],
  [39, 2, "Look at the faces on that bench"], [39, 10, "Nobody’s clapping"], [39, 20, "One of them is clapping"], [39, 41, "Who do they go for now"], [39, 52, "This is the good part"],
  [40, 2, "Talking in the water well again"], [40, 9, "Every plan starts at the water well"], [40, 26, "I had this all worked out too"], [40, 34, "Back to my notes"], [40, 44, "Split the vote, go on"], [40, 51, "They won’t split it"],
] as [number, number, string][]).map(([m, s, text], i) => ({ ...r(m, s, 3 + ((i * 7) % 19), text), more: true as const }));
const FRIENDS: Said[] = [
  f(-5, 30, "rose", "I’m in my chair"),
  f(-3, 0, "dev", "give me two minutes"),
  f(0, 30, "dev", "ok phones down. except this one"),
  f(4, 30, "rose", "why is it raining AGAIN"),
  f(12, 40, "dev", "she’s going for a walk, watch"),
  f(14, 30, "dev", "NO WAY"),
  f(14, 40, "rose", "it was RIGHT there"),
  f(19, 20, "rose", "I’d tell everybody by lunch"),
  f(25, 0, "dev", "I’m making a sandwich"),
  f(35, 30, "rose", "I can’t watch this", "4 min behind"),
  f(37, 40, "dev", "one more minute, one more minute"),
  { id: "t38", t: at(38, 10), kind: "theirs", who: "dev", cast: "jelly-loblack", moment: "immunity" },
  f(38, 35, "dev", "not even a wobble!!"),
  f(40, 30, "rose", "don’t tell me, don’t tell me", "4 min behind"),
  f(41, 5, "dev", "so who’s it going to be"),
];
/** The rest of a couch of twelve. */
const CROWD: Said[] = [
  f(14, 34, "bea", "I screamed and woke the dog"),
  f(18, 20, "gil", "I’d tell my mom. Only my mom"),
  f(36, 20, "pat", "nobody breathe"),
  f(38, 30, "lena", "JELLY!!!"),
  f(38, 44, "gil", "that’s my whole team sorted then"),
  f(39, 15, "bea", "look at his face"),
  f(40, 12, "hugo", "someone’s getting blindsided"),
  f(40, 48, "lena", "I have a list"),
  f(41, 12, "pat", "read us the list"),
];
export const saidBy = (t: number, friends: boolean, all: boolean, here: string[]): Said[] =>
  [...CROWD.filter((x) => x.kind === "friend" && here.includes(x.who)), ...(all ? MORE : []), ...REDDIT.map((x) => (friends && x.kind === "reddit" && x.id === "r40-20" ? { ...x, faces: ["dev", "bea", "gil", "pat", "lena", "hugo"].filter((w) => here.includes(w)) } : friends && x.kind === "reddit" && x.id === "r14-20" ? { ...x, faces: ["rose"] } : x)), ...(friends ? FRIENDS.filter((x) => "who" in x && here.includes(x.who)) : [])].filter((x) => x.t <= t).sort((a, b) => a.t - b.t);

/* ---- What's asked ---- */
export interface Ask { id: string; t: number; until: number; lead: string; ask: string; kind: "pair" | "cast"; answers?: [value: string, label: string][]; said: Record<string, string> }
export const ASKS: Ask[] = [
  { id: "tell", t: at(18, 30), until: at(21), lead: "What would you do?", ask: "You find an idol. Tell anybody?", kind: "pair", answers: [["yes", "One person"], ["no", "Nobody"]], said: { rose: "yes", dev: "no", bea: "yes", gil: "yes", nora: "no", pat: "yes", otis: "yes", lena: "yes", walt: "yes" } },
  { id: "imm", t: at(33), until: at(36), lead: "Your guess", ask: "Who wins immunity?", kind: "cast", said: { rose: "sharonda-cox", dev: "jelly-loblack", bea: "devin-way", gil: "devin-way", nora: "jelly-loblack", pat: "devin-way", otis: "sharonda-cox", lena: "devin-way", walt: "devin-way" } },
];

export const PEOPLE: Record<string, { name: string; colour: string; face: string }> = {
  jo: { name: "Jo", colour: "#5089c9", face: "woman.bob.happy.smile" },
  rose: { name: "Rose", colour: "#e86f9a", face: "freckles.curls.open.grin" },
  dev: { name: "Dev", colour: "#f2804b", face: "man.quiff.glasses.smirk" },
  bea: { name: "Bea", colour: "#3fa796", face: "older.bun.happy.smile" },
  gil: { name: "Gil", colour: "#a76bb0", face: "round.beanie.open.half" },
  nora: { name: "Nora", colour: "#d9a13b", face: "long.ponytail.wink.smile" },
  pat: { name: "Pat", colour: "#6b8f3c", face: "square.crop.brows.grin" },
  otis: { name: "Otis", colour: "#c8553d", face: "older.fedora.glasses.mustache" },
  lena: { name: "Lena", colour: "#7a6ff0", face: "woman.braids.lashes.smirk" },
  hugo: { name: "Hugo", colour: "#2f8fb3", face: "man.curls.sleepy.smile" },
  tess: { name: "Tess", colour: "#b8508f", face: "freckles.pigtails.wide.teeth" },
  walt: { name: "Walt", colour: "#7d8796", face: "round.cap.shades.grin" },
};
/** Everybody who can be with you, in the order they're added as there are more, and how far each is from where you are. */
const AWAY: [who: string, secs: number][] = [["rose", -251], ["dev", 0], ["bea", -2], ["gil", 0], ["nora", -64], ["pat", 1], ["otis", -380], ["lena", -1], ["walt", 190], ["tess", -905], ["hugo", 0]];
/** How many are on the couch tonight, you among them. Those beside you first, then anybody ahead, then whoever's least behind. */
export const company = (of: number): { who: string; off: number }[] => AWAY.slice(0, of - 1).map(([who, off]) => ({ who, off })).sort((a, b) => order(a.off) - order(b.off));
const order = (off: number) => (Math.abs(off) < 30 ? 0 : off > 0 ? 1 : 1 - off);
export const nameOf = (who: string) => PEOPLE[who]?.name ?? { "bot-max": "Max", "bot-ida": "Ida", "bot-gus": "Gus", "bot-lou": "Lou", "bot-ivy": "Ivy" }[who] ?? who;
