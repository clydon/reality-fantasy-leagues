"use client";

// The lobby (docs/design-round/guests-shape.md, "One lobby", "The lobby talks"; drawn in the lab: lobby.tsx): one page for everyone in a room
// before it starts. Whoever runs it has the letters as large as the phone is wide; whoever's come in is told they're in, and who starts it. Then
// everybody standing on the two teams' ground, trivia, the night's own talk from the first of them in, and Start it.
import { useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ChevronDown, ChevronRight, ChevronsUpDown, DoorClosed, Layers2, Settings2 } from "lucide-react";
import { tallest } from "../../../rooms/src/piles";
import { QUIZ, type Who } from "../../../rooms/src/protocol";
import { Bar, Fields, Sheet, textScale } from "../parts";
import { moreOf } from "./trivia";
import { CrownContext, Pet } from "../pet";
import { Crowd } from "./crowd";
import { CloseIt, Letters, outToo, Say, useSend } from "./kit";
import { DOOR, seenOf, Switch, TriviaSwitch } from "./people";
import { Trivia, useQuiz } from "./quiz";
import { isFootball } from "../sports";
import { joinedOf } from "./joined";
import { cameNow, justSaid, TalkButton } from "./talk-button";
import type { InRoom } from "./use-room";

/** From this tall there's ground for a dozen people under the letters and over a question. */
const TALL_PX = 780;
export const gameLine = (teams: [string, string][]) => teams.map((t) => t[0]).join(" at ");
/** Where the game is, without a score: what somebody who recorded it can be told. */
export function whenLine(g: { mode: "live" | "back"; starts: number }, now: number): string {
  if (g.mode === "back") return "a replay";
  if (g.starts <= now) return "on now";
  return `at ${new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(g.starts).replace(":00", "")}`;
}

