"use client";

// The sheet itself: every award and your pick on it, in one look, the same one from the first pick to the last winner. Nothing on it ever changes place.
import { useLayoutEffect, useRef } from "react";
import { Check } from "lucide-react";
import { filmOf, listed, nomineeOf, type Award, type Ballot, type Friend, type Nominee } from "./model";
import { brief, Face, FitLine, Lettering, Thumb, unpictured } from "./parts";
import { sized } from "./pictures";

/* eslint-disable @next/next/no-img-element -- TMDB's pictures, in the sizes they come in */

/** (`covered`: there's a winner, and you haven't looked. `held`: a friend's, and you haven't picked yours.) */
export type Mark = "open" | "right" | "wrong" | "covered" | "held";
type Size = "film" | "face" | "small";

/** Everything on it has a picture of its own: a film that's on it four times is four pictures. */
export function picturesOn(b: Ballot, has: Record<string, string>): Map<string, string | null> {
  const times = new Map<string, number>(), out = new Map<string, string | null>();
  for (const a of b.awards) {
    const n = nomineeOf(a, has[a.key]);
    if (!n || n.kind !== "work") continue;
    const k = times.get(n.work ?? n.self) ?? 0, stills = [n.still, ...n.stills], all = (a.first ? stills : [n.poster ?? n.picture, ...n.stills, n.still]).filter((x): x is string => !!x);
    times.set(n.work ?? n.self, k + 1);
    const src = all[k % Math.max(1, all.length)];
    out.set(a.key, src ? sized(src, src === (n.poster ?? n.picture) ? "w342" : a.first ? "w780" : "w300") : null);
  }
  return out;
}

const tight = (t: string) => t.length > 15 || t.split(" ").some((w) => w.length > 8);

