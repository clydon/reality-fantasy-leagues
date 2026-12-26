"use client";

import { useEffect, useRef, useState } from "react";
import { Crown, HeartCrack, HeartPlus, ShieldCheck, X } from "lucide-react";
import type { BracketSide, NightCell, StoryPicture, StoryRow, StorySeat, Turn } from "@/lib/game/won-story";
import { colourAsField } from "@/lib/people";
import { colourField } from "../sports/team-field";
import { RaceChart } from "../sports/race-chart";
import { Avatar } from "../ui/bars";
import { Hearts } from "../ui/hearts";
import type { Look } from "./people-look";
import { FitLine } from "../ui/fit-line";

// The reveal's end slides (lane 8 part 2; lib/game/won-story.ts says what each game's picture is): the winner on their own colour's field,
// large and crowned, as a team owns its half of a matchup; and how it was won, drawn. One key on every picture, the race graph's: yours
// white, the winner in the colour their field has and whoever the turning point names in theirs, everyone else quiet. A picture only: a tap on it goes on, as anywhere on the slide.

const EASE = "cubic-bezier(.16,1,.3,1)";
const num = (n: number) => (Math.abs(n) >= 1000 ? Math.round(n) : Math.round(n * 10) / 10).toLocaleString("en-US");
const QUIET = "color-mix(in oklab, var(--muted-foreground) 42%, var(--background))";
// Nothing that night: there, and barely, on the ground and on your lifted row alike.
const FAINT = "color-mix(in oklab, var(--muted-foreground) 16%, transparent)";
/** `who`: the seats the turning point names, in their colour too, so the line and the picture say one thing. */
const toneOf = (s: Pick<StorySeat, "id" | "you" | "won">, look: Look, who: string[]) => (s.you ? "#fff" : s.won || who.includes(s.id) ? look.colour(s.id) : QUIET);

/** How long the picture takes to draw, an episode at a time, and when the winner lands (ms). A tap goes on at any moment. */
export function paceOf(p: StoryPicture | null): { draw: number; steps: number; land: number } {
  if (!p) return { draw: 0, steps: 1, land: 80 };
  const steps = p.kind === "race" ? p.race.steps.length : p.kind === "nights" ? p.episodes.length : p.kind === "bracket" ? p.rounds.length * 4 : 8;
  const draw = Math.min(900, Math.max(400, steps * 70));
  return { draw, steps, land: 120 + Math.round(draw * 0.85) };
}

/** The winner's face with their crown, on nothing: the field behind is their colour. */
function Crowned({ seat, size, yours, land, k = 0 }: { seat: StorySeat; size: number; yours: boolean; land: number; k?: number }) {
  const crown = Math.round(size * 0.42);
  return (
    <span className="nd-vote relative block flex-none" style={{ width: size, height: size, animationDelay: `${land + k * 70}ms` }}>
      <Avatar id={seat.id} name={seat.name} size={size} colour="transparent" />
      <span className="won-crown absolute left-1/2 block" style={{ width: crown, top: -Math.round(crown * 0.62), marginLeft: -Math.round(crown / 2), animationDelay: `${land + 240 + k * 70}ms` }}>
        <Crown strokeWidth={1.75} className={`block h-auto w-full -rotate-6 fill-current ${yours ? "text-good" : "text-foreground"}`} />
      </span>
    </span>
  );
}

/** One winner: the title over the ground at the left, their face large on their colour at the right, the two blending between them.
 *  Several (a tie, a couch team, the couch): the title, then their faces side by side, their colours meeting. */
