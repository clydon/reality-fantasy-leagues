"use client";

import { Peek } from "@/new/face/peek";
import { called as first } from "@/lib/game/cast-name.js";
import { useMemo, useState } from "react";
import { sportOf } from "@/lib/sports";
import { surname } from "@/lib/sports/matchup-game";
import { headlinePoints, SportPick, type PickCandidate } from "../stats/sport-pick";
import { Check, ChevronDown, Minus, Plus, TrendingUp } from "lucide-react";
import { useSeasonStats, type QuestionFace, type QuestionView } from "../data";
import { Chip } from "../ui/parts";
import { FitName } from "../ui/fit-line";
import { toast } from "../ui/toast";
import { CrowdPick, isCrowd } from "./crowd";
import { Face } from "./parts";
import { TeamMark } from "../sports/parts";
import { clockOf, dayOf, useNow, useSumsWait } from "../sports/scores";
import { MatchupPanel } from "../sports/matchup-panel";
import { favoriteOf, pickersIn, useListedGames, type Picker } from "../sports/week-picks";
import { useCouchTeams, useCurrentCouch, useHome, type WeekGame } from "../data";
import { Plates } from "./people-look";

// The sixteen ways a question is answered (docs/PLAN-start-a-game-gpt.md U1; U0's Round 2 "every kind of question in its four
// states"): one control per answer kind in game-spec answers.js answerProblem, each giving exactly the value it checks, drawn the
// same on a game's own page (game-page.tsx, the move in place) and in the questions sheet (questions.tsx, Your moves). Chosen is
// white (a ring or a filled chip), never yellow: the screen's one yellow is the strip's, or the sheet's Save. A tap on what's chosen
// takes it back. Under the control, its riders (a stake, what it's worth now, a rollover, beat the bot). Weekly Calls' calls are
// Call it's sheet (calls.tsx), so `calls` is never answered here.

type Value = unknown;
/** `plain` (lane 5, C4: the picker sheet): the faces in the cast's order with no stat line under them and no tick on the chosen one
 *  (a tick means right); Stats stays a tap away. */
type Props = { q: QuestionView; value: Value; onValue: (v: Value) => void; others?: QuestionView[]; onPlayer?: (id: string, name: string) => void; plain?: boolean };

import { castName } from "./moves";
import { ShowPick } from "../stats/show-pick";
import { TrackRecord } from "../stats/track-record";
import { PickNumberList, PickStatsSwitch, PlainPickList } from "../stats/pick-list";
import { StatsTableView, type TableSort } from "../stats/stats-table";
import type { StatsTable, TableChip, TableCol, TableRow } from "@/lib/stats/table";

/** Short names for the people in one control: first names, unless two share one (a cast can: two Mikes); then the first name and
 *  last initial, and if even that's shared, the whole name. So no two choices ever read the same (the gameplay bench's
 *  indistinct-choices check, 2026-11-12). */
function shortNames(faces: { name: string }[]): (name: string) => string {
  const initialed = (n: string) => {
    const w = n.trim().split(/\s+/);
    return w.length > 1 ? `${w[0]} ${w[w.length - 1][0]}.` : n;
  };
  const tally = (f: (n: string) => string) => faces.reduce((m, x) => m.set(f(x.name), (m.get(f(x.name)) ?? 0) + 1), new Map<string, number>());
  const firsts = tally(first), initials = tally(initialed);
  return (name) => ((firsts.get(first(name)) ?? 0) <= 1 ? first(name) : (initials.get(initialed(name)) ?? 0) <= 1 ? initialed(name) : name);
}
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const idsOf = (v: unknown): string[] => (Array.isArray(v) ? (v as string[]) : typeof v === "string" && v ? [v] : []);

/** The answers this file has a control for: all but Weekly Calls' (Call it's). */
export const ANSWERED_HERE: QuestionView["answer"][] = ["person", "group", "yesNo", "number", "overUnder", "choice", "order", "confidence", "chips", "split", "pairs", "side", "bracket", "trivia", "ticket"];

/** One question's control and its riders. A wager wraps the answer as { answer, stake }. */
export function Answer({ q, value, onValue, others = [], onPlayer, plain = false }: Props) {
  if (q.wager !== null && q.answer !== "ticket") return <BetAnswer q={q} value={value} onValue={onValue} others={others} onPlayer={onPlayer} />;
  return (
    <>
      {q.track && q.seasonId && !plain && <TrackRecord seasonId={q.seasonId} col={q.track} />}
      <Control q={q} value={value} onValue={onValue} others={others} onPlayer={onPlayer} plain={plain} />
      <Riders q={q} />
    </>
  );
}

function Control({ q, value, onValue, others = [], onPlayer, plain = false }: Props) {
  if (q.each === "game") return <EachGame q={q} value={value} onValue={onValue} />;
  if (q.each === "person") return <EachPerson q={q} value={value} onValue={onValue} />;
  switch (q.answer) {
    case "person":
    case "group":
      return <Faces q={q} value={value} onValue={onValue} onPlayer={onPlayer} plain={plain} />;
    case "number":
      return <NumberStep value={typeof value === "number" ? value : null} max={(q.settle as { by?: string } | null)?.by === "outside" ? 10 : 100000} onValue={onValue} />;
    case "order":
    case "confidence":
      return <Order q={q} value={value} onValue={onValue} plain={plain} />;
    case "chips":
      return <Chips q={q} value={value} onValue={onValue} />;
    case "split":
      return <Split value={value} onValue={onValue} />;
    case "pairs":
      return <Pairs q={q} value={value} onValue={onValue} />;
    case "side":
      return <Sides faces={q.faces ?? []} value={typeof value === "string" ? value : null} onValue={onValue} label={q.ask} />;
    case "bracket":
      return <Bracket q={q} value={value} onValue={onValue} />;
    case "trivia":
      return <Trivia q={q} value={value} onValue={onValue} />;
    case "ticket":
      return <Ticket q={q} value={value} onValue={onValue} others={others} />;
    default:
      return <Options q={q} value={value} onValue={onValue} />;
  }
}

/** Yes or no, over or under, one of its options: chips. */
function Options({ q, value, onValue }: Props) {
  const options: [string, string][] =
    q.answer === "yesNo" ? [["yes", "Yes"], ["no", "No"]] : q.answer === "overUnder" ? [["over", `Over ${q.line ?? ""}`], ["under", `Under ${q.line ?? ""}`]] : (q.options ?? []).map((o) => [o, o]);
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={q.ask}>
      {options.map(([key, label]) => (
        <Chip key={key} on={value === key} data-answer-option={key} onClick={() => onValue(value === key ? null : key)} className="h-11 px-5 text-row">
          {label.trim()}
        </Chip>
      ))}
    </div>
  );
}

/** A face to tap: its photo, its name and qualifier under it, a badge in its corner (a tick, a rank). */
function FaceButton({ seasonId, f, on, dim, badge, onClick, group, label }: { seasonId?: string; f: QuestionFace; on: boolean; dim?: boolean; badge?: string | null; onClick: () => void; group?: boolean; label?: string }) {
  return (
    <div className="relative min-w-0">
      <button
        type="button"
        aria-pressed={on}
        data-answer-face={f.id}
        data-answer-name={f.name}
        aria-label={f.name}
        onClick={onClick}
        className={`nd-press relative block w-full min-w-0 rounded-[3px] text-left ${on ? "outline-2 outline-offset-1 outline-foreground" : ""}`}
      >
        <Face src={f.photo} name={f.name} className={`aspect-square w-full rounded-[3px] text-[24px] ${dim ? "saturate-[.5]" : ""}`} />
        {badge && (
          <span className="type-num absolute left-1 top-1 grid size-6 place-items-center rounded-full bg-foreground text-num-row text-background">
            {badge === "✓" ? <Check className="size-3.5" strokeWidth={3} aria-hidden /> : badge}
          </span>
        )}
        <b className="type-caption mt-1 block text-body-small">
          <FitName px={14}>{group ? f.name : (label ?? first(f.name))}</FitName>
        </b>
      </button>
      {!group && <Peek seasonId={seasonId} who={f} called={label ?? first(f.name)} choose={{ label: on ? "Take it back" : `Answer ${label ?? first(f.name)}`, quiet: on, onChoose: onClick }} />}
    </div>
  );
}

/** Before any game counts: the positions a stat group's question is about, first (football's; other sports list everyone). */
const GROUP_POSITIONS: Record<string, string[]> = { passing: ["QB"], rushing: ["RB", "QB", "FB"], receiving: ["WR", "TE", "RB"], kicking: ["K"], defense: ["LB", "DE", "DT", "CB", "S"] };

