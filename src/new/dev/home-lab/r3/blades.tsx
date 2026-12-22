"use client";

// Round 3, staging 3: The line-up. Prime Time's forward slant at the size of the page: every show is a blade of its own art, cut on the
// lean, stacked like a night's line-up, with its name set as large as the blade can hold. State is place in the stack and how far a
// blade is open: the first is wide open, the rest are faces and names, and a tap opens one where it stands. On opening the blades wipe in
// and the one that changed steps forward. Dev only.
import { useState } from "react";
import { m, AnimatePresence } from "@/components/motion";
import { teamField } from "../../../sports/team-field";
import { Act, byWords, Door, EASE, Here, Img, Life, Roll, Track, useLive, useNews, whenWords, type R3, type ShowThing, type TeamThing, type Thing } from "./kit";
import { League, NewMark } from "./premiere";

const CUT = 30;
const clip = (first: boolean) => (first ? `polygon(0 0, 100% 0, 100% calc(100% - ${CUT}px), 0 100%)` : `polygon(0 ${CUT}px, 100% 0, 100% calc(100% - ${CUT}px), 0 100%)`);

/** Where the face is in each season's poster, so a shut blade is a face and never a crop of nothing. */
const FACE: Record<string, string> = { Survivor: "50% 17%", "The Challenge": "50% 7%", "The Traitors": "50% 21%", "Below Deck": "50% 52%", "The Amazing Race": "50% 19%", "The Traitors Australia": "50% 50%" };

function Name({ children, size }: { children: string; size: number }) {
  return (
    <b className="type-title block [text-shadow:0_3px_22px_rgba(0,0,0,.55)]" style={{ fontSize: size, lineHeight: 0.8 }}>
      {children}
    </b>
  );
}
const nameOf = (t: Thing) => (t.kind === "show" ? t.title.replace(/^The /, "") : t.game.away.id === t.game.mine ? t.game.away.name : t.game.home.name);

function Blade({ t, now, i, open, first, onOpen, onDone, every, faded = false }: { t: Thing; now: number; i: number; open: boolean; first: boolean; onOpen: () => void; onDone: () => void; every: number | null; faded?: boolean }) {
  const news = useNews();
  const live = useLive(t.kind === "team" ? t.game : ({ live: null } as never), every);
  const h = first ? 530 : open ? 344 : t.kind === "show" && t.moved ? 206 : 158;
  const name = nameOf(t);
  const s = t.kind === "show" ? t.show : null;
  const word = t.kind === "team" ? whenWords(t.at, now) : s!.ready && !t.due ? `Episode ${s!.ready.n}` : s!.over ? `All ${s!.total}` : s!.next?.at ? whenWords(s!.next.at, now) : "";
  const long = name.length > 10;
  return (
    <m.section
      layout
      data-r3-blade={t.id}
      data-open={open || undefined}
      initial={news ? { x: i % 2 ? 90 : -90, opacity: 0 } : false}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: -140, opacity: 0 }}
      transition={{ duration: 0.5, delay: news ? Math.min(i * 0.07, 0.35) : 0, ease: EASE, layout: { duration: 0.42, ease: EASE } }}
      className={`dark relative text-white ${first ? "-mt-[74px]" : ""}`}
      style={{ height: h, marginTop: first ? undefined : -(CUT - 4), zIndex: 1 }}
    >
      <div className="absolute inset-0 overflow-hidden" style={{ clipPath: clip(first) }}>
        {t.kind === "show" ? (
          <Img src={t.art.poster} position={first ? "50% 0%" : (FACE[t.title] ?? "50% 25%")} className="absolute inset-0 size-full" style={{ filter: faded ? "saturate(.5) brightness(.7)" : undefined }} />
        ) : (
          <Fields t={t} first={first} />
        )}
        <span aria-hidden className={`absolute inset-0 ${first ? "bg-[linear-gradient(180deg,rgba(11,14,21,.78)_0%,transparent_24%,transparent_42%,rgba(11,14,21,.9)_66%,rgba(11,14,21,.97)_100%)]" : "bg-[linear-gradient(90deg,rgba(11,14,21,.82)_0%,rgba(11,14,21,.42)_46%,transparent_78%)]"}`} />
        {!first && open && <span aria-hidden className="absolute inset-x-0 bottom-0 h-[180px] bg-[linear-gradient(180deg,transparent,rgba(11,14,21,.86))]" />}
      </div>
      {first ? (
        <>
          <Door t={t} className="absolute inset-0 block">
            <span className="sr-only">Open {name}</span>
          </Door>
          <div className="pointer-events-none absolute inset-x-4 bottom-[52px] [&_button]:pointer-events-auto">
            {live ? (
              <span className="mb-3 flex items-end gap-5">
                <span className="type-score" style={{ fontSize: 88 }}>
                  <Roll n={live.away} />
                  <span className="mx-3 text-white/45">·</span>
                  <Roll n={live.home} />
                </span>
              </span>
            ) : (
              <Name size={long ? 62 : 84}>{name}</Name>
            )}
            <p className="mb-3.5 mt-3 flex items-baseline gap-2.5">
              <b className="type-tab" style={{ fontSize: 26 }}>
                {live ? `${live.clock} · ${["", "1st", "2nd", "3rd", "4th"][live.q]}` : word}
              </b>
              <span className="type-row text-white/85">{t.kind === "team" ? (live ? (live.down ?? "") : t.game.line) : `Episode ${t.due ? (s!.next?.n ?? "") : (s!.ready?.n ?? s!.next?.n ?? "")}`}</span>
            </p>
            {t.due && <Act due={t.due} now={now} onDone={onDone} />}
            {t.here.length > 0 && <Here here={t.here} word={live ? "is watching" : "is in"} className="mt-2" />}
          </div>
        </>
      ) : (
        <>
          <button type="button" onClick={onOpen} aria-expanded={open} className="absolute inset-0 text-left">
            <span className="sr-only">{name}</span>
          </button>
          <div className="pointer-events-none absolute left-4 right-4 [&_a]:pointer-events-auto [&_button]:pointer-events-auto" style={{ top: CUT + 16 }}>
            {t.kind === "show" && t.moved && (
              <div className="mb-2.5">
                <Life t={t} now={now} />
              </div>
            )}
            <Name size={long ? 40 : 52}>{name}</Name>
            <p className="mt-2.5 flex items-center gap-2 type-row">
              {t.kind === "show" && s!.ready && <NewMark />}
              {live ? `${live.away} · ${live.home}` : word}
              {t.due?.by && <span className="font-normal text-white/80">· {t.due.title} {byWords(t.due.by, now)}</span>}
            </p>
            <AnimatePresence>
              {open && t.kind === "show" && (
                <m.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.32, delay: 0.08, ease: EASE }} className="mt-9">
                  <Track t={t} />
                  <Door t={t} className="mt-3 inline-flex h-11 items-center rounded-[4px] bg-white/16 px-4 type-button backdrop-blur-sm">
                    {s!.ready ? `Watch Episode ${s!.ready.n}` : "Open"}
                  </Door>
                </m.div>
              )}
            </AnimatePresence>
          </div>
        </>
      )}
    </m.section>
  );
}

