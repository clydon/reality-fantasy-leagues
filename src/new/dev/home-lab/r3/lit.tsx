"use client";

// Round 3, staging 2: Lit. The page is the room the couch sits in: dark, and lit only by its screens. State is light: a show with
// something new, someone there or something due is on, and throws its colour on the room; one with nothing for me stands by, dim. On
// opening, whatever came on since I was last here switches on. Dev only.
import { useState, type CSSProperties, type ReactNode } from "react";
import { m, AnimatePresence } from "@/components/motion";
import { Act, actOf, Art, Door, EASE, Here, Invite, Life, Said, Title, Track, useLive, useNews, Waits, whenWords, type R3, type ShowThing, type TeamThing, type Thing } from "./kit";
import { Away, League, Mark, TeamFields, TeamSay } from "./teams";
import { NewMark, wordOf } from "./premiere";
import { Tail } from "./tail";

export const ROOM = "#06080c";

/** The light a lead screen throws on the room, behind everything, crossing to the next thing's when it takes the lead. */
export function RoomLight({ t, className = "", strength = 1 }: { t: Thing | undefined; className?: string; strength?: number }) {
  return (
    <AnimatePresence initial={true}>
      {t && (
        <m.span key={t.id} aria-hidden className={`pointer-events-none absolute inset-x-0 -z-[1] block overflow-hidden ${className}`} initial={{ opacity: 0 }} animate={{ opacity: strength }} exit={{ opacity: 0 }} transition={{ duration: 0.8, ease: EASE }}>
          <span className="absolute -inset-x-10 -top-10 bottom-0 block" style={{ filter: t.kind === "show" ? "blur(38px) saturate(2.1) brightness(2.1)" : "blur(38px) saturate(1.15)" }}>
            {t.kind === "show" ? <Art t={t} kind="poster" className="absolute inset-0 size-full" /> : <TeamFields g={t.game} />}
          </span>
          <span className="absolute inset-0" style={{ background: `linear-gradient(180deg, rgba(6,8,12,.86) 0%, rgba(6,8,12,.62) 11%, transparent 21%, transparent 58%, ${ROOM} 100%)` }} />
        </m.span>
      )}
    </AnimatePresence>
  );
}

/** A screen: its picture, and while it's on, the light it throws. `power`: when it switches on as the page opens (0: it's on already). */
export function Screen({ on, glow, power = 0, children, className = "", style }: { on: boolean; glow: ReactNode; power?: number; children: ReactNode; className?: string; style?: CSSProperties }) {
  const news = useNews();
  const start = news && on && power > 0;
  return (
    <span className={`relative block ${className}`} style={style}>
      {on && (
        <m.span aria-hidden className="pointer-events-none absolute -inset-x-7 -bottom-9 -top-6 -z-[1] block" style={{ filter: "blur(34px) saturate(1.9) brightness(1.35)" }} initial={start ? { opacity: 0, scale: 0.8 } : false} animate={{ opacity: 0.8, scale: 1 }} transition={{ duration: 0.8, delay: start ? power + 0.18 : 0, ease: EASE }}>
          {glow}
        </m.span>
      )}
      <m.span className="absolute inset-0 block overflow-hidden rounded-[4px] bg-card shadow-[0_18px_44px_rgba(0,0,0,.5)]" initial={start ? { scaleY: 0.012, scaleX: 0.86, opacity: 0.9 } : false} animate={{ scaleY: 1, scaleX: 1, opacity: 1 }} transition={{ duration: 0.46, delay: start ? power : 0, ease: EASE }}>
        {children}
      </m.span>
    </span>
  );
}

