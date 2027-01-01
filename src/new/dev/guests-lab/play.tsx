"use client";

// Playing in a room (docs/design-round/guests-shape.md): the built watch along's own parts (the field, the call with its two answers and the
// chips, the chat's lines), with what a crowd changes: everyone's answer is where the seam stops, and the table is the top five and the
// people round you. Local development only.
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Check, ChevronRight, Eye, EyeOff, Send, X } from "lucide-react";
import { addChip, SIZES, sumOf, TAP, winOf, type NightRow, type PointCall } from "@/lib/sports/call-points";
import { resultOf, standingOf, viewOf } from "@/lib/sports/call-view";
import { Pet } from "./pet";
import { Chip } from "../../ui/chip";
import { useChipMoves } from "../../ui/chip";
import { CouchPlate, MyBubble } from "../../ui/live-chat";
import { SpotStrip } from "../../sports/live-strip";
import { FootballLog } from "../../sports/play-log";
import { TeamMark } from "../../sports/parts";
import { Big, Mark, Pair, TimeLeft, Tray, kindOf } from "../../sports/midgame/parts";
import { useFilm } from "./room";
import { CHEERS } from "./board";
import { YourTeam } from "./drafting";
import { hereOf, paidInto, seenOf, type DraftRow } from "./games";
import { isBot, ordinal, tableAt, type Guest, type Night } from "./night";

const SLANT = "polygon(0 0,100% 0,calc(100% - 12px) 100%,0 100%)";
/** Past this many, a face each is a wall: they're counted. */
export const CROWD = 12;

export type Phase = "watch" | "ask" | "mine" | "closed" | "result";

/** How long each lasts in the film of a call. */
const FILM: [Phase, number][] = [["watch", 900], ["ask", 2600], ["mine", 2400], ["closed", 3000], ["result", 4600]];

