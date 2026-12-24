"use client";

// A show's Games tab where no two of us are in a game together (docs/design-round/show-games-tab-spec.md; the league's, live since 5.13, is the same room):
// what's due stands over it (strip.tsx, open on this tab), then what you may do; How you're doing, your games against bots a line each and a friend's in one;
// then What's on, by how long each lasts, with one Start a game beside it. A show two of us play is games-list.tsx's till its table is built.

import { useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { epName } from "@/lib/game/show-words";
import { anyShared, counting, friendsAlone, lengthOf, type Length } from "@/lib/game/show-us";
import { GAME_NAMES } from "@/lib/server/league-season";
import { lockTime } from "../../clock";
import { joinable, JoinButton, JoinGameSheet } from "../../couch/join-game";
import { WhatsOn, type OnLine } from "../../couch/us/whats-on";
import { useCouchGames, useSeasonArchive, type DraftGame, type GameView, type JoinGame } from "../../data";
import { later } from "../../later";
import { NavLink } from "../../nav";
import { paths } from "../../routes";
import { Avatar } from "../../ui/bars";
import { PushedPage, usePushedPage } from "../../ui/page";
import { gameLine } from "../board";
import { IfYouLike } from "../if-you-like";
import { latestSeen, quickName } from "../night";
import { oneGame } from "../this-week";
import { useRevealStakes } from "../seen-it";
import { episodesOf, seasonOver, type ShowData } from "../use-show";
import { ArchivePage } from "../finished";
import { byWords, wonLine } from "../finished-words";
import { askOf, resultWords, startWords, tally } from "../whats-on";
import { FriendsAlone, Solo } from "./solo";

const StartShow = later("show-start", () => import("./start").then((m) => m.StartShow), () => null);
const FOCUS = "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground";
const LINE = `nd-press flex min-h-12 w-full items-center gap-3 border-t border-border px-3.5 py-2 text-left ${FOCUS}`;

/** Its own name (Start a game names it after what was made), its kind's only where it has none. */
const nameOf = (g: GameView) => (g.solo === "public" ? "Everyone" : g.name?.trim() || (GAME_NAMES[g.gameName] ?? g.gameName));
/** This tab is that one: nobody plays with anybody else here. Undefined while the couch's games are on their way and yours can't say. */
export const isAloneTab = (play: GameView[] | null | undefined, others: { games: GameView[] } | undefined, waits: boolean): boolean | undefined => (anyShared(play ?? []) ? false : waits ? undefined : !anyShared(others?.games ?? []));

export function AloneTab({ show, others, drafts, extras }: { show: ShowData; /** The couch's games you aren't in. */ others: GameView[]; drafts: DraftGame[]; /** What an episode comes with, whoever plays. */ extras: ReactNode }) {
  const seasonId = show.header?.seasonId ?? "";
  const couchId = show.couch?.id ?? null;
  const onCouch = !!couchId && !show.solo;
  const me = show.home?.user.id ?? "";
  const seen = latestSeen(show);
  const total = episodesOf(show) || null;
  const [startOpen, setStartOpen] = useState(false);
  const [toJoin, setToJoin] = useState<JoinGame | null>(null);
  const done = usePushedPage("archive");
  const theirs = usePushedPage("theirs", ["who"]);
  const more = usePushedPage("extras");
  const couchGames = useCouchGames(couchId, onCouch);
  const archive = useSeasonArchive(seasonId, couchId, null, !!seasonId);

  // ---- yours: what counts by now, best first; the rest is under What's on ----
  const mine = (show.play ?? []).filter((g) => !g.stageOf && !g.archived);
  // (A one-episode game that's over is its episode's; one that ended with the last episode stays, saying how.)
  const own = mine.filter((g) => counting(g) && !(oneGame(g) && g.over) && !(g.over && seen !== null && (g.to ?? total ?? 0) < seen && !seasonOver(show)));
  const rest = mine.filter((g) => !own.includes(g) && !g.over);
  const over = own.length > 0 && own.every((g) => g.over);

  // ---- a friend's, against bots ----
  const friends = friendsAlone(others, me);
  const people = show.couch?.members ?? [];
  const nameFor = (id: string, was: string) => people.find((p) => p.userId === id)?.name ?? was;
  const seenOf = (id: string) => ((n) => (n != null && seen != null && n < seen && n > 0 ? `Seen ${epName(show.words, n, "short")}` : null))(show.people?.find((p) => p.userId === id)?.seen ?? null);
  const who = useSearchParams().get("who");
  const friend = friends.find((f) => f.userId === who) ?? null;

  // ---- what's on ----
  const draftOf = (g: GameView) => drafts.find((d) => d.leagueId === g.leagueId && d.phase !== "done") ?? null;
  const ofFriends = new Set(friends.flatMap((f) => f.games.map((g) => g.leagueId)));
  const joins = (couchGames.data?.games ?? []).filter((j) => j.seasonId === seasonId && joinable(j) && !ofFriends.has(j.leagueId));
  const E = show.words.ep;
  const lines: { long: Length; from: number | null; to: number | null; x: OnLine }[] = [
    ...rest.map((g) => ({ long: lengthOf(g, total), from: g.from, to: g.to, x: { id: g.leagueId, name: oneGame(g) ? quickName(nameOf(g)) : nameOf(g), says: gameLine(show, g, !!draftOf(g)).fact, href: paths.gamePage(seasonId, g.leagueId) } })),
    ...joins.map((j) => {
      const span = j.span ?? { from: null, to: null };
      return { long: lengthOf(span, total), from: span.from, to: span.to, x: { id: j.leagueId, name: j.span && j.span.from === j.span.to ? quickName(j.name) : j.name?.trim() || j.gameName, says: j.span && j.span.from === j.span.to ? askOf(j) : startWords(j, E, show.words.names), href: paths.gamePage(seasonId, j.leagueId), end: couchId ? <JoinButton couchId={couchId} g={j} onJoin={setToJoin} /> : undefined } };
    }),
  ];
  const label = (long: Length, xs: typeof lines): string => {
    if (long === "season") return "All season";
    const eps = [...new Set(xs.map((l) => `${l.from}-${l.to}`))];
    if (long === "night") return eps.length === 1 && xs[0].from != null ? epName(show.words, xs[0].from, "long") : `One ${show.words.episode.toLowerCase()}`;
    return eps.length === 1 ? `${show.words.episodes} ${xs[0].from} to ${xs[0].to}` : `A few ${show.words.episodes.toLowerCase()}`;
  };
  // What ended with the last episode, till the next one's out: who won it.
  const page0 = archive.data?.pages[0];
  const ended = seen === null ? [] : (page0?.games ?? []).filter((a) => a.ended === seen && !!a.you && !own.some((g) => g.leagueId === a.leagueId));
  const groups = [
    ...(["night", "few", "season"] as Length[]).map((long) => ({ long, xs: lines.filter((l) => l.long === long) })).filter((g) => g.xs.length).map((g) => ({ key: g.long, label: label(g.long, g.xs), lines: g.xs.map((l) => l.x) })),
    ...(ended.length ? [{ key: "ended", label: `Ended with ${epName(show.words, seen!, "short")}`, lines: ended.map((a): OnLine => ({ id: a.leagueId, name: quickName(a.name), says: a.wonTogether ?? wonLine(resultWords(a), byWords(a.wonBy)), href: paths.gamePage(seasonId, a.leagueId) })) }] : []),
  ];
  const record = page0?.record ? tally(page0.record) : null;
  const finished = (record?.played ?? 0) - ended.length;

  // ---- what the numbers are as of ----
  const behind = seen !== null && seen < show.latestAired;
  const early = seen !== null && show.episodes?.episodes.find((e) => e.number === seen)?.stage === "early";
  const held = own.filter((g) => !g.over && !g.done && g.revealFirst !== null).map((g) => g.revealFirst as number);
  const revealFirst = held.length ? Math.min(...held) : null;
  const stakes = useRevealStakes(show, revealFirst !== null);
  const aside = behind ? `After ${epName(show.words, seen!, "long")}` : early ? "Early results" : null;

  return (
    <div className="px-4" data-show-us={own.length}>
      <div className="-mx-4">{show.games.some((g) => g.yourRole) && <IfYouLike show={show} />}</div>
      {own.length || friends.length ? (
        <section className="pt-8" data-doing={own.length}>
          <div className="flex items-end justify-between gap-3">
            <h2 className="type-section">{own.length ? (over ? "How you did" : "How you’re doing") : over ? "How we did" : "How we’re doing"}</h2>
            {aside && own.length > 0 && <span className="flex-none text-detail text-muted-foreground">{aside}</span>}
          </div>
          {/* (Behind, no game asks for a move till the next results are seen: said once, with why.) */}
          {revealFirst !== null && (
            <p className="mt-2 text-pretty text-body-small text-muted-foreground">
              {`Your next moves open once you’ve seen ${epName(show.words, revealFirst, "short")}: who went home decides who you can pick.`}
              {stakes && (
                <span data-games-stakes className="mt-1 block">
                  {stakes.lead}
                  <b className="font-bold text-foreground">{lockTime(Date.parse(stakes.at))}</b>
                  {stakes.rest}
                </span>
              )}
            </p>
          )}
          <div className="mt-4 flex flex-col gap-3">
            {own.length > 0 && <Solo show={show} games={own.map((g) => ({ g, name: nameOf(g) }))} ep={seen} />}
            <FriendsAlone xs={friends.map((f) => ({ userId: f.userId, name: nameFor(f.userId, f.name), n: f.games.length, over: f.games.every((g) => g.over), seen: seenOf(f.userId) }))} onOpen={(id) => theirs.showWith({ who: id })} />
          </div>
        </section>
      ) : (
        !lines.length && <NobodyYet show={show} />
      )}
      <WhatsOn
        groups={groups}
        onStart={!show.solo && show.ready ? () => setStartOpen(true) : undefined}
        foot={
          <>
            <button type="button" data-extras onClick={() => more.show()} className={LINE}>
              <span className="min-w-0 flex-1 text-pretty">
                <b className="type-row">Bingo, trivia, calls and polls</b>
                <span className="whitespace-nowrap text-detail text-muted-foreground"> if you like</span>
              </span>
              <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
            </button>
            {finished > 0 && (
              <button type="button" data-finished={finished} onClick={() => done.show()} className={LINE}>
                <b className="type-row min-w-0 flex-1">{`${finished} finished ${finished === 1 ? "game" : "games"}`}</b>
                <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
              </button>
            )}
          </>
        }
      />
      <StartShow show={show} open={startOpen} onOpenChange={setStartOpen} />
      {couchId && <JoinGameSheet couchId={couchId} game={toJoin} onOpenChange={(o) => !o && setToJoin(null)} />}
      <ArchivePage show={show} open={done.open} onClose={done.close} />
      <PushedPage open={more.open} onClose={more.close} title={`With each ${show.words.episode.toLowerCase()}`} back="Games">
        <div className="px-4 pb-12 pt-2">{extras}</div>
      </PushedPage>
      <PushedPage open={theirs.open} onClose={theirs.close} title={friend ? `${nameFor(friend.userId, friend.name)}’s games` : "Games"} back="Games">
        {/* No places: a game at your friend's own pace, seen from further on, has them last in what they haven't watched. */}
        <div className="px-4 pb-12 pt-4" data-friend-games={friend?.games.length}>
          <div className="overflow-hidden rounded-[4px] bg-card">
            {(friend?.games ?? []).map((g) => (
              <NavLink key={g.leagueId} href={paths.gamePage(seasonId, g.leagueId)} className={`nd-press flex min-h-[52px] items-center justify-between gap-2 border-t border-border px-3.5 py-2 first:border-t-0 ${FOCUS}`}>
                <b className="type-row min-w-0 text-pretty">{nameOf(g)}</b>
                <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
              </NavLink>
            ))}
          </div>
        </div>
      </PushedPage>
    </div>
  );
}

/** Before anybody's in a game here: who watches it. */
function NobodyYet({ show }: { show: ShowData }) {
  const xs = (show.people ?? []).map((p) => ({ id: p.userId, name: p.name }));
  const n = xs.length;
  return (
    <section className="pt-8" data-nobody-plays>
      <h2 className="type-section">How we’re doing</h2>
      <div className="mt-4 rounded-[4px] bg-card px-3.5 py-3.5">
        <b className="block text-body font-semibold">Nobody’s playing yet</b>
        {n > 0 && (
          <span className="mt-1.5 flex items-center gap-2 text-detail text-muted-foreground">
            <span className="flex flex-none gap-[5px]" aria-hidden>
              {xs.slice(0, 6).map((p) => (
                <Avatar key={p.id} id={p.id} name={p.name} size={20} />
              ))}
            </span>
            {n === 1 ? "One of you watches it" : n === 2 ? "Both of you watch it" : `${["Three", "Four", "Five", "Six"][n - 3] ?? n} of you watch it`}
          </span>
        )}
      </div>
    </section>
  );
}
