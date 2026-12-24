"use client";

import { useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ChartColumn, ChevronRight, Crown, Gamepad2, Repeat, RotateCcw, Shield, ShieldCheck, Trophy, Tv, Zap, type LucideIcon } from "lucide-react";
import { calledOf } from "@/lib/game/cast-name.js";
import { COUCH_POINTS, joinNames, leadWorthNaming, POINT_GROUPS, type PointGroup } from "@/lib/game/couch-standings";
import {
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
import { openStartGame } from "../couch/start-game";
import { ordinal } from "../games";
import { NavLink, useNav } from "../nav";
import { paths } from "../routes";
import { HubStatsPage, statBoard, statOf, useStatsPage } from "../show/stats";
import { upTo } from "../show/every/home";
import { useOpenStats } from "../show/every/pieces";
import { Face } from "../show/parts";
import { Avatar } from "../ui/bars";
import { FitLine, FitName } from "../ui/fit-line";
import { PushedPage, usePushedPage } from "../ui/page";
import { Row, SectionHead } from "../ui/parts";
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
  rankings: { title: "Power rankings", line: "Couch points: who joins in most", icon: Trophy },
  break: { title: "All games", line: "Every game on the couch · join any", icon: Gamepad2 },
  numbers: { title: "By the numbers", line: "Who leads every stat, up to where you are", icon: ChartColumn },
  previously: { title: "Previously on", line: "The story so far, up to where you are", icon: Tv },
  trophies: { title: "Trophy shelf", line: "Every season the couch has finished", icon: Crown },
} as const satisfies Record<string, { title: string; line: string; icon: LucideIcon }>;
type PageKey = keyof typeof PAGES;

/** "1st", "T2" (a tie keeps its T). */
const placeWord = (rank: string, place: number) => (rank.startsWith("T") ? rank : ordinal(place));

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

/** Where you stand in a table, in words: "You lead the couch", "You're tied 1st with riley", "You're 3rd · 12 back of riley". */
function standing(rows: RankRow[], me: string): string | null {
  const mine = rows.find((r) => r.userId === me);
  if (!mine) return null;
  const level = rows.filter((r) => r.userId !== me && r.total === mine.total);
  if (level.length) return `You're tied ${ordinal(mine.place)} with ${level.map((r) => r.name).join(" and ")}`;
  if (mine.place === 1) return "You lead the couch";
  return `You're ${ordinal(mine.place)} · ${rows[0].total - mine.total} back of ${rows[0].name}`;
}

