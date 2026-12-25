"use client";

import type { ReactNode } from "react";
import { wideOf } from "@/lib/game/adding";
import { useFill } from "../data";
import { paths } from "../routes";
import { CallSheet, RetryButton, useFillPaste, useFillSync } from "../show/getting-ready";
import { GoLink } from "../ui/go";
import { HeadArt, type Head } from "./add-it";

// Added, and being got ready (Add a show): the show it was a moment ago, its picture and its name where they were, now on your list, with what's being
// looked up under it as it comes in (show/getting-ready.tsx), so adding a show reads as one thing. The yellow goes to it; X leaves it to carry on by itself.

export interface Added {
  seasonId: string;
  label: string;
  /** The head it had as it was added; none where nothing was asked first. */
  head?: Head | null;
}

export function useAdded(a: Added | null, onDone: () => void): { title: string; hero: { art: ReactNode; kicker: ReactNode; aside: ReactNode }; body: ReactNode; foot: ReactNode } | null {
  const id = a?.seasonId ?? null;
  const f = useFill(id).data;
  useFillSync(id ?? "", id ? f : undefined);
  const paste = useFillPaste(f);
  if (!a) return null;
  const head = a.head ?? { title: a.label, season: null, wide: wideOf({ ours: f?.backdropUrl, poster: f?.artUrl }), id: a.seasonId, poster: f?.artUrl ?? null };
  return {
    title: head.title,
    hero: {
      art: <HeadArt key={head.wide?.src ?? "none"} wide={head.wide} id={head.id} poster={head.poster} />,
      kicker: "On your list",
      aside: head.season ? <span data-added-season className="flex h-11 max-w-[46%] flex-none items-center truncate rounded-[3px] bg-background/75 px-3 text-row font-bold">{head.season}</span> : null,
    },
    body: (
      <div data-added-ready={f?.status ?? "reading"} className="pb-1 pt-4">
        {f ? <CallSheet f={f} onPaste={paste.open} make={onDone} lead={false} /> : <div aria-busy className="h-[220px] animate-pulse rounded-[4px] bg-background" />}
        {f?.status === "stuck" && !f.needsLook && <RetryButton seasonId={a.seasonId} />}
        {paste.sheet}
      </div>
    ),
    foot: (
      <GoLink href={paths.show(a.seasonId)} onClick={onDone} data-added-go>
        Go to show
      </GoLink>
    ),
  };
}
