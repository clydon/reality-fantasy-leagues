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
import { catValue, weekFor, type CategoriesView } from "@/lib/sports/categories-view";
import type { GameView } from "../data";
import { first } from "../show/moves";
import { ordinal } from "@/lib/sports/team-season";

type Stat = { short: string; label: string; rate: boolean };

/** A category's words as the sport has them ("FG%", "K"), and whether it's a rate (said as ".456" or "2.31"). */
function statOf(league: string, key: string, v: CategoriesView): Stat {
  const s = (sportOf(league) as unknown as { stat?: (k: string) => { short?: string; label?: string; kind?: string } | undefined } | null)?.stat?.(key);
  return { short: s?.short ?? key, label: s?.label ?? key, rate: v.rates?.includes(key) || s?.kind === "rate" };
}

const pts = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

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
          {c.top != null && <b className="type-num text-[15px] leading-none">{c.top}</b>}
          <span className={`whitespace-nowrap font-semibold leading-none ${c.top != null ? "mt-1 text-[11px]" : "text-[13px]"}`}>{c.short}</span>
        </li>
      ))}
    </ol>
  );
}

/** The card's one tap down ("Every category"), in place. */
function More({ open, onToggle, label }: { open: boolean; onToggle: () => void; label: string }) {
  return (
    <button type="button" aria-expanded={open} onClick={onToggle} data-cat-more className="nd-press mt-2 flex min-h-11 w-full items-center gap-1.5 text-left text-[14px] font-semibold">
      <span className="flex-1">{label}</span>
      <ChevronRight className={`size-5 flex-none text-muted-foreground transition-transform duration-200 ${open ? "rotate-90" : ""}`} aria-hidden />
    </button>
  );
}

