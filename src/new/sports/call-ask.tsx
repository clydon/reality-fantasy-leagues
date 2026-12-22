"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as MG from "@/lib/sports/make-game";
import { callOfPrompt, type CallPrompt, type PromptIn } from "@/lib/sports/call-prompt";
import type { LiveGame } from "@/lib/sports/live";
import type { PickMatchup } from "@/lib/sports/pick-matchup";
import type { Play } from "@/lib/sports/sport";
import { answersApi, couches, sportsApi, useAfterReveal, useMakeOptions, useWatching, wizardApi } from "../data";
import { Face } from "../show/parts";
import { useAction } from "../ui/busy";
import { toast } from "../ui/toast";
import { useGameCalls } from "./call-card";
import type { Side } from "./live-strip";
import { TeamMark } from "./parts";

// One mid-game question with its answers as buttons, one tap to call it (src/lib/sports/call-prompt.ts says which): the plate that comes
// up by itself (call-prompt.tsx) and the best call at the top of Make a game (best-call.tsx) are this, with the same words, the same
// numbers under the answers and the same tap.

/** Two computer players beside someone watching alone, so there's a tally to beat. */
const BOTS = 2;

// ---- what's been asked here (never twice), kept on this phone: the ones that came up, and the ones you've made ----

type Seen = { id: string; at: number; /** Its question (none on one kept before the game button dealt calls). */ text?: string }[];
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
export function usePromptInput(o: { league: string; game: LiveGame; plays: Play[]; sides: Side[]; matchup: PickMatchup | null; calls: ReturnType<typeof useGameCalls>["calls"] }): PromptIn {
  const { league, game, plays, sides, matchup, calls } = o;
  const last = plays[plays.length - 1];
  const made = calls.map((c) => `${c.leagueId}:${c.call!.at}`).join();
  return useMemo<PromptIn>(() => {
    const line = matchup?.line ?? null;
    const home = sides[1]?.id;
    // The book's spread is the home side's (-3.5: favoured by 3.5), where the matchup read has no line.
    const book = game.lineAtStart?.spread ?? game.line?.spread ?? null;
    return {
      league,
      plays,
      sides: sides.map((s) => ({ id: s.id, short: s.short, abbr: s.abbr ?? null })),
      total: game.lineAtStart?.overUnder ?? line?.total ?? game.line?.overUnder ?? null,
      homeBy: line?.even ? 0 : line?.favorite && line.by != null ? (line.favorite === home ? line.by : -line.by) : book == null ? null : -book,
      projections: matchup?.players ?? [],
      people: Object.values(game.people),
      injuries: game.injuries,
      calls: calls.map((c) => ({ at: c.call!.at, text: c.call!.text })),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the game's a store: its plays, line and people move with its last play
  }, [league, plays.length, last?.id, last?.text, sides.length, matchup, made]);
}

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

/** A tap on an answer: it makes the call as Make a game does, your answer in it, with the usual Undo; where someone on the couch has
 *  made it already, it joins theirs. `moment`: yours, behind live (Infinity live). Resolves to whether it went through. */
export function useCallTap(o: { league: string; event: string; sides: Side[]; couchId: string | null; meId: string | null; moment: number }) {
  const { league, event, sides, couchId, meId, moment } = o;
  const live = !Number.isFinite(moment);
  const { calls, refetch, ready } = useGameCalls(couchId, league, event, false, live ? null : Math.round(moment));
  const watching = useWatching(couchId, league).data?.watching;
  const after = useAfterReveal();
  const busy = useRef(false);
  const theirsOf = (p: CallPrompt) => callOfPrompt(p, calls.map((c) => ({ at: c.call!.at, text: c.call!.text, call: c })))?.call ?? null;
  const tap = async (p: CallPrompt, value: string): Promise<boolean> => {
    if (busy.current) return false;
    if (!couchId) {
      toast.quiet("Start or join a couch first: a call is made on one");
      return false;
    }
    busy.current = true;
    const label = MG.callOptions(MG.callKindOf(p.text), sides, p.text).find((x) => x.value === value)?.label ?? value;
    const mine = live ? undefined : Math.round(moment);
    const theirs = theirsOf(p);
    try {
      let on = theirs ? { seasonId: theirs.seasonId as string, leagueId: theirs.leagueId, episode: theirs.span?.from ?? theirs.start ?? null, join: !theirs.you?.playing } : null;
      let undo: (() => void) | undefined;
      let ms: number | undefined;
      if (!on) {
        const home = sides.find((s) => s.home) ?? sides[1];
        const alone = !!watching && !watching.some((w) => w.game === event && w.userId !== meId);
        const r = await sportsApi.start(couchId, { game: "make", tell: false, league, team: home.id, games: [event], only: true, make: { ...p.make, prompt: true }, ...(mine != null ? { at: mine } : {}), ...(alone ? { bots: BOTS, level: "normal" } : {}) });
        on = { seasonId: r.seasonId, leagueId: r.leagueId, episode: r.from, join: false };
        // Yours from now: the couch's calls have it only once its line's in the chat, after the Undo.
        const key = seenKey(league, event);
        const made = `made:${r.leagueId}`;
        writeSeen(key, [...readSeen(key), { id: made, at: p.at, text: p.text }]);
        if (!r.already) {
          ms = r.holdMs;
          undo = () =>
            void wizardApi.undo(r.seasonId, couchId, r.leagueId).then(
              () => {
                toast("Not made");
                writeSeen(key, readSeen(key).filter((x) => x.id !== made));
                void after();
              },
              (e: Error) => toast.quiet(e.message)
            );
        }
      }
      if (on.join) await couches.joinGame(couchId, on.leagueId, {});
      await answersApi.answer(on.seasonId, on.leagueId, on.episode, { [p.make.kind]: value }, mine);
      toast(theirs ? `${label}: you're in on ${theirs.call!.by}'s call` : `You called it: ${label}`, { undo, ms });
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
  return { calls, ready, theirsOf, tap };
}

/** ESPN's picture of a player by their id, at the size the rosters' come in (server/sports/espn.ts): for one who isn't on a roster read
 *  yet (signed this week, or it's still coming). One it hasn't got is their initial (Face). */
const headshotOf = (league: string, id: string) => `https://a.espncdn.com/combiner/i?img=/i/headshots/${league.endsWith("college-football") ? "college-football" : "nfl"}/players/full/${id}.png&w=160&h=160&scale=crop`;

/** The question on its plate: who or whose, the words, what helps answer it, and its answers, each with how likely it is where that's
 *  known. `onAnswer` is the tap (useCallTap's); `answer` the one on its way. `corner`: the popup's x. `held`: as tall whatever
 *  it asks (one dealt after another: what's under it stays put). */
export function CallAsk(p: { league: string; prompt: CallPrompt; sides: Side[]; couchId: string | null; by?: string | null; answer: string | null; onAnswer: (value: string) => Promise<unknown>; corner?: ReactNode; held?: boolean }) {
  const { prompt: q, sides, league } = p;
  const faces = useMakeOptions(q.person ? league : null, sides.map((s) => s.id), p.couchId).data?.players;
  // The write holds nothing but this question: the game, the chat and the clock stay yours while it's made.
  const write = useAction();
  const go = useCallback((value: string) => void write.run(() => p.onAnswer(value), { lock: false, quiet: true }), [write, p]);
  const options = MG.callOptions(MG.callKindOf(q.text), sides, q.text);
  const side = sides.find((s) => s.id === q.team) ?? null;
  const face = q.person ? (faces?.find((f) => f.id === `espn:${q.person}`) ?? null) : null;
  return (
    <>
      <div className={`flex items-center gap-2.5 pl-3 pt-0.5 ${p.held ? "min-h-20" : ""} ${p.corner ? "pr-0.5" : "pr-3"}`}>
        {q.person ? (
          <Face src={face?.headshot ?? headshotOf(league, q.person)} name={face?.name ?? q.make.ofName ?? ""} alt="" aria-hidden className="size-8 flex-none rounded-full bg-secondary text-detail" />
        ) : side ? (
          <TeamMark abbr={side.abbr} color={side.color} size="sm" team={`team:${league}:${side.id}`} />
        ) : null}
        <p aria-live="polite" className="min-w-0 flex-1 text-balance py-2 text-row font-bold leading-tight">
          {q.text}
          {(p.by || q.note) && (
            <small data-prompt-note className="mt-0.5 block text-pretty text-detail font-normal tabular-nums text-plate-muted">
              {[p.by ? `${MG.owns(p.by)} call` : null, q.note].filter(Boolean).join(" · ")}
            </small>
          )}
        </p>
        {p.corner}
      </div>
      <div className={`grid px-3 pb-3 ${options.length === 4 ? "gap-1" : "gap-1.5"} ${options.length === 4 ? "grid-cols-4" : options.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
        {options.map((o) => {
          const s = sides.find((x) => x.id === o.value) ?? null;
          const on = p.answer === o.value;
          const pc = q.odds?.[o.value] ?? null;
          const four = options.length === 4;
          return (
            <button
              key={o.value}
              type="button"
              data-prompt-answer={o.value}
              aria-pressed={on}
              aria-label={pc == null ? undefined : `${o.label}, ${pc}% likely`}
              disabled={p.answer != null}
              onClick={() => go(o.value)}
              className={`nd-press flex min-h-[52px] items-center justify-center rounded-[6px] text-center font-bold tabular-nums ${four ? "flex-col px-0.5 text-detail leading-tight" : "gap-2 px-1 text-row"} ${on ? "chosen" : "outline-1 -outline-offset-1 outline-edge"}`}
            >
              {s && <TeamMark abbr={s.abbr} color={s.color} size="xs" team={`team:${league}:${s.id}`} />}
              <span className="min-w-0 max-w-full truncate">{o.label}</span>
              {pc != null && (
                <span data-prompt-odds={pc} className={`font-normal text-plate-muted ${four ? "text-row" : ""}`}>
                  {pc}%
                </span>
              )}
            </button>
          );
        })}
      </div>
    </>
  );
}
