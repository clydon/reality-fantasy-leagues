"use client";

// Round 3, staging 3: The line-up. Prime Time's forward slant at the size of the page: every show is a blade of its own art, cut on the
// lean, stacked like a night's line-up, with its name set as large as the blade can hold. State is place in the stack and how far a
// blade is open: the first is wide open, the rest are pictures and names, and a tap opens one where it stands. On opening the blades wipe
// in and the one that changed steps forward. Dev only.
import { useState } from "react";
import { m, AnimatePresence } from "@/components/motion";
import { Act, actOf, Art, byWords, Door, EASE, Here, Invite, Life, Said, Track, useLive, useNews, Waits, whenWords, type R3, type ShowThing, type Thing } from "./kit";
import { NewMark, useQueue, wordOf } from "./premiere";
import { Away, League, Mark, TeamFields, TeamSay } from "./teams";
import { Tail } from "./tail";

const CUT = 30;
const clip = (first: boolean) => (first ? `polygon(0 0, 100% 0, 100% calc(100% - ${CUT}px), 0 100%)` : `polygon(0 ${CUT}px, 100% 0, 100% calc(100% - ${CUT}px), 0 100%)`);

function Name({ children, size }: { children: string; size: number }) {
  return (
    <b className="type-title block [text-shadow:0_3px_22px_rgba(0,0,0,.55)]" style={{ fontSize: size, lineHeight: 0.8 }}>
      {children}
    </b>
  );
}
const nameOf = (t: ShowThing) => t.title.replace(/^The /, "");
/** The name as large as a line of it holds: one of the page's four sizes. */
const sizeOf = (name: string, first: boolean) => {
  const long = Math.max(...name.split(" ").map((w) => w.length));
  return first ? (long > 8 || name.includes(" ") ? 68 : 84) : name.length > 13 ? 38 : name.length > 10 ? 42 : 54;
};

/** The first blade: wide open, the poster's face over the show's name set huge, the hour, the one act. */
function First({ t, r, onDone, every, held }: { t: Thing; r: R3; onDone: () => void; every: number | null; held: boolean }) {
  const now = r.now;
  const live = useLive(t.kind === "team" ? t.game : ({ live: null } as never), every);
  const act = actOf(t, now, r.fresh);
  const s = t.kind === "show" ? t.show : null;
  return (
    <>
      <div className="absolute inset-0 overflow-hidden" style={{ clipPath: clip(true) }}>
        {t.kind === "show" ? (
          <Art t={t} kind="poster" position="50% 0%" className="absolute inset-x-0 top-[24px] h-[585px] w-full" />
        ) : (
          <>
            <TeamFields g={t.game} cloth={560} />
            <Mark s={t.game.away} size={216} className="absolute -left-3 top-[66px]" />
            <Mark s={t.game.home} size={216} className="absolute -right-3 top-[128px]" />
          </>
        )}
        <span aria-hidden className={`absolute inset-0 ${t.kind === "team" ? "bg-[linear-gradient(180deg,rgba(11,14,21,.6)_0%,transparent_24%,transparent_50%,rgba(11,14,21,.86)_92%)]" : "bg-[linear-gradient(180deg,rgba(11,14,21,.86)_4%,rgba(11,14,21,.3)_16%,transparent_26%,transparent_42%,rgba(11,14,21,.92)_64%,rgba(11,14,21,.98)_100%)]"}`} />
      </div>
      <Door t={t} className="absolute inset-0 block">
        <span className="sr-only">Open</span>
      </Door>
      <div className="pointer-events-none absolute inset-x-4 bottom-[50px] [&_a]:pointer-events-auto [&_button]:pointer-events-auto">
        {t.kind === "team" ? (
          <TeamSay t={t} now={now} live={live} size={live ? 96 : 84} held={held} />
        ) : (
          <>
            <Name size={sizeOf(nameOf(t), true)}>{nameOf(t)}</Name>
            <p className="mt-3 flex items-baseline gap-2.5">
              <b className="type-tab" style={{ fontSize: 26 }}>
                {r.fresh ? `${s!.latest} are out` : s!.ready && !t.due ? "Out now" : s!.next?.at ? whenWords(s!.next.at, now) : s!.over ? "Season over" : ""}
              </b>
              {!r.fresh && <span className="type-row text-white/85">Episode {s!.ready && !t.due ? s!.ready.n : (s!.next?.n ?? s!.total)}</span>}
            </p>
          </>
        )}
        {t.here.length > 0 && <Here here={t.here} word={live ? "is watching" : "is in"} className={`mt-2 ${t.kind === "team" ? "flex w-full justify-center" : ""}`} />}
        {act && <Act due={act} now={now} onDone={onDone} className="mt-3.5" />}
      </div>
    </>
  );
}

