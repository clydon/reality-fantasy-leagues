"use client";

// Playing along, drawn (docs/PLAN-guests.md, "Playing along"; src/new/dev/board-lab/public-lobby.tsx, `PickFew`, `Play along`): a row of small games before
// the kickoff, each opening on what there is to pick, and after it how each of yours is going. What they come to is along.ts's.
import { useEffect, useState, type ReactNode } from "react";
import { Check, ChevronDown } from "lucide-react";
import type { Along, Picks } from "../../../rooms/src/protocol";
import type { Side } from "../../new/sports/live-strip";
import { headshotOf } from "../../new/sports/midgame/parts";
import { Team } from "../team";
import { teamField } from "../../new/sports/team-field";
import { Face } from "../../new/show/parts";
import { startWord } from "../../lib/sports/make-game";
import { surname } from "../../lib/sports/matchup-game";
import type { Facts } from "../facts";
import { Bar, ordinal, Sheet } from "../parts";
import { Pet } from "../pet";
import { LEAGUE } from "../sports";
import { ChartButton, LastFive, nth } from "./numbers-parts";
import type { Numbers } from "./numbers";
import { numbersOf, WHAT, type Came, type Man } from "./along";
import { askedAlong } from "./asked";

const lastOf = (name: string) => surname(name.replace(/\s+(jr\.?|sr\.?|ii|iii|iv|v)$/i, ""));
/** What you've picked is white, as whatever you've chosen is; green's kept for what came true (the trivia's right answer over these wears it too). */
const Tick = ({ size = 22, right = false }: { size?: number; /** It came true. */ right?: boolean }) => (
  <i aria-hidden className={`grid flex-none place-items-center rounded-full ${right ? "bg-good text-good-foreground" : "bg-white text-[#06080c] shadow-[0_1px_4px_rgba(0,0,0,.45)]"}`} style={{ width: size, height: size }}>
    <Check style={{ width: size * 0.68, height: size * 0.68 }} strokeWidth={4} />
  </i>
);
/** Somebody on their team's colour. */
const Head = ({ id, name, side, className = "", style }: { id: string; name: string; side: Side; className?: string; style?: React.CSSProperties }) => (
  <span className={`block overflow-hidden ${className}`} style={{ background: teamField(side.color, "lit"), ...style }}>
    <Face src={headshotOf(LEAGUE, id)} name={name} alt="" className="block size-full" />
  </span>
);

/** Each as a small picture of what you do in it, with tonight's own people: yours, once you're in. */
export function Cover({ g, sides, men, total, x }: { g: Along; sides: Side[]; men: Man[]; /** The book's, where there is one. */ total?: number | null; x?: string[] }) {
  const [away, home] = sides;
  const man = (id: string | undefined, i: number) => men.find((m) => m.id === id) ?? men[i];
  const head = (m: Man | undefined, i: number, cls = "") => (m ? <Head key={m.id} id={m.id} name={m.name} side={sides[m.side]} className={cls} /> : <span key={i} className={`block bg-white/10 ${cls}`} />);
  const ground = { background: `linear-gradient(112deg, ${teamField(away?.color, "rest")} 38%, ${teamField(home?.color, "rest")} 62%)` };
  if (!away || !home) return <span className="block size-full bg-white/10" />;
  if (g === "few") return <span className="grid size-full grid-cols-3">{[0, 1, 2].map((i) => head(man(x?.[i], i), i, "size-full"))}</span>;
  if (g === "winner")
    return (
      <span className="grid size-full grid-cols-2">
        {sides.map((s) => (
          <span key={s.id} className="grid place-items-center" style={{ background: teamField(s.color, x && x[0] !== s.id ? "lost" : "lit") }}>
            <Team side={s} field={x && x[0] !== s.id ? "lost" : "lit"} />
          </span>
        ))}
      </span>
    );
  if (g === "three")
    return (
      <span className="flex size-full items-center justify-center gap-1.5" style={ground}>
        <Team side={sides.find((s) => s.id === x?.[0]) ?? away} />
        {head(man(x?.[1], 0), 0, "size-10 rounded-[4px]")}
        <b className="type-score gl-26 leading-none">{x?.[3] ?? total ?? "?"}</b>
      </span>
    );
  if (g === "td")
    return (
      <span className="relative block size-full" style={ground}>
        <span className="absolute inset-y-0 left-0 w-1/2">{head(man(x?.[0], 1), 1, "size-full")}</span>
        <b className="type-title gl-44 absolute inset-y-0 right-0 grid w-1/2 place-items-center leading-none">TD</b>
      </span>
    );
  const mine = x ? Number(x[0]) : null;
  return (
    <span className="grid size-full place-items-center" style={ground}>
      <span className="grid grid-cols-10 gap-px">
        {Array.from({ length: 60 }, (_, i) => (
          <i key={i} className={`block size-[7px] rounded-[1px] ${mine === i || (mine != null && mine > 59 && i === mine - 40) ? "bg-white" : [3, 14, 22, 37, 41, 58].includes(i) ? "bg-white/55" : "bg-white/20"}`} />
        ))}
      </span>
    </span>
  );
}
const ORDER: Along[] = ["few", "winner", "three", "td", "squares"];
/** Those there's something to pick for: the people come off ESPN's own page, the number off the book's, and either can be missing. */
const there = (men: Man[], facts: Facts | null) => ORDER.filter((g) => (facts?.sides.length === 2 ? g === "winner" || g === "squares" || (men.length >= 6 && (g !== "three" || facts.total != null)) : false));

