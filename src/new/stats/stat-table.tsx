"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Check, ChevronDown, X } from "lucide-react";
import type { GameView } from "@/lib/game/game-view";
import { chipsFor } from "@/lib/sports/leaders";
import { exactOf, type TableCol, type TableRow } from "@/lib/stats/table";
import { useSeasonStats } from "../data";
import { Face } from "../show/parts";
import { FreePlate, Plates } from "../show/people-look";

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
  label: string;
  digits: number;
  better: "higher" | "lower";
  per?: unknown;
  get: (r: Row) => number | null;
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
const rangeWords = (a: number, b: number) => (a === b ? `Ep ${a}` : `Ep ${a}–${b}`);

/** The presets: the season so far, the last few, the last episode, then the season's turning points (latest first). */
function presetsOf(seen: number, turns: { label: string; from: number }[]): [string, number, number][] {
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

/** A column's name in full words, less its chip's own (the user's option D, docs/PLAN-watch-along-split.md W3/W7): "Received votes at
 *  Tribal Council and survived" under Tribal Council says "Received votes and survived"; "Won the Immunity challenge", "Won". */
export function fullWords(label: string, chip: string): string {
  const esc = chip.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const s = label
    .replace(new RegExp(`\\s*\\b(?:at|in|of|from|during|on)?\\s*(?:the\\s+|a\\s+)?${esc}\\b`, "i"), "")
    .replace(/\s{2,}/g, " ")
    .trim();
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : label;
}

/** The watch along's cast card's calm top (W3): tonight counted to your moment, the show's groups, and whether people leave. */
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
  wide = false,
  castWord,
  rank = null,
  calm = null,
}: {
  seasonId: string;
  couchId: string | null;
  /** The game this table is inside: its Points chip, and who has each castaway. */
  game?: GameView | null;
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
  wide?: boolean;
  castWord?: string;
  /** Open sorted by this column (a stat's board's foot: the Cast tab's ?rank=). */
  rank?: string | null;
  /** The calm top (the watch along's cast card, W3; W7 takes it everywhere): chips, then Who and When as buttons opening small
   *  panels, Tonight counted to your moment, the columns in full words, no rank column. */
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
  const [whoId, setWho] = useState<Who>(calm && !calm.leaves ? "all" : who[0].id);
  const [grp, setGrp] = useState<string | null>(null);
  const [panel, setPanel] = useState(false);
  const [calmPanel, setCalmPanel] = useState<"who" | "when" | null>(null);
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
          ? [{ id: "pts", short: "Pts", label: "Points in this game: 1 + every boot outlasted", digits: 0, better: "higher", get: (r) => (r.id ? pts(r).t : null) }]
          : [
          { id: "ppe", short: "Pts/ep", label: "Points an episode in this game", digits: 1, better: "higher", get: (r) => { const p = pts(r); return p.n ? p.t / p.n : null; } },
          { id: "pts", short: "Pts", label: "Points in this game", digits: 1, better: "higher", get: (r) => (r.id ? pts(r).t : null) },
          { id: "last", short: `Ep ${b}`, label: `Points in Ep ${b}`, digits: 1, better: "higher", get: (r) => (r.id ? pts(r).last : null) },
        ],
      });
    }
    const placed = chipsFor(d.table.chips, lead);
    let at = scores && game!.page.facts.scoreBy === "place" ? 0 : out.length;
    for (const ch of placed.chips) out.splice(at++, 0, { key: ch.key, label: ch.label, cols: ch.cols.map((c: TableCol) => ({ id: c.id, short: c.short, label: c.label, digits: c.digits, better: c.better, per: c.per, get: (r: Row) => exactOf(c, r.r) })) });
    return out;
  }, [d, game, lead, a, b]);

  // What it opens on (R5): a pick, on its lead (the server's way); a game that scores castaways, its Points; else the first chip.
  const leadAt = useMemo(() => {
    if (!d) return null;
    if (lead) {
      const placed = chipsFor(d.table.chips, lead);
      return { chip: placed.chip ?? chips[0]?.key, col: placed.col ?? null, flip: false };
    }
    const ranked = rank ? chips.find((c) => c.cols.some((x) => x.id === rank)) : null;
    if (ranked) return { chip: ranked.key, col: rank, flip: false };
    return { chip: chips[0]?.key, col: chips[0]?.cols[0]?.id ?? null, flip: false };
  }, [d, lead, chips, rank]);

  if (!d || !chips.length || !leadAt)
    return (
      <div ref={box} data-stat-table="loading">
        {season.isError ? <p className="py-3 text-[14px] text-muted-foreground">Couldn&apos;t read the numbers. Try again in a moment.</p> : <div aria-busy className="mt-3 h-60 animate-pulse rounded-[6px] bg-secondary/60" />}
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
  const mag = Math.max(0, ...listed.map(v).filter((x): x is number => x != null).map(Math.abs));
  const others = chip.cols.filter((c) => c.id !== col.id);
  const ring = !!pick;
  const whoW = wide ? 202 : ring ? 158 : 196;
  const ringW = ring ? 56 : 16;
  const room = W - whoW - 62 - ringW;
  const fit = Math.max(0, Math.min(others.length, Math.floor(room / 58)));
  const nW = fit ? Math.floor(room / fit) : 58;
  const cols = `${whoW}px 62px${others.length ? ` repeat(${others.length}, ${nW}px)` : ""} ${ringW}px`;
  const scrolls = others.length > fit;
  const ground = surface === "page" ? "var(--background)" : surface === "panel" ? "var(--card)" : "var(--card)";
  const pad = surface === "page" ? 16 : 12;
  const plateRoom = whoW - 16 - 18 - 8 - 34 - 10 - 8;
  const sw = spanWords(span, seen, turns);
  const word = castWord ?? (d.table.word ? `${d.table.word.charAt(0).toUpperCase()}${d.table.word.slice(1)}` : "Castaway");

  // Ranks share a place at a tie (1, 2, 2, 4).
  const ranks: number[] = [];
  for (let i = 0; i < ranked.length; i++) ranks.push(i > 0 && v(ranked[i]) === v(ranked[i - 1]) ? ranks[i - 1] : i + 1);
  const line = (x: Row, rk: number | null) => {
    const val = v(x);
    const can = canPick(x);
    const on = !!pick && pick.chosen.includes(pickKey(x));
    const dim = x.out || (ring && !can);
    const why = ring && !can && !x.out ? (pick!.why(pickKey(x)) ?? null) : null;
    const own = plates && x.id ? (owners.get(x.id) ?? []) : [];
    const sub = plates && own.length ? <Plates owners={own} room={plateRoom} /> : plates && exclusive && !x.out && x.id && whoId !== "free" ? <FreePlate /> : why ? <span className="truncate text-[13px] text-muted-foreground">{why}</span> : null;
    return (
      <div key={x.key} role="row" data-table-person={x.r.name} data-stat-dim={dim ? "" : undefined} className="grid min-h-12 w-max min-w-full items-center border-t border-border" style={{ gridTemplateColumns: cols }}>
        <span role="cell" className="sticky left-0 z-[1] flex min-w-0 items-center gap-2 self-stretch pr-2" style={{ background: ground, paddingLeft: pad }}>
          <span className={`type-num w-[18px] flex-none text-right text-[15px] ${dim ? "text-muted-foreground" : "text-muted-foreground"}`}>{rk ?? ""}</span>
          <button type="button" data-cast-open={x.id ?? x.r.name} onClick={() => onOpen(x.id, x.r.name)} className="nd-press flex min-w-0 flex-1 items-center gap-2.5 self-stretch py-1.5 text-left">
            <Face src={x.r.photo} name={x.r.name} className={`size-[34px] flex-none rounded-[8px] text-[13px] ${dim ? "opacity-80 grayscale" : ""}`} />
            <span className="grid min-w-0 gap-1">
              <b className={`truncate text-[16px] font-semibold ${dim ? "text-muted-foreground" : ""}`}>
                {x.r.short}
                {x.out && x.r.left && <span className="type-caption ml-1.5 text-[13px] tracking-[0.04em] text-live">{x.r.left}</span>}
              </b>
              {sub}
            </span>
          </button>
        </span>
        <span role="cell" className="grid justify-items-end gap-1.5 pl-2 pr-0.5">
          <b className={`type-num text-[24px] leading-[0.9] ${dim ? "text-muted-foreground" : ""}`}>{fmt(col, val)}</b>
          <i aria-hidden className="block h-1 w-full overflow-hidden rounded-[2px] bg-border">{mag > 0 && val != null && <i className={`block h-full ${val < 0 ? "bg-muted-foreground" : "bg-foreground"}`} style={{ width: `${Math.round((Math.abs(val) / mag) * 100)}%` }} />}</i>
        </span>
        {others.map((c) => (
          <span key={c.id} role="cell" className={`type-num text-right text-[15px] text-muted-foreground ${scrolls ? "pr-4" : "pr-0.5"}`}>
            {fmt(c, c.get(x))}
          </span>
        ))}
        <span role="cell" className="sticky right-0 grid place-items-center self-stretch" style={{ background: ground, paddingRight: ring ? pad - 6 : pad }}>
          {scrolls && <i aria-hidden className="pointer-events-none absolute inset-y-0 -left-3.5 w-3.5" style={{ background: `linear-gradient(to right, transparent, ${ground})` }} />}
          {can ? (
            <button type="button" data-ring={x.r.short} aria-pressed={on} aria-label={`${pick!.verb} ${x.r.short}`} onClick={() => pick!.onToggle(pickKey(x))} className="relative grid size-11 place-items-center">
              <i aria-hidden className={`absolute inset-[7px] rounded-full ${on ? "bg-foreground" : "shadow-[inset_0_0_0_2px_var(--edge)]"}`} />
              {on && (pick!.order ? <b className="relative text-[12px] font-extrabold text-background">{["1st", "2nd", "3rd"][pick!.chosen.indexOf(pickKey(x))] ?? `${pick!.chosen.indexOf(pickKey(x)) + 1}th`}</b> : <Check className="relative size-[18px] text-background" strokeWidth={3} aria-hidden />)}
            </button>
          ) : null}
        </span>
      </div>
    );
  };
  const body = ranked.map((x, i) => line(x, ranks[i]));

  if (calm) {
    // The calm top (W3): what's counted, then two buttons saying who and when, each opening a small panel under them (a tap applies
    // at once; the button folds it). The table: full-word heads (less the chip's own words, three lines at most), every column the
    // same width, no rank column (the order is the rank), scrolling sideways past what fits with the names pinned.
    const leaves = calm.leaves;
    const hasWho = leaves || calm.groups.length > 0;
    const groupWord = calm.groupWord ?? "group";
    const whoWords = grp ? `${grp}${leaves ? ` · ${whoId === "in" ? "still in" : "everyone"}` : ""}` : leaves ? (whoId === "in" ? "Still in" : "Everyone") : `Every ${groupWord}`;
    const whoNarrowed = !!grp || (leaves && whoId === "all");
    const presets = tonightN != null ? calmPresetsOf(top, turns) : presetsOf(seen, turns);
    const preset = presets.find(([, x, y]) => x === a && y === b);
    const whenNarrowed = !(a === 1 && b === top);
    const whenWords = preset ? preset[0] : tonightN != null ? tonightWords(a, b, top) : rangeWords(a, b);
    const nameW = 128;
    const cols2 = chip.cols;
    // As many columns as fit whole share the room; past them, the next starts exactly at the edge (it scrolls in, never half shown).
    const fitC = Math.max(1, Math.min(cols2.length, Math.floor((W - nameW - pad) / 66)));
    const scrollsC = cols2.length > fitC;
    const colW = Math.floor((W - nameW - (scrollsC ? 0 : pad)) / fitC);
    const grid = `${nameW}px repeat(${cols2.length}, ${colW}px) ${pad}px`;
    const sortBy = (c: Col) => setSort(c.id === col.id ? { col: c.id, flip: !flip } : { col: c.id, flip: !pick && c.better === "lower" && !c.per });
    const calmRow = (x: Row) => {
      const dim = x.out;
      const colour = x.r.tag?.colour ?? null;
      return (
        <div key={x.key} role="row" data-table-person={x.r.name} data-stat-dim={dim ? "" : undefined} className="grid min-h-[50px] w-max min-w-full items-center border-t border-border" style={{ gridTemplateColumns: grid }}>
          <span role="cell" className="sticky left-0 z-[1] flex min-w-0 items-center self-stretch" style={{ background: ground, paddingLeft: pad }}>
            <button type="button" data-cast-open={x.id ?? x.r.name} onClick={() => onOpen(x.id, x.r.name)} className="nd-press flex min-w-0 flex-1 items-center gap-2 self-stretch py-1.5 pr-1.5 text-left">
              <Face src={x.r.photo} name={x.r.name} className={`size-[30px] flex-none rounded-[6px] text-[12px] ${dim ? "opacity-70 grayscale" : ""}`} />
              {colour && <i aria-hidden className="size-2 flex-none rounded-[1px]" style={{ background: colour }} />}
              <span className="grid min-w-0">
                <b className={`truncate text-[15px] font-bold leading-tight ${dim ? "text-muted-foreground" : ""}`}>{x.r.short}</b>
                {dim && x.r.left && <small className="type-caption text-[12px] tracking-[0.04em] text-live">{x.r.left.replace(/^Out /, "")}</small>}
              </span>
            </button>
          </span>
          {cols2.map((c) => {
            const val = c.get(x);
            const zero = !val;
            return (
              <span key={c.id} role="cell" className={`type-num pr-1.5 text-right text-[17px] ${zero || dim ? "text-muted-foreground" : ""}`}>
                {fmt(c, val)}
              </span>
            );
          })}
          <span aria-hidden />
        </div>
      );
    };
    return (
      <div ref={box} data-stat-table={chip.key} data-calm style={{ ["--pad" as string]: `${pad}px` }}>
        <ChipRow chips={chips} value={chip.key} pad={pad} onPick={(k) => (setChipKey(k), setSort(null))} />
        <div className={`mt-1.5 grid gap-2 ${hasWho ? "grid-cols-2" : "grid-cols-1"}`}>
          {hasWho && <CalmButton which="who" words={whoWords} narrowed={whoNarrowed} open={calmPanel === "who"} label="Who's listed" onToggle={() => setCalmPanel(calmPanel === "who" ? null : "who")} />}
          <CalmButton which="when" words={whenWords} narrowed={whenNarrowed} open={calmPanel === "when"} label="When" onToggle={() => setCalmPanel(calmPanel === "when" ? null : "when")} />
        </div>
        {calmPanel === "who" && (
          <CalmPanel which="who">
            {leaves && <CalmChoices label="Who" data="stat-who" value={whoId} options={(["in", "all"] as Who[]).map((w) => ({ id: w, label: w === "in" ? "Still in" : "Everyone" }))} onPick={setWho} />}
            {calm.groups.length > 0 && <CalmChoices label={groupWord} data="stat-group" value={grp ?? "all"} options={[{ id: "all", label: "All" }, ...calm.groups.map((g) => ({ id: g.name, label: g.name }))]} onPick={(g) => setGrp(g === "all" ? null : g)} />}
          </CalmPanel>
        )}
        {calmPanel === "when" && (
          <CalmPanel which="when" className="px-3 pb-2 pt-0">
            <SpanPanel span={[a, b]} seen={top} latest={tonightN ?? latest} turns={turns} pad={12} presets={presets} tonight={tonightN != null && calm.tonight ? { n: tonightN, at: calm.tonight.at } : null} onPick={(s) => setSpan(s[0] === 1 && s[1] === top ? null : s)} />
          </CalmPanel>
        )}
        <div role="table" aria-label={`${chip.label}, ${col.label}`} className="mt-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" style={{ marginLeft: -pad, marginRight: -pad }}>
          <div role="row" className="grid min-h-[46px] w-max min-w-full items-end pb-1.5" style={{ gridTemplateColumns: grid }}>
            <span role="columnheader" className="sticky left-0 z-[1] self-stretch pb-0.5 pt-5 text-[12.5px] text-muted-foreground" style={{ background: ground, paddingLeft: pad + 38 }}>
              {word}
            </span>
            {cols2.map((c) => {
              const on = c.id === col.id;
              const words = fullWords(c.label, chip.label);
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
                  <span className="line-clamp-3 [overflow-wrap:anywhere]">
                    {words}
                    {on && <ChevronDown className={`ml-0.5 inline size-3 align-[-2px] ${desc ? "" : "rotate-180"}`} strokeWidth={3} aria-hidden />}
                  </span>
                </button>
              );
            })}
            <span aria-hidden />
          </div>
          {ranked.map(calmRow)}
          {rest.map(calmRow)}
        </div>
        {scrollsC && <p className="pt-2 text-[12.5px] text-muted-foreground">{cols2.length - fitC} more {cols2.length - fitC === 1 ? "column" : "columns"}: swipe the table</p>}
        {!listed.length && <p className="py-4 text-[14px] text-muted-foreground">Nobody here.</p>}
      </div>
    );
  }

  return (
    <div ref={box} data-stat-table={chip.key} style={{ ["--pad" as string]: `${pad}px` }}>
      {/* What's counted. */}
      <ChipRow chips={chips} value={chip.key} pad={pad} onPick={(k) => (setChipKey(k), setSort(null))} />
      {/* Who's listed, and when. */}
      <div className="mt-1 flex items-center justify-between gap-2">
        <div role="radiogroup" aria-label="Who's listed" className={`inline-flex rounded-[6px] p-[3px] ${surface === "page" ? "bg-card" : "bg-background"}`}>
          {who.map((o) => (
            <button key={o.id} type="button" role="radio" aria-checked={whoId === o.id} data-stat-who={o.id} onClick={() => setWho(o.id)} className={`relative h-8 rounded-[4px] px-3 text-[15px] font-semibold after:absolute after:inset-x-0 after:-inset-y-[5px] ${whoId === o.id ? "bg-secondary text-foreground" : "text-muted-foreground"}`}>
              {o.label}
            </button>
          ))}
        </div>
        <span className={`inline-flex items-stretch rounded-[6px] ${sw.narrowed ? "bg-foreground" : "shadow-[inset_0_0_0_1px_var(--edge)]"}`} data-span={sw.narrowed ? "narrowed" : "season"}>
          <button type="button" data-span-button aria-expanded={panel} aria-label={`Episodes counted: ${sw.label}`} onClick={() => setPanel((o) => !o)} className={`relative inline-flex h-[38px] items-center gap-1 whitespace-nowrap pl-3 text-[15px] font-bold tabular-nums after:absolute after:inset-x-0 after:-inset-y-[5px] ${sw.narrowed ? "pr-1.5 text-background" : "pr-2 text-foreground"}`}>
            {sw.label}
            <ChevronDown className={`size-[18px] transition-transform duration-200 ${panel ? "rotate-180" : ""}`} aria-hidden />
          </button>
          {sw.narrowed && (
            <button type="button" data-span-reset aria-label="Back to the season so far" onClick={() => setSpan(null)} className="grid w-[38px] place-items-center border-l border-background/25 text-background">
              <X className="size-4" strokeWidth={2.6} aria-hidden />
            </button>
          )}
        </span>
      </div>
      {panel && <SpanPanel span={[a, b]} seen={seen} latest={latest} turns={turns} pad={pad} onPick={(s, keep) => (setSpan(s[0] === 1 && s[1] === seen ? null : s), setPanel(keep))} />}
      <p data-stat-caption className="mt-2.5 truncate text-[13px] text-muted-foreground">
        <b className="font-bold text-foreground">{col.short}</b>
        {col.label.toLowerCase() !== col.short.toLowerCase() ? ` · ${col.label.charAt(0).toLowerCase()}${col.label.slice(1)}` : ""} · {desc ? "most" : "fewest"} first
      </p>
      <div role="table" aria-label={`${chip.label}, ${col.label}`} className="mt-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" style={{ marginLeft: -pad, marginRight: -pad }}>
        <div role="row" className="grid min-h-[34px] w-max min-w-full items-center text-[10.5px] font-bold uppercase tracking-[0.03em] text-muted-foreground" style={{ gridTemplateColumns: cols }}>
          <span role="columnheader" className="sticky left-0 z-[1] flex items-center gap-2 self-stretch pr-2" style={{ background: ground, paddingLeft: pad }}>
            <span className="w-[18px] text-right">#</span>
            <span>{word}</span>
          </span>
          <button type="button" role="columnheader" aria-sort={desc ? "descending" : "ascending"} aria-label={`${col.label}, ${desc ? "most" : "fewest"} first: tap to flip`} data-stat-sorted={col.id} onClick={() => setSort({ col: col.id, flip: !flip })} className="self-stretch py-1 pr-0.5 text-right uppercase leading-[1.15] text-foreground">
            {col.short}
            {desc ? <ArrowDown className="ml-px inline size-3 align-[-1px]" strokeWidth={2.6} aria-hidden /> : <ArrowUp className="ml-px inline size-3 align-[-1px]" strokeWidth={2.6} aria-hidden />}
          </button>
          {others.map((c) => (
            <button key={c.id} type="button" role="columnheader" aria-sort="none" aria-label={`Sort by ${c.label}`} data-stat-col={c.id} onClick={() => setSort({ col: c.id, flip: false })} className={`self-stretch py-1 text-right uppercase leading-[1.15] ${scrolls ? "pr-4" : "pr-0.5"}`}>
              {c.short}
            </button>
          ))}
          <span role="columnheader" className="sticky right-0 self-stretch" style={{ background: ground }} />
        </div>
        {body}
        {rest.map((x) => line(x, null))}
      </div>
      {!listed.length && <p className="py-4 text-[14px] text-muted-foreground">Nobody here{whoId === "free" ? " is on nobody's team" : ""}.</p>}
    </div>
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
export function CalmPanel({ which, className = "grid gap-2.5 p-3", children }: { which: string; className?: string; children: ReactNode }) {
  return (
    <div data-calm-panel={which} className={`mt-2 rounded-[8px] bg-background/50 ${className}`}>
      {children}
    </div>
  );
}

/** One choice in a calm panel: its word, then pills (a tap applies at once). `data`: each pill's attribute ("stat-who": data-stat-who). */
export function CalmChoices<T extends string>({ label, data, value, options, onPick }: { label: string; data: string; value: T; options: { id: T; label: ReactNode }[]; onPick: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-[46px_1fr] items-center gap-2">
      <span className="text-[13.5px] capitalize text-muted-foreground">{label}</span>
      <span className="flex flex-wrap gap-1">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={value === o.id}
            {...{ [`data-${data}`]: o.id }}
            onClick={() => onPick(o.id)}
            className={`nd-press relative inline-flex h-9 flex-none items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[14px] font-semibold after:absolute after:inset-x-0 after:-inset-y-[4px] ${value === o.id ? "bg-foreground text-background" : "text-foreground outline-1 -outline-offset-1 outline-edge"}`}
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
        <button key={c.key} type="button" role="tab" aria-selected={c.key === value} data-stat-chip={c.key} onClick={() => c.key !== value && onPick(c.key)} className={`relative h-[34px] flex-none whitespace-nowrap rounded-full px-3.5 text-[15px] font-semibold after:absolute after:inset-x-0 after:-inset-y-[5px] ${c.key === value ? "bg-foreground text-background" : "bg-secondary text-foreground"}`}>
          {c.label}
        </button>
      ))}
    </div>
  );
}

