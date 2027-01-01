"use client";

// Start a game (docs/design-round/game-board-shape.md): the wall every kind stands on, and the page of the one you tap over it, so going back is where you were. Every door to it leads here:
// the wall, a kind already picked, the same game again, words that were made into one. What can be played and what a tap makes of a game are the catalogue's and the engine's, asked on the
// phone; starting it sends the game, and the server checks it all again (server/start-spec.ts).
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { canStart, gameKind } from "@/lib/game/game-kind";
import type { Base, Spec } from "@/lib/game/start-gallery/index.js";
import type { WallKind } from "@/lib/game/start-gallery/wall.js";
import * as Menu from "@/lib/game/start-gallery/menu.js";
import type { CastStats } from "@/lib/game/cast-stats";
import { locksByGame } from "@/lib/game/spans";
import { eastDay } from "@/lib/sports/hold";
import { fromTeams } from "@/lib/sports/game-ways";
import { useHome, useSeasonStats, useWatchCard, type WizardOptions } from "../data";
import { baseOfGame, communityOf, epOf, say, type HowLong, type Span } from "../couch/gallery-bold/model";
import { nextGame, useTeamMarks, type Mark } from "../couch/gallery-bold/sport";
import { keyOf, savedRows, useSaved, useToggleSaved } from "../couch/gallery-bold/saved";
import { openStartGame, type StartAlso, type StartSaid } from "../couch/start-game";
import { openCouchSheet } from "../couch/couch-sheets";
import { notHere } from "../couch/start-range/fits";
import { seatsOf } from "../covers/use-world";
import { useNav } from "../nav";
import { paths } from "../routes";
import type { Draft } from "../sports/make-model";
import { useLeagueWeek } from "../sports/sheets";
import { secondTap } from "../ui/busy";
import { Btn } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { MatchOne, type MatchDraft } from "./match";
import { matchName, type MatchGame } from "./match-game";
import { One, type OneProps } from "./one";
import { AskIt, canAsk, Moments, NO_ASK, withAsk, type OwnAsk } from "./own";
import { SaidFirst } from "./said-first";
import { SeasonOne, type SeasonAsk } from "./season-one";
import { changed } from "@/lib/game/start-board";
import { alone, boardOf, movedTo, openToAll, settingOf, spanOf, type Door, type On, type Setting } from "./setting";
import { showLengths } from "./lengths";
import { ShowWall, type StartWallProps, type Verdict, type WallAt } from "./show-wall";
import { SportWall } from "./sport-wall";
import { SipDeal } from "../sip/deal-page";
import { gameDay } from "../sip/when";
import { useOpenSportLive } from "../sports/live-open";
import { WallStop, WallWaiting } from "./stop";
import { useOn } from "./use-on";
import { useStart } from "./use-start";
import { AlsoRow } from "./wall";
import { FilmsStart } from "./films";
import { Winners } from "./winners";
import { askedFor } from "../couch/gallery-bold/ai-jobs";
import { askFor, LookFor, Words, type Untold } from "./words";

/** One somebody had set their way and left: on the wall to pick up again, for the visit. */
type Kept = { seasonId: string; couchId: string | null; x: Setting } | null;
let kept: Kept = null;
const hearing = new Set<() => void>();
const keep = (k: Kept) => ((kept = k), hearing.forEach((l) => l()));
const useKept = (): Kept => useSyncExternalStore((l) => (hearing.add(l), () => hearing.delete(l)), () => kept, () => null);
/** Anything of it that took somebody's time: a change to it, a name of its own, the words it was made from. */
const theirs = (x: Setting): boolean => x.from === "describe" || x.g.own.length > 0 || JSON.stringify(x.g.spec) !== JSON.stringify(x.came) || x.name !== (Menu.wayName(x.base.id) ?? x.base.name);

