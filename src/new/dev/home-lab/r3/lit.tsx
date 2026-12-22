"use client";

// Round 3, staging 2: Lit. The page is the room the couch sits in: dark, and lit only by its screens. State is light: a show with
// something new, someone there or something due is on, and throws its colour on the room; one with nothing for me stands by, dim. On
// opening, whatever came on since I was last here switches on. Dev only.
import { useState, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { m, AnimatePresence } from "@/components/motion";
import { teamField } from "../../../sports/team-field";
import { Act, Door, EASE, Here, Img, Life, Roll, Title, Track, useLive, useNews, whenWords, type R3, type ShowThing, type TeamThing, type Thing } from "./kit";
import { League, NewMark } from "./premiere";

/** A screen: its picture, and while it's on, the light it throws. `power`: it switches on as the page opens. */
function Screen({ on, glow, power = 0, children, className = "", style, glowScale = 1 }: { on: boolean; glow: ReactNode; power?: number; children: ReactNode; className?: string; style?: React.CSSProperties; glowScale?: number }) {
  const news = useNews();
  const start = news && on && power > 0;
  return (
    <span className={`relative block ${className}`} style={style}>
      <m.span aria-hidden className="pointer-events-none absolute -inset-x-6 -bottom-8 -top-5 -z-[1] block blur-[42px] saturate-[1.7]" initial={start ? { opacity: 0, scale: 0.8 } : false} animate={{ opacity: on ? 0.72 * glowScale : 0, scale: 1 }} transition={{ duration: 0.8, delay: start ? power + 0.18 : 0, ease: EASE }}>
        {glow}
      </m.span>
      <m.span className="absolute inset-0 block overflow-hidden rounded-[4px] bg-card shadow-[0_1px_0_rgba(255,255,255,.12)_inset,0_18px_44px_rgba(0,0,0,.55)]" initial={start ? { scaleY: 0.012, scaleX: 0.86, opacity: 0.9 } : false} animate={{ scaleY: 1, scaleX: 1, opacity: 1 }} transition={{ duration: 0.46, delay: start ? power : 0, ease: EASE }}>
        {children}
      </m.span>
    </span>
  );
}

const Fields = ({ t }: { t: TeamThing }) => (
  <span className="absolute inset-0" style={{ background: `linear-gradient(104deg, ${teamField(t.game.away.color, "lit")} 0%, ${teamField(t.game.away.color, "lit")} 42%, ${teamField(t.game.home.color, "lit", true)} 58%, ${teamField(t.game.home.color, "lit", true)} 100%)` }} />
);

function TeamFace({ t, now, every, tall }: { t: TeamThing; now: number; every: number | null; tall: boolean }) {
  const g = t.game;
  const live = useLive(g, every);
  return (
    <>
      <Fields t={t} />
      {([g.away, g.home] as const).map((x, i) => (
        // eslint-disable-next-line @next/next/no-img-element -- the couch's own picture of the team
        <img key={x.id} src={x.logo} alt="" className={`absolute object-contain ${tall ? (i ? "-right-8 top-[33%]" : "-left-7 top-[4%]") : i ? "-right-9 top-1/2 -translate-y-[58%]" : "-left-9 top-1/2 -translate-y-[58%]"}`} style={{ width: tall ? 220 : 168, height: tall ? 220 : 168, filter: "drop-shadow(0 10px 26px rgba(0,0,0,.45))" }} />
      ))}
      <span aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,transparent_38%,rgba(6,8,12,.86)_100%)]" />
      <span className="absolute inset-x-4 bottom-3.5 text-center text-white">
        {live ? (
          <>
            <span className="flex items-center justify-center gap-8 type-score" style={{ fontSize: 64 }}>
              <Roll n={live.away} />
              <Roll n={live.home} />
            </span>
            <span className="mt-1 flex items-center justify-center gap-2 type-row">
              <i className="size-2 animate-pulse rounded-full bg-live motion-reduce:animate-none" aria-hidden />
              {live.clock} · {["", "1st", "2nd", "3rd", "4th"][live.q]}
            </span>
          </>
        ) : (
          <>
            <b className="type-title block" style={{ fontSize: tall ? 40 : 30 }}>
              {g.away.name} at {g.home.name}
            </b>
            <span className="mt-1.5 block type-row">
              {whenWords(t.at, now)} <span className="font-normal text-white/80">· {g.line}</span>
            </span>
          </>
        )}
      </span>
    </>
  );
}

