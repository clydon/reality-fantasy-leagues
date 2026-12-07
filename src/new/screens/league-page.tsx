"use client";

// A league's page (docs/PLAN-sports-couch.md B1; the design: docs/design-round/league-page-spec.md, -first-view.md, -shape.md): its
// own page, reached from the league's card in Your shows and search's league row, with its tabs under a bar of its own. This week
// is the league's front page (docs/design-round/couch-quiet-journey.md, 2026-12-06; before it casual-r1-spec.md and PLAN-sport-show.md
// slice 2), organized by the game itself (round 22c; the user: "game should be just organized by actual game (patriots vs bills)"):
// your move (the one yellow); On now and Coming up, each matchup you have a stake in (a game of yours on it, or your team's) as its game
// card with what you play on it under it, your pick beside each, who's watching and the couch's games on it to join (sports/
// your-games.tsx); your longer games (a week's Pick'em, a team's season) a row each; this week's finished matchups folded; the
// couch's own matchups folded into one line; Up next (one game for your team's next, as its picture: the user, 2026-11-29,
// sports/game-tile.tsx); the room's latest line; and the standings (the couch's divisions, All standings in place). A card's pill is a
// call in a tap (sports/game-card.tsx). Scores,
// Games, Standings and Chat are their own files (league-scores.tsx, league-games.tsx, league-standings.tsx, league-chat.tsx).
//
// Every result on it (a record, a score, the table) goes through Hide sports scores: a card says Started with Show the score, and the
// table holds itself until shown (league-standings.tsx).

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Gamepad2, ListOrdered, MessageCircle, Settings, Users, type LucideIcon } from "lucide-react";
import { sportOf } from "@/lib/sports";
import { LeaguePlayers } from "../stats/league-players";
import { useCouchTeams, useCurrentCouch, useGameCall, useHome, useLeaguesNow, useLeagueArt, useMySportsGames, useOwnPick, useRoomBadge, useRoomLatest, useSportsRecordings, useYourTeams, useLaps, useOwnCalls, type WeekGame, type WeekSide } from "../data";
import { NavLink, useNav } from "../nav";
import { isLeagueTab, LEAGUE_TABS, paths, type LeagueTab } from "../routes";
import { Avatar } from "../ui/bars";
import { FollowToggle, theLeague, useLeagueFollow } from "../sports/follow";
import { SportsLabel } from "../sports/parts";
import { begun, clockOf, dayOf, useHideSports, useNow, useSeenGames, useShownScores } from "../sports/scores";
import { lineHeld } from "@/lib/sports/hide";
import { useLeftPlaces } from "../sports/place";
import { openSports, useLeagueGames, useLeagueWeek } from "../sports/sheets";
import type { Fan } from "@/lib/sports/couch-table";
import { useCallGames } from "../sports/fan-call";
import { GameCard, type CardCall } from "../sports/game-card";
import { useWeekPicks } from "../sports/week-picks";
import { LapRow, LapSheet, useOpenLap } from "../sports/lap";
import type { OpenLap } from "../data";
import { UpNextCard } from "../sports/game-tile";
import { LongerGames, StakeFoot, useMatchups, type Matchup } from "../sports/your-games";
import { useWatching, type JoinGame } from "../data";
import { JoinGameSheet } from "../couch/join-game";
import type { LeagueNow } from "@/lib/sports/league-now";
import { LeagueScores } from "./league-scores";
import { LeagueGames } from "./league-games";
import { LeagueStandings } from "./league-standings";
import { LeagueChat } from "./league-chat";
import { artInUse } from "@/lib/sports/league-art";
import { ShowArt } from "../ui/show-bar";
import { LeagueSettingsPage, useLeagueSettings } from "../settings/league-page";

const TABS: Record<LeagueTab, { label: string; icon: LucideIcon }> = {
  week: { label: "This week", icon: CalendarDays },
  schedule: { label: "Schedule", icon: ListOrdered },
  // A gamepad, not a trophy (the user, 2026-11-29: "The trophy is not clear").
  games: { label: "Games", icon: Gamepad2 },
  players: { label: "Players", icon: Users },
  chat: { label: "Chat", icon: MessageCircle },
};

