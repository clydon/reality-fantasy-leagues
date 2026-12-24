"use client";

// Castaways › Stats, the way in (docs/PLAN-every-stat.md): who leads what, then every stat by the show's own parts, each with whoever leads
// it, and the search that finds one by any plain word. Any stat is two taps from the tab.
import { useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { ChevronDown, ChevronRight, Crown, Search, Table2, X } from "lucide-react";
import { allOf, findPeople, findStats, leadWords, missingOf, numberOf, rankOf, topOf, valueOf, type Person, type Standing, type Stat } from "@/lib/stats/every";
import { useNav } from "../../nav";
import { openFace } from "../../face/open";
import { paths } from "../../routes";
import { FitLine } from "../../ui/fit-line";
import { FaceRow, Pic, press, readLately, season, useSeat, type Ctx } from "./pieces";

/** Every stat's standings over the season so far, once. */
export const useRanks = (ctx: Ctx) => {
  const { book } = ctx;
  return useMemo(() => new Map<string, Standing[]>(book.all.map((s) => [s.key, s.unit === "faces" ? [] : rankOf(s, book.people, allOf(book.mark))])), [book]);
};
export type Ranks = ReturnType<typeof useRanks>;

export function StatsHome({ ctx }: { ctx: Ctx }) {
  const { book, seasonId } = ctx;
  const nav = useNav();
  const ranks = useRanks(ctx);
  const [seat, setSeat] = useSeat(`${seasonId}:home`);
  const q = seat.q ?? "";
  const lately = useSyncExternalStore(() => () => {}, () => readLately(seasonId), () => "");
  return (
    <section data-every-stat="home" className="pb-4">
      {!q && (
        <div data-leaders className="flex flex-col gap-0.5">
          {ctx.complete && book.winner && <WinnerPlate p={book.winner} ctx={ctx} onOpen={() => openFace(seasonId, book.winner!.name)} />}
          {book.favourites.map((s) => (
            <LeaderPlate key={s.key} s={s} ctx={ctx} rank={ranks.get(s.key)!} onOpen={() => nav.open(paths.stat(seasonId, s.key))} />
          ))}
        </div>
      )}
      <div className="px-4 pt-4">
        <StatList
          ctx={ctx}
          ranks={ranks}
          q={q}
          setQ={(next) => setSeat({ q: next })}
          lately={lately.split(" ")}
          skip={book.favourites}
          onStat={(key) => nav.open(paths.stat(seasonId, key))}
          onPerson={(name) => openFace(seasonId, name)}
          onTable={() => nav.open(paths.castTable(seasonId))}
        />
      </div>
    </section>
  );
}

/** Once you've seen the finale, who won comes before who had the most of anything. */
function WinnerPlate({ p, ctx, onOpen }: { p: Person; ctx: Ctx; onOpen: () => void }) {
  const how = ctx.book.parts.find((x) => x.id === "waysOut")?.stats.find((s) => valueOf(s.cell(p.name, p.last)));
  return (
    <button type="button" data-winner onClick={onOpen} className={`${press} flex min-h-[68px] w-full items-stretch overflow-hidden bg-good text-good-foreground`}>
      <span className="relative block w-[84px] flex-none overflow-hidden">
        <Pic p={p} wide className="inset-0 [&>img]:object-[50%_12%]" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col justify-center gap-1 py-2 pl-3.5">
        <span className="type-small font-semibold leading-none">{how?.label ?? "Winner"}</span>
        <PlateLine>{p.first}</PlateLine>
      </span>
      <Crown className="mr-1 size-6 flex-none self-center" aria-hidden />
      <ChevronRight className="mr-3 size-4 flex-none self-center" aria-hidden />
    </button>
  );
}

/** Whoever a plate is about, whole on its one line, or two where even its least size won't hold them ("Johnny Bananas and Cara Maria"). */
export const PlateLine = ({ from = 26, children }: { from?: number; children: string }) => (
  <b className="type-caption block text-num-lead leading-none">
    <FitLine two className="name-gap" sizes={[26, 24, 22, 20, 18, 16].filter((s) => s <= from)}>
      {children}
    </FitLine>
  </b>
);

/** Who leads a favourite, as the app's lower third: the face, the stat, the name, the number. */
function LeaderPlate({ s, ctx, rank, onOpen }: { s: Stat; ctx: Ctx; rank: Standing[]; onOpen: () => void }) {
  const top = topOf(s, rank);
  return (
    <button type="button" data-leader={s.key} onClick={onOpen} className={`${press} flex min-h-[68px] w-full items-stretch overflow-hidden bg-plate text-plate-foreground`}>
      <span className="flex w-[84px] flex-none">
        {top.slice(0, 2).map((r) => (
          <span key={r.name} className="relative block min-w-0 flex-1 overflow-hidden">
            <Pic p={r} wide gone={r.grey} className="inset-0 [&>img]:object-[50%_12%]" />
          </span>
        ))}
      </span>
      <span className="flex min-w-0 flex-1 flex-col justify-center gap-1 py-2 pl-3.5">
        <span className="type-small font-medium leading-tight text-plate-muted">
          {s.label}
          {upTo(s, ctx)}
        </span>
        <PlateLine from={top.length > 2 ? 22 : 26}>{top.length > 2 ? `${top[0].first} and ${top.length - 1} more` : leadWords(s, rank).replace(/^Only /, "")}</PlateLine>
      </span>
      <b className="type-num flex min-w-[64px] flex-none items-center justify-end pr-1.5 text-headline-card [word-spacing:.12em]">{numberOf(s, rank[0])}</b>
      <ChevronRight className="mr-3 size-4 flex-none self-center text-plate-muted" aria-hidden />
    </button>
  );
}

/** The nights at the end that aren't in, said beside a number that would otherwise pass for final: ", through Ep 11". */
export function upTo(s: Stat, { book, ep }: Pick<Ctx, "book" | "ep">): string {
  const over = allOf(book.mark);
  const out = missingOf(s, book.people, over);
  const last = Math.max(0, ...over.filter((e) => !out.includes(e)));
  return out.at(-1) === book.mark && last ? `, through ${ep} ${last}` : "";
}

/** Every stat by the show's parts. In the page, and in the sheet a stat's own name opens. */
export function StatList({
  ctx,
  ranks,
  parts = ctx.book.parts,
  q,
  setQ,
  lately = [],
  skip = [],
  on,
  onStat,
  onPerson,
  onTable,
}: {
  ctx: Ctx;
  ranks: Ranks;
  /** Only these (the table's own columns). */
  parts?: Ctx["book"]["parts"];
  q: string;
  setQ: (q: string) => void;
  lately?: string[];
  /** The favourites, when they're already over it. */
  skip?: Stat[];
  on?: string;
  onStat: (key: string) => void;
  onPerson: (name: string) => void;
  onTable?: () => void;
}) {
  const { book } = ctx;
  const all = useMemo(() => parts.flatMap((p) => p.stats), [parts]);
  const found = useMemo(() => (q.trim() ? findStats({ all }, q) : null), [all, q]);
  const names = findPeople(book, q);
  const recent = lately.map((k) => all.find((s) => s.key === k)).filter((s): s is Stat => !!s && !skip.includes(s) && s.key !== on).slice(0, 3);
  const row = (s: Stat) => <StatRow key={s.key} s={s} ctx={ctx} rank={ranks.get(s.key) ?? []} on={s.key === on} onOpen={() => onStat(s.key)} />;
  const jump = (el: HTMLElement, id: string) =>
    el
      .closest("[data-stat-list]")!
      .querySelector(`[data-stat-part="${CSS.escape(id)}"]`)!
      .scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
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
        <input
          data-find-stat
          value={q}
          onChange={(e) => setQ(e.target.value)}
          enterKeyHint="search"
          autoCorrect="off"
          placeholder="Find a stat or a name"
          aria-label="Find a stat or a name"
          className="h-12 w-full rounded-[3px] bg-secondary pl-11 pr-11 text-body outline-none placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground"
        />
        {q && (
          <button type="button" aria-label="Clear" onClick={() => setQ("")} className="absolute right-0 top-0 grid size-12 place-items-center">
            <X className="size-5" aria-hidden />
          </button>
        )}
      </label>
      {!q && parts.length > 1 && (
        <div data-jump role="group" aria-label="Go to" className="-mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {parts.map((p) => (
            <button key={p.id} type="button" data-jump-to={p.id} onClick={(e) => jump(e.currentTarget, p.id)} className="nd-press h-11 flex-none whitespace-nowrap rounded-[3px] bg-secondary px-3 text-body-small font-semibold">
              {p.label}
            </button>
          ))}
        </div>
      )}
      {!q && recent.length > 0 && (
        <div data-lately className="-mx-4 mt-3 flex items-center gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <span className="type-small flex-none pr-1 text-muted-foreground">Lately</span>
          {recent.map((s) => (
            <button key={s.key} type="button" data-recent={s.key} onClick={() => onStat(s.key)} className="nd-press h-11 flex-none whitespace-nowrap rounded-[3px] bg-secondary px-3 text-body-small font-semibold">
              {s.label}
            </button>
          ))}
        </div>
      )}
      {found ? (
        <div data-found={found.length} aria-live="polite" className="mt-2">
          {names.map((p) => (
            <button key={p.name} type="button" data-found-name={p.name} onClick={() => onPerson(p.name)} className={`${press} flex min-h-[60px] w-full items-center gap-3 border-b border-border`}>
              <Pic p={p} size={40} gone={p.grey} />
              <span className="type-row flex-1">Everything {p.first} did</span>
              <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
            </button>
          ))}
          {found.map(row)}
          {!found.length && !names.length && (
            <div className="py-5">
              <b className="type-head block [overflow-wrap:anywhere]">Nothing called “{q.trim()}”</b>
              <p className="type-row mt-1 font-normal text-muted-foreground">{season(ctx.show)} isn’t counted that way here yet.</p>
            </div>
          )}
        </div>
      ) : (
        parts.map((p) => <PartOfList key={p.id} id={p.id} label={p.label} stats={p.stats} has={(s) => s.unit === "faces" || (ranks.get(s.key)?.length ?? 0) > 0} row={row} />)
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
        <button type="button" data-none-yet={id} aria-expanded={false} onClick={() => setAll(true)} className={`${press} -mx-4 flex min-h-[52px] w-[calc(100%+32px)] items-center gap-3 border-b border-border px-4 text-muted-foreground`}>
          <span className="type-small min-w-0 flex-1 truncate">None recorded: {none.map((s) => s.label).join(", ")}</span>
          <ChevronDown className="size-4 flex-none" aria-hidden />
        </button>
      )}
    </section>
  );
}

