"use client";

// A game's settings at a glance: one block of cells, read off the game's own spec, so any kind of game has one (docs/design-round/game-board-shape.md). A cell is a part of
// the game drawn as the thing itself: how many as that many of them, when as a place on the season's line, what it's worth as the number. A tap opens what changes it
// (levers.tsx), the same six controls for every game.
import { Fragment, type ReactNode } from "react";
import { ArrowRight, ChevronDown, ChevronRight, EyeOff, Lock, Trophy, Tv } from "lucide-react";
import { FitName } from "../../ui/fit-line";
import { Blank, COUCH, Heart, Icon, Logo, Num, PEOPLE, Pick, STARS, TEAMS, Tick, useWorld, You, type Who } from "./kit";

/* eslint-disable @typescript-eslint/no-explicit-any -- a spec is read loosely here, as the catalogue does */
export type Spec = any;
export interface Cell {
  id: string;
  /** Of twelve. */
  w: 12 | 6 | 4 | 3;
  name: string;
  art: ReactNode;
  /** Drawn over the whole cell, its words among them. */
  whole?: boolean;
  /** A word over it, where the drawing can't say which question it answers. */
  over?: string;
  /** Set for good: it opens to say so, and has no mark. */
  fixed?: boolean;
}
export interface Season {
  /** An episode, a week. */
  part: string;
  total: number;
  /** The next to play. */
  next: number;
  end: string;
}

const has = (v: unknown): v is Record<string, any> => !!v && typeof v === "object" && !Array.isArray(v);
export const kindOf = (s: Spec): "draft" | "pick" | "asks" | "card" | "squares" | "stages" => (s.stages ? "stages" : s.get?.by === "draft" ? "draft" : s.get?.by === "pick" ? "pick" : s.get?.by === "card" ? "card" : s.get?.by === "squares" ? "squares" : "asks");

// ---------- what you hold ----------

/** Your team: the ones who play, large, and the ones who sit, small. Three or fourteen: past eight it's two rows, and whoever sits has a row of their own once there's no room beside. */
function Team({ s, part }: { s: Spec; part: string }) {
  const each: number = s.get.each;
  const n: number = Math.min(each, s.count?.start ?? s.count?.best ?? each);
  const best = s.count?.best != null && s.count.best < each;
  const sit = best ? 0 : Math.max(0, each - n);
  const price = has(s.get.budget);
  const shown = best ? each : n;
  const beside = sit > 0 && sit <= 3 && shown <= 5;
  const cols = shown > 8 ? Math.ceil(shown / 2) : shown;
  const h = cols <= 3 ? 88 : cols <= 5 ? 74 : cols === 6 ? 62 : 52;
  return (
    <div className="px-3.5 pb-3 pt-3.5">
      <div className="flex items-end gap-1.5">
        <span className="grid min-w-0 flex-1 gap-1.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, maxWidth: cols * 110 }}>
          {Array.from({ length: shown }, (_, i) => (
            <span key={i} data-plays className="board-in relative min-w-0">
              <Pick i={i} h={h} w="100%" />
              {best && i < n && <span className="absolute -right-1 -top-1"><Tick size={cols > 6 ? 16 : 20} /></span>}
              {price && <Tag small={cols > 5}>${[34, 28, 22, 16, 12, 9, 7, 5][i % 8]}</Tag>}
            </span>
          ))}
        </span>
        {beside && (
          <>
            <i aria-hidden className="mx-0.5 h-[70px] w-[2px] flex-none -skew-x-12 self-center bg-edge/60" />
            {Array.from({ length: sit }, (_, i) => (
              <span key={i} className="board-in flex-none"><Pick i={n + i} w={sit > 2 ? 34 : 42} h={50} className="opacity-80" /></span>
            ))}
          </>
        )}
      </div>
      {sit > 0 && !beside && (
        <div className="mt-1.5 flex gap-1.5">
          {Array.from({ length: sit }, (_, i) => <span key={i} className="board-in flex-none"><Pick i={n + i} w={30} h={36} className="opacity-80" /></span>)}
        </div>
      )}
      <div className="mt-2.5 flex items-baseline justify-between gap-3">
        <span className="flex min-w-0 items-baseline gap-1.5 text-body font-bold">
          <Num size={34}>{n}</Num>
          {best ? "best count" : sit ? `play each ${part}` : `on your team`}
          <Mark />
        </span>
        {(sit > 0 || best) && (
          <span className="flex flex-none items-baseline gap-1.5 text-body-small font-semibold text-muted-foreground">
            <Num size={24}>{best ? each : sit}</Num>
            {best ? "on your team" : sit === 1 ? "sits" : "sit"}
          </span>
        )}
      </div>
    </div>
  );
}
const Tag = ({ children, small = false }: { children: ReactNode; small?: boolean }) => <b className={`type-num absolute bottom-1 left-1 rounded-[2px] bg-background px-1 py-[2px] leading-none ${small ? "text-[12px]" : "text-[15px]"}`}>{children}</b>;

