"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Bell,
  CalendarClock,
  Check,
  ClipboardList,
  Eye,
  EyeOff,
  Flag,
  Grid3x3,
  KeyRound,
  MessageCircle,
  MessageCircleQuestion,
  PencilLine,
  SlidersHorizontal,
  Target,
  Timer,
  Trophy,
  UserPlus,
  Users,
  Vote,
} from "lucide-react";
import { couches, notesApi, plansApi, useAfterCouch, useAfterNotesRead, useHome, useNotes, useSetPlans, type Home, type Note } from "../data";
import { useNav } from "../nav";
import { openCouchSheet } from "../couch/couch-sheets";
import { turnOn, useReach } from "../show/remind";
import { BellMark, Rows, ValueRow } from "../settings/rows";
import { Avatar, useNow } from "../ui/bars";
import { NoteLook } from "./note-look";
import { agoWord, type BellPlace } from "@/lib/game/bell-row";
import { foldNotes, type FoldNote } from "@/lib/sports/bell-fold";
import { Btn } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";

// The bell (docs/design-round/look-couch-spec.md; before it, the design round's step 8): what's happened on your couches, the same notices
// the pushes are (push-core.js keeps one for everyone it's for, whatever their switches say). Three bands, newest first in each:
//   Waiting on you   somebody asking to join, a night you're asked to, a pick still open: on top until it's done, whatever you've seen
//   New              since you last looked
//   Earlier          the rest of the month
// A row says who it was by their face, or where a night left you by your place, in the notice's own words, and what there is to do is a button on
// it: Let in and I'm in are done right there, and the row says so with a tick; the rest go where it's done. The rows keep their places while the
// bell is open. A held result says only that there's something to see (its eye shut), and opens where it asks first.
//
// Opening it marks nothing. Closing it does, once it's been up long enough to look, as far as the list you looked at; going somewhere from a row marks
// that row alone (kept on this phone), so the others are still new when you come back.

/** Each push type's icon (push-core.js TYPE_IDS), where there's nobody's face and no place to draw. */
const ICONS: Record<string, typeof Bell> = {
  reminder: ClipboardList,
  draftTurn: Timer,
  waivers: ArrowLeftRight,
  waiverReminder: ArrowLeftRight,
  episodeResults: Eye,
  finalScores: Trophy,
  // A sports game's end: a finish flag, never a trophy (it may say you were wrong).
  sportsFinal: Flag,
  researchDone: Eye,
  // A result put right (a pencil, as the Fix button), whichever way it went: never a trophy on points you lost.
  resultsChanged: PencilLine,
  flagSettled: PencilLine,
  newBet: Target,
  betResult: Target,
  poll: Vote,
  opinion: MessageCircleQuestion,
  planned: CalendarClock,
  planOff: CalendarClock,
  bingoLine: Grid3x3,
  chat: MessageCircle,
  invite: UserPlus,
  memberJoined: Users,
  couchJoined: Users,
  gameStarted: Users,
  resultsDue: KeyRound,
};

/** How long the list has to have been up before closing it counts as having looked. */
const LOOKED_MS = 1200;

// ---------- the rows you've gone to from the bell, on this phone ----------

const goneKey = (who: string) => `gys.bell.${who}`;
function goneTo(who: string): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(goneKey(who)) ?? "[]") as string[]);
  } catch {
    return new Set();
  }
}
function keepGone(who: string, ids: string[]) {
  try {
    if (ids.length) localStorage.setItem(goneKey(who), JSON.stringify(ids.slice(-80)));
    else localStorage.removeItem(goneKey(who));
  } catch {
    /* not kept past this page: the row reads as new again */
  }
}

// ---------- a row ----------

/** Your place, where an icon would be: up in green, down quiet (a place lost is never red). */
function PlaceMark({ place }: { place: BellPlace }) {
  const Way = place.moved === "up" ? ArrowUp : ArrowDown;
  return (
    <span data-note-place={place.rank} data-moved={place.moved ?? undefined} className="relative grid size-10 place-content-center justify-items-center rounded-[3px] bg-secondary">
      <b className="type-num text-num-row !leading-none">{place.rank}</b>
      {place.of && (
        <small className="mt-0.5 text-badge !leading-none text-muted-foreground" aria-hidden>
          of {place.of}
        </small>
      )}
      {place.moved && (
        <i className={`absolute -right-1.5 -top-1.5 grid size-[18px] place-items-center rounded-full ring-2 ring-card ${place.moved === "up" ? "bg-good text-good-foreground" : "bg-muted-foreground text-card"}`}>
          <Way className="size-3" strokeWidth={3.5} aria-hidden />
        </i>
      )}
      <span className="sr-only">{place.moved === "up" ? "Up to" : place.moved === "down" ? "Down to" : "Still"} {place.rank}{place.of ? ` of ${place.of}` : ""}. </span>
    </span>
  );
}

