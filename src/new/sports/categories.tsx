"use client";

// A sport's categories game on its page (lane 6 of the game-type plan, S4: the `categories` module; docs/design-round/
// l6-p12-s4-shape.md). The first view answers "am I winning?" in one line and one strip; every value is one tap down.
//   Head to head by categories: "You took 6 of 9 against Cy" over a strip of the categories, a cell each (the ones you took white,
//   theirs dark, a tie outlined), then Every category: a two-sided bar a category, each side's value at its end, the taker's bar white.
//   Roto: "2nd · 21 roto points · 1 behind Ann" over the strip with your roto points in each category (white where you're first),
//   then Every category: a table, a category a row, everyone's value in it and the points it earned, the totals last.
// The values are the engine's (lib/sports/categories-view.ts), off the viewer's copy: nothing past their mark.
import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { sportOf } from "@/lib/sports";
import { catValue, glanceCats, weekFor, type CategoriesView } from "@/lib/sports/categories-view";
import { stakeWords } from "@/lib/sports/game-glance";
import type { GameView } from "../data";
import { first } from "../show/moves";
import { ordinal } from "@/lib/sports/team-season";
import { epName } from "@/lib/game/show-words";

type Words = Parameters<typeof epName>[0];

type Stat = { short: string; label: string; rate: boolean; shows?: "percent" | "average" };

/** A category's words as the sport has them ("FG%", "K"), and whether it's a rate (said as ".456" or "2.31"). */
function statOf(league: string, key: string, v: CategoriesView): Stat {
  const s = (sportOf(league) as unknown as { stat?: (k: string) => { short?: string; label?: string; kind?: string; shows?: Stat["shows"] } | undefined } | null)?.stat?.(key);
  return { short: s?.short ?? key, label: s?.label ?? key, rate: v.rates?.includes(key) || s?.kind === "rate", ...(s?.shows ? { shows: s.shows } : {}) };
}

const pts = (n: number) => (Number.isInteger(n) ? n : Math.round(n * 10) / 10).toLocaleString("en-US");

/** The strip: a cell a category, its short name, its state in a rule over it (Prime Time's white rule = yours; theirs grey; a tie
 *  none), the name lit where it's yours. */
function Strip({ cells }: { cells: { key: string; short: string; tone: "yours" | "theirs" | "tie"; top?: string; aria: string }[] }) {
  return (
    <ol className="mt-3 grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${cells.length}, minmax(0, 1fr))` }} data-cat-strip>
      {cells.map((c) => (
        <li
          key={c.key}
          aria-label={c.aria}
          data-cat={c.key}
          data-cat-tone={c.tone}
          className={`flex h-12 flex-col items-center justify-center rounded-[3px] border-t-[3px] bg-secondary px-0.5 ${c.tone === "yours" ? "border-foreground text-foreground" : c.tone === "tie" ? "border-transparent text-muted-foreground" : "border-edge text-muted-foreground"}`}
        >
          {c.top != null && <b className="type-num text-num-row leading-none">{c.top}</b>}
          <span className={`whitespace-nowrap font-semibold leading-none ${c.top != null ? "mt-1 text-badge" : "text-detail"}`}>{c.short}</span>
        </li>
      ))}
    </ol>
  );
}

/** A week's categories as the page's strip draws them, from the cells alone (the reveal's game slide: lane 6 part 39), each named as
 *  the sport has it ("FG%"), yours white. */
export function CategoryStrip({ league, cells }: { league: string; cells: { stat: string; won: "us" | "them" | null }[] }) {
  const sport = sportOf(league) as unknown as { stat?: (k: string) => { short?: string; label?: string } | undefined } | null;
  return (
    <Strip
      cells={cells.map((c) => {
        const s = sport?.stat?.(c.stat);
        return { key: c.stat, short: s?.short ?? c.stat, tone: c.won === "us" ? "yours" : c.won === "them" ? "theirs" : "tie", aria: `${s?.label ?? c.stat}: ${c.won === "us" ? "yours" : c.won === "them" ? "theirs" : "tied"}` };
      })}
    />
  );
}

/** Your place in each of a roto game's categories, as the reveal's slide draws them (lane 6 part 61): led in white, a place gained or
 *  lost since the week before beside it. */
