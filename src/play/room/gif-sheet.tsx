"use client";

// Finding a GIF for a private room (gif.ts): the app's own picker, asked of our server by the one address this page may (src/lib/party.ts findGifs).
import { findGifs, type Here } from "../../lib/party";
import { GifGrid } from "../../new/ui/gif-grid";
import { Sheet } from "../parts";
import { gifLine } from "./gif";

export function GifSheet({ open, me, onClose, onSend }: { open: boolean; me: Here; onClose: () => void; onSend: (line: string) => void }) {
  const ask = async (q: string) => {
    const r = await findGifs(me, q);
    if (r === "out") throw new Error("You’re signed out. Sign in again to send one");
    if (!r) throw new Error(navigator.onLine === false ? "No signal. Try again once it’s back" : "GIFs aren’t answering. Try again in a moment");
    // (One that couldn't go as a line isn't offered.)
    return r.filter((g) => gifLine(g));
  };
  return (
    <Sheet open={open} onClose={onClose} title="Send a GIF">
      <GifGrid active={open} ask={ask} onPick={(g) => (onSend(gifLine(g)!), onClose())} />
    </Sheet>
  );
}
