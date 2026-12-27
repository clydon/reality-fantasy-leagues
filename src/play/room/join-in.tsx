"use client";

// Into a game's public lobby (docs/PLAN-guests.md, "The public lobby"): the one this phone was in, or a seat in the one there is, which is made now if
// nobody's come yet; or, by its letters, that very one, where a friend is. Once it's in, it's a room like any other (room.tsx). And what's said on the few times there's no seat, always with something to do.
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronRight } from "lucide-react";
import { hourOf } from "../board";
import { dropRoom, lobbyFor, lobbyWith, newKey, readRoom, writeRoom, type Me } from "../keep";
import { Bar } from "../parts";
import { seat, type FoundOpen, type GameOn } from "./link";
import { gameLine } from "./lobby";
import { Page, RoomPage, Shell } from "./room";

type Why = "house" | "lots" | "full-day" | "signal";
/** Midnight in Greenwich, when there's a new day's allowance, by this phone's clock. */
const again = (now: number) => hourOf(new Date(now).setUTCHours(24, 0, 0, 0));
const WHY: Record<Why, (now: number) => [title: string, line: string]> = {
  house: () => ["Eight of you are in", "That’s as many as one Wi-Fi gets in a public room. A private one holds everybody."],
  lots: () => ["Not just now", "That’s as many new rooms as one connection gets in a day. You can still play on your own, or with your friends."],
  "full-day": (now) => ["Full for today", `Public rooms open again at ${again(now)}. Your friends’ private rooms are still open.`],
  signal: () => ["No signal", "Try again once it’s back."],
};

