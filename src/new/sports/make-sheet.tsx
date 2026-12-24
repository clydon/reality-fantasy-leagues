"use client";

import { useSyncExternalStore } from "react";
import { later, type Wait } from "../later";
import { LaterFailed } from "../ui/later-failed";
import { Sheet } from "../ui/sheet";
import { makeOpen, openMakeGame, subscribeMake, type MakeTarget } from "./make-open";

// Make a game's sheet, mounted once beside the sports sheets. The sheet itself (make-game.tsx) isn't sent with every page (../later.tsx).

const MakeGame = later("make-game", () => import("./make-game").then((m) => m.MakeGame), MakeWaiting);
function MakeWaiting({ onClose, wait }: { target: MakeTarget; onClose: () => void; wait: Wait }) {
  return (
    <Sheet open tall onOpenChange={(o) => !o && onClose()} title="Make a game">
      {wait.failed ? <LaterFailed again={wait.again} /> : <div aria-busy className="h-72 animate-pulse rounded-[4px] bg-secondary" />}
    </Sheet>
  );
}

export function MakeGameSheet() {
  const { t, n } = useSyncExternalStore(subscribeMake, makeOpen, makeOpen);
  if (!t) return null;
  return <MakeGame key={`${t.league}:${t.event}:${n}`} target={t} onClose={() => openMakeGame(null)} />;
}
