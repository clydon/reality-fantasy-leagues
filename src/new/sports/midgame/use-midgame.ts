"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { byNewRules, type OffWhy } from "@/lib/sports/call-fair";
import { fits, ledgerOf, TAP, type Bet, type PointCall } from "@/lib/sports/call-points";
import { countsFor, offIn, shutsAt, type MidAsk } from "@/lib/sports/mid-judge";
import { callAtBreak, nextCall, opened, openPrompt, promptNow, saysOdds, type CallPrompt } from "@/lib/sports/call-prompt";
import { chipOf, countOf, standingOf, viewOf, viewable, type CallView, type NightCall, type Standing } from "@/lib/sports/call-view";
import { playMoment } from "@/lib/sports/clock";
import type { LiveGame } from "@/lib/sports/live";
import type { MidCall } from "@/lib/server/sports/midgame";
import * as MG from "@/lib/sports/make-game";
import type { PickMatchup } from "@/lib/sports/pick-matchup";
import { cameLate, winBack } from "@/lib/late-words";
import type { Refused } from "@/lib/outbox";
import { steady } from "@/lib/steady";
import { answersApi, midWaiting, useAfterReveal, useAnswerMidgame, useMidCalls, useWatching } from "../../data";
import { answerAlone, useAloneCalls } from "../alone";
import { orWaiting, outbox, takenOut, useOutbox } from "../../outbox";
import { toast } from "../../ui/toast";
import { readSeen, seenKey, soFar, tapAt, useAskMoment, usePromptInput, writeSeen } from "../call-ask";
import { rightOf, type useGameCalls } from "../call-card";
import type { Side } from "../live-strip";
import { makeOpen, subscribeMake } from "../make-open";
import type { Answer } from "../watch-yours";
import { headshotOf, type Said } from "./parts";
import { known, nowKnown, usePointsSwitch, usePromptSwitch } from "./switches";
import { useWriting } from "./writing";

// The calls that come up by themselves while you watch, and a person's call beside them: which one's up, for how long, your answer on
// its way, and how each stands at your moment (the user, 2026-12-21; docs/design-round/midgame-calls.md). What and when is
// call-prompt.ts's, from the plays up to your moment, so live or behind it's the same one at the same play; what's drawn is midgame.tsx's.
//
// It comes 8 seconds after the play that made the break, one thing at a time: a call that's just settled first, then a person's call,
// then the app's. It never comes while you're typing, making a game or in Reddit's panel, nor a person's while the top's open on the cards, where it
// has its own. Left alone it goes after a minute (the user, 2026-12-27: "We need some extra time to answer"), at
// once when a play settles it or plainly changes it, and nothing says so after. An answer that turns out to have come after that snap comes back, and one
// that makes no sense any more is called off and says why (call-fair.ts: the same rule a party's room has). Your tap is yours to change for three seconds; then it's
// sent, and everyone's answers show. Nobody's told anything anywhere else.
//
// With the couch's switch off (`just`: src/new/just-me.ts) the same calls come, answered beside the two computer players, and none of it leaves the phone.
//
// Points (docs/design-round/calls-points.md; call-points.ts has the rules): a tap puts 20 of your 200 on it, one more touch half or double that, and
// every bank is worked out from the answers as they stand at your moment. Turned off, a call is answered for the count of right ones.

export const UP_MS = 60_000;
/** Yours, still to change: the others' answers wait till it's set, so nobody switches after seeing them. */
const MINE_MS = 3_000;
/** The others' come down on it, and any that come in while it's up. */
const SAID_MS = 4_200;
const RESULT_MS = 4_600;
const PUT_MS = 4_000;
const TALLY_MS = 10_000;
/** The plate going back, before what's next. */
const GONE_MS = 440;
/** A result older than this at your moment was missed, not news. */
const NEWS_MS = 90_000;
/** One that's called off is told when it's known, which can be a while after the play that did it. */
const OFF_NEWS_MS = 6 * 60_000;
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