/** Where this start came from, and what of it can change. */
export interface StartCtx {
  back?: (() => void) | null;
  /** The one that's on now is counted in; where a game at your own pace starts. */
  late: boolean;
  setLate: (on: boolean) => void;
  catchUp: number | "here" | null;
  setCatchUp: (n: number | "here" | null) => void;
  again: string | null;
  screen: "describe" | null;
  length: Door;
  /** A kind it opens straight on. */
  base?: string | null;
  bots?: number | null;
  /** A real game it opens on, by its id, and the one team of it that's picked from. */
  event?: string | null;
  pickFrom?: string | null;
  door?: string | null;
  said?: StartSaid | null;
  also?: StartAlso[];
  /** Kinds that are always on where it was opened from: theirs, in place of starting one. */
  instead?: Record<string, () => void>;
}
interface StartProps {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  o: WizardOptions | undefined;
  loading: boolean;
  error: Error | null;
  couchId: string | null;
  seasonId: string;
  start: StartCtx;
}

export function StartGame(p: StartProps) {
  const { open, onOpenChange, o, loading, error, couchId, start } = p;
  const on = useOn(o, couchId);
  const nav = useNav();
  // Not a game yet, and being made one by itself (Getting it ready).
  const { data: home } = useHome();
  const making = !!o?.blocked && home?.shows.some((s) => s.seasonId === p.seasonId && s.ready === false && (s.filling === "going" || s.filling === "missing"));
  if (!error && !o?.blocked && on) return <Started key={on.o.seasonId} open={open} onOpenChange={onOpenChange} on={on} start={start} waiting={loading} />;
  return (
    <WallStop open={open} seasonId={p.seasonId} label={o?.label ?? null} onBack={() => (onOpenChange(false), start.back?.())}>
      <div data-start-stop={error ? "error" : o?.blocked ? "blocked" : "loading"} className="flex flex-col gap-3">
        {error ? (
          <p className="type-body">{error.message}</p>
        ) : o?.blocked && making ? (
          <>
            <p data-start-blocked="making" className="type-body">We’re getting {o.show} ready to play. You can start a game once it is.</p>
            <Btn wide onClick={() => (onOpenChange(false), nav.push(paths.show(o.seasonId, "games")))}>See how it’s going</Btn>
          </>
        ) : o?.blocked ? (
          <>
            <p data-start-blocked className="type-body">{o.blocked}.</p>
            {/Make .* a game first/.test(o.blocked) && (
              <Btn tone="must" wide onClick={() => (onOpenChange(false), nav.push(`${paths.show(o.seasonId, "games")}?page=make&then=start`))}>Make it a game</Btn>
            )}
          </>
        ) : (
          <WallWaiting />
        )}
      </div>
    </WallStop>
  );
}

/** What's over the wall, the last of them on top. */
type Page = { k: "sip" } | { k: "one" } | { k: "own" } | { k: "words" } | { k: "match"; of: MatchDraft; game: MatchGame & { id: string } } | { k: "season"; ask: SeasonAsk };

