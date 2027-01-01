"use client";

// The game's own part (lane 8, part 4; docs/design-round/l8-p4-page-shape.md): the one block on a game's page that only this kind of game
// has, first on Who's in (at zero), Standings (filling in) and Final (how it was won):
//   a race's track, a game in stages' stages, a guillotine's cuts, couch teams with their people, who won each episode, the season's
//   goals, a tribe's place, a market's money, the couch's lives, and what a game's rules changed.
// Drawn with the reveal's and the watch along's own rows (night-parts.tsx), so one thing looks one way. What it says is taken off the
// sections under it. Nothing here is past the reader's mark: it reads the page's own copy of the game (wg).

import { useState, type ReactNode } from "react";
import { Check, ChevronDown, ChevronRight, HeartCrack, VenetianMask } from "lucide-react";
import type { GameView } from "@/lib/game/game-view";
import { epName, epTitle } from "@/lib/game/show-words";
import { firstName, num, ord, plural, signed, type GlanceM, type GPerson } from "@/lib/game/glance";
import { savers } from "@/lib/game/finale-need";
import { cutSteps, episodesWon, headLine, reachedAt } from "@/lib/game/page-parts";
import type { GoalRow, StageStep } from "@/lib/game/slide-rows";
import type { Race } from "@/lib/sports/race";
import { episodesOf, type ShowData } from "./use-show";
import { RaceChart } from "../sports/race-chart";
import { Hearts } from "../ui/hearts";
import type { Door } from "./game-sheets";
import { Goals, GroupTag, StageTrack } from "./night-parts";
import { Face } from "./parts";
import { PersonTile } from "./people-look";
import { teamNamed } from "@/lib/game/people-named";

type Drill = { open: (d: Door) => void };
interface Own {
  show: ShowData;
  wg: GameView;
  gl: GlanceM;
}
const andList = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const money = (n: number) => `${n < 0 ? "−" : ""}$${num(Math.abs(n))}`;
const first = (x: GPerson) => (x.you ? "You" : x.first);
const seat = (gl: GlanceM, id: string) => gl.field.find((x) => x.playerId === id) ?? null;

/** The panel every own part is, titled as a card. */
function Part({ title, aside = null, data, children }: { title: string; aside?: ReactNode; data: string; children: ReactNode }) {
  return (
    <section data-own-part={data} className="rounded-[4px] bg-card p-3.5">
      <h3 className="flex items-baseline justify-between gap-3">
        <span className="type-head min-w-0">{title}</span>
        {aside && <span className="flex-none text-detail text-muted-foreground">{aside}</span>}
      </h3>
      {children}
    </section>
  );
}