export function RotoPlaces({ league, cells }: { league: string; cells: { stat: string; place: number; was: number | null; of: number }[] }) {
  const sport = sportOf(league) as unknown as { stat?: (k: string) => { short?: string; label?: string } | undefined } | null;
  return (
    <ol className="grid grid-cols-5 gap-[3px]" data-roto-strip>
      {cells.map((c) => {
        const s = sport?.stat?.(c.stat);
        const moved = c.was === null || c.was === c.place ? null : c.place < c.was ? "up" : "down";
        return (
          <li
            key={c.stat}
            data-cat={c.stat}
            aria-label={`${s?.label ?? c.stat}: ${ordinal(c.place)} of ${c.of}${moved ? `, ${moved} from ${ordinal(c.was!)}` : ""}`}
            className={`flex h-14 flex-col items-center justify-center rounded-[3px] border-t-[3px] bg-secondary ${c.place === 1 ? "border-foreground text-foreground" : "border-transparent text-muted-foreground"}`}
          >
            <b className="type-num inline-flex items-center gap-0.5 text-num-row leading-none">
              {ordinal(c.place)}
              {moved && <ChevronRight aria-hidden className={`size-3.5 stroke-[3] ${moved === "up" ? "-rotate-90 text-good" : "rotate-90 text-live"}`} />}
            </b>
            <span className="mt-1 whitespace-nowrap text-badge font-semibold leading-none">{s?.short ?? c.stat}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** The card's one tap down ("Every category"), in place. */
function More({ open, onToggle, label }: { open: boolean; onToggle: () => void; label: string }) {
  return (
    <button type="button" aria-expanded={open} onClick={onToggle} data-cat-more className="nd-press mt-2 flex min-h-11 w-full items-center gap-1.5 text-left text-body-small font-semibold">
      <span className="flex-1">{label}</span>
      <ChevronRight className={`size-5 flex-none text-muted-foreground transition-transform duration-200 ${open ? "rotate-90" : ""}`} aria-hidden />
    </button>
  );
}

/** Head to head: your latest week's categories against whom you played. */
function HeadToHead({ g, v, league, words }: { g: GameView; v: CategoriesView; league: string; words: Words }) {
  const [open, setOpen] = useState(false);
  const me = g.you?.playerId ?? g.playerId;
  const latest = Math.max(0, ...(v.weeks ?? []).filter((w) => w.a === me || w.b === me).map((w) => w.episode));
  const week = latest ? weekFor(v, me, latest) : null;
  if (!week) return null;
  const opp = week.against ? g.table.find((r) => r.playerId === week.against) : null;
  const them = opp ? first(opp.name) : week.median ? "the others' middle" : "nobody";
  const n = week.cats.length;
  const tieWords = week.tied ? ` · ${week.tied} tied` : "";
  // The plate over it says the result ("Beat Cy · 8 of 9 categories": the check's P1, said twice); the card says which categories.
  const lead = `You took ${week.won} of ${n} against ${them}${tieWords}`;
  const stats = Object.fromEntries(v.stats.map((k) => [k, statOf(league, k, v)]));
  // The season's last week (part 63): what it asks of you, over what last week came to, as the watch along's door says it.
  const stake = g.over ? undefined : glanceCats(g)?.stake;
  return (
    <section data-categories="h2h" className="mx-4 mt-4 rounded-[8px] bg-card px-3.5 pb-1 pt-3">
      {stake && (
        <div data-cat-stake className="mb-3 border-b border-border pb-3">
          <p className="text-detail text-muted-foreground">The final week</p>
          <b className="mt-0.5 block text-[18px] font-semibold leading-snug">{stakeWords(stake, v.stats.length)}</b>
        </div>
      )}
      <p className="text-detail text-muted-foreground">{`${epName(words, latest, "long")}, category by category`}</p>
      <b className="mt-0.5 block text-[18px] font-semibold leading-snug" data-cat-lead>
        {lead}
      </b>
      <Strip
        cells={week.cats.map((c) => ({
          key: c.stat,
          short: stats[c.stat].short,
          tone: c.won === "us" ? "yours" : c.won === "them" ? "theirs" : "tie",
          aria: `${stats[c.stat].label}: ${c.won === "us" ? "yours" : c.won === "them" ? `${them}'s` : "tied"}, ${catValue(c.us, stats[c.stat])} to ${catValue(c.them, stats[c.stat])}`,
        }))}
      />
      <More open={open} onToggle={() => setOpen((o) => !o)} label="Every category" />
      {open && (
        <div data-cat-bars className="pb-2">
          <div className="flex justify-between pb-1 text-detail font-semibold text-muted-foreground">
            <span>You</span>
            <span>{them.replace(/^the /, "The ")}</span>
          </div>
          <ul>
            {week.cats.map((c) => {
              const s = stats[c.stat];
              const lower = v.better[c.stat] === "lower";
              // Each bar is how good a side's value is, so the taker's is the longer: a lower-wins value against the smaller one.
              const len = (x: number | null) => {
                const a = Math.abs(c.us ?? 0), b = Math.abs(c.them ?? 0), y = Math.abs(x ?? 0);
                if (!lower) return y / (Math.max(a, b) || 1);
                return y ? Math.min(a || y, b || y) / y : 1;
              };
              return (
                <li key={c.stat} className="border-t border-border py-2" data-cat-row={c.stat}>
                  <div className="flex items-baseline justify-between gap-2">
                    <b className={`type-num w-14 text-num-row leading-none ${c.won === "us" ? "" : "text-muted-foreground"}`}>{catValue(c.us, s)}</b>
                    <span className="min-w-0 flex-1 truncate text-center text-detail text-muted-foreground">
                      {s.label}
                      {lower ? " · lower wins" : ""}
                    </span>
                    <b className={`type-num w-14 text-right text-num-row leading-none ${c.won === "them" ? "" : "text-muted-foreground"}`}>{catValue(c.them, s)}</b>
                  </div>
                  <div className="mt-1.5 flex h-1.5 gap-[3px]" aria-hidden>
                    <span className="flex flex-1 justify-end">
                      <i className={`block h-full rounded-l-[2px] ${c.won === "us" ? "bg-foreground" : "bg-edge"}`} style={{ width: `${len(c.us) * 100}%` }} />
                    </span>
                    <span className="flex flex-1">
                      <i className={`block h-full rounded-r-[2px] ${c.won === "them" ? "bg-foreground" : "bg-edge"}`} style={{ width: `${len(c.them) * 100}%` }} />
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

/** Roto's strip: your place in each category (white where you're first), its cell's words your place, roto points and value. Null
 *  without your row. The page's card and the watch along's door (lane 6 part 41) draw the same one. */
function rotoCells(g: Pick<GameView, "you" | "playerId">, v: CategoriesView, league: string) {
  const rows = v.roto ?? [];
  const me = g.you?.playerId ?? g.playerId;
  const mine = rows.find((r) => r.playerId === me);
  if (!mine) return null;
  const n = rows.length;
  /** Your place in a category: one more than everyone with more of its roto points (a shared place says so). */
  const placeIn = (k: string) => 1 + rows.filter((r) => (r.points[k] ?? 0) > (mine.points[k] ?? 0)).length;
  const sharedIn = (k: string) => rows.some((r) => r.playerId !== me && (r.points[k] ?? 0) === (mine.points[k] ?? 0));
  return v.stats.map((k) => {
    const st = statOf(league, k, v);
    return {
      key: k,
      short: st.short,
      top: ordinal(placeIn(k)),
      tone: placeIn(k) === 1 ? ("yours" as const) : ("theirs" as const),
      aria: `${st.label}: ${sharedIn(k) ? "tied " : ""}${ordinal(placeIn(k))} of ${n}, ${pts(mine.points[k] ?? 0)} roto points, ${catValue(mine.values[k], st)}`,
    };
  });
}

/** A roto game's strip alone (the watch along's door, lane 6 part 41): your place in each category, as the page's card draws it. */
export function RotoStrip({ g, league }: { g: Pick<GameView, "you" | "playerId" | "categories">; league: string }) {
  const cells = g.categories?.by === "roto" ? rotoCells(g, g.categories, league) : null;
  return cells ? <Strip cells={cells} /> : null;
}

/** Your roto points and place, for a line ("1st of 3 · 22 roto points"); null without your row. */
export function rotoMine(g: Pick<GameView, "you" | "playerId" | "categories">): { total: number; words: string } | null {
  const v = g.categories;
  const me = g.you?.playerId ?? g.playerId;
  const mine = v?.by === "roto" ? v.roto?.find((r) => r.playerId === me) : undefined;
  return mine ? { total: mine.total, words: `${pts(mine.total)} roto ${mine.total === 1 ? "point" : "points"}` } : null;
}

/** Roto: your roto points by category, then everyone's values a category a row. */
function Roto({ g, v, league }: { g: GameView; v: CategoriesView; league: string }) {
  const [open, setOpen] = useState(false);
  const rows = v.roto ?? [];
  const me = g.you?.playerId ?? g.playerId;
  const mine = rows.find((r) => r.playerId === me);
  if (!mine || !rows.length) return null;
  const nameOf = (id: string) => (id === me ? "You" : first(g.table.find((r) => r.playerId === id)?.name ?? "?"));
  // The head over it says your place and points; the card says where they come from: your place in each category (the check: a
  // cell's roto points, "1", read as 1st when it meant last), the leader named.
  const top = Math.max(...rows.map((r) => r.total));
  const leaders = rows.filter((r) => r.total === top);
  const lead = leaders.some((r) => r.playerId === me) ? (leaders.length > 1 ? `You share the lead with ${pts(top)} roto points` : `You lead with ${pts(top)} roto points`) : `${leaders.map((r) => nameOf(r.playerId)).join(" and ")} ${leaders.length > 1 ? "lead" : "leads"} with ${pts(top)} roto points`;
  const stats = Object.fromEntries(v.stats.map((k) => [k, statOf(league, k, v)]));
  // You first, then everyone by their total.
  const order = [mine, ...rows.filter((r) => r.playerId !== me)];
  return (
    <section data-categories="roto" className="mx-4 mt-4 rounded-[8px] bg-card px-3.5 pb-1 pt-3">
      <p className="text-detail text-muted-foreground">{"Roto, the season so far · your place in each category"}</p>
      <b className="mt-0.5 block text-[18px] font-semibold leading-snug" data-cat-lead>
        {lead}
      </b>
      <Strip cells={rotoCells(g, v, league) ?? []} />
      <More open={open} onToggle={() => setOpen((o) => !o)} label="Every category" />
      {open && (
        <div data-cat-table className="-mx-3.5 overflow-x-auto px-3.5 pb-2">
          <table className="w-full min-w-max border-collapse text-left">
            <thead>
              <tr className="text-detail text-muted-foreground">
                <th className="py-1 pr-2 font-semibold">Category</th>
                {order.map((r) => (
                  <th key={r.playerId} className={`px-1.5 py-1 text-right font-semibold ${r.playerId === me ? "text-foreground underline decoration-foreground decoration-2 underline-offset-[6px]" : ""}`}>
                    {nameOf(r.playerId)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {v.stats.map((k) => {
                const best = Math.max(...order.map((r) => r.points[k] ?? 0));
                return (
                  <tr key={k} className="border-t border-border" data-cat-row={k}>
                    <th scope="row" className="py-1.5 pr-2 text-body-small font-semibold">
                      {stats[k].short}
                      {v.better[k] === "lower" && <small className="block text-[12px] font-normal text-muted-foreground">lower wins</small>}
                    </th>
                    {order.map((r) => (
                      <td key={r.playerId} className="px-1.5 py-1.5 text-right">
                        <b className={`type-num block text-num-row leading-none ${(r.points[k] ?? 0) === best ? "" : "font-normal text-muted-foreground"}`}>{catValue(r.values[k], stats[k])}</b>
                        <small className="mt-0.5 block text-[12px] leading-none text-muted-foreground">{`${pts(r.points[k] ?? 0)} ${(r.points[k] ?? 0) === 1 ? "point" : "points"}`}</small>
                      </td>
                    ))}
                  </tr>
                );
              })}
              <tr className="border-t-2 border-foreground/40" data-cat-total>
                <th scope="row" className="py-2 pr-2 text-body-small font-bold">
                  Roto points
                </th>
                {order.map((r) => (
                  <td key={r.playerId} className="type-num px-1.5 py-2 text-right text-num-row leading-none">
                    {pts(r.total)}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

/** The categories card on a sport's game page: head to head's week or roto's table; nothing for any other game. */
export function CategoriesCard({ g, league, words }: { g: GameView; league: string; words: Words }) {
  const v = g.categories;
  if (!v) return null;
  return v.by === "roto" ? <Roto g={g} v={v} league={league} /> : <HeadToHead g={g} v={v} league={league} words={words} />;
}
