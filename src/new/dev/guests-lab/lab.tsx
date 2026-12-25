"use client";

// The guests round's lab (docs/design-round/guests-shape.md): the watch party's door from the link to the end, on a real game's plays and the
// app's own calls and points, with a made-up room. Local development only; nothing here is kept or sent.
//   /welcome/guests-lab?f=<frame>&n=4|12|25|61|100[&play=1][&k=<which call>]
//   the door        front front-new front-code front-quiet front-few front-pick root · tonight tonight-wed tonight-host find-show find-later find-none find-team mine-show · tonight · mine mine-guest mine-changed mine-tools mine-hidden · now now-quiet now-replay now-landing now-second · pub-busy pub-quiet pub-call pub-dead pub-joined pub-line pub-type pub-gate · front-bad front-wrong front-full front-shut front-ask front-asked front-early audience · again again-in reopens gone
//   the party   lobby said count · ask mine closed result back talk talk-inside talk-sent table
//   the host    host host-count host-play line burst
//   what's played   what what-live what-show season-page season-ask host-game lobby-game how [&g=blind|turns|squares|sheet|home|bingo]
//   a draft in it   blind blind-in blind-late reveal draft-film · turns turns-first turns-yours turns-gone turns-over · night-draft night-turns night-points night-teams night-over night-over-teams late-turns
//   who's here      who who-host who-shut who-flood who-away who-lobby ending · person person-host person-sam person-lost person-ask person-voted person-pub
//                   removed vote vote-said vote-host voted-out voted-kept vote-film out-host out-vote out-asked out-no asks-in asks-back · keys-lobby host-back
//   a show's night: glass-lab.tsx (g-*); round it, and your own games in a party: show-lab.tsx (sh-*, my-*, rd-*) · front-show
//   the lobby talks     chat chat-host chat-show chat-list chat-who chat-who-guest chat-on
//   trivia, rooting     quiz-root quiz quiz-over quiz-host · crown crown-table · root-td root-td-other
//   who can be picked   pos-row pos-row-open pos-turns pos-lobby pos-blind pos-reveal pos-reveal-all
//   a game's link   text card ask early turning behind picked picked-inside later taken solo · email mailed saved saved-solo watched right wrong season · for-one for-any
//   a draft         seat asked seated let-in full-draft beside backing
//   the end     podium night offer yes end (the whole page) [&c=0..3: which channel]
import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MotionConfig } from "motion/react";
import { Sheet } from "../../ui/sheet";
import { Landing } from "../../welcome/landing";
import { End, Offer, Podium } from "./end";
import { ShowGate } from "./board";
import { Blind, BlindNight, Reveal, Turns, yourThree } from "./drafting";
import { blindTeams, canSay, draftAt, needs, teamsFrom, turnsOf, without, type GameId } from "./games";
import { AsksBack, AsksIn, CameLate, HostBack, NightSheet, Person, Removed, TakenOut, VoteCard, VoteDone, type Tab } from "./people";
import { SeasonAsk } from "./playing";
import { DeskPublic } from "./desk";
import { Audience, Front, Gone, Now, Public, publicOf, Reopens } from "./front";
import { Lobby } from "./lobby";
import { talkOf } from "./lobby-talk";
import { AskPage, Card, Email, HowItWent, Invite, Mailed, Saved, Text, Watched, type Ask } from "./ask";
import { Back, Beside, HasItsPeople, LetIn, Seat, Waiting } from "./draft";
import { Play, RoomTable, type Phase } from "./play";
import type { PointCall } from "@/lib/sports/call-points";
import { Burst, Line, Save } from "./sheets";
import { answersOf, lookOf, ordinal, roomOf, tableAt, type Guest, type Night } from "./night";
import { Crowned } from "./pet";
import { fromStats } from "./trivia";
import { Bits, RootTalk, Say } from "./rooting";
import { isShowFrame, ShowFrame } from "./show-lab";
import { GlassFrame, isGlassFrame } from "./glass-lab";
import type { Look } from "./night-row";
import { isShelfFrame, ShelfFrame } from "./shelf-lab";
import "./guests.css";

