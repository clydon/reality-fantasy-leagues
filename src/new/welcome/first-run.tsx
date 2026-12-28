"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronLeft, ChevronRight, Pencil, Plus, Search, Share2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { logOutTo } from "@/lib/auth-client";
import { splitFrame } from "@/lib/art-frame";
import { invitesLetIn } from "@/lib/signups";
import type { WayIn } from "@/lib/server/way-in";
import { longOver, whenAndWhere } from "@/lib/game/listing";
import { couches, saveEarlyAccess, saveFirstRun, setCouch, useCatalog, useEarlyAccess, useHome, useListingSeason, type CatalogSeason } from "../data";
import { HEARD, OTHER_MAX, SHOW_MAX, SHOWS_MAX, type EarlyAccessAnswers, type HeardKey } from "@/lib/early-access";
import { GROUP, PICKED, ROW, Radio } from "../couch/gallery-bold/parts";
import { JoinCouchSheet, sendInvite } from "../couch/couch-sheets";
import { putAway } from "../hub/next-thing";
import { useNav } from "../nav";
import { paths, START_GAME, START_STEPS } from "../routes";
import { Avatar } from "../ui/bars";
import { useAction } from "../ui/busy";
import { Btn } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { couchsShows, onShelves, wallOf } from "@/lib/shelf";
import { ShowArt } from "../ui/show-bar";
import { toast } from "../ui/toast";
import { followsOf, listingKey, nameKeyOf, writeFirstRun, type ExtraPick, type FirstRunPicks } from "../way-in";
import { AddNewBlock, ListingsCredit, OnNowBeside, SearchNote, ShowGroups, useShowSearch, whenLine } from "../watching/search";
import { pickKey, SportsCard, SportsRows, useRankedSports, useTeamSearch, type Picking, type TeamPick } from "../sports/search";
import { TeamMark, teamBg } from "../sports/parts";
import { Field } from "./account";
import { FarChoices, farOf } from "./how-far";
import { FirstGame, firstShow } from "./first-game";
import { firstRunChanged, forgetFirstRun, useFirstRun, useHydrated } from "./hooks";
import { WhoForm } from "./you";

// A new person's first evening (/start/1..4, docs/PLAN-front-door.md part 2): three questions, any of them skippable, each kept as it's
// answered (and a fourth once there's a couch). 1 What do you watch, and how far are you (asked at the foot as each show's picked: it's what keeps it unspoiled); 2 Who are
// you: a name and a face, brought along from gameyourshow.com/play, and the account that keeps them; 3 Who with: a link to send, a code
// to say, a code of theirs, or just you; 4 with a couch made, a first game on it (first-game.tsx). Then Home, which has something on it and asks the one next thing itself (hub/next-thing.tsx).
// Until there's an account the picks wait on this device (way-in.ts); after, everything's on the server, so any phone goes on from what
// isn't answered yet (the page asks for that: app/(new)/start).
// An account still waiting to get in (early access: the desk's Who gets in) answers two questions at step 3 (which shows it would make a
// game of, where it heard about us: src/lib/server/early-access.ts), then is told it's on the list; an invite code lets it in when the
// desk says invites do, questions or not.

const status = whenLine;

