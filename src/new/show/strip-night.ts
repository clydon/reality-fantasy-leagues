"use client";

import { called as firstName } from "@/lib/game/cast-name.js";
import { useCallback, useRef } from "react";
import { lockIn as locks, useAfterSave } from "../data";
import { dueTitle } from "@/lib/game/due-words.js";
import { glanceOf } from "@/lib/game/glance";
import { gameMark } from "../ui/game-mark";
import type { Move } from "../data";
import type { ShowData } from "../screens/show-space";
import { toast } from "../ui/toast";
import { moveCard, type MovesTab } from "./moves";
import { GAME_NAMES } from "@/lib/server/league-season";

// Episode night (docs/design-round/strip-night-spec.md, -first-view.md, -shape.md; the user's report from Survivor 51's Ep 9 night,
// 2026-11-18, their pick, look C with Lock in in its first row, built 2026-11-19): while your moves stay open after airtime (a live or
// own-pace game, an episode you haven't watched), Tonight's strip is a plate, a row a game, and every other tab keeps the one-line
// strip with who you've got. Saying you've started watching (Lock in, Your moves' "Yes, I'm watching", Watch along) closes your moves
// for that episode in every game you play on the season, on the server (StateLogic.GhostLogic.lockIn; GameView.watching), undoable
// for a moment only.

/** The episode you've said you're watching (GameView.watching: the server's lock), your moves for it closed in every game. Null:
 *  none. */
export function lockedInEpisode(show: ShowData): number | null {
  const eps = (show.play ?? []).filter((g) => g.watching != null && !g.archived && !g.stageOf).map((g) => g.watching!);
  return eps.length ? Math.min(...eps) : null;
}

/**
 * Lock in for episode `n`: your moves for it close in every game you play on the season, then the games read again, and the toast
 * says `said` with Undo (the server takes it back within a minute only: a mis-tap, never a change of heart mid-episode). Resolves
 * whether it locked; a refusal is said quietly. `keep`: as the episode starts, sent till it's in. `undo`: what Undo does instead (the watch
 * along's takes the start back whole).
 */
export function useLockIn(seasonId: string) {
  const after = useAfterSave();
  // A lock in flight (release 1's double-tap gate): a second tap sent a second lock, whose refusal ("Nothing of yours is open") took
  // the place of "Locked in" and its Undo.
  const going = useRef(false);
  return useCallback(
    async (n: number, said: string, keep = false, undo?: () => void): Promise<boolean> => {
      if (going.current) return false;
      going.current = true;
      try {
        try {
          await (keep ? locks.keep : locks.start)(seasonId, n);
        } catch (e) {
          // (Kept till it was in: it had got there the first time.)
          if (keep && /nothing of yours is open/i.test((e as Error).message)) {
            await after();
            return true;
          }
          toast.quiet(e instanceof Error ? e.message : "Couldn't lock in");
          return false;
        }
        // Held through the refresh, till the strip shows it locked.
        await after();
      } finally {
        going.current = false;
      }
      toast(said, {
        undo: undo ?? (() => {
          void locks.undo(seasonId, n).then(after, (e) => toast.quiet(e instanceof Error ? e.message : "Couldn't undo"));
        }),
      });
      return true;
    },
    [seasonId, after]
  );
}

/** The episode your window is open on (the earliest, if games differ): an episode that's aired or is on, that you haven't watched,
 *  whose moves a live or own-pace game still takes from you. Null: no window. */
export function windowEpisode(show: ShowData): number | null {
  const eps = (show.play ?? []).filter((g) => g.late && !g.archived && !g.stageOf).map((g) => g.late!.episode);
  return eps.length ? Math.min(...eps) : null;
}

/** Whether a game you're catching up in (at your own pace, or joined late) is on episode `n` and not locked in yet: starting to
 *  watch it closes your moves for it there too, and its computer players make theirs (the lock-in route, 2026-12-02). */
export function catchingUpOn(show: ShowData, n: number): boolean {
  return (show.play ?? []).some((g) => g.catchingUp && g.catchUp?.week === n && g.watching == null && !g.archived && !g.stageOf);
}

export interface NightFace {
  id: string;
  name: string;
  photo: string | null;
  /** Your captain: how many times over they count. */
  captain?: number;
}

