"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import type { LiveSeen, ScoreIt } from "../data";
import { CastShell, type CastSide } from "../ui/cast-card";
import { StatTable } from "../stats/stat-table";
import { firstOf, whatOf } from "./live-view";
import { markWords } from "@/lib/game/moment-mark";
import { FitLine, FitName } from "../ui/fit-line";

// The watch along's cast card (docs/PLAN-watch-along-split.md W3; first designed in docs/design-round/live-cast-card-spec.md: "helpful
// for people who are bad at names"), pinned first in the top. Folded, it's a rail: one row of faces with first names and each group's
// colour, swiped sideways when the cast is longer than the row, the faces fading under a round button at its end that opens the card;
// who's out ends the rail past a thin divider. No count on the rail (the user: "still in" only fits a competition). Opened (the shared
// shell, src/new/ui/cast-card.tsx): Faces · Stats, the count in the show's own words ("12 still in" only where people leave), everyone
// by group, then who's out, greyed, with the episode they went, the most recent first (the user: shown by default). A face anywhere
// opens that person's sheet. Someone goes home: once you've seen it the card opens itself (src/new/ui/fold.tsx), scrolled so their
// group and Out are both in view; their face lifts and greys and moves to the head of Out, its episode in red, then it folds to the
// rail. Its Stats side is the stats table's calm top (stat-table.tsx `calm`), with Tonight counted to your moment. Any show: its own
// words, groups or none, photos or none, people leaving or not. No marks for whose they are (the user: "don't mark players at all").

