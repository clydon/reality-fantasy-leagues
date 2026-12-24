"use client";

import { useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ChartColumn, ChevronDown, ChevronRight, Crown, Gamepad2, Repeat, RotateCcw, Shield, Trophy, Tv, UserPlus, Users, type LucideIcon } from "lucide-react";
import { calledOf } from "@/lib/game/cast-name.js";
import { againstEach, againstSaid, COUCH_POINTS, leadWorthNaming, winsOf, type PlayedGame, type PointKind, type WinRow } from "@/lib/game/couch-standings";
import {
  useCouchHub,
  useSeasonEpisodes,
  useSeasonStats,
  useEveryStatFor,
  useStatsFor,
  type Accolade,
  type Couch,
  type CouchHub,
  type CouchRecord,
  type Home,
  type HomeShow,
  type Plaque,
  type RankRow,
} from "../data";
import { allOf, bookOf, FEW, newsOf, nightNumber, numberOf, rankOf, tellingOf, topOf, type Standing, type Stat } from "@/lib/stats/every";
import { AGAINST_HEAD, againstRows, Between, DidntLoad, GameLine, PeopleTable, Said, usualWords, whoLeads, winsWords, type PeopleRow } from "../couch/people-table";
import { DID, PointsFrom } from "../couch/points-from";
import { openStartGame } from "../couch/start-game";
import { ordinal } from "../games";
import { NavLink, useNav } from "../nav";
import { paths } from "../routes";
import { Segmented } from "../settings/controls";
import { Rows, Under, ValueRow } from "../settings/rows";
import { HubStatsPage, statBoard, statOf, useStatsPage } from "../show/stats";
import { upTo } from "../show/every/home";
import { useOpenStats } from "../show/every/pieces";
import { Face } from "../show/parts";
import { Avatar } from "../ui/bars";
import { FitLine, FitName } from "../ui/fit-line";
import { PushedPage, usePushedPage } from "../ui/page";
import { Btn, Row, SectionHead } from "../ui/parts";
import { ShowArt } from "../ui/show-bar";
import { openCouchSheet } from "../couch/couch-sheets";
import { goneHome } from "../show/finish";
import { useShow } from "../screens/show-space";
import { useGameDrill } from "../show/game-sheets";
import { seasonTail } from "@/lib/game/season-name.js";

// More on the couch (the mock's refine.js and couchpages.js): rows on the hub, each opening a page pushed over it
// (?page=), so the back gesture closes it. Real since step 8 (Hub I), from the couch's own games as you may see them
// (couch-hub.ts): power rankings, Commercial break's games, By the numbers (cast stats since step 3, the couch's
// accolades now), Previously on (each show's story up to where you are) and the trophy shelf (once a season has ended).
// Couch verdicts (step 12 part 1) went with Rate it's stars on 2026-11-01 (docs/PLAN-gif-reactions.md); Commercial break's This week only has each
// show's Call it and the couch's polls since part 2 (calls.ts, polls.ts couchThisWeek), and each show's bingo card and this week's
// trivia since part 3 (bingo.ts, trivia.ts). Commercial break is called All games since 2026-10-31 (the user), with a gamepad
// for its icon; its key and ?page= stay "break".

const PAGES = {
  // It was "Power rankings", over points for joining in: whoever opened it for who's winning read the wrong person as ahead (look-couch-spec.md).
  rankings: { title: "Who joins in", line: "Points for playing, watching and talking", icon: Trophy },
  break: { title: "All games", line: "Every game on the couch · join any", icon: Gamepad2 },
  numbers: { title: "By the numbers", line: "What stands out, on the couch and on your shows", icon: ChartColumn },
  previously: { title: "Previously on", line: "The story so far, up to where you are", icon: Tv },
  trophies: { title: "Trophy shelf", line: "Who has won what", icon: Crown },
} as const satisfies Record<string, { title: string; line: string; icon: LucideIcon }>;
type PageKey = keyof typeof PAGES;

/** The shows By the numbers and Previously on cover: the ones you follow and have started (or see everything of). */
function statShows(home: Home | undefined): HomeShow[] {
  return (home?.shows ?? []).filter((s) => s.following && s.seenThrough !== 0);
}

const isSport = (s: HomeShow) => s.show.kind === "sport";

/** The shows Previously on tells: never a sport's (nobody goes home from a football game: it said so, and listed the Rams by tribe), the ones
 *  you're partway through first, since that's whose story you'd want before the next one. */
function storyShows(home: Home | undefined): HomeShow[] {
  const partway = (s: HomeShow) => s.seenThrough != null && s.seenThrough < Math.max(s.latestAired, s.episodeCount ?? 0);
  const shows = statShows(home).filter((s) => !isSport(s));
  return [...shows.filter(partway), ...shows.filter((s) => !partway(s))];
}
const showLabel = (s: HomeShow) => `${s.show.name.replace(/^The /, "")}${seasonTail(s)}`;

/** Who joins in most, and where that leaves you: what Couch points count, said so nobody reads it as who's winning (the audit, 2026-12-23: "You
 *  lead the couch" stood over somebody with one win while another had four of five). */
function joinsIn(rows: RankRow[], me: string): { head: string; line: string | null } | null {
  const top = rows.filter((r) => r.place === 1);
  if (!top.length) return null;
  if (rows.length === 1) return { head: "Just you so far", line: "Playing, watching and talking all earn points. They start to mean something with a friend." };
  const points = (n: number) => `${n} ${n === 1 ? "point" : "points"}`;
  if (top.length === rows.length) return { head: "Everybody’s level", line: `${points(top[0].total)} each. Playing, watching and talking all earn them.` };
  const { who, many } = whoLeads(top, me);
  const mine = rows.find((r) => r.userId === me);
  const second = rows.find((r) => r.place > 1);
  const next = rows.filter((r) => r.place === second?.place);
  const where = !mine ? null : mine.place === 1 ? (top.length > 1 ? `${points(mine.total)} each.` : second ? `You’re ${mine.total - second.total} ahead of ${next.length < 3 ? next.map((r) => r.name).join(" and ") : "everybody else"}.` : null) : `You’re ${ordinal(mine.place)}, ${top[0].total - mine.total} behind.`;
  return { head: `${who} ${many ? "join" : "joins"} in the most`, line: `Points for playing, watching and talking.${where ? ` ${where}` : ""}` };
}

/** Everybody by finished games won, from what the hub read of them. */
const wonBy = (hub: CouchHub | undefined): WinRow[] => winsOf(hub?.played ?? [], (hub?.rankings?.all ?? []).map((r) => ({ userId: r.userId, name: r.name })));
/** "Riley has won the most", and of how many; null until somebody has. */
function wonMost(wins: WinRow[], me: string): { head: string; who: string; won: number } | null {
  const top = wins.filter((w) => w.place === 1 && w.won > 0);
  if (!top.length) return null;
  const { who, many } = whoLeads(top, me);
  return { head: `${who} ${many ? "have" : "has"} won the most`, who, won: top[0].won };
}
const finishedGames = (hub: CouchHub | undefined) => (hub?.played ?? []).filter((g) => g.ended).length;