export function WinnerField({ winners, look, title, yours, land, short }: { winners: StorySeat[]; look: Look; title: string; yours: boolean; land: number; short: boolean }) {
  const colour = (s: StorySeat) => colourField(colourAsField(look.colour(s.id)), "lit");
  const fade = { animation: `nd-beat-fade .4s ${EASE} ${land}ms both` };
  // One long word stands beside the face, so it goes by its longest ("MAXIMILIAN WON" ran under the bear).
  const size = title.length > 14 || (winners.length === 1 && Math.max(...title.split(" ").map((w) => w.length)) > 8) ? "text-headline-card" : "text-headline";
  const head = (
    <b className={`type-caption nd-rise block italic leading-[0.95] [text-wrap:balance] ${size} ${yours ? "text-good" : ""}`} style={{ animationDelay: `${land + 120}ms` }}>
      {title}
    </b>
  );
  if (winners.length === 1) {
    const face = short ? 128 : 184;
    return (
      <div data-won-field="one" className="relative -mx-4 flex items-end overflow-hidden px-4" style={{ height: face + (short ? 46 : 60) }}>
        <span aria-hidden className="won-still absolute inset-0" style={{ ...fade, background: `linear-gradient(90deg, transparent 30%, ${colour(winners[0])} 66%)` }} />
        <span className="relative min-w-0 flex-1 pb-4 pr-2">{head}</span>
        <span aria-hidden className="relative mr-2 flex-none">
          <Crowned seat={winners[0]} size={face} yours={yours} land={land} />
        </span>
      </div>
    );
  }
  // Past five, everyone who won, six across (l7-p18-twelve-shape.md T6: the couch's twelve were five).
  if (winners.length > 5)
    return (
      <div data-won-field="crowd">
        {head}
        <div aria-hidden className="relative -mx-4 mt-3 grid grid-cols-6 gap-x-2 gap-y-3 overflow-hidden px-4 pb-3 pt-7">
          <span className="won-still absolute inset-0" style={{ ...fade, background: `linear-gradient(90deg, ${winners.slice(0, 5).map((s, i) => `${colour(s)} ${Math.round(((i + 0.5) / 5) * 100)}%`).join(", ")})` }} />
          {winners.map((s, k) => (
            <span key={s.id} className="relative flex min-w-0 flex-col items-center gap-1">
              <Crowned seat={s} size={44} yours={yours} land={land} k={Math.min(k, 5)} />
              <b className="w-full min-w-0 text-center font-semibold">
                <FitLine sizes={[13, 12, 11, 10, 9]}>{s.name}</FitLine>
              </b>
            </span>
          ))}
        </div>
      </div>
    );
  const n = Math.min(5, winners.length);
  const face = Math.min(short ? 92 : 132, Math.floor((342 - (n - 1) * 8) / n));
  const at = winners.slice(0, n).map((s, i) => `${colour(s)} ${Math.round(((i + 0.5) / n) * 100)}%`);
  return (
    <div data-won-field="several">
      {head}
      <div aria-hidden className="relative -mx-4 mt-3 flex items-end justify-around overflow-hidden px-6" style={{ height: face + Math.round(face * 0.42) + 38 }}>
        <span className="won-still absolute inset-0" style={{ ...fade, background: `linear-gradient(90deg, ${at.join(", ")})` }} />
        {winners.slice(0, n).map((s, k) => (
          <span key={s.id} className="relative flex flex-none flex-col items-center gap-1 pb-2.5">
            <Crowned seat={s} size={face} yours={yours} land={land} k={k} />
            <b className="type-row">{s.name}</b>
          </span>
        ))}
      </div>
    </div>
  );
}

