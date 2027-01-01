"use client";

// A basketball, hockey or baseball watch along with questions in it: football's own screen (questions-lab/screen.tsx), part for part, with the sport passed in. What's each sport's own is the time over the
// score, the picture of the play (today's: the court, the rink, the diamond) and what's asked. In a public room nobody's named, only how many; among people you know, faces and names.
import { useState, type ReactNode } from "react";
import { Clock3, Gamepad2, Smile, X } from "lucide-react";
import { Sheet } from "../../../play/parts";
import { Pet } from "../../../play/pet";
import { RedditMark } from "../../../play/room/foot";
import { Say } from "../../../play/room/kit";
import { YouRow, type Clock } from "../../../play/you-row";
import { teamKeyOf } from "@/lib/sports/team-badge";
import { GameChips, YoursPanel } from "../../show/watch-overview";
import { SpotStrip, type Side } from "../../sports/live-strip";
import { MidChip } from "../../sports/midgame/midgame";
import { Climb, headshotOf, Mark } from "../../sports/midgame/parts";
import { SizesContext, Table, type OnTable } from "../../sports/midgame/table";
import { TeamMark } from "../../sports/parts";
import { whenOf } from "../../sports/play-words";
import { useTeamPicture } from "../../ui/team-pictures";
import { CAST, nameOf, rowsOf, YOU } from "../questions-lab/night";
import { cameAt, factOf, labelOf, lineOf, linesAt, standingAt, viewFor, winFor, type Night } from "./games";
import type { Question } from "./kit";
import { MENU } from "./menu";

const NO_CHANGES = {};
export const CHIPS = [5, 10, 20];
export const LATE_CHIPS = [10, 20, 40];
/** Public: how many, never who. The others know each other. */
export type Place = "public" | "party" | "couch";

export interface Asked {
  q: Question;
  by?: string[];
}
export interface Up extends Asked {
  phase: "ask" | "mine" | "told";
  on: OnTable[];
  bet: number;
  left: number;
  waiting?: string[];
}
export interface Riding extends Asked {
  mine: string;
  bet: number;
}
export interface Scene {
  /** The last play there's been. */
  upto: number;
  banks: Record<string, number>;
  clock: Clock;
  up?: Up | null;
  riding?: Riding[];
  /** What's been said, by the play it came after. */
  talk?: Record<number, { who: string; text: string }[]>;
  sheet?: boolean;
  asks?: Asked[];
  late?: boolean;
  /** As it is today: nothing's asked, and there's no Ask. */
  today?: boolean;
}

/** Whoever asks, as it's said: "Rose asks", "Rose and 3 others ask"; in a public room "7 of you asked". */
export const whoAsks = (by: string[], place: Place) => {
  const rest = by.length - 1;
  const yours = by.includes(YOU);
  if (place === "public") return yours ? (rest ? `You and ${rest} ${rest > 1 ? "others" : "other"}` : "You asked") : by.length > 1 ? `${by.length} of you asked` : "One of you asked";
  const first = by[0] === YOU ? "You" : nameOf(by[0]);
  return !rest ? (by[0] === YOU ? "You ask" : `${first} asks`) : rest === 1 ? `${first} and ${by[1] === YOU ? "you" : nameOf(by[1])} ask` : `${first} and ${rest} others ask`;
};
const wanted = (by: string[], place: Place) => (place === "public" ? (by.length > 1 ? `${by.length} want this one` : "1 wants this one") : `Ask it with ${nameOf(by[0])}${by.length > 1 ? ` and ${by.length - 1} ${by.length > 2 ? "others" : "other"}` : ""}`);

// ---- the game ----

/** play/team.tsx's two, for whichever league's on (theirs know football's alone): a team's letters, or for a couch its picture. */
const Team = ({ g, side }: { g: Night; side: Side }) => <TeamMark abbr={side.abbr} color={side.color} alt={side.alt} size="sm" team={teamKeyOf(g.league, side.id)} />;
function TeamCode({ g, side }: { g: Night; side: Side }) {
  const picture = useTeamPicture(teamKeyOf(g.league, side.id));
  return (
    <span className="relative inline-block">
      <span className={picture ? "opacity-0" : ""}>{side.abbr}</span>
      {/* eslint-disable-next-line @next/next/no-img-element -- a couch's own picture, whole in its address */}
      {picture && <img src={picture} alt="" className="absolute left-0 top-1/2 size-5 max-w-none -translate-y-1/2" />}
    </span>
  );
}

