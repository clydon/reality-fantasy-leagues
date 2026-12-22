"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { X } from "lucide-react";
import * as MG from "@/lib/sports/make-game";
import { callOfPrompt, promptNow, type CallPrompt, type PromptIn } from "@/lib/sports/call-prompt";
import type { LiveGame } from "@/lib/sports/live";
import type { Play } from "@/lib/sports/sport";
import { answersApi, couches, sportsApi, useAfterReveal, useMakeOptions, useWatching, wizardApi } from "../data";
import { useMe } from "../session";
import { Face } from "../show/parts";
import { useAction } from "../ui/busy";
import { toast } from "../ui/toast";
import { useGameCalls } from "./call-card";
import type { Side } from "./live-strip";
import type { MatchupModel } from "./matchup/model";
import { TeamMark } from "./parts";

// A call that comes up by itself while you watch (the user, 2026-12-21: "a little popup toast or something that eventually dismisses
// if you ignore it"; what and when: src/lib/sports/call-prompt.ts). One question on a plate over the top of the chat, its answers as
// buttons, a quiet x; it leaves by itself after 20 seconds, at once when someone scores or its part of the game begins, and never
// comes back. It sits under the seam, so the field, the score and the plays stay clear. One tap makes the call as Make a game does,
// your answer in it, with the usual Undo; where someone on the couch has made it already, the tap joins theirs. Behind live it's
// asked at your moment. A site admin's own screen only so far (usePromptsFor): nobody else's draws it or asks for anything.

/** How long one's up when nobody touches it. */
const UP_MS = 20_000;
/** Two computer players beside someone watching alone, so there's a tally to beat. */
const BOTS = 2;

// ---- the switch, kept on this phone ----

const KEY = "gys-call-prompts";
const listeners = new Set<() => void>();
const isOn = () => {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
};
/** "Calls during the game", on unless you've turned it off on this phone. */
export function usePromptSwitch(): [boolean, () => void] {
  const on = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    isOn,
    () => true
  );
  const toggle = useCallback(() => {
    try {
      if (isOn()) localStorage.setItem(KEY, "off");
      else localStorage.removeItem(KEY);
    } catch {
      // A private window: it stays on.
    }
    listeners.forEach((l) => l());
  }, []);
  return [on, toggle];
}

/** Whether this screen asks at all: football, for a site admin as themselves (never acting as someone, or viewing as a player). */
export function usePromptsFor(league: string): boolean {
  const me = useMe();
  return me.isSuperAdmin && !me.impersonating && !me.viewingAs && league.startsWith("football/");
}

// ---- what's been asked here (never twice) ----

type Seen = { id: string; at: number }[];
const seenKey = (league: string, event: string) => `${KEY}-seen:${league}:${event}`;
function readSeen(key: string): Seen {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x?.id === "string" && typeof x?.at === "number") : [];
  } catch {
    return [];
  }
}
function writeSeen(key: string, seen: Seen) {
  try {
    localStorage.setItem(key, JSON.stringify(seen.slice(-20)));
  } catch {
    // A private window: remembered for the visit.
  }
}

