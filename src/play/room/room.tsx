"use client";

// Somebody's in a room (docs/PLAN-guests.md, "A room"; docs/design-round/guests-shape.md): getting in, the lobby, the game with everybody in it,
// who won, and the pages for whoever isn't let in or is taken out. Loaded when there's a room to be in (app.tsx); playing alone never has it.
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { ShirtsContext, shirtsOf } from "../../new/sports/midgame/parts";
import { CROWD, type GameOn, type No, type Who } from "../../../rooms/src/protocol";
import { reachedAt } from "../../lib/sports/moment-read";
import { forgetWith } from "../../lib/sports/lobbies";
import { subredditOf } from "../../lib/sports/subreddits";
import { gameDay } from "../board";
import { YOU } from "../alone";
import { backToApp } from "../came-from";
import { End } from "../end";
import { Game, SaidBy, type RoomParts } from "../game";
import { leftRoom, readChart, readFans, readRoom, writeChart, writeFans, writeMe, writeRoom, type Me } from "../keep";
import { MeRow } from "../me";
import { Elsewhere } from "./elsewhere";
import { AskingContext, Bar, Fields, Fit, ordinal, Sheet } from "../parts";
import { CrownContext, FacesContext, MeContext, Pet } from "../pet";
import { onAll, wantOf, type Fans } from "./fans";
import { askClock, AskButton, askedBy, AskSheet } from "./asking";
import { FromFans, GifsContext, Words, type Sub } from "./foot";
import { GifSheet } from "./gif-sheet";
import { joinedOf, type Joined } from "./joined";
import { faceOf } from "./link";
import { About, Btn, Code, CodeSheet, Leaving, LettersRow, Note, Over, Say } from "./kit";
import { gameLine, Lobby, WHY_TV } from "./lobby";
import { NoSeat } from "./join-in";
import { OpenLobby } from "./open-lobby";
import { HalfRowLine, HalfTile, roomFor } from "./half-card";
import { AlongLine, AlongRow, AlongRows, type Playable } from "./along-parts";
import { numbersFor, type Numbers } from "./numbers";
import { BehindRows, ChartButton, PlayerSheet, TeamsSheet, YourNight } from "./numbers-parts";
import { KeepLine } from "./keep-line";
import { Past } from "./past";
import { useHere, useNight } from "../here";
import { isOver } from "../../lib/party";
import { leaving, useKeeping } from "./kept-night";
import { CouchLine, usePartyGames } from "./couch-line";
import { BehindSheet, CameIn, Column, Goodnight, HostBar, NightSheet, type Tab } from "./night";
import { scoredOf } from "./quiz";
import { isBot } from "../computers";
import { LeagueContext } from "../league";
import { isFootball, NFL } from "../sports";
import { saidBy } from "../record";
import { AskerCard, Everyone, isIn, Person, seenOf, VoteCard, type NightOf, type Room } from "./people";
import { useRoom } from "./use-room";
import { Covered, TalkGone, TalkLate, Top, useWhere } from "./where";
import { YourFace } from "./your-face";

const FRESH_MS = 5 * 60_000;
/** A lot of people at once, from a code that's got about. */
const FLOOD = 8;
const SHOWN_MS = 6_000;
/** The curtain's up, and the first question's had its turn: nothing's asked over it, or taken away from under a thumb by it. */
const SETTLED_IN_MS = 5_000;
/** What an app's stream is taken to run behind, till they've put it right (seconds). */
const LATE_S = 40;
/** Long enough to have seen a few plays on both. */
const CHECK_MS = 90_000;

const WONT: Partial<Record<No, string>> = {
  word: "That one won’t go. Try other words",
  link: "No links, handles or phone numbers in here",
  soon: "One every few seconds",
  again: "You’ve just said that",
  lots: "That’s 120 messages, the most anyone gets in a night",
  "not-now": "You can’t type here just now",
};
const NAMES: Partial<Record<No, string>> = { "name-taken": "Somebody has that name", "name-host": "That’s too close to the host’s name", "name-word": "Try another name" };