/** When: what's counted in words, presets (a tap closes the panel), and a stop per episode you've watched: a tap counts that one
 *  episode, a second makes the range between them. Never past your mark; episodes aired since stand dimmed, "count once you've
 *  watched". Past 12 episodes the stops narrow to a track, numbered every 5th and at the span's ends. */
function SpanPanel({ span, seen, latest, turns, pad, onPick, presets, tonight = null }: { span: [number, number]; seen: number; latest: number | null; turns: { label: string; from: number }[]; pad: number; onPick: (s: [number, number], keep: boolean) => void; presets?: [string, number, number][]; tonight?: { n: number; at: string } | null }) {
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
        <span key={e} aria-hidden className="relative grid min-h-[52px] justify-items-center gap-2 pt-3 text-[13px] text-muted-foreground opacity-40">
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
      <button key={e} type="button" data-span-stop={e} aria-label={a === b && e !== a ? `Count episodes ${x} to ${y}` : `Count episode ${e}`} onClick={() => onPick([x, y], true)} className={`relative grid min-h-[52px] justify-items-center gap-2 pt-3 text-[13px] tabular-nums ${end || inside ? "font-bold text-foreground" : "text-muted-foreground"}`}>
        <i aria-hidden className={`block rounded-full ${end ? (many ? "-my-0.5 size-6" : "-my-1 size-7") + " bg-foreground shadow-[0_0_0_5px_rgba(244,242,248,.16)]" : inside ? "my-[5px] size-2.5 bg-foreground" : many ? "size-3.5 bg-background shadow-[inset_0_0_0_2px_var(--edge)]" : "size-5 bg-background shadow-[inset_0_0_0_2px_var(--edge)]"}`} />
        {label && <small>{tonight && e === tonight.n ? "Tonight" : e}</small>}
      </button>
    );
  }
  return (
    <div data-span-panel className="mt-3 border-t border-border pt-3">
      <p className="text-[15px] text-muted-foreground">
        <b className="text-foreground tabular-nums">{tonight ? tonightWords(a, b, tonight.n) : rangeWords(a, b)}</b>
        {tonight && b >= tonight.n ? "" : ` · ${b - a + 1 === 1 ? "1 episode" : `${b - a + 1} episodes`} counted`}
        {behind}
      </p>
      <div className="mt-2 flex gap-1.5 overflow-x-auto py-[5px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" style={{ marginLeft: -pad, marginRight: -pad, paddingLeft: pad, paddingRight: pad }}>
        {(presets ?? presetsOf(seen, turns)).map(([w, x, y]) => (
          <button key={w} type="button" data-span-preset={w} onClick={() => onPick([x, y], false)} className={`relative h-[34px] flex-none whitespace-nowrap rounded-full px-3 text-[15px] font-semibold after:absolute after:inset-x-0 after:-inset-y-[5px] ${x === a && y === b ? "bg-foreground text-background" : "bg-secondary text-foreground"}`}>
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
      <p className="mt-1.5 text-[13px] text-muted-foreground">{a === b ? "Tap another episode to count a range" : "Tap an episode to count just that one"}</p>
    </div>
  );
}
