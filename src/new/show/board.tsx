"use client";

import { useLayoutEffect, useRef, useState, type JSX, type ReactNode } from "react";
import { Check, ChevronDown, ChevronRight } from "lucide-react";
import { Hearts } from "../ui/hearts";
import { epName } from "@/lib/game/show-words";
import { boardState, firstName, glanceOf, lineAt, num, playsOf, railLayout, rec, type GlanceM, type GPerson } from "@/lib/game/glance";
import type { GameView } from "@/lib/game/game-view";
import { cardWords, chipAndFact, finaleTimesOf, glanceLead, glanceLife, ordinal, placeWords, type LifeState } from "@/lib/game/modules";
import { lockTime } from "../clock";
import { couches, useAfterCouch, type JoinGame } from "../data";
import { toast } from "../ui/toast";
import { NavLink, useNav } from "../nav";
import { paths } from "../routes";
import { episodesOf, type ShowData } from "../screens/show-space";
import { PlaceChip } from "../ui/place-chip";
import type { Door } from "./game-sheets";
import { EpisodeGames } from "./game-week";
import { NightPlays } from "./league-page";
import { championsOf, SeasonBest, YourSeason } from "./league-moments";
import { openEditor } from "./moves-list";
import { useOnce } from "./night-once";
import { Face } from "./parts";
import { PersonTile } from "./people-look";
import { startRun } from "./moves-run-store";
import { SheetNight } from "./questions";
import { CardNight } from "./bingo";

// Every game's glance at two more distances (docs/design-round/game-glance.md, "Three distances"): Tonight's card a game (the game-type
// plan's lane 1, docs/design-round/l1-views-shape.md §1: its name with your place, the fact, your people; opening in place to the
// standings, the episode's plays and the way into the game) and the Games tab's card (everyone's face at their value, where you stand in
// the lead's words, the last episode in a line, this episode's move as a chip that opens its editor). Both read glance.ts and the
// composer (modules.ts); the page (league-page.tsx) is the third distance. Motion: after a reveal the place's numeral rolls in once;
// reduced motion shows it as it ends.

type Opener = (d: Door) => void;

// ---------- Tonight's board ----------

export interface BoardGame {
  /** The game whose night it is (a game in stages: the stage that played), and the game it belongs to. */
  g: GameView;
  parent: GameView | null;
  name: string;
}

/** Tonight's games (l1-views-shape.md §1): a card a game, nine before "N more". `n`: the last episode you've seen. `watcher`: the
 *  couch's games for someone who plays none: no place of yours, the watcher's line, everyone's night. */
export function GameBoard({ show, games, n, open, watcher = false, join }: { show: ShowData; games: BoardGame[]; n: number; open: Opener; watcher?: boolean; join?: (leagueId: string) => ReactNode }) {
  const [all, setAll] = useState(false);
  const [opened, setOpened] = useState<string | null>(null);
  const shown = all || games.length <= 9 ? games : games.slice(0, 9);
  const rest = all || games.length <= 9 ? [] : games.slice(9);
  return (
    <div data-game-board className="flex flex-col border-t border-border">
      {shown.map((x) => {
        const id = (x.parent ?? x.g).leagueId;
        return <BoardCard key={id} show={show} x={x} n={n} watcher={watcher} join={join?.(id) ?? null} open={opened === id} onToggle={() => setOpened((o) => (o === id ? null : id))} openDoor={open} />;
      })}
      {rest.length > 0 && (
        <button type="button" data-board-more={rest.length} onClick={() => setAll(true)} className="nd-press flex min-h-14 w-full items-center gap-2.5 border-b border-border py-2 text-left">
          <span className="min-w-0 flex-1 text-row font-semibold text-muted-foreground">
            {rest.length} more · {rest.map((r) => r.name).join(", ")}
          </span>
          <ChevronDown className="size-4 flex-none text-muted-foreground" aria-hidden />
        </button>
      )}
    </div>
  );
}

/** One of the people line's chips (l1-views-shape.md, "The people line"): a 28px face, the first name, a second line. A bench chip dims
 *  after its hairline; an out one stays in place, greyed under the panel's scrim. */
function Who({ face, name, second, bench = false, out = false }: { face: ReactNode; name: string; second: ReactNode; bench?: boolean; out?: boolean }) {
  return (
    <span className={`flex h-11 flex-none items-center gap-1.5 ${bench ? "text-muted-foreground" : ""}`}>
      {/* A bench chip dims its face only; its words stay readable (the detector, lane 3 part 5: 3.1:1 under the wrapper's fade). */}
      <span className={`relative flex-none ${out ? "grayscale" : ""} ${bench ? "opacity-55" : ""}`}>
        {face}
        {out && <i aria-hidden className="absolute inset-0 rounded-[2px] bg-card/55" />}
      </span>
      <span className="flex min-w-0 flex-col leading-tight">
        <b className="block max-w-[48px] truncate text-[12.5px] font-semibold">{name}</b>
        <span className="block text-[12px]">{second}</span>
      </span>
    </span>
  );
}

