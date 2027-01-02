"use client";

// A squares game on its page (lane 6 of the game-type plan, S5: the `squares` module; docs/design-round/l6-p14-s5-shape.md). One card,
// the board: a lead line that answers the state ("Take your squares", "On Riley's square · 3–7", "You won the half · 1 point"), the
// pays as tiles (a quarter's end, the half, the final: the score's last digits then, whose square, its points), the grid (your squares
// lit with the white rule, each paid square its pay's tag, the square the score is on now ringed live) and who has what.
// Before the start the grid is the control: tap squares, one Take button, Undo after. The board and its digits are nobody's spoiler; a
// held game's pays and live square stay hidden as its score does (sports/scores.tsx useGameScore).
import { useState } from "react";
import { ArrowDown, ArrowRight, EyeOff } from "lucide-react";
import { cellOf, cellSays, payNames, squaresLead, squaresLeader } from "@/lib/sports/squares-view";
import { startWord } from "@/lib/sports/make-game";
import type { SquaresPay } from "@/lib/game/sequence/squares";
import { FitLine } from "../ui/fit-line";
import { takeSquares, useAfterSquares, useEpisodeGames, type GameView } from "../data";
import { toast } from "../ui/toast";
import { useLiveGame, useSides } from "./live-game";
import { TeamMark } from "./parts";
import { Faces } from "../ui/bars";
import { LookProvider, PersonFill, PersonTile, usePeopleLook } from "../show/people-look";
import { clockOf, dayOf, useGameScore } from "./scores";
import type { Side } from "./live-strip";
import { BusyBits, useAction } from "../ui/busy";

type View = NonNullable<GameView["squares"]>;
/** `face`: whose face the seat wears (its account, else the seat: BACKLOG 600); `real`: its first name, for its letter. */
type Seat = { id: string; name: string; short: string; you: boolean; points: number; face: string; real: string };

const first = (name: string) => name.split(/\s+/)[0] ?? name;
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Each seat's short name on the board: its first letter, two where two seats share one. */
function seatsOf(g: GameView, totals?: Record<string, number>): Map<string, Seat> {
  // Your own squares carry your initial too (the white rule says they're yours); "You" is the name beside it. `totals`: the points at
  // your own moment (the watch along's door behind live: lane 6 part 32), else the table's.
  const rows = g.table.map((r) => ({ id: r.playerId, face: r.userId ?? r.playerId, real: first(r.name), name: r.you ? "You" : first(r.name), you: r.you, points: totals ? (totals[r.playerId] ?? 0) : r.total }));
  const key = (r: { real: string }) => r.real[0]?.toUpperCase() ?? "?";
  const firsts = new Map<string, number>();
  for (const r of rows) firsts.set(key(r), (firsts.get(key(r)) ?? 0) + 1);
  return new Map(rows.map((r) => [r.id, { ...r, short: (firsts.get(key(r)) ?? 0) > 1 ? r.real.slice(0, 2) : key(r) }]));
}

/** The board at your own moment (the watch along behind live: watch-yours.ts squaresMoment): its pays, the points they make and the
 *  score you've reached, in place of the account's hold and the live score (lane 6 part 32, the NFL live test's bug 3). */
export type SquaresMomentIn = { pays: SquaresPay[]; totals: Record<string, number>; score: Record<string, number>; started: boolean; over: boolean };

/** The board. `inset`: inside a card of its own (the watch along's door, lane 6 part 30: the grid with the period's winner, never the
 *  table of four at 0), so no card or margin of its own. `moment`: read at your own moment. */
export function SquaresBoard({ g, seasonId, league, inset = false, moment = null }: { g: GameView; seasonId: string; league: string; inset?: boolean; moment?: SquaresMomentIn | null }) {
  const ev = useEpisodeGames(seasonId, g.squares?.episode ?? null).data?.games.find((x) => x.league === league) ?? null;
  if (!g.squares) return null;
  if (!ev) return <div aria-busy className={`${inset ? "mt-2 bg-secondary/60" : "mx-4 mt-4 bg-card"} h-[460px] animate-pulse rounded-[8px] motion-reduce:animate-none`} />;
  return <Board g={g} v={g.squares} seasonId={seasonId} league={league} ev={ev} inset={inset} moment={moment} />;
}

