"use client";

import { createContext, useContext, useState, type ComponentProps, type ReactNode } from "react";
import { Check, Minus, X } from "lucide-react";
import { cameLate } from "@/lib/late-words";
import { sumOf, TAP, topOf, winOf, type NightRow } from "@/lib/sports/call-points";
import type { CallView, Standing } from "@/lib/sports/call-view";
import type { MidWho } from "@/lib/server/sports/midgame";
import { surname } from "@/lib/sports/matchup-game";
import { Avatar } from "../../ui/bars";
import { Chip, type ChipKind } from "../../ui/chip";
import type { Side } from "../live-strip";
import { TeamMark } from "../parts";
import { ground, type Shirt, type TableAnswer } from "./table";

// What a mid-game call is drawn from, wherever it is (docs/design-round/midgame-calls.md, 3): whose it is, the pair of answers with how
// likely each is and then everyone's faces, the climb to the number, the time left. And the points (docs/design-round/calls-points.md):
// what's on it, and the night's table.

/** Everyone's answers, as far as you may see them. */
export type Said = (MidWho & { answer: string; bet?: number | null; t?: number | null; late?: true })[];

/** ESPN's picture of a player by their id, at the size the rosters' come in; one it hasn't got is their number (Shot). */
export const headshotOf = (league: string, id: string) => `https://a.espncdn.com/combiner/i?img=/i/headshots/${league.split("/").pop()}/players/full/${id}.png&w=160&h=160&scale=crop`;

/** Who's who in the game a screen's about, by their id: their number, and their side's color (ShirtsContext, from `shirtsOf`). Null for somebody who isn't in it. */
export const ShirtsContext = createContext<(id: string) => (Shirt & { name: string }) | null>(() => null);
/** `rosters`: each side's own, where there are any, for a sport whose box score has no numbers. */
export function shirtsOf(sides: { id: string; color?: string | null }[], people: Record<string, { name: string; team: string; number?: string }> | undefined, rosters?: ({ id: string; jersey?: string | null }[] | null | undefined)[]) {
  return (id: string) => {
    const p = people?.[id];
    if (!p) return null;
    return { name: surname(p.name), number: p.number ?? rosters?.flatMap((r) => r ?? []).find((x) => x.id.replace(/^[a-z]+:/, "") === id)?.jersey ?? null, color: sides.find((s) => s.id === p.team)?.color ?? null };
  };
}
/** A question's answers as the table has them: a side's own color and mark; or a player's picture, on his team's color where the question's one that says whose he is. */
export const answersOn = (v: CallView, o: { odds: Record<string, number> | null | undefined; sides: Side[]; league: string; shirts: (id: string) => Shirt | null }): TableAnswer[] =>
  v.answers.map((a) => {
    const side = a.team ? (o.sides.find((s) => s.id === a.team) ?? null) : null;
    return { value: a.value, label: a.label, pc: o.odds?.[a.value] ?? null, team: a.person ? null : side, tint: a.person ? side?.color : null, photo: a.person ? headshotOf(o.league, a.person) : null, shirt: a.person ? o.shirts(a.person) : null };
  });
/** A player: his picture, and where there isn't one his number on his team's color, or his initial where nobody's said it. Never an empty circle. */
export function Shot({ src, who, name, corner, className = "", style, ...props }: { src: string | null; /** By ESPN's number. */ who?: string | null; name?: string; /** Something's over its foot, on the right: the number keeps clear of it. */ corner?: boolean } & Omit<ComponentProps<"img">, "src">) {
  const shirt = useContext(ShirtsContext)(who ?? "");
  const [broken, setBroken] = useState<string | null>(null);
  if (src && broken !== src)
    // eslint-disable-next-line @next/next/no-img-element -- ESPN's own picture of a player
    return <img src={src} alt="" {...props} style={style} onError={() => setBroken(src)} className={`object-cover object-[center_20%] ${className}`} />;
  return (
    <span aria-hidden data-shirt={shirt?.number ?? ""} className={`grid place-items-center overflow-hidden bg-secondary [container-type:size] ${corner ? "pb-[16%] pr-[18%]" : ""} ${className}`} style={{ ...style, ...(shirt && { background: ground(shirt.color) }) }}>
      <span className="type-num not-italic leading-none text-foreground" style={{ fontSize: "56cqmin" }}>
        {shirt?.number ?? (name || shirt?.name || "?").slice(0, 1)}
      </span>
    </span>
  );
}

