"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "next/navigation";
import { MessageCircle, Send, X } from "lucide-react";
import { live } from "@/lib/sports/clock";
import { sportOf } from "@/lib/sports";
import { LiveGame } from "@/lib/sports/live";
import { TeamSport, type GameState, type Play } from "@/lib/sports/sport";
import { useCurrentCouch, useEpisodeGames, useHome, useLeagueRoom, useMySportsGames, useRoomActions, useSeasonsGames, useTeamSchedule } from "../data";
import { Layer } from "../ui/live-layer";
import { Avatar } from "../ui/bars";
import { usePushedPage } from "../ui/page";
import { Sheet } from "../ui/sheet";
import { TeamMark } from "./parts";
import { periodOf } from "./scorebug";

// A sport's live view (docs/PLAN-live-view.md slice 1; the design: Round 2m, .impeccable/mocks/casual-r2g/sports.part.js, decisions.md
// 2026-11-28 "Sports during a live game"): the same live view as a show's, with the game as its clock. Across the top the score and
// where the game is; under it the game so far, each score a pin; your games on this game as cards you swipe (each one's table,
// scored live by the server: sports/live-lines.ts); the plays, newest first, the scores as lines; React at the thumb, the couch's
// room for this game as a sheet over the view, so the game stays in sight. Results arrive by themselves: nothing to score.
// Live only: watching later and syncing are slice 2; the game's own calls (A15) wait for their plan.

const noop = () => () => {};

/** Opening a game's live view from anywhere (over the page you're on; Back closes it). */
export function useOpenSportLive() {
  const page = usePushedPage("live", ["league", "event"]);
  return (league: string, event: string) => page.showWith({ league, event });
}

/** The live view, over any page while `?page=live&league=&event=` (mounted once, in the app's frame beside SportsSheets). */
export function SportLivePage() {
  const page = usePushedPage("live", ["league", "event"]);
  const params = useSearchParams();
  const league = params.get("league");
  const event = params.get("event");
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  if (!mounted || !page.open || !league || !event) return null;
  return createPortal(<SportLive key={`${league}:${event}`} league={league} event={event} onClose={page.close} />, document.body);
}

/**
 * A sports season's Watch along (its Tonight's card and rows open the show's watch along, show/watch-along.tsx, which hands a sport
 * here): the episode's game, live. A league's slate is several games: the one that started last, else the first to start.
 */
export function SportLiveForEpisode({ seasonId, episode, onClose }: { seasonId: string; episode: number; onClose: () => void }) {
  const games = useEpisodeGames(seasonId, episode).data?.games;
  const [now] = useState(() => Date.now());
  if (!games) {
    return (
      <Layer label="Live">
        <div aria-busy className="m-4 h-40 animate-pulse rounded-[12px] bg-card" />
      </Layer>
    );
  }
  const begun = games.filter((g) => g.startsAt && Date.parse(g.startsAt) <= now);
  const g = begun[begun.length - 1] ?? games[0];
  if (!g) {
    return (
      <Layer label="Live">
        <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
          <p className="text-[15px] text-muted-foreground">No game to watch along with here.</p>
          <button type="button" onClick={onClose} className="h-11 rounded-[4px] px-4 font-bold outline-1 -outline-offset-1 outline-border">
            Back
          </button>
        </div>
      </Layer>
    );
  }
  return <SportLive key={`${g.league}:${g.event}`} league={g.league} event={g.event} onClose={onClose} />;
}

/** The game on the phone: ESPN's summary through our proxy (live-proxy.ts), asked every 15 s while the screen's visible. */
function useLiveGame(league: string, event: string): LiveGame | null {
  // A small store over the poller: each answer moves its version, and the view draws again.
  const [hub] = useState(() => {
    const listeners = new Set<() => void>();
    let version = 0;
    const sport = sportOf(league);
    const game =
      sport instanceof TeamSport
        ? new LiveGame({ sport, league, event, visible: () => document.visibilityState === "visible", onChange: () => (version++, listeners.forEach((l) => l())) })
        : null;
    return {
      game,
      subscribe: (l: () => void) => (listeners.add(l), () => void listeners.delete(l)),
      version: () => version,
    };
  });
  useSyncExternalStore(hub.subscribe, hub.version, hub.version);
  const game = hub.game;
  useEffect(() => {
    if (!game) return;
    const seen = () => game.visibilityChanged();
    game.start();
    document.addEventListener("visibilitychange", seen);
    return () => {
      document.removeEventListener("visibilitychange", seen);
      game.stop();
    };
  }, [game]);
  return game;
}