export interface Saying {
  onSay: (text: string) => boolean;
  /** An emoji, said by itself. */
  onTap: (e: string) => void;
  /** Finding a GIF, where there's one to be had (a private room, signed in). */
  onGif?: () => void;
  why: { text: string; shut?: boolean } | null;
  onType: () => void;
}
export function Lobby({ r, who, hidden, saying, onPeople, onOne, onTalk, onLeave, onEnd, onTv, card, along, elsewhere, onMe, read }: { /** You, tapped: your face and your name. */ onMe: () => void; /** The last thing said that you've seen. */ read: number; /** The other ways to watch it. */ elsewhere?: ReactNode; /** What there is to play along with. */ along?: ReactNode; /** Live, and not asked yet: how they're watching. */ onTv: ((late: boolean) => void) | null; r: InRoom; /** Everyone who's in it, you first. */ who: Who[]; /** Whose words you've hidden. */ hidden: ReadonlySet<string>; saying: Saying; onPeople: () => void; onOne: (w: Who) => void; onTalk: () => void; onLeave: () => void; /** Its host shuts it on everybody. */ onEnd: () => void; /** Something said to all. */ card: ReactNode }) {
  const { link, now } = r;
  const m = link.s.meta!;
  const at = link.time(now);
  const host = link.host;
  const mine = m.keys === link.s.me;
  const owner = link.s.who.find((w) => w.id === m.host);
  const name = owner?.name ?? "";
  /** Whoever can start it while its host's away. */
  const keeper = m.keys && !mine ? (link.s.who.find((w) => w.id === m.keys)?.name ?? null) : null;
  const [open, setOpen] = useState(false);
  const [how, setHow] = useState(false);
  const [near, setNear] = useState<string | null>(null);
  // Who they've tapped, for a few seconds: then the line's the lobby's again.
  useEffect(() => {
    if (!near) return;
    const id = window.setTimeout(() => setNear(null), 7_000);
    return () => window.clearTimeout(id);
  }, [near]);
  const [hops, setHops] = useState<Record<string, number>>({});
  /** Just said they're on an app: what that does, for a few seconds. */
  const [late, setLate] = useState(0);
  useEffect(() => {
    if (!late) return;
    const id = window.setTimeout(() => setLate(0), 7_000);
    return () => window.clearTimeout(id);
  }, [late]);
  const left = m.started == null ? null : m.started - at;
  const tick = left == null ? null : Math.ceil(left / 1000);
  const going = tick != null;
  const lines = link.s.lines.filter((l) => who.some((w) => w.id === l.who) && !hidden.has(l.who));
  const joined = joinedOf(link.s.who, link.s.lines, link.s.me, hidden);
  /** The box has less room beside what's just been said, and it's that you'd be answering. */
  const reply = link.s.lines.some((l) => l.id > read && l.who !== link.s.me && !hidden.has(l.who) && who.some((w) => w.id === l.who)) ? "Reply" : cameNow(joined, at) ? "Say hi" : undefined;
  const speaking = justSaid(lines, at).join();
  const said = useMemo(() => speaking.split(",").filter(Boolean), [speaking]);
  const self = link.s.me;
  const people = useMemo(() => who.map((w) => ({ id: w.id, name: w.name, you: w.id === self, gone: seenOf(w, at, { lobby: true }).line === "lost" })), [who, self, at]);
  const high = tallest(link.s.on);
  const tap = (id: string) => {
    const me = link.s.me!;
    if (id === me) return onMe();
    // Off whoever you're on, or out from under whoever's on you: a tap on them again.
    if (link.s.on[me] === id || link.s.on[id] === me) link.send({ k: "down" });
    else if (!m.climb) setHops((x) => ({ ...x, [link.s.me!]: (x[link.s.me!] ?? 0) + 1 }));
    else {
      // It does something under a thumb whatever the room makes of it.
      setHops((x) => ({ ...x, [id]: (x[id] ?? 0) + 1 }));
      link.send({ k: "up", who: id });
    }
    setNear(id);
  };
  // Trivia while they wait: nobody starts it, and nobody has to play.
  const [mineQ, setMineQ] = useState<{ n: number; a: 0 | 1 } | null>(null);
  const clock = useCallback(() => link.time(), [link]);
  // As its own words measure it: at large text a phone's a shorter one.
  const height = innerHeight / textScale();
  const [short, tall, low] = [height < 740, height >= TALL_PX, height < (who.length > 8 ? 720 : 620)];
  const [big, setBig] = useState(false);
  const z = useQuiz({ told: link.s, pool: r.pool, at: clock, who, mine: mineQ, on: m.quiz && m.started == null });
  const quiz = !!z?.q;
  const tight = quiz && !big && (!tall || who.length > 12);
  // Nobody who's in needs telling how to get in: theirs are small, and large at a tap, to hold up for somebody else.
  const small = !big && (tight || !host);
  const roomy = !(low && quiz);
  const still = z?.phase === "ask" ? who.filter((w) => z.grey.has(w.id) && w.line === "here" && (z.k < 2 || [1, 2].some((n) => link.s.quiz?.said[z.k - n]?.some((x) => x[0] === w.id)))) : [];
  const wait = still.length > 0 && still.length <= 2 && who.length > still.length ? still.map((w) => (w.id === link.s.me ? "you" : w.name)) : null;
  const top = z?.table[0] && z.table[0].right >= 3 ? z.table[0] : null;
  const ownRight = z?.table.find((x) => x.id === link.s.me)?.right ?? 0;
  const who1 = near ? who.find((w) => w.id === near) : null;
  const { sent, send } = useSend(m.code, gameLine(m.game.teams));
  const canStart = r.ready && (host || mine);
  const quiet = going ? "invisible" : "";
  const crowned = useMemo(() => new Set(z?.crowns ?? []), [z?.crowns]);
  const was = useContext(CrownContext);
  const page = (
    <main data-lobby={who.length} data-host={host || undefined} className={`dark relative isolate flex h-[100dvh] min-h-[560px] flex-col overflow-hidden text-white ${left != null && left <= 700 ? "" : "bg-[#06080c]"}`}>
      <span className="absolute inset-0 -z-10">
        <Fields sides={m.game.teams.map((t) => ({ name: t[0], color: t[1] || null }))} parted={left != null && left <= 700} />
      </span>
      {tick != null && tick > 0 && tick <= 3 && (
        <span className="pointer-events-none absolute inset-x-0 top-8 grid h-[232px] place-items-center" aria-live="assertive">
          <b key={tick} data-count={tick} className="type-score gl-240 gl-count">
            {tick}
          </b>
        </span>
      )}
      <div className={`flex min-h-0 flex-1 flex-col transition-opacity duration-200 ${left != null && left <= 700 ? "pointer-events-none opacity-0" : ""}`}>
        <div className={`flex items-center justify-between gap-2 px-4 pt-[calc(12px+env(safe-area-inset-top,0px))] ${quiet}`}>
          {/* Tight, whoever runs it knows whose room it is: the letters have the place. */}
          {!(tight && host) && (
            <span className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 text-body font-bold">
              {(host || roomy) && <Pet id={m.host} size={30} />}
              {host || roomy ? (
                <span className="min-w-0 truncate">{host ? "Your private room" : `With ${name}`}</span>
              ) : (
                // No room for it under here: the two things somebody who's just come in has to know.
                <span data-in className="min-w-0 leading-tight">
                  <h1 className="truncate text-body font-bold">You&rsquo;re in</h1>
                  <span className="line-clamp-2 text-body-small font-semibold text-white/90">{mine ? "You can start it" : `${keeper ?? name} ${keeper ? "can start" : "starts"} it`}</span>
                </span>
              )}
            </span>
          )}
          {small && (
            <button type="button" data-letters-small={m.code} onClick={() => setBig(true)} aria-label={`The letters are ${m.code.split("").join(" ")}. Tap to make them big`} className={`nd-press flex h-11 min-w-0 flex-col justify-center focus-visible:outline-2 focus-visible:outline-white ${tight && host ? "flex-1 items-start" : "flex-none items-end"}`}>
              <b className="type-score gl-26 leading-none tracking-[.02em]">{m.code}</b>
              <span className={`mt-0.5 text-detail font-semibold leading-tight text-white/85 ${host ? "" : "max-[379px]:hidden"}`}>gameyourshow.com/play</span>
            </button>
          )}
          {host && (
            <button type="button" data-tools onClick={() => setOpen(true)} aria-label="Your private room" className="nd-press grid size-11 flex-none place-items-center rounded-full bg-[#06080c]/55 focus-visible:outline-2 focus-visible:outline-white">
              <Settings2 className="size-5" aria-hidden />
            </button>
          )}
          <button type="button" data-leave onClick={onLeave} className="nd-press h-11 flex-none rounded-full bg-[#06080c]/55 px-3.5 text-row font-bold focus-visible:outline-2 focus-visible:outline-white max-[359px]:px-3">
            Leave
          </button>
        </div>
        {!small && (
          <>
            <p data-on className={`px-4 text-body font-semibold ${quiet}`}>
              {gameLine(m.game.teams)}, {whenLine(m.game, now)}
            </p>
            <div className={`px-4 pt-3 ${quiet}`}>
              <Letters code={m.code} less={quiz} onHide={big ? () => setBig(false) : undefined} />
            </div>
          </>
        )}
        {host ? (
          <>
            <h1 className="sr-only">Your private room</h1>
            <div className={`mx-4 mt-2 flex gap-1.5 ${quiet}`}>
              <Turn id="door" label="New people" value={DOOR.find((x) => x[0] === m.door)![1]} onClick={() => link.send({ k: "set", door: m.door === "yes" ? "ask" : m.door === "ask" ? "no" : "yes" })} />
              <Turn id="type" label="New people" value={m.type ? "Can type" : "Can’t type"} onClick={() => link.send({ k: "set", type: !m.type })} />
            </div>
          </>
        ) : (
          <>
            {small && roomy && (
              <div data-in className={`px-4 pt-3 ${quiet}`}>
                <h1 className="type-title gl-44 leading-none">You&rsquo;re in</h1>
                <p className="gl-20 mt-1.5 font-semibold leading-snug">{mine ? "You can start it" : keeper ? `${name}’s ${owner?.line === "left" ? "left" : "lost connection"}. ${keeper} can start it` : `${name} starts it when everyone’s here`}</p>
              </div>
            )}
            <button type="button" data-how onClick={() => setHow(true)} className={`nd-press mx-4 ${low && quiz ? "mt-1" : "mt-2.5"} flex min-h-11 items-center justify-between gap-3 border-y border-white/25 py-1.5 text-left focus-visible:outline-2 focus-visible:outline-white ${quiet}`}>
              <b className="min-w-0 text-body font-bold leading-tight">
                {gameLine(m.game.teams)}, {whenLine(m.game, now)}
              </b>
              <span className="flex-none text-body-small font-bold underline underline-offset-4">How it works</span>
            </button>
          </>
        )}
        {late > 0 && (
          <p role="status" data-tv-told className={`gl-in mx-4 mt-3 text-body-small font-bold ${quiet}`}>
            Your phone will wait {late} seconds for your TV. You can match it once it’s on
          </p>
        )}
        {onTv && <HowWatching className={`mx-4 ${low && quiz ? "mt-1.5" : "mt-3"} ${quiet}`} row={quiz && height < 700} onSay={(x) => (onTv(x), x && setLate(40))} />}
        <div className={`mt-3 flex items-baseline justify-between gap-3 px-4 text-body font-bold ${quiet}`}>
          <button type="button" data-people-open onClick={onPeople} className="nd-press relative flex flex-none items-baseline gap-1.5 after:absolute after:-inset-x-2 after:-inset-y-2.5 after:content-[''] focus-visible:outline-2 focus-visible:outline-white">
            <b className="type-num gl-26">{who.length}</b> here
            <ChevronDown className="size-4 self-center" strokeWidth={2.75} aria-hidden />
          </button>
          {who1 ? (
            <button type="button" data-whos={who1.name} onClick={() => onOne(who1)} className="nd-press relative min-w-0 truncate text-body-small font-bold after:absolute after:-inset-y-3 after:inset-x-0 after:content-['']">
              {who1.name}. <span className="underline underline-offset-4">Who&rsquo;s that?</span>
            </button>
          ) : wait && z?.phase === "ask" ? (
            <span key={wait.join()} data-waiting-for={wait.join(" and ")} className="gl-roll min-w-0 truncate text-body-small font-bold">
              Waiting for {wait.join(" and ")}
            </span>
          ) : quiz && z!.phase === "over" && (z!.mine != null || (link.s.who.find((w) => w.id === link.s.me)?.came ?? Infinity) < (link.s.quiz?.t ?? 0)) ? (
            <span key={`o${z!.k}`} data-own={z!.mine == null ? "late" : z!.mine === z!.q!.right ? "right" : "wrong"} className="gl-roll min-w-0 truncate text-body-small font-bold">
              {z!.mine == null ? "Nothing from you in time" : z!.mine === z!.q!.right ? `You got it. ${ownRight} right` : `Not that one. ${ownRight} right`}
            </span>
          ) : quiz && top ? (
            <span key={top.id} data-front={top.id} className="gl-roll flex min-w-0 items-center gap-2 text-body-small font-bold">
              <Pet id={top.id} size={24} />
              <span className="min-w-0 truncate">
                {top.id === link.s.me ? "You" : (who.find((w) => w.id === top.id)?.name ?? "")}, {top.right} right
              </span>
            </span>
          ) : quiz ? (
            <span className="min-w-0 truncate text-body-small font-semibold text-white/85">Most right gets a crown</span>
          ) : high > 2 ? (
            <span key={high} className="gl-roll" data-high={high}>
              <b className="type-num gl-26">{high}</b> high
            </span>
          ) : (
            who.length > 1 && <span className="min-w-0 truncate text-body-small font-semibold text-white/85">{host ? "Tap anyone to see who they are" : m.climb ? "Waiting? Climb on somebody" : ""}</span>
          )}
        </div>
        {/* The wrong floor opens and whoever's on it goes: nothing's seen of them below it. */}
        <div data-quiz-room className={`flex min-h-0 flex-1 flex-col ${quiz ? "[clip-path:inset(-300px_-16px_0)]" : ""}`}>
        <Crowd people={people} grey={quiz ? z!.grey : undefined} run={quiz ? z!.run : null} fate={quiz ? z!.fate : null} falls={z?.falls} on={quiz && z!.run ? {} : link.s.on} hops={hops} onTap={tap} said={said} tight={!!z?.more} className="mx-4 mt-1 min-h-0 flex-1" />
        {/* Clear of a question and its answers: over the people, where nothing's being asked. */}
        {card && (
          <div className="relative z-40">
            <div className="absolute inset-x-0 bottom-0">{card}</div>
          </div>
        )}
        {quiz && !z!.rest && (
          <div className={`relative z-[31] flex-none px-4 ${quiet}`}>
            <Trivia
              z={z!}
              small={short || host}
              colours={m.game.teams.map((t) => t[1])}
              onNext={() => link.send({ k: "next", n: z!.k })}
              onPick={(a) => {
                setMineQ({ n: z!.k, a });
                setHops((x) => ({ ...x, [link.s.me!]: (x[link.s.me!] ?? 0) + 1 }));
                link.send({ k: "t", n: z!.k, a });
              }}
            />
          </div>
        )}
        {quiz && z!.rest && (link.s.quiz!.k + 1 < link.s.quiz!.ids.length || link.s.quiz!.ids.length < QUIZ.ever) && (
          <div className={`relative z-[31] flex-none px-4 ${quiet}`}>
            <button type="button" data-more onClick={() => link.send({ k: "more", ...(r.pool && link.s.quiz && link.s.quiz.k + 1 >= link.s.quiz.ids.length && { ids: moreOf(r.pool, m.code, link.s.quiz.ids) }) })} className="nd-press h-12 w-full rounded-[3px] bg-[#0b1018]/90 text-row font-bold focus-visible:outline-2 focus-visible:outline-white">
              More trivia
            </button>
          </div>
        )}
        </div>
        {going && <p className="absolute inset-x-0 bottom-10 text-center text-body font-bold">Everyone starts with 200 points</p>}
        <div className={`relative flex-none px-4 pb-[calc(12px+env(safe-area-inset-bottom,0px))] pt-3 ${quiet}`}>
          {mine && !host && (
            <p role="status" data-keys className="mb-2.5 text-center text-body font-bold">
              {name}&rsquo;s {owner?.line === "left" ? "left" : "lost connection"}, so you can start it
            </p>
          )}
          {(host || mine) && (
            // Both keep their places: the yellow goes to Start it once somebody's come.
            <div className="mb-2.5 flex gap-1.5">
              <div className="w-[142px] flex-none">
                <Bar title={sent ? "Copied" : "Send code"} line={sent ? "Paste it to them" : "To friends"} tone={who.length > 1 ? "glass" : "must"} data="send" onClick={send} />
              </div>
              <div className="min-w-0 flex-1">
                <Bar title="Start it" line={!r.ready ? (r.away ? "ESPN isn’t answering" : "Getting the game") : who.length > 2 ? `All ${who.length} of you` : who.length > 1 ? `You and ${who.find((w) => w.id !== link.s.me)?.name}` : "Just you so far"} disabled={!canStart} onClick={r.start} tone={who.length > 1 ? "must" : "glass"} end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} data="start" />
              </div>
            </div>
          )}
          {along}
          <Say dark {...saying} ask={reply}>
            <TalkButton joined={joined} at={at} lines={lines} me={link.s.me!} read={read} names={(id) => who.find((w) => w.id === id)?.name ?? ""} onOpen={onTalk} />
          </Say>
        </div>
      </div>
      <Sheet open={how} onClose={() => setHow(false)} title="How it works">
        <How back={m.game.mode === "back"} />
      </Sheet>
      <Tools open={open} onClose={() => setOpen(false)} r={r} others={who.filter((w) => w.id !== link.s.me).map((w) => w.name)} onPeople={onPeople} onEnd={onEnd} elsewhere={elsewhere} />
    </main>
  );
  // As it's won, not a question later.
  // Round it whether or not there's a question: taken off and put on again, everything in here would start over, and a sheet that's open would shut.
  return <CrownContext value={quiz ? crowned : was}>{page}</CrownContext>;
}