export type Phase = "ask" | "mine" | "sending" | /** Kept till there's a signal. */ "kept" | "said" | "result" | "put" | "off" | "tally";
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
  /** When it came up (this phone's clock, to the second). */
  since: number;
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
  const [asks, toggle] = usePromptSwitch();
  const [counts, togglePoints] = usePointsSwitch();
  /** Whether calls come up here at all: football, on a couch (a call is answered with one), or by yourself since you chose to be. */
  const here = (!!couchId || just) && league.startsWith("football/");
  const on = here && !!game && game.status !== "pre" && moment !== -Infinity && sides.length === 2;
  /** Whether there are points on them: only where the answers say how likely they are, and you haven't turned them off. */
  const points = on && counts && saysOdds(league);

  const plays = (game?.plays ?? []).filter((p) => !p.final && (playMoment(p) ?? (live ? -Infinity : Infinity)) <= moment);
  const last = plays[plays.length - 1];
  // The plays grow in place, and any of them can be put right: what's worked out from them moves with the last one, and with what they all say.
  const at0 = `${plays.length}:${last?.id}:${last?.text?.length}:${Object.values(last?.score ?? {}).join("-")}:${plays.reduce((n, p) => n + p.text.length, 0)}`;

  const [up, setUp] = useState<Up | null>(null);
  const [held, hold] = useState(false);
  const [panel, setPanel] = useState(false);
  const [chat, setChat] = useState(Infinity);
  const typing = useWriting();
  const making = !!useSyncExternalStore(subscribeMake, makeOpen, makeOpen).t;

  // ---- what there is ----
  const atRef = useRef<number | null>(null);
  useEffect(() => {
    atRef.current = live || !Number.isFinite(moment) ? null : moment;
  });
  const asking = up?.phase === "ask";
  const read = useMidCalls(couchId, league, event, { at: () => atRef.current, every: over ? false : up?.phase === "said" ? 2_000 : asking ? 5_000 : 25_000, on });
  const { waiting: unsent } = useOutbox();
  const alones = useAloneCalls(league, event, meId ?? "you");
  const mids = useMemo((): (MidCall & { unsent?: boolean })[] | undefined => (just ? alones : withUnsent(read.data?.calls, midWaiting(unsent, couchId, event), league, meId)), [just, alones, read.data, unsent, couchId, event, league, meId]);
  const { refetch } = read;
  // The last read at the final, so every phone counts the same calls: a minute's worth of them could still be hidden from you in the one before.
  useEffect(() => {
    if (on && over && couchId) void refetch();
  }, [on, over, couchId, refetch]);
  const input = usePromptInput({ league, game, plays, sides, matchup: o.matchup, calls: made.calls });
  /** The game as live had told it by then. */
  const toldPlays = useMemo(() => (toldTo && !live ? (game?.plays ?? []).filter((p) => !p.final && (playMoment(p) ?? Infinity) <= toldTo) : []), [toldTo, live, game]);
  const open = useMemo(() => {
    const p = on && asks && !over ? openPrompt(input) : null;
    return p && !opened(toldPlays, p.make.part) ? p : null;
  }, [on, asks, over, input, toldPlays]);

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
      const said = all.filter((a) => countsFor(c, a.t, shuts, league));
      const mine = all.find((a) => a.you);
      const s: MidStand["s"] = off ? { ...NONE, answer: "off", at: off.at, why: off.why, ...(off.who && { who: off.who }) } : stand(c.make);
      return { item: itemOf(c.play, c.at, c.make, c.text), shut: shuts != null || !!off || shutsAt(c, toldPlays, league) != null, mine: c.mine, said, s, unsent: c.unsent, ...(mine && !said.includes(mine) && { late: { bet: mine.bet } }) };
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

  // The break's call still to answer: the couch's own where someone's made it, so everyone at it is asked the one thing. (Never one that's been called off.)
  const dead = new Set(list.filter((x) => x.item.play && x.s.why).map((x) => x.item.play));
  const theirs = open ? callAtBreak(open, (mids ?? []).filter((c) => !dead.has(c.play) || c.play === open.id)) : null;
  const q = useMemo<MidItem | null>(() => {
    if (!open) return null;
    const make = theirs?.make ?? open.make;
    return { key: `a:${theirs?.play ?? open.id}`, at: theirs?.at ?? open.at, make, text: theirs?.text ?? open.text, view: viewOf(make, open.at, plays, sides, people, league), odds: make.odds ?? null, by: null, play: theirs?.play ?? open.id, game: null };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- as above
  }, [open, theirs?.id, at0]);
  const waiting = !!open && !theirs?.mine;

  const due: CallPrompt | null = waiting ? promptNow(input, askAt, open) : null;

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
  // What a tap puts on the one that's up: 20 each time one comes, never the last one's.
  const [put, setPut] = useState(TAP);
  // Your bank as it's shown: what the graphic hasn't said yet isn't in it, nor a win still on its way up to it.
  const [landing, setLanding] = useState(0);
  const lands = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(lands.current), []);
  const land = useCallback(() => setLanding(0), [setLanding]);
  const bank = ledger.bank - landing - untold.reduce((n, x) => n + netOf(x.bet), 0);
  const raise = (x: Omit<Up, "leaving" | "stays" | "row" | "bet" | "since"> & { row?: boolean; stays?: boolean }) => {
    window.clearTimeout(gone.current);
    const short = chat < (x.phase === "ask" && x.item?.view.answers.length === 2 ? TWO_PX : SHORT_PX);
    hold(false);
    setPut(TAP);
    setUp({ bet: null, row: short && !!document.querySelector("[data-shelf-panel][data-open] [data-wa-row]"), stays: false, leaving: false, since: tick, ...x });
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
      if (due && q) {
        const key = seenKey(league, event);
        const seen = readSeen(key);
        if (seen.some((x) => Math.abs(x.at - due.at) < 4 * 60_000 && !x.off && !dead.has(x.id))) return;
        writeSeen(key, [...seen, { id: due.id, at: due.at, text: due.text }]);
        setAsked((x) => [...x, due.at]);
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
  }, [on, quiet, upKey, newsKey, personKey, dueKey, done, count.rows.length > 0]); // eslint-disable-line react-hooks/exhaustive-deps -- as each comes due, never on every tick
  // Somebody's writing, or something's open over the chat: whatever's asking goes, and waits in Calls. A person's goes too as its card opens at the top.
  const onCard = o.cards && !!up?.item?.by;
  useEffect(() => {
    if ((quiet || onCard) && phaseNow === "ask") leave();
  }, [quiet, onCard, phaseNow, leave]);

  // Gone the moment it can't be answered: someone scored, or its window opened. An answer still changing is sent as it was tapped.
  const upAsk: MidAsk | null = up?.item?.play && up.item.make ? { play: up.item.play, at: up.item.at, make: up.item.make } : null;
  const upOff = upAsk && (up!.phase === "ask" || up!.phase === "mine") ? offIn(upAsk, plays, input, league) : null;
  const answerable = !up?.item ? true : upAsk ? (byNewRules(upAsk.at, league) ? !over && !upOff && shutsAt(upAsk, plays, league) == null : up.stays ? open?.id != null && q?.key === up.item.key : dueKey === up.item.key) : list.some((x) => x.item.key === up.item!.key && !x.shut);
  const tapped = useRef<{ item: MidItem; value: string; moment: number; /** When it was tapped, as the snap's told by: live, the wall's clock. */ wall: number; bet: number | null; /** When the thumb came down on it (the steady clock). */ at: number } | null>(null);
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
    // By yourself it's in as it's set: there's nobody to send it to.
    if (just) {
      if (!t.item.play) return leave();
      const got = answerAlone(league, event, meId ?? "you", { play: t.item.play, at: t.item.at, make: t.item.make!, answer: t.value, bet: t.bet, t: t.wall, answers: t.item.view.answers.map((a) => a.value), left: lefts.current(t.item.play) });
      nowKnown();
      return setUp((x) => (x?.phase === "mine" ? { ...x, phase: "said", bet: got.answers?.find((a) => a.you)?.bet ?? null } : x));
    }
    setUp((x) => (x?.phase === "mine" ? { ...x, phase: "sending" } : x));
    const ago = steady() - t.at;
    const sent = t.item.play
      ? write({ play: t.item.play, at: t.item.at, make: t.item.make!, answer: t.value, bet: t.bet, moment: t.moment, alone, live }, { ago })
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
      const got = await orWaiting<{ answers?: MidCall["answers"] } | undefined>(sent);
      nowKnown();
      // No signal: it's on this phone, it goes by itself, and it's said once here and then where the call waits.
      if (got === "waiting") {
        waited = true;
        sent.done.then(read2, refused);
        setUp((x) => (x?.phase === "sending" ? { ...x, phase: "kept" } : x));
        return;
      }
      await read2();
      const bet = t.item.play ? (got.body?.answers?.find((a) => a.you)?.bet ?? null) : t.bet;
      setUp((x) => (x?.phase === "sending" ? { ...x, phase: "said", bet } : x));
    } catch (e) {
      refused(e);
      leave();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the reads' own functions hold still
  }, [couchId, just, league, event, meId, write, alone, live, leave]);
  const sendRef = useRef(send);
  useEffect(() => {
    sendRef.current = send;
  });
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
    if (up.phase === "mine") void sendRef.current();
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

  // Each one's time, held while a finger or focus is on it.
  const leftMs = useRef(UP_MS);
  const phase = up?.phase ?? null;
  const itemKey = up?.item?.key ?? null;
  useEffect(() => {
    leftMs.current = UP_MS;
  }, [itemKey]);
  const stays = !!up?.stays;
  const leaving = !!up?.leaving;
  const mine = up?.mine ?? null;
  const upBet = up?.bet ?? null;
  useEffect(() => {
    if (!phase || leaving || phase === "sending" || (phase === "ask" && (held || stays))) return;
    const ms = { ask: leftMs.current, mine: MINE_MS, said: SAID_MS, kept: PUT_MS, result: RESULT_MS, put: PUT_MS, off: PUT_MS, tally: TALLY_MS }[phase];
    const from = Date.now();
    const t = window.setTimeout(() => (phase === "mine" ? void sendRef.current() : leave()), ms);
    return () => {
      window.clearTimeout(t);
      if (phase === "ask") leftMs.current = Math.max(1_000, leftMs.current - (Date.now() - from));
    };
  }, [phase, itemKey, mine, upBet, held, stays, leaving, leave]);
  /* eslint-enable react-hooks/set-state-in-effect */

  // Someone's answered the break's while it's up: theirs is the one that's asked.
  const item = up?.phase === "ask" && q && up.item?.key === q.key ? q : (up?.item ?? null);

  // ---- what a tap does ----
  const changes = !!up && !up.leaving && (up.phase === "ask" || up.phase === "mine");
  /** What's on the one that's up, or what a tap would put there: never more than you have; null where it carries no points. */
  const onIt = up?.phase !== "ask" ? upBet : points && item?.play && item.odds ? fits(put, ledger.left) : null;
  /** `n`: thrown there from the tray, and that's how much. */
  const choose = (value: string, n?: number) => {
    if (!item || !up || !changes) return;
    const bet = n != null && onIt ? n : onIt;
    tapped.current = { item, value, moment: tapped.current?.moment ?? Math.round(soFar(askAt)), wall: tapAt(plays, live, askAt), bet, at: steady() };
    setUp({ ...up, item, phase: "mine", mine: value, bet });
  };
  /** Half, a tap's or double on it, before you answer or while it's still yours to change. */
  const size = (n: number) => {
    if (!up || !changes || !onIt) return;
    setPut(n);
    if (up.phase !== "mine" || !tapped.current) return;
    tapped.current.bet = n;
    setUp({ ...up, bet: n });
  };
  const putAway = () => {
    if (!up?.item) return leave();
    if (up.item.by) {
      setAway(new Set([...away, up.item.key]));
      return leave();
    }
    if (up.row) return leave();
    setUp({ ...up, phase: "put" });
  };
  const turnOff = () => {
    if (asks) toggle();
    setUp((x) => (x ? { ...x, phase: "off" } : x));
  };
  /** The one let go by, opened from the Calls row, there till the next play. */
  const reopen = () => q && raise({ item: q, phase: "ask", mine: null, row: true, stays: true });

  // ---- what's shown ----
  // Called off with nobody's answer on it: the couch has no such call, and why is worked out here.
  const upDead = up?.phase === "result" && upAsk ? offIn(upAsk, plays, input, league) : null;
  const inPlate = up && !up.leaving && up.phase !== "result" ? up.item?.key : null;
  const running = stands.filter((x) => x.mine && !x.late && !x.s.answer && x.item.key !== inPlate);
  /** The one of yours still running that's watched: the newest. Just settled, it holds the row while it's told. */
  const watched = (up?.phase === "result" ? stands.find((x) => x.item.key === up.item?.key) : null) ?? running[running.length - 1] ?? null;
  const shown = up?.item ? (stands.find((x) => x.item.key === up.item!.key) ?? null) : null;
  /** How long the one that's up has, or when the next comes, for the Calls chip: a count only of what's known. By where you are in the game, so the same live and behind. */
  const soonest = on && asks && !over && plays.length ? nextCall({ plays, asked: [...asked.map((at) => ({ at, off: offs.has(at) || stands.some((x) => x.s.why && x.item.at === at) })), ...stands.flatMap((x) => (x.item.play ? [{ at: x.item.at, off: !!x.s.why }] : []))], quiet: made.calls.reduce<number | null>((n, g) => Math.max(n ?? -Infinity, g.call!.at), null), over }) : null;
  const wait = soonest?.at == null ? 0 : soonest.at - (live ? tick : moment);
  const next = !soonest ? null : up && !up.leaving && (up.phase === "ask" || up.phase === "mine") ? { k: "open" as const, ms: up.phase === "ask" && !up.stays && !held ? UP_MS - Math.max(0, tick - up.since) : null } : wait > 0 ? { k: "at" as const, ms: wait } : { k: soonest.k };
  return {
    next,
    /** The switch, and whether there's one here. */
    here,
    asks,
    toggle,
    on,
    /** Points: whether there are any here, the switch, your bank as it's shown, what's left to bet and what's held on calls still open. */
    points,
    counts,
    togglePoints,
    priced: here && saysOdds(league),
    bank,
    left: ledger.left,
    riding: ledger.held,
    bet: onIt,
    size: changes && onIt ? size : null,
    /** One of a game's first two on a phone that's never answered one: what this is gets said. */
    fresh: !known() && asked.length < 3,
    meId: meId ?? "you",
    /** Somebody in the game, by ESPN's number. */
    nameOf: (id: string) => people?.[id]?.name ?? null,
    up,
    item,
    held,
    hold,
    setPanel,
    setChat,
    chat,
    short,
    /** Up to your moment. */
    plays,
    choose,
    putAway,
    turnOff,
    leave,
    reopen,
    /** How many of the couch's calls came up between two times and closed without you. */
    missed: (from: number, to: number) => (live ? list.filter((x) => !x.mine && x.shut && x.item.at > from && x.item.at < to).length : 0),
    /** Everyone's answers on the one that's up, yours alone till it's set; who's in before you are. */
    said: up?.phase === "said" || up?.phase === "result" ? (shown?.said ?? []) : [],
    ahead: up?.phase === "ask" ? (ahead(up.item!, mids, shown, !!onIt, meId) ?? (up.item?.play && !onIt && !known() && asked.length < 3 ? "Just for fun. Tap one, or let it go by" : null)) : null,
    standing: ((s): MidStand["s"] => s)(shown?.s ?? (up?.phase === "result" && upDead ? { ...NONE, answer: "off", at: upDead.at, why: upDead.why, ...(upDead.who && { who: upDead.who }) } : NONE)),
    paid: shown?.bet ?? null,
    land,
    list: stands,
    /** How a person's call came out by the plays you've seen: the server doesn't say to somebody holding the score, or on a clock of their own. */
    stoodOf: (leagueId: string) => stands.find((x) => x.item.game?.leagueId === leagueId)?.s.answer ?? null,
    watched,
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
    const answer = { ...you, answer: a.answer, bet: a.bet ?? null, t: a.moment ?? null };
    const at = out.findIndex((c) => c.play === a.play);
    const c = out[at];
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
        second: unsent ? "Waiting to send" : late ? "After the snap" : s.why ? "Called off" : s.answer === "off" ? "Counts for nobody" : `${item.make ? said : v.title}${now}`,
        state,
        ...(s.answer === "off" || late ? { off: true as const } : {}),
        mark: face ? { photo: headshotOf(league, face), name: v.title } : side ? { team: side } : null,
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

