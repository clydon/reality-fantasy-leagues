"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown } from "lucide-react";
import type { GameView } from "@/lib/game/game-view";
import { chipsFor } from "@/lib/sports/leaders";
import { exactOf, type TableCol, type TableRow } from "@/lib/stats/table";
import { fullWords } from "@/lib/stats/words";
import { useSeasonStats } from "../data";
import { Face } from "../show/parts";
import { FreePlate, Plates } from "../show/people-look";
import { FitName } from "../ui/fit-line";

export { fullWords };

// The stats table, redesigned (docs/design-round/stats-table.md, chosen 2026-12-01; the mock's table3, toolbar, spanPanel): one part in
// every show home (a game's Castaways tab, a pick's and a question's Stats side, a lineup's Stats side, the show's Cast tab). Sports keep
// today's (stats-table.tsx) until the user's word.
//
// One toolbar, three questions in order: what's counted (chips: inside a game that scores castaways, its own Points first, then the
// show's parts in its words), who's listed (one segmented control: Still in · Everyone, Still in · Free · Everyone in an exclusive draft,
// Your team · Everyone in a lineup), and when (the span, a button reading its own value, filled with a reset once narrowed, opening a
// panel in place: presets, the season's turning points, a stop per watched episode; never past your mark). A caption names the sorted
// number in full with its direction. Rows: rank, face and name (and, inside a game with teams, the player nameplates: who has them) as
// one button that opens the castaway, the sorted number over a true bar from its column's edge, neighbours small (scrolling sideways
// past what fits, the name pinned), and a 44 px ring where the row can be picked; rows that can't be picked dimmed with the reason, the
// pickable first at a tie. Out castaways stay ranked in place under Everyone, dimmed, "Out Ep 6". Changing any of it changes the view in
// place: never a new screen, never a Back step.

export type Who = "in" | "all" | "free" | "team";
export type Span = [number, number] | null;

export interface StatPick {
  /** A row this pick can take (by the game's castaway id, or the row's name where there's no game). */
  can: (id: string) => boolean;
  /** Why a row can't ("Used Ep 2", "Not on your team"), shown under its name. */
  why: (id: string) => string | null;
  chosen: string[];
  /** The ring's word: Pick, Answer, Start. */
  verb: string;
  onToggle: (id: string) => void;
  /** The rings say the order they were tapped in ("1st", "2nd": a waiver claim's first choice, then backups). */
  order?: boolean;
}

/** What a table counts, read as one column: a sum of the row's stats, or (the Points chip) the game's own points over the span. */
interface Col {
  id: string;
  short: string;
  /** Its head in full words where the label less the chip's words wouldn't read (the Points chip's own). */
  head?: string;
  label: string;
  digits: number;
  better: "higher" | "lower";
  per?: unknown;
  get: (r: Row) => number | null;
  /** The cell in words ("Ep 3") where a bare number wouldn't read. */
  text?: (v: number) => string;
  /** Your open pick's row: in the ink, with the yours rule under it. */
  mine?: (r: Row) => boolean;
}
interface Chip {
  key: string;
  label: string;
  cols: Col[];
}
interface Row {
  r: TableRow;
  /** The game's castaway id (null outside a game, or a name the game doesn't have). */
  id: string | null;
  key: string;
  out: boolean;
}

const fmt = (c: Col, v: number | null) => (v == null ? "–" : v.toLocaleString("en-US", { minimumFractionDigits: c.digits, maximumFractionDigits: c.digits }).replace(/^-/, "−"));
/** A show's amounts with no part of one anywhere say none ("15,000" and "0", never "15,000.0" and "0.0"). */
const wholeOr = (c: TableCol, rows: TableRow[]) => (c.per || rows.some((r) => !Number.isInteger(exactOf(c, r) ?? 0)) ? c.digits : 0);
export const rangeWords = (a: number, b: number) => (a === b ? `Ep ${a}` : `Ep ${a}–${b}`);

/** The presets: the season so far, the last few, the last episode, then the season's turning points (latest first). */
export function presetsOf(seen: number, turns: { label: string; from: number }[]): [string, number, number][] {
  const base: [string, number, number][] = [
    ["Season so far", 1, seen],
    ["Last 5", seen - 4, seen],
    ["Last 3", seen - 2, seen],
    ["Last episode", seen, seen],
  ];
  const out = base.filter(([w, a]) => w === "Season so far" || w === "Last episode" || a > 1);
  for (const t of turns) if (t.from > 1 && t.from <= seen && !out.some(([, a, b]) => a === t.from && b === seen)) out.push([t.label, t.from, seen]);
  return out;
}

/** The calm top's presets with tonight (docs/PLAN-watch-along-split.md W3): Tonight, the last few counting it, the season so far
 *  counting it, then the turning points. `top` is tonight's episode. */
function calmPresetsOf(top: number, turns: { label: string; from: number }[]): [string, number, number][] {
  const out: [string, number, number][] = [["Tonight", top, top]];
  // The first episode: tonight is the season so far.
  if (top === 1) return out;
  if (top - 2 > 1) out.push(["Last 3", top - 2, top]);
  if (top - 4 > 1) out.push(["Last 5", top - 4, top]);
  out.push(["Season so far", 1, top]);
  for (const t of turns) if (t.from > 1 && t.from < top && !out.some(([, a, b]) => a === t.from && b === top)) out.push([t.label, t.from, top]);
  return out;
}

