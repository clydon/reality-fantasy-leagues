"use client";

// Castaways › Stats, by person (docs/design-round/every-stat.md): someone whole (what they lead, their votes night by night, every stat with
// their place in it), two side by side, and the table of everyone by everything. Development only.
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ChevronDown, ChevronRight, UsersRound } from "lucide-react";
import { Sheet } from "../../ui/sheet";
import type { Ctx } from "./fix";
import { FaceRow, Pic } from "./pieces";
import { listed } from "./moments";
import { StatList, SubBar, season, type PageProps } from "./every-stat";
import { VOTES, allOf, leads, nightsOf, numberOf, placeWords, rankOf, topOf, type Book, type Standing, type Stat } from "./stats";

const press = "nd-press text-left";
/** Every stat's standings, once. */
const useRanks = (book: Book) => useMemo(() => new Map(book.all.filter((s) => s.unit !== "faces").map((s) => [s.key, rankOf(s, book.people, allOf(book.mark))])), [book]);
/** What a stat of someone's says of the season they had: never how they left (that's under their name), nor a game's points. */
const telling = (s: Stat) => !s.key.startsWith("points:") && s.key !== VOTES.most && s.key !== VOTES.against;

// ---------- a person, whole ----------

export function PersonPage({ ctx, lab, book, page, go }: PageProps) {
  const name = page.name!;
  const { call } = ctx;
  const ranks = useRanks(book);
  const [picking, setPicking] = useState(false);
  const p = book.people.find((x) => x.name === name)!;
  const mine = (s: Stat) => ranks.get(s.key)?.find((r) => r.name === name);
  const ways = book.parts.find((x) => x.id === "waysOut")?.stats ?? [];
  const best = book.all.filter((s) => telling(s) && !ways.includes(s) && ranks.has(s.key) && leads(s, ranks.get(s.key)!, name)).sort((a, b) => topOf(a, ranks.get(a.key)!).length - topOf(b, ranks.get(b.key)!).length || (mine(b)?.v ?? 0) - (mine(a)?.v ?? 0)).slice(0, 3);
  const how = ways.find((s) => mine(s));
  const nights = allOf(p.last).filter((e) => book.wrote.get(e)?.some(([a, b]) => a === name || b === name) || book.by.get(VOTES.against)?.cell(name, e).k === "num");
  const open = (s: Stat) => go.to({ k: "stat", id: s.key, name });
  return (
    <section data-every-stat="person" data-person-page={name} className="pb-6">
      <SubBar go={go} title={season(ctx)} />
      <div className="relative isolate h-[172px] overflow-hidden bg-plate text-white">
        <Pic name={name} ctx={ctx} gone={p.grey} className="!absolute inset-y-0 right-0 !size-auto !w-[68%] !rounded-none [mask-image:linear-gradient(270deg,#000_52%,transparent)] [&>img]:object-[50%_14%]" />
        <span className="absolute inset-x-4 bottom-4 flex flex-col items-start gap-1.5">
          <h2 className="type-title max-w-[70%] text-headline [text-shadow:0_1px_10px_rgba(0,0,0,.55)]">{call(name)}</h2>
          <span className="type-row [text-shadow:0_1px_6px_rgba(0,0,0,.7)]">{how ? `${how.label}, Episode ${p.last}` : lab.stage === "complete" ? "" : "Still in"}</span>
        </span>
      </div>
      {best.length > 0 && (
        <div data-best className="px-4 pt-0.5">
          <div className="-mx-4 flex flex-col gap-0.5">
            {best.map((s) => {
              return (
                <button key={s.key} type="button" data-best-stat={s.key} onClick={() => open(s)} className={`${press} flex min-h-[68px] w-full items-center gap-3 bg-plate px-4 py-2.5 text-plate-foreground`}>
                  <span className="min-w-0 flex-1">
                    <b className="type-caption block text-num leading-none">{s.label}</b>
                    <span className="type-small mt-1 block text-plate-muted">{[placeWords(s, ranks.get(s.key)!, name), nightsOf(s, p, allOf(book.mark))].filter(Boolean).join(" · ")}</span>
                  </span>
                  <b className="type-num flex-none text-headline-card [word-spacing:.12em]">{numberOf(s, mine(s)!)}</b>
                </button>
              );
            })}
          </div>
        </div>
      )}
      <button type="button" data-compare onClick={() => setPicking(true)} className={`${press} type-row flex min-h-[56px] w-full items-center gap-3 border-b border-border px-4`}>
        <UsersRound className="size-5 flex-none text-muted-foreground" aria-hidden />
        <span className="flex-1">Compare {call(name)} with someone</span>
        <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
      </button>
      {nights.length > 0 && <TheirVotes ctx={ctx} book={book} name={name} nights={nights} onOpen={() => go.to({ k: "stat", id: VOTES.chart, name })} />}
      {book.parts.map((part) => {
        const rows = part.stats.filter((s) => mine(s) && !(s.unit === "share" && !mine(s)!.tries));
        if (!rows.length || part.id === "waysOut") return null;
        return (
          <section key={part.id} className="px-4 pt-6">
            <h3 className="type-label pb-1 text-muted-foreground">{part.label}</h3>
            {rows.map((s) => (
              <button key={s.key} type="button" data-their-stat={s.key} onClick={() => open(s)} className={`${press} -mx-4 flex min-h-[56px] w-[calc(100%+32px)] items-center gap-3 border-b border-border px-4 py-1.5`}>
                <span className="min-w-0 flex-1">
                  <span className="type-row block leading-tight">{s.label}</span>
                  <span className="type-small block text-muted-foreground">{placeWords(s, ranks.get(s.key)!, name)}</span>
                </span>
                <b className="type-num flex-none text-num [word-spacing:.12em]">{numberOf(s, mine(s)!)}</b>
                <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
              </button>
            ))}
          </section>
        );
      })}
      <PickPerson open={picking} onOpenChange={setPicking} title={`${call(name)} and who?`} ctx={ctx} book={book} except={[name]} onPick={(b) => (setPicking(false), go.to({ k: "two", name, b }))} />
    </section>
  );
}

