import type * as Catalogue from "./start-gallery/index.js";
import type { PageFacts } from "./start-gallery/index.js";
import type { Spec } from "./game-board";

// What somebody taps on a game's settings, as what it was: which change, which control, to what. The phone draws it at once (`tapped`) and sends the tap, never the game it made: the server
// makes the change itself, on the game as it's stored, and answers with the page (src/lib/server/game-board.ts). Both read the catalogue's own functions, so there's one way each thing is done.
//
// It names the catalogue's types and never loads it: whoever calls hands it in, as game-levers.ts does.

type C = typeof Catalogue;

/** Where a game starts or ends: an episode, when a stage of the season starts, or (its end) with the season. */
export type Edge = number | { phase: string } | null;
/** Somebody of yours is out: a new one at once, one once your team's short, everybody filled up when a later stage starts, or nothing. */
export type OutWay = "always" | "whenShort" | "refill" | "none";
/** The episode that's on or next, by hand: the game's own rule, shut early, or open to everybody after it's aired. */
export type LockState = "auto" | "locked" | "open";

export type Tap =
  | { set: readonly [change: string, control: string, value: unknown] }
  /** One of the catalogue's changes put in; and some of them taken out again. */
  | { put: string }
  | { take: readonly string[] }
  | { out: OutWay }
  /** One of a question's own controls, by its place in the list; one more question, by its kind; one taken out. */
  | { ask: readonly [at: number, control: string, value: unknown] }
  | { another: string }
  /** One in their own words, and which of the show's moments settles it. */
  | { own: readonly [words: string, moment: string] }
  | { drop: number }
  /** The questions it asks, of its own and what this season could ask, by id. */
  | { asked: readonly string[] }
  | { span: { from?: Edge; to?: Edge } }
  /** A sport's alone (block-facts.ts sportWay): whose players it picks from, of the two teams in it (null: both); and what counts, a quarterback's too, with how much a captain's worth (0: none). */
  | { from: readonly string[] | null }
  | { counts: SportCounts }
  | { run: readonly ["pace", "own" | "live" | "strict"] | readonly ["lock", LockState] | readonly ["hidden", boolean] };

export interface SportCounts {
  by: string;
  too: boolean;
  captain: number;
}

/** How a game's run, which isn't what it is: nothing here is in the catalogue. */
export interface BoardRun {
  /** When moves are due: as each of you watches, for everybody as it airs, or whenever you get to it (a game at your own pace, since it started). */
  pace: "own" | "live" | "strict";
  /** What's due next, by hand: null where there's nothing to shut. */
  lock: { says: string; state: LockState; /** It's begun. */ aired: boolean; /** Open after it's aired to whoever hasn't watched. */ late: boolean } | null;
  /** Whether lineups are kept from the others till they're due; null where nobody has one to hide. */
  hidden: boolean | null;
}
export interface BoardState {
  spec: Spec;
  run: BoardRun;
  /** What else this season could ask: questions it isn't asking. */
  offered: Spec[];
}

const plain = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
/** What a tap is on ("size.n", "span.to", "out"), and what it puts it to. Null for one that's no single setting (something put in or taken out, one of a question's own). It's what somebody's
 *  phone sent, so it reads anything. */
export function tapOn(t: Tap): [key: string, to: unknown] | null {
  if ("set" in t) return Array.isArray(t.set) ? [`${t.set[0]}.${t.set[1]}`, t.set[2]] : null;
  if ("out" in t) return ["out", t.out];
  if ("asked" in t) return ["asked", t.asked];
  if ("span" in t) return !plain(t.span) ? null : "to" in t.span ? ["span.to", t.span.to] : ["span.from", t.span.from];
  if ("from" in t) return ["pick.from", t.from];
  if ("counts" in t) return ["counts", t.counts];
  if ("run" in t) return Array.isArray(t.run) ? [t.run[0] === "lock" ? "byhand" : t.run[0], t.run[1]] : null;
  return null;
}
/** Of a sheet's taps, the ones that say where it ends: the last on each setting, and each that isn't one, in their order. Three, two, three is three, whatever two would have done on the way. */
export const lastOfEach = <T>(xs: readonly T[], tap: (x: T) => Tap): T[] => {
  const on = xs.map((x) => tapOn(tap(x))?.[0] ?? null);
  return xs.filter((_, i) => on[i] === null || on.lastIndexOf(on[i]) === i);
};

/** To what each thing can be changed now: the catalogue's own reach (`true`), or held to this (what a running game can take). `false`: not this one, though "*" says anything. */
export type Open = Readonly<Record<string, boolean | Held>>;
export interface Held {
  min?: number;
  max?: number;
  /** Why it stops there, in a few words. */
  say?: string;
  only?: readonly unknown[];
  /** Of a list of parts of the season, the ones that can go in or come out: those that have been stay as they are. */
  parts?: readonly unknown[];
}
/** Whether a control can change ("size.n", "draft.own", "span.to"), by itself, by its change, or as anything here can. */
export const isOpen = (open: Open, key: string): boolean => !!(open[key] ?? open[key.split(".")[0]] ?? open["*"]);
/** What it's held to, where that's not the catalogue's to say. */
export const heldTo = (open: Open, key: string): Held | null => {
  const o = open[key];
  return o && typeof o === "object" ? o : null;
};