/** What's up: the lead screen large, whatever else is due standing beside it, its edge in view. */
function Deck({ xs, now, every, onDone }: { xs: Thing[]; now: number; every: number | null; onDone: (id: string) => void }) {
  return (
    <section data-r3-deck={xs.length} className="relative isolate -mt-[74px] pt-[74px]">
      {/* The light the lead screen throws on the room: outside the scroller, which would cut it off. */}
      <AnimatePresence initial={true}>
        {xs[0] && (
          <m.span key={xs[0].id} aria-hidden className="pointer-events-none absolute inset-x-0 -bottom-24 top-0 -z-[1] block overflow-hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.7, ease: EASE }}>
            <span className="absolute -inset-x-10 -top-10 bottom-0 block" style={{ filter: "blur(38px) saturate(2.1) brightness(2.1)" }}>{xs[0].kind === "show" ? <Img src={xs[0].art.poster} className="absolute inset-0 size-full" /> : <Fields t={xs[0]} />}</span>
            <span className="absolute inset-0 bg-[linear-gradient(180deg,rgba(6,8,12,.3)_0%,transparent_20%,transparent_64%,#06080c_100%)]" />
          </m.span>
        )}
      </AnimatePresence>
      <div className="flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-4 pb-[74px] pt-3 [scrollbar-width:none]" style={{ scrollPaddingInline: 16 }}>
        <AnimatePresence mode="popLayout" initial={false}>
          {xs.map((t, i) => (
            <m.div key={t.id} layout exit={{ opacity: 0, y: -60, scale: 0.94 }} transition={{ duration: 0.44, ease: EASE }} data-r3-card={t.id} className="relative flex-none snap-start" style={{ width: xs.length > 1 ? 312 : 358 }}>
              <Door t={t} className="block">
                <Screen on={i === 0 || t.kind === "team"} power={i ? 0.45 : 0.08} glowScale={0} style={{ height: 470 }} glow={t.kind === "show" ? <Img src={t.art.poster} className="absolute inset-0 size-full" /> : <Fields t={t} />}>
                  {t.kind === "team" ? (
                    <TeamFace t={t} now={now} every={every} tall />
                  ) : (
                    <>
                      <Img src={t.art.poster} position="50% 100%" className="absolute inset-0 size-full" />
                      <span aria-hidden className="absolute inset-x-0 bottom-0 h-[84px] bg-[linear-gradient(180deg,transparent,rgba(6,8,12,.92)_60%)]" />
                    </>
                  )}
                </Screen>
              </Door>
              <div className="absolute inset-x-3.5 -bottom-11 text-white">
                {t.kind === "show" && (
                  <p className="mb-2.5 flex items-baseline gap-2.5 px-1 [text-shadow:0_1px_10px_rgba(0,0,0,.9)]">
                    <b className="type-tab" style={{ fontSize: 24 }}>
                      {t.show.next?.at && t.due ? whenWords(t.show.next.at, now) : t.show.ready ? "Out now" : t.show.next?.at ? whenWords(t.show.next.at, now) : ""}
                    </b>
                    <span className="type-row text-white/85">Episode {t.due ? (t.show.next?.n ?? "") : (t.show.ready?.n ?? t.show.next?.n)}</span>
                  </p>
                )}
                {t.due && <Act due={t.due} now={now} onDone={() => onDone(t.id)} className="shadow-[0_10px_28px_rgba(0,0,0,.5)]" />}
              </div>
            </m.div>
          ))}
        </AnimatePresence>
      </div>
    </section>
  );
}

/** Whether a show has something for me now: it's on; otherwise it stands by. */
const isOn = (t: Thing) => t.kind === "team" || !!t.moved || t.here.length > 0 || !!t.show.ready || !!t.due;

