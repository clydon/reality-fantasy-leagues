"use client";

// A game's settings at a glance, drawn: one block of parts, each the thing itself (docs/design-round/game-board-shape.md). Which parts, in what order and what each says is
// lib/game/game-board.ts's; here is only what each looks like. How many as that many of them, when as a place on the season's line, what it's worth as the number. A tap opens what
// changes it (sheets.tsx). One arrow means it can change; none, that it's set for good.
import { Fragment, type ReactNode } from "react";
import { ArrowRight, BookOpen, ChevronDown, ChevronRight, Dices, EyeOff, Lock, Shield, TrendingUp, Trophy, Tv } from "lucide-react";
import { fewOf, packed, type BoardAsk, type BoardFace, type BoardPerson, type BoardSeason, type BoardTeam, type Cell, type Draw } from "@/lib/game/game-board";
import { stepped, teamLook } from "@/lib/team-look/colours";
import { TeamMark } from "../../sports/parts";
import { teamField } from "../../sports/team-field";
import { CaptainTag } from "../../ui/captain";
import { FitLine, FitName } from "../../ui/fit-line";
import { Blank, Cast, Chips, firstOf, Heart, Icon, Num, Person, someOf, Tick, useBoard, useSome } from "./kit";
import { lineWords, NARROWEST, type LineTimes } from "./season-line";

type Of<A extends Draw["as"]> = Extract<Draw, { as: A }>;

/** It can change: an arrow. What's set for good has none. */
export const Mark = ({ fixed = false }: { fixed?: boolean }) => (fixed ? null : <ChevronDown data-mark className="ml-0.5 inline size-4 flex-none -translate-y-px self-center text-muted-foreground" strokeWidth={2.75} aria-hidden />);
/** The number a part leads with, and what it's a number of. */
const Lead = ({ n, children, fixed }: { n: ReactNode; children: ReactNode; fixed: boolean }) => (
  <span className="flex min-w-0 items-baseline gap-1.5 text-body font-bold">
    {n !== null && <Num size={34}>{n}</Num>}
    {children}
    <Mark fixed={fixed} />
  </span>
);
const Slant = () => <i aria-hidden className="mx-0.5 h-[70px] w-[2px] flex-none -skew-x-12 self-center bg-edge/60" />;

// ---------- what you hold ----------