export function RoomPage({ base, code, me, onMe, onDoor, onAlone, onGone, onParty, onLetters, was: prior }: { /** A public lobby's own letters, once it's said them. */ onLetters?: (letters: string) => void; /** The other room of this game they were in till they opened this one's letters: its letters, and the way back. */ was?: { letters?: string; go: () => void; stay: () => void } | null; /** A public lobby that's over: another's found, and true if it is. */ onGone?: () => boolean; /** To a party of their own. */ onParty?: () => void; base: string; code: string; me: Me | null; onMe: (m: Me) => void; /** Back to the door. `left`: with these letters still in it, so a tap is back in. */ onDoor: (left?: string) => void; /** The room's game, played without it. */ onAlone: (game: GameOn, mode: "live" | "back") => void }) {
  const r = useRoom(base, code, me);
  const { link, game: g, now } = r;
  const s = link.s;
  const m = s.meta;
  const at = link.time(now);
  const [tab, setTab] = useState<Tab | null>(null);
  const [lobbyList, setLobbyList] = useState<"people" | "talk" | null>(null);
  /** Whose card's open, from which line of theirs, and the list it was opened from: closed, that's back. */
  const [one, setOne] = useState<{ id: string; line?: number; back?: { tab: Tab | null; list: typeof lobbyList } } | null>(null);
  const [behind, setBehind] = useState(false);
  /** Whoever you've muted, for as long as the night's kept. */
  const [hidden, keepHidden] = useState<ReadonlySet<string>>(() => new Set(readRoom(code).muted));
  const mute = (id: string, on: boolean) => {
    const all = new Set(hidden);
    if (on) all.add(id);
    else all.delete(id);
    keepHidden(all);
    writeRoom(code, { muted: [...all] });
  };
  const [fans, setFans] = useState(readFans);
  const hear = (x: Fans) => (setFans(x), writeFans(x));
  useEffect(() => link.hearAll(onAll(fans)), [link, fans]);
  /** Reddit's in every room on a live game: the public ones, and a private one that says it can be told (one open since before it could has no button for it). */
  const [league, sides] = [m?.game.league ?? NFL, g?.facts.sides];
  /** What's beside the calls is football's so far: what's played before it starts, trivia, the numbers, its fans. Another sport's room is the questions, the plays and the talk. */
  const ball = isFootball(league);
  const reddit = ball && (!!m?.public || !!m?.fans);
  const subs = useMemo(() => (reddit && sides ? sides.flatMap((x): Sub[] => ((sub) => (sub ? [{ team: x.id, sub, color: x.color }] : []))(subredditOf(league, x.abbr))) : []), [reddit, league, sides]);
  const wanted = wantOf(fans, subs.map((x) => x.sub));
  useEffect(() => link.wantFans(wanted), [link, wanted]);
  // Numbers, for whoever wants them: the game's own file, and what's been tapped.
  const [chart, setChart] = useState(() => readChart(Date.now()));
  const [sheet2, setSheet2] = useState<"teams" | "night" | { man: string } | null>(null);
  const [numbers, setNumbers] = useState<Numbers | null>(null);
  const [event, live] = [m?.game.event ?? null, m?.game.mode === "live"];
  useEffect(() => {
    if (!event || !live || !ball) return;
    let on = true;
    void numbersFor(event).then((n) => on && setNumbers(n));
    return () => {
      on = false;
    };
  }, [event, live, ball]);
  const setCharted = (on: boolean) => (setChart(on), writeChart(on, Date.now()));
  /** Whoever you've reported: their card says so. (What's been done is said on the card, which stays up: a note over the talk waits for a question to be out of its way, and Mute's Undo is
   *  the same button.) */
  const [reported, setReported] = useState<ReadonlySet<string>>(new Set());
  const [asked, setAsked] = useState(() => !!readRoom(code).asked);
  const [since] = useState(() => Date.now());
  const [covered, setCovered] = useState(false);
  /** Over, and on to how everybody did. */
  const [results, setResults] = useState(false);
  const [letters, setLetters] = useState(false);
  /** In the lobby: your face and your name, being changed; and the last thing said that you've seen. */
  const [facing, setFacing] = useState(false);
  const [read, setRead] = useState(0);
  const newest = lobbyList === "talk" ? (s.lines.at(-1)?.id ?? 0) : 0;
  if (newest > read) setRead(newest);
  /** Whoever's signed in may find a GIF, in a private room. */
  const here = useHere();
  const [gifs, setGifs] = useState(false);
  const [asks, setAsks] = useState(false);
  /** Its host's going, with others in it: asked what's to become of them. */
  const [going, setGoing] = useState(false);
  const [matched, setMatched] = useState(() => !!readRoom(code).matched);

  // Whatever a person did waits for this television: their name on the list too.
  const who = useMemo(() => (g ? g.people(now) : s.who), [g, now, s.who]);
  const faces = useMemo(() => new Map(s.who.filter((w) => w.id !== s.me).map((w) => [w.id, { face: faceOf(w), colour: w.colour }])), [s.who, s.me]);
  const names = useMemo(() => new Map(s.who.map((w) => [w.id, w])), [s.who]);
  /** A player nobody has a picture of is his number on his team's color (sports/midgame/parts.tsx Shot). */
  const [sidesIn, people] = [g?.facts.sides, g?.facts.people];
  const shirts = useMemo(() => shirtsOf(sidesIn ?? [], people), [sidesIn, people]);
  const mine = s.me ? names.get(s.me) : null;
  // The room may have given you another colour: nobody's a twin here.
  const seenAs = useMemo<Me | null>(() => (mine && me ? { ...me, face: faceOf(mine), colour: mine.colour, name: mine.name } : me), [mine, me]);
  const half = g ? g.trivia(now) : null;
  // Whoever's in front at trivia wears it while it's fought over, and keeps it once it's on: till half-time, when it's anybody's again.
  const wear = half ? half.crowns.join() : null;
  const crowns = useMemo(() => new Set((wear != null ? wear.split(",").filter(Boolean) : scoredOf(s.quiz, r.pool, m?.started == null ? s.quiz?.k : undefined).crowns).flatMap((id) => (id === s.me ? [YOU, id] : [id]))), [wear, s.quiz, s.me, r.pool, m?.started]);
  const lines = useMemo(() => (g ? g.lines(now) : s.lines).filter((l) => !hidden.has(l.who)), [g, now, s.lines, hidden]);

  /** Who's come in since you did, among it. */
  const joined = useMemo(() => joinedOf(who, lines, s.me, hidden), [who, lines, s.me, hidden]);
  const answered = () => {
    setAsked(true);
    writeRoom(code, { asked: true });
  };
  const open = !!m?.public;
  // A public room's live game is the watch along's own page (where.tsx).
  const where = useWhere({ g, now, on: !!g?.placed });
  // A hundred strangers' night isn't kept: it's a friends' party that is.
  useKeeping(m?.public ? null : g, now, seenAs, names);
  const past = useNight(code);
  // Yours alone, and nothing of it goes down the link.
  const reached = g?.plays[g.plays.length - 1];
  const yours = usePartyGames(g && m ? { league: m.game.league, event: m.game.event, at: reachedAt(g.plays, Infinity, null) ?? m.game.starts - 1_000, sig: `${reached?.period}:${Object.values(reached?.score ?? {}).join("-")}`, over: g.finished && !g.stopped } : null);
  const couchLine = (foot = false) => <CouchLine of={yours} sides={g?.facts.sides ?? []} foot={foot} still={!!g?.up} late={!!g && (g.mode === "back" || g.behind > 0) && !(g.finished && !g.stopped)} />;
  /** Out, and it's theirs to say so: nobody's screen has them in it, nothing brings them back as it starts, and Watch along asks who with again. */
  const out = () => {
    if (!g?.finished && !m?.public) leaving(g, seenAs, names);
    if (m) forgetWith(m.game.event);
    leftRoom(code);
    link.stop(true);
    if (!backToApp()) onDoor(code);
  };
  const others = who.filter((w) => w.id !== s.me && isIn(seenOf(w, at)));
  const leave = () => (link.host && !open && others.length && !g?.finished && !m?.ended ? setGoing(true) : out());
  const end = () => {
    if (m) forgetWith(m.game.event);
    link.send({ k: "end" });
  };
  /** The other ways to watch it: a public room's, and for whoever started a private one. A replay's nowhere else. */
  const elsewhere = m?.game.mode === "live" && (open || link.host) ? (
    <Elsewhere
      event={m.game.event}
      at={open ? "all" : "room"}
      onGo={() => {
        if (!g?.finished && !open) leaving(g, seenAs, names);
        link.stop(true);
      }}
    />
  ) : null;
  const done = () => {
    leftRoom(code);
    link.stop(true);
    onDoor();
  };
  const inside = !!s.me;
  useEffect(() => {
    if (inside) writeRoom(code, { was: true, left: false });
  }, [inside, code]);
  // Closed, over, or they've been put out of it: there's no going back to it. (Said before another's found, which lets go of this one.)
  const shutOut = !!m?.ended || link.way === "over" || link.way === "none" || s.you?.at === "out" || s.you?.at === "refused";
  useEffect(() => {
    if (shutOut) leftRoom(code);
  }, [shutOut, code]);
  const its = open ? (m?.letters ?? null) : code;
  useEffect(() => {
    if (!inside || !open || !its) return;
    writeRoom(code, { letters: its });
    onLetters?.(its);
  }, [inside, open, its, code, onLetters]);
  const teams = readRoom(code).game?.teams;
  // Over, or somebody's had the last place while this phone was on its way: there's another.
  const ended = !inside && (link.way === "over" || link.way === "none" || (link.no?.k === "join" && link.no.why === "full"));
  useEffect(() => {
    if (ended) onGone?.();
  }, [ended, onGone]);
  // Another on this Wi-Fi was in just before: again in a moment, with nothing to tap.
  const again = onParty && !inside && link.no?.k === "join" && link.no.why === "wait" ? link.no.at : 0;
  useEffect(() => {
    if (!again) return;
    const id = window.setTimeout(() => link.rename({}), 3_000 + Math.random() * 3_000);
    return () => window.clearTimeout(id);
  }, [again, link]);
  // The room's gone, and this phone has what came of it.
  if (past && isOver(past.night) && (link.way === "over" || link.way === "none" || link.no?.why === "over")) return <Past n={past.night} onDoor={() => onDoor()} />;
  if (link.way === "elsewhere") return <Page teams={teams} title="You’re in on another tab" line="This phone’s place is open there." act="Play here instead" onAct={() => location.reload()} onDoor={onDoor} />;
  // An hour after its game a public lobby closes. Whoever's still on the last page has it, and it says so there.
  const closed = open && link.way === "over" && !!g?.finished;
  if ((link.way === "over" && !closed) || link.no?.why === "over") return <Page teams={teams} title="That one’s over" line={onGone ? "There’s another as the next game comes on." : "Ask for new letters, or start one of your own."} more={onGone ? undefined : <KeepLine code={code} me={seenAs} />} onDoor={onDoor} />;
  if (link.way === "none") return <Page title="Nobody has those letters" line="Check them with whoever sent them." more={<KeepLine code={code} me={seenAs} />} onDoor={onDoor} />;
  if (link.way === "lots") return <Page teams={teams} title="That’s all for tonight" line="This phone’s sent as much as it can. Your points are kept." onDoor={onDoor} />;
  if (s.you?.at === "out" || s.you?.at === "asking" || s.you?.at === "refused") return <Outside r={r} onDoor={onDoor} onAlone={onAlone} />;
  if (!m || !s.me) return <GettingIn r={r} code={code} me={me} onMe={onMe} onDoor={onDoor} onAlone={onAlone} onParty={onParty} />;

  const host = link.host;
  if (m.ended && m.started == null) return <Page teams={m.game.teams} title={host ? "It’s closed" : `${names.get(m.host)?.name ?? ""} closed it`} line="The game hadn’t started, so nobody’s lost anything." onDoor={done} />;
  const hostName = names.get(m.host)?.name ?? "";
  const nameOf = (id: string) => (id === s.me ? "You" : (names.get(id)?.name ?? ""));
  const room: Room = { who, me: s.me, host: m.host, at, missed: (id) => g?.missedBy(id) ?? 0, typed: (id) => s.lines.filter((l) => l.who === id && at - l.t < CROWD.within).length, muted: (id) => hidden.has(id), lobby: !g };
  const inIt = who.filter((w) => isIn(seenOf(w, at)));
  const fresh = ((xs) => (xs.length >= FLOOD ? xs : []))(inIt.filter((w) => w.id !== s.me && at - w.came < FRESH_MS && w.came - (names.get(m.host)?.came ?? 0) > FRESH_MS));
  const no = link.no?.k === "say" && now - link.no.at < 4_000 ? link.no.why : null;
  const shut = m.mute ? "Typing’s off tonight" : mine?.hush ? `${hostName}’s turned your typing off` : link.no?.k === "say" && link.no.why === "not-now" ? WONT["not-now"]! : null;
  const match = () => {
    setMatched(true);
    writeRoom(code, { matched: true });
  };
  // Here before, and gone since: what they come back to is theirs, not a newcomer's.
  const back = ((had) => {
    if (!g || !had || !mine || at - mine.came < 90_000) return null;
    const rows = g.table(now);
    const you = rows.find((x) => x.you)!;
    const missed = g.saved.asked.filter((a) => !a.mine && a.gone && (g.callOf(a)?.t ?? 0) > mine.came).length;
    return { bank: you.bank, place: you.place, of: rows.filter((x) => x.place != null).length, missed };
  })(g && now - since < SHOWN_MS + 3_000 && g.saved.asked.some((a) => a.mine));
  const saying = {
    onSay: (x: string) => link.say(x),
    onTap: (e: string) => link.tap(e),
    onGif: here && !open ? () => setGifs(true) : undefined,
    why: shut ? { text: shut, shut: true } : no ? { text: no === "soon" && (link.no?.wait ?? 0) > 6_000 ? `Your next in ${Math.ceil(link.no!.wait! / 1000)} seconds: there are a lot of you` : (WONT[no] ?? "That didn’t go") } : null,
    onType: () => link.seenNo(),
  };

  // ---- said to everyone, one at a time and in this order, and never over a question ----
  const v = s.vote;
  const about = v && names.get(v.who);
  const voteNo = link.no?.k === "vote" && now - link.no.at < SHOWN_MS ? link.no.why : null;
  const undo = s.undo && s.undo.until > at ? s.undo : null;
  let card: ReactNode = null;
  if (g?.up || (m.started != null && !g)) card = null;
  else if (v && about && !v.came && at >= v.t && (host || v.you)) card = <VoteCard key={`${v.who}${v.t}`} v={lines.some((l) => l.text === v.about) || host ? v : { ...v, about: undefined }} w={about} by={nameOf(v.by)} host={host} hostName={hostName} left={v.ends - at} onSay={(out) => link.send({ k: "ballot", out })} />;
  else if (host && undo)
    card = (
      <Note data="removed">
        <About
          id={undo.who[0]}
          off
          t={undo.who.length > 1 ? `${undo.who.length} people removed` : `${nameOf(undo.who[0])}’s been removed`}
          s="For the night"
          end={
            <button type="button" data-undo onClick={() => link.send({ k: "undo" })} className="nd-press h-11 flex-none rounded-[3px] px-4 text-row font-bold outline-1 -outline-offset-1 outline-edge focus-visible:outline-2 focus-visible:outline-foreground">
              Undo
            </button>
          }
        />
      </Note>
    );
  else if (host && s.asks.length) card = <AskerCard key={s.asks[0].id} a={s.asks[0]} more={s.asks.length - 1} onSay={(yes) => link.send({ k: "let", who: s.asks[0].id, yes })} />;
  else if (v?.came && about && at - (v.done ?? 0) < SHOWN_MS)
    card = <Note data={v.came === "out" ? "voted-out" : "voted-kept"}>{v.came === "out" ? <About id={v.who} off t={`${about.name}’s been removed`} s={v.yes ? `${v.yes} of ${v.of} said so. For the night` : "For the night"} /> : <About id={v.who} t={`${about.name} stays`} />}</Note>;
  else if (voteNo) card = <Note data="vote-no"><b className="type-head block">{voteNo === "vote-few" ? "There aren’t enough of you to ask" : voteNo === "vote-kept" ? "The vote was to keep them" : "There was one just now. Try again in a few minutes"}</b></Note>;
  else if (prior)
    card = (
      <Note data="moved" urgent label="You’re in another room">
        <b className="type-head block">You’re in {its ?? "another room"} now</b>
        <span className="mt-0.5 block text-body-small text-muted-foreground">{prior.letters ? `You were in ${prior.letters}, another room for this game.` : "You were in another room for this game."}</span>
        <div className="mt-3 flex gap-2.5">
          <Btn data="moved-back" onClick={prior.go}>
            {prior.letters ? `Back to ${prior.letters}` : "Go back to it"}
          </Btn>
          <Btn data="moved-stay" onClick={prior.stay}>
            Stay here
          </Btn>
        </div>
      </Note>
    );
  // A round of trivia's on, or somebody's asked for another: what's below can wait, and two things aren't asked at once.
  else if (half?.on || half?.row?.want.length) card = null;
  else if (g && !where.is && m.game.mode === "live" && !asked && !g.ended && at > (m.started ?? 0) + SETTLED_IN_MS)
    card = (
      <Note data="tv" urgent label="How are you watching?">
        <b className="type-head block">How are you watching?</b>
        <span className="mt-0.5 block text-body-small text-muted-foreground">{WHY_TV}</span>
        <div className="mt-3 flex gap-2.5">
          <Btn data="tv-level" onClick={answered}>
            Cable
          </Btn>
          <Btn data="tv-behind" onClick={() => (answered(), g.setBehind(LATE_S, Date.now()), setBehind(true))}>
            An app
          </Btn>
          <Btn data="tv-none" onClick={answered}>
            No TV
          </Btn>
        </div>
      </Note>
    );
  // The wait's a guess till they've seen a play on both: asked once, after the first few.
  else if (g && !where.is && g.behind > 0 && !g.ended && !matched && at > (m.started ?? 0) + g.behind * 1_000 + CHECK_MS)
    card = (
      <Note data="tv-check" urgent label="Is your phone waiting long enough?">
        <b className="type-head block">Has your phone known before your TV?</b>
        <span className="mt-0.5 block text-body-small text-muted-foreground">It’s waiting {g.behind} seconds, which is a guess.</span>
        <div className="mt-3 flex gap-2.5">
          <Btn data="tv-early" onClick={() => (match(), g.setBehind(g.behind + 10, Date.now()), setBehind(true))}>
            Yes, it has
          </Btn>
          <Btn data="tv-fine" onClick={match}>
            No, it’s right
          </Btn>
        </div>
      </Note>
    );
  else if (g && back && now - since < SHOWN_MS + 3_000)
    card = (
      <Note data="came-back">
        <b className="type-head block">
          You’re back, with {back.bank} points
          {back.place ? `, ${ordinal(back.place)} of ${back.of}` : ""}
        </b>
        <span className="mt-0.5 block text-body-small text-muted-foreground">{back.missed ? `${back.missed} question${back.missed > 1 ? "s" : ""} went by, and cost you nothing.` : "You haven’t missed a question."}</span>
      </Note>
    );
  else if (g && mine?.late && now - since < SHOWN_MS + 3_000 && !g.saved.asked.some((a) => a.mine))
    card = (
      <Note data="came-late">
        <b className="type-head block">You’ve got 200 points, and every question from here</b>
        <span className="mt-0.5 block text-body-small text-muted-foreground">Everyone began with the same. You can still win it.</span>
      </Note>
    );

  // Before it starts there's what to be in on, wherever nothing's been played yet; after, how yours are going.
  const playable: Playable = { facts: r.facts, men: r.men, picks: s.picks, me: s.me, onPick: (k, x) => link.send({ k: "pick", g: k, x }), numbers, chart: { on: chart, set: setCharted } };
  const before = ball && m.started == null && !m.ended && (m.game.mode === "back" || !r.begun);
  const along = g && s.picks?.all ? <AlongRows came={g.along()} facts={g.facts} men={r.men} seed={s.picks.seed} squares={s.picks.squares} me={s.me} names={(id) => names.get(id)?.name ?? ""} /> : null;
  // Somebody's card. A computer has one too: how it's doing, and nothing to do about it.
  const row = one && g ? (g.table(now).find((x) => x.who === one.id) ?? null) : null;
  const bot = !!one && isBot(one.id);
  const picked: Who | null | undefined = one && (names.get(one.id) ?? (bot && row ? { id: one.id, name: row.name, face: "", animal: "", colour: "", came: 0, line: "here", since: 0 } : null));
  const night = ((): NightOf | null => {
    if (!row || row.bank == null || !g) return null;
    const got = saidBy(g.calls(now), row.who);
    const wins = got.map((x) => x.points).filter((n) => n > 0);
    return { points: row.bank, right: row.right, of: row.of, best: wins.length ? Math.max(...wins) : null, last: got.slice(0, 5).map((x) => x.points).reverse(), all: <SaidBy g={g} id={row.who} now={now} /> };
  })();
  const standing = (() => {
    const quiz = g || !one ? null : scoredOf(s.quiz, r.pool, s.quiz?.k).table.find((x) => x.id === one.id);
    const place = row?.place != null ? `${ordinal(row.place)} of ${g!.table(now).filter((x) => x.place != null).length}` : quiz?.right ? `${quiz.right} right at trivia` : null;
    return [bot ? "Bot" : one?.id === m.host ? "The host" : null, place].filter(Boolean).join(", ");
  })();
  const said = picked ? s.lines.filter((l) => l.who === picked.id && (!g || g.lines(now).includes(l))) : [];
  const can = (() => {
    const lobby = m.started == null;
    const of = who.filter((w) => w.id !== one?.id && w.line === "here" && !w.out && (lobby ? !!picked && w.came < picked.came : at - w.came >= FRESH_MS));
    return { of: of.length, not: of.length < 3 ? "Too few of you have been here long enough" : !of.some((w) => w.id === s.me) ? "It’s for whoever was here before them" : null };
  })();
  const sheet = one && picked && (
        <Person
          key={picked.id}
          open={open}
          bot={bot}
          night={night}
          w={picked}
          onClose={() => {
            // Back to the list they were found on.
            if (one.back) (setTab(one.back.tab), setLobbyList(one.back.list));
            setOne(null);
          }}
          line={standing || lineOf(picked, at, room)}
          onReport={() => (link.send({ k: "report", who: picked.id, ...(one.line != null && { line: one.line }) }), mute(picked.id, true), setReported((x) => new Set([...x, picked.id])))}
          reported={reported.has(picked.id)}
          host={host}
          isHost={picked.id === m.host}
          hostName={hostName}
          said={said.map((l) => ({ text: l.text, when: at - l.t < 60_000 ? "Just now" : `${Math.floor((at - l.t) / 60_000)} min ago` }))}
          hidden={hidden.has(picked.id)}
          can={can}
          onHide={() => mute(picked.id, !hidden.has(picked.id))}
          onHush={() => (link.send({ k: "hush", who: picked.id, on: !picked.hush }), setOne(null))}
          onOut={() => (link.send({ k: "out", who: [picked.id] }), setOne(null))}
          onVote={() => (link.send({ k: "vote", who: picked.id, ...(one.line != null && { line: one.line }) }), setOne(null))}
        />
  );
  const pickId = (id: string) => {
    if (id === YOU || id === s.me) return setSheet2("night");
    setOne({ id, back: { tab, list: lobbyList } });
    setTab(null);
    setLobbyList(null);
  };
  const pick = (w: Who) => pickId(w.id);
  const asking = g?.asking(now) ?? null;
  const ended1 = !!g?.finished && (!where.is || results || closed);

  return (
    <LeagueContext value={league}>
    <FacesContext value={faces}>
      <MeContext value={seenAs}>
      <CrownContext value={crowns}>
      <AskingContext value={g?.up?.phase === "ask"}>
      <GifsContext value={!open}>
      <ShirtsContext value={shirts}>
      <div data-room={code} data-way={link.way} data-behind={Math.round(g?.behind ?? 0)} className="relative h-[100dvh] min-h-[520px] overflow-hidden">
        {g && !ended1 && where.is && where.away && <Covered w={where.is} onLeave={leave} />}
        {g && !ended1 && !where.away && (
          <Game
            game={g}
            now={now}
            me={seenAs}
            trouble={link.way === "lost" ? "signal" : r.trouble}
            day={gameDay(g.facts.starts ?? now, now)}
            onLeave={leave}
            room={{
              ...(where.is && ((w) => ({
                at: (x) => <Top w={w} x={x} n={inIt.length} onWho={() => setTab("here")} onLeave={leave} onResults={() => setResults(true)} />,
                still: g.stoppedAt !== null,
                late: <TalkLate w={w} />,
                gone: <TalkGone w={w} />,
                idle: where.idle,
              }) satisfies Partial<RoomParts>)(where.is)),
              top: couchLine(),
              code: its && <Code code={its} hid={covered} onOpen={() => setLetters(true)} />,
              behind: (
                <button type="button" data-tv onClick={() => setBehind(true)} className="relative underline underline-offset-2 after:absolute after:-inset-x-2 after:-inset-y-3 after:content-['']">
                  {g.behind ? `${g.behind} s behind` : "Live"}
                </button>
              ),
              // Live there's nothing to hurry on: who's here is a tap under the points, as it is for everybody.
              bar: host && m.game.mode === "back" ? <HostBar here={inIt.length} lost={who.filter((w) => seenOf(w, at).line === "lost").length} asks={s.asks.length} g={g} onPeople={() => setTab("here")} /> : undefined,
              // One that couldn't wait has the place to itself, on a phone without the height for both.
              tile: half?.card && !(card && roomFor() < 710) ? { key: half.card.key, wide: half.card.phase !== "title" && half.card.phase !== "crown", body: <HalfTile key={half.card.key} z={half.card} g={g} now={now} names={names} /> } : null,
              row: half?.row && <HalfRowLine key={s.quiz?.rounds?.length} row={half.row} names={names} me={s.me} onAnother={() => g.another()} />,
              column: <Column g={g} now={now} names={names} lines={lines} joined={joined} unsaid={link.unsaid} taps={link.held} crowned={half?.line ?? null} fans={reddit ? fans : null} onMan={ball ? (man) => setSheet2({ man }) : undefined} onOne={(id, line) => id !== s.me && setOne({ id, line })} />,
              foot: (
                <div data-foot className="relative z-20 flex-none border-t border-border bg-background px-4 pb-[calc(env(safe-area-inset-bottom,0px)+10px)] pt-2">
                  <Say {...saying} roomy>
                    {asking && <AskButton a={asking} onOpen={() => setAsks(true)} />}
                    {subs.length > 0 && <FromFans subs={subs} fans={fans} onFans={hear} />}
                  </Say>
                  {asking && <AskSheet g={g} a={asking} now={now} open={asks} names={names} me={s.me} onClose={() => setAsks(false)} />}
                </div>
              ),
              by: (a) => askedBy(g, a, names),
              asking: asking && askClock(asking, names),
              card: <Over card={card} />,
              onTable: () => setTab("points"),
              onScore: ball ? () => setSheet2("teams") : undefined,
              onNight: () => setSheet2("night"),
              asks: numbers ? (a) => ({ button: <ChartButton on={chart} onClick={() => setCharted(!chart)} />, body: chart && <BehindRows a={a} n={numbers} g={g} /> }) : undefined,
              of: g.playing(now),
            }}
          />
        )}
        {g && ended1 && <End game={g} now={now} me={seenAs} next={null} note={((o) => o && `${o.names.length > 2 ? `${o.names.length} phones have` : `${o.names.join(" and ")}’s phone${o.names.length > 1 ? "s have" : " has"}`} no signal. The points could still change till ${new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(o.until)}`)(g.outstanding(now))} onAgain={done} onDoor={done} along={along} keep={<>{!open && <KeepLine code={code} me={seenAs} />}{couchLine(true)}</>} talk={<Goodnight still={open ? who.filter((w) => seenOf(w, at).line === "here").length : undefined} shut={closed ? "This lobby’s closed. Thanks for playing" : undefined} names={names} lines={lines} me={s.me} saying={saying} onOne={(id, line) => setOne({ id, line })} />} />}
        {!g && m.started != null && !r.ready && <Waiting away={r.away} teams={m.game.teams} onDoor={leave} />}
        {(!g || (m.started != null && at < m.started + 900)) && !g?.finished && (!m.started || at < m.started + 900) && (
          <div className={g ? "pointer-events-none absolute inset-0 z-40" : "absolute inset-0"}>
            {open ? <OpenLobby letters={its} onLetters={() => setLetters(true)} onMe={() => setFacing(true)} read={read} r={r} who={[...inIt.filter((w) => w.id === s.me), ...inIt.filter((w) => w.id !== s.me)]} hidden={hidden} saying={saying} card={card} along={before && <AlongRow p={playable} />} onPeople={() => setLobbyList("people")} onOne={(w) => w.id !== s.me && setOne({ id: w.id })} onTalk={() => setLobbyList("talk")} onLeave={leave} /> : <Lobby onMe={() => setFacing(true)} read={read} elsewhere={elsewhere} along={before && <AlongLine p={playable} className="mb-2.5" />} r={r} who={[...inIt.filter((w) => w.id === s.me), ...inIt.filter((w) => w.id !== s.me)]} hidden={hidden} saying={saying} card={card} onPeople={() => setLobbyList("people")} onOne={(w) => w.id !== s.me && setOne({ id: w.id })} onTalk={() => setLobbyList("talk")} onLeave={leave} onEnd={end} onTv={m.game.mode === "live" && !asked ? (late) => (answered(), late && (g ? g.setBehind(LATE_S, Date.now()) : (writeRoom(code, { mine: { ...readRoom(code).mine, behind: LATE_S } }), link.send({ k: "behind", s: LATE_S })))) : null} />}
          </div>
        )}
        {link.way === "lost" && !g && (
          <p role="status" data-lost className="gl-in absolute inset-x-4 top-[calc(70px+env(safe-area-inset-top,0px))] z-50 rounded-[3px] bg-plate px-3.5 py-3 text-row font-semibold text-plate-foreground shadow-[var(--plate-shadow)]">
            No signal. Your place is kept, and it’s trying again
          </p>
        )}
        {g && (
          <>
            <NightSheet elsewhere={elsewhere} along={along} open={tab != null} tab={tab ?? "points"} onTab={setTab} onClose={() => setTab(null)} g={g} now={now} me={seenAs} room={room} host={host} fresh={open ? [] : fresh} onOne={pick} onId={pickId} onOutAll={() => (link.send({ k: "out", who: fresh.map((w) => w.id) }), setTab(null))} onEnd={() => (end(), setTab(null))} onWatching={m.game.mode === "live" && !where.is ? () => (setTab(null), setBehind(true)) : undefined} letters={where.is && its ? <LettersRow code={its} teams={gameLine(m.game.teams)} /> : null} onStats={where.is ? () => (setTab(null), setSheet2("teams")) : undefined} />
            <PlayerSheet id={sheet2 && typeof sheet2 === "object" ? sheet2.man : null} n={numbers} g={g} onClose={() => setSheet2(null)} />
            <TeamsSheet open={sheet2 === "teams"} n={numbers} g={g} box={r.box} behind={g.behind > 0} onClose={() => setSheet2(null)} />
            <YourNight open={sheet2 === "night"} g={g} now={now} colour={mine?.colour ?? "#f2804b"} onClose={() => setSheet2(null)} />
            <BehindSheet open={behind} onClose={() => setBehind(false)} g={g} />
          </>
        )}
        {its && (g || open) && <CodeSheet code={its} teams={gameLine(m.game.teams)} open={letters} onClose={() => setLetters(false)} hid={covered} onHide={open ? undefined : setCovered} />}
        <Sheet open={lobbyList === "people"} onClose={() => setLobbyList(null)} title={`${inIt.length} here`} line={host ? "Tap someone for what they’ve said, or to remove them" : undefined}>
          <Everyone room={room} fresh={open ? [] : fresh} onOne={pick} onYou={m.started == null ? () => (setLobbyList(null), setFacing(true)) : undefined} onOutAll={host ? () => link.send({ k: "out", who: fresh.map((w) => w.id) }) : undefined} />
          {/* (A private one's are with the rest of what's its host's: Your private room.) */}
          {open && elsewhere}
        </Sheet>
        <Sheet open={lobbyList === "talk"} onClose={() => setLobbyList(null)} title="The talk" line={lines.length || joined.length ? "It carries on into the game" : undefined}>
          <Talk lines={lines} joined={joined} names={names} me={s.me} at={at} onOne={pick} />
        </Sheet>
        <Leaving open={going} onClose={() => setGoing(false)} next={others.filter((w) => w.line === "here").sort((a, b) => a.came - b.came)[0]?.name ?? null} others={others.map((w) => w.name)} on={m.started != null} onLeave={out} onEnd={end} />
        {sheet}
        {facing && mine && me && !g && m.started == null && <YourFace link={link} mine={mine} me={me} onMe={onMe} onClose={() => setFacing(false)} />}
        {here && !open && <GifSheet open={gifs} me={here} onClose={() => setGifs(false)} onSend={(x) => link.say(x)} />}
      </div>
      </ShirtsContext>
      </GifsContext>
      </AskingContext>
      </CrownContext>
      </MeContext>
    </FacesContext>
    </LeagueContext>
  );
}