function Cell({ a, n: has, pic, mark, won, size, onTap, i, calm, fresh, theirs, left, pays }: {
  a: Award; n?: Nominee; pic?: string | null; mark: Mark; won: Nominee[]; size: Size; onTap?: () => void; i: number;
  /** it was here a moment ago: nothing comes in but what's new */ calm?: boolean; fresh?: boolean; /** somebody else's: an empty place on it isn't yours to fill */ theirs?: boolean; /** our guess, where nobody picked: in one ink, where a pick has its colors */ left?: boolean; /** long shots pay more: a right one says what it paid, every one of them */ pays?: boolean;
}) {
  const n = mark === "held" ? undefined : has, off = mark === "wrong", small = size === "small";
  // An award's name on three lines: whoever's picked has less room over it, and it never runs up into them.
  const long = small && a.short.length > 24;
  // Nobody's got a picture of it: its name has the place.
  const bare = !!n && !pic && !n.picture && !n.still && !n.poster, spelled = bare && size !== "film" && mark !== "covered";
  const inside = (
    <>
      {n ? (
        <span className={`absolute inset-0 block ${off ? (left ? "opacity-20 grayscale" : "opacity-35 grayscale") : left ? "bal-guess" : ""} ${fresh && mark === "open" ? "bal-new" : ""}`}>
          {pic ? <img src={pic} alt="" draggable={false} className="absolute inset-0 size-full object-cover" style={{ objectPosition: size === "film" ? "50% 12%" : "50% 24%" }} /> : <Thumb n={n} named={false} size={small ? "w185" : "w342"} eyes={size === "face" ? 38 : 30} className="absolute inset-0" />}
        </span>
      ) : mark === "held" ? <span className="held-hatch absolute inset-0 grid place-items-center pb-5"><span className="type-section text-muted-foreground">?</span></span>
        : mark !== "covered" && !theirs && <span className="bal-plus type-num absolute inset-x-0 bottom-[34px] top-0 text-[#46536e]"><i className="not-italic">+</i></span>}
      <i aria-hidden className={`absolute inset-0 ${size === "film" ? "bg-[linear-gradient(180deg,rgba(6,9,14,.08),rgba(6,9,14,.1)_36%,rgba(6,9,14,.88))]" : "bg-[linear-gradient(180deg,transparent_38%,rgba(6,9,14,.66)_66%,rgba(6,9,14,.96))]"}`} />
      {mark === "covered" && <span className="held-hatch bal-knock absolute inset-0"><span className={`bal-plus absolute inset-x-0 top-0.5 ${size === "face" ? "bottom-[66px]" : small ? "bottom-[30px]" : "bottom-0"}`}><i className="type-title !text-[length:min(36px,100cqh)]">?</i></span></span>}
      {fresh && mark !== "open" && <i aria-hidden className="bal-flash pointer-events-none absolute inset-0 z-10 bg-foreground" />}
      {mark === "right" && spelled && small ? (
        <b className={`type-num absolute inset-x-0 top-0 flex h-[16px] items-center bg-good pl-1.5 text-body-small leading-none text-good-foreground ${fresh ? "bal-mark" : ""}`}>{pays ? `+${a.won?.paid ?? 1}` : <Check className="size-[14px]" strokeWidth={3.8} aria-hidden />}</b>
      ) : mark === "right" && (
        <>
          <i aria-hidden className="absolute inset-x-0 top-0 h-[4px] bg-good" />
          <b className={`type-num absolute top-0 ${fresh ? "bal-mark" : ""} bg-good py-[3px] text-good-foreground left-0 pl-1.5 pr-3 [clip-path:polygon(0_0,100%_0,calc(100%_-_7px)_100%,0_100%)] ${small ? "text-body" : "text-num"}`}>{pays ? `+${a.won?.paid ?? 1}` : <Check className={small ? "size-[17px]" : "size-[22px]"} strokeWidth={3.6} aria-hidden />}</b>
        </>
      )}
      {off && won[0] && (!bare || size === "film") && !unpictured(won[0]) && <span className={`absolute ${fresh ? "bal-new" : ""} overflow-hidden rounded-[2px] shadow-[0_0_0_2px_var(--background)] ${small ? "bal-who-small right-1 top-1 h-[38px] w-[29px]" : "bal-who right-1.5 top-1.5 h-[56px] w-[42px]"}`}><Thumb n={won[0]} size="w185" className="absolute inset-0" /></span>}
      {size === "film" ? (
        <span className="absolute inset-x-3.5 bottom-2.5 flex items-end justify-between gap-3">{n ? <Lettering n={n} w={190} h={48} left /> : <span />}<span className="type-caption flex-none pb-0.5 text-body-small">{a.short}</span></span>
      ) : (
        <span className={`absolute bottom-1.5 flex flex-col justify-end ${!spelled ? "" : mark !== "right" ? "top-1.5" : small ? "top-[19px]" : "top-[34px]"} ${small ? "inset-x-1 min-[400px]:inset-x-1.5" : "inset-x-1.5"}`}>
          {/* (The award's first here and last on the page: the name is measured in what it leaves.) */}
          <span className={`type-caption order-last block flex-none ${bare ? "mt-1" : ""} ${size === "face" ? "mt-1 text-[#c9d1e0]" : `max-h-[38px] overflow-hidden ${left ? "text-[#c9d1e0]" : ""}`}`} style={spelled && small ? { fontSize: 8, lineHeight: 1 } : undefined}><FitLine two={spelled || "first"} least={9} leading={1} lines={long ? 3 : 2} className="name-gap" sizes={size === "face" ? [12, 11] : spelled && small && mark === "right" ? [10, 9.5, 9, 8.5, 8] : [12.5, 11.5, 11, 10]}>{a.short}</FitLine></span>
          {/* (Its name has the place a picture would.) */}
          {spelled && <b className={`type-caption min-h-0 flex-1 overflow-hidden ${left ? "text-[#c9d1e0]" : ""} ${off ? "text-muted-foreground" : ""}`}><FitLine className="align-top" two="first" least={6} leading={0.95} tall sizes={!small ? [26, 22, 19, 16, 14] : tight(brief(n.name)) ? [11.5, 10.5, 9.5] : [16, 14, 12.5, 11]}>{small ? brief(n.name) : n.name}</FitLine></b>}
          {size === "face" && n && !bare && <b className="type-caption block"><FitLine two="first" least={12} leading={0.94} className="name-gap" sizes={[17, 16, 15, 14]}>{n.name}</FitLine></b>}
        </span>
      )}
    </>
  );
  const label = `${a.called}: ${mark === "held" ? "covered till you\u2019ve picked yours" : n ? (left ? `our guess, ${n.name}` : n.name) : "not picked"}${mark === "right" ? ", right" : mark === "wrong" ? `, ${listed(won.map((x) => x.name))} won` : mark === "covered" ? ", it\u2019s in" : ""}`;
  const cls = `${calm ? "" : "bal-cell"} bal-place relative block min-w-0 flex-1 overflow-hidden bg-[#161d2b] text-left`, style = { animationDelay: `${i * 18}ms` };
  return onTap ? <button type="button" data-award={a.key} data-mark={mark} data-guess={left || undefined} aria-label={label} onClick={onTap} className={`${cls} focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground`} style={style}>{inside}</button> : <span role="img" aria-label={label} className={cls} style={style}>{inside}</span>;
}

