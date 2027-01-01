"use client";

// Asking everybody a question (docs/design-round/football-questions-spec.md, section 4), for a room and a couch alike and for every sport: what there is to ask, a tap each; yours while it waits;
// and whose it is over the question itself. What there is to ask is the sport's (lib/sports/ask-pace.ts), and all the words about who are ask-words.ts's: nothing here names anybody.
import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import type { AskItem } from "@/lib/sports/ask-pace";
import { askWith, whenYours, type By } from "@/lib/sports/ask-words";
import { Face } from "../../show/parts";
import { Avatar } from "../../ui/bars";
import { headshotOf } from "./parts";

/** You, by the name of your own face: a room's is plain "you", a couch's is yours like anybody's. */
const you = (by: By) => by.me ?? "you";
const Faces = ({ ids, size }: { ids: string[]; size: number }) => (
  <span className="flex flex-none items-center gap-1" aria-hidden>
    {ids.map((x) => (
      <Avatar key={x} id={x} name="" size={size} />
    ))}
  </span>
);

/** Everything there is to ask. One tap and it's asked. */
export function AskList({ items, league, onAsk }: { items: { item: AskItem; /** It's the one you're waiting on. */ mine: boolean; /** Whoever else is. */ by: By | null }[]; league: string; onAsk: (x: AskItem) => void }) {
  return (
    <ul className="grid gap-1.5">
      {items.map(({ item, mine, by }) => (
        <li key={`${item.kind}:${item.man ?? ""}`}>
          <button type="button" data-ask-one={item.kind} aria-pressed={mine || undefined} onClick={() => onAsk(item)} className={`nd-press flex min-h-[62px] w-full items-center gap-3 rounded-[3px] px-3.5 py-2 text-left focus-visible:outline-2 focus-visible:outline-foreground ${mine ? "chosen" : "bg-foreground/[.06]"}`}>
            <span className="min-w-0 flex-1">
              <b className="block text-balance text-body font-bold leading-tight">{item.words}</b>
              <span className="mt-1 block text-body-small leading-tight text-muted-foreground">{mine ? "You’ve asked this one" : by ? askWith(by) : item.says}</span>
            </span>
            {!mine && by && by.faces.length > 0 ? (
              <Faces ids={by.faces.slice(0, 3)} size={26} />
            ) : item.man ? (
              <span className="relative block size-11 flex-none" aria-hidden>
                <Face src={headshotOf(league, item.man)} name={item.says} alt="" className="absolute inset-0 size-full rounded-full bg-secondary object-cover" />
              </span>
            ) : null}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Yours, while it waits: the question, when it comes, and what you can do about it. Faces of those before it only where they're people you know: of strangers it's how many, in the words. */
export function AskWaiting({ words, by, ahead, at, later = false, children }: { words: string; by: By; ahead: By[]; at: string; /** Further on than you are: after what your friends have had already. */ later?: boolean; /** The two buttons. */ children: ReactNode }) {
  const before = ahead.every((a) => a.names.length) ? ahead.map((a) => a.faces[0]) : [];
  const most = 4;
  return (
    <>
      <div data-ask-waits={ahead.length} className="rounded-[3px] bg-foreground/[.06] px-3.5 py-3">
        <b className="type-title block text-balance text-num leading-[1]">{words}</b>
        <p className="mt-2 text-pretty text-row text-muted-foreground">{whenYours(by, ahead, at, later)}</p>
      </div>
      {(before.length > 0 || by.faces.length > 0) && (
        <div className="mt-3 flex items-center gap-2" aria-hidden>
          {before.slice(0, most).map((x, i) => (
            <span key={`${x}${i}`} className="opacity-60">
              <Avatar id={x} name="" size={36} />
            </span>
          ))}
          {before.length > most && <span className="text-body-small font-bold text-muted-foreground">+{before.length - most}</span>}
          {before.length > 0 && <ChevronRight className="size-4 flex-none text-muted-foreground" />}
          <span className="rounded-[3px] outline-2 outline-foreground">
            <Avatar id={you(by)} name="" size={36} />
          </span>
          {/* As many as there's room for at 360. */}
          {by.faces.slice(0, before.length ? 5 - Math.min(before.length, most) : 6).map((x) => (
            <Avatar key={x} id={x} name="" size={36} />
          ))}
        </div>
      )}
      <div className="mt-4 flex gap-2">{children}</div>
    </>
  );
}

/** Whoever's asking, where the question's own picture would be: their face, and a second's behind it where they aren't the only one. Null where there's nobody to show: of a crowd of strangers a face by itself
 *  isn't fair to anybody, and the question's own picture is there. */
export function AskedFaces({ by, size = 40 }: { by: By; size?: number }) {
  const [one, two] = [...(by.you ? [you(by)] : []), ...by.faces];
  if (!one) return null;
  if (!two) return <Avatar id={one} name="" size={size} />;
  const [big, small] = [Math.round(size * 0.72), Math.round(size * 0.68)];
  return (
    <span className="relative block flex-none" style={{ width: size, height: size }} aria-hidden>
      <span className="absolute right-0 top-0 block">
        <Avatar id={two} name="" size={small} />
      </span>
      <span className="absolute bottom-0 left-0 block rounded-[3px] shadow-[0_0_0_2px_var(--plate)]">
        <Avatar id={one} name="" size={big} />
      </span>
    </span>
  );
}
export const facesOf = (by: By): number => by.faces.length + Number(by.you);
