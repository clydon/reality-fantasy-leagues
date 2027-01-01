// The polls a night of a show asks (docs/PLAN-show-nights.md, "Polls"), for when nobody can say yet what's right: three in an hour, four in anything longer, the same ones for everybody.
// Everything's from the shapes of the show's own rulebook and never its name: whether somebody's sent home and who by, whether there's a secret at the table, judges, or only people living and
// working together. Pure: the server keeps an episode's once they're made (server/night-polls.ts), and the phone knows from its own clock when each is due. tests/night-polls.test.js.
//
// What a poll never does, and what keeps it so:
//   pick somebody out    everybody who was in as the episode began is a choice, in one order, whatever's happened since. Nobody's name is ever in the question
//   say what happened    "Right call?", never whose; and no question here says that anything did
//   give it away         what's asked, and when, comes from the rules and the episode's number: never from its results, nor from anything anybody's scored
//   have a right answer  each is something only you can know ("should", "would"), so nobody's told they're wrong and nothing's paid
import { phaseRanges, segmentRange } from "./formats/rulebook-compile.js";
import type { RulebookBlocks } from "./formats/rulebook-schema";
import { hasOf } from "./sip/own";
import type { SipKind } from "./sip/lists";
import { waysBy } from "./ways-out";

/** Everybody's photo, one of two words, or a number out of ten. */
export type PollForm = "faces" | "sides" | "number";
/** When it's due. `soon`: safe early, so by the furthest on they could be. `late`: only once it's surely been, so by the least. `end`: it's over. */
export type PollWhen = "soon" | "late" | "end";
export interface NightPoll {
  /** Which of the questions below it is. */
  key: string;
  form: PollForm;
  ask: string;
  /** The two words, of a `sides`. */
  sides?: [string, string];
  /** How far through the episode, 0 to 1. */
  at: number;
  when: PollWhen;
}

interface Asked {
  form: PollForm;
  ask: string;
  sides?: [string, string];
  /** What the most of them said, on the night's line, said of them ("What you five made of it"): a name for `faces`, 0 or 1 for `sides`, a number. */
  said: (x: string) => string;
}
const faces = (ask: string, said: (x: string) => string): Asked => ({ form: "faces", ask, said });
const sides = (ask: string, two: [string, string], says: [string, string]): Asked => ({ form: "sides", ask, sides: two, said: (x) => says[Number(x)] });
const yesNo = (ask: string, yes: string, no: string) => sides(ask, ["Yes", "No"], [yes, no]);

