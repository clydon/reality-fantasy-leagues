"use client";

import { Peek } from "@/new/face/peek";
import { useLayoutEffect, useRef, useState } from "react";
import { Check, ChevronLeft, Eye, KeyRound } from "lucide-react";
import { couches, gameAdmin, useAfterCouch, useJoinOptions, type CatchUpReveal, type Door, type GameView, type JoinGame } from "../data";
import { kindOf, spanName } from "@/lib/game/spans";
import { epName, showWords } from "@/lib/game/show-words";
import { gameColour, ownName } from "../games";
import { useNav } from "../nav";
import { paths } from "../routes";
import type { ShowData } from "../screens/show-space";
import { useMeMaybe } from "../session";
import { Avatar } from "../ui/bars";
import { FitName } from "../ui/fit-line";
import { Btn, BtnLink } from "../ui/parts";
import { BusyBits, useAction, type ActionState } from "../ui/busy";
import { captainFirst, CaptainTray } from "../ui/captain";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { Face } from "../show/parts";
import { faceIn, first, openMoves } from "../show/moves";
import { playsNextLine, RevealAsk } from "../show/reveal-ask";
import { placeChips, type RulerChip } from "../show/ruler-chips";
import { BookDoor, BookTag } from "../show/story/book-tag";
import { sayIn, useSay, type Say } from "../show/say";

// Joining a game on the couch (docs/PLAN-new-design.md step 9; the mock's round2.js joinRoute, catchupSheet, catchupStrip
// and catchupStep): each game says who may join it (anyone on the couch, ask first, or nobody new), a game underway asks
// where you start (live, or catching up from the first episode when castaways can be on several teams) and has you
// pick your team, and someone catching up plays one episode at a time from Tonight's strip: make the move, watch it,
// reveal it.

/** Where the show's word for an episode isn't to hand. */
const PLAIN = sayIn(showWords(null));

/** The game's one line on the join page or Commercial break: who may join, in plain words; a game over a span says which first. */
export function joinLine(g: JoinGame, say: Say = PLAIN): string {
  const line = whoJoins(g, say);
  if (!g.span || g.you?.playing) return line;
  // A sport's game is a game, not an episode (BACKLOG 309): one game says so, a run says how many.
  if (g.sport) return `${g.span.from === g.span.to ? "One game" : `${g.span.to - g.span.from + 1} games`} only. ${line}`;
  return `${spanName(g.span.from, g.span.to, { singular: say.words.episode, plural: say.words.episodes })} only. ${line}`;
}

function whoJoins(g: JoinGame, say: Say): string {
  const runner = g.runners[0] ?? "whoever runs it";
  if (g.you?.playing) return "You're in it.";
  if (g.mode === "locked" && g.lockedDown) return `Frozen for the season${g.runners[0] ? ` by ${g.runners[0]}` : ""}: nobody new joins.`;
  // Its own teams at its own pace (BACKLOG 68; StateLogic.GhostLogic.joinMode, sync point 1): open until its draft starts, then
  // nobody new. That's the game's rule, not whoever runs it closing it, so it says why.
  const ownTeams = g.ownPace && !g.shared && g.teamSize > 0;
  if (g.mode === "locked" && ownTeams && g.draftStarted) return "Everyone keeps their own team and plays at their own pace, so nobody joins once the draft has started.";
  if (g.mode === "open" && ownTeams) return "Anyone on the couch can join until the draft starts. You'll draft with everyone.";
  if (g.mode === "locked") return `Nobody new this season${g.runners[0] ? `: ${g.runners[0]} closed it` : ""}.`;
  if (g.mode === "ask") {
    if (g.you?.letIn) return `${runner} let you in. Pick where you start.`;
    return g.shared ? `${runner} lets new players in.` : `Everyone keeps their own team, so ${runner} lets new players in.`;
  }
  // A sport's game is a game, not an episode (BACKLOG 309; the live test found the invite page saying "one episode at a time").
  if (g.ownPace) return g.sport ? "Anyone on the couch can join, from wherever they are, at their own pace." : say.one ? "Anyone on the couch can join, and watch it when they like." : "Anyone on the couch can join, from wherever they are: one episode at a time, at their own pace.";
  if (!g.underway) return g.teamSize ? "Anyone on the couch can join. You'll draft with everyone." : "Anyone on the couch can join.";
  return g.shared ? `Anyone can join. Catch up on what you missed, or start from ${say.ep(g.latest + 1)}.` : `Anyone can join from ${say.ep(g.latest + 1)}.`;
}

/** Whether there's anything to do about joining a game from a list: join it, ask to, or see your request waiting (a game nobody new
 *  can join has nothing to offer there: the Games tab leaves it out; the couch's page still lists it). */
export const joinable = (g: JoinGame) => !g.you?.playing && !g.ended && (g.mode === "open" || g.mode === "ask");

/**
 * A row's join button (the Games tab's rows, docs/design-round/games-launcher-spec.md): Join, outlined (the strip holds the yellow);
 * Ask, which sends the request; Asked, which takes it back on a second tap. Nothing for a game nobody new can join.
 */
