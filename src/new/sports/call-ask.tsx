"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as MG from "@/lib/sports/make-game";
import { onTheWall } from "@/lib/sports/call-fair";
import type { CallPrompt, PromptIn } from "@/lib/sports/call-prompt";
import { viewOf } from "@/lib/sports/call-view";
import type { LiveGame } from "@/lib/sports/live";
import { edgeOf } from "@/lib/sports/matchup";
import type { PickMatchup } from "@/lib/sports/pick-matchup";
import type { Play } from "@/lib/sports/sport";
import { answersApi, sportsApi, useAfterReveal, useWatching, wizardApi } from "../data";
import { useAction } from "../ui/busy";
import { toast } from "../ui/toast";
import { useGameCalls } from "./call-card";
import type { Side } from "./live-strip";
import { Big, Mark, Pair } from "./midgame/parts";

// A call dealt by the game button (best-call.tsx; src/lib/sports/call-prompt.ts bestCalls says which), as the ones that come up by
// themselves are drawn (midgame/parts.tsx): what's true now, the question, its answers with how likely each is, one tap to make it, a
// call of yours on the couch like any made there. And what the picker reads, and your moment, shared with those (use-midgame.ts).

/** Two computer players beside someone watching alone, so there's a tally to beat. */
const BOTS = 2;

// ---- what's been asked here (never twice), kept on this phone: the ones that came up, and the ones you've made ----

type Seen = { id: string; at: number; /** Called off while it was up: the next break's isn't kept waiting by it. */ off?: true; /** Its question (none on one kept before the game button dealt calls). */ text?: string }[];
export const seenKey = (league: string, event: string) => `gys-call-prompts-seen:${league}:${event}`;
/** For the visit, where storage isn't there (a private window). */
const visit = new Map<string, Seen>();
export function readSeen(key: string): Seen {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? "null");
    if (Array.isArray(v)) return v.filter((x) => typeof x?.id === "string" && typeof x?.at === "number");
  } catch {
    // The visit's, then.
  }
  return visit.get(key) ?? [];
}
export function writeSeen(key: string, seen: Seen) {
  visit.set(key, seen.slice(-20));
  try {
    localStorage.setItem(key, JSON.stringify(seen.slice(-20)));
  } catch {
    // A private window: remembered for the visit.
  }
}