/** Whether another of a game's questions, or several right together, is about this one: it can't be taken off alone. */
export const leanedOn = (s: Spec, id: string): boolean =>
  ((s.ask ?? []) as { id: string; settle?: { of?: unknown } }[]).some((q) => q.id !== id && [q.settle?.of].flat().includes(id)) ||
  ((s.score?.parlays ?? []) as { of?: string[] }[]).some((p) => p.of?.includes(id)) ||
  [s.score?.livesOn].flat().includes(id);

/** Whether it can ask one more: not where a host writes them, nor beside the show's calls or a bracket, each a game of its own. */
export const asksMore = (s: Spec): boolean => s.card?.from !== "host" && (s.ask ?? []).length < 12 && !((s.ask ?? []) as Spec[]).some((q) => q.answer === "calls" || q.answer === "bracket" || q.answer === "see");

/** The way a game goes when somebody of yours is out, as it stands. */
export const outWay = (s: Spec): OutWay | "windows" => {
  const w = s.extras?.waivers;
  if (!w || typeof w !== "object") return "none";
  if (w.from && typeof w.from === "object") return "refill";
  return w.replace === "always" || w.replace === "whenShort" || w.replace === "windows" ? w.replace : "none";
};

/** A game's spec with a tap made on it, as the catalogue makes it, held to what the game can be. */
function specOf(cat: C, s: Spec, tap: Tap, pg: PageFacts): Spec {
  if ("set" in tap) return cat.setControl(s, tap.set[0], tap.set[1], tap.set[2], pg);
  if ("put" in tap) return cat.applyChange(s, tap.put, pg);
  if ("take" in tap)
    return tap.take.reduce<Spec>((x, id) => {
      const on = (cat.changeById(id) as unknown as { on?: (s: Spec, pg: PageFacts) => boolean } | null)?.on;
      return on?.(x, pg) ? cat.dropChange(x, id, pg) : x;
    }, s);
  if ("out" in tap) {
    if (tap.out === "refill") return cat.applyChange(s, "refill", pg);
    const none = cat.dropChange(cat.dropChange(s, "refill", pg), "replacements", pg);
    return tap.out === "none" ? none : cat.setControl(cat.applyChange(s, "replacements", pg), "replacements", "replace", tap.out, pg);
  }
  if ("ask" in tap) return cat.setQuestion(s, tap.ask[0], tap.ask[1], tap.ask[2], pg);
  if ("another" in tap) return cat.addQuestion(s, tap.another, pg).spec;
  if ("own" in tap) return cat.addOwnQuestion(s, tap.own[0], { answer: "yesNo", by: "research", moment: tap.own[1] }, pg).spec;
  if ("drop" in tap) return { ...s, ask: s.ask.filter((_: unknown, i: number) => i !== tap.drop) };
  if ("span" in tap) return { ...s, span: { ...s.span, ...tap.span } };
  if ("from" in tap || "counts" in tap) return pg.sportWay?.(s, tap) ?? s;
  return s;
}

/** A game as it is with a tap made on it. The same thing back where the tap changes nothing. */
export function tapped(cat: C, was: BoardState, tap: Tap, pg: PageFacts): BoardState {
  if ("run" in tap) {
    const [what, to] = tap.run;
    if (what === "lock") return was.run.lock ? { ...was, run: { ...was.run, lock: { ...was.run.lock, state: to } } } : was;
    return { ...was, run: { ...was.run, [what]: to } };
  }
  if ("asked" in tap) {
    const all = [...(was.spec.ask ?? []), ...was.offered] as { id: string }[];
    const ask = tap.asked.flatMap((id) => all.find((q) => q.id === id) ?? []);
    return { ...was, spec: { ...was.spec, ask }, offered: all.filter((q) => !tap.asked.includes(q.id)) };
  }
  const next = specOf(cat, was.spec, tap, pg);
  // Where it runs and who can come in don't touch what it is: nothing to fit to this couch and cast. Nor has everybody on a team playing, which fitting would take for a mistake and sit one.
  const everyone = "set" in tap && tap.set[0] === "size" && tap.set[1] === "n" && Number(tap.set[2]) === was.spec.get?.each;
  if ("span" in tap || everyone || ("set" in tap && tap.set[0] === "join")) return { ...was, spec: next };
  // One that's already past what the catalogue would make (somebody left, everybody plays) stays as it is but for what was tapped.
  const fits = JSON.stringify(cat.fitToLimits(was.spec, pg).spec) === JSON.stringify(was.spec);
  return { ...was, spec: fits ? cat.fitToLimits(next, pg).spec : next };
}
