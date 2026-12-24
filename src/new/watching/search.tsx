"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, ChevronDown, Plus } from "lucide-react";
import { findShows, type Found } from "@/lib/find-shows";
import { nameKey, sameShow } from "@/lib/game/listing";
import { startsLine } from "@/lib/shelf";
import { useListingSearch, type CatalogSeason, type ListingHit } from "../data";
import { Face } from "../hub/channels/parts";
import { ShowArt } from "../ui/show-bar";

// Searching for a show (docs/PLAN-new-design.md step 10 part 1; the mock's refine.js addShowSheet): what's here (every
// show's seasons, from the catalog) and what's in the TV listings that isn't (TVmaze, through /api/listings/search), as you
// type, then "Add '<name>' as a new show" when nothing's called that. Add a show (sheets.tsx) adds what you tap; first
// run's search (welcome/first-run.tsx) picks it.

export type SearchRow =
  // One row a show, with the season most people mean (or the one typed). `more`: it has others to pick from; `ids`: every season of it that's here.
  | { kind: "season"; key: string; season: CatalogSeason; more: boolean; ids: string[]; title: string; sub: string; art: string | null; position: string; state: RowState }
  | { kind: "listing"; key: string; hit: ListingHit; title: string; sub: string; art: string | null; position: string; state: RowState };

/** On your list, set up as a game, the latest season of a show that's here, or not a game yet. */
export type RowState = "yours" | "ready" | "season" | "new";

const DAYS: Record<string, string> = { Mon: "Mondays", Tue: "Tuesdays", Wed: "Wednesdays", Thu: "Thursdays", Fri: "Fridays", Sat: "Saturdays", Sun: "Sundays" };

const country = (code: string | null) => (code && code !== "US" ? (code === "GB" ? "UK" : code) : null);

/** "Season 51 · Wednesdays", "Season 9 · Coming up", "Finished · ZT Two · UK" (a listing's network told apart; a show with one season says no season). */
export function seasonLine(s: CatalogSeason, more: boolean) {
  return [more ? s.season : null, whenLine(s), s.network, country(s.country)].filter(Boolean).join(" · ");
}
/** When it's on: all a card says under a name that has the season in it. */
export const whenLine = (s: CatalogSeason) =>
  s.status === "airing" ? (s.airsOn ? (DAYS[s.airsOn] ?? "On now") : "On now") : s.status === "upcoming" ? startsLine(s.premiere) : "Finished";

