"use client";

// Home with nothing to put up yet (docs/PLAN-hub.md, "The first page"): somebody who's said nothing they watch, whose team or league is out of season, whose
// shows are all over, or who came for a few games of somebody else's (one is a page of its own: one-game.ts). The same top as ever, who's here with them, the one thing to do, then only what
// has something in it, each by Home's own part for it: no heading over nothing, and no arrow that goes nowhere. Somebody new, on no couch, has the card and
// the two ways in.
import { useMemo, useState } from "react";
import { ChevronRight, Gamepad2, Link2 } from "lucide-react";
import { oneGame, type Hub, type Person, type Watch } from "@/lib/hub/channels";
import { peopleOn } from "@/lib/hub/below";
import { runsFor } from "@/lib/hub/sports";
import { cap, names, when } from "@/lib/hub/words";
import { leagueName } from "@/lib/sports/matchup";
import { sportsGameName } from "@/lib/sports/play-name";
import { openCouchSheet } from "../../couch/couch-sheets";
import { openStartGame } from "../../couch/start-game";
import type { Couch, CouchHub, Home } from "../../data";
import { NavLink, useNav } from "../../nav";
import { paths } from "../../routes";
import { useMe } from "../../session";
import { SportGlanceLine } from "../../sports/glance-words";
import { TopBar } from "../../ui/bars";
import { Btn, BtnLink } from "../../ui/parts";
import { NextUp } from "../next-thing";
import { NotesBell } from "../notes";
import { LeagueLines } from "./league-line";
import { Faces } from "./parts";
import { Shelf, ShelfSheet } from "./sheets";
import { useAsking } from "./talk";
import { Under } from "./under";

export function FirstPage({ h, home, couch, hub }: { h: Hub; home: Home; couch: Couch | null; hub: CouchHub | undefined }) {
  const me = useMe();
  const nav = useNav();
  const { asking, sheet } = useAsking(couch?.id ?? null);
  const people = useMemo(() => peopleOn(h, couch), [h, couch]);
  const games = sportGames(home, couch, h);
  // Here for games of somebody else's and nothing more: they're the page, and nobody's asked who watches them with them. (Just one is the page itself: one-game.ts.)
  const guest = oneGame(home);
  const bare = !couch && !home.shows.length && !h.leagues.length;
  return (
    <div data-first-page data-under>
      <TopBar me={me} bell={<NotesBell />} couch={couch && { name: couch.name, onClick: () => openCouchSheet(home.couches.length > 1 ? { kind: "switch" } : { kind: "details", couchId: couch.id }) }} onStart={() => nav.push(paths.games)} />
      {/* (Whoever shares something has a row of their own further down.) */}
      {couch && h.friends.length > 0 && !people.length && <Friends who={h.friends} couchId={couch.id} />}
      {h.sportDue ? <Due x={h.sportDue} /> : !guest && <NextUp home={home} couch={couch} />}
      {games.length > 0 && <Games games={games} />}
      {h.leagues.length > 0 && (
        <div className="mt-5">
          <LeagueLines lines={h.leagues} teams={h.sports?.teams} />
        </div>
      )}
      {h.finished.length > 0 && <Finished watches={h.finished} now={h.now} />}
      {!couch && <Ways />}
      {!bare && <Under home={home} couch={couch} hub={hub} h={h} asking={asking} asked />}
      {sheet}
    </div>
  );
}

/** Who I'm here with, before any of us has said what they watch. A tap has the couch, its people first. */
const Friends = ({ who, couchId }: { who: Person[]; couchId: string }) => (
  <button type="button" data-first-friends={who.length} onClick={() => openCouchSheet({ kind: "details", couchId })} className="nd-press flex min-h-[72px] w-full items-center gap-3.5 px-4 py-2 text-left">
    <Faces who={who} size={44} max={4} />
    <span className="min-w-0 flex-1">
      <b className="block text-row font-bold leading-tight">{names(who)}</b>
      <span className="mt-0.5 block text-detail text-muted-foreground">On the couch with you</span>
    </span>
    <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
  </button>
);

