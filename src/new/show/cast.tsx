"use client";

import { startTransition, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronDown, ChevronRight, Ellipsis, Search, Users } from "lucide-react";
import { useAthleteHistory, useRoster, useSeasonStats, useFill, type CastStat, type GameView, type PastSeason, type SeasonStats } from "../data";
import { GAME_NAMES } from "@/lib/server/league-season";
import { useNav } from "../nav";
import { paths } from "../routes";
import type { ShowData } from "../screens/show-space";
import { openSports } from "../sports/sheets";
import { TwoWay } from "../stats/stats-table";
import { PlayerRow } from "../stats/pick-list";
import { useBrowseNumbers, type PickCandidate } from "../stats/sport-pick";
import type { TableRow } from "@/lib/stats/table";
import { EmptyState } from "../ui/parts";
import { FitName } from "../ui/fit-line";
import { SheetCaption, plate, type Athlete } from "./cast-sheet";
import { useGameDrill } from "./game-sheets";
import { GameTable, POSITION_ORDER, slotWord } from "./game-week";
import { CastComing, EpisodesComing } from "./getting-ready";
import { Face } from "./parts";
import { RecapsCard } from "./recaps";
import { teamOf } from "./record/still-in";
import { ScoringLink } from "./scoring";
import { finishWord, goneHome } from "./finish";
import { statValue } from "./stats";
import { StatsHome } from "./every/home";
import { HeldRows, useEvery } from "./every/page";
import { keepView, useCastView, type CastView } from "./every/pieces";
import { allOf, isPoints, rankOf } from "@/lib/stats/every";
import { mainValue } from "@/lib/cast-props-words";
import { propertyMatches } from "@/lib/game/formats/rulebook-schema.js";

// Players / Cast (the design round's step 5: docs/design-round/step5-cast-spec.md, -first-view.md, -shape.md). The show's own
// facts, never one game's points unless a game is chosen (Phase 0 decision 6):
//   - the face wall: who's still in, by the groups people are on now (a show whose faction is a secret role groups Still in), then
//     who's out, newest first. Names only: no numbers, no team tags.
//   - Stats: who leads what, and every stat the rulebook records by the show's parts (every/home.tsx; docs/PLAN-every-stat.md), each with
//     its own page under the tab, as each person has.
//   - A tap on a face opens that person's page; before anything's counted, the castaway's sheet (cast-sheet.tsx: who they are).
// A sport (the short check at hundreds of athletes): no wall: search and positions first, then rows by team with each one's line
// so far from the box scores, 40 at a time; the athlete's sheet draws their games. Every number is counted on the server up to
// where you are (GET /api/seasons/[id]/stats, /every-stat); `?view=stats` opens that side, an older link's `?rank=<stat>` that stat's page.

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The games a person can be counted by on this tab: ones that count people week by week (a lineup, best ball), with results. */
function lensGames(show: ShowData): GameView[] {
  return (show.play ?? []).filter((g) => g.castWeeks && g.table.some((r) => r.weeks.length > 0));
}

/** A game's name as people read it: its own (one name a game), else a sports game's type key by the type's name. */
const gameName = (g: GameView) => g.name?.trim() || (GAME_NAMES[g.gameName] ?? g.gameName);

export function Cast({ seasonId, show }: { seasonId: string; show: ShowData }) {
  if (show.header?.show.kind === "sport") return <SportCast seasonId={seasonId} show={show} />;
  return <ShowCast seasonId={seasonId} show={show} />;
}

// ---------- a competition show ----------

