"use client";

// A game over many matchups (the general redesign's piece 2: docs/design-round/piece2-intent.md, piece2-pfd.md; the user, 2026-12-19:
// "I like Prime Time best, especially when we incorporate colors, show art, team logos, wherever we can"). The week's Pick'em page,
// one frame top to bottom: your line (where you stand and the one move), the standings (what must happen for you to win, then the
// race, counted game by game from the finals you've seen: lib/sports/slate-standings.ts), and the slate, a row a game in start order by
// day. A row is the matchup head at row size (team-half.tsx): each team's logo half there at its outer edge fading into its colour, the
// two colours blending under the bug in the middle; under them the couch band, who picked which side. What you pick is the only thing
// that picks: before its lock a team's field is your pick (one sheet, one move: every pick saves into the week's one answer), and the
// band and the bug open the game's own screen (/league/<league>/game/<event>); from its lock, or when you're not playing, the whole row
// opens it. Lit means yours (the field with the white rule, green once it came true); a final's loser fades; a final you haven't seen
// says "Started" and counts as still to come, so nothing here tells a result early.

import { rowsShown, someNamed } from "@/lib/game/people-named";
import { useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Check, ChevronDown, ChevronRight, TrendingUp } from "lucide-react";
import { answersApi, couches, gameAdmin, useAfterAnswers, useAfterCouch, useCouchGames, type GameQuestions, type QuestionView, type WeekGame } from "../data";
import { Btn, SkipDots } from "../ui/parts";
import { chanceFromLine, outlook, tally, type Outlook, type SlateGame, type SlatePerson } from "@/lib/sports/slate-standings";
import { pickemRace, type Race } from "@/lib/sports/race";
import { RaceChart } from "./race-chart";
import { favoriteOf } from "@/lib/sports/week-pick";
import { useNav } from "../nav";
import { paths } from "../routes";
import { Avatar, useNow } from "../ui/bars";
import { FitName } from "../ui/fit-line";
import { toast } from "../ui/toast";
import { useRecordsHeld } from "./records-held";
import { clockOf, dayOf, isOn, isOver, useGameScores } from "./scores";
import { gameName, showGames } from "./held";
import { facing } from "@/lib/team-look/colours";
import { sportOf } from "@/lib/team-look/draw";
import { SportMark } from "@/lib/team-look/view";
import { HalfLogo, blendOf } from "./team-half";
import { TeamMark } from "./parts";
import { recordWords } from "./team-field";
import { onAir, periodOf } from "./scorebug";
import { useListedGames } from "./week-picks";
import { useLookOrNull } from "../show/people-look";

/** A place as the composer's grammar says it: 1st, 2nd ("T1" was a code: l6-glance-spec.md). */
const ordinalPlace = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;

type Q = QuestionView;
type QGame = NonNullable<Q["games"]>[number];
type Picker = { id: string; name: string; you: boolean };

const sideOf = (v: unknown): string | null => (v && typeof v === "object" ? (((v as { answer?: unknown }).answer as string | undefined) ?? null) : ((v as string | undefined) ?? null));
const first = (name: string) => name.split(" ")[0];
/** The sheets saving now (a question's id). */
const saving = new Set<string>();
/** The sheet's picks to save, what to say once they are, and what Undo puts back (its toast up for `ms`). */
type SheetSave = { picks: Record<string, unknown>; said: string | null; undo: Record<string, unknown> | null; ms?: number };

/** The week's sheet question on a game: the one asked of each game, when it has more than one. */
export function slateQuestion(qs: Q[] | undefined): Q | null {
  return qs?.find((q) => q.each === "game" && (q.games?.length ?? 0) > 1 && !q.confidence) ?? null;
}