/** Your team: whoever plays, large, and whoever sits, small. Three or fourteen: past eight it's two rows, and whoever sits has a row of their own once there's no room beside. */
function Team({ d, fixed }: { d: Of<"team">; fixed: boolean }) {
  const { team, captain } = useBoard().p;
  const shown = d.best ? d.each : d.play;
  // (Nobody's picked yet: it's the first of them, as it will be.)
  const cap = d.captain ? Math.max(0, team.slice(0, shown).findIndex((f) => !!f && f.id === captain?.id)) : -1;
  const sit = d.each - shown;
  const beside = sit > 0 && sit <= 3 && shown <= 5;
  const cols = shown > 8 ? Math.ceil(shown / 2) : shown;
  const h = cols <= 3 ? 88 : cols <= 5 ? 74 : cols === 6 ? 62 : 52;
  return (
    <div className="px-3.5 pb-3 pt-3.5">
      <div className="flex items-end gap-1.5">
        <span className="grid min-w-0 flex-1 gap-1.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, maxWidth: cols * 110 }}>
          {Array.from({ length: shown }, (_, i) => (
            <span key={i} data-plays className="board-in relative min-w-0">
              <Cast face={team[i]} h={h} w="100%">{i === cap && <CaptainTag times={d.captain!} />}</Cast>
              {d.best && (team[i] ? team[i]?.best : i < d.play) && <span className="absolute -right-1 -top-1"><Tick size={cols > 6 ? 16 : 20} /></span>}
              {d.priced && team[i]?.price != null && <b className="type-num absolute bottom-1 left-1 rounded-[2px] bg-background px-1 py-[2px]" style={{ fontSize: cols > 5 ? 12 : 15 }}>${team[i].price}</b>}
            </span>
          ))}
        </span>
        {beside && (
          <>
            <Slant />
            {Array.from({ length: sit }, (_, i) => (
              <span key={i} data-sits className="board-in flex-none"><Cast face={team[shown + i]} w={sit > 2 ? 34 : 42} h={50} className="opacity-80" /></span>
            ))}
          </>
        )}
      </div>
      {sit > 0 && !beside && (
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {Array.from({ length: sit }, (_, i) => <span key={i} data-sits className="board-in flex-none"><Cast face={team[shown + i]} w={30} h={36} className="opacity-80" /></span>)}
        </div>
      )}
      <div className="mt-2.5 flex items-baseline justify-between gap-3">
        <Lead n={d.play} fixed={fixed}>{d.lead}</Lead>
        {d.beside && (
          <span className="flex flex-none items-baseline gap-1.5 text-body-small font-semibold text-muted-foreground">
            <Num size={24}>{d.beside.n}</Num>
            {d.beside.says}
          </span>
        )}
      </div>
    </div>
  );
}
/** A sport's team: its places by name. */
const Places = ({ d, fixed }: { d: Of<"places">; fixed: boolean }) => (
  <div className="px-3.5 pb-3 pt-3.5">
    <div className="grid grid-cols-5 gap-1.5">
      {d.tiles.map((x, i) => (
        <span key={i} className="flex h-[42px] min-w-0 items-center justify-center gap-1 overflow-hidden rounded-[3px] bg-foreground/[.16] px-1">
          <b className="type-caption min-w-0"><FitLine sizes={[19, 17, 15]}>{x.label}</FitLine></b>
          {x.n > 1 && <Num size={17} className="text-muted-foreground">×{x.n}</Num>}
        </span>
      ))}
    </div>
    <div className="mt-2.5 flex items-baseline justify-between gap-3">
      <Lead n={d.start} fixed={fixed}>{d.lead}</Lead>
      <span className="flex flex-none items-baseline gap-3 text-body-small font-semibold text-muted-foreground">
        {d.beside.map((x) => <span key={x.says} className="flex items-baseline gap-1.5"><Num size={24}>{x.n}</Num>{x.says}</span>)}
      </span>
    </div>
  </div>
);
/** A pick each episode: the ones you've made behind you, tonight's still to make. */
function Picks({ d, fixed }: { d: Of<"picks">; fixed: boolean }) {
  const { picks } = useBoard().p;
  const made = d.ask ? (picks ?? []) : [];
  return (
    <div className="px-3.5 pb-3 pt-3.5">
      <div className="flex items-end gap-1.5">
        {made.map((f, i) => (
          <span key={`${f.id} ${i}`} className="relative">
            <Cast face={f} w={46} h={56} out={!f.right} />
            {f.right && <span className="absolute -right-1 -top-1"><Tick size={18} /></span>}
          </span>
        ))}
        {made.length > 0 && <Slant />}
        {Array.from({ length: d.n }, (_, i) => (
          <Blank key={i} h={d.n > 4 ? 62 : 88} className="board-in min-w-0 flex-1">{d.ask ? <Num size={24} className="px-1 text-center text-foreground">{d.ask}</Num> : <Num size={d.n > 4 ? 28 : 42} className="text-foreground/70">?</Num>}</Blank>
        ))}
      </div>
      <div className="mt-2.5"><Lead n={d.n} fixed={fixed}>{d.lead}</Lead></div>
    </div>
  );
}
/** What a question's answer is, drawn: two of them, yes or no, a number. */
export function AnswerArt({ q, i }: { q: Pick<BoardAsk, "answer" | "line">; i: number }) {
  const [a, b] = [useSome(i * 2 + 1), useSome(i * 2 + 2)];
  return (
    <span className="flex w-[52px] flex-none justify-center gap-[3px]">
      {q.answer === "yesNo" ? (
        ["Y", "N"].map((x) => <b key={x} className="type-caption grid size-[24px] place-items-center rounded-[2px] bg-foreground/[.16] text-row leading-none">{x}</b>)
      ) : ["number", "overUnder", "choice", "chips", "split"].includes(q.answer) ? (
        <Num size={24}>{q.line ?? "#"}</Num>
      ) : ["trivia", "calls"].includes(q.answer) ? (
        <Num size={26}>?</Num>
      ) : ["side", "bracket", "group"].includes(q.answer) ? (
        [0, 1].map((k) => <Blank key={k} w={24} h={28}><Shield className="size-4" strokeWidth={2.5} aria-hidden /></Blank>)
      ) : (
        [a, b].map((f, k) => <Cast key={k} face={f} w={24} h={28} />)
      )}
    </span>
  );
}
/** What you're asked, each with what it's worth. */
const Asks = ({ d, fixed }: { d: Of<"asks">; fixed: boolean }) => (
  <div className="px-3.5 pb-3 pt-3.5">
    {d.bank && (
      <div className="mb-3 flex items-center gap-3 max-[359px]:gap-2">
        <span className="flex-none max-[359px]:hidden"><Chips /></span>
        <span className="flex min-w-0 items-baseline gap-1.5 text-body font-bold">
          <Num size={d.bank.start > 9999 ? 36 : 44}>{d.bank.start.toLocaleString("en-US")}</Num> chips
          <Mark fixed={fixed} />
        </span>
        {d.bank.bonus > 0 && (
          <span className="ml-auto flex-none text-right leading-none">
            <Num size={26} className="text-good">+{d.bank.bonus.toLocaleString("en-US")}</Num>
            <span className="mt-1 block whitespace-nowrap text-detail font-semibold text-muted-foreground">each {d.bank.each}</span>
          </span>
        )}
      </div>
    )}
    <div className="flex flex-col gap-1">
      {d.asks.map((q, i) => (
        <span key={q.id} className="flex min-h-10 items-center gap-2.5 rounded-[3px] bg-foreground/[.07] py-1 pl-1.5 pr-3">
          <AnswerArt q={q} i={i} />
          <span className="min-w-0 flex-1 text-row font-semibold leading-tight">{q.says}</span>
          <Num size={22}>{q.worth}</Num>
          {q.each && <span className="-ml-1 text-detail font-semibold text-muted-foreground">{q.each}</span>}
        </span>
      ))}
    </div>
    {d.more > 0 && <div data-more={d.more} className="mt-1.5 text-detail font-semibold text-muted-foreground">and {d.more} more</div>}
    {!d.bank && <div className="mt-2"><Lead n={d.n} fixed={fixed}>{d.lead}</Lead></div>}
  </div>
);
const Side = ({ t, mine, n }: { t: BoardTeam | null; mine: boolean; n: number | null }) => (
  <span className={`relative grid h-[72px] flex-1 place-items-center overflow-hidden rounded-[3px] ${mine ? "shadow-[inset_0_3px_0_#fff]" : ""}`} style={{ background: teamField(t?.colour, mine ? "lit" : "rest") }}>
    {t ? <TeamMark abbr={t.short} color={t.colour} team={t.key} size="md" on={stepped(teamLook({ abbr: t.short, color: t.colour }).main, mine ? "lit" : "rest")} /> : <Shield className="size-9 text-foreground/40" strokeWidth={2} aria-hidden />}
    {n && <Num size={26} className="absolute left-2 top-1.5">{n}</Num>}
  </span>
);
/** Every game of a week, by one of them: which side is yours, lit, once it is. */
function Games({ d, fixed }: { d: Of<"games">; fixed: boolean }) {
  const m = useBoard().p.match;
  return (
    <div className="px-3.5 pb-3 pt-3.5">
      <div className="flex gap-1.5">
        <Side t={m?.away ?? null} mine={m?.mine === "away"} n={d.surest ? (d.games ?? null) : null} />
        <Side t={m?.home ?? null} mine={m?.mine === "home"} n={null} />
        {d.games != null && (
          <span className="grid h-[72px] w-[74px] place-items-center rounded-[3px] bg-foreground/[.08] text-center">
            <span className="leading-none">
              <Num size={28}>{d.games}</Num>
              <span className="mt-1 block text-badge font-bold text-muted-foreground">{d.games === 1 ? "game" : "games"}</span>
            </span>
          </span>
        )}
      </div>
      <div className="mt-2.5 flex items-baseline gap-1.5 text-body font-bold">
        {d.lead}
        <Mark fixed={fixed} />
      </div>
    </div>
  );
}
const Nine = ({ size = 28 }: { size?: number }) => (
  <span className="grid flex-none grid-cols-3" style={{ gap: size / 7 }}>
    {[1, 0, 0, 0, 1, 0, 0, 0, 1].map((x, i) => <i key={i} className={`rounded-[3px] ${x ? "bg-good" : "bg-foreground/[.12]"}`} style={{ width: size, height: size }} />)}
  </span>
);
const Beside = ({ art, n, children, fixed }: { art: ReactNode; n: number; children: ReactNode; fixed: boolean }) => (
  <div className="flex items-center gap-4 px-3.5 py-3.5">
    {art}
    <Lead n={n} fixed={fixed}>{children}</Lead>
  </div>
);
const Hundred = () => (
  <span aria-hidden className="grid flex-none grid-cols-10 gap-[2px]">
    {Array.from({ length: 100 }, (_, i) => <i key={i} className={`size-[7px] rounded-[1px] ${[23, 58, 71].includes(i) ? "bg-foreground" : "bg-foreground/[.16]"}`} />)}
  </span>
);
/** A game in stages: each by its name, with who's yours in it once it's drafted. */
function Stages({ d }: { d: Of<"stages"> }) {
  const { p } = useBoard();
  const many = d.stages.length > 3;
  return (
    <div className={`px-3.5 py-3.5 ${many ? "grid grid-cols-3 gap-1.5" : "flex items-stretch gap-1.5"}`}>
      {d.stages.map((x, i) => (
        <Fragment key={x.id}>
          {i > 0 && !many && <ArrowRight className="size-5 flex-none self-center text-muted-foreground" aria-hidden />}
          <span className="min-w-0 flex-1 rounded-[3px] bg-foreground/[.07] p-2">
            <span className="flex gap-1">
              {many && <Num size={26} className="mr-1 self-center text-muted-foreground">{i + 1}</Num>}
              {Array.from({ length: Math.min(many ? 2 : 3, x.each) }, (_, k) => <Cast key={k} face={p.stages?.[x.id]?.[k]} w="100%" h={many ? 34 : 44} className="flex-1" />)}
            </span>
            <b className="mt-2 block font-bold leading-tight"><FitName px={many ? 13 : 15}>{x.name}</FitName></b>
          </span>
        </Fragment>
      ))}
    </div>
  );
}

