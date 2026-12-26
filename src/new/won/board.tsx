"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { called, namesOf, rowSays, runSays, wonLine } from "@/lib/game/whos-won-words";
import { leadingIn, tiedIn, winnersOf, winsIn, type WonBand, type WonGame, type WonRun } from "@/lib/game/whos-won";
import { inkOn } from "@/lib/people";
import { ordinal } from "../games";
import { NavLink } from "../nav";
import { paths } from "../routes";
import { FitName, roomFor } from "../ui/fit-line";
import { Again, count, Mark, mostIn, Poster, useColour, useWon } from "./pieces";

// Who's won, as the scoreboard (docs/design-round/whos-won.md, "Where everybody came"): the couch's faces across the top with how many each has won under
// them, held there as it scrolls, and a row a game, the newest first, in bands by season. A cell is a place; the winner's is a square in their own colour, so
// the number under a face is the squares under it. You're the first column, beside the games' names. Six fit at 390, 40 across each and never less, since
// a face is a tap; past that they slide sideways under your column and the names, which stay.

/** The table's own width, for how many faces it holds (the app's column is narrower than a wide phone). */
function useWidth() {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(390);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const read = () => setWidth(el.clientWidth || 390);
    read();
    const seen = new ResizeObserver(read);
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  return [box, width] as const;
}

const GUTTER = 16;
/** Room for a season's poster beside its games. */
const ART = 38;
/** Games drawn before the rest wait behind a row of their own. */
const FIRST = 20;

type Item = { k: "line"; id: string; says: ReactNode; band?: WonBand; first?: boolean; lit?: boolean } | { k: "game"; g: WonGame; band?: WonBand; lit?: boolean } | { k: "run"; r: WonRun } | { k: "foot"; g: WonGame } | { k: "average" };

/** The day a game ended, as people say one: with its year once it's another year's. */
const dayOf = (iso: string) => {
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }) });
};

