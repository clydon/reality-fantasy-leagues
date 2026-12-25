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
import { useAction } from "../ui/busy";
import { toast } from "../ui/toast";
import { AddNewBlock, ListingsCredit, ScopeSwitch, SearchNote, ShowGroups, SuggestionCard, whenLine, useShowSearch, type SearchRow } from "./search";
import { CouchFollows, LeagueTiles, SportsCard, SportsRows, useCouchFollows, useRankedSports, useTeamSearch, type TeamPick } from "../sports/search";
import { useAddIt, type Adding } from "./add-it";
import type { WhereSeason } from "./where";
import type { At } from "./ladder";
import { useSaveWhere } from "./where-save";
import { outWords } from "./where-words";
import { WhereYouAre } from "./where-you-are";
import { openCouchSheet } from "../couch/couch-sheets";
import { couchsShows, onShelves } from "@/lib/shelf";
import { seasonTail } from "@/lib/game/season-name.js";

// The watching sheets (docs/PLAN-new-design.md step 10 part 1), opened from anywhere signed in with openWatching:
//   add    Add a show (the mock's refine.js addShowSheet): "Search or add a show", suggestions before you type (what the
//          couch watches that you don't, then what's on now), as you type the shows here and in the TV listings, then
//          "Add '<name>' as a new show". A tap asks where you are (when anything has aired) and adds it; the sheet stays
//          open for the next one.
//   where  Where you are in a season of yours (the show space's Change); in one that isn't, Add to my shows (add-it.tsx).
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
  const where = sheet?.kind === "where" ? sheet.target : null;
  const yours = !!where && (where.following || where.plays);
  return (
    <>
      <AddShowSheet key={`add-${n}`} open={sheet?.kind === "add"} scope={sheet?.kind === "add" ? sheet.scope : undefined} onOpenChange={onOpenChange} />
      <WhereSheet key={`where-${n}`} target={yours ? where : null} onOpenChange={onOpenChange} />
      <AddSheet key={`adding-${n}`} from={sheet?.kind === "listing" ? sheet : where && !yours ? { kind: "season", target: where } : null} onOpenChange={onOpenChange} />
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
  // One name for one thing: with anybody else on it, it's the sheet the faces on Tonight open (couch/where-sheet.tsx).
  return (
    <Sheet open={!!target} onOpenChange={onOpenChange} title={t?.people?.length ? "Who’s seen what" : "Where you are"} subtitle={t ? [t.label, outWords(t)].filter(Boolean).join(" · ") : undefined}>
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

type AddFrom = { kind: "listing"; hit: ListingHit; then?: (seasonId: string) => void } | { kind: "season"; target: WhereTarget };

/** Add to my shows, opened on one show (add-it.tsx): a TV listing (Home's week), or a season that's here (its own page, a friend's shelf). */
function AddSheet({ from, onOpenChange }: { from: AddFrom | null; onOpenChange: (o: boolean) => void }) {
  const refresh = useAfterWatching();
  const save = useSaveWhere();
  // The last one asked about, kept while the sheet slides away.
  const [shown, setShown] = useState(from);
  if (from && from !== shown) setShown(from);
  const f = from ?? shown;
  // Another of a listing's seasons, picked by its number. Planning a watch along on tonight's is about tonight's.
  const [season, setSeason] = useState<number | null>(null);
  const t: Adding | null = !f ? null : f.kind === "listing" ? { kind: "listing", hit: f.hit, season } : { kind: "season", s: f.target, start: f.target.seen, people: f.target.people?.map((p) => ({ id: p.userId, name: p.name, seen: p.seen })) };
  const it = useAddIt(t, {
    onPick: f?.kind === "listing" && !f.then ? setSeason : undefined,
    onGo: close,
    onAdd: async (seen, priv) => {
      if (!f) return;
      if (f.kind === "season") return (await save(f.target, seen, priv)) && close();
      const r = await watching.add({ listing: f.hit.tvmazeId, ...(season != null ? { season } : {}), seenThrough: seen, private: priv });
      // It gets ready by itself (Getting it ready); Home's poster shows it while it does.
      await fill.start(r.seasonId).catch(() => null);
      await refresh();
      toast(`${r.label} added to your shows`);
      close();
      f.then?.(r.seasonId);
    },
  });
  return (
    <Sheet open={!!from} onOpenChange={onOpenChange} title={it?.title ?? "Add to my shows"} hero={it?.hero} foot={it?.foot}>
      {it && (
        <div data-add-listing={f?.kind === "listing" ? f.hit.tvmazeId : undefined} data-add-it>
          {it.body}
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
  const { run } = useAction();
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
        s: { seasonId: h.seasonId, label, show: h.show.name, artUrl: h.show.artUrl, artPosition: "center", aired: h.latestAired, status: (h.status ?? "airing") as CatalogSeason["status"], premiere: h.premiereDate, seasonNumber: h.seasonNumber ?? null, tvmazeId: h.show.tvmazeId ?? null, wideUrl: h.show.backdropUrl, total: h.episodeCount, next: h.upNext && !h.upNext.live ? { number: h.upNext.number, airAt: h.upNext.airAt } : null, lastAt: h.latestAt },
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

  // Added: it gets ready by itself (Getting it ready: its rules, its cast, then the episodes that are out), and
  // the sheet plays it; with nothing to get, the toast as before.
  const done = async (label: string, ready: boolean, seasonId: string) => {
    await refresh();
    const f = await fill.start(seasonId).catch(() => null);
    if (f && (f.status === "going" || f.status === "stuck")) {
      qc.setQueryData(["new-design", "fill", seasonId], f);
      return setStep({ kind: "ready", seasonId, label });
    }
    toast(`${label} added to your shows${ready ? "" : " · not a game yet"}`);
    setStep(null);
  };
  const addSeason = async (s: WhereSeason, ready: boolean, seen: number, priv = false) => {
    try {
      await watching.follow(s.seasonId, { following: true, seenThrough: seen, ...(priv ? { private: true } : {}) });
    } catch (e) {
      const status = (e as { status?: number }).status;
      // Gone since the list was read (the desk deleted it; the list is kept a few minutes, at the edge and here): it's added
      // from its TV listing instead, as if it had never been here (the user, 2026-11-01: "Season not found" on The Challenge 42).
      if (status === 404 && s.tvmazeId) {
        void qc.invalidateQueries({ queryKey: ["new-design", "catalog"] });
        const r = await watching.add({ listing: s.tvmazeId, seenThrough: seen, private: priv });
        return done(r.label, r.ready, r.seasonId);
      }
      // You play it: it's followed, and where you are moves with your games.
      if (status !== 409) throw e;
      await watching.follow(s.seasonId, { following: true, ...(priv ? { private: true } : {}) });
    }
    await done(s.label, ready, s.seasonId);
  };
  // A season on your list still opens (the user, 2026-11-05): it says so there, and its show's other seasons can be picked from it.
  const pickSeason = (s: WhereSeason, ready: boolean, more = false) => {
    // Nothing's aired yet: nothing to ask, unless there's a season to pick first.
    if (s.aired === 0 && !more && !mine.has(s.seasonId)) return void run(() => addSeason(s, ready, 0));
    setStep({ kind: "season", s, ready });
  };
  // Another season of a show that's here, from its picker (the user, 2026-11-05: Below Deck came up as its 13th):
  // the one here when it is (its row, its game), else its listing's by number.
  const pickOther = (number: number, hit: ListingHit) => {
    const here = catalog.find((c) => c.tvmazeId === hit.tvmazeId && c.seasonNumber === number);
    if (here) return setStep({ kind: "season", s: here, ready: here.ready });
    setStep({ kind: "listing", hit, season: number });
  };
  const it = useAddIt(step?.kind === "season" || step?.kind === "listing" ? step : null, {
    onPick: pickOther,
    onGo: () => onOpenChange(false),
    onAdd: async (seen, priv) => {
      if (step?.kind === "season") return addSeason(step.s, step.ready, seen, priv);
      if (step?.kind !== "listing") return;
      const r = await watching.add({ listing: step.hit.tvmazeId, ...(step.season != null ? { season: step.season } : {}), seenThrough: seen, private: priv });
      await done(r.label, r.ready, r.seasonId);
    },
  });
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
          : it!.title;
  const subtitle = !step
    ? undefined
    : step.kind === "ready"
      ? `${step.label} is on your shows`
      : step.kind === "name"
        ? "A show nobody here has added yet"
        : step.kind === "league"
          ? "Every game, week by week"
          : undefined;
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={title} subtitle={subtitle} tall={!step} hero={it?.hero} foot={it?.foot} back={it ? { label: "Back to search", onClick: () => setStep(null) } : undefined}>
      <div data-add-show={step ? step.kind : "search"}>
        {step?.kind === "ready" && <AddedReady seasonId={step.seasonId} onDone={() => onOpenChange(false)} />}
        {step && step.kind !== "ready" && !it && (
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
        {it?.body}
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
              action={async () => {
                const r = await watching.add({ name: step.name });
                await done(r.label, r.ready, r.seasonId);
              }}
              busyLabel="Adding…"
            >
              Add to my shows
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