/** A side as the top and the feed draw it: its name, code and colour (the colours from its schedule: a summary has none). */
type Side = { id: string; name: string; short: string; abbr: string | null; color: string | null; home: boolean };

function useSides(league: string, game: LiveGame | null): Side[] {
  const teams = game?.teams ?? [];
  const home = teams.find((t) => t.home) ?? teams[1] ?? null;
  const sched = useTeamSchedule(home ? league : null, home?.id ?? null).data;
  const colours = new Map<string, string | null>();
  if (sched) {
    colours.set(sched.team.id, sched.team.color ?? null);
    const g = sched.games.find((x) => x.id === game?.event);
    if (g?.opponent) colours.set(g.opponent.id, g.opponent.color ?? null);
  }
  // Away first, home second, as a guide reads "Broncos at Steelers".
  return [...teams]
    .sort((a, b) => Number(!!a.home) - Number(!!b.home))
    .map((t) => ({
      id: t.id,
      name: t.name,
      short: t.name.split(" ").slice(-1)[0] ?? t.name,
      abbr: t.abbreviation,
      color: colours.get(t.id) ?? null,
      home: !!t.home,
    }));
}

/** How far through regulation a play is (0 to 1; overtime past 1 is drawn at the end). */
function progressOf(sportId: string, regulation: number, plays: Play[], p: Play): number {
  const span = Math.max(regulation, p.period);
  if (p.half) return Math.min(1, (p.period - 1 + (p.half === "bottom" ? 0.5 : 0) + 0.25) / span);
  const secs = (c: string | null) => {
    const m = /^(\d+):(\d+)/.exec(c ?? "");
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  };
  const here = plays.filter((x) => x.period === p.period).map((x) => secs(x.clock)).filter((x): x is number => x != null);
  const at = secs(p.clock);
  if (at == null || !here.length) return Math.min(1, (p.period - 0.5) / span);
  // A clock that runs down (football, basketball) starts at the period's length; one that runs up (hockey, soccer) ends at it.
  const down = here[0] >= here[here.length - 1];
  const length = down ? Math.max(...here) : ({ hockey: 1200, soccer: 2700 } as Record<string, number>)[sportId] ?? Math.max(...here);
  const within = length ? (down ? (length - at) / length : at / length) : 0.5;
  return Math.min(1, (p.period - 1 + Math.max(0, Math.min(1, within))) / span);
}

/** The plays that changed the score, each with the side that scored. */
function scoringOf(plays: Play[], sides: string[]): { play: Play; by: string | null }[] {
  const out: { play: Play; by: string | null }[] = [];
  let was: Record<string, number> = {};
  for (const p of plays) {
    if (p.final) continue;
    const up = sides.find((s) => (p.score[s] ?? 0) > (was[s] ?? 0));
    if (up) out.push({ play: p, by: up });
    if (Object.keys(p.score).length) was = p.score;
  }
  return out;
}

/** Where a play happened, as a scorebug says it: "Q2 4:52", "Top 3rd". */
function whenOf(league: string, p: Play): string {
  if (p.half) return `${p.half === "top" ? "Top" : "Bot"} ${p.period}`;
  const { short } = periodOf(league, p.period, false, null);
  return [short, p.clock].filter(Boolean).join(" ");
}

