"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, ChevronRight, Eye, EyeOff, Hand, Lock, Minus, Plus, Search, Shuffle, Star, Undo2, Users, X } from "lucide-react";
import { OptionsButton } from "../ui/options";
import { airTime, calm, lockTime, timeOf, ticks } from "../clock";
import { epName } from "@/lib/game/show-words";
import { backupsOf as bidBackups, lower, moneyLeft, openingBid, raise, sheetWords, type BidMoney, type BidRow } from "@/lib/game/auction-sheet";
import { backstage, draftAct, useLeagueRosters, useSeasonDraft, useSeasonStats, type DraftAction, type DraftFace, type DraftGame, type DraftSeat } from "../data";
import { gameMark } from "../ui/game-mark";
import { POSITION_ORDER, slotWord } from "./game-week";
import { useNav } from "../nav";
import { paths } from "../routes";
import { isTabOf, useShow, type ShowData } from "./use-show";
import { Avatar, useNow } from "../ui/bars";
import { captainFirst, CaptainTag, scoresSay, useBackToStart } from "../ui/captain";
import { FitLine, FitName } from "../ui/fit-line";
import { Btn, BtnLink, EmptyState } from "../ui/parts";
import { Recommended } from "../ui/recommended";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { againWords, TurnCard, turnWords } from "./draft-turn";
import { first } from "./moves";
import { draftRoomPage } from "./draft-words";
import { AuctionOpening } from "./auction-opening";
import { SportAuctionRoom } from "./auction-sport";
import { crowded, HelpSomeone, TeamRows, WaitingOn } from "./draft-people";
import { andList } from "@/lib/game/modules";
import { Segmented } from "../settings/controls";
import { useCastNames } from "../sports/faces";
import { CrowdPick, isCrowd } from "./crowd";
import { Face } from "./parts";
import { AthleteFace, ShowFace } from "../face/face";
import { PlayerRow } from "../stats/pick-list";
import { headlinePoints, usePlayerNumbers, type PickCandidate } from "../stats/sport-pick";
import { nameAnswers, playerMatches, sortRows, type TableRow } from "@/lib/stats/table";
import { useGameDrill } from "./game-sheets";
import { startWord } from "@/lib/sports/make-game";
import { sportOf } from "@/lib/sports";
import { backupsOf, ownWords } from "@/lib/sports/leaders";
import { seasonTail } from "@/lib/game/season-name.js";

// The draft room and the blind draft (docs/PLAN-new-design.md step 7; the mock's draft.js), pushed over a show from
// Tonight's move card, the dock and the show's ⋯ menu. Casual first: no timer unless the Commissioner sets one, nobody
// picked for automatically, and whoever runs the game can always pick for someone (helping a friend over the phone): a
// pick made for someone is a line in Recent changes, with Undo while it's the draft's last.
//
// The draft room (a turn-based draft: each castaway on one team; the design round's step 6, docs/design-round/step6-games-spec.md):
// the clock (who's up, how many picks until yours, the last pick in a line), your team's slots (with room for what it still
// needs: docs/PLAN-cast-properties.md), then Available (step 5's face wall by tribe; a sport's searchable list at a pool's size),
// Picks (the draft board: a column per person, a row per round) and your Queue. When you're up a tap selects, then Draft; when
// you're not, a tap queues. Before it starts: the order and the cast to star, and the Commissioner's Start.
// The blind draft (castaways on several teams): pick your whole team in private, lock in, then everyone's teams turn
// over together. Nobody's picks are ever read before then, the Commissioner's included: picking for someone starts empty.
// The auction (lane 7 part 15): sealed bids from a budget, a row a castaway, in the turn-based room's address; the bids open one
// castaway at a time (auction-opening.tsx) once everyone's in.
//
// Polled while open (data.ts draftPoll: 4 s live, 15 s waiting); every write goes through /api/seasons/[id]/draft.

const SLOW_MS = 3 * 60 * 1000;
// A draftee's name where room is short, and their position (BACKLOG 88): an athlete by surname, a defense by its nickname, as the
// game page names them (sports/faces.ts useCastNames); a show's cast by first name, no position.
const NO_CAST: DraftFace[] = [];
const CastNames = createContext<{ name: (n: string | null | undefined) => string; role: (n: string | null | undefined) => string | null }>({ name: (n) => (n ? first(n) : ""), role: () => null });
/** What each of a show's cast has scored so far by the show's own points, as far as you've seen, while the game itself has scored nothing
 *  ("+11 so far": ten people all on "0 points" told nobody apart). Null once the game's own points say it, and on a sport. */
const SoFar = createContext<Map<string, number> | null>(null);
/** Before a season starts, how old each of its cast is, where they're billed with it: the one number there is. */
const Ages = createContext<Map<string, number> | null>(null);
const pts = (n: number) => `${(Math.round(n * 10) / 10).toLocaleString("en-US")} ${Math.abs(n) === 1 ? "point" : "points"}`;

/** A sport's draft by its name's two parts: what it is ("A draft", "Jordan's draft") and what it's on ("Cowboys at Giants, Week 12"). */
const draftSaid = (name: string): { head: string; on: string | null } => {
  const at = name.lastIndexOf(" · ");
  return at > 0 ? { head: name.slice(0, at), on: name.slice(at + 3) } : { head: name, on: null };
};

/** What the draft page shows: `?game=`, else the first draft of this kind that needs you, else the first. */
function pickGame(games: DraftGame[], asked: string | null): DraftGame | null {
  return (
    games.find((g) => g.leagueId === asked) ??
    games.find((g) => g.phase === "live" && (g.kind === "snake" ? g.clock?.playerId === g.you : !g.locked.includes(g.you ?? ""))) ??
    games.find((g) => g.phase !== "done") ??
    games[0] ??
    null
  );
}

function useAfterDraft(seasonId: string) {
  const client = useQueryClient();
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: ["new-design", "draft", seasonId] }),
      client.invalidateQueries({ queryKey: ["new-design", "home"] }),
      client.invalidateQueries({ queryKey: ["new-design", "games", seasonId] }),
      client.invalidateQueries({ queryKey: ["new-design", "changes", seasonId] }),
    ]);
}

/** A draft write with its toast (and the toast's Undo when it made a line in Recent changes); false when it failed. */
function useDraftWrite(seasonId: string, show: ShowData) {
  const after = useAfterDraft(seasonId);
  return async (leagueId: string, body: DraftAction, said?: string): Promise<boolean> => {
    try {
      const out = await draftAct(seasonId, leagueId, body);
      await after();
      if (said) {
        const couchId = show.couch?.id;
        const batch = out.batch;
        toast(
          said,
          batch && couchId
            ? {
                undo: async () => {
                  try {
                    await backstage.undo(seasonId, couchId, batch);
                    await after();
                    toast("Undone");
                  } catch (e) {
                    toast.quiet((e as Error).message);
                  }
                },
              }
            : {}
        );
      }
      return true;
    } catch (e) {
      await after();
      toast.quiet((e as Error).message);
      return false;
    }
  };
}

// ---------- the page ----------

export function DraftScreen({ seasonId, kind }: { seasonId: string; kind: "snake" | "blind" }) {
  const show = useShow(seasonId);
  const nav = useNav();
  const couchId = show.couch?.id ?? null;
  const data = useSeasonDraft(seasonId, couchId, { poll: true, enabled: !!show.home });
  const asked = useSearchParams().get("game");
  const [chosen, setChosen] = useState<string | null>(asked);
  const [settings, setSettings] = useState(false);
  // An auction's bids are placed at the turn-based room's address, and a hat's teams drawn there (draft-words.ts draftRoomPage).
  const games = (data.data?.games ?? []).filter((g) => g.kind === kind || (kind === "snake" && (g.kind === "auction" || g.kind === "draw")));
  const game = pickGame(games, chosen);
  // The other room's address with a draft open there (a blind draft reached by the Draft room's, or the other way round): straight to
  // it, in place of "No draft room here" (E3, BACKLOG 448).
  const router = useRouter();
  const elsewhere = !game ? (data.data?.games ?? []).find((g) => draftRoomPage(g.kind) !== draftRoomPage(kind)) ?? null : null;
  const elsewhereHref = elsewhere ? `${paths.showPage(seasonId, draftRoomPage(elsewhere.kind))}?game=${elsewhere.leagueId}` : null;
  useEffect(() => {
    if (elsewhereHref) router.replace(elsewhereHref);
  }, [elsewhereHref, router]);
  const name = show.header?.show.name ?? "Show";
  const leave = () => nav.back(paths.show(seasonId), isTabOf(seasonId));
  const sport = show.header?.show.kind === "sport";
  const names = useCastNames(seasonId, sport, game?.cast ?? NO_CAST);
  // A sport's says its kind over its matchup, each once (lane 6 part 61: "A draft · Cowboys at Giants, Week 12" over the same again, both
  // cut), and its chips only what tells them apart.
  const onOne = sport && games.length > 1 && new Set(games.map((g) => draftSaid(g.name).on)).size === 1;
  const head = game ? (sport ? draftSaid(game.name).head : game.name) : "";
  const sub = game && sport ? [draftSaid(game.name).on ?? name, game.kind === "auction" ? null : kind === "snake" ? "in turns" : (game.seats?.length ?? 2) > 1 ? "shared" : null].filter(Boolean).join(" · ") : game ? [game.kind === "draw" ? "Drawing teams" : game.kind !== "auction" && kind === "snake" ? "Picking teams" : null, show.header ? `${name.replace(/^The /, "")}${seasonTail(show.header)}` : null, game.kind === "auction" || kind === "snake" || (game.seats?.length ?? 2) < 2 ? null : "shared"].filter(Boolean).join(" · ") : "";

  const fresh = !sport && !!game && game.phase !== "done" && game.cast.every((c) => !c.points);
  const scored = useSeasonStats(seasonId, couchId, null, fresh).data?.cast;
  const soFar = fresh && scored?.some((c) => c.points) ? new Map(scored.map((c) => [c.name, c.points])) : null;
  const ages = !soFar && scored?.some((c) => c.bio?.age) ? new Map(scored.flatMap((c) => (Number(c.bio?.age) ? [[c.name, Number(c.bio!.age)] as [string, number]] : []))) : null;

  return (
    <SoFar.Provider value={soFar}>
    <Ages.Provider value={ages}>
    <CastNames.Provider value={names}>
    {/* Opaque (round e3r §7: it slid in see-through over the game page, two layers of words at once). */}
    <div className="flex min-h-dvh flex-col bg-background pb-28" data-draft={kind}>
      <header className="sticky top-0 z-20 grid h-14 grid-cols-[44px_1fr_44px] items-center gap-1.5 border-b border-border bg-background/95 px-1.5 pt-[env(safe-area-inset-top,0px)] backdrop-blur-md">
        <button type="button" onClick={leave} aria-label="Leave the draft" className="grid size-11 place-items-center rounded-[3px]">
          <X className="size-5" aria-hidden />
        </button>
        <div className="min-w-0 text-center leading-tight">
          <b className="type-caption block truncate text-[19px]">{game ? (game.kind === "auction" ? "The auction" : game.kind === "draw" ? head : kind === "blind" ? "Blind draft" : /\bdraft\b/i.test(head) ? head : `${head} draft`) : kind === "blind" ? "Blind draft" : "Draft room"}</b>
          <small className="block truncate text-xs text-muted-foreground">{sub}</small>
        </div>
        {game?.commissioner && game.phase !== "done" ? (
          <OptionsButton of="The draft" data-draft-settings onClick={() => setSettings(true)} />
        ) : (
          <span />
        )}
      </header>

      {games.length > 1 && (
        <div className="flex gap-2 overflow-x-auto px-4 pt-3 [scrollbar-width:none]" role="group" aria-label="Game">
          {games.map((g) => (
            <button
              key={g.leagueId}
              type="button"
              data-draft-game={g.leagueId}
              aria-pressed={g.leagueId === game?.leagueId}
              onClick={() => setChosen(g.leagueId)}
              className={`flex h-9 flex-none items-center gap-2 rounded-[2px] px-3 text-sm font-semibold ${g.leagueId === game?.leagueId ? "chosen" : "bg-secondary text-muted-foreground"}`}
            >
              <i className="size-2.5 rounded-full" style={{ background: gameMark(g.leagueId, g.name).color }} aria-hidden />
              {onOne ? draftSaid(g.name).head : g.name}
            </button>
          ))}
        </div>
      )}

      {data.error ? (
        <EmptyState icon={Users} title="Couldn't load the draft" line={(data.error as Error).message} />
      ) : !data.data ? (
        <div aria-busy className="mx-4 mt-4 flex flex-col gap-3">
          <div className="h-16 animate-pulse rounded-[4px] bg-card" />
          <div className="h-72 animate-pulse rounded-[4px] bg-card" />
        </div>
      ) : !game ? (
        <EmptyState
          icon={Users}
          title={kind === "blind" ? "No blind draft here" : "No draft room here"}
          line={kind === "blind" ? "None of your games on this show picks teams in private." : "None of your games on this show drafts in turn."}
        />
      ) : game.revealFirst ? (
        <EmptyState
          icon={Eye}
          title={`Episode ${game.revealFirst} comes first`}
          line="Who's left to draft would give away who went home."
          action={
            // Ways out of the draft replace it (back to the show's tab when it's right behind): back from the show never returns here.
            <BtnLink tone="must" wide href={paths.show(seasonId)} replace>
              Go to Episode {game.revealFirst}
            </BtnLink>
          }
        />
      ) : !game.castReady && game.phase === "waiting" ? (
        <EmptyState icon={Users} title="The cast isn't in yet" line="Once the season's cast is in, the draft can start. Whoever runs the game adds it." />
      ) : game.kind === "snake" ? (
        game.phase === "done" ? (
          <DraftDone key={game.leagueId} seasonId={seasonId} show={show} game={game} sport={sport} />
        ) : (
          <SnakeRoom key={game.leagueId} seasonId={seasonId} show={show} game={game} onSettings={() => setSettings(true)} sport={sport} />
        )
      ) : game.kind === "auction" ? (
        game.phase === "done" ? (
          <AuctionDone key={game.leagueId} seasonId={seasonId} show={show} game={game} />
        ) : (
          <AuctionRoom key={game.leagueId} seasonId={seasonId} show={show} game={game} onSettings={() => setSettings(true)} sport={sport} />
        )
      ) : game.phase === "done" ? (
        <BlindReveal key={game.leagueId} seasonId={seasonId} show={show} game={game} />
      ) : game.kind === "draw" ? (
        <DrawRoom key={game.leagueId} seasonId={seasonId} show={show} game={game} onSettings={() => setSettings(true)} />
      ) : (
        <BlindRoom key={game.leagueId} seasonId={seasonId} show={show} game={game} onSettings={() => setSettings(true)} sport={sport} />
      )}

      {game && <DraftSettings seasonId={seasonId} show={show} game={game} open={settings} onOpenChange={setSettings} />}
    </div>
    </CastNames.Provider>
    </Ages.Provider>
    </SoFar.Provider>
  );
}

