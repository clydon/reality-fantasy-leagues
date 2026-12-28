"use client";

// A sport's game, and everything on it you could walk into (docs/PLAN-lobbies.md): the same page as a show's (show.tsx), its two teams in place of the picture and no episode to choose. Its lobby is one of the
// party's rooms (src/play), which has a page of its own. The score's never here.
import { useEffect, useMemo } from "react";
import { lobbyPaths, matchLine, ownRoomFor, type LobbyMatch, type MatchPage } from "@/lib/lobbies";
import { step } from "@/lib/step";
import { sidesOf, teamLook } from "@/lib/team-look/colours";
import { Letters, SportMark } from "@/lib/team-look/view";
import { splitOf, sportOf, wideOf } from "@/lib/team-look/draw";
import type { CoverWorld } from "../covers/cast";
import { CoverProvider } from "../covers/parts";
import { paths } from "../routes";
import { Head, LobbyTop, type LobbyMe } from "./parts";
import { LobbyRow } from "./row";
import { YourRules } from "./show";
import { useWhen } from "./when";

const H = 206;
/** A row's picture on this game: its two teams' letters on their fields, as its poster has them, and what you'd do between them (a call; any three of theirs: who they'll be isn't known here, so nobody's drawn). */
const Between = ({ m, on, says }: { m: LobbyMatch; on: [string, string]; says: string }) => (
  <span aria-hidden className="absolute inset-0 grid place-items-center" style={{ background: splitOf(on[0], on[1], 3) }}>
    <Letters {...m.away} h={22} on={on[0]} style={{ position: "absolute", left: 9, top: 11 }} />
    <b className="type-num mr-3 leading-none" style={{ fontSize: 44 }}>
      {says}
    </b>
    {/* (Clear of where the picture goes into the row.) */}
    <Letters {...m.home} h={22} on={on[1]} style={{ position: "absolute", right: "15%", bottom: 11 }} />
  </span>
);
export function MatchLobbies({ first, me, friends }: { first: MatchPage; me: LobbyMe | null; friends: boolean; }) {
  const { match: m, lobbies } = first;
  const kits = useMemo(() => [teamLook(m.away), teamLook(m.home)] as const, [m]);
  const on = sidesOf(kits[0], kits[1]);
  const sport = sportOf(m.league);
  const when = useWhen(m.at);
  useEffect(() => step("lobby.show", m.league), [m.league]);
  const world = useMemo<CoverWorld>(() => ({ sport: true, art: null, people: [], gone: [], couch: [], teams: [m.away, m.home].map((t) => ({ abbr: t.abbr, color: t.color })) }), [m]);
  const beside = lobbies.slice(1);
  // As high as the drawing's, and never into the mark: three wide letters step down to the room there is on a phone 320 across.
  const high = (i: 0 | 1) => `min(64px, calc((50vw - 52px) / ${wideOf(kits[i].abbr).toFixed(3)}))`;
  return (
    <CoverProvider value={world}>
      <main data-lobbies={m.event} className="pb-10">
        <div className="relative overflow-hidden" style={{ height: H, background: splitOf(on[0], on[1], 5) }}>
          <i aria-hidden className="absolute inset-0 block bg-[linear-gradient(180deg,rgba(6,8,12,.55),transparent_30%,transparent_66%,rgba(6,8,12,.9))]" />
          <LobbyTop up={me && !me.guest ? paths.games : lobbyPaths.front} me={me} />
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
          {first.lobbies.slice(0, 1).map((t) => (
            <LobbyRow key={t.kind} t={t} own={friends} lead cover={t.kind === "s-live" ? <Between m={m} on={on} says="?" /> : undefined} href={friends ? ownRoomFor(m.event) : (t.go ?? "#")} />
          ))}
        </div>
        {beside.length > 0 && !friends && (
          <>
            {/* In the same room as the calls, so the same number's in each: picked before the kickoff, and scored beside them. */}
            <Head>This game</Head>
            <div className="grid gap-2 px-4">
              {beside.map((t) => (
                <LobbyRow key={t.kind} t={t} href={t.go ?? "#"} cover={t.kind === "sp-pick-a-few" ? <Between m={m} on={on} says="3" /> : undefined} />
              ))}
            </div>
          </>
        )}
        {!first.lobbies.length && <p className="mt-6 px-4 text-body font-semibold leading-snug">{m.state === "post" ? "This one’s over." : "Public lobbies are closed just now."} There’s plenty more to play.</p>}
        <YourRules me={me} kinds={["sp-squares", "bank", "sp-pickem", "s-live"]} />
      </main>
    </CoverProvider>
  );
}