const CODE = "KQRM";

/** The faces the app's own parts read (the home read, data.ts): this room's, one animal each as far as they go. */
function useFacesOf(room: Guest[]) {
  const qc = useQueryClient();
  useMemo(() => {
    const you = room.find((g) => g.you)!;
    qc.setQueryData(["new-design", "home"], { user: { id: you.id, name: you.name, face: `animal:${lookOf(you.id).animal}`, colour: lookOf(you.id).colour }, couches: [{ id: "lab", name: "Lab", members: [...room.slice(0, 48).map((g) => ({ userId: g.id, name: g.name, face: `animal:${lookOf(g.id).animal}`, colour: lookOf(g.id).colour }))] }], shows: [], couchShows: [] });
    qc.setQueryDefaults(["new-design", "home"], { staleTime: Infinity });
  }, [qc, room]);
}

export function GuestsLab() {
  const q = useSearchParams();
  const night = useQuery({ queryKey: ["guests-lab"], queryFn: async () => (await fetch("/welcome/guests-lab/night")).json() as Promise<Night>, staleTime: Infinity });
  const n = Math.max(3, Number(q.get("n") ?? 61));
  const asHost = /^(host|who-host|who-shut|burst|person-host|vote-host|removed|asks-back|asks-in|who-flood|ending|what|season-page|pos-row|pos-turns|chat-host|chat-who$)/.test(q.get("f") ?? "");
  const room = useMemo(() => roomOf(n, asHost), [n, asHost]);
  useFacesOf(room);
  return (
    <MotionConfig reducedMotion="user">
      {night.data ? (
        <div data-ready={q.get("f") ?? "lobby"}>
          <Frame night={night.data} room={room} />
        </div>
      ) : (
        <div className="h-[100svh] bg-[#06080c]" />
      )}
    </MotionConfig>
  );
}

const ASKS = ["ask", "early", "turning", "behind", "picked", "later", "taken"];
/** The season's end for six: who won it, and where she came. */
const SEASON: [id: string, name: string, right: number][] = [["g:riley", "Riley", 4], ["g:you", "Grandma", 3], ["g:conor", "Conor", 2], ["g:joanna", "Joanna", 2], ["g:casey", "Casey", 1], ["g:sam", "Sam", 0]];

/** A game's link and a draft: one page each. */
function linkPage(f: string, film: boolean) {
  if (ASKS.includes(f)) return <AskPage way={f as Ask} film={film} />;
  switch (f) {
    case "picked-inside": return <AskPage way="picked" inside />;
    case "solo": return <AskPage way="ask" solo film={film} />;
    case "saved": return <Saved />;
    case "saved-solo": return <Saved solo />;
    case "text": return <Text />;
    case "card": return <Card big />;
    case "email": return <Email />;
    case "mailed": return <Mailed />;
    case "watched": return <Watched />;
    case "right": return <HowItWent right />;
    case "wrong": return <HowItWent right={false} />;
    case "for-one": return <Invite who="one" />;
    case "for-any": return <Invite who="any" />;
    case "season": {
      const table = SEASON.map(([who, name, n], i) => ({ who, name, you: who === "g:you", bank: n, right: n, of: 13, place: i + 1 }));
      return <div className="dark text-white"><Podium table={table} room={table.map((r) => ({ id: r.who, name: r.name, you: r.you, side: 0 as const }))} me={table[1]} film={film} what="the season" unit="right" /></div>;
    }
    case "seat": return <Seat />;
    case "asked": return <Waiting seated={false} />;
    case "seated": return <Waiting seated />;
    case "let-in": return <LetIn />;
    case "full-draft": return <HasItsPeople />;
    case "beside": return <Beside />;
    case "backing": return <Back />;
    default: return null;
  }
}