const lineOf = (w: Who, at: number, room: Room) => {
  const s = seenOf(w, at, { missed: room.missed(w.id), lobby: room.lobby });
  const m = Math.floor((at - w.came) / 60_000);
  return s.line === "here" || s.line === "quiet" ? `Came in ${m < 1 ? "just now" : `${m} min ago`}${s.words ? `. ${s.words}` : ""}` : s.words;
};

/** Everything that's been said, and who by, with who came in and when among it: a tap on a line is who they are. */
function Talk({ lines, joined, names, me, at, onOne }: { lines: { id: number; who: string; text: string; t: number }[]; names: ReadonlyMap<string, Who>; me: string; at: number; joined: Joined[]; onOne: (w: Who) => void }) {
  if (!lines.length && !joined.length) return <p className="text-body text-muted-foreground">Nobody&rsquo;s said anything yet.</p>;
  return (
    <ol data-talk={lines.length} className="flex flex-col gap-1.5">
      {[...lines.map((l) => ({ t: l.t, l, j: null })), ...joined.map((j) => ({ t: j.t, l: null, j }))].sort((a, b) => a.t - b.t).map(({ l, j }) => {
        if (j) return <CameIn key={j.key} j={j} className="px-2.5 py-1" />;
        const w = names.get(l.who);
        if (!w) return null;
        const you = l.who === me;
        return (
          <li key={l.id}>
            <button type="button" disabled={you} onClick={() => onOne(w)} className={`flex w-full items-start gap-2.5 rounded-[4px] px-2.5 py-2 text-left focus-visible:outline-2 focus-visible:outline-foreground ${you ? "chosen" : "bg-background"}`}>
              <Pet id={you ? "you" : l.who} size={30} />
              <span className="min-w-0">
                <span className="flex items-baseline gap-2 leading-none">
                  <b className="text-body-small font-bold">{you ? "You" : w.name}</b>
                  <small className="text-detail text-muted-foreground">{at - l.t < 60_000 ? "Just now" : `${Math.floor((at - l.t) / 60_000)} min ago`}</small>
                </span>
                <span className="mt-1 block text-body leading-[1.3] [overflow-wrap:anywhere]">
                  <Words>{l.text}</Words>
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

// ---- the way in, and out ----

export function Shell({ children, teams, data }: { children: ReactNode; teams?: [string, string][]; data: string }) {
  return (
    <main data-page={data} className="dark relative isolate flex min-h-[100svh] flex-col justify-end overflow-hidden bg-[#06080c] px-4 pb-[calc(28px+env(safe-area-inset-bottom,0px))] pt-14 text-white">
      <span aria-hidden className="absolute inset-x-0 top-0 -z-10 block h-[460px]">
        {teams && <Fields sides={teams.map((t) => ({ name: t[0], color: t[1] || null }))} lit="both" />}
        <span className="absolute inset-0 block bg-[linear-gradient(180deg,rgba(6,8,12,.2),#06080c)]" />
      </span>
      {children}
    </main>
  );
}
export const Quiet = ({ children, onClick, data }: { children: ReactNode; onClick: () => void; data?: string }) => (
  <button type="button" data-quiet={data} onClick={onClick} className="nd-press mt-1.5 h-12 w-full rounded-[3px] bg-white/[.14] text-row font-bold focus-visible:outline-2 focus-visible:outline-white">
    {children}
  </button>
);
/** The same game without the room: whatever kept them out of it, there's a night to be had. */
function Own({ code, onAlone }: { code: string; onAlone: (game: GameOn, mode: "live" | "back") => void }) {
  const [game] = useState(() => readRoom(code).game ?? null);
  return game && <Bar data="audience" title="Play it on your own" line="The same questions, against four bots" onClick={() => onAlone(game, game.mode)} end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} />;
}
export function Page({ title, line, act, onAct, onDoor, teams, more }: { title: string; line: string; act?: string; onAct?: () => void; onDoor: () => void; teams?: [string, string][]; more?: ReactNode }) {
  return (
    <Shell data={title} teams={teams}>
      <h1 className="type-title gl-54">{title}</h1>
      <p className="gl-20 mb-6 mt-3 font-semibold leading-snug">{line}</p>
      {act && <Bar data="act" title={act} onClick={onAct} end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} />}
      {more}
      <Quiet data="door" onClick={() => onDoor()}>
        See other games
      </Quiet>
    </Shell>
  );
}

/** Between the tap and the room: a moment, or the one thing it needs. */
function GettingIn({ r, code, me, onMe, onDoor, onAlone, onParty }: { onParty?: () => void; r: ReturnType<typeof useRoom>; code: string; me: Me | null; onMe: (m: Me) => void; onDoor: () => void; onAlone: (game: GameOn, mode: "live" | "back") => void }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setSlow(true), 6_000);
    return () => window.clearTimeout(id);
  }, []);
  const why = r.link.no?.k === "join" ? r.link.no.why : null;
  const bad = why && NAMES[why];
  if (bad)
    return (
      <Shell data="name" teams={readRoom(code).game?.teams}>
        <h1 className="type-title gl-54">{bad}</h1>
        <form
          className="mt-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (me) writeMe(me);
            if (me) r.rename(me);
          }}
        >
          <MeRow me={me} onMe={onMe} bad />
          <div className="mt-2">
            <Bar type="submit" data="play" title="Play" line={onParty ? gameLine(readRoom(code).game?.teams ?? []) : `Into ${code}`} end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} />
          </div>
        </form>
        <Quiet onClick={() => onDoor()}>Not now</Quiet>
      </Shell>
    );
  const { game: at, host: whose } = readRoom(code);
  const own = <Own code={code} onAlone={onAlone} />;
  if (onParty && why === "house") return <NoSeat why="house" game={at ?? null} onAgain={() => location.reload()} onParty={onParty} onAlone={onAlone} onDoor={onDoor} />;
  if (why === "full") return <Page teams={at?.teams} title="It’s full" line="Everybody it holds is in. You can still play the same game." more={own} onDoor={onDoor} />;
  if (why === "shut")
    return (
      <Page
        teams={at?.teams}
        title="Not just now"
        line={`${whose || "The host"} isn’t letting new people in. Give them a shout, then try again.`}
        more={
          <>
            {own}
            <Quiet data="again" onClick={() => location.reload()}>
              Try again
            </Quiet>
          </>
        }
        onDoor={onDoor}
      />
    );
  if (why === "wait" && !onParty) return <Page teams={at?.teams} title="It isn’t open yet" line="Whoever started it is on their way in. Try again in a moment." act="Try again" onAct={() => location.reload()} onDoor={onDoor} />;
  return (
    <Shell data="joining" teams={at?.teams}>
      <h1 className="type-title">
        <Fit max={onParty ? 64 : 104}>{onParty ? gameLine(at?.teams ?? []) : code}</Fit>
      </h1>
      <p role="status" className="gl-22 mt-3 font-bold">
        {slow ? "It’s taking a while. It keeps trying" : "Getting you in"}
      </p>
      {slow && (
        <Quiet data="door" onClick={() => onDoor()}>
          Play something else
        </Quiet>
      )}
    </Shell>
  );
}

