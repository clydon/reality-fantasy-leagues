"use client";

import type { Home, HomeShow, Profile } from "../data";
import { useNow } from "../ui/bars";
import { muteEnd } from "./api";
import { plain } from "./keep-up";
import { Rows, RowsHead, ValueRow } from "./rows";
import { openShowOptions } from "./show-options";
import { mineOf, ShowMark, YouPage, type Page } from "./you-page";

// Your shows, one row into your page: each with its art and how far you've watched; a tap opens that show's own options here (the same
// sheet as its ⋯, show-options.tsx), which is where one comes off Home.

/** How far you've watched. */
function watched(s: HomeShow) {
  if (s.show.kind === "sport" || s.seenThrough === null) return null;
  if (!s.latestAired) return "Not on yet";
  if (s.seenThrough >= s.latestAired) return s.status === "completed" ? "Finished" : "Up to date";
  return s.seenThrough ? `Episode ${s.seenThrough}` : "Not started";
}

export function ShowsPage({ page, home, p }: { page: Page; home: Home | undefined; p: Profile | undefined }) {
  const now = useNow(false);
  const all = home ? mineOf(home) : [];
  const muted = new Map((p?.notify.elsewhere.shows ?? []).map((x) => [x.showId, x]));
  const row = (s: HomeShow) => {
    const x = muted.get(s.show.id);
    // Only what's set unlike your usual.
    const line = [
      x?.muted ? `Notifications off${x.muted === "forever" ? "" : ` ${muteEnd(x.muted, now)}`}` : null,
      s.private ? "Only you see it" : null,
      !s.games.length && s.status !== "completed" && s.keepUp === "auto" ? "Marked watched as it airs" : null,
    ]
      .filter(Boolean)
      .join(" · ");
    return <ValueRow key={s.seasonId} data={`show-${s.seasonId}`} mark={<ShowMark s={s} />} title={plain(s)} value={watched(s)} line={line || undefined} onClick={() => openShowOptions(s.seasonId)} />;
  };
  const tv = all.filter((s) => s.show.kind !== "sport");
  const sports = all.filter((s) => s.show.kind === "sport");
  return (
    <YouPage page={page} title="Your shows">
      {home && !all.length && <p className="px-1 text-body text-muted-foreground">Shows you add to Home show up here.</p>}
      {tv.length > 0 && <Rows data="tv">{tv.map(row)}</Rows>}
      {sports.length > 0 && (
        <section>
          <RowsHead>Sports</RowsHead>
          <Rows data="sports">{sports.map(row)}</Rows>
        </section>
      )}
    </YouPage>
  );
}