/**
 * A person a sport's stat settles ("Who throws for the most yards?"; docs/PLAN-player-stats.md Phase 4, the shared parts): Pick lists
 * this game's players on the stat a game, best first (the ring picks, the name opens their season), whoever has none folded; Stats is
 * the shared table (a game, last game, season, games, the group's counts), the pick shared. The numbers are pickStats's, at your mark.
 */
function StatPicker({ q, value, onValue, onPlayer }: Props) {
  const s = q.stats!;
  const pick = q.pick ?? 1;
  const chosen = idsOf(value);
  const [view, setView] = useState<"pick" | "stats">("pick");
  const [sort, setSort] = useState<TableSort | null>(null);
  // This game's two teams only, when they're known (a team's season casts every team it plays: the rest play other weeks).
  const faces = (q.faces ?? []).filter((f) => s.rows[f.id]?.inGame !== false);
  const tap = (id: string) => {
    if (chosen.includes(id)) return onValue(pick === 1 ? null : chosen.filter((x) => x !== id));
    if (pick === 1) return onValue(id);
    if (chosen.length >= pick) return toast.quiet(`${pick} at most: take one off first`);
    onValue([...chosen, id]);
  };
  // A sport with its season's leaders (the NFL's, the NBA's...): the pick Make a game and the drafts use (sport-pick.tsx), so the
  // question reads the whole season, photos and each player's games, not only the games this league kept (a one-game pool's none).
  const leaders = !!sportOf(s.league)?.leaders;
  const cast = useMemo<PickCandidate[]>(() => faces.map((f) => {
    const r = s.rows[f.id];
    return { id: f.id, name: f.name, team: r?.teamName ?? null, position: r?.position ?? null, out: r?.injury && /^(o|out|ir|d)$/i.test(r.injury) ? r.injury : null };
  }), [faces, s.rows]);
  // docs/PLAN-player-stats.md: the question's stat a game leads (its direction the question's: most or least), the shared table.
  const least = (q.settle as { take?: string } | undefined)?.take === "least";
  const per: TableCol = { id: "per", short: `${s.stat.short}/G`, label: `${s.stat.label} a game`, of: { season: 1 }, per: "game", better: least ? "lower" : "higher", digits: 1 };
  const chip: TableChip = {
    key: s.group,
    label: s.stat.label,
    cols: [
      per,
      // Over "known" (1 when their last game is ours to say), so an unknown one reads "–", never 0.
      { id: "last", short: "Last", label: `${s.stat.label}, last game`, of: { last: 1 }, per: { known: 1 }, better: per.better, digits: 0 },
      { id: "season", short: "Season", label: `${s.stat.label}, season`, of: { season: 1 }, better: per.better, digits: 0 },
      // Games played: what a per-game number is out of (one game's 382 isn't a season's).
      { id: "GP", short: "GP", label: "Games played", of: { GP: 1 }, better: "higher", digits: 0 },
      ...s.more.map((m): TableCol => ({ id: m.key, short: m.short, label: m.label, of: { [m.key]: 1 }, better: "higher", digits: 0 })),
    ],
  };
  const rows: TableRow[] = faces.map((f) => {
    const r = s.rows[f.id];
    const w = f.name.trim().split(/\s+/);
    return {
      id: f.id,
      name: f.name,
      short: w.length > 1 ? `${w[0][0]}. ${w.slice(1).join(" ")}` : f.name,
      photo: f.photo,
      tag: r?.team ? { label: r.team, colour: null } : null,
      sub: r?.position ?? null,
      number: r?.number ?? null,
      team: r?.team ?? null,
      games: r?.games ?? 0,
      stats: r ? { season: r.season, last: r.last ?? 0, known: r.last === null ? 0 : 1, GP: r.games, ...r.more } : {},
      out: r?.injury && /^(o|out|ir|d)$/i.test(r.injury) ? r.injury : null,
    };
  });
  const table: StatsTable = { chips: [chip], rows, through: s.games ? "this season" : "no games yet this season", word: "player", held: null, source: null };
  const named = rows.find((r) => chosen.includes(r.id))?.short ?? null;
  const open = (r: TableRow) => onPlayer?.(r.id, r.name);
  const own = (
    <div data-answer-table={s.stat.key}>
      <PickStatsSwitch view={view} onView={setView} picked={named} />
      {view === "pick" ? (
        s.games ? (
          <PickNumberList rows={rows} col={per} through={table.through} picked={(r) => chosen.includes(r.id)} onToggle={(r) => tap(r.id)} onOpen={open} why={(r) => r.out ?? null} restLabel={(n) => `Everyone else in this game · ${n}`} />
        ) : (
          <PlainPickList rows={rows} first={(r) => (GROUP_POSITIONS[s.group] ?? []).includes(r.sub ?? "")} picked={(r) => chosen.includes(r.id)} onToggle={(r) => tap(r.id)} onOpen={onPlayer && open} line="No games yet this season, so here's everyone by name, the likeliest positions first." restLabel={(n) => `Everyone else in this game · ${n}`} />
        )
      ) : (
        <div className="mt-3" data-pick-stats>
          <StatsTableView
            table={table}
            chip={chip}
            rows={rows}
            sort={sort ?? { col: "per", flip: false }}
            onSort={setSort}
            sport
            onOpen={open}
            restLabel={(n) => `Not enough to rank · ${n}`}
            pick={{ why: (r) => r.out ?? null, picked: (r) => chosen.includes(r.id), onToggle: (r) => tap(r.id) }}
          />
        </div>
      )}
      {/* The count once: the leaders' pick says it below, this list too when it's the fallback (lane 6 part 27). */}
      {pick > 1 && !leaders && <p className="mt-2 text-detail text-muted-foreground" data-answer-count>{`${chosen.length} of ${pick} named`}</p>}
    </div>
  );
  if (!leaders) return own;
  return (
    <div data-answer-table={s.stat.key}>
      <SportPick league={s.league} cast={cast} points={{ [s.stat.key]: 1 }} likely={GROUP_POSITIONS[s.group] ?? []} picked={chosen} onToggle={tap} poolName={q.ask} fallback={own} />
      {pick > 1 && <p className="mt-2 text-detail text-muted-foreground" data-answer-count>{`${chosen.length} of ${pick} named`}</p>}
    </div>
  );
}

/** Someone, or a group (A6): faces. Naming more than one, up to its pick. */
function Faces({ q, value, onValue, onPlayer, plain = false }: Props) {
  if (q.stats && q.answer === "person") return <StatPicker q={q} value={value} onValue={onValue} onPlayer={onPlayer} />;
  const pick = q.pick ?? 1;
  // An athlete by surname, a team's defense by its nickname ("London", "Giants D/ST"), never a first name.
  const cast = (q.faces ?? []).map((f) => ({ name: f.name, role: "P", last: f.last }));
  const called = shortNames(q.faces ?? []);
  const short = (name: string) => (q.league ? castName(cast.find((c) => c.name === name), { cast }) : called(name));
  const chosen = idsOf(value);
  const tap = (id: string) => {
    if (chosen.includes(id)) return onValue(pick === 1 ? null : chosen.filter((x) => x !== id));
    if (pick === 1) return onValue(id);
    if (chosen.length >= pick) return toast.quiet(`${pick} at most: take one off first`);
    onValue([...chosen, id]);
  };
  const plates = q.answer === "person" && isCrowd(q.faces ?? []) ? (
    <CrowdPick people={q.faces ?? []} chosen={chosen} onTap={tap} attrs={(id, name) => ({ "data-answer-face": id, "data-answer-name": name })} label={q.ask} />
  ) : (
    <div className="grid grid-cols-4 gap-2" role="group" aria-label={q.ask}>
      {(q.faces ?? []).map((f) => (
        <FaceButton key={f.id} seasonId={q.seasonId} f={f} label={short(f.name)} on={chosen.includes(f.id)} dim={!!chosen.length && !chosen.includes(f.id)} badge={chosen.includes(f.id) && !plain ? "✓" : null} onClick={() => tap(f.id)} group={q.answer === "group"} />
      ))}
    </div>
  );
  return (
    <>
      {q.from === "team" && <p className="mb-2 text-detail text-muted-foreground">From your team</p>}
      {/* docs/PLAN-player-stats.md: a question naming the show's people gets its number and Pick · Stats (the server's lead). A sport's,
          no stat settling it: the player picker every list of players uses (BACKLOG 350), the sport's headline number. */}
      {q.league && q.answer === "person" ? (
        <SportPick
          league={q.league}
          cast={(q.faces ?? []).map((f) => ({ id: f.id, name: f.name, team: null, photo: f.photo }))}
          points={q.lead?.of ?? headlinePoints(q.league)}
          likely={[]}
          picked={chosen}
          onToggle={tap}
          poolName={q.ask}
          fallback={plates}
        />
      ) : q.lead && q.groupRecord && q.answer === "group" ? (
        <GroupPick q={q} chosen={chosen} onTap={tap} />
      ) : q.lead && q.seasonId && q.answer === "person" ? (
        <ShowPick
          seasonId={q.seasonId}
          couchId={null}
          lead={q.lead}
          choices={(q.faces ?? []).map((f) => ({ id: f.id, name: f.name, photo: f.photo, group: null, why: null, owner: f.team ?? null }))}
          chosen={chosen}
          onTap={tap}
          pickName={q.ask}
          plates={plates}
          plain={plain}
        />
      ) : (
        plates
      )}
      {pick > 1 && <p className="mt-2 text-detail text-muted-foreground" data-answer-count>{`${chosen.length} of ${pick} named`}</p>}
    </>
  );
}