export function Play({ night, room, calls, k, phase: still, at, film = false, host = false, signal = true, code = null, strangers = false, board, say, audience = false, replay = false, said = null, talk = "open", onTalk, onPeople, onTable, note, draft = null, card, over = false, gone = [], fresh = false, yours, before, upTo }: { /** The play it's at, with the calls as they stand. */ upTo?: number; /** What was said in the lobby: the talk carries on from it. */ before?: { who: string; text: string }[]; /** A member's own games, and this room among them, where a guest has only the room (show-yours.tsx). */ yours?: ReactNode; /** Taken out: still in the table, not in the room. */ gone?: string[]; /** You've only just come in: 200 and no place yet. */ fresh?: boolean; /** The game's done. */ over?: boolean; /** The draft as it stands, where there is one. */ draft?: DraftRow[] | null; /** Said to everyone, over the talk. */ card?: ReactNode; /** This many plays in, before any call (the kickoff). */ at?: number; night: Night; room: Guest[]; calls: PointCall[]; /** Which of the night's calls. */ k: number; phase: Phase; film?: boolean; host?: boolean; signal?: boolean; /** The room's four letters, for telling whoever's beside you. */ code?: string | null; /** Nobody here knows anybody: no talk, the plays instead. */ strangers?: boolean; /** A public room's board and what you can say on it, in place of the plays and the three reactions. */ board?: ReactNode; say?: ReactNode; /** Past the room's limit: your own count, and no place in the table. */ audience?: boolean; /** A game that's over, its plays given out again a few seconds apart. */ replay?: boolean; /** A line over the chat ("You're back"). */ said?: string | null; talk?: "locked" | "open"; onTalk?: () => void; onPeople?: () => void; onTable?: () => void; note?: ReactNode }) {
  const t = useFilm(film);
  const phase = useMemo(() => {
    if (!film) return still;
    let left = t;
    for (const [p, ms] of FILM) if ((left -= ms) < 0) return p;
    return "result" as Phase;
  }, [film, t, still]);
  const c = night.calls[k];
  const call = calls[k];
  const you = room.find((g) => g.you)!;
  const settled = phase === "result";
  const plays = over ? night.plays : night.plays.slice(0, upTo ?? at ?? (settled ? c.j : c.i) + 1);
  const last = plays[plays.length - 1];
  const asked = useMemo(() => tableAt(calls, over ? calls.length : at ? 0 : settled ? k + 1 : k), [calls, k, settled, at, over]);
  const table = over && draft ? paidInto(asked, draft) : asked;
  const me = fresh ? null : (table.find((r) => r.you) ?? null);
  const lead = table[0] ?? null;
  const here = hereOf(room.filter((g) => !gone.includes(g.id)));
  const lost = room.filter((g) => seenOf(g).line === "lost").length;
  const team = draft?.find((r) => r.who === you.id) ?? null;
  const [away, home] = night.sides;
  const where = over ? "Final" : `${ordinal(last.period)} · ${last.clock ?? ""}`;
  return (
    <div role="dialog" aria-label="The game" data-watch-along data-play={phase} className="dark absolute inset-0 flex flex-col overflow-hidden bg-[#0b0a10] text-foreground">
      <header className="grid grid-cols-[44px_1fr_auto] items-center gap-2 px-4 pt-2.5">
        <button type="button" aria-label="Leave" className="grid size-11 place-items-center rounded-full bg-card">
          <X className="size-5" aria-hidden />
        </button>
        <span className="flex items-center gap-1.5">
          <TeamMark abbr={away.abbr} color={away.color} size="sm" />
          <b className={`type-num gl-30 w-8 text-center leading-none ${last.score[away.id] >= last.score[home.id] ? "" : "text-muted-foreground"}`}>{last.score[away.id] ?? 0}</b>
          <b className={`type-num gl-30 w-8 text-center leading-none ${last.score[home.id] >= last.score[away.id] ? "" : "text-muted-foreground"}`}>{last.score[home.id] ?? 0}</b>
          <TeamMark abbr={home.abbr} color={home.color} size="sm" />
        </span>
        <span className="text-right">
          <b className="type-caption gl-17 block leading-tight">{where}</b>
          <small className="flex items-center justify-end gap-1.5 text-detail text-muted-foreground">
            {!replay && !over && <i aria-hidden className={`size-2 rounded-full ${signal ? "bg-live" : "bg-edge"}`} />}
            {over ? "" : replay ? "Played back" : signal ? "Live" : "No signal"}
            {code && <Code code={code} />}
          </small>
        </span>
      </header>
      {host && (
        <div className="mx-4 mt-2 flex h-11 flex-none items-center gap-2 rounded-[4px] bg-card pl-3" data-host-bar>
          <button type="button" onClick={onPeople} className="nd-press flex h-11 min-w-0 flex-1 items-center gap-1 text-left text-row font-bold">
            {here} here
            {lost > 0 && <span className="font-semibold text-muted-foreground">{lost} lost connection</span>}
            <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
          </button>
        </div>
      )}
      {/* You in this room: your points, your place, and the way to the table. */}
      {yours ?? (
        <button type="button" data-you-bar onClick={onTable} className="nd-press mx-4 mt-2 block w-[calc(100%-2rem)] flex-none rounded-[4px] bg-card text-left">
          <YouLine you={you} me={me} lead={fresh ? null : lead} words={me?.place ? `${ordinal(me.place)} of ${room.length}` : audience ? "points, in Sam’s audience" : room.some((g) => isBot(g.id)) ? "points" : `points, ${room.length} playing`} />
          {team && <YourTeam row={team} of={draft!.length} night={night} />}
        </button>
      )}
      <div className="mt-1.5 flex-none [&>section]:mt-0">
        <SpotStrip sides={night.sides} plays={plays} lines={{}} people={night.people} />
      </div>
      <div className="relative mt-1 min-h-0 flex-1 border-t border-border">
        <div data-mid-place className="pointer-events-none absolute inset-x-0 top-px z-10 overflow-hidden pb-10 pl-3">
          {phase !== "watch" && <Plate key={`${k}`}>{phase === "result" ? <Came night={night} k={k} room={room} call={call} /> : <Asked night={night} k={k} room={room} call={call} phase={phase} left={me?.bank ?? 200} />}</Plate>}
        </div>
        {!strangers && !board && note}
        {board ? (
          <div className={`absolute inset-0 flex flex-col ${phase !== "watch" ? "pt-[206px]" : ""}`}>
            {note}
            <div className="relative min-h-0 flex-1">{board}</div>
          </div>
        ) : strangers ? <Plays night={night} upTo={plays.length} under={phase !== "watch"} live={!replay} note={note} /> : <Talk room={room} said={said} where={`${last.clock ?? ""}`} lines={at ? 1 : LINES.length} before={before} />}
        {card}
      </div>
      {say ? say : strangers ? <Reactions /> : <Composer talk={talk} onTalk={onTalk} />}
    </div>
  );
}

