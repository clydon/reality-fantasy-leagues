"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import type { MatchupGame, MatchupTeam } from "../../data";
import { Avatar } from "../../ui/bars";
import { toast } from "../../ui/toast";
import { Face } from "../../show/parts";
import { askResult, leaderOfAsk, partPoints } from "@/lib/sports/game-asks";
import { StartRow } from "./games";
import { useAnswerAsk, type MatchupAsk, type Moment } from "./model";
import { teamField } from "../team-field";
import { onPace, partShare, playedFromDetail, totalWords, type GameProjection } from "@/lib/sports/game-line";
import { projectedYards, type ProjectedPlayer } from "@/lib/sports/projections";
import { startWord } from "@/lib/sports/make-game";

// More picks (docs/design-round/matchup-r2-spec.md; first view: matchup-r2-first-view.md; the user, 2026-12-19: "more ways to
// predict/pick/play should be available on the screen..even if some is hidden under a collapsible section"). Beside who wins, the
// questions the game's own data offers ("More than 44 points in all?", "Who scores more in the 1st half?"), each answered in a tap: the
// pair's pick part at a smaller size, the couch's faces on each answer as they're made, Take back on the row once yours. Each is one
// quiet couch game (asks.ts), started by the first answer. One connected panel under who's favoured: its head says the payoff once;
// a fold, More ways to play, holds the rest as the same rows (most passing, rushing and receiving yards, each two players' plates, one a
// team: the most projected in this game who isn't ruled out, the server's two: ask-people.ts, or with no fair pair one player at his own
// number, his face at the row's head; the 2nd half), then Start a game on this
// one (Pick a few, a draft, Squares). Locked at kickoff; while it's on, how the total is going and each player's number so far; once
// it's over, the right answer lit and its faces ticked, "+1" or "0" for you (a most's from the engine's verdict, on the couch's read).
// Held: the faces only.

type Pending = { id: string; answer: string | null };

/** The couch's faces on one answer, yours first and ringed, and under them who they are: You first, then every first name (the user's rule:
 *  a face never says who someone is on its own; the cold read: "Sam +1" hid a name). Past three, two faces and how many more, the
 *  names on as many lines as they take (lane 6 part 65: twelve on a matchup). A size below the pair's. */
function Faces({ people, meId, ticked, part }: { people: { userId: string; name: string }[]; meId: string; ticked: boolean; part?: "faces" | "names" }) {
  const ordered = [...people.filter((p) => p.userId === meId), ...people.filter((p) => p.userId !== meId)];
  return (
    <span data-ask-faces={part ?? "both"} className={`flex max-w-full flex-col items-center gap-0.5 ${part === "names" ? "" : "min-h-5"}`}>
      {part !== "names" && <span className="flex items-center justify-center gap-1">
        {ordered.slice(0, ordered.length > 3 ? 2 : 4).map((p) => (
          <span key={p.userId} className={`roll-in relative rounded-[3px] ${p.userId === meId ? "outline-2 outline-offset-1 outline-foreground" : ""}`}>
            <Avatar id={p.userId} name={p.name} size={20} />
            {ticked && (
              <span aria-hidden className="absolute -bottom-1 -right-1 grid size-3 place-items-center rounded-full bg-good text-good-foreground">
                <Check className="size-2 stroke-[4]" />
              </span>
            )}
          </span>
        ))}
        {ordered.length > 3 && <span aria-hidden className="grid h-5 place-items-center rounded-[3px] bg-background/60 px-1 text-badge font-bold tabular-nums text-muted-foreground">+{ordered.length - 2}</span>}
      </span>}
      {part !== "faces" && ordered.length > 0 && (
        <span data-ask-names className={`max-w-full text-detail text-muted-foreground ${ordered.length > 3 ? "text-balance text-center leading-snug" : "truncate"}`}>
          {ordered.length > 3 ? ordered.map((p) => (p.userId === meId ? "You" : p.name)).join(", ").replace(/, ([^,]*)$/, " and $1") : ordered.map((p) => (p.userId === meId ? "You" : p.name)).join(" · ")}
        </span>
      )}
    </span>
  );
}

/** A player's headshot in a round crop (never a couch member's square face), their team's colour a ring round it; without one, their
 *  number. */