/** What each row says now: your place in Couch points (this year's once there's a year before it), your games, your titles. */
function rowLines(home: Home, hub: CouchHub | undefined): Partial<Record<PageKey, string>> {
  const r = hub?.rankings;
  const said = r ? standing(r.year ?? r.all, home.user.id) : null;
  const n = hub?.games.filter((g) => !g.ended).length ?? 0;
  const t = hub?.trophies;
  return {
    rankings: said ? (said === "You lead the couch" && r?.year ? "You lead the couch this year" : said) : undefined,
    break: hub ? (n ? `${n} ${n === 1 ? "game" : "games"} you're in · join any` : undefined) : undefined,
    trophies: t ? `${t.titles} ${t.titles === 1 ? "title" : "titles"} · ${t.seasons} ${t.seasons === 1 ? "season" : "seasons"} played` : undefined,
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

function CouchPage({ k, children }: { k: PageKey; children: ReactNode }) {
  const page = usePushedPage(k, k === "previously" ? ["show"] : []);
  return (
    <PushedPage open={page.open} onClose={page.close} title={PAGES[k].title} back="Home">
      <div data-couch-page={k} className="mb-10 mt-3 pb-4">
        {children}
      </div>
    </PushedPage>
  );
}

/** The pages, mounted with the hub (each opens over it), and the stats page By the numbers opens. */
export function CouchPages({ home, couch, hub }: { home: Home | undefined; couch: Couch | null; hub: CouchHub | undefined }) {
  const shows = statShows(home);
  return (
    <>
      <CouchPage k="rankings">
        <RankingsPage hub={hub} me={home?.user.id ?? ""} couchId={couch?.id ?? null} />
      </CouchPage>
      <CouchPage k="numbers">
        <ByTheNumbers shows={shows} couch={couch} accolades={hub?.accolades ?? null} />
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

function BigHero({ big, label, line }: { big: ReactNode; label: string; line: ReactNode }) {
  return (
    <section className="flex items-end gap-3.5 px-3 pb-1.5 pt-5" data-hero>
      <b className="type-num flex-none text-[112px] leading-[.78] tracking-[-0.01em]">{big}</b>
      <div>
        <span className="type-label block text-muted-foreground">{label}</span>
        <p className="mt-1.5 max-w-[28ch] type-body ">{line}</p>
      </div>
    </section>
  );
}

function SpoilerSafe() {
  return (
    <div className="mx-3 mt-3.5 flex items-center gap-2 rounded-[3px] bg-good/10 px-3 py-[9px] text-detail">
      <ShieldCheck className="size-[15px] flex-none text-good" aria-hidden />
      <span>
        <b className="text-good">Spoiler-safe</b> · up to where you are in each show
      </span>
    </div>
  );
}

function Loading() {
  return (
    <div aria-busy className="animate-pulse px-3 pt-5">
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

/** The bar's colour for each kind of joining in (the chart set). */
const GROUP_COLOURS: Record<PointGroup, string> = { play: "#f2804b", watch: "#5089c9", talk: "#a76bb0", here: "#35b5a5" };

/** A row's points by group, in the bar's order. */
const byGroup = (row: RankRow) =>
  POINT_GROUPS.map(({ group }) => ({ group, points: row.byKind.filter((k) => COUCH_POINTS.find((p) => p.kind === k.kind)?.group === group).reduce((n, k) => n + k.points, 0) })).filter((g) => g.points > 0);

function RankList({ rows, me, couchId = null }: { rows: RankRow[]; me: string; couchId?: string | null }) {
  const max = rows[0]?.total ?? 0;
  const groups = POINT_GROUPS.filter(({ group }) => rows.some((row) => byGroup(row).some((g) => g.group === group)));
  return (
    <div className="px-3">
      {rows.map((row) => {
        const mine = row.userId === me;
        return (
          // A row opens that person on the couch: where they are, their games, their record (the drill pass, 2026-11-17).
          <button
            key={row.userId}
            type="button"
            data-rank-row={row.name}
            data-rank={row.rank}
            disabled={!couchId}
            onClick={() => couchId && openCouchSheet({ kind: "person", couchId, userId: row.userId })}
            className={`nd-press flex h-[58px] w-full items-center gap-3 text-left disabled:pointer-events-none ${mine ? "-mx-2 w-[calc(100%+16px)] rounded-[3px] bg-plate px-2 text-plate-foreground" : ""}`}
          >
            <span className={`type-num w-7 text-num ${row.place === 1 || mine ? "" : "text-muted-foreground"}`}>{row.rank}</span>
            <Avatar id={row.userId} name={row.name} size={30} />
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 text-row font-semibold">
                <span className="truncate">{row.name}</span>
                {mine && <span className="type-caption rounded-[2px] bg-plate-foreground px-1.5 py-0.5 text-[10px] text-plate">You</span>}
                {row.move && (
                  <span data-move={row.move} className={`ml-auto ${row.move === "up" ? "text-good" : mine ? "text-plate-muted" : "text-muted-foreground"}`} aria-label={row.move === "up" ? "Up since last week" : "Down since last week"}>
                    {row.move === "up" ? <ArrowUp className="size-3.5" strokeWidth={2.5} aria-hidden /> : <ArrowDown className="size-3.5" strokeWidth={2.5} aria-hidden />}
                  </span>
                )}
              </span>
              <span className="mt-1.5 flex h-1 overflow-hidden rounded-full" style={{ width: `${max ? (row.total / max) * 100 : 0}%` }}>
                {byGroup(row).map((g) => (
                  <i key={g.group} className="block h-full" style={{ width: `${row.total ? (g.points / row.total) * 100 : 0}%`, background: GROUP_COLOURS[g.group] }} />
                ))}
              </span>
            </span>
            <b className="type-num text-num">{row.total}</b>
            {couchId && <ChevronRight className={`size-4 flex-none ${mine ? "text-plate-muted" : "text-muted-foreground"}`} aria-hidden />}
          </button>
        );
      })}
      <div className="mt-3 flex flex-wrap gap-x-3.5 gap-y-1.5 text-xs text-muted-foreground" data-rank-legend>
        {groups.map(({ group, name }) => (
          <span key={group} className="flex items-center gap-1.5">
            <i className="size-2.5 rounded-[2px]" style={{ background: GROUP_COLOURS[group] }} aria-hidden />
            {name}
          </span>
        ))}
      </div>
    </div>
  );
}

/** COUCH_POINTS by what each is worth, most first: How you earn them. */
const TIERS = [...new Set(COUCH_POINTS.map((p) => p.points as number))].map((points) => ({ points, ways: COUCH_POINTS.filter((p) => p.points === points) }));

function HowYouEarn() {
  return (
    <section className="mt-8 px-3" data-how-earn>
      <SectionHead title="How you earn them" aside="Points each" flush />
      {TIERS.map(({ points, ways }) => (
        <div key={points} data-earn={points} className="flex gap-3 border-t border-border py-3">
          <b className="type-num w-8 flex-none text-num-lead leading-none">{points}</b>
          <ul className="min-w-0 flex-1 space-y-1 text-row leading-snug">
            {ways.map((w) => (
              <li key={w.kind}>
                {w.says}
                {"cap" in w && <span className="text-muted-foreground"> · up to {w.cap}</span>}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

/** Couch points (this year, once the couch has a year before it, and all time), your place as the big number; head to head
 *  against each of them from the games. */
function RankingsPage({ hub, me, couchId = null }: { hub: CouchHub | undefined; me: string; couchId?: string | null }) {
  const [picked, setTab] = useState<"year" | "all" | "h2h" | null>(null);
  if (!hub) return <Loading />;
  const r = hub.rankings;
  if (!r) return <Empty icon={Trophy} title="No Couch points yet" line="Everyone earns them by joining in: playing, watching and talking on the couch." />;
  // This year only once the couch has done something before it; till then it opens on all time.
  const tab = picked === "h2h" || picked === "all" || (picked === "year" && r.year) ? picked : r.year ? "year" : "all";
  const rows = (tab === "year" && r.year) || r.all;
  const mine = rows.find((x) => x.userId === me);
  const lead = rows[0];
  const won = r.h2h.reduce((n, h) => n + h.won, 0);
  const lost = r.h2h.reduce((n, h) => n + h.lost, 0);
  const said = standing(rows, me);
  const gap = mine && lead ? lead.total - mine.total : 0;
  const week = mine?.week ? ` +${mine.week} this week.` : "";
  const tabs = [...(r.year ? ([["year", "This year"]] as const) : []), ["all", "All time"], ["h2h", "Head to head"]] as const;
  return (
    <>
      {tab === "h2h" ? (
        <BigHero big={`${won}–${lost}`} label="Head to head" line={r.h2h.length ? "Every game you've both played: how often you finished above each of them." : "Nobody else plays a game with you yet."} />
      ) : mine ? (
        <BigHero
          big={placeWord(mine.rank, mine.place)}
          label={`Couch points${tab === "year" ? " this year" : ""} · of ${rows.length}`}
          line={
            !said || said.startsWith("You lead") || said.startsWith("You're tied")
              ? `${said ?? "You lead the couch"}.${week}`
              : `${gap} back of ${lead.name}.${week || " A move or an episode's GIF gets you going."}`
          }
        />
      ) : (
        <BigHero big="–" label="Couch points" line="You're not on this couch's table." />
      )}
      <div role="tablist" className={`mx-3 mb-1 mt-4 grid gap-1 rounded-[3px] bg-card p-1 ${tabs.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
        {tabs.map(([k, label]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            data-rank-tab={k}
            onClick={() => setTab(k)}
            className={`grid h-9 place-items-center rounded-[2px] text-sm font-semibold ${tab === k ? "bg-foreground text-background" : "text-muted-foreground"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "h2h" ? (
        <div className="px-3">
          {r.h2h.map((h) => (
            <button
              key={h.userId}
              type="button"
              data-h2h={h.name}
              disabled={!couchId}
              onClick={() => couchId && openCouchSheet({ kind: "person", couchId, userId: h.userId })}
              className="nd-press flex h-[58px] w-full items-center gap-3 border-t border-border text-left first:border-t-0 disabled:pointer-events-none"
            >
              <Avatar id={h.userId} name={h.name} size={30} />
              <span className="min-w-0 flex-1">
                <b className="block truncate text-row">{h.name}</b>
                <small className="block text-detail text-muted-foreground">
                  in {h.games} {h.games === 1 ? "game" : "games"}
                  {h.tied ? ` · ${h.tied} level` : ""}
                </small>
              </span>
              <b className={`type-num text-num ${h.won > h.lost ? "text-good" : ""}`}>
                {h.won}–{h.lost}
              </b>
              {couchId && <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />}
            </button>
          ))}
        </div>
      ) : (
        <>
          <p className="mx-3 mb-1 mt-2.5 text-detail leading-snug text-muted-foreground" data-rank-explainer>
            Points for joining in, not for winning.
          </p>
          <RankList rows={rows} me={me} couchId={couchId} />
          <HowYouEarn />
        </>
      )}
    </>
  );
}

// ---------- By the numbers ----------

/** One stat card: a leader's photo, the show, the stat, their name and count. */
function StatCard({
  photo,
  chip,
  stat,
  who,
  line,
  n,
  onClick,
  className = "w-[calc(100%-44px)] flex-none snap-center",
  ...rest
}: {
  photo: ReactNode;
  chip: ReactNode;
  stat: string;
  who: string;
  line: string;
  n?: string;
  onClick?: () => void;
  className?: string;
  "data-accolade"?: string;
  "data-deck-stat"?: string;
}) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      {...(onClick ? { type: "button" as const, onClick } : {})}
      {...rest}
      className={`relative block aspect-[3/3.7] overflow-hidden rounded-[4px] bg-card text-left text-white shadow-[0_14px_34px_rgba(0,0,0,.45)] ${className}`}
    >
      {photo}
      <span className="absolute left-2.5 top-2.5 flex items-center gap-1.5 rounded-[3px] bg-[rgba(16,14,21,.75)] py-1 pl-1 pr-2 text-xs font-bold">{chip}</span>
      <span className="type-caption absolute bottom-[86px] left-0 max-w-[92%] bg-secondary py-[7px] pl-3 pr-[22px] text-row tracking-[0.05em] [clip-path:polygon(0_0,100%_0,calc(100%_-_12px)_100%,0_100%)]">
        {stat}
      </span>
      <span className="absolute inset-x-0 bottom-0 flex min-h-[86px] items-end gap-3 bg-plate px-3.5 py-2.5 text-plate-foreground">
        <span className="min-w-0 flex-1">
          <b className="type-caption block text-[32px] leading-none">
            <FitLine two className="name-gap" sizes={[32, 28, 24, 22]}>{who}</FitLine>
          </b>
          <small className="mt-1 block text-detail text-plate-muted">{line}</small>
        </span>
        {n != null && <span className="type-num text-[64px] leading-[.8]">{n}</span>}
      </span>
    </Tag>
  );
}

function AccoladeCard({ a, className }: { a: Accolade; className?: string }) {
  return (
    <StatCard
      data-accolade={a.key}
      className={className}
      photo={
        <span className="absolute inset-x-0 bottom-[86px] top-0 grid place-items-center bg-[linear-gradient(160deg,var(--secondary),var(--background))] text-muted-foreground">
          <Crown className="size-[88px]" strokeWidth={1.2} aria-hidden />
        </span>
      }
      chip="On the couch"
      stat={a.stat}
      who={a.who}
      line={a.line}
    />
  );
}

/** Two sharing a lead in one 38px square, one over the other's corner, so the row's words stay in line with a lone leader's. `face` draws
 *  one at 25px. */
function Pair<T>({ two, face }: { two: T[]; face: (item: T) => ReactNode }) {
  return (
    <span aria-hidden data-faces={two.length} className="relative block size-[38px] flex-none">
      {two.map((item, i) => (
        <span key={i} className={`absolute ${i ? "bottom-0 right-0 rounded-[3px] shadow-[0_0_0_2px_var(--background)]" : "left-0 top-0"}`}>
          {face(item)}
        </span>
      ))}
    </span>
  );
}

/** Today's couch accolades for the deck: "now and then", so one or two, a different pair each day. */
function todays(accolades: Accolade[]): Accolade[] {
  if (accolades.length <= 2) return accolades;
  const day = Math.floor(Date.now() / 86_400_000);
  return [0, 1].map((i) => accolades[(day + i) % accolades.length]);
}

/** Who's in front on one stat: everyone sharing it, the number, and how a card and a row write it. */
interface Lead {
  key: string;
  name: string;
  who: { first: string; photo: string | null }[];
  n: number;
  said: string;
  /** On a card, where a number has half the width. */
  big: string;
  /** ", through Ep 11": its last nights aren't in. */
  limit?: string;
}
interface Numbers {
  s: HomeShow;
  through: number;
  /** How many could have led: its cast. */
  field: number;
  /** For the deck: one person alone in front, two or more, best first. */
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
        return top.length ? { l: { key, name: stat.name, who: top.map((r) => r.c), n: top[0].n, said: String(top[0].n), big: String(top[0].n) }, next: board[1]?.n ?? 0 } : null;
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
    const lead = (x: Stat, rank: Standing[]): Lead => {
      const [top] = rank;
      return { key: x.key, name: x.label, who: topOf(x, rank), n: top.v, said: numberOf(x, top), big: nightNumber(top.v), limit: upTo(x, { book, ep: "Ep" }) };
    };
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

/** By the numbers: a deck of stat cards (each show's leaders, a couch accolade or two), then every stat by show, each
 *  opening that stat (a show's own page of it, under Castaways), then the couch's accolades. Spoiler-safe: every number is counted up to
 *  where you are in each show (and the accolades from your copy of each game). */
function ByTheNumbers({ shows, couch, accolades }: { shows: HomeShow[]; couch: Couch | null; accolades: Accolade[] | null }) {
  const { numbers, loading: reading } = useNumbers(shows, couch?.id ?? null);
  // The deck: each show's featured stats with one leader alone on two or more (a headline names one person, so never a tie), a
  // show at a time, five at most.
  const decks = numbers.map(({ s, deck, open }) => deck.map((l) => ({ s, l, open })));
  const deck = Array.from({ length: Math.max(0, ...decks.map((x) => x.length)) }, (_, i) => decks.map((x) => x[i]).filter(Boolean))
    .flat()
    .slice(0, 5);
  const couchCards = todays((accolades ?? []).filter((a) => !a.tied));
  const loading = reading || accolades === null;
  const cards: ReactNode[] = deck.map(({ s, l, open }) => (
    <StatCard
      key={`${s.seasonId}-${l.key}`}
      data-deck-stat={`${s.seasonId}:${l.key}`}
      onClick={() => open(l.key)}
      photo={
        l.who[0].photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- cast photos come from anywhere a show's cast was imported from
          <img src={l.who[0].photo} alt="" className="absolute inset-0 size-full object-cover [object-position:center_20%]" />
        ) : (
          <span className="absolute inset-x-0 bottom-[86px] top-0 bg-[linear-gradient(160deg,var(--secondary),var(--background))]" />
        )
      }
      chip={
        <>
          {s.show.artUrl && (
            // eslint-disable-next-line @next/next/no-img-element -- show art from the catalog
            <img src={s.show.artUrl} alt="" className="size-[22px] rounded-[2px] object-cover" />
          )}
          {showLabel(s)}
        </>
      }
      stat={l.name}
      who={l.who[0].first}
      line="See everyone"
      n={l.big}
    />
  ));
  // A couch card third (the mock's deck.splice(2, 0, …)), the other at the end.
  couchCards.forEach((a, i) => cards.splice(i === 0 ? Math.min(2, cards.length) : cards.length, 0, <AccoladeCard key={`couch-${a.key}`} a={a} className="w-[calc(100%-44px)] flex-none snap-center" />));
  return (
    <>
      <SpoilerSafe />
      {/* Drawn once the shows' stats are in: a snapping row keeps to the card it first snapped to, so a card arriving
          ahead of it would open the deck part-way along. */}
      {loading ? (
        <div className="mx-3 mt-3.5 aspect-[3/3.7] w-[calc(100%-44px)] animate-pulse rounded-[4px] bg-card" aria-busy />
      ) : (
        cards.length > 0 && (
          <div className="flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-3 pb-1 pt-3.5 [scrollbar-width:none]" data-stat-deck>
            {cards}
          </div>
        )
      )}
      {!loading && !numbers.length && (
        <p className="mx-3 mt-6 text-sm leading-normal text-muted-foreground">Cast stats fill in as you watch: every number is counted up to the episode you&apos;re on in each show.</p>
      )}
      {numbers.map(({ s, through, field, all, open }) => {
        // Each stat's lead, named only when it says something (leadWorthNaming, the season's cast the field); the rest fold into
        // one line that opens every stat.
        const named = all.filter((l) => leadWorthNaming(l.who.length, l.n, field));
        const unnamed = all.length - named.length;
        return (
          <section key={s.seasonId} className="mt-6 px-3" data-numbers-show={s.seasonId}>
            <SectionHead title={showLabel(s)} aside={`Up to Ep ${through}`} flush />
            {named.map(({ key, name, who, said, limit = "" }) => (
              <button
                key={key}
                type="button"
                data-numbers-row={key}
                data-leaders={who.length}
                onClick={() => open(key)}
                className="flex min-h-[58px] w-full items-center gap-3 border-t border-border text-left"
              >
                {who.length === 1 ? (
                  <Face src={who[0].photo} name={who[0].first} className="size-[38px] flex-none rounded-[3px]" />
                ) : (
                  <Pair two={who} face={(c) => <Face src={c.photo} name={c.first} className="block size-[25px] rounded-[3px]" />} />
                )}
                <span className="min-w-0 flex-1">
                  <b className="block text-row leading-snug">{name}</b>
                  <small className="block text-detail leading-snug text-muted-foreground" data-numbers-who>
                    {who.length === 1 ? `${who[0].first} leads` : `${joinNames(who.map((c) => c.first))} lead`}
                    {limit}
                  </small>
                </span>
                <b className="type-num flex-none text-num [word-spacing:.12em]">{said}</b>
                <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
              </button>
            ))}
            {unnamed > 0 && (
              <button
                type="button"
                data-numbers-more={unnamed}
                onClick={() => open(null)}
                className="flex min-h-12 w-full items-center gap-3 border-t border-border text-left text-detail text-muted-foreground"
              >
                <span className="min-w-0 flex-1">
                  {unnamed} more {unnamed === 1 ? "stat" : "stats"} with no clear lead yet
                </span>
                <span className="font-semibold text-foreground">See all</span>
                <ChevronRight className="-ml-2 size-5 flex-none" aria-hidden />
              </button>
            )}
          </section>
        );
      })}
      {!!accolades?.length && (
        <section className="mt-6 px-3" data-accolades>
          <SectionHead title="On the couch" aside="Who stands out" flush />
          {accolades.map((a) => (
            <div key={a.key} data-accolade-row={a.key} className="flex min-h-[58px] items-center gap-3 border-t border-border">
              {a.tied ? (
                <Pair two={a.tied} face={(p) => <Avatar id={p.userId} name={p.name} size={25} />} />
              ) : a.userId ? (
                <Avatar id={a.userId} name={a.who} size={38} />
              ) : (
                <span className="grid size-[38px] flex-none place-items-center rounded-[3px] bg-secondary text-muted-foreground">
                  <Tv className="size-[18px]" aria-hidden />
                </span>
              )}
              <span className="min-w-0 flex-1">
                <b className="block text-row leading-snug">{a.stat}</b>
                <small className="block text-detail text-muted-foreground">
                  {a.who} · {a.line}
                </small>
              </span>
            </div>
          ))}
        </section>
      )}
    </>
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

const RECORD_ICON: Record<CouchRecord["key"], LucideIcon> = { titles: Crown, ranItBack: Repeat, streak: Shield, average: Zap };

function plaqueLine(p: Plaque, me: string) {
  // A game you play together has nobody over the rest: won or lost by everyone ("undefined won", where it was lost).
  if (p.coop) return p.coop.result === "won" ? "You all won it together" : p.coop.result === "lost" ? "You all lost it together" : "It ended undecided";
  if (!p.winners.length) return "Nobody won it";
  const names = p.winners.map((w) => (w.userId === me ? "You" : w.name));
  if (names.length === 1 && names[0] === "You") return `You won${p.by ? ` by ${p.by}` : ""}`;
  const who = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0];
  return `${who} won${p.by ? ` by ${p.by}` : ""}${names.length > 1 ? " together" : ""}`;
}

/** Your titles as the big number, a plaque per finished game, the couch's records (only once a season has ended). */
function TrophyShelf({ hub, me, couchId }: { hub: CouchHub | undefined; me: string; couchId: string | null }) {
  if (!hub) return <Loading />;
  const t = hub.trophies;
  if (!t) return <Empty icon={Crown} title="Your first trophy goes here" line="Win a season and it stays on the shelf, every season after." />;
  const line = [t.average ? `Average finish ${ordinal(t.average)}.` : null, t.leader ? `${t.leader.who.name} holds the most, with ${t.leader.titles}.` : t.titles ? "You hold the most." : null].filter(Boolean).join(" ");
  return (
    <>
      <BigHero big={t.titles} label={`${t.titles === 1 ? "Title" : "Titles"} · ${t.seasons} ${t.seasons === 1 ? "season" : "seasons"} played`} line={line || "Every season the couch finishes stays here."} />
      <section className="mt-6 px-3">
        {/* Each by its game, the season under it: five of one season's read "Survivor 51" five times. */}
        <SectionHead title="Finished games" flush />
        <div className="grid grid-cols-2 gap-2.5">
          {t.plaques.map((p) => {
            const won = !!p.you && p.you.place === 1;
            return (
              <div
                key={p.leagueId}
                data-plaque={p.label}
                className={`relative flex flex-col gap-[3px] overflow-hidden rounded-[4px] bg-card p-2.5 ${won ? "outline-[1.5px] -outline-offset-[1.5px] outline-accent-2" : ""}`}
              >
                <ShowArt seasonId={p.seasonId} artUrl={p.artUrl} name={p.label} className={`mb-1.5 h-[74px] w-full rounded-[3px] ${won ? "" : "[filter:saturate(.6)_brightness(.8)]"}`} />
                <span className={`type-num text-[40px] leading-[.9] ${won ? "text-accent-2" : ""}`}>{p.you ? placeWord(p.you.rank, p.you.place) : "–"}</span>
                <b className="type-caption text-base">{p.name || p.gameName}</b>
                <span className="text-detail font-semibold">{p.label}</span>
                {/* A game over a span says which (step 6 of docs/PLAN-sports-data.md). */}
                {p.span && (
                  <b data-plaque-span className="text-detail font-semibold">
                    {p.span}
                  </b>
                )}
                <small className="text-detail text-muted-foreground">{plaqueLine(p, me)}</small>
                {p.ranItBack && <span className="type-kicker mt-1 self-start rounded-[2px] bg-secondary px-[7px] py-[3px] ">Ran it back</span>}
              </div>
            );
          })}
        </div>
      </section>
      {hub.again.length > 0 && (
        <section className="mt-6 px-3" data-run-it-back>
          <SectionHead title="Run it back" aside="The same game again" flush />
          {hub.again.map((a) => {
            const p = t.plaques.find((x) => x.leagueId === a.leagueId);
            return (
              <button
                key={a.leagueId}
                type="button"
                data-again={a.seasonId}
                onClick={() => openStartGame({ seasonId: a.seasonId, couchId, again: a.leagueId })}
                className="nd-press flex min-h-[60px] w-full items-center gap-3 border-t border-border text-left"
              >
                <span className="grid size-9 flex-none place-items-center rounded-[3px] bg-card">
                  <RotateCcw className="size-[18px]" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <b className="block text-row">{a.label}</b>
                  <small className="block text-detail text-muted-foreground">{p ? `${p.name || p.gameName} again, after ${p.label}${p.span ? ` · ${p.span}` : ""}` : "The same game again"}</small>
                </span>
                <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
              </button>
            );
          })}
        </section>
      )}
      {t.records.length > 0 && (
        <section className="mt-6 px-3">
          <SectionHead title="Couch records" flush />
          {t.records.map((r) => {
            const Icon = RECORD_ICON[r.key];
            return (
              <div key={r.key} data-record={r.key} className="flex min-h-[58px] items-center gap-3 border-t border-border">
                <span className="grid size-9 flex-none place-items-center rounded-[3px] bg-card">
                  <Icon className="size-[18px]" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <b className="block text-row">{r.title}</b>
                  <small className="block text-detail text-muted-foreground">
                    {r.who.name} · {r.line}
                  </small>
                </span>
                <Avatar id={r.who.userId} name={r.who.name} size={30} />
              </div>
            );
          })}
        </section>
      )}
    </>
  );
}