function ShowCast({ seasonId, show }: { seasonId: string; show: ShowData }) {
  const params = useSearchParams();
  const nav = useNav();
  const couchId = show.couch?.id ?? null;
  const full = useSeasonStats(seasonId, couchId);
  const every = useEvery(seasonId, show);
  // Getting it ready (getting-ready.tsx): while the cast is coming, its frames instead of "No cast yet".
  const filling = show.readOnly ? null : (show.header?.filling ?? null);
  const fillState = useFill(seasonId, !!filling).data;
  // Faces · Stats (docs/PLAN-player-stats.md decision 3: Faces first, remembered).
  const [side, setSide] = useCastView(seasonId);
  const [chosen, setChosen] = useState<CastView | null>(null);
  const view = chosen ?? side;
  const setView = (v: CastView) => {
    setChosen(v);
    setSide(v);
  };
  // Back's own name for this tab is the side it was on (every/pieces.tsx nameOf).
  useEffect(() => keepView(view), [view]);
  // An older link's ?rank=<stat>: that stat's own page.
  const rank = params.get("rank");
  useEffect(() => {
    if (rank) nav.replace(paths.stat(seasonId, rank));
  }, [rank, seasonId]); // eslint-disable-line react-hooks/exhaustive-deps -- once, as the link opens
  // An older link's ?flag=<episode>&who=<name>: that episode's page, on them, where a result is fixed (record/); &missing=1, at Add. It takes this
  // address's place, as ?rank= does: Back to a link that's followed again would never get out of it.
  useEffect(() => {
    const episode = Number(params.get("flag"));
    const who = params.get("who");
    if (episode > 0 && who && !show.readOnly) nav.replace(paths.episode(seasonId, episode, { who, add: params.get("missing") === "1" }));
  }, [params, seasonId]); // eslint-disable-line react-hooks/exhaustive-deps -- once, as the link opens
  // A value of one of the show's properties the wall shows only (The Challenge's Rookies), or everyone.
  const [only, setOnly] = useState<{ key: string; value: string } | null>(null);
  const [filtering, setFiltering] = useState(false);
  // Yours, in the game an episode's cards mark them for.
  const team = useMemo(() => teamOf({ play: show.play }), [show.play]);
  // In a game that scores by what they do, its points under each name.
  const worth = useMemo(() => {
    const book = every.ctx?.book;
    const stat = book?.all.find(isPoints);
    return book && stat ? { label: stat.label, by: new Map(rankOf(stat, book.people, allOf(book.mark)).map((r) => [r.name, r.v])) } : null;
  }, [every.ctx]);
  // Before anything's counted a face opens who they are (the castaway's sheet); after, their whole season.
  const drill = useGameDrill(show);
  // A chip shows whoever counts as its value: Nonbinary under Man and Woman too (the user, 2026-11-16).
  const filtered = (people: CastStat[]) => {
    if (!only) return people;
    const p = (full.data?.properties ?? []).find((x) => x.key === only.key);
    return people.filter((c) => propertyMatches(p, c.props?.[only.key], only.value));
  };

  if (full.error) return <EmptyState icon={Users} title="Couldn't load the cast" line={(full.error as Error).message} />;
  if (!full.data) return <div className="mx-4 mt-5 h-72 animate-pulse rounded-[4px] bg-card" aria-busy />;
  const all = full.data;
  const w = show.words;
  if (!all.cast.length) {
    if (fillState && (fillState.status === "going" || fillState.status === "stuck")) return <CastComing f={fillState} />;
    const people = w.people.toLowerCase();
    return <EmptyState icon={Users} title={`No ${people} yet`} line={`The ${people} show up here once the season's cast is in.`} />;
  }
  // (Where you are is the header's: cast-header.tsx.)
  if (!all.through) {
    // Nothing counted yet (no results up to where you are): who's in it anyway, and (a show made a game that nobody plays) its
    // results to look up, or their progress (recaps.tsx).
    return (
      <>
        {fillState?.status === "going" && fillState.steps.some((s) => s.key === "episodes") ? <EpisodesComing f={fillState} /> : <RecapsCard seasonId={seasonId} show={show} eps={null} />}
        <section data-explorer data-no-stats className="mx-4 mt-4 pb-4">
          <Filter d={all} chosen={only} onChoose={setOnly} />
          {/* Who's in it opens who they are, before any numbers (docs/PLAN-cast-properties.md: a draft before the premiere). */}
          <FaceWall d={all} people={filtered(all.cast)} team={team} onTap={(c) => drill.open({ kind: "cast", name: c.name, lens: null })} />
          <p className="mt-5 text-detail leading-snug text-muted-foreground">
            {all.seenThrough === 0 ? `Stats start with the first ${w.episode.toLowerCase()} you watch.` : `Stats start with the first ${w.episode.toLowerCase()} whose results are in.`}
          </p>
          <ScoringLink seasonId={seasonId} variant="line" />
        </section>
        {drill.sheets}
      </>
    );
  }

  return (
    <>
      <div className="flex min-h-14 items-center justify-between gap-3 px-4 pt-2">
        <span className="w-[188px] flex-none">
          <TwoWay
            small
            value={view}
            label={`Show the ${w.people.toLowerCase()} as`}
            data="cast-view"
            onPick={(v) => startTransition(() => setView(v))}
            options={[
              { id: "faces", label: "Faces" },
              { id: "stats", label: "Stats" },
            ]}
          />
        </span>
        {view === "faces" && <FilterWord d={all} chosen={only} open={filtering} onOpen={() => setFiltering(!filtering)} />}
      </div>
      <RecapsCard seasonId={seasonId} show={show} eps={null} />
      {view === "faces" ? (
        <section data-explorer className="mx-4 mt-3 pb-4">
          {filtering && <PropertyChips d={all} chosen={only} onChoose={setOnly} />}
          <FaceWall d={all} people={filtered(all.cast)} worth={worth} team={team} onTap={(c) => nav.open(paths.person(seasonId, c.name))} />
        </section>
      ) : every.ctx ? (
        <StatsHome ctx={every.ctx} />
      ) : every.error ? (
        <EmptyState icon={Users} title="Couldn't load the stats" line={every.error.message} />
      ) : (
        <HeldRows />
      )}
      <div className="px-4">
        <ScoringLink seasonId={seasonId} variant="line" />
      </div>
      {drill.sheets}
    </>
  );
}

