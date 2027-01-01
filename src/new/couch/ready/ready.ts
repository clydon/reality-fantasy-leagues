import type * as GalleryModule from "@/lib/game/start-gallery/index.js";
import type { Base, PageFacts, Spec } from "@/lib/game/start-gallery/index.js";
import type { StoryAhead } from "@/lib/server/story";

// A game, ready (docs/design-round/first-card-shape.md): which kinds a show's Start a game offers already made, in what order, and the
// first move one person can make in each by themselves. Pure: read from each game's own spec, never its name, so a game changed on the
// setup screen keeps the first move it has. The card draws it (ready-card.tsx) and Start sends it with the game (first-move.ts).

type GM = typeof GalleryModule;

export type FirstAsk =
  /** One person (or a few) who stays, or whose points count, for the first episode. */
  | { kind: "pick"; n: number; stays: boolean; /** Once you've picked somebody they're used: said before the first. */ spent?: true }
  /** A team anybody can share: how many, how many of them start (0: all of them count), and whether what each has scored so far says anything (not where
   *  lasting is what scores). */
  | { kind: "team"; n: number; starts: number; scored: boolean }
  /** The first of its questions, whole, and how many more wait on the game's page. */
  | { kind: "question"; id: string; ask: string; answer: "person" | "yesNo" | "overUnder" | "choice"; line: number | null; more: number; /** Asked once, settled at the end of the season. */ once: boolean; /** One of an episode's five: its choices, and it's answered by its words, among the others. */ see?: Ahead };
/** One of the next episode's, before there's a game to ask it in (server/story.ts storyAhead). */
export type Ahead = Pick<StoryAhead, "question" | "options">;

type Loose = {
  stages?: unknown;
  span?: { from?: unknown; to?: unknown };
  get?: { by?: string; repeat?: string; each?: number; own?: string; order?: string; budget?: unknown; across?: unknown };
  count?: { start?: number; best?: number } | null;
  score?: { by?: string };
  ask?: { id?: string; ask?: string; answer?: string; line?: unknown; from?: unknown; each?: unknown; pick?: number; wager?: unknown; asked?: string }[];
};

/** The first move someone can make alone in this game, or null where it needs the others first (a draft in turns, an auction), is
 *  dealt, or asks more than a tap (a budget, a ranking). `left`: how many are still in, as far as they've seen. `ahead`: one of the next episode's (server/story.ts storyAhead), the
 *  first of the five a game that asks those has; without it that game has none to show yet. */
export function firstAsk(gm: GM, spec: Spec, left: number, ahead: Ahead | null = null): FirstAsk | null {
  // In stages, or on a card somebody else fills in each episode: nothing to answer yet.
  if (Array.isArray(spec.stages) || (spec as { card?: unknown }).card) return null;
  const s = gm.expand(spec) as Loose;
  const by = s.get?.by;
  if (by === "pick") {
    const n = Math.max(1, s.get?.each ?? 1);
    return n < left ? { kind: "pick", n, stays: s.score?.by === "survive", ...(s.get?.repeat === "never" && !(typeof s.span?.from === "number" && s.span.from === s.span.to) ? { spent: true as const } : {}) } : null;
  }
  if (by === "draft") {
    if (s.get?.own !== "shared" || s.get.budget || s.get.across || (s.get.order && s.get.order !== "blind")) return null;
    const n = s.get.each ?? 0;
    return n > 0 && n <= left ? { kind: "team", n, starts: typeof s.count?.start === "number" ? s.count.start : 0, scored: !s.score?.by || s.score.by === "moments" } : null;
  }
  const asks = Array.isArray(s.ask) ? s.ask : [];
  const q = asks[0];
  if (q?.answer === "see") return q.id && ahead ? { kind: "question", id: q.id, ask: ahead.question, answer: "choice", line: null, more: 4, once: false, see: ahead } : null;
  if (!q?.id || !q.ask || q.from || q.each || q.wager || (q.pick ?? 1) > 1) return null;
  if (q.answer !== "person" && q.answer !== "yesNo" && q.answer !== "overUnder") return null;
  const line = typeof q.line === "number" ? q.line : null;
  if (q.answer === "overUnder" && line === null) return null;
  return { kind: "question", id: q.id, ask: q.ask, answer: q.answer, line, more: asks.length - 1, once: q.asked === "once" };
}

/** What's sent for an answer to it. */
export const answerOf = (a: Extract<FirstAsk, { kind: "question" }>, value: string): Record<string, unknown> => ({ [a.id]: a.see ? { [a.ask]: value } : value });

