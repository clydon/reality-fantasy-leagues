"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { OffWhy } from "@/lib/sports/call-fair";
import { promptFrom, type AskedFor } from "@/lib/sports/ask-couch";
import { IN_TIME_MS, inOrder } from "@/lib/sports/ask-line";
import { asksIn, dueAt, nextAsk, paceWords, questionsOf, theirTurn, wants, type AskItem } from "@/lib/sports/ask-pace";
import { addChip, chipsOf, handOf, isDouble, ledgerOf, mostOf, stakeIn, sumOf, type Bet, type Hand, type PointCall } from "@/lib/sports/call-points";
import { heldTo, offIn, shutsAt, type MidAsk } from "@/lib/sports/mid-judge";
import { callAtBreak, opened, saysOdds, type CallPrompt, type PromptKind } from "@/lib/sports/call-prompt";
import { chipOf, countOf, standingOf, viewOf, viewable, type CallView, type NightCall, type Standing } from "@/lib/sports/call-view";
import { playMoment } from "@/lib/sports/clock";
import { soonestOf } from "@/lib/sports/riding";
import { changed } from "../../../../rooms/src/protocol";
import type { LiveGame } from "@/lib/sports/live";
import type { MidCall } from "@/lib/server/sports/midgame";
import * as MG from "@/lib/sports/make-game";
import type { PickMatchup } from "@/lib/sports/pick-matchup";
import { cameLate, winBack } from "@/lib/late-words";
import type { Refused } from "@/lib/outbox";
import { steady } from "@/lib/steady";
import { answersApi, midWaiting, useAfterReveal, useAnswerMidgame, useMidAsk, useMidCalls, useWatching } from "../../data";
import { answerAlone, useAloneCalls } from "../alone";
import { orWaiting, outbox, takenOut, useOutbox } from "../../outbox";
import { toast } from "../../ui/toast";
import { readSeen, seenKey, soFar, tapAt, useAskMoment, usePromptInput, writeSeen } from "../call-ask";
import { rightOf, type useGameCalls } from "../call-card";
import type { Side } from "../live-strip";
import { makeOpen, subscribeMake } from "../make-open";
import type { Answer } from "../watch-yours";
import { ASK_FAILED, askSaid, WHY } from "./asking";
import { byHere, useAskView } from "./asks";
import { headshotOf, type Said } from "./parts";
import { keepUp, stillUp } from "./still-up";
import { known, nowKnown, nowOffered, offeredFewer, setOften, useOften, usePointsSwitch } from "./switches";
import { useWriting } from "./writing";

// The calls that come up by themselves while you watch, and a person's call beside them: which one's up, for how long, your answer on
// its way, and how each stands at your moment (the user, 2026-12-21; docs/design-round/midgame-calls.md). What and when is
// ask-pace.ts's, from the plays up to your moment, so live or behind it's the same one at the same play; what's drawn is midgame.tsx's.
//
// It comes 8 seconds after the play that made the break, one thing at a time: a call that's just settled first, then a person's call,
// then the app's. It never comes while you're typing, making a game or in Reddit's panel, nor a person's while the top's open on the cards, where it
// has its own. Left alone it goes after a minute (the user, 2026-12-27: "We need some extra time to answer"), at
// once when a play settles it or plainly changes it, and nothing says so after. An answer that turns out to have come after that snap comes back, and one
// that makes no sense any more is called off and says why (call-fair.ts: the same rule a party's room has). One of the app's is yours to change for its whole minute
// (the user, 2026-12-31: "The window should close when it's set to"), a chip more or a chip less: it's sent a moment after you stop, everyone's answers show, and it's sent again if you change it. A
// person's call is yours for three seconds. Nobody's told anything anywhere else.
//
// With the couch's switch off (`just`: src/new/just-me.ts) the same calls come, answered beside the two computer players, and none of it leaves the phone.
//
// People ask each other for one too (docs/design-round/football-questions-spec.md, section 4; asking.tsx, asks.ts): where somebody's waiting, and the break's is one of ours that gives its place up, it's theirs,
// worked out on each phone from the same line, and the first to get there says so to the server. So the read's asked again as each break comes, before anything's put up: what the couch has had there, and who
// was waiting, are only ever told to whoever's got to it.
//
// Points (docs/design-round/calls-points.md; call-points.ts has the rules): a tap puts the middle chip of your 200 on it, each chip after that goes on top and a tap on them takes one back, and
// every bank is worked out from the answers as they stand at your moment. Turned off, a call is answered for the count of right ones.

export const UP_MS = 60_000;
/** Yours, this long after your last touch: then it's sent, and the others' come down. A person's call is done with then. */
const MINE_MS = 3_000;
/** And never longer than this after the first of several, however many chips there are to put down: one tapped before the snap has to have been sent to count. */
const WAIT_MS = 5_000;
/** The others' come down on it, and any that come in while it's up. */
const SAID_MS = 4_200;
const RESULT_MS = 4_600;
const PUT_MS = 4_000;
/** Whether you'd like fewer, asked once a game as you let one go by; and that you've got them. */
const FEWER_MS = 8_000;
/** Before it starts, this long: the night's first is asked three minutes before it does. */
const SOON_MS = 10 * 60_000;
const TALLY_MS = 10_000;
/** The plate going back, before what's next. */
const GONE_MS = 440;
/** A result older than this at your moment was missed, not news. */
const NEWS_MS = 90_000;
/** One that's called off is told when it's known, which can be a while after the play that did it. */
const OFF_NEWS_MS = 6 * 60_000;
/** Further on than this all at once, and it's another moment of the game you've gone to. */
const JUMP_MS = 20_000;
/** A break's question waits this long at the most to hear what the couch has there. */
const FRESH_MS = 2_500;
/** A play's drawn on the field before a call says what it did: this long after it, and never while the score's held for the ball. */
const DRAWN_MS = 5_000;
/** A win's chips go up to your bank and it has them as they land (midgame.tsx Won says when, `land`); by now whatever happened to them. */
const LAND_MS = 3_000;
/** Under this much chat (a small phone, the split drawn down) the plate would be most of it: the shelf's open row asks instead. */
const SHORT_PX = 280;
/** A question with two answers is less of it: its card comes up over any chat it fits in. */
const TWO_PX = 240;

/** A call as the plate, the row and the chip have it: the app's (`play`, its break) or a person's (`game`, its own). */
export interface MidItem {
  key: string;
  at: number;
  make: MG.MakeAsk | null;
  text: string;
  view: CallView;
  odds: Record<string, number> | null;
  by: { id: string; name: string } | null;
  /** One of the app's that somebody asked for: whose it is, as you're told, and what it was asked for as. */
  asked?: (AskedFor & { swapped?: true }) | null;
  want?: string;
  play: string | null;
  game: { leagueId: string; seasonId: string; episode: number | null; playing: boolean; /** Who's in it: all that's known of it before you are. */ faces: { userId: string; name: string }[] } | null;
}

