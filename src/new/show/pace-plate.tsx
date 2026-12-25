"use client";

import { Peek } from "@/new/face/peek";
import { useRef, useState } from "react";
import { Check } from "lucide-react";
import { couches, draftAct, gamesApi, useAfterCouch, type CatchUpReveal, type GameView, type PaceNight } from "../data";
import { aheadWords } from "../couch/pace";
import { namesLine } from "../couch/where";
import { ordinal } from "../games";
import { useNav } from "../nav";
import { paths } from "../routes";
import type { ShowData } from "../screens/show-space";
import { epName, type GameLabel } from "@/lib/game/show-words";
import { Btn } from "../ui/parts";
import { FitName } from "../ui/fit-line";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { faceIn, first, openMoves } from "./moves";
import { openPick } from "./replace/open";
import { stripState, useStripGo } from "./strip";
import { endingWords, waitingWords } from "./waiting-words";
import { PaceRevealScreen } from "./reveal";
import { BusyYes, playsNextLine, RevealAsk } from "./reveal-ask";
import { showLabel } from "./react";
import { bestLineup, finishLine, howTheyWon, slotsOf } from "./season-story";
import { lacksResults, openEpisodeAsk } from "./episode-ask";
import { Face } from "./parts";
import { failedWords } from "./reveal-failed";
import { openSheet } from "./questions";
import { useWakeLock } from "../ui/keep-awake";
import { finishWords, howWonWords, lastedWords, poolSeatsOf, whoWords } from "@/lib/game/pool-words";

// A game at your own pace on Tonight (its plates a sport's alone since Tonight A 2.0's part 3; docs/PLAN-own-pace-games.md, "The UI, mocked": the user's pick, 2026-11-05). Its weekly loop
// (Pick · Watch · Reveal) is folded into the show's two parts since the design round's step 3 (the user, 2026-11-15: "fold"): the
// move for your next episode is the strip's (strip.tsx), and watching it and its reveal are the progress control's (progress.tsx),
// through usePaceReveal below: "Reveal Ep 4" there, the gap small on it past one ahead ("2 ahead of riley": the words are the
// guardrail, nothing locks), and revealing without your move asks once. The reveal opens what happened, with "Pick for Episode N"
// as the way on and "Done for now" as the quiet way out. Plates stay only for what isn't the weekly loop: drafting together,
// picking your team, a waiver moment, and how you finished. "Catching up" is the engine's word and never shows here.

/** "1st", "Tied 2nd": a table rank ("1", "T2") as people say it. */
function placeWords(rank: string): string {
  const n = parseInt(rank.replace(/^T/, ""), 10);
  if (!Number.isFinite(n)) return rank;
  return rank.startsWith("T") ? `Tied ${ordinal(n)}` : ordinal(n);
}

/** Whether a game shows a plate of its own on Tonight: own pace with a sync point or an end to say (drafting together, picking
 *  your team, a waiver moment, how you finished). Its weekly loop is the strip's and the control's (catchingUpIn). A caught-up
 *  seat on a season still airing has nothing of its own: its move is the strip's, as any game's (PRODUCT.md principle 11). */
export const hasPacePlate = (g: GameView) => !!(g.ownPace && g.pace && (g.pace.draft || g.pace.team || g.pace.gather || (!g.catchUp && g.over)));

/** A game at your own pace with an aired episode to play next: its move is the strip's, its reveal the control's. A waiver moment
 *  asks you to wait on its plate, but nothing locks: the control still reveals it. */
export const catchingUpIn = (g: GameView) => !!(g.ownPace && g.pace && !g.pace.draft && !g.pace.team && !g.archived && g.catchUp && g.catchUp.latest >= g.catchUp.week);

/** A game of questions' move for the episode you're on (its sheet: a betting pool's bets, a prediction sheet's answers), or null. */
const sheetFor = (g: GameView) => (g.sheet && g.sheet.of > 0 && !g.sheet.finale && (!g.catchUp || g.sheet.episode === g.catchUp.week) ? g.sheet : null);
/** Your move for that episode is in (a game with no weekly move has nothing to make). Round e3b, the reveal: a game of questions'
 *  too (its sheet: a bank's bets once any stake is placed, other questions once all are answered), never only picks and lineups. */
export const movedIn = (g: GameView) => {
  if (g.pick) return !!g.pick.pick;
  if (g.lineup) return g.lineup.set;
  const sh = sheetFor(g);
  return !sh ? true : sh.bank ? sh.answered > 0 : sh.answered >= sh.of;
};
/** The move a game asks of you for an episode, in its own word (round e3b, the reveal): bets, a lineup, a pick or answers; null when
 *  it has none. */