/** What a notice is a picture of: whose doing it was, where it left you, else its kind. */
function mark(note: Note): ReactNode {
  if (note.held) return <IconMark icon={EyeOff} />;
  if (note.who) return <Avatar id={note.who.userId} name={note.who.name} size={40} />;
  if (note.place) return <PlaceMark place={note.place} />;
  return <IconMark icon={ICONS[note.type] ?? Bell} />;
}
const IconMark = ({ icon: Icon }: { icon: typeof Bell }) => (
  <span className="grid size-10 place-items-center rounded-[3px] bg-secondary">
    <Icon className="size-5" aria-hidden />
  </span>
);

const ACT = "relative z-[1] flex-none";

function NoteRow({ note, now, quiet, must, onGo }: { note: Note; now: number; quiet: boolean; must: boolean; onGo: (note: Note) => void }) {
  const after = useAfterCouch();
  const setPlans = useSetPlans();
  const [said, setSaid] = useState<Note["done"] | null>(null);
  const act = note.act;
  const done = said ?? note.done ?? null;
  const ago = agoWord(note.at, now);
  const tone = must ? "must" : "optional";

  const letIn = async (yes: boolean) => {
    if (act?.do !== "letIn") return;
    await couches.answer(act.couchId, act.requestId, yes);
    setSaid({ said: yes ? "Let in" : "Not let in", did: yes });
    // Read again behind it: waited for, the page was held a second or two after the row had said it was done, and the next tap did nothing.
    void after();
    toast(yes ? `${act.name} can join now` : "They aren’t told");
  };
  const come = async (yes: boolean) => {
    if (act?.do !== "imIn") return;
    setPlans((await plansApi.answer(act.planId, yes ? "in" : "out")).plans);
    setSaid({ said: yes ? "You’re in" : "Can’t make it", did: yes });
  };

  const button =
    done || !act ? null : act.do === "go" ? (
      <Btn small tone={tone} data-note-act={act.label} className={ACT} onClick={() => onGo(note)}>
        {act.label}
      </Btn>
    ) : null;
  // A yes or a no to somebody waiting on you sit under the words, each as near as the other.
  const pair = (yes: string, no: string, run: (yes: boolean) => Promise<void>, data: [string, string]) => (
    <span className="mt-2.5 flex gap-2">
      <Btn small tone={tone} data-note-act={data[0]} className={`${ACT} min-w-24`} action={() => run(true)}>
        {yes}
      </Btn>
      <Btn small data-note-act={data[1]} className={`${ACT} min-w-24`} action={() => run(false)}>
        {no}
      </Btn>
    </span>
  );
  const both = done ? null : act?.do === "letIn" ? pair("Let in", "Not now", letIn, ["let-in", "not-now"]) : act?.do === "imIn" ? pair("I’m in", "Can’t make it", come, ["in", "out"]) : null;
  const end = done ? (
    <span data-note-done={done.said} className={`flex items-center gap-1 text-body-small font-bold ${done.did ? "text-good" : "text-muted-foreground"} ${said ? "chip-land" : ""}`}>
      {done.did && <Check className="size-4" strokeWidth={3} aria-hidden />}
      {done.said}
    </span>
  ) : (
    (button ?? (both ? null : <span className="type-small self-start tabular-nums text-muted-foreground">{ago}</span>))
  );
  // When there's something at the row's end already, how long ago closes its line (just now goes without saying).
  const line = (end && !button && !done) || ago === "now" ? note.body : [note.body.replace(/\.$/, ""), ago].filter(Boolean).join(" · ");
  return (
    <div
      data-note={note.id}
      data-unread={note.unread ? "1" : "0"}
      data-needs={note.needs ? "1" : undefined}
      data-folded={(note as FoldNote).folded}
      className="relative border-t border-border first:border-t-0 focus-within:z-[1]"
    >
      <NoteLook
        mark={mark(note)}
        quiet={quiet}
        title={
          // The whole row opens what it's about; its own button sits over it.
          <button type="button" data-note-open onClick={() => onGo(note)} className="text-left after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-ring">
            {note.title}
          </button>
        }
        line={line}
        end={end}
        under={both}
      />
    </div>
  );
}

