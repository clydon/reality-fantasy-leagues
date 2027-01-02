"use client";

// The reveal's pages after who went home (docs/design-round/reveal-and-bets-spec.md): the list of your games, each one's card, and your guesses in one place. What each says is worked out in
// lib/game/reveal-cards.ts; which one's up, and the way from one to the next, is night.tsx's.
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { th, type Card, type Guess, type Night } from "@/lib/game/reveal-cards";
import { Btn } from "../../ui/parts";
import { Avatar } from "../../ui/bars";
import { FitLine, FitName } from "../../ui/fit-line";
import { Hearts } from "../../ui/hearts";
import { Face } from "../parts";
import { Detail, Headline, Kicker, Moved, Picture, RoomH, Squares } from "./picture";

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

/** How far along the night is, and the two ways off a page: back to where it's from, and on to the end. */
function Top({ back, onBack, right, onRight, at, of }: { back?: string; onBack?: () => void; right?: string; onRight?: () => void; at?: number; of?: number }) {
  return (
    <>
      <div className="flex h-[calc(48px+env(safe-area-inset-top,0px))] flex-none items-center justify-between px-2 pt-[env(safe-area-inset-top,0px)]">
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

/** A game with a picture of its own (head to head's two sides, a card of squares), between the same top and the same way on. */
export function OwnPage({ id, children, next, at, of, back = "All games", end = null, onNext, onBack, onSkip }: { id: string; children: ReactNode; next: string | null; at: number; of: number; back?: string; end?: ReactNode; onNext?: () => void; onBack?: () => void; onSkip?: () => void }) {
  return (
    <div className="flex h-full flex-col overflow-hidden bg-background" data-card={id}>
      <Top back={back} onBack={onBack} right={end ? undefined : "Skip"} onRight={onSkip} at={at} of={of} />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-4" data-stage>{children}</div>
      {end ?? <div className={`${FOOT} pt-3`}><Btn wide data-next onClick={onNext}>{next ? `Next · ${next}` : "Back to all games"}</Btn></div>}
    </div>
  );
}

/** One game's card: what happened to you, everybody on one picture, where that leaves things, and what's next. `next`: the page after it by name (null: back to
 *  the list). `end`: it's the last there is, so what you can do from here is under it. */
export function CardPage({ card, episode, next, at, of, open = null, back = "All games", end = null, onNext, onBack, onSkip }: { card: Card; episode: string; next: string | null; at: number; of: number; open?: string | null; back?: string; end?: ReactNode; onNext?: () => void; onBack?: () => void; onSkip?: () => void }) {
  const [picked, setPicked] = useState(open);
  // (A line of its own under the headline, and everything you can do from here under the picture: the headline and the faces give way, never what anybody made.)
  const full = !!end && !!card.secret;
  return (
    <div className={`relative flex h-full flex-col overflow-hidden bg-background ${full ? "rv-tight rv-full" : ""}`} data-card={card.id}>
      <Top back={back} onBack={onBack} right={end ? undefined : "Skip"} onRight={onSkip} at={at} of={of} />
      <div className="flex min-h-0 flex-1 flex-col px-4 pt-4">
        <Kicker card={card} episode={episode} />
        <div className="mt-2.5"><Headline>{card.headline}</Headline></div>
        {card.secret && <p className="type-sub mt-2 text-muted-foreground">{card.secret}</p>}
        <Room><Picture card={card} picked={picked} onPick={(id) => setPicked(picked === id ? null : id)} /></Room>
        <p className="flex h-12 flex-none items-center justify-between gap-3" data-foot>
          <b className="type-row flex-none font-bold">{card.foot[0]}</b>
          {card.hearts && <span className="flex min-w-0 flex-1 justify-end"><Hearts left={card.hearts.to} of={card.hearts.of} /></span>}
          {card.foot[1] && <span className="text-right text-row text-muted-foreground">{card.foot[1]}</span>}
        </p>
      </div>
      {end ?? <div className={FOOT}><Btn wide data-next onClick={onNext}>{next ? `Next · ${next}` : "Back to all games"}</Btn></div>}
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

/** Where you are in a game, at the right of its row: your place, the hearts you all have left, or the number you have where there are no places. */
const Stands = ({ c, big = false }: { c: Card; big?: boolean }) => {
  const me = c.cols[0].who;
  // (More than four of them, or four on a small phone, and it's how many, and one.)
  if (c.hearts) {
    const size = big ? 20 : 16, many = c.hearts.of > 4, short = <span className={`items-center gap-1 ${many ? "flex" : "hidden max-[375px]:flex"}`}><b className={`type-num ${big ? "text-num-lead" : "text-num"}`}>{c.hearts.to}</b><Hearts left={1} of={1} size={size} /></span>;
    return <>{(many || c.hearts.of > 3) && short}{!many && <span className={`flex justify-end ${c.hearts.of > 3 ? "max-[375px]:hidden" : ""}`}><Hearts left={c.hearts.to} of={c.hearts.of} size={size} /></span>}</>;
  }
  return me.place ? <Place now={me.place} was={me.was || me.place} big={big} /> : <b className={`type-num flex-none ${big ? "text-num-lead" : "text-num"}`}>{me.total}</b>;
};

/** The list of your games, the night's home: the ones where something happened to you, large, then your guesses, then the rest. */
export function ListPage({ night, next, end = null, onOpen, onBack, onNext, onSkip }: { night: Night; /** The page after it, by name. */ next?: string | null; end?: ReactNode; onOpen?: (id: string) => void; onBack?: () => void; onNext?: () => void; onSkip?: () => void }) {
  const news = night.cards.filter((c) => c.news);
  const rest = night.cards.filter((c) => !c.news);
  const open = (id: string) => () => onOpen?.(id);
  return (
    <div className="flex h-full flex-col bg-background" data-list={night.n}>
      <Top back={onBack && "Back"} onBack={onBack} right={end ? undefined : "Skip"} onRight={onSkip} />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        <p data-night-head className="type-kicker text-muted-foreground">{`${night.episode} · ${night.cards.length} games`}</p>
        <div className="mt-2.5"><Headline>{night.headline}</Headline></div>
        <div className="mt-4 grid gap-1.5">
          {news.map((c) => (
            <button key={c.id} type="button" data-row-of={c.id} onClick={open(c.id)} className="nd-press flex h-[60px] w-full items-stretch overflow-hidden rounded-[4px] bg-card text-left">
              <span className="relative w-[60px] flex-none overflow-hidden" style={{ clipPath: "polygon(0 0, 100% 0, calc(100% - 11px) 100%, 0 100%)" }}>
                {c.about?.squares ? <span className="absolute inset-y-0 left-2 grid w-[36px] content-center"><Squares size="small" {...c.about.squares} /></span> : <Face src={c.about?.photo ?? null} name={c.about?.name} className={`absolute inset-0 size-full ${c.about?.gone ? "opacity-60 grayscale" : ""}`} />}
              </span>
              <span className="flex min-w-0 flex-1 flex-col justify-center gap-1 px-2">
                <span className="text-detail leading-none text-muted-foreground">{c.game}</span>
                <b className="type-caption block italic [word-spacing:.12em]"><FitLine sizes={[22, 20, 18]} least={13}>{c.line}</FitLine></b>
              </span>
              <span className="flex flex-none items-center pr-3"><Stands c={c} big /></span>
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
                <button key={c.id} type="button" data-row-of={c.id} onClick={open(c.id)} className="nd-press flex min-h-11 items-center justify-between gap-2 border-b border-border text-left last:odd:col-span-2">
                  <span className="min-w-0 text-row font-semibold leading-tight">{c.game}</span>
                  <Stands c={c} />
                </button>
              ))}
            </div>
          </>
        )}
      </div>
      {end ?? <div className={`${FOOT} pt-1`}><Btn wide data-next onClick={onNext}>{`Next · ${next ?? news[0]?.game ?? "Your guesses"}`}</Btn></div>}
    </div>
  );
}
/** What's under a page: its way on, clear of the phone's own bar. */
const FOOT = "flex-none px-4 pb-[calc(16px+env(safe-area-inset-bottom,0px))]";
const right = (l: Guess[]) => l.flatMap((g) => g.said).filter((s) => s.state === "right").length;
const told = (l: Guess[]) => l.flatMap((g) => g.said).filter((s) => s.state !== "open").length;

/** A question, once: what it was, and beside it everything you said to it, wherever you said it. */
function GuessRow({ g }: { g: Guess }) {
  return (
    <li className="border-t border-border pb-3 pt-2.5">
      <p className="text-detail text-muted-foreground">{g.ask}</p>
      <div className="mt-1.5 grid grid-cols-[minmax(0,.82fr)_minmax(0,1.3fr)] gap-3">
        <span className="flex min-h-11 min-w-0 items-center gap-2 self-start">
          {g.was?.photo && <Face src={g.was.photo} name={g.was.name} className="size-11 flex-none rounded-[3px]" />}
          <b className="min-w-0 flex-1 text-body font-bold leading-tight"><FitName px={(g.was?.name.length ?? 0) > 24 ? 14 : 16} least={12}>{g.was?.name ?? "Still to come"}</FitName></b>
        </span>
        <span className="grid gap-1.5">
          {g.said.map((s, i) => {
            const ok = s.state === "right";
            return (
              <span key={i} className="flex min-h-11 min-w-0 items-center gap-2" data-guess={s.state}>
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

/** Your guesses, all in one place, and the end under them. */
export function GuessesPage({ night, end, next = null, at, of, back = "All games", onBack, onNext, onSkip }: { night: Night; end: ReactNode; /** Something comes after it: what, in place of the end. */ next?: string | null; at: number; of: number; back?: string; onBack?: () => void; onNext?: () => void; onSkip?: () => void }) {
  const counts = night.rightOf;
  return (
    <div className="flex h-full flex-col bg-background" data-guesses={night.n}>
      <Top back={back} onBack={onBack} right={end ? undefined : "Skip"} onRight={onSkip} at={at} of={of} />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-4">
        <p data-night-head className="type-kicker text-muted-foreground">{`Your guesses · ${night.episode}`}</p>
        <div className="mt-2.5"><Headline>{told(night.guesses) ? `${right(night.guesses)} of ${told(night.guesses)} right` : "Still to come"}</Headline></div>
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
        <ul className="pb-2">{night.guesses.map((g, i) => <GuessRow key={i} g={g} />)}</ul>
      </div>
      {end ?? <div className={`${FOOT} pt-3`}><Btn wide data-next onClick={onNext}>{`Next${next ? ` · ${next}` : ""}`}</Btn></div>}
    </div>
  );
}