/** Not in it: waiting for the host, turned away, or taken out. Said once, kindly, with one way to ask. */
function Outside({ r, onDoor, onAlone }: { r: ReturnType<typeof useRoom>; onDoor: () => void; onAlone: (game: GameOn, mode: "live" | "back") => void }) {
  const y = r.link.s.you!;
  const teams = readRoom(r.link.code).game?.teams;
  const host = y.host || "The host";
  if (y.at === "asking")
    return (
      <Shell data="asking" teams={teams}>
        <span className="gl-land mb-4 block self-start">
          <Pet id="you" size={76} />
        </span>
        <h1 className="type-title gl-54">Waiting for {host}</h1>
        <p role="status" className="gl-20 mb-6 mt-3 font-semibold leading-snug">
          {host}’s been asked to let you in. Keep this open: if it’s a yes, you’re in.
        </p>
        <Quiet data="door" onClick={() => onDoor()}>
          Play something else
        </Quiet>
      </Shell>
    );
  if (y.at === "refused") return <Page teams={teams} title={`${host} said no`} line="You can still play the same game." more={<Own code={r.link.code} onAlone={onAlone} />} onDoor={onDoor} />;
  return (
    <Shell data="out" teams={teams}>
      <span className="mb-4 block self-start">
        <Pet id="you" size={76} />
      </span>
      <h1 className="type-title gl-44 leading-none">You’re out of {host}’s watch along</h1>
      <p className="mt-3 text-body leading-snug text-white/90">{y.by === "vote" ? "It was put to a vote, just for tonight." : `${host}’s taken you out, just for tonight.`} Your points are kept if you’re let back in.</p>
      <div className="mb-6 mt-4 flex min-h-12 items-center">
        {y.asked ? (
          <p role="status" data-asked={y.no ? "no" : "yes"} className="gl-in text-body font-bold">
            {y.no ? `${host} said not tonight.` : `${host}’s been asked. If it’s a yes, you’re back in.`}
          </p>
        ) : (
          <button type="button" data-ask-back onClick={() => r.link.ask()} className="nd-press h-12 rounded-[3px] px-4 text-row font-bold outline-1 -outline-offset-1 outline-white/60 focus-visible:outline-2 focus-visible:outline-white">
            Ask {host} to let you back in
          </button>
        )}
      </div>
      <Quiet data="door" onClick={() => onDoor()}>
        Start your own, or play alone
      </Quiet>
    </Shell>
  );
}

/** It's on, and this phone hasn't the game yet. */
function Waiting({ away, teams, onDoor }: { away: boolean; teams: [string, string][]; onDoor: () => void }) {
  return (
    <div className="absolute inset-0 z-30">
      <Shell data="game-away" teams={teams}>
        <h1 className="type-title gl-54">{away ? "The game isn’t coming through" : "Getting the game"}</h1>
        <p role="status" className="gl-20 mb-6 mt-3 font-semibold leading-snug">{away ? "Its plays come from ESPN, and ESPN isn’t answering. Your place is kept, and it keeps trying." : "One moment."}</p>
        {away && (
          <Quiet data="door" onClick={() => onDoor()}>
            Play something else
          </Quiet>
        )}
      </Shell>
    </div>
  );
}
