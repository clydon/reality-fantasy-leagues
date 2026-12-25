"use client";

import { createContext, useContext, type ReactNode } from "react";
import { ChevronRight, RotateCcw } from "lucide-react";
import { called, cameWords, howLine, meIn, namesOf, onWords, wonWords } from "@/lib/game/whos-won-words";
import { fieldIn, tiedIn, winnersOf, type Between as Pair, type Won, type WonBand, type WonGame, type WonRun } from "@/lib/game/whos-won";
import { openStartGame } from "../couch/start-game";
import type { CouchHub } from "../data";
import { ordinal } from "../games";
import { NavLink } from "../nav";
import { paths } from "../routes";
import { useLook } from "../show/people-look";
import { colourField } from "../sports/team-field";
import { Avatar } from "../ui/bars";
import { ShowArt } from "../ui/show-bar";

// Who's won's shared pieces (docs/design-round/whos-won.md): a face, a season's picture, a game's result, a season's one-week games, a season that's still
// on, and two people game by game. Every number and sentence is lib/game/whos-won.ts's and whos-won-words.ts's.

/** What's being read and by whom, for every piece of the page. */
export interface Read {
  w: Won;
  /** The whole of it, where `w` is one season's. */
  all: Won;
  /** Whoever's reading, in the read's numbers; -1: not in any of it. */
  me: number;
  couchId: string | null;
  again: CouchHub["again"];
}
const Ctx = createContext<Read | null>(null);
export function WonRead({ won, all = won, me, couchId, again, children }: { won: Won; all?: Won; me: string; couchId: string | null; again: CouchHub["again"]; children: ReactNode }) {
  return <Ctx.Provider value={{ w: won, all, me: meIn(won, me), couchId, again }}>{children}</Ctx.Provider>;
}
export const useWon = () => useContext(Ctx)!;

export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** A person's colour across a stretch of the page, from the left, gone by its foot. */
export const wash = (colour: string, reach = 74) => `linear-gradient(180deg, transparent 45%, var(--background) 100%), linear-gradient(100deg, color-mix(in oklab, ${colour} 44%, transparent) 0%, transparent ${reach}%)`;
/** What somebody wears here: their own, on the couch or only in the game; nothing for a computer player or somebody who's left. */
export function useColour() {
  const look = useLook();
  const { w } = useWon();
  return (i: number) => ((p) => (p.gone && p.gone !== "guest" ? null : look.colour(p.id)))(w.people[i]);
}

/** Somebody's face: yours ringed, somebody's who has left in no colour. */
export function Mark({ i, size }: { i: number; size: number }) {
  const { w, me } = useWon();
  const p = w.people[i];
  return (
    <span data-mark={p.name} className={`block flex-none rounded-[3px] ${i === me ? `outline-2 outline-foreground ${size > 40 ? "outline-offset-2" : "outline-offset-1"}` : ""} ${p.gone === "left" ? "opacity-70 grayscale" : ""}`}>
      <Avatar id={p.id} name={p.name} size={size} bot={p.gone === "bot"} />
    </span>
  );
}

/** Whoever won a game: one face, or the ones who shared it, touching, so a shared game never reads as two. */
export function Marks({ ids, size }: { ids: number[]; size: number }) {
  if (ids.length === 1) return <Mark i={ids[0]} size={size} />;
  const shown = ids.slice(0, 3);
  const step = Math.round(size * (shown.length > 2 ? 0.5 : 0.8));
  return (
    <span className="relative block flex-none" style={{ width: size + step * (shown.length - 1), height: size }}>
      {shown.map((i, k) => (
        <span key={i} className={`absolute top-0 rounded-[3px] ${size > 40 ? "shadow-[0_0_0_4px_var(--card)]" : "shadow-[0_0_0_3px_var(--background)]"}`} style={{ left: k * step, zIndex: shown.length - k }}>
          <Mark i={i} size={size} />
        </span>
      ))}
    </span>
  );
}

/** A season as its poster. */
export function Poster({ b, w }: { b: WonBand; w: number }) {
  return (
    <span className="block flex-none overflow-hidden rounded-[2px] bg-secondary" style={{ width: w, height: Math.round(w * 1.46) }}>
      <ShowArt seasonId={`won-${b.id}`} artUrl={b.art} name={b.name} bare className="size-full" />
    </span>
  );
}

