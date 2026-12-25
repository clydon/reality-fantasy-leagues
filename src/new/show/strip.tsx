"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, ChevronRight, Hourglass, Lock, Plus } from "lucide-react";
import { lockTime } from "../clock";
import type { Move } from "../data";
import { useNav } from "../nav";
import { paths } from "../routes";
import { draftRoomPage, draftSoonWords, draftWhen, startWords } from "./draft-words";
import type { ShowData } from "../screens/show-space";
import { epName, unbroken, yourTeam } from "@/lib/game/show-words";
import { sheetAsk } from "@/lib/game/glance";
import { dueTitle, missedMove } from "@/lib/game/due-words.js";
import { pickAsk } from "@/lib/game/move-words.js";
import { ownName } from "../games";
import { openCall } from "./calls";
import { castName, doneCards, faceIn, first, isRequired, moveCard, openMoves, tabOf, type MovesTab } from "./moves";
import { knownMark } from "../couch/where";
import type { GameView } from "../data";
import { Face } from "./parts";
import { Btn } from "../ui/parts";
import { BusyBits, useAction } from "../ui/busy";
import { Sheet } from "../ui/sheet";
import { openSheet } from "./questions";
import { openMovesList } from "./moves-list";
import { askWord, liveMoveDue, paceMove } from "./card-words";
import { catchingUpIn, hasPacePlate, movedIn, moveWordOf } from "./pace-plate";
import { showLabel } from "./react";
import { dueWords, moveWords, thenWords, type DueMove } from "./pick-words";
import { askGroups, verbed, dotColour, lockedInEpisode, nightGroups, nightLabel, useLockIn, windowEpisode, type NightGroup } from "./strip-night";
import { RunnerLine } from "../manage/jobs";
import { MomentVoteLine } from "../manage/moments";
import { runSteps, startRun } from "./moves-run-store";
import { Moved } from "./night";
import { standingOf, type Standing } from "./tonight/standing";
import { PlaceChip } from "../ui/place-chip";
import { Head } from "./replace/faces";

// The strip (the design round's step 3: docs/design-round/step3-tonight-spec.md, "Two parts every show tab shares"; Phase 0's
// decision 2): the show's one statement of what's yours to set, under the show bar in the same place on every tab but Chat. It
// replaces the dock and Tonight's carousel of move cards. Due: DESIGN.md's alert strip, a chyron tag and a white plate (the view's
// one yellow). All set, locked, or waiting on a reveal: the same shape on a night panel, no yellow. Nothing to set: no strip.
// A game at your own pace on an aired episode (pace-plate.tsx catchingUpIn) has its move for that episode here, from the game
// itself (the plate's Set step, folded in: "Before you reveal it"), and its reveal in the control. A game with a plate of its own
// (drafting together, picking your team, a waiver moment: hasPacePlate) says its move there, so it isn't counted here: a sport's, on its
// Tonight; a show's is its Games tab's card (docs/PLAN-tonight-a2.md part 3), so the strip says it and lands on the card.
// A draft that hasn't started (docs/design-round/draft-start-spec.md): whoever runs the game has it as their move ("Start the draft",
// due, first); everyone else sees it waiting, quiet with an hourglass ("Waiting for Riley to start the draft"), never "All set".

type Out = { name: string; photo: string | null };
export interface StripState {
  /** "soon": something's coming in a game here that isn't yours to do (a draft that hasn't started): quiet, an hourglass. */
  /** "clear": nothing here asks anything of you now. Never a tick, which says you've done it. */
  tone: "due" | "waits" | "set" | "locked" | "soon" | "clear";
  /** The episode it's for: "Ep 6". */
  tag: string;
  title: string;
  line: string | null;
  /** Where a tap goes when it isn't the lead move's own place: a game at your own pace's move. */
  open?: { tab: MovesTab; leagueId: string };
  /** Or a page: the draft room of a draft that hasn't started. */
  href?: string;
  /** A game's card on the Games tab, before anything else a tap would open. */
  card?: string;
  /** The move as an action, where the title says a state ("2 of 3 starting"): "Fill your Ep 11 lineup · 1 spot empty". For a button
   *  that offers the strip's move (the reveal's end, round e3f). */
  act?: string;
  /** The move alone, and what's due after it, for the Games tab, where the strip is open with its button (ToDo). */
  todo?: { verb: string; game: string; leagueId: string; /** What the open plate says over its button, where the strip's own line doesn't say which game. */ line?: string; rest: { verb: string; game: string }[]; out?: Out[] };
  /** Whoever it asks somebody new for, struck out beside the button on the Games tab (replace/faces.tsx). */
  out?: Out[];
  /** The plate's: by when what's on it is yours ("by 8 PM tonight"). */
  by?: string;
  /** Your own-pace catch-up, all set: a tap opens Your moves at that episode (the moves list is the next episode's). */
  paced?: boolean;
  /** Episode night (strip-night.ts): while your moves for an episode on now or aired stay open, you've locked in, or one locked at
   *  airtime is on: who you've got, game by game. */
  night?: { groups: NightGroup[]; episode: number; onAir: boolean; /** The episode by name ("Chiefs at Bills, Week 12"): epName. */ name?: string };
}

/**
 * Episode night (docs/design-round/strip-night-spec.md; look C, the user's pick): the strip while your moves stay open after
 * airtime; null outside it. The window: a live or own-pace game still takes your moves for an episode that's on, or aired, and you
 * haven't watched (GameView.late). In it the moves are open until you start watching; something missing is the yellow. Locked in
 * (GameView.watching: you said you're watching it), it's locked, with who you've got; so is an episode on air with no window (a
 * game locked at airtime, or by hand).
 */
function nightState(show: ShowData, open: Move[]): StripState | null {
  const up = show.upNext;
  const n = windowEpisode(show);
  const sid = show.header?.seasonId ?? "";
  // A move's own words, never split inside ("Pick who survives"); moves joined so a line breaks between them, the dot leading. A
  // pick names its game when another pick game is on for the episode (pickWords).
  const words = (ms: Move[]) => [...new Set(ms.map((m) => moveWords(show, m, moveCard(m, sid, false, false, show.words.episode, show.words.names).title)))].map((t) => t.replace(/ /g, "\u00a0"));
  const join = (xs: string[]) => xs.join(" ·\u00a0");
  const plain = !isSport(show);
  // You said you're watching it (Lock in, Your moves' question, or Watch along): locked in, in every game, by the server's lock.
  const watching = lockedInEpisode(show);
  if (n == null && watching != null) {
    const groups = nightGroups(show, watching, new Set()).map((g) => ({ ...g, locked: true, open: 0 }));
    if (!groups.length) return null;
    return { tone: "locked", tag: epName(show.words, watching, "tag"), ...(missedWords(show, watching, groups, "watching") ?? { title: "Locked in", line: "You're watching it" }), open: { tab: groups[0].tab, leagueId: groups[0].leagueId }, night: { groups, episode: watching, onAir: !!up?.live && up.number === watching, name: epName(show.words, watching, "long") } };
  }
  if (n != null && (!up || (up.live ? up.number === n : up.number > n))) {
    // The episode's own moves lead (they're the ones before you start watching); anything else due (a replacement owed) after them.
    const due = [...open].sort((a, b) => Number(!!b.late) - Number(!!a.late));
    const replace = due.filter((m) => m.kind === "pickup").map((m) => ({ leagueId: m.leagueId, drop: m.drop }));
    const groups = verbed(show, nightGroups(show, n, new Set(due.filter((m) => m.kind !== "pickup").map((m) => m.leagueId)), replace), due);
    groups.push(...askGroups(show, n, due).map((g) => ({ ...g, go: (push: (href: string) => void) => openAsk(show, g.leagueId, push) })));
    if (!groups.length && !due.length) return null;
    // The tag names the episode, so the title doesn't again (the critique: "Ep 6" five times in a view).
    const tag = epName(show.words, n, "tag");
    const night = { groups, episode: n, onAir: !!up?.live };
    const sheet = (g: NightGroup) => g.kind === "lineup" || g.kind === "pick";
    const lead = groups.find((g) => g.due && !g.locked && sheet(g)) ?? groups.find((g) => !g.locked && sheet(g)) ?? groups[0];
    const opens = lead && sheet(lead) ? { tab: lead.tab, leagueId: lead.leagueId } : undefined;
    if (due.length) {
      const late = due.filter((m) => m.late);
      // Only a move that isn't the episode's (a replacement owed): its own words and time, as the lead move always had.
      const todo = plain ? todoOf(show, due) : undefined;
      if (!late.length && plain) return { tone: "due", tag, todo, ...dueWords(show, dueMoves(show, due), { by: due[0].deadline ? lockTime(Date.parse(due[0].deadline)) : null }), night };
      if (!late.length) return { tone: "due", tag, title: join(words(due)), line: due[0].deadline ? `Due ${lockTime(Date.parse(due[0].deadline))}` : null, night };
      // A live game's window closes when the next one airs: said once that's within a day (on the night it's a week off).
      const cap = late.map((m) => (m.deadline ? Date.parse(m.deadline) : null)).find((d): d is number => d != null && d - Date.now() < 864e5);
      // The condition leads, the moves under it (the user, 2026-11-18: someone twenty minutes in reads that it isn't theirs). A
      // replacement keeps its own time: it isn't a before-you-watch move.
      const rest = due.filter((m) => !m.late).map((m) => `${words([m])[0]}${m.deadline ? ` by\u00a0${lockTime(Date.parse(m.deadline)).replace(/ /g, "\u00a0")}` : ""}`);
      // The faces show the moves (the dashed places), so the line counts what the badge counts, one line (the check). The count is
      // every move, the replacement's included, as Tonight's Before you watch counts them (BACKLOG 290: "1 to set \u00b7 Replace Carter"
      // read as if the replacement were the one); the replacement then says its own time.
      const line = join([`${late.length + rest.length}\u00a0to\u00a0set`, ...rest]);
      // As a button (the reveal's end, where the condition alone said nothing to do): the first of them, and how many more.
      const more = late.length + rest.length - 1;
      const act = `${tag} · ${words(late)[0].replace(/\u00a0/g, " ")}${more ? ` · ${more} more ${more === 1 ? "move" : "moves"}` : ""}`;
      return { tone: "due", tag, title: `Before you start watching${cap ? ` · locks ${lockTime(cap)}` : ""}`, act, line, todo, open: opens, night };
    }
    // Two games at different paces: the open one is named, the locked one has its padlock.
    const openKinds = [...new Set(groups.filter((g) => !g.locked && g.kind !== "replace").map((g) => g.kind))];
    const mixed = groups.some((g) => g.locked) && openKinds.length > 0;
    const noun = openKinds.length === 1 ? (openKinds[0] === "pick" ? "Your pick" : openKinds[0] === "ask" ? "Your sheet" : "Your lineup") : "Your moves";
    // Behind, and the next one's pick can't be made from here: said under the tick, so it isn't read as everything (the walk, 2026-12-23).
    // It waits for them (the game does), so no time and no tick: the yellow on the screen is Watch.
    const next = !up?.live && up && up.number > n ? (show.play ?? []).find((g) => g.yourRole && !g.over && !g.done && !g.ownPace && g.pick?.episode === n) : null;
    if (next) {
      const ask = pickAsk({ each: next.pick!.each, second: !!next.pick!.second, stays: true });
      return { tone: "waits", tag: epName(show.words, up!.number, "tag"), title: `Then ${ask.replace(/^./, (c) => c.toLowerCase())}`, line: `${ownName(next)} · waits till you've watched ${epName(show.words, n, "short")}`, href: paths.gamePage(sid, next.leagueId) };
    }
    return { tone: "set", tag, title: "All set", line: mixed ? `${noun} ${openKinds.length === 1 ? "locks" : "lock"} when you start watching; the rest locked at airtime` : "Locks when you start watching", open: opens, night };
  }
  // On air with no window: everything locked at its start (a game At airtime, or locked by hand). Who you've got stays on it.
  if (n == null && up?.live) {
    const groups = nightGroups(show, up.number, new Set()).filter((g) => g.locked);
    if (!groups.length) return null;
    return { tone: "locked", tag: epName(show.words, up.number, "tag"), ...(missedWords(show, up.number, groups) ?? { title: "Locked at airtime", line: null }), open: { tab: groups[0].tab, leagueId: groups[0].leagueId }, night: { groups, episode: up.number, onAir: true, name: epName(show.words, up.number, "long") } };
  }
  return null;
}

