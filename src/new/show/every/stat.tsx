"use client";

// One stat of the season (docs/PLAN-every-stat.md): Totals (who has the most, and on which nights), By episode (each person's nights), or who
// voted for whom; and someone on that stat, a night at a time, in a sheet.
import { useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronDown, ChevronLeft, ChevronRight, List, Plus, SlidersHorizontal, UserRound } from "lucide-react";
import {
  VOTES, allOf, alsoOn, isPoints, missingOf, nightNumber, nightsOf, numberOf, placeWords, rankOf, topOf, unitOf, valueOf,
  type Cell, type Person, type Standing, type Stat,
} from "@/lib/stats/every";
import { listed } from "../record/moments";
import { useNav } from "../../nav";
import { paths } from "../../routes";
import { CalmChoices, SpanPanel, presetsOf, rangeWords } from "../../stats/stat-table";
import { FitName, roomFor } from "../../ui/fit-line";
import { Sheet } from "../../ui/sheet";
import { PlateLine, StatList, useRanks } from "./home";
import { Door, FaceRow, INK, MISS, Pic, RAMP, SubBar, UNKNOWN, keepBy, keepLately, press, readBy, readLately, useBring, useSeat, useSeatKey, useWidth, type Ctx, type Seat } from "./pieces";

export function StatPage({ ctx, s }: { ctx: Ctx; s: Stat }) {
  const { book, show, seasonId } = ctx;
  const nav = useNav();
  const params = useSearchParams();
  const who = book.who.has(params.get("who") ?? "") ? params.get("who") : null;
  const night = Number(params.get("ep")) || null;
  const asked = params.get("by");
  const [start] = useState((): Seat => ({ by: asked === "episode" || asked === "totals" ? asked : readBy(), open: who && params.get("sheet") ? { name: who, ep: night } : null }));
  const [seat, setSeat] = useSeat(useSeatKey(paths.stat(seasonId, s.key)), start);
  useEffect(() => keepLately(seasonId, s.key), [seasonId, s.key]);
  const by = seat.by ?? "totals";
  const of = seat.who ?? "all";
  const whole = useMemo((): [number, number] => [1, book.mark], [book.mark]);
  const span = seat.span && seat.span[1] <= book.mark ? seat.span : whole;
  const [picking, setPicking] = useState(false);
  const [filter, setFilter] = useState(false);
  const eps = useMemo(() => allOf(span[1]).slice(span[0] - 1), [span]);
  const people = useMemo(() => (of === "all" ? book.people : book.people.filter((x) => !x.home)), [of, book]);
  const rank = useMemo(() => rankOf(s, people, eps), [s, people, eps]);
  const presets = presetsOf(book.mark, book.turns).map(([w, a, b]): [string, number, number] => [w === "Season so far" && ctx.complete ? "Whole season" : w, a, b]);
  const when = presets.find(([, a, b]) => a === span[0] && b === span[1])?.[0] ?? rangeWords(span[0], span[1]);
  const narrowed = of !== "all" || span[0] !== 1 || span[1] !== book.mark;
  const faces = s.unit === "faces";
  // Whoever had left before anyone did it never had the chance.
  const first = eps.find((e) => rank.some((r) => valueOf(s.cell(r.name, e)))) ?? 1;
  const without = people.filter((x) => !rank.some((r) => r.name === x.name));
  const none = without.filter((x) => x.last >= first);
  const out = missingOf(s, people, eps);
  // Once all season: who and when is the whole answer.
  const hits = rank.length === 1 && s.unit === "once" ? eps.filter((e) => valueOf(s.cell(rank[0].name, e))) : [];
  const once = hits.length === 1 ? hits[0] : null;
  // What isn't in is said where the stat is named: a total beside it would pass for final.
  const lacks = out.length ? `${out.length === 1 ? ctx.episode : `${ctx.episode}s`} ${listed(out.map(String), 9)} ${out.length === 1 ? "isn’t" : "aren’t"} in yet.` : "";
  const open = (name: string, ep: number | null = null) => setSeat({ open: { name, ep } });
  const order = useMemo(() => (faces ? people.slice().sort((a, b) => b.last - a.last || a.name.localeCompare(b.name)) : rank), [faces, people, rank]);
  const view: ViewProps = { ctx, s, eps, rank, people, open, lit: who, night };
  return (
    <section data-every-stat="stat" data-stat-page={s.key} className="pb-6">
      <SubBar ctx={ctx} />
      <div className="px-4 pt-2">
        <button type="button" data-stat-picker aria-haspopup="dialog" onClick={() => setPicking(true)} className={`${press} flex min-h-11 max-w-full items-center gap-2`}>
          <h1 className="type-title text-headline-card [overflow-wrap:anywhere] [text-wrap:balance]">{s.label}</h1>
          <span className="grid size-7 flex-none place-items-center rounded-[3px] bg-secondary">
            <ChevronDown className="size-5" aria-hidden />
          </span>
          <span className="sr-only">See another stat</span>
        </button>
        {(s.def || lacks) && (
          <p data-def className="type-small mt-0.5 text-muted-foreground">
            {s.def && `${s.def}. `}
            {lacks && <b className="font-semibold text-foreground">{lacks}</b>}
          </p>
        )}
      </div>
      <div className="mt-1 flex items-end justify-between gap-3 border-b border-border px-4">
        {faces || !rank.length ? (
          <span className="type-small flex min-h-11 items-center text-muted-foreground">{faces ? "Each face is who they voted for" : ""}</span>
        ) : once !== null ? (
          <span className="h-11" />
        ) : (
          <div role="tablist" aria-label="Count by" className="flex gap-5">
            {(["totals", "episode"] as const).map((k) => (
              <button
                key={k}
                type="button"
                role="tab"
                data-by={k}
                aria-selected={by === k}
                onClick={() => {
                  setSeat({ by: k });
                  keepBy(k);
                }}
                className={`nd-press type-row relative h-11 ${by === k ? "font-bold" : "text-muted-foreground"}`}
              >
                {k === "totals" ? "Totals" : `By ${ctx.episode.toLowerCase()}`}
                {by === k && <i aria-hidden className="absolute inset-x-0 bottom-0 h-[2px] bg-foreground" />}
              </button>
            ))}
          </div>
        )}
        <button type="button" data-filter onClick={() => setFilter(true)} aria-label={`Who and when: ${of === "all" ? "everyone" : "still in"}, ${when}`} className={`nd-press flex h-11 items-center gap-1.5 text-body-small font-semibold ${narrowed ? "" : "text-muted-foreground"}`}>
          <SlidersHorizontal className="size-4" aria-hidden />
          {of === "all" ? when : `Still in${when !== presets[0]?.[0] ? ` · ${when}` : ""}`}
        </button>
      </div>
      {!rank.length && !faces ? (
        <Nobody ctx={ctx} narrowed={narrowed} out={out} />
      ) : faces ? (
        <VoteChart {...view} order={order} />
      ) : once !== null ? (
        <Once {...view} ep={once} whole={!out.length} />
      ) : by === "totals" ? (
        <Totals {...view} />
      ) : (
        <SeasonGrid {...view} />
      )}
      {!faces && rank.length > 0 && none.length > 0 && <NoneRow s={s} none={none} yet={out.length > 0} gone={without.length - none.length} />}
      {picking && <Picker ctx={ctx} on={s.key} onClose={() => setPicking(false)} onStat={(key) => setTimeout(() => nav.replace(paths.stat(seasonId, key)), AFTER)} onPerson={(name) => nav.push(paths.person(seasonId, name))} />}
      <Sheet open={filter} onOpenChange={setFilter} title="Who and when">
        <div className="flex flex-col gap-4 pb-5 pt-1">
          {book.people.some((p) => p.home) && <CalmChoices label="Who" data="stat-of" value={of} options={[{ id: "all", label: "Everyone" }, { id: "in", label: ctx.complete ? "Reached the end" : "Still in" }]} onPick={(v) => setSeat({ who: v })} />}
          <SpanPanel span={span} seen={book.mark} latest={show.latestAired || null} turns={book.turns} pad={0} presets={presets} lacks={out.length} onPick={(next) => setSeat({ span: next })} />
        </div>
      </Sheet>
      {seat.open && <SpotSheet ctx={ctx} s={s} eps={eps} order={order.map((p) => p.name)} rank={rank} open={seat.open} onMove={(next) => setSeat({ open: next })} />}
    </section>
  );
}

