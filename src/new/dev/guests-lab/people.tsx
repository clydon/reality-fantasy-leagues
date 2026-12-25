"use client";

// Who's here, and what anyone can do about somebody (docs/design-round/guests-shape.md, "Running a room"): the night's one sheet (the table, the
// draft, who's here), a person, the room's vote, being taken out and asking back, and who has the room when its host is gone.
// Local development only.
import { useState, type ReactNode } from "react";
import { ChevronRight, DoorOpen, EyeOff, Flag, MessageSquareOff, UserMinus, Users, WifiOff } from "lucide-react";
import { Btn } from "../../ui/parts";
import { Sheet } from "../../ui/sheet";
import { TimeLeft } from "../../sports/midgame/parts";
import { TeamsTable } from "./drafting";
import { hereOf, needs, paidInto, payOf, PAYS, seenOf, type DraftRow, type Seen } from "./games";
import { Pet } from "./pet";
import { Rules, type JoinRule } from "./playing";
import { RoomTable } from "./play";
import { Bar, Fields } from "./room";
import { HOST, tableAt, type Guest, type Night } from "./night";
import type { PointCall } from "@/lib/sports/call-points";

/** A face as the room last heard of it: grey once the connection's gone, with the mark for it. */
function Here({ g, seen, size }: { g: Guest; seen: Seen; size: number }) {
  const off = seen.line === "lost" || seen.line === "gone";
  return (
    <span className="relative flex-none">
      <span className={`block ${off ? "opacity-45 grayscale" : ""} ${g.you ? "rounded-[3px] outline-2 outline-offset-1 outline-foreground" : ""}`}>
        <Pet id={g.id} size={size} />
      </span>
      {seen.line === "lost" && (
        <span className="absolute -bottom-1 -right-1 grid size-[18px] place-items-center rounded-full bg-card">
          <WifiOff className="size-3 text-live" strokeWidth={2.75} aria-hidden />
        </span>
      )}
    </span>
  );
}

const Tag = ({ children }: { children: ReactNode }) => <span className="type-caption flex-none rounded-[2px] bg-accent px-1.5 py-0.5 text-detail leading-none">{children}</span>;

/** A lot of people at once, from a code that's got about: how many and since when, and the host's one tap for all of them. */
function Flood({ n, onOut }: { n: number; onOut?: () => void }) {
  return (
    <div data-flood={n} className="mt-2 flex items-center gap-3 rounded-[4px] bg-background py-2.5 pl-3 pr-2.5">
      <span className="min-w-0 flex-1">
        <b className="type-head block">{n} people just came in</b>
        <span className="mt-0.5 block text-body-small text-muted-foreground">In the last 5 minutes. They’re first below</span>
      </span>
      <button type="button" onClick={onOut} className="nd-press h-11 flex-none rounded-[3px] px-3 text-row font-bold text-live outline-1 -outline-offset-1 outline-edge">
        Remove all {n}
      </button>
    </div>
  );
}

/** Everybody: whoever's lost their connection first, since that's what anyone opens this to see; then the host, you and the rest as they came; then
 *  whoever left. A crowd is two across. */