/** From the address to playing (front.tsx). */
function doorPage(f: string, film: boolean, night: Night, room: Guest[], here?: number) {
  const front = (more: Partial<Parameters<typeof Front>[0]> = {}) => <Front night={night} room={room} film={film} {...more} />;
  switch (f) {
    case "front": return front();
    case "front-new": return front({ known: false });
    case "front-code": return front({ typed: "KQRM" });
    case "front-code-new": return front({ typed: "KQRM", known: false });
    case "front-bad": return front({ typed: "KQRM", taken: true });
    case "front-wrong": return front({ typed: "KQRX" });
    case "front-full": return front({ typed: "BTRX" });
    case "front-ask": return front({ typed: "MWTX" });
    case "front-asked": return front({ typed: "MWTX", waiting: true });
    case "front-show": return front({ typed: "TKHP" });
    case "front-shut": return front({ typed: "DWNF" });
    case "front-early": return front({ typed: "WRZH" });
    case "audience": return <Audience night={night} />;
    case "front-quiet": return front({ quiet: true });
    case "front-few": return front({ few: true });
    case "root": return <>{front()}<div data-root><div className="dark bg-background px-4 pt-14 text-foreground"><h2 className="type-title gl-44 whitespace-nowrap">Or a whole season</h2><p className="gl-20 mt-3 font-semibold leading-snug">Any show or sport, with your own people, for as long as it runs.</p></div><Landing signedIn={false} /></div></>;
    case "front-pick": return front({ picking: true });
    case "tonight": return front({ at: "tonight" });
    case "tonight-wed": return front({ at: "tonight", wednesday: true });
    case "tonight-host": return front({ at: "tonight", signed: true });
    case "find-show": return front({ at: "tonight", wednesday: true, find: "surv" });
    case "find-later": return front({ at: "tonight", find: "surv" });
    case "find-none": return front({ at: "tonight", find: "yellowstone" });
    case "find-team": return front({ at: "tonight", find: "kings" });
    case "mine-show": return <Lobby night={night} room={room} name="Theo" host n={here} show />;
    case "mine": return <Lobby night={night} room={room} name="Theo" host film={film} n={here} />;
    case "mine-guest": return <Lobby night={night} room={room} name="Theo" film={film} n={here} />;
    case "mine-changed": return <Lobby night={night} room={room} name="Theo" n={here} changed show />;
    case "mine-far": return <Lobby night={night} room={room} name="Theo" n={here} far />;
    case "mine-tools": return <Lobby night={night} room={room} name="Theo" host n={here} tools />;
    case "now": return <Now night={night} n={38} film={film} />;
    case "now-landing": return <Now night={night} n={38} still="landing" />;
    case "now-quiet": return <Now night={night} n={here ?? 4} bots={7 - (here ?? 4)} />;
    case "now-replay": return <Now night={night} n={1} bots={6} replay />;
    case "now-second": return <Now night={night} n={12} still="landing" second />;
    case "pub-busy": return <Public night={night} n={50} script="busy" at={102} film={film} />;
    case "pub-quiet": return <Public night={night} n={50} script="quiet" at={62} />;
    case "pub-call": return <Public night={night} n={50} script="now" at={101} asking />;
    case "pub-dead": return <Public night={night} n={3} bots={4} script="dead" at={52} />;
    case "pub-joined": return <Public night={night} n={31} script="joined" at={52} />;
    case "pub-line": return <><Public night={night} n={50} script="busy" at={102} /><Line g={publicOf(50)[10]} open text="LEFT SIDE" /></>;
    case "pub-gate": return <ShowGate />;
    case "pub-type": return <><Public night={night} n={50} script="busy" at={102} /><Save state="both" title="To type here, sign in once" line="Playing doesn’t need it. Your points come with you." name="Theo" /></>;
    case "again": return <Offer joined={false} start={0} again />;
    case "again-in": return <Offer joined={false} start={0} again inAlready />;
    case "reopens": return <Reopens />;
    case "gone": return <Gone />;
    default: return null;
  }
}