function Top({ g, upto, couch }: { g: Night; upto: number; couch: boolean }) {
  const [away, home] = g.sides;
  const last = g.plays[upto];
  const [a, h] = [last.score?.[away.id] ?? 0, last.score?.[home.id] ?? 0];
  const num = (n: number, ahead: boolean) => <b className={`type-num min-w-7 text-center leading-none ${n > 99 ? "gl-26" : "gl-30"} ${ahead ? "" : "text-muted-foreground"}`}>{n}</b>;
  return (
    <header className={`grid items-center gap-2 px-4 pt-2.5 ${couch ? "grid-cols-[44px_1fr_auto_44px] max-[379px]:gap-1 max-[379px]:px-3" : "grid-cols-[44px_1fr_auto]"}`}>
      <span className="grid size-11 place-items-center rounded-full bg-card">
        <X className="size-5" aria-hidden />
      </span>
      <span className="flex items-center gap-1.5">
        <Team g={g} side={away} />
        {num(a, a >= h)}
        {num(h, h >= a)}
        <Team g={g} side={home} />
      </span>
      <span className="flex flex-col items-end gap-[3px] text-right">
        <b className="type-caption gl-22 h-[25px] whitespace-nowrap leading-[25px] tabular-nums">{whenOf(g.league, last)}</b>
        <small className="flex h-4 items-center gap-1.5 whitespace-nowrap text-detail leading-none text-muted-foreground">
          <i aria-hidden className="size-2 flex-none rounded-full bg-live" />
          Live
        </small>
      </span>
      {couch && (
        <span className="grid size-11 place-items-center rounded-full outline-1 -outline-offset-1 outline-border">
          <Clock3 className="size-5" aria-hidden />
        </span>
      )}
    </header>
  );
}

/** Whose question it is: the app's own mark, or two players' faces where it's about the pair of them. */
function Whose({ g, q, size = 40 }: { g: Night; q: Question; size?: number }) {
  const v = viewFor(g, q);
  if (q.people.length < 2 || !v.person) return <Mark v={v} sides={g.sides} league={g.league} size={size} />;
  return (
    <span className="relative block flex-none" style={{ width: size, height: size }} aria-hidden>
      {q.people.slice(0, 2).map((id, i) => (
        // eslint-disable-next-line @next/next/no-img-element -- ESPN's own picture of a player, as every question about one has it
        <img key={id} src={headshotOf(g.league, id)} alt="" className={`absolute rounded-full bg-secondary object-cover ${i ? "bottom-0 right-0 shadow-[0_0_0_2px_var(--plate)]" : "left-0 top-0"}`} style={{ width: size * 0.66, height: size * 0.66 }} />
      ))}
    </span>
  );
}

// ---- what you're watching for ----

/** One you've something on, in a line: the question, how near it is, and what you said. */
function Ride({ g, a, upto, more, flat, place }: { g: Night; a: Riding; upto: number; more: number; flat: boolean; place: Place }) {
  const v = viewFor(g, a.q);
  const st = standingAt(g, a.q, upto);
  return (
    <button type="button" data-ride={a.q.id} className={`nd-press flex h-[54px] w-full flex-none items-center gap-3 border-border text-left focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-foreground ${flat ? "border-t px-3" : "border-b px-4"}`}>
      {a.by && place !== "public" ? <Pet id={a.by[0]} size={32} /> : <Whose g={g} q={a.q} size={32} />}
      <span className="min-w-0 flex-1">
        <b className="type-small block font-semibold leading-tight text-foreground">{a.q.short}</b>
        {st && v.track ? (
          <span className="mt-1 block">
            <Climb v={v} s={st} league={g.league} mine={a.mine} />
          </span>
        ) : (
          <span className="type-small mt-0.5 block leading-tight text-muted-foreground">{a.q.when}</span>
        )}
      </span>
      <span className="flex-none text-right">
        <b className="type-small block font-bold leading-tight">{labelOf(a.q, a.mine)}</b>
        <small className="type-small mt-0.5 block leading-tight tabular-nums text-muted-foreground">
          {a.bet} wins {winFor(a.q, a.mine, a.bet)}
        </small>
      </span>
      {more > 0 && <span className="type-small flex-none text-muted-foreground">{more} more</span>}
    </button>
  );
}

