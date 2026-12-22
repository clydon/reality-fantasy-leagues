"use client";

import { Fragment, useState, type ReactNode } from "react";
import { Check, ChevronDown, ChevronRight } from "lucide-react";
import { Hearts } from "../ui/hearts";
import { epName } from "@/lib/game/show-words";
import { firstName, glanceOf, num, playsOf, rec, recordWords, type GlanceM, type GPerson } from "@/lib/game/glance";
import type { GameView } from "@/lib/game/game-view";
import { amountOf, cardWords, finaleTimesOf, glanceHow, glanceLead, glanceLife, isSeasonWinner, leadOf, matchOf, ordinal, placeWords, togetherWords, type LeadIn } from "@/lib/game/modules";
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
import { benchWords, cardMoves, finishFact, lineMarks, nightWords, paceMove, teamFaces, totalAndGap, type CardMove } from "./card-words";
import type { Door } from "./game-sheets";
import { EpisodeGames } from "./game-week";
import { NightPlays } from "./league-page";
import { championsOf, HowTheyWon, SeasonBest, YourSeason } from "./league-moments";
import { castName, openMoves } from "./moves";
import { openEditor } from "./moves-list";
import { runSteps, startRun } from "./moves-run-store";
import { useOnce } from "./night-once";
import { TeamSheet } from "./pace-plate";
import { Face, moveButton } from "./parts";
import { PersonTile } from "./people-look";
import { SheetNight } from "./questions";
import { bestLineup, slotsOf } from "./season-story";
import { waitingWords } from "./waiting-words";
import type { YourMove } from "./your-move";

// The Games tab's one card a game (docs/PLAN-tonight-a2.md part 3; docs/design-round/tonight-a2/games-shape.md; the lab's approved frames:
// src/new/dev/tonight-lab/a2-games.tsx): its name with your place, your total and the one gap in words, your team as faces with whole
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
  const together = togetherWords({ how, coop: g.coop, teams: g.teams?.set ? gl.byPlace.map((p) => ({ name: p.name, place: p.place, side: sideOf(p.playerId), you: p.you })) : null });
  if (together) return together;
  const pool = g.table.some((r) => r.lives !== undefined) ? poolSeatsOf(g) : null;
  const me = pool?.find((x) => x.you);
  if (pool && me) {
    if (alone) return cap(lastedWords(me, Math.max(g.through, me.lasted)));
    const w = howWonWords(pool, true);
    return won ? (w?.line ?? "Last one standing") : finishWords(me, pool, w?.winners ?? []);
  }
  const part = (n: number, did: string) => `${num(n)} ${(n === 1 ? show.words.episode : show.words.episodes).toLowerCase()} ${did}`;
  const v = gl.design.value;
  // The number it's ranked by, in its own measure; a race says it as points.
  const say = v === "streak" ? (n: number) => part(n, "survived") : v === "weeks" ? (n: number) => part(n, "won") : byTotal || v === "worth" || v === "total" ? (n: number) => amountOf(n, unit) : null;
  if (you && say) {
    const line = finishFact(gl.byPlace.map((p) => ({ name: p.name, you: p.you, bot: p.bot, place: p.place, total: p.value })), say, how);
    const best = alone && g.gameType === "active-roster" && g.you ? bestLineup(g.you, slotsOf(g)) : null;
    return best ? `${line} · ${best.pct}% of your best lineup` : line;
  }
  // Head to head: the season's record, and the final where there was one.
  const mine = v === "record" && you ? recordWords(you.record) : null;
  const final = won && !!(g.matchups?.playoffs as { champion?: string | null } | null | undefined)?.champion;
  return [mine, final ? "won the final" : won && mine ? null : said].filter(Boolean).join(" · ");
}

