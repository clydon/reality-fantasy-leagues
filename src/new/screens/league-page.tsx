"use client";

// A league's page (docs/PLAN-sports-couch.md B1; the design: docs/design-round/league-page-spec.md, -first-view.md, -shape.md): its
// own page, reached from the league's card in Your shows and search's league row, with its tabs under a bar of its own. This week
// is a sport as a show (Casual first Round 1: docs/design-round/casual-r1-spec.md; docs/PLAN-sport-show.md slice 2), in the spec's
// order: your move (the one yellow), your games here, Suggested (the victory lap until slice 5), your teams' game cards (the live one
// leading), the couch's teams' (folded after three), and every team. A card's pill is a call in a tap (sports/game-card.tsx). Scores,
// Games, Standings and Chat are their own files (league-scores.tsx, league-games.tsx, league-standings.tsx, league-chat.tsx).
//
// Every result on it (a record, a score, the table) goes through Hide sports scores: a card says Started with Show the score, and the
// table holds itself until shown (league-standings.tsx).

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { CalendarDays, ChevronLeft, ChevronRight, ListOrdered, MessageCircle, Settings, Trophy, X, type LucideIcon } from "lucide-react";
import { useCouchTeams, useCurrentCouch, useGameCall, useHome, useLeaguesNow, useLeagueArt, useOwnPick, useRoomBadge, useRoomLatest, useSportsRecordings, useSuggestDismissed, useYourTeams, useLaps, useOwnCalls, type WeekGame } from "../data";
import { SeasonCallRow } from "../sports/season-call";
import { NavLink, useNav } from "../nav";
import { isLeagueTab, LEAGUE_TABS, paths, type LeagueTab } from "../routes";
import { Avatar } from "../ui/bars";
import { toast } from "../ui/toast";
import { FollowToggle, theLeague, useLeagueFollow } from "../sports/follow";
import { SportsLabel } from "../sports/parts";
import { begun, clockOf, useHideSports, useNow, useShownScores } from "../sports/scores";
import { LeagueGameRows, LeagueStart, openSports, useLeagueGames, useLeagueWeek } from "../sports/sheets";
import type { Fan } from "@/lib/sports/couch-table";
import { useCallGames } from "../sports/fan-call";
import { GameCard, type CardCall } from "../sports/game-card";
import { LapCard, useOpenLap } from "../sports/lap";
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
  games: { label: "Games", icon: Trophy },
  chat: { label: "Chat", icon: MessageCircle },
};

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

