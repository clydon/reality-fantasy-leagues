"use client";

import { CornerDownRight } from "lucide-react";
import { colourAsText } from "@/lib/people";
import { useMe } from "../session";
import { Avatar, usePersonColour } from "../ui/bars";
import { Photo } from "./tonight/parts";

// One of the lines that stand for a night (docs/PLAN-talk.md): on Tonight's card and on the couch's Chat, drawn the same. Whoever said it leads,
// large; whose moment it was is small, at the end; and the last answer it got is tucked under it.

export interface CardLineShown {
  userId: string | null;
  name: string;
  text: string;
  answer: { userId: string | null; name: string; text: string } | null;
}

/** `when`: "12 minutes in", "afterwards". `photo`: whose moment it was, where that's one person's. */
export function CardLine({ line, when, photo, last }: { line: CardLineShown; when: string; photo?: Parameters<typeof Photo>[0]["c"] | null; /** Nothing under it: no rule. */ last?: boolean }) {
  const me = useMe();
  const mine = line.userId === me.id;
  const colour = usePersonColour(line.userId ?? line.name);
  const a = line.answer;
  return (
    <span className={`flex items-start gap-3 py-3 ${last ? "" : "border-b border-border"}`}>
      <span className={`flex-none ${mine ? "rounded-[3px] outline-2 outline-offset-1 outline-foreground" : ""}`}>
        <Avatar id={line.userId ?? line.name} name={line.name} size={40} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="type-small block truncate text-muted-foreground">
          <b style={{ color: mine ? "var(--foreground)" : colourAsText(colour) }}>{mine ? "You" : line.name}</b>, {when}
        </span>
        <span className="type-row mt-0.5 line-clamp-2 [overflow-wrap:anywhere]">{line.text}</span>
        {a && (
          <span className="mt-1 flex items-center gap-1.5 text-body-small">
            <CornerDownRight className="size-3.5 flex-none text-muted-foreground" aria-hidden />
            <Avatar id={a.userId ?? a.name} name={a.name} size={18} />
            <span className="min-w-0 truncate">{a.text}</span>
          </span>
        )}
      </span>
      {photo && <Photo c={photo} size={36} />}
    </span>
  );
}
