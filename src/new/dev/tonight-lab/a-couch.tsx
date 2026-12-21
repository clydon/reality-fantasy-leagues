"use client";

// Direction A, "The couch" (the Impeccable-only Tonight pass: the roll's lead, the Couch Living Room structure). The show is had with
// friends, so Tonight opens on the couch riding the season: every episode a tick across the art's foot, each one's boot under it,
// each person's face standing on the episode they're up to (the signature: the couch as a course over the season's terrain). Then
// what's yours to do, then the last episode as the couch had it (their words, their GIFs) before what happened in it.
import { MessageCircle } from "lucide-react";
import { useCouchChat } from "../../data";
import { useMe } from "../../session";
import { Avatar, useNow } from "../../ui/bars";
import { NavLink } from "../../nav";
import { paths } from "../../routes";
import { EpisodeGifStrip, showLabel } from "../../show/react";
import { NoRecap } from "../../show/episodes";
import { EpisodeExtras } from "../../show/night";
import { StatOfTheWeek, StatsCard } from "../../show/stats";
import type { ShowData } from "../../screens/show-space";
import { countdown, first, winnersOf, type Lab } from "./data";
import { ArtField, Due, FinalsLine, GlassBar, Head, OutPlate, Photo, Tag, WatchRow } from "./parts";

export function CouchDirection({ show, lab, open }: { show: ShowData; lab: Lab; open: (name: string) => void }) {
  const seasonId = show.header!.seasonId;
  const last = lab.last;
  const now = useNow(true);
  const night = lab.next?.at ? countdown(lab.next.at, now) : null;
  const ep = (n: number) => `Episode ${n}`;
  const lastBlock = last && <LastOnTheCouch show={show} lab={lab} />;
  const happened = last && (
    <section className="mt-7 px-4">
      <Head aside={ep(last.number)}>What happened</Head>
      <div className="mt-3 flex flex-col gap-2.5">
        {/* The winner is never "out": the crowned card carries her (Red Is For Leaving). */}
        {(last.out ?? []).filter((c) => c.place !== 1).map((c) => (
          <OutPlate key={c.id} c={c} onOpen={() => open(c.name)} />
        ))}
        <Winners lab={lab} />
        {!last.summary && <NoRecap n={last.number} />}
        <StatOfTheWeek seasonId={seasonId} show={show} />
        <EpisodeExtras show={show} n={last.number} />
      </div>
    </section>
  );
  return (
    <>
      <ArtField show={show} wash="side" className="min-h-[352px] pb-4">
        <GlassBar />
        <div className="px-4 pt-5">
          <h1 className="type-title [text-shadow:0_2px_20px_rgba(0,0,0,.45)]">{lab.show.name}</h1>
          <p className="mt-1.5 type-row text-white/85">Season {lab.show.season}</p>
        </div>
        <CouchTrack show={show} lab={lab} />
      </ArtField>
      {/* The night's one line: when, and who's in for it. */}
      {lab.stage !== "complete" && lab.next && (
        <div className="flex items-end justify-between gap-3 px-4 pt-1">
          <span>
            <b className="type-caption block text-headline-card leading-none">{lab.stage === "pre" ? `${ep(lab.next.n)} tonight` : `Next: ${ep(lab.next.n)}`}</b>
            <small className="mt-1 block type-small text-muted-foreground">{night ? `${night.small} · ${lab.stage === "pre" ? `in ${night.big}` : night.big}` : "Date to come"}</small>
          </span>
        </div>
      )}
      {lab.stage === "complete" && lab.winner && <Crowned lab={lab} open={open} />}
      <div className="mt-3">
        <Due show={show} />
      </div>
      {lab.stage === "complete" && (
        <div className="mt-3 px-4">
          <FinalsLine lab={lab} seasonId={seasonId} />
        </div>
      )}
      {lab.stage !== "complete" && lab.next && (
        <div className="mt-2 px-4">
          <WatchRow n={lab.next.n} sub={lab.stage === "pre" ? "Opens at 8:00 PM · the couch's reactions in step with yours" : `Opens at airtime · ${night?.small ?? ""}`} />
        </div>
      )}
      {lastBlock}
      {happened}
      <StatsCard seasonId={seasonId} show={show} />
    </>
  );
}

/**
 * The signature: the season as a row of episodes along the art's foot. An episode you've seen holds who went home in it (their photo,
 * greyed, a red foot); the next is the lit slot; the rest are ticks. Each person's face stands on the episode they're up to, yours
 * ringed in white; nobody's mark ever goes past yours with anything but their face (spoiler-safe: a face, no results).
 */
