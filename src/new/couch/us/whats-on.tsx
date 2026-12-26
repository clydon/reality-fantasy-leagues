"use client";

import { Fragment, type ReactNode } from "react";
import { ChevronRight, Plus } from "lucide-react";
import { unbroken } from "@/lib/game/show-words";
import { Pictogram } from "../gallery-bold/icons";
import { NavLink } from "../../nav";

// What's on: our games, a line each, under how long each lasts (docs/design-round/league-games-spec.md, 6): tonight, this week, all season. One panel and
// one kind of line, whatever's played. It's handed its lines whole: what a game is called, how it stands in words, and where it opens.

/** One of our games. */
export interface OnLine {
  id: string;
  /** Its picture (couch/gallery-bold/icons.tsx); none on a show's, where the castaways are the picture and a long name has the room. */
  icon?: string;
  name: ReactNode;
  /** How it stands, in words ("You're ahead of Riley, 31 to 22"), never two bare numbers; or who's in it. */
  says?: ReactNode;
  /** Something to know before it's opened ("Book spoilers"), under how it stands. */
  tag?: ReactNode;
  /** Something of yours to do in it: the dot. */
  due?: boolean;
  /** Its page; `onOpen` instead where a tap opens something over this one. */
  href?: string;
  onOpen?: () => void;
  /** Just before its page opens (the week it was opened from, kept for Back). */
  onLeave?: () => void;
  /** What stands at its end instead of the arrow (Join, Show). */
  end?: ReactNode;
  /** Its line whole, where it's more than a line (a show's, with everybody's faces under its name): drawn as it's handed over. */
  whole?: ReactNode;
}
export interface OnGroup {
  key: string;
  /** "Tonight", "This week", "All season". */
  label: string;
  /** At the label's end: what the numbers down that side are ("Ep 5"). */
  aside?: ReactNode;
  lines: OnLine[];
}

const LINE = "nd-press flex min-h-[68px] min-w-0 flex-1 items-center gap-3 py-2 pl-3.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground";
/** A game's line: its picture, its name, how it stands, and the way in. */
export function GameLine({ x }: { x: OnLine }) {
  const body = (
    <>
      {x.icon && (
        <span className="relative grid size-10 flex-none place-items-center rounded-[3px] bg-secondary">
          <Pictogram id={x.icon} className="size-6" />
          {x.due && <i aria-hidden className="absolute -right-[3px] -top-[3px] size-[9px] rounded-full bg-chyron-line ring-2 ring-card" />}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <b className="type-row block text-pretty" data-on-name>
          {x.name}
        </b>
        {x.says && (
          <span className="mt-0.5 block text-pretty text-detail text-muted-foreground" data-on-says>
            {typeof x.says === "string" ? unbroken(x.says) : x.says}
          </span>
        )}
        {x.tag && <span className="mt-1.5 block">{x.tag}</span>}
      </span>
      {!x.end && (x.href || x.onOpen) && <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />}
    </>
  );
  return (
    // (`game-<id>`: what a game preview and a link into the page look for.)
    <div id={`game-${x.id}`} data-on={x.id} data-due={x.due ? "yes" : undefined} className="flex items-center gap-3 border-t border-border pr-3.5 first:border-t-0">
      {x.href ? (
        <NavLink href={x.href} onClick={x.onLeave} className={LINE}>
          {body}
        </NavLink>
      ) : x.onOpen ? (
        <button type="button" onClick={x.onOpen} className={LINE}>
          {body}
        </button>
      ) : (
        <span className={LINE.replace("nd-press ", "")}>{body}</span>
      )}
      {x.end && <span className="flex-none">{x.end}</span>}
    </div>
  );
}

/** Some of our games under one heading, a line each: what else we played in a week that's over. */
export const GameLines = ({ title, lines }: { title: string; lines: OnLine[] }) => (
  <section className="pt-8" data-game-lines={lines.length}>
    <h2 className="type-section">{title}</h2>
    <div className="mt-4 overflow-hidden rounded-[4px] bg-card">
      {lines.map((x) => (
        <GameLine key={x.id} x={x} />
      ))}
    </div>
  </section>
);

/** The one place a game starts, beside the list of what's on. */
export const StartAGame = ({ onStart }: { onStart: () => void }) => (
  <button type="button" data-start-a-game onClick={onStart} className="nd-press -my-2 flex h-11 flex-none items-center gap-1.5 rounded-[3px] bg-card px-3 text-row font-bold outline-1 -outline-offset-1 outline-edge focus-visible:outline-2 focus-visible:outline-foreground">
    <Plus className="size-[18px]" aria-hidden />
    Start a game
  </button>
);

/** `lead`: what stands over the list (a night we watch together). `empty`: said where there's nothing on. `onStart` none: nothing can be started now. */
export function WhatsOn({ title = "What’s on", groups, lead, empty, onStart, foot }: { title?: string; groups: OnGroup[]; lead?: ReactNode; empty?: ReactNode; onStart?: () => void; foot?: ReactNode }) {
  const some = groups.filter((g) => g.lines.length);
  if (!some.length && !lead && !empty && !onStart && !foot) return null;
  return (
    <section className="pt-8" data-whats-on={some.reduce((n, g) => n + g.lines.length, 0)}>
      <div className="flex items-end justify-between gap-3">
        <h2 className="type-section">{title}</h2>
        {onStart && <StartAGame onStart={onStart} />}
      </div>
      <div className="mt-4 flex flex-col gap-3">
        {lead}
        {some.length > 0 || foot ? (
          <div className="overflow-hidden rounded-[4px] bg-card [&>*:first-child]:border-t-0">
            {some.map((g, i) => (
              <div key={g.key} data-on-group={g.key}>
                <h3 className={`type-label flex items-baseline justify-between gap-3 bg-foreground/[0.04] px-3.5 py-2 text-muted-foreground ${i ? "border-t border-border" : ""}`}>
                  {g.label}
                  {g.aside && <span className="text-badge normal-case tracking-normal">{g.aside}</span>}
                </h3>
                {g.lines.map((x) => (x.whole ? <Fragment key={x.id}>{x.whole}</Fragment> : <GameLine key={x.id} x={x} />))}
              </div>
            ))}
            {foot}
          </div>
        ) : (
          !lead && empty && <p className="text-row text-muted-foreground">{empty}</p>
        )}
      </div>
    </section>
  );
}