/** What each row says now, true of what its page counts. */
function rowLines(home: Home, hub: CouchHub | undefined): Partial<Record<PageKey, string>> {
  const r = hub?.rankings;
  const said = r ? joinsIn(r.year ?? r.all, home.user.id) : null;
  const n = hub?.games.filter((g) => !g.ended).length ?? 0;
  const won = wonMost(wonBy(hub), home.user.id);
  return {
    rankings: said && r && r.all.length > 1 ? said.head : undefined,
    break: hub ? (n ? `${n} ${n === 1 ? "game" : "games"} you're in · join any` : undefined) : undefined,
    trophies: won ? `${won.head}, ${won.won} of ${finishedGames(hub)}` : undefined,
  };
}

function MoreRow({ k, line }: { k: PageKey; line?: string }) {
  const page = usePushedPage(k);
  const p = PAGES[k];
  return (
    <span data-more={k} className="contents">
      <Row icon={p.icon} title={p.title} detail={line ?? p.line} onClick={page.show} />
    </span>
  );
}

/**
 * The rows, each only once it has something: power rankings once there's a couch (joining it is Couch points), Previously on once you've
 * started a show, the trophy shelf once a season the couch played has ended.
 */
export function MoreOnTheCouch({ home, hub }: { home: Home; hub: CouchHub | undefined }) {
  const lines = rowLines(home, hub);
  const started = storyShows(home).length > 0;
  const keys: PageKey[] = [
    ...(hub?.rankings ? (["rankings"] as const) : []),
    // All games folded into Home's Games sheet (the census's second answer, Home's round); ?page=break opens that sheet.
    "numbers",
    ...(started ? (["previously"] as const) : []),
    ...(hub?.trophies ? (["trophies"] as const) : []),
  ];
  return (
    <section className="mt-8" data-more-couch>
      <SectionHead title="More on the couch" />
      <div className="flex flex-col border-b border-border px-4">
        {keys.map((k) => (
          <MoreRow key={k} k={k} line={lines[k]} />
        ))}
      </div>
    </section>
  );
}

function CouchPage({ k, title, children }: { k: PageKey; title?: string; children: ReactNode }) {
  const page = usePushedPage(k, k === "previously" ? ["show"] : []);
  return (
    <PushedPage open={page.open} onClose={page.close} title={title ?? PAGES[k].title} back="Home">
      <div data-couch-page={k} className="mb-10 pb-4">
        {children}
      </div>
    </PushedPage>
  );
}

/** The pages, mounted with the hub (each opens over it), and the stats page By the numbers opens. */
export function CouchPages({ home, couch, hub }: { home: Home | undefined; couch: Couch | null; hub: CouchHub | undefined }) {
  const shows = statShows(home);
  const ranks = usePushedPage("rankings");
  const [rankTab, setRankTab] = useState<RankTab | null>(null);
  // Opened again, it's who joins in, not the tab it was left on.
  if (!ranks.open && rankTab) setRankTab(null);
  return (
    <>
      <CouchPage k="rankings" title={rankTab === "h2h" ? "Head to head" : undefined}>
        <RankingsPage hub={hub} me={home?.user.id ?? ""} couchId={couch?.id ?? null} picked={rankTab} onPick={setRankTab} />
      </CouchPage>
      <CouchPage k="numbers">
        <ByTheNumbers shows={shows} couch={couch} hub={hub} me={home?.user.id ?? ""} />
      </CouchPage>
      <HubStatsPage couchId={couch?.id ?? null} names={new Map(shows.filter(isSport).map((s) => [s.seasonId, s.show.name]))} />
      <CouchPage k="previously">
        <PreviouslyOn shows={storyShows(home)} couch={couch} />
      </CouchPage>
      <CouchPage k="trophies">
        <TrophyShelf hub={hub} me={home?.user.id ?? ""} couchId={couch?.id ?? null} />
      </CouchPage>
    </>
  );
}

// ---------- shared ----------

/** The couch's read on its way, or that it never came (the same read Home has: asking here asks for both). */
function Loading({ couchId = null }: { couchId?: string | null }) {
  const read = useCouchHub(couchId);
  if (read.isError) return <DidntLoad again={() => read.refetch()} />;
  return (
    <div aria-busy className="animate-pulse px-3 pt-5 motion-reduce:animate-none">
      <div className="h-[90px] w-1/2 rounded-[4px] bg-card" />
      <div className="mt-6 h-[180px] rounded-[4px] bg-card" />
    </div>
  );
}

function Empty({ icon: Icon, title, line }: { icon: LucideIcon; title: string; line: string }) {
  return (
    <div className="mx-3 mt-6 flex items-start gap-3 rounded-[4px] bg-card p-4">
      <Icon className="mt-0.5 size-6 flex-none text-muted-foreground" aria-hidden />
      <span>
        <b className="block text-base">{title}</b>
        <small className="mt-0.5 block text-detail leading-snug text-muted-foreground">{line}</small>
      </span>
    </div>
  );
}

// ---------- Power rankings ----------

/** COUCH_POINTS by what each is worth, most first: How you earn them. */
const TIERS = [...new Set(COUCH_POINTS.map((p) => p.points as number))].map((points) => ({ points, ways: COUCH_POINTS.filter((p) => p.points === points) }));