/** A span's words with tonight in it: "Tonight", "Ep 2–5 + tonight", a preset's name. */
function tonightWords(a: number, b: number, top: number): string {
  if (b < top) return rangeWords(a, b);
  return a === top ? "Tonight" : `${rangeWords(a, top - 1)} + tonight`;
}

/** The watch along's cast card's calm top (W3): tonight counted to your moment, the show's groups, and whether people leave. Every
 *  other table reads its groups from the season's numbers and who's listed from `who` (W7). */
export interface Calm {
  tonight: { n: number; at: string; add: Map<string, Record<string, number>>; left: Set<string> } | null;
  groups: { name: string; color: string | null }[];
  groupWord: string | null;
  leaves: boolean;
}

export function spanWords(span: Span, seen: number, turns: { label: string; from: number }[] = []): { narrowed: boolean; label: string } {
  const [a, b] = span ?? [1, seen];
  const p = presetsOf(seen, turns).find(([, x, y]) => x === a && y === b);
  return { narrowed: !(a === 1 && b === seen), label: p && p[0] !== "Season so far" ? `${p[0]} · ${rangeWords(a, b)}` : rangeWords(a, b) };
}

/**
 * The stats table on a show (docs/PLAN-watch-along-split.md W3, everywhere since W7): what's counted (the chips), then Who and When as
 * two buttons each opening a small panel (CalmTop), then the table: full-word heads (less the chip's own words; three lines at most,
 * the sorted column's whole, so a tap on a head that's cut shows it), every column the same width, no rank column (the order is the
 * rank), the names pinned while the columns scroll sideways, and a ring at the right where a row can be picked.
 */
