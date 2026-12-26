"use client";

import type { ReactNode } from "react";
import { Recommended } from "../ui/recommended";

/** A few choices, each with what it does: one connected panel, the chosen one lifted (DESIGN.md, the Connected Group Rule). */
export function Choices({ children, label, ...data }: { children: ReactNode; label?: string } & Record<`data-${string}`, string | undefined>) {
  return (
    <div {...data} role="group" aria-label={label} className="overflow-hidden rounded-[4px] bg-secondary [&>*+*]:border-t [&>*+*]:border-border">
      {children}
    </div>
  );
}

/** A choice on a page for whoever runs a game: chosen as anything chosen is, a lift with the ink's rule along its top, or set aside with why. Shared by the
 *  game's own lines (game-settings.tsx) and its waivers' (backstage/waivers.tsx), so a rule picked anywhere on the page looks the
 *  same. `dataset`: the choice's own data attributes for the checks (`{ "data-feel": "casual" }`); `children` sit under its line. */
export function Choice({
  data,
  title,
  line,
  why,
  tag,
  recommended,
  chosen,
  onPick,
  dataset,
  children,
}: {
  data: string;
  title: string;
  /** What it does, where its name doesn't say it. */
  line?: string;
  why?: string | null;
  tag?: string | null;
  /** The one Recommended tag (ui/recommended.tsx). */
  recommended?: boolean;
  chosen: boolean;
  onPick?: () => void;
  dataset?: Record<string, string>;
  children?: ReactNode;
}) {
  const off = !chosen && !!why;
  return (
    <button
      type="button"
      data-settings-choice={data}
      {...dataset}
      aria-pressed={chosen}
      aria-disabled={off || !onPick}
      onClick={() => !off && onPick?.()}
      className={`nd-press flex min-h-11 w-full flex-col justify-center px-3 py-2.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring ${chosen ? "chosen" : ""}`}
    >
      <span className="flex items-start justify-between gap-2">
        <b className={`text-row font-semibold leading-tight ${off ? "text-muted-foreground" : ""}`}>{title}</b>
        <span className="flex flex-none items-center gap-1.5 pt-0.5">
          {recommended && <Recommended />}
          {tag && <span className="text-[12px] text-muted-foreground">{tag}</span>}
        </span>
      </span>
      {line && <span className="mt-1 text-detail leading-snug text-muted-foreground">{line}</span>}
      {off && <span className="mt-1 text-detail font-semibold leading-snug">{why}</span>}
      {children}
    </button>
  );
}
