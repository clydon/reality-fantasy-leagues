"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronLeft, KeyRound, Plus, Search, Tv, Users } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { logOutTo } from "@/lib/auth-client";
import { invitesLetIn } from "@/lib/signups";
import type { WayIn } from "@/lib/server/way-in";
import { saveEarlyAccess, saveFirstRun, useCatalog, useEarlyAccess, useListingSeason, type CatalogSeason } from "../data";
import { HEARD, OTHER_MAX, SHOW_MAX, SHOWS_MAX, type EarlyAccessAnswers, type HeardKey } from "@/lib/early-access";
import { GROUP, PICKED, ROW, Radio } from "../couch/gallery-bold/parts";
import { JoinCouchSheet, NewCouchSheet } from "../couch/couch-sheets";
import { useNav } from "../nav";
import { paths, START_STEPS } from "../routes";
import { Btn } from "../ui/parts";
import { WhereRow, type WhereSeason } from "../watching/where";
import { Sheet } from "../ui/sheet";
import { ShowArt } from "../ui/show-bar";
import { toast } from "../ui/toast";
import { followsOf, listingKey, nameKeyOf, whereCap, writeFirstRun, type ExtraPick, type FirstRunPicks } from "../way-in";
import { AddNewBlock, ListingsCredit, SearchNote, ShowGroups, useShowSearch } from "../watching/search";
import { pickKey, SportsCard, SportsRows, useRankedSports, useTeamSearch, type Picking, type TeamPick } from "../sports/search";
import { TeamMark, teamBg } from "../sports/parts";
import { AccountForm, CheckEmail, GoogleButton, OrLine, UsernameSheet } from "./account";
import { firstRunChanged, forgetFirstRun, useFirstRun, useHydrated } from "./hooks";

// First run (/start/1..4, docs/PLAN-new-design.md step 9 part 2; the mock's landing.js startRoute): shows first, the
// account third. 1 What are you watching (the catalog's seasons on now or coming up, and a search over every season set
// up so far; any other show is step 10's Add a show), 2 Where are you in them (a stepper each, never past what's aired),
// 3 Save your shows (making the account; skipped when you're signed in), 4 Bring your people (start a couch, join one
// with a code, or just you). The picks wait on this device (way-in.ts) until there's an account, then go to
// POST /api/me/first-run, which follows each season with where you are and makes the new design the one you open on.
// An account still waiting to get in (early access: the desk's Who gets in) answers two questions at step 4 (which shows it
// would make a game of, where it heard about us: src/lib/server/early-access.ts), then is told it's on the list; an invite
// code lets it in when the desk says invites do, questions or not.

const STEPS = [
  { title: "What are\nyou watching?", line: "Pick as many as you like. Play them with friends, or just follow along." },
  { title: "Where are\nyou in them?", line: "We only ever show what you've seen. No spoilers, ever." },
  { title: "Save your\nshows", line: "Free. So we remember where you are, on any phone, and never spoil a thing." },
  { title: "Bring your\npeople?", line: "Games are better with friends. A couch is your group: everyone you play every show with." },
];

const DAYS: Record<string, string> = { Mon: "Mondays", Tue: "Tuesdays", Wed: "Wednesdays", Thu: "Thursdays", Fri: "Fridays", Sat: "Saturdays", Sun: "Sundays" };
const status = (s: CatalogSeason) =>
  s.status === "airing" ? (s.airsOn ? (DAYS[s.airsOn] ?? "On now") : "On now") : s.status === "upcoming" ? "Coming up" : "Finished";

export function StartScreen({ step, way, error }: { step: number; way: WayIn; error: string | null }) {
  const nav = useNav();
  const router = useRouter();
  const catalog = useCatalog().data?.seasons ?? null;
  const picks = useFirstRun();
  const loaded = useHydrated();
  // A change keeps the picks from the TV listings and by name (step 10) unless it says otherwise.
  const update = (p: Omit<FirstRunPicks, "at">) => {
    writeFirstRun({ extra: picks.extra, teams: picks.teams, ...p });
    firstRunChanged();
  };
  const byId = useMemo(() => new Map((catalog ?? []).map((s) => [s.seasonId, s])), [catalog]);
  const chosen = picks.picked.filter((id) => byId.has(id) || !!picks.extra?.[id]);

  // Signed out, the last step is the account; signed in, there's no account step.
  useEffect(() => {
    if (!way.me && step === START_STEPS) router.replace(paths.start(3));
  }, [way.me, step, router]);

  return (
    <div className="flex min-h-dvh flex-col px-4 pb-[calc(112px+env(safe-area-inset-bottom,0px))]" data-first-run={step}>
      <header className="-mx-1.5 flex h-14 items-center gap-3 pt-[env(safe-area-inset-top,0px)]">
        {step < START_STEPS ? (
          <button
            type="button"
            aria-label="Back"
            onClick={() => (step > 1 ? nav.back(paths.start(step - 1)) : nav.back(way.me ? paths.home : paths.welcome))}
            className="grid size-11 place-items-center rounded-[3px]"
          >
            <ChevronLeft className="size-5" aria-hidden />
          </button>
        ) : (
          <span className="w-11" />
        )}
        <div className="flex flex-1 gap-1.5" aria-hidden>
          {Array.from({ length: START_STEPS }, (_, i) => (
            <i key={i} className={`h-1 flex-1 rounded-full ${i < step ? "bg-chyron-line" : "bg-secondary"}`} />
          ))}
        </div>
        <span className="pr-1.5 text-[13px] font-semibold text-muted-foreground">
          {step} of {START_STEPS}
        </span>
      </header>
      {step === 1 && <PickShows catalog={catalog} picks={picks} update={update} openSearch={loaded && new URLSearchParams(window.location.search).has("search")} onNext={() => nav.push(paths.start(chosen.length ? 2 : 3))} />}
      {step === 2 && <WhereYouAre catalog={catalog} byId={byId} chosen={chosen} picks={picks} update={update} loaded={loaded} way={way} />}
      {step === 3 && <SaveShows way={way} chosen={chosen} byId={byId} picks={picks} error={error} />}
      {step === START_STEPS && way.me && <YourPeople way={way} picks={picks} byId={byId} loaded={loaded} catalogReady={!!catalog} />}
    </div>
  );
}