/**
 * A lineup game's next move, from this seat's own mark (round e3r, docs/design-round/e3r-spec.md §1; E3's review: "Locked for Ep 7"
 * while Ep 8's lineup and owed replacements waited, "All set" over a lineup that can't score). The move is the lineup still open for
 * this seat; the words follow from its state: short (someone on the bench could start), nobody left to start, replacements owed, or
 * set, with the starters named so a glance confirms it. Null when this game has no open lineup.
 */
export function lineupStrip(show: ShowData, g: GameView): StripState | null {
  const L = g.lineup;
  if (!L || L.locked || !L.roster.length || g.revealFirst || g.done) return null;
  const alive = L.roster.filter((id) => !faceIn(g, id)?.left);
  const can = Math.min(L.slots, alive.length);
  const owed = show.moves.filter((m) => m.kind === "pickup" && m.leagueId === g.leagueId);
  // Every replacement owed, by name, as the item says them ("Replace Mike, Kamilla and Dee": action-items.js waiverItems).
  const replace = owed[0]?.text ?? null;
  // Waivers for this game (the move's own link is the classic page's); as you go, the faces come up where you are (a due move's own sheet: useStripGo).
  const asYouGo = !!owed[0]?.asYouGo;
  const waivers = asYouGo ? undefined : `${paths.showPage(show.header?.seasonId ?? "", "waivers")}?game=${g.leagueId}`;
  const tag = epName(show.words, L.episode, "tag");
  const lineup = { tab: "lineup" as const, leagueId: g.leagueId };
  const until = g.ownPace || g.late?.episode === L.episode ? "Change it until you start watching" : (L.locksAt ?? L.airsAt) ? `Change it until ${lockTime(Date.parse((L.locksAt ?? L.airsAt)!))}` : "Change it until it airs";
  // An athlete by surname, a castaway by first name (BACKLOG 675: "Avery, Blake, Cameron start" on a sport's).
  const names = L.starters.map((id) => (isSport(show) ? castName(faceIn(g, id), g) : first(faceIn(g, id)?.name ?? ""))).filter(Boolean);
  if (can === 0) return { tone: "due", tag, title: replace ? `No one left to start · ${replace}` : "No one left to start", line: replace ? (isSport(show) ? "Claim replacements in Waivers" : "Choose who comes in") : null, href: owed.length ? waivers : undefined };
  if (L.starters.length < can) {
    const empty = can - L.starters.length;
    return { tone: "due", tag, title: `${L.starters.length} of ${L.slots} starting${replace ? ` · ${replace}` : ""}`, act: `Fill your ${epName(show.words, L.episode, "short")} lineup · ${empty} ${empty === 1 ? "spot" : "spots"} empty`, line: until, ...(replace ? {} : { open: lineup }) };
  }
  if (replace) return { tone: "due", tag, title: replace, out: outsOf(g, owed[0]), line: asYouGo ? owed[0].watch ? "Until you start watching" : owed[0].deadline ? `By ${lockTime(Date.parse(owed[0].deadline))}` : null : owed[0]?.deadline ? `${isSport(show) ? "Claims run" : "Choose by"} ${lockTime(Date.parse(owed[0].deadline))}` : isSport(show) ? "Pick who comes in" : "Choose who comes in", href: owed.length ? waivers : undefined };
  if (L.captainless) return { tone: "due", tag, title: "Pick a captain", line: until.replace(/^Change it until/, "Until"), open: lineup };
  // Done is said one way everywhere ("All set for Ep 6"); who starts is the quiet line, where this lineup is all there is to set.
  const alone = (show.play ?? []).filter((x) => x.yourRole && !x.over && !x.done && (x.lineup || x.pick || x.sheet || x.call)).length === 1;
  const set = { tone: "set" as const, tag, open: lineup };
  if (isSport(show)) return { ...set, title: names.length ? `${names.join(", ")} ${names.length === 1 ? "starts" : "start"}` : `All set for ${epName(show.words, L.episode, "short")}`, line: until };
  return { ...set, title: `All set for ${epName(show.words, L.episode, "short")}`, line: alone && names.length ? `${names.join(", ")} ${names.length === 1 ? "starts" : "start"}` : until.replace(/^Change it/, "Change anything") };
}

/** How many moves are left past the ones named, of what (BACKLOG 623: "3 more" said nothing): on a show, after the lock on the second line
 *  ("Due Tue 8:00 PM · 1 more move"), so the title stays whole on one; a sport's stays in its title, as it was. */
const isSport = (show: ShowData) => show.header?.show.kind === "sport";
/** The due moves as dueWords reads them: each by its card's title. */
const dueMoves = (show: ShowData, ms: Move[]): DueMove[] => ms.map((m) => ({ ...m, title: moveCard(m, show.header?.seasonId ?? "", false, false, show.words.episode, show.words.names).title }));
const moreIn = (show: ShowData, k: number) => (k > 0 && isSport(show) ? ` · ${k} more` : "");
const moreLine = (show: ShowData, line: string | null, k: number) => (k > 0 && !isSport(show) ? [line, `${k} more ${k === 1 ? "move" : "moves"}`].filter(Boolean).join(" · ") : line);

