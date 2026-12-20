"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown, ChevronRight, Heart } from "lucide-react";
import { epName } from "@/lib/game/show-words";
import { boardState, firstName, glanceOf, lineAt, num, ord, railLayout, rec, type GlanceM, type GPerson } from "@/lib/game/glance";
import type { GameView } from "@/lib/game/game-view";
import { couches, useAfterCouch, type JoinGame } from "../data";
import { toast } from "../ui/toast";
import { NavLink, useNav } from "../nav";
import { paths } from "../routes";
import type { ShowData } from "../screens/show-space";
import type { Door } from "./game-sheets";
import { EpisodeGames } from "./game-week";
import { NightPlays } from "./league-page";
import { openEditor } from "./moves-list";
import { useOnce } from "./night-once";
import { PersonTile, useLook } from "./people-look";
import { startRun } from "./moves-run-store";

// Every game's glance at two more distances (docs/design-round/game-glance.md, "Three distances"; show-games-build.md, slice 2; the
// mock's boardRow, boardRowOpen, gameCard): Tonight's board, one aligned row a game (its name and this episode's state, yellow when
// due; everyone as a dot on the game's own rail, you ringed, the spec's lines on it; your place and how it moved; the last episode's
// change), opening in place to the night (its awards, everyone's plays, the way into the game); and the Games tab's card (its name and
// kind, everyone's face at their value, the nearest goal, the last episode in a line, this episode's move as a chip that opens its
// editor). Both read glance.ts; the page (league-page.tsx) is the third distance. Motion: after a reveal each dot slides once from where
// it was (transform only); reduced motion shows where it ends.

type Opener = (d: Door) => void;
const place = (p: GPerson) => (p.tied ? `T${p.place}` : ord(p.place));

/** A game's rail: everyone as a dot in their colour, you ringed, the spec's lines (a cut dashed, a finish, the playoffs) on it. `from`:
 *  where each dot was before the last episode, for its one slide. */
function Rail({ gl, width, play }: { gl: GlanceM; width: number; play: boolean }) {
  const look = useLook();
  const box = useRef<HTMLDivElement>(null);
  const { groups, x } = railLayout(gl, width, 12, 6);
  // Where each one was before the last episode (a points game: their total less what it added), for the slide.
  const before = gl.design.value === "total" || gl.design.value === "worth" || gl.design.value === "lines" ? railLayout({ ...gl, field: gl.field.map((p) => ({ ...p, value: p.value - (p.week ?? 0) })) }, width, 12, 6) : null;
  const was = new Map<string, number>();
  for (const g of before?.groups ?? []) g.members.forEach((p, i) => was.set(p.playerId, g.x - g.w / 2 + 6 + i * 6));
  useLayoutEffect(() => {
    if (!play || !box.current) return;
    for (const el of box.current.querySelectorAll<HTMLElement>("[data-dot]")) {
      const dx = Number(el.dataset.dx);
      if (!dx) continue;
      el.animate([{ transform: `translateX(${dx}px)` }, { transform: "none" }], { duration: 700, delay: 150, easing: "cubic-bezier(.16,1,.3,1)", fill: "backwards" });
    }
  }, [play]);
  if (gl.design.measure === "hearts") return null;
  return (
    <div ref={box} aria-hidden className="relative h-[30px]" style={{ width }}>
      <i className="absolute inset-x-0 top-1/2 -mt-px h-0.5 rounded-[1px] bg-edge" />
      {gl.lines.map((l) => {
        const at = lineAt(l, x, gl);
        return at == null ? null : (
          <i key={l.kind} data-rail-line={l.kind} className={`absolute bottom-0.5 top-0.5 w-0 ${l.kind === "cut" ? "border-l-2 border-dashed border-live" : l.kind === "finish" ? "bottom-1 top-1 border-l-[3px] border-foreground" : "border-l-2 border-muted-foreground"}`} style={{ left: at }} />
        );
      })}
      {groups.flatMap((g) =>
        g.members.map((p, i) => {
          const left = g.x - g.w / 2 + 6 + i * 6;
          const from = was.get(p.playerId);
          return (
            <i
              key={p.playerId}
              data-dot={p.you ? "you" : p.first}
              data-dx={from != null ? Math.round(from - left) : 0}
              className={`absolute top-1/2 rounded-full ${p.you ? "z-[3] -ml-2 -mt-2 size-4 shadow-[0_0_0_2px_var(--background),0_0_0_4.5px_var(--chyron-line)]" : "-ml-1.5 -mt-1.5 size-3 shadow-[0_0_0_2px_var(--background)]"} ${p.out ? "bg-background shadow-[inset_0_0_0_2px_var(--muted-foreground)]" : ""}`}
              style={{ left, background: p.out ? undefined : look.colour(p.userId ?? p.playerId) }}
            />
          );
        })
      )}
    </div>
  );
}