/** Once a sheet's own entry is off the history (ui/sheet-history.ts): a page that takes this one's place takes the page's, not the sheet's. */
export const AFTER = 230;
/** Every stat, over the one you're on: another takes its place. */
export function Picker({ ctx, on, title = "Every stat", parts, onClose, onStat, onPerson }: { ctx: Ctx; on: string; title?: string; parts?: Ctx["book"]["parts"]; onClose: () => void; onStat: (key: string) => void; onPerson: (name: string) => void }) {
  const ranks = useRanks(ctx);
  const [q, setQ] = useState("");
  const [lately] = useState(() => readLately(ctx.seasonId).split(" "));
  const then = (go: () => void) => {
    onClose();
    go();
  };
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title={title} tall>
      <StatList ctx={ctx} ranks={ranks} parts={parts} q={q} setQ={setQ} lately={lately} on={on} onStat={(key) => then(() => key !== on && onStat(key))} onPerson={(name) => then(() => onPerson(name))} />
    </Sheet>
  );
}

interface ViewProps {
  ctx: Ctx;
  s: Stat;
  eps: number[];
  rank: Standing[];
  people: Person[];
  open: (name: string, ep?: number | null) => void;
  /** Opened from someone (their page, a card on Episodes): their row comes to the middle, that night of theirs marked. */
  lit: string | null;
  night: number | null;
}

// ---------- totals ----------

/** A night's step of green: the more of it there was, against the biggest night anyone had, the brighter. The bars' and the squares'. */
const stepOf = (v: number, top: number) => Math.min(4, Math.max(0, Math.ceil((v / top) * 5) - 1));

/** A total as a bar cut into its nights, on the scale everyone shares; the biggest nights brightest. */
function NightBar({ s, p, eps, top, night }: { s: Stat; p: Person; eps: number[]; top: number; /** The most anyone had in a night. */ night: number }) {
  const over = eps.filter((e) => e <= p.last);
  if (s.unit === "share")
    return (
      <span aria-hidden className="mt-1.5 flex h-1.5 max-w-full gap-0.5">
        {over
          .map((e) => s.cell(p.name, e).k)
          .filter((k) => k === "yes" || k === "miss")
          .map((k, i) => (
            <i key={i} className="block h-full w-3 min-w-0 rounded-[1px]" style={k === "yes" ? { background: RAMP[3] } : { boxShadow: MISS }} />
          ))}
      </span>
    );
  const nights = over.map((e) => Math.max(0, valueOf(s.cell(p.name, e)))).filter(Boolean);
  return (
    // One length a vote for every row, the leader's plate too.
    <span aria-hidden className="mt-1.5 flex h-1.5 w-[212px] max-w-full gap-0.5">
      {(s.most ? [Math.max(...nights)] : nights).map((v, i) => (
        <i key={i} className="block h-full min-w-px rounded-[1px]" style={{ width: `calc(${(v / top) * 100}% - 2px)`, background: s.unit === "count" ? RAMP[stepOf(v, night)] : RAMP[3] }} />
      ))}
    </span>
  );
}