function SportLive({ league, event, onClose }: { league: string; event: string; onClose: () => void }) {
  const game = useLiveGame(league, event);
  const sides = useSides(league, game);
  const home = useHome().data;
  const couch = useCurrentCouch(home);
  const [room, setRoom] = useState(false);
  const [all, setAll] = useState(false);
  if (!game) {
    return (
      <Layer label="Live">
        <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
          <p className="text-[15px] text-muted-foreground">This sport doesn&rsquo;t have a live view yet.</p>
          <button type="button" onClick={onClose} className="h-11 rounded-[4px] px-4 font-bold outline-1 -outline-offset-1 outline-border">
            Back
          </button>
        </div>
      </Layer>
    );
  }
  const st: GameState = game.state(live());
  const last = st.last;
  const started = game.status !== "pre";
  const final = game.final || game.status === "post";
  const sit = game.situation;
  const where = final
    ? "Final"
    : !started
      ? game.startsAt
        ? `Starts ${new Date(game.startsAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`
        : "Starts soon"
      : sit?.half
        ? "Halftime"
        : last
          ? whenOf(league, last)
          : "Starting";
  const reg = game.sport.periods.regulation;
  const sportId = league.split("/")[0];
  const scores = scoringOf(game.plays, sides.map((s) => s.id));
  const now = last && !final ? progressOf(sportId, reg, game.plays, last) : final ? 1 : 0;
  const side = (id: string | null) => sides.find((s) => s.id === id) ?? null;
  const name = sides.length === 2 ? `${sides[0].short} at ${sides[1].short}` : "This game";
  const lead = (score: Record<string, number>) => {
    const [a, b] = sides;
    if (!a || !b) return "";
    const [x, y] = [score[a.id] ?? 0, score[b.id] ?? 0];
    return x === y ? `${x}-${y}, level` : x > y ? `${a.short} ${x}-${y}` : `${b.short} ${y}-${x}`;
  };
  const shown = all ? [...game.plays].filter((p) => !p.final && p.text).reverse().slice(0, 80) : null;

  return (
    <Layer label={`Live: ${name}`}>
      {/* The top (Round 2m): the two sides and their scores, where the game is, and Live. */}
      <header data-sport-live-top className="grid grid-cols-[44px_1fr_auto] items-center gap-2.5 px-4 pt-2.5">
        <button type="button" aria-label="Close" onClick={onClose} className="grid size-11 place-items-center rounded-full bg-card">
          <X className="size-5" aria-hidden />
        </button>
        <div className="flex min-w-0 items-center gap-2" aria-label={sides.length === 2 ? `${sides[0].short} ${st.score[sides[0].id] ?? 0}, ${sides[1].short} ${st.score[sides[1].id] ?? 0}` : undefined}>
          {sides.map((s, i) => {
            const mine = st.score[s.id] ?? 0;
            const theirs = st.score[sides[1 - i]?.id ?? ""] ?? 0;
            const mark = <TeamMark abbr={s.abbr} color={s.color} size="sm" team={`team:${league}:${s.id}`} />;
            const num = (
              <b data-sport-score={s.abbr ?? s.id} className={`type-num w-9 text-center text-[30px] leading-none tabular-nums ${mine >= theirs && started ? "" : "text-muted-foreground"}`}>
                {started ? mine : "–"}
              </b>
            );
            return (
              <span key={s.id} className="flex items-center gap-2">
                {i === 0 ? (
                  <>
                    {mark}
                    {num}
                  </>
                ) : (
                  <>
                    {num}
                    {mark}
                  </>
                )}
              </span>
            );
          })}
        </div>
        <div className="text-right">
          <b data-sport-where className="type-caption block text-[17px] leading-tight">{where}</b>
          <small className="flex items-center justify-end gap-1.5 text-[13px] text-muted-foreground">
            {!final && started && <i className="size-2 flex-none rounded-full bg-live" aria-hidden />}
            {final ? "Over" : started ? "Live" : "Not yet"}
            {sit?.down && !final ? ` · ${sit.down}` : ""}
          </small>
        </div>
      </header>

      {/* The game so far, each score a pin in the colour of the side that scored. */}
      <div className="relative mx-4 mt-3 h-4" aria-hidden data-sport-bar>
        <span className="absolute inset-x-0 top-[7px] h-[3px] rounded-sm bg-card" />
        <span className="absolute left-0 top-[7px] h-[3px] rounded-sm bg-edge" style={{ width: `${now * 100}%` }} />
        {Array.from({ length: reg - 1 }, (_, i) => (
          <span key={i} className="absolute top-[5px] h-[7px] w-px bg-white/25" style={{ left: `${((i + 1) / reg) * 100}%` }} />
        ))}
        {scores.map(({ play, by }) => (
          <span
            key={play.id}
            data-pin={side(by)?.abbr ?? ""}
            className="absolute top-[3.5px] -ml-[5px] size-2.5 rounded-full shadow-[0_0_0_1.5px_#0b0a10]"
            style={{ left: `${progressOf(sportId, reg, game.plays, play) * 100}%`, background: side(by)?.color ? `#${side(by)!.color}` : "var(--foreground)" }}
          />
        ))}
        {!final && started && <span className="absolute top-0 -ml-px h-[17px] w-[3px] rounded-sm bg-chyron" style={{ left: `${now * 100}%` }} />}
      </div>

      <div className="relative mt-2 min-h-0 flex-1 overflow-y-auto pb-28">
        <YourGames league={league} event={event} sides={sides} on={started && !final} />

        {/* The plays (Round 2m's feed): what changed the score as lines, newest first; every play one tap away. */}
        <section data-sport-feed className="mt-4">
          <div className="mx-4 flex items-baseline justify-between">
            <h2 className="text-[12.5px] font-bold uppercase tracking-[.08em] text-muted-foreground">{all ? "Every play" : "The scores"}</h2>
            {game.plays.length > 0 && (
              <button type="button" data-sport-all aria-pressed={all} onClick={() => setAll((x) => !x)} className="-my-2 h-11 px-1 text-[14px] font-semibold underline underline-offset-[3px]">
                {all ? "Just the scores" : "Every play"}
              </button>
            )}
          </div>
          {!started ? (
            <p className="mx-4 mt-3 text-[14px] leading-snug text-muted-foreground">Nothing yet: the plays come in here once it starts.</p>
          ) : shown ? (
            <ol className="mt-1">
              {shown.map((p) => (
                <PlayLine key={p.id} league={league} p={p} side={side(p.team)} scored={scores.some((s) => s.play.id === p.id)} />
              ))}
            </ol>
          ) : scores.length ? (
            <ol className="mt-1">
              {[...scores].reverse().map(({ play, by }) => (
                <PlayLine key={play.id} league={league} p={play} side={side(by)} scored line={lead(play.score)} />
              ))}
            </ol>
          ) : (
            <p className="mx-4 mt-3 text-[14px] leading-snug text-muted-foreground">No score yet.{last?.text ? ` Latest: ${last.text}` : ""}</p>
          )}
        </section>
      </div>

      {/* The thumb: React, the couch's room for this game (the game's own calls come with A15). */}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0b0a10] via-[#0b0a10] to-transparent px-4 pb-[calc(env(safe-area-inset-bottom,0px)+14px)] pt-6">
        <button
          type="button"
          data-sport-react
          disabled={!couch}
          onClick={() => setRoom(true)}
          className="nd-press flex h-14 w-full items-center justify-center gap-2.5 rounded-[4px] bg-plate text-[17px] font-bold text-plate-foreground disabled:opacity-50"
        >
          <MessageCircle className="size-5" aria-hidden />
          <span className="type-caption text-[19px]">React</span>
          <small className="text-[13px] font-semibold opacity-70">{couch ? "the couch's room" : "on a couch"}</small>
        </button>
      </div>
      {couch && <RoomSheet open={room} onOpenChange={setRoom} league={league} couchId={couch.id} event={event} eventAt={game.startsAt ? new Date(game.startsAt).toISOString() : null} name={name} />}
    </Layer>
  );
}

