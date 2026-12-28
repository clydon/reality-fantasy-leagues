"use client";

import { dayOnly, dayPoint } from "@/lib/game/day-only";
import { useState, type ReactNode } from "react";
import { SIGN_IN } from "@/lib/bot-door";
import { BatteryMedium, BookOpen, Bot, Check, CheckCheck, ChevronRight, DoorOpen, Download, Flag, LayoutGrid, LogIn, LogOut, Play, RotateCcw, Search, Sparkles, Trophy, Tv, User, Users, Zap } from "lucide-react";
import { colourOf } from "@/lib/people";
import { heardLabel } from "@/lib/early-access";
import type { EarlyAccessTally } from "@/lib/server/early-access";
import { NavLink } from "../nav";
import { paths, type DeskKind, type DeskSeasonPage, type DeskShowPage } from "../routes";
import { useMe } from "../session";
import { Avatar } from "../ui/bars";
import { Btn, EmptyState } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { deskSend, useAfterDesk, useDesk, type ComingUp, type DeskSettings, type DeskLine, type CouchRow, type FoundItem, type GameRow, type Inbox, type InboxItem, type PeopleList, type PersonRow, type ReportRow, type ShowRow } from "./data";
import { ImportsPage } from "./imports";
import { LibraryPage } from "./library";
import { NewShowFlow } from "./new-show";
import { CouchPage, FactPage, SeasonPage } from "./pages";
import { ArtPage } from "./art";
import { ShowListRow, ShowPage, ShowsPage, SitesPage } from "./shows";
import { LetInButton, PeoplePage, PersonPage, PersonTags, useDebounced } from "./people";
import { LobbiesPage } from "./lobbies";
import { ReportListRow, ReportPage, ReportsPage } from "./reports";
import { AiPage } from "./ai";
import { WallPage } from "../play/wall";
import { CouchListRow, CouchesPage } from "./couches";
import { GameListRow, GamePage, GamesPage } from "./games";
import { andList } from "./seats";
import { useDeskStay, useRecentlyOpened } from "./trail";
import { agoOf, ChoiceCard, DeskHeader, DeskRow, History, IconLead, ItemRow, Section, Tag, useChangeToast } from "./parts";
import { RulebookPage } from "./rulebook";
import { RulebooksSheet } from "./settings-flag";
import { ViewAsButton } from "./view-as";
import { EpisodePage } from "./episode";
import { BingoPage } from "./bingo";
import { CastPage } from "./cast";
import { CastawayPage, OldCastawayPage } from "./castaway";
import { ResearchPage } from "./research";
import { SetupPage } from "./setup";
import { VisitsPage } from "./visits";

// The admin's desk (docs/PLAN-new-design.md step 6b part 2; the mock's community.js admin), from the profile menu: Inbox
// (only what the community couldn't settle, and what settled on its own this week), Find (one search; each thing has a
// page with Override, Lock and History; with nothing typed, Browse: a list of each kind, docs/PLAN-desk-parity.md step 1)
// and Settings (grouped by the question you have, step 1). Site admins only: anyone else is told so, and every read is
// refused by its own route. People, the library and New show (step 10 part 3) are pages a level down, from Find.

type Tab = "inbox" | "find" | "settings";
type Page = Tab | "library" | "new" | "people" | "reports" | "games" | "couches" | "shows" | "ai" | "wall" | "imports" | "lobbies";

const TAB_NAMES: Record<Tab, string> = { inbox: "Inbox", find: "Find", settings: "Settings" };

export function DeskScreen({ tab, item }: { tab: Page | null; item: { kind: DeskKind; id: string; sub?: DeskSeasonPage; showPage?: DeskShowPage; episode?: number; castaway?: string; visits?: boolean } | null }) {
  const me = useMe();
  useDeskStay();
  if (!me.isSuperAdmin) {
    return (
      <div>
        <DeskHeader title="Admin" back={{ label: "Home", href: paths.home }} badge={false} start />
        <EmptyState title="The desk is for site admins" line="Results settle by the couches. Anything that needs an admin comes here." />
      </div>
    );
  }
  if (item?.episode) return <EpisodePage id={item.id} n={item.episode} />;
  if (item?.castaway) return <CastawayPage seasonId={item.id} id={item.castaway} />;
  if (item?.sub === "setup") return <SetupPage id={item.id} />;
  if (item?.sub === "research") return <ResearchPage id={item.id} />;
  if (item?.sub === "bingo") return <BingoPage id={item.id} />;
  if (item?.sub === "cast") return <CastPage id={item.id} />;
  if (item?.showPage === "sites") return <SitesPage id={item.id} />;
  if (item?.showPage === "art") return <ArtPage id={item.id} />;
  if (item?.visits) return <VisitsPage id={item.id} />;
  if (item) {
    const page = { fact: FactPage, season: SeasonPage, castaway: OldCastawayPage, couch: CouchPage, person: PersonPage, show: ShowPage, rulebook: RulebookPage, report: ReportPage, game: GamePage }[item.kind];
    const Page = page;
    return <Page id={item.id} />;
  }
  if (tab === "library") return <LibraryPage />;
  if (tab === "people") return <PeoplePage />;
  if (tab === "reports") return <ReportsPage />;
  if (tab === "games") return <GamesPage />;
  if (tab === "couches") return <CouchesPage />;
  if (tab === "shows") return <ShowsPage />;
  if (tab === "ai") return <AiPage />;
  if (tab === "wall") return <WallPage />;
  if (tab === "imports") return <ImportsPage />;
  if (tab === "lobbies") return <LobbiesPage />;
  if (tab === "new") return <NewShowFlow />;
  return <DeskTabs tab={tab ?? "inbox"} />;
}

function DeskTabs({ tab }: { tab: Tab }) {
  const inbox = useDesk<Inbox>("/inbox");
  const n = inbox.data?.items.length ?? 0;
  const tabs: [Tab, string, string][] = [
    ["inbox", "Inbox", paths.desk()],
    ["find", "Find", paths.desk("find")],
    ["settings", "Settings", paths.desk("settings")],
  ];
  return (
    <div className="pb-16">
      <DeskHeader title="Admin" back={{ label: "Home", href: paths.home }} name={TAB_NAMES[tab]} start aside={<ViewAsButton />} />
      <nav className="mx-4 mt-3 grid grid-cols-3 gap-2" aria-label="The desk">
        {tabs.map(([k, label, href]) => (
          <NavLink
            key={k}
            href={href}
            replace
            data-desk-tab={k}
            aria-current={k === tab ? "page" : undefined}
            className={`nd-press flex h-12 items-center justify-center gap-2 rounded-[3px] text-body font-bold ${k === tab ? "bg-foreground text-background" : "bg-card text-muted-foreground"}`}
          >
            {label}
            {k === "inbox" && n > 0 && <i className="grid size-6 place-items-center rounded-full bg-live text-[12px] not-italic text-live-foreground">{n}</i>}
          </NavLink>
        ))}
      </nav>
      {tab === "inbox" && <InboxTab data={inbox.data} loading={inbox.isLoading} />}
      {tab === "find" && <FindTab />}
      {tab === "settings" && <SettingsTab />}
    </div>
  );
}