export function JoinIn({ base, event, game: listed, letters, found, none, me, onMe, onDoor, onAlone, onParty }: { /** ESPN's list is here and it isn't on it. */ none: boolean; /** By these, and what they found. */ letters?: string; found?: FoundOpen; base: string; event: string; /** The game, as ESPN has it; null while it's being asked. */ game: GameOn | null; me: Me | null; onMe: (m: Me) => void; onDoor: () => void; onAlone: (event: string, mode: "live" | "back") => void; onParty: () => void }) {
  const [id, setId] = useState(() => (letters ? lobbyWith(letters, Date.now()) : lobbyFor(event, Date.now())));
  /** The letters it's still by: once that one's full or over, it's whichever the page puts them in. */
  const [by, setBy] = useState(letters);
  /** The one of this game they were in before, for as long as that's something to be told. */
  const [was, setWas] = useState("");
  const [why, setWhy] = useState<Why | "full" | "over" | null>(found?.over && !id ? "over" : null);
  const [given, setGiven] = useState<GameOn | null>(null);
  const game = given ?? found?.game ?? listed;
  const [slow, setSlow] = useState(false);
  /** One that's over is left once: a second is said. */
  const left = useRef(false);
  const asking = useRef(false);
  const known = useRef(game);
  useEffect(() => {
    known.current = game;
  });
  const ready = !!game || !!by;
  const ask = useCallback(async () => {
    const game = known.current;
    const to = by ? { letters: by } : game && { game };
    if (!to || asking.current) return;
    asking.current = true;
    setWhy(null);
    const key = newKey();
    let r = await seat(base, to, key);
    // A few of them are getting in on this Wi-Fi at the same time: one after another, and nobody has to know.
    for (let i = 0; r && "wait" in r && i < 12; i++) {
      const { wait } = r;
      await new Promise((ok) => setTimeout(ok, wait * (0.6 + Math.random() * 0.8)));
      r = await seat(base, to, key);
    }
    if ("wait" in r) r = { why: "signal" };
    asking.current = false;
    if ("id" in r) {
      const at = r.game ?? game ?? undefined;
      const before = by && at ? lobbyFor(at.event, Date.now()) : "";
      writeRoom(r.id, { key, game: at, open: true, ...(by && { letters: by }) });
      if (at) setGiven(at);
      // (One they'd left isn't somewhere they'd be surprised not to be.)
      setWas(before === r.id || (before && readRoom(before).left) ? "" : before);
      return setId(r.id);
    }
    if (r.why === "off") return onDoor();
    setWhy(r.why === "none" ? "over" : r.why);
  }, [base, onDoor, by]);
  /* eslint-disable react-hooks/set-state-in-effect -- the seat's asked for once the game's known */
  useEffect(() => {
    if (!id && ready && !(by && found?.over)) void ask();
  }, [id, ready, ask, by, found]);
  /* eslint-enable react-hooks/set-state-in-effect */
  useEffect(() => {
    const t = window.setTimeout(() => setSlow(true), 6_000);
    return () => window.clearTimeout(t);
  }, []);
  const gone = useCallback(() => {
    if (left.current) return false;
    left.current = true;
    dropRoom(id);
    setId("");
    return true;
  }, [id]);
  // Its address is its letters, however they came: what's copied out of the bar, or sent by the browser's own Share, is this very one.
  const named = useCallback((letters: string) => {
    if (location.pathname !== `/${letters}`) history.replaceState({ ...(history.state as object | null), lobby: true, letters, event }, "", `/${letters}`);
  }, [event]);
  const back = was ? { letters: readRoom(was).letters, go: () => (setWas(""), setId(was)), stay: () => setWas("") } : null;
  if (id) return <RoomPage key={id} onLetters={named} was={back} base={base} code={id} me={me} onMe={onMe} onDoor={() => onDoor()} onAlone={onAlone} onGone={gone} onParty={onParty} />;
  if (why === "full" || why === "over") {
    const other = game && (why === "full" || !!listed);
    return (
      <Page
        teams={game?.teams}
        title={why === "full" ? "It’s full" : "That one’s over"}
        line={why === "full" ? `Everybody ${by ?? "it"} holds is in. There’s another room for the same game.` : other ? "There’s another room for the same game." : game ? `That was ${gameLine(game.teams)}.` : "There’s another as the next game comes on."}
        {...(other && { act: "Join another room", onAct: () => (setWhy(null), setBy(undefined)) })}
        onDoor={onDoor}
      />
    );
  }
  if (why) return <NoSeat why={why} game={game} onAgain={() => void ask()} onParty={onParty} onAlone={onAlone} onDoor={onDoor} />;
  if (none) return <Page title="That one isn’t on" line="It’s over, or it isn’t today’s." onDoor={onDoor} />;
  return (
    <Shell data="joining" teams={game?.teams}>
      <h1 className="type-title gl-54">{game ? gameLine(game.teams) : "Getting you in"}</h1>
      <p role="status" className="gl-22 mt-3 font-bold">
        {slow ? "It’s taking a while. It keeps trying" : game ? "Getting you in" : ""}
      </p>
    </Shell>
  );
}

/** No seat: why, and what there is instead. */
export function NoSeat({ why, game, onAgain, onParty, onAlone, onDoor }: { why: Why; game: GameOn | null; onAgain: () => void; onParty: () => void; onAlone: (event: string, mode: "live" | "back") => void; onDoor: () => void }) {
  const [now] = useState(() => Date.now());
  const [title, line] = WHY[why](now);
  const end = <ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />;
  const party = <Bar data="party" title="Start a private room" line="Four letters to send your friends" tone={why === "house" ? "must" : "glass"} onClick={onParty} end={end} />;
  const alone = game && <Bar data="audience" title="Play on your own" line="The same questions, against four bots" tone={why === "house" ? "glass" : "must"} onClick={() => onAlone(game.event, "live")} end={end} />;
  return (
    <Page
      teams={game?.teams}
      title={title}
      line={line}
      {...(why === "signal" && { act: "Try again", onAct: onAgain })}
      onDoor={onDoor}
      more={why !== "signal" && <div className="grid gap-1.5">{why === "house" ? [<div key="p">{party}</div>, <div key="a">{alone}</div>] : [<div key="a">{alone}</div>, <div key="p">{party}</div>]}</div>}
    />
  );
}
