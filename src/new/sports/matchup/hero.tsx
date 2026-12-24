"use client";

import { playName } from "@/lib/sports/play-name";
import { useEffect, useRef, useState } from "react";
import { Check, Lock } from "lucide-react";
import { answersApi, type MatchupCouchGame, type MatchupGame, type MatchupTeam } from "../../data";
import { Avatar } from "../../ui/bars";
import { secondTap } from "../../ui/busy";
import { toast } from "../../ui/toast";
import { periodOf } from "../scorebug";
import { clockOf, dayOf } from "../scores";
import { usePickWriters, type Moment } from "./model";
import { teamsClose } from "./split-bar";
import { recordWords, teamField } from "../team-field";
import { HalfLogo } from "../team-half";
import { someNamed } from "@/lib/game/people-named";
import { startWord } from "@/lib/sports/make-game";
import { callStanding, calledSaid } from "@/lib/sports/game-glance";

// The matchup's hero (docs/design-round/matchup-spec.md: the matchup head, a pick row and the couch's picks, which before kickoff are one
// thing: the two teams ARE the pick, so each team is said once). Two sides facing, each its mark, name and record (a result: held, none),
// the couch's faces and first names on the side they picked, one a person across every couch game here; between them the moment
// (kickoff; the score and clock; held, "Started" and its time in the kickoff's own shape, never the clock). Before kickoff both sides
// rest on a quiet plate, two equal buttons (the check: they didn't read as buttons), and a tap is your pick in every couch game you're
// in on this game that asks who wins (the spec's one pick, every game it counts in); in none, it starts or joins the couch's Call it.
// Its reach and payoff are said before the tap; Undo after. Once it's final and shown, the winner's side takes the lift, its faces a
// tick each, the loser's side dims, and one line says how it went for you.
//
// docs/design-round/one-matchup-spec.md (2026-12-23): while it's open each half ends in its button, a bar in the team's own colour with
// the words of the tap on it ("Pick Eagles", then "Your pick" and "Switch to Texans"): the readers took Yes and No, further down, for
// buttons and the teams for a picture. The same head, `only` one game's picks on it, is a who-wins game's own page (one-matchup.tsx); and
// `MatchupHead` is the head with nothing to pick in it, for every other game on one matchup.

export type Picker = { userId: string; name: string; side: string; you: boolean };

/** Everyone's pick you may see, one a person (the first game's that has them: the read lists a call first). */
export function pickersOf(games: MatchupCouchGame[], meId: string): Picker[] {
  const seen = new Map<string, Picker>();
  for (const g of byKind(games))
    for (const p of g.picks) {
      const id = p.userId ?? `seat:${p.name}`;
      if (!seen.has(id)) seen.set(id, { userId: id, name: p.you || p.userId === meId ? "You" : p.name, side: p.side, you: p.you || p.userId === meId });
    }
  return [...seen.values()];
}

const SIDE_KINDS = new Set(["call", "week", "pick"]);
/** The week's Pick'em first (one sheet, one move: the slate and this screen say the same pick), then a game's own, then Call it (piece 2's
 *  checks: the head showed Call it's pick while the slate showed the Pick'em's). */
const KIND_ORDER: Record<string, number> = { week: 0, pick: 1, call: 2 };
const byKind = (games: MatchupCouchGame[]) => [...games].sort((a, b) => (KIND_ORDER[a.kind] ?? 3) - (KIND_ORDER[b.kind] ?? 3));

/** What a pick here writes to: every game you're in that asks who wins this one and is still open; in none, the couch's Call it. */
export function pickPlan(games: MatchupCouchGame[], couchId: string | null) {
  const mineIn = byKind(games).filter((g) => g.you.playing && SIDE_KINDS.has(g.kind));
  const targets = mineIn.filter((g) => g.you.open && (g.kind !== "pick" || !!g.question));
  const call = games.find((g) => g.kind === "call") ?? null;
  const viaCall = !mineIn.length && !!couchId;
  const picks = [...new Set(mineIn.map((g) => g.you.pick).filter((p): p is string => !!p))];
  return { mineIn, targets, call, viaCall, mine: picks.length === 1 ? picks[0] : (picks[0] ?? null), differ: picks.length > 1 };
}

