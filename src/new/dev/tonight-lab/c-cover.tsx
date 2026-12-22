"use client";

// Direction C, "The cover" (the Impeccable-only Tonight pass: the Cover Story structure, raised by the type specimen's discipline:
// hierarchy by scale contrast alone). One picture owns the first view, chosen by the stage: before an episode, the show's art and
// the hour it airs; after one, the face of who left; at the end, the winner. Under the cover, the move, then everything else small:
// the rest of the episode in a line or two, the season as one ribbon of faces in the order they went.
import { useNow } from "../../ui/bars";
import type { ShowData } from "../../screens/show-space";
import { countdown, nth, whereWords, type Lab, type LabCast } from "../../show/tonight/data";
import { RecapPager } from "./recap-pager";
import { ArtField, CouchLine, Due, FinalsLine, GlassBar, MarkDoor, Photo, RollWords, Tag, WatchRow } from "../../show/tonight/parts";
import { m } from "@/components/motion";
import { AMBIENT, ColourShift, Draw, EASE, Enter, Rise, STEP, T, Ticker, useLook } from "../../show/tonight/motion";

// The cover's one line of display type: past the scale's 48px title on purpose (a proposal; were it chosen, it becomes a named step).
const COVER = { fontSize: 76, lineHeight: 0.84 } as const;

export function CoverDirection({ show, lab, open }: { show: ShowData; lab: Lab; open: (name: string) => void }) {
  const seasonId = show.header!.seasonId;
  const now = useNow(true);
  const night = lab.next?.at ? countdown(lab.next.at, now) : null;
  const last = lab.last;
  const where = whereWords(lab, now);
  // The cover after an episode is who left in it: one face, two side by side, or (nobody left: Below Deck, a quiet week) the episode
  // itself, its headline over the show's art. The finale's finalists and winner never read as gone (the winner's cover is her own).
  const outs = (last?.out ?? []).filter((c) => c.knocked);
  const rest = where.next && where.when ? `${where.next} · ${where.when}` : where.next;
  // The answer on every cover is the door to Where you are (the critique: after an episode it was plain text, so a wrong mark had no
  // way back exactly when it mattered), its number rolling; what's next is its own line under it, no longer one run-on line.
  const answer = (
    <>
      <MarkDoor show={show} className="pointer-events-auto mt-2 text-white">
        <RollWords text={where.watched} delay={0.6} />
      </MarkDoor>
      {rest && <p className="type-small text-white/80">{rest}</p>}
    </>
  );
  return (
    <>
      {lab.stage === "pre" && lab.next ? (
        <ArtField show={show} wash="low" className="flex min-h-[468px] flex-col" position="62% 25%">
          <GlassBar />
          <div className="mt-auto px-4 pb-5">
            <Enter y={6}>
              <p className="type-caption text-row tracking-[0.06em] text-white/85">
                {lab.show.name} · Season {lab.show.season}
              </p>
            </Enter>
            <h1 className="type-title mt-2" style={COVER}>
              <Rise delay={0.1} duration={0.52}>
                Episode {lab.next.n}
              </Rise>
            </h1>
            <Enter delay={0.3} y={8} className="mt-3 flex items-end justify-between gap-3">
              <span className="type-caption text-headline-card leading-none">Tonight {night?.small}</span>
              {/* The minutes roll over as they pass (a change, once a minute: never a loop for attention). */}
              <Ticker value={night?.big ?? ""} className="type-score text-num-lead leading-none tabular-nums" />
            </Enter>
            <Enter delay={0.38} y={6}>
              <MarkDoor show={show} className="mt-2 text-white/85">
                <RollWords text={where.watched} delay={0.5} />
              </MarkDoor>
            </Enter>
          </div>
        </ArtField>
      ) : lab.stage === "complete" && lab.winner ? (
        <Portrait
          c={lab.winner}
          shift="bloom"
          tag={<Tag tone="good">Sole Survivor</Tag>}
          name={lab.winner.name}
          line={
            <>
              <p className="mt-2.5 type-row text-white/85">{`${lab.show.name} ${lab.show.season} · outlasted ${lab.cast.length - 1}`}</p>
              <MarkDoor show={show} className="pointer-events-auto text-white/85">
                <RollWords text={where.watched} delay={0.6} />
              </MarkDoor>
            </>
          }
          onOpen={() => open(lab.winner!.name)}
        />
      ) : outs.length === 1 ? (
        <Portrait c={outs[0]} shift="drain" tag={<Tag tone="live">Out · Episode {last!.number}</Tag>} name={outs[0].name} line={answer} onOpen={() => open(outs[0].name)} />
      ) : outs.length > 1 ? (
        <Pair outs={outs} n={last!.number} line={answer} open={open} />
      ) : (
        <ArtField show={show} wash="low" className="flex min-h-[468px] flex-col" position="62% 25%">
          <GlassBar />
          <div className="mt-auto px-4 pb-5">
            <Enter y={6}>
              <p className="type-caption text-row tracking-[0.06em] text-white/85">
                {lab.show.name} · Episode {last?.number ?? ""}
              </p>
            </Enter>
            <Enter delay={0.1} y={22} duration={0.56}>
              <h1 className="type-title mt-2 [text-wrap:balance]" style={{ fontSize: 46, lineHeight: 0.92 }}>
                {last?.headline ?? (last ? `Episode ${last.number}` : lab.show.name)}
              </h1>
            </Enter>
            <Enter delay={0.34} y={8}>
              {answer}
            </Enter>
          </div>
        </ArtField>
      )}
      <CouchLine show={show} lab={lab} />
      <div className="mt-1">
        <Due show={show} />
      </div>
      {lab.stage === "complete" && (
        <div className="mt-3 px-4">
          <FinalsLine lab={lab} seasonId={seasonId} />
        </div>
      )}
      {lab.next && lab.stage !== "complete" && (
        <div className="mt-1 px-4">
          <WatchRow n={lab.next.n} sub={night ? `Opens at ${night.small} · the couch's reactions in step with yours` : "Opens at airtime"} />
        </div>
      )}
      {last && (
        <section className="mt-6">
          <h2 className="px-4 type-section">Previously</h2>
          <RecapPager lab={lab} open={open} className="mt-3" />
        </section>
      )}
      <Ribbon lab={lab} open={open} />
    </>
  );
}

