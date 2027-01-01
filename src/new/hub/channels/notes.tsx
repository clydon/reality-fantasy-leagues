"use client";

// A note left for a friend at an episode they haven't reached (docs/PLAN-hub.md, slice 5): leaving one, the envelope that says one waits, reading
// one, and the ones between us on a show. Who may know what is the server's (lib/server/episode-notes.ts): nothing here holds words its reader
// hasn't got to.
import { memo, useState } from "react";
import { Mail, MailOpen } from "lucide-react";
import { NOTE_MOST } from "@/lib/game/episode-notes";
import { epIn, awardNight, type Hub, type Note, type Person, type Watch } from "@/lib/hub/channels";
import { agoOf } from "@/lib/hub/words";
import { useEpisodeNotes } from "../../data";
import { paths } from "../../routes";
import { Btn, BtnLink } from "../../ui/parts";
import { Sheet } from "../../ui/sheet";
import { toast } from "../../ui/toast";
import { Face } from "./parts";

/** Who one's being left for, on which show, and how far they are. */
export interface Leaving {
  p: Person;
  w: Watch;
  n: number;
}

/** A sealed envelope on someone's face: a note of theirs waits. */
export const Envelope = ({ size = 20, className = "" }: { size?: number; className?: string }) => (
  <span data-envelope aria-hidden className={`grid place-items-center rounded-full bg-white text-[#0b0e15] shadow-[0_2px_6px_rgba(0,0,0,.45)] ${className}`} style={{ width: size, height: size }}>
    <Mail style={{ width: size * 0.6, height: size * 0.6 }} strokeWidth={2.5} />
  </span>
);

export const LeaveSheet = memo(function LeaveSheet({ x, couchId, onClose }: { x: Leaving | null; couchId: string | null; onClose: () => void }) {
  // Who it was opened on stays in it as it goes.
  const [last, setLast] = useState(x);
  if (x && x !== last) setLast(x);
  const s = x ?? last;
  return (
    <Sheet open={!!x} onOpenChange={(o) => !o && onClose()} title={s ? `A note for ${s.p.name}` : ""} subtitle={s ? `${s.w.full}. ${awardNight(s.w) ? "It waits till they’ve seen the show" : `It waits at the ${s.w.word.toLowerCase()} you pick`}` : ""}>
      {s && <Leave key={`${s.p.id}|${s.w.id}`} x={s} couchId={couchId} onClose={onClose} />}
    </Sheet>
  );
});

/** What you'd tell them if they were there. They get it when they get there, and not a word before. */
function Leave({ x: { p, w, n }, couchId, onClose }: { x: Leaving; couchId: string | null; onClose: () => void }) {
  const notes = useEpisodeNotes(couchId);
  const eps = Array.from({ length: Math.max(0, (w.mine ?? 0) - n) }, (_, k) => n + 1 + k);
  const [ep, setEp] = useState(eps[Math.min(2, eps.length - 1)]);
  const [text, setText] = useState("Wait till you see this one");
  const send = async () => {
    const id = await notes.leave(p.id, w.id, ep, text.trim());
    onClose();
    toast(`It waits for ${p.name} at ${epIn(w, ep)}`, { undo: () => void notes.takeBack(id).catch(() => toast.quiet("It’s been read already")) });
  };
  return (
    <div data-leave-note={p.id}>
      <div role="radiogroup" aria-label={w.word} className="flex flex-wrap gap-1.5">
        {eps.map((k) => (
          <button key={k} type="button" role="radio" aria-checked={k === ep} data-note-at={k} onClick={() => setEp(k)} className={`nd-press type-num grid size-11 flex-none place-items-center rounded-full text-num-row ${k === ep ? "bg-foreground/20 shadow-[inset_0_0_0_2px_var(--foreground)]" : "bg-foreground/[.08]"}`}>
            {k}
          </button>
        ))}
      </div>
      <p className="mt-3 text-row leading-snug text-pretty text-muted-foreground">
        {n ? `${p.name} is on ${epIn(w, n)}` : `${p.name} hasn’t started`}. They read it once they’ve seen {epIn(w, ep)}, and not a word before. Nobody else sees it.
      </p>
      <textarea
        value={text}
        rows={3}
        maxLength={NOTE_MOST}
        onChange={(e) => setText(e.target.value)}
        onFocus={(e) => e.target.select()}
        aria-label={`Your note for ${p.name}`}
        data-note-text
        className="mt-3 block w-full resize-none rounded-[3px] border border-input bg-background px-3 py-3 text-body leading-snug outline-0 focus:border-chyron-line"
      />
      <Btn tone="must" wide className="mt-3" data-note-leave disabled={!text.trim() || !ep} action={send} fail="It wasn’t left. Try again">
        <Mail className="size-[18px]" aria-hidden />
        Leave it at {epIn(w, ep)}
      </Btn>
    </div>
  );
}

