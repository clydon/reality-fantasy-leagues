"use client";

import { useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import type { Control, Spec } from "@/lib/game/start-gallery/index.js";
import { toast } from "../../ui/toast";
import { draftLine, draftOf, shareWords, sharingWords, WAY_TITLE, wayAsks, WAYS, type Way } from "./draft-words";
import { ControlView, GROUP, ROW, Radio } from "./parts";
import { teamLine, teamOf } from "./team-control";

// How everyone gets their castaways, as one control (D4b round 2: docs/design-round/draft-control-spec.md, -first-view.md,
// -shape.md, -check.md). The way carries its sharing, so the old yes/no ("Can two of you have the same castaway?") is gone:
//   - The ways, least asked of everyone first (Out of a hat, Everyone picks their own, Bids, By turns), in one connected group.
//     Each row: the way; what it asks of everyone; whether anyone shares, always in words; and, where the cast's limit is known, what
//     the way does to the team ("Up to 3 each", "Your 5 becomes 3, 2 playing", "Teams can go past 3", "Gives back your 5"). Every row
//     has the same lines in every state, so a tap never moves a row.
//   - Every way and stop is our check's. A way the game can't play is quiet, with why in our words (a tap says it again). A way
//     that cuts the team says so before the tap; its tap makes the change and a toast says the team after, with Undo; coming back
//     to a way that allows it gives the team back. Choosing "Everyone picks their own" from a way nobody shares is round 1's Make
//     it shared: one act, one set of words. The arrows move between ways; Space or Enter chooses (a way's cost is never applied
//     by passing over it).
//   - Under the group, the chosen way's own details, each named for it: the money a priced game spends (bids, buying), what a
//     team its bids didn't fill gets, the hat's sharing (with its cost, before the tap), what a missed pick does.
// Used by the setup screen's Your team (under round 1's team control) and Describe's "left open" (asked: "How does everyone get
// their castaways?"). Night first, Lower Third: the chosen row is the grey lift, never a white block; no yellow.

/** A setting of the game: the catalog's change, its control, and the value. */
export type Setting = [change: "draft" | "size", control: string, value: unknown];

type View = { way: Way; shared: boolean; sets: Setting[]; effect: string | null; felt: boolean; why: string | null; cuts: number | null; gives: boolean };

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function Row({ v, on, ids, person, priced, known, tabIndex, onPick, onKey, refFor }: { v: View; on: boolean; ids: string; person: string; priced: ReturnType<typeof draftOf>["priced"]; known: boolean; tabIndex: number; onPick: () => void; onKey: (e: KeyboardEvent<HTMLButtonElement>) => void; refFor: (el: HTMLButtonElement | null) => void }) {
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
      className={`${ROW} ${known ? "min-h-[96px]" : "min-h-[76px]"} py-2.5 ${on ? "bg-foreground/[0.08]" : v.why ? "" : "active:bg-foreground/[0.04]"}`}
    >
      <span className="min-w-0 flex-1">
        <b id={`${ids}-${v.way}`} className={`block text-row font-semibold leading-snug ${v.why ? "opacity-60" : ""}`}>
          {WAY_TITLE[v.way]}
        </b>
        <span id={`${ids}-${v.way}-d`} className="block">
          <span className={`mt-0.5 block text-detail leading-snug text-muted-foreground ${v.why ? "opacity-60" : ""}`}>{wayAsks(v.way, priced)}</span>
          {v.why ? (
            <span data-draft-third className="mt-0.5 line-clamp-2 block text-detail leading-snug text-muted-foreground">
              {v.why}
            </span>
          ) : (
            <>
              <span data-draft-share className="mt-0.5 block text-detail leading-snug text-muted-foreground">
                {cap(sharingWords(v.way, v.shared, person))}
              </span>
              {known && (
                <span data-draft-third className={`mt-0.5 block text-detail leading-snug ${v.felt ? "text-foreground" : "text-muted-foreground"}`}>
                  {v.effect ? cap(v.effect) : " "}
                </span>
              )}
            </>
          )}
        </span>
      </span>
      {v.why ? <span aria-hidden className="size-[22px] flex-none rounded-full outline-2 -outline-offset-2 outline-dashed outline-edge" /> : <Radio on={on} />}
    </button>
  );
}

/** A detail's label, as round 1's "How many count" (15 px), its control under it. */
function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-row font-semibold leading-snug">{label}</p>
      {children}
    </div>
  );
}