function Board({ g, v, seasonId, league, ev, inset, moment }: { g: GameView; v: View; seasonId: string; league: string; ev: { event: string }; inset: boolean; moment: SquaresMomentIn | null }) {
  const game = useLiveGame(league, ev.event);
  const sides = useSides(league, game);
  const at = game?.startsAt != null ? new Date(game.startsAt).toISOString() : null;
  const sc = useGameScore(game ? { id: ev.event, league, at, state: game.status, final: game.status === "post" } : null);
  const after = useAfterSquares();
  const [draft, setDraft] = useState<Set<number> | null>(null);
  const [saving, setSaving] = useState(false);
  // Take: a waited write (busy buttons, ui/busy.tsx).
  const taking = useAction();
  const names = payNames(league);
  const seats = seatsOf(g, moment?.totals);
  // Everyone's face on their colour, one each on the board (BACKLOG 600: "it makes user's squares more identifiable").
  const look = usePeopleLook([...seats.values()].map((s) => ({ id: s.face, name: s.real })));
  const me = g.playerId;
  // The sides: down the side the first's last digit (the engine's: ESPN's first, the home side), across the top the other's.
  const down: Side | null = sides.find((s) => s.id === v.rows) ?? sides.find((s) => s.home) ?? null;
  const across: Side | null = sides.find((s) => s.id === v.cols) ?? sides.find((s) => s !== down) ?? null;
  const held = !moment && sc.started && !sc.open;
  const live = moment ? moment.started && !moment.over : !held && game?.status === "in";
  const n = v.grid * v.grid;
  const mine = new Set(v.mine);
  const picked = draft ?? mine;
  const changed = draft !== null && (draft.size !== mine.size || [...draft].some((c) => !mine.has(c)));
  const others = (c: number) => (v.holders[c] && v.holders[c] !== me ? v.holders[c] : null);
  const open = Array.from({ length: n }, (_, c) => c).filter((c) => !others(c) && !picked.has(c)).length;

  // The score now (live, shown): the scoreboard's while it's on, as the game's card says it.
  let now: { cell: number; score: [number, number]; seat: string | null } | null = null;
  if (live && game && v.digits && down && across) {
    const st = game.stateAt(Infinity);
    const score = moment ? moment.score : game.situation?.status === "in" ? { ...st.score, ...game.situation.scores } : st.score;
    const s: [number, number] = [score[down.id] ?? 0, score[across.id] ?? 0];
    const cell = cellOf(v.digits, s[0], s[1]);
    now = { cell, score: s, seat: v.holders[cell] ?? null };
  }
  const pays = moment ? moment.pays : held ? [] : v.pays;
  const tiles = moment ? moment.pays : v.pays;
  // Each settled pay's square: its tag, green where it paid someone, muted where nobody had it.
  const paidTo = new Map<number, { tag: string; paid: boolean }>();
  for (const p of pays) {
    if (p.cell == null || (p.state !== "paid" && p.state !== "empty")) continue;
    const was = paidTo.get(p.cell);
    paidTo.set(p.cell, { tag: was ? `${was.tag}+` : names(p.at).tag, paid: (was?.paid ?? false) || p.state === "paid" });
  }
  const settled = pays.filter((p) => p.state === "paid" || p.state === "empty" || p.state === "void");
  const over = moment ? moment.over : game?.status === "post" && !held;
  const nextPay = pays.find((p) => p.state === "waiting");
  // "Open" is a square you can take before the lock; after it, a square nobody holds is nobody's (part 15's check).
  const whose = (seat: string | null) => (!seat ? "nobody’s square" : seat === me ? "your square" : `${seats.get(seat)?.name ?? "someone"}’s square`);
  // A pair of digits in the scoreboard's order, the away side first (across the top), then the home side (down the side).
  const digits = (s: [number, number] | null) => (s ? `${s[1] % 10}–${s[0] % 10}` : "");
  const kick = at ? `${dayOf(at)} ${clockOf(at)}` : null;

  // Over and shown: the score people talk about, under the lead (the board comes first, so the scoreboard is a screen down).
  const fin = over && game && down && across ? (moment ? moment.score : game.stateAt(Infinity).score) : null;
  const finalLine = fin ? `Final · ${across!.short} ${fin[across!.id] ?? 0}, ${down!.short} ${fin[down!.id] ?? 0}` : null;
  // The lead: the one sentence that answers the state; the line under it, when (squares-view.ts, the watch along's row says the same),
  // in the sport's start word (the live test's fix: "Locks at tip-off", "Digits drawn · tip-off").
  const leader = squaresLeader([...seats.values()]);
  const { lead, when } = squaresLead({ v: moment ? { ...v, pays: moment.pays } : v, me, picked: picked.size, held, now, over, begun: moment ? moment.started : !!game?.status?.match(/in|post/), seatName: (s) => seats.get(s)?.name ?? "someone", leader, names, kick, finalLine, start: startWord(league) });

  const tap = (c: number) => {
    const theirs = others(c);
    // Someone else's, or locked: every tap still answers (human guards), whose it is and why it can't change (the NBA live test).
    const said = cellSays({ open: v.open, yours: picked.has(c), holder: theirs ? (seats.get(theirs)?.name ?? "Someone") : null, start: startWord(league) }).tap;
    if (said) return void toast.quiet(said);
    if (saving) return;
    const next = new Set(picked);
    if (next.has(c)) next.delete(c);
    else if (v.each != null && next.size >= v.each) return void toast.quiet(`Take ${v.each} at most`);
    else next.add(c);
    setDraft(next);
  };
  const save = async () => {
    if (!changed || saving || !draft) return;
    const was = [...mine];
    const cells = [...draft].sort((a, b) => a - b);
    setSaving(true);
    try {
      await takeSquares(g.leagueId, me, cells);
      await after(seasonId);
      setDraft(null);
      toast(cells.length ? `You have ${plural(cells.length, "square")}` : "Squares given back", {
        undo: () => void takeSquares(g.leagueId, me, was).then(() => after(seasonId), (e: Error) => toast.quiet(e.message)),
      });
    } catch (e) {
      // Taken meanwhile: the board reads again so the square shows as theirs.
      toast.quiet((e as Error).message);
      await after(seasonId);
    } finally {
      setSaving(false);
    }
  };

  const people = [...seats.values()]
    .map((s) => ({ ...s, held: v.open && s.id === me ? picked.size : Object.values(v.holders).filter((h) => h === s.id).length }))
    .sort((a, b) => (v.open ? Number(b.you) - Number(a.you) : 0) || (held ? 0 : b.points - a.points) || b.held - a.held);
  const anyPaid = !held && settled.length > 0;

  return (
    <LookProvider look={look}>
    <section data-squares={v.open ? "open" : held ? "held" : live ? "live" : over ? "final" : "locked"} className={inset ? "relative mt-2" : "mx-4 mt-4 rounded-[8px] bg-card px-3 pb-3 pt-3"}>
      <b className="block px-0.5 text-[18px] font-semibold leading-snug" data-squares-lead>
        {lead}
      </b>
      {when && (
        <p className="mt-0.5 inline-flex items-center gap-1.5 px-0.5 text-detail text-muted-foreground">
          {live && <i aria-hidden className="size-[7px] rounded-full bg-live" />}
          {held && <EyeOff aria-hidden className="size-3.5" />}
          {when}
        </p>
      )}

      {/* The pays: the game in its beats, yours under the white rule. Held: hidden, as the score is. */}
      {/* At your own moment (lane 6 part 32), the moment's pays; else the view's (held: each its points, the rest hidden). */}
      {tiles.length > 0 && (
        <ol className="mt-3 grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${Math.min(tiles.length, 5)}, minmax(0, 1fr))` }} data-squares-pays>
          {tiles.map((p, i) => {
            const nm = names(p.at);
            const yours = !held && p.state === "paid" && p.seat === me;
            const paid = !held && p.state === "paid";
            const nobody = !held && (p.state === "empty" || p.state === "void");
            const next = !held && live && p === nextPay;
            return (
              <li
                key={i}
                data-pay={nm.tag}
                aria-label={held ? `${nm.tag}: ${plural(p.points, "point")}, shown with the score` : paid ? `${nm.tag}: ${digits(p.score as [number, number])}, ${whose(p.seat)}, ${plural(p.points, "point")}` : nobody ? `${nm.tag}: nobody's square, ${plural(p.points, "point")} unpaid` : `${nm.tag}: ${plural(p.points, "point")}, still to come`}
                className={`flex min-h-[64px] flex-col justify-between rounded-b-[4px] px-2 pb-1.5 pt-1 ${yours ? "border-t-2 border-foreground bg-foreground/[0.12]" : "border-t-2 border-transparent bg-secondary"}`}
              >
                <span className="flex items-center justify-between gap-1">
                  <span className="type-label text-muted-foreground">{nm.tag}</span>
                  {next && <i aria-hidden className="size-[6px] rounded-full bg-live" />}
                </span>
                {paid || nobody ? (
                  <span className="flex items-baseline justify-between gap-1">
                    <b className="type-num text-num-row leading-none">{p.score ? digits(p.score as [number, number]) : "–"}</b>
                    {paid && <span className="truncate text-detail font-semibold text-good">{`+${p.points}`}</span>}
                  </span>
                ) : (
                  <b className="type-num text-num-row leading-none text-muted-foreground">–</b>
                )}
                <span className={`min-w-0 leading-tight ${yours ? "font-semibold" : "text-muted-foreground"}`}>
                  <FitLine sizes={[13, 12, 11, 10]}>{paid ? (p.seat === me ? "You" : seats.get(p.seat ?? "")?.name ?? "") : nobody ? "Nobody's" : plural(p.points, "point")}</FitLine>
                </span>
              </li>
            );
          })}
        </ol>
      )}

      {/* Which side is which: a mark and an arrow each (the board's axes are the two scores' last digits). */}
      {across && down && (
        <p className="mt-3 flex items-center gap-3 px-0.5 text-detail text-muted-foreground" data-squares-axes>
          <span className="inline-flex items-center gap-1.5">
            <TeamMark abbr={across.abbr} color={across.color} alt={across.alt} size="xs" team={`team:${league}:${across.id}`} />
            {across.short}
            <ArrowRight aria-label="across the top" className="size-3.5" />
          </span>
          <span className="inline-flex items-center gap-1.5">
            <TeamMark abbr={down.abbr} color={down.color} alt={down.alt} size="xs" team={`team:${league}:${down.id}`} />
            {down.short}
            <ArrowDown aria-label="down the side" className="size-3.5" />
          </span>
          {/* What the pays' numbers are (a cold read took "7–0" for the score at the half). */}
          <span className="ml-auto">Last digits</span>
        </p>
      )}
      {/* The grid: the second side's digits across the top, the first side's down the left. */}
      <div className="mt-2 grid gap-[2px]" style={{ gridTemplateColumns: `22px repeat(${v.grid}, minmax(0, 1fr))` }} data-squares-grid role="grid" aria-label={`The board: ${across?.short ?? "the away side"} across the top, ${down?.short ?? "the home side"} down the side`}>
        <div aria-hidden />
        {v.digits ? (
          Array.from({ length: v.grid }, (_, i) => (
            <div key={`c${i}`} role="columnheader" className="type-num grid h-6 place-items-center text-num-row text-muted-foreground" aria-label={`${across?.short ?? "Top"} ${v.digits!.cols[i].join(" or ")}`}>
              {v.digits!.cols[i].join("")}
            </div>
          ))
        ) : (
          <div role="columnheader" className="grid h-6 items-center text-detail text-muted-foreground" style={{ gridColumn: `span ${v.grid}` }}>
            {`Digits drawn at ${startWord(league)}`}
          </div>
        )}
        {Array.from({ length: v.grid }, (_, r) => (
          <Row key={`r${r}`}>
            <div role="rowheader" className="type-num grid place-items-center text-num-row text-muted-foreground" aria-label={`${down?.short ?? "Side"} ${v.digits ? v.digits.rows[r].join(" or ") : "not drawn yet"}`}>
              {v.digits ? v.digits.rows[r].join("") : ""}
            </div>
            {Array.from({ length: v.grid }, (_, k) => {
              const c = r * v.grid + k;
              const theirs = others(c);
              const yours = picked.has(c);
              const tag = paidTo.get(c);
              const ring = now?.cell === c;
              const { who } = cellSays({ open: v.open, yours, holder: theirs ? (seats.get(theirs)?.name ?? "someone") : null, start: startWord(league) });
              // Whose face fills it: the holder's, unless it's a pay nobody had (its tag says the pay).
              const face = (yours ? seats.get(me ?? "") : theirs ? seats.get(theirs) : null) ?? null;
              const drawn = face && !(tag && !tag.paid) ? face : null;
              return (
                <button
                  key={c}
                  type="button"
                  role="gridcell"
                  data-cell={c}
                  data-mine={yours || undefined}
                  data-taken={theirs ? "" : undefined}
                  aria-selected={yours}
                  aria-label={`${v.digits ? `${down?.short ?? ""} ${v.digits.rows[r].join(" or ")}, ${across?.short ?? ""} ${v.digits.cols[k].join(" or ")}` : `Row ${r + 1}, column ${k + 1}`}: ${who}${tag ? (tag.paid ? `, won ${tag.tag}` : `, ${tag.tag}'s square, nobody's`) : ""}`}
                  onClick={() => tap(c)}
                  className={`relative grid aspect-square min-w-0 place-items-center overflow-hidden rounded-[3px] text-[12px] leading-none transition-colors duration-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-foreground disabled:cursor-default ${
                    drawn
                      ? // A face fills it; the live square and a paid one ring it (outlines paint over the face), yours keeps its white rule.
                        `${v.open ? "nd-press cursor-pointer" : ""} ${ring ? "outline-[2.5px] -outline-offset-[2.5px] outline-live" : tag?.paid ? "outline-[2.5px] -outline-offset-[2.5px] outline-good" : ""}`
                      : ring ? "bg-live/30 font-bold text-foreground outline-[2.5px] -outline-offset-[2.5px] outline-live" : tag?.paid ? `bg-good/30 font-bold text-good ${yours ? "shadow-[inset_0_0_0_1.5px_var(--color-foreground)]" : ""}` : tag ? "bg-background text-[10px] font-semibold text-muted-foreground" : yours ? "bg-foreground/[0.18] font-bold text-foreground shadow-[inset_0_0_0_1.5px_var(--color-foreground)]" : theirs ? "bg-background text-muted-foreground" : v.open ? "nd-press cursor-pointer bg-foreground/[0.11]" : "bg-background"
                  }`}
                >
                  {/* A paid square keeps whose it was (the tiles say which pay); nobody's says its pay. */}
                  {drawn ? (
                    <>
                      <PersonFill id={drawn.face} name={drawn.real} />
                      {yours && <i aria-hidden className="absolute inset-0 rounded-[3px] shadow-[inset_0_0_0_2px_var(--color-foreground)]" />}
                    </>
                  ) : tag && !tag.paid ? (
                    tag.tag
                  ) : (
                    ""
                  )}
                </button>
              );
            })}
          </Row>
        ))}
      </div>

      {v.open && (
        <div className="mt-3 flex items-center justify-between gap-3" data-squares-take>
          <span className="text-detail text-muted-foreground">{`${plural(open, "square")} open${v.each != null ? ` · ${v.each} each at most` : ""}`}</span>
          {changed ? (
            <button
              type="button"
              data-squares-go
              data-busy={taking.state === "busy" || undefined}
              aria-busy={taking.state === "busy" || undefined}
              disabled={saving && taking.state === "idle"}
              onClick={() => void taking.run(save)}
              className={`nd-press relative inline-flex h-11 flex-none items-center rounded-[4px] bg-chyron px-4 text-row font-bold text-chyron-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground ${taking.state !== "idle" ? "nd-held" : ""}`}
            >
              <BusyBits state={taking.state} id={taking.id} />
              <span className="relative">{draft && draft.size === 0 ? "Give them back" : `Take ${plural(draft?.size ?? 0, "square")}`}</span>
            </button>
          ) : (
            <span className="text-detail text-muted-foreground">{picked.size ? "Tap one to change" : "Tap the open ones"}</span>
          )}
        </div>
      )}

      {/* Who has what: the squares game's standings (points once anything's paid; held, their squares only). */}
      {anyPaid && <p className="mt-3 text-right text-detail text-muted-foreground">Points</p>}
      <ul className={`${anyPaid ? "mt-0.5" : "mt-3"} divide-y divide-border/60`} data-squares-people>
        {people.map((s) => (
          <li key={s.id} className="flex items-center gap-2.5 py-2 text-row">
            <PersonTile id={s.face} name={s.real} size={24} you={s.you} />
            <span className={`min-w-0 flex-1 truncate ${s.you ? "font-semibold" : ""}`}>{s.name}</span>
            <span className="text-detail text-muted-foreground">{now?.seat === s.id ? <b className="font-semibold text-live">On the score now · </b> : null}{plural(s.held, "square")}</span>
            {anyPaid && <b className="type-num w-10 text-right text-num-row leading-none">{s.points}</b>}
          </li>
        ))}
      </ul>
    </section>
    </LookProvider>
  );
}

/** A row of the grid: its cells sit in the grid's own columns. */
function Row({ children }: { children: React.ReactNode }) {
  return <div className="contents">{children}</div>;
}

/** The plate's rule for squares in the few words every game's plate says (the main session's note on part 14: the board under it shows
 *  the rest): "Take squares · the score's last digits win"; dealt, "Squares dealt · ...". */
export function squaresRule(v: View): string {
  return `${v.take === "deal" ? "Squares dealt" : "Take squares"} · the score's last digits win`;
}

/** The plate over a squares page: who's playing, faces in one small row and the count (no opponent, so not head to head's big
 *  YOU block; the board's lead under it says how it stands, so the plate never says "nothing counted yet"). */
export function SquaresPlate({ g }: { g: GameView }) {
  const marks = [...g.table].sort((a, b) => Number(b.you) - Number(a.you)).map((r) => ({ userId: r.userId ?? r.playerId, name: r.name, you: r.you }));
  return (
    <div className="mx-4 mt-3 flex items-center gap-2.5" data-squares-plate>
      <Faces marks={marks} size={26} max={6} />
      <span className="text-row text-muted-foreground">{`${g.players} playing`}</span>
    </div>
  );
}
