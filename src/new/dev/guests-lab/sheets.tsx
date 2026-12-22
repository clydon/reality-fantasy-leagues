"use client";

// The guests lab's sheets (docs/design-round/guests-shape.md): saving your name or your pick, making the party, and the few things a host
// needs when somebody misbehaves; and the card a stream shows. Local development only.
import { useState, type ReactNode } from "react";
import { ChevronRight, DoorClosed, EyeOff, Flag, MailCheck, MicOff } from "lucide-react";
import { ChoiceRow, Panel, Segmented } from "../../settings/controls";
import { Pet } from "./pet";
import { Btn } from "../../ui/parts";
import { Sheet } from "../../ui/sheet";
import type { Side } from "../../sports/live-strip";
import { Crowd, Fields } from "./room";
import type { Guest } from "./night";

const field = "flex min-h-[58px] w-full flex-col justify-center rounded-[4px] bg-background px-3.5 outline-1 -outline-offset-1 outline-input focus-within:outline-2 focus-within:outline-foreground";

/** Google's own mark, as its sign-in button asks for (welcome/account.tsx GoogleButton draws the same). */
const G = () => (
  <svg viewBox="0 0 18 18" className="size-5" aria-hidden>
    <path fill="#4285F4" d="M17.6 9.2c0-.6-.1-1.2-.2-1.7H9v3.3h4.8a4.1 4.1 0 0 1-1.8 2.7v2.2h2.9c1.7-1.6 2.7-3.9 2.7-6.5z" />
    <path fill="#34A853" d="M9 18c2.4 0 4.5-.8 6-2.3l-2.9-2.2a5.4 5.4 0 0 1-8.1-2.9H1v2.3A9 9 0 0 0 9 18z" />
    <path fill="#FBBC05" d="M4 10.7a5.4 5.4 0 0 1 0-3.4V5H1a9 9 0 0 0 0 8z" />
    <path fill="#EA4335" d="M9 3.6c1.3 0 2.5.5 3.4 1.3L15 2.3A9 9 0 0 0 1 5l3 2.3A5.4 5.4 0 0 1 9 3.6z" />
  </svg>
);

export type SaveState = "both" | "inside" | "sent" | "busy";
/** One step, no password: Google, or a link by email. Inside another app's own browser Google won't sign anyone in, so there it's the
 *  email alone. `lead`: what they're saving, still in view. */
export function Save({ state, title, line, name, lead, not = "Not now", open = true, onClose = () => {} }: { state: SaveState; title: string; line: string; name: string; lead?: ReactNode; not?: string; open?: boolean; onClose?: () => void }) {
  const [sent, setSent] = useState(state === "sent");
  const [email, setEmail] = useState(state === "sent" ? "theo@example.com" : "");
  const google = state === "both";
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()} title={sent ? "Check your email" : title} subtitle={sent ? undefined : line}>
      {sent ? (
        <div data-save="sent">
          <p className="flex items-start gap-3 text-body">
            <MailCheck className="mt-0.5 size-6 flex-none text-good" aria-hidden />
            <span>
              There&rsquo;s a link in it, sent to <b>{email || "theo@example.com"}</b>. Open it on this phone.
            </span>
          </p>
          <button type="button" onClick={() => setSent(false)} className="nd-press mt-3 h-11 text-row font-bold underline underline-offset-4">
            That&rsquo;s not my email
          </button>
        </div>
      ) : (
        <form
          data-save={state}
          onSubmit={(e) => {
            e.preventDefault();
            setSent(true);
          }}
          className="flex flex-col gap-2.5"
        >
          <div className="flex items-stretch gap-2.5">
            {lead}
            <label className={field}>
              <span className="text-detail text-muted-foreground">Your name</span>
              <input defaultValue={name} maxLength={15} autoComplete="given-name" className="gl-20 w-full bg-transparent font-bold outline-none" />
            </label>
          </div>
          {google && (
            <>
              <button type="button" className="nd-press flex h-[56px] w-full items-center justify-center gap-3 rounded-[3px] bg-background text-body font-bold outline-1 -outline-offset-1 outline-edge">
                <G />
                Continue with Google
              </button>
              <p className="text-center text-body-small text-muted-foreground">or</p>
            </>
          )}
          <label className={field}>
            <span className="text-detail text-muted-foreground">Your email</span>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" className="w-full bg-transparent text-body font-semibold outline-none" />
          </label>
          <Btn type="submit" tone={email.includes("@") || !google ? "must" : "optional"} wide className="!h-[56px]">
            Email me a link
          </Btn>
          {not && (
            <button type="button" onClick={onClose} className="nd-press h-11 text-row font-bold underline underline-offset-4">
              {not}
            </button>
          )}
        </form>
      )}
    </Sheet>
  );
}