/** A castaway's 28px face, its group's colour along its foot. */
function CastChipFace({ c }: { c: GameView["cast"][number] | undefined }) {
  return (
    <span className="relative block size-7 overflow-hidden rounded-[2px]">
      <Face src={c?.photo ?? null} name={c?.name} className="size-7 rounded-[2px] text-[12px]" />
      {c?.tribe && <i aria-hidden className="absolute inset-x-0 bottom-0 h-[3px]" style={{ background: c.tribe.colour }} />}
    </span>
  );
}

/** Two or more castaways' faces overlapping, as one chip's face (fresh picks: a night's two). */
function PairFaces({ cs }: { cs: (GameView["cast"][number] | undefined)[] }) {
  return (
    <span className="flex -space-x-2.5">
      {cs.map((c, i) => (
        <span key={c?.id ?? i} className="rounded-[3px] ring-2 ring-background">
          <CastChipFace c={c} />
        </span>
      ))}
    </span>
  );
}

const pts = (v: number) => <b className={`type-num text-detail ${v > 0 ? "" : "text-muted-foreground"}`}>{v > 0 ? `+${num(v)}` : v < 0 ? `−${num(-v)}` : "0"}</b>;

/** A pool's next pick as a people-line chip (l4-shape.md A2): set, the castaway's face with "Your pick"; due, an empty square on
 *  Raised (no dashes, no "?") with what the game asks and when it locks. Null when picks are closed with none (nothing to do). */
function nextPick(g: GameView, gl: GlanceM, castOf: (id: string) => GameView["cast"][number] | undefined): { chip: { key: string; node: JSX.Element }; label: string } | null {
  const P = g.pick!;
  const chosen = P.picks.length ? P.picks : P.pick ? [P.pick] : [];
  // Two or more set (fresh picks, lane 4 A21): their faces as one pair, "Your picks".
  if (chosen.length > 1) {
    const cs = chosen.map(castOf);
    return { chip: { key: "next", node: <Who face={<PairFaces cs={cs} />} name={cs.map((c) => firstName(c?.name)).join(", ")} second={<b className="text-badge font-bold uppercase tracking-[0.04em] text-foreground">Your picks</b>} /> }, label: `Your picks: ${cs.map((c) => firstName(c?.name)).join(" and ")}` };
  }
  if (chosen.length) {
    const c = castOf(chosen[0]);
    return { chip: { key: "next", node: <Who face={<CastChipFace c={c} />} name={firstName(c?.name)} second={<b className="text-badge font-bold uppercase tracking-[0.04em] text-foreground">Your pick</b>} /> }, label: gl.now.title };
  }
  if (gl.now.state !== "due") return null;
  const when = gl.now.locks ? `locks ${lockTime(Date.parse(gl.now.locks))}` : "";
  return {
    chip: {
      key: "next",
      node: (
        <span data-board-next-pick className="flex h-11 min-w-0 items-center gap-1.5">
          <i aria-hidden className="size-7 flex-none rounded-[2px] bg-secondary" />
          <span className="flex min-w-0 flex-col leading-tight">
            <b className="block truncate text-detail font-semibold text-foreground">{gl.now.title}</b>
            {when && <span className="block truncate text-detail text-muted-foreground">{when}</span>}
          </span>
        </span>
      ),
    },
    label: [gl.now.title, when].filter(Boolean).join(" · "),
  };
}