/** "Call it", "Week 12 Pick'em", "Riley's Pick'em": a game here by what people call it. */
export function gameName(g: MatchupCouchGame, week: string | null): string {
  // Named by what you do in it (piece 3: lib/sports/play-name.ts): Who wins, Week 12 picks, a draft by its kind.
  return playName(g.kind === "week" && !g.join.on && week ? { ...g.join, on: { what: week } } : g.join);
}

/** First names, yours as You first (the user's rule: a face never says who someone is on its own); past three, how many, every name in the
 *  list under the hero (WhoPicked: lane 6 part 65, twelve on one matchup cut its names and lost its count). */
const namesOf = (faces: Picker[]) => (faces.length <= 3 ? faces.map((f) => f.name).join(" · ") : faces[0].you ? `You and ${faces.length - 1} more` : `${faces.length} people`);

/** Everyone on each side, past three of them: each face with its name, yours first, under its own half (people-named.ts's rule T4). */
function WhoPicked({ sides }: { sides: { id: string; name: string; faces: Picker[] }[] }) {
  if (!sides.some((s) => s.faces.length > 3)) return null;
  return (
    <div data-matchup-who className="mt-3 grid grid-cols-2 gap-x-4">
      {sides.map((s, k) => (
        <ul key={s.id} aria-label={`On the ${s.name}`} className={`flex flex-wrap content-start gap-x-3 gap-y-1.5 ${k ? "justify-end" : ""}`}>
          {s.faces.map((f) => (
            <li key={f.userId} className="flex items-center gap-1.5">
              <Avatar id={f.userId} name={f.name} size={20} />
              <span className={`text-detail ${f.you ? "font-bold" : "text-muted-foreground"}`}>{f.name}</span>
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
}

type SideState = "open" | "picked" | "plain" | "won" | "lost";

type Tab = "open" | "locked" | "final" | "right";

/** "Your pick", a tab out of the seam under yours' rule, the same mark in every moment: a lock once it's on, a tick once it came
 *  true. White caps on the studio's dark step, never a white fill (the No White Blocks Rule; the check: the brightest thing after the
 *  hero). */
function YourTab({ tab, away }: { tab: Tab; away: boolean }) {
  return (
    <span data-matchup-yours={tab} className={`pt-tab-out pointer-events-none absolute top-[3px] z-[2] inline-flex items-center gap-1 whitespace-nowrap bg-background px-2 text-badge font-bold uppercase leading-[18px] tracking-[0.08em] text-foreground ${away ? "right-1" : "left-3"}`}>
      {tab === "locked" && <Lock aria-hidden className="size-2.5 stroke-[3]" />}
      {tab === "right" && <Check aria-label="Right" className="size-3 stroke-[3.5] text-good" />}
      Your pick
    </span>
  );
}

/** A side of the head: the team's half of the screen in its colour, meeting the other on a slanted seam (Prime Time). Lit means yours,
 *  only ever (the cold read: lit read as "mine" before the game and "the winner" after): your field is lit with a white rule and its
 *  tab from before kickoff to the final (the rule green once it came true; a pick that lost keeps its rule and tab on its own colour,
 *  unlit). The winner is said by its tick, its faces' ticks and the score; a loser you didn't pick greys down. The couch's faces on a
 *  dark band at its foot, first names under them. */
function Side({ t, side, league, faces, recordShown, state, mine, ball, busy, tab, step, onPick, bar = "pick", slim = false }: { t: MatchupTeam; side: "away" | "home"; league: string; faces: Picker[]; recordShown: boolean; state: SideState; mine: boolean; ball: boolean; busy: boolean; tab: false | Tab; step: boolean; onPick: (() => void) | null; bar?: "pick" | "yours" | "switch"; /** Nothing to pick here (MatchupHead): no faces' foot, half the height. */ slim?: boolean }) {
  const away = side === "away";
  const dim = state === "lost";
  const rule = mine ? (state === "won" ? "bg-good" : "bg-white") : null;
  // The loser of a final fades, yours too (the user, 2026-12-19: "if someone wins, their team is faded"): yours keeps its rule and tab.
  const field = state === "picked" || (state === "won" && mine) ? "lit" : state === "lost" ? "lost" : "rest";
  // The two fields blend where they meet (the user: "split by a gradient (the colliding middle being the team colors)"): the away
  // field runs 36px past the middle under the home one, which fades in over 72px.
  const blend = "linear-gradient(90deg, transparent 0, #000 72px)";
  const body = (
    <>
      <span
        aria-hidden
        className="absolute inset-y-0 transition-[background-color] duration-200 ease-out motion-reduce:transition-none"
        style={{ background: teamField(t.color, field, step), [away ? "left" : "right"]: 0, width: "calc(100% + 36px)", ...(away ? {} : { maskImage: blend, WebkitMaskImage: blend }) }}
      />
      {/* The team's logo, half of it, at the outer edge, fading into its colour (team-half.tsx). */}
      <span aria-hidden className={`absolute inset-x-0 top-0 overflow-hidden ${slim ? "bottom-0" : onPick ? "bottom-12" : "bottom-[52px]"}`}>
        <HalfLogo league={league} id={t.id} abbr={t.abbreviation} edge={away ? "left" : "right"} size={slim ? 176 : onPick ? 212 : 188} faded={dim} rest={!mine && !onPick && !slim} />
      </span>
      {rule && <span aria-hidden data-matchup-rule className={`absolute inset-x-0 top-0 z-[1] h-[3px] ${rule}`} />}
      {tab && <YourTab tab={tab} away={away} />}
      {/* The name toward the middle, on the colour; the logo holds the outer edge. */}
      <span className={`relative z-[1] flex h-full flex-col ${away ? "items-end pl-14 pr-3.5 text-right" : "items-start pl-3.5 pr-14 text-left"} ${slim ? "pt-4" : "pt-9"}`}>
        <span className={`type-caption text-[30px] leading-[0.92] text-white [text-shadow:0_1px_3px_rgba(0,0,0,.5)] ${dim ? "opacity-60" : ""}`}>
          {ball && <span aria-label="Has the ball" className={`inline-block size-2 -translate-y-1.5 rounded-full bg-white ${away ? "mr-1.5" : "order-last ml-1.5"}`} />}
          {t.name}
          {state === "won" && <Check className="ml-1 inline size-6 -translate-y-0.5 stroke-[3.5] text-white" aria-label="Won" />}
        </span>
        <span className="mt-1.5 h-4 text-detail font-semibold tabular-nums text-white/75">
          {recordShown && t.record ? <span className="motion-safe:animate-[nd-fade-in_300ms_ease-out_both]">{recordWords(t.record, league)}</span> : null}
        </span>
      </span>
      {/* The couch on this side, on a dark band at the field's foot so small names hold on any team's colour; while it's open, over the
          button, on a shade with no edge (an empty band read as a missing part). */}
      {!slim && <span data-matchup-faces={t.id} className={`absolute inset-x-0 flex min-h-[52px] flex-col justify-center gap-1 py-1.5 ${onPick ? "bottom-12 bg-linear-to-t from-black/50 to-transparent" : "bottom-0 bg-black/35"} ${away ? "items-start pl-4 pr-10" : "items-end pl-10 pr-4"}`}>
        {/* Faces in the names' order on both sides (PFD: the home side's ringed face sat outermost while its names read "You" first). */}
        <span className={`flex gap-1 ${dim ? "opacity-60" : ""}`}>
          {faces.slice(0, faces.length > 4 ? 2 : 4).map((f) => (
            <span key={f.userId} className={`roll-in relative rounded-[3px] ${f.you ? "outline-2 outline-offset-1 outline-white" : ""}`}>
              <Avatar id={f.userId} name={f.name} size={22} />
              {state === "won" && (
                <span aria-hidden className="absolute -bottom-1 -right-1 grid size-3.5 place-items-center rounded-full bg-good text-good-foreground">
                  <Check className="size-2.5 stroke-[4]" />
                </span>
              )}
            </span>
          ))}
          {faces.length > 4 && <span aria-hidden className="grid h-[22px] place-items-center rounded-[3px] bg-black/45 px-1 text-badge font-bold tabular-nums text-white">+{faces.length - 2}</span>}
          {!faces.length && <span className="h-[22px]" />}
        </span>
        <span data-matchup-names={t.id} className="max-w-full truncate text-[12px] font-semibold text-white/85">{namesOf(faces) || " "}</span>
      </span>}
      {onPick && <PickBar t={t} away={away} bar={bar} step={step} />}
    </>
  );
  const cls = `relative block ${slim ? "h-[146px]" : onPick ? "h-[242px]" : "h-[214px]"} min-w-0 overflow-visible text-left`;
  if (!onPick) return <div data-matchup-side={t.id} className={cls}>{body}</div>;
  return (
    <button
      type="button"
      data-matchup-pick={t.id}
      aria-pressed={mine}
      aria-label={mine ? `Your pick: the ${t.name}. Tap to take it back.` : `Pick the ${t.name}`}
      disabled={busy}
      onClick={onPick}
      className={`nd-press ${cls} focus-visible:outline-2 focus-visible:outline-foreground disabled:opacity-100`}
    >
      {body}
    </button>
  );
}

/** The half's button (one-matchup-spec.md §4): the tap in words, on the team's own colour, an empty ring that ticks when it's yours. Yours
 *  picked, it says so and the other says what a tap there does. The two part on the seam's slant, as every pair of answers here does. */
function PickBar({ t, away, bar, step }: { t: MatchupTeam; away: boolean; bar: "pick" | "yours" | "switch"; step: boolean }) {
  const words = bar === "yours" ? "Your pick" : bar === "switch" ? `Switch to ${t.name}` : `Pick ${t.name}`;
  return (
    <span
      data-matchup-bar={bar}
      className={`absolute inset-x-0 bottom-0 z-[1] flex h-12 items-center justify-center gap-2 px-3 text-white transition-[background-color] duration-200 ease-out motion-reduce:transition-none ${away ? "mr-[1.5px]" : "ml-[1.5px]"}`}
      style={{ background: bar === "pick" ? teamField(t.color, "lit", step) : bar === "yours" ? "rgba(0,0,0,.42)" : teamField(t.color, "rest", step), clipPath: away ? "polygon(0 0,100% 0,calc(100% - 8px) 100%,0 100%)" : "polygon(8px 0,100% 0,100% 100%,0 100%)" }}
    >
      {bar === "yours" ? (
        <span aria-hidden className="chip-land grid size-5 flex-none place-items-center rounded-full bg-white text-black">
          <Check className="size-3.5 stroke-[4]" />
        </span>
      ) : bar === "pick" ? (
        <span aria-hidden className="size-5 flex-none rounded-full border-2 border-white/85" />
      ) : null}
      {/* On one line whatever the team's name ("Switch to Timberwolves" on a small phone): its size from its letters and half the screen. */}
      <span className={`type-caption whitespace-nowrap leading-none ${bar === "switch" ? "text-white/80" : ""}`} style={{ fontSize: `min(20px, calc((50vw - ${bar === "switch" ? 30 : 58}px) / ${(words.length * 0.47).toFixed(2)}))` }}>
        {words}
      </span>
    </span>
  );
}

/** Its stored start has passed (the lock's time, the server's), whatever the provider's state says yet. */
export const startPassed = (g: MatchupGame) => !!g.at && Date.parse(g.at) <= Date.now();

/** The head with nothing to pick in it: the two teams' halves, the score bug on their seam (every game on one matchup that isn't who
 *  wins: one-matchup.tsx). The same halves, half as tall. */
export function MatchupHead({ g, league, moment, held, recordsHeld, onOpen }: { g: MatchupGame; league: string; moment: Moment; held: boolean; recordsHeld: boolean; /** A tap anywhere on it: all of the matchup (the cold read: the teams look like the buttons they are on a who-wins page). */ onOpen: () => void }) {
  const [away, home] = g.sides;
  const winner = moment === "final" && !held ? (g.sides.find((s) => s.winner)?.id ?? null) : null;
  const step = teamsClose(away.color, home.color);
  const ball = moment === "live" && !held ? (g.live?.ball ?? null) : null;
  const props = (t: MatchupTeam, side: "away" | "home") => ({ t, side, league, faces: [], recordShown: !held && !recordsHeld, state: (winner ? (winner === t.id ? "won" : "lost") : "plain") as SideState, mine: false, ball: ball === t.id, busy: false, tab: false as const, step: step && side === "away", onPick: null, slim: true });
  return (
    <button type="button" data-matchup-head onClick={onOpen} aria-label={`${away.name} at ${home.name}: all of the matchup`} className="nd-press relative grid w-full grid-cols-2">
      <Side {...props(away, "away")} />
      <Side {...props(home, "home")} />
      <div className="pointer-events-none absolute bottom-0 left-1/2 z-[3] -translate-x-1/2 translate-y-2">
        <Middle g={g} league={league} moment={moment} held={held} />
      </div>
    </button>
  );
}

/** The moment, in the score bug on the seam: before kickoff its day and time (a step down, condensed: the check, the time outshouted
 *  the picks), once it's on the score in the wide italic black and the clock in words, at the final "Final". Held: "Started" and its
 *  time in the kickoff's own shape (one footprint, nothing that reads as a score), never the clock or a count (decisions.md
 *  2026-11-22). */
function Middle({ g, league, moment, held }: { g: MatchupGame; league: string; moment: Moment; held: boolean }) {
  const frame = "bg-background px-5 py-2 shadow-[0_8px_20px_rgba(0,0,0,.45)] [clip-path:polygon(10px_0,100%_0,calc(100%-10px)_100%,0_100%)]";
  if (moment === "pre" || held)
    return (
      <span data-matchup-when={held ? "held" : "pre"} className={`flex flex-col items-center gap-0.5 text-center ${frame}`}>
        <b className="text-badge font-bold uppercase tracking-[0.12em] text-muted-foreground">{held ? "Started" : g.at ? dayOf(g.at) : "Time to be set"}</b>
        {g.at && <b className="type-num text-num">{clockOf(g.at)}</b>}
        {!held && g.network && <span className="text-badge font-semibold text-muted-foreground">{g.network}</span>}
      </span>
    );
  const [a, h] = g.sides;
  const lose = (s: MatchupTeam) => moment === "final" && s.winner === false;
  return (
    <span data-matchup-score className={`flex flex-col items-center gap-1 text-center ${frame}`}>
      <span className="flex items-center gap-2.5">
        <b key={`a${a.score}`} className={`count-roll type-score text-[42px] ${lose(a) ? "opacity-45" : ""}`}>{a.score ?? 0}</b>
        <span aria-hidden className="h-[3px] w-2.5 rounded-full bg-muted-foreground" />
        <b key={`h${h.score}`} className={`count-roll type-score text-[42px] ${lose(h) ? "opacity-45" : ""}`}>{h.score ?? 0}</b>
      </span>
      {moment === "final" ? (
        <b className="text-[12px] font-black uppercase tracking-[0.14em]">{g.detail && /OT/i.test(g.detail) ? "Final · OT" : "Final"}</b>
      ) : (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[11.5px] font-bold">
          <i className="size-2 flex-none animate-pulse rounded-full bg-live motion-reduce:animate-none" aria-hidden />
          {liveClock(g, league)}
        </span>
      )}
    </span>
  );
}

/** The clock in words (the cold read: "Q1 4:12" wasn't read): "4:12 left · 1st quarter"; halftime as the feed says it. */
export function liveClock(g: Pick<MatchupGame, "detail">, league: string): string {
  const m = /^(\d{1,2}:\d{2})\s*-\s*(\d)(?:st|nd|rd|th)/.exec(g.detail ?? "");
  if (m) return `${m[1]} left · ${periodOf(league, Number(m[2]), false, null).words}`;
  return g.detail ?? "Live";
}

/** Where a pick went, said as done (the cold read: game names with a tick beside Take back read as buttons still to press, and nothing
 *  said it saved): "✓ Saved in Call it and Pick'em", "Saved in 3 games" past two so it never wraps; "Saving…" until it lands. Then Take
 *  back, the same small part on every pick (the shape: 32 px, a 44 px tap). */
export function Where({ names, saving, onTakeBack, here = null }: { names: string[]; saving: boolean; onTakeBack: () => void; /** On one game's own page: how many of your other games the pick counts in too. */ here?: number | null }) {
  // The week is in the top bar: here a week's Pick'em is "this week's Pick'em" (the cold read: "Pick'em" alone wasn't a game).
  const short = names.map((n, i) => (i > 0 ? n.replace(/^This week's/, "this week's") : n));
  // Two named where they fit the line beside Take back ("Week 10 picks and Who …": the live test of 12-22); they're listed under On this game.
  const both = short.join(" and ");
  const said = short.length > 2 || (short.length > 1 && both.length > 24) ? `${short.length} games` : both;
  // The couch's Who wins alone: you're in it (the cold read: "Saved in Who wins" read as the question, not a game joined).
  const alone = short.length === 1 && short[0] === "Who wins";
  return (
    <div data-matchup-where={saving ? "saving" : "saved"} className="mt-2 flex min-h-11 items-center justify-center gap-x-3 text-body-small">
      <span data-matchup-where-games={short.join("|")} className="inline-flex min-w-0 items-center gap-1 truncate font-semibold">
        {saving ? (
          <span className="text-muted-foreground">Saving…</span>
        ) : (
          <>
            <Check aria-hidden className="chip-land size-4 flex-none stroke-[3]" />
            <span className="truncate">{here !== null ? (here ? `Saved here and in ${here} other ${here === 1 ? "game" : "games"}` : "Saved") : alone ? "You're in" : `Saved in ${said}`}</span>
          </>
        )}
      </span>
      <button type="button" data-matchup-takeback onClick={onTakeBack} disabled={saving} className="nd-press relative inline-flex h-8 flex-none items-center rounded-[2px] px-2.5 text-body-small font-bold tracking-[0.03em] outline-1 -outline-offset-1 outline-edge after:absolute after:-inset-1.5 disabled:opacity-50">
        Take back
      </button>
    </div>
  );
}

export function MatchupHero({ g, league, event, moment, held, recordsHeld, games, meId, couchId, week, onChanged, only = null, waiting = null, pays = null }: { g: MatchupGame; league: string; event: string; moment: Moment; held: boolean; recordsHeld: boolean; games: MatchupCouchGame[]; meId: string; couchId: string | null; week: string | null; onChanged: () => void; /** One game's own page (one-matchup.tsx): its picks and points alone. A tap still counts in every game of yours that asks who wins this one. */ only?: string | null; /** Who's in that game with no pick yet, where its picks show. */ waiting?: { userId: string; name: string }[] | null; /** What it pays and when it closes, where who wins isn't all it asks: then how it went is the whole sheet's to say, under the head. */ pays?: string | null }) {
  const [away, home] = g.sides;
  const own = only ? (games.find((x) => x.leagueId === only) ?? null) : null;
  const every = pickPlan(games, couchId);
  const plan = own ? { ...every, mineIn: own.you.playing ? [own] : [], viaCall: false, mine: own.you.pick, differ: false } : every;
  const write = usePickWriters(league, couchId);
  // The tap shows at once (human guards: every tap answers at once); it holds until the read says the same (never a flicker back to the
  // old side between the save and the read), and a refusal puts it back.
  const [pending, setPending] = useState<{ side: string | null } | null>(null);
  const [saving, setSaving] = useState(false);
  const going = useRef(false);
  const before = moment === "pre";
  // (Its start passed while the provider still says "pre": locked, as the server is, never a button a tap is refused on.)
  const canPick = before && !startPassed(g) && !!couchId && (own ? own.you.open : plan.targets.length > 0 || plan.viaCall);
  const mine = pending ? pending.side : plan.mine;
  useEffect(() => {
    if (!pending || saving) return;
    const t = setTimeout(() => setPending(null), plan.mine === pending.side ? 0 : 8000);
    return () => clearTimeout(t);
  }, [pending, saving, plan.mine]);
  const all = pickersOf(own ? [own] : games, meId);
  const shown = pending ? [...all.filter((p) => !p.you), ...(pending.side ? [{ userId: meId, name: "You", side: pending.side, you: true }] : [])] : all;
  const facesOf = (side: string) => [...shown.filter((p) => p.side === side && p.you), ...shown.filter((p) => p.side === side && !p.you)];
  const winner = moment === "final" && !held ? (g.sides.find((s) => s.winner)?.id ?? null) : null;
  const where = plan.targets.length ? plan.targets.map((x) => gameName(x, week)) : [];
  const stateOf = (id: string): SideState => (canPick ? (mine === id ? "picked" : "open") : winner ? (winner === id ? "won" : "lost") : mine === id && !held ? "picked" : "plain");

  const pick = async (side: string | null) => {
    // A double tap is a pick, never a pick and a take-back, however quickly the first was saved.
    if (going.current || !canPick || secondTap()) return;
    going.current = true;
    // A new move puts away the last one's toast: an Undo only ever undoes the last thing done.
    toast.dismiss();
    const was = mine;
    const next = side === null || was === side ? null : side;
    setPending({ side: next });
    setSaving(true);
    const run = async (s: string | null) => {
      const jobs: Promise<unknown>[] = write.all
        ? [write.all(event, s)]
        : plan.targets.length
        ? plan.targets.map((t) =>
            t.kind === "call" ? write.call(event, home.id, s) : t.kind === "week" ? write.week(event, s) : answersApi.answer(t.seasonId, t.leagueId, t.episode, { [t.question!]: s })
          )
        : [write.call(event, home.id, s)];
      await Promise.all(jobs);
      onChanged();
    };
    try {
      await run(next);
      const team = g.sides.find((x) => x.id === next);
      // One undo a state (PFD's R10): a first pick's is Take back, on screen; a change's and a take-back's is the toast's, since Take
      // back can't put the side you had back.
      const undo = () => {
        setPending({ side: was });
        void run(was).catch(() => toast("That didn't go through. Try again.", { quiet: true }));
      };
      const old = g.sides.find((x) => x.id === was);
      if (was !== null) toast(next && team ? `Now the ${team.name}` : "Pick taken back", { undo, label: next && old ? `Back to the ${old.name}` : "Put it back", quiet: true });
    } catch (e) {
      setPending(null);
      const why = (e as Error).message || "";
      toast(/start|kickoff|closed|lock/i.test(why) ? `Locked at ${startWord(league)}` : "Your pick didn't go through. Try again.", { quiet: true });
    } finally {
      setSaving(false);
      going.current = false;
    }
  };

  // "Your pick" on your side: before kickoff, and while it's on with a lock (the cold read: live, nothing said it was still yours or
  // locked). Not held (a pick is no spoiler, but the hero then shows nothing of the game's moment) and not once it's over (the line says
  // how it went).
  // Yours in every moment (the checks: at the final a lone rule read as the header's underline); held, a pick is no spoiler, and its lock
  // stays at the final (going, it said the game was over).
  const yoursTab = (id: string): false | Tab => (mine !== id || canPick ? false : moment === "live" || (held && moment === "final") ? "locked" : moment === "final" ? (winner === id ? "right" : "final") : false);
  const paid = calledSaid(plan.mineIn.map((x) => x.you.pick), plan.mine);
  const yourResult = winner && plan.mine && !pays ? (plan.mine === winner ? "right" : "wrong") : null;
  // Live and shown, how your pick stands, in the glance's words (lane 6 part 37: the live reveal lifted the score but never said what it
  // meant for you): "You're losing · Eagles up 4".
  const standingAll = moment === "live" && !held && plan.mine ? callStanding({ answer: "side", mine: plan.mine, label: g.sides.find((s) => s.id === plan.mine)?.name ?? "", sides: g.sides.map((s) => ({ id: s.id, short: s.name, score: s.score })) }) : null;
  // One question of several says whose standing it is (the cold read: "You're winning" on a sheet of three).
  const standing = pays ? (standingAll?.replace(/^You're (winning|losing)/, "Your pick's $1") ?? null) : standingAll;
  const recordShown = !held && !recordsHeld;
  const ball = moment === "live" && !held ? (g.live?.ball ?? null) : null;
  // Two close colours (two navies, two greens): the away field takes a lighter step of its own (split-bar's rule for its halves).
  const step = teamsClose(away.color, home.color);
  const sideProps = (t: MatchupTeam, side: "away" | "home") => ({ t, side, league, faces: facesOf(t.id), recordShown, state: stateOf(t.id), mine: mine === t.id, ball: ball === t.id, busy: saving, tab: yoursTab(t.id), step: step && side === "away", bar: mine === t.id ? ("yours" as const) : mine ? ("switch" as const) : ("pick" as const) });
  return (
    <section data-matchup-hero aria-label={`${away.name} at ${home.name}`} className="px-4">
      {/* The two teams' halves edge to edge across the screen, the score bug on their seam. */}
      <div className="relative -mx-4 grid grid-cols-2">
        <Side {...sideProps(away, "away")} onPick={canPick ? () => void pick(away.id) : null} />
        <Side {...sideProps(home, "home")} onPick={canPick ? () => void pick(home.id) : null} />
        <div className="pointer-events-none absolute left-1/2 top-[100px] z-[3] -translate-x-1/2">
          <Middle g={g} league={league} moment={moment} held={held} />
        </div>
      </div>
      <WhoPicked sides={[away, home].map((t) => ({ id: t.id, name: t.name, faces: facesOf(t.id) }))} />
      {/* What a tap does, said before it: the reach and the payoff, in one line. Once picked, where it went (a tick a game as its save
          lands: counted, never "chosen") and Take back (PFD's R9, R10): changing is the other side, at rest as it was. */}
      {canPick && mine ? (
        <>
          <Where names={where.length ? where : [write.all && week ? `${week} picks` : "Call it"]} saving={saving} onTakeBack={() => void pick(null)} here={own ? plan.targets.filter((x) => x.leagueId !== own.leagueId).length : null} />
          {/* Which ones, by name (both cold reads: "3 other games" said not which). */}
          {own && plan.targets.length > 1 && <p data-matchup-also className="pb-1 text-center text-detail text-muted-foreground">{plan.targets.filter((x) => x.leagueId !== own.leagueId).map((x) => gameName(x, week)).join(" · ")}</p>}
        </>
      ) : canPick && own ? (
        // On its own page: what it pays and when it closes, once (the bug has the time).
        <p data-matchup-payoff className="mt-2 flex min-h-11 items-center justify-center text-center text-body-small text-muted-foreground">
          {pays ?? `+${own.points ?? 1} if you're right · change it until ${startWord(league)}`}
        </p>
      ) : canPick ? (
        <p data-matchup-payoff className="mt-2 flex min-h-11 flex-wrap items-center justify-center gap-x-1 text-center text-detail text-muted-foreground">
          {/* The bars say the tap; this, what it's worth and where it counts (one-matchup-spec.md: once, before the tap). */}
          {plan.viaCall ? `The couch sees your pick · +1 if you're right` : where.length > 1 ? `+${plan.targets[0]?.points ?? 1} in each of ${where.length} games if you're right` : `Counts in ${where[0]} · +${plan.targets[0]?.points ?? 1} if you're right`}
        </p>
      ) : null}
      {!!waiting?.length && (
        <p data-matchup-waiting className="pb-1 text-center text-detail text-muted-foreground">
          {canPick ? "Still to pick: " : "No pick: "}
          <b className="font-semibold text-foreground">{someNamed(waiting.map((w) => w.name))}</b>
        </p>
      )}
      {before && plan.differ && <p className="mt-1 text-center text-detail text-muted-foreground">Your picks differ between games: a tap sets them all</p>}
      {standing && (
        <p data-matchup-standing className="mt-3 text-center text-body-small">
          <b className="font-semibold">{standing}</b>
          {/* Your games here picked both sides: how many this one is for, or it speaks for a row saying the other (the critique). */}
          {plan.differ && <span className="block text-detail text-muted-foreground">{`The ${g.sides.find((s) => s.id === plan.mine)?.name}${calledSaid(plan.mineIn.map((x) => x.you.pick), plan.mine)}`}</span>}
        </p>
      )}
      {own && winner && !pays && (() => {
        const called = facesOf(winner).filter((f) => !f.you).map((f) => f.name);
        return called.length ? <p data-matchup-called className="mt-3 text-center text-row font-semibold">{`${someNamed(called)} called it${yourResult === "right" ? " too" : ""}`}</p> : null;
      })()}
      {yourResult && (
        <p data-matchup-result={yourResult} className="mt-3 text-center text-body-small">
          {yourResult === "right" ? (
            <b className="font-semibold text-good">You called it · +{own?.points ?? 1}{own ? "" : paid}</b>
          ) : (
            <span>
              You had the {g.sides.find((s) => s.id === plan.mine)?.name}{plan.differ ? calledSaid(plan.mineIn.map((x) => x.you.pick), plan.mine) : ""} · <b className="font-semibold">0 points</b>
            </span>
          )}
        </p>
      )}
    </section>
  );
}