/** Making it: who it's for sets the rest. */
export function Make({ who: first = "friends" }: { who?: "friends" | "anyone" }) {
  const [who, setWho] = useState(first);
  const pub = who === "anyone";
  const [talk, setTalk] = useState<string | null>(null);
  const [pace, setPace] = useState<string | null>(null);
  const pick = (v: "friends" | "anyone") => {
    setWho(v);
    setTalk(null);
    setPace(null);
  };
  return (
    <Sheet open onOpenChange={() => {}} title="Start a watch party" subtitle="Cowboys at Rams, today at 4:25">
      <div data-make={who}>
        <Segmented label="Who's it for?" options={[{ id: "friends", title: "My friends", sub: "A link to text" }, { id: "anyone", title: "Anyone", sub: "Four letters to read out" }]} value={who} onPick={pick} attrs={(id) => ({ "data-who": id })} />
        <Panel className="mt-4 bg-background">
          <ChoiceRow title="Who can talk" data="talk" label="Who can talk" options={[{ id: "all", title: "Everyone" }, { id: "account", title: "Signed in" }]} value={talk ?? (pub ? "account" : "all")} onPick={setTalk} attrs={(id) => ({ "data-talk": id })} />
          <ChoiceRow title="Watching" data="pace" label="Watching" options={[{ id: "own", title: "Any time" }, { id: "live", title: "Live, together" }]} value={pace ?? (pub ? "live" : "own")} onPick={setPace} attrs={(id) => ({ "data-pace": id })} />
        </Panel>
        <p className="mt-3 text-body-small text-muted-foreground">{pub ? "25 people at most, and football only for now." : "25 people at most."}</p>
        <Btn tone="must" wide className="mt-4 !h-[56px]">
          Make it
        </Btn>
      </div>
    </Sheet>
  );
}

/** One of them, from the host's list: quieter first, then out. */
export function Someone({ g }: { g: Guest }) {
  const row = "nd-press flex min-h-[64px] w-full items-center gap-3.5 border-t border-border py-2 text-left first:border-t-0";
  return (
    <Sheet open onOpenChange={() => {}} title={g.name} subtitle="Here since the 1st quarter">
      <div data-someone>
        <button type="button" className={row}>
          <MicOff className="size-6 flex-none text-muted-foreground" aria-hidden />
          <span className="min-w-0 flex-1">
            <b className="block text-body font-bold">Quiet them</b>
            <span className="block text-body-small text-muted-foreground">No talking or reactions, and their name turns into Quick Otter. They can still play</span>
          </span>
        </button>
        <button type="button" className={row}>
          <DoorClosed className="size-6 flex-none text-live" aria-hidden />
          <span className="min-w-0 flex-1">
            <b className="block text-body font-bold text-live">Take them out</b>
            <span className="block text-body-small text-muted-foreground">For the night. Coming back needs your yes</span>
          </span>
        </button>
      </div>
    </Sheet>
  );
}