/** You in this room, a line: your points, your place, whoever's in front. */
export function YouLine({ you, me, lead, words }: { you: Guest; me: NightRow | null; lead: NightRow | null; words: string }) {
  return (
    <span className="flex h-[52px] items-center gap-2.5 px-3">
      <span className="rounded-[3px] outline-2 outline-offset-1 outline-foreground">
        <Pet id={you.id} name={you.name} size={28} />
      </span>
      <Chip size={16} />
      <b key={me?.bank} data-bank className="type-num gl-26 gl-roll leading-none">
        {me?.bank ?? 200}
      </b>
      <span className="min-w-0 flex-1 truncate text-row font-semibold text-muted-foreground">{words}</span>
      {lead?.place && !lead.you && (
        <span className="flex flex-none items-center gap-1.5 text-body-small font-semibold text-muted-foreground">
          <Pet id={lead.who} name={lead.name} size={22} />
          {lead.name} {lead.bank}
        </span>
      )}
      <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
    </span>
  );
}

/** The four letters, always in sight; a tap covers them, for someone who's streaming their phone. */
export function Code({ code, big = false, covered, onCover }: { code: string; big?: boolean; /** Covered along with something else of yours. */ covered?: boolean; onCover?: (v: boolean) => void }) {
  const [own, setOwn] = useState(false);
  const hid = covered ?? own;
  const setHid = onCover ?? setOwn;
  return (
    <button type="button" data-code={hid ? "hidden" : code} onClick={() => setHid(!hid)} aria-label={hid ? "Show the code" : `Code ${code.split("").join(" ")}. Hide it`} className="relative flex items-center gap-1.5 text-foreground after:absolute after:-inset-x-2 after:-inset-y-3 after:content-['']">
      <b className={`type-num tracking-[.06em] ${big ? "gl-26" : "text-num-row"}`}>{hid ? "••••" : code}</b>
      {hid ? <EyeOff className="size-4 text-muted-foreground" aria-hidden /> : <Eye className="size-4 text-muted-foreground" aria-hidden />}
    </button>
  );
}

/** The app's own play log, newest first, clear of the call over it: what strangers have in place of the talk, and enough to play by with no TV on. */
function Plays({ night, upTo, under, live, note }: { night: Night; upTo: number; under: boolean; live: boolean; note?: ReactNode }) {
  return (
    <div className={`absolute inset-0 flex flex-col ${under ? "pt-[226px]" : ""}`}>
      {note}
      <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none]">
        <FootballLog plays={night.plays.slice(0, upTo)} sides={night.sides} league={night.league} scoresOnly={false} live={live} />
      </div>
    </div>
  );
}

/** Among strangers there's nothing to type: the three reactions, a thumb each. */
function Reactions() {
  return (
    <div className="relative z-20 flex flex-none gap-2 border-t border-border bg-background px-3 pb-[calc(env(safe-area-inset-bottom,0px)+12px)] pt-2" data-reactions>
      {CHEERS.map((x) => (
        <button key={x} type="button" aria-label={`React ${x}`} className="nd-press gl-26 grid h-12 flex-1 place-items-center rounded-[4px] bg-card">
          {x}
        </button>
      ))}
    </div>
  );
}

/** The graphic a call is on, from behind the field (midgame.tsx Plate, its own move and shape). */
function Plate({ children }: { children: ReactNode }) {
  return (
    <div className="pointer-events-auto relative motion-safe:animate-[mid-in_.42s_cubic-bezier(.16,1,.3,1)_both]" style={{ width: "min(350px, calc(100% - 12px))", filter: "drop-shadow(0 10px 18px rgba(0,0,0,.5))" }}>
      <div className="relative bg-plate text-plate-foreground" style={{ clipPath: SLANT }}>
        {children}
      </div>
    </div>
  );
}

function useView(night: Night, k: number) {
  const c = night.calls[k];
  return useMemo(() => viewOf(c.make, c.at, night.plays, night.sides, night.people), [c, night]);
}

