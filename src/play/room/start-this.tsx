"use client";

// A private room for one game, by its own link (/play#start-401873137): what "Private room" is in the app, where Watch along asks who with
// (src/new/sports/lobbies.tsx; the user, 2026-12-26: "Shouldn't there be a third option to create a private room?"). The one this phone has open for the game, or
// a new one, with nothing asked: they've said what they're watching. Its letters and Send code are the room's own first page (lobby.tsx).
//
// A room's opened by a tap of their own and by nothing else: one on our own sheet, which leaves word for this page where only our address can (lib/sports/
// lobbies.ts `askRoom`, good for one room), or Open it, here (Start it is the lobby's, for the game). So the address on somebody else's page, a preview of it, or a reload opens none.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ChevronRight } from "lucide-react";
import { askedRoom, usedRoom } from "../../lib/sports/lobbies";
import { isOver, readNight } from "../../lib/party";
import { newKey, ownRoom, writeMe, writeRoom, type Me } from "../keep";
import { MeRow } from "../me";
import { Bar } from "../parts";
import { look, openRoom, type GameOn } from "./link";
import { gameLine } from "./lobby";
import { Page, Quiet, Shell } from "./room";

type Why = "lots" | "full-day" | "signal" | "wait";
const WHY: Record<Why, [title: string, line: string]> = {
  lots: ["Not just now", "That’s as many as can start from one place in a day. Somebody somewhere else can start this one."],
  "full-day": ["Full for today", "You can still play on your own."],
  signal: ["No signal", "Try again once it’s back."],
  wait: ["Not just now", "Try again in a minute."],
};
const online = (fn: () => void) => {
  addEventListener("online", fn);
  addEventListener("offline", fn);
  return () => {
    removeEventListener("online", fn);
    removeEventListener("offline", fn);
  };
};

export function StartThis({ base, event, game, none, me, here, onMe, onAgain, onRoom, onDoor, onAnother, onAlone }: { base: string; event: string; /** The game, as ESPN has it; null while it's being asked. */ game: GameOn | null; /** ESPN's list is here and it isn't on it. */ none: boolean; me: Me | null; /** Signed in: who they are is known. */ here: boolean; onMe: (m: Me) => void; /** Ask ESPN again. */ onAgain: () => void; onRoom: (code: string) => void; onDoor: () => void; /** A room for another game. */ onAnother: () => void; onAlone: (event: string) => void }) {
  /** Finding the one there is; waiting for their tap; or theirs is in, and it opens as soon as the game's known. */
  const [at, setAt] = useState<"finding" | "asking" | "opening">("finding");
  const [why, setWhy] = useState<Why | null>(null);
  const [closed, setClosed] = useState(false);
  const [slow, setSlow] = useState(false);
  const dark = useSyncExternalStore(online, () => navigator.onLine === false, () => false);
  const busy = useRef(false);

  const find = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setWhy(null);
    setAt("finding");
    const code = ownRoom(event, Date.now());
    // (Over as far as this phone saw: its letters aren't asked about, which would count as a wrong guess.)
    const night = code ? readNight(code)?.night : null;
    const is = !code ? null : night && isOver(night) ? { why: "none" as const } : await look(base, code);
    busy.current = false;
    if (is && "found" in is) {
      // (Asked for and not needed: left there, it would open another by itself, should this one be closed in the next minute.)
      usedRoom();
      return onRoom(code);
    }
    if (is && "why" in is && is.why !== "none") return setWhy(is.why);
    if (code) {
      writeRoom(code, { own: false });
      setClosed(true);
    }
    setAt(askedRoom(event) ? "opening" : "asking");
  }, [base, event, onRoom]);
  const open = useCallback(
    async (game: GameOn) => {
      if (busy.current) return;
      // Another tab of this phone's has opened one since.
      const had = ownRoom(event, Date.now());
      if (had) return (usedRoom(), onRoom(had));
      busy.current = true;
      usedRoom();
      const key = newKey();
      const r = await openRoom(base, game, key);
      busy.current = false;
      if ("code" in r) return (writeRoom(r.code, { key, game, own: true }), onRoom(r.code));
      setAt("asking");
      setWhy(r.why);
    },
    [base, event, onRoom]
  );
  // The page's own handlers are new with every draw of it; what's done is done once.
  const does = useRef({ find, open });
  useEffect(() => {
    does.current = { find, open };
  });
  // The room's asked about as the page opens, and opened once the game's known.
  useEffect(() => void does.current.find(), []);
  useEffect(() => {
    if (at === "opening" && game) void does.current.open(game);
  }, [at, game]);
  useEffect(() => {
    const t = window.setTimeout(() => setSlow(true), 6_000);
    return () => window.clearTimeout(t);
  }, []);
  const start = () => {
    if (me) writeMe(me);
    setWhy(null);
    setAt("opening");
  };
  const end = <ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />;

  if (why) {
    const [title, line] = WHY[why];
    const again = why === "signal" || why === "wait";
    return <Page teams={game?.teams} title={title} line={line} {...(again && { act: "Try again", onAct: () => (at === "finding" ? void find() : start()) })} more={!again && game && <Bar data="audience" title="Play on your own" line="The same questions, against four bots" onClick={() => onAlone(game.event)} end={end} />} onDoor={onDoor} />;
  }
  if (!game && dark) return <Page title={WHY.signal[0]} line={WHY.signal[1]} act="Try again" onAct={onAgain} onDoor={onDoor} />;
  if (none && at !== "finding") return <Page title="That one isn’t on" line="It’s over, or it isn’t today’s." act="Pick another game" onAct={onAnother} onDoor={onDoor} />;
  if (at === "asking" && game)
    return (
      <Shell data="start-this" teams={game.teams}>
        <h1 className="type-title gl-54">{gameLine(game.teams)}</h1>
        <p className="gl-20 mb-6 mt-3 font-semibold leading-snug">{closed ? "Your last room for it is closed. Start another?" : "A private room. Only who you invite can come in."}</p>
        {!here && (
          <div className="mb-2">
            <MeRow me={me} onMe={onMe} />
          </div>
        )}
        <Bar data="start-this" title="Open it" line="You get four letters to send" onClick={start} end={end} />
        <Quiet data="door" onClick={onDoor}>
          See other games
        </Quiet>
      </Shell>
    );
  return (
    <Shell data="joining" teams={game?.teams}>
      <h1 className="type-title gl-54">{game ? gameLine(game.teams) : "Private room"}</h1>
      <p role="status" className="gl-22 mt-3 font-bold">
        {slow ? "It’s taking a while. It keeps trying" : at === "opening" ? "Opening your room" : "One moment"}
      </p>
      {slow && (
        <Quiet data="door" onClick={onDoor}>
          See other games
        </Quiet>
      )}
    </Shell>
  );
}