export const BANK: Record<string, Asked> = {
  // Somebody's sent home.
  home: faces("Who should go home?", (x) => `${x} should’ve gone.`),
  send: faces("Who would you send home?", (x) => `You’d have sent ${x} home.`),
  banish: faces("Who would you banish?", (x) => `You’d banish ${x}.`),
  evict: faces("Who would you evict?", (x) => `You’d evict ${x}.`),
  put: faces("Who would you put up?", (x) => `You’d have put ${x} up.`),
  call: yesNo("Right call?", "Right call.", "Wrong call."),
  // Somebody wins.
  win: faces("Who do you want to win tonight?", (x) => `You wanted ${x} to win.`),
  first: faces("Who do you want to come first?", (x) => `You wanted ${x} first.`),
  fair: yesNo("Are the judges being fair?", "You’d call the judges fair.", "You wouldn’t call the judges fair."),
  eat: faces("Whose would you eat?", (x) => `You’d eat ${x}’s.`),
  playing: faces("Who’s playing this best?", (x) => `You’d say ${x}’s playing it best.`),
  whole: faces("Who should win the whole thing?", (x) => `${x} should win it.`),
  winner: yesNo("Right winner?", "Right winner.", "Wrong winner."),
  // Nobody wins, and nobody has to leave: people living and working together.
  hire: faces("Who would you hire?", (x) => `You’d hire ${x}.`),
  room: faces("Who would you share a room with?", (x) => `You’d share a room with ${x}.`),
  crisis: faces("Who would you call in a crisis?", (x) => `You’d call ${x} in a crisis.`),
  dinner: faces("Who would you have over for dinner?", (x) => `You’d have ${x} over.`),
  side: faces("Whose side are you on?", (x) => `You’re on ${x}’s side.`),
  week: yesNo("Would you last a week there?", "You’d last a week.", "You wouldn’t last a week."),
  walk: yesNo("Would you have walked out by now?", "You’d have walked out.", "You’d have stuck it out."),
  there: yesNo("Would you want to be there tonight?", "You’d want to be there.", "You’re better off at home."),
  // A story's people.
  worry: faces("Who are you worried about?", (x) => `You’re worried about ${x}.`),
  team: faces("Who would you want on your side?", (x) => `You’d want ${x} on your side.`),
  trust: faces("Who do you trust the least?", (x) => `You trust ${x} the least.`),
  stop: yesNo("Could you turn it off right now?", "You could’ve turned it off.", "You couldn’t turn it off."),
  liked: faces("Who did you like best tonight?", (x) => `You liked ${x} best.`),
  // A talk show.
  good: yesNo("Good one so far?", "You said it started well.", "You said it started slowly."),
  laugh: yesNo("Laughed out loud yet?", "You laughed.", "You didn’t laugh."),
  late: yesNo("Worth staying up for?", "Worth staying up for.", "You could’ve gone to bed."),
  // Any of them.
  root: faces("Who are you rooting for tonight?", (x) => `You were rooting for ${x}.`),
  best: faces("Who had the best night?", (x) => `${x}’s night.`),
  // (Said with its number where it's asked: rated, below.)
  give: { form: "number", ask: "Rate this episode", said: (x) => `${x} out of ten.` },
};

type Seg = { id: string; often?: string; phase?: string; from?: string; until?: string; decidedBy?: string; decides?: string; voters?: string; onTheLine?: string };
type Try = { key: string; at: number; when: PollWhen; /** The higher goes first as they're thinned out. */ first: number };

/** The rating says that's what it is, and of what: "Rate Episode 9". One kept from when it asked something else says so too. */
export const rated = <T extends Pick<NightPoll, "key" | "ask">>(p: T, episode: string): T => (p.key === "give" ? { ...p, ask: `Rate ${episode}` } : p);

/** An episode's as they were kept, less any we've stopped asking since: those aren't asked, shown or counted, whoever's answered them. */
export const stillAsked = (polls: NightPoll[]): NightPoll[] => polls.filter((p) => Object.hasOwn(BANK, p.key));

/** Ten minutes between one and the next, and never in the first five. The end's isn't over anything, so it needs no room. */
const APART_MIN = 10;
const FIRST_MIN = 5;
/** An hour's slot is about 42 minutes of show, for whoever has it with no adverts in. */
export const LEAST_SHOW = 0.7;
/** The most there are in an hour, and in anything longer. */
const HOUR_MIN = 65;

