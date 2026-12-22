"use client";

import type { ReactNode } from "react";
import { Check, X } from "lucide-react";
import type { AskedNight } from "@/lib/game/asked-nights";
import type { PicPerson, PicSeat, PicWeek, Picture, PictureOf, Weekly } from "@/lib/game/card-picture";
import { timesWords } from "@/lib/game/game-plays";
import type { GameView } from "@/lib/game/game-view";
import { roundName } from "@/lib/game/playoff-runs";
import { CardMini } from "./bingo";
import { dollars, first, GLIDE, GONE, labels, n1, SHOWN, some, Tile, type Drawn, type PictureSize } from "./card-picture-kit";
import { castName } from "./moves";
import { Face } from "./parts";

// The pictures of the games played a week at a time (docs/design-round/card-picture-shape.md, part b): who played and who sat, a match, whose
// each episode was, a race's track, answers, a pot, bets, bingo cards, a season call. card-picture.tsx picks between them; one key for all:
// yours in the ink, what counts bright and the rest quiet, green only for a gain or a right answer, red only for somebody going.

/** Inside the closed card the link says it all; opened, a picture says itself in words. */
const spoken = (size: PictureSize, words: () => string) => (size === "rest" ? ({ role: "img", "aria-label": words() } as const) : ({ "aria-hidden": true } as const));
type Ep = { ep: (n: number) => string };
/** Whoever took a night, side by side in one small square and never one over another; yours edged in the ink. */
const Minis = ({ seats }: { seats: PicSeat[] }) => {
  const size = seats.length === 1 ? 22 : 15;
  return (
    <span className={`grid place-items-center gap-0.5 ${seats.length > 1 ? "grid-cols-2" : ""}`}>
      {seats.slice(0, seats.length > 4 ? 3 : 4).map((s) => (
        <span key={s.playerId} className={`block overflow-hidden rounded-[4px] ${s.you ? "outline-[1.5px] outline-foreground" : ""}`}>
          <Tile s={{ ...s, you: false }} size={size} />
        </span>
      ))}
      {seats.length > 4 && <b className="type-num text-badge leading-none text-muted-foreground">+{seats.length - 3}</b>}
    </span>
  );
};
const signed = (n: number) => (n > 0 ? `+${n1(n)}` : n < 0 ? `−${n1(-n)}` : "0");
const tone = (n: number, quiet = false) => (n > 0 && !quiet ? "text-good" : "text-muted-foreground");
/** The week a step shows: the one just played, or the one about to land (`coming`: its people, their numbers still to come). */
const weekAt = (d: { i: number; coming: boolean }) => ({ k: Math.max(0, d.coming ? d.i : d.i - 1), hide: d.coming || d.i === 0 });
const castOf = (g: GameView, id: string | null | undefined) => (id ? (g.cast.find((c) => c.id === id) ?? null) : null);
const goneBy = (g: GameView, id: string, n: number) => {
  const c = castOf(g, id);
  return !!c && !c.won && c.knocked !== false && c.out != null && c.out <= n;
};
const Caption = ({ children }: { children: ReactNode }) => <small className="mb-1.5 block text-badge font-semibold leading-tight text-muted-foreground">{children}</small>;
/** What an opened card's part is, as the season graph names itself. */
const Head = ({ children }: { children: ReactNode }) => <h4 className="type-label mb-2.5 text-muted-foreground">{children}</h4>;
const Under = ({ xs }: { xs: (string | null)[] }) => (
  <span aria-hidden className="mt-1 grid text-badge leading-tight text-muted-foreground" style={{ gridTemplateColumns: `repeat(${xs.length}, minmax(0, 1fr))` }}>
    {xs.map((x, i) => (
      <span key={i} className="whitespace-nowrap text-center">{x}</span>
    ))}
  </span>
);

// ---------- who played, who sat ----------

interface One extends Partial<PicPerson> {
  id: string;
  gone?: boolean;
  just?: boolean;
}
/** A few people by name, what each made under them, what each cost on the photo's corner. */
function People({ g, xs, money, hide, quiet = false, size = 36, under }: { g: GameView; xs: One[]; money: Weekly["money"]; hide: boolean; quiet?: boolean; size?: number; under?: (x: One) => ReactNode }) {
  return (
    <ol className="flex flex-wrap gap-x-2 gap-y-1.5">
      {xs.map((x) => {
        const c = castOf(g, x.id);
        const price = money?.price[x.id];
        return (
          <li key={x.id} data-one={x.gone ? "gone" : quiet ? "sat" : "played"} className="flex min-w-[42px] flex-col items-start">
            <span className="relative block overflow-hidden rounded-[2px]" style={{ width: size, height: size }}>
              <Face src={c?.photo ?? null} name={c?.name} className={`size-full rounded-[2px] text-detail ${x.gone ? "opacity-55 grayscale" : quiet ? "opacity-50" : ""}`} />
              {x.just && <i className="absolute inset-x-0 bottom-0 h-[3px] bg-live" />}
              {x.times != null && <b className="type-num absolute right-0 top-0 rounded-bl-[3px] bg-background/85 px-[3px] text-badge leading-[13px]">×{x.times}</b>}
              {price != null && <b className="type-num absolute bottom-0 left-0 rounded-tr-[3px] bg-background/85 px-[3px] text-badge leading-[13px]">{dollars(price)}</b>}
            </span>
            <span className={`mt-0.5 whitespace-nowrap text-badge font-semibold leading-tight ${quiet || x.gone ? "text-muted-foreground" : ""}`}>{castName(c ?? undefined, g)}</span>
            <span className={`text-badge leading-tight text-muted-foreground transition-opacity duration-[280ms] motion-reduce:transition-none ${hide ? "opacity-0" : ""}`}>{under ? under(x) : x.points != null ? <b className={`type-num text-detail leading-tight ${tone(x.points, quiet)}`}>{signed(x.points)}</b> : " "}</span>
          </li>
        );
      })}
    </ol>
  );
}