/** One game's move for the night's episode, as the strip draws it. */
export interface NightGroup {
  key: string;
  leagueId: string;
  /** The game, as Your games names it. */
  name: string;
  /** Its colour, for its dot (a fill: the raw colour). */
  colour: string;
  tab: MovesTab;
  /** "replace": someone of yours who left, somebody new to pick: their face, then the gap. */
  /** "ask": something to answer (a sheet of questions, bets, a round of trivia, the week's calls, a twist to choose): `note` says it. */
  kind: "lineup" | "pick" | "replace" | "ask" | "none";
  /** "none" (Tonight's Start card, start-card.tsx: a game with nothing to set for the episode, an Outlast team, a bingo card): its
   *  line in words where it has one of its own ("Your card is ready"), and the way into it. */
  note?: string;
  go?: (push: (href: string) => void) => void;
  /** The move still to make here, as every other screen says it ("Pick who stays"). */
  verb?: string;
  /** A later episode's lineup or pick already open while this one's is shut (you're behind): its line, whether it's still yours to do, and by when. */
  ahead?: { words: string; must: boolean; verb: string; at: string | null };
  /** A team with nothing to set: "still in" says something of them (somebody in the game has gone home). */
  still?: boolean;
  /** Somebody to pick where nobody left: a first team, or what's left of one. */
  first?: boolean;
  /** A replacement's: whoever left, by first name (words only: the strip draws the empty place, never their face, which would
   *  read as a locked one). */
  left?: string;
  /** The lineup's starters, or the pick. */
  faces: NightFace[];
  /** A pick you'd left: it's the app's guess (extras.forgot), and it's said beside the name. */
  guessed?: boolean;
  /** Places still empty: a lineup's open slots, a pick not made. */
  open: number;
  /** Something of yours here is due (the home's moves list it). */
  due: boolean;
  /** Its moves for the episode are locked for you. */
  locked: boolean;
  /** Its locked faces drawn grey (a sport's). On a show grey is gone, everywhere on the page: a locked starter keeps their colour and the
   *  padlock says it (the check: someone behind read three locked starters as voted out). */
  frozen?: boolean;
}

/** Your moves for episode `n`, game by game: a lineup's starters and its open slots, a pick or its empty place, then anyone owed a
 *  replacement (`replace`: the pickup moves due, from the home's list). `due`: the games with a move due (by league). A game with
 *  no move for that episode (an Outlast team) isn't drawn unless it owes you a replacement. */
export function nightGroups(show: ShowData, n: number, due: Set<string>, replace: { leagueId: string; drop?: string; drops?: string[]; first?: boolean }[] = []): NightGroup[] {
  const play = (show.play ?? []).filter((g) => !g.stageOf && !g.archived && !g.over);
  const out: NightGroup[] = [];
  for (const g of play) {
    const name = g.name || (GAME_NAMES[g.gameName] ?? g.gameName);
    const face = (id: string): NightFace => {
      const c = g.cast.find((x) => x.id === id);
      return { id, name: c?.name ?? "", photo: c?.photo ?? null };
    };
    const base = { leagueId: g.leagueId, name, colour: gameMark(g.leagueId, name).color, due: due.has(g.leagueId), frozen: show.header?.show.kind === "sport" };
    const L = g.lineup;
    if (L && L.episode === n) {
      const starters = L.starters.slice(0, L.slots);
      const cap = g.twists?.captain?.episode === n ? g.twists.captain : null;
      out.push({ ...base, key: `lineup-${g.leagueId}`, tab: "lineup", kind: "lineup", faces: starters.map((id) => (cap?.castawayId === id ? { ...face(id), captain: cap.times } : face(id))), open: L.locked ? 0 : Math.max(0, L.need - starters.length), locked: L.locked });
    }
    const P = g.pick;
    if (P && P.episode === n) {
      const picks = P.picks.length ? P.picks : P.pick ? [P.pick] : [];
      out.push({ ...base, key: `pick-${g.leagueId}`, tab: "pool", kind: "pick", faces: picks.map(face), ...(P.guessed ? { guessed: true } : {}), open: P.open ? Math.max(0, (P.each ?? 1) - picks.length) : 0, locked: !P.open });
    }
  }
  for (const r of replace) {
    const g = play.find((x) => x.leagueId === r.leagueId);
    if (!g) continue;
    const left = (r.drops ?? (r.drop ? [r.drop] : [])).flatMap((id) => g.cast.find((x) => x.id === id) ?? []).map((c) => firstName(c.name));
    const name = g.name || (GAME_NAMES[g.gameName] ?? g.gameName);
    // Three people for $100 is its team whenever it's drawn: whoever's on it, and a place for each there's somebody to pick for.
    const t = g.cap?.turn;
    const team = (t?.team ?? []).flatMap((h) => g.cast.find((x) => x.id === h.id) ?? []).map((x) => ({ id: x.id, name: x.name, photo: x.photo ?? null }));
    out.push({ key: `replace-${g.leagueId}`, leagueId: g.leagueId, name, colour: gameMark(g.leagueId, name).color, tab: "outlast", kind: "replace", faces: team, left: left.length ? names(left) : undefined, ...(r.first ? { first: true } : {}), open: Math.max(1, t?.owed ?? 1), due: true, locked: false });
  }
  return out;
}