function Totals(v: ViewProps) {
  const lead = topOf(v.s, v.rank);
  // One or two on top lead as a plate; three or more tied are just the first rows.
  const plates = lead.length < 3 && v.rank.length > lead.length ? lead.length : 0;
  const top = Math.max(...v.rank.map((r) => r.v));
  const night = Math.max(1, ...v.rank.flatMap((r) => v.eps.map((e) => valueOf(v.s.cell(r.name, e)))));
  return (
    <div data-totals>
      {v.rank.map((r, i) => (
        <Total key={r.name} {...v} r={r} big={i < plates} gap={i > 0 && i < plates} top={top} night={night} />
      ))}
    </div>
  );
}

function Total({ ctx, s, eps, open, lit, r, big, gap, top, night }: Omit<ViewProps, "night"> & { r: Standing; big: boolean; gap: boolean; top: number; night: number }) {
  const ref = useBring(r.name === lit);
  return (
    <button
      ref={ref}
      type="button"
      data-total={r.name}
      onClick={() => open(r.name)}
      className={`${press} flex w-full items-center ${big ? "min-h-[92px] gap-3.5 bg-plate pr-4 text-plate-foreground" : "min-h-[64px] gap-3 border-b border-border px-4"} ${gap ? "mt-0.5" : ""} ${r.name === lit && !big ? "bg-secondary" : ""}`}
    >
      {big ? (
        <span className="relative block w-[92px] flex-none self-stretch overflow-hidden">
          <Pic p={r} wide gone={r.grey} className="inset-0 [&>img]:object-[50%_12%]" />
        </span>
      ) : (
        <Pic p={r} size={44} gone={r.grey} />
      )}
      <span className="min-w-0 flex-1 py-2">
        {big ? <PlateLine>{r.first}</PlateLine> : <b className="type-row block">{r.first}</b>}
        <span className={`type-small block ${big ? "mt-1 text-plate-muted" : "text-muted-foreground"}`}>{nightsOf(s, r, eps, ctx.ep)}</span>
        {(s.unit === "share" || top > 1) && <NightBar s={s} p={r} eps={eps} top={top} night={night} />}
      </span>
      <b className={`type-num flex-none text-right [word-spacing:.12em] ${big ? "text-headline-card" : "text-num"}`}>{numberOf(s, r)}</b>
    </button>
  );
}

/** Whoever has none, folded: their faces, and their names on a tap. */
function NoneRow({ s, none, gone, yet }: { s: Stat; none: Person[]; /** How many had left before the first time it happened. */ gone: number; /** Some of its nights aren't in, so nobody's never. */ yet: boolean }) {
  const [all, setAll] = useState(false);
  const words = yet && s.unit !== "share" ? "with none so far" : isPoints(s) ? "scored nothing" : s.unit === "share" ? "have no vote known" : s.key === VOTES.stayed || s.key === VOTES.most ? "never survived a vote against them" : s.noun ? `never got a ${s.noun[0]}` : "never did";
  return (
    <button type="button" data-none={none.length} aria-expanded={all} onClick={() => setAll(!all)} className={`${press} flex min-h-[60px] w-full items-center gap-3 border-b border-border px-4 py-2`}>
      <span className="min-w-0 flex-1">
        <span className="type-row block font-normal text-muted-foreground">
          {none.length} {words}
        </span>
        {gone > 0 && (
          <span className="type-small block text-muted-foreground">
            {gone} more had already left
          </span>
        )}
        {all && <span className="type-small mt-1 block text-muted-foreground">{listed(none.map((p) => p.first), 99)}</span>}
      </span>
      {!all && <FaceRow people={none} size={28} max={5} grey={none.every((p) => p.grey)} />}
      <ChevronDown className={`size-4 flex-none text-muted-foreground transition-transform motion-reduce:transition-none ${all ? "rotate-180" : ""}`} aria-hidden />
    </button>
  );
}

/** Nobody has any: said as that, with the way to put it right. */
function Nobody({ ctx, narrowed, out }: { ctx: Ctx; narrowed: boolean; out: number[] }) {
  const nav = useNav();
  const { mark } = ctx.book;
  return (
    <div data-nobody className="px-4 pt-8">
      <b className="type-section block">{narrowed ? "Nobody here" : "None recorded"}</b>
      <p className="type-row mt-2 font-normal text-muted-foreground">{narrowed ? "Nobody has any with this filter." : out.length === mark ? "It isn’t in yet." : `Nobody’s recorded for this one through ${ctx.episode} ${mark}.`}</p>
      {!narrowed && !ctx.show.readOnly && (
        <button type="button" data-add-missing onClick={() => nav.push(paths.episode(ctx.seasonId, mark, { add: true }))} className="nd-press type-button mt-4 flex h-12 items-center gap-2 rounded-[3px] px-4 outline-1 -outline-offset-1 outline-edge">
          <Plus className="size-[18px]" aria-hidden />
          Did somebody? Add it
        </button>
      )}
    </div>
  );
}