export const ReadSheet = memo(function ReadSheet({ x, now, onClose }: { x: Note | null; now: number; onClose: () => void }) {
  const [last, setLast] = useState(x);
  if (x && x !== last) setLast(x);
  const s = x ?? last;
  return (
    <Sheet open={!!x} onOpenChange={(o) => !o && onClose()} title={s ? `From ${s.p.name}` : ""} subtitle={s ? `${s.w.full}, left at ${epIn(s.w, s.n)}` : ""}>
      {s && (
        <div data-note-read={s.id}>
          <div className="flex items-start gap-3.5">
            <Face p={s.p} size={44} ring="none" className="mt-0.5" />
            <span className="min-w-0 flex-1">
              <span className="ch-quote block whitespace-pre-line text-pretty [overflow-wrap:anywhere]">{s.text}</span>
              <span className="mt-2 block text-body-small text-muted-foreground">Written {agoOf(s.at, now)}, for you alone</span>
            </span>
          </div>
          <BtnLink href={paths.show(s.w.id, "chat")} wide className="mt-5">
            Answer in the chat
          </BtnLink>
        </div>
      )}
    </Sheet>
  );
});

/** The notes between us on one show, in Who's seen what: what I've been left and reached, and mine, one not read yet mine to take back. */
export function Between({ h, w, couchId, read }: { h: Hub; w: Watch; couchId: string | null; read: (x: Note) => void }) {
  const notes = useEpisodeNotes(couchId);
  const all = h.notes.filter((x) => x.w.id === w.id);
  if (!all.length) return null;
  return (
    <div data-between className="mt-2 border-t border-border pt-4">
      <b className="block text-detail font-semibold text-muted-foreground">Notes</b>
      {all.map((x) => (
        <div key={x.id} data-note={x.id} className="flex min-h-[60px] items-center gap-3.5">
          <span className="grid w-10 flex-none place-items-center text-muted-foreground">{x.mine && !x.opened ? <Mail className="size-5" aria-hidden /> : <MailOpen className="size-5" aria-hidden />}</span>
          {x.mine ? (
            <span className="min-w-0 flex-1 py-2">
              <b className="line-clamp-2 text-row font-semibold [overflow-wrap:anywhere]">{x.text}</b>
              <span className="block text-detail text-muted-foreground">
                For {x.p.name}, {x.opened ? "read" : "waits"} at {epIn(w, x.n)}
              </span>
            </span>
          ) : (
            <button type="button" onClick={() => read(x)} className="nd-press min-h-11 min-w-0 flex-1 py-2 text-left">
              <b className="line-clamp-2 text-row font-semibold [overflow-wrap:anywhere]">{x.text}</b>
              <span className="block text-detail text-muted-foreground">
                From {x.p.name}, at {epIn(w, x.n)}
              </span>
            </button>
          )}
          {x.mine && !x.opened && (
            <Btn data-note-back action={() => notes.takeBack(x.id)} fail="It’s been read already" className="flex-none">
              Take back
            </Btn>
          )}
        </div>
      ))}
    </div>
  );
}
