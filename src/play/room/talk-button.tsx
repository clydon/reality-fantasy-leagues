"use client";

// The talk, before it starts: its button by the box you type in, the same in every lobby. Quiet it's a round one; as somebody says something it opens along the foot with who that was,
// the start of what they said and how many you haven't read (the user, 2026-12-27: "emphasize the chat button below"). While you're typing, or in the emoji, the box has its room back.
// With nothing unread it opens the same way for a few seconds as somebody comes in: "Riley joined" is a line of the talk, and this is where the talk is.
import { MessageSquare } from "lucide-react";
import { Pet } from "../pet";
import { inWords } from "./gif";
import type { Joined } from "./joined";
import type { Line } from "./link";

/** Who has the small mark by their face: whoever's said something this lately, the last to last. */
const SAID_MS = 6_000;
/** And how long somebody's coming in is on the button. */
const CAME_MS = 7_000;
export const justSaid = (lines: Line[], at: number): string[] => [...new Set(lines.filter((l) => at - l.t < SAID_MS).map((l) => l.who))];

/** Whoever's come in this last moment, while it's on the button. */
export const cameNow = (joined: Joined[], at: number): Joined["who"] | null => ((j) => (j && at - j.last < CAME_MS ? j.who : null))(joined.at(-1));

export function TalkButton({ lines, me, read, names, onOpen, joined, at }: { /** Who's come in since you did (joined.ts), and the room's time. */ joined: Joined[]; at: number; lines: Line[]; me: string; /** The last one you've seen, by its number. */ read: number; names: (id: string) => string; onOpen: () => void }) {
  const fresh = lines.filter((l) => l.id > read && l.who !== me);
  const last = fresh.at(-1);
  const now = last ? null : cameNow(joined, at);
  const wide = !!last || !!now;
  // (With something typed as well as while it's typed: a tap on Send takes the box out of focus, and what's under the thumb can't move from it.)
  const away = "group-has-[input:focus]/say:hidden group-has-[input:not(:placeholder-shown)]/say:hidden group-has-[[data-emoji-open][aria-expanded=true]]/say:hidden";
  return (
    <button
      type="button"
      data-talk-open={lines.length}
      data-unread={fresh.length}
      onClick={onOpen}
      aria-label={last ? `${names(last.who)}: ${inWords(last.text)}. ${fresh.length} you haven’t read. Open the chat` : now ? `${now.length > 1 ? `${now.length} people` : now[0].name} joined. Open the chat` : `The chat, ${lines.length} said`}
      className={`nd-press relative flex h-12 flex-none items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${wide ? "w-[66%] bg-[#2b3447] group-has-[input:focus]/say:w-12 group-has-[input:not(:placeholder-shown)]/say:w-12 group-has-[[data-emoji-open][aria-expanded=true]]/say:w-12" : "w-12 bg-[#06080c]/65"}`}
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
      {now && (
        <span key={now[0].id} data-came-in={now.length} className={`gl-roll flex min-w-0 flex-1 items-center gap-2 pl-2.5 pr-3 text-left text-body-small font-semibold text-white/85 ${away}`}>
          <Pet id={now.at(-1)!.id} size={28} />
          <span className="min-w-0 flex-1 leading-tight [overflow-wrap:anywhere]">{now.length > 1 ? `${now.length} people` : now[0].name} joined</span>
        </span>
      )}
      <MessageSquare className={`size-5 ${wide ? "hidden group-has-[input:focus]/say:block group-has-[input:not(:placeholder-shown)]/say:block group-has-[[data-emoji-open][aria-expanded=true]]/say:block" : ""}`} aria-hidden />
      {last && (
        <span key={fresh.length} className="type-num gl-said absolute -right-0.5 -top-1.5 grid h-[22px] min-w-[22px] place-items-center rounded-full bg-white px-1.5 text-detail leading-none text-[#06080c]">{fresh.length}</span>
      )}
    </button>
  );
}
