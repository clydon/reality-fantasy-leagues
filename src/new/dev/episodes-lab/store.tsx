"use client";

// The Episodes lab's fixes, kept in the page (docs/design-round/episodes-round2.md): what each one takes out and puts in, who sent it,
// where it stands, and the record with the settled ones in it, so every number on the page is worked out from the rows it stands over.
// LAB ONLY: a sent fix is "checked" by a timer; the route that takes one doesn't exist yet. Development only.
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import type { Change, Fact, SeasonRecord, WhatIf } from "./read";

export interface Fixing {
  id: number;
  ep: number;
  type: string;
  /** Everyone it takes out or puts in: their faces carry its news. */
  people: string[];
  state: "checking" | "fixed" | "kept";
  /** It's in the record: a beat before it says Fixed, so the number moves first and the word follows (episodes-round2.md §5). */
  landed?: boolean;
  /** Who sent it, the same through every state ("You"). */
  by: string;
  /** What it says: "Not Kristin or Cristian", "It was Devin". */
  says: string;
  /** The moment it's about: "Played an idol or advantage". */
  label: string;
  /** It only takes something off: the moment is said struck through, so nobody reads it as what happened. */
  struck?: boolean;
  out: Change[];
  in: Change[];
  /** Who's being asked, then who agreed (or why it was kept). */
  asking?: string;
  why?: string;
  moved?: WhatIf;
}
export interface Asked {
  ep: number;
  type: string;
  about: string;
  who: { id: string; name: string };
  text: string | null;
  no?: boolean;
}
interface Store {
  fixes: Fixing[];
  asked: Asked[];
  send: (f: Omit<Fixing, "id" | "state" | "landed">) => void;
  takeBack: (id: number) => void;
  ask: (a: Asked) => void;
  /** Fix something is on: the page asks for the thing that's wrong. */
  fixing: boolean;
  setFixing: (on: boolean) => void;
}
const StoreContext = createContext<Store>({ fixes: [], asked: [], send: () => {}, takeBack: () => {}, ask: () => {}, fixing: false, setFixing: () => {} });
export const useFixes = () => useContext(StoreContext);

/** How long the lab's check takes (`&hold=1`: it never comes back, for a still), and the beat between the record and the word. */
const CHECK_MS = 3600;
const WORD_MS = 760;

export function FixesProvider({ start, asked: askedAt = [], hold, children }: { start: Fixing[]; asked?: Asked[]; hold?: boolean; children: ReactNode }) {
  const [fixes, setFixes] = useState(start);
  const [asked, setAsked] = useState(askedAt);
  const [fixing, setFixing] = useState(false);
  const next = useRef(start.length + 1);
  const send = useCallback(
    (f: Omit<Fixing, "id" | "state" | "landed">) => {
      const id = next.current++;
      setFixing(false);
      setFixes((o) => [...o, { ...f, id, state: "checking" }]);
      if (hold) return;
      setTimeout(() => setFixes((o) => o.map((x) => (x.id === id ? { ...x, landed: true } : x))), CHECK_MS);
      setTimeout(() => setFixes((o) => o.map((x) => (x.id === id && x.landed ? { ...x, state: "fixed" } : x))), CHECK_MS + WORD_MS);
    },
    [hold]
  );
  const store = useMemo<Store>(() => ({ fixes, asked, send, takeBack: (id) => setFixes((o) => o.filter((f) => f.id !== id)), ask: (a) => setAsked((o) => [...o, a]), fixing, setFixing }), [fixes, asked, send, fixing]);
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

/** The news about a moment: a fix on it, whoever of it it's about. */
export const newsOf = (fixes: Fixing[], ep: number, type: string) => fixes.filter((f) => f.ep === ep && (f.type === type || f.in.some((c) => c.type === type))).at(-1);
/** The news about a person that night. */
export const newsFor = (fixes: Fixing[], ep: number, name: string) => fixes.filter((f) => f.ep === ep && f.people.includes(name)).at(-1);

/** The record with these changes in it: each result, and each game's points for it (what the same moment paid someone else that night, else
 *  the nearest episode it was scored in). */
export function applyFixes(rec: SeasonRecord, fixes: Pick<Fixing, "ep" | "out" | "in" | "id">[]): SeasonRecord {
  if (!fixes.length) return rec;
  let facts: Fact[] = rec.facts;
  const games = rec.games.map((g) => ({ ...g, points: { ...g.points } }));
  for (const f of fixes) {
    const gone = (name: string, type: string) => f.out.some((c) => c.name === name && c.type === type);
    const ways = new Set(f.out.filter((c) => c.type.startsWith("out:")).map((c) => c.name));
    const now = f.in.filter((c) => !c.type.startsWith("out:"));
    const sources = facts.find((x) => x.ep === f.ep && f.out.concat(f.in).some((c) => c.type === x.type))?.sources ?? [];
    const own = (name: string) => new Set(facts.filter((x) => x.ep === f.ep && x.name === name && x.kind === "event").map((x) => x.type));
    for (const g of games) {
      const lines = g.points[f.ep] ?? [];
      const price = (type: string) => {
        const near = Object.keys(g.points).map(Number).sort((a, b) => Math.abs(a - f.ep) - Math.abs(b - f.ep));
        for (const e of near) {
          const hit = (g.points[e] ?? []).find(([, t]) => t === type);
          if (hit) return hit[2];
        }
        return 0;
      };
      // A way out's points move with it (its line is the one no recorded event of theirs accounts for).
      const exits = lines.filter(([n, t]) => ways.has(n) && !own(n).has(t));
      const to = f.in.find((c) => c.type.startsWith("out:"));
      g.points[f.ep] = [
        ...lines.filter((l) => !gone(l[0], l[1]) && !exits.includes(l)),
        ...now.map((c) => [c.name, c.type, price(c.type)] as [string, string, number]),
        ...(to ? exits.map(([, t, p]) => [to.name, t, p] as [string, string, number]) : []),
      ];
    }
    facts = [
      ...facts.filter((x) => !(x.ep === f.ep && (x.kind === "elimination" ? ways.has(x.name) : gone(x.name, x.type)))),
      ...f.in.map((c, i): Fact => ({ id: `fix:${f.id}:${i}`, ep: f.ep, name: c.name, sources, ...(c.type.startsWith("out:") ? { kind: "elimination", type: "", method: c.type.slice(4) } : { kind: "event", type: c.type, method: null }) })),
    ];
  }
  return { ...rec, facts, games };
}
export type { Change, WhatIf };
