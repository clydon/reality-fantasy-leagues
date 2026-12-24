"use client";

// A league's page (docs/PLAN-sports-couch.md B1; the design: docs/design-round/league-page-spec.md, -first-view.md, -shape.md): its
// own page, reached from the league's card in Your shows and search's league row, with its tabs under a bar of its own: Schedule
// (where it opens), Games, Players, Chat. This week, the front page until 2026-12-06, was retired into Schedule (the user: "it feels
// redundant. start with schedule (and scores), then games tab, players, chat"; docs/design-round/schedule-merge-shape.md): its move
// strip (MoveStrip, here), its stake foot under a game of yours and its lap moved there; its Up next and the room's line went (the
// Games tab's start tiles and Chat's badge say them). The game cards (useGameCards) are shared by Schedule and a game's sheet. Schedule,
// Games, Standings and Chat are their own files (league-scores.tsx, league-games.tsx, league-standings.tsx, league-chat.tsx).
//
// Every result on it (a record, a score, the table) goes through Hide sports scores: a card says Started with Show the score, and the
// table holds itself until shown (league-standings.tsx).

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Gamepad2, Image as ImageIcon, ListOrdered, MessageCircle, Star, Users, type LucideIcon } from "lucide-react";
import { sportOf } from "@/lib/sports";
import { LeaguePlayers } from "../stats/league-players";
import { useCouchTeams, useCurrentCouch, useGameCall, useHome, useLeaguesNow, useLeagueArt, useMySportsGames, useOwnPick, useRoomBadge, useSetWatching, useYourTeams, useOwnCalls, type WeekGame, type WeekSide } from "../data";
import { NavLink, useNav } from "../nav";
import { isLeagueTab, LEAGUE_TABS, paths, type LeagueTab } from "../routes";
import { FollowToggle, theLeague, useLeagueFollow } from "../sports/follow";
import { begun, isOn, useGameScores, useNow } from "../sports/scores";
import { openSports, useLeagueGames, useLeagueWeek } from "../sports/sheets";
import type { Fan } from "@/lib/sports/couch-table";
import { useCallGames } from "../sports/fan-call";
import { GameCard, type CardCall } from "../sports/game-card";
import { showGames } from "../sports/held";
import { useOpenSportLive } from "../sports/live-view";
import { useWeekPicks } from "../sports/week-picks";
import type { LeagueNow } from "@/lib/sports/league-now";
import { dayNow } from "@/lib/sports/schedule-day";
import { dueNote } from "@/lib/game/due-words.js";
import { dueVerb } from "@/lib/sports/due-verb";
import { sportsGameName } from "@/lib/sports/play-name";
import { lockTime } from "../clock";
import { LeagueScores } from "./league-scores";
import { LeagueGames } from "./league-games";
import { LeagueChat } from "./league-chat";
import { artInUse } from "@/lib/sports/league-art";
import { ShowArt } from "../ui/show-bar";
import { LeagueSettingsPage, useLeagueSettings } from "../settings/league-page";
import { Rows, ToggleRow, ValueRow } from "../settings/rows";
import { OptionsButton, OptionsSheet } from "../ui/options";

