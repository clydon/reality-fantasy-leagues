"use client";

import { useRef, useState } from "react";
import { RefreshCw } from "lucide-react";
import { askKey, bestCalls, type CallPrompt } from "@/lib/sports/call-prompt";
import type { LiveGame } from "@/lib/sports/live";
import { playMoment } from "@/lib/sports/clock";
import { useMatchup } from "../data";
import { useMe } from "../session";
import { SwipePager, type PagerHandle } from "../ui/swipe-pager";
import { CallAsk, readSeen, seenKey, useAskMoment, useCallTap, usePromptInput } from "./call-ask";
import type { Side } from "./live-strip";

// The best call to make right now, at the top of Make a game (the user, 2026-12-21: "I want the game button to suggest the calculated
// best prediction call to ask ... maybe in the best suggested call you can reroll or swipe to go to another call"). The plate the
// popup has, one tap to call it; Another, or a swipe, deals the next best (call-prompt.ts bestCalls: up to six, never one already
// asked here), its dots saying how many. The deal holds while the drive does, so a question never changes under a finger; closed and
// opened again on the same drive, it's where you left it. Nothing good to ask: no card. A site admin's only so far (usePromptsFor).

/** Where each game's deal was left: the drive, and the question. */
const left = new Map<string, { drive: string; key: string }>();

export function BestCall({ league, event, game, sides, moment, now, couchId, onMade }: { league: string; event: string; game: LiveGame; /** Away first. */ sides: Side[]; /** Yours; Infinity live. */ moment: number; now: number; couchId: string | null; onMade: () => void }) {
  const me = useMe();
  const plays = game.plays.filter((p) => !p.final && (playMoment(p) ?? Infinity) <= moment);
  const last = plays[plays.length - 1];
  const at = useAskMoment(game, last, moment, now);
  const read = useMatchup(league, event, sides[0].id, sides[1].id, true);
  const { calls, ready, tap } = useCallTap({ league, event, sides, couchId, meId: me.id ?? null, moment });
  const input = usePromptInput({ league, game, plays, sides, matchup: read.data ?? null, calls });
  // What the popup has asked on this phone, and what you made a moment ago, count as asked.
  const [popped] = useState(() => readSeen(seenKey(league, event)).flatMap((x) => (x.text ? [{ at: x.at, text: x.text }] : [])));
  const loading = !(read.isFetched || read.isError) || (!!couchId && !ready);

  const drive = `${last?.unit}:${last?.period}:${Object.values(last?.score ?? {}).join("-")}:${/^end/.test(last?.kind ?? "")}`;
  const fresh = loading ? [] : bestCalls(input, at, [...input.calls, ...popped]);
  const [held, setHeld] = useState<{ drive: string; list: CallPrompt[] } | null>(null);
  if (!loading && held?.drive !== drive) setHeld({ drive, list: fresh });
  // The deal, less what's been asked or begun since.
  const list = held?.drive === drive ? held.list.filter((x) => fresh.some((y) => askKey(y.text) === askKey(x.text))) : fresh;

  const place = `${league}:${event}`;
  const [on, setOn] = useState(() => (left.get(place)?.drive === drive ? left.get(place)!.key : null));
  const index = Math.max(0, list.findIndex((x) => askKey(x.text) === on));
  const show = (i: number) => {
    const key = askKey(list[i].text);
    setOn(key);
    left.set(place, { drive, key });
  };
  const pager = useRef<PagerHandle>(null);
  const [answer, setAnswer] = useState<string | null>(null);

  if (loading) return <div aria-busy aria-label="Finding the best call" className="mb-3 h-[184px] flex-none animate-pulse rounded-[12px] bg-secondary motion-reduce:animate-none" />;
  if (!list.length) return null;
  const pick = async (q: CallPrompt, value: string) => {
    setAnswer(value);
    if (await tap(q, value)) onMade();
    else setAnswer(null);
  };
  return (
    <section data-best-call={list[index].kind} aria-label="The best call right now" className="mb-3 flex-none overflow-hidden rounded-[12px] bg-plate text-plate-foreground">
      <SwipePager
        ref={pager}
        count={list.length}
        index={index}
        onIndex={show}
        page={(i) => <CallAsk held league={league} prompt={list[i]} sides={sides} couchId={couchId} answer={i === index ? answer : null} onAnswer={(v) => pick(list[i], v)} />}
        label={list.length > 1 ? "Calls for right now: swipe for another, or use the arrow keys" : "A call for right now"}
        attrs={{ "data-best-pager": true }}
      />
      {list.length > 1 && (
        <div className="-mt-1.5 flex items-center justify-between pl-3 pr-1">
          <span data-best-dots={list.length} className="flex items-center gap-1.5">
            <span className="sr-only">
              {index + 1} of {list.length}
            </span>
            {list.map((x, i) => (
              <i key={askKey(x.text)} aria-hidden className={`size-1.5 rounded-full transition-colors duration-200 motion-reduce:transition-none ${i === index ? "bg-plate-foreground" : "bg-plate-foreground/25"}`} />
            ))}
          </span>
          <button type="button" data-best-another disabled={answer != null} onClick={() => pager.current?.go((index + 1) % list.length)} className="nd-press inline-flex h-11 items-center gap-1.5 rounded-[6px] px-2 text-body-small font-semibold disabled:opacity-50">
            <RefreshCw className="size-4" aria-hidden />
            Another
          </button>
        </div>
      )}
    </section>
  );
}
