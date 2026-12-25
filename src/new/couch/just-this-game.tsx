"use client";

import { Gamepad2, MessageCircle, Tv, type LucideIcon } from "lucide-react";
import type { JustGames, KeptGame } from "@/lib/server/just-this-game";
import { couches, useAfterJustGames } from "../data";
import { Rows, ValueRow } from "../settings/rows";
import { Btn } from "../ui/parts";
import { ShowArt } from "../ui/show-bar";
import { toast } from "../ui/toast";

// "Just this game" (docs/PLAN-ways-in.md, slice 1a; its drawing: docs/design-round/ways-in, lou-sheet and lou-ask): on somebody's sheet, for whoever
// started the couch. They keep the games they play and come off the couch. What they keep and what they stop seeing is said before it's done, as two
// short lists and nothing to explain, and each button says where it leaves them. Neither's yellow: it isn't something to do, only something you can.

/** What it's called: by the game there is, or theirs. */
const called = (n: number) => (n === 1 ? "Just this game" : "Just their games");
const theirs = (keeps: KeptGame[]) => (keeps.length === 1 ? keeps[0].name : `their ${keeps.length} games`);
/** As many as are named before the rest are a number. */
const NAMED = 4;

/** Its row, at the foot of their sheet. Nothing for somebody in no game: there'd be nothing to leave them. */
export function JustThisGameRow({ d, onAsk }: { d: JustGames | undefined; onAsk: () => void }) {
  if (!d?.keeps.length) return null;
  return (
    <div className="mt-4">
      <Rows data="just-this-game" flat>
        <ValueRow data="just-this-game" icon={Gamepad2} title={called(d.keeps.length)} line={`Keeps ${theirs(d.keeps)}, and comes off the couch`} onClick={onAsk} />
      </Rows>
    </div>
  );
}

export const justThisGameAsk = (d: JustGames) => `${called(d.keeps.length)}?`;

const Gone = ({ icon: Icon, children }: { icon: LucideIcon; children: string }) => (
  <li className="flex min-h-[46px] items-center gap-3 border-t border-border px-3.5 py-2 text-row first:border-t-0">
    <Icon className="size-5 flex-none text-muted-foreground" aria-hidden />
    <span className="min-w-0 flex-1">{children}</span>
  </li>
);

/** Asked before it's done, in the sheet's place. */
export function JustThisGameAsk({ couchId, userId, d, onBack, onDone }: { couchId: string; userId: string; d: JustGames; onBack: () => void; onDone: () => void }) {
  const after = useAfterJustGames(couchId, userId);
  const { name, keeps, past, others } = d;
  const more = keeps.length - NAMED;
  return (
    <div data-just-this-game-ask={name}>
      <h3 className="type-head mb-2">{name} keeps</h3>
      <ul data-keeps className="rounded-[4px] bg-background">
        {(more > 1 ? keeps.slice(0, NAMED) : keeps).map((g) => (
          <li key={g.leagueId} className="flex min-h-[56px] items-center gap-3 border-t border-border px-3.5 py-2 first:border-t-0">
            <ShowArt seasonId={`keeps-${g.leagueId}`} artUrl={g.artUrl} name={g.league ? g.league.split("/")[1].toUpperCase() : g.show} bare={!!g.league} className="h-8 w-11 flex-none rounded-[3px] text-detail" />
            <b className="type-row min-w-0 flex-1 truncate">{g.name}</b>
          </li>
        ))}
        {more > 1 && <li className="flex min-h-[46px] items-center border-t border-border px-3.5 text-row text-muted-foreground">And {more} more</li>}
        {past > 0 && <li data-past={past} className="flex min-h-[46px] items-center border-t border-border px-3.5 text-row text-muted-foreground">And {past === 1 ? "one they’ve finished" : `${past} they’ve finished`}</li>}
      </ul>
      <h3 className="type-head mb-2 mt-5">And stops seeing</h3>
      <ul data-stops className="rounded-[4px] bg-background">
        <Gone icon={MessageCircle}>The couch’s Chat</Gone>
        <Gone icon={Tv}>What you all watch, and how far you are</Gone>
        {others > 0 && <Gone icon={Gamepad2}>{others === 1 ? "The couch’s other game" : `The couch’s ${others} other games`}</Gone>}
      </ul>
      <div className="mt-5 grid grid-cols-2 gap-2.5">
        <Btn className="h-[50px] whitespace-nowrap px-2" data-keep-on onClick={onBack}>
          Keep on the couch
        </Btn>
        <Btn
          className="h-[50px] whitespace-nowrap px-2"
          data-just-this-game-go
          action={async () => {
            const { id } = await couches.justGames(couchId, userId);
            onDone();
            await after();
            toast(`${name} has just ${theirs(keeps)} now`, {
              ms: 10_000,
              undo: () =>
                void couches
                  .backOn(couchId, userId, id)
                  .then(after)
                  .then(() => toast(`${name}’s back on the couch`))
                  .catch((e) => toast.quiet((e as Error).message)),
            });
          }}
        >
          {called(keeps.length)}
        </Btn>
      </div>
      <p className="mt-3 text-center text-body-small text-muted-foreground">Nobody gets a message about it.</p>
    </div>
  );
}