function Asked({ night, k, room, call, phase, left }: { night: Night; k: number; room: Guest[]; call: PointCall; phase: Phase; left: number }) {
  const v = useView(night, k);
  const mine = call.answers.find((a) => a.you) ?? null;
  const [picked, setPicked] = useState<string | null>(null);
  const [pile, setPile] = useState([TAP]);
  const bet = sumOf(pile);
  const chose = picked ?? (phase === "ask" ? null : (mine?.answer ?? null));
  const closed = phase === "closed";
  useChipMoves(chose, bet);
  const crowd = room.length > CROWD;
  const odds = call.odds;
  const said = closed && !crowd ? call.answers.map((a) => ({ who: a.who, name: a.name, userId: a.who, you: a.you, bot: false, answer: a.answer, bet: a.bet })) : chose ? [{ who: "g:you", name: "You", userId: "g:you", you: true, bot: false, answer: chose, bet }] : [];
  const label = v.answers.find((a) => a.value === chose)?.label;
  return (
    <div data-ask={phase} className="pb-3 pl-3 pr-5 pt-2.5">
      <div className="mb-2.5 flex items-start gap-2.5">
        <Mark v={v} sides={night.sides} league={night.league} />
        <span className="min-w-0 flex-1">
          <span className="type-small block text-muted-foreground">{closed ? `Closed. ${call.answers.length} of ${room.length} answered` : v.lead}</span>
          <b className="type-head mt-0.5 block text-balance font-bold">
            <Big text={v.ask} n={v.track?.to} />
          </b>
        </span>
      </div>
      {closed && crowd ? <Room v={v} call={call} mine={chose} /> : <Pair v={v} odds={odds} bet={bet} sides={night.sides} league={night.league} mine={chose} said={said} onAnswer={closed ? undefined : setPicked} />}
      <div className="-mb-2 mt-1 flex h-11 items-center gap-2.5">
        {!closed && <Tray chips={SIZES} pile={pile} left={left} most={40} onChip={(n) => setPile((x) => addChip(x, n, left, 40))} onBack={() => setPile((x) => x.slice(0, -1))} />}
        <small className="type-small min-w-0 text-muted-foreground">{closed ? `${label ? `Your ${bet} wins ${winOf(bet, odds?.[chose!] ?? 50)}. ` : ""}We’ll know ${KNOWN(night, k)}` : chose ? "You can still change it" : "Only points. Gone if it’s wrong"}</small>
      </div>
      {phase === "ask" && <TimeLeft ms={25_000} held={false} />}
    </div>
  );
}

/** When a call's answer comes, in words. */
function KNOWN(night: Night, k: number) {
  const to = night.calls[k].make.part?.to;
  return to?.kind === "unit" ? "when this drive ends" : to?.kind === "period" ? (to.period === 2 ? "by halftime" : `by the end of the ${ordinal(to.period)}`) : night.calls[k].make.call === "next" ? "when someone scores" : "by the end";
}

/** Everyone's answer at once, on every phone as the call closes: the seam between the two goes to where the room split. */
function Room({ v, call, mine, right = null }: { v: ReturnType<typeof viewOf>; call: PointCall; mine: string | null; /** Which it was, once it's known. */ right?: string | null }) {
  const [a, b] = v.answers;
  const n = [a, b].map((x) => call.answers.filter((y) => y.answer === x.value).length);
  const share = n[0] / Math.max(1, n[0] + n[1]);
  const [open, setOpen] = useState(!!right);
  useEffect(() => {
    const id = setTimeout(() => setOpen(true), 180);
    return () => clearTimeout(id);
  }, []);
  // Never so thin its own word goes.
  const at = (open ? Math.max(0.27, Math.min(0.73, share)) : 0.5) * 100;
  const half = (x: (typeof v.answers)[number], i: number) => {
    const on = mine === x.value;
    const won = right === x.value;
    const clip = i ? `polygon(calc(${at}% + 6px) 0, 100% 0, 100% 100%, calc(${at}% - 2px) 100%)` : `polygon(0 0, calc(${at}% + 2px) 0, calc(${at}% - 6px) 100%, 0 100%)`;
    return (
      <span key={x.value} className={`gl-seam absolute inset-0 block ${on ? "bg-[color-mix(in_oklab,var(--foreground)_24%,var(--plate))]" : "bg-[color-mix(in_oklab,var(--foreground)_9%,var(--plate))]"}`} style={{ clipPath: clip, boxShadow: won ? "inset 0 3px 0 var(--good)" : on ? "inset 0 2px 0 var(--foreground)" : undefined, opacity: right && !won ? 0.55 : 1 }}>
        <span className={`absolute inset-y-0 flex flex-col justify-center ${i ? "right-3 items-end" : "left-3"}`}>
          <b className={`type-num gl-26 flex items-center gap-1 leading-none ${won ? "text-good" : ""}`}>
            {won && <Check className="size-5" strokeWidth={3.5} aria-hidden />}
            <span className="gl-roll inline-block">{n[i]}</span>
          </b>
          <span className="type-small mt-1 font-bold">{on ? `${x.label}, with you` : x.label}</span>
        </span>
      </span>
    );
  };
  return (
    <span className="relative block h-[66px]" data-room={`${n[0]}-${n[1]}`} role="img" aria-label={`${n[0]} of you said ${a.label}, ${n[1]} said ${b.label}`}>
      {half(a, 0)}
      {half(b, 1)}
    </span>
  );
}

