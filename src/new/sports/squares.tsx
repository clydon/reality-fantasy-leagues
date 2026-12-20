"use client";

// A squares game on its page (lane 6 of the game-type plan, S5: the `squares` module; docs/design-round/l6-p14-s5-shape.md). One card,
// the board: a lead line that answers the state ("Take your squares", "On Riley's square · 3–7", "You won the half · 1 point"), the
// pays as tiles (a quarter's end, the half, the final: the score's last digits then, whose square, its points), the grid (your squares
// lit with the white rule, each paid square its pay's tag, the square the score is on now ringed live) and who has what.
// Before kickoff the grid is the control: tap squares, one Take button, Undo after. The board and its digits are nobody's spoiler; a
// held game's pays and live square stay hidden as its score does (sports/scores.tsx useGameScore).
import { useState } from "react";
import { ArrowDown, ArrowRight, Eye } from "lucide-react";
import { sportOf } from "@/lib/sports";
import { cellOf } from "@/lib/sports/squares-view";
import type { SquaresPay } from "@/lib/game/sequence/squares";
import { takeSquares, useAfterSquares, useEpisodeGames, type GameView } from "../data";
import { toast } from "../ui/toast";
import { useLiveGame, useSides } from "./live-view";
import { TeamMark } from "./parts";
import { clockOf, dayOf, useGameScore } from "./scores";
import type { Side } from "./live-strip";

type View = NonNullable<GameView["squares"]>;
type Seat = { id: string; name: string; short: string; you: boolean; points: number };

const first = (name: string) => name.split(/\s+/)[0] ?? name;
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** A pay's tag ("Q1", "Half", "Q3", "Final") and its words ("the 1st quarter", "the half", "the final"), the sport's own period. */
function payNames(league: string): (at: SquaresPay["at"]) => { tag: string; words: string } {
  const p = (sportOf(league) as unknown as { periods?: { word?: string; regulation?: number } } | null)?.periods;
  const word = p?.word ?? "period";
  const reg = p?.regulation ?? 4;
  const nth = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;
  return (at) => {
    if (at === "final") return { tag: "Final", words: "the final" };
    if (at === "half" || (reg % 2 === 0 && at === reg / 2 && reg > 2)) return { tag: "Half", words: "the half" };
    return { tag: `${word[0].toUpperCase()}${at}`, words: `the ${nth(at)} ${word}` };
  };
}

/** Each seat's short name on the board: its first letter, two where two seats share one. */
function seatsOf(g: GameView): Map<string, Seat> {
  const rows = g.table.map((r) => ({ id: r.playerId, name: r.you ? "You" : first(r.name), you: r.you, points: r.total }));
  const firsts = new Map<string, number>();
  for (const r of rows) firsts.set(r.name[0]?.toUpperCase() ?? "?", (firsts.get(r.name[0]?.toUpperCase() ?? "?") ?? 0) + 1);
  return new Map(rows.map((r) => [r.id, { ...r, short: (firsts.get(r.name[0]?.toUpperCase() ?? "?") ?? 0) > 1 ? r.name.slice(0, 2) : r.name[0]?.toUpperCase() ?? "?" }]));
}

export function SquaresBoard({ g, seasonId, league }: { g: GameView; seasonId: string; league: string }) {
  const ev = useEpisodeGames(seasonId, g.squares?.episode ?? null).data?.games.find((x) => x.league === league) ?? null;
  if (!g.squares) return null;
  if (!ev) return <div aria-busy className="mx-4 mt-4 h-[460px] animate-pulse rounded-[8px] bg-card motion-reduce:animate-none" />;
  return <Board g={g} v={g.squares} seasonId={seasonId} league={league} ev={ev} />;
}

