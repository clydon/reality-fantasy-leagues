"use client";

// Direction C, "The cover" (the Impeccable-only Tonight pass: the Cover Story structure, raised by the type specimen's discipline:
// hierarchy by scale contrast alone). One picture owns the first view, chosen by the stage: before an episode, the show's art and
// the hour it airs; after one, the face of who left; at the end, the winner. Under the cover, the move, then everything else small:
// the rest of the episode in a line or two, the season as one ribbon of faces in the order they went.
import { Avatar, useNow } from "../../ui/bars";
import { useMe } from "../../session";
import type { ShowData } from "../../screens/show-space";
import { countdown, first, nth, whereWords, type Lab, type LabCast } from "./data";
import { RecapPager } from "./recap-pager";
import { ArtField, Due, FinalsLine, GlassBar, Photo, Tag, WatchRow } from "./parts";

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
  const answer = [where.watched, where.next && where.when ? `${where.next} · ${where.when}` : where.next].filter(Boolean).join(" · ");
  return (
    <>
      {lab.stage === "pre" && lab.next ? (
        <ArtField show={show} wash="low" className="flex min-h-[468px] flex-col" position="62% 25%">
          <GlassBar />
          <div className="mt-auto px-4 pb-5">
            <p className="type-caption text-row tracking-[0.06em] text-white/85">
              {lab.show.name} · Season {lab.show.season}
            </p>
            <h1 className="type-title mt-2" style={COVER}>
              Episode {lab.next.n}
            </h1>
            <div className="mt-3 flex items-end justify-between gap-3">
              <span className="type-caption text-headline-card leading-none">Tonight {night?.small}</span>
              <span className="type-score text-num-lead leading-none tabular-nums">{night?.big}</span>
            </div>
            <p className="mt-3 type-row text-white/85">{where.watched}</p>
          </div>
        </ArtField>
      ) : lab.stage === "complete" && lab.winner ? (
        <Portrait c={lab.winner} tag={<Tag tone="good">Sole Survivor</Tag>} name={lab.winner.name} line={`${lab.show.name} ${lab.show.season} · outlasted ${lab.cast.length - 1} · ${where.watched}`} onOpen={() => open(lab.winner!.name)} />
      ) : outs.length === 1 ? (
        <Portrait c={outs[0]} tag={<Tag tone="live">Out · Episode {last!.number}</Tag>} name={outs[0].name} line={answer} onOpen={() => open(outs[0].name)} />
      ) : outs.length > 1 ? (
        <Pair outs={outs} n={last!.number} line={answer} open={open} />
      ) : (
        <ArtField show={show} wash="low" className="flex min-h-[468px] flex-col" position="62% 25%">
          <GlassBar />
          <div className="mt-auto px-4 pb-5">
            <p className="type-caption text-row tracking-[0.06em] text-white/85">
              {lab.show.name} · Episode {last?.number ?? ""}
            </p>
            <h1 className="type-title mt-2 [text-wrap:balance]" style={{ fontSize: 46, lineHeight: 0.92 }}>
              {last?.headline ?? (last ? `Episode ${last.number}` : lab.show.name)}
            </h1>
            <p className="mt-3 type-row text-white/85">{answer}</p>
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
function Portrait({ c, tag, name, line, onOpen }: { c: LabCast | NonNullable<NonNullable<Lab["last"]>["out"]>[number]; tag: React.ReactNode; name: string; line: string; onOpen: () => void }) {
  const [a, ...b] = name.split(" ");
  return (
    <div className="dark relative isolate overflow-hidden text-white">
      <button type="button" onClick={onOpen} aria-label={`${name}: open`} className="absolute inset-0 -z-[2] block">
        {c.photo && (
          // eslint-disable-next-line @next/next/no-img-element -- the cast's own photos
          <img src={c.photo} alt="" className="size-full object-cover object-[50%_20%]" />
        )}
      </button>
      <span aria-hidden className="pointer-events-none absolute inset-0 -z-[1]" style={{ background: "linear-gradient(180deg, rgba(11,14,21,.35) 0%, rgba(11,14,21,0) 18%, rgba(11,14,21,0) 42%, rgba(11,14,21,.78) 70%, var(--background) 100%)" }} />
      {c.tribe?.colour && <i aria-hidden className="pointer-events-none absolute inset-x-0 top-[calc(100%-3px)] h-[3px]" style={{ background: c.tribe.colour }} />}
      <GlassBar />
      <div className="pointer-events-none px-4 pb-5 pt-[236px]">
        {tag}
        <h1 className="type-title mt-2.5" style={COVER}>
          {a}
          {b.length > 0 && <span className="block">{b.join(" ")}</span>}
        </h1>
        <p className="mt-2.5 type-row text-white/85">{line}</p>
      </div>
    </div>
  );
}

/** Two or more who left the same night (a double boot): their faces side by side as the cover, the names stacked in the cover's type. */
function Pair({ outs, n, line, open }: { outs: NonNullable<NonNullable<Lab["last"]>["out"]>; n: number; line: string; open: (name: string) => void }) {
  return (
    <div className="dark relative isolate overflow-hidden text-white">
      <div className="absolute inset-0 -z-[2] grid" style={{ gridTemplateColumns: `repeat(${Math.min(outs.length, 3)}, 1fr)` }}>
        {outs.slice(0, 3).map((c) => (
          <button key={c.id} type="button" onClick={() => open(c.name)} aria-label={`${c.name}: open`} className="relative block overflow-hidden">
            {c.photo && (
              // eslint-disable-next-line @next/next/no-img-element -- the cast's own photos
              <img src={c.photo} alt="" className="size-full object-cover object-[50%_20%]" />
            )}
          </button>
        ))}
      </div>
      <span aria-hidden className="pointer-events-none absolute inset-0 -z-[1]" style={{ background: "linear-gradient(180deg, rgba(11,14,21,.35) 0%, rgba(11,14,21,0) 18%, rgba(11,14,21,0) 40%, rgba(11,14,21,.8) 68%, var(--background) 100%)" }} />
      <GlassBar />
      <div className="pointer-events-none px-4 pb-5 pt-[236px]">
        <Tag tone="live">{`Out · Episode ${n} · ${outs.length} gone`}</Tag>
        <h1 className="type-title mt-2.5" style={{ fontSize: outs.length > 2 ? 40 : 52, lineHeight: 0.9 }}>
          {outs.map((c) => (
            <span key={c.id} className="block">
              {c.name}
            </span>
          ))}
        </h1>
        <p className="mt-2.5 type-row text-white/85">{line}</p>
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

/** The couch under the cover, in one line: their faces where they are, and who's with you (the critique: a cover with no couch). */
function CouchLine({ show, lab }: { show: ShowData; lab: Lab }) {
  const me = useMe();
  const mine = show.seenThrough ?? 0;
  const people = (show.people ?? []).filter((p) => p.userId !== me.id && (p.watching || p.playing.length));
  if (!people.length) return null;
  const level = people.filter((p) => (p.seen ?? 0) >= mine);
  const behind = people.filter((p) => (p.seen ?? 0) < mine);
  const done = lab.stage === "complete";
  return (
    <div className="flex items-center gap-2.5 px-4 pb-1 pt-3">
      <span className="flex flex-none">
        {people.map((p, i) => (
          <span key={p.userId} className={`rounded-[3px] shadow-[0_0_0_2px_var(--background)] ${i ? "-ml-1.5" : ""} ${(p.seen ?? 0) < mine ? "opacity-50" : ""}`}>
            <Avatar id={p.userId} name={p.name} size={24} />
          </span>
        ))}
      </span>
      <span className="min-w-0 type-small text-muted-foreground">
        {[level.length ? `${level.map((p) => first(p.name)).join(", ")} ${done ? "saw the finale" : `with you on ${mine}`}` : null, behind.length ? `${behind.map((p) => first(p.name)).join(", ")} behind` : null].filter(Boolean).join(" · ")}
      </span>
    </div>
  );
}
