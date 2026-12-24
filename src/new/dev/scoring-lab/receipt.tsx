"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { linesOf, pts, saidOf, scoreOf, total, type Moment } from "./model";
import { Who, castOf, dirty, isChanged, now, wasWords, type Page } from "./parts";

// Your last episode, added up: each of yours, what they did and what it paid, so the lines come to the number at the top. "Why did I get
// 3?" on the page that says what everything's worth. A line opens its moment.

export function Receipt({ p, ep, onLine }: { p: Page; ep: number; onLine: (m: Moment) => void }) {
  const { w } = p;
  const lines = linesOf(w, p.moments, "you", ep, now(p)).filter((l) => l.pays !== 0 || isChanged(p, l.m));
  return (
    <div className="sc-receipt">
      {(w.lineups.you?.[ep] ?? []).map((id) => {
        const mine = lines.filter((l) => l.who === id).sort((a, b) => b.pays - a.pays);
        const sum = Math.round(mine.reduce((t, l) => t + l.pays, 0) * 100) / 100;
        return (
          <section key={id}>
            <div className="sc-star">
              <Who w={w} id={id} size={40} round={w.kind === "stats"} />
              <b className="type-head min-w-0 flex-1">{castOf(w, id)?.call}</b>
              <b className="type-num text-num-lead">{total(sum, w)}</b>
            </div>
            {mine.length === 0 && <p className="sc-line type-small text-muted-foreground">Nothing that scores</p>}
            {mine.map((l) => {
              const each = now(p)(l.m) / (l.m.per ?? 1);
              const sub = wasWords(p, l.m) ?? (p.exact && l.n > 1 ? `${l.n} × ${pts(Math.round(each * 1000) / 1000, false, true)}` : null);
              return (
                <button key={l.m.id} type="button" onClick={() => onLine(l.m)} className="sc-line nd-press">
                  <span className="min-w-0 flex-1 text-left">
                    <span className="type-row block font-medium">{saidOf(l.m, l.n)}</span>
                    {sub && <small className="type-small block text-muted-foreground">{sub}</small>}
                  </span>
                  <b className="type-num text-right text-num">{pts(l.pays, true, w.kind === "stats")}</b>
                </button>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}

/** Back and on through your episodes. */
export function EpSteps({ ep, last, onEp }: { ep: number; last: number; onEp: (n: number) => void }) {
  if (last < 2) return null;
  return (
    <span className="flex flex-none gap-1.5">
      <button type="button" aria-label="The episode before" disabled={ep <= 1} onClick={() => onEp(ep - 1)} className="sc-step nd-press size-11 disabled:opacity-35">
        <ChevronLeft className="size-5" aria-hidden />
      </button>
      <button type="button" aria-label="The episode after" disabled={ep >= last} onClick={() => onEp(ep + 1)} className="sc-step nd-press size-11 disabled:opacity-35">
        <ChevronRight className="size-5" aria-hidden />
      </button>
    </span>
  );
}

/** One line at the top of a list sorted some other way: your last number, and why, any episode's. */
export function WhyRow({ p }: { p: Page }) {
  const { w } = p;
  const [ep, setEp] = useState(w.through);
  if (!w.through || w.kind === "pool") return null;
  const n = scoreOf(w, p.moments, "you", ep, now(p));
  if (p.way === "clear" && !n) return null;
  const gave = dirty(p) ? "would give you" : "gave you";
  return (
    <>
      <div className="sc-why">
        <span className="type-row min-w-0 flex-1">{w.kind === "stats" ? `This game ${gave}` : `${w.unit} ${ep} ${gave}`}</span>
        <b className="type-num text-num-lead">{total(n, w)}</b>
        <button type="button" aria-expanded={p.why} onClick={() => p.setWhy(!p.why)} className="sc-small nd-press">
          {p.why ? "Hide" : "See why"}
        </button>
      </div>
      {p.why && (
        <>
          <Receipt p={p} ep={ep} onLine={(m) => p.setOpen(m.id)} />
          {w.through > 1 && (
            <div className="flex items-center justify-between px-4 pt-3">
              <span className="type-small text-muted-foreground">Other episodes</span>
              <EpSteps ep={ep} last={w.through} onEp={setEp} />
            </div>
          )}
        </>
      )}
    </>
  );
}