export const WHY_TV = "An app like YouTube TV runs up to a minute late. Say so, and your phone waits for it.";
/** Asked while there's time to answer it: a television that's late is told what happened by a phone that isn't. */
export function HowWatching({ onSay, row = false, className = "" }: { onSay: (late: boolean) => void; /** On one line, where a question has the room. */ row?: boolean; className?: string }) {
  const three: [string, string, boolean][] = [["tv-level", "Cable", false], ["tv-behind", "An app", true], ["tv-none", "No TV", false]];
  const b = `nd-press min-w-0 rounded-[3px] bg-white/[.16] font-bold focus-visible:outline-2 focus-visible:outline-white ${row ? "min-h-11 flex-none px-3 text-body-small" : "min-h-12 flex-1 px-2 py-1 text-row leading-tight"}`;
  return (
    <div data-how-watching role="group" aria-labelledby="how-watching" className={`${row ? "flex items-center gap-1.5" : ""} ${className}`}>
      <p id="how-watching" className={row ? "min-w-0 flex-1 text-body-small font-bold leading-tight" : "text-body font-bold"}>
        {row ? "Watching on" : "How are you watching?"}
      </p>
      {!row && <p className="text-body-small leading-snug text-white/85">{WHY_TV}</p>}
      <div className={row ? "contents" : "mt-2 flex gap-1.5"}>
        {three.map(([id, name, late]) => (
          <button key={id} type="button" data-btn={id} onClick={() => onSay(late)} className={b}>
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}

function Turn({ id, label, value, onClick }: { id: string; label: string; value: string; onClick: () => void }) {
  return (
    <button type="button" data-set={id} onClick={onClick} aria-label={`${label}: ${value}. Tap to change`} className="nd-press flex h-[52px] min-w-0 flex-1 items-center justify-between gap-1 rounded-[3px] bg-white/[.16] pl-3 pr-2 text-left focus-visible:outline-2 focus-visible:outline-white">
      <span className="min-w-0">
        <span className="block text-detail text-white/80">{label}</span>
        <b key={value} className="gl-roll block truncate text-body-small font-bold leading-tight">
          {value}
        </b>
      </span>
      <ChevronsUpDown className="size-4 flex-none text-white/80" aria-hidden />
    </button>
  );
}

/** Three lines, for whoever's never seen one. */
export function How({ back }: { back: boolean }) {
  return (
    <ul data-how-it-works className="rounded-[4px] bg-background px-3.5">
      {[
        ["A question every few minutes", back ? "About what happens next. The game stops for it" : "About what happens next, while the teams take a break"],
        ["You get 200 points to bet", "Tap an answer to put 10 on it, and a chip to put more. The less likely it is, the more it wins"],
        ["The most points at the end wins", "Get one wrong and you lose what you put on it. Skip one and it costs nothing"],
      ].map(([t, s]) => (
        <li key={t} className="border-t border-border py-3 first:border-t-0">
          <b className="type-head block">{t}</b>
          <span className="mt-0.5 block text-body text-muted-foreground">{s}</span>
        </li>
      ))}
    </ul>
  );
}

/** What else is the host's. */
function Tools({ open, onClose, r, others, onPeople, onEnd, elsewhere }: { /** Everybody in it but them, by name. */ others: string[]; onEnd: () => void; elsewhere?: ReactNode; open: boolean; onClose: () => void; r: InRoom; onPeople: () => void }) {
  const [sure, setSure] = useState(false);
  const m = r.link.s.meta!;
  const row = "nd-press flex min-h-[60px] w-full items-center gap-3.5 border-t border-border py-2 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground";
  return (
    <Sheet
      open={open}
      onClose={() => {
        setSure(false);
        onClose();
      }}
      title="Your private room"
      line="Yours till the game’s over"
    >
      <div data-tools-sheet>
        <div className="-mx-3">
          {isFootball(m.game.league) && <TriviaSwitch on={m.quiz} live={m.game.mode === "live"} onChange={(on) => r.link.send({ k: "set", quiz: on })} />}
          <Switch id="climb" name="Standing on each other" note={m.climb ? "Tap somebody to climb on them" : "Nobody can"} on={m.climb} onChange={(on) => r.link.send({ k: "set", climb: on })} />
        </div>
        <button type="button" data-tools-people onClick={() => (onClose(), onPeople())} className={row}>
          <Layers2 className="size-6 flex-none text-muted-foreground" aria-hidden />
          <span className="min-w-0 flex-1">
            <b className="block text-body font-bold">Who’s here</b>
            <span className="block text-body-small text-muted-foreground">Tap someone to remove them</span>
          </span>
        </button>
        {sure ? (
          <div className="border-t border-border py-3.5">
            <CloseIt title={others.length ? outToo(others) : "Close it?"} line="The game hasn’t started, so nobody loses anything. The letters stop working." yes="Close it" onYes={onEnd} onNo={() => setSure(false)} />
          </div>
        ) : (
          <button type="button" data-close-room onClick={() => setSure(true)} className={row}>
            <DoorClosed className="size-6 flex-none text-live" aria-hidden />
            <span className="min-w-0 flex-1">
              <b className="block text-body font-bold text-live">Close it</b>
              <span className="block text-body-small text-muted-foreground">For everyone</span>
            </span>
          </button>
        )}
        {elsewhere}
      </div>
    </Sheet>
  );
}
