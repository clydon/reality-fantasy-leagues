"use client";

// Round 3, the fourth, asked for on seeing the first three: Feature. Premiere's poster, edge to edge and whole, and Lit's room under it: the
// poster's own light falls on the page below, and the shows stand in it as screens, lit or standing by, each with its line of faces.
// Dev only.
import { m, AnimatePresence } from "@/components/motion";
import { EASE, type R3 } from "./kit";
import { Away, League } from "./teams";
import { Also, Lead, useQueue } from "./premiere";
import { ROOM, RoomLight, Wall } from "./lit";
import { Tail } from "./tail";

export function Feature({ r, every, held }: { r: R3; every: number | null; held: boolean }) {
  const q = useQueue(r);
  return (
    <div data-r3="feature" className="relative isolate" style={{ background: ROOM }}>
      {/* The light under the poster: it leaves the foot of the picture and fades into the room. */}
      <RoomLight t={q.lead ?? undefined} className="top-[500px] h-[620px] [mask-image:linear-gradient(180deg,transparent,#000_34%)]" strength={0.6} />
      <AnimatePresence mode="popLayout" initial={false}>
        {q.lead && (
          <m.div key={q.lead.id} className="relative z-[1]" initial={{ opacity: 0, x: 60 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -60 }} transition={{ duration: 0.42, ease: EASE }}>
            <Lead t={q.lead} r={r} every={every} held={held} onDone={() => q.done(q.lead!.id)} ground="transparent" />
          </m.div>
        )}
      </AnimatePresence>
      <div className="relative z-[1]">
        <Also xs={q.also} now={r.now} />
      </div>
      <Away r={r} className="relative z-[1] mt-2" />
      <div className="mt-5">
        <Wall xs={q.rest} r={r} every={every} held={held} />
      </div>
      <League r={r} className="mt-5" />
      {r.theirs.length > 0 && (
        <div className="mt-6" data-r3-theirs={r.theirs.length}>
          <h2 className="mb-3 px-4 type-section">On the couch too</h2>
          <Wall xs={r.theirs} r={r} every={null} held={held} from={0} />
        </div>
      )}
      <Tail r={r} look="screen" />
    </div>
  );
}