/** Whose question it is: a player's face with their side's mark at its foot, two players' faces, a side's mark, or both sides', overlapped. */
export function Mark({ v, sides, league, size = 40 }: { v: CallView; sides: Side[]; league: string; size?: number }) {
  const club = sides.find((s) => s.id === v.team);
  const mark = (s: Side, big: boolean) => <TeamMark abbr={s.abbr} color={s.color} alt={s.alt} size={big ? "sm" : "xs"} team={`team:${league}:${s.id}`} />;
  if (v.person && v.and)
    return (
      <span className="relative block flex-none" style={{ width: size, height: size }} aria-hidden>
        {[v.person, v.and].map((id, i) => (
          <span key={id} className={`absolute ${i ? "bottom-0 right-0" : "left-0 top-0"}`} style={{ width: size * 0.66, height: size * 0.66 }}>
            <Shot src={headshotOf(league, id)} who={id} name={v.answers.find((a) => a.person === id)?.label} corner={!i} alt="" className={`absolute inset-0 size-full rounded-full bg-secondary object-cover ${i ? "shadow-[0_0_0_2px_var(--plate)]" : ""}`} />
          </span>
        ))}
      </span>
    );
  if (v.person)
    return (
      <span className="relative block flex-none" style={{ width: size, height: size }} aria-hidden>
        <Shot src={headshotOf(league, v.person)} who={v.person} name={v.title} corner={!!club && size >= 30} alt="" className="absolute inset-0 size-full rounded-full bg-secondary object-cover" />
        {club && size >= 30 && (
          <span className="absolute -bottom-1 -right-1 origin-bottom-right" style={{ transform: `scale(${(size * 0.5) / 26})` }}>
            {mark(club, false)}
          </span>
        )}
      </span>
    );
  if (club)
    return (
      <span className="grid flex-none place-items-center" style={{ width: size, ...(size < 26 ? { height: size } : {}) }}>
        {size < 26 ? <span style={{ transform: `scale(${size / 26})` }}>{mark(club, false)}</span> : mark(club, size >= 38)}
      </span>
    );
  return (
    <span className="relative block flex-none" style={{ width: size, height: size }} aria-hidden>
      {sides.map((s, i) => (
        <span key={s.id} className={`absolute ${i ? "bottom-0 right-0" : "left-0 top-0"}`} style={{ transform: `scale(${(size * 0.66) / 26})`, transformOrigin: i ? "bottom right" : "top left" }}>
          {mark(s, false)}
        </span>
      ))}
    </span>
  );
}

/** The number to watch for, set as the score is. */
export function Big({ text, n }: { text: string; n?: number }) {
  const at = n == null ? -1 : text.indexOf(` ${n} `);
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at + 1)}
      <span className="type-num text-num leading-none">{n}</span>
      {text.slice(at + 1 + String(n).length)}
    </>
  );
}

/** Which of the three chips a bet is: half, a tap's or double (what's left, under the least, is the smallest's). */
export const kindOf = (bet: number): ChipKind => (bet < TAP ? 0 : bet < TAP * 2 ? 1 : 2);

const CUT = ["polygon(0 0,100% 0,calc(100% - 8px) 100%,0 100%)", "polygon(8px 0,100% 0,100% 100%,0 100%)"];

/** The two answers, one connected pair on the forward slant (DESIGN.md, Answer pairs). Before you answer, buttons, each with how likely it
 *  is; after, yours lifted under the white rule and everyone's faces with their names, and no odds beside them (they'd read as votes). With
 *  points on it (`bet`), what each would win. `trivia`: a party's, with nothing on it (src/play/room/half-card.tsx): who it's between is never cut, and past two
 *  on one it's faces alone, their names being about to be said. `told`: which it was, known as that shuts: each one's number under their name, the right one
 *  green with a tick whoever said it, and nothing lit but that: yours, if it was wrong, keeps its rule and no more. */
