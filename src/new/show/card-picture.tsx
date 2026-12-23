"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { HeartCrack } from "lucide-react";
import { fitsClosed, hasLow, hasRest, pictureOf, racePicture, raceOf, type Picture, type PicPick, type PicSeat, type PictureOf } from "@/lib/game/card-picture";
import type { GameView } from "@/lib/game/game-view";
import { RaceChart } from "../sports/race-chart";
import { FitLine } from "../ui/fit-line";
import { Hearts } from "../ui/hearts";
import { dollars, first, GLIDE, GONE, labels, n1, SHOWN, some, Tile, type Drawn, type PictureSize } from "./card-picture-kit";
import { Asked, Bank, Calls, Cards, Lineup, Match, Reversed, Track, Won } from "./card-picture-weekly";
import { castName } from "./moves";
import { useOnce } from "./night-once";
import { Face } from "./parts";

// A game's season as one picture, in its card's one slot (docs/PLAN-play.md slice 1; docs/design-round/card-picture-shape.md): what the
// rules do to the people you know, drawn by src/lib/game/card-picture.ts from the game itself. Two sizes: `low`, one band where the
// closed card has its row of faces, and `full`. At any step, so tonight's change plays once after a reveal here (StepPicture) and a
// whole season on Play and the wall: the same part everywhere. The key on every one is the season graph's: yours in the ink, everyone
// else quiet; red is somebody going. Only transform and opacity move; reduced motion shows the end.

/**
 * One picture. `whole`: the same game further on, for a season played week by week (the scale and the width are its); left out, this one's
 * own. `falling`: a cut's points are in and the blade hasn't dropped yet.
 */
export function CardPicture({ g, p, i = p.steps.length, whole = null, size, moving = false, falling = false, coming = false, ep, nameOf }: { g: GameView; p: Picture; i?: number; whole?: Picture | null; size: PictureSize; moving?: boolean; falling?: boolean; /** The next episode's people are up and its points aren't. */ coming?: boolean; /** An episode by its short name. */ ep: (n: number) => string; /** A sport's own word for a stat. */ nameOf?: (stat: string) => string }) {
  const all = whole && whole.kind === p.kind ? whole : p;
  const d = { g, i, size, moving, coming: coming && i < p.steps.length };
  const drawn = drawnOf(p, d, all, { falling, ep, nameOf });
  return p.over && size !== "low" && (size === "full" || p.kind === "team") ? (
    <>
      {drawn}
      <Over g={g} p={p} now={i === p.steps.length} />
    </>
  ) : (
    drawn
  );
}

/** A rule laid over the game, in a line under its picture: what bounties moved, and a secret role. Who holds it is said only once the game
 *  has (GameView.roles); until then, only that somebody does. */
function Over({ g, p, now }: { g: GameView; p: Picture; now: boolean }) {
  const { bounty, secret } = p.over!;
  const held = secret?.out?.flatMap((h) => p.seats.filter((s) => s.playerId === h.playerId).map((s) => ({ s, points: h.points }))) ?? [];
  const moved = now && bounty ? some(p.seats, false).filter((s) => bounty[s.playerId]) : [];
  const lines = [
    moved.length ? `Bounties so far: ${moved.map((s) => `${first(s)} ${bounty![s.playerId] > 0 ? "+" : "−"}${n1(Math.abs(bounty![s.playerId]))}`).join(", ")}` : g.page.facts.bounty ? `Bounties: ${n1(g.page.facts.bounty.points)} ${g.page.facts.bounty.points === 1 ? "point" : "points"} when one of yours votes out one of theirs` : null,
    !secret ? null : held.length ? held.map((h) => `${first(h.s)} ${h.s.you ? "were" : "was"} ${secret.count === 1 ? "the" : "a"} ${secret.name}: ${n1(h.points)} ${h.points === 1 ? "point" : "points"} from it`).join(". ") : secret.count === 1 ? `One of you is secretly the ${secret.name}. Revealed at the end` : `${secret.count === 2 ? "Two" : secret.count === 3 ? "Three" : secret.count} of you are secretly ${secret.name}s. Revealed at the end`,
  ].filter(Boolean);
  return lines.length ? (
    <div data-over={held.length ? "out" : "kept"} className="mt-3 grid gap-1 border-t border-border pt-2.5 text-detail text-muted-foreground">
      {lines.map((x) => (
        <p key={x}>{x}</p>
      ))}
    </div>
  ) : null;
}