function CouchTrack({ show, lab }: { show: ShowData; lab: Lab }) {
  const me = useMe();
  const total = lab.show.total || 13;
  const mine = show.seenThrough ?? 0;
  const people = (show.people ?? []).map((p) => ({ id: p.userId, name: p.userId === me.id ? "You" : p.name, at: p.userId === me.id ? mine : (p.seen ?? null), you: p.userId === me.id }));
  const at = new Map<number, typeof people>();
  for (const p of people) if (p.at != null) at.set(p.at, [...(at.get(p.at) ?? []), p].sort((a, b) => Number(b.you) - Number(a.you)));
  const outAt = new Map(lab.seen.map((e) => [e.number, e.out?.[0] ?? null]));
  const behind = people.filter((p) => !p.you && p.at != null && p.at < mine);
  const level = people.filter((p) => !p.you && p.at === mine);
  return (
    <div className="mt-5 px-4" data-couch-track>
      <div className="grid items-end gap-[3px]" style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}>
        {Array.from({ length: total }, (_, i) => {
          const n = i + 1;
          const here = at.get(n) ?? [];
          return (
            <div key={n} className="flex flex-col items-center gap-[3px]">
              {here.map((p, k) => (
                <span key={p.id} className={`rounded-[3px] ${p.you ? "shadow-[0_0_0_2px_#fff]" : "shadow-[0_0_0_2px_rgba(11,14,21,.9)]"}`} style={{ zIndex: 10 - k }}>
                  <Avatar id={p.id} name={p.name} size={22} />
                </span>
              ))}
            </div>
          );
        })}
      </div>
      <div className="mt-1.5 grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}>
        {Array.from({ length: total }, (_, i) => {
          const n = i + 1;
          const out = n <= mine ? outAt.get(n) : null;
          const next = lab.next && n === lab.next.n;
          return (
            <div key={n} className="flex flex-col items-center">
              {out ? (
                <Photo c={out} gone className="aspect-[3/4] w-full !rounded-[2px] after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:bg-live" />
              ) : (
                <span className={`aspect-[3/4] w-full rounded-[2px] ${next ? "bg-white/[.16] shadow-[inset_0_2px_0_#fff]" : n <= mine ? "bg-white/20" : "bg-white/[.07] outline-1 -outline-offset-1 outline-white/15"}`} />
              )}
              <span className={`mt-1 type-num text-badge ${next ? "text-white" : n <= mine ? "text-white/80" : "text-white/40"}`}>{n}</span>
            </div>
          );
        })}
      </div>
      <p className="mt-2 type-small text-white/80">
        {lab.stage === "complete"
          ? behind.length
            ? `${level.length ? `${level.map((p) => first(p.name)).join(", ")} and you have` : "You've"} seen the finale · ${behind.map((p) => first(p.name)).join(", ")} still watching`
            : "The whole couch has seen the finale"
          : [level.length ? `${level.map((p) => first(p.name)).join(", ")} ${level.length === 1 ? "is" : "are"} with you on ${mine}` : null, behind.length ? `${behind.map((p) => first(p.name)).join(", ")} behind` : null].filter(Boolean).join(" · ")}
      </p>
    </div>
  );
}

/** The last episode as the couch had it: their newest words about it (never past your mark: the chat folds what isn't yours yet),
 *  the GIFs, and the door into the talk. */
function LastOnTheCouch({ show, lab }: { show: ShowData; lab: Lab }) {
  const seasonId = show.header!.seasonId;
  const couchId = show.couch?.id ?? null;
  const me = useMe();
  const chat = useCouchChat(seasonId, couchId, null);
  const n = lab.last!.number;
  const lines = (chat.data && "messages" in chat.data ? chat.data.messages : []).filter((m) => m.type === "message" && m.text && !m.folded).slice(-3);
  const target = { seasonId, couchId, episode: n, label: showLabel(show), solo: show.solo, name: show.words.names?.[n]?.short };
  return (
    <section className="mt-7 px-4">
      <Head aside={lab.stage === "after" ? "Last night" : lab.stage === "complete" ? "The finale" : undefined}>{`Episode ${n} on the couch`}</Head>
      {lines.length > 0 && (
        <ul className="mt-3 flex flex-col gap-2">
          {lines.map((m) => (
            <li key={m.id} className="flex items-start gap-2.5">
              {m.userId && <Avatar id={m.userId} name={m.name} size={28} />}
              <span className="min-w-0 rounded-[3px] bg-card px-3 py-2">
                <b className="block text-detail font-semibold text-muted-foreground">{m.userId === me.id ? "You" : first(m.name)}</b>
                <span className="block type-body leading-snug">{m.text}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3">
        <EpisodeGifStrip target={target} ep={show.words.ep} />
      </div>
      {!show.solo && (
        <NavLink href={paths.show(seasonId, "chat")} className="nd-press mt-3 flex h-12 items-center justify-center gap-2 rounded-[4px] font-bold outline-1 -outline-offset-1 outline-edge">
          <MessageCircle className="size-[18px]" aria-hidden />
          Talk about Episode {n}
        </NavLink>
      )}
    </section>
  );
}

/** Who won immunity and reward: their faces with the label, one connected group. */
function Winners({ lab }: { lab: Lab }) {
  const ws = winnersOf(lab.last).filter((w) => w.faces.length);
  if (!ws.length) return null;
  return (
    <div className="flex overflow-hidden rounded-[4px] bg-card [&>*+*]:border-l [&>*+*]:border-border">
      {ws.map((w) => (
        <div key={w.label} className="flex min-w-0 flex-1 items-center gap-2.5 p-2.5">
          <span className="flex -space-x-2">
            {w.faces.slice(0, 3).map((f) => (
              <Photo key={f.id} c={f} size={40} />
            ))}
          </span>
          <span className="min-w-0">
            <b className="block type-label text-muted-foreground">{w.label}</b>
            <span className="block truncate type-row">{w.names.join(", ")}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

/** The season's end: the winner, crowned, on the couch's own page. */
function Crowned({ lab, open }: { lab: Lab; open: (name: string) => void }) {
  const w = lab.winner!;
  return (
    <button type="button" onClick={() => open(w.name)} className="nd-press mx-4 mt-1 flex w-[calc(100%-32px)] items-stretch overflow-hidden rounded-[3px] bg-plate text-left shadow-plate">
      <Photo c={w} className="w-[96px] flex-none" />
      <span className="flex flex-1 flex-col justify-center gap-1.5 py-3 pl-4 pr-3">
        <Tag tone="good" className="self-start">
          Sole Survivor
        </Tag>
        <b className="type-caption text-headline-card leading-none">{w.name}</b>
        <small className="type-small text-plate-muted">Season {lab.show.season} · outlasted {lab.cast.length - 1}</small>
      </span>
    </button>
  );
}