/** Once all season: who and when is the whole answer. */
function Once({ ctx, rank, ep, whole, open }: ViewProps & { ep: number; /** Every night's in: the only time there was, not the only one known. */ whole: boolean }) {
  const { mark } = ctx.book;
  return (
    <div data-once>
      <button type="button" onClick={() => open(rank[0].name, ep)} className={`${press} relative block h-[248px] w-full overflow-hidden bg-plate text-white`}>
        <Pic p={rank[0]} wide className="inset-y-0 right-0 w-[78%] [mask-image:linear-gradient(270deg,#000_55%,transparent)] [&>img]:object-[50%_18%]" />
        <span className="absolute inset-x-4 bottom-4 [text-shadow:0_1px_10px_rgba(0,0,0,.55)]">
          <b className="type-title block text-headline">{rank[0].first}</b>
          <span className="type-head mt-1 block">
            {ctx.episode} {ep}
          </span>
        </span>
      </button>
      <p className="type-row border-b border-border px-4 py-4 font-normal text-muted-foreground">The only time {whole && mark > 1 ? `in ${mark} ${ctx.episode.toLowerCase()}s` : "so far"}.</p>
    </div>
  );
}

// ---------- by episode ----------

const NAMES = 112;
const ROW = 46;

/** What the squares say, along the foot of the screen for as long as the grid is on it. */
function Key({ items }: { items: { mark: ReactNode; words: string }[] }) {
  return (
    <div data-key className="type-small sticky bottom-[calc(66px+env(safe-area-inset-bottom,0px))] z-20 flex flex-wrap items-center gap-x-4 gap-y-1 border-y border-border bg-background px-4 py-2.5 text-muted-foreground">
      {items.map((x) => (
        <span key={x.words} className="flex items-center gap-1.5">
          {x.mark}
          {x.words}
        </span>
      ))}
    </div>
  );
}
const Square = ({ style }: { style: CSSProperties }) => <i aria-hidden className="block size-3.5 rounded-[2px]" style={style} />;
const DOT = <i aria-hidden className="block size-1 rounded-full bg-muted-foreground" />;
const BLANK = <i aria-hidden className="block size-3.5 rounded-[2px] border border-border" />;
const NOT_IN = { mark: <Square style={{ background: UNKNOWN }} />, words: "Not in yet" };

/** The night a tap on a row landed on: the whole row's the target, so a finger never has to hit a 20 px square. One beside a night with
 *  something in it means that night; one on an empty stretch means the person (their biggest night). */
function nightAt(e: MouseEvent<HTMLElement>, eps: number[], last: number, has: (ep: number) => boolean): number | null {
  const box = e.currentTarget.querySelector<HTMLElement>("[data-nights]")?.getBoundingClientRect();
  if (!box || !e.clientX || e.clientX < box.left) return null;
  const i = Math.min(eps.length - 1, Math.floor(((e.clientX - box.left) / box.width) * eps.length));
  return [eps[i], eps[i - 1], eps[i + 1]].find((x) => x != null && x <= last && has(x)) ?? null;
}

/** The nights scrolled to the last one, or to the one asked for, as the grid opens (a season too long for the phone). */
function useAtEnd(width: number, step: number, eps: number[], night: number | null) {
  const box = useRef<HTMLDivElement>(null);
  const n = eps.length;
  const i = night ? eps.indexOf(night) : -1;
  useEffect(() => {
    const el = box.current;
    if (el) el.scrollLeft = i >= 0 ? (i + 0.5) * step - (width - NAMES) / 2 : n * step;
  }, [width, step, n, i]);
  return box;
}

/** Any stat, a person a row and an episode a column: a count has its number in five steps of green, a yes is a full square, a wrong vote an
 *  outline, a night that isn't in yet grey. Whoever has none is folded under it. */
function SeasonGrid(v: ViewProps) {
  const { ctx, s, eps, rank, people, night } = v;
  const [measure, width] = useWidth();
  const W = Math.max(20, Math.min(56, Math.floor((width - NAMES - 8) / eps.length)));
  const box = useAtEnd(width, W, eps, night);
  const top = Math.max(1, ...rank.flatMap((r) => eps.map((e) => valueOf(s.cell(r.name, e)))));
  const [sort, setSort] = useState<number | null>(null);
  const order = sort !== null && eps.includes(sort) ? rank.slice().sort((a, b) => valueOf(s.cell(b.name, sort)) - valueOf(s.cell(a.name, sort)) || rank.indexOf(a) - rank.indexOf(b)) : rank;
  const at = new Map(order.map((r, i) => [r.name, i]));
  const out = missingOf(s, people, eps);
  return (
    <div data-season-grid ref={measure}>
      <div ref={box} className="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="flex w-max min-w-full border-b border-border">
          <span className="sticky left-0 z-10 flex-none bg-background" style={{ width: NAMES }} />
          {eps.map((e) => (
            <button
              key={e}
              type="button"
              data-grid-ep={e}
              aria-label={`Sort by ${ctx.episode} ${e}`}
              aria-pressed={sort === e}
              onClick={() => setSort(sort === e ? null : e)}
              className={`type-num relative grid h-9 flex-none place-items-center text-num-row after:absolute after:inset-x-0 after:-inset-y-1 ${sort === e ? "text-foreground" : "text-muted-foreground"}`}
              style={{ width: W }}
            >
              {e}
              {sort === e && <i aria-hidden className="absolute inset-x-0.5 bottom-0 h-[2px] bg-foreground" />}
            </button>
          ))}
        </div>
        {/* As wide as its nights: the rows are laid over it, and a name holds at the left only within its row. */}
        <div className="relative min-w-full" style={{ height: rank.length * ROW, width: NAMES + eps.length * W }}>
          {rank.map((r) => (
            <GridRow key={r.name} {...v} r={r} y={at.get(r.name)! * ROW} W={W} top={top} />
          ))}
        </div>
      </div>
      <Key
        items={[
          ...(s.unit === "share" ? [{ mark: <Square style={{ background: RAMP[3] }} />, words: "Right" }, { mark: <Square style={{ boxShadow: MISS }} />, words: "Wrong" }] : []),
          ...(s.unit === "once" ? [{ mark: <Square style={{ background: RAMP[3] }} />, words: s.label.length > 22 ? "It happened" : s.label }] : []),
          ...(s.unit === "count" ? [{ mark: <Square style={{ background: `linear-gradient(90deg, ${RAMP[0]} 0 33%, ${RAMP[2]} 33% 66%, ${RAMP[4]} 66%)` }} />, words: "Brighter is more" }] : []),
          ...(s.noun?.[1] === "votes" ? [{ mark: DOT, words: "At the vote, got none" }, { mark: BLANK, words: "No vote known" }] : s.unit === "share" ? [{ mark: DOT, words: "There, vote not known" }] : [{ mark: DOT, words: "Not that night" }]),
          ...(rank.some((r) => r.home) ? [{ mark: <i aria-hidden className="block h-[3px] w-4 bg-live" />, words: "Went home" }] : []),
          ...(out.length ? [NOT_IN] : []),
        ]}
      />
    </div>
  );
}

