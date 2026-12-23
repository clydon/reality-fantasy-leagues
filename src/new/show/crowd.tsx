"use client";

// A cast too big for faces (docs/BACKLOG.md 772): Beast Games starts with 196 people and nobody's photo is anywhere, and four screens of initials say
// nothing. Past two dozen with hardly a photo among them they're names, in order, a first few and then everybody.
import { useState, type ReactNode } from "react";
import { Search } from "lucide-react";
import { called } from "@/lib/game/cast-name.js";
import { nameAnswers } from "@/lib/stats/table";
import { FitName } from "../ui/fit-line";
import { Btn } from "../ui/parts";

/** Whether these are better read as names: more than two dozen, and fewer than one in four with a photo. */
export const isCrowd = (people: { photo: string | null }[]): boolean => people.length > 24 && people.filter((p) => p.photo).length * 4 < people.length;

/** How they all went, where it was the same way ("Eliminated in Elimination City"), or null. */
export const alike = (out: { method?: string | null }[]): string | null => (out.length && out[0].method && out.every((c) => c.method === out[0].method) ? out[0].method! : null);

/** Their names, three across, A to Z. `line`: what's said under one (how they left). */
export function Crowd<T extends { name: string }>({ people, onOpen, first = 24, line, label }: { people: T[]; onOpen?: (p: T) => void; first?: number; line?: (p: T) => string | null; label: string }) {
  const [all, setAll] = useState(false);
  // Two with one first name go by both: "Aida Djondo", "Aida Alens Colindres".
  const twice = new Set(people.map((p) => called(p.name)).filter((n, i, xs) => xs.indexOf(n) !== i));
  const say = (p: T) => (twice.has(called(p.name)) ? p.name : called(p.name));
  const sorted = [...people].sort((a, b) => called(a.name).localeCompare(called(b.name)));
  const shown = all || sorted.length <= first + 6 ? sorted : sorted.slice(0, first);
  return (
    <div data-crowd={people.length}>
      <div className="grid grid-cols-3 gap-x-3">
        {shown.map((p) => {
          const under = line?.(p) ?? null;
          const body = (
            <>
              <b className="type-row block">
                <FitName px={15}>{say(p)}</FitName>
              </b>
              {under && <small className="block truncate text-detail text-muted-foreground">{under}</small>}
            </>
          );
          return onOpen ? (
            <button key={p.name} type="button" data-cast={called(p.name)} aria-label={p.name} onClick={() => onOpen(p)} className="nd-press min-h-11 min-w-0 border-b border-border py-2 text-left">
              {body}
            </button>
          ) : (
            <div key={p.name} data-cast={called(p.name)} className="min-h-11 min-w-0 border-b border-border py-2">
              {body}
            </div>
          );
        })}
      </div>
      {shown.length < sorted.length && (
        <Btn wide className="mt-3 h-11" data-crowd-all onClick={() => setAll(true)}>
          {label}
        </Btn>
      )}
    </div>
  );
}

/**
 * Choosing among them (a first move, a pick, a question about somebody, a draft): a name typed finds them, else A to Z, two across with whole names
 * (two Aidas are two people), the first few and then everybody. `off`: can't be chosen now, and why. `end`: something of its own on a row (a
 * draft's star). What's chosen is said over the list, since it may be a long way down it.
 */
export function CrowdPick({ people, chosen, onTap, first = 24, say = true, end, attrs, label }: { people: { id: string; name: string; line?: string | null; off?: string | null }[]; chosen: string[]; onTap: (id: string) => void; first?: number; say?: boolean; end?: (id: string) => ReactNode; /** What a row carries for whoever looks for it. */ attrs?: (id: string, name: string) => Record<string, string>; label: string }) {
  const [q, setQ] = useState("");
  const [all, setAll] = useState(false);
  const term = q.trim();
  const sorted = [...people].sort((a, b) => a.name.localeCompare(b.name));
  const found = term ? sorted.filter((p) => nameAnswers(term, p.name)) : sorted;
  const shown = all || term || found.length <= first + 6 ? found : found.slice(0, first);
  const picked = chosen.map((id) => people.find((p) => p.id === id)?.name).filter(Boolean);
  return (
    <div data-crowd-pick={people.length} role="group" aria-label={label}>
      <label className="relative block">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <input type="search" data-crowd-find value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Find one of ${people.length}`} aria-label="Find somebody by name" className="h-11 w-full rounded-[4px] bg-background/40 pl-9 pr-3 text-base outline-1 -outline-offset-1 outline-input placeholder:text-muted-foreground focus:outline-2 focus:outline-foreground" />
      </label>
      {say && picked.length > 0 && (
        <p data-crowd-chosen role="status" className="mt-2 text-body-small font-semibold leading-snug">
          {picked.join(", ")}
        </p>
      )}
      {!found.length && <p className="py-4 text-body-small text-muted-foreground">Nobody by that name.</p>}
      <div className="mt-2 grid grid-cols-2 gap-1.5">
        {shown.map((p) => {
          const on = chosen.includes(p.id);
          return (
            <div key={p.id} className="relative min-w-0">
              <button
                type="button"
                {...attrs?.(p.id, p.name)}
                aria-pressed={on}
                aria-label={`${p.name}${p.off ? `, ${p.off.toLowerCase()}` : ""}`}
                disabled={!!p.off}
                onClick={() => onTap(p.id)}
                className={`nd-press flex min-h-12 w-full min-w-0 flex-col justify-center rounded-[4px] px-2.5 py-1.5 text-left focus-visible:outline-2 focus-visible:outline-foreground ${end ? "pr-11" : ""} ${on ? "chosen" : "bg-secondary"} ${p.off ? "opacity-50" : ""}`}
              >
                <b className="text-balance text-body-small font-semibold leading-tight [overflow-wrap:anywhere]">{p.name}</b>
                {(p.off || p.line) && <small className="mt-0.5 text-detail leading-tight text-muted-foreground">{p.off ?? p.line}</small>}
              </button>
              {end && <span className="absolute right-0 top-1/2 -translate-y-1/2">{end(p.id)}</span>}
            </div>
          );
        })}
      </div>
      {shown.length < found.length && (
        <Btn wide className="mt-2 h-11" data-crowd-all onClick={() => setAll(true)}>
          All {found.length}
        </Btn>
      )}
    </div>
  );
}
