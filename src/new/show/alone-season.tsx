"use client";

import type { ReactNode } from "react";
import { bestNightWords, nightsOf, type Night } from "@/lib/game/alone";
import { calledOf } from "@/lib/game/cast-name.js";
import type { GameView } from "@/lib/game/game-view";
import { glanceLead } from "@/lib/game/modules";
import type { GlanceM } from "@/lib/game/glance";
import { epName } from "@/lib/game/show-words";
import type { ShowData } from "../screens/show-space";
import { NightBars } from "./night-bars";
import { Face } from "./parts";
import { bestLineup, slotsOf } from "./season-story";

// A game with one person in it (docs/design-round/l7-p19-alone-shape.md): their nights where rivals would be. The season's panel (the page's
// My season, its end), the same bars small (the Games tab's card opened, the reveal's slide), and yours among everyone on the show.

const num = (n: number) => (Math.round(n * 10) / 10).toLocaleString("en-US", { maximumFractionDigits: 1 });
const ord = (n: number) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? "th"}`;

/** One seat, and it's yours: not the public pool (everyone on the app), nor a game the couch plays together. */
export const isAlone = (g: GameView): boolean => g.table.length === 1 && g.table[0].you && g.solo !== "public" && !g.coop;

/** Your nights as the page counts them; none for a pool's streak, whose nights are its run (PoolRuns). */
export const nightsHere = (g: GameView): Night[] => (g.page.main === "ladder" || !g.table[0] ? [] : nightsOf(g, g.table[0].playerId));

/** My season (S5): the number, the best night, a bar a night. */
export function AloneSeason({ show, wg, gl, onNight }: { show: ShowData; wg: GameView; gl: GlanceM; onNight?: (n: number) => void }) {
  const nights = nightsHere(wg);
  const lead = glanceLead(gl, wg);
  // "25 points" → 25 and points; "$115" and "1,070" stand alone.
  const [, big, unit] = /^(\S+)(?: (.+))?$/.exec(lead.chip) ?? [null, lead.chip, null];
  // (Best ball counts your best by itself: there's nothing it could have been.)
  const y = wg.lineup || (wg.gameType === "active-roster" && !wg.season?.worth && wg.page.facts.best == null) ? bestLineup(wg.table[0], slotsOf(wg)) : null;
  const most = y && y.got > 0 && !wg.season?.worth && y.weeks.some((w) => w.best > w.got) ? new Map(y.weeks.map((w) => [w.episode, w.best])) : null;
  const $ = wg.season?.worth ? "$" : "";
  const ep = (n: number) => epName(show.words, n, "short");
  const best = bestNightWords(nights, ep, $);
  const bars = nights.length > 1 && nights.some((x) => x.points !== 0);
  return (
    <section data-solo-season className="rounded-[4px] bg-card p-3.5">
      <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
        {/* eslint-disable-next-line design-system/no-hand-typed-size -- the solo season's one number (round e3r §5), larger than any step on purpose */}
        <b className="type-num text-[72px] leading-[0.9]">{big}</b>
        <span className="min-w-0 pb-1 text-row leading-tight text-muted-foreground">
          {unit && <span className="block">{unit}</span>}
          {/* The best night, which the green bar is; what the number's measured against is the plate's, right above. */}
          {(best ?? lead.fact) && <b className="block text-foreground">{(best ?? lead.fact).replace(/^./, (c) => c.toUpperCase())}</b>}
        </span>
      </div>
      {bars && (
        <div className="mt-4">
          <NightBars words={show.words} nights={nights} most={most} $={$} onNight={onNight} />
          {most && (
            <p className="mt-2 text-detail leading-snug text-muted-foreground">
              <i aria-hidden className="mr-1 inline-block size-2.5 rounded-[2px] shadow-[inset_0_0_0_1.5px_var(--edge)] align-[-1px]" />
              your best possible lineup
            </p>
          )}
        </div>
      )}
    </section>
  );
}

/** Yours on the show (S5): each of a draft's team, what they've scored in this game, and where that puts them among everyone. */
export function YoursOnTheShow({ wg, onCast }: { wg: GameView; onCast: (id: string) => void }): ReactNode {
  const cw = wg.castWeeks;
  const team = wg.table[0]?.team ?? [];
  if (!cw || !team.length || wg.season?.worth) return null;
  // Among who can be in this game, as Everyone in this game lists them.
  const totals = wg.cast.filter((c) => c.id in cw.points).map((c) => ({ c, points: Math.round((cw.points[c.id] ?? []).reduce((t, x) => t + (x ?? 0), 0) * 10) / 10 })).sort((a, b) => b.points - a.points);
  if (!totals.length || totals[0].points <= 0) return null;
  const top = totals[0].points;
  const rows = totals.filter((x) => team.includes(x.c.id)).map((x) => ({ ...x, at: 1 + totals.filter((o) => o.points > x.points).length }));
  return (
    <section data-yours-on-show className="rounded-[4px] bg-card p-3.5">
      <h3 className="flex items-baseline justify-between gap-3">
        <b className="type-head">Yours on the show</b>
        {/* (A bench's points aren't yours: they add up to more than the number above.) */}
        <span className="text-detail text-muted-foreground">{wg.page.facts.start ? `started or not · of ${totals.length}` : `of ${totals.length}`}</span>
      </h3>
      {rows.map(({ c, points, at }) => (
        <button key={c.id} type="button" onClick={() => onCast(c.id)} className={`nd-press grid w-full grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-3 border-t border-border py-2 text-left first-of-type:mt-2 ${c.left && !c.won ? "text-muted-foreground" : ""}`}>
          <Face src={c.photo} name={c.name} className={`size-10 rounded-[2px] ${c.left && !c.won ? "opacity-55 grayscale" : ""}`} />
          <span className="min-w-0">
            <b className="block text-row font-semibold">{calledOf(c)}</b>
            <i aria-hidden className="mt-1 block h-1 rounded-[1px] bg-secondary">
              <i className={`block h-full rounded-[1px] ${at <= 3 ? "bg-good" : "bg-foreground"}`} style={{ width: `${Math.max(0, points / top) * 100}%` }} />
            </i>
          </span>
          <span className="min-w-11 text-right">
            <b className="type-num block text-num-row">{ord(at)}</b>
            <small className="block text-detail text-muted-foreground">{num(points)}</small>
          </span>
        </button>
      ))}
    </section>
  );
}
