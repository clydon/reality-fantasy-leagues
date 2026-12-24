"use client";

import { useState, type ReactNode } from "react";
import { Check, ChevronDown, ChevronRight } from "lucide-react";
import { Hearts } from "../ui/hearts";
import { epName } from "@/lib/game/show-words";
import { glanceOf, num, plural, rec, recordWords, type GlanceM, type GPerson } from "@/lib/game/glance";
import type { GameView } from "@/lib/game/game-view";
import { amountOf, cardWords, finaleTimesOf, glanceHow, glanceLead, glanceLife, isSeasonWinner, leadOf, matchOf, placeWords, togetherWords, type LeadIn } from "@/lib/game/modules";
import { headLine } from "@/lib/game/page-parts";
import { finishWords, howWonWords, lastedWords, poolSeatsOf } from "@/lib/game/pool-words";
import { lockTime } from "../clock";
import { backstage, couches, draftAct, gamesApi, useAfterCouch, useAfterReveal, type DraftGame, type JoinGame } from "../data";
import { toast } from "../ui/toast";
import { useAction } from "../ui/busy";
import { NavLink, useNav } from "../nav";
import { paths } from "../routes";
import { episodesOf, type ShowData } from "../screens/show-space";
import { PlaceChip } from "../ui/place-chip";
import { CardNight } from "./bingo";
import { CallsNight } from "./calls";
import { BeforeOpen, DraftOpen, EndOpen, NightOpen, OpenGame, opensOn, OverUnderFact, picksMade } from "./card-open";
import { overUnderOf, wentHome } from "./card-rows";
import { cardPicture, StepPicture } from "./card-picture";
import { cardMoves, finishFact, nightCell, nightWords, paceMove, teamFaces, totalAndGap, type CardMove } from "./card-words";
import type { Door } from "./game-sheets";
import { castName, openMoves } from "./moves";
import { openEditor } from "./moves-list";
import { runSteps, startRun } from "./moves-run-store";
import { useOnce } from "./night-once";
import { TeamSheet } from "./pace-plate";
import { Face, moveButton } from "./parts";
import { PersonTile } from "./people-look";
import { SheetNight } from "./questions";
import { waitingWords } from "./waiting-words";
import type { YourMove } from "./your-move";
import { bestYet } from "@/lib/game/alone";
import { isAlone, nightsHere } from "./alone-season";

// The Games tab's one card a game (docs/PLAN-tonight-a2.md part 3; docs/design-round/tonight-a2/games-shape.md; approved on the
// lab's frames): its name with your place, your total and the one gap in words, your team as faces with whole
// names, your move, and the last episode one tap open in place (the standings, everyone's plays, the way into the game). It took over
// from two cards a game: Tonight's board (lane 1's, docs/design-round/l1-views-shape.md) and the Games tab's (game-glance.md). Every state
// is this card: a draft, an own-pace game's moment, not started, over, archived, in stages, and the couch's games for someone who
// watches. Its words are card-words.ts's (pure), its standing glance.ts and the composer's (modules.ts), the game's page
// (league-page.tsx) the next distance. Never yellow: the strip above holds the tab's one. Motion: after a reveal the place's numeral
// rolls in once; reduced motion shows it as it ends.

type Opener = (d: Door) => void;

const UNIT: Partial<Record<GlanceM["design"]["value"], LeadIn["unit"]>> = { lines: "lines", calls: "calls", worth: "worth" };
/** Leads that say their own measure (a streak, lives, a race's distance): the rest rank by a total, which the card's line leads with. */
const OWN_MEASURE = new Set(["streak", "still-in", "head-to-head", "co-op", "race", "weeks-won", "worth", "teams"]);
/** A line's own place, when it leads with one ("4th · Jordan next"): the chip has it. */
const PLACE = /^(?:Tied )?\d+(?:st|nd|rd|th) · /;
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** A finished game's line: together, last one standing, by its number, or its record, with who won. */
function finishOf(show: ShowData, g: GameView, gl: GlanceM, won: boolean, said: string, unit: LeadIn["unit"], byTotal: boolean): string {
  const you = gl.you;
  const alone = g.table.length === 1;
  const sideOf = (id: string) => g.teams?.teams.find((t) => t.members.includes(id))?.id ?? null;
  const how = glanceHow(gl, g);
  const together = togetherWords({ how, alone: g.table.length === 1, coop: g.coop, teams: g.teams?.set ? gl.byPlace.map((p) => ({ name: p.name, place: p.place, side: sideOf(p.playerId), you: p.you })) : null });
  if (together) return together;
  const pool = g.table.some((r) => r.lives !== undefined) ? poolSeatsOf(g) : null;
  const me = pool?.find((x) => x.you);
  if (pool && me) {
    if (alone) return cap(lastedWords(me, Math.max(g.through, me.lasted)));
    const w = howWonWords(pool, true);
    return won ? (w?.line.replace(/^Last one standing: You\b/, "Last one standing") ?? "Last one standing") : finishWords(me, pool, w?.winners ?? []);
  }
  const part = (n: number, did: string) => `${num(n)} ${(n === 1 ? show.words.episode : show.words.episodes).toLowerCase()} ${did}`;
  const v = gl.design.value;
  // The number it's ranked by, in its own measure; a race says it as points.
  const say = v === "streak" ? (n: number) => `${num(n)} in a row` : v === "weeks" ? (n: number) => part(n, "won") : byTotal || v === "worth" || v === "total" ? (n: number) => amountOf(n, unit) : null;
  if (you && say) {
    const line = finishFact(gl.byPlace.map((p) => ({ name: p.name, you: p.you, bot: p.bot, place: p.place, total: p.value })), say, how);
    return line;
  }
  // Head to head: the season's record, and the final where there was one.
  const mine = v === "record" && you ? recordWords(you.record) : null;
  const final = won && !!(g.matchups?.playoffs as { champion?: string | null } | null | undefined)?.champion;
  return [mine, final ? "won the final" : won && mine ? null : said].filter(Boolean).join(" · ");
}