/** The league's tabs, the show's tab bar's form: a tab move replaces the history entry, so Back leaves the league. */
function LeagueTabBar({ league, current }: { league: string; current: LeagueTab }) {
  const i = LEAGUE_TABS.indexOf(current);
  const n = LEAGUE_TABS.length;
  // The room's unread count on its tab (every 30 s; the open room reads itself, and reading it clears this).
  const couch = useCurrentCouch(useHome().data);
  const unread = useRoomBadge(league, current === "chat" ? null : (couch?.id ?? null)).data?.unread ?? 0;
  return (
    <nav
      aria-label="League"
      className="nd-tabbar nd-fixed-x fixed bottom-0 z-30 grid h-[calc(66px+env(safe-area-inset-bottom,0px))] border-t border-border bg-panel-menu/94 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur-[14px]"
      style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}
    >
      {LEAGUE_TABS.map((t) => {
        const { icon: Icon, label } = TABS[t];
        const on = t === current;
        return (
          <NavLink
            key={t}
            href={paths.league(league, t)}
            replace
            aria-current={on ? "page" : undefined}
            className={`relative flex flex-col items-center justify-center gap-[5px] text-[11.5px] font-semibold transition-colors focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-foreground ${on ? "text-foreground" : "text-muted-foreground"}`}
          >
            <Icon className={`size-5 transition-transform duration-[350ms] ease-[cubic-bezier(.34,1.45,.64,1)] ${on ? "-translate-y-0.5 text-chyron-line" : ""}`} aria-hidden />
            <span>{label}</span>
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

/** A team's game this week: on now, else its next, else its last; how many more of its games are still to come this week. */
function weekGameOf(team: string, games: WeekGame[], now: number): { g: WeekGame | null; more: number } {
  const mine = games.filter((g) => g.sides.some((s) => s.id === team) && !(g.called && g.called !== "suspended"));
  const on = mine.find((g) => begun(g, now) && g.state !== "post" && !g.final);
  const next = mine.filter((g) => !begun(g, now));
  const g = on ?? next[0] ?? mine.filter((x) => begun(x, now)).pop() ?? null;
  return { g, more: next.filter((x) => x !== g).length };
}

/**
 * A league's game cards, drawn alike on This week and Schedule (docs/PLAN-sport-show.md slices 1-3): each with the call on it (the
 * couch's one-game Pick'em, any member's tap; solo, your own call on a game of your team's), the couch's fans of each side, and its
 * top line opening the game's sheet. `games`: the cards on the page (their teams are what the calls read their finals from).
 */
export function useGameCards(league: string, games: WeekGame[]): (g: WeekGame) => ReactNode {
  const now = useNow();
  const { teams, solo, meId } = useTableTeams(league);
  const couchId = useCurrentCouch(useHome().data)?.id ?? null;
  const mine = teams.filter((t) => t.followers.some((f) => f.id === meId));
  const fansOf = (id: string) => (solo ? [] : (teams.find((t) => t.id === id)?.followers ?? []));
  const callsQ = useCallGames(solo ? null : couchId, league, [...new Set(games.flatMap((g) => g.sides.map((s) => s.id)))]);
  const ownQ = useOwnCalls(league, mine.map((t) => t.id), solo);
  const callOn = useGameCall(couchId, league);
  const ownPick = useOwnPick(league);
  const callOf = (g: WeekGame): CardCall | null => {
    const c = solo ? ownQ.data?.calls.find((x) => x.event === g.id) : callsQ.data?.games.find((x) => x.event === g.id && x.kind === "call");
    return c ? { picks: c.picks, winner: c.winner } : null;
  };
  const onCallOf = (g: WeekGame) => {
    if (solo) {
      const team = g.sides.find((s) => mine.some((t) => t.id === s.id))?.id;
      return team ? (side: string | null) => ownPick({ team, event: g.id, side }) : null;
    }
    return couchId ? (side: string | null) => callOn({ event: g.id, team: g.sides[1].id, side }) : null;
  };
  const cardOf = (g: WeekGame) => (
    <GameCard
      key={g.id}
      g={g}
      now={now}
      meId={meId}
      call={callOf(g)}
      fans={[fansOf(g.sides[0].id), fansOf(g.sides[1].id)]}
      onCall={onCallOf(g)}
      onOpen={() => openSports({ kind: "game", league, team: g.sides[1].id, game: g.id })}
    />
  );
  return cardOf;
}

function ThisWeek({ league, name, now: lnow }: { league: string; name: string; now: LeagueNow | null }) {
  const now = useNow();
  const { teams, solo, meId, ready } = useTableTeams(league);
  const week = useLeagueWeek(league, lnow?.from ?? null, lnow?.to ?? null);
  const couchId = useCurrentCouch(useHome().data)?.id ?? null;
  const [allCouch, setAllCouch] = useState(false);
  const mine = teams.filter((t) => t.followers.some((f) => f.id === meId));
  // Each team's game this week (on now, else its next, else its last), one card a game: yours first, then the couch's.
  const order = (g: WeekGame) => (begun(g, now) && g.state !== "post" && !g.final ? 0 : !begun(g, now) ? 1 : 2);
  const cardsOf = (list: Team[], skip: Set<string>) => {
    const out: WeekGame[] = [];
    for (const t of list) {
      const g = weekGameOf(t.id, week.games, now).g;
      if (g && !skip.has(g.id) && !out.some((x) => x.id === g.id)) out.push(g);
    }
    // The live one leads on game day; then what's to come by kickoff; then what's been played.
    return out.sort((a, b) => order(a) - order(b) || (Date.parse(a.at ?? "") || 0) - (Date.parse(b.at ?? "") || 0));
  };
  const yours = cardsOf(mine, new Set());
  const couchCards = solo ? [] : cardsOf(teams.filter((t) => !mine.includes(t)), new Set(yours.map((g) => g.id)));
  const onCards = [...yours, ...couchCards];
  const card = useGameCards(league, onCards);
  // C3: your victory lap, when a team of yours just won (where Suggested will hold it: docs/PLAN-sport-show.md slice 5).
  const lapsQ = useLaps(solo ? null : couchId, league, mine.map((t) => t.id));
  const openLap = useOpenLap(lapsQ.data?.open);
  const loading = !ready || week.loading;
  const live = onCards.filter((g) => order(g) === 0).length;
  const shownCouch = allCouch ? couchCards : couchCards.slice(0, 3);
  return (
    <div data-this-week>
      <MoveStrip league={league} />
      <YourGamesHere league={league} name={name} lnow={lnow} />
      {!solo && couchId && (
        <LapCard lap={openLap} laps={lapsQ.data?.laps ?? []} league={league} couchId={couchId} meId={meId} gifs={!!lapsQ.data?.gifs} fansOf={(id) => teams.find((t) => t.id === id)?.followers ?? []} />
      )}
      <Suggested league={league} games={week.games} teams={teams} solo={solo} meId={meId} now={now} />
      <section data-your-teams={yours.length} className="mt-2">
        <SportsLabel aside={live ? <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-foreground"><i className="size-2 rounded-full bg-live" aria-hidden />On now · {live}</span> : null}>
          Your teams
        </SportsLabel>
        {loading && !yours.length ? (
          <div aria-busy className="h-[150px] animate-pulse rounded-[4px] bg-card" />
        ) : !mine.length ? (
          // Nobody followed yet: the ask, above the team list whose rows follow.
          <p data-follow-ask className="rounded-[4px] bg-card px-3.5 py-3 text-[15px] leading-snug">
            Follow a team: its games come here and on your scores strip. Every team is below.
          </p>
        ) : !yours.length ? (
          <p className="text-[14px] text-muted-foreground">{lnow && !lnow.on ? "The off-season: no games this week." : league.startsWith("football/") ? "A bye this week." : "No games this week."}</p>
        ) : (
          <div className="flex flex-col gap-2">{yours.map(card)}</div>
        )}
      </section>
      {couchCards.length > 0 && (
        <section data-couch-teams={couchCards.length} className="mt-2">
          <SportsLabel>The couch&rsquo;s teams</SportsLabel>
          <div className="flex flex-col gap-2">{shownCouch.map(card)}</div>
          {couchCards.length > shownCouch.length && (
            <button type="button" data-couch-more onClick={() => setAllCouch(true)} className="nd-press mt-1 flex h-11 items-center gap-1 text-[14px] font-semibold">
              {couchCards.length - shownCouch.length} more of the couch&rsquo;s games <ChevronRight className="size-4" aria-hidden />
            </button>
          )}
        </section>
      )}
      <RoomLine league={league} />
      <section data-every-team className="mt-2">
        <SportsLabel>Every team</SportsLabel>
        <LeagueStandings league={league} name={name} lnow={lnow} />
      </section>
    </div>
  );
}

type Suggestion = { key: string; kind: "rivalry" | "call"; text: string; go: string; game: string } | { key: string; kind: "season"; team: Team };

/**
 * Suggested (casual-r1-spec.md "Suggested"; docs/PLAN-sport-show.md slice 5): at most two, each a sentence and one button, only when
 * it fits this week, each dismissible for good (/api/sports/suggested). Worked out from what the page reads: two couch members' teams
 * meeting (call it together), a friend's call on a game of their team's you haven't called (back it or fade it), and your team's
 * season not yet called. A rivalry and a call point at the game's card (its pill is the call); once started, a game is an ordinary
 * one in Your games here. Solo: only the season.
 */
function Suggested({ league, games, teams, solo, meId, now }: { league: string; games: WeekGame[]; teams: Team[]; solo: boolean; meId: string; now: number }) {
  const couchId = useCurrentCouch(useHome().data)?.id ?? null;
  const { dismissed, known, dismiss, restore } = useSuggestDismissed();
  // The season call's how-it's-going is a result: held while you hide sports scores.
  const hide = useHideSports();
  const mine = teams.filter((t) => t.followers.some((f) => f.id === meId));
  const calls = useCallGames(solo ? null : couchId, league, [...new Set(games.flatMap((g) => g.sides.map((x) => x.id)))]).data?.games ?? [];
  const own = useOwnCalls(league, mine.map((t) => t.id), mine.length > 0);
  const year = new Date(now).getFullYear();
  const name = (f: Fan) => (f.id === meId ? "Your" : `${f.name}'s`);
  const list: Suggestion[] = [];
  const toCome = games.filter((g) => !begun(g, now) && !(g.called && g.called !== "suspended"));
  if (!solo)
    for (const g of toCome) {
      const [a, b] = g.sides.map((x) => teams.find((t) => t.id === x.id)?.followers ?? []);
      const fa = a.find((f) => !b.some((y) => y.id === f.id));
      const fb = b.find((f) => f.id !== fa?.id && !a.some((y) => y.id === f.id));
      if (fa && fb) list.push({ key: `rivalry:${g.id}`, kind: "rivalry", game: g.id, go: "Call it", text: `${name(fa)} ${g.sides[0].short} play ${name(fb) === "Your" ? "your" : name(fb)} ${g.sides[1].short}: call it together` });
    }
  if (!solo)
    for (const c of calls) {
      const g = toCome.find((x) => x.id === c.event);
      if (!g || c.kind !== "call" || c.picks.some((p) => p.userId === meId) || list.some((x) => x.kind === "rivalry" && x.game === g.id)) continue;
      const fan = c.picks.find((p) => teams.some((t) => t.id === p.side && t.followers.some((f) => f.id === p.userId)));
      if (!fan) continue;
      const side = g.sides.find((x) => x.id === fan.side);
      list.push({ key: `call:${g.id}:${fan.userId}`, kind: "call", game: g.id, go: "Back or fade", text: `${fan.name} called the ${side?.short ?? "game"}: back it or fade it` });
    }
  for (const t of mine) {
    const left = (own.data?.schedules[t.id] ?? []).filter((x) => !x.result && !x.off && (!x.at || Date.parse(x.at) > now));
    if (own.data && left.length > 1 && !own.data.seasons.some((x) => x.team === t.id)) list.push({ key: `season:${league}:${t.id}:${year}`, kind: "season", team: t });
  }
  const shown = known ? list.filter((x) => !dismissed.has(x.key)).slice(0, 2) : [];
  if (!shown.length) return null;
  const toCard = (id: string) => document.querySelector(`[data-game-card="${id}"]`)?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
  return (
    <section data-suggested={shown.length} className="mt-2">
      <SportsLabel>Suggested</SportsLabel>
      <div className="flex flex-col gap-2">
        {shown.map((x) => (
          <div key={x.key} data-suggestion={x.kind} className="relative rounded-[4px] bg-card">
            {x.kind === "season" ? (
              <div className="pr-12">
                <SeasonCallRow league={league} team={{ id: x.team.id, short: x.team.short, abbreviation: x.team.abbreviation, color: x.team.color }} season={own.data?.schedules[x.team.id] ?? []} call={null} told={!hide} now={now} loading={own.isLoading} />
              </div>
            ) : (
              <div className="flex items-center gap-3 py-2.5 pl-3.5 pr-12">
                <p className="min-w-0 flex-1 text-[15px] leading-snug">{x.text}</p>
                <button type="button" data-suggest-go={x.game} onClick={() => toCard(x.game)} className="nd-press h-11 flex-none rounded-[3px] px-3 text-[14px] font-bold outline-1 -outline-offset-1 outline-edge">
                  {x.go}
                </button>
              </div>
            )}
            <button type="button" data-suggest-dismiss={x.key} aria-label="Not now: don't suggest it again" onClick={() => {
                void dismiss(x.key);
                toast("Won't suggest it again", { undo: () => void restore(x.key) });
              }} className="absolute right-0 top-0 grid size-11 place-items-center text-muted-foreground">
              <X className="size-4" aria-hidden />
            </button>
          </div>
        ))}
      </div>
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
 *  (or watching it as if live), a thread's message written after its kickoff is passed over for the newest they may read. */
function RoomLine({ league }: { league: string }) {
  const couch = useCurrentCouch(useHome().data);
  const latest = useRoomLatest(league, couch?.id ?? null).data?.messages ?? [];
  const hide = useHideSports();
  const shown = useShownScores();
  const recorded = new Set((useSportsRecordings().data?.recordings ?? []).map((r) => r.game));
  const held = (m: (typeof latest)[number]) => !!m.event && !!m.eventAt && Date.parse(m.at) >= Date.parse(m.eventAt) && ((hide && !shown.has(m.event)) || recorded.has(m.event));
  const m = [...latest].reverse().find((x) => !held(x));
  if (!couch || !m) return null;
  return (
    <NavLink href={paths.league(league, "chat")} replace data-room-line className="nd-press mt-6 flex min-h-[60px] items-center gap-3 border-y border-border py-2 focus-visible:outline-2 focus-visible:outline-foreground">
      <Avatar id={m.userId ?? m.name} name={m.name} size={28} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px]">
          <b className="font-semibold">{m.name}</b>
          {m.lap ? " took a victory lap" : m.gif ? " sent a GIF" : `: ${m.text}`}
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

/** Your games in the league, then starting one: the old sheet's rows, under the table (PFD's R5: never above it). */
function YourGamesHere({ league, name, lnow }: { league: string; name: string; lnow: LeagueNow | null }) {
  const { yours } = useLeagueGames(league);
  const { games } = useLeagueWeek(league, lnow?.from ?? null, lnow?.to ?? null);
  const now = useNow();
  const couch = useCurrentCouch(useHome().data);
  // Nothing of yours and nothing to start (the off-season, a week played out, or no couch: a sports start needs one): no heading
  // over nothing (BACKLOG 254 j; the Games tab's build, solo).
  if (!yours.length && (!couch || !games.some((g) => !begun(g, now)))) return null;
  return (
    <section data-league-games className="mt-2">
      <SportsLabel>{yours.length ? "Your games here" : "Play"}</SportsLabel>
      <LeagueGameRows league={league} quiet />
      <LeagueStart league={league} leagueName={name} from={lnow?.from} to={lnow?.to} quiet />
    </section>
  );
}