function Hearts({ left, of, size }: { left: number; of: number; size: number }) {
  return (
    <span className="flex items-center gap-1" aria-label={`${left} of ${of} lives left`}>
      {Array.from({ length: of }, (_, i) => (
        <Heart key={i} style={{ width: size, height: size }} className={i < left ? "fill-foreground text-foreground" : "text-edge"} aria-hidden />
      ))}
    </span>
  );
}

// ---------- Tonight's board ----------

export interface BoardGame {
  /** The game whose night it is (a game in stages: the stage that played), and the game it belongs to. */
  g: GameView;
  parent: GameView | null;
  name: string;
}

const GRID = "grid grid-cols-[minmax(0,136px)_minmax(0,1fr)_44px_46px] items-center gap-x-2";

/** Tonight's board (game-glance.md): column heads, then a row a game, nine before "N more". `n`: the last episode you've seen.
 *  `watcher`: the couch's games for someone who plays none (the mock's tonight-watch): who leads in place of you, the night's best. */
export function GameBoard({ show, games, n, open, watcher = false }: { show: ShowData; games: BoardGame[]; n: number; open: Opener; watcher?: boolean }) {
  const [all, setAll] = useState(false);
  const [opened, setOpened] = useState<string | null>(null);
  const head = useRef<HTMLSpanElement>(null);
  const [railW, setRailW] = useState(108);
  useLayoutEffect(() => {
    const el = head.current;
    if (!el) return;
    const fit = () => setRailW(Math.max(60, el.clientWidth));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const shown = all || games.length <= 9 ? games : games.slice(0, 9);
  const rest = all || games.length <= 9 ? [] : games.slice(9);
  const nextEp = games.map((x) => glanceOf(x.g, { next: show.upNext?.number ?? null }).now.ep).sort((a, b) => a - b)[0] ?? (show.upNext?.number ?? n + 1);
  return (
    <div data-game-board className="flex flex-col">
      <div className={`${GRID} border-b border-border pb-1.5 text-[11px] font-extrabold uppercase tracking-[0.06em] text-muted-foreground`}>
        <span className="truncate">Game · {epName(show.words, nextEp, "short")}</span>
        <span ref={head}>Everyone</span>
        <span className="text-right">{watcher ? "Leads" : "You"}</span>
        <span className="text-right">{epName(show.words, n, "short")}</span>
      </div>
      {shown.map((x) => (
        <BoardRow key={(x.parent ?? x.g).leagueId} show={show} x={x} n={n} railW={railW} watcher={watcher} open={opened === (x.parent ?? x.g).leagueId} onToggle={() => setOpened((o) => (o === (x.parent ?? x.g).leagueId ? null : (x.parent ?? x.g).leagueId))} openDoor={open} />
      ))}
      {rest.length > 0 && (
        <button type="button" data-board-more={rest.length} onClick={() => setAll(true)} className="nd-press flex min-h-14 w-full items-center gap-2.5 border-b border-border py-2 text-left">
          <span className="min-w-0 flex-1 text-[15px] font-semibold text-muted-foreground">
            {rest.length} more · {rest.map((r) => r.name).join(", ")}
          </span>
          <ChevronDown className="size-4 flex-none text-muted-foreground" aria-hidden />
        </button>
      )}
    </div>
  );
}

function BoardRow({ show, x, n, railW, open, onToggle, openDoor, watcher }: { show: ShowData; x: BoardGame; n: number; railW: number; open: boolean; onToggle: () => void; openDoor: Opener; watcher: boolean }) {
  const { g, parent, name } = x;
  const whole = parent ?? g;
  const gl = glanceOf(g, { next: show.upNext?.number ?? null, watcher });
  const st = boardState(gl, (k) => epName(show.words, k, "short"));
  const L = gl.last;
  const played = g.plays.episodes.includes(n);
  const [attach, motion] = useOnce(`board:${whole.leagueId}`, n, played && gl.field.some((p) => (p.week ?? 0) !== 0));
  const you = gl.you;
  const me: ReactNode =
    gl.design.measure === "hearts" && g.coop ? (
      <>
        <b className="type-num block text-[21px] leading-none">{g.coop.lives}</b>
        <small className="mt-[3px] block text-[11.5px] font-extrabold text-muted-foreground">{g.coop.lives === 1 ? "life" : "lives"}</small>
      </>
    ) : watcher ? (
      gl.leader && (
        <span className="inline-flex" aria-label={`${gl.leader.first} leads`}>
          <PersonTile id={gl.leader.userId ?? gl.leader.playerId} name={gl.leader.name} size={28} bot={gl.leader.bot} />
        </span>
      )
    ) : !you ? null : gl.design.value === "record" ? (
      <>
        <b className="type-num block text-[17px] leading-none">{rec(you.record)}</b>
        <small className="mt-[3px] block text-[11.5px] font-extrabold text-muted-foreground">{place(you)}</small>
      </>
    ) : you.out ? (
      <>
        <b className="type-num block text-[21px] leading-none text-muted-foreground">Out</b>
        <small className="mt-[3px] block text-[11.5px] font-extrabold text-muted-foreground">{g.twists?.cut ? "cut" : " "}</small>
      </>
    ) : (
      <>
        <b className="type-num block text-[21px] leading-none">{place(you)}</b>
        <small className={`mt-[3px] block text-[11.5px] font-extrabold ${L.moved > 0 ? "text-good" : "text-muted-foreground"}`}>{L.moved > 0 ? `▲${L.moved}` : L.moved < 0 ? `▼${-L.moved}` : "–"}</small>
      </>
    );
  const tone = L.tone === "up" ? "text-good" : "text-muted-foreground";
  const chg: ReactNode = !played ? (
    <b className="type-num block text-[17px] leading-none text-muted-foreground">–</b>
  ) : watcher && gl.design.measure !== "hearts" ? (
    // Watching: the night's best, by name (a game with no points a night has nothing to say here).
    L.best ? (
      <>
        <b className="type-num block whitespace-nowrap text-[17px] leading-none">{L.best.value}</b>
        <small className="mt-[3px] block truncate text-[11.5px] font-semibold text-muted-foreground">{L.best.name}</small>
      </>
    ) : (
      <b className="type-num block text-[17px] leading-none text-muted-foreground">–</b>
    )
  ) : gl.design.last === "result" ? (
    <>
      <b className={`type-num block text-[17px] leading-none ${tone}`}>{L.words}</b>
      <small className="mt-[3px] block truncate text-[11.5px] font-semibold text-muted-foreground">{L.vs ? `vs ${L.vs}` : ""}</small>
    </>
  ) : gl.design.last === "lines" ? (
    <b className="type-num block text-[17px] leading-none text-muted-foreground">{you?.week ? `+${num(you.week)}` : "–"}</b>
  ) : L.words ? (
    <>
      <b className={`type-num block whitespace-nowrap text-[17px] leading-none ${tone}`}>{L.words}</b>
      <small className="mt-[3px] block text-[11.5px] font-semibold text-muted-foreground">{L.unit || epName(show.words, L.ep, "short")}</small>
    </>
  ) : (
    <b className="type-num block text-[17px] leading-none text-muted-foreground">–</b>
  );
  const opens = played && g.table.length > 1;
  return (
    <div ref={attach} data-glance-row={whole.leagueId} data-board-open={open ? "open" : "closed"} className={open ? "-mx-2 rounded-[12px] bg-card px-2 pb-2" : ""}>
      <button type="button" data-board-toggle onClick={onToggle} disabled={!opens} aria-expanded={opens ? open : undefined} className={`nd-press ${GRID} min-h-[58px] w-full border-b border-border py-[9px] text-left disabled:cursor-default ${open ? "border-transparent" : ""}`}>
        <span className="min-w-0">
          <b className="type-caption block truncate text-[15.5px] leading-tight">{name}</b>
          <small className={`mt-[3px] block truncate text-[12.5px] ${st.due ? "font-bold text-chyron-line" : "text-muted-foreground"}`}>
            {st.due && <i aria-hidden className="mr-[5px] inline-block size-[7px] rounded-full bg-chyron-line align-[1px]" />}
            {st.words}
          </small>
        </span>
        {gl.design.measure === "hearts" && g.coop ? <Hearts left={g.coop.lives} of={g.coop.of} size={14} /> : <Rail gl={gl} width={railW} play={motion === "play"} />}
        <span className="text-right">{me}</span>
        <span className="min-w-0 text-right">{chg}</span>
      </button>
      {open && (
        <div data-board-night className="pt-2">
          {gl.design.compare === "pair" && g.plays.kind === "result" ? (
            <EpisodeGames g={g} episode={n} unit={show.words.episode.toLowerCase()} onOpen={(pid) => openDoor({ kind: "matchup", playerId: pid, episode: n, game: g.leagueId })} />
          ) : (
            <NightPlays show={show} wg={g} gl={gl} ep={n} compact drill={{ open: (d) => openDoor({ ...d, game: g.leagueId }) }} />
          )}
          <NavLink href={paths.gamePage(show.header?.seasonId ?? "", whole.leagueId)} data-board-open-game={whole.leagueId} className="nd-press mt-1 flex min-h-11 items-center justify-between rounded-[10px] bg-secondary px-3.5 text-[15px] font-bold">
            Open {name}
            <ChevronRight className="size-4" aria-hidden />
          </NavLink>
        </div>
      )}
    </div>
  );
}

// ---------- the Games tab's card ----------

/** A game's card on the Games tab (game-glance.md): its name and kind, everyone's face at their value (head to head this episode's
 *  pair; co-op the couch's hearts), the nearest goal, the last episode in a line, and this episode's move as a chip opening its editor.
 *  `watcher` (the mock's games-watch): a couch game you don't play, nobody ringed, who leads, the night's best, and `action` (its way
 *  in: Join from Ep N, Ask, Asked) where your move would be. */
export function GameCard({ show, g, name, watcher = false, action = null }: { show: ShowData; g: GameView; name: string; watcher?: boolean; action?: ReactNode }) {
  const nav = useNav();
  const all = glanceOf(g, { next: show.upNext?.number ?? null, watcher });
  // A game in stages: its standing and goal are the overall's, its kind, last night and move the stage being played's (as its page:
  // the census, 2026-12-02, found the card saying "questions · points" and "Ep 8: 0 pts" off the parent, which plays nothing itself).
  const stage = g.plays.kind === "staged" ? ((show.play ?? []).filter((x) => x.stageOf === g.leagueId && !x.over).sort((a, b) => (a.from ?? 999) - (b.from ?? 999))[0] ?? null) : null;
  const gl = stage ? glanceOf(stage, { next: show.upNext?.number ?? null, watcher }) : all;
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(326);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setW(el.clientWidth);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const n = gl.now;
  const L = gl.last;
  const ep = (k: number) => epName(show.words, k, "short");
  const lastWords: ReactNode =
    L.ep < 1 ? (
      "Nothing counted yet"
    ) : watcher ? (
      L.best ? (
        <>
          {ep(L.ep)}: <b className="text-foreground">{`${L.best.name} ${L.best.value}`}</b>, the night&apos;s best
        </>
      ) : (
        `Through ${ep(L.ep)}`
      )
    ) : gl.design.last === "result" ? (
      <>
        {ep(L.ep)}: <b className="text-foreground">{L.words} {L.score}</b>
        {L.vs ? ` vs ${L.vs}` : ""}
      </>
    ) : gl.design.last === "night" ? (
      <>
        {/* A night with no pick of yours (missed, or out by then) says so, never "your pick went home" (E3). */}
        {ep(L.ep)}: {L.words === "No pick" || L.words === "Out" ? <b className="text-foreground">{L.words === "Out" ? (gl.design.goal === "alive" ? "out of lives" : "out") : "no pick"}</b> : <>your pick <b className="text-foreground">{L.words.toLowerCase()}</b></>}
      </>
    ) : gl.design.last === "lives" ? (
      <>
        {ep(L.ep)}: <b className="text-foreground">{L.words.toLowerCase()}</b>
      </>
    ) : gl.design.last === "lines" ? (
      `Through ${ep(L.ep)}`
    ) : (
      <>
        {ep(L.ep)}: <b className="text-foreground">{`${L.words}${L.unit ? ` ${L.unit}` : ""}`}</b>
        {L.moved ? ` · ${L.moved > 0 ? "▲" : "▼"}${Math.abs(L.moved)}` : ""}
        {L.best && L.best.name !== "You" ? ` · ${L.best.name} ${L.best.value} best` : ""}
      </>
    );
  const chip = watcher ? (
    action
  ) : n.state === "due" ? (
      <button type="button" data-card-move="due" onClick={() => startRun(show, (stage ?? g).leagueId) || openEditor(show, stage ?? g, gl, nav.push)} className="nd-press inline-flex h-9 flex-none items-center gap-1.5 whitespace-nowrap rounded-full bg-chyron px-3 text-[14px] font-extrabold text-chyron-foreground">
        {n.title}
        <ChevronRight className="size-4" aria-hidden />
      </button>
    ) : n.state === "set" || n.state === "locked" ? (
      <button type="button" data-card-move="set" onClick={() => openEditor(show, stage ?? g, gl, nav.push)} className="nd-press inline-flex h-9 flex-none items-center gap-1.5 whitespace-nowrap rounded-full bg-secondary px-3 text-[14px] font-extrabold text-muted-foreground">
        <Check className="size-4 text-good" strokeWidth={3} aria-hidden />
        {n.title}
      </button>
    ) : n.title ? (
      <span data-card-move="none" className="inline-flex h-9 flex-none items-center whitespace-nowrap rounded-full bg-secondary px-3 text-[14px] font-extrabold text-muted-foreground">
        {n.title}
      </span>
    ) : null;
  const goal =
    stage ? (
      all.goal ? (
        <>
          {all.standing} overall · <b className="text-chyron-line">{all.goal}</b>
        </>
      ) : (
        `${all.standing} overall`
      )
    ) : gl.design.measure === "hearts" ? (
      <>
        <b className="text-chyron-line">{gl.goal}</b> · the couch plays together
      </>
    ) : gl.goal ? (
      <>
        {gl.standing} · <b className={/^can't catch/.test(gl.goal) ? "font-semibold text-muted-foreground" : "text-chyron-line"}>{gl.goal}</b>
      </>
    ) : (
      gl.standing
    );
  return (
    <article data-game-card={g.leagueId} className="mb-3 rounded-[14px] bg-card px-3.5 pb-3 pt-3.5">
      <NavLink href={paths.gamePage(show.header?.seasonId ?? "", g.leagueId)} data-card-open={g.leagueId} className="nd-press block">
        <span className="flex items-baseline gap-2">
          <b className="type-caption min-w-0 truncate text-[22px] leading-tight">{name}</b>
          <small className="flex-none whitespace-nowrap text-[13px] text-muted-foreground">{gl.kind.toLowerCase()}</small>
          <ChevronRight className="ml-auto size-5 flex-none self-center text-muted-foreground" aria-hidden />
        </span>
        <div ref={box} className="mx-0.5 mt-2.5">
          {gl.design.measure === "hearts" && g.coop ? <div className="pt-1"><Hearts left={g.coop.lives} of={g.coop.of} size={32} /></div> : gl.design.measure === "pair" && gl.you && n.opponent ? <Versus gl={gl} show={show} /> : <Track gl={stage ? all : gl} width={w} />}
        </div>
        <p className="mt-2 text-[15px]" data-card-goal>
          {goal}
        </p>
      </NavLink>
      <div className="mt-3 flex items-center justify-between gap-2.5 border-t border-border pt-2.5">
        <span className="min-w-0 text-[13.5px] text-muted-foreground" data-card-last>
          {lastWords}
        </span>
        {chip}
      </div>
    </article>
  );
}

/** A couch game's way in on a watcher's card (the mock's "Join from Ep 9"): Join (today's join sheet), Ask, or Asked (a tap takes the
 *  request back); nothing for a game nobody new can join. `from`: the episode a new player starts from, when there's one to say. */
export function JoinChip({ couchId, g, from, onJoin }: { couchId: string; g: JoinGame; from: string | null; onJoin: (g: JoinGame) => void }) {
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
  const CHIP = "nd-press inline-flex h-9 flex-none items-center gap-1.5 whitespace-nowrap rounded-full bg-secondary px-3 text-[14px] font-extrabold disabled:opacity-60";
  if (g.you?.playing || g.ended || g.mode === "locked") return null;
  if (g.mode === "open" || g.you?.letIn)
    return (
      <button type="button" data-card-join={g.leagueId} onClick={() => onJoin(g)} className={CHIP}>
        {from ? `Join from ${from}` : "Join"}
      </button>
    );
  if (g.you?.asked)
    return (
      <button type="button" data-asked disabled={busy} aria-label={`Asked ${runner}. Tap to take the request back`} onClick={() => act(() => couches.withdraw(couchId, g.leagueId), "Request taken back")} className={`${CHIP} text-muted-foreground`}>
        <Check className="size-4 text-good" strokeWidth={3} aria-hidden />
        Asked
      </button>
    );
  return (
    <button type="button" data-ask-button disabled={busy} onClick={() => act(() => couches.ask(couchId, g.leagueId), `Request sent to ${runner}`)} className={CHIP}>
      Ask to join
    </button>
  );
}

/** The card's track: faces at their values (equal values stacked), the value under each group, the spec's lines labelled. */
function Track({ gl, width }: { gl: GlanceM; width: number }) {
  const size = 26;
  const step = 13;
  const { groups, x } = railLayout(gl, width, size + 4, step);
  const val = (v: number, p: GPerson) => (gl.design.value === "record" ? rec(p.record) : gl.design.value === "weeks" ? `${num(v)} won` : num(v));
  return (
    <div aria-label={gl.byPlace.map((p) => `${p.you ? "You" : p.first} ${num(p.value)}`).join(", ")} role="img" className="relative h-[58px]" style={{ width }}>
      <i aria-hidden className="absolute inset-x-0 top-[19px] h-0.5 rounded-[1px] bg-edge" />
      {gl.lines.map((l) => {
        const at = lineAt(l, x, gl);
        return at == null ? null : (
          <i key={l.kind} aria-hidden className={`absolute top-1 h-[30px] w-0 ${l.kind === "cut" ? "border-l-2 border-dashed border-live" : l.kind === "finish" ? "border-l-[3px] border-foreground" : "border-l-2 border-muted-foreground"}`} style={{ left: at }}>
            <em className={`absolute -top-0.5 left-1 whitespace-nowrap text-[10.5px] font-extrabold uppercase not-italic tracking-[0.04em] ${l.kind === "cut" ? "text-live" : "text-muted-foreground"}`}>{l.kind === "cut" ? "cut" : l.kind === "finish" ? num(l.at ?? 0) : "playoffs"}</em>
          </i>
        );
      })}
      {groups.map((g) => {
        const you = g.members.some((p) => p.you);
        return (
          <span key={`${g.value}:${g.out}`} aria-hidden className="absolute top-1.5 grid -translate-x-1/2 justify-items-center gap-1.5" style={{ left: g.x }}>
            <span className="relative h-7" style={{ width: g.w }}>
              {g.members.map((p, i) => (
                <span key={p.playerId} className="absolute top-0" style={{ left: i * step, zIndex: p.you ? 9 : i }}>
                  <PersonTile id={p.userId ?? p.playerId} name={p.name} size={p.you ? 28 : size} you={p.you} out={p.out} bot={p.bot} />
                </span>
              ))}
            </span>
            <small className={`type-num whitespace-nowrap text-[12.5px] font-bold ${you ? "text-foreground" : "text-muted-foreground"}`}>{val(g.value, g.members[0])}</small>
          </span>
        );
      })}
    </div>
  );
}

/** Head to head on the card: this episode's two, their records and places. */
function Versus({ gl, show }: { gl: GlanceM; show: ShowData }) {
  const you = gl.you!;
  const opp = gl.field.find((p) => p.first === gl.now.opponent) ?? null;
  if (!opp) return null;
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-1">
      <span className="flex min-w-0 items-center gap-2">
        <PersonTile id={you.userId ?? you.playerId} name={you.name} size={34} you />
        <span className="min-w-0">
          <b className="block text-[15px]">You</b>
          <small className="text-[12.5px] text-muted-foreground">
            {rec(you.record)} · {place(you)}
          </small>
        </span>
      </span>
      <span className="type-caption text-[13px] text-muted-foreground">{epName(show.words, gl.now.ep, "short")}</span>
      <span className="flex min-w-0 items-center justify-end gap-2 text-right">
        <span className="min-w-0">
          <b className="block text-[15px]">{firstName(opp.name)}</b>
          <small className="text-[12.5px] text-muted-foreground">
            {rec(opp.record)} · {place(opp)}
          </small>
        </span>
        <PersonTile id={opp.userId ?? opp.playerId} name={opp.name} size={34} bot={opp.bot} />
      </span>
    </div>
  );
}