/** Everyone else by place, each a step smaller; past five, the podium, you, and how many more. */
export function TheRest({ seats, look, land, short }: { seats: StorySeat[]; look: Look; land: number; short: boolean }) {
  if (!seats.length) return null;
  const shown = seats.length <= 4 ? seats : seats.filter((s, i) => i < 2 || s.you);
  const more = seats.length - shown.length;
  const ord = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
  return (
    <div aria-hidden data-won-rest className={`flex flex-wrap items-center gap-y-2 ${short ? "mt-3 gap-x-3.5" : "mt-4 gap-x-5"}`}>
      {shown.map((s, i) => {
        const size = (s.place === 2 ? 44 : s.place === 3 ? 36 : 28) - (short ? 6 : 0);
        return (
          <span key={s.id} className="nd-rise flex items-center gap-2" style={{ animationDelay: `${land + 260 + i * 70}ms` }}>
            <span className={`flex-none rounded-[3px] ${s.you ? "outline-2 outline-offset-2 outline-white" : ""}`}>
              <Avatar id={s.id} name={s.name} size={size} colour={look.colour(s.id)} />
            </span>
            <span>
              <b className="type-num block text-num-row leading-none">{ord(s.place)}</b>
              <small className="type-small block text-muted-foreground">{s.name}</small>
            </span>
          </span>
        );
      })}
      {more > 0 && <small className="type-small text-muted-foreground">and {more} more</small>}
    </div>
  );
}

/** The least a race can be drawn in and still be read (px). */
const LEAST = 52;

/** How it was won, drawn: `room` the height it has (px), its caption and steps' labels included; nothing where that's too little to read. */
export function WonPicture({ picture: p, turn, seats, look, room, ep }: { picture: StoryPicture; turn: Turn | null; seats: StorySeat[]; look: Look; room: number; ep: (n: number) => string }) {
  const who = turn?.who ?? [];
  // (A race's caption and its steps' labels take 72 of it: under them the graph itself, never the labels cut off its foot.)
  if (room < (p.kind === "race" ? 72 + LEAST : 96)) return null;
  const { draw, steps } = paceOf(p);
  // An episode at a time, left to right, as the season went; the ends land with the last.
  const wipe = { animation: `out-wipe ${draw}ms steps(${steps}, jump-end) 120ms both` };
  if (p.kind === "race") {
    const n = p.race.steps.length;
    const paint = Object.fromEntries(seats.filter((s) => !s.you && (s.won || who.includes(s.id))).map((s) => [s.id, look.colour(s.id)]));
    return (
      <div data-won-picture="race" className="won-still -mx-4 px-4" style={wipe}>
        <RaceChart
          race={p.race}
          caption={p.caption}
          unit={p.unit}
          floor={p.floor ?? 0}
          xLabels={p.race.steps.map((s, i) => (labelled(i, n) ? s : null))}
          lit={null}
          paint={paint}
          height={Math.min(232, room - 72)}
        />
      </div>
    );
  }
  return (
    <figure data-won-picture={p.kind} className="mt-3">
      {/* A bracket's rounds are named over its columns. */}
      {p.kind !== "bracket" && (
        <figcaption className="mb-2 flex min-h-8 flex-wrap items-center justify-between gap-x-3 text-muted-foreground">
          <span className="type-label">{p.caption}</span>
          {p.kind === "nights" && p.of === "lives" && <LivesKey rows={p.rows} />}
        </figcaption>
      )}
      {p.kind === "nights" && <Nights p={p} who={who} look={look} room={room - 76} wipe={wipe} ep={ep} />}
      {p.kind === "bracket" && <Bracket p={p} who={who} look={look} room={room - 12} wipe={wipe} />}
      {p.kind === "bars" && <Totals p={p} who={who} look={look} room={room - 54} />}
    </figure>
  );
}

/** The steps named under a picture: the first, every fourth, the last (as the race graph's). */
const labelled = (i: number, n: number) => i === 0 || i === n - 1 || (i % 4 === 0 && n - 1 - i >= 3);

const saidOf = (r: StoryRow, of: string) => `${r.name}: ${"n" in r.end ? `${num(r.end.n)}${of === "run" ? " in a row" : ""}` : "words" in r.end ? r.end.words : `${r.end.lives} of ${r.end.of} lives left`}`;