function Band({ id, label, notes, children, lifted }: { id: string; label: string; notes: Note[]; children: (note: Note, i: number) => ReactNode; lifted?: boolean }) {
  if (!notes.length) return null;
  return (
    <section data-notes-band={id} className="[&+&]:mt-6">
      <h3 className="type-label mb-1.5 text-muted-foreground">{label}</h3>
      <div className={lifted ? "rounded-[4px] bg-secondary/60 px-3 [&_.bg-secondary]:bg-background/45" : ""}>{notes.map(children)}</div>
    </section>
  );
}

/** What this phone does when something comes, and where all of it is set: as your page's own rows have it. */
function PhoneRows({ open, onSet }: { open: boolean; onSet: () => void }) {
  const { phone, reaches } = useReach(open);
  const qc = useQueryClient();
  const silent = (reaches === false && (phone === "off" || phone === "install")) || phone === "blocked";
  return (
    <Rows data="bell" className="mt-6 !bg-secondary/60">
      {silent && (
        <ValueRow
          data={`phone-${phone}`}
          mark={<BellMark off />}
          title={phone === "blocked" ? "Your phone has these blocked" : "This phone stays quiet"}
          line={phone === "install" ? "On an iPhone, add Game Your Show to your Home Screen first" : phone === "blocked" ? "Allow them in your browser’s settings" : undefined}
          cta={phone === "off" ? "Turn on" : undefined}
          onClick={phone === "off" ? () => turnOn(() => qc.invalidateQueries({ queryKey: ["new-design", "profile"] })) : onSet}
        />
      )}
      <ValueRow data="notes-settings" icon={SlidersHorizontal} title="What you’re told about" onClick={onSet} />
    </Rows>
  );
}

/** Whether one of your own moves a notice asked for is still to make: Home lists what's due now, so one made since asks nothing more. */
function stillDue(note: Note, home: Home | undefined): boolean {
  if (!note.move || !home) return true;
  const here = new Set((home.shows.find((s) => s.seasonId === note.seasonId)?.games ?? []).map((g) => g.leagueId));
  if (!here.size) return true;
  // (Somebody to replace is one of a reminder's own moves; an older notice of its own type is about nothing else.)
  return home.moves.some((m) => here.has(m.leagueId) && (note.type !== "waiverReminder" || m.kind === "pickup"));
}

type BandId = "waiting" | "new" | "earlier";

function NotesSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const notes = useNotes(open);
  const { data: home } = useHome();
  const afterRead = useAfterNotesRead();
  const qc = useQueryClient();
  const nav = useNav();
  const now = useNow(false);
  const me = home?.user.id ?? "";
  const data = notes.data;
  // Where each row stands, from the first look till the bell closes: one that's answered says so where it is, and never jumps from under a thumb.
  const [placed, setPlaced] = useState<Map<string, BandId> | null>(null);
  if (open && data && !placed) {
    const gone = goneTo(me);
    setPlaced(new Map(data.notes.map((n) => [n.id, n.needs && !n.done && stillDue(n, home) ? "waiting" : n.unread && !gone.has(n.id) ? "new" : "earlier"])));
  }
  if (!open && placed) setPlaced(null);
  // A move Home no longer lists asks nothing more: its words stay, its button goes.
  const rows = foldNotes((data?.notes ?? []).map((n) => (stillDue(n, home) ? n : { ...n, act: undefined })));
  const bandOf = (n: Note): BandId => placed?.get(n.id) ?? "new";
  const of = (b: BandId) => rows.filter((n) => bandOf(n) === b);
  const fresh = of("new");

  const looked = useRef<{ at: number; went: boolean; asOf?: string }>({ at: 0, went: false });
  const read = useCallback(() => {
    keepGone(me, []);
    notesApi.read(looked.current.asOf).then(() => afterRead(), () => {});
  }, [me, afterRead]);
  const here = open && !!data;
  useEffect(() => {
    if (!here) return;
    looked.current = { at: Date.now(), went: false, asOf: data?.asOf };
    const done = () => {
      const l = looked.current;
      if (!l.at || l.went || Date.now() - l.at < LOOKED_MS) return;
      l.at = 0;
      read();
    };
    // Put away with the bell open: looked at, as much as if it had been closed.
    const away = () => document.visibilityState === "hidden" && done();
    document.addEventListener("visibilitychange", away);
    return () => {
      document.removeEventListener("visibilitychange", away);
      done();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once an opening: the list as it was first read
  }, [here]);
  // Closed, the list goes, so the next open reads it fresh.
  useEffect(() => {
    if (!open) qc.removeQueries({ queryKey: ["new-design", "notes"] });
  }, [open, qc]);

  const leave = (then: () => void) => {
    onOpenChange(false);
    setTimeout(then, 220);
  };
  const go = (n: Note) => {
    looked.current.went = true;
    const ids = (n as FoldNote).ids ?? [n.id];
    const left = fresh.filter((x) => x.id !== n.id).length;
    if (!left) read();
    else {
      keepGone(me, [...goneTo(me), ...ids]);
      afterRead(left);
    }
    // Somebody new on the couch: who they are and what they watch, over Home.
    if (n.who?.couchId) return leave(() => openCouchSheet({ kind: "person", couchId: n.who!.couchId!, userId: n.who!.userId }));
    leave(() => nav.push(n.act?.do === "go" ? n.act.href : n.link));
  };
  function row(band: BandId) {
    return function BandRow(n: Note, i: number) {
      return <NoteRow key={n.id} note={n} now={now} quiet={band === "earlier"} must={band === "waiting" && i === 0} onGo={go} />;
    };
  }
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Notifications" subtitle={!data ? "…" : rows.length && !fresh.length && !of("waiting").length ? "Nothing new" : undefined}>
      <div data-notes-sheet>
        {!data && !notes.isError && (
          <div aria-busy className="animate-pulse motion-reduce:animate-none">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-3 border-t border-border py-3 first:border-t-0">
                <span className="size-10 flex-none rounded-[3px] bg-secondary" />
                <span className="h-9 flex-1 rounded-[3px] bg-secondary" />
              </div>
            ))}
          </div>
        )}
        {data && !rows.length && (
          <div data-notes-empty className="flex flex-col items-center gap-2 py-9 text-center">
            <Bell className="size-7 text-muted-foreground" aria-hidden />
            <b className="type-head">Nothing yet</b>
            <p className="type-small max-w-[30ch] text-muted-foreground">Somebody asking you to join in, a new game, a place gained: it lands here.</p>
          </div>
        )}
        <Band id="waiting" label="Waiting on you" notes={of("waiting")} lifted>
          {row("waiting")}
        </Band>
        <Band id="new" label="New" notes={fresh}>
          {row("new")}
        </Band>
        <Band id="earlier" label="Earlier" notes={of("earlier")}>
          {row("earlier")}
        </Band>
        {notes.isError && (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <p className="type-small text-muted-foreground">They didn&rsquo;t load.</p>
            <Btn small action={() => notes.refetch()}>
              Try again
            </Btn>
          </div>
        )}
        <PhoneRows open={open} onSet={() => leave(() => nav.push("/settings?page=notifications"))} />
      </div>
    </Sheet>
  );
}

/** The hub's bell: a dot while something's new (the home read's count), the list when tapped. */
export function NotesBell() {
  const { data: home } = useHome();
  const [open, setOpen] = useState(false);
  const unread = home?.notes?.unread ?? 0;
  return (
    <>
      <button
        type="button"
        data-bell
        data-unread={unread}
        aria-label={unread ? `Notifications: ${unread} new` : "Notifications"}
        onClick={() => setOpen(true)}
        className="relative grid size-11 place-items-center rounded-[3px] hover:bg-card"
      >
        <Bell className="size-5" aria-hidden />
        <i
          data-bell-dot
          aria-hidden
          className={`absolute right-[8px] top-[7px] size-[12px] rounded-full border-2 border-background bg-foreground transition-transform duration-300 motion-reduce:transition-none ${unread ? "scale-100" : "scale-0"}`}
        />
      </button>
      <NotesSheet open={open} onOpenChange={setOpen} />
    </>
  );
}
