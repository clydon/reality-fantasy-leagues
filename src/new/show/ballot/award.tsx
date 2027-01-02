"use client";

// One award, as a card. Nothing picked: everybody up for it, as large as they go. Touched: that one fills the screen, and it's your pick; everybody's faces stand on who they picked.
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { ChevronRight, LayoutGrid, Play } from "lucide-react";
import { useApp } from "./app";
import { listed, nomineeOf, pickedBy, playWord, possessive, votedOn, weighed, type Award, type Friend, type Nominee } from "./model";
import { Close, Face, FitLine, Going, Lettering, Press, Thumb, Worth } from "./parts";
import { ahead, bigOf, cardsOf, lineUpOf, sized, useLarge, useMark, useTint } from "./pictures";
import { Everybody, More, Playing } from "./sheets";

/* eslint-disable @next/next/no-img-element -- TMDB's and Apple's pictures, in the sizes they come in */
const SCRIM = "linear-gradient(180deg,rgba(6,9,14,0) 38%,rgba(6,9,14,.55) 66%,rgba(6,9,14,.94) 100%)";

type Common = { type: "button"; onClick: (e: MouseEvent) => void; "aria-label": string; "data-nominee": string; style: CSSProperties };
type Top = (n: Nominee, at: "face" | "band" | "box") => ReactNode;

/** One film across the whole width: its picture, out of its own colour. */
function Band({ n, many, common, top, pays }: { n: Nominee; many: number; common: Common; top?: Top; pays: boolean }) {
  const tint = useTint(n), still = n.kind === "cover" ? null : sized(n.still, "w780"), cover = n.kind === "cover" || n.kind === "song" ? n.picture : null;
  const lettered = !!still && n.kind === "work";
  return (
    <button {...common} className="bal-tile relative flex min-h-0 flex-1 items-stretch overflow-hidden text-left">
      {still ? (
        <>
          <img src={still} alt="" draggable={false} className="absolute inset-y-0 right-0 h-full w-[82%] object-cover" style={{ objectPosition: "50% 28%" }} />
          <i aria-hidden className="absolute inset-0" style={{ background: `linear-gradient(90deg,${tint} 16%,color-mix(in srgb,${tint} 72%,transparent) 42%,transparent 78%)` }} />
          <i aria-hidden className="absolute inset-0 bg-[linear-gradient(90deg,rgba(6,9,14,.5),rgba(6,9,14,.2)_55%,transparent)]" />
        </>
      ) : <i aria-hidden className="absolute inset-0" style={{ background: `linear-gradient(100deg,${tint},var(--card))` }} />}
      {cover && <span className="relative aspect-square h-full flex-none overflow-hidden"><img src={cover} alt="" draggable={false} className="absolute inset-0 size-full object-cover" /></span>}
      <span className={`relative flex min-w-0 flex-1 flex-col justify-center gap-1.5 pl-3.5 ${pays ? "pr-[88px]" : "pr-3.5"}`}>
        {lettered ? (
          <>
            <Lettering n={n} w={172} h={many > 5 ? 36 : 44} left />
            {n.line && n.line.length <= (many > 5 ? 76 : 104) && <span className="type-small max-w-[212px] font-medium leading-[1.22] [text-shadow:0_1px_6px_rgba(0,0,0,.8)]">{n.line}</span>}
          </>
        ) : (
          <>
            <b className="type-caption block"><FitLine two="first" least={15} leading={0.95} className="name-gap" sizes={[30, 27, 24, 21, 18]}>{n.name}</FitLine></b>
            <span className="type-small leading-[1.25] text-[#dfe5f0]">{n.kind === "song" ? (n.sings ?? n.for) : (n.who || n.line)}</span>
          </>
        )}
      </span>
      {top?.(n, "band") ?? (pays && <Worth n={n} className="absolute right-3 top-1/2 -translate-y-1/2 items-end" />)}
    </button>
  );
}
/** One of eight or more films: its lettering at the foot of its own picture. */
function Box({ n, common, top, pays }: { n: Nominee; common: Common; top?: Top; pays: boolean }) {
  const { tall } = useMark(n);
  return (
    <button {...common} className="bal-tile relative block min-h-0 overflow-hidden text-left">
      <Thumb n={n} still named={false} className="absolute inset-0" />
      <i aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,rgba(6,9,14,.42),rgba(6,9,14,.06)_34%,rgba(6,9,14,.2)_48%,rgba(6,9,14,.86))]" />
      {top?.(n, "box") ?? (pays && <Worth n={n} small className="absolute left-2.5 top-2.5" />)}
      <span className="absolute bottom-2.5 left-2.5 right-2 block"><Lettering n={n} w={150} h={tall ? 56 : 42} left /></span>
    </button>
  );
}

