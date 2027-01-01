"use client";

// Something said about a pick: it goes in the couch's chat about the show, with who you've got at the head of it.
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { postToCouch } from "../../data";
import { Btn } from "../../ui/parts";
import { Sheet } from "../../ui/sheet";
import { useApp } from "./app";
import type { Award, Nominee } from "./model";
import { Thumb } from "./parts";

/** A phone's keyboard types them straight. */
const curly = (t: string) => t.replace(/(^|[\s(\u201c])'/g, "$1\u2018").replace(/'/g, "\u2019").replace(/(^|[\s(])"/g, "$1\u201c").replace(/"/g, "\u201d");
/** What you typed and didn't send is still there when you come back to it. */
const kept = new Map<string, string>();

export function Say({ a, n, onClose }: { a: Award; n: Nominee; onClose: () => void }) {
  const { seasonId, couch } = useApp();
  const client = useQueryClient();
  const id = `${couch?.id}:${a.key}`;
  const [text, setText] = useState(kept.get(id) ?? "");
  const [sent, setSent] = useState<string | null>(null);
  const [bad, setBad] = useState<string | null>(null);
  const put = (t: string) => { kept.set(id, t); setText(t); };
  const send = async () => {
    setBad(null);
    try {
      await postToCouch(seasonId, couch!.id, `${a.called}: ${n.name}. ${curly(text.trim())}`);
      kept.delete(id);
      setSent(curly(text.trim()));
      void client.invalidateQueries({ queryKey: ["new-design", "one-chat", couch!.id] });
    } catch (e) {
      setBad((e as Error).message);
    }
  };
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title={sent ? "It’s in the chat" : "Say something"} subtitle={sent ? undefined : `It goes in ${couch?.name}’s chat with your pick on it.`}>
      <div className="flex items-center gap-3 overflow-hidden rounded-[3px] bg-secondary"><Thumb n={n} size="w185" named={false} className="h-[64px] w-[52px] flex-none" /><span className="min-w-0 py-2 pr-3"><span className="type-small block text-[#c9d1e0]">{a.called}</span><b className="type-bar-title block truncate">{n.name}</b></span></div>
      {sent ? (
        <><p className="type-body mt-4 [overflow-wrap:anywhere]">{sent}</p><Btn wide className="mt-4" onClick={onClose}>Done</Btn></>
      ) : (
        <>
          <textarea aria-label="What you want to say" maxLength={280} value={text} onChange={(e) => put(e.target.value)} rows={3} placeholder="Why them?" className="type-body mt-3 block w-full resize-none rounded-[3px] bg-background px-3.5 py-3 text-foreground placeholder:text-muted-foreground" />
          {bad && <p role="alert" className="type-small mt-2 text-destructive">{bad}</p>}
          <Btn wide className="mt-3" disabled={!text.trim()} action={send}>Send</Btn>
        </>
      )}
    </Sheet>
  );
}