function drawnOf(p: Picture, d: Omit<Drawn<Picture>, "p" | "whole">, all: Picture, { falling, ep, nameOf }: { falling: boolean; ep: (n: number) => string; nameOf?: (stat: string) => string }): ReactNode {
  switch (p.kind) {
    case "cut":
      return <Cut {...d} p={p} whole={all as typeof p} falling={falling} />;
    case "worth":
      return <Worth {...d} p={p} whole={all as typeof p} ep={ep} />;
    case "cats":
      return <Cats {...d} p={p} whole={all as typeof p} nameOf={nameOf ?? ((k) => k)} />;
    case "picks":
      return <Picks {...d} p={p} whole={all as typeof p} />;
    case "team":
      return <Teams {...d} p={p} whole={all as typeof p} />;
    case "lives":
      return <Lives {...d} p={p} whole={all as typeof p} />;
    case "lineup":
      return <Lineup {...d} p={p} whole={all as typeof p} ep={ep} />;
    case "match":
      return <Match {...d} p={p} whole={all as typeof p} />;
    case "won":
      return <Won {...d} p={p} whole={all as typeof p} ep={ep} />;
    case "track":
      return <Track {...d} p={p} whole={all as typeof p} ep={ep} />;
    case "asked":
      return <Asked {...d} p={p} whole={all as typeof p} ep={ep} />;
    case "bank":
      return <Bank {...d} p={p} whole={all as typeof p} ep={ep} />;
    case "cards":
      return <Cards {...d} p={p} whole={all as typeof p} ep={ep} />;
    case "calls":
      return <Calls {...d} p={p} whole={all as typeof p} />;
    case "race":
      return <Lines {...d} p={p} whole={all as typeof p} ep={ep} />;
  }
}

// ---------- people go ----------