export function CallPromptPop({ league, event, game, plays, sides, moment, couchId, model }: { league: string; event: string; game: LiveGame; plays: Play[]; sides: Side[]; /** Yours; Infinity live. */ moment: number; couchId: string | null; model: MatchupModel }) {
  const live = !Number.isFinite(moment);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  const last = plays[plays.length - 1];
  // Live, a play reaches the phone a while after it happened (ESPN's own delay): one that came in while you were here is as old as
  // your phone's had it, so its break isn't over before it's shown.
  const [openedAt] = useState(() => Date.now());
  const lastAt = last?.at ? Date.parse(last.at) : NaN;
  const cameIn = game.playSince != null && game.playSince > openedAt + 5000 && Number.isFinite(lastAt) ? lastAt + (now - game.playSince) : now;
  const at = live ? Math.min(now, cameIn) : moment;
  const { calls, refetch } = useGameCalls(couchId, league, event, false, live ? null : Math.round(moment));
  const watching = useWatching(couchId, league).data?.watching;
  const faces = useMakeOptions(league, sides.map((s) => s.id), couchId).data?.players;
  const after = useAfterReveal();

  const made = calls.map((c) => `${c.leagueId}:${c.call!.at}`).join();
  const input = useMemo<PromptIn>(
    () => ({
      league,
      plays,
      sides: sides.map((s) => ({ id: s.id, short: s.short, abbr: s.abbr ?? null })),
      total: game.lineAtStart?.overUnder ?? model.matchup?.line?.total ?? game.line?.overUnder ?? null,
      projections: model.players,
      people: Object.values(game.people),
      injuries: game.injuries,
      calls: calls.map((c) => ({ at: c.call!.at, text: c.call!.text })),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the game's a store: its plays, line and people move with its last play
    [league, plays.length, last?.id, last?.text, sides.length, model.players.length, model.matchup, made]
  );
  const due = promptNow(input, at);

  const key = seenKey(league, event);
  const seen = useRef<Seen | null>(null);
  const [up, setUp] = useState<CallPrompt | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [answer, setAnswer] = useState<string | null>(null);
  // The write holds nothing but this plate: the game, the chat and the clock stay yours while it's made.
  const write = useAction();
  const busy = useRef(false);
  const gone = useRef<number | undefined>(undefined);
  const leave = useCallback(() => {
    setLeaving(true);
    window.clearTimeout(gone.current);
    gone.current = window.setTimeout(() => {
      setUp(null);
      setAnswer(null);
    }, 200);
  }, []);
  useEffect(() => () => window.clearTimeout(gone.current), []);

  const dueId = due?.id ?? null;
  useEffect(() => {
    if (!due || up) return;
    seen.current ??= readSeen(key);
    // One asked already, or its break under another id (ESPN writes a touchdown again with its extra point).
    if (seen.current.some((x) => x.id === due.id || Math.abs(x.at - due.at) < 4 * 60_000)) return;
    seen.current = [...seen.current, { id: due.id, at: due.at }];
    writeSeen(key, seen.current);
    setLeaving(false);
    setUp(due);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once a prompt, not on every tick of its clock
  }, [dueId, up, key]);
  // Scored on, under way, or a new moment (you moved your clock): it leaves at once. An answer on its way finishes first.
  const upId = up?.id ?? null;
  useEffect(() => {
    if (upId && upId !== dueId && !busy.current) leave();
  }, [upId, dueId, leave]);
  // Left alone, 20 seconds; held while a keyboard or a screen reader is on it.
  const timer = useRef<number | undefined>(undefined);
  const wait = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => !busy.current && leave(), UP_MS);
  }, [leave]);
  useEffect(() => {
    if (!upId) return;
    wait();
    return () => window.clearTimeout(timer.current);
  }, [upId, wait]);

  if (!up) return null;
  const theirs = callOfPrompt(up, calls.map((c) => ({ at: c.call!.at, text: c.call!.text, call: c })))?.call ?? null;
  const options = MG.callOptions(MG.callKindOf(up.text), sides, up.text);

  const tap = async (value: string) => {
    if (busy.current || leaving) return;
    if (!couchId) return toast.quiet("Start or join a couch first: a call is made on one");
    busy.current = true;
    setAnswer(value);
    const p = up;
    const label = options.find((o) => o.value === value)?.label ?? value;
    const mine = live ? undefined : Math.round(moment);
    try {
      let league_ = theirs ? { seasonId: theirs.seasonId as string, leagueId: theirs.leagueId, episode: theirs.span?.from ?? theirs.start ?? null, join: !theirs.you?.playing } : null;
      let undo: (() => void) | undefined;
      let ms: number | undefined;
      if (!league_) {
        const home = sides.find((s) => s.home) ?? sides[1];
        const alone = !!watching && !watching.some((w) => w.game === event && w.userId !== model.meId);
        const r = await sportsApi.start(couchId, { game: "make", tell: false, league, team: home.id, games: [event], only: true, make: { ...p.make, prompt: true }, ...(mine != null ? { at: mine } : {}), ...(alone ? { bots: BOTS, level: "normal" } : {}) });
        league_ = { seasonId: r.seasonId, leagueId: r.leagueId, episode: r.from, join: false };
        if (!r.already) {
          ms = r.holdMs;
          undo = () =>
            void wizardApi.undo(r.seasonId, couchId, r.leagueId).then(
              () => {
                toast("Not made");
                void after();
              },
              (e: Error) => toast.quiet(e.message)
            );
        }
      }
      if (league_.join) await couches.joinGame(couchId, league_.leagueId, {});
      await answersApi.answer(league_.seasonId, league_.leagueId, league_.episode, { [p.make.kind]: value }, mine);
      toast(theirs ? `${label}: you're in on ${theirs.call!.by}'s call` : `You called it: ${label}`, { undo, ms });
      void after();
      void refetch();
    } catch (e) {
      const why = (e as Error).message || "";
      toast.quiet(/begun|closed|under way/i.test(why) ? "Too late: it's under way" : /fetch|network|failed/i.test(why) || !why ? "That didn't go through" : why);
    } finally {
      busy.current = false;
      leave();
    }
  };

  const side = sides.find((s) => s.id === up.team) ?? null;
  const face = up.person ? (faces?.find((f) => f.id === `espn:${up.person}`) ?? null) : null;
  return (
    <div
      role="group"
      aria-label={up.text}
      data-call-prompt={up.id}
      data-prompt-kind={up.kind}
      onFocus={(e) => e.target.matches(":focus-visible") && window.clearTimeout(timer.current)}
      onBlur={wait}
      className={`absolute inset-x-3 top-2 z-10 overflow-hidden rounded-[12px] bg-plate text-plate-foreground shadow-[0_12px_30px_rgba(0,0,0,.45)] transition-[transform,opacity] duration-200 ease-out motion-reduce:transition-none ${leaving ? "pointer-events-none -translate-y-1.5 opacity-0" : "chat-in"}`}
    >
      <div className="flex items-center gap-2.5 pl-3 pr-0.5 pt-0.5">
        {up.person ? (
          <Face src={face?.headshot ?? null} name={face?.name ?? up.make.ofName ?? ""} alt="" aria-hidden className="size-8 flex-none rounded-full bg-secondary text-detail" />
        ) : side ? (
          <TeamMark abbr={side.abbr} color={side.color} size="sm" team={`team:${league}:${side.id}`} />
        ) : null}
        <p aria-live="polite" className="min-w-0 flex-1 text-balance py-2 text-row font-bold leading-tight">
          {up.text}
          {(theirs || up.note) && <small data-prompt-note className="mt-0.5 block text-detail font-normal text-plate-muted">{[theirs ? `${MG.owns(theirs.call!.by)} call` : null, up.note].filter(Boolean).join(" · ")}</small>}
        </p>
        <button type="button" data-prompt-close aria-label="Not this one" onClick={leave} className="nd-press grid size-11 flex-none place-items-center self-start rounded-full text-plate-muted">
          <X className="size-[18px]" aria-hidden />
        </button>
      </div>
      <div className={`grid gap-1.5 px-3 pb-3 ${options.length === 4 ? "grid-cols-4" : options.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
        {options.map((o) => {
          const s = sides.find((x) => x.id === o.value) ?? null;
          const on = answer === o.value;
          return (
            <button
              key={o.value}
              type="button"
              data-prompt-answer={o.value}
              aria-pressed={on}
              disabled={answer != null}
              onClick={() => void write.run(() => tap(o.value), { lock: false, quiet: true })}
              className={`nd-press flex min-h-11 items-center justify-center gap-2 rounded-[6px] px-1 text-center font-bold tabular-nums ${options.length === 4 ? "text-detail" : "text-row"} ${on ? "bg-foreground text-background" : `outline-1 -outline-offset-1 outline-edge ${answer != null ? "opacity-50" : ""}`}`}
            >
              {s && <TeamMark abbr={s.abbr} color={s.color} size="xs" team={`team:${league}:${s.id}`} />}
              <span className="min-w-0 truncate">{o.label}</span>
            </button>
          );
        })}
      </div>
      {/* How long it stays, running out along its foot (the fold cards' own line). */}
      <i aria-hidden className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-edge motion-reduce:hidden" style={{ animation: `fold-drain ${UP_MS}ms linear both` }} />
    </div>
  );
}