/** The league's tabs: Players only for a sport whose leaders the app reads (src/lib/sports/leaders.ts). */
function tabsOf(league: string): LeagueTab[] {
  return LEAGUE_TABS.filter((t) => t !== "players" || !!sportOf(league)?.leaders);
}

/** "New" on the Players tab until it's been opened once on this phone (a convenience: storage can fail, and then it just shows). */
const PLAYERS_SEEN = "gys_players_tab_seen";
const seenPlayers = () => {
  try {
    return localStorage.getItem(PLAYERS_SEEN) === "1";
  } catch {
    return true;
  }
};
function usePlayersNew(current: LeagueTab): boolean {
  // Read on the phone only (the server's render says nothing new); written once the tab's opened.
  const seen = useSyncExternalStore(() => () => {}, seenPlayers, () => true);
  useEffect(() => {
    if (current !== "players") return;
    try {
      localStorage.setItem(PLAYERS_SEEN, "1");
    } catch {
      /* storage blocked: the badge just stays */
    }
  }, [current]);
  return !seen && current !== "players";
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const shortDay = (d: string) => `${MONTHS[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}`;

/** The league's now (its name, week and season), shared by the frame and the tabs (one read, the card's). */
function useLeague(league: string): { now: LeagueNow | null; name: string; loading: boolean } {
  const q = useLeaguesNow([league])[0];
  const now = q?.data ?? null;
  return { now, name: now?.leagueName ?? league.split("/").pop()!.toUpperCase(), loading: !!q?.isLoading };
}

/** The (tabs) layout: the league's bar over the tab's content, the tab bar under it. */
export function LeagueFrame({ league, children }: { league: string; children: ReactNode }) {
  const pathname = usePathname();
  const seg = pathname.split("/")[4] ?? "week";
  const tab: LeagueTab = isLeagueTab(seg) ? seg : "week";
  const { now, name, loading } = useLeague(league);
  const nav = useNav();
  const { yours } = useLeagueGames(league);
  const f = useLeagueFollow(league, name, { playsHere: yours.length > 0 });
  const settings = useLeagueSettings();
  // The league's art for you (league-art.ts artInUse: yours, else the couch's, else its own), once its read says which: a band's art
  // carried onto its page, as a show's is.
  const home = useHome().data;
  const couch = useCurrentCouch(home);
  const artQ = useLeagueArt(couch?.id ?? null);
  const art = home && artQ.isFetched ? artInUse(league, artQ.data, home.user).art : null;
  // The bar's height, for what sticks under it (Scores' switcher).
  const bar = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = bar.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const root = document.documentElement;
    const ro = new ResizeObserver(() => root.style.setProperty("--league-bar", `${el.offsetHeight}px`));
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.style.removeProperty("--league-bar");
    };
  }, []);
  const sub = !now
    ? null
    : now.on
      ? [now.week, now.season].filter(Boolean).join(" · ")
      : `Off-season${now.back ? ` · back ${shortDay(now.back)}` : ""}`;
  return (
    <>
      {/* The show bar's compact form, with the league's art behind it under the show bar's own fade (league-art.ts: the app's own
          photos, never a logo), Night in both themes. */}
      <header
        ref={bar}
        data-league-bar={league}
        data-art={art?.id}
        className="dark sticky top-[var(--nd-top,0px)] isolate z-20 overflow-hidden bg-[linear-gradient(135deg,#2a2633,#100e15)] px-2 pb-3 pt-[calc(8px+env(safe-area-inset-top,0px))] text-foreground"
      >
        {art && (
          <>
            <ShowArt seasonId={`league-bar-${league}`} artUrl={art.src} name={name} position={art.position} bare className="absolute inset-0 -z-[2] size-full" />
            {/* Lighter at the top than a show's (night photos, not bright key art: the check found the art all but gone), as dark at
                the foot, under the name and its line. */}
            <span aria-hidden className="absolute inset-0 -z-[1] bg-[linear-gradient(180deg,rgba(16,14,21,.3),rgba(16,14,21,.55)_45%,rgba(16,14,21,.92))]" />
          </>
        )}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => nav.back(paths.home, undefined, undefined, (p) => p.startsWith(`/league/${league}/`))}
            className="flex h-11 items-center gap-0.5 rounded-[3px] pl-1 pr-2.5 text-[15px] font-semibold focus-visible:outline-2 focus-visible:outline-foreground"
          >
            <ChevronLeft className="size-5" aria-hidden />
            Home
          </button>
          {/* 8 px between Follow and the gear: a slip onto Following unfollows (the check). */}
          <span className="ml-auto flex items-center gap-2">
            <FollowToggle on={f.on} disabled={!f.ready || f.busy} onClick={() => void f.toggle()} label={theLeague(name)} data="league-bar" />
            {/* The gear: this league's settings for you (Round 0's one gear on every bar; its art first). Last, so it stays put
                while Follow's width changes. */}
            <button
              type="button"
              aria-label="Your settings for this league"
              data-league-gear
              onClick={() => settings.show()}
              className="grid size-11 place-items-center rounded-[3px] text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground"
            >
              <Settings className="size-5" aria-hidden />
            </button>
          </span>
        </div>
        <h1 className="type-caption truncate px-2 pt-2 text-[28px] leading-none">{loading ? " " : name}</h1>
        {/* Over a picture, the ink at 80%, not muted grey (DESIGN.md's Show Art: muted can't hold its contrast on a picture). */}
        <p data-league-sub className="mt-1.5 h-[18px] truncate px-2 text-[13.5px] font-semibold text-foreground/80">
          {sub}
        </p>
      </header>
      <main style={{ paddingBottom: "calc(96px + env(safe-area-inset-bottom, 0px))" }}>{children}</main>
      <LeagueTabBar league={league} current={tab} />
      <LeagueSettingsPage league={league} name={name} now={now} />
    </>
  );
}