export function TeamFace({ t, now, every, tall, held }: { t: TeamThing; now: number; every: number | null; tall: boolean; held: boolean }) {
  const g = t.game;
  const live = useLive(g, every);
  const size = tall ? 196 : 150;
  return (
    <>
      <TeamFields g={g} cloth={tall ? 520 : 340} />
      <Mark s={g.away} size={size} className={`absolute ${tall ? "-left-1" : "-left-3"} ${tall ? "top-[14px]" : "top-[2px]"}`} />
      <Mark s={g.home} size={size} className={`absolute ${tall ? "-right-1" : "-right-3"} ${tall ? "top-[122px]" : "top-[2px]"}`} />
      <span aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,transparent_34%,rgba(6,8,12,.88)_100%)]" />
      <span className={`absolute inset-x-4 text-white ${tall ? "bottom-[58px]" : "bottom-3"}`}>
        <TeamSay t={t} now={now} live={live} size={live ? (tall ? 84 : 62) : tall ? 84 : 62} held={held} />
      </span>
    </>
  );
}

/** What's up: the lead screen large, whatever else is due standing beside it, its edge in view. */
function Deck({ xs, r, every, held, onDone }: { xs: Thing[]; r: R3; every: number | null; held: boolean; onDone: (id: string) => void }) {
  const now = r.now;
  return (
    <section data-r3-deck={xs.length} className="relative z-[1] -mt-[74px] pt-[74px]">
      <div className="flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-4 pb-[74px] pt-3 [scrollbar-width:none]" style={{ scrollPaddingInline: 16 }}>
        <AnimatePresence mode="popLayout" initial={false}>
          {xs.map((t) => {
            const act = actOf(t, now, r.fresh);
            const s = t.kind === "show" ? t.show : null;
            return (
              <m.div key={t.id} layout exit={{ opacity: 0, y: -60, scale: 0.94 }} transition={{ duration: 0.44, ease: EASE }} data-r3-card={t.id} className="relative flex-none snap-start" style={{ width: xs.length > 1 ? 312 : 358 }}>
                <Door t={t} className="block">
                  <Screen on={false} glow={null} style={{ height: 482 }}>
                    {t.kind === "team" ? (
                      <TeamFace t={t} now={now} every={every} held={held} tall />
                    ) : (
                      <>
                        <Art t={t} kind="poster" position="50% 100%" className="absolute inset-0 size-full" name={52} />
                        <span aria-hidden className="absolute inset-x-0 bottom-0 h-[88px] bg-[linear-gradient(180deg,transparent,rgba(6,8,12,.94)_58%)]" />
                      </>
                    )}
                  </Screen>
                </Door>
                <div className="absolute inset-x-3.5 -bottom-11 text-white">
                  {s && (
                    <p className="mb-2.5 flex items-baseline gap-2.5 px-1 [text-shadow:0_1px_10px_rgba(0,0,0,.9)]">
                      <b className="type-tab" style={{ fontSize: 24 }}>
                        {r.fresh ? `${s.latest} are out` : s.ready && !t.due ? "Out now" : s.next?.at ? whenWords(s.next.at, now) : ""}
                      </b>
                      <span className="type-row text-white/85">{r.fresh ? "" : `Episode ${s.ready && !t.due ? s.ready.n : (s.next?.n ?? s.total)}`}</span>
                    </p>
                  )}
                  {act && <Act due={act} now={now} onDone={() => onDone(t.id)} className="shadow-[0_10px_28px_rgba(0,0,0,.5)]" />}
                </div>
              </m.div>
            );
          })}
        </AnimatePresence>
      </div>
      {xs[0]?.here.length > 0 && <Here here={xs[0].here} word={xs[0].kind === "team" && xs[0].game.live ? "is watching" : "is in"} className="-mt-5 mb-3 flex w-full justify-center" />}
    </section>
  );
}

/** Whether a show has something for me now: it's on; otherwise it stands by. */
const isOn = (t: Thing) => t.kind === "team" || (t.mine && (!!t.moved || t.here.length > 0 || !!t.show.ready || !!t.due)) || (!t.mine && !!t.moved);