function Started({ open, onOpenChange, on, start, waiting }: { open: boolean; onOpenChange: (o: boolean) => void; on: On; start: StartCtx; waiting: boolean }) {
  const { gm, o, input, sport } = on;
  const nav = useNav();
  const { data: home } = useHome();
  const pg = input.pg;
  const bases = sport ? sport.bases : gm.BASES;
  const here = home?.shows.find((s) => s.seasonId === input.seasonId) ?? null;
  const onGone = useCallback(() => (keep(null), onOpenChange(false)), [onOpenChange]);
  const starting = useStart({ again: start.again, door: start.door ?? null, onGone });

  // ---------- what's over the wall ----------
  const [stack, setStack] = useState<Page[]>(() => (start.screen === "describe" ? [{ k: "words" }] : []));
  // (A page stays drawn while it goes.)
  const [drawn, setDrawn] = useState(stack);
  if (stack !== drawn && stack.length >= drawn.length) setDrawn(stack);
  const [x, setX] = useState<Setting | null>(null);
  const [ask, setAsk] = useState<OwnAsk>(NO_ASK);
  const [untold, setUntold] = useState<Untold | null>(null);
  // What they'd said before it opened, theirs to change till it's started. It's there only while the game as it stands would ask it: an episode's questions, from that episode, not the book's.
  const [said, setSaid] = useState(start.said ?? null);
  const askedOf = (y: Setting) => ((q) => (said && q && !q.book && spanOf(y.g.spec).from === said.episode ? { said, id: q.id } : null))(((y.g.spec.ask ?? []) as { id: string; answer?: string; book?: boolean }[]).find((q) => q.answer === "see"));
  const push = (page: Page) => setStack((s) => [...s, page]);
  const back = () => {
    if (starting.busy) return;
    if (x && stack.at(-1)?.k === "one" && theirs(x)) keep({ seasonId: input.seasonId, couchId: input.couch.id, x });
    setStack((s) => s.slice(0, -1));
  };
  const show = (next: Setting | null, o2: { untold?: Untold | null; instead?: boolean } = {}) => {
    if (!next) return;
    setX(next);
    setUntold(o2.untold ?? null);
    setStack((s) => [...(o2.instead ? s.slice(0, -1) : s), { k: "one" }]);
  };
  // Shut with one half set: there to pick up again.
  const leaving = useRef<{ x: Setting | null; top: Page | undefined }>({ x: null, top: undefined });
  useEffect(() => {
    leaving.current = { x, top: stack.at(-1) };
  });
  const shut = () => {
    const { x: was, top } = leaving.current;
    if (was && top?.k === "one" && theirs(was)) keep({ seasonId: input.seasonId, couchId: input.couch.id, x: was });
    onOpenChange(false);
    start.back?.();
  };

  // ---------- which kinds there are, and how each opens ----------
  const verdicts = useMemo(() => (sport ? (sport.verdicts as unknown as Map<string, Verdict>) : new Map(gm.galleryFor(pg, { from: input.from, to: null }).map((v) => [v.id, v as Verdict]))), [gm, pg, input.from, sport]);
  // On your own a draft's open to all, so it needs nobody else.
  const solo = alone(on);
  const forYou = useCallback(
    (id: string, v: Verdict | undefined, span: HowLong["span"]): Verdict | undefined => {
      if (!solo || v?.state !== "small") return v;
      const b = bases.find((y) => y.id === id);
      const spec = b && (sport ? (sport.specs.get(id) ?? null) : gm.baseSpec(b, span, pg));
      return b && spec && openToAll(on, spec, b) ? { ...v, state: "plays" } : v;
    },
    [solo, bases, sport, gm, pg, on]
  );
  const botsFor = (id: string) => ((v) => (v?.state === "small" && v.bots ? { n: v.bots, level: "normal" as const } : null))(verdicts.get(id));
  const runOf = (len: string): Span | undefined => showLengths(input, true).find((l) => l.id === len)?.span;
  const openBase = (b: Base, how: Parameters<typeof settingOf>[2] = {}) => show(settingOf(on, b, { bots: botsFor(b.id), ...how }));
  /** A game of questions for your own to be asked in. */
  const openOwn = (span?: Span) => {
    for (const id of ["overunder", "props", "sheet", ...bases.map((b) => b.id)]) {
      const b = bases.find((y) => y.id === id);
      if (!b || !["plays", "small"].includes(verdicts.get(id)?.state ?? "")) continue;
      const it = settingOf(on, b, { span, name: "Your own question" });
      if (!it || gm.kindOf(it.g.spec) !== "questions") continue;
      setX({ ...it, kind: "own" });
      setAsk(NO_ASK);
      return push({ k: "own" });
    }
    toast.quiet(`Nothing on ${input.label} can ask it yet`);
  };

  // A door that's already said what: the same game again; a kind, whatever the couch is short of made up.
  const [opened, setOpened] = useState(false);
  const asked = start.base ?? null;
  if (!opened && !waiting) {
    setOpened(true);
    if (start.again && o.againSpec && o.again) {
      const spec = o.againSpec as Spec;
      const b = baseOfGame(spec, bases, gm);
      const span: Span = o.again.phase ? { from: { phase: o.again.phase }, to: null } : { from: input.from, to: o.again.to ?? null };
      if (b) show(settingOf(on, b, { spec, span, from: "again", name: o.again.name }));
    } else if (asked) {
      const b = bases.find((y) => y.id === asked);
      if (b && ["plays", "small"].includes(verdicts.get(asked)?.state ?? "")) {
        const ready = sport?.specs.get(asked) ?? null;
        const it = settingOf(on, b, { spec: ready, span: ready?.span ? spanOf(ready) : undefined, door: start.length, bots: start.bots ? { n: start.bots, level: "normal" } : botsFor(asked) });
        const only = it && start.pickFrom ? fromTeams(it.came, [start.pickFrom]) : null;
        show(it && only && gm.check(only, pg).ok ? { ...it, came: only, g: { ...it.g, spec: only } } : it);
      }
    }
  }
  // Another start of it (the one on now counted in, where you are, the next to air): what's asked of the season comes again from there, and the game moves with it.
  const [from, setFrom] = useState(input.from);
  if (from !== input.from) {
    setFrom(input.from);
    if (x) setX(movedTo(gm, x, input, from));
  }
  // A week that's begun, for a game whose picks lock one by one, opened for this week: the rest of it.
  const { length, late, setLate } = start;
  const preset = useRef(false);
  const rest = !!x && !!o.underway && !o.onAir && !input.ownPace && length === "next" && locksByGame(x.g.spec);
  useEffect(() => {
    if (preset.current || !rest) return;
    preset.current = true;
    if (!late) setLate(true);
  }, [rest, late, setLate]);

  // ---------- theirs: saved, made for this season, left half set ----------
  const saved = useSaved();
  const keys = useMemo(() => new Set(saved.map((s) => s.key)), [saved]);
  const toggle = useToggleSaved();
  const save = async (y: Setting) => {
    const now = await toggle({ base: y.base, spec: y.g.spec, span: spanOf(y.g.spec), name: say(y.name, input.nouns, true), from: y.from }, input, saved);
    if (now !== null) toast.quiet(now ? "Saved, on Start a game" : "Not saved any more");
  };
  const savedList = useMemo(
    () =>
      savedRows(saved, input, gm).map((r) => {
        const base = r.base ?? sport?.bases.find((b) => b.id === r.s.base) ?? null;
        return { ...r, base, plays: !!base && gm.check(r.spec, pg).ok };
      }),
    [saved, input, gm, sport, pg]
  );
  const community = useMemo(() => communityOf(input, gm.BASES, gm).filter((c) => c.base), [gm, input]);
  const [at, setAt] = useState<WallAt>(() => ({ len: start.length === "next" ? (input.sport ? "game" : "next") : start.length === "few" && !input.sport ? "few" : start.event && start.length !== "season" ? "game" : "rest", group: "all", q: start.screen === "describe" ? (askedFor(input.seasonId)?.words ?? "") : "" }));
  const seats = useMemo(() => seatsOf(home, input.couch.id), [home, input.couch.id]);
  const playing = useMemo(() => {
    const names = (here?.games ?? []).map((g) => String((g as { name?: string }).name ?? "").toLowerCase());
    return new Set(bases.filter((b) => names.some((n) => n.startsWith(b.name.toLowerCase()))).map((b) => b.id));
  }, [here, bases]);
  const shelves = useMemo<NonNullable<StartWallProps["shelves"]>>(() => {
    const kind = (id: string, b: Base, name: string, len: string) => ({ id, group: "", name, line: say(b.name, input.nouns, true), often: len.replace(/^1 (episode|game|week)$/, "Once"), need: null, bots: 0, n: null, cover: b.id });
    const mine = savedList.filter((r) => r.plays);
    return [
      ...(mine.length ? [{ id: "saved", name: "Saved", kinds: mine.map((r) => kind(r.s.key, r.base!, r.s.name, r.badge)), onPick: (key: string) => ((r) => r && show(settingOf(on, r.base!, { spec: r.spec, span: r.span, from: "saved", name: r.s.name })))(mine.find((r) => r.s.key === key)) }] : []),
      ...(community.length ? [{ id: "made", name: "Made for it", kinds: community.map((c) => kind(String(c.i), c.base!, c.name, c.badge)), onPick: (i: string) => ((c) => c && show(settingOf(on, c.base!, { spec: c.spec, span: spanOf(c.spec), from: "community", name: c.name })))(community.find((c) => String(c.i) === i)) }] : []),
    ];
  }, [savedList, community, input, on]);
  const cant = useMemo(
    () =>
      notHere(
        Menu.KIND_GROUPS.flatMap((g) => g.kinds).flatMap((id) => {
          const [b, v] = [bases.find((y) => y.id === id), verdicts.get(id) as (Verdict & { why?: string | null }) | undefined];
          return b && v?.state === "off" ? [{ name: say(b.name, input.nouns, true), why: v.why ?? null }] : [];
        })
      ),
    [bases, verdicts, input]
  );
  const half = useKept();
  // (Left before one aired, it starts with the next.)
  const resume = half && half.seasonId === input.seasonId && half.couchId === input.couch.id ? ((n) => (typeof n === "number" && n < input.from ? movedTo(gm, half.x, input, n) : half.x))(spanOf(half.x.g.spec).from) : null;

  // ---------- the people, and a sport's real games ----------
  const stats = useSeasonStats(input.seasonId, input.couch.id, null, !sport).data as CastStats | undefined;
  const rewatch = input.ownPace && !!o.pace && o.pace.here === null;
  const people = useMemo<OneProps["people"]>(() => {
    const colour = new Map(((stats?.groups ?? []) as { name: string; colour: string }[]).map((g) => [g.name, g.colour]));
    return ((stats?.cast ?? []) as CastStats["cast"]).filter((c) => rewatch || c.out == null).map((c) => ({ name: c.name, first: c.first, photo: c.photo, colour: c.group ? (colour.get(c.group) ?? null) : null }));
  }, [stats, rewatch]);
  // (An award show has no cast to wait for: its nominees are kept with its awards.)
  const nobody = !input.sport && !input.aired && !!stats && !people.length && here?.show.kind !== "awards";
  const marks0 = useTeamMarks(sport, o.wizard?.scope?.team ?? null);
  const [today] = useState(() => Date.now());
  const soon = useLeagueWeek(sport?.league ?? "", eastDay(today, 0), eastDay(today, 9), !!sport).games;
  const marks = useMemo(() => {
    const m = new Map<string, Mark>(marks0);
    for (const g of soon) for (const s of g.sides) if (s.id && s.abbreviation) m.set(s.id, { abbr: s.abbreviation, color: s.color ?? null, alt: s.alt ?? null, short: s.short });
    return m;
  }, [marks0, soon]);
  const [matchId, setMatchId] = useState(start.event ?? null);
  const games = useMemo(() => ((sport?.pack?.games ?? []) as MatchGame[]).filter((g) => !g.started && g.id && g.sides.length === 2), [sport]);
  const game = games.find((g) => g.id === matchId) ?? (nextGame(sport?.pack ?? null) as MatchGame | null) ?? games[0] ?? null;
  const homeSide = game ? (game.sides.find((s) => s.home) ?? game.sides[1] ?? null) : null;

  // ---------- drawn ----------
  const invite = input.couch.id ? () => openCouchSheet({ kind: "invite", couchId: input.couch.id! }) : undefined;
  // Take a sip: on the episode you'd watch along next, or the game it's on. It's no game of the engine's: its deal is all there is to it.
  const night = useWatchCard(input.seasonId, input.couch.id, !sport).data?.episode ?? null;
  const openLive = useOpenSportLive();
  const sipping = sport ? !!game?.id : !!night;
  const sipPage = (isOpen: boolean, over: ReactNode) => {
    const couch = (home?.couches.find((c) => c.id === input.couch.id)?.members ?? []).map((m) => ({ id: m.userId, name: m.name }));
    const at = { open: isOpen, onClose: back, over, couch };
    if (sport)
      return game?.id ? (
        <SipDeal {...at} place={{ league: sport.league, event: game.id, couchId: input.couch.id }} name={matchName(game, marks)} when={gameDay(game.at ?? null)} on={{ league: sport.league }} onWatch={() => (onOpenChange(false), openLive(sport.league, game.id!))} />
      ) : null;
    if (!night) return null;
    const art = here?.show.backdropUrl || here?.show.artUrl || o.artUrl;
    return (
      <SipDeal {...at} place={{ seasonId: input.seasonId, n: night, couchId: input.couch.id }} name={input.show} when={epOf(input, night, "long")} on={{ seasonId: input.seasonId, art: art ?? null, name: input.show }} onWatch={() => (onOpenChange(false), nav.push(paths.watch(input.seasonId, night)))} />
    );
  };
  const shared: Pick<OneProps, "starting" | "people" | "marks" | "onInvite"> = { starting, people, marks, onInvite: invite };
  const onStarts: OneProps["onStarts"] = (to) => (start.setCatchUp(to.catchUp), start.setLate(to.late));
  const pageOf = (page: Page, i: number, over: ReactNode): ReactNode => {
    const isOpen = open && stack.length > i;
    const props = { ...shared, open: isOpen, onBack: back, on, waiting, late, onStarts, over };
    switch (page.k) {
      case "sip":
        return sipPage(isOpen, over);
      case "one": {
        if (!x) return null;
        if (x.base.id === "films-hat") return <FilmsStart key="films-hat" open={isOpen} onBack={back} on={on} x={x} busy={starting.busy} onStart={() => void starting.start(on, x)} posters={stats?.posters ?? []} when={here?.upNext?.airAt ?? null} />;
        if (x.base.id === "winners") return <Winners key="winners" open={isOpen} onBack={back} on={on} x={x} onChange={setX} busy={starting.busy} onStart={() => void starting.start(on, x)} faces={(stats?.nominees ?? []).map((n) => ({ name: n.name, photo: n.photo }))} when={here?.upNext?.airAt ?? null} />;
        const mine = askedOf(x);
        const lead = (
          <>
            {mine && <SaidFirst said={mine.said} onSay={(says) => setSaid({ ...mine.said, says })} />}
            {untold && <LookFor on={on} untold={untold} onAdded={() => setStack([{ k: "words" }])} />}
            {x.base.moment && x.from === "base" && <Moments input={input} at={x.moment ?? pg.moments[0]?.id ?? null} onPick={(moment) => ((y) => y && setX({ ...y, name: x.name, named: x.named }))(settingOf(on, x.base, { span: spanOf(x.g.spec), moment }))} />}
          </>
        );
        return <One {...props} x={x} onChange={setX} lead={lead} first={mine && { first: { answers: { [mine.id]: { [mine.said.question]: mine.said.says } } }, says: "" }} saved={keys.has(keyOf(x.base.id, x.g.spec))} onSave={() => void save(x)} />;
      }
      case "own": {
        if (!x) return null;
        const a = withAsk(on, x, ask);
        return <One {...props} x={a.x} onChange={setX} undone={a.why} lead={<AskIt input={input} ask={ask} onAsk={(next) => (setAsk(next), setX(withAsk(on, x, next).x))} />} saved={keys.has(keyOf(a.x.base.id, a.x.g.spec))} onSave={() => void save(a.x)} />;
      }
      case "words":
        return <Words open={isOpen} onBack={back} on={on} words={at.q} onWords={(q) => setAt({ ...at, q })} bases={bases.filter((b) => verdicts.get(b.id)?.state === "plays")} onGame={(y, u, only) => show(y, { untold: u, instead: only })} onKind={(b) => openBase(b)} over={over} />;
      case "match":
        return <MatchOne open={isOpen} onBack={back} onGone={onGone} league={sport!.league} game={page.game} marks={marks} came={page.of} seats={seats} onInvite={invite} />;
      case "season":
        return <SeasonOne {...props} ask={page.ask} couchId={input.couch.id} savedKeys={keys} onSave={save} />;
    }
  };
  const pages = drawn.reduceRight<ReactNode>((over, page, i) => pageOf(page, i, over), null);

  const last = here?.status === "completed" ? here.games.find((g) => canStart(gameKind({ name: g.name }))) : undefined;
  const also: StartAlso[] = [
    ...(resume ? [{ id: "resume", title: "Pick up where you left off", sub: say(resume.name, input.nouns, true), onPick: () => (keep(null), show(resume)) }] : []),
    ...(start.also ?? []).map((y) => ({ ...y, onPick: () => (onOpenChange(false), y.onPick()) })),
    ...(o.nextSeason && last && !sport ? [{ id: "again", title: `Play it again on ${o.nextSeason.label}`, sub: last.name, onPick: () => (onOpenChange(false), openStartGame({ seasonId: o.nextSeason!.seasonId, couchId: input.couch.id, again: last.leagueId })) }] : []),
  ];
  const wall: StartWallProps = {
    open,
    onBack: shut,
    at,
    setAt,
    over:
      nobody || also.length ? (
        <>
          {also.map((y) => <AlsoRow key={y.id} x={y} />)}
          {nobody && <p data-wall-later className="text-row font-semibold leading-snug text-muted-foreground">The {input.nouns.people} aren’t out yet. Start now, pick once they are.</p>}
        </>
      ) : null,
    onMake: (words) => (askFor(on, words), push({ k: "words" })),
    onOwn: () => openOwn(sport ? undefined : runOf(at.len)),
    onSip: sipping ? () => push({ k: "sip" }) : null,
    seats,
    shelves,
    playing,
    forYou,
    sheets: (
      <>
        {pages}
        <Sheet open={open && !!starting.ask} onOpenChange={(v) => !v && starting.setAsk(null)} title="Watch it again?">
          <div data-again-ask className="flex flex-col gap-2.5">
            <p className="text-body leading-snug">You’ve seen all of {input.label}. A game starts again from {epOf(input, input.from, "long")}, and so do you.</p>
            {/* (The tap that asked can land here a second time.) */}
            <Btn tone="must" wide className="mt-1.5" data-again-yes onClick={() => !secondTap() && starting.ask?.()}>Watch it again</Btn>
            <Btn wide data-again-no onClick={() => starting.setAsk(null)}>Leave it</Btn>
          </div>
        </Sheet>
      </>
    ),
  };
  // Development only: the game on the page, for a check that reads it, or puts it as a tap on the block would have (scripts/dev-test/start-page.js).
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    const put = (g: Partial<Setting["g"]>) => x && setX({ ...x, g: { ...changed(boardOf(o), x.g, { spec: g.spec ?? x.g.spec, run: g.run ?? x.g.run, offered: x.g.offered }), ...(g.bots !== undefined ? { bots: g.bots } : {}) } });
    (window as unknown as { __START_GAME__?: unknown }).__START_GAME__ =
      x && stack.length
        ? { base: x.base.id, spec: x.g.spec, run: x.g.run, bots: x.g.bots, page: stack.at(-1)!.k, put: (spec: Spec) => put({ spec }), pace: (pace: Setting["g"]["run"]["pace"]) => put({ run: { ...x.g.run, pace } }), beside: (n: number) => put({ bots: n ? { n, level: "normal" } : null }) }
        : { page: "wall" };
  }, [x, stack, o]);

  const season = (k: WallKind, y: Omit<SeasonAsk, "kind" | "name" | "line" | "often" | "bots">) => push({ k: "season", ask: { kind: k.id, name: k.name, line: k.line, often: k.often, bots: k.bots, ...y } });
  return sport ? (
    <SportWall
      {...wall}
      gm={gm}
      input={input}
      sport={sport}
      bases={bases}
      marks={marks}
      games={games}
      game={game}
      onGame={setMatchId}
      own={canAsk(input)}
      onKind={(b, spec) => ((own) => (own ? (onOpenChange(false), own()) : openBase(b, { spec, span: spec?.span ? spanOf(spec) : undefined })))(start.instead?.[b.id])}
      onMeetings={(k, m) => season(k, { base: "sp-pickem-team", add: { league: sport.league, team: m.team, whole: "meetings", against: m.against }, door: "season" })}
      onTeamGame={(k) => homeSide && season(k, { base: k.id, add: { league: sport.league, team: homeSide.id, games: [game!.id!] }, door: null })}
      onDraft={(k: WallKind, d: Draft) => push({ k: "match", game: game as MatchGame & { id: string }, of: { kind: k.id, name: k.name, line: k.line, often: k.often, d } })}
      onTeamSeason={(k, t) => season(k, { base: "sp-pickem-team", add: { league: sport.league, team: t.id, whole: "season" }, door: "season" })}
    />
  ) : (
    <ShowWall {...wall} gm={gm} input={input} pg={pg} bases={bases} o={o} show={here} stats={stats} again={rewatch} few={start.length === "few"} own={canAsk(input)} verdicts={verdicts} not={cant} onKind={(id, len) => ((b) => b && openBase(b, { span: runOf(len) }))(bases.find((y) => y.id === id))} />
  );
}