export function StatTable({
  seasonId,
  couchId,
  game = null,
  who,
  team,
  lead = null,
  pick = null,
  plates = false,
  exclusive = false,
  onOpen,
  surface,
  latest = null,
  span: spanIn,
  onSpan,
  castWord,
  calm = null,
}: {
  seasonId: string;
  couchId: string | null;
  /** The game this table is inside: its Points chip, and who has each castaway. */
  game?: GameView | null;
  /** Who's listed, the first the default (Still in · Everyone; Your team · Everyone; Free · Still in · Everyone). One: no choice. */
  who: { id: Who; label: string }[];
  /** Your team (the game's castaway ids), for "Your team". */
  team?: string[];
  /** The number a pick leads on (the server's); browsing, the first chip's first column. */
  lead?: TableCol | null;
  pick?: StatPick | null;
  /** Show the player nameplates (a game with teams). */
  plates?: boolean;
  exclusive?: boolean;
  /** A row's name or face: the castaway's sheet (the game's id, else null; and their name). */
  onOpen: (id: string | null, name: string) => void;
  /** The ground the table sits on: its pinned columns wear it. */
  surface: "page" | "panel" | "sheet";
  /** The latest episode aired, for the stops you haven't watched yet. */
  latest?: number | null;
  /** The span, when its home carries it (to the Pick side, the castaway's sheet); else the table keeps its own. */
  span?: Span;
  onSpan?: (s: Span) => void;
  /** (Kept for its callers: the name column is sized by what it carries now.) */
  wide?: boolean;
  castWord?: string;
  /** The watch along's cast card (W3): Tonight counted to your moment, its groups, whether people leave. */
  calm?: Calm | null;
}) {
  const [ownSpan, setOwnSpan] = useState<Span>(null);
  const span = spanIn !== undefined ? spanIn : ownSpan;
  const setSpan = (s: Span) => (onSpan ? onSpan(s) : setOwnSpan(s));
  const season = useSeasonStats(seasonId, couchId);
  const seen = Math.max(1, season.data?.through ?? 1);
  // Tonight (calm, while you watch an episode past your mark): its own stop at the end, counted from the results you've seen.
  const tonightN = calm?.tonight && calm.tonight.n > (season.data?.through ?? 0) ? calm.tonight.n : null;
  const top = tonightN ?? seen;
  const [a, b] = span ?? [1, top];
  const withTonight = tonightN != null && b >= tonightN;
  const onlyTonight = tonightN != null && a >= tonightN;
  // What the server counts: the span less tonight (none when it's tonight alone, the season's read when it's the season).
  const asked: Span = !calm ? span : onlyTonight || (a === 1 && Math.min(b, seen) >= seen) ? null : [a, Math.min(b, seen)];
  const ranged = useSeasonStats(seasonId, couchId, asked, !!asked);
  const read = (asked ? ranged.data : null) ?? season.data ?? null;
  const d = useMemo(() => {
    if (!read || !calm?.tonight || tonightN == null) return read;
    const t = calm.tonight;
    // Tonight's counts on top of the span's (or alone), and who you've seen leave tonight out as of tonight.
    const rows = read.table.rows.map((r) => {
      const add = withTonight ? (t.add.get(r.name.toLowerCase()) ?? {}) : {};
      const stats: Record<string, number> = onlyTonight ? {} : { ...r.stats };
      for (const [k, v] of Object.entries(add)) stats[k] = (stats[k] ?? 0) + v;
      return { ...r, stats, left: r.left ?? (t.left.has(r.name) ? `Out Ep ${tonightN}` : null) };
    });
    return { ...read, table: { ...read.table, rows } };
  }, [read, calm, tonightN, withTonight, onlyTonight]);
  const turns = season.data?.turns ?? [];
  const [chipKey, setChipKey] = useState<string | null>(null);
  const [sort, setSort] = useState<{ col: string; flip: boolean } | null>(null);
  // Who's listed: the cast card's from whether people leave; every other table's from its home.
  const whoOpts: { id: Who; label: string }[] = calm ? (calm.leaves ? [{ id: "in", label: "Still in" }, { id: "all", label: "Everyone" }] : []) : who;
  const [whoId, setWho] = useState<Who>(calm && !calm.leaves ? "all" : who[0].id);
  const [grp, setGrp] = useState<string | null>(null);
  // The table's own width, for the columns' room (the name column fixed per home, so changing who's listed never moves the numbers).
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(390);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    // The table bleeds to its surface's edges (the name column padded back in), so its room is the box and both gutters.
    const fit = () => setW(el.clientWidth + 2 * (surface === "page" ? 16 : 12));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [surface]);

  const castId = useMemo(() => new Map((game?.cast ?? []).map((c) => [c.name.toLowerCase(), c.id])), [game]);
  const owners = useMemo(() => {
    const m = new Map<string, { id: string; name: string; you: boolean }[]>();
    for (const r of game?.table ?? []) for (const id of r.team) m.set(id, [...(m.get(id) ?? []), { id: r.userId ?? r.playerId, name: r.name, you: r.you }]);
    return m;
  }, [game]);

  const chips: Chip[] = useMemo(() => {
    if (!d) return [];
    const out: Chip[] = [];
    // A pool's Picks chip first (piece 6 shape §3, BACKLOG 575.2): when you last picked each castaway (your open pick in the ink),
    // and how often the couch has picked them, as far as you've seen. A pool's castaways are read by who's safe to pick, not points.
    if (game?.page.main === "ladder") {
      const me = game.table.find((r) => r.you);
      const open = game.pick?.open && game.pick.pick ? game.pick : null;
      const mine = new Map<string, number>();
      const take = (id: string | null | undefined, ep: number) => id && mine.set(id, Math.max(mine.get(id) ?? 0, ep));
      for (const pk of me?.picks ?? []) {
        take(pk.castawayId, pk.episode);
        if (pk.second && !pk.second.void) take(pk.second.id, pk.episode);
      }
      if (open) take(open.pick, open.episode);
      // A pool that lets you pick someone again says when you last did ("Used" is the word for one you can't: lane 7 part 8).
      const ids = (me?.picks ?? []).flatMap((pk) => [pk.castawayId, pk.second && !pk.second.void ? pk.second.id : null]).filter(Boolean);
      const repeats = new Set(ids).size < ids.length;
      const count = new Map<string, number>();
      for (const r of game.table) for (const pk of r.picks) if (pk.castawayId && pk.correct !== null) count.set(pk.castawayId, (count.get(pk.castawayId) ?? 0) + 1);
      out.push({
        key: "picks",
        label: "Picks",
        cols: [
          { id: "yours", short: "Yours", head: "Yours", label: "When you last picked them", digits: 0, better: "higher", get: (r) => (r.id ? (mine.get(r.id) ?? null) : null), text: (v) => (open && v === open.episode ? `For Ep ${v}` : repeats ? `Last Ep ${v}` : `Used Ep ${v}`), mine: (r) => !!open && r.id === open.pick },
          { id: "picked", short: "Picked", head: "Picked", label: "Times the couch picked them, as far as you've seen", digits: 0, better: "higher", get: (r) => (r.id ? count.get(r.id) || null : null) },
        ],
      });
    }
    const cw = game?.castWeeks;
    const scores = !!cw && !["ladder", "ballot", "together", "card", "slate"].includes(game!.page.main);
    if (scores) {
      const pts = (row: Row) => {
        const i = row.id ? (cw!.points[row.id] ?? []) : [];
        const xs = cw!.episodes.map((e, k) => (e >= a && e <= b ? i[k] : undefined)).filter((x): x is number => x != null);
        return { t: xs.reduce((s, x) => s + x, 0), n: xs.length, last: (() => { const k = cw!.episodes.indexOf(b); return k >= 0 ? (i[k] ?? null) : null; })() };
      };
      // An Outlast scores how long each lasts: its points are 1 + every boot outlasted, so everyone still in ties. Its one column
      // goes after the show's own numbers (who wins challenges, who gets votes), which are what tell who'll last.
      const place = game!.page.facts.scoreBy === "place";
      out.push({
        key: "points",
        label: "Points",
        cols: place
          ? [{ id: "pts", short: "Pts", head: "Total", label: "Points in this game: 1 + every boot outlasted", digits: 0, better: "higher", get: (r) => (r.id ? pts(r).t : null) }]
          : [
          { id: "ppe", short: "Pts/ep", head: "Per episode", label: "Points an episode in this game", digits: 1, better: "higher", get: (r) => { const p = pts(r); return p.n ? p.t / p.n : null; } },
          { id: "pts", short: "Pts", head: "Total", label: "Points in this game", digits: 1, better: "higher", get: (r) => (r.id ? pts(r).t : null) },
          { id: "last", short: `Ep ${b}`, head: `Ep ${b}`, label: `Points in Ep ${b}`, digits: 1, better: "higher", get: (r) => (r.id ? pts(r).last : null) },
        ],
      });
    }
    const placed = chipsFor(d.table.chips, lead);
    let at = scores && game!.page.facts.scoreBy === "place" ? 0 : out.length;
    for (const ch of placed.chips) out.splice(at++, 0, { key: ch.key, label: ch.label, cols: ch.cols.map((c: TableCol) => ({ id: c.id, short: c.short, label: c.label, digits: wholeOr(c, d.table.rows), better: c.better, per: c.per, get: (r: Row) => exactOf(c, r.r) })) });
    return out;
  }, [d, game, lead, a, b]);

  // What it opens on (R5): a pick, on its lead (the server's way); a game that scores castaways, its Points; else the first chip.
  const leadAt = useMemo(() => {
    if (!d) return null;
    if (lead) {
      const placed = chipsFor(d.table.chips, lead);
      return { chip: placed.chip ?? chips[0]?.key, col: placed.col ?? null, flip: false };
    }
    return { chip: chips[0]?.key, col: chips[0]?.cols[0]?.id ?? null, flip: false };
  }, [d, lead, chips]);

  if (!d || !chips.length || !leadAt)
    return (
      <div ref={box} data-stat-table="loading">
        {season.isError ? <p className="py-3 text-detail text-muted-foreground">Couldn&apos;t read the numbers. Try again in a moment.</p> : <div aria-busy className="mt-3 h-60 animate-pulse rounded-[6px] bg-secondary/60" />}
      </div>
    );

  const chip = chips.find((c) => c.key === (chipKey ?? leadAt.chip)) ?? chips[0];
  const col = chip.cols.find((c) => c.id === (sort?.col ?? (chip.key === leadAt.chip ? leadAt.col : null))) ?? chip.cols[0];
  // Browsing, a count most first whichever way is better; a rate (or a pick's lead) its own way, best first.
  const browse = !pick && !sort;
  const flip = sort ? sort.flip : browse && col.better === "lower" && !col.per;
  const desc = (col.better !== "lower") !== flip;
  const rowsAll: Row[] = d.table.rows.map((r) => ({ r, id: castId.get(r.name.toLowerCase()) ?? null, key: r.id, out: !!r.left }));
  const listed = rowsAll.filter((x) => (!grp || x.r.team === grp) && (whoId === "all" ? true : whoId === "team" ? !!x.id && (team ?? []).includes(x.id) : whoId === "free" ? !x.out && !(x.id && owners.get(x.id)?.length) : !x.out));
  const pickKey = (x: Row) => x.id ?? x.r.name;
  const canPick = (x: Row) => (pick && !x.out && pick.can(pickKey(x)) ? 1 : 0);
  const v = (x: Row) => col.get(x);
  const ranked = listed.filter((x) => v(x) != null).sort((p, q) => (desc ? v(q)! - v(p)! : v(p)! - v(q)!) || canPick(q) - canPick(p) || p.r.name.localeCompare(q.r.name));
  const rest = listed.filter((x) => v(x) == null).sort((p, q) => canPick(q) - canPick(p) || p.r.name.localeCompare(q.r.name));
  const ring = !!pick;
  const ground = surface === "page" ? "var(--background)" : "var(--card)";
  const pad = surface === "page" ? 16 : 12;
  const word = castWord ?? (d.table.word ? `${d.table.word.charAt(0).toUpperCase()}${d.table.word.slice(1)}` : "Castaway");

  // Who and When, in words.
  const groups = calm ? calm.groups : (season.data?.groups ?? []).map((g) => ({ name: g.name, color: g.colour }));
  const groupWord = (calm ? calm.groupWord : season.data?.groupWord) || "group";
  const whoLabel = (whoOpts.find((o) => o.id === whoId) ?? whoOpts[0])?.label ?? null;
  const whoWords = grp ? `${grp}${whoLabel ? ` · ${whoLabel.toLowerCase()}` : ""}` : (whoLabel ?? `Every ${groupWord}`);
  const whoNarrowed = !!grp || (whoOpts.length > 1 && whoId !== whoOpts[0].id);
  // A game that's over counts its whole season (lane 7 part 8, part 7 (2)'s leftover: "Season so far" of a season that ended).
  const presets = (tonightN != null ? calmPresetsOf(top, turns) : presetsOf(seen, turns)).map(([w, x, y]): [string, number, number] => [game?.over && w === "Season so far" ? "Whole season" : w, x, y]);
  const preset = presets.find(([, x, y]) => x === a && y === b);
  const whenNarrowed = !(a === 1 && b === top);
  const whenWords = preset ? preset[0] : tonightN != null ? tonightWords(a, b, top) : rangeWords(a, b);

  // The columns: the name's room (more with nameplates or a reason under it), then as many columns as fit whole sharing what's left;
  // past them the next starts exactly at the edge (it scrolls in, never half shown).
  const nameW = plates ? 168 : ring ? 150 : 128;
  const endW = ring ? 52 : pad;
  const cols2 = chip.cols;
  const fitC = Math.max(1, Math.min(cols2.length, Math.floor((W - nameW - endW) / 66)));
  const scrollsC = cols2.length > fitC;
  const colW = Math.floor((W - nameW - (scrollsC && !ring ? 0 : endW)) / fitC);
  // The names borrow the first column's empty left (its numbers and head sit right, so they never move): up to 40px, leaving it 58.
  const lend = Math.max(0, Math.min(40, colW - 58));
  const grid = `${nameW + lend}px ${colW - lend}px${cols2.length > 1 ? ` repeat(${cols2.length - 1}, ${colW}px)` : ""} ${endW}px`;
  // The heads don't lend: the first column's head keeps its whole width ("Per episode" was cut to "·pisode" under the names: piece
  // 6's check); its right edge, where the numbers sit, is the same.
  const headGrid = `${nameW}px ${colW}px${cols2.length > 1 ? ` repeat(${cols2.length - 1}, ${colW}px)` : ""} ${endW}px`;
  const plateRoom = nameW + lend - pad - 38 - 6;
  const sortBy = (c: Col) => setSort(c.id === col.id ? { col: c.id, flip: !flip } : { col: c.id, flip: !pick && c.better === "lower" && !c.per });
  const calmRow = (x: Row) => {
    const can = canPick(x);
    const on = !!pick && pick.chosen.includes(pickKey(x));
    const dim = x.out || (ring && !can);
    const why = ring && !can && !x.out ? (pick!.why(pickKey(x)) ?? null) : null;
    const own = plates && x.id ? (owners.get(x.id) ?? []) : [];
    const colour = x.r.tag?.colour ?? null;
    const sub = x.out && x.r.left ? (
      <small className="type-caption text-[12px] tracking-[0.04em] text-live">{x.r.left.replace(/^Out /, "")}</small>
    ) : plates && own.length ? (
      <Plates owners={own} room={plateRoom - (colour ? 16 : 0)} of={game?.table.length} />
    ) : plates && exclusive && x.id && whoId !== "free" ? (
      <FreePlate />
    ) : why ? (
      <small className="max-w-full truncate text-detail text-muted-foreground">{why}</small>
    ) : null;
    return (
      <div key={x.key} role="row" data-table-person={x.r.name} data-stat-dim={dim ? "" : undefined} className="grid min-h-[50px] w-max min-w-full items-center border-t border-border" style={{ gridTemplateColumns: grid }}>
        <span role="cell" className="sticky left-0 z-[1] flex min-w-0 items-center self-stretch" style={{ background: ground, paddingLeft: pad }}>
          <button type="button" data-cast-open={x.id ?? x.r.name} onClick={() => onOpen(x.id, x.r.name)} className="nd-press flex min-w-0 flex-1 items-center gap-2 self-stretch py-1.5 pr-1.5 text-left">
            <Face src={x.r.photo} name={x.r.name} className={`size-[30px] flex-none rounded-[6px] text-[12px] ${dim ? "opacity-70 grayscale" : ""}`} />
            {colour && <i aria-hidden className="size-2 flex-none rounded-[1px]" style={{ background: colour }} />}
            <span className="grid min-w-0 justify-items-start gap-0.5">
              {x.r.number ? (
                <b className={`max-w-full truncate text-row font-bold leading-tight ${dim ? "text-muted-foreground" : ""}`}>
                  {x.r.short}
                  <span className="type-num ml-1 font-normal text-muted-foreground">#{x.r.number}</span>
                </b>
              ) : (
                <b className={`min-w-0 max-w-full text-row font-bold leading-tight ${dim ? "text-muted-foreground" : ""}`}>
                  <FitName px={15}>{x.r.short}</FitName>
                </b>
              )}
              {sub}
            </span>
          </button>
        </span>
        {cols2.map((c) => {
          const val = c.get(x);
          const yours = !!c.mine?.(x);
          return (
            <span key={c.id} role="cell" data-yours={yours || undefined} className={`type-num pr-1.5 text-right text-num-row ${yours ? "text-foreground underline decoration-2 underline-offset-4" : !val || dim ? "text-muted-foreground" : ""}`}>
              {val != null && c.text ? c.text(val) : fmt(c, val)}
            </span>
          );
        })}
        {ring ? (
          <span role="cell" className="sticky right-0 grid place-items-center self-stretch" style={{ background: ground }}>
            {scrollsC && <i aria-hidden className="pointer-events-none absolute inset-y-0 -left-3.5 w-3.5" style={{ background: `linear-gradient(to right, transparent, ${ground})` }} />}
            {can ? (
              <button type="button" data-ring={x.r.short} aria-pressed={on} aria-label={`${pick!.verb} ${x.r.short}`} onClick={() => pick!.onToggle(pickKey(x))} className="relative grid size-11 place-items-center">
                <i aria-hidden className={`absolute inset-[7px] rounded-full transition-[background,box-shadow] duration-[120ms] ${on ? "bg-foreground" : "shadow-[inset_0_0_0_2px_var(--edge)]"}`} />
                {on && (pick!.order ? <b className="relative text-[12px] font-extrabold text-background">{["1st", "2nd", "3rd"][pick!.chosen.indexOf(pickKey(x))] ?? `${pick!.chosen.indexOf(pickKey(x)) + 1}th`}</b> : <Check className="relative size-[18px] text-background" strokeWidth={3} aria-hidden />)}
              </button>
            ) : null}
          </span>
        ) : (
          <span aria-hidden />
        )}
      </div>
    );
  };
  return (
    <div ref={box} data-stat-table={chip.key} data-calm style={{ ["--pad" as string]: `${pad}px` }}>
      <ChipRow chips={chips} value={chip.key} pad={pad} onPick={(k) => (setChipKey(k), setSort(null))} />
      <CalmTop
        ground={surface === "page" ? "page" : "card"}
        who={
          whoOpts.length > 1 || groups.length > 0
            ? {
                words: whoWords,
                narrowed: whoNarrowed,
                label: "Who's listed",
                panel: (
                  <>
                    {whoOpts.length > 1 && <CalmChoices label="Who" data="stat-who" value={whoId} options={whoOpts} onPick={setWho} />}
                    {groups.length > 0 && <CalmChoices label={groupWord} data="stat-group" value={grp ?? "all"} options={[{ id: "all", label: "All" }, ...groups.map((g) => ({ id: g.name, label: g.name }))]} onPick={(g) => setGrp(g === "all" ? null : g)} />}
                  </>
                ),
              }
            : null
        }
        when={{
          words: whenWords,
          narrowed: whenNarrowed,
          label: "When",
          bare: true,
          panel: <SpanPanel span={[a, b]} seen={top} latest={tonightN ?? latest} turns={turns} pad={12} presets={presets} tonight={tonightN != null && calm?.tonight ? { n: tonightN, at: calm.tonight.at } : null} onPick={(s) => setSpan(s[0] === 1 && s[1] === top ? null : s)} />,
        }}
      />
      <div role="table" aria-label={`${chip.label}, ${col.label}`} className="mt-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" style={{ marginLeft: -pad, marginRight: -pad }}>
        <div role="row" className="grid min-h-[46px] w-max min-w-full items-end pb-1.5" style={{ gridTemplateColumns: headGrid }}>
          <span role="columnheader" className="sticky left-0 z-[1] self-stretch pb-0.5 pt-5 text-detail text-muted-foreground" style={{ background: ground, paddingLeft: pad + 38 }}>
            {word}
          </span>
          {cols2.map((c) => {
            const on = c.id === col.id;
            const words = c.head ?? fullWords(c.label, chip.label);
            return (
              <button
                key={c.id}
                type="button"
                role="columnheader"
                aria-sort={on ? (desc ? "descending" : "ascending") : "none"}
                aria-label={`${c.label}${on ? `, ${desc ? "most" : "fewest"} first: tap to flip` : ": tap to sort"}`}
                title={c.label}
                data-stat-col={c.id}
                data-stat-sorted={on ? c.id : undefined}
                onClick={() => sortBy(c)}
                className={`flex items-end justify-end self-stretch pl-1 pr-1.5 text-right text-[11.5px] font-semibold leading-[1.15] ${on ? "text-foreground" : "text-muted-foreground"}`}
              >
                {/* Three lines at most; the sorted column's whole (a tap on one that's cut shows it). */}
                <span data-stat-head className={`[overflow-wrap:anywhere] ${on ? "" : "line-clamp-3"}`}>
                  {on ? words.slice(0, words.lastIndexOf(" ") + 1) : words}
                  {/* The arrow keeps to the last word, never a line of its own. */}
                  {on && (
                    <span className="whitespace-nowrap">
                      {words.slice(words.lastIndexOf(" ") + 1)}
                      <ChevronDown className={`ml-0.5 inline size-3 align-[-2px] ${desc ? "" : "rotate-180"}`} strokeWidth={3} aria-hidden />
                    </span>
                  )}
                </span>
              </button>
            );
          })}
          <span aria-hidden className={ring ? "sticky right-0 self-stretch" : ""} style={ring ? { background: ground } : undefined} />
        </div>
        {ranked.map(calmRow)}
        {rest.map(calmRow)}
      </div>
      {scrollsC && <p className="pt-2 text-detail text-muted-foreground">{cols2.length - fitC} more {cols2.length - fitC === 1 ? "column" : "columns"}: swipe the table</p>}
      {!listed.length && <p className="py-4 text-detail text-muted-foreground">Nobody here{whoId === "free" ? " is on nobody's team" : ""}.</p>}
    </div>
  );
}

