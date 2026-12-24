"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { gamesBetween, type Against, type PlayedGame, type WinRow } from "@/lib/game/couch-standings";
import { ordinal } from "../games";
import { NavLink } from "../nav";
import { paths } from "../routes";
import { Avatar } from "../ui/bars";
import { Btn } from "../ui/parts";
import { openCouchSheet } from "./couch-sheets";

// The one table for people (docs/design-round/look-couch-spec.md, "One row for a person"): Power rankings, Head to head, the Trophy shelf, Your
// record and the public pool. Place, face, name with the rest small under it, and the page's own number large at the right edge under what it
// counts. Yours has the white ring and nothing else. What's behind a number opens under its row, one at a time.

export interface PeopleRow {
  id: string;
  name: string;
  /** Their place, where the table is a ranking (level: the same number twice); null for somebody it can't rank yet. */
  place?: number | null;
  you?: boolean;
  n: ReactNode;
  /** The rest, small. */
  sub?: ReactNode;
  /** Right after their name: which way they've gone. */
  by?: ReactNode;
  /** What the number's made of. */
  open?: () => ReactNode;
  /** There are people between this row and the one before it who aren't sent (a big pool's: the top ten, then you). */
  apart?: boolean;
}

/** `head`: what the number counts, over its column. Past eight people the first six stand (`first`), and you, and the rest are a tap away (`all`: what
 *  that's called, where the rows aren't everybody). `title`: a few words over it, on a page with more than one list. */
export function PeopleTable({ rows, head, title, data, all: rest, first = 6, className = "" }: { rows: PeopleRow[]; head: string; title?: string; data?: string; all?: string; first?: number; className?: string }) {
  const [opened, setOpened] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const opens = rows.some((r) => r.open);
  const long = rows.length > first + 2 && !all;
  const shown = long ? rows.filter((r, i) => i < first || r.you) : rows;
  return (
    <div data-people-table={data} className={className}>
      <div className="flex flex-wrap items-end justify-between gap-x-3 px-4 pb-1.5">
        {title && <h2 className="pl-3.5 text-detail font-semibold text-muted-foreground">{title}</h2>}
        <span className="type-small ml-auto text-muted-foreground">{head}</span>
      </div>
      <ul className="mx-4 rounded-[4px] bg-card">
        {shown.map((r, i) => {
          const on = opened === r.id;
          const gap = r.apart || (long && i > 0 && rows.indexOf(r) > rows.indexOf(shown[i - 1]) + 1);
          return (
            <li key={r.id} data-person-row={r.name} data-place={r.place ?? undefined} data-you={r.you || undefined} className={gap ? "border-t-4 border-background" : "border-t border-border first:border-t-0"}>
              <Row r={r} on={on} opens={opens} onClick={r.open ? () => setOpened(on ? null : r.id) : undefined} />
              {on && r.open && (
                <div data-person-behind={r.name} className="nd-unfold px-3 pb-3">
                  <div className="rounded-[3px] bg-background/60">{r.open()}</div>
                </div>
              )}
            </li>
          );
        })}
        {long && (
          <li className="border-t border-border">
            <button type="button" data-people-all onClick={() => setAll(true)} className="nd-press flex min-h-12 w-full items-center gap-2 px-3 text-left text-row font-semibold">
              <span className="flex-1">{rest ?? `All ${rows.length}`}</span>
              <ChevronDown className="size-[18px] flex-none text-muted-foreground" aria-hidden />
            </button>
          </li>
        )}
      </ul>
    </div>
  );
}

/** `opens`: some row here does, so the numbers stay in one column under each other where this one doesn't. */
function Row({ r, on, opens, onClick }: { r: PeopleRow; on: boolean; opens: boolean; onClick?: () => void }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag {...(onClick ? { type: "button" as const, onClick, "aria-expanded": on } : {})} className={`${onClick ? "nd-press" : ""} flex min-h-[62px] w-full items-center gap-3 px-3 py-2 text-left`}>
      {/* "1st", never "1": there's a bare number at the row's other end. */}
      {r.place !== undefined && <span className={`type-num w-8 flex-none text-num-row ${r.you ? "" : "text-muted-foreground"}`}>{r.place === null ? "–" : ordinal(r.place)}</span>}
      <span className={`flex-none rounded-[3px] ${r.you ? "outline-2 outline-offset-1 outline-foreground" : ""}`}>
        <Avatar id={r.id} name={r.name} size={36} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex min-w-0 items-center gap-1.5">
          <b className="type-row min-w-0 truncate">{r.you ? "You" : r.name}</b>
          {r.by && <span className="flex-none">{r.by}</span>}
        </span>
        {r.sub && <small className="type-small block text-pretty text-muted-foreground">{r.sub}</small>}
      </span>
      <b data-person-n className="type-num flex-none text-num-lead">
        {r.n}
      </b>
      {opens && <ChevronDown className={`-ml-1 size-[18px] flex-none text-muted-foreground transition-transform motion-reduce:transition-none ${onClick ? "" : "invisible"} ${on ? "rotate-180" : ""}`} aria-hidden />}
    </Tag>
  );
}

/** What stands at the top of a page about people: what's true, said the way you'd say it, and one line more. */
export function Said({ children, line, data }: { children: ReactNode; line?: ReactNode; data?: string }) {
  return (
    <section data-said={data} className="px-4 pb-5 pt-5">
      <h2 className="type-caption italic text-balance text-headline leading-[.95]">{children}</h2>
      {line && <p className="mt-2 type-body text-pretty text-muted-foreground">{line}</p>}
    </section>
  );
}