function Board({ g, v, seasonId, league, ev }: { g: GameView; v: View; seasonId: string; league: string; ev: { event: string } }) {
  const game = useLiveGame(league, ev.event);
  const sides = useSides(league, game);
  const at = game?.startsAt != null ? new Date(game.startsAt).toISOString() : null;
  const sc = useGameScore(game ? { id: ev.event, at, state: game.status, final: game.status === "post" } : null);
  const after = useAfterSquares();
  const [draft, setDraft] = useState<Set<number> | null>(null);
  const [saving, setSaving] = useState(false);
  const names = payNames(league);
  const seats = seatsOf(g);
  const me = g.playerId;
  // The sides: down the side the first's last digit (the engine's: ESPN's first, the home side), across the top the other's.
  const down: Side | null = sides.find((s) => s.id === v.rows) ?? sides.find((s) => s.home) ?? null;
  const across: Side | null = sides.find((s) => s.id === v.cols) ?? sides.find((s) => s !== down) ?? null;
  const held = sc.started && !sc.open;
  const live = !held && game?.status === "in";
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
    const score = game.situation?.status === "in" ? { ...st.score, ...game.situation.scores } : st.score;
    const s: [number, number] = [score[down.id] ?? 0, score[across.id] ?? 0];
    const cell = cellOf(v.digits, s[0], s[1]);
    now = { cell, score: s, seat: v.holders[cell] ?? null };
  }
  const pays = held ? [] : v.pays;
  // Each settled pay's square: its tag, green where it paid someone, muted where nobody had it.
  const paidTo = new Map<number, { tag: string; paid: boolean }>();
  for (const p of pays) {
    if (p.cell == null || (p.state !== "paid" && p.state !== "empty")) continue;
    const was = paidTo.get(p.cell);
    paidTo.set(p.cell, { tag: was ? `${was.tag}+` : names(p.at).tag, paid: (was?.paid ?? false) || p.state === "paid" });
  }
  const mineWon = pays.filter((p) => p.state === "paid" && p.seat === me);
  const settled = pays.filter((p) => p.state === "paid" || p.state === "empty" || p.state === "void");
  const nextPay = pays.find((p) => p.state === "waiting");
  const over = game?.status === "post" && !held;
  const kick = at ? `${dayOf(at)} ${clockOf(at)}` : null;
  const whose = (seat: string | null) => (!seat ? "an open square" : seat === me ? "your square" : `${seats.get(seat)?.name ?? "someone"}'s square`);
  const digits = (s: [number, number] | null) => (s ? `${s[0] % 10}–${s[1] % 10}` : "");

  // The lead: the one sentence that answers the state; the line under it, when.
  let lead: string;
  let when: string | null;
  if (v.open) {
    lead = picked.size ? `You have ${plural(picked.size, "square")}` : "Take your squares";
    when = kick ? `Locks at kickoff · ${kick}` : "Locks at kickoff";
  } else if (held) {
    lead = mine.size ? `Your ${plural(mine.size, "square")}` : "You have no squares";
    when = "Score hidden · the pays show with it";
  } else if (now) {
    lead = `On ${whose(now.seat)} · ${digits(now.score)}`;
    when = nextPay ? `Live · pays at ${names(nextPay.at).words}` : "Live";
  } else if (mineWon.length) {
    const pts = mineWon.reduce((t, p) => t + p.points, 0);
    lead = mineWon.length === 1 ? `You won ${names(mineWon[0].at).words} · ${plural(pts, "point")}` : `You won ${mineWon.length} pays · ${plural(pts, "point")}`;
    when = over ? "Final" : nextPay ? `Next pay at ${names(nextPay.at).words}` : null;
  } else if (settled.length) {
    lead = over ? "No pays for you" : "No pays for you yet";
    when = over ? "Final" : nextPay ? `Next pay at ${names(nextPay.at).words}` : null;
  } else {
    lead = mine.size ? `Your ${plural(mine.size, "square")}` : "You have no squares";
    when = v.digits ? `Digits drawn${kick && !game?.status?.match(/in|post/) ? ` · kickoff ${kick}` : ""}` : null;
  }

  const tap = (c: number) => {
    if (!v.open || saving || others(c)) return;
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
    .sort((a, b) => (held ? 0 : b.points - a.points) || b.held - a.held);
  const anyPaid = !held && settled.length > 0;

  return (
    <section data-squares={v.open ? "open" : held ? "held" : live ? "live" : over ? "final" : "locked"} className="mx-4 mt-4 rounded-[8px] bg-card px-3 pb-3 pt-3">
      <b className="block px-0.5 text-[18px] font-semibold leading-snug" data-squares-lead>
        {lead}
      </b>
      {when && (
        <p className="mt-0.5 inline-flex items-center gap-1.5 px-0.5 text-[13px] text-muted-foreground">
          {live && <i aria-hidden className="size-[7px] rounded-full bg-live" />}
          {held && <Eye aria-hidden className="size-3.5" />}
          {when}
        </p>
      )}

      {/* The pays: the game in its beats, yours under the white rule. Held: hidden, as the score is. */}
      {!v.open && v.digits && (
        <ol className="mt-3 grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${Math.min(v.pays.length, 5)}, minmax(0, 1fr))` }} data-squares-pays>
          {v.pays.map((p, i) => {
            const nm = names(p.at);
            const yours = !held && p.state === "paid" && p.seat === me;
            const paid = !held && p.state === "paid";
            const nobody = !held && (p.state === "empty" || p.state === "void");
            const next = !held && live && p === nextPay;
            return (
              <li
                key={i}
                data-pay={nm.tag}
                aria-label={held ? `${nm.tag}: hidden` : paid ? `${nm.tag}: ${digits(p.score as [number, number])}, ${whose(p.seat)}, ${plural(p.points, "point")}` : nobody ? `${nm.tag}: nobody's square, ${plural(p.points, "point")} unpaid` : `${nm.tag}: ${plural(p.points, "point")}, still to come`}
                className={`flex min-h-[64px] flex-col justify-between rounded-[4px] px-2 pb-1.5 pt-1 ${yours ? "border-t-2 border-foreground bg-foreground/[0.12]" : "border-t-2 border-transparent bg-secondary"}`}
              >
                <span className="flex items-center justify-between gap-1">
                  <span className="type-caption text-[13px] tracking-wide text-muted-foreground">{nm.tag}</span>
                  {next && <i aria-hidden className="size-[6px] rounded-full bg-live" />}
                </span>
                {held ? (
                  <Eye aria-hidden className="size-4 text-muted-foreground" />
                ) : paid || nobody ? (
                  <span className="flex items-baseline justify-between gap-1">
                    <b className="type-num text-[17px] leading-none">{p.score ? digits(p.score as [number, number]) : "–"}</b>
                    <span className={`truncate text-[13px] ${paid ? "font-semibold text-good" : "text-muted-foreground"}`}>{paid ? `+${p.points}` : "0"}</span>
                  </span>
                ) : (
                  <b className="type-num text-[17px] leading-none text-muted-foreground">–</b>
                )}
                <span className={`truncate text-[13px] leading-tight ${yours ? "font-semibold" : "text-muted-foreground"}`}>{held ? "Hidden" : paid ? (p.seat === me ? "You" : seats.get(p.seat ?? "")?.name ?? "") : nobody ? "No one" : `${plural(p.points, "pt")}`}</span>
              </li>
            );
          })}
        </ol>
      )}

      {/* Which side is which: a mark and an arrow each (the board's axes are the two scores' last digits). */}
      {across && down && (
        <p className="mt-3 flex items-center gap-3 px-0.5 text-[13px] text-muted-foreground" data-squares-axes>
          <span className="inline-flex items-center gap-1.5">
            <TeamMark abbr={down.abbr} color={down.color} size="xs" team={`team:${league}:${down.id}`} />
            {down.short}
            <ArrowDown aria-label="down the side" className="size-3.5" />
          </span>
          <span className="inline-flex items-center gap-1.5">
            <TeamMark abbr={across.abbr} color={across.color} size="xs" team={`team:${league}:${across.id}`} />
            {across.short}
            <ArrowRight aria-label="across the top" className="size-3.5" />
          </span>
        </p>
      )}
      {/* The grid: the second side's digits across the top, the first side's down the left. */}
      <div className="mt-2 grid gap-[2px]" style={{ gridTemplateColumns: `22px repeat(${v.grid}, minmax(0, 1fr))` }} data-squares-grid role="grid" aria-label={`The board: ${across?.short ?? "the away side"} across the top, ${down?.short ?? "the home side"} down the side`}>
        <div aria-hidden />
        {Array.from({ length: v.grid }, (_, i) => (
          <div key={`c${i}`} role="columnheader" className="type-num grid h-6 place-items-center text-[14px] text-muted-foreground" aria-label={`${across?.short ?? "Top"} ${v.digits ? v.digits.cols[i].join(" or ") : "not drawn yet"}`}>
            {v.digits ? v.digits.cols[i].join("") : "?"}
          </div>
        ))}
        {Array.from({ length: v.grid }, (_, r) => (
          <Row key={`r${r}`}>
            <div role="rowheader" className="type-num grid place-items-center text-[14px] text-muted-foreground" aria-label={`${down?.short ?? "Side"} ${v.digits ? v.digits.rows[r].join(" or ") : "not drawn yet"}`}>
              {v.digits ? v.digits.rows[r].join("") : "?"}
            </div>
            {Array.from({ length: v.grid }, (_, k) => {
              const c = r * v.grid + k;
              const theirs = others(c);
              const yours = picked.has(c);
              const tag = paidTo.get(c);
              const ring = now?.cell === c;
              const who = yours ? "yours" : theirs ? `${seats.get(theirs)?.name ?? "someone"}'s` : "open";
              return (
                <button
                  key={c}
                  type="button"
                  role="gridcell"
                  data-cell={c}
                  data-mine={yours || undefined}
                  disabled={!v.open || !!theirs || saving}
                  aria-selected={yours}
                  aria-label={`${v.digits ? `${down?.short ?? ""} ${v.digits.rows[r].join(" or ")}, ${across?.short ?? ""} ${v.digits.cols[k].join(" or ")}` : `Row ${r + 1}, column ${k + 1}`}: ${who}${tag ? (tag.paid ? `, won ${tag.tag}` : `, ${tag.tag}'s square, nobody's`) : ""}`}
                  onClick={() => tap(c)}
                  className={`relative grid aspect-square min-w-0 place-items-center rounded-[3px] text-[12px] leading-none transition-colors duration-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-foreground disabled:cursor-default ${
                    tag?.paid ? "bg-good/25 font-bold text-good" : tag ? "bg-background font-semibold text-muted-foreground shadow-[inset_0_0_0_1px_var(--color-edge)]" : yours ? "bg-foreground/[0.18] font-bold text-foreground shadow-[inset_0_0_0_1.5px_var(--color-foreground)]" : theirs ? "bg-foreground/[0.06] text-muted-foreground" : "bg-background"
                  } ${ring ? "outline-2 outline-offset-0 outline-live" : ""} ${v.open && !theirs ? "nd-press cursor-pointer" : ""}`}
                >
                  {tag?.tag ?? (yours ? seats.get(me)?.short ?? "Y" : theirs ? seats.get(theirs)?.short : "")}
                </button>
              );
            })}
          </Row>
        ))}
      </div>

      {v.open && (
        <div className="mt-3 flex items-center justify-between gap-3" data-squares-take>
          <span className="text-[13px] text-muted-foreground">{`${plural(open, "square")} open${v.each != null ? ` · ${v.each} each at most` : ""}`}</span>
          <button
            type="button"
            disabled={!changed || saving}
            onClick={() => void save()}
            className={`nd-press inline-flex h-11 flex-none items-center rounded-[4px] px-4 text-[15px] font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground ${changed ? "bg-chyron text-chyron-foreground" : "bg-secondary text-muted-foreground"}`}
          >
            {saving ? "Saving…" : !changed ? (picked.size ? "Tap to change" : "Tap squares to take") : draft && draft.size === 0 ? "Give them back" : `Take ${plural(draft?.size ?? 0, "square")}`}
          </button>
        </div>
      )}

      {/* Who has what: the squares game's standings (points once anything's paid; held, their squares only). */}
      <ul className="mt-3 divide-y divide-border/60" data-squares-people>
        {people.map((s) => (
          <li key={s.id} className="flex items-center gap-2.5 py-2 text-[15px]">
            <span className={`grid size-6 flex-none place-items-center rounded-[3px] text-[12px] font-bold ${s.you ? "bg-foreground/[0.18] shadow-[inset_0_0_0_1.5px_var(--color-foreground)]" : "bg-foreground/[0.06] text-muted-foreground"}`} aria-hidden>
              {s.short}
            </span>
            <span className={`min-w-0 flex-1 truncate ${s.you ? "font-semibold" : ""}`}>{s.name}</span>
            <span className="text-[13px] text-muted-foreground">{plural(s.held, "square")}</span>
            {anyPaid && <b className="type-num w-10 text-right text-[17px] leading-none">{s.points}</b>}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** A row of the grid: its cells sit in the grid's own columns. */
function Row({ children }: { children: React.ReactNode }) {
  return <div className="contents">{children}</div>;
}