const seatsOf = (g: GameView) => `${g.players} ${g.players === 1 ? "player" : "players"}`;
/** When a game starts, in words: "Starts Ep 6", "Starts when Merged starts". */
const startsOf = (show: ShowData, g: GameView) => `Starts ${g.from ? epName(show.words, g.from, "short") : g.phase ? `when ${g.phase} starts` : "soon"}`;

/** The line under a card's name, and its chip (games-shape.md, 1 and "Every state, one card"). */
function lineOf(show: ShowData, g: GameView, gl: GlanceM, o: { watcher: boolean; drafting: boolean; stage: GameView | null }): { chip: string | null; won: boolean; fact: string } {
  const life = glanceLife(gl, g, episodesOf(show));
  const alone = g.table.length === 1;
  const none = (fact: string) => ({ chip: null, won: false, fact });
  const seats = seatsOf(g);
  // Not counting yet: what the game is, so one card isn't the next (l7-p16-card-shape.md A13); when it starts is the card's last row.
  if (o.drafting || life.life === "before") return none(headLine(g, show.words.episode, g.lineup?.slots ?? null, { people: show.words.people.toLowerCase(), group: "group" }) || seats);
  const over = life.life === "end" || life.life === "archived";
  const lead = glanceLead(gl, g);
  if (o.watcher && over && g.teams?.set) return none(finishOf(show, g, gl, false, life.line, "points", false).replace(/ · your team was \d+\w+$/, ""));
  if (o.watcher && over) return none(g.coop ? (togetherWords({ coop: g.coop }) ?? life.line) : life.line);
  if (o.watcher) {
    if (gl.design.value === "total" && gl.field.every((p) => p.value === 0)) return none(g.winners?.length ? [gl.standing, gl.goal].filter(Boolean).join(" · ") : "Nobody's scored yet");
    return none(g.page.facts.bank != null ? lead.watcher.replace(/ points?\b/, "") : lead.watcher);
  }
  // Nobody else in it (lane 7 part 19): the number and what it's measured against, in every state; a pool on lives has its own words below.
  if (isAlone(g) && g.table[0].lives === undefined && !isSeasonWinner(lead.fact)) return none(g.archived ? `Archived · ${lead.line}` : lead.line);
  const you = gl.you;
  const kind = leadOf(g.page);
  const unit: LeadIn["unit"] = g.page.facts.bank != null ? "bank" : (UNIT[gl.design.value] ?? "points");
  const byTotal = !!you && !OWN_MEASURE.has(kind) && !isSeasonWinner(lead.fact);
  if (over) {
    if (g.archived && !g.over) return none("Archived · scores stopped");
    const won = !g.coop && !alone && you?.place === 1;
    // Couch teams finish as teams: the side's place, never "tied 3rd" with your own side.
    const side = g.teams?.set && you?.row.side ? you.row.side : null;
    const level = won && !!side?.rank.startsWith("T");
    const chip = g.coop || alone || !you ? null : level ? "Tied 1st" : won ? "Won" : `Finished ${side ? placeWords(side.place, side.rank.startsWith("T")) : placeWords(you.place, you.tied)}`.replace("Finished T", "Finished t");
    const fact = finishOf(show, g, gl, won, cardWords(lead, life, you).fact, unit, byTotal).replace(/ · your team was \d+\w+$/, "");
    if (level) return { chip, won, fact: `${g.archived ? "Archived · " : ""}The teams finished level on ${num(side!.points)}` };
    return { chip, won, fact: g.archived ? `Archived · ${fact}` : fact };
  }
  const own = () => {
    // Decided as far as everyone's played, waiting on someone at their own pace: the game page's line.
    const waits = g.waitingOn ? waitingWords(show.words, g) : null;
    if (waits) return [waits.lead, waits.rest].filter(Boolean).join(" · ");
    if (byTotal && you) return totalAndGap(you.value, alone ? null : lead.fact, unit);
    // Head to head: the record and who's next (the last result is the night's own row below).
    if (kind === "head-to-head" && you && PLACE.test(lead.line)) return [recordWords(you.record), lead.line.replace(PLACE, "")].filter((x, i, xs) => xs.indexOf(x) === i).join(" · ");
    return lead.fact;
  };
  // The couch together: its hearts are the card's picture, so the line says them once and what the last one cost (A14).
  if (g.coop) {
    const lost = g.coop.lost.at(-1)?.episode ?? null;
    return none([life.life === "final" ? "Finale next" : null, `${plural(g.coop.lives, "life", "lives")} left`, lost ? `lost one in ${epName(show.words, lost, "short")}` : "none lost yet"].filter(Boolean).join(" · "));
  }
  const w = cardWords({ ...lead, fact: own() }, life, you, finaleTimesOf(g.page.facts), g.page.facts.times && g.twists?.times?.episode === g.through + 1 ? g.twists.times : null);
  // A pick to win is the line: "Still in" beside it said it twice.
  if (isSeasonWinner(lead.fact)) return none(w.fact);
  const stageName = !o.stage ? null : o.stage.name.startsWith(`${g.name} · `) ? o.stage.name.slice(g.name.length + 3) : o.stage.name;
  return { chip: alone ? null : w.chip, won: false, fact: [stageName, w.fact].filter(Boolean).join(" · ") };
}