/** "2019 · Peacock", "2015 · ITV2 · UK": enough to tell shows with one name apart. */
export function listingLine(h: ListingHit) {
  return [h.year, h.network, country(h.country), h.running ? null : "ended"].filter(Boolean).join(" · ");
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** A show's row when it has more seasons than one: which is chosen for you, and that any can be picked. "Season 51 on now · pick any season". */
export function seasonsLine(f: Found<CatalogSeason>, mine: Set<string>, watching: string[]) {
  const s = f.season;
  if (mine.has(s.seasonId)) return `${s.season} is on your list · pick another`;
  if (watching.length) return `${watchedBy(watching)} ${s.season}`;
  const day = s.premiere ? `${MONTHS[Number(s.premiere.slice(5, 7)) - 1]} ${Number(s.premiere.slice(8, 10))}` : null;
  return `${s.season} ${s.status === "airing" ? "on now" : s.status === "completed" ? "finished" : day ? `starts ${day}` : "coming up"} · pick any season`;
}
/** "Theo and Ann watch", "Theo watches". */
const watchedBy = (who: string[]) => `${who.slice(0, 2).join(" and ")}${who.length > 2 ? ` and ${who.length - 2} more` : ""} ${who.length === 1 ? "watches" : "watch"}`;

/** A season here of a show an admin named before the listings came in, matched by name (and country). */
const namedAs = (s: CatalogSeason, hit: ListingHit) => s.tvmazeId == null && sameShow(s.show, hit);

/**
 * Does a show here stand for this listing (so it isn't shown twice)? One linked to it does, where every season it has can be picked from its row
 * (`picks`). Else one of its seasons does when it's on now or coming up, or the show has ended; otherwise the listing is offered too, as its latest
 * season. So a newer season than any here can always be added: The Challenge's 42 once only 37 was here (the user, 2026-11-01).
 */
function covered(hit: ListingHit, catalog: CatalogSeason[], picks: boolean) {
  return catalog.some((s) => (picks && s.tvmazeId === hit.tvmazeId) || ((s.tvmazeId === hit.tvmazeId || namedAs(s, hit)) && (s.status !== "completed" || !hit.running)));
}

/** A listing whose show is here already (linked to it, or by name): adding it follows that show's latest season. */
const known = (hit: ListingHit, catalog: CatalogSeason[]) => catalog.some((s) => s.tvmazeId === hit.tvmazeId || namedAs(s, hit));

/** `picks`: a tap asks which season (Add a show); without, it takes the row's (first run), so the row says which that is. */
export function useShowSearch(q: string, catalog: CatalogSeason[], mine: Set<string>, watchers?: (seasonId: string) => string[], picks = false) {
  const t = q.trim().toLowerCase();
  // The listings are asked once typing pauses (each answer sits in the edge cache, so a repeat costs nothing).
  const [asked, setAsked] = useState(q);
  useEffect(() => {
    const id = setTimeout(() => setAsked(q), 300);
    return () => clearTimeout(id);
  }, [q]);
  const listings = useListingSearch(asked);
  return useMemo(() => {
    if (!t) return { rows: [] as SearchRow[], exact: false, loading: false, unavailable: false };
    const found = findShows(catalog, t);
    const rows: SearchRow[] = found.map((f) => {
      const s = f.season;
      const who = watchers?.(s.seasonId) ?? [];
      const whole = picks && f.more && !f.named;
      // Two shows of one name are told apart by where they're on.
      const twin = found.some((o) => o !== f && !o.named && o.season.show === s.show);
      const where = [s.network, country(s.country)];
      return {
        kind: "season",
        key: s.seasonId,
        season: s,
        more: f.more,
        ids: f.all.map((x) => x.seasonId),
        // A show with one season has nothing to say about seasons.
        title: whole || !f.more ? s.show : s.label,
        sub: whole
          ? [seasonsLine(f, mine, who), ...(twin ? where : [])].filter(Boolean).join(" · ")
          : who.length && !mine.has(s.seasonId)
            ? [watchedBy(who), ...where].filter(Boolean).join(" · ")
            : seasonLine(s, f.more),
        art: s.artUrl,
        position: s.artPosition,
        // On your list with nothing else to add; a show with other seasons still has those.
        state: mine.has(s.seasonId) && !whole ? "yours" : s.ready ? "ready" : "new",
      };
    });
    for (const h of listings.data?.hits ?? []) {
      if (covered(h, catalog, picks)) continue;
      rows.push({ kind: "listing", key: `tv:${h.tvmazeId}`, hit: h, title: h.name, sub: listingLine(h), art: h.thumb, position: "center", state: known(h, catalog) ? "season" : "new" });
    }
    const key = nameKey(q);
    const exact = rows.some((r) => nameKey(r.kind === "season" ? r.season.show : r.hit.name) === key);
    return { rows, exact, loading: (asked !== q || listings.isFetching) && t.length >= 2, unavailable: !!listings.data?.unavailable };
  }, [t, q, asked, catalog, mine, watchers, picks, listings.data, listings.isFetching]);
}

/** What a row's tap does, at its end: Add, or that there's nothing left to. (Where it stands as a game, "Ready" or "Not a game yet", was the
 *  desk's word for it: whoever's adding a show to watch has no use for it.) */
export function RowEnd({ state }: { state: RowState }) {
  return state === "yours" ? (
    <span data-row-end="yours" className="flex-none text-detail text-muted-foreground">On your list</span>
  ) : (
    <span data-row-end="add" className="grid h-9 flex-none place-items-center rounded-full bg-foreground/10 px-4 text-body-small font-bold">Add</span>
  );
}

/** The rows, each a tap: its art, name, one line, and where it stands (or `picked` instead, in first run). `ringed`: the row the
 *  first-time tour's practice asks for (its key, or any season of its show's), ringed. */
export function SearchRows({ rows, onPick, picked, ringed }: { rows: SearchRow[]; onPick: (r: SearchRow) => void; picked?: Set<string>; ringed?: string }) {
  return (
    <div className="mt-1" data-search-results>
      {rows.map((r) => ({ r, ring: !!ringed && (r.key === ringed || (r.kind === "season" && r.ids.includes(ringed))) })).map(({ r, ring }) => (
        <button
          key={r.key}
          type="button"
          data-hit={r.title}
          data-hit-kind={r.kind}
          data-hit-season={r.kind === "season" ? r.season.label : undefined}
          data-practice-pick={ring || undefined}
          onClick={() => onPick(r)}
          className={`nd-press flex min-h-[76px] w-full items-center gap-3.5 border-b border-border py-2 text-left ${ring ? "relative z-[1] rounded-[3px] px-2 outline-2 outline-offset-2 outline-foreground" : ""}`}
        >
          <ShowArt seasonId={`search-${r.key}`} artUrl={r.art} name={r.title[0]} position={r.position} className="h-[60px] w-10 flex-none rounded-[3px] text-num" />
          <span className="min-w-0 flex-1">
            <b className="line-clamp-2 text-row font-bold leading-tight">{r.title}</b>
            <small className="mt-0.5 block truncate text-detail text-muted-foreground">{r.sub}</small>
          </span>
          {picked ? (
            picked.has(r.key) && <span className="type-kicker flex-none rounded-[2px] bg-chyron px-[7px] py-[3px] text-chyron-foreground">Picked</span>
          ) : (
            <RowEnd state={r.state} />
          )}
        </button>
      ))}
    </div>
  );
}

/** First run takes the season a row names, with nowhere to pick another: how to get one, once, where a show found has others. */
export function OtherSeasons({ rows }: { rows: SearchRow[] }) {
  const r = rows.find((x) => x.kind === "season" && x.more);
  if (!r || r.kind !== "season" || !r.season.seasonNumber) return null;
  return (
    <p data-other-seasons className="mt-3 text-detail text-muted-foreground">
      Another season? Type its number too: “{r.season.show} {Math.max(1, r.season.seasonNumber - 1)}”.
    </p>
  );
}

/** "Add '<name>' as a new show": nothing found is called that. */
export function AddNewBlock({ q, any, onPick }: { q: string; any: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      data-add-new={q.trim()}
      onClick={onPick}
      className="nd-press mt-3 flex min-h-16 w-full items-center gap-3 rounded-[4px] bg-secondary p-3 text-left"
    >
      <span className="grid size-10 flex-none place-items-center rounded-full bg-foreground/10">
        <Plus className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <b className="block text-body [overflow-wrap:anywhere]">Add &ldquo;{q.trim()}&rdquo; as a new show</b>
        <small className="block text-detail leading-snug text-muted-foreground">{any ? "Not one of these? " : ""}Added by name; its episodes come later</small>
      </span>
    </button>
  );
}

/** What the search is still doing, or couldn't. */
export function SearchNote({ loading, unavailable }: { loading: boolean; unavailable: boolean }) {
  if (!loading && !unavailable) return null;
  return (
    <p className="mt-3 text-detail text-muted-foreground" data-search-note>
      {loading ? "Looking in the TV listings…" : "The TV listings aren't answering right now, so these are the shows already here."}
    </p>
  );
}

/** TVmaze's data is CC BY-SA: credited, with a link back, wherever it's shown. */
export function ListingsCredit() {
  return (
    <p className="mt-4 text-center text-detail text-muted-foreground">
      TV listings from{" "}
      <a href="https://www.tvmaze.com" target="_blank" rel="noreferrer" className="font-semibold underline underline-offset-2">
        TVmaze
      </a>
    </p>
  );
}

/** A show to add before anything's typed: its poster, whole, with who here is on it standing on it, and Add under it, never on it, as on Home's week
 *  (hub/channels/below.tsx). Its name was written over the picture's own before. */
export function SuggestionCard({ title, sub, art, position, who = [], on, onClick }: { title: string; sub: string; art: string | null; position: string; who?: { id: string; name: string }[]; on: boolean; onClick: () => void }) {
  return (
    <button type="button" data-suggest={title} aria-label={[on ? title : `Add ${title}`, on ? "on your list" : sub].join(", ")} onClick={onClick} className="nd-press flex min-w-0 flex-col text-left">
      <span className="relative block">
        <ShowArt seasonId={`suggest-${title}`} artUrl={art} name={title} position={position} className="aspect-[2/3] w-full rounded-t-[4px] text-row" />
        {who.length > 0 && (
          <span aria-hidden className="absolute bottom-[38px] left-1.5 flex">
            {who.slice(0, 2).map((p, i) => (
              <Face key={p.id} p={{ ...p, you: false }} size={26} className={i ? "-ml-2" : ""} />
            ))}
          </span>
        )}
        <span aria-hidden className={`grid h-8 place-items-center rounded-b-[4px] text-body-small font-bold ${on ? "bg-foreground/[.05] text-muted-foreground" : "bg-foreground/[.13]"}`}>{on ? <Check className="size-4" strokeWidth={3} /> : "Add"}</span>
      </span>
      <b className="mt-2 line-clamp-2 text-body-small font-bold leading-tight">{title}</b>
      <small className="mt-0.5 line-clamp-2 text-detail leading-snug text-muted-foreground">{on ? "On your list" : sub}</small>
    </button>
  );
}

/** Shows found, in two groups (docs/design-round/search-first-view.md R1: a label every row shares is said once): the shows here, then
 *  the TV listings'. `limit` rows in all (three under a sports card), then
 *  "More shows · N". */
export function ShowGroups({ rows, limit, onMore, onFewer, onPick, picked, ringed }: { rows: SearchRow[]; limit: number; onMore: () => void; onFewer?: () => void; onPick: (r: SearchRow) => void; picked?: Set<string>; ringed?: string }) {
  const here = rows.filter((r) => r.kind === "season");
  const listed = rows.filter((r) => r.kind === "listing");
  const shownHere = here.slice(0, limit);
  const shownListed = listed.slice(0, Math.max(0, limit - shownHere.length));
  const hidden = rows.length - shownHere.length - shownListed.length;
  if (!rows.length) return null;
  return (
    <div data-show-groups>
      {shownHere.length > 0 && <GroupLabel>Shows</GroupLabel>}
      <SearchRows rows={shownHere} onPick={onPick} picked={picked} ringed={ringed} />
      {shownListed.length > 0 && <GroupLabel>{shownHere.length ? "More on TV" : "On TV"}</GroupLabel>}
      <SearchRows rows={shownListed} onPick={onPick} picked={picked} ringed={ringed} />
      {hidden > 0 && (
        <button type="button" data-more-shows onClick={onMore} className="nd-press flex min-h-12 w-full items-center gap-1 border-b border-border text-left text-body-small font-semibold text-muted-foreground">
          More shows · {hidden}
          <ChevronDown className="size-4" aria-hidden />
        </button>
      )}
      {hidden === 0 && onFewer && (
        <button type="button" data-fewer-shows onClick={onFewer} className="nd-press flex min-h-12 w-full items-center gap-1 border-b border-border text-left text-body-small font-semibold text-muted-foreground">
          Fewer shows
          <ChevronDown className="size-4 rotate-180" aria-hidden />
        </button>
      )}
    </div>
  );
}

const GroupLabel = ({ children }: { children: React.ReactNode }) => <p className="mb-0 mt-6 text-row font-bold">{children}</p>;

/** All · Shows · Sports: text tabs under the field, the chosen one in ink with an ink rule (B1's chosen-chip rule: never yellow). */
export function ScopeSwitch<S extends string>({ scope, onScope, scopes = [["all", "All"], ["shows", "Shows"], ["sports", "Sports"]] as [S, string][] }: { scope: S; onScope: (s: S) => void; scopes?: [S, string][] }) {
  return (
    <div role="group" aria-label="Search in" data-search-scopes className="mt-2 flex border-b border-border">
      {scopes.map(([k, label]) => (
        <button
          key={k}
          type="button"
          aria-pressed={scope === k}
          data-search-scope={k}
          onClick={() => onScope(k)}
          className={`nd-press relative h-11 px-3.5 text-row first:pl-1 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground ${scope === k ? "font-bold text-foreground after:absolute after:inset-x-3.5 after:bottom-[-1px] after:h-0.5 after:bg-foreground first:after:left-1" : "font-semibold text-muted-foreground"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
