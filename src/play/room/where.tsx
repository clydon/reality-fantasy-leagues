"use client";

// Where you are in a public room's game (docs/design-round/watch-along-one-spec.md; the drawing: src/new/dev/watch-lab): the couch's watch along, its own parts (new/watch/parts.tsx, sheets.tsx; new/sports/game-where.tsx), over
// the room's clock. The room counts how far behind live a television is, and everything waits that long (together.ts); so stopped is further behind with every second, and a television put to what its corner says is as far
// behind as that moment is. Nobody's named in any of it: how many are watching, never who.
import { useEffect, useState, type ReactNode } from "react";
import { footballLog } from "../../lib/sports/football-log";
import { atOf, backTo, kindOf, likelyAt, nextWords, onTo, WIDEST } from "../../lib/sports/tv-game";
import { span, type Copy } from "../../lib/game/tv-clock";
import type { Play } from "../../lib/sports/sport";
import { StartWord } from "../../lib/sports/make-game";
import { CatchingUp } from "../../new/sports/catching-up";
import { Down, Marks, Plate, Score } from "../../new/sports/game-where";
import type { downOf } from "../../new/sports/score-clock";
import { boardAt, boardPut, cornerOf } from "../../new/sports/tv-corner";
import { keepBehind, usualBehind } from "../../new/watch/kept";
import { Away, Ended, Gone, Head, Late, Stopped, With } from "../../new/watch/parts";
import { GameTv, type Board } from "../../new/watch/sheets";
import { useTouched } from "../../new/watch/touch";
import { isFootball, sportOf } from "../sports";
import { plainly } from "./plainly";
import type { Together } from "./together";

/** Which sport's clock it is, and how many quarters or periods it has. */
const clockOf = (g: Together) => {
  const league = g.facts.league, parts = sportOf(league)?.periods.regulation ?? 4;
  return { LEAGUE: league, PARTS: parts, KIND: kindOf(league, parts) ?? "football" };
};
/** Too soon?: half a minute back, as often as it's tapped. */
const BACK_S = 30;

/** What the game's page has read of itself, for the top (game.tsx). */
export interface AtTop { score: Record<string, number>; down: ReturnType<typeof downOf>; /** What's here is too old to be read as now. */ old: boolean; signal: boolean; /** The day's scores have the clock before the plays are in. */ ahead: string | null; half: boolean }
/** Put away, so it can be put back. */
interface Was { way: number; by: number; behind: number; copy?: Copy; put?: Together["mine"]["put"] }

/** What the corner of their television says: the play they're at, or the one it's been taken to the start of. */
function cornerAt(g: Together, at: number, to?: number | null): string {
  const { KIND, LEAGUE } = clockOf(g), timed = g.timed().filter((p) => !p.final);
  const goes = to != null && at < to ? timed.find((p) => Date.parse(p.at!) === to) : undefined;
  const p: Play | undefined = goes ?? timed[atOf(KIND, timed, at).i];
  return p ? cornerOf(KIND, LEAGUE, p) : "";
}