/** The card's people line, in its own words for the screen reader (the chips are hidden: the label says them). */
function peopleOf(show: ShowData, g: GameView, gl: GlanceM, n: number, life: LifeState, watcher: boolean): { chips: { key: string; node: ReactNode }[]; bench: { key: string; node: ReactNode }[]; label: string } {
  const castOf = (id: string) => g.cast.find((c) => c.id === id);
  const person = (p: GPerson, second: ReactNode) => ({ key: p.playerId, node: <Who face={<PersonTile id={p.userId ?? p.playerId} name={p.name} size={28} you={p.you && !watcher} bot={p.bot} />} name={p.you && !watcher ? "You" : p.first} second={second} /> });
  // Before the start and in the draft: who's in, faces and names, no numbers.
  if (life === "before") return { chips: gl.byPlace.map((p) => person(p, "")), bench: [], label: `Playing: ${gl.byPlace.map((p) => (p.you ? "you" : p.first)).join(", ")}` };
  if (life === "draft") return { chips: [], bench: [], label: "" };
  // Over: the podium, ties side by side.
  if (life === "end" || life === "archived") {
    const top = gl.byPlace.filter((p) => p.place <= 3);
    return { chips: top.map((p) => person(p, <b className="type-num text-detail">{ordinal(p.place)}</b>)), bench: [], label: top.map((p) => `${p.you ? "You" : p.first} ${ordinal(p.place)}`).join(", ") };
  }
  // Watching: everyone's night, best first, nobody ringed.
  if (watcher) {
    // A pool on lives: each one's hearts in place order, never the run (lane 4 part 5's check: "5 5 5 3" under "3 lives" read as
    // neither lives nor points).
    const livesOf = g.page.facts.lives ?? null;
    if (gl.design.goal === "alive" && livesOf) {
      const by = [...gl.field].sort((a, b) => a.place - b.place);
      const lifeWord = (k: number) => `${k} ${k === 1 ? "life" : "lives"}`;
      return { chips: by.map((p) => person(p, p.out ? <b className="type-num text-detail text-muted-foreground">Out</b> : <Hearts left={Math.max(0, p.lives ?? 0)} of={livesOf} size={10} />)), bench: [], label: by.map((p) => `${p.first} ${p.out ? "out" : lifeWord(p.lives ?? 0)}`).join(", ") };
    }
    // A pool's run is a count, never "+5": each one's run, the longest first.
    if (gl.design.value === "streak") {
      const runs = [...gl.field].sort((a, b) => b.value - a.value);
      return { chips: runs.map((p) => person(p, <b className={`type-num text-detail ${p.out ? "text-muted-foreground" : ""}`}>{p.out ? "Out" : num(p.value)}</b>)), bench: [], label: runs.map((p) => `${p.first} ${p.out ? "out" : `${num(p.value)} in a row`}`).join(", ") };
    }
    const night = [...gl.field].sort((a, b) => (b.week ?? 0) - (a.week ?? 0));
    return { chips: night.map((p) => person(p, pts(p.week ?? 0))), bench: [], label: night.map((p) => `${p.first} ${num(p.week ?? 0)}`).join(", ") };
  }
  // Co-op (lane 4, A27): your answer for the next episode as the card's one chip ("Your answer"), else the question while it's due (the
  // pool's empty square, A2); the couch's lives are the fact above.
  if (g.coop && g.sheet && g.sheet.of === 1) {
    const said = g.sheet.called ? g.cast.find((c) => c.name === g.sheet!.called) : undefined;
    if (said) return { chips: [{ key: "answer", node: <Who face={<CastChipFace c={said} />} name={firstName(said.name)} second={<b className="text-badge font-bold uppercase tracking-[0.04em] text-foreground">Your answer</b>} /> }], bench: [], label: `Your answer: ${said.name}` };
    if (gl.now.state === "due") {
      const when = gl.now.locks ? `locks ${lockTime(Date.parse(gl.now.locks))}` : "";
      const ask = g.sheet.ask ?? gl.now.title;
      return {
        chips: [
          {
            key: "answer",
            node: (
              <span data-board-next-pick className="flex h-11 min-w-0 items-center gap-1.5">
                <i aria-hidden className="size-7 flex-none rounded-[2px] bg-secondary" />
                <span className="flex min-w-0 flex-col leading-tight">
                  <b className="block truncate text-detail font-semibold text-foreground">{ask}</b>
                  {when && <span className="block truncate text-detail text-muted-foreground">{when}</span>}
                </span>
              </span>
            ),
          },
        ],
        bench: [],
        label: [ask, when].filter(Boolean).join(" · "),
      };
    }
  }
  // Lane 5 (C36): a game of questions or of bingo cards says its episode by its own picture (the sheet's marks, the bets, the calls; the
  // card's mini), read as its page reads it.
  const seasonId = show.header?.seasonId ?? "";
  if (gl.you && !g.coop && seasonId && (g.page.main === "ballot" || g.page.main === "card")) {
    const out = new Set(g.cast.filter((c) => c.left).map((c) => c.name));
    const node = g.page.main === "card" ? <CardNight target={{ seasonId, couchId: show.couch?.id ?? null, episode: n, label: g.name, solo: !show.couch?.id }} /> : <SheetNight seasonId={seasonId} leagueId={g.leagueId} episode={n} out={out} />;
    return { chips: [{ key: "night", node }], bench: [], label: `Your ${epName(show.words, n, "short")}` };
  }
  const me = playsOf(gl, g, n).find((r) => r.person.you);
  const you = gl.you;
  if (!me || !you) return { chips: [], bench: [], label: "" };
  // A pool's pick, a lineup's starters: what each did that episode.
  if (me.plays.length) {
    const pool = gl.design.value === "streak" || gl.design.last === "night";
    // Fresh picks (lane 4, A21) with the next pick open or set: last night as one pair with its points ("Ep 5 · +4"), then the next
    // pick (the pool's shape, A2), so the move shows beside what the last one scored.
    const fresh = !pool && gl.main === "picks" && me.plays.length > 1 && g.pick && g.pick.episode > n ? nextPick(g, gl, castOf) : null;
    if (fresh) {
      const cs = me.plays.map((x) => castOf(x.id));
      const sum = me.plays.reduce((t, x) => t + x.pts, 0);
      const pair = { key: "last", node: <Who face={<PairFaces cs={cs} />} name={epName(show.words, n, "short")} second={pts(sum)} /> };
      return { chips: [pair, fresh.chip], bench: [], label: `Your ${epName(show.words, n, "short")} picks: ${me.plays.map((x) => `${firstName(castOf(x.id)?.name)} ${num(x.pts)}`).join(", ")}. ${fresh.label}` };
    }
    const pick = (id: string) => you.picks.find((k) => k.episode === n && k.castawayId === id);
    const chips = me.plays.map((x) => {
      const c = castOf(x.id);
      const home = pool && pick(x.id)?.correct === false;
      // A decided night's pick says its result (l4-shape.md A2: "Ori · stayed"), never "Your pick"; still to be decided, "Your pick".
      const decided = pool ? pick(x.id)?.correct : null;
      const second = pool ? (home ? <b className="text-live">Went home</b> : decided ? <b className="text-good">Stayed</b> : <b className="text-badge font-bold uppercase tracking-[0.04em]">Your pick</b>) : pts(x.pts);
      return { key: x.id, node: <Who face={<CastChipFace c={c} />} name={firstName(c?.name)} second={second} out={!!c?.left && (c.out ?? 99) <= n} /> };
    });
    // The bench only when someone on it outscored a starter (it tells you something then).
    const low = Math.min(...me.plays.map((x) => x.pts));
    const better = me.bench.filter((b) => b.pts > 0 && b.pts > low).sort((a, b) => b.pts - a.pts);
    const bench = better.map((b) => {
      const c = castOf(b.id);
      return { key: b.id, node: <Who bench face={<CastChipFace c={c} />} name={firstName(c?.name)} second={<span className="type-num text-detail text-muted-foreground">+{num(b.pts)} bench</span>} /> };
    });
    const said = me.plays.map((x) => `${firstName(castOf(x.id)?.name)} ${pool ? (pick(x.id)?.correct === false ? "went home" : pick(x.id)?.correct ? "stayed" : "your pick") : num(x.pts)}`);
    // A pool's next pick beside last night's (A2): due, an empty square and what the game asks with its lock; set, the face and
    // "Your pick" (yours in white caps); closed with none, nothing here (the fact says it).
    const next = pool && g.pick && g.pick.episode > n ? nextPick(g, gl, castOf) : null;
    if (next) chips.push(next.chip);
    return { chips, bench, label: `${pool ? `Your ${epName(show.words, n, "short")} pick` : "Your starters"}: ${said.join(", ")}${next ? `. ${next.label}` : ""}${better.length ? `. On your bench: ${better.map((b) => `${firstName(castOf(b.id)?.name)} ${num(b.pts)}`).join(", ")}` : ""}` };
  }
  // A team that stays (Outlast): who's still in, who went home in place.
  if (you.team.length) {
    const team = you.team.map((id) => castOf(id)).filter((c): c is NonNullable<typeof c> => !!c);
    const chips = team.map((c) => ({ key: c.id, node: <Who face={<CastChipFace c={c} />} name={firstName(c.name)} out={c.left} second={c.left ? <span className="text-muted-foreground">Out Ep {c.out ?? "?"}</span> : <span className="text-muted-foreground">Still in</span>} /> }));
    return { chips, bench: [], label: `Your team: ${team.map((c) => `${firstName(c.name)}${c.left ? " out" : ""}`).join(", ")}` };
  }
  return { chips: [], bench: [], label: "" };
}