// Each kind's tag (the mock's desk-inbox.js): yellow only where the couches couldn't settle a result.
const TAGS: Record<InboxItem["kind"], [string, "must" | "quiet"]> = {
  lobbies: ["Lobbies", "quiet"],
  split: ["Still split", "must"],
  stale: ["Still split", "must"],
  phase: ["Confirm", "must"],
  change: ["New?", "must"],
  stranded: ["Couch", "quiet"],
  schedule: ["Schedule", "quiet"],
  usual: ["Research", "quiet"],
  cast: ["Cast", "quiet"],
  people: ["People", "quiet"],
  report: ["Report", "quiet"],
  suggestion: ["Fix", "quiet"],
  made: ["Rulebook", "quiet"],
  show: ["Show", "quiet"],
  catchup: ["Scores", "must"],
  sports: ["Scores", "must"],
  library: ["Import", "quiet"],
};

/**
 * One thing that needs you (the mock's .adm-item.dk-ii): its kind's tag, what it is, a line, and the faces it's about. One
 * with an Add (a usual run a season's own schedule hasn't) adds it in one tap, with the toast's Undo, beside the link.
 */
function InboxRow({ item }: { item: InboxItem }) {
  const [tag, tone] = TAGS[item.kind] ?? [item.kind, "quiet"];
  if (item.add) return <InboxAddRow item={item} add={item.add} tag={tag} tone={tone} />;
  return (
    <NavLink href={item.href} data-desk-item={item.kind} className="nd-press flex min-h-[74px] items-center gap-3 border-t border-border py-2.5 last:border-b">
      <Tag tone={tone} className="min-w-[78px]">
        {tag}
      </Tag>
      <span className="min-w-0 flex-1">
        <b className="block text-row font-semibold leading-snug">{item.title}</b>
        <small className="mt-0.5 block text-detail leading-snug text-muted-foreground">
          {item.line}
          {item.at ? ` · ${agoOf(item.at)}` : ""}
        </small>
      </span>
      {item.faces && item.faces.length > 0 && (
        <span className="flex flex-none" aria-hidden>
          {item.faces.map((f, i) => (
            <span key={f.id} className={`rounded-[3px] shadow-[0_0_0_2px_var(--background)] ${i ? "-ml-1.5" : ""}`}>
              <Avatar id={f.id} name={f.name} size={26} colour={colourOf(f.id, f.colour)} />
            </span>
          ))}
        </span>
      )}
      <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
    </NavLink>
  );
}

function InboxAddRow({ item, add, tag, tone }: { item: InboxItem; add: NonNullable<InboxItem["add"]>; tag: string; tone: "must" | "quiet" }) {
  const changed = useChangeToast();
  const after = useAfterDesk();
  const [busy, setBusy] = useState(false);
  return (
    <div data-desk-item={item.kind} className="flex min-h-[74px] items-center gap-3 border-t border-border py-2.5 last:border-b">
      <NavLink href={item.href} className="nd-press flex min-w-0 flex-1 items-center gap-3">
        <Tag tone={tone} className="min-w-[78px]">
          {tag}
        </Tag>
        <span className="min-w-0 flex-1">
          <b className="block text-row font-semibold leading-snug">{item.title}</b>
          <small className="mt-0.5 block text-detail leading-snug text-muted-foreground">{item.line}</small>
        </span>
      </NavLink>
      <Btn
        data-inbox-add={`${add.seasonId}:${add.kind}`}
        className="h-11 flex-none px-4"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            const out = await deskSend<{ changeId: string | null; text: string }>(`/seasons/${add.seasonId}/research`, { addUsual: add.kind });
            await after();
            changed(out.text, out.changeId);
          } catch (e) {
            toast.quiet((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        Add
      </Btn>
    </div>
  );
}

const WEEK_SHOWN = 5;

const TIME = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });

/** "Tonight", "Today", else "Thu"; "8:05" and "PM": an airing in the phone's own time. */
function whenOf(iso: string, now = new Date()) {
  const d = new Date(dayPoint(Date.parse(iso)));
  const today = d.toDateString() === now.toDateString();
  if (dayOnly(d.getTime())) return { day: today ? "Today" : d.toLocaleDateString("en-US", { weekday: "short" }), hm: "Any", ap: "time", today };
  // The parts, not a split on a space: some engines put a narrow no-break space before PM.
  const parts = TIME.formatToParts(d);
  const hm = parts.filter((p) => (p.type !== "dayPeriod" && p.type !== "literal") || p.value === ":").map((p) => p.value).join("");
  const ap = parts.find((p) => p.type === "dayPeriod")?.value ?? "";
  return { day: today ? (d.getHours() >= 17 ? "Tonight" : "Today") : d.toLocaleDateString("en-US", { weekday: "short" }), hm, ap, today };
}

const HOW_ICON: Record<ComingUp["how"], typeof Zap> = { auto: Zap, espn: Check, talk: Users, couch: Users, admin: Check };

/** One episode this week (the mock's .dk-run): day and time, the season, the episode, how its results come in. */
function WeekRow({ c }: { c: ComingUp }) {
  const w = whenOf(c.airAt);
  const Icon = HOW_ICON[c.how];
  return (
    <NavLink href={paths.deskItem("season", c.seasonId)} data-week-row={c.season} className="nd-press flex min-h-[72px] items-center gap-3 border-b border-border py-2.5">
      <span className={`flex w-[58px] flex-none flex-col gap-[3px] ${w.today ? "pl-2 shadow-[inset_2px_0_0_var(--foreground)]" : ""}`}>
        <small className={`type-caption text-[12px] tracking-[0.06em] ${w.today ? "text-foreground" : "text-muted-foreground"}`}>{w.day}</small>
        <b className="type-num whitespace-nowrap text-num leading-none">
          {w.hm}
          <i className="ml-0.5 text-badge font-bold not-italic text-muted-foreground">{w.ap}</i>
        </b>
      </span>
      <span className="min-w-0 flex-1">
        <b className="block text-row font-semibold leading-snug">{c.season}</b>
        <small className="mt-px block text-detail text-muted-foreground">{c.title ?? `Episode ${c.episode}`}</small>
        <em data-week-how={c.how} className="mt-1 flex items-center gap-1.5 text-detail not-italic text-muted-foreground">
          <Icon className="size-3.5 flex-none" aria-hidden />
          {c.line}
        </em>
      </span>
      <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
    </NavLink>
  );
}

