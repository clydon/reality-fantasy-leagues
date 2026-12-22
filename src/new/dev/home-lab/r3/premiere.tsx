"use client";

// Round 3, staging 1: Premiere. The page is one strip of film: the season's own poster fills the top edge to edge under a clear bar, and every
// show after it is a scene the width of the phone that melts into the next. No boxes. State is place: everyone stands on the show's
// line of light, and whoever moved walks. Dev only.
import { useState, type ReactNode } from "react";
import { m, AnimatePresence } from "@/components/motion";
import { Act, actOf, Art, byWords, Door, EASE, Here, Invite, Life, Said, Title, Track, useLive, useNews, Waits, whenWords, type R3, type ShowThing, type TeamThing, type Thing } from "./kit";
import { Away, coloursOf, League, Mark, TeamFields, TeamSay } from "./teams";
import { Tail } from "./tail";

/** The lead: its poster whole, its title the poster's own, the hour and the one act on its foot. `room`: how the ground under it is lit. */
export function Lead({ t, r, onDone, every = null, held = false, ground = "var(--background)" }: { t: Thing; r: R3; onDone: () => void; every?: number | null; held?: boolean; ground?: string }) {
  const news = useNews();
  const now = r.now;
  const act = actOf(t, now, r.fresh);
  if (t.kind === "team") return <TeamLead t={t} now={now} act={act ? <Act due={act} now={now} onDone={onDone} className="mt-4" /> : null} every={every} held={held} ground={ground} />;
  const s = t.show;
  const next = r.fresh ? `${s.latest} are out` : t.due || !s.ready ? (s.next?.at ? whenWords(s.next.at, now) : s.over ? "Season over" : "") : "Out now";
  const ep = r.fresh ? "" : `Episode ${t.due || !s.ready ? (s.next?.n ?? s.total) : s.ready.n}`;
  return (
    <section data-r3-lead={t.id} className="dark relative -mt-[74px] text-white">
      <Door t={t} className="block">
        <m.span className={`relative block h-[618px] overflow-hidden ${ground === "transparent" ? "[mask-image:linear-gradient(180deg,#000_80%,transparent)]" : ""}`} initial={news ? { scale: 1.07 } : false} animate={{ scale: 1 }} transition={{ duration: 0.95, ease: EASE }}>
          {/* The poster whole, a little down from the bar, so its own title reads and nobody's forehead is under the buttons. */}
          <Art t={t} kind="poster" className="absolute inset-x-0 top-[16px] h-[585px] w-full" name={64} />
        </m.span>
        <span aria-hidden className="absolute inset-x-0 top-0 h-[132px]" style={{ background: `linear-gradient(180deg, ${ground === "transparent" ? "rgba(6,8,12,.86)" : ground} 8%, rgba(11,14,21,.6) 55%, transparent)` }} />
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-[128px] bg-[linear-gradient(180deg,transparent,rgba(8,10,15,.9)_46%,rgba(8,10,15,.98)_80%)]" />
      </Door>
      <div className="relative -mt-[62px] px-4">
        <p className="mb-3 flex items-baseline justify-center gap-2.5 [text-shadow:0_1px_10px_rgba(0,0,0,.8)]">
          {next && (
            <b className="type-tab" style={{ fontSize: 26 }}>
              {next}
            </b>
          )}
          <span className="type-row text-white/85">{ep}</span>
        </p>
        {t.here.length > 0 && <Here here={t.here} className="mb-3 flex w-full justify-center" />}
        {act && <Act due={act} now={now} onDone={onDone} />}
        {r.fresh && (
          <button type="button" className="nd-press mt-1 grid h-12 w-full place-items-center type-button text-white/85">
            I&apos;m further along
          </button>
        )}
      </div>
    </section>
  );
}