function GridRow({ ctx, s, eps, open, lit, night, r, y, W, top }: ViewProps & { r: Standing; y: number; W: number; top: number }) {
  const ref = useBring(r.name === lit);
  const step = (v: number) => stepOf(v, top);
  const look = (c: Cell): CSSProperties | undefined =>
    c.k === "num" && c.v > 0 ? { background: RAMP[step(c.v)], color: INK[step(c.v)] } : c.k === "yes" ? { background: RAMP[3] } : c.k === "miss" ? { boxShadow: MISS } : c.k === "unknown" ? { background: UNKNOWN } : undefined;
  const size = (c: Cell) => (W > 28 ? "text-row" : c.k === "num" && nightNumber(c.v).length > 3 ? "text-badge tracking-[-0.06em]" : c.k === "num" && nightNumber(c.v).length < 3 ? "text-detail" : "text-badge");
  const ground = r.name === lit ? "bg-secondary" : "bg-background";
  return (
    <button
      ref={ref}
      type="button"
      data-grid-row={r.name}
      onClick={(e) => open(r.name, nightAt(e, eps, r.last, (x) => !["none", "away"].includes(s.cell(r.name, x).k)))}
      aria-label={`${r.first}: ${numberOf(s, r)}. ${nightsOf(s, r, eps, ctx.ep)}`}
      // (Not nd-press: its own transition is the tap's, and would have the row jump.)
      className={`absolute inset-x-0 top-0 flex items-stretch border-b border-border text-left transition-transform duration-[420ms] ease-[cubic-bezier(.16,1,.3,1)] active:opacity-80 motion-reduce:transition-none ${r.name === lit ? "bg-secondary" : ""}`}
      style={{ height: ROW, transform: `translateY(${y}px)` }}
    >
      <span className={`sticky left-0 z-10 flex flex-none items-center gap-1.5 pl-4 ${ground}`} style={{ width: NAMES }}>
        <Pic p={r} size={28} gone={r.grey} />
        <span className="min-w-0 flex-1 pr-1">
          <b className="block text-detail font-semibold leading-tight">
            <FitName px={13} least={10}>{r.first}</FitName>
          </b>
          <b className="type-num block truncate text-num-row">{numberOf(s, r)}</b>
        </span>
      </span>
      <span data-nights className="flex flex-none">
        {eps.map((e) => {
          if (e > r.last) return <span key={e} style={{ width: W }} />;
          const c = s.cell(r.name, e);
          return (
            <span key={e} data-cell={`${r.name}:${e}`} className="relative block flex-none py-px pr-px" style={{ width: W }}>
              <span className={`type-num grid size-full place-items-center overflow-hidden rounded-[1px] ${size(c)}`} style={look(c)}>
                {c.k === "num" ? <span className={c.v < 0 ? "text-muted-foreground" : ""}>{nightNumber(c.v)}</span> : c.k === "none" ? <i aria-hidden className="block size-[3px] rounded-full bg-muted-foreground/60" /> : null}
              </span>
              {r.name === lit && e === night && <i data-asked aria-hidden className="absolute inset-0 rounded-[2px] shadow-[inset_0_0_0_2px_var(--foreground)]" />}
              {r.home && r.last === e && <i aria-hidden className="absolute bottom-px left-0 right-px h-[3px] bg-live" />}
            </span>
          );
        })}
      </span>
    </button>
  );
}

// ---------- who voted for whom ----------

/** The voting table every fan knows, in faces: who left along the top, and in each person's row whoever they wrote down that night, green
 *  under it when that's who went home. */