/** ESPN's play text without its formation and its long snapper's and holder's names: "(Shotgun) B.Purdy pass … Center-J.Weeks,
 *  Holder-C.Waitman." reads "B.Purdy pass …". */
const playWords = (t: string) =>
  t
    .replace(/^\s*\([^)]*\)\s*/, "")
    .replace(/,?\s*\b(Center|Holder)-[A-Z][\w.'-]*/g, "")
    .replace(/\s+([,.])/g, "$1")
    .replace(/\s{2,}/g, " ")
    .trim();

function PlayLine({ league, p, side, scored, line }: { league: string; p: Play; side: Side | null; scored: boolean; line?: string }) {
  return (
    <li data-sport-play={p.id} data-scored={scored || undefined} className="mx-4 grid grid-cols-[56px_1fr] gap-3 border-b border-border py-3 last:border-b-0">
      <span className="type-num pt-0.5 text-[13px] text-muted-foreground">{whenOf(league, p)}</span>
      <span className="flex min-w-0 items-start gap-2.5">
        {side && <TeamMark abbr={side.abbr} color={side.color} size="xs" />}
        <span className="min-w-0">
          <span title={p.text} className={`line-clamp-3 text-[15px] leading-snug ${scored ? "font-bold" : ""}`}>
            {playWords(p.text)}
          </span>
          {line && <small className="mt-0.5 block text-[13px] text-muted-foreground">{line}</small>}
        </span>
      </span>
    </li>
  );
}

/**
 * Your games on this game (Round 2m's cards): each a card you swipe, with your place and the table around you, scored live by the
 * server (live-lines.ts) and asked again every 30 s while the game's on. A one-game call says which side you took.
 */
function YourGames({ league, event, sides, on }: { league: string; event: string; sides: Side[]; on: boolean }) {
  const mine = (useMySportsGames().data?.games ?? []).filter((g) => g.league === league && g.event === event);
  const seasons = [...new Set(mine.map((g) => g.seasonId))];
  const reads = useSeasonsGames(seasons, on ? 30_000 : false);
  const leagues = new Set(mine.map((g) => g.leagueId));
  const games = reads.flatMap((r) => r.data?.games ?? []).filter((g) => leagues.has(g.leagueId));
  const pickOf = (leagueId: string) => mine.find((g) => g.leagueId === leagueId)?.pick ?? null;
  if (!mine.length) return null;
  if (!games.length) return <div aria-busy className="mx-4 mt-3 h-36 animate-pulse rounded-[12px] bg-card" />;
  return (
    <section data-sport-cards aria-label="Your games on this game" className="mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 [scrollbar-width:none]">
      {games.map((g) => {
        const pick = sides.find((s) => s.id === pickOf(g.leagueId)) ?? null;
        const near = g.you ? g.table.filter((r) => Math.abs(r.place - g.you!.place) <= 1 || r.place === 1).slice(0, 4) : g.table.slice(0, 4);
        return (
          <article key={g.leagueId} data-sport-card={g.leagueId} className={`flex-none snap-start rounded-[12px] bg-card p-4 ${games.length > 1 ? "w-[calc(100%-28px)]" : "w-full"}`}>
            <div className="flex items-baseline justify-between gap-3">
              <b className="type-caption min-w-0 truncate text-[19px]">{g.name}</b>
              {on && <small className="flex-none text-[12px] font-bold uppercase tracking-[.08em] text-live">Live</small>}
            </div>
            {g.you && (
              <p className="mt-1 text-[14px] text-muted-foreground">
                <b className="text-foreground">{ordinalOf(g.you.place)}</b> of {g.players}
                {pick ? ` · your call: ${pick.short}` : ""}
              </p>
            )}
            <ol className="mt-2.5">
              {near.map((r) => (
                <li key={r.playerId} className={`flex items-center gap-2.5 py-1.5 text-[15px] ${r.you ? "font-bold" : ""}`}>
                  <span className="type-num w-6 text-muted-foreground">{r.rank}</span>
                  <Avatar id={r.userId ?? r.playerId} name={r.name} size={24} />
                  <span className="min-w-0 flex-1 truncate">{r.you ? "You" : r.name}</span>
                  <span className="type-num tabular-nums">{fmt(r.total)}</span>
                </li>
              ))}
            </ol>
          </article>
        );
      })}
    </section>
  );
}

const ordinalOf = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** The couch's room for this game, as a sheet over the live view (Round 2n: the game stays in sight); what's said goes to its thread. */
function RoomSheet({ open, onOpenChange, league, couchId, event, eventAt, name }: { open: boolean; onOpenChange: (o: boolean) => void; league: string; couchId: string; event: string; eventAt: string | null; name: string }) {
  const room = useLeagueRoom(league, open ? couchId : null).data;
  const act = useRoomActions(league, couchId);
  const lines = useMemo(() => (room?.messages ?? []).filter((m) => m.event === event), [room, event]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const send = async () => {
    const t = text.trim();
    if (!t || busy) return;
    setBusy(true);
    try {
      await act.post(t, undefined, { event, eventAt, eventName: name });
      setText("");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="The room" subtitle={name}>
      <div data-sport-room className="flex flex-col gap-3 pb-1">
        {lines.length ? (
          <ol className="flex flex-col gap-2.5">
            {lines.slice(-40).map((m) => (
              <li key={m.id} className="flex items-start gap-2.5">
                <Avatar id={m.userId ?? m.id} name={m.name} size={28} />
                <span className="min-w-0">
                  <b className="text-[13px]">{m.name}</b>
                  <span className="block text-[15px] leading-snug">{m.text}</span>
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-[14px] text-muted-foreground">Nobody&rsquo;s said anything about this game yet.</p>
        )}
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <input
            data-sport-room-input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={`Say something about ${name}`}
            maxLength={500}
            className="h-12 min-w-0 flex-1 rounded-[4px] bg-card px-3 text-[16px] outline-1 -outline-offset-1 outline-border"
          />
          <button type="submit" aria-label="Send" disabled={!text.trim() || busy} className="grid size-12 flex-none place-items-center rounded-[4px] bg-plate text-plate-foreground disabled:opacity-50">
            <Send className="size-5" aria-hidden />
          </button>
        </form>
      </div>
    </Sheet>
  );
}