/** "Riley", "You and Riley", "Riley, Sam and 2 more"; `have`: the verb after them ("have", "has"). */
export function whoLeads(rows: { userId: string; name: string }[], me: string): { who: string; many: boolean; you: boolean } {
  const names = [...rows].sort((a, b) => Number(b.userId === me) - Number(a.userId === me)).map((r) => (r.userId === me ? "You" : r.name));
  const you = names[0] === "You";
  const who = names.length < 3 ? names.join(" and ") : names.length === 3 ? `${names[0]}, ${names[1]} and ${names[2]}` : `${names[0]}, ${names[1]} and ${names.length - 2} more`;
  return { who, many: names.length > 1 || you, you };
}

/** Where somebody comes in their finished games: "usually 2nd" when it's that at least half the time, else "about 3rd on average"; one game is just
 *  where it was. */
export const usualWords = (w: WinRow | undefined) => (!w?.of || w.average == null ? null : w.of === 1 ? `came ${ordinal(w.best!)}` : w.usual != null ? `usually ${ordinal(w.usual)}` : `about ${ordinal(Math.round(w.average))} on average`);

/** Somebody's finished games, small ("Won 4 of 5 games", "Won none of 5 games"). */
export const winsWords = (w: WinRow | undefined) => (!w || !w.of ? null : `Won ${w.won || "none"} of ${w.of} ${w.of === 1 ? "game" : "games"}`);

/** A line a game, under somebody's number: the game, its season, and who finished where. A tap is that game's page. */
export function GameLine({ game, end, sub }: { game: PlayedGame; end: ReactNode; sub?: string }) {
  return (
    <NavLink href={paths.gamePage(game.seasonId, game.leagueId)} data-behind-game={game.name} className="nd-press flex min-h-[46px] items-center gap-3 border-t border-border px-3 py-1.5 first:border-t-0">
      <span className="min-w-0 flex-1">
        <b className="block truncate text-body-small font-semibold">{game.name}</b>
        <small className="type-small block truncate text-muted-foreground">{[game.label, game.span, sub ?? (game.ended ? null : "still going")].filter(Boolean).join(" · ")}</small>
      </span>
      <span className="flex-none">{end}</span>
    </NavLink>
  );
}

/** The last line under somebody's number: who they are, on their own card. */
export function SeePerson({ couchId, userId, name }: { couchId: string; userId: string; name: string }) {
  return (
    <button type="button" data-see-person={name} onClick={() => openCouchSheet({ kind: "person", couchId, userId })} className="nd-press flex min-h-11 w-full items-center gap-1 border-t border-border px-3 text-left text-body-small font-semibold">
      <span className="flex-1">What {name} watches</span>
      <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

/** A read that never came: what didn't load, and the way to ask again, in place of a pulse that goes on for good. */
export function DidntLoad({ again }: { again: () => unknown }) {
  return (
    <div data-didnt-load className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <p className="type-body text-muted-foreground">That didn&rsquo;t load.</p>
      <Btn small action={again}>
        Try again
      </Btn>
    </div>
  );
}

/** You against each of them (couch-standings.ts againstEach) as the table's rows: how many of your finished games you came out higher in, and the score.
 *  `rest`: whoever you've no game with yet, after them. */
export function againstRows(a: { rows: Against[]; soFar: boolean }, open: (r: Against) => ReactNode, rest: { userId: string; name: string }[] = []): PeopleRow[] {
  const games = (n: number) => `${n} ${n === 1 ? "game" : "games"}`;
  return [
    ...a.rows.map((r) => ({
      id: r.userId,
      name: r.name,
      n: r.games ? `${r.won}–${r.lost}` : "–",
      sub: r.games ? `${a.soFar ? "You’re ahead" : "You finished higher"} in ${r.won} of ${r.games}${r.tied ? `, level in ${r.tied}` : ""}` : `${games(r.going)} still going`,
      open: () => open(r),
    })),
    ...rest.map((r) => ({ id: r.userId, name: r.name, n: "–", sub: "No game together yet" })),
  ];
}
/** Whose is which, over the scores. */
export const AGAINST_HEAD = "You–them";

/** Every game two people have played against each other: yours first, whoever finished higher in the ink. */
export function Between({ played, me, them, name, couchId }: { played: PlayedGame[]; me: string; them: string; name: string; couchId?: string | null }) {
  const games = gamesBetween(played, me, them);
  if (!games.length) return <p className="type-small px-3 py-3 text-muted-foreground">No game together yet.</p>;
  const place = (n: number, up: boolean) => <b className={`type-num text-num-row ${up ? "text-foreground" : "font-semibold text-muted-foreground"}`}>{ordinal(n)}</b>;
  return (
    <>
      <div className="flex justify-end gap-0 px-3 pb-1 pt-2 text-badge text-muted-foreground" aria-hidden>
        <span className="w-11 text-right">You</span>
        <span className="w-14 truncate text-right">{name}</span>
      </div>
      {games.map(({ game, mine, theirs }) => (
        <GameLine
          key={game.leagueId}
          game={game}
          end={
            <span className="flex" aria-label={`You ${ordinal(mine)}, ${name} ${ordinal(theirs)}`}>
              <span className="w-11 text-right">{place(mine, mine <= theirs)}</span>
              <span className="w-14 text-right">{place(theirs, theirs <= mine)}</span>
            </span>
          }
        />
      ))}
      {couchId && <SeePerson couchId={couchId} userId={them} name={name} />}
    </>
  );
}