/** What the picker reads (call-prompt.ts PromptIn), from the game up to your moment. */
export function usePromptInput(o: { league: string; game: LiveGame | null; plays: Play[]; sides: Side[]; matchup: PickMatchup | null; calls: ReturnType<typeof useGameCalls>["calls"] }): PromptIn {
  const { league, game, plays, sides, matchup, calls } = o;
  const last = plays[plays.length - 1];
  const made = calls.map((c) => `${c.leagueId}:${c.call!.at}`).join();
  // Any play of it can be put right (a touchdown taken back, somebody hurt), not only the last.
  const words = plays.reduce((n, p) => n + p.text.length, 0);
  return useMemo<PromptIn>(() => {
    const line = matchup?.line ?? null;
    const home = sides[1]?.id;
    // The book's spread is the home side's (-3.5: favoured by 3.5), where the matchup read has no line.
    const book = game?.lineAtStart?.spread ?? game?.line?.spread ?? null;
    return {
      league,
      plays,
      sides: sides.map((s) => ({ id: s.id, short: s.short, abbr: s.abbr ?? null })),
      total: game?.lineAtStart?.overUnder ?? line?.total ?? game?.line?.overUnder ?? null,
      homeBy: line?.even ? 0 : line?.favorite && line.by != null ? (line.favorite === home ? line.by : -line.by) : book == null ? null : -book,
      projections: matchup?.players ?? [],
      edge: edgeOf(game?.lineAtStart?.money ?? game?.line?.money ?? null),
      averages: matchup?.averages,
      people: Object.values(game?.people ?? {}),
      injuries: game?.injuries ?? [],
      calls: calls.map((c) => ({ at: c.call!.at, text: c.call!.text })),
      starts: game?.startsAt ?? null,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the game's a store: its plays, line and people move with its last play
  }, [league, plays.length, last?.id, words, sides.length, matchup, made, game?.startsAt]);
}

/** A moment, never later than now. */
export const soFar = (t: number): number => Math.min(t, Date.now());
/** When a thumb comes down, as the snap's told by: live, the clock on the wall; behind, where you are. */
export const tapAt = (plays: { at: string | null }[], live: boolean, askAt: number): number => (live ? onTheWall(plays, Date.now(), askAt) : askAt);

/** When a play reached this phone while it was watching (by the play's id): a break is as old as your phone has had it. */
const cameIn = new Map<string, number>();

/**
 * Your moment, for what to ask: behind live, your clock's; live, now, but a play reaches the phone a while after it happened (ESPN's own
 * delay), so one that came in while you were here is only as old as that, or its break would be over before it's shown.
 */
export function useAskMoment(game: LiveGame | null, last: Play | undefined, moment: number, now: number): number {
  const [openedAt] = useState(() => Date.now());
  const id = last?.id ?? null;
  const since = game?.playSince ?? null;
  const fresh = since != null && since > openedAt + 5000 ? since : null;
  useEffect(() => {
    if (id && fresh != null && !cameIn.has(id)) cameIn.set(id, fresh);
  }, [id, fresh]);
  if (Number.isFinite(moment)) return moment;
  const lastAt = last?.at ? Date.parse(last.at) : NaN;
  const had = fresh ?? (id ? (cameIn.get(id) ?? null) : null);
  return Math.min(now, had != null && Number.isFinite(lastAt) ? lastAt + (now - had) : now);
}

/** A tap on an answer: it makes the call as Make a game does, your answer in it, with the usual Undo. `moment`: yours, behind live
 *  (Infinity live). Resolves to whether it went through. */
export function useCallTap(o: { league: string; event: string; sides: Side[]; couchId: string | null; meId: string | null; moment: number }) {
  const { league, event, sides, couchId, meId, moment } = o;
  const live = !Number.isFinite(moment);
  const { calls, refetch, ready } = useGameCalls(couchId, league, event, false, live ? null : Math.round(moment));
  const watching = useWatching(couchId, league).data?.watching;
  const after = useAfterReveal();
  const busy = useRef(false);
  const tap = async (p: CallPrompt, value: string): Promise<boolean> => {
    if (busy.current) return false;
    if (!couchId) {
      toast.quiet("Start or join a couch first: a call is made on one");
      return false;
    }
    busy.current = true;
    const label = MG.callOptions(MG.callKindOf(p.text), sides, p.text).find((x) => x.value === value)?.label ?? value;
    const mine = live ? undefined : Math.round(moment);
    try {
      const home = sides.find((s) => s.home) ?? sides[1];
      const alone = !!watching && !watching.some((w) => w.game === event && w.userId !== meId);
      const r = await sportsApi.start(couchId, { game: "make", tell: false, league, team: home.id, games: [event], only: true, make: p.make, ...(mine != null ? { at: mine } : {}), ...(alone ? { bots: BOTS, level: "normal" } : {}) });
      // Yours from now: the couch's calls have it only once its line's in the chat, after the Undo.
      const key = seenKey(league, event);
      const made = `made:${r.leagueId}`;
      writeSeen(key, [...readSeen(key), { id: made, at: p.at, text: p.text }]);
      const undo = () =>
        void wizardApi.undo(r.seasonId, couchId, r.leagueId).then(
          () => {
            toast("Not made");
            writeSeen(key, readSeen(key).filter((x) => x.id !== made));
            void after();
          },
          (e: Error) => toast.quiet(e.message)
        );
      await answersApi.answer(r.seasonId, r.leagueId, r.from, { [p.make.kind]: value }, mine);
      toast(`You called it: ${label}`, { undo, ms: r.holdMs });
      void after();
      void refetch();
      return true;
    } catch (e) {
      const why = (e as Error).message || "";
      toast.quiet(/begun|closed|under way/i.test(why) ? "Too late: it's under way" : /fetch|network|failed/i.test(why) || !why ? "That didn't go through" : why);
      return false;
    } finally {
      busy.current = false;
    }
  };
  return { calls, ready, tap };
}

/** The question on its plate, one dealt after another: as tall whatever it asks, so what's under it stays put. */
export function CallAsk(p: { league: string; prompt: CallPrompt; plays: Play[]; people: LiveGame["people"]; sides: Side[]; answer: string | null; onAnswer: (value: string) => Promise<unknown> }) {
  const { prompt: q, sides, league } = p;
  // The write holds nothing but this question: the game, the chat and the clock stay yours while it's made.
  const write = useAction();
  const go = useCallback((value: string) => void write.run(() => p.onAnswer(value), { lock: false, quiet: true }), [write, p]);
  const v = viewOf(q.make, q.at, p.plays, sides, p.people, league);
  return (
    <div data-call-ask={q.kind} data-call-text={q.text} className="p-3">
      <div className="mb-2.5 flex min-h-[72px] items-start gap-2.5">
        <Mark v={v} sides={sides} league={league} />
        <span aria-live="polite" className="min-w-0 flex-1">
          <span className="type-small block text-muted-foreground">{v.lead}</span>
          <b className="type-head mt-0.5 block text-balance font-bold">
            <Big text={v.ask} n={v.track?.to} />
          </b>
        </span>
      </div>
      {v.answers.length === 2 ? (
        <Pair v={v} odds={q.odds} sides={sides} league={league} mine={p.answer} said={[]} onAnswer={p.answer == null ? go : undefined} />
      ) : (
        <div role="group" aria-label={q.text} className="grid grid-cols-4 gap-1">
          {v.answers.map((o) => {
            const on = p.answer === o.value;
            const pc = q.odds?.[o.value] ?? null;
            return (
              <button key={o.value} type="button" data-mid-answer={o.value} aria-pressed={on} aria-label={pc == null ? undefined : `${o.label}, ${pc}% likely`} disabled={p.answer != null} onClick={() => go(o.value)} className={`nd-press flex min-h-[60px] flex-col items-center justify-center rounded-[3px] px-0.5 text-center text-detail font-bold leading-tight ${on ? "chosen" : "outline-1 -outline-offset-1 outline-edge"}`}>
                <span className="max-w-full truncate">{o.label}</span>
                {pc != null && (
                  <span data-mid-odds={pc} className="type-small tabular-nums text-muted-foreground">
                    {pc}%
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