/** Everybody a move asks somebody new for, as their photos. */
const outsOf = (g: GameView | undefined, m: Move | undefined): Out[] | undefined => {
  const out = g ? (m?.drops ?? []).flatMap((id) => faceIn(g, id) ?? []).map((c) => ({ name: c.name, photo: c.photo })) : [];
  return out.length ? out : undefined;
};
/** A show's due moves as the open strip says them: the first by its verb, then each after it with its game. */
function todoOf(show: ShowData, ms: Move[]): StripState["todo"] {
  const all = dueMoves(show, ms);
  const lead = all.find((m) => m.kind === "draftTurn") ?? all[0];
  const [first, ...rest] = restOf(show, [ms[all.indexOf(lead)], ...ms.filter((_, i) => all[i] !== lead)]);
  return { ...first, leagueId: lead.leagueId, rest, out: outsOf(show.play?.find((x) => x.leagueId === lead.leagueId), ms[all.indexOf(lead)]) };
}
/** Due moves, each by its verb and its game. */
const restOf = (show: ShowData, ms: Move[]) => dueMoves(show, ms).map((m) => ({ verb: dueTitle(m.title), game: ownName(show.games.find((g) => g.leagueId === m.leagueId) ?? { name: "", gameName: "" }) }));
/** What a game at your own pace asks of you for the episode you're on, in Home's words for it where Home has it. */
function paceSay(show: ShowData, g: GameView): { verb: string; game: string } {
  const m = show.moves.find((x) => x.leagueId === g.leagueId && isRequired(x) && x.kind !== "pickup");
  if (m) return restOf(show, [m])[0];
  const w = moveWordOf(g);
  return { verb: w === "bets" ? "Place your bets" : w === "answers" ? (sheetAsk(g.sheet, g.sheet?.of ?? 0, g.sheet?.answered ?? 0) ?? "Answer your questions") : w === "calls" ? "Make your calls" : g.lineup && !g.pick ? "Set your lineup" : "Pick who stays", game: ownName(g) };
}

/** A night closed to you with nothing of yours in: what happened, which game, and what's next. No blame, and nothing to tap that can't be done. */
export function missedWords(show: ShowData, n: number, groups: NightGroup[], by: "air" | "watching" = "air"): { title: string; line: string } | null {
  const missed = groups.filter(missedIn);
  if (!missed.length) return null;
  const ep = epName(show.words, n, "short");
  const end = show.header?.episodeCount;
  const kind = missed.every((g) => g.kind === "pick") ? "pick" : "lineup";
  const said = missedMove({ kind, ep, name: missed.length > 1 ? "They" : missed[0].name, by, last: !!end && n >= end });
  return missed.length > 1 ? { title: `Nothing went in for ${missed.length} games`, line: said.line } : said;
}

/** Whether revealing episode `n` would lock a move of yours still to make: one for it open until you've watched it (a late one, somebody to replace, or a
 *  seat's at its own pace), or a game at your own pace waiting on its draft, its teams or its replacements. */
export const locksUnset = (show: ShowData, n: number): boolean =>
  show.moves.some((m) => isRequired(m) && (!!m.late || !!m.watch) && (m.episode ?? n) <= n) ||
  (show.play ?? []).some((g) => !!g.yourRole && ((catchingUpIn(g) && !movedIn(g) && g.catchUp!.week <= n) || !!paceMove(g, String, { draftHref: "", waiversHref: "" })?.due));

