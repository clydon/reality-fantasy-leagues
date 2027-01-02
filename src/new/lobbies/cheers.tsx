"use client";

// What's said in a public lobby's watch along (docs/PLAN-lobbies.md, "What's said in one"; lib/server/lobby-cheers.ts): nobody types, and an emoji's one tap. Yours is in the talk as you tap it,
// with your face; everybody else's are a line every twenty seconds of the airing, how many of each and never whose, each once it's surely gone by on your own copy (lib/game/two-copies.ts).
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronUp, X } from "lucide-react";
import { useQueries } from "@tanstack/react-query";
import { CHEERS, cheerLines, FIVE, type Cheered } from "@/lib/game/lobby-cheers";
import { joinAt, latestOf, placeFor, type Stamp, type Where } from "@/lib/game/two-copies";
import { Emojis, usePop } from "@/play/room/foot";
import { useMe } from "../session";
import { Avatar } from "../ui/bars";
import type { TalkLine } from "../ui/talk";
import { RING } from "../watch/parts";
import { cheersIn, sayCheer } from "./read";

/** Read this much of the airing at a time, and again this often while it's where anybody with them could be tapping. */
const PART_MS = 10 * 60_000;
const EVERY = 15_000;
/** A second tap of the same one this soon is the same thumb. */
const SAME_TAP_MS = 350;

type Said = { all: Cheered[]; mine: { at: number; emoji: string }[] };
const joined = (parts: { data?: Said }[]): Said => ({ all: parts.flatMap((x) => x.data?.all ?? []), mine: parts.flatMap((x) => x.data?.mine ?? []) });

/** `where`: whoever's watching, their clock and what's known of their copy (two-copies.ts); `now` the same at a moment of the wall, for a tap. `upTo`: how far of it has reached them. */
export function useCheers(o: { on: boolean; seasonId: string; episode: number; where: Where; now: () => Stamp; upTo: number }): { lines: TalkLine[]; say: (emoji: string) => void } {
  const { on, seasonId, episode, where, now, upTo } = o;
  const me = useMe();
  // All of it from its start to as far on as they could be, a part at a time: what's been said stays in the talk. Nothing from before the least they could have got to is new to them, so that's read once.
  const upToPart = Math.floor(latestOf(where, where.slot) / PART_MS), fromPart = Math.floor(Math.min(where.at, latestOf(where, where.slot)) / PART_MS) - 1;
  const data = useQueries({
    queries: Array.from({ length: on ? upToPart + 1 : 0 }, (_, k) => ({
      queryKey: ["lobbies", "cheers", seasonId, episode, k],
      queryFn: () => cheersIn(seasonId, episode, k * PART_MS, (k + 1) * PART_MS),
      refetchInterval: k >= fromPart ? EVERY : (false as const),
      staleTime: k >= fromPart ? 0 : Infinity,
      retry: 1,
    })),
    combine: joined,
  });
  /** Theirs, by where they stood as they tapped: it stays there. */
  const [own, setOwn] = useState<{ key: string; place: number; at: number; emoji: string }[]>([]);
  const last = useRef<{ emoji: string; t: number } | null>(null);
  const nowRef = useRef(now);
  useEffect(() => {
    nowRef.current = now;
  });
  const slot = where.slot;
  const say = useCallback(
    (emoji: string) => {
      const t = performance.now();
      if (last.current?.emoji === emoji && t - last.current.t < SAME_TAP_MS) return;
      last.current = { emoji, t };
      const stamp = nowRef.current();
      const at = Math.max(0, Math.round(latestOf(stamp, slot)));
      setOwn((x) => [...x, { key: `${at}:${x.length}`, place: stamp.at, at, emoji }]);
      // (Not through, it's still in front of them: nobody waits on a laugh.)
      sayCheer(seasonId, episode, at, emoji).catch(() => {});
    },
    [seasonId, episode, slot]
  );
  const lines = useMemo(() => {
    const placed = (at: number) => placeFor({ at, aired: at }, where);
    const all = cheerLines(data.all).map(({ at, said }): TalkLine => ({
      key: `e:${at}`,
      place: placed(at),
      fresh: false,
      node: (
        <li data-cheers={at} className="flex items-center gap-4 whitespace-nowrap">
          {said.map(({ emoji, n }) => (
            <span key={emoji} className="flex items-center gap-1.5">
              <span className="text-num leading-none">{emoji}</span>
              {n > 1 && <b className="type-num text-row text-muted-foreground">{n.toLocaleString("en-US")}</b>}
            </span>
          ))}
        </li>
      ),
    }));
    const said = new Set(own.map((x) => x.at));
    // (Kept as far on as they could have been: so it's back at the minute of their own clock they tapped it at.)
    const mine = [...own, ...data.mine.filter((x) => !said.has(x.at)).map((x) => ({ ...x, key: String(x.at), place: joinAt({ at: x.at, aired: x.at }, where) }))].map(
      (x): TalkLine => ({
        key: `em:${x.key}`,
        place: x.place,
        fresh: false,
        node: (
          <li data-cheer-mine={x.emoji} className="flex items-center gap-2.5 motion-safe:animate-[chat-in_.22s_cubic-bezier(.2,.8,.3,1)_both]">
            <Avatar id={me.id} name={me.name} size={24} />
            <span className="sr-only">You</span>
            <span className="text-headline-card leading-none">{x.emoji}</span>
          </li>
        ),
      })
    );
    return [...all, ...mine].filter((x) => x.place <= upTo).sort((a, b) => a.place - b.place);
  }, [data, own, where, upTo, me.id, me.name]);
  return { lines, say };
}

/** The foot where nobody types: five, one tap each, and the rest over them. */
export function CheerFoot({ onSay, children }: { onSay: (emoji: string) => void; /** Reddit's button. */ children?: ReactNode }) {
  const box = useRef<HTMLSpanElement>(null);
  const pop = usePop(box);
  return (
    <div data-toast-floor data-cheer-foot className="relative z-20 flex flex-none items-center gap-2 border-t border-border bg-background px-3 pb-[calc(env(safe-area-inset-bottom,0px)+12px)] pt-2">
      <span ref={box} className="flex h-12 min-w-0 flex-1 items-center rounded-full bg-card px-1.5">
        {FIVE.map(([e, name]) => (
          <button key={e} type="button" data-cheer={e} aria-label={name} onClick={() => onSay(e)} className={`nd-press grid h-12 min-w-11 flex-1 place-items-center rounded-full text-num-lead leading-none max-[359px]:min-w-9 ${RING}`}>
            {e}
          </button>
        ))}
        <button type="button" data-cheer-more aria-expanded={pop.open} aria-label={pop.open ? "Close the emoji" : "More"} onClick={() => pop.set(!pop.open)} className={`nd-press grid size-11 flex-none place-items-center rounded-full text-muted-foreground ${RING}`}>
          {pop.open ? <X className="size-5" aria-hidden /> : <ChevronUp className="size-5" aria-hidden />}
        </button>
        {pop.open && (
          <span data-emoji-panel="card" className="absolute inset-x-3 bottom-[calc(100%+8px)] z-30 block rounded-[4px] bg-plate px-1 py-1.5 text-plate-foreground shadow-[var(--plate-shadow)] motion-safe:animate-[chat-in_.22s_cubic-bezier(.2,.8,.3,1)_both]">
            <Emojis of={CHEERS} onTap={onSay} />
          </span>
        )}
      </span>
      {children}
    </div>
  );
}
