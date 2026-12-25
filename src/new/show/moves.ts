"use client";

import { called, calledOf, plainName } from "@/lib/game/cast-name.js";
import { useSyncExternalStore } from "react";
import { airTime, lockTime } from "../clock";
import { startWords } from "./draft-words";
import type { CastFace, GameView, Move } from "../data";
import { paths } from "../routes";
import { asDoing } from "@/lib/game/due-words.js";
import { epName, type GameLabel } from "@/lib/game/show-words";
import { ownName } from "../games";
import { surname } from "@/lib/sports/matchup-game";
import { chipLines } from "@/lib/sports/game-glance";
import { lineupDueLine, lineupDueTitle, lineupDueWhy } from "@/lib/sports/lineup-words";

// Your moves on a show (docs/PLAN-new-design.md step 1; the mock's refine.js Tonight cards and dock.js): the moves
// due in this show's games, as the home lists them (/api/me/home: actionItems, the classic action bar's), turned
// into Tonight's cards, the dock's one line and the "Your moves" sheet's tabs; and what you've already set this
// episode (your games, game-view.ts) as done cards.

export type MovesTab = "lineup" | "pool" | "outlast";

/** Moves that are cards on Tonight, in the order a tie goes ("calls": Weekly Calls' two calls on the next show, step 12 part 2;
 *  "questions": a Prediction Sheet's, step A4 part 2 of docs/PLAN-start-a-game-gpt.md). */
const REQUIRED = ["draftStart", "lineup", "pickup", "pick", "calls", "questions", "draftTurn", "blindDraft", "twist"];
export const isRequired = (m: Move) => REQUIRED.includes(m.kind);