/** The page's sentence. */
export function Headline({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <h2 className={`type-caption text-balance text-headline italic leading-[.93] max-[359px]:text-headline-card ${className}`}>{children}</h2>;
}

const Chevron = () => <ChevronRight className="-mr-1 size-[18px] flex-none text-muted-foreground" aria-hidden />;

/** The same game on what's next: the show's next season, or this one's next stretch. */
export function Again({ g }: { g: WonGame }) {
  const { again, couchId } = useWon();
  const on = again.find((a) => a.leagueId === g.id);
  if (!on) return null;
  return (
    <button type="button" data-again={g.id} onClick={() => openStartGame({ seasonId: on.seasonId, couchId, again: g.id })} className="nd-press type-row pointer-events-auto flex min-h-11 flex-none items-center gap-1.5 rounded-[3px] px-2 py-1">
      <RotateCcw className="size-4 flex-none" aria-hidden />
      <span className="max-w-[150px] text-left leading-tight">
        Play it again
        <small className="type-small block font-normal text-muted-foreground">on {on.label}</small>
      </span>
    </button>
  );
}

// ---------- a season that's still on ----------

/** A season you haven't seen the end of, whether or not it has one yet: who's ahead where you are. A tap is its games. */
export function OnRow({ band }: { band: WonBand }) {
  const { w, me } = useWon();
  const games = w.on.filter((g) => g.band === band.id);
  const [g] = games;
  const href = games.length === 1 ? paths.gamePage(g.seasonId, g.id) : band.league && new Set(games.map((x) => x.seasonId)).size > 1 ? paths.league(band.league, "games") : paths.show(g.seasonId, "games");
  return (
    <NavLink href={href} data-on={band.name} className="nd-press flex w-full items-center gap-3.5 border-t border-border px-4 py-3 text-left">
      <Poster b={band} w={34} />
      <span className="min-w-0 flex-1">
        <b className="type-head block">{band.name}</b>
        <span className="mt-0.5 block text-pretty text-body-small leading-snug text-muted-foreground">{onWords(w, games, me)}</span>
      </span>
      <Chevron />
    </NavLink>
  );
}
/** The bands with something still on, in the read's order. */
export const onBands = (w: Won): WonBand[] => w.bands.filter((b) => w.on.some((g) => g.band === b.id));

// ---------- one finished game, on its season's page ----------

/** Everybody after whoever won, in the order they came, each over their place. */
function After({ g }: { g: WonGame }) {
  const { w, me } = useWon();
  const rest = g.at.flatMap((p, i) => (p !== null && p > 1 ? [{ i, p }] : [])).sort((a, b) => a.p - b.p || Number(b.i === me) - Number(a.i === me));
  // Past six of them, the first few, you, and how many more.
  const few = rest.length <= 6 ? rest : rest.filter((r, k) => k < 4 || r.i === me).slice(0, 5);
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-2" aria-label={rest.map((r) => `${called(w, r.i, me)} ${ordinal(r.p)}`).join(", ")}>
      {few.map(({ i, p }) => (
        <span key={i} data-after={w.people[i].name} className="flex flex-col items-center" aria-hidden>
          <Mark i={i} size={32} />
          <b className={`type-num mt-2 text-num-row ${i === me ? "" : "font-semibold text-muted-foreground"}`}>{ordinal(p)}</b>
        </span>
      ))}
      {rest.length > few.length && <span className="type-small self-center text-muted-foreground">{`and ${rest.length - few.length} more`}</span>}
    </span>
  );
}

