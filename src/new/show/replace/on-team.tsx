"use client";

import { ArrowLeftRight, ChevronRight } from "lucide-react";
import type { GameView } from "@/lib/game/game-view";
import { replaceWords } from "@/lib/game/replace-words.js";
import { epName, unbroken } from "@/lib/game/show-words";
import type { ShowData } from "../use-show";
import { useSeasonWaivers } from "../../data";
import { Btn } from "../../ui/parts";
import { Head, InFor, TeamLine } from "./faces";
import { useReplacementsPage, useTurn } from "./host";
import { openPick } from "./open";
import { pickTitle } from "./pick-someone";
import { beatWords, placesIn, placesLeft, placesWaiting, whenOf } from "./turn";
import { andList } from "./types";

// Somebody of yours is out, on the game's own page (docs/design-round/replacements-spec.md): your team with the gap in it and one yellow button, over the
// lineup; then who came in for them, a line, with Change while it's still yours to; between the two, where a friend who goes first hasn't picked, who you've
// picked and by when you'll know. Nothing when nobody's gone. And two doors: a swap, where the game has them,
// and everybody the game's replaced.

/** Your turn in a game, with what's been tapped since it was read. */
export function useOwnTurn(show: ShowData, leagueId: string) {
  const wv = useSeasonWaivers(show.header?.seasonId ?? "", show.couch?.id ?? null, !!show.header && !show.readOnly);
  const week = wv.data?.games.find((g) => g.leagueId === leagueId && g.asYouGo) ?? null;
  const { turn } = useTurn(week?.turn, wv.dataUpdatedAt, { leagueId });
  return { week, turn };
}

const Card = ({ state, children }: { state: string; children: React.ReactNode }) => (
  <section data-turn={state} className={`mb-3 rounded-[4px] bg-card p-3.5 ${state === "open" ? "shadow-[inset_0_0_0_1.5px_var(--edge)]" : ""}`}>
    {children}
  </section>
);

export function TurnCard({ show, leagueId, wg }: { show: ShowData; leagueId: string; wg?: Pick<GameView, "refill" | "cast" | "table"> }) {
  const { turn } = useOwnTurn(show, leagueId);
  // Somebody of yours is out, in a game that waits for the merge: nothing to do yet, and it isn't over for you.
  const mine = wg?.refill?.waits ? (wg.table.find((r) => r.you)?.team ?? []) : [];
  if (wg?.refill?.waits && wg.cast.some((c) => c.left && mine.includes(c.id)))
    return (
      <Card state="later">
        <b className="type-row block">You fill your team up {wg.refill.phase === null ? `after ${epName(show.words, wg.refill.episode!, "long")}` : `at ${wg.refill.word}`}</b>
      </Card>
    );
  if (!turn) return null;
  const left = placesLeft(turn), made = placesIn(turn), waits = placesWaiting(turn), stayed = turn.open ? turn.stayed : [];
  const when = whenOf(turn, show.words);
  if (turn.open && left.length)
    return (
      <Card state="open">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-2.5">
          {/* (An Outlast's page has your team, by name, right under this: so this one says the news.) */}
          <b className="type-head">{turn.lasts ? pickTitle(turn.places)[0].replace(/\.$/, "") : "Your team"}</b>
          <span className="text-detail font-bold">{unbroken(when.by.replace(/^b/, "B"))}</span>
        </div>
        <TeamLine team={turn.team} places={turn.places} instead={turn.instead?.who} />
        <Btn tone="must" wide data-replace className="mt-3.5" onClick={() => openPick({ leagueId })}>
          {replaceWords(left.map((p) => p.out.name))}
        </Btn>
      </Card>
    );
  if (waits.length || stayed.length || (made.length && (turn.open || made.some((p) => p.how === "app"))))
    return (
      <Card state={waits.length ? "waits" : "in"}>
        {/* (On a narrow phone Change goes under it: beside it, who's in for whom stood a word a line.) */}
        <div className="flex flex-wrap items-center gap-3">
          <ul className="flex min-w-[min(14.5rem,100%)] flex-1 flex-col gap-2.5">
            {waits.map((p) => (
              <li key={p.out.id} data-waits={p.asked!.name} className="flex items-center gap-3">
                <InFor out={p.out} now={p.asked} swap={p.swap} size={44} first={p.first[0]} />
                <span className="min-w-0">
                  <b className="type-row block text-pretty">
                    You picked {p.asked!.name} for {p.out.name}
                  </b>
                  {when.knows && <small className="type-small block text-muted-foreground">You’ll know by {unbroken(when.knows)}</small>}
                </span>
              </li>
            ))}
            {stayed.map((x) => (
              <li key={x.out.id} data-stayed={x.out.name} className="flex items-center gap-3">
                <Head who={x.out} size={44} />
                <span className="min-w-0">
                  <b className="type-row block text-pretty">{x.out.name} stays on your team</b>
                  {x.beat && <small className="type-small block text-muted-foreground">{beatWords(x.beat)}</small>}
                </span>
              </li>
            ))}
            {made.map((p) => (
              <li key={p.out.id} className="flex items-center gap-3">
                <InFor out={p.out} now={p.now} swap={p.swap} size={44} />
                <span className="min-w-0">
                  <b className="type-row block text-pretty">
                    {p.now!.name}’s in for {p.out.name}
                  </b>
                  {(p.beat || p.how === "app") && <small className="type-small block text-muted-foreground">{p.beat ? beatWords(p.beat) : "The app’s pick"}</small>}
                  {turn.both[p.now!.id] && <small className="type-small block text-muted-foreground">{andList(turn.both[p.now!.id].map((x) => x.name))} picked {p.now!.name} too</small>}
                </span>
              </li>
            ))}
          </ul>
          {turn.open && (waits.length > 0 || made.length > 0) && (
            <Btn small data-turn-change className="flex-none" onClick={() => openPick({ leagueId })}>
              Change
            </Btn>
          )}
        </div>
      </Card>
    );
  if (turn.nobodyFree)
    return (
      <Card state="none">
        <b className="type-row block">{turn.nobodyFree === "afford" ? "Nobody you can afford" : "Nobody’s left to pick"}</b>
        <small className="type-small block text-muted-foreground">You play on with {turn.team.length}</small>
      </Card>
    );
  return null;
}