/**
 * The Inbox (the mock's desk-inbox.js): Needs you, one list most urgent first, each opening the page that deals with it;
 * Coming up, the week as a rundown; and what settled on its own this week.
 */
function InboxTab({ data, loading }: { data: Inbox | undefined; loading: boolean }) {
  const [allWeek, setAllWeek] = useState(false);
  if (loading || !data) return <div aria-busy className="mx-4 mt-6 h-64 animate-pulse rounded-[4px] bg-card" />;
  const week = allWeek ? data.coming : data.coming.slice(0, WEEK_SHOWN);
  const none = data.unscheduled;
  return (
    <>
      <Section title="Needs you" aside={data.items.length || "Nothing"}>
        {data.items.length ? (
          <div data-inbox>
            {data.items.map((i, k) => (
              <InboxRow key={`${i.href}-${k}`} item={i} />
            ))}
          </div>
        ) : (
          <div data-inbox-empty className="flex flex-col items-center rounded-[4px] bg-card px-4 py-8 text-center">
            <Check className="size-8 text-good" strokeWidth={2.6} aria-hidden />
            <b className="type-caption mt-2 text-[22px]">Nothing needs you</b>
            <small className="text-detail text-muted-foreground">The couches are handling it.</small>
          </div>
        )}
      </Section>
      <Section title="Coming up" aside="This week">
        {data.coming.length ? (
          <div data-coming className="border-t border-border">
            {week.map((c) => (
              <WeekRow key={`${c.seasonId}-${c.episode}`} c={c} />
            ))}
          </div>
        ) : (
          <p data-coming-none className="rounded-[4px] bg-card p-3.5 text-detail text-muted-foreground">Nothing airs this week.</p>
        )}
        {!allWeek && data.coming.length > WEEK_SHOWN && (
          <button type="button" data-week-all onClick={() => setAllWeek(true)} className="mt-1 inline-flex min-h-11 items-center text-row font-bold underline decoration-input underline-offset-[3px]">
            All {data.coming.length} this week
          </button>
        )}
        {none.length > 0 && (
          <p data-coming-unscheduled className="mt-2.5 text-detail leading-snug text-muted-foreground">
            {andList(none)} {none.length > 1 ? "have" : "has"} no schedule, so {none.length > 1 ? "they aren't" : "it isn't"} here.
          </p>
        )}
      </Section>
      <Section title="This week, on its own">
        <div className="grid grid-cols-2 gap-2.5" data-week>
          {(
            [
              [data.week.researched, "episodes researched"],
              [data.week.confirmed, "confirmed by 2+ sources"],
              [data.week.settled, "questions settled without you"],
              [data.week.rulings, "house rulings kept"],
            ] as const
          ).map(([n, l]) => (
            <div key={l} className="rounded-[4px] bg-card p-3.5">
              <b className="type-num block text-[34px] leading-none">{n}</b>
              <small className="mt-1.5 block text-detail leading-snug text-muted-foreground">{l}</small>
            </div>
          ))}
        </div>
        <p className="mt-3 text-detail leading-relaxed text-muted-foreground">Results settle on their own: when answers disagree, our bot looks again and what most answers say stands. Only what it can&apos;t settle comes here.</p>
      </Section>
    </>
  );
}

// ---------- Find ----------

const ICONS: Record<FoundItem["kind"], string> = { show: "Show", season: "Season", castaway: "Cast", couch: "Couch", person: "Person", rulebook: "Rulebook", fact: "Fact" };