// ---------- shared parts ----------

/** "Survivor 51": the show and its season, for Go to. */
const showName = (show: ShowData) => `${(show.header?.show.name ?? "the show").replace(/^The /, "")}${seasonTail(show.header)}`;
const seatOf = (game: DraftGame, playerId: string | null | undefined): DraftSeat | undefined => game.seats.find((s) => s.playerId === playerId);
const seatName = (game: DraftGame, playerId: string | null | undefined) => {
  const s = seatOf(game, playerId);
  return s?.you ? "You" : (s?.name ?? "someone");
};

function SeatFace({ game, playerId, size = 30 }: { game: DraftGame; playerId: string; size?: number }) {
  const s = seatOf(game, playerId);
  return <Avatar id={s?.userId ?? playerId} name={s?.name ?? "?"} size={size} />;
}

/** The clock (step 6): who's up as a face and a sentence, where you stand ("3 picks until yours"), and the last pick in a line. On
 *  your turn it's the room's one plate; otherwise a plain band (a dashed outline once a turn drags on). */
function ClockCard({ tone, lead, kick, line, sub, end }: { tone: "you" | "away" | "quiet"; lead: ReactNode; kick: ReactNode; line: ReactNode; sub?: ReactNode; end?: ReactNode }) {
  return (
    <div
      data-clock={tone}
      className={`relative mx-4 mt-3 flex items-center gap-3 overflow-hidden rounded-[4px] ${tone === "you" ? "nd-onclock bg-plate px-3 py-3 text-plate-foreground" : "px-0.5 py-1.5"} ${
        tone === "away" ? "px-3 outline-[1.5px] -outline-offset-[1.5px] outline-dashed outline-input" : ""
      }`}
    >
      {lead}
      <div className="min-w-0 flex-1">
        <b className="type-caption block text-[22px] leading-none">{kick}</b>
        <span className={`mt-1 block text-body-small font-semibold leading-snug ${tone === "you" ? "text-plate-muted" : "text-muted-foreground"}`}>{line}</span>
        {sub && <small className={`mt-0.5 block truncate text-detail ${tone === "you" ? "text-plate-muted" : "text-muted-foreground"}`}>{sub}</small>}
      </div>
      {end}
    </div>
  );
}

/** Your team as it fills (step 6): numbered slots, faces as they're drafted, and the line under them for what it still needs ("Needs:
 *  1 Interior": docs/PLAN-cast-properties.md, after the round). Until that rule exists a sport says what it holds by position. */
function YourSlots({ game, ids, needs, onFace, small = false }: { game: DraftGame; ids: string[]; needs?: string | null; onFace?: (c: DraftFace) => void; /** A game night's few players: on one line, so the list of who's left starts sooner. */ small?: boolean }) {
  const nm = useContext(CastNames);
  const faces = new Map(game.cast.map((c) => [c.id, c]));
  if (small && Math.max(game.size, ids.length) <= 5)
    return (
      <section data-your-slots="small" className="mx-4 mt-3 flex items-center gap-3">
        <span className="min-w-0 flex-1">
          <b className="type-row block">Your team</b>
          <small data-team-needs className="type-small mt-0.5 block text-muted-foreground">
            {[`${ids.length} of ${game.size}`, needs?.replace(/^Yours: /, "")].filter(Boolean).join(" · ")}
          </small>
        </span>
        <span className="flex flex-none gap-1.5">
          {Array.from({ length: Math.max(game.size, ids.length) }, (_, k) => {
            const c = faces.get(ids[k]);
            return c ? (
              <button key={k} type="button" data-slot-filled={c.id} data-door-cast={c.name} aria-label={`${c.name}: their season`} disabled={!onFace} onClick={() => onFace?.(c)} className="nd-press relative overflow-hidden rounded-[3px] focus-visible:outline-2 focus-visible:outline-foreground">
                <Face src={c.photo} name={c.name} title={c.name} className="size-11 bg-secondary text-xs" />
                {!!game.captain && k === 0 && <CaptainTag times={game.captain} />}
              </button>
            ) : (
              <span key={k} aria-hidden className="type-num grid size-11 place-items-center rounded-[3px] bg-card text-num-row text-muted-foreground">
                {k + 1}
              </span>
            );
          })}
        </span>
      </section>
    );
  // Past eight (a sport's fifteen), the faces drafted and the count: empty boxes would push the pool a third of a screen down.
  const many = Math.max(game.size, ids.length) > 8;
  const slots = many ? ids.length : Math.max(game.size, ids.length);
  return (
    <section data-your-slots className="mx-4 mt-3">
      <div className="flex items-baseline justify-between">
        <b className="type-label text-muted-foreground">Your team</b>
        <small className="type-num text-num-row text-muted-foreground">
          {ids.length} of {game.size}
        </small>
      </div>
      <div className={`mt-1.5 grid gap-[5px] ${many ? "grid-cols-9" : slots > 5 ? "grid-cols-6" : "grid-cols-5"}`}>
        {Array.from({ length: slots }, (_, k) => {
          const c = faces.get(ids[k]);
          return c ? (
            <button key={k} type="button" className="nd-press min-w-0 text-left" data-slot-filled={c.id} data-door-cast={c.name} aria-label={`${c.name}: their season`} disabled={!onFace} onClick={() => onFace?.(c)}>
              <span className="relative block overflow-hidden rounded-[3px]">
                <Face src={c.photo} name={c.name} title={c.name} className="aspect-square w-full text-xs" />
                {!!game.captain && k === 0 && <CaptainTag times={game.captain} size={many ? "small" : "row"} />}
              </span>
              {!many && (
                <small className="mt-0.5 block text-badge text-muted-foreground">
                  <FitName px={11}>{nm.name(c.name)}</FitName>
                </small>
              )}
            </button>
          ) : (
            <span key={k} className="type-num grid aspect-square place-items-center rounded-[3px] text-num-row text-muted-foreground outline-1 -outline-offset-1 outline-input">
              {k + 1}
            </span>
          );
        })}
      </div>
      {needs && (
        <p data-team-needs className="mt-1.5 truncate text-detail text-muted-foreground">
          {needs}
        </p>
      )}
    </section>
  );
}

/** What a sport's team holds by position ("1 QB · 2 WR"), the stand-in for "Needs" until a team's rules say what it needs. */
function holds(ids: string[], cast: DraftFace[], role: (n: string) => string | null): string | null {
  const count = new Map<string, number>();
  for (const id of ids) {
    const r = role(cast.find((c) => c.id === id)?.name ?? "");
    if (r) count.set(r, (count.get(r) ?? 0) + 1);
  }
  return count.size ? `Yours: ${[...count.entries()].map(([r, n]) => `${n} ${r}`).join(" · ")}` : null;
}

/** A castaway on the wall (step 5's face wall, four to a row): the photo, a star on its corner, the first name, and a line. */
function WallTile({ face, selected, price, taken, starred, onTap, onStar, disabled }: { face: DraftFace; selected?: boolean; /** Your bid on them (an auction): the price on their photo, and the white ring that says yours. */ price?: number; taken?: { name: string; id: string } | null; starred?: boolean; onTap?: () => void; onStar?: () => void; disabled?: boolean }) {
  const nm = useContext(CastNames);
  const been = useContext(SoFar)?.get(face.name) ?? face.points;
  const age = useContext(Ages)?.get(face.name);
  // One number a face, in words under the name as the cast's own wall has it: what they've scored so far; before a season starts, how old they are.
  const sub = taken ? first(taken.name) : been != null ? pts(been).replace("-", "−") : age != null ? `Age ${age}` : nm.role(face.name);
  return (
    <div className="relative min-w-0">
      <button
        type="button"
        data-tile={face.id}
        aria-pressed={selected || price !== undefined}
        aria-label={`${face.name}${taken ? `, taken by ${taken.name}` : price !== undefined ? `, your bid ${price} dollars` : ""}`}
        disabled={disabled}
        onClick={onTap}
        className="nd-press block w-full min-w-0 text-left disabled:opacity-100"
      >
        <span className={`relative mb-1 block overflow-hidden rounded-[3px] transition-shadow duration-200 ${selected ? "shadow-[0_0_0_3px_var(--foreground)]" : price !== undefined ? "shadow-[0_0_0_2px_var(--foreground)]" : ""}`}>
          <Face src={face.photo} name={face.name} className={`aspect-[4/5] w-full ${taken ? "opacity-45 grayscale" : ""}`} />
        </span>
        {price !== undefined && <span className="type-num absolute right-0 top-0 rounded-[2px] bg-background px-1.5 py-0.5 text-num-row text-foreground">{`$${price}`}</span>}
        <b className={`type-caption block text-body-small leading-tight ${taken ? "text-muted-foreground" : ""}`}>
          <FitName px={14}>{nm.name(face.name)}</FitName>
        </b>
        {/* Its place is kept with nothing in it: the ages and the points come in on a read of their own, and the faces mustn't move as they land. */}
        <small data-so-far={!taken && been != null ? been : undefined} className="block truncate text-[12px] leading-tight text-muted-foreground">{sub || "\u00a0"}</small>
      </button>
      {!taken && onStar && (
        <button
          type="button"
          data-star={face.id}
          aria-pressed={starred}
          aria-label={starred ? `Take the star off ${nm.name(face.name)}` : `Star ${nm.name(face.name)}`}
          onClick={onStar}
          className="absolute -right-1 -top-1 grid size-11 place-items-center"
        >
          <span className={`grid size-[26px] place-items-center rounded-full ${starred ? "bg-foreground text-background" : "bg-[rgba(16,14,21,.62)] text-white/80"}`}>
            <Star className="size-[14px]" fill={starred ? "currentColor" : "none"} aria-hidden />
          </span>
        </button>
      )}
    </div>
  );
}

/** The star at a name's end, where a cast is names (crowd.tsx). */
const RowStar = ({ face, on, onStar }: { face: DraftFace; on: boolean; onStar: () => void }) => (
  <button type="button" data-star={face.id} aria-pressed={on} aria-label={on ? `Take the star off ${face.name}` : `Star ${face.name}`} onClick={onStar} className="grid size-11 place-items-center">
    <Star className={`size-[18px] ${on ? "text-foreground" : "text-muted-foreground"}`} fill={on ? "currentColor" : "none"} aria-hidden />
  </button>
);

/** Who's free, on a show: the wall by tribe (step 5), taken ones only when asked. */
function Wall({ list, tribes, render, aside, taken, crowd }: { list: DraftFace[]; tribes: boolean; render: (c: DraftFace) => ReactNode; aside?: ReactNode; /** Drafted as they go: a group's number is how many are left of it, and says so. */ taken?: (c: DraftFace) => boolean; /** A cast too big for faces (crowd.tsx): who's chosen, what a tap does, what's said of each, and the star. */ crowd: { on: string[]; onTap: (c: DraftFace) => void; line?: (c: DraftFace) => string | null; end?: (c: DraftFace) => ReactNode } }) {
  if (isCrowd(list)) {
    const of = new Map(list.map((c) => [c.id, c]));
    return (
      <div data-draft-wall className="px-4 pb-5 pt-3">
        {aside && <div className="-mt-2 flex justify-end">{aside}</div>}
        <CrowdPick people={list.map((c) => ({ id: c.id, name: c.name, line: crowd.line?.(c) ?? (tribes ? (c.tribe?.name ?? null) : null) }))} chosen={crowd.on} say={false} onTap={(id) => crowd.onTap(of.get(id)!)} end={crowd.end ? (id) => crowd.end!(of.get(id)!) : undefined} attrs={(id) => ({ "data-tile": id })} label="Who's free" />
      </div>
    );
  }
  const groups: [string, string | null, DraftFace[]][] = [];
  for (const c of list) {
    const key = tribes ? (c.tribe?.name ?? "") : "";
    const g = groups.find((x) => x[0] === key);
    if (g) g[2].push(c);
    else groups.push([key, c.tribe?.colour ?? null, [c]]);
  }
  return (
    <div data-draft-wall className="px-4 pb-5">
      {groups.map(([name, colour, faces], i) => (
        <div key={name || "all"} className="mt-3.5" data-group={name || undefined}>
          {(name || (i === 0 && aside)) && (
            <div className="mb-2 flex min-h-9 items-center gap-2">
              {colour && <i className="size-2.5 rounded-[2px]" style={{ background: colour }} aria-hidden />}
              {name && <b className="type-caption text-[17px] leading-none">{name}</b>}
              {name && <small className="text-detail text-muted-foreground">{taken ? `${faces.filter((c) => !taken(c)).length} left` : faces.length}</small>}
              {i === 0 && aside && <span className="ml-auto flex items-center">{aside}</span>}
            </div>
          )}
          <div className="grid grid-cols-4 gap-x-2 gap-y-2.5">{faces.map(render)}</div>
        </div>
      ))}
    </div>
  );
}

const PAGE = 40;

/** Who's free, on a sport (step 5's list at a pool's size): search, positions, then rows 40 at a time, best first, each the player row every list of
 *  players uses (BACKLOG 350: the face plate, the team's mark, his position's own number, hurt with his league's letter; what he's worth in this game,
 *  large, with a bar against the best still free), ending in the queue's star. A row's name opens the player. */
