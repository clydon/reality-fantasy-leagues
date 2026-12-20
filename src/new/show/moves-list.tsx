"use client";

import { useSyncExternalStore } from "react";
import { Check, ChevronRight } from "lucide-react";
import { epName } from "@/lib/game/show-words";
import { glanceOf, type GlanceM } from "@/lib/game/glance";
import type { GameView } from "@/lib/game/game-view";
import { lockTime } from "../clock";
import { useNav } from "../nav";
import { paths } from "../routes";
import type { ShowData } from "../screens/show-space";
import { Sheet } from "../ui/sheet";
import { openBingo } from "./bingo";
import { openCall } from "./calls";
import { isRequired, moveCard, openMove, openMoves } from "./moves";
import { catchingUpIn } from "./pace-plate";
import { openSheet } from "./questions";
import { showLabel } from "./react";
import { startRun } from "./moves-run-store";

// Every move as a sheet (docs/design-round/game-glance.md, "The edits"; show-games-build.md, slice 2; the mock's movesSheet, +moves):
// the strip opens one sheet, everything due before the next episode and then what's set, a row a move; each row opens that move's own
// editor over it (the lineup sheet, a pick, the questions, the card), and Back comes back to the list. The same editor opens from a
// Games card's chip and from the game's page: one editor a move, from any screen. Rows come from each game's glance (glance.ts
// glanceOf: its move, its words, its editor), and the moves no game draws (a replacement owed, a draft's turn, Call it) from the
// show's own list.

let listOpen = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
export function openMovesList() {
  listOpen = true;
  emit();
}
export function closeMovesList() {
  listOpen = false;
  emit();
}
function useMovesList() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => listOpen,
    () => false
  );
}

/** Opens a game's move in its own sheet, over wherever you are (openMove: the lineup, the pick, titled by the move), the questions,
 *  the card; anything else, the game's page. */
export function openEditor(show: ShowData, g: GameView, gl: GlanceM, push: (href: string) => void) {
  const seasonId = show.header?.seasonId ?? "";
  const e = gl.now.editor;
  if (e === "lineup") return openMove("lineup", g.leagueId);
  if (e === "pick") return openMove(g.gameType === "pickem" ? "pool" : "lineup", g.leagueId);
  if (e === "answers") return openSheet({ seasonId, leagueId: g.leagueId, episode: null, game: g.name || g.gameName, finale: g.sheet?.finale });
  if (e === "tick" && g.bingo) return openBingo({ seasonId, couchId: show.couch?.id ?? null, episode: g.bingo.episode, label: show.header?.show.name ?? "", solo: show.solo });
  push(paths.gamePage(seasonId, g.leagueId));
}

type Row = { key: string; title: string; sub: string; due: boolean; go: () => void; at?: number | null; ep: number | null };

