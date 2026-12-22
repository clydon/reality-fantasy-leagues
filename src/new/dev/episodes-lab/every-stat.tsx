"use client";

// Castaways › Stats, every stat (docs/design-round/every-stat.md): the leaders and the way to any stat; a stat's own page (Totals, By episode,
// or who voted for whom); a person on that stat, a night at a time. Any stat is two taps from the tab, in the show's own words, built from its
// rulebook (stats.ts). A person whole, two side by side and the table are every-stat-people.tsx. Development only.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronDown, Crown, ChevronLeft, ChevronRight, List, Plus, Search, SlidersHorizontal, Table2, UserRound, X } from "lucide-react";
import type { SeasonStats } from "../../data";
import type { Lab } from "../../show/tonight/data";
import { CalmChoices, SpanPanel, presetsOf, rangeWords } from "../../stats/stat-table";
import { TwoWay } from "../../stats/stats-table";
import { Sheet } from "../../ui/sheet";
import { FaceWall } from "../../show/cast";
import type { Ctx } from "./fix";
import { chipOf, FaceRow, Pic } from "./pieces";
import { listed, partsOf } from "./moments";
import { VOTES, allOf, findStats, leadWords, missingOf, nightsOf, numberOf, placeWords, rankOf, topOf, valueOf, type Book, type Cell, type Person, type Standing, type Stat } from "./stats";

/** Where you are in Castaways. `open`: a person's sheet on the stat you're looking at, on a night. */
export interface Page {
  k: "stats" | "stat" | "person" | "two" | "table";
  view?: "faces" | "stats";
  id?: string;
  by?: "totals" | "episode";
  name?: string;
  b?: string;
  open?: { name: string; ep: number | null } | null;
}
export interface Go {
  to: (p: Page) => void;
  patch: (p: Partial<Page>) => void;
  back: () => void;
  /** What Back goes to, by name. */
  from: string;
  /** Stats you've opened, latest first. */
  lately: string[];
}
export interface PageProps {
  ctx: Ctx;
  lab: Lab;
  stats: SeasonStats;
  book: Book;
  page: Page;
  go: Go;
}

/** The app's green in five steps by lightness (validated as an ordered ramp on the night ground), each with the ink that reads on it. */
export const RAMP = ["#1d5a45", "#237458", "#2f9b75", "#39b98a", "#4fdba6"];
const INK = ["#f3f6fb", "#f3f6fb", "#04130d", "#04130d", "#04130d"];
/** A night whose answer isn't in yet: grey, never a zero. */
const UNKNOWN = "color-mix(in oklab, var(--muted-foreground) 26%, transparent)";
const press = "nd-press text-left";

// ---------- the way in: who leads what, and every stat ----------

export function StatsHome({ ctx, lab, stats, book, page, go, mark }: PageProps & { mark: string }) {
  const [q, setQ] = useState("");
  const w = ctx.show.words;
  const side = page.view ?? "stats";
  return (
    <section data-every-stat="home" className="pb-4">
      <div className="flex h-14 items-center justify-between gap-3 border-b border-border px-4">
        <p className="type-row min-w-0 truncate">{mark}</p>
        <span className="w-[172px] flex-none">
          <TwoWay small value={side} label={`Show the ${w.people.toLowerCase()} as`} data="cast-view" onPick={(view) => go.patch({ view })} options={[{ id: "faces", label: "Faces" }, { id: "stats", label: "Stats" }]} />
        </span>
      </div>
      {side === "faces" ? (
        <div className="mx-4 mt-4">
          <FaceWall d={stats} people={stats.cast} onTap={(c) => go.to({ k: "person", name: c.name })} />
        </div>
      ) : (
        <>
          {!q && (
            <div data-leaders className="flex flex-col gap-0.5">
              {lab.stage === "complete" && book.winner && <WinnerPlate p={book.winner} ctx={ctx} book={book} onOpen={() => go.to({ k: "person", name: book.winner!.name })} />}
              {book.favourites.map((s) => (
                <LeaderPlate key={s.key} s={s} ctx={ctx} book={book} onOpen={() => go.to({ k: "stat", id: s.key })} />
              ))}
            </div>
          )}
          <div className="px-4 pt-4">
            <StatList ctx={ctx} lab={lab} book={book} q={q} setQ={setQ} lately={go.lately} skip={book.favourites} onStat={(id) => go.to({ k: "stat", id })} onPerson={(name) => go.to({ k: "person", name })} onTable={() => go.to({ k: "table" })} />
          </div>
        </>
      )}
    </section>
  );
}

/** Once you've seen the finale, who won comes before who had the most of anything. */
function WinnerPlate({ p, ctx, book, onOpen }: { p: Person; ctx: Ctx; book: Book; onOpen: () => void }) {
  const how = book.parts.find((x) => x.id === "waysOut")?.stats.find((s) => valueOf(s.cell(p.name, p.last)));
  return (
    <button type="button" data-winner onClick={onOpen} className={`${press} flex min-h-[68px] w-full items-stretch overflow-hidden bg-good text-good-foreground`}>
      <span className="relative block w-[84px] flex-none overflow-hidden">
        <Pic name={p.name} ctx={ctx} className="!absolute inset-0 !size-full !rounded-none [&>img]:object-[50%_12%]" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col justify-center gap-1 py-2 pl-3.5">
        <span className="type-small font-semibold leading-none">{how?.label ?? "Winner"}</span>
        <b className="type-caption truncate text-num-lead leading-none">{ctx.call(p.name)}</b>
      </span>
      <Crown className="mr-1 size-6 flex-none self-center" aria-hidden />
      <ChevronRight className="mr-3 size-4 flex-none self-center" aria-hidden />
    </button>
  );
}