/** The line under a card's name, and its chip (games-shape.md, 1 and "Every state, one card"). */
function lineOf(show: ShowData, g: GameView, gl: GlanceM, o: { watcher: boolean; drafting: boolean; stage: GameView | null }): { chip: string | null; won: boolean; fact: string } {
  const life = glanceLife(gl, g, episodesOf(show));
  const alone = g.table.length === 1;
  const none = (fact: string) => ({ chip: null, won: false, fact });
  const seats = `${g.players} ${g.players === 1 ? "player" : "players"}`;
  if (o.drafting) return none(seats);
  // Waiting for a phase of the season ("Merged"), by name.
  if (life.life === "before") return none(`Starts ${g.from ? epName(show.words, g.from, "short") : g.phase ? `when ${g.phase} starts` : "soon"} · ${seats}`);
  const over = life.life === "end" || life.life === "archived";
  const lead = glanceLead(gl, g);
  if (o.watcher && over) return none(g.coop ? (togetherWords({ coop: g.coop }) ?? life.line) : life.line);
  if (o.watcher) return none(gl.design.value === "total" && gl.field.every((p) => p.value === 0) ? "Nobody's scored yet" : lead.watcher);
  const you = gl.you;
  const kind = leadOf(g.page);
  const unit: LeadIn["unit"] = g.page.facts.bank != null ? "bank" : (UNIT[gl.design.value] ?? "points");
  const byTotal = !!you && !OWN_MEASURE.has(kind) && !isSeasonWinner(lead.fact);
  if (over) {
    if (g.archived && !g.over) return none("Archived · scores stopped");
    const won = !g.coop && !alone && you?.place === 1;
    const chip = g.coop || alone || !you ? null : won ? "Won" : `Finished ${placeWords(you.place, you.tied).replace(/^T/, "t")}`;
    const fact = finishOf(show, g, gl, won, cardWords(lead, life, you).fact, unit, byTotal);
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
  const w = cardWords({ ...lead, fact: own() }, life, you, finaleTimesOf(g.page.facts));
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
const valueOf = (gl: GlanceM, p: GPerson) => (gl.design.value === "record" ? rec(p.record) : gl.design.value === "weeks" ? `${num(p.value)} won` : gl.design.value === "worth" ? `$${num(p.value)}` : num(p.value));

/** The couch on a watcher's card, and who's in a game that hasn't started: their faces and names, each at their total once it counts. */
function Couch({ gl, g, counted, watcher }: { gl: GlanceM; g: GameView; counted: boolean; watcher: boolean }) {
  const all = gl.byPlace;
  const shown = all.length <= 6 ? all : all.slice(0, 5);
  const of = g.page.facts.lives ?? null;
  const under = (p: GPerson) => {
    if (!counted) return undefined;
    if (p.out) return <small className="type-num text-detail text-muted-foreground">Out</small>;
    if (gl.design.goal === "alive" && of) return <Hearts left={Math.max(0, p.lives ?? 0)} of={of} size={10} />;
    return <small className="type-num text-detail text-muted-foreground">{valueOf(gl, p)}</small>;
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
      const kind = m.kind === "waivers" ? "pickup" : m.kind === "pick" || m.kind === "lineup" ? m.kind : null;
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
      {"sheet" in m.go && g.pace?.team && <TeamSheet g={g} open={team} onOpenChange={setTeam} names={show.words.names} />}
    </div>
  );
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

/**
 * One game, one card (games-shape.md). `moves`: every move the game asks of you (your-move.ts movesOf; a game in stages, the stage being
 * played's); `draft`: its draft while it isn't done. `watcher`: a couch game you don't play: nobody ringed, who leads, everyone at
 * their total, and `join` (its way in) beside the night. `startOpen`: a link asked for this game's episode. `among`: the read its
 * stages are in, where it isn't yours (the couch's).
 */
export function GameCard({ show, g, name, moves = [], draft = null, watcher = false, join = null, open: openDoor, startOpen = false, among = null }: { show: ShowData; g: GameView; name: string; moves?: YourMove[]; draft?: DraftGame | null; watcher?: boolean; join?: ReactNode; open: Opener; startOpen?: boolean; among?: GameView[] | null }) {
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
  const marks = !watcher && counted && !over && has && !g.coop && !!nightGl.you && (main === "ballot" || main === "card");
  const people = team ? (
    <Team t={team} g={from} />
  ) : g.coop && counted ? (
    <span className="mt-2.5 block">
      <Hearts left={g.coop.lives} of={g.coop.of} size={28} />
    </span>
  ) : marks ? (
    <span aria-hidden className="mt-2.5 block">
      {main === "card" ? <CardNight target={{ seasonId, couchId: show.couch?.id ?? null, episode: n, label: g.name, solo: !show.couch?.id }} /> : <SheetNight seasonId={seasonId} leagueId={played.leagueId} episode={n} out={new Set(played.cast.filter((c) => c.left).map((c) => c.name))} />}
    </span>
  ) : (watcher || !counted) && g.solo !== "public" && all.byPlace.length > 1 ? (
    <Couch gl={all} g={g} counted={counted} watcher={watcher} />
  ) : null;

  // Your moves: an own-pace game's moment first; none once it's over, archived, or somebody else's.
  // Nor of a seat that can't score any more (seat-done.js): nothing it could set would count, and its line says how its season went.
  const mine = !watcher && !over && !now.done;
  const epWhole = (k: number) => epName({ ...show.words, ep: show.words.episode }, k, "short");
  const pace = mine ? paceMove(g, epWhole, { draftHref: paths.showPage(seasonId, "draft"), waiversHref: `${paths.showPage(seasonId, "waivers")}?game=${g.leagueId}` }) : null;
  const at = nowGl.now.locks ? lockTime(Date.parse(nowGl.now.locks)) : null;
  const until = now.ownPace ? "Until you start watching" : at ? `${nowGl.now.state === "due" ? "Locks" : "Change until"} ${at}` : null;
  const rows = mine ? cardMoves(moves, nowGl.now, { name: (id) => castName(now.cast.find((c) => c.id === id), now), until, pace, own: !!now.ownPace, said: now.sheet?.of === 1 ? (now.sheet.called ?? null) : null }) : [];

  // The last episode, one tap open.
  const picked = nightGl.last.pick ? played.cast.find((c) => c.id === nightGl.last.pick) : null;
  const match = matchOf(played.matchups, played.you?.playerId ?? null, (id) => played.table.find((r) => r.playerId === id)?.name ?? null);
  const sq = played.plays.rows[nightGl.you?.playerId ?? ""]?.find((x) => x.episode === n)?.points ?? null;
  const night = over || !counted || watcher ? null : nightWords(nightGl.last, { kind: nightGl.design.last, match, pick: picked ? castName(picked, played) : null, alive: nightGl.design.goal === "alive", lines: (played.linePoints ?? 1) === 1 ? sq : null, money: nightGl.design.value === "worth" });
  const opens = (has || over) && g.table.length > 1 && g.solo !== "public";
  const ep = epName(show.words, n, "short");
  const best = nightGl.last.best;
  const bold = (t: string) => <b className="font-semibold text-foreground">{t}</b>;
  const nightRow: ReactNode = over ? (
    bold(g.archived ? "Where it stood" : "The season and final standings")
  ) : watcher ? (
    counted && has ? (
      <>
        {best ? `${ep} best: ` : `${ep}: `}
        {best ? bold(`${best.name} ${best.value}`) : "everyone's night"}
      </>
    ) : null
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
      className="scroll-mt-28 rounded-[4px] bg-card px-3.5 outline-1 -outline-offset-1 outline-border"
    >
      <NavLink href={href} data-card-open={g.leagueId} data-game-open={g.leagueId} aria-label={label} className="nd-press block pb-3 pt-3">
        <span className="flex items-baseline gap-3">
          <b className="type-row min-w-0 flex-1 font-bold [overflow-wrap:anywhere]" data-launch-name>
            {name}
          </b>
          {w.chip && <PlaceChip form={w.chip} tone={w.won ? "good" : g.archived ? "muted" : "ink"} roll={motion === "play"} />}
          <ChevronRight className="size-4 flex-none self-center text-muted-foreground" aria-hidden />
        </span>
        {w.fact && (
          <small data-card-goal className="type-small mt-0.5 block text-muted-foreground">
            {w.fact}
          </small>
        )}
        {people}
      </NavLink>
      {behind.length > 0 && <p className="-mt-1 pb-2.5 text-detail text-muted-foreground">Hidden from {behind.length > 2 ? `${behind.slice(0, -1).join(", ")} and ${behind[behind.length - 1]}` : behind.join(" and ")} until they finish</p>}
      {rows.map((m) => (
        <MoveRow key={m.key} show={show} g={now} gl={nowGl} m={m} />
      ))}
      {(nightRow || end) && (
        <div className={`flex items-center gap-2.5 border-t border-border ${end ? "min-h-[60px]" : "min-h-[48px]"}`}>
          {opens && nightRow ? (
            <button type="button" data-board-toggle data-card-night aria-expanded={open} onClick={() => setOpen(!open)} className="nd-press flex min-h-[48px] min-w-0 flex-1 items-center gap-2 py-1.5 text-left">
              <span data-card-last className="min-w-0 flex-1 text-detail text-muted-foreground">
                {nightRow}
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
      {open && opens && <NightOpen show={show} g={played} gl={nightGl} whole={g} wholeGl={all} n={n} over={over} has={has} watcher={watcher} openDoor={openDoor} />}
    </article>
  );
}

/** The card opened in place: over, how it was won, the season on a line, its bests and the final standings; else who's set for the next
 *  episode, the standings and everyone's plays that night; then the way into the game. */
function NightOpen({ show, g, gl, whole, wholeGl, n, over, has, watcher, openDoor }: { show: ShowData; g: GameView; gl: GlanceM; whole: GameView; wholeGl: GlanceM; n: number; over: boolean; has: boolean; watcher: boolean; openDoor: Opener }) {
  const set = !watcher && !over && g.progress && g.progress.episode > n && g.progress.of > 1 ? g.progress : null;
  const champs = over ? championsOf(whole, wholeGl).list : [];
  const bench = watcher || over || !has ? null : benchWords(playsOf(gl, g, n).find((r) => r.person.you), (id) => castName(g.cast.find((c) => c.id === id), g));
  const who = wholeGl.you ?? champs[0] ?? null;
  return (
    <div data-board-night className="border-t border-border pb-3 pt-3 motion-safe:animate-[nd-fade-in_.2s_ease-out_both]">
      {over && wholeGl.field.length > 1 && (
        <div data-board-season className="mb-4 grid gap-4">
          <div className="-mx-1 -mt-2.5">
            <HowTheyWon show={show} wg={whole} gl={wholeGl} />
          </div>
          {who && <YourSeason show={show} wg={whole} gl={wholeGl} who={who} inCard />}
          <SeasonBest show={show} wg={whole} gl={wholeGl} champ={champs[0] ?? null} inCard />
        </div>
      )}
      {set && <WhoSet show={show} p={set} you={gl.you?.playerId ?? null} />}
      <BoardStandings show={show} g={over ? whole : g} gl={over ? wholeGl : gl} n={n} over={over} openDoor={openDoor} watcher={watcher} />
      {has && !over && (
        <>
          {gl.design.compare === "pair" && g.plays.kind === "result" ? (
            // (It names itself: "That episode's games".)
            <div className="mt-4">
              <EpisodeGames g={g} episode={n} unit={show.words.episode.toLowerCase()} onOpen={(pid) => openDoor({ kind: "matchup", playerId: pid, episode: n, game: g.leagueId })} />
            </div>
          ) : (
            <>
              <h3 className="mb-1 mt-4 type-label text-muted-foreground">{epName(show.words, n, "long")}</h3>
              <NightPlays show={show} wg={g} gl={gl} ep={n} compact drill={{ open: (d) => openDoor({ ...d, game: g.leagueId }) }} />
              {bench && <p className="mt-2 text-detail text-muted-foreground">{bench}</p>}
            </>
          )}
        </>
      )}
      <NavLink href={paths.gamePage(show.header?.seasonId ?? "", whole.leagueId)} data-board-open-game={whole.leagueId} className="nd-press mt-3 flex min-h-11 items-center justify-between rounded-[3px] bg-secondary px-3.5 text-row font-bold">
        {over && !whole.archived ? "See the final" : `Open ${whole.name}`}
        <ChevronRight className="size-4" aria-hidden />
      </NavLink>
    </div>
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

/** Who's set for the next episode (BACKLOG 573 (1)): each seat's face, ticked once their lineup or pick is in, and the count. */
function WhoSet({ show, p, you }: { show: ShowData; p: NonNullable<GameView["progress"]>; you: string | null }) {
  const nameOf = (x: { playerId: string; name: string }) => (x.playerId === you ? "You" : firstName(x.name));
  const people = [...p.people].sort((a, b) => Number(b.done) - Number(a.done));
  const noun = p.label === "picked" ? "picked" : "set";
  return (
    <section data-board-set={`${p.done}/${p.of}`} className="mb-4">
      <h3 className="mb-1.5 type-label text-muted-foreground">
        {epName(show.words, p.episode, "short")}: {p.done} of {p.of} {noun}
      </h3>
      <ul className="flex flex-wrap gap-x-3 gap-y-2" aria-label={people.map((x) => `${nameOf(x)} ${x.done ? noun : `not ${noun} yet`}`).join(", ")}>
        {people.map((x) => (
          <li key={x.playerId} aria-hidden className={`flex items-center gap-1.5 ${x.done ? "" : "opacity-55"}`}>
            <span className="relative flex-none">
              <PersonTile id={x.userId ?? x.playerId} name={x.name} size={28} you={x.playerId === you} />
              {x.done && (
                <i className="absolute -bottom-1 -right-1 grid size-4 place-items-center rounded-full bg-good text-background ring-2 ring-card">
                  <Check className="size-2.5" strokeWidth={4} />
                </i>
              )}
            </span>
            <span className="text-detail font-semibold">{nameOf(x)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The opened card's standings after the episode: you, the leader and your neighbours (up to six; "All 8" past that), each 44px and a
 *  door to that person's sheet at the episode. A pool's run in place of a total, head to head the record. A cut to come or the playoffs
 *  is a line between the rows it falls between (card-words.ts lineMarks); a race's finish is said on the heading. */
function BoardStandings({ show, g, gl, n, over, openDoor, watcher }: { show: ShowData; g: GameView; gl: GlanceM; n: number; over: boolean; openDoor: Opener; watcher: boolean }) {
  const all = gl.byPlace;
  const mine = all.findIndex((p) => p.you);
  const keep = new Set<number>([0, mine - 1, mine, mine + 1].filter((i) => i >= 0 && i < all.length));
  for (let i = 0; keep.size < Math.min(6, all.length) && i < all.length; i++) keep.add(i);
  const rows = all.length <= 6 ? all : all.filter((_, i) => keep.has(i));
  const streak = gl.design.value === "streak";
  const marks = over ? [] : lineMarks(all.map((p) => p.playerId), rows.map((p) => p.playerId), gl.lines);
  const finish = over ? null : (gl.lines.find((l) => l.kind === "finish")?.label ?? null);
  return (
    <section data-board-standings>
      <h3 className="mb-1 type-label text-muted-foreground">{over ? "Final standings" : `Standings after ${epName(show.words, n, "long")}`}{finish ? ` · ${finish}` : ""}</h3>
      {rows.map((p) => {
        const me = p.you && !watcher;
        const mark = marks.find((m) => m.under === p.playerId);
        return (
          <Fragment key={p.playerId}>
          <button
            type="button"
            data-board-standing={me ? "you" : p.first}
            onClick={() => openDoor({ kind: "person", playerId: p.playerId, episode: n, game: g.leagueId })}
            className={`nd-press grid min-h-11 w-full grid-cols-[34px_24px_minmax(0,1fr)_auto_52px] items-center gap-2 px-1 text-left ${me ? "chosen rounded-[2px]" : ""}`}
          >
            <span className={`type-num text-num-row ${me ? "text-foreground" : "text-muted-foreground"}`}>{ordinal(p.place)}</span>
            <PersonTile id={p.userId ?? p.playerId} name={p.name} size={24} you={me} bot={p.bot} />
            <span className={`truncate text-row ${me ? "font-extrabold" : ""}`}>{me ? "You" : p.first}</span>
            <span className={`type-num text-right text-num-row ${(p.week ?? 0) > 0 && !streak ? "text-good" : "text-muted-foreground"}`}>{over || streak || p.week == null ? "" : p.week > 0 ? `+${num(p.week)}` : num(p.week)}</span>
            <span className="text-right">
              <b className="type-num text-num-row">{gl.design.value === "record" ? rec(p.record) : num(p.value)}</b>
              {streak && <small className="ml-1 text-badge text-muted-foreground">in a row</small>}
            </span>
          </button>
          {mark && (
            <p data-board-line={mark.kind} className={`flex items-center gap-2 py-0.5 text-badge font-bold before:h-px before:flex-1 after:h-px after:flex-1 ${mark.kind === "cut" ? "text-live before:bg-live after:bg-live" : "text-muted-foreground before:bg-edge after:bg-edge"}`}>{mark.label}</p>
          )}
          </Fragment>
        );
      })}
      {all.length > rows.length && (
        <button type="button" data-board-all onClick={() => openDoor({ kind: "table", game: g.leagueId })} className="nd-press flex min-h-11 w-full items-center justify-between px-1 text-body-small font-semibold text-muted-foreground">
          All {all.length}
          <ChevronRight className="size-4" aria-hidden />
        </button>
      )}
    </section>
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
