"use client";

// Numbers for whoever wants them, drawn (docs/PLAN-guests.md, "Numbers"; src/new/dev/board-lab/lobby-data.tsx, frames pub-num, pub-player, pub-teams,
// pub-you): one small button on an open question, yours alone, that stays on for the night; and behind a tap on a player, the score and your own points,
// what there is to know of each. Whoever never taps it never sees one. What they come to is numbers.ts's.
import { useMemo, useState, type ReactNode } from "react";
import { BarChart3 } from "lucide-react";
import type { Side } from "../../new/sports/live-strip";
import { headshotOf } from "../../new/sports/midgame/parts";
import { TeamMark } from "../../new/sports/parts";
import { teamField } from "../../new/sports/team-field";
import { Face } from "../../new/show/parts";
import { surname } from "../../lib/sports/matchup-game";
import type { Stats } from "../../lib/sports/sport";
import type { Alone, Asked } from "../alone";
import { linesOf } from "../espn";
import { cameOf, label, viewFor } from "../game";
import { Sheet } from "../parts";
import { turnsOf } from "../record";
import { LEAGUE } from "../sports";
import { fantasyOf } from "./along";
import { behindOf, byKind, todayOf, type Both, type ManNumbers, type Numbers } from "./numbers";
import type { BoxTeam } from "./use-room";

export const ChartButton = ({ on, onClick, dark = false }: { on: boolean; onClick: () => void; /** On a sheet, not a question's plate. */ dark?: boolean }) => (
  <button type="button" data-chart aria-pressed={on} aria-label={on ? "Hide the numbers" : "Show the numbers"} onClick={onClick} className="nd-press -my-2 -mr-1.5 grid size-11 flex-none place-items-center focus-visible:outline-2 focus-visible:outline-foreground">
    <span className={`grid size-7 place-items-center rounded-[3px] ${on ? "bg-foreground/30 shadow-[inset_0_2px_0_var(--foreground)]" : dark ? "bg-background" : "bg-foreground/[.14]"}`}>
      <BarChart3 className="size-4" strokeWidth={2.75} aria-hidden />
    </span>
  </button>
);
/** What a question's about, a side an answer: this season, lately, today. The better one of each is the bright one. */
export function BehindRows({ a, n, g }: { a: Asked; n: Numbers; g: Alone }) {
  const b = useMemo(() => behindOf(a, n, g.facts, g.plays), [a, n, g.facts, g.plays]);
  if (!b) return <p data-numbers="none" className="pb-2.5 text-body-small text-muted-foreground">No numbers for this one</p>;
  const head = (x: { label: string; side?: Side }, right: boolean) => (
    <span className={`flex min-w-0 items-center gap-1.5 text-detail font-bold ${right ? "flex-row-reverse text-right" : ""}`}>
      {x.side && <TeamMark abbr={x.side.abbr} color={x.side.color} size="xs" />}
      <span className="min-w-0 truncate">{x.label}</span>
    </span>
  );
  return (
    <div data-numbers={b.rows.length} className="gl-in grid grid-cols-[1fr_auto_1fr] items-baseline gap-x-3 gap-y-1 pb-2.5">
      {/* On a line of its own, so neither side's is cut to the width of the numbers under it. */}
      <span className="col-span-3 flex items-center justify-between gap-2">
        {head(b.a, false)}
        {b.of && <span className="flex-none text-detail font-bold">{b.of}</span>}
        {head(b.b, true)}
      </span>
      {b.rows.map(([what, x, y, best]) => (
        <span key={what} className="contents">
          <b className={`type-num gl-20 leading-none ${best === 1 ? "text-muted-foreground" : ""}`}>{x}</b>
          <span className="text-center text-detail font-semibold text-muted-foreground">{what}</span>
          <b className={`type-num gl-20 text-right leading-none ${best === 0 ? "text-muted-foreground" : ""}`}>{y}</b>
        </span>
      ))}
    </div>
  );
}

