"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { leaveByPass, usePassesIn } from "../data";
import { dropPass, useLastPass, type Pass } from "../pass";
import { ReturnBar } from "../ui/return-bar";
import { toast } from "../ui/toast";
import { Faces } from "../welcome/invite-faces";
import { useOpenSportLive } from "./live-open";

/** Out of one for good, by your own hand; and that its letters bring you back, only if they do. */
export function leavePass(p: Pass) {
  dropPass(p.event);
  const left = "You’ve left";
  void leaveByPass(p.pass).then((back) => toast(back ? `${left}. The same letters bring you back` : left), () => toast(left));
}

/** Out of a watch along you came to by somebody's letters, and still in it (its × closes it, and nobody's put out by that): a bar with whose it is, on every page,
 *  since nothing else of yours has that game on it. As an episode's own is (show/watch-return.tsx). Mounted once, signed in. */
export function PassReturn() {
  const p = useLastPass();
  const params = useSearchParams();
  const open = useOpenSportLive();
  const inside = params.get("page") === "live";
  // Whether it's still on, and he's still in it: asked before it's shown, and each minute while it is.
  const still = usePassesIn(!!p && !inside).data;
  const on = !!p && !!still?.includes(p.pass);
  useEffect(() => {
    if (p && still && !still.includes(p.pass)) dropPass(p.event);
  }, [p, still]);
  if (!p || inside || !on) return null;
  return (
    <ReturnBar
      data="pass-return"
      mark={
        <span className="flex-none">
          <Faces people={[{ ...p.by, face: p.by.face ?? "animal" }]} size={40} apart />
        </span>
      }
      title={
        <>
          <i aria-hidden className="size-[7px] flex-none animate-pulse rounded-full bg-live motion-reduce:animate-none" />
          With {p.by.name}
        </>
      }
      line={p.name}
      label={`Back to the watch along with ${p.by.name}: ${p.name}`}
      onOpen={() => open(p.league, p.event, { live: true })}
      drop="Leave it"
      onDrop={() => leavePass(p)}
    />
  );
}