/** Everybody up for it: faces in two rows, films across the whole width, covers as they are. */
export const LineUp = memo(function LineUp({ a, pays, onTap, top }: { a: Award; /** each says what it's worth */ pays: boolean; onTap: (n: Nominee, at: DOMRect) => void; top?: Top }) {
  const ns = a.nominees, many = ns.length;
  const tap = (n: Nominee) => (e: MouseEvent) => onTap(n, e.currentTarget.getBoundingClientRect());
  const common = (n: Nominee, i: number): Common => ({ type: "button", onClick: tap(n), "aria-label": [n.name, n.kind === "person" && n.for].filter(Boolean).join(", "), "data-nominee": n.key, style: { animationDelay: `${i * 45}ms` } });
  if (ns.every((n) => n.kind === "person")) {
    const up = many <= 6 ? 3 : Math.ceil(many / 2);
    const rows = [ns.slice(0, up), ns.slice(up)].filter((r) => r.length);
    return (
      <div className="flex h-full flex-col gap-[3px]">
        {rows.map((row, r) => (
          <div key={r} className="flex min-h-0 flex-1 gap-[3px]">
            {row.map((n, i) => (
              <button key={n.key} {...common(n, r * up + i)} className="bal-tile relative min-w-0 flex-1 overflow-hidden text-left">
                <Thumb n={n} named={false} className="absolute inset-0" />
                <i aria-hidden className="absolute inset-0" style={{ background: SCRIM }} />
                {top?.(n, "face") ?? (pays && <Worth n={n} className="absolute left-2.5 top-2.5" />)}
                <span className="absolute inset-x-2.5 bottom-2.5 block">
                  <b className="type-caption block"><FitLine two="first" least={10} leading={0.94} className="name-gap" sizes={row.length > 3 ? [18, 16, 15] : n.picture ? [23, 21, 19, 17] : [34, 30, 26, 22, 19]}>{n.name}</FitLine></b>
                  <span className="type-small mt-1 block font-medium leading-[1.2] text-[#dfe5f0]">{n.line ? <>from {n.line}</> : n.for}</span>
                </span>
              </button>
            ))}
          </div>
        ))}
      </div>
    );
  }
  if (many > 6)
    return ns.some((n) => n.kind === "cover") ? (
      <div className="grid h-full grid-cols-3 content-start items-start gap-x-[3px] gap-y-2 overflow-y-auto">
        {ns.map((n, i) => (
          <button key={n.key} {...common(n, i)} className="bal-tile block text-left">
            <span className="relative block aspect-square w-full overflow-hidden"><Thumb n={n} className="absolute inset-0" />{top?.(n, "face") ?? (pays && <Worth n={n} small className="absolute left-2 top-2" />)}</span>
            <b className="type-caption mx-1.5 mt-1.5 block h-[17px]"><FitLine sizes={[17, 16, 15, 14, 13, 12, 11]}>{n.name}</FitLine></b>
            <span className="mx-1.5 block h-[16px] text-muted-foreground"><FitLine sizes={[12.5, 12, 11.5, 11]}>{n.who || " "}</FitLine></span>
          </button>
        ))}
      </div>
    ) : (
      <div className="grid h-full auto-rows-fr grid-cols-2 gap-[3px]">{ns.map((n, i) => <Box key={n.key} n={n} common={common(n, i)} top={top} pays={pays} />)}</div>
    );
  return <div className="flex h-full flex-col gap-[3px]">{ns.map((n, i) => <Band key={n.key} n={n} many={many} common={common(n, i)} top={top} pays={pays} />)}</div>;
});