// ---------- how it's won ----------

/** Three of you, you in the middle: how it's won, never how it stands. */
const Podium = ({ who }: { who: (BoardPerson | null)[] }) => (
  <span className="flex items-end gap-1.5">
    {([[1, 26], [0, 44], [2, 14]] as const).map(([k, h]) =>
      k > 0 && k >= who.length ? null : (
        <span key={k} className="flex flex-col items-center gap-1">
          <Person who={who[k] ?? null} size={30} />
          <i className={`block w-[30px] rounded-t-[2px] ${k === 0 ? "bg-foreground/45" : "bg-foreground/20"}`} style={{ height: h * 0.62 }} />
        </span>
      )
    )}
  </span>
);
export const Versus = ({ a, b, size = 50 }: { a: ReactNode; b: ReactNode; size?: number }) => (
  <span className="flex items-center gap-2">
    {a}
    <Num size={size * 0.5} className="text-muted-foreground">VS</Num>
    {b}
  </span>
);
const Pile = ({ who, size = 32 }: { who: (BoardPerson | null)[]; size?: number }) => <span className="flex -space-x-1.5">{who.map((x, i) => <span key={x?.id ?? i} className="shadow-[0_0_0_2px_var(--card)]"><Person who={x} size={size} /></span>)}</span>;