export function SlatePage({ seasonId, leagueId, episode, q, inGame, weekLabel, couchId = null }: { seasonId: string; leagueId: string; episode: number | null; q: Q; inGame: boolean; weekLabel: string; couchId?: string | null }) {
  const games = useMemo(() => q.games ?? [], [q.games]);
  const listed = useListedGames(games);
  // Opened from one of its games (the matchup's On this game, the watch along's card: `?on=<event>`): that game's row first, the rest of
  // the week open under it, the standings after (the user, 2026-12-21, on the Patriots at Chiefs: "put the NE KC game on the top row and
  // then show the other picks rather than having to tap 'see them'").
  const on = useSearchParams().get("on");
  const lead = on ? (games.find((g) => g.id === on) ?? null) : null;
  // The week's games read (their state, scores and lines): until it's in, the standings and rows wait (the slow filmstrip: drawn
  // before, they changed as finals and lines arrived).
  const ready = listed.size > 0;
  // Whose record waits for you: theirs counts a game that's held (records-held.ts).
  const recordsHeld = useRecordsHeld(games.find((g) => g.league)?.league ?? null);
  const now = useNow(false);
  const scoreOf = useGameScores();
  const after = useAfterAnswers();
  const nav = useNav();
  // Mid-week, the finals you've seen fold into one row so the game on and those to come reach the first view (PFD: nothing moves while
  // the page is open; the fold is drawn as the page opens).
  const [finalsOpen, setFinalsOpen] = useState(false);
  // A tap shows at once; the save catches up (a refusal puts it back).
  const [local, setLocal] = useState<Record<string, unknown> | null>(null);
  const saved = q.mine && typeof q.mine === "object" && !Array.isArray(q.mine) ? (q.mine as Record<string, unknown>) : {};
  const value = local ?? saved;
  // Someone on the couch who isn't playing (BACKLOG 552): the couch's picks as its rule shows them, and while it takes players, a way
  // in: Join, or a team picked on any game still open, which joins with that pick (the Call it's way: its first tap joins).
  const afterCouch = useAfterCouch();
  const client = useQueryClient();
  const joinable = useCouchGames(!inGame ? couchId : null).data?.games.find((x) => x.leagueId === leagueId) ?? null;
  const started = (g: QGame) => g.started || (!!g.startsAt && !listed.get(g.id)?.tbd && Date.parse(g.startsAt) <= now);
  // Lane 6 part 11: never Join on a week with no game left to pick (the week over offered casey a Join that picks nothing).
  const anyOpen = games.some((g) => !started(g) && !g.called);
  const weekDone = games.length > 0 && games.every((g) => { const w = listed.get(g.id); return !!g.called || (!!w && isOver(w, !scoreOf(w).open, now)); });
  const canJoin = !inGame && !!couchId && !!joinable && !joinable.ended && !joinable.lockedDown && !joinable.you?.playing && (joinable.mode === "open" || !!joinable.you?.letIn) && anyOpen;
  const [joining, setJoining] = useState(false);
  // Who's playing, for someone who isn't: the picks' people, else (picks private until each game starts: none sent) the couch's own
  // list of who's in it (the NBA live test: casey read "Nobody's playing yet" while alex and sam played).
  const players = q.people.length ? q.people.map((p) => ({ id: p.userId ?? p.playerId, name: p.name })) : (joinable?.faces ?? []).map((f) => ({ id: f.userId, name: f.name }));
  const open = (g: QGame) => (inGame || canJoin) && !started(g) && !g.called;

  // Each game's result as you've seen it: a final you haven't seen is still to come (useGameScore's test, the strip's and Home's).
  const resultOf = (g: QGame): SlateGame["result"] => {
    if (g.called) return "void";
    const w = listed.get(g.id);
    if (!w || !(w.state === "post" || w.final)) return null;
    if (!scoreOf(w).open) return null;
    const won = w.sides.find((s) => s.winner);
    return won ? won.id : w.sides.every((s) => s.score != null) ? "void" : null;
  };
  const slateGames: SlateGame[] = games.map((g) => ({ id: g.id, sides: [g.sides[0]?.id ?? "", g.sides[1]?.id ?? ""], result: resultOf(g) }));
  const people: SlatePerson[] = q.people.map((p) => {
    const picks: Record<string, string> = {};
    const a = p.you ? value : p.answer;
    if (a && typeof a === "object" && !Array.isArray(a)) for (const [k, v] of Object.entries(a as Record<string, unknown>)) if (sideOf(v)) picks[k] = sideOf(v)!;
    return { id: p.userId ?? p.playerId, name: p.you ? "You" : first(p.name), you: p.you, picks };
  });
  const finals = slateGames.filter((g) => g.result).length;
  const anyStarted = games.some(started);
  const table = tally(people, slateGames);
  const look: Outlook | null = anyStarted ? outlook(people, slateGames) : null;
  // Each team's chance to win, from the line (lib/sports/slate-standings.ts chanceFromLine): the row's insight before kickoff.
  const chanceOf = (g: QGame, w: WeekGame | null): [number, number] | null => {
    const fav = favoriteOf(w);
    if (!w || !fav) return null;
    if (fav === "even") return chanceFromLine(w.league, "even", 0);
    return chanceFromLine(w.league, fav.side === g.sides[0]?.id ? "away" : "home", Number(fav.by));
  };
  const pickersOf = (g: QGame) => {
    const m = new Map<string, Picker[]>();
    for (const p of people) {
      const side = p.picks[g.id];
      if (side) m.set(side, [...(m.get(side) ?? []), { id: p.id, name: p.name, you: p.you }]);
    }
    for (const [k, v] of m) m.set(k, [...v.filter((x) => x.you), ...v.filter((x) => !x.you)]);
    return m;
  };

  // One save at a time a sheet. What's tapped while one is on its way shows at once and goes with the next one: a thumb going down the week taps
  // faster than a save comes back, and those taps did nothing and said nothing (a tap every 450 ms, two of five picks kept). `newest`: the
  // sheet as last tapped, while a save's on its way; `waiting`: the save that goes next, the last one asked for.
  const newest = useRef<Record<string, unknown> | null>(null);
  const waiting = useRef<SheetSave | null>(null);
  const save = async (picks: Record<string, unknown>, said: string | null, undo: Record<string, unknown> | null, ms?: number) => {
    // (Saving, and not from here: a join being undone, or a page left and come back to. Nothing's taken meanwhile.)
    if (saving.has(q.id) && !newest.current) return;
    // A new move puts away the last one's toast: an Undo only ever undoes the last thing done.
    toast.dismiss();
    newest.current = picks;
    setLocal(picks);
    if (saving.has(q.id)) return void (waiting.current = { picks, said, undo, ms });
    saving.add(q.id);
    const joins = !inGame;
    let kept: GameQuestions | null = null;
    try {
      // Not playing yet: in first, then the pick (a join that fails says so and keeps nothing).
      if (joins) {
        if (!couchId || !canJoin) throw new Error("This Pick'em isn't taking players");
        setJoining(true);
        await couches.joinGame(couchId, leagueId, {});
      }
      let now: SheetSave = { picks, said, undo, ms };
      for (;;) {
        kept = await answersApi.answer(seasonId, leagueId, episode, { [q.id]: Object.keys(now.picks).length ? now.picks : null });
        if (!waiting.current) break;
        now = waiting.current;
        waiting.current = null;
      }
      const back = now.undo;
      // A pick that joined is undone whole: the pick, then the seat (human guards: a mis-tap must not leave someone in a week-long game).
      if (now.said) toast(now.said, joins ? { undo: () => void unjoin(true), quiet: true, ms: 10_000 } : back ? { undo: () => void (setFilled(null), save(back, null, null)), quiet: true, ms: now.ms } : { quiet: true });
    } catch (e) {
      const why = (e as Error).message || "";
      toast(/start|kickoff|closed|lock/i.test(why) ? "That game has started: its picks are closed." : /taking players|locked|full/i.test(why) ? why : "Your pick didn't go through. Try again.", { quiet: true });
    } finally {
      waiting.current = null;
      newest.current = null;
      if (kept) after(kept, seasonId, episode);
      if (!inGame) {
        await afterCouch().catch(() => undefined);
        setJoining(false);
      }
      setLocal(null);
      saving.delete(q.id);
    }
  };
  const reread = () => {
    void client.invalidateQueries({ queryKey: ["new-design", "answers", seasonId, leagueId] });
    void client.invalidateQueries({ queryKey: ["new-design", "games", seasonId] });
  };
  const join = async () => {
    if (!couchId || !canJoin || joining) return;
    toast.dismiss();
    setJoining(true);
    try {
      await couches.joinGame(couchId, leagueId, {});
      await afterCouch();
      reread();
      toast("You're in", { undo: () => void unjoin(false), quiet: true, ms: 10_000 });
    } catch (e) {
      toast.quiet((e as Error).message || "That didn't go through. Try again.");
    } finally {
      setJoining(false);
    }
  };
  // Undo on a join: back out exactly as before it. The pick it made goes first (while the seat can still answer), then the seat, through
  // Leave this game (a seat that joined before the week's first lock, or late and still catching up, goes whole: backstage-members.ts
  // freeSeat; the couch keeps them, since they're on it in their own right). A game of the pick's that started in between keeps them in.
  const unjoin = async (picked: boolean) => {
    if (!couchId || saving.has(q.id)) return;
    saving.add(q.id);
    setJoining(true);
    setLocal({});
    try {
      if (picked) await answersApi.answer(seasonId, leagueId, episode, { [q.id]: null });
      await gameAdmin.leave(seasonId, couchId, false, leagueId);
      setFilled(null);
      toast("Undone · you're not playing", { quiet: true });
    } catch (e) {
      const why = (e as Error).message || "";
      toast.quiet(/start|kickoff|closed|lock/i.test(why) ? "Too late to undo: that game has started" : "That didn't go through. Try again.");
    } finally {
      await afterCouch().catch(() => undefined);
      reread();
      setJoining(false);
      setLocal(null);
      saving.delete(q.id);
    }
  };
  const tapped = useRef({ on: "", at: 0 });
  const pick = (g: QGame, side: string) => {
    // A double tap does one thing: the same team again within half a second isn't a pick taken back.
    const at = Date.now();
    const twice = tapped.current.on === `${g.id}|${side}` && at - tapped.current.at < 500;
    tapped.current = { on: `${g.id}|${side}`, at };
    if (twice) return;
    const from = newest.current ?? value;
    const was = sideOf(from[g.id]);
    const next = { ...from };
    if (was === side) delete next[g.id];
    else next[g.id] = side;
    const team = listed.get(g.id)?.sides.find((s) => s.id === side)?.short ?? g.sides.find((s) => s.id === side)?.name ?? "them";
    // A first pick says nothing (the count moves); a switch or a take-back says so, with Undo; a pick that joins says you're in.
    void save(next, !inGame ? `You're in · the ${team} picked` : was === side ? "Pick taken back" : was ? `Switched to the ${team}` : null, was && inGame ? { ...from } : null);
  };

  // Your line's numbers.
  const openGames = games.filter(open);
  // With picks left, the lock that matters is the first of those (the part 11 check: "next locks Today" named a game already picked,
  // while the Games sheet said Wed): one deadline for the one move, as answers.ts's `due` gives the sheet and the push.
  const unpicked = openGames.filter((g) => !sideOf(value[g.id]));
  const nextLock = (unpicked.length ? unpicked : openGames).map((g) => g.startsAt).filter((x): x is string => !!x).sort()[0] ?? null;
  // Pick the likely winners (piece 3, docs/design-round/piece3-intent.md §6; ESPN's autofill made visible): each open game you haven't
  // picked whose line favours a side, that side, shown as its mark before the tap. A toss-up (even, or no line) gets none and stays yours.
  const leaning = openGames
    .filter((g) => !sideOf(value[g.id]))
    .map((g) => {
      const w = listed.get(g.id);
      const fav = favoriteOf(w);
      const side = typeof fav === "object" && fav ? fav.side : null;
      return { g, side, team: side ? (w?.sides.find((x) => x.id === side) ?? null) : null };
    })
    .filter((x): x is { g: QGame; side: string; team: NonNullable<typeof x.team> } => !!x.side && !!x.team);
  // After the tap the row holds its place (PFD R4: nothing moves under the reader), its marks now picked, until Undo or the next visit.
  const [filled, setFilled] = useState<typeof leaning | null>(null);
  const fill = async () => {
    // (While a pick's still saving it goes with the next save, as a pick does; a join being undone waits.)
    if (filled || (saving.has(q.id) && !newest.current) || !leaning.length) return;
    const list = leaning;
    setFilled(list);
    toast.dismiss();
    // The rows light in start order, one after another (PFD R10: in view within 600 ms), then the save and its toast.
    let next = { ...value };
    for (const { g, side } of list) {
      next = { ...next, [g.id]: side };
      setLocal(next);
      await new Promise((ok) => setTimeout(ok, 70));
    }
    const n = list.length;
    await save(next, !inGame ? `You're in · ${n} likely ${n === 1 ? "winner" : "winners"}` : `Picked ${n} likely ${n === 1 ? "winner" : "winners"}`, { ...value }, 10_000);
  };
  const fillRow = (leaning.length > 0 || filled) && (inGame || canJoin) && (
    <button
      type="button"
      data-slate-fill={filled ? "done" : leaning.length}
      onClick={() => void fill()}
      disabled={!!filled}
      className="nd-press mt-2.5 flex min-h-[60px] w-full items-center gap-3 rounded-[4px] px-3.5 py-2 text-left outline-1 -outline-offset-1 outline-edge"
    >
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          {filled ? <Check className="size-4 flex-none stroke-[3]" aria-hidden /> : <TrendingUp className="size-4 flex-none" aria-hidden />}
          <span className="text-[17px] font-bold leading-tight">{filled ? "Likely winners picked" : inGame ? "Pick the likely winners" : "Join with the likely winners"}</span>
        </span>
        {/* What it picks, before the tap: each likely winner's mark in start order, five then "+N". */}
        <span className="mt-1.5 flex items-center gap-1" aria-label={(filled ?? leaning).map((x) => x.team.short).join(", ")}>
          {(filled ?? leaning).slice(0, 5).map((x) => (
            <TeamMark key={x.g.id} abbr={x.team.abbreviation} color={x.team.color} alt={x.team.alt} size="xs" team={`team:${x.g.league ?? ""}:${x.side}`} />
          ))}
          {(filled ?? leaning).length > 5 && <span className="ml-0.5 text-detail font-semibold text-muted-foreground">+{(filled ?? leaning).length - 5}</span>}
        </span>
      </span>
      <span className="flex-none text-detail font-semibold text-muted-foreground">{gamesWord((filled ?? leaning).length)}</span>
    </button>
  );
  const mine = table.find((r) => r.you) ?? null;
  const right = mine?.points ?? 0;
  const toCome = slateGames.filter((g) => !g.result).length;

  // The week a day at a time, in start order (nothing moves as games end).
  const days: [string, QGame[]][] = [];
  for (const g of games) {
    const k = g.startsAt ? dayOf(g.startsAt) : "Time to be set";
    const d = days.find(([x]) => x === k);
    if (d) d[1].push(g);
    else days.push([k, [g]]);
  }
  // The fold holds what was final when the page drew (a game that finishes while it's open stays where it is: the check, rows moved).
  const [foldIds, setFoldIds] = useState<Set<string> | null>(null);
  // Final when it drew, shown or not: the shield's reads can land after the week's (the check: alex's finals unfolded when they did).
  const seenNow = games.filter((g) => { const w = listed.get(g.id); return !!g.called || (!!w && (w.state === "post" || w.final)); }).map((g) => g.id);
  if (ready && foldIds === null) setFoldIds(new Set(seenNow));
  const seenFinals = games.filter((g) => foldIds?.has(g.id) && resultOf(g) !== null);
  const folding = !lead && !finalsOpen && seenFinals.length > 1 && seenFinals.length < games.length;
  const without = (out: (g: QGame) => boolean) => days.map(([d, list]) => [d, list.filter((g) => !out(g))] as [string, QGame[]]).filter(([, list]) => list.length);
  const shownDays: [string, QGame[]][] = lead ? [["This game", [lead]], ...without((g) => g === lead)] : folding ? without((g) => seenFinals.includes(g)) : days;
  // Started games whose score is held from you (a final you haven't seen, or every score while you hold them).
  const heldGames = games.map((g) => listed.get(g.id)).filter((w): w is WeekGame => !!w && (w.state !== "pre" || (!!w.at && Date.parse(w.at) <= now)) && !scoreOf(w).open);
  // Every one of them waiting only for your own clock on it (or watched as if live), never the shield: said as that, and which (lane 6
  // part 64: "1 result hidden" didn't say why the week had no places).
  const catching = heldGames.length > 0 && heldGames.every((w) => ((s) => !!s.place || s.recording)(scoreOf(w)));
  // (While they may all still be on, there's no result yet: "1 result hidden" stood there with the first quarter being played.)
  const hiddenWord = `${heldGames.length} ${heldGames.every((w) => isOn(w, true, now)) ? "score" : "result"}${heldGames.length === 1 ? "" : "s"} hidden`;
  const [askShow, setAskShow] = useState(false);
  // The race game by game (lane 6 part 2, l6-graph-shape.md): the finals seen, in start order, from the 2nd on; nothing while any is
  // hidden (a graph of the seen games alone would rewrite itself on Show).
  const race = pickemRace(people, slateGames, (id) => id);
  // Each step is a game: its two logos under it, away over home, the loser faded (the main session, part 2: "Final 1 ... 2" told
  // nobody which game moved them). A tie or a called-off game keeps both.
  const raceLabels = race.steps.map((id) => {
    const w = listed.get(id);
    const won = slateGames.find((g) => g.id === id)?.result ?? null;
    if (!w) return null;
    return (
      <span key={id} className="flex flex-col items-center gap-0.5 rounded-[3px] bg-secondary p-[2px]" title={w.sides.map((x) => x.short).join(" at ")}>
        {w.sides.map((x) => (
          <TeamMark key={x.id} abbr={x.abbreviation} color={x.color} size="xs" team={`team:${w.league}:${x.id}`} className={`!size-3 !rounded-[2px] [&>svg]:hidden ${won && won !== "void" && won !== x.id ? "opacity-40" : ""}`} />
        ))}
      </span>
    );
  });
  const graph = heldGames.length === 0 && people.length > 1 && race.steps.length >= 2 ? { race, labels: raceLabels, top: race.steps.length } : null;
  const pickedOf = (id: string) => games.filter((g) => people.find((p) => p.id === id)?.picks[g.id]).length;
  // Who's picked what is news only while a game is still to start (a finished week's "all 7 picks in" asked whose, and "7 of 7" on
  // every row said nothing: part 11's cold read).
  const toPick = games.some((g) => !started(g));
  const allIn = toPick && people.every((p) => pickedOf(p.id) === games.length);
  const standings = ready && anyStarted && people.length > 0 ? <Standings table={table} look={heldGames.length ? null : look} finals={finals} total={games.length} listed={listed} games={games} graph={graph} held={catching ? "clock" : heldGames.length > 0 ? "shield" : null} pickedOf={pickedOf} allIn={allIn} counts={toPick && !allIn} /> : null;

  return (
    <div data-slate className="px-4">
      {/* Your line: where you stand and the one move. */}
      <section data-slate-line className="mt-3">
        {!inGame ? (
          // Not playing (BACKLOG 552): who is, by face, and the way in as the page's one yellow while it takes players.
          <div data-slate-watcher className="flex items-center gap-3">
            <span className="flex flex-none -space-x-1">
              {players.slice(0, 4).map((p) => (
                <span key={p.id} className="rounded-[3px] ring-2 ring-background">
                  <Avatar id={p.id} name={p.name} size={26} />
                </span>
              ))}
            </span>
            <p className="min-w-0 flex-1 text-detail text-muted-foreground">
              <b className="block text-[17px] font-semibold leading-tight text-foreground">{weekDone ? `${weekLabel} is over` : "You’re not playing"}</b>
              {lead && !heldGames.length && finals > 0 && table[0] ? (table.length === 1 ? `${table[0].name} has ${table[0].points} right of ${finals}` : `${table[0].name} leads with ${table[0].points}`) : playingWords(players.map((p) => first(p.name)), weekDone)}
            </p>
            {canJoin && (
              <Btn tone="must" data-slate-join className="h-11 flex-none px-5" disabled={joining} onClick={() => void join()}>
                {joining ? "Joining…" : "Join"}
              </Btn>
            )}
          </div>
        ) : (
          <p className="text-detail text-muted-foreground">
            {openGames.length ? (
              <span>
                <b className="type-num text-num text-foreground">{games.filter((g) => sideOf(value[g.id])).length}</b> of <b className="type-num text-foreground">{games.length}</b> picked{!anyStarted && ", a point for each right"}
              </span>
            ) : (
              // While any begun game is held: no tally (it would move on Show) and never a held final counted "to come" (lane 6 part 11:
              // "0 right of 0 · 7 games to come" on a week that was over); the held row under it carries the count.
              heldGames.length ? (
                <span className="text-[17px] font-semibold text-foreground">{toCome > heldGames.length ? `${gamesWord(toCome - heldGames.length)} to come` : `${weekLabel} over`}</span>
              ) : (
                <span>
                  {/* Over, the standings under it say so ("It's over: you won the week"): the tally alone here (the part 11 PFD: "over" twice). */}
                  <b className="type-num text-num text-foreground">{right}</b> right of {finals}{toCome ? ` · ${gamesWord(toCome)} left` : ""}
                </span>
              )
            )}
            {nextLock && (
              <span data-slate-lock className={`block ${unpicked.length ? "font-semibold text-foreground" : ""}`}>
                {!unpicked.length ? "The next one locks" : unpicked.length === games.length ? "The first locks" : unpicked.length === 1 ? "1 left, and it locks" : `${unpicked.length} left, and the first locks`} {dayOf(nextLock).replace(/^To/, "to")} at {clockOf(nextLock)}
              </span>
            )}
          </p>
        )}
        {/* Scores held: said, with the way to see them, asked first (the checks: a bare Started read as broken). */}
        {heldGames.length > 0 && (
          <div data-slate-held className="mt-1.5 flex min-h-11 flex-wrap items-center gap-x-3 text-body-small">
            {askShow ? (
              <>
                <span className="font-semibold">Show {weekLabel}&rsquo;s scores? Here and across the app</span>
                <button type="button" data-slate-show onClick={() => (setAskShow(false), showGames(heldGames, heldGames[0].league))} className="nd-press inline-flex h-11 items-center rounded-[4px] px-3 font-bold outline-1 -outline-offset-1 outline-edge">
                  Show scores
                </button>
                <button type="button" onClick={() => setAskShow(false)} className="nd-press inline-flex h-11 items-center px-1 font-semibold text-muted-foreground">
                  Keep hidden
                </button>
              </>
            ) : (
              <>
                <span className="text-muted-foreground">{catching ? `You’re behind on ${heldGames.length === 1 ? gameName(heldGames[0]) : `${heldGames.length} games`}` : hiddenWord}</span>
                <button type="button" data-slate-show-ask onClick={() => setAskShow(true)} className="nd-press inline-flex h-11 items-center font-semibold underline underline-offset-[3px]">
                  Show scores
                </button>
              </>
            )}
          </div>
        )}
        {fillRow}
      </section>
      {/* Mid-week and after, the standings come before the slate (where you stand is the question); before the first lock, after, and after
          it too when you came from one of its games. */}
      {anyStarted && !lead && standings}
      <section data-slate-games className="mt-5">
        <h2 className="type-caption text-[24px]">{weekLabel}</h2>
        {!anyStarted && openGames.length > 0 && <p className="mt-0.5 text-detail text-muted-foreground">Tap a team to pick it · % is each team&rsquo;s chance to win</p>}
        {folding && (
          <button type="button" data-slate-finals={seenFinals.length} onClick={() => setFinalsOpen(true)} className="nd-press mt-3 flex min-h-11 w-full items-center gap-2 rounded-[4px] bg-card px-3 text-left text-body-small">
            <b className="font-semibold">
              {seenFinals.length} final{seenFinals.length === 1 ? "" : "s"}
            </b>
            {inGame && <span className="min-w-0 truncate text-muted-foreground">
              · you had {seenFinals.filter((g) => { const r = resultOf(g); return r && r !== "void" && sideOf(value[g.id]) === r; }).length} right
            </span>}
            <span className="ml-auto inline-flex flex-none items-center gap-0.5 font-semibold">
              See them <ChevronRight className="size-4" aria-hidden />
            </span>
          </button>
        )}
        {!ready && <div data-wait className="mt-3 h-[100svh] animate-pulse rounded-[4px] bg-card motion-reduce:animate-none" aria-label="Loading the week's games" />}
        {ready && shownDays.map(([day, list]) => (
          <div key={day} data-slate-day={day} className="mt-3">
            <h3 className="mb-1.5 type-label text-muted-foreground">{day}</h3>
            <div className="flex flex-col gap-[3px] overflow-hidden rounded-[4px]">
              {list.map((g) => {
                const w = listed.get(g.id) ?? null;
                const s = w ? scoreOf(w) : null;
                return (
                  <SlateRow
                    key={g.id}
                    g={g}
                    w={w}
                    pick={sideOf(value[g.id])}
                    recordsHeld={recordsHeld}
                    pickers={pickersOf(g)}
                    canPick={open(g)}
                    started={started(g)}
                    held={!!w && started(g) && !!s && !s.open}
                    result={resultOf(g)}
                    chance={chanceOf(g, w)}
                    onPick={(side) => pick(g, side)}
                    onOpen={() => (g.league ?? w?.league) && nav.push(paths.matchup((g.league ?? w!.league)!, g.id))}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </section>
      {(!anyStarted || lead) && standings}
    </div>
  );
}

/** The standings: what must happen for you to win, the race game by game (yours white, the field faded: RaceChart), then a row a
 *  person (this week's points so far, a bar each; a row lights its person's line). While any result is hidden, who's in and how many
 *  each picked: no places, no zeros (l6-glance-spec.md, BACKLOG 590 (c)). */
function Standings({ table, look, finals, listed, games, graph, held, pickedOf, allIn, counts }: { table: ReturnType<typeof tally>; look: Outlook | null; finals: number; total: number; listed: Map<string, WeekGame>; games: QGame[]; graph: { race: Race; labels: (React.ReactNode | null)[]; top: number } | null; held: "clock" | "shield" | null; pickedOf: (id: string) => number; allIn: boolean; counts: boolean }) {
  const top = Math.max(1, ...table.map((r) => r.points));
  // Past eight, the six a glance shows (people-named.ts): who leads, and you with whoever is either side of you; everyone, a tap.
  const [all, setAll] = useState(false);
  const shown = table.length > 8 && !all ? rowsShown(table, (r) => r.you) : table;
  const skips = new Set(shown.flatMap((r, i) => (i > 0 && table[table.indexOf(r) - 1] !== shown[i - 1] ? [r.id] : [])));
  const [lit, setLit] = useState<string | null>(null);
  const lookOf = useLookOrNull();
  if (held) {
    // Who's in, by name with you in your place, no plate (the check: you first on a lifted row read as 1st): nothing here is built
    // from a result.
    // You first, then by name (the check: a list under "Standings" with you last read as a ranking).
    const inOrder = [...table].sort((a, b) => Number(b.you) - Number(a.you) || a.name.localeCompare(b.name));
    return (
      <section data-slate-standings="held" className="mt-5">
        <h2 className="type-caption text-[24px]">Who&rsquo;s in</h2>
        {/* Not "Standings" while held: nothing here is in order of a result (part 12's check). */}
        <p className="mt-0.5 text-detail text-muted-foreground">{allIn ? "Everyone’s picks are in · places" : "Places"} show once {held === "clock" ? "you’ve caught up" : "you show the scores"}</p>
        {/* A row each only while it says how many they've picked; else their faces and names, side by side (the critique: four names filled a
            quarter of the view). */}
        <ol className={counts ? "mt-3 flex flex-col gap-2" : "mt-2 flex flex-wrap gap-x-4 gap-y-1"}>
          {inOrder.map((r) => (
            <li key={r.id} data-slate-standing={r.you ? "you" : r.id} className="flex min-h-10 items-center gap-2.5 rounded-[3px] py-1 pl-1 pr-2">
              <span className={`rounded-[3px] ${r.you ? "outline-[1.5px] outline-offset-1 outline-white" : ""}`}>
                <Avatar id={r.id} name={r.name} size={24} />
              </span>
              <span className={`min-w-0 flex-1 truncate text-row ${r.you ? "font-bold" : "font-semibold"}`}>{r.name}</span>
              {counts && <span className="text-detail text-muted-foreground">{pickedOf(r.id)} of {games.length}</span>}
            </li>
          ))}
        </ol>
      </section>
    );
  }
  return (
    <section data-slate-standings className="mt-5">
      <h2 className="type-caption text-[24px]">Standings</h2>
      {look && <OutlookLine look={look} listed={listed} games={games} people={table.length} />}
      {graph && <RaceChart race={graph.race} caption="Right picks, game by game" unit="Right picks" top={graph.top} xLabels={graph.labels} lit={lit} onLit={setLit} />}
      <ol className="mt-3 flex flex-col gap-2">
        {shown.map((r) => (
          <li key={r.id} data-slate-standing={r.you ? "you" : r.id} className={`relative rounded-[3px] ${skips.has(r.id) ? "mt-3" : ""} ${r.you ? "chosen" : ""}`}>
            {skips.has(r.id) && <SkipDots className="-top-[17px] left-[53px]" />}
            {lit === r.id && <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] rounded-l-[3px]" style={{ background: lookOf?.colour(r.id) }} />}
            <button
              type="button"
              disabled={!graph}
              aria-pressed={graph && !r.you ? lit === r.id : undefined}
              aria-label={graph && !r.you ? `Show ${r.name}'s line` : undefined}
              onClick={() => setLit((x) => (r.you || x === r.id ? null : r.id))}
              className="nd-press grid min-h-11 w-full grid-cols-[34px_24px_minmax(0,96px)_1fr_auto] items-center gap-2 rounded-[3px] py-1 pr-2 text-left disabled:cursor-default"
            >
            <span className="type-num text-right text-num-row text-muted-foreground">{ordinalPlace(r.place)}</span>
            {/* The face carries the row's link to its line, as each line ends in its face (lane 6 part 10, both lanes: a swatch beside a
                total read as a minus sign, "— 21"); a lit row rings its face in the couch colour. */}
            <span className={`rounded-[3px] ${r.you ? "outline-[1.5px] outline-offset-1 outline-white" : lit === r.id ? "outline-2 outline-offset-1" : ""}`} style={lit === r.id && !r.you ? { outlineColor: lookOf?.colour(r.id) ?? "currentColor" } : undefined}>
              <Avatar id={r.id} name={r.name} size={24} />
            </span>
            <span className={`truncate text-row ${r.you ? "font-bold" : "font-semibold"}`}>{r.name}</span>
            {graph && <span aria-hidden />}
            <span className={`h-2.5 overflow-hidden rounded-[2px] bg-secondary ${graph ? "hidden" : ""}`} aria-hidden>
              <span className={`block h-full origin-left transition-transform duration-500 ease-out motion-reduce:transition-none [clip-path:polygon(0_0,100%_0,calc(100%-4px)_100%,0_100%)] ${r.you ? "bg-white" : lit === r.id ? "" : "bg-muted-foreground/70"}`} style={{ transform: `scaleX(${r.points / top})`, ...(lit === r.id && !r.you ? { background: lookOf?.colour(r.id) } : {}) }} />
            </span>
            <b className="type-num min-w-6 text-right text-num">{r.points}</b>
            </button>
          </li>
        ))}
      </ol>
      {table.length > 8 && (
        <button type="button" data-slate-all aria-expanded={all} onClick={() => setAll((x) => !x)} className="mt-1 inline-flex min-h-11 items-center gap-0.5 text-body-small font-semibold">
          {all ? "Show fewer" : `All ${table.length}`}
          <ChevronDown className={`size-4 ${all ? "rotate-180" : ""}`} aria-hidden />
        </button>
      )}
      {!finals && <p className="mt-1.5 text-detail text-muted-foreground">A point for each right pick, as the games finish</p>}
    </section>
  );
}

/** "What must happen for you to win", in one line: teams named with their marks. */
function OutlookLine({ look, listed, games, people }: { look: Outlook; listed: Map<string, WeekGame>; games: QGame[]; people: number }) {
  const teamOf = (game: string, side: string) => {
    const w = listed.get(game);
    const s = w?.sides.find((x) => x.id === side);
    const q = games.find((x) => x.id === game)?.sides.find((x) => x.id === side);
    return { name: s?.short ?? q?.name ?? "?", s, league: w?.league ?? null };
  };
  const place = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;
  let line: React.ReactNode;
  switch (look.kind) {
    case "over":
      line = look.place === 1 ? (look.tiedWith.length ? `It's over: you tied ${someNamed(look.tiedWith)} for 1st.` : "It's over: you won the week.") : `It's over: you finished ${place(look.place)}.`;
      break;
    case "clinched":
      line = "Whatever happens, 1st is yours.";
      break;
    case "control":
      line = `Get your last ${look.games === 1 ? "pick" : look.games} right ${look.share ? "for at least a share of 1st." : "and 1st is yours."}`;
      break;
    case "need":
      line =
        look.teams.length > 3 ? (
          `You need ${look.teams.length} games to go your way.`
        ) : (
          <>
            You need{" "}
            {look.teams.map((t, i) => {
              const x = teamOf(t.game, t.side);
              return (
                <span key={t.game} className="inline-flex items-baseline gap-1 whitespace-nowrap">
                  {i > 0 && <span className="font-normal">{i === look.teams.length - 1 ? " and " : ", "}</span>}
                  {x.s && x.league && <TeamMark abbr={x.s.abbreviation} color={x.s.color} alt={x.s.alt} size="xs" team={`team:${x.league}:${x.s.id}`} className="translate-y-1.5" />}
                  the {x.name}
                </span>
              );
            })}{" "}
            to win.
          </>
        );
      break;
    case "can":
      line = `You can still finish 1st · ${gamesWord(look.left)} left.`;
      break;
    case "out":
      // With games enough left it read as a mistake (lane 6 part 65's cold read: two behind, five to come): why.
      line = look.same ? `You can't catch 1st: too many of your picks are theirs too. Best you can do is ${place(look.best)}.` : `You can't finish 1st. Best you can do is ${place(look.best)}.`;
      break;
    case "leader":
      // Everyone level (nothing final yet): said once, never four names strung with "and" (the check, casey's page).
      line =
        look.names.length > 1 && look.names.length === people
          ? `All level · ${gamesWord(look.left)} left.`
          : `${andWords(look.names)} ${look.names.length > 1 ? "lead" : "leads"}${look.by ? ` by ${look.by}` : ""} · ${gamesWord(look.left)} left.`;
      break;
    case "early":
      line = `${look.left} games left.`;
      break;
  }
  return (
    <p data-slate-outlook={look.kind} className="mt-2 text-[17px] font-semibold leading-snug">
      {line}
    </p>
  );
}

/**
 * A game on the slate: the matchup head at row size. Two fields (each team's logo half there at its outer edge fading into its colour,
 * the colours blending under the bug), then the couch band: who picked which side, you first and ringed. Before its lock (and only
 * then) a field is your pick; the bug and the band open the game. From its lock, or for someone not playing, the whole row opens it.
 */
export function SlateRow({ g, w, pick, pickers, canPick, started, held, result, chance, onPick, onOpen, recordsHeld, bare = false, todo = false, nobody = false }: { /** Teams whose record waits for you, or null while that isn't known; none given: nobody's does. */ recordsHeld?: ReadonlySet<string> | null; g: QGame; w: WeekGame | null; pick: string | null; /** Who picked each side, or null while it isn't known yet. */ pickers: Map<string, Picker[]> | null; canPick: boolean; started: boolean; held: boolean; result: SlateGame["result"]; chance: [number, number] | null; onPick: (side: string) => void; onOpen: () => void; bare?: boolean; /** Yours is still to make (and nobody else's shows till it is). */ todo?: boolean; /** There's no couch here for anybody's picks to be of: nothing's said of them. */ nobody?: boolean }) {
  const [awayQ, homeQ] = g.sides;
  const sideOfW = (id: string) => w?.sides.find((s) => s.id === id) ?? null;
  const league = g.league ?? w?.league ?? "";
  const final = !held && !!result;
  const live = started && !held && !result && !!w && w.state === "in";
  // A row to find a game by has nothing else to say, so its score is said large.
  const large = bare && started && !held && !!w;
  const stateOf = (id: string) => (final && result !== "void" && result !== id ? "lost" : pick === id ? "lit" : "rest") as "lost" | "lit" | "rest";
  // In the colours they face each other in: two blues never meet as one (team-look/colours.ts).
  const [a, h] = ((x, y) => (x && y ? facing(x, y) : [x, y]))(sideOfW(awayQ?.id ?? ""), sideOfW(homeQ?.id ?? ""));
  const name = `${a?.short ?? awayQ.name} at ${h?.short ?? homeQ.name}`;
  const background = blendOf({ color: a?.color, state: stateOf(awayQ.id) }, { color: h?.color, state: stateOf(homeQ.id) });
  const field = (q: typeof awayQ, s: typeof a, side: "away" | "home") => {
    const away = side === "away";
    const yours = pick === q.id;
    const lost = stateOf(q.id) === "lost";
    const won = final && result === q.id;
    const pct = !started && chance ? chance[away ? 0 : 1] : null;
    const record = recordsHeld === null || recordsHeld?.has(q.id) ? null : (s?.record ?? null);
    const body = (
      <>
        <span aria-hidden className="absolute inset-0 overflow-hidden">
          <HalfLogo league={league} id={q.id} abbr={s?.abbreviation ?? q.name.slice(0, 3)} color={s?.color} alt={s?.alt} state={stateOf(q.id)} edge={away ? "left" : "right"} size={64} faded={lost} rest={!yours} lettersClass="max-[359px]:hidden" />
        </span>
        {yours && <span aria-hidden data-slate-rule className={`absolute inset-x-0 top-0 z-[1] h-[3px] ${won ? "bg-good" : "bg-white"}`} />}
        <span className={`relative flex h-full flex-col justify-center ${away ? `items-end pl-9 text-right ${bare ? "max-[359px]:pl-2.5" : ""} pr-[50px]` : `items-start pr-9 text-left ${bare ? "max-[359px]:pr-2.5" : ""} pl-[50px]`} ${lost ? "opacity-60" : ""}`}>
          {/* Whole on the narrowest phone: a long one runs over the logo, up to the row's edge, and steps down from there ("TIMBERWOLV", at 320). */}
          <span className={`type-caption flex ${bare ? "max-w-full" : "max-w-full max-[359px]:max-w-[calc(100%+26px)]"} items-center gap-1 text-[19px] leading-none text-white [text-shadow:0_1px_2px_rgba(0,0,0,.5)]`}>
            {won && !away && <Check className="size-4 flex-none stroke-[3.5]" aria-label="Won" />}
            <span className="min-w-0 flex-1">
              <FitName px={19} least={bare ? 13 : 11}>
                {s?.short ?? q.name}
              </FitName>
            </span>
            {won && away && <Check className="size-4 flex-none stroke-[3.5]" aria-label="Won" />}
          </span>
          {/* Its insight before kickoff: the record and each team's chance to win, from the line (the user, 2026-12-19). */}
          {(record || pct != null) && !held && !bare && (
            <span className="type-num mt-0.5 whitespace-nowrap text-[12.5px] text-white [text-shadow:0_1px_2px_rgba(0,0,0,.55)]">
              {record ? recordWords(record, league) : ""}
              {record && pct != null ? " · " : ""}
              {pct != null && <b className="font-extrabold text-white">{pct}%</b>}
            </span>
          )}
        </span>
      </>
    );
    const cls = "relative block h-14 min-w-0 text-left";
    if (!canPick) return <span className={cls}>{body}</span>;
    return (
      <button type="button" data-slate-pick={q.id} aria-pressed={yours} aria-label={yours ? `Your pick: the ${s?.short ?? q.name}. Tap to take it back.` : `Pick the ${s?.short ?? q.name}`} onClick={() => onPick(q.id)} className={`nd-press ${cls} focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white`}>
        {body}
      </button>
    );
  };
  // The bug runs down into the band: one dark surface that opens the game (PFD: a tap at the seam never picks).
  const Bug = canPick ? "button" : "span";
  // A row to find a game by can be any league's, so its sport's mark sits on the split, on the bug's top edge; a week's own sheet has said which it is.
  const sport = bare ? sportOf(league) : null;
  const bug = (
    <Bug {...(canPick ? { type: "button" as const, onClick: onOpen, "aria-label": `${name}: the game` } : {})} data-slate-bug className={`dark absolute bottom-0 left-1/2 top-2 z-[2] flex ${large ? "w-[88px]" : "w-16"} -translate-x-1/2 flex-col items-center justify-center ${sport ? "pt-2" : ""} bg-[rgba(6,8,12,.86)] text-center text-foreground [clip-path:polygon(6px_0,calc(100%-6px)_0,100%_100%,0_100%)] ${canPick ? "nd-press" : "pointer-events-none"}`}>
      {g.called ? (
        <b className="text-badge font-bold uppercase tracking-[0.08em]">Postponed</b>
      ) : held ? (
        <>
          {/* While it may be on: there's no picking it now. Over by the clock, there's a result to show. */}
          <b className="text-badge font-bold uppercase tracking-[0.08em] text-muted-foreground">{w && isOn(w, true) ? "Closed" : "Hidden"}</b>
          {g.startsAt && <b className="type-num text-num-row">{clockOf(g.startsAt)}</b>}
        </>
      ) : started && w ? (
        <>
          <b className={`type-num whitespace-nowrap ${large ? "text-num leading-tight" : "text-num-row"}`}>
            {w.sides[0]?.score ?? 0}-{w.sides[1]?.score ?? 0}
          </b>
          <b className={`inline-flex items-center gap-1 whitespace-nowrap text-badge font-bold uppercase tracking-[0.04em] ${live ? "text-live" : ""}`}>
            {live && <i aria-hidden className="size-1.5 flex-none animate-pulse rounded-full bg-live motion-reduce:animate-none" />}
            {final ? (result === "void" ? "Tie" : "Final") : live ? (large ? [w.clock ? periodOf(league, w.clock.period, w.clock.half, w.clock.detail).short : null, w.clock?.half ? null : w.clock?.display].filter(Boolean).join(" ") || "Live" : (w.clock?.display ?? "Live")) : "Started"}
          </b>
        </>
      ) : (
        <>
          {/* A row to find a game by (Play, search, the team pane: `bare`): its day over its time, no network. */}
          {bare && g.startsAt && <b className="text-badge font-bold uppercase tracking-[0.06em] text-muted-foreground">{bugDay(g.startsAt)}</b>}
          <b className="type-num text-num-row">{g.startsAt ? clockOf(g.startsAt) : "TBD"}</b>
          {/* One line inside the bug, however long the network ("NBA League Pass" wrapped and ran past its edges: the NBA live test). */}
          {!bare && w?.network && <span title={w.network} className="max-w-full truncate px-1.5 text-badge font-semibold text-muted-foreground">{onAir(w.network)}</span>}
        </>
      )}
    </Bug>
  );
  const seat = sport && <SportMark sport={sport} size={18} ring className="pointer-events-none absolute -top-px left-1/2 z-[3] -translate-x-1/2" />;
  const said = (p: Picker) => (p.you ? "You" : p.name);
  const face = (list: Picker[], side: "away" | "home") => (
    <span className={`flex min-w-0 items-center gap-1.5 ${side === "home" ? "justify-end" : ""}`}>
      <span className="flex flex-none gap-0.5">
        {list.slice(0, 2).map((p) => (
          <span key={p.id} className={`rounded-[3px] ${p.you ? "outline-[1.5px] outline-offset-1 outline-white" : ""}`}>
            <Avatar id={p.id} name={p.name} size={18} />
          </span>
        ))}
      </span>
      {/* Two names on one line, or one over the other where they don't fit it ("Sam · R…", at 360). On the narrowest phone neither does, and the faces say who. */}
      {list.length === 2 ? (
        <span className="min-w-0 text-left leading-[15px] max-[359px]:hidden">
          <span className="inline-block max-w-full truncate align-bottom">{said(list[0])},</span> <span className="inline-block max-w-full truncate align-bottom">{said(list[1])}</span>
        </span>
      ) : (
        <span className={`min-w-0 truncate ${list.length > 1 ? "max-[359px]:hidden" : ""}`}>{list.length > 2 ? `${said(list[0])} +${list.length - 1}` : list.length ? said(list[0]) : null}</span>
      )}
    </span>
  );
  const awayP = pickers?.get(awayQ.id) ?? [];
  const homeP = pickers?.get(homeQ.id) ?? [];
  const band = !nobody && !(bare && final && !awayP.length && !homeP.length) && (
    <span className="dark grid h-11 grid-cols-[1fr_64px_1fr] items-center bg-black/50 pl-3 pr-2 text-[12.5px] font-semibold text-white/90">
      {awayP.length || homeP.length ? face(awayP, "away") : !pickers ? <span aria-hidden /> : todo && !started && !g.called ? <span className="whitespace-nowrap font-bold text-chyron-line">Pick who wins</span> : <span className="whitespace-nowrap text-muted-foreground">{started || g.called ? "Nobody picked" : "No picks yet"}</span>}
      <span aria-hidden />
      <span className="flex min-w-0 items-center justify-end gap-1">
        {face(homeP, "home")}
        <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
      </span>
    </span>
  );
  if (!canPick)
    return (
      <button type="button" data-slate-row={g.id} data-slate-mine={pick ?? undefined} onClick={onOpen} aria-label={`${name}: the game`} className="nd-press block w-full text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white" style={{ background }}>
        <span className="relative grid grid-cols-2">
          {field(awayQ, a, "away")}
          {field(homeQ, h, "home")}
          {bug}
          {seat}
        </span>
        {band}
      </button>
    );
  return (
    <div data-slate-row={g.id} data-slate-mine={pick ?? undefined} style={{ background }}>
      <div className="relative grid grid-cols-2">
        {field(awayQ, a, "away")}
        {field(homeQ, h, "home")}
        {bug}
        {seat}
      </div>
      <button type="button" onClick={onOpen} aria-label={`${name}: the game`} className="nd-press block w-full text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white">
        {band}
      </button>
    </div>
  );
}

/** The bug's day: Today, else the weekday ("Tomorrow" overruns a 64 px bug); a game more than six days out by its date ("Jan 4": a
 *  team's next game can be weeks away, where a weekday alone would name the wrong week). */
const bugDay = (at: string) =>
  dayOf(at) === "Today"
    ? "Today"
    : Date.parse(at) - Date.now() > 6 * 86_400_000
      ? new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" })
      : new Date(at).toLocaleDateString(undefined, { weekday: "short" });

/** "1 game", "7 games" (the cold read: "7 to come" was cryptic). Left, not to come: one of them can be on now ("16 games to come" said so mid-game). */
const gamesWord = (n: number) => `${n} ${n === 1 ? "game" : "games"}`;

/** Names as a list is said: "Riley", "Riley and Sam", "Riley, Sam and Jordan". */
const andWords = (names: string[]) => (names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);

/** Who's playing, said short: "Riley and Sam are playing", "Riley, Sam and 3 more are playing", "Nobody's playing yet". */
function playingWords(names: string[], done = false): string {
  if (!names.length) return done ? "Nobody played" : "Nobody's playing yet";
  const said = someNamed(names);
  return done ? `${said} played` : `${said} ${names.length === 1 ? "is" : "are"} playing`;
}