export type MoveWord = "bets" | "lineup" | "pick" | "answers";
export const moveWordOf = (g: GameView): MoveWord | null => (g.pick ? "pick" : g.lineup ? "lineup" : sheetFor(g) ? (sheetFor(g)!.bank ? "bets" : "answers") : null);
/** "Place your bets for Ep 6", "Set your lineup for Ep 6", "Make your pick for Ep 6", "Answer Ep 6's questions". */
export const moveLabel = (w: MoveWord, ep: string) => (w === "bets" ? `Place your bets for ${ep}` : w === "lineup" ? `Set your lineup for ${ep}` : w === "pick" ? `Make your pick for ${ep}` : `Answer ${ep}'s questions`);
/** "Your bets for Ep 6 are in", "Your lineup for Ep 6 is set", "Your pick for Ep 6 is in", "Your answers for Ep 6 are in". */
export const madeLabel = (w: MoveWord, ep: string) => (w === "lineup" ? `Your lineup for ${ep} is set` : w === "pick" ? `Your pick for ${ep} is in` : `Your ${w} for ${ep} are in`);
/** Go to the move: a lineup or pick in Your moves; a game of questions' sheet (on its game page, scrolled to). */
export function goToMove(g: GameView, seasonId: string) {
  const w = moveWordOf(g);
  if (w === "lineup" || w === "pick") return openMoves(w === "lineup" ? "lineup" : "pool", g.leagueId);
  const href = paths.gamePage(seasonId, g.leagueId);
  if (typeof window !== "undefined" && window.location.pathname === href) {
    document.getElementById("gp-move")?.scrollIntoView({ block: "start", behavior: "smooth" });
    return;
  }
  // Anywhere else, its sheet over the screen you're on (never the game page beside its Reveal: the user, 2026-12-19).
  openSheet({ seasonId, leagueId: g.leagueId, episode: null, game: g.name, finale: g.sheet?.finale });
}

/**
 * The ask when you've seen it with a move undone (round e3b, the reveal: docs/design-round/e3b-reveal-spec.md "The ask"): the same question
 * every "I've seen it" asks, then what's missing, with two right answers. Not yet: your move (open until you start watching).
 * Yes: the reveal, the move left unmade (never a move after you've seen it). A betting pool says what's lost, once.
 */
export function PaceAsk({ show, open, onOpenChange, ep, missing, reach, busy, onReveal, error }: { show: ShowData; open: boolean; onOpenChange: (o: boolean) => void; ep: number | null; missing: GameView[]; reach: string; busy: boolean; onReveal: () => void; error?: string | null }) {
  // Its reveal's wait, as RevealAsk's (reveal-ask.tsx): the Yes moving, the rest blocked, the screen on, a failure said here.
  useWakeLock(open && busy);
  const name = ep != null ? epName(show.words, ep, "short") : show.words.ep;
  const words = missing.map(moveWordOf).filter((w): w is MoveWord => !!w);
  const w: MoveWord = words.length && words.every((x) => x === words[0]) ? words[0] : "answers";
  const many = missing.length > 1;
  const noun = many ? "moves" : w === "answers" ? "answers" : w;
  const bonus = missing.map((g) => g.sheet?.bank?.bonus ?? 0).reduce((a, b) => a + b, 0);
  const not = w === "bets" ? "Place my bets" : w === "lineup" ? "Set my lineup" : w === "pick" ? "Make my pick" : many ? "Make my moves" : "Answer them";
  // A sport's week (round e3n): its scores are seen, not watched; its results shown, not revealed.
  const sport = show.header?.show.kind === "sport" || !!show.header?.sportsLeague;
  const one = noun === "lineup" || noun === "pick";
  const move = (
    <Btn
      tone={sport ? "ink" : "optional"}
      wide
      className={sport ? "mt-2" : ""}
      data-pace-move
      disabled={busy}
      onClick={() => {
        onOpenChange(false);
        if (missing[0]) goToMove(missing[0], show.header?.seasonId ?? "");
      }}
    >
      Not yet · {not}
    </Btn>
  );
  return (
    <Sheet open={open} onOpenChange={(o) => !busy && onOpenChange(o)} busy={busy} title={sport ? `Seen any of ${name}'s scores?` : `Watched all of ${ep != null ? epName(show.words, ep, "long") : "it"}?`} subtitle={many ? missing.map((g) => g.name).join(" · ") : undefined}>
      <div data-pace-ask className="flex flex-col gap-2">
        <p className="text-row leading-normal text-muted-foreground">
          {sport
            ? `Your ${noun} for ${name} ${one ? "is" : "are"} open until you show its results. Show them without ${one ? "one" : "them"} and ${name} counts for nothing for you.`
            : <>
                Your {noun} for it {one ? "isn't" : "aren't"} in.
                {bonus > 0 ? ` Go on without them and its ${bonus} bonus bets are lost.` : ` Go on without ${one ? "one" : "them"} and it counts for nothing for you${many ? " in those games" : ""}.`}
              </>}
        </p>
        {/* How far its Yes reaches, as the Watched-all-of-it ask says it (playsNextLine: every game the write reveals, the review of the
            three asks: this ask named none, while its Yes revealed a linked game at live pace too). */}
        <p data-pace-reach className="text-row leading-normal text-muted-foreground">
          {reach}
        </p>
        {/* A sport's: its move first, as it was. A show's: Yes and Not yet where every "I've seen it" has them, since that's what they've just said. */}
        {sport && move}
        {error && !busy && (
          <p data-reveal-error role="alert" className="text-body-small font-semibold leading-snug text-live">
            {error}
          </p>
        )}
        <BusyYes tone={sport ? "optional" : "ink"} className={sport ? "" : "mt-2"} data={{ "data-pace-reveal-anyway": true }} busy={busy} onClick={onReveal} label={busy ? (sport ? "Showing…" : "Revealing…") : error ? "Try again" : sport ? `Yes · Show ${name}'s results` : "Yes, show me"} />
        {!sport && move}
      </div>
    </Sheet>
  );
}
const andList = (xs: string[]) => (xs.length < 3 ? xs.join(" and ") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);