export function WinArt({ d }: { d: Of<"win"> }) {
  const { p } = useBoard();
  const all: (BoardPerson | null)[] = p.people.length ? p.people : [null, null, null];
  const inn = all.filter((x) => !x?.out);
  const outs = all.filter((x) => x?.out);
  // Whoever could be out: everybody but one.
  const others = Math.min(3, Math.max(1, all.length - 1));
  const who = (i: number) => all[i] ?? null;
  const seat = (id: string) => p.people.find((x) => x.id === id) ?? null;
  const sides = () => {
    const made = p.sides?.slice(0, 2).map((s) => s.slice(0, 2).map(seat));
    return <Versus size={44} a={<Pile who={made?.[0] ?? [null, null]} />} b={<Pile who={made?.[1] ?? [null, null]} />} />;
  };
  switch (d.way) {
    case "race":
      return (
        <span className="flex w-full items-center gap-2">
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            {([78, 56, 34] as const).map((x, i) =>
              i > 0 && i >= all.length ? null : (
                <span key={x} className="relative flex h-[18px] items-center">
                  <i className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 rounded bg-foreground/15" />
                  <span className="absolute" style={{ left: `${x}%` }}><Person who={who(i)} size={18} /></span>
                </span>
              )
            )}
          </span>
          <Num size={34}>{d.to}</Num>
        </span>
      );
    case "cut":
      return (
        <span className="flex items-end gap-1.5">
          {(inn.length ? inn : [null]).slice(0, 3).map((x, i) => <Person key={x?.id ?? i} who={x} size={34} />)}
          <Person who={outs[0] ?? null} size={34} out />
        </span>
      );
    case "matchups":
      return d.sides ? sides() : <Versus a={<Person who={who(0)} size={50} />} b={<Person who={who(1)} size={50} />} />;
    case "weeks": {
      const weeks = p.weeks?.length ? p.weeks : [1, 2, 3, 4].map((at) => ({ at, who: null }));
      return <span className="flex gap-1">{weeks.map((w) => <span key={w.at} className="flex flex-col items-center gap-1"><Num size={15} className="text-muted-foreground">{w.at}</Num><Person who={w.who ? seat(w.who) : null} size={30} /></span>)}</span>;
    }
    case "streak":
      return <span className="flex items-center">{[0, 1, 2, 3, 4].map((i) => <Fragment key={i}>{i > 0 && <i className="h-[3px] w-2 bg-good" />}<Tick size={24} /></Fragment>)}</span>;
    case "standing":
      return <span className="flex items-end gap-1.5"><Person who={inn[0] ?? null} size={46} />{Array.from({ length: others }, (_, i) => <Person key={i} who={outs[i] ?? null} size={30} out />)}</span>;
    case "coop":
      return <Versus size={48} a={<span className="grid grid-cols-2 gap-1">{all.slice(0, 4).map((x, i) => <Person key={x?.id ?? i} who={x} size={all.length > 2 ? 24 : 32} />)}</span>} b={<Tv className="size-11" strokeWidth={1.75} aria-hidden />} />;
    case "worth":
      return <span className="flex items-end gap-1.5"><Person who={who(0)} size={40} /><Num size={34}>${p.worth ?? ""}</Num></span>;
    case "teams":
      return sides();
    case "lines":
      return <Nine size={16} />;
    case "categories":
      return <span className="grid grid-cols-5 gap-1">{[1, 1, 0, 1, 0, 1, 0, 1, 1, 0].map((x, i) => <i key={i} className={`size-[18px] rounded-[3px] ${x ? "bg-foreground/80" : "bg-foreground/[.16]"}`} />)}</span>;
    case "roto":
      return <span className="flex items-end gap-1">{[38, 30, 44, 34, 40].map((h, i) => <i key={i} className="w-3.5 rounded-t-[2px] bg-foreground/45" style={{ height: h }} />)}</span>;
    default:
      return <Podium who={all.slice(0, 3)} />;
  }
}

// ---------- when ----------

const DueArt = () => (
  <span className="relative flex w-full items-center">
    <i className="h-[3px] flex-1 rounded bg-good" />
    <span className="grid size-10 place-items-center rounded-full bg-foreground text-background"><Lock className="size-5" strokeWidth={2.75} aria-hidden /></span>
    <i className="h-[3px] w-3 bg-foreground/20" />
    <Tv className="size-10" strokeWidth={1.75} aria-hidden />
  </span>
);

