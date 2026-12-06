"use client";

import { useId, useMemo, useRef, type KeyboardEvent } from "react";
import { User, Users } from "lucide-react";
import type { Control, Spec } from "@/lib/game/start-gallery/index.js";
import { toast } from "../../ui/toast";
import { draftLine, draftOf, shareWords, sharingWords, WAY_TITLE, wayAsks, WAYS, type Way } from "./draft-words";
import { ControlView, GROUP, ROW, Radio } from "./parts";
import { teamLine, teamOf } from "./team-control";

// How everyone gets their castaways, as one control (D4b round 2: docs/design-round/draft-control-spec.md, -first-view.md,
// -shape.md). The way carries its sharing, so the old yes/no ("Can two of you have the same castaway?") is gone:
//   - The ways, least asked of everyone first (Out of a hat, Everyone picks their own, Bids, By turns), in one connected group.
//     Each row says what the way asks of everyone, then whether anyone shares. Sharing is a mark in one place on every row, so the
//     one way that differs shows down the column.
//   - Every way and stop is our check's. A way the game can't play is quiet, with why (a tap says it). A way that plays at a cost
//     says the cost on its row before the tap, as a loss from what's there ("13 still in: your 5 becomes 3, 2 playing"). Its tap
//     makes the change, and a toast says what changed out of view, with Undo. Choosing "Everyone picks their own" from a way nobody
//     shares is round 1's Make it shared: one act, one set of words.
//   - The chosen way's own details sit under the group, named for it: bids' budget and what a team its bids didn't fill gets
//     (the catalog's own controls), the hat's sharing, what a missed pick does.
// Used by the setup screen's Your team (under round 1's team control) and Describe's "left open" (asked: "How does everyone get
// their castaways?"). Night first, Lower Third: the chosen row is the grey lift, never a white block; no yellow.

/** A setting of the game: the catalog's change, its control, and the value. */
export type Setting = [change: "draft" | "size", control: string, value: unknown];

type View = { way: Way; shared: boolean; sets: Setting[]; cost: string | null; opens: string | null; why: string | null };

/** A way's three lines' worth: what it asks, then the cost or what it opens (when it does either), else its sharing. */
function Row({ v, on, ids, person, tabIndex, onPick, onKey, refFor }: { v: View; on: boolean; ids: string; person: string; tabIndex: number; onPick: () => void; onKey: (e: KeyboardEvent<HTMLButtonElement>) => void; refFor: (el: HTMLButtonElement | null) => void }) {
  const share = sharingWords(v.way, v.shared, person);
  // A row's own line starts as a sentence does (the draft's sentence keeps the sharing lower case after its dot).
  const third = v.why ?? v.cost ?? v.opens ?? share.charAt(0).toUpperCase() + share.slice(1);
  const Mark = v.shared ? Users : User;
  return (
    <button
      ref={refFor}
      type="button"
      role="radio"
      aria-checked={on}
      aria-disabled={v.why ? true : undefined}
      aria-labelledby={`${ids}-${v.way}`}
      aria-describedby={`${ids}-${v.way}-d`}
      tabIndex={tabIndex}
      data-draft-way={v.way}
      data-quiet={v.why ? "" : undefined}
      onClick={onPick}
      onKeyDown={onKey}
      className={`${ROW} min-h-[76px] py-2.5 ${on ? "bg-foreground/[0.08]" : v.why ? "" : "active:bg-foreground/[0.04]"}`}
    >
      <span className={`min-w-0 flex-1 ${v.why ? "opacity-60" : ""}`}>
        <span className="flex items-center gap-1.5">
          <b id={`${ids}-${v.way}`} className="text-[15px] font-semibold leading-snug">
            {WAY_TITLE[v.way]}
          </b>
          <Mark aria-hidden className="size-[15px] flex-none text-muted-foreground" strokeWidth={2.25} />
        </span>
        <span id={`${ids}-${v.way}-d`} className="block">
          <span className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">{wayAsks(v.way, person)}</span>
          <span data-draft-third className={`mt-0.5 block text-[13px] leading-snug ${(v.cost || v.opens) && !v.why ? "text-foreground" : "text-muted-foreground"}`}>
            {third}
            {third.toLowerCase() !== share.toLowerCase() && <span className="sr-only">; {share}</span>}
          </span>
        </span>
      </span>
      {v.why ? <span aria-hidden className="size-[22px] flex-none rounded-full outline-2 -outline-offset-2 outline-dashed outline-edge" /> : <Radio on={on} />}
    </button>
  );
}