/** The league's tabs, the show's tab bar's form: a tab move replaces the history entry, so Back leaves the league. A team chosen
 *  (the Schedule's `?team=`, the Players tab's menu) goes along between those two: the Patriots' schedule, then their players. */
function LeagueTabBar({ league, current }: { league: string; current: LeagueTab }) {
  const tabs = tabsOf(league);
  const team = useSearchParams().get("team");
  const i = Math.max(0, tabs.indexOf(current));
  const n = tabs.length;
  const playersNew = usePlayersNew(current);
  // The room's unread count on its tab (every 30 s; the open room reads itself, and reading it clears this).
  const couch = useCurrentCouch(useHome().data);
  const unread = useRoomBadge(league, current === "chat" ? null : (couch?.id ?? null)).data?.unread ?? 0;
  return (
    <nav
      aria-label="League"
      className="nd-tabbar nd-fixed-x fixed bottom-0 z-30 grid h-[calc(66px+env(safe-area-inset-bottom,0px))] border-t border-border bg-panel-menu/94 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur-[14px]"
      style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}
    >
      {tabs.map((t) => {
        const { icon: Icon, label } = TABS[t];
        const on = t === current;
        return (
          <NavLink
            key={t}
            href={team && (t === "schedule" || t === "players") ? `${paths.league(league, t)}?team=${encodeURIComponent(team)}` : paths.league(league, t)}
            replace
            aria-current={on ? "page" : undefined}
            className={`relative flex flex-col items-center justify-center gap-[5px] text-[11.5px] font-semibold transition-colors focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-foreground ${on ? "text-foreground" : "text-muted-foreground"}`}
          >
            <Icon className={`size-5 transition-transform duration-[350ms] ease-[cubic-bezier(.34,1.45,.64,1)] ${on ? "-translate-y-0.5 text-chyron-line" : ""}`} aria-hidden />
            <span>{label}</span>
            {t === "players" && !on && playersNew && (
              <span data-tab-new className="absolute left-[calc(50%+4px)] top-[6px] rounded-[3px] bg-foreground px-1 py-px text-[9.5px] font-extrabold text-background">
                New
              </span>
            )}
            {t === "chat" && !on && unread > 0 && (
              <span data-room-badge className="absolute left-[calc(50%+5px)] top-[7px] grid h-[18px] min-w-[18px] place-items-center rounded-[9px] bg-live px-[5px] text-[11px] font-extrabold text-live-foreground">
                {unread}
              </span>
            )}
          </NavLink>
        );
      })}
      <i
        aria-hidden
        className="nd-tabind pointer-events-none absolute -top-px h-[3px] rounded-b-[2px] bg-chyron-line"
        style={{ left: `calc(${i} * 100% / ${n} + 30% / ${n})`, width: `calc(40% / ${n})` }}
      />
    </nav>
  );
}

