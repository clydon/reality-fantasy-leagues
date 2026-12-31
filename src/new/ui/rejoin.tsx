"use client";

import { useMemo, useSyncExternalStore } from "react";
import { ChevronRight } from "lucide-react";
import { backs, KEPT_PLACE, onBacks, type Back } from "../../lib/rejoin";
import { fieldsOf } from "../../lib/team-look/named";

// The way back into the lobby or room you were just in (lib/rejoin.ts), as the app and gameyourshow.com/play both draw it. Neither's parts are in it, and it reads only the phone.

type Side = { name: string; color: string | null };
const text = () => JSON.stringify(backs());
/** Those there are, the newest first: known from the first frame, and asked of nobody. */
export function useBacks(): Back[] {
  const is = useSyncExternalStore(onBacks, text, () => "[]");
  return useMemo(() => JSON.parse(is) as Back[], [is]);
}

/** On a page that isn't about that game: which game it is, in its two colours, and the button. `quiet`: something else on the page is the yellow one. */
export function RejoinGame({ b, quiet = false, onClick }: { b: Back; quiet?: boolean; onClick: () => void }) {
  const [a, h] = fieldsOf(...([0, 1].map((i) => ({ name: b.teams[i]?.[0], color: b.teams[i]?.[1] || null })) as [Side, Side]));
  return (
    <button type="button" data-rejoin={b.event} data-rejoin-id={b.id} onClick={onClick} className="nd-press relative isolate flex min-h-[68px] w-full items-center gap-3 overflow-hidden rounded-[4px] py-2.5 pl-3 pr-2.5 text-left text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
      <span aria-hidden className="absolute inset-0 -z-10 block" style={{ background: `linear-gradient(180deg, rgba(6,8,12,.12), rgba(6,8,12,.44)), linear-gradient(111.8deg, ${a} calc(50% - .4px), ${h} calc(50% + .4px))` }} />
      <span className="min-w-0 flex-1 [text-shadow:0_1px_8px_rgba(0,0,0,.45)]">
        <b className="type-bar-title block text-balance italic">{b.teams.map((t) => t[0]).join(" at ")}</b>
        <span className="mt-1 block text-body-small font-semibold leading-tight">
          {b.what}. {KEPT_PLACE}
        </span>
      </span>
      <span className={`type-caption grid h-11 flex-none place-items-center rounded-[3px] px-4 text-num leading-none ${quiet ? "bg-black/45" : "bg-chyron text-chyron-foreground"}`}>Rejoin</span>
    </button>
  );
}

/** Where its game's been said already: the whole width, and the yellow one. `line`: with who's in there, where that's known. */
export function RejoinBar({ b, line = KEPT_PLACE, quiet = false, onClick }: { b: Back; line?: string; quiet?: boolean; onClick: () => void }) {
  return (
    <button type="button" data-rejoin={b.event} data-rejoin-id={b.id} onClick={onClick} className={`nd-press flex min-h-[66px] w-full items-center gap-3 py-2 pl-4 pr-6 text-left [clip-path:polygon(0_0,100%_0,calc(100%_-_15px)_100%,0_100%)] focus-visible:outline-2 focus-visible:-outline-offset-4 ${quiet ? "bg-secondary text-foreground focus-visible:outline-foreground" : "bg-chyron text-chyron-foreground focus-visible:outline-chyron-foreground"}`}>
      <span className="min-w-0 flex-1">
        <b className="type-caption block text-num-lead leading-none [overflow-wrap:anywhere]">{b.title}</b>
        <span className={`mt-1 block text-body-small font-semibold leading-tight ${quiet ? "text-muted-foreground" : "opacity-80"}`}>{line}</span>
      </span>
      <ChevronRight className="size-7 flex-none" strokeWidth={2.75} aria-hidden />
    </button>
  );
}
