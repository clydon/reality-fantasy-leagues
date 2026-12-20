"use client";

import { ChevronLeft } from "lucide-react";
import { useHome, type JoinGame } from "../data";
import { CallCard } from "./call-card";
import { useLiveGame, useOpenSportLive, useSides } from "./live-view";
import { PlayPlate } from "./parts";
import { clockOf, dayOf, useGameScore } from "./scores";

/**
 * A call's own page (BACKLOG 308; docs/design-round/call-elsewhere-journey.md): what an old link, the bell's history or the desk opens
 * for a call, in place of a season game's page. The call as its card in the chat draws it (answer it while it's open; settled, with
 * everyone's picks), its game and when it was made above, and one way on: the watch along. Held from you (scores hidden, behind, a final
 * you haven't seen): the question alone, nothing of how it went.
 */
export function CallPage({ c, couchId, onBack }: { c: JoinGame; couchId: string | null; onBack: () => void }) {
  const call = c.call ?? null;
  // Its line isn't in the chat yet (Start's 10-second Undo): nothing of the game to read.
  if (!call) return <CallFrame onBack={onBack} kicker="The game" title="A call" />;
  return <CallPageBody c={c} call={call} couchId={couchId} onBack={onBack} />;
}

function CallPageBody({ c, call, couchId, onBack }: { c: JoinGame; call: NonNullable<JoinGame["call"]>; couchId: string | null; onBack: () => void }) {
  const game = useLiveGame(call.league, call.event);
  const sides = useSides(call.league, game);
  const meId = useHome().data?.user.id ?? null;
  const at = game?.startsAt != null ? new Date(game.startsAt).toISOString() : null;
  const sc = useGameScore(game ? { id: call.event, at, state: game.status, final: game.status === "post" } : null);
  const held = !!game && sc.started && !sc.open;
  const openLive = useOpenSportLive();
  const made = new Date(call.at).toISOString();
  const mine = !!meId && call.byId === meId;
  return (
    <CallFrame onBack={onBack} kicker={`${call.eventName ?? "The game"} · ${dayOf(made)} ${clockOf(made)}`} title={mine ? "Your call" : `${call.by}'s call`}>
      {held ? (
        <div data-call-held className="mx-4 mt-5 rounded-[10px] bg-card p-4 outline-1 -outline-offset-1 outline-edge">
          <p className="type-caption text-[22px] leading-tight">{call.text}</p>
          <p className="mt-2 text-[14px] leading-snug text-muted-foreground">How it went is hidden until you&rsquo;re there in the watch along.</p>
        </div>
      ) : (
        <div className="mx-4 mt-5">
          <CallCard league={call.league} leagueId={c.leagueId} couchId={couchId} sides={sides} text={call.text} by={{ name: call.by, userId: call.byId, mine }} when={clockOf(made)} at={null} bare />
        </div>
      )}
      <div className="mx-4 mt-6">
        <PlayPlate data="call-page-live" title="Open the watch along" line={held ? "Where you are: the score stays held" : "The call's card is in its chat"} onClick={() => openLive(call.league, call.event)} />
      </div>
    </CallFrame>
  );
}

function CallFrame({ onBack, kicker, title, children }: { onBack: () => void; kicker: string; title: string; children?: React.ReactNode }) {
  return (
    <div data-call-page className="pb-10">
      <div className="flex h-14 items-center px-2.5">
        <button type="button" onClick={onBack} data-game-back className="nd-press flex h-11 items-center gap-0.5 rounded-[3px] pl-1 pr-2 text-[15px] font-semibold">
          <ChevronLeft className="size-5" aria-hidden />
          Back
        </button>
      </div>
      <header className="mx-4 mt-2">
        <p className="type-caption text-[13px] tracking-[0.06em] text-muted-foreground">{kicker}</p>
        <h1 className="type-caption mt-1 text-[40px] leading-[0.95]">{title}</h1>
      </header>
      {children ?? <p className="mx-4 mt-6 text-[15px] leading-snug text-muted-foreground">It goes in the game&rsquo;s chat in a few seconds, as a card everyone answers there.</p>}
    </div>
  );
}
