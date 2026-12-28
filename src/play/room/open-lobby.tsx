"use client";

// A public lobby before its game (docs/PLAN-guests.md, "The public lobby"; drawn: src/new/dev/board-lab/public-lobby.tsx): the game, how long there is,
// everybody who's come with a computer in each place nobody has, the trivia and the talk. Nobody's room, so there's nothing to set or start; its letters are
// anybody's to send, and they're into this very one (the user, 2026-12-27).
import { useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ChevronDown, Share2 } from "lucide-react";
import { QUIZ, type Who } from "../../../rooms/src/protocol";
import { startWord } from "../../lib/sports/make-game";
import { hourOf } from "../board";
import { useHere } from "../here";
import { TABLE } from "../computers";
import { Fields, Fit, Sheet, textScale } from "../parts";
import { LEAGUE } from "../sports";
import { moreOf } from "./trivia";
import { CrownContext } from "../pet";
import { Crowd } from "./crowd";
import { Say, useSend } from "./kit";
import { gameLine, How, type Saying } from "./lobby";
import { seenOf } from "./people";
import { Trivia, useQuiz } from "./quiz";
import { joinedOf } from "./joined";
import { cameNow, justSaid, TalkButton } from "./talk-button";
import type { InRoom } from "./use-room";

const MIN = 60_000;

/** How long there is, as large as it's worth: minutes while they can be counted, the hour before that. */
function Until({ starts, now, begun }: { starts: number; now: number; begun: boolean }) {
  const left = Math.ceil((starts - now) / MIN);
  if (begun || left <= 0)
    return (
      <b data-until="now" className="type-title block text-center">
        <Fit max={54}>{begun ? "It’s on" : "Any minute now"}</Fit>
      </b>
    );
  if (left > 90)
    return (
      <b data-until="hour" className="type-title block text-center">
        <Fit max={64}>{hourOf(starts)}</Fit>
      </b>
    );
  return (
    // (To what, too: a number of minutes by itself was a riddle to whoever had just walked in.)
    <p data-until={left} className="flex items-center justify-center gap-3">
      <b className="type-score leading-none" style={{ fontSize: "4.5rem" }}>
        {left}
      </b>
      <b className="type-caption gl-26 leading-none">
        {left === 1 ? "minute" : "minutes"}
        <br />
        to {startWord(LEAGUE)}
      </b>
    </p>
  );
}

