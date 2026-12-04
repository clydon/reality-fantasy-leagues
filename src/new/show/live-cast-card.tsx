"use client";

import { useEffect, useRef, useState } from "react";
import type { LiveSeen, ScoreIt } from "../data";
import { FoldButton } from "../ui/fold";
import { firstOf, whatOf } from "./live-view";

// The live view's cast card (docs/design-round/live-cast-card-spec.md, -pfd.md; the user, 2026-12-02: "helpful for people who are
// bad at names"): everyone still in as faces with their names, by the show's groups, first in the swipe row with the games opening
// beside it. No marks for whose they are (the user: "don't mark players at all"); only the last thing you've revealed someone doing
// tonight, so a name in the feed finds its face. Who's out adds the people who left before tonight (and anyone you've seen leave
// tonight) dimmed, with when, in their own group. The card holds its height: the faces scroll inside it, each group's heading
// pinned as it goes. A face opens the app's cast sheet; a face tapped on a game card comes here first (`focus`: the row slides
// over, the card scrolls to them, their face is pressed, then the sheet). Any show: its own words, groups or none, photos or none.

type Person = { name: string; photo: string | null; group: string | null; color: string | null; out: string | null };

const OUT_KEY = "gys-live-cast-out";
/** The faces' window at most (about three and a half rows at 390, so a cut-off row says there's more). */
const MAX_H = 400;
const readOut = () => {
  try {
    return localStorage.getItem(OUT_KEY) === "1";
  } catch {
    return false;
  }
};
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
    const label = w.what || sc.labels[r.result.moment] || "";
    if (!label) continue;
    if (r.result.group) groupDid.set(r.result.group, label);
    else r.result.people.forEach((p) => did.set(p, label));
  }
  return { did, groupDid, left };
}

function Tile({ p, sc, did, pressed, onOpen }: { p: Person; sc: ScoreIt; did: string | null; pressed: boolean; onOpen: (name: string) => void }) {
  const first = firstOf(sc, p.name);
  return (
    <li>
      <button
        type="button"
        data-cast-face={p.name}
        data-out={p.out ? "1" : undefined}
        data-pressed={pressed ? "1" : undefined}
        onClick={() => onOpen(p.name)}
        aria-label={`${p.name}${p.out ? `, ${p.out.toLowerCase()}` : ""}${did ? `, ${did} tonight` : ""}`}
        className={`nd-press flex w-full flex-col items-stretch gap-1 rounded-[6px] text-center transition-transform duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground motion-reduce:transition-none ${pressed ? "scale-[.92]" : ""}`}
      >
        <span className={`relative block aspect-square w-full overflow-hidden rounded-[6px] bg-secondary transition-shadow duration-150 ${p.out ? "opacity-40 grayscale" : ""} ${pressed ? "ring-2 ring-foreground" : ""}`}>
          {p.photo ? (
            // eslint-disable-next-line @next/next/no-img-element -- the season's own cast photo
            <img src={p.photo} alt="" loading="lazy" className="size-full object-cover" />
          ) : (
            <b className="type-caption grid size-full place-items-center text-[26px] text-muted-foreground">{first[0]}</b>
          )}
          {p.color && <i aria-hidden className="absolute inset-x-0 bottom-0 h-[3px]" style={{ background: p.color }} />}
        </span>
        <b className={`block truncate text-[14px] leading-tight ${p.out ? "text-muted-foreground" : ""}`}>{first}</b>
        {p.out ? (
          <small className="-mt-0.5 block truncate text-[12px] leading-tight text-muted-foreground">{p.out}</small>
        ) : did ? (
          <small className="mx-auto -mt-0.5 block max-w-full truncate rounded-[3px] bg-foreground px-1.5 text-[11.5px] font-bold leading-[17px] text-background">{did}</small>
        ) : null}
      </button>
    </li>
  );
}