export function LeagueTabScreen({ league, tab }: { league: string; tab: LeagueTab }) {
  const { now, name, loading } = useLeague(league);
  return (
    <div data-league-tab={tab} key={tab} className="px-4">
      {tab === "week" && <ThisWeek league={league} name={name} now={now} />}
      {tab === "schedule" && <LeagueScores league={league} name={name} lnow={now} loading={loading} />}
      {tab === "games" && <LeagueGames league={league} name={name} lnow={now} />}
      {tab === "players" && <LeaguePlayers league={league} />}
      {tab === "chat" && <LeagueChat league={league} name={name} lnow={now} />}
    </div>
  );
}

// ---------- This week ----------

export type Team = { id: string; league: string; short: string; abbreviation: string | null; color: string | null; followers: Fan[]; you: boolean };

/** The couch's teams in the league (yours alone, on no couch), each with who follows it. */
export function useTableTeams(league: string): { teams: Team[]; solo: boolean; meId: string; ready: boolean } {
  const home = useHome().data;
  const couch = useCurrentCouch(home);
  const couchQ = useCouchTeams(couch?.id ?? null);
  const ownQ = useYourTeams(!couch);
  const me = home?.user;
  const teams = useMemo(() => {
    if (!me) return [];
    const all: Team[] = couch
      ? (couchQ.data?.teams ?? []).filter((t) => t.followers.length).map((t) => ({ ...t, followers: t.followers }))
      : (ownQ.data?.teams ?? []).map((t) => ({ ...t, followers: [{ id: me.id, name: me.name, myTeam: t.myTeam }], you: true }));
    // Yours first among each team's faces (the card's order).
    return all.filter((t) => t.league === league).map((t) => ({ ...t, followers: [...t.followers.filter((f) => f.id === me.id), ...t.followers.filter((f) => f.id !== me.id)] }));
  }, [couch, couchQ.data, ownQ.data, me, league]);
  return { teams, solo: !couch, meId: me?.id ?? "", ready: !!home && (couch ? couchQ.isFetched : ownQ.isFetched) };
}

/**
 * A league's game cards, drawn alike on This week and Schedule (docs/PLAN-sport-show.md slices 1-3): each with the call on it (the
 * couch's one-game Pick'em, any member's tap; solo, your own call on a game of your team's), the couch's fans of each side, and its
 * top line opening the game's sheet. The couch's calls are one read a league (docs/PLAN-sports-polish.md step 0). A game in your
 * week's Pick'em is that sheet's pick instead, shown and made on the card (sports/week-picks.ts): one sheet for the week, never a
 * second call on the game beside it (the user, 2026-12-06).
 */