/** Each cut starts level: a column each, as tall as what they've scored towards it; the blade hangs over the lowest, and they fall. */
function Cut({ p, i, size, falling }: Drawn<PictureOf<"cut">> & { falling: boolean }) {
  const n = i ? p.steps[i - 1] : 0;
  const low = size === "low";
  // Twelve fit; past that, whoever went first is left out.
  const seats = p.seats.length <= 12 ? p.seats : [...p.seats].sort((a, b) => (p.out[b.playerId] ?? 999) - (p.out[a.playerId] ?? 999)).slice(0, 12);
  const tonight = seats.filter((s) => n > 0 && p.out[s.playerId] === n);
  const gone = (s: PicSeat) => p.out[s.playerId] != null && n > 0 && (p.out[s.playerId]! < n || (p.out[s.playerId] === n && !falling));
  const inIt = seats.filter((s) => p.out[s.playerId] == null || p.out[s.playerId]! >= n);
  const at = (s: PicSeat) => (i ? (p.points[s.playerId][i - 1] ?? 0) : 0);
  const tile = low ? 26 : seats.length > 8 ? 24 : 32;
  const foot = 18;
  const head = low ? 14 : 18;
  const height = low ? 122 : 220;
  const room = height - tile - foot - head - 10;
  const bottom = Math.min(0, ...inIt.map(at));
  const top = Math.max(1, ...inIt.map(at));
  // The lowest stands as high as a fallen face lies, so whoever goes ends under the blade.
  const least = Math.round(tile * 0.72) + 8;
  const h = (s: PicSeat) => (i ? least + ((at(s) - bottom) / (top - bottom)) * (room - least) : 0);
  // Between cuts it hangs at the lowest still in.
  const blade = !i || (!tonight.length && inIt.length < 2) ? null : tonight.length ? Math.max(...tonight.map(h)) : Math.min(...inIt.map(h));
  return (
    <div data-picture="cut" data-step={i} role="img" aria-label={[n ? `${seats.filter((s) => !gone(s)).map((s) => `${first(s)} ${n1(at(s))}`).join(", ")}` : null, tonight.length && !falling ? `${tonight.map(first).join(" and ")} out` : null].filter(Boolean).join(". ")} className="relative" style={{ height }}>
      <ol aria-hidden className="absolute inset-0 flex">
        {seats.map((s) => {
          const out = gone(s);
          return (
            <li key={s.playerId} data-seat={s.playerId} data-out={out || undefined} className="relative min-w-0 flex-1">
              <span className="absolute inset-x-[3px] mx-auto max-w-[34px] overflow-hidden" style={{ bottom: foot, height: room }}>
                <i className={`absolute inset-0 block origin-bottom rounded-t-[1px] ${GLIDE} ${s.you ? "bg-foreground" : "bg-muted-foreground/45"}`} style={{ transform: `scaleY(${out ? 0 : h(s) / room})` }} />
              </span>
              <span className={`absolute inset-x-0 flex flex-col items-center ${GONE}`} style={{ bottom: foot + 5, transform: out ? `translateY(${Math.round(tile * 0.1)}px) rotate(-14deg) scale(.72)` : `translateY(${-h(s)}px)`, opacity: out && !tonight.includes(s) ? 0.6 : 1 }}>
                {!out && i > 0 && <b className={`type-num ${low ? "mb-1" : "mb-1.5"} text-detail leading-none ${s.you ? "" : "text-muted-foreground"}`}>{n1(at(s))}</b>}
                <Tile s={s} size={tile} out={out} />
              </span>
              <b className={`absolute inset-x-0 bottom-0 text-center font-semibold leading-tight ${out ? "text-muted-foreground" : ""}`}>
                <span className="block overflow-hidden">{seats.length <= 9 || s.you ? <FitLine sizes={[12, 11, 10, 9]}>{first(s)}</FitLine> : null}</span>
              </b>
              {!low && out && tonight.includes(s) && <b data-went className="type-caption absolute inset-x-0 text-center text-badge text-live" style={{ bottom: foot + tile + 10 }}>Out</b>}
            </li>
          );
        })}
      </ol>
      {/* The blade, across everyone, at the height of the lowest. */}
      {blade != null && <i aria-hidden data-blade className={`absolute inset-x-0 block h-[3px] bg-live ${GLIDE}`} style={{ bottom: foot, opacity: tonight.length ? 1 : 0.55, transform: `translateY(${-blade - (falling ? 10 : 0)}px)` }} />}
    </div>
  );
}

// ---------- money ----------

/** Everyone's worth, and whom you hold at today's price; low, whom you hold. A price that falls is quiet: red is somebody going. */
function Worth({ p, g, i, whole, size, moving, ep }: Drawn<PictureOf<"worth">> & { ep: (n: number) => string }) {
  const held = p.held.length > 0 && (
    <ol aria-hidden data-held className={size === "low" ? "flex flex-wrap gap-x-3 gap-y-1.5" : "mt-1 flex gap-3"}>
      {p.held.slice(0, 6).map(({ id, price }) => {
        const c = g.cast.find((x) => x.id === id);
        const at = i ? price[i - 1] : null;
        const before = i > 1 ? price[i - 2] : null;
        const out = at === 0;
        return (
          <li key={id} className="flex min-w-[46px] flex-col items-start">
            <Face src={c?.photo ?? null} name={c?.name} className={`size-9 rounded-[2px] text-detail ${out ? "opacity-55 grayscale" : ""}`} />
            <span className={`mt-0.5 whitespace-nowrap text-badge font-semibold leading-tight ${out ? "text-muted-foreground" : ""}`}>{castName(c, g)}</span>
            <b className={`type-num text-detail leading-tight ${at != null && before != null && at > before ? "text-good" : "text-muted-foreground"}`}>{at == null ? " " : dollars(at)}</b>
          </li>
        );
      })}
    </ol>
  );
  if (size === "low") return <div data-picture="worth" data-step={i}>{held}</div>;
  const race = raceOf(p, i, ep);
  return (
    <div data-picture="worth" data-step={i}>
      <Ground>
        <RaceChart race={race} money caption="Worth after each episode" unit="Worth" top={topOf([whole.start, ...Object.values(whole.worth).flat()], race.lines.flatMap((l) => l.totals))} span={whole.steps.length} drawn={moving ? Math.max(0, i - 1) : i} xLabels={labels(p.steps.slice(0, i), whole.steps.length, ep)} lit={null} height={112} />
      </Ground>
      {size === "full" && held}
    </div>
  );
}