function Heading({ step }: { step: number }) {
  const s = STEPS[step - 1];
  return (
    <>
      <h1 className="type-caption mt-3 whitespace-pre-line text-[46px] leading-[.9]">{s.title}</h1>
      <p className="mt-2.5 text-[15px] leading-[1.45] text-muted-foreground">{s.line}</p>
    </>
  );
}

/** The step's one button, at the foot of the phone over a fade. */
function Foot({ children }: { children: React.ReactNode }) {
  return (
    <div className="nd-fixed-x fixed bottom-0 z-10 bg-[linear-gradient(transparent,var(--background)_30%)] px-4 pb-[calc(20px+env(safe-area-inset-bottom,0px))] pt-3">{children}</div>
  );
}

// ---------- 1: what are you watching ----------

function PickShows({
  catalog,
  picks,
  update,
  openSearch,
  onNext,
}: {
  catalog: CatalogSeason[] | null;
  picks: FirstRunPicks;
  update: (p: Omit<FirstRunPicks, "at">) => void;
  openSearch: boolean;
  onNext: () => void;
}) {
  const [searching, setSearching] = useState(false);
  const opened = useRef(false);
  useEffect(() => {
    if (openSearch && !opened.current) {
      opened.current = true;
      setSearching(true);
    }
  }, [openSearch]);
  const on = new Set(picks.picked);
  const toggle = (id: string) => {
    const picked = on.has(id) ? picks.picked.filter((x) => x !== id) : [...picks.picked, id];
    update({ picked, where: { ...picks.where, [id]: picks.where[id] ?? 0 } });
  };
  // A show from the TV listings, or one typed in: picked with its name and art kept on the device (step 10).
  const pickExtra = (key: string, e: ExtraPick) => {
    if (on.has(key)) return;
    update({ picked: [...picks.picked, key], where: { ...picks.where, [key]: 0 }, extra: { ...picks.extra, [key]: e } });
  };
  // Teams and leagues (B3): picked by their key, kept beside the shows, followed once there's an account.
  const teams = picks.teams ?? {};
  const picking: Picking = {
    has: (k) => !!teams[k],
    toggle: (t: TeamPick) => {
      const k = pickKey(t);
      const next = { ...teams };
      if (next[k]) delete next[k];
      else {
        next[k] = t.kind === "team" ? { league: t.league, team: t.team, name: t.name, abbr: t.abbr ?? null, color: t.color ?? null } : { league: t.league, name: t.leagueName };
        toast(`${t.kind === "team" ? t.name : t.leagueName} picked`);
      }
      update({ picked: picks.picked, where: picks.where, teams: next });
    },
  };
  // The wall, then anything found by searching that isn't on it.
  const shown = catalog ? [...catalog.filter((s) => s.wall), ...catalog.filter((s) => !s.wall && on.has(s.seasonId))] : null;
  const extras = picks.picked.filter((id) => picks.extra?.[id]);
  const n = (catalog ? picks.picked.filter((id) => catalog.some((s) => s.seasonId === id) || picks.extra?.[id]).length : 0) + Object.keys(teams).length;
  return (
    <>
      <Heading step={1} />
      <button
        type="button"
        data-search-shows
        onClick={() => setSearching(true)}
        className="mt-[18px] flex h-[50px] w-full items-center gap-2.5 rounded-[3px] bg-card px-3.5 text-left text-[15px] text-muted-foreground outline-1 -outline-offset-1 outline-input"
      >
        <Search className="size-[18px]" aria-hidden />
        Search shows and teams
      </button>
      <div className="mt-3 grid grid-cols-2 gap-2.5" data-show-wall>
        {shown === null
          ? Array.from({ length: 4 }, (_, i) => <span key={i} aria-busy className="aspect-[3/4] animate-pulse rounded-[4px] bg-card" />)
          : shown.map((s) => (
              <button
                key={s.seasonId}
                type="button"
                data-pick={s.label}
                aria-pressed={on.has(s.seasonId)}
                onClick={() => toggle(s.seasonId)}
                className={`relative isolate flex aspect-[3/4] flex-col justify-end overflow-hidden rounded-[4px] p-2.5 text-left text-white transition-[transform,box-shadow] duration-300 ${
                  on.has(s.seasonId) ? "scale-[.97] shadow-[0_0_0_3px_var(--chyron-line)]" : ""
                }`}
              >
                <ShowArt seasonId={s.seasonId} artUrl={s.artUrl} name={s.show} position={s.artPosition} className="absolute inset-0 -z-[2] size-full" />
                <span aria-hidden className="absolute inset-0 -z-[1] bg-[linear-gradient(180deg,transparent_40%,rgba(10,8,14,.92))]" />
                <span
                  aria-hidden
                  className={`absolute right-2 top-2 grid size-[30px] place-items-center rounded-full transition-all duration-300 ${on.has(s.seasonId) ? "scale-110 bg-chyron text-chyron-foreground" : "bg-[rgba(10,8,14,.55)] text-transparent"}`}
                >
                  <Check className="size-4" strokeWidth={3} />
                </span>
                <b className="type-caption text-[20px]">{s.show}</b>
                <small className="text-[12px] opacity-85">
                  {s.season} · {status(s)}
                </small>
              </button>
            ))}
        {shown &&
          extras.map((id) => (
            <button
              key={id}
              type="button"
              data-pick={picks.extra![id].name}
              aria-pressed
              onClick={() => toggle(id)}
              className="relative isolate flex aspect-[3/4] scale-[.97] flex-col justify-end overflow-hidden rounded-[4px] p-2.5 text-left text-white shadow-[0_0_0_3px_var(--chyron-line)]"
            >
              <ShowArt seasonId={`extra-${id}`} artUrl={picks.extra![id].artUrl} name={picks.extra![id].name} className="absolute inset-0 -z-[2] size-full" />
              <span aria-hidden className="absolute inset-0 -z-[1] bg-[linear-gradient(180deg,transparent_40%,rgba(10,8,14,.92))]" />
              <span aria-hidden className="absolute right-2 top-2 grid size-[30px] scale-110 place-items-center rounded-full bg-chyron text-chyron-foreground">
                <Check className="size-4" strokeWidth={3} />
              </span>
              <b className="type-caption text-[20px]">{picks.extra![id].name}</b>
              <small className="text-[12px] opacity-85">{id.startsWith("tv:") ? "From the TV listings" : "Added by name"} · not a game yet</small>
            </button>
          ))}
        {shown &&
          Object.entries(teams).map(([k, t]) => (
            <button
              key={k}
              type="button"
              data-pick={t.name}
              data-pick-team={k}
              aria-pressed
              onClick={() => picking.toggle(t.team ? { kind: "team", league: t.league, team: t.team, name: t.name } : { kind: "league", league: t.league, leagueName: t.name })}
              className="relative isolate flex aspect-[3/4] scale-[.97] flex-col justify-end overflow-hidden rounded-[4px] bg-card p-2.5 text-left shadow-[0_0_0_3px_var(--chyron-line)]"
              style={t.color ? { background: `linear-gradient(160deg, ${teamBg(t.color)} 0%, ${teamBg(t.color)} 45%, var(--card) 100%)` } : undefined}
            >
              <span className="absolute left-2.5 top-2.5">
                {t.team ? <TeamMark abbr={t.abbr ?? t.name.slice(0, 3)} color={t.color} size="lg" /> : <span className="type-caption grid size-16 place-items-center rounded-[6px] bg-secondary text-[20px]">{t.name.slice(0, 4)}</span>}
              </span>
              <span aria-hidden className="absolute right-2 top-2 grid size-[30px] scale-110 place-items-center rounded-full bg-chyron text-chyron-foreground">
                <Check className="size-4" strokeWidth={3} />
              </span>
              <b className="type-caption text-[20px]">{t.name}</b>
              <small className="text-[12px] text-muted-foreground">{t.team ? "A team to follow" : "A league to follow"}</small>
            </button>
          ))}
        {shown && (
          <button
            type="button"
            onClick={() => setSearching(true)}
            className="flex aspect-[3/4] flex-col items-center justify-center gap-1.5 rounded-[4px] bg-card text-center outline-2 -outline-offset-2 outline-dashed outline-input"
          >
            <Search className="size-6" aria-hidden />
            <b className="type-caption text-[20px]">Something else</b>
            <small className="text-[12px] text-muted-foreground">Any show at all</small>
          </button>
        )}
      </div>
      <SearchSheet
        open={searching}
        onOpenChange={setSearching}
        catalog={catalog ?? []}
        picked={on}
        picking={picking}
        onPick={(s) => {
          if (!on.has(s.seasonId)) toggle(s.seasonId);
          setSearching(false);
          toast(`${s.label} added`);
        }}
        onPickExtra={(key, e) => {
          pickExtra(key, e);
          setSearching(false);
          toast(`${e.name} added`);
        }}
      />
      <Foot>
        <Btn tone="must" wide className="type-caption h-14 text-[20px]" disabled={!n} data-next onClick={onNext}>
          {n ? `Next · ${n} picked` : "Pick at least one"}
        </Btn>
      </Foot>
    </>
  );
}