// ---- a question ----

function Ask({ g, up, upto, place, onAnswer, onSkip }: { g: Night; up: Up; upto: number; place: Place; onAnswer?: (v: string, bet?: number) => void; onSkip?: () => void }) {
  const v = viewFor(g, up.q);
  const you = up.on.find((x) => x.you);
  const right = up.phase === "told" ? cameAt(g, up.q, upto).answer : null;
  const sideOf = (id: string | null | undefined) => g.sides.find((s) => s.id === id) ?? null;
  const points = you && right ? (you.answer === right ? winFor(up.q, you.answer, up.bet) : -up.bet) : 0;
  return (
    <div className="pointer-events-auto relative motion-safe:animate-[mid-in_.42s_cubic-bezier(.16,1,.3,1)_both]">
      <Table
        id={up.q.id}
        lead={
          up.by ? (
            <b className="font-bold" style={{ color: place === "public" ? "var(--foreground)" : `color-mix(in oklab, ${CAST[up.by[0]]?.colour ?? "#fff"} 78%, var(--foreground))` }}>
              {whoAsks(up.by, place)}
            </b>
          ) : (
            v.lead
          )
        }
        ask={up.by && up.q.people.length === 1 ? MENU[g.id].words(g, up.q) : v.ask}
        mark={up.by && place !== "public" ? <Pet id={up.by[0]} size={40} /> : <Whose g={g} q={up.q} />}
        league={g.league}
        answers={v.answers.map((x) => ({ value: x.value, label: x.label, pc: up.q.odds[x.value] ?? null, team: x.person ? null : sideOf(x.team), tint: x.person ? sideOf(g.people[x.person]?.team)?.color : null, photo: x.person ? headshotOf(g.league, x.person) : null }))}
        phase={up.phase}
        bet={up.bet}
        left={up.left}
        on={up.on}
        waiting={(up.waiting ?? []).map((who) => ({ who, name: nameOf(who) }))}
        told={right ? { right: right === "off" ? null : right, fact: factOf(g, up.q, upto), points } : null}
        onAnswer={onAnswer ?? (() => {})}
        onSize={() => {}}
        onSkip={onSkip ?? (() => {})}
      />
    </div>
  );
}

// ---- asking one ----