/** Each row still to set, named by its move as the strip and the push name it, never by what's missing ("No pick yet": the walk, 2026-12-23). */
export function verbed(show: ShowData, groups: NightGroup[], moves: Move[]): NightGroup[] {
  return groups.map((g) => {
    if (g.kind !== "lineup" && g.kind !== "pick" && g.kind !== "replace") return g;
    const m = moves.find((x) => x.leagueId === g.leagueId && (x.kind === "pickup") === (g.kind === "replace"));
    return m ? { ...g, verb: dueTitle(moveCard(m, show.header?.seasonId ?? "", false, false, show.words.episode, show.words.names).title) } : g;
  });
}

/** What's yours to answer for episode `n`, a row each (Weekly Calls, a sheet, bets, trivia, a twist): the plate counted lineups and picks alone,
 *  and said "All set" over four games still waiting (the walk, 2026-12-23). */
export function askGroups(show: ShowData, n: number, moves: Move[]): NightGroup[] {
  const due = moves
    .filter((m) => ["questions", "calls", "twist"].includes(m.kind) && (m.episode == null || m.episode === n))
    .map((m) => {
      const g = (show.play ?? []).find((x) => x.leagueId === m.leagueId);
      const name = g?.name || m.leagueName;
      return { key: `ask-${m.kind}-${m.leagueId}`, leagueId: m.leagueId, name, colour: gameMark(m.leagueId, name).color, tab: "lineup" as const, kind: "ask" as const, note: moveCard(m, show.header?.seasonId ?? "", false, false, show.words.episode, show.words.names).title, faces: [], open: 0, due: true, locked: false };
    });
  // What you've answered stays on it, as a lineup that's in does.
  const done = (show.play ?? [])
    .filter((g) => !g.stageOf && !g.archived && !g.over && !due.some((d) => d.leagueId === g.leagueId))
    .flatMap((g) => {
      const s = g.sheet, c = g.call;
      const sheet = !!s && s.of > 0 && s.answered >= s.of && (s.episode == null || s.episode === n);
      if (!sheet && !(c && c.of > 0 && c.made >= c.of && c.episode === n)) return [];
      return [{ key: `ask-done-${g.leagueId}`, leagueId: g.leagueId, name: g.name, colour: gameMark(g.leagueId, g.name).color, tab: "lineup" as const, kind: "ask" as const, note: sheet ? glanceOf(g, { next: show.upNext?.number ?? null }).now.title : "Your calls are in", faces: [], open: 0, due: false, locked: false }];
    });
  return [...due, ...done];
}

const names = (xs: string[]) => (xs.length < 3 ? xs.join(" and ") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);

/** A game's dot on the strip: its colour, deepened on the white plate so it holds 3:1 there (the bright one is under it). */
export const dotColour = (g: NightGroup, plate: boolean) => (plate ? `color-mix(in oklab, ${g.colour} 68%, var(--plate-foreground))` : g.colour);

/** The strip's name for a screen reader: the episode, the sentence, then each game's people. */
export function nightLabel(tag: string, sentence: string, groups: NightGroup[], line?: string | null): string {
  const parts = groups.map((g) => {
    const who = g.faces.map((f) => firstName(f.name)).filter(Boolean);
    if (g.kind === "ask") return `${g.name}: ${g.note}`;
    if (g.kind === "replace") return g.first ? `${g.name}: ${g.verb ?? "a team to pick"}` : `${g.name}: ${g.left ?? "someone"} left, a replacement to pick`;
    const gaps = g.open ? `${g.open} ${g.kind === "lineup" ? (g.open === 1 ? "open slot" : "open slots") : "pick to make"}` : "";
    return `${g.name}${g.locked ? " (locked)" : ""}: ${[who.length ? `${names(who)}${g.guessed ? ", our guess" : ""}` : "", gaps].filter(Boolean).join(", ") || "nothing yet"}`;
  });
  return [tag, sentence, line, ...parts].filter(Boolean).join(". ") + ".";
}
