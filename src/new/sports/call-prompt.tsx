"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { X } from "lucide-react";
import { promptNow, type CallPrompt } from "@/lib/sports/call-prompt";
import type { LiveGame } from "@/lib/sports/live";
import type { Play } from "@/lib/sports/sport";
import { useMe } from "../session";
import { CallAsk, readSeen, seenKey, useAskMoment, useCallTap, usePromptInput, writeSeen } from "./call-ask";
import type { Side } from "./live-strip";
import { makeOpen, subscribeMake } from "./make-open";
import type { MatchupModel } from "./matchup/model";

// A call that comes up by itself while you watch (the user, 2026-12-21: "a little popup toast or something that eventually dismisses
// if you ignore it"; what and when: src/lib/sports/call-prompt.ts). One question on a plate over the top of the chat, its answers as
// buttons, a quiet x; it leaves by itself after 20 seconds, at once when someone scores or its part of the game begins, and never
// comes back. It sits under the seam, so the field, the score and the plays stay clear. One tap makes the call as Make a game does,
// your answer in it, with the usual Undo; where someone on the couch has made it already, the tap joins theirs. Behind live it's
// asked at your moment. A site admin's own screen only so far (usePromptsFor): nobody else's draws it or asks for anything.

/** How long one's up when nobody touches it. */
const UP_MS = 20_000;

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

export function CallPromptPop({ league, event, game, plays, sides, moment, couchId, model }: { league: string; event: string; game: LiveGame; plays: Play[]; sides: Side[]; /** Yours; Infinity live. */ moment: number; couchId: string | null; model: MatchupModel }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  const at = useAskMoment(game, plays[plays.length - 1], moment, now);
  const { calls, theirsOf, tap } = useCallTap({ league, event, sides, couchId, meId: model.meId, moment });
  const input = usePromptInput({ league, game, plays, sides, matchup: model.matchup, calls });
  const due = promptNow(input, at);

  const key = seenKey(league, event);
  const [up, setUp] = useState<CallPrompt | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [answer, setAnswer] = useState<string | null>(null);
  const busy = useRef(false);
  const gone = useRef<number | undefined>(undefined);
  const leave = useCallback(() => {
    setLeaving(true);
    window.clearTimeout(gone.current);
    gone.current = window.setTimeout(() => {
      setUp(null);
      setAnswer(null);
    }, 200);
  }, [setLeaving, setUp, setAnswer]);
  useEffect(() => () => window.clearTimeout(gone.current), []);

  // Make a game open over it deals this one itself (best-call.tsx); one you're in already isn't asked.
  const making = !!useSyncExternalStore(subscribeMake, makeOpen, makeOpen).t;
  const hold = making || (!!due && !!theirsOf(due)?.you?.playing);
  const dueId = due?.id ?? null;
  useEffect(() => {
    if (!due || up || hold) return;
    const seen = readSeen(key);
    // One asked already, or its break under another id (ESPN writes a touchdown again with its extra point).
    if (seen.some((x) => x.id === due.id || Math.abs(x.at - due.at) < 4 * 60_000)) return;
    writeSeen(key, [...seen, { id: due.id, at: due.at, text: due.text }]);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- what's been asked is the phone's own store, written as it comes up
    setLeaving(false);
    setUp(due);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once a prompt, not on every tick of its clock
  }, [dueId, up, key, hold]);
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
  const theirs = theirsOf(up);
  const pick = async (value: string) => {
    if (leaving) return;
    busy.current = true;
    setAnswer(value);
    await tap(up, value);
    busy.current = false;
    leave();
  };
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
      <CallAsk
        league={league}
        prompt={up}
        sides={sides}
        couchId={couchId}
        by={theirs?.call!.by ?? null}
        answer={answer}
        onAnswer={pick}
        corner={
          <button type="button" data-prompt-close aria-label="Not this one" onClick={leave} className="nd-press grid size-11 flex-none place-items-center self-start rounded-full text-plate-muted">
            <X className="size-[18px]" aria-hidden />
          </button>
        }
      />
      {/* How long it stays, running out along its foot (the fold cards' own line). */}
      <i aria-hidden className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-edge motion-reduce:hidden" style={{ animation: `fold-drain ${UP_MS}ms linear both` }} />
    </div>
  );
}