/** What the strip says, or null for no strip. Pure: the show as Tonight reads it. */
export function stripState(show: ShowData): StripState | null {
  if (show.readOnly || !show.games.some((g) => g.yourRole)) return null;
  // The season's over for you in every game you play (you've watched its end): nothing is yours to set, so no strip (E3's review:
  // after the finale it still offered "Locked for Ep 13").
  const playing = (show.play ?? []).filter((g) => g.yourRole);
  if (playing.length && playing.every((g) => g.over)) return null;
  const mark = knownMark(show);
  const up = show.upNext;
  const ep = show.words.ep;
  const paced = new Set((show.play ?? []).filter(hasPacePlate).map((g) => g.leagueId));
  const behind = (show.play ?? []).filter((g) => catchingUpIn(g) && !paced.has(g.leagueId));
  for (const g of behind) paced.add(g.leagueId);
  const open = show.moves.filter((m) => isRequired(m) && !paced.has(m.leagueId));
  const night = nightState(show, open);
  // A draft of yours that hasn't started is never "All set": you have no team yet (docs/design-round/draft-start-spec.md; E2's review
  // found the episode's "All set" said first in 18 kinds of game). It speaks instead, below.
  const draftFirst = open.some((m) => m.kind === "draftStart") || (show.play ?? []).some((g) => !g.over && !!g.draftSoon && !g.draftSoon.waits && !!g.yourRole);
  // A sport's lineup that needs you, whatever week your mark is on (rule 2; lane 6 part 57): Home's own words and rule.
  const needs = show.moves.find((m) => m.kind === "lineup" && !!m.needs?.length);
  if (needs) {
    const c = moveCard(needs, show.header?.seasonId ?? "", false, false, show.words.episode, show.words.names);
    const more = open.filter((m) => m !== needs).length;
    return { tone: "due", tag: "Lineup", title: `${c.title}${more ? ` · ${more} more` : ""}`, line: c.line, open: { tab: "lineup", leagueId: needs.leagueId } };
  }
  // A draft together, a team to pick, waivers everyone's here for: nothing of that game plays until it's done, so it leads.
  const page = (g: GameView) => `${paths.show(show.header?.seasonId ?? "", "games")}?game=${g.leagueId}`;
  const paceDue = isSport(show)
    ? []
    : (show.play ?? []).flatMap((g) => {
        const m = g.yourRole ? paceMove(g, (k) => epName({ ...show.words, ep: show.words.episode }, k, "short"), { draftHref: page(g), waiversHref: page(g), own: yourTeam(show.words) }) : null;
        return m?.due ? [{ g, m }] : [];
      });
  // Behind in a game played together, your week locked and a later lineup still open (E3, BACKLOG 448): its deadline, to the game page
  // (its row asks before showing who's still in). Never straight to the lineup: that would give away who went home.
  const ahead = (show.play ?? []).find((g) => g.ahead && !g.over);
  // Never over a live game's own due move: that one locks, and your own pace waits for you. It's counted there instead ("1 more move").
  const aheadDue = !!ahead?.ahead && (!!ahead.lineup || !!ahead.pick) && !ahead.ahead.has;
  const watched = up?.live && mark != null && mark >= up.number;
  const moves = open.map((m) => ({ late: !!m.late, waits: show.play?.find((g) => g.leagueId === m.leagueId)?.revealFirst != null }));
  const liveDue = aheadDue || liveMoveDue(night && !(draftFirst && night.tone === "set") ? night.tone : null, !!up?.live && !watched, moves);
  if (paceDue.length && !liveDue) {
    const { g, m } = paceDue[0];
    return { tone: "due", tag: m.kind === "pace-draft" ? "Draft" : "Team", title: m.title, line: moreLine(show, g.name, paceDue.length - 1), card: page(g) };
  }
  // Before the episode night's strip when that only says your own (locked) week is all set or locked: the open deadline is the news.
  if (ahead?.ahead && (!night || night.tone !== "due")) {
    const a = ahead.ahead;
    // A pool's pick the same way (E3's pool, the user 2026-12-09): nothing set is a miss, so it's due.
    const isPick = !ahead.lineup && !!ahead.pick;
    const what = isPick ? "pick" : "lineup";
    return { tone: a.has ? "soon" : "due", tag: epName(show.words, a.episode, "tag"), title: `${epName(show.words, a.episode, "short")} ${what} · locks ${a.locksAt ? lockTime(Date.parse(a.locksAt)) : "when it airs"}`, line: isPick ? (a.has ? "Your pick is in" : "No pick yet") : a.has ? "Your lineup carries over" : "Nothing set yet", href: paths.gamePage(show.header?.seasonId ?? "", ahead.leagueId) };
  }
  if (night && !(draftFirst && night.tone === "set")) return night;
  // Your own-pace games' moves for the episode you're on: before anything due live (it's what you play next), soonest episode first; for one episode, in the
  // order a run of them goes (moves-run-store.ts), which is Home's and the list's under it: the plate opened the pool while the first dot was another game's.
  const nth = ((order) => (g: GameView) => ((i) => (i < 0 ? Infinity : i))(order.indexOf(g.leagueId)))(runSteps(show).map((s) => s.leagueId));
  // Somebody of yours is out in one of them: first, as Home's list has it. (Two games at your own pace said "All set": the bench had filled the lineup, so
  // only this says there's a place to fill; and an Outlast, which asks nothing an episode, said nothing. One lineup by itself says it below: lineupStrip.)
  const picks = show.moves.filter((m) => m.kind === "pickup" && behind.some((g) => g.leagueId === m.leagueId));
  if (picks.length && !(behind.length === 1 && behind[0].lineup && !behind[0].pick && !open.length && !paceDue.length)) {
    const g = behind.find((x) => x.leagueId === picks[0].leagueId)!;
    const unset = behind.filter((x) => !movedIn(x));
    const [say, ...others] = restOf(show, picks);
    return {
      tone: "due",
      tag: epName(show.words, g.catchUp!.week, "tag"),
      title: say.verb,
      line: moreLine(show, "Until you start watching", others.length + unset.length + open.length + paceDue.length),
      todo: {
        ...say,
        leagueId: g.leagueId,
        out: outsOf(g, picks[0]),
        ...(playing.filter((x) => !x.over).length > 1 ? { line: `${say.game} · until you start watching` } : {}),
        rest: [...others, ...unset.map((x) => paceSay(show, x)), ...restOf(show, open), ...paceDue.map((x) => ({ verb: dueTitle(x.m.title), game: ownName(x.g) }))],
      },
    };
  }
  const mine = behind.filter((g) => !movedIn(g)).sort((a, b) => a.catchUp!.week - b.catchUp!.week || (nth(a) === nth(b) ? 0 : nth(a) - nth(b)));
  // A seat behind has its own week's move even while a later episode airs (E3: the Fan at Ep 5 read "Locked for Ep 7").
  if (mine.length) {
    const g = mine[0];
    // A lineup's own forms, as everyone's strip (round e3r check: "Set your lineup" read as not set whatever it was).
    const own = g.lineup && !g.pick && mine.length === 1 && !open.length ? lineupStrip(show, g) : null;
    if (own) return { ...own, line: own.line ?? null };
    const lineup = !!g.lineup && !g.pick;
    const more = mine.length + open.length + paceDue.length - 1;
    // A game of questions' move (round e3b, the reveal: its bets or answers, seen since movedIn reads its sheet), in its own words: its
    // sheet over the screen you're on, in a moves run (never the game page beside its Reveal: the user, 2026-12-19).
    const sheetMove = ["bets", "answers", "calls"].includes(moveWordOf(g) ?? "");
    const say = paceSay(show, g);
    return {
      tone: "due",
      tag: epName(show.words, g.catchUp!.week, "tag"),
      title: `${say.verb}${moreIn(show, more)}`,
      // Open, on the Games tab: which game, and what follows it (it said "Pick who stays, until you start watching" with four due, and no name).
      ...(isSport(show) ? {} : { todo: { ...say, leagueId: g.leagueId, ...(playing.filter((x) => !x.over).length > 1 ? { line: `${say.game} · until you start watching` } : {}), rest: [...mine.slice(1).map((x) => paceSay(show, x)), ...restOf(show, open), ...paceDue.map((x) => ({ verb: dueTitle(x.m.title), game: ownName(x.g) }))] } }),
      // One lock phrase everywhere (round e3r §8): revealing it is starting to watch it.
      line: moreLine(show, "Until you start watching", more),
      ...(sheetMove ? {} : { open: { tab: lineup ? "lineup" : "pool", leagueId: g.leagueId } }),
    };
  }
  const n = open[0]?.episode ?? up?.number ?? null;
  const tag = n != null ? epName(show.words, n, "tag") : "Your move";
  // On air with nothing of yours drawn for it (no window, no lineup or pick). "Scores stay hidden until you reveal" left the strip
  // (decisions.md, 2026-11-18): no scores exist while it's on, and the progress control says what's waiting once they do.
  // Mid-episode (it's on, and you haven't watched it): locked for it. Once you've watched it (`watched`), your next move leads instead.
  // One lineup game and nothing else of yours due: its own next move, from your mark (lineupStrip).
  const lineups = playing.filter((g) => !g.over && g.lineup && g.gameType === "active-roster");
  const othersDue = open.filter((m) => !(m.kind === "lineup" || m.kind === "pickup") || !lineups.some((g) => g.leagueId === m.leagueId));
  if (lineups.length === 1 && !othersDue.length && !draftFirst && (!up?.live || watched)) {
    const s = lineupStrip(show, lineups[0]);
    if (s) return s.tone === "due" ? { ...s, line: moreLine(show, s.line, paceDue.length) } : s;
  }
  // Further back than one behind, and the episode that's on or just aired is still open to you once you've watched the one before it
  // (game-view.ts `lateNext`): with nothing in for it, that's what's said, never "Locked" or "All set" (the due check, 2026-12-23).
  const later = playing.find((g) => !g.over && !g.done && g.lateNext && !g.lateNext.has && (g.lineup || g.pick));
  if (later?.lateNext && !open.length) {
    const at = later.lateNext;
    return { tone: "waits", tag: epName(show.words, at.episode, "tag"), title: later.lineup ? `Your ${epName(show.words, at.episode, "short")} lineup is still open` : `Your ${epName(show.words, at.episode, "short")} pick is still open`, line: `Once you've watched ${epName(show.words, at.after, "short")}` };
  }
  if (up?.live && !watched && !open.some((m) => m.late)) {
    const g = lineups.find((x) => x.lineup?.episode === up.number) ?? lineups[0];
    return { tone: "locked", tag: epName(show.words, up.number, "tag"), title: `Locked for ${epName(show.words, up.number, "short")}`, line: null, ...(g ? { open: { tab: "lineup" as const, leagueId: g.leagueId } } : {}) };
  }
  // A draft that waits for you to start it: nobody else can pick until you do, so it leads, whatever else is due (the draft spec).
  const start = open.find((m) => m.kind === "draftStart");
  if (start) {
    const more = new Set(open.filter((m) => m !== start).map((m) => m.kind + m.leagueId)).size + paceDue.length;
    const twin = open.filter((m) => m.kind === "draftStart").length > 1;
    // A time set after the game's first episode airs: move it (or start it now), the same yellow.
    const late = start.draftLate && start.episode != null;
    return {
      tone: "due",
      tag: "Draft",
      title: `${late ? `Move the draft before ${epName(show.words, start.episode!, "short")}` : startWords(start.draft).title}${moreIn(show, more)}`,
      line: moreLine(show, `${late ? "It's set for after it airs" : startWords(start.draft).line}${twin ? ` · ${start.leagueName}` : ""}`, more),
    };
  }
  if (open.length) {
    // A draft turn is due now, not at a lock: it leads, and the line says so (step 6's check).
    const turn = open.some((m) => m.kind === "draftTurn");
    // Each title kept whole across a line break, unless it is too long to fit one (lane 3 part 2: "Best Ball Bash: replace Aaliyah and
    // Alexis" ran under the chevron, clipped).
    const titles = [...new Set([...open].sort((x, y) => Number(y.kind === "draftTurn") - Number(x.kind === "draftTurn")).map((m) => moveWords(show, m, moveCard(m, show.header?.seasonId ?? "", false, false, show.words.episode, show.words.names).title)))].map((t) => (t.length > 24 ? t : t.replace(/ /g, " ")));
    // Two titles only while they fit two lines at 390 (lane 3 part 5: "Best Ball Bash: replace Carter · Couch Cup: replace Carter · 2
    // more" ran to three); else the first and how many more.
    const two = titles.length > 1 && titles.slice(0, 2).join(" · ").length <= 44 ? 2 : 1;
    const rest = titles.length - two;
    const title = titles.slice(0, two).join(" · ") + (rest > 0 && isSport(show) ? ` · ${rest} more` : "");
    const dues = open.map((m) => (m.deadline ? Date.parse(m.deadline) : null)).filter((d): d is number => d != null);
    const first = dues.length ? Math.min(...dues) : up?.airAt ? Date.parse(up.airAt) : null;
    // A move for an episode already out (a claim after Ep 5) is tagged by its deadline's day, as Home's plate tags it (lane 3 part 5:
    // Home's "TUE" and Tonight's "EP 5" for one deadline).
    const dayTag = n != null && up && n !== up.number && dues.length ? new Date(Math.min(...dues)).toLocaleDateString("en-US", { weekday: "short" }) : null;
    // A due move whose game waits on results you haven't revealed comes after the reveal (the control holds it, and the yellow).
    const waitsOn = open.map((m) => (m.late ? null : (show.play?.find((g) => g.leagueId === m.leagueId)?.revealFirst ?? null))).find((x) => x != null) ?? null;
    if (!isSport(show)) {
      const lead = open.find((m) => m.kind === "draftTurn") ?? open[0];
      const own = lead.kind !== "pickup" && !!show.play?.find((g) => g.leagueId === lead.leagueId)?.ownPace;
      const at = lead.deadline ? Date.parse(lead.deadline) : lead.kind === "pickup" ? null : up?.airAt ? Date.parse(up.airAt) : null;
      // (Not until the games have loaded: before that a game's pace isn't known, as below.)
      const paceMoves: DueMove[] = paceDue.map(({ g, m }) => ({ kind: "draft", leagueId: g.leagueId, title: m.title }));
      const words = dueWords(show, [...dueMoves(show, open), ...paceMoves], { by: at != null && show.play != null ? lockTime(at) : null, own, after: waitsOn != null ? epName(show.words, waitsOn, "short") : null });
      return { tone: waitsOn != null ? "waits" : "due", tag: dayTag ?? tag, todo: todoOf(show, open), ...words };
    }
    if (waitsOn != null) return { tone: "waits", tag: dayTag ?? tag, title, line: moreLine(show, `After you reveal ${epName(show.words, waitsOn, "short")}`, rest) };
    const lockWord = open.some((m) => m.kind === "pickup") ? "due" : open.length > 1 ? "first locks" : "locks";
    // One lock, one form (round e3r §8; e3p's "words agree" check): the time, even at airtime ("Locks when it airs" beside the sheet's
    // "Locks Wed 8:19 AM" was two forms of one instant).
    // At your own pace a move waits until you start watching, never airtime (E3's Survival pool: "Pick who survives · Locks when it
    // airs" beside a sheet saying "until you start watching").
    const own = lockWord !== "due" && open.every((m) => show.play?.find((g) => g.leagueId === m.leagueId)?.ownPace);
    // Not until the games have loaded: before that a game's pace isn't known (E3: own pace's strip said "Locks when it airs" on its
    // first paint).
    const line = first == null || show.play == null ? null : own ? (open.length > 1 ? "Lock when you start watching" : "Locks when you start watching") : `${lockWord[0].toUpperCase()}${lockWord.slice(1)} ${lockTime(first)}`;
    return { tone: "due", tag: dayTag ?? tag, title, line: moreLine(show, turn ? "Your pick now" : line, rest) };
  }
  // A draft that hasn't started in a game here, and nothing of yours due: who it waits for, or when it starts (never "All set": you
  // have no team yet). Not one that can't open yet (a later stage's, waiting on the results before it: its game's page says when).
  // At your own pace too: a draft is together first, before anyone's pace (E2's review: "All set" with no team).
  const soon = (show.play ?? []).find((g) => !g.over && g.draftSoon && !g.draftSoon.waits && g.yourRole);
  if (soon?.draftSoon) {
    const seasonId = show.header?.seasonId ?? "";
    const w = draftSoonWords(soon.draftSoon, soon.yourRole === "commissioner", (iso) => draftWhen(iso), ep);
    return { tone: w.due ? "due" : "soon", tag: "Draft", title: w.title, line: w.line, href: w.backstage ? paths.backstage(seasonId) : `${paths.showPage(seasonId, draftRoomPage(soon.draftSoon.kind))}?game=${soon.leagueId}` };
  }
  // Every own-pace move in for the episode you're on: all set until you reveal it.
  if (behind.length) {
    const w = Math.min(...behind.map((g) => g.catchUp!.week));
    if (behind.some((g) => g.pick || g.lineup)) return { tone: "set", tag: epName(show.words, w, "tag"), title: `All set for ${epName(show.words, w, "short")}`, line: "Change it until you start watching", paced: true };
  }
  // A game you can't score in any more (round e3p's pool; lane 7 part 12: a cut, a head to head's playoffs) has nothing to set: no "All
  // set" for it.
  const others = (show.play ?? []).filter((g) => !paced.has(g.leagueId) && !g.done);
  if (!up || !others.length || others.every((g) => g.over)) return null;
  // The finale's eve, a call this seat can't make yet (it opens once you've seen the episode before the finale): said, never "All set"
  // (round e3o: the strict Fan, two behind, read "All set for Ep 13" with Outlast's +3 call still ahead of it).
  // (show-space's episodesOf, inline: show-space imports this file.)
  const E = show.header?.episodeCount ?? show.latestAired;
  for (const g of others) {
    const q = g.page.questions.find((x) => x.lock === "finale" && x.section === "once");
    if (!q || g.over || up.number !== E || g.cast.some((c) => c.won) || (g.sheet && g.sheet.of > 0) || g.through >= E - 1) continue;
    return { tone: "waits", tag: epName(show.words, up.number, "tag"), title: `${q.ask} · +${q.points ?? 0}`, line: `Opens once you've seen ${epName(show.words, E - 1, "short")}${g.ownPace ? "" : ", before the finale airs"}` };
  }
  // (A bingo card is ready by itself: having one isn't a move made.)
  const done = doneCards(others, show.words.names).filter((c) => c.bingo == null);
  // Nothing made and nothing asked (an Outlast team, best ball, a season's calls long in): that's the answer, and never a tick.
  if (!done.length) {
    // A lineup or a pick game between episodes: the next one's opens with the last one's results.
    // (The pick before the lineup: last week's lineup stands in by itself, a pick never does.)
    const to = (g: GameView) => !g.over && ((g.lineup ?? g.pick)?.episode ?? Infinity) < up.number;
    const next = others.find((g) => to(g) && g.pick) ?? others.find(to);
    const clear = { tone: "clear" as const, tag: epName(show.words, up.number, "tag") };
    return next
      ? { ...clear, title: "Nothing to do yet", line: `Your ${epName(show.words, up.number, "short")} ${next.lineup ? "lineup" : "pick"} opens after ${epName(show.words, up.number - 1, "short")}'s results` }
      : { ...clear, title: `Nothing to do before ${epName(show.words, up.number, "short")}`, line: null };
  }
  // The air time is the control's: the strip says until when in words (R1: each fact once).
  // At your own pace a move waits until you start watching, never airtime (E3, BACKLOG 448).
  // Playing together, the lock in its one form (round e3r §8; e3p's "words agree" check: "until it airs" beside "Locks Wed 8:19 AM").
  const line = others.every((g) => g.ownPace) ? "Change anything until you start watching" : up.airAt ? `Change anything until ${lockTime(Date.parse(up.airAt))}` : "Change anything until it airs";
  return { tone: "set", tag: epName(show.words, up.number, "tag"), title: `All set for ${epName(show.words, up.number, "short")}`, line };
}