type Person = { name: string; photo: string | null; group: string | null; color: string | null; out: number | null };

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const still = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The last thing you've revealed each person doing tonight ("Reward"), each group's (a tribe's "Immunity": on its heading, not on
 *  every face, so a person's own mark still stands out), and who you've seen leave. */
export function tonightOf(results: LiveSeen[], sc: ScoreIt): { did: Map<string, string>; groupDid: Map<string, string>; left: Set<string> } {
  const did = new Map<string, string>();
  const groupDid = new Map<string, string>();
  const left = new Set<string>();
  for (const r of [...results].sort((a, b) => a.at - b.at)) {
    if (r.covered || !r.result) continue;
    if (r.result.kind === "elimination") {
      r.result.people.forEach((p) => left.add(p));
      continue;
    }
    const w = whatOf(r.result, sc);
    // The moment's segment ("Immunity"), else its own mark ("Idol": moment-mark.ts), whole words that fit under a face. A moment the show
    // counts on its own inside a segment says itself: "Immunity" sat under everyone who sat the challenge out (lane 8 part 3).
    const own = sc.labels[r.result.moment] ?? "";
    const alone = r.result.entry === r.result.moment && !!sc.marks?.[r.result.moment];
    const label = markWords(!alone && w.what && w.what !== own && w.what !== "the night" && !/^\d/.test(w.what) ? w.what : (sc.marks?.[r.result.moment] ?? own));
    if (!label) continue;
    if (r.result.group) groupDid.set(r.result.group, label);
    else r.result.people.forEach((p) => did.set(p, label));
  }
  return { did, groupDid, left };
}

/** What's happened at your moment, for an answer's mark: who left, which moments came up, and who did each. */
export function momentsOf(results: LiveSeen[], sc: ScoreIt | null): { left: Set<string>; happened: Set<string>; did: Map<string, Set<string>> } {
  const did = new Map<string, Set<string>>();
  for (const r of results) {
    if (r.covered || !r.result) continue;
    const who = did.get(r.result.moment) ?? new Set<string>();
    for (const p of r.result.people) who.add(p);
    if (r.result.group) for (const c of sc?.cast ?? []) if (c.group === r.result.group) who.add(c.name);
    did.set(r.result.moment, who);
  }
  return { left: sc ? tonightOf(results, sc).left : new Set(), happened: new Set(did.keys()), did };
}

/** Tonight's counts by person and stat key, from the results you've seen (a covered one adds nothing until you have). */
export function tonightCounts(results: LiveSeen[]): Map<string, Record<string, number>> {
  const out = new Map<string, Record<string, number>>();
  const add = (who: string, key: string, n: number) => {
    const k = who.toLowerCase();
    const x = out.get(k) ?? {};
    x[key] = (x[key] ?? 0) + n;
    out.set(k, x);
  };
  for (const r of results) {
    const x = r.result;
    if (r.covered || !x || x.kind !== "event" || !x.moment) continue;
    for (const p of x.people) add(p, x.moment, x.units ?? 1);
    if (x.onMoment) for (const p of x.on ?? []) add(p, x.onMoment, 1);
  }
  return out;
}

/** Whether people leave this show (a competition): someone has, or its Score it has a way out to record. */
export function leavesOf(sc: ScoreIt, left: Set<string>): boolean {
  return (sc.gone ?? []).length > 0 || left.size > 0 || sc.shapes.segments.some((s) => s.entries.some((e) => (e.wayOut ?? []).length > 0));
}

/** Everyone in their groups (the show's order), then who's out, the most recent first; tonight's leavers at Out's head. */
function peopleOf(sc: ScoreIt, left: Set<string>, n: number) {
  const colorOf = (g: string | null) => (g ? (sc.groups.find((x) => x.name === g)?.color ?? null) : null);
  const inNow: Person[] = sc.cast.filter((c) => !left.has(c.name)).map((c) => ({ ...c, color: colorOf(c.group), out: null }));
  const tonight: Person[] = sc.cast.filter((c) => left.has(c.name)).map((c) => ({ ...c, color: colorOf(c.group), out: n }));
  const before: Person[] = [...(sc.gone ?? [])].sort((a, b) => b.episode - a.episode).map((c) => ({ name: c.name, photo: c.photo, group: c.group, color: c.color, out: c.episode }));
  const order = sc.groups.map((g) => g.name);
  const groups = [...order.map((g) => ({ name: g as string | null, people: inNow.filter((p) => p.group === g) })), { name: null, people: inNow.filter((p) => !p.group || !order.includes(p.group)) }].filter((s) => s.people.length);
  return { groups, out: [...tonight, ...before], stillIn: inNow.length };
}

/** A face with its first name and its group's colour: the rail's and the card's. */
function Face({ p, sc, n, size, onOpen, lift = false, did = null }: { p: Person; sc: ScoreIt; n: number; size: "rail" | "card"; onOpen: (name: string) => void; lift?: boolean; did?: string | null }) {
  const first = firstOf(sc, p.name);
  const out = p.out != null;
  const rail = size === "rail";
  if (rail)
    return (
      <button
        type="button"
        data-cast-face={p.name}
        data-out={out ? (p.out === n ? "tonight" : "1") : undefined}
        onClick={() => onOpen(p.name)}
        aria-label={`${p.name}${out ? (p.out === n ? ", out tonight" : `, out in episode ${p.out}`) : ""}${did ? `, ${did} tonight` : ""}`}
        className="nd-press relative flex w-full flex-col items-center gap-[3px] text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
      >
        <span className={`relative block size-[46px] overflow-hidden rounded-[2px] bg-secondary ${out ? "grayscale" : ""}`}>
          {p.photo ? (
            // eslint-disable-next-line @next/next/no-img-element -- the season's own cast photo
            <img src={p.photo} alt="" loading="lazy" draggable={false} className="size-full object-cover" />
          ) : (
            <b className="type-caption grid size-full place-items-center text-[20px] text-muted-foreground">{first[0]}</b>
          )}
          {!out && p.color && <i aria-hidden className="absolute inset-x-0 bottom-0 h-[3px]" style={{ background: p.color }} />}
          {out && <i aria-hidden className="absolute inset-0 bg-card/55" />}
        </span>
        {/* A first name is never cut (lane 7 part 11: "Sharo…"): it may use the gap beside its face, then steps down, then takes two lines. */}
        <b className={`-mx-[3px] block min-h-[16px] w-[56px] font-semibold leading-[16px] ${out ? "text-muted-foreground" : ""}`}>
          <FitLine two sizes={[12.5, 11.5, 10.5, 9.5]}>{first}</FitLine>
        </b>
        {/* Tonight's word, on the foot of their face: a strip of its own under the names was empty most of the night. */}
        <span className="absolute inset-x-0 top-8 flex h-[14px] items-center justify-center [&>*]:rounded-[2px] [&>*]:bg-card [&>*]:px-1 [&>*]:leading-[14px]">
          {p.out === n ? (
            <b data-cast-ep className="out-wipe text-[10.5px] font-extrabold uppercase tracking-[0.06em] text-live">Out</b>
          ) : out ? (
            <small data-cast-ep className="text-badge font-bold text-muted-foreground">Ep {p.out}</small>
          ) : did ? (
            <small data-cast-did className="type-caption block max-w-[52px] rounded-[2px] bg-quiet-tag px-1 leading-[14px] text-muted-foreground motion-safe:animate-[chat-in_.3s_cubic-bezier(.16,1,.3,1)_both] [--rise:4px]">
              <FitLine sizes={[11.5, 10.5, 9.5]}>{did}</FitLine>
            </small>
          ) : null}
        </span>
      </button>
    );
  return (
    <button
      type="button"
      data-cast-face={p.name}
      data-out={out ? (p.out === n ? "tonight" : "1") : undefined}
      onClick={() => onOpen(p.name)}
      aria-label={`${p.name}${out ? (p.out === n ? ", out tonight" : `, out in episode ${p.out}`) : ""}${did ? `, ${did} tonight` : ""}`}
      className={`nd-press flex w-full flex-col items-stretch gap-1 rounded-[8px] text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground ${lift ? "cast-lift" : ""}`}
    >
      <span className={`relative block aspect-square w-full overflow-hidden rounded-[8px] bg-secondary ${out ? "opacity-45 grayscale" : ""} ${lift ? "cast-lift-face" : ""}`}>
        {p.photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- the season's own cast photo
          <img src={p.photo} alt="" loading="lazy" draggable={false} className="size-full object-cover" />
        ) : (
          <b className={`type-caption grid size-full place-items-center text-muted-foreground ${rail ? "text-[20px]" : "text-[26px]"}`}>{first[0]}</b>
        )}
      </span>
      {/* The name may use the gap beside its face (lane 5's end: "Sharo…" on the rail; a first name whole up to about nine letters). */}
      <b className={`-mx-1.5 block leading-tight ${rail ? "text-[12.5px]" : "text-body-small"} ${out ? "text-muted-foreground" : ""}`}>
        <FitName px={rail ? 12.5 : 14}>{first}</FitName>
      </b>
      {rail ? (
        <i aria-hidden className="mx-auto -mt-0.5 block h-[3px] w-6 rounded-full" style={{ background: out ? "var(--border)" : (p.color ?? "var(--border)") }} />
      ) : out ? (
        <small data-cast-ep className={`-mt-0.5 block truncate text-[12px] font-bold leading-tight ${p.out === n ? "text-live" : "text-muted-foreground"}`}>
          Ep {p.out}
        </small>
      ) : did ? (
        <small className="mx-auto -mt-0.5 block max-w-full truncate rounded-[2px] bg-quiet-tag px-1.5 text-badge font-extrabold uppercase leading-[17px] tracking-[0.04em] text-muted-foreground">{did}</small>
      ) : null}
    </button>
  );
}