/** The last five, a bar a game, the newest at the right; the bright ones are his average or better. */
export function LastFive({ five, h = 24, wide = false, colour }: { five: ManNumbers["five"]; h?: number; wide?: boolean; colour?: string }) {
  const most = Math.max(1, ...five.map((x) => x[0]));
  const mean = five.reduce((n, x) => n + x[0], 0) / Math.max(1, five.length);
  return (
    <span role="img" aria-label={`Last ${five.length}: ${five.map(([n, who]) => `${n} against ${who}`).join(", ")}`} className="flex w-full items-end gap-[3px]">
      {five.map(([n, who], i) => (
        <span key={i} aria-hidden className="flex min-w-0 flex-1 flex-col items-center">
          {wide && <b className="type-num mb-1 text-num-row leading-none">{Math.round(n * 10) / 10}</b>}
          <i className="block w-full rounded-t-[1px]" style={{ height: Math.max(2, (Math.max(0, n) / most) * h), background: n >= mean ? (colour ?? "var(--foreground)") : "color-mix(in oklab, var(--foreground) 28%, transparent)" }} />
          {wide && <small className="mt-1 text-detail font-semibold leading-none text-muted-foreground">{who}</small>}
        </span>
      ))}
    </span>
  );
}
export const nth = (n: number) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? "th"}`;

const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
/** What he's done tonight, as somebody'd say it. */
function doneWords(l: Stats | undefined): string {
  if (!l) return "Nothing yet";
  const td = (l.RTD ?? 0) + (l.RECTD ?? 0) + (l.KRTD ?? 0) + (l.PRTD ?? 0) + (l.FRTD ?? 0);
  const out = [
    l.PATT ? `${l.CMP ?? 0} of ${l.PATT}, ${many(l.PYDS ?? 0, "yard")}${l.PTD ? `, ${many(l.PTD, "touchdown pass", "touchdown passes")}` : ""}${l.INT ? `, ${many(l.INT, "interception")}` : ""}` : "",
    l.REC ? `${many(l.REC, "catch", "catches")}, ${many(l.RECYDS ?? 0, "yard")}` : "",
    l.RATT ? `${many(l.RATT, "carry", "carries")}, ${many(l.RYDS ?? 0, "yard")}` : "",
    td ? (td === 1 ? "a touchdown" : `${td} touchdowns`) : "",
  ].filter(Boolean);
  return out.length ? out.join(", ").replace(/^./, (x) => x.toUpperCase()) : "Nothing yet";
}
/** What a number's of, and the same in fewer letters for a narrow phone. */
type Of = string | [wide: string, narrow: string];
const Pairs = ({ rows }: { rows: [Of, number | null, Of, number | null][] }) => {
  const fine = rows.filter((r) => r[1] != null || r[3] != null);
  if (!fine.length) return null;
  const cell = (what: Of, n: number | null) => (
    <span className="flex min-w-0 flex-1 items-baseline justify-between gap-2 text-row font-semibold">
      {n != null && (
        <>
          {typeof what === "string" ? (
            <span className="min-w-0 truncate">{what}</span>
          ) : (
            <span className="min-w-0 truncate">
              <span className="max-[374px]:hidden">{what[0]}</span>
              <span className="hidden max-[374px]:inline">{what[1]}</span>
            </span>
          )}
          <b className="type-num gl-20 leading-none">{n.toFixed(1)}</b>
        </>
      )}
    </span>
  );
  return (
    <div className="mt-2 overflow-hidden rounded-[4px] bg-background px-3.5">
      {fine.map(([a, x, b, y]) => (
        <div key={String(a)} className="flex min-h-11 items-center gap-3 border-t border-border first:border-t-0">
          {cell(a, x)}
          <i aria-hidden className="h-6 w-px flex-none bg-border" />
          {cell(b, y)}
        </div>
      ))}
    </div>
  );
};
/** Somebody on the field, tapped wherever they are: tonight, their last five, and where they do it. */
export function PlayerSheet({ id, n, g, onClose }: { id: string | null; n: Numbers | null; g: Alone; onClose: () => void }) {
  const p = id ? g.facts.people[id] : null;
  const m = id ? n?.men[id] : undefined;
  const side = g.facts.sides.find((s) => s.id === (p?.team ?? m?.t));
  const other = g.facts.sides.find((s) => s !== side);
  const [line, made] = useMemo(() => (id ? [linesOf({ plays: g.plays })[id], fantasyOf({ plays: g.plays })[id] ?? 0] : [undefined, 0]), [id, g.plays]);
  if (!id || !p || !side) return null;
  const last = surname(p.name.replace(/\s+(jr\.?|sr\.?|ii|iii|iv|v)$/i, ""));
  return (
    <Sheet open onClose={onClose} title={last} line={`${side.short}${m?.pos ? `, ${m.pos}` : ""}. Fantasy points`}>
      <div data-player={id}>
        <div className="flex items-stretch overflow-hidden rounded-[4px]" style={{ background: teamField(side.color, "rest") }}>
          <span className="block size-[104px] flex-none overflow-hidden" style={{ background: teamField(side.color, "lit") }}>
            <Face src={headshotOf(LEAGUE, id)} name={p.name} alt="" className="block size-full" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col justify-center gap-1.5 px-3.5 py-2">
            <span className="flex items-baseline gap-1.5">
              <b className="type-num gl-34 leading-none">{(Math.round(made * 10) / 10).toFixed(1)}</b>
              <b className="text-row font-bold text-white/80">today</b>
            </span>
            <span className="text-row font-semibold leading-snug">{doneWords(line)}</span>
          </span>
        </div>
        {m && m.five.length > 1 && (
          <div className="mt-2 rounded-[4px] bg-background px-3.5 pb-3 pt-3">
            <div className="mb-3 flex items-baseline justify-between">
              <b className="text-row font-bold">Last {m.five.length === 5 ? "five" : m.five.length}</b>
              {m.avg != null && (
                <span className="flex items-baseline gap-1 text-detail font-semibold text-muted-foreground">
                  <b className="type-num text-num-row text-foreground">{m.avg.toFixed(1)}</b>a game this season
                </span>
              )}
            </div>
            <LastFive five={m.five} h={56} wide colour={teamField(side.color, "lit")} />
          </div>
        )}
        {m && <Pairs rows={[["Away", m.away, "Home", m.home], [[`vs the ${other?.short ?? ""}`, `vs ${other?.abbr ?? ""}`], m.vs, "Indoors", m.in], [["First half", "1st half"], m.first, ["Second half", "2nd half"], m.second]]} />}
      </div>
    </Sheet>
  );
}

const pair = (x: string | undefined) => /^(\d+)[-/](\d+)$/.exec(x ?? "")?.slice(1).map(Number) as [number, number] | undefined;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
type SideRow = [what: string, a: string, b: string, weigh: [number, number], lowBest?: boolean];
/** The two teams side by side: tonight and the season. */
export function TeamsSheet({ open, n, g, box, behind, onClose }: { open: boolean; n: Numbers | null; g: Alone; /** ESPN's own count, exact and up to the minute. */ box: () => BoxTeam[] | null; /** This phone waits for its television, so that isn't its to show. */ behind: boolean; onClose: () => void }) {
  const [season, setSeason] = useState(false);
  const [away, home] = g.facts.sides;
  const plays = g.plays;
  const rows = useMemo((): SideRow[] => {
    if (!open) return [];
    const [x, y] = [n?.teams[away.id]?.season, n?.teams[home.id]?.season];
    if (season && x && y) {
      const row = (what: string, k: keyof typeof x, say: (v: number) => string, lowBest = false): SideRow[] => (x[k] != null && y[k] != null ? [[what, say(x[k]!), say(y[k]!), [x[k]!, y[k]!], lowBest]] : []);
      return [...row("Yards a game", "yards", (v) => v.toFixed(0)), ...row("First downs", "downs", (v) => v.toFixed(1)), ...row("Third downs made", "third", (v) => `${v}%`), ...row("Red zone touchdowns", "red", (v) => `${v}%`), ...row("Has the ball", "had", clock), ...row("Turnovers", "lost", (v) => v.toFixed(1), true)];
    }
    const t = todayOf(plays, [away, home]);
    const [a, h] = [t[away.id], t[home.id]];
    // ESPN has counted the last play by the time it's here; a phone that's waiting counts for itself, all but the first downs a flag gave.
    const stat = (s: Side, k: string) => box()?.find((b) => String(b.team?.id) === s.id)?.statistics?.find((q) => q.name === k)?.displayValue;
    // It's told the plays and the count apart: one that's nowhere near what the plays come to is from another moment.
    const near = (s: Side, own: number) => Math.abs(Number(stat(s, "totalYards") ?? NaN) - own) <= 30;
    const exact = !behind && g.mode === "live" && near(away, a.yards) && near(home, h.yards);
    const num = (s: Side, k: string, own: number) => (exact ? Number(stat(s, k)) || 0 : own);
    const two = (s: Side, k: string, own: [number, number]) => (exact ? (pair(stat(s, k)) ?? own) : own);
    const of = ([m, k]: [number, number]) => `${m} of ${k}`;
    const rate = ([m, k]: [number, number]) => (k ? m / k : 0);
    const [ay, hy, a3, h3, ar, hr] = [num(away, "totalYards", a.yards), num(home, "totalYards", h.yards), two(away, "thirdDownEff", a.third), two(home, "thirdDownEff", h.third), two(away, "redZoneAttempts", a.red), two(home, "redZoneAttempts", h.red)];
    const [al, hl] = [num(away, "turnovers", a.lost), num(home, "turnovers", h.lost)];
    return [
      ["Yards", String(ay), String(hy), [ay, hy]],
      ...(exact ? [["First downs", stat(away, "firstDowns")!, stat(home, "firstDowns")!, [Number(stat(away, "firstDowns")), Number(stat(home, "firstDowns"))]] as SideRow] : []),
      ["Third downs", of(a3), of(h3), [rate(a3), rate(h3)]],
      ["Red zone", of(ar), of(hr), [rate(ar), rate(hr)]],
      ["Had the ball", exact ? stat(away, "possessionTime")! : clock(a.had), exact ? stat(home, "possessionTime")! : clock(h.had), [a.had, h.had]],
      ["Turnovers", String(al), String(hl), [al, hl], true],
    ];
  }, [open, season, n, away, home, plays, box, behind, g.mode]);
  return (
    <Sheet open={open} onClose={onClose} title="Side by side">
      <div data-side-by-side={season ? "season" : "today"} className="overflow-hidden rounded-[4px] bg-background pb-1.5">
        <div className="flex items-center justify-between px-3.5 pb-1 pt-3">
          <TeamMark abbr={away.abbr} color={away.color} />
          {n && (
            <span className="flex gap-[3px]" role="tablist">
              {["Today", "This season"].map((x, i) => (
                <button key={x} type="button" role="tab" aria-selected={season === !!i} onClick={() => setSeason(!!i)} className={`nd-press h-11 rounded-[3px] px-3 text-body-small font-bold focus-visible:outline-2 focus-visible:outline-foreground ${season === !!i ? "chosen" : "bg-foreground/[.06] text-muted-foreground"}`}>
                  {x}
                </button>
              ))}
            </span>
          )}
          <TeamMark abbr={home.abbr} color={home.color} />
        </div>
        {rows.map(([what, a, b, [x, y], low]) => {
          const best = x === y ? null : x > y !== !!low ? 0 : 1;
          return (
            <div key={what} className="px-3.5 py-2">
              <div className="grid grid-cols-[1fr_auto_1fr] items-baseline">
                <b className={`type-num gl-20 leading-none ${best === 1 ? "text-muted-foreground" : ""}`}>{a}</b>
                <span className="text-detail font-semibold text-muted-foreground">{what}</span>
                <b className={`type-num gl-20 text-right leading-none ${best === 0 ? "text-muted-foreground" : ""}`}>{b}</b>
              </div>
              {x + y > 0 && (
                <div aria-hidden className="mt-1.5 flex h-[5px] gap-[2px]">
                  <i className="rounded-l" style={{ width: `${(x / (x + y)) * 100}%`, background: teamField(away.color, "lit") }} />
                  <i className="flex-1 rounded-r" style={{ background: teamField(home.color, "lit") }} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Sheet>
  );
}

/** How you've done: your points as each was settled beside whoever's in front, how often you're right by what was asked, and your best. */
export function YourNight({ open, g, now, colour, onClose, children }: { open: boolean; g: Alone; now: number; colour: string; onClose: () => void; children?: ReactNode }) {
  if (!open) return null;
  const calls = g.calls(now);
  const { all, inIt } = g.split(now);
  const steps = turnsOf(all, inIt);
  const { all: right, kinds } = byKind(calls, g.saved.asked);
  const best = g.saved.asked
    .flatMap((a) => ((b) => (a.told && b?.came === "won" ? [{ a, win: b.win }] : []))(g.betOn(a, now)))
    .sort((x, y) => y.win - x.win)[0];
  const said = best && ((v) => cameOf(g, best.a, v, now).what || label(v, best.a.mine!.answer))(viewFor(g, best.a));
  const [you, first] = [[200, ...steps.map((s) => s.bank)], [200, ...steps.map((s) => s.top)]];
  const [low, high] = [Math.min(...you, ...first) - 10, Math.max(...you, ...first) + 10];
  const at = (xs: number[]) => xs.map((v, i) => `${(i / Math.max(1, xs.length - 1)) * 300},${96 - ((v - low) / (high - low)) * 92}`).join(" ");
  const row = (k: typeof right) => (
    <div key={k.name} data-kind={k.name} className="grid min-h-11 grid-cols-[1fr_72px_78px] items-center border-t border-border first:border-t-0">
      <b className="text-row font-bold">{k.name}</b>
      <b className="type-num gl-20 text-right leading-none">{k.name === right.name ? `${Math.round((k.right / Math.max(1, k.of)) * 100)}%` : `${k.right} of ${k.of}`}</b>
      <b className="type-num gl-20 text-right leading-none text-muted-foreground">{k.them == null ? "" : `${k.them}%`}</b>
    </div>
  );
  return (
    <Sheet open onClose={onClose} title="Your night">
      {!right.of ? (
        <p data-night="none" className="text-body text-muted-foreground">It fills in as your answers are settled.</p>
      ) : (
        <div data-night={right.of}>
          {steps.length > 1 && (
            <div className="rounded-[4px] bg-background px-3.5 py-3">
              <svg viewBox="-3 -3 308 104" className="block w-full overflow-visible" role="img" aria-label={`Your points, from 200 to ${you.at(-1)}; whoever's first has ${first.at(-1)}`}>
                <polyline points={at(first)} fill="none" stroke="color-mix(in oklab, var(--foreground) 38%, transparent)" strokeWidth="2.5" strokeLinejoin="round" />
                <polyline points={at(you)} fill="none" stroke={colour} strokeWidth="3.5" strokeLinejoin="round" />
                <circle cx="300" cy={96 - ((you.at(-1)! - low) / (high - low)) * 92} r="5" fill={colour} />
              </svg>
              <div className="mt-2.5 flex justify-between text-detail font-bold">
                <span className="flex items-center gap-1.5">
                  <i className="h-1 w-4 rounded" style={{ background: colour }} />
                  You
                </span>
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <i className="h-1 w-4 rounded bg-foreground/40" />
                  Whoever’s first
                </span>
              </div>
            </div>
          )}
          <div className="mt-2 rounded-[4px] bg-background px-3.5 pt-2.5">
            <div className="grid grid-cols-[1fr_72px_78px] text-right text-detail font-semibold text-muted-foreground">
              <span />
              <span>You</span>
              <span>{right.them == null ? "" : "Everybody"}</span>
            </div>
            <div>{[right, ...kinds].map(row)}</div>
          </div>
          {best && (
            <div className="mt-2 flex min-h-12 items-center justify-between gap-3 rounded-[4px] bg-background px-3.5 py-2">
              <b className="flex-none text-row font-bold">Your best call</b>
              <span className="flex min-w-0 items-baseline gap-2 text-right text-body-small font-semibold text-muted-foreground">
                <span className="line-clamp-2 min-w-0">{said}</span>
                <b className="type-num gl-20 flex-none leading-none text-good">+{best.win}</b>
              </span>
            </div>
          )}
        </div>
      )}
      {children}
    </Sheet>
  );
}
export type { Both };
