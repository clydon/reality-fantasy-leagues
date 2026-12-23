"use client";

// Bands (the design round's step 7; the user picked it over the posters, Your week, the couch first and Previously on): Your shows
// as bands, each a show's art with its season as a ruler and the couch's faces at their episodes, each episode's number under the
// faces standing there, someone away (behind, and not on since the latest aired: the home read's `away`) faded with a dotted trail
// to the latest episode; finished seasons (for the whole couch) folded at the foot. Sports left for the scores strip under the
// guide bar (docs/PLAN-sports-couch.md A1: hub/scores-strip.tsx), with the Scoreboard's ask (Show the score, or Watch it as if
// live); each league you follow through a team, or play in, is a band too, the same height, in the art you choose for it
// (A2: hub/league-cards.tsx; the user, 2026-11-23: docs/design-round/league-art-spec.md).

import { useState } from "react";
import { Plus } from "lucide-react";
import type { ReactNode } from "react";
import { type Couch, type CouchHub, type Home, type HomeShow } from "../data";
import { plainName } from "../couch/where";
import { comingTime } from "../clock";
import { ordinal } from "../games";
import { NavLink } from "../nav";
import { paths } from "../routes";
import { Avatar } from "../ui/bars";
import { SectionHead } from "../ui/parts";
import { ShowArt } from "../ui/show-bar";
import { openWatching } from "../watching/sheets";
import { epName, showWords } from "@/lib/game/show-words";
import { usePracticeShows } from "../tour/practice-shows";
import { FinishedFold, finishedFor, GamesMark, nextShow, nudgeShow, shelfOrder, showOfMove } from "./sections";
import { openStartGame } from "../couch/start-game";
import { LeagueCard, useLeagueCards } from "./league-cards";
import { seasonTail } from "@/lib/game/season-name.js";

const nameOf = (s: { show: { name: string }; seasonNumber: number | null; seasonCalled: string | null }) => `${plainName(s.show.name)}${seasonTail(s)}`;
/** A season's episode namer: a team's game by its name ("KC @ BUF"), else "Ep 4" (a one-letter short word in full). */
const epOf = (s: HomeShow) => {
  const w = showWords(s.show.terms, s.gameNames);
  const words = { episode: w.episode, ep: w.ep.length > 1 ? w.ep : w.episode, names: w.names };
  return (n: number, form: "tag" | "short" | "col" = "tag") => epName(words, n, form);
};

/** Where each person is on a season: you from the home read, the couch's from what they share. */
function marksOn(home: Home, couch: Couch | null, s: HomeShow) {
  const me = home.user.id;
  const out: { userId: string; name: string; seen: number; you: boolean; away: boolean }[] = [];
  if (s.seenThrough != null && (s.following || s.games.length)) out.push({ userId: me, name: home.user.name, seen: s.seenThrough, you: true, away: false });
  for (const m of couch?.members ?? []) {
    if (m.userId === me || !m.watching.includes(s.seasonId)) continue;
    const at = m.at?.[s.seasonId];
    if (at != null) out.push({ userId: m.userId, name: m.name, seen: at, you: false, away: !!m.away?.includes(s.seasonId) });
  }
  return out;
}

// ---------- bands: Your shows, each a band with its ruler ----------