/** One you may have answered, as it stands at your moment. */
export interface MidStand {
  item: MidItem;
  /** Nobody can answer it any more, at your moment. */
  shut: boolean;
  mine: string | null;
  /** Everybody's that count: one that came after the snap isn't in it. */
  said: Said;
  s: Standing & { why?: OffWhy; who?: string };
  /** Yours came after the ball had been snapped on it, and it's back with you: what was on it. */
  late?: { bet: number | null };
  /** What you put on it as it counts, and what it wins or won; null without points. */
  bet: Bet | null;
  /** Your answer's still to send: there was no signal. */
  unsent?: boolean;
}

export type Phase = "ask" | "mine" | "sending" | /** Kept till there's a signal. */ "kept" | "said" | "result" | "fewer" | "fewest" | "tally";
export interface Up {
  item: MidItem | null;
  phase: Phase;
  mine: string | null;
  /** What you put on it, once you've tapped: 0 for the count alone, null where it carries no points. */
  bet: number | null;
  /** In your games' row, where the chat's too short for the plate, or where you opened it there (`stays`: till its window opens). */
  row: boolean;
  stays: boolean;
  leaving: boolean;
  /** When its time's up (this phone's clock): later by as long as there's been a finger on it. */
  until: number;
  /** One of the app's, answered: on its way, in, or kept till there's a signal. Yours to change still. */
  sent?: "going" | "in" | "kept";
}

const NONE: Standing = { answer: null, at: null, now: null, both: null };

export type Midgame = ReturnType<typeof useMidgame>;

