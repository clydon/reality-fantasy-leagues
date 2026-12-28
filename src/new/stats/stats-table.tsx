"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Check, ChevronDown, ChevronUp } from "lucide-react";
import { barOf, shown, sortRows, valueOf, type StatsTable, type TableChip, type TableCol, type TableRow } from "@/lib/stats/table";
import { TeamMark } from "../sports/parts";
import { fullWords } from "@/lib/stats/words";
import { Face } from "../show/parts";

// The stats table (docs/PLAN-player-stats.md Phase 2; the journey's "One table part"; the mock's .chips, .scope, .thead, .trow):
// one part for a sport's league and a show's cast, in the league's Players tab, the show's Cast tab (Faces · Stats) and every pick's
// Stats side. It draws what the server says (src/lib/stats/table.ts): the chips, a scope the caller owns, one line saying what's
// counted, and the rows sorted on one column (a header tap sorts; again flips; a long press says the column's full name). A row:
// rank, face and name (opening the person), the sorted number big with a bar against the leader, its neighbours small, and a ring
// when the row can answer a pick (a ring picks; the name opens: a tap to learn never picks). More than three columns scroll sideways
// under the name, which stays. Rows that aren't ranked (counted too little, out) wait under a fold.

export interface TableSort {
  col: string;
  flip: boolean;
}

export interface TablePick {
  /** Why a row can't answer the pick (out, used, not in this game), or null when it can. */
  why: (row: TableRow) => string | null;
  picked: (row: TableRow) => boolean;
  onToggle: (row: TableRow) => void;
}

/**
 * A column's first sort: at a pick, the server's way (a survival pick's "Survived votes" fewest first); browsing (the Players tab, the
 * Cast tab), a count most first whichever way is better for the person, so the season reads as it happened; a rate (an ERA, a
 * completion rate) its own way, best first.
 */
/** A name's longest word: a step down at 10 letters, another at 12 ("Antetokounmpo" whole at 390, never "Antetokounm / po": lane 6
 *  part 37, the Players tab by surname). */
const longWord = (name: string) => Math.max(...name.split(/[\s-]+/).map((w) => w.length));
/** The same with a two-digit number after a one-word name, which keeps its line ("McCaffrey #23" broke between its digits). */
const nameLen = (r: TableRow) => longWord(r.short) + (r.number && r.number.length > 1 && !/\s/.test(r.short) ? 1 : 0);

export function firstSort(col: TableCol, browse: boolean): TableSort {
  return { col: col.id, flip: browse && col.better === "lower" && !col.per };
}

/**
 * The columns' widths (the user, 2026-11-30: "the main column needs to be smaller, no more than half, maybe 40%"): the name column
 * 42% of the screen (40% left a long surname, "Merriweather", no line of its own beside the rank and face), the numbers sharing
 * what's left, each at least wide enough for a head of two short words on up to three lines; more columns than fit scroll sideways
 * under the name.
 */
const NAME_COL = "w-[var(--name-w)] flex-none";
const FIRST_COL = "w-[var(--col-w)] flex-none";
const NUM_COL = "w-[var(--col-w)] flex-none";
/** A number column's least width: a head's longest word ("CANCELLED") whole. */
const COL_MIN = 72;

/**
 * The columns' widths for a table this wide: the name 42% (150 to 220 px; the user, 2026-11-30); then as many number columns as fit
 * whole, sharing every pixel left, so the next one starts exactly at the edge (under the Pick column when there is one), never half
 * shown with its head cut; all of them when they fit.
 */
function widths(w: number, n: number, pick: boolean): { name: number; col: number; total: number } {
  const name = Math.min(220, Math.max(150, Math.round(w * 0.42)));
  const avail = Math.max(COL_MIN, w - name - (pick ? 48 : 0));
  const fit = Math.max(1, Math.min(n, Math.floor(avail / COL_MIN)));
  const col = avail / fit;
  return { name, col, total: name + n * col + (pick ? 48 : 0) };
}

/** The ranked rows shown before "Show more". */
const PAGE = 50;
/** A long press on a column's head says its full name. */
const PRESS_MS = 450;