export function DraftControl({ spec, pool, couch, person, people, controls, apply, test, restore, asked = false }: {
  spec: Spec;
  /** Castaways still in, as the viewer has seen them (never a spoiler), and how many of you. */
  pool: number | null;
  couch: number | null;
  person: string;
  people: string;
  /** The draft change's own controls (the catalog's), for a way's details: bids' budget, what a team its bids didn't fill gets. */
  controls: Control[];
  /** The settings, in order, folded into the game at once; answers the game as it is after them. */
  apply: (sets: Setting[]) => Spec;
  /** Our check's word on the game with these settings: null when it plays, else why not (a problem it didn't have already). */
  test: (sets: Setting[]) => string | null;
  /** The game as it was before this tap, for a toast's Undo. */
  restore: () => void;
  /** On Describe, under its question: the question names it, so the heading is for screen readers. */
  asked?: boolean;
}) {
  const ids = useId();
  const refs = useRef(new Map<Way, HTMLButtonElement | null>());
  const d = draftOf(spec);
  const t = teamOf(spec);
  // Nobody sharing, the castaways still in split between you; anyone sharing, no limit but the cast.
  const limitOf = (shared: boolean) => (!shared && pool && couch ? Math.floor(pool / couch) : null);

  /** A way (with its sharing) as the game would have it: its settings, what it would take from the team, or why it can't be. */
  const toWay = (way: Way, shared: boolean, sets: Setting[]): View => {
    const lim = limitOf(shared);
    if (lim !== null && lim < 1) return { way, shared, sets: [], cost: null, opens: null, why: `${pool} still in for ${couch} of you: not one each unless someone shares` };
    let all = sets;
    let cost: string | null = null;
    if (lim !== null && t.each > lim) {
      // The team comes down to what the cast allows, said as what it takes from the team there now.
      const n = t.way === "all" ? null : Math.max(1, Math.min(t.n, lim - 1));
      all = [...sets, ["size", "each", lim], ...(t.way === "all" ? (t.byBest ? ([["size", "n", lim]] as Setting[]) : []) : ([["size", "n", n]] as Setting[]))];
      cost = `${pool} still in: your ${t.each} becomes ${lim}${n !== null ? `, ${n} ${t.way === "best" ? "counting" : "playing"}` : ""}`;
    }
    const nowLim = limitOf(d.shared);
    const opens = shared && !d.shared && nowLim !== null && t.each >= nowLim ? `Opens teams past ${nowLim} each` : null;
    const why = test(all);
    return why ? { way, shared, sets: [], cost: null, opens: null, why: why.split(": ")[0] } : { way, shared, sets: all, cost, opens, why: null };
  };

  const views = useMemo(
    () => WAYS.map((w) => (w === d.way ? { way: w, shared: d.shared, sets: [], cost: null, opens: null, why: null } : toWay(w, w === "blind" ? true : w === "draw" ? d.shared : false, [["draft", "order", w]]))),
    // The spec, and the cast for the couch, are what change a way's answers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [spec, pool, couch],
  );
  const playable = views.filter((v) => !v.why).map((v) => v.way);

  /** A tap's settings applied; what it changed out of view said on a toast, with Undo (sharing in round 1's words). */
  const go = (v: View) => {
    if (v.why) return toast.quiet(`${WAY_TITLE[v.way]}: ${v.why}`);
    if (!v.sets.length) return;
    const sharing = v.shared && !d.shared && v.way === "blind";
    const said = sharing ? shareWords(spec, person, true).toast : null;
    const next = apply(v.sets);
    if (said) toast(said, { undo: restore });
    else if (v.cost) toast(`Your team now: ${teamLine(next, person, people)}`, { undo: restore });
  };
  const onKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const i = playable.indexOf(d.way);
    const to = e.key === "ArrowDown" || e.key === "ArrowRight" ? playable[(i + 1) % playable.length] : e.key === "ArrowUp" || e.key === "ArrowLeft" ? playable[(i - 1 + playable.length) % playable.length] : e.key === "Home" ? playable[0] : e.key === "End" ? playable[playable.length - 1] : null;
    if (!to) return;
    e.preventDefault();
    const v = views.find((x) => x.way === to);
    if (v) go(v);
    refs.current.get(to)?.focus();
  };

  // The chosen way's details, under the group and named for it.
  const budget = controls.find((k) => k.id === "budget");
  const short = controls.find((k) => k.id === "short");
  const hatShare: Control = { id: "own", label: `Can two of you be dealt the same ${person}?`, kind: "segment", options: [["exclusive", "Nobody shares"], ["shared", "Anyone can"]], def: "exclusive", more: false, value: d.shared ? "shared" : "exclusive" } as Control;
  const setHat = (v: unknown) => {
    const shared = v === "shared";
    if (shared === d.shared) return;
    const w = toWay("draw", shared, [["draft", "own", v]]);
    if (w.why) return toast.quiet(`Out of a hat, nobody sharing: ${w.why}`);
    const next = apply(w.sets);
    if (w.cost) toast(`Your team now: ${teamLine(next, person, people)}`, { undo: restore });
  };

  return (
    <div data-draft-control className="flex flex-col">
      <p id={`${ids}-head`} className={asked ? "sr-only" : "text-[15px] font-semibold"}>
        How the draft runs
      </p>
      <p data-draft-line aria-live="polite" className={`${asked ? "" : "mt-1"} text-[17px] font-semibold leading-snug`}>
        {draftLine(spec, person)
          .split(" · ")
          .map((part, i, all) => (i < all.length - 1 ? `${part} · ` : <span key={i} className="inline-block">{part}</span>))}
      </p>
      <div className={`mt-3 ${asked ? "overflow-hidden rounded-[6px] outline-1 -outline-offset-1 outline-input" : GROUP}`}>
        <div role="radiogroup" aria-labelledby={`${ids}-head`}>
          {views.map((v) => (
            <Row
              key={v.way}
              v={v}
              on={v.way === d.way}
              ids={ids}
              person={person}
              tabIndex={v.way === d.way ? 0 : -1}
              onPick={() => go(v)}
              onKey={onKey}
              refFor={(el) => {
                refs.current.set(v.way, el);
              }}
            />
          ))}
        </div>
      </div>
      <div data-draft-detail={d.way} className="mt-3 flex flex-col gap-3">
        {d.way === "auction" && (
          <>
            {budget && <ControlView k={budget} onSet={(v) => apply([["draft", "budget", v]])} />}
            {short && <ControlView k={short} onSet={(v) => apply([["draft", "short", v]])} />}
          </>
        )}
        {d.way === "draw" && <ControlView k={hatShare} onSet={setHat} />}
        {d.way === "snake" && <p className="text-[13px] leading-snug text-muted-foreground">No clock unless you set one; whoever runs the game can pick for someone who&apos;s away.</p>}
        {d.way === "blind" && <p className="text-[13px] leading-snug text-muted-foreground">Revealed once everyone&apos;s locked in; anyone can join later.</p>}
      </div>
    </div>
  );
}