/** The strip, and under it a runner's job when there's one (Settings Round 3b: manage/jobs.tsx RunnerLine, quiet, never a second
 *  yellow). `jobs={false}`: a show's Tonight says them under the one action, so watching the next episode and having seen it stay in the
 *  first view (partway-spec.md). */
export function MovesStrip({ show, tab, night = true, jobs = true }: { show: ShowData; tab?: string; night?: boolean; jobs?: boolean }) {
  return (
    <>
      <PlayerStrip show={show} tab={tab} night={night} />
      {jobs && (
        // (On the Games tab the plate's on the page's own edges, and so is what's under it.)
        <div className={tab === "games" ? "px-1" : undefined}>
          <RunnerJobs show={show} />
        </div>
      )}
    </>
  );
}

/** What whoever runs a game here has to do, quiet. */
export const RunnerJobs = ({ show }: { show: ShowData }) => (
  <>
    <MomentVoteLine show={show} />
    <RunnerLine show={show} />
  </>
);

/** Opens what a game asks you to answer, over the screen you're on: its sheet, the week's calls; a twist, its game's page. */
export function openAsk(show: ShowData, leagueId: string, push: (href: string) => void) {
  const seasonId = show.header?.seasonId ?? "";
  const m = show.moves.find((x) => x.leagueId === leagueId && ["questions", "calls", "twist"].includes(x.kind));
  const g = (show.play ?? []).find((x) => x.leagueId === leagueId);
  if (m ? m.kind === "questions" : g?.sheet) return openSheet({ seasonId, leagueId, episode: null, game: m?.leagueName ?? g!.name });
  if (m ? m.kind === "calls" : g?.call) return openCall({ seasonId, couchId: show.couch?.id ?? null, episode: m?.episode ?? g?.call?.episode ?? show.upNext?.number ?? 1, label: showLabel(show), solo: show.solo });
  push(paths.gamePage(seasonId, leagueId));
}

/** What a tap on the strip does, for anything that offers the strip's move (the reveal's last beat, round e3f): one way in. */
export function useStripGo(show: ShowData): (s: StripState) => void {
  const nav = useNav();
  return (s: StripState) => {
    const seasonId = show.header?.seasonId ?? "";
    if (s.card) return nav.push(s.card);
    const open = show.moves.filter(isRequired);
    const lead = open[0];
    const href = lead ? (moveCard(lead, seasonId, false).href ?? null) : null;
    // Your turn in a draft leads what's due, and it's a page of its own with others waiting on it: straight there, never a list with it in.
    const turn = open.find((m) => m.kind === "draftTurn");
    if (turn && s.tone === "due" && s.tag !== "Draft" && (s.todo ? s.todo.leagueId === turn.leagueId : isSport(show) && !s.open && !s.href)) return nav.push(moveCard(turn, seasonId, false).href!);
    // A due move opens its own sheet, and every other due move follows it, back where you were at the end (moves-run.tsx; the user,
    // 2026-12-19: saving landed on the game page beside its Reveal). A draft's and an episode night's plates keep their own ways in.
    if (show.header?.show.kind !== "sport" && s.tone === "due" && (!s.night || !!s.todo) && s.tag !== "Draft" && ((s.todo && startRun(show, s.todo.leagueId)) || (s.open && startRun(show, s.open.leagueId)) || (!s.todo && startRun(show)))) return;
    // Every move as a sheet (game-glance.md, "The edits"; show-games-build.md, slice 2): the strip opens one sheet, everything due
    // before the next episode and then what's set, each row opening its own editor. An episode night's window, own-pace catch-up (its
    // own episode's move), a draft and a page of its own keep their direct way in.
    if (show.header?.show.kind !== "sport" && !s.night && !s.open && !s.href && !s.paced && s.tag !== "Draft" && (s.tone === "due" || s.tone === "set")) return openMovesList();
    // A lineup's own sheet, titled by it ("Your lineup for Ep 8"), when the strip names that one move.
    if (s.open) return openMoves(s.open.tab, s.open.leagueId, s.open.tab === "lineup");
    if (s.href) return nav.push(s.href);
    if (s.tone === "due" && href) return nav.push(href);
    if (s.tone === "due" && lead?.kind === "calls" && show.header) return openCall({ seasonId, couchId: show.couch?.id ?? null, episode: lead.episode ?? show.upNext?.number ?? 1, label: showLabel(show), solo: show.solo });
    if (s.tone === "due" && lead?.kind === "questions" && show.header) return openSheet({ seasonId, leagueId: lead.leagueId, episode: null, game: lead.leagueName });
    openMoves(tabOf(lead), lead?.leagueId ?? null);
  };
}