export function useMidgame(o: {
  league: string;
  event: string;
  game: LiveGame | null;
  sides: Side[];
  /** Yours; Infinity live, -Infinity before you've chosen how you're watching. */
  moment: number;
  /** How far live had told you before you put your clock behind (place.ts; 0: it hadn't): a call that had closed by then stays closed. */
  seen: number;
  now: number;
  over: boolean;
  /** A scoring play's being drawn: the header holds the score till the ball lands, and so do the calls. */
  drawing: boolean;
  /** Setting where you are, or held while you say. */
  paused: boolean;
  /** The top's open on your games' cards: a person's call is answered on its own there, never in two places. */
  cards: boolean;
  couchId: string | null;
  /** Just you on it: there's no couch to answer with, and none's told (alone.ts). */
  just: boolean;
  meId: string | null;
  matchup: PickMatchup | null;
  /** The calls people made on this game. */
  made: ReturnType<typeof useGameCalls>;
}) {
  const { league, event, game, sides, moment, seen: toldTo, over, drawing, paused, couchId, just, meId, made } = o;
  const live = moment === Infinity;
  const often = useOften();
  const asks = often !== "none";
  const [counts, togglePoints] = usePointsSwitch();
  /** Whether calls come up here at all: football, on a couch (a call is answered with one), or by yourself since you chose to be. */
  const here = (!!couchId || just) && asksIn(league);
  const starts = game?.startsAt ?? null;
  const soon = live && !!game && game.status === "pre" && starts != null && starts - Math.max(o.now, 0) < SOON_MS;
  const on = here && !!game && (game.status !== "pre" || soon) && moment !== -Infinity && sides.length === 2;
  // (Nothing else ticks before it starts.)
  const [, wake] = useState(0);
  useEffect(() => {
    if (!here || !live || game?.status !== "pre" || starts == null || soon) return;
    const wait = starts - SOON_MS - Date.now();
    if (wait > 24 * 3_600_000) return;
    const t = window.setTimeout(() => wake((n) => n + 1), Math.max(1_000, wait + 500));
    return () => window.clearTimeout(t);
  }, [here, live, game?.status, starts, soon]);
  /** Whether there are points on them: only where the answers say how likely they are, and you haven't turned them off. */
  const points = on && counts && saysOdds(league);

  const plays = (game?.plays ?? []).filter((p) => !p.final && (playMoment(p) ?? (live ? -Infinity : Infinity)) <= moment);
  const last = plays[plays.length - 1];
  // The plays grow in place, and any of them can be put right: what's worked out from them moves with the last one, and with what they all say.
  const at0 = `${plays.length}:${last?.id}:${last?.text?.length}:${Object.values(last?.score ?? {}).join("-")}:${plays.reduce((n, p) => n + p.text.length, 0)}`;

  const [up, setUp] = useState<Up | null>(null);
  const [held, setHeld] = useState(false);
  const heldAt = useRef<number | null>(null);
  const [panel, setPanel] = useState(false);
  /** What there is to ask is open: one that's up stays up behind it, and nothing comes up under it. */
  const [aside, setAside] = useState(false);
  const [chat, setChat] = useState(Infinity);
  const typing = useWriting();
  const making = !!useSyncExternalStore(subscribeMake, makeOpen, makeOpen).t;

  // ---- what there is ----
  const atRef = useRef<number | null>(null);
  useEffect(() => {
    // (Nowhere in it yet is before all of it, never live.)
    atRef.current = live ? null : Math.max(1, moment);
  });
  const asking = up?.phase === "ask" || up?.phase === "mine";
  const read = useMidCalls(couchId, league, event, { at: () => atRef.current, every: over ? false : up?.phase === "said" ? 2_000 : asking || aside ? 5_000 : 25_000, on });
  const { waiting: unsent } = useOutbox();
  const alones = useAloneCalls(league, event, meId ?? "you");
  const mids = useMemo((): (MidCall & { unsent?: boolean })[] | undefined => (just ? alones : withUnsent(read.data?.calls, midWaiting(unsent, couchId, event), league, meId)), [just, alones, read.data, unsent, couchId, event, league, meId]);
  const { refetch } = read;
  // All that's read is up to where you were: gone to another moment of it, it's read again there.
  const wasAt = useRef(moment);
  useEffect(() => {
    const was = wasAt.current;
    wasAt.current = moment;
    if (on && was !== moment && !(moment > was && moment - was < JUMP_MS)) void refetch();
  }, [on, moment, refetch]);
  // Who's waiting on what is as it stands when you look.
  useEffect(() => {
    if (aside) void refetch();
  }, [aside, refetch]);
  /** Those of them that somebody asked for, as the picker has them: what's asked after goes by what was. */
  const theirs = useMemo(() => (mids ?? []).filter((c) => c.by && (live || c.at <= moment)), [mids, live, moment]);
  const theirsSig = theirs.map((c) => `${c.play}${c.make.part?.asks?.kind}`).join();
  // The last read at the final, so every phone counts the same calls: a minute's worth of them could still be hidden from you in the one before.
  useEffect(() => {
    if (on && over && couchId) void refetch();
  }, [on, over, couchId, refetch]);
  const ours = usePromptInput({ league, game, plays, sides, matchup: o.matchup, calls: made.calls });
  // eslint-disable-next-line react-hooks/exhaustive-deps -- by which they are: the rest of them move with every answer
  const input = useMemo(() => (theirs.length ? { ...ours, theirs: theirs.map(promptFrom) } : ours), [ours, theirsSig]);
  /** The game as live had told it by then. (Opened again, a page knows how far that was before it has the plays.) */
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the plays grow in place
  const toldPlays = useMemo(() => (toldTo && !live ? (game?.plays ?? []).filter((p) => !p.final && (playMoment(p) ?? Infinity) <= toldTo) : []), [toldTo, live, game, game?.plays.length]);
  const all = useMemo(() => (on && !over ? questionsOf(input) : []), [on, over, input]);

  // ---- the clock it all runs on: a tick a second while the game does ----
  const [tick, setTick] = useState(() => Date.now());
  const [tallied, setTallied] = useState(false);
  const ticking = on && (!over || !!up || (!tallied && !!(mids?.length || made.calls.length)));
  useEffect(() => {
    if (!ticking) return;
    const t = window.setInterval(() => setTick(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [ticking]);
  const askAt = useAskMoment(game, last, moment, Math.max(o.now, tick));
  /** The last whose time has come. */
  const newest = all.findLast((x) => x.at <= askAt) ?? null;
  // How the calls stand, from the plays you've seen drawn: a result never comes before the play that made it.
  const until = Math.min(askAt - DRAWN_MS, drawing && last ? (playMoment(last) ?? Infinity) - 1 : Infinity);
  const drawn = plays.filter((p) => (playMoment(p) ?? -Infinity) <= until).length;

  /** The end has been seen too: every call that goes to it is settled. */
  const done = over && drawn === plays.length;

  const people = game?.people;
  /** Behind live, your moment to the 5 seconds: a call made ahead of you comes into it. */
  const step = Number.isFinite(moment) ? Math.floor(moment / 5000) : moment;
  const list = useMemo<Omit<MidStand, "bet">[]>(() => {
    if (!game || moment === -Infinity || !sides.length) return [];
    const at = live ? Infinity : moment;
    const stand = (make: MG.MakeAsk | null) => (make ? standingOf(make, plays.slice(0, drawn), done) : NONE);
    const app = (mids ?? []).filter((c) => c.at <= at).map((c) => {
      const [shuts, off] = [shutsAt(c, plays, league), offIn(c, plays, input, league)];
      const all = c.answers ?? [];
      // (Changed after the snap, it's what it was before.)
      const said = all.flatMap((a) => heldTo(c, a, shuts, league) ?? []);
      const mine = all.find((a) => a.you);
      const stood = said.find((a) => a.you);
      const s: MidStand["s"] = off ? { ...NONE, answer: "off", at: off.at, why: off.why, ...(off.who && { who: off.who }) } : stand(c.make);
      return { item: { ...itemOf(c.play, c.at, c.make, c.text), asked: c.by ?? null }, shut: shuts != null || !!off || shutsAt(c, toldPlays, league) != null, mine: stood?.answer ?? c.mine, said, s, unsent: c.unsent, ...(mine && !stood && { late: { bet: mine.bet } }) };
    });
    const theirs = made.calls.flatMap((g) => {
      const c = g.call!;
      if (c.at > at || !g.seasonId) return [];
      const v = made.viewOf(g.leagueId);
      const kept = unsent.findLast((e) => e.slot === `call:${g.leagueId}`);
      const make = viewable(c.make) ? c.make : null;
      const item: MidItem = {
        key: `p:${g.leagueId}`,
        at: c.at,
        make,
        text: c.text,
        view: make ? viewOf(make, c.at, plays, sides, people, league) : plainView(c.text, sides),
        odds: null,
        by: { id: c.byId ?? c.by, name: c.by },
        play: null,
        game: { leagueId: g.leagueId, seasonId: g.seasonId, episode: g.span?.from ?? g.start ?? null, playing: !!g.you?.playing, faces: g.faces },
      };
      const said = (v?.people ?? []).flatMap((p) => (typeof p.answer === "string" ? [{ who: p.userId ?? p.name, name: p.name, userId: p.userId, you: p.you, bot: !p.userId, answer: p.answer, ...(p.late ? { late: true as const } : {}) }] : []));
      let s = stand(make);
      // One of the older kinds is the server's to say: known once your moment's past the play that settled it.
      if (!make && v?.verdict && (v.verdict.state === "off" || rightOf(v)) && (at === Infinity || (typeof v.settledAt === "number" && v.settledAt <= at))) s = { ...NONE, answer: v.verdict.state === "off" ? "off" : (rightOf(v)![0] ?? "off"), at: v.settledAt ?? null };
      return [{ item, shut: make ? opened(plays, make.part) || opened(toldPlays, make.part) : (made.stateOf(g.leagueId) ?? "open") !== "open", mine: kept ? (kept.note.value as string) : typeof v?.mine === "string" ? v.mine : null, said, s, unsent: !!kept }];
    });
    return [...app, ...theirs].sort((a, b) => a.item.at - b.item.at);
    function itemOf(play: string, t: number, make: MG.MakeAsk, text: string): MidItem {
      return { key: `a:${play}`, at: t, make, text, view: viewOf(make, t, plays, sides, people, league), odds: make.odds ?? null, by: null, play, game: null };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the plays and the people grow in place, and move with the last play (`at0`)
  }, [game, step, mids, made, at0, drawn, over, live, league, sides.length, toldPlays, unsent]);

  /** Your points at your moment, from your answers. */
  const { ledger, stands } = useMemo(() => {
    const apps = list.filter((x) => x.item.play);
    const mine = ledgerOf(apps.map(pointOf), meId ?? "");
    return { ledger: mine, stands: list.map((x): MidStand => ({ ...x, bet: mine.bets.get(apps.indexOf(x)) ?? null })) };
  }, [list, meId]);

  // The break's call still to answer: the couch's own where it's had one there, so everyone at it is asked the one thing. (Never one that's been called off.)
  const dead = new Set(list.filter((x) => x.item.play && x.s.why).map((x) => x.item.play));
  const had = newest ? callAtBreak(newest, (mids ?? []).filter((c) => !dead.has(c.play) || c.play === newest.id)) : null;
  // Else whoever's first in the line as the break came, where it's one that gives its place up to them; else ours. Once it's up, it's that: somebody who leaves then doesn't take it with them.
  const line = just ? undefined : read.data?.asks?.line;
  const lineSig = line?.map((w) => `${w.id}${w.turns.join()}${w.n}`).join();
  const [took, setTook] = useState<{ id: string; q: CallPrompt; want: string; by: NonNullable<MidItem["asked"]> } | null>(null);
  const turn = useMemo(() => {
    if (!newest || had || !line?.length) return null;
    const own = theirTurn(input, newest, inOrder(line, newest.at + IN_TIME_MS), all);
    const w = own && line.find((x) => x.id === own.want);
    return own && w ? { id: newest.id, q: own.q, want: own.want, by: { n: w.n, you: w.you, who: w.who, some: w.some, ...((w.kind !== own.q.kind || (w.man && w.man !== own.q.people[0])) && { swapped: true as const }) } } : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- as above
  }, [newest?.id, had?.id, lineSig, at0, all]);
  const own = had || !newest ? null : took?.id === newest.id ? took : turn;
  /** What's asked there, whoever's it is. */
  const there = !newest ? null : had ? { play: had.play, at: had.at, make: had.make, text: had.text, kind: promptFrom(had).kind as PromptKind, asked: had.by ?? null } : { play: own?.q.id ?? newest.id, at: own?.q.at ?? newest.at, make: own?.q.make ?? newest.make, text: own?.q.text ?? newest.text, kind: own?.q.kind ?? newest.kind, asked: own?.by ?? null };
  // While nothing's been played that settles it: and only one you'd be asked (the big ones, if that's what you've said; yours, whatever you have).
  const open = there && (there.asked?.you || wants(often, { kind: had && !had.by ? newest!.kind : there.kind })) && shutsAt(there, plays, league) == null && shutsAt(there, toldPlays, league) == null ? newest : null;
  const q = useMemo<MidItem | null>(() => {
    if (!open || !there) return null;
    return { key: `a:${there.play}`, at: there.at, make: there.make, text: there.text, view: viewOf(there.make, open.at, plays, sides, people, league), odds: there.make.odds ?? null, by: null, asked: there.asked, ...(own && { want: own.want }), play: there.play, game: null };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- as above
  }, [open, had?.id, own, at0]);
  const waiting = !!open && !had?.mine;

  const due: CallPrompt | null = waiting && dueAt(all, askAt)?.id === open.id ? open : null;
  // What the couch has had at this break, and who was waiting for it, as of now: nothing's put up till that's in, or it's been long enough.
  const [fresh, setFresh] = useState<string | null>(null);
  const dueId = due?.id ?? null;
  /** A sport nobody asks in yet has nobody's to hear of: its breaks are short, and ours goes straight up. */
  const noAsks = !!read.data && !read.data.asks;
  useEffect(() => {
    if (!dueId || just || noAsks) return;
    let on = true;
    const go = () => on && setFresh(dueId);
    const t = window.setTimeout(go, FRESH_MS);
    void refetch().then(go, go);
    return () => {
      on = false;
      window.clearTimeout(t);
    };
  }, [dueId, just, noAsks, refetch]);
  const ready = just || noAsks || fresh === dueId;

  // ---- what people ask for ----
  const sayAsk = useMidAsk(couchId, league, event);
  const asking1 = useAskView({ asks: just ? undefined : read.data?.asks, input, at0, on: on && !over, dark: read.isError || read.fetchStatus === "paused", meId });
  const askOne = async (x: AskItem | null) => {
    try {
      const r = await sayAsk(x ? { ask: { kind: x.kind, ...(x.man && { man: x.man }) } } : { unask: true }, live || !Number.isFinite(moment) ? null : moment);
      const [yours, all] = [r.asks?.yours, inOrder(r.asks?.line ?? [])];
      toast.quiet(askSaid(x && yours ? { ahead: all.slice(0, Math.max(0, all.findIndex((w) => w.id === yours.id))).map((w) => byHere(w, meId)), later: r.asks?.later } : null));
    } catch (e) {
      const { status, message } = e as Error & { status?: number };
      toast.quiet(!status ? WHY.dark : status === 409 ? message : ASK_FAILED);
    }
  };

  // A person's call just made that you're not in: three minutes, as the sheet's Calls row has it.
  const [away, setAway] = useState<ReadonlySet<string>>(new Set());
  const person = o.cards ? null : ([...list].reverse().find((x) => x.item.by && x.item.by.id !== meId && !x.item.game!.playing && askAt - x.item.at < 3 * 60_000 && !away.has(x.item.key) && !x.shut) ?? null);

  // What's settled and not told yet: only as it happens.
  const toldKey = `${seenKey(league, event)}:told`;
  const [told, setTold] = useState<ReadonlySet<string>>(() => readTold(toldKey));
  const untold = stands.filter((x) => x.mine && !x.late && x.item.make && x.s.answer && x.s.at != null && askAt - x.s.at < (x.s.why ? OFF_NEWS_MS : NEWS_MS) && !told.has(x.item.key));
  const news = untold[0] ?? null;
  const tell = (key: string) => {
    const next = new Set([...told, key]);
    setTold(next);
    writeTold(toldKey, next);
  };

  // ---- one at a time ----
  const gone = useRef<number | undefined>(undefined);
  const leave = useCallback(() => {
    setUp((x) => (x && !x.leaving ? { ...x, leaving: true } : x));
    window.clearTimeout(gone.current);
    gone.current = window.setTimeout(() => setUp(null), GONE_MS);
  }, [setUp]);
  useEffect(() => () => window.clearTimeout(gone.current), []);
  const short = chat < SHORT_PX;
  const quiet = typing || making || panel || paused;
  const count = countOf(list.map((x) => nightOf(x)));
  /** What's in your hand for the one that's up, or down on your answer to it, in the order it went. */
  const [hand, setHand] = useState<Hand | null>(null);
  /** Answered, and put out of the way by you writing something: back after, while there's time to change it. */
  const [back, setBack] = useState<Up | null>(null);
  // Your bank as it's shown: what the graphic hasn't said yet isn't in it, nor a win still on its way up to it.
  const [landing, setLanding] = useState(0);
  const lands = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(lands.current), []);
  const land = useCallback(() => setLanding(0), [setLanding]);
  const bank = ledger.bank - landing - untold.reduce((n, x) => n + netOf(x.bet), 0);
  const raise = (x: Omit<Up, "leaving" | "stays" | "row" | "bet" | "until"> & Partial<Pick<Up, "row" | "stays" | "bet" | "until">>) => {
    window.clearTimeout(gone.current);
    const short = chat < (x.phase === "ask" && x.item?.view.answers.length === 2 ? TWO_PX : SHORT_PX);
    setHeld(false);
    heldAt.current = null;
    setUp({ bet: null, row: short && !!document.querySelector("[data-shelf-panel][data-open] [data-wa-row]"), stays: false, leaving: false, until: Date.now() + UP_MS, ...x });
  };

  /** Asked on this phone already, by its break's time: only then is it one let go by. */
  const [asked, setAsked] = useState<number[]>(() => readSeen(seenKey(league, event)).map((x) => x.at));
  /** Those of them that were called off while they were up. */
  const [offs, setOffs] = useState<ReadonlySet<number>>(() => new Set(readSeen(seenKey(league, event)).flatMap((x) => (x.off ? [x.at] : []))));
  const [begun, setBegun] = useState(false);
  if (on && !over && !begun) setBegun(true);
  const newsKey = news?.item.key ?? null;
  const personKey = person?.item.key ?? null;
  const dueKey = due ? (q?.key ?? null) : null;
  const phaseNow = up && !up.leaving ? up.phase : null;
  const upKey = up ? `${up.phase}:${up.item?.key}` : null;
  /* eslint-disable react-hooks/set-state-in-effect -- what's been asked and told is the phone's own store, written as each comes up */
  useEffect(() => {
    if (!on || quiet || document.visibilityState !== "visible") return;
    if (!up) {
      if (aside) return;
      if (news) {
        tell(news.item.key);
        if (points && netOf(news.bet)) {
          setLanding(netOf(news.bet));
          window.clearTimeout(lands.current);
          lands.current = window.setTimeout(() => setLanding(0), LAND_MS);
        }
        return raise({ item: news.item, phase: "result", mine: news.mine });
      }
      if (person) return raise({ item: person.item, phase: "ask", mine: null });
      if (back) {
        setBack(null);
        if (back.until - Date.now() > 2_000 && back.item?.make && shutsAt({ play: back.item.play!, at: back.item.at, make: back.item.make }, plays, league) == null) return raise({ ...back, sent: back.sent ?? (stands.some((x) => x.item.key === back.item!.key && x.mine) ? "in" : undefined) });
      }
      if (due && q && ready) {
        const key = seenKey(league, event);
        const seen = readSeen(key);
        if (seen.some((x) => Math.abs(x.at - due.at) < 4 * 60_000 && !x.off && !dead.has(x.id))) return;
        writeSeen(key, [...seen, { id: due.id, at: due.at, text: due.text }]);
        setAsked((x) => [...x, due.at]);
        // Somebody's, and this is the first phone to get to it: it's the break's from here on, whether anybody answers it or not.
        if (own) {
          setTook(own);
          void sayAsk({ come: { play: own.q.id, at: own.q.at, make: own.q.make, want: own.want } }, live || !Number.isFinite(moment) ? null : moment).catch(() => {});
        }
        return raise({ item: q, phase: "ask", mine: null });
      }
      if (done && begun && !tallied && count.rows.length) {
        setTallied(true);
        return raise({ item: null, phase: "tally", mine: null, row: false });
      }
      return;
    }
    // A person's call puts the app's away at once: it waits in Calls.
    if (person && up.phase === "ask" && !up.item?.by && !up.leaving) leave();
  }, [on, quiet, aside, upKey, newsKey, personKey, dueKey, ready, done, count.rows.length > 0]); // eslint-disable-line react-hooks/exhaustive-deps -- as each comes due, never on every tick
  const onCard = o.cards && !!up?.item?.by;

  // Up when this page was last here: back as it was, answered or not, with what's left of its time (still-up.ts). One that's put away, or whose time goes, waits in Calls.
  const upKept = `${seenKey(league, event)}:up`;
  const inHand = !!up && !up.leaving && (up.phase === "ask" || up.phase === "mine");
  useEffect(() => {
    if (up?.item?.play) keepUp(upKept, inHand ? { play: up.item.play, until: up.until } : null);
  }, [upKept, up?.item?.play, inHand, up?.until]);
  const read1 = just || !!mids;
  useEffect(() => {
    if (!on || quiet || aside || up || !read1 || news || person || back || document.visibilityState !== "visible") return;
    const was = stillUp(upKept);
    if (!was) return;
    if (due && q?.play === was.play) return raise({ item: q, phase: "ask", mine: null, until: was.until });
    const w = stands.find((x) => x.item.play === was.play && x.mine && !x.shut);
    if (w) raise({ item: w.item, phase: "mine", mine: w.mine, bet: w.bet?.bet ?? null, until: was.until, sent: w.unsent ? "kept" : "in" });
  }, [on, quiet, aside, read1, upKey, newsKey, personKey, dueKey]); // eslint-disable-line react-hooks/exhaustive-deps -- as the page has what it needs, never on every tick

  // Gone the moment it can't be answered: someone scored, or its window opened. An answer still changing is sent as it was tapped.
  const upAsk: MidAsk | null = up?.item?.play && up.item.make ? { play: up.item.play, at: up.item.at, make: up.item.make } : null;
  const upOff = upAsk && (up!.phase === "ask" || up!.phase === "mine") ? offIn(upAsk, plays, input, league) : null;
  const answerable = !up?.item ? true : upAsk ? !over && !upOff && shutsAt(upAsk, plays, league) == null : list.some((x) => x.item.key === up.item!.key && !x.shut);
  const tapped = useRef<{ item: MidItem; value: string; moment: number; /** When it was tapped, as the snap's told by: live, the wall's clock. */ wall: number; bet: number | null; /** When the thumb came down on it (the steady clock); and on the first of those not sent yet. */ at: number; first: number; /** An answer of yours is in already. */ had: boolean } | null>(null);
  const write = useAnswerMidgame(couchId, league, event);
  const watching = useWatching(on ? couchId : null, league).data?.watching;
  const after = useAfterReveal();
  const alone = !!watching && !watching.some((w) => w.game === event && w.userId !== meId);
  /** What somebody has left to bet, but for one call's own. */
  const leftOf = (play: string) => (who: string) => ledgerOf(list.filter((x) => x.item.play && x.item.play !== play).map(pointOf), who).left;
  const lefts = useRef(leftOf);
  useEffect(() => {
    lefts.current = leftOf;
  });
  const send = useCallback(async () => {
    const t = tapped.current;
    if (!t || !(couchId || just)) return;
    tapped.current = null;
    const g = t.item.game;
    /** One of the app's stays up, yours to change, whatever becomes of this. */
    const sent = (to: Up["sent"]) => setUp((x) => (x?.item?.key === t.item.key && x.phase !== "ask" ? { ...x, sent: to } : x));
    // By yourself it's in as it's set: there's nobody to send it to.
    if (just) {
      if (!t.item.play) return leave();
      answerAlone(league, event, meId ?? "you", { play: t.item.play, at: t.item.at, make: t.item.make!, answer: t.value, bet: t.bet, t: t.wall, answers: t.item.view.answers.map((a) => a.value), left: lefts.current(t.item.play) });
      nowKnown();
      return sent("in");
    }
    if (t.item.play) sent("going");
    else setUp((x) => (x?.phase === "mine" ? { ...x, phase: "sending" } : x));
    const ago = steady() - t.at;
    const going = t.item.play
      ? write({ play: t.item.play, at: t.item.at, make: t.item.make!, answer: t.value, bet: t.bet, moment: t.moment, alone, live, ...(t.item.want && { want: t.item.want }) }, { ago, had: t.had })
      : answersApi.call(couchId!, g!.seasonId, g!.leagueId, g!.episode, { call: t.value }, live ? undefined : t.moment, !g!.playing, { event, ago });
    if (document.visibilityState !== "visible") outbox.leaving();
    let waited = false;
    const refused = (e: unknown) => {
      if (takenOut(e)) return;
      toast.quiet(winBack((e as Error).message, waited, t.bet, (e as Refused).stands));
      void read.refetch();
    };
    const read2 = async () => {
      if (!g) return;
      await made.refetch();
      void after();
    };
    try {
      const got = await orWaiting<{ answers?: MidCall["answers"] } | undefined>(going);
      nowKnown();
      // No signal: it's on this phone, it goes by itself, and it's said once here and then where the call waits.
      if (got === "waiting") {
        waited = true;
        going.done.then(async () => (await read2(), t.item.play && !tapped.current && sent("in")), refused);
        if (t.item.play) sent("kept");
        else setUp((x) => (x?.phase === "sending" ? { ...x, phase: "kept" } : x));
        return;
      }
      await read2();
      if (!t.item.play) return setUp((x) => (x?.phase === "sending" ? { ...x, phase: "said", bet: t.bet } : x));
      // (Less than was put down, where they hadn't that much left: another phone of theirs has been at it.)
      const bet = got.body?.answers?.find((a) => a.you)?.bet ?? null;
      setUp((x) => (x?.item?.key !== t.item.key || x.phase === "ask" ? x : { ...x, sent: "in", ...(!tapped.current && { bet }) }));
    } catch (e) {
      refused(e);
      // Asked of the couch a little differently, a moment before: theirs is what's asked now, and there's still time.
      if (t.item.play && /asked it a little differently/.test((e as Error).message)) return setUp((x) => (x?.phase === "mine" ? { ...x, phase: "ask", mine: null, bet: null, sent: undefined } : x));
      leave();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the reads' own functions hold still
  }, [couchId, just, league, event, meId, write, alone, live, leave]);
  /** Its time's up, or it's been settled: what's yours stands, and it's on its way to your calls. */
  const shut = useCallback(() => setUp((x) => (x?.phase === "mine" ? { ...x, phase: x.sent === "kept" ? "kept" : "said" } : x)), [setUp]);
  const sendRef = useRef(send);
  useEffect(() => {
    sendRef.current = send;
  });
  // Somebody's writing, or something's open over the chat: whatever's asking goes, and waits in Calls. A person's goes too as its card opens at the top.
  useEffect(() => {
    if ((quiet || onCard) && phaseNow === "ask") leave();
    // One that's answered goes as well, its answer sent, and comes back with what's left of its time.
    if (quiet && phaseNow === "mine" && up?.item?.play) {
      void sendRef.current();
      setBack(up);
      leave();
    }
  }, [quiet, onCard, phaseNow, leave]); // eslint-disable-line react-hooks/exhaustive-deps -- as they begin to
  useEffect(() => {
    if (!up || up.leaving || answerable) return;
    if (upOff) {
      // Out of the way of the next break's, and said, whether you'd answered or not: nothing of it's sent.
      const key = seenKey(league, event);
      writeSeen(key, readSeen(key).map((x) => (x.id === up.item!.play ? { ...x, off: true as const } : x)));
      setOffs((x) => new Set([...x, up.item!.at]));
      tapped.current = null;
      tell(up.item!.key);
      return raise({ item: up.item, phase: "result", mine: null });
    }
    if (up.phase === "ask") leave();
    if (up.phase === "mine") {
      void sendRef.current();
      if (up.item?.play) shut();
    }
  }, [up, answerable, leave]); // eslint-disable-line react-hooks/exhaustive-deps -- as it stops being one that can be answered
  // Left with the tap still warm, or the phone put away: it counts.
  useEffect(() => {
    const go = () => void sendRef.current();
    const hid = () => document.visibilityState !== "visible" && go();
    window.addEventListener("pagehide", go);
    document.addEventListener("visibilitychange", hid);
    return () => {
      window.removeEventListener("pagehide", go);
      document.removeEventListener("visibilitychange", hid);
      go();
    };
  }, []);

  // Each one's time, held while a finger or focus is on it and it isn't answered. One of the app's that is, is yours till then; a person's, three seconds.
  const phase = up?.phase ?? null;
  const itemKey = up?.item?.key ?? null;
  const stays = !!up?.stays;
  const leaving = !!up?.leaving;
  const mine = up?.mine ?? null;
  const upBet = up?.bet ?? null;
  const upTill = up?.until ?? 0;
  const app = !!up?.item?.play;
  useEffect(() => {
    if (!phase || leaving || phase === "sending" || (phase === "ask" && (held || stays))) return;
    const ms = phase === "ask" || (phase === "mine" && app) ? Math.max(0, upTill - Date.now()) : { mine: MINE_MS, said: SAID_MS, kept: PUT_MS, result: RESULT_MS, fewer: FEWER_MS, fewest: FEWER_MS, tally: TALLY_MS }[phase];
    const t = window.setTimeout(() => {
      if (phase !== "mine") return leave();
      void sendRef.current();
      if (app) shut();
    }, ms);
    return () => window.clearTimeout(t);
  }, [phase, itemKey, app, app ? null : mine, upTill, held, stays, leaving, leave, shut]); // eslint-disable-line react-hooks/exhaustive-deps -- a person's is three seconds from the last tap
  // And one of the app's goes as soon as you've stopped for a moment.
  useEffect(() => {
    const t = tapped.current;
    if (phase !== "mine" || !app || !t) return;
    const id = window.setTimeout(() => void sendRef.current(), Math.max(0, Math.min(MINE_MS, WAIT_MS - (steady() - t.first))));
    return () => window.clearTimeout(id);
  }, [phase, app, itemKey, mine, upBet]);
  /* eslint-enable react-hooks/set-state-in-effect */

  // Someone's answered the break's while it's up: theirs is the one that's asked.
  const item = up?.phase === "ask" && q && up.item?.key === q.key ? q : (up?.item ?? null);

  // ---- what a tap does ----
  const changes = !!up && !up.leaving && (up.phase === "ask" || up.phase === "mine");
  const make = item?.play ? item.make : null;
  /** What you have left for it: whatever isn't on another. */
  const left = item?.play ? ledgerOf(list.filter((x) => x.item.play && x.item.play !== item.play).map(pointOf), meId ?? "").left : ledger.left;
  const bets = points && !!make && !!item?.odds;
  /** The chips on your answer, or in your hand till there's one. */
  const pile = bets && changes ? handOf(hand, item!.key, up.phase === "mine" ? (upBet ?? 0) : null, make) : [];
  /** What's on the one that's up, or what a tap would put there: never more than you have; null where it carries no points. */
  const onIt = up?.phase !== "ask" ? upBet : bets ? stakeIn(pile, false, left, make) : null;
  const touch = (value: string, bet: number | null) => {
    if (!item || !up || !changes) return;
    const [at, waiting] = [steady(), tapped.current];
    tapped.current = { item, value, moment: Math.round(soFar(askAt)), wall: tapAt(plays, live, askAt), bet, at, first: waiting?.first ?? at, had: !!up.sent };
    // (As long as there was a finger on it before it was tapped, it's open longer.)
    const on = up.phase === "ask" && heldAt.current != null ? Date.now() - heldAt.current : 0;
    heldAt.current = null;
    setUp({ ...up, item, phase: "mine", mine: value, bet, until: up.until + on });
  };
  /** All that's in hand goes on it, or the middle chip, and what was on the other one goes across. */
  const choose = (value: string) => {
    if (!item || !changes) return;
    const bet = onIt == null ? null : stakeIn(pile, up.phase === "mine", left, make);
    if (up.phase === "mine" && up.mine === value && up.bet === bet) return;
    if (bet != null) setHand({ key: item.key, pile: sumOf(pile) === bet ? pile : bet ? [bet] : [] });
    touch(value, bet);
  };
  const pileUp = (next: number[]) => {
    if (next.length === pile.length) return;
    setHand({ key: item!.key, pile: next });
    if (up!.phase === "mine") touch(up!.mine!, sumOf(next));
  };
  /** Another chip on it, or as much of one as there's room for; and the last one back. */
  const chip = bets && changes ? (n: number) => pileUp(addChip(pile, n, left, mostOf(make))) : null;
  const less = bets && changes ? () => pileUp(pile.slice(0, -1)) : null;
  const hold = (on: boolean) => {
    setHeld(on);
    if (on) return void (heldAt.current ??= Date.now());
    const add = heldAt.current == null ? 0 : Date.now() - heldAt.current;
    heldAt.current = null;
    if (add) setUp((x) => (x?.phase === "ask" ? { ...x, until: x.until + add } : x));
  };
  const putAway = () => {
    if (!up?.item) return leave();
    if (up.item.by) setAway(new Set([...away, up.item.key]));
    // The first of a game: whether you'd like fewer is asked in its place, once.
    if (up.item.by || up.row || often !== "all" || offeredFewer(event)) return leave();
    nowOffered(event);
    setUp({ ...up, phase: "fewer" });
  };
  /** Only the big ones from here; and not after all. */
  const askLess = () => {
    setOften("big");
    setUp((x) => (x ? { ...x, phase: "fewest" } : x));
  };
  const askAll = () => {
    setOften("all");
    leave();
  };
  /** The one let go by, opened from the Calls row, there till the next play. */
  const reopen = () => q && raise({ item: q, phase: "ask", mine: null, row: true, stays: true });

  // ---- what's shown ----
  // Called off with nobody's answer on it: the couch has no such call, and why is worked out here.
  const upDead = up?.phase === "result" && upAsk ? offIn(upAsk, plays, input, league) : null;
  const inPlate = up && !up.leaving && up.phase !== "result" ? up.item?.key : null;
  /** Yours still going, whichever's known soonest first. */
  const running = soonestOf(stands.filter((x) => x.mine && !x.late && !x.s.answer && x.item.key !== inPlate), (x) => x.item.make);
  /** The one of them that's watched. Just settled, it holds the row while it's told. */
  const watched = (up?.phase === "result" ? stands.find((x) => x.item.key === up.item?.key) : null) ?? running[0] ?? null;
  const shown = up?.item ? (stands.find((x) => x.item.key === up.item!.key) ?? null) : null;
  /** How long the one that's up has, or when the next comes, for the Calls chip: a count only of what's known. By where you are in the game, so the same live and behind. */
  const soonest = on && asks && !over && (plays.length || starts != null) ? nextAsk(league, { plays, starts, asked: [...asked.map((at) => ({ at, off: offs.has(at) || stands.some((x) => x.s.why && x.item.at === at) })), ...stands.flatMap((x) => (x.item.play ? [{ at: x.item.at, off: !!x.s.why }] : []))], quiet: made.calls.reduce<number | null>((n, g) => Math.max(n ?? -Infinity, g.call!.at), null), over }) : null;
  const wait = soonest?.at == null ? 0 : soonest.at - (live ? tick : moment);
  // (Asked for only the big ones, the next break may have nothing for you: no count to it.)
  const next = !soonest ? null : changes ? { k: "open" as const, ms: (up.phase === "ask" && (up.stays || held)) || !app ? null : Math.min(UP_MS, Math.max(0, up.until - tick)) } : wait > 0 && often === "all" ? { k: "at" as const, ms: wait } : { k: soonest.k, part: soonest.part };
  return {
    next,
    /** The switch, and whether there's one here. */
    here,
    asks,
    often,
    askLess,
    askAll,
    on,
    /** Points: whether there are any here, the switch, your bank as it's shown, what's left to bet and what's held on calls still open. */
    points,
    counts,
    togglePoints,
    priced: here && saysOdds(league),
    bank,
    left,
    riding: ledger.held,
    bet: onIt,
    /** The chips there are for the one that's up, the most on it, and yours as they went down: another on it, and the last one back. */
    chips: make ? chipsOf(make) : null,
    most: make ? mostOf(make) : 0,
    pile,
    chip,
    less,
    /** The night's first with double chips, and none of yours on it yet. */
    doubled: bets && isDouble(make) && up?.phase === "ask" && !pile.length && !list.some((x) => x.item.key !== item!.key && x.item.at < item!.at && isDouble(x.item.make)),
    /** One of a game's first two on a phone that's never answered one: what this is gets said. */
    fresh: !known() && asked.length < 3,
    meId: meId ?? "you",
    /** What people can ask each other here, and whose is next; null where they can't. One asked, or yours taken back (null), and what came of it said. */
    asking: asking1?.view ?? null,
    nextAsks: asking1?.next ?? null,
    askOne,
    /** Somebody in the game, by ESPN's number. */
    nameOf: (id: string) => people?.[id]?.name ?? null,
    up,
    item,
    held,
    hold,
    setPanel,
    setAside,
    setChat,
    chat,
    short,
    /** How much of the chat the card that's over it takes; none, or one in the row: 0. */
    takes: !up || up.row || up.leaving ? 0 : up.item?.view.answers.length === 2 ? TWO_PX : SHORT_PX,
    /** Up to your moment. */
    plays,
    choose,
    putAway,
    leave,
    reopen,
    /** How many of the couch's calls came up between two times and closed without you. */
    missed: (from: number, to: number) => (live ? list.filter((x) => !x.mine && x.shut && x.item.at > from && x.item.at < to).length : 0),
    /** Everyone's answers on the one that's up, yours alone till it's set; who's in before you are. */
    said: up?.phase === "said" || up?.phase === "result" || (up?.phase === "mine" && up.sent === "in") ? (shown?.said ?? []) : [],
    ahead: up?.phase === "ask" ? (ahead(up.item!, mids, shown, !!onIt, meId) ?? (up.item?.play && !onIt && !known() && asked.length < 3 ? "Just for fun. Tap one, or let it go by" : null)) : null,
    standing: ((s): MidStand["s"] => s)(shown?.s ?? (up?.phase === "result" && upDead ? { ...NONE, answer: "off", at: upDead.at, why: upDead.why, ...(upDead.who && { who: upDead.who }) } : NONE)),
    paid: shown?.bet ?? null,
    land,
    list: stands,
    /** How a person's call came out by the plays you've seen: the server doesn't say to somebody holding the score, or on a clock of their own. */
    stoodOf: (leagueId: string) => stands.find((x) => x.item.game?.leagueId === leagueId)?.s.answer ?? null,
    watched,
    /** Yours still going, whichever's known soonest first. */
    running,
    /** The break's one you haven't answered, once it's gone from the plate. */
    letGo: waiting && q && asked.some((t) => Math.abs(t - q.at) < 4 * 60_000) && !up ? q : null,
    askAt,
  };
}

/** Who's answered already, by name: only that they have. `brief`: beside what's on it. */
function ahead(item: MidItem, mids: { play: string; who: { name: string; you: boolean; bot: boolean }[] }[] | undefined, shown: MidStand | null, brief: boolean, meId: string | null): string | null {
  // A person's call isn't yours to read till you're in it: who's in it, then, since a tap that answers is what puts anybody there.
  const inIt = item.game?.faces.map((f) => ({ name: f.name, you: f.userId === meId, bot: false }));
  const who = (item.play ? mids?.find((c) => c.play === item.play)?.who : shown?.said.length ? shown.said : inIt)?.filter((x) => !x.you && !x.bot) ?? [];
  if (!who.length) return null;
  // A name's never cut: too long for the line beside the sizes, how many.
  if (brief) return who.length === 1 ? `${who[0].name}\u2019s in` : who.length === 2 && who[0].name.length + who[1].name.length <= 11 ? `${who[0].name} and ${who[1].name} are in` : `${who.length} are in`;
  return who.length === 1 ? `${who[0].name} has answered. You'll see it once you do` : `${who[0].name} and ${who.length === 2 ? who[1].name : `${who.length - 1} more`} answered. Answer to see theirs`;
}

/** The calls with your answers that haven't been sent yet on them, and one nobody had answered before you. */
function withUnsent(mids: MidCall[] | undefined, mine: ReturnType<typeof midWaiting>, league: string, meId: string | null): (MidCall & { unsent?: boolean })[] | undefined {
  if (!mine.length) return mids;
  const out: (MidCall & { unsent?: boolean })[] = [...(mids ?? [])];
  for (const a of mine) {
    const you = { who: meId ?? "you", name: "You", userId: meId, you: true, bot: false };
    const at = out.findIndex((c) => c.play === a.play);
    const c = out[at];
    const had = c?.answers?.find((x) => x.you);
    const answer = { ...you, answer: a.answer, bet: a.bet ?? null, t: a.moment ?? null, ...(had?.t != null && { was: changed(had.was, [had.answer, had.bet, had.t]) }) };
    const next = c ? { ...c, mine: a.answer, answers: [...(c.answers ?? []).filter((x) => !x.you), answer], unsent: true } : { id: a.key, play: a.play, at: a.at, make: a.make, text: MG.makeWords(league, a.make).sentence, mine: a.answer, who: [you], answers: [answer], came: null, cameAt: null, unsent: true };
    if (c) out[at] = next;
    else out.push(next);
  }
  return out.sort((x, y) => x.at - y.at);
}

/** A call told by its question alone (one of the kinds the plate doesn't make: first to 60, an old over/under). */
function plainView(text: string, sides: Side[]): CallView {
  const kind = MG.callKindOf(text);
  return { lead: "", ask: text, short: text, title: text.replace(/\?$/, ""), answers: MG.callOptions(kind, sides, text).map((o) => ({ ...o, ...(sides.some((s) => s.id === o.value) ? { team: o.value } : {}) })), team: null, person: null, track: null };
}

/** One of the app's, for everyone's points. */
export const pointOf = (x: Pick<MidStand, "item" | "said" | "s">): PointCall => ({ ...nightOf(x), at: x.item.at, odds: x.item.odds, settled: x.s.at, answers: x.said });
/** What a bet did to a bank. */
export const netOf = (b: Bet | null) => (b?.came === "won" ? b.win : b?.came === "lost" ? -b.bet : 0);

/** One, for the night's count. */
export const nightOf = (x: Pick<MidStand, "said" | "s">): NightCall => ({ right: x.s.answer ? [x.s.answer] : null, off: x.s.answer === "off", answers: x.said });

/** Your answers to the night's calls as the Calls row's chips and the door's list have them. */
export function midAnswers(list: MidStand[], sides: Side[], league: string, points: boolean): Answer[] {
  return list.flatMap(({ item, mine, s, bet, unsent, late, said: said_ }) => {
    if (!mine) return [];
    const v = item.view;
    const said = v.answers.find((a) => a.value === mine)?.label ?? mine;
    const state = !s.answer || s.answer === "off" || late ? null : s.answer === mine ? ("right" as const) : ("wrong" as const);
    const side = sides.find((x) => x.id === (v.team ?? mine)) ?? null;
    const face = v.person ?? v.answers.find((a) => a.value === mine)?.person ?? null;
    // Between two, yours first.
    const pair = s.both && v.answers[1]?.value === mine ? [s.both[1], s.both[0]] : s.both;
    const now = pair ? ` · ${pair[0]} to ${pair[1]}` : v.track && s.now != null ? (s.answer ? ` · got to ${s.now}` : ` · ${s.now} so far`) : "";
    return [
      {
        key: item.key,
        label: item.make ? chipOf(item.make, v, sides) : said,
        second: unsent ? "Waiting to send" : late ? (paceWords(league).began ?? "After the snap") : s.why ? "Called off" : s.answer === "off" ? "Counts for nobody" : `${item.make ? said : v.title}${now}`,
        state,
        ...(s.answer === "off" || late ? { off: true as const } : {}),
        mark: face ? { photo: headshotOf(league, face), name: v.title, who: face } : side ? { team: side } : null,
        opens: "plays" as const,
        about: item.by ? `${item.by.name}'s call` : undefined,
        late: cameLate(said_) ?? undefined,
        points: points && late?.bet ? { text: `${late.bet} back` } : !points || !bet?.bet ? undefined : bet.came === "won" ? { text: `+${bet.win}`, won: true } : bet.came === "lost" ? { text: `−${bet.bet}` } : bet.came === "back" ? { text: `${bet.bet} back` } : { text: `${bet.bet} on it` },
        toward: v.track ? { now: s.now ?? v.track.from, line: v.track.to } : undefined,
        aria: `${item.text} You said ${said}${state ? `, ${state}` : ""}`,
      },
    ];
  });
}

// ---- which results you've been told, for the visit and this phone ----
function readTold(key: string): Set<string> {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? "[]");
    return new Set(Array.isArray(v) ? v.filter((x) => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}
function writeTold(key: string, told: ReadonlySet<string>) {
  try {
    localStorage.setItem(key, JSON.stringify([...told].slice(-40)));
  } catch {
    // A private window: remembered for the visit.
  }
}