// ---------- points ----------

const CAPTION = { Points: "Points after each episode", Bank: "Each bank after each episode", Wins: "Wins after each episode", Won: "Episodes won" } as const;
/** Everyone's line, the season's graph itself. */
function Lines({ p, i, whole, moving, ep }: Drawn<PictureOf<"race">> & { ep: (n: number) => string }) {
  const race = raceOf(p, i, ep);
  return (
    <div data-picture="race" data-step={i}>
      <Ground>
        <RaceChart race={race} caption={CAPTION[p.unit]} unit={p.unit} floor={whole.low} finish={p.to ? "to win" : null} top={p.to ?? topOf(Object.values(whole.totals).flat(), race.lines.flatMap((l) => l.totals))} span={whole.steps.length} drawn={moving ? Math.max(0, i - 1) : i} xLabels={labels(p.steps.slice(0, i), whole.steps.length, ep)} lit={null} height={128} />
      </Ground>
    </div>
  );
}
/** The most the plot is drawn to: the season's, once it's past what's drawn (else the graph's own top, whose end already says it). */
const topOf = (whole: number[], now: number[]) => (Math.max(...whole) > Math.max(...now) ? Math.max(...whole) : undefined);
const Ground = ({ children }: { children: ReactNode }) => <div className="-mt-3 pb-1" style={{ "--race-ground": "var(--card)" } as CSSProperties}>{children}</div>;
// ---------- a pick an episode ----------

