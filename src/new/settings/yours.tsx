"use client";

import type { Home, HomeShow, Profile } from "../data";
import { NavLink } from "../nav";
import { paths } from "../routes";
import { useNow } from "../ui/bars";
import { ShowArt } from "../ui/show-bar";
import { ChevronRight } from "lucide-react";
import { muteEnd } from "./api";
import { Panel } from "./controls";
import { autoShows, plain } from "./keep-up";

// Your shows (piece 5, docs/design-round/settings-intent.md; settings Round 1's map before it): the shows you follow or play, TV
// first (airing, then finished), then sports under their own head, each its art, its name and a line of how far you've watched
// with what's set there unlike your defaults (muted, some notifications off, hidden from your couch, what happens as a new episode
// airs), opening that show's own settings page (`?page=you`, under the gear on its bar). Your couches moved up onto Your settings;
// your games aren't here (no setting of yours lives on a game: Home's Games lists them all).

/** A show of yours: one you follow, or one you play. */
const mine = (s: HomeShow) => s.following || s.games.length > 0;

/** Your settings' Your shows door: the shows' names on one line, cut short by the row. */
export function yoursValue(home: Home | undefined) {
  if (!home) return "…";
  const shows = home.shows.filter(mine).sort((a, b) => Number(a.show.kind === "sport") - Number(b.show.kind === "sport"));
  return shows.length ? shows.map(plain).join(" · ") : "None yet";
}

/** How far you've watched, in Round 0's words. */
function watchedLine(s: HomeShow) {
  if (s.seenThrough === null) return "Results straight away";
  if (!s.latestAired) return "Not on yet";
  if (s.seenThrough >= s.latestAired) return s.status === "completed" ? "Watched it all" : "Watched them all";
  return s.seenThrough ? `Watched Ep ${s.seenThrough}` : "Not started";
}

const KEEP_WORDS = { ask: "New episodes: asks if you've seen it", auto: "New episodes: marked watched as it airs" } as const;

export function YoursPage({ home, p }: { home: Home | undefined; p: Profile | undefined }) {
  const now = useNow(false);
  if (!home) return <div aria-busy className="mx-4 mt-4 h-40 animate-pulse rounded-[4px] bg-card" />;
  const shows = home.shows.filter(mine).sort((a, b) => Number(a.status === "completed") - Number(b.status === "completed"));
  const tv = shows.filter((s) => s.show.kind !== "sport");
  const sports = shows.filter((s) => s.show.kind === "sport");
  const auto = new Set(autoShows(home.shows).map((s) => s.seasonId));
  const muted = new Map((p?.notify.elsewhere.shows ?? []).map((x) => [x.showId, x]));
  const row = (s: HomeShow) => {
    const ex = muted.get(s.show.id);
    const keep = auto.has(s.seasonId) && s.keepUp && s.keepUp !== "off" ? KEEP_WORDS[s.keepUp] : null;
    const set = [
      s.show.kind === "sport" ? null : watchedLine(s),
      ex?.muted ? `Muted ${muteEnd(ex.muted, now)}` : ex?.off.length ? "Some notifications off" : null,
      s.private ? "Hidden from your couch" : null,
      keep,
    ].filter(Boolean);
    return (
      <NavLink key={s.seasonId} data-yours-show={s.seasonId} href={`${paths.show(s.seasonId)}?page=you`} className="nd-press flex min-h-[60px] items-center gap-3 border-t border-border py-2 first:border-t-0">
        <ShowArt seasonId={s.seasonId} artUrl={s.show.artUrl} name={plain(s)} bare className="size-10 flex-none rounded-[3px]" />
        <span className="min-w-0 flex-1">
          <b className="block truncate text-[15px] font-semibold">{plain(s)}</b>
          {set.length > 0 && <small className="block text-[13px] leading-snug text-muted-foreground">{set.join(" · ")}</small>}
        </span>
        <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
      </NavLink>
    );
  };
  return (
    <div data-settings-yours className="px-4 pb-10 pt-4">
      {!shows.length && <p className="text-[15px] text-muted-foreground">Shows you follow or play show up here.</p>}
      {tv.length > 0 && <Panel>{tv.map(row)}</Panel>}
      {sports.length > 0 && (
        <section className="mt-7">
          <h2 className="type-caption mb-2 text-[19px] leading-none">Sports</h2>
          <Panel>{sports.map(row)}</Panel>
        </section>
      )}
    </div>
  );
}
