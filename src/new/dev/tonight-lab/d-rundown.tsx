"use client";

// Direction D, "The rundown" (the Impeccable-only Tonight pass: Impeccable's own pick, the Broadcast Rundown structure, raised by the
// wayfinding sign's discipline: one band per decision, only the choices ahead). Tonight as the night's running order: a time rail
// down the left, each segment a slanted band with its time, in the order the night happens. Before an episode: Now (your moves), the
// episode at its hour, Previously, the season. After one: Last night first. At the end: the finale, the season's whole story, your
// games in one line. The rail's order is the page's order; nothing on it is a card of a game.
import type { ReactNode } from "react";
import { useNow } from "../../ui/bars";
import { useMe } from "../../session";
import { Avatar } from "../../ui/bars";
import type { ShowData } from "../../screens/show-space";
import { countdown, first, nth, tribesOf, whereWords, type Lab } from "./data";
import { ArtField, Due, FinalsLine, GlassBar, Photo, Tag, WatchRow } from "./parts";
import { RecapPager } from "./recap-pager";

export function RundownDirection({ show, lab, open }: { show: ShowData; lab: Lab; open: (name: string) => void }) {
  const seasonId = show.header!.seasonId;
  const now = useNow(true);
  const night = lab.next?.at ? countdown(lab.next.at, now) : null;
  const last = lab.last;
  const where = whereWords(lab, now);
  const when = (at: number | null) => (at ? new Date(at).toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit" }) : "");
  const segs: { key: string; time: string; title: string; live?: boolean; body: ReactNode }[] = [];
  const nowSeg = { key: "now", time: "Now", title: lab.stage === "complete" ? "The season is over" : "Before you watch", live: show.movesDue > 0, body: <Due show={show} /> };
  const nextSeg = lab.next && {
    key: "next",
    time: lab.stage === "pre" ? (night?.small ?? "") : when(lab.next.at),
    title: `Episode ${lab.next.n}`,
    body: (
      <>
        <WhoWatches show={show} />
        <WatchRow n={lab.next.n} sub={night ? `Opens at ${night.small} · a clock beside your TV, the couch in step` : "Opens at airtime"} />
      </>
    ),
  };
  const lastSeg = last && {
    key: "last",
    time: lab.stage === "after" ? "Last night" : lab.stage === "complete" ? "The finale" : "Previously",
    title: `Episode ${last.number}`,
    // The episode led by its write-up, earlier ones a swipe back (the pager spans the rail's column and the page's right edge).
    body: <RecapPager lab={lab} open={open} className="-mx-4" />,
  };
  // How much is left only when the season's length is known (a listing without it says what's been seen).
  const known = !!show.header?.episodeCount;
  const seasonSeg = { key: "season", time: lab.stage === "complete" ? `${lab.show.total} episodes` : known ? `${lab.show.total - (lab.last?.number ?? 0)} to go` : `${lab.seen.length} seen`, title: "The season", body: <Season lab={lab} open={open} people={show.words.people} /> };
  // Now leads whenever something's yours to do; someone who only watches (nothing ever due) starts on the episodes.
  const lead = show.movesDue > 0 || !lab.watcher ? [nowSeg] : [];
  if (lab.stage === "pre") segs.push(...lead, ...(nextSeg ? [nextSeg] : []), ...(lastSeg ? [lastSeg] : []), seasonSeg);
  // Now always leads (the critique: an order that flips by stage is a rundown you relearn every week).
  else if (lab.stage === "after") segs.push(...lead, ...(lastSeg ? [lastSeg] : []), ...(nextSeg ? [nextSeg] : []), seasonSeg);
  else
    segs.push(
      { key: "winner", time: "The winner", title: lab.winner?.name ?? "The winner", body: <Winner lab={lab} open={open} /> },
      { key: "games", time: "Your games", title: "Final", body: <FinalsLine lab={lab} seasonId={seasonId} /> },
      ...(lastSeg ? [lastSeg] : []),
      seasonSeg
    );
  return (
    <>
      <ArtField show={show} wash="side" className="min-h-[176px] pb-3">
        <GlassBar />
        <div className="px-4 pt-6">
          <h1 className="type-title">{lab.show.name}</h1>
          <p className="mt-1.5 type-row text-white/85">Season {lab.show.season}</p>
          {/* The first answer: where you are, then what's next and when (the user, 2026-12-21). */}
          <p className="mt-4 type-row font-bold text-white">{where.watched}</p>
          {where.next && (
            <p className="type-row text-white/85">
              {where.next}
              {where.when ? ` · ${where.when}` : ""}
            </p>
          )}
        </div>
      </ArtField>
      <ol className="relative mt-2" data-rundown>
        <i aria-hidden className="absolute bottom-6 left-[27px] top-3 w-[2px] bg-border" />
        {segs.map((s, i) => (
          <li key={s.key} className="relative pb-6 pl-[52px] pr-4">
            <span aria-hidden className={`absolute left-[22px] top-[9px] size-3 rounded-[2px] ${i === 0 ? "bg-foreground" : "bg-edge"} ring-4 ring-background`} />
            <Band time={s.time} title={s.title} lead={i === 0} />
            <div className={s.key === "now" ? "-mx-4 -ml-[52px] mt-2" : "mt-3"}>{s.body}</div>
          </li>
        ))}
      </ol>
    </>
  );
}

/** A segment's band: its time as a slanted tag, its title in the broadcast caps (the lead segment's larger). */
function Band({ time, title, lead }: { time: string; title: string; lead: boolean }) {
  return (
    <div className="flex flex-col items-start gap-1.5">
      <Tag tone="quiet">{time}</Tag>
      <h2 className={`${lead ? "type-title" : "type-section"} leading-[.9]`} style={lead ? { fontSize: 40 } : undefined}>
        {title}
      </h2>
    </div>
  );
}

/** Who's watching the episode with you: the couch's faces at its mark (caught up) and the rest, one line. */
function WhoWatches({ show }: { show: ShowData }) {
  const me = useMe();
  const mine = show.seenThrough ?? 0;
  const people = (show.people ?? []).filter((p) => p.userId !== me.id && (p.watching || p.playing.length));
  const ready = people.filter((p) => (p.seen ?? 0) >= mine);
  const behind = people.filter((p) => (p.seen ?? 0) < mine);
  if (!people.length) return null;
  return (
    <div className="mb-1 flex items-center gap-2.5">
      <span className="flex">
        {ready.map((p, i) => (
          <span key={p.userId} className={`rounded-[3px] shadow-[0_0_0_2px_var(--background)] ${i ? "-ml-1.5" : ""}`}>
            <Avatar id={p.userId} name={p.name} size={26} />
          </span>
        ))}
      </span>
      <span className="type-small text-muted-foreground">
        {ready.length ? `${ready.map((p) => first(p.name)).join(", ")} caught up` : ""}
        {behind.length ? `${ready.length ? " · " : ""}${behind.map((p) => first(p.name)).join(", ")} behind` : ""}
      </span>
    </div>
  );
}


/** The season at a glance: each tribe as a share of who's still in (one split bar, the tribes' colours), then the gone in order. */
function Season({ lab, open, people }: { lab: Lab; open: (name: string) => void; people: string }) {
  // A show with no groups (a crew) is one band in the show's own word.
  const tribes = tribesOf(lab.stillIn).map((t) => (t.name === "—" ? { ...t, name: people } : t));
  const gone = lab.cast.filter((c) => c.left && !c.won).sort((a, b) => (b.place ?? 0) - (a.place ?? 0));
  const total = lab.cast.length || 1;
  return (
    <div>
      {lab.stage !== "complete" && (
        <>
          <div className="flex h-[10px] w-full gap-[3px]">
            {tribes.map((t) => (
              <i key={t.name} className="h-full [clip-path:polygon(5px_0,100%_0,calc(100%_-_5px)_100%,0_100%)] first:[clip-path:polygon(0_0,100%_0,calc(100%_-_5px)_100%,0_100%)]" style={{ flex: t.people.length, background: t.colour ?? "var(--edge)" }} />
            ))}
            <i className="h-full bg-secondary [clip-path:polygon(5px_0,100%_0,100%_100%,0_100%)]" style={{ flex: gone.length }} />
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
            {tribes.map((t) => (
              <span key={t.name} className="type-small">
                <b className="font-semibold">{t.name}</b> <span className="type-num text-num-row">{t.people.length}</span>
              </span>
            ))}
            <span className="type-small text-muted-foreground">
              {gone.length ? (
                <>
                  Gone <span className="type-num text-num-row">{gone.length}</span> of {total}
                </>
              ) : (
                "Nobody's gone"
              )}
            </span>
          </div>
        </>
      )}
      <div className="mt-3 grid grid-cols-6 gap-1.5">
        {gone.map((c) => (
          <button key={c.id} type="button" onClick={() => open(c.name)} className="nd-press" aria-label={`${c.name}, ${c.place ? nth(c.place) : "out"}`}>
            <Photo c={c} gone className="aspect-square w-full" />
          </button>
        ))}
      </div>
    </div>
  );
}

/** The winner at the season's end: their photo, the green Sole Survivor tag, how far they came. */
function Winner({ lab, open }: { lab: Lab; open: (name: string) => void }) {
  const w = lab.winner;
  if (!w) return null;
  return (
    <button type="button" onClick={() => open(w.name)} className="nd-press grid w-full grid-cols-[120px_1fr] overflow-hidden rounded-[3px] bg-plate text-left shadow-plate">
      <Photo c={w} className="h-[132px] w-full" />
      <span className="flex flex-col justify-center gap-1.5 p-3.5">
        <Tag tone="good" className="self-start">
          Sole Survivor
        </Tag>
        <small className="type-small text-plate-muted">
          {w.tribe ? `${w.tribe.name} · ` : ""}outlasted {lab.cast.length - 1} over {lab.show.total} episodes
        </small>
      </span>
    </button>
  );
}