/** Head to head: your latest week's categories against whom you played. */
function HeadToHead({ g, v, league }: { g: GameView; v: CategoriesView; league: string }) {
  const [open, setOpen] = useState(false);
  const me = g.you?.playerId ?? g.playerId;
  const latest = Math.max(0, ...(v.weeks ?? []).filter((w) => w.a === me || w.b === me).map((w) => w.episode));
  const week = latest ? weekFor(v, me, latest) : null;
  if (!week) return null;
  const opp = week.against ? g.table.find((r) => r.playerId === week.against) : null;
  const them = opp ? first(opp.name) : week.median ? "the others' middle" : "nobody";
  const n = week.cats.length;
  const tieWords = week.tied ? ` · ${week.tied} tied` : "";
  const lead = `You took ${week.won} of ${n} against ${them}${tieWords}`;
  const stats = Object.fromEntries(v.stats.map((k) => [k, statOf(league, k, v)]));
  return (
    <section data-categories="h2h" className="mx-4 mt-4 rounded-[8px] bg-card px-3.5 pb-1 pt-3">
      <p className="text-[13px] text-muted-foreground">{`Week ${latest} · categories`}</p>
      <b className="mt-0.5 block text-[18px] font-semibold leading-snug" data-cat-lead>
        {lead}
      </b>
      <Strip
        cells={week.cats.map((c) => ({
          key: c.stat,
          short: stats[c.stat].short,
          tone: c.won === "us" ? "yours" : c.won === "them" ? "theirs" : "tie",
          aria: `${stats[c.stat].label}: ${c.won === "us" ? "yours" : c.won === "them" ? `${them}'s` : "tied"}, ${catValue(c.us, stats[c.stat].rate, c.stat)} to ${catValue(c.them, stats[c.stat].rate, c.stat)}`,
        }))}
      />
      <More open={open} onToggle={() => setOpen((o) => !o)} label="Every category" />
      {open && (
        <div data-cat-bars className="pb-2">
          <div className="flex justify-between pb-1 text-[13px] font-semibold text-muted-foreground">
            <span>You</span>
            <span>{them.replace(/^the /, "The ")}</span>
          </div>
          <ul>
            {week.cats.map((c) => {
              const s = stats[c.stat];
              const max = Math.max(Math.abs(c.us ?? 0), Math.abs(c.them ?? 0)) || 1;
              const lower = v.better[c.stat] === "lower";
              return (
                <li key={c.stat} className="border-t border-border py-2" data-cat-row={c.stat}>
                  <div className="flex items-baseline justify-between gap-2">
                    <b className={`type-num w-14 text-[16px] leading-none ${c.won === "us" ? "" : "text-muted-foreground"}`}>{catValue(c.us, s.rate, c.stat)}</b>
                    <span className="min-w-0 flex-1 truncate text-center text-[13px] text-muted-foreground">
                      {s.label}
                      {lower ? " · lower wins" : ""}
                    </span>
                    <b className={`type-num w-14 text-right text-[16px] leading-none ${c.won === "them" ? "" : "text-muted-foreground"}`}>{catValue(c.them, s.rate, c.stat)}</b>
                  </div>
                  <div className="mt-1.5 flex h-1.5 gap-[3px]" aria-hidden>
                    <span className="flex flex-1 justify-end">
                      <i className={`block h-full rounded-l-[2px] ${c.won === "us" ? "bg-foreground" : "bg-edge"}`} style={{ width: `${(Math.abs(c.us ?? 0) / max) * 100}%` }} />
                    </span>
                    <span className="flex flex-1">
                      <i className={`block h-full rounded-r-[2px] ${c.won === "them" ? "bg-foreground" : "bg-edge"}`} style={{ width: `${(Math.abs(c.them ?? 0) / max) * 100}%` }} />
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

/** Roto: your roto points by category, then everyone's values a category a row. */
function Roto({ g, v, league }: { g: GameView; v: CategoriesView; league: string }) {
  const [open, setOpen] = useState(false);
  const rows = v.roto ?? [];
  const me = g.you?.playerId ?? g.playerId;
  const mine = rows.find((r) => r.playerId === me);
  if (!mine || !rows.length) return null;
  const n = rows.length;
  const nameOf = (id: string) => (id === me ? "You" : first(g.table.find((r) => r.playerId === id)?.name ?? "?"));
  const place = 1 + rows.filter((r) => r.total > mine.total).length;
  const tied = rows.filter((r) => r.playerId !== me && r.total === mine.total);
  const ahead = rows.filter((r) => r.total > mine.total).sort((a, b) => a.total - b.total)[0];
  const gap = tied.length ? `tied with ${tied.map((r) => nameOf(r.playerId)).join(" and ")}` : ahead ? `${pts(Math.round((ahead.total - mine.total) * 10) / 10)} behind ${nameOf(ahead.playerId)}` : n > 1 ? `${pts(Math.round((mine.total - Math.max(...rows.filter((r) => r.playerId !== me).map((r) => r.total))) * 10) / 10)} ahead` : null;
  const lead = [`${tied.length ? "Tied " : ""}${ordinal(place)}`, `${pts(mine.total)} roto points`, gap].filter(Boolean).join(" · ");
  const stats = Object.fromEntries(v.stats.map((k) => [k, statOf(league, k, v)]));
  // You first, then everyone by their total.
  const order = [mine, ...rows.filter((r) => r.playerId !== me)];
  return (
    <section data-categories="roto" className="mx-4 mt-4 rounded-[8px] bg-card px-3.5 pb-1 pt-3">
      <p className="text-[13px] text-muted-foreground">{`Roto · ${v.stats.length} categories · ${n} best in each`}</p>
      <b className="mt-0.5 block text-[18px] font-semibold leading-snug" data-cat-lead>
        {lead}
      </b>
      <Strip
        cells={v.stats.map((k) => ({
          key: k,
          short: stats[k].short,
          top: pts(mine.points[k] ?? 0),
          tone: (mine.points[k] ?? 0) >= n ? "yours" : (mine.points[k] ?? 0) > n - 1 ? "tie" : "theirs",
          aria: `${stats[k].label}: ${pts(mine.points[k] ?? 0)} roto points, ${catValue(mine.values[k], stats[k].rate, k)}`,
        }))}
      />
      <More open={open} onToggle={() => setOpen((o) => !o)} label="Every category" />
      {open && (
        <div data-cat-table className="-mx-3.5 overflow-x-auto px-3.5 pb-2">
          <table className="w-full min-w-max border-collapse text-left">
            <thead>
              <tr className="text-[13px] text-muted-foreground">
                <th className="py-1 pr-2 font-semibold">Category</th>
                {order.map((r) => (
                  <th key={r.playerId} className={`px-1.5 py-1 text-right font-semibold ${r.playerId === me ? "text-foreground" : ""}`}>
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
                    <th scope="row" className="py-1.5 pr-2 text-[14px] font-semibold">
                      {stats[k].short}
                      {v.better[k] === "lower" && <small className="block text-[12px] font-normal text-muted-foreground">lower wins</small>}
                    </th>
                    {order.map((r) => (
                      <td key={r.playerId} className="px-1.5 py-1.5 text-right">
                        <b className={`type-num block text-[16px] leading-none ${(r.points[k] ?? 0) === best ? "" : "font-normal text-muted-foreground"}`}>{catValue(r.values[k], stats[k].rate, k)}</b>
                        <small className="mt-0.5 block text-[12px] leading-none text-muted-foreground">{`${pts(r.points[k] ?? 0)} ${(r.points[k] ?? 0) === 1 ? "point" : "points"}`}</small>
                      </td>
                    ))}
                  </tr>
                );
              })}
              <tr className="border-t-2 border-foreground/40" data-cat-total>
                <th scope="row" className="py-2 pr-2 text-[14px] font-bold">
                  Roto points
                </th>
                {order.map((r) => (
                  <td key={r.playerId} className="type-num px-1.5 py-2 text-right text-[18px] leading-none">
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
export function CategoriesCard({ g, league }: { g: GameView; league: string }) {
  const v = g.categories;
  if (!v) return null;
  return v.by === "roto" ? <Roto g={g} v={v} league={league} /> : <HeadToHead g={g} v={v} league={league} />;
}