export function ShowBands({ home, couch, hub }: { home: Home; couch: Couch | null; hub: CouchHub | undefined }) {
  // With what the first-time tour's practice added, for the tour (tour/practice-shows.ts; each says Practice).
  const practice = usePracticeShows();
  const mine = [...home.shows, ...practice].filter((s) => s.following || s.games.length || s.seasonId.startsWith("tour-"));
  const shows = shelfOrder(mine.filter((s) => !finishedFor(home, couch, hub, s)));
  const finished = shelfOrder(mine.filter((s) => finishedFor(home, couch, hub, s)));
  const [open, setOpen] = useState(false);
  // A show's band dots its due move, except the hero's (Home's round, PFD R17: the hero names it, once a view).
  const hero = nextShow(home)?.seasonId;
  const due = new Set(home.moves.map((m) => showOfMove(home, m)?.seasonId).filter((id) => id && id !== hero));
  // TV shows first, by their next episode (a stable sort: ties keep the shelf's order); then sports, a card a league
  // (docs/PLAN-sports-couch.md A2: hub/league-cards.tsx), by the league's name, its teams by name inside (the user, 2026-11-22:
  // "sports last, then sorted by league, then alphabetical on team name"). The bands wait for the
  // cards' few small reads, so everything lands once, in its place, rather than the bands jumping as a card slots in (the check).
  const cards = useLeagueCards(home, couch, hub);
  // The show the couch watches with no game on it yet (the "You all watch" card's, Home's round): its band carries Start a game.
  const nudge = nudgeShow(home, couch)?.show.seasonId ?? null;
  const airAt = (s: HomeShow) => (s.upNext?.airAt ? Date.parse(s.upNext.airAt) : Infinity);
  const rows = !cards
    ? []
    : [
        ...shows
          .filter((s) => s.show.kind !== "sport")
          .map((s) => ({ key: s.seasonId, at: airAt(s), show: s, card: null }))
          .sort((a, b) => a.at - b.at),
        ...[...cards]
          .sort((a, b) => a.name.localeCompare(b.name) || a.league.localeCompare(b.league))
          .map((c) => ({ key: `league:${c.league}`, at: c.at, show: null, card: c })),
      ];
  return (
    <section className="mt-7" data-look="bands" data-your-shows>
      {/* Home's round: Add a show or team as the head's small action, never a dashed row; Where everyone is lives on each show's Tonight. */}
      <SectionHead
        title="Your shows"
        aside={
          <span className="flex items-center">
          <NavLink href={`${paths.settings}?page=yours`} data-edit-shows className="nd-press -my-2 flex h-11 items-center rounded-[2px] px-2.5 text-detail font-bold tracking-[0.03em] text-foreground">
            Edit
          </NavLink>
          <button type="button" data-add-show-poster onClick={() => openWatching({ kind: "add" })} className="nd-press -my-2 -mr-2 flex h-11 items-center gap-1 rounded-[2px] px-2 text-detail font-bold tracking-[0.03em] text-foreground">
            <Plus className="size-4" aria-hidden />
            Add
          </button>
          </span>
        }
      />
      <div className="flex flex-col gap-2.5 px-4">
        {/* TV shows as bands, each league a card among them; a sport's games themselves are on the scores strip under the guide bar
            (hub/scores-strip.tsx). */}
        {rows.map((r) =>
          r.show ? (
            <NoGameYet key={r.key} show={r.show} on={nudge === r.show.seasonId} couchId={couch?.id ?? null}>
              <ShowBand home={home} couch={couch} show={r.show} due={due.has(r.show.seasonId)} hub={hub} quiet={r.show.seasonId === hero} />
            </NoGameYet>
          ) : (
            <LeagueCard key={r.key} card={r.card!} />
          )
        )}
      </div>
      {finished.length > 0 && (
        <div className="mt-3">
          <FinishedFold n={finished.length} open={open} onToggle={() => setOpen((o) => !o)} />
          {open && (
            <div data-finished className="nd-rise mt-2.5 flex flex-col gap-2.5 px-4">
              {finished.map((s) => (
                <ShowBand key={s.seasonId} home={home} couch={couch} show={s} due={false} hub={hub} />
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/** A band with Start a game at its top right, its own tap beside the band's (Home's round: the "You all watch" card's 300 px and its
 *  sentence became this); a show not yet a game makes it one first. */
function NoGameYet({ show, on, couchId, children }: { show: HomeShow; on: boolean; couchId: string | null; children: ReactNode }) {
  if (!on) return <>{children}</>;
  const ready = show.ready !== false;
  return (
    <div className="relative" data-nudge={show.seasonId}>
      {children}
      {ready ? (
        <button type="button" data-nudge-go onClick={() => openStartGame({ seasonId: show.seasonId, couchId })} className="nd-press absolute right-2 top-2 flex h-8 items-center gap-1 rounded-[2px] bg-[rgba(10,8,14,.72)] px-2.5 text-[12.5px] font-bold tracking-[0.03em] text-white backdrop-blur-sm">
          <Plus className="size-3.5" aria-hidden />
          Start a game
        </button>
      ) : (
        <NavLink href={`${paths.show(show.seasonId, "games")}?page=make`} data-nudge-go className="nd-press absolute right-2 top-2 flex h-8 items-center gap-1 rounded-[2px] bg-[rgba(10,8,14,.72)] px-2.5 text-[12.5px] font-bold tracking-[0.03em] text-white backdrop-blur-sm">
          <Plus className="size-3.5" aria-hidden />
          Make it a game
        </NavLink>
      )}
    </div>
  );
}

function ShowBand({ home, couch, show, due, hub, quiet = false }: { home: Home; couch: Couch | null; show: HomeShow; due: boolean; hub: CouchHub | undefined; quiet?: boolean }) {
  const total = Math.max(show.episodeCount ?? 0, show.latestAired, show.upNext?.number ?? 0, 1);
  const marks = marksOn(home, couch, show);
  // Your place only where you play one game here: with two or more it can't say which (l1-views-shape.md §4).
  const here = (hub?.games ?? []).filter((g) => g.seasonId === show.seasonId && !g.archived);
  const best = here.length === 1 && here[0].rank ? Number(here[0].rank.replace(/^T/, "")) : null;
  const ep = epOf(show);
  const at = (n: number) => Math.min(96, Math.max(4, (n / total) * 100));
  const byMark = new Map<number, typeof marks>();
  for (const m of marks) byMark.set(m.seen, [...(byMark.get(m.seen) ?? []), m]);
  const when = quiet && !show.upNext?.live
    ? null
    : show.upNext?.live
    ? "On now"
    : show.show.kind !== "sport" && show.seenThrough != null && show.seenThrough < show.latestAired
    ? // Yours, never the show's next airing ("Ep 12 · Mon 8 PM" to somebody on Ep 4).
      `${show.latestAired - show.seenThrough} to watch`
    : show.upNext?.airAt
      ? `${ep(show.upNext.number)} · ${comingTime(Date.parse(show.upNext.airAt))}`
      : show.status === "completed"
        ? // About you, never "All 14 out": out is somebody who's gone home, everywhere else here.
          show.seenThrough != null && show.seenThrough < total
          ? `${total - show.seenThrough} to watch`
          : `All ${total} ${showWords(show.show.terms).episodes.toLowerCase()}`
        : null;
  return (
    <NavLink
      href={paths.show(show.seasonId)}
      channel
      data-band={show.seasonId}
      className="nd-press relative isolate block h-[126px] overflow-hidden rounded-[4px] bg-card text-white"
    >
      <ShowArt seasonId={`band-${show.seasonId}`} artUrl={show.show.backdropUrl || show.show.artUrl} name={show.show.name} className="absolute inset-0 -z-[2] size-full" bare />
      <span aria-hidden className="absolute inset-0 -z-[1] bg-[linear-gradient(90deg,rgba(16,14,21,.94)_0%,rgba(16,14,21,.8)_55%,rgba(16,14,21,.45)_100%)]" />
      <span className="flex items-start gap-2 px-3 pt-2.5">
        <span className="min-w-0 flex-1">
          <b className="type-caption block truncate text-[22px] leading-none">{nameOf(show)}</b>
          {when && <span className={`mt-1 block text-detail font-semibold ${show.upNext?.live ? "text-live" : "text-white/75"}`}>{when}</span>}
        </span>
        {/* One the first-time tour's practice added (tour/practice-shows.ts): here for the tour, not saved. */}
        {show.seasonId.startsWith("tour-") && (
          <span data-practice-tag className="type-caption flex-none bg-quiet-tag py-1 pl-2 pr-3 text-detail text-quiet-tag-foreground [clip-path:polygon(0_0,100%_0,calc(100%_-_7px)_100%,0_100%)]">
            Practice
          </span>
        )}
        {best != null && (
          <span className="type-caption flex-none bg-plate py-1 pl-2 pr-3 text-detail text-plate-foreground [clip-path:polygon(0_0,100%_0,calc(100%_-_7px)_100%,0_100%)]">
            {/^T/.test(here[0].rank ?? "") ? `Tied ${ordinal(best)}` : ordinal(best)}
          </span>
        )}
        {show.games.length > 0 && <GamesMark due={due} className="relative -mr-1 -mt-0.5 flex-none" />}
      </span>
      {/* The season as a ruler: the aired run solid, the next airing dashed, each face at the last episode they've seen with that
          episode's number under it (the user, 2026-11-15: "a little fidelity into what episode other people are on"). Someone away
          (behind, and not on since the latest aired: the home read's `away`) is faded, with a dotted trail from their mark to the
          latest episode: somewhere in there, maybe up to date. */}
      <span
        className="absolute inset-x-3 bottom-2 block h-[52px]"
        role="img"
        aria-label={marks
          .map((m) => `${m.you ? "You" : m.name} on ${ep(m.seen, "short")}${m.away ? ", not on since the latest aired" : ""}`)
          .join("; ")}
      >
        <span className="absolute inset-x-0 bottom-[14px] h-[3px] rounded-full bg-white/20" />
        <span className="absolute left-0 bottom-[14px] h-[3px] rounded-full bg-white/80" style={{ width: `${(show.latestAired / total) * 100}%` }} />
        {show.upNext && !show.upNext.live && (
          <i className="absolute bottom-[10px] h-[11px] border-l-2 border-dashed border-white" style={{ left: `${(show.upNext.number / total) * 100}%` }} />
        )}
        {marks
          .filter((m) => m.away && show.latestAired > m.seen)
          .map((m) => (
            <i
              key={`trail-${m.userId}`}
              data-away-trail={m.name}
              className="absolute bottom-[19px] h-0 border-t-2 border-dotted border-white/55"
              style={{ left: `${at(m.seen)}%`, width: `${Math.max(0, at(show.latestAired) - at(m.seen))}%` }}
            />
          ))}
        {/* The ends' numbers, unless a mark's number stands there. */}
        {![...byMark.keys()].some((n) => at(n) < 9) && <small className="type-num absolute bottom-0 left-0 text-[12px] leading-none text-white/55">{ep(1, "col")}</small>}
        {![...byMark.keys()].some((n) => at(n) > 91) && <small className="type-num absolute bottom-0 right-0 text-[12px] leading-none text-white/55">{ep(total, "col")}</small>}
        {[...byMark.entries()].map(([seen, people]) => {
          const shown = [...people.filter((p) => p.you), ...people.filter((p) => !p.you)].slice(0, 2);
          const more = people.length - shown.length;
          const caught = seen >= show.latestAired;
          return (
            <span key={seen} className="contents">
              <span className="absolute bottom-[19px] flex -translate-x-1/2 items-end" style={{ left: `${at(seen)}%` }}>
                {shown.map((p, i) => (
                  <span
                    key={p.userId}
                    data-band-face={p.you ? "you" : p.name}
                    data-away={p.away || undefined}
                    className={`rounded-[3px] shadow-[0_2px_6px_rgba(0,0,0,.5)] ${p.you ? "outline-2 outline-offset-1 outline-white" : ""} ${p.away ? "opacity-55 [filter:saturate(.4)]" : ""} ${i ? "-ml-1.5" : ""}`}
                  >
                    <Avatar id={p.userId} name={p.name} size={24} />
                  </span>
                ))}
                {more > 0 && <span className="type-num -ml-1 grid size-6 place-items-center rounded-[3px] bg-[rgba(16,14,21,.85)] text-badge font-bold">+{more}</span>}
              </span>
              <small
                aria-hidden
                className={`type-num absolute bottom-0 -translate-x-1/2 text-[12px] leading-none ${caught ? "text-white" : "text-white/70"}`}
                style={{ left: `${at(seen)}%` }}
              >
                {ep(seen, "col")}
              </small>
            </span>
          );
        })}
      </span>
    </NavLink>
  );
}