/** A room as its host set it: what's played, both drafts, who's here, and what's done about somebody (people.tsx, playing.tsx, drafting.tsx). */
function roomPage(f: string, film: boolean, night: Night, room: Guest[], calls: PointCall[], k: number, q: URLSearchParams) {
  const n = room.length;
  const by = (name: string) => room.find((g) => g.name === name) ?? room[2];
  const tuna = by("BigTuna");
  const here = canSay(room);
  const table = tableAt(calls, k);
  /** Where somebody stands, under their name. */
  const stands = (g: Guest, since = "Here since it started") => ((r) => `${since}. ${r?.place ? `${ordinal(r.place)}, with ${r.bank}` : ""}`)(table.find((r) => r.who === g.id));
  const lobby = (more: Partial<Parameters<typeof Lobby>[0]> = {}) => <Lobby night={night} room={room} pre {...more} />;
  const teams = blindTeams(night, room, yourThree(night));
  const end = night.plays.length - 1;
  const play = (more: Partial<Parameters<typeof Play>[0]> = {}) => (
    <div className="relative h-[100svh]">
      <Play night={night} room={room} calls={calls} k={k} phase="watch" code={CODE} {...more} />
    </div>
  );
  const sheet = (tab: Tab, more: Partial<Parameters<typeof NightSheet>[0]> = {}, under: Partial<Parameters<typeof Play>[0]> = {}) => (
    <>
      {play({ host: more.host, draft: more.draft, ...under })}
      <NightSheet open onClose={() => {}} tab={tab} night={night} room={room} calls={calls} k={k} {...more} />
    </>
  );
  const person = (g: Guest, more: Partial<Parameters<typeof Person>[0]> = {}, line = stands(g)) => (
    <>
      {play({ host: more.host })}
      <Person g={g} line={line} here={here} {...more} />
    </>
  );
  const now = draftAt(night, teams, night.calls[k].i);
  switch (f) {
    // What are we playing?
    case "what": return lobby({ host: true, picking: "game" });
    case "what-live": return <Lobby night={night} room={room} host picking="game" />;
    case "what-show": return lobby({ host: true, show: true, picking: "game" });
    case "season-page": return lobby({ host: true, picking: "season" });
    case "season-ask": return <>{lobby()}<SeasonAsk /></>;
    case "host-game": return lobby({ host: true, game: (q.get("g") as GameId) ?? "blind" });
    case "lobby-game": return lobby({ game: (q.get("g") as GameId) ?? "blind" });
    // The lobby talks.
    case "chat": return lobby({ talk: true, film });
    case "chat-host": return lobby({ talk: true, film, host: true, answered: true });
    case "chat-show": return lobby({ talk: true, show: true, pre: false });
    case "chat-list": return lobby({ talk: true, chatOpen: true });
    case "chat-who": return lobby({ talk: true, host: true, about: "BigTuna" });
    case "chat-who-guest": return lobby({ talk: true, about: "BigTuna" });
    case "chat-on": return play({ k: 0, at: 1, before: talkOf([room.find((g) => g.you)!, ...room.filter((g) => !g.you)], false).filter((x) => x.who !== tuna.id).slice(-5) });
    // Trivia while you wait, who you're rooting for, and the crown.
    case "quiz-root": return lobby({ quiz: fromStats(night.pool, night.stats), quizAt: 0, film });
    case "quiz": return lobby({ quiz: fromStats(night.pool, night.stats), quizAt: 5, root: 1, film, talk: q.get("chat") === "1" });
    case "quiz-over": return lobby({ quiz: fromStats(night.pool, night.stats), quizAt: 5, quizOver: true, root: 1 });
    case "quiz-host": return lobby({ quiz: fromStats(night.pool, night.stats), quizAt: 5, root: 0, host: true });
    case "crown": return <Crowned.Provider value={new Set([by("Priya").id])}>{play()}</Crowned.Provider>;
    case "crown-table": return <Crowned.Provider value={new Set([by("Priya").id])}>{sheet("points")}</Crowned.Provider>;
    case "root-td":
    case "root-td-other": return <Scored night={night} room={room} calls={calls} mine={f === "root-td" ? 1 : 0} />;
    case "pos-row": return lobby({ host: true, game: "blind", picking: "game" });
    case "pos-row-open": return lobby({ host: true, game: "blind", picking: "game", out: ["QB"], who: true });
    case "pos-turns": return lobby({ host: true, game: "turns", picking: "game", out: ["QB"], who: true });
    case "pos-lobby": return lobby({ game: "blind", out: ["QB"] });
    case "pos-blind": return <Blind night={without(night, ["QB"])} room={room} picked={yourThree(night).slice(0, 2)} says="No quarterbacks" />;
    case "pos-reveal": return <NoQb night={night} room={room} film={film} />;
    case "how": return lobby({ game: (q.get("g") as GameId) ?? "blind", picking: "how" });
    // The drafts.
    case "blind": return <Blind night={night} room={room} picked={yourThree(night).slice(0, 2)} />;
    case "blind-in": return <Blind night={night} room={room} picked={yourThree(night)} locked />;
    case "blind-late": return <Blind night={night} room={room} late />;
    case "reveal": return <Reveal night={night} room={room} teams={teams} film={film} />;
    case "draft-film": return <DraftFilm night={night} room={room} calls={calls} />;
    case "turns": return <Turns night={night} room={room} from={Math.min(5, n + 1)} list={["Corum", "Pickens"].map((x) => night.pool.find((p) => p.name === x)!.id)} film={film} />;
    case "turns-first": return <Turns night={night} room={room} from={0} film />;
    case "turns-yours": return <Turns night={night} room={room} from={3} list={[night.pool.find((p) => p.name === "Corum")!.id]} />;
    case "turns-gone": return <Turns night={night} room={room} from={n > 4 ? 4 : 2} gone={room.filter((g) => !g.you)[n > 4 ? 3 : 2].id} list={yourThree(night).slice(1)} />;
    case "turns-over": return <Turns night={night} room={room} from={99} list={yourThree(night)} />;
    // The night with one going.
    case "night-draft": return play({ draft: now });
    case "night-turns": return play({ draft: draftAt(night, teamsFrom(turnsOf(night, room, yourThree(night))), night.calls[k].i) });
    case "night-points": return sheet("points", { draft: now });
    case "night-teams": return sheet("draft", { draft: now });
    case "night-over": return sheet("points", { draft: draftAt(night, teams, end), over: true, k: calls.length }, { over: true });
    case "night-over-teams": return sheet("draft", { draft: draftAt(night, teams, end), over: true, k: calls.length }, { over: true });
    case "late-turns": return play({ fresh: true, card: <CameLate turns /> });
    // Who's here.
    case "who": return sheet("here");
    case "who-host": return sheet("here", { host: true });
    case "ending": return sheet("here", { host: true, ending: true });
    case "who-shut": return sheet("here", { host: true, join: "ask", type: false });
    case "who-flood": return sheet("here", { host: true, join: "no", type: false, fresh: 14 });
    case "who-away": return sheet("here", { away: true });
    case "who-lobby": return lobby({ people: true });
    // Somebody.
    case "person": return person(tuna);
    case "person-host": return person(tuna, { host: true });
    case "person-sam": return person(by("Sam"), {}, stands(by("Sam"), "The host"));
    case "person-lost": return person(by("Kit"), {}, stands(by("Kit"), "Lost connection, 2 min ago"));
    case "person-ask": return person(tuna, { asking: true });
    case "person-voted": return person(tuna, { voted: true });
    case "person-pub": return <><Public night={night} n={50} script="busy" at={102} /><Person g={publicOf(50)[10]} line="Here since the 2nd quarter. 21st, with 208" here={50} pub /></>;
    case "removed": return play({ host: true, gone: [tuna.id], card: <Removed who={tuna} /> });
    case "vote": return play({ card: <VoteCard who={tuna} by={by("Priya")} here={here} about="You’re all clowns, turn it off" /> });
    case "vote-said": return play({ card: <VoteCard who={tuna} by={by("Priya")} here={here} said="out" /> });
    case "vote-host": return play({ host: true, card: <VoteCard who={tuna} by={by("Priya")} here={here} host about="You’re all clowns, turn it off" /> });
    case "voted-out": return play({ gone: [tuna.id], card: <VoteDone who={tuna} out yes={needs(here) + 1} here={here} /> });
    case "voted-kept": return play({ card: <VoteDone who={tuna} out={false} yes={2} here={here} /> });
    case "vote-film": return <VoteFilm night={night} room={room} calls={calls} k={k} />;
    case "desk": return <DeskPublic />;
    case "out-host": return <TakenOut night={night} by="host" />;
    case "out-vote": return <TakenOut night={night} by="vote" />;
    case "out-asked": return <TakenOut night={night} by="host" asked />;
    case "out-no": return <TakenOut night={night} by="host" asked no />;
    case "asks-in": return play({ host: true, card: <AsksIn who={{ id: "g:ravi", name: "Ravi", side: 0 }} /> });
    case "asks-back": return play({ host: true, gone: [tuna.id], card: <AsksBack who={tuna} /> });
    // The host's gone.
    case "host-back": return play({ host: true, card: <HostBack /> });
    case "keys-lobby": return lobby({ keys: true });
    default: return null;
  }
}