/** One of the calm top's two buttons and what its panel holds. `bare`: the panel's own padding is the content's (a span's). */
export interface CalmSide {
  words: string;
  narrowed: boolean;
  label: string;
  panel: ReactNode;
  bare?: boolean;
}

/** The calm top's Who and When, in every stats table with filters (docs/PLAN-watch-along-split.md W3 and W7): two half-width buttons
 *  saying what's on, Who on the left; one panel open at a time under them (a tap in it applies at once; the button folds it). A side
 *  with nothing to choose has no button; a lone button keeps the left half. `ground`: the surface it sits on, for the panel's tone. */
export function CalmTop({ who = null, when = null, ground = "card", className = "mt-1.5" }: { who?: CalmSide | null; when?: CalmSide | null; ground?: "page" | "card"; className?: string }) {
  const [open, setOpen] = useState<"who" | "when" | null>(null);
  const sides = ([["who", who], ["when", when]] as const).filter((x): x is ["who" | "when", CalmSide] => !!x[1]);
  if (!sides.length) return null;
  const shown = sides.find(([k]) => k === open)?.[1] ?? null;
  return (
    <>
      <div className={`grid grid-cols-2 gap-2 ${className}`}>
        {sides.map(([k, s]) => (
          <CalmButton key={k} which={k} words={s.words} narrowed={s.narrowed} open={open === k} label={s.label} onToggle={() => setOpen(open === k ? null : k)} />
        ))}
      </div>
      {shown && open && (
        <CalmPanel which={open} ground={ground} className={shown.bare ? "px-3 pb-2 pt-0" : undefined}>
          {shown.panel}
        </CalmPanel>
      )}
    </>
  );
}