export function DraftControl({ spec, pool, couch, person, people, controls, apply, test, restore, asked = false, label, bids = true }: {
  spec: Spec;
  /** Castaways still in, as the viewer has seen them (never a spoiler), and how many of you. */
  pool: number | null;
  couch: number | null;
  person: string;
  people: string;
  /** The draft change's own controls (the catalog's), for a way's details: the money, what a team its bids didn't fill gets. */
  controls: Control[];
  /** The settings, in order, folded into the game at once; answers the game as it is after them. */
  apply: (sets: Setting[]) => Spec;
  /** Our check's word on the game with these settings: null when it plays, else why not (a problem it didn't have already). */
  test: (sets: Setting[]) => string | null;
  /** The game as it was before this tap, for a toast's Undo. */
  restore: () => void;
  /** On Describe, under its question: the question names it (and the group), so the heading is for screen readers. */
  asked?: boolean;
  label?: string;
  /** Whether bids can be a way here: a sport has no sheet to bid on yet (lane 7 part 15); one made of bids already keeps the way. */
  bids?: boolean;
}) {
  const ids = useId();
  const refs = useRef(new Map<Way, HTMLButtonElement | null>());
  const d = draftOf(spec);
  const t = teamOf(spec);
  const ways = WAYS.filter((w) => w !== "auction" || bids || d.way === "auction");
  const heading = `How everyone gets their ${people}`;
  // The cast's limit, said once over the group and as each way's effect, wherever the page knows the cast and the couch.
  const known = !!(pool && couch);
  const limitOf = (shared: boolean) => (!shared && pool && couch ? Math.floor(pool / couch) : null);
  const playing = t.way === "best" ? "counting" : "playing";
  // The team before a way cut it, given back by a way that allows it (kept while the team is still the cut one).
  const [cut, setCut] = useState<{ each: number; n: number | null; to: number } | null>(null);
  const cutNow = cut && cut.to === t.each ? cut : null;
  const teamSets = (each: number, n: number | null): Setting[] => [["size", "each", each], ...(t.way === "all" ? (t.byBest ? ([["size", "n", each]] as Setting[]) : []) : ([["size", "n", n]] as Setting[]))];

  /** Why a way can't be had, in our words: the cast for the couch; a stock market's own prices; else our check's sentence whole. */
  const reasonFor = (way: Way, why: string) => (way === "auction" && d.priced === "market" ? "A stock market sets the prices, so there's nothing to bid on" : why);

  /** A way (with its sharing) as the game would have it: its settings, what it does to the team, or why it can't be. */
  const toWay = (way: Way, shared: boolean, sets: Setting[]): View => {
    const lim = limitOf(shared);
    const base = { way, shared, effect: null, felt: false, cuts: null, gives: false };
    if (lim !== null && lim < 1) return { ...base, sets: [], why: `${pool} still in for ${couch} of you: not one each unless someone shares` };
    let all = sets;
    let effect: string | null = null;
    let felt = false;
    let cuts: number | null = null;
    let gives = false;
    if (lim !== null && t.each > lim) {
      // The team comes down to what the cast allows, said as what it takes from the team there now.
      const n = t.way === "all" ? null : Math.max(1, Math.min(t.n, lim - 1));
      all = [...sets, ...teamSets(lim, n)];
      effect = `your ${t.each} becomes ${lim}${n !== null ? `, ${n} ${playing}` : ""}`;
      felt = true;
      cuts = lim;
    } else if (cutNow && (lim === null || lim >= cutNow.each)) {
      // Back to a way that allows the team a way cut: it's given back, said before the tap.
      all = [...sets, ...teamSets(cutNow.each, cutNow.n)];
      effect = `gives back your ${cutNow.each}${cutNow.n !== null ? `, ${cutNow.n} ${playing}` : ""}`;
      felt = true;
      gives = true;
    } else if (lim !== null) effect = `up to ${lim} each`;
    else if (known) effect = `teams can go past ${limitOf(false)}`;
    // Bids on a salary cap: its prices make way for bidding.
    if (way === "auction" && d.priced === "cap" && d.way !== "auction") {
      effect = effect ? `${effect}; bidding replaces the cap's prices` : "bidding replaces the cap's prices";
      felt = true;
    }
    const why = test(all);
    return why ? { ...base, sets: [], why: reasonFor(way, why) } : { way, shared, sets: all, effect, felt, why: null, cuts, gives };
  };

  const views = useMemo(
    () =>
      ways.map((w) => {
        if (w !== d.way) return toWay(w, w === "blind" ? true : w === "draw" ? d.shared : false, [["draft", "order", w]]);
        // The way there now: what it allows the team, as information.
        const lim = limitOf(d.shared);
        return { way: w, shared: d.shared, sets: [], effect: lim !== null ? `up to ${lim} each` : known ? `teams can go past ${limitOf(false)}` : null, felt: false, why: null, cuts: null, gives: false } as View;
      }),
    // The spec, the cast for the couch and a cut to give back are what change a way's answers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [spec, pool, couch, cutNow?.each],
  );

  /** A tap's settings applied; what it changed out of view said on a toast, with Undo (sharing in round 1's words). */
  const go = (v: View) => {
    if (v.why) return void toast.quiet(`${WAY_TITLE[v.way]}: ${v.why}`);
    if (!v.sets.length) return;
    const sharing = v.shared && !d.shared && v.way === "blind";
    const before = { each: t.each, n: t.way === "all" ? null : t.n };
    const next = apply(v.sets);
    // The team a cut took is remembered while the team stays cut (so Undo after giving it back still finds it).
    if (v.cuts !== null) setCut({ ...before, to: v.cuts });
    if (sharing) toast(shareWords(spec, person, true).toast + (v.gives ? `; your team is back to ${teamOf(next).each}` : ""), { undo: restore });
    else if (v.cuts !== null || v.gives) toast(`Your team now: ${teamLine(next, person, people)}`, { undo: restore });
  };
  // The arrows move between ways (quiet ones too, so their reason can be heard); Space or Enter chooses.
  const onKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const at = ways.indexOf((e.currentTarget.getAttribute("data-draft-way") ?? d.way) as Way);
    const to = e.key === "ArrowDown" || e.key === "ArrowRight" ? ways[(at + 1) % ways.length] : e.key === "ArrowUp" || e.key === "ArrowLeft" ? ways[(at - 1 + ways.length) % ways.length] : e.key === "Home" ? ways[0] : e.key === "End" ? ways[ways.length - 1] : null;
    if (!to) return;
    e.preventDefault();
    refs.current.get(to)?.focus();
  };

  // The chosen way's details, under the group, each named for it.
  const money = controls.find((k) => k.id === "budget");
  const short = controls.find((k) => k.id === "short");
  const hatShare: Control = { id: "own", label: `Can two of you be dealt the same ${person}?`, kind: "segment", options: [["exclusive", "Nobody shares"], ["shared", "Anyone can"]], def: "exclusive", more: false, value: d.shared ? "shared" : "exclusive" } as Control;
  const hatAlone = d.way === "draw" && d.shared ? toWay("draw", false, [["draft", "own", "exclusive"]]) : null;
  const setHat = (v: unknown) => {
    const shared = v === "shared";
    if (shared === d.shared) return;
    const w = shared ? toWay("draw", true, [["draft", "own", "shared"]]) : hatAlone!;
    if (w.why) return void toast.quiet(`Out of a hat, nobody sharing: ${w.why}`);
    const before = { each: t.each, n: t.way === "all" ? null : t.n };
    const next = apply(w.sets);
    if (w.cuts !== null) {
      setCut({ ...before, to: w.cuts });
      toast(`Your team now: ${teamLine(next, person, people)}`, { undo: restore });
    }
  };

  return (
    <div data-draft-control className="flex flex-col">
      <p id={`${ids}-head`} className={asked ? "sr-only" : "text-body-small font-semibold text-muted-foreground"}>
        {heading}
      </p>
      <p data-draft-line aria-live="polite" className={`${asked ? "" : "mt-1"} text-[17px] font-semibold leading-snug`}>
        {draftLine(spec, person)
          .split(" · ")
          .map((part, i, all) => (i < all.length - 1 ? `${part} · ` : <span key={i} className="inline-block">{part}</span>))}
      </p>
      {known && (
        <p data-draft-cast className="mt-2 text-detail leading-snug text-muted-foreground">
          {pool} {people} still in for {couch} of you
        </p>
      )}
      <div className={`${known ? "mt-2" : "mt-3"} ${asked ? "overflow-hidden rounded-[6px] outline-1 -outline-offset-1 outline-input" : GROUP}`}>
        <div role="radiogroup" aria-label={asked && label ? label : heading}>
          {views.map((v) => (
            <Row
              key={v.way}
              v={v}
              on={v.way === d.way}
              ids={ids}
              person={person}
              priced={d.priced}
              known={known}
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
      <div data-draft-detail={d.way} className="mt-4 flex flex-col gap-4">
        {money && (d.priced === "bids" || d.priced === "market") && (
          <Detail label={d.priced === "bids" ? "Everyone bids with" : "Everyone buys with"}>
            <ControlView k={{ ...money, label: d.priced === "bids" ? "Everyone bids with" : "Everyone buys with" }} asked onSet={(v) => apply([["draft", "budget", v]])} />
          </Detail>
        )}
        {d.way === "auction" && short && (
          <Detail label="If bids leave a team short">
            <ControlView k={{ ...short, label: "If bids leave a team short" }} asked onSet={(v) => apply([["draft", "short", v]])} />
          </Detail>
        )}
        {d.way === "draw" && (
          <Detail label={`Out of a hat: can two of you be dealt the same ${person}?`}>
            <ControlView k={hatShare} asked onSet={setHat} />
            {hatAlone && !hatAlone.why && hatAlone.cuts !== null && <p className="mt-1.5 text-detail leading-snug text-foreground">Nobody shares: {hatAlone.effect}</p>}
          </Detail>
        )}
        {d.way === "snake" && <p className="text-detail leading-snug text-muted-foreground">By turns: the draft waits for whoever&apos;s away unless a clock is set in the draft room, and whoever runs the game can pick for them.</p>}
        {d.way === "blind" && <p className="text-detail leading-snug text-muted-foreground">Everyone picks their own: revealed once everyone&apos;s locked in, and anyone can join later.</p>}
      </div>
    </div>
  );
}