/** A touchdown on two phones: the confetti's only on the one that was rooting for it. */
function Scored({ night, room, calls, mine }: { night: Night; room: Guest[]; calls: PointCall[]; mine: 0 | 1 }) {
  const rams = night.sides[1].id;
  const upTo = night.plays.findIndex((p, i) => i > 60 && (p.score[rams] ?? 0) - (night.plays[i - 1].score[rams] ?? 0) >= 6) + 1;
  const k = Math.max(1, night.calls.findIndex((c) => c.i > upTo) - 1);
  return (
    <Crowned.Provider value={new Set(["g:priya"])}>
      <div className="relative h-[100svh] overflow-hidden">
        <Play night={night} room={room} calls={calls} k={k} upTo={upTo} phase="watch" code={CODE} board={<RootTalk room={room} sides={night.sides} />} say={<Say />} />
        {mine === 1 && <Bits colours={["#ffd100", "#3b74ff", "#f3f6fb"]} />}
      </div>
    </Crowned.Provider>
  );
}

/** The same people with the quarterbacks left out. */
function NoQb({ night, room, film }: { night: Night; room: Guest[]; film: boolean }) {
  const some = useMemo(() => without(night, ["QB"]), [night]);
  const teams = useMemo(() => blindTeams(some, room, yourThree(night)), [some, room, night]);
  return <Reveal night={some} room={room} teams={teams} film={film} />;
}