function DraftList({
  league,
  scoring,
  list,
  selected,
  starred,
  onTap,
  onStar,
  up = false,
}: {
  league: string | null;
  scoring: Record<string, number> | null;
  list: DraftFace[];
  selected: (c: DraftFace) => boolean;
  starred?: (c: DraftFace) => boolean;
  onTap: (c: DraftFace) => void;
  onStar?: (c: DraftFace) => void;
  /** You're picking now: a row's the way in, so its end says so (the star, for a turn to come, read as the button that takes him). */
  up?: boolean;
}) {
  const nm = useContext(CastNames);
  const [q, setQ] = useState("");
  const [pos, setPos] = useState("all");
  const [shown, setShown] = useState(PAGE);
  // Positions in the sport's own order (QB, RB, WR, TE, K, DEF), the pool best first by its own list.
  const posOf = (c: DraftFace) => slotWord((nm.role(c.name) ?? "").toUpperCase());
  const cast = useMemo<PickCandidate[]>(() => list.map((c) => ({ id: c.id, name: c.name, team: c.tribe?.name ?? null, position: posOf(c) || null, photo: c.photo })), [list]); // eslint-disable-line react-hooks/exhaustive-deps
  const points = scoring ?? headlinePoints(league);
  const { lead, rows, table } = usePlayerNumbers(league ?? "", cast, points);
  const byId = useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows]);
  const by = (league ? sportOf(league)?.leaders?.by : null) ?? [];
  const hurt = useLeagueRosters(league ?? "", !!league).data?.hurt;
  // Each free player's number, and the best of those free (the bars are against it).
  // BACKLOG 471 (the user, 2026-12-13): projected points for the game at this game's table, where the pool has them, lead (never a
  // spoiler, and the season's numbers wait while the spoiler shield holds last week); else the season's.
  const projected = useMemo(() => (list.some((c) => c.projected != null) ? new Map(list.map((c) => [c.id, c.projected ?? null])) : null), [list]);
  const values = useMemo(() => projected ?? (lead ? new Map(sortRows(rows, null, lead).map((x) => [x.row.id, x.value])) : new Map<string, number | null>()), [rows, lead, projected]);
  // A backup goalie or quarterback, who most likely sits, after everyone else (leaders.ts backupsOf); a projection knows it already.
  const backups = useMemo(() => {
    if (projected) return new Set<string>();
    const by = new Map(rows.map((r) => [r.id, r]));
    return backupsOf((league ? sportOf(league)?.oneStarts : null) ?? [], cast.map((c) => ({ id: c.id, team: c.team, position: c.position ?? null, games: by.get(c.id)?.games ?? 0 })));
  }, [cast, rows, league, projected]);
  const best = projected || lead ? Math.max(0, ...[...values].map(([id, v]) => (backups.has(id) ? 0 : (v ?? 0)))) : 0;
  const at = (r: string) => (POSITION_ORDER.indexOf(r) < 0 ? 99 : POSITION_ORDER.indexOf(r));
  const positions = [...new Set(list.map(posOf).filter(Boolean))].sort((a, b) => at(a) - at(b));
  const term = q.trim();
  // Best first by the number, the pool's own listing breaking ties (a sport's pool lists by team and name, so by its order alone the
  // guards sat among the stars: round 21's first render); with no numbers, the pool's order.
  const found = list
    // A name, a team or a jersey number ("bills 17"; the user, 2026-12-12).
    .filter((c) => (pos === "all" || posOf(c) === pos) && (!term || playerMatches(term, { name: c.name, number: c.number ?? byId.get(c.id)?.number, teams: [c.tribe?.name] })))
    // A search's own words first: a player named for it before his team's ("Pitts" is Kyle Pitts before the Steelers: round e3n).
    .sort((a, b) => (term ? Number(!nameAnswers(term, a.name)) - Number(!nameAnswers(term, b.name)) : 0) || Number(backups.has(a.id)) - Number(backups.has(b.id)) || (values.get(b.id) ?? -1) - (values.get(a.id) ?? -1) || (a.rank ?? 1e9) - (b.rank ?? 1e9) || a.name.localeCompare(b.name));
  return (
    <div data-draft-list className="px-4 pb-5 pt-3">
      <label className="relative block">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <input
          type="search"
          data-draft-search
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setShown(PAGE);
          }}
          placeholder="Find a player or team"
          aria-label="Find a player or team"
          className="h-11 w-full rounded-[4px] bg-card pl-9 pr-3 text-base outline-1 -outline-offset-1 outline-input placeholder:text-muted-foreground focus:outline-2 focus:outline-foreground"
        />
      </label>
      {positions.length > 1 && (
        <div className="-mx-4 mt-2.5 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]" role="radiogroup" aria-label="Position">
          {["all", ...positions].map((p) => (
            <button
              key={p}
              type="button"
              role="radio"
              data-draft-pos={p}
              aria-checked={pos === p}
              onClick={() => {
                setPos(p);
                setShown(PAGE);
              }}
              className={`nd-press h-11 min-w-10 flex-none rounded-[3px] px-3 text-body-small font-bold focus-visible:outline-2 focus-visible:outline-foreground ${pos === p ? "chosen" : "outline-1 -outline-offset-1 outline-edge"}`}
            >
              {p === "all" ? "All" : p}
            </button>
          ))}
        </div>
      )}
      {/* What the number is and why the order's what it is, said once (the round's R4). */}
      <p data-draft-lead className="mb-1 mt-3 flex items-baseline justify-between gap-2 text-detail text-muted-foreground">
        <span className="min-w-0">{projected ? <><b className="font-bold text-foreground">Projected points for this game</b><span className="max-[359px]:hidden"> · best first</span></> : lead ? <><b className="font-bold text-foreground">{scoring ? "Average points" : lead.label}</b>{scoring ? " · this draft's scoring" : ""} · best first</> : "By the draft's order"}</span>
        <span className="flex-none">{found.length === list.length ? `${list.length} free` : `${found.length} of ${list.length} free`}</span>
      </p>
      {found.length === 0 && (
        <div className="py-6 text-center text-detail text-muted-foreground">
          <p>{pos === "all" ? "Nobody free" : `No ${pos} free`} matches “{q.trim()}”.</p>
          {pos !== "all" && (
            <button type="button" onClick={() => setPos("all")} className="mt-2 h-11 px-3 font-bold text-foreground underline underline-offset-2">
              Search every position
            </button>
          )}
        </div>
      )}
      <ul className="-mx-4">
        {found.slice(0, shown).map((c) => {
          const got = byId.get(c.id) ?? { id: c.id, name: c.name, short: nm.name(c.name), photo: c.photo, tag: null, sub: posOf(c) || null, team: null, games: 0, stats: {} };
          // Their team in words where the league's numbers haven't brought its tag ("QB · Giants"): never a position alone.
          const row = { ...got, sub: slotWord(got.sub) || null, number: (got as TableRow).number ?? c.number ?? null, ...(!got.tag && c.tribe?.name ? { sub: [slotWord(got.sub), c.tribe.name].filter(Boolean).join(" · ") } : {}) };
          const v = values.get(c.id) ?? null;
          const on = selected(c);
          const star = starred?.(c) ?? false;
          return (
            <PlayerRow
              key={c.id}
              row={row as TableRow}
              col={lead}
              value={v}
              bar={best > 0 && v ? Math.min(1, v / best) : 0}
              lead={!!v && v === best}
              projected={!!projected}
              // (Beside a projection a season's number argued with it: 18 yards a game over 38.)
              own={projected ? "" : ownWords(by, table?.chips ?? [], got as TableRow)}
              hurt={hurt?.[(got as { athlete?: string }).athlete ?? ""]}
              onOpen={() => onTap(c)}
              data={{ "data-tile": c.id, "data-draft-row": c.id, "aria-current": on ? "true" : undefined }}
              // (Chosen, the lighter grey: the yellow's the Draft button's.)
              className={on ? "chosen" : ""}
              end={
                up ? (
                  <button type="button" tabIndex={-1} aria-hidden onClick={() => onTap(c)} className="grid size-11 flex-none place-items-center text-muted-foreground">
                    {star ? <Star className="size-[15px]" fill="currentColor" /> : <ChevronRight className="size-5" />}
                  </button>
                ) : onStar ? (
                  <button type="button" data-star={c.id} aria-pressed={star} aria-label={star ? `Take the star off ${c.name}` : `Star ${c.name}`} onClick={() => onStar(c)} className="grid size-11 flex-none place-items-center">
                    <span className={`grid size-[28px] place-items-center rounded-full ${star ? "bg-secondary text-foreground" : "text-muted-foreground outline-1 -outline-offset-1 outline-edge"}`}>
                      <Star className="size-[14px]" fill={star ? "currentColor" : "none"} aria-hidden />
                    </span>
                  </button>
                ) : (
                  <span className="w-3 flex-none" />
                )
              }
            />
          );
        })}
      </ul>
      {found.length > shown && (
        <button type="button" data-show-more onClick={() => setShown((n) => n + PAGE)} className="nd-press mt-3 h-11 w-full rounded-[3px] text-body-small font-bold outline-1 -outline-offset-1 outline-edge">
          Show {Math.min(PAGE, found.length - shown)} more
        </button>
      )}
    </div>
  );
}

/** The draft board (step 6): a column per person in the order, a row per round, each cell the face taken (the pick number in an
 *  empty one, so the snake's direction reads), the cell on the clock outlined. It stands for the ticker, the order strip and Teams. */
function PicksBoard({ game, onFace }: { game: DraftGame; onFace?: (c: DraftFace) => void }) {
  const nm = useContext(CastNames);
  const faces = new Map(game.cast.map((c) => [c.id, c]));
  const order = game.turns.slice(0, game.seats.length);
  const rounds = Math.ceil(game.turns.length / Math.max(1, order.length));
  // The overall pick for this seat in this round, by the draft's own turns (a snake goes back up the order in even rounds).
  const cell = (round: number, col: number) => {
    const from = round * order.length;
    const k = game.turns.slice(from, from + order.length).indexOf(order[col]);
    return k < 0 ? -1 : from + k;
  };
  // Past five, a row a person (draft-people.tsx): twelve columns left a name two letters.
  if (crowded(game)) {
    const row = (col: number) =>
      Array.from({ length: rounds }, (_, r) => {
        const n = cell(r, col);
        const pick = n < 0 ? undefined : game.picks[n];
        return { face: (pick?.castawayId && faces.get(pick.castawayId)) || null, n: n < 0 ? undefined : n + 1, now: n === game.made && game.phase === "live", yours: order[col] === game.you };
      });
    return (
      <div data-picks-board className="pb-6 pt-3">
        <TeamRows rows={order.flatMap((p, col) => (seatOf(game, p) ? [{ seat: seatOf(game, p)!, cells: row(col) }] : []))} name={nm.name} onFace={onFace} rounds at={game.phase === "live" ? Math.floor(game.made / Math.max(1, order.length)) : null} />
      </div>
    );
  }
  return (
    <div data-picks-board className="px-2 pb-6 pt-3">
      <div className="grid gap-x-1 gap-y-1.5" style={{ gridTemplateColumns: `22px repeat(${order.length}, minmax(0, 1fr))` }}>
        <span />
        {order.map((p) => {
          const s = seatOf(game, p);
          return (
            <span key={p} className="flex min-w-0 flex-col items-center gap-1 pb-1">
              <SeatFace game={game} playerId={p} size={28} />
              <b className={`max-w-full truncate text-[12px] ${s?.you ? "text-foreground" : "text-muted-foreground"}`}>{s?.you ? "You" : first(s?.name ?? "")}</b>
            </span>
          );
        })}
        {Array.from({ length: rounds }, (_, r) => (
          <PicksRow key={r} r={r} cols={order.length} at={(c) => cell(r, c)} game={game} faces={faces} name={nm.name} onFace={onFace} />
        ))}
      </div>
    </div>
  );
}

