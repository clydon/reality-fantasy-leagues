// The results card's words (docs/design-round/diy-results-journey.md, "States"; docs/PLAN-diy.md round 1): what Tonight says
// about the couch's newest aired episode's results, for everyone on the couch: what's in, who brought it, and the one thing to
// do about what's missing. Pure: the card (src/new/show/results-card.tsx) draws it, the server will say what's true.
//
// Two layers, each in or not: who went home, then the full scores. Whoever brought one in is named inside the couch only
// ("another couch" is never a person). The card never says results are coming unless something is getting them.

import { startsWell } from "./show-words";

/** Who brought a layer in. `agree`: two couches (or a couch and our bot) said the same; `couch`: the couch's own Score it taps. */
export type ResultsBy =
  | { kind: "you"; how: "chatgpt" | "hand" }
  | { kind: "member"; name: string; how: "chatgpt" | "hand" }
  | { kind: "other" }
  | { kind: "agree" }
  | { kind: "bot" }
  | { kind: "couch"; moments: number; names: string };

export interface ResultsInput {
  /** The episode in the show's own word, long: "Episode 6", "Leg 6", "Week 14". */
  episode: string;
  /** When it aired, as Tonight says it: "Wed 8:00 PM". */
  aired: string;
  who: ResultsBy | null;
  full: ResultsBy | null;
  /** Someone on the couch has ChatGPT open for it right now. */
  getting: { id: string; name: string; you: boolean; since: string } | null;
  /** Another couch has a layer this couch lacks, and nothing here disputes it. */
  offered: boolean;
  /** Our bot is up and this season is on its schedule. `late`: it's been over half an hour. */
  bot: { late: boolean } | null;
  /** An open "Something wrong?" on this episode. */
  flag: { name: string; you: boolean } | null;
  /** Two answers on the couch say different things. */
  split: boolean;
  /** This person has watched the episode (their reveal is behind them, or they said so). */
  watched: boolean;
  /** The time final results stand, when nothing is in and it's the day after: "12:00 PM". */
  finalNear: string | null;
  /** A change after final results, said for this person: "Maggie's reward win was added. You +0.5." */
  changed: string | null;
  /** This person brought the newest layer in and it's still before final results. */
  canUndo: boolean;
}

/** What a tap on the card asks for. `reveal`: this person's own reveal of the episode, or its page once seen. */
export type ResultsAction = "get" | "hand" | "too" | "use" | "undo" | "wrong" | "reveal" | "second" | "whats-off" | "both" | "score-it" | "changed";

export type StageMark = "in" | "empty" | "getting" | "split";

export interface ResultsStage {
  label: string;
  /** Under the label: when, or who brought it. */
  under: string;
  mark: StageMark;
  /** Whose face rides a stage that's being fetched. */
  face?: { id: string; name: string };
}

export interface ResultsView {
  state: "nothing" | "getting" | "offered" | "bot" | "who" | "all" | "unwatched" | "flagged" | "split" | "final-near" | "couch" | "changed";
  title: string;
  line: string;
  stages: [ResultsStage, ResultsStage, ResultsStage];
  /** The card's one button, in every state, so its rows never come and go (one height). `must`: it's the screen's yellow
   *  (nothing is coming by itself and this person can act); otherwise it's an outline. */
  primary: { id: ResultsAction; label: string; must: boolean };
  quiet: { id: ResultsAction; label: string }[];
  /** For a screen reader: the state, then the action. */
  label: string;
}

const possessive = (s: string) => (/s$/i.test(s) ? `${s}'` : `${s}'s`);

/** Who brought a layer in, as the card's second line says it. */
export function byWords(by: ResultsBy): string {
  switch (by.kind) {
    case "you":
      return by.how === "hand" ? "Brought in by you, by hand" : "Brought in by you, with ChatGPT";
    case "member":
      return by.how === "hand" ? `Brought in by ${by.name}, by hand` : `Brought in by ${by.name}, with ChatGPT`;
    case "other":
      return "From another couch";
    case "agree":
      return "Two couches agree";
    case "bot":
      return "By our bot";
    case "couch":
      return `${by.moments} ${by.moments === 1 ? "moment" : "moments"} from ${by.names}`;
  }
}

/** The same, short enough to sit under a stage of the track. */
function byShort(by: ResultsBy): string {
  switch (by.kind) {
    case "you":
      return "You";
    case "member":
      return by.name;
    case "other":
      return "Another couch";
    case "agree":
      return "Two couches";
    case "bot":
      return "Our bot";
    case "couch":
      return "The couch";
  }
}