/** One of a kind at your own pace: who else has one of yours, by a pick at an episode you've seen: "Mo has them too". Null in every other game, or with nobody. */
export function hasTooWords(wg: Pick<GameView, "bothGet" | "table">, id: string): string | null {
  const who = wg.bothGet ? wg.table.filter((r) => !r.you && r.team.includes(id)).map((r) => r.name) : [];
  return who.length ? `${andList(who)} ${who.length > 1 ? "have" : "has"} them too` : null;
}

/** Where a game has swaps: one of yours still in, for somebody free, at the foot of their own card. Null with none left, or nobody of yours. */
export function useSwap(show: ShowData, leagueId: string | null | undefined, id: string | null | undefined): (() => void) | null {
  const { turn } = useOwnTurn(show, leagueId ?? "");
  // (Three for $100: one of yours you can still change, from their own card.)
  const cap = show.play?.find((g) => g.leagueId === leagueId)?.cap;
  if (cap ? !cap.turn?.team.some((h) => h.id === id && h.out && !h.fresh) : !turn?.open || !turn.swaps?.left || !turn.team.some((f) => f.id === id)) return null;
  return () => openPick({ leagueId: leagueId!, swap: id! });
}

/** Where a game has swaps, one of yours still in for somebody free: who goes, then who comes in. (The whole thing said: a lineup's own rows say Swap too.) Nothing with none left, or once you've started watching. */
export function SwapDoor({ show, leagueId, className }: { show: ShowData; leagueId: string; className: string }) {
  const { turn } = useOwnTurn(show, leagueId);
  if (!turn?.open || !turn.swaps?.left || !turn.team.length) return null;
  return (
    <button type="button" data-swap-door={turn.swaps.left} onClick={() => openPick({ leagueId, swap: true })} className={`nd-press flex min-h-14 w-full items-center gap-3 rounded-[4px] bg-card px-3.5 py-2.5 text-left ${className}`}>
      <ArrowLeftRight className="size-5 flex-none text-muted-foreground" aria-hidden />
      <b className="min-w-0 flex-1 text-row">Swap for somebody free</b>
      <span className="flex-none text-detail text-muted-foreground">{turn.swaps.left} left</span>
      <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

/** Everybody this game's replaced, one tap away. Not there till there's somebody, but for whoever runs it, who can help a friend from it. */
export function ReplacementsDoor({ show, leagueId, runs }: { show: ShowData; leagueId: string; runs: boolean }) {
  const { week, turn } = useOwnTurn(show, leagueId);
  const page = useReplacementsPage();
  const last = turn ? placesIn(turn)[0] : null;
  if (!week || (!week.replaced && !runs)) return null;
  return (
    <button type="button" data-replacements-door={week.replaced} onClick={page.show} className="nd-press mt-3 flex min-h-14 w-full items-center gap-3 rounded-[4px] bg-card px-3.5 py-2.5 text-left">
      <b className="min-w-0 flex-1 text-row">Replacements</b>
      {last?.now && <Head who={last.now} size={30} />}
      {week.replaced > 0 && <span className="type-num text-num-row text-muted-foreground">{week.replaced}</span>}
      <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}