export function Board({ onPerson, onSeason }: { onPerson: (id: string) => void; onSeason: (band: string) => void }) {
  const { w, me } = useWon();
  const colour = useColour();
  const [box, width] = useWidth();
  const [all, setAll] = useState(false);
  const head = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const [past, setPast] = useState<"start" | "between" | "end">("start");
  const s = winsIn(w);
  // Before anything's over, how many each is ahead in, where their wins will be.
  const rows: { i: number; won: number; average?: number | null }[] = s.total ? s.rows : leadingIn(w);
  const people = [...rows.filter((r) => r.i === me), ...rows.filter((r) => r.i !== me)].map((r) => r.i);
  const under = new Map(rows.map((r) => [r.i, r.won]));
  const you = people[0] === me;
  const counted = !s.total ? "Ahead in" : s.short && w.runs.length === 1 ? `${w.runs[0].part[1].replace(/^./, (c) => c.toUpperCase())} won` : "Games won";

  // On the narrowest phones the posters go, never the size of a face to tap.
  const bare = width < 360;
  const least = bare ? 88 : 118;
  const even = Math.floor((width - 2 * GUTTER - least) / Math.max(1, people.length));
  const slides = even < 40;
  // As wide as the longest of their names, where the games' names can spare it.
  const named = roomFor(people.map((i) => called(w, i, me)), 0) + 4;
  const col = slides ? Math.max(44, Math.min(named, 60)) : Math.min(Math.max(people.length < 4 ? 54 : 46, named), even);
  // Whatever the faces don't take is the games' names'.
  const label = slides ? least + 8 : width - 2 * GUTTER - col * people.length;
  // What stays put: the names, and your column when you have one.
  const fixed = GUTTER + label + (you ? col : 0);
  const rest = you ? people.slice(1) : people;
  // Slid to its end, it still stops on whole columns.
  const wide = slides ? rest.length * col + ((width - fixed) % col) : width - fixed;
  // More to the right fades out; people slid away to the left leave an edge behind them. Both go under a season's line and the last one's own row, which
  // stay the table's whole width.
  const more = slides && past !== "end";
  const edge = slides && past !== "start" && <span aria-hidden className="pointer-events-none absolute inset-y-0 z-[1] w-4 border-l border-edge bg-[linear-gradient(90deg,rgba(0,0,0,.55),transparent)]" style={{ left: fixed }} />;

  // Whole seasons: the older ones wait once there are twenty games up.
  const inBand = (id: string) => w.games.filter((g) => g.band === id).length + w.runs.filter((r) => r.band === id).length;
  const ids = w.bands.filter((b) => inBand(b.id)).map((b) => b.id);
  const upTo = (n: number) => ids.slice(0, n).reduce((k, id) => k + inBand(id), 0);
  const shown = all ? ids : ids.filter((_, i) => i === 0 || upTo(i) < FIRST);
  const waiting = ids.slice(shown.length).reduce((k, id) => k + w.games.filter((g) => g.band === id).length + w.runs.filter((r) => r.band === id).reduce((n, r) => n + r.games.length, 0), 0);
  const last = w.games[0] ?? null;
  const bandOf = (id: string) => w.bands.find((b) => b.id === id)!;
  const lead = last ? ((c) => (c.length ? colour(c[0]) : null))(winnersOf(last)) : null;
  // Their colour behind the last one's three rows, as one: as wide as what stays put.
  const lit = lead ? { backgroundImage: `linear-gradient(90deg, color-mix(in oklab, ${lead} 36%, transparent) 0%, transparent 96%)`, backgroundSize: `${fixed}px 100%`, backgroundRepeat: "no-repeat" } : undefined;
  const items: Item[] = [
    ...(last ? ([{ k: "line", id: "last", says: <><b className="mr-1.5 font-semibold text-foreground">The last one</b> {dayOf(last.ended!)}</>, first: true, lit: true }, { k: "game", g: last, band: bandOf(last.band), lit: true }, { k: "foot", g: last }] as Item[]) : []),
    ...shown.flatMap((id, i): Item[] => {
      const games = w.games.filter((g) => g.band === id && g !== last);
      const runs = w.runs.filter((r) => r.band === id);
      const b = bandOf(id);
      return games.length + runs.length ? [{ k: "line", id, says: last?.band === id ? `Also on ${b.name}` : b.name, band: b, first: !last && i === 0 }, ...games.map((g): Item => ({ k: "game", g })), ...runs.map((r): Item => ({ k: "run", r }))] : [];
    }),
    // One game's places are their own average.
    ...(waiting || w.games.length < 2 ? [] : ([{ k: "average" }] as Item[])),
  ];

  const cells = (x: Item, who: number[]) =>
    who.map((i) => (
      <span key={i} className="grid flex-none snap-start place-items-center py-1" style={{ width: col }} aria-hidden>
        {x.k === "game" ? <Cell g={x.g} i={i} /> : x.k === "run" ? <Weeks r={x.r} i={i} /> : x.k === "average" ? <Average n={rows.find((r) => r.i === i)?.average ?? null} you={i === me} /> : null}
      </span>
    ));
  /** What stays at the left of a row: its own ground, so what slides goes under it. */
  const held = (ground: typeof lit, content: ReactNode, x: Item) => (
    <span className="sticky left-0 z-[1] flex flex-none items-stretch bg-background" style={{ width: fixed, paddingLeft: GUTTER, ...ground }}>
      {content}
      {you && cells(x, [me])}
    </span>
  );
  /** A key moved to a face that was slid away: the faces have slid to show it, and their columns go with them. */
  const follow = () =>
    requestAnimationFrame(() => {
      if (!head.current || !body.current) return;
      body.current.scrollLeft = head.current.scrollLeft;
      head.current.scrollLeft = body.current.scrollLeft;
    });
  const faces = (who: number[]) =>
    who.map((i) => {
      const n = under.get(i) ?? 0;
      return (
        <button key={i} type="button" data-across={w.people[i].name} onClick={() => onPerson(w.people[i].id)} aria-label={`${called(w, i, me)}, ${s.total ? "won" : "ahead in"} ${n}. ${i === me ? "Your record" : `You and ${w.people[i].name}`}`} className="nd-press flex min-h-11 flex-none snap-start flex-col items-center pt-1" style={{ width: col }}>
          <Mark i={i} size={Math.min(38, col - 8)} />
          {/* (Two long names side by side never touch: one too long for its column steps down till it isn't.) */}
          <span className="mt-1.5 block text-center text-detail leading-none text-muted-foreground" style={{ width: col - 4 }}>
            <FitName px={col < 46 ? 11 : 12} least={8}>
              {called(w, i, me)}
            </FitName>
          </span>
          <b data-across-n className={`type-num mt-auto pt-2 text-num-lead ${n ? "" : "text-muted-foreground"}`}>
            {n}
          </b>
        </button>
      );
    });
  return (
    <div ref={box} data-board={people.length} data-slides={slides || undefined}>
      <div className="sticky top-14 z-[2] flex items-stretch border-b border-border bg-background/95 pb-2.5 pt-2 backdrop-blur-sm" style={{ paddingLeft: GUTTER }}>
        <span className="type-small flex flex-none items-end pb-0.5 text-muted-foreground" style={{ width: label }}>
          {counted}
        </span>
        {you && faces([me])}
        {edge}
        <div ref={head} onFocus={slides ? follow : undefined} className={`min-w-0 flex-1 overflow-hidden ${more ? "[mask-image:linear-gradient(to_left,transparent,#000_34px)]" : ""}`}>
          <div className="flex h-full" style={{ width: wide }}>
            {faces(rest)}
          </div>
        </div>
      </div>
      {/* (Its own ground, so nothing in it passes over the faces held above it.) */}
      <div className="relative isolate">
        {edge}
        {more && <span aria-hidden className="pointer-events-none absolute inset-y-0 right-0 z-[1] w-[34px] bg-[linear-gradient(to_left,var(--background),transparent)]" />}
        <div
          ref={body}
          data-slide={slides || undefined}
          className={`${items.length ? "border-b border-border" : ""} ${slides ? "snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" : ""}`}
          style={slides ? { scrollPaddingLeft: fixed } : undefined}
          onScroll={(e) => {
            const { scrollLeft: at, scrollWidth, clientWidth } = e.currentTarget;
            if (head.current) head.current.scrollLeft = at;
            setPast(at < 4 ? "start" : at > scrollWidth - clientWidth - 4 ? "end" : "between");
          }}
        >
          <div style={{ width: fixed + wide }}>
            {items.map((x) => {
              if (x.k === "game") {
                return (
                  <NavLink key={x.g.id} href={paths.gamePage(x.g.seasonId, x.g.id)} data-game-row={x.g.name} aria-label={rowSays(w, x.g, me)} className="nd-press flex min-h-11 items-stretch text-left">
                    {held(x.lit ? lit : undefined, <Name g={x.g} band={x.band} width={label} bare={bare} />, x)}
                    {cells(x, rest)}
                  </NavLink>
                );
              }
              if (x.k === "run")
                return (
                  <button key={x.r.id} type="button" data-run-row={x.r.name} onClick={() => onSeason(x.r.band)} aria-label={runSays(w, x.r, people, me)} className="nd-press flex min-h-[58px] w-full items-stretch text-left">
                    {held(undefined, <Label name={x.r.name} lines={[`of ${count(x.r.games.length, x.r.part[0], x.r.part[1])}`]} width={label} bare={bare} />, x)}
                    {cells(x, rest)}
                  </button>
                );
              if (x.k === "average")
                return (
                  <div key="average" data-average className="flex min-h-11 items-stretch border-t border-border">
                    {held(undefined, <span className="type-small flex flex-none items-center text-muted-foreground" style={{ width: label }}>Average place</span>, x)}
                    {cells(x, rest)}
                  </div>
                );
              const line = x.k === "line";
              return (
                // (Over the row under it, which its season's poster stands beside.)
                <div key={line ? `line:${x.id}` : "foot"} className={`sticky left-0 z-[2] ${line ? "pointer-events-none" : ""} ${line && !x.first ? "border-t border-border" : ""}`} style={{ width, ...(line && !x.lit ? {} : lit) }}>
                  {line ? (
                    <div className="relative flex min-h-[30px] items-end pb-1" style={{ paddingLeft: GUTTER, paddingRight: GUTTER }}>
                      {x.band && !bare && (
                        <span className="absolute top-2.5" style={{ left: GUTTER }}>
                          <Poster b={x.band} w={28} />
                        </span>
                      )}
                      <span className="type-small pt-2 text-muted-foreground" style={{ paddingLeft: x.band && !bare ? ART : 0 }}>
                        {x.says}
                      </span>
                    </div>
                  ) : (
                    <div data-last className="flex min-h-[52px] items-center justify-between gap-3 py-1 pr-2" style={{ paddingLeft: GUTTER }}>
                      <span className="text-pretty text-body-small leading-snug">{wonLine(w, x.g, me)}</span>
                      <Again g={x.g} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      {waiting > 0 && (
        <button type="button" data-older={waiting} onClick={() => setAll(true)} className="nd-press flex min-h-12 w-full items-center gap-2 border-b border-border px-4 text-left text-row font-semibold">
          <span className="flex-1">{count(waiting, "older game")}</span>
          <ChevronDown className="size-[18px] flex-none text-muted-foreground" aria-hidden />
        </button>
      )}
    </div>
  );
}

/** A game's name beside its places: whole, on as many lines as it takes. Under it, what the cells can't say: what it was on, and somebody with no column of
 *  their own who won it. `band`: the last one, which isn't under its season's line, so it says which; who won it is the line under it. */
function Name({ g, band, width, bare }: { g: WonGame; band?: WonBand; width: number; bare: boolean }) {
  const { w, me } = useWon();
  const ids = winnersOf(g);
  const gone = ids.filter((i) => w.people[i].gone);
  const won = band || !gone.length ? null : gone.length === ids.length ? `${namesOf(w, gone, me)} won` : `Shared with ${namesOf(w, gone, me)}`;
  return <Label name={g.name} lines={[band?.name, g.on, won, g.nobody ? "Nobody scored" : g.together ? "Together" : null]} width={width} bare={bare} art={band} />;
}
function Label({ name, lines, width, bare, art }: { name: string; lines: (string | null | undefined)[]; width: number; bare: boolean; art?: WonBand }) {
  // A long word goes a little smaller before it breaks ("Championship" beside six faces).
  const longest = Math.max(...name.split(/[\s-]+/).map((x) => x.length));
  const px = Math.max(11, Math.min(13, Math.floor((130 * (width - (bare ? 0 : ART) - 4)) / (longest * 7.5)) / 10));
  return (
    <span className="relative flex flex-none flex-col justify-center py-1.5 pr-1" style={{ width, paddingLeft: bare ? 0 : ART }}>
      {art && !bare && (
        <span className="absolute left-0 top-0.5">
          <Poster b={art} w={28} />
        </span>
      )}
      <b className="hyphens-auto text-body-small font-semibold leading-[1.15] [overflow-wrap:break-word]" lang="en" style={px < 13 ? { fontSize: px } : undefined}>
        {name}
      </b>
      {lines.filter(Boolean).map((l) => (
        <small key={l} className="mt-0.5 block text-badge leading-[1.15] text-muted-foreground">
          {l}
        </small>
      ))}
    </span>
  );
}

const QUIET = "font-semibold text-muted-foreground";

/** Where somebody came: the winner's in their own colour, yours in the ink, everybody else's quiet; a dash for whoever wasn't in it, or a game with no places. */
function Cell({ g, i }: { g: WonGame; i: number }) {
  const { me } = useWon();
  const colour = useColour();
  const n = g.at[i];
  if (n !== null && g.together) return <small data-place="" className="text-badge text-muted-foreground">{g.together === "open" ? "–" : g.together}</small>;
  if (n === null || g.nobody)
    return (
      <span data-place="" className="type-num text-row text-muted-foreground/60">
        –
      </span>
    );
  const won = n === 1;
  return (
    <span data-place={n} data-won={won || undefined} className={`grid place-items-center text-center ${won ? "h-[34px] w-[37px] rounded-[3px]" : i === me ? "" : "text-muted-foreground"}`} style={won ? ((c) => ({ background: c ?? undefined, color: inkOn(c ?? "") }))(colour(i)) : undefined}>
      <span>
        {/* eslint-disable-next-line design-system/no-hand-typed-size -- a place in a cell: a row's 15 is hard to find across six columns, a column's 22 leaves no room for "tied" */}
        <b className={`type-num block text-[18px] ${won || i === me ? "" : "font-semibold"}`}>{ordinal(n)}</b>
        {tiedIn(g, i) && <small className="mt-px block text-badge leading-none">tied</small>}
      </span>
    </span>
  );
}

/** How many of a season's weeks somebody won: a count, with its word, never a place or a square. Whoever has the most, and you, in the ink. */
function Weeks({ r, i }: { r: WonRun; i: number }) {
  const { me } = useWon();
  const most = mostIn(r);
  const n = most.find((x) => x.i === i)?.n ?? 0;
  if (!r.played[i]) return <span className="type-num text-row text-muted-foreground/60">–</span>;
  return (
    <span className={`text-center ${i === me || (n > 0 && n === most[0].n) ? "" : "text-muted-foreground"}`} data-weeks={n}>
      {/* eslint-disable-next-line design-system/no-hand-typed-size -- as a place in a cell is */}
      <b className="type-num block text-[18px]">{n}</b>
      <small className="mt-0.5 block text-badge leading-none text-muted-foreground">won</small>
    </span>
  );
}

function Average({ n, you }: { n: number | null; you: boolean }) {
  return <b className={`type-num text-num-row ${you ? "" : QUIET}`}>{n == null ? "–" : n.toFixed(1)}</b>;
}
