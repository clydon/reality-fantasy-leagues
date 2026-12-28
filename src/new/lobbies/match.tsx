"use client";

// A sport's game, and everything on it you could walk into (docs/PLAN-lobbies.md): the same page as a show's (show.tsx), its two teams in place of the picture and no episode to choose. Its lobby is one of the
// party's rooms (src/play), which has a page of its own. The score's never here.
import { useMemo } from "react";
import { lobbyPaths, matchLine, ownRoomFor, type MatchPage } from "@/lib/lobbies";
import { sidesOf, teamLook } from "@/lib/team-look/colours";
import { Letters, SportMark } from "@/lib/team-look/view";
import { splitOf, sportOf, wideOf } from "@/lib/team-look/draw";
import type { CoverWorld } from "../covers/cast";
import { CoverProvider } from "../covers/parts";
import { paths } from "../routes";
import { toast } from "../ui/toast";
import { Examples, Head, LobbyTop, type LobbyMe } from "./parts";
import { LobbyRow } from "./row";
import { YourRules } from "./show";
import { useWhen } from "./when";

const H = 206;
export function MatchLobbies({ first, me, friends, examples }: { first: MatchPage; me: LobbyMe | null; friends: boolean; examples: boolean }) {
  const { match: m, lobbies } = first;
  const kits = useMemo(() => [teamLook(m.away), teamLook(m.home)] as const, [m]);
  const on = sidesOf(kits[0], kits[1]);
  const sport = sportOf(m.league);
  const when = useWhen(m.at);
  const world = useMemo<CoverWorld>(() => ({ sport: true, art: null, people: [], gone: [], couch: [], teams: [m.away, m.home].map((t) => ({ abbr: t.abbr, color: t.color })) }), [m]);
  const open = lobbies.filter((t) => t.open === true);
  const [game, week] = [lobbies.filter((t) => t.open !== true && t.group === "episode"), lobbies.filter((t) => t.group === "season")];
  /** What's still to come says so, and offers the one that's open. */
  const notYet = () => toast("We’re still building that one", open[0]?.go ? { undo: () => void (location.href = open[0].go!), label: open[0].name } : { quiet: true });
  // As high as the drawing's, and never into the mark: three wide letters step down to the room there is on a phone 320 across.
  const high = (i: 0 | 1) => `min(64px, calc((50vw - 52px) / ${wideOf(kits[i].abbr).toFixed(3)}))`;
  return (
    <CoverProvider value={world}>
      <main data-lobbies={m.event} className="pb-10">
        <div className="relative overflow-hidden" style={{ height: H, background: splitOf(on[0], on[1], 5) }}>
          <i aria-hidden className="absolute inset-0 block bg-[linear-gradient(180deg,rgba(6,8,12,.55),transparent_30%,transparent_66%,rgba(6,8,12,.9))]" />
          <LobbyTop up={me ? paths.games : lobbyPaths.front} me={me} />
          <span aria-hidden className="absolute inset-x-5 top-[71px] flex h-16 items-center justify-between">
            {[m.away, m.home].map((t, i) => (
              <Letters key={t.id} abbr={t.abbr} color={t.color} alt={t.alt} h={64} on={on[i]} style={{ height: high(i as 0 | 1), width: "auto" }} />
            ))}
          </span>
          {sport && <SportMark sport={sport} size={62} ring style={{ position: "absolute", left: "50%", top: H / 2, margin: -31 }} />}
          <h1 className="absolute inset-x-4 bottom-2.5 flex items-center justify-between text-body font-extrabold">
            {matchLine(m)}
            {m.state === "in" ? (
              <span className="flex items-center gap-2">
                <i className="block size-3 rounded-full bg-live" />
                Live
              </span>
            ) : (
              <span>{m.state === "post" ? "Over" : when}</span>
            )}
          </h1>
        </div>
        <div className="mt-3 grid gap-2 px-4">
          {open.map((t) => (
            <LobbyRow key={t.kind} t={friends ? { ...t, playing: 0 } : t} lead href={friends ? ownRoomFor(m.event) : (t.go ?? "#")} />
          ))}
        </div>
        {game.length > 0 && !friends && (
          <>
            <Head>This game</Head>
            <div className="grid gap-2 px-4">{game.map((t) => <LobbyRow key={t.kind} t={t} href="#" onSoon={notYet} />)}</div>
          </>
        )}
        {week.length > 0 && !friends && (
          <>
            <Head right={me ? undefined : "Free account"}>This week</Head>
            <div className="grid gap-2 px-4">{week.map((t) => <LobbyRow key={t.kind} t={t} href="#" onSoon={notYet} />)}</div>
          </>
        )}
        <YourRules me={me} />
        <Examples on={examples && !friends} />
      </main>
    </CoverProvider>
  );
}