/** A team's abbreviation on its colour, small, beside a player's position or his game. */
export function TeamTag({ label, colour }: { label: string; colour: string | null | undefined }) {
  return <TeamMark abbr={label} color={colour?.replace(/^#/, "")} size="xs" className="!inline-grid !h-[15px] !w-[27px] !rounded-[2px] ![clip-path:none] [&>svg]:!h-[60%] [&>svg]:!w-[88%]" />;
}

/** A row's tag: a team's abbreviation on its colour, or a group's colour square and name. */
export function RowTag({ row, sport }: { row: TableRow; sport: boolean }) {
  const t = row.tag;
  if (!t) return null;
  if (sport) return <TeamTag label={t.label} colour={t.colour} />;
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <i aria-hidden className="size-2 flex-none rounded-[1px]" style={{ background: t.colour ?? "var(--muted-foreground)" }} />
      <span className="truncate">{t.label}</span>
    </span>
  );
}

/** Pick · Stats, and the Cast tab's Faces · Stats: two halves, the chosen one bone (the mock's .seg). */
export function TwoWay<T extends string>({ value, options, onPick, label, data, small = false }: { value: T; options: { id: T; label: ReactNode }[]; onPick: (v: T) => void; label: string; data: string; small?: boolean }) {
  return (
    <div role="radiogroup" aria-label={label} {...{ [`data-${data}`]: value }} className={`grid grid-cols-2 gap-[3px] rounded-[8px] bg-panel-menu p-[3px] ${small ? "h-9 [&>button]:px-2.5 [&>button]:text-body-small" : "h-10"}`}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          data-two-way={o.id}
          onClick={() => value !== o.id && onPick(o.id)}
          className={`nd-press flex min-w-0 items-center justify-center gap-1.5 truncate rounded-[6px] px-2 text-row font-bold transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground ${value === o.id ? "chosen" : "text-muted-foreground"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** The chips (a sport's categories, a show's parts), sideways when they don't fit. */
export function TableChips({ chips, value, onPick, label, tall = false, again = false }: { chips: TableChip[]; value: string; onPick: (key: string) => void; label: string; /** 44 px, a page's own row of them. */ tall?: boolean; /** The chosen one still answers a tap (back to the start of its list). */ again?: boolean }) {
  const row = useRef<HTMLDivElement>(null);
  // The chosen chip in view (a pick opens on its number's chip, which may be past the first few).
  useEffect(() => {
    const el = row.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    const box = row.current;
    if (!el || !box) return;
    const left = el.offsetLeft - box.offsetLeft;
    if (left < box.scrollLeft || left + el.offsetWidth > box.scrollLeft + box.clientWidth) box.scrollLeft = Math.max(0, left - 16);
  }, [value]);
  return (
    <div ref={row} role="group" aria-label={label} className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {chips.map((c) => (
        <button
          key={c.key}
          type="button"
          aria-pressed={c.key === value}
          data-table-chip={c.key}
          onClick={() => (again || c.key !== value) && onPick(c.key)}
          className={`nd-press ${tall ? "h-11" : "h-9"} flex-none rounded-[3px] px-3.5 text-body-small font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground ${c.key === value ? "chosen" : "outline-1 -outline-offset-1 outline-edge"}`}
        >
          {c.label}
        </button>
      ))}
    </div>
  );
}

/**
 * The table: `rows` already scoped by the caller (this game's teams, who's still in), sorted here on `sort` within `chip`.
 * `ground`: the surface it sits on (the sticky name column wears it): bg-background on a page, bg-card in a sheet.
 */
export function StatsTableView({
  table,
  chip,
  rows,
  sort,
  onSort,
  onOpen,
  pick,
  sport,
  ground = "bg-background",
  restLabel,
  restOpen = false,
  nobody = "Nobody to show here yet.",
  data = "stats-table",
  bars = true,
  mark,
  look,
}: {
  table: StatsTable;
  chip: TableChip;
  rows: TableRow[];
  sort: TableSort;
  onSort: (s: TableSort) => void;
  onOpen: (row: TableRow) => void;
  pick?: TablePick | null;
  sport: boolean;
  ground?: string;
  restLabel?: (n: number) => string;
  /** The fold open whatever was chosen (a search shows every match). */
  restOpen?: boolean;
  /** What an empty table says. */
  nobody?: string;
  data?: string;
  /** The bar under each row against the leader; false where the list is read as rows (a league's Players). */
  bars?: boolean;
  /** Beside a row's team and position (hurt, whose he is). */
  mark?: (row: TableRow) => ReactNode;
  /** Where a tap on a row picks them: the i on their face, to their card (face/peek.tsx). */
  look?: (row: TableRow) => ReactNode;
}) {
  const col = chip.cols.find((c) => c.id === sort.col) ?? chip.cols[0];
  const then = chip.cols.find((c) => c.id !== col.id) ?? null;
  const sorted = useMemo(() => sortRows(rows, chip, col, { flip: sort.flip, then }), [rows, chip, col, sort.flip, then]);
  const ranked = sorted.filter((x) => x.rank !== null);
  const rest = sorted.filter((x) => x.rank === null);
  // How many ranked rows show: a new chip or sort starts at the first page again.
  const view = `${chip.key}|${col.id}|${sort.flip}`;
  const [paged, setPaged] = useState({ view, n: PAGE });
  const more = paged.view === view ? paged.n : PAGE;
  const setMore = (f: (n: number) => number) => setPaged({ view, n: f(more) });
  const [folded, setOpen] = useState(false);
  const open = folded || restOpen;
  const [explain, setExplain] = useState<TableCol | null>(null);
  useEffect(() => {
    if (!explain) return;
    const t = setTimeout(() => setExplain(null), 3500);
    return () => clearTimeout(t);
  }, [explain]);
  // The table's width, measured (before it's measured, a phone's), for the columns' widths.
  const box = useRef<HTMLDivElement>(null);
  const [boxW, setBoxW] = useState(390);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBoxW(el.clientWidth || 390));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const size = widths(boxW, chip.cols.length, !!pick);
  const values = ranked.map((x) => x.value);
  const leader = ranked[0]?.value ?? null;
  const cols = chip.cols;
  const lower = (col.better === "lower") !== sort.flip;
  const show = (xs: typeof sorted) =>
    xs.map((x) => (
      <Row key={x.row.id} x={x} cols={cols} col={col} mark={mark} look={look} bar={bars && x.rank !== null ? barOf(sort.flip ? { ...col, better: col.better === "higher" ? "lower" : "higher" } : col, x.value, values) : 0} leader={x.rank === 1 && leader !== null} pick={pick ?? null} onOpen={onOpen} sport={sport} ground={ground} lowFirst={lower} />
    ));
  return (
    <div data-stats={data} data-chip={chip.key} data-sort={col.id} className="relative -mx-4">
      {explain && (
        <p role="status" data-col-explain className="mx-4 mb-1.5 rounded-[6px] bg-secondary px-3 py-2 text-detail">
          <b className="font-bold">{explain.short}</b> · {explain.label}
        </p>
      )}
      <div ref={box} className="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {/* As wide as the screen, or wider when the columns need it (they scroll under the name): explicit, so heads wrap. */}
        <div style={{ width: Math.max(boxW, size.total), "--name-w": `${size.name}px`, "--col-w": `${size.col}px` } as CSSProperties}>
          <div role="row" className="flex h-11 items-stretch border-b border-border text-[11.5px] font-bold uppercase tracking-[0.04em] text-muted-foreground">
            <div className={`sticky left-0 z-[2] flex ${NAME_COL} items-center gap-1 pl-3 ${ground}`}>
              <span className="w-4 text-right">#</span>
              <span className="pl-[34px]">{table.word}</span>
            </div>
            {cols.map((c, i) => {
              const on = c.id === col.id;
              return (
                <HeadButton
                  key={c.id}
                  col={c}
                  on={on}
                  lower={on ? lower : c.better === "lower"}
                  first={i === 0}
                  words={sport ? null : fullWords(c.label, chip.label)}
                  onSort={() => onSort(on ? { col: c.id, flip: !sort.flip } : firstSort(c, !pick))}
                  onExplain={() => setExplain(c)}
                />
              );
            })}
            {pick && <div className={`sticky right-0 z-[2] flex w-12 flex-none items-center justify-center ${ground}`}>Pick</div>}
          </div>
          {ranked.length === 0 && rest.length === 0 && <p className="px-4 py-6 text-detail text-muted-foreground">{nobody}</p>}
          {show(ranked.slice(0, more))}
          {ranked.length > more && (
            <button type="button" data-show-more onClick={() => setMore((n) => n + PAGE)} className="nd-press flex min-h-12 w-full items-center justify-center border-b border-border text-body-small font-semibold text-muted-foreground">
              Show {Math.min(PAGE, ranked.length - more)} more
            </button>
          )}
          {rest.length > 0 && (
            <>
              <button
                type="button"
                data-table-rest
                aria-expanded={open}
                onClick={() => setOpen((v) => !v)}
                className="nd-press sticky left-0 flex min-h-12 w-full items-center justify-between border-b border-border px-4 text-body-small font-semibold text-muted-foreground"
                style={{ maxWidth: "100vw" }}
              >
                <span>{restLabel ? restLabel(rest.length) : `Not ranked · ${rest.length}`}</span>
                <ChevronDown className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
              </button>
              {open && show(rest)}
            </>
          )}
        </div>
      </div>
      {size.total > boxW + 1 && <span aria-hidden className="pointer-events-none absolute bottom-0 right-0 top-0 z-[3] w-6 bg-gradient-to-l from-[color-mix(in_oklab,var(--background)_80%,transparent)] to-transparent" />}
    </div>
  );
}

function HeadButton({ col, on, lower, first, words, onSort, onExplain }: { col: TableCol; on: boolean; lower: boolean; first: boolean; words: string | null; onSort: () => void; onExplain: () => void }) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pressed = useRef(false);
  const Arrow = lower ? ChevronUp : ChevronDown;
  return (
    <button
      type="button"
      role="columnheader"
      aria-sort={on ? (lower ? "ascending" : "descending") : "none"}
      aria-label={`Sort by ${col.label.toLowerCase()}${on ? `, sorted ${lower ? "fewest" : "most"} first` : ""}`}
      data-sort-col={col.id}
      onPointerDown={() => {
        pressed.current = false;
        timer.current = setTimeout(() => {
          pressed.current = true;
          onExplain();
        }, PRESS_MS);
      }}
      onPointerUp={() => timer.current && clearTimeout(timer.current)}
      onPointerLeave={() => timer.current && clearTimeout(timer.current)}
      onContextMenu={(e) => {
        e.preventDefault();
        onExplain();
      }}
      onClick={() => {
        if (pressed.current) return;
        onSort();
      }}
      className={`flex items-center justify-end gap-0.5 pr-1.5 text-right ${words ? "text-[11.5px] font-semibold normal-case leading-[1.15] tracking-normal" : "text-badge uppercase leading-[1.1] tracking-[0.03em]"} ${first ? FIRST_COL : NUM_COL} ${on ? "text-foreground" : ""}`}
    >
      {/* A sport's abbreviation (a fan knows YDS); a show's column in full words, three lines at most, the sorted one whole. */}
      <span className={`[overflow-wrap:normal] [word-break:normal] ${on && words ? "" : "line-clamp-3"}`}>{words ?? col.short}</span>
      {on && <Arrow className="size-3 flex-none stroke-[3]" aria-hidden />}
    </button>
  );
}

function Row({ x, cols, col, bar, leader, pick, onOpen, sport, ground, lowFirst, mark, look }: { look?: (row: TableRow) => ReactNode; mark?: (row: TableRow) => ReactNode; x: { row: TableRow; value: number | null; rank: number | null }; cols: TableCol[]; col: TableCol; bar: number; leader: boolean; pick: TablePick | null; onOpen: (row: TableRow) => void; sport: boolean; ground: string; lowFirst: boolean }) {
  const r = x.row;
  const why = pick?.why(r) ?? null;
  const picked = pick?.picked(r) ?? false;
  const dim = !!r.out || (!!pick && !!why);
  const say = `${r.name}${r.sub ? `, ${r.sub}` : ""}, ${shown(col, x.value)} ${col.label.toLowerCase()}${x.rank ? `, ${ordinal(x.rank)}` : ""}`;
  return (
    <div role="row" data-row={r.id} data-picked={picked ? "" : undefined} className={`relative flex min-h-14 items-stretch border-b border-border ${dim ? "opacity-55" : ""}`}>
      <div className={`sticky left-0 z-[1] flex ${NAME_COL} items-center ${ground}`}>
        <button type="button" data-open-row={r.id} aria-label={`${say}. Open`} onClick={() => onOpen(r)} className="nd-press flex h-full min-h-14 w-full min-w-0 items-center gap-1 pl-3 pr-1.5 text-left">
          <span className="w-4 flex-none text-right text-detail tabular-nums text-muted-foreground">{x.rank !== null && !(x.value === 0 && !lowFirst) ? x.rank : ""}</span>
          <Face src={r.photo} name={r.short} out={!!r.left} className="size-[30px] flex-none rounded-[5px] bg-secondary" />
          <span className="min-w-0 pl-0.5">
            {/* A long word ("Merriweather") a size down so it keeps a line of its own; past that it breaks, never cut short. */}
            <b className={`line-clamp-3 hyphens-auto font-bold leading-[1.15] [overflow-wrap:anywhere] ${nameLen(r) >= 12 ? "text-badge" : nameLen(r) >= 10 ? "text-detail" : "text-row"}`}>
              {r.short}
              {r.number ? <span className="type-num ml-1 whitespace-nowrap font-normal text-muted-foreground">#{r.number}</span> : null}
            </b>
            <small className="mt-px flex min-w-0 items-center gap-[5px] whitespace-nowrap text-[12px] text-muted-foreground">
              {r.left && !sport ? (
                // Out: their group's colour square, then when (the group's name would crowd the line).
                <span className="inline-flex min-w-0 items-center gap-1.5">
                  <i aria-hidden className="size-2 flex-none rounded-[1px]" style={{ background: r.tag?.colour ?? "var(--muted-foreground)" }} />
                  <span className="truncate">{r.left}</span>
                </span>
              ) : (
                <>
                  <RowTag row={r} sport={sport} />
                  {r.sub && <span className="truncate">{r.sub}</span>}
                  {r.out && <span className="truncate">{r.sub || r.tag ? "· " : ""}{r.out}</span>}
                  {mark?.(r)}
                </>
              )}
            </small>
          </span>
        </button>
        {look?.(r)}
      </div>
      {cols.map((c, i) => {
        const v = c.id === col.id ? x.value : valueOf(c, r);
        const zero = v === 0 || v === null;
        return (
          <div key={c.id} role="cell" className={`flex items-center justify-end pr-1.5 ${i === 0 ? FIRST_COL : NUM_COL}`}>
            {c.id === col.id ? (
              <b className={`type-num text-num ${zero ? "text-muted-foreground" : ""}`}>{shown(c, v)}</b>
            ) : zero ? (
              <span aria-label="none" className="text-row text-edge">·</span>
            ) : (
              <span className="text-row font-semibold tabular-nums text-muted-foreground">{shown(c, v)}</span>
            )}
          </div>
        );
      })}
      {/* The bar against the leader, under the name and the numbers (to the ring's edge). */}
      {bar > 0 && <i aria-hidden className={`pointer-events-none absolute bottom-[-1px] left-[62px] z-[2] block rounded-[2px] ${leader || picked ? "h-1 bg-foreground" : "h-[3px] bg-edge"}`} style={{ width: `calc((100% - 62px - ${pick ? 48 : 12}px) * ${Math.min(1, bar).toFixed(3)})` }} />}
      {pick && (
        <div className={`sticky right-0 z-[1] flex w-12 flex-none items-center justify-center ${ground}`}>
          {!why || picked ? (
            <button type="button" aria-pressed={picked} aria-label={`Pick ${r.name}`} data-ring={r.id} onClick={() => pick.onToggle(r)} className="grid size-11 place-items-center">
              <i aria-hidden className={`grid size-7 place-items-center rounded-full transition-[background,box-shadow] duration-[120ms] ${picked ? "bg-foreground text-background" : "shadow-[inset_0_0_0_2px_var(--edge)]"}`}>
                {picked && <Check className="size-4 stroke-[3]" />}
              </i>
            </button>
          ) : (
            <span className="sr-only">{why}</span>
          )}
        </div>
      )}
    </div>
  );
}

const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