function VoteChart(v: ViewProps & { order: Person[] }) {
  const { ctx, s, eps, night, order } = v;
  const { book } = ctx;
  const [measure, width] = useWidth();
  const voted = useMemo(() => eps.filter((e) => (book.wrote.get(e)?.length ?? 0) > 0 || order.some((p) => p.last >= e && s.cell(p.name, e).k === "unknown")), [eps, book, order, s]);
  // Under its faces a night has whoever left, whole, and where two did how many more ("Maggie +1").
  const outs = (e: number) => book.votedOut.get(e) ?? [];
  const two = voted.some((e) => outs(e).length > 1);
  const least = roomFor(voted.flatMap((e) => outs(e).slice(0, 1).map(ctx.call)), two ? 38 : 42) + (two ? 14 : 0);
  const W = voted.length > 6 ? least : Math.max(least, Math.min(72, Math.floor((width - NAMES - 8) / Math.max(1, voted.length))));
  const box = useRef<HTMLDivElement>(null);
  const i = night ? voted.indexOf(night) : -1;
  useEffect(() => {
    if (i >= 0 && box.current) box.current.scrollLeft = (i + 0.5) * W - (width - NAMES) / 2;
  }, [i, W, width]);
  const unnamed = book.unnamed.filter((e) => voted.includes(e));
  return (
    <div data-vote-chart ref={measure}>
      <div ref={box} className="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="flex w-max min-w-full items-start border-b border-border pb-1.5 pt-2">
          <span className="type-small sticky left-0 z-10 flex flex-none items-center self-stretch bg-background pl-4 leading-tight text-muted-foreground" style={{ width: NAMES }}>
            Voted out
          </span>
          {voted.map((e) => (
            <span key={e} className="grid flex-none grid-cols-[100%] justify-items-center gap-1" style={{ width: W }}>
              <b className="type-num text-num-row text-muted-foreground">{e}</b>
              <span className="flex overflow-hidden rounded-[2px]" style={{ width: Math.min(W - 6, 52), height: 34 }}>
                {outs(e).slice(0, 2).map((n) => (
                  <span key={n} className="relative min-w-0 flex-1">
                    <Pic p={book.who.get(n)} wide gone className="inset-0 [&>img]:object-top" />
                    <span className="sr-only">{ctx.call(n)}</span>
                  </span>
                ))}
              </span>
              {/* Two out in one night: the first by name and how many more ("Alexis +1"), never a name cut off after its comma. */}
              <span aria-hidden data-voted-out={e} className="flex w-full justify-center gap-[2px] text-badge leading-none tracking-[-0.03em] text-muted-foreground">
                <span className="min-w-0 text-center">{outs(e).length > 0 && <FitName px={11}>{ctx.call(outs(e)[0])}</FitName>}</span>
                {outs(e).length > 1 && <span className="flex-none">+{outs(e).length - 1}</span>}
              </span>
            </span>
          ))}
        </div>
        {order.map((p) => (
          <VoteRow key={p.name} {...v} p={p} voted={voted} W={W} />
        ))}
      </div>
      <Key items={[{ mark: <i aria-hidden className="block h-1 w-4 bg-good" />, words: "Voted right" }, { mark: DOT, words: "There, vote not known" }, ...(voted.some((e) => order.some((p) => p.last >= e && s.cell(p.name, e).k === "unknown")) ? [NOT_IN] : [])]} />
      {unnamed.length > 0 && (
        <p data-unnamed className="type-small px-4 pt-3 text-muted-foreground">
          Some votes in {ctx.episode} {listed(unnamed.map(String), 9)} were counted but not named, so they aren’t here.
        </p>
      )}
    </div>
  );
}

function VoteRow({ ctx, s, open, lit, night, p, voted, W }: ViewProps & { p: Person; voted: number[]; W: number }) {
  const { book, call } = ctx;
  const ref = useBring(p.name === lit);
  const votes = voted.filter((e) => e <= p.last).flatMap((e) => (book.wrote.get(e)?.find(([by]) => by === p.name) ? [`${ctx.ep} ${e}, ${call(book.wrote.get(e)!.find(([by]) => by === p.name)![1])}`] : []));
  return (
    <button ref={ref} type="button" data-vote-row={p.name} aria-label={`${p.first} voted for: ${votes.join("; ") || "not known"}`} onClick={(e) => open(p.name, nightAt(e, voted, p.last, (x) => !["none", "away"].includes(s.cell(p.name, x).k)))} className={`${press} flex w-max min-w-full items-stretch border-b border-border ${p.name === lit ? "bg-secondary" : ""}`} style={{ height: 52 }}>
      <span className={`sticky left-0 z-10 flex flex-none items-center gap-1.5 pl-4 ${p.name === lit ? "bg-secondary" : "bg-background"}`} style={{ width: NAMES }}>
        <Pic p={p} size={28} gone={p.grey} />
        <span className="min-w-0 flex-1 pr-1">
          <b className="block text-detail font-semibold leading-tight">
            <FitName px={13} least={10}>{p.first}</FitName>
          </b>
        </span>
      </span>
      <span data-nights className="flex flex-none">
        {voted.map((e) => {
          if (e > p.last) return <span key={e} style={{ width: W }} />;
          const to = book.wrote.get(e)?.find(([by]) => by === p.name)?.[1];
          const { k } = s.cell(p.name, e);
          return (
            <span key={e} data-vote={`${p.name}:${e}`} className="relative grid flex-none place-items-center" style={{ width: W }}>
              {to ? (
                <span className={`relative block overflow-hidden rounded-[2px] ${p.name === lit && e === night ? "shadow-[0_0_0_2px_var(--foreground)]" : ""}`} style={{ width: Math.min(W - 6, 52), height: 44 }}>
                  <Pic p={book.who.get(to)} wide className="inset-0 [&>img]:object-top" />
                  {book.votedOut.get(e)?.includes(to) && <i aria-hidden className="absolute inset-x-0 bottom-0 h-1 bg-good" />}
                </span>
              ) : k === "unknown" ? (
                <span className="block rounded-[2px]" style={{ width: Math.min(W - 6, 52), height: 44, background: UNKNOWN }} />
              ) : k === "none" ? (
                <i aria-hidden className="block size-1 rounded-full bg-muted-foreground/60" />
              ) : null}
            </span>
          );
        })}
      </span>
    </button>
  );
}