/** Folded: the rail. A face opens that person's sheet; the chevron at its end opens the card. */
export function CastRail({ sc, results, n, onOpen, onCard }: { sc: ScoreIt; results: LiveSeen[]; n: number; onOpen: (name: string) => void; onCard: () => void }) {
  const { left, did } = tonightOf(results, sc);
  const { groups, out } = peopleOf(sc, left, n);
  const people = cap(sc.words.people);
  return (
    <div data-cast-rail className="relative rounded-[4px] bg-card">
      <ul
        aria-label={people}
        className="flex gap-1.5 overflow-x-auto overscroll-x-contain py-2 pl-2.5 pr-14 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{ maskImage: "linear-gradient(to right, #000 calc(100% - 76px), transparent calc(100% - 24px))", WebkitMaskImage: "linear-gradient(to right, #000 calc(100% - 76px), transparent calc(100% - 24px))" }}
      >
        {groups.flatMap((g) => g.people).map((p) => (
          <li key={p.name} className="w-[50px] flex-none">
            <Face p={p} sc={sc} n={n} size="rail" onOpen={onOpen} did={did.get(p.name) ?? null} />
          </li>
        ))}
        {out.length > 0 && <li aria-hidden data-cast-divider className="mx-1 my-1 w-px flex-none self-stretch bg-border" />}
        {out.map((p) => (
          <li key={p.name} className="w-[50px] flex-none">
            <Face p={p} sc={sc} n={n} size="rail" onOpen={onOpen} />
          </li>
        ))}
      </ul>
      <button
        type="button"
        data-fold-opener
        aria-expanded={false}
        aria-label={`Open the ${sc.words.people} card`}
        onClick={onCard}
        // A plain chevron over the rail's fade (l1-views-shape.md, layout A's fourth removal: no box, no ring), the rail's height its target.
        className="nd-press absolute inset-y-0 right-0 grid w-10 place-items-center rounded-r-[4px] text-muted-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground"
      >
        <ChevronDown className="size-4" aria-hidden />
      </button>
    </div>
  );
}

/** Someone going home as the card opened itself: who, and a new `n` each time. */
export type Going = { names: string[]; n: number };

/** Opened: Faces · Stats. `going`: someone you've just seen leave (the card opened itself: `just`), played once. */
export function CastCard({
  sc,
  results,
  n,
  at,
  seasonId,
  couchId,
  onOpen,
  onFold,
  just = false,
  going = null,
}: {
  sc: ScoreIt;
  results: LiveSeen[];
  n: number;
  /** Your moment, as the clock says it ("22:13"): Tonight's numbers count to it. */
  at: string;
  seasonId: string;
  couchId: string | null;
  onOpen: (name: string) => void;
  onFold: () => void;
  just?: boolean;
  going?: Going | null;
}) {
  const [side, setSide] = useState<CastSide>("faces");
  const { did, groupDid, left } = tonightOf(results, sc);
  const leaves = leavesOf(sc, left);
  const people = cap(sc.words.people);
  // Someone going home: their face lifts in their group ("lift"), then moves to the head of Out ("move"), then rests.
  const [play, setPlay] = useState<{ n: number; step: "wait" | "lift" | "move" } | null>(null);
  const [played, setPlayed] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const from = useRef(new Map<string, DOMRect>());
  // It opened itself for someone going home: Faces, and (with motion) the lift.
  if (just && going && played !== going.n) {
    setPlayed(going.n);
    setSide("faces");
    if (!still()) setPlay({ n: going.n, step: "wait" });
  }
  const shownLeft = play && play.step !== "move" && going ? new Set([...left].filter((x) => !going.names.includes(x))) : left;
  const { groups, out, stillIn } = peopleOf(sc, shownLeft, n);
  const playN = play?.n ?? null;
  useEffect(() => {
    if (playN == null || !going) return;
    // Once the card has sprung open (its height is there to scroll to), their group and Out come into view: the top pane scrolls so
    // both fit (or their group leads). Then the face lifts and greys, then moves to the head of Out.
    const t0 = setTimeout(() => {
      const pane = box.current?.closest<HTMLElement>("[data-live-top]");
      const face = box.current?.querySelector<HTMLElement>(`[data-cast-face="${CSS.escape(going.names[0])}"]`);
      const grp = face?.closest<HTMLElement>("[data-cast-group]");
      const outEl = box.current?.querySelector<HTMLElement>("[data-cast-group='out']");
      if (!pane || !grp) return;
      const span = (outEl ?? grp).getBoundingClientRect().bottom - grp.getBoundingClientRect().top + 16;
      if (span <= pane.clientHeight && outEl) outEl.scrollIntoView({ block: "end", behavior: "smooth" });
      else grp.scrollIntoView({ block: "start", behavior: "smooth" });
    }, 450);
    const tl = setTimeout(() => setPlay({ n: playN, step: "lift" }), 850);
    const t1 = setTimeout(() => {
      for (const name of going.names) {
        const el = box.current?.querySelector<HTMLElement>(`[data-cast-face="${CSS.escape(name)}"]`);
        if (el) from.current.set(name, el.getBoundingClientRect());
      }
      setPlay({ n: playN, step: "move" });
    }, 2050);
    const t2 = setTimeout(() => setPlay(null), 3200);
    return () => {
      clearTimeout(t0);
      clearTimeout(tl);
      clearTimeout(t1);
      clearTimeout(t2);
    };
    // Only a new going plays.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playN]);
  // The move: from where the face lifted to the head of Out (its new place, played back from the old).
  useLayoutEffect(() => {
    if (play?.step !== "move") return;
    for (const [name, r] of from.current) {
      const el = box.current?.querySelector<HTMLElement>(`[data-cast-face="${CSS.escape(name)}"]`);
      if (!el) continue;
      const now = el.getBoundingClientRect();
      el.animate([{ transform: `translate(${r.left - now.left}px, ${r.top - now.top - 8}px) scale(1.06)` }, { transform: "none" }], { duration: 650, easing: "cubic-bezier(.2,.8,.2,1)" });
    }
    from.current.clear();
  }, [play]);
  const word = sc.words.group ?? "group";
  const count = leaves ? `${stillIn} still in` : `${sc.cast.length}`;
  return (
    <CastShell title={people} count={count} side={side} first="Faces" onSide={setSide} onFold={onFold} just={just}>
      <div ref={box} data-cast-going={play?.step}>
        {side === "faces" ? (
          <>
            {groups.map((g, i) => (
              <div key={g.name ?? "-"} data-cast-group={g.name ?? ""} className={i ? "mt-3" : "mt-1"}>
                {(groups.length > 1 || g.name) && (
                  <h3 className="type-caption mb-1.5 flex items-center gap-2 py-1 text-body-small tracking-[0.06em]">
                    <i aria-hidden className="size-2.5 rounded-[2px]" style={{ background: sc.groups.find((x) => x.name === g.name)?.color ?? "var(--muted-foreground)" }} />
                    <span className="truncate">{g.name ? g.name.toUpperCase() : `NO ${word.toUpperCase()}`}</span>
                    {g.name && groupDid.get(g.name) && (
                      <small data-cast-group-did className="ml-auto flex-none rounded-[3px] bg-foreground px-1.5 font-sans text-[11.5px] font-bold normal-case leading-[17px] tracking-normal text-background">
                        {groupDid.get(g.name)}
                      </small>
                    )}
                  </h3>
                )}
                <ul className="grid grid-cols-4 gap-x-2 gap-y-3">
                  {g.people.map((p) => (
                    <li key={p.name}>
                      <Face p={p} sc={sc} n={n} size="card" onOpen={onOpen} did={did.get(p.name) ?? null} lift={play?.step === "lift" && !!going?.names.includes(p.name)} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            {out.length > 0 && (
              <div data-cast-group="out" className="mt-3">
                <h3 className="type-label mb-1.5 flex items-center gap-2 py-1 text-muted-foreground">
                  <i aria-hidden className="size-2.5 rounded-[2px] bg-muted-foreground" />
                  OUT
                </h3>
                <ul className="grid grid-cols-4 gap-x-2 gap-y-3">
                  {out.map((p) => (
                    <li key={p.name}>
                      <Face p={p} sc={sc} n={n} size="card" onOpen={onOpen} />
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {!sc.cast.length && !out.length && <p className="pt-2 text-detail text-muted-foreground">Nobody&apos;s listed yet.</p>}
          </>
        ) : (
          <div className="pt-1">
            <StatTable
              seasonId={seasonId}
              couchId={couchId}
              who={[{ id: "in", label: "Still in" }]}
              surface="panel"
              castWord={cap(sc.words.person)}
              onOpen={(_, name) => onOpen(name)}
              calm={{ tonight: { n, at, add: tonightCounts(results), left }, groups: sc.groups, groupWord: sc.words.group, leaves }}
            />
          </div>
        )}
      </div>
    </CastShell>
  );
}