const HOW = { start: ["Played", "On the bench"], best: ["Counted", "Didn't count"], pick: ["Picked", ""] } as const;

/** Your team one episode: who counted, who didn't and what they'd have made, and whoever has gone. */
function Squad({ p, g, s, i, coming, size = 36, ep }: { p: Weekly & { steps: number[] }; g: GameView; s: PicSeat; i: number; coming: boolean; size?: number } & Ep) {
  const { k, hide } = weekAt({ i, coming });
  const n = p.steps[k] ?? 0;
  const w = p.weeks[s.playerId]?.[k] ?? null;
  const on = new Set([...(w?.played ?? []), ...(w?.sat ?? [])].map((x) => x.id));
  // Whoever left before it is on nobody's list for the week; still yours to see, greyed. Someone new hasn't played yet.
  const rest = p.how === "pick" || k !== p.steps.length - 1 ? [] : (p.team[s.playerId] ?? []).filter((id) => !on.has(id));
  const mark = (x: One): One => ({ ...x, gone: !hide && goneBy(g, x.id, n), just: !hide && castOf(g, x.id)?.out === n && goneBy(g, x.id, n) });
  const sat = [...(w?.sat ?? []).map(mark), ...rest.map((id) => mark({ id })).sort((a, b) => Number(a.gone) - Number(b.gone))].slice(0, 6);
  const [played, bench] = HOW[p.how];
  const group = (label: string, xs: One[], quiet: boolean) =>
    xs.length > 0 && (
      <span className="block min-w-0">
        <Caption>{label}</Caption>
        <People g={g} xs={xs} money={p.money} hide={hide} quiet={quiet} size={size} />
      </span>
    );
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-2">
      {group([`${played} ${ep(n)}`, w && w.times !== 1 ? timesWords(w.times).toLowerCase() : null].filter(Boolean).join(" · "), (w?.played ?? []).map(mark), false)}
      {group((w?.sat.length ?? 0) || rest.some((id) => !goneBy(g, id, n)) ? bench : "Gone home", sat, true)}
    </div>
  );
}

/** Someone else's: their people small, the ones who didn't count faint, and what the week came to. */
function SquadRow({ p, g, s, i, coming }: { p: Weekly & { steps: number[] }; g: GameView; s: PicSeat; i: number; coming: boolean }) {
  const { k, hide } = weekAt({ i, coming });
  const w = p.weeks[s.playerId]?.[k] ?? null;
  return (
    <li data-seat-week={s.playerId} className="grid grid-cols-[26px_minmax(0,1fr)_auto] items-center gap-2.5">
      <Tile s={s} size={26} />
      <span className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
        <b className="text-detail font-semibold">{first(s)}</b>
        <Faces g={g} w={w} n={hide ? 0 : (p.steps[k] ?? 0)} />
      </span>
      <b className={`type-num text-num-row transition-opacity duration-[280ms] motion-reduce:transition-none ${hide ? "opacity-0" : ""} ${s.you ? "" : "text-muted-foreground"}`}>{w ? signed(w.total) : ""}</b>
    </li>
  );
}
/** `n`: the episode it's after, for whoever has gone home by it. */
function Faces({ g, w, n }: { g: GameView; w: PicWeek | null; n: number }) {
  const face = (x: PicPerson, cls: string) => {
    const c = castOf(g, x.id);
    return <Face key={x.id} src={c?.photo ?? null} name={c?.name} className={`size-[26px] flex-none rounded-[2px] text-badge ${goneBy(g, x.id, n) ? "opacity-55 grayscale" : cls}`} />;
  };
  return (
    <span className="flex gap-[3px]">
      {w?.played.slice(0, 6).map((x) => face(x, ""))}
      {!!w?.sat.length && <i className="w-1" />}
      {w?.sat.slice(0, 4).map((x) => face(x, "opacity-40"))}
    </span>
  );
}