/** Everyone, from the host's chair; ending it is last. */
export function People({ room, ending = false }: { room: Guest[]; ending?: boolean }) {
  return (
    <Sheet open onOpenChange={() => {}} title={`${room.length} here`} subtitle="Tap someone to quiet them or take them out" foot={ending ? (
      <div data-ending>
        <p className="text-body font-bold">End it for all {room.length}?</p>
        <p className="text-body-small text-muted-foreground">Everyone gets the table as it stands.</p>
        <div className="mt-3 flex gap-2.5">
          <Btn wide>Keep going</Btn>
          <Btn wide className="text-live">End it</Btn>
        </div>
      </div>
    ) : (
      <button type="button" className="nd-press h-12 w-full text-row font-bold text-live">End it for everyone</button>
    )}>
      <ul data-people className="max-h-[46svh] overflow-y-auto">
        {room
          .filter((g) => g.id !== "g:sam")
          .slice(0, 14)
          .map((g) => (
            <li key={g.id} className="border-t border-border first:border-t-0">
              <button type="button" className="nd-press flex h-[52px] w-full items-center gap-3 text-left">
                <Pet id={g.id} name={g.name} size={30} />
                <b className="type-row min-w-0 flex-1 truncate">{g.name}</b>
                <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
              </button>
            </li>
          ))}
      </ul>
    </Sheet>
  );
}

/** A line in the talk, tapped, by anyone: gone for you, or told to us. */
export function Line({ g }: { g: Guest }) {
  const row = "nd-press flex min-h-[64px] w-full items-center gap-3.5 border-t border-border py-2 text-left first:border-t-0";
  return (
    <Sheet open onOpenChange={() => {}} title={g.name} subtitle="“They always run it here”">
      <div data-line>
        <button type="button" className={row}>
          <EyeOff className="size-6 flex-none text-muted-foreground" aria-hidden />
          <span className="min-w-0 flex-1">
            <b className="block text-body font-bold">Hide them</b>
            <span className="block text-body-small text-muted-foreground">Only for you, all night</span>
          </span>
        </button>
        <button type="button" className={row}>
          <Flag className="size-6 flex-none text-muted-foreground" aria-hidden />
          <span className="min-w-0 flex-1">
            <b className="block text-body font-bold">Report this</b>
            <span className="block text-body-small text-muted-foreground">To Sam, and to us</span>
          </span>
        </button>
      </div>
    </Sheet>
  );
}

/** A lot of people from one connection: it stops there till the host says. */
export function Burst() {
  return (
    <Sheet open onOpenChange={() => {}} title="Let 9 more in?" subtitle="They’re all on the same wifi">
      <p className="text-body">It could be a full house. It could be one person joining nine times.</p>
      <div className="mt-4 flex gap-2.5" data-burst>
        <Btn wide>Keep them out</Btn>
        <Btn wide>Let them in</Btn>
      </div>
    </Sheet>
  );
}

/** What the stream shows, on a second screen or in a corner of it: where to go, and who's come. */
export function Big({ sides, room, code, qr }: { sides: Side[]; room: Guest[]; code: string; qr: { n: number; d: string } }) {
  return (
    <main data-big className="dark fixed inset-0 isolate z-[90] grid grid-cols-[1fr_auto] items-center gap-16 overflow-hidden bg-[#06080c] px-16 text-white">
      <span className="absolute inset-0 -z-10">
        <Fields sides={sides} />
      </span>
      <div className="min-w-0">
        <p className="type-title gl-64">{sides[0].short} at {sides[1].short}</p>
        <p className="gl-34 mt-5 font-bold">Play along at gameyourshow.com/</p>
        <b className="type-score gl-150 block tracking-[.03em]">{code}</b>
        <p className="gl-30 mt-1 font-semibold">{room.length} here with Sam</p>
        <Crowd people={room.map((g) => ({ ...g, you: false }))} all={room} said={null} className="mt-4 h-[110px] w-[640px]" />
      </div>
      <svg viewBox={`-2 -2 ${qr.n + 4} ${qr.n + 4}`} className="w-[380px] rounded-[4px] bg-white" role="img" aria-label="A code for your camera">
        <path d={qr.d} fill="#0b0e15" shapeRendering="crispEdges" />
      </svg>
    </main>
  );
}
