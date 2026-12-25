"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ChevronDown, ChevronLeft, Search } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  fill,
  useAfterWatching,
  useCatalog,
  useCurrentCouch,
  useFill,
  useHome,
  useListingSeason,
  watching,
  type CatalogSeason,
  type Home,
  type KeepUp,
  type ListingHit,
} from "../data";
import { paths } from "../routes";
import { useNav } from "../nav";
import { CallSheet, useFillPaste, useFillSync } from "../show/getting-ready";
import { Btn, BtnLink } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { AddNewBlock, ListingsCredit, ScopeSwitch, SearchNote, ShowGroups, SuggestionCard, whenLine, useShowSearch, type SearchRow } from "./search";
import { CouchFollows, LeagueTiles, SportsCard, SportsRows, useCouchFollows, useRankedSports, useTeamSearch, type TeamPick } from "../sports/search";
import { PickerPlate, WhereAsk, type SeasonPick, type WhereSeason } from "./where";
import type { At } from "./ladder";
import { useSaveWhere } from "./where-save";
import { outWords } from "./where-words";
import { WhereYouAre } from "./where-you-are";
import { openCouchSheet } from "../couch/couch-sheets";
import { episodeWordFromTitles } from "@/lib/game/show-words";
import { couchsShows, onShelves } from "@/lib/shelf";
import { seasonTail } from "@/lib/game/season-name.js";

// The watching sheets (docs/PLAN-new-design.md step 10 part 1), opened from anywhere signed in with openWatching:
//   add    Add a show (the mock's refine.js addShowSheet): "Search or add a show", suggestions before you type (what the
//          couch watches that you don't, then what's on now), as you type the shows here and in the TV listings, then
//          "Add '<name>' as a new show". A tap asks where you are (when anything has aired) and adds it; the sheet stays
//          open for the next one.
//   where  Where you are in a season (the show space's Change, Add to my shows, The couch is watching's Add): the stepper,
//          then saved, following it if you weren't.
//   listing  Add to my shows from a TV listing (Home's week, step 11 part 2): where you are, read from the listing's
//          season as Add a show does, then added; `then` goes on from there (part 3: Plan a watch along on the show it made).

export type WhereTarget = WhereSeason & {
  seen: number;
  following: boolean;
  plays: boolean;
  keepUp?: KeepUp;
  /** A show's page opened it: the reveal there (moving on, on a season you play), through a later one. */
  openReveal?: (n: number, o?: { through?: number }) => void;
  /** Everybody else on the couch who's on it, as far as you may see, and their couch. */
  people?: At[];
  couchId?: string | null;
};
/** Add's scopes (docs/design-round/search-spec.md): All, or only shows, or only sports. */
export type SearchScope = "all" | "shows" | "sports";
type WatchingSheet =
  | { kind: "add"; scope?: SearchScope }
  | { kind: "where"; target: WhereTarget }
  | { kind: "listing"; hit: ListingHit; then?: (seasonId: string) => void };

type Store = { sheet: WatchingSheet | null; n: number };
let store: Store = { sheet: null, n: 0 };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const SERVER: Store = { sheet: null, n: 0 };

/** Open Add a show, or where you are in a season. */
export function openWatching(sheet: WatchingSheet) {
  store = { ...store, sheet: null };
  emit();
  setTimeout(() => {
    store = { sheet, n: store.n + 1 };
    emit();
  }, 30);
}

const close = () => {
  store = { ...store, sheet: null };
  emit();
};

function useWatchingSheet(): Store {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => store,
    () => SERVER
  );
}

export function WatchingSheets() {
  const { sheet, n } = useWatchingSheet();
  const onOpenChange = (o: boolean) => {
    if (!o) close();
  };
  return (
    <>
      <AddShowSheet key={`add-${n}`} open={sheet?.kind === "add"} scope={sheet?.kind === "add" ? sheet.scope : undefined} onOpenChange={onOpenChange} />
      <WhereSheet key={`where-${n}`} target={sheet?.kind === "where" ? sheet.target : null} onOpenChange={onOpenChange} />
      <ListingSheet key={`listing-${n}`} hit={sheet?.kind === "listing" ? sheet.hit : null} then={sheet?.kind === "listing" ? sheet.then : undefined} onOpenChange={onOpenChange} />
    </>
  );
}