/**
 * A group answer with its record (docs/PLAN-player-stats.md; the mock's t-group: "Which tribe wins immunity?"): each group by how many
 * episodes someone on it then had the moment, most first, out of the episodes it was there for (src/lib/stats/groups.ts: through
 * swaps). A tap picks, as the faces do.
 */
function GroupPick({ q, chosen, onTap }: { q: QuestionView; chosen: string[]; onTap: (id: string) => void }) {
  const rec = q.groupRecord ?? {};
  const col = q.lead!;
  const colours = useSeasonStats(q.seasonId ?? "", null, null, !!q.seasonId).data?.groups ?? [];
  const colourOf = (name: string) => colours.find((g) => g.name.toLowerCase() === name.toLowerCase())?.colour ?? null;
  const faces = [...(q.faces ?? [])].sort((a, b) => (rec[b.id]?.n ?? -1) - (rec[a.id]?.n ?? -1) || (rec[a.id]?.of ?? 0) - (rec[b.id]?.of ?? 0) || a.name.localeCompare(b.name));
  const through = Math.max(0, ...Object.values(rec).map((r) => r.of));
  return (
    <div data-group-pick>
      <p className="flex items-baseline justify-between gap-2 pb-2 text-detail text-muted-foreground">
        <span className="min-w-0">
          <b className="font-bold text-foreground">{col.label}</b>
          {through ? ` · over ${through} ${through === 1 ? "episode" : "episodes"}` : ""}
        </span>
        <span className="flex-none">most first</span>
      </p>
      <div className="grid gap-2" role="group" aria-label={q.ask}>
        {faces.map((f) => {
          const r = rec[f.id];
          const on = chosen.includes(f.id);
          const colour = colourOf(f.name);
          return (
            <button
              key={f.id}
              type="button"
              data-answer-face={f.id}
              data-answer-name={f.name}
              aria-pressed={on}
              aria-label={`${f.name}${r ? `, ${r.n} of ${r.of}` : ""}`}
              onClick={() => onTap(f.id)}
              className={`nd-press relative flex min-h-16 items-center gap-3 overflow-hidden rounded-[5px] bg-plate px-3.5 text-left text-plate-foreground ${on ? "shadow-[0_0_0_3px_var(--card),0_0_0_5px_var(--foreground)]" : ""}`}
            >
              <i aria-hidden className="absolute inset-y-0 left-0 w-1.5" style={{ background: colour ?? "var(--plate-muted)" }} />
              <b className="type-caption min-w-0 flex-1 truncate pl-1 text-[22px]">{f.name}</b>
              {r ? (
                <span className="flex-none text-right">
                  <b className="type-num block text-num-lead leading-none">{r.n}</b>
                  <small className="text-[12px] text-plate-muted">of {r.of}</small>
                </span>
              ) : (
                <small className="text-detail text-plate-muted">New</small>
              )}
              {on && (
                <span className="grid size-[26px] flex-none place-items-center rounded-full bg-foreground text-background">
                  <Check className="size-[15px]" strokeWidth={3} aria-hidden />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** A number on a stepper (an episode's rating, 0 to 10). */
function NumberStep({ value: n, max, onValue }: { value: number | null; max: number; onValue: (v: Value) => void }) {
  return (
    <div className="flex items-center gap-2" data-answer-number>
      <Step label="One less" disabled={!n} onClick={() => onValue(n === null ? 0 : Math.max(0, n - 1))} icon="minus" />
      <b className="type-num min-w-[64px] text-center text-[32px] leading-none" aria-live="polite">
        {n ?? "–"}
      </b>
      <Step label="One more" disabled={n !== null && n >= max} onClick={() => onValue(n === null ? (max === 10 ? 5 : 1) : Math.min(max, n + 1))} icon="plus" />
      {n !== null && (
        <button type="button" onClick={() => onValue(null)} className="ml-auto h-11 px-2 text-sm font-semibold text-muted-foreground">
          Take it back
        </button>
      )}
    </div>
  );
}

function Step({ label, disabled, onClick, icon }: { label: string; disabled?: boolean; onClick: () => void; icon: "minus" | "plus" }) {
  const I = icon === "minus" ? Minus : Plus;
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={onClick} className="nd-press grid size-11 flex-none place-items-center rounded-[3px] bg-secondary disabled:opacity-40">
      <I className="size-5" aria-hidden />
    </button>
  );
}

/** An order (who goes in what order) or confidence (your surest first): tap faces in turn; a tap again takes one out. */
function Order({ q, value, onValue, plain = false }: Props) {
  const most = q.pick ?? (q.faces?.length ?? 1);
  const short = shortNames(q.faces ?? []);
  const order = idsOf(value);
  const tap = (id: string) => {
    if (order.includes(id)) {
      const next = order.filter((x) => x !== id);
      return onValue(next.length ? next : null);
    }
    if (order.length >= most) return toast.quiet(`${most} at most: take one off first`);
    onValue([...order, id]);
  };
  return (
    <>
      {/* Plain (lane 5, C31): the rule is its panel's head, said once there. */}
      <p className={`mb-2 text-detail leading-snug text-muted-foreground ${plain ? "hidden" : ""}`} data-answer-order-hint>
        {q.answer === "confidence" ? `Tap your surest first: it scores the most · ${order.length} of ${most}` : `Tap them in order, first to go first · ${order.length} of ${most}`}
      </p>
      <div className="grid grid-cols-4 gap-2" role="group" aria-label={q.ask}>
        {(q.faces ?? []).map((f) => {
          const at = order.indexOf(f.id);
          return <FaceButton key={f.id} seasonId={q.seasonId} f={f} label={short(f.name)} on={at >= 0} dim={at < 0 && order.length >= most} badge={at >= 0 ? String(at + 1) : null} onClick={() => tap(f.id)} />;
        })}
      </div>
      {/* Lane 5, C15: the order so far in words under the faces, so a long ranking reads without counting badges. */}
      {order.length > 0 && (
        <p data-answer-order className="type-small mt-2.5 leading-snug text-muted-foreground">
          {order.map((id, i) => `${i + 1} ${short((q.faces ?? []).find((f) => f.id === id)?.name ?? "")}`).join(" · ")}
        </p>
      )}
    </>
  );
}

/** Chips to spread across who's still in: a stepper each, at most its chips in all. */
function Chips({ q, value, onValue }: Props) {
  const total = q.chips ?? 10;
  const v = isObj(value) ? (value as Record<string, number>) : {};
  const used = Object.values(v).reduce((a, b) => a + (Number(b) || 0), 0);
  const set = (id: string, n: number) => {
    const next = { ...v, [id]: n };
    if (n <= 0) delete next[id];
    onValue(Object.keys(next).length ? next : null);
  };
  const shortChips = shortNames(q.faces ?? []);
  return (
    <div data-answer-chips>
      <p className="mb-1 text-detail text-muted-foreground" aria-live="polite">{`${total - used} of ${total} chips left`}</p>
      {(q.faces ?? []).map((f) => {
        const n = v[f.id] ?? 0;
        return (
          <div key={f.id} className="flex min-h-[52px] items-center gap-3 border-b border-border last:border-b-0">
            <Face src={f.photo} name={f.name} className="size-9 flex-none rounded-[3px] text-sm" />
            <span className="min-w-0 flex-1 text-row font-semibold">
              <FitName px={15}>{shortChips(f.name)}</FitName>
            </span>
            <Step label={`One less on ${f.name}`} disabled={!n} onClick={() => set(f.id, n - 1)} icon="minus" />
            <b className="type-num w-8 text-center text-num">{n}</b>
            <Step label={`One more on ${f.name}`} disabled={used >= total} onClick={() => set(f.id, n + 1)} icon="plus" />
          </div>
        );
      })}
    </div>
  );
}

/** How a vote splits: a few whole numbers, biggest first ("5-2-1"). */
function Split({ value, onValue }: Omit<Props, "q">) {
  const parts = Array.isArray(value) ? (value as number[]) : [];
  const shown = parts.length ? parts : [0, 0];
  const set = (i: number, n: number) => {
    const next = shown.map((x, j) => (j === i ? Math.max(0, n) : x));
    onValue(next.some((x) => x > 0) ? next : null);
  };
  return (
    <div data-answer-split>
      <p className="type-num mb-2 text-num-lead" aria-live="polite">{shown.join("–")}</p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {shown.map((n, i) => (
          <span key={i} className="flex items-center gap-1.5">
            <Step label={`Fewer in part ${i + 1}`} disabled={!n} onClick={() => set(i, n - 1)} icon="minus" />
            <Step label={`More in part ${i + 1}`} onClick={() => set(i, n + 1)} icon="plus" />
          </span>
        ))}
        {shown.length < 5 && (
          <button type="button" onClick={() => onValue([...shown, 1])} className="h-11 px-1 text-sm font-semibold underline underline-offset-2">
            Add a part
          </button>
        )}
      </div>
    </div>
  );
}

/** Who outlasts whom, pair by pair: tap one of each pair. */
function Pairs({ q, value, onValue }: Props) {
  const v = isObj(value) ? (value as Record<string, string>) : {};
  const set = (key: string, id: string) => {
    const next = { ...v };
    if (next[key] === id) delete next[key];
    else next[key] = id;
    onValue(Object.keys(next).length ? next : null);
  };
  const shortPairs = shortNames((q.pairs ?? []).flatMap((p) => p.faces));
  return (
    <div data-answer-pairs>
      {(q.pairs ?? []).map((p) => (
        <div key={p.key} className="flex min-h-[60px] items-center gap-2 border-b border-border last:border-b-0">
          {p.faces.map((f, i) => (
            <span key={f.id} className="contents">
              {i === 1 && <span className="flex-none px-1 text-detail text-muted-foreground">or</span>}
              <div className="relative min-w-0 flex-1">
                <button type="button" aria-pressed={v[p.key] === f.id} data-answer-pair={`${p.key}:${f.id}`} onClick={() => set(p.key, f.id)} className={`nd-press flex min-h-11 w-full min-w-0 items-center gap-2 rounded-[3px] px-1.5 ${v[p.key] === f.id ? "bg-foreground text-background" : "bg-secondary"}`}>
                  <Face src={f.photo} name={f.name} className="size-8 flex-none rounded-[2px] text-xs" />
                  <b className="type-caption min-w-0 flex-1 text-left text-body">
                    <FitName px={16}>{shortPairs(f.name)}</FitName>
                  </b>
                </button>
                <Peek at="left-1.5 size-8" seasonId={q.seasonId} who={f} called={shortPairs(f.name)} choose={{ label: v[p.key] === f.id ? "Take it back" : `Answer ${shortPairs(f.name)}`, quiet: v[p.key] === f.id, onChoose: () => set(p.key, f.id) }} />
              </div>
            </span>
          ))}
        </div>
      ))}
      <p className="mt-2 text-detail text-muted-foreground">Who lasts longer in each pair</p>
    </div>
  );
}

/** A side of a game: the two teams, a big button each (the face-off). */
function Sides({ faces, value, onValue, label, disabled }: { faces: QuestionFace[]; value: string | null; onValue: (v: Value) => void; label: string; disabled?: boolean }) {
  return (
    <div className="flex items-center gap-2" role="group" aria-label={label}>
      {faces.map((f, i) => (
        <span key={f.id} className="contents">
          {i === 1 && <span className="flex-none text-detail text-muted-foreground">at</span>}
          <button type="button" disabled={disabled} aria-pressed={value === f.id} data-answer-side={f.id} onClick={() => onValue(value === f.id ? null : f.id)} className={`nd-press type-caption flex min-h-14 min-w-0 flex-1 items-center justify-center rounded-[3px] px-2 py-2 text-[22px] disabled:opacity-50 ${value === f.id ? "bg-plate text-plate-foreground shadow-plate" : "bg-card outline-1 -outline-offset-1 outline-border"}`}>
            {/* A team's whole name, wrapped (the user's 2026-11-23 screenshot: "WASHINGTON C…"), never cut. */}
            <span className="line-clamp-2 text-balance text-center leading-[0.95] [overflow-wrap:anywhere]">{f.name}</span>
          </button>
        </span>
      ))}
    </div>
  );
}

/**
 * One pick for each game of the week (L3 part 2f part 2), ranked by confidence when it says so (docs/design-round/week-pickem-journey.md).
 * The week's head first: how many are picked and when the next game locks. Then Go with the favorites (every game you haven't picked,
 * to the team the odds favor, Undo in its toast: "so someone casual can decide they will just go with the odds"), then the week a day
 * at a time, each day one connected panel. A game: its kickoff and channel, Matchup on the right (the game's record, last five, who's
 * hurt and the line, opened in place: matchup-panel.tsx; never a pick), then its two sides, away then home, each its team's mark (the
 * couch's picture for it, else ours), its name, its record (unless scores are hidden) and "Favored by" under the favorite, and a ring.
 * The picked side is the lighter lift, its ring filled, never a white block (the user, 2026-12-05). Each pick saves on its tap
 * (questions.tsx savesOnTap). A game turns still at its kickoff by the page's clock: its pick holds, or it had none (BACKLOG 345).
 */
function EachGame({ q, value, onValue }: Props) {
  const v = isObj(value) ? (value as Record<string, unknown>) : {};
  const n = q.games?.length ?? 0;
  const listed = useListedGames(q.games);
  const now = useNow();
  const waits = useSumsWait();
  // The couch's fans of each team, as nameplates under it (This week's cards show the same: whose team it is).
  const home = useHome().data;
  const couchTeams = useCouchTeams(useCurrentCouch(home)?.id ?? null).data?.teams;
  const fansOf = (league: string | null, team: string) =>
    (couchTeams ?? []).find((t) => t.league === league && t.id === team)?.followers.map((f) => ({ id: f.id, name: f.name, you: f.id === home?.user.id })) ?? [];
  // Show records: every matchup and row on the page, for this visit (records and results are scores).
  const [recordsShown, setRecordsShown] = useState(false);
  const shown = (league: string | null) => recordsShown || !waits(league);
  // Matchups open where they're asked, each on its own (opening one never closes another above it, which would move the page).
  const [opened, setOpened] = useState<Set<string>>(() => new Set());
  const toggle = (id: string) => setOpened((s) => (s.has(id) ? new Set([...s].filter((x) => x !== id)) : new Set([...s, id])));
  const pickOf = (x: unknown) => (q.confidence && isObj(x) ? (x.answer as string) : (x as string)) ?? null;
  const confOf = (x: unknown) => (q.confidence && isObj(x) ? (x.confidence as number) : null);
  const nextFree = (x: Record<string, unknown>) => {
    const used = new Set(Object.values(x).map(confOf));
    for (let k = n; k >= 1; k--) if (!used.has(k)) return k;
    return 1;
  };
  const withPick = (x: Record<string, unknown>, id: string, answer: string | null, confidence?: number | null) => {
    const next = { ...x };
    if (answer === null) delete next[id];
    else next[id] = q.confidence ? { answer, confidence: confidence ?? nextFree(next) } : answer;
    return next;
  };
  const set = (id: string, answer: string | null, confidence?: number | null) => {
    const next = withPick(v, id, answer, confidence);
    onValue(Object.keys(next).length ? next : null);
  };
  const games = q.games ?? [];
  // Started by the server's read, or by the clock since (a page left open past a kickoff).
  const started = (g: (typeof games)[number]) => g.started || (!!g.startsAt && !listed.get(g.id)?.tbd && Date.parse(g.startsAt) <= now);
  const open = (g: (typeof games)[number]) => !started(g) && !g.called;
  const fav = (g: (typeof games)[number]) => favoriteOf(listed.get(g.id));
  // The games still to pick, and those the odds lean on.
  const toPick = games.filter((g) => open(g) && !pickOf(v[g.id]));
  const leaning = toPick.filter((g) => typeof fav(g) === "object" && fav(g) !== null);
  const openCount = games.filter(open).length;
  const pickedCount = games.filter((g) => open(g) && pickOf(v[g.id])).length;
  const nextLock = games.filter(open).map((g) => g.startsAt).filter((x): x is string => !!x).sort()[0] ?? null;
  const takeFavorites = () => {
    const before = value;
    let next = { ...v };
    for (const g of leaning) next = withPick(next, g.id, (fav(g) as { side: string }).side);
    onValue(next);
    // What's left is every game it couldn't fill: toss-ups and games with no line yet alike.
    const rest = toPick.length - leaning.length;
    toast(`Picked the favorite in ${leaning.length} ${leaning.length === 1 ? "game" : "games"}${rest ? ` · ${rest} left to you` : ""}`, { undo: () => onValue(before) });
  };
  // The week a day at a time, in kickoff order (the read's).
  const dayKey = (g: (typeof games)[number]) => (g.startsAt ? new Date(g.startsAt).toLocaleDateString([], { weekday: "long", month: "short", day: "numeric" }) : "Time to be set");
  const days: [string, typeof games][] = [];
  for (const g of games) {
    const k = dayKey(g);
    const d = days.find(([x]) => x === k);
    if (d) d[1].push(g);
    else days.push([k, [g]]);
  }
  return (
    <div data-answer-each="game">
      {/* The week's head: how far through it you are, and when the next game locks (its pick with it). */}
      {openCount > 0 && (
        <p data-each-count className="mb-2 flex flex-wrap items-baseline gap-x-1.5 text-detail text-muted-foreground">
          <span>
            <b className="type-num text-num-row font-semibold text-foreground">{pickedCount}</b> of <b className="type-num font-semibold text-foreground">{openCount}</b> picked
          </span>
          {nextLock && (
            <span>
              · next locks {dayOf(nextLock, now)} {clockOf(nextLock)}
            </span>
          )}
        </p>
      )}
      {leaning.length > 0 && (
        <button
          type="button"
          data-take-favorites={leaning.length}
          onClick={takeFavorites}
          className="nd-press mb-1 flex min-h-[56px] w-full items-center gap-3 rounded-[4px] px-3.5 py-2 text-left outline-1 -outline-offset-1 outline-edge"
        >
          <TrendingUp className="size-5 flex-none" aria-hidden />
          <span className="min-w-0">
            <b className="block text-row font-semibold">Go with the favorites</b>
            <small className="block text-detail leading-snug text-muted-foreground">
              The team the odds favor, in the {leaning.length} {leaning.length === 1 ? "game" : "games"} you haven&rsquo;t picked
            </small>
          </span>
        </button>
      )}
      {days.map(([day, list]) => (
        <section key={day} data-answer-day={day}>
          <h3 className="type-label mb-1.5 mt-4 text-muted-foreground">{day}</h3>
          <div className="overflow-hidden rounded-[4px] bg-card">
            {list.map((g) => (
              <EachGameRow
                key={g.id}
                g={g}
                listed={listed.get(g.id) ?? null}
                started={started(g)}
                records={shown(g.league ?? listed.get(g.id)?.league ?? null)}
                // Everyone's pick on a game: as it's made where the game shows picks so (every sports pick game's since 2026-12-19),
                // else once it starts.
                pickers={started(g) || q.shown ? pickersIn(q.people, g.id) : null}
                fansOf={(team) => fansOf(g.league ?? listed.get(g.id)?.league ?? null, team)}
                onShowRecords={() => setRecordsShown(true)}
                matchup={opened.has(g.id)}
                onMatchup={() => toggle(g.id)}
                pick={pickOf(v[g.id])}
                confidence={q.confidence ? confOf(v[g.id]) : null}
                n={n}
                onPick={(side) => set(g.id, side, confOf(v[g.id]))}
                onConfidence={(k) => set(g.id, pickOf(v[g.id]), k)}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

type EachGameItem = NonNullable<QuestionView["games"]>[number];

/** A week's picks, folded once all are in: each picked team's mark and name, in kickoff order (the user, 2026-12-06: "nameplate and
 *  team logos whenever possible"). Its words for a screen reader are answerWords' ("7 of 7 picked: ..."). */
export function PickedTeams({ q, label }: { q: QuestionView; label: string }) {
  const listed = useListedGames(q.games);
  const v = isObj(q.mine) ? (q.mine as Record<string, unknown>) : {};
  const picks = (q.games ?? [])
    .map((g) => {
      const x = v[g.id];
      const side = (isObj(x) ? (x.answer as string) : (x as string)) ?? null;
      const s = side ? listed.get(g.id)?.sides.find((y) => y.id === side) : null;
      const face = side ? g.sides.find((y) => y.id === side) : null;
      return side ? { game: g.id, league: listed.get(g.id)?.league ?? g.league, s, name: s?.short ?? face?.name ?? "?" } : null;
    })
    .filter((x): x is NonNullable<typeof x> => !!x);
  return (
    <span data-picked-teams={picks.length} aria-label={label} className="flex flex-wrap gap-x-3 gap-y-2">
      {picks.map((p) => (
        <span key={p.game} aria-hidden className="inline-flex items-center gap-1.5">
          {p.s && <TeamMark abbr={p.s.abbreviation} color={p.s.color} size="xs" team={`team:${p.league}:${p.s.id}`} />}
          <b className="type-caption text-body leading-none">{p.name}</b>
        </span>
      ))}
    </span>
  );
}

/** A game of the week's picks: its time line (kickoff and channel, or Started; Matchup on the right), its two sides side by side, and
 *  its matchup under them when opened. */
function EachGameRow(p: {
  g: EachGameItem;
  listed: WeekGame | null;
  started: boolean;
  records: boolean;
  /** Once it's started, who on the couch picked each side (each game's picks show at its kickoff), by side; null before. */
  pickers: Map<string, Picker[]> | null;
  /** The couch's fans of a team, for its nameplates. */
  fansOf: (team: string) => { id: string; name: string; you: boolean }[];
  onShowRecords: () => void;
  matchup: boolean;
  onMatchup: () => void;
  pick: string | null;
  confidence: number | null;
  n: number;
  onPick: (side: string | null) => void;
  onConfidence: (k: number) => void;
}) {
  const { g, listed, started, pick } = p;
  const fav = favoriteOf(listed);
  const shut = started || !!g.called;
  const when = g.startsAt ? (listed?.tbd ? "Time TBD" : clockOf(g.startsAt)) : "Time to be set";
  // Started: who took the other side from you, by name ("you vs Riley": the user, 2026-12-06, "I'll watch this game because me and X's
  // picks are different"), else that your pick holds.
  const against = pick && p.pickers ? [...p.pickers].filter(([side]) => side !== pick).flatMap(([, x]) => x).filter((x) => !x.you) : [];
  const status = g.called
    ? g.called === "postponed"
      ? "Postponed"
      : "Called off"
    : started
      ? !pick
        ? "Started · no pick"
        : against.length
          ? `Started · you vs ${against[0].name.split(" ")[0]}${against.length > 1 ? ` +${against.length - 1}` : ""}`
          : "Started · your pick holds"
      : null;
  const sideOf = (f: QuestionFace) => listed?.sides.find((s) => s.id === f.id) ?? null;
  const recordOf = (f: QuestionFace) => (p.records ? (sideOf(f)?.record ?? null) : null);
  const favoredOf = (f: QuestionFace) => (typeof fav === "object" && fav !== null && fav.side === f.id ? `Favored by ${fav.by}` : null);
  const subOf = (f: QuestionFace) => [recordOf(f), favoredOf(f)].filter(Boolean).join(" · ");
  // A second line under both names whenever either has one, so the two names sit level.
  const twoLines = g.sides.some((f) => subOf(f));
  const [away, home] = g.sides;
  const league = g.league ?? listed?.league ?? null;
  const panel = `matchup-${g.id}`;
  const canOpen = !!league && !g.called && !!away && !!home;
  const timeLine = (
    <span className="min-w-0 truncate text-detail text-muted-foreground">
      {status ? (
        <b className="font-semibold text-foreground">{status}</b>
      ) : (
        <>
          <b className="font-semibold text-foreground">{when}</b>
          {listed?.network ? ` · ${listed.network}` : ""}
          {fav === "even" ? " · Toss-up" : ""}
          {g.line !== null ? ` · Line ${g.line}` : ""}
        </>
      )}
    </span>
  );
  return (
    <div data-answer-game={g.id} className="border-b border-border px-1.5 pb-1.5 last:border-b-0">
      {/* The whole time line opens the matchup, its own target apart from the sides: a curious tap never makes a pick (walkthrough
          round 21, where a tap on a team's name picked it and a tap on the time did nothing). */}
      {canOpen ? (
        <button
          type="button"
          data-matchup-open={g.id}
          aria-expanded={p.matchup}
          aria-controls={panel}
          aria-label={`Matchup: ${sideOf(away)?.short ?? away.name} at ${sideOf(home)?.short ?? home.name}, ${p.matchup ? "hide" : "show"}`}
          onClick={p.onMatchup}
          className="nd-press flex min-h-11 w-full items-center justify-between gap-2 rounded-[3px] pl-2 pr-1 text-left"
        >
          {timeLine}
          <span className="inline-flex flex-none items-center gap-1 text-detail font-semibold">
            Matchup
            <ChevronDown className={`size-4 transition-transform duration-200 motion-reduce:transition-none ${p.matchup ? "rotate-180" : ""}`} aria-hidden />
          </span>
        </button>
      ) : (
        <p className="flex min-h-11 items-center pl-2">{timeLine}</p>
      )}
      {/* Away, "at", home: the word marks where one side's tap ends and says who's at home. */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1" role="group" aria-label={g.name ?? "A game"}>
        {g.sides.map((f, i) => {
          const s = sideOf(f);
          const on = pick === f.id;
          const sub = subOf(f);
          return (
            <span key={f.id} className="contents">
              {i === 1 && <span aria-hidden className="px-0.5 text-[12px] text-muted-foreground">at</span>}
              <button
                type="button"
                disabled={shut}
                aria-pressed={on}
                data-answer-side={f.id}
                aria-label={`${s?.short ?? f.name}${sub ? `, ${sub}` : ""}`}
                onClick={() => p.onPick(on ? null : f.id)}
                className={`nd-press relative flex min-h-[56px] min-w-0 items-center gap-2 rounded-[3px] px-2 text-left transition-colors duration-200 disabled:opacity-50 motion-reduce:transition-none ${on ? "bg-foreground/[0.08]" : ""}`}
              >
                {s && <TeamMark abbr={s.abbreviation} color={s.color} size="sm" team={`team:${listed!.league}:${s.id}`} />}
                <span className="min-w-0 flex-1">
                  {/* A team's name is never cut (the user's 2026-11-23 "WASHINGTON C…"): a long one ("Buccaneers") a size down. */}
                  <b className={`type-caption block truncate leading-tight ${(s?.short ?? f.name).length > 9 ? "text-row" : "text-[18px]"}`}>{s?.short ?? f.name}</b>
                  {twoLines && (
                    // The condensed face for the whole line: in the text face "6-5 · Favored by 3.5" was cut at 390, losing the favorite.
                    <small className="type-num block truncate text-[12.5px] leading-tight text-muted-foreground">
                      {recordOf(f) && <span className="tabular-nums">{recordOf(f)}</span>}
                      {recordOf(f) && favoredOf(f) ? " · " : ""}
                      {favoredOf(f)}
                      {!sub && "\u00a0"}
                    </small>
                  )}
                  {/* Whose team it is, until it starts: then who picked it (the picks line below) says what matters, once. */}
                  {p.fansOf(f.id).length > 0 && !(p.pickers && p.pickers.size > 0) && (
                    <span className="mt-1 block">
                      <Plates owners={p.fansOf(f.id)} room={84} />
                    </span>
                  )}
                </span>
                <span aria-hidden className={`grid size-5 flex-none place-items-center rounded-full border-2 transition-colors duration-200 motion-reduce:transition-none ${on ? "border-foreground" : "border-edge"}`}>
                  <span className={`size-[9px] rounded-full bg-foreground transition-[transform,opacity] duration-200 ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none ${on ? "scale-100 opacity-100" : "scale-0 opacity-0"}`} />
                </span>
              </button>
            </span>
          );
        })}
      </div>
      {/* The couch's picks once it's started: who took each side, as nameplates under it. */}
      {p.pickers && p.pickers.size > 0 && away && home && (
        <div data-answer-pickers={g.id} className="grid grid-cols-[1fr_auto_1fr] items-center gap-1 px-2 pb-1 pt-1.5">
          <span className="flex min-w-0">
            <Plates owners={p.pickers.get(away.id) ?? []} room={130} max={3} />
          </span>
          <span className="text-[12px] text-muted-foreground">picks</span>
          <span className="flex min-w-0">
            <Plates owners={p.pickers.get(home.id) ?? []} room={130} max={3} />
          </span>
        </div>
      )}
      {p.confidence !== null && pick && (
        <label className="mt-1.5 flex items-center justify-between gap-2 px-2 text-detail text-muted-foreground">
          How sure (higher scores more)
          <select value={p.confidence ?? ""} onChange={(e) => p.onConfidence(Number(e.target.value))} className="h-11 rounded-[4px] bg-secondary px-2 text-foreground outline-1 -outline-offset-1 outline-border">
            {Array.from({ length: p.n }, (_, i) => p.n - i).map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </label>
      )}
      {p.matchup && canOpen && league && (
        <MatchupPanel
          id={panel}
          league={league}
          event={g.id}
          away={{ id: away.id, short: sideOf(away)?.short ?? away.name, abbreviation: sideOf(away)?.abbreviation ?? null, color: sideOf(away)?.color ?? null }}
          home={{ id: home.id, short: sideOf(home)?.short ?? home.name, abbreviation: sideOf(home)?.abbreviation ?? null, color: sideOf(home)?.color ?? null }}
          shown={p.records}
          onShow={p.onShowRecords}
        />
      )}
    </div>
  );
}

/** An answer for each one still in (A6): a row each, answered by the question's own kind. */
function EachPerson({ q, value, onValue }: Props) {
  const v = isObj(value) ? (value as Record<string, unknown>) : {};
  const base = { ...q, each: null } as QuestionView;
  const set = (id: string, a: Value) => {
    const next = { ...v };
    if (a === null || a === undefined) delete next[id];
    else next[id] = a;
    onValue(Object.keys(next).length ? next : null);
  };
  const shortEach = shortNames(q.faces ?? []);
  return (
    <div data-answer-each="person">
      {(q.faces ?? []).map((f) => (
        <div key={f.id} className="flex min-h-[60px] flex-wrap items-center gap-x-3 gap-y-2 border-b border-border py-2 last:border-b-0">
          <Face src={f.photo} name={f.name} className="size-9 flex-none rounded-[3px] text-sm" />
          <b className="type-caption min-w-0 flex-1 text-[17px]">
            <FitName px={17}>{shortEach(f.name)}</FitName>
          </b>
          <span className="flex-none">{base.answer === "number" ? <NumberStep value={typeof v[f.id] === "number" ? (v[f.id] as number) : null} max={100000} onValue={(a) => set(f.id, a)} /> : <Options q={base} value={v[f.id] ?? null} onValue={(a) => set(f.id, a)} />}</span>
        </div>
      ))}
    </div>
  );
}

/** A bracket (L4 part 2): each round's winners, the first round from the draw, every later round from your own picks before it (and
 *  whoever enters there); the final is round 1. */
function Bracket({ q, value, onValue }: Props) {
  const draw = q.draw;
  if (!draw) return <p className="text-sm text-muted-foreground">The draw isn&apos;t out yet: it opens once it is.</p>;
  const v = isObj(value) ? (value as Record<string, string[]>) : {};
  const faces = new Map(draw.entrants.map((e) => [e.id, e]));
  const rounds: { k: number; matches: [string, string | null][] }[] = [];
  for (let k = draw.first; k >= 1; k--) {
    if (k === draw.first) rounds.push({ k, matches: draw.matches.map(([a, b]) => [a.id, b.id]) });
    else {
      const from = [...(v[k + 1] ?? []), ...draw.entrants.filter((e) => e.enters === k).map((e) => e.id)];
      const ms: [string, string | null][] = [];
      for (let i = 0; i < from.length; i += 2) ms.push([from[i], from[i + 1] ?? null]);
      rounds.push({ k, matches: ms });
    }
  }
  const name = (k: number) => (k === 1 ? "Final" : k === 2 ? "Semifinals" : k === 3 ? "Quarterfinals" : `Round of ${2 ** k}`);
  const pick = (k: number, match: [string, string | null], id: string) => {
    const list = (v[k] ?? []).filter((x) => !match.includes(x));
    const next: Record<string, string[]> = { ...v, [k]: v[k]?.includes(id) ? list : [...list, id] };
    // A later round can't keep someone you no longer have winning this one.
    for (let j = k - 1; j >= 1; j--) if (next[j]) next[j] = next[j].filter((x) => (next[j + 1] ?? []).includes(x) || (faces.get(x)?.enters ?? 0) === j);
    for (const key of Object.keys(next)) if (!next[key].length) delete next[key];
    onValue(Object.keys(next).length ? next : null);
  };
  return (
    <div data-answer-bracket>
      {rounds.map((r) => (
        <div key={r.k} className="mt-3 first:mt-0">
          <p className="type-label mb-1.5 text-muted-foreground">{name(r.k)}</p>
          {r.matches.length === 0 && <p className="text-detail text-muted-foreground">Pick the round before first</p>}
          <div className="flex flex-col gap-1.5">
            {r.matches.map((m, i) => (
              <div key={i} className="flex items-center gap-1.5">
                {m.map((id, j) =>
                  id ? (
                    <button key={id} type="button" aria-pressed={!!v[r.k]?.includes(id)} data-answer-bracket-pick={`${r.k}:${id}`} onClick={() => pick(r.k, m, id)} className={`nd-press min-h-11 min-w-0 flex-1 truncate rounded-[3px] px-2 text-body font-semibold ${v[r.k]?.includes(id) ? "chosen" : "bg-secondary"}`}>
                      {/* A player by surname, as every sports screen names them (lane 6 part 24). */}
                      {surname(faces.get(id)?.name ?? "?", faces.get(id)?.last)}
                    </button>
                  ) : (
                    <span key={`bye-${j}`} className="flex min-h-11 flex-1 items-center justify-center rounded-[3px] border border-dashed border-edge text-detail text-muted-foreground">
                      To pick
                    </span>
                  )
                )}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** A trivia round (A13): each question's options as chips; one you've played in the trivia sheet is kept as it was. */
function Trivia({ q, value, onValue }: Props) {
  const v = isObj(value) ? (value as Record<string, string>) : {};
  if (!q.trivia?.length) return <p className="text-sm text-muted-foreground">{q.offWhy ?? "No trivia for this round yet."}</p>;
  const set = (id: string, o: string) => {
    const next = { ...v };
    if (next[id] === o) delete next[id];
    else next[id] = o;
    onValue(Object.keys(next).length ? next : null);
  };
  return (
    <div data-answer-trivia>
      {q.trivia.map((t, i) => (
        <div key={t.id} className="border-b border-border py-2.5 last:border-b-0">
          <p className="text-detail text-muted-foreground">{`${i + 1} of ${q.trivia!.length}${t.played ? " · played" : ""}`}</p>
          <p className="mb-2 mt-0.5 text-row font-semibold leading-snug">{t.question}</p>
          <div className="flex flex-wrap gap-2">
            {t.options.map((o) => (
              <Chip key={o} on={v[t.id] === o} disabled={t.played} onClick={() => set(t.id, o)} className={`h-11 text-row ${t.photos ? "gap-2 pl-1.5 pr-3.5" : "px-4"}`}>
                {t.photos && <Face src={t.photos[o]} name={o} className="size-8 flex-none rounded-[2px]" />}
                {o}
              </Chip>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** A ticket (C6 part 2): put some of this sheet's other questions on it, and a stake; every leg must hit, more legs pay more. */
function Ticket({ q, value, onValue, others = [] }: Props) {
  const t = q.ticket;
  const v = isObj(value) && Array.isArray(value.legs) ? (value as { legs: string[]; stake?: number }) : { legs: [], stake: 0 };
  if (!t) return null;
  const legs = t.of.map((id) => others.find((o) => o.id === id)).filter((o): o is QuestionView => !!o);
  const set = (next: { legs: string[]; stake?: number }) => onValue(next.legs.length ? next : null);
  const tap = (id: string) => {
    if (v.legs.includes(id)) return set({ ...v, legs: v.legs.filter((x) => x !== id) });
    if (v.legs.length >= t.max) return toast.quiet(`${t.max} legs at most: take one off first`);
    set({ ...v, legs: [...v.legs, id] });
  };
  const pays = v.legs.length >= t.min ? t.pays[v.legs.length - t.min] : null;
  return (
    <div data-answer-ticket>
      <p className="mb-1 text-detail leading-snug text-muted-foreground">{`Put ${t.min === t.max ? t.min : `${t.min} to ${t.max}`} of tonight's ${q.bonusBets ? "bets" : "answers"} on it: ${t.max === 2 ? "both" : "every leg"} must hit`}</p>
      {legs.map((o) => (
        // (A leg that isn't yours to answer yet, playing together and behind, can't go on a ticket: dimmed, never a box that takes a tap.)
        <button key={o.id} type="button" aria-pressed={v.legs.includes(o.id)} data-answer-leg={o.id} disabled={o.status !== "open" && !v.legs.includes(o.id)} onClick={() => tap(o.id)} className="nd-press flex min-h-12 w-full items-center gap-3 border-b border-border text-left last:border-b-0 disabled:opacity-45">
          <span className={`grid size-7 flex-none place-items-center rounded-[3px] ${v.legs.includes(o.id) ? "bg-foreground text-background" : "outline-1 -outline-offset-1 outline-edge"}`}>{v.legs.includes(o.id) && <Check className="size-4" strokeWidth={3} aria-hidden />}</span>
          <span className="min-w-0 flex-1 text-row leading-snug">{o.ask}</span>
        </button>
      ))}
      <Stake q={q} stake={v.stake ?? 0} disabled={!v.legs.length} onStake={(n) => set({ ...v, stake: n })} pays={pays} />
    </div>
  );
}

/** A stake on an answer: 0 to its most (the wager, what you have, or the bank's), what a right one pays. */
function Stake({ q, stake, disabled, onStake, pays, split = 0 }: { q: QuestionView; stake: number; disabled: boolean; onStake: (n: number) => void; pays?: number | null; split?: number }) {
  // A split (`split`: its picks, 0 for one): the stake in steps of the picks' (10 for two), at least `least` on each, each right one
  // returning the split's payout on its share.
  const sp = split > 1 && q.split ? q.split : null;
  const splitStep = sp ? sp.step * split : 0;
  const rawMost = q.stakeMost ?? (typeof q.wager === "number" ? q.wager : 0);
  // A betting pool's stakes go in 5s (the user, 2026-12-12: "min denomination is 5"): never a stake of 3 that wins 3.
  const fives = !!q.bonusBets && !sp;
  const most = sp ? Math.floor(rawMost / splitStep) * splitStep : fives ? Math.floor(rawMost / 5) * 5 : rawMost;
  const pts = q.points ?? 0;
  const at = Math.min(stake, most);
  // What a right stake wins, times: a ticket's for its legs (`pays`), a bet's own payout less the stake itself (×3 wins twice it),
  // even money the stake.
  const win = sp ? (at / split) * (sp.odds - 1) : at * (pays ?? (typeof q.odds === "number" ? q.odds - 1 : 1));
  // With bonus bets (the user, 2026-12-11) a bet says what it wins and never what it loses: the night's bonus bets cover the night's
  // losing stakes first, so the loss is the night's (the sheet's head says it), not this bet's.
  const payoff = sp
    ? at
      ? `Either one wins +${Math.round(win * 100) / 100}`
      : `Pick a stake: ${sp.least} or more on each`
    : q.bonusBets
    ? at
      ? `Right wins +${pts + win}`
      : "Pick a stake to see what it wins"
    : q.odds === "pool"
      ? at
        ? `Right: +${pts} and a share of the wrong stakes · wrong: −${at}`
        : `Right: +${pts} · wrong: nothing lost`
      : at
        ? `Right: +${pts + win} · wrong: −${at}`
        : `Right: +${pts} · wrong: nothing lost`;
  // The user, 2026-12-03: one point a tap made 200 of 500 two hundred taps. A slider in steps sized to the bank (fives up to a
  // bank of 1,000), and a tap each for None, a quarter, half and all of it.
  const step = sp ? splitStep : fives ? (most <= 1000 ? 5 : 25) : most <= 20 ? 1 : most <= 1000 ? 5 : 25;
  const least = sp ? sp.least * split : 0;
  const snap = (n: number) => {
    const x = Math.max(0, Math.min(most, Math.round(n / step) * step));
    return x > 0 && x < least ? least : x;
  };
  const quick = [...new Set([0, snap(most / 4), snap(most / 2), most])];
  // A split with too little left for its least on each: said, never a slider that can't reach it.
  if (sp && most < least && !at)
    return (
      <p data-answer-stake data-stake-none className="mt-3 text-detail leading-snug text-muted-foreground">
        A split needs at least {least}: {sp.least} on each.
      </p>
    );
  const pct = most ? (at / most) * 100 : 0;
  // Nothing left for this bet (the bonus bets are on the night's other bets, and the bank's part with them or switched off): one
  // line saying where it went, never a slider that can't move and "Pick a stake" (the review of 2026-12-12).
  if (q.bonusBets && !most && !at)
    return (
      <p data-answer-stake data-stake-none className="mt-3 text-detail leading-snug text-muted-foreground">
        {q.bankCanAdd ? "Your bonus bets are all on your other bets. Lower one, or add from your bank." : "Tonight's stakes are all on your other bets. Lower one to stake here."}
      </p>
    );
  return (
    <div className={`mt-3 ${disabled ? "opacity-60" : ""}`} data-answer-stake>
      <div className="flex items-baseline justify-between gap-3">
        <p className="type-label text-muted-foreground">
          Stake · up to {most}
          {pays != null && !q.bonusBets ? ` · pays ×${pays + 1}` : ""}
        </p>
        <b className="type-num text-num-lead leading-none" aria-hidden data-stake-shown>
          {at ? at : "None"}
        </b>
      </div>
      <div className="relative mt-2 h-9">
        <span className="absolute inset-x-0 top-[16px] h-1 rounded-[2px] bg-border" />
        <i className="absolute left-0 top-[16px] h-1 rounded-[2px] bg-foreground" style={{ width: `${pct}%` }} />
        <input
          type="range"
          min={0}
          max={most}
          step={step}
          value={at}
          disabled={disabled || !most}
          aria-label="Stake"
          aria-valuetext={at ? `${at} of ${most}` : "None"}
          onChange={(e) => onStake(snap(Number(e.target.value)))}
          className="nd-range nd-range-one absolute inset-0 m-0 w-full"
          data-stake-slider
        />
      </div>
      <div className="mt-1 grid gap-2" style={{ gridTemplateColumns: `repeat(${quick.length}, minmax(0, 1fr))` }}>
        {quick.map((n) => (
          <button key={n} type="button" data-stake-preset={n} disabled={disabled} aria-pressed={at === n} onClick={() => onStake(n)} className={`nd-press type-num h-11 rounded-[8px] text-num-row ${at === n ? "bg-foreground text-background" : "bg-secondary"}`}>
            {n === 0 ? "None" : n === most ? `All ${n}` : n}
          </button>
        ))}
      </div>
      <p className="mt-1.5 text-detail leading-snug text-muted-foreground">{disabled ? (q.bonusBets ? (q.answer === "ticket" ? `Pick ${q.ticket?.min === 2 && q.ticket.max === 2 ? "two" : "its"} bets first, then stake` : "Pick first, then stake") : "Answer first, then stake") : payoff}</p>
      {sp && at && !disabled ? (
        <p data-stake-each className="text-detail leading-snug text-muted-foreground">
          {at / split} on each
        </p>
      ) : null}
    </div>
  );
}

/**
 * A bet: its answer and its stake, as { answer, stake }. In a betting pool with bonus bets (the user, 2026-12-11: airy; the review of
 * 2026-12-12: three bets ran 4.6 screens, each stake a screen below its question), a pick of one person folds to that person once
 * made, its stake straight under it, with Change to open the faces again.
 */
function BetAnswer({ q, value, onValue, others = [], onPlayer }: Props) {
  const bet = isObj(value) && "answer" in value ? (value as { answer: Value; stake?: number }) : null;
  const set = (answer: Value, stake: number) => onValue(answer === null || answer === undefined ? null : { answer, stake });
  const [changing, setChanging] = useState(false);
  // A split bet (the user, 2026-12-12: "Can't decide? Pick two."): a second face joins the first, the stake shared evenly between
  // them in tens, at least 10 on each.
  const [splitting, setSplitting] = useState(false);
  const sp = q.split;
  const picked = bet ? idsOf(bet.answer) : [];
  const isSplit = !!sp && picked.length > 1;
  const inner = { ...q, wager: null, pick: sp && (splitting || isSplit) ? sp.most : q.pick };
  const faceOf = (id: string) => (q.faces ?? []).find((f) => f.id === id) ?? null;
  const folds = q.bonusBets && q.answer === "person" && (q.pick ?? 1) === 1 && !changing && !splitting;
  const one = folds && picked.length === 1 ? faceOf(picked[0]) : null;
  const two = folds && isSplit ? picked.map(faceOf).filter((f): f is QuestionFace => !!f) : [];
  // A stake as a split takes it: in steps of its picks' (10 for two), at least `least` on each.
  const splitStake = (n: number, picks: number) => {
    if (!sp || picks < 2 || n <= 0) return n;
    const step = sp.step * picks;
    return Math.max(sp.least * picks, Math.floor(n / step) * step);
  };
  const choose = (a: Value) => {
    const ids = idsOf(a);
    // One left of a split is a bet on one again; none, nothing.
    const answer: Value = sp && Array.isArray(a) ? (ids.length === 0 ? null : ids.length === 1 ? ids[0] : ids) : a;
    set(answer, splitStake(bet?.stake ?? 0, idsOf(answer).length));
    if (answer !== null && answer !== undefined && (!splitting || idsOf(answer).length >= (sp?.most ?? 1))) {
      setChanging(false);
      setSplitting(false);
    }
  };
  return (
    <>
      {one ? (
        <>
          <div data-answer-picked={one.id} className="flex items-center gap-3">
            <Face src={one.photo} name={one.name} className="size-14 flex-none rounded-[8px] text-[18px]" />
            <b className="min-w-0 flex-1 text-[18px] leading-snug">{one.name}</b>
            <button type="button" data-answer-change onClick={() => setChanging(true)} className="nd-press min-h-11 flex-none px-1 text-body-small font-semibold underline underline-offset-[3px]">
              Change
            </button>
          </div>
          {sp && q.status === "open" && (
            <button type="button" data-answer-split onClick={() => setSplitting(true)} className="nd-press mt-1 min-h-11 text-left text-detail text-muted-foreground">
              Can&rsquo;t decide? <span className="font-semibold text-foreground underline underline-offset-[3px]">Pick two</span>
            </button>
          )}
        </>
      ) : two.length > 1 ? (
        <div data-answer-picked={picked.join(",")} data-answer-split-picked className="flex items-center gap-3">
          <span className="flex flex-none">
            {two.map((f, i) => (
              <Face key={f.id} src={f.photo} name={f.name} className={`size-14 rounded-[8px] text-[18px] ${i ? "-ml-3 ring-2 ring-card" : ""}`} />
            ))}
          </span>
          <b className="min-w-0 flex-1 text-[17px] leading-snug">{two.map((f) => first(f.name)).join(" or ")}</b>
          <button type="button" data-answer-change onClick={() => setChanging(true)} className="nd-press min-h-11 flex-none px-1 text-body-small font-semibold underline underline-offset-[3px]">
            Change
          </button>
        </div>
      ) : (
        <>
          {splitting && <p data-answer-split-hint className="mb-2 text-detail text-muted-foreground">Pick a second. Each pays less than one alone.</p>}
          <Control q={inner} value={bet?.answer ?? null} onValue={choose} others={others} onPlayer={onPlayer} />
        </>
      )}
      <Stake q={q} stake={bet?.stake ?? 0} disabled={!bet} onStake={(n) => bet && set(bet.answer, splitStake(n, picked.length))} split={isSplit ? picked.length : 0} />
      <Riders q={q} />
    </>
  );
}

/** The lines under a control: how its points combine, what it's worth now, beat the bot. */
function Riders({ q }: { q: QuestionView }) {
  const lines: string[] = [];
  if (q.share === "split") lines.push("Split between everyone who's right");
  if (q.share === "only") lines.push("Scores only if you're the only one right");
  if (q.rollover && q.jackpot) lines.push(`Nobody got the last one: +${q.jackpot} rolled into this`);
  else if (q.rollover) lines.push("Nobody right: its points roll into the next");
  if (q.shrink && q.worth !== null) lines.push(`Worth ${q.worth} if you answer now · it shrinks each ${q.shrink.per === "change" ? "change" : "episode"}`);
  // (The rule is the worth line's: only whether the bot has called is said here.)
  if (q.bot?.called) lines.push("The bot has made its call: you'll see it when this locks");
  if (q.settle && "by" in q.settle && q.settle.by === "players") lines.push("Settled by what most of you say happened");
  if (!lines.length) return null;
  return (
    <ul className="mt-2.5 flex flex-col gap-1" data-answer-riders>
      {lines.map((l) => (
        <li key={l} className="rounded-[3px] bg-secondary px-3 py-2 text-detail leading-snug text-foreground">
          {l}
        </li>
      ))}
    </ul>
  );
}