/** Faces with their whole names under them (never cut: BACKLOG 623's "Sharo…"), wrapping; `under` a value below the name. */
function Under({ face, name, under, quiet = false }: { face: ReactNode; name: string; under?: ReactNode; quiet?: boolean }) {
  return (
    <span className="flex min-w-[46px] flex-col items-start">
      {face}
      <span className={`mt-0.5 block whitespace-nowrap text-badge font-semibold leading-tight ${quiet ? "text-muted-foreground" : ""}`}>{name}</span>
      {under}
    </span>
  );
}

/** Your team on the card: 36px photos, their group's colour along the foot; who's gone greyed and last, who left in your last episode with
 *  the red foot the season strip gives them (tonight/strip.tsx). */
function Team({ t, g }: { t: ReturnType<typeof teamFaces>; g: GameView }) {
  return (
    <span aria-hidden data-card-team className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1.5">
      {t.shown.map(({ c, gone, just }) => (
        <Under
          key={c.id}
          quiet={gone}
          name={castName(c, g)}
          face={
            <span className="relative block size-9 overflow-hidden rounded-[2px]" data-gone={gone ? (just ? "just" : "yes") : undefined}>
              <Face src={c.photo} name={c.name} className={`size-9 rounded-[2px] text-detail ${gone ? "opacity-55 grayscale" : ""}`} />
              {just ? <i className="absolute inset-x-0 bottom-0 h-[3px] bg-live" /> : !gone && c.tribe && <i className="absolute inset-x-0 bottom-0 h-[3px]" style={{ background: c.tribe.colour }} />}
            </span>
          }
        />
      ))}
      {t.more > 0 && <span className="self-center text-body-small text-muted-foreground">and {t.more} more</span>}
    </span>
  );
}

/** Someone's standing in the game's own measure, bare: "35", "2–1–3", "3 won", "$12". */
const valueOf = (gl: GlanceM, p: GPerson, bank = false) => (gl.design.value === "record" ? rec(p.record) : gl.design.value === "weeks" ? `${num(p.value)} won` : gl.design.value === "worth" ? `$${num(p.value)}` : bank ? Math.round(p.value).toLocaleString("en-US") : num(p.value));

/** The couch on a watcher's card, and who's in a game that hasn't started: their faces and names, each at their total once it counts. */
function Couch({ gl, g, counted, watcher }: { gl: GlanceM; g: GameView; counted: boolean; watcher: boolean }) {
  const all = gl.byPlace;
  const shown = all.length <= 6 ? all : all.slice(0, 5);
  const of = g.page.facts.lives ?? null;
  const under = (p: GPerson) => {
    // (Season calls before a point: four zeros said nothing.)
    if (!counted || ((g.winners?.length || overUnderOf(g)) && all.every((x) => x.value === 0))) return undefined;
    if (p.out) return <small className="type-num text-detail text-muted-foreground">Out</small>;
    if (gl.design.goal === "alive" && of) return <Hearts left={Math.max(0, p.lives ?? 0)} of={of} size={10} />;
    // Couch teams score as teams: the side's number under each of its people.
    return <small className="type-num text-detail text-muted-foreground">{g.teams?.set && p.row.side ? num(p.row.side.points) : valueOf(gl, p, g.page.facts.bank != null)}</small>;
  };
  return (
    <span aria-hidden data-card-couch className="mt-3 flex flex-wrap gap-x-2 gap-y-1.5">
      {shown.map((p) => (
        <Under key={p.playerId} quiet={p.out} name={p.you && !watcher ? "You" : p.first} under={under(p)} face={<span className={watcher ? "" : "mb-1"}><PersonTile id={p.userId ?? p.playerId} name={p.name} size={36} you={p.you && !watcher} bot={p.bot} /></span>} />
      ))}
      {all.length > shown.length && <span className="self-center text-body-small text-muted-foreground">and {all.length - shown.length} more</span>}
    </span>
  );
}