function ShowScreen({ t, now, wide, power }: { t: ShowThing; now: number; wide: boolean; power: number }) {
  const s = t.show;
  const on = isOn(t);
  const word = s.ready ? `Episode ${s.ready.n}` : s.over ? `All ${s.total}` : s.next?.at ? whenWords(s.next.at, now) : "";
  return (
    <article data-r3-screen={t.id} data-on={on || undefined} className={`relative isolate text-white ${wide ? "col-span-2" : ""}`}>
      <Door t={t} className="block">
        <Screen on={on} power={power} glowScale={wide ? 0.85 : 0.7} style={{ height: wide ? 212 : 256 }} glow={<Img src={wide ? t.art.back : t.art.poster} className="absolute inset-0 size-full" />}>
          <Img src={wide ? t.art.back : t.art.poster} position={wide ? "50% 30%" : "50% 40%"} className="absolute inset-0 size-full" style={{ filter: on ? undefined : "brightness(.46) saturate(.55)" }} />
          <span aria-hidden className="absolute inset-x-0 bottom-0 h-[62%] bg-[linear-gradient(180deg,transparent,rgba(6,8,12,.86))]" />
          <span className="absolute inset-x-3 bottom-2">
            {wide && (
              <span className="mb-3 flex items-end justify-between gap-3">
                <Title t={t} width={150} size={40} />
                <span className="flex items-center gap-2 type-row">
                  {s.ready && <NewMark />}
                  {word}
                </span>
              </span>
            )}
            {!wide && (
              <span className="mb-2.5 flex items-center gap-1.5 type-row">
                {s.ready && <NewMark />}
                {word}
              </span>
            )}
            <Track t={t} size={wide ? 24 : 22} delay={power + 0.5} />
          </span>
        </Screen>
      </Door>
      {t.moved && (
        <div className="absolute left-2.5 top-2.5">
          <Life t={t} now={now} />
        </div>
      )}
      {!t.moved && t.here.length > 0 && <Here here={t.here} className="absolute left-2.5 top-2" />}
    </article>
  );
}

export function Lit({ r, every }: { r: R3; every: number | null }) {
  const [gone, setGone] = useState<string[]>([]);
  const deck = [r.lead, ...r.also].filter((x): x is Thing => !!x && !gone.includes(x.id));
  const front = deck.length ? deck : [r.lead!].filter(Boolean);
  const shows = [...(r.lead && !front.includes(r.lead) ? [r.lead] : []), ...r.mine].filter((t) => !front.includes(t) || (t.kind === "show" && (t.moved || t.show.ready) && t !== front[0]));
  // The first is wide; then pairs; a last one alone is wide too.
  const wide = (i: number) => i === 0 || shows[i].kind === "team" || (i === shows.length - 1 && (shows.length - 1) % 2 === 1);
  return (
    <div data-r3="lit" className="bg-[#06080c]">
      <Deck xs={front} now={r.now} every={every} onDone={(id) => setGone((g) => [...g, id])} />
      <div className="grid grid-cols-2 gap-x-3 gap-y-6 px-4 pt-1">
        {shows.map((t, i) =>
          t.kind === "show" ? (
            <ShowScreen key={t.id} t={t} now={r.now} wide={wide(i)} power={0.5 + i * 0.12} />
          ) : (
            <Door key={t.id} t={t} className="relative isolate col-span-2 block">
              <Screen on power={0.5 + i * 0.12} style={{ height: 212 }} glow={<Fields t={t} />}>
                <TeamFace t={t} now={r.now} every={every} tall={false} />
              </Screen>
            </Door>
          )
        )}
      </div>
      <League r={r} className="mt-5" />
      {r.theirs.length > 0 && (
        <div className="mt-3 px-4">
          <p className="mb-3 flex items-center gap-1 type-section">
            Also on the couch
            <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
          </p>
          <div className="grid grid-cols-2 gap-x-3 gap-y-6">
            {r.theirs.map((t, i) => (
              <ShowScreen key={t.id} t={t} now={r.now} wide={r.theirs.length === 1 || (i === r.theirs.length - 1 && i % 2 === 0)} power={0} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
