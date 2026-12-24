"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight, X } from "lucide-react";
import { AddFoot, AddRest, AskFoot, MomentBody } from "./moment-sheet";
import { pts, type Moment } from "./model";
import { ExactSwitch, Foot, Ideas, OwnLine, Top, band, canChange, labelWords, now, parted, useAdd, wasWords, worthOf, type Page } from "./parts";
import { WhyRow } from "./receipt";
import { NameSheet, PickList, SaveBar, WayRow, WaysSheet } from "./sets";

// Way 1, Big numbers: the front page's bars ("Every moment scores itself"), one a moment, best at the top and what costs you at the
// bottom. A bar opens where it is.

function Bar({ p, m }: { p: Page; m: Moment }) {
  const v = now(p)(m);
  const open = p.open === m.id;
  return (
    <li>
      <button type="button" aria-expanded={open} data-moment={m.id} onClick={() => p.setOpen(open ? null : m.id)} className="sc-barrow nd-press" data-band={band(v)}>
        <b className="type-num">{pts(worthOf(p)(m), true, p.exact)}</b>
        <span className="type-row">{labelWords(m, p.exact)}</span>
        {wasWords(p, m) && <small className="type-small">{wasWords(p, m)}</small>}
        <ChevronRight className={`mr-5 size-4 flex-none self-center text-muted-foreground transition-transform ${open ? "rotate-90" : ""}`} aria-hidden />
      </button>
      {m.own && !open && (
        <div className="sc-ownline">
          <OwnLine p={p} m={m} />
        </div>
      )}
      {open && (
        <div className="sc-opened">
          <MomentBody p={p} m={m} />
          {!canChange(p) && (
            <div className="mt-4 border-t border-border pt-3">
              <AskFoot p={p} />
            </div>
          )}
        </div>
      )}
    </li>
  );
}

/** A fold: what's in it said on it. */
export function Fold({ title, line, open, onOpen }: { title: string; line: string; open: boolean; onOpen: () => void }) {
  return (
    <button type="button" aria-expanded={open} onClick={onOpen} className="sc-fold nd-press">
      <span className="min-w-0 flex-1 text-left">
        <b className="type-row block">{title}</b>
        <small className="type-small block text-muted-foreground">{line}</small>
      </span>
      <ChevronDown className={`size-5 flex-none text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
    </button>
  );
}

export function Board({ p, all: startAll, menu }: { p: Page; all: boolean; menu?: string }) {
  const [all, setAll] = useState(startAll);
  const [end, setEnd] = useState(false);
  const [nil, setNil] = useState(false);
  const v = now(p);
  const { shown, own, end: last, nil: none } = parted(p);
  // The order as the page opened: a bar never jumps from under the finger that's changing it. One of your own goes first of its worth.
  const [order] = useState(() => [...own, ...shown].sort((a, b) => v(b) - v(a)).map((m) => m.id));
  const sorted = [...own, ...shown].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  // A setback given 0 stays among them while it's being changed.
  const pays = sorted.filter((m) => v(m) > 0 || (v(m) === 0 && m.points > 0));
  const costs = sorted.filter((m) => !pays.includes(m)).reverse();
  // The smallest fold away together, never some of what's worth the same.
  const small = pays.length > 9 ? pays.filter((m) => v(m) < 1) : [];
  const first = all ? pays : pays.filter((m) => !small.includes(m));
  const bars = (list: Moment[]) => list.map((m) => <Bar key={m.id} p={p} m={m} />);
  return (
    <div className="sc-page">
      <Top p={p} />
      <WayRow p={p} />
      <WhyRow p={p} />
      <ExactSwitch p={p} />
      {pays.length > 0 && <h2 className="type-section sc-h">Earns points</h2>}
      <ul className="sc-bars">{bars(first)}</ul>
      {!all && small.length > 0 && (
        <button type="button" onClick={() => setAll(true)} className="sc-more nd-press">
          {small.length} more, worth {small.every((m) => v(m) === v(small[0])) ? pts(v(small[0])) : "less than 1"}
          <ChevronDown className="size-4" aria-hidden />
        </button>
      )}
      {costs.length > 0 && (
        <>
          <h2 className="type-section sc-h">Costs points</h2>
          <ul className="sc-bars">{bars(costs)}</ul>
        </>
      )}
      <PickList p={p} d="board" />
      {canChange(p) && p.w.kind === "moments" && <AddBar p={p} startOpen={p.sheet === "add"} />}
      <div className="mt-6 px-4">
        {last.length > 0 && <Fold title="At the end of the season" line={`${last.length} more, for whoever gets that far`} open={end} onOpen={() => setEnd(!end)} />}
        {end && <ul className="sc-bars sc-bars-in">{bars([...last].sort((a, b) => v(b) - v(a)))}</ul>}
        {none.length > 0 && p.way !== "clear" && <Fold title={`${none.length} that score nothing here`} line={canChange(p) ? "Give any of them points" : "They happen, and nobody gets points"} open={nil} onOpen={() => setNil(!nil)} />}
        {nil && <ul className="sc-bars sc-bars-in">{bars(none)}</ul>}
      </div>
      <Foot p={p} />
      <WaysSheet p={p} menu={menu} />
      <NameSheet p={p} />
      <SaveBar p={p} />
    </div>
  );
}

/** Add your own, typed on a bar like the rest. */
function AddBar({ p, startOpen }: { p: Page; startOpen: boolean }) {
  const s = useAdd();
  const [open, setOpen] = useState(startOpen);
  return (
    <section>
      <h2 className="type-section sc-h">Add your own</h2>
      <div className="sc-bars">
        <div className="sc-barrow sc-barrow-add" data-band="good">
          <b className="type-num">{pts(s.points)}</b>
          <input value={s.label} onFocus={() => setOpen(true)} onChange={(e) => s.setLabel(e.target.value)} placeholder="Type anything that happens" aria-label="What happens" maxLength={60} enterKeyHint="done" />
          {open && (
            <button type="button" aria-label="Close" onClick={() => setOpen(false)} className="grid size-11 place-items-center text-muted-foreground">
              <X className="size-5" aria-hidden />
            </button>
          )}
        </div>
      </div>
      {open && (
        <div className="sc-opened mx-4">
          {!s.label && <Ideas s={s} />}
          <AddRest p={p} s={s} />
          <div className="mt-4">
            <AddFoot p={p} s={s} />
          </div>
        </div>
      )}
    </section>
  );
}