/** Everyone's picks, a face an episode; one that went home falls. Low, yours. */
function Picks({ p, g, i, whole, size }: Drawn<PictureOf<"picks">>) {
  const of = Math.max(size === "low" ? 8 : 1, Math.min(SHOWN, whole.steps.length));
  const from = Math.max(0, whole.steps.length - SHOWN);
  const row = (s: PicSeat) => (
    <ol className="grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${of}, minmax(0, 40px))` }}>
      {Array.from({ length: Math.min(of, whole.steps.length) }, (_, k) => (
        <PickCell key={k} g={g} x={from + k < i ? p.picks[s.playerId][from + k] : null} />
      ))}
    </ol>
  );
  const said = (s: PicSeat) => {
    const xs = p.picks[s.playerId].slice(0, i).filter((x): x is PicPick => !!x);
    const n = (state: PicPick["state"]) => xs.filter((x) => x.state === state).length;
    // A pool with no lives goes by the longest run.
    let run = 0;
    const best = p.lives != null ? 0 : xs.reduce((m, x) => Math.max(m, (run = x.state === "fell" ? 0 : run + 1)), 0);
    return [`${n("stood")} right`, n("fell") ? `${n("fell")} wrong` : null, n("saved") ? `${n("saved")} forgiven` : null, best && n("fell") ? `best run ${best}` : null].filter(Boolean).join(", ");
  };
  if (size === "low") return <div data-picture="picks" data-step={i} role="img" aria-label={`Your picks: ${said(p.seats[0])}`}>{row(p.seats[0])}</div>;
  return (
    <ul data-picture="picks" data-step={i} className="grid gap-3">
      {some(whole.seats, size === "rest").map((s) => {
        const left = p.lives != null ? (i ? p.left[s.playerId][i - 1] : p.lives) : null;
        return (
          <li key={s.playerId} className="grid grid-cols-[34px_1fr] gap-x-3">
            <span className="pt-0.5"><Tile s={s} size={34} out={left === 0} /></span>
            <span className="min-w-0">
              {row(s)}
              <span className="mt-1 flex items-center gap-2 text-detail text-muted-foreground">
                <b className="font-semibold text-foreground">{first(s)}</b>
                {said(s)}
                {p.lives != null && p.lives > 1 && <Hearts left={Math.max(0, left ?? 0)} of={Math.max(p.lives, left ?? 0)} size={12} />}
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
function PickCell({ g, x }: { g: GameView; x: PicPick | null }) {
  const c = x?.id ? g.cast.find((y) => y.id === x.id) : null;
  const down = x?.state === "fell";
  return (
    <li className="relative aspect-[4/5]" data-pick={x?.state}>
      <span className="absolute inset-0 rounded-[2px] bg-foreground/[0.07]" />
      {x && (
        <span className={`absolute inset-0 ${GONE}`} style={down ? { transform: "translateY(4px) rotate(-8deg)", opacity: 0.6 } : undefined}>
          <Face src={c?.photo ?? null} name={c?.name ?? "–"} className={`size-full rounded-[2px] text-badge ${x.state === "stood" ? "" : "grayscale"}`} />
        </span>
      )}
      {down && <i aria-hidden className="absolute -inset-x-[2px] top-1/2 block h-[2.5px] -rotate-[24deg] bg-live" />}
    </li>
  );
}

// ---------- a team, kept ----------

/** Everyone's team and what it has made: whoever goes home greys where they stand. */
function Teams({ p, g, i, whole, size, ...d }: Drawn<PictureOf<"team">>) {
  if (size === "low") return <Reversed {...d} p={p} g={g} i={i} whole={whole} size={size} />;
  const n = i ? p.steps[i - 1] : 0;
  const seats = some(whole.seats, size === "rest");
  const most = Math.max(1, ...seats.map((s) => p.team[s.playerId]?.length ?? 0));
  return (
    <ul data-picture="team" data-step={i} className="grid gap-2.5">
      {seats.map((s) => (
        <li key={s.playerId} className="grid grid-cols-[34px_1fr_auto] items-center gap-3">
          <Tile s={s} size={34} />
          <span className="min-w-0">
          <ol className="flex gap-1.5">
            {(p.reverse ? [...(p.team[s.playerId] ?? [])].sort((a, b) => leftAt(g, a) - leftAt(g, b)) : (p.team[s.playerId] ?? [])).map((id) => {
              const c = g.cast.find((y) => y.id === id);
              const out = !!c && !c.won && c.knocked !== false && c.out != null && c.out <= n;
              const just = out && c.out === n;
              return (
                <li key={id} data-gone={out || undefined} className={`relative flex-none ${GONE}`} style={{ width: Math.min(38, 208 / most - 6), aspectRatio: "4 / 5", ...(p.reverse ? { opacity: out ? 1 : 0.35 } : out ? { transform: "translateY(3px) rotate(-6deg)", opacity: just ? 0.8 : 0.45 } : {}) }}>
                  <Face src={c?.photo ?? null} name={c?.name} className={`size-full rounded-[2px] ${out && !p.reverse ? "grayscale" : ""}`} />
                  {just && <i aria-hidden className="absolute inset-x-0 bottom-0 h-[3px] bg-live" />}
                </li>
              );
            })}
          </ol>
          <span className="mt-1 flex gap-2 text-detail leading-tight text-muted-foreground">
            <b className="font-semibold text-foreground">{first(s)}</b>
            {p.reverse && `${(p.team[s.playerId] ?? []).filter((id) => leftAt(g, id) <= n).length} of ${(p.team[s.playerId] ?? []).length} gone`}
          </span>
          </span>
          <b className={`type-num text-num ${s.you ? "" : "text-muted-foreground"}`}>{n1(i ? p.totals[s.playerId][i - 1] : 0)}</b>
        </li>
      ))}
    </ul>
  );
}
/** The episode someone left in; never, for someone still in. */
const leftAt = (g: GameView, id: string) => {
  const c = g.cast.find((x) => x.id === id);
  return c && !c.won && c.knocked !== false ? (c.out ?? Infinity) : Infinity;
};

// ---------- together ----------

/** The couch's lives, and each night: whom most of you said, and whether it saved one. Low, the lives. */
function Lives({ p, g, i, size }: Drawn<PictureOf<"lives">>) {
  const nights = p.nights.slice(0, i);
  const left = Math.max(0, p.of - nights.filter((x) => !x.saved).length);
  if (size === "low") return <div data-picture="lives" data-step={i}><Hearts left={left} of={p.of} size={28} /></div>;
  return (
    <div data-picture="lives" data-step={i}>
      <span className="flex items-center gap-3" role="img" aria-label={`${left} of ${p.of} lives left`}>
        {Array.from({ length: p.of }, (_, k) => (
          <svg key={k} viewBox="0 0 24 22" aria-hidden className={`w-[54px] ${GONE} ${k < left ? "text-foreground" : "text-edge"}`} style={k < left ? undefined : { transform: "scale(.82) rotate(-8deg)", opacity: 0.5 }}>
            <path fill="currentColor" d="M12 21.4 2.6 12A6 6 0 0 1 11 3.5l1 1 1-1a6 6 0 0 1 8.4 8.5z" />
          </svg>
        ))}
      </span>
      {nights.some((x) => x.said) && <h4 className="type-label mb-2 mt-4 text-muted-foreground">Who you said goes home</h4>}
      {nights.some((x) => x.said) && (
        <ol className="flex flex-wrap gap-x-3 gap-y-2">
          {nights.slice(-6).map((x, k) => {
            const c = g.cast.find((y) => y.id === x.said);
            return (
              <li key={p.steps[Math.max(0, i - 6) + k]} data-night={x.saved ? "saved" : "lost"} className="flex min-w-[46px] flex-col items-start">
                <span className="relative block">
                  <Face src={c?.photo ?? null} name={c?.name ?? "–"} className="size-9 rounded-[2px] text-detail" />
                  {!x.saved && <HeartCrack aria-label="A life lost" className="absolute -bottom-1 -right-1.5 size-[18px] rounded-full bg-card p-0.5 text-foreground" />}
                </span>
                <span className="mt-0.5 whitespace-nowrap text-badge font-semibold leading-tight">{c ? castName(c, g) : ""}</span>
                <span className="text-badge leading-tight text-muted-foreground">{x.saved ? "went home" : "didn't"}</span>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

// ---------- a sport by categories ----------

/** A stat as people say it, where its own label is a stat sheet's. */
const PLAIN: Record<string, string> = { "FG%": "Shooting", "FT%": "Free throws", "3PM": "Threes" };
/** A pull between two people, a stat a row: both numbers, and the bar dragged to whoever leads it. */
function Cats({ p, i, whole, nameOf }: Drawn<PictureOf<"cats">> & { nameOf: (stat: string) => string }) {
  const week = p.weeks[i - 1] ?? null;
  const stats = (week ?? whole.weeks.at(-1) ?? []).map((c) => c.stat);
  const cats = stats.map((stat) => {
    const c = week?.find((k) => k.stat === stat);
    const rate = p.rates.includes(stat);
    const [x, y] = [c?.a ?? 0, c?.b ?? 0];
    // Where the rope stands: the better side has more of it; a rate's small gaps are opened up so they can be seen.
    const share = x + y === 0 ? 0.5 : (p.better[stat] === "lower" ? y : x) / (x + y);
    const say = (v: number | null | undefined) => (v == null ? "" : rate ? `${Math.round(v * 100)}%` : n1(v));
    return { stat, a: say(c?.a), b: say(c?.b), pull: 0.5 + Math.max(-0.44, Math.min(0.44, (share - 0.5) * (rate ? 4 : 1.7))), won: c?.won ?? null };
  });
  const side = (s: PicSeat | undefined, won: "a" | "b") =>
    s && (
      <span className={`flex items-center gap-2.5 ${won === "b" ? "flex-row-reverse" : ""}`}>
        <Tile s={s} size={34} />
        <b className="type-num text-num-lead leading-none">{cats.filter((c) => c.won === won).length}</b>
        <span className="sr-only">{first(s)}</span>
      </span>
    );
  return (
    <div data-picture="cats" data-step={i}>
      <div className="flex items-center justify-between">
        {side(p.seats[0], "a")}
        {side(p.seats[1], "b")}
      </div>
      <ul className="mt-3 grid gap-2">
        {cats.map((c) => (
          <li key={c.stat} data-cat={c.stat} data-won={c.won ?? undefined}>
            <span className="grid grid-cols-[56px_1fr_56px] items-baseline">
              <b className={`type-num text-num-row ${c.won === "b" ? "text-muted-foreground" : ""}`}>{c.a}</b>
              <span className="text-center text-detail font-semibold leading-tight">{PLAIN[c.stat] ?? nameOf(c.stat)}</span>
              <b className={`type-num text-right text-num-row ${c.won === "a" ? "text-muted-foreground" : ""}`}>{c.b}</b>
            </span>
            <span aria-hidden className="relative mt-0.5 block h-[5px] overflow-hidden rounded-[1px] bg-foreground/15">
              <i className={`absolute inset-0 block origin-left ${GLIDE} ${c.won === "b" ? "bg-muted-foreground" : "bg-foreground"}`} style={{ transform: `scaleX(${c.pull})` }} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------- on the card ----------

const RACES = new Set<Picture["kind"]>(["lineup", "match", "won", "track", "asked", "bank", "cards"]);
/** The kinds whose week is up before its points are. */
const LANDS = new Set<Picture["kind"]>(["lineup", "match", "won", "track"]);

/** The game's picture for its card, or null; `closed`: in the closed card (its low form, unless there's room for the whole: `tall`). */
export function cardPicture(g: GameView, o: { closed: boolean; tall: boolean }): { p: Picture; size: PictureSize } | null {
  const p = g.over || g.archived ? null : pictureOf(g);
  if (!p) return null;
  const whole = o.tall && fitsClosed(p);
  // Your own team is there by name, so its picture is everyone else's (gone is good in a reversed one, so that one says it all); a race
  // says what the card's own line does, so it waits for the opened card.
  if (o.closed) return whole ? { p, size: p.kind === "team" && !p.reverse && p.seats[0].you ? "rest" : "full" } : hasLow(p) ? { p, size: "low" } : null;
  if (hasRest(p) && !(whole && p.kind !== "lineup")) return { p, size: p.kind === "picks" && !hasLow(p) ? "full" : "rest" };
  // Nothing of its own left to open: the season as everyone's line, where that's not what the closed card drew.
  const race = RACES.has(p.kind) ? racePicture(g) : null;
  return race && { p: race, size: "rest" };
}

/**
 * The picture on your own card: as it stands, but the first time it's in view after a reveal it starts where last week ended and plays
 * tonight's step, once (night-once.ts). A tap ends it there (inside the card's link the tap is the link's). Reduced motion: the end.
 */
export function StepPicture({ g, p, size, ep }: { g: GameView; p: Picture; size: PictureSize; ep: (n: number) => string }) {
  const last = p.steps.length;
  const [attach, state] = useOnce(`pic:${g.leagueId}`, p.steps[last - 1] ?? 0, last > 0);
  const [beat, setBeat] = useState<"before" | "in" | "done">(state === "still" ? "done" : "before");
  // Somebody goes tonight: their points first.
  const cut = p.kind === "cut" && Object.values(p.out).includes(p.steps[last - 1]);
  useEffect(() => {
    if (state !== "play" || beat === "done") return;
    // Last week's a moment, so you see what changes; a cut's points come in, then the blade.
    const id = setTimeout(() => setBeat(beat === "before" && cut ? "in" : "done"), beat === "before" ? 420 : 560);
    return () => clearTimeout(id);
  }, [state, beat, cut]);
  return (
    <div ref={attach} data-step-picture={beat} onClick={beat === "done" ? undefined : () => setBeat("done")}>
      <CardPicture g={g} p={p} size={size} ep={ep} whole={p} i={beat === "before" ? last - 1 : last} falling={beat === "in"} coming={beat === "before" && LANDS.has(p.kind)} moving={state === "play"} />
    </div>
  );
}
