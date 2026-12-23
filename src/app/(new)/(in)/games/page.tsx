import type { Metadata } from "next";
import { GamesPage } from "@/new/play/games-page";

export const metadata: Metadata = { title: "Games" };

// Games (docs/PLAN-play.md slice 3): somewhere to find something to play, one tap from Home, which keeps what's due.
export default function Games() {
  return <GamesPage />;
}
