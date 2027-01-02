"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { cap } from "@/lib/hub/words";
import { artInUse, type LeagueArt } from "@/lib/sports/league-art";
import { teamKeyOf } from "@/lib/sports/team-badge";
import { useCouchTeams, useGamesOn, useHome, useJustGames, useLeagueArt, useLeagueNames, useOnNow, type CouchTeam } from "../data";
import { NavLink } from "../nav";
import { paths } from "../routes";
import { TeamMark } from "../sports/parts";
import { Avatar, useNow } from "../ui/bars";
import { Btn } from "../ui/parts";
import { ShowArt } from "../ui/show-bar";
import { Sheet } from "../ui/sheet";
import { openWatching } from "../watching/sheets";
import { JustThisGameAsk, JustThisGameRow, justThisGameAsk } from "./just-this-game";
import { countWords, namesLine, personSheet, personShows, plainName, type PersonLeague, type PersonShow } from "./where";

// Someone on the couch (the user's pick F of the 2026-11-01 "Where everyone is" mocks: "we don't really have a view of the full
// couch yet"): every show they share Where I am on, how far they are in each ("Caught up · Episode 7", "Up to Episode 5 of 7"),
// who's watching along now, how far ahead of you, and Add to my shows on one you don't watch. Then the sports they watch, a row a
// league with the teams they follow there (the user, 2026-12-23: "it should show he watches NFL and if he follows any specific
// teams"; before it, every game they'd played on had put a team's season in the list). Your own is what the couch sees of you, with
// what you watch privately marked as only yours. Opened from the hub's couch row and the couch's details (couch-sheets.tsx:
// openCouchSheet({ kind: "person" })). A row opens the show, or the league's page; nothing here moves anyone's mark. Last, for whoever started the
// couch: Just this game (just-this-game.tsx), asked in this sheet's own place.

/** Add a show they watch to yours: the where sheet asks how far you are (as The couch is watching's Add does). */
function addIt(p: PersonShow, close: () => void) {
  const s = p.season;
  close();
  openWatching({
    kind: "where",
    target: {
      seasonId: s.seasonId,
      label: p.label,
      show: plainName(s.show.name),
      artUrl: s.show.artUrl,
      artPosition: "center",
      wideUrl: s.show.backdropUrl,
      aired: s.latestAired,
      total: s.episodeCount,
      next: s.upNext && !s.upNext.live ? { number: s.upNext.number, airAt: s.upNext.airAt } : null,
      lastAt: s.latestAt,
      status: s.status === "upcoming" || s.status === "completed" ? s.status : "airing",
      premiere: s.premiereDate,
      episodeWord: p.word,
      seen: 0,
      following: false,
      plays: false,
    },
  });
}

