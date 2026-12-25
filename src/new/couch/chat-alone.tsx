"use client";

import { openCouchSheet } from "./couch-sheets";

const LINK = "nd-press inline-flex h-11 items-center font-semibold underline underline-offset-[3px] focus-visible:outline-2 focus-visible:outline-foreground";

/** Chat, for somebody on no couch: a sport's room, and a show's by its address (its tab isn't there: an old link of theirs, or somebody left with just
 *  the game they play). `about`: "NFL", "Survivor 51". */
export const ChatAlone = ({ about }: { about: string }) => (
  <div data-chat-alone className="pt-6">
    <p className="type-body">Chat is for a couch: your friends talking about {about}.</p>
    <p className="mt-1 flex gap-4">
      <button type="button" onClick={() => openCouchSheet({ kind: "new" })} className={LINK}>
        Start a couch
      </button>
      <button type="button" onClick={() => openCouchSheet({ kind: "join" })} className={LINK}>
        Join one
      </button>
    </p>
  </div>
);
