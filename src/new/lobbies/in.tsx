"use client";

// A lobby you've a seat in (docs/PLAN-lobbies.md; /lobbies/<id>, for whoever's in it alone): the same page as its door, with your seat taken. Picking, the episode with everybody's comments and how you did are the
// next of it to come (that plan, part 3): till they're here it says so, and what else there is on the episode is a tap away.
import { useMemo } from "react";
import { ListPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { lobbyPaths, seasonLine } from "@/lib/lobbies";
import type { LobbyRead } from "@/lib/server/show-lobbies";
import { CoverProvider } from "../covers/parts";
import { goTo } from "../nav";
import { DoorArt, DoorName, drawn, Seat } from "./door";
import { isPrivate, roomLeft, SendLink } from "./own";
import { LobbyTop, Quiet, Yellow, type LobbyMe } from "./parts";
import { worldOf, type Cast } from "./show";

export function LobbyIn({ first: l, cast, me }: { first: LobbyRead; cast: Cast; me: LobbyMe }) {
  const router = useRouter();
  const world = useMemo(() => worldOf(cast, l.season.artUrl), [cast, l.season.artUrl]);
  const up = lobbyPaths.show(l.season.id, { episode: l.episode.n });
  const you = l.who.find((w) => w.you);
  const others = l.who.filter((w) => !w.you);
  const bots = others.filter((w) => w.bot);
  return (
    <CoverProvider value={world}>
      <main data-lobby-in={l.id} className="relative flex min-h-[100svh] flex-col overflow-x-clip">
        <DoorArt s={l.season} kind={l.kind} />
        <LobbyTop up={up} me={me} right={l.private ? isPrivate : undefined} />
        <DoorName name={l.name} on={`${seasonLine(l.season)}, ${l.season.words.episode} ${l.episode.n}`} line={`${l.line.replace(/\.$/, "")}.`} />
        <ul aria-label="Who’s in it" className="relative mt-5 grid grid-cols-5 gap-y-2 px-3">
          <Seat you me={me} who={you} name="You" />
          {others.map((w, i) => (
            <Seat key={w.seat} who={w.bot ? drawn(w, i) : w} name={w.bot ? undefined : w.name} />
          ))}
          {Array.from({ length: l.private ? roomLeft(l.who.length, l.seats.of) : Math.max(0, l.seats.of - l.who.length) }, (_, i) => (
            <Seat key={`e${i}`} plus={!!l.private} />
          ))}
        </ul>
        <div className="relative mt-auto px-4 pb-[calc(20px+env(safe-area-inset-bottom,0px))] pt-4">
          {bots.length > 0 && <p className="mb-4 text-body font-semibold leading-snug">Bots are keeping seats warm. Real people take their places as they come.</p>}
          {l.private?.letters ? (
            <>
              <SendLink letters={l.private.letters} what={`${l.name} on ${seasonLine(l.season)}`} />
              <p className="mt-3 text-center text-body-small font-semibold text-foreground/85">Picking opens this week. They can come in till then.</p>
            </>
          ) : (
            <Yellow data-next="pick" off line={you ? `As ${you.name}. Picking opens this week` : "Picking opens this week"}>
              You’re in
            </Yellow>
          )}
          <Quiet data-next="more" icon={ListPlus} onClick={() => goTo(router, up)}>
            {`More on this ${l.season.words.episode.toLowerCase()}`}
          </Quiet>
        </div>
      </main>
    </CoverProvider>
  );
}
