"use client";

import { MessageSquareText, UserRound } from "lucide-react";
import type { Profile } from "../data";
import { Rows, ToggleRow } from "./rows";
import { YouPage, type Page, type Save } from "./you-page";

/** Reddit comments, one row into your page: what a watch along shows you of them. */
export function RedditPage({ page, p, save }: { page: Page; p: Profile | undefined; save: Save }) {
  const swearing = p?.redditSwearing === true;
  const covered = p?.redditNamesHidden === true;
  return (
    <YouPage page={page} title="Reddit comments">
      <Rows data="reddit">
        <ToggleRow data="reddit-swearing" icon={MessageSquareText} title="Hide swearing" on={!swearing} disabled={!p} onChange={(on) => void save({ redditSwearing: !on }, on ? "Swearing hidden" : "Swearing shows", { redditSwearing: on })} />
        <ToggleRow
          data="reddit-names"
          icon={UserRound}
          title="Cover people's names"
          on={covered}
          disabled={!p}
          onChange={(on) => void save({ redditNamesHidden: on }, on ? "Names covered. Tap one to see it" : "Names show", { redditNamesHidden: !on })}
        />
      </Rows>
    </YouPage>
  );
}