export interface PaceReveal {
  /** The episode next: the earliest any of your own-pace games is on. */
  n: number;
  /** Your games on it. */
  games: GameView[];
  /** Every move for it is in. */
  moved: boolean;
  /** A waiver moment asks you to wait first (its plate). */
  waits: boolean;
  /** "2 ahead of riley": the gap past one ahead, without the "you'll be" the button has no room for. */
  ahead: string | null;
}

/** The control's own-pace reveal, or null. */
export function paceReveal(show: ShowData): PaceReveal | null {
  const all = (show.play ?? []).filter(catchingUpIn);
  if (!all.length) return null;
  const n = Math.min(...all.map((g) => g.catchUp!.week));
  const games = all.filter((g) => g.catchUp!.week === n);
  // Each other person once, at the furthest-behind week any of these games has them on.
  const others = new Map<string, number | null>();
  for (const g of games)
    for (const o of g.pace!.others) {
      const had = others.get(o.name) ?? null;
      others.set(o.name, o.week == null ? had : had == null ? o.week : Math.min(o.week, had));
    }
  const ahead = aheadWords(n, [...others].map(([name, week]) => ({ name, week })));
  return { n, games, moved: games.every(movedIn), waits: games.some((g) => !!g.pace!.gather && !g.pace!.gather.open), ahead: ahead?.replace(/^you'll be /, "") ?? null };
}

/** One game's page's own-pace reveal: the whole night's (paceReveal) where what this game's reveal carries is every game it covers (the
 *  server's catchUp.along), so it's told once, whole; else this game's alone. Never a mark more than this game's own reveal moves. */
export function paceRevealOf(show: ShowData, g: GameView): PaceReveal | null {
  if (!g.catchUp || g.catchUp.latest < g.catchUp.week) return null;
  const all = paceReveal(show);
  const along = new Set([g.leagueId, ...(g.catchUp.along ?? [])]);
  if (all && all.n === g.catchUp.week && all.games.some((x) => x.leagueId === g.leagueId) && all.games.every((x) => along.has(x.leagueId))) return all;
  return { n: g.catchUp.week, games: [g], moved: movedIn(g), waits: false, ahead: null };
}

/** The control's reveal for games at your own pace. `start()` always asks first (the user, 2026-12-18): with a move for it missing,
 *  "Have you started Ep 4?" (PaceAsk); with every move in, "Watched all of Episode 4?" (RevealAsk, the airing reveal's ask). Yes
 *  reveals the episode in every game at once, one write (couches.catchUpAll). A game that refuses (a team to pick, a draft together
 *  first) moves none: the note says what to do, with Show me when its plate is on the page. Should some games not move (a write
 *  failing part way), the reveal plays for the ones that did and a note names the rest and why, with Try again only where asking
 *  again can work; the control's Reveal still offers the episode for them, so nothing is left behind. One write at a time, whatever
 *  is tapped (a ref: a toast's Try again holds an older render's state). `node` holds the asks and what the reveal did; `onDone`, once
 *  that's closed. */
export function usePaceReveal(show: ShowData, r: PaceReveal | null, onDone?: () => void) {
  const after = useAfterCouch();
  const nav = useNav();
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const [asking, setAsking] = useState<"move" | "watched" | null>(null);
  const [done, setDone] = useState<{ games: GameView[]; reveals: CatchUpReveal[]; night: PaceNight | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const seasonId = show.header?.seasonId ?? "";
  const ep = r ? epName(show.words, r.n, "short") : "";
  const run = async (games: GameView[] | undefined = r?.games) => {
    if (!r || inFlight.current || !games?.length) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      const { reveals, failed, night } = await couches.catchUpAll(seasonId, show.couch?.id ?? null, games.map((g) => g.leagueId), r.n);
      const moved = games.filter((g) => reveals.some((x) => x.leagueId === g.leagueId));
      const left = games.filter((g) => failed.some((x) => x.leagueId === g.leagueId));
      // No gap (the user, 2026-12-19: "once we are done loading it immediately goes to the reveal cards"): the reveal draws its first
      // card from the write's own answer, under the ask, which then goes and uncovers it; the reads catch up behind the cards.
      if (moved.length) {
        setDone({ games: moved, reveals, night });
        await new Promise((go) => setTimeout(go, 340));
      }
      setAsking(null);
      void after().catch(() => {});
      if (left.length) {
        // Each game it didn't move, with why (reveal-failed.ts: "Ep 4 didn't reveal in Pool 6 · Couldn't reveal it"); Try again for what
        // asking again can fix, saying which when it isn't all of them; a reason alone otherwise.
        const why = (g: GameView) => failed.find((x) => x.leagueId === g.leagueId)!;
        const again = left.filter((g) => why(g).retry);
        const note = failedWords(ep, left.map((g) => ({ name: g.name, error: why(g).error, retry: why(g).retry })));
        if (note.again && again.length) toast(note.text, { quiet: true, label: note.again, undo: () => void run(again), ms: 8000 });
        else toast.quiet(note.text);
      }
    } catch (e) {
      // Its results never came: the way to get them, then straight on to this reveal.
      if (lacksResults(e)) {
        setAsking(null);
        openEpisodeAsk(r.n, { then: { label: `Reveal ${ep}`, go: () => void run() } });
      } else if (!/^(Pick your team|Draft together)/.test((e as Error).message)) {
        // Anything else is said in place, in the ask, and everything is free again (l1-release-shape.md, part 2). An error isn't proof
        // nothing was written: the reads are read again either way.
        setError(`Didn't reveal: ${(e as Error).message}`);
        void after().catch(() => {});
      } else {
        setAsking(null);
        // Refused before anything moved ("Pick your team in Pool 6 first"): what to do, at once (every tap answers at once: the review
        // of the three asks, finding 3, it waited on the read below, "Revealing…" held for seconds on a slow server), and Show me for
        // the plate that does it: a sport's on its Tonight, scrolled to once the read is in; a show's, its game's card on the Games tab.
        const msg = (e as Error).message;
        const read = after().catch(() => {});
        const plate = () => document.querySelector("[data-pace-team-plate], [data-pace-draft-plate]");
        const stuck = games.find((g) => g.pace?.team || g.pace?.draft) ?? games[0];
        const showIt = () => (show.header?.show.kind === "sport" ? plate()?.scrollIntoView({ block: "center", behavior: "smooth" }) : nav.push(`${paths.show(seasonId, "games")}?game=${stuck.leagueId}`));
        toast(msg, { quiet: true, label: "Show me", undo: () => void read.then(showIt), ms: 8000 });
      }
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };
  const start = () => r && setAsking(r.moved ? "watched" : "move");
  const missing = r?.games.filter((g) => !movedIn(g)) ?? [];
  // A sport's week (round e3n): its scores are seen, not watched.
  const sport = show.header?.show.kind === "sport" || !!show.header?.sportsLeague;
  const node = (
    <>
      <PaceAsk show={show} open={asking === "move"} onOpenChange={(o) => (setAsking(o ? "move" : null), setError(null))} ep={r?.n ?? null} missing={missing} reach={r ? playsNextLine(r.games, epName(show.words, r.n, "long"), sport) : ""} busy={busy} error={error} onReveal={() => void run()} />
      {r && (
        <RevealAsk
          open={asking === "watched"}
          onOpenChange={(o) => (setAsking(o ? "watched" : null), setError(null))}
          title={sport ? `Ready for ${epName(show.words, r.n, "long")}'s results?` : `Watched all of ${epName(show.words, r.n, "long")}?`}
          subtitle={showLabel(show)}
          error={error}
          data={{ "data-reveal-ask": r.n }}
          // How far its Yes reaches: these games and the games of yours their write carries (catchUp.along: a linked game at live pace
          // too, revealAcrossGroup), hedged where a read couldn't say (the review of the three asks, finding 1).
          line={playsNextLine(r.games, epName(show.words, r.n, "long"), sport)}
          busy={busy}
          busyLabel={sport ? "Showing…" : "Revealing…"}
          onYes={() => void run()}
        />
      )}
      <RevealedSheet show={show} done={done} onClose={() => (setDone(null), onDone?.())} />
    </>
  );
  return { start, busy, node };
}

/** A game you've seen to its end, at any pace (round e3r §2: strict had no finished card at all). */
export const finishedIn = (g: GameView) => g.over && !g.catchUp && !!g.yourRole && !!g.you && !g.archived;

/** A sport's own-pace games of yours with a plate of their own (hasPacePlate), one plate each; and every game you've seen end. A show's are
 *  its Games tab's cards (board.tsx GameCard; card-words.ts paceMove). */
export function OwnPacePlates({ show }: { show: ShowData }) {
  // A stage of a game in stages that's over isn't a final: its game goes on to the next stage (lane 3 part 4: "Final · Cut & Redraft ·
  // Guillotine · Jordan won" led Tonight while the game played its New draft).
  const games = (show.play ?? []).filter((g) => !(g.stageOf && g.over) && (hasPacePlate(g) || finishedIn(g)));
  if (!games.length) return null;
  return (
    <section className="mt-4 flex flex-col gap-3 px-4">
      {games.map((g) =>
        g.pace?.draft ? (
          <DraftPlate key={g.leagueId} show={show} g={g} />
        ) : g.pace?.team ? (
          <TeamPlate key={g.leagueId} seasonId={show.header?.seasonId ?? null} g={g} names={show.words.names} />
        ) : g.pace?.gather ? (
          <GatherPlate key={g.leagueId} show={show} g={g} />
        ) : (
          <FinishPlate key={g.leagueId} show={show} g={g} />
        )
      )}
    </section>
  );
}

/** "Episode 4" as these plates say it, a team's game by name ("Chiefs at Bills", a tag "KC @ BUF"): show-words.ts epName. */
const epOf = (names: Record<number, GameLabel> | null | undefined, n: number, form: "short" | "tag" = "short") => epName({ episode: "Episode", ep: "Episode", names }, n, form);

const TAG = "type-caption self-start bg-plate-foreground py-1 pl-[7px] pr-3.5 text-badge tracking-[0.06em] text-plate [clip-path:polygon(0_0,100%_0,calc(100%_-_8px)_100%,0_100%)]";

/** Exclusive teams at your own pace (sync point 1): before anyone plays, everyone drafts together in the usual draft room, on the
 *  cast as it stood before the start. Whoever runs the game starts it; then it's the draft room for everyone. */
function DraftPlate({ show, g }: { show: ShowData; g: GameView }) {
  const names = show.words.names;
  const nav = useNav();
  const after = useAfterCouch();
  const [busy, setBusy] = useState(false);
  const week = g.catchUp?.week ?? 1;
  const runs = g.yourRole === "commissioner" || g.yourRole === "admin";
  const live = g.pace!.draft === "live";
  const seasonId = show.header?.seasonId ?? "";
  const go = () => nav.push(paths.showPage(seasonId, "draft"));
  const start = async () => {
    setBusy(true);
    try {
      await draftAct(seasonId, g.leagueId, { action: "start" });
      await after();
      go();
    } catch (e) {
      toast.quiet((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const people = [{ name: "You", bot: false }, ...g.pace!.others.map((o) => ({ name: o.name, bot: false }))];
  const bots = g.table.filter((r) => r.bot).map((r) => r.name);
  return (
    <div data-pace-draft-plate={g.leagueId} data-pace-draft={g.pace!.draft} className="flex flex-col gap-2.5 rounded-[4px] bg-plate p-3.5 text-plate-foreground shadow-plate">
      <span className={TAG}>
        Before {epOf(names, week, "tag")} · {g.name}
      </span>
      <b className="type-caption text-[28px] leading-none">{live ? "The draft's on" : "Draft together"}</b>
      <p className="text-detail leading-snug text-plate-muted">
        Take turns picking from who was still in before {epOf(names, week)}. Each person on one team. Then everyone plays at their own pace.
      </p>
      <p className="text-detail leading-snug text-plate-muted">
        {namesLine([...people.map((p) => p.name), ...bots.map((b) => `${b} (computer)`)], 5)}
      </p>
      {live || !runs ? (
        <Btn tone={live ? "must" : "ink"} wide data-pace-draft-go onClick={go}>
          {live ? "Go to the draft" : "See the draft room"}
        </Btn>
      ) : (
        <Btn tone="must" wide data-pace-draft-start disabled={busy} onClick={start}>
          {busy ? "Starting…" : "Start the draft"}
        </Btn>
      )}
      {!live && !runs && <small className="text-detail text-plate-muted">Whoever started the game starts the draft, once you&rsquo;re all here.</small>}
    </div>
  );
}

/**
 * A waiver moment (sync point 2): someone's team lost a person in an episode you've reached. Until everyone's there, it asks you
 * to wait, in words only (the user's pick): "OK, I'll wait"; the next episode's reveal stays in the progress control. Once
 * everyone's there, its waiver week is on: the usual waivers page.
 */
function GatherPlate({ show, g }: { show: ShowData; g: GameView }) {
  const nav = useNav();
  const [waits, setWaits] = useState(false);
  const gather = g.pace!.gather!;
  const lost = gather.lost.map((l) => `${first(l.name)} went home from ${l.yours ? "your" : `${l.team}'s`} team`).join(" · ");
  if (gather.open) {
    return (
      <div data-pace-waivers={g.leagueId} className="flex flex-col gap-2.5 rounded-[4px] bg-plate p-3.5 text-plate-foreground shadow-plate">
        <span className={TAG}>
          After {epOf(show.words.names, gather.episode, "tag")} · {g.name}
        </span>
        <b className="type-caption text-[28px] leading-none">Everyone&rsquo;s here: waivers</b>
        <p className="text-detail leading-snug text-plate-muted">{lost}. Claims settle once everyone owed a replacement has put theirs in.</p>
        {show.header && (
          <Btn tone="must" wide data-pace-waivers-go onClick={() => nav.push(paths.showPage(show.header!.seasonId, "waivers"))}>
            Go to waivers
          </Btn>
        )}
      </div>
    );
  }
  return (
    <div data-pace-gather={g.leagueId} data-pace-gather-episode={gather.episode} className="flex flex-col gap-2.5 rounded-[4px] bg-plate p-3.5 text-plate-foreground shadow-plate">
      <span className={TAG}>
        After {epOf(show.words.names, gather.episode, "tag")} · {g.name}
      </span>
      <b className="type-caption text-[28px] leading-none">Waivers after {epOf(show.words.names, gather.episode)}</b>
      <p className="text-detail leading-snug text-plate-muted">
        {lost}. Wait for everyone else before watching more episodes, so the waivers are fair.
      </p>
      <p className="text-detail leading-snug text-plate-muted">
        Waiting on {namesLine(gather.waiting)}.
      </p>
      {waits ? (
        <small className="text-detail text-plate-muted">Thanks: the waivers open once everyone&rsquo;s on {epOf(show.words.names, gather.episode)}.</small>
      ) : (
        <Btn tone="ink" wide data-pace-gather-wait onClick={() => setWaits(true)}>
          OK, I&rsquo;ll wait
        </Btn>
      )}
      {g.catchUp && <small className="text-detail text-plate-muted">Going on anyway? Reveal {epName(show.words, g.catchUp.week, "short")} at the top.</small>}
    </div>
  );
}

/** A game with teams where yours isn't picked yet (part 3a): the plate's first step, before Pick · Watch · Reveal. */
function TeamPlate({ seasonId, g, names }: { seasonId: string | null; g: GameView; names?: Record<number, GameLabel> | null }) {
  const [open, setOpen] = useState(false);
  const team = g.pace!.team!;
  const week = g.catchUp?.week ?? 1;
  return (
    <div data-pace-team-plate={g.leagueId} className="flex flex-col gap-2.5 rounded-[4px] bg-plate p-3.5 text-plate-foreground shadow-plate">
      <span className={TAG}>
        Before {epOf(names, week, "tag")} · {g.name}
      </span>
      <b className="type-caption text-[28px] leading-none">Pick your team</b>
      <p className="text-detail leading-snug text-plate-muted">
        {team.need} from who was still in before {epOf(names, week)}. They&rsquo;re yours for the whole game.
      </p>
      <Btn tone="must" wide data-pace-team-open onClick={() => setOpen(true)}>
        Pick your team
      </Btn>
      <TeamSheet seasonId={seasonId} g={g} open={open} onOpenChange={setOpen} names={names} />
    </div>
  );
}

/** Who you can have, as faces: tap to take, tap again to put back; the button counts down to your team. */
export function TeamSheet({ seasonId, g, open, onOpenChange, names }: { seasonId: string | null; g: GameView; open: boolean; onOpenChange: (o: boolean) => void; names?: Record<number, GameLabel> | null }) {
  const after = useAfterCouch();
  const [team, setTeam] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const { need, pool } = g.pace!.team!;
  const save = async () => {
    setBusy(true);
    try {
      await gamesApi.team(g.leagueId, team);
      await after();
      onOpenChange(false);
      toast("Your team's in");
    } catch (e) {
      toast.quiet((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Pick your team" subtitle={`${need} · from who was still in before ${epOf(names, g.catchUp?.week ?? 1)}`}>
      <div data-pace-team-pick className="grid grid-cols-4 gap-2">
        {pool.map((id) => {
          const c = faceIn(g, id);
          const on = team.includes(id);
          return (
            <div key={id} className="relative min-w-0">
              <button
                type="button"
                data-castaway={id}
                aria-pressed={on}
                onClick={() => setTeam(on ? team.filter((x) => x !== id) : team.length < need ? [...team, id] : team)}
                className={`w-full relative overflow-hidden rounded-[3px] bg-plate text-left text-plate-foreground ${on ? "shadow-[0_0_0_3px_var(--good)]" : ""}`}
              >
                <Face src={c?.photo ?? null} name={c?.name ?? "?"} className="aspect-[4/4.2] w-full text-[28px]" />
                {on && (
                  <span className="absolute left-1 top-1 grid size-6 place-items-center rounded-full bg-good text-good-foreground">
                    <Check className="size-3.5" strokeWidth={3} aria-hidden />
                  </span>
                )}
                <span className="block px-1.5 pb-1.5 pt-1">
                  <b className="type-caption block text-body-small">
                    <FitName px={14}>{first(c?.name ?? "?")}</FitName>
                  </b>
                </span>
              </button>
              <Peek seasonId={seasonId} who={{ name: c?.name ?? "", photo: c?.photo ?? null }} called={first(c?.name ?? "")} game={g.leagueId} choose={{ label: on ? `Take ${first(c?.name ?? "")} off` : `Pick ${first(c?.name ?? "")}`, note: `${team.length} of ${need} picked`, quiet: on, off: !on && team.length >= need, onChoose: () => setTeam(on ? team.filter((x) => x !== id) : [...team, id]) }} />
            </div>
          );
        })}
      </div>
      <Btn tone="must" wide className="sticky bottom-0 mt-4" data-pace-team-save disabled={busy || team.length !== need} onClick={save}>
        {busy ? "Saving…" : team.length === need ? `This is my team` : `Pick ${need - team.length} more`}
      </Btn>
    </Sheet>
  );
}

/** The reveal, full screen (reveal.tsx PaceRevealScreen: the same beats as the show's), and its end: where each game stands now,
 *  then the way on: the next episode's move, Done for now, or how you finished. */
function RevealedSheet({ show, done, onClose }: { show: ShowData; done: { games: GameView[]; reveals: CatchUpReveal[]; night: PaceNight | null } | null; onClose: () => void }) {
  // Each game as it reads now (the reveal refreshed it), for its place.
  const now = (x: GameView) => (show.play ?? []).find((y) => y.leagueId === x.leagueId) ?? x;
  const games = done?.games.map(now) ?? [];
  const r = done?.reveals[0];
  // The way on: the first game with a next episode (the strip lists the rest).
  const k = done ? Math.max(0, done.reveals.findIndex((x) => x.next != null)) : 0;
  const g = games[k] ?? null;
  const next = done?.reveals[k]?.next ?? null;
  const nav = useNav();
  // The next episode's move in the game's own words, opening where the game makes it (round e3b, the reveal: "Pick for Ep 7" opened a
  // pick's sheet for a betting pool).
  const nextWord: MoveWord = (g && moveWordOf(g)) ?? (g?.lineup && !g?.pick ? "lineup" : "pick");
  const stripGo = useStripGo(show);
  const due0 = stripState(show);
  const dueMove = due0 && due0.tone === "due" && due0.tag !== "Draft" ? due0 : null;
  // A replacement owed after this episode: offered beside the way on (round e3r §6: Done led nowhere while one was due).
  const owed = show.moves.find((m) => m.kind === "pickup" && games.some((x) => x.leagueId === m.leagueId)) ?? null;
  // Where it leaves you (round e3r §6): your place and how it moved, the gap, or at the end who won; alone, your best lineup.
  const where = (x: GameView): string => {
    const y = x.you!;
    // Last one standing (round e3p): standing and lasted, never a streak gap or "N so far".
    const ps = poolSeatsOf(x);
    if (ps) {
      const me = ps.find((z) => z.you);
      if (!me) return "";
      // Decided as far as everyone else has played, waiting on someone still standing (the pool's own rule): the game page's line,
      // never "Forgetter lasted to Ep 13" beside a Fan still in (the e3-fast merge's check).
      const poolWaits = ps.length > 1 ? waitingWords(show.words, x) : null;
      if (poolWaits) return `${poolWaits.lead}${poolWaits.rest ? ` · ${poolWaits.rest}` : ""}.`;
      if (ps.length === 1) return `${lastedWords(me, Math.max(x.through, me.lasted)).replace(/^./, (c) => c.toUpperCase())}.`;
      const won = howWonWords(ps, x.over);
      if (won) return `${finishWords(me, ps, won.winners)}.`;
      const standing = ps.filter((z) => z.out == null).length;
      return me.out != null ? `Out Ep ${me.out} · ${standing} still standing.` : `Still in · ${standing} standing.`;
    }
    if (x.table.length === 1) {
      const b = x.gameType === "active-roster" ? bestLineup(y, slotsOf(x)) : null;
      // (At the end the yardstick is the season's: no "so far", round e3f.)
      const sofar = x.over ? "" : " so far";
      // Alone with a bank: the bank against its start (the review of 2026-12-12: the finale's last screen said "660.").
      const bank0 = typeof x.page.facts.bank === "number" ? x.page.facts.bank : null;
      if (bank0 != null) return x.over ? `You finish on ${y.total}, ${y.total === bank0 ? "level with" : `${y.total > bank0 ? "up" : "down"} ${Math.round(Math.abs(y.total - bank0) * 10) / 10} from`} your ${bank0}.` : `Bank ${y.total}${sofar}.`;
      return b ? `${b.pct}% of possible points${sofar}.` : `${y.total}${sofar}.`;
    }
    // Round e3f: decided as far as everyone else has played, waiting on whoever is still to play (one source with the game page).
    const waits = waitingWords(show.words, x);
    if (waits) return `${waits.lead}${waits.rest ? ` · ${waits.rest}` : ""}.`;
    if (x.over) {
      const e = endingWords(x);
      if (e) return `${e}.`;
      const champ = [...x.table].sort((a, b) => a.place - b.place)[0];
      return champ?.you ? "You won." : `${champ ? `${champ.name.split(" ")[0]} won` : "It's over"} · ${finishLine(x.table, y).replace(/^Finished/, "you finished")}.`;
    }
    const was = x.was?.[y.playerId] ?? null;
    const place = placeWords(y.rank);
    const moved = was == null || was === y.place ? `Still ${place}` : was > y.place ? `Up to ${place}` : `Down to ${place}`;
    const ahead = x.table.filter((t) => t.total > y.total).sort((a, b) => a.total - b.total)[0];
    const behind = x.table.filter((t) => t.playerId !== y.playerId && t.total < y.total).sort((a, b) => b.total - a.total)[0];
    const gap = ahead ? `${Math.round((ahead.total - y.total) * 10) / 10} behind ${ahead.name.split(" ")[0]}` : behind ? `${Math.round((y.total - behind.total) * 10) / 10} ahead of ${behind.name.split(" ")[0]}` : null;
    return `${moved} of ${x.players}${gap ? ` · ${gap}` : ""}.`;
  };
  const end =
    r && g ? (
      <div data-pace-revealed={r.episode} className="flex flex-col gap-2.5">
        {/* Where it leaves you, with one game (several said it on Your night, a line each: ten games were ten lines of small print here). */}
        {games.map((x, i) =>
          x.you && games.length === 1 ? (
            <p key={x.leagueId} data-pace-where className={`text-center leading-snug ${x.over ? "type-caption text-[26px]" : "text-row font-semibold"}`}>
              {games.length > 1 ? `${x.name} · ` : ""}
              {where(x)}
              <span className="sr-only"> Through {epOf(show.words.names, done!.reveals[i]?.episode ?? r.episode)}.</span>
            </p>
          ) : null
        )}
        {next ? (
          <>
            <Btn
              tone="ink"
              wide
              data-pace-next
              onClick={() => {
                onClose();
                goToMove(g, show.header?.seasonId ?? "");
              }}
            >
              {moveLabel(nextWord, epOf(show.words.names, next))}
            </Btn>
            {owed && (
              <Btn
                wide
                data-pace-replace
                onClick={() => {
                  onClose();
                  if (owed.asYouGo) openPick({ leagueId: owed.leagueId });
                  else nav.push(`${paths.showPage(show.header?.seasonId ?? "", "waivers")}?game=${owed.leagueId}`);
                }}
              >
                {owed.text}
              </Btn>
            )}
            <button type="button" data-pace-later onClick={onClose} className="h-11 text-row font-semibold text-muted-foreground">
              Done for now
            </button>
          </>
        ) : games.every((x) => x.over) ? (
          <Btn tone="ink" wide data-pace-finished onClick={onClose}>
            See how you finished
          </Btn>
        ) : (
          // Caught up on a season still airing: you play the next one as it airs, like everyone there. A move due for it first
          // (round e3f: the Tinkerer's eve ended on Done with two replacements owed), as Tonight's strip has it.
          <>
            <p data-pace-caught-up className="text-center text-detail text-muted-foreground">
              {games.some((x) => x.waitingOn)
                ? // The season's last episode played, someone still to play theirs (never "Ep 14 is next" after a 13-episode season).
                  "Your season’s played; it waits on the rest."
                : <>You&rsquo;re caught up: {epName(show.words, r.episode + 1, "short")} is next, as it airs.</>}
            </p>
            {dueMove && (
              <Btn
                tone="ink"
                wide
                data-reveal-move={dueMove.tag}
                onClick={() => {
                  onClose();
                  stripGo(dueMove);
                }}
              >
                {dueMove.act ?? `${dueMove.tag} · ${dueMove.title}`}
              </Btn>
            )}
            {dueMove ? (
              <button type="button" data-pace-done onClick={onClose} className="h-11 text-row font-semibold text-muted-foreground">
                Done for now
              </button>
            ) : (
              <Btn tone="ink" wide data-pace-done onClick={onClose}>
                Done
              </Btn>
            )}
          </>
        )}
      </div>
    ) : null;
  return <PaceRevealScreen show={show} reveals={done?.reveals ?? null} night={done?.night} end={end} onClose={onClose} />;
}

/** You've seen the last episode (round e3r §2): who won and by how much first, then how you finished, and that anyone behind still
 *  has it hidden; the game by its own name. At any pace. */
function FinishPlate({ show, g }: { show: ShowData; g: GameView }) {
  const nav = useNav();
  const others = g.pace?.others ?? [];
  // Where someone is, as the ruler says it: through the last episode they've watched (E3: "Fan is on Episode 12" beside "through 11").
  const behind = others.filter((o) => o.week !== null) as { name: string; week: number }[];
  const line = behind.length
    ? `Hidden from ${andList(behind.map((o) => o.name))} until they finish.`
    : null;
  const table = [...g.table].sort((a, b) => a.place - b.place);
  const champ = table[0] ?? null;
  const tie = !!champ && table.filter((r) => r.place === champ.place).length > 1;
  const second = table.find((r) => r.playerId !== champ?.playerId) ?? null;
  const solo = table.length === 1;
  const youWon = !!champ?.you && !tie;
  // Last one standing (round e3p): who lasted, never a streak as points ("By -1 pt", "led all season").
  const pool = poolSeatsOf(g);
  const poolWon = pool ? howWonWords(pool, true) : null;
  const poolMe = pool ? (pool.find((x) => x.you) ?? null) : null;
  const poolYouWon = !!poolWon && !!poolMe && poolWon.winners.some((w) => w.playerId === poolMe.playerId);
  // Alone, the result is the number (round e3r check: "You finished it" repeated the ruler's line).
  const head = pool
    ? solo && poolMe
      ? lastedWords(poolMe, Math.max(g.through, poolMe.lasted)).split(" · ")[0].replace(/^./, (c) => c.toUpperCase())
      : poolYouWon
        ? poolWon!.winners.length > 1
          ? "You won · a tie"
          : "You won"
        : poolWon
          ? `${poolWon.winners.map(whoWords).join(" and ")}${poolWon.winners.at(-1)?.bot ? "," : ""} won`
          : "Finished"
    : solo && g.you
      ? `${(Math.round(g.you.total * 10) / 10).toLocaleString("en-US")} points`
      : youWon
        ? "You won"
        : champ
          ? `${champ.name.split(" ")[0]} won`
          : "Finished";
  const how = pool
    ? solo && poolMe
      ? lastedWords(poolMe, Math.max(g.through, poolMe.lasted)).split(" · ").slice(1).join(" · ") || null
      : (poolWon?.line ?? null)
    : champ && !solo
      ? howTheyWon(g, champ, second, { ep: (n) => epName(show.words, n, "short"), bot: champ.bot, tie }).replace(/^[^·]*?won by/i, "By").replace(/^[^·]*?tied for 1st/, "A tie").replace(/^[^·]*? won(?: · |$)/, "").replace(/^./, (c) => c.toUpperCase())
      : null;
  return (
    <div data-pace-finish={g.leagueId} data-finish-card className="flex flex-col gap-2 rounded-[4px] bg-plate p-3.5 text-plate-foreground shadow-plate">
      <span className="type-kicker self-start bg-good py-1 pl-[7px] pr-3.5 text-good-foreground [clip-path:polygon(0_0,100%_0,calc(100%_-_8px)_100%,0_100%)]">
        Final · {g.name}
      </span>
      <b data-finish-head className="type-caption text-[34px] leading-none">{head}</b>
      {how && <p data-finish-how className="text-[14.5px] font-semibold leading-snug">{how}</p>}
      {g.you && !solo && (pool ? !poolYouWon && poolMe && <p className="text-[14.5px] leading-snug">{finishWords(poolMe, pool, poolWon?.winners ?? [])}</p> : !youWon && <p className="text-[14.5px] leading-snug">{finishLine(table, g.you)}</p>)}
      {/* Alone: the season's points against your best lineup (round e3r §5). */}
      {solo && g.you && g.gameType === "active-roster" && (
        <p data-finish-how className="text-[14.5px] font-semibold leading-snug">
          {((y) => (y ? `${y.pct}% of possible points` : "Your season's points"))(bestLineup(g.you, slotsOf(g)))}
        </p>
      )}
      {line && <p className="text-detail leading-snug text-plate-muted">{line}</p>}
      {show.header && (
        <Btn tone="ink" wide className="mt-1" onClick={() => nav.push(paths.gamePage(show.header!.seasonId, g.leagueId))}>
          See the final
        </Btn>
      )}
    </div>
  );
}