export function StartScreen({ step, way, error, asked = false }: { step: number; way: WayIn; error: string | null; /** A friend asked what they watch: the posters alone, then Home. */ asked?: boolean }) {
  const nav = useNav();
  const all = useCatalog().data?.seasons ?? null;
  // What's theirs already isn't asked about again: picked here, it would put them back to the start of it.
  const home = useHome(asked).data;
  const mine = useMemo(() => new Set(home?.shows.map((s) => s.seasonId)), [home]);
  const catalog = useMemo(() => (!asked || !all ? all : home ? all.filter((s) => !mine.has(s.seasonId)) : null), [asked, all, home, mine]);
  // What their couch watches leads the wall, whatever else is on.
  const ours = useMemo(
    () => new Set(asked && home ? couchsShows(home.couchShows, mine, (id) => home.couches.flatMap((c) => c.members).filter((m) => m.userId !== home.user.id && m.watching.includes(id))).map((s) => s.seasonId) : []),
    [asked, home, mine]
  );
  const picks = useFirstRun();
  const loaded = useHydrated();
  // A change keeps the picks from the TV listings and by name (step 10) unless it says otherwise.
  const update = (p: Omit<FirstRunPicks, "at">) => {
    writeFirstRun({ extra: picks.extra, teams: picks.teams, unsaid: picks.unsaid, ...p });
    firstRunChanged();
  };
  const byId = useMemo(() => new Map((catalog ?? []).map((s) => [s.seasonId, s])), [catalog]);
  const chosen = picks.picked.filter((id) => byId.has(id) || !!picks.extra?.[id]);
  const { run } = useAction();
  // Nobody waiting to get in is asked for a game.
  const steps = asked ? 1 : (way.me ? way.me.approved : way.signups === "open") ? START_GAME : START_STEPS;
  /** From step 1: saved now for somebody signed in (they may have come back to it from Home), kept on the phone for anybody else. */
  const goOn = () => {
    if (!way.me) return nav.push(paths.start(2));
    void run(async () => {
      if (chosen.length || Object.keys(picks.teams ?? {}).length) {
        await saveFirstRun(followsOf({ ...picks, picked: chosen }, (sid) => byId.get(sid)?.aired), teamsOf(picks));
        forgetFirstRun();
      }
      // A full load: who's here, and what's asked next, is the server's to say.
      window.location.assign(asked ? paths.home : paths.start(START_STEPS));
    });
  };
  return (
    <div className="flex min-h-dvh flex-col px-4 pb-[calc(112px+env(safe-area-inset-bottom,0px))]" data-first-run={step}>
      <header className="-mx-1.5 flex h-14 items-center gap-3 pt-[env(safe-area-inset-top,0px)]">
        {step !== START_STEPS || way.me?.approved ? (
          <button
            type="button"
            aria-label="Back"
            onClick={() => (step === START_GAME ? nav.back(paths.home) : step === START_STEPS ? nav.back(paths.start(1)) : step > 1 ? nav.back(paths.start(step - 1)) : way.me ? nav.back(paths.home) : window.location.assign(paths.welcome))}
            className="grid size-11 place-items-center rounded-[3px]"
          >
            <ChevronLeft className="size-5" aria-hidden />
          </button>
        ) : (
          <span className="w-11" />
        )}
        <div className="flex flex-1 gap-1.5" role="img" aria-label={`${step} of ${steps}`}>
          {Array.from({ length: steps }, (_, i) => (
            <i key={i} className={`h-1 flex-1 rounded-full ${i < step ? "bg-foreground" : "bg-secondary"}`} />
          ))}
        </div>
        <span className="w-8" />
      </header>
      {step === 1 && <PickShows list={!way.me && way.signups !== "open"} catalog={catalog} ours={ours} picks={picks} update={update} openSearch={loaded && new URLSearchParams(window.location.search).has("search")} onNext={goOn} asked={asked} />}
      {step === 2 && <WhoAreYou way={way} chosen={chosen} byId={byId} picks={picks} error={error} />}
      {step === START_STEPS && way.me && <WhoWith way={way} picks={picks} byId={byId} loaded={loaded} catalogReady={!!catalog} />}
      {step === START_GAME && way.me && <FirstGame me={way.me} Heading={Heading} Foot={Foot} />}
    </div>
  );
}

const Heading = ({ children }: { children: React.ReactNode }) => <h1 className="type-title mt-3">{children}</h1>;

/** The step's one button, at the foot of the phone over a fade. */
function Foot({ children }: { children: React.ReactNode }) {
  return (
    <div className="nd-fixed-x fixed bottom-0 z-10 bg-[linear-gradient(transparent,var(--background)_24px)] px-4 pb-[calc(20px+env(safe-area-inset-bottom,0px))] pt-7">{children}</div>
  );
}

// ---------- 1: what are you watching ----------