/** "Set your episode 5 lineup (2 empty slots)" → 2. */
const slotsOf = (m: Move) => Number(/\((\d+) empty slot/.exec(m.text)?.[1] ?? 1);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export interface MoveCard {
  key: string;
  title: string;
  line: string;
  action: string;
  /** Opens the moves sheet at this tab (of this game's), or goes to `href` (waivers, the drafts), or opens Call it for this
   *  episode (Weekly Calls). */
  tab?: MovesTab;
  leagueId?: string;
  href?: string;
  call?: number;
  /** Opens the bingo card for this episode (Weekly Bingo, step 12 part 3). */
  bingo?: number;
  /** Opens this game's sheet of questions (a Prediction Sheet, step A4 part 2). */
  sheet?: { leagueId: string; game: string };
  /** Opens this game's pick of somebody new (replace/open.ts openPick). */
  pick?: string;
}

/** A required move as Tonight's card. `twin`: another move of the same kind is due here (two leagues), so name it. `paced`: you're
 *  catching up in that game (a late joiner's week, a game at your own pace): the episode aired long ago, so it locks when you
 *  reveal it, not at airtime. */
export function moveCard(m: Move, seasonId: string, twin: boolean, paced = false, episodeWord = "Episode", names?: Record<number, GameLabel> | null): MoveCard {
  // Mid-sentence: a team's game by its matchup ("Chiefs at Bills"), a show's by its whole word ("Episode 4").
  const epAt = (n: number) => epName({ episode: episodeWord, ep: episodeWord, names }, n, "short");
  const when = m.deadline ? airTime(Date.parse(m.deadline)) : null;
  const which = twin ? ` · ${m.leagueName}` : "";
  const key = `${m.kind}-${m.leagueId}`;
  // Playing at your own pace (docs/PLAN-own-pace-games.md): the episode aired and you haven't watched it, so it's still yours, and
  // the card says why.
  if (m.captain) return { key, title: m.text, line: `${m.late ? "before you start watching" : when ? `locks ${when}` : paced ? "until you start watching" : "locks at airtime"}${which}`, action: "Pick one", tab: "lineup", leagueId: m.leagueId };
  if (m.late && (m.kind === "lineup" || m.kind === "pick")) {
    const why = `${m.episode != null ? epAt(m.episode) : `${episodeWord} ${m.episode}`} aired · you haven't watched it · ${m.kind === "lineup" ? "set your lineup" : "pick"} first${which}`;
    return m.kind === "lineup"
      ? { key, title: "Set your lineup", line: why, action: "Set lineup", tab: "lineup", leagueId: m.leagueId }
      : { key, title: m.text || "Pick who stays", line: why, action: "Make my pick", tab: "pool", leagueId: m.leagueId };
  }
  switch (m.kind) {
    case "lineup":
      // A sport's says its week and what it needs, as its game's page does (your-move.ts), whichever screen it's on.
      if (m.needs?.length && m.episode != null)
        return { key, title: lineupDueTitle(m.needs, epAt(m.episode)), line: `${lineupDueLine(m.needs, lockTime)}${which}`, action: "Set lineup", tab: "lineup", leagueId: m.leagueId };
      return { key, title: "Set your lineup", line: `${plural(slotsOf(m), "open slot")}${when ? ` · locks ${when}` : paced ? " · until you start watching" : ""}${which}`, action: "Set lineup", tab: "lineup", leagueId: m.leagueId };
    case "pick":
      // What the game asks (l4-shape.md A1: action-items.js's pickAsk), then when it locks: "Pick who stays · locks Wed 8:00 PM".
      return { key, title: m.text || "Pick who stays", line: `${when ? `locks ${when}` : paced ? "until you start watching" : "locks at airtime"}${which}`, action: "Make my pick", tab: "pool", leagueId: m.leagueId };
    case "pickup": {
      // As you go (replace/): a tap and it's done, till the next one's on, or till you watch it.
      if (m.asYouGo) return { key, title: m.text, line: `${m.watch && m.episode != null ? `before you watch ${epAt(m.episode)}` : when ? `by ${when}` : `before ${m.episode != null ? epAt(m.episode) : "the next one"}`}${which}`, action: "Pick", pick: m.leagueId, leagueId: m.leagueId };
      return { key, title: m.text, line: `${when ? `Due ${when} · ` : ""}you pick who comes in${which}`, action: "Pick who comes in", href: `${paths.showPage(seasonId, "waivers")}?game=${m.leagueId}` };
    }
    case "draftStart":
      // Whoever runs the game (action-items.js runnerItems): nobody picks until they start it (docs/design-round/draft-start-spec.md).
      return {
        key,
        title: m.draftLate && m.episode != null ? `Move the draft before ${epAt(m.episode)}` : startWords(m.draft).title,
        line: `${m.draftLate ? "It's set for after it airs" : startWords(m.draft).line}${which}`,
        action: m.draft === "draw" ? "Open the draw" : "Draft room",
        href: `${paths.showPage(seasonId, m.draft === "blind" ? "blind" : "draft")}?game=${m.leagueId}`,
      };
    case "draftTurn":
      return { key, title: "Your turn in the draft", line: m.leagueName, action: "Draft", href: `${paths.showPage(seasonId, "draft")}?game=${m.leagueId}` };
    case "blindDraft":
      if (m.draft === "auction") return { key, title: "Place your bids", line: `$${m.budget?.total ?? 100} for a team of ${m.budget?.each ?? 1}${which}`, action: "Place my bids", href: `${paths.showPage(seasonId, "draft")}?game=${m.leagueId}` };
      return { key, title: "Lock in your draft picks", line: `Pick in private, reveal together${which}`, action: "Pick my team", href: `${paths.showPage(seasonId, "blind")}?game=${m.leagueId}` };
    case "twist":
      // The top scorer's twist: only its chooser has it, so the line says why it's theirs.
      return { key, title: m.episode != null ? `Choose ${epAt(m.episode)}'s twist` : m.text, line: `${[m.detail, when ? `by ${when}` : null].filter(Boolean).join(" · ")}${which}`, action: "Choose", href: paths.gamePage(seasonId, m.leagueId) };
    case "calls":
      if (m.late) return { key, title: m.text, line: `Weekly Calls · before you start watching${which}`, action: "Call it", call: m.episode ?? undefined, leagueId: m.leagueId };
      return { key, title: m.text, line: `Weekly Calls · closes at airtime${when ? ` · ${when}` : ""}${which}`, action: "Call it", call: m.episode ?? undefined, leagueId: m.leagueId };
    case "questions": {
      // "Answer 1 more (3 of 4 answered)": the title, and how many in the line. One question by what you do ("Pick who wins": due-words.js).
      const [, title, more] = /^(.*?)\s*\((.*)\)$/.exec(m.text) ?? [null, m.text, null];
      // At your own pace nothing but starting the episode locks it: its deadline is null (answers.ts, round e3o), never "at airtime".
      return { key, title: asDoing(title), line: `${more ? `${more} · ` : ""}${when ? `locks ${when}` : paced || m.late ? "until you start watching" : "locks at airtime"}${which}`, action: "Fill it in", sheet: { leagueId: m.leagueId, game: m.leagueName }, leagueId: m.leagueId };
    }
    default:
      return { key, title: m.text, line: m.leagueName, action: "Open", tab: "lineup" };
  }
}

/** Short names: the couch's people by first name, a show's cast by what they go by ("Kilby": cast-name.js). An athlete goes through
 *  castName. */
export const first = called;

type Named = { name: string; role?: string | null; last?: string | null; goesBy?: string | null };
const DEFENSE = /^(DEF|DST|D\/ST)$/i;
/** A cast member's or athlete's name where room is short, both forms: as it's read, and with an initial for when two in the game
 *  would read the same. A show's cast by what they're called ("Kilby", "D. Kilby"; "CT", "CT T."; "Kristin", "Kristin F.": cast-name.js);
 *  an athlete (a face with a sport's position) by surname, as fantasy reads a matchup ("Love", "J. Love"; "St. Brown", "Harrison Jr.");
 *  a team's defense by its nickname ("Patriots D/ST": its name is the team's, so the first word was "New" or "Green"). */
function nameForms(c: Named): [string, string] {
  const name = c.name.trim();
  if ((c.role && DEFENSE.test(c.role)) || / D\/ST$/.test(name)) {
    const team = name.replace(/ D\/ST$/, "").split(" ");
    const short = `${team.at(-1)} D/ST`;
    return [short, short];
  }
  // A nickname in quotes is no part of the first name or the surname an initial comes from.
  const parts = plainName(name).split(/\s+/);
  const short = calledOf(c);
  if (parts.length < 2) return [short, short];
  // Someone the season gives a name of its own is called by it (a crew's too: their role is a job, not a position).
  if (c.role && !c.goesBy) {
    // The roster's last name where it gives one (lane 6 part 53: "John Michael Gyllenborg" reads "Gyllenborg"); else a leading
    // initial isn't the first name ("J. Michael Sturdivant" reads "Sturdivant").
    const sur = c.last ? surname(name, c.last) : (/^[A-Z]\.$/.test(parts[0]) && parts.length > 2 ? parts.slice(2) : parts.slice(1)).join(" ");
    return [sur, `${parts[0].includes(".") ? parts[0] : `${parts[0][0]}.`} ${sur}`];
  }
  return [short, short === parts.at(-1) ? `${parts[0][0]}. ${short}` : `${short} ${parts.at(-1)![0]}.`];
}
const clashes = new WeakMap<object, Map<string, number>>();
/** A cast member's or athlete's name where room is short (nameForms), with the initial only when another of the game's cast
 *  would read the same. */
export function castName(c: Named | null | undefined, g?: { cast: Named[] } | null): string {
  if (!c) return "";
  const [short, initialed] = nameForms(c);
  if (!g || short === initialed) return short;
  let n = clashes.get(g.cast);
  if (!n) {
    n = new Map();
    for (const x of g.cast) {
      const s = nameForms(x)[0];
      n.set(s, (n.get(s) ?? 0) + 1);
    }
    clashes.set(g.cast, n);
  }
  return (n.get(short) ?? 0) > 1 ? initialed : short;
}

/** A face's name in a small cell (the reveal's starters): an athlete by surname, never cut, a named size down when long, his number
 *  under it (lane 6 part 55: the reveal said "Devon" and "Harper", first names; game-glance.ts chipLines, as a pick chip's); a show's
 *  castaway by what they go by (cast-name.js), else first name. */
export function faceLines(c: Named & { number?: string | null }, g?: { cast: Named[] } | null): { name: string; long: boolean; second: string | null } {
  if (!c.role && !/ D\/ST$/.test(c.name.trim())) return { name: calledOf(c), long: false, second: null };
  return chipLines(castName(c, g), c.number ?? null, null);
}

/** A castaway of this game's, by id. */
export const faceIn = (g: GameView, id: string): CastFace | undefined => g.cast.find((c) => c.id === id);

/**
 * What you've already set for the next episode, as done cards (each with Change): a lineup that's in, a pick
 * that's made. Only while they can still change. `twin`: two games of a kind here, so each says which.
 */
export function doneCards(play: GameView[], names?: Record<number, GameLabel> | null): MoveCard[] {
  const twin = (g: GameView) => play.filter((x) => x.gameType === g.gameType).length > 1;
  const cards: MoveCard[] = [];
  for (const g of play) {
    if (g.revealFirst) continue;
    const which = twin(g) ? ` · ${g.name}` : "";
    const l = g.lineup;
    if (l && !l.locked && l.set && l.starters.length) {
      const names = l.starters.map((id) => castName(faceIn(g, id), g)).filter(Boolean);
      const until = g.late?.episode === l.episode ? " · change until you watch it" : (l.locksAt ?? l.airsAt) ? ` · change until ${airTime(Date.parse((l.locksAt ?? l.airsAt)!))}` : "";
      cards.push({ key: `lineup-done-${g.leagueId}`, title: "Your lineup is in", line: `${names.join(", ")}${until}${which}`, action: "Change", tab: "lineup", leagueId: g.leagueId });
    }
    const c = g.call;
    if (g.gameType === "weekly-calls" && c && c.open && c.of > 0 && c.made === c.of) {
      const until = c.airsAt ? ` · change until ${airTime(Date.parse(c.airsAt))}` : "";
      cards.push({ key: `calls-done-${g.leagueId}`, title: "Your calls are in", line: `Weekly Calls${until}${which}`, action: "Change", call: c.episode, leagueId: g.leagueId });
    }
    // Weekly Bingo has nothing to set before a show: its card is ready (the mock's rbGameJob), and ticks open at airtime.
    const b = g.bingo;
    if (g.gameType === "weekly-bingo" && b) {
      const line = b.open
        ? `${b.ticked ? `${b.ticked} ticked${b.lines ? ` · ${b.lines} ${b.lines === 1 ? "line" : "lines"}` : ""}` : "Tap squares as it happens"}${which}`
        : `Opens ${b.airsAt ? airTime(Date.parse(b.airsAt)) : "at airtime"} · tap squares as it happens${which}`;
      cards.push({ key: `bingo-${g.leagueId}`, title: `Your card for ${epName({ episode: "Episode", ep: "Episode", names }, b.episode, "short")}`, line, action: "Open my card", bingo: b.episode, leagueId: g.leagueId });
    }
    // A Prediction Sheet you've filled in (step A4 part 2): change it until it locks.
    const sh = g.sheet;
    if (g.gameType === "questions" && sh && sh.of > 0 && sh.answered === sh.of) {
      const until = sh.closesAt ? ` · change until ${airTime(Date.parse(sh.closesAt))}` : "";
      cards.push({ key: `sheet-done-${g.leagueId}`, title: "Your sheet is in", line: `${sh.of} ${sh.of === 1 ? "answer" : "answers"}${until}${which}`, action: "Change", sheet: { leagueId: g.leagueId, game: g.name }, leagueId: g.leagueId });
    }
    const p = g.pick;
    if (p && p.open && p.pick) {
      cards.push({
        key: `pick-done-${g.leagueId}`,
        title: `Survival Pool: ${castName(faceIn(g, p.pick), g) || "your pick"}`,
        line: `${p.streak ? `Streak ${p.streak} on the line` : "Your first right pick starts a streak"}${which}`,
        action: "Change",
        tab: "pool",
        leagueId: g.leagueId,
      });
    }
  }
  return cards;
}

export interface SheetTab {
  key: string;
  kind: MovesTab;
  label: string;
  /** The game it's for. */
  leagueId: string | null;
}

/** The sheet's tabs: the games you play here (by name, or by league when two share a game). */
export function sheetTabs(play: GameView[]): SheetTab[] {
  const tab = (g: GameView, kind: MovesTab): SheetTab => ({
    key: `${kind}:${g.leagueId}`,
    kind,
    leagueId: g.leagueId,
    label: ownName(g),
  });
  return [
    // (A game refusing your move, BACKLOG 47: knocked out, a race won, head to head's final played: nothing to set, so no tab.)
    ...play.filter((g) => g.gameType === "active-roster" && !g.blocked).map((g) => tab(g, "lineup")),
    ...play.filter((g) => g.gameType === "pickem" && !g.blocked).map((g) => tab(g, "pool")),
    // Weekly Calls' calls are Call it's sheet (calls.tsx), Weekly Bingo's cards the bingo sheet (bingo.tsx): neither is a tab here.
    // A game of questions is answered on its own screen (step A4 part 2).
    ...play.filter((g) => !["active-roster", "pickem", "weekly-calls", "weekly-bingo", "questions"].includes(g.gameType)).map((g) => tab(g, "outlast")),
  ];
}

/** The dock's one line: "1 open slot · no pick · 2 calls". */
export function dockWords(moves: Move[]): string {
  const words = moves.map((m) => {
    if (m.kind === "lineup") return m.captain ? "no captain" : m.needs?.length ? lineupDueWhy(m.needs) : plural(slotsOf(m), "open slot");
    if (m.kind === "pick") return "no pick";
    if (m.kind === "calls") return "your calls";
    if (m.kind === "questions") return "your sheet";
    if (m.kind === "pickup") return m.text.charAt(0).toLowerCase() + m.text.slice(1);
    if (m.kind === "draftStart") return "the draft to start";
    if (m.kind === "twist") return "a twist to choose";
    if (m.kind === "draftTurn") return "your draft turn";
    if (m.kind === "blindDraft") return m.draft === "auction" ? "your bids" : "draft picks";
    return m.text.charAt(0).toLowerCase() + m.text.slice(1);
  });
  const line = [...new Set(words)].join(" · ");
  return line.charAt(0).toUpperCase() + line.slice(1);
}

/** Which tab of the sheet a move opens. */
export function tabOf(m: Move | undefined): MovesTab {
  if (m?.kind === "pick") return "pool";
  return "lineup";
}

// ---- the sheet: one per show, opened from Tonight's cards, its Extras and the dock ----

let sheet: { open: boolean; tab: MovesTab; leagueId: string | null; only: boolean } = { open: false, tab: "lineup", leagueId: null, only: false };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Opens Your moves at a tab: that game's, when `leagueId` says which. */
export function openMoves(tab: MovesTab, leagueId: string | null = null, only = false) {
  sheet = { open: true, tab, leagueId, only };
  emit();
}

/** One game's move in a sheet of its own (show games slice 2; the mock's lineup and pick sheets): no other games' tabs, titled by the
 *  move ("Your lineup for Ep 9", the game and its lock under it), everything today's sheet has for that game inside. */
export function openMove(tab: MovesTab, leagueId: string) {
  openMoves(tab, leagueId, true);
}

// The moves run hears a moves sheet close through this (moves-run-store.tsx sets it when it loads), so this file imports no React
// component: the tests load it with jiti, which can't read the store's JSX (game-week.test.js).
let closedHook: ((which: "moves") => void) | null = null;
export function onMovesClosed(f: (which: "moves") => void) {
  closedHook = f;
}

export function closeMoves() {
  sheet = { ...sheet, open: false };
  emit();
  // A run's step closed (moves-run.tsx): saved, the next one; else the run ends.
  closedHook?.("moves");
}

const CLOSED = { open: false, tab: "lineup" as MovesTab, leagueId: null, only: false };

export function useMovesSheet() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => sheet,
    () => CLOSED
  );
}