/** What came of it, and what it did for you. */
function Came({ night, k, room, call }: { night: Night; k: number; room: Guest[]; call: PointCall }) {
  const c = night.calls[k];
  const v = useView(night, k);
  const mine = call.answers.find((a) => a.you) ?? null;
  const st = standingOf(c.make, night.plays.slice(0, c.j + 1), c.j >= night.plays.length - 1);
  const r = resultOf(v, c.make, st, night.sides, mine?.answer ?? null);
  const won = !!mine && r.right === true;
  const bet = mine?.bet ?? 0;
  const had = call.answers.filter((a) => call.right?.includes(a.answer) && !a.you);
  return (
    <div data-came={r.right == null ? "off" : won ? "won" : "lost"} className="pb-3 pl-3 pr-5 pt-2.5">
      <div className="mb-2.5 flex items-start gap-2.5">
        <Mark v={v} sides={night.sides} league={night.league} />
        <span className="min-w-0 flex-1">
          <b className="type-head block text-balance">{r.what}</b>
          <span className={`type-small mt-0.5 block ${won ? "font-bold text-good" : "text-muted-foreground"}`}>{r.how}</span>
        </span>
        {bet > 0 && r.right != null && (
          <span className="flex flex-none items-center gap-1.5">
            <Chip n={bet} kind={kindOf(bet)} size={26} className={won ? "" : "grayscale"} />
            <b className={`type-num gl-26 ${won ? "text-good" : "text-muted-foreground"}`}>{won ? `+${winOf(bet, call.odds?.[mine!.answer] ?? 50)}` : `−${bet}`}</b>
          </span>
        )}
      </div>
      {room.length > CROWD ? (
        <Room v={v} call={call} mine={mine?.answer ?? null} right={call.right?.[0] ?? null} />
      ) : (
        had.length > 0 && (
          <span className="flex items-center gap-1.5">
            <span className="flex flex-none gap-0.5">
              {had.slice(0, 6).map((a) => (
                <Pet key={a.who} id={a.who} name={a.name} size={20} />
              ))}
            </span>
            <small className="type-small truncate text-muted-foreground">{had.length > 2 ? `${had.length} others` : had.map((a) => a.name).join(" and ")} called it{won ? " too" : ""}</small>
          </span>
        )
      )}
    </div>
  );
}

// ---- the talk ----

const LINES: [who: number, text: string][] = [
  [1, "Welcome in, everyone"],
  [3, "How is nobody touching him"],
  [5, "This got close fast"],
  [7, "Snacks. Back in 5"],
  [1, "Watch the left side here"],
  [4, "I looked away for one minute"],
  [6, "They always run it here"],
  [3, "Called it"],
];