/** `focus`: a face to bring forward and open (a new `n` each time), after the row has slid here; `onFocused` once it's open. */
export function CastCard({ sc, results, onOpen, focus = null, onFold }: { sc: ScoreIt; results: LiveSeen[]; onOpen: (name: string) => void; focus?: { name: string; n: number } | null; onFold?: () => void }) {
  const [showOut, setShowOut] = useState(readOut);
  const [pressed, setPressed] = useState<string | null>(null);
  const area = useRef<HTMLDivElement>(null);
  // The window's height while Who's out is on: what it was with it off (the card never grows when the switch turns on).
  const [held, setHeld] = useState<number | null>(null);
  const [atEnd, setAtEnd] = useState(true);
  const { did, groupDid, left } = tonightOf(results, sc);
  const colorOf = (g: string | null) => (g ? (sc.groups.find((x) => x.name === g)?.color ?? null) : null);
  const inNow: Person[] = sc.cast.map((c) => ({ ...c, color: colorOf(c.group), out: left.has(c.name) ? "Out tonight" : null }));
  // Who's left, the most recent first (tonight's leavers, from inNow, come before them all).
  const before: Person[] = [...(sc.gone ?? [])]
    .sort((a, b) => b.episode - a.episode)
    .map((c) => ({ name: c.name, photo: c.photo, group: c.group, color: c.color, out: `Out Ep ${c.episode}` }));
  const stillIn = inNow.filter((p) => !p.out).length;
  const anyOut = before.length > 0 || left.size > 0;
  // Tonight's leavers stay in place (dimmed) until the switch is off; then they go with the rest who've left.
  const shown = showOut ? [...inNow, ...before] : inNow.filter((p) => !p.out);
  // The show's groups in its own order, then groups only someone who's left was in (a tribe that's gone), then no group. Once the
  // groups are over (Survivor's merge: nobody still in has one), one list: never old tribes of the gone over everyone still in.
  const order = sc.groups.length ? [...sc.groups.map((g) => g.name), ...new Set(before.map((p) => p.group).filter((g): g is string => !!g && !sc.groups.some((x) => x.name === g)))] : [];
  const sections = [...order.map((g) => ({ name: g as string | null, people: shown.filter((p) => p.group === g) })), { name: null, people: shown.filter((p) => !p.group || !order.includes(p.group)) }]
    .filter((s) => s.people.length)
    // Within a group, who's still in comes first, then who's left, the most recent first.
    .map((s) => ({ ...s, people: [...s.people.filter((p) => !p.out), ...s.people.filter((p) => p.out)] }));
  const grouped = sections.some((s) => s.name);
  const people = cap(sc.words.people);
  const toggle = () => {
    const h = area.current?.clientHeight ?? null;
    setHeld(showOut ? null : h);
    setShowOut((v) => {
      try {
        localStorage.setItem(OUT_KEY, v ? "0" : "1");
      } catch {}
      return !v;
    });
  };
  const measure = () => {
    const el = area.current;
    if (el) setAtEnd(el.scrollTop + el.clientHeight >= el.scrollHeight - 4);
  };
  useEffect(measure, [showOut, sc, results]);
  // A face tapped on a game card: scroll to it, press it, then open its sheet.
  useEffect(() => {
    if (!focus) return;
    const el = area.current;
    const face = el?.querySelector<HTMLElement>(`[data-cast-face="${CSS.escape(focus.name)}"]`);
    if (!el || !face || still()) {
      onOpen(focus.name);
      return;
    }
    // The window is the faces' offset parent (relative), so a face's offsetTop is its place in it; the pinned heading covers its top.
    const heading = el.querySelector<HTMLElement>("h3")?.offsetHeight ?? 0;
    const top = face.offsetTop - heading - 8;
    const fits = face.offsetTop >= el.scrollTop + heading && face.offsetTop + face.offsetHeight <= el.scrollTop + el.clientHeight;
    if (!fits) el.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    const t1 = setTimeout(() => setPressed(focus.name), fits ? 60 : 380);
    const t2 = setTimeout(() => {
      setPressed(null);
      onOpen(focus.name);
    }, fits ? 260 : 580);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
    // Only a new focus moves it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus?.n]);
  return (
    <section data-cast-card aria-label={people} className="rounded-[12px] bg-card p-4 pb-0">
      <header className="flex min-h-8 items-center justify-between gap-2">
        <span className="flex min-w-0 items-baseline gap-2">
          <b className="truncate text-[15.5px]">{people}</b>
          {anyOut && <span data-cast-count className="flex-none text-[14px] text-muted-foreground">{stillIn} still in</span>}
        </span>
        {anyOut && (
          <button type="button" role="switch" aria-checked={showOut} data-cast-out-toggle={showOut ? "1" : "0"} onClick={toggle} className="-mr-1 flex flex-none items-center gap-2 rounded-full py-1 pl-2 pr-1 text-[13.5px] text-muted-foreground">
            Who&apos;s out
            <span className={`relative h-[22px] w-[38px] rounded-full transition-colors ${showOut ? "bg-foreground" : "bg-secondary outline-1 -outline-offset-1 outline-input"}`}>
              <i className={`absolute top-[3px] size-4 rounded-full transition-[left] duration-200 ease-out motion-reduce:transition-none ${showOut ? "left-[19px] bg-background" : "left-[3px] bg-muted-foreground"}`} />
            </span>
          </button>
        )}
        {onFold && <FoldButton onFold={onFold} label={people} />}
      </header>
      <div
        ref={area}
        data-cast-scroll
        onScroll={measure}
        className="relative -mx-1 mt-2 overflow-y-auto overscroll-contain px-1 pb-4 [scrollbar-width:none]"
        style={{
          maxHeight: MAX_H,
          height: held != null ? Math.min(held, MAX_H) : undefined,
          // Faces running on below say so: the window's foot fades while there's more.
          maskImage: atEnd ? undefined : "linear-gradient(to bottom, #000 calc(100% - 36px), transparent)",
          WebkitMaskImage: atEnd ? undefined : "linear-gradient(to bottom, #000 calc(100% - 36px), transparent)",
        }}
      >
        {sections.map((s, i) => (
          <div key={s.name ?? "-"} data-cast-group={s.name ?? ""} className={grouped && i ? "mt-3" : ""}>
            {grouped && (
              <h3 className="type-caption sticky top-0 z-[1] -mx-1 mb-1.5 flex items-center gap-2 bg-card px-1 py-1.5 text-[14px] tracking-[0.06em]">
                <i aria-hidden className="h-3 w-1 rounded-full" style={{ background: s.name ? (s.people[0]?.color ?? "var(--muted-foreground)") : "var(--muted-foreground)" }} />
                <span className="truncate">{s.name ? s.name.toUpperCase() : "NO " + (sc.words.group ?? "group").toUpperCase()}</span>
                <span className="font-sans text-[12.5px] font-normal normal-case tracking-normal text-muted-foreground">{s.people.filter((p) => !p.out).length || ""}</span>
                {s.name && groupDid.get(s.name) && (
                  <small data-cast-group-did className="ml-auto flex-none rounded-[3px] bg-foreground px-1.5 font-sans text-[11.5px] font-bold normal-case leading-[17px] tracking-normal text-background">
                    {groupDid.get(s.name)}
                  </small>
                )}
              </h3>
            )}
            <ul className={`grid grid-cols-4 gap-x-2 gap-y-3 ${grouped ? "" : "pt-1"}`}>
              {s.people.map((p) => (
                <Tile key={p.name} p={p} sc={sc} did={did.get(p.name) ?? null} pressed={pressed === p.name} onOpen={onOpen} />
              ))}
            </ul>
          </div>
        ))}
        {!shown.length && <p className="text-[14px] text-muted-foreground">Nobody&apos;s listed yet.</p>}
      </div>
    </section>
  );
}