function PickShows({
  list,
  catalog,
  ours,
  picks,
  update,
  openSearch,
  onNext,
  asked,
}: {
  /** There's a list to get in: said first, before anything's asked. */
  list: boolean;
  catalog: CatalogSeason[] | null;
  /** What their couch watches, for somebody a friend asked. */
  ours: ReadonlySet<string>;
  picks: FirstRunPicks;
  update: (p: Omit<FirstRunPicks, "at">) => void;
  openSearch: boolean;
  onNext: () => void;
  /** It's all that's asked: done, not next. */
  asked?: boolean;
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
  const unsaid = picks.unsaid ?? [];
  /** The show being asked about, at the foot. */
  const [asking, setAsking] = useState<string | null>(null);
  // Room for the wall's last posters to come up over what's asked, from the first time it is.
  const [room, setRoom] = useState(false);
  const toggle = (id: string) => {
    if (!on.has(id)) update({ picked: [...picks.picked, id], where: { ...picks.where, [id]: 0 }, unsaid: [...unsaid, id] });
    setAsking(id);
    setRoom(true);
    // What's asked comes up over the foot of the page: the poster it's about stays in sight, over it.
    requestAnimationFrame(() => document.querySelector(`[data-season="${id}"]`)?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }));
  };
  const drop = (id: string) => {
    update({ picked: picks.picked.filter((x) => x !== id), where: picks.where, unsaid: unsaid.filter((x) => x !== id) });
    setAsking(null);
  };
  const say = (id: string, seen: number) => update({ picked: picks.picked, where: { ...picks.where, [id]: seen }, unsaid: unsaid.filter((x) => x !== id) });
  // A show from the TV listings, or one typed in: picked with its name and art kept on the device (step 10).
  const pickExtra = (key: string, e: ExtraPick) => {
    if (on.has(key)) return;
    // One added by name has no episodes yet, so there's nothing to ask.
    const listed = key.startsWith("tv:");
    update({ picked: [...picks.picked, key], where: { ...picks.where, [key]: 0 }, extra: { ...picks.extra, [key]: e }, unsaid: listed ? [...unsaid, key] : unsaid });
    if (listed) setAsking(key);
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
  // What's on now, starting soon and just over, a shelf each (after what their couch watches, if it asked); then what was found by searching that isn't on one.
  const shelves = catalog ? wallOf(catalog, ours) : null;
  const found = (catalog ?? []).filter((s) => !s.shelf && !ours.has(s.seasonId) && on.has(s.seasonId));
  const extras = picks.picked.filter((id) => picks.extra?.[id]);
  const poster = (s: CatalogSeason) => (
    <button key={s.seasonId} type="button" data-pick={s.label} data-season={s.seasonId} aria-pressed={on.has(s.seasonId)} onClick={() => toggle(s.seasonId)} className="flex scroll-mt-4 flex-col text-left">
      <Poster on={on.has(s.seasonId)}>
        <ShowArt seasonId={s.seasonId} artUrl={splitFrame(s.artUrl).src} name={s.show} className="size-full text-[20px]" />
      </Poster>
      <b className="mt-2 line-clamp-3 type-row font-semibold leading-tight">{s.label}</b>
      <small className="mt-0.5 block type-small text-muted-foreground" data-pick-line>
        {on.has(s.seasonId) && !unsaid.includes(s.seasonId) && s.aired !== 0 ? farOf(picks.where[s.seasonId] ?? 0, s.aired) : status(s)}
      </small>
    </button>
  );
  const n = (catalog ? picks.picked.filter((id) => catalog.some((s) => s.seasonId === id) || picks.extra?.[id]).length : 0) + Object.keys(teams).length;
  return (
    <>
      <Heading>What do you watch?</Heading>
      {list && <p className="mt-2.5 type-sub text-muted-foreground">There&rsquo;s a list to get in. Three questions put you on it.</p>}
      <button
        type="button"
        data-search-shows
        onClick={() => setSearching(true)}
        className="mt-4 flex h-[50px] w-full items-center gap-2.5 rounded-[3px] bg-card px-3.5 text-left text-row text-muted-foreground outline-1 -outline-offset-1 outline-input"
      >
        <Search className="size-[18px]" aria-hidden />
        Search shows and teams
      </button>
      <div data-show-wall>
        {shelves === null && (
          <div className={WALL} aria-busy>
            {Array.from({ length: 6 }, (_, i) => (
              <span key={i} className="aspect-[2/3] animate-pulse rounded-[4px] bg-card" />
            ))}
          </div>
        )}
        {shelves?.map((shelf) => (
          <section key={shelf.key} data-shelf={shelf.key} className="mt-6 first-of-type:mt-5">
            <h2 className="type-head">{shelf.title}</h2>
            <div className={WALL}>{shelf.shows.map(poster)}</div>
          </section>
        ))}
        {shelves && found.length + extras.length + Object.keys(teams).length > 0 && <h2 className="type-head mt-6">Your others</h2>}
        <div className={WALL}>
          {found.map(poster)}
          {shelves &&
            extras.map((id) => (
              <button
                key={id}
                type="button"
                data-pick={picks.extra![id].name}
                aria-pressed
                onClick={() => toggle(id)}
                className="flex flex-col text-left"
              >
                <Poster on>
                  <ShowArt seasonId={`extra-${id}`} artUrl={picks.extra![id].artUrl} name={picks.extra![id].name} className="size-full text-[20px]" />
                </Poster>
                <b className="mt-2 line-clamp-2 type-row font-semibold leading-tight">{picks.extra![id].name}</b>
                <small className="mt-0.5 block type-small text-muted-foreground">{!unsaid.includes(id) && picks.where[id] ? `Through Episode ${picks.where[id]}` : "Not a game yet"}</small>
              </button>
            ))}
          {shelves &&
            Object.entries(teams).map(([k, t]) => (
              <button
                key={k}
                type="button"
                data-pick={t.name}
                data-pick-team={k}
                aria-pressed
                onClick={() => picking.toggle(t.team ? { kind: "team", league: t.league, team: t.team, name: t.name } : { kind: "league", league: t.league, leagueName: t.name })}
                className="flex flex-col text-left"
              >
                <Poster on>
                  <span className="grid size-full place-items-center bg-card" style={t.color ? { background: `linear-gradient(160deg, ${teamBg(t.color)} 0%, ${teamBg(t.color)} 45%, var(--card) 100%)` } : undefined}>
                    {t.team ? <TeamMark abbr={t.abbr ?? t.name.slice(0, 3)} color={t.color} size="lg" /> : <span className="type-caption text-[26px]">{t.name.slice(0, 4)}</span>}
                  </span>
                </Poster>
                <b className="mt-2 line-clamp-2 type-row font-semibold leading-tight">{t.name}</b>
                <small className="mt-0.5 block type-small text-muted-foreground">{t.team ? "Your team" : "Every game"}</small>
              </button>
            ))}
        </div>
      </div>
      {shelves && (
        <button type="button" onClick={() => setSearching(true)} className="nd-press mt-7 flex min-h-14 w-full items-center gap-3 rounded-[4px] bg-card px-4 text-left">
          <Search className="size-5 flex-none text-muted-foreground" aria-hidden />
          <span className="min-w-0 flex-1">
            <b className="block type-row font-semibold leading-tight">Something else</b>
            <small className="mt-0.5 block type-small text-muted-foreground">Any show or team</small>
          </span>
        </button>
      )}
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
      {room && <span aria-hidden className="block h-[300px]" />}
      <Foot>
        {asking && on.has(asking) ? (
          <HowFar key={asking} id={asking} s={catalog?.find((x) => x.seasonId === asking) ?? null} e={picks.extra?.[asking] ?? null} seen={picks.where[asking] ?? 0} said={!unsaid.includes(asking)} onSay={(k) => say(asking, k)} onDone={() => setAsking(null)} onDrop={() => drop(asking)} catalog={catalog ?? []} has={(id) => on.has(id)} onBeside={toggle} />
        ) : (
          <div className="flex gap-2">
            <Btn className="h-14 flex-none px-5" data-skip onClick={onNext}>
              Skip
            </Btn>
            {/* A show picked and never answered for is asked about before going on: it's what keeps it unspoiled. */}
            <Btn tone="must" wide className="h-14 text-body" disabled={!n} data-next onClick={() => (unsaid.some((id) => on.has(id)) ? setAsking(unsaid.find((id) => on.has(id))!) : onNext())}>
              {asked ? (n > 1 ? `Add all ${n}` : "Add it") : n > 1 ? `Next, with ${n}` : "Next"}
            </Btn>
          </div>
        )}
      </Foot>
    </>
  );
}