function PlayerStrip({ show, tab, night }: { show: ShowData; tab?: string; night: boolean }) {
  const s = stripState(show);
  const stripGo = useStripGo(show);
  // The moment it's all set (the user's B3, 2026-11-15: "you're all set" as a moment, not a bar that vanishes): when the last due
  // move is saved, the tag's yellow drains once and the tick settles in (new.css .nd-settle; none under reduced motion).
  const was = useRef(s?.tone);
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const before = was.current;
    was.current = s?.tone;
    if (before !== "due" || s?.tone !== "set") return;
    setSettled(true);
    const id = setTimeout(() => setSettled(false), 1400);
    return () => clearTimeout(id);
  }, [s?.tone]);
  // Tonight's Start card (start-card.tsx) has the night's games and their locks: the episode's strip would say them twice.
  // Only a draft's (no episode of its own) stays under the card.
  if (!s || (!night && s.tag !== "Draft")) return null;
  const seasonId = show.header?.seasonId ?? "";
  const go = () => stripGo(s);
  const due = s.tone === "due";
  // On Tonight in the window: the plate, a row a game (every other tab keeps the one-line strip).
  if (s.night && tab === "tonight" && s.tone !== "locked") return <NightPlate show={show} s={s} settled={settled} seasonId={seasonId} />;
  if (due && tab === "games" && !isSport(show)) return <ToDo s={s} go={go} />;
  // The faces row while it fits (three games: past that the line's count says it), and not on the Games tab, whose cards show who
  // you've got (the user, 2026-11-18: keep the vertical real estate in check).
  const faces = s.night && s.night.groups.length <= 3 && tab !== "games" ? s.night.groups : null;
  return (
    <section className={`${tab === "games" ? "px-4" : "px-3"} pt-3 ${settled ? "nd-settle" : ""}`} data-strip={s.tone} data-strip-settled={settled || undefined}>
      <button
        type="button"
        onClick={go}
        aria-label={faces ? nightLabel(s.tag, s.title, faces, s.line) : undefined}
        className={`nd-press flex min-h-[58px] w-full items-stretch overflow-hidden rounded-[3px] text-left ${due ? "bg-plate text-plate-foreground shadow-plate" : "bg-card text-foreground outline-1 -outline-offset-1 outline-border"}`}
      >
        <StripTag s={s} />
        <span className="flex min-w-0 flex-1 flex-col justify-center gap-[3px] py-2 pl-5 pr-1">
          <b data-strip-title className="text-row font-bold leading-tight">
            {unbroken(s.title)}
          </b>
          {s.line && <small className={`text-body-small leading-tight ${due ? "text-plate-muted" : "text-muted-foreground"}`}>{unbroken(s.line)}</small>}
          {faces && <NightFaces groups={faces} plate={due} locks={s.tone !== "locked"} />}
        </span>
        <span className="grid flex-none place-items-center px-2.5">
          <ChevronRight className={`size-5 ${due ? "" : "text-muted-foreground"}`} aria-hidden />
        </span>
      </button>
    </section>
  );
}

/** The strip on the Games tab while something's due (docs/design-round/games-due-spec.md, "To do"): the same plate in the same place, open. Which
 *  game and by when, then one button that says the move and opens it, then what follows it. The yellow is the button's, so the tag is quiet. */
function ToDo({ s, go }: { s: StripState; go: () => void }) {
  const verb = s.todo?.verb ?? s.title.replace(/ · \d+ more moves?$/, "");
  const then = thenWords(s.todo?.rest ?? []);
  const out = s.todo ? s.todo.out : s.out;
  // A move that waits for you to start watching has its count in the line: the button and what follows say that.
  const cap = / · locks (.*)$/.exec(s.title)?.[1].replace(/ /g, " ");
  const line = s.todo?.line ?? (s.night && s.todo ? [s.todo.game, `before you watch ${s.night.name ?? s.tag}${cap ? `, by ${cap}` : ""}`].filter(Boolean).join(" · ") : s.line?.replace(/ · \d+ more moves?$/, ""));
  return (
    <section className="px-4 pt-3" data-strip="due" data-todo>
      <div className="overflow-hidden rounded-[3px] bg-plate pb-3 text-plate-foreground shadow-plate">
        <div className="flex min-h-[44px] items-stretch">
          <StripTag s={s} quiet />
          <span className="flex min-w-0 flex-1 items-center py-2 pl-5 pr-3">
            <span data-strip-title className="type-row min-w-0 text-pretty leading-tight">
              {unbroken(line || s.title)}
            </span>
          </span>
        </div>
        <div className="px-3 pt-2.5">
          <div className="flex items-center gap-2.5">
            {out && (
              <span data-todo-out={out.length} className="flex flex-none gap-1.5" aria-hidden>
                {out.map((c) => (
                  <Head key={c.name} who={c} size={out.length > 2 ? 38 : 52} out />
                ))}
              </span>
            )}
            <Btn tone="must" wide data-todo-go className="min-w-0 flex-1" onClick={go}>
              {unbroken(verb)}
            </Btn>
          </div>
          {then && <p data-todo-then className="mt-2.5 text-pretty text-body-small text-plate-muted">{unbroken(then)}</p>}
        </div>
      </div>
    </section>
  );
}

/** The strip's angled tag: the episode, with a tick when it's all set and a padlock when it's locked. */
function StripTag({ s, quiet = false, plain = false }: { s: StripState; quiet?: boolean; /** Its words alone: nothing's to do, so nothing's shut. */ plain?: boolean }) {
  const due = s.tone === "due" && !quiet;
  return (
    <span
      className={`nd-settle-tag type-caption -mr-[13px] flex flex-none items-center gap-1.5 whitespace-nowrap py-0 pl-[11px] pr-[22px] text-row tracking-[0.04em] [clip-path:polygon(0_0,100%_0,calc(100%_-_13px)_100%,0_100%)] ${
        due ? "bg-chyron text-chyron-foreground" : quiet ? "bg-background text-foreground" : "bg-secondary text-foreground"
      }`}
    >
      {plain ? null : s.tone === "set" ? (
        <Check className="nd-settle-tick size-4" strokeWidth={3} aria-hidden />
      ) : s.tone === "locked" ? (
        <Lock className="size-4" aria-hidden />
      ) : s.tone === "soon" ? (
        <Hourglass className="size-4" strokeWidth={2.5} aria-hidden />
      ) : null}
      {s.tag}
    </span>
  );
}

// ---------- Episode night: the faces row and Tonight's plate (strip-night.ts) ----------

const TILE = "h-[34px] w-[26px] flex-none rounded-[2px]";

/** One game's people for the night: its dot (always: the game, by its colour, deepened on the white plate), the faces as cast tiles
 *  (the lineup sheet's shape, small), an empty place dashed, and a padlock after a group that's locked while the rest isn't (`locks`).
 *  Locked faces read frozen (grey, dimmed): never confused with the live ones. `max`: tiles to draw, the empty places first. */
function NightGroupTiles({ g, plate, max = Infinity, locks = true, dot = true }: { g: NightGroup; plate: boolean; max?: number; locks?: boolean; /** Its game's colour, where its name isn't beside it. */ dot?: boolean }) {
  const gaps = Math.min(g.open, max);
  const faces = g.faces.slice(0, Math.max(0, max - gaps));
  return (
    <span data-night-group={g.kind} data-locked={g.locked || undefined} className="flex flex-none items-center gap-[3px]">
      {dot && (
        <span className="grid w-3 flex-none place-items-start" aria-hidden>
          <i className="size-2 rounded-full" style={{ background: dotColour(g, plate) }} />
        </span>
      )}
      {faces.map((f) => (
        <Face key={f.id} src={f.photo} name={f.name} className={`${TILE} text-detail ${g.locked && g.frozen ? "opacity-70 grayscale" : ""}`} />
      ))}
      {Array.from({ length: gaps }, (_, i) => (
        <span
          key={i}
          data-night-open
          className={`grid ${TILE} place-items-center outline-[1.5px] -outline-offset-[1.5px] ${plate ? "text-plate-muted outline-plate-muted" : "text-muted-foreground outline-edge"}`}
        >
          <Plus className="size-3.5" aria-hidden />
        </span>
      ))}
      {locks && g.locked && <Lock className={`ml-0.5 size-3 flex-none ${plate ? "text-plate-muted" : "text-muted-foreground"}`} aria-hidden />}
    </span>
  );
}

/** The faces row: every game's people for the night, in order, never wrapping. Room for about six tiles beside the dots: past it, each
 *  group keeps its empty places and gives up faces from its end, and "+N" counts the faces not drawn (never a gap: the check). */