/** Their votes, a night a row: whose name they wrote, and who wrote theirs. */
function TheirVotes({ ctx, book, name, nights, onOpen }: { ctx: Ctx; book: Book; name: string; nights: number[]; onOpen: () => void }) {
  const { call } = ctx;
  const [all, setAll] = useState(false);
  const shown = all ? nights : nights.slice(-5);
  return (
    <section data-their-votes className="px-4 pt-7">
      <button type="button" onClick={onOpen} className={`${press} flex min-h-11 w-full items-center gap-2`}>
        <h3 className="type-section flex-1">{call(name)}’s votes</h3>
        <span className="type-small text-muted-foreground">Everyone’s</span>
        <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
      </button>
      <div className="type-small grid grid-cols-[34px_1fr_1fr] gap-2 border-b border-border pb-1.5 text-muted-foreground">
        <span>Ep</span>
        <span>Voted for</span>
        <span>Voted against {call(name)}</span>
      </div>
      {shown.map((e) => {
        const wrote = book.wrote.get(e) ?? [];
        const to = wrote.find(([a]) => a === name)?.[1];
        const by = wrote.filter(([, b]) => b === name).map(([a]) => a);
        const right = !!to && !!book.votedOut.get(e)?.includes(to);
        // The pages' own count, which can be more than the names they give.
        const count = book.by.get(VOTES.against)?.cell(name, e);
        const votes = count?.k === "num" ? count.v : by.length;
        return (
          <div key={e} data-their-vote={e} className="grid min-h-[52px] grid-cols-[34px_1fr_1fr] items-center gap-2 border-b border-border py-1">
            <b className="type-num text-num-row text-muted-foreground">{e}</b>
            <span className="flex min-w-0 items-center gap-2">
              {to ? (
                <>
                  <span className="relative block flex-none overflow-hidden rounded-[2px]">
                    <Pic name={to} ctx={ctx} size={36} />
                    {right && <i aria-hidden className="absolute inset-x-0 bottom-0 h-1 bg-good" />}
                  </span>
                  <span className="min-w-0">
                    <span className="type-row block truncate leading-tight">{call(to)}</span>
                    {right && <span className="block text-badge text-muted-foreground">Went home</span>}
                  </span>
                </>
              ) : (
                <span className="type-small text-muted-foreground">Not known</span>
              )}
            </span>
            <span className="flex min-w-0 items-center gap-2">
              {by.length > 0 && <FaceRow names={by} ctx={ctx} size={28} max={4} on="var(--background)" />}
              <b className="type-num text-num-row">{votes || ""}</b>
            </span>
          </div>
        );
      })}
      {!all && nights.length > 5 && (
        <button type="button" data-all-votes onClick={() => setAll(true)} className="nd-press type-row flex min-h-11 w-full items-center gap-2 text-muted-foreground">
          All {nights.length} nights
          <ChevronDown className="size-4" aria-hidden />
        </button>
      )}
    </section>
  );
}