/** Search every show (the catalog's seasons) and the TV listings, or add one by name (step 10's search: watching/search.tsx). */
function SearchSheet({
  open,
  onOpenChange,
  catalog,
  picked,
  picking,
  onPick,
  onPickExtra,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  catalog: CatalogSeason[];
  picked: Set<string>;
  picking: Picking;
  onPick: (s: CatalogSeason) => void;
  onPickExtra: (key: string, e: ExtraPick) => void;
}) {
  const [q, setQ] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => input.current?.focus(), 320);
    return () => clearTimeout(t);
  }, [open]);
  const t = q.trim().toLowerCase();
  const none = useMemo(() => new Set<string>(), []);
  const search = useShowSearch(q, catalog, none);
  // Teams and leagues too (docs/PLAN-sports-couch.md B3, BACKLOG 43): Add's card and rows, picked instead of followed.
  const teams = useTeamSearch(q);
  const ranked = useRankedSports(teams.data);
  const hereFirst = search.rows.some((r) => r.kind === "season");
  const [more, setMore] = useState(false);
  const wall = catalog.filter((s) => s.wall);
  const pickRow = (r: (typeof search.rows)[number]) => (r.kind === "season" ? onPick(r.season) : onPickExtra(listingKey(r.hit.tvmazeId), { name: r.hit.name, artUrl: r.hit.thumb }));
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Find a show or team" subtitle="Shows, teams and leagues." tall>
      <label className="flex h-[50px] items-center gap-2.5 rounded-[3px] bg-background px-3 outline-2 -outline-offset-2 outline-chyron-line">
        <Search className="size-[18px] text-muted-foreground" aria-hidden />
        <input ref={input} data-search-input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Shows, teams, leagues" autoComplete="off" aria-label="Search shows, teams and leagues" className="h-full flex-1 bg-transparent text-[16px] outline-none" />
      </label>
      {!t ? (
        <>
          <p className="type-caption mb-1 mt-4 text-[13px] tracking-[0.06em] text-muted-foreground">On now and coming up</p>
          <div className="mt-1" data-search-results>
            {wall.map((s) => (
              <button key={s.seasonId} type="button" data-hit={s.label} onClick={() => onPick(s)} className="nd-press flex min-h-16 w-full items-center gap-3 border-b border-border text-left">
                <ShowArt seasonId={`search-${s.seasonId}`} artUrl={s.artUrl} name={s.show[0]} position={s.artPosition} className="size-12 flex-none rounded-[3px] text-[22px]" />
                <span className="min-w-0 flex-1">
                  <b className="block truncate text-[16px]">{s.label}</b>
                  <small className="text-[12px] text-muted-foreground">
                    {s.season} · {status(s)}
                  </small>
                </span>
                {picked.has(s.seasonId) && <span className="type-caption flex-none rounded-[2px] bg-chyron px-[7px] py-[3px] text-[11px] tracking-[0.05em] text-chyron-foreground">Picked</span>}
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          {!hereFirst && <SportsCard ranked={ranked} onOpen={picking.toggle} pick={picking} />}
          {!hereFirst && ranked.lead && <SportsRows ranked={ranked} onOpen={picking.toggle} pick={picking} loading={teams.loading} failed={teams.failed} retry={teams.retry} />}
          <ShowGroups
            rows={search.rows}
            limit={hereFirst || more ? Infinity : ranked.card || ranked.lead ? 3 : ranked.teams.length || ranked.leagues.length || ranked.tours.length ? 5 : Infinity}
            onMore={() => setMore(true)}
            onFewer={more ? () => setMore(false) : undefined}
            picked={picked}
            onPick={pickRow}
          />
          <SearchNote loading={search.loading} unavailable={search.unavailable} />
          {hereFirst && <SportsCard ranked={ranked} onOpen={picking.toggle} pick={picking} />}
          {!(!hereFirst && ranked.lead) && <SportsRows ranked={ranked} onOpen={picking.toggle} pick={picking} loading={teams.loading} failed={teams.failed} retry={teams.retry} />}
          {!search.exact && !ranked.card && !search.loading && !teams.loading && t.length >= 2 && (
            <AddNewBlock q={q} any={search.rows.length > 0} onPick={() => onPickExtra(nameKeyOf(q), { name: q.trim().replace(/\s+/g, " "), artUrl: null })} />
          )}
        </>
      )}
      <ListingsCredit />
    </Sheet>
  );
}

// ---------- 2: where are you in them ----------

function WhereYouAre({
  catalog,
  byId,
  chosen,
  picks,
  update,
  loaded,
  way,
}: {
  catalog: CatalogSeason[] | null;
  byId: Map<string, CatalogSeason>;
  chosen: string[];
  picks: FirstRunPicks;
  update: (p: Omit<FirstRunPicks, "at">) => void;
  loaded: boolean;
  way: WayIn;
}) {
  const nav = useNav();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  // Saved and on the way to your people: the picks are cleared, which mustn't send you back to the shows.
  const saved = useRef(false);
  // Nothing picked (a reload on a new phone): back to the shows.
  useEffect(() => {
    if (!saved.current && loaded && catalog && !chosen.length) router.replace(paths.start(Object.keys(picks.teams ?? {}).length ? 3 : 1));
  }, [loaded, catalog, chosen.length, router, picks.teams]);
  return (
    <>
      <Heading step={2} />
      <div className="mt-[18px] border-t border-border">
        {chosen.map((id) => {
          const onChange = (n: number) => update({ picked: picks.picked, where: { ...picks.where, [id]: n } });
          const s = byId.get(id);
          if (!s) return <ExtraWhere key={id} id={id} e={picks.extra![id]} seen={picks.where[id] ?? 0} onChange={onChange} />;
          return <WhereRow key={id} s={s} seen={Math.min(picks.where[id] ?? 0, whereCap(s.aired))} onChange={onChange} />;
        })}
      </div>
      <Foot>
        <Btn
          tone="must"
          wide
          className="type-caption h-14 text-[20px]"
          data-next
          disabled={busy || !chosen.length}
          onClick={async () => {
            if (!way.me) return nav.push(paths.start(3));
            // Signed in already: saved now, and on to your people.
            setBusy(true);
            try {
              await saveFirstRun(followsOf({ ...picks, picked: chosen }, (sid) => byId.get(sid)?.aired), teamsOf(picks));
              saved.current = true;
              forgetFirstRun();
              nav.push(paths.start(START_STEPS));
            } catch (e) {
              toast.quiet((e as Error).message);
              setBusy(false);
            }
          }}
        >
          {busy ? "Saving…" : "Next"}
        </Btn>
      </Foot>
    </>
  );
}

/** Where you are in a show from the TV listings (read from its listing: how much has aired), or one added by name (no
 *  episodes yet, so nothing to set). */
function ExtraWhere({ id, e, seen, onChange }: { id: string; e: ExtraPick; seen: number; onChange: (n: number) => void }) {
  const tv = id.startsWith("tv:") ? Number(id.slice(3)) : null;
  const { data } = useListingSeason(tv);
  const season = data?.season ?? null;
  const s: WhereSeason = {
    seasonId: id,
    label: season ? `${e.name} ${season.number}` : e.name,
    show: e.name,
    artUrl: e.artUrl,
    artPosition: "center",
    aired: tv == null || !data ? 0 : (season?.aired ?? 0),
    status: season?.status ?? "upcoming",
    premiere: season?.premiere ?? null,
  };
  if (tv != null && !data) return <div aria-busy className="my-2 h-[60px] animate-pulse rounded-[3px] bg-card" />;
  return <WhereRow s={s} seen={Math.min(seen, whereCap(s.aired))} onChange={onChange} line={tv == null ? "Added by name: its episodes come later" : undefined} />;
}

// ---------- 3: save your shows (the account) ----------

function SaveShows({ way, chosen, byId, picks, error }: { way: WayIn; chosen: string[]; byId: Map<string, CatalogSeason>; picks: FirstRunPicks; error: string | null }) {
  const router = useRouter();
  const [check, setCheck] = useState<string | null>(null);
  // Signed in (back from Google, or here by the address): nothing to make; your people next.
  useEffect(() => {
    if (way.me) router.replace(paths.start(START_STEPS));
  }, [way.me, router]);
  const n = chosen.length;
  const art = chosen.slice(0, 4).map((id) => byId.get(id) ?? { seasonId: id, artUrl: picks.extra?.[id]?.artUrl ?? null, show: picks.extra?.[id]?.name ?? "?", artPosition: "center" });
  const next = paths.start(START_STEPS);
  return (
    <>
      <Heading step={3} />
      <div className="mt-[18px] flex flex-col gap-2.5">
        {n > 0 && (
          <div className="flex items-center gap-2.5 rounded-[4px] bg-card px-3 py-2.5" data-saving={n}>
            <span className="flex">
              {art.map((s) => (
                <ShowArt key={s.seasonId} seasonId={`why-${s.seasonId}`} artUrl={s.artUrl} name={s.show[0]} position={s.artPosition} className="-mr-2 h-10 w-[30px] rounded-[2px] text-[14px] shadow-[0_0_0_2px_var(--card)]" />
              ))}
            </span>
            <small className="ml-2 text-[13px] leading-snug text-muted-foreground">
              <b className="text-foreground">
                {n} show{n > 1 ? "s" : ""}
              </b>{" "}
              and where you are in each
            </small>
          </div>
        )}
        {error && (
          <p role="alert" className="text-[14px] font-semibold text-live">
            Couldn&rsquo;t sign in with Google. Try again, or make an account below.
          </p>
        )}
        {check ? (
          <CheckEmail email={check} line="Open it on this phone and your shows come with you." />
        ) : (
          <>
            {way.google && (
              <>
                <GoogleButton callbackURL={next} errorCallbackURL={`${paths.start(3)}?error=google`} />
                <OrLine />
              </>
            )}
            <AccountForm
              callbackURL={next}
              onMade={async (m) => {
                if ("checkEmail" in m) return setCheck(m.checkEmail);
                try {
                  await saveFirstRun(followsOf({ ...picks, picked: chosen }, (sid) => byId.get(sid)?.aired), teamsOf(picks));
                  forgetFirstRun();
                } catch {
                  /* kept on the device: step 4 saves them */
                }
                // A full load: the pages read who's signed in on the server.
                window.location.assign(next);
              }}
            />
          </>
        )}
        <p className="mt-1 text-center text-[13px] leading-normal text-muted-foreground">
          Already have an account?{" "}
          <a href={paths.signin(next)} className="font-bold text-foreground underline underline-offset-[3px]">
            Sign in
          </a>
        </p>
      </div>
    </>
  );
}

// ---------- 4: bring your people ----------

function Choice({ icon: Icon, title, line, quiet, onClick, ...rest }: { icon: typeof Users; title: string; line: string; quiet?: boolean; onClick: () => void; [k: `data-${string}`]: string | boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      {...rest}
      className={`nd-press mb-2.5 flex min-h-[82px] w-full items-center gap-3.5 rounded-[4px] px-3.5 text-left outline-1 -outline-offset-1 outline-border ${quiet ? "" : "bg-card"}`}
    >
      <span className={`grid size-12 flex-none place-items-center rounded-[3px] ${quiet ? "bg-secondary" : "bg-chyron text-chyron-foreground"}`}>
        <Icon className="size-5" aria-hidden />
      </span>
      <span>
        <b className="block text-[17px]">{title}</b>
        <small className="text-[13px] leading-[1.4] text-muted-foreground">{line}</small>
      </span>
    </button>
  );
}

function YourPeople({ way, picks, byId, loaded, catalogReady }: { way: WayIn; picks: FirstRunPicks; byId: Map<string, CatalogSeason>; loaded: boolean; catalogReady: boolean }) {
  const nav = useNav();
  const me = way.me!;
  const [sheet, setSheet] = useState<"new" | "join" | null>(null);
  const [named, setNamed] = useState(!!me.username);
  // Back from Google or an emailed link: the shows still on this device are saved now.
  const saved = useRef(false);
  useEffect(() => {
    if (!loaded || !catalogReady || saved.current || (!picks.picked.length && !Object.keys(picks.teams ?? {}).length)) return;
    saved.current = true;
    saveFirstRun(followsOf(picks, (sid) => byId.get(sid)?.aired), teamsOf(picks))
      .then(() => forgetFirstRun())
      .catch(() => {
        saved.current = false;
      });
  }, [loaded, catalogReady, picks, byId]);
  const waiting = !me.approved;
  const asked = useEarlyAccess(waiting);
  const [changing, setChanging] = useState(false);
  // The shows they picked on this phone (gone from it once saved, so the server's follows fill in after).
  const picked = picks.picked.map((id) => byId.get(id)?.show ?? picks.extra?.[id]?.name).filter((n): n is string => !!n);
  const answers = asked.data?.answers ?? null;
  return (
    <>
      {waiting && !asked.data ? (
        <div aria-busy className="mt-3 h-[220px] animate-pulse rounded-[4px] bg-card" />
      ) : waiting && (!answers || changing) ? (
        <EarlyAccessQuestions
          suggested={[...picked, ...(asked.data?.watching ?? [])]}
          initial={answers}
          onSaved={() => setChanging(false)}
          after={
            <div className="mt-6 flex flex-col items-start">
              {invitesLetIn(way.signups) && (
                <button type="button" data-choice="join" onClick={() => setSheet("join")} className="min-h-11 text-[14px] leading-snug text-muted-foreground">
                  Got an invite code? <span className="font-bold text-foreground underline underline-offset-[3px]">Join a friend&rsquo;s couch</span>
                </button>
              )}
              <button type="button" onClick={() => logOutTo(paths.welcome)} className="min-h-11 text-[14px] font-bold underline underline-offset-[3px]">
                Sign out
              </button>
            </div>
          }
        />
      ) : waiting ? (
        <div data-waiting>
          <h1 className="type-caption mt-3 text-[46px] leading-[.9]">
            You&rsquo;re on
            <br />
            the list
          </h1>
          <p className="mt-2.5 text-[15px] leading-[1.45] text-muted-foreground">
            We&rsquo;re letting people in a few at a time. Your shows are saved, and where you are in each.
          </p>
          {answers && (
            <p data-asked className="mt-4 rounded-[4px] bg-card px-3.5 py-3 text-[15px] leading-[1.45]">
              <span className="text-muted-foreground">You&rsquo;d make a game of </span>
              <b>{listOf(answers.shows)}</b>.{" "}
              <button type="button" data-asked-change onClick={() => setChanging(true)} className="-my-2 inline-flex min-h-11 items-center font-bold underline underline-offset-[3px]">
                Change
              </button>
            </p>
          )}
          {invitesLetIn(way.signups) ? (
            <>
              <p className="mt-5 text-[15px] leading-[1.45]">Got an invite code from a friend? It lets you straight in.</p>
              <div className="mt-4">
                <Choice icon={KeyRound} title="Join a friend's couch" line="Type the code they sent" data-choice="join" onClick={() => setSheet("join")} />
              </div>
            </>
          ) : (
            <p className="mt-5 text-[15px] leading-[1.45]">Once you&rsquo;re in, signing in takes you straight to your shows.</p>
          )}
          <Btn wide className="mt-3" onClick={() => logOutTo(paths.welcome)}>
            Sign out
          </Btn>
        </div>
      ) : (
        <div data-people>
          <Heading step={START_STEPS} />
          <div className="mt-[18px]">
            <Choice icon={Users} title="Start a couch" line="Name it, get a code, send it to your group" data-choice="new" onClick={() => setSheet("new")} />
            <Choice icon={KeyRound} title="Join a friend's couch" line="Got a code? Pull up a seat" data-choice="join" onClick={() => setSheet("join")} />
            <Choice icon={Tv} quiet title="Just me for now" line="Follow your shows, rate episodes, watch along. Invite anyone later." data-choice="solo" onClick={() => nav.push(paths.home)} />
          </div>
        </div>
      )}
      {!waiting && <NewCouchSheet open={sheet === "new"} onOpenChange={(o) => !o && setSheet(null)} />}
      <JoinCouchSheet open={sheet === "join"} onOpenChange={(o) => !o && setSheet(null)} />
      <UsernameSheet open={!named} email={me.email} onDone={() => setNamed(true)} />
    </>
  );
}

/** "A", "A and B", "A, B and C". */
const listOf = (names: string[]) => (names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);

const keyOf = (name: string) => name.replace(/\s+/g, " ").trim().toLowerCase();

/** `names` with any of `more` it hasn't got (by keyOf) added at the end; the same array when there's nothing new. */
function mergeNames(names: string[], more: string[]): string[] {
  const have = new Set(names.map(keyOf));
  const add: string[] = [];
  for (const raw of more) {
    const name = raw.replace(/\s+/g, " ").trim();
    if (!name || have.has(keyOf(name))) continue;
    have.add(keyOf(name));
    add.push(name);
  }
  return add.length ? [...names, ...add] : names;
}

/**
 * Early access's two questions, before an account waiting to get in is told it's on the list (src/lib/server/early-access.ts;
 * the user, 2026-12-07: both required, and shows, plural, so they think of more than one). The shows they follow come chosen
 * (the likely answer); any other is typed in and joins them, chosen. Where they heard about us is one connected group, and
 * "Somewhere else" asks where. The step's one button waits for a show and a place, and says what's missing until then.
 */
function EarlyAccessQuestions({ suggested, initial, onSaved, after }: { suggested: string[]; initial: EarlyAccessAnswers | null; onSaved: () => void; after: React.ReactNode }) {
  const client = useQueryClient();
  // Every show offered, in the order first seen: their answer's, the ones they follow, then any typed. A name once offered
  // stays (the phone's picks are forgotten once saved, so they mustn't take their chips with them): new ones are merged in
  // as they arrive, while rendering (React's "adjusting state when a prop changes").
  const [known, setKnown] = useState<string[]>(() => mergeNames(initial?.shows ?? [], suggested));
  const merged = mergeNames(known, suggested);
  if (merged !== known) setKnown(merged);
  // What they've chosen or turned off; otherwise everything offered is chosen, or, changing an answer, what it said.
  const [choice, setChoice] = useState<Record<string, boolean>>({});
  const said = new Set((initial?.shows ?? []).map(keyOf));
  const isOn = (name: string) => choice[keyOf(name)] ?? (initial ? said.has(keyOf(name)) : true);
  const [typed, setTyped] = useState("");
  const [heard, setHeard] = useState<HeardKey | null>(initial?.heard ?? null);
  const [other, setOther] = useState(initial?.heardOther ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const otherRef = useRef<HTMLInputElement>(null);

  const shows = known.filter(isOn);
  const full = shows.length >= SHOWS_MAX;
  const missing = !shows.length ? (heard ? "Pick or add a show." : "Pick or add a show, then say where you heard about us.") : !heard ? "Say where you heard about us." : null;

  const toggle = (name: string) => setChoice((c) => ({ ...c, [keyOf(name)]: !isOn(name) }));
  const add = () => {
    const name = typed.replace(/\s+/g, " ").trim();
    if (!name || full) return;
    const k = keyOf(name);
    setKnown((ks) => mergeNames(ks, [name]));
    setChoice((c) => ({ ...c, [k]: true }));
    setTyped("");
  };
  const send = async () => {
    if (missing || saving) return;
    setSaving(true);
    setError(null);
    try {
      const { answers } = await saveEarlyAccess({ shows, heard: heard!, heardOther: heard === "other" ? other.trim() || null : null });
      client.setQueryData(["new-design", "early-access"], (d: { watching: string[] } | undefined) => ({ watching: d?.watching ?? [], answers }));
      onSaved();
    } catch (e) {
      setError((e as Error).message || "Couldn't save that. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div data-early-access>
      <h1 className="type-caption mt-3 text-[46px] leading-[.9]">
        Almost on
        <br />
        the list
      </h1>
      <p className="mt-2.5 text-[15px] leading-[1.45] text-muted-foreground">Two quick questions, so your shows are ready when you get in.</p>

      <fieldset className="mt-7">
        <legend className="text-[17px] font-semibold leading-snug">Which shows would you make a game of?</legend>
        <p className="mt-1 text-[14px] leading-snug text-muted-foreground">
          {known.length ? "The ones you follow are picked. Add any others, sports too." : "Any shows or sports, as many as you like."}
        </p>
        {known.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2" data-ea-shows>
            {known.map((name) => {
              const on = isOn(name);
              return (
                <button
                  key={keyOf(name)}
                  type="button"
                  aria-pressed={on}
                  data-ea-show={name}
                  disabled={!on && full}
                  onClick={() => toggle(name)}
                  className={`flex min-h-11 max-w-full items-center gap-1.5 rounded-[3px] py-2 pr-3.5 pl-2.5 text-left text-[15px] font-semibold leading-tight transition-colors duration-150 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-chyron-line disabled:opacity-50 ${on ? PICKED : "bg-secondary text-muted-foreground outline-1 -outline-offset-1 outline-input"}`}
                >
                  {on ? <Check className="size-4 flex-none" strokeWidth={3} aria-hidden /> : <Plus className="size-4 flex-none" aria-hidden />}
                  <span className="min-w-0 break-words">{name}</span>
                </button>
              );
            })}
          </div>
        )}
        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <label className="sr-only" htmlFor="ea-add">
            Add a show
          </label>
          <input
            id="ea-add"
            data-ea-add
            value={typed}
            maxLength={SHOW_MAX}
            disabled={full}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={full ? `That's ${SHOWS_MAX}: plenty` : known.length ? "Add another show" : "Type a show"}
            autoComplete="off"
            enterKeyHint="done"
            className="h-12 min-w-0 flex-1 rounded-[4px] border border-input bg-card px-3 text-base text-foreground placeholder:text-muted-foreground focus:border-chyron-line focus:shadow-[0_0_0_3px_var(--focus-halo)] focus:outline-none disabled:opacity-60"
          />
          <button type="submit" data-ea-add-go disabled={!typed.trim() || full} className="nd-press h-12 flex-none rounded-[3px] bg-card px-4 text-[15px] font-bold outline-1 -outline-offset-1 outline-input disabled:text-muted-foreground disabled:opacity-60">
            Add
          </button>
        </form>
      </fieldset>

      <fieldset className="mt-8">
        <legend className="text-[17px] font-semibold leading-snug">How did you hear about us?</legend>
        <div className={`mt-3 ${GROUP}`} role="radiogroup" aria-label="How did you hear about us?">
          {HEARD.map((h) => {
            const on = heard === h.key;
            return (
              <label key={h.key} data-ea-heard={h.key} className={`${ROW} min-h-[52px] cursor-pointer py-2.5 text-[15px] has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:-outline-offset-[3px] has-[:focus-visible]:outline-chyron-line ${on ? "bg-foreground/[0.08] font-semibold" : "active:bg-foreground/[0.04]"}`}>
                <input
                  type="radio"
                  name="ea-heard"
                  value={h.key}
                  checked={on}
                  onChange={() => {
                    setHeard(h.key);
                    if (h.key === "other") requestAnimationFrame(() => otherRef.current?.focus());
                  }}
                  className="sr-only"
                />
                <span className="min-w-0 flex-1 leading-snug">{h.label}</span>
                <Radio on={on} />
              </label>
            );
          })}
        </div>
        {heard === "other" && (
          <div className="mt-3">
            <label htmlFor="ea-other" className="mb-1.5 block text-[13px] font-semibold">
              Where? <span className="font-normal text-muted-foreground">If you remember</span>
            </label>
            <input
              id="ea-other"
              ref={otherRef}
              data-ea-other
              value={other}
              maxLength={OTHER_MAX}
              onChange={(e) => setOther(e.target.value)}
              placeholder="A podcast, a newsletter, a group chat"
              autoComplete="off"
              className="h-12 w-full rounded-[4px] border border-input bg-card px-3 text-base text-foreground placeholder:text-muted-foreground focus:border-chyron-line focus:shadow-[0_0_0_3px_var(--focus-halo)] focus:outline-none"
            />
          </div>
        )}
      </fieldset>

      {after}

      <Foot>
        {error ? (
          <p role="alert" className="mb-2 text-[14px] font-semibold text-live">
            {error}
          </p>
        ) : (
          missing && (
            <p data-ea-missing className="mb-2 text-center text-[13px] leading-snug text-muted-foreground">
              {missing}
            </p>
          )
        )}
        <Btn tone="must" wide data-ea-send disabled={!!missing || saving} aria-busy={saving || undefined} onClick={send} className="type-caption text-[22px]">
          {saving ? "Saving" : initial ? "Save answers" : "Put me on the list"}
        </Btn>
      </Foot>
    </div>
  );
}

/** The teams and leagues picked, as the save takes them (B3). */
const teamsOf = (p: FirstRunPicks) => Object.values(p.teams ?? {}).map((t) => (t.team ? { league: t.league, team: t.team } : { league: t.league }));