/** A row a person, a cell an episode: a streak's picks, the nights each won or called, a pool's lives going, a night's points as bars. */
function Nights({ p, who, look, room, wipe, ep }: { p: Extract<StoryPicture, { kind: "nights" }>; who: string[]; look: Look; room: number; wipe: React.CSSProperties; ep: (n: number) => string }) {
  // Everyone while they fit, the best eight and you past that.
  const rows = p.rows.length <= 8 ? p.rows : p.rows.filter((r, i) => i < 7 || r.you).slice(0, 8);
  const n = p.episodes.length;
  const h = Math.max(22, Math.min(48, Math.floor(room / (rows.length + (p.couch ? 1 : 0)))));
  const gap = n > 18 ? 1 : 3;
  const END = p.of === "lives" ? 62 : 44;
  const line = (key: string, face: React.ReactNode, cells: React.ReactNode, end: React.ReactNode, you = false) => (
    <li key={key} className={`flex items-center gap-2.5 rounded-[3px] px-1.5 ${you ? "bg-secondary" : ""}`} style={{ height: h }}>
      <span className="grid w-6 flex-none place-items-center">{face}</span>
      <span className={`flex min-w-0 flex-1 items-stretch self-stretch ${h < 32 ? "py-1" : "py-1.5"}`} style={{ gap }}>
        {cells}
      </span>
      <span className="flex flex-none justify-end" style={{ width: END }}>
        {end}
      </span>
    </li>
  );
  return (
    <>
      <div className="won-still -mx-4 px-4" style={wipe} role="img" aria-label={rows.map((r) => saidOf(r, p.of)).join(". ")}>
        <ul aria-hidden className="-mx-1.5 grid">
          {p.couch &&
            line(
              "couch",
              null,
              p.episodes.map((e) => (
                <span key={e} className="grid min-w-0 flex-1 place-items-center">
                  {p.couch!.lost.includes(e) && <HeartCrack className="size-[18px] flex-none text-foreground" />}
                </span>
              )),
              <Hearts left={Math.max(0, p.couch.of - p.couch.lost.length)} of={p.couch.of} size={12} />
            )}
          {rows.map((r) =>
            line(
              r.id,
              <Avatar id={r.id} name={r.name} size={Math.min(24, h - 2)} colour={look.colour(r.id)} />,
              r.cells.map((c, i) => <Cell key={c.episode} c={c} of={p.of} tone={toneOf(r, look, who)} joined={r.cells[i + 1] !== undefined && r.cells[i + 1].state !== "none"} gap={gap} />),
              "n" in r.end ? (
                <b className={`type-num text-num leading-none ${r.you || r.won ? "" : "text-muted-foreground"}`}>{num(r.end.n)}</b>
              ) : "words" in r.end ? (
                <small className="type-small whitespace-nowrap text-muted-foreground">{r.end.words}</small>
              ) : (
                <Hearts left={r.end.lives} of={r.end.of} size={14} />
              ),
              r.you
            )
          )}
        </ul>
      </div>
      <div aria-hidden className="mt-1.5 flex pl-[34px]" style={{ paddingRight: END + 10, gap }}>
        {p.episodes.map((e, i) => (
          <span key={e} className="relative h-4 min-w-0 flex-1">
            {labelled(i, n) && <span className={`absolute top-0 whitespace-nowrap text-detail font-semibold text-muted-foreground ${i === 0 ? "left-0" : i === n - 1 ? "right-0" : "left-1/2 -translate-x-1/2"}`}>{ep(e)}</span>}
          </span>
        ))}
      </div>
    </>
  );
}

/** What the marks beside a broken heart are, only when one is drawn: a life bought back, a mulligan spent. */
function LivesKey({ rows }: { rows: StoryRow[] }) {
  const has = (s: string) => rows.some((r) => r.cells.some((c) => c.state === s));
  if (!has("back") && !has("saved")) return null;
  return (
    <span data-won-key className="type-small flex items-center gap-3">
      {has("back") && (
        <span className="flex items-center gap-1">
          <HeartPlus aria-hidden className="size-4" />
          Bought back in
        </span>
      )}
      {has("saved") && (
        <span className="flex items-center gap-1">
          <ShieldCheck aria-hidden className="size-4" />
          Mulligan
        </span>
      )}
    </span>
  );
}