function PlayerFace({ p, team, className = "size-[30px]" }: { p: { label: string; jersey?: string | null; photo?: string | null }; team: MatchupTeam | null; className?: string }) {
  const ring = team?.color && /^[0-9a-f]{6}$/i.test(team.color) ? { boxShadow: `0 0 0 2px oklch(from #${team.color} clamp(0.55, l, 0.8) max(c, 0.08) h)` } : undefined;
  return p.photo ? (
    <span className="flex-none rounded-full" style={ring}>
      <Face src={p.photo} name={p.label} className={`${className} rounded-full bg-secondary`} />
    </span>
  ) : (
    <span aria-hidden className={`type-num grid ${className} flex-none place-items-center rounded-full bg-secondary text-detail text-muted-foreground tabular-nums`} style={ring}>
      {p.jersey ?? p.label.slice(0, 1)}
    </span>
  );
}

function AnswerLabel({ a, value, label, sides, number, sub, team, letters = true }: { a: MatchupAsk; value: string; label: string; sides: [MatchupTeam, MatchupTeam]; number: string | null; sub?: string | null; team: MatchupTeam | null; letters?: boolean }) {
  // A player (a most's answer): their headshot in a round crop (never a couch member's square face), surname and number (an athlete
  // is never a first name), and the number that matters now under it (their projection going in, the game's once it's on), muted.
  if (a.shape === "person") {
    const x = a.answers.find((v) => v.value === value);
    // Their team's colour as a ring round the headshot (Prime Time: colour wherever it can say something), its letters by the number.
    return (
      <span data-ask-person className="flex min-w-0 max-w-full items-center gap-2 text-left">
        <PlayerFace p={{ ...x, label }} team={team} />
        <span className="min-w-0">
          <span className="flex min-w-0 items-baseline gap-1">
            <span className="type-caption truncate text-body leading-none">{label}</span>
            {x?.jersey ? <span className="flex-none text-detail leading-none text-muted-foreground tabular-nums">#{x.jersey}</span> : null}
          </span>
          {/* Their team (its letters; the ring is its colour) and the number that matters now (the cold read: which team?). */}
          {(number || team) && <span data-ask-number className="mt-0.5 block truncate text-detail leading-none text-muted-foreground tabular-nums">{[letters ? team?.abbreviation : null, number].filter(Boolean).join(" · ")}</span>}
          {/* Against their projection (BACKLOG 551): on pace while it's on, the projection once it's over. */}
          {sub && <span data-ask-pace className="mt-1 block truncate text-detail leading-none text-muted-foreground tabular-nums">{sub}</span>}
        </span>
      </span>
    );
  }
  // A team's name alone: no mark or team colour in the panel (the shape: the pair carries the teams; nothing here may outweigh it).
  const side = a.shape === "side" ? sides.find((s) => s.id === value) : null;
  return <span className="type-caption truncate text-[18px] leading-none">{side?.name ?? label}</span>;
}

/** An answer's half (Prime Time): its inner edge on the seam's slant. Yours, one way for every kind of answer: the slate lift with
 *  the white rule along its top, green once it came true (the checks: a team-coloured answer of yours and a grey one read as two
 *  "yours"; a rule on the right answer that wasn't yours read as yours). A team's own colour is a thin edge on its outer side, on
 *  both halves alike, so it names the team and never reads as picked. Yours and wrong, it keeps its rule and loses the lift, as a losing
 *  side does in the hero (the user, 2026-12-19: "if someone wins, their team is faded"; lane 6 part 65: the wrong answer was the
 *  brighter half). */
function cellStyle(i: number, s: { yours: boolean; right: boolean; lost: boolean; edge: string | null }): React.CSSProperties {
  const shadows = [s.yours ? `inset 0 3px 0 ${s.right ? "var(--good)" : "var(--foreground)"}` : null, s.edge ? `inset ${i ? -3 : 3}px 0 0 ${s.edge}` : null].filter(Boolean);
  return {
    background: s.yours && !s.lost ? "color-mix(in oklab, var(--foreground) 13%, var(--card))" : "var(--card)",
    boxShadow: shadows.length ? shadows.join(", ") : undefined,
    clipPath: i ? "polygon(8px 0,100% 0,100% 100%,0 100%)" : "polygon(0 0,100% 0,calc(100% - 8px) 100%,0 100%)",
    marginLeft: i ? -5 : 0,
  };
}

function AskRow({ a, g, league, event, moment, held, couchId, meId, proj, players, onChanged }: { a: MatchupAsk; g: MatchupGame; league: string; event: string; moment: Moment; held: boolean; couchId: string; meId: string; proj: GameProjection | null; players: ProjectedPlayer[]; onChanged: () => void }) {
  const write = useAnswerAsk(couchId, league);
  const [pending, setPending] = useState<Pending | null>(null);
  const [saving, setSaving] = useState(false);
  const going = useRef(false);
  // Its start passed while the provider still says "pre" (an NBA tip runs minutes past its time): locked as the server is, at the
  // stored start, never buttons a tap is refused on (the NBA live test).
  const due = startPassed(g);
  const open = moment === "pre" && !a.game?.begun && !due;
  // Locked while it's on (the critique: a locked row neither said so nor answered a tap): a tap on it says so.
  const locked = (moment === "live" || (moment === "pre" && due)) && !held;
  const fromRead = a.game?.answers.find((p) => p.userId === meId)?.answer ?? null;
  const mine = pending ? pending.answer : fromRead;
  // Held on screen until the read says the same (never a flicker back between the save and the read).
  useEffect(() => {
    if (!pending || saving) return;
    const t = setTimeout(() => setPending(null), fromRead === pending.answer ? 0 : 8000);
    return () => clearTimeout(t);
  }, [pending, saving, fromRead]);
  const others = (a.game?.answers ?? []).filter((p) => p.userId !== meId);
  const people = (value: string) => [...(mine === value ? [{ userId: meId, name: "You" }] : []), ...others.filter((p) => p.answer === value)];
  // How it came out, once it's over and shown: the right answers ([] where none counted: a part tied, nobody with the stat), else
  // null. A most's is the engine's verdict on the couch's read; the total's and a part's are read off the final's line score.
  // Settled before the final (lane 6 part 60, call-settle.ts's rule): a part once it's over, a total once it's past its line.
  const partOver = !!a.periods && !a.toEnd && (g.sides[0].lines.length > a.periods[1] || (g.sides[0].lines.length === a.periods[1] && /^(halftime|half-time|end )/i.test(g.detail ?? "")));
  const early = moment === "live" && !held && (a.id === "total" ? a.line !== null && g.sides.every((s) => s.score != null) && (g.sides[0].score ?? 0) + (g.sides[1].score ?? 0) > a.line : a.shape === "side" && partOver);
  // One player at his own number: his face heads the row, his answers a number's (never settled before the final: yards can go back).
  const star = a.player ?? null;
  const result = (moment === "final" || early) && !held ? (a.shape === "person" || star ? (a.game?.result?.right ?? null) : ((r) => (r === null ? null : r === "none" ? [] : [r]))(askResult(a, g.sides))) : null;
  const [away, home] = g.sides;
  // A player's number: their projection going in (below); once it's on and shown, theirs in the game so far (0 before they've any, once
  // the box says anyone's), and at the final; held, none.
  const leaderKey = leaderOfAsk(a.id)?.key;
  const bare = (value: string) => value.replace(/^[a-z]+:/, "");
  const yardsNow = (value: string): number | null => (held || !leaderKey || g.leadersOf !== "game" ? null : (g.yards?.[leaderKey]?.[bare(value)] ?? 0));
  // Each one's projected yards in this game (Sleeper's lines, theirs by who they are), as they stand now, else as the question was made
  // with them: said going in when both have one.
  const projOf = (value: string): number | null => {
    const i = a.answers.findIndex((x) => x.value === value);
    const side = g.sides[i]?.id;
    return a.shape === "person" && side ? (projectedYards(players, side, a.answers[i].label, a.make.stat, bare(value)) ?? a.answers[i].projected ?? null) : null;
  };
  const projBoth = a.shape === "person" && a.answers.every((x) => projOf(x.value) !== null);
  // The season's numbers only where neither is projected: never one's game beside the other's season (the user, 2026-12-21).
  const bySeason = a.shape === "person" && a.answers.every((x) => projOf(x.value) === null);
  // Called off: a player it's about never got into the game (lane 6 part 63), never "0 yds" for them.
  const sat = moment === "final" && !held ? (a.game?.result?.sat ?? null) : null;
  const numberOf = (value: string): string | null => {
    if (a.shape !== "person") return null;
    if (sat?.includes(value)) return "Didn't play";
    // Going in, this game's projection (the question is this game's); with nobody projected, the season's, said so (the cold read:
    // "3,200 yds" read as this game's).
    // Said on the plate itself (the cold read: a label at the row's far end was missed and "266 yds" read as done).
    if (moment === "pre") return projBoth ? `Projected ${projOf(value)!.toLocaleString("en-US")}` : bySeason ? (a.answers.find((x) => x.value === value)?.stat ?? null) : null;
    const n = yardsNow(value);
    return n === null ? null : `${n.toLocaleString("en-US")} yds`;
  };
  // A leader's plate under their number: while it's on, where they're heading (so far plus the projection for the time left); once
  // it's over, their projection. Held, nothing.
  const played = moment === "live" && !held ? playedFromDetail(league, g.detail) : null;
  const subOf = (value: string): string | null => {
    const want = projOf(value);
    // Both plates or neither (the check: one plate projected beside one without read as one player ahead of nothing).
    if (a.shape !== "person" || !projBoth || want === null || held) return null;
    if (moment === "final") return `Projected ${want.toLocaleString("en-US")}`;
    const now = yardsNow(value);
    return moment === "live" && played !== null && now !== null ? `Projected ${onPace(want, now, played).toLocaleString("en-US")}` : null;
  };
  // One player's line under his question: whose he is and what he's projected going in and once it's over; while it's on, his number so
  // far and where it's heading. Held, never his number.
  const starTeam = star ? (g.sides.find((s) => s.id === star.team) ?? null) : null;
  const starLine = ((): string | null => {
    if (!star) return null;
    if (sat) return [starTeam?.name, "Didn't play"].filter(Boolean).join(" · ");
    const want = projectedYards(players, star.team ?? "", star.name, a.make.stat, bare(star.id)) ?? star.projected ?? null;
    const going = want === null ? null : `Projected ${want.toLocaleString("en-US")}`;
    const now = moment === "live" ? yardsNow(star.id) : null;
    if (now === null) return [starTeam?.name, going].filter(Boolean).join(" · ") || null;
    return [`${now.toLocaleString("en-US")} yds so far`, want !== null && played !== null ? `Projected ${onPace(want, now, played).toLocaleString("en-US")}` : null].filter(Boolean).join(" · ");
  })();
  // The question's projection, under it, in plain numbers (BACKLOG 551): the total's (the line's, whole), the first part's (its share
  // of each team's projected score, each team named: the cold read couldn't tell which was which); while it's on and shown, where it's
  // heading ("Projected", the stats panel's one forecast word). A forecast, never a result: it shows held too, where it's heading never does. A later part says none (its share is the first's
  // again: the cold read took the same numbers twice for a slip) until it's under way.
  const projLine = ((): string | null => {
    if (a.id === "total" && proj?.total != null) {
      const sofar = g.sides.every((s) => s.score != null) ? (g.sides[0].score ?? 0) + (g.sides[1].score ?? 0) : null;
      // Live, one forecast word as the stats panel says it (stats-panel-pfd.md A2, the check's P0): where it's heading, then kickoff's.
      return played !== null && sofar !== null ? `Projected ${onPace(proj.total, sofar, played)} · ${totalWords(proj.total, a.line)} at ${startWord(league)}` : `Projected ${totalWords(proj.total, a.line)}`;
    }
    if (a.shape === "side" && a.periods && proj?.score) {
      const part = partShare(league, a.periods, a.toEnd, played);
      if (!part) return null;
      const want = proj.score.map((x) => x * part.share);
      const pts = partPoints(a, g.sides);
      const names = g.sides.map((s) => s.name);
      if (part.played !== null && part.played > 0 && part.played < 1 && pts) return `Projected ${names[0]} ${onPace(want[0], pts[0], part.played)}, ${names[1]} ${onPace(want[1], pts[1], part.played)}`;
      return a.periods[0] === 1 ? `Projected ${names[0]} ${Math.round(want[0])}, ${names[1]} ${Math.round(want[1])}` : null;
    }
    return null;
  })();

  const answer = async (value: string | null) => {
    if (going.current || !open) return;
    going.current = true;
    // A new move puts away the last one's toast: an Undo only ever undoes the last thing done (PFD's round 2, finding 1).
    toast.dismiss();
    const was = mine;
    const next = value === null || was === value ? null : value;
    setPending({ id: a.id, answer: next });
    setSaving(true);
    const run = (v: string | null) => write({ event, team: home.id, id: a.id, answer: v, line: a.line, ...(star ? { people: [star.id], ask: a.ask } : a.shape === "person" ? { people: a.answers.map((x) => x.value), ask: a.ask } : {}) }).then(onChanged);
    try {
      await run(next);
      // One undo a state (PFD's R10): a first answer's is Take back, on the row; a change's and a take-back's is the toast's.
      if (was !== null) {
        const label = a.answers.find((x) => x.value === next)?.label;
        const back = a.answers.find((x) => x.value === was)?.label;
        toast(next && label ? (star ? `${star.name}: ${label}` : `${a.ask} ${label}`) : "Pick taken back", {
          quiet: true,
          label: next && back ? `Back to ${back}` : "Put it back",
          undo: () => {
            setPending({ id: a.id, answer: was });
            void run(was).catch(() => toast("That didn't go through. Try again.", { quiet: true }));
          },
        });
      }
    } catch (e) {
      setPending(null);
      const why = (e as Error).message || "";
      toast(/players changed/i.test(why) ? "The players changed. Pick again." : /number changed/i.test(why) ? "The number changed. Pick again." : /start|closed|lock/i.test(why) ? `Locked at ${startWord(league)}` : "That didn't go through. Try again.", { quiet: true });
    } finally {
      setSaving(false);
      going.current = false;
    }
  };

  // While it's on, how the total is going (a score: held, nothing); a part once it's over, its score (a part to the end, the 2nd half,
  // is over only at the final).
  const word = a.ask.match(/ (\w+) in all\?$/)?.[1] ?? "points";
  const partScore = partPoints(a, g.sides);
  const total =
    moment !== "live" || held
      ? null
      : a.id === "total" && g.sides.every((s) => s.score != null)
        ? `${(away.score ?? 0) + (home.score ?? 0)} ${(away.score ?? 0) + (home.score ?? 0) === 1 ? word.replace(/s$/, "") : word} so far`
        : partOver && partScore
          ? `${partScore[0]}–${partScore[1]} after the ${a.make.words.label.toLowerCase()}`
          : null;
  // Why it was right, on its plate: the total's and a part's score; a most's number is on every plate already (the game's), so only
  // where the read hasn't the right one's, the verdict's.
  const outcome =
    result === null
      ? null
      : a.id === "total"
        ? `${(away.score ?? 0) + (home.score ?? 0)} ${early ? "so far" : "in all"}`
        : star
          ? a.game?.result?.value != null
            ? `${a.game.result.value.toLocaleString("en-US")} yds`
            : null
        : a.shape === "person"
          ? result.some((r) => numberOf(r)) || a.game?.result?.value == null
            ? null
            : `${a.game.result.value.toLocaleString("en-US")}${/yards$/.test(a.ask.replace(/\?$/, "")) ? " yds" : ""}`
          : partScore
            ? // The side that took it, its own points first ("10–3" on the Chiefs' plate, never "3–10").
              result[0] === home.id
              ? `${partScore[1]}–${partScore[0]}`
              : `${partScore[0]}–${partScore[1]}`
            : null;
  // Its point comes with the final; settled before it, Right or Wrong alone.
  const won = !!mine && !!result?.includes(mine);
  const you = result && result.length && mine ? (early ? (won ? "Right" : "Wrong") : won ? "+1 point" : "0 points") : null;
  const nobody = result === null ? null : sat ? "Called off" : !result.length ? (a.shape === "side" ? "Tied" : "No one") : !mine && !(a.game?.answers ?? []).some((p) => result.includes(p.answer)) ? "No one" : null;
  return (
    <div data-ask-row={a.id} data-ask-mine={mine ?? undefined} className="pb-7 pt-6">
      <div className="flex min-h-9 items-center gap-2">
        {star && (
          <span data-ask-star={star.id} className="mr-1 flex flex-none">
            <PlayerFace p={{ label: star.name, jersey: star.jersey, photo: star.photo }} team={starTeam} className="size-10" />
          </span>
        )}
        <span className="min-w-0 flex-1">
          <b data-ask-question className="block text-row font-semibold leading-tight">{a.ask}</b>
          {(starLine ?? projLine) && <span data-ask-projected className="mt-1 block text-detail text-muted-foreground tabular-nums">{starLine ?? projLine}</span>}
        </span>
        {open && mine ? (
          <button type="button" data-ask-takeback onClick={() => void answer(null)} disabled={saving} className="nd-press relative inline-flex h-8 flex-none items-center rounded-[2px] px-2.5 text-body-small font-bold italic tracking-[0.03em] outline-1 -outline-offset-1 outline-edge after:absolute after:-inset-1.5 disabled:opacity-50">
            Take back
          </button>
        ) : you ? (
          <b data-ask-result={won ? "right" : "wrong"} className={`flex-none ${won && !early ? "type-score text-[19px] text-good" : `text-body-small font-semibold ${won ? "text-good" : "text-muted-foreground"}`}`}>{you}</b>
        ) : open && a.shape === "person" ? (
          // A leader's number going in is the season's, said once on the row as the figures' label (the cold reads: "3,200 yds" read
          // as this game's; "This season" read as the question's).
          bySeason ? <span data-ask-season className="flex-none text-detail text-muted-foreground">Season yds so far</span> : null
        ) : nobody ? (
          <span data-ask-result="nobody" className="flex-none text-detail text-muted-foreground">{nobody}</span>
        ) : total ? (
          <span data-ask-progress className="flex-none text-body-small font-semibold tabular-nums">{total}</span>
        ) : null}
      </div>
      {/* Two equal answers in one connected pair, two halves on the seam's slant (the No White Blocks Rule: a lift, never a white plate). */}
      <div className="mt-2 grid grid-cols-2 gap-[3px]">
        {a.answers.map((x, i) => {
          const yours = mine === x.value;
          const right = result !== null && result.includes(x.value);
          const lost = result !== null && !right;
          // The answer's team (a leader's is their side's: the read lists the away team's leader first), for its edge or its ring.
          const team = a.shape === "side" ? g.sides.find((s) => s.id === x.value) : a.shape === "person" ? (g.sides[i] ?? null) : null;
          // An open answer shows it's a button (the cold read: flat boxes, an unanswered row a blank table): a hairline edge at rest.
          const edge = open && !yours ? "outline-1 -outline-offset-1 outline-edge/60" : "";
          const cls = `relative flex min-h-[58px] flex-col items-center justify-center ${a.shape === "person" ? "gap-1" : "gap-1.5"} px-3 py-2.5 text-center transition-[background-color,box-shadow,opacity] duration-200 ${!lost ? "" : yours && !held ? "[&>*]:opacity-60" : "opacity-55"} ${a.shape === "person" ? "!justify-start" : ""} ${edge}`;
          const ok = (c: string | null | undefined) => !!c && /^[0-9a-f]{6}$/i.test(c);
          const style = cellStyle(i, { yours: yours && !held, right, lost, edge: a.shape === "side" && ok(team?.color) ? teamField(team!.color, "lit") : null });
          const body = (
            <>
              <span className="relative flex min-w-0 max-w-full items-center justify-center gap-1.5">
                <AnswerLabel a={a} value={x.value} label={x.label} sides={g.sides} number={numberOf(x.value)} sub={subOf(x.value)} team={a.shape === "person" ? (team ?? null) : null} letters={!(moment === "pre" && projBoth)} />
                {right && <Check className="size-4 flex-none stroke-[3] text-good" aria-label="Right" />}
                {/* One player's line keeps its words whole at the final, its tick beside them: the faces under it, as a player's plate has them. */}
                {a.shape !== "person" && !(star && result) && <Faces people={people(x.value)} meId={meId} ticked={right} part="faces" />}
              </span>

              {/* Why it was right, on it ("51 in all", "13–10"): the row's end says only what it was worth to you. */}
              {right && outcome && <span data-ask-outcome className="text-detail font-semibold tabular-nums">{outcome}</span>}
              <Faces people={people(x.value)} meId={meId} ticked={right} part={a.shape === "person" || (star && result) ? undefined : "names"} />
            </>
          );
          return open ? (
            <button
              key={x.value}
              type="button"
              data-ask-answer={x.value}
              aria-pressed={yours}
              aria-label={yours ? `Your answer: ${x.label}. Tap to take it back.` : `${a.ask} ${x.label}`}
              disabled={saving}
              onClick={() => void answer(x.value)}
              className={`nd-press ${cls} focus-visible:outline-2 focus-visible:outline-foreground disabled:opacity-100`}
              style={style}
            >
              {body}
            </button>
          ) : locked ? (
            <button key={x.value} type="button" data-ask-answer={x.value} aria-disabled onClick={() => toast.quiet(`Locked at ${startWord(league)}`)} className={cls} style={style}>
              {body}
            </button>
          ) : (
            <div key={x.value} data-ask-answer={x.value} className={cls} style={style}>
              {body}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Its stored start has passed (the lock's time, the server's), whatever the provider's state says yet. */
const startPassed = (g: MatchupGame) => !!g.at && Date.parse(g.at) <= Date.now();

/**
 * The panel: before kickoff the open questions (the total, the 1st half), then the fold with the rest and Start a game on this one;
 * once it's begun, only the questions someone answered (an unanswered offer is nothing to look at), folded or not, and no fold. Solo
 * or with nothing offered, nothing.
 */
export function MorePicks({ g, league, leagueName, event, moment, held, asks, couchId, meId, proj, players, onChanged }: { g: MatchupGame; league: string; leagueName: string; event: string; moment: Moment; held: boolean; asks: MatchupAsk[]; couchId: string | null; meId: string; proj: GameProjection | null; players: ProjectedPlayer[]; onChanged: () => void }) {
  const [folded, setFolded] = useState(true);
  const fold = useRef<HTMLDivElement>(null);
  // Opened at the view's bottom edge, its first row would land out of sight: brought into view (PFD's round 2, finding 8).
  useEffect(() => {
    if (!folded) (fold.current?.firstElementChild ?? fold.current)?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [folded]);
  const due = moment === "pre" && startPassed(g);
  const before = moment === "pre" && !due;
  const rows = before ? asks.filter((a) => !a.folded) : asks.filter((a) => (a.game?.answers.length ?? 0) > 0);
  const inFold = before ? asks.filter((a) => a.folded) : [];
  if (!couchId || (!rows.length && !inFold.length)) return null;
  return (
    // No outer box (the shape: the answers are outlined already; a box would nest them): the page's list, hairlines between.
    <section data-more-picks aria-labelledby="more-picks" className="mx-4 mt-8">
      <div className="flex items-baseline justify-between gap-3 border-b border-border pb-2">
        <h2 id="more-picks" className="type-caption text-[19px]">
          More picks
        </h2>
        {before ? <span className="text-detail text-muted-foreground">Tap an answer · +1 if right</span> : (moment === "live" || due) && !held ? <span data-more-locked className="text-detail text-muted-foreground">{`Locked at ${startWord(league)}`}</span> : null}
      </div>
      <div className="divide-y divide-border">
        {rows.map((a) => (
          <AskRow key={a.id} a={a} g={g} league={league} event={event} moment={moment} held={held} couchId={couchId} meId={meId} proj={proj} players={players} onChanged={onChanged} />
        ))}
      </div>
      {before && (
        <div className="border-y border-border">
          <button type="button" data-more-ways aria-expanded={!folded} onClick={() => {
              toast.dismiss();
              setFolded((f) => !f);
            }} className="nd-press flex min-h-14 w-full items-center gap-2 text-left">
            <span className="type-caption min-w-0 flex-1 text-[19px] font-black italic">More ways to play</span>
            <ChevronDown aria-hidden className={`size-5 flex-none text-muted-foreground transition-transform duration-200 motion-reduce:transition-none ${folded ? "" : "rotate-180"}`} />
          </button>
          {!folded && (
            <div ref={fold} data-more-ways-open className="border-t border-border motion-safe:animate-[nd-fade-in_200ms_ease-out_both]">
              {inFold.length > 0 && (
                <div className="divide-y divide-border">
                  {inFold.map((a) => (
                    <AskRow key={a.id} a={a} g={g} league={league} event={event} moment={moment} held={held} couchId={couchId} meId={meId} proj={proj} players={players} onChanged={onChanged} />
                  ))}
                </div>
              )}
              {/* Last: a longer game on this one (Pick a few, a draft, Squares). */}
              <div className={`-mx-4 ${inFold.length ? "border-t border-border" : ""}`}>
                <StartRow league={league} leagueName={leagueName} event={event} moment={moment} />
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