/** One of them, filling whatever it's in. */
export function Art({ n, drift = true, low, named = true }: { n: Nominee; drift?: boolean; /** where there's no picture its name stands for one, unless it's said under it */ named?: boolean; /** something's in the corner: where its name stands for a picture, it's under that */ low?: boolean }) {
  const tint = useTint(n), large = useLarge(n), move = drift ? "bal-drift" : "";
  const still = sized(n.still, "w780"), big = bigOf(n);
  if (n.kind === "person" && big && large)
    return (
      <span className="absolute inset-0 block overflow-hidden bg-[#10151f]">
        <span className={`absolute inset-x-0 -top-3 block aspect-[2/3] w-full overflow-hidden ${move}`}>
          <img src={sized(n.picture, "w342")!} alt="" draggable={false} decoding="sync" className="absolute inset-0 size-full object-cover object-top" />
          <img src={big} alt="" draggable={false} decoding="async" className="absolute inset-0 size-full object-cover object-top" />
        </span>
      </span>
    );
  if (n.kind === "person")
    return (
      <span className="absolute inset-0 block overflow-hidden" style={{ background: tint }}>
        {still && <img src={still} alt="" draggable={false} className={`absolute inset-x-0 top-0 h-[74%] w-full object-cover ${move}`} style={{ objectPosition: big ? "50% 30%" : "70% 30%", opacity: big ? 0.5 : 0.9 }} />}
        <i aria-hidden className="absolute inset-0" style={{ background: `linear-gradient(180deg,rgba(6,9,14,.25),transparent 30%,color-mix(in srgb,${tint} 60%,#0b0e15) 76%)` }} />
        {big && <span className="absolute left-4 top-[66px] block h-[262px] w-[192px] overflow-hidden shadow-[0_18px_40px_rgba(0,0,0,.55)] [clip-path:polygon(16px_0,100%_0,calc(100%_-_16px)_100%,0_100%)]"><img src={big} alt="" draggable={false} className="size-full object-cover" style={{ objectPosition: "50% 10%" }} /></span>}
      </span>
    );
  if (n.kind === "cover" && n.picture)
    return (
      <span className="absolute inset-0 block overflow-hidden bg-[#10151f]">
        <img src={n.picture} alt="" draggable={false} className="absolute -inset-10 size-[calc(100%+80px)] max-w-none object-cover opacity-50 blur-2xl" />
        <span className="absolute inset-x-0 top-0 block aspect-square overflow-hidden"><img src={n.picture} alt="" draggable={false} className={`size-full object-cover ${move}`} /></span>
      </span>
    );
  return (
    <span className="absolute inset-0 block overflow-hidden" style={{ background: `linear-gradient(180deg,${tint},color-mix(in srgb,${tint} 40%,#0b0e15) 80%)` }}>
      {still ? (
        <span className="absolute inset-x-0 top-0 block h-[62%] overflow-hidden [mask-image:linear-gradient(180deg,#000_62%,transparent)]"><img src={still} alt="" draggable={false} className={`size-full object-cover ${move}`} style={{ objectPosition: "50% 30%" }} /></span>
      ) : n.kind === "work" && named && <b className={`type-title absolute inset-x-4 bottom-[38%] ${low ? "top-[150px]" : "top-[96px]"}`}><FitLine two="first" tall least={28} leading={0.86} sizes={[96, 84, 72, 62, 52, 44, 38, 33, 30]}>{n.name}</FitLine></b>}
    </span>
  );
}