export function useGameCards(league: string): (g: WeekGame, o?: { inSheet?: boolean }) => ReactNode {
  const now = useNow();
  const { teams, solo, meId } = useTableTeams(league);
  const homeData = useHome().data;
  const couchId = useCurrentCouch(homeData)?.id ?? null;
  const mine = teams.filter((t) => t.followers.some((f) => f.id === meId));
  const fansOf = (id: string) => (solo ? [] : (teams.find((t) => t.id === id)?.followers ?? []));
  const callsQ = useCallGames(solo ? null : couchId, league);
  // Solo only once home has said there's no couch (`solo` reads true while it loads).
  const ownQ = useOwnCalls(league, [], solo && !!homeData);
  const callOn = useGameCall(couchId, league);
  const ownPick = useOwnPick(league);
  const week = useWeekPicks(league);
  const nav = useNav();
  const callOf = (g: WeekGame): CardCall | null => {
    if (week.sheetOf(g.id)) {
      const side = week.pickOf(g.id);
      return { picks: side ? [{ userId: meId, name: "You", side }] : [], winner: null };
    }
    const c = solo ? ownQ.data?.calls.find((x) => x.event === g.id) : callsQ.data?.games.find((x) => x.event === g.id && x.kind === "call");
    return c ? { picks: c.picks, winner: c.winner } : null;
  };
  const onCallOf = (g: WeekGame) => {
    if (week.sheetOf(g.id))
      return async (side: string | null) => {
        try {
          return await week.pick(g.id, side);
        } catch (e) {
          // A sheet ranked by how sure: each pick takes a rank, so it's picked on the sheet itself.
          const href = week.hrefOf(g.id);
          if ((e as { ranked?: boolean }).ranked && href) {
            nav.push(href);
            return "Ranked picks: set them on your sheet";
          }
          throw e;
        }
      };
    if (solo) {
      const team = g.sides.find((s) => mine.some((t) => t.id === s.id))?.id;
      return team ? (side: string | null) => ownPick({ team, event: g.id, side }) : null;
    }
    return couchId ? (side: string | null) => callOn({ event: g.id, team: g.sides[1].id, side }) : null;
  };
  // `inSheet`: drawn at the top of its own sheet, so no line to open it.
  const cardOf = (g: WeekGame, o: { inSheet?: boolean } = {}) => (
    <GameCard
      key={g.id}
      g={g}
      now={now}
      meId={meId}
      call={callOf(g)}
      fans={[fansOf(g.sides[0].id), fansOf(g.sides[1].id)]}
      onCall={onCallOf(g)}
      sheet={week.sheetOf(g.id)}
      pickers={week.sheetOf(g.id) ? week.pickersOf(g.id) : null}
      onOpen={o.inSheet ? undefined : () => openSports({ kind: "game", league, team: g.sides[1].id, game: g.id })}
      solo={solo}
    />
  );
  return cardOf;
}