/** A sport's team: its places by name. A long one (a baseball team's twenty-three) says each place once, with how many. */
function Places({ s }: { s: Spec }) {
  const places = (s.count.slots as { label: string; n: number }[]).map((x) => ({ ...x, label: x.label === "W/R/T" ? "FLEX" : x.label }));
  const total = places.reduce((t, x) => t + x.n, 0);
  const grouped = total > 10;
  const tiles = grouped ? places : places.flatMap((x) => Array.from({ length: x.n }, () => ({ label: x.label, n: 1 })));
  const bench = s.get.each - s.count.start;
  const ir = s.get.ir?.n ?? 0;
  return (
    <div className="px-3.5 pb-3 pt-3.5">
      <div className="grid grid-cols-5 gap-1.5">
        {tiles.map((x, i) => (
          <b key={i} className="type-caption flex h-[42px] min-w-0 items-center justify-center gap-1 rounded-[3px] bg-foreground/[.16] text-[19px] leading-none max-[359px]:text-[16px]">
            <span>{x.label}</span>
            {x.n > 1 && <Num size={17} className="text-muted-foreground">×{x.n}</Num>}
          </b>
        ))}
      </div>
      <div className="mt-2.5 flex items-baseline justify-between gap-3">
        <span className="flex items-baseline gap-1.5 text-body font-bold">
          <Num size={34}>{total}</Num>
          start
          <Mark />
        </span>
        <span className="flex flex-none items-baseline gap-1.5 text-body-small font-semibold text-muted-foreground">
          {bench > 0 && (<><Num size={24}>{bench}</Num> bench</>)}
          {ir > 0 && (<><Num size={24} className="ml-2">{ir}</Num> injured</>)}
        </span>
      </div>
    </div>
  );
}

/** A pick each episode: the ones you've made behind you, tonight's still to make. */
function Picks({ s, part }: { s: Spec; part: string }) {
  const n: number = s.get.each ?? 1;
  const survive = s.score?.by === "survive";
  return (
    <div className="px-3.5 pb-3 pt-3.5">
      <div className="flex items-end gap-1.5">
        {survive && [2, 5, 7].map((i, k) => (
          <span key={i} className="relative">
            <Pick i={i} w={46} h={56} out={k === 1} />
            <span className="absolute -right-1 -top-1">{k !== 1 && <Tick size={18} />}</span>
          </span>
        ))}
        {survive && <i aria-hidden className="mx-0.5 h-[70px] w-[2px] flex-none -skew-x-12 self-center bg-edge/60" />}
        {Array.from({ length: n }, (_, i) => (
          <Blank key={i} h={n > 4 ? 62 : 88} className="board-in min-w-0 flex-1">{survive ? <Num size={24} className="px-1 text-center text-foreground">Who’s safe?</Num> : <Num size={n > 4 ? 28 : 42} className="text-foreground/70">?</Num>}</Blank>
        ))}
      </div>
      <div className="mt-2.5 flex items-baseline gap-1.5 text-body font-bold">
        <Num size={34}>{n}</Num>
        {`${n === 1 ? "pick" : "picks"} each ${part}`}
        <Mark />
      </div>
    </div>
  );
}