function PickPerson({ open, onOpenChange, title, ctx, book, except, onPick }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; ctx: Ctx; book: Book; except: string[]; onPick: (n: string) => void }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={title}>
      <div data-pick-person className="grid grid-cols-4 gap-x-2 gap-y-3 pb-5 pt-1">
        {book.people
          .filter((p) => !except.includes(p.name))
          .sort((a, b) => b.last - a.last || a.name.localeCompare(b.name))
          .map((p) => (
            <button key={p.name} type="button" data-pick={p.name} onClick={() => onPick(p.name)} className="nd-press min-w-0 text-center">
              <Pic name={p.name} ctx={ctx} gone={p.grey} className="!aspect-square !w-full" />
              <span className="mt-1 block truncate text-detail font-semibold">{ctx.call(p.name)}</span>
            </button>
          ))}
      </div>
    </Sheet>
  );
}

// ---------- two, side by side ----------

export function TwoPage({ ctx, book, page, go }: PageProps) {
  const [a, b] = [page.name!, page.b!];
  const { call } = ctx;
  const ranks = useRanks(book);
  const [swap, setSwap] = useState<"name" | "b" | null>(null);
  const at = (s: Stat, n: string): Standing => ranks.get(s.key)?.find((r) => r.name === n) ?? { name: n, last: 0, home: false, grey: false, v: 0, tries: 0 };
  // How often they wrote the same name, of the nights both votes are known.
  const both = [...book.wrote].map(([ep, w]) => ({ ep, x: w.find(([by]) => by === a)?.[1], y: w.find(([by]) => by === b)?.[1] })).filter((n) => n.x && n.y);
  const together = both.filter((n) => n.x === n.y);
  const wrote = (x: string, y: string) => [...book.wrote].filter(([, w]) => w.some(([by, to]) => by === x && to === y)).map(([ep]) => ep).sort((p, q) => p - q);
  const said = [
    [a, b],
    [b, a],
  ].map(([x, y]) => ({ x, y, eps: wrote(x, y) })).filter((r) => r.eps.length);
  const ways = book.parts.find((x) => x.id === "waysOut")?.stats ?? [];
  const wayFor = (n: string) => ways.find((s) => ranks.get(s.key)?.some((r) => r.name === n))?.label ?? "Still in";
  const head = (n: string, side: "name" | "b") => {
    const p = book.people.find((x) => x.name === n)!;
    return (
      <button type="button" data-swap={side} onClick={() => setSwap(side)} aria-label={`${call(n)}. Pick someone else`} className="nd-press relative block h-[164px] min-w-0 flex-1 overflow-hidden bg-plate text-left text-white">
        <Pic name={n} ctx={ctx} gone={p.grey} className="!absolute inset-0 !size-full !rounded-none [&>img]:object-[50%_14%]" />
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-3/5 bg-[linear-gradient(180deg,transparent,rgba(8,10,16,.86))]" />
        <span className={`absolute inset-x-3 bottom-2.5 flex items-center gap-1.5 ${side === "b" ? "flex-row-reverse" : ""}`}>
          <span className={`min-w-0 ${side === "b" ? "text-right" : ""}`}>
            <b className="type-caption block truncate text-headline-card leading-none">{call(n)}</b>
            <span className="type-small mt-1 block leading-none">{wayFor(n)}</span>
          </span>
          <ChevronDown className="size-4 flex-none opacity-80" aria-hidden />
        </span>
      </button>
    );
  };
  return (
    <section data-every-stat="two" className="pb-6">
      <SubBar go={go} title={season(ctx)} />
      <div className="flex gap-0.5">
        {head(a, "name")}
        {head(b, "b")}
      </div>
      {both.length > 0 && (
        <div data-together className="border-b border-border px-4 py-3.5">
          <span className="flex items-baseline gap-2.5">
            <b className="type-num text-headline-card [word-spacing:.12em]">
              {together.length} of {both.length}
            </b>
            <span className="type-row">votes the same</span>
          </span>
          {said.map((r) => (
            <span key={r.x} className="type-small mt-1 block text-muted-foreground">
              {call(r.x)} voted for {call(r.y)} in Ep {listed(r.eps.map(String), 9)}
            </span>
          ))}
        </div>
      )}
      {book.parts.map((part) => {
        const rows = part.stats.filter((s) => s.unit !== "faces" && part.id !== "waysOut" && (at(s, a).v || at(s, b).v));
        if (!rows.length) return null;
        return (
          <section key={part.id} className="px-4 pt-5">
            <h3 className="type-label pb-1 text-center text-muted-foreground">{part.label}</h3>
            {rows.map((s) => {
              const [x, y] = [at(s, a), at(s, b)];
              const n = (r: Standing) => (s.unit === "share" ? (r.tries ? r.v / r.tries : 0) : Math.max(0, r.v));
              const top = s.unit === "share" ? 1 : Math.max(1, ...(ranks.get(s.key) ?? []).map((r) => r.v));
              const side = (r: Standing, o: Standing, right: boolean) => (
                <span className={`flex min-w-0 flex-1 items-center gap-2 ${right ? "" : "flex-row-reverse"}`}>
                  <i aria-hidden className={`block h-2 flex-1 ${right ? "" : "[transform:scaleX(-1)]"}`}>
                    <i className="block h-full rounded-r-[1px]" style={{ width: `${(n(r) / top) * 100}%`, background: n(r) >= n(o) ? "var(--foreground)" : "var(--edge)" }} />
                  </i>
                  <b className={`type-num min-w-[34px] flex-none whitespace-nowrap text-num [word-spacing:.12em] ${right ? "text-right" : ""} ${n(r) >= n(o) ? "" : "font-normal text-muted-foreground"}`}>{s.unit === "share" && !r.tries ? "–" : numberOf(s, r)}</b>
                </span>
              );
              return (
                <button key={s.key} type="button" data-two-stat={s.key} onClick={() => go.to({ k: "stat", id: s.key })} className="nd-press block min-h-[56px] w-full border-b border-border py-2">
                  <span className="type-small block text-center font-medium leading-tight">{s.label}</span>
                  <span className="mt-1 flex items-center gap-1">
                    {side(x, y, false)}
                    {side(y, x, true)}
                  </span>
                </button>
              );
            })}
          </section>
        );
      })}
      <PickPerson open={!!swap} onOpenChange={(o) => !o && setSwap(null)} title="Pick someone" ctx={ctx} book={book} except={[a, b]} onPick={(n) => (go.patch({ [swap!]: n }), setSwap(null))} />
    </section>
  );
}

