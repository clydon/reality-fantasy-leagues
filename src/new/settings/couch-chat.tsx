"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { ChatMode } from "@/lib/moments";
import { useProfile } from "../data";
import { toast } from "../ui/toast";
import { couchChatApi, useCouchChat } from "./api";
import { Segmented } from "./controls";
import { BellMark, Under, ValueRow } from "./rows";

// Chat notifications on one couch (settings Round 1, A9 and C26): a row on the couch's sheet, its value now, opening its choices in
// place: as usual (your page's Notifications says it), or this couch's own. It covers every show's chat on this couch; a show's own
// Couch chat off still wins there.

const WORDS: Record<ChatMode, string> = { all: "Every one", quiet: "No spoilers", off: "Off" };
type Pick = ChatMode | "default";

export function CouchChatRow({ couchId, couchName }: { couchId: string; couchName: string }) {
  const own = useCouchChat(couchId);
  const { data: p } = useProfile();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const mine = own.data?.chat ?? null;
  const now = mine ?? ((p?.notify.chat ?? "quiet") as ChatMode);
  const save = async (chat: ChatMode | null, undo = true) => {
    const was = mine;
    setOpen(false);
    try {
      const out = await couchChatApi.save(couchId, chat);
      qc.setQueryData(["new-design", "couch-chat", couchId], out);
      void qc.invalidateQueries({ queryKey: ["new-design", "profile"] });
      if (undo) toast(`${couchName}'s chat: ${chat ? WORDS[chat].toLowerCase() : "as usual"}`, { undo: () => save(was, false) });
    } catch (e) {
      toast.quiet((e as Error).message);
    }
  };
  return (
    <div data-couch-chat={mine ?? "default"}>
      <ValueRow data="couch-chat" mark={<BellMark off={now === "off"} />} title="Chat notifications" value={own.data ? WORDS[now] : null} unfolds={open} onClick={() => setOpen(!open)} />
      {open && own.data && (
        <Under data="couch-chat">
          <Segmented<Pick>
            label={`Chat notifications on ${couchName}`}
            options={[
              { id: "default", title: "As usual" },
              { id: "all", title: WORDS.all },
              { id: "quiet", title: WORDS.quiet },
              { id: "off", title: WORDS.off },
            ]}
            value={mine ?? "default"}
            attrs={(id) => ({ "data-choice": `couch-chat-${id}` })}
            onPick={(id) => void save(id === "default" ? null : id)}
          />
        </Under>
      )}
    </div>
  );
}