/** The season's line: played, the next one marked, to come, and how it ends; what counts double, and where a stage turns. Where its words stand is season-line.ts's. */
export function Line({ se, from = 1, to = null, times = [], turns = null, finals = 0, meet = 0, open = false, won = [], h = 58 }: { se: Pick<BoardSeason, "total" | "next">; from?: number; to?: number | null; times?: LineTimes[]; turns?: number | null; finals?: number; /** How many of you play for it at the end. */ meet?: number; /** It ends when somebody gets there. */ open?: boolean; /** Who won, by their seats. */ won?: string[]; h?: number }) {
  const { p } = useBoard();
  const last = to ?? se.total;
  const end = <Trophy className="size-[19px] flex-none" strokeWidth={2.25} />;
  const winners = won.slice(0, 3).map((id) => <Person key={id} who={p.people.find((x) => x.id === id) ?? null} size={24} />);
  if (se.total > 34) {
    const at = (Math.min(se.total, Math.max(0, se.next - 1)) / se.total) * 100;
    const on = se.next <= se.total;
    // Near the end the number would run into the trophy: under the line.
    const low = on && (at / 100) * NARROWEST + 18 > NARROWEST - 22 - winners.length * 27;
    const slide = { left: `${at}%`, transform: `translateX(${at > 92 ? -90 : at < 6 ? 0 : -50}%)` };
    return (
      <span className="block w-full" aria-hidden>
        <span className="relative block w-full" style={{ height: h }}>
          <i className="absolute inset-x-0 bottom-0 h-[18px] rounded-[2px] bg-foreground/50" />
          <i className="absolute bottom-0 left-0 h-[18px] rounded-l-[2px] bg-[color-mix(in_oklab,var(--color-foreground)_20%,var(--color-card))]" style={{ width: `${at}%` }} />
          {on && <span className="absolute bottom-0 flex flex-col items-center" style={slide}>{!low && <Num size={19} className="mb-1">{se.next}</Num>}<i className="h-[18px] w-[6px] rounded-[2px] bg-foreground" /></span>}
          <span className="absolute right-0 top-0 flex items-center gap-[3px]">{winners}{end}</span>
        </span>
        {low && <span className="relative block" style={{ height: 24 }}><span className="absolute top-1.5 flex" style={slide}><Num size={19}>{se.next}</Num></span></span>}
      </span>
    );
  }
  // Whoever plays for it at the end, once that's known: till then, that many of you.
  const last2 = meet > 0 ? Array.from({ length: Math.min(4, p.finals?.length ?? meet) }, (_, i) => p.people.find((x) => x.id === p.finals?.[i]) ?? null) : [];
  const lastSays = open ? undefined : times.find((t) => last >= t.at && last <= (t.to ?? t.at))?.says;
  const words = lineWords({ total: se.total, next: se.next, last, end: open ? 0 : 19 + winners.length * 27 + last2.length * 22 + (lastSays ? 24 : 0), times });
  const low = words.filter((w) => w.under);
  const gap = se.total > 20 ? 2 : 3;
  return (
    <span className="block w-full" aria-hidden>
      <span className="flex w-full items-end" style={{ height: h, gap }}>
        {Array.from({ length: se.total }, (_, i) => i + 1).map((e) => {
          const on = e >= from && e <= last;
          const ends = e === last;
          const late = finals > 0 && e > last - finals && e <= last;
          // (Past its last there's nothing next in it.)
          const next = e === se.next && e <= last;
          const tall = ends || late ? 26 : 18;
          return (
            <span key={e} className={`relative flex min-w-0 flex-1 flex-col items-center justify-end ${turns === e ? "ml-[5px]" : ""}`} style={{ height: "100%" }}>
              {/* (Over a narrow bar the words run past it: to its left at the season's end, to its right near its start.) */}
              {ends && !open && (
                <span className={`mb-1.5 flex items-center gap-[3px] ${e > se.total / 2 ? "self-end" : e < 4 ? "self-start" : ""}`}>
                  {winners}
                  {last2.map((w, i) => <Person key={i} who={w} size={19} />)}
                  {lastSays && <Num size={18}>{lastSays}</Num>}
                  {end}
                </span>
              )}
              {words.filter((w) => e >= w.from && e <= w.to).map((w) => {
                const run = w.to > w.from;
                const up = w.to > last - Math.max(1, finals) ? 26 : 18;
                const far = (n: number) => (w.under ? { top: `calc(100% + ${n + 2}px)` } : { bottom: up + n });
                // (An even run's middle is between two of its bars.)
                const mid = (w.from + w.to) / 2;
                return (
                  <Fragment key={`${w.text}-${w.from}`}>
                    {run && <i className="absolute h-[2px] bg-foreground/60" style={{ left: e === w.from ? 0 : -gap / 2, right: e === w.to ? 0 : -gap / 2, ...far(4) }} />}
                    {e === Math.floor(mid) && <span className="absolute flex" style={{ left: mid > e ? `calc(100% + ${gap / 2}px)` : "50%", transform: `translateX(calc(-50% + ${w.off}px))`, ...far(run ? 9 : 4) }}><Num size={w.size}>{w.text}</Num></span>}
                  </Fragment>
                );
              })}
              <i className={`block w-full rounded-[2px] ${!on ? "bg-foreground/[.07]" : next ? "bg-foreground" : e < se.next ? "bg-foreground/20" : late || ends ? "bg-foreground/75" : turns && e >= turns ? "bg-[#7fb0e6]/70" : "bg-foreground/50"}`} style={{ height: tall }} />
            </span>
          );
        })}
      </span>
      {low.length > 0 && <span className="block" style={{ height: low.some((w) => w.to > w.from) ? 29 : 24 }} />}
    </span>
  );
}
function Season({ c, d, se, fixed }: { c: Cell; d: Of<"season">; se: BoardSeason; fixed: boolean }) {
  return (
    <div className="px-3.5 pb-3 pt-3">
      <Line se={se} from={d.from} to={d.to} times={d.times} turns={d.turns} finals={d.finals} meet={d.meet} open={d.open} won={d.won} />
      <div className="mt-2.5 flex items-baseline justify-between gap-3">
        <span className="flex min-w-0 items-center gap-0.5 text-row font-bold">{c.name}<Mark fixed={fixed} /></span>
        {!se.open && <span className="flex flex-none items-baseline gap-1 text-body-small font-semibold text-muted-foreground"><Num size={19}>{se.total}</Num>{se.total === 1 ? se.part : se.parts}</span>}
      </div>
    </div>
  );
}