export function Pair({ v, odds, bet = null, sides, league, mine, said, onAnswer, trivia = false, told = null }: { v: CallView; odds: Record<string, number> | null; bet?: number | null; sides: Side[]; league: string; mine: string | null; said: Said; onAnswer?: (value: string) => void; trivia?: boolean; told?: { right: string; n: Record<string, string> } | null }) {
  /** A crowd on one: the faces take the answer's own mark's room. */
  const crowd = v.answers.some((a) => said.filter((x) => x.answer === a.value).length > 3);
  /** Piles on one, so its half is taller: both answers start at the top. */
  const piles = v.answers.some((a) => said.filter((x) => x.answer === a.value).length > 2);
  return (
    <div role="group" aria-label={`${v.lead}. ${v.ask}`} className="flex gap-[3px]" data-mid-pair>
      {v.answers.map((a, i) => {
        const on = mine === a.value;
        const side = a.team ? sides.find((s) => s.id === a.team) : null;
        const here = said.filter((x) => x.answer === a.value).sort((x, y) => Number(y.you) - Number(x.you));
        const pc = mine ? null : (odds?.[a.value] ?? null);
        const right = told?.right === a.value;
        const lit = right ? "[background-image:linear-gradient(color-mix(in_oklab,var(--good)_26%,transparent),color-mix(in_oklab,var(--good)_26%,transparent))] [box-shadow:inset_0_3px_0_var(--good)]" : !on ? "" : told ? "[box-shadow:inset_0_2px_0_var(--foreground)]" : "[background-image:linear-gradient(color-mix(in_oklab,var(--foreground)_14%,transparent),color-mix(in_oklab,var(--foreground)_14%,transparent))] [box-shadow:inset_0_2px_0_var(--foreground)]";
        return (
          <button
            key={a.value}
            type="button"
            data-mid-answer={a.value}
            aria-pressed={on}
            aria-label={pc == null ? undefined : `${a.label}, ${pc}% likely${bet ? `, ${bet} wins ${winOf(bet, pc)}` : ""}${here.length ? `. ${names(here)}` : ""}`}
            disabled={!onAnswer}
            onClick={() => onAnswer?.(a.value)}
            style={{ clipPath: CUT[i] }}
            className={`nd-press group/answer relative min-w-0 flex-1 bg-edge p-px text-left transition-opacity duration-200 motion-reduce:transition-none focus-visible:outline-none ${(told ? !right : mine && !on && !here.length && !onAnswer) ? "opacity-55" : ""}`}
          >
            {/* The edge is a sheet under the face: a cut corner takes no outline. */}
            <span
              className={`flex size-full min-h-[58px] gap-2 bg-plate group-focus-visible/answer:[box-shadow:inset_0_0_0_3px_var(--foreground)] ${piles ? "items-start py-2" : told ? "items-center py-1" : "items-center"} ${i === 0 ? "pl-3 pr-4" : "pl-5 pr-3"} ${lit}`}
              style={{ clipPath: CUT[i] }}
            >
              {a.person && !crowd && <Shot src={headshotOf(league, a.person)} who={a.person} name={a.label} alt="" aria-hidden className={`size-8 flex-none rounded-full bg-secondary text-detail ${trivia ? "max-[359px]:hidden" : ""}`} />}
              {side && !crowd && <TeamMark abbr={side.abbr} color={side.color} alt={side.alt} size="xs" team={`team:${league}:${side.id}`} />}
              <span className="flex min-w-0 flex-1 flex-col justify-center">
                {/* On a narrow phone how likely it is goes under the answer, which is never cut for it. */}
                <span className={`flex items-baseline ${trivia ? "gap-x-1.5" : "flex-wrap justify-between gap-x-2"}`}>
                  <b className={`type-row font-bold ${trivia ? "min-w-0 leading-tight" : "max-w-full flex-none truncate"}`}>{a.label}</b>
                  {pc != null && !a.person && !side && <Odds pc={pc} bet={bet} />}
                </span>
                {told ? (
                  <span className="flex items-center gap-1.5">
                    <b className="type-num text-num leading-tight motion-safe:animate-[count-roll_.2s_cubic-bezier(.16,1,.3,1)_both]">{told.n[a.value]}</b>
                    {right && <Check className="size-[18px] flex-none text-good" strokeWidth={4} aria-label="right" />}
                  </span>
                ) : here.length > 0 ? (
                  <>
                    <SaidIt here={here} wins={bet && on ? winOf(bet, odds?.[a.value] ?? 50) : null} names={!trivia || here.length < 3} />
                    {/* (Faces alone, and their chips: whose came late is said under them. With names, it's in them.) */}
                    {here.some((w) => w.bet) && cameLate(here) && <small aria-hidden className="mt-0.5 truncate text-detail text-muted-foreground">{cameLate(here)}</small>}
                  </>
                ) : (
                  pc != null && (a.person || side) && <Odds pc={pc} bet={bet} />
                )}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
/** Everyone on an answer. With points, their chip with their face on it, yours first; past two, a pile for each size and the faces beside
 *  it. Never a name cut: whose they are is said aloud, and in Calls. Without points, faces and names. `wins`: beside yours while it's the
 *  only one there. */
function SaidIt({ here, wins, names: said }: { here: Said; wins: number | null; names: boolean }) {
  const face = (w: Said[number], n: number, on = false) => (
    <span key={w.who} className={on ? "absolute -bottom-0.5 left-[21px] rounded-[3px] [--rise:4px] [box-shadow:0_0_0_1.5px_var(--plate)] motion-safe:animate-[chat-in_.18s_cubic-bezier(.16,1,.3,1)_both]" : "motion-safe:animate-[chip-land_.24s_cubic-bezier(.16,1,.3,1)_both]"} style={{ animationDelay: `${(on ? 270 : 120) + n * 60}ms` }}>
      <Avatar id={w.userId ?? w.who} name={w.name} size={on ? 16 : 18} bot={w.bot} />
    </span>
  );
  if (!here.some((w) => w.bet))
    return (
      <span className="mt-1 flex items-center gap-1.5">
        <span className="flex flex-none gap-0.5">{here.slice(0, 4).map((w, n) => face(w, n))}</span>
        <small className={said ? "truncate text-detail text-muted-foreground" : "sr-only"}>{names(here)}</small>
      </span>
    );
  /** Yours slides there from the tray (ui/chip.tsx); the others' drop on as they're shown. */
  const lands = (you: boolean, n: number) => (you ? {} : { className: "motion-safe:animate-[bet-land_.26s_cubic-bezier(.3,.7,.3,1)_both]", style: { animationDelay: `${n * 60}ms` } });
  if (here.length < 3)
    return (
      <span className="mt-0.5 flex items-center gap-2" aria-label={names(here)}>
        {here.map((w, n) =>
          w.bet ? (
            <span key={w.who} data-bet-of={w.name} className="relative flex-none pr-[11px]">
              <Chip n={w.bet} kind={kindOf(w.bet)} size={26} {...(w.you ? { "data-chip-on": w.bet } : {})} {...lands(w.you, n)} />
              {face(w, n, true)}
            </span>
          ) : (
            face(w, n)
          )
        )}
        {wins != null && here.length === 1 && (
          <span className="type-small whitespace-nowrap tabular-nums">
            <Wins n={wins} />
          </span>
        )}
      </span>
    );
  const piles = [...new Set(here.map((w) => w.bet || 0))].sort((a, b) => Number(!a) - Number(!b));
  return (
    <span className="mt-1.5 flex flex-col gap-[7px]" aria-label={names(here)}>
      {piles.map((bet, i) => {
        const who = here.filter((w) => (w.bet || 0) === bet);
        const you = who.some((w) => w.you);
        return (
          <span key={bet} data-bet-pile={bet} className="flex items-center gap-1.5">
            {bet > 0 && <Chip n={bet} kind={kindOf(bet)} size={24} pile={who.length} {...(you ? { "data-chip-on": bet } : {})} {...lands(you, i)} />}
            <span className="flex flex-wrap gap-0.5">{who.map((w, n) => face(w, i + n))}</span>
          </span>
        );
      })}
    </span>
  );
}
/** Who said it, with what each of the others put on it (yours is said under the answers). */
export const names = (xs: { you: boolean; name: string; bet?: number | null; late?: true }[]) => xs.map((x) => (x.you ? "You" : `${x.name}${x.bet ? ` ${x.bet}` : ""}${x.late ? " late" : ""}`)).join(", ");

/** How likely an answer is, quieter than the answer; with points on it, what it would win. */
function Odds({ pc, bet }: { pc: number; bet: number | null }) {
  return (
    <span data-mid-odds={pc} data-mid-wins={bet ? winOf(bet, pc) : undefined} className="type-small max-w-full tabular-nums text-muted-foreground">
      {/* What it wins goes under, never off the edge, for somebody with their text set large. */}
      <span className="whitespace-nowrap">{bet ? `${pc}% ·` : `${pc}% likely`}</span> {bet ? <Wins n={winOf(bet, pc)} /> : null}
    </span>
  );
}
/** "wins 41", the number rolled as what's on it changes. */
export const Wins = ({ n }: { n: number }) => (
  <span className="whitespace-nowrap text-foreground">
    wins <b key={n} className="inline-block font-bold motion-safe:animate-[count-roll_.2s_cubic-bezier(.16,1,.3,1)_both]">{n}</b>
  </span>
);

/** The chips over a question asked in the row (midgame.tsx RowAsks), in the Calls chip's place: each one tapped goes on what's there already, and what's there has a tap to take the last one back. */
export function Tray({ chips, pile, left, most, onChip, onBack }: { chips: number[]; /** Down on your answer, or in your hand till there's one. */ pile: number[]; left: number; most: number; onChip: (n: number) => void; onBack: () => void }) {
  const down = sumOf(pile);
  const room = Math.min(left, most) - down;
  return (
    <span role="group" aria-label={`Chips. ${down} of your ${left}`} data-mid-stake={down} className="relative flex h-12 flex-none border-l border-border bg-secondary">
      <small aria-hidden className="pointer-events-none absolute inset-x-0 top-[5px] text-center text-badge font-bold uppercase leading-none tracking-[0.02em] text-muted-foreground">{down ? (room <= 0 ? "That\u2019s the most" : "Tap to add") : `Bet, you have ${left}`}</small>
      {chips.map((n, i) => (
        <button key={n} type="button" data-mid-size={n} aria-label={`Put ${n} on it`} disabled={room <= 0} onClick={() => onChip(n)} className="nd-press group/size flex h-12 w-10 items-end justify-center transition-opacity focus-visible:outline-none disabled:opacity-35">
          <span className={`mb-1 grid place-items-center rounded-full group-focus-visible/size:outline-[3px] group-focus-visible/size:outline-foreground ${!down && i === 1 ? "outline-2 outline-offset-1 outline-foreground" : ""}`}>
            <Chip n={n} kind={i as ChipKind} size={22} data-chip-home={n} />
          </span>
        </button>
      ))}
      <button type="button" data-pile-back disabled={!down} aria-label={down ? `${down} on it. Take ${pile[pile.length - 1]} back` : undefined} onClick={onBack} className={`nd-press flex h-12 w-11 items-end justify-center gap-0.5 pb-1.5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground ${down ? "" : "invisible"}`}>
        <b className="type-num text-num leading-none">{down}</b>
        <Minus className="size-3.5 flex-none text-muted-foreground" strokeWidth={3.5} aria-hidden />
      </button>
    </span>
  );
}

const FIRST = 5;
/** The night's table: everyone's points, their right calls beside them, the most first; past six, the first five (you always among them) and
 *  the rest a tap away. Someone answering without points is last, by their right calls. */
export function NightTable({ rows, top = null }: { rows: NightRow[]; /** Only the first few, and nothing to open. */ top?: number | null }) {
  const [open, setOpen] = useState(false);
  const cut = top ?? (rows.length > FIRST + 1 && !open ? FIRST : rows.length);
  const shown = topOf(rows, cut);
  return (
    <>
      <ol data-mid-table={rows.length}>
        {shown.map((r) => (
          <li key={r.who} data-mid-row-of={r.name} className="flex h-9 items-center gap-2.5">
            <span className="type-num w-4 flex-none text-num-row text-muted-foreground">{r.place ?? ""}</span>
            <Avatar id={r.who} name={r.name} size={26} bot={r.who.startsWith("bot:")} />
            <b className={`type-row min-w-0 flex-1 truncate ${r.you ? "font-extrabold" : ""}`}>{r.you ? "You" : r.name}</b>
            <small className="type-small flex-none tabular-nums text-muted-foreground">{[r.of ? `${r.right} of ${r.of} right` : null, r.late ? `${r.late} late` : null].filter(Boolean).join(" · ")}</small>
            {r.bank == null ? <small className="type-small w-16 flex-none text-right text-muted-foreground">no points</small> : <b className={`type-num w-11 flex-none text-right text-num leading-none ${r.place === 1 || r.you ? "" : "text-muted-foreground"}`}>{r.bank}</b>}
          </li>
        ))}
      </ol>
      {top == null && rows.length > FIRST + 1 && (
        <button type="button" data-mid-table-all aria-expanded={open} onClick={() => setOpen(!open)} className="nd-press type-small -ml-1 flex h-11 items-center px-1 font-bold underline underline-offset-[3px]">
          {open ? "Fewer" : `All ${rows.length}`}
        </button>
      )}
    </>
  );
}

/** The climb: from nothing to the number asked for, what was there as it was asked quieter than what's come since; a pair's two numbers
 *  read across one bar, split by share, each at its own face, yours
 *  ringed (`mine`). */
export function Climb({ v, s, league, mine = null, tall = false }: { v: CallView; s: Standing; league: string; mine?: string | null; tall?: boolean }) {
  const t = v.track;
  const num = tall ? "text-num" : "text-num-row";
  const bar = `relative min-w-0 flex-1 overflow-hidden rounded-[1px] bg-secondary ${tall ? "h-2" : "h-1.5"}`;
  const settle = "transition-transform duration-500 ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none";
  if (s.both) {
    const [a, b] = s.both;
    const lead = a === b ? 0 : a > b ? 1 : -1;
    const face = (i: number) => v.answers[i]?.person && <Shot src={headshotOf(league, v.answers[i].person!)} who={v.answers[i].person} name={v.answers[i].label} alt="" aria-hidden className={`flex-none rounded-full bg-secondary text-badge ${tall ? "size-7" : "size-5"} ${v.answers[i].value === mine ? "outline-2 outline-foreground" : ""}`} />;
    const won = (i: number) => !!s.answer && s.answer === mine && v.answers[i]?.value === mine;
    const share = a + b > 0 ? Math.max(0, Math.min(1, a / (a + b))) : 0.5;
    return (
      <span className="flex min-w-0 items-center gap-2" data-mid-climb={`${a}-${b}`} aria-label={`${v.answers[0]?.label} ${a}, ${v.answers[1]?.label} ${b}`}>
        {face(0)}
        <b className={`type-num flex-none ${num} ${lead < 0 ? "text-muted-foreground" : ""}`}>{a}</b>
        <span aria-hidden className={`flex min-w-0 flex-1 gap-[3px] ${tall ? "h-2" : "h-1.5"}`}>
          <i className={`rounded-[1px] ${won(0) ? "bg-good" : lead >= 0 ? "bg-foreground" : "bg-edge"}`} style={{ width: `${share * 100}%` }} />
          <i className={`flex-1 rounded-[1px] ${won(1) ? "bg-good" : lead <= 0 ? "bg-foreground" : "bg-edge"}`} />
        </span>
        <b className={`type-num flex-none ${num} ${lead > 0 ? "text-muted-foreground" : ""}`}>{b}</b>
        {face(1)}
      </span>
    );
  }
  if (!t) return null;
  const now = s.now ?? t.from;
  const share = Math.max(0, Math.min(1, now / t.to));
  // A play taken back since (December 24: a catch, 8 yards and then 3) leaves less than was there as it was asked: never drawn past where it stands.
  const then = Math.max(0, Math.min(share, t.from / t.to));
  const reached = s.answer === "yes";
  const done = !!s.answer;
  return (
    <span className="flex min-w-0 items-center gap-2" data-mid-climb={now} aria-label={`${now} of ${t.to} ${t.unit}`}>
      {!reached && (
        <b key={now} className={`type-num flex-none motion-safe:animate-[count-roll_.2s_cubic-bezier(.16,1,.3,1)_both] ${num} ${done ? "text-muted-foreground" : ""}`}>
          {now}
        </b>
      )}
      <span aria-hidden className={bar}>
        <i className={`absolute inset-0 origin-left ${settle} ${reached ? "bg-good" : done ? "bg-muted-foreground" : "bg-foreground"}`} style={{ transform: `scaleX(${share})` }} />
        {!reached && then > 0 && <i className="absolute inset-y-0 left-0 border-r-2 border-plate bg-edge" style={{ width: `${then * 100}%` }} />}
      </span>
      <b className={`type-num flex-none ${num} ${reached ? "text-good" : "text-muted-foreground"}`}>{reached ? now : t.to}</b>
    </span>
  );
}

const SLANT = "polygon(0 0,100% 0,calc(100% - 12px) 100%,0 100%)";
/** One move, down and in; back the way it came. With less motion asked for, it fades. */
export function Plate({ up, label, wide, children }: { up: boolean; label: string; wide: number; children: ReactNode }) {
  return (
    <section aria-label={label} data-mid-plate className="contents">
      <div
        className={`relative ${up ? "pointer-events-auto motion-safe:animate-[mid-in_.42s_cubic-bezier(.16,1,.3,1)_both] motion-reduce:animate-[mid-fade_.12s_linear_both]" : "transition-[transform,opacity] duration-[420ms] motion-safe:-translate-y-[calc(100%+24px)] motion-reduce:opacity-0 motion-reduce:duration-[120ms]"}`}
        style={{ width: `min(${wide}px, calc(100% - 16px))`, transitionTimingFunction: "cubic-bezier(.4,0,1,1)", filter: "drop-shadow(0 10px 18px rgba(0,0,0,.5))" }}
      >
        {/* Its own ground, the phone's width: past its slant and at its two sides there's nothing of the line it's over to be seen. */}
        <i aria-hidden className="absolute -left-4 bottom-0 top-0 w-screen bg-background" />
        <div className="relative bg-plate text-plate-foreground" style={{ clipPath: SLANT }}>
          {children}
        </div>
        {/* The line it's over fades out from under it, never cut through. */}
        <i aria-hidden className="absolute -left-4 top-full h-6 w-screen bg-gradient-to-b from-background to-transparent" />
      </div>
    </section>
  );
}

/** The time left: a foot line shortening, felt and never counted (no digits, no colour change); held while a finger or focus is on it. */
export function TimeLeft({ ms, held }: { ms: number; held: boolean }) {
  return <i aria-hidden data-mid-left className="absolute inset-x-0 bottom-0 h-0.5 origin-left animate-[fold-drain_linear_forwards] bg-edge motion-reduce:hidden" style={{ animationDuration: `${ms}ms`, animationPlayState: held ? "paused" : "running" }} />;
}

/** Yours, for three seconds more. */
export const toChange = (answers: number) => (answers > 2 ? "Tap another to change it" : "Tap the other one to change it");

/** Put away: the 44 px corner. */
export function Away({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" data-mid-away aria-label="Put this away" onClick={onClick} className="nd-press -mr-1.5 -mt-1.5 grid size-11 flex-none place-items-center rounded-full text-muted-foreground focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-foreground">
      <X className="size-4" aria-hidden />
    </button>
  );
}