function ThisWeek({ league, name, now: lnow }: { league: string; name: string; now: LeagueNow | null }) {
  const { teams, solo, meId, ready } = useTableTeams(league);
  const couchId = useCurrentCouch(useHome().data)?.id ?? null;
  const { live, coming, finished, couch, longer, ready: gamesReady } = useMatchups(league, lnow);
  const card = useGameCards(league);
  const watchingAll = useWatching(couchId, league).data?.watching ?? [];
  const [joining, setJoining] = useState<JoinGame | null>(null);
  const [moreComing, setMoreComing] = useState(false);
  const [doneOpen, setDoneOpen] = useState(false);
  const [couchOpen, setCouchOpen] = useState(false);
  const followsAny = teams.some((t) => t.followers.some((f) => f.id === meId));
  // C3: your victory lap, when a team of yours just won, on its final's card (the user, 2026-11-29: the win showed twice).
  const lapsQ = useLaps(solo ? null : couchId, league, []);
  const openLap = useOpenLap(lapsQ.data?.open);
  const [sheetLap, setSheetLap] = useState<OpenLap | null>(null);
  const lapOn = !solo && couchId && openLap ? openLap.event : null;
  const loading = !ready || !gamesReady;
  const shownComing = moreComing ? coming : coming.slice(0, COMING_FEW);
  // A matchup as its card, what you play on it under it (StakeFoot), its lap when it's the win's.
  const matchupCard = (m: Matchup) => (
    <div key={m.event} data-matchup-card={m.event} data-lap-on={lapOn === m.event ? m.event : undefined} className="overflow-hidden rounded-[4px] bg-card">
      {m.g ? card(m.g) : <FarMatchup m={m} />}
      {lapOn === m.event && openLap && <LapRow lap={openLap} laps={lapsQ.data?.laps ?? []} meId={meId} onTake={setSheetLap} />}
      <StakeFoot m={m} couchId={couchId} onJoin={setJoining} watching={watchingAll.filter((w) => w.game === m.event && w.userId !== meId)} />
    </div>
  );
  const lapElsewhere = lapOn && ![...live, ...coming, ...finished].some((m) => m.event === lapOn);
  return (
    <div data-this-week data-league-front>
      <MoveStrip league={league} />
      {live.length > 0 && (
        <section data-on-now={live.length} className="mt-2">
          <SportsLabel>On now</SportsLabel>
          <div className="flex flex-col gap-2">{live.map(matchupCard)}</div>
        </section>
      )}
      <section data-coming-up={coming.length} className="mt-2">
        {(coming.length > 0 || !live.length) && <SportsLabel>Coming up</SportsLabel>}
        {loading && !coming.length && !live.length ? (
          <div aria-busy className="h-[150px] animate-pulse rounded-[4px] bg-card" />
        ) : !followsAny && !coming.length && !live.length ? (
          // Nobody followed and nothing of yours: the ask, above the team list whose rows follow.
          <p data-follow-ask className="rounded-[4px] bg-card px-3.5 py-3 text-[15px] leading-snug">
            Follow a team: its games come here and on your scores strip. Every team is below.
          </p>
        ) : !coming.length && !live.length ? (
          <p className="text-[14px] text-muted-foreground">{lnow && !lnow.on ? "The off-season: no games this week." : "Nothing more of yours this week."}</p>
        ) : (
          <div className="flex flex-col gap-2">{shownComing.map(matchupCard)}</div>
        )}
        {coming.length > COMING_FEW && (
          <button
            type="button"
            data-coming-more
            aria-expanded={moreComing}
            onClick={() => setMoreComing((x) => !x)}
            className="nd-press mt-1 flex min-h-11 w-full items-center justify-center gap-1 text-[15px] font-semibold text-muted-foreground"
          >
            {moreComing ? "Show less" : `Show ${coming.length - COMING_FEW} more ${coming.length - COMING_FEW === 1 ? "game" : "games"}`}
            <ChevronDown className={`size-4 transition-transform motion-reduce:transition-none ${moreComing ? "rotate-180" : ""}`} aria-hidden />
          </button>
        )}
      </section>
      <LongerGames rows={longer} />
      {finished.length > 0 && (
        <section data-finished={finished.length} className="mt-2">
          <button
            type="button"
            data-finished-fold
            aria-expanded={doneOpen}
            onClick={() => setDoneOpen((x) => !x)}
            className="nd-press mt-2 flex min-h-11 w-full items-center gap-1 border-t border-border text-[14px] font-semibold text-muted-foreground"
          >
            {finished.length} finished this week
            <ChevronDown className={`size-4 transition-transform motion-reduce:transition-none ${doneOpen ? "rotate-180" : ""}`} aria-hidden />
          </button>
          {doneOpen && <div className="flex flex-col gap-2">{finished.map(matchupCard)}</div>}
        </section>
      )}
      {lapElsewhere && openLap && <div className="mt-2 overflow-hidden rounded-[4px] bg-card"><LapRow lap={openLap} laps={lapsQ.data?.laps ?? []} meId={meId} onTake={setSheetLap} standalone /></div>}
      {couch.length > 0 && (
        // The couch's own matchups (its teams', its games to join), folded to one line: if you don't care about the game you won't
        // touch it (the user, 2026-12-06), so they're one tap away, never in the way.
        <section data-couch-games={couch.length} className="mt-2">
          <SportsLabel>The couch&rsquo;s games</SportsLabel>
          <button
            type="button"
            data-couch-fold
            aria-expanded={couchOpen}
            onClick={() => setCouchOpen((x) => !x)}
            className="nd-press flex min-h-12 w-full items-center gap-2 border-y border-border text-left text-[14px]"
          >
            <span className="min-w-0 flex-1 truncate">
              <b className="font-semibold">{couch[0].title}</b>
              {couch.length > 1 && <span className="text-muted-foreground">{` and ${couch.length - 1} more`}</span>}
            </span>
            <ChevronDown className={`size-4 flex-none text-muted-foreground transition-transform motion-reduce:transition-none ${couchOpen ? "rotate-180" : ""}`} aria-hidden />
          </button>
          {couchOpen && <div className="mt-2 flex flex-col gap-2">{couch.map(matchupCard)}</div>}
        </section>
      )}
      {couchId && <LapSheet lap={sheetLap} league={league} couchId={couchId} gifs={!!lapsQ.data?.gifs} onClose={() => setSheetLap(null)} />}
      {couchId && <JoinGameSheet couchId={couchId} game={joining} onOpenChange={(o) => !o && setJoining(null)} />}
      <UpNext league={league} teams={teams} meId={meId} lnow={lnow} />
      <RoomLine league={league} />
      <section data-every-team className="mt-2">
        <LeagueStandings league={league} name={name} lnow={lnow} compact />
      </section>
    </div>
  );
}