export function Everyone({ room, lobby = false, away = false, fresh = 0, onOne, behind }: { behind?: Map<string, number>; room: Guest[]; lobby?: boolean; /** The host's lost their connection. */ away?: boolean; /** How many came in the last five minutes. */ fresh?: number; onOne?: (g: Guest) => void }) {
  const seen = (g: Guest): Seen => (away && g.id === HOST ? { line: "lost", words: "Lost connection, 4 min ago" } : apart(g, seenOf(g, lobby)));
  // Whose TV is well behind, once they're here: a few seconds is nothing.
  const apart = (g: Guest, s: Seen): Seen => (!behind || (s.line !== "here" && s.line !== "quiet") ? s : { ...s, words: (behind.get(g.id) ?? 0) > 9 ? `TV’s ${behind.get(g.id)} seconds behind` : "" });
  const first = (g: Guest) => (g.id === HOST ? 2 : g.you ? 1 : 0);
  const on = room.filter((g) => ["here", "quiet", "away"].includes(seen(g).line)).sort((a, b) => first(b) - first(a));
  const lost = room.filter((g) => seen(g).line === "lost");
  const came = fresh ? on.slice(-fresh) : [];
  const parts: [string, Guest[]][] = [
    ["Just came in", came],
    ["Lost connection", lost],
    [lost.length || fresh ? "Here" : "", on.filter((g) => !came.includes(g))],
    ["Left", room.filter((g) => seen(g).line === "gone")],
  ];
  const crowd = room.length > 12;
  return (
    <div data-everyone={room.length}>
      {parts.map(([name, xs]) =>
        xs.length ? (
          <section key={name}>
            {name && (
              <h3 className="mb-1 mt-4 flex items-baseline gap-1.5 text-body font-bold first:mt-1">
                {name} <span className="type-num text-num-row text-muted-foreground">{xs.length}</span>
              </h3>
            )}
            <ul className={crowd ? "grid grid-cols-2 gap-x-3" : ""}>
              {xs.map((g) => {
                const s = seen(g);
                // Under a heading that's said it already, only when.
                const words = name === "Lost connection" ? s.words.replace("Lost connection, ", "").replace(/^./, (c) => c.toUpperCase()) : name === "Left" ? s.words.replace("Left in", "In") : s.words;
                return (
                  <li key={g.id} className="border-t border-border first:border-t-0">
                    <button type="button" data-person={g.name} disabled={g.you} onClick={() => onOne?.(g)} className={`nd-press flex w-full items-center gap-3 text-left ${crowd ? "h-[50px]" : "min-h-[52px] py-1.5"}`}>
                      <Here g={g} seen={s} size={crowd ? 28 : 32} />
                      <span className="min-w-0 flex-1">
                        <b className="type-row block truncate">{g.you ? "You" : g.name}</b>
                        {words && <small className="type-small block truncate text-muted-foreground">{crowd ? words.replace("Missed the last 3 questions", "Missed 3 questions").replace("Came in the", "Came in") : words}</small>}
                      </span>
                      {g.id === HOST && <Tag>Host</Tag>}
                      {!g.you && !crowd && <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null
      )}
    </div>
  );
}

export type Tab = "points" | "draft" | "here";
/** The night's one sheet: the table, the draft when there is one, and who's here. Your own line opens it on the table; the host's bar, on people. */
export function NightSheet({ open, onClose, tab: at, night, room, calls, k, draft = null, over = false, host = false, join: rule = "yes", type: typing = true, onOne, away = false, fresh = 0, ending: asked = false, behind }: { /** On a show: how many seconds behind the first of them each one's TV is. */ behind?: Map<string, number>; open: boolean; onClose: () => void; tab: Tab; night: Night; room: Guest[]; calls: PointCall[]; k: number; draft?: DraftRow[] | null; /** The game's done: the draft has paid. */ over?: boolean; host?: boolean; join?: JoinRule; /** Whether anyone can type. */ type?: boolean; onOne?: (g: Guest) => void; away?: boolean; fresh?: number; /** On the question before it ends for everyone. */ ending?: boolean }) {
  const [ending, setEnding] = useState(asked);
  const [type, setType] = useState(typing);
  const [join, setJoin] = useState(rule);
  const [tab, setTab] = useState(at);
  const paid = (who: string) => (over && draft ? payOf(draft, who) : 0);
  const table = tableAt(calls, k);
  const rows = over && draft ? paidInto(table, draft) : table;
  const here = hereOf(room) - (away ? 1 : 0);
  const tabs: [Tab, string][] = [["points", "Points"], ...(draft ? ([["draft", "The draft"]] as [Tab, string][]) : []), ["here", `Who’s here, ${here}`]];
  return (
    <Sheet
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title="Tonight"
      tall
      bar={
        <div role="tablist" className="flex gap-[3px] px-4 pb-2" data-night-tabs={tab}>
          {tabs.map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} data-tab={id} onClick={() => setTab(id)} className={`nd-press h-11 min-w-0 flex-1 truncate rounded-[3px] px-1.5 text-row font-bold ${tab === id ? "chosen" : "text-muted-foreground"}`}>
              {label}
            </button>
          ))}
        </div>
      }
      foot={
        host && ending && tab === "here" ? (
            <div data-ending>
              <p className="text-body font-bold">End it for all {here}?</p>
              <p className="text-body-small text-muted-foreground">Everyone gets the table as it stands.</p>
              <div className="mt-3 flex gap-2.5">
                <Btn wide onClick={() => setEnding(false)}>
                  Keep going
                </Btn>
                <Btn wide className="text-live">
                  End it
                </Btn>
              </div>
            </div>
        ) : undefined
      }
    >
      {tab === "points" ? (
        <>
          <RoomTable rows={rows} notes={draft ? new Map(draft.map((r) => [r.who, over ? (paid(r.who) ? `Draft +${paid(r.who)}` : "") : r.place <= 3 ? `${["1st", "2nd", "3rd"][r.place - 1]} in the draft` : ""])) : undefined} />
          {draft && !over && <p className="mt-3 text-body-small text-muted-foreground">The draft pays at the end: {PAYS[0]} points for 1st, {PAYS[1]} for 2nd, {PAYS[2]} for 3rd.</p>}
        </>
      ) : tab === "draft" && draft ? (
        <>
          <TeamsTable rows={draft} room={room} night={night} pays={paid} />
          {!over && <p className="mt-3 text-body-small text-muted-foreground">As it stands. The top three get {PAYS[0]}, {PAYS[1]} and {PAYS[2]} points when it’s over.</p>}
        </>
      ) : (
        <>
          {host && (
            <div className="mb-2">
              <Rules join={join} onJoin={setJoin} type={type} onType={setType} />
              {fresh > 0 && <Flood n={fresh} />}
            </div>
          )}
          <Everyone room={room} away={away} fresh={fresh} onOne={onOne} behind={behind} />
          {host && (
            <button type="button" onClick={() => setEnding(true)} className="nd-press mt-6 h-12 w-full rounded-[3px] text-row font-bold text-live outline-1 -outline-offset-1 outline-edge">
              End it for everyone
            </button>
          )}
        </>
      )}
    </Sheet>
  );
}

/** Before it starts: the same list on its own. */
export function LobbyPeople({ open, onClose, room, host, onOne }: { open: boolean; onClose: () => void; room: Guest[]; host: boolean; onOne?: (g: Guest) => void }) {
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()} title={`${room.length} here`} subtitle={host ? "Tap someone to remove them" : undefined}>
      <Everyone room={room} lobby onOne={onOne} />
    </Sheet>
  );
}

const row = "nd-press flex min-h-[64px] w-full items-center gap-3.5 border-t border-border py-2 text-left first:border-t-0";
const Act = ({ icon: I, t, s, red = false, data, onClick, off = false }: { icon: typeof Flag; t: string; s: string; red?: boolean; data: string; onClick?: () => void; off?: boolean }) => (
  <button type="button" data-act={data} disabled={off} onClick={onClick} className={row}>
    <I className={`size-6 flex-none ${red ? "text-live" : "text-muted-foreground"} ${off ? "opacity-45" : ""}`} aria-hidden />
    <span className="min-w-0 flex-1">
      <b className={`block text-body font-bold ${red ? "text-live" : ""} ${off ? "text-muted-foreground" : ""}`}>{t}</b>
      <span className="block text-body-small text-muted-foreground">{s}</span>
    </span>
  </button>
);

/** One person, tapped anywhere they are. The host takes them out; anyone else hides what they say, tells us, or asks the room. */
export function Person({ g, open = true, onClose = () => {}, line, host = false, here, asking = false, voted = false, pub = false, onOut, onVote, said }: { /** What they've said tonight, the last of it; an empty list says so. */ said?: { at: string; text: string }[]; g: Guest; open?: boolean; onClose?: () => void; line: string; host?: boolean; /** How many are here. */ here: number; /** On the question before a vote. */ asking?: boolean; /** The room's had one just now. */ voted?: boolean; pub?: boolean; onOut?: () => void; onVote?: () => void }) {
  const [ask, setAsk] = useState(asking);
  const n = needs(here);
  const isHost = g.id === HOST && !pub;
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()} title={ask ? `Ask the room about ${g.name}?` : g.name} subtitle={ask ? undefined : line} back={ask ? { label: "Back", onClick: () => setAsk(false) } : undefined}>
      {ask ? (
        <div data-vote-ask>
          <ul className="rounded-[4px] bg-background px-3.5">
            {[
              ["Everyone gets a minute to say", "Keep them, or remove them"],
              [`It takes ${n} of the other ${here - 1}, or Sam`, "Anyone who doesn’t answer isn’t a yes. Sam can settle it either way"],
              ["It says you asked", `Everyone sees that but ${g.name}, who only hears if they’re removed`],
            ].map(([t, s]) => (
              <li key={t} className="border-t border-border py-3 first:border-t-0">
                <b className="type-head block">{t}</b>
                <span className="mt-0.5 block text-body text-muted-foreground">{s}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex gap-2.5">
            <Btn wide onClick={() => setAsk(false)}>
              Never mind
            </Btn>
            <Btn wide onClick={onVote} data-ask-room>
              Ask the room
            </Btn>
          </div>
        </div>
      ) : (
        <div data-person-sheet={g.name}>
          {said && (
            <div data-has-said={said.length} className="mb-2 rounded-[4px] bg-background px-3.5 py-2.5">
              {said.length ? (
                <ul className="flex flex-col gap-1.5">
                  {said.slice(-3).map((x) => (
                    <li key={x.at + x.text} className="flex items-baseline gap-2.5 text-body leading-snug">
                      <small className="w-[68px] flex-none whitespace-nowrap text-detail text-muted-foreground">{x.at}</small>
                      <span className="min-w-0 [overflow-wrap:anywhere]">{x.text}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-body text-muted-foreground">Hasn&rsquo;t said anything yet</p>
              )}
            </div>
          )}
          {host ? (
            <>
              <Act icon={MessageSquareOff} data="quiet" t="Stop them typing" s="They’re told, and they can still play" />
              <Act icon={UserMinus} data="remove" red t={`Remove ${g.name}`} s="For the night. They can’t come back unless you say so" onClick={onOut} />
            </>
          ) : (
            <>
              <Act icon={EyeOff} data="hide" t="Hide what they say" s="Only for you" />
              <Act icon={Flag} data="report" t={`Report ${g.name}`} s={pub || isHost ? "To us" : "To Sam, and to us"} />
              {!pub && !isHost && <Act icon={Users} data="vote" t="Ask the room to remove them" s={voted ? "There was one just now. Try again in a few minutes" : `It takes ${n} of you`} off={voted} onClick={() => setAsk(true)} />}
            </>
          )}
        </div>
      )}
    </Sheet>
  );
}

// ---- cards over the talk: said to everyone, in one place ----

/** The card's place: over the talk, clear of the field and of what you type. */
export function Card({ children, data, urgent = false, up = false }: { children: ReactNode; data: string; urgent?: boolean; /** It's about what's at the top, so it's against it. */ up?: boolean }) {
  return (
    <div role={urgent ? "alertdialog" : "status"} data-card={data} className={`gl-in absolute inset-x-3 z-20 overflow-hidden ${up ? "top-1" : "bottom-3"} rounded-[3px] bg-plate p-3.5 shadow-[var(--plate-shadow)]`}>
      {children}
    </div>
  );
}
export const Said = ({ id, t, s, off = false }: { id: string; t: string; s?: ReactNode; off?: boolean }) => (
  <span className="flex items-center gap-3">
    <span className={off ? "opacity-45 grayscale" : ""}>
      <Pet id={id} size={44} />
    </span>
    <span className="min-w-0 flex-1">
      <b className="type-head block">{t}</b>
      {s && <span className="mt-0.5 block text-body-small text-muted-foreground">{s}</span>}
    </span>
  </span>
);

/** The room asked about one person: everyone but them, for a minute. Two buttons the same weight; nothing says how it's going. */
export function VoteCard({ who, by, here, host = false, said = null, about, onSay }: { /** What they said, when it was asked from a line in the talk. */ about?: string; who: Guest; by: Guest; here: number; /** The host can settle it at once. */ host?: boolean; said?: "keep" | "out" | null; onSay?: (v: "keep" | "out") => void }) {
  const [mine, setMine] = useState(said);
  const say = (v: "keep" | "out") => (setMine(v), onSay?.(v));
  const btn = (v: "keep" | "out", label: string) => (
    <button type="button" data-say-vote={v} aria-pressed={mine === v} onClick={() => say(v)} className={`nd-press h-12 min-w-0 flex-1 rounded-[3px] text-row font-bold ${mine === v ? "chosen" : "bg-foreground/[.09]"}`}>
      {label}
    </button>
  );
  return (
    <Card data="vote" urgent>
      <Said id={who.id} t={`Remove ${who.name}?`} s={host ? `${by.name} asked the room. You’re the host, so what you say settles it` : mine ? `You said ${mine === "keep" ? "keep them" : "remove them"}. You can still change it` : `${by.name} asked. It takes ${needs(here)} of the other ${here - 1}, or Sam decides`} />
      {about && <p className="mt-2.5 border-t border-border pt-2.5 text-body leading-snug">&ldquo;{about}&rdquo;</p>}
      <div className="mt-3 flex gap-2">
        {btn("keep", "Keep them")}
        {btn("out", "Remove them")}
      </div>
      <TimeLeft ms={60_000} held={false} />
    </Card>
  );
}

/** What came of it, to everyone but them. Kept says no number: nobody needs to know how near it was. */
export function VoteDone({ who, out, yes, here }: { who: Guest; out: boolean; yes: number; here: number }) {
  return <Card data={out ? "voted-out" : "voted-kept"}>{out ? <Said id={who.id} off t={`${who.name}’s been removed`} s={`${yes} of the other ${here - 1} said so. For the night`} /> : <Said id={who.id} t={`${who.name} stays`} />}</Card>;
}

/** The host's own remove, a moment to take it back. */
export function Removed({ who, onUndo }: { who: Guest; onUndo?: () => void }) {
  return (
    <Card data="removed">
      <span className="flex items-center gap-3">
        <span className="min-w-0 flex-1">
          <Said id={who.id} off t={`${who.name}’s been removed`} s="For the night" />
        </span>
        <button type="button" data-undo onClick={onUndo} className="nd-press h-11 flex-none rounded-[3px] px-4 text-row font-bold outline-1 -outline-offset-1 outline-edge">
          Undo
        </button>
      </span>
    </Card>
  );
}

/** Somebody who was removed asks once to come back: the host's yes, or nothing. */
export function AsksBack({ who }: { who: Guest }) {
  return (
    <Card data="asks-back" urgent>
      <Said id={who.id} t={`${who.name} wants to come back`} s="They’d have the points they left with" />
      <div className="mt-3 flex gap-2.5">
        <Btn wide>No</Btn>
        <Btn wide>Let them in</Btn>
      </div>
    </Card>
  );
}

/** Somebody at the door of a room that asks first. */
export function AsksIn({ who }: { who: Guest }) {
  return (
    <Card data="asks-in" urgent>
      <Said id={who.id} t={`${who.name} wants to come in`} s="With your code. New here tonight" />
      <div className="mt-3 flex gap-2.5">
        <Btn wide>No</Btn>
        <Btn wide>Let them in</Btn>
      </div>
    </Card>
  );
}

/** Back on the same phone: the room's theirs with nothing to do. */
export const HostBack = () => (
  <Card data="host-back">
    <Said id={HOST} t="You’re back. It’s still your room" s="It carried on without you for 6 minutes. Nobody was removed" />
  </Card>
);
/** Late to a night that has a draft: what they missed isn't theirs, and what they have is. */
export const CameLate = ({ turns }: { turns: boolean }) => (
  <Card data="came-late">
    <span className="flex items-center gap-3">
      <DoorOpen className="size-7 flex-none text-muted-foreground" aria-hidden />
      <span className="min-w-0 flex-1">
        <b className="type-head block">You’ve got 200 points, and every question from here</b>
        <span className="mt-0.5 block text-body-small text-muted-foreground">{turns ? "The draft was before you came. You can still win the night" : "The game they added was before you came. You can still win the night"}</span>
      </span>
    </span>
  </Card>
);

// ---- being taken out ----

const ELSE: { name: string; line: string; teams: [string, string] }[] = [
  { name: "Broncos at Raiders", line: "3rd quarter, 21 playing", teams: ["#0a2343", "#3c4043"] },
  { name: "Jazz at Cavaliers", line: "1st quarter", teams: ["#4e008e", "#860038"] },
];
/** Theirs: said once, kindly, with one way to ask, and what else is on. */
export function TakenOut({ night, by, asked: first = false, no = false }: { night: Night; by: "host" | "vote"; asked?: boolean; /** Asked, and it was a no. */ no?: boolean }) {
  const [asked, setAsked] = useState(first);
  return (
    <main data-taken-out={by} className="dark relative isolate flex h-[100svh] min-h-[600px] flex-col overflow-hidden bg-[#06080c] px-4 pb-[calc(16px+env(safe-area-inset-bottom,0px))] text-white">
      <span aria-hidden className="absolute inset-x-0 top-0 -z-10 block h-[460px]">
        <Fields sides={night.sides} lit="both" />
        <span className="absolute inset-0 block bg-[linear-gradient(180deg,rgba(6,8,12,.2),#06080c)]" />
      </span>
      <span className="mt-12 block self-start max-[740px]:mt-6">
        <Pet id="g:bigtuna" size={76} />
      </span>
      <h1 className="type-title gl-44 mt-4 leading-none">You&rsquo;re out of Sam&rsquo;s room</h1>
      <p className="mt-3 text-body leading-snug text-white/90">{`${by === "host" ? "Sam’s taken you out, just for tonight." : "The room voted on it, just for tonight."} Your points are kept if you’re let back in.`}</p>
      {asked ? (
        <p role="status" className="gl-in mt-4 flex min-h-12 items-center text-body font-bold">
          {no ? "Sam said not tonight." : "Sam’s been asked. If it’s a yes, this page opens the room."}
        </p>
      ) : (
        <button type="button" data-ask-back onClick={() => setAsked(true)} className="nd-press mt-4 h-12 self-start rounded-[3px] px-4 text-row font-bold outline-1 -outline-offset-1 outline-white/60">
          Ask Sam to let you back in
        </button>
      )}
      <h2 className="gl-22 mb-2.5 mt-auto pt-6 font-bold">Also on now</h2>
      <ul className="grid grid-cols-2 gap-1.5">
        {ELSE.map((o) => (
          <li key={o.name}>
            <button type="button" className="nd-press relative isolate flex h-[112px] w-full flex-col justify-end overflow-hidden rounded-[3px] px-3 py-2.5 text-left">
              <Halves teams={o.teams} />
              <b className="type-caption gl-20 leading-none [text-shadow:0_1px_6px_rgba(0,0,0,.5)]">{o.name}</b>
              <span className="mt-1.5 flex items-center gap-1.5 text-detail font-semibold">
                <i aria-hidden className="size-2 rounded-full bg-live" />
                {o.line}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-3">
        <Bar title="Start a room" line="Or play on your own" tone="glass" end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} data="start-one" />
      </div>
    </main>
  );
}
const Halves = ({ teams }: { teams: [string, string] }) => (
  <span aria-hidden className="absolute inset-0 -z-10 block">
    {teams.map((c, i) => (
      <span key={i} className={`absolute inset-y-0 block ${i ? "left-[calc(50%-9px)] right-0 [clip-path:polygon(18px_0,100%_0,100%_100%,0_100%)]" : "left-0 right-[calc(50%-9px)]"}`} style={{ background: c }} />
    ))}
  </span>
);