/** A move on a sport that has no channel to be on (its games can't be read just now): it's never out of sight. */
const Due = ({ x }: { x: NonNullable<Hub["sportDue"]> }) => (
  <section data-first-due className="mx-4 mt-3 rounded-[4px] bg-card p-4">
    <h2 className="type-section text-balance">{x.title}</h2>
    <p className="mt-1.5 type-sub text-muted-foreground">
      {x.move.leagueName}, {x.by}
    </p>
    <BtnLink href={x.href} tone="must" wide className="mt-4 h-14 text-body" data-first-due-go>
      Do it
    </BtnLink>
  </section>
);

interface SportGame {
  leagueId: string;
  league: string | null;
  title: string;
  line: string;
  href: string;
}
/** My games on a sport, from Home's own read: what each is on, and when. This couch's, and any I'm a guest in; not the one that's due, which has said so. */
function sportGames(home: Home, couch: Couch | null, h: Hub): SportGame[] {
  return home.shows
    .filter((s) => s.show.kind === "sport")
    .flatMap((s) =>
      s.games
        .filter((g) => !g.archived && (!couch || g.couchId === couch.id || g.guest) && g.leagueId !== h.sportDue?.move.leagueId)
        .map((g) => {
          const [name, on] = sportsGameName({ name: g.name, gameName: g.gameName, on: g.on ?? null }).split(" · ");
          const at = s.upNext?.airAt ? Date.parse(s.upNext.airAt) : 0;
          // Over by the clock, as Home says it of any game: that it has ended can be news to somebody who's asked not to be told.
          const over = s.status === "completed" && !(s.latestAt && s.sportsLeague && h.now - Date.parse(s.latestAt) < runsFor(s.sportsLeague));
          const says = [on && name, s.sportsLeague && leagueName(s.sportsLeague), over ? "over" : at > h.now && when(at, h.now)].filter(Boolean).join(", ");
          return { leagueId: g.leagueId, league: s.sportsLeague ?? null, title: on ?? name, line: cap(says), href: paths.gamePage(s.seasonId, g.leagueId) };
        })
    );
}
const Games = ({ games }: { games: SportGame[] }) => (
  <section data-first-games={games.length} className="px-4 pt-6">
    <h2 className="type-section ch-head">{games.length > 1 ? "Your games" : "Your game"}</h2>
    {games.map((g) => (
      <NavLink key={g.leagueId} href={g.href} className="nd-press flex min-h-[64px] items-center gap-3 border-t border-border py-2 [h2+&]:border-t-0">
        <span className="min-w-0 flex-1">
          <b className="block text-row font-bold">{g.title}</b>
          <span className="block text-detail text-muted-foreground">{g.line}</span>
          {/* What I said, and how it went once I may be told: the words the league's own page has for it (its line's room is held till they're in). */}
          {g.league && (
            <span data-first-game-said className="mt-0.5 block text-detail">
              <SportGlanceLine league={g.league} leagueId={g.leagueId} fallback={"\u00a0"} />
            </span>
          )}
        </span>
        <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
      </NavLink>
    ))}
  </section>
);

/** Three across: what's finished and nobody here is still on, for whoever has nothing else. */
const ACROSS = 3;
function Finished({ watches, now }: { watches: Watch[]; now: number }) {
  const [all, setAll] = useState(false);
  return (
    <section data-first-finished={watches.length} className="px-4 pt-10">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="type-section ch-head">Finished</h2>
        {watches.length > ACROSS && (
          <button type="button" data-first-finished-all onClick={() => setAll(true)} className="nd-press -my-2 flex h-11 flex-none items-center gap-0.5 text-body-small font-bold">
            See all {watches.length}
            <ChevronRight className="size-4" aria-hidden />
          </button>
        )}
      </div>
      <div className="mt-4">
        <Shelf watches={watches.slice(0, ACROSS)} now={now} />
      </div>
      <ShelfSheet watches={watches} now={now} open={all} onOpenChange={setAll} />
    </section>
  );
}

/** The two ways in for somebody on no couch: a game on their own, or a friend's code. */
const Ways = () => (
  <div className="mx-4 mt-8 grid grid-cols-2 gap-2.5">
    <Btn wide data-foot-start onClick={() => openStartGame({ couchId: null })}>
      <Gamepad2 className="size-5" aria-hidden />
      Games
    </Btn>
    <Btn data-foot-join onClick={() => openCouchSheet({ kind: "join" })}>
      <Link2 className="size-5" aria-hidden />
      Join a couch
    </Btn>
  </div>
);