/** How they're earned, a tap away: the page's about who has them. */
function HowYouEarn() {
  const [open, setOpen] = useState(false);
  return (
    <section className="mt-5 px-4" data-how-earn>
      <Rows>
        <ValueRow data="how-earn" title="What earns points" value={`${COUCH_POINTS.length} things`} unfolds={open} onClick={() => setOpen(!open)} />
        {open && (
          <Under data="how-earn">
            {TIERS.map(({ points, ways }) => (
              <div key={points} data-earn={points} className="flex gap-3 border-t border-border py-2.5 first:border-t-0">
                <b className="type-num w-7 flex-none text-num">{points}</b>
                <ul className="min-w-0 flex-1 space-y-1 text-body-small leading-snug">
                  {ways.map((w) => (
                    <li key={w.kind}>
                      {w.says}
                      {"cap" in w && <span className="text-muted-foreground">, up to {w.cap}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </Under>
        )}
      </Rows>
    </section>
  );
}

/** Who has won the most, on the page about something else: a tap is its own page. */
function WonDoor({ wins, me, total }: { wins: WinRow[]; me: string; total: number }) {
  const page = usePushedPage("trophies");
  const won = wonMost(wins, me);
  if (!won) return null;
  return (
    <div className="px-4 pt-3.5">
      <Rows data="won-door">
        <ValueRow data="won" icon={Trophy} title="Most games won" line={won.who} value={`${won.won} of ${total}`} onClick={() => page.show()} />
      </Rows>
    </div>
  );
}

/** Couch points (this year, once the couch has a year before it, and all time) and head to head: who joins in most, who's won most a tap away, and
 *  you against each of them. */
type RankTab = "year" | "all" | "h2h";
function RankingsPage({ hub, me, couchId = null, picked, onPick }: { hub: CouchHub | undefined; me: string; couchId?: string | null; picked: RankTab | null; onPick: (tab: RankTab) => void }) {
  if (!hub) return <Loading couchId={couchId} />;
  const r = hub.rankings;
  if (!r) return <Said line="Everyone on a couch earns points for joining in: playing, watching and talking.">Nobody here yet</Said>;
  // This year only once the couch has done something before it; till then it opens on all time.
  const tab = picked === "h2h" || picked === "all" || (picked === "year" && r.year) ? picked : r.year ? "year" : "all";
  const rows = (tab === "year" && r.year) || r.all;
  const played = hub.played ?? [];
  const wins = wonBy(hub);
  const against = againstEach(played, r.all.map((x) => ({ userId: x.userId, name: x.name })), me);
  const said = tab === "h2h" ? againstSaid(against) : joinsIn(rows, me);
  const alone = r.all.length < 2;
  return (
    <>
      {!alone && (
        <div className="px-4 pt-3" data-rank-tabs>
          <Segmented
            label="Which"
            options={[...(r.year ? [{ id: "year" as const, title: "This year" }] : []), { id: "all" as const, title: r.year ? "All time" : "Joining in" }, { id: "h2h" as const, title: "Head to head" }]}
            value={tab}
            onPick={onPick}
            attrs={(id) => ({ "data-rank-tab": id })}
          />
        </div>
      )}
      <Said data={tab} line={said?.line}>
        {said?.head ?? "You’re not on this couch’s table"}
      </Said>
      {tab === "h2h" ? (
        against.rows.length > 0 && (
          <PeopleTable
            data="h2h"
            head={AGAINST_HEAD}
            rows={againstRows(
              against,
              (h) => <Between played={played} me={me} them={h.userId} name={h.name} couchId={couchId} />,
              r.all.filter((x) => x.userId !== me && !against.rows.some((h) => h.userId === x.userId))
            )}
          />
        )
      ) : (
        <>
          <PeopleTable
            data="points"
            head={tab === "year" ? "Points this year" : "Points"}
            rows={rows.map((row): PeopleRow => {
              const w = wins.find((x) => x.userId === row.userId);
              const Way = row.move === "up" ? ArrowUp : ArrowDown;
              return {
                id: row.userId,
                name: row.name,
                place: alone ? undefined : row.place,
                you: row.userId === me,
                n: row.total,
                sub: winsWords(w) ?? (wins.length ? "No finished games yet" : null),
                by: row.move && <Way className={`size-3.5 ${row.move === "up" ? "text-good" : "text-muted-foreground"}`} strokeWidth={2.5} aria-label={row.move === "up" ? "Up since last week" : "Down since last week"} />,
                open: () => <PointsFrom row={row} couchId={row.userId === me ? null : couchId} />,
              };
            })}
          />
          <HowYouEarn />
          <WonDoor wins={wins} me={me} total={finishedGames(hub)} />
          {alone && couchId && (
            <div className="px-4 pt-5">
              <Btn wide onClick={() => openCouchSheet({ kind: "invite", couchId })}>
                <UserPlus className="size-5" aria-hidden />
                Invite a friend
              </Btn>
            </div>
          )}
        </>
      )}
    </>
  );
}

// ---------- By the numbers ----------

/** Two sharing a lead in one 36px square, one over the other's corner, so the row's words stay in line with a lone leader's. `face` draws
 *  one at 24px. */
function Pair<T>({ two, face }: { two: T[]; face: (item: T) => ReactNode }) {
  return (
    <span aria-hidden data-faces={two.length} className="relative block size-9 flex-none">
      {two.map((item, i) => (
        <span key={i} className={`absolute ${i ? "bottom-0 right-0 rounded-[3px] shadow-[0_0_0_2px_var(--card)]" : "left-0 top-0"}`}>
          {face(item)}
        </span>
      ))}
    </span>
  );
}

/** Who's in front on one stat: everyone sharing it, the number, and how it's written. */
interface Lead {
  key: string;
  name: string;
  who: { first: string; photo: string | null }[];
  n: number;
  /** The number as its row has it. */
  big: string;
  /** ", through Ep 11": its last nights aren't in. */
  limit?: string;
  /** Who has the next most, and how many ("Then Jenna, 1"); null where nobody else has any. Absent where that says nothing (a share of tries). */
  next?: string | null;
}
/** "Then Jenna, 1", "Then Mike and Ori, 2 each", "Then 5 others, 1 each"; null where nobody else has any. `rows`: most first. */
function nextOf(rows: { first: string; v: number }[]): string | null {
  const rest = rows.filter((r) => r.v > 0 && r.v < rows[0].v);
  if (!rest.length) return null;
  const at = rest.filter((r) => r.v === rest[0].v);
  return `Then ${at.length < 3 ? at.map((r) => r.first).join(" and ") : `${at.length} others`}, ${nightNumber(rest[0].v)}${at.length > 1 ? " each" : ""}`;
}
interface Numbers {
  s: HomeShow;
  through: number;
  /** How many could have led: its cast. */
  field: number;
  /** One person alone in front, two or more, best first. */
  deck: Lead[];
  all: Lead[];
  open: (key: string | null) => void;
}

/** Who leads what on each of your shows and sports. A show's is worked out of Castaways' own book (lib/stats/every.ts), so a number here is the
 *  number on the page it opens; a sport's out of its season's stats, opening its stats page. */
function useNumbers(shows: HomeShow[], couchId: string | null): { numbers: Numbers[]; loading: boolean } {
  const nav = useNav();
  const openStats = useOpenStats();
  const page = useStatsPage();
  const sports = useStatsFor(shows.filter(isSport).map((s) => s.seasonId), couchId);
  const every = useEveryStatFor(shows.filter((s) => !isSport(s)).map((s) => s.seasonId), couchId);
  const waiting = (r: { isPending: boolean; fetchStatus: string }) => r.isPending && r.fetchStatus !== "idle";
  const numbers = shows.flatMap((s): Numbers[] => {
    if (isSport(s)) {
      const d = sports[shows.filter(isSport).indexOf(s)]?.data;
      if (!d?.through || d.stats.length < 2) return [];
      const lead = (key: string): { l: Lead; next: number } | null => {
        const stat = statOf(d, key);
        const board = statBoard(d, key);
        const top = board.filter((r) => r.n === board[0].n);
        return top.length ? { l: { key, name: stat.name, who: top.map((r) => r.c), n: top[0].n, big: String(top[0].n), next: nextOf(board.map((r) => ({ first: r.c.first, v: r.n }))) }, next: board[1]?.n ?? 0 } : null;
      };
      return [
        {
          s,
          through: d.through,
          field: d.cast.length,
          deck: d.featured.flatMap((k) => lead(k) ?? []).filter(({ l, next }) => l.n >= 2 && next < l.n).map((x) => x.l),
          all: d.stats.filter((x) => x.key !== "points").flatMap((x) => lead(x.key)?.l ?? []),
          open: (key) => page.openAt(key, s.seasonId),
        },
      ];
    }
    const read = every[shows.filter((x) => !isSport(x)).indexOf(s)]?.data;
    if (!read?.mark) return [];
    const book = bookOf(read, false);
    const lead = (x: Stat, rank: Standing[]): Lead => ({ key: x.key, name: x.label, who: topOf(x, rank), n: rank[0].v, limit: upTo(x, { book, ep: "Ep" }), ...(x.unit === "share" ? { big: numberOf(x, rank[0]) } : { big: nightNumber(rank[0].v), next: nextOf(rank) }) });
    const all = tellingOf(book)
      .map((x) => ({ x, rank: rankOf(x, book.people, allOf(book.mark)) }))
      // A share led on too few tries is luck.
      .filter(({ x, rank }) => rank[0]?.v > 0 && (x.unit !== "share" || rank[0].tries >= FEW))
      .map(({ x, rank }) => lead(x, rank));
    if (!all.length) return [];
    return [
      {
        s,
        through: book.mark,
        field: book.people.length,
        deck: newsOf(book).filter((x) => x.clear).map((x) => lead(x.s, x.rank)),
        all,
        open: (key) => (key ? nav.push(paths.stat(s.seasonId, key)) : openStats(s.seasonId)),
      },
    ];
  });
  return { numbers, loading: [...sports, ...every].some(waiting) };
}

/** Whose number it is and what it counts, in the couch's own words: "Alex", "In a row, picking who stays on Survivor 51". */
const COUNTS: Record<string, string> = { shows: "Shows on their list", called: "Predictions right", chat: "Says the most, this month", reactions: "Reacts the most in watch alongs, this month", "watch-alongs": "Watch alongs this month" };
const countsOf = (a: Accolade, me: string) =>
  a.key === "shows" && a.userId === me && !a.tied ? `Shows on your list${a.rest ? `, ${a.rest}` : ""}` : a.key === "streak" ? `${a.rest![0].toUpperCase()}${a.rest!.slice(1)}` : a.key === "watched" ? `People watching it, ${a.rest!.replace(/ of you$/, "")}` : a.n == null ? (COUNTS[a.key] ?? `${a.stat}: ${a.line}`) : `${COUNTS[a.key] ?? a.stat}${a.key === "shows" && a.rest ? `, ${a.rest}` : ""}`;

/** One of the couch's own: a face, whose, what it counts, the number; a tap is everybody's at it, or the page it's from. Alone on a couch they're all yours:
 *  what it counts, and the number. */
function StandOut({ mark, who, what, n, data, board, me, onClick }: { mark: ReactNode; who?: string; what: string; n?: number | null; data: string; board?: Accolade["board"]; me: string; onClick?: () => void }) {
  const [on, setOn] = useState(false);
  const opens = !!board && board.length > 1;
  const Tag = opens || onClick ? "button" : "div";
  return (
    <div data-accolade-row={data} className="border-t border-border first:border-t-0">
      <Tag {...(opens ? { type: "button" as const, "aria-expanded": on, onClick: () => setOn(!on) } : onClick ? { type: "button" as const, onClick } : {})} className={`${opens || onClick ? "nd-press" : ""} flex min-h-[62px] w-full items-center gap-3 px-3 py-2 text-left`}>
        {mark}
        <span className="min-w-0 flex-1">
          <b className="type-row block">{who ?? what}</b>
          {who && <small className="type-small block text-pretty text-muted-foreground">{what}</small>}
        </span>
        {n != null && <b className="type-num flex-none text-num-lead">{n}</b>}
        {opens ? <ChevronDown className={`-ml-1 size-[18px] flex-none text-muted-foreground transition-transform motion-reduce:transition-none ${on ? "rotate-180" : ""}`} aria-hidden /> : <ChevronRight className={`-ml-1 size-[18px] flex-none text-muted-foreground ${onClick ? "" : "invisible"}`} aria-hidden />}
      </Tag>
      {on && (
        <ul data-accolade-board={data} className="nd-unfold mx-3 mb-3 rounded-[3px] bg-background/60">
          {board!.map((p) => (
            <li key={p.userId} className="flex min-h-11 items-center gap-3 border-t border-border px-3 py-1.5 first:border-t-0">
              <Mine you={p.userId === me}>
                <Avatar id={p.userId} name={p.name} size={24} />
              </Mine>
              <span className="min-w-0 flex-1 truncate text-body-small font-semibold">{p.userId === me ? "You" : p.name}</span>
              <b className="type-num flex-none text-num-row">{p.n}</b>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The things people do here that say something about them, the most telling first. (Never what's been said, a message or a reaction: a number that grows
 *  says more has come, and some of it may be past the reader. Who says the most is one of the couch's own, with no number.) */
const DOINGS: PointKind[] = ["trivia", "call", "bingo", "poll", "move", "started", "plan"];
/** Whoever's alone in front on one of them and isn't up there for anything yet (`named`), so it's all of you on the page and not one: a thing each. */
function doneMost(rows: RankRow[], named: Set<string>): { kind: PointKind; board: { userId: string; name: string; n: number }[] }[] {
  const met = new Set(named);
  return DOINGS.flatMap((kind) => {
    const each = COUCH_POINTS.find((p) => p.kind === kind)!.points;
    const board = rows.flatMap((r) => r.byKind.filter((k) => k.kind === kind).map((k) => ({ userId: r.userId, name: r.name, n: k.points / each }))).sort((a, b) => b.n - a.n);
    const [top, next] = board;
    if (!top || top.n < 2 || next?.n === top.n || met.has(top.userId)) return [];
    met.add(top.userId);
    return [{ kind, board }];
  });
}

/** Yours has the white ring, wherever your face is. */
const Mine = ({ you, children }: { you: boolean; children: ReactNode }) => <span className={`flex-none rounded-[3px] ${you ? "outline-2 outline-offset-1 outline-foreground" : ""}`}>{children}</span>;

/** By the numbers: what stands out about us first, then on each show you're on, its best few as faces; a season that's over is a row, shut. A tile
 *  opens that stat. Every number is counted up to where you are in each show (and the couch's from your copy of each game). */
function ByTheNumbers({ shows, couch, hub, me }: { shows: HomeShow[]; couch: Couch | null; hub: CouchHub | undefined; me: string }) {
  const { numbers, loading: reading } = useNumbers(shows, couch?.id ?? null);
  const accolades = hub?.accolades ?? null;
  const wins = wonBy(hub);
  const top = wins.filter((w) => w.place === 1 && w.won > 0);
  const over = (x: Numbers) => x.s.status === "completed";
  const now = numbers.filter((x) => !over(x));
  const before = numbers.filter(over);
  const you = (id: string | null, name: string) => (id === me ? "You" : name);
  const alone = hub?.rankings?.all.length === 1;
  const did = alone ? [] : doneMost(hub?.rankings?.all ?? [], new Set([...top.map((w) => w.userId), ...(accolades ?? []).flatMap((a) => (a.tied ? a.tied.map((t) => t.userId) : a.userId ? [a.userId] : []))]));
  const stands = !!top.length || !!accolades?.length || !!did.length;
  const shelf = usePushedPage("trophies");
  const nav = useNav();
  const showOf = (name: string) => shows.find((s) => s.show.name === name && s.show.artUrl);
  const accolade = (a: Accolade) => (
    <StandOut
      key={a.key}
      data={a.key}
      me={me}
      board={a.board}
      onClick={showOf(a.who) && a.key === "watched" ? () => nav.push(paths.show(showOf(a.who)!.seasonId)) : undefined}
      mark={
        alone ? null : a.tied ? (
          <Pair two={a.tied} face={(p) => <Avatar id={p.userId} name={p.name} size={24} />} />
        ) : a.userId ? (
          <Mine you={a.userId === me}>
            <Avatar id={a.userId} name={a.who} size={36} />
          </Mine>
        ) : showOf(a.who) ? (
          <ShowArt seasonId={`acc-${a.key}`} artUrl={showOf(a.who)!.show.artUrl} name={a.who} bare className="size-9 flex-none rounded-[3px]" />
        ) : (
          <span className="grid size-9 flex-none place-items-center rounded-[3px] bg-secondary">
            <Tv className="size-[18px]" aria-hidden />
          </span>
        )
      }
      who={alone ? undefined : a.tied ? whoLeads(a.tied, me).who : you(a.userId, a.who)}
      what={countsOf(alone && a.key === "shows" ? { ...a, rest: undefined } : a, me)}
      n={a.n}
    />
  );
  const people = hub?.rankings?.all.length ?? 0;
  const on = now.length === 1 ? now[0].s.show.name.replace(/^The /, "") : "your shows";
  return (
    <div>
      <Said data="numbers" line={`${alone ? "You" : people ? `The ${people} of you` : "All of you"} first, then everybody on ${on}, as far as you’ve watched.`}>Who has the most</Said>
      <SectionHead title={alone ? "You" : (couch?.name ?? "On the couch")} />
      {!hub ? (
        <div aria-busy className="mx-4 h-[186px] animate-pulse rounded-[4px] bg-card motion-reduce:animate-none" />
      ) : stands ? (
        <div className="mx-4 rounded-[4px] bg-card" data-accolades>
          {top.length > 0 && (
            <StandOut
              data="wins"
              me={me}
              onClick={() => shelf.show()}
              mark={
                top.length === 2 ? (
                  <Pair two={top} face={(p) => <Avatar id={p.userId} name={p.name} size={24} />} />
                ) : (
                  <Mine you={top[0].userId === me}>
                    <Avatar id={top[0].userId} name={top[0].name} size={36} />
                  </Mine>
                )
              }
              who={whoLeads(top, me).who}
              what={`Games won, of ${finishedGames(hub)}`}
              n={top[0].won}
            />
          )}
          {(accolades ?? []).filter((a) => a.key !== "watched").map(accolade)}
          {did.map(({ kind, board: [top, ...others] }) => (
            <StandOut
              key={kind}
              data={`did-${kind}`}
              me={me}
              board={[top, ...others]}
              mark={
                <Mine you={top.userId === me}>
                  <Avatar id={top.userId} name={top.name} size={36} />
                </Mine>
              }
              who={you(top.userId, top.name)}
              what={DID[kind]}
              n={top.n}
            />
          ))}
          {(accolades ?? []).filter((a) => a.key === "watched").map(accolade)}
        </div>
      ) : (
        <p className="type-small px-4 text-muted-foreground">Who has won most, who’s on a run, who says the most: it lands here once there’s something to say.</p>
      )}

      {reading && !numbers.length && <div aria-busy className="mx-4 mt-8 h-[210px] animate-pulse rounded-[4px] bg-card motion-reduce:animate-none" />}
      {now.map((x) => (
        <ShowNumbers key={x.s.seasonId} x={x} />
      ))}
      {!reading && !numbers.length && (
        <p className="type-small mt-8 px-4 text-muted-foreground" data-numbers-none>
          Who’s won the most challenges, who gets the votes: each show’s cast fills in as you watch.
        </p>
      )}
      {before.length > 0 && (
        <section className="mt-8 px-4" data-numbers-before>
          <h2 className="type-section mb-3">Seasons that are over</h2>
          <Rows>
            {before.map((x) => {
              const best = mostOf(x);
              return <ValueRow key={x.s.seasonId} data={`numbers-${x.s.seasonId}`} mark={<ShowArt seasonId={`n-${x.s.seasonId}`} artUrl={x.s.show.artUrl} name={showLabel(x.s)} bare className="size-8" />} title={showLabel(x.s)} value={best ? `${best.name} led ${best.n} of ${x.all.length}` : `${x.all.length} stats`} onClick={() => x.open(null)} />;
            })}
          </Rows>
        </section>
      )}
    </div>
  );
}

/** What a whole tribe did is nobody's own. */
const THEIRS = /^(?:tribe|team|group)\b/i;
/** Whoever's alone in front on the most of a show's stats ("Ori", 7 of its 17); null where two are level on it. */
function mostOf(x: Numbers): { name: string; n: number } | null {
  const led = new Map<string, number>();
  for (const l of x.all) if (l.who.length === 1) led.set(l.who[0].first, (led.get(l.who[0].first) ?? 0) + 1);
  const [best, next] = [...led].sort((a, b) => b[1] - a[1]);
  return best && best[1] !== next?.[1] ? { name: best[0], n: best[1] } : null;
}

/** One stat: whose it is, what it counts and who's next, the number; a tap is everybody's at it. */
function StatRow({ l, onClick }: { l: Lead; onClick: () => void }) {
  const names = l.who.length < 3 ? l.who.map((w) => w.first).join(" and ") : `${l.who.length} people`;
  return (
    <button type="button" data-numbers-tile={l.key} data-shared={l.who.length > 1 ? l.who.length : undefined} aria-label={`${names}: ${l.name}, ${l.big}`} onClick={onClick} className="nd-press flex min-h-[66px] w-full items-center gap-3 border-t border-border px-3 py-2 text-left first:border-t-0">
      <span className="flex flex-none">
        {l.who.length < 3 ? (
          l.who.map((w, i) => <Face key={w.first} src={w.photo} name={w.first} className={`rounded-[3px] ${l.who.length === 1 ? "size-12 text-[20px]" : `size-8 text-body-small ${i ? "-ml-4 mt-4 shadow-[0_0_0_2px_var(--card)]" : ""}`}`} />)
        ) : (
          <span className="grid size-12 place-items-center rounded-[3px] bg-secondary">
            <Users className="size-5" aria-hidden />
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <b className="type-row block">{names}</b>
        <small className="type-small block text-pretty text-muted-foreground">
          {l.name}
          {l.limit}
          {l.who.length === 1 && l.next !== undefined && <span data-numbers-next>{l.next ? `. ${l.next}` : ". Nobody else has"}</span>}
        </small>
      </span>
      <b className="type-num flex-none text-num-lead">{l.big}</b>
      <ChevronRight className="-ml-1 size-[18px] flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

/** One show's stats, a row each: the five that say most first, whoever's alone in front, a person each (so it isn't one of them five times); the rest
 *  a tap away, in place, with how many there are. */
function ShowNumbers({ x }: { x: Numbers }) {
  const [every, setEvery] = useState(false);
  const alone = [...x.deck, ...x.all.filter((l) => !x.deck.some((d) => d.key === l.key))].filter((l) => l.who.length === 1 && !THEIRS.test(l.name) && leadWorthNaming(1, l.n, x.field));
  const met = new Set<string>();
  const best = alone
    .sort((a, b) => Number(b.n >= 2) - Number(a.n >= 2))
    .filter((l) => !met.has(l.who[0].first) && met.add(l.who[0].first))
    .slice(0, 5);
  const rest = x.all.filter((l) => !best.some((b) => b.key === l.key)).sort((a, b) => a.who.length - b.who.length || b.n - a.n);
  const most = mostOf(x);
  const to = isSport(x.s) ? null : `to Ep ${x.through}`;
  return (
    <section className="mt-8" data-numbers-show={x.s.seasonId}>
      <SectionHead title={showLabel(x.s)} aside={[most && most.n > 2 ? `${most.name} leads ${most.n} of ${x.all.length}` : null, to].filter(Boolean).join(", ").replace(/^t/, "T") || undefined} />
      <div className="mx-4 rounded-[4px] bg-card">
        {(every ? [...best, ...rest] : best).map((l) => (
          <StatRow key={l.key} l={l} onClick={() => x.open(l.key)} />
        ))}
        {rest.length > 0 && !every && (
          <button type="button" data-numbers-every={x.all.length} onClick={() => setEvery(true)} className="nd-press flex min-h-12 w-full items-center gap-2 border-t border-border px-3 text-left text-row font-semibold first:border-t-0">
            <span className="flex-1">{`All ${x.all.length}`}</span>
            <ChevronDown className="size-[18px] flex-none text-muted-foreground" aria-hidden />
          </button>
        )}
      </div>
      <button type="button" data-numbers-more={x.all.length} onClick={() => x.open(null)} className="nd-press mx-4 mt-2 flex min-h-11 items-center gap-1 text-row font-semibold">
        Everybody&rsquo;s numbers
        <ChevronRight className="size-[18px] text-muted-foreground" aria-hidden />
      </button>
    </section>
  );
}

// ---------- Previously on ----------

/**
 * One show at a time (the mock's recapsPage, redesigned 2026-10-24): a cold open, Last time as the reveal's vote-out
 * card, the boot order as faces, who's still in by group (a secret faction stays secret), then episode by episode. All
 * from the show's episodes and cast stats, both counted on the server up to where you are (season-episodes.ts,
 * season-stats.ts). A show with no cast data gets the same frame, its last episode as large type.
 */
function PreviouslyOn({ shows, couch }: { shows: HomeShow[]; couch: Couch | null }) {
  // Come to from a show (Where everyone is on it): that one.
  const [pick, setPick] = useState<string | null>(useSearchParams().get("show"));
  const s = shows.find((x) => x.seasonId === pick) ?? shows[0];
  if (!s) return <Empty icon={Tv} title="Nothing to recap yet" line="Add a show and say where you are; its story so far shows up here." />;
  return <ShowRecap key={s.seasonId} s={s} shows={shows} couch={couch} onPick={setPick} />;
}

/** One show's recap, with that show's drill (the drill pass, 2026-11-17): a castaway's face opens their sheet and an episode the
 *  night itself, as levels over this page, back to it one at a time. */
function ShowRecap({ s, shows, couch, onPick }: { s: HomeShow; shows: HomeShow[]; couch: Couch | null; onPick: (seasonId: string) => void }) {
  const setPick = onPick;
  const eps = useSeasonEpisodes(s.seasonId, couch?.id ?? null);
  const stats = useSeasonStats(s.seasonId, couch?.id ?? null);
  const show = useShow(s.seasonId);
  const drill = useGameDrill(show);
  const d = stats.isPlaceholderData ? undefined : stats.data;
  const seen = (eps.data?.episodes ?? []).filter((r) => r.status === "seen").sort((a, b) => a.number - b.number);
  const w = eps.data ? (eps.data.seenThrough ?? Math.max(0, ...seen.map((r) => r.number))) : null;
  const last = seen.find((r) => r.number === w) ?? seen[seen.length - 1];
  const cast = d?.cast ?? [];
  const gone = cast.length
    ? cast.filter(goneHome).sort((a, b) => (a.out ?? 0) - (b.out ?? 0)).map((c) => ({ name: c.first, full: c.name, photo: c.photo, ep: c.out! }))
    : seen.flatMap((r) => (r.out ?? []).map((o) => ({ name: calledOf(o), full: o.name, photo: o.photo, ep: r.number })));
  const still = cast.filter((c) => !goneHome(c));
  const groups = d && d.groups.length && !d.roles ? d.groups.map((g) => ({ ...g, people: still.filter((c) => c.group === g.name) })).filter((g) => g.people.length) : [{ name: "Still in", colour: "", people: still }];
  // A night nobody left still happened: its headline (Below Deck read "Nobody went home" six times over).
  const lineOf = (r: (typeof seen)[number]) =>
    r.out?.length ? r.out.map((o) => `${calledOf(o)} ${(o.method ?? "out").toLowerCase()}`).join(", ") : r.happened?.[0] ? `${r.happened[0].label}: ${r.happened[0].winners.map((x) => x.name).join(", ")}` : r.headline || "Nobody went home";
  return (
    <div data-previously={s.seasonId}>
      {shows.length > 1 && (
        <div role="tablist" className="flex gap-2 overflow-x-auto px-3 pb-0.5 pt-3 [scrollbar-width:none]">
          {shows.map((x) => (
            <button
              key={x.seasonId}
              type="button"
              role="tab"
              aria-selected={x.seasonId === s.seasonId}
              data-po={x.seasonId}
              onClick={() => setPick(x.seasonId)}
              className={`flex h-11 flex-none items-center gap-2 rounded-[3px] pl-1 pr-3 text-sm font-bold ${x.seasonId === s.seasonId ? "bg-foreground text-background" : "bg-card text-muted-foreground"}`}
            >
              <ShowArt seasonId={x.seasonId} artUrl={x.show.artUrl} name={x.show.name} className="size-9 rounded-[2px]" />
              {showLabel(x)}
            </button>
          ))}
        </div>
      )}
      <section className="relative isolate mx-3 mt-3 flex h-[210px] flex-col justify-end overflow-hidden rounded-[4px] p-3.5">
        <ShowArt seasonId={s.seasonId} artUrl={s.show.artUrl} name={s.show.name} className="absolute inset-0 -z-[2] size-full" />
        <span aria-hidden className="absolute inset-0 -z-[1] bg-[linear-gradient(180deg,rgba(16,14,21,.15),rgba(16,14,21,.92)_78%)]" />
        {w !== null && (
          <span data-po-safe className="absolute left-3 top-3 flex items-center gap-1.5 rounded-[3px] bg-[rgba(16,14,21,.8)] px-[9px] py-[5px] text-xs font-semibold">
            <Shield className="size-3.5 text-good" aria-hidden />
            {eps.data?.seenThrough === null ? "Everything so far" : `Up to Episode ${w} · nothing past it`}
          </span>
        )}
        <b className="type-caption block text-[52px] leading-[.85]">Previously on</b>
        <span className="type-caption mt-2 block text-[24px]">{showLabel(s)}</span>
      </section>
      {!eps.data ? (
        <Loading />
      ) : !last ? (
        <Empty icon={Tv} title="Nothing recorded yet" line="Once an episode you've seen has results, its story starts here." />
      ) : (
        <>
          <section className="mt-6 px-3">
            <SectionHead title="Last time" aside={`Episode ${last.number}`} flush />
            {last.out?.length ? (
              <div className={last.out.length > 1 ? "grid grid-cols-2 gap-2.5" : ""}>
                {last.out.map((c) => (
                  // Who left: their sheet, as Tonight's Last time opens it (it says the night they left, a tap on).
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => drill.open({ kind: "cast", name: c.name })}
                    data-po-last={c.name}
                    data-door-cast={c.name}
                    className={`nd-press relative block w-full overflow-hidden rounded-[4px] text-left shadow-[0_14px_34px_rgba(0,0,0,.45)] ${last.out!.length > 1 ? "aspect-[3/4]" : "aspect-[4/3.6]"}`}
                  >
                    <Face src={c.photo} name={c.name} className="absolute inset-0 size-full object-[50%_12%] text-[64px] [filter:grayscale(.2)]" />
                    <span className="type-caption absolute bottom-[70px] left-0 bg-live py-1.5 pl-2.5 pr-5 text-sm tracking-[0.05em] text-live-foreground [clip-path:polygon(0_0,100%_0,calc(100%_-_10px)_100%,0_100%)]">
                      {c.method ?? "Out"} · Ep {last.number}
                    </span>
                    <span className="absolute inset-x-0 bottom-0 min-h-[70px] bg-plate px-3 py-2.5 text-plate-foreground">
                      <b className="type-caption block text-[30px] leading-none">
                        <FitLine two className="name-gap" sizes={[30, 26, 22]}>{calledOf(c)}</FitLine>
                      </b>
                      {c.place && <small className="mt-1 block text-detail text-plate-muted">Finished {ordinal(c.place)}</small>}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              // Nobody left: the night itself.
              <button type="button" onClick={() => drill.open({ kind: "night", episode: last.number })} className="nd-press flex w-full items-center gap-4 rounded-[4px] bg-card p-4 text-left" data-po-last="">
                <b className="type-num text-[72px] leading-[.8]">{last.number}</b>
                <p className="type-caption text-[26px] leading-tight">{lineOf(last)}</p>
              </button>
            )}
          </section>
          {gone.length > 0 && (
            <section className="mt-6 px-3">
              <SectionHead title="The story so far" aside={`${gone.length} gone${cast.length ? ` · ${still.length} still in` : ""}`} flush />
              <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none]" data-po-gone>
                {gone.map((c, i) => (
                  <button key={`${c.name}-${c.ep}`} type="button" data-door-cast={c.full} onClick={() => drill.open({ kind: "cast", name: c.full })} className="nd-press flex w-16 flex-none flex-col gap-1 text-center">
                    <Face src={c.photo} name={c.name} className={`aspect-square w-full rounded-[3px] text-[24px] ${i === gone.length - 1 ? "outline-2 -outline-offset-2 outline-live" : "[filter:grayscale(1)]"}`} />
                    <b className="w-full text-xs">
                      <FitName px={12}>{c.name}</FitName>
                    </b>
                    <small className="type-caption text-[10px] text-muted-foreground">Ep {c.ep}</small>
                  </button>
                ))}
              </div>
            </section>
          )}
          {still.length > 0 && (
            <section className="mt-6 px-3" data-po-still>
              <SectionHead title="Still in" aside={d?.roles ? "Factions stay secret" : d?.groups.length ? `By ${d.groupWord}` : undefined} flush />
              {groups.map((g) => (
                <div key={g.name} className="mb-3">
                  {(groups.length > 1 || g.colour) && (
                    <span className="mb-1.5 flex items-center gap-2">
                      {g.colour && <i className="size-2.5 rounded-[2px]" style={{ background: g.colour }} aria-hidden />}
                      <b className="type-caption text-row">{g.name}</b>
                      <small className="text-xs text-muted-foreground">{g.people.length}</small>
                    </span>
                  )}
                  <div className="grid grid-cols-6 gap-1.5">
                    {g.people.map((c) => (
                      <button key={c.name} type="button" data-door-cast={c.name} onClick={() => drill.open({ kind: "cast", name: c.name })} className="nd-press flex min-w-0 flex-col items-center gap-1">
                        <Face src={c.photo} name={c.name} className="aspect-square w-full rounded-[3px] text-[18px]" />
                        <small className="w-full text-center text-badge">
                          <FitName px={11}>{c.first}</FitName>
                        </small>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </section>
          )}
          <section className="mt-6 px-3">
            <SectionHead title="Episode by episode" flush />
            {[...seen].reverse().map((r) => (
              // The night itself, over this page (it opened the Episodes list before, not the episode it names).
              <button key={r.number} type="button" data-po-ep={r.number} onClick={() => drill.open({ kind: "night", episode: r.number })} className="nd-press flex min-h-14 w-full items-center gap-3 border-t border-border text-left">
                <b className="type-num w-7 flex-none text-num-lead text-muted-foreground">{r.number}</b>
                {!!r.out?.length && (
                  <span className="flex flex-none">
                    {r.out.map((o) => (
                      <Face key={o.id} src={o.photo} name={o.name} className="size-9 rounded-[3px] text-body-small [filter:grayscale(1)]" />
                    ))}
                  </span>
                )}
                <span className="min-w-0 flex-1 text-row">{lineOf(r)}</span>
                <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
              </button>
            ))}
          </section>
          <NavLink
            href={paths.watch(s.seasonId)}
            data-po-watch
            className="nd-press mx-3 mt-6 flex h-12 items-center justify-center gap-2 rounded-[3px] text-row font-bold outline-1 -outline-offset-1 outline-input"
          >
            <Tv className="size-5" aria-hidden />
            Watch along · Episode {last.number + 1}
          </NavLink>
        </>
      )}
      {drill.sheets}
    </div>
  );
}

// ---------- Trophy shelf ----------

const RECORD_ICON: Partial<Record<CouchRecord["key"], LucideIcon>> = { ranItBack: Repeat, streak: Shield };

/** Who won a finished game, and by how much: "Riley, by 7", "You", "Everyone, together". */
function wonLine(p: Plaque, me: string): string {
  // A game you play together has nobody over the rest: won or lost by everyone ("undefined won", where it was lost).
  if (p.coop) return p.coop.result === "won" ? "You all won it, together" : p.coop.result === "lost" ? "The show beat all of you" : "It ended undecided";
  if (!p.winners.length) return "Nobody won it";
  const { who } = whoLeads(p.winners.map((w) => ({ userId: w.userId ?? w.name, name: w.name })), me);
  return `${who} won${p.ranItBack ? " again" : ""}${p.by ? ` by ${p.by}${p.inPoints ? (p.by === 1 ? " point" : " points") : ""}` : ""}`;
}

/** Who's won what: the couch by games won, each with the games behind it; every finished game by its season; one to play again. */
function TrophyShelf({ hub, me, couchId }: { hub: CouchHub | undefined; me: string; couchId: string | null }) {
  if (!hub) return <Loading couchId={couchId} />;
  const t = hub.trophies;
  const wins = wonBy(hub);
  const played: PlayedGame[] = (hub.played ?? []).filter((g) => g.ended);
  if (!t) {
    const on = hub.games.filter((g) => !g.ended && !g.archived);
    return (
      <>
        <Said data="none" line={hub.rankings?.all.length === 1 ? "Finish a game with a friend, and whoever wins it is first on the shelf." : on.length ? "Whoever wins these is the first on the shelf." : "Win a game and it stays here, every season after."}>
          Nothing’s been won yet
        </Said>
        {on.length > 0 && (
          <div className="px-4">
            <Rows data="on-now">
              {on.map((g) => (
                <ValueRow key={g.leagueId} data={`on-${g.leagueId}`} mark={<ShowArt seasonId={`t-${g.leagueId}`} artUrl={g.artUrl} name={g.label} bare className="size-8" />} title={g.name || g.gameName} line={g.label} value={g.rank ? `You’re ${g.rank.startsWith("T") ? "tied " : ""}${ordinal(Number(g.rank.replace("T", "")))}` : null} href={paths.gamePage(g.seasonId, g.leagueId)} />
              ))}
            </Rows>
          </div>
        )}
      </>
    );
  }
  const most = wonMost(wins, me);
  const mine = wins.find((w) => w.userId === me);
  const total = played.length;
  const games = total === 1 ? "The one game that’s over" : `${most?.won ?? 0} of the ${total} games that are over`;
  const line = !most ? "Every one so far was played together." : mine && mine.place === 1 ? `${games}.` : `${games}. You’ve won ${mine?.won || "none"}.`;
  const seasons = [...new Set(t.plaques.map((p) => p.seasonId))].map((id) => ({ id, games: t.plaques.filter((p) => p.seasonId === id) }));
  const records = t.records.filter((r) => RECORD_ICON[r.key]);
  return (
    <>
      <Said data="won" line={line}>
        {most?.head ?? "Nobody’s won one alone"}
      </Said>
      {wins.length > 0 && (
        <PeopleTable
          data="wins"
          head="Games won"
          rows={wins.map((w) => ({
            id: w.userId,
            name: w.name,
            // Nothing finished is no place to be in.
            place: w.of ? w.place : null,
            you: w.userId === me,
            n: w.won,
            sub: w.of ? `${w.of} ${w.of === 1 ? "game" : "games"}, ${usualWords(w)}` : "None finished yet",
            open: w.of
              ? () =>
                  played
                    .filter((g) => g.at[w.userId])
                    .map((g) => <GameLine key={g.leagueId} game={g} end={<b className={`type-num text-num-row ${g.at[w.userId] === 1 ? "text-good" : "text-muted-foreground"}`}>{ordinal(g.at[w.userId])}</b>} />)
              : undefined,
          }))}
        />
      )}
      <section className="mt-8">
        <SectionHead title="Finished games" aside={total ? String(t.plaques.length) : undefined} />
        <div className="flex flex-col gap-5 px-4">
          {seasons.map(({ id, games }) => (
            <div key={id} data-shelf-season={games[0].label}>
              <div className="mb-2 flex items-center gap-3">
                <ShowArt seasonId={`shelf-${id}`} artUrl={games[0].artUrl} name={games[0].label} bare className="h-10 w-16 flex-none rounded-[3px]" />
                <b className="type-head">{games[0].label}</b>
              </div>
              <div className="rounded-[4px] bg-card">
                {games.map((p) => {
                  const w = p.winners.length === 1 ? p.winners[0] : null;
                  return (
                    <NavLink key={p.leagueId} href={paths.gamePage(p.seasonId, p.leagueId)} data-plaque={p.label} data-plaque-game={p.name || p.gameName} className="nd-press flex min-h-[62px] items-center gap-3 border-t border-border px-3 py-2 first:border-t-0">
                      {w?.userId ? (
                        <span className={`flex-none rounded-[3px] ${w.userId === me ? "outline-2 outline-offset-1 outline-foreground" : ""}`}>
                          <Avatar id={w.userId} name={w.name} size={36} />
                        </span>
                      ) : (
                        <span className="grid size-9 flex-none place-items-center rounded-[3px] bg-secondary">
                          <Trophy className="size-[18px]" aria-hidden />
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <b className="type-row block truncate">{p.name || p.gameName}</b>
                        {/* A game over a span says which (step 6 of docs/PLAN-sports-data.md). */}
                        <small className="type-small block text-pretty text-muted-foreground" data-plaque-span={p.span ?? undefined}>
                          {[p.span, wonLine(p, me)].filter(Boolean).join(" · ")}
                        </small>
                      </span>
                      {p.you && !p.coop && (
                        <span className="flex-none text-right">
                          <small className="block text-badge text-muted-foreground">You</small>
                          <b className={`type-num text-num ${p.you.place === 1 ? "text-good" : ""}`}>{ordinal(p.you.place)}</b>
                        </span>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>
      {hub.again.length > 0 && (
        <section className="mt-8 px-4" data-run-it-back>
          <h2 className="type-section mb-3">Play one again</h2>
          <Rows>
            {hub.again.map((a) => {
              const p = t.plaques.find((x) => x.leagueId === a.leagueId);
              return <ValueRow key={a.leagueId} data={`again-${a.leagueId}`} icon={RotateCcw} title={p ? p.name || p.gameName : "The same game"} value={`on ${a.label}`} onClick={() => openStartGame({ seasonId: a.seasonId, couchId, again: a.leagueId })} />;
            })}
          </Rows>
        </section>
      )}
      {records.length > 0 && (
        <section className="mt-8">
          <SectionHead title="Couch records" />
          <div className="mx-4 rounded-[4px] bg-card">
            {records.map((r) => (
              <div key={r.key} data-record={r.key} className="flex min-h-[62px] items-center gap-3 border-t border-border px-3 py-2 first:border-t-0">
                <Mine you={r.who.userId === me}>
                  <Avatar id={r.who.userId} name={r.who.name} size={36} />
                </Mine>
                <span className="min-w-0 flex-1">
                  <b className="type-row block">{r.key === "ranItBack" ? `Won ${r.game ?? "it"} two seasons running` : r.title}</b>
                  <small className="type-small block text-muted-foreground">
                    {r.who.userId === me ? "You" : r.who.name}, {r.line}
                  </small>
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