/** Before the next episode: every move of yours on this show, what's to do first, then what's set. */
export function MovesListSheet({ show }: { show: ShowData }) {
  const open = useMovesList();
  const nav = useNav();
  const seasonId = show.header?.seasonId ?? "";
  const next = show.upNext?.number ?? null;
  const games = (show.play ?? []).filter((g) => !g.over && g.yourRole && !g.blocked);
  const rows: Row[] = [];
  const named = new Set<string>();
  for (const g of games) {
    const gl = glanceOf(g, { next });
    if (!gl.now.editor || !["due", "set", "locked"].includes(gl.now.state)) continue;
    named.add(g.leagueId);
    // At your own pace on an aired episode, a move locks when you reveal it: its airtime has passed and isn't a deadline.
    // At your own pace, up to date or not, nothing locks at a clock time (round e3o: the call's row said "Locks Fri 9:12 AM").
    const paced = catchingUpIn(g) || !!g.ownPace;
    const locks = paced ? null : gl.now.locks;
    rows.push({
      key: g.leagueId,
      title: gl.now.title,
      sub: [g.name, gl.now.sub || (paced ? "Change it until you start watching" : locks ? `Locks ${lockTime(Date.parse(locks))}` : "")].filter(Boolean).join(" · "),
      due: gl.now.state === "due",
      at: locks ? Date.parse(locks) : null,
      ep: gl.now.ep,
      go: () => openEditor(show, g, gl, nav.push),
    });
  }
  // The moves no game's glance draws: a replacement owed, a draft's turn or start, Call it.
  for (const m of show.moves.filter(isRequired)) {
    if (named.has(m.leagueId) && ["lineup", "pick", "questions"].includes(m.kind)) continue;
    const c = moveCard(m, seasonId, false, games.length > 0 && games.every((g) => g.ownPace), show.words.episode, show.words.names);
    rows.push({
      key: `${m.kind}:${m.leagueId}:${m.episode ?? ""}`,
      title: c.title,
      sub: [m.leagueName, m.deadline ? `Due ${lockTime(Date.parse(m.deadline))}` : c.line].filter(Boolean).join(" · "),
      due: true,
      at: m.deadline ? Date.parse(m.deadline) : null,
      // A replacement's episode is the one that caused it, not the one the moves are for (round e3r: "Before Ep 12" over Ep 13's).
      ep: m.kind === "pickup" ? null : (m.episode ?? null),
      go: () => {
        if (c.href) {
          closeMovesList();
          return nav.push(c.href);
        }
        if (c.call != null) return openCall({ seasonId, couchId: show.couch?.id ?? null, episode: c.call, label: showLabel(show), solo: show.solo });
        // One game's move in its own sheet; side bets (across games) in Your moves.
        if (c.tab) return c.tab === "predict" ? openMoves(c.tab, c.leagueId ?? m.leagueId) : openMove(c.tab, c.leagueId ?? m.leagueId);
      },
    });
  }
  // Soonest first (a replacement owed tonight before the picks that lock at airtime); a tie keeps the games' order.
  const due = rows.filter((r) => r.due).sort((a, b) => (a.at ?? Infinity) - (b.at ?? Infinity));
  const set = rows.filter((r) => !r.due);
  const until = show.upNext?.airAt ? lockTime(Date.parse(show.upNext.airAt)) : null;
  // The episode the moves are for: the next one, or the one you're catching up on when every row is for it.
  const eps = new Set(rows.map((r) => r.ep).filter((e): e is number => e != null));
  const forEp = eps.size === 1 ? [...eps][0] : next;
  const title = forEp ? `Before ${epName(show.words, forEp, "short")}` : "Your moves";
  // When it locks: at airtime, said once; something due sooner (a replacement owed) says the first time instead.
  const air = show.upNext?.airAt ? Date.parse(show.upNext.airAt) : null;
  const soonest = due.map((r) => r.at ?? null).filter((t): t is number => t != null).sort((a, b) => a - b)[0] ?? null;
  // At your own pace nothing locks at airtime: the lineup waits until you start watching (round e3r §8).
  const own = games.length > 0 && games.every((g) => g.ownPace);
  // Any game's move, not only a lineup (E3's Survival pool: "All set · change anything until Wed 10:32 AM" at its own pace).
  const lockWords = soonest != null && air != null && soonest < air ? `first due ${lockTime(soonest)}` : own ? "nothing locks until you start watching" : until ? `everything locks ${until}` : null;
  const subtitle = due.length ? `${due.length} to do${lockWords ? ` · ${lockWords}` : ""}` : own ? "All set · change anything until you start watching" : until ? `All set · change anything until ${until}` : "All set";
  const row = (r: Row) => (
    // A due row starts a moves run at itself (moves-run.tsx): its sheet, then the others due, then back here.
    <button key={r.key} type="button" data-moves-row={r.key} data-due={r.due ? "yes" : "no"} onClick={() => (r.due && startRun(show, r.key) ? closeMovesList() : r.go())} className="nd-press grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2.5 border-t border-border py-3 text-left first:border-t-0">
      <span className="min-w-0">
        <b className="block text-[16px]">{r.title}</b>
        <small className="text-[13px] text-muted-foreground">{r.sub}</small>
      </span>
      {r.due ? (
        // One yellow: the first thing to do; the rest the quiet pill (round e3r check).
        <span className={`inline-flex h-9 items-center gap-1 rounded-full px-3.5 text-[14px] font-extrabold ${r === due[0] ? "bg-chyron text-chyron-foreground" : "bg-secondary text-foreground"}`}>
          Do it
          <ChevronRight className="size-4" aria-hidden />
        </span>
      ) : (
        <span className="inline-flex h-9 items-center gap-1.5 rounded-full bg-secondary px-3.5 text-[14px] font-extrabold text-muted-foreground">
          <Check className="size-4 text-good" strokeWidth={3} aria-hidden />
          Set
        </span>
      )}
    </button>
  );
  return (
    <Sheet open={open} onOpenChange={(o) => !o && closeMovesList()} title={title} subtitle={subtitle}>
      <div data-moves-list className="pb-1">
        {due.length > 0 && (
          <>
            <p className="mb-1 mt-1 text-[12px] font-extrabold uppercase tracking-[0.06em] text-muted-foreground">To do</p>
            <div>{due.map(row)}</div>
          </>
        )}
        {set.length > 0 && (
          <>
            <p className="mb-1 mt-4 text-[12px] font-extrabold uppercase tracking-[0.06em] text-muted-foreground">Set</p>
            <div>{set.map(row)}</div>
          </>
        )}
        {!rows.length && <p className="py-3 text-[15px] text-muted-foreground">Nothing to set before {next ? epName(show.words, next, "short") : "the next episode"}.</p>}
        <button type="button" data-moves-done onClick={closeMovesList} className="nd-press mt-4 flex h-[50px] w-full items-center justify-center rounded-[10px] bg-secondary text-[16px] font-extrabold">
          Done for now
        </button>
      </div>
    </Sheet>
  );
}
