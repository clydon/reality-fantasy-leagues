"use client";

// A night we watch together, on its day (docs/design-round/show-games-tab-spec.md, 3 and 8; league-games-spec.md, 8): its picture with what it is and the hour,
// who's in, and one button. Before it starts that's "I'm in", a quiet mark: seen here, told to nobody. Once it's on it's Watch along. It knows nothing of what
// it's a night of; whoever draws it hands the picture, the hour's words and what a tap does.

import { type ReactNode } from "react";
import { Check } from "lucide-react";
import { someNamed } from "@/lib/game/people-named";
import { Avatar } from "../../ui/bars";
import { Btn } from "../../ui/parts";

const COUNT = ["Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"];
export interface NightPerson {
  id: string;
  /** "You" is yours. */
  name: string;
}
/** Who's in: by name, or how many once their faces are three. */
export function inWords(xs: NightPerson[]): string {
  if (!xs.length) return "Nobody’s in yet";
  if (xs.length === 1 && xs[0].name === "You") return "Just you so far";
  if (xs.length > 2) return `${COUNT[xs.length - 3] ?? xs.length} of you are in`;
  return `${someNamed(xs.map((x) => x.name))} ${xs.length === 1 ? "is" : "are"} in`;
}

/** `big` over `small` on the hour's plate ("8 PM", "Tonight"). `people`: who's in, or once it's on who's watching. `watch`: it's on, and how to watch it. */
export function NightCard({ picture, title, big, small, on, people, mine, onOpen, onMine, watch }: { picture: ReactNode; title: string; big: string; small: string; on: boolean; people: NightPerson[]; mine: boolean; /** What it is: a tap on its picture. */ onOpen: () => void; onMine: () => Promise<unknown> | void; watch?: { must: boolean; go: () => void } }) {
  const faces = people.length > 0 && (
    <span className="flex flex-none gap-[5px]" aria-hidden>
      {people.slice(0, 5).map((p) => (
        <Avatar key={p.id} id={p.id} name={p.name} size={24} />
      ))}
    </span>
  );
  return (
    <article data-night-card={on ? "on" : "before"} className="overflow-hidden rounded-[4px] bg-card">
      <button type="button" data-night-open onClick={onOpen} aria-label={`${title}, ${small} ${big}`} className="relative isolate flex h-[104px] w-full items-end overflow-hidden text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground">
        <span aria-hidden className="absolute inset-0 -z-[2]">{picture}</span>
        <span aria-hidden className="absolute inset-0 -z-[1] bg-[linear-gradient(180deg,rgba(11,14,21,.1),rgba(11,14,21,.78))]" />
        <b className="type-caption px-3 pb-2.5 text-num text-white [text-shadow:0_1px_2px_rgba(0,0,0,.5)]">{title}</b>
        <span className="absolute right-3 top-4 min-w-[104px] bg-background px-4 py-2 text-center shadow-[0_8px_20px_rgba(0,0,0,.45)] [clip-path:polygon(9px_0,100%_0,calc(100%_-_9px)_100%,0_100%)]">
          <span className="type-num block whitespace-nowrap text-num">{big}</span>
          <span className="mt-1 block whitespace-nowrap text-badge text-muted-foreground">{small}</span>
        </span>
      </button>
      {watch ? (
        <div className="px-3.5 pb-3.5 pt-3">
          {people.length > 0 && (
            <span className="mb-3 flex min-h-6 items-center gap-2">
              {faces}
              <span className="min-w-0 flex-1 text-pretty text-body-small text-muted-foreground">{`${someNamed(people.map((p) => p.name))} ${people.length === 1 && people[0].name !== "You" ? "is" : "are"} watching`}</span>
            </span>
          )}
          <Btn tone={watch.must ? "must" : "optional"} wide data-night-watch onClick={watch.go}>
            Watch along
          </Btn>
        </div>
      ) : (
        <div className="px-3.5 pb-1.5 pt-2.5">
          <div className="flex items-center gap-2">
            <b className="type-head min-w-0 flex-1">Who’s watching?</b>
            <Btn data-night-in={mine ? "yes" : "no"} aria-pressed={mine} action={onMine} className={`h-11! flex-none gap-1.5 px-4 ${mine ? "chosen! outline-0!" : ""}`}>
              {mine && <Check className="size-4" aria-hidden />}
              {mine ? "You’re in" : "I’m in"}
            </Btn>
          </div>
          <div className="flex min-h-10 items-center gap-2 pb-1">
            {faces}
            <span className="min-w-0 flex-1 text-pretty text-body-small text-muted-foreground">{inWords(people)}</span>
          </div>
        </div>
      )}
    </article>
  );
}