export function OpenLobby({ r, who, hidden, saying, card, along, onPeople, onOne, onTalk, onLeave, onMe, read, letters, onLetters }: { /** Its four; none in one from before there were any. */ letters: string | null; /** Them, large. */ onLetters: () => void; /** You, tapped: your face and your name. */ onMe: () => void; /** The last thing said that you've seen. */ read: number; /** What there is to play along with. */ along: ReactNode; r: InRoom; /** Everyone who's in it, you first. */ who: Who[]; hidden: ReadonlySet<string>; saying: Saying; /** Something said to all. */ card: ReactNode; onPeople: () => void; onOne: (w: Who) => void; onTalk: () => void; onLeave: () => void }) {
  const { link, now } = r;
  const m = link.s.meta!;
  const at = link.time(now);
  // ESPN's word on this phone, once it's here; till then, whoever was first in it.
  const teams: [string, string][] = r.facts?.sides.length === 2 ? r.facts.sides.map((s) => [s.short, s.color ?? ""]) : m.game.teams;
  const starts = r.facts?.starts ?? m.game.starts;
  /** Signed in, there are the other ways to watch it under who's here, alone in it or not. */
  const here = !!useHere();
  const { sent, send } = useSend(letters ?? "", gameLine(teams));
  const [how, setHow] = useState(false);
  const [hops, setHops] = useState(0);
  const left = m.started == null ? null : m.started - at;
  const tick = left == null ? null : Math.ceil(left / 1000);
  const quiet = tick != null ? "invisible" : "";
  const lines = link.s.lines.filter((l) => who.some((w) => w.id === l.who) && !hidden.has(l.who));
  const joined = joinedOf(link.s.who, link.s.lines, link.s.me, hidden);
  /** The box has less room beside what's just been said, and it's that you'd be answering. */
  const reply = link.s.lines.some((l) => l.id > read && l.who !== link.s.me && !hidden.has(l.who) && who.some((w) => w.id === l.who)) ? "Reply" : cameNow(joined, at) ? "Say hi" : undefined;
  const speaking = justSaid(lines, at).join();
  const said = useMemo(() => speaking.split(",").filter(Boolean), [speaking]);
  const bots = useMemo(() => Array.from({ length: Math.max(0, TABLE - who.length) }, (_, i) => `seat:${i}`), [who.length]);
  const self = link.s.me;
  const people = useMemo(
    () => [...who.map((w) => ({ id: w.id, name: w.name, you: w.id === self, gone: seenOf(w, at, { lobby: true }).line === "lost" })), ...bots.map((id) => ({ id, name: "Bot" }))],
    [who, self, at, bots]
  );
  const [mineQ, setMineQ] = useState<{ n: number; a: 0 | 1 } | null>(null);
  const clock = useCallback(() => link.time(), [link]);
  const z = useQuiz({ told: link.s, pool: r.pool, at: clock, who, mine: mineQ, on: m.quiz && m.started == null, bots });
  const quiz = !!z?.q;
  const right = z?.table.find((x) => x.id === link.s.me)?.right ?? 0;
  const got = quiz && z!.phase === "over" && z!.mine != null ? (z!.mine === z!.q!.right ? `You got it. ${right} right` : "Not that one") : null;
  const crowned = useMemo(() => new Set(z?.crowns ?? []), [z?.crowns]);
  const was = useContext(CrownContext);
  const [short, setShort] = useState(() => innerHeight / textScale() < 700);
  useEffect(() => {
    const on = () => setShort(innerHeight / textScale() < 700);
    addEventListener("resize", on);
    return () => removeEventListener("resize", on);
  }, []);
  const page = (
    <main data-open-lobby={who.length} className={`dark relative isolate flex h-[100dvh] min-h-[520px] flex-col overflow-hidden text-white ${left != null && left <= 700 ? "" : "bg-[#06080c]"}`}>
      <span className="absolute inset-0 -z-10">
        <Fields sides={teams.map((t) => ({ name: t[0], color: t[1] || null }))} parted={left != null && left <= 700} />
      </span>
      {tick != null && tick > 0 && tick <= 3 && (
        <span className="pointer-events-none absolute inset-x-0 top-8 grid h-[232px] place-items-center" aria-live="assertive">
          <b key={tick} data-count={tick} className="type-score gl-240 gl-count">
            {tick}
          </b>
        </span>
      )}
      <div className={`flex min-h-0 flex-1 flex-col transition-opacity duration-200 ${left != null && left <= 700 ? "pointer-events-none opacity-0" : ""}`}>
        <header className={`flex items-start justify-between gap-3 px-4 pt-[calc(12px+env(safe-area-inset-top,0px))] ${quiet}`}>
          <span className="min-w-0 flex-1">
            <h1 className="type-caption gl-22 truncate leading-none">{gameLine(teams)}</h1>
            <button type="button" data-people-open onClick={onPeople} disabled={who.length < 2 && !here} className="nd-press relative mt-1.5 flex items-baseline gap-1 text-row font-semibold after:absolute after:-inset-x-2 after:-inset-y-2.5 after:content-[''] focus-visible:outline-2 focus-visible:outline-white">
              {who.length > 1 ? (
                <>
                  Public, <b className="type-num gl-20 leading-none">{who.length}</b> here
                  <ChevronDown className="size-4 self-center" strokeWidth={2.75} aria-hidden />
                </>
              ) : (
                <>
                  Public
                  {here && <ChevronDown className="size-4 self-center" strokeWidth={2.75} aria-hidden />}
                </>
              )}
            </button>
          </span>
          {/* The word, as in a private one's: an X over a room of people didn't say whose it would shut. */}
          <button type="button" data-leave onClick={onLeave} className="nd-press h-11 flex-none rounded-full bg-[#06080c]/55 px-3.5 text-row font-bold focus-visible:outline-2 focus-visible:outline-white max-[359px]:px-3">
            Leave
          </button>
        </header>
        {letters && (
          <div className={`mx-4 mt-2.5 flex h-11 overflow-hidden rounded-[3px] bg-[#06080c]/55 ${quiet}`}>
            <button type="button" data-letters-small={letters} onClick={onLetters} aria-label={`This room’s letters are ${letters.split("").join(" ")}. Show them large`} className="nd-press flex min-w-0 flex-1 items-center gap-2.5 pl-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white">
              <b className="type-score gl-26 leading-none tracking-[.02em]">{letters}</b>
              {/* (Where it goes in, on a phone with room for that: on a narrower one it ran under Send. The letters, tapped, say it.) */}
              <span className="min-w-0 text-detail font-semibold leading-tight text-white/85 max-[409px]:hidden">gameyourshow.com/play</span>
              <span className="min-w-0 text-detail font-semibold leading-tight text-white/85 min-[410px]:hidden">Room code</span>
            </button>
            <button type="button" data-send-lobby onClick={send} className="nd-press flex flex-none items-center gap-2 bg-white/[.16] px-3.5 text-row font-bold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white">
              {sent ? "Copied" : "Send"}
              <Share2 className="size-4" strokeWidth={2.5} aria-hidden />
            </button>
          </div>
        )}
        {/* (On a short phone it gives its place to how the two compare.) */}
        <div className={`px-4 ${short && quiz && z!.phase === "over" && !z!.rest ? "hidden" : ""} ${short && quiz ? "mt-1" : "mt-4"} ${quiet}`}>
          <Until starts={starts} now={at} begun={r.begun} />
        </div>
        <div data-quiz-room className={`flex min-h-0 flex-1 flex-col ${quiz ? "[clip-path:inset(-300px_-16px_0)]" : ""}`}>
          <Crowd people={people} grey={quiz ? z!.grey : undefined} run={quiz ? z!.run : null} fate={quiz ? z!.fate : null} falls={z?.falls} on={{}} hops={{ [link.s.me!]: hops }} onTap={(id) => (id === link.s.me ? onMe() : ((w) => w && onOne(w))(who.find((w) => w.id === id)))} tapWords="Who’s that?" said={said} tight={!!z?.more} className="mx-4 mt-1 min-h-0 flex-1" />
          {card && (
            <div className="relative z-40">
              <div className="absolute inset-x-0 bottom-0">{card}</div>
            </div>
          )}
          {got && (
            <p key={z!.k} role="status" data-own={z!.mine === z!.q!.right ? "right" : "wrong"} className={`gl-roll relative z-[31] mb-1.5 px-4 text-center text-body-small font-bold ${quiet}`}>
              {got}
            </p>
          )}
          {quiz && !z!.rest && (
            <div className={`relative z-[31] flex-none px-4 ${quiet}`}>
              <Trivia
                z={z!}
                small={short}
                colours={teams.map((t) => t[1])}
                bots={bots.length > 0}
                onNext={() => link.send({ k: "next", n: z!.k })}
                onPick={(a) => {
                  setMineQ({ n: z!.k, a });
                  setHops((n) => n + 1);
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
        <div className={`flex-none ${quiet}`}>{along}</div>
        {tick != null && <p className="absolute inset-x-0 bottom-10 text-center text-body font-bold">Everyone starts with 200 points</p>}
        <div className={`relative flex-none px-4 pb-[calc(12px+env(safe-area-inset-bottom,0px))] pt-2.5 ${quiet}`}>
          <Say dark {...saying} ask={reply}>
            <TalkButton joined={joined} at={at} lines={lines} me={link.s.me!} read={read} names={(id) => who.find((w) => w.id === id)?.name ?? ""} onOpen={onTalk} />
          </Say>
          {/* For whoever's never seen one; there's no host here to ask. */}
          <button type="button" data-how onClick={() => setHow(true)} className="nd-press relative mx-auto mt-2.5 block text-body-small font-bold underline underline-offset-4 after:absolute after:-inset-x-4 after:-inset-y-2.5 after:content-[''] focus-visible:outline-2 focus-visible:outline-white">
            How it works
          </button>
        </div>
      </div>
      <Sheet open={how} onClose={() => setHow(false)} title="How it works">
        <How back={false} />
      </Sheet>
    </main>
  );
  // Round it whether or not there's a question: taken off and put on again, everything in here would start over, and a sheet that's open would shut.
  return <CrownContext value={quiz ? crowned : was}>{page}</CrownContext>;
}
