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
import { Pic, press, readLately, season, useSeat, type Ctx } from "./pieces";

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
          {ctx.complete && book.winners.map((p) => <WinnerPlate key={p.name} p={p} ctx={ctx} onOpen={() => openFace(seasonId, p.name)} />)}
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
      <b className="type-num flex min-w-[64px] flex-none items-center justify-end gap-1 pr-1.5 text-headline-card [word-spacing:.12em]">
        {numberOf(s, rank[0])}
        {top.length > 1 && <small className="type-small font-semibold not-italic text-plate-muted">each</small>}
      </b>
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
  const has = (s: Stat) => s.unit === "faces" || (ranks.get(s.key)?.length ?? 0) > 0;
  // What leads the page is said there, once; a search still finds it.
  const said = (s: Stat) => !!onTable && skip.includes(s);
  const some = parts.filter((p) => p.stats.some((s) => has(s) && !said(s)));
  const jump = (el: HTMLElement, id: string) =>
    el
      .closest("[data-stat-list]")!
      .querySelector(`[data-stat-part="${CSS.escape(id)}"]`)!
      .scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  return (
    <div data-stat-list>
      {onTable && !q && (
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="type-section">{skip.length ? "Everything else" : "Every stat"}</h2>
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
      {!q && some.length > 1 && (
        <div data-jump role="group" aria-label="Go to" className="-mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {some.map((p) => (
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
        <>
          {some.map((p) => (
            <PartOfList key={p.id} id={p.id} label={p.label}>
              {p.stats.filter((s) => has(s) && !said(s)).map(row)}
            </PartOfList>
          ))}
          <NobodyYet stats={all.filter((s) => !has(s))} row={row} />
        </>
      )}
    </div>
  );
}

/** One of the show's parts: its stats that somebody has. */
function PartOfList({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <section data-stat-part={id} className="scroll-mt-[96px] pt-7">
      <h3 className="type-label pb-2 text-muted-foreground">{label}</h3>
      {children}
    </section>
  );
}

/** What nobody has done yet, all of it under one line that says how much: it was a line at the foot of every part. */
function NobodyYet({ stats, row }: { stats: Stat[]; row: (s: Stat) => ReactNode }) {
  const [open, setOpen] = useState(false);
  if (!stats.length) return null;
  return (
    <section className="pt-7">
      <button type="button" data-none-yet={stats.length} aria-expanded={open} onClick={() => setOpen(!open)} className={`${press} -mx-4 flex min-h-[56px] w-[calc(100%+32px)] items-center gap-3 border-y border-border px-4`}>
        <span className="type-row min-w-0 flex-1">Nobody has these yet</span>
        <b className="type-num text-num text-muted-foreground">{stats.length}</b>
        <ChevronDown className={`size-4 flex-none text-muted-foreground transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && stats.map(row)}
    </section>
  );
}

/** Whoever's next after the one in front, as far as the line has room: "Devin 3 · Jelly 2". Nobody where the front is shared. */
function nextFew(s: Stat, rank: Standing[], room: number): string {
  let said = "";
  for (const r of rank.slice(topOf(s, rank).length).slice(0, 2)) {
    const more = `${said ? `${said} · ` : ""}${r.first} ${numberOf(s, r)}`;
    if (more.length > room) break;
    said = more;
  }
  return said;
}

/** A stat with whoever's best at it, as the plates over it are drawn: the face, the stat small, their name lit, the number big; who's next beside
 *  the name, quiet. */
function StatRow({ s, ctx, rank, on, onOpen }: { s: Stat; ctx: Ctx; rank: Standing[]; on?: boolean; onOpen: () => void }) {
  const top = topOf(s, rank);
  const chart = s.unit === "faces";
  const cls = `${press} -mx-4 flex w-[calc(100%+32px)] items-stretch border-b border-border ${on ? "chosen" : ""}`;
  if (!rank.length && !chart)
    return (
      <button type="button" data-stat={s.key} aria-current={on ? "true" : undefined} onClick={onOpen} className={`${cls} min-h-[52px] items-center gap-3 px-4 py-2`}>
        <span className="type-row min-w-0 flex-1 font-normal text-muted-foreground">{s.label}</span>
        <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
      </button>
    );
  // Everyone tied on one each: how many people is the news, not the one.
  const flat = !chart && top.length === rank.length && rank.length > 2;
  const faces = chart ? ctx.book.people.slice().sort((a, b) => b.last - a.last) : top;
  const who = chart ? "Every vote" : flat ? `${rank.length} ${ctx.show.words.people.toLowerCase()}` : top.length > 2 ? `${top[0].first} and ${top.length - 1} more` : leadWords(s, rank).replace(/^Only /, "");
  // ("then": a name beside a name read as somebody who had to do with it.)
  const next = chart || flat || top.length > 1 ? "" : nextFew(s, rank, 20 - who.length);
  return (
    <button type="button" data-stat={s.key} aria-current={on ? "true" : undefined} onClick={onOpen} className={`${cls} min-h-[68px]`}>
      <span className="flex w-[68px] flex-none" aria-hidden>
        {faces.slice(0, 2).map((r) => (
          <span key={r.name} className="relative block min-w-0 flex-1 overflow-hidden">
            <Pic p={r} wide className="inset-0 [&>img]:object-[50%_12%]" />
          </span>
        ))}
      </span>
      <span className="flex min-w-0 flex-1 flex-col justify-center gap-1 py-2 pl-3">
        <span className="type-small leading-tight text-foreground/80">
          {s.label}
          {upTo(s, ctx)}
        </span>
        <span className="flex min-w-0 items-baseline gap-2">
          <b data-lead className="type-caption min-w-0 text-num leading-none">
            <FitLine two className="name-gap" sizes={[22, 20, 18, 16]}>{who}</FitLine>
          </b>
          {next && <span className="type-small flex-none whitespace-nowrap leading-none text-muted-foreground">then {next}</span>}
        </span>
      </span>
      {!chart && (
        <b className="type-num flex flex-none items-center gap-1 pl-2 pr-1.5 text-num-lead [word-spacing:.12em]">
          {numberOf(s, rank[0])}
          {top.length > 1 && <small className="type-small font-semibold not-italic text-muted-foreground">each</small>}
        </b>
      )}
      <ChevronRight className="mr-3 size-4 flex-none self-center text-muted-foreground" aria-hidden />
    </button>
  );
}