/** "Counted by": the show, or a game you play that counts people week by week. With no such game, a line saying so. */
function LensRow({ games, lens, onLens, through, own = "The show" }: { games: GameView[]; lens: string; onLens: (k: string) => void; through: number; own?: string }) {
  if (!games.length) return <p className="mb-3 mt-1.5 text-detail text-muted-foreground">Counted from the show, up to Ep {through}</p>;
  const opts: [string, string][] = [["show", own], ...games.map((g) => [g.leagueId, gameName(g)] as [string, string])];
  return (
    <div className="mb-3 mt-2.5" data-lens>
      <p className="mb-1.5 text-[12px] text-muted-foreground">Counted by</p>
      <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none]" role="radiogroup" aria-label="Counted by">
        {opts.map(([k, label]) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={lens === k}
            data-lens-option={k}
            onClick={() => onLens(k)}
            className={plate(lens === k)}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------- the controls ----------

/** Two thumbs on one track: from and to, capped at where you are. The waiver picker uses it too. */
export function EpisodeSlider({ max, range, onChange }: { max: number; range: [number, number]; onChange: (r: [number, number]) => void }) {
  const [live, setLive] = useState(range);
  const [a, b] = [Math.min(...live), Math.max(...live)];
  if (max < 2) return null;
  const pct = (n: number) => ((n - 1) / (max - 1)) * 100;
  const set = (i: 0 | 1, v: number) => setLive((r) => (i ? [r[0], v] : [v, r[1]]));
  const done = () => onChange([a, b]);
  return (
    <div className="mb-2.5" data-slider>
      <div className="flex items-baseline justify-between">
        <span className="type-label text-muted-foreground">Episodes</span>
        <b className="type-num text-num" data-range>
          {a === b ? a : `${a} – ${b}`}
        </b>
      </div>
      <div className="relative h-[30px]">
        <span className="absolute inset-x-0 top-[13px] h-1 rounded-[2px] bg-border" />
        <i className="absolute top-[13px] h-1 rounded-[2px] bg-foreground" style={{ left: `${pct(a)}%`, right: `${100 - pct(b)}%` }} />
        {([0, 1] as const).map((i) => (
          <input
            key={i}
            type="range"
            min={1}
            max={max}
            value={live[i]}
            aria-label={i ? "To episode" : "From episode"}
            onChange={(e) => set(i, Number(e.target.value))}
            onPointerUp={done}
            onKeyUp={done}
            className="nd-range absolute inset-0 m-0 w-full"
          />
        ))}
      </div>
      <div className="flex justify-between text-badge text-muted-foreground">
        <span>1</span>
        <span>{max}</span>
      </div>
    </div>
  );
}

/** A native dropdown dressed as a field: any number of options fits (imported shows name their own stats). The waiver
 *  picker uses it. */
export function Select({ label, value, options, onChange, main }: { label: string; value: string; options: [string, string][]; onChange: (v: string) => void; main?: boolean }) {
  const on = options.find((o) => o[0] === value) ?? options[0];
  return (
    <label
      className={`relative flex min-h-[54px] min-w-0 flex-col items-start justify-center gap-px rounded-[3px] bg-card py-[7px] pl-2.5 pr-7 focus-within:outline-2 focus-within:outline-foreground ${main ? "outline-[1.5px] -outline-offset-1 outline-foreground" : "outline-1 -outline-offset-1 outline-input"}`}
    >
      <small className="block text-badge text-muted-foreground">{label}</small>
      <b className="max-w-full truncate text-sm leading-tight">{on[1]}</b>
      <ChevronDown className="absolute right-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <select value={on[0]} onChange={(e) => onChange(e.target.value)} aria-label={label} className="absolute inset-0 size-full cursor-pointer text-base opacity-0">
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}

// ---------- the face wall ----------

/** Who's still in, by group now (as far as you've seen; a faction that's a secret role never groups), then who's out, newest first.
 *  A name each; who's out greyed with the episode they left. `bare`: nothing counted yet, so nothing opens. */
/** The property the wall groups by when the show has no groups (docs/PLAN-cast-properties.md): the first with listed values that
 *  anyone has (a crew's department), else none. */
function groupingProperty(d: SeasonStats) {
  if (d.groups.length) return null;
  return (d.properties ?? []).find((p) => p.values && p.key !== "gender" && d.cast.some((c) => c.props?.[p.key])) ?? null;
}

/** What the wall can be cut down by: each listed property it doesn't group by, with two or more of its values in the cast (The Challenge's
 *  Veteran and Rookie under its teams), and how many are each. */
function filtersOf(d: SeasonStats) {
  const by = groupingProperty(d);
  return (d.properties ?? [])
    .filter((p) => p.values && p.key !== by?.key)
    .map((p) => ({ p, values: p.values!.map((v) => [v, d.cast.filter((c) => propertyMatches(p, c.props?.[p.key], v)).length] as const).filter(([, n]) => n > 0) }))
    .filter((r) => r.values.length > 1);
}
type Chosen = { key: string; value: string } | null;

/** Who's shown, as one word beside Faces and Stats: the faces come first, and what to cut them down by is a tap away (the looks pass: three rows
 *  of it stood over the first face). */
function FilterWord({ d, chosen, open, onOpen }: { d: SeasonStats; chosen: Chosen; open: boolean; onOpen: () => void }) {
  const rows = filtersOf(d);
  if (!rows.length) return null;
  const n = chosen ? rows.find((r) => r.p.key === chosen.key)?.values.find(([v]) => v === chosen.value)?.[1] : null;
  return (
    <button type="button" data-filter-word={chosen?.value ?? ""} aria-expanded={open} aria-label={`Showing ${chosen ? chosen.value : "everyone"}. Show only some`} onClick={onOpen} className={`nd-press type-row flex min-h-11 min-w-0 items-center gap-1.5 ${chosen ? "" : "text-muted-foreground"}`}>
      <span className="min-w-0 truncate">{chosen ? chosen.value : "Everyone"}</span>
      {n != null && <b className="type-num flex-none text-num-row">{n}</b>}
      <ChevronDown className={`size-4 flex-none transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden />
    </button>
  );
}
/** The same where there's no Faces and Stats beside it: before anything's counted. */
function Filter({ d, chosen, onChoose }: { d: SeasonStats; chosen: Chosen; onChoose: (v: Chosen) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <FilterWord d={d} chosen={chosen} open={open} onOpen={() => setOpen(!open)} />
      {open && <PropertyChips d={d} chosen={chosen} onChoose={onChoose} />}
    </>
  );
}

/** The filter's chips: All, then each value and how many. */
function PropertyChips({ d, chosen, onChoose }: { d: SeasonStats; chosen: Chosen; onChoose: (v: Chosen) => void }) {
  const rows = filtersOf(d);
  if (!rows.length) return null;
  const chip = (on: boolean) =>
    `nd-press inline-flex h-11 flex-none items-center gap-1.5 rounded-[3px] px-3 text-body-small font-semibold ${on ? "chosen" : "bg-card text-foreground"}`;
  // One choice at a time across them all, so one All; each property's values together, wrapping rather than scrolling sideways.
  return (
    <div data-property-chips role="radiogroup" aria-label="Show only" className="mb-5 flex flex-wrap gap-x-3 gap-y-1.5">
      <button type="button" role="radio" aria-checked={!chosen} data-chip="" onClick={() => onChoose(null)} className={chip(!chosen)}>
        All
      </button>
      {rows.map(({ p, values }) => (
        <span key={p.key} data-chips-of={p.key} className="flex gap-1.5" aria-label={p.name}>
          {values.map(([v, n]) => {
            const on = chosen?.key === p.key && chosen.value === v;
            return (
              <button key={v} type="button" role="radio" aria-checked={on} data-chip={v} onClick={() => onChoose(on ? null : { key: p.key, value: v })} className={chip(on)}>
                {v}
                <small className={`text-[12px] font-normal ${on ? "text-background/70" : "text-muted-foreground"}`}>{n}</small>
              </button>
            );
          })}
        </span>
      ))}
    </div>
  );
}

export function FaceWall({ d, people, onTap, picking, bare, worth, team }: { d: SeasonStats; people: CastStat[]; onTap: (c: CastStat) => void; picking?: string | null; bare?: boolean; /** Yours, marked, and the game they're in. */ team?: { game: string; names: Set<string> } | null; /** A number under each name, and what it counts, said once over them. */ worth?: { label: string; by: Map<string, number> } | null }) {
  const inNow = people.filter((c) => c.out === null);
  const mine = (c: CastStat) => !!team?.names.has(c.name);
  const had = people.filter(mine).length;
  const left = inNow.filter(mine).length;
  const by = groupingProperty(d);
  const groups: [string, CastStat[], string | null][] = d.groups.length
    ? [...d.groups.map((g) => [g.name, inNow.filter((c) => c.group === g.name), g.colour] as [string, CastStat[], string]), ["Still in", inNow.filter((c) => !d.groups.some((g) => g.name === c.group)), null]]
    : by
      ? [...by.values!.map((v) => [v, inNow.filter((c) => c.props?.[by.key] === v), null] as [string, CastStat[], null]), ["Still in", inNow.filter((c) => !by.values!.includes(c.props?.[by.key] ?? "")), null]]
      : [["Still in", inNow, null]];
  // Who reached the end keeps their colour in a group of their own, the winner first (BACKLOG 96); then everyone who went home.
  groups.push(["Finalists", people.filter((c) => c.out !== null && c.finish).sort((p, q) => Number(q.finish === "won") - Number(p.finish === "won") || p.first.localeCompare(q.first)), null]);
  groups.push(["Out", people.filter(goneHome).sort((p, q) => q.out! - p.out!), null]);
  return (
    <div data-face-wall>
      {(worth || had > 0) && (
        <p data-wall-points className="type-small mb-3 text-pretty text-muted-foreground">
          {had > 0 && (
            // Their mark, beside what it means.
            <b data-wall-yours className="font-bold text-foreground">
              <i aria-hidden className="mr-1.5 inline-block h-[3px] w-3.5 rounded-[1px] bg-white align-middle" />
              {left && left < had ? `${left} of your ${had} still in` : `${had} yours`}
            </b>
          )}
          {had > 0 && !worth?.label.endsWith(team!.game) && ` in ${team!.game}`}
          {worth && (had > 0 ? ` · ${worth.label[0].toLowerCase()}${worth.label.slice(1)}` : worth.label)}
        </p>
      )}
      {groups
        .filter(([, list]) => list.length)
        .map(([name, list, colour], at) => (
          <div key={name} className="mt-4 first:mt-1" data-group={name}>
            <div className="mb-2 flex items-center gap-2">
              {colour && <i className="size-2.5 rounded-[2px]" style={{ background: colour }} aria-hidden />}
              <b className="type-caption text-[19px] leading-none">{name === "Out" ? "Gone" : name}</b>
              <small className="text-detail text-muted-foreground">{list.length}</small>
            </div>
            <div className="grid grid-cols-4 gap-x-2 gap-y-2.5">
              {/* The most points first, else yours; who's gone stays in the order they went, and the finalists the winner first. */}
              {(list.some((c) => c.out !== null) ? list : [...list].sort((p, q) => (worth ? (worth.by.get(q.name) ?? 0) - (worth.by.get(p.name) ?? 0) : Number(mine(q)) - Number(mine(p))))).map((c) => {
                const out = goneHome(c);
                const n = worth ? (worth.by.get(c.name) ?? 0) : null;
                const what = mainValue(c.props, d.properties) ?? c.position ?? null;
                const body = (
                  <>
                    <span className="relative mb-1 block overflow-hidden rounded-[3px]">
                      <Face src={c.photo} name={c.first} out={out} className={`aspect-[4/5] w-full ${out ? "opacity-60" : ""}`} />
                      {mine(c) && <i data-yours aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-white shadow-[0_2px_4px_rgba(0,0,0,.6)]" />}
                    </span>
                    <b className={`type-caption block text-body-small leading-tight ${out ? "text-muted-foreground" : ""}`}>
                      <FitName px={14}>{c.first}</FitName>
                    </b>
                    {(out || what || c.finish) && <small className="block text-pretty text-[12px] leading-tight text-muted-foreground" data-cast-line>{[what, out ? `Ep ${c.out}` : finishWord(c)].filter(Boolean).join(" · ")}</small>}
                    {/* In words, never a bare number over the photo: a cold reader took those for their ages. */}
                    {n != null && (
                      <small data-worth={n} className="type-small block leading-tight text-muted-foreground">
                        <b className={`font-semibold ${out ? "" : "text-foreground"}`}>{plain(n)}</b> {Math.abs(n) === 1 ? "point" : "points"}
                      </small>
                    )}
                  </>
                );
                return bare ? (
                  <div key={c.name} data-cast={c.first} className="min-w-0">
                    {body}
                  </div>
                ) : (
                  <button
                    key={c.name}
                    type="button"
                    data-cast={c.first}
                    aria-label={`${c.name}${mine(c) ? ", yours" : ""}${out ? `, out in episode ${c.out}` : ""}${n != null ? `, ${plain(n)} ${Math.abs(n) === 1 ? "point" : "points"}` : ""}`}
                    onClick={() => onTap(c)}
                    className={`nd-press min-w-0 self-start text-left ${picking === c.name ? "rounded-[3px] outline-2 outline-offset-2 outline-foreground" : ""}`}
                  >
                    {body}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
    </div>
  );
}

/** A season's total on a face: "13.5", "−2". */
const plain = (n: number) => `${n < 0 ? "−" : ""}${Math.abs(Math.round(n * 10) / 10)}`;
/** "+2", "−1", "0": a moment's points as the standings write them. */
const pts = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n)}`;

/** A castaway's season so far, newest first (the person sheet's story; a game's page shows it with that game's points under "In
 *  this game", U1 step 2b). `points={false}`: the show's facts only (the cast tab, step 5). */
export function StoryBody({ d, c, names, onFlag, onEpisode, group = true, photo = true, points = true, lit = null, marks = null }: { d: SeasonStats; c: CastStat; names?: Map<string, string>; onFlag?: ((episode: number, who: string) => void) | null; onEpisode?: (episode: number) => void; group?: boolean; photo?: boolean; points?: boolean; lit?: number | null; marks?: Map<string, string> | null }) {
  names ??= new Map(d.stats.map((s) => [s.key, s.name]));
  return (
    <div className={`flex gap-3 pb-2 ${photo ? "mt-3" : ""}`} data-story={c.first}>
      {photo && <Face src={c.photo} name={c.first} out={goneHome(c)} className="h-[90px] w-[72px] flex-none rounded-[3px]" />}
      <div className="min-w-0 flex-1">
        {group && c.group && (
          <p className="text-sm text-muted-foreground">
            {cap(d.groupWord)}: <b className="text-foreground">{c.group}</b>
            {c.start && c.start !== c.group ? ` · started on ${c.start}` : ""}
          </p>
        )}
        {group && d.roles && (
          <p className="text-sm text-muted-foreground" data-role>
            {c.role ? (
              <>
                <b className="text-foreground">{c.role}</b> · revealed when they left
              </>
            ) : (
              "Their role stays secret until they leave"
            )}
          </p>
        )}
        {/* Before anything's counted (a draft before the premiere): say so, not an empty list. */}
        {d.through === 0 && <p className="text-detail text-muted-foreground" data-story-empty>Nothing yet. Their story fills in as you watch.</p>}
        {Array.from({ length: d.through }, (_, k) => d.through - k).map((e) => {
          // Newest first (the research sheet's order): what was recorded, each with what it scored when points are shown.
          const ev = c.events.filter(([ep]) => ep === e).map(([, k, p, units]) => ({ key: k, name: names.get(k) ?? k, points: p, units: d.stats.find((s) => s.key === k)?.unit === "" ? units : 1 }));
          const gone = c.out !== null && e > c.out;
          const left = c.out === e;
          const unsure = d.unsure?.[e]?.[c.name];
          const total = gone || !points ? null : c.perEp[e - 1];
          // A property's change that episode (chunk 6): "Bosun from here (was Deckhand)".
          const moved = (c.changes ?? []).filter(([ep]) => ep === e);
          const held = (c.held ?? []).filter(([ep]) => ep === e);
          const quiet = !gone && !ev.length && !left && !moved.length && !held.length;
          if (!points && gone) return null;
          return (
            <section key={e} data-story-ep={e} className={`scroll-mt-2 border-t border-border py-2 first:border-t-0 ${gone ? "opacity-55" : ""} ${lit === e ? "nd-lit" : ""}`}>
              <header className="flex min-h-9 items-center gap-2">
                {onEpisode ? (
                  // The night itself: who else left, what happened, how it went (the drill pass, 2026-11-17).
                  <button type="button" data-story-door={e} onClick={() => onEpisode(e)} className="nd-press -my-1 inline-flex min-h-11 items-center gap-0.5 py-1">
                    <b className="type-label text-muted-foreground">Episode {e}</b>
                    <ChevronRight className="size-3.5 text-muted-foreground" aria-hidden />
                  </button>
                ) : (
                  <b className="type-label text-muted-foreground">Episode {e}</b>
                )}
                {unsure && (
                  <i data-unsure={unsure} className="whitespace-nowrap rounded-[2px] bg-secondary px-1.5 py-px text-badge font-bold not-italic text-muted-foreground">
                    {unsure === "disputed" ? "Disputed" : "1 source"}
                  </i>
                )}
                <span className="flex-1" />
                {total != null && <b className={`type-num text-num leading-none ${total > 0 ? "" : "text-muted-foreground"}`}>{pts(total)}</b>}
                {onFlag && !gone && (ev.length > 0 || left) && (
                  <button type="button" data-story-flag={e} aria-label={`Something wrong in Episode ${e}`} onClick={() => onFlag(e, c.name)} className="-mr-2 grid size-11 flex-none place-items-center text-muted-foreground">
                    <Ellipsis className="size-5" aria-hidden />
                  </button>
                )}
              </header>
              {ev.map((x, i) => (
                <div key={`${x.key}-${i}`} data-story-moment={x.key} className={`flex min-h-8 items-center gap-3 text-body-small leading-snug ${x.points || !points ? "" : "text-muted-foreground"}`}>
                  <span className="min-w-0 flex-1">
                    {/* The scored sheet: each moment led by its class's mark, so a chart column's colours are found in the story it opens. */}
                    {marks?.get(x.key) && <i className="mr-2 inline-block h-3 w-1 rounded-[1px] align-[-1px]" style={{ background: marks.get(x.key) }} aria-hidden />}
                    {x.name}
                    {x.units !== 1 && <span className="text-muted-foreground"> · {x.units.toLocaleString()}</span>}
                  </span>
                  {points && <span className="type-num flex-none text-num-row">{pts(x.points)}</span>}
                </div>
              ))}
              {moved.map(([, key, value, was]) => (
                <div key={key} data-story-change={key} className="flex min-h-8 items-center text-body-small leading-snug">
                  <span className="min-w-0 flex-1">
                    {value} from here
                    {was && <span className="text-muted-foreground"> · was {was}</span>}
                  </span>
                </div>
              ))}
              {held.map(([, line], i) => (
                <div key={`h${i}`} data-story-held className="flex min-h-8 items-center text-body-small leading-snug">
                  {line}
                </div>
              ))}
              {left && <div data-story-left className={`flex min-h-8 items-center text-body-small leading-snug ${c.finish === "won" ? "text-(--nd-good)" : c.finish ? "" : "text-live"}`}>{c.how ?? "Left the game"}</div>}
              {(quiet || gone) && <div className="flex min-h-8 items-center text-detail text-muted-foreground">{gone ? "Already out" : "Nothing recorded"}</div>}
            </section>
          );
        })}
      </div>
    </div>
  );
}

// ---------- two side by side ----------

const PAIR = ["var(--foreground)", "var(--muted-foreground)"];

/** Two castaways side by side in the show's lens (the sheet's Compare with…): one chart of both, an episode a pair of columns,
 *  then every stat read across, the higher number bold. A game's lens compares points instead (game-week.tsx CompareBody). */
export function CompareCounts({ d, a, b, words }: { d: SeasonStats; a: CastStat; b: CastStat; words: ShowData["words"] }) {
  const per = (c: CastStat) => Array.from({ length: d.through }, (_, i) => c.events.filter(([ep]) => ep === i + 1).length);
  const [pa, pb] = [per(a), per(b)];
  const max = Math.max(1, ...pa, ...pb);
  const n = d.through, colW = n <= 8 ? 40 : 28, H = 64, W = Math.max(n * colW, 120);
  const stats = d.stats.filter((s) => s.key !== "points" && (statValue(a, s.key) || statValue(b, s.key)));
  return (
    <div className="mt-3 pb-2" data-compare-sheet>
      <div className="mb-2 flex justify-between">
        {[a, b].map((c, i) => (
          <span key={c.name} className="flex w-[45%] flex-col items-center gap-1">
            <Face src={c.photo} name={c.first} out={goneHome(c)} className="size-16 rounded-[3px]" />
            <b className="flex items-center gap-1.5">
              <i className="size-2.5 rounded-[2px]" style={{ background: PAIR[i] }} aria-hidden />
              {c.first}
            </b>
          </span>
        ))}
      </div>
      <p className="type-label mt-3 text-muted-foreground">Each {words.episode.toLowerCase()}</p>
      <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none]" data-compare-chart>
        <svg width={W} height={H + 18} role="img" aria-label={`Moments each ${words.episode.toLowerCase()}: ${a.first} ${pa.join(", ")}; ${b.first} ${pb.join(", ")}`} className="block">
          <line x1={0} x2={W} y1={H} y2={H} stroke="var(--edge)" strokeWidth={1} />
          {pa.map((_, i) => {
            const bw = (colW - 10) / 2;
            return (
              <g key={i}>
                {[pa[i], pb[i]].map((v, k) => (v ? <rect key={k} x={i * colW + 4 + k * (bw + 2)} width={bw} y={H - (v / max) * (H - 8)} height={(v / max) * (H - 8)} fill={PAIR[k]} rx={1} /> : null))}
                <text x={i * colW + 4 + (colW - 8) / 2} y={H + 14} textAnchor="middle" fontSize={11} fill="var(--muted-foreground)">
                  {i + 1}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="mt-2">
        {stats.map((s) => {
          const [x, y] = [statValue(a, s.key), statValue(b, s.key)];
          return (
            <div key={s.key} className="grid min-h-10 grid-cols-[44px_1fr_44px] items-center border-b border-border text-center text-detail text-muted-foreground">
              <b className={`type-num text-num ${x > y ? "text-foreground" : "text-muted-foreground"}`}>{x || "·"}</b>
              <span className="px-1 leading-snug">{s.name}</span>
              <b className={`type-num text-num ${y > x ? "text-foreground" : "text-muted-foreground"}`}>{y || "·"}</b>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------- a sport: a list, not a wall ----------

const PAGE = 40;

function SportCast({ seasonId, show }: { seasonId: string; show: ShowData }) {
  const read = useRoster(seasonId);
  const games = lensGames(show);
  const [lens, setLens] = useState("show");
  const [q, setQ] = useState("");
  const [pos, setPos] = useState("all");
  const [shown, setShown] = useState(PAGE);
  const drill = useGameDrill(show);
  const people = useMemo<Athlete[]>(
    () =>
      (read.data?.groups ?? []).flatMap((g) =>
        g.people.map((p) => {
          const items = p.stats?.soFar ?? null;
          return { name: p.name, role: p.role, photoUrl: p.photoUrl, team: g.name, line: items?.length ? items.slice(0, 3).map((i) => `${i.value} ${i.label}`).join(" · ") : null };
        })
      ),
    [read.data]
  );
  // The player row every list of players uses (BACKLOG 350): each one's number from the league's leaders, the position chosen's
  // (one column, bars against the best shown) or, for everyone, each row's own position's number with its unit.
  const league = show.header?.sportsLeague ?? null;
  const cast = useMemo<PickCandidate[]>(() => people.map((p) => ({ id: p.name, name: p.name, team: p.team, position: p.role ? slotWord(p.role.toUpperCase()) : null, photo: p.photoUrl })), [people]);
  const nums = useBrowseNumbers(league, cast, pos === "all" ? null : pos);
  const w = show.words;
  if (read.error) return <EmptyState icon={Users} title={`Couldn't load the ${w.people.toLowerCase()}`} line={(read.error as Error).message} />;
  if (!read.data) return <div className="mx-4 mt-5 h-72 animate-pulse rounded-[4px] bg-card" aria-busy />;
  const game = games.find((g) => g.leagueId === lens) ?? null;
  const positions = [...new Set(people.map((p) => slotWord((p.role ?? "").toUpperCase())).filter(Boolean))].sort((a, b) => (POSITION_ORDER.indexOf(a) < 0 ? 99 : POSITION_ORDER.indexOf(a)) - (POSITION_ORDER.indexOf(b) < 0 ? 99 : POSITION_ORDER.indexOf(b)));
  const term = q.trim().toLowerCase();
  const found = people.filter((p) => (pos === "all" || slotWord((p.role ?? "").toUpperCase()) === pos) && (!term || p.name.toLowerCase().includes(term) || p.team.toLowerCase().includes(term)));
  // One position chosen: best first within each team (its number, one column); everyone: each team's roster as it comes.
  if (nums.single) {
    const teamAt = new Map<string, number>();
    for (const p of found) if (!teamAt.has(p.team)) teamAt.set(p.team, teamAt.size);
    const v = (p: Athlete) => nums.valueOf(nums.rowOf.get(p.name) ?? ({ id: p.name, name: p.name, short: p.name, photo: null, tag: null, sub: null, team: null, games: 0, stats: {} } as TableRow)) ?? -1;
    found.sort((a, b) => teamAt.get(a.team)! - teamAt.get(b.team)! || v(b) - v(a));
  }
  const page = found.slice(0, shown);
  const teamIds = new Map((read.data?.groups ?? []).map((g) => [g.name, g.team ?? null]));
  const teams: [string, Athlete[]][] = [];
  for (const p of page) {
    const t = teams.at(-1);
    if (t && t[0] === p.team) t[1].push(p);
    else teams.push([p.team, [p]]);
  }
  return (
    <>
      <section data-explorer data-sport-list className="mx-4 mt-4 pb-4">
        {game ? (
          <div data-lens-game={game.leagueId}>
            <LensRow games={games} lens={game.leagueId} onLens={setLens} through={0} own="Box scores" />
            <p className="mb-1 text-detail text-muted-foreground" data-lens-head>
              Points as <b className="font-semibold text-foreground">{gameName(game)}</b> counts them, and who holds each
            </p>
            <GameTable g={game} words={w} onFace={(id, n) => drill.openCast(game, id, n)} />
          </div>
        ) : (
          <>
            <label className="relative block">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <input
                type="search"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setShown(PAGE);
                }}
                placeholder={`Find a ${w.person.toLowerCase()} or team`}
                aria-label={`Find a ${w.person.toLowerCase()} or team`}
                className="h-11 w-full rounded-[4px] bg-card pl-9 pr-3 text-base outline-1 -outline-offset-1 outline-input placeholder:text-muted-foreground focus:outline-2 focus:outline-foreground"
              />
            </label>
            {positions.length > 1 && (
              <div className="-mx-4 mt-2.5 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]" role="radiogroup" aria-label="Position" data-positions>
                {["all", ...positions].map((p) => (
                  <button
                    key={p}
                    type="button"
                    role="radio"
                    aria-checked={pos === p}
                    onClick={() => {
                      setPos(p);
                      setShown(PAGE);
                    }}
                    className={`h-9 flex-none rounded-[3px] px-3 text-detail font-bold ${pos === p ? "chosen" : "text-muted-foreground outline-1 -outline-offset-1 outline-edge"}`}
                  >
                    {p === "all" ? "All" : p}
                  </button>
                ))}
              </div>
            )}
            {games.length > 0 && <LensRow games={games} lens="show" onLens={setLens} through={0} own="Box scores" />}
            <p className="mb-1 mt-3 flex items-baseline justify-between gap-2 text-detail text-muted-foreground" data-count>
              <span className="min-w-0">
                {nums.single ? <b className="font-bold text-foreground">{nums.single.label}</b> : nums.table?.rows.length ? <b className="font-bold text-foreground">Each by their position&rsquo;s number</b> : null}
                {nums.table?.through ? ` · ${nums.table.through}` : read.data.source ? `From ${read.data.source}` : ""}
              </span>
              <span className="flex-none">{found.length === people.length ? `${people.length} ${w.people.toLowerCase()}` : `${found.length} of ${people.length}`}</span>
            </p>
            {found.length === 0 && <p className="py-6 text-center text-detail text-muted-foreground">Nobody matches “{q.trim()}”.</p>}
            {teams.map(([team, list], i) => (
              <div key={`${team}-${i}`} data-team={team}>
                {teamIds.get(team) ? (
                  // The team's own sheet (the drill pass, 2026-11-17).
                  <button type="button" data-team-door={teamIds.get(team)!.id} onClick={() => openSports({ kind: "team", league: teamIds.get(team)!.league, team: teamIds.get(team)!.id })} className="nd-press type-caption mt-3 flex min-h-11 w-full items-end justify-between gap-2 border-b border-border pb-1.5 text-left text-row tracking-[0.02em] text-muted-foreground">
                    {team}
                    <ChevronRight className="size-4 flex-none" aria-hidden />
                  </button>
                ) : (
                  <p className="type-label mt-3 border-b border-border pb-1.5 text-muted-foreground">{team}</p>
                )}
                <ul className="-mx-4">
                  {list.map((p) => {
                    const blank = { id: p.name, name: p.name, short: p.name, photo: p.photoUrl, tag: null, sub: p.role ? slotWord(p.role.toUpperCase()) : null, team: null, games: 0, stats: {} } as TableRow;
                    const r = nums.rowOf.get(p.name) ?? blank;
                    const v = nums.valueOf(r);
                    const best = nums.single ? Math.max(0, ...list.map((x) => nums.valueOf(nums.rowOf.get(x.name) ?? blank) ?? 0)) : 0;
                    return (
                      <PlayerRow
                        key={p.name}
                        row={{ ...r, photo: r.photo ?? p.photoUrl } as TableRow}
                        col={nums.colOf(r)}
                        value={v}
                        unit={!nums.single}
                        bar={best > 0 && v ? v / best : 0}
                        lead={!!v && v === best}
                        onOpen={() => drill.open({ kind: "cast", name: p.name, lens: null })}
                        data={{ "data-athlete": p.name }}
                        end={<ChevronRight className="mr-1 size-4 flex-none text-muted-foreground" aria-hidden />}
                      />
                    );
                  })}
                </ul>
              </div>
            ))}
            {found.length > shown && (
              <button type="button" data-show-more onClick={() => setShown((n) => n + PAGE)} className="nd-press mt-3 h-11 w-full rounded-[6px] text-body-small font-bold outline-1 -outline-offset-1 outline-edge">
                Show {Math.min(PAGE, found.length - shown)} more
              </button>
            )}
          </>
        )}
      </section>
      {drill.sheets}
    </>
  );
}

/** The stat each sport's seasons are drawn by, where its lines have one: yards, points, home runs, goals. */
const KEY_STATS = ["YDS", "PTS", "HR", "G", "SV"];
const num = (v: string) => Number(v.replace(/,/g, ""));

/**
 * An athlete's past seasons (sports/history.ts; the user, 2026-11-15: "Sports it's important to get historical stats"): the last
 * three before this one. Their main kind of stats (the provider's first category: a quarterback's passing, a back's rushing) as
 * a bar per season on its key stat, then the table, every column the provider shows, a row per season (and per team, traded);
 * other kinds a tap open under it.
 */
export function PastSeasons({ seasonId, name, team = null }: { seasonId: string; name: string; team?: string | null }) {
  const read = useAthleteHistory(seasonId, name, true, team);
  const [more, setMore] = useState(false);
  if (read.isPending) return <div aria-busy className="mt-5 h-28 animate-pulse rounded-[3px] bg-card" />;
  const seasons = read.data?.seasons ?? [];
  if (!seasons.length) {
    return read.data?.unavailable ? <p className="mt-5 text-detail text-muted-foreground">Past seasons didn&apos;t load. Try again in a bit.</p> : null;
  }
  const cats: { key: string; name: string }[] = [];
  for (const s of seasons) for (const l of s.lines) if (!cats.some((c) => c.key === l.category)) cats.push({ key: l.category, name: l.name });
  const main = cats[0];
  return (
    <section data-past-seasons>
      <SheetCaption right={read.data?.source ? `From ${read.data.source}` : undefined}>Past seasons</SheetCaption>
      <SeasonTable seasons={seasons} cat={main.key} title={main.name} chart />
      {cats.length > 1 &&
        (more ? (
          cats.slice(1).map((c) => <SeasonTable key={c.key} seasons={seasons} cat={c.key} title={c.name} />)
        ) : (
          <button type="button" data-past-more onClick={() => setMore(true)} className="mt-1 flex min-h-11 items-center gap-1.5 text-left text-body-small font-semibold text-muted-foreground">
            {cats.slice(1).map((c) => c.name).join(", ")}
            <ChevronDown className="size-4 flex-none" aria-hidden />
          </button>
        ))}
    </section>
  );
}

function SeasonTable({ seasons, cat, title, chart }: { seasons: PastSeason[]; cat: string; title: string; chart?: boolean }) {
  const rows = seasons.flatMap((s) => s.lines.filter((l) => l.category === cat).map((l) => ({ s, l })));
  if (!rows.length) return null;
  const labels = rows[0].l.labels;
  const key = labels.findIndex((x) => KEY_STATS.includes(x.toUpperCase()));
  const vals = key >= 0 ? rows.map((r) => num(r.l.values[key] ?? "0")) : [];
  const top = Math.max(1, ...vals.filter((v) => Number.isFinite(v)));
  return (
    <div className="mt-2" data-season-table={cat}>
      <p className="mb-1.5 text-detail font-semibold">{title}</p>
      {chart && key >= 0 && (
        <div className="mb-3 flex flex-col gap-1.5" aria-label={`${labels[key]} by season`} data-season-bars>
          {rows.map((r, i) => (
            <div key={`${r.s.season}-${r.l.team ?? i}`} className="flex items-center gap-2.5">
              <span className="type-num w-14 flex-none text-detail text-muted-foreground">{r.s.label}</span>
              <span className="relative h-3 flex-1" aria-hidden>
                <i className="absolute inset-y-0 left-0 rounded-[2px] bg-foreground" style={{ width: `${Math.max(2, ((Number.isFinite(vals[i]) ? vals[i] : 0) / top) * 100)}%` }} />
              </span>
              <b className="type-num w-[72px] flex-none text-right text-num-row">
                {r.l.values[key]} <small className="text-badge font-normal text-muted-foreground">{labels[key]}</small>
              </b>
            </div>
          ))}
        </div>
      )}
      <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:thin]">
        <table className="w-max min-w-full border-collapse text-detail">
          <thead>
            <tr className="text-badge uppercase tracking-[0.04em] text-muted-foreground">
              <th className="sticky left-0 bg-card pr-3 text-left font-semibold">Season</th>
              {labels.map((x, i) => (
                <th key={i} className={`px-2 text-right font-semibold ${i === key ? "text-foreground" : ""}`}>
                  {x}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={`${r.s.season}-${r.l.team ?? i}`} className="border-t border-border">
                <td className="sticky left-0 whitespace-nowrap bg-card py-1.5 pr-3 font-semibold">
                  {r.s.label}
                  {r.l.team && rows.filter((x) => x.s.season === r.s.season).length > 1 ? <small className="ml-1 font-normal text-muted-foreground">{r.l.team}</small> : null}
                </td>
                {r.l.values.map((v, k) => (
                  <td key={k} className={`type-num px-2 text-right ${k === key ? "font-bold" : ""}`}>
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