export function Lineup({ p, g, i, size, coming, ep }: Drawn<PictureOf<"lineup">> & Ep) {
  if (size === "rest") return <Buys p={p} g={g} i={i} />;
  const [me] = p.seats;
  const { k, hide } = weekAt({ i, coming });
  const left = me.you ? (p.weeks[me.playerId]?.[k]?.left ?? 0) : 0;
  const others = some(p.seats, me.you);
  return (
    <div data-picture="lineup" data-step={i} aria-hidden>
      {me.you && <Squad p={p} g={g} s={me} i={i} coming={coming} size={size === "low" ? 36 : 42} ep={ep} />}
      {size === "full" && left > 0 && <p data-left className={`mt-2 text-detail text-muted-foreground ${hide ? "opacity-0" : ""}`}>Your bench had {n1(left)} more {left === 1 ? "point" : "points"} in it</p>}
      {size === "full" && others.length > 0 && (
        <ul className={`grid gap-2 ${me.you ? "mt-3 border-t border-border pt-3" : ""}`}>
          {others.map((s) => (
            <SquadRow key={s.playerId} p={p} g={g} s={s} i={i} coming={coming} />
          ))}
        </ul>
      )}
    </div>
  );
}

/** Money against points: what each of yours cost, and what they've made you. */
function Buys({ p, g, i }: { p: PictureOf<"lineup">; g: GameView; i: number }) {
  const [me] = p.seats;
  const made = new Map<string, number>((p.team[me.playerId] ?? []).map((id) => [id, 0]));
  for (const w of p.weeks[me.playerId].slice(0, i)) for (const x of w?.played ?? []) made.set(x.id, (made.get(x.id) ?? 0) + x.points);
  const price = (id: string): number | null => p.money!.price[id] ?? null;
  const xs = [...made].sort((a, b) => b[1] - a[1]);
  if (!xs.length) return null;
  const dear = Math.max(1, ...xs.map(([id]) => price(id) ?? 0));
  const most = Math.max(1, ...xs.map(([, n]) => n));
  const bar = (share: number, cls: string, text: string) => (
    <span className="block">
      <b className={`type-num block text-num-row leading-none ${cls === "bg-foreground" ? "" : "text-muted-foreground"}`}>{text}</b>
      <span className="mt-1 block h-[5px] overflow-hidden rounded-[1px] bg-foreground/10">
        <i className={`block h-full origin-left ${cls}`} style={{ transform: `scaleX(${Math.max(0, Math.min(1, share))})` }} />
      </span>
    </span>
  );
  return (
    <div data-picture="lineup" data-buys={xs.length} data-step={i}>
      <p className="grid grid-cols-[28px_minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1fr)] gap-x-3 pb-1.5 text-detail text-muted-foreground">
        <span className="type-label col-span-2">Your team</span>
        <span>{p.money!.now ? "Costs now" : "Cost"}</span>
        <span>Made you</span>
      </p>
      <ul className="grid gap-2.5">
        {xs.map(([id, n]) => {
          const c = castOf(g, id);
          const out = goneBy(g, id, p.steps[i - 1] ?? 0);
          return (
            <li key={id} className="grid grid-cols-[28px_minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1fr)] items-center gap-x-3">
              <Face src={c?.photo ?? null} name={c?.name} className={`size-7 rounded-[2px] text-badge ${out ? "opacity-55 grayscale" : ""}`} />
              <span className={`truncate text-body-small font-semibold ${out ? "text-muted-foreground" : ""}`}>{castName(c ?? undefined, g)}</span>
              {price(id) == null ? <span className="text-detail text-muted-foreground">{out ? "Gone home" : ""}</span> : bar(price(id)! / dear, "bg-muted-foreground/60", dollars(price(id)!))}
              {bar(n / most, "bg-foreground", n1(n))}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ---------- head to head ----------

export function Match({ p, g, i, size, coming }: Drawn<PictureOf<"match">>) {
  const { k, hide } = weekAt({ i, coming });
  const [me] = p.seats;
  const x = me.you ? p.matches[me.playerId][k] : null;
  const them = x?.against ? (p.seats.find((s) => s.playerId === x.against) ?? null) : null;
  const side = (s: PicSeat | null, name: string, w: PicWeek | null, score: number | null, won: boolean) => (
    <li data-side={s?.playerId ?? "middle"} className="grid min-h-[30px] grid-cols-[26px_minmax(0,max-content)_1fr_auto] items-center gap-2.5">
      {s ? <Tile s={s} size={26} /> : <span className="size-[26px] rounded-[7px] bg-secondary" />}
      <b className={`text-row ${won ? "font-bold" : "font-semibold"} ${won || s?.you ? "" : "text-muted-foreground"}`}>{name}</b>
      <span className="flex min-w-0 justify-end">{w && <Faces g={g} w={{ ...w, sat: [] }} n={hide ? 0 : (p.steps[k] ?? 0)} />}</span>
      <b className={`type-num min-w-9 text-right text-num leading-none transition-opacity duration-[280ms] motion-reduce:transition-none ${hide ? "opacity-0" : ""} ${won ? "" : "text-muted-foreground"}`}>{score == null ? "" : n1(score)}</b>
    </li>
  );
  const match = me.you && size !== "rest" && (
    <ul className="grid gap-2">
      {!x ? (
        <li className="text-body-small text-muted-foreground">Nobody to play this time</li>
      ) : (
        <>
          {side(me, "You", p.weeks[me.playerId][k], x.us, hide || x.r !== "L")}
          {side(them, them ? first(them) : x.median ? "The middle score" : (x.against ?? "Nobody"), them ? p.weeks[them.playerId][k] : null, x.them, hide || x.r !== "W")}
        </>
      )}
    </ul>
  );
  if (size === "low") return <div data-picture="match" data-step={i} aria-hidden>{match}</div>;
  return (
    <div data-picture="match" data-step={i} {...spoken(size, () => p.seats.map((s) => `${first(s)}: ${p.matches[s.playerId].slice(0, i).map((x) => (x ? { W: "won", L: "lost", T: "tied" }[x.r] : "sat out")).join(", ")}`).join(". "))}>
      {match}
      {p.bracket && i === p.steps.length && <Bracket p={p} rounds={p.bracket} className={match ? "mt-4" : "mb-4"} />}
      {!match && <Head>{p.matches[p.seats[0].playerId].some((y) => y?.r === "T") || Object.values(p.matches).flat().some((y) => y?.r === "T") ? "Won, lost and tied" : "Won and lost"}</Head>}
      <ul data-runs className={`grid gap-1.5 ${match ? "mt-3.5 border-t border-border pt-3.5" : ""}`}>
        {some(p.seats, false).map((s) => {
          const xs = p.matches[s.playerId].slice(0, i);
          const count = (r: "W" | "L" | "T") => xs.filter((y) => y?.r === r).length;
          const t = count("T");
          return (
            <li key={s.playerId} className="grid grid-cols-[26px_minmax(0,1fr)_auto] items-center gap-2.5">
              <Tile s={s} size={26} />
              <ol className="flex gap-[3px]">
                {p.steps.slice(-SHOWN).map((n, j) => {
                  const y = p.matches[s.playerId][Math.max(0, p.steps.length - SHOWN) + j];
                  const on = Math.max(0, p.steps.length - SHOWN) + j < i && y;
                  return (
                    <li key={n} data-r={on ? y.r : undefined} className={`grid h-6 max-w-7 flex-1 place-items-center rounded-[2px] text-badge font-bold ${!on ? "bg-foreground/[0.05]" : y.r === "W" ? "bg-foreground/85 text-background" : "bg-foreground/[0.07] text-muted-foreground"}`}>
                      {on ? y.r : ""}
                    </li>
                  );
                })}
              </ol>
              {size === "full" && <b className={`type-num min-w-11 text-right text-num-row ${s.you ? "" : "text-muted-foreground"}`}>{[count("W"), count("L"), ...(t ? [t] : [])].join("–")}</b>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** The playoffs so far: a column a round, whoever won each going on. */
function Bracket({ p, rounds, className }: { p: PictureOf<"match">; rounds: NonNullable<PictureOf<"match">["bracket"]>; className: string }) {
  const of = (id: string | null, points: number | null, won: boolean, over: boolean) => {
    const s = p.seats.find((x) => x.playerId === id);
    return (
      <span className={`flex items-center gap-2 ${over && !won ? "opacity-45" : ""}`}>
        {s ? <Tile s={s} size={24} /> : <i className="block size-6 rounded-[7px] bg-secondary" />}
        <b className="min-w-0 flex-1 truncate text-detail font-semibold">{s ? first(s) : ""}</b>
        {points != null && <b className="type-num text-num-row">{n1(points)}</b>}
      </span>
    );
  };
  return (
    <div data-bracket={rounds.length} className={`grid items-center gap-4 ${className}`} style={{ gridTemplateColumns: `repeat(${rounds.length}, minmax(0, 1fr))` }}>
      {rounds.map((r) => (
        <div key={r.round} className="grid gap-3">
          <Caption>{roundName(r.round, rounds.length)}</Caption>
          {r.games.map((x, j) => (
            <span key={j} className="grid gap-1.5 border-l border-edge pl-2.5">
              {of(x.a, x.aPoints, x.winner === x.a, r.played)}
              {of(x.b, x.bPoints, x.winner === x.b, r.played)}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

// ---------- whose each episode was, and the way to a number ----------

export function Won({ p, g, i, size, coming, ep }: Drawn<PictureOf<"won">> & Ep) {
  const [me] = p.seats;
  const from = Math.max(0, p.steps.length - 10);
  const steps = p.steps.slice(from);
  return (
    <div data-picture="won" data-step={i} aria-hidden>
      <Caption>Who won each episode</Caption>
      <ol className="flex gap-1">
        {steps.map((n, j) => {
          const won = from + j < i ? p.seats.filter((s) => p.won[s.playerId][from + j]) : [];
          return (
            <li key={n} data-won={won.length} className="grid h-9 min-w-0 flex-1 place-items-center rounded-[3px] bg-foreground/[0.06]">
              <span className={`block ${GONE}`} style={won.length ? undefined : { transform: "translateY(6px)", opacity: 0 }}>
                <Minis seats={won} />
              </span>
            </li>
          );
        })}
      </ol>
      <Under xs={labels(steps, steps.length, ep)} />
      {size === "full" && me.you && p.weeks[me.playerId].some(Boolean) && <div className="mt-3"><Squad p={p} g={g} s={me} i={i} coming={coming} ep={ep} /></div>}
    </div>
  );
}

/** A number to get to: low, everyone on the one track; whole, a lane each with your team under them. */
export function Track({ p, g, i, size, coming, ep }: Drawn<PictureOf<"track">> & Ep) {
  const at = (s: PicSeat) => (i ? (p.totals[s.playerId][i - 1] ?? 0) : 0);
  const share = (s: PicSeat) => Math.max(0, Math.min(1, at(s) / p.to));
  const [me] = p.seats;
  const finish = (
    <span className="absolute inset-y-0 right-0 w-0.5 bg-foreground">
      <b className="type-num absolute -top-0.5 right-1.5 whitespace-nowrap text-detail leading-none text-muted-foreground">{n1(p.to)}</b>
    </span>
  );
  if (size === "low" && p.seats.length > 4) {
    // Level people stand one above another, three high at most: past that the best of them stand for the rest.
    const tile = 24;
    const rows: PicSeat[][] = [];
    const px = (s: PicSeat) => share(s) * 296;
    const level = new Map<string, number>();
    const order = [...p.seats].sort((a, b) => Number(b.you) - Number(a.you) || at(b) - at(a)).filter((s) => {
      const r = [0, 1, 2].find((k) => !rows[k]?.some((x) => Math.abs(px(x) - px(s)) < tile + (x.you ? 7 : 3)));
      if (r === undefined) return false;
      (rows[r] ??= []).push(s);
      level.set(s.playerId, r);
      return true;
    });
    const h = rows.length * (tile + 3) + 12;
    return (
      <div data-picture="track" data-step={i} aria-hidden className="relative" style={{ height: h + 8 }}>
        <i className="absolute inset-x-0 bottom-0 block h-[3px] bg-foreground/15" />
        {finish}
        {order.map((s) => (
          <span key={s.playerId} data-on-track={s.playerId} className={`absolute left-0 right-[28px] ${GLIDE}`} style={{ bottom: 6 + level.get(s.playerId)! * (tile + 3), transform: `translateX(${share(s) * 100}%)` }}>
            <Tile s={s} size={tile} />
          </span>
        ))}
      </div>
    );
  }
  const tile = size === "low" ? 20 : 28;
  return (
    <div data-picture="track" data-step={i} aria-hidden>
      <div className="relative">
        <ul className={`grid pt-3 ${size === "low" ? "gap-1" : "gap-1.5"}`}>
          {some(p.seats, false).map((s) => (
            <li key={s.playerId} data-on-track={s.playerId} className="relative" style={{ height: tile }}>
              <span className="absolute inset-x-0 top-1/2 block h-[3px] bg-foreground/10" />
              <span className="absolute left-0 top-1/2 block h-[3px]" style={{ right: tile + 2 }}>
                <i className={`block h-full origin-left ${GLIDE} ${s.you ? "bg-foreground" : "bg-muted-foreground/60"}`} style={{ transform: `scaleX(${share(s)})` }} />
              </span>
              {/* At the line when they've made it; the number goes behind whoever is past half way, so it never covers what's left. */}
              <span className={`absolute left-0 top-0 ${GLIDE}`} style={{ right: tile + 2, transform: `translateX(${share(s) * 100}%)` }}>
                <span className="relative block" style={{ width: tile, height: tile }}>
                  <Tile s={s} size={tile} />
                  <b className={`type-num absolute top-1/2 -translate-y-1/2 bg-card px-1.5 text-num-row leading-none ${share(s) > 0.5 ? "right-full" : "left-full"} ${s.you ? "mx-1" : "text-muted-foreground"}`}>{n1(at(s))}</b>
                </span>
              </span>
            </li>
          ))}
        </ul>
        {finish}
      </div>
      {size === "full" && me.you && p.weeks[me.playerId].some(Boolean) && <div className="mt-3.5"><Squad p={p} g={g} s={me} i={i} coming={coming} ep={ep} /></div>}
    </div>
  );
}

// ---------- questions ----------

/** One night of answers: whom they said, ticked where it was right; else how many of the night's they got. */
function AskedCell({ g, x, on, by, most, vary }: { g: GameView; x: AskedNight | null; on: boolean; by: PictureOf<"asked">["by"]; most: number; vary: boolean }) {
  const c = x?.who ? castOf(g, x.who) : null;
  const good = !!x && (by === "points" ? x.got > 0 : x.right > 0);
  return (
    <li className="min-w-0" data-night={!x ? undefined : good ? "right" : "wrong"}>
      <span className={`relative block overflow-hidden rounded-[2px] bg-foreground/[0.07] ${by === "right" || by === "pick" ? "aspect-[4/5]" : "h-8"}`}>
        {x && (
          <span className={`absolute inset-0 ${GONE}`} style={on ? undefined : { transform: "translateY(6px)", opacity: 0 }}>
            {x.who ? (
              <Face src={c?.photo ?? null} name={c?.name ?? "–"} className={`size-full rounded-[2px] text-badge ${good ? "" : "opacity-40"}`} />
            ) : (
              <>
                <i className="absolute inset-0 block origin-bottom bg-foreground/25" style={{ transform: `scaleY(${by === "points" ? Math.max(0, x.got) / most : x.right / x.of})` }} />
                <b className={`type-num absolute inset-0 grid place-items-center text-num-row ${good ? "" : "text-muted-foreground"}`}>{by === "points" ? n1(x.got) : by === "count" ? x.right : ""}</b>
              </>
            )}
            {by === "right" && !good && <X strokeWidth={3.5} className={`absolute size-3.5 text-muted-foreground ${x.who ? "bottom-0 right-0 rounded-tl-[3px] bg-background/85 p-px" : "inset-0 m-auto"}`} />}
            {by === "right" && good && <Check strokeWidth={4} className={`absolute size-3.5 text-good ${x.who ? "bottom-0 right-0 rounded-tl-[3px] bg-background/85 p-px" : "inset-0 m-auto"}`} />}
          </span>
        )}
      </span>
      {vary && <b className={`type-num mt-0.5 block text-center text-badge leading-tight ${x && on ? tone(x.got) : "opacity-0"}`}>{!x || (by === "right" && !x.got) ? " " : signed(x.got)}</b>}
    </li>
  );
}

/** What was there to win each night, and who took it; one nobody took goes on to the next. */
function Pot({ p, i, ep }: { p: PictureOf<"asked">; i: number } & Ep) {
  const from = Math.max(0, p.steps.length - 10);
  const pot = p.pot!.slice(from);
  const top = Math.max(1, ...p.pot!.map((x) => x?.worth ?? 0));
  const steps = p.steps.slice(from);
  return (
    <div data-pot={pot.length}>
      <Caption>{pot.some((x) => x?.carries) || new Set(pot.map((x) => x?.worth)).size > 1 ? "The pot grows until someone's right" : `${n1(top)} points each episode, split between everyone right`}</Caption>
      <ol className="flex items-end gap-1" style={{ height: 84 }}>
        {pot.map((x, j) => {
          const on = from + j < i && !!x;
          const took = x ? p.seats.filter((s) => x.took.includes(s.playerId)) : [];
          return (
            <li key={steps[j]} data-took={took.length} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end">
              <span className={`mb-1 block ${GONE}`} style={on ? undefined : { transform: "translateY(-6px)", opacity: 0 }}>
                <Minis seats={took} />
              </span>
              <span className={`relative block w-full max-w-[34px] rounded-t-[1px] ${took.length ? "bg-foreground/80" : "bg-foreground/15"} ${on ? "" : "opacity-0"}`} style={{ height: 16 + (x ? (x.worth / top) * 28 : 0) }}>
                <b className={`type-num absolute inset-x-0 bottom-0.5 text-center text-detail leading-none ${took.length ? "text-background" : "text-muted-foreground"}`}>{x ? n1(x.worth) : ""}</b>
              </span>
            </li>
          );
        })}
      </ol>
      <Under xs={labels(steps, steps.length, ep)} />
    </div>
  );
}

const BOT = { playerId: "bot-asked", id: "bot-asked", name: "The bot", you: false, bot: true, place: 0 };
export function Asked({ p, g, i, whole, size, ep }: Drawn<PictureOf<"asked">> & Ep) {
  const [me] = p.seats;
  const of = Math.max(size === "low" ? 8 : 1, Math.min(SHOWN, whole.steps.length));
  const from = Math.max(0, whole.steps.length - SHOWN);
  const cells = (xs: (AskedNight | null)[], varies: boolean, vary = varies && p.by !== "points") => (
    <ol className="grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${of}, minmax(0, 40px))` }}>
      {Array.from({ length: Math.min(of, whole.steps.length) }, (_, k) => (
        <AskedCell key={k} g={g} x={xs[from + k] ?? null} on={from + k < i} by={p.by} most={p.most} vary={vary} />
      ))}
    </ol>
  );
  const row = (s: PicSeat, xs: (AskedNight | null)[], vary: boolean) => {
    const seen = xs.slice(0, i).filter((x): x is AskedNight => !!x);
    const right = seen.reduce((t, x) => t + x.right, 0);
    return (
      <li key={s.playerId} className="grid grid-cols-[30px_1fr] gap-x-3">
        <span className="pt-0.5"><Tile s={s} size={30} /></span>
        <span className="min-w-0">
          {cells(xs, vary)}
          <span className="mt-1 flex gap-2 text-detail text-muted-foreground">
            <b className="font-semibold text-foreground">{s === BOT ? "The bot" : first(s)}</b>
            {p.by === "right" ? `${right} of ${seen.length} right` : p.by === "count" ? `${right} right` : p.by === "pick" ? `${seen.filter((x) => x.got > 0).length} of ${seen.length} scored` : seen.length ? `best ${n1(Math.max(...seen.map((x) => x.got)))}` : null}
          </span>
        </span>
      </li>
    );
  };
  const pot = p.pot && <Pot p={p} i={i} ep={ep} />;
  // What the row is, for someone who has never read the rules.
  const qs = g.page.questions;
  const say = p.by === "right" ? `${qs.length === 1 ? qs[0].ask : "Right each episode"}${p.bot ? " You against the bot" : ""}` : p.by === "points" && qs.length === 1 && qs[0].ask ? `${qs[0].ask}: points each episode` : p.by === "count" ? [`How many right${qs.length > 1 && !p.pot ? ` of ${qs.length}` : ""} each episode`, ...(g.page.facts.parlays ?? []).slice(0, 1).map((x) => `${x.of.length === 2 ? "both" : `all ${x.of.length}`} right pays ×${x.times}`)].join(" · ") : p.by === "points" ? "Points each episode" : me.you && size === "low" ? "Your pick each episode" : "A pick each episode";
  if (size === "low")
    return (
      <div data-picture="asked" data-step={i} aria-hidden>
        {!pot && <Caption>{say}</Caption>}
        {pot ?? (p.bot ? (
          <ul className="grid gap-1.5">
            {[[me, p.nights[me.playerId]] as const, [BOT, p.bot] as const].map(([s, xs]) => (
              <li key={s.playerId} className="grid grid-cols-[26px_1fr_auto] items-center gap-x-3">
                <Tile s={s} size={26} />
                {cells(xs, false)}
                <b className={`type-num text-num-row ${s.you ? "" : "text-muted-foreground"}`}>{xs.slice(0, i).reduce((t, x) => t + (x?.right ?? 0), 0)}</b>
              </li>
            ))}
          </ul>
        ) : (
          <>
            {cells(p.nights[me.playerId], p.vary)}
            <span aria-hidden className="mt-1 grid gap-[3px] text-badge leading-tight text-muted-foreground" style={{ gridTemplateColumns: `repeat(${of}, minmax(0, 40px))` }}>
              {labels(whole.steps.slice(from), Math.min(of, whole.steps.length), ep).map((x, k) => (
                <span key={k} className="whitespace-nowrap text-center">{x}</span>
              ))}
            </span>
          </>
        ))}
      </div>
    );
  const rows = some(p.seats, size === "rest" && me.you && !p.pot);
  return (
    <div data-picture="asked" data-step={i} {...spoken(size, () => rows.map((s) => `${first(s)}: ${p.by === "points" || p.by === "pick" ? `best ${n1(Math.max(0, ...p.nights[s.playerId].slice(0, i).map((x) => x?.got ?? 0)))}` : `${p.nights[s.playerId].slice(0, i).reduce((t, x) => t + (x?.right ?? 0), 0)} right`}`).join(". "))}>
      {pot && size === "full" && <div className="mb-4">{pot}</div>}
      {size === "full" && !pot && <Caption>{say}</Caption>}
      {size === "rest" && <Head>{p.by === "pick" ? "Everyone's picks" : "Everyone's answers"}</Head>}
      <ul className="grid gap-3">
        {rows.map((s) => row(s, p.nights[s.playerId], p.vary && !p.pot && (s.you || p.by === "pick")))}
        {p.bot && size === "full" && row(BOT, p.bot, false)}
      </ul>
    </div>
  );
}

// ---------- bets ----------

/** What each episode's bets did to your bank, and what you'd put on them. */
export function Bank({ p, i, ep }: Drawn<PictureOf<"bank">> & Ep) {
  const [me] = p.seats;
  const from = Math.max(0, p.steps.length - 10);
  const steps = p.steps.slice(from);
  const xs = p.bets[me.playerId].slice(from);
  const all = xs.map((x) => x?.net ?? 0);
  const [up, down] = [Math.max(0, ...all), Math.max(0, ...all.map((n) => -n))];
  const room = 44;
  const scale = room / Math.max(1, up + down);
  return (
    <div data-picture="bank" data-step={i} aria-hidden>
      <Caption>Won and lost each episode, from {n1(p.start)}</Caption>
      <ol className="flex gap-1">
        {xs.map((x, j) => {
          const net = x?.net ?? 0;
          const on = from + j < i;
          return (
            <li key={steps[j]} data-net={net} className="relative min-w-0 flex-1" style={{ height: room + 28 }}>
              <i className="absolute inset-x-0 block h-px bg-edge" style={{ top: 14 + up * scale }} />
              <i className={`absolute inset-x-[4px] block rounded-[1px] ${GLIDE} ${net > 0 ? "origin-bottom bg-good" : "origin-top bg-muted-foreground/60"}`} style={{ top: 14 + (net > 0 ? up - net : up) * scale, height: Math.max(net ? 2 : 0, Math.abs(net) * scale), transform: `scaleY(${on ? 1 : 0})` }} />
              <b className={`type-num absolute inset-x-0 text-center text-badge leading-[13px] ${tone(net)} ${on && x ? "" : "opacity-0"}`} style={net >= 0 ? { top: (up - net) * scale } : { top: 15 + (up - net) * scale }}>{signed(Math.round(net))}</b>
            </li>
          );
        })}
      </ol>
      <Under xs={labels(steps, steps.length, ep)} />
      {xs.some((x) => x?.staked) && (
        <p className="mt-2 text-detail text-muted-foreground">
          {(() => {
            const seen = p.bets[me.playerId].slice(0, i);
            const last = seen.at(-1);
            const bet = seen.reduce((t, x) => t + (x?.staked ?? 0), 0);
            return [last?.staked ? `Bet ${n1(last.staked)} on ${ep(p.steps[i - 1])}` : null, bet ? `${n1(bet)} over the season` : null].filter(Boolean).join(", ");
          })()}
        </p>
      )}
    </div>
  );
}

// ---------- bingo ----------

const NINE = Array.from({ length: 9 }, (_, i) => ({ key: String(i) }));
export function Cards({ p, i, size, ep }: Drawn<PictureOf<"cards">> & Ep) {
  const [me] = p.seats;
  const from = Math.max(0, p.steps.length - 8);
  const steps = p.steps.slice(from);
  const row = (s: PicSeat) => (
    <ol className="flex gap-1.5">
      {steps.map((n, j) => {
        const x = from + j < i ? p.cards[s.playerId][from + j] : null;
        return (
          <li key={n} data-lines={x?.counted.length ?? 0} className={x ? "" : "opacity-40"}>
            <CardMini squares={NINE} ticked={x?.ticked ?? []} counted={x?.counted ?? []} cell={size === "low" ? 8 : 7} gap={1} />
          </li>
        );
      })}
    </ol>
  );
  const under = labels(steps, steps.length, ep);
  const seats = some(p.seats, size === "rest" && me.you);
  if (size === "low")
    return (
      <div data-picture="cards" data-step={i} aria-hidden className="w-max">
        {row(me)}
        <Under xs={under} />
      </div>
    );
  return (
    <div data-picture="cards" data-step={i} {...spoken(size, () => seats.map((s) => `${first(s)}: a line in ${p.cards[s.playerId].slice(0, i).filter((x) => x?.counted.length).length} of ${i}`).join(". "))}>
      {size === "rest" && <Head>Everyone&apos;s cards</Head>}
      <ul className="grid gap-3">
        {seats.map((s) => (
          <li key={s.playerId} className="grid grid-cols-[26px_1fr] items-center gap-x-3">
            <Tile s={s} size={26} />
            {row(s)}
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------- a season call, still open ----------

export function Calls({ p, g, i, size }: Drawn<PictureOf<"calls">>) {
  const n = i ? p.steps[i - 1] : 0;
  const seats = some(p.seats, false, 6).filter((s) => p.named[s.playerId].length);
  const face = size === "low" ? 36 : 44;
  return (
    <div data-picture="calls" data-step={i} aria-hidden>
      <Caption>{p.ask}</Caption>
      <ol className="flex flex-wrap gap-x-4 gap-y-2">
        {seats.map((s) => {
          const c = castOf(g, p.named[s.playerId][0]);
          const out = !!c && goneBy(g, c.id, n);
          return (
            <li key={s.playerId} data-named={out ? "gone" : "in"} className="flex min-w-[52px] flex-col items-start">
              <span className="relative mb-1.5 mr-2 block" style={{ width: face, height: face }}>
                <Face src={c?.photo ?? null} name={c?.name} className={`size-full rounded-[2px] text-detail ${out ? "opacity-55 grayscale" : ""}`} />
                {out && c?.out === n && <i className="absolute inset-x-0 bottom-0 h-[3px] bg-live" />}
                <span className="absolute -bottom-1.5 -right-2.5"><Tile s={s} size={20} /></span>
              </span>
              <span className={`whitespace-nowrap text-badge font-semibold leading-tight ${out ? "text-muted-foreground" : ""}`}>{castName(c ?? undefined, g)}</span>
              <span className="text-badge leading-tight text-muted-foreground">{out ? "gone home" : "still in"}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** A reversed team's low picture: who has gone, which is what you want, and who's still in. */
export function Reversed({ p, g, i }: Drawn<PictureOf<"team">>) {
  const n = i ? p.steps[i - 1] : 0;
  const ids = p.team[p.seats[0].playerId] ?? [];
  const now = i === p.steps.length;
  const under = (x: { id: string }) => {
    const c = castOf(g, x.id);
    return now && c?.points != null ? <b className="type-num text-detail leading-tight">{n1(c.points)}</b> : " ";
  };
  const group = (label: string, xs: string[], quiet: boolean) =>
    xs.length > 0 && (
      <span className="block">
        <Caption>{label}</Caption>
        <People g={g} xs={xs.map((id) => ({ id }))} money={null} hide={false} quiet={quiet} under={under} />
      </span>
    );
  return (
    <div data-picture="team" data-reverse data-step={i} aria-hidden className="flex flex-wrap gap-x-6 gap-y-2">
      {group("Went home · the sooner, the more points", ids.filter((id) => goneBy(g, id, n)), false)}
      {group("Still in", ids.filter((id) => !goneBy(g, id, n)), true)}
    </div>
  );
}
export type WeeklyPicture = Extract<Picture, Weekly>;