/** Who they are: the name, for what, and what you'd know them from. */
export function About({ n, known = true }: { n: Nominee; known?: boolean }) {
  const film = n.kind === "work", bare = film && !n.still;
  const seen = n.cast.filter((c) => c.picture); // somebody with no picture is never a blank circle
  const for_ = <b className="font-bold">{n.for}</b>;
  const line = n.kind === "person" ? (n.for ? (n.as ? <>{n.as} in {for_}</> : <>For {for_}</>) : n.who) : n.kind === "song" || (n.kind === "cover" && n.for) ? <>{(n.sings || n.who) && <span className="block">Sung by {n.sings ?? n.who}</span>}{n.for && <>For {for_}</>}</> : film ? n.line : n.who;
  return (
    <div>
      {film && !bare ? <div className="pb-1"><Lettering n={n} w={286} h={92} left /></div> : !bare && <h2 className="type-title"><FitLine two least={30} leading={0.86} sizes={[60, 56, 52, 48, 45, 42]}>{n.name}</FitLine></h2>}
      {line && <p className={`mt-2 [text-shadow:0_1px_8px_rgba(0,0,0,.6)] ${film ? "type-head font-semibold leading-[1.3]" : "type-body leading-[1.3]"}`}>{line}</p>}
      {known && n.kind === "person" && !!n.known.length && (
        <div className="mt-3.5 flex gap-2" role="group" aria-label="Known for">
          {n.known.map((k) => (
            <span key={k.name} className="flex min-w-0 flex-1 items-center gap-1.5">
              {k.picture && <img src={sized(k.picture, "w92")!} alt="" draggable={false} className="h-[56px] w-[37px] flex-none rounded-[2px] object-cover" />}
              <span className="min-w-0 flex-1 font-semibold"><FitLine two="first" sizes={[13, 12, 11]} least={10} leading={1.18}>{k.name}</FitLine></span>
            </span>
          ))}
        </div>
      )}
      {known && film && !!n.cast.length && (seen.length ? (
        <div className="mt-3.5 flex gap-3">
          {seen.map((who) => (
            <span key={who.name} className="min-w-0 flex-1">
              <img src={sized(who.picture, "w185")!} alt="" draggable={false} className="size-[50px] rounded-full object-cover object-top" />
              <span className="mt-1.5 block font-semibold"><FitLine two="first" least={8} leading={1.15} sizes={[13, 12, 11, 10]}>{who.name}</FitLine></span>
            </span>
          ))}
        </div>
      ) : <p className="type-sub mt-1.5 text-[#c9d1e0]">With {listed(n.cast.slice(0, 3).map((who) => who.name))}</p>)}
      {known && film && !n.cast.length && n.who && <p className="type-sub mt-1.5 text-[#c9d1e0]">{n.who}</p>}
    </div>
  );
}