/** Where everything on it goes: the film across the top, the people under it, every other award in rows under those. */
export function laidOut(b: Ballot): { film: Award | undefined; faces: Award[]; lines: Award[][] } {
  const film = filmOf(b.first), faces = b.first.filter((a) => a !== film), rest = b.awards.filter((a) => !a.first);
  const rows = Math.max(1, Math.min(4, Math.round(rest.length / 5))), lines: Award[][] = [];
  for (let r = 0, i = 0; r < rows && rest.length; r++) { const k = Math.ceil((rest.length - i) / (rows - r)); lines.push(rest.slice(i, i + k)); i += k; }
  return { film, faces, lines };
}
/** The film everybody waits for across the top, the people under it, and every other award in rows under those. It takes whatever height it's given. */
export function Paper({ b, has, own, mark = () => "open", won = () => [], onTap, still, calm, fresh, theirs }: {
  b: Ballot; /** who's in each place on it */ has: Record<string, string>; /** what they picked of it themselves: the rest is our guesses */ own: Record<string, string>; theirs?: boolean; mark?: (a: Award) => Mark; won?: (a: Award) => Nominee[]; onTap?: (a: Award) => void; still?: boolean; calm?: boolean; fresh?: (a: Award) => boolean;
}) {
  const pics = picturesOn(b, has);
  const { film, faces, lines } = laidOut(b);
  const cell = (a: Award, size: Size, i: number) => <Cell key={a.key} a={a} n={nomineeOf(a, has[a.key])} pic={pics.get(a.key)} mark={mark(a)} won={won(a)} size={size} i={still ? 0 : i} calm={calm} theirs={theirs} left={!!has[a.key] && !own[a.key]} fresh={fresh?.(a)} pays={b.page.longShots} onTap={onTap && (() => onTap(a))} />;
  return (
    <div data-paper className="flex h-full flex-col gap-[2px]">
      {film && <div className="flex min-h-0 flex-[1.3]">{cell(film, "film", 0)}</div>}
      {!!faces.length && <div className="flex min-h-0 flex-[1.72] gap-[2px]">{faces.map((a, i) => cell(a, "face", i + 1))}</div>}
      {lines.map((l, r) => <div key={r} className="flex min-h-0 flex-1 gap-[2px]">{l.map((a, i) => cell(a, "small", 5 + r * 5 + i))}</div>)}
    </div>
  );
}

/** Everybody, in a row: how much of theirs is the same as yours, before; how many points, once it's on, whoever has the most first. */
export function Crowd({ list, onTap, even }: { /** as wide as what's under each of them: they stand over columns of their own */ even?: boolean; list: { f: Friend; top: string | number; under: string; you?: boolean }[]; onTap?: (f: Friend) => void }) {
  const box = useRef<HTMLDivElement>(null), at = useRef<Record<string, number>>({}), key = list.map((x) => x.f.id).join(), many = list.length;
  useLayoutEffect(() => {
    for (const el of box.current?.querySelectorAll<HTMLElement>("[data-who]") ?? []) {
      const id = el.dataset.who!, x = el.offsetLeft, old = at.current[id];
      if (old !== undefined && old !== x) el.animate([{ transform: `translateX(${old - x}px)` }, { transform: "none" }], { duration: 560, easing: "cubic-bezier(.16,1,.3,1)" });
      at.current[id] = x;
    }
  }, [key]);
  return (
    <div ref={box} className={`bal-swipe flex overflow-x-auto pt-0.5 ${even && many < 7 ? "gap-0.5 px-2 min-[400px]:gap-1 min-[400px]:px-3" : many === 6 ? "gap-0.5 px-2 min-[400px]:gap-1 min-[400px]:px-3" : "gap-1 px-3"}`}>
      {list.map((x) => {
        const inside = (
          <>
            <span className="flex items-center gap-1 pl-0.5 min-[400px]:gap-[5px]"><Face f={x.f} size={many > 5 ? 28 : 34} /><b className={`type-num ${many > 5 ? "text-num" : "text-num-lead"}`}>{x.top}</b></span>
            <span className={`type-small mt-1.5 block truncate font-semibold ${x.you ? "" : "text-[#c9d1e0]"}`}>{x.under}</span>
          </>
        );
        const cls = `relative text-left ${many > 6 ? "w-[62px] flex-none" : even || many === 6 ? "min-w-0 flex-1" : "min-w-[57px] max-w-[76px] flex-1"}`;
        return x.you || !onTap ? <span key={x.f.id} data-who={x.f.id} className={cls}>{inside}</span> : <button key={x.f.id} type="button" data-who={x.f.id} onClick={() => onTap(x.f)} className={`nd-press ${cls}`}>{inside}</button>;
      })}
    </div>
  );
}