/** A finished game: whose it was, in their colour, by how much, and everybody after them. */
export function Result({ g }: { g: WonGame }) {
  const { w, me, again } = useWon();
  const colour = useColour();
  const ids = [...winnersOf(g)].sort((a, b) => Number(b === me) - Number(a === me));
  const fill = (i: number) => ((c) => (c ? `color-mix(in oklab, ${c} 34%, transparent)` : "transparent"))(colour(i));
  const next = again.some((a) => a.leagueId === g.id);
  const rest = fieldIn(g) > 2 && !g.together && !g.nobody;
  // Two of you, and who came second is who didn't win: only where you came, when it was you.
  const came = rest ? null : cameWords(g, me);
  return (
    <article
      data-result={g.name}
      className="relative overflow-hidden rounded-[6px] bg-card"
      style={!ids.length ? undefined : { backgroundImage: ids.length > 1 ? `linear-gradient(100deg, ${fill(ids[0])} 0%, ${fill(ids[1])} 34%, transparent 72%)` : `linear-gradient(100deg, ${fill(ids[0])} 0%, transparent 62%)` }}
    >
      <NavLink href={paths.gamePage(g.seasonId, g.id)} aria-label={`${wonWords(w, g, me)}: ${howLine(g)}. See how it went`} className="nd-press absolute inset-0 rounded-[6px]" />
      <div className="pointer-events-none relative flex items-center gap-3.5 p-3.5">
        {ids.length > 0 && <Marks ids={ids} size={ids.length > 1 ? 52 : 64} />}
        <span className="min-w-0 flex-1">
          <b className="type-section block text-balance [overflow-wrap:anywhere]">{wonWords(w, g, me)}</b>
          <span className="type-row mt-1.5 block text-pretty font-normal">{howLine(g)}</span>
          {(g.on || came) && <small className="type-small block text-muted-foreground">{[g.on, came].filter(Boolean).join(", ")}</small>}
        </span>
        <Chevron />
      </div>
      {(rest || next) && (
        <div className="pointer-events-none relative flex flex-wrap items-center justify-between gap-2 border-t border-foreground/10 py-3 pl-4 pr-2">
          {rest ? <After g={g} /> : <span />}
          <Again g={g} />
        </div>
      )}
    </article>
  );
}

/** Everybody who's won one of a season's one-week games, most first. */
export const mostIn = (r: WonRun): { i: number; n: number }[] => {
  const n = new Map<number, number>();
  for (const g of r.games) for (const i of g.who) n.set(i, (n.get(i) ?? 0) + 1);
  return [...n].map(([i, k]) => ({ i, n: k })).sort((a, b) => b.n - a.n);
};

// ---------- two of you ----------

/** You and somebody: a face at each edge in their colours, and how many times each has beaten the other. Their face is their card, as it is everywhere. */
export function FaceOff({ them, you, their, onFace }: { them: number; you: number; their: number; onFace?: () => void }) {
  const { w, me } = useWon();
  const colour = useColour();
  const field = (i: number) => ((c) => (c ? colourField(c, "rest") : "transparent"))(colour(i));
  // eslint-disable-next-line design-system/no-hand-typed-size -- the score between two faces, drawn to the faces' 76px
  const n = (v: number, up: boolean) => <b className={`type-score text-[60px] max-[359px]:text-[46px] ${up ? "" : "text-muted-foreground"}`}>{v}</b>;
  const side = (i: number) => (
    <>
      <Mark i={i} size={76} />
      <b className="type-row mt-2.5 max-w-full truncate">{called(w, i, me)}</b>
    </>
  );
  const col = "flex w-[96px] flex-none flex-col items-center max-[359px]:w-[80px]";
  return (
    <div data-face-off={`${you}-${their}`} className="px-3 pb-1 pt-7" style={{ backgroundImage: `linear-gradient(180deg, transparent 40%, var(--background) 100%), linear-gradient(90deg, ${field(me)} 0%, transparent 48%, transparent 52%, ${field(them)} 100%)` }}>
      <div className="flex items-start justify-between">
        <span className={col}>{side(me)}</span>
        <span className="flex flex-1 items-center justify-center gap-3 pt-2" aria-label={`You ${you}, ${w.people[them].name} ${their}`}>
          {n(you, you >= their)}
          <i className="h-[3px] w-3 bg-muted-foreground" aria-hidden />
          {n(their, their >= you)}
        </span>
        {onFace ? (
          <button type="button" data-their-card onClick={onFace} aria-label={`${w.people[them].name}: what they watch`} className={`nd-press ${col}`}>
            {side(them)}
          </button>
        ) : (
          <span className={col}>{side(them)}</span>
        )}
      </div>
    </div>
  );
}

/** Every game you've both finished, newest first: where you came under your face, where they did under theirs, and the row lit from the side of whoever beat
 *  the other. So three rows lit from your side is the 3 over them. */
