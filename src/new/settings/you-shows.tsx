"use client";

import { artInUse } from "@/lib/sports/league-art";
import { epTitle, showWords } from "@/lib/game/show-words";
import { useCurrentCouch, useLeagueArt, type Home, type HomeShow, type Profile } from "../data";
import { paths } from "../routes";
import { useNow } from "../ui/bars";
import { ShowArt } from "../ui/show-bar";
import { muteEnd } from "./api";
import { plain } from "./keep-up";
import { Rows, RowsHead, ValueRow } from "./rows";
import { openShowOptions } from "./show-options";
import { ShowMark, useMine, YouPage, type Page } from "./you-page";

// Your shows, one row into your page: each with its art and how far you've watched; a tap opens that show's own options here (the same
// sheet as its ⋯, show-options.tsx), which is where one comes off Home. A sport is a row a league, and opens the league's page: its Follow and
// its own ⋯ are there, and one team's season, which is all a row was before, isn't something anybody chose.

/** How far you've watched. */
function watched(s: HomeShow) {
  if (s.show.kind === "sport" || s.seenThrough === null) return null;
  if (!s.latestAired) return "Not on yet";
  if (s.seenThrough >= s.latestAired) return s.status === "completed" ? "Finished" : "Up to date";
  return s.seenThrough ? epTitle(showWords(s.show.terms), s.seenThrough) : "Not started";
}

export function ShowsPage({ page, home, p }: { page: Page; home: Home | undefined; p: Profile | undefined }) {
  const now = useNow(false);
  const { shows, leagues, count } = useMine(home);
  // A league's picture is the one it wears for you everywhere: yours, else the couch's, else its sport's.
  const artQ = useLeagueArt(useCurrentCouch(home)?.id ?? null, page.open && leagues.length > 0);
  const artOf = (league: string) => (home && (artQ.data || artQ.isError) ? artInUse(league, artQ.data, home.user).art : null);
  const muted = new Map((p?.notify.elsewhere.shows ?? []).map((x) => [x.showId, x.muted]));
  const quiet = (showId: string) => ((until) => (until ? `Notifications off${until === "forever" ? "" : ` ${muteEnd(until, now)}`}` : null))(muted.get(showId));
  const row = (s: HomeShow) => {
    // Only what's set unlike your usual.
    const line = [
      quiet(s.show.id),
      s.private ? "Only you see it" : null,
      !s.games.length && s.status !== "completed" && s.keepUp === "auto" ? "Marked watched as it airs" : null,
    ]
      .filter(Boolean)
      .join(" · ");
    return <ValueRow key={s.seasonId} data={`show-${s.seasonId}`} mark={<ShowMark s={s} />} title={plain(s)} value={watched(s)} line={line || undefined} onClick={() => openShowOptions(s.seasonId)} />;
  };
  const tv = shows.filter((s) => s.show.kind !== "sport");
  // One from the TV listings, with no league of its own, is still a sport.
  const sports = shows.filter((s) => s.show.kind === "sport");
  return (
    <YouPage page={page} title="Your shows">
      {home && !count && <p className="px-1 text-body text-muted-foreground">Shows you add to Home show up here.</p>}
      {tv.length > 0 && <Rows data="tv">{tv.map(row)}</Rows>}
      {leagues.length + sports.length > 0 && (
        <section>
          <RowsHead>Sports</RowsHead>
          <Rows data="sports">
            {leagues.map((l) => {
              const art = artOf(l.league);
              return (
                <ValueRow
                  key={l.league}
                  data={`league-${l.league}`}
                  mark={<ShowArt seasonId={`you-${l.league}`} artUrl={art?.src ?? null} position={art?.position} name={l.name} bare className="size-8 rounded-[5px]" />}
                  title={l.name}
                  line={[quiet(l.all[0].show.id), l.all.every((s) => s.private) ? "Only you see it" : null].filter(Boolean).join(" · ") || undefined}
                  href={paths.league(l.league)}
                />
              );
            })}
            {sports.map(row)}
          </Rows>
        </section>
      )}
    </YouPage>
  );
}