// ---------- what's worth points ----------

/** Fantasy points, said so, by the name their scoring goes by ("Half PPR", "Default"): what's worth the most, as big as it is on the Scoring page, and what costs you. A game of one thing
 *  (touchdowns) is only that. */
function Points({ d, fixed }: { d: Of<"points">; fixed: boolean }) {
  const { all, name } = d.points;
  const rows = fewOf(d.points);
  const pays = rows.filter((r) => r.v > 0).length;
  if (all < 3 && rows.length)
    return (
      <div className="flex h-[84px] items-center gap-3 px-3.5">
        <Num size={34}>{rows[0].n}</Num>
        <b className="text-row font-bold">{rows[0].says}</b>
      </div>
    );
  return (
    <>
      <div className="flex items-baseline justify-between gap-3 px-3.5 pt-2.5">
        <b className="type-label flex-none text-muted-foreground">Fantasy points</b>
        {name && <b data-scoring={name} className="flex min-w-0 items-center text-row font-bold"><span className="truncate">{name}</span><Mark fixed={fixed} /></b>}
      </div>
      <div className="flex items-stretch">
        <div className={`grid flex-1 ${rows.length > 3 ? "grid-cols-4 max-[359px]:grid-cols-3" : rows.length === 3 ? "grid-cols-3" : rows.length === 2 ? "grid-cols-2" : ""}`}>
          {rows.map((r, i) => (
            <span key={r.id} className={`flex min-w-0 flex-col items-center px-1 pb-3 pt-2.5 text-center max-[359px]:px-0 ${rows.length > 3 && i === pays - 1 ? "max-[359px]:hidden" : ""}`}>
              <Num size={34} className={r.v < 0 ? "text-muted-foreground" : ""}>{r.n}</Num>
              <span className="mt-1.5 line-clamp-2 w-full text-balance text-detail font-semibold leading-tight text-muted-foreground [overflow-wrap:anywhere]">{r.says}</span>
            </span>
          ))}
        </div>
        <span className="flex w-[62px] flex-none flex-col items-center justify-center border-l border-border text-center">
          <span className="text-detail font-semibold text-muted-foreground">All</span>
          <span className="mt-1 flex items-center"><Num size={24}>{all}</Num><ChevronRight className="-mr-1 size-4 text-muted-foreground" aria-hidden /></span>
        </span>
      </div>
    </>
  );
}
/** A point for everybody who's gone before them: how far three have got. */
function PlacePoints({ c, fixed }: { c: Cell; fixed: boolean }) {
  const rows = useBoard().p.places ?? [];
  return (
    <div className="px-3.5 pb-3 pt-3.5">
      <div className="flex flex-col gap-1.5">
        {rows.map((r, i) => (
          <span key={r.face?.id ?? i} className="flex items-center gap-2">
            <span className="relative h-[24px] flex-1"><i className="absolute inset-y-[9px] left-0 rounded bg-foreground/30" style={{ width: `${r.far * 92}%` }} /><span className="absolute" style={{ left: `max(0px, calc(${r.far * 92}% - 12px))` }}><Cast face={r.face} w={24} h={24} /></span></span>
            <Num size={20} className="w-8 text-right">+{r.points}</Num>
          </span>
        ))}
      </div>
      <div className="mt-2.5 flex items-center gap-0.5 text-body font-bold">{c.name}<Mark fixed={fixed} /></div>
    </div>
  );
}

// ---------- the rest, small ----------

/** Yours, or anybody's: never whose, but your own. */
export const Owned = ({ shared, size = 44 }: { shared: boolean; size?: number }) => {
  const board = useBoard();
  const { p } = board;
  return (
    <span className="relative block" style={{ width: size * 0.84 + 14, height: size }}>
      <Cast face={firstOf(board)} w={size * 0.84} h={size} />
      <span className={`absolute -bottom-1 ${shared ? "right-0" : "right-1"} flex -space-x-1.5`}>
        <Person who={p.people[0] ?? null} size={20} />
        {/* Whoever: anybody else could have them too, and nobody here says who does. */}
        {shared && <span className="rounded-[3px] bg-card"><Person who={null} size={20} /></span>}
      </span>
    </span>
  );
};
const Arrow = ({ small = false }: { small?: boolean }) => <ArrowRight className={small ? "size-3.5" : "size-4"} aria-hidden />;