export interface Playable {
  facts: Facts | null;
  men: Man[];
  picks: Picks | undefined;
  me: string | null;
  onPick: (g: Along, x: string[]) => void;
  /** What there's to know of each, for whoever wants it: whether it's up is theirs, and lasts the night. */
  numbers?: Numbers | null;
  chart?: { on: boolean; set: (on: boolean) => void };
}
/** One tile: its picture, its name, and how many are in. */
function Tile({ g, p, onOpen, wide = false }: { g: Along; p: Playable; onOpen: () => void; wide?: boolean }) {
  const mine = p.picks?.mine?.[g];
  const n = p.picks?.in[g] ?? 0;
  return (
    <button type="button" data-play-along={g} data-in={mine ? "" : undefined} onClick={onOpen} className={`nd-press relative overflow-hidden rounded-[4px] bg-[#141926] text-left focus-visible:outline-2 focus-visible:outline-white ${wide ? "w-full" : "w-[138px] flex-none"}`}>
      <span className="block h-[72px]">
        <Cover g={g} sides={p.facts?.sides ?? []} men={p.men} total={p.facts?.total} x={mine} />
      </span>
      {mine && (
        <span className="absolute right-1.5 top-1.5">
          <Tick />
        </span>
      )}
      <b className="type-caption block truncate px-2.5 pt-2 text-[18px] leading-none">{WHAT[g].name}</b>
      <span className="flex items-baseline gap-1 px-2.5 pb-2.5 pt-1.5 text-detail font-semibold text-white/75">
        {n > (mine ? 1 : 0) ? (
          <>
            <b className="type-num text-num-row leading-none text-white">{n}</b> in
          </>
        ) : (
          WHAT[g].line
        )}
      </span>
    </button>
  );
}
/** The row under the trivia, before it starts. */
export function AlongRow({ p }: { p: Playable }) {
  const [open, setOpen] = useState<Along | null>(null);
  const all = there(p.men, p.facts);
  const ready = all.join();
  // (Who there is to pick from comes a moment after the room does.)
  useEffect(() => {
    const g = askedAlong(ready.split(",") as Along[]);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- what the address asked for, once it's there to open
    if (g) setOpen(g);
  }, [ready]);
  if (!all.length) return null;
  return (
    <section data-along={all.length} className="mt-3">
      <h2 className="type-caption gl-22 mb-2 px-4 leading-none">Play along</h2>
      <div className="flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]">
        {all.map((g) => (
          <Tile key={g} g={g} p={p} onOpen={() => setOpen(g)} />
        ))}
      </div>
      <AlongSheet g={open} p={p} onClose={() => setOpen(null)} />
    </section>
  );
}
/** The same behind one line, where a friends' lobby hasn't the height. */
export function AlongLine({ p, className = "" }: { p: Playable; className?: string }) {
  const [list, setList] = useState(false);
  const [open, setOpen] = useState<Along | null>(null);
  const all = there(p.men, p.facts);
  if (!all.length) return null;
  const mine = all.filter((g) => p.picks?.mine?.[g]).length;
  return (
    <div data-along={all.length} className={className}>
      <button type="button" data-along-open onClick={() => setList(true)} className="nd-press flex h-11 w-full items-center gap-2.5 rounded-[3px] bg-[#06080c]/65 px-3 text-left text-row font-bold focus-visible:outline-2 focus-visible:outline-white">
        Play along
        <span className="ml-auto text-body-small font-semibold text-white/80">{mine ? `You’re in ${mine}` : "Fantasy Pick 3, squares and more"}</span>
        <ChevronDown className="size-4 flex-none -rotate-90" aria-hidden />
      </button>
      <Sheet open={list && !open} onClose={() => setList(false)} title="Play along" line={`In by ${startWord(LEAGUE)}. Everybody’s picks show then`}>
        <div className="grid grid-cols-2 gap-1.5">
          {all.map((g) => (
            <Tile key={g} g={g} p={p} wide onOpen={() => setOpen(g)} />
          ))}
        </div>
      </Sheet>
      <AlongSheet g={open} p={p} onClose={() => setOpen(null)} />
    </div>
  );
}