function TeamLead({ t, now, act, every, held, ground }: { t: TeamThing; now: number; act: ReactNode; every: number | null; held: boolean; ground: string }) {
  const g = t.game;
  const live = useLive(g, every);
  const news = useNews();
  const [, home] = coloursOf(g);
  return (
    <section data-r3-lead={t.id} data-live={live ? "" : undefined} className="dark relative -mt-[74px] pb-6 text-white">
      <Door t={t} className="absolute inset-0 block overflow-hidden">
        <TeamFields g={g} cloth={560} className="[mask-image:linear-gradient(180deg,#000_64%,transparent_100%)]" />
        {/* Each mark comes in from its own side, once. */}
        <m.span className="absolute -left-1 top-[74px] block" initial={news ? { x: -120 } : false} animate={{ x: 0 }} transition={{ duration: 0.7, ease: EASE }}>
          <Mark s={g.away} size={224} />
        </m.span>
        <m.span className="absolute -right-1 top-[156px] block" initial={news ? { x: 120 } : false} animate={{ x: 0 }} transition={{ duration: 0.7, ease: EASE }}>
          <Mark s={g.home} size={224} />
        </m.span>
        <span aria-hidden className="absolute inset-x-0 top-0 h-[130px] bg-[linear-gradient(180deg,rgba(6,8,12,.62),transparent)]" />
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-[300px]" style={{ background: `linear-gradient(180deg, transparent, rgba(8,10,15,.62) 42%, ${ground === "transparent" ? "transparent" : ground} 100%)` }} />
        {live && <span aria-hidden className="r3-glow absolute inset-x-0 top-[200px] h-[220px] blur-[60px]" style={{ background: `radial-gradient(closest-side, ${home}, transparent)` }} />}
      </Door>
      <div className="pointer-events-none relative px-4 pt-[366px] [&_a]:pointer-events-auto [&_button]:pointer-events-auto">
        <TeamSay t={t} now={now} live={live} size={live ? 104 : 84} held={held}>
          {t.here.length > 0 && <Here here={t.here} word={live ? "is watching" : "is in"} className="mt-3 flex w-full justify-center" />}
        </TeamSay>
        {act}
      </div>
    </section>
  );
}

/** What else is due: small, plainly there, a tap each. */
export function Also({ xs, now }: { xs: Thing[]; now: number }) {
  if (!xs.length) return null;
  return (
    <div data-r3-also={xs.length} className="mt-2 flex gap-2.5 px-4">
      <AnimatePresence initial={false}>
        {xs.slice(0, 2).map((t) => (
          <m.div key={t.id} layout exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.32, ease: EASE }} className="min-w-0 flex-1">
            <Door t={t} className="flex h-[52px] items-center gap-2.5 pr-1">
              {t.kind === "team" ? (
                <span className="relative grid size-10 flex-none place-items-center overflow-hidden rounded-[4px]">
                  <TeamFields g={t.game} />
                  <Mark s={t.game.away.id === t.game.mine ? t.game.away : t.game.home} size={32} className="relative" />
                </span>
              ) : (
                <Art t={t} kind="poster" position="50% 20%" className="size-10 flex-none rounded-[4px]" />
              )}
              <span className="min-w-0">
                <b className="block type-row leading-tight">{t.due?.title}</b>
                <small className="block type-small text-muted-foreground">
                  {t.kind === "team" ? "Patriots" : t.title.replace(/^The /, "")}
                  {t.due?.by ? `, ${byWords(t.due.by, now)}` : ""}
                </small>
              </span>
            </Door>
          </m.div>
        ))}
      </AnimatePresence>
      {xs.length > 2 && <span className="grid flex-none place-items-center type-row text-muted-foreground">+{xs.length - 2}</span>}
    </div>
  );
}

/** A show as a scene: its art at full light, melting top and foot; its own title; the line everyone stands on. */
export function Scene({ t, now, flip }: { t: ShowThing; now: number; flip: boolean }) {
  const s = t.show;
  const mask = "linear-gradient(180deg, transparent 0%, #000 16%, #000 74%, transparent 100%)";
  return (
    <section data-r3-scene={t.id} className="dark relative -mt-7 h-[300px] text-white first:mt-0">
      <Door t={t} className="absolute inset-0 block">
        <Art t={t} kind="back" position={flip ? "42% 30%" : "58% 30%"} className="absolute inset-0 size-full" style={{ maskImage: mask, WebkitMaskImage: mask }} name={0} />
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-[180px] bg-[linear-gradient(180deg,transparent,rgba(11,14,21,.72)_60%,rgba(11,14,21,.2)_100%)]" />
      </Door>
      <div className="pointer-events-none absolute inset-x-4 top-9 [&_a]:pointer-events-auto [&_button]:pointer-events-auto">{t.moved ? <Life t={t} now={now} /> : t.here.length ? <Here here={t.here} /> : t.mine ? <Said t={t} /> : <Invite t={t} />}</div>
      <div className="pointer-events-none absolute inset-x-4 bottom-6">
        <div className="mb-3.5 flex items-end justify-between gap-4">
          <Title t={t} width={168} size={46} />
          <span className="flex flex-none items-center gap-2 pb-0.5 type-row [text-shadow:0_1px_8px_rgba(0,0,0,.8)]">
            <Waits t={t} />
            {s.ready && t.mine && <NewMark />}
            {wordOf(t, now)}
          </span>
        </div>
        <Track t={t} />
      </div>
    </section>
  );
}

