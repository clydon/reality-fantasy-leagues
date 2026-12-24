"use client";

import { startTransition, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronDown, ChevronRight, Search, Users } from "lucide-react";
import { useRoster, useSeasonStats, useFill, type CastStat, type GameView, type SeasonStats } from "../data";
import { GAME_NAMES } from "@/lib/server/league-season";
import { useNav } from "../nav";
import { paths } from "../routes";
import { openWhere, type ShowData } from "../screens/show-space";
import { openSports } from "../sports/sheets";
import { TwoWay } from "../stats/stats-table";
import { PlayerRow } from "../stats/pick-list";
import { useBrowseNumbers, type PickCandidate } from "../stats/sport-pick";
import type { TableRow } from "@/lib/stats/table";
import { EmptyState } from "../ui/parts";
import { FitName } from "../ui/fit-line";
import { openFace } from "../face/open";
import { useGameDrill } from "./game-sheets";
import { GameTable, POSITION_ORDER, slotWord } from "./game-week";
import { CastComing, EpisodesComing } from "./getting-ready";
import { Face } from "./parts";
import { RecapsCard } from "./recaps";
import { ScoringLink } from "./scoring";
import { finishWord, goneHome } from "./finish";
import { StatsHome } from "./every/home";
import { HeldRows, useEvery } from "./every/page";
import { keepView, readView, sideKey, useSeat, type CastView } from "./every/pieces";
import { useOpenReveal } from "./reveal";
import { Crowd, isCrowd } from "./crowd";
import { markWords } from "./tonight/words";
import { mainValue } from "@/lib/cast-props-words";
import { propertyMatches } from "@/lib/game/formats/rulebook-schema.js";

// Players / Cast (the design round's step 5: docs/design-round/step5-cast-spec.md, -first-view.md, -shape.md). The show's own
// facts, never one game's points unless a game is chosen (Phase 0 decision 6):
//   - the face wall: who's still in, by the groups people are on now (a show whose faction is a secret role groups Still in), then
//     who's out, newest first. Names only: no numbers, no team tags.
//   - Stats: who leads what, and every stat the rulebook records by the show's parts (every/home.tsx; docs/PLAN-every-stat.md), each with
//     its own page under the tab.
//   - A tap on a face opens that person's card (src/new/face).
// A sport (the short check at hundreds of athletes): no wall: search and positions first, then rows by team with each one's line
// so far from the box scores, 40 at a time; the athlete's sheet draws their games. Every number is counted on the server up to
// where you are (GET /api/seasons/[id]/stats, /every-stat); `?view=stats` opens that side, an older link's `?rank=<stat>` that stat's page.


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

/** The chosen plate of a switch that isn't a move (Counted by, Who has them in): raised and outlined in bone, never a fill, so it
 *  never outshines the face or what's due (the check, 2026-11-16). */
const plate = (on: boolean) =>
  `h-11 flex-none whitespace-nowrap rounded-[3px] px-3.5 text-body-small font-bold outline-1 -outline-offset-1 ${on ? "bg-secondary text-foreground outline-foreground" : "text-muted-foreground outline-edge"}`;

type Athlete = { name: string; role: string | null; photoUrl: string | null; team: string; line: string | null };

// ---------- a competition show ----------