export function resultsCardView(r: ResultsInput): ResultsView {
  const ep = r.episode;
  const whose = possessive(ep), Whose = startsWell(whose);
  const fetching: "who" | "full" | null = r.getting ? (r.who ? "full" : "who") : null;
  const stage = (label: string, by: ResultsBy | null, layer: "who" | "full"): ResultsStage => {
    if (r.split || r.flag) if (by) return { label, under: byShort(by), mark: "split" };
    if (by) return { label, under: byShort(by), mark: "in" };
    if (fetching === layer && r.getting) return { label, under: r.getting.you ? "You" : r.getting.name, mark: "getting", face: { id: r.getting.id, name: r.getting.name } };
    return { label, under: "Not in", mark: "empty" };
  };
  const stages: ResultsView["stages"] = [{ label: "Aired", under: r.aired, mark: "in" }, stage("Went home", r.who, "who"), stage("Full scores", r.full, "full")];
  const view = (v: Omit<ResultsView, "stages" | "label">): ResultsView => ({
    ...v,
    stages,
    label: `${ep} results: ${v.title}. ${v.primary.label}, button.`,
  });
  const wrong = { id: "wrong" as const, label: "Something wrong?" };
  const undo = r.canUndo ? [{ id: "undo" as const, label: "Undo" }] : [];
  const hand = r.watched ? [{ id: "hand" as const, label: "I watched it: tap who went home" }] : [];

  if (r.changed) return view({ state: "changed", title: `${Whose} results changed`, line: r.changed, primary: { id: "changed", label: "See what changed", must: false }, quiet: [] });
  if (r.split) return view({ state: "split", title: `Two answers for ${ep} disagree`, line: "One more settles it.", primary: { id: "second", label: "Get one more", must: true }, quiet: r.watched ? [{ id: "both", label: "See both" }] : [] });
  if (r.flag)
    return view({
      state: "flagged",
      title: `${r.flag.you ? "You think" : `${r.flag.name} thinks`} something's off in ${ep}`,
      line: "A second answer settles it. Scores stay as they are until then.",
      primary: { id: "second", label: "Get a second answer", must: true },
      quiet: [{ id: "whats-off", label: "What's off" }],
    });
  if (r.full?.kind === "couch")
    return view({ state: "couch", title: `${ep} · scored by the couch`, line: byWords(r.full), primary: { id: "get", label: "Get the results", must: false }, quiet: [wrong] });
  if (r.full) {
    if (!r.watched) return view({ state: "unwatched", title: `${ep} is scored`, line: "Watch it, then see how you did.", primary: { id: "reveal", label: "Seen it? Show me", must: false }, quiet: [] });
    return view({ state: "all", title: `${ep} is scored`, line: byWords(r.full), primary: { id: "reveal", label: "See how you did", must: false }, quiet: [wrong, ...undo] });
  }
  if (r.getting && !r.getting.you)
    return view({ state: "getting", title: `${r.getting.name} is getting ${whose} ${r.who ? "full scores" : "results"}`, line: `Started ${r.getting.since}`, primary: { id: "too", label: "Get them too", must: false }, quiet: [] });
  if (r.getting)
    return view({ state: "getting", title: `You're getting ${whose} ${r.who ? "full scores" : "results"}`, line: `Started ${r.getting.since}`, primary: { id: "get", label: r.who ? "Paste the answer" : "Back to it", must: true }, quiet: [] });
  if (r.offered)
    return view({
      state: "offered",
      title: r.who ? `${Whose} full scores are in from another couch` : `${Whose} results are in from another couch`,
      line: "Use them, or get your own.",
      primary: { id: "use", label: "Use them", must: true },
      quiet: [{ id: "get", label: "Get our own" }],
    });
  if (r.who)
    return view({
      state: "who",
      title: "Who went home is in",
      line: `${byWords(r.who)} · full scores aren't in yet`,
      primary: { id: "get", label: "Get the full scores", must: !r.bot },
      quiet: [wrong, ...undo],
    });
  if (r.bot)
    return view({
      state: "bot",
      title: `${Whose} results are on their way`,
      line: r.bot.late ? "Our bot checks after each episode. It's taking a while." : "Our bot checks after each episode.",
      primary: { id: "get", label: "Get them now", must: false },
      quiet: hand,
    });
  if (r.finalNear)
    return view({
      state: "final-near",
      title: `No results for ${ep} yet`,
      line: `At ${r.finalNear} the couch's own scoring stands.`,
      primary: { id: "get", label: "Get the results", must: true },
      quiet: [{ id: "score-it", label: "Score it" }],
    });
  return view({ state: "nothing", title: `${Whose} results aren't in`, line: "Anyone on the couch can get them. About a minute.", primary: { id: "get", label: "Get the results", must: true }, quiet: hand });
}