export function useWhere({ g, now, on }: { g: Together | null; now: number; /** A public room's live game, and they're in it. */ on: boolean }) {
  const [tv, setTv] = useState<{ board: Board; guess: boolean } | null>(null);
  const [moves, setMoves] = useState<Was[]>([]);
  const [jumps, setJumps] = useState(0);
  /** What they put in hasn't been played yet. */
  const [not, setNot] = useState(false);
  // What was just done is said for a quarter of a minute, then the line's itself again.
  useEffect(() => {
    if (!moves.length && !not) return;
    const t = setTimeout(() => {
      setMoves([]);
      setNot(false);
    }, 15_000);
    return () => clearTimeout(t);
  }, [moves, not]);
  const settled = () => {
    setMoves([]);
    setTv(null);
    setJumps((x) => x + 1);
    setNot(false);
  };
  const gone = (since: number) => {
    if (!g?.goneFrom(since, Date.now())) return false;
    setMoves([]);
    setTv(null);
    return true;
  };
  const { idle } = useTouched({ on: on && !!g && !g.finished && g.stand !== "away", onIdle: gone, onBack: gone });
  if (!on || !g) return { idle: false, away: false as const, is: null };

  const { mine } = g, { KIND, LEAGUE, PARTS } = clockOf(g);
  const copy: Copy = mine.copy ?? "live";
  const at = g.spot, home = g.facts.sides.find((s) => s.home)?.id ?? g.facts.sides[1].id;
  const corner = cornerAt(g, at, mine.put?.to) || "the start";
  const was = (way: number, by = 0): Was => ({ way, by, behind: mine.behind, copy: mine.copy, put: mine.put });
  const openTv = () => {
    const timed = g.timed().filter((p) => !p.final), t = Date.now(), here = atOf(KIND, timed, at).i;
    const to = mine.put?.to != null && at < mine.put.to ? atOf(KIND, timed, at, mine.put.to).go : null;
    const guess = to === null && copy === "rec" ? likelyAt(KIND, timed, at, mine.put ?? { at, to: null }) : here;
    setNot(false);
    setTv({ board: boardAt(KIND, LEAGUE, timed, PARTS, Math.min(at, t), to ?? (guess > here ? guess : null)), guess: guess > here });
  };
  const live = (by: number) => {
    const t = Date.now();
    keepBehind("game", by);
    g.putTo(t - by, t);
    g.go(t, true);
    settled();
  };
  const setFromTv = (x: { copy: Copy; behind: number; board: Board | null }) => {
    const t = Date.now();
    // (Done with nothing changed moves nothing.)
    if (x.copy === "live") return copy === "live" && !g.stand && Math.abs(x.behind / 1_000 - g.behind) < 1 ? setTv(null) : live(x.behind);
    const same = !!tv && !tv.guess && JSON.stringify(x.board) === JSON.stringify(tv.board);
    const to = same ? { at, to: mine.put?.to ?? null } : x.board && boardPut(KIND, LEAGUE, g.timed(), x.board);
    if (!to) return setNot(true);
    // (Covered, their television has to be put there too.)
    g.putTo(to.at, t, { copy: x.copy, to: to.to, stand: g.stand === "away" || g.stand === "put" ? "put" : undefined });
    settled();
  };
  const back30 = () => {
    const t = Date.now();
    setNot(false);
    setMoves((x) => [...x, was(-1, (x.at(-1)?.way === -1 ? x.at(-1)!.by : 0) + BACK_S)]);
    setJumps((x) => x + 1);
    if (copy !== "live") {
      const p = backTo(KIND, g.timed().filter((x) => !x.final), at, mine.put?.to);
      return g.putTo(p.at, t, { copy, to: p.to });
    }
    g.setBehind(g.behind + BACK_S, t);
    keepBehind("game", g.behind * 1_000);
  };
  const skip = () => {
    const t = Date.now(), to = onTo(KIND, g.timed().filter((p) => !p.final), at, mine.put?.to);
    setNot(false);
    setMoves((x) => [...x, was(1)]);
    setJumps((x) => x + 1);
    if (to) g.putTo(Math.min(to.at, t), t, { copy, to: to.to });
  };
  const undo = () => {
    const last = moves.at(-1), t = Date.now();
    if (!last) return;
    g.setCopy(last.copy, last.put);
    g.setBehind(last.behind, t);
    if (!last.copy) keepBehind("game", last.behind * 1_000);
    setMoves((x) => x.slice(0, -1));
    setJumps((x) => x + 1);
  };
  const moved = not ? { way: 0, words: "That’s not been played yet" } : ((x) => (x ? { way: x.way, words: copy === "live" ? `Moved back ${span(x.by * 1_000)}` : `Now ${corner}` } : null))(moves.at(-1));
  const timed = copy === "rec" ? g.timed().filter((p) => !p.final) : [];
  const onWords = copy === "rec" ? nextWords(KIND, timed, atOf(KIND, timed, at, mine.put?.to), home) : null;
  // Where it'd have got to since: they may have kept up with it. Null once it's over there, which only they can say they saw; and never that it's gone to overtime.
  const ran = g.ran(now);
  const nowWords = ran.over ? null : copy === "live" ? "Go to live" : ((p) => (p && p.period > PARTS && (g.plays.at(-1)?.period ?? 0) <= PARTS ? "I kept watching" : `I’m at ${cornerAt(g, ran.at, mine.put?.to) || "the start"}`))(g.facts.plays.findLast((p) => g.timeHere(p.id) <= ran.at));
  const pause = () => {
    const t = Date.now();
    g.stop(t, t);
    // (Undo would put back a clock that's had no pause in it.)
    setMoves([]);
  };
  const stayed = () => {
    g.go(Date.now(), true);
    settled();
  };
  const sheet = tv && (
    <GameTv copy={copy} airing behind={copy === "live" ? Math.round(g.behind) * 1_000 : usualBehind("game")} board={tv.board} guess={tv.guess} onDone={setFromTv} onClose={() => setTv(null)} />
  );
  // (What they'll see on it as they put it back there.)
  const last = g.stoppedAt === null || !isFootball(LEAGUE) ? null : footballLog(g.plays, g.facts.sides).flatMap((d) => d.rows).findLast((r) => r.kind === "play");
  const under = last?.kind === "play" ? [last.note === "incomplete" ? "No catch" : last.type, plainly(last.who)].filter(Boolean).join(", ") : undefined;
  return {
    idle,
    away: g.stand === "away",
    is: { g, copy, corner, jumps, moved, onWords, nowWords, under, sheet, openTv, back30, skip, undo: moves.length ? undo : null, stayed, pause, resume: () => g.go(Date.now()), backThere: () => g.backThere(Date.now()) },
  };
}
export type Where = NonNullable<ReturnType<typeof useWhere>["is"]>;