function ShowCast({ seasonId, show }: { seasonId: string; show: ShowData }) {
  const params = useSearchParams();
  const nav = useNav();
  const openReveal = useOpenReveal();
  const couchId = show.couch?.id ?? null;
  const full = useSeasonStats(seasonId, couchId);
  const every = useEvery(seasonId, show);
  // Getting it ready (getting-ready.tsx): while the cast is coming, its frames instead of "No cast yet".
  const filling = show.readOnly ? null : (show.header?.filling ?? null);
  const fillState = useFill(seasonId, !!filling).data;
  // Faces · Stats: a link's ?view=, else the last one used on this phone (docs/PLAN-player-stats.md decision 3: Faces first, remembered),
  // which is read on the phone; the server's render shows Faces.
  const asked = params.get("view");
  // A link's side holds until you turn it yourself: Back to here finds the side you left.
  const [seat, setSeat] = useSeat(sideKey(seasonId, asked));
  const stored = useSyncExternalStore(() => () => {}, readView, () => "faces" as CastView);
  const [chosen, setChosen] = useState<CastView | null>(null);
  const view = chosen ?? seat.side ?? (asked === "stats" || asked === "faces" ? asked : stored);
  const setView = (v: CastView) => {
    setChosen(v);
    setSeat({ side: v });
    keepView(v);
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
  // Where you are, in the words every tab says it in; it opens where to change it, and what's waiting to be revealed.
  const [at, left] = (all.seenThrough === null ? "Results as they come" : markWords(all.seenThrough, show.latestAired, show.header?.episodeCount ?? 0)).split(" · ");
  const where = (
    <button type="button" data-cast-where onClick={() => openWhere(show, openReveal)} className="nd-press type-row -ml-1 flex min-h-11 min-w-0 flex-1 items-center gap-1 px-1 text-left">
      {/* What's left under it, as the show's other tabs have it: its dot began the second line at 390. */}
      <span className="min-w-0 leading-tight">
        {at}
        {left && <span className="block text-body-small font-normal text-muted-foreground">{left}</span>}
      </span>
      <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
  const bar = "flex min-h-14 items-center justify-between gap-3 border-b border-border px-4";
  if (!all.through) {
    // Nothing counted yet (no results up to where you are): who's in it anyway, and (a show made a game that nobody plays) its
    // results to look up, or their progress (recaps.tsx).
    return (
      <>
        <div className={bar}>{where}</div>
        {fillState?.status === "going" && fillState.steps.some((s) => s.key === "episodes") ? <EpisodesComing f={fillState} /> : <RecapsCard seasonId={seasonId} show={show} eps={null} />}
        <section data-explorer data-no-stats className="mx-4 mt-4 pb-4">
          <PropertyChips d={all} chosen={only} onChoose={setOnly} />
          {/* Who's in it opens who they are, before any numbers (docs/PLAN-cast-properties.md: a draft before the premiere). */}
          <FaceWall d={all} people={filtered(all.cast)} onTap={(c) => openFace(seasonId, c.name)} />
          <p className="mt-5 text-detail leading-snug text-muted-foreground">
            {all.seenThrough === 0
              ? `Their numbers fill in as you watch, up to the ${w.episode.toLowerCase()} you're on, never past it.`
              : `No results are in yet for the ${w.episodes.toLowerCase()} you've seen. Their numbers fill in as they come in.`}
          </p>
          <ScoringLink seasonId={seasonId} variant="line" />
        </section>
        {drill.sheets}
      </>
    );
  }

  return (
    <>
      <div className={bar}>
        {where}
        <span className="w-[172px] flex-none">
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
      </div>
      <RecapsCard seasonId={seasonId} show={show} eps={null} />
      {view === "faces" ? (
        <section data-explorer className="mx-4 mt-4 pb-4">
          <MakeupStrip d={all} />
          <div className="mt-4">
            <PropertyChips d={all} chosen={only} onChoose={setOnly} />
          </div>
          <FaceWall d={all} people={filtered(all.cast)} onTap={(c) => openFace(seasonId, c.name)} />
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

/**
 * The cast's makeup in one line (the journey's Faces: "Toka 4 · Savu 4 · Dina 5 · 5 out"): each group's size as a share of one
 * bar, then who's out; a group's name jumps to it on the wall. Only for a show in groups (or one its main property groups).
 */
function MakeupStrip({ d }: { d: SeasonStats }) {
  const inNow = d.cast.filter((c) => c.out === null);
  const out = d.cast.filter(goneHome).length;
  const by = groupingProperty(d);
  const parts: { name: string; n: number; colour: string | null }[] = d.groups.length
    ? d.groups.map((g) => ({ name: g.name, n: inNow.filter((c) => c.group === g.name).length, colour: g.colour }))
    : by
      ? by.values!.map((v) => ({ name: v, n: inNow.filter((c) => c.props?.[by.key] === v).length, colour: null }))
      : [];
  const shown = parts.filter((p) => p.n > 0);
  if (shown.length < 2 && !out) return null;
  const jump = (name: string) => document.querySelector(`[data-group="${CSS.escape(name)}"]`)?.scrollIntoView({ block: "start", behavior: "smooth" });
  // A group with no colour of its own (a property's value) wears a step of the foreground, so neighbours still part.
  const fill = (p: { colour: string | null }, i: number) => p.colour ?? `color-mix(in oklab, var(--foreground) ${72 - i * 16}%, transparent)`;
  return (
    <div data-makeup className="mt-3.5">
      <div aria-hidden className="flex h-2.5 gap-0.5 overflow-hidden rounded-[5px]">
        {shown.map((p, i) => (
          <i key={p.name} className="block h-full" style={{ flex: p.n, background: fill(p, i) }} />
        ))}
        {out > 0 && <i className="block h-full bg-secondary" style={{ flex: out }} />}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[13.5px]">
        {shown.map((p, i) => (
          <button key={p.name} type="button" data-makeup-group={p.name} onClick={() => jump(p.name)} className="inline-flex min-h-8 items-center gap-1.5 font-semibold">
            <i aria-hidden className="size-2.5 rounded-[2px]" style={{ background: fill(p, i) }} />
            {p.name} <b className="font-extrabold">{p.n}</b>
          </button>
        ))}
        {out > 0 && (
          <button type="button" data-makeup-group="Out" onClick={() => jump("Out")} className="inline-flex min-h-8 items-center gap-1.5 font-semibold text-muted-foreground">
            <i aria-hidden className="size-2.5 rounded-[2px] bg-secondary" />
            Out <b className="font-extrabold">{out}</b>
          </button>
        )}
        <span className="ml-auto text-muted-foreground">
          {inNow.length} of {d.cast.length} in
        </span>
      </div>
    </div>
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

/** Filter chips: each listed property the wall doesn't group by, with two or more of its values in the cast (The Challenge's
 *  Veteran and Rookie under its teams). One quiet row each: All, then each value and how many. */
function PropertyChips({ d, chosen, onChoose }: { d: SeasonStats; chosen: { key: string; value: string } | null; onChoose: (v: { key: string; value: string } | null) => void }) {
  const by = groupingProperty(d);
  const rows = (d.properties ?? [])
    .filter((p) => p.values && p.key !== by?.key)
    .map((p) => ({ p, values: p.values!.map((v) => [v, d.cast.filter((c) => propertyMatches(p, c.props?.[p.key], v)).length] as const).filter(([, n]) => n > 0) }))
    .filter((r) => r.values.length > 1);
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

export function FaceWall({ d, people, onTap, picking, bare }: { d: SeasonStats; people: CastStat[]; onTap: (c: CastStat) => void; picking?: string | null; bare?: boolean }) {
  const inNow = people.filter((c) => c.out === null);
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
      {groups
        .filter(([, list]) => list.length)
        .map(([name, list, colour]) => (
          <div key={name} className="mt-4 first:mt-1" data-group={name}>
            <div className="mb-2 flex items-center gap-2">
              {colour && <i className="size-2.5 rounded-[2px]" style={{ background: colour }} aria-hidden />}
              <b className="type-caption text-[19px] leading-none">{name}</b>
              <small className="text-detail text-muted-foreground">{list.length}</small>
            </div>
            {isCrowd(list) ? (
              <Crowd people={list} first={60} onOpen={bare ? undefined : onTap} line={(c) => [mainValue(c.props, d.properties) ?? c.position ?? null, goneHome(c) ? `Ep ${c.out}` : finishWord(c)].filter(Boolean).join(" · ") || null} label={`All ${list.length}`} />
            ) : (
            <div className="grid grid-cols-4 gap-x-2 gap-y-2.5">
              {list.map((c) => {
                const out = goneHome(c);
                const what = mainValue(c.props, d.properties) ?? c.position ?? null;
                const body = (
                  <>
                    <Face src={c.photo} name={c.first} out={out} className={`mb-1 aspect-[4/5] w-full rounded-[3px] ${out ? "opacity-60" : ""}`} />
                    <b className={`type-caption block text-body-small leading-tight ${out ? "text-muted-foreground" : ""}`}>
                      <FitName px={14}>{c.first}</FitName>
                    </b>
                    {(out || what || c.finish) && <small className="block truncate text-[12px] leading-tight text-muted-foreground" data-cast-line>{[what, out ? `Ep ${c.out}` : finishWord(c)].filter(Boolean).join(" · ")}</small>}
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
                    aria-label={`${c.name}${out ? `, out in episode ${c.out}` : ""}`}
                    onClick={() => onTap(c)}
                    className={`nd-press min-w-0 text-left ${picking === c.name ? "rounded-[3px] outline-2 outline-offset-2 outline-foreground" : ""}`}
                  >
                    {body}
                  </button>
                );
              })}
            </div>
            )}
          </div>
        ))}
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
                        onOpen={() => drill.open({ kind: "cast", name: p.name })}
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