/** A face as the cover: the photo full width, washed at its foot, the tag, the name in the cover's size, one line. */
function Portrait({ c, tag, name, line, onOpen, shift }: { c: LabCast | NonNullable<NonNullable<Lab["last"]>["out"]>[number]; tag: React.ReactNode; name: string; line: React.ReactNode; onOpen: () => void; shift: "drain" | "bloom" }) {
  const [a, ...b] = name.split(" ");
  return (
    <div className="dark relative isolate overflow-hidden text-white">
      <button type="button" onClick={onOpen} aria-label={`${name}: open`} className="absolute inset-0 -z-[2] block overflow-hidden">
        {c.photo && (
          <CoverPhoto>
            <ColourShift src={c.photo} mode={shift} delay={shift === "drain" ? 0.6 : 0.4} to={shift === "drain" ? 0.16 : 1} className="relative size-full" imgClassName="object-[50%_20%]" />
          </CoverPhoto>
        )}
      </button>
      <span aria-hidden className="pointer-events-none absolute inset-0 -z-[1]" style={{ background: "linear-gradient(180deg, rgba(11,14,21,.35) 0%, rgba(11,14,21,0) 18%, rgba(11,14,21,0) 42%, rgba(11,14,21,.78) 70%, var(--background) 100%)" }} />
      {c.tribe?.colour && <Draw className="pointer-events-none absolute inset-x-0 top-[calc(100%-3px)] h-[3px]" style={{ background: c.tribe.colour }} delay={0.5} />}
      <GlassBar />
      <div className="pointer-events-none px-4 pb-5 pt-[236px]">
        <Enter delay={0.12} x={-24}>
          {tag}
        </Enter>
        <h1 className="type-title mt-2.5" style={COVER}>
          <Rise delay={0.18}>{a}</Rise>
          {b.length > 0 && <Rise delay={0.18 + STEP.standard}>{b.join(" ")}</Rise>}
        </h1>
        <Enter delay={0.42} y={8}>
          {line}
        </Enter>
      </div>
    </div>
  );
}