export function Between({ them, b }: { them: number; b: Pair }) {
  const { w, me } = useWon();
  const colour = useColour();
  const lit = (i: number, deg: number) => ((c) => (c ? `linear-gradient(${deg}deg, color-mix(in oklab, ${c} 42%, transparent) 0%, transparent 46%)` : undefined))(colour(i));
  const place = (n: number, up: boolean) => <b className={`type-num w-[88px] flex-none text-center text-num-lead max-[359px]:w-[72px] ${up ? "" : "text-muted-foreground"}`}>{ordinal(n)}</b>;
  const won = (n: number) => <b className="type-num w-[88px] flex-none text-center text-num max-[359px]:w-[72px]">{n}</b>;
  const bandOf = (id: string) => w.bands.find((x) => x.id === id)?.name;
  const row = "flex min-h-[60px] w-full items-center border-t border-border px-4 text-center first:border-t-0";
  return (
    <div data-between={w.people[them].name} className="border-y border-border">
      {b.games.map(({ g, mine, theirs }) => (
        <NavLink
          key={g.id}
          href={paths.gamePage(g.seasonId, g.id)}
          data-between-game={g.name}
          data-beat={mine < theirs ? "you" : theirs < mine ? "them" : "level"}
          aria-label={`${g.name}, ${bandOf(g.band)}: you ${ordinal(mine)}, ${w.people[them].name} ${ordinal(theirs)}`}
          className={`nd-press ${row}`}
          style={mine === theirs ? undefined : { backgroundImage: mine < theirs ? lit(me, 90) : lit(them, 270) }}
        >
          {place(mine, mine <= theirs)}
          <span className="min-w-0 flex-1 py-1.5">
            <b className="type-row block text-balance [overflow-wrap:anywhere]">{g.name}</b>
            <small className="type-small block text-muted-foreground">{[bandOf(g.band), g.on].filter(Boolean).join(", ")}</small>
          </span>
          {place(theirs, theirs <= mine)}
        </NavLink>
      ))}
      {b.weeks.map(({ run, you, them: n }) => (
        <div key={run.id} data-between-run={run.name} className={row}>
          {won(you)}
          <span className="min-w-0 flex-1 py-1.5">
            <b className="type-row block">{run.name}</b>
            <small className="type-small block text-muted-foreground">
              {bandOf(run.band)}, {run.part[1]} won
            </small>
          </span>
          {won(n)}
        </div>
      ))}
    </div>
  );
}

/** Every game you've finished, newest first: where you came, of how many, and who won it. The ones you won are in your colour. */
export function Came({ games }: { games: WonGame[] }) {
  const { w, me } = useWon();
  const colour = useColour();
  return (
    <div data-came={games.length} className="border-y border-border">
      {games.map((g) => {
        const ids = [...winnersOf(g)].sort((a, b) => Number(b === me) - Number(a === me));
        const won = ids.includes(me);
        const mine = colour(me);
        const band = w.bands.find((x) => x.id === g.band)?.name;
        return (
          <NavLink key={g.id} href={paths.gamePage(g.seasonId, g.id)} data-came-game={g.name} className="nd-press flex min-h-[62px] w-full items-center gap-3 border-t border-border px-4 text-left first:border-t-0" style={won && mine ? { backgroundImage: `linear-gradient(90deg, color-mix(in oklab, ${mine} 42%, transparent) 0%, transparent 52%)` } : undefined}>
            <span className="w-[50px] flex-none">
              {g.together || g.nobody ? (
                <b className="type-num block text-num-lead text-muted-foreground">–</b>
              ) : (
                <>
                  <b className="type-num block text-num-lead">{ordinal(g.at[me]!)}</b>
                  <small className="mt-0.5 block text-badge text-muted-foreground">{tiedIn(g, me) ? "tied " : ""}of {fieldIn(g)}</small>
                </>
              )}
            </span>
            {/* A word of the game's name stays whole, and who won it goes on two lines first; only a very long one breaks. */}
            <span className={`flex-1 py-1.5 ${g.name.split(/[\s-]+/).some((x) => x.length > 13) ? "min-w-[108px] [overflow-wrap:anywhere]" : "min-w-min"}`}>
              <b className="type-row block">{g.name}</b>
              <small className="type-small block text-muted-foreground">{[band, g.on].filter(Boolean).join(", ")}</small>
            </span>
            <span className="type-small min-w-min max-w-[34%] text-right text-muted-foreground">{!ids.length ? (g.together ? (g.together === "won" ? "All of you won" : g.together === "lost" ? "The show won" : "Undecided") : "Nobody scored") : won ? (ids.length > 1 ? "Shared" : "You won") : `${namesOf(w, ids, me)} won`}</span>
            {ids.length > 0 && <Marks ids={ids} size={30} />}
          </NavLink>
        );
      })}
    </div>
  );
}