// ---------- a person on that stat, a night at a time ----------

function SpotSheet({ ctx, s, eps, order, rank, open, onMove }: { ctx: Ctx; s: Stat; eps: number[]; order: string[]; rank: Standing[]; open: { name: string; ep: number | null }; onMove: (next: Seat["open"]) => void }) {
  const { book, call, seasonId } = ctx;
  const nav = useNav();
  const p = book.who.get(open.name)!;
  const over = eps.filter((e) => e <= p.last);
  const v = (e: number) => valueOf(s.cell(p.name, e));
  const chart = s.unit === "faces";
  const best = over.slice().sort((a, b) => v(b) - v(a) || b - a)[0];
  const ep = open.ep && over.includes(open.ep) ? open.ep : chart ? (over.filter((e) => book.wrote.get(e)?.some(([by]) => by === p.name)).at(-1) ?? best) : best;
  const pick = (e: number) => onMove({ name: p.name, ep: e });
  const i = order.indexOf(p.name);
  // Someone with none of it isn't in the ranking: nobody's before or after them.
  const step = (d: number) => (i < 0 ? null : (order[i + d] ?? null));
  const me = rank.find((r) => r.name === p.name);
  const H = 72;
  const top = Math.max(1, ...rank.flatMap((r) => eps.map((e) => valueOf(s.cell(r.name, e)))));
  const many = eps.length > 16;
  const leave = (href: string) => {
    onMove(null);
    nav.push(href);
  };
  return (
    <Sheet
      open
      onOpenChange={(o) => !o && onMove(null)}
      title={p.first}
      subtitle={chart ? s.label : `${s.label} · ${placeWords(s, rank, p.name)}`}
      stepper={{ prev: step(-1) && call(step(-1)!), next: step(1) && call(step(1)!), onStep: (d) => step(d) && onMove({ name: step(d)!, ep: null }) }}
    >
      <div data-spot={`${p.name}:${s.key}`} className="pb-2">
        <div className="flex items-end gap-3">
          <Pic p={p} size={64} gone={p.grey} />
          {me && !chart && (
            <>
              <b className="type-score text-headline leading-none">{numberOf(s, me)}</b>
              <span className="type-small pb-1 text-muted-foreground">{s.unit === "share" ? "votes" : unitOf(s, me.v)}</span>
            </>
          )}
        </div>
        {over.length > 0 && (
          <>
            <div className="mt-5 flex" role="group" aria-label="Pick a night">
              {eps.map((e) => {
                const inIt = e <= p.last;
                const c: Cell = inIt ? s.cell(p.name, e) : { k: "away" };
                const to = chart && inIt ? book.wrote.get(e)?.find(([by]) => by === p.name)?.[1] : null;
                const on = e === ep;
                const h = c.k === "num" ? Math.max(4, (Math.abs(c.v) / top) * (H - 16)) : 26;
                const hollow = c.k === "miss" || (c.k === "num" && c.v < 0);
                return (
                  <button key={e} type="button" data-night={e} aria-pressed={on} disabled={!inIt} aria-label={`${ctx.episode} ${e}`} onClick={() => pick(e)} className="nd-press relative flex min-w-0 flex-1 flex-col justify-end pt-1" style={{ height: H + 26 }}>
                    <span className={`relative flex flex-1 flex-col items-center justify-end rounded-t-[2px] ${many ? "" : "mx-px"} ${on ? "bg-secondary" : ""}`}>
                      {to ? (
                        <span className="relative block w-[calc(100%-2px)] overflow-hidden rounded-[2px]" style={{ height: 40 }}>
                          <Pic p={book.who.get(to)} wide className="inset-0 [&>img]:object-top" />
                          {book.votedOut.get(e)?.includes(to) && <i aria-hidden className="absolute inset-x-0 bottom-0 h-1 bg-good" />}
                        </span>
                      ) : c.k === "num" || c.k === "yes" || c.k === "miss" ? (
                        <>
                          {c.k === "num" && (!many || on) && <b className={`type-num whitespace-nowrap text-badge ${c.v < 0 ? "text-muted-foreground" : ""}`}>{nightNumber(c.v)}</b>}
                          <i aria-hidden className={`mt-0.5 block rounded-t-[1px] ${many ? "w-[calc(100%-2px)]" : "w-[calc(100%-4px)]"}`} style={{ height: h, background: hollow ? undefined : on ? RAMP[4] : RAMP[2], boxShadow: hollow ? MISS : undefined }} />
                        </>
                      ) : c.k === "unknown" ? (
                        <i aria-hidden className="block h-[14px] w-[calc(100%-4px)] rounded-t-[1px]" style={{ background: UNKNOWN }} />
                      ) : c.k === "none" ? (
                        <i aria-hidden className="mb-0.5 block size-[3px] rounded-full bg-muted-foreground/60" />
                      ) : null}
                    </span>
                    <b className={`type-num grid h-[26px] place-items-center whitespace-nowrap border-t text-num-row ${on ? "border-foreground text-foreground" : `border-border ${inIt ? "text-muted-foreground" : "text-muted-foreground/35"}`}`}>
                      {!many || on || ((e === eps[0] || e % 5 === 0) && Math.abs(e - ep) > 1) ? e : ""}
                    </b>
                  </button>
                );
              })}
            </div>
            <Night ctx={ctx} s={s} p={p} ep={ep} prev={over[over.indexOf(ep) - 1] ?? null} next={over[over.indexOf(ep) + 1] ?? null} onPick={pick} />
          </>
        )}
        <div className="mt-3 border-t border-border [&>:last-child]:border-b-0">
          {ep && <Door icon={List} attr="episode" onClick={() => leave(paths.episode(seasonId, ep))}>{`All of ${ctx.episode} ${ep}`}</Door>}
          <Door icon={UserRound} attr="person" onClick={() => leave(paths.person(seasonId, p.name))}>{`Everything ${p.first} did`}</Door>
        </div>
      </div>
    </Sheet>
  );
}