/** A captain: the ×2 on one face of your team, as it's worn everywhere else (BACKLOG 1186). */
export function CaptainArt({ times, small = false }: { times: number; /** In an Extras tile, whose + is over its corner: the others lower and smaller. */ small?: boolean }) {
  const board = useBoard();
  const { p } = board;
  const who = p.captain ?? firstOf(board) ?? someOf(board, 0);
  const rest = [...p.team.filter((f) => !!f && !f.out), ...p.others].filter((f) => f && f.id !== who?.id).slice(0, 2);
  return (
    <span className={`flex gap-1 ${small ? "items-end" : "items-center"}`}>
      <Cast face={who} w={40} h={46}><CaptainTag times={times} /></Cast>
      {[0, 1].map((i) => <Cast key={i} face={rest[i]} w={small ? 24 : 28} h={small ? 28 : 34} dim />)}
    </span>
  );
}

export function OutArt({ to, small = false }: { to: Of<"out">["to"]; small?: boolean }) {
  const { p, sport } = useBoard();
  // (Four things in a row have to fit a third of a small phone.)
  const [w, h] = to === "short" ? (small ? [22, 28] : [28, 34]) : small ? [24, 30] : [32, 38];
  const other = useSome(3);
  const came = p.came ?? other;
  const gone = <Cast face={p.gone} w={w} h={h} out />;
  if (to === "swap") return <span className="flex items-center gap-1"><Cast face={sport ? p.team.at(-1) : p.team.filter((f) => !f?.out).at(-1)} w={w} h={h} dim /><Arrow small={small} /><Cast face={other} w={w} h={h} /></span>;
  if (to === "none") return gone;
  if (to === "later") return <span className="flex items-center gap-1">{gone}<i className="h-8 w-[2px] bg-edge" /><Cast face={came} w={w} h={h} /></span>;
  return <span className="flex items-center gap-1">{gone}{to === "short" && <Cast face={null} w={w} h={h} out />}<Arrow small={small} /><Cast face={came} w={w} h={h} /></span>;
}
/** Somebody of somebody else's, gone, with whose they were: a blank of each where there's been nobody yet. */
export function Theirs({ w = 40, h = 46, who = 20 }: { w?: number; h?: number; who?: number }) {
  const { theirs, people } = useBoard().p;
  return (
    <span className="relative ml-1.5 block flex-none">
      <Cast face={theirs?.face} w={w} h={h} out />
      <span className="absolute -bottom-1 -left-1.5 rounded-[3px] bg-card"><Person who={people.find((x) => x.id === theirs?.who) ?? null} size={who} /></span>
    </span>
  );
}
function Turns() {
  const { p } = useBoard();
  return <span className="flex items-center gap-1">{[0, 1, 2].map((i) => <span key={i} className="flex flex-col items-center gap-0.5"><Num size={14}>{i + 1}</Num><Person who={p.people.find((x) => x.id === p.order?.[i]) ?? null} size={24} /></span>)}</span>;
}
export const WayArt = ({ way, size = 38 }: { way: Of<"way">["way"]; size?: number }) =>
  way === "blind" ? <EyeOff style={{ width: size, height: size }} strokeWidth={2} aria-hidden /> : way === "snake" ? <Turns /> : <Icon id={way === "draw" ? "hat" : "auction"} size={size} />;

/** What a small part is drawn as. */
export function Small({ d }: { d: Draw }) {
  const board = useBoard();
  const { p } = board;
  const [a, b, c] = [useSome(0), useSome(1), useSome(2)];
  const face = (f: BoardFace | null | undefined, w: number, h: number) => <Cast face={f} w={w} h={h} />;
  switch (d.as) {
    case "win":
      return <WinArt d={d} />;
    case "due":
      return <DueArt />;
    case "hearts":
      return <span className="flex gap-0.5">{Array.from({ length: d.n }, (_, i) => <Heart key={i} size={d.n > 3 ? 20 : 26} />)}</span>;
    case "back":
      return <span className="flex items-center gap-1"><Person who={p.people[0] ?? null} size={28} dim /><Arrow /><Person who={p.people[0] ?? null} size={28} /></span>;
    case "own":
      return <Owned shared={d.shared} />;
    case "out":
      return <OutArt to={d.to} />;
    case "way":
      return <WayArt way={d.way} />;
    case "money":
      return <Num size={36}>${d.n.toLocaleString("en-US")}</Num>;
    case "prices":
      return <span className="flex items-center gap-2"><Num size={36}>${p.team.find((f) => f?.price != null)?.price ?? ""}</Num><TrendingUp className="size-7" strokeWidth={2.5} aria-hidden /></span>;
    case "again":
      return <span className="flex items-center gap-1.5">{face(a, 34, 40)}<Arrow />{face(d.same ? a : b, 34, 40)}</span>;
    case "captain":
      return <CaptainArt times={d.times} />;
    case "masks":
      // Nobody's face: which of you it is, is the game.
      return <span className="flex gap-1">{Array.from({ length: d.n }, (_, i) => <Blank key={i} w={36} h={36}><Num size={22} className="text-foreground">?</Num></Blank>)}</span>;
    case "bounty":
      return <span className="flex items-center gap-3"><Theirs /><Num size={36}>+{d.points}</Num></span>;
    case "right":
      return <span className="flex items-center gap-2"><span className="flex gap-1">{Array.from({ length: d.n }, (_, i) => <Tick key={i} size={24} />)}</span>{d.times !== null && <Num size={38}>×{d.times}</Num>}</span>;
    case "book":
      return <span className="grid h-[42px] w-[34px] place-items-center rounded-[3px] bg-[#f4b860] text-[#201303]"><BookOpen className="size-5" strokeWidth={2.5} aria-hidden /></span>;
    case "start":
      return <Num size={36}>+{d.points}</Num>;
    case "twist":
      return <Dices className="size-9" strokeWidth={2} aria-hidden />;
    case "spread":
      return <span className="flex gap-1">{[a, b, c].map((f, i) => <Fragment key={i}>{face(f, 24, 32)}</Fragment>)}</span>;
    case "pair":
      // Who goes with whom is the show's to say, never a picture's.
      return <span className="flex gap-px">{Array.from({ length: d.of }, (_, i) => <Cast key={i} face={null} w={28} h={38} />)}</span>;
    case "keep":
      return <Num size={36}>{d.n}</Num>;
    default:
      return null;
  }
}