/** A blind draft from the pick to the game, for its film. */
function DraftFilm({ night, room, calls }: { night: Night; room: Guest[]; calls: PointCall[] }) {
  const [on, setOn] = useState(false);
  if (!on) return <BlindNight night={night} room={room} film onGame={() => setOn(true)} />;
  return (
    <div className="gl-fade relative h-[100svh]">
      <Play night={night} room={room} calls={calls} k={0} at={2} phase="watch" code={CODE} draft={draftAt(night, blindTeams(night, room, yourThree(night)), 1)} />
    </div>
  );
}

/** Somebody asks the room, the room says, and they're out: from their name in the list. */
function VoteFilm({ night, room, calls, k }: { night: Night; room: Guest[]; calls: PointCall[]; k: number }) {
  const tuna = room.find((g) => g.name === "BigTuna")!;
  const you = room.find((g) => g.you)!;
  const [at, setAt] = useState<"play" | "list" | "one" | "vote" | "done">("play");
  const here = canSay(room);
  return (
    <div className="relative h-[100svh]">
      <Play night={night} room={room} gone={at === "done" ? [tuna.id] : []} calls={calls} k={k} phase="watch" code={CODE} onTable={() => setAt("list")} card={at === "vote" ? <VoteCard who={tuna} by={{ ...you, name: "You" }} here={here} said="out" /> : at === "done" ? <VoteDone who={tuna} out yes={needs(here) + 1} here={here} /> : undefined} />
      <NightSheet open={at === "list"} onClose={() => setAt("play")} tab="points" night={night} room={room} calls={calls} k={k} onOne={() => setAt("one")} />
      <Person
        g={tuna}
        open={at === "one"}
        onClose={() => setAt("play")}
        line="Here since it started. 9th, with 189"
        here={here}
        onVote={() => {
          setAt("vote");
          setTimeout(() => setAt("done"), 3200);
        }}
      />
    </div>
  );
}

