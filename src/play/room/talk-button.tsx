"use client";

// The talk, before it starts: its button by the box you type in, the same in every lobby. Quiet it's a round one; as somebody says something it opens along the foot with who that was,
// the start of what they said and how many you haven't read (the user, 2026-12-27: "emphasize the chat button below"). While you're typing, or in the emoji, the box has its room back.
import { MessageSquare } from "lucide-react";
import { Pet } from "../pet";
import { inWords } from "./gif";
import type { Line } from "./link";

/** Who has the small mark by their face: whoever's said something this lately, the last to last. */
const SAID_MS = 6_000;
export const justSaid = (lines: Line[], at: number): string[] => [...new Set(lines.filter((l) => at - l.t < SAID_MS).map((l) => l.who))];

/** What you haven't read of anybody else's. */
export const unreadOf = (lines: Line[], me: string | null, read: number) => lines.filter((l) => l.id > read && l.who !== me);
/** What the box you type in says beside it, where there's less of the box. */
export const askOf = (lines: Line[], me: string | null, read: number) => (unreadOf(lines, me, read).length ? "Reply" : undefined);

export function TalkButton({ lines, me, read, names, onOpen }: { lines: Line[]; me: string; /** The last one you've seen, by its number. */ read: number; names: (id: string) => string; onOpen: () => void }) {
  const fresh = unreadOf(lines, me, read);
  const last = fresh.at(-1);
  const away = "group-has-[input:focus]/say:hidden group-has-[[data-emoji-open][aria-expanded=true]]/say:hidden";
  return (
    <button
      type="button"
      data-talk-open={lines.length}
      data-unread={fresh.length}
      onClick={onOpen}
      aria-label={last ? `${names(last.who)}: ${inWords(last.text)}. ${fresh.length} you haven’t read. Open the chat` : `The chat, ${lines.length} said`}
      className={`nd-press relative flex h-12 flex-none items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${last ? "w-[66%] bg-[#2b3447] group-has-[input:focus]/say:w-12 group-has-[[data-emoji-open][aria-expanded=true]]/say:w-12" : "w-12 bg-[#06080c]/65"}`}
    >
      {last && (
        <span key={last.id} data-talk-says={last.text} className={`gl-roll flex min-w-0 flex-1 items-center gap-2 pl-2.5 pr-4 text-left ${away}`}>
          <Pet id={last.who} size={28} />
          <span className="min-w-0 flex-1 truncate text-body-small font-semibold">
            <b className="mr-1.5 font-bold text-white/75">{names(last.who)}</b>
            {inWords(last.text)}
          </span>
        </span>
      )}
      <MessageSquare className={`size-5 ${last ? "hidden group-has-[input:focus]/say:block group-has-[[data-emoji-open][aria-expanded=true]]/say:block" : ""}`} aria-hidden />
      {last && (
        <span key={fresh.length} className="type-num gl-said absolute -right-0.5 -top-1.5 grid h-[22px] min-w-[22px] place-items-center rounded-full bg-white px-1.5 text-detail leading-none text-[#06080c]">{fresh.length}</span>
      )}
    </button>
  );
}
