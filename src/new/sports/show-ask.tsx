"use client";

import { kindOf } from "@/lib/game/spans";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { forgetKeptReads } from "../kept-reads";
import { Sheet } from "../ui/sheet";
import { Btn } from "../ui/parts";
import { goTo } from "../nav";
import { paths } from "../routes";
import { useSportsHeld } from "../data";
import { setPlaceMoved } from "./place";
import { setShowAsker, setShownReread } from "./scores";

// The user, 2026-12-13 (BACKLOG 471): at your own pace, showing a game's score "spoils it", so it locks you into the games you play
// on it: "We should warn them however: have you started yet, do you need to edit your lineups or picks". Before any Show the score
// (the game's card, Scores, the held sheet, the watch along: scores.tsx showScore), the server says which of your own-pace games it
// would count as watched and what's still open in each (GET /api/sports/shown?event=: sports/lock-in.ts). None: the score shows at
// once. Some: this sheet, the open move first ("Set my lineup first"), then Show the score (counted as watched there), or Not yet.

type Lock = { leagueId: string; seasonId: string; name: string; episode: number; open: string | null };
type Ask = { id: string; league: string; title: string | null; games: Lock[]; n: number; week: string | null; done: (v: "show" | "lock" | "no") => void };

const MOVE: Record<string, { noun: string; set: string }> = {
  lineup: { noun: "lineup", set: "Set my lineup first" },
  pick: { noun: "pick", set: "Make my pick first" },
  answers: { noun: "answers", set: "Answer first" },
};

const listOf = (xs: string[]) => (xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/** What counts a season's games for you: read again when you go behind live on one, or stop being (place.ts setPlaceMoved). */
const COUNTS = new Set(["games", "game", "answers", "sports-results", "home", "episodes", "archive"]);

export function ShowAsk() {
  const [ask, setAsk] = useState<Ask | null>(null);
  const router = useRouter();
  const client = useQueryClient();
  const open = useRef<Ask | null>(null);
  useEffect(() => {
    setShowAsker(async (id, league, n = 1, week = null) => {
      const res = await fetch(`/api/sports/shown?event=${encodeURIComponent(id)}`);
      if (!res.ok) return "show";
      const body = (await res.json()) as { title: string | null; games: Lock[] };
      if (!body.games?.length) return "show";
      return new Promise((done) => {
        const a: Ask = { id, league, title: body.title, games: body.games, n, week, done: (v) => {
          done(v);
          open.current = null;
          setAsk(null);
        } };
        open.current = a;
        setAsk(a);
      });
    });
    // A shown score, and a game counted as watched with it, reads again once it's kept: its points, its pays, its moves now closed.
    setShownReread(() => void client.invalidateQueries({ queryKey: ["new-design"] }));
    // Behind live now: what was read live is dropped, here and in what this phone keeps, never shown once more while the new read is
    // asked. (Your other phones hear it from the count: migration 0496.) Everything of yours, as a score taken back is: one you'd asked for had let
    // every page of its season tell you more.
    setPlaceMoved((behind) => {
      if (behind) {
        forgetKeptReads();
        client.removeQueries({ queryKey: ["new-design"], type: "inactive" });
        return void client.invalidateQueries({ queryKey: ["new-design"] });
      }
      void client.invalidateQueries({ queryKey: ["new-design"], predicate: (q) => COUNTS.has(String(q.queryKey[1])) });
    });
    return () => (setShowAsker(null), setShownReread(null), setPlaceMoved(null));
  }, [client]);
  // A week that has aged out of the hold counts as seen from this read on (held.ts ageMarks): what was read beside it said it was
  // waiting for you ("Wk 11's results are waiting for you", gone on the next open: lane 6 part 59), so it's read again. Never
  // asked for here (a hub with no sport on it): the screens' own read is watched.
  const aged = useSportsHeld(false).data?.moved ?? 0;
  useEffect(() => {
    if (aged) void client.invalidateQueries({ queryKey: ["new-design"], predicate: (q) => q.queryKey[1] !== "sports-held" });
  }, [aged, client]);
  if (!ask) return null;
  // Several at once (a week's Show, Home's Show all): how many, never the first one's name (lane 6 part 8).
  const what = ask.n > 1 ? `these ${ask.n} games` : ask.title ? ask.title.replace(/^(.*?) at (.*)$/, (_, a: string, b: string) => `${a.split(" ").pop()} at ${b.split(" ").pop()}`) : "this game";
  const first = ask.games.find((g) => g.open && MOVE[g.open]) ?? null;
  // One game's ask names its event already ("Showing US Open"): its games by their kind ("in Bracket", "in Call it and Pick a few"),
  // never the built name again ("in Bracket · US Open": lane 6 part 26). A week's games keep theirs (each a different game).
  const names = ask.games.map((g) => (ask.week || ask.n > 1 ? g.name : kindOf(g.name)));
  return (
    <Sheet open onOpenChange={(o) => !o && ask.done("no")} title={ask.week ? `Show all of ${ask.week}?` : "Watching it live?"}>
      <div data-show-ask={ask.id} className="flex flex-col gap-2">
        <p className="text-row leading-normal text-muted-foreground">
          {/* Lane 6 part 9 (the main session's call): a week's Show covers its games still to come, each as it plays. */}
          {ask.week ? `Games still to come included, each as it plays. It counts ${ask.week} as watched in ${listOf(names)}: your points count as they play.` : <>Showing {what} counts {ask.n > 1 ? "them" : "it"} as watched in {listOf(names)}: your points count as {ask.n > 1 ? "they play" : "it plays"}.</>}
          {first ? ` Your ${first.name} ${MOVE[first.open!].noun} locks when you do.` : ""}
        </p>
        {first && (
          <Btn
            tone="ink"
            wide
            className="mt-2"
            data-show-ask-move
            onClick={() => {
              ask.done("no");
              goTo(router, paths.gamePage(first.seasonId, first.leagueId));
            }}
          >
            {MOVE[first.open!].set}
          </Btn>
        )}
        <Btn tone={first ? "optional" : "ink"} wide className={first ? "" : "mt-2"} data-show-ask-show onClick={() => ask.done("lock")}>
          {ask.week ? `Show ${ask.week}` : ask.n > 1 ? "Show the scores" : "Show the score"}
        </Btn>
        <Btn wide data-show-ask-not onClick={() => ask.done("no")}>
          Not yet
        </Btn>
      </div>
    </Sheet>
  );
}
