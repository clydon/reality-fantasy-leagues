"use client";

import { useState } from "react";
import { ChevronRight, Gamepad2 } from "lucide-react";
import { useHome, type JoinGame, type MatchupCouchGame, type MatchupGame } from "../../data";
import { JoinGameSheet, joinable } from "../../couch/join-game";
import { useNav } from "../../nav";
import { paths } from "../../routes";
import { Faces } from "../../ui/bars";
import { toast } from "../../ui/toast";
import { openMakeGame } from "../make-open";
import { SportGlanceLine } from "../glance-words";
import { TeamMark } from "../parts";
import { openSports, toTheMove } from "../sheets";
import { gameName } from "./hero";
import { surname } from "@/lib/sports/matchup-game";
import { usePickWriters, type Moment } from "./model";

// The games it's part of (docs/design-round/matchup-spec.md, a shared part): a row a couch game this game counts in, the whole list,
// never capped. Yours say your pick in it (and, once it counts and isn't held, your points); one you're not in says who's in and Join.
// The couch's Call it is this screen itself, so its row opens nothing: it says your pick, or Join carries your pick in. Start a game on
// this one comes last, before kickoff and while it's on; never on a final.

/** Start a game on this one: one name for the door before kickoff and while it's on (the check), at the page's end. */
export function StartRow({ league, leagueName, event, moment }: { league: string; leagueName: string; event: string; moment: Moment }) {
  const onCouch = !!useHome().data?.couches.length;
  if (moment === "final") return null;
  return (
    <button
      type="button"
      data-matchup-start
      onClick={() => (moment === "pre" ? openSports({ kind: "start", target: { kind: "slate", league, leagueName, event } }) : openMakeGame({ league, event }))}
      className="nd-press flex min-h-[56px] w-full items-center gap-3 border-b border-border px-4 py-2 text-left"
    >
      <Gamepad2 className="size-5 flex-none text-muted-foreground" aria-hidden />
      {/* What it starts, said (the cold read: "start what?"): a longer game for the couch on this one. */}
      <span className="min-w-0 flex-1">
        <b className="block text-row font-semibold">Start a game on this one</b>
        <span className="block truncate text-detail text-muted-foreground">{onCouch ? "Your own for the couch: pick a few, a draft, squares" : "Your own: pick a few, a draft, squares"}</span>
      </span>
      <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

/** What a game you're in still wants of you before it starts, by what the read knows (the cold read: "You're in" over nothing picked):
 *  questions unanswered, players unnamed, a bank with nothing on it. */
function toDo(x: MatchupCouchGame): string | null {
  if (x.bank) {
    const staked = (x.bank.seats.find((s) => s.you)?.bets ?? []).reduce((n, b) => n + b.stake, 0);
    return staked ? null : `${x.bank.start} to bet, nothing on it yet`;
  }
  if (x.tally) return x.tally.answered < x.tally.asked ? `${x.tally.answered} of ${x.tally.asked} picked` : null;
  return x.named && !x.named.mine.length ? "No players picked yet" : null;
}

export function MatchupGames({ g, league, event, moment, held, games, couchId, week, onChanged }: { g: MatchupGame; league: string; event: string; moment: Moment; held: boolean; games: MatchupCouchGame[]; couchId: string | null; week: string | null; onChanged: () => void }) {
  const nav = useNav();
  const write = usePickWriters(league, couchId);
  const [joining, setJoining] = useState<JoinGame | null>(null);
  const [busy, setBusy] = useState(false);
  const before = moment === "pre";
  const side = (id: string | null) => g.sides.find((s) => s.id === id) ?? null;
  const yourPick = games.find((x) => x.you.playing && x.you.pick)?.you.pick ?? null;
  if (!couchId || !games.length) return null;
  // What takes you first (piece 3, docs/design-round/piece3-intent.md 3c: the Who wins this screen is, then longer games by their next
  // lock), then yours, then what's closed to you, muted.
  const takes = (x: MatchupCouchGame) => !x.you.playing && joinable(x.join) && (before || x.games > 1);
  const ordered = [...games.filter(takes).sort((a, b) => Number(b.kind === "call") - Number(a.kind === "call") || (a.join.kickoff ?? "").localeCompare(b.join.kickoff ?? "")), ...games.filter((x) => x.you.playing), ...games.filter((x) => !x.you.playing && !takes(x))];
  const joinCall = async () => {
    if (busy || !yourPick) return;
    setBusy(true);
    try {
      await write.call(event, g.sides[1].id, yourPick);
      onChanged();
      toast(`In the Call it: the ${side(yourPick)?.name}`, { undo: () => void write.call(event, g.sides[1].id, null).then(onChanged) });
    } catch {
      toast("That didn't go through. Try again.", { quiet: true });
    } finally {
      setBusy(false);
    }
  };
  return (
    <section data-matchup-games aria-labelledby="matchup-games" className="mt-8 px-4">
      <h2 id="matchup-games" className="type-caption text-[19px]">
        On this game
      </h2>
      <div className="mt-1 divide-y divide-border border-y border-border">
        {ordered.map((x) => {
          const name = gameName(x, week);
          const pick = side(x.you.pick);
          const many = x.games > 1 ? `${x.games} games` : null;
          const here = x.kind === "call";
          const result = !held && moment === "final" && x.you.pick && g.sides.some((s) => s.winner) ? (side(x.you.pick)?.winner ? "right" : "wrong") : null;
          const line = x.you.playing ? (
            <span className="inline-flex items-center gap-1.5">
              {pick ? (
                <>
                  <TeamMark abbr={pick.abbreviation} color={pick.color} alt={pick.alt} size="xs" team={`team:${league}:${pick.id}`} />
                  <span>{pick.name}</span>
                  {before && x.kind === "pick" && toDo(x) && <span className="text-foreground">· {toDo(x)}</span>}
                </>
              ) : x.named?.mine.length ? (
                <span>Your picks: {x.named.mine.map((m) => surname(m.name)).join(", ")}</span>
              ) : x.kind === "other" ? (
                // A game this one counts in that isn't a pick of a side (Squares, a draft, an over/under; Pick a few above, by your picks):
                // you're in it, never "No pick yet", and its page says how you stand (the live tests, 2026-12-20: "Squares · No pick" for
                // someone holding 40 squares; on the NBA's, four games alex had played all said it).
                // How it stands or ended, in the words its row says everywhere else (lane 6 part 62: "You're in", under a final).
                <>{before && x.you.playing && toDo(x) ? <b className="font-semibold text-foreground">{toDo(x)}</b> : <SportGlanceLine league={league} leagueId={x.leagueId} fallback={<>You&rsquo;re in</>} />}</>
              ) : (
                <span>{before ? "No pick yet" : "No pick"}</span>
              )}
              {many && <span className="text-muted-foreground">· {many}</span>}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <Faces marks={x.join.faces.map((f) => ({ userId: f.userId, name: f.name }))} size={18} max={3} />
              <span>
                {x.join.players} playing{many ? ` · ${many}` : ""}
              </span>
            </span>
          );
          const end = x.you.playing ? (
            result ? (
              <b className={`type-num text-num tabular-nums ${result === "right" ? "text-good" : "text-muted-foreground"}`}>{result === "right" ? `+${x.points ?? 1} ${x.points === 1 || x.points == null ? "point" : "points"}` : "0 points"}</b>
            ) : !held && x.kind === "week" && x.yours != null && moment !== "pre" ? (
              <span className="type-num text-num-row tabular-nums">{x.yours} {x.yours === 1 ? "point" : "points"}</span>
            ) : null
          ) : before && here && yourPick ? (
            // Quiet text, never a button shape: before kickoff the two teams are the page's only buttons (the check). It says what
            // joining does: it carries your pick in.
            <button type="button" data-matchup-join={x.leagueId} disabled={busy} onClick={() => void joinCall()} className="nd-press -mr-1 inline-flex h-11 items-center gap-0.5 px-1 text-body-small font-bold disabled:opacity-50">
              Join with the {side(yourPick)?.name}
              <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
            </button>
          ) : before && !here && joinable(x.join) && x.games === 1 ? (
            // A game on this one alone that needs a choice to join (a team to build): its join sheet over the matchup.
            <button type="button" data-matchup-join={x.leagueId} onClick={() => setJoining(x.join)} className="nd-press -mr-1 inline-flex h-11 items-center gap-0.5 px-1 text-body-small font-bold">
              Join
              <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
            </button>
          ) : null;
          // Yours opens its page; a longer game you're not in opens its page too (the slate: Join, or a team that joins with it), never a
          // sheet of words first. A row that only opens never says Join (PFD R5).
          // A week's picks open on this game (slate.tsx `on`): its row first, the rest of the week under it. Told by its games, not its
          // kind: to someone not playing it's "other" (matchup-couch.ts), and that's who found it opening on nothing (the user, 2026-12-21).
          const at = x.games > 1 ? paths.gameOn(x.seasonId, x.leagueId, event) : paths.gamePage(x.seasonId, x.leagueId);
          const open = !here && (x.you.playing || (takes(x) && x.games > 1)) ? () => nav.push(x.kind === "week" && before && x.you.playing ? toTheMove(at, "questions") : at) : null;
          const closed = !x.you.playing && !takes(x);
          const body = (
            <>
              <span className="min-w-0 flex-1">
                <b className="block truncate text-row font-semibold">{name}</b>
                <span className="mt-0.5 block truncate text-body-small text-muted-foreground">{line}</span>
              </span>
              {end}
              {open && <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />}
            </>
          );
          return open ? (
            <button key={x.leagueId} type="button" data-matchup-game={x.leagueId} onClick={open} className="nd-press flex min-h-[60px] w-full items-center gap-3 py-2 text-left">
              {body}
            </button>
          ) : (
            <div key={x.leagueId} data-matchup-game={x.leagueId} data-matchup-game-closed={closed || undefined} className={`flex min-h-[60px] items-center gap-3 py-2 ${closed ? "opacity-60" : ""}`}>
              {body}
            </div>
          );
        })}
      </div>
      <JoinGameSheet door={couchId} game={joining} onOpenChange={(o) => (!o ? (setJoining(null), onChanged()) : undefined)} />
    </section>
  );
}