/** The order the kinds come in: a story's own, where it's a story (elsewhere it waits its turn: ELSEWHERE); else one face first, then a team, a guess at the end, and ways to play they may not know. Each asks something
 *  the ones before it don't (a pool with two lives is a pool's setting). A kind that can't play here is passed over, so a show where
 *  nobody goes home still opens on a question about its own people. */
const ORDER = ["see", "picks", "outlast", "seasonpred", "fantasy", "coop", "hat", "most", "bank", "guillotine", "majority", "sheet", "confidence", "host", "cap", "calls"];

/** Any other show's: who stays and who lasts are what those are watched for, then what else might happen. */
const ELSEWHERE = ["picks", "outlast", "see", ...ORDER.filter((id) => !["picks", "outlast", "see"].includes(id))];

/** A draft anybody can join any time: everyone picks from the whole cast, so nobody waits for a turn. The catalog's own draft is each
 *  person's alone, which needs them all there; a game made by one person before anyone's heard of it opens on this. */
export function sharedDraft(gm: GM, spec: Spec, base: Base): Spec {
  const s = gm.expand(spec) as Loose;
  if (s.get?.by !== "draft" || s.get.own === "shared" || s.get.budget || s.get.across || (s.get.order && s.get.order !== "snake")) return spec;
  // As many each as the game's own way has it: only an exclusive draft had to be cut to the cast.
  const each = base.spec ? (gm.expand(base.spec) as Loose).get?.each : null;
  return gm.shareOut({ ...spec, get: { ...(s.get as Record<string, unknown>), ...(each ? { each } : {}) } } as Spec);
}