function Frame({ night, room }: { night: Night; room: Guest[] }) {
  const q = useSearchParams();
  const f = q.get("f") ?? "lobby";
  const film = q.get("play") === "1";
  const calls = useMemo(() => answersOf(night, room), [night, room]);
  const k = Math.min(night.calls.length - 1, Number(q.get("k") ?? 6));
  const play = (phase: Phase, more: Partial<Parameters<typeof Play>[0]> = {}) => (
    <div className="relative h-[100svh]">
      <Play night={night} room={room} calls={calls} k={k} phase={phase} code={CODE} {...more} />
    </div>
  );
  if (isShelfFrame(f)) return <ShelfFrame at={f} film={film} room={room} />;
  if (isGlassFrame(f)) return <GlassFrame at={f} film={film} night={night} room={room} k={/^[a-z]/.test(q.get("k") ?? "") ? q.get("k")! : undefined} look={(q.get("look") as Look) ?? undefined} />;
  if (isShowFrame(f)) return <ShowFrame at={f} film={film} night={night} room={room} k={k} />;
  const door = doorPage(f, film, night, room, Number(q.get("here") ?? 0) || undefined);
  if (door) return door;
  const set = roomPage(f, film, night, room, calls, k, new URLSearchParams(q.toString()));
  if (set) return set;
  const link = linkPage(f, film);
  if (link) return link;
  switch (f) {
    case "host":
    case "host-count":
      return <Lobby night={night} room={room} host pre answered counting={f === "host-count"} film={film} under={<Play night={night} room={room} calls={calls} k={0} at={1} phase="watch" host code={CODE} />} />;
    case "lobby":
    case "said":
    case "count":
      return <Lobby night={night} room={room} pre={!film} answered={f !== "lobby"} counting={f === "count"} film={film} />;
    case "call-ask":
      return play("ask");
    case "mine":
    case "closed":
    case "result":
      return play(f, { film });
    case "call":
      return play("watch", { film: true });
    case "back":
      return play("watch", { note: <p role="status" className="gl-in absolute inset-x-3 top-3 z-10 flex min-h-12 items-center rounded-[3px] bg-plate px-3.5 text-row font-semibold shadow-[var(--plate-shadow)]">You&rsquo;re back. 2 questions went by, and they cost you nothing.</p> });
    case "lost":
      return play("mine", { signal: false, note: <p role="status" className="absolute inset-x-3 bottom-3 z-10 flex min-h-14 items-center rounded-[3px] bg-plate px-3.5 py-2 text-row font-semibold leading-snug shadow-[var(--plate-shadow)]">Your answer goes the moment the signal&rsquo;s back, if the question&rsquo;s still open.</p> });
    case "talk":
    case "talk-inside":
    case "talk-sent":
      return (
        <>
          {play("watch", { talk: "locked" })}
          <Save state={f === "talk" ? "both" : f === "talk-inside" ? "inside" : "sent"} title="To type here, sign in once" line="Playing doesn’t need it. Your points come with you." name="Theo" />
        </>
      );
    case "table":
      return (
        <>
          {play("watch")}
          <Sheet open onOpenChange={() => {}} title="Tonight" subtitle={`${room.length} playing, ${k} questions so far`}>
            <RoomTable rows={tableAt(calls, k)} />
          </Sheet>
        </>
      );
    case "host-play":
      return play("closed", { host: true });
    case "line":
      return (
        <>
          {play("watch", { talk: "open" })}
          <Line g={room.find((g) => g.name === "Dee") ?? room[2]} />
        </>
      );
    case "burst":
      return (
        <>
          {play("watch", { host: true })}
          <Burst />
        </>
      );
    case "podium":
    case "night":
    case "offer":
      return <End night={night} room={room} calls={calls} film={film} only={f} start={Number(q.get("c") ?? 0)} />;
    case "yes":
      return <End night={night} room={room} calls={calls} only="offer" joined start={Number(q.get("c") ?? 0)} />;
    default:
      return <End night={night} room={room} calls={calls} film={film} start={Number(q.get("c") ?? 0)} />;
  }
}