const others = (p: Playable, g: Along) => {
  const n = (p.picks?.in[g] ?? 0) - (p.picks?.mine?.[g] ? 1 : 0);
  return n ? `${n} other${n > 1 ? "s" : ""} in` : undefined;
};
function AlongSheet({ g, p, onClose }: { g: Along | null; p: Playable; onClose: () => void }) {
  if (!g || !p.facts) return null;
  const key = `${g}:${p.picks?.mine?.[g]?.join()}`;
  return g === "few" || g === "td" ? <Three key={key} g={g} p={p} onClose={onClose} /> : g === "winner" ? <Winner p={p} onClose={onClose} /> : g === "three" ? <ThreePicks key={key} p={p} onClose={onClose} /> : <Squares p={p} onClose={onClose} />;
}
/** One person you can pick, under their face: who they are, where they play, and what they make. */
function ManCard({ m, side, on, n, more, onTap }: { /** His last five, and how hard tonight's other side is on whoever plays there. */ more?: { five: [number, string][]; vs: number | null }; m: Man; side: Side; on: boolean; n: ReactNode; onTap: () => void }) {
  return (
    <button type="button" data-man={m.name} aria-pressed={on} onClick={onTap} className={`nd-press relative overflow-hidden rounded-[4px] text-left focus-visible:outline-2 focus-visible:outline-foreground ${on ? "chosen" : "bg-background"}`}>
      <Head id={m.id} name={m.name} side={side} className="h-[88px] w-full" />
      {on && (
        <span className="absolute right-1.5 top-1.5">
          <Tick />
        </span>
      )}
      <span className="block px-2 pb-2 pt-1.5">
        <b className="block truncate text-row font-bold leading-tight">{lastOf(m.name)}</b>
        <span className="mt-0.5 flex items-baseline text-detail font-semibold text-muted-foreground">
          {m.pos}
          <b className="type-num text-num-row ml-auto text-foreground">{n}</b>
        </span>
        {more && (
          <>
            <span className="mt-1.5 block">
              <LastFive five={more.five} />
            </span>
            {more.vs != null && (
              <span className="mt-1.5 flex items-baseline justify-between text-detail font-semibold text-muted-foreground">
                vs {m.pos}
                <b className="text-foreground">{nth(more.vs)}</b>
              </span>
            )}
          </>
        )}
      </span>
    </button>
  );
}
const Leave = ({ onClick }: { onClick: () => void }) => (
  <button type="button" data-along-out onClick={onClick} className="nd-press mt-3 h-11 w-full text-center text-row font-bold text-muted-foreground focus-visible:outline-2 focus-visible:outline-foreground">
    Take me out of it
  </button>
);
function Three({ g, p, onClose }: { g: "few" | "td"; p: Playable; onClose: () => void }) {
  const mine = p.picks?.mine?.[g];
  const [on, setOn] = useState<string[]>(mine ?? []);
  const chart = g === "few" && !!p.numbers && !!p.chart;
  const more = (m: Man) => {
    const x = p.numbers?.men[m.id];
    const other = p.facts!.sides[1 - m.side];
    return chart && p.chart!.on && x ? { five: x.five, vs: p.numbers!.teams[other.id]?.vs[m.pos] ?? null } : undefined;
  };
  const men = g === "td" ? [...p.men].sort((a, b) => b.tds - a.tds || (b.avg ?? 0) - (a.avg ?? 0)) : p.men;
  return (
    <Sheet
      open
      onClose={onClose}
      title={WHAT[g].name}
      line={WHAT[g].how}
      aside={chart && <ChartButton dark on={p.chart!.on} onClick={() => p.chart!.set(!p.chart!.on)} />}
      foot={<Bar data="along-in" title={mine ? "Change it" : "I’m in"} line={on.length < 3 ? `${3 - on.length} more to pick` : others(p, g)} disabled={on.length < 3 || on.join() === mine?.join()} onClick={() => (p.onPick(g, on), onClose())} />}
    >
      <p className="mb-2 text-right text-detail font-semibold text-muted-foreground">{chart && p.chart!.on ? "Points a game, the last five, and how hard the other side is: 1st is hardest" : g === "few" ? "Points a game" : "Touchdowns this season"}</p>
      <div data-men={men.length} className="grid grid-cols-3 gap-1.5">
        {men.map((m) => (
          <ManCard key={m.id} m={m} side={p.facts!.sides[m.side]} on={on.includes(m.id)} more={more(m)} n={g === "few" ? (m.avg?.toFixed(1) ?? "") : m.tds} onTap={() => setOn(on.includes(m.id) ? on.filter((x) => x !== m.id) : on.length < 3 ? [...on, m.id] : [...on.slice(1), m.id])} />
        ))}
      </div>
      {mine && <Leave onClick={() => (p.onPick(g, []), onClose())} />}
    </Sheet>
  );
}
function Two({ sides, on, onPick }: { sides: Side[]; on: string | null; onPick: (id: string) => void }) {
  return (
    <div className="grid grid-cols-2 gap-1.5">
      {sides.map((s) => (
        <button key={s.id} type="button" data-side={s.id} aria-pressed={on === s.id} onClick={() => onPick(s.id)} className="nd-press relative flex h-[84px] flex-col items-center justify-center gap-2 overflow-hidden rounded-[4px] focus-visible:outline-2 focus-visible:outline-foreground" style={{ background: teamField(s.color, on && on !== s.id ? "lost" : "lit") }}>
          <Team side={s} field={on && on !== s.id ? "lost" : "lit"} />
          <b className="type-caption text-[18px] leading-none">{s.short}</b>
          {on === s.id && (
            <span className="absolute right-1.5 top-1.5">
              <Tick />
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
function Winner({ p, onClose }: { p: Playable; onClose: () => void }) {
  const mine = p.picks?.mine?.winner?.[0] ?? null;
  return (
    <Sheet open onClose={onClose} title={WHAT.winner.name} line={others(p, "winner")}>
      <Two sides={p.facts!.sides} on={mine} onPick={(id) => (id !== mine && p.onPick("winner", [id]), window.setTimeout(onClose, 450))} />
      {mine && <Leave onClick={() => (p.onPick("winner", []), onClose())} />}
    </Sheet>
  );
}
function ThreePicks({ p, onClose }: { p: Playable; onClose: () => void }) {
  const mine = p.picks?.mine?.three;
  const [on, setOn] = useState<(string | null)[]>(mine?.slice(0, 3) ?? [null, null, null]);
  const [all, setAll] = useState(false);
  const total = p.facts!.total!;
  const put = (i: number, v: string) => setOn(on.map((x, k) => (k === i ? v : x)));
  const left = on.filter((x) => !x).length;
  const men = all ? p.men : [...p.men.slice(0, 6), ...p.men.filter((m) => m.id === on[1] && !p.men.slice(0, 6).includes(m))];
  return (
    <Sheet open onClose={onClose} title={WHAT.three.name} line={others(p, "three")} foot={<Bar data="along-in" title={mine ? "Change it" : "I’m in"} line={left ? `${left} more to pick` : "The most right wins"} disabled={left > 0 || on.join() === mine?.slice(0, 3).join()} onClick={() => (p.onPick("three", [...(on as string[]), String(total)]), onClose())} />}>
      <h3 className="mb-2 text-body font-bold">Who wins?</h3>
      <Two sides={p.facts!.sides} on={on[0]} onPick={(id) => put(0, id)} />
      <h3 className="mb-2 mt-5 text-body font-bold">The most fantasy points?</h3>
      <div className="grid grid-cols-3 gap-1.5">
        {men.map((m) => (
          <ManCard key={m.id} m={m} side={p.facts!.sides[m.side]} on={on[1] === m.id} n={m.avg?.toFixed(1) ?? ""} onTap={() => put(1, m.id)} />
        ))}
      </div>
      {!all && p.men.length > 6 && (
        <button type="button" data-all-men onClick={() => setAll(true)} className="nd-press mt-1.5 h-11 w-full rounded-[3px] bg-background text-row font-bold focus-visible:outline-2 focus-visible:outline-foreground">
          Everybody else
        </button>
      )}
      <h3 className="mb-2 mt-5 text-body font-bold">Points between them?</h3>
      <div className="grid grid-cols-2 gap-1.5">
        {(["over", "under"] as const).map((x) => (
          <button key={x} type="button" data-total={x} aria-pressed={on[2] === x} onClick={() => put(2, x)} className={`nd-press relative flex h-[60px] items-center justify-center gap-2 rounded-[4px] focus-visible:outline-2 focus-visible:outline-foreground ${on[2] === x ? "chosen" : "bg-background"}`}>
            <b className="type-caption text-[19px] leading-none">{x === "over" ? "Over" : "Under"}</b>
            <b className="type-num gl-22 leading-none">{total}</b>
            {on[2] === x && (
              <span className="absolute right-1.5 top-1.5">
                <Tick size={18} />
              </span>
            )}
          </button>
        ))}
      </div>
      {mine && <Leave onClick={() => (p.onPick("three", []), onClose())} />}
    </Sheet>
  );
}
/** The ten by ten: the home side down it, the visitors along it, and the numbers drawn once nobody can move. */
function Squares({ p, onClose }: { p: Playable; onClose: () => void }) {
  const [away, home] = p.facts!.sides;
  const mine = p.picks?.mine?.squares?.[0];
  const taken = p.picks?.squares ?? {};
  const full = Object.keys(taken).length >= 100 && !mine;
  return (
    <Sheet open onClose={onClose} title={WHAT.squares.name} line={WHAT.squares.how} foot={<Bar data="along-deal" title={mine ? "Deal me another" : "Deal me one"} line={full ? "Every square’s gone" : mine ? "Or tap one that’s free" : others(p, "squares")} tone={mine ? "glass" : "must"} disabled={full} onClick={() => p.onPick("squares", ["deal"])} />}>
      <SquaresGrid away={away} home={home} taken={taken} me={p.me} mine={mine ?? null} onTap={(i) => p.onPick("squares", [String(i)])} />
      {mine && <Leave onClick={() => (p.onPick("squares", []), onClose())} />}
    </Sheet>
  );
}
export function SquaresGrid({ away, home, taken, me, mine, seed, onTap }: { away: Side; home: Side; taken: Record<number, string>; me: string | null; mine: string | null; seed?: string; onTap?: (i: number) => void }) {
  const at = (i: number) => (seed ? numbersOf(seed, i) : null);
  return (
    <div data-squares={Object.keys(taken).length} className="grid grid-cols-[22px_1fr] gap-1">
      <span />
      <span className="block text-center text-detail font-bold" style={{ background: teamField(away.color, "rest") }}>
        {away.short}
      </span>
      <span className="grid place-items-center text-detail font-bold" style={{ background: teamField(home.color, "rest") }}>
        <span className="rotate-180 [writing-mode:vertical-rl]">{home.short}</span>
      </span>
      <span className={`grid gap-[2px] ${seed ? "grid-cols-[14px_repeat(10,minmax(0,1fr))]" : "grid-cols-10"}`}>
        {seed && <span />}
        {seed && Array.from({ length: 10 }, (_, i) => <b key={`t${i}`} className="type-num text-center text-detail leading-none">{at(i)!.away}</b>)}
        {Array.from({ length: 100 }, (_, i) => {
          const who = taken[i];
          const you = mine != null && Number(mine) === i;
          return [
            seed && i % 10 === 0 ? <b key={`s${i}`} className="type-num self-center text-detail leading-none">{at(i)!.home}</b> : null,
            <button key={i} type="button" data-square={i} disabled={!onTap || (!!who && !you)} aria-label={you ? "Yours" : who ? "Taken" : `Square ${i + 1}`} onClick={() => onTap?.(i)} className={`grid aspect-square place-items-center overflow-hidden rounded-[2px] focus-visible:outline-2 focus-visible:outline-foreground ${you ? "outline-2 outline-white" : ""} ${who ? "" : "bg-foreground/[.12]"}`}>
              {who && <Pet id={who === me ? "you" : who} size={26} />}
            </button>,
          ];
        })}
      </span>
    </div>
  );
}

// ---- once it's on, and at the end ----

const said = (c: Came): string => (c.g === "few" ? c.mine!.n.toFixed(1).replace(/\.0$/, "") : String(c.mine!.n));
/** Yours in each, with how it's going; at the final, how it went. One opens on the rest of it. */
export function AlongRows({ came, facts, men, seed, squares, me, names, title = true }: { came: Came[]; facts: Facts; men: Man[]; seed?: string; squares?: Record<number, string>; me: string | null; names: (id: string) => string; title?: boolean }) {
  const [open, setOpen] = useState<Along | null>(null);
  const mine = came.filter((c) => c.mine);
  if (!mine.length) return null;
  const nameOf = (id: string) => ((n) => (n ? lastOf(n) : (facts.sides.find((s) => s.id === id)?.short ?? "")))(men.find((m) => m.id === id)?.name ?? facts.people[id]?.name);
  return (
    <section data-along-rows={mine.length} className="mt-4">
      {title && <h3 className="mb-2 text-body font-bold">Playing along</h3>}
      <ul className="flex flex-col gap-1.5">
        {mine.map((c) => {
          const m = c.mine!;
          const right = c.parts[0]?.right;
          return (
            <li key={c.g} data-along-came={c.g} className="overflow-hidden rounded-[4px] bg-background">
              <button type="button" aria-expanded={open === c.g} onClick={() => setOpen(open === c.g ? null : c.g)} className="nd-press flex min-h-[60px] w-full items-center gap-3 p-2 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground">
                <span className="block h-11 w-16 flex-none overflow-hidden rounded-[3px]">
                  <span className="block h-[72px] w-[104px] origin-top-left scale-[.615]">
                    <Cover g={c.g} sides={facts.sides} men={men} total={facts.total} x={c.x} />
                  </span>
                </span>
                <b className="min-w-0 flex-1 text-row font-bold leading-tight">{WHAT[c.g].name}</b>
                {c.g === "winner" && c.done ? (
                  <span className="flex flex-none items-center gap-1.5 text-row font-bold">{right ? <>Right <Tick size={20} right /></> : "Not this time"}</span>
                ) : (
                  <span className="flex flex-none items-baseline gap-1.5 text-row font-bold">
                    {c.g !== "winner" && <b className="type-num gl-20 leading-none">{said(c)}</b>}
                    <span className="text-body-small font-semibold text-muted-foreground">{c.g === "winner" ? nameOf(c.x[0]) : m.place ? `${ordinal(m.place)} of ${c.of}` : `${c.of} in`}</span>
                  </span>
                )}
              </button>
              {open === c.g && (
                <div className="border-t border-border px-3 pb-3 pt-2.5">
                  {c.g === "squares" && seed ? (
                    <>
                      <p className="mb-2 text-row font-semibold">{((n) => `Yours: ${facts.sides[0].short} ending in ${n.away}, ${facts.sides[1].short} in ${n.home}`)(numbersOf(seed, Number(c.x[0])))}</p>
                      <SquaresGrid away={facts.sides[0]} home={facts.sides[1]} taken={squares ?? {}} me={me} mine={c.x[0]} seed={seed} />
                    </>
                  ) : (
                    <ul className="flex flex-col gap-1.5">
                      {c.parts.map((x, i) => (
                        <li key={i} className="flex items-center gap-2 text-row">
                          <span className="min-w-0 flex-1 truncate font-semibold">{x.id === "over" || x.id === "under" ? `${x.id === "over" ? "Over" : "Under"} ${x.n}` : nameOf(x.id)}</span>
                          {x.n != null && x.id !== "over" && x.id !== "under" && <b className="type-num text-num-row">{x.n}</b>}
                          {x.right === true ? <Tick size={18} right /> : x.right === false ? <span className="text-detail text-muted-foreground">Not this time</span> : null}
                        </li>
                      ))}
                    </ul>
                  )}
                  {c.of > 1 && c.g !== "winner" && (
                    <ol className="mt-3 border-t border-border pt-2">
                      {c.rows.slice(0, 5).map((r) => (
                        <li key={r.who} className="flex min-h-8 items-center gap-2.5 text-row">
                          <span className="type-num w-5 flex-none text-num-row text-muted-foreground">{r.place ?? ""}</span>
                          <Pet id={r.who === me ? "you" : r.who} size={22} />
                          <span className={`min-w-0 flex-1 truncate ${r.who === me ? "font-extrabold" : "font-semibold"}`}>{r.who === me ? "You" : names(r.who)}</span>
                          <b className="type-num text-num-row">{r.n}</b>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