/** What happened to them that night, on this stat: who wrote their name, whose they wrote, or that it did; and what else they did. */
function Night({ ctx, s, p, ep, prev, next, onPick }: { ctx: Ctx; s: Stat; p: Person; ep: number; prev: number | null; next: number | null; onPick: (e: number) => void }) {
  const { book, call } = ctx;
  const c = s.cell(p.name, ep);
  const wrote = book.wrote.get(ep) ?? [];
  const by = [...new Set(wrote.filter(([, to]) => to === p.name).map(([x]) => x))];
  const to = wrote.find(([x]) => x === p.name)?.[1];
  const out = book.votedOut.get(ep) ?? [];
  const left = !!book.gone.get(ep)?.includes(p.name) && p.last === ep;
  const voting = s.noun?.[1] === "votes";
  const voted = s.unit === "faces" || s.key === VOTES.right;
  const n = c.k === "num" ? c.v : 0;
  const also = alsoOn(book, s, p.name, ep);
  const cancelled = voting && n ? (book.cancelled.get(ep) ?? []) : [];
  const head = voting
    ? c.k === "unknown" ? "Votes not known yet" : n ? `${n} ${n === 1 ? "vote" : "votes"} against` : left ? "The vote that sent them home" : c.k === "away" ? "No vote known" : "No votes against"
    : voted
      ? to ? `Voted for ${call(to)}` : c.k === "unknown" ? "Votes not known yet" : c.k === "away" ? "No vote known" : "Vote not known"
      : c.k === "num" ? `${numberOf(s, { v: c.v, tries: 0 })} ${unitOf(s, c.v)}` : c.k === "yes" ? s.label : c.k === "unknown" ? "Not in yet" : "Not that night";
  const arrow = "nd-press grid size-11 flex-none place-items-center rounded-[3px] disabled:opacity-30";
  return (
    <div data-readout={ep} aria-live="polite" className="mt-4 min-h-[148px]">
      <div className="-mx-2 flex items-center gap-1">
        {/* Around the night they change, so they're never read as the person's arrows over them. */}
        <button type="button" data-night-back aria-label="The night before" disabled={prev === null} onClick={() => prev !== null && onPick(prev)} className={arrow}>
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <span className="min-w-0 flex-1 text-center">
          <span className="type-small block text-muted-foreground">
            {ctx.episode} {ep}
            {left && p.home ? " · the night they left" : ""}
          </span>
          <b className="type-head block [overflow-wrap:anywhere]">{head}</b>
        </span>
        <button type="button" data-night-next aria-label="The next night" disabled={next === null} onClick={() => next !== null && onPick(next)} className={arrow}>
          <ChevronRight className="size-5" aria-hidden />
        </button>
      </div>
      {voting && by.length > 0 && (
        <ul data-by={by.length} className="mt-2 flex flex-wrap gap-1.5">
          {by.map((x) => (
            <li key={x} className="flex flex-col items-center" style={{ width: roomFor(by.map(call), 48) }}>
              <Pic p={book.who.get(x)} size={48} />
              <span className="mt-0.5 block w-full text-center text-badge tracking-[-0.02em] text-muted-foreground">
                <FitName px={11}>{call(x)}</FitName>
              </span>
            </li>
          ))}
        </ul>
      )}
      {voting && n > 0 && by.length === 0 && <Said>The recaps don’t say whose</Said>}
      {voting && by.length > 0 && n !== by.length && <WhyFaces key={`${p.name}:${ep}`} n={n} faces={by.length} />}
      {cancelled.length > 0 && <Said>{listed([...new Set(cancelled)].map(call))} cancelled votes that night</Said>}
      {voting && n > 0 && !out.includes(p.name) && out.length > 0 && <Said>{listed(out.map(call))} went home instead</Said>}
      {voted && to && <p className="type-row mt-1 text-center font-normal text-muted-foreground">{out.includes(to) ? `${call(to)} went home` : out.length ? `${listed(out.map(call))} went home instead` : "Nobody went home"}</p>}
      {also.length > 0 && <p className="type-small mt-2 text-muted-foreground">Also: {also.join(", ")}</p>}
    </div>
  );
}
/** More faces than votes, or fewer: said to whoever wonders. */
function WhyFaces({ n, faces }: { n: number; faces: number }) {
  const [open, setOpen] = useState(false);
  if (open) return <Said>{`The recaps count ${n} ${n === 1 ? "vote" : "votes"} and name ${faces} ${faces === 1 ? "person" : "people"}.`}</Said>;
  return (
    <button type="button" data-why-faces onClick={() => setOpen(true)} className="nd-press type-small flex min-h-11 items-center text-muted-foreground underline decoration-edge underline-offset-4">
      Why {faces} {faces === 1 ? "face" : "faces"}?
    </button>
  );
}
const Said = ({ children }: { children: ReactNode }) => <p className="type-small mt-1.5 text-muted-foreground">{children}</p>;
