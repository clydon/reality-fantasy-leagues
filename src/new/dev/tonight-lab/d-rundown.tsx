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
import { countdown, first, nth, tribesOf, winnersOf, type Lab } from "./data";
import { ArtField, Due, FinalsLine, GlassBar, OutPlate, Photo, Tag, WatchRow } from "./parts";

export function RundownDirection({ show, lab, open }: { show: ShowData; lab: Lab; open: (name: string) => void }) {
  const seasonId = show.header!.seasonId;
  const now = useNow(true);
  const night = lab.next?.at ? countdown(lab.next.at, now) : null;
  const last = lab.last;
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
        <WatchRow n={lab.next.n} sub={lab.stage === "pre" ? `In ${night?.big} · a clock beside your TV, the couch in step` : "Opens at airtime"} />
      </>
    ),
  };
  const lastSeg = last && {
    key: "last",
    time: lab.stage === "after" ? "Last night" : lab.stage === "complete" ? "The finale" : "Previously",
    title: `Episode ${last.number}`,
    body: <Episode lab={lab} open={open} />,
  };
  const seasonSeg = { key: "season", time: lab.stage === "complete" ? `${lab.show.total} episodes` : `${lab.show.total - (lab.last?.number ?? 0)} to go`, title: "The season", body: <Season lab={lab} open={open} /> };
  if (lab.stage === "pre") segs.push(nowSeg, ...(nextSeg ? [nextSeg] : []), ...(lastSeg ? [lastSeg] : []), seasonSeg);
  // Now always leads (the critique: an order that flips by stage is a rundown you relearn every week).
  else if (lab.stage === "after") segs.push(nowSeg, ...(lastSeg ? [lastSeg] : []), ...(nextSeg ? [nextSeg] : []), seasonSeg);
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
          <p className="mt-1.5 type-row text-white/85">
            Season {lab.show.season} · {lab.stage === "complete" ? "complete" : `${lab.stillIn.length} still in`}
          </p>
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

/** An episode in the rundown: who left (the Out plate), then immunity and reward, the night's best, one connected group. */
function Episode({ lab, open }: { lab: Lab; open: (name: string) => void }) {
  const e = lab.last!;
  const ws = winnersOf(e).filter((w) => w.faces.length);
  const best = e.scorers?.slice(0, 3) ?? [];
  return (
    <div className="flex flex-col gap-2.5">
      {(e.out ?? []).filter((c) => c.place !== 1).map((c) => (
        <OutPlate key={c.id} c={c} onOpen={() => open(c.name)} narrow />
      ))}
      {(ws.length > 0 || best.length > 0) && (
        <dl className="overflow-hidden rounded-[4px] bg-card [&>*+*]:border-t [&>*+*]:border-border">
          {ws.map((w) => (
            <div key={w.label} className="flex min-h-12 items-center gap-3 px-3 py-1.5">
              <dt className="w-[68px] flex-none type-label text-muted-foreground">{w.label}</dt>
              <dd className="flex min-w-0 flex-1 items-center gap-2">
                {w.faces.slice(0, 2).map((f) => (
                  <Photo key={f.id} c={f} size={28} />
                ))}
                <span className="truncate type-row">{w.names.join(", ")}</span>
              </dd>
            </div>
          ))}
          {best.length > 0 && (
            <div className="flex min-h-12 items-center gap-3 px-3 py-1.5">
              <dt className="w-[68px] flex-none type-label text-muted-foreground">Top</dt>
              <dd className="flex min-w-0 flex-1 items-center gap-3">
                {best.slice(0, 2).map((x) => (
                  <span key={x.name} className="flex min-w-0 items-center gap-1.5">
                    <Photo c={{ name: x.name, photo: x.photo, tribe: null }} size={24} />
                    <span className="truncate text-detail font-semibold">{first(x.name)}</span>
                    <span className="type-num text-num-row">{x.points}</span>
                  </span>
                ))}
              </dd>
            </div>
          )}
        </dl>
      )}
    </div>
  );
}

/** The season at a glance: each tribe as a share of who's still in (one split bar, the tribes' colours), then the gone in order. */
function Season({ lab, open }: { lab: Lab; open: (name: string) => void }) {
  const tribes = tribesOf(lab.stillIn);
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
              Gone <span className="type-num text-num-row">{gone.length}</span> of {total}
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
