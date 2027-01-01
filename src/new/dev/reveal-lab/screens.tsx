"use client";

// The reveal after who went home (docs/design-round/reveal-and-bets-spec.md): the list of your games, each one's card, your guesses in one place, and the end.
import { Check, ChevronLeft, ChevronRight, Plus, Send } from "lucide-react";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Btn } from "../../ui/parts";
import { Avatar } from "../../ui/bars";
import { FitLine, FitName } from "../../ui/fit-line";
import { Face } from "../../show/parts";
import { Detail, Headline, Kicker, Moved, Picture, RoomH, Squares } from "./parts";
import { th, type Card, type Guess, type Night } from "./model";

/** The picture takes the room there is on this phone, between the words over it and the line under it: as tall as it can be, never past its foot. */
function Room({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const inside = useRef<HTMLDivElement>(null);
  const [h, setH] = useState(300);
  useLayoutEffect(() => {
    const fit = () => {
      const [b, i] = [box.current, inside.current];
      if (!b || !i) return;
      b.style.setProperty("--rv-h", "200px");
      const room = Math.max(150, Math.min(410, 200 + b.clientHeight - i.offsetHeight));
      b.style.setProperty("--rv-h", `${room}px`);
      setH(room);
    };
    fit();
    void document.fonts?.ready.then(fit);
    addEventListener("resize", fit);
    return () => removeEventListener("resize", fit);
  }, []);
  return <div ref={box} className="mt-3 flex min-h-0 flex-1 flex-col justify-end"><div ref={inside}><RoomH.Provider value={h}>{children}</RoomH.Provider></div></div>;
}

function Top({ back, onBack, right, onRight, at, of }: { back?: string; onBack?: () => void; right?: string; onRight?: () => void; at?: number; of?: number }) {
  return (
    <>
      <div className="flex h-12 flex-none items-center justify-between px-2">
        {back ? (
          <button type="button" data-back onClick={onBack} className="nd-press flex h-11 items-center gap-0.5 pl-1 pr-3 text-row font-bold"><ChevronLeft className="size-5" aria-hidden />{back}</button>
        ) : <span />}
        {right ? <button type="button" data-skip onClick={onRight} className="nd-press h-11 px-2.5 text-row font-bold">{right}</button> : <span />}
      </div>
      {of ? (
        <span className="mx-4 flex flex-none gap-1" role="img" aria-label={`${at} of ${of}`}>
          {Array.from({ length: of }, (_, i) => <i key={i} className={`h-[3px] flex-1 ${i < (at ?? 0) ? "bg-foreground" : "bg-secondary"}`} />)}
        </span>
      ) : null}
    </>
  );
}

/** One game's card: what happened to you, everybody on one picture, where that leaves things, and what's next. */
export function CardPage({ card, episode, next, at, of, open = null, onNext, onList, onSkip }: { card: Card; episode: string; next: string | null; at: number; of: number; open?: string | null; onNext?: () => void; onList?: () => void; onSkip?: () => void }) {
  const [picked, setPicked] = useState(open);
  return (
    <div className="relative flex h-dvh flex-col overflow-hidden bg-background" data-card={card.id}>
      <Top back="All games" onBack={onList} right="Skip" onRight={onSkip} at={at} of={of} />
      <div className="flex min-h-0 flex-1 flex-col px-4 pt-4">
        <Kicker card={card} episode={episode} />
        <div className="mt-2.5"><Headline>{card.headline}</Headline></div>
        {card.secret && <p className="type-sub mt-2 text-muted-foreground">{card.secret}</p>}
        <Room><Picture card={card} picked={picked} onPick={(id) => setPicked(picked === id ? null : id)} /></Room>
        <p className="flex h-12 flex-none items-center justify-between gap-3" data-foot>
          <b className="type-row font-bold">{card.foot[0]}</b>
          {card.foot[1] && <span className="text-right text-row text-muted-foreground">{card.foot[1]}</span>}
        </p>
      </div>
      <div className="flex-none px-4 pb-4"><Btn wide data-next onClick={onNext}>{next ? `Next · ${next}` : "Back to all games"}</Btn></div>
      {picked && <Detail card={card} id={picked} onClose={() => setPicked(null)} />}
    </div>
  );
}

function Place({ now, was, big = false }: { now: number; was: number; big?: boolean }) {
  return (
    <span className="flex flex-none items-center gap-1.5">
      <Moved was={was} now={now} />
      <b className={`type-num ${big ? "text-num-lead" : "text-num"}`}>{th(now)}</b>
    </span>
  );
}

/** The list of your games, the night's home: the ones where something happened to you, large, then your guesses, then the rest. */
export function ListPage({ night, onOpen, onNext, onSkip }: { night: Night; onOpen?: (id: string, from: DOMRect) => void; onNext?: () => void; onSkip?: () => void }) {
  const news = night.cards.filter((c) => c.news);
  const rest = night.cards.filter((c) => !c.news);
  const open = (id: string) => (e: { currentTarget: HTMLElement }) => onOpen?.(id, e.currentTarget.getBoundingClientRect());
  return (
    <div className="flex h-dvh flex-col bg-background" data-list={night.n}>
      <Top right="Skip" onRight={onSkip} />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        <p className="type-kicker text-muted-foreground">{`${night.episode} · ${night.cards.length} games`}</p>
        <div className="mt-2.5"><Headline>{night.headline}</Headline></div>
        <div className="mt-4 grid gap-1.5">
          {news.map((c) => (
            <button key={c.id} type="button" data-row-of={c.id} onClick={open(c.id)} className="nd-press flex h-[60px] w-full items-stretch overflow-hidden rounded-[4px] bg-card text-left">
              <span className="relative w-[60px] flex-none overflow-hidden" style={{ clipPath: "polygon(0 0, 100% 0, calc(100% - 11px) 100%, 0 100%)" }}>
                {c.about?.squares ? <span className="absolute inset-y-0 left-2 grid w-[36px] content-center"><Squares size="small" {...c.about.squares} /></span> : <Face src={c.about?.photo ?? null} name={c.about?.name} className={`absolute inset-0 size-full ${c.about?.gone ? "opacity-60 grayscale" : ""}`} />}
              </span>
              <span className="flex min-w-0 flex-1 flex-col justify-center gap-1 px-2">
                <span className="text-detail leading-none text-muted-foreground">{c.game}</span>
                <b className="type-caption block italic [word-spacing:.12em]"><FitLine sizes={[22, 20, 18]}>{c.line}</FitLine></b>
              </span>
              <span className="flex flex-none items-center pr-3"><Place now={c.cols[0].who.place} was={c.cols[0].who.was} big /></span>
            </button>
          ))}
          {night.guesses.length > 0 && (
            <button type="button" data-row-of="guesses" onClick={open("guesses")} className="nd-press flex h-[56px] w-full items-center justify-between rounded-[4px] bg-card px-3 text-left">
              <b className="type-head">Your guesses</b>
              <span className="flex items-center gap-1"><b className="type-num text-num">{`${right(night.guesses)} of ${told(night.guesses)}`}</b><span className="text-row text-muted-foreground">right</span><ChevronRight className="-mr-1 size-5 text-muted-foreground" aria-hidden /></span>
            </button>
          )}
        </div>
        {rest.length > 0 && (
          <>
            <h3 className="type-label mt-5 text-muted-foreground">No change</h3>
            <div className="mt-1 grid grid-cols-2 gap-x-5">
              {rest.map((c) => (
                <button key={c.id} type="button" data-row-of={c.id} onClick={open(c.id)} className="nd-press flex min-h-11 items-center justify-between gap-2 border-b border-border text-left">
                  <span className="min-w-0 text-row font-semibold leading-tight">{c.game}</span>
                  {c.cols[0].who.place ? <Place now={c.cols[0].who.place} was={c.cols[0].who.was} /> : <b className="type-num flex-none text-num">{c.cols[0].who.total}</b>}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
      <div className="flex-none px-4 pb-4 pt-1"><Btn wide data-next onClick={onNext}>{`Next · ${news[0]?.game ?? "Your guesses"}`}</Btn></div>
    </div>
  );
}
const right = (l: Guess[]) => l.flatMap((g) => g.said).filter((s) => s.state === "right").length;
const told = (l: Guess[]) => l.flatMap((g) => g.said).filter((s) => s.state !== "open").length;

/** A question, once: what it was, and beside it everything you said to it, wherever you said it. */
function GuessRow({ g }: { g: Guess }) {
  return (
    <li className="border-t border-border pb-3 pt-2.5">
      <p className="text-detail text-muted-foreground">{g.ask}</p>
      <div className="mt-1.5 grid grid-cols-[minmax(0,.82fr)_minmax(0,1.3fr)] gap-3">
        <span className="flex h-11 min-w-0 items-center gap-2">
          {g.was?.photo && <Face src={g.was.photo} name={g.was.name} className="size-11 flex-none rounded-[3px]" />}
          <b className="min-w-0 flex-1 text-body font-bold leading-tight"><FitName px={16} least={12}>{g.was?.name ?? "Still to come"}</FitName></b>
        </span>
        <span className="grid gap-1.5">
          {g.said.map((s) => {
            const ok = s.state === "right";
            return (
              <span key={s.from} className="flex h-11 min-w-0 items-center gap-2" data-guess={s.state}>
                {s.photo && (
                  <span className="relative flex-none">
                    <Face src={s.photo} name={s.name} className={`size-11 rounded-[3px] ${ok ? "" : "opacity-45 grayscale"}`} />
                    {ok && <Tick className="absolute -right-1 -top-1" />}
                  </span>
                )}
                {!s.photo && ok && <Tick className="" />}
                <span className="min-w-0 flex-1">
                  <b className={`block text-row leading-tight ${ok ? "" : "font-semibold text-muted-foreground"}`}><FitName px={15} least={12}>{s.name}</FitName></b>
                  <span className="block text-detail leading-tight text-muted-foreground">{s.from}</span>
                </span>
                <b className={`type-num flex-none text-num ${ok ? "" : "text-muted-foreground"}`}>{s.paid}</b>
              </span>
            );
          })}
        </span>
      </div>
    </li>
  );
}
const Tick = ({ className }: { className: string }) => <span className={`grid size-5 flex-none place-items-center bg-good text-good-foreground ${className}`}><Check className="size-3.5" strokeWidth={3.5} aria-label="Right" /></span>;

/** The end: what you can do from here. Watch is the one yellow button when there's an episode to watch; a move that's due comes first. Back is the quiet way
 *  out, in plain words, and a button only when there's nothing else to go on to. */
export function End({ name, watch, move, onBack }: { name: string; watch: string | null; move?: string | null; onBack?: () => void }) {
  const on = !!(watch || move);
  return (
    <div className="flex flex-none flex-col gap-2.5 bg-background px-4 pb-2 pt-3" data-end>
      {move && <Btn tone="must" wide>{move}</Btn>}
      {watch && <Btn tone={move ? "optional" : "must"} wide data-watch>{`Watch ${watch}`}</Btn>}
      <div className="grid grid-cols-2 gap-2.5">
        <Btn wide className="px-2" data-gif><Plus className="size-[18px] flex-none" aria-hidden />Your GIF</Btn>
        <Btn wide className="px-2"><Send className="size-[18px] flex-none" aria-hidden />Share</Btn>
      </div>
      {on ? <button type="button" data-leave onClick={onBack} className="nd-press -mt-1 h-11 text-row font-semibold text-muted-foreground">{`Back to ${name}`}</button> : <Btn wide data-leave className="mb-2" onClick={onBack}>{`Back to ${name}`}</Btn>}
    </div>
  );
}

/** Your guesses, all in one place, and the end under them. */
export function GuessesPage({ night, end, at, of, onList }: { night: Night; end: ReactNode; at: number; of: number; onList?: () => void }) {
  const counts = night.rightOf;
  return (
    <div className="flex h-dvh flex-col bg-background" data-guesses={night.n}>
      <Top back="All games" onBack={onList} at={at} of={of} />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-4">
        <p className="type-kicker text-muted-foreground">{`Your guesses · ${night.episode}`}</p>
        <div className="mt-2.5"><Headline>{`${right(night.guesses)} of ${told(night.guesses)} right`}</Headline></div>
        {counts.length > 1 && (
          // (One line however many there are: past what fits, yours stays put and the rest slide.)
          <div className="-mx-4 mt-3 overflow-x-auto overscroll-x-contain [scrollbar-width:none]" data-right-of>
            <p className="flex w-max gap-x-4 px-4 max-[375px]:gap-x-2.5">
              {counts.map((c, i) => (
                <span key={c.id} className={`flex flex-none items-center gap-1.5 ${i || counts.length < 7 ? "" : "sticky left-4 z-10 bg-background shadow-[8px_0_0_var(--background),-16px_0_0_var(--background)]"}`}><Avatar id={c.id} name={c.name} size={26} bot={c.bot} /><b className="type-num text-num">{c.n}</b></span>
              ))}
            </p>
          </div>
        )}
        <div className="mt-4 grid grid-cols-[minmax(0,.82fr)_minmax(0,1.3fr)] gap-3 pb-1.5 text-detail font-bold"><span>What happened</span><span>You said</span></div>
        <ul className="pb-2">{night.guesses.map((g) => <GuessRow key={g.ask} g={g} />)}</ul>
      </div>
      {end}
    </div>
  );
}

const EASE = "cubic-bezier(.16,1,.3,1)";
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The whole of it, moving: a row opens into its card where it stood, the next card comes in from the side, Back puts a card away into its row. A cut for a
 *  phone set to less motion. Its place is in the history entry, so a page loaded again opens where you were, and the first Back is the list. */
export function Reveal({ night, end }: { night: Night; end: ReactNode }) {
  const news = night.cards.filter((c) => c.news);
  const [at, setAt] = useState<string>(() => (typeof window === "undefined" ? "list" : ((history.state as { card?: string } | null)?.card ?? "list")));
  const [was, setWas] = useState<{ at: string; how: "open" | "on" | "back"; from?: DOMRect } | null>(null);
  const front = useRef<HTMLDivElement>(null);
  const behind = useRef<HTMLDivElement>(null);
  const go = (to: string, how: "open" | "on" | "back", from?: DOMRect) => {
    if (how === "open") history.pushState({ ...history.state, card: to }, "");
    else if (how === "on") (at === "list" ? history.pushState.bind(history) : history.replaceState.bind(history))({ ...history.state, card: to }, "");
    setWas(still() ? null : { at, how, from });
    setAt(to);
  };
  useLayoutEffect(() => {
    const pop = () => {
      const to = (history.state as { card?: string } | null)?.card ?? "list";
      setWas(still() ? null : { at, how: "back" });
      setAt(to);
    };
    addEventListener("popstate", pop);
    return () => removeEventListener("popstate", pop);
  }, [at]);
  useLayoutEffect(() => {
    if (!was || !front.current) return;
    const done = () => setWas(null);
    const W = innerWidth, VH = innerHeight;
    const rect = (r: DOMRect) => `inset(${r.top}px ${W - r.right}px ${VH - r.bottom}px ${r.left}px round 4px)`;
    if (was.how === "open" || was.how === "back") {
      const moving = was.how === "open" ? front.current : behind.current;
      const list = was.how === "open" ? behind.current : front.current;
      const r = was.from ?? list?.querySelector(`[data-row-of="${was.how === "open" ? at : was.at}"]`)?.getBoundingClientRect();
      if (!moving || !r) return done();
      const shut = { clipPath: rect(r), opacity: 1 }, wide = { clipPath: "inset(0 0 0 0 round 0)", opacity: 1 };
      const a = moving.animate(was.how === "open" ? [shut, wide] : [wide, { ...shut, opacity: 1, offset: 0.86 }, { ...shut, opacity: 0 }], { duration: was.how === "open" ? 420 : 300, easing: EASE, fill: "both" });
      a.finished.then(done, () => {});
      return () => a.cancel();
    }
    const a = front.current.animate([{ transform: "translateX(100%)" }, { transform: "none" }], { duration: 360, easing: EASE, fill: "both" });
    behind.current?.animate([{ transform: "none" }, { transform: "translateX(-28%)" }], { duration: 360, easing: EASE, fill: "both" });
    a.finished.then(done, () => {});
    return () => a.cancel();
  }, [was, at]);
  const page = (id: string) => {
    if (id === "list") return <ListPage night={night} onOpen={(x, r) => go(x, "open", r)} onNext={() => go(news[0]?.id ?? "guesses", "on")} onSkip={() => go("guesses", "on")} />;
    const of = news.length + 1;
    if (id === "guesses") return <GuessesPage night={night} at={of} of={of} end={end} onList={() => history.back()} />;
    const i = news.findIndex((c) => c.id === id);
    const card = night.cards.find((c) => c.id === id)!;
    const next = i < 0 ? null : news[i + 1];
    // (One of the quiet ones, opened from the list: it goes back there, where it isn't in the way of the rest.)
    return <CardPage key={id} card={card} episode={night.episode} at={i + 1} of={i < 0 ? 0 : of} next={i < 0 ? null : (next?.game ?? "Your guesses")} onNext={() => (i < 0 ? history.back() : go(next?.id ?? "guesses", "on"))} onList={() => history.back()} onSkip={() => go("guesses", "on")} />;
  };
  const top = was?.how === "back" ? behind : front;
  return (
    <div className="relative h-dvh overflow-hidden" data-moving={was?.how}>
      {was && <div key={was.at} ref={behind} className={`absolute inset-0 ${top === behind ? "z-10" : ""}`} inert>{page(was.at)}</div>}
      <div key={at} ref={front} className={`absolute inset-0 ${top === front ? "z-10" : ""} ${was && was.how !== "back" ? "rv-fresh" : ""}`}>{page(at)}</div>
    </div>
  );
}