/** The calm top's Who and When (docs/PLAN-watch-along-split.md W3; the watch along's cast card on a show, the Players card on sports):
 *  a button saying what's on, outlined bold while it's narrowed or its panel is open; a tap opens its small panel under the two. */
export function CalmButton({ which, words, narrowed, open, label, onToggle }: { which: string; words: string; narrowed: boolean; open: boolean; label: string; onToggle: () => void }) {
  return (
    <button
      type="button"
      data-calm-button={which}
      data-narrowed={narrowed ? "1" : undefined}
      aria-expanded={open}
      aria-label={`${label}: ${words}`}
      onClick={onToggle}
      className={`nd-press flex h-11 min-w-0 items-center justify-between gap-1.5 rounded-[8px] px-3 text-left text-[14.5px] font-semibold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-chyron-line ${narrowed || open ? "text-foreground outline-2 -outline-offset-2 outline-foreground" : "text-muted-foreground outline-1 -outline-offset-1 outline-edge"}`}
    >
      <span className="truncate">{words}</span>
      <ChevronDown className={`size-4 flex-none transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden />
    </button>
  );
}

/** The small panel a calm button opens, under the two. */
export function CalmPanel({ which, className, ground = "card", children }: { which: string; className?: string; ground?: "page" | "card"; children: ReactNode }) {
  return (
    <div data-calm-panel={which} className={`mt-2 rounded-[8px] ${ground === "page" ? "bg-card" : "bg-background/50"} ${className ?? "grid gap-2.5 p-3"}`}>
      {children}
    </div>
  );
}

/** One choice in a calm panel: its word, then pills (a tap applies at once). `data`: each pill's attribute ("stat-who": data-stat-who). */
export function CalmChoices<T extends string>({ label, data, value, options, onPick }: { label: string; data: string; value: T; options: { id: T; label: ReactNode }[]; onPick: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-[46px_1fr] items-center gap-2">
      <span className="text-detail capitalize text-muted-foreground">{label}</span>
      <span className="flex flex-wrap gap-1">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={value === o.id}
            {...{ [`data-${data}`]: o.id }}
            onClick={() => onPick(o.id)}
            className={`nd-press relative inline-flex h-9 flex-none items-center gap-1.5 whitespace-nowrap rounded-[3px] px-3 text-body-small font-semibold after:absolute after:inset-x-0 after:-inset-y-[4px] ${value === o.id ? "chosen text-foreground" : "text-foreground outline-1 -outline-offset-1 outline-edge"}`}
          >
            {o.label}
          </button>
        ))}
      </span>
    </div>
  );
}

/** The chips, sideways past the edge, the chosen one kept in view. */
function ChipRow({ chips, value, pad, onPick }: { chips: Chip[]; value: string; pad: number; onPick: (k: string) => void }) {
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = row.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    const box = row.current;
    if (!el || !box) return;
    const left = el.offsetLeft - box.offsetLeft;
    if (left < box.scrollLeft || left + el.offsetWidth > box.scrollLeft + box.clientWidth) box.scrollLeft = Math.max(0, left - pad);
  }, [value, pad]);
  return (
    <div ref={row} role="tablist" aria-label="What's counted" className="flex gap-1.5 overflow-x-auto py-[5px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" style={{ marginLeft: -pad, marginRight: -pad, paddingLeft: pad, paddingRight: pad }}>
      {chips.map((c) => (
        <button key={c.key} type="button" role="tab" aria-selected={c.key === value} data-stat-chip={c.key} onClick={() => c.key !== value && onPick(c.key)} className={`relative h-[34px] flex-none whitespace-nowrap rounded-[3px] px-3.5 text-row font-semibold after:absolute after:inset-x-0 after:-inset-y-[5px] ${c.key === value ? "chosen text-foreground" : "bg-secondary text-foreground"}`}>
          {c.label}
        </button>
      ))}
    </div>
  );
}

/** When: what's counted in words, presets (a tap closes the panel), and a stop per episode you've watched: a tap counts that one
 *  episode, a second makes the range between them. Never past your mark; episodes aired since stand dimmed, "count once you've
 *  watched". Past 12 episodes the stops narrow to a track, numbered every 5th and at the span's ends. */
export function SpanPanel({ span, seen, latest, turns, pad, onPick, presets, tonight = null, lacks = 0 }: { span: [number, number]; seen: number; latest: number | null; turns: { label: string; from: number }[]; pad: number; onPick: (s: [number, number], keep: boolean) => void; presets?: [string, number, number][]; tonight?: { n: number; at: string } | null; /** How many of them aren't in yet. */ lacks?: number }) {
  const [a, b] = span;
  const out = Math.max(seen, latest ?? seen);
  const many = out > 12;
  const pct = (x: number) => `${(x / out) * 100}%`;
  const behind = tonight && b >= tonight.n ? ` · tonight counts to your ${tonight.at}` : seen < out ? ` · Ep ${seen + 1}${out > seen + 1 ? `–${out}` : ""} count once you've watched` : ", as far as you've watched";
  const stops: ReactNode[] = [];
  for (let e = 1; e <= out; e++) {
    const label = !many || e === 1 || e % 5 === 0 || e === a || e === b || e === seen;
    if (e > seen) {
      stops.push(
        <span key={e} aria-hidden className="relative grid min-h-[52px] justify-items-center gap-2 pt-3 text-detail text-muted-foreground opacity-40">
          <i className="block size-5 rounded-full bg-background shadow-[inset_0_0_0_2px_var(--edge)]" />
          {label && <small>{e}</small>}
        </span>
      );
      continue;
    }
    const [x, y] = a === b && e !== a ? [Math.min(a, e), Math.max(a, e)] : [e, e];
    const end = e === a || e === b;
    const inside = e > a && e < b;
    stops.push(
      <button key={e} type="button" data-span-stop={e} aria-label={a === b && e !== a ? `Count episodes ${x} to ${y}` : `Count episode ${e}`} onClick={() => onPick([x, y], true)} className={`relative grid min-h-[52px] justify-items-center gap-2 pt-3 text-detail tabular-nums ${end || inside ? "font-bold text-foreground" : "text-muted-foreground"}`}>
        <i aria-hidden className={`block rounded-full ${end ? (many ? "-my-0.5 size-6" : "-my-1 size-7") + " bg-foreground shadow-[0_0_0_5px_rgba(244,242,248,.16)]" : inside ? "my-[5px] size-2.5 bg-foreground" : many ? "size-3.5 bg-background shadow-[inset_0_0_0_2px_var(--edge)]" : "size-5 bg-background shadow-[inset_0_0_0_2px_var(--edge)]"}`} />
        {label && <small>{tonight && e === tonight.n ? "Tonight" : e}</small>}
      </button>
    );
  }
  return (
    <div data-span-panel className="mt-3 border-t border-border pt-3">
      <p className="text-row text-muted-foreground">
        <b className="text-foreground tabular-nums">{tonight ? tonightWords(a, b, tonight.n) : rangeWords(a, b)}</b>
        {tonight && b >= tonight.n ? "" : ` · ${lacks ? `${b - a + 1 - lacks} of ` : ""}${b - a + 1 === 1 ? "1 episode" : `${b - a + 1} episodes`} counted`}
        {behind}
      </p>
      <div className="mt-2 flex gap-1.5 overflow-x-auto py-[5px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" style={{ marginLeft: -pad, marginRight: -pad, paddingLeft: pad, paddingRight: pad }}>
        {(presets ?? presetsOf(seen, turns)).map(([w, x, y]) => (
          <button key={w} type="button" data-span-preset={w} onClick={() => onPick([x, y], false)} className={`relative h-[34px] flex-none whitespace-nowrap rounded-[3px] px-3 text-row font-semibold after:absolute after:inset-x-0 after:-inset-y-[5px] ${x === a && y === b ? "chosen text-foreground" : "bg-secondary text-foreground"}`}>
            {w}
          </button>
        ))}
      </div>
      <div className="relative mt-2 grid" style={{ gridTemplateColumns: `repeat(${out}, minmax(0, 1fr))` }}>
        <i aria-hidden className="absolute top-5 h-1 rounded-[2px] bg-border" style={{ left: pct(0.5), right: pct(out - seen + 0.5) }} />
        {seen < out && <i aria-hidden className="absolute top-5 h-1 rounded-[2px] bg-[repeating-linear-gradient(90deg,var(--border)_0_4px,transparent_4px_8px)]" style={{ left: pct(seen - 0.5), right: pct(0.5) }} />}
        <i aria-hidden className="absolute top-5 h-1 rounded-[2px] bg-foreground" style={{ left: pct(a - 0.5), right: pct(out - b + 0.5) }} />
        {stops}
      </div>
      <p className="mt-1.5 text-detail text-muted-foreground">{a === b ? "Tap another episode to count a range" : "Tap an episode to count just that one"}</p>
    </div>
  );
}