/** What a show says of itself in two or three words. */
export function wordOf(t: ShowThing, now: number): string {
  const s = t.show;
  if (!t.mine) return s.latest === 0 && s.next?.at ? whenWords(s.next.at, now) : s.next?.at ? whenWords(s.next.at, now) : `${s.total} episodes`;
  return s.ready ? (s.ready.count > 1 ? `${s.ready.count} episodes` : `Episode ${s.ready.n}`) : s.over ? `All ${s.total} seen` : s.next?.at ? whenWords(s.next.at, now) : "";
}

/** A new episode, arriving on its show once. */
export function NewMark() {
  const news = useNews();
  return (
    <m.span initial={news ? { opacity: 0, scale: 1.5 } : false} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4, delay: 0.7, ease: EASE }} className="type-kicker rounded-[2px] bg-white px-1.5 py-[3px] text-[#0b0e15]">
      New
    </m.span>
  );
}

/** My team's game among the shows: two colours meeting, their marks large, the hour or the score between. */
export function TeamScene({ t, now, every = null, held = false }: { t: TeamThing; now: number; every?: number | null; held?: boolean }) {
  const g = t.game;
  const live = useLive(g, every);
  const mask = "linear-gradient(180deg, transparent 0%, #000 18%, #000 78%, transparent 100%)";
  return (
    <section data-r3-team={g.event} className="dark relative -mt-7 h-[310px] text-white">
      <Door t={t} className="absolute inset-0 block overflow-hidden">
        <span className="absolute inset-0" style={{ maskImage: mask, WebkitMaskImage: mask }}>
          <TeamFields g={g} cloth={400} />
        </span>
        <Mark s={g.away} size={186} className="absolute -left-7 top-[12px]" />
        <Mark s={g.home} size={186} className="absolute -right-7 top-[12px]" />
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-[60%] bg-[linear-gradient(180deg,transparent,rgba(11,14,21,.86)_82%)]" />
      </Door>
      <div className="pointer-events-none absolute inset-x-5 bottom-8 [&_a]:pointer-events-auto [&_button]:pointer-events-auto">
        <TeamSay t={t} now={now} live={live} size={live ? 72 : 66} held={held}>
          {t.here.length > 0 && <Here here={t.here} word={live ? "is watching" : "is in"} className="mt-1.5 flex w-full justify-center" />}
        </TeamSay>
      </div>
    </section>
  );
}

/** Done, the next thing takes its place, and the show itself stays below. Shared by the stagings with one lead. */
export function useQueue(r: R3) {
  const [gone, setGone] = useState<string[]>([]);
  const left = [r.lead, ...r.also].filter((x): x is Thing => !!x && !gone.includes(x.id));
  const lead = left[0] ?? r.lead;
  return { lead, also: left.slice(1), rest: [...(r.lead && lead !== r.lead ? [r.lead] : []), ...r.mine].filter((x) => x !== lead), done: (id: string) => setGone((g) => [...g, id]) };
}

/** What the others watch and I don't, each an open door. */
export function Theirs({ r }: { r: R3 }) {
  if (!r.theirs.length) return null;
  return (
    <div className="mt-5" data-r3-theirs={r.theirs.length}>
      <h2 className="mb-1 px-4 type-section">On the couch too</h2>
      {r.theirs.map((t, i) => (
        <Scene key={t.id} t={t} now={r.now} flip={i % 2 === 0} />
      ))}
    </div>
  );
}

export function Premiere({ r, every, held }: { r: R3; every: number | null; held: boolean }) {
  const q = useQueue(r);
  return (
    <div data-r3="premiere">
      <AnimatePresence mode="popLayout" initial={false}>
        {q.lead && (
          <m.div key={q.lead.id} initial={{ opacity: 0, x: 60 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -60 }} transition={{ duration: 0.42, ease: EASE }}>
            <Lead t={q.lead} r={r} every={every} held={held} onDone={() => q.done(q.lead!.id)} />
          </m.div>
        )}
      </AnimatePresence>
      <Also xs={q.also} now={r.now} />
      <Away r={r} className="mt-2" />
      <div className="mt-1">
        {q.rest.map((t, i) => (t.kind === "show" ? <Scene key={t.id} t={t} now={r.now} flip={i % 2 === 1} /> : <TeamScene key={t.id} t={t} now={r.now} every={every} held={held} />))}
      </div>
      <League r={r} className="mt-1" />
      <Theirs r={r} />
      <Tail r={r} look="scene" />
    </div>
  );
}