const shortAsk = (q: any): string => String(q.ask ?? "").replace(/^Rank everyone.*$/i, "Rank who’s going").replace(/^The host's questions$/, "The host asks").replace(/^Who goes home\? Pick who most of us will$/, "Who will most of you say?").replace(/^Who wins\? Rank your picks.*$/, "Who wins? Surest first").replace(/^The boot order$/, "Who goes, in order").replace(/^Build a ticket.*$/i, "All of them right");
/** What you're asked, each with what it's worth. */
function Asks({ s, part, bank }: { s: Spec; part: string; bank?: any }) {
  const asks: any[] = (s.ask ?? []).filter((q: any) => q.answer !== "ticket");
  const once = asks[0]?.asked === "once" || !asks[0]?.asked;
  const each = asks[0]?.each === "game";
  if (each)
    return (
      <div className="px-3.5 pb-3 pt-3.5">
        <div className="flex gap-1.5">
          {(["MIN", "DET"] as const).map((t, i) => (
            <span key={t} className={`relative grid h-[72px] flex-1 place-items-center overflow-hidden rounded-[3px] ${i ? "" : "shadow-[inset_0_3px_0_#fff]"}`} style={{ background: `color-mix(in oklab, #${TEAMS[t].color} ${i ? 34 : 100}%, var(--color-card))` }}>
              <Logo t={t} size={46} />
              {asks[0].confidence && !i && <Num size={26} className="absolute left-2 top-1.5">14</Num>}
            </span>
          ))}
          <span className="grid h-[72px] w-[74px] place-items-center rounded-[3px] bg-foreground/[.08] text-center">
            <span className="leading-none">
              <Num size={28}>14</Num>
              <span className="mt-1 block text-badge font-bold text-muted-foreground">games</span>
            </span>
          </span>
        </div>
        <div className="mt-2.5 flex items-baseline gap-1.5 text-body font-bold">
          {asks[0].confidence ? <>Who wins, surest first</> : <>Who wins, every game</>}
          <Mark />
        </div>
      </div>
    );
  return (
    <div className="px-3.5 pb-3 pt-3.5">
      {bank && (
        <div className="mb-3 flex items-center gap-3 max-[359px]:gap-2">
          <span className="flex-none max-[359px]:hidden"><Chips /></span>
          <span className="flex min-w-0 items-baseline gap-1.5 text-body font-bold">
            <Num size={bank.start > 9999 ? 36 : 44}>{bank.start.toLocaleString("en-US")}</Num> chips
            <Mark />
          </span>
          {bank.bonus && (
            <span className="ml-auto flex-none text-right leading-none">
              <Num size={26} className="text-good">+{bank.bonus.toLocaleString("en-US")}</Num>
              <span className="mt-1 block whitespace-nowrap text-detail font-semibold text-muted-foreground">each {part}</span>
            </span>
          )}
        </div>
      )}
      <div className="flex flex-col gap-1">
        {asks.slice(0, 3).map((q, i) => (
          <span key={i} className="flex min-h-10 items-center gap-2.5 rounded-[3px] bg-foreground/[.07] py-1 pl-1.5 pr-3">
            <span className="flex w-[52px] flex-none gap-[3px]">
              {q.answer === "yesNo" ? ["Y", "N"].map((x) => <b key={x} className="type-caption grid size-[24px] place-items-center rounded-[2px] bg-foreground/[.16] text-[15px] leading-none">{x}</b>) : [0, 1].map((k) => <Pick key={k} i={i * 2 + k + 1} w={24} h={28} />)}
            </span>
            <span className="line-clamp-2 min-w-0 flex-1 text-row font-semibold leading-tight">{shortAsk(q)}</span>
            <Num size={22}>{q.odds ? `×${q.odds}` : q.wager ? "×2" : `+${q.points}`}</Num>
            {q.answer === "order" && <span className="-ml-1 text-detail font-semibold text-muted-foreground">a spot</span>}
          </span>
        ))}
      </div>
      {asks.length > 3 && bank && <div className="mt-1.5 text-detail font-semibold text-muted-foreground">and {asks.length - 3} more</div>}
      {!bank && (
        <div className="mt-2 flex items-baseline gap-1.5 text-body font-bold">
          <Num size={34}>{asks.length}</Num>
          {`${asks.length === 1 ? "question" : "questions"}${once ? ", once" : ` each ${part}`}`}
          <Mark />
        </div>
      )}
    </div>
  );
}
export const Chips = ({ size = 40 }: { size?: number }) => (
  <svg viewBox="0 0 44 44" width={size} height={size} aria-hidden className="flex-none">
    {[
      [22, 30, "#5089c9"],
      [22, 23, "#f3f6fb"],
      [22, 16, "#e35d6a"],
    ].map(([x, y, c], i) => (
      <g key={i}>
        <ellipse cx={x as number} cy={(y as number) + 4} rx="17" ry="8" fill="rgba(0,0,0,.45)" />
        <ellipse cx={x as number} cy={(y as number) + 3} rx="17" ry="8" fill={`color-mix(in oklab, ${c} 62%, black)`} />
        <ellipse cx={x as number} cy={y as number} rx="17" ry="8" fill={c as string} />
        <ellipse cx={x as number} cy={y as number} rx="10.500" ry="4.800" fill="none" stroke="rgba(0,0,0,.35)" strokeWidth="1.400" strokeDasharray="4 3" />
      </g>
    ))}
  </svg>
);

function Card9() {
  return (
    <div className="flex items-center gap-4 px-3.5 py-3.5">
      <span className="grid grid-cols-3 gap-1">
        {[1, 0, 0, 0, 1, 0, 0, 0, 1].map((x, i) => <i key={i} className={`size-7 rounded-[3px] ${x ? "bg-good" : "bg-foreground/[.12]"}`} />)}
      </span>
      <span className="text-body font-bold"><Num size={34}>3</Num> in a row</span>
    </div>
  );
}
function Stages({ s }: { s: Spec }) {
  const list: any[] = s.stages;
  const many = list.length > 3;
  return (
    <div className={`px-3.5 py-3.5 ${many ? "grid grid-cols-3 gap-1.5" : "flex items-stretch gap-1.5"}`}>
      {list.map((x, i) => (
        <Fragment key={x.id}>
          {i > 0 && !many && <ArrowRight className="size-5 flex-none self-center text-muted-foreground" aria-hidden />}
          <span className="min-w-0 flex-1 rounded-[3px] bg-foreground/[.07] p-2">
            <span className="flex gap-1">
              {many && <Num size={26} className="mr-1 self-center text-muted-foreground">{i + 1}</Num>}
              {Array.from({ length: Math.min(many ? 2 : 3, x.game.get?.each ?? 1) }, (_, k) => <Pick key={k} i={i * 3 + k} w="100%" h={many ? 34 : 44} className="flex-1" />)}
            </span>
            <b className="mt-2 block font-bold leading-tight"><FitName px={many ? 13 : 15}>{x.name}</FitName></b>
          </span>
        </Fragment>
      ))}
    </div>
  );
}

// ---------- how you win ----------

export const Podium = ({ who = ["sam", "rose", "mo"] as Who[] }) => (
  <span className="flex items-end gap-1.5">
    {([[1, 26], [0, 44], [2, 14]] as const).map(([k, h]) => (
      <span key={k} className="flex flex-col items-center gap-1">
        <You who={who[k]} size={30} />
        <i className={`block w-[30px] rounded-t-[2px] ${k === 0 ? "bg-foreground/45" : "bg-foreground/20"}`} style={{ height: h * 0.62 }} />
      </span>
    ))}
  </span>
);
export const Versus = ({ a = "sam" as Who, b = "mo" as Who, size = 50 }) => (
  <span className="flex items-center gap-2">
    <You who={a} size={size} />
    <Num size={size * 0.5} className="text-muted-foreground">VS</Num>
    <You who={b} size={size} />
  </span>
);
export function winOf(s: Spec): { name: string; art: ReactNode } {
  const r = s.rank ?? {};
  if (s.stages) return { name: s.overall?.by === "wins" ? "Most stages won" : "Most points", art: <Podium /> };
  if (r.race) return { name: `First to ${r.race.to}`, art: <Race to={r.race.to} /> };
  if (r.cut)
    return {
      name: "Lowest is out",
      art: (
        <span className="flex items-end gap-1.5">
          {(["sam", "rose", "kim"] as Who[]).map((w) => <You key={w} who={w} size={34} />)}
          <You who="mo" size={34} cut />
        </span>
      ),
    };
  switch (r.by) {
    case "matchups":
      return { name: "Head to head", art: <Versus /> };
    case "weeks":
      return {
        name: "Most weeks won",
        art: <span className="flex gap-1">{(["sam", "mo", "sam", "rose"] as Who[]).map((w, i) => <span key={i} className="flex flex-col items-center gap-1"><Num size={15} className="text-muted-foreground">{i + 1}</Num><You who={w} size={30} /></span>)}</span>,
      };
    case "streak":
      return { name: "Longest run", art: <span className="flex items-center">{[0, 1, 2, 3, 4].map((i) => <Fragment key={i}>{i > 0 && <i className="h-[3px] w-2 bg-good" />}<Tick size={24} /></Fragment>)}</span> };
    case "standing":
      return {
        name: "Last one standing",
        art: <span className="flex items-end gap-1.5"><You who="sam" size={46} /><You who="mo" size={30} cut /><You who="rose" size={30} cut /><You who="kim" size={30} cut /></span>,
      };
    case "coop":
      return {
        name: "All of you, together",
        art: <span className="flex items-center gap-2"><span className="grid grid-cols-2 gap-1">{(["sam", "mo", "rose", "kim"] as Who[]).map((w) => <You key={w} who={w} size={24} />)}</span><Num size={24} className="text-muted-foreground">VS</Num><Tv className="size-11" strokeWidth={1.75} aria-hidden /></span>,
      };
    case "worth":
      return { name: "Worth the most", art: <span className="flex items-end gap-1.5"><You who="sam" size={40} /><Num size={34}>$148</Num></span> };
    default:
      return s.score?.bank ? { name: "Most chips", art: <Podium /> } : r.teams ? { name: `${r.teams.of === 2 ? "Two" : r.teams.of} teams`, art: <Sides /> } : { name: "Most points", art: <Podium /> };
  }
}
const Sides = () => (
  <span className="flex items-center gap-2">
    <span className="flex -space-x-1.5"><You who="sam" size={32} /><You who="kim" size={32} /></span>
    <Num size={22} className="text-muted-foreground">VS</Num>
    <span className="flex -space-x-1.5"><You who="mo" size={32} /><You who="rose" size={32} /></span>
  </span>
);
const Race = ({ to }: { to: number }) => (
  <span className="flex w-full items-center gap-2">
    <span className="flex min-w-0 flex-1 flex-col gap-1">
      {([["sam", 78], ["rose", 56], ["mo", 34]] as [Who, number][]).map(([w, x]) => (
        <span key={w} className="relative flex h-[18px] items-center">
          <i className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 rounded bg-foreground/15" />
          <span className="absolute" style={{ left: `${x}%` }}><You who={w} size={18} /></span>
        </span>
      ))}
    </span>
    <Num size={34}>{to}</Num>
  </span>
);

// ---------- when ----------

/** The season's line: played, the next one marked, to come, and how it ends; what counts double, and where a stage turns. */
export function Line({ se, from = 1, to = null, doubles = [], split = null, finals = 0, meet = 0, open = false, won = null, h = 58 }: { se: Season; from?: number; to?: number | null; doubles?: number[]; split?: number | null; finals?: number; /** How many of you play for it at the end. */ meet?: number; /** It ends when somebody gets there. */ open?: boolean; won?: Who | null; h?: number }) {
  const last = to ?? se.total;
  if (se.total > 34)
    return (
      <span className="relative block w-full" aria-hidden style={{ height: h }}>
        <i className="absolute inset-x-0 bottom-0 h-[18px] rounded-[2px] bg-foreground/50" />
        <i className="absolute bottom-0 left-0 h-[18px] rounded-l-[2px] bg-[color-mix(in_oklab,var(--color-foreground)_20%,var(--color-card))]" style={{ width: `${((se.next - 1) / se.total) * 100}%` }} />
        <span className="absolute bottom-0 flex flex-col items-center" style={{ left: `${((se.next - 1) / se.total) * 100}%`, transform: "translateX(-50%)" }}><Num size={19} className="mb-1">{se.next}</Num><i className="h-[18px] w-[6px] rounded-[2px] bg-foreground" /></span>
        <Trophy className="absolute right-0 top-0 size-[19px]" strokeWidth={2.25} />
      </span>
    );
  return (
    <span className={`flex w-full items-end ${se.total > 20 ? "gap-[2px]" : "gap-[3px]"}`} aria-hidden style={{ height: h }}>
      {Array.from({ length: se.total }, (_, i) => i + 1).map((e) => {
        const on = e >= from && e <= last;
        const end = e === last;
        const late = finals > 0 && e > last - finals;
        const next = e === se.next;
        return (
          <span key={e} className={`relative flex min-w-0 flex-1 flex-col items-center justify-end ${split === e ? "ml-[5px]" : ""}`} style={{ height: "100%" }}>
            {end && open ? null : end ? <span className="mb-1.5 flex items-center gap-[3px] self-end">{won && <You who={won} size={24} />}{meet > 0 && (["sam", "rose", "mo", "kim"] as Who[]).slice(0, Math.min(4, meet)).map((w) => <You key={w} who={w} size={19} />)}{doubles.includes(e) && <Num size={18}>×2</Num>}<Trophy className="size-[19px] flex-none" strokeWidth={2.25} /></span> : doubles.includes(e) ? <Num size={15} className="mb-1">×2</Num> : next ? <Num size={19} className="mb-1">{e}</Num> : null}
            <i className={`block w-full rounded-[2px] ${!on ? "bg-foreground/[.07]" : next ? "bg-foreground" : e < se.next ? "bg-foreground/20" : late || end ? "bg-foreground/75" : split && e >= split ? "bg-[#7fb0e6]/70" : "bg-foreground/50"}`} style={{ height: end || late ? 26 : 18 }} />
          </span>
        );
      })}
    </span>
  );
}

// ---------- the block ----------

/** What this game's block says, in the order somebody asks it: what do I do, when, how do I win, what's it worth, and then the rest. */
export function cellsOf(s: Spec, se: Season, sport = false, won: Who | null = null): Cell[] {
  const k = kindOf(s);
  const out: Cell[] = [];
  const part = se.part;
  const st = s.score ?? {};
  // What you hold, or are asked.
  if (k === "stages") out.push({ id: "stages", w: 12, name: "", whole: true, art: <Stages s={s} /> });
  else if (k === "draft") out.push({ id: "team", w: 12, name: "", whole: true, art: s.count?.slots ? <Places s={s} /> : <Team s={s} part={part} /> });
  else if (k === "pick") out.push({ id: "pick", w: 12, name: "", whole: true, art: <Picks s={s} part={part} /> });
  else if (k === "card") out.push({ id: "card", w: 12, name: "", whole: true, art: <Card9 /> });
  else out.push({ id: "asks", w: 12, name: "", whole: true, art: <Asks s={s} part={part} bank={st.bank} /> });
  // How it's won, and when yours is due.
  const win = winOf(s);
  out.push({ id: "win", w: 6, over: "To win", name: win.name, art: win.art });
  out.push({
    id: "due",
    w: 6,
    over: "Due",
    name: !sport ? "Before you watch" : s.closes === "game" ? "Each one’s kickoff" : "By kickoff",
    art: (
      <span className="relative flex w-full items-center">
        <i className="h-[3px] flex-1 rounded bg-good" />
        <span className="grid size-10 place-items-center rounded-full bg-foreground text-background"><Lock className="size-5" strokeWidth={2.75} aria-hidden /></span>
        <i className="h-[3px] w-3 bg-foreground/20" />
        <Tv className="size-10" strokeWidth={1.75} aria-hidden />
      </span>
    ),
  });
  const more = rest(s, se, k, sport, won);
  const OWN = ["roles", "lives", "buyback", "cap", "bounty", "captain", "odds"];
  return [...out, ...more.filter((c) => OWN.includes(c.id)), ...more.filter((c) => !OWN.includes(c.id))];
}

function rest(s: Spec, se: Season, k: ReturnType<typeof kindOf>, sport: boolean, won: Who | null): Cell[] {
  const out: Cell[] = [];
  const st = s.score ?? {};
  const r = s.rank ?? {};
  const small: Cell[] = [];
  const doubles = ((st.times ?? []) as any[]).flatMap((t) => (t.finale ? [se.total] : t.episode ? [t.episode] : []));
  out.push({
    id: "season",
    w: 12,
    name: "",
    whole: true,
    art: (
      <div className="px-3.5 pb-3 pt-3">
        <Line se={se} to={typeof s.span?.to === "number" ? s.span.to : null} doubles={doubles} split={s.stages ? 8 : null} finals={r.playoffs ? Math.ceil(Math.log2(r.playoffs.teams)) : 0} meet={won ? 0 : (r.playoffs?.teams ?? 0)} open={!!r.race && !won} won={won} />
        <div className="mt-2.5 flex items-baseline justify-between">
          <span className="flex items-center gap-0.5 text-row font-bold">{won ? `${PEOPLE[won].name} won` : r.race ? `Till someone hits ${r.race.to}` : r.playoffs ? `Top ${r.playoffs.teams} of you at the end` : typeof s.span?.to === "number" ? (s.span.to === se.next ? `This ${se.part}` : `To ${se.part} ${s.span.to}`) : has(s.span?.to) ? "To the merge" : `To the ${se.end}`}<Mark /></span>
          <span className="flex items-baseline gap-1 text-body-small font-semibold text-muted-foreground"><Num size={19}>{se.total}</Num>{se.part}s</span>
        </div>
      </div>
    ),
  });
  // What's worth points.
  if (st.by === "moments" || st.by === "stats") out.push({ id: "points", w: 12, name: "", whole: true, art: <Points sport={sport} s={s} /> });
  if (st.by === "place")
    out.push({
      id: "points",
      w: 12,
      name: "",
      whole: true,
      art: (
        <div className="px-3.5 pb-3 pt-3.5">
          <div className="flex flex-col gap-1.5">
            {([[0, 92], [3, 58], [6, 26]] as const).map(([i, w]) => (
              <span key={i} className="flex items-center gap-2">
                <span className="relative h-[24px] flex-1"><i className="absolute inset-y-[9px] left-0 rounded bg-foreground/30" style={{ width: `${w}%` }} /><span className="absolute" style={{ left: `calc(${w}% - 12px)` }}><Pick i={i} w={24} h={24} /></span></span>
                <Num size={20} className="w-8 text-right">{`+${Math.round((w / 100) * 20)}`}</Num>
              </span>
            ))}
          </div>
          <div className="mt-2.5 flex items-center gap-0.5 text-body font-bold">{st.reverse ? "First out scores most" : "A point a place"}<Mark /></div>
        </div>
      ),
    });
  if (k === "pick" && st.lives) small.push({ id: "lives", w: 4, name: st.lives === 1 ? "One life" : "Lives", art: <span className="flex gap-0.5">{Array.from({ length: st.lives }, (_, i) => <Heart key={i} size={st.lives > 3 ? 20 : 26} />)}</span> });
  if (r.by === "coop") small.push({ id: "lives", w: 4, name: "Lives, shared", art: <span className="flex gap-0.5">{Array.from({ length: st.lives ?? 3 }, (_, i) => <Heart key={i} size={24} />)}</span> });
  if (st.buyback) small.push({ id: "buyback", w: 4, name: "Way back in", art: <span className="flex items-center gap-1"><You who="mo" size={28} dim /><ArrowRight className="size-4" /><You who="mo" size={28} /></span> });
  if (k === "draft") {
    const shared = s.get.own === "shared";
    small.push({ id: "own", fixed: true, w: 4, name: shared ? "Anyone’s" : "Yours alone", art: <Owned shared={shared} /> });
    const w = has(s.extras?.waivers) ? s.extras.waivers : null;
    const gone = w && w.replace === "never" && !has(w.from);
    if (sport || (w && !gone)) small.push({ id: "out", w: 4, name: sport ? "Waivers, Wed" : has(w?.from) ? "New at the merge" : w?.replace === "whenShort" ? "New when short" : "Pick new", art: sport ? <span className="flex items-center gap-1"><Pick i={6} w={30} h={34} dim /><ArrowRight className="size-4" /><Pick i={1} w={30} h={34} /></span> : <span className="flex items-center gap-1"><Pick i={8} w={32} h={38} out /><ArrowRight className="size-4" /><Pick i={3} w={32} h={38} /></span> });
    else small.push({ id: "out", w: 4, name: "Out is out", art: <Pick i={8} w={34} h={40} out /> });
    const way = { snake: ["Draft in turns", "order"], blind: ["Secret draft", "blind"], draw: ["Out of a hat", "hat"], auction: ["Draft by bids", "auction"] }[s.get.order as string] ?? ["Draft in turns", "order"];
    small.push({ id: "way", fixed: true, w: 4, name: way[0], art: s.get.order === "blind" ? <EyeOff className="size-9" strokeWidth={2} aria-hidden /> : s.get.order === "snake" ? <Turns /> : s.get.order === "draw" ? <Icon id="hat" size={38} /> : <Icon id={way[1]} size={38} /> });
    if (has(s.get.budget)) small.push({ id: "cap", w: 4, name: s.get.order === "auction" ? "To bid with" : s.get.budget.trade ? "Prices move" : "To spend", art: s.get.budget.trade ? <span className="flex items-center gap-1.5"><Num size={28} className="text-muted-foreground">$34</Num><ArrowRight className="size-4" /><Num size={34}>$41</Num></span> : <Num size={36}>${s.get.budget.total.toLocaleString("en-US")}</Num> });
  }
  if (k === "pick") {
    const rep = s.get.repeat ?? "any";
    small.push({ id: "repeat", w: 4, name: rep === "never" ? "Never twice" : rep === "cycle" ? "New one each time" : "Same one is fine", art: <span className="flex items-center gap-1.5"><Pick i={2} w={34} h={40} /><ArrowRight className="size-4" /><Pick i={rep === "any" ? 2 : 5} w={34} h={40} /></span> });
  }
  if (has(st.captain)) small.push({ id: "captain", w: 4, name: "Captain, each episode", art: <span className="flex items-center gap-2.5"><Pick i={0} w={40} h={46} /><Num size={38}>×{st.captain.times}</Num></span> });
  if (has(st.roles)) small.push({ id: "roles", w: 4, name: `${st.roles.count} secret traitors`, art: <span className="flex gap-1">{Array.from({ length: Math.min(3, st.roles.count) }, (_, i) => <Masked key={i} />)}</span> });
  if (has(st.bounty)) small.push({ id: "bounty", w: 4, name: "Get theirs out", art: <span className="flex items-center gap-2.5"><span className="relative"><Pick i={5} w={40} h={46} out /><span className="absolute -bottom-1 -left-1.5"><You who="mo" size={20} /></span></span><Num size={36}>+{st.bounty.points}</Num></span> });
  const ticket = (s.ask ?? []).find((q: any) => q.answer === "ticket");
  if (ticket?.pays?.length) small.push({ id: "odds", w: 4, name: ticket.legs?.max > 2 ? "All right" : "Both right", art: <span className="flex items-center gap-2"><span className="flex gap-1">{Array.from({ length: Math.min(4, ticket.legs?.max ?? 2) }, (_, i) => <Tick key={i} size={24} />)}</span><Num size={38}>×{ticket.pays[ticket.pays.length - 1]}</Num></span> });
  if (r.handicap) small.push({ id: "handicap", w: 4, name: "Head start", art: <Num size={36}>+{r.handicap.points}</Num> });
  // Everybody in it, last: who they are, and whether anybody else can come in.
  return [...out, ...small];
}
const Masked = () => <span className="relative"><You who="dev" size={36} dim /><span className="absolute inset-0 grid place-items-center"><Num size={22}>?</Num></span></span>;
const Turns = () => <span className="flex items-center gap-1">{(["sam", "mo", "rose"] as Who[]).map((w, i) => <span key={w} className="flex flex-col items-center gap-0.5"><Num size={14}>{i + 1}</Num><You who={w} size={24} /></span>)}</span>;
export const Owned = ({ shared, size = 44 }: { shared: boolean; size?: number }) => (
  <span className="relative block" style={{ width: size * 0.84 + 14, height: size }}>
    <Pick i={1} w={size * 0.84} h={size} />
    <span className={`absolute -bottom-1 ${shared ? "right-0" : "right-1"} flex -space-x-1.5`}>
      <You who="sam" size={20} />
      {shared && <You who="rose" size={20} />}
    </span>
  </span>
);

export const SETS: Record<string, string> = { show: "Survivor’s own", nominus: "No negatives", saved: "Couch rules", own: "Your own" };
/** Fantasy football's three ways, by what a catch is worth, and your own once any number's been changed; null where the sport has no such thing. */
export const FANTASY = (s: Spec): string | null => {
  const p = s.score?.points ?? {};
  if (!("PYDS" in p)) return null;
  return p.PTD !== 4 || p.RTD !== 6 || p.RECYDS !== 0.1 ? "Your own" : (({ 0: "Standard", 0.5: "Half PPR", 1: "PPR" }) as Record<number, string>)[p.REC ?? 0] ?? "Your own";
};
/** What's worth the most, as big as it is on the Scoring page, and what costs you. A sport's says it's fantasy points, and which kind (the user, 2026-12-25: "we need to make sure that's explicit"). */
function Points({ sport, s }: { sport: boolean; s: Spec }) {
  const { world } = useWorld();
  const only = sport ? Object.entries(s.score?.points ?? {}) : [];
  if (sport && only.length <= 2)
    return (
      <div className="flex h-[84px] items-center gap-3 px-3.5">
        <Num size={34}>+{String(only[0]?.[1] ?? 1)}</Num>
        <span className="flex items-center text-row font-bold">A touchdown<Mark /></span>
      </div>
    );
  // A show's go by the name of whichever points it's on (the Scoring page's sets: the show's own, no negative points, or one saved with a name).
  const kind = sport ? FANTASY(s) : SETS[s.lab?.set ?? "show"];
  const short = (l: string) => l.replace(/^Tribe won.*$/i, "Tribe win").replace(/^Won the /, "").replace(/ challenge$/, "").replace(/^Got an? /, "").replace(/^Played an idol.*$/, "Idol played").replace(/^Idol or advantage$/i, "Idol");
  const rows: [string, string, boolean][] = sport
    ? [["+6", "Touchdown", true], ["+4", "Pass TD", true], [s.score.points?.REC ? `+${s.score.points.REC}` : "+1", s.score.points?.REC ? "Catch" : "10 yards", true], ["−2", "Fumble", false]]
    : [...world.top.slice(0, 3).map((t) => [`+${t.points}`, short(t.label), true] as [string, string, boolean]), [s.lab?.set === "nominus" ? "0" : "−1", "A vote", false]];
  const all = sport ? 25 : world.things;
  return (
    <>
    {(
      <div className="flex items-baseline justify-between px-3.5 pt-2.5">
        <b className="type-label text-muted-foreground">Fantasy points</b>
        {kind && <b data-kind-of-points className="flex items-center text-row font-bold">{kind}<Mark /></b>}
      </div>
    )}
    <div className="flex items-stretch">
      <div className="grid flex-1 grid-cols-4 max-[359px]:grid-cols-3">
        {rows.map(([n, l, good], i) => (
          <span key={l} className={`flex min-w-0 flex-col items-center px-1 pb-3 pt-3.5 text-center ${i === 2 ? "max-[359px]:hidden" : ""}`}>
            <Num size={34} className={good ? "" : "text-muted-foreground"}>{n}</Num>
            <span className="mt-1.5 line-clamp-2 text-balance text-detail font-semibold leading-tight text-muted-foreground">{l}</span>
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

/** It can change: an arrow. What's set for good has none. */
export const Mark = ({ fixed = false }: { fixed?: boolean }) => (fixed ? null : <ChevronDown data-mark className="ml-0.5 inline size-4 flex-none -translate-y-px self-center text-muted-foreground" strokeWidth={2.75} aria-hidden />);

/** Rows that fill: the small ones three across, two where two are left, one alone the whole way. */
export function packed(cells: Cell[]): Cell[] {
  const out: Cell[] = [];
  let run: Cell[] = [];
  const flush = () => {
    const n = run.length;
    run.forEach((c, i) => {
      // Four are two and two; one over is never left alone.
      const w = n === 1 ? 12 : n === 2 || n === 4 ? 6 : n % 3 === 0 ? 4 : n % 3 === 2 ? (i >= n - 2 ? 6 : 4) : i >= n - 4 ? 6 : 4;
      out.push({ ...c, w });
    });
    run = [];
  };
  for (const c of cells) if (c.w === 4) run.push(c); else (flush(), out.push(c));
  flush();
  return out;
}

export function Board({ cells, open, onOpen, still = false }: { cells: Cell[]; open?: string | null; onOpen?: (id: string) => void; /** Nothing on it can change (it's over, or it isn't yours to run): no arrows. */ still?: boolean }) {
  return (
    <div data-board data-still={still ? "" : undefined} className="grid grid-cols-12 gap-px overflow-hidden rounded-[4px] bg-border">
      {packed(cells).map((c) => (
        <button
          key={c.id}
          type="button"
          data-cell={c.id}
          aria-label={c.name || c.id}
          onClick={() => onOpen?.(c.id)}
          className={`nd-press relative min-w-0 text-left ${open === c.id ? "bg-[color-mix(in_oklab,var(--color-foreground)_13%,var(--color-card))] shadow-[inset_0_2px_0_#fff]" : "bg-card"}`}
          style={{ gridColumn: `span ${c.w} / span ${c.w}` }}
        >
          {c.whole ? (
            c.art
          ) : (
            <span className={`flex flex-col px-3 pb-3 ${c.over ? "pt-2.5" : "pt-3"} ${c.w === 4 ? "h-[104px] items-center text-center" : c.w === 12 ? "h-[84px] flex-row items-center gap-3" : "h-[136px]"}`}>
              {c.over && <b className="type-label mb-0.5 block text-muted-foreground">{c.over}</b>}
              <span className={`flex min-h-0 flex-1 items-center max-[359px]:[zoom:.8] ${c.w === 4 ? "justify-center" : c.w === 12 ? "flex-none" : "w-full"}`}>{c.art}</span>
              <b className={`${c.w === 4 ? "text-detail" : "text-row"} ${c.w === 12 ? "" : "mt-2"} block text-balance font-bold leading-tight`}>
                {c.name.replace(/ (\S+)$/, "\u00a0$1")}
                {!c.fixed && <span className="whitespace-nowrap">{"\u2060"}<Mark /></span>}
              </b>
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
export { COUCH, STARS };
