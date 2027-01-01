"use client";

// A game before its first result (round e2r: docs/design-round/e2r-spec.md, e2r-first-view.md). Two parts of its page:
//   RulePics  the rule it's played by, as the setup's own pictures (gallery-bold/pictures.tsx) drawn from the page's facts, in place
//             of the chips' capitals (R3);
//   WhoIsIn   who's in, in place of a place and a score: the couch's faces, who's still to join by name, computer players marked as
//             ours; alone, the score you're playing for (R1, R4).
// Both read only the game's page and the show's people: nothing here is a result.

import { Bot, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import type { GameView } from "@/lib/game/game-view";
import { has } from "@/lib/game/game-page/compile";
import type { ShowData } from "../screens/show-space";
import { BankHero, Pic, PicBracket, PicCaptain, PicCoop, PicKnock, PicLives, PicParlay, PicProvider, PicRace, PicTeams, PicTimes, PicTraitors, SEAT_COLOURS, type PicCtx } from "../couch/gallery-bold/pictures";
import { PersonTile } from "./people-look";
import { useSay } from "./say";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The pictures' world on a game page: its seats (people, then computer players), its episodes from its start, the show's words. */
export function picWorld(show: ShowData, wg: GameView): PicCtx {
  // The whole couch (who's in, then who's still to join, then computer players): a picture of teams or a cut counts everyone it'll have.
  const rows = wg.table;
  const inIds = new Set(rows.map((r) => r.userId).filter(Boolean) as string[]);
  const notIn = show.solo ? [] : (show.people ?? []).filter((x) => !inIds.has(x.userId)).map((x) => ({ id: x.userId, name: x.name, you: false, bot: false }));
  const seats = [...rows.filter((r) => !r.bot).map((r) => ({ id: r.playerId, name: r.name, you: r.playerId === wg.you?.playerId, bot: false })), ...notIn, ...rows.filter((r) => r.bot).map((r) => ({ id: r.playerId, name: r.name, you: false, bot: true }))];
  const couch = seats.map((x, i) => ({ ...x, colour: SEAT_COLOURS[i % SEAT_COLOURS.length] }));
  const from = typeof wg.from === "number" ? wg.from : 1;
  const total = show.header?.episodeCount ?? null;
  const to = typeof total === "number" ? total : from + 11;
  const eps = Array.from({ length: Math.max(1, Math.min(20, to - from + 1)) }, (_, i) => from + i);
  const words = show.words as unknown as { episode?: string; person?: string; people?: string; group?: string };
  return {
    couch,
    faces: [],
    eps,
    more: total == null,
    stageAt: null,
    stageName: null,
    groups: [],
    perOne: null,
    ep: (words.episode ?? "episode").toLowerCase(),
    person: (words.person ?? "castaway").toLowerCase(),
    people: (words.people ?? "castaways").toLowerCase(),
    group: (words.group ?? "tribe").toLowerCase(),
    bets: [],
  } as PicCtx;
}

/** The rule's pictures, most defining first (how you win when it isn't the plain total, then a twist or a way to bet): at most two. */
export function rulePicsOf(wg: GameView, roles: { name: string; count: number } | null): { key: string; node: ReactNode }[] {
  const f = wg.page.facts;
  const rank = wg.page.rank;
  const out: { key: string; node: ReactNode }[] = [];
  if (rank === "race" || f.raceTo) out.push({ key: "race", node: <PicRace to={f.raceTo ?? 50} counted={0} /> });
  if (rank === "coop") out.push({ key: "coop", node: <PicCoop lives={f.lives ?? 3} saves="one" /> });
  // The buyback with it, as the rule has it (E3: "no way back in" on a game that buys back once before the merge).
  else if (f.lives) {
    const bb = wg.twists?.pool?.buybacks ?? null;
    out.push({ key: "lives", node: <PicLives lives={f.lives} mulligans={f.mulligans ?? 0} buyback={bb?.of ?? (has(wg.page, "move", "buyback") ? 1 : 0)} cost={bb?.cost ?? 0} /> });
  }
  if (f.cut) out.push({ key: "cut", node: <PicKnock at={f.cut.phase ? "phase" : f.cut.episode ? "episode" : "every"} every={f.cut.every ?? 1} out={f.cut.out ?? 1} oneLeft="ends" /> });
  if (f.playoffs) out.push({ key: "playoffs", node: <PicBracket playoffs={f.playoffs} /> });
  if (f.teams) out.push({ key: "teams", node: <PicTeams of={f.teams} made="draw" score="mean" /> });
  if (has(wg.page, "badge", "role")) out.push({ key: "roles", node: <PicTraitors count={roles?.count ?? 1} name={roles?.name ?? "Traitor"} mates /> });
  // (With bonus bets each episode the bank is where you start, never all you bet with: the review of 2026-12-12.)
  if (f.bank != null && (f.bank || f.bankBonus)) out.push({ key: "bank", node: <BankHero n={f.bank} line={f.bankBonus ? `to start, and ${f.bankBonus} bonus bets each episode` : "to bet with, all season"} /> });
  if (f.parlays?.length) out.push({ key: "parlay", node: <PicParlay times={f.parlays[0].times ?? 2} /> });
  if (f.times) out.push({ key: "times", node: <PicTimes when={f.times.phase ? "phase" : f.times.episode ? "episode" : "finale"} x={f.times.times} at={f.times.episode ?? null} /> });
  if (f.captainTimes) out.push({ key: "captain", node: <PicCaptain times={f.captainTimes} /> });
  // A question's own rule (its rider): the pot that rolls over, the points split, worth less the later you call it.
  const q = wg.page.questions.find((x) => x.riders.some((r) => ["rollover", "share", "shrink"].includes(r.kind)));
  const rider = q?.riders.find((r) => ["rollover", "share", "shrink"].includes(r.kind)) ?? null;
  if (q && rider) out.push({ key: rider.kind, node: <PotPic kind={rider.kind} value={rider.value} points={q.points ?? 1} /> });
  return out.slice(0, 2);
}

/** A pot's rule as its tokens (the setup's Pic grammar): three episodes' worth growing, split, or shrinking. */
function PotPic({ kind, value, points }: { kind: string; value: string | null; points: number }) {
  const n = Math.max(1, points);
  const tokens = kind === "rollover" ? [n, n * 2, n * 3] : kind === "shrink" ? [n, Math.max(1, n - 1), Math.max(1, n - 2)] : [n];
  const cap =
    kind === "rollover"
      ? `${plural(n, "point")} a right answer; nobody right, they roll over to the next`
      : kind === "shrink"
        ? `Worth ${n} now, less the later you call it`
        : value === "only"
          ? `${plural(n, "point")}, only for an answer nobody else gave`
          : `${plural(n, "point")}, split between everyone right`;
  return (
    <Pic h={62} data={`pot-${kind}`} cap={cap}>
      <span className="flex items-center gap-1.5">
        {tokens.map((t, i) => (
          <span key={i} className="flex items-center gap-1.5">
            {i > 0 && <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />}
            <span className={`type-num grid h-[46px] min-w-[46px] place-items-center rounded-full px-2 text-num ${i === tokens.length - 1 && kind === "rollover" ? "bg-foreground/[0.22] font-extrabold" : "bg-foreground/[0.1]"}`}>{t}</span>
          </span>
        ))}
        {kind === "share" && <span className="ml-1 text-row font-bold text-muted-foreground">÷ everyone right</span>}
      </span>
    </Pic>
  );
}

/** The rule it's played by, as its pictures; a tap opens the rules. Null where the game's rule is the plain one (no picture says more
 *  than its sentence). */
export function RulePics({ show, wg, roles, onOpen }: { show: ShowData; wg: GameView; roles: { name: string; count: number } | null; onOpen: () => void }) {
  const pics = rulePicsOf(wg, roles);
  if (!pics.length) return null;
  return (
    <PicProvider value={picWorld(show, wg)}>
      <button type="button" data-rule-pics={pics.map((p) => p.key).join(" ")} onClick={onOpen} aria-label="How this game is played" className="relative mx-4 mt-1 block w-[calc(100%-2rem)] rounded-[14px] bg-card/85 px-3.5 pb-1 pt-3 text-left backdrop-blur-[2px]">
        <span className={`grid gap-x-4 ${pics.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}>
          {pics.map((p) => (
            <span key={p.key} className="block min-w-0">
              {p.node}
            </span>
          ))}
        </span>
      </button>
    </PicProvider>
  );
}

/** What you're playing for alone, by how the game wins (R4's solo: a score of your own, never a place of one). */
export function soloTarget(wg: GameView): string {
  const f = wg.page.facts;
  const rank = wg.page.rank;
  const E = "Ep";
  if (rank === "race" && f.raceTo) return `First to ${f.raceTo}`;
  if (rank === "coop") return `${plural(f.lives ?? 3, "life", "lives")} against the show`;
  if (rank === "standing" && f.lives) return `${plural(f.lives, "life", "lives")} to last the season`;
  if (rank === "streak") return `Your streak starts with ${E} ${wg.from ?? 1}`;
  if (f.bank) return `${f.bank} to start your bank`;
  const qs = wg.page.questions.length;
  if (wg.page.get === "none" && qs) return `${plural(qs, "question")} to get right`;
  // A lineup (round e3r §3: "5 picks, and how far they go" was a survival game's words): how many start, and the season total.
  if (wg.gameType === "active-roster" && wg.lineup) return `${wg.lineup.slots} of your ${wg.lineup.roster.length} start each episode`;
  if (f.each) return `${plural(f.each, "pick")}, and how far they go`;
  return "Your own score, all season";
}

/**
 * Who's in, before the first result: the faces of who's in (computer players with their mark), then the couch's others not in yet,
 * dashed and named; the count says people and computer players apart. Alone, "Just you" and the score you're playing for.
 */
export function WhoIsIn({ show, wg }: { show: ShowData; wg: GameView }) {
  const say = useSay();
  const rows = wg.table;
  const bots = rows.filter((r) => r.bot);
  const people = rows.filter((r) => !r.bot);
  const inIds = new Set(people.map((r) => r.userId).filter(Boolean) as string[]);
  const youId = wg.you?.userId ?? null;
  const notIn = show.solo ? [] : (show.people ?? []).filter((p) => !inIds.has(p.userId) && p.userId !== youId);
  const alone = people.length <= 1 && !notIn.length;
  const first = (n: string) => n.split(/\s+/)[0];
  const names = (xs: string[]) => (xs.length <= 2 ? xs.join(" and ") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
  const bold = alone
    ? bots.length
      ? `You and ${plural(bots.length, "bot")}`
      : "Just you"
    : bots.length
      ? `${people.length + bots.length} playing`
      : `${people.length} of ${people.length + notIn.length} in`;
  const rest = alone
    ? say.as(soloTarget(wg))
    : bots.length && !notIn.length
      ? `${plural(people.length, "person", "people")} and ${plural(bots.length, "bot")}`
      : notIn.length
      ? `${names(notIn.map((p) => first(p.name)).slice(0, 3))}${notIn.length > 3 ? ` and ${notIn.length - 3} more` : ""} ${notIn.length === 1 ? "hasn't" : "haven't"} joined`
      : wg.through >= Math.max(1, wg.from ?? 1)
        ? "Everyone's in"
        : `Everyone's in · scoring starts with ${say.ep(Math.max(1, wg.from ?? 1), "short")}`;
  return (
    <div data-your-line data-who-is-in={alone ? "alone" : "couch"} className="relative mx-4 mt-2 flex min-h-[52px] items-center gap-2.5 rounded-none bg-card pr-5 shadow-[inset_0_3px_0_var(--foreground)] [clip-path:polygon(0_0,100%_0,calc(100%-14px)_100%,0_100%)] px-3 py-2.5">
      <span className="flex flex-none items-center">
        {people.slice(0, 4).map((r, i) => (
          <span key={r.playerId} className={i ? "-ml-1.5" : ""}>
            <PersonTile id={r.userId ?? r.playerId} name={r.name} size={30} you={r.playerId === wg.you?.playerId} />
          </span>
        ))}
        {bots.slice(0, 2).map((r) => (
          <span key={r.playerId} data-bot-seat className="relative -ml-1.5" title={`${r.name}: a bot`}>
            <PersonTile id={r.playerId} name={r.name} size={30} bot />
          </span>
        ))}
        {notIn.slice(0, 3).map((p) => (
          <span key={p.userId} data-not-in className="ml-1 grid size-[30px] place-items-center rounded-[7px] text-detail font-bold text-muted-foreground outline-dashed outline-[1.5px] -outline-offset-[1.5px] outline-edge" aria-hidden>
            {first(p.name).slice(0, 1).toUpperCase()}
          </span>
        ))}
      </span>
      <span className="min-w-0 text-[14.5px] leading-[1.3] text-muted-foreground">
        <b className="text-row text-foreground">{bold}</b> · {rest}
        {bots.length > 0 && (
          <span data-bot-names className="mt-0.5 flex items-center gap-1 text-detail">
            <Bot className="size-3.5 flex-none" aria-hidden />
            {names(bots.map((b) => first(b.name)))} {bots.length === 1 ? "is a bot" : "are bots"}
          </span>
        )}
      </span>
    </div>
  );
}