function NightFaces({ groups, plate, locks = true }: { groups: NightGroup[]; plate: boolean; locks?: boolean }) {
  const room = Math.max(3, 7 - groups.length);
  const total = groups.reduce((a, g) => a + g.faces.length + g.open, 0);
  const shown: { g: NightGroup; max: number }[] = [];
  let left = total > room ? room - 1 : Infinity;
  for (const g of groups) {
    const take = Math.min(g.faces.length + g.open, Math.max(g.open, left));
    left = Math.max(0, left - take);
    shown.push({ g, max: take });
  }
  const more = total - shown.reduce((a, x) => a + Math.min(x.max, x.g.faces.length + x.g.open), 0);
  return (
    <span data-night-faces aria-hidden className="mt-1 flex min-w-0 items-center gap-2.5 overflow-hidden">
      {shown.map(({ g, max }) => (
        <NightGroupTiles key={g.key} g={g} plate={plate} max={max} locks={locks} />
      ))}
      {more > 0 && <span className={`type-num flex-none text-num-row font-bold ${plate ? "text-plate-muted" : "text-muted-foreground"}`}>+{more}</span>}
    </span>
  );
}

const first_ = first;
const names = (xs: string[]) => (xs.length < 3 ? xs.join(" and ") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);

/** A row's verb, the Games tab's for the same move (your-move.ts): Set a lineup, Pick, Edit what's in, Choose a replacement. */
const verbOf = (g: NightGroup) => (g.kind === "none" ? "" : g.kind === "ask" ? (g.due ? askWord(g.note ?? "") : "Edit") : g.locked ? "Locked" : g.kind === "replace" ? "Choose" : g.due || g.open ? (g.kind === "pick" ? "Pick" : "Set") : "Edit");

/** Something of yours here still to set. */
export const unsetIn = (g: NightGroup) => (g.kind !== "none" && !g.locked && (g.due || g.open > 0)) || !!g.ahead?.must;

/** The night locked with nothing of yours in: said, never "All set" and never "No pick yet" (the walk, 2026-12-23). */
const missedIn = (g: NightGroup) => (g.kind === "pick" || g.kind === "lineup") && g.locked && !g.faces.length;

/** What's still to set, in words, for Lock in's ask: "Pool Party · no pick", "Lineup League · 1 open slot". */
const unsetWords = (g: NightGroup) =>
  `${g.name} · ${g.kind === "ask" ? (g.note ?? "").replace(/^./, (c) => c.toLowerCase()) : g.kind === "replace" ? `nobody in for ${g.left ?? "who left"}` : g.kind === "pick" ? "no pick" : g.open ? `${g.open} open ${g.open === 1 ? "slot" : "slots"}` : g.captainless ? "no captain" : "not set for this episode"}`;

/** The plate's line: how many are left, else what's true of them. A game that asks nothing (an Outlast team) isn't "All set", and a pick that
 *  never went in isn't either; with nothing you could still change, there's nothing to do, and it says that (never "Locked"). */
export function plateWords(groups: NightGroup[]): string {
  const unset = groups.filter(unsetIn).length;
  const asks = groups.filter((g) => g.kind !== "none");
  if (unset) return `${unset} to set`;
  const missed = asks.filter(missedIn);
  if (missed.length) return missed.length === 1 ? `Nothing went in for ${missed[0].name}` : `Nothing went in for ${missed.length} games`;
  // (A later episode's is in and could still be changed: set, and "Nothing to do" over "Change it by Mon 8 PM" read as two answers.)
  return shutTo(groups) && !groups.some((g) => g.ahead) ? NOTHING : "All set";
}
/** Nothing here is yours to do before you watch: every move of the night is shut to you, and none was missed. */
const shutTo = (groups: NightGroup[]) => !groups.some(unsetIn) && groups.filter((g) => g.kind !== "none").every((g) => g.locked && !missedIn(g));
const NOTHING = "Nothing to do";

/** The plate's rows under its head, at most: past them the rest fold into one row (the user, 2026-11-18: "keep the vertical real
 *  estate in check... who's to know how many games could be going on"). Three games show three rows, as before; seven show two and
 *  the fold. */
const PLATE_ROWS = 3;
/** A row's faces, at most: past them a count, so how you stand keeps to a line or two beside them. */
const FACES = 3;

/**
 * One game's row on the plate: its name and your place in it, how that moved over the last one you saw; then your people beside how you stand
 * ("16.5 points · 3 behind Jordan": the Games tab's own line), or the move while there's one to make. The whole row is the way in.
 */
function NightRow({ g, stand, plate, all, onGo }: { g: NightGroup; /** Its first row says how you stand in it. */ stand: Standing | null; plate: boolean; /** Every row of the plate is locked: its head says so, once. */ all: boolean; onGo: (g: NightGroup) => void }) {
  const muted = plate ? "text-plate-muted" : "text-muted-foreground";
  const who = g.faces.map((f) => first_(f.name)).filter(Boolean);
  const move = g.ahead?.must
    ? g.ahead.words
    : unsetIn(g) && g.verb
      ? [g.verb, g.kind === "lineup" && g.open ? `${g.open} ${g.open === 1 ? "place" : "places"} empty` : null].filter(Boolean).join(" · ")
      : missedIn(g)
        ? g.kind === "pick" ? "No pick went in" : "No lineup went in"
        : g.kind === "replace"
          ? `${g.left ?? "Someone"} left · pick who comes in`
          : g.kind === "ask" || (g.kind === "none" && !who.length)
            ? (g.note ?? null)
            : !who.length
              ? g.kind === "pick" ? "No pick yet" : "Nobody yet"
              : null;
  // Your people in words beside their photos: three by name, more (a best ball's five, a sport's nine) as a count.
  const people = !who.length ? null : who.length > 3 ? `${who.length} ${g.kind === "none" ? "on your team" : "starting"}` : `${names(who)}${g.still ? " still in" : ""}`;
  const short = g.kind === "lineup" && g.open ? `${g.open} open` : g.captainless ? "no captain" : null;
  const lead = move ?? stand?.fact ?? people ?? "";
  // A later one already in is what's yours to know here: it's their names' place.
  const under = (move ? [stand?.fact] : [g.ahead?.words ?? (lead === people ? null : people), short]).filter(Boolean).join(" · ");
  const verb = g.ahead?.must ? g.ahead.verb : (unsetIn(g) && g.verb) || g.locked ? "" : verbOf(g);
  return (
    <button
      type="button"
      data-plate-row={g.kind}
      aria-label={[g.name, stand?.chip, stand?.moved ? `${stand.moved > 0 ? "up" : "down"} ${Math.abs(stand.moved)}` : null, lead, under, verb || (g.locked ? "Too late to change" : null)].filter(Boolean).join(". ")}
      onClick={() => onGo(g)}
      className={`nd-press block min-h-[60px] w-full border-t px-3 py-2.5 text-left ${plate ? "border-plate-foreground/10" : "border-border"}`}
    >
      <span className="flex min-h-[22px] items-baseline gap-2">
        <span className="type-row min-w-0 flex-1 text-pretty">{g.name}</span>
        {stand?.chip && (
          <span data-plate-stat={stand.chip} className="flex flex-none items-baseline gap-1.5">
            <Moved by={stand.moved} small />
            <PlaceChip form={stand.chip} tone={stand.won ? "good" : "ink"} />
            {/\d(st|nd|rd|th)$/.test(stand.chip) && stand.of > 1 && <small className={`type-small ${muted}`}>of {stand.of}</small>}
          </span>
        )}
      </span>
      <span className="mt-2 flex items-center gap-2.5">
        {g.faces.length + g.open > 0 && <NightGroupTiles g={g} plate={plate} max={FACES} locks={false} dot={false} />}
        {g.faces.length + g.open > FACES && <span className={`type-num -ml-1 flex-none text-num-row font-bold ${muted}`}>+{g.faces.length + g.open - FACES}</span>}
        {/* Never cut: a long line takes a second one (the alert strip's rule: grow, don't truncate). */}
        <span className="min-w-0 flex-1">
          <span data-plate-lead className={`type-row block text-pretty leading-snug ${move ? "" : "font-normal"}`}>{lead}</span>
          {under && <small className={`type-small block text-pretty ${muted}`}>{under}</small>}
        </span>
        <span className={`flex flex-none items-center gap-0.5 text-body-small font-bold ${verb ? "" : muted}`}>
          {verb || (g.locked && !all ? <Lock className="size-3.5" aria-hidden /> : null)}
          <ChevronRight className="size-4" aria-hidden />
        </span>
      </span>
    </button>
  );
}

/**
 * Tonight's plate in the window (look C, the user's pick, 2026-11-18): the strip's tag, "Before you watch" and what's left, and Lock
 * in on the right ("I made my picks, I'm about to watch"); then a row a game, its people and its verb, each the way into that game's
 * move: the ones that need you first, and never more than three rows (PLATE_ROWS). Past three, the rest fold into one row, a face a
 * game and what they need ("All set", "2 to set"), opened in place. Locking in locks every game's moves for the episode (the
 * server's lock: strip-night.ts useLockIn) and the plate gives way to the one-line locked strip, so it's tall only while you've
 * something to decide. Every other tab shows the one-line strip.
 */