/** What a part is, whole: its picture with its words in it. Null for one that's a picture over its name. */
export function Whole({ c, se, fixed }: { c: Cell; se: BoardSeason; fixed: boolean }): ReactNode {
  const d = c.draw;
  switch (d.as) {
    case "team":
      return <Team d={d} fixed={fixed} />;
    case "places":
      return <Places d={d} fixed={fixed} />;
    case "picks":
      return <Picks d={d} fixed={fixed} />;
    case "asks":
      return <Asks d={d} fixed={fixed} />;
    case "games":
      return <Games d={d} fixed={fixed} />;
    case "lines":
      return <Beside art={<Nine />} n={3} fixed={fixed}>{d.lead}</Beside>;
    case "squares":
      return <Beside art={<Hundred />} n={d.n} fixed={fixed}>{d.lead}</Beside>;
    case "stages":
      return <Stages d={d} />;
    case "season":
      return <Season c={c} d={d} se={se} fixed={fixed} />;
    case "points":
      return <Points d={d} fixed={fixed} />;
    case "stats":
      return (
        <div className="flex items-center gap-2 px-3.5 py-3.5">
          <span className="flex min-w-0 flex-1 flex-wrap gap-1.5">{d.stats.map((x) => <b key={x} className="type-caption rounded-[3px] bg-foreground/[.16] px-2 py-1.5 text-body leading-none">{x}</b>)}</span>
          <ChevronRight className="-mr-1 size-4 flex-none text-muted-foreground" aria-hidden />
        </div>
      );
    case "place":
      return <PlacePoints c={c} fixed={fixed} />;
    default:
      return null;
  }
}

/** The block. `fixed`: nothing in this part can change. */
export function Block({ cells, se, fixed, open, onOpen }: { cells: Cell[]; se: BoardSeason; fixed: (id: Cell["id"]) => boolean; open?: string | null; onOpen?: (id: Cell["id"]) => void }) {
  return (
    <div data-board className="grid grid-cols-12 gap-px overflow-hidden rounded-[4px] bg-border">
      {packed(cells).map((c) => {
        const shut = fixed(c.id);
        return (
          <button
            key={c.id}
            type="button"
            data-cell={c.id}
            data-fixed={shut ? "" : undefined}
            aria-haspopup={c.id === "points" ? undefined : "dialog"}
            onClick={() => onOpen?.(c.id)}
            className={`nd-press relative min-w-0 text-left focus-visible:z-[1] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground ${open === c.id ? "bg-[color-mix(in_oklab,var(--color-foreground)_13%,var(--color-card))] shadow-[inset_0_2px_0_#fff]" : "bg-card"}`}
            style={{ gridColumn: `span ${c.w} / span ${c.w}` }}
          >
            {c.whole ? (
              <Whole c={c} se={se} fixed={shut} />
            ) : (
              <span className={`flex flex-col px-3 pb-3 ${c.over ? "pt-2.5" : "pt-3"} ${c.w === 4 ? "h-[104px] items-center text-center" : c.w === 12 ? "h-[84px] flex-row items-center gap-3" : "h-[136px]"}`}>
                {c.over && <b className="type-label mb-0.5 block text-muted-foreground">{c.over}</b>}
                <span className={`flex min-h-0 flex-1 items-center max-[359px]:[zoom:.8] ${c.w === 4 ? "justify-center" : c.w === 12 ? "flex-none" : "w-full"}`}><Small d={c.draw} /></span>
                <b className={`${c.w === 4 ? "text-detail" : "text-row"} ${c.w === 12 ? "" : "mt-2"} block text-balance font-bold leading-tight`}>
                  {c.name.replace(/ (\S+)$/, " $1")}
                  {!shut && <span className="whitespace-nowrap">{"⁠"}<Mark /></span>}
                </b>
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