/** Coming up's cards before Show more (a card is a game's whole picture: three, not five). */
const COMING_FEW = 3;

/** A matchup further off than the league's reads (next week and on): its words and its kickoff, no score. */
function FarMatchup({ m }: { m: Matchup }) {
  return (
    <div data-far-matchup={m.event} className="flex min-h-14 items-center gap-3 px-3.5 py-2.5">
      <b className="type-caption min-w-0 flex-1 truncate text-[19px] leading-none">{m.title}</b>
      {m.at && <small className="flex-none text-[13px] text-muted-foreground">{`${dayOf(m.at)} ${clockOf(m.at)}`}</small>}
    </div>
  );
}

const plusDays = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** The league's games still to come this week and next (on a Sunday night the next are next week's), soonest first. */
export function useUpcomingGames(league: string, lnow: LeagueNow | null): WeekGame[] {
  const now = useNow();
  const week = useLeagueWeek(league, lnow?.from ?? null, lnow?.to ?? null);
  const after = lnow?.to ? plusDays(lnow.to, 1) : null;
  const later = useLeagueWeek(league, after, after ? plusDays(after, 6) : null);
  const seen = new Set<string>();
  return [...week.games, ...later.games]
    .filter((x) => x.at && !begun(x, now) && !(x.called && x.called !== "suspended") && !seen.has(x.id) && (seen.add(x.id), true))
    .sort((x, y) => Date.parse(x.at!) - Date.parse(y.at!));
}

/** Your teams' next game still to come, this week or next, with your side of it. */
export function useNextGame(league: string, teams: Team[], meId: string, lnow: LeagueNow | null): { g: WeekGame; mine: WeekSide } | null {
  const upcoming = useUpcomingGames(league, lnow);
  const mine = new Set(teams.filter((t) => t.followers.some((f) => f.id === meId)).map((t) => t.id));
  const g = upcoming.find((x) => x.sides.some((s) => mine.has(s.id)));
  return g ? { g, mine: g.sides.find((s) => mine.has(s.id))! } : null;
}

/**
 * Up next (the user, 2026-11-29: "a subtle suggested game for upcoming game ... using a graphic to describe the suggested game"):
 * one game for your team's next game, its picture saying what it is, Play opening Start a game on it; it changes with each game,
 * and says nothing when you already play one on it. More games for this week leads to the Games tab.
 */
function UpNext({ league, teams, meId, lnow }: { league: string; teams: Team[]; meId: string; lnow: LeagueNow | null }) {
  const couch = useCurrentCouch(useHome().data);
  const next = useNextGame(league, teams, meId, lnow);
  const played = useMySportsGames(true).data?.games;
  if (!couch || !next || (played ?? []).some((m) => m.league === league && m.event === next.g.id)) return null;
  const { g, mine } = next;
  const [away, home] = g.sides;
  return (
    <section data-up-next-section className="mt-2">
      <SportsLabel>Up next</SportsLabel>
      <UpNextCard
        data={g.id}
        icon="picks"
        colors={[away.color, home.color]}
        title={`Pick'em: ${away.short} at ${home.short}`}
        line={`${g.tbd ? dayOf(g.at!) : `${dayOf(g.at!)} ${clockOf(g.at!)}`} · call the winner, the couch plays too`}
        onPlay={() => openSports({ kind: "start", target: { kind: "team", league, team: mine.id, teamName: mine.short, when: { kind: "games", games: [g.id] }, base: "sp-pickem-team" } })}
      />
      <NavLink href={paths.league(league, "games")} replace data-up-next-more className="nd-press flex h-11 items-center gap-1 text-[14px] font-semibold text-muted-foreground">
        More games for this week <ChevronRight className="size-4" aria-hidden />
      </NavLink>
    </section>
  );
}

