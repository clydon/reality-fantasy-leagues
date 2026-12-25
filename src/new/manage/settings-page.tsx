"use client";

// A game's settings (docs/design-round/game-board-shape.md), pushed over the game or over Games you run: one block that is the game, each part of it opening what changes it. For anybody in
// the game's couch: whoever runs it changes it, everybody else reads it, each as far as they've watched. This is the frame every page has; what's on it (settings.tsx) isn't sent with every
// page (../later.tsx), and what changes a part is only fetched once somebody's here (board/part-sheet.tsx).
//
// A link opens it: ?page=game-settings&game=<league id>, and &line=<pace | lock | lineup | team | questions | joining | length | waivers | moments> with that open.
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { endOf, startOf } from "@/lib/game/game-board";
import { builtName, sportsTitle } from "@/lib/sports/game-title";
import { kindOf } from "@/lib/game/spans";
import { DidntLoad } from "../couch/people-table";
import { useGameBoard, type GameBoard } from "../data";
import { later, type Wait } from "../later";
import type { ShowData } from "../screens/show-space";
import { LaterWait } from "../ui/later-failed";
import { PushedPage, usePushedPage } from "../ui/page";
import { EmptyState } from "../ui/parts";
import { ShowArt } from "../ui/show-bar";
import { kickerOf } from "../ui/title-card";
import { Head, Waiting } from "./board/view";
import { NameSheet } from "./name";
import { InviteSheet } from "./person";
import { useAfterBoard } from "./use-board";

/** The page that holds one game's settings, pushed over wherever it's opened from. */
export const useGameSettingsPage = () => usePushedPage("game-settings", ["game", "from", "line"]);

const Body = later("game-settings", () => import("./settings").then((m) => m.GameSettingsBody), BodyWaiting);
function BodyWaiting({ wait }: { wait: Wait }) {
  return wait.failed ? <LaterWait wait={wait} what="its settings" block="" /> : <Waiting />;
}
/** Whether anybody new can come into it. */
const takesPeople = (g: GameBoard) => g.is !== "over" && !g.frozen && !g.archived && g.spec.extras?.join !== "locked";

export function GameSettingsPage({ seasonId, show }: { seasonId: string; show: ShowData }) {
  const page = useGameSettingsPage();
  const params = useSearchParams();
  const id = params.get("game");
  const from = params.get("from");
  const couchId = show.couch?.id ?? null;
  const q = useGameBoard(seasonId, couchId, id, page.open);
  const [sheet, setSheet] = useState<"invite" | "name" | null>(null);
  const after = useAfterBoard(seasonId, couchId, id);
  const g = q.data;
  const h = show.header;
  const league = h?.sportsLeague ?? null;
  // Its own name, before the read's back too: whoever opened it tapped it. A sport's goes by what it is, and over it what it's on ("Eagles at Jets, NFL Week 12").
  const name = g?.name ?? show.games.find((x) => x.leagueId === id)?.name ?? "";
  const titled = league && h && g ? sportsTitle({ name: g.name, from: startOf(g.spec), to: endOf(g.spec), names: h.gameNames ?? null, season: h.show.name, league: league.split("/").pop()!.toUpperCase(), ask: null }) : null;
  const called = titled?.title ?? (league && builtName(name) ? kindOf(name) : name);
  const back = from === "game" ? called || "Back" : from === "games" ? "Games you run" : (h?.show.name ?? "Back").replace(/^The /, "");
  const gone = !g && (q.error as { status?: number } | null)?.status === 404;
  return (
    <PushedPage
      open={page.open}
      onClose={page.close}
      title="Settings"
      back={back}
      head={
        <Head
          art={<ShowArt seasonId={`settings-${seasonId}`} artUrl={h?.show.backdropUrl ?? h?.show.artUrl ?? null} name={h?.show.name ?? ""} bare className="absolute inset-0 size-full opacity-80" position="50% 24%" />}
          kicker={titled?.kicker ?? (h ? kickerOf(h.show.name.replace(/^The /, ""), h) : " ")}
          name={called || " "}
          seats={g?.people ?? []}
          onInvite={g && takesPeople(g) ? () => setSheet("invite") : undefined}
          onRename={g?.you === "runs" ? () => setSheet("name") : undefined}
        />
      }
    >
      <main data-game-settings={id ?? ""} data-game-is={g?.is} className="px-4 pb-16 pt-1">
        {gone ? (
          <EmptyState title="That game isn’t here" line="It’s been put away, or it’s on another couch." />
        ) : q.error && !g ? (
          <DidntLoad again={() => q.refetch()} />
        ) : !g || !id || !couchId ? (
          <Waiting />
        ) : (
          <Body key={id} seasonId={seasonId} couchId={couchId} leagueId={id} called={called} line={params.get("line")} onInvite={takesPeople(g) ? () => setSheet("invite") : undefined} />
        )}
      </main>
      {sheet === "invite" && id && couchId && <InviteSheet couchId={couchId} leagueId={id} name={called} onClose={() => setSheet(null)} />}
      {sheet === "name" && g && <NameSheet leagueId={g.id} name={g.name} after={after} onClose={() => setSheet(null)} />}
    </PushedPage>
  );
}