const TABS: Record<LeagueTab, { label: string; icon: LucideIcon }> = {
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
export const shortDay = (d: string) => `${MONTHS[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}`;

/** The league's now (its name, week and season), shared by the frame and the tabs (one read, the card's). */
function useLeague(league: string): { now: LeagueNow | null; name: string; loading: boolean } {
  const q = useLeaguesNow([league])[0];
  const now = q?.data ?? null;
  return { now, name: now?.leagueName ?? league.split("/").pop()!.toUpperCase(), loading: !!q?.isLoading };
}

/** Where its season is, under its name: a league that's played in weeks says its week; one played by days its season, or, when nobody plays, when it's
 *  back (the app's own count of its weeks, "Week 10", isn't anybody's); out of season, when it starts. */
function seasonLine(now: LeagueNow, at: number): string {
  if (now.pre) return `Preseason${now.back ? ` · starts ${shortDay(now.back)}` : ""}`;
  if (!now.on) return `Off-season${now.back ? ` · back ${shortDay(now.back)}` : ""}`;
  if (now.weeks.length) return [now.week, now.season].filter(Boolean).join(" · ");
  const d = dayNow(now.days, at);
  const away = d.day && !d.word ? Date.parse(`${d.day}T12:00:00Z`) - at : 0;
  if (d.day && away > 0) return `Back ${away < 6 * 86_400_000 ? new Date(`${d.day}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" }) : shortDay(d.day)}`;
  return [now.stage === "post" ? "Playoffs" : null, now.season ? `${now.season} season` : null].filter(Boolean).join(" · ") || (now.week ?? "");
}

/** The (tabs) layout: the league's bar over the tab's content, the tab bar under it. */
export function LeagueFrame({ league, children }: { league: string; children: ReactNode }) {
  const pathname = usePathname();
  const seg = pathname.split("/")[4] ?? "schedule";
  const tab: LeagueTab = isLeagueTab(seg) ? seg : "schedule";
  const { now, name, loading } = useLeague(league);
  const nav = useNav();
  const { yours } = useLeagueGames(league);
  const f = useLeagueFollow(league, name, { playsHere: yours.length > 0 });
  // One Follow a screen (the redesign's piece 3, PFD R8): a team's pane (the Schedule's `?team=`) has its own by its plate, so the
  // league's leaves the bar while one is open.
  const teamParam = useSearchParams().get("team");
  const teamOpen = tab === "schedule" && !!teamParam;
  const settings = useLeagueSettings();
  const [options, setOptions] = useState(false);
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
  const minute = useNow();
  const sub = now && seasonLine(now, minute);
  return (
    <>
      {/* The show bar's compact form, with the league's art behind it under the show bar's own fade (league-art.ts: the app's own
          photos, never a logo). */}
      <header
        ref={bar}
        data-league-bar={league}
        data-art={art?.id}
        className="dark sticky top-[var(--nd-top,0px)] isolate z-20 overflow-hidden bg-[linear-gradient(135deg,#1a2030,#080a10)] px-2 pb-3 pt-[calc(8px+env(safe-area-inset-top,0px))] text-foreground"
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
            className="flex h-11 items-center gap-0.5 rounded-[3px] pl-1 pr-2.5 text-row font-semibold focus-visible:outline-2 focus-visible:outline-foreground"
          >
            <ChevronLeft className="size-5" aria-hidden />
            Home
          </button>
          {/* 8 px between Follow and the ⋯: a slip onto Following unfollows (the check). */}
          <span className="ml-auto flex items-center gap-2">
            {!teamOpen && <FollowToggle on={f.on} disabled={!f.ready || f.busy} onClick={() => void f.toggle()} label={theLeague(name)} data="league-bar" />}
            {/* Its options, the one sign on every thing's bar (docs/design-round/settings-one-door.md). Last, so it stays put while Follow's
                width changes. */}
            <OptionsButton of={name} data-league-options={league} onClick={() => setOptions(true)} className="grid size-11 place-items-center rounded-[3px] text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground" />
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
      <OptionsSheet open={options} onOpenChange={setOptions} name={name} cover={art ? <ShowArt seasonId={`league-options-${league}`} artUrl={art.src} name={name} position={art.position} bare className="size-full" /> : undefined}>
        <Rows flat data="league">
          <ToggleRow data="follow" icon={Star} title={`Follow ${theLeague(name)}`} on={f.on} disabled={!f.ready || f.busy} onChange={() => void f.toggle()} />
          <ValueRow data="picture" icon={ImageIcon} title="Change the picture" onClick={() => (setOptions(false), settings.show())} />
        </Rows>
      </OptionsSheet>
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
              <span data-room-badge className="absolute left-[calc(50%+5px)] top-[7px] grid h-[18px] min-w-[18px] place-items-center rounded-[9px] bg-live px-[5px] text-badge font-extrabold text-live-foreground">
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
  const openLive = useOpenSportLive();
  const setWatching = useSetWatching(couchId, league);
  // As the game's sheet does it (sports/team.tsx watchAlong): opening it tells the couch you're watching, then the live view.
  const watchAlong = (g: WeekGame) => {
    if (couchId && !(g.state === "post" || g.final)) void setWatching(g.id, true).catch(() => {});
    openLive(league, g.id);
  };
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
  const scores = useGameScores();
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
      // The spoiler shield (BACKLOG 427): held, its scores sit under one cover you hold to show, and Watch along is on its face,
      // yellow for your team's game on now (one tap to Watch from: kickoff or your TV's clock).
      shield={{
        onShow: () => showGames([g], league),
        onWatch: () => watchAlong(g),
        // (Held, by the clock: the yellow going as the game ended said it had.)
        strong: isOn(g, !scores(g).open, now) && g.sides.some((x) => mine.some((t) => t.id === x.id)),
      }}
    />
  );
  return cardOf;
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

/** Your move in the league, when one's due, the soonest: the show strip's own form (a white plate, the chyron tag), the page's one yellow. What you do is its
 *  words (due-verb.ts: "Pick who wins", never "Who wins?" and a count), then which game, by when, and what's after it. */
export function MoveStrip({ league }: { league: string }) {
  const { moves, yours } = useLeagueGames(league);
  const times = useMySportsGames(true).data?.times;
  const nav = useNav();
  // One with no time of its own (a turn in a draft) is wanted by its game's.
  const by = (x: (typeof moves)[number]) => x.deadline ?? times?.find((t) => t.leagueId === x.leagueId)?.next ?? null;
  const at = (x: (typeof moves)[number]) => (by(x) ? Date.parse(by(x)!) : Infinity);
  const m = [...moves].sort((a, b) => at(a) - at(b))[0];
  if (!m) return null;
  const g = yours.find((y) => y.g.leagueId === m.leagueId)?.g;
  // (The league's own name is the page's.)
  const code = league.split("/")[1]?.toUpperCase() ?? "";
  const game = sportsGameName({ name: g?.name ?? m.leagueName, gameName: g?.gameName, on: g?.on ?? null }).replace(new RegExp(` · ${code}( .*)?$`), "");
  return (
    <section className="pt-3" data-league-move>
      <button
        type="button"
        onClick={() => nav.push(m.href)}
        className="nd-press flex min-h-[58px] w-full items-stretch overflow-hidden rounded-[3px] bg-plate text-left text-plate-foreground shadow-plate focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
      >
        <span className="type-caption -mr-[13px] flex flex-none items-center whitespace-nowrap bg-chyron py-0 pl-[11px] pr-[22px] text-row tracking-[0.04em] text-chyron-foreground [clip-path:polygon(0_0,100%_0,calc(100%_-_13px)_100%,0_100%)]">
          Your move
        </span>
        <span className="flex min-w-0 flex-1 flex-col justify-center gap-[3px] py-2 pl-5 pr-1">
          <b className="line-clamp-2 text-row font-bold leading-tight [text-wrap:balance]">{dueVerb(m.text)}</b>
          <small className="text-pretty text-body-small leading-tight text-plate-muted">{[game, by(m) ? `by ${lockTime(Date.parse(by(m)!))}` : dueNote(m.text), moves.length > 1 ? `then ${moves.length - 1} more` : null].filter(Boolean).join(" · ")}</small>
        </span>
        <span className="grid flex-none place-items-center px-2.5">
          <ChevronRight className="size-5" aria-hidden />
        </span>
      </button>
    </section>
  );
}