export interface PollCtx {
  kind: SipKind;
  blocks: RulebookBlocks | null;
  episode: number;
  lastEpisode: number | null;
  phaseStarts?: Record<string, number>;
  runtimeMin: number;
  /** How many were in as it began. */
  people: number;
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
/** Turn and turn about, so a season doesn't ask the same thing every week. */
const turn = (keys: string[], n: number) => keys[n % keys.length];

export function nightPolls(o: PollCtx): NightPoll[] {
  if (o.kind === "sport") return [];
  const many = o.runtimeMin > HOUR_MIN ? 4 : 3;
  const tries = triesFor(o).filter((t) => BANK[t.key].form !== "faces" || o.people >= 2);
  // The shortest it could be on anybody's clock. (Only a slot has adverts in it: one of 46 minutes is a streaming service's own.)
  const show = o.runtimeMin % 5 ? o.runtimeMin : o.runtimeMin * LEAST_SHOW;
  const kept: Try[] = [];
  for (const t of [...tries].sort((a, b) => b.first - a.first)) {
    if (kept.length >= many || kept.some((k) => k.key === t.key)) continue;
    if (t.when !== "end" && (t.at * show < FIRST_MIN || kept.some((k) => k.when !== "end" && Math.abs(k.at - t.at) * show < APART_MIN))) continue;
    kept.push(t);
  }
  return kept.sort((a, b) => a.at - b.at).map(({ key, at, when }) => ({ key, form: BANK[key].form, ask: BANK[key].ask, ...(BANK[key].sides ? { sides: BANK[key].sides } : {}), at, when }));
}

function triesFor(o: PollCtx): Try[] {
  const n = o.episode;
  const end: Try = { key: turn(["best", "give"], n), at: 1, when: "end", first: 9 };
  if (o.kind === "story")
    return [
      { key: turn(["worry", "team", "trust"], n), at: 0.3, when: "soon", first: 5 },
      { key: turn(["stop", "there"], n), at: 0.7, when: "soon", first: 4 },
      { ...end, key: turn(["liked", "give"], n) },
    ];
  if (o.kind === "talk")
    return [
      { key: turn(["good", "laugh"], n), at: 0.35, when: "soon", first: 4 },
      { key: "late", at: 0.75, when: "soon", first: 3 },
      end,
    ];
  if (o.kind === "reality") {
    // (Where each of them has a job, they're people you could have working for you.)
    const work = (o.blocks?.cast?.properties ?? []).some((p) => /^(job|role|position|occupation)$/i.test((p as { key?: string }).key ?? ""));
    const four = o.runtimeMin > HOUR_MIN;
    return [
      { key: turn([...(work ? ["hire"] : []), "room", "crisis", "dinner"], n), at: four ? 0.22 : 0.3, when: "soon", first: 5 },
      { key: turn(["week", "walk", "there"], n), at: four ? 0.48 : 0.62, when: "soon", first: 4 },
      ...(four ? [{ key: "side", at: 0.75, when: "soon" as const, first: 3 }] : []),
      end,
    ];
  }
  return contest(o, end);
}

/** A competition's: by what tonight has in it. */
function contest(o: PollCtx, end: Try): Try[] {
  const n = o.episode;
  const b = o.blocks;
  if (!b)
    return [
      { key: "root", at: 0.3, when: "soon", first: 5 },
      { key: "there", at: 0.62, when: "soon", first: 4 },
      end,
    ];
  // Its last night: who should win it, and whether they did.
  if (o.lastEpisode != null && n === o.lastEpisode && (b.season?.finale as { decidedBy?: string } | undefined)?.decidedBy !== "nobody")
    return [
      { key: "whole", at: 0.7, when: "soon", first: 6 },
      { key: "playing", at: 0.25, when: "soon", first: 5 },
      { key: "winner", at: 1, when: "end", first: 9 },
    ];
  const ranges = b.season ? phaseRanges(b, o.phaseStarts ?? {}) : {};
  const segs = ((b.segments ?? []) as unknown as Seg[]).filter((s) => {
    if (!isObj(s)) return false;
    if (s.often === "onePhase" && s.phase === "finale") return false;
    if (s.often === "onePhase" ? !s.phase : !s.from && !s.until) return true;
    const r = segmentRange(s as Parameters<typeof segmentRange>[0], ranges);
    return !!r && n >= r.from && (r.until == null || n <= r.until);
  });
  const place = (s: Seg) => segs.indexOf(s) / Math.max(1, segs.length);
  const has = hasOf(b);
  const secret = has.includes("secret");
  const judged = has.includes("judges");
  // What sends somebody home, by whoever has a say in it: a vote, then somebody's pick, then two of them settling it, then only how they did. Never what's done in secret.
  const SAY = ["vote", "pick", "judges", "headToHead", "result"];
  const outs = segs.filter((s) => (s.onTheLine === "goingHome" || waysBy(b, s.id).length) && SAY.includes(s.decidedBy ?? "") && s.voters !== "secretGroup" && !(secret && s.decidedBy !== "vote"));
  const out = SAY.map((d) => outs.filter((s) => s.decidedBy === d).at(-1)).find((s) => s) ?? null;
  const wins = segs.find((s) => (s.decidedBy === "result" || s.decidedBy === "judges") && s.decides !== "score") ?? null;
  const cooks = /\b(baker|chef|cook)\b/i.test(b.cast?.singular ?? "");
  const tries: Try[] = [end];
  if (out) {
    const last = segs.indexOf(out) === segs.length - 1;
    const words = waysBy(b, out.id).map((w) => w.name).join(" ");
    const race = out.decidedBy === "result";
    // Somebody's put up for it by the others: that's the say there is, since the two of them settle the rest.
    const up = !judged && out.decidedBy === "headToHead" ? segs.find((s) => s.onTheLine === "atRisk" && (s.decidedBy === "pick" || s.decidedBy === "vote")) : null;
    tries.push(
      up ? { key: "put", at: Math.max(0.3, place(up)), when: "soon", first: 8 }
      : { key: race ? "first" : /banish/i.test(words) ? "banish" : /evict/i.test(words) ? turn(["evict", "home"], n) : turn(["home", "send"], n), at: last ? 0.73 : place(out) + 0.04, when: "soon", first: 8 }
    );
    // After it: late enough that it's surely been, whoever's clock it is. Only where somebody made a call, and somebody goes every ordinary week. (With a secret at the table there's a right
    // answer to that by then, so it isn't asked; nor is how anybody's feeling, which is nothing to anybody: the user, 1151.)
    if (!secret && out.decidedBy !== "headToHead" && !race && out.often !== "someEpisodes") tries.push({ key: "call", at: last ? 0.975 : 0.93, when: "late", first: 7 });
  }
  // Early on, where there's room for one more.
  const early = secret ? ["playing"] : [...(cooks ? ["eat"] : []), ...(out?.decidedBy !== "result" && (wins || judged) ? ["win"] : []), ...(judged ? ["fair"] : []), "root"];
  tries.push({ key: turn(early.slice(0, 2), n), at: 0.25, when: "soon", first: out ? 3 : 8 });
  if (!out) tries.push({ key: judged ? "fair" : "there", at: 0.65, when: "soon", first: 5 });
  return tries;
}

// ---- when ----

/** How far through it somebody is: the least it could be, and the most, since a clock doesn't say whether the adverts are in it. */
export interface Through {
  least: number;
  most: number;
}
/**
 * `airing`: on live television, how long since it came on, less whatever they've fallen behind: that's the slot itself, to the minute. Else by their own clock (`at`), over the length of
 * their copy where that's known (`copyMs`, or `whole`: nothing in it but the show), else anywhere between the slot's length and what's left of one with no adverts.
 */
export function through(o: { at: number; slotMs: number; airing: number | null; copyMs: number | null; whole: boolean }): Through {
  const cap = (x: number) => Math.min(1, Math.max(0, x));
  // (The same episode on again later, or a zone behind, isn't the airing: their clock's nowhere near it.)
  if (o.airing != null && o.airing >= 0 && o.airing - o.at < Math.max(12 * 60_000, o.airing * 0.5)) return { least: cap(o.airing / o.slotMs), most: cap(o.airing / o.slotMs) };
  if (o.whole) return { least: cap(o.at / o.slotMs), most: cap(o.at / o.slotMs) };
  if (o.copyMs) return { least: cap(o.at / o.copyMs), most: cap(o.at / o.copyMs) };
  return { least: cap(o.at / o.slotMs), most: cap(o.at / (o.slotMs * LEAST_SHOW)) };
}
/** Put away or run out by somebody who'd got nearly to its end, it's over for them. */
export const nearEnd = (t: Through) => t.most >= 0.95;
export const dueNow = (p: Pick<NightPoll, "at" | "when">, t: Through, over: boolean): boolean => (over ? true : p.when === "end" ? t.least >= 1 : p.when === "late" ? t.least >= p.at : t.most >= p.at);
/** About where it came for somebody, on their own clock, when this phone wasn't there to see it. */
export const usualMs = (p: Pick<NightPoll, "at">, slotMs: number) => Math.round(p.at * slotMs * LEAST_SHOW);

// ---- what's said ----

export interface Given {
  userId: string;
  name: string;
  you: boolean;
  /** A choice's key, "0" or "1", "1" to "10". */
  answer: string;
}
/** Whether that's something you could say to it. */
export const canSay = (p: Pick<NightPoll, "form">, answer: unknown, people: ReadonlySet<string>): answer is string =>
  typeof answer === "string" && (p.form === "faces" ? people.has(answer) : p.form === "sides" ? answer === "0" || answer === "1" : /^([1-9]|10)$/.test(answer));

/** What the most of them said, or null where no one thing has it. Alone, yours. */
export function mostSaid(given: Pick<Given, "answer">[]): { answer: string; n: number } | null {
  const by = new Map<string, number>();
  for (const g of given) by.set(g.answer, (by.get(g.answer) ?? 0) + 1);
  const [a, b] = [...by].map(([answer, n]) => ({ answer, n })).sort((x, y) => y.n - x.n);
  return a && a.n !== b?.n ? a : null;
}
/** "7.4", "8". */
export const between = (given: Pick<Given, "answer">[]) => String(Math.round((given.reduce((t, g) => t + Number(g.answer), 0) / Math.max(1, given.length)) * 10) / 10);

/** The one line at a card's foot, once you've said yours (or put it away): what the most of you said. `nameOf`: a choice's own word. */
export function footLine(p: Pick<NightPoll, "form" | "sides">, given: Given[], nameOf: (key: string) => string): string {
  const word = (a: string) => (p.form === "faces" ? nameOf(a) : p.form === "sides" ? p.sides![Number(a)] : a);
  const you = given.find((g) => g.you);
  if (!given.length) return "Nobody else yet";
  if (given.length === 1) return you ? `You say ${word(you.answer)}` : `${given[0].name} says ${word(given[0].answer)}`;
  if (p.form === "number") return `${between(given)} between you`;
  const top = mostSaid(given);
  if (given.length === 2 && you) {
    const them = given.find((g) => !g.you)!;
    return top ? `${word(top.answer)}, you both say` : `You say ${word(you.answer)}, ${them.name} says ${word(them.answer)}`;
  }
  return !top ? "You’re split" : top.n === given.length ? `${word(top.answer)}, all ${given.length} of you say` : `${word(top.answer)}, say ${top.n} of ${you ? "you" : "them"}`;
}

const COUNT = ["", "", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
/** Whose line it is: "What you five made of it". */
export const whoseLine = (n: number) => (n < 2 ? "What you made of it" : `What you ${COUNT[n] ?? n} made of it`);
/** The night, in as few words as it takes: what the most of you said to each, in the order they came. Null while there's nothing anybody agreed on. */
export function nightLine(polls: (Pick<NightPoll, "key" | "form"> & { given: Given[] })[], nameOf: (key: string) => string): string | null {
  const said = polls.flatMap((p) => {
    const q = BANK[p.key];
    if (!q || !p.given.length) return [];
    if (p.form === "number") return [q.said(between(p.given))];
    const top = mostSaid(p.given);
    return top ? [q.said(p.form === "faces" ? nameOf(top.answer) : top.answer)] : [];
  });
  return said.length ? said.join(" ") : null;
}