const OFTEN = (n: number, big: number): ["all" | "big" | "none", string, string][] => [
  ["all", "Every break", `About ${n}`],
  ["big", "The big ones", `About ${big}`],
  ["none", "None", "Only yours"],
];
function Often({ g }: { g: Night }) {
  const [on, set] = useState("all");
  return (
    <section className="mt-5">
      <h3 className="type-head">Questions for you</h3>
      <div role="radiogroup" aria-label="Questions for you" className="mt-2 grid grid-cols-3 gap-1.5">
        {OFTEN(g.about, 4).map(([id, name, n]) => (
          <button key={id} type="button" role="radio" aria-checked={on === id} onClick={() => set(id)} className={`nd-press min-h-[58px] rounded-[3px] px-1.5 text-center leading-tight focus-visible:outline-2 focus-visible:outline-foreground ${on === id ? "chosen" : "bg-foreground/[.06] text-muted-foreground"}`}>
            <b className="block whitespace-nowrap text-body-small font-bold">{name}</b>
            <span className="mt-0.5 block text-detail">{n}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
function AskList({ g, asks, place, onAsk }: { g: Night; asks: Asked[]; place: Place; onAsk?: (q: Question) => void }) {
  return (
    <ul className="grid gap-1.5">
      {asks.map(({ q, by = [] }) => {
        const with_ = by.filter((x) => x !== YOU);
        return (
          <li key={q.id}>
            <button type="button" data-ask-one={q.kind} onClick={() => onAsk?.(q)} className="nd-press flex min-h-[62px] w-full items-center gap-3 rounded-[3px] bg-foreground/[.06] px-3.5 py-2 text-left focus-visible:outline-2 focus-visible:outline-foreground">
              <span className="min-w-0 flex-1">
                <b className="block text-balance text-body font-bold leading-tight">{MENU[g.id].words(g, q)}</b>
                <span className="mt-1 block text-body-small leading-tight text-muted-foreground">{with_.length ? wanted(with_, place) : MENU[g.id].says(g, q)}</span>
              </span>
              {with_.length > 0 ? (
                <span className="flex flex-none items-center gap-1" aria-hidden>
                  {with_.slice(0, 3).map((x) => (
                    <Pet key={x} id={x} size={26} />
                  ))}
                </span>
              ) : (
                q.people.length > 0 && (
                  <span className="flex flex-none -space-x-3" aria-hidden>
                    {q.people.map((id) => (
                      // eslint-disable-next-line @next/next/no-img-element -- ESPN's own picture of a player, as every question about one has it
                      <img key={id} src={headshotOf(g.league, id)} alt="" className="size-11 rounded-full bg-secondary object-cover" />
                    ))}
                  </span>
                )
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

// ---- the talk ----

function Talk({ g, s, couch }: { g: Night; s: Scene; couch: boolean }) {
  const from = Math.max(0, s.upto - 90);
  return (
    <ol className="flex min-h-0 flex-1 flex-col justify-end gap-2 overflow-hidden px-4 pb-3 pt-2 [mask-image:linear-gradient(transparent,#000_14px)]">
      {g.plays.slice(from, s.upto + 1).map((p, k) => {
        const l = lineOf(g, from + k);
        const side = l && g.sides.find((x) => x.id === l.team);
        return [
          l && (
            <li key={p.id} className="flex flex-none items-baseline gap-2 text-body-small text-muted-foreground">
              <span className={`type-num min-w-[34px] flex-none text-right text-num-row ${l.n ? "text-good" : ""}`}>{l.n ? `+${l.n}` : ""}</span>
              {side && (
                <span className="min-w-8 flex-none font-bold">
                  <TeamCode g={g} side={side} />
                </span>
              )}
              <span className="line-clamp-2 min-w-0 leading-snug">{l.words}</span>
            </li>
          ),
          ...(s.talk?.[from + k] ?? []).map((x) => (
            <li key={`${p.id}${x.text}`} className={`ql-in flex flex-none items-start gap-2.5 ${couch ? "rounded-[4px] bg-card px-2.5 py-2" : "py-0.5"}`}>
              <Pet id={x.who} size={couch ? 32 : 34} />
              <span className="min-w-0">
                <b className="block text-body-small font-bold leading-none" style={{ color: `color-mix(in oklab, ${CAST[x.who]?.colour ?? "#cfd6e4"} 78%, var(--foreground))` }}>
                  {nameOf(x.who)}
                </b>
                <span className={`mt-1 block leading-[1.3] ${couch ? "text-row" : "text-body"}`}>{x.text}</span>
              </span>
            </li>
          )),
        ];
      })}
    </ol>
  );
}

// ---- the whole screen ----

const AskBtn = ({ onClick }: { onClick?: () => void }) => (
  <button type="button" data-ask-open onClick={onClick} className="nd-press h-12 min-w-[76px] flex-none rounded-full bg-card px-3 text-body font-bold focus-visible:outline-2 focus-visible:outline-foreground">
    Ask
  </button>
);

export function Screen({ g, s, place, onAnswer, onSkip, onOpenAsk, onAsk, onClose }: { g: Night; s: Scene; place: Place; onAnswer?: (v: string, bet?: number) => void; onSkip?: () => void; onOpenAsk?: () => void; onAsk?: (q: Question) => void; onClose?: () => void }) {
  const couch = place === "couch";
  const plays = g.plays.slice(0, s.upto + 1);
  const rows = rowsOf(s.banks);
  const you = rows.find((r) => r.you)!;
  const riding = s.riding ?? [];
  const shown = s.up || s.today ? [] : riding.slice(0, 2);
  const more = riding.length - shown.length;
  const rides = shown.length > 0 && shown.map((a, i) => <Ride key={a.q.id} g={g} a={a} upto={s.upto} more={i === shown.length - 1 ? more : 0} flat={couch} place={place} />);
  const card: ReactNode = s.up ? <Ask key={s.up.q.id} g={g} up={s.up} upto={s.upto} place={place} onAnswer={onAnswer} onSkip={onSkip} /> : null;
  return (
    <SizesContext.Provider value={s.late ? LATE_CHIPS : CHIPS}>
      <div data-screen data-watch-along className="dark absolute inset-0 flex flex-col overflow-hidden bg-[#0b0a10] text-foreground">
        <Top g={g} upto={s.upto} couch={couch} />
        {couch ? (
          <span aria-hidden className="relative mx-4 mt-3 block h-[3px] flex-none rounded-sm bg-card">
            <i className="absolute inset-y-0 left-0 rounded-sm bg-edge" style={{ width: `${Math.round((100 * s.upto) / g.plays.length)}%` }} />
          </span>
        ) : (
          <div className="mx-4 mt-2 flex-none">
            <YouRow rows={rows} words={`points, ${rows.length} playing`} clock={s.clock} onOpen={() => {}} />
          </div>
        )}
        <div className="relative mt-1.5 flex-none [&>section]:mt-0">
          <SpotStrip league={g.league} sides={g.sides} plays={plays} lines={linesAt(g, s.upto)} people={g.people as never} />
        </div>
        {couch && (
          <div className="mt-2 flex-none">
            <YoursPanel
              said={null}
              chips={
                <GameChips
                  games={[{ leagueId: "zt-pickem", name: "Tonight’s Pick’em", rows: rows.map((r) => ({ you: r.you, name: r.name, userId: r.who })), lead: { chip: "2nd", line: "2nd of 5", fact: "" }, life: null } as never]}
                  calls={s.today ? null : { right: 4, decided: 7 }}
                  chosen={shown.length ? "calls" : null}
                  onChoose={() => {}}
                  fresh={NO_CHANGES}
                  callsWide={!s.today}
                  callsNext={s.today ? null : s.clock.big}
                  callsLabel="Tonight’s calls"
                  callsMark={s.today ? null : <MidChip w={null} sides={g.sides} league={g.league} bank={you.bank} place={null} />}
                />
              }
              row={rides || null}
            />
          </div>
        )}
        <div className={`relative flex min-h-0 flex-1 flex-col border-t border-border ${couch ? "mt-2" : "mt-1"}`}>
          {card && <div className="relative z-10 flex-none">{card}</div>}
          {!couch && rides}
          <Talk g={g} s={s} couch={couch} />
        </div>
        <div className={`flex-none border-t border-border bg-background px-4 ${couch ? "pb-3 pt-2" : "py-2.5"} ${s.up ? "relative z-20" : ""}`}>
          {couch ? (
            <div className="flex items-center gap-1.5">
              <span className="flex h-12 min-w-0 flex-1 items-center justify-between rounded-full bg-card pl-4 pr-3 text-body text-muted-foreground">
                <span className="whitespace-nowrap">Tell your friends…</span>
                <Smile className="size-5" aria-hidden />
              </span>
              {!s.today && <AskBtn onClick={onOpenAsk} />}
              <span className="grid size-12 flex-none place-items-center rounded-full bg-card">
                <Gamepad2 className="size-5" aria-label="Make a game on this" />
              </span>
            </div>
          ) : (
            <Say onSay={() => true} onTap={() => {}} why={null}>
              <AskBtn onClick={onOpenAsk} />
              <span className="grid size-12 flex-none place-items-center">
                <RedditMark size={34} on="#ff4500" />
              </span>
            </Say>
          )}
        </div>
        <Sheet open={!!s.sheet} onClose={onClose ?? (() => {})} title="Ask everyone" line="Whoever’s gone longest without one goes next">
          <AskList g={g} asks={s.asks ?? []} place={place} onAsk={onAsk} />
          <Often g={g} />
        </Sheet>
      </div>
    </SizesContext.Provider>
  );
}