export function JoinButton({ couchId, g, onJoin }: { couchId: string; g: JoinGame; onJoin: (g: JoinGame) => void }) {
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
  if (g.you?.playing || g.mode === "locked") return null;
  if (g.mode === "open" || g.you?.letIn)
    return (
      <Btn tone="optional" className="h-10 flex-none px-4" data-join-button onClick={() => onJoin(g)}>
        Join
      </Btn>
    );
  if (g.you?.asked)
    return (
      <Btn tone="optional" className="h-10 flex-none px-3 text-muted-foreground" disabled={busy} data-asked aria-label={`Asked ${runner}. Tap to take the request back`} onClick={() => act(() => couches.withdraw(couchId, g.leagueId), "Request taken back")}>
        <Check className="size-4" aria-hidden />
        Asked
      </Btn>
    );
  return (
    <Btn tone="optional" className="h-10 flex-none px-4" disabled={busy} data-ask-button onClick={() => act(() => couches.ask(couchId, g.leagueId), `Request sent to ${runner}`)}>
      Ask
    </Btn>
  );
}

/**
 * One game you might join, on an invite: its colour and name, what you do in it, who may join (`said`: the page has said it once for all of them), and its button (Join, Ask to join,
 * Asked, Locked, or Open once you're in). `strong`: Join is the one yellow.
 */
export function JoinGameRow({ couchId, g, strong, said, onJoin }: { couchId: string; g: JoinGame; strong?: boolean; said?: boolean; onJoin: (g: JoinGame) => void }) {
  const say = useSay(g.seasonId);
  const after = useAfterCouch();
  const [busy, setBusy] = useState(false);
  const runner = g.runners[0] ?? "whoever runs it";
  const canJoin = !g.you?.playing && (g.mode === "open" || (g.mode === "ask" && !!g.you?.letIn));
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
  return (
    <div data-join-game={g.gameName} data-league={g.leagueId} className="border-t border-border py-3.5 first:border-t-0">
      <div className="flex items-center gap-2.5">
        <i className="size-3 flex-none rounded-full" style={{ background: gameColour(g.gameName) }} aria-hidden />
        <b className="type-head flex-1">{ownName(g)}</b>
        {g.players > 0 && <span className="type-small text-muted-foreground">{g.players} playing</span>}
      </div>
      {g.does && <p className="mt-1.5 type-sub">{g.does}</p>}
      {g.book && <BookTag small className="mt-1.5" />}
      {!said && <p className="mt-1 type-small text-muted-foreground">{joinLine(g, say)}</p>}
      <div className="mt-2.5 flex items-center gap-3">
        {g.you?.playing ? (
          g.seasonId && (
            // A sport's game opens its own page, never the team season it's filed under (decisions.md 2026-11-30).
            <BtnLink href={g.sport ? paths.gamePage(g.seasonId, g.leagueId) : paths.show(g.seasonId, "games")} className="h-11">
              Open
            </BtnLink>
          )
        ) : canJoin ? (
          <Btn tone={strong ? "must" : "optional"} className="h-11 px-5" data-join-button onClick={() => onJoin(g)}>
            Join
          </Btn>
        ) : g.mode === "ask" ? (
          g.you?.asked ? (
            <>
              <Btn className="h-11" disabled data-asked>
                Asked · {runner} will see it
              </Btn>
              <button type="button" disabled={busy} className="text-body-small font-semibold text-muted-foreground" onClick={() => act(() => couches.withdraw(couchId, g.leagueId), "Request taken back")}>
                Take back
              </button>
            </>
          ) : (
            <Btn className="h-11" disabled={busy} data-ask-button onClick={() => act(() => couches.ask(couchId, g.leagueId), `Request sent to ${runner}`)}>
              Ask to join
            </Btn>
          )
        ) : (
          <Btn className="h-11" disabled data-locked>
            <KeyRound className="size-4" aria-hidden />
            Locked
          </Btn>
        )}
      </div>
    </div>
  );
}

/** What a game to join is called: a one-episode game by its own name, without the episode it was named for (Tonight's Join row
 *  says the same: night.tsx quickName); any other by its own name. */
const joinName = (g: JoinGame) => (g.span && g.span.from === g.span.to ? kindOf(g.name).replace(/[\s·]*\b(ep|episode)\s*\d+$/i, "") : ownName(g));

/** "Ep 6", or a sport's "game 6" (BACKLOG 254 o: a sport speaks of games, not episodes). */
const epShort = (say: Say, g: JoinGame, n: number) => (g.sport ? `game ${n}` : say.ep(n, "short"));
/** Episodes as a run: "Ep 5", "Ep 3–5". */
const epRun = (say: Say, g: JoinGame, a: number, b: number) => (a === b ? epShort(say, g, a) : `${epShort(say, g, a)}–${b}`);