/** Who leads a favourite, as the app's lower third: the face, the stat, the name, the number. */
function LeaderPlate({ s, ctx, book, onOpen }: { s: Stat; ctx: Ctx; book: Book; onOpen: () => void }) {
  const rank = rankOf(s, book.people, allOf(book.mark));
  const top = topOf(s, rank);
  return (
    <button type="button" data-leader={s.key} onClick={onOpen} className={`${press} flex min-h-[68px] w-full items-stretch overflow-hidden bg-plate text-plate-foreground`}>
      <span className="flex w-[84px] flex-none">
        {top.slice(0, 2).map((r) => (
          <span key={r.name} className="relative block min-w-0 flex-1 overflow-hidden">
            <Pic name={r.name} ctx={ctx} gone={r.grey} className="!absolute inset-0 !size-full !rounded-none [&>img]:object-[50%_12%]" />
          </span>
        ))}
      </span>
      <span className="flex min-w-0 flex-1 flex-col justify-center gap-1 py-2 pl-3.5">
        <span className="type-small font-medium leading-none text-plate-muted">
          {s.label}
          {upTo(s, book)}
        </span>
        <b className={`type-caption truncate leading-none ${top.length > 2 ? "text-num" : "text-num-lead"}`}>{top.length > 2 ? `${ctx.call(top[0].name)} and ${top.length - 1} more` : leadWords(s, rank, ctx.call).replace(/^Only /, "")}</b>
      </span>
      <b className="type-num flex min-w-[64px] flex-none items-center justify-end pr-1.5 text-headline-card [word-spacing:.12em]">{numberOf(s, rank[0])}</b>
      <ChevronRight className="mr-3 size-4 flex-none self-center text-plate-muted" aria-hidden />
    </button>
  );
}

/** The nights at the end that aren't in, said beside a number that would otherwise pass for final: ", through Ep 11". */
function upTo(s: Stat, book: Book): string {
  const out = missingOf(s, book.people, allOf(book.mark));
  return out.length && out.at(-1) === book.mark ? `, through Ep ${Math.max(0, ...allOf(book.mark).filter((e) => !out.includes(e)))}` : "";
}

/** Every stat by the show's parts, each with whoever leads it, and the search that finds one by any plain word. In the page, and in the sheet a
 *  stat's own name opens. */
export function StatList({ ctx, lab, book, q, setQ, lately, skip = [], on, onStat, onPerson, onTable }: { ctx: Ctx; lab: Lab; book: Book; q: string; setQ: (q: string) => void; lately: string[]; /** The favourites, when they're already over it. */ skip?: Stat[]; on?: string; onStat: (id: string) => void; onPerson: (name: string) => void; onTable?: () => void }) {
  const found = useMemo(() => (q.trim() ? findStats(book, q) : null), [book, q]);
  const names = q.trim().length > 1 ? book.people.filter((p) => [p.name, ctx.call(p.name)].some((n) => n.toLowerCase().split(" ").some((x) => x.startsWith(q.trim().toLowerCase())))) : [];
  const recent = lately.map((k) => book.by.get(k)).filter((s): s is Stat => !!s && !skip.includes(s) && s.key !== on).slice(0, 3);
  const row = (s: Stat) => <StatRow key={s.key} s={s} ctx={ctx} book={book} on={s.key === on} onOpen={() => onStat(s.key)} />;
  return (
    <div data-stat-list>
      {onTable && !q && (
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="type-section">Every stat</h2>
          <button type="button" data-as-table onClick={onTable} className="nd-press type-row flex h-11 items-center gap-2 rounded-[3px] px-3 outline-1 -outline-offset-1 outline-edge">
            <Table2 className="size-[18px]" aria-hidden />
            As a table
          </button>
        </div>
      )}
      <label className="relative block">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <input data-find-stat value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a stat or a name" aria-label="Find a stat or a name" className="h-12 w-full rounded-[3px] bg-secondary pl-11 pr-11 text-body outline-none placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground" />
        {q && (
          <button type="button" aria-label="Clear" onClick={() => setQ("")} className="absolute right-0 top-0 grid size-12 place-items-center">
            <X className="size-5" aria-hidden />
          </button>
        )}
      </label>
      {!q && (
        <div data-jump role="group" aria-label="Go to" className="-mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {book.parts.map((p) => (
            <button key={p.id} type="button" data-jump-to={p.id} onClick={(e) => e.currentTarget.closest("[data-stat-list]")!.querySelector(`[data-stat-part="${p.id}"]`)!.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })} className="nd-press h-11 flex-none whitespace-nowrap rounded-[3px] bg-secondary px-3 text-body-small font-semibold">
              {p.label}
            </button>
          ))}
        </div>
      )}
      {!q && recent.length > 0 && (
        <div data-lately className="mt-3 flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <span className="type-small flex-none pr-1 text-muted-foreground">Lately</span>
          {recent.map((s) => (
            <button key={s.key} type="button" data-recent={s.key} onClick={() => onStat(s.key)} className="nd-press h-11 flex-none whitespace-nowrap rounded-[3px] bg-secondary px-3 text-body-small font-semibold">
              {s.label}
            </button>
          ))}
        </div>
      )}
      {found ? (
        <div data-found={found.length} className="mt-2">
          {names.map((p) => (
            <button key={p.name} type="button" data-found-name={p.name} onClick={() => onPerson(p.name)} className={`${press} flex min-h-[60px] w-full items-center gap-3 border-b border-border`}>
              <Pic name={p.name} ctx={ctx} size={40} gone={p.grey} />
              <span className="type-row flex-1">Everything {ctx.call(p.name)} did</span>
              <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
            </button>
          ))}
          {found.map(row)}
          {!found.length && !names.length && (
            <div className="py-5">
              <b className="type-head block">Nothing called “{q.trim()}”</b>
              <p className="type-row mt-1 font-normal text-muted-foreground">{lab.show.name.replace(/^ZT\s+/, "")} isn’t counted that way here yet.</p>
            </div>
          )}
        </div>
      ) : (
        book.parts.map((p) => <PartOfList key={p.id} id={p.id} label={p.label} stats={p.stats} has={(s) => s.unit === "faces" || rankOf(s, book.people, allOf(book.mark)).length > 0} row={row} />)
      )}
    </div>
  );
}

/** One of the show's parts: its stats, and the ones nobody has under one line. */
function PartOfList({ id, label, stats, has, row }: { id: string; label: string; stats: Stat[]; has: (s: Stat) => boolean; row: (s: Stat) => ReactNode }) {
  const [all, setAll] = useState(false);
  const none = stats.filter((s) => !has(s));
  const fold = none.length > 1 && !all;
  return (
    <section data-stat-part={id} className="scroll-mt-[96px] pt-6">
      <h3 className="type-label pb-1 text-muted-foreground">{label}</h3>
      {(fold ? stats.filter(has) : stats).map(row)}
      {fold && (
        <button type="button" data-none-yet={id} onClick={() => setAll(true)} className={`${press} -mx-4 flex min-h-[52px] w-[calc(100%+32px)] items-center gap-3 border-b border-border px-4 text-muted-foreground`}>
          <span className="type-small min-w-0 flex-1 truncate">
            None recorded: {none.map((s) => s.label).join(", ")}
          </span>
          <ChevronDown className="size-4 flex-none" aria-hidden />
        </button>
      )}
    </section>
  );
}