function Cell({ c, of, tone, joined, gap }: { c: NightCell; of: string; tone: string; joined: boolean; gap: number }) {
  if (c.state === "bar")
    return (
      <span className="flex min-w-0 flex-1 items-end">
        <i className="block w-full rounded-[1px]" style={{ height: c.h > 0 ? `${Math.max(12, Math.round(c.h * 100))}%` : 2, background: c.h > 0 ? tone : FAINT }} />
      </span>
    );
  // A pool on lives is a line while they're in it, broken where a life went.
  if (of === "lives") {
    const ink = { color: tone === QUIET ? "var(--muted-foreground)" : tone };
    const Mark = c.state === "back" ? HeartPlus : c.state === "saved" ? ShieldCheck : c.state === "lost" ? HeartCrack : null;
    return (
      <span className="relative flex min-w-0 flex-1 items-center justify-center">
        {c.state !== "none" && <i className="absolute left-0 h-[3px]" style={{ background: tone, right: joined ? -gap : 0, opacity: Mark ? 0 : 1 }} />}
        {/* Two lives on one night (both picks went): two hearts. */}
        {Array.from({ length: (c.lives ?? 1) - 1 }, (_, i) => (
          <HeartCrack key={i} className="relative -mr-1.5 size-[18px] flex-none" style={ink} />
        ))}
        {Mark && <Mark className="relative size-[18px] flex-none" style={ink} />}
      </span>
    );
  }
  if (c.state === "lost")
    return (
      <span className="grid min-w-0 flex-1 place-items-center">
        <X className="size-3.5 max-w-full flex-none text-muted-foreground" strokeWidth={3} />
      </span>
    );
  return <i className="block min-w-0 flex-1 rounded-[2px]" style={{ background: c.state === "on" ? tone : c.state === "off" ? (of === "run" ? QUIET : FAINT) : "transparent", opacity: c.state === "off" && of === "run" ? 0.6 : 1 }} />;
}