/** Three posters across. */
const WALL = "mt-3 grid grid-cols-3 gap-x-2 gap-y-4";

/** A pick's picture: the show's own poster, whole, with nothing of ours over it but the tick. */
const Poster = ({ on, children }: { on: boolean; children: React.ReactNode }) => (
  <span className={`relative block aspect-[2/3] w-full overflow-hidden rounded-[4px] transition-[transform,box-shadow] duration-300 ${on ? "scale-[.96] shadow-[0_0_0_3px_var(--chyron-line)]" : ""}`}>
    {children}
    {on && (
      <span aria-hidden className="absolute right-1.5 top-1.5 grid size-[30px] place-items-center rounded-full bg-chyron text-chyron-foreground shadow-[0_1px_8px_rgba(0,0,0,.5)] motion-safe:animate-[chip-land_.24s_cubic-bezier(.16,1,.3,1)_both]">
        <Check className="size-4" strokeWidth={3} />
      </span>
    )}
  </span>
);

/** The one thing that keeps a show unspoiled, asked at the foot as it's picked: caught up, partway, or not started. */
function HowFar({ id, s, e, seen, said, onSay, onDone, onDrop, catalog, has, onBeside }: { catalog: CatalogSeason[]; has: (seasonId: string) => boolean; /** One that's on now, beside it. */ onBeside: (seasonId: string) => void;  id: string; s: CatalogSeason | null; e: ExtraPick | null; seen: number; said: boolean; onSay: (seen: number) => void; onDone: () => void; onDrop: () => void }) {
  const tv = !s && id.startsWith("tv:") ? Number(id.slice(3)) : null;
  const { data } = useListingSeason(tv);
  const aired = s ? s.aired : data ? (data.season?.aired ?? 0) : undefined;
  const label = s?.label ?? (data?.season ? `${e?.name} ${data.season.number}` : (e?.name ?? ""));
  // Nothing's aired: nothing to ask.
  const none = aired === 0;
  // Over long ago: when and where it was, so nobody takes it for something new of the same name, and what's on now a tap away.
  const old = s ? longOver(s) : data?.season ? longOver(data.season) : null;
  const was = !old ? null : [s ? whenLine(s) + (s.network ? ` on ${s.network}` : "") : whenAndWhere(data!.hit), aired ? `${aired} ${aired === 1 ? "episode" : "episodes"}` : null].filter(Boolean).join(" · ");
  return (
    <div data-how-far={label} className="rounded-[4px] bg-card p-3.5 shadow-sheet outline-1 -outline-offset-1 outline-border motion-safe:animate-[chat-in_.24s_cubic-bezier(.16,1,.3,1)_both]">
      <div className="mb-2.5 flex items-start justify-between gap-3">
        <p className="type-head" role="status">
          {none ? `${label} hasn’t started yet` : `How far are you in ${label}?`}
          {!none && <span data-far-was={old ?? undefined} className="mt-0.5 block type-small font-normal text-muted-foreground">{was ?? "So nothing here spoils it"}</span>}
        </p>
        <button type="button" data-drop onClick={onDrop} className="nd-press -my-2 -mr-1 flex h-11 flex-none items-center px-1 type-small underline underline-offset-4">
          Remove
        </button>
      </div>
      {aired === undefined ? (
        <div aria-busy className="h-[156px] animate-pulse rounded-[4px] bg-secondary" />
      ) : none ? (
        <Btn wide className="h-12" data-far-ok onClick={() => (onSay(0), onDone())}>
          OK
        </Btn>
      ) : (
        <FarChoices label={label} aired={aired} total={s ? s.total : data?.season?.episodeCount} finished={(s?.status ?? data?.season?.status) === "completed"} seen={seen} said={said} onSay={onSay} onDone={onDone} />
      )}
      {old && (
        <div className="mt-3.5">
          <OnNowBeside catalog={catalog} has={has} onPick={(x) => onBeside(x.seasonId)} />
        </div>
      )}
    </div>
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
  const pickRow = (r: (typeof search.rows)[number]) => (r.kind === "season" ? onPick(r.season) : onPickExtra(listingKey(r.hit.tvmazeId), { name: r.hit.name, artUrl: r.hit.thumb }));
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Find a show or team" subtitle="Shows, teams and leagues." tall>
      <label className="flex h-[50px] items-center gap-2.5 rounded-[3px] bg-background px-3 outline-2 -outline-offset-2 outline-chyron-line">
        <Search className="size-[18px] text-muted-foreground" aria-hidden />
        <input ref={input} data-search-input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Shows, teams, leagues" autoComplete="off" aria-label="Search shows, teams and leagues" className="h-full flex-1 bg-transparent text-body outline-none" />
      </label>
      {!t ? (
        <>
          <div className="mt-1" data-search-results>
            {onShelves(catalog).map((shelf) => (
              <section key={shelf.key} data-shelf={shelf.key}>
                <h2 className="type-head mt-5">{shelf.title}</h2>
                {shelf.shows.map((s) => (
                  <button key={s.seasonId} type="button" data-hit={s.label} onClick={() => onPick(s)} className="nd-press flex min-h-16 w-full items-center gap-3 border-b border-border text-left">
                    <ShowArt seasonId={`search-${s.seasonId}`} artUrl={s.artUrl} name={s.show[0]} position={s.artPosition} className="size-12 flex-none rounded-[3px] text-[22px]" />
                    <span className="min-w-0 flex-1">
                      <b className="block truncate text-body">{s.label}</b>
                      <small className="text-[12px] text-muted-foreground">
                        {s.season} · {status(s)}
                      </small>
                    </span>
                    {picked.has(s.seasonId) && <span className="type-kicker flex-none rounded-[2px] bg-chyron px-[7px] py-[3px] text-chyron-foreground">Picked</span>}
                  </button>
                ))}
              </section>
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

// ---------- 2: who are you ----------

function WhoAreYou({ way, chosen, byId, picks, error }: { way: WayIn; chosen: string[]; byId: Map<string, CatalogSeason>; picks: FirstRunPicks; error: string | null }) {
  const router = useRouter();
  const next = paths.start(START_STEPS);
  // Named already: there's nothing to ask here.
  const named = !!way.me?.username;
  useEffect(() => {
    if (named) router.replace(next);
  }, [named, router, next]);
  if (named) return null;
  /** Everything they've said so far, put with the account. */
  const keep = async () => {
    try {
      await saveFirstRun(followsOf({ ...picks, picked: chosen }, (sid) => byId.get(sid)?.aired), teamsOf(picks));
      forgetFirstRun();
    } catch {
      /* kept on the device: the next step saves them */
    }
    // A full load: the pages read who's signed in on the server.
    window.location.assign(next);
  };
  return (
    <>
      <Heading>Who are you?</Heading>
      {/* (With Google's button first, it's said under the name in place of here: the button isn't what friends see.) */}
      {way.google || way.me ? <div className="h-5" /> : <p className="mt-2.5 mb-5 type-body text-muted-foreground">What your friends will see.</p>}
      <WhoForm way={way} back={{ to: paths.start(2), error: `${paths.start(2)}?error=google` }} signIn={paths.signin(next)} problem={error ? "Couldn’t sign in with Google. Try again, or pick a password below." : null} emailHint={way.signups === "open" ? undefined : "so we can tell you when you’re in"} photo={way.me ? way.me.approved : way.signups === "open"} onIn={keep} foot={(b) => <Foot>{b}</Foot>} />
    </>
  );
}

// ---------- 3: who with ----------

/** "Theo's couch", "Alex's couch". */
const couchFor = (name: string) => `${name}’s couch`;

function WhoWith({ way, picks, byId, loaded, catalogReady }: { way: WayIn; picks: FirstRunPicks; byId: Map<string, CatalogSeason>; loaded: boolean; catalogReady: boolean }) {
  const nav = useNav();
  const me = way.me!;
  const [joining, setJoining] = useState(false);
  // Back from Google: the shows still on this device are saved now.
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
                <button type="button" data-choice="join" onClick={() => setJoining(true)} className="min-h-11 text-detail leading-snug text-muted-foreground">
                  Got an invite code? <span className="font-bold text-foreground underline underline-offset-[3px]">Join a friend&rsquo;s couch</span>
                </button>
              )}
              <button type="button" onClick={() => logOutTo(paths.welcome)} className="min-h-11 text-body-small font-bold underline underline-offset-[3px]">
                Sign out
              </button>
            </div>
          }
        />
      ) : waiting ? (
        <div data-waiting>
          <Heading>You&rsquo;re on the list, {me.name}</Heading>
          <p className="mt-2.5 type-body text-muted-foreground">{way.signups === "open" ? <>There&rsquo;s a short wait just now.</> : <>We&rsquo;re letting people in a few at a time.</>} {me.email ? <>We&rsquo;ll email {me.email} when it&rsquo;s your turn.</> : <>Sign in here now and then to see whether it&rsquo;s your turn.</>} Your shows are saved.</p>
          {answers && (
            <p data-asked className="mt-4 rounded-[4px] bg-card px-3.5 py-3 text-row leading-[1.45]">
              <span className="text-muted-foreground">You&rsquo;d make a game of </span>
              <b>{listOf(answers.shows)}</b>.{" "}
              <button type="button" data-asked-change onClick={() => setChanging(true)} className="-my-2 inline-flex min-h-11 items-center font-bold underline underline-offset-[3px]">
                Change
              </button>
            </p>
          )}
          {/* What there is to do meanwhile: it needs no letting in. A page of its own (src/play). */}
          <p className="mt-6 type-body">There&rsquo;s one game that needs no waiting: guess what happens next in a real football game.</p>
          <Btn tone="must" wide className="mt-3 h-14 text-body" data-play-now onClick={() => window.location.assign("/play")}>
            Play it now
            <ChevronRight className="size-5" strokeWidth={2.5} aria-hidden />
          </Btn>
          {invitesLetIn(way.signups) && (
            <Btn wide className="mt-2" data-choice="join" onClick={() => setJoining(true)}>
              I have a friend&rsquo;s code. It lets you straight in
            </Btn>
          )}
          <button type="button" onClick={() => logOutTo(paths.welcome)} className="mt-4 min-h-11 type-row underline underline-offset-[3px]">
            Sign out
          </button>
        </div>
      ) : (
        <SendThem me={me} onCode={() => setJoining(true)} onNext={(alone, play) => (alone && putAway("people"), nav.push(play ? paths.start(START_GAME) : paths.home))} />
      )}
      <JoinCouchSheet open={joining} onOpenChange={(o) => !o && setJoining(false)} />
    </>
  );
}

/** Four seats, yours taken: a link that fills them. The couch is made as the link's sent, so nobody has one they didn't ask for; its code is
 *  there to read out, and whoever comes in while you're looking sits down. */
function SendThem({ me, onCode, onNext }: { me: NonNullable<WayIn["me"]>; onCode: () => void; onNext: (alone: boolean, play: boolean) => void }) {
  const [name, setName] = useState(couchFor(me.name));
  const [naming, setNaming] = useState(false);
  const [couch, setMade] = useState<{ id: string; name: string; code: string } | null>(null);
  const { state, run } = useAction();
  const { data: home, refetch } = useHome();
  useEffect(() => {
    if (!couch) return;
    const t = setInterval(() => document.visibilityState === "visible" && void refetch(), 8000);
    return () => clearInterval(t);
  }, [couch, refetch]);
  const here = (couch && home?.couches.find((c) => c.id === couch.id)?.members) || [];
  const others = here.filter((x) => x.userId !== me.id);
  const seats = Math.max(4, others.length + 2);
  // A game can be asked for next: a show of theirs one can be made on.
  const play = !!couch && !!firstShow(home?.shows ?? []);
  const send = () =>
    run(async () => {
      let c = couch;
      if (!c) {
        c = await couches.start(name.trim() || couchFor(me.name));
        setCouch(c.id);
        setMade(c);
      }
      await sendInvite(c.code, c.name);
    });
  return (
    <div data-people={couch ? "sent" : "ask"}>
      <Heading>Who do you watch with?</Heading>
      <p className="mt-2.5 type-body text-muted-foreground">Send them a link. They&rsquo;ll be on your couch: every show you all watch, and every game.</p>
      <div className="mt-6 rounded-[4px] bg-card p-4">
        <button type="button" data-couch-rename disabled={!!couch} onClick={() => setNaming(true)} className="nd-press -ml-1 flex min-h-11 max-w-full items-center gap-2 px-1 text-left">
          <b className="type-section truncate">{couch?.name ?? name}</b>
          {!couch && <Pencil className="size-4 flex-none text-muted-foreground" aria-label="Change its name" />}
        </button>
        <ul className="mt-2 flex flex-wrap gap-2.5" data-seats={others.length + 1}>
          {Array.from({ length: seats }, (_, i) => {
            const who = i === 0 ? { userId: me.id, name: "You" } : others[i - 1];
            return (
              <li key={who?.userId ?? i} className="flex w-[62px] flex-col items-center gap-1.5">
                {who ? (
                  <span className={`block motion-safe:animate-[chip-land_.24s_cubic-bezier(.16,1,.3,1)_both] ${i ? "" : "rounded-[3px] outline-2 outline-offset-2 outline-foreground"}`}>
                    <Avatar id={who.userId} name={who.name} size={56} />
                  </span>
                ) : (
                  <span aria-hidden className="grid size-14 place-items-center rounded-[3px] bg-secondary text-muted-foreground">
                    <Plus className="size-5" />
                  </span>
                )}
                <span className="max-w-full truncate type-small font-semibold">{who?.name ?? " "}</span>
              </li>
            );
          })}
        </ul>
        {couch && (
          <p className="mt-4 border-t border-border pt-3.5" data-code-said={couch.code}>
            <span className="type-small block text-muted-foreground">Or read them the code, for gameyourshow.com</span>
            <b className="type-num mt-1 block text-[40px] leading-none tracking-[0.12em]">{couch.code}</b>
          </p>
        )}
        <Btn tone={couch ? "optional" : "must"} wide className={`mt-4 h-14 ${couch ? "" : "text-body"}`} data-send disabled={state !== "idle"} aria-busy={state === "busy" || undefined} onClick={() => void send()}>
          <Share2 className="size-5" aria-hidden />
          {couch ? "Send it to someone else" : "Send them a link"}
        </Btn>
      </div>
      {!couch && (
        <button type="button" data-choice="join" onClick={onCode} className="nd-press mt-3 min-h-11 type-row underline underline-offset-4">
          Somebody sent me a code
        </button>
      )}
      <Foot>
        <Btn tone={couch ? "must" : "optional"} wide className={`h-14 ${couch ? "text-body" : ""}`} data-choice="solo" onClick={() => onNext(!couch, play)}>
          {play ? "Next" : couch ? "On to my shows" : "Just me for now"}
        </Btn>
      </Foot>
      <Sheet open={naming} onOpenChange={setNaming} title="Name your couch" subtitle="Your group, for everything you watch">
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            setNaming(false);
          }}
        >
          <Field id="couch-name" label="Its name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} autoComplete="off" />
          <Btn type="submit" tone="ink" wide disabled={!name.trim()}>
            Done
          </Btn>
        </form>
      </Sheet>
    </div>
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
      <h1 className="type-title mt-3">
        Almost on
        <br />
        the list
      </h1>
      <p className="mt-2.5 text-row leading-[1.45] text-muted-foreground">Two quick questions, so your shows are ready when you get in.</p>

      <fieldset className="mt-7">
        <legend className="text-[17px] font-semibold leading-snug">Which shows would you make a game of?</legend>
        <p className="mt-1 text-body-small leading-snug text-muted-foreground">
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
                  className={`flex min-h-11 max-w-full items-center gap-1.5 rounded-[3px] py-2 pr-3.5 pl-2.5 text-left text-row font-semibold leading-tight transition-colors duration-150 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-chyron-line disabled:opacity-50 ${on ? PICKED : "bg-secondary text-muted-foreground outline-1 -outline-offset-1 outline-input"}`}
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
          <button type="submit" data-ea-add-go disabled={!typed.trim() || full} className="nd-press h-12 flex-none rounded-[3px] bg-card px-4 text-row font-bold outline-1 -outline-offset-1 outline-input disabled:text-muted-foreground disabled:opacity-60">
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
              <label key={h.key} data-ea-heard={h.key} className={`${ROW} min-h-[52px] cursor-pointer py-2.5 text-row has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:-outline-offset-[3px] has-[:focus-visible]:outline-chyron-line ${on ? "bg-foreground/[0.08] font-semibold" : "active:bg-foreground/[0.04]"}`}>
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
            <label htmlFor="ea-other" className="mb-1.5 block text-detail font-semibold">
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
          <p role="alert" className="mb-2 text-body-small font-semibold text-live">
            {error}
          </p>
        ) : (
          missing && (
            <p data-ea-missing className="mb-2 text-center text-detail leading-snug text-muted-foreground">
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