function Talk({ room, said, where, lines, before = [] }: { before?: { who: string; text: string }[]; room: Guest[]; said: string | null; where: string; lines: number }) {
  const people = room.filter((g) => !g.you);
  return (
    <ol className={`absolute inset-0 flex flex-col ${lines > 4 ? "justify-end" : ""} gap-2 overflow-hidden px-3 pb-2 pt-3 [mask-image:linear-gradient(transparent,#000_24px)]`}>
      {before.map((x, i) => {
        const g = room.find((r) => r.id === x.who)!;
        return g.you ? (
          <MyBubble key={`b${i}`} when="Lobby" fresh={false}>
            {x.text}
          </MyBubble>
        ) : (
          <CouchPlate key={`b${i}`} userId={g.id} name={g.name} when="Lobby" fresh={false}>
            {x.text}
          </CouchPlate>
        );
      })}
      {(before.length ? [] : LINES.slice(0, lines)).map(([w, text], i) => {
        const g = w === 1 ? room.find((x) => x.id === "g:sam")! : people[(w - 1) % people.length];
        if (g.you)
          return (
            <MyBubble key={i} when={lines === 1 ? "Pre" : clockOf(where, LINES.length - i)} fresh={false}>
              {text}
            </MyBubble>
          );
        return (
          <CouchPlate key={i} userId={g.id} name={g.name} when={lines === 1 ? "Pre" : clockOf(where, LINES.length - i)} fresh={false}>
            {text}
          </CouchPlate>
        );
      })}
      {said === "talked" && (
        <MyBubble when={where} fresh>
          Told you
        </MyBubble>
      )}
    </ol>
  );
}

/** The talk's own times, back from now. */
const clockOf = (now: string, back: number) => {
  const [m, s] = now.split(":").map(Number);
  const t = m * 60 + s + back * 23;
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
};

/** What you say. In a friends' room anyone types; the host can keep it to whoever's signed in, and then the field is the way to that. */
function Composer({ talk, onTalk }: { talk: "locked" | "open"; onTalk?: () => void }) {
  return (
    <div className="relative z-20 flex flex-none items-center gap-1 border-t border-border bg-background px-3 pb-[calc(env(safe-area-inset-bottom,0px)+12px)] pt-2">
      <button type="button" data-talk={talk} onClick={onTalk} className="h-11 min-w-0 flex-1 rounded-full bg-card px-4 text-left text-body text-muted-foreground">
        {talk === "locked" ? "Sign in to type" : "Say something"}
      </button>
      {CHEERS.map((x) => (
        <button key={x} type="button" aria-label={`React ${x}`} className="nd-press gl-22 grid size-11 place-items-center rounded-full">
          {x}
        </button>
      ))}
      {talk === "open" && (
        <button type="button" aria-label="Send" className="grid size-11 place-items-center rounded-full bg-card text-muted-foreground">
          <Send className="size-5" aria-hidden />
        </button>
      )}
    </div>
  );
}

// ---- the table ----

/** The night's table: everyone up to a dozen; past that the top five, and you with whoever's just above and below. */
export function RoomTable({ rows, notes }: { rows: NightRow[]; /** What to say of each in place of how many they had right: their draft. */ notes?: Map<string, string> }) {
  const at = rows.findIndex((r) => r.you);
  const small = rows.length <= CROWD;
  const top = small ? rows : rows.slice(0, 5);
  const near = small ? [] : at <= 6 ? rows.slice(5, Math.max(5, at + 2)) : rows.slice(at - 1, at + 2);
  const row = (r: NightRow) => (
    <li key={r.who} data-row={r.name} className={`flex h-11 items-center gap-2.5 px-3 ${r.you ? "chosen" : ""}`}>
      <span className="type-num w-7 flex-none text-num-row text-muted-foreground">{r.place}</span>
      <Pet id={r.who} name={r.name} size={26} />
      <b className={`type-row min-w-0 flex-1 truncate ${r.you ? "font-extrabold" : ""}`}>{r.you ? "You" : r.name}</b>
      <small className="type-small flex-none tabular-nums text-muted-foreground">{notes ? notes.get(r.who) : r.of ? `${r.right} of ${r.of} right` : ""}</small>
      <b className={`type-num gl-22 w-12 flex-none text-right leading-none ${r.place === 1 || r.you ? "" : "text-muted-foreground"}`}>{r.bank}</b>
    </li>
  );
  return (
    <div className="-mx-3" data-table={rows.length}>
      <ol>{top.map(row)}</ol>
      {!small && at > 6 && (
        <p aria-hidden className="flex h-6 items-center gap-1 pl-4">
          {[0, 1, 2].map((i) => (
            <i key={i} className="size-1 rounded-full bg-edge" />
          ))}
        </p>
      )}
      <ol>{near.map(row)}</ol>
    </div>
  );
}