export function NightPlate({ show, s, settled, seasonId, lockable = true }: { show: ShowData; s: StripState; settled: boolean; seasonId: string; lockable?: boolean }) {
  const nav = useNav();
  const lock = useLockIn(seasonId);
  const [ask, setAsk] = useState(false);
  const [more, setMore] = useState(false);
  const due = s.tone === "due";
  const muted = due ? "text-plate-muted" : "text-muted-foreground";
  const line = due ? "border-plate-foreground/10" : "border-border";
  const n = s.night!.episode;
  const nothing = shutTo(s.night!.groups);
  // With nothing to do it's how your games stand, so the tag says as of when.
  const tag = nothing && show.seenThrough ? { ...s, tag: `After ${epName(show.words, show.seenThrough, "short")}` } : s;
  // How you stand in each game, said on its first row.
  const stands = useMemo(() => new Map((show.play ?? []).map((g) => [g.leagueId, standingOf(show, g)])), [show]);
  // The ones that need you first (a stable sort keeps the rest in the games' order).
  const groups = [...s.night!.groups].sort((a, b) => Number(unsetIn(b)) - Number(unsetIn(a)) || Number(missedIn(b)) - Number(missedIn(a)));
  // Closed with nothing in: that's its news, not what to do before you watch.
  const missed = groups.some(unsetIn) ? null : missedWords(show, n, groups);
  // (A later episode's isn't this one's to lock in.)
  const unset = groups.filter((g) => unsetIn(g) && !g.ahead?.must);
  const folds = groups.length > PLATE_ROWS;
  const shown = folds ? groups.slice(0, PLATE_ROWS - 1) : groups;
  const rest = folds ? groups.slice(PLATE_ROWS - 1) : [];
  const restUnset = rest.filter(unsetIn).length;
  // (A game with a row above and one here is counted above.)
  const restGames = new Set(rest.filter((g) => !shown.some((x) => x.leagueId === g.leagueId)).map((g) => g.leagueId)).size || 1;
  const row = (g: NightGroup) => (
    <NightRow key={g.key} g={g} stand={groups.find((x) => x.leagueId === g.leagueId) === g ? (stands.get(g.leagueId) ?? null) : null} plate={due} all={s.tone === "locked"} onGo={go} />
  );
  // Four faces fit beside the words; past them, three and a count.
  const restTiles = rest.length > 4 ? rest.slice(0, 3) : rest;
  // One still to set starts the moves run at itself, as the strip's tap does on every other tab: its sheet, then the next one's, back here.
  const runAt = (g: NightGroup) => {
    const step = unsetIn(g) ? runSteps(show).find((x) => x.leagueId === g.leagueId && (g.kind === "replace") === (x.kind === "pickup")) : null;
    return !!step && startRun(show, step.key);
  };
  const go = (g: NightGroup) => (runAt(g) ? undefined : g.go ? g.go(nav.push) : g.kind === "replace" ? nav.push(`${paths.showPage(seasonId, "waivers")}?game=${g.leagueId}`) : openMoves(g.tab, g.leagueId));
  // A waited write (busy buttons): the button shows it's working and the page is held until the lock lands; the ask closes after.
  const lockIn = async () => {
    if (await lock(n, `Locked in for ${s.night!.name ?? `Episode ${n}`}. ${s.night!.onAir ? "Enjoy the episode." : "Results when they're in."}`)) setAsk(false);
  };
  const locking = useAction();
  return (
    <section className={`px-3 pt-3 ${settled ? "nd-settle" : ""}`} data-strip={s.tone} data-night-plate data-night-games={groups.length}>
      <div className={`overflow-hidden rounded-[3px] ${due ? "bg-plate text-plate-foreground shadow-plate" : "bg-card text-foreground outline-1 -outline-offset-1 outline-border"}`}>
        <div className="flex min-h-[60px] items-stretch">
          <StripTag s={tag} plain={nothing} />
          <span className="flex min-w-0 flex-1 flex-col justify-center gap-1 py-2 pl-5 pr-2">
            {/* Something to do before the next one, or only how your games stand. */}
            <b className="type-head">{missed ? missed.title : nothing ? "Your games" : "Before you watch"}</b>
            <small className={`text-detail leading-tight ${muted}`}>{missed ? missed.line : [plateWords(groups), due ? s.by : null].filter(Boolean).join(" · ")}</small>
          </span>
          {/* "I made my picks, I'm about to watch" (the user): the honour system as one deliberate tap, where the moves are. */}
          {/* Before airtime there's no window to lock yet (the server's lock needs the episode aired). */}
          {lockable && (
          <span className="flex flex-none items-center pr-2.5">
            <button
              type="button"
              data-lock-in={n}
              data-busy={locking.state === "busy" || undefined}
              aria-busy={locking.state === "busy" || undefined}
              onClick={() => (unset.length ? setAsk(true) : void locking.run(lockIn))}
              className={`nd-press relative flex h-11 items-center gap-1.5 rounded-[4px] px-3 text-row font-bold outline-[1.5px] -outline-offset-[1.5px] ${locking.state !== "idle" ? "nd-held" : ""} ${
                due ? "text-plate-foreground outline-plate-foreground/50" : "text-foreground outline-foreground/60"
              }`}
            >
              <BusyBits state={locking.state} id={locking.id} />
              <Lock className="relative size-4" aria-hidden />
              <span className="relative">Lock in</span>
            </button>
          </span>
          )}
        </div>
        {shown.map(row)}
        {folds && !more && (
          // The rest, folded: a face a game (an empty place where one's missing), what they need, and the way to open them here.
          <button type="button" data-night-fold={rest.length} aria-expanded={false} onClick={() => setMore(true)} className={`nd-press block min-h-[60px] w-full border-t px-3 py-2 text-left ${line}`}>
            <span className={`type-caption block truncate text-detail tracking-[0.05em] ${muted}`}>{restGames} more {restGames === 1 ? "game" : "games"}</span>
            <span className="mt-1 flex items-center gap-2.5">
              <span className="flex flex-none items-center gap-2">
                {restTiles.map((g) => (
                  <NightGroupTiles key={g.key} g={g} plate={due} max={1} locks={false} />
                ))}
                {rest.length > restTiles.length && <span className={`type-num text-num-row font-bold ${muted}`}>+{rest.length - restTiles.length}</span>}
              </span>
              <span className="min-w-0 flex-1 text-row font-semibold leading-snug">{restUnset ? `${restUnset} to set` : rest.every((g) => g.locked || g.kind === "none") ? "" : "All set"}</span>
              <span className="flex flex-none items-center gap-0.5 text-body-small font-bold">
                Show
                <ChevronDown className="size-4" aria-hidden />
              </span>
            </span>
          </button>
        )}
        {folds && more && (
          <>
            {rest.map(row)}
            <button type="button" data-night-fold-less onClick={() => setMore(false)} className={`nd-press flex min-h-11 w-full items-center gap-1 border-t px-3 text-body-small font-semibold ${line} ${muted}`}>
              Show less
              <ChevronDown className="size-4 rotate-180" aria-hidden />
            </button>
          </>
        )}
      </div>
      <Sheet open={ask} onOpenChange={setAsk} title={`Lock in ${s.tag}?`} subtitle={`${unset.length} not set yet`}>
        <div data-lock-in-ask={n} className="flex flex-col gap-3 pb-1">
          <p className="type-body ">Your moves lock as they are, in every game. Still not set:</p>
          <ul className="flex flex-col gap-1.5">
            {unset.map((g) => (
              <li key={g.key} className="flex items-center gap-2 text-row font-semibold">
                <i className="size-2 flex-none rounded-full" style={{ background: g.colour }} aria-hidden />
                {unsetWords(g)}
              </li>
            ))}
          </ul>
          <Btn tone="must" wide className="mt-1" data-lock-in-first onClick={() => (setAsk(false), unset[0] && go(unset[0]))}>
            Set {unset.length === 1 ? "it" : "them"} first
          </Btn>
          <Btn wide data-lock-in-anyway action={lockIn} busyLabel="Locking in…">
            Lock in anyway
          </Btn>
        </div>
      </Sheet>
    </section>
  );
}

/**
 * Episode night (strip-night.ts): Watch along is watching. Started while your moves for the episode on air are still open, it says
 * first that it locks them, with who you've got: Start watching (locks them, the server's lock, then watch along) or Change my moves
 * first (Your moves).
 */
export function WatchLockSheet({ show, n, open, onOpenChange, onStart, onChange }: { show: ShowData; n: number; open: boolean; onOpenChange: (o: boolean) => void; onStart: () => void; onChange: () => void }) {
  const groups = stripState(show)?.night?.groups ?? [];
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={`Start watching ${epName(show.words, n, "short")}?`} subtitle="Watching along locks your moves for it">
      <div data-watch-lock={n} className="flex flex-col gap-3 pb-1">
        <p className="type-body ">Your {epName({ ...show.words, ep: show.words.episode }, n, "short")} moves lock in as you start, in every game:</p>
        <NightFaces groups={groups} plate={false} />
        <Btn tone="must" wide className="mt-1" data-watch-lock-start onClick={onStart}>
          Start watching
        </Btn>
        <Btn wide data-watch-lock-change onClick={onChange}>
          Change my moves first
        </Btn>
      </div>
    </Sheet>
  );
}