interface Found {
  found: FoundItem[];
  /** With nothing typed: Browse's lines. */
  browse?: {
    people: { all: number; waiting: number };
    library: { templates: number; inUse: number; unchecked: number };
    reports: { open: number; done: number };
    games: { playing: number; deleted: number };
    couches: { all: number; nobody: number; deleted: number };
    shows: { all: number; airing: number; byName: number };
  };
  /** With a search: the first few people who match, and how many do; the same for games (a join code too) and reports. */
  people?: { people: PersonRow[]; total: number };
  reports?: { reports: ReportRow[]; total: number };
  games?: { games: GameRow[]; total: number; code: string | null };
  couches?: { couches: CouchRow[]; total: number };
  shows?: { shows: ShowRow[]; total: number };
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
/** What's worth knowing on a Browse line, in bold (the mock's .dk-wn). */
const Worth = ({ children }: { children: ReactNode }) => <b className="font-bold text-foreground">{children}</b>;

/** A list's small heading inside a section (the mock's .dk-sub). */
function SubHead({ title, aside }: { title: string; aside?: ReactNode }) {
  return (
    <div className="mb-2 mt-5 flex items-baseline justify-between gap-3 first:mt-3.5">
      <h2 className="type-caption text-[17px] tracking-[0.04em] text-muted-foreground">{title}</h2>
      {aside != null && <span className="text-detail text-muted-foreground">{aside}</span>}
    </div>
  );
}

/**
 * Find (the mock's desk.js dkBrowse and admFindList): one search. With nothing typed, Browse: a row for each kind with
 * its own list (People, Couches, Games, Shows: part 7a, the library and Reports), then what you opened lately. With a
 * search: the first three people who match, and All N in People, searched; then each kind's three and All N; then
 * everything else it finds.
 */
function FindTab() {
  const [q, setQ] = useState("");
  const term = useDebounced(q.trim(), 200);
  const found = useDesk<Found>(`/find?q=${encodeURIComponent(term)}`);
  const recent = useRecentlyOpened();
  const b = found.data?.browse;
  const people = found.data?.people;
  const reports = found.data?.reports;
  const games = found.data?.games;
  const couches = found.data?.couches;
  const shows = found.data?.shows;
  return (
    <Section>
      <label className="flex h-12 items-center gap-2 rounded-[3px] bg-card px-3 outline-1 -outline-offset-1 outline-input focus-within:outline-2 focus-within:outline-chyron">
        <Search className="size-5 flex-none text-muted-foreground" aria-hidden />
        <input data-find type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="A show, season, castaway, couch or person" aria-label="Find anything" autoComplete="off" className="h-full min-w-0 flex-1 bg-transparent text-base outline-none" />
      </label>
      <p className="mb-1 mt-2 text-detail leading-snug text-muted-foreground">Everything can be changed from its page. Changes show their reach before you save, and every one is in its history.</p>
      {q.trim() === "" ? (
        <>
          <SubHead title="Browse" />
          <div data-browse>
            <DeskRow
              href={paths.deskPeople()}
              data="browse-people"
              lead={<IconLead icon={User} />}
              title="People"
              line={b ? <>{plural(b.people.all, "account", "accounts")}{b.people.waiting ? <> · <Worth>{b.people.waiting} waiting to get in</Worth></> : null}</> : " "}
            />
            <DeskRow
              href={paths.deskCouches()}
              data="browse-couches"
              lead={<IconLead icon={Users} />}
              title="Couches"
              line={
                b ? (
                  <>
                    {plural(b.couches.all, "couch", "couches")}
                    {b.couches.nobody ? <> · <Worth>{b.couches.nobody} nobody runs</Worth></> : null}
                    {b.couches.deleted ? <> · <Worth>{b.couches.deleted} deleted, restorable</Worth></> : null}
                  </>
                ) : (
                  " "
                )
              }
            />
            <DeskRow
              href={paths.deskGames()}
              data="browse-games"
              lead={<IconLead icon={Trophy} />}
              title="Games"
              line={b ? <>{b.games.playing} playing{b.games.deleted ? <> · <Worth>{b.games.deleted} deleted, restorable</Worth></> : null}</> : " "}
            />
            <DeskRow
              href={paths.deskShows()}
              data="browse-shows"
              lead={<IconLead icon={Tv} />}
              title="Shows"
              line={b ? <>{plural(b.shows.all, "show", "shows")} · {b.shows.airing} airing{b.shows.byName ? <> · <Worth>{b.shows.byName} added by name</Worth></> : null}</> : " "}
            />
            <NavLink href={paths.desk("library")} data-desk-library-link className="nd-press flex min-h-[62px] w-full items-center gap-3 border-t border-border py-2.5 text-left">
              <IconLead icon={BookOpen} />
              <span className="min-w-0 flex-1">
                <b className="block text-row font-semibold leading-snug">Library</b>
                <small className="mt-0.5 block text-detail leading-snug text-muted-foreground">
                  {b ? (
                    <>
                      {plural(b.library.templates, "starting point", "starting points")} · {b.library.inUse} in use
                      {b.library.unchecked ? <> · <Worth>{b.library.unchecked} nobody&apos;s checked</Worth></> : null}
                    </>
                  ) : (
                    " "
                  )}
                </small>
              </span>
            </NavLink>
            <DeskRow
              href={paths.deskReports()}
              data="browse-reports"
              lead={<IconLead icon={Flag} />}
              title="Reports"
              line={b ? <>{b.reports.open ? <Worth>{b.reports.open} open</Worth> : "None open"} · {b.reports.done} done</> : " "}
            />
            <DeskRow href={paths.deskLobbies()} data="browse-lobbies" lead={<IconLead icon={DoorOpen} />} title="Public lobbies" line="On or off, who’s in one now, and anybody silenced" />
            <DeskRow href={paths.deskImports()} data="browse-imports" lead={<IconLead icon={Download} />} title="Imported shows" line="What was brought in whole, what’s coming, and when it’s time for more" />
            <DeskRow href={paths.deskAi()} data="browse-ai" lead={<IconLead icon={Sparkles} />} title="AI use" line="What our AI asks cost, by show and season" />
            <DeskRow href={paths.deskWall()} data="browse-wall" lead={<IconLead icon={LayoutGrid} />} title="The wall" line="Every kind of game, playing on a show you watch" />
          </div>
          <p className="mt-2.5 text-detail leading-snug text-muted-foreground">Seasons, episodes, castaways and results are inside their show. The search finds them all.</p>
          {recent.length > 0 && (
            <>
              <SubHead title="Recently opened" />
              <div data-recent>
                {recent.map((r) => (
                  <ItemRow key={r.href} data="recent" href={r.href} tag={r.kind} title={r.label} />
                ))}
              </div>
            </>
          )}
        </>
      ) : (
        <div data-found className="mt-2">
          {/* While typing pauses, nothing: the empty search's rows aren't what you're looking for. */}
          {term !== "" && (
            <>
              {people?.people.map((p) => (
                <NavLink key={p.id} href={paths.deskItem("person", p.id)} data-desk-item="person" className="nd-press flex min-h-[64px] items-center gap-3 border-t border-border py-2.5 first:border-t-0">
                  <Avatar id={p.id} name={p.name} size={40} colour={colourOf(p.id, p.colour)} />
                  <span className="min-w-0 flex-1">
                    <b className="block text-row font-semibold leading-snug">
                      {p.name}
                      <PersonTags p={p} />
                    </b>
                    <small className="mt-0.5 block truncate text-detail leading-snug text-muted-foreground">Person · {p.email ?? "no email"}</small>
                  </span>
                </NavLink>
              ))}
              {people && people.total > people.people.length && (
                <NavLink href={paths.deskPeople({ q: term })} data-find-all-people className="flex min-h-12 items-center border-t border-border text-body-small font-bold underline decoration-input underline-offset-[3px]">
                  All {people.total} people matching &ldquo;{term}&rdquo;
                </NavLink>
              )}
              {couches?.couches.map((c) => (
                <CouchListRow key={c.id} c={c} found />
              ))}
              {couches && couches.total > couches.couches.length && (
                <NavLink href={paths.deskCouches({ q: term })} data-find-all-couches className="flex min-h-12 items-center border-t border-border text-body-small font-bold underline decoration-input underline-offset-[3px]">
                  All {couches.total} couches matching &ldquo;{term}&rdquo;
                </NavLink>
              )}
              {games?.games.map((g) => (
                <GameListRow key={g.id} g={g} found code={games.code} />
              ))}
              {games && games.total > games.games.length && (
                <NavLink href={paths.deskGames({ q: term })} data-find-all-games className="flex min-h-12 items-center border-t border-border text-body-small font-bold underline decoration-input underline-offset-[3px]">
                  All {games.total} games matching &ldquo;{term}&rdquo;
                </NavLink>
              )}
              {shows?.shows.map((x) => (
                <ShowListRow key={x.id} x={x} found />
              ))}
              {shows && shows.total > shows.shows.length && (
                <NavLink href={paths.deskShows({ q: term })} data-find-all-shows className="flex min-h-12 items-center border-t border-border text-body-small font-bold underline decoration-input underline-offset-[3px]">
                  All {shows.total} shows matching &ldquo;{term}&rdquo;
                </NavLink>
              )}
              {(found.data?.found ?? []).map((f, i) => (
                <ItemRow key={`${f.href}-${i}`} data={f.kind} href={f.href} tag={ICONS[f.kind]} title={f.title} line={f.line} />
              ))}
              {reports?.reports.map((r) => (
                <ReportListRow key={r.id} r={r} found />
              ))}
              {reports && reports.total > reports.reports.length && (
                <NavLink href={paths.deskReports({ q: term })} data-find-all-reports className="flex min-h-12 items-center border-t border-border text-body-small font-bold underline decoration-input underline-offset-[3px]">
                  All {reports.total} reports matching &ldquo;{term}&rdquo;
                </NavLink>
              )}
              {found.data && !found.data.found.length && !people?.total && !reports?.total && !games?.total && !couches?.total && !shows?.total && <p className="mt-3 text-detail text-muted-foreground">Nothing matches.</p>}
            </>
          )}
        </div>
      )}
    </Section>
  );
}

// ---------- Settings ----------

/** Who gets in (src/lib/signups.ts): the desk's three ways, each with what it means. */
const SIGNUPS = [
  ["approve", "You let each one in", "Every new account waits until a site admin lets it in, invited or not. Early access as it was."],
  ["invites", "Invites let people in", "Someone who joins a couch with its code gets in straight away. Anyone else waits for you."],
  ["open", "Anyone gets in", "Every new account plays straight away. You hear of each one, by email and on your phone."],
] as const;

type SheetKey = "signups" | "previews" | "confirm" | "tiebreak" | "couches" | "autopilot" | "ai" | "rulebooks" | "history";

/** Game previews (docs/PLAN-preview-release.md, decision 3; docs/design-round/preview-flow-spec.md §7): who they're open to, each
 *  with what it means. No recommended one: it depends on where the release is (site admins first, then everyone). */
const PREVIEWS = [
  ["off", "Off", "Nobody sees Try it. Previews already open run out on their own within a day."],
  ["admins", "Site admins only", "Try real seasons and games before anyone else spends the month."],
  ["everyone", "Everyone", "A weekly share of the month's budget each (3 to 20), fixed when their week starts, while it lasts."],
] as const;

/** This month's previews against the service's budget (step 18): one bar and one line, in previews and a share of the budget, and
 *  when the month starts again (85% on the 25th isn't 85% on the 5th). */
function PreviewMonthBar({ month }: { month: DeskSettings["previews"]["month"] }) {
  const next = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const head = (
    <div className="mb-3 flex items-baseline justify-between gap-3 border-b border-border pb-2">
      <h3 className="type-caption text-[19px] text-muted-foreground">This month</h3>
      <span className="text-detail text-muted-foreground">Starts again {next}</span>
    </div>
  );
  if (!month)
    return (
      <div data-previews-month="none" className="mt-5">
        {head}
        <p className="type-body text-muted-foreground">The preview service isn&apos;t answering, so this month&apos;s count can&apos;t be read.</p>
      </div>
    );
  const share = month.budgetMs ? month.cpuMs / month.budgetMs : 0, pct = Math.min(100, Math.round(share * 100));
  return (
    <div data-previews-month={share >= 1 ? "full" : share >= 0.8 ? "high" : "ok"} className="mt-5">
      {head}
      {/* A gauge, not a control: square ends, and at least a sliver once anything's spent (never a round dot like a handle). */}
      <span className="block h-2 overflow-hidden rounded-[1px] bg-background" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="This month's preview budget used">
        <span className={`block h-full ${share >= 0.8 ? "bg-chyron" : "bg-foreground"}`} style={{ width: month.previews ? `max(6px, ${pct}%)` : 0 }} />
      </span>
      <p className="mt-2 type-body ">
        {share >= 1 ? (
          <>Full: new previews wait for {next} · {plural(month.previews, "preview", "previews")}</>
        ) : (
          <>
            <Worth>{plural(month.previews, "preview", "previews")}</Worth> · {pct}% of the budget
          </>
        )}
      </p>
    </div>
  );
}

/** Which AI our bot asks (part 7c; ask-bot.ts BOT_PROVIDERS): each with what it means; Gemini shown, not a choice. */
const BOT_AIS = [
  ["chatgpt", "ChatGPT, signed in", "Our bot's own account on its computer. A full episode takes it about 2½ to 4 minutes."],
  ["claude", "Claude", "Through the Claude Code CLI on the bot's computer, on its plan."],
] as const;
/** "Thu, Dec 31 at 8:02 PM". */
const dayAndHour = (iso: string) => ((d) => `${d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })} at ${d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`)(new Date(iso));
/** What its backup's month is at, what the last of it is for (server/bot-month.ts), and when it starts again. */
const leftLine = (b: NonNullable<DeskSettings["botLeft"]>) => {
  const on = b.resetsAt ? dayAndHour(b.resetsAt) : null;
  if (!b.backup) return `Not in use just now.${on ? ` It starts again ${on}.` : ""}`;
  if (b.used >= 100) return `None’s left${on ? ` till ${on}` : ""}. What’s asked for waits till then.`;
  return b.saving
    ? `The rest is for people who are waiting: a tap, a show somebody’s just added, last night’s results. Everything else waits${on ? ` till ${on}` : ""}.`
    : `${on ? `Starts again ${on}. ` : ""}At ${b.from}%, the rest is kept for people who are waiting.`;
};
const AI_LINE: Record<DeskSettings["botAi"], string> = { chatgpt: "ChatGPT, signed in · free to us", claude: "Claude, through its CLI · free to us" };

/** A section of Settings: its question, then its rows (the mock's desk-pages.js dkSetSec). */
function SetSection({ title, line, children }: { title: string; line: string; children: ReactNode }) {
  return (
    <Section title={title}>
      <p className="-mt-1 mb-2 text-detail leading-snug text-muted-foreground">{line}</p>
      <div className="border-b border-border">{children}</div>
    </Section>
  );
}

const WAITING_SHOWN = 25;

/** Who gets in's Waiting (the mock's dkWhoSheet): each with Let in, newest first; past 25, the rest in People. */
function WaitingList({ open, onClose }: { open: boolean; onClose: () => void }) {
  const q = useDesk<PeopleList>(open ? `/people?f=waiting&sort=new&limit=${WAITING_SHOWN}&counts=0` : null);
  if (!q.data) return open ? <div aria-busy className="mt-4 h-24 animate-pulse rounded-[4px] bg-background" /> : null;
  const { people, total } = q.data;
  return (
    <div data-signups-waiting className="mt-4">
      <div className="mb-1 flex items-baseline justify-between gap-3 border-b border-border pb-2">
        <h3 className="type-caption text-[20px] text-muted-foreground">Waiting</h3>
        <span className="text-detail text-muted-foreground">{total || ""}</span>
      </div>
      {people.length ? (
        people.map((p) => (
          <div key={p.id} data-waiting-row={p.name} className="flex items-center gap-2.5 border-b border-border">
            <NavLink href={paths.deskItem("person", p.id)} onClick={onClose} className="nd-press flex min-h-[62px] min-w-0 flex-1 items-center gap-3 py-2">
              <Avatar id={p.id} name={p.name} size={36} colour={colourOf(p.id, p.colour)} />
              <span className="min-w-0 flex-1">
                <b className="block truncate text-row font-semibold">{p.name}</b>
                {p.asked && (
                  <small data-waiting-asked className="block text-body-small leading-snug [overflow-wrap:anywhere]">
                    {p.asked.shows.join(", ")}
                  </small>
                )}
                <small className="block truncate text-detail text-muted-foreground">
                  {p.asked ? <>{heardLabel(p.asked.heard, p.asked.heardOther)} · </> : null}Signed up {agoOf(p.joinedAt)}
                </small>
              </span>
            </NavLink>
            <LetInButton p={p} />
          </div>
        ))
      ) : (
        <p className="py-3 text-detail text-muted-foreground">Nobody&apos;s waiting.</p>
      )}
      {total > people.length && (
        <NavLink href={paths.deskPeople({ f: "waiting" })} data-signups-all onClick={onClose} className="mt-1 inline-flex min-h-11 items-center text-body-small font-bold underline decoration-input underline-offset-[3px]">
          All {total} waiting, in People
        </NavLink>
      )}
    </div>
  );
}

const ASKED_SHOWN = 10;

/**
 * Who gets in's tally of early access's answers (early-access.ts): the shows people would make a game of, most asked first,
 * and where they heard about us, each a bar on one scale (the most asked fills it); a show says how many of them are in already.
 */
function AskedTally({ open }: { open: boolean }) {
  const q = useDesk<EarlyAccessTally>(open ? "/people/asked" : null);
  const [all, setAll] = useState(false);
  if (!q.data || !q.data.answered) return null;
  const { shows, heard, answered } = q.data;
  const shown = all ? shows : shows.slice(0, ASKED_SHOWN);
  return (
    <div data-asked-tally className="mt-6">
      <div className="mb-1 flex items-baseline justify-between gap-3 border-b border-border pb-2">
        <h3 className="type-caption text-[20px] text-muted-foreground">They&rsquo;d make a game of</h3>
        <span className="text-detail text-muted-foreground">{plural(answered, "answer", "answers")}</span>
      </div>
      {shown.map((s) => (
        <TallyRow key={s.name} data={s.name} name={s.name} n={s.n} of={shows[0].n} note={s.n > s.waiting ? `${s.n - s.waiting} let in` : null} />
      ))}
      {shows.length > shown.length && (
        <button type="button" data-asked-all onClick={() => setAll(true)} className="mt-1 inline-flex min-h-11 items-center text-body-small font-bold underline decoration-input underline-offset-[3px]">
          {plural(shows.length - shown.length, "more show", "more shows")}
        </button>
      )}
      <div className="mt-5 mb-1 flex items-baseline justify-between gap-3 border-b border-border pb-2">
        <h3 className="type-caption text-[20px] text-muted-foreground">Heard about us</h3>
      </div>
      {heard.map((h) => (
        <TallyRow key={h.key} data={h.key} name={h.label} n={h.n} of={heard[0].n} note={null} />
      ))}
    </div>
  );
}

/** A tally's row: the name, its count, and a bar on the tally's scale. */
function TallyRow({ data, name, n, of, note }: { data: string; name: string; n: number; of: number; note: string | null }) {
  return (
    <div data-tally-row={data} className="border-b border-border py-2.5">
      <div className="flex items-baseline gap-3">
        <span className="min-w-0 flex-1 text-row font-semibold leading-snug [overflow-wrap:anywhere]">{name}</span>
        {note && <span className="text-detail text-muted-foreground">{note}</span>}
        <b className="type-num w-7 text-right text-num-row">{n}</b>
      </div>
      <div className="mt-1.5 h-1.5 rounded-full bg-secondary" aria-hidden>
        <div className="h-full rounded-full bg-foreground/70" style={{ width: `${Math.max(4, (n / of) * 100)}%` }} />
      </div>
    </div>
  );
}

function ResetLink({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" data-reset-recommended onClick={onClick} className="mt-2 inline-flex min-h-11 items-center text-body-small font-bold underline decoration-input underline-offset-[3px]">
      Reset to recommended
    </button>
  );
}

/**
 * Settings (the mock's desk-pages.js admSettings), grouped by the question you have: People (who gets in), Results (how a
 * result becomes everyone's), Our bot (Autopilot; which AI it asks, part 7c), Rulebooks (which rules games play by: a season
 * at a time, or every season at once after a check, part 7c's settings-flag.tsx), Changes (Settings history) and Not on the
 * desk yet. Each row says its value, with a dot when it's off its recommended setting; its sheet has Reset to recommended;
 * each change is a toast with Undo and a line in Settings history. What's New waits for its drafts' mock (decision 8).
 */
function SettingsTab() {
  const q = useDesk<{ settings: DeskSettings; history: DeskLine[] }>("/settings");
  const after = useAfterDesk();
  const [sheet, setSheet] = useState<SheetKey | null>(null);
  if (!q.data) return <div aria-busy className="mx-4 mt-6 h-64 animate-pulse rounded-[4px] bg-card" />;
  const s = q.data.settings;
  const history = q.data.history;
  const close = () => setSheet(null);
  const put = async (body: Record<string, unknown>, done: string) => {
    try {
      const out = await deskSend<{ changeIds: string[] }>("/settings", body, "PUT");
      await after();
      setSheet(null);
      // Undo takes back every change the save made, the last first.
      const ids = [...(out.changeIds ?? [])].reverse();
      toast(
        done,
        ids.length
          ? {
              undo: async () => {
                try {
                  for (const id of ids) await deskSend(`/changes/${id}/undo`, {});
                  await after();
                  toast("Undone");
                } catch (e) {
                  toast.quiet((e as Error).message);
                }
              },
            }
          : {}
      );
    } catch (e) {
      toast.quiet((e as Error).message);
    }
  };
  const mode = SIGNUPS.find(([m]) => m === s.signups.mode);
  const pv = s.previews, pvShare = pv.month && pv.month.budgetMs ? pv.month.cpuMs / pv.month.budgetMs : 0;
  const disputed = (on: boolean) => (on ? "Our bot looks again an hour later" : "It waits for you");
  const fill = (anyone: boolean) => (anyone ? "Anyone on the couch" : "Only people who run games");
  const rb = s.rulebooks;
  return (
    <>
      <SetSection title="People" line="When someone makes an account, who's waiting, and who can preview a game.">
        <DeskRow
          data="signups"
          onClick={() => setSheet("signups")}
          lead={<IconLead icon={User} />}
          title="Who gets in"
          dot={s.signups.mode !== "open"}
          line={
            <>
              {mode?.[1]}
              {s.signups.waiting ? <> · <Worth>{s.signups.waiting} waiting</Worth></> : null}
            </>
          }
        />
        <DeskRow
          data="previews"
          onClick={() => setSheet("previews")}
          lead={<IconLead icon={Play} />}
          title="Game previews"
          dot={pv.who === "everyone" && pvShare >= 0.8}
          line={
            <>
              {pv.who === "everyone" ? (pv.share ? `Everyone, ${pv.share.each} a week each` : "Everyone, a weekly share each") : PREVIEWS.find(([v]) => v === pv.who)?.[1]}
              {/* Past 80% the row says why its dot is there; before, how many. */}
              {pvShare >= 0.8 ? <> · <Worth>{Math.min(100, Math.round(pvShare * 100))}% of the budget</Worth></> : pv.month?.previews ? <> · <Worth>{pv.month.previews} this month</Worth></> : null}
            </>
          }
        />
      </SetSection>
      <SetSection title="Results" line="How a result becomes everyone's. Who went home is always checked for free.">
        <DeskRow data="confirm" onClick={() => setSheet("confirm")} lead={<IconLead icon={CheckCheck} />} title="Sources to confirm a result" dot={s.confirmAt !== 2} line={`${s.confirmAt} that agree${s.confirmAt === 2 ? " · recommended" : ""}`} />
        <DeskRow data="tiebreak" onClick={() => setSheet("tiebreak")} lead={<IconLead icon={RotateCcw} />} title="When answers disagree" line={disputed(s.tiebreak.on)} />
        <DeskRow data="couches" onClick={() => setSheet("couches")} lead={<IconLead icon={Users} />} title="Who fills in results on new couches" dot={!s.newCouchesAnyone} line={`${fill(s.newCouchesAnyone)}${s.newCouchesAnyone ? " · recommended" : ""}`} />
        <DeskRow data="watch-ask" onClick={() => put({ watchAsk: !s.watchAsk }, s.watchAsk ? "Friends can ask each other what they watch: off" : "Friends can ask each other what they watch: on")} lead={<IconLead icon={Users} />} title="Friends ask each other what they watch" line={s.watchAsk ? "On: each person's Home asks them once. Tap to turn it off" : "Off. Tap to turn it on"} />
      </SetSection>
      <SetSection title="Our bot" line="What it looks up on its own, and with which AI.">
        <DeskRow
          data="autopilot"
          onClick={() => setSheet("autopilot")}
          lead={<IconLead icon={Zap} />}
          title="Autopilot"
          line={s.autopilot.length ? `On for ${plural(s.autopilot.length, "season", "seasons")}: ${s.autopilot.map((a) => a.name).join(", ")}` : "Off for every season"}
        />
        <DeskRow data="bot-ai" onClick={() => setSheet("ai")} lead={<IconLead icon={Bot} />} title="Which AI our bot asks" dot={s.botAi !== "chatgpt"} line={AI_LINE[s.botAi]} />
        {(s.botWay.out || s.botWay.since) && (
          <DeskRow
            data="bot-way"
            lead={<IconLead icon={s.botWay.out ? LogOut : LogIn} />}
            title={s.botWay.out ? "It’s been signed out of ChatGPT" : "It’s answering from ChatGPT"}
            dot={s.botWay.out ? "need" : false}
            line={s.botWay.out ? `On its backup since ${dayAndHour(s.botWay.since!)}. ${SIGN_IN}` : `Signed in since ${dayAndHour(s.botWay.since!)}`}
          />
        )}
        {s.botLeft && <DeskRow data="bot-left" lead={<IconLead icon={BatteryMedium} />} title={`${Math.round(s.botLeft.used)}% of its backup’s month used`} dot={s.botLeft.saving} line={leftLine(s.botLeft)} />}
      </SetSection>
      <SetSection title="Rulebooks" line="Which rules each season's games play by.">
        <div data-rulebooks-status>
          <DeskRow
            data="rulebooks"
            onClick={() => setSheet("rulebooks")}
            lead={<IconLead icon={BookOpen} />}
            title="Games on their season's rulebook"
            line={rb.everywhere ? `Every season · ${plural(rb.leagues, "league", "leagues")}` : rb.seasons.length ? `On ${plural(rb.seasons.length, "season", "seasons")}: ${rb.seasons.map((x) => x.name).join(", ")} · every season at once: off` : "Off · games play by their show's rules"}
          />
        </div>
        <DeskRow data="library" href={paths.desk("library")} lead={<IconLead icon={BookOpen} />} title="The library" line="Every rulebook and starting point" />
      </SetSection>
      <SetSection title="Changes" line="Every setting changed here, with Undo.">
        <DeskRow
          data="history"
          onClick={() => setSheet("history")}
          lead={<IconLead icon={RotateCcw} />}
          title="Settings history"
          line={history[0] ? `${history[0].text} · ${new Date(history[0].at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}` : "Nothing changed yet"}
        />
      </SetSection>

      <Sheet open={sheet === "signups"} onOpenChange={(o) => !o && close()} title="Who gets in" subtitle="When someone makes an account">
        <div className="flex flex-col gap-2">
          {SIGNUPS.map(([v, t, d]) => (
            <ChoiceCard key={v} attrs={{ "data-signups": v }} on={s.signups.mode === v} title={t} line={d} recommended={v === "open"} onClick={() => v !== s.signups.mode && put({ signups: v }, `Who gets in: ${t.toLowerCase()}`)} />
          ))}
        </div>
        {s.signups.mode !== "open" && <ResetLink onClick={() => put({ signups: "open" }, "Who gets in: anyone gets in")} />}
        <p className="mt-3 text-detail leading-snug text-muted-foreground">Anyone already waiting stays there till you let them in.</p>
        <WaitingList open={sheet === "signups"} onClose={close} />
        <AskedTally open={sheet === "signups"} />
      </Sheet>
      <Sheet open={sheet === "previews"} onOpenChange={(o) => !o && close()} title="Game previews" subtitle="Who can watch a game play out before making it">
        <div className="flex flex-col gap-2">
          {PREVIEWS.map(([v, t, d]) => (
            <ChoiceCard key={v} attrs={{ "data-previews": v }} on={pv.who === v} title={t} line={d} onClick={() => (v === pv.who ? close() : put({ livePreviews: v }, `Game previews: ${t.toLowerCase()}`))} />
          ))}
        </div>
        <PreviewMonthBar month={pv.month} />
        {pv.share && (
          <p data-previews-share className="mt-2 text-detail leading-snug text-muted-foreground">
            This week&apos;s share: {pv.share.each} each, from {plural(pv.share.previewsLeft, "preview", "previews")} left this month, about{" "}
            {plural(Math.max(pv.share.people, 1), "person", "people")} previewing and {pv.share.weeksLeft < 1.5 ? "about a week" : `${Math.round(pv.share.weeksLeft)} weeks`} to go.
            Each person&apos;s is fixed when their week starts.
          </p>
        )}
      </Sheet>
      <Sheet open={sheet === "confirm"} onOpenChange={(o) => !o && close()} title="Sources to confirm a result" subtitle="How many sources that agree make a result everyone's">
        <div className="flex flex-col gap-2">
          {([
            [2, "Two people's answers agreeing"],
            [3, "Stricter: fewer results reach every league on their own"],
            [4, "Strictest: most results wait for more answers"],
          ] as const).map(([n, d]) => (
            <ChoiceCard key={n} attrs={{ "data-confirm-at": String(n) }} on={s.confirmAt === n} title={`${n} sources`} line={d} recommended={n === 2} onClick={() => n !== s.confirmAt && put({ confirmAt: n }, `Sources to confirm a result: ${n} that agree`)} />
          ))}
        </div>
        {s.confirmAt !== 2 && <ResetLink onClick={() => put({ confirmAt: 2 }, "Sources to confirm a result: 2 that agree")} />}
        <p className="mt-3 text-detail text-muted-foreground">Every shared result is settled again with the new number.</p>
      </Sheet>
      <Sheet open={sheet === "tiebreak"} onOpenChange={(o) => !o && close()} title="When answers disagree" subtitle="A split, a flag, or a late answer that needs a second look">
        <div className="flex flex-col gap-2">
          {([
            [true, "It asks for the episode's full results once more, as an answer of its own, and what most answers say stands. What still won't settle comes to your Inbox. Free: about 2 minutes of the bot each."],
            [false, "Splits stay as they are and come to your Inbox. Another answer from a couch can still settle them."],
          ] as const).map(([v, d]) => (
            <ChoiceCard key={String(v)} attrs={{ "data-tiebreak": String(v) }} on={s.tiebreak.on === v} title={disputed(v)} line={d} onClick={() => v !== s.tiebreak.on && put({ tiebreak: v }, `When answers disagree: ${disputed(v).toLowerCase()}`)} />
          ))}
        </div>
        <p data-tiebreak-reach className="mt-3 text-detail leading-snug text-muted-foreground">
          {s.tiebreak.reach.length ? `It reaches every season with shared results. Airing now: ${s.tiebreak.reach.join(", ")}.` : "It reaches every season with shared results. Nothing is airing now."}
        </p>
      </Sheet>
      <Sheet open={sheet === "couches"} onOpenChange={(o) => !o && close()} title="Who fills in results on new couches" subtitle="Until a couch changes it">
        <div className="flex flex-col gap-2">
          {([
            [true, "Whoever has seen the episode can fill in its full results."],
            [false, "Players can still flag a result that looks wrong."],
          ] as const).map(([v, d]) => (
            <ChoiceCard key={String(v)} attrs={{ "data-new-couches": String(v) }} on={s.newCouchesAnyone === v} title={fill(v)} line={d} recommended={v} onClick={() => v !== s.newCouchesAnyone && put({ newCouchesAnyone: v }, `New couches: ${fill(v).toLowerCase()}`)} />
          ))}
        </div>
        {!s.newCouchesAnyone && <ResetLink onClick={() => put({ newCouchesAnyone: true }, "New couches: anyone on the couch")} />}
      </Sheet>
      <Sheet open={sheet === "autopilot"} onOpenChange={(o) => !o && close()} title="Autopilot" subtitle="The bot's schedule, season by season">
        <p className="mb-2 text-detail leading-snug text-muted-foreground">Couches see &ldquo;Autopilot · On for this season&rdquo; while it checks results. Each season&apos;s Research and the bot changes it.</p>
        <div data-autopilot>
          {s.autopilot.length ? (
            s.autopilot.map((a) => <ItemRow key={a.id} data="season" href={paths.deskSeasonPage(a.id, "research")} tag="On" title={a.name} line={a.line} />)
          ) : (
            <p className="rounded-[4px] bg-background p-3.5 text-detail text-muted-foreground">No season&apos;s bot is on. Switch one on from its page (Find › a season).</p>
          )}
        </div>
      </Sheet>
      <Sheet open={sheet === "ai"} onOpenChange={(o) => !o && close()} title="Which AI our bot asks" subtitle="Free to us: it runs on the bot's own computer">
        <div className="flex flex-col gap-2">
          {BOT_AIS.map(([v, t, d]) => (
            <ChoiceCard key={v} attrs={{ "data-bot-ai": v }} on={s.botAi === v} title={t} line={d} recommended={v === "chatgpt"} onClick={() => (v === s.botAi ? close() : put({ botAi: v }, `Our bot asks ${v === "chatgpt" ? "ChatGPT" : "Claude"} from its next question`))} />
          ))}
          <ChoiceCard attrs={{ "data-bot-ai": "gemini" }} dim on={false} title="Gemini" line="Can't do the research prompts yet." onClick={() => toast.quiet("Gemini can't do the research prompts yet")} />
        </div>
        {s.botAi !== "chatgpt" && <ResetLink onClick={() => put({ botAi: "chatgpt" }, "Our bot asks ChatGPT from its next question")} />}
        <p className="mt-3 text-detail leading-snug text-muted-foreground">It asks for who went home, full results, the schedule check, trivia, bingo squares, a season&apos;s cast and Make it a game.</p>
      </Sheet>
      <RulebooksSheet open={sheet === "rulebooks"} onClose={close} rb={rb} />
      <Sheet open={sheet === "history"} onOpenChange={(o) => !o && close()} title="Settings history" subtitle="Every change here, newest first">
        <History lines={history} emptyLine="No settings changed yet." />
      </Sheet>
    </>
  );
}