export function PersonSheet({ couchId, userId, back, onOpenChange }: { couchId: string | null; userId: string | null; back?: { label: string; onClick: () => void }; onOpenChange: (o: boolean) => void }) {
  const { data: home } = useHome();
  const couch = home?.couches.find((c) => c.id === couchId) ?? null;
  const member = couch?.members.find((m) => m.userId === userId) ?? null;
  const { data: on } = useOnNow(member ? couchId : null);
  const follows = useCouchTeams(member ? couchId : null);
  const games = useGamesOn(member ? couchId : null, useNow(false));
  const you = !!home && member?.userId === home.user.id;
  const youShare = home?.user.shareWhere !== false;
  // (Somebody who shares nothing, Who sees what I watch off, has a sheet that says nothing: the couch's read leaves out the teams they follow too.)
  const { shows, leagues } = home && couch && member ? personSheet(personShows(home, couch, member.userId, on?.now ?? [], youShare), member.userId, follows.data, games, you && !youShare) : NOBODY;
  const names = useLeagueNames(leagues.map((l) => l.league));
  const artQ = useLeagueArt(couchId, leagues.length > 0);
  const list = shows.length + leagues.length;
  const seen = leagues.filter((l) => !l.private).map((l) => names[l.league]);
  // What they follow, or a league's name, is still on its way (Home has them already, nearly always): nothing's said to be missing till it's here.
  const coming = (!follows.data && follows.fetchStatus === "fetching") || seen.includes(null);
  // Whoever started the couch can leave somebody else on it with just the games they play.
  const runs = couch?.yourRole === "owner" && !!member && !you;
  const left = useJustGames(runs ? couchId : null, runs ? userId : null).data;
  const [askingOf, setAsking] = useState<string | null>(null);
  const asking = runs && !!left && askingOf === userId;
  const count = seen.includes(null) ? "" : countWords(shows.filter((p) => !p.private).length, seen as string[]);
  const name = member?.name ?? "";
  const league = (l: PersonLeague) => (
    <LeagueRow key={l.league} l={l} name={names[l.league]} art={home && (artQ.data || artQ.isError) ? artInUse(l.league, artQ.data, home.user).art : null} />
  );
  return (
    <Sheet
      open={!!member}
      onOpenChange={(o) => (setAsking(null), onOpenChange(o))}
      back={asking ? { label: `Back to ${name}`, onClick: () => setAsking(null) } : back}
      title={
        <span className="flex items-center gap-3">
          {member && <Avatar id={member.userId} name={member.name} size={36} />}
          <span className="min-w-0 truncate">{you ? "You" : name}</span>
        </span>
      }
      subtitle={
        asking ? justThisGameAsk(left) : you ? (youShare ? "What the couch sees of you" : "The couch sees none of this: your Where I am is off") : count ? cap(count) : coming ? "\u00a0" : "Nothing shared yet"
      }
    >
      {asking ? (
        <JustThisGameAsk couchId={couchId!} userId={userId!} d={left} onBack={() => setAsking(null)} onDone={() => (setAsking(null), onOpenChange(false))} />
      ) : (
      <div data-person-sheet={name}>
        {leagues.filter((l) => l.now).map(league)}
        {shows.map((p) => (
          <div key={p.seasonId} data-person-show={p.label} className="flex min-h-[68px] items-center gap-3 border-t border-border py-2 first:border-t-0">
            <NavLink href={paths.show(p.seasonId)} channel className="nd-press flex min-w-0 flex-1 items-center gap-3 text-left">
              <ShowArt seasonId={`person-${p.seasonId}`} artUrl={p.season.show.artUrl} name={plainName(p.season.show.name)} className="h-10 w-14 flex-none rounded-[3px] text-[15px]" />
              <span className="min-w-0 flex-1">
                <b className="block truncate text-row font-semibold">{p.label}</b>
                {p.where && (
                  <small className="block text-detail" data-person-where>
                    {p.where}
                  </small>
                )}
                {p.line && (
                  <small data-person-line className={`block text-detail ${p.now ? "font-semibold text-good" : "text-muted-foreground"}`}>
                    {p.line}
                  </small>
                )}
              </span>
            </NavLink>
            {!p.yours && !you && (
              <Btn className="h-11 flex-none gap-1.5 px-3.5" data-person-add={p.label} onClick={() => addIt(p, () => onOpenChange(false))}>
                <Plus className="size-4" aria-hidden />
                Add
              </Btn>
            )}
          </div>
        ))}
        {leagues.filter((l) => !l.now).map(league)}
        {runs && <JustThisGameRow d={left} onAsk={() => setAsking(userId)} />}
        <p className={`mt-4 text-detail leading-snug text-muted-foreground ${you && list ? "hidden" : ""}`}>
          {you
            ? list
              ? null
              : "Add a show and the couch sees how far you are in it."
            : list
              ? `Only what ${name} shares. A show watched privately never shows here.`
              : coming
                ? null
                : `${name} hasn't shared a show with the couch yet.`}
        </p>
        {you && (
          <NavLink href={`${paths.settings}?page=privacy`} className="mt-1 inline-flex h-11 items-center text-row font-semibold underline underline-offset-[3px]">
            Who sees what I watch
          </NavLink>
        )}
      </div>
      )}
    </Sheet>
  );
}

const NOBODY: ReturnType<typeof personSheet> = { shows: [], leagues: [] };

/** The teams followed in a league, under its name: their marks, then who they are ("Patriots and Bills"). A person's here, the couch's on its own sheet. */
export function TeamsFollowed({ teams }: { teams: CouchTeam[] }) {
  // The ones the words name, so no mark stands there without a name.
  const marks = teams.slice(0, teams.length > 3 ? 2 : 3);
  return (
    <span data-person-teams className="mt-1 flex items-center gap-2">
      <span className="flex flex-none gap-1">
        {marks.map((t) => (
          <TeamMark key={t.id} abbr={t.abbreviation ?? t.short} color={t.color} alt={t.alt} size="xs" team={teamKeyOf(t.league, t.id)} />
        ))}
      </span>
      <small className="min-w-0 text-balance text-detail">{namesLine(teams.map((t) => t.short))}</small>
    </span>
  );
}

/** A sport they watch: the league, and the teams they follow there, their own first. It opens the league's page, which has Follow. */
function LeagueRow({ l, name, art }: { l: PersonLeague; name: string | null; art: LeagueArt | null }) {
  return (
    <div data-person-league={l.league} className="flex min-h-[68px] items-center border-t border-border py-2 first:border-t-0">
      <NavLink href={paths.league(l.league)} className="nd-press flex min-w-0 flex-1 items-center gap-3 text-left">
        <ShowArt seasonId={`person-${l.league}`} artUrl={art?.src ?? null} position={art?.position} name={l.name} bare className="h-10 w-14 flex-none rounded-[3px]" />
        <span className="min-w-0 flex-1">
          <b className="block truncate text-row font-semibold">{name ?? "\u00a0"}</b>
          {l.teams.length > 0 && <TeamsFollowed teams={l.teams} />}
          {l.line && (
            <small data-person-line className={`block text-detail ${l.teams.length ? "mt-1" : ""} ${l.now ? "font-semibold text-good" : "text-muted-foreground"}`}>
              {l.line}
            </small>
          )}
        </span>
      </NavLink>
    </div>
  );
}