/** What a game that takes nobody new says, short (the game's rule, or whoever closed it). */
function closedWords(g: JoinGame): string {
  if (g.lockedDown) return "Locked for the season";
  if (g.ownPace && !g.shared && g.teamSize > 0 && g.draftStarted) return "Closed once the draft started";
  return g.runners[0] ? `${g.runners[0]} closed it to new players` : "Closed to new players";
}

type RulerPerson = { userId: string | null; name: string; bot?: boolean; week?: number | null };

/** The players, each face with their first name (a face never stands alone): five, then "+n". */
function PlayingRow({ people }: { people: RulerPerson[] }) {
  if (!people.length) return null;
  const shown = people.slice(0, people.length > 5 ? 4 : 5);
  return (
    <div data-join-playing className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <span className="text-detail text-muted-foreground">Playing</span>
      {shown.map((p, i) => (
        <span key={`${p.userId ?? p.name}-${i}`} className="flex items-center gap-1.5">
          <Avatar id={p.userId ?? `bot-${p.name}`} name={p.name} size={22} bot={p.bot} />
          <span className="text-body-small font-semibold">{p.name.split(" ")[0]}</span>
        </span>
      ))}
      {people.length > shown.length && <span className="type-num text-num-row text-muted-foreground">+{people.length - shown.length}</span>}
    </div>
  );
}

/**
 * The season as the join's ruler, its marks Tonight's (progress.tsx Ruler: one meaning each): solid up to your face (watched), dashed
 * bright from it to the latest out (out, not watched: what a start further on would show you), the next one an outlined chip. Your
 * face ringed over your mark (a filled chip under it); the players' over where they are (in a game played together, the next one).
 */