/** A wide screen says everything on its picture; a tall one shows its poster whole and says it underneath. */
export function ShowScreen({ t, now, wide, power }: { t: ShowThing; now: number; wide: boolean; power: number }) {
  const on = isOn(t);
  const off = { filter: on ? undefined : "brightness(.5) saturate(.6)" };
  const state = (
    <span className="flex items-center gap-2 type-row">
      <Waits t={t} />
      {t.show.ready && t.mine && <NewMark />}
      {wordOf(t, now)}
    </span>
  );
  return (
    <article data-r3-screen={t.id} data-on={on || undefined} className={`relative isolate text-white ${wide ? "col-span-2" : ""}`}>
      <Door t={t} className="block">
        <Screen on={on} power={power} style={{ height: wide ? 222 : 252 }} glow={<Art t={t} kind={wide ? "back" : "poster"} className="absolute inset-0 size-full" />}>
          <Art t={t} kind={wide ? "back" : "poster"} position="50% 30%" className="absolute inset-0 size-full" style={off} name={wide ? 0 : 34} />
          {wide && (
            <>
              <span aria-hidden className="absolute inset-x-0 bottom-0 h-[66%] bg-[linear-gradient(180deg,transparent,rgba(6,8,12,.88))]" />
              <span className="absolute inset-x-3.5 bottom-2.5">
                <span className="mb-3 flex items-end justify-between gap-3">
                  <Title t={t} width={156} size={42} />
                  {state}
                </span>
                <Track t={t} size={24} delay={power + 0.5} />
              </span>
            </>
          )}
        </Screen>
        {!wide && (
          <span className="block pt-3">
            {state}
            <Track t={t} size={22} delay={power + 0.5} className="mt-2.5" />
          </span>
        )}
      </Door>
      <div className="absolute left-2.5 right-2.5 top-2.5">{t.moved ? <Life t={t} now={now} /> : t.here.length ? <Here here={t.here} /> : !t.mine ? wide && <Invite t={t} /> : wide ? <Said t={t} /> : null}</div>
    </article>
  );
}

/** The shows as screens on the room's wall: wide, then pairs; one left over is wide too. */
export function Wall({ xs, r, every, held, from = 0.5 }: { xs: Thing[]; r: R3; every: number | null; held: boolean; from?: number }) {
  // Pairs only of shows: a team's game is always wide, and whoever's alone on its line is wide.
  const wide: boolean[] = [];
  xs.forEach((t, i) => {
    if (wide[i] !== undefined) return;
    const next = xs[i + 1];
    if (i === 0 || t.kind === "team" || (t.kind === "show" && t.moved) || !next || next.kind === "team" || (next.kind === "show" && next.moved)) wide[i] = true;
    else wide[i] = wide[i + 1] = false;
  });
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-6 px-4">
      {xs.map((t, i) =>
        t.kind === "show" ? (
          <ShowScreen key={t.id} t={t} now={r.now} wide={wide[i]} power={from + i * 0.12} />
        ) : (
          <div key={t.id} className="relative isolate col-span-2">
            <Door t={t} className="block">
              <Screen on power={from + i * 0.12} style={{ height: 222 }} glow={<TeamFields g={t.game} />}>
                <TeamFace t={t} now={r.now} every={every} held={held} tall={false} />
              </Screen>
            </Door>
          </div>
        )
      )}
    </div>
  );
}

export function Lit({ r, every, held }: { r: R3; every: number | null; held: boolean }) {
  const [gone, setGone] = useState<string[]>([]);
  const deck = [r.lead, ...r.also].filter((x): x is Thing => !!x && !gone.includes(x.id));
  const front = deck.length ? deck : r.lead ? [r.lead] : [];
  const shows = [...(r.lead && !front.includes(r.lead) ? [r.lead] : []), ...r.mine].filter((t) => !front.includes(t));
  return (
    <div data-r3="lit" className="relative isolate" style={{ background: ROOM }}>
      <RoomLight t={front[0]} className="-top-[74px] h-[790px]" />
      <Deck xs={front} r={r} every={every} held={held} onDone={(id) => setGone((g) => [...g, id])} />
      <Away r={r} className="relative z-[1] mb-2" />
      <Wall xs={shows} r={r} every={every} held={held} />
      <League r={r} className="mt-5" />
      {r.theirs.length > 0 && (
        <div className="mt-6" data-r3-theirs={r.theirs.length}>
          <h2 className="mb-3 px-4 type-section">On the couch too</h2>
          <Wall xs={r.theirs} r={r} every={null} held={held} from={0} />
        </div>
      )}
      <Tail r={r} look="screen" />
    </div>
  );
}