// ---------- everyone by everything ----------

const COL = 72;
const NAMES = 116;

/** The whole season as a table: names held at the left, the show's parts and every stat held along the top, sorted by a tap on a head. */
export function TablePage({ ctx, lab, book, page, go }: PageProps) {
  const ranks = useRanks(book);
  const parts = book.parts.map((p) => ({ ...p, stats: p.stats.filter((s) => s.unit !== "faces" && p.id !== "waysOut" && (ranks.get(s.key)?.length ?? 0) > 0) })).filter((p) => p.stats.length);
  const cols = parts.flatMap((p) => p.stats);
  const id = page.id && cols.some((s) => s.key === page.id) ? page.id : book.favourites[0].key;
  const by = book.by.get(id)!;
  const rank = ranks.get(id)!;
  const rest = book.people.filter((p) => !rank.some((r) => r.name === p.name)).sort((a, b) => b.last - a.last || a.name.localeCompare(b.name));
  const rows = [...rank, ...rest];
  const cell = (s: Stat, n: string) => ranks.get(s.key)!.find((r) => r.name === n);
  const best = new Map(cols.map((s) => [s.key, new Set(topOf(s, ranks.get(s.key)!).map((r) => r.name))]));
  const starts = new Set(parts.map((p) => p.stats[0].key));
  const [picking, setPicking] = useState(false);
  const [q, setQ] = useState("");
  const box = useRef<HTMLDivElement>(null);
  // The column it's sorted by is on screen, however it was picked.
  useEffect(() => {
    const el = box.current;
    const col = el?.querySelector<HTMLElement>(`[data-sort="${id}"]`)?.closest("th");
    if (!el || !col) return;
    const [l, r] = [col.offsetLeft - NAMES, col.offsetLeft + col.offsetWidth];
    if (l < el.scrollLeft || r > el.scrollLeft + el.clientWidth) el.scrollLeft = Math.max(0, l - 24);
  }, [id]);
  return (
    <section data-every-stat="table" className="flex h-[calc(100svh-66px)] flex-col">
      <SubBar go={go} title={season(ctx)} />
      <button type="button" data-stat-picker onClick={() => setPicking(true)} className={`${press} flex min-h-12 flex-none items-center gap-2 border-b border-border px-4`}>
        <span className="type-small flex-none text-muted-foreground">Most first</span>
        <b className="type-row min-w-0 flex-1 truncate">{by.label}</b>
        <span className="grid size-7 flex-none place-items-center rounded-[3px] bg-secondary">
          <ChevronDown className="size-5" aria-hidden />
        </span>
      </button>
      <Sheet open={picking} onOpenChange={setPicking} title="Sort by" tall>
        <StatList ctx={ctx} lab={lab} book={{ ...book, parts }} q={q} setQ={setQ} lately={[]} on={id} onStat={(x) => (setPicking(false), go.patch({ id: x }))} onPerson={(name) => (setPicking(false), go.to({ k: "person", name }))} />
      </Sheet>
      <div ref={box} data-table-scroll className="min-h-0 flex-1 overflow-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <table className="border-separate border-spacing-0">
          <thead className="sticky top-0 z-20">
            <tr>
              <th className="sticky left-0 z-10 bg-background" style={{ minWidth: NAMES }} />
              {parts.map((p) => (
                <th key={p.id} colSpan={p.stats.length} className="h-7 border-l border-border bg-background p-0 text-left align-bottom">
                  <span className="type-label sticky inline-block whitespace-nowrap px-2 text-muted-foreground" style={{ left: NAMES }}>
                    {p.label}
                  </span>
                </th>
              ))}
            </tr>
            <tr>
              <th className="sticky left-0 z-10 border-b border-border bg-background" style={{ minWidth: NAMES }} />
              {cols.map((s) => (
                <th key={s.key} scope="col" aria-sort={s.key === id ? "descending" : undefined} className={`border-b border-border bg-background p-0 align-bottom ${starts.has(s.key) ? "border-l" : ""}`} style={{ minWidth: COL, maxWidth: COL }}>
                  <button type="button" data-sort={s.key} onClick={() => go.patch({ id: s.key })} title={s.label} className={`nd-press flex h-[70px] w-full flex-col items-end justify-end px-2 pb-1.5 text-right text-detail leading-[1.15] ${s.key === id ? "font-bold text-foreground" : "font-medium text-muted-foreground"}`}>
                    <span className="line-clamp-4">{headOf(s)}</span>
                    {s.key === id && <ArrowDown className="mt-0.5 size-3.5 flex-none" strokeWidth={3} aria-hidden />}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.name} data-table-row={p.name}>
                <th scope="row" className="sticky left-0 z-10 border-b border-border bg-background p-0 text-left shadow-[1px_0_0_var(--border)]" style={{ minWidth: NAMES }}>
                  <button type="button" onClick={() => go.to({ k: "person", name: p.name })} className="nd-press flex h-11 w-full items-center gap-2 pl-4 pr-1">
                    <Pic name={p.name} ctx={ctx} size={28} gone={p.grey} />
                    <span className="min-w-0 truncate text-detail font-semibold">{ctx.call(p.name)}</span>
                  </button>
                </th>
                {cols.map((s) => {
                  const r = cell(s, p.name);
                  const top = best.get(s.key)!;
                  const lead = !!r && top.has(p.name) && top.size < 4;
                  return (
                    <td key={s.key} className={`h-11 border-b border-border p-0 ${starts.has(s.key) ? "border-l" : ""} ${s.key === id ? "bg-card" : ""}`} style={{ minWidth: COL }}>
                      <button type="button" data-table-cell={`${p.name}:${s.key}`} tabIndex={-1} onClick={() => go.to({ k: "stat", id: s.key, name: p.name, open: { name: p.name, ep: null } })} className={`type-num flex h-full w-full items-center justify-end px-2 text-row ${r ? (lead ? "" : "font-normal text-foreground/70") : "text-muted-foreground/50"} ${lead ? "bg-secondary" : ""}`}>
                        {r ? (s.unit === "share" ? `${r.v}/${r.tries}` : numberOf(s, r)) : "·"}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
/** A head short enough for its column: the rulebook's short name, a game by its own. */
const headOf = (s: Stat) => s.short || s.label;