/** Where you are in a season, among everybody else on the couch: where-you-are.tsx. */
function WhereSheet({ target, onOpenChange }: { target: WhereTarget | null; onOpenChange: (o: boolean) => void }) {
  const save = useSaveWhere();
  const nav = useNav();
  // The last one asked about, kept while the sheet slides away.
  const [shown, setShown] = useState(target);
  if (target && target !== shown) setShown(target);
  const t = target ?? shown;
  const yours = !!t && (t.following || t.plays);
  // One name for one thing: with anybody else on it, it's the sheet the faces on Tonight open (couch/where-sheet.tsx).
  return (
    <Sheet open={!!target} onOpenChange={onOpenChange} title={!yours ? "Add to my shows" : t.people?.length ? "Who’s seen what" : "Where you are"} subtitle={t ? (yours ? [t.label, outWords(t)].filter(Boolean).join(" · ") : `Where are you in ${t.show}?`) : undefined}>
      {t && (
        <WhereYouAre
          t={t}
          people={t.people}
          onPerson={t.couchId ? (userId) => (close(), openCouchSheet({ kind: "person", couchId: t.couchId!, userId, back: { kind: "where", couchId: t.couchId!, seasonId: t.seasonId } })) : undefined}
          onReveal={(from, to) => {
            close();
            // (Opened from its settings, with no show's page under it: Tonight's own reveal.)
            if (t.openReveal) t.openReveal(from, { through: to });
            else nav.push(paths.reveal(t.seasonId, from, true));
          }}
          onSave={async (seen) => (await save(t, seen)) && close()}
        />
      )}
    </Sheet>
  );
}