/** All of it covered: nobody's touched it for twenty minutes, or they left it that long. */
export const Covered = ({ w, onLeave }: { w: Where; onLeave: () => void }) => (
  <>
    <Away title={<Marks league={w.g.facts.league} sides={w.g.facts.sides} />} by={<span className="mt-1 block text-detail text-muted-foreground">The score&rsquo;s covered too</span>} at={w.corner} now={w.nowWords} all="Hold to see how it ended" onBack={w.backThere} onNow={w.stayed} onAll={w.stayed} onOther={w.openTv} onLeave={onLeave} />
    {w.sheet}
  </>
);

/** The top: the score and how many are watching, the game's clock and Pause; yellow while it's stopped; and the one ending. */
export function Top({ w, x, n, onWho, onLeave, onResults }: { w: Where; x: AtTop; /** How many are watching it here. */ n: number; onWho: () => void; onLeave: () => void; onResults: () => void }) {
  const { g } = w, LEAGUE = g.facts.league;
  const over = g.finished;
  const live = w.copy === "live" && g.stoppedAt === null && !over && g.behind < 180;
  const how = g.off ? "Called off" : g.stopped ? "Ended early" : "Final";
  const still = !over && g.stoppedAt !== null && g.stand !== "gone";
  const title = (
    <Score league={LEAGUE} sides={g.facts.sides} score={x.score} over={over} old={x.old}>
      <span className="min-w-0 flex-1">
        {over ? <b className="type-caption block whitespace-nowrap text-num-lead">{how}</b> : live && !x.signal && !x.old ? <span className="flex h-5 items-center gap-1.5 text-detail font-bold"><i aria-hidden className="size-2 flex-none rounded-full bg-live" />Live</span> : null}
        {/* (Stopped, the top's yellow and says where they are: nobody else is in it.) */}
        {!still && <With who={[]} words={[x.signal ? "No signal" : n > 1 ? `${n} watching` : "Just you"]} signal={x.signal} />}
      </span>
    </Score>
  );
  const plate: ReactNode = x.old ? <span className="pr-1 text-detail"><CatchingUp signal={x.signal} /></span> : !g.plays.length ? <Plate>{StartWord(LEAGUE)}</Plate> : x.half ? <Plate>Half</Plate> : x.down ? <Down down={x.down} /> : null;
  const attrs = { "data-where-behind": Math.round(g.behind), "data-where-copy": w.copy, "data-stand": g.stand ?? undefined };
  return (
    <div data-room-top {...attrs} className="relative z-[16] flex-none bg-background pt-[env(safe-area-inset-top,0px)]">
      {over ? (
        <Ended title={title} by={null} results="See the results" over="" onResults={onResults} onOver={() => {}} onLeave={onLeave} />
      ) : still ? (
        <Stopped title={title} by={null} time={w.corner} word={g.stand ? "Put your TV at" : "Paused"} under={w.under} onSet={g.stand ? undefined : w.openTv} onGo={w.resume} onLeave={onLeave} done={g.stand ? null : "finish watching"} onDone={() => (w.nowWords === null ? w.stayed() : onLeave())} />
      ) : (
        <Head title={title} by={null} time={x.ahead ?? (g.plays.length ? w.corner : "")} over={plate} far={null} jumps={w.jumps} onWho={onWho} onTime={g.plays.length ? w.openTv : null} onPause={g.plays.length && !g.stand ? w.pause : null} onLeave={onLeave} attrs={{ "data-room-where": w.corner }} />
      )}
      {w.sheet}
    </div>
  );
}
/** Over the talk: how late it runs and the two ways to put it right; and where they've been gone a few minutes, asked where it would go on. */
export const TalkLate = ({ w }: { w: Where }) =>
  !w.g.plays.length || w.g.stoppedAt !== null || w.g.finished ? null : (
    <Late words={w.copy === "live" ? (w.g.behind >= 15 ? `${span(w.g.behind * 1_000)} behind live, like your TV` : "As it happens") : null} moved={w.moved} onSoon={w.back30} onUndo={w.undo} onSet={w.openTv} skip={w.onWords === null ? null : { words: w.onWords, widest: WIDEST[clockOf(w.g).KIND], onTap: w.skip }} />
  );
export const TalkGone = ({ w }: { w: Where }) => (w.g.stand === "gone" ? <Gone at={w.corner} now={w.nowWords ?? "I saw it end"} onBack={w.backThere} onNow={w.stayed} /> : null);
