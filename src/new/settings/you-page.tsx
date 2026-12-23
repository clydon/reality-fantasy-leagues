"use client";

import type { ReactNode } from "react";
import type { Home, HomeShow, profileApi } from "../data";
import { PushedPage, type usePushedPage } from "../ui/page";
import { ShowArt } from "../ui/show-bar";
import { plain } from "./keep-up";

// What the pages behind your page's rows share (you.tsx; docs/design-round/settings-one-door.md): one frame, one way to save, and a
// show drawn as a row's mark. Each is one level down, and nothing on them opens another page of settings.

export type Page = ReturnType<typeof usePushedPage>;
export type Save = (body: Parameters<typeof profileApi.save>[0], said: string, undo?: Parameters<typeof profileApi.save>[0]) => Promise<void>;

export function YouPage({ page, title, children }: { page: Page; title: string; children: ReactNode }) {
  return (
    <PushedPage open={page.open} onClose={page.close} title={title} back="You">
      <div data-you-page={title} className="flex flex-col gap-3.5 px-4 pb-12 pt-4">
        {children}
      </div>
    </PushedPage>
  );
}

/** Yours (one you follow, or one you play), what's on now first, then finished. */
export const mineOf = (home: Home) => home.shows.filter((s) => s.following || s.games.length > 0).sort((a, b) => Number(a.status === "completed") - Number(b.status === "completed"));

/** Its art, as a row's mark. */
export function ShowMark({ s }: { s: HomeShow }) {
  return <ShowArt seasonId={s.seasonId} artUrl={s.show.artUrl} name={plain(s)} bare className="size-8 rounded-[5px]" />;
}