/** A row of numbers that opens to everyone's (the shape's A18): the label, yours, a chevron. */
function OpenRow({ label, sub = null, value, children }: { label: string; sub?: string | null; value: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="border-t border-border first:border-t-0">
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="nd-press flex min-h-[52px] w-full items-center gap-2.5 py-2 text-left">
        <span className="min-w-0 flex-1">
          <b className="type-row block">{label}</b>
          {sub && <small className="block text-detail text-muted-foreground">{sub}</small>}
        </span>
        <span className="flex-none text-right">{value}</span>
        <ChevronDown aria-hidden className={`size-4 flex-none text-muted-foreground transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} />
      </button>
      {open && children}
    </li>
  );
}

// ---------- a race ----------

/** A race's track: a lane a person in the ladder's order, their face at their total, the finish across every lane; whoever got there is on
 *  the line. */
export function RaceTrack({ show, wg, gl }: Own) {
  const to = wg.page.facts.raceTo;
  if (!to || !gl.field.length) return null;
  const reached = reachedAt(wg);
  const started = wg.through >= Math.max(1, wg.from ?? 1);
  // Past nine a lane each is a page of lanes: the first nine, and yours.
  const lanes = gl.byPlace.filter((x, i) => i < 9 || x.you);
  return (
    <Part title={`First to ${num(to)}`} aside={started ? null : "everyone starts at 0"} data="race">
      <div role="img" aria-label={lanes.map((x) => `${first(x)} ${num(x.value)}${reached[x.playerId] ? `, got there in ${epName(show.words, reached[x.playerId], "short")}` : ""}`).join(", ")} className="relative mt-3 pr-4">
        {lanes.map((x) => {
          const pct = Math.max(0, Math.min(1, x.value / to)) * 100;
          const home = !!reached[x.playerId];
          return (
            <span key={x.playerId} data-race-at={x.you ? "you" : x.first} className="relative flex h-9 items-center">
              <i aria-hidden className="absolute inset-x-0 h-1 rounded-[1px] bg-secondary" />
              <i aria-hidden className={`absolute left-0 h-1 rounded-[1px] ${x.you ? "bg-foreground" : "bg-muted-foreground"}`} style={{ width: `${pct}%` }} />
              {/* On the line once they're there, clear of it till then. */}
              <span className="relative z-[1]" style={{ marginLeft: home ? "calc(100% - 15px)" : `calc(${pct}% - ${(pct / 100) * 34}px)` }}>
                <PersonTile id={x.userId ?? x.playerId} name={x.name} size={26} you={x.you} bot={x.bot} />
              </span>
            </span>
          );
        })}
        <i aria-hidden className="absolute bottom-0 right-4 top-0 w-[3px] rounded-[1px] bg-foreground" />
      </div>
      <p aria-hidden className="mt-1.5 flex justify-between text-detail text-muted-foreground">
        <span>0</span>
        <b className="type-num text-num-row text-foreground">{num(to)}</b>
      </p>
    </Part>
  );
}

// ---------- a game in stages, a guillotine ----------

/** A game in stages' track, from its stages as the show's games hold them; their names alone where they don't. */
export function stageStepsOf(show: ShowData, g: GameView, stages: GameView[]): StageStep[] {
  if (!stages.length) return (g.page.stages ?? []).filter((s) => !s.alongside).map((s) => ({ key: s.id, name: s.name, state: g.over ? ("done" as const) : ("next" as const) }));
  const nowId = stages.find((x) => !x.over)?.leagueId ?? null;
  const end = episodesOf(show);
  return stages.map((x) => {
    const to = x.to ?? (x === stages[stages.length - 1] && end ? end : null);
    const top = x.over ? x.table.filter((r) => r.place === 1) : [];
    const from = x.from;
    return {
      key: x.leagueId,
      name: x.name.split(" · ").slice(-1)[0],
      // (Before the game starts nothing is on yet: a lit bar read as under way.)
      state: x.over ? ("done" as const) : x.leagueId === nowId && show.latestAired >= (from ?? 1) ? ("now" as const) : ("next" as const),
      ...(from != null ? { when: to != null && to > from ? `${epTitle(show.words, from, "short")} to ${to}` : `From ${epName(show.words, from, "short")}` } : {}),
      ...(top.length ? { won: top.length > 1 ? `${andList(top.map((r) => (r.you ? "You" : firstName(r.name))))} tied` : `${top[0].you ? "You" : firstName(top[0].name)} won` } : {}),
    };
  });
}

/** What you do in each part, by its stage's game ("Start 2 each episode · last place goes every 2 episodes"). */
export const stageLinesOf = (show: ShowData, stages: GameView[]) =>
  stages.map((x, i) => ({
    key: x.leagueId,
    name: x.name.split(" · ").slice(-1)[0],
    line: `${i && x.page.get === "draft" ? "Everyone drafts again · " : ""}${headLine(x, show.words.episode, x.lineup?.fewer?.usual ?? x.lineup?.slots ?? null, { people: show.words.people.toLowerCase(), group: "group" }).replace(/^./, (c) => (i && x.page.get === "draft" ? c.toLowerCase() : c))}`,
  }));

export function StagesPart({ steps, lines = [] }: { steps: StageStep[]; /** Before it's over: what each part is. */ lines?: { key: string; name: string; line: string }[] }) {
  if (steps.length < 2) return null;
  return (
    <Part title={`${["", "", "Two", "Three", "Four"][steps.length] ?? steps.length} parts, one winner`} data="stages">
      <StageTrack steps={steps} detail />
      {lines.length > 1 && (
        <ul className="mt-3 border-t border-border">
          {lines.map((l) => (
            <li key={l.key} className="border-b border-border py-2.5 last:border-b-0 last:pb-0">
              <b className="type-row block">{l.name}</b>
              <small className="block text-detail text-muted-foreground">{l.line}</small>
            </li>
          ))}
        </ul>
      )}
    </Part>
  );
}

/** A guillotine's season: who's left between the cuts. */
export function CutsPart({ show, wg }: Pick<Own, "show" | "wg">) {
  const steps = cutSteps(wg, wg.to ?? (episodesOf(show) || wg.through), (n) => epName(show.words, n, "short"));
  if (steps.length < 2) return null;
  const out = wg.page.facts.cut?.out;
  return (
    <Part title={out === "half" ? "Half are cut each time" : out && out > 1 ? `The last ${out} are cut each time` : "Last place is cut each time"} data="cuts">
      <StageTrack steps={steps} detail />
    </Part>
  );
}

// ---------- couch teams ----------

/** What a seat's tribe slots have given it, by tribe ("Toka gave 2.8"); null for none. */
function gave(wg: GameView, playerId: string): string | null {
  const by = new Map<string, number>();
  for (const w of wg.table.find((r) => r.playerId === playerId)?.weeks ?? []) for (const s of w.slots ?? []) if (s.group && s.points) by.set(s.group, (by.get(s.group) ?? 0) + s.points);
  return by.size ? [...by].map(([g, n]) => `${g} gave ${num(Math.round(n * 10) / 10)}`).join(", ") : null;
}

/** Couch teams, a card a team by place: its people's faces together, its number, then each one's own under it. Before the start, who's
 *  with whom and whom they hold. */
export function TeamCards({ show, wg, gl, drill, before = false }: Own & { drill: Drill; before?: boolean }) {
  const T = wg.teams;
  if (!T || T.teams.filter((t) => t.members.length).length < 2) return null;
  const me = gl.you?.playerId ?? null;
  const mean = T.score === "mean";
  return (
    <section data-own-part="teams" data-teams-standing aria-label="Teams" className="grid gap-3">
      {[...T.teams].sort((a, b) => (before ? Number(!!me && b.members.includes(me)) - Number(!!me && a.members.includes(me)) : 0) || a.place - b.place).map((t) => {
        const yours = !!me && t.members.includes(me);
        const people = t.members.map((id) => seat(gl, id)).filter((x): x is GPerson => !!x).sort((a, b) => (before ? 0 : b.total - a.total) || Number(b.you) - Number(a.you));
        return (
          <div key={t.id} data-team-row={yours ? "you" : t.id} className={`rounded-[4px] bg-card ${yours ? "shadow-[inset_0_2px_0_var(--foreground)]" : ""}`}>
            <p className="flex items-center gap-2.5 px-3.5 pb-2 pt-3">
              {!before && <b className={`type-num text-num ${yours ? "" : "text-muted-foreground"}`}>{t.place}</b>}
              <b className="type-head min-w-0 flex-1">{teamNamed([...people].sort((a, b) => Number(b.you) - Number(a.you)).map(first))}</b>
              {!before && (
                <span className="flex-none text-right">
                  <b className="type-num block text-num-lead">{num(t.points)}</b>
                  <small className="block text-detail text-muted-foreground">{mean ? "average" : "together"}</small>
                </span>
              )}
            </p>
            {people.map((x) => (
              <PersonRow key={x.playerId} x={x} wg={wg} drill={drill} value={before ? null : num(x.total)} sub={before ? null : [x.week != null ? `${x.week ? signed(x.week) : "+0"} ${epName(show.words, wg.through, "short")}` : null, gave(wg, x.playerId)].filter(Boolean).join(" · ")} holds={before} />
            ))}
          </div>
        );
      })}
      {before && !T.set && T.made === "draw" && <p className="text-detail text-muted-foreground">Drawn again if anyone else joins</p>}
    </section>
  );
}

/** A person's row in an own part: face, name, a small line or whom they hold, their number. */
function PersonRow({ x, wg, drill, value = null, sub = null, holds = false }: { x: GPerson; wg: GameView; drill: Drill; value?: ReactNode; sub?: ReactNode; holds?: boolean }) {
  const most = Math.max(1, ...wg.table.map((r) => r.total));
  return (
    <div data-own-person={x.you ? "you" : x.first} className={`border-t border-border px-3.5 py-2 ${x.you && holds ? "chosen" : ""}`}>
      <button type="button" disabled={x.bot} onClick={() => drill.open(x.you ? { kind: "person", playerId: x.playerId, episode: null } : { kind: "you-them", playerId: x.playerId })} className="nd-press flex min-h-11 w-full items-center gap-3 text-left">
        <PersonTile id={x.userId ?? x.playerId} name={x.name} size={32} you={x.you} bot={x.bot} />
        <span className="min-w-0 flex-1">
          <b className={`block text-body ${x.you ? "font-extrabold" : "font-semibold"}`}>{first(x)}</b>
          {(sub || x.bot) && <small className="block text-detail text-muted-foreground">{sub ?? "Bot"}</small>}
        </span>
        {value != null && <b className="type-num flex-none text-num">{value}</b>}
        {!x.bot && <ChevronRight aria-hidden className="size-4 flex-none text-muted-foreground" />}
      </button>
      {/* A market's worth as a length beside everyone's: the people bright, the cash quiet. */}
      {holds && wg.market && (
        <span aria-hidden data-worth-bar className="mb-1 ml-11 mr-7 flex h-1.5 gap-[2px]">
          <i className="block h-full rounded-[1px] bg-foreground" style={{ width: `${(Math.max(0, x.value - (wg.season?.worth?.cash[x.playerId] ?? 0)) / most) * 100}%` }} />
          <i className="block h-full rounded-[1px] bg-edge" style={{ width: `${((wg.season?.worth?.cash[x.playerId] ?? 0) / most) * 100}%` }} />
        </span>
      )}
      {holds && <Holds wg={wg} x={x} drill={drill} />}
    </div>
  );
}

/** Whom a seat holds, as faces with their names (open since the draft); whose place each fills where the game asks one from each, what
 *  each cost at an auction. Nothing for a game that holds nobody. */
export function Holds({ wg, x, drill }: { wg: GameView; x: GPerson; drill: Drill }) {
  const team = (wg.table.find((r) => r.playerId === x.playerId)?.team ?? []).map((id) => wg.cast.find((c) => c.id === id)).filter((c): c is GameView["cast"][number] => !!c && !c.left);
  if (!team.length) return null;
  return (
    <span data-holds className="flex flex-wrap gap-x-1.5 gap-y-2 pb-1 pl-11 pt-1">
      {team.map((c) => {
        const place = wg.season?.places?.[c.id];
        // A market's price is today's; an auction's what they went for.
        const paid = wg.market?.price[c.id]?.now ?? wg.prices?.paid[c.id]?.price;
        return (
          <button key={c.id} type="button" onClick={() => drill.open({ kind: "cast", id: c.id })} className="nd-press flex w-[58px] flex-col items-center gap-0.5 text-center">
            <Face src={c.photo} name={c.name} className="size-9 rounded-[3px]" />
            <span className="text-detail leading-tight">{firstName(c.name)}</span>
            {place && <GroupTag word={place.word} colour={place.colour} />}
            {paid != null && <small className="text-detail leading-tight text-muted-foreground">{wg.market ? `now $${num(paid)}` : `$${num(paid)}`}</small>}
          </button>
        );
      })}
    </span>
  );
}

// ---------- episodes won ----------

/** Who won each episode, a cell an episode, seven a line: its number, the winner's face, by how much. Before the start they're empty. */
export function EpisodesWonPart({ show, wg, gl, onNight }: Own & { onNight?: (episode: number) => void }) {
  const won = new Map(episodesWon(wg).map((x) => [x.episode, x]));
  const from = Math.max(1, wg.from ?? 1);
  const last = wg.to ?? (episodesOf(show) || wg.through);
  const eps = Array.from({ length: Math.max(0, last - from + 1) }, (_, i) => from + i);
  if (!eps.length) return null;
  const margins = [...won.values()].filter((x) => x.margin != null && x.margin > 0);
  const least = Math.min(...margins.map((x) => x.margin!));
  const close = margins.filter((x) => x.margin === least);
  return (
    <Part title={won.size ? "Who won each episode" : "One winner every episode"} aside={!won.size ? `${plural(eps.length, "episode")}` : margins.length > 1 && close.length === 1 && ![...won.values()].some((x) => x.winners.length > 1) ? `closest: ${epName(show.words, close[0].episode, "short")}, by ${num(least)}` : null} data="weeks">
      <ol className="mt-3 grid gap-x-1 gap-y-3" style={{ gridTemplateColumns: `repeat(${eps.length === 8 ? 8 : 7}, minmax(0, 1fr))` }}>
        {eps.map((n) => {
          const x = won.get(n) ?? null;
          const who = (x?.winners ?? []).map((id) => seat(gl, id)).filter((p): p is GPerson => !!p).sort((a, b) => Number(b.you) - Number(a.you));
          const under = !x ? "" : !who.length ? "nobody" : x.margin != null ? `by ${num(x.margin)}` : who.length > 1 ? `${who.length} tied` : "";
          const label = `${epName(show.words, n, "short")}: ${!x ? "to come" : who.length ? `${andList(who.map(first))} won with ${plural(x.points, "point")}${under ? `, ${under}` : ""}` : "nobody scored"}`;
          const cell = (
            <>
              <span className={`type-caption ${x ? "text-foreground" : "text-muted-foreground"}`}>{n}</span>
              {who.length ? (
                <span className="flex h-[30px] items-center">
                  {/* Plain faces (a ring on yours ran into the next cell). Three or four level are all there, two by two; past four, how many
                      (one face over "3 tied" read as that person's win: all three checks). */}
                  {who.length > 4 ? (
                    <b className="type-num grid h-6 place-items-center text-num-row">{who.length}</b>
                  ) : who.length > 2 ? (
                    <span className="grid size-[30px] grid-cols-2 gap-[2px]">
                      {who.map((p) => (
                        <PersonTile key={p.playerId} id={p.userId ?? p.playerId} name={p.name} size={14} bot={p.bot} />
                      ))}
                    </span>
                  ) : (
                    who.map((p, i) => (
                      <span key={p.playerId} className={i ? "-ml-2" : ""}>
                        <PersonTile id={p.userId ?? p.playerId} name={p.name} size={24} bot={p.bot} />
                      </span>
                    ))
                  )}
                </span>
              ) : (
                // (No box: empty boxes read as something to tick.)
                <span aria-hidden className="grid h-6 place-items-center">
                  <i className={`block rounded-full ${x ? "h-[2px] w-2.5 bg-muted-foreground" : "size-1.5 bg-edge"}`} />
                </span>
              )}
              <small className="whitespace-nowrap text-badge text-muted-foreground">{under || " "}</small>
            </>
          );
          const cls = "flex min-h-11 w-full flex-col items-center gap-1.5";
          return (
            <li key={n} data-won-cell={n} className="min-w-0">
              {x && onNight ? (
                <button type="button" aria-label={label} onClick={() => onNight(n)} className={`nd-press ${cls}`}>
                  {cell}
                </button>
              ) : (
                <span role="img" aria-label={label} className={cls}>
                  {cell}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </Part>
  );
}

// ---------- goals ----------

/** Goals as the slide's rows draw them, whoever else hit each as people of this couch. */
const goalRows = (gl: GlanceM, rows: GoalRow[]) =>
  rows.map((g) => ({
    ...g,
    also: g.also.flatMap((id) => {
      const p = seat(gl, id);
      return p ? [{ id: p.userId ?? p.playerId, name: p.name }] : [];
    }),
  }));

/** One night's goals on Scores: hit, by whom, who else did, what each paid (the reveal's rows). Null for a game with none that night. */
export function GoalsNight({ wg, gl, ep }: { wg: GameView; gl: GlanceM; ep: number }) {
  const night = wg.season?.goals?.nights.find((x) => x.episode === ep);
  if (!night) return null;
  return (
    <div data-goals-night className="mb-4 [&>ul]:mt-1 [&>ul]:px-0">
      <Goals list={goalRows(gl, night.rows)} />
    </div>
  );
}

/** The next episode's goals before anything is played. */
export function GoalsNext({ show, wg }: Pick<Own, "show" | "wg">) {
  const day = wg.card?.next;
  if (!day?.moments.length) return null;
  return (
    <Part title={`${epTitle(show.words, day.episode, "short")}'s goals`} aside={`${plural(day.moments[0].worth, "point")} each`} data="goals">
      <ul className="mt-2.5 grid gap-2">
        {day.moments.map((m) => (
          <li key={m.id} className="type-row flex items-baseline gap-2.5">
            <i aria-hidden className="size-1 flex-none -translate-y-1 rounded-full bg-muted-foreground" />
            {m.label}
          </li>
        ))}
      </ul>
    </Part>
  );
}

/** Each goal over the season: on how many nights yours hit it, of the nights it was asked and somebody did it; opened, everyone's. */
export function GoalsSeason({ gl, wg }: Pick<Own, "gl" | "wg">) {
  const rows = wg.season?.goals?.season.filter((g) => g.happened > 0) ?? [];
  const never = wg.season?.goals?.season.filter((g) => !g.happened) ?? [];
  if (!rows.length) return null;
  const lead = gl.you ?? gl.byPlace[0];
  const all = (id: string) => rows.reduce((n, g) => n + (g.seats[id] ?? 0), 0);
  const of = rows.reduce((n, g) => n + g.happened, 0);
  return (
    <Part title={wg.over ? "The goals" : "The goals so far"} aside={`${lead.you ? "you" : lead.first} hit ${all(lead.playerId)} of ${of}`} data="goals">
      <ul className="mt-2">
        {rows.map((g) => (
          <OpenRow
            key={g.id}
            label={g.label}
            value={
              <span className="text-detail text-muted-foreground">
                <b className="type-num text-num-row text-foreground">{g.seats[lead.playerId] ?? 0}</b> of {g.happened}
              </span>
            }
          >
            <ul className="grid gap-1.5 pb-3">
              {[...gl.field].sort((a, b) => (g.seats[b.playerId] ?? 0) - (g.seats[a.playerId] ?? 0) || a.place - b.place).map((x) => (
                <li key={x.playerId} className="flex items-center gap-2.5">
                  <PersonTile id={x.userId ?? x.playerId} name={x.name} size={20} bot={x.bot} />
                  <span className={`flex-1 text-detail ${x.you ? "font-bold" : "font-semibold"}`}>{first(x)}</span>
                  <span className="text-detail text-muted-foreground">
                    <b className="type-num text-num-row text-foreground">{g.seats[x.playerId] ?? 0}</b> of {g.happened}
                  </span>
                </li>
              ))}
              {g.on > g.happened && <li className="text-detail text-muted-foreground">
                  A goal on {plural(g.on, "night")} · somebody on the show did it on {g.happened}
                </li>}
            </ul>
          </OpenRow>
        ))}
      </ul>
      {never.length > 0 && <p className="mt-2 border-t border-border pt-2.5 text-detail text-muted-foreground">Nobody on the show has done: {never.map((g) => g.label).join(" · ")}</p>}
    </Part>
  );
}

// ---------- the couch together ----------

/** The couch's nights: a tick each it was saved, a broken heart each it cost a life. */
export function CoopNights({ show, wg }: Pick<Own, "show" | "wg">) {
  const asked = [...(wg.coop?.nights ?? [])].filter((n) => n.answers.length).sort((a, b) => a.episode - b.episode);
  if (!asked.length) return null;
  return (
    <ol className="mt-3 grid grid-cols-7 gap-x-1 gap-y-2.5">
      {asked.map((n) => (
        <li key={n.episode} role="img" aria-label={`${epTitle(show.words, n.episode, "short")}: ${n.saved ? "saved" : "lost a life"}`} className="flex flex-col items-center gap-1">
          <span className="type-caption text-muted-foreground">{n.episode}</span>
          {n.saved ? <Check aria-hidden strokeWidth={3} className="size-[18px] text-good" /> : <HeartCrack aria-hidden className="size-[18px] text-foreground" />}
        </li>
      ))}
    </ol>
  );
}

/** Together: the lives, a heart an episode (kept or lost), then how often each was right, most first; never places. */
export function TogetherPart({ show, wg, gl }: Own) {
  const c = wg.coop;
  if (!c) return null;
  const nights = [...(c.nights ?? [])].sort((a, b) => a.episode - b.episode);
  const asked = nights.filter((n) => n.answers.length);
  const asks = new Set(asked.length ? asked.map((n) => n.question).filter(Boolean) : wg.page.questions.map((q) => q.ask));
  const people = gl.field
    .map((x) => {
      const mine = asked.flatMap((n) => n.answers.filter((a) => a.seat === x.playerId && a.right !== null && !a.guessed));
      const alone = asked.filter((n) => n.saved && n.answers.filter((a) => a.right).length === 1 && n.answers.some((a) => a.seat === x.playerId && a.right && !a.guessed)).length;
      return { x, right: mine.filter((a) => a.right).length, of: mine.length, alone };
    })
    .sort((a, b) => b.right - a.right || Number(b.x.you) - Number(a.x.you));
  const saves = wg.page.facts.saves ?? "one";
  const from = Math.max(1, wg.from ?? 1);
  const rest = nights.length ? 0 : Math.max(0, (wg.to ?? episodesOf(show)) - from + 1);
  // (The plate above holds the lives while it runs; here only where no plate does.)
  const hearts = !asked.length || wg.over;
  return (
    <Part title={!asked.length ? `${gl.field.length === 1 ? "You have" : "The couch has"} ${plural(c.lives, "life", "lives")}` : wg.over ? (gl.field.length === 1 ? "How you did" : "How the couch did") : "Night by night"} aside={hearts ? <Hearts left={c.lives} of={c.of} size={16} /> : null} data="together">
      <p className="mt-1 text-detail text-muted-foreground">
 {asks.size === 1 ? `${[...asks][0]} · ` : ""}{gl.field.length === 1 ? "Right saves the night" : `${savers(saves, gl.field.length)} right saves the night`}
        {wg.over && c.result !== "lost" && asked.length ? ` · through all ${asked.length} nights` : ""}
        {rest > 0 ? ` · ${plural(rest, "night")} to get through` : ""}
      </p>
      <CoopNights show={show} wg={wg} />
      {people.some((p) => p.of > 0) && (
        <ul className="mt-3">
          {people.map(({ x, right, of, alone }) => (
            <li key={x.playerId} className="flex min-h-[48px] items-center gap-3 border-t border-border py-1.5">
              <PersonTile id={x.userId ?? x.playerId} name={x.name} size={30} you={x.you} bot={x.bot} />
              <span className="min-w-0 flex-1">
                <b className={`block text-body ${x.you ? "font-extrabold" : "font-semibold"}`}>{first(x)}</b>
                {alone > 0 && gl.field.length > 1 && <small className="block text-detail text-muted-foreground">Saved it alone {alone === 1 ? "once" : alone === 2 ? "twice" : `${alone} times`}</small>}
              </span>
              <span className="text-detail text-muted-foreground">
                right <b className="type-num text-num-row text-foreground">{right}</b> of {of}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Part>
  );
}

// ---------- a market ----------

/** What everyone's team and cash were worth after each episode, from what they started with. */
export function WorthChart({ show, wg, gl }: Own) {
  const [lit, setLit] = useState<string | null>(null);
  const w = wg.season?.worth;
  if (!w || w.episodes.length < 2) return null;
  const start = w.start ?? wg.prices?.budget ?? 0;
  const n = w.episodes.length;
  const race: Race = {
    steps: w.episodes.map((e) => epName(show.words, e, "short")),
    lines: gl.field.map((x) => ({ id: x.userId ?? x.playerId, name: first(x), you: x.you, totals: [start, ...(w.seats[x.playerId] ?? w.episodes.map(() => 0))] })),
  };
  return (
    <section data-own-part="worth" className="rounded-[4px] bg-card px-3.5 pb-2 pt-1" style={{ "--race-ground": "var(--card)" } as React.CSSProperties}>
      <RaceChart race={race} money caption="Worth after each episode" unit="Worth" xLabels={w.episodes.map((e, i) => (i === 0 || i === n - 1 || (i % 4 === 0 && n - 1 - i >= 3) ? epName(show.words, e, "short") : null))} lit={lit} onLit={setLit} />
    </section>
  );
}

/** A market's holdings: whom you hold, what each cost you and is worth now, dearest first, then your cash; the rows add up to your worth. */
export function MarketHoldings({ wg, gl, drill }: Omit<Own, "show"> & { drill: Drill }) {
  const you = gl.you ?? gl.byPlace[0];
  const row = wg.table.find((r) => r.playerId === you.playerId);
  if (!wg.market || !row) return null;
  const now = (id: string) => wg.market!.price[id]?.now ?? 0;
  const cash = wg.season?.worth?.cash[you.playerId] ?? wg.twists?.budget?.[you.playerId] ?? 0;
  const held = row.team.map((id) => wg.cast.find((c) => c.id === id)).filter((c): c is GameView["cast"][number] => !!c).sort((a, b) => now(b.id) - now(a.id));
  return (
    <section data-market-holdings aria-label={you.you ? "Your holdings" : `${you.first}'s holdings`} className="rounded-[4px] bg-card">
      <h3 className="type-head px-3.5 pb-1.5 pt-3.5">{you.you ? `What you ${wg.over ? "held" : "hold"}` : `What ${you.first} ${wg.over ? "held" : "holds"}`}</h3>
      {held.map((c) => {
        const paid = wg.prices?.paid[c.id]?.price ?? null;
        const d = paid == null ? null : now(c.id) - paid;
        return (
          <button key={c.id} type="button" onClick={() => drill.open({ kind: "cast", id: c.id })} className="nd-press grid min-h-[56px] w-full grid-cols-[36px_minmax(0,1fr)_auto] items-center gap-x-2.5 border-t border-border px-3.5 py-2 text-left">
            <Face src={c.photo} name={c.name} className={`size-9 rounded-[3px] ${c.left && !c.won ? "opacity-55 grayscale" : ""}`} />
            <span className="min-w-0">
              <b className="type-row block">{firstName(c.name)}</b>
              <small className="block text-detail text-muted-foreground">{[paid == null ? null : `Paid ${money(paid)}`, d == null ? null : d > 0 ? `up ${money(d)}` : d < 0 ? `down ${money(-d)}` : "worth the same"].filter(Boolean).join(" · ")}</small>
            </span>
            <b className="type-num text-num">{money(now(c.id))}</b>
          </button>
        );
      })}
      <p className="flex min-h-[48px] items-center justify-between border-t border-border px-3.5 py-2">
        <span className="type-row">In cash</span>
        <b className="type-num text-num">{money(cash)}</b>
      </p>
      {/* What moves a price, once (all three checks): the engine's own rule, and what going home does where it's nothing. */}
      <p data-price-rule className="border-t border-border px-3.5 py-2.5 text-detail text-muted-foreground">
        {wg.over ? "Prices end with the season: what's left is cash" : `The more points someone has, the more they cost${wg.cast.some((c) => c.left && !c.won && now(c.id) === 0) ? " · gone home, they're worth nothing" : ""}`}
      </p>
    </section>
  );
}

/** A night on the market (Scores): everyone's worth after it and what it did, whom they hold at that night's price. */
export function MarketNight({ wg, gl, ep, drill }: Omit<Own, "show"> & { ep: number; drill: Drill }) {
  const w = wg.season?.worth;
  const i = w?.episodes.indexOf(ep) ?? -1;
  if (!w || i < 0) return null;
  const was = (id: string) => (i > 0 ? (w.seats[id]?.[i - 1] ?? 0) : (wg.prices?.budget ?? 0));
  const rows = [...gl.field].map((x) => ({ x, now: w.seats[x.playerId]?.[i] ?? 0, d: (w.seats[x.playerId]?.[i] ?? 0) - was(x.playerId) })).sort((a, b) => b.now - a.now);
  return (
    <div data-market-night className="border-t border-border">
      {rows.map(({ x, now, d }) => {
        // Whom they hold now: a trade since isn't undone here, so a price is that night's and never adds up to more than it was.
        const team = (wg.table.find((r) => r.playerId === x.playerId)?.team ?? []).filter((id) => (w.prices[id]?.[i] ?? 0) > 0);
        return (
          <div key={x.playerId} className={`-mx-3.5 border-b border-border px-3.5 py-2.5 ${x.you ? "chosen" : ""}`}>
            <div className="flex items-center gap-3">
              <PersonTile id={x.userId ?? x.playerId} name={x.name} size={30} you={x.you} bot={x.bot} />
              <span className="min-w-0 flex-1">
                <b className="block text-row">{first(x)}</b>
                <small className="block text-detail text-muted-foreground">{[d > 0 ? `up ${money(d)}` : d < 0 ? `down ${money(-d)}` : "no change", i === w.episodes.length - 1 && w.cash[x.playerId] ? `${money(w.cash[x.playerId])} in cash` : null].filter(Boolean).join(" · ")}</small>
              </span>
              <b className="type-num text-num">{money(now)}</b>
            </div>
            {team.length > 0 && (
              <span className="mt-1.5 flex flex-wrap gap-2 pl-[42px]">
                {team.map((id) => {
                  const c = wg.cast.find((k) => k.id === id);
                  return (
                    <button key={id} type="button" onClick={() => drill.open({ kind: "cast", id, episode: ep })} className="nd-press flex w-[52px] flex-col items-center text-center">
                      <Face src={c?.photo ?? null} name={c?.name} className="size-8 rounded-[3px]" />
                      <span className="mt-0.5 text-detail leading-tight">{firstName(c?.name)}</span>
                      <span className="text-detail leading-tight text-muted-foreground">{money(w.prices[id][i])}</span>
                    </button>
                  );
                })}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ---------- a tribe's place ----------

/** What your tribe slot gave you: a cell an episode you held one, its colour and its points; the others' totals beside yours. */
export function SlotsPart({ show, wg, gl }: Own) {
  const g = wg.season?.groups;
  if (!g) return null;
  const nights = (id: string) =>
    (wg.table.find((r) => r.playerId === id)?.weeks ?? []).flatMap((w) => (w.slots ?? []).filter((s) => s.group && (s.status === "held" || s.status === "waiting")).map((s) => ({ episode: w.episode, group: s.group!, points: s.points })));
  const lead = gl.you ?? gl.byPlace[0];
  const mine = nights(lead.playerId);
  // One night's tribe is a line in each person's row (TeamCards), never a season of one cell.
  if (!gl.field.some((x) => nights(x.playerId).length > 1)) return null;
  const totals = gl.field.map((x) => ({ x, n: nights(x.playerId).length, sum: Math.round(nights(x.playerId).reduce((t, s) => t + s.points, 0) * 10) / 10 })).filter((r) => r.n > 0).sort((a, b) => b.sum - a.sum);
  if (!totals.length) return null;
  return (
    <Part title={`${lead.you ? "Your" : `${lead.first}'s`} ${g.word}`} aside="points it gave" data="slots">
      {mine.length > 0 ? (
        <ol className="mt-3 flex flex-wrap gap-x-2 gap-y-3">
          {mine.map((s) => (
            <li key={`${s.episode}-${s.group}`} role="img" aria-label={`${epTitle(show.words, s.episode, "short")}: ${s.group}, ${signed(s.points)}`} className="flex w-[52px] flex-col items-center gap-1">
              <span className="type-caption text-muted-foreground">{s.episode}</span>
              <b className="type-num text-num">{s.points ? signed(s.points) : "0"}</b>
              <GroupTag word={s.group} colour={g.colours[s.group]} />
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-1.5 text-detail text-muted-foreground">You never held one</p>
      )}
      {totals.length > 1 && (
        <ul className="mt-3 border-t border-border pt-2">
          {totals.map(({ x, sum }) => (
            <li key={x.playerId} className="flex min-h-9 items-center gap-2.5">
              <PersonTile id={x.userId ?? x.playerId} name={x.name} size={22} bot={x.bot} />
              <span className={`flex-1 text-detail ${x.you ? "font-bold" : "font-semibold"}`}>{first(x)}</span>
              <b className="type-num text-num-row">{sum ? signed(sum) : "0"}</b>
            </li>
          ))}
        </ul>
      )}
    </Part>
  );
}

// ---------- what a game's rules changed ----------

const FEW = 4;

/** What changed this season, newest first (the watch along's door says the same lines): the secret role once it's out, a double night and
 *  who chose it, a bounty and whom it moved. Nothing for a game whose rules have changed nothing. */
export function ChangedPart({ show, wg, gl }: Own) {
  const [all, setAll] = useState(false);
  const roles = wg.roles ?? null;
  const list = (wg.season?.changes ?? []).filter((x) => !/: nobody gained$/.test(x.line) && (!roles || !new RegExp(`the ${roles.name}s?$`).test(x.line)));
  if (!roles && !list.length) return null;
  const when = (eps: number[]) => (eps.length === 1 ? epName(show.words, eps[0], "short") : `${epName(show.words, eps[0], "short")}${eps.length > 2 ? `, ${eps.slice(1, -1).join(", ")}` : ""} and ${eps[eps.length - 1]}`);
  return (
    <Part title={wg.over ? "What changed the game" : "What changed this season"} data="changed">
      <ul className="mt-2">
        {roles?.holders.map((h) => {
          const x = seat(gl, h.playerId);
          return (
            <li key={h.playerId} data-role-out className="flex min-h-[52px] items-center gap-3 border-t border-border py-2 first:border-t-0">
              <span className="relative">
                <PersonTile id={x?.userId ?? h.playerId} name={x?.name ?? ""} size={34} you={x?.you} bot={x?.bot} />
                <VenetianMask aria-hidden className="absolute -bottom-1 -right-1.5 size-[18px] rounded-full bg-card p-0.5" />
              </span>
              <span className="min-w-0 flex-1">
                <b className="type-row block">{x ? `${x.you ? "You were" : `${x.first} was`} the ${roles.name}` : `The ${roles.name}`}</b>
                {h.points !== 0 && <small className="block text-detail text-muted-foreground">Added to {x?.you ? "your" : "their"} total at the end</small>}
              </span>
              <b className="type-num text-num">{h.points ? signed(h.points) : "0"}</b>
            </li>
          );
        })}
        {(all ? list : list.slice(0, FEW)).map((x) => (
          <li key={`${x.episodes.join()}-${x.line}`} data-change={x.episodes.join()} className="flex min-h-11 items-baseline gap-3 border-t border-border py-2.5 first:border-t-0">
            <span className="type-num min-w-14 flex-none whitespace-nowrap text-num-row text-muted-foreground">{when(x.episodes)}</span>
            <span className="type-row min-w-0 flex-1">{x.line}</span>
          </li>
        ))}
      </ul>
      {list.length > FEW && !all && (
        <button type="button" onClick={() => setAll(true)} className="nd-press flex min-h-11 items-center gap-1 text-detail font-semibold">
          All {list.length} <ChevronDown aria-hidden className="size-4" />
        </button>
      )}
    </Part>
  );
}

// ---------- before the start ----------

/** Head to head's first game: who plays whom. */
function FirstGames({ show, wg, gl }: Own) {
  const f = wg.season?.first;
  if (!f) return null;
  const side = (id: string | null) => (id ? (gl.field.find((x) => x.playerId === id || x.row.side?.id === id) ?? null) : null);
  const mine = (p: [string, string | null]) => p.some((id) => side(id)?.you);
  return (
    <Part title={`Who plays whom in ${epName(show.words, f.episode, "short")}`} data="pairs">
      <ul className="mt-2">
        {[...f.pairs].sort((a, b) => Number(mine(b)) - Number(mine(a))).map(([a, b]) => {
          const xs = [side(a), side(b)].sort((p, q) => Number(!!q?.you) - Number(!!p?.you));
          return (
            <li key={a} data-first-pair={mine([a, b]) ? "you" : undefined} className="grid min-h-[52px] grid-cols-[1fr_auto_1fr] items-center gap-3 border-t border-border py-2 first:border-t-0">
              {xs.map((x, i) => (
                <span key={i} className={`flex min-w-0 items-center gap-2.5 ${i ? "order-3 flex-row-reverse text-right" : ""}`}>
                  {x ? (
                    <>
                      <PersonTile id={x.userId ?? x.playerId} name={x.name} size={32} you={x.you} bot={x.bot} />
                      <b className="type-row min-w-0">{first(x)}</b>
                    </>
                  ) : (
                    <span className="text-detail text-muted-foreground">sits it out</span>
                  )}
                </span>
              ))}
              <span className="order-2 text-detail text-muted-foreground">{xs[1] ? "plays" : ""}</span>
            </li>
          );
        })}
      </ul>
    </Part>
  );
}

/** What a confidence ranking's places pay, first to last, as falling bars. */
function StakesNext({ top, points }: { top: number; points: number }) {
  if (top < 2) return null;
  return (
    <Part title="What each place pays" aside="if they go home" data="stakes">
      <div role="img" aria-label={`Your 1st pays ${top * points}, your ${ord(top)} pays ${points}`} className="mt-3">
        <span aria-hidden className="flex h-14 items-end gap-[3px]">
          {Array.from({ length: top }, (_, i) => (
            <i key={i} className={`flex-1 rounded-t-[1px] ${i ? "bg-edge" : "bg-foreground"}`} style={{ height: `${((top - i) / top) * 100}%` }} />
          ))}
        </span>
        <span className="mt-1.5 flex justify-between text-detail text-muted-foreground">
          <span>
            Your 1st <b className="type-num text-num-row text-foreground">{signed(top * points)}</b>
          </span>
          <span>
            Your {ord(top)} <b className="type-num text-num-row text-foreground">{signed(points)}</b>
          </span>
        </span>
      </div>
    </Part>
  );
}

/** Couch teams with someone on two of them (a draw's before it's kept, too). */
const teamed = (wg: GameView) => (wg.teams?.teams.filter((t) => t.members.length).length ?? 0) > 1;

/** Whether a game has a picture of its own before the start (OwnBefore draws one). */
export function hasOwnBefore(wg: GameView): boolean {
  const f = wg.page.facts;
  return (wg.page.stages?.filter((s) => !s.alongside).length ?? 0) > 1 || teamed(wg) || !!f.raceTo || !!wg.coop || !!wg.season?.first || wg.page.rank === "weeks" || !!wg.card?.next || !!f.cut?.every || wg.page.questions.some((q) => q.control === "confidence" || q.riders.some((r) => r.kind === "rank"));
}

/** Before the start, the game set out and not yet played: its own picture at zero (the shape's A2). Null for one whose people say it all. */
export function OwnBefore({ show, wg, gl, stages, lines = [], drill }: Own & { stages: StageStep[]; lines?: { key: string; name: string; line: string }[]; drill: Drill }) {
  const ranked = wg.page.questions.find((q) => q.control === "confidence" || q.riders.some((r) => r.kind === "rank"));
  if (stages.length > 1) return <StagesPart steps={stages} lines={lines} />;
  if (teamed(wg)) return <TeamCards show={show} wg={wg} gl={gl} drill={drill} before />;
  if (wg.page.facts.raceTo) return <RaceTrack show={show} wg={wg} gl={gl} />;
  if (wg.coop) return <TogetherPart show={show} wg={wg} gl={gl} />;
  if (wg.season?.first) return <FirstGames show={show} wg={wg} gl={gl} />;
  if (wg.page.rank === "weeks") return <EpisodesWonPart show={show} wg={wg} gl={gl} />;
  if (wg.card?.next) return <GoalsNext show={show} wg={wg} />;
  if (wg.page.facts.cut?.every) return <CutsPart show={show} wg={wg} />;
  if (ranked) {
    // As the ranking itself counts it (questions.tsx RankingRows): the places asked for, else everyone still on the show.
    const top = ranked.pick > 1 ? ranked.pick : wg.cast.filter((c) => !c.left).length;
    return <StakesNext top={top} points={ranked.points ?? 1} />;
  }
  return null;
}

/** Everyone in it and what they hold, a row each; a pool's lives as hearts, a market's money. */
export function WhoHolds({ wg, gl, drill }: Omit<Own, "show"> & { drill: Drill }) {
  if (teamed(wg) || (wg.season?.first && wg.page.get === "pick")) return null;
  const cash = (x: GPerson) => (wg.market ? (wg.season?.worth?.cash[x.playerId] ?? wg.twists?.budget?.[x.playerId] ?? null) : null);
  const rows = [...gl.field].sort((a, b) => Number(a.bot) - Number(b.bot) || Number(b.you) - Number(a.you) || a.name.localeCompare(b.name));
  const lives = wg.page.rank === "standing" ? wg.page.facts.lives : null;
  return (
    <div data-who-holds className="overflow-hidden rounded-[4px] bg-card [&>*:first-child]:border-t-0">
      {rows.map((x) => (
        <PersonRow key={x.playerId} x={x} wg={wg} drill={drill} holds sub={cash(x) != null ? `${money(cash(x)!)} in cash` : null} value={lives ? <Hearts left={x.lives ?? lives} of={lives} size={16} /> : wg.market ? money(x.value) : null} />
      ))}
    </div>
  );
}