/** The cover's photo settling into its frame (the ambient layer under the news: slower than anything on it, never a loop). */
function CoverPhoto({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  const { look } = useLook();
  return (
    <m.span
      className="block size-full"
      initial={look === "news" ? { scale: 1.08, opacity: 0 } : look === "reduced" ? { opacity: 0 } : false}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ scale: { duration: AMBIENT, delay, ease: EASE }, opacity: { duration: look === "reduced" ? T.quick : T.standard, delay, ease: EASE } }}
    >
      {children}
    </m.span>
  );
}

/** Two or more who left the same night (a double boot): their faces side by side as the cover, the names stacked in the cover's type. */
function Pair({ outs, n, line, open }: { outs: NonNullable<NonNullable<Lab["last"]>["out"]>; n: number; line: React.ReactNode; open: (name: string) => void }) {
  return (
    <div className="dark relative isolate overflow-hidden text-white">
      <div className="absolute inset-0 -z-[2] grid" style={{ gridTemplateColumns: `repeat(${Math.min(outs.length, 3)}, 1fr)` }}>
        {outs.slice(0, 3).map((c, i) => (
          <button key={c.id} type="button" onClick={() => open(c.name)} aria-label={`${c.name}: open`} className="relative block overflow-hidden">
            {c.photo && (
              <CoverPhoto delay={i * 0.12}>
                <ColourShift src={c.photo} mode="drain" delay={0.6} to={0.16} className="relative size-full" imgClassName="object-[50%_20%]" />
              </CoverPhoto>
            )}
          </button>
        ))}
      </div>
      <span aria-hidden className="pointer-events-none absolute inset-0 -z-[1]" style={{ background: "linear-gradient(180deg, rgba(11,14,21,.35) 0%, rgba(11,14,21,0) 18%, rgba(11,14,21,0) 40%, rgba(11,14,21,.8) 68%, var(--background) 100%)" }} />
      <GlassBar />
      <div className="pointer-events-none px-4 pb-5 pt-[236px]">
        <Enter delay={0.12} x={-24}>
          <Tag tone="live">{`Out · Episode ${n} · ${outs.length} gone`}</Tag>
        </Enter>
        <h1 className="type-title mt-2.5" style={{ ...COVER, fontSize: outs.length > 2 ? 52 : COVER.fontSize }}>
          {outs.map((c, i) => (
            <Rise key={c.id} delay={0.18 + i * STEP.standard}>
              {c.name.split(" ")[0]}
            </Rise>
          ))}
        </h1>
        <Enter delay={0.3} y={6}>
          <p className="mt-1.5 type-row text-white/85">{outs.map((c) => c.name).join(" and ")}</p>
        </Enter>
        <Enter delay={0.42} y={8}>
          {line}
        </Enter>
      </div>
    </div>
  );
}

/** The season as one ribbon: everyone in the order they went (the latest at the right), then who's still in, ringed in light. */
function Ribbon({ lab, open }: { lab: Lab; open: (name: string) => void }) {
  const gone = lab.cast.filter((c) => c.left && !c.won).sort((a, b) => (b.place ?? 0) - (a.place ?? 0));
  const still = lab.stage === "complete" ? (lab.winner ? [lab.winner] : []) : lab.stillIn;
  return (
    <section className="mt-7 px-4">
      <div className="flex items-baseline justify-between">
        <h2 className="type-section">The season</h2>
        <span className="type-small text-muted-foreground">
          {lab.stage === "complete" ? `${lab.cast.length} castaways, in the order they went` : `${gone.length} gone · ${lab.stillIn.length} in`}
        </span>
      </div>
      <div className="mt-3 grid grid-cols-6 gap-1.5">
        {gone.map((c) => (
          <button key={c.id} type="button" onClick={() => open(c.name)} className="nd-press" aria-label={`${c.name}, ${c.place ? `${nth(c.place)}` : "out"}`}>
            <Photo c={c} gone className="aspect-square w-full" />
          </button>
        ))}
        {still.map((c) => (
          <button key={c.id} type="button" onClick={() => open(c.name)} className="nd-press" aria-label={c.won ? `${c.name}, the winner` : `${c.name}, still in`}>
            <Photo c={c} className="aspect-square w-full" />
          </button>
        ))}
      </div>
    </section>
  );
}