/** A blade in the stack: its picture and its name; a tap opens it to the line everyone stands on. */
function Rest({ t, r, open, onOpen, every, held }: { t: Thing; r: R3; open: boolean; onOpen: () => void; every: number | null; held: boolean }) {
  const now = r.now;
  const live = useLive(t.kind === "team" ? t.game : ({ live: null } as never), every);
  if (t.kind === "team")
    return (
      <>
        <div className="absolute inset-0 overflow-hidden" style={{ clipPath: clip(false) }}>
          <TeamFields g={t.game} cloth={360} />
          <Mark s={t.game.away} size={164} className="absolute -left-4 top-[14px]" />
          <Mark s={t.game.home} size={164} className="absolute -right-4 top-[4px]" />
          <span aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,transparent_40%,rgba(11,14,21,.6))]" />
        </div>
        <Door t={t} className="absolute inset-0 block">
          <span className="sr-only">Open</span>
        </Door>
        <div className="pointer-events-none absolute inset-x-5 bottom-[42px] [&_button]:pointer-events-auto">
          <TeamSay t={t} now={now} live={live} size={live ? 72 : 60} held={held} />
        </div>
      </>
    );
  const s = t.show;
  const name = nameOf(t);
  return (
    <>
      <div className="absolute inset-0 overflow-hidden" style={{ clipPath: clip(false) }}>
        {/* The backdrop, which never carries the show's name: the blade says it. */}
        <Art t={t} kind="back" position="60% 26%" className="absolute inset-0 size-full" />
        <span aria-hidden className="absolute inset-0 bg-[linear-gradient(90deg,rgba(11,14,21,.84)_0%,rgba(11,14,21,.46)_48%,transparent_82%)]" />
        {open && <span aria-hidden className="absolute inset-x-0 bottom-0 h-[180px] bg-[linear-gradient(180deg,transparent,rgba(11,14,21,.86))]" />}
      </div>
      <button type="button" onClick={onOpen} aria-expanded={open} className="absolute inset-0 text-left">
        <span className="sr-only">{name}</span>
      </button>
      <div className="pointer-events-none absolute left-4 right-4 [&_a]:pointer-events-auto [&_button]:pointer-events-auto" style={{ top: CUT + 16 }}>
        {t.moved ? <Life t={t} now={now} className="mb-3" /> : t.here.length ? <Here here={t.here} className="mb-2" /> : !t.mine ? <Invite t={t} className="mb-3" /> : null}
        <Name size={sizeOf(name, false)}>{name}</Name>
        <p className="mt-2.5 flex items-center gap-2 type-row">
          {t.mine && s.ready && <NewMark />}
          {wordOf(t, now)}
          <Waits t={t} />
          {t.due?.by && <span className="font-normal text-white/85">{`${t.due.title} ${byWords(t.due.by, now)}`}</span>}
        </p>
        <AnimatePresence>
          {open && (
            <m.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.32, delay: 0.08, ease: EASE }} className="mt-5">
              {t.said && !t.moved && <Said t={t} className="mb-4" />}
              <Track t={t} />
              <Door t={t} className="mt-3 inline-flex h-11 items-center rounded-[4px] bg-white/16 px-4 type-button backdrop-blur-sm">
                {t.mine && s.ready ? `Watch Episode ${s.ready.n}` : "Open"}
              </Door>
            </m.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}

const tall = (t: Thing) => (t.kind === "team" ? (t.game.live ? 274 : 244) : t.moved || t.here.length || !t.mine ? 212 : 158);

function Blade({ t, r, i, first = false, open = false, onOpen = () => {}, onDone = () => {}, every, held }: { t: Thing; r: R3; i: number; first?: boolean; open?: boolean; onOpen?: () => void; onDone?: () => void; every: number | null; held: boolean }) {
  const news = useNews();
  const more = t.kind === "show" && open ? 160 + (t.said && !t.moved ? 76 : 0) : 0;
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
      style={{ height: first ? 560 : tall(t) + more, marginTop: first ? undefined : -(CUT - 4), zIndex: 1 }}
    >
      {first ? <First t={t} r={r} onDone={onDone} every={every} held={held} /> : <Rest t={t} r={r} open={open} onOpen={onOpen} every={every} held={held} />}
    </m.section>
  );
}

export function Blades({ r, every, held }: { r: R3; every: number | null; held: boolean }) {
  const q = useQueue(r);
  const [open, setOpen] = useState<string | null>(null);
  const flip = (id: string) => setOpen((o) => (o === id ? null : id));
  return (
    <div data-r3="blades">
      <AnimatePresence initial={true} mode="popLayout">
        {[...(q.lead ? [q.lead] : []), ...q.rest].map((t, i) => (
          <Blade key={t.id} t={t} r={r} i={i} first={!i} open={open === t.id} onOpen={() => flip(t.id)} onDone={() => q.done(t.id)} every={every} held={held} />
        ))}
      </AnimatePresence>
      <Away r={r} className="mt-2" />
      <League r={r} className="mt-1" />
      {r.theirs.length > 0 && (
        <div data-r3-theirs={r.theirs.length} className="mt-4">
          <h2 className="mb-6 px-4 type-section">On the couch too</h2>
          {r.theirs.map((t, i) => (
            <Blade key={t.id} t={t} r={r} i={i + 1} open={open === t.id} onOpen={() => flip(t.id)} every={null} held={held} />
          ))}
        </div>
      )}
      <Tail r={r} look="blade" />
    </div>
  );
}