function JoinRuler({ latest, mark, next, me, groups }: { latest: number; mark: number; next: number; me: { id: string; name: string }; groups: { at: number; people: RulerPerson[] }[] }) {
  const box = useRef<HTMLSpanElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    setWidth(el.offsetWidth);
    const ro = new ResizeObserver(() => setWidth(el.offsetWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const total = Math.max(1, next);
  const at = (n: number) => n / total;
  const FACE = 22;
  const stackW = (k: number) => FACE + (Math.min(k, 3) - 1) * 16 + (k > 3 ? 16 : 0);
  // Your face and each group's stand clear of each other (ruler-chips.ts placeChips), each on its tick or as near as room allows.
  const chips: RulerChip[] = [
    { n: -1, x: Math.max(FACE / 2, at(mark) * width), w: FACE + 4, early: true },
    ...groups.map((g) => ({ n: g.at, x: at(g.at) * width, w: stackW(g.people.length), early: true })),
  ];
  const place = placeChips(chips, width, 4);
  // Numbers: every tick on a short season; on a long one the first, yours and the next (a plain number too near a chip goes).
  const chipped = new Set([mark, next].filter((n) => n > 0));
  const labels = Array.from({ length: total }, (_, i) => i + 1).filter((n) => total <= 10 || n === 1 || chipped.has(n));
  const gap = width ? width / total : 99;
  const shown = labels.filter((n) => chipped.has(n) || [...chipped].every((c) => Math.abs(c - n) * gap >= 24));
  const top = FACE + 8;
  return (
    <span ref={box} data-join-ruler className="relative block" style={{ height: top + 26 }} aria-hidden>
      <span className="absolute inset-x-0 h-[3px] rounded-full bg-foreground/20" style={{ top }} />
      <span className="absolute left-0 h-[3px] rounded-full bg-foreground/85" style={{ top, width: `${at(Math.min(mark, latest)) * 100}%` }} />
      {mark < latest && (
        <span data-join-ruler-out className="absolute h-0 border-t-[3px] border-dashed border-foreground" style={{ top, left: `${at(mark) * 100}%`, width: `${(at(latest) - at(mark)) * 100}%` }} />
      )}
      {Array.from({ length: total }, (_, i) => i + 1).map((n) => (
        <span key={n} className="absolute -translate-x-1/2" style={{ left: `${at(n) * 100}%`, top: top - 4 }}>
          <i className={`mx-auto block h-[11px] w-px ${n <= latest ? "bg-foreground/85" : "bg-foreground/55"}`} />
          {shown.includes(n) &&
            (chipped.has(n) ? (
              <small
                data-join-ruler-chip={n === mark ? "you" : "next"}
                className={`type-num mt-0.5 block min-w-[19px] rounded-[3px] px-[3px] py-[2px] text-center text-badge font-extrabold leading-none ${
                  n === mark ? "bg-foreground text-background" : "text-foreground outline-[1.5px] -outline-offset-[1.5px] outline-foreground"
                }`}
              >
                {n}
              </small>
            ) : (
              <small className={`type-num mt-0.5 block text-center text-badge leading-none ${n > mark && n <= latest ? "font-bold text-foreground" : "text-muted-foreground"}`}>{n}</small>
            ))}
        </span>
      ))}
      {width > 0 && (
        <>
          <span data-join-ruler-you className="absolute top-0 -translate-x-1/2 rounded-[3px] outline-2 outline-offset-1 outline-foreground" style={{ left: place.at.get(-1) ?? 0 }}>
            <Avatar id={me.id} name={me.name} size={FACE} />
          </span>
          {groups.map((g) => {
            const shownPeople = g.people.slice(0, g.people.length > 3 ? 2 : 3);
            return (
              <span key={g.at} data-join-ruler-at={g.at} className="absolute top-0 flex -translate-x-1/2" style={{ left: place.at.get(g.at) ?? 0 }}>
                {shownPeople.map((p, i) => (
                  <span key={`${p.userId ?? p.name}-${i}`} className={`rounded-[3px] ${i ? "-ml-1.5" : ""}`} style={{ boxShadow: "0 0 0 2px var(--card)" }}>
                    <Avatar id={p.userId ?? `bot-${p.name}`} name={p.name} size={FACE} bot={p.bot} />
                  </span>
                ))}
                {g.people.length > shownPeople.length && (
                  <span className="type-num -ml-1.5 grid place-items-center rounded-[3px] bg-secondary px-1 text-badge" style={{ height: FACE, minWidth: FACE, boxShadow: "0 0 0 2px var(--card)" }}>
                    +{g.people.length - shownPeople.length}
                  </span>
                )}
              </span>
            );
          })}
        </>
      )}
    </span>
  );
}

/** One way in: its words are its outcome ("Start at Ep 6"), with how it plays under them when that isn't plain ("Ep 1–5, one at a
 *  time"); the likely one holds the yellow; a tag when it would show you more. No icon (the cold read: a play triangle read as playing
 *  the episode). */
function StartButton({ data, label, under, must, tag, disabled, onClick, held = { state: "idle", id: 0 } }: { data: string; label: string; under?: string | null; must: boolean; tag?: string | null; disabled?: boolean; onClick: () => void; /** This way in's write under way (busy buttons). */ held?: { state: ActionState; id: number } }) {
  const on = held.state !== "idle";
  return (
    <button
      type="button"
      data-start={data}
      data-busy={held.state === "busy" || undefined}
      aria-busy={held.state === "busy" || undefined}
      disabled={disabled && !on}
      onClick={onClick}
      className={`nd-press relative flex min-h-[56px] w-full items-center gap-3 rounded-[3px] px-4 text-left disabled:opacity-60 ${on ? "nd-held" : ""} ${must ? "bg-chyron text-chyron-foreground" : "bg-card outline-1 -outline-offset-1 outline-input"}`}
    >
      <BusyBits {...held} />
      <span className="relative min-w-0 flex-1">
        <b className="block truncate text-[17px] font-bold leading-tight">{label}</b>
        {under && <small className={`mt-1 block text-detail leading-tight ${must ? "text-chyron-foreground/80" : "text-muted-foreground"}`}>{under}</small>}
      </span>
      {tag && (
        <span data-start-tag className="type-kicker flex flex-none items-center gap-1 rounded-[2px] bg-quiet-tag px-1.5 py-1 text-quiet-tag-foreground">
          <Eye className="size-3.5" aria-hidden />
          {tag}
        </span>
      )}
    </button>
  );
}

/**
 * Joining a show game (BACKLOG 558; docs/design-round/join-shape.md), the one part every door shows: in place on the game's page (a
 * watcher's Join tab) and as the body of the sheet the other doors open. Who's playing, the season as a ruler (where you are, where
 * they are), then the ways in, each a button whose words are its outcome ("Start at Ep 6", "Catch up from Ep 1"), then your team
 * where the game has one. A join with nothing left to pick happens on the tap and says so, with Undo (the seat goes back out whole).
 * Ask first: Ask whoever runs it; asked, take it back. `onJoined`: after a join (the sheet closes); `inPlace`: on the game's page,
 * which a live join leaves you on. `door`: the couch it's on, or the game's own link, by which how far each of them is waits till you're in.
 */
export function JoinStart({ door, game, inPlace, onJoined, noPlaying = false, lateFrom = null }: { door: Door; game: JoinGame; inPlace?: boolean; onJoined?: () => void; /** Who's playing is said just above (the game page's before-start card): no row of them here. */ noPlaying?: boolean; /** A start from this episode on can't matter (the season's last, in a game ranked over the season: lane 1 part 5, the main session's catch): no live start offered; catching up from the first, if it's there, is the way in. */ lateFrom?: number | null }) {
  const say = useSay(game.seasonId);
  // The invite page draws this outside the signed-in layout (the live test, 2026-12-20: its Join threw there): you, when it knows you.
  const me = useMeMaybe();
  const [start, setStart] = useState<number | null>(null);
  const [team, setTeam] = useState<string[]>([]);
  const act = useAction();
  const busy = act.state !== "idle";
  const [tapped, setTapped] = useState<string | null>(null);
  const opts = useJoinOptions(door, game.leagueId, start);
  const after = useAfterCouch();
  const nav = useNav();
  const runner = game.runners[0] ?? "whoever runs it";
  const o = opts.data && opts.data.game.leagueId === game.leagueId ? opts.data : null;
  const canJoin = game.mode === "open" || (game.mode === "ask" && !!game.you?.letIn);

  // One tap does one thing, pressed at once, the page held until it settles (busy buttons: ui/busy.tsx); which way in was tapped
  // wears the band.
  const run = (fn: () => Promise<void>) => act.run(fn, { fail: "That didn't go through. Try again." });

  // Undo a join: out again as before it (the seat goes whole: it hasn't played; an ask-first game's let-in stands again).
  const unjoin = (seasonId: string) =>
    run(async () => {
      await gameAdmin.leave(seasonId, typeof door === "string" ? door : null, false, game.leagueId);
      await after();
      toast("Undone · you're not playing", { quiet: true });
    });
  // The join itself; a tap runs it through `run` (or, on Join with these, through its own Btn action).
  const joinNow = async (s: number | null, picks: string[]) => {
      const r = await couches.joinGame(door, game.leagueId, { start: s, team: picks });
      await after();
      setStart(null);
      setTeam([]);
      onJoined?.();
      const said = r.catchingUp ? `You're in · catching up from ${epShort(say, game, r.start ?? 1)}` : r.start ? `You're in · from ${epShort(say, game, r.start)}` : "You're in";
      toast(said, { undo: r.seasonId ? () => void unjoin(r.seasonId!) : undefined, ms: 10_000 });
      // Catching up runs on the show's Tonight; joined live, your game's page (where you are already, in place).
      if (!r.seasonId) return;
      if (r.catchingUp && !game.sport && !o?.onPage) nav.push(paths.show(r.seasonId));
      else if (!inPlace) nav.push(paths.gamePage(r.seasonId, game.leagueId));
  };
  const join = (s: number | null, picks: string[]) => run(() => joinNow(s, picks));

  if (game.you?.playing) return null;
  if (game.mode === "locked")
    return (
      <p data-join-closed className="flex items-center gap-2 text-row font-semibold text-muted-foreground">
        <KeyRound className="size-4" aria-hidden />
        {closedWords(game)}
      </p>
    );

  const people: RulerPerson[] = o?.playing ?? game.faces.map((f) => ({ userId: f.userId, name: f.name }));
  if (!canJoin)
    return (
      <div data-join-ask className="flex flex-col gap-4">
        {game.book && <BookDoor said={inPlace} />}
        {!noPlaying && <PlayingRow people={people} />}
        {game.you?.asked ? (
          <div className="flex items-center gap-3">
            <span data-asked className="flex h-[52px] flex-1 items-center gap-2 rounded-[3px] bg-secondary px-4 text-row font-bold text-muted-foreground">
              <Check className="size-4 text-good" strokeWidth={3} aria-hidden />
              Asked {runner}
            </span>
            <button
              type="button"
              data-ask-takeback
              disabled={busy}
              className="nd-press relative inline-flex h-8 flex-none items-center rounded-[2px] px-2.5 text-body-small font-bold outline-1 -outline-offset-1 outline-edge after:absolute after:-inset-1.5 disabled:opacity-50"
              onClick={() =>
                run(async () => {
                  await couches.withdraw(door, game.leagueId);
                  await after();
                  toast("Request taken back", { quiet: true });
                })
              }
            >
              Take back
            </button>
          </div>
        ) : (
          <Btn
            tone="must"
            wide
            data-ask-button
            disabled={busy}
            onClick={() =>
              run(async () => {
                await couches.ask(door, game.leagueId);
                await after();
                toast(`Asked ${runner}`);
              })
            }
          >
            Ask {runner} to let you in
          </Btn>
        )}
      </div>
    );

  // A first view never guesses: until the game's ways in are read, their place is held, wordless.
  if (!o) return <div aria-busy data-join-loading className="h-[178px] animate-pulse rounded-[3px] bg-secondary" />;

  const need = o.start === start ? Math.min(o.team, o.pool.length) : 0;
  // A game whose teams came out of a hat deals yours as you join (step A11 part 5c of docs/PLAN-start-a-game-gpt.md): nothing to pick.
  const pick = o.team > 0 && !o.dealt;
  const choose = (s: number) => (pick ? setStart(s) : join(s, []));

  if (start !== null && pick)
    return (
      <div data-team-pick>
        <div className="mb-3 flex items-center gap-2">
          <button type="button" data-join-back onClick={() => (setStart(null), setTeam([]))} className="nd-press -ml-1 flex h-11 items-center gap-0.5 pr-2 text-body-small font-semibold text-muted-foreground">
            <ChevronLeft className="size-5" aria-hidden />
            Back
          </button>
          <b className="type-head flex-1 text-right">
            Pick {o.team} <span className="text-muted-foreground">· from {epShort(say, game, start)}</span>
          </b>
        </div>
        {o.start !== start ? (
          <div aria-busy className="h-[240px] animate-pulse rounded-[3px] bg-secondary" />
        ) : (
          <div className="grid grid-cols-4 gap-2">
            {o.pool.map((c) => {
              const on = team.includes(c.id);
              return (
                <div key={c.id} className="relative min-w-0">
                  <button
                    type="button"
                    data-castaway={c.id}
                    aria-pressed={on}
                    aria-label={on ? `${c.name}: on your team. Tap to take off` : c.name}
                    onClick={() => setTeam(on ? team.filter((x) => x !== c.id) : team.length < need ? [...team, c.id] : team)}
                    className={`w-full nd-press relative overflow-hidden rounded-[3px] bg-plate text-left text-plate-foreground ${on ? "shadow-[0_0_0_2px_var(--card),0_0_0_4.5px_var(--foreground)]" : ""}`}
                  >
                    <span className="relative block">
                      <Face src={c.photo} name={c.name} className="aspect-[4/4.2] w-full text-[28px]" />
                      {/* The tribe's colour along the photo's foot (DESIGN.md, the cast's photos). */}
                      {c.tribe?.colour && <i aria-hidden className="absolute inset-x-0 bottom-0 h-[3px]" style={{ background: c.tribe.colour }} />}
                    </span>
                    {on && (
                      <span className="absolute left-1 top-1 grid size-6 place-items-center rounded-full bg-foreground text-background">
                        <Check className="size-3.5" strokeWidth={3} aria-hidden />
                      </span>
                    )}
                    <span className="block px-1.5 pb-1.5 pt-1">
                      <b className="block text-detail font-semibold">
                        <FitName px={13}>{first(c.name)}</FitName>
                      </b>
                      {c.tribe && <small className="block truncate text-badge text-plate-muted">{c.tribe.name}</small>}
                    </span>
                  </button>
                  <Peek seasonId={game.seasonId} who={c} called={first(c.name)} choose={{ label: on ? `Take ${first(c.name)} off` : `Pick ${first(c.name)}`, note: `${team.length} of ${need} picked`, quiet: on, off: !on && team.length >= need, onChoose: () => setTeam(on ? team.filter((x) => x !== c.id) : [...team, c.id]) }} />
                </div>
              );
            })}
          </div>
        )}
        {/* (On its own ground, over the faces' own buttons as they pass under it. In a page's card its sides are 14 px, a sheet's 16.) */}
        <div data-join-foot className={`sticky bottom-0 z-[3] mt-4 bg-card pb-3 pt-2.5 ${inPlace ? "[--side:14px]" : ""}`}>
          {!!o.captain && need > 1 && (
            <CaptainTray
              of={need}
              times={o.captain}
              captain={team[0] ?? null}
              people={team.flatMap((id) => ((c) => (c ? [{ id, name: first(c.name), photo: c.photo }] : []))(o.pool.find((c) => c.id === id)))}
              onPick={(id) => setTeam((t) => captainFirst(t, id))}
            />
          )}
          <Btn tone="must" wide data-join-confirm disabled={!need || team.length !== need} action={() => joinNow(start, team)} fail="That didn't go through. Try again." busyLabel="Joining…">
            {team.length === need ? `Join with these ${need}` : `Pick ${need - team.length} more to join`}
          </Btn>
        </div>
      </div>
    );

  const latest = game.latest;
  const mark = o.seen ?? latest;
  const behind = mark < latest;
  // The players' faces mean what Tonight's mean, the last episode they've seen: at their own pace each where they are (the episode
  // before the one they're on; finished, or a computer player keeping pace, the latest). In a game played together the ruler holds
  // your face alone (the cold read: faces at the next one disagreed with Tonight's), and the row above names who's playing.
  const groups: { at: number; people: RulerPerson[] }[] = [];
  if (game.ownPace && o.playing)
    for (const p of o.playing) {
      const ep = p.week == null ? latest : Math.max(0, Math.min(latest, p.week - 1));
      const g = groups.find((x) => x.at === ep);
      if (g) g.people.push(p);
      else groups.push({ at: ep, people: [p] });
    }
  return (
    <div data-join-start className="flex flex-col gap-4">
      {game.book && <BookDoor said={inPlace} />}
      {!noPlaying && <PlayingRow people={people} />}
      {game.underway && !game.sport && me && <JoinRuler latest={latest} mark={Math.min(mark, latest)} next={latest + 1} me={me} groups={groups} />}
      <div className="flex flex-col gap-2">
        {!o.starts ? (
          <StartButton
            data="join"
            label={game.span && game.span.from === game.span.to && !game.sport ? `Join for ${epShort(say, game, game.span.from)}` : "Join"}
            must
            disabled={busy}
            held={tapped === "join" ? act : undefined}
            onClick={() => (setTapped("join"), join(null, []))}
          />
        ) : lateFrom !== null && o.starts.live >= lateFrom && o.starts.catchUp === null ? (
          <p data-join-late className="text-row font-semibold text-muted-foreground">It&apos;s down to the finale: too late to join this one</p>
        ) : (
          <>
            {!(lateFrom !== null && o.starts.live >= lateFrom) && (
            <StartButton
              data="live"
              label={game.sport ? "Start with the next game" : `Start at ${epShort(say, game, o.starts.live)}`}
              must={!(behind && o.starts.catchUp !== null)}
              // Behind, a start further on shows who's still in after the latest: it spoils the stretch you haven't watched.
              tag={behind && !game.ownPace && o.starts.live > mark + 1 ? `Spoils ${epRun(say, game, mark + 1, latest)}` : null}
              disabled={busy}
              held={tapped === "live" ? act : undefined}
              onClick={() => (setTapped("live"), choose(o.starts!.live))}
            />
            )}
            {o.starts.catchUp !== null && (
              <StartButton
                data="catchup"
                label={game.sport ? "Catch up from the first game" : `Catch up from ${epShort(say, game, o.starts.catchUp)}`}
                under={game.sport ? "one at a time" : `${epRun(say, game, o.starts.catchUp, latest)}, one at a time`}
                must={behind || (lateFrom !== null && o.starts.live >= lateFrom)}
                disabled={busy}
                held={tapped === "catchup" ? act : undefined}
                onClick={() => (setTapped("catchup"), choose(o.starts!.catchUp!))}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}

/** Join a game from a place that isn't a sheet already (Tonight, the couch's page, the invite page, a league's games): the same part. */
export function JoinGameSheet({ door, game, onOpenChange }: { door: Door; game: JoinGame | null; onOpenChange: (o: boolean) => void }) {
  // (Over a game's own link, who's playing is on the page behind, with the faces it was sent: nobody here knows theirs otherwise.)
  return (
    <Sheet open={!!game} onOpenChange={onOpenChange} title={game ? `Join ${game.sport ? joinName(game) : game.name}` : "Join"}>
      {game && <JoinStart key={game.leagueId} door={door} game={game} noPlaying={typeof door !== "string"} onJoined={() => onOpenChange(false)} lateFrom={game.lateFrom ?? null} />}
    </Sheet>
  );
}

// ---------- catching up (Tonight) ----------

const catchUpVerb = (g: GameView) => (g.pick ? "Pick, watch it, then reveal" : g.lineup ? "Set your lineup, watch it, then reveal" : "Watch it, then reveal");

/** Tonight's strip for each game you're catching up in: "Catching up · Episode 2 of 4", and how far along you are. A game at your
 *  own pace has its own plate instead (show/pace-plate.tsx). */
export function CatchUpStrips({ show, onOpen }: { show: ShowData; onOpen: (g: GameView) => void }) {
  const say = useSay(show.header?.seasonId);
  const games = (show.play ?? []).filter((g) => g.catchUp && !g.ownPace);
  if (!games.length) return null;
  return (
    <section className="mt-4 flex flex-col gap-2 px-4">
      {games.map((g) => {
        const c = g.catchUp!;
        return (
          <button key={g.leagueId} type="button" data-catchup={g.leagueId} onClick={() => onOpen(g)} className="nd-press flex items-center gap-3 rounded-[4px] bg-card p-3 text-left">
            <span className="type-kicker flex-none rounded-[2px] bg-foreground px-2 py-1 text-background">Catching up</span>
            <span className="min-w-0 flex-1">
              <b className="block text-row font-semibold">
                {say.Ep(c.week)} of {c.latest}
              </b>
              <small className="block text-detail leading-snug text-muted-foreground">
                {catchUpVerb(g)} · {ownName(g)}
              </small>
            </span>
            <span className="flex w-14 flex-none gap-0.5" aria-hidden>
              {Array.from({ length: Math.min(c.latest, 12) }, (_, i) => (
                <i key={i} className={`h-1.5 flex-1 rounded-full ${i < c.week - 1 ? "bg-foreground" : i === c.week - 1 ? "bg-chyron-line" : "bg-secondary"}`} />
              ))}
            </span>
          </button>
        );
      })}
    </section>
  );
}

/** What an episode's reveal did in one game you're catching up in: who went home, the game's line, your lineup's points. */
export function CatchUpResult({ done }: { done: CatchUpReveal }) {
  return (
    <div data-catchup-result={done.episode}>
      {done.out.length > 0 && (
        <div className="flex gap-2.5">
          {done.out.map((o) => (
            <div key={o.id} className="w-24 overflow-hidden rounded-[3px] bg-plate text-plate-foreground">
              <Face src={o.photo} name={o.name} out className="aspect-[4/4.2] w-full text-[28px]" />
              <b className="block px-1.5 py-1 text-detail font-semibold leading-tight">{first(o.name)} out</b>
            </div>
          ))}
        </div>
      )}
      {done.game && (
        <p className="mt-3 text-body leading-snug">
          <b className="block">{done.game.title}</b>
          <span className="text-muted-foreground">{done.game.line}</span>
        </p>
      )}
      {done.lineup && (
        <p className="mt-2 text-row text-muted-foreground">
          Your lineup: <b className="text-foreground">{done.lineup.total >= 0 ? "+" : ""}{done.lineup.total}</b>
        </p>
      )}
    </div>
  );
}

/**
 * One episode of your catch-up (the mock's catchupStep): your move for it (Your moves, at that game), then "I've watched
 * it" reveals it in that game alone, and what happened; then the next, until you're caught up and play live.
 */
export function CatchUpSheet({ show, game, onOpenChange }: { show: ShowData; game: GameView | null; onOpenChange: (o: boolean) => void }) {
  const say = useSay(show.header?.seasonId);
  const [busy, setBusy] = useState(false);
  // Its Reveal asks first, as every Reveal does (BACKLOG 524); one write however Yes is tapped.
  const [asking, setAsking] = useState(false);
  const inFlight = useRef(false);
  const [done, setDone] = useState<CatchUpReveal | null>(null);
  const after = useAfterCouch();
  const openChange = (o: boolean) => {
    if (!o) setDone(null);
    onOpenChange(o);
  };
  const g = game ? ((show.play ?? []).find((x) => x.leagueId === game.leagueId) ?? game) : null;
  const week = done ? done.episode : (g?.catchUp?.week ?? 0);
  const set = !g ? false : g.pick ? !!g.pick.pick : g.lineup ? g.lineup.set : true;
  const sport = show.header?.show.kind === "sport" || !!show.header?.sportsLeague;
  const moveWord = !g ? "" : g.pick ? (g.pick.pick ? `Your pick: ${first(faceIn(g, g.pick.pick)?.name ?? "someone")}` : "No pick yet") : g.lineup ? (g.lineup.set ? "Your lineup's set" : "Your lineup isn't set") : "";
  return (
    <Sheet
      open={!!game}
      onOpenChange={openChange}
      title={done ? `${say.Ep(done.episode)}` : `Catch up · ${say.Ep(week)}`}
      subtitle={done ? (g ? ownName(g) : undefined) : g?.pick ? "Pick who stays, then reveal when you've watched" : g?.lineup ? "Set your lineup, then reveal when you've watched" : "Reveal when you've watched"}
    >
      {!g ? null : done ? (
        <>
          <CatchUpResult done={done} />
          {done.next ? (
            <Btn tone="must" wide className="mt-4" data-catchup-next onClick={() => setDone(null)}>
              Next: {say.ep(done.next)}
            </Btn>
          ) : (
            <>
              <p className="mt-4 type-body ">All caught up. From here you play live with everyone.</p>
              <Btn tone="ink" wide className="mt-3" onClick={() => openChange(false)}>
                Done
              </Btn>
            </>
          )}
        </>
      ) : (
        <div data-catchup-step={week}>
          {(g.pick || g.lineup) && (
            <button
              type="button"
              data-catchup-move
              onClick={() => {
                openChange(false);
                openMoves(g.pick ? "pool" : "lineup", g.leagueId);
              }}
              className="nd-press flex min-h-[60px] w-full items-center gap-3 rounded-[3px] bg-background px-3 text-left"
            >
              <span className="min-w-0 flex-1">
                <b className="block text-row font-semibold">{moveWord}</b>
                <small className="block text-detail text-muted-foreground">For {say.ep(week)} · {ownName(g)}</small>
              </span>
              <span className="text-row font-semibold text-chyron-line">{set ? "Change" : g.pick ? "Pick" : "Set"}</span>
            </button>
          )}
          {!set && <p className="mt-2.5 text-detail leading-snug text-muted-foreground">Reveal without one and this episode counts for nothing for you.</p>}
          <Btn
            tone={set ? "must" : "optional"}
            wide
            className="mt-4"
            data-catchup-reveal
            disabled={busy}
            onClick={() => setAsking(true)}
          >
            {busy ? "Revealing…" : `I've watched it · Reveal ${say.ep(week)}`}
          </Btn>
          <RevealAsk
            open={asking}
            onOpenChange={setAsking}
            // A sport's week (round e3n): its results are shown, not watched (as game-page.tsx's ask; the review of the three asks, 5).
            title={sport ? `Ready for ${epName(show.words, week, "long")}'s results?` : `Watched all of ${epName(show.words, week, "long")}?`}
            subtitle={ownName(g)}
            data={{ "data-reveal-ask": week }}
            line={playsNextLine({ leagueId: g.leagueId, name: ownName(g), catchUp: g.catchUp }, epName(show.words, week, "long"), sport)}
            busy={busy}
            busyLabel={sport ? "Showing…" : "Revealing…"}
            onYes={async () => {
              if (inFlight.current) return;
              inFlight.current = true;
              setBusy(true);
              try {
                const r = await couches.catchUp(show.header?.seasonId ?? "", show.couch?.id ?? null, g.leagueId, week);
                await after();
                setAsking(false);
                setDone(r);
              } catch (e) {
                setAsking(false);
                toast.quiet((e as Error).message);
                // Read again either way: an error isn't proof nothing was written (a refusal after the write: game-page.tsx revealHere).
                void after().catch(() => {});
              } finally {
                inFlight.current = false;
                setBusy(false);
              }
            }}
          />
        </div>
      )}
    </Sheet>
  );
}