function Fields({ t, first }: { t: TeamThing; first: boolean }) {
  const g = t.game;
  return (
    <>
      <span className="absolute inset-0" style={{ background: `linear-gradient(104deg, ${teamField(g.away.color, "lit")} 0%, ${teamField(g.away.color, "lit")} 46%, ${teamField(g.home.color, "lit", true)} 46.4%, ${teamField(g.home.color, "lit", true)} 100%)` }} />
      {([g.away, g.home] as const).map((x, i) => (
        // eslint-disable-next-line @next/next/no-img-element -- the couch's own picture of the team
        <img key={x.id} src={x.logo} alt="" className="absolute object-contain" style={{ ...(first ? (i ? { right: -40, top: 150, width: 270 } : { left: -50, top: 70, width: 270 }) : i ? { right: -14, top: -4, width: 164 } : { right: 118, top: 12, width: 130 }), filter: "drop-shadow(0 12px 30px rgba(0,0,0,.45))" }} />
      ))}
    </>
  );
}

export function Blades({ r, every }: { r: R3; every: number | null }) {
  const [gone, setGone] = useState<string[]>([]);
  const queue = [r.lead, ...r.also].filter((x): x is Thing => !!x && !gone.includes(x.id));
  const lead = queue[0] ?? r.lead!;
  const rest = [...(r.lead !== lead && r.lead ? [r.lead] : []), ...r.mine].filter((x) => x !== lead);
  // The one that changed since I was last here stands open.
  const [open, setOpen] = useState<string | null>(null);
  const stood = open ?? null;
  return (
    <div data-r3="blades">
      <AnimatePresence initial={true} mode="popLayout">
        {[lead, ...rest].map((t, i) => (
          <Blade key={t.id} t={t} now={r.now} i={i} first={!i} open={stood === t.id} onOpen={() => setOpen((o) => (o === t.id ? null : t.id))} onDone={() => setGone((g) => [...g, t.id])} every={every} />
        ))}
      </AnimatePresence>
      <League r={r} className="mt-1" />
      {r.theirs.map((t: ShowThing, i) => (
        <Blade key={t.id} t={t} now={r.now} i={i + 1} first={false} open={stood === t.id} onOpen={() => setOpen((o) => (o === t.id ? null : t.id))} onDone={() => {}} every={null} faded />
      ))}
    </div>
  );
}