/** A kind's one line on a show watched at your own pace: by the episode, never the week ("Pick who stays, once an episode."). */
export const byEpisode = (line: string, ep: string) =>
  line.replace(/\ba week\b/g, `${/^[aeiou]/i.test(ep) ? "an" : "a"} ${ep}`).replace(/\b(each|every) week\b/g, `$1 ${ep}`).replace(/\bweek's/g, `${ep}'s`);

/** The kinds that need a few episodes to be a game at all: somebody out each time, a price that moves, a run of matchups. */
export const LONG_KINDS = new Set(["guillotine", "market", "h2h", "coop", "hat", "fantasy", "cap", "draft", "teams", "race", "auction", "bestball", "twist", "reverse", "onemoment", "bounty", "objectives"]);

export interface Ready {
  base: Base;
  bots: number;
}

/** The games to offer already made, best first: what plays here (with computer players where the couch is short of people), the couch's
 *  own kinds here last. `leaves`: somebody's sent home on it; where nobody is, none that's about who goes or who lasts, by the catalogue's own word (aboutLeaving). */
export function readyGames(gm: Pick<GM, "BASES" | "aboutLeaving">, verdicts: Map<string, { state: string; bots?: number; gone?: string }>, playing: Set<string>, pg: PageFacts, leaves: boolean, left: number | null): Ready[] {
  // Two episodes to go or fewer: the end is what's left to guess.
  const own = pg.ctx?.story === true ? ORDER : ELSEWHERE;
  const order = left != null && left <= 2 ? [...own].sort((a, b) => Number(b === "seasonpred") - Number(a === "seasonpred")) : own;
  const byId = new Map(gm.BASES.map((b) => [b.id, b]));
  const out: Ready[] = [];
  for (const id of order) {
    const b = byId.get(id);
    const v = verdicts.get(id);
    if (!b?.spec || !v || v.gone || (!leaves && !b.stays && gm.aboutLeaving(b.spec))) continue;
    if (v.state === "plays") out.push({ base: b, bots: 0 });
    else if (v.state === "small" && v.bots && (pg.couch ?? 1) + v.bots <= 8) out.push({ base: b, bots: v.bots });
  }
  const mine = (r: Ready) => playing.has(r.base.id);
  return [...out.filter((r) => !mine(r)), ...out.filter(mine)];
}

/** Why this one, in a few words: how it feels to play, which is how the wall sorts them too (by feel). `couch`: how many of you. */
export function whyWords(id: string, couch: number, ep: string): string {
  if (WHY[id]) return WHY[id].replace(/episode/, ep);
  if (id === "coop") return couch > 1 ? `All ${couch} of you against the show` : "You against the show";
  return "Another way to play";
}
const WHY: Record<string, string> = {
  see: "Five guesses an episode",
  pool: "One tap an episode",
  outlast: "Pick once, then just watch",
  seasonpred: "Say it now, find out at the end",
  fantasy: "For people who love numbers",
  hat: "No choosing at all",
  most: "One guess, all season to wait",
  bank: "Bets, never money",
  picks: "A fresh pick every episode",
  guillotine: "Somebody goes every episode",
  majority: "How well do you know your couch?",
  sheet: "A few quick guesses",
  confidence: "How sure are you?",
  host: "You ask the questions",
  cap: "A team on a budget",
  calls: "Two calls an episode",
  market: "Trade as you watch",
  h2h: "You against one of your people each episode",
  draft: "Everybody gets different people",
  teams: "Half of you against the other half",
  race: "First one there wins",
  lives: "One slip is allowed",
  double: "How brave are you?",
  props: "New bets every episode",
  h2hpicks: "You against a friend each episode",
  twist: "Win one episode, change the next",
  jackpot: "It grows till somebody’s right",
  bounty: "Steal points off your friends",
  objectives: "Goals to hit every episode",
  auction: "Bid for who you want",
  norepeat: "You can only use each person once",
  pot: "Best when nobody else sees it coming",
  parlay: "Get both right for the big points",
  onemoment: "Only one thing counts",
  bestball: "Pick once. Your best ones count",
  reverse: "Root for people to go home",
  trivia: "How closely did you watch?",
};

/** The question on the card, in the show's words: "Who's still aboard after Episode 7?", "Pick your 5", "Who wins?". */
export function askWords(a: FirstAsk, ep: string, people: string, still: string): string {
  if (a.kind === "pick") return a.n > 1 ? `Pick ${a.n} for ${ep}` : a.stays ? `Who’s still ${still} after ${ep}?` : `Whose ${ep} will be the best?`;
  if (a.kind === "team") return a.n === 1 ? `Pick your one` : `Pick your ${a.n} ${people}`;
  const q = a.ask.replace(/:\s*over or under.*$/i, "");
  // An over or under is about a number, whatever it counts: "Played an idol: how many times?".
  if (q !== a.ask && !/[?.!]$/.test(q)) return `${q}: how many${/ times\??$/i.test(a.ask) ? " times" : ""}?`;
  return /[?.!]$/.test(q) ? q : /\?/.test(q) ? `${q}.` : `${q}?`;
}

const listed = (xs: string[]) => (xs.length < 3 ? xs.join(" and ") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/** What the maker's move says and the one thing that's next, for the view after it (made.tsx). `get`: how the game's people are got, for one
 *  with no move one person makes alone; `when`: until when the move can change; `question`: the card's. */
export function madeSaid(o: { ask: FirstAsk | null; get: { by?: string; order?: string; own?: string }; ep: string; when: string; still: string; question: string; cast: boolean; ownPace: boolean; moved: { people: { first: string }[]; word: string | null } | null }): { said: string; next: string } {
  const { ask, get, ep, moved } = o;
  if (!moved || !ask) {
    if (get.by !== "draft") return { said: "Your game’s made.", next: o.cast ? `Your first move is on its page. It starts with ${ep}.` : `It starts with ${ep}.` };
    if (get.order === "draw") return { said: "Your game’s made.", next: "Get your people in first: everyone’s dealt theirs at the same time." };
    if (get.own === "shared") return { said: "Your game’s made.", next: `Pick your team on its page before you watch ${ep}.` };
    return { said: "Your game’s made. Next, the draft.", next: "Everyone picks together, so get your people in first." };
  }
  const who = moved.people.map((c) => c.first);
  if (ask.kind === "pick") return { said: ask.stays ? `You said ${listed(who)}${who.length > 1 ? " are" : "’s"} still ${o.still} after ${ep}.` : `${listed(who)} scores for you in ${ep}.`, next: ask.stays || !o.ownPace ? o.when : `Watch ${ep} when you like, then see what they made.` };
  if (ask.kind === "team") return { said: "That’s your team.", next: ask.starts ? `${listed(who.slice(0, ask.starts))} play first, in ${ep}. Swap them any time before you watch.` : `They score for you from ${ep}.` };
  return { said: `${o.question.replace(/^([^?]*\?).*$/, "$1")} You said ${who[0] ?? moved.word ?? ""}.`, next: ask.more ? `${ask.more === 1 ? "One more question is" : `${ask.more} more questions are`} on the game’s page.` : ask.once ? "The end of the season settles it." : o.when };
}