/** Add to my shows from a TV listing: where you are in the season adding it would follow, then it's yours. */
function ListingSheet({ hit, then, onOpenChange }: { hit: ListingHit | null; then?: (seasonId: string) => void; onOpenChange: (o: boolean) => void }) {
  const refresh = useAfterWatching();
  // Hide it from my couch is offered only while you're on one (settings Round 2, A8).
  const onCouch = !!useCurrentCouch(useHome().data);
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState(hit);
  if (hit && hit !== shown) setShown(hit);
  const h = hit ?? shown;
  return (
    <Sheet open={!!hit} onOpenChange={onOpenChange} title="Add to my shows" subtitle={h ? `Where are you in ${h.name}?` : undefined}>
      {h && (
        <div data-add-listing={h.tvmazeId}>
          <ListingWhere
            hit={h}
            busy={busy}
            couch={onCouch}
            onSave={async (seen, priv, episodes) => {
              setBusy(true);
              try {
                const r = await watching.add({ listing: h.tvmazeId, seenThrough: seen, private: priv });
                // It gets ready by itself (Getting it ready); Home's poster shows it while it does.
                await fill.start(r.seasonId, episodes).catch(() => null);
                await refresh();
                toast(`${r.label} added to your shows`);
                close();
                then?.(r.seasonId);
              } catch (e) {
                toast.quiet((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          />
          <ListingsCredit />
        </div>
      )}
    </Sheet>
  );
}

// ---------- Add a show ----------

/** Who on your couch openly watches each season (not you). */
function watchersOf(home: Home | undefined, couchId: string | null, me: string) {
  const couch = home?.couches.find((c) => c.id === couchId);
  return (seasonId: string) => (couch?.members ?? []).filter((m) => m.userId !== me && m.watching.includes(seasonId)).map((m) => ({ id: m.userId, name: m.name }));
}

type Step =
  | { kind: "season"; s: WhereSeason; ready: boolean }
  // `season`: one of the listing's seasons picked by number (Where are you's picker), else the one adding it would follow.
  | { kind: "listing"; hit: ListingHit; season?: number }
  | { kind: "name"; name: string }
  // A team or a league the search found (U1's sports slice): its season, Play the next game and Start a game…
  | { kind: "league"; league: string; leagueName: string }
  // Added: Getting it ready plays (show/getting-ready.tsx) while its rules, cast and episodes come in.
  | { kind: "ready"; seasonId: string; label: string }
  | null;

function AddShowSheet({ open, scope: firstScope, onOpenChange }: { open: boolean; scope?: SearchScope; onOpenChange: (o: boolean) => void }) {
  const { data: home } = useHome();
  const nav = useNav();
  const couch = useCurrentCouch(home);
  // Read once Add a show opens, not on every page it's mounted on (step 11, from Noticed).
  const [asked, setAsked] = useState(open);
  if (open && !asked) setAsked(true);
  const listed = useCatalog(asked).data?.seasons;
  const catalog = useMemo(() => listed ?? [], [listed]);
  const refresh = useAfterWatching();
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [step, setStep] = useState<Step>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const me = home?.user.id ?? "";
  // On your list: what you follow or play.
  const mine = useMemo(() => new Set((home?.shows ?? []).filter((s) => s.following || s.games.length).map((s) => s.seasonId)), [home]);
  const watchers = useMemo(() => watchersOf(home, couch?.id ?? null, me), [home, couch?.id, me]);
  const named = useMemo(() => (seasonId: string) => watchers(seasonId).map((p) => p.name), [watchers]);
  const search = useShowSearch(q, catalog, mine, named, true);
  // Teams and leagues beside the shows.
  const teams = useTeamSearch(q);
  const ranked = useRankedSports(teams.data, asked);
  // Once the sheet has been opened (as its catalog: it's mounted, closed, on every signed-in page, and asked for the couch's teams
  // on each: BACKLOG 475).
  const couchFollows = useCouchFollows(asked);
  // All · Shows · Sports (the spec's scopes): a filter that keeps the words.
  const [scope, setScope] = useState<SearchScope>(firstScope ?? "all");
  const [moreShows, setMoreShows] = useState(false);
  // With a sports card leading (a team, a matchup or a league matched by these words), shows of the same name fold into one quiet row
  // under it, opened in place (the redesign's piece 3, PFD R11: an ended show called Giants never above the fold); a show matched
  // alone, or one here, keeps its rows. Open for the words it was opened on.
  const [showsOpenFor, setShowsOpenFor] = useState<string | null>(null);
  // A league opens its own page (docs/PLAN-sports-couch.md B1) and a team its own (B2), leaving Add behind; a matchup opens the
  // first team's page on their meetings.
  const hereFirst = search.rows.some((r) => r.kind === "season");
  const folded = scope === "all" && !hereFirst && !!ranked.card && showsOpenFor !== q.trim();
  const pickTeam = (p: TeamPick) => {
    onOpenChange(false);
    nav.push(p.kind === "league" ? paths.league(p.league) : paths.team(p.league, p.team, p.against));
  };
  useEffect(() => {
    if (!open || step) return;
    const t = setTimeout(() => input.current?.focus(), 320);
    return () => clearTimeout(t);
  }, [open, step]);

  // Before you type: what the couch watches that you don't, six at most.
  const suggestions = useMemo(() => {
    const out: { key: string; title: string; sub: string; art: string | null; position: string; who?: { id: string; name: string }[]; s: WhereSeason; ready: boolean }[] = [];
    for (const h of couchsShows(home?.couchShows ?? [], mine, watchers)) {
      const who = watchers(h.seasonId);
      const label = `${h.show.name.replace(/\s*\([^)]*\)\s*$/, "")}${seasonTail(h)}`;
      out.push({
        key: h.seasonId,
        title: label,
        sub: who.length > 2 ? `${who.length} of you watch it` : `${who.map((p) => p.name).join(" and ")} ${who.length === 1 ? "watches" : "watch"} it`,
        who,
        art: h.show.artUrl,
        position: "center",
        s: { seasonId: h.seasonId, label, show: h.show.name, artUrl: h.show.artUrl, artPosition: "center", aired: h.latestAired, status: (h.status ?? "airing") as CatalogSeason["status"], premiere: h.premiereDate, seasonNumber: h.seasonNumber ?? null },
        ready: h.ready !== false,
      });
    }
    return out.slice(0, 6);
  }, [home, mine, watchers]);
  // Then what's on now, starting soon and just over, a shelf each: every one ready the moment it's added.
  const shelves = useMemo(() => {
    const said = new Set(suggestions.map((x) => x.key));
    return onShelves(catalog.filter((c) => !mine.has(c.seasonId) && !said.has(c.seasonId)));
  }, [catalog, mine, suggestions]);

  // Added: it gets ready by itself (Getting it ready: its rules, its cast, then the episodes that are out unless switched off), and
  // the sheet plays it; with nothing to get, the toast as before.
  const done = async (label: string, ready: boolean, seasonId: string, episodes: boolean) => {
    await refresh();
    const f = await fill.start(seasonId, episodes).catch(() => null);
    if (f && (f.status === "going" || f.status === "stuck")) {
      qc.setQueryData(["new-design", "fill", seasonId], f);
      return setStep({ kind: "ready", seasonId, label });
    }
    toast(`${label} added to your shows${ready ? "" : " · not a game yet"}`);
    setStep(null);
  };
  const run = async (f: () => Promise<void>) => {
    setBusy(true);
    try {
      await f();
    } catch (e) {
      toast.quiet((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const addSeason = (s: WhereSeason, ready: boolean, seen: number, priv = false, episodes = true) =>
    run(async () => {
      try {
        await watching.follow(s.seasonId, { following: true, seenThrough: seen, ...(priv ? { private: true } : {}) });
      } catch (e) {
        const status = (e as { status?: number }).status;
        // Gone since the list was read (the desk deleted it; the list is kept a few minutes, at the edge and here): it's added
        // from its TV listing instead, as if it had never been here (the user, 2026-11-01: "Season not found" on The Challenge 42).
        if (status === 404 && s.tvmazeId) {
          void qc.invalidateQueries({ queryKey: ["new-design", "catalog"] });
          const r = await watching.add({ listing: s.tvmazeId, seenThrough: seen, private: priv });
          return done(r.label, r.ready, r.seasonId, episodes);
        }
        // You play it: it's followed, and where you are moves with your games.
        if (status !== 409) throw e;
        await watching.follow(s.seasonId, { following: true, ...(priv ? { private: true } : {}) });
      }
      await done(s.label, ready, s.seasonId, episodes);
    });
  // A season on your list still opens Where are you (the user, 2026-11-05): it says so there, and its show's other seasons
  // can be picked from it.
  const pickSeason = (s: WhereSeason, ready: boolean, more = false) => {
    // Nothing's aired yet: nothing to ask, unless there's a season to pick first.
    if (s.aired === 0 && !more && !mine.has(s.seasonId)) return addSeason(s, ready, 0);
    setStep({ kind: "season", s, ready });
  };
  /** A season of a listed show that's on your list already, by its listing and number. */
  const onList = (tvmazeId: number, number: number | null) =>
    number != null && catalog.some((c) => c.tvmazeId === tvmazeId && c.seasonNumber === number && mine.has(c.seasonId));
  // Another season of a show that's here, from Where are you's picker (the user, 2026-11-05: Below Deck came up as its 13th):
  // the one here when it is (its row, its game), else its listing's by number. The listing's own is "no number".
  const pickOther = (tvmazeId: number, number: number | null, hit: ListingHit) => {
    const here = number != null ? catalog.find((c) => c.tvmazeId === tvmazeId && c.seasonNumber === number) : null;
    if (here) return setStep({ kind: "season", s: here, ready: here.ready });
    setStep({ kind: "listing", hit, season: number ?? undefined });
  };
  const pick = (r: SearchRow) => {
    if (r.kind === "season") return pickSeason(r.season, r.season.ready, r.more);
    setStep({ kind: "listing", hit: r.hit });
  };
  const title = !step
    ? "Add a show or team"
    : step.kind === "ready"
      ? "Looking it up"
      : step.kind === "name"
        ? `Add ${step.name}?`
        : step.kind === "league"
          ? step.leagueName
          : // On your list already, or not begun: which one is all there is to ask.
            step.kind === "season" && (mine.has(step.s.seasonId) || step.s.aired === 0)
            ? "Which season?"
            : "How far are you?";
  const subtitle = !step
    ? undefined
    : step.kind === "ready"
      ? `${step.label} is on your shows`
      : step.kind === "name"
        ? "A show nobody here has added yet"
        : step.kind === "league"
          ? "Every game, week by week"
          : // (Its poster and its name are the first thing under it.)
            undefined;
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={title} subtitle={subtitle} tall={!step}>
      <div data-add-show={step ? step.kind : "search"}>
        {step?.kind === "ready" && <AddedReady seasonId={step.seasonId} onDone={() => onOpenChange(false)} />}
        {step && step.kind !== "ready" && (
          <button type="button" onClick={() => setStep(null)} className="-ml-1 mb-2 flex h-11 items-center gap-1 text-body-small font-semibold text-muted-foreground">
            <ChevronLeft className="size-4" aria-hidden /> Back to search
          </button>
        )}
        {!step && (
          <>
            <div data-search-head className="sticky top-0 z-10 -mx-4 bg-card px-4 pb-0.5">
            <label className="flex h-[50px] items-center gap-2.5 rounded-[3px] bg-background px-3 outline-1 -outline-offset-1 outline-input focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-foreground/70">
              <Search className="size-[18px] text-muted-foreground" aria-hidden />
              <input
                ref={input}
                data-add-input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={scope === "shows" ? "Search or add a show" : scope === "sports" ? "Teams, leagues" : "Shows, teams, leagues"}
                aria-label={scope === "shows" ? "Search or add a show" : scope === "sports" ? "Search teams and leagues" : "Search shows, teams and leagues"}
                autoComplete="off"
                className="h-full flex-1 bg-transparent text-body outline-none"
              />
            </label>
            <ScopeSwitch scope={scope} onScope={setScope} />
            </div>
            {!q.trim() ? (
              scope === "sports" ? (
                <div data-before-typing="sports">
                  <LeagueTiles onOpen={pickTeam} />
                  <CouchFollows teams={couchFollows} onOpen={pickTeam} />
                </div>
              ) : (
                <div data-before-typing={scope}>
                  {/* The couch's teams first when the couch follows more teams than it watches shows you don't have (the first view's gap). */}
                  {scope === "all" && couchFollows.length > suggestions.length && <CouchFollows teams={couchFollows} onOpen={pickTeam} />}
                  {suggestions.length || shelves.length ? (
                    <>
                      {suggestions.length > 0 && (
                        <section data-suggestions className="mt-5">
                          <h3 className="text-row font-bold">What your couch watches</h3>
                          <div className="mt-3 grid grid-cols-3 gap-x-2.5 gap-y-5">
                            {suggestions.map((x) => (
                              <SuggestionCard key={x.key} title={x.title} sub={x.sub} art={x.art} position={x.position} who={x.who} on={mine.has(x.key)} onClick={() => pickSeason(x.s, x.ready)} />
                            ))}
                          </div>
                        </section>
                      )}
                      {shelves.map((shelf) => (
                        <section key={shelf.key} data-shelf={shelf.key} className="mt-7 first:mt-5">
                          <h3 className="text-row font-bold">{shelf.title}</h3>
                          <div className="mt-3 grid grid-cols-3 gap-x-2.5 gap-y-5">
                            {shelf.shows.map((c) => (
                              <SuggestionCard key={c.seasonId} title={c.label} sub={whenLine(c)} art={c.artUrl} position={c.artPosition} on={false} onClick={() => pickSeason(c, c.ready)} />
                            ))}
                          </div>
                        </section>
                      ))}
                    </>
                  ) : (
                    (scope === "shows" || !couchFollows.length) && (
                      <p className="mt-4 text-detail leading-normal text-muted-foreground">
                        {scope === "shows" ? <>Type any show: what&rsquo;s here, and everything in the TV listings.</> : "Type any show, team or league."}
                      </p>
                    )
                  )}
                  {scope === "all" && couchFollows.length <= suggestions.length && <CouchFollows teams={couchFollows} onOpen={pickTeam} />}
                </div>
              )
            ) : (
              <>
                {/* A show here leads for its words; else a strong sports meaning's card (never a TV listing above it: R4). */}
                {scope !== "shows" && !hereFirst && <SportsCard ranked={ranked} onOpen={pickTeam} onGame={() => onOpenChange(false)} />}
                {/* A sport's own word ("golf"): its leagues and tours before the TV listings. */}
                {scope === "all" && !hereFirst && ranked.lead && <SportsRows ranked={ranked} onOpen={pickTeam} loading={teams.loading} failed={teams.failed} retry={teams.retry} />}
                {scope !== "sports" && folded ? (
                  <ShowsFold n={search.rows.length} q={q} loading={search.loading} onOpen={() => setShowsOpenFor(q.trim())} />
                ) : (
                  scope !== "sports" && (
                    <ShowGroups
                      rows={search.rows}
                      limit={scope !== "all" || hereFirst || moreShows || showsOpenFor === q.trim() ? Infinity : ranked.card || ranked.lead ? 3 : ranked.teams.length || ranked.leagues.length || ranked.tours.length ? 5 : Infinity}
                      onMore={() => setMoreShows(true)}
                      onFewer={moreShows ? () => setMoreShows(false) : undefined}
                      onPick={pick}
                    />
                  )
                )}
                {scope !== "sports" && !folded && <SearchNote loading={search.loading} unavailable={search.unavailable} />}
                {scope !== "shows" && hereFirst && <SportsCard ranked={ranked} onOpen={pickTeam} onGame={() => onOpenChange(false)} />}
                {scope !== "shows" && !(scope === "all" && !hereFirst && ranked.lead) && <SportsRows ranked={ranked} onOpen={pickTeam} loading={teams.loading} failed={teams.failed} retry={teams.retry} />}
                {scope !== "sports" && !search.exact && !ranked.card && !search.loading && !teams.loading && q.trim().length >= 2 && (
                  <AddNewBlock q={q} any={search.rows.length > 0} onPick={() => setStep({ kind: "name", name: q.trim() })} />
                )}
                {folded && search.unavailable && <SearchNote loading={false} unavailable />}
                {scope === "sports" && !teams.loading && !teams.failed && !!teams.data && !ranked.card && !ranked.teams.length && !ranked.leagues.length && !ranked.tours.length && (
                  <p data-sports-none className="mt-5 text-detail text-muted-foreground">
                    No team or league by that name.
                  </p>
                )}
              </>
            )}
            {/* TVmaze's credit goes with its listings where they're shown: under them, never under a folded row (piece 3: below the first view). */}
            {(q.trim() ? scope !== "sports" && !folded && search.rows.some((r) => r.kind === "listing") : scope !== "sports" && !!(suggestions.length || shelves.length)) && <ListingsCredit />}
          </>
        )}
        {step?.kind === "season" && (
          <CatalogWhere
            s={step.s}
            busy={busy}
            onList={mine.has(step.s.seasonId)}
            isOnList={(number) => step.s.tvmazeId != null && onList(step.s.tvmazeId, number)}
            onPick={(number, hit) => pickOther(hit.tvmazeId, number, hit)}
            couch={!!couch}
            onSave={(seen, priv, episodes) => addSeason(step.s, step.ready, seen, priv, episodes)}
          />
        )}
        {step?.kind === "listing" && (
          <ListingWhere
            hit={step.hit}
            season={step.season ?? null}
            busy={busy}
            pickable
            isOnList={(number) => onList(step.hit.tvmazeId, number)}
            onPick={(number) => pickOther(step.hit.tvmazeId, number, step.hit)}
            couch={!!couch}
            onSave={(seen, priv, episodes, season) =>
              run(async () => {
                const r = await watching.add({ listing: step.hit.tvmazeId, ...(season != null ? { season } : {}), seenThrough: seen, private: priv });
                await done(r.label, r.ready, r.seasonId, episodes);
              })
            }
          />
        )}
        {step?.kind === "name" && (
          <div data-add-name>
            <p className="text-detail leading-normal text-muted-foreground">
              It isn&rsquo;t in the TV listings, so it&rsquo;s added by its name: its episodes and air times come later. It isn&rsquo;t a game yet: anyone on the couch can make it one.
            </p>
            <Btn
              tone="must"
              wide
              data-add-name-go
              className="mt-4"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const r = await watching.add({ name: step.name });
                  await done(r.label, r.ready, r.seasonId, true);
                })
              }
            >
              {busy ? "Adding…" : "Add to my shows"}
            </Btn>
          </div>
        )}
      </div>
    </Sheet>
  );
}

/** Shows of the same name as a matched team, folded into one quiet row ("3 shows named Giants") that opens them in place; while the
 *  listings are still answering, a wordless plate (never a count that's about to change). Nothing when no show has the name. */
function ShowsFold({ n, q, loading, onOpen }: { n: number; q: string; loading: boolean; onOpen: () => void }) {
  if (loading) return <span aria-hidden data-shows-fold="loading" className="mt-3 block h-12 rounded-[2px] bg-secondary" />;
  if (!n) return null;
  const name = q.trim().replace(/\s+/g, " ");
  return (
    <button type="button" data-shows-fold={n} aria-expanded={false} onClick={onOpen} className="nd-press mt-3 flex min-h-12 w-full items-center gap-1 border-y border-border text-left text-body-small font-semibold text-muted-foreground">
      <span className="min-w-0 truncate">
        {n} {n === 1 ? "show" : "shows"} named {name.charAt(0).toUpperCase() + name.slice(1)}
      </span>
      <ChevronDown className="size-4 flex-none" aria-hidden />
    </button>
  );
}

/** Where you are in a show from the TV listings: its season, read from the listing first (how much has aired), or `season`,
 *  one picked by number. `pickable`: the season picker, when the listing has more than one season; a pick is `onPick`'s (the
 *  listing's own season is null), and the sheet decides whether that season's here already. `onSave` says which season
 *  was picked (null: the listing's own), for the add. */
function ListingWhere({
  hit,
  season = null,
  busy,
  pickable,
  isOnList,
  onPick,
  onSave,
  couch,
}: {
  hit: ListingHit;
  season?: number | null;
  busy: boolean;
  pickable?: boolean;
  /** Whether a season of this show, by number, is on your list already (then there's nothing to add). */
  isOnList?: (number: number) => boolean;
  onPick?: (number: number | null) => void;
  couch?: boolean;
  onSave: (seen: number, priv: boolean, episodes: boolean, season: number | null) => void;
}) {
  const { data, error } = useListingSeason(hit.tvmazeId, season);
  if (error) return <p className="text-body-small text-live">{(error as Error).message}</p>;
  if (!data)
    return (
      <div aria-busy>
        {pickable && <PickerPlate />}
        <div className="h-[270px] animate-pulse rounded-[4px] bg-background" />
      </div>
    );
  const shown = data.season;
  // A season just picked: the last one's answer stays in view (dimmed) while this one's read.
  const reading = season != null && shown?.number !== season;
  const s: WhereSeason = {
    seasonId: `tv-${hit.tvmazeId}`,
    label: shown ? `${hit.name.replace(/\s*\([^)]*\)\s*$/, "")} ${shown.number}` : hit.name,
    show: hit.name,
    artUrl: shown?.art ?? hit.thumb,
    artPosition: "center",
    aired: shown ? shown.aired : 0,
    status: shown?.status ?? "upcoming",
    premiere: shown?.premiere ?? null,
    episodes: data.episodes,
    // A sport's word from its titles ("Game"), as adding it will save (0142).
    episodeWord: hit.kind === "sport" ? (episodeWordFromTitles(data.episodes.map((e) => e.title)) ?? "Event") : undefined,
  };
  const pick: SeasonPick | undefined =
    pickable && onPick && shown && data.seasons.length > 1
      ? { seasons: data.seasons, number: season ?? shown.number, reading, mine: isOnList, onPick: (n) => onPick(season == null && n === shown.number ? null : n) }
      : undefined;
  return (
    <WhereAsk
      key={shown?.number ?? "none"}
      s={s}
      start={0}
      cta="Add to my shows"
      busy={busy}
      pick={pick}
      onList={!!shown && !!isOnList?.(shown.number)}
      couch={couch}
      onSave={(seen, priv, episodes) => onSave(seen, priv, episodes, season)}
    />
  );
}

/** Where you are in a season that's here (the catalog's), with the picker for its show's other seasons when its listing has
 *  more than one: another one here is its own row; one that isn't is added from the listing (`onPick`). */
function CatalogWhere({
  s,
  busy,
  onList,
  isOnList,
  onPick,
  onSave,
  couch,
}: {
  s: WhereSeason;
  busy: boolean;
  onList?: boolean;
  /** Whether a season of this show, by number, is on your list. */
  isOnList?: (number: number) => boolean;
  onPick: (number: number, hit: ListingHit) => void;
  couch?: boolean;
  onSave: (seen: number, priv: boolean, episodes: boolean) => void;
}) {
  const tv = s.tvmazeId != null && s.seasonNumber != null ? s.tvmazeId : null;
  const { data, isLoading } = useListingSeason(tv);
  const pick: SeasonPick | undefined =
    tv != null && data && data.seasons.length > 1 && s.seasonNumber != null
      ? { seasons: data.seasons, number: s.seasonNumber, mine: isOnList, onPick: (n) => n !== s.seasonNumber && onPick(n, data.hit) }
      : undefined;
  // Each season starts its own answers: how far you are in one is nothing to do with the next.
  return <WhereAsk key={s.seasonId} s={s} start={0} cta="Add to my shows" busy={busy} pick={pick} picking={tv != null && isLoading} onList={onList} couch={couch} onSave={onSave} />;
}

/** Added, and getting ready (show/getting-ready.tsx): the call sheet as its rules, cast and episodes come in; Go to the show, or
 *  Continue in background (Home's poster shows it), or Done once it's all in. */
function AddedReady({ seasonId, onDone }: { seasonId: string; onDone: () => void }) {
  const f = useFill(seasonId).data;
  useFillSync(seasonId, f);
  const paste = useFillPaste(f);
  if (!f) return <div aria-busy className="h-[220px] animate-pulse rounded-[4px] bg-background" />;
  return (
    <div data-added-ready={f.status}>
      <CallSheet f={f} onPaste={paste.open} />
      <div className="mt-5 flex flex-col gap-2">
        <BtnLink tone="must" wide href={paths.show(seasonId)} data-added-go onClick={onDone}>
          Go to the show
        </BtnLink>
        <Btn wide data-added-done onClick={onDone}>
          {f.status === "going" ? "Continue in background" : "Done"}
        </Btn>
      </div>
      {paste.sheet}
    </div>
  );
}