/** One of your moves on the card: what it is, until when, its way in. */
function MoveRow({ show, g, gl, m }: { show: ShowData; g: GameView; gl: GlanceM; m: CardMove }) {
  const nav = useNav();
  const after = useAfterCouch();
  const { state, run } = useAction();
  const [team, setTeam] = useState(false);
  const seasonId = show.header?.seasonId ?? "";
  const go = () => {
    // A due move opens in the moves run (moves-run-store.ts): its own sheet, then the next due one's, back where you were.
    if (m.due && !m.kind.startsWith("pace")) {
      const kind = m.kind === "waivers" ? "pickup" : m.kind === "pick" || m.kind === "lineup" || m.kind === "twist" ? m.kind : null;
      const step = runSteps(show).find((s) => s.leagueId === g.leagueId && (kind == null || s.kind === kind));
      if (step && startRun(show, step.key)) return;
    }
    if ("sheet" in m.go) return setTeam(true);
    if ("editor" in m.go) return openEditor(show, g, gl, nav.push);
    if ("tab" in m.go) return openMoves(m.go.tab, g.leagueId);
    if ("href" in m.go) return nav.push(m.go.href);
    void run(async () => {
      await draftAct(seasonId, g.leagueId, { action: "start" });
      await after();
      nav.push(paths.showPage(seasonId, "draft"));
    });
  };
  const busy = state !== "idle";
  return (
    <div data-card-move-row={m.kind} data-pace-draft-plate={m.kind === "pace-draft" ? g.leagueId : undefined} data-pace-team-plate={m.kind === "pace-team" ? g.leagueId : undefined} data-pace-waivers={m.kind === "pace-waivers" && m.due ? g.leagueId : undefined} data-pace-gather={m.kind === "pace-waivers" && !m.due ? g.leagueId : undefined} className="flex min-h-[52px] items-center gap-2.5 border-t border-border py-1.5">
      {m.faces.length > 0 && (
        <span aria-hidden className="flex flex-none gap-1">
          {m.faces.slice(0, 2).map((id) => {
            const c = g.cast.find((x) => x.id === id);
            return <Face key={id} src={c?.photo ?? null} name={c?.name} className={`size-7 rounded-[2px] text-badge ${m.out.includes(id) ? "opacity-55 grayscale" : ""}`} />;
          })}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <b className={`block text-row leading-tight ${m.due ? "font-bold" : "font-semibold"}`}>
          {m.set && <Check className="mr-1 inline size-4 align-[-3px] text-good" strokeWidth={3} aria-label="Set:" />}
          {m.title}
        </b>
        {m.line && <small className="mt-0.5 block text-detail leading-snug text-muted-foreground">{m.line}</small>}
      </span>
      {m.action && (
        <button
          type="button"
          data-card-move={m.due ? "due" : m.optional ? "optional" : "set"}
          data-pace-draft-start={"start" in m.go || undefined}
          data-pace-team-open={"sheet" in m.go || undefined}
          aria-disabled={busy || undefined}
          aria-label={`${m.action}: ${g.name}, ${m.title}`}
          onClick={go}
          className={moveButton(m.due)}
        >
          {busy ? "Starting…" : m.action}
        </button>
      )}
      {"sheet" in m.go && g.pace?.team && <TeamSheet seasonId={show.header?.seasonId ?? null} g={g} open={team} onOpenChange={setTeam} names={show.words.names} />}
    </div>
  );
}

/** Who went home that night, for a watcher's row where nobody's was best. */
function homeLine(show: ShowData, g: GameView, n: number): string {
  const names = wentHome(g, n).map((c) => castName(c, g));
  return names.length ? `${names.length > 1 ? `${names.length} ${show.words.people.toLowerCase()}` : names[0]} went home` : "nobody went home";
}

/** How your place moved over the episode: a caret and how many, up in green, down in the ink. */
function Moved({ by }: { by: number }) {
  if (!by) return null;
  return (
    <span className={`type-num ml-1.5 inline-flex items-center gap-0.5 text-detail ${by > 0 ? "text-good" : "text-foreground"}`}>
      <svg viewBox="0 0 10 8" aria-hidden className={`size-2 ${by > 0 ? "" : "rotate-180"}`}>
        <path d="M5 0 10 8H0z" fill="currentColor" />
      </svg>
      {Math.abs(by)}
      <span className="sr-only">{by > 0 ? " up" : " down"}</span>
    </span>
  );
}

/** A game as one line of a list (game-lines.tsx): its place, how it stands, what its last episode gave, from the card's own reading. */
export function gameLine(show: ShowData, g: GameView, drafting: boolean) {
  const ctx = { next: show.upNext?.number ?? null, watcher: false };
  const all = glanceOf(g, ctx);
  const stages = g.plays.kind === "staged" ? (show.play ?? []).filter((x) => x.stageOf === g.leagueId) : [];
  const stage = stages.filter((x) => !x.over).sort((a, b) => (a.from ?? 999) - (b.from ?? 999))[0] ?? null;
  const n = g.through;
  const played = stages.find((x) => x.from !== null && x.from <= n && (x.to === null || x.to >= n)) ?? stage ?? g;
  const gl = played === g ? all : glanceOf(played, ctx);
  const { life } = glanceLife(all, g, episodesOf(show));
  const w = lineOf(show, g, all, { watcher: false, drafting: drafting || life === "draft", stage });
  const over = life === "end" || life === "archived";
  const has = !drafting && life !== "before" && life !== "draft" && !over && played.plays.episodes.includes(n);
  const row = played.plays.rows[gl.you?.playerId ?? ""]?.find((x) => x.episode === n)?.points ?? null;
  // Season calls pay at the end: a "0" a night says nothing.
  const later = isSeasonWinner(glanceLead(all, g).fact) || (!!overUnderOf(g) && all.field.every((p) => p.value === 0));
  const night = has && !later && gl.last.ep >= 1 ? nightCell(gl.last, { kind: gl.design.last, money: gl.design.value === "worth", calls: gl.design.value === "calls" ? (row ?? 0) : null, lines: gl.design.last === "lines" && row != null ? row / (played.linePoints ?? 1) : null }) : null;
  // The column is places: a game led by something else ("1 life", "Up 3") says that first in its line, where the place was.
  const you = gl.you ?? all.you;
  const place = you && w.chip && !/^\d+(st|nd|rd|th)$|^(Tied|Won|Finished|Out)/.test(w.chip) && !g.coop ? placeWords(you.place, you.tied) : null;
  if (place && !over) return { chip: place.replace(/^T(?=\d)/, "Tied "), won: false, fact: [w.chip, w.fact.replace(PLACE, "")].filter(Boolean).join(" · "), night, over };
  return { chip: overUnderOf(g) ? null : w.chip, won: w.won, fact: over || life !== "before" ? w.fact : startsOf(show, stage?.from ? { ...g, from: stage.from } : g), night, over };
}

/**
 * One game, one card (games-shape.md). `moves`: every move the game asks of you (your-move.ts movesOf; a game in stages, the stage being
 * played's); `draft`: its draft while it isn't done. `watcher`: a couch game you don't play: nobody ringed, who leads, everyone at
 * their total, and `join` (its way in) beside the night. `startOpen`: a link asked for this game's episode. `among`: the read its
 * stages are in, where it isn't yours (the couch's).
 */
export function GameCard({ show, g, name, moves = [], draft = null, watcher = false, join = null, open: openDoor, startOpen = false, among = null, tall = false, picture, faces = false, under = false, liked = false, asked = false }: { /** Its due move is the open strip's button. */ asked?: boolean; /** Opened under its own line (game-lines.tsx), which has its name, place and standing: the card without them, and the way to its page at its foot. */ under?: boolean; /** Its optional swap is said over the games ("If you like"). */ liked?: boolean; show: ShowData; g: GameView; name: string; moves?: YourMove[]; draft?: DraftGame | null; watcher?: boolean; join?: ReactNode; open: Opener; startOpen?: boolean; among?: GameView[] | null; /** Few enough games that each closed card has its whole picture, not the low one (docs/design-round/card-picture-shape.md). */ tall?: boolean; /** Its picture as something else plays it (a season week by week: Play and the wall), in place of the card's own. */ picture?: ReactNode; /** With `picture`: your people over it, as the tab has them. */ faces?: boolean }) {
  const seasonId = show.header?.seasonId ?? "";
  const [open, setOpen] = useState(startOpen);
  const ctx = { next: show.upNext?.number ?? null, watcher };
  const all = glanceOf(g, ctx);
  // A game in stages: its standing is the overall's; its team and move are the stage being played's, its night the stage's that played it.
  const stages = g.plays.kind === "staged" ? (among ?? show.play ?? []).filter((x) => x.stageOf === g.leagueId) : [];
  const stage = stages.filter((x) => !x.over).sort((a, b) => (a.from ?? 999) - (b.from ?? 999))[0] ?? null;
  const n = g.through;
  const played = stages.find((x) => x.from !== null && x.from <= n && (x.to === null || x.to >= n)) ?? stage ?? g;
  const now = stage ?? g;
  const nowGl = stage ? glanceOf(stage, ctx) : all;
  const nightGl = played === g ? all : glanceOf(played, ctx);
  const { life } = glanceLife(all, g, episodesOf(show));
  const drafting = !!draft || life === "draft";
  const over = life === "end" || life === "archived";
  const counted = !drafting && life !== "before";
  const w = lineOf(show, g, all, { watcher, drafting, stage });
  const you = watcher ? null : ((over ? nightGl : nowGl).you ?? null);
  const has = played.plays.episodes.includes(n);
  const [attach, motion] = useOnce(`board:${g.leagueId}`, n, has && all.field.some((p) => (p.week ?? 0) !== 0));

  // Your people: your team, the couch's hearts, a sheet's or a card's own marks; a watcher's, and before the start, the couch.
  const from = over ? played : now;
  const team = you?.team.length ? teamFaces(from.cast, you.team, over ? -1 : n, (c) => castName(c, from)) : null;
  const main = played.page.main;
  // A replay has no answers of its own to read (`picture` given, a node or null: play/run-card.tsx).
  const marks = picture === undefined && !watcher && counted && !over && has && !g.coop && !!nightGl.you && (main === "ballot" || main === "card");
  const target = { seasonId, couchId: show.couch?.id ?? null, episode: n, label: g.name, solo: !show.couch?.id };
  // A sheet's marks, a card's, your calls: the last episode's, so they're under its row (with nothing to date them they read as this one's).
  const lastMarks = marks && !isSeasonWinner(glanceLead(all, g).fact);
  const marked = marks ? (
    <span aria-hidden className={`block empty:hidden ${lastMarks ? "pb-2 pt-0.5" : "mt-2.5"}`}>
      {main === "card" ? <CardNight target={target} bare /> : played.page.questions.some((q) => q.control === "calls") ? <CallsNight target={target} /> : <SheetNight bare seasonId={seasonId} leagueId={played.leagueId} episode={n} out={new Set(played.cast.filter((c) => c.left).map((c) => c.name))} />}
    </span>
  ) : null;
  const people = team ? (
    <Team t={team} g={from} />
  ) : g.coop && counted ? (
    <span className="mt-2.5 block">
      <Hearts left={g.coop.lives} of={g.coop.of} size={28} />
    </span>
  ) : marks && !lastMarks ? (
    marked
  ) : (watcher || !counted) && g.solo !== "public" && all.byPlace.length > 1 ? (
    <Couch gl={all} g={g} counted={counted} watcher={watcher} />
  ) : null;

  // The game's own picture (card-picture.tsx): the closed card's where it says more than the faces, the opened one's first.
  const shot = counted && !over ? cardPicture(played, { closed: true, tall }) : null;
  const inside = counted && !over ? cardPicture(played, { closed: false, tall }) : null;
  const drawn = (x: NonNullable<typeof shot>, cls: string) => (
    <div className={cls}>
      <StepPicture g={played} p={x.p} size={x.size} ep={(k) => epName(show.words, k, "short")} />
    </div>
  );

  // Your moves: an own-pace game's moment first; none once it's over, archived, or somebody else's.
  // Nor of a seat that can't score any more (seat-done.js): nothing it could set would count, and its line says how its season went.
  const mine = !watcher && !over && !now.done;
  const epWhole = (k: number) => epName({ ...show.words, ep: show.words.episode }, k, "short");
  const pace = mine ? paceMove(g, epWhole, { draftHref: paths.showPage(seasonId, "draft"), waiversHref: `${paths.showPage(seasonId, "waivers")}?game=${g.leagueId}` }) : null;
  const at = nowGl.now.locks ? lockTime(Date.parse(nowGl.now.locks)) : null;
  const until = now.ownPace || now.sheet?.late ? "Until you start watching" : at ? `${nowGl.now.state === "due" ? "By" : "Change until"} ${at}` : null;
  const rows = mine ? cardMoves(moves, nowGl.now, { name: (id) => castName(now.cast.find((c) => c.id === id), now), until, pace, own: !!now.ownPace, said: now.sheet?.of === 1 ? (now.sheet.called ?? null) : null, people: show.words.people.toLowerCase(), liked, asked }) : [];

  // The week you sit out: a lineup already in reads as playing.
  const bye = nowGl.design.value === "record" && matchOf(now.matchups, now.you?.playerId ?? null, () => null)?.bye === nowGl.now.ep;
  if (bye) for (const r of rows) if (r.kind === "lineup" && r.set) Object.assign(r, { title: `You sit out ${epName(show.words, nowGl.now.ep, "short")}`, line: "Nothing you need to do", set: false });

  // The last episode, one tap open.
  const picked = nightGl.last.pick ? played.cast.find((c) => c.id === nightGl.last.pick) : null;
  const match = matchOf(played.matchups, played.you?.playerId ?? null, (id) => played.table.find((r) => r.playerId === id)?.name ?? null);
  const sq = played.plays.rows[nightGl.you?.playerId ?? ""]?.find((x) => x.episode === n)?.points ?? null;
  const calls = nightGl.design.value === "calls" ? (played.plays.rows[nightGl.you?.playerId ?? ""]?.find((x) => x.episode === n)?.points ?? 0) : null;
  // Season calls pay at the end: "0 points" a night said nothing.
  const overUnder = counted && !over && !!overUnderOf(g) && all.field.every((p) => p.value === 0);
  const later = overUnder || isSeasonWinner(glanceLead(all, g).fact);
  const night = over || !counted || watcher || later ? null : nightWords(nightGl.last, { alone: isAlone(played) ? { best: bestYet(nightsHere(played)) } : null, kind: nightGl.design.last, match, pick: picked ? castName(picked, played) : null, alive: nightGl.design.goal === "alive", lines: sq == null ? null : sq / (played.linePoints ?? 1), money: nightGl.design.value === "worth", calls, bank: played.page.facts.bank != null });
  const before = !counted && !draft;
  const opens = opensOn(g, { over, before, has: has && counted, draft });
  const ep = epName(show.words, n, "short");
  const best = nightGl.last.best;
  const bold = (t: string) => <b className="font-semibold text-foreground">{t}</b>;
  const startLine = before ? [startsOf(show, stage?.from ? { ...g, from: stage.from } : g), seatsOf(g)].join(" · ") : null;
  const nightRow: ReactNode = over ? (
    bold(g.archived ? "Where it stood" : "The season and final standings")
  ) : watcher ? (
    counted && has ? (
      <>
        {best && !best.all ? `${ep} best: ` : `${ep}: `}
        {best ? bold(best.all ? `everyone ${best.value}` : `${best.also && best.also.length > 1 ? `${best.also.length + 1} people` : [best.name, ...(best.also ?? [])].join(" and ")} ${best.value}`) : homeLine(show, played, n)}
      </>
    ) : (
      startLine
    )
  ) : draft ? (
    opens ? (
      <>
        {bold("Everyone's picks")} · {picksMade(draft)} of {draft.size * draft.seats.length}
      </>
    ) : null
  ) : before ? (
    startLine
  ) : later ? (
    "Points at the finale"
  ) : night ? (
    <>
      {ep}: {night.lead}
      {bold(night.bold)}
      <Moved by={night.moved} />
      {night.rest ? ` · ${night.rest}` : ""}
    </>
  ) : null;

  // Everyone still behind, at their own pace: the end is hidden from them.
  const behind = over ? (g.pace?.others ?? []).filter((o) => o.week !== null).map((o) => o.name) : [];
  // Beside the night: a watcher's way in, or an archived game's way back.
  const end = join ?? (!watcher && g.archived && g.yourRole === "commissioner" && show.couch ? <BringBack g={g} seasonId={seasonId} couchId={show.couch.id} /> : null);
  const moveRows = rows.map((m) => <MoveRow key={m.key} show={show} g={now} gl={nowGl} m={m} />);
  const label = [name, w.chip === "Won" ? "You won" : w.chip, w.fact, team?.label].filter(Boolean).join(". ");
  const href = draft ? `${paths.showPage(seasonId, draft.kind === "blind" ? "blind" : "draft")}?game=${draft.leagueId}` : paths.gamePage(seasonId, g.leagueId);
  return (
    <article
      ref={attach}
      id={`game-${g.leagueId}`}
      data-game-card={g.leagueId}
      data-glance-row={g.leagueId}
      data-game-row={drafting ? "draft" : "standing"}
      data-board-card={drafting ? "draft" : life}
      data-board-open={open ? "open" : "closed"}
      data-pace-finish={over && !watcher ? g.leagueId : undefined}
      data-due={rows.some((r) => r.due) ? "yes" : undefined}
      className={under ? "scroll-mt-28" : "scroll-mt-28 rounded-[4px] bg-card px-3.5 outline-1 -outline-offset-1 outline-border"}
    >
      {/* Opened from its line, what's to do comes before how it stands. */}
      {under && moveRows}
      <NavLink href={href} data-card-open={g.leagueId} data-game-open={g.leagueId} aria-label={label} className={`nd-press block pb-3 ${under ? "empty:hidden" : "pt-3"}`}>
        {!under && <span className="flex items-baseline gap-3">
          <b className="type-row min-w-0 flex-1 font-bold [overflow-wrap:anywhere]" data-launch-name>
            {name}
          </b>
          {w.chip && !overUnder && <PlaceChip form={w.chip} tone={w.won ? "good" : g.archived ? "muted" : "ink"} roll={motion === "play"} />}
          <ChevronRight className="size-4 flex-none self-center text-muted-foreground" aria-hidden />
        </span>}
        {w.fact && !under && (
          <small data-card-goal className="type-small mt-0.5 block text-muted-foreground">
            {overUnder ? picture === undefined ? <OverUnderFact show={show} g={g} watcher={watcher} /> : "Your guess is in" : w.fact}
          </small>
        )}
        {(picture ? faces : !shot || shot.size === "rest") && people}
        {picture ?? (shot && drawn(shot, shot.size === "low" ? "mt-3" : "mt-3.5"))}
      </NavLink>
      {behind.length > 0 && <p className="-mt-1 pb-2.5 text-detail text-muted-foreground">Hidden from {behind.length > 2 ? `${behind.slice(0, -1).join(", ")} and ${behind[behind.length - 1]}` : behind.join(" and ")} until they finish</p>}
      {!under && moveRows}
      {(nightRow || end) && (
        <div className={`flex items-center gap-2.5 border-t border-border ${end ? "min-h-[60px]" : "min-h-[48px]"}`}>
          {opens && nightRow ? (
            <button type="button" data-board-toggle data-card-night aria-expanded={open} onClick={() => setOpen(!open)} className="nd-press flex min-h-[48px] min-w-0 flex-1 items-center gap-2 py-1.5 text-left">
              <span data-card-last className="min-w-0 flex-1 text-detail text-muted-foreground">
                {nightRow}
                {lastMarks && shot?.p.kind !== "cards" && marked}
              </span>
              <ChevronDown className={`size-4 flex-none text-muted-foreground transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden />
            </button>
          ) : (
            <span data-card-last className="min-w-0 flex-1 py-2 text-detail text-muted-foreground">
              {nightRow}
            </span>
          )}
          {end}
        </div>
      )}
      {open && opens && (
        <div data-board-night className="border-t border-border pb-3 pt-3 motion-safe:animate-[nd-fade-in_.2s_ease-out_both]">
          {draft ? (
            <DraftOpen g={g} d={draft} watcher={watcher} />
          ) : before ? (
            <BeforeOpen show={show} g={g} gl={all} stages={stages} watcher={watcher} openDoor={openDoor} />
          ) : over ? (
            <EndOpen show={show} whole={g} wholeGl={all} stages={stages} n={n} watcher={watcher} openDoor={openDoor} />
          ) : (
            <>
              {inside && drawn(inside, "mb-4 px-1")}
              <NightOpen show={show} g={played} gl={nightGl} whole={g} wholeGl={all} stages={stages} n={n} watcher={watcher} openDoor={openDoor} />
            </>
          )}
          {!under && <OpenGame show={show} whole={g} over={over} />}
        </div>
      )}
      {under && (
        <div className="border-t border-border pb-3 pt-3">
          <OpenGame show={show} whole={g} over={over} />
        </div>
      )}
    </article>
  );
}

/** An archived game's way back, for its Commissioner (step 10 part 2b): it scores again; the toast undoes it. */
function BringBack({ g, seasonId, couchId }: { g: GameView; seasonId: string; couchId: string }) {
  const refresh = useAfterReveal();
  const { state, run } = useAction();
  const back = () =>
    run(async () => {
      const r = await gamesApi.unarchive(seasonId, couchId, g.leagueId);
      await refresh();
      toast(`${g.name} is back: it scores again`, {
        undo: async () => {
          await backstage.undo(seasonId, couchId, r.batch);
          await refresh();
        },
      });
    });
  return (
    <button type="button" data-archived={g.leagueId} data-unarchive={g.leagueId} aria-disabled={state !== "idle" || undefined} onClick={() => void back()} className={moveButton(false)}>
      {state === "idle" ? "Bring it back" : "Bringing it back…"}
    </button>
  );
}

/** A couch game's way in on a watcher's card (the mock's "Join from Ep 9"): Join (today's join sheet), Ask, or Asked (a tap takes the
 *  request back); nothing for a game nobody new can join. `from`: the episode a new player starts from, when there's one to say. */
export function JoinChip({ couchId, g, from, onJoin }: { couchId: string; g: JoinGame; from: string | null; onJoin: (g: JoinGame) => void }) {
  const after = useAfterCouch();
  const [busy, setBusy] = useState(false);
  const runner = g.runners[0] ?? "whoever runs it";
  const act = async (fn: () => Promise<unknown>, said: string) => {
    setBusy(true);
    try {
      await fn();
      await after();
      toast(said);
    } catch (e) {
      toast.quiet((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const CHIP = "nd-press inline-flex h-11 flex-none items-center gap-1.5 whitespace-nowrap rounded-[3px] bg-secondary px-3 text-body-small font-bold disabled:opacity-60";
  if (g.you?.playing || g.ended || g.mode === "locked") return null;
  // Down to the finale (JoinGame.lateFrom, lane 1 part 7): no live start can matter, so never "Join from Ep 13". A shared game still
  // takes someone catching up from its start (the sheet offers it); a game of its own teams is too late, so no way in is offered.
  const late = !g.ownPace && g.lateFrom != null && g.underway && g.latest + 1 >= g.lateFrom;
  if (late && !g.shared) return null;
  if (g.mode === "open" || g.you?.letIn)
    return (
      <button type="button" data-card-join={g.leagueId} onClick={() => onJoin(g)} className={CHIP}>
        {from && !late ? `Join from ${from}` : "Join"}
      </button>
    );
  if (g.you?.asked)
    return (
      <button type="button" data-asked disabled={busy} aria-label={`Asked ${runner}. Tap to take the request back`} onClick={() => act(() => couches.withdraw(couchId, g.leagueId), "Request taken back")} className={`${CHIP} text-muted-foreground`}>
        <Check className="size-4 text-good" strokeWidth={3} aria-hidden />
        Asked
      </button>
    );
  return (
    <button type="button" data-ask-button disabled={busy} onClick={() => act(() => couches.ask(couchId, g.leagueId), `Request sent to ${runner}`)} className={CHIP}>
      Ask to join
    </button>
  );
}
