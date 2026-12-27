"use client";

import { Check, ChevronRight } from "lucide-react";
import type { StoryPageItem, StoryPerson } from "../../data";
import { Face } from "../parts";
import { Who } from "./card";
import { calledAs, rightSays } from "./words";

// One of an episode's questions once it's been (page.tsx): what happened is the big words, with a face where it's somebody's, and who guessed it stands under that, ticked with what it paid. Nothing
// like a guess (choices.tsx), where the question's the big words and its choices are buttons. With nothing said yet: what it asked, and what everybody guessed.

/** Who guessed one of the choices. It was right: ticked, and what it paid. Nothing in yet: only what they said. `wide`: a line of its own, in the sheet. */
export function Guessed({ t, choice, who, pays, wide = false }: { t: StoryPageItem; choice: string; who: StoryPerson[]; pays: number; wide?: boolean }) {
  const right = !!t.right?.includes(choice);
  const wrong = !!t.right && !right;
  const most = wide ? 7 : who.length > 5 ? 4 : 5;
  return (
    <span data-guessed={choice} data-won={right || undefined} className={`flex min-w-0 items-center gap-2 rounded-[3px] bg-white/[.06] ${wide ? "min-h-12 w-full px-3 py-2" : "min-h-[32px] px-2 py-1"}`}>
      {(wide || !right) && <span className={`min-w-0 font-semibold leading-tight ${wide ? "flex-1 text-row" : "max-w-[150px] truncate text-body-small"} ${wrong ? "text-muted-foreground" : ""}`}>{calledAs(t, [choice])}</span>}
      <span className="flex flex-none flex-wrap gap-1.5">
        {who.slice(0, most).map((p) => (
          <span key={p.playerId} className="relative">
            <Who p={p} size={wide ? 28 : 23} dim={wrong} />
            {right && (
              <span className="absolute -bottom-1 -right-1 grid size-[13px] place-items-center rounded-full bg-good text-background">
                <Check className="size-[9px]" strokeWidth={4.5} aria-hidden />
              </span>
            )}
          </span>
        ))}
        {who.length > most && <span className="type-num self-center text-num-row text-muted-foreground">+{who.length - most}</span>}
      </span>
      {right && <b className="type-num flex-none text-num-row text-good">+{pays}</b>}
    </span>
  );
}
/** The choices somebody guessed, the right ones first, then the most guessed. */
export const guessesOf = (t: StoryPageItem): string[] =>
  Object.keys(t.picks)
    .filter((k) => t.picks[k].length)
    .sort((a, b) => Number(!!t.right?.includes(b)) - Number(!!t.right?.includes(a)) || t.picks[b].length - t.picks[a].length);

/** What it came to, in its picture: whoever it was; whoever it's about, on one from before questions named nobody. */
const facesOf = (t: StoryPageItem): { src: string | null; name: string }[] =>
  !t.right ? [] : t.photo ? [{ src: t.photo, name: t.who ?? "" }] : t.right.flatMap((k) => t.choices.filter((c) => c.key === k && c.person).map((c) => ({ src: c.photo, name: c.label }))).slice(0, 2);

export function Result({ t, line, who, pays, onOpen }: { t: StoryPageItem; line: string | null; who: (ids: string[]) => StoryPerson[]; pays: number; onOpen: () => void }) {
  const faces = facesOf(t);
  const guesses = guessesOf(t);
  return (
    <button type="button" data-story-one={t.id} data-answer={rightSays(t) ?? (t.none ? "none" : "open")} onClick={onOpen} className="nd-press flex min-h-[84px] w-full overflow-hidden rounded-[4px] bg-card text-left">
      {faces.length > 0 && (
        <span className={`flex flex-none gap-px self-stretch ${faces.length > 1 ? "w-[124px]" : "w-[84px]"}`}>
          {faces.map((f) => (
            <span key={f.name} className="relative min-w-0 flex-1">
              <Face src={f.src} name={f.name} className="absolute inset-0 size-full text-num-lead" />
            </span>
          ))}
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col justify-center px-3 py-2.5">
        <span className="flex items-start gap-1">
          <span className={`min-w-0 flex-1 leading-snug [text-wrap:pretty] ${t.right ? "text-body-small font-semibold text-muted-foreground" : "text-body font-semibold"}`}>{t.past}</span>
          <ChevronRight className="size-[18px] flex-none text-muted-foreground" aria-hidden />
        </span>
        {t.right && <b className="block text-num-lead font-extrabold leading-[1.08] tracking-[-.01em]">{calledAs(t, t.right)}</b>}
        {line && <span className={`type-small mt-1 block leading-snug ${t.right ? "text-muted-foreground" : "font-semibold"}`}>{line}</span>}
        {guesses.length > 0 && (
          <span className="mt-2 flex flex-wrap gap-1.5">
            {guesses.slice(0, 3).map((k) => (
              <Guessed key={k} t={t} choice={k} who={who(t.picks[k])} pays={pays} />
            ))}
            {guesses.length > 3 && <span className="self-center text-body-small text-muted-foreground">+{guesses.length - 3} more</span>}
          </span>
        )}
      </span>
    </button>
  );
}