/** The playoffs as a bracket: a column a round, each game its two sides and what they scored, the winner's way through drawn. */
function Bracket({ p, who, look, room, wipe }: { p: Extract<StoryPicture, { kind: "bracket" }>; who: string[]; look: Look; room: number; wipe: React.CSSProperties }) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(358);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const n = p.rounds.length;
  const most = Math.max(...p.rounds.map((r) => r.games.length));
  const GAP = 26;
  const PAIR = room < 200 ? 8 : 16;
  const SIDE = Math.max(22, Math.min(38, Math.floor(((room - 26) / most - PAIR) / 2)));
  const cw = (w - GAP * (n - 1)) / n;
  const H = most * (SIDE * 2 + PAIR);
  const y = (i: number, k: number) => (H * (k + 0.5)) / p.rounds[i].games.length;
  const x = (i: number) => i * (cw + GAP);
  // Whose way through the bracket each line is: the side that won a game, into the next round's game it plays.
  const ways = p.rounds.slice(1).flatMap((r, j) =>
    r.games.flatMap((g, k) =>
      ([g.a, g.b] as const).flatMap((s, side) => {
        const from = s ? p.rounds[j].games.findIndex((q) => q.winner === s.id) : -1;
        if (from < 0) return [];
        const q = p.rounds[j].games[from];
        const y0 = y(j, from) + (q.a?.id === s!.id ? -SIDE / 2 : SIDE / 2);
        const y1 = y(j + 1, k) + (side === 0 ? -SIDE / 2 : SIDE / 2);
        return [{ key: `${j}:${s!.id}`, seat: s!, d: `M${x(j) + cw},${y0}h${GAP / 2}V${y1}h${GAP / 2}` }];
      })
    )
  );
  const names = cw >= 120;
  return (
    <div ref={box} className="won-still" style={wipe}>
      <div aria-hidden className="mb-1.5 flex" style={{ gap: GAP }}>
        {p.rounds.map((r) => (
          <small key={r.name} className="type-small flex-1 text-muted-foreground">
            {r.name}
          </small>
        ))}
      </div>
      <div role="img" aria-label={p.rounds.map((r) => `${r.name}: ${r.games.map((g) => [g.a, g.b].filter((s): s is BracketSide => !!s).map((s) => `${s.name}${s.points != null ? ` ${num(s.points)}` : ""}${g.winner === s.id ? " won" : ""}`).join(", ")).join("; ")}`).join(". ")} className="relative" style={{ height: H }}>
        <svg aria-hidden className="absolute inset-0 overflow-visible" width={w} height={H}>
          {ways.map((l) => (
            <path key={l.key} d={l.d} fill="none" stroke={toneOf(l.seat, look, who)} strokeWidth={l.seat.won ? 2.5 : 1.5} />
          ))}
        </svg>
        {p.rounds.map((r, i) =>
          r.games.map((g, k) => (
            <div key={`${i}:${k}`} aria-hidden className="absolute grid gap-px overflow-hidden rounded-[3px]" style={{ left: x(i), width: cw, top: y(i, k) - SIDE, height: SIDE * 2 }}>
              {([g.a, g.b] as const).map((s, side) =>
                s ? (
                  <span key={s.id} className={`flex items-center gap-2 px-2 ${g.winner === s.id ? "bg-secondary" : "bg-card"}`}>
                    <Avatar id={s.id} name={s.name} size={Math.min(22, SIDE - 4)} colour={look.colour(s.id)} />
                    {names && <b className={`min-w-0 flex-1 truncate text-row font-semibold ${g.winner === s.id ? "" : "text-muted-foreground"}`}>{s.name}</b>}
                    <b className={`type-num ml-auto text-num-row ${g.winner === s.id ? "" : "text-muted-foreground"}`}>{s.points != null ? num(s.points) : ""}</b>
                  </span>
                ) : (
                  <span key={`none-${side}`} className="flex items-center bg-card px-2">
                    <small className="type-small text-muted-foreground">Bye</small>
                  </span>
                )
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

/** Totals alone, for a game whose nights don't say how they came (season calls, a market): a bar a person. */
function Totals({ p, who, look, room }: { p: Extract<StoryPicture, { kind: "bars" }>; who: string[]; look: Look; room: number }) {
  const rows = p.rows.length <= 8 ? p.rows : p.rows.filter((r, i) => i < 7 || r.you).slice(0, 8);
  const top = Math.max(1, ...rows.map((r) => r.total));
  const h = Math.max(24, Math.min(44, Math.floor(room / rows.length)));
  return (
    <ul className="-mx-1.5 grid">
      {rows.map((r) => (
        <li key={r.id} className={`flex items-center gap-2.5 rounded-[3px] px-1.5 ${r.you ? "bg-secondary" : ""}`} style={{ height: h }}>
          <Avatar id={r.id} name={r.name} size={24} colour={look.colour(r.id)} />
          <span className="min-w-0 flex-1">
            <i aria-hidden className="won-grow block h-3 origin-left rounded-[1px]" style={{ width: `${Math.max(1, (Math.max(0, r.total) / top) * 100)}%`, background: toneOf(r, look, who) }} />
          </span>
          <span className="sr-only">{r.name}</span>
          <b className={`type-num w-11 flex-none text-right text-num leading-none ${r.you || r.won ? "" : "text-muted-foreground"}`}>
            {p.unit === "worth" ? "$" : ""}
            {num(r.total)}
          </b>
        </li>
      ))}
    </ul>
  );
}