/** Your move in the league, when one's due: the show strip's own form (a white plate, the chyron tag), the page's one yellow. */
function MoveStrip({ league }: { league: string }) {
  const { moves } = useLeagueGames(league);
  const nav = useNav();
  const m = moves[0];
  if (!m) return null;
  return (
    <section className="pt-3" data-league-move>
      <button
        type="button"
        onClick={() => nav.push(m.href)}
        className="nd-press flex min-h-[58px] w-full items-stretch overflow-hidden rounded-[3px] bg-plate text-left text-plate-foreground shadow-plate focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
      >
        <span className="type-caption -mr-[13px] flex flex-none items-center whitespace-nowrap bg-chyron py-0 pl-[11px] pr-[22px] text-[15px] tracking-[0.04em] text-chyron-foreground [clip-path:polygon(0_0,100%_0,calc(100%_-_13px)_100%,0_100%)]">
          Your move
        </span>
        <span className="flex min-w-0 flex-1 flex-col justify-center gap-[3px] py-2 pl-5 pr-1">
          {/* The move on its own ("Fill in your sheet"), its count on the small line with the game ("Predictions · Game 12 · 1
              question"): a count after the move broke the line wherever it wrapped (BACKLOG 254 j). */}
          <b className="line-clamp-2 text-[16px] font-bold leading-tight [text-wrap:balance]">{m.text.replace(/ \(([^)]+)\)$/, "")}</b>
          <small className="truncate text-[14px] leading-tight text-plate-muted">
            {/* The count first: a truncation then cuts the game's name, never how much there is to do. */}
            {[/ \(([^)]+)\)$/.exec(m.text)?.[1], m.leagueName, moves.length > 1 ? `+${moves.length - 1} more` : null].filter(Boolean).join(" · ")}
          </small>
        </span>
        <span className="grid flex-none place-items-center px-2.5">
          <ChevronRight className="size-5" aria-hidden />
        </span>
      </button>
    </section>
  );
}

/** The room's latest line (round 2's item 5; BACKLOG 254 r): who said what last, one row into Chat. For anyone hiding a game's score
 *  (or watching it as if live, behind on their own clock in it, or who hasn't seen it in its first 36 hours: BACKLOG 306), a thread's
 *  message written after its kickoff is passed over for the newest they may read. */
function RoomLine({ league }: { league: string }) {
  const couch = useCurrentCouch(useHome().data);
  const latest = useRoomLatest(league, couch?.id ?? null).data?.messages ?? [];
  const hide = useHideSports();
  const shown = useShownScores();
  const seen = useSeenGames();
  const places = useLeftPlaces();
  const recorded = new Set((useSportsRecordings().data?.recordings ?? []).map((r) => r.game));
  const held = (m: (typeof latest)[number]) =>
    !!m.event && lineHeld(m, { hidden: hide, shown: shown.has(m.event), recorded: recorded.has(m.event), behind: places[m.event]?.mode === "synced", seen: seen(m.event) });
  const m = [...latest].reverse().find((x) => !held(x));
  if (!couch || !m) return null;
  return (
    <NavLink href={paths.league(league, "chat")} replace data-room-line className="nd-press mt-6 flex min-h-[60px] items-center gap-3 border-y border-border py-2 focus-visible:outline-2 focus-visible:outline-foreground">
      <Avatar id={m.userId ?? m.name} name={m.name} size={28} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px]">
          <b className="font-semibold">{m.name}</b>
          {m.lap ? " reacted to the game" : m.gif ? " sent a GIF" : `: ${m.text}`}
        </span>
        <span className="mt-[3px] block truncate text-[13px] text-muted-foreground">
          {m.eventName ? `${m.eventName} · ` : ""}
          {clockOf(m.at)} · Chat
        </span>
      </span>
      <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
    </NavLink>
  );
}