/** Everybody up for it again, small, along the foot, with whoever picked them standing on top. */
export const Strip = memo(function Strip({ a, on, onTap, who, land, right }: { a: Award; on?: string; onTap: (n: Nominee) => void; who: (n: Nominee) => Friend[]; land?: boolean; right?: string[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const many = a.nominees.length > 6;
  useLayoutEffect(() => { const el = ref.current?.querySelector<HTMLElement>("[data-on]"); if (el && ref.current) ref.current.scrollTo({ left: el.offsetLeft - 140, behavior: land ? "instant" : "smooth" }); }, [on, land]);
  return (
    <div ref={ref} className={`flex gap-[3px] pt-[34px] ${many ? "bal-swipe overflow-x-auto" : ""}`}>
      {a.nominees.map((n, i) => {
        const mine = n.key === on, here = who(n);
        const seen = here.slice(0, here.length > 3 ? 2 : 3);
        return (
          <button key={n.key} type="button" data-on={mine || undefined} data-nominee={n.key} aria-pressed={mine} aria-label={n.name} onClick={() => onTap(n)} className={`relative h-[92px] text-left ${many ? "w-[76px] flex-none" : "min-w-0 flex-1"} ${land ? "bal-rise" : ""}`} style={{ animationDelay: `${160 + i * 40}ms` }}>
            <span className={`absolute inset-0 transition-transform duration-200 ${mine ? "-translate-y-[5px]" : ""}`}>
              <span className="absolute inset-0 block overflow-hidden">
                <Thumb n={n} still={n.kind === "work" || n.kind === "song"} named={false} size="w185" className="absolute inset-0" />
                <i aria-hidden className="absolute inset-0" style={{ background: mine ? "linear-gradient(180deg,transparent 30%,rgba(6,9,14,.9))" : "linear-gradient(180deg,rgba(6,9,14,.25),rgba(6,9,14,.35) 30%,rgba(6,9,14,.95))" }} />
                {mine && <i aria-hidden className="absolute inset-0 shadow-[inset_0_0_0_2.5px_var(--foreground)]" />}
                {right && <i aria-hidden className="absolute inset-x-0 top-0 h-[4px]" style={{ background: right.includes(n.key) ? "var(--good)" : "transparent" }} />}
              </span>
              <b className="type-caption absolute inset-x-1.5 bottom-1.5 block"><FitLine two="first" least={10} leading={0.96} className="name-gap" sizes={[14, 13, 12, 11]}>{n.name}</FitLine></b>
              <span className="absolute inset-x-0 bottom-full z-10 flex translate-y-[9px] justify-center">
                {seen.map((f, k) => <span key={f.id} className="bal-land flex" style={{ animationDelay: `${(land ? 420 : 60) + (i + k) * 70}ms`, marginLeft: k ? -9 : 0, zIndex: 5 - k }}><Face f={f} size={27} /></span>)}
                {here.length > seen.length && <span className="bal-land type-num z-10 -ml-2 grid h-[27px] min-w-[27px] place-items-center rounded-[3px] bg-[#2f3a52] px-1 text-row shadow-[0_0_0_2px_var(--background)]" style={{ animationDelay: `${(land ? 420 : 60) + (i + 3) * 70}ms` }}>+{here.length - seen.length}</span>}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
});

/** The large one: another touched comes in over it along a slant, from the side it stands on. Only transforms move. */
export function Large({ n, dir, children }: { n: string; dir: number; children: (id: string) => ReactNode }) {
  const [pile, setPile] = useState([{ id: n, k: 0, dir: 0 }]);
  const top = pile[pile.length - 1];
  if (top.id !== n) setPile([top, { id: n, k: top.k + 1, dir }]);
  return (
    <>
      {pile.map((x) => (
        <span key={x.k} className={`absolute inset-0 block overflow-hidden ${x.dir > 0 ? "bal-wipe-r" : x.dir < 0 ? "bal-wipe-l" : ""}`}>
          <span className={`absolute inset-0 block ${x.dir > 0 ? "bal-unwipe-r" : x.dir < 0 ? "bal-unwipe-l" : ""}`}>{children(x.id)}</span>
        </span>
      ))}
    </>
  );
}

const withYou = (who: Friend[], others: number) => (!others ? "You\u2019re first" : !who.length ? "Only you" : who.length === 1 ? `${who[0].name}\u2019s with you` : who.length === 2 ? `${listed(who.map((f) => f.name))} are with you` : `${who.length} are with you`);

/** The five slanted pieces at the very top, while it's the first five. */
function Five({ of, at }: { of: Award[]; at: string }) {
  return <div className="flex gap-1 px-4" aria-hidden>{of.map((a) => <i key={a.key} className={`h-[4px] flex-1 -skew-x-[24deg] bg-foreground ${a.pick ? "" : a.key === at ? "opacity-50" : "opacity-20"}`} />)}</div>;
}

/** What somebody touched is on the screen before anything's said about it: this is the same value, once that's been painted. */
function useAfter<T>(now: T): T {
  const [then, setThen] = useState(now);
  useEffect(() => {
    if (then === now) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    const r = requestAnimationFrame(() => { t = setTimeout(() => setThen(now)); });
    return () => { cancelAnimationFrame(r); clearTimeout(t); };
  }, [now, then]);
  return then;
}

export function AwardCard({ a }: { a: Award }) {
  const { b, pick, go, leave, shut, holder } = useApp();
  const mine = nomineeOf(a, a.pick), after = useAfter(mine?.key), shown = nomineeOf(a, after), last = nomineeOf(a, useAfter(after));
  const [from, setFrom] = useState<{ x: number; y: number; k: number } | null>(null);
  const [dir, setDir] = useState(0);
  const [sweep, setSweep] = useState<{ to: string; name: string; what: string } | null>(null);
  const [landed, setLanded] = useState(!!mine), [gone, setGone] = useState(!!mine);
  const [sheet, setSheet] = useState<"play" | "more" | "everybody" | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const pays = weighed(b, a), firsts = a.first, i = b.awards.indexOf(a);
  const open = (x: Award) => !x.pick && !shut(x);
  const next = b.awards.slice(i + 1).find(open) ?? null;
  const rest = a.key === b.first[b.first.length - 1]?.key && b.first.every((x) => x.pick);
  const voted = votedOn(b, a);

  // The first one ever says what to do. After that, what the award's for, where that isn't plain; and where long shots pay more, when nobody can call it.
  const start = !Object.keys(b.mine).length;
  const odds = !b.page.longShots ? null : a.flat ? "A point each." : a.nominees.some((n) => n.favorite) ? null : "Wide open: no clear favorite.";
  const under = start ? (pays ? "Tap who you think wins. The number\u2019s what you score." : "Tap who you think wins.") : a.about || odds ? <>{a.about}{odds && <b className="font-bold text-foreground">{a.about ? `${/[.!?]$/.test(a.about) ? "" : "."} ` : ""}{odds}</b>}</> : null;

  // Everything a tap here can ask for is had before it's asked for, and then the next award's. (When the card comes up, never under a tap.)
  const want = useRef<() => void>(() => {});
  useLayoutEffect(() => { want.current = () => { const soon = b.awards.slice(i + 1).filter((x) => !x.pick).slice(0, 2); ahead(lineUpOf(a), cardsOf(a), ...soon.flatMap((x) => [lineUpOf(x), cardsOf(x)])); }; });
  useEffect(() => { const t = setTimeout(() => want.current(), 30); return () => clearTimeout(t); }, [a.key]);
  // And the card itself is made and drawn once, far too faint to see, while you're still looking at who's up for it: the first of a kind takes a quarter longer than the next.
  const [tried, setTried] = useState<string | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setTried(a.key), 450), u = setTimeout(() => setTried(null), 600);
    return () => { clearTimeout(t); clearTimeout(u); };
  }, [a.key]);
  const like = tried === a.key && !mine ? a.nominees[a.nominees.length - 1] : undefined;

  const choose = (n: Nominee, r?: DOMRect) => {
    const at = box.current?.getBoundingClientRect();
    if (!mine && r && at) {
      const k = r.height / (at.height - 72);
      setFrom({ x: r.left - at.left + r.width / 2 - at.width / 2, y: r.top - at.top, k });
      setLanded(false);
      setTimeout(() => setLanded(true), 1500);
      setGone(false);
      setTimeout(() => setGone(true), 560);
    } else if (mine) setDir(a.nominees.findIndex((x) => x.key === n.key) > a.nominees.findIndex((x) => x.key === mine.key) ? 1 : -1);
    if (mine?.key !== n.key) pick(a.key, n.key);
  };
  // (Who's up for it isn't drawn again under a tap: what the tap asked for is all there is to do.)
  const now = useRef(choose);
  useLayoutEffect(() => { now.current = choose; });
  const first = useCallback((n: Nominee, r: DOMRect) => now.current(n, r), []);
  const other = useCallback((n: Nominee) => now.current(n), []);
  const on = () => {
    if (sweep) return;
    if (rest) return go(holder ? "handed" : "youre-in");
    if (!next) return go(holder ? "handed" : "your-ballot");
    setSweep({ to: next.key, name: next.called, what: next.about });
    setTimeout(() => { setFrom(null); setDir(0); setLanded(false); go("pick", next.key); }, 330);
    setTimeout(() => setSweep(null), 900);
  };
  // (Another award: one you've picked already is simply there.)
  const [was, setWas] = useState(a.key);
  if (was !== a.key) { setWas(a.key); setLanded(!!a.pick); setGone(!!a.pick); setSheet(null); }

  // (Each of these is drawn when it has something new to show, not with the tap that leads to it.)
  const grows = !!from && !landed;
  const about = useMemo(() => shown && <div key={shown.key} className="bal-in"><About n={shown} /></div>, [shown]);
  const who = useCallback((n: Nominee) => pickedBy(b, a, n.key), [b, a]);
  const strip = last && <Strip a={a} on={last.key} onTap={other} who={who} land={grows} />;
  const shadow = "[text-shadow:0_1px_8px_rgba(0,0,0,.7)]";
  const head = (
    <div className="relative z-20 flex h-[46px] items-center justify-between pl-1.5 pr-1.5">
      <Close onClick={leave} label={holder ? "Hand it back" : "Leave your ballot"} />
      {mine && <b className={`type-bar-title min-w-0 flex-1 pl-1 ${shadow}`}><FitLine two sizes={[18, 17, 16]} least={13} leading={0.98}>{a.called}</FitLine></b>}
      <button type="button" onClick={() => go("your-ballot")} className={`nd-press type-button flex h-11 items-center gap-2 rounded-[3px] px-2.5 ${shadow}`}><LayoutGrid className="size-5" aria-hidden />{holder ? `${possessive(holder.name)} ballot` : "Your ballot"}</button>
    </div>
  );
  const bar = firsts ? <Five of={b.first} at={a.key} /> : <div className="h-[4px]" />;
  // (Never three lines: a long name starts smaller.)
  const sizesOf = (name: string) => [50, 46, 42, 38, 34, 30].filter((s) => s <= (name.length > 32 ? 38 : name.length > 20 ? 42 : 50));
  // (Put away once the picture's over it, and not with the tap: that alone is a hundred things to style again.)
  const away = !!mine && (gone || !from);
  const soFar = Object.keys(b.mine).length;
  return (
    <main ref={box} data-at={`award-${mine ? "picked" : "open"}`} data-award={a.key} className="bal-page relative mx-auto flex max-w-[480px] flex-col overflow-hidden bg-background">
      {/* Nobody picked: who's up for it. */}
      <div className="absolute inset-0 flex flex-col" aria-hidden={away} inert={away} style={{ visibility: away ? "hidden" : undefined }}>
        <div className="flex-none pt-2">
          {bar}
          {head}
          <div className="px-4 pb-3">
            <h1 className="type-title"><FitLine sizes={sizesOf(a.called)} two least={26}>{a.called}</FitLine></h1>
            {under && <p className="type-row mt-1.5 font-normal leading-[1.25] text-[#c9d1e0] [text-wrap:balance]">{under}</p>}
          </div>
        </div>
        <div key={a.key} className="min-h-0 flex-1"><LineUp a={a} pays={pays} onTap={first} /></div>
        <div className="flex h-[68px] flex-none items-center justify-between pl-4 pr-2">
          <span className="type-sub text-[#c9d1e0]">{!b.others.length ? (soFar ? `${soFar} of ${b.awards.length} picked` : "") : !voted ? "Nobody else has picked this yet" : voted === b.others.length ? (voted === 1 ? `${b.others[0].name} has picked` : "Everybody else has picked") : `${voted} of ${b.others.length} others have picked`}</span>
          <Press tone="plain" className="text-[#c9d1e0]" onClick={on}>Skip</Press>
        </div>
      </div>

      {like && <div inert aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden opacity-[0.01] [contain:strict]"><Art n={like} />{pays && <Worth n={like} big />}<About n={like} /><Strip a={a} on={like.key} onTap={other} who={who} /></div>}
      {/* Picked: the one you touched. */}
      {mine && (
        <div key={a.key} className="absolute inset-0 flex flex-col" data-picked>
          <div className={`absolute inset-x-0 bottom-[72px] top-0 overflow-hidden ${grows ? "bal-grow" : ""}`} style={from ? ({ "--x": `${from.x}px`, "--y": `${from.y}px`, "--k": from.k } as CSSProperties) : undefined}>
            <Large n={mine.key} dir={dir}>{(key) => <Art n={nomineeOf(a, key)!} />}</Large>
            <i aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(6,9,14,.72),rgba(6,9,14,.1)_15%,transparent_30%,rgba(6,9,14,.2)_48%,rgba(6,9,14,.82)_68%,#0b0e15_86%)]" />
          </div>
          <div className="relative z-10 flex-none pt-2">{bar}{head}</div>
          <div className={`relative z-10 flex min-h-0 flex-1 flex-col justify-end px-4 ${grows ? "bal-after" : ""}`}>
            {pays && <Worth key={`w${mine.key}`} n={mine} big className="bal-stamp absolute right-4 top-3 items-end" />}
            {about}
            <div className="mt-4 flex gap-2">
              {mine.play && <Press onClick={() => setSheet("play")} className="flex-1 backdrop-blur-md"><Play className="size-[18px] fill-current" aria-hidden />{playWord(mine)}</Press>}
              <Press onClick={() => setSheet("more")} className="flex-1 backdrop-blur-md">More</Press>
            </div>
          </div>
          <div className="relative z-10 h-[126px] flex-none">{strip}</div>
          <div className="relative z-10 flex h-[72px] flex-none items-center justify-between gap-3 bg-background px-4">
            {b.others.length && a.on ? (
              <button type="button" onClick={() => setSheet("everybody")} className="nd-press flex min-h-12 min-w-0 items-center gap-1 text-left">
                <span key={mine.key} className="bal-in type-row flex items-center gap-1 leading-[1.2]" style={{ animationDelay: grows ? "620ms" : "160ms" }}>{withYou(who(mine), votedOn(b, a))}<ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden /></span>
              </button>
            ) : <span className="type-row text-[#c9d1e0]">{b.others.length ? "" : `${soFar} of ${b.awards.length} picked`}</span>}
            <Going onClick={on} className="w-[164px] flex-none" line={!rest && next ? next.short : null}>{rest || !next ? "Done" : "Next"}</Going>
          </div>
        </div>
      )}

      {sweep && (
        <div className="pointer-events-none absolute inset-0 z-40 overflow-hidden" aria-hidden>
          <div className="bal-sweep absolute -inset-x-[30%] inset-y-0 -skew-x-[12deg] bg-[#1b2335] shadow-[-14px_0_0_var(--foreground)]" />
          <div className="bal-sweep-name absolute inset-x-0 top-[58px] px-4"><span className="type-title block"><FitLine sizes={sizesOf(sweep.name)} two least={26}>{sweep.name}</FitLine></span>{sweep.what && <p className="type-row mt-1.5 font-normal leading-[1.25] text-[#c9d1e0]">{sweep.what}</p>}</div>
        </div>
      )}
      {mine?.play && <Playing n={mine} open={sheet === "play"} onClose={() => setSheet(null)} />}
      {mine && <More a={a} n={mine} open={sheet === "more"} onOpenChange={(o) => setSheet(o ? "more" : null)} onPlay={() => setSheet("play")} />}
      {mine && <Everybody a={a} open={sheet === "everybody"} onOpenChange={(o) => setSheet(o ? "everybody" : null)} />}
    </main>
  );
}