/** A stat with whoever leads it. */
function StatRow({ s, ctx, book, on, onOpen }: { s: Stat; ctx: Ctx; book: Book; on?: boolean; onOpen: () => void }) {
  const rank = rankOf(s, book.people, allOf(book.mark));
  const top = topOf(s, rank);
  const none = !rank.length;
  const chart = s.unit === "faces";
  // Everyone tied on one each: how many people is the news, not the one.
  const flat = !none && !chart && top.length === rank.length && rank.length > 2;
  return (
    <button type="button" data-stat={s.key} aria-current={on ? "true" : undefined} onClick={onOpen} className={`${press} -mx-4 flex min-h-[60px] w-[calc(100%+32px)] items-center gap-3 border-b border-border px-4 py-1.5 ${on ? "chosen" : ""}`}>
      <span className="flex w-[52px] flex-none items-center">
        {none ? <span aria-hidden className="block size-11 rounded-[2px] bg-secondary" /> : <FaceRow names={(chart ? book.people.slice().sort((a, b) => b.last - a.last) : top).map((r) => r.name).slice(0, 2)} ctx={ctx} size={chart || top.length > 1 ? 30 : 44} max={2} on="var(--background)" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className={`type-row block leading-tight ${none ? "font-normal text-muted-foreground" : ""}`}>{s.label}</span>
        <span className="type-small block text-muted-foreground">{none ? "None recorded" : chart ? "Every vote, by night" : flat ? `${rank.length} people` : leadWords(s, rank, ctx.call)}</span>
      </span>
      {!none && !chart && <b className="type-num flex-none text-num [word-spacing:.12em]">{flat && rank[0].v === 1 ? "" : numberOf(s, rank[0])}</b>}
      <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

// ---------- a page's own top ----------

/** The bar of a page inside the tab: back, by the name of where you were, and the show. The show's own colour stays along its foot. */
export function SubBar({ go, title, children }: { go: Go; title: string; children?: ReactNode }) {
  return (
    <div className="sticky top-0 z-30 flex h-[52px] items-center gap-1 border-b border-border bg-background px-1.5 pt-[env(safe-area-inset-top,0px)]">
      <button type="button" data-back onClick={go.back} className="nd-press flex h-11 min-w-0 max-w-[66%] flex-none items-center gap-0.5 rounded-[3px] pl-1 pr-2.5 text-row font-semibold">
        <ChevronLeft className="size-5 flex-none" aria-hidden />
        <span className="truncate">{go.from}</span>
      </button>
      <span className="type-small min-w-0 flex-1 truncate text-right text-muted-foreground">{title}</span>
      <span className="flex flex-none items-center pl-2">{children}</span>
    </div>
  );
}

// ---------- a stat ----------

export function StatPage(p: PageProps) {
  const { ctx, lab, stats, book, page, go } = p;
  const s = book.by.get(page.id!) ?? book.all[0];
  const by = page.by ?? "totals";
  const [who, setWho] = useState<"all" | "in">("all");
  const [span, setSpan] = useState<[number, number]>([1, book.mark]);
  const [picking, setPicking] = useState(false);
  const [filter, setFilter] = useState(false);
  const [q, setQ] = useState("");
  const eps = useMemo(() => Array.from({ length: span[1] - span[0] + 1 }, (_, i) => span[0] + i), [span]);
  const people = who === "all" ? book.people : book.people.filter((x) => !x.home);
  const rank = rankOf(s, people, eps);
  const presets = presetsOf(book.mark, stats.turns).map(([w, a, b]): [string, number, number] => [w === "Season so far" && lab.stage === "complete" ? "Whole season" : w, a, b]);
  const when = presets.find(([, a, b]) => a === span[0] && b === span[1])?.[0] ?? rangeWords(span[0], span[1]);
  const narrowed = who !== "all" || !(span[0] === 1 && span[1] === book.mark);
  const none = people.filter((x) => !rank.some((r) => r.name === x.name));
  const out = missingOf(s, people, eps);
  const one = rank.length === 1 && s.unit === "once" && eps.filter((e) => valueOf(s.cell(rank[0].name, e))).length === 1 ? eps.find((e) => valueOf(s.cell(rank[0].name, e)))! : null;
  // What isn't in is said where the stat is named: a total beside it would pass for final.
  const lacks = out.length ? `${out.length === 1 ? "Episode" : "Episodes"} ${listed(out.map(String), 9)} ${out.length === 1 ? "isn’t" : "aren’t"} in yet.` : "";
  const open = (name: string, ep: number | null = null) => go.patch({ open: { name, ep } });
  const order = (s.unit === "faces" ? people.slice().sort((a, b) => b.last - a.last || a.name.localeCompare(b.name)) : rank).map((r) => r.name);
  const view = { s, ctx, lab, book, eps, rank, people, open, lit: page.name ?? null };
  return (
    <section data-every-stat="stat" data-stat-page={s.key} className="pb-6">
      <SubBar go={go} title={season(ctx)} />
      <div className="px-4 pt-2">
        <button type="button" data-stat-picker aria-label={`${s.label}. See another stat`} onClick={() => setPicking(true)} className={`${press} flex min-h-11 max-w-full items-center gap-2`}>
          <h2 className="type-title text-headline-card [text-wrap:balance]">{s.label}</h2>
          <span className="grid size-7 flex-none place-items-center rounded-[3px] bg-secondary">
            <ChevronDown className="size-5" aria-hidden />
          </span>
        </button>
        {(s.def || lacks) && (
          <p data-def className="type-small mt-0.5 text-muted-foreground">
            {s.def && `${s.def}. `}
            {lacks && <b className="font-semibold text-foreground">{lacks}</b>}
          </p>
        )}
      </div>
      <div className="mt-1 flex items-end justify-between gap-3 border-b border-border px-4">
        {s.unit === "faces" || !rank.length ? (
          <span className="type-small flex min-h-11 items-center text-muted-foreground">{s.unit === "faces" ? "Each face is who they voted for" : ""}</span>
        ) : one != null ? (
          <span className="h-11" />
        ) : (
          <div role="tablist" aria-label="Count by" className="flex gap-5">
            {(["totals", "episode"] as const).map((k) => (
              <button key={k} type="button" role="tab" data-by={k} aria-selected={by === k} onClick={() => go.patch({ by: k })} className={`nd-press type-row relative h-11 ${by === k ? "font-bold" : "text-muted-foreground"}`}>
                {k === "totals" ? "Totals" : "By episode"}
                {by === k && <i aria-hidden className="absolute inset-x-0 bottom-0 h-[2px] bg-foreground" />}
              </button>
            ))}
          </div>
        )}
        <button type="button" data-filter onClick={() => setFilter(true)} aria-label={`Who and when: ${who === "all" ? "everyone" : "still in"}, ${when}`} className={`nd-press flex h-11 items-center gap-1.5 text-body-small font-semibold ${narrowed ? "" : "text-muted-foreground"}`}>
          <SlidersHorizontal className="size-4" aria-hidden />
          {who === "all" ? when : `Still in${narrowed && when !== presets[0][0] ? ` · ${when}` : ""}`}
        </button>
      </div>
      {!rank.length && s.unit !== "faces" ? (
        <Nobody ctx={ctx} mark={book.mark} narrowed={narrowed} out={out} />
      ) : s.unit === "faces" ? (
        <VoteChart {...view} order={order} />
      ) : one != null ? (
        <Once {...view} ep={one} />
      ) : by === "totals" ? (
        <Totals {...view} />
      ) : (
        <SeasonGrid {...view} />
      )}
      {s.unit !== "faces" && rank.length > 0 && none.length > 0 && <NoneRow ctx={ctx} s={s} none={none} />}
      <Sheet open={picking} onOpenChange={setPicking} title="Every stat" tall>
        <StatList ctx={ctx} lab={lab} book={book} q={q} setQ={setQ} lately={go.lately} on={s.key} onStat={(id) => (setPicking(false), go.patch({ id, name: undefined, open: null }), scrollTo(0, 0))} onPerson={(name) => (setPicking(false), go.to({ k: "person", name }))} />
      </Sheet>
      <Sheet open={filter} onOpenChange={setFilter} title="Who and when">
        <div className="flex flex-col gap-4 pb-5 pt-1">
          <CalmChoices label="Who" data="lab-who" value={who} options={[{ id: "all", label: "Everyone" }, { id: "in", label: "Still in" }]} onPick={setWho} />
          <SpanPanel span={span} seen={book.mark} latest={book.mark} turns={stats.turns} pad={0} presets={presets} onPick={setSpan} />
        </div>
      </Sheet>
      {page.open && <SpotSheet {...p} s={s} eps={eps} order={order} rank={rank} open={page.open} />}
    </section>
  );
}
export const season = (ctx: Ctx) => {
  const h = ctx.show.header!;
  return `${h.show.name.replace(/^ZT\s+/, "")}${h.seasonNumber ? ` ${h.seasonNumber}` : ""}`;
};

interface ViewProps {
  s: Stat;
  ctx: Ctx;
  lab: Lab;
  book: Book;
  eps: number[];
  rank: Standing[];
  people: Person[];
  open: (name: string, ep?: number | null) => void;
  /** Opened from someone's page: their row comes to the middle. */
  lit: string | null;
}
const bring = (el: HTMLElement | null) => void (el && !el.dataset.brought && ((el.dataset.brought = "1"), setTimeout(() => el.scrollIntoView({ block: "center" }), 80)));

/** A total as a bar cut into its nights, on the scale everyone shares; the biggest night brightest. */
function NightBar({ s, p, eps, top }: { s: Stat; p: Person; eps: number[]; top: number }) {
  const nights = eps.filter((e) => e <= p.last).map((e) => Math.max(0, valueOf(s.cell(p.name, e)))).filter(Boolean);
  const best = Math.max(...nights);
  const share = s.unit === "share";
  if (share) {
    const cells = eps.filter((e) => e <= p.last).map((e) => s.cell(p.name, e).k).filter((k) => k === "yes" || k === "miss");
    return (
      <span aria-hidden className="mt-1.5 flex h-1.5 gap-0.5">
        {cells.map((k, i) => (
          <i key={i} className="block h-full w-3 rounded-[1px]" style={k === "yes" ? { background: RAMP[3] } : { boxShadow: "inset 0 0 0 1.5px var(--edge)" }} />
        ))}
      </span>
    );
  }
  return (
    // One length a vote for every row, the leader's plate too.
    <span aria-hidden className="mt-1.5 flex h-1.5 w-[212px] max-w-full gap-0.5">
      {(s.most ? [best] : nights).map((v, i) => (
        <i key={i} className="block h-full min-w-[3px] rounded-[1px]" style={{ width: `calc(${(v / top) * 100}% - 2px)`, background: best > 1 && v === best ? RAMP[4] : RAMP[2] }} />
      ))}
    </span>
  );
}

function Totals({ s, ctx, eps, rank, open, lit }: ViewProps) {
  const lead = topOf(s, rank);
  // One or two on top lead as a plate; three or more tied are just the first rows.
  const plate = lead.length < 3 && rank.length > lead.length;
  const top = Math.max(...rank.map((r) => (s.most ? r.v : r.v)));
  return (
    <div data-totals>
      {rank.map((r, i) => {
        const big = plate && i < lead.length;
        return (
          <button key={r.name} type="button" data-total={r.name} ref={r.name === lit ? bring : undefined} onClick={() => open(r.name)} className={`${press} flex w-full items-center ${big ? "min-h-[92px] gap-3.5 bg-plate pr-4 text-plate-foreground" : "min-h-[64px] gap-3 border-b border-border px-4"} ${big && i ? "mt-0.5" : ""} ${r.name === lit && !big ? "bg-card" : ""}`}>
            {big ? (
              <span className="relative block w-[92px] flex-none self-stretch overflow-hidden">
                <Pic name={r.name} ctx={ctx} gone={r.grey} className="!absolute inset-0 !size-full !rounded-none [&>img]:object-[50%_12%]" />
              </span>
            ) : (
              <Pic name={r.name} ctx={ctx} size={44} gone={r.grey} />
            )}
            <span className="min-w-0 flex-1 py-2">
              <b className={big ? "type-caption block truncate text-num-lead leading-none" : "type-row block"}>{ctx.call(r.name)}</b>
              <span className={`type-small block ${big ? "mt-1 text-plate-muted" : "text-muted-foreground"}`}>{nightsOf(s, r, eps)}</span>
              {(s.unit === "share" || top > 1) && <NightBar s={s} p={r} eps={eps} top={top} />}
            </span>
            <b className={`type-num flex-none text-right [word-spacing:.12em] ${big ? "text-headline-card" : "text-num"}`}>{numberOf(s, r)}</b>
          </button>
        );
      })}
    </div>
  );
}

/** Whoever has none, folded: their faces, and their names on a tap. */
function NoneRow({ ctx, s, none }: { ctx: Ctx; s: Stat; none: Person[] }) {
  const [all, setAll] = useState(false);
  const words = s.unit === "share" ? "have no vote known" : s.key === VOTES.stayed || s.key === VOTES.most ? "never survived a vote against them" : s.noun ? `never got a ${s.noun[0]}` : "never did";
  return (
    <button type="button" data-none={none.length} aria-expanded={all} onClick={() => setAll(!all)} className={`${press} flex min-h-[60px] w-full items-center gap-3 border-b border-border px-4 py-2`}>
      <span className="min-w-0 flex-1">
        <span className="type-row block font-normal text-muted-foreground">
          {none.length} {s.key.startsWith("points:") ? "scored nothing" : words}
        </span>
        {all && <span className="type-small mt-1 block text-muted-foreground">{listed(none.map((p) => ctx.call(p.name)), 99)}</span>}
      </span>
      {!all && <FaceRow names={none.map((p) => p.name)} ctx={ctx} size={28} max={5} on="var(--background)" gone={none.every((p) => p.grey)} />}
      <ChevronDown className={`size-4 flex-none text-muted-foreground transition-transform ${all ? "rotate-180" : ""}`} aria-hidden />
    </button>
  );
}

/** Nobody has any: said as that, with the way to put it right. */
function Nobody({ ctx, mark, narrowed, out }: { ctx: Ctx; mark: number; narrowed: boolean; out: number[] }) {
  return (
    <div data-nobody className="px-4 pt-8">
      <b className="type-section block">{narrowed ? "Nobody here" : "None recorded"}</b>
      <p className="type-row mt-2 font-normal text-muted-foreground">
        {out.length ? "It isn’t in yet." : narrowed ? "Nobody has any with this filter." : `Nobody has this one through Episode ${mark}.`}
      </p>
      {!narrowed && (
        <button type="button" data-add-missing onClick={() => ctx.go({ tab: "episodes", ep: mark })} className="nd-press type-button mt-4 flex h-12 items-center gap-2 rounded-[3px] px-4 outline-1 -outline-offset-1 outline-edge">
          <Plus className="size-[18px]" aria-hidden />
          Did somebody? Add it
        </button>
      )}
    </div>
  );
}

/** Once all season: who and when is the whole answer. */
function Once({ s, ctx, book, rank, ep, open }: ViewProps & { ep: number }) {
  const n = rank[0].name;
  return (
    <div data-once>
      <button type="button" onClick={() => open(n, ep)} className={`${press} relative block h-[248px] w-full overflow-hidden bg-plate text-white`}>
        <Pic name={n} ctx={ctx} className="!absolute inset-y-0 right-0 !size-auto !w-[78%] !rounded-none [mask-image:linear-gradient(270deg,#000_55%,transparent)] [&>img]:object-[50%_18%]" />
        <span className="absolute inset-x-4 bottom-4">
          <b className="type-title block text-headline">{ctx.call(n)}</b>
          <span className="type-head mt-1 block">Episode {ep}</span>
        </span>
      </button>
      <p className="type-row border-b border-border px-4 py-4 font-normal text-muted-foreground">
        The only time {book.mark > 1 ? `in ${book.mark} episodes` : "so far"}.
      </p>
      <span className="sr-only">{s.label}</span>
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
const Square = ({ style }: { style: React.CSSProperties }) => <i aria-hidden className="block size-3.5 rounded-[2px]" style={style} />;
const DOT = <i aria-hidden className="block size-[4px] rounded-full bg-muted-foreground" />;
const FOOT = { mark: <i aria-hidden className="block h-[3px] w-4 bg-live" />, words: "Went home" };

/** The night a tap on a row landed on: the whole row's the target, so a finger never has to hit a 20 px square. One beside a night with
 *  something in it means that night; one on an empty stretch means the person (their biggest night). */
function nightAt(e: React.MouseEvent<HTMLElement>, eps: number[], last: number, has: (ep: number) => boolean): number | null {
  const box = e.currentTarget.querySelector<HTMLElement>("[data-nights]")?.getBoundingClientRect();
  if (!box || !e.clientX || e.clientX < box.left) return null;
  const i = Math.min(eps.length - 1, Math.floor(((e.clientX - box.left) / box.width) * eps.length));
  return [eps[i], eps[i - 1], eps[i + 1]].find((x) => x != null && x <= last && has(x)) ?? null;
}

/** Any stat, a person a row and an episode a column: a count has its number in five steps of green, a yes is a full square, a wrong vote an
 *  outline, a night that isn't in yet grey. Whoever has none is folded under it. */
function SeasonGrid({ s, ctx, book, eps, rank, people, open, lit }: ViewProps) {
  const W = Math.max(20, Math.min(56, Math.floor((390 - NAMES - 8) / eps.length)));
  const top = Math.max(1, ...rank.flatMap((r) => eps.map((e) => valueOf(s.cell(r.name, e)))));
  const step = (v: number) => Math.min(4, Math.max(0, Math.ceil((v / top) * 5) - 1));
  const out = missingOf(s, people, eps);
  const [sort, setSort] = useState<number | null>(null);
  const order = sort != null && eps.includes(sort) ? rank.slice().sort((a, b) => valueOf(s.cell(b.name, sort)) - valueOf(s.cell(a.name, sort)) || rank.indexOf(a) - rank.indexOf(b)) : rank;
  const at = new Map(order.map((r, i) => [r.name, i]));
  const look = (c: Cell): React.CSSProperties | undefined => (c.k === "num" && c.v > 0 ? { background: RAMP[step(c.v)], color: INK[step(c.v)] } : c.k === "yes" ? { background: RAMP[3] } : c.k === "miss" ? { boxShadow: "inset 0 0 0 1.5px var(--edge)" } : c.k === "unknown" ? { background: UNKNOWN } : undefined);
  return (
    <div data-season-grid>
      <div className="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="flex w-max min-w-full border-b border-border">
          <span className="sticky left-0 z-10 flex-none bg-background" style={{ width: NAMES }} />
          {eps.map((e) => (
            <button key={e} type="button" data-grid-ep={e} aria-label={`Sort by Episode ${e}`} aria-pressed={sort === e} onClick={() => setSort(sort === e ? null : e)} className={`type-num relative grid h-9 flex-none place-items-center text-num-row after:absolute after:inset-x-0 after:-inset-y-1 ${sort === e ? "text-foreground" : "text-muted-foreground"}`} style={{ width: W }}>
              {e}
              {sort === e && <i aria-hidden className="absolute inset-x-0.5 bottom-0 h-[2px] bg-foreground" />}
            </button>
          ))}
        </div>
        <div className="relative w-max min-w-full" style={{ height: rank.length * ROW }}>
          {rank.map((r) => (
            <button
              key={r.name}
              type="button"
              data-grid-row={r.name}
              ref={r.name === lit ? bring : undefined}
              onClick={(e) => open(r.name, nightAt(e, eps, r.last, (x) => s.cell(r.name, x).k !== "none"))}
              aria-label={`${ctx.call(r.name)}: ${numberOf(s, r)}. ${nightsOf(s, r, eps)}`}
              className={`${press} absolute inset-x-0 top-0 flex items-stretch border-b border-border transition-transform duration-[420ms] ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none ${r.name === lit ? "bg-card" : ""}`}
              style={{ height: ROW, transform: `translateY(${at.get(r.name)! * ROW}px)` }}
            >
              <span className={`sticky left-0 z-10 flex flex-none items-center gap-1.5 pl-4 ${r.name === lit ? "bg-card" : "bg-background"}`} style={{ width: NAMES }}>
                <Pic name={r.name} ctx={ctx} size={28} gone={r.grey} />
                <span className="min-w-0 flex-1">
                  <b className="block truncate text-detail font-semibold leading-tight">{ctx.call(r.name)}</b>
                  <b className="type-num block text-num-row leading-tight">{numberOf(s, r)}</b>
                </span>
              </span>
              <span data-nights className="flex flex-none">
                {eps.map((e) => {
                  if (e > r.last) return <span key={e} style={{ width: W }} />;
                  const c = s.cell(r.name, e);
                  const home = r.home && r.last === e;
                  return (
                    <span key={e} data-cell={`${r.name}:${e}`} className="relative block flex-none py-px pr-px" style={{ width: W }}>
                      <span className={`type-num grid size-full place-items-center overflow-hidden rounded-[1px] ${W > 28 ? "text-row" : c.k === "num" && String(c.v).length > 3 ? "text-badge tracking-[-0.06em]" : c.k === "num" && String(c.v).length < 3 ? "text-detail" : "text-badge"}`} style={look(c)}>
                        {c.k === "num" ? <span className={c.v < 0 ? "text-muted-foreground" : ""}>{numberOf(s, { v: c.v, tries: 0 })}</span> : c.k === "none" ? <i aria-hidden className="block size-[3px] rounded-full bg-muted-foreground/60" /> : null}
                      </span>
                      {home && <i aria-hidden className="absolute bottom-px left-0 right-px h-[3px] bg-live" />}
                    </span>
                  );
                })}
              </span>
            </button>
          ))}
        </div>
      </div>
      <Key
        items={[
          ...(s.unit === "share" ? [{ mark: <Square style={{ background: RAMP[3] }} />, words: "Right" }, { mark: <Square style={{ boxShadow: "inset 0 0 0 1.5px var(--edge)" }} />, words: "Wrong" }] : s.unit === "once" ? [{ mark: <Square style={{ background: RAMP[3] }} />, words: s.label.length > 22 ? "It happened" : s.label }] : []),
          ...(s.unit === "count" ? [{ mark: <Square style={{ background: `linear-gradient(90deg, ${RAMP[0]} 0 33%, ${RAMP[2]} 33% 66%, ${RAMP[4]} 66%)` }} />, words: "Brighter is more" }] : []),
          ...(s.noun?.[1] === "votes" ? [{ mark: DOT, words: "At the vote, got none" }] : []),
          ...(rank.some((r) => r.home) ? [FOOT] : []),
          ...(out.length ? [{ mark: <Square style={{ background: UNKNOWN }} />, words: "Not in yet" }] : []),
        ]}
      />
      <span className="sr-only">{book.mark}</span>
    </div>
  );
}

/** The voting table every fan knows, in faces: who left along the top, and in each person's row whoever they wrote down that night, green
 *  under it when that's who went home. */
function VoteChart({ s, ctx, book, eps, open, order, lit }: ViewProps & { order: string[] }) {
  const voted = eps.filter((e) => (book.wrote.get(e)?.length ?? 0) > 0 || order.some((n) => s.cell(n, e).k === "unknown"));
  const W = voted.length > 6 ? 42 : Math.floor((390 - NAMES - 8) / Math.max(1, voted.length));
  const last = new Map(book.people.map((p) => [p.name, p]));
  return (
    <div data-vote-chart>
      <div className="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="flex w-max min-w-full items-end border-b border-border pb-1.5 pt-2">
          <span className="type-small sticky left-0 z-10 flex flex-none items-center self-stretch bg-background pl-4 leading-tight text-muted-foreground" style={{ width: NAMES }}>
            Voted out
          </span>
          {voted.map((e) => {
            const g = book.votedOut.get(e) ?? [];
            return (
              <span key={e} className="grid flex-none justify-items-center gap-1" style={{ width: W }}>
                <b className="type-num text-num-row text-muted-foreground">{e}</b>
                <span className="flex overflow-hidden rounded-[2px]" style={{ width: W - 6, height: 34 }}>
                  {g.slice(0, 2).map((n) => (
                    <span key={n} className="relative min-w-0 flex-1">
                      <Pic name={n} ctx={ctx} gone className="!absolute inset-0 !size-full !rounded-none" />
                    </span>
                  ))}
                </span>
              </span>
            );
          })}
        </div>
        {order.map((n) => {
          const p = last.get(n)!;
          return (
            <button key={n} type="button" data-vote-row={n} ref={n === lit ? bring : undefined} onClick={(e) => open(n, nightAt(e, voted, p.last, (x) => s.cell(n, x).k !== "none"))} className={`${press} flex w-max min-w-full items-stretch border-b border-border`} style={{ height: 52 }}>
              <span className="sticky left-0 z-10 flex flex-none items-center gap-1.5 bg-background pl-4" style={{ width: NAMES }}>
                <Pic name={n} ctx={ctx} size={28} gone={p.grey} />
                <b className="min-w-0 flex-1 truncate text-detail font-semibold leading-tight">{ctx.call(n)}</b>
              </span>
              <span data-nights className="flex flex-none">
                {voted.map((e) => {
                  if (e > p.last) return <span key={e} style={{ width: W }} />;
                  const to = book.wrote.get(e)?.find(([by]) => by === n)?.[1];
                  const right = !!to && !!book.votedOut.get(e)?.includes(to);
                  return (
                    <span key={e} data-vote={`${n}:${e}`} className="relative grid flex-none place-items-center" style={{ width: W }}>
                      {to ? (
                        <span className="relative block overflow-hidden rounded-[2px]" style={{ width: W - 6, height: 44 }}>
                          <Pic name={to} ctx={ctx} className="!absolute inset-0 !size-full !rounded-none" />
                          {right && <i aria-hidden className="absolute inset-x-0 bottom-0 h-1 bg-good" />}
                        </span>
                      ) : s.cell(n, e).k === "unknown" ? (
                        <span className="block rounded-[2px]" style={{ width: W - 6, height: 44, background: UNKNOWN }} />
                      ) : s.cell(n, e).k === "none" ? (
                        <i aria-hidden className="block size-[4px] rounded-full bg-muted-foreground/60" />
                      ) : null}
                    </span>
                  );
                })}
              </span>
            </button>
          );
        })}
      </div>
      <Key items={[{ mark: <i aria-hidden className="block h-1 w-4 bg-good" />, words: "They went home" }, { mark: DOT, words: "There, vote not known" }, ...(voted.some((e) => order.some((n) => s.cell(n, e).k === "unknown")) ? [{ mark: <Square style={{ background: UNKNOWN }} />, words: "Not in yet" }] : [])]} />
      {book.unnamed.some((e) => voted.includes(e)) && (
        <p data-unnamed className="type-small px-4 pt-3 text-muted-foreground">
          Some votes in Episode {listed(book.unnamed.filter((e) => voted.includes(e)).map(String), 9)} were counted but not named, so they aren’t here.
        </p>
      )}
    </div>
  );
}

// ---------- a person on that stat, a night at a time ----------

function SpotSheet({ ctx, book, go, s, eps, order, rank, open }: PageProps & { s: Stat; eps: number[]; order: string[]; rank: Standing[]; open: { name: string; ep: number | null } }) {
  const { call } = ctx;
  const p = book.people.find((x) => x.name === open.name)!;
  const over = eps.filter((e) => e <= p.last);
  const v = (e: number) => valueOf(s.cell(p.name, e));
  const chart = s.unit === "faces";
  const best = over.slice().sort((a, b) => v(b) - v(a) || b - a)[0];
  const ep = open.ep && over.includes(open.ep) ? open.ep : chart ? (over.filter((e) => book.wrote.get(e)?.some(([by]) => by === p.name)).at(-1) ?? best) : best;
  const pick = (e: number) => go.patch({ open: { name: p.name, ep: e } });
  const i = order.indexOf(p.name);
  const step = (d: number) => order[i + d] ?? null;
  const me = rank.find((r) => r.name === p.name);
  const H = 72;
  const top = Math.max(1, ...rank.flatMap((r) => eps.map((e) => valueOf(s.cell(r.name, e)))));
  return (
    <Sheet open onOpenChange={(o) => !o && go.patch({ open: null })} title={call(p.name)} subtitle={chart ? s.label : `${s.label} · ${placeWords(s, rank, p.name)}`} stepper={{ prev: step(-1) && call(step(-1)!), next: step(1) && call(step(1)!), onStep: (d) => step(d) && go.patch({ open: { name: step(d)!, ep: null } }) }}>
      <div data-spot={`${p.name}:${s.key}`} className="pb-2">
        <div className="flex items-end gap-3">
          <Pic name={p.name} ctx={ctx} size={64} gone={p.grey} />
          {me && !chart && (
            <>
              <b className="type-score text-headline leading-none">{numberOf(s, me)}</b>
              <span className="type-small pb-1 text-muted-foreground">{s.unit === "share" ? "votes" : s.noun ? s.noun[me.v === 1 ? 0 : 1] : me.v === 1 ? "time" : "times"}</span>
            </>
          )}
        </div>
        <div className="mt-5 flex" role="group" aria-label="Pick a night">
          {eps.map((e) => {
            const inIt = e <= p.last;
            const c: Cell = inIt ? s.cell(p.name, e) : { k: "none" };
            const to = chart && inIt ? book.wrote.get(e)?.find(([by]) => by === p.name)?.[1] : null;
            const on = e === ep;
            const h = c.k === "num" ? Math.max(4, (Math.abs(c.v) / top) * (H - 16)) : 26;
            return (
              <button key={e} type="button" data-night={e} aria-pressed={on} disabled={!inIt} aria-label={`Episode ${e}`} onClick={() => pick(e)} className="nd-press relative flex min-w-0 flex-1 flex-col justify-end pt-1" style={{ height: H + 26 }}>
                <span className={`relative mx-px flex flex-1 flex-col items-center justify-end rounded-t-[2px] ${on ? "bg-secondary" : ""}`}>
                  {to ? (
                    <span className="relative block w-[calc(100%-2px)] overflow-hidden rounded-[2px]" style={{ height: 40 }}>
                      <Pic name={to} ctx={ctx} className="!absolute inset-0 !size-full !rounded-none" />
                      {book.votedOut.get(e)?.includes(to) && <i aria-hidden className="absolute inset-x-0 bottom-0 h-1 bg-good" />}
                    </span>
                  ) : c.k === "num" || c.k === "yes" || c.k === "miss" ? (
                    <>
                      {c.k === "num" && <b className={`type-num text-badge ${c.v < 0 ? "text-muted-foreground" : ""}`}>{numberOf(s, { v: c.v, tries: 0 })}</b>}
                      <i aria-hidden className="mt-0.5 block w-[calc(100%-4px)] rounded-t-[1px]" style={{ height: h, background: c.k === "miss" || (c.k === "num" && c.v < 0) ? undefined : on ? RAMP[4] : RAMP[2], boxShadow: c.k === "miss" || (c.k === "num" && c.v < 0) ? "inset 0 0 0 1.5px var(--edge)" : undefined }} />
                    </>
                  ) : c.k === "unknown" ? (
                    <i aria-hidden className="block h-[14px] w-[calc(100%-4px)] rounded-t-[1px]" style={{ background: UNKNOWN }} />
                  ) : inIt && c.k === "none" ? (
                    <i aria-hidden className="mb-0.5 block size-[3px] rounded-full bg-muted-foreground/60" />
                  ) : null}
                </span>
                <b className={`type-num grid h-[26px] place-items-center border-t text-num-row ${on ? "border-foreground text-foreground" : `border-border ${inIt ? "text-muted-foreground" : "text-muted-foreground/35"}`}`}>{e}</b>
              </button>
            );
          })}
        </div>
        <Night ctx={ctx} book={book} s={s} p={p} ep={ep} prev={over[over.indexOf(ep) - 1] ?? null} next={over[over.indexOf(ep) + 1] ?? null} onPick={pick} />
        <div className="mt-3 border-t border-border">
          <Door icon={List} attr="episode" onClick={() => ctx.go({ tab: "episodes", ep })}>{`All of Episode ${ep}`}</Door>
          <Door icon={UserRound} attr="person" onClick={() => go.to({ k: "person", name: p.name })}>{`Everything ${call(p.name)} did`}</Door>
        </div>
      </div>
    </Sheet>
  );
}

/** What happened to them that night, on this stat: who wrote their name, whose they wrote, or that it did; and what else they did. */
function Night({ ctx, book, s, p, ep, prev, next, onPick }: { ctx: Ctx; book: Book; s: Stat; p: Person; ep: number; prev: number | null; next: number | null; onPick: (e: number) => void }) {
  const { call } = ctx;
  const c = s.cell(p.name, ep);
  const by = (book.wrote.get(ep) ?? []).filter(([, to]) => to === p.name).map(([x]) => x);
  const to = (book.wrote.get(ep) ?? []).find(([x]) => x === p.name)?.[1];
  const left = !!book.gone.get(ep)?.includes(p.name);
  const voting = s.noun?.[1] === "votes";
  const night = partsOf(ctx.facts, ep, ctx.sc, ctx.game).flatMap((x) => x.moments).filter((x) => x.kind === "event" && x.units.some((u) => u.people.includes(p.name)) && !s.types.includes(x.type) && x.type !== s.key);
  // Votes that were cancelled that night, and by whom: "survived" means something else then.
  const cancelled = voting && c.k === "num" ? ctx.facts.filter((f) => f.ep === ep && f.kind === "event" && /cancelled votes/i.test(ctx.sc.labels[f.type] ?? "")).map((f) => f.name) : [];
  const n = c.k === "num" ? c.v : 0;
  const head = voting ? (c.k === "unknown" ? "Votes not known yet" : n ? `${n} ${s.noun![n === 1 ? 0 : 1]} against` : c.k === "away" ? "Not at a vote" : "No votes against") : s.unit === "faces" || s.key === VOTES.right ? (to ? `Voted for ${call(to)}` : c.k === "unknown" ? "Votes not known yet" : c.k === "away" ? "Not at a vote" : "Vote not known") : c.k === "num" ? `${numberOf(s, { v: c.v, tries: 0 })} ${s.noun ? s.noun[Math.abs(c.v) === 1 ? 0 : 1] : "times"}` : c.k === "yes" ? s.label : "Not that night";
  const arrow = "nd-press grid size-11 flex-none place-items-center rounded-[3px] disabled:opacity-30";
  return (
    <div data-readout={ep} className="mt-4 min-h-[148px]">
      <div className="-mx-2 flex items-center gap-1">
        {/* Around the night they change, so they're never read as the person's arrows over them. */}
        <button type="button" data-night-back aria-label="The night before" disabled={prev == null} onClick={() => prev && onPick(prev)} className={arrow}>
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <span className="min-w-0 flex-1 text-center">
          <span className="type-small block text-muted-foreground">Episode {ep}{left ? " · the night they left" : ""}</span>
          <b className="type-head block">{head}</b>
        </span>
        <button type="button" data-night-next aria-label="The next night" disabled={next == null} onClick={() => next && onPick(next)} className={arrow}>
          <ChevronRight className="size-5" aria-hidden />
        </button>
      </div>
      {voting && by.length > 0 && (
        <ul data-by={by.length} className="mt-2 flex flex-wrap gap-1.5">
          {by.map((x) => (
            <li key={x} className="w-[48px]">
              <Pic name={x} ctx={ctx} size={48} />
              <span className="mt-0.5 block whitespace-nowrap text-center text-badge tracking-[-0.02em] text-muted-foreground">{call(x)}</span>
            </li>
          ))}
        </ul>
      )}
      {voting && n > 0 && n !== by.length && <p className="type-small mt-1.5 text-muted-foreground">{by.length ? `The recaps count ${n} and name ${by.length} ${by.length === 1 ? "person" : "people"}` : "The recaps don’t say whose"}</p>}
      {cancelled.length > 0 && <p className="type-small mt-1.5 text-muted-foreground">{listed([...new Set(cancelled)].map(call))} cancelled votes that night</p>}
      {voting && n > 0 && !left && !!book.votedOut.get(ep)?.length && <p className="type-small mt-1.5 text-muted-foreground">{listed(book.votedOut.get(ep)!.map(call))} went home instead</p>}
      {(s.unit === "faces" || s.key === VOTES.right) && to && <p className="type-row mt-1 font-normal text-muted-foreground">{book.votedOut.get(ep)?.includes(to) ? `${call(to)} went home` : book.votedOut.get(ep)?.length ? `${listed(book.votedOut.get(ep)!.map(call))} went home instead` : "Nobody went home"}</p>}
      {night.length > 0 && (
        <p className="type-small mt-2 text-muted-foreground">
          Also: {night.map((x) => chipOf(x, ctx)).filter((x, i, xs) => xs.indexOf(x) === i).join(", ")}
        </p>
      )}
    </div>
  );
}

export function Door({ icon: Icon, attr, onClick, children }: { icon: typeof List; attr: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" data-door={attr} onClick={onClick} className={`${press} type-row flex min-h-[56px] w-full items-center gap-3 border-b border-border font-bold last:border-b-0`}>
      <Icon className="size-5 flex-none text-muted-foreground" aria-hidden />
      <span className="flex-1">{children}</span>
      <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

/** A page's scroll, back where it was. */
export function useScrollBack(y: number, key: string) {
  const done = useRef("");
  useEffect(() => {
    if (done.current === key) return;
    done.current = key;
    scrollTo(0, y);
  }, [y, key]);
}