/** A stat with whoever leads it. */
function StatRow({ s, ctx, rank, on, onOpen }: { s: Stat; ctx: Ctx; rank: Standing[]; on?: boolean; onOpen: () => void }) {
  const top = topOf(s, rank);
  const chart = s.unit === "faces";
  const none = !rank.length && !chart;
  // Everyone tied on one each: how many people is the news, not the one.
  const flat = !none && !chart && top.length === rank.length && rank.length > 2;
  const faces = chart ? ctx.book.people.slice().sort((a, b) => b.last - a.last) : top;
  return (
    <button type="button" data-stat={s.key} aria-current={on ? "true" : undefined} onClick={onOpen} className={`${press} -mx-4 flex min-h-[60px] w-[calc(100%+32px)] items-center gap-3 border-b border-border px-4 py-1.5 ${on ? "chosen" : ""}`}>
      <span className="flex w-[52px] flex-none items-center">
        {none ? <span aria-hidden className="block size-11 rounded-[2px] bg-secondary" /> : <FaceRow people={faces} size={chart || top.length > 1 ? 30 : 44} max={2} grey={false} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className={`type-row block leading-tight ${none ? "font-normal text-muted-foreground" : ""}`}>{s.label}</span>
        <span className="type-small block text-muted-foreground">{none ? "None recorded" : chart ? "Every vote, by night" : `${flat ? `${rank.length} people` : leadWords(s, rank)}${upTo(s, ctx)}`}</span>
      </span>
      {!none && !chart && <b className="type-num flex-none text-num [word-spacing:.12em]">{flat && rank[0].v === 1 ? "" : numberOf(s, rank[0])}</b>}
      <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}