function PicksRow({ r, cols, at, game, faces, name, onFace }: { r: number; cols: number; at: (c: number) => number; game: DraftGame; faces: Map<string, DraftFace>; name: (n: string) => string; onFace?: (c: DraftFace) => void }) {
  return (
    <>
      <span className="type-num self-center text-detail text-muted-foreground">R{r + 1}</span>
      {Array.from({ length: cols }, (_, c) => {
        const n = at(c);
        if (n < 0) return <span key={c} />;
        const pick = game.picks[n];
        const face = pick?.castawayId ? faces.get(pick.castawayId) : null;
        const now = n === game.made && game.phase === "live";
        const yours = game.turns[n] === game.you;
        return (
          <span key={c} data-pick-cell={n + 1} data-now={now || undefined} className={`flex min-w-0 flex-col items-center rounded-[3px] py-1 ${now ? `outline-2 -outline-offset-2 ${yours ? "outline-chyron-line" : "outline-edge"}` : ""}`}>
            {face ? (
              <button type="button" data-door-cast={face.name} disabled={!onFace} onClick={() => onFace?.(face)} className="nd-press flex w-full min-w-0 flex-col items-center">
                <Face src={face.photo} name={face.name} className="size-9 rounded-[3px] text-xs" />
                <small className="mt-0.5 max-w-full text-center text-badge">
                  <FitName px={11}>{name(face.name)}</FitName>
                </small>
                {face.number && <small className="type-num text-badge leading-tight text-muted-foreground">#{face.number}</small>}
              </button>
            ) : (
              <span className={`type-num grid size-9 place-items-center text-detail ${now ? (yours ? "text-chyron-line" : "text-foreground") : "text-muted-foreground/60"}`}>{n + 1}</span>
            )}
          </span>
        );
      })}
    </>
  );
}

/** Your queue: a star adds or takes someone out, shown at once and saved straight away (then the server's copy again). */
function useQueue(seasonId: string, show: ShowData, game: DraftGame) {
  const nm = useContext(CastNames);
  const [pending, setPending] = useState<string[] | null>(null);
  const write = useDraftWrite(seasonId, show);
  const queue = pending ?? game.queue;
  const toggle = async (id: string, name: string) => {
    const next = queue.includes(id) ? queue.filter((x) => x !== id) : [...queue, id];
    setPending(next);
    toast(next.includes(id) ? `${nm.name(name)} starred` : `${nm.name(name)}'s star is off`);
    await write(game.leagueId, { action: "queue", castawayIds: next });
    setPending(null);
  };
  return { queue, toggle };
}

function Segments<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: [T, ReactNode][] }) {
  return (
    <div className="mx-4 mt-3 flex gap-[3px] rounded-[3px] bg-card p-[3px]" role="tablist">
      {items.map(([k, label]) => (
        <button
          key={k}
          type="button"
          role="tab"
          aria-selected={value === k}
          data-seg={k}
          onClick={() => onChange(k)}
          className={`nd-press h-11 flex-1 rounded-[2px] text-detail font-bold ${value === k ? "chosen" : "text-muted-foreground"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** Somebody's card in the draft (step 6; the user, 2026-11-15: tapping one "should" open it), with the draft's own actions in its foot. */
function DraftFaceSheet({ seasonId, show, sport, face, onClose, foot, line = null }: { seasonId: string; show: ShowData; sport: boolean; face: DraftFace | null; onClose: () => void; foot: ReactNode; /** An athlete's one line, first on their sheet ("24.3 points a game": what an auction's price rests on). */ line?: string | null }) {
  const nm = useContext(CastNames);
  const [last, setLast] = useState(face);
  if (face && face !== last) setLast(face);
  const f = face ?? last;
  // The card's own doors (a holder, a compare) open over it, as levels of one path (game-sheets.tsx).
  const drill = useGameDrill(show);
  const at = { show, seasonId, go: drill, foot, open: !!face, onOpenChange: (o: boolean) => !o && onClose() };
  return (
    <>
      {f && (sport ? <AthleteFace key={f.id} {...at} league={show.header?.sportsLeague ?? ""} who={{ name: f.name, role: nm.role(f.name), photo: f.photo, team: f.tribe?.name ?? null }} line={line} /> : <ShowFace key={f.id} {...at} name={f.name} photo={f.photo} />)}
      {drill.sheets}
    </>
  );
}

/** The sheet's foot: what you can do with them in the draft, the yellow only when it's your pick. */
function SheetFoot({ children, line }: { children: ReactNode; line?: ReactNode }) {
  return (
    <div data-draft-sheet-foot className="flex flex-col gap-2 pt-1">
      {line && <p className="text-detail text-muted-foreground">{line}</p>}
      <div className="flex gap-2">{children}</div>
    </div>
  );
}

// ---------- the turn-based draft ----------

function SnakeRoom({ seasonId, show, game, onSettings, sport }: { seasonId: string; show: ShowData; game: DraftGame; onSettings: () => void; sport: boolean }) {
  const nm = useContext(CastNames);
  const write = useDraftWrite(seasonId, show);
  const live = game.phase === "live";
  const clock = game.clock;
  // Seconds only while a pick timer counts down; without one, a minute is enough to see a turn dragging on.
  const now = useNow(!!clock?.endsAt);
  const [view, setView] = useState<"board" | "picks" | "queue">("board");
  const [showTaken, setShowTaken] = useState(false);
  const [picking, setForWho] = useState<string | null>(null);
  const [sel, setSel] = useState<{ n: number; id: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [looking, setLooking] = useState<DraftFace | null>(null);
  const { queue, toggle } = useQueue(seasonId, show, game);
  const mine = !!clock && clock.playerId === game.you;
  // Picking for someone lasts their turn: once anyone picks, it's over.
  const forWho = picking && clock?.playerId === picking ? picking : null;
  const acting = !!clock && (mine || forWho === clock.playerId);
  const selectedFace = sel && clock && sel.n === clock.n && !game.owners[sel.id] ? game.cast.find((c) => c.id === sel.id) : null;
  const selected = selectedFace;
  const ownerOf = (id: string) => game.owners[id]?.[0];
  const available = game.cast.filter((c) => !ownerOf(c.id));
  const since = clock?.since ? Date.parse(clock.since) : null;
  const ends = clock?.endsAt ? Date.parse(clock.endsAt) : null;
  const timeUp = ends != null && now >= ends;
  const slow = !!clock && !mine && (timeUp || (ends == null && since != null && now - since > SLOW_MS));
  const onClock = clock ? (seatOf(game, clock.playerId)?.name ?? "someone") : "";

  // The pick timer ran out and the game picks from their queue: anyone here says so, and the server checks the clock.
  const expired = useRef<number | null>(null);
  useEffect(() => {
    if (!clock || ends == null || game.away !== "queue" || expired.current === clock.n) return;
    const wait = Math.max(0, ends - Date.now()) + 800;
    const t = setTimeout(() => {
      expired.current = clock.n;
      void draftAct(seasonId, game.leagueId, { action: "expire", n: clock.n }).catch(() => {});
    }, wait);
    return () => clearTimeout(t);
  }, [clock, ends, game.away, game.leagueId, seasonId]);

  async function draft(pick?: DraftFace) {
    const selected = pick ?? selectedFace;
    if (!selected || !clock || busy) return;
    setBusy(true);
    const forName = forWho ? onClock : null;
    const ok = await write(game.leagueId, { action: "pick", castawayId: selected.id, n: clock.n }, forName ? `${nm.name(selected.name)} drafted for ${forName}` : `You drafted ${nm.name(selected.name)}`);
    setBusy(false);
    if (ok) {
      setSel(null);
      setForWho(null);
      setLooking(null);
    }
  }

  // A tap opens their sheet (the user, 2026-11-15); when you're acting it also selects them, so the bar below still offers Draft
  // once the sheet is closed. The star queues in one tap.
  const tap = (c: DraftFace) => {
    if (live && acting && !ownerOf(c.id)) setSel({ n: clock!.n, id: c.id });
    setLooking(c);
  };

  const faces = new Map(game.cast.map((c) => [c.id, c]));
  const list = showTaken ? game.cast : available;
  // Where you stand in the order: picks until yours (0: you're up), and the last pick in a line.
  const until = game.you ? game.turns.slice(game.made).indexOf(game.you) : -1;
  const lastPick = game.picks.at(-1);
  const lastLine = lastPick?.castawayId
    ? `${seatOf(game, lastPick.playerId)?.you ? "You" : first(seatOf(game, lastPick.playerId)?.name ?? "someone")} took ${nm.name(faces.get(lastPick.castawayId)?.name)}${lastPick.by ? `, made by ${lastPick.by}` : ""}${lastPick.auto ? ", from their starred ones" : ""}`
    : null;
  const whereYou = until === 1 ? "You're next" : until > 1 ? `${until} picks until yours` : game.you ? "Your team is full" : null;
  const mineIds = game.teams.find((t) => t.playerId === game.you)?.castawayIds ?? [];
  const tile = (c: DraftFace) => {
    const owner = ownerOf(c.id);
    return (
      <WallTile
        key={c.id}
        face={c}
        selected={selected?.id === c.id}
        taken={owner ? { id: seatOf(game, owner)?.userId ?? owner, name: seatOf(game, owner)?.name ?? "someone" } : null}
        starred={queue.includes(c.id)}
        onTap={() => tap(c)}
        onStar={game.you ? () => void toggle(c.id, c.name) : undefined}
      />
    );
  };

  return (
    <>
      {live && clock ? (
        <TurnCard
          game={game}
          tone={mine ? "you" : slow ? "away" : "quiet"}
          kick={mine ? "Your turn" : turnWords(onClock)}
          line={[
            mine ? "Tap whoever you want" : againWords(game, onClock),
            `pick ${clock.n} of ${game.turns.length}`,
            slow ? (clock.nudged ? "nudged, waiting for them" : timeUp ? "time’s up, waiting for them" : `their turn since ${timeOf(since!)}`) : ends != null ? (timeUp ? "time’s up" : `${calm(ends, now)} left`) : "no timer",
          ]
            .filter(Boolean)
            .join(" · ")
            .replace(/^./, (c) => c.toUpperCase())}
          until={until}
          note={!mine && until < 0 && game.you ? "Your team is full" : null}
          last={lastLine ? { face: lastPick?.castawayId ? (faces.get(lastPick.castawayId) ?? null) : null, words: lastLine } : null}
        >
          {!mine && game.runs && slow ? (
              <>
                {!clock.nudged && (
                  <button
                    type="button"
                    data-nudge
                    onClick={async () => {
                      if (await write(game.leagueId, { action: "nudge", n: clock.n })) toast(`Nudged ${onClock}: "You're up in the ${game.name} draft"`);
                    }}
                    className="nd-press h-11 flex-1 rounded-[3px] bg-card px-3 text-row font-bold outline-1 -outline-offset-1 outline-input"
                  >
                    Nudge
                  </button>
                )}
                {forWho !== clock.playerId && (
                  <button
                    type="button"
                    data-pick-for={clock.playerId}
                    onClick={() => {
                      setForWho(clock.playerId);
                      setView("board");
                    }}
                    className="nd-press h-11 flex-1 rounded-[3px] bg-card px-3 text-row font-bold outline-1 -outline-offset-1 outline-input"
                  >
                    Pick for {first(onClock)}
                  </button>
                )}
              </>
          ) : null}
        </TurnCard>
      ) : (
        <WaitingCard seasonId={seasonId} show={show} game={game} onSettings={onSettings} />
      )}

      {/* Whoever runs the game can always pick for someone; it's a button on the clock once their turn drags on. */}
      {live && clock && !mine && game.runs && !slow && !forWho && (
        <p className="px-4 text-right text-detail text-muted-foreground">
          Helping {first(onClock)}?{" "}
          <button
            type="button"
            data-pick-for={clock.playerId}
            onClick={() => {
              setForWho(clock.playerId);
              setView("board");
            }}
            className="nd-press h-11 font-bold text-foreground underline underline-offset-2"
          >
            Pick for them
          </button>
        </p>
      )}

      {forWho && (
        <div data-for-bar className="mx-4 mt-2 flex items-center gap-2 rounded-[3px] bg-[rgba(255,197,49,.12)] px-2.5 py-2 text-detail outline-1 -outline-offset-1 outline-chyron-line">
          <Hand className="size-4 flex-none text-chyron-line" aria-hidden />
          <span className="flex-1">
            Picking for <b>{onClock}</b> · on the phone with them?
          </span>
          <button
            type="button"
            onClick={() => {
              setForWho(null);
              setSel(null);
            }}
            className="font-bold text-chyron-line"
          >
            Cancel
          </button>
        </div>
      )}

      {!live && <OrderList seasonId={seasonId} show={show} game={game} />}

      {/* Your team as it fills, with the line for what it still needs (cast properties, after the round). */}
      {live && game.you && <YourSlots game={game} ids={mineIds} needs={game.needs ?? (sport ? holds(mineIds, game.cast, (n) => nm.role(n)) : null)} onFace={tap} small={sport} />}

      <Segments
        value={view}
        onChange={setView}
        items={[
          ["board", <>Available <b className="type-num ml-0.5 text-num-row">{available.length}</b></>],
          ...(live ? [["picks", "Picks"] as ["picks", ReactNode]] : []),
          ["queue", <>Starred <b className="type-num ml-0.5 text-num-row">{queue.filter((id) => !ownerOf(id)).length}</b></>],
        ]}
      />

      {view === "board" && live && !acting && game.you && queue.length === 0 && (
        <p data-queue-hint className="px-4 pt-2.5 text-detail text-muted-foreground">
          Star the ones you want: they&rsquo;ll be ready when it&rsquo;s your turn.
        </p>
      )}
      {view === "board" &&
        (sport ? (
          <DraftList
            league={show.header?.sportsLeague ?? null}
            scoring={game.scoring}
            list={available}
            selected={(c) => selected?.id === c.id}
            starred={(c) => queue.includes(c.id)}
            onTap={tap}
            onStar={game.you ? (c) => void toggle(c.id, c.name) : undefined}
            up={live && acting}
          />
        ) : (
          <>
            <Wall
              list={list}
              tribes
              taken={(c) => !!ownerOf(c.id)}
              render={tile}
              crowd={{
                on: selected ? [selected.id] : [],
                onTap: tap,
                line: (c) => (ownerOf(c.id) ? `Taken by ${seatName(game, ownerOf(c.id)!)}` : (c.tribe?.name ?? null)),
                end: game.you
                  ? (c) =>
                      ownerOf(c.id) ? null : (
                        <RowStar face={c} on={queue.includes(c.id)} onStar={() => void toggle(c.id, c.name)} />
                      )
                  : undefined,
              }}
              aside={
                game.made > 0 ? (
                  <button type="button" data-show-taken aria-pressed={showTaken} onClick={() => setShowTaken((v) => !v)} className="h-11 text-detail font-bold text-muted-foreground aria-pressed:text-foreground">
                    {showTaken ? "Hide taken" : "Show taken"}
                  </button>
                ) : null
              }
            />
            {!list.length && <p className="px-4 py-6 text-sm text-muted-foreground">Everyone&rsquo;s been drafted.</p>}
          </>
        ))}

      {view === "picks" && <PicksBoard game={game} onFace={tap} />}

      <DraftFaceSheet
        seasonId={seasonId}
        show={show}
        sport={sport}
        face={looking}
        onClose={() => setLooking(null)}
        foot={(() => {
          const c = looking;
          if (!c) return null;
          const owner = ownerOf(c.id);
          if (owner) return <SheetFoot line={owner === game.you ? "On your team" : `Taken by ${seatName(game, owner)}`}>{null}</SheetFoot>;
          const queued = queue.includes(c.id);
          const star = game.you ? (
            <Btn data-sheet-queue onClick={() => void toggle(c.id, c.name)} className="h-12 flex-1">
              <Star className="size-4" fill={queued ? "currentColor" : "none"} aria-hidden />
              {queued ? "Starred" : "Star"}
            </Btn>
          ) : null;
          return live && acting ? (
            <SheetFoot>
              {star}
              <Btn tone="must" data-sheet-draft disabled={busy} action={() => draft(c)} className="h-12 flex-[2]">
                {forWho ? `Draft for ${first(onClock)}` : `Draft ${nm.name(c.name)}`}
              </Btn>
            </SheetFoot>
          ) : (
            <SheetFoot line={live ? [`${onClock} is picking`, whereYou].filter(Boolean).join(" · ") : "The draft hasn't started"}>{star}</SheetFoot>
          );
        })()}
      />

      {view === "queue" && (
        <div className="pt-3">
          <p className="px-4 text-detail leading-snug text-muted-foreground">
            {game.timer && game.away === "queue" ? "If your time runs out, the first one here still free is picked for you." : `The ${sport ? "players" : show.words.people.toLowerCase()} you star are here when it’s your turn.`}
          </p>
          <div className="mt-2">
            {queue.map((id, i) => {
              const c = faces.get(id);
              if (!c) return null;
              const owner = ownerOf(id);
              return (
                <div key={id} data-queue-row={id} className={`mx-4 flex min-h-[62px] items-center gap-2.5 border-t border-border ${owner ? "opacity-45" : ""}`}>
                  {/* The row opens their sheet (Draft at its foot when you're up); its Draft button keeps its one tap. */}
                  <button type="button" data-door-cast={c.name} onClick={() => tap(c)} className="nd-press flex min-h-[62px] min-w-0 flex-1 items-center gap-2.5 text-left">
                    <span className="type-num w-5 text-num text-muted-foreground">{i + 1}</span>
                    <Face src={c.photo} name={c.name} className="size-[42px] rounded-[3px]" />
                    <span className="min-w-0 flex-1">
                      <b className="block text-row leading-snug">{sport ? nm.name(c.name) : c.name}</b>
                      <small className="block text-xs text-muted-foreground">{owner ? `Taken by ${seatName(game, owner)}` : [nm.role(c.name), c.tribe?.name, c.points != null ? pts(c.points) : null].filter(Boolean).join(" · ")}</small>
                    </span>
                  </button>
                  {!owner && acting && (
                    <button
                      type="button"
                      data-queue-draft
                      onClick={() => {
                        setSel({ n: clock!.n, id });
                        setView("board");
                      }}
                      className="h-9 rounded-[3px] bg-card px-3 text-detail font-bold outline-1 -outline-offset-1 outline-input"
                    >
                      Draft
                    </button>
                  )}
                </div>
              );
            })}
            {!queue.length && <p className="type-row px-4 py-4 font-normal text-muted-foreground">Nobody starred yet</p>}
          </div>
        </div>
      )}

      {acting && clock && (
        <div data-confirm className="nd-fixed-x nd-dock fixed bottom-0 z-30 flex items-center gap-2.5 border-t border-border bg-card px-4 pb-[calc(18px+env(safe-area-inset-bottom,0px))] pt-3 shadow-[0_-10px_24px_rgba(0,0,0,.35)]">
          {selected ? (
            <>
              <Face src={selected.photo} name={selected.name} className="size-[46px] rounded-[3px]" />
              <span className="min-w-0 flex-1">
                <small className="block text-xs text-muted-foreground">{forWho ? `For ${onClock} · round ${clock.round}` : `Your round ${clock.round} pick`}</small>
                <b className="type-caption block text-[22px]">
                  <FitLine two className="name-gap" sizes={[22, 20, 18]}>{nm.name(selected.name)}</FitLine>
                </b>
              </span>
              <Btn tone="must" data-draft-go disabled={busy} action={() => draft()} className="h-12">
                Draft {nm.name(selected.name)}
              </Btn>
            </>
          ) : (
            <>
              <span className="flex-1">
                <small className="block text-xs text-muted-foreground">{forWho ? `Picking for ${onClock}` : "Your turn"}</small>
                <b className="text-base">{view === "board" ? "Tap" : "Choose"} a {sport ? "player" : show.words.person.toLowerCase()}</b>
              </span>
              {/* On Picks or Queue there's nobody to tap: the way to them (the check). */}
              {view !== "board" && (
                <Btn tone="must" data-see-available onClick={() => setView("board")} className="h-12">
                  See who&rsquo;s free
                </Btn>
              )}
            </>
          )}
        </div>
      )}
    </>
  );
}

/** Before the draft starts: when it does, and the Commissioner's Start and Pick a time (Draft settings). */
function WaitingCard({ seasonId, show, game, onSettings }: { seasonId: string; show: ShowData; game: DraftGame; onSettings: () => void }) {
  const write = useDraftWrite(seasonId, show);
  const at = game.scheduledAt ? Date.parse(game.scheduledAt) : null;
  const now = useNow(at != null && ticks(at));
  return (
    <>
      <ClockCard
        tone="quiet"
        lead={
          <span className="grid size-11 flex-none place-items-center rounded-[3px] bg-secondary text-foreground">
            {game.kind === "draw" ? <Shuffle className="size-5" aria-hidden /> : game.kind !== "snake" ? <Eye className="size-5" aria-hidden /> : <Users className="size-5" aria-hidden />}
          </span>
        }
        kick={game.kind === "blind" ? "Blind draft" : game.kind === "auction" ? "The auction" : game.kind === "draw" ? "The draw" : "The draft"}
        line={
          at != null
            ? `${game.kind === "draw" ? "Drawn" : "Starts"} ${airTime(at)} · ${calm(at, now)}`
            : game.waits
              ? game.waits
              : game.commissioner
                ? game.kind === "draw"
                  ? "Nobody has a team until you draw them"
                  : `Nobody can ${game.kind === "auction" ? "bid" : "pick"} until you start it`
                : `Waiting for ${game.runBy ?? "whoever runs the game"} to ${game.kind === "draw" ? "draw the teams" : "start the draft"}`
        }
      />
      {game.commissioner && (
        <div className="mx-4 mt-3 flex gap-2">
          <Btn data-pick-time onClick={onSettings} className="flex-none">
            {at != null ? "Change time" : "Pick a time"}
          </Btn>
          <Btn
            // With a time set it starts by itself: starting it now is optional, so never the yellow (the One Chyron Rule).
            tone={at != null && !game.late ? "optional" : "must"}
            className="flex-1"
            data-draft-start
            onClick={async () => {
              if (await write(game.leagueId, { action: "start" })) toast(game.kind === "draw" ? "The teams are drawn" : game.kind === "auction" ? "The bidding is open: everyone can bid" : game.kind === "blind" ? "The draft is open: everyone can pick" : `The draft is open: ${seatName(game, game.turns[0])} ${game.turns[0] === game.you ? "pick" : "picks"} first`);
            }}
          >
            {game.kind === "auction" ? "Open the bidding now" : game.kind === "draw" ? "Draw the teams now" : "Start the draft now"}
          </Btn>
        </div>
      )}
    </>
  );
}

/** Out of a hat (step A10 part 3's draw): nobody picks, so until it's drawn there's how it goes, who's in it, and the one button; drawn, the teams turn over
 *  together, as a blind draft's do (BlindReveal). It had no room: "Draw the teams" opened "No draft room here". */
function DrawRoom({ seasonId, show, game, onSettings }: { seasonId: string; show: ShowData; game: DraftGame; onSettings: () => void }) {
  const people = (game.size === 1 ? show.words.person : show.words.people).toLowerCase();
  // (At your own pace a game's people are whoever's here when the teams come: GhostLogic.paceSeat.)
  const shuts = !!show.play?.find((g) => g.leagueId === game.leagueId)?.ownPace;
  return (
    <div data-draw-room>
      <WaitingCard seasonId={seasonId} show={show} game={game} onSettings={onSettings} />
      <section className="mt-6 px-4">
        <h2 className="type-head">Who&rsquo;s in it</h2>
        <p className="mb-2 mt-1 text-pretty text-detail text-muted-foreground">
          Everyone&rsquo;s dealt {game.size} {people} at random, all at once.{shuts ? " Nobody new can join after." : ""}
        </p>
        <ul>
          {game.seats.map((s) => (
            <li key={s.playerId} data-seat={s.playerId} className="flex min-h-12 items-center gap-3 border-t border-border">
              <SeatFace game={game} playerId={s.playerId} />
              <b className="min-w-0 flex-1 truncate text-row">{s.name}</b>
              {s.you && <span className="type-kicker rounded-[2px] bg-secondary px-1.5 py-0.5 ">You</span>}
              {s.bot && <span className="type-kicker rounded-[2px] bg-secondary px-1.5 py-0.5 text-muted-foreground">Bot</span>}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/** Before a turn-based draft starts: the order, picks going down the list and back up; the Commissioner can shuffle it. */
function OrderList({ seasonId, show, game }: { seasonId: string; show: ShowData; game: DraftGame }) {
  const write = useDraftWrite(seasonId, show);
  return (
    <section className="mt-6 px-4">
      <div className="mb-1 flex items-baseline justify-between">
        <h2 className="type-caption text-[24px]">The order</h2>
        {game.commissioner && (
          <button
            type="button"
            data-shuffle
            onClick={() => {
              const order = [...game.seats.map((s) => s.playerId)];
              for (let i = order.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [order[i], order[j]] = [order[j], order[i]];
              }
              void write(game.leagueId, { action: "order", order }, "Shuffled the order");
            }}
            className="flex h-9 items-center gap-1.5 text-detail font-bold"
          >
            <Shuffle className="size-4" aria-hidden />
            Shuffle
          </button>
        )}
      </div>
      <p className="mb-2 text-detail text-muted-foreground">
        {/* The snake as this game's seats run it (it said "1, 2, 3, then 3, 2, 1" for four and five seats too: E3's Outlast review). */}
        {game.size === 1 ? (
          "1 pick each, down the list."
        ) : (
          <>
            {game.size} picks each. Picks go down the list, then back up: {crowded(game) ? `1 to ${game.seats.length}, then ${game.seats.length} to 1` : `${game.seats.map((_, i) => i + 1).join(", ")}, then ${game.seats.map((_, i) => game.seats.length - i).join(", ")}`}.
          </>
        )}
      </p>
      <ol>
        {game.seats.map((s, i) => (
          <li key={s.playerId} data-seat={s.playerId} className="flex min-h-12 items-center gap-3 border-t border-border">
            <span className="type-num w-6 text-center text-num text-muted-foreground">{i + 1}</span>
            <SeatFace game={game} playerId={s.playerId} />
            <b className="min-w-0 flex-1 truncate text-row">{s.name}</b>
            {s.you && <span className="type-kicker rounded-[2px] bg-secondary px-1.5 py-0.5 ">You</span>}
            {s.bot && <span className="type-kicker rounded-[2px] bg-secondary px-1.5 py-0.5 text-muted-foreground">Bot</span>}
          </li>
        ))}
      </ol>
    </section>
  );
}

function DraftDone({ seasonId, show, game, sport }: { seasonId: string; show: ShowData; game: DraftGame; sport: boolean }) {
  const name = showName(show);
  // The board's faces open their sheet, whose team they're on at its foot (the drill pass, 2026-11-17).
  const [looking, setLooking] = useState<DraftFace | null>(null);
  const owner = looking ? game.owners[looking.id]?.[0] : null;
  const picks = game.teams.reduce((n, t) => n + t.castawayIds.length, 0);
  // Rule 2 for a draft (lane 6 part 22): a one-game draft its game's kickoff closed with picks unmade says so, and how many it made.
  const all = game.seats.length * game.size;
  const shut = !!game.shut && picks < all;
  return (
    <div data-draft-done={shut ? "shut" : ""} className="pb-6">
      <div className="px-4 pb-4 pt-10">
        {/* The heading says it's done; the tag only when the game's start shut it, and never in the yellow of a move. */}
        {shut && (
          <span className="type-caption inline-block bg-quiet-tag py-[5px] pl-[9px] pr-[18px] text-detail tracking-[0.06em] text-quiet-tag-foreground [clip-path:polygon(0_0,100%_0,calc(100%-9px)_100%,0_100%)]">
            {`Closed at ${startWord(show.header?.sportsLeague)}`}
          </span>
        )}
        <h1 className="type-caption mt-3 text-[52px] leading-[.9]">
          {sport ? draftSaid(game.name).head.replace(/^A draft$/, "The draft") : game.name}
          <br />
          is set
        </h1>
        <p className="mt-2 text-muted-foreground">
          {sport && draftSaid(game.name).on ? `${draftSaid(game.name).on} · ` : ""}
          {shut ? (picks ? `${picks} of ${all} picks made · the game began before the rest` : "Nobody picked before the game began") : `${picks} ${picks === 1 ? "pick" : "picks"}`}
          {game.madeFor ? ` · ${game.madeFor} made for someone else` : ""}
        </p>
      </div>
      {/* The board is the teams: a column each, in the order they picked (step 6). */}
      <div className="nd-team-in" style={{ ["--d" as string]: "0.1s" }}>
        <PicksBoard game={game} onFace={setLooking} />
      </div>
      <DraftFaceSheet seasonId={seasonId} show={show} sport={sport} face={looking} onClose={() => setLooking(null)} foot={owner ? <SheetFoot line={owner === game.you ? "On your team" : `On ${seatName(game, owner)}'s team`}>{null}</SheetFoot> : null} />
      <div className="px-4 pt-6">
        {/* The page's one action, so its yellow (the main session, 2026-12-22). A sport's goes on to the game drafted for, never its team's season (the user, 2026-12-21: "the tap in should be contextual"). */}
        <BtnLink tone="must" wide href={sport ? paths.gamePage(seasonId, game.leagueId) : paths.show(seasonId)} replace>
          {sport ? "Go to the game" : `Go to ${name}`}
        </BtnLink>
      </div>
    </div>
  );
}

// ---------- the blind draft ----------

function BlindRoom({ seasonId, show, game, onSettings, sport }: { seasonId: string; show: ShowData; game: DraftGame; onSettings: () => void; sport: boolean }) {
  const nm = useContext(CastNames);
  const write = useDraftWrite(seasonId, show);
  const live = game.phase === "live";
  const youLocked = !!game.you && game.locked.includes(game.you);
  const [picking, setForWho] = useState<string | null>(null);
  // Your own picks not locked in yet survive Back and a reload (E3, BACKLOG 448: Back with 3 of 5 picked lost all three): kept for this
  // game in the tab's session, cleared once you lock in. Picks made for someone away aren't kept.
  const keepKey = `gys.blind-picks.${game.leagueId}.${game.you ?? ""}`;
  const keptOwn = (): string[] => {
    try {
      const kept = JSON.parse(sessionStorage.getItem(keepKey) ?? "[]");
      const free = new Set(game.cast.map((c) => c.id));
      return Array.isArray(kept) ? kept.filter((id): id is string => typeof id === "string" && free.has(id)) : [];
    } catch {
      return [];
    }
  };
  const [team, setTeam] = useState<string[]>(keptOwn);
  const [busy, setBusy] = useState(false);
  const [looking, setLooking] = useState<DraftFace | null>(null);
  // Picking for someone ends once they're in (they locked in themselves, or someone else did it for them).
  const forWho = picking && !game.locked.includes(picking) ? picking : null;
  useEffect(() => {
    if (forWho || !game.you) return;
    try {
      if (team.length) sessionStorage.setItem(keepKey, JSON.stringify(team));
      else sessionStorage.removeItem(keepKey);
    } catch {
      /* no session storage: picks live on the screen only */
    }
  }, [team, forWho, keepKey, game.you]);
  const acting = forWho ?? game.you;
  const lockedHere = !forWho && youLocked;
  const shown = lockedHere ? (game.mine ?? []) : team;
  const teamRow = useBackToStart<HTMLDivElement>(shown[0] ?? null);
  const faces = new Map(game.cast.map((c) => [c.id, c]));
  const waiting = game.seats.filter((s) => !game.locked.includes(s.playerId));
  // Whoever isn't in, you aside: past three of them, picking for one is a button and a list (l7-p18-twelve-shape.md T13).
  const away = waiting.filter((s) => !s.you);
  const forName = forWho ? (seatOf(game, forWho)?.name ?? "someone") : null;

  // How many the sheet names: a team, or everyone left to pick when that's fewer (BACKLOG 60: a later stage's draft from who's
  // still in; the engine's BlindDraftLogic.sheetSize). `game.cast` is who can be drafted.
  const need = Math.min(game.size, game.cast.length || game.size);
  const short = need < game.size;

  const toggle = (id: string) => {
    if (!live) return toast.quiet("The draft hasn't started yet");
    if (lockedHere) return toast.quiet("You're locked in. Change it to pick again.");
    if (team.includes(id)) setTeam(team.filter((x) => x !== id));
    else if (team.length < need) setTeam([...team, id]);
    else toast.quiet("Take someone out first");
  };

  async function lockIn() {
    if (!acting || team.length !== need || busy) return;
    setBusy(true);
    // Alone, locking in is the reveal: nothing waits on anyone (round e3r §7).
    const ok = await write(game.leagueId, { action: "lock", playerId: acting, castawayIds: team }, forName ? `Locked in for ${forName}` : game.seats.length > 1 ? "Locked in. You can change it until everyone is in." : "Your team is set.");
    setBusy(false);
    if (ok) {
      // Back to your own picks after locking in for someone away; your own lock clears them.
      setTeam(forName ? keptOwn() : []);
      setForWho(null);
    }
  }

  return (
    <>
      {live ? (
        <ClockCard
          tone="quiet"
          lead={
            <span className="grid size-11 flex-none place-items-center rounded-[3px] bg-secondary text-chyron-line">
              <EyeOff className="size-5" aria-hidden />
            </span>
          }
          kick={forName ? `Picking for ${forName}` : lockedHere ? "You're in" : "Pick in private"}
          line={lockedHere ? "You can change your team until everyone's in" : short ? `Only ${need} left to pick: choose ${need === 1 ? "them" : `all ${need}`}. Nobody sees until everyone's in.` : `Choose ${game.size}. Nobody sees until everyone's in.`}
        />
      ) : (
        <WaitingCard seasonId={seasonId} show={show} game={game} onSettings={onSettings} />
      )}

      {crowded(game) ? <WaitingOn game={game} verb="picking" /> : <div data-in-row className="flex justify-around px-4 pt-3">
        {game.seats.map((s) => {
          const isIn = game.locked.includes(s.playerId);
          return (
            <span key={s.playerId} data-in={isIn || undefined} className={`flex flex-col items-center gap-1 text-badge ${isIn ? "" : "opacity-55"}`}>
              <Avatar id={s.userId ?? s.playerId} name={s.name} size={30} />
              <b className="max-w-[72px] truncate text-[12px] font-semibold">{s.you ? "You" : first(s.name)}</b>
              <small className={isIn ? "font-bold text-good" : "text-muted-foreground"}>{isIn ? "In" : live ? "Picking" : game.phase === "waiting" ? "Joined" : "Waiting"}</small>
            </span>
          );
        })}
      </div>}

      {forWho && (
        <div data-for-bar className="mx-4 mt-2 flex items-center gap-2 rounded-[3px] bg-[rgba(255,197,49,.12)] px-2.5 py-2 text-detail outline-1 -outline-offset-1 outline-chyron-line">
          <Hand className="size-4 flex-none text-chyron-line" aria-hidden />
          <span className="flex-1">
            Picking for <b>{forName}</b>. You won&rsquo;t see anything they picked.
          </span>
          <button
            type="button"
            onClick={() => {
              setForWho(null);
              setTeam(keptOwn());
            }}
            className="font-bold text-chyron-line"
          >
            Cancel
          </button>
        </div>
      )}

      {live && (
        // (More than five: one line that swipes, the sixth cut in half by the edge, as the captain's row is: ../ui/captain.tsx.)
        <div ref={teamRow} data-my-team className={`gap-[7px] px-4 pt-3 ${need > 5 ? "flex snap-x scroll-px-4 overflow-x-auto overscroll-x-contain [scrollbar-width:none] *:flex-[0_0_calc((100%_-_19px)/5.5)] *:snap-start" : need === 5 ? "grid grid-cols-5" : "grid grid-cols-4"}`}>
          {Array.from({ length: need }, (_, i) => {
            const c = faces.get(shown[i]);
            // The first is your captain (1186); a tap on another makes them it, and a tap on the captain is their card, as anybody's is in a game with none.
            const makes = !!game.captain && !lockedHere && i > 0;
            return c ? (
              <button
                key={i}
                type="button"
                data-slot={c.id}
                data-door-cast={makes ? undefined : c.name}
                data-makes-captain={makes || undefined}
                onClick={() => (makes ? setTeam(captainFirst(team, c.id)) : setLooking(c))}
                aria-label={makes ? `Make ${nm.name(c.name)} your captain` : c.name}
                className="relative isolate flex aspect-square items-end overflow-hidden rounded-[3px] p-1 text-white"
              >
                <Face src={c.photo} name={c.name} className="absolute inset-0 -z-10 size-full" />
                {!!game.captain && i === 0 && <CaptainTag times={game.captain} />}
                <b className="type-caption w-full min-w-0 text-[12px] [text-shadow:0_1px_4px_#000]">
                  <FitName px={12}>{nm.name(c.name)}</FitName>
                </b>
              </button>
            ) : (
              <span key={i} className="type-num grid aspect-square place-items-center rounded-[3px] text-num text-muted-foreground outline-1 -outline-offset-1 outline-input">
                {i + 1}
              </span>
            );
          })}
        </div>
      )}

      {live && !!game.captain && need > 1 && (
        <p data-captain-says className="px-4 pt-2 text-row font-semibold">
          {shown.length ? nm.name(faces.get(shown[0])?.name ?? "") : "Your first pick"} {scoresSay(game.captain)}
          {/* (Two lines from the start, so the list under them stays where it is as the second's picked.) */}
          <span className="block text-detail font-normal text-muted-foreground">{lockedHere || shown.length < 2 ? "That’s your captain" : "Tap another to change captain"}</span>
        </p>
      )}
      <p className="px-4 pt-3 text-detail text-muted-foreground">The same {show.words.person.toLowerCase()} can be on several teams.</p>
      {sport ? (
        <DraftList league={show.header?.sportsLeague ?? null} scoring={game.scoring} list={game.cast} selected={(c) => shown.includes(c.id)} onTap={setLooking} />
      ) : (
        <Wall list={game.cast} tribes crowd={{ on: shown, onTap: setLooking }} render={(c) => <WallTile key={c.id} face={c} selected={shown.includes(c.id)} onTap={() => setLooking(c)} />} />
      )}
      <DraftFaceSheet
        seasonId={seasonId}
        show={show}
        sport={sport}
        face={looking}
        onClose={() => setLooking(null)}
        foot={
          looking && live && !lockedHere ? (
            <SheetFoot line={`${team.length} of ${need} picked`}>
              <Btn
                data-sheet-pick
                tone={shown.includes(looking.id) ? "optional" : "must"}
                onClick={() => {
                  toggle(looking.id);
                  setLooking(null);
                }}
                className="h-12 flex-1"
              >
                {shown.includes(looking.id) ? "Take them out" : team.length < need ? "Add to your team" : "Your team is full"}
              </Btn>
            </SheetFoot>
          ) : looking ? (
            <SheetFoot line={lockedHere ? "You're locked in. Change it to pick again." : "The draft hasn't started"}>{null}</SheetFoot>
          ) : null
        }
      />

      {live && game.runs && away.length > 3 && !forWho && (
        <HelpSomeone
          seats={away}
          title="Pick for someone away"
          line="You won't see anything they picked."
          onPick={(id) => {
            setForWho(id);
            setTeam([]);
            window.scrollTo(0, 0);
          }}
        />
      )}
      {live && game.runs && away.length > 0 && away.length <= 3 && !forWho && (
        <div className="flex flex-wrap items-center gap-1.5 px-4 pb-6 pt-1 text-detail text-muted-foreground">
          <span>Someone away?</span>
          {away.map((s) => (
              <button
                key={s.playerId}
                type="button"
                data-pick-for={s.playerId}
                onClick={() => {
                  setForWho(s.playerId);
                  setTeam([]);
                }}
                className="h-8 rounded-[3px] bg-card px-2.5 text-detail font-bold text-foreground outline-1 -outline-offset-1 outline-input"
              >
                Pick for {first(s.name)}
              </button>
            ))}
        </div>
      )}

      {live && acting && (
        <div data-confirm className="nd-fixed-x nd-dock fixed bottom-0 z-30 flex items-center gap-2.5 border-t border-border bg-card px-4 pb-[calc(18px+env(safe-area-inset-bottom,0px))] pt-3 shadow-[0_-10px_24px_rgba(0,0,0,.35)]">
          {lockedHere ? (
            <>
              <span className="min-w-0 flex-1">
                <small className="block text-xs text-muted-foreground">
                  {game.locked.length} of {game.seats.length} in
                </small>
                <b className="type-caption block text-[22px] leading-none">{waiting.length ? `Waiting for ${waiting.length === 1 ? first(waiting[0].name) : `${waiting.length} more`}` : "Revealing…"}</b>
              </span>
              <Btn
                data-unlock
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  const ok = await write(game.leagueId, { action: "unlock", playerId: game.you! });
                  setBusy(false);
                  if (ok) setTeam(game.mine ?? []);
                }}
                className="h-12"
              >
                Change
              </Btn>
            </>
          ) : (
            <>
              <span className="min-w-0 flex-1">
                <small className="block text-xs text-muted-foreground">
                  {team.length} of {need}
                </small>
                <b className="type-caption block truncate text-[22px]">{team.length < need ? `Pick ${need - team.length} more` : "Ready"}</b>
              </span>
              <Btn tone={team.length === need ? "must" : "optional"} data-lock disabled={busy || team.length !== need} action={lockIn} className="h-12">
                <Lock className="size-4" aria-hidden />
                {forName ? `Lock in for ${first(forName)}` : "Lock in"}
              </Btn>
            </>
          )}
        </div>
      )}
    </>
  );
}

// ---------- the auction (lane 7 part 15; docs/design-round/l7-p15-auction-shape.md) ----------

const cash = (n: number) => `$${n.toLocaleString("en-US")}`;

type SetRows = (next: BidRow[] | ((was: BidRow[]) => BidRow[])) => void;

/** One bid's down, price and up: in its row, and on the castaway's card. */
function BidSteps({ rows, r, who, m, step, set, onOut }: { rows: BidRow[]; r: BidRow; who: string; m: BidMoney; step: number; set: SetRows; onOut?: () => void }) {
  const up = raise(rows, r.castawayId, step, m);
  const low = r.bid <= m.floor;
  // The down that reaches the lowest price turns into "take them out" under the thumb: not till a beat later.
  const reached = useRef(0);
  const box = "grid size-9 place-items-center rounded-[2px] outline-1 -outline-offset-1 outline-input";
  return (
    <span className="flex flex-none items-center gap-1">
      <button
        type="button"
        data-bid-down={who}
        aria-label={low && onOut ? `Take ${who} out` : `${who} down $${step}`}
        disabled={low && !onOut}
        onClick={(e) => {
          if (low) {
            if (e.timeStamp - reached.current > 450) onOut?.();
            return;
          }
          reached.current = e.timeStamp;
          set(lower(rows, r.castawayId, step, m));
        }}
        className="nd-press grid size-11 flex-none place-items-center disabled:opacity-35"
      >
        <span className={box}>{low && onOut ? <X className="size-[18px]" aria-hidden /> : <Minus className="size-[18px]" aria-hidden />}</span>
      </button>
      <b data-bid-price aria-live="polite" className="type-num w-[52px] flex-none text-center text-num">{cash(r.bid)}</b>
      <button type="button" data-bid-up={who} aria-label={`${who} up $${step}`} disabled={up === rows} onClick={() => set(up)} className="nd-press grid size-11 flex-none place-items-center disabled:opacity-35">
        <span className={box}>
          <Plus className="size-[18px]" aria-hidden />
        </span>
      </button>
    </span>
  );
}

/** Your bids as rows, one connected panel, in the order they were tapped: the face, the name (with "Backup" on whoever is under the bids that
 *  make your team), down, the price, up. With no `set` (you're in) they're read only. */
function BidRows({ game, rows, m, step, set, onFace }: { game: DraftGame; rows: BidRow[]; m: BidMoney; step: number; set?: SetRows; onFace: (c: DraftFace) => void }) {
  const nm = useContext(CastNames);
  const faces = new Map(game.cast.map((c) => [c.id, c]));
  const backups = bidBackups(rows, m.need);
  const out = (r: BidRow, i: number) => {
    set!((was) => was.filter((x) => x.castawayId !== r.castawayId));
    // Back where they were, the others as they are now.
    toast(`Took ${nm.name(faces.get(r.castawayId)?.name)} out`, { undo: () => set!((was) => (was.some((x) => x.castawayId === r.castawayId) ? was : [...was.slice(0, i), r, ...was.slice(i)])) });
  };
  return (
    <ul data-bid-rows className="mx-4 rounded-[4px] bg-card">
      {rows.map((r, i) => {
        const c = faces.get(r.castawayId);
        if (!c) return null;
        const who = nm.name(c.name);
        return (
          <li key={r.castawayId} data-bid={who} data-backup={backups.has(r.castawayId) || undefined} className="flex h-14 items-center gap-1 border-t border-border pl-3 pr-1.5 first:border-t-0">
            <button type="button" onClick={() => onFace(c)} className="nd-press flex h-full min-w-0 flex-1 items-center gap-3 text-left">
              <Face src={c.photo} name={c.name} className="size-10 flex-none rounded-[3px]" />
              <span className="min-w-0">
                <span className="type-row block leading-tight">
                  <FitName px={15}>{who}</FitName>
                </span>
                {backups.has(r.castawayId) && <small className="block text-detail leading-tight text-muted-foreground">Backup</small>}
              </span>
            </button>
            {set ? <BidSteps rows={rows} r={r} who={who} m={m} step={step} set={set} onOut={() => out(r, i)} /> : <b data-bid-price className="type-num flex-none pr-2 text-num">{cash(r.bid)}</b>}
          </li>
        );
      })}
    </ul>
  );
}

/** The auction's room: a sheet of sealed bids. Its sums are auction-sheet.ts's: what you bid can always be paid for. */
function AuctionRoom(p: { seasonId: string; show: ShowData; game: DraftGame; onSettings: () => void; sport: boolean }) {
  return p.sport && p.game.auction?.places ? <SportAuction {...p} /> : <ShowAuction {...p} />;
}

/** A sport's: its own sheet (auction-sport.tsx), with this room's waiting card, player's card and write. */
function SportAuction({ seasonId, show, game, onSettings }: { seasonId: string; show: ShowData; game: DraftGame; onSettings: () => void }) {
  const names = useContext(CastNames);
  const write = useDraftWrite(seasonId, show);
  return (
    <SportAuctionRoom
      game={game}
      league={show.header?.sportsLeague ?? null}
      names={names}
      write={write}
      waiting={<WaitingCard seasonId={seasonId} show={show} game={game} onSettings={onSettings} />}
      sheet={(face, onClose, foot, line) => <DraftFaceSheet seasonId={seasonId} show={show} sport face={face} onClose={onClose} foot={foot} line={line} />}
    />
  );
}

function ShowAuction({ seasonId, show, game, onSettings, sport }: { seasonId: string; show: ShowData; game: DraftGame; onSettings: () => void; sport: boolean }) {
  const nm = useContext(CastNames);
  const write = useDraftWrite(seasonId, show);
  const a = game.auction!;
  const live = game.phase === "live";
  const youIn = !!game.you && game.locked.includes(game.you);
  const m: BidMoney = { total: a.total, floor: a.floor, need: Math.min(game.size, game.cast.length || game.size) };
  const faces = new Map(game.cast.map((c) => [c.id, c]));
  const [picking, setForWho] = useState<string | null>(null);
  // Bids not locked in survive Back, a reload and a phone that drops the app, as a blind draft's picks do in their tab (E3, BACKLOG 448);
  // someone else's aren't kept.
  const keepKey = `gys.bids.${game.leagueId}.${game.you ?? ""}`;
  const kept = (): BidRow[] => {
    try {
      const was = JSON.parse(localStorage.getItem(keepKey) ?? "[]");
      return Array.isArray(was) ? was.filter((r): r is BidRow => typeof r?.castawayId === "string" && Number.isInteger(r?.bid) && faces.has(r.castawayId)) : [];
    } catch {
      return [];
    }
  };
  const [rows, setRows] = useState<BidRow[]>(kept);
  const [step, setStep] = useState<"5" | "1">("5");
  const [looking, setLooking] = useState<DraftFace | null>(null);
  const [ask, setAsk] = useState(false);
  // Changing bids that are in: the ones you had stay in until you lock these in over them (the check: Change took them out, so whoever only
  // looked had none in at the close).
  const [changing, setChanging] = useState(false);
  const forWho = picking && !game.locked.includes(picking) ? picking : null;
  useEffect(() => {
    if (forWho || !game.you) return;
    try {
      if (rows.length) localStorage.setItem(keepKey, JSON.stringify(rows));
      else localStorage.removeItem(keepKey);
    } catch {
      /* no storage: the bids live on the screen only */
    }
  }, [rows, forWho, keepKey, game.you]);
  const acting = forWho ?? game.you;
  const done = !forWho && youIn && !changing;
  const shown = done ? (a.mine ?? []) : rows;
  const waiting = game.seats.filter((s) => !game.locked.includes(s.playerId));
  const away = waiting.filter((s) => !s.you);
  const forName = forWho ? (seatOf(game, forWho)?.name ?? "someone") : null;
  const person = sport ? "player" : show.words.person.toLowerCase();
  const people = sport ? "players" : show.words.people.toLowerCase();
  const closes = `Closes when everyone's in${a.closesAt ? `, or ${lockTime(Date.parse(a.closesAt))}` : ""}`;
  const open = m.need - rows.length;
  const next = openingBid(rows, m);
  const mineOn = looking ? rows.find((r) => r.castawayId === looking.id) : undefined;

  async function lockIn() {
    if (!acting) return;
    setAsk(false);
    const last = waiting.length === 1 && waiting[0].playerId === acting;
    // Your own needs no toast: the room turns to "You're in", or the bids open (it lay over Change, and over "Tap for the next one").
    const ok = await write(game.leagueId, { action: "bid", playerId: acting, bids: rows }, forName && !last ? `Locked in ${first(forName)}'s bids` : undefined);
    if (ok) {
      setRows(forName ? kept() : []);
      setForWho(null);
      setChanging(false);
    }
  }

  return (
    <>
      {live ? (
        <ClockCard
          tone="quiet"
          lead={
            <span className="grid size-11 flex-none place-items-center self-start rounded-[3px] bg-secondary text-foreground">
              <EyeOff className="size-5" aria-hidden />
            </span>
          }
          kick={forName ? `Bidding for ${first(forName)}` : done ? "You're in" : changing ? "Change your bids" : rows.length ? "Bid in secret" : "Place your bids"}
          line={
            done
              ? `You can change your bids until everyone's in${a.closesAt ? `, or ${lockTime(Date.parse(a.closesAt))}` : ""}`
              : rows.length || forName || changing
                ? closes
                : `Win ${m.need} ${m.need === 1 ? person : people} with ${cash(m.total)} of play money. Everyone bids in secret; the highest bid gets the ${person} and pays that much. A tie is drawn at random.`
          }
          sub={!done && !rows.length && !forName && !changing && a.closesAt ? `Closes ${lockTime(Date.parse(a.closesAt))}` : null}
        />
      ) : (
        <WaitingCard seasonId={seasonId} show={show} game={game} onSettings={onSettings} />
      )}

      {crowded(game) && <WaitingOn game={game} verb="bidding" />}
      {game.seats.length > 1 && !crowded(game) && (
        <div data-in-row className="flex justify-around px-4 pt-3">
          {game.seats.map((s) => {
            const isIn = game.locked.includes(s.playerId);
            return (
              <span key={s.playerId} data-in={isIn || undefined} className="flex flex-col items-center gap-1 text-detail">
                {/* The face alone fades: the words under it stay readable. */}
                <span className={isIn ? "" : "opacity-60"}>
                  <Avatar id={s.userId ?? s.playerId} name={s.name} size={30} />
                </span>
                <b className="max-w-[80px] truncate font-semibold">{s.you ? "You" : first(s.name)}</b>
                <small className={isIn ? "font-bold text-good" : "text-muted-foreground"}>{isIn ? "Bids in" : live ? "Not in yet" : "Joined"}</small>
              </span>
            );
          })}
        </div>
      )}

      {forWho && (
        <div data-for-bar className="mx-4 mt-3 flex items-center gap-2 rounded-[3px] bg-secondary px-3 py-2.5 text-detail">
          <Hand className="size-4 flex-none" aria-hidden />
          <span className="flex-1">
            Placing <b>{first(forName ?? "")}</b>&rsquo;s bids for them. You won&rsquo;t see anything they bid themselves.
          </span>
          <button
            type="button"
            onClick={() => {
              setForWho(null);
              setRows(kept());
            }}
            className="min-h-11 px-2 font-bold"
          >
            Cancel
          </button>
        </div>
      )}

      {live && shown.length > 0 && (
        <section data-your-bids className="mt-5">
          <div className="mb-2 flex min-h-11 items-center justify-between gap-3 px-4">
            <h2 className="type-section">{forName ? `${first(forName)}'s bids` : "Your bids"}</h2>
            {!done && (
              <span className="flex items-center gap-2.5">
                <small className="text-detail text-muted-foreground">Each tap</small>
                <span className="w-[104px]">
                  <Segmented label="How much each tap changes a bid" options={[{ id: "5", title: "$5" }, { id: "1", title: "$1" }]} value={step} onPick={setStep} attrs={(id) => ({ "data-bid-step": id })} />
                </span>
              </span>
            )}
          </div>
          <BidRows game={game} rows={shown} m={m} step={Number(step)} set={done ? undefined : setRows} onFace={setLooking} />
        </section>
      )}

      {done ? null : sport ? (
        <DraftList league={show.header?.sportsLeague ?? null} scoring={game.scoring} list={game.cast} selected={(c) => rows.some((r) => r.castawayId === c.id)} onTap={setLooking} />
      ) : (
        <Wall list={game.cast} tribes crowd={{ on: rows.map((x) => x.castawayId), onTap: setLooking, line: (c) => ((b) => (b === undefined ? (c.tribe?.name ?? null) : `$${b}`))(rows.find((x) => x.castawayId === c.id)?.bid) }} render={(c) => <WallTile key={c.id} face={c} price={rows.find((r) => r.castawayId === c.id)?.bid} onTap={() => setLooking(c)} />} />
      )}

      <DraftFaceSheet
        seasonId={seasonId}
        show={show}
        sport={sport}
        face={looking}
        onClose={() => setLooking(null)}
        foot={
          !looking ? null : !live || done ? (
            <SheetFoot line={done ? "Your bids are in. Change them to bid again." : "The bidding hasn't started"}>{null}</SheetFoot>
          ) : (
            <SheetFoot line={mineOn ? (bidBackups(rows, m.need).has(looking.id) ? "Your backup, if you're outbid" : `Your bid · ${cash(moneyLeft(rows, m))} left`) : open > 0 ? `${cash(moneyLeft(rows, m))} left for ${open === 1 ? "1 more" : `${open} more`} · you can change it after` : "A backup, if you're outbid: it spends what a lost bid gives back"}>
              {mineOn && <BidSteps rows={rows} r={mineOn} who={nm.name(looking.name)} m={m} step={Number(step)} set={setRows} />}
              {mineOn ? (
                <Btn
                  data-sheet-pick="out"
                  onClick={() => {
                    setRows(rows.filter((r) => r.castawayId !== looking.id));
                    setLooking(null);
                  }}
                  className="h-12 flex-1"
                >
                  Take the bid back
                </Btn>
              ) : (
                <Btn
                  data-sheet-pick="bid"
                  tone="must"
                  disabled={rows.length >= a.most}
                  onClick={() => {
                    setRows([...rows, { castawayId: looking.id, bid: next }]);
                    setLooking(null);
                  }}
                  className="h-12 flex-1"
                >
                  {rows.length >= a.most ? "That's every bid you can make" : `Bid ${cash(next)}`}
                </Btn>
              )}
            </SheetFoot>
          )
        }
      />

      {live && game.runs && away.length > 3 && !forWho && (
        <HelpSomeone
          seats={away}
          title="Bid for someone away"
          line="You won't see anything they bid themselves."
          onPick={(id) => {
            setForWho(id);
            setRows([]);
            window.scrollTo(0, 0);
          }}
        />
      )}
      {live && game.runs && away.length > 0 && away.length <= 3 && !forWho && (
        <div className={`flex flex-wrap items-center gap-2 px-4 pb-6 text-detail text-muted-foreground ${done ? "pt-6" : "pt-1"}`}>
          <span>Someone away?</span>
          {away.map((s) => (
              <button
                key={s.playerId}
                type="button"
                data-bid-for={s.playerId}
                onClick={() => {
                  setForWho(s.playerId);
                  setRows([]);
                  window.scrollTo(0, 0);
                }}
                className="h-11 rounded-[3px] bg-card px-3 text-detail font-bold text-foreground outline-1 -outline-offset-1 outline-input"
              >
                Place {first(s.name)}&rsquo;s bids
              </button>
            ))}
        </div>
      )}

      {live && <div aria-hidden className="h-10" />}
      {live && acting && (
        <div data-confirm className="nd-fixed-x nd-dock fixed bottom-0 z-30 border-t border-border bg-card px-4 pb-[calc(18px+env(safe-area-inset-bottom,0px))] pt-2.5 shadow-[0_-10px_24px_rgba(0,0,0,.35)]">
          {done ? (
            <div className="flex items-center gap-3">
              <span className="min-w-0 flex-1">
                <small className="block text-detail text-muted-foreground">
                  {game.locked.length} of {game.seats.length} in
                </small>
                <b className="type-head block">{waiting.length ? `Waiting for ${waiting.length > 2 && crowded(game) ? `${waiting.length} more` : andList(waiting.map((s) => first(s.name)))}` : "Opening…"}</b>
              </span>
              <Btn
                data-unbid
                onClick={() => {
                  setRows(a.mine ?? []);
                  setChanging(true);
                }}
                className="h-12"
              >
                Change
              </Btn>
            </div>
          ) : (
            <>
              <span className="flex items-baseline justify-between gap-3 text-detail text-muted-foreground">
                <small data-bid-says>{changing && !forWho ? "The bids you had stay in until you lock these in" : `${rows.length ? "Not in yet · " : ""}${rows.length ? sheetWords(rows, m, a.fill).replace(/^./, (c) => c.toLowerCase()) : sheetWords(rows, m, a.fill)}`}</small>
                {changing && !forWho && (
                  <button
                    type="button"
                    data-bid-keep
                    onClick={() => {
                      setRows([]);
                      setChanging(false);
                    }}
                    className="relative flex-none font-bold text-foreground before:absolute before:-inset-3 before:content-['']"
                  >
                    Cancel
                  </button>
                )}
              </span>
              <div className="mt-1 flex items-center gap-3">
                <span className="flex min-w-0 flex-1 items-baseline gap-1.5">
                  <b data-bid-left aria-live="polite" className="type-score text-headline-card">{cash(moneyLeft(rows, m))}</b>
                  <span className="text-row font-semibold">left</span>
                </span>
                {open > 0 && rows.length > 0 ? (
                  <Btn data-lock="short" onClick={() => setAsk(true)} className="h-12">
                    <Lock className="size-4" aria-hidden />
                    {forName ? `Lock in for ${first(forName)}` : "Lock in"}
                  </Btn>
                ) : (
                  <Btn tone={rows.length ? "must" : "optional"} data-lock disabled={!rows.length} action={lockIn} className="h-12">
                    <Lock className="size-4" aria-hidden />
                    {forName ? `Lock in for ${first(forName)}` : "Lock in"}
                  </Btn>
                )}
              </div>
            </>
          )}
        </div>
      )}
      <Sheet
        open={ask}
        onOpenChange={setAsk}
        title={`Lock in with ${rows.length} ${rows.length === 1 ? "bid" : "bids"}?`}
        subtitle={`${a.fill ? `${forName ? `${first(forName)} would` : "You'd"} be given ${open} more of whoever's left, ${cash(m.floor)} each.` : `${forName ? `${first(forName)} would` : "You'd"} play with nobody in ${open === 1 ? "1 place" : `${open} places`}.`} The other ${cash(moneyLeft(rows, m))} goes unused.`}
        foot={
          <div data-lock-ask className="flex gap-2">
            <Btn onClick={() => setAsk(false)} className="flex-1">
              Keep bidding
            </Btn>
            <Btn data-lock-anyway action={lockIn} className="flex-1">
              Lock in
            </Btn>
          </div>
        }
      >
        {null}
      </Sheet>
    </>
  );
}

/** The auction once it's settled: the bids open, one castaway at a time (once a device), then the teams with what each cost. */
function AuctionDone({ seasonId, show, game }: { seasonId: string; show: ShowData; game: DraftGame }) {
  const nm = useContext(CastNames);
  const told = !!game.auction?.opened;
  // Where the opening is, by castaway ("" the whole of it); null once you're at the teams.
  const [open, setOpen] = useState<string | null>(() => (told && !readRevealSeen().split(",").includes(game.leagueId) ? "" : null));
  if (open !== null)
    return (
      <AuctionOpening
        game={game}
        name={nm.name}
        only={open || null}
        onDone={() => {
          markRevealSeen(game.leagueId);
          setOpen(null);
        }}
      />
    );
  return <BlindReveal seasonId={seasonId} show={show} game={game} onAgain={told ? (id) => setOpen(id ?? "") : undefined} />;
}

/** Your own team as it was drafted. */
const ownDrafted = (game: DraftGame): string[] => game.teams.find((t) => t.playerId === game.you)?.castawayIds ?? [];

// The reveal turns over once per device: after that the page opens with the teams face up.
const REVEAL_KEY = "gys.blind-seen";
const revealListeners = new Set<() => void>();
const readRevealSeen = () => {
  try {
    return localStorage.getItem(REVEAL_KEY) ?? "";
  } catch {
    return "";
  }
};
function markRevealSeen(leagueId: string) {
  try {
    const list = readRevealSeen().split(",").filter(Boolean);
    if (!list.includes(leagueId)) localStorage.setItem(REVEAL_KEY, [...list.slice(-20), leagueId].join(","));
  } catch {
    // Private mode: it turns over each time.
  }
  revealListeners.forEach((l) => l());
}

/** `onAgain`: an auction's teams (lane 7 part 15), already told one by one, so face up, each with its price: the way back to that, and from somebody's card to their own bids. */
function BlindReveal({ seasonId, show, game, onAgain }: { seasonId: string; show: ShowData; game: DraftGame; onAgain?: (castawayId?: string) => void }) {
  // An athlete by surname (castName, through the room's names), a show's cast by first name.
  const nm = useContext(CastNames);
  const [looking, setLooking] = useState<DraftFace | null>(null);
  const seenRaw = useSyncExternalStore(
    (l) => {
      revealListeners.add(l);
      return () => revealListeners.delete(l);
    },
    readRevealSeen,
    () => ""
  );
  // Whether it had been seen when the page opened: the animation plays this once, then the mark is set.
  const [still] = useState(() => game.kind === "auction" || readRevealSeen().split(",").includes(game.leagueId));
  const paid = new Map((game.auction?.lots ?? []).map((l) => [l.castawayId, l.price]));
  // Nobody's bid won them: given at the lowest price, and said, or a team of $1 players reads as a mistake (part 21's check).
  const given = new Set((game.auction?.lots ?? []).filter((l) => l.filled).map((l) => l.castawayId));
  const mineSaid = (() => {
    const own = ownDrafted(game);
    if (!game.auction || !own.some((id) => given.has(id))) return null;
    const got = own.filter((id) => given.has(id)).length;
    const won = own.length - got;
    const left = game.auction.total - (game.auction.spent?.[game.you ?? ""] ?? game.auction.total);
    return `${won === 1 ? "1 of your bids" : `${won || "None"} of your bids`} won. ${got} ${got === 1 ? "was" : "were"} given at ${cash(game.auction.floor)}${left > 0 ? `, and ${cash(left)} went unused` : ""}`;
  })();
  // Won on a tie, drawn at random: said beside the price, or someone who bid the same reads it as a mistake (the cold read).
  const tied = new Set((game.auction?.lots ?? []).filter((l) => l.tied).map((l) => l.castawayId));
  useEffect(() => {
    if (!seenRaw.split(",").includes(game.leagueId)) {
      const t = setTimeout(() => markRevealSeen(game.leagueId), 1500);
      return () => clearTimeout(t);
    }
  }, [game.leagueId, seenRaw]);
  // The reveal starts at the top, wherever the picking left the page.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  const faces = new Map(game.cast.map((c) => [c.id, c]));
  const teams = [...game.teams].sort((a, b) => (a.playerId === game.you ? -1 : b.playerId === game.you ? 1 : 0));
  const count = new Map<string, number>();
  for (const t of teams) for (const id of t.castawayIds) count.set(id, (count.get(id) ?? 0) + 1);
  const top = [...count.entries()].sort((a, b) => b[1] - a[1])[0];
  const topFace = top && top[1] > 1 ? faces.get(top[0]) : null;
  const name = showName(show);
  // Past five teams (l7-p18-twelve-shape.md T14, T16): yours turns over as ever, then everyone else's are rows, all in by two seconds;
  // eleven more turning over one by one took ten, over 2,000 px.
  const big = crowded(game) ? teams.filter((t) => t.playerId === game.you) : teams;
  const small = crowded(game) ? teams.filter((t) => t.playerId !== game.you) : [];
  const told = small.length ? (big.length ? 0.9 : 0) + small.length * 0.1 : teams.length * 0.9;
  // Your team alone fills the screen (round e3r check: five small faces over half a screen of black): three across, the faces large.
  // (Out of a hat there's no lineup to set: the game itself is what's next.)
  const next = game.kind === "draw" ? (
    <BtnLink tone="must" wide href={paths.gamePage(seasonId, game.leagueId)} replace data-draft-next>
      Go to {game.name}
    </BtnLink>
  ) : show.upNext && (
    <BtnLink tone="must" wide href={paths.gamePage(seasonId, game.leagueId)} replace data-draft-next className="h-auto min-h-[52px] flex-col gap-0 py-1.5 leading-tight">
      Set your {epName(show.words, show.upNext.number, "short")} lineup
      {show.upNext.airAt && <small className="text-detail font-semibold opacity-75">{show.header?.show.kind === "sport" ? "First game" : "It airs"} {lockTime(Date.parse(show.upNext.airAt))}</small>}
    </BtnLink>
  );
  const cols = teams.length === 1 ? "grid-cols-3" : game.size > 5 ? "grid-cols-5" : game.size === 5 ? "grid-cols-5" : "grid-cols-4";
  return (
    <div data-blind-reveal className={`dark -mb-28 flex-1 bg-[#0b0a10] [--row-ground:#0b0a10] px-4 pb-36 pt-6 text-foreground ${still ? "nd-still" : ""}`}>
      <span className="type-label text-muted-foreground">
        {game.name} · {name}
      </span>
      <h1 className="type-caption mb-4 mt-1.5 text-[52px] leading-none">{teams.length > 1 ? "The teams" : "Your team"}</h1>
      {big.map((t, i) => {
        const s = seatOf(game, t.playerId);
        return (
          <div key={t.playerId} data-team={t.playerId} className="nd-team-in mb-4" style={{ ["--d" as string]: `${i * 0.9}s` }}>
            <div className="mb-2 flex items-center gap-2">
              <SeatFace game={game} playerId={t.playerId} size={32} />
              <b className="type-caption text-[18px]">
                {s?.name ?? "someone"}
                {s?.you ? " · you" : ""}
              </b>
              {game.auction?.spent?.[t.playerId] !== undefined && <small className="ml-auto text-detail text-muted-foreground">{cash(game.auction.spent[t.playerId])} spent</small>}
            </div>
            {s?.you && mineSaid && <p data-auction-mine className="-mt-0.5 mb-2.5 text-detail text-muted-foreground">{mineSaid}</p>}
            <div className={`grid gap-[7px] ${cols}`}>
              {t.castawayIds.map((id, k) => {
                const c = faces.get(id);
                const n = count.get(id) ?? 1;
                return (
                  <div key={id} className="nd-flip aspect-[3/4]" style={{ ["--k" as string]: `${i * 0.9 + k * 0.18}s` }}>
                    <div>
                      <div className="nd-flip-front flex items-end p-[5px] text-white">
                        <Face src={c?.photo ?? null} name={c?.name} out={c?.left} className="absolute inset-0 -z-10 size-full" />
                        <span className="absolute inset-0 -z-10 bg-[linear-gradient(transparent_50%,rgba(10,8,14,.9))]" aria-hidden />
                        <b className={`type-caption relative w-full min-w-0 ${teams.length === 1 ? "text-[18px]" : "text-detail"}`}>
                          <FitName px={teams.length === 1 ? 18 : 13} least={10}>{nm.name(c?.name)}</FitName>
                        </b>
                        {paid.has(id) && <span className={given.has(id) ? "absolute right-0 top-0 rounded-[2px] bg-background px-1 py-0.5 text-badge font-semibold text-muted-foreground" : "type-num absolute right-0 top-0 rounded-[2px] bg-background px-1.5 py-0.5 text-num-row text-foreground"}>{given.has(id) ? "given" : cash(paid.get(id)!)}</span>}
                        {c && <button type="button" data-door-cast={c.name} aria-label={`${c.name}: their season`} onClick={() => setLooking(c)} className="absolute inset-0" />}
                        {/* (Yours alone: who somebody else's captain is stays theirs, as their lineup does.) */}
                        {!!game.captain && s?.you && k === 0 && <CaptainTag times={game.captain} />}
                        {n > 1 && <span className="absolute right-1 top-1 rounded-[2px] bg-background px-[5px] py-0.5 text-badge font-extrabold text-foreground">On {n} teams</span>}
                      </div>
                      <div className="nd-flip-back" aria-hidden />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
      {small.length > 0 && (
        <div className="-mx-4 mb-5 mt-6">
          <TeamRows
            rows={small.flatMap((t) => (seatOf(game, t.playerId) ? [{ seat: seatOf(game, t.playerId)!, cells: t.castawayIds.map((id) => ({ face: faces.get(id) ?? null, tag: given.has(id) ? "given" : paid.has(id) ? `${tied.has(id) ? "tie · " : ""}${cash(paid.get(id)!)}` : null })) }] : []))}
            name={nm.name}
            onFace={setLooking}
            delay={big.length ? 0.9 : 0}
          />
        </div>
      )}
      <div className="nd-team-in mt-2.5" style={{ ["--d" as string]: `${told + 0.6}s` }}>
        {topFace && (
          <p className="mb-3.5 text-sm leading-snug text-muted-foreground">
            <b className="text-foreground">{first(topFace.name)}</b> is on {top![1]} teams. Shared ownership: everyone who has them scores with them.
          </p>
        )}
        {onAgain && (
          <button type="button" data-auction-again onClick={() => onAgain()} className="nd-press mb-2 flex h-11 items-center gap-2 text-row font-semibold">
            <Undo2 className="size-[18px]" aria-hidden />
            Watch the bids open again
          </button>
        )}
        {/* The next step leads (round e3r §7: the reveal ended on a white "Go to the show" with nothing about what's next). */}
        {show.upNext || game.kind === "draw" ? (
          <>
            {small.length ? null : next}
            <BtnLink wide href={paths.show(seasonId)} replace className={small.length ? "" : "mt-2"}>
              Go to {name}
            </BtnLink>
            {/* Under twelve teams the next step was a screen down: it waits at the foot (T15). */}
            {small.length > 0 && <div data-teams-foot className="nd-fixed-x nd-dock fixed bottom-0 z-30 border-t border-border bg-card px-4 pb-[calc(14px+env(safe-area-inset-bottom,0px))] pt-3">{next}</div>}
          </>
        ) : (
          <BtnLink tone="must" wide href={paths.show(seasonId)} replace>
            Go to {name}
          </BtnLink>
        )}
      </div>
      <DraftFaceSheet
        seasonId={seasonId}
        show={show}
        sport={show.header?.show.kind === "sport"}
        face={looking}
        onClose={() => setLooking(null)}
        foot={
          looking && onAgain && (game.auction?.lots ?? []).some((l) => l.castawayId === looking.id) ? (
            <Btn wide tone="optional" data-auction-bids={looking.id} onClick={() => onAgain(looking.id)}>
              See every bid on {nm.name(looking.name)}
            </Btn>
          ) : null
        }
      />
    </div>
  );
}

// ---------- the Commissioner's draft settings ----------

/** When the draft starts: a time on this device's clock, saved as an instant (empty: no start time). */
function StartsAt({ initial, onSave }: { initial: string; onSave: (iso: string | null) => void }) {
  const [when, setWhen] = useState(initial);
  return (
    <div className="flex gap-2">
      <input
        type="datetime-local"
        aria-label="When the draft starts"
        value={when}
        onChange={(e) => setWhen(e.target.value)}
        className="h-12 min-w-0 flex-1 rounded-[3px] bg-secondary px-3 text-base"
      />
      <Btn data-save-when onClick={() => onSave(when ? new Date(when).toISOString() : null)}>
        Save
      </Btn>
    </div>
  );
}

function DraftSettings({ seasonId, show, game, open, onOpenChange }: { seasonId: string; show: ShowData; game: DraftGame; open: boolean; onOpenChange: (o: boolean) => void }) {
  const nm = useContext(CastNames);
  const write = useDraftWrite(seasonId, show);
  const local = (iso: string | null) => {
    if (!iso) return "";
    const d = new Date(iso);
    const p = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
  };
  const snake = game.kind === "snake";
  const waiting = game.phase === "waiting";
  const label = (t: string) => <p className="type-label mb-2 mt-5 text-muted-foreground first:mt-1">{t}</p>;
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Draft settings" subtitle={`${game.name || game.gameName} · you run this game`}>
      <div data-draft-sheet>
        {waiting && (
          <>
            {label("Starts")}
            <StartsAt key={game.scheduledAt ?? "none"} initial={local(game.scheduledAt)} onSave={(when) => void write(game.leagueId, { action: "settings", scheduledAt: when }, when ? `The draft starts ${airTime(Date.parse(when))}` : "No start time")} />
            <small className="mt-1.5 block text-detail text-muted-foreground">It opens on its own then. Or start it now, from the draft.</small>
          </>
        )}
        {snake && (
          <>
            {label("A clock on each pick")}
            <div className="flex gap-[3px] rounded-[3px] bg-secondary p-[3px]" role="radiogroup" aria-label="A clock on each pick">
              {(
                [
                  [0, "Off"],
                  [120, "2 min"],
                  [60, "60 sec"],
                ] as const
              ).map(([t, l]) => (
                <button
                  key={t}
                  type="button"
                  role="radio"
                  aria-checked={game.timer === t}
                  data-timer={t}
                  onClick={() => void write(game.leagueId, { action: "settings", timer: t }, t ? `A clock on each pick: ${l}` : "No clock on picks")}
                  className={`h-10 flex-1 rounded-[2px] text-sm font-bold ${game.timer === t ? "chosen" : "text-muted-foreground"}`}
                >
                  {l}
                </button>
              ))}
            </div>
            <small className="mt-1.5 block text-detail text-muted-foreground">Off by default. A clock keeps a draft moving; without one, everyone takes the time they need.</small>
            {game.timer > 0 && (
              <>
                {label("Someone away")}
                {(
                  [
                    ["wait", "Wait for them", "Nobody gets picked for automatically"],
                    ["queue", "Use their list", `The first ${show.header?.sportsLeague ? "player" : show.words.person.toLowerCase()} they starred who's still free`],
                  ] as const
                ).map(([k, t, d]) => (
                  <button
                    key={k}
                    type="button"
                    data-away={k}
                    aria-pressed={game.away === k}
                    onClick={() => void write(game.leagueId, { action: "settings", away: k }, t)}
                    className={`mb-2 flex w-full items-center gap-3 rounded-[3px] p-3 text-left ${game.away === k ? "chosen" : "bg-secondary"}`}
                  >
                    <span className="min-w-0 flex-1">
                      <b className="block text-row">
                        {t}
                        {k === "wait" && <Recommended className="ml-2" />}
                      </b>
                      <small className="block text-detail text-muted-foreground">{d}</small>
                    </span>
                    {game.away === k && <Check className="size-5 flex-none" aria-hidden />}
                  </button>
                ))}
              </>
            )}
            {(waiting || game.made === 0 || game.canUndo) && label("Order")}
            {game.made === 0 && (
              <div className="flex flex-wrap gap-1.5">
                {game.seats.map((s) => (
                  <Avatar key={s.playerId} id={s.userId ?? s.playerId} name={s.name} size={34} />
                ))}
              </div>
            )}
            <div className="mt-3 flex gap-2">
              {game.made === 0 && (
                <Btn
                  className="flex-1"
                  data-shuffle-sheet
                  onClick={() => {
                    const order = [...game.seats.map((s) => s.playerId)];
                    for (let i = order.length - 1; i > 0; i--) {
                      const j = Math.floor(Math.random() * (i + 1));
                      [order[i], order[j]] = [order[j], order[i]];
                    }
                    void write(game.leagueId, { action: "order", order }, "Shuffled the order");
                  }}
                >
                  <Shuffle className="size-4" aria-hidden />
                  Shuffle order
                </Btn>
              )}
              {game.canUndo && (
                <Btn
                  className="flex-1"
                  data-undo-last
                  onClick={async () => {
                    const last = game.picks[game.picks.length - 1];
                    const c = game.cast.find((x) => x.id === last?.castawayId);
                    if (await write(game.leagueId, { action: "undoLast" }, `Took back ${last?.playerId === game.you ? "your" : `${seatName(game, last?.playerId)}'s`} pick${c ? ` (${nm.name(c.name)})` : ""}`)) onOpenChange(false);
                  }}
                >
                  <Undo2 className="size-4" aria-hidden />
                  Undo last pick
                </Btn>
              )}
            </div>
          </>
        )}
        <p className="mt-4 text-detail leading-snug text-muted-foreground">
          {snake
            ? "Whoever runs the game can always pick for anyone. That's how you help someone over the phone."
            : "Whoever runs the game can lock in for someone who's away. Nobody sees anyone's picks until everyone's in, you included."}
        </p>
      </div>
    </Sheet>
  );
}
