"use client";

import { MessageSquareText, UserRound, Vibrate } from "lucide-react";
import type { Profile } from "../data";
import { setBuzzOn, useBuzzOn } from "../show/buzz";
import { useCanBuzz } from "./notify";
import { Rows, ToggleRow } from "./rows";
import { YouPage, type Page, type Save } from "./you-page";

/** Watch along, one row into your page: this phone's buzz (where a phone can), and what Reddit's comments show you. */
export function WatchPage({ page, p, save }: { page: Page; p: Profile | undefined; save: Save }) {
  const able = useCanBuzz();
  const buzz = useBuzzOn();
  const swearing = p?.redditSwearing === true;
  const covered = p?.redditNamesHidden === true;
  return (
    <YouPage page={page} title="Watch along">
      <Rows data="watch">
        {able && <ToggleRow data="watch-buzz" icon={Vibrate} title="Vibrate" on={buzz} onChange={setBuzzOn} />}
        <ToggleRow
          data="reddit-swearing"
          icon={MessageSquareText}
          title="Hide swearing on Reddit"
          on={!swearing}
          disabled={!p}
          onChange={(on) => void save({ redditSwearing: !on }, on ? "Swearing hidden" : "Swearing shows", { redditSwearing: on })}
        />
        <ToggleRow
          data="reddit-names"
          icon={UserRound}
          title="Cover names on Reddit"
          on={covered}
          disabled={!p}
          onChange={(on) => void save({ redditNamesHidden: on }, on ? "Names covered. Tap one to see it" : "Names show", { redditNamesHidden: !on })}
        />
      </Rows>
    </YouPage>
  );
}
