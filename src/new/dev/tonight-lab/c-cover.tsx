"use client";

// Direction C, "The cover" (the Impeccable-only Tonight pass: the Cover Story structure, raised by the type specimen's discipline:
// hierarchy by scale contrast alone). One picture owns the first view, chosen by the stage: before an episode, the show's art and
// the hour it airs; after one, the face of who left; at the end, the winner. Under the cover, the move, then everything else small:
// the rest of the episode in a line or two, the season as one ribbon of faces in the order they went.
import { Avatar, useNow } from "../../ui/bars";
import { useMe } from "../../session";
import type { ShowData } from "../../screens/show-space";
import { countdown, first, nth, winnersOf, type Lab, type LabCast } from "./data";
import { ArtField, Due, FinalsLine, GlassBar, Photo, Tag, WatchRow } from "./parts";

// The cover's one line of display type: past the scale's 48px title on purpose (a proposal; were it chosen, it becomes a named step).
const COVER = { fontSize: 76, lineHeight: 0.84 } as const;

export function CoverDirection({ show, lab, open }: { show: ShowData; lab: Lab; open: (name: string) => void }) {
  const seasonId = show.header!.seasonId;
  const now = useNow(true);
  const night = lab.next?.at ? countdown(lab.next.at, now) : null;
  const last = lab.last;
  const out = last?.out?.[0] ?? null;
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
          </div>
        </ArtField>
      ) : lab.stage === "complete" && lab.winner ? (
        <Portrait c={lab.winner} tag={<Tag tone="good">Sole Survivor</Tag>} name={lab.winner.name} line={`${lab.show.name} ${lab.show.season} · outlasted ${lab.cast.length - 1} · ${lab.show.total} episodes`} onOpen={() => open(lab.winner!.name)} />
      ) : out ? (
        <Portrait c={out} tag={<Tag tone="live">Out · Episode {last!.number}</Tag>} name={out.name} line={[out.method, out.place ? `finished ${nth(out.place)}` : null, lab.next ? `next: Episode ${lab.next.n} ${night?.small ?? ""}` : null].filter(Boolean).join(" · ")} onOpen={() => open(out.name)} />
      ) : (
        <ArtField show={show} className="min-h-[300px]">
          <GlassBar />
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
      <div className="mt-5 px-4">
        {lab.stage === "pre" && out && (
          <Line label={`Previously · Episode ${last!.number}`}>
            <button type="button" onClick={() => open(out.name)} className="nd-press flex min-h-12 w-full items-center gap-3 text-left">
              <Photo c={out} size={40} gone />
              <span className="min-w-0 flex-1 type-row">
                {out.name} <span className="font-normal text-muted-foreground">{out.method?.toLowerCase() ?? "out"}{out.place ? `, ${nth(out.place)}` : ""}</span>
              </span>
            </button>
          </Line>
        )}
        {lab.stage !== "complete" && <AlsoLine lab={lab} />}
        {lab.stage === "pre" && lab.next && (
          <div className="border-t border-border">
            <WatchRow n={lab.next.n} sub="Opens at 8:00 PM · the couch's reactions in step with yours" />
          </div>
        )}
        {lab.stage === "after" && lab.next && (
          <div className="border-t border-border">
            <WatchRow n={lab.next.n} sub={`Next: Episode ${lab.next.n} · ${night?.small ?? ""}`} />
          </div>
        )}
      </div>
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

/** One quiet group: a label and what it holds, a hairline under. */
function Line({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-b border-border pb-2">
      <span className="type-label text-muted-foreground">{label}</span>
      <div className="mt-1">{children}</div>
    </div>
  );
}

/** The rest of the episode in a line: who won immunity and reward, who scored most. */
function AlsoLine({ lab }: { lab: Lab }) {
  const last = lab.last;
  if (!last) return null;
  const ws = winnersOf(last).filter((w) => w.faces.length);
  const top = last.scorers?.[0];
  if (!ws.length && !top) return null;
  return (
    <div className="flex items-stretch gap-0 border-b border-border py-3 [&>*+*]:border-l [&>*+*]:border-border [&>*+*]:pl-3 [&>*]:pr-3">
      {ws.map((w) => (
        <span key={w.label} className="flex min-w-0 flex-1 items-center gap-2">
          <Photo c={w.faces[0]} size={32} />
          <span className="min-w-0">
            <small className="block type-label text-muted-foreground">{w.label}</small>
            <b className="block truncate text-detail font-semibold">{w.names.map(first).join(", ")}</b>
          </span>
        </span>
      ))}
      {top && (
        <span className="flex min-w-0 flex-1 items-center gap-2">
          <Photo c={{ name: top.name, photo: top.photo, tribe: null }} size={32} />
          <span className="min-w-0">
            <small className="block type-label text-muted-foreground">Most points</small>
            <b className="block truncate text-detail font-semibold">
              {first(top.name)} <span className="type-num text-num-row">{top.points}</span>
            </b>
          </span>
        </span>
      )}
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
      <span className="min-w-0 truncate type-small text-muted-foreground">
        {[level.length ? `${level.map((p) => first(p.name)).join(", ")} ${done ? "saw the finale" : `with you on ${mine}`}` : null, behind.length ? `${behind.map((p) => first(p.name)).join(", ")} behind` : null].filter(Boolean).join(" · ")}
      </span>
    </div>
  );
}
