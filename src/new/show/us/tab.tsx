"use client";

// A show's Games tab (docs/design-round/show-games-tab-spec.md; the league's, live since 5.13, is the same room): what's due stands over it (strip.tsx, open
// on this tab), then what you may do; How we're doing, a line a person and their place in each of our games, then your games against bots a line each, and a
// friend's in one; then What's on, by how long each lasts, everybody's faces under each of ours, with one Start a game beside it. Where no two of us are in
// a game together it's How you're doing, your own list alone. With nothing going, it's what you could play (play-here.tsx), under whatever's been played.

import { useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { glanceOf } from "@/lib/game/glance";
import { glanceEnd } from "@/lib/game/modules";
import { epName, isOneNight, unbroken, epTitle } from "@/lib/game/show-words";
import { counting, friendsAlone, lengthOf, ours, usIn, type Length } from "@/lib/game/show-us";
import { byWords, sayHow } from "@/lib/game/whos-won-words";
import { GAME_NAMES } from "@/lib/server/league-season";
import { joinable, JoinButton, JoinGameSheet } from "../../couch/join-game";
import { WhatsOn, type OnLine } from "../../couch/us/whats-on";
import { useCouchGames, useSeasonArchive, type ArchivedGame, type DraftGame, type GameView, type JoinGame } from "../../data";
import { NavLink, useNav } from "../../nav";
import { paths } from "../../routes";
import { Avatar } from "../../ui/bars";
import { PushedPage, usePushedPage } from "../../ui/page";
import { gameLine } from "../board";
import { IfYouLike } from "../if-you-like";
import { hasTile } from "../matchup/small";
import { latestSeen, quickName } from "../night";
import { oneGame } from "../this-week";
import { episodesOf, seasonOver, type ShowData } from "../use-show";
import { SeasonWon } from "../../won/page";
import { BookTag, isBookGame } from "../story/book-tag";
import { openStartGame, type StartAlso } from "../../couch/start-game";
import { useOpenWatch } from "../watch-open";
import { askOf, resultOf, resultWords, startWords } from "../whats-on";
import { EpisodePage } from "./episode";
import { UsNightNext } from "./night";
import { OurGame } from "./our-game";
import { PairPage } from "./pair";
import { SeasonPage } from "./season";
import { FriendsAlone, Solo } from "./solo";
import { PlayHere, PlayHereWaiting } from "./play-here-waiting";
import { OurTable } from "./table";

const FOCUS = "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground";
const LINE = `nd-press flex min-h-12 w-full items-center gap-3 border-t border-border px-3.5 py-2 text-left ${FOCUS}`;

/** Its own name (Start a game names it after what was made), its kind's only where it has none. */
const nameOf = (g: GameView) => (g.solo === "public" ? "Everyone" : g.name?.trim() || (GAME_NAMES[g.gameName] ?? g.gameName));

/** A finished game in a line: who won it and by how much ("You won by 44 points"), or how you all did. */
const endedWords = (g: GameView) => ((end) => end.together ?? sayHow(resultWords(resultOf(g)), byWords(end.how)))(glanceEnd(glanceOf(g), g));

export function UsTab({ show, others, drafts, extras }: { show: ShowData; /** The couch's games you aren't in. */ others: GameView[]; drafts: DraftGame[]; /** What an episode comes with, whoever plays. */ extras: ReactNode }) {
  const nav = useNav();
  const seasonId = show.header?.seasonId ?? "";
  const couchId = show.couch?.id ?? null;
  const onCouch = !!couchId && !show.solo;
  const me = show.home?.user.id ?? "";
  const seen = latestSeen(show);
  const total = episodesOf(show) || null;
  const openWatch = useOpenWatch();
  /** Start a game, every kind there is; and on the episode on now, or the first one out they haven't seen, one made from their point in it. */
  const also = (): StartAlso[] => {
    const live = show.upNext?.live ? show.upNext.number : null;
    const mine1 = (show.seenThrough ?? show.latestAired) + 1;
    const out = live ?? (!over && mine1 <= show.latestAired ? mine1 : null);
    return out === null ? [] : [{ id: "make", title: `Make one on ${epName(show.words, out, "short")}`, sub: live ? "On now, from your point on" : "Out now, from your point on", onPick: () => openWatch(out, { make: true }) }];
  };
  const start = () => openStartGame({ seasonId, couchId, also: also() });
  const [toJoin, setToJoin] = useState<JoinGame | null>(null);
  const done = usePushedPage("archive");
  const theirs = usePushedPage("theirs", ["who"]);
  const pair = usePushedPage("you-and", ["who"]);
  const went = usePushedPage("went", ["n"]);
  const season = usePushedPage("our-season");
  const more = usePushedPage("extras");
  const couchGames = useCouchGames(couchId, onCouch);
  const archive = useSeasonArchive(seasonId, couchId, !!seasonId);

  // ---- what's still on, or ended with the last episode; an episode's own game that's over is that episode's ----
  const mine = (show.play ?? []).filter((g) => !g.stageOf && !g.archived);
  const here = (g: GameView) => !(oneGame(g) && g.over) && !(g.over && seen !== null && (g.to ?? total ?? 0) < seen && !seasonOver(show));
  // Ours: two of us or more, yours or not. The table is of the ones that count by now.
  const together = [...mine, ...others.filter((g) => !g.stageOf && !g.archived && !mine.some((m) => m.leagueId === g.leagueId))].filter((g) => usIn(g).length > 1 && here(g));
  const table = ours(together);
  // Yours with nobody else on the couch in them: the ones that count, best first; the rest of them are under What's on.
  const own = mine.filter((g) => usIn(g).length < 2 && counting(g) && here(g));
  const rest = mine.filter((g) => usIn(g).length < 2 && !own.includes(g) && !g.over);
  const over = table.length + own.length > 0 && [...table, ...own].every((g) => g.over);

  // ---- a friend's, against bots ----
  const friends = friendsAlone(others, me);
  const people = show.couch?.members ?? [];
  const nameFor = (id: string, was: string) => people.find((p) => p.userId === id)?.name ?? was;
  /** The last episode a friend's seen, where that's less than you and they share it. */
  const behindOf = (id: string) => ((n) => (n != null && seen != null && n < seen && n > 0 ? n : null))(show.people?.find((p) => p.userId === id)?.seen ?? null);
  const seenOf = (id: string) => ((n) => (n === null ? null : `Seen ${epName(show.words, n, "short").replace(" ", "\u00a0")}`))(behindOf(id));
  const who = useSearchParams().get("who");
  const friend = friends.find((f) => f.userId === who) ?? null;

  // ---- what's on ----
  const draftOf = (g: GameView) => drafts.find((d) => d.leagueId === g.leagueId && d.phase !== "done") ?? null;
  const ofFriends = new Set(friends.flatMap((f) => f.games.map((g) => g.leagueId)));
  const joins = (couchGames.data?.games ?? []).filter((j) => j.seasonId === seasonId && joinable(j) && !ofFriends.has(j.leagueId));
  const E = show.words.ep;
  const hrefOf = (g: GameView) => paths.gamePage(seasonId, g.leagueId);
  /** How one of ours stands in words, where nobody's faces are under it: it hasn't counted anything yet, it's all of you against the show, or it's over. */
  const saysOf = (g: GameView): string | null => (counting(g) && !g.over ? null : g.over ? endedWords(g) : gameLine(show, g, !!draftOf(g)).fact);
  const lines: { long: Length; from: number | null; to: number | null; x: OnLine }[] = [
    // (One you could still join is its own line, with Join on it.)
    ...together.filter((g) => !joins.some((j) => j.leagueId === g.leagueId)).map((g) => ({ long: lengthOf(g, total), from: g.from, to: g.to, x: { id: g.leagueId, name: nameOf(g), whole: <OurGame show={show} g={g} name={oneGame(g) ? quickName(nameOf(g)) : nameOf(g)} me={me} ep={seen} href={hrefOf(g)} nameFor={nameFor} says={saysOf(g)} /> } })),
    ...rest.map((g) => ({ long: lengthOf(g, total), from: g.from, to: g.to, x: { id: g.leagueId, name: oneGame(g) ? quickName(nameOf(g)) : nameOf(g), says: gameLine(show, g, !!draftOf(g)).fact, tag: isBookGame(g) ? <BookTag small /> : undefined, href: paths.gamePage(seasonId, g.leagueId) } })),
    ...joins.map((j) => {
      const span = j.span ?? { from: null, to: null };
      return { long: lengthOf(span, total), from: span.from, to: span.to, x: { id: j.leagueId, name: j.span && j.span.from === j.span.to ? quickName(j.name) : j.name?.trim() || j.gameName, says: j.span && j.span.from === j.span.to ? askOf(j) : startWords(j, E, show.words.names), tag: j.book ? <BookTag small /> : undefined, href: paths.gamePage(seasonId, j.leagueId), end: couchId ? <JoinButton couchId={couchId} g={j} onJoin={setToJoin} /> : undefined } };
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
  // (One that ran longer is still up where it was, saying how it ended; an episode's own is here.)
  const up = new Set([...own, ...together].map((g) => g.leagueId));
  const endedWith = (n: number) => (archive.data?.pages.flatMap((p) => p.games) ?? []).filter((a) => a.ended === n && !!a.you && !up.has(a.leagueId));
  const ended = seen === null ? [] : endedWith(seen);
  /** The finished games come a page at a time, newest first: the next one, where an episode is further back than what's here. */
  const older = archive.hasNextPage && !archive.isFetchingNextPage ? (archive.data?.pages.at(-1)?.next ?? null) : null;
  const endedLine = (a: ArchivedGame): OnLine => ({ id: a.leagueId, name: quickName(a.name), says: a.wonTogether ?? sayHow(resultWords(a), byWords(a.wonBy)), href: paths.gamePage(seasonId, a.leagueId) });
  // (A head to head has who you've got next there, and no column of numbers.)
  const counts = new Set(table.filter((g) => !g.over && g.through === seen && !hasTile(g)).map((g) => g.leagueId));
  // (What the numbers down its right side are: the last episode's, or what everybody finished on.)
  const finals = new Set(together.filter((g) => g.over && counting(g)).map((g) => g.leagueId));
  const groups = [
    ...(["night", "few", "season"] as Length[])
      .map((long) => ({ long, xs: lines.filter((l) => l.long === long) }))
      .filter((g) => g.xs.length)
      .map((g) => ({ key: g.long, label: label(g.long, g.xs), aside: seen !== null && g.xs.some((l) => counts.has(l.x.id)) ? epTitle(show.words, seen, "short") : g.xs.some((l) => finals.has(l.x.id)) ? "Final" : undefined, lines: g.xs.map((l) => l.x) })),
    ...(ended.length ? [{ key: "ended", label: `Ended with ${epName(show.words, seen!, "short")}`, lines: ended.map(endedLine) }] : []),
  ];
  const finished = [...(page0?.won?.games ?? []), ...(page0?.won?.runs ?? []).flatMap((r) => r.games)].filter((g) => !up.has(g.id) && !ended.some((a) => a.leagueId === g.id)).length;

  // ---- what the numbers are as of ----
  const behind = seen !== null && seen < show.latestAired;
  const early = seen !== null && show.episodes?.episodes.find((e) => e.number === seen)?.stage === "early";
  const held = mine.filter((g) => here(g) && counting(g) && !g.over && !g.done && g.revealFirst !== null).map((g) => g.revealFirst as number);
  const revealFirst = held.length ? Math.min(...held) : null;
  const aside = behind ? `After ${epName(show.words, seen!, "long")}` : early ? "Early results" : null;

  // (Behind, no game asks for a move till the next results are seen: said once, with why.)
  const why = revealFirst !== null && (
    <p className="mt-2 text-pretty text-body-small text-muted-foreground">
      {unbroken(`Your next moves open once you’ve seen ${epName(show.words, revealFirst, "short")}: who left decides who you can pick.`)}
    </p>
  );
  // Everything two of us are in, finished ones too: an episode back, a game that's over since was still on.
  const everyOne = [...mine, ...others.filter((g) => !g.stageOf && !g.archived && !mine.some((m) => m.leagueId === g.leagueId))];
  const doors = [
    ...(seen !== null && table.some((g) => g.plays.episodes.includes(seen)) ? [{ key: "went", label: unbroken(`How ${epName(show.words, seen, "short")} went`), onOpen: () => went.showWith({ n: String(seen) }) }] : []),
    { key: "season", label: "All season", onOpen: () => season.show() },
  ];
  const alone = (own.length > 0 || friends.length > 0) && (
    <div className={`flex flex-col gap-3 ${table.length ? "mt-3" : "mt-4"}`}>
      {own.length > 0 && <Solo show={show} games={own.map((g) => ({ g, name: nameOf(g) }))} ep={seen} under={table.length > 0} />}
      <FriendsAlone xs={friends.map((f) => ({ userId: f.userId, name: nameFor(f.userId, f.name), n: f.games.length, over: f.games.every((g) => g.over), seen: seenOf(f.userId) }))} onOpen={(id) => theirs.showWith({ who: id })} />
    </div>
  );
  // ---- nothing going: what you could play, under whatever's been played ----
  // (Yours, the couch's, one of a friend's you could look in on, one to join: any of them still on, and the tab's about those.)
  const going = [...together, ...own, ...rest, ...friends.flatMap((f) => f.games)].some((g) => !g.over) || joins.length > 0;
  const idle = !going && !!couchId && show.ready;
  // (What there is to join, and what's finished, come after the page: till they're in there's no saying there's nothing.)
  const asking = idle && ((onCouch && couchGames.isLoading) || archive.isLoading);
  const foot = (
    <>
      <button type="button" data-extras onClick={() => more.show()} className={LINE}>
        <span className="min-w-0 flex-1 text-pretty">
          <b className="type-row">{isOneNight(show.words) ? "Bingo and polls" : "Bingo, trivia, calls and polls"}</b>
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
  );
  return (
    <div className="px-4" data-show-us={own.length} data-ours={together.length}>
      <div className="-mx-4">{show.games.some((g) => g.yourRole) && <IfYouLike show={show} />}</div>
      {table.length ? (
        <>
          <OurTable show={show} games={together} me={me} nameOf={nameOf} nameFor={nameFor} seenOf={seenOf} ep={seen} over={over} aside={aside} under={why} doors={doors} onMe={() => season.show()} onPerson={(id) => pair.showWith({ who: id })} onGame={(g) => nav.push(hrefOf(g))} />
          {alone}
        </>
      ) : alone ? (
        <section className="pt-8" data-doing={own.length}>
          <div className="flex items-end justify-between gap-3">
            <h2 className="type-section">{own.length ? (over ? "How you did" : "How you’re doing") : over ? "How we did" : "How we’re doing"}</h2>
            {aside && own.length > 0 && <span className="flex-none text-detail text-muted-foreground">{aside}</span>}
          </div>
          {why}
          {alone}
        </section>
      ) : (
        !idle && !lines.length && !ended.length && <WhoWatches show={show} />
      )}
      {idle ? (
        <>
          {groups.length > 0 && !asking && <WhatsOn title="What we played" groups={groups} />}
          <div className={`-mx-4 ${table.length || alone || groups.length ? "pt-8" : ""}`}>
            {asking ? <PlayHereWaiting show={show} /> : <PlayHere show={show} also={also()} under={<div className="px-4 pt-6 empty:hidden"><UsNightNext show={show} /></div>} />}
          </div>
          {!asking && <div className="mt-8 overflow-hidden rounded-[4px] bg-card [&>*:first-child]:border-t-0">{foot}</div>}
        </>
      ) : (
        <WhatsOn title={over ? "What we played" : undefined} lead={<UsNightNext show={show} />} groups={groups} onStart={!show.solo && show.ready ? start : undefined} foot={foot} />
      )}
      {couchId && <JoinGameSheet door={couchId} game={toJoin} onOpenChange={(o) => !o && setToJoin(null)} />}
      <SeasonWon seasonId={seasonId} couchId={onCouch ? couchId : null} own={page0?.won} />
      <PushedPage open={more.open} onClose={more.close} title={isOneNight(show.words) ? "With the show" : `With each ${show.words.episode.toLowerCase()}`} back="Games">
        <div className="px-4 pb-12 pt-2">{extras}</div>
      </PushedPage>
      <SeasonPage open={season.open} onClose={season.close} show={show} games={everyOne} me={me} nameOf={nameOf} nameFor={nameFor} onPerson={(id) => pair.showWith({ who: id })} onEpisode={(n) => went.showWith({ n: String(n) })} />
      <EpisodePage open={went.open} onClose={went.close} show={show} games={everyOne} alone={(n) => endedWith(n).map(endedLine)} older={older} onOlder={() => void archive.fetchNextPage()} me={me} ep={seen ?? 0} nameOf={nameOf} nameFor={nameFor} behind={behindOf} onPerson={(id) => pair.showWith({ who: id })} />
      <PairPage open={pair.open} onClose={pair.close} show={show} games={[...mine, ...others.filter((g) => !g.stageOf && !g.archived)]} me={me} ep={seen ?? 0} over={over} nameOf={nameOf} nameFor={nameFor} behind={behindOf} />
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

/** Nobody's in a game here, and none can be started: who watches it. */
function WhoWatches({ show }: { show: ShowData }) {
  const xs = (show.people ?? []).map((p) => ({ id: p.userId, name: p.name }));
  const n = xs.length;
  if (!n) return null;
  return (
    <section className="pt-8" data-who-watches={n}>
      <span className="flex items-center gap-2 rounded-[4px] bg-card px-3.5 py-3.5 text-row">
        <span className="flex flex-none gap-[5px]" aria-hidden>
          {xs.slice(0, 6).map((p) => (
            <Avatar key={p.id} id={p.id} name={p.name} size={24} />
          ))}
        </span>
        {`${n < 7 ? ["One", "Both", "Three", "Four", "Five", "Six"][n - 1] : n} of you ${n === 1 ? "watches" : "watch"} it`}
      </span>
    </section>
  );
}