/** Tonight's card (l1-views-shape.md §1): 112px at every state so the board holds its height; the game's name with your place on its
 *  right, its fact under it, then your people. The whole card opens in place to the standings, the episode's plays and the door. */
function BoardCard({ show, x, n, open, onToggle, openDoor, watcher, join }: { show: ShowData; x: BoardGame; n: number; open: boolean; onToggle: () => void; openDoor: Opener; watcher: boolean; join: ReactNode }) {
  const { g, parent, name } = x;
  const whole = parent ?? g;
  const gl = glanceOf(g, { next: show.upNext?.number ?? null, watcher });
  const st = boardState(gl, (k) => epName(show.words, k, "short"));
  // A game in stages (the catalog's `stages`: "2nd overall · the merge stage"): your place is the overall's, the stage being played
  // named before its fact ("New draft · 2.5 points behind Riley"); its people and last night the stage's own.
  const glAll = parent ? glanceOf(parent, { next: show.upNext?.number ?? null, watcher }) : null;
  const overall = parent && glAll ? glanceLead(glAll, parent) : null;
  const stageName = parent && g.name.startsWith(`${parent.name} · `) ? g.name.slice(parent.name.length + 3) : g.name;
  const lead = overall ? { ...overall, fact: `${stageName} · ${overall.fact}` } : glanceLead(gl, g);
  const life = glanceLife(gl, whole, episodesOf(show));
  const played = g.plays.episodes.includes(n);
  const [attach, motion] = useOnce(`board:${whole.leagueId}`, n, played && gl.field.some((p) => (p.week ?? 0) !== 0));
  const you = watcher ? null : (glAll ?? gl).you;
  const over = life.life === "end" || life.life === "archived";
  // The chip (your place, your finish once it's over; none before the start, in the draft, or watching) and the fact beside it: the
  // composer's, as the Games sheet's row says them.
  const { chip, fact, won } = cardWords(lead, life, you, finaleTimesOf(whole.page.facts));
  // Due: the game's own move, or a replacement it owes you (a waiver claim: BACKLOG 576 (j)), the strip's yellow on the card.
  const due = !watcher && (st.due || show.moves.some((m) => m.kind === "pickup" && m.leagueId === whole.leagueId));
  // Who's set for the next episode (BACKLOG 573 (1)): the game's own read of each seat's move, shown in the opened card.
  const set = !watcher && !over && life.life !== "before" && life.life !== "draft" && g.progress && g.progress.episode > n && g.progress.of > 1 ? g.progress : null;
  const people = peopleOf(show, g, gl, n, life.life, watcher);
  const shownChips = people.chips.slice(0, 4);
  const more = people.chips.length - shownChips.length;
  const flat = !people.chips.length;
  const opens = (played || over) && g.table.length > 1;
  const placed = !!chip && !over;
  const label = [name, placed ? chipAndFact(placeWords(you!.place, you!.tied), fact) : over && you ? `You finished ${ordinal(you.place)}` : null, placed ? null : fact, people.label, due ? "Needs your move" : null, opens ? `Opens ${epName(show.words, n, "long")}` : null]
    .filter(Boolean)
    .join(". ");
  return (
    <div ref={attach} data-glance-row={whole.leagueId} data-board-card={life.life} data-board-open={open ? "open" : "closed"} className={`relative border-b border-border ${open ? "-mx-3 rounded-[4px] border-transparent bg-card px-3 pb-3" : ""}`}>
      <button
        type="button"
        data-board-toggle
        onClick={onToggle}
        disabled={!opens}
        aria-expanded={opens ? open : undefined}
        aria-label={label}
        className={`nd-press flex w-full flex-col pb-2.5 pt-3 text-left disabled:cursor-default ${flat ? "min-h-[66px]" : "min-h-[112px]"}`}
      >
        <span className="flex items-center gap-2">
          {due && <i aria-hidden data-board-due className="size-2 flex-none rounded-full bg-chyron-line" />}
          <b className="type-head min-w-0 flex-1 truncate">{name}</b>
          {chip && <PlaceChip form={chip} tone={won ? "good" : "ink"} roll={motion === "play"} />}
          {/* A watcher's way in sits where the place would be (l1-views-shape.md §1); it's its own button, laid over the card's. */}
          {join && <span aria-hidden className="h-9 w-[128px] flex-none" />}
        </span>
        <small data-board-fact className={`mt-0.5 block truncate text-[13.5px] ${life.life === "draft" && /^Your turn/.test(fact) ? "font-semibold text-foreground" : "text-muted-foreground"}`}>
          {fact}
        </small>
        {!flat && (
          <span aria-hidden className="mt-1.5 flex items-center gap-1.5">
            <span className="flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden">
              {shownChips.map((c) => (
                <span key={c.key} className="contents">
                  {c.node}
                </span>
              ))}
              {more > 0 && <span className="inline-flex h-6 flex-none items-center rounded-[2px] bg-quiet-tag px-1.5 text-[10.5px] font-extrabold uppercase">+{more}</span>}
              {more <= 0 && people.bench.length > 0 && (
                <>
                  <i aria-hidden className="mx-2 h-7 w-px flex-none bg-border" />
                  {people.bench.slice(0, 1).map((c) => (
                    <span key={c.key} className="contents">
                      {c.node}
                    </span>
                  ))}
                </>
              )}
            </span>
            {opens && <ChevronDown className={`size-4 flex-none text-muted-foreground transition-transform duration-200 ${open ? "rotate-180" : ""}`} aria-hidden />}
          </span>
        )}
      </button>
      {join && <span className={`absolute top-2 ${open ? "right-3" : "right-0"}`}>{join}</span>}
      {open && (
        <div data-board-night className="motion-safe:animate-[nd-fade-in_.2s_ease-out_both]">
          {/* Over (lane 1 part 5, BACKLOG 576 (e)): the season on the line and its bests, as the page's end card has them. */}
          {over && gl.field.length > 1 && (
            <div data-board-season className="mb-4 grid gap-4">
              {(gl.you ?? championsOf(g, gl).list[0]) && <YourSeason show={show} wg={g} gl={gl} who={gl.you ?? championsOf(g, gl).list[0]} inCard />}
              <SeasonBest show={show} wg={g} gl={gl} champ={championsOf(g, gl).list[0] ?? null} inCard />
            </div>
          )}
          {set && <WhoSet show={show} p={set} you={gl.you?.playerId ?? null} />}
          <BoardStandings show={show} g={g} gl={gl} n={n} over={over} openDoor={openDoor} watcher={watcher} />
          {played && !over && (
            <>
              <h3 className="mb-1 mt-4 type-label text-muted-foreground">{epName(show.words, n, "long")}</h3>
              {gl.design.compare === "pair" && g.plays.kind === "result" ? (
                <EpisodeGames g={g} episode={n} unit={show.words.episode.toLowerCase()} onOpen={(pid) => openDoor({ kind: "matchup", playerId: pid, episode: n, game: g.leagueId })} />
              ) : (
                <NightPlays show={show} wg={g} gl={gl} ep={n} compact drill={{ open: (d) => openDoor({ ...d, game: g.leagueId }) }} />
              )}
            </>
          )}
          <NavLink href={paths.gamePage(show.header?.seasonId ?? "", whole.leagueId)} data-board-open-game={whole.leagueId} className="nd-press mt-3 flex min-h-11 items-center justify-between rounded-[4px] bg-secondary px-3.5 text-row font-bold">
            Open {name}
            <ChevronRight className="size-4" aria-hidden />
          </NavLink>
        </div>
      )}
    </div>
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
 *  door to that person's sheet at the episode. A pool's run in place of a total. */
function BoardStandings({ show, g, gl, n, over, openDoor, watcher }: { show: ShowData; g: GameView; gl: GlanceM; n: number; over: boolean; openDoor: Opener; watcher: boolean }) {
  const all = gl.byPlace;
  const mine = all.findIndex((p) => p.you);
  const keep = new Set<number>([0, mine - 1, mine, mine + 1].filter((i) => i >= 0 && i < all.length));
  for (let i = 0; keep.size < Math.min(6, all.length) && i < all.length; i++) keep.add(i);
  const rows = all.length <= 6 ? all : all.filter((_, i) => keep.has(i));
  const streak = gl.design.value === "streak";
  return (
    <section data-board-standings>
      <h3 className="mb-1 type-label text-muted-foreground">{over ? "Final standings" : `Standings after ${epName(show.words, n, "long")}`}</h3>
      {rows.map((p) => {
        const me = p.you && !watcher;
        return (
          <button
            key={p.playerId}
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
              <b className="type-num text-num-row">{num(p.value)}</b>
              {streak && <small className="ml-1 text-badge text-muted-foreground">in a row</small>}
            </span>
          </button>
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

// ---------- the Games tab's card ----------

/** A game's card on the Games tab (game-glance.md): its name and kind, everyone's face at their value (head to head this episode's
 *  pair; co-op the couch's hearts), the nearest goal, the last episode in a line, and this episode's move as a chip opening its editor.
 *  `watcher` (the mock's games-watch): a couch game you don't play, nobody ringed, who leads, the night's best, and `action` (its way
 *  in: Join from Ep N, Ask, Asked) where your move would be. */
export function GameCard({ show, g, name, watcher = false, action = null }: { show: ShowData; g: GameView; name: string; watcher?: boolean; action?: ReactNode }) {
  const nav = useNav();
  const all = glanceOf(g, { next: show.upNext?.number ?? null, watcher });
  // A game in stages: its standing and goal are the overall's, its kind, last night and move the stage being played's (as its page:
  // the census, 2026-12-02, found the card saying "questions · points" and "Ep 8: 0 pts" off the parent, which plays nothing itself).
  const stage = g.plays.kind === "staged" ? ((show.play ?? []).filter((x) => x.stageOf === g.leagueId && !x.over).sort((a, b) => (a.from ?? 999) - (b.from ?? 999))[0] ?? null) : null;
  const gl = stage ? glanceOf(stage, { next: show.upNext?.number ?? null, watcher }) : all;
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(326);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setW(el.clientWidth);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const n = gl.now;
  const L = gl.last;
  const ep = (k: number) => epName(show.words, k, "short");
  const lastWords: ReactNode =
    L.ep < 1 ? (
      "Nothing counted yet"
    ) : watcher ? (
      L.best ? (
        <>
          {ep(L.ep)}: <b className="text-foreground">{`${L.best.name} ${L.best.value}`}</b>, the night&apos;s best
        </>
      ) : (
        `Through ${ep(L.ep)}`
      )
    ) : gl.design.last === "result" ? (
      <>
        {ep(L.ep)}: <b className="text-foreground">{L.words} {L.score}</b>
        {L.vs ? ` vs ${L.vs}` : ""}
      </>
    ) : gl.design.last === "night" ? (
      <>
        {/* A night with no pick of yours (missed, or out by then) says so, never "your pick went home" (E3). */}
        {ep(L.ep)}: {L.words === "No pick" || L.words === "Out" ? <b className="text-foreground">{L.words === "Out" ? (gl.design.goal === "alive" ? "out of lives" : "out") : "no pick"}</b> : <>your pick <b className="text-foreground">{L.words.toLowerCase()}</b></>}
      </>
    ) : gl.design.last === "lives" ? (
      <>
        {ep(L.ep)}: <b className="text-foreground">{L.words.toLowerCase()}</b>
      </>
    ) : gl.design.last === "lines" ? (
      `Through ${ep(L.ep)}`
    ) : (
      <>
        {ep(L.ep)}: <b className="text-foreground">{`${L.words}${L.unit ? ` ${L.unit}` : ""}`}</b>
        {L.moved ? ` · ${L.moved > 0 ? "▲" : "▼"}${Math.abs(L.moved)}` : ""}
        {L.best && L.best.name !== "You" ? ` · ${L.best.name} ${L.best.value} best` : ""}
      </>
    );
  const chip = watcher ? (
    action
  ) : n.state === "due" ? (
      <button type="button" data-card-move="due" onClick={() => startRun(show, (stage ?? g).leagueId) || openEditor(show, stage ?? g, gl, nav.push)} className="nd-press inline-flex h-9 flex-none items-center gap-1.5 whitespace-nowrap rounded-full bg-chyron px-3 text-body-small font-extrabold text-chyron-foreground">
        {n.title}
        <ChevronRight className="size-4" aria-hidden />
      </button>
    ) : n.state === "set" || n.state === "locked" ? (
      <button type="button" data-card-move="set" onClick={() => openEditor(show, stage ?? g, gl, nav.push)} className="nd-press inline-flex h-9 flex-none items-center gap-1.5 whitespace-nowrap rounded-full bg-secondary px-3 text-body-small font-extrabold text-muted-foreground">
        <Check className="size-4 text-good" strokeWidth={3} aria-hidden />
        {n.title}
      </button>
    ) : n.title ? (
      <span data-card-move="none" className="inline-flex h-9 flex-none items-center whitespace-nowrap rounded-full bg-secondary px-3 text-body-small font-extrabold text-muted-foreground">
        {n.title}
      </span>
    ) : null;
  // Where you stand in the lead's words (one grammar for a place: "Tied 2nd · 1 point behind Jordan"), a game in stages by its
  // overall; never yellow (the move is the chip's).
  const goal = glanceLead(stage ? all : gl, g).line;
  return (
    <article data-game-card={g.leagueId} className="mb-3 rounded-[14px] bg-card px-3.5 pb-3 pt-3.5">
      <NavLink href={paths.gamePage(show.header?.seasonId ?? "", g.leagueId)} data-card-open={g.leagueId} className="nd-press block">
        <span className="flex items-baseline gap-2">
          <b className="type-head min-w-0 truncate">{name}</b>
          <ChevronRight className="ml-auto size-5 flex-none self-center text-muted-foreground" aria-hidden />
        </span>
        <div ref={box} className="mx-0.5 mt-2.5">
          {gl.design.measure === "hearts" && g.coop ? <div className="pt-1"><Hearts left={g.coop.lives} of={g.coop.of} size={32} /></div> : gl.design.measure === "pair" && gl.you && n.opponent ? <Versus gl={gl} show={show} /> : <Track gl={stage ? all : gl} width={w} />}
        </div>
        <p className="mt-2 text-row" data-card-goal>
          {goal}
        </p>
      </NavLink>
      <div className="mt-3 flex items-center justify-between gap-2.5 border-t border-border pt-2.5">
        <span className="min-w-0 text-detail text-muted-foreground" data-card-last>
          {lastWords}
        </span>
        {chip}
      </div>
    </article>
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
  const CHIP = "nd-press inline-flex h-9 flex-none items-center gap-1.5 whitespace-nowrap rounded-full bg-secondary px-3 text-body-small font-extrabold disabled:opacity-60";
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

/** The card's track: faces at their values (equal values stacked), the value under each group, the spec's lines labelled. */
function Track({ gl, width }: { gl: GlanceM; width: number }) {
  const size = 26;
  const step = 13;
  const { groups, x } = railLayout(gl, width, size + 4, step);
  const val = (v: number, p: GPerson) => (gl.design.value === "record" ? rec(p.record) : gl.design.value === "weeks" ? `${num(v)} won` : num(v));
  return (
    <div aria-label={gl.byPlace.map((p) => `${p.you ? "You" : p.first} ${num(p.value)}`).join(", ")} role="img" className="relative h-[58px]" style={{ width }}>
      <i aria-hidden className="absolute inset-x-0 top-[19px] h-0.5 rounded-[1px] bg-edge" />
      {gl.lines.map((l) => {
        const at = lineAt(l, x, gl);
        return at == null ? null : (
          <i key={l.kind} aria-hidden className={`absolute top-1 h-[30px] w-0 ${l.kind === "cut" ? "border-l-2 border-dashed border-live" : l.kind === "finish" ? "border-l-[3px] border-foreground" : "border-l-2 border-muted-foreground"}`} style={{ left: at }}>
            <em className={`absolute -top-0.5 left-1 whitespace-nowrap text-[10.5px] font-extrabold uppercase not-italic tracking-[0.04em] ${l.kind === "cut" ? "text-live" : "text-muted-foreground"}`}>{l.kind === "cut" ? "cut" : l.kind === "finish" ? num(l.at ?? 0) : "playoffs"}</em>
          </i>
        );
      })}
      {groups.map((g) => {
        const you = g.members.some((p) => p.you);
        return (
          <span key={`${g.value}:${g.out}`} aria-hidden className="absolute top-1.5 grid -translate-x-1/2 justify-items-center gap-1.5" style={{ left: g.x }}>
            <span className="relative h-7" style={{ width: g.w }}>
              {g.members.map((p, i) => (
                <span key={p.playerId} className="absolute top-0" style={{ left: i * step, zIndex: p.you ? 9 : i }}>
                  <PersonTile id={p.userId ?? p.playerId} name={p.name} size={p.you ? 28 : size} you={p.you} out={p.out} bot={p.bot} />
                </span>
              ))}
            </span>
            <small className={`type-num whitespace-nowrap text-[12.5px] font-bold ${you ? "text-foreground" : "text-muted-foreground"}`}>{val(g.value, g.members[0])}</small>
          </span>
        );
      })}
    </div>
  );
}

/** Head to head on the card: this episode's two, their records and places. */
function Versus({ gl, show }: { gl: GlanceM; show: ShowData }) {
  const you = gl.you!;
  const opp = gl.field.find((p) => p.first === gl.now.opponent) ?? null;
  if (!opp) return null;
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-1">
      <span className="flex min-w-0 items-center gap-2">
        <PersonTile id={you.userId ?? you.playerId} name={you.name} size={34} you />
        <span className="min-w-0">
          <b className="block text-row">You</b>
          <small className="text-detail text-muted-foreground">
            {rec(you.record)} · {placeWords(you.place, you.tied)}
          </small>
        </span>
      </span>
      <span className="type-label text-muted-foreground">{epName(show.words, gl.now.ep, "short")}</span>
      <span className="flex min-w-0 items-center justify-end gap-2 text-right">
        <span className="min-w-0">
          <b className="block text-row">{firstName(opp.name)}</b>
          <small className="text-detail text-muted-foreground">
            {rec(opp.record)} · {placeWords(opp.place, opp.tied)}
          </small>
        </span>
        <PersonTile id={opp.userId ?? opp.playerId} name={opp.name} size={34} bot={opp.bot} />
      </span>
    </div>
  );
}

