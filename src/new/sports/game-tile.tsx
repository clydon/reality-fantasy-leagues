"use client";

import type { ReactNode } from "react";
import { Pictogram } from "../couch/gallery-bold/icons";

// A game to start, drawn as its picture (the user, 2026-11-29, on the league page: "a subtle suggested game ... using a graphic to
// describe the suggested game"; the Games tab "to not confuse the user and still be exciting"; the story: claude.ai artifact
// FHNdWnPNG212BLhzJG9APf). The picture is the Start a game gallery's pictogram for that kind of game (gallery-bold/icons.tsx), so a
// game looks the same everywhere; on a square of its teams' colours when it's about them, else the raised ground.

const hex = (c: string | null | undefined) => (c && /^[0-9a-f]{6}$/i.test(c) ? `#${c}` : null);

/** The square: a game's pictogram on its teams' colours (one, or two split corner to corner), or the raised ground. */
export function GameArt({ icon, colors = [], size = 52, soon }: { icon: string; colors?: (string | null | undefined)[]; size?: number; soon?: boolean }) {
  const [a, b] = colors.map(hex).filter(Boolean) as string[];
  const ground = soon ? undefined : a && b ? `linear-gradient(135deg, ${a} 0 50%, ${b} 50% 100%)` : a ?? undefined;
  return (
    <span
      aria-hidden
      className={`grid flex-none place-items-center rounded-[10px] ${soon ? "text-muted-foreground outline-[1.5px] -outline-offset-[1.5px] outline-dashed outline-edge" : ground ? "text-white" : "bg-secondary text-foreground"}`}
      style={{ width: size, height: size, background: ground }}
    >
      <Pictogram id={icon} className={size >= 48 ? "size-[34px]" : "size-6"} />
    </span>
  );
}

/** A game to start in the Games tab's grid: its picture, its name, what you do, how long it runs. `soon`: shown, dashed, not yet. */
export function GameTile(p: { data: string; icon: string; colors?: (string | null | undefined)[]; name: string; line: string; length: string; soon?: boolean; busy?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      data-game-tile={p.data}
      aria-disabled={p.soon || p.busy || undefined}
      aria-busy={p.busy || undefined}
      onClick={p.busy ? undefined : p.onClick}
      className={`nd-press flex min-h-[132px] min-w-0 flex-col gap-0.5 rounded-[8px] p-2.5 text-left focus-visible:outline-2 focus-visible:outline-foreground ${p.soon ? "outline-[1.5px] -outline-offset-[1.5px] outline-dashed outline-edge" : "bg-card"}`}
    >
      <span className="relative self-start">
        <span className={p.busy ? "block opacity-40" : "block"}>
          <GameArt icon={p.icon} colors={p.colors} soon={p.soon} />
        </span>
        {p.busy && (
          <span className="absolute inset-0 grid place-items-center" aria-hidden>
            <span className="size-6 animate-spin rounded-full border-[3px] border-border border-t-foreground motion-reduce:animate-none" />
          </span>
        )}
      </span>
      <b className={`mt-1.5 text-body-small leading-tight ${p.soon ? "text-muted-foreground" : ""}`}>{p.name}</b>
      <small className="text-[11.5px] leading-snug text-muted-foreground">{p.line}</small>
      <em className={`mt-auto pt-1.5 text-badge font-bold not-italic tracking-[.02em] ${p.busy ? "animate-pulse text-foreground" : "text-muted-foreground"}`}>{p.busy ? "Starting…" : p.length}</em>
    </button>
  );
}

/** A row of tiles: three to a row, two when there are two (never one alone in a row of three). */
export function GameTiles({ children, count }: { children: ReactNode; count: number }) {
  return <div className={`grid gap-2 ${count === 2 || count === 4 ? "grid-cols-2" : "grid-cols-3"}`}>{children}</div>;
}

/** This week's Up next: one game suggested for your team's next game, its picture saying what it is; Play starts it. */
export function UpNextCard(p: { data: string; icon: string; colors?: (string | null | undefined)[]; title: string; line: string; onPlay: () => void }) {
  return (
    <button
      type="button"
      data-up-next={p.data}
      onClick={p.onPlay}
      className="nd-press grid w-full grid-cols-[52px_1fr_auto] items-center gap-3 rounded-[6px] bg-card py-2.5 pl-2.5 pr-3 text-left focus-visible:outline-2 focus-visible:outline-foreground"
    >
      <GameArt icon={p.icon} colors={p.colors} />
      <span className="min-w-0">
        <b className="block text-row leading-tight">{p.title}</b>
        <small className="mt-0.5 block text-[12.5px] leading-snug text-muted-foreground">{p.line}</small>
      </span>
      <span className="rounded-full px-3 py-2 text-body-small font-bold outline-1 -outline-offset-1 outline-edge">Play</span>
    </button>
  );
}
