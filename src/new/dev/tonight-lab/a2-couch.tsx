"use client";

// Tonight A 2.0 (docs/design-round/tonight-a2/: the spec, the first view, the shape): the couch-first Tonight the user picked (A),
// remade with the parts they chose from the other directions (2026-12-21 11:30): the full-method A's plain answer line and named couch,
// this A's season strip (now zoomed in and swiped, 11:50), recap cards that say who went out with the box score one tap down, the
// couch's talk, trivia always on, B's roster and Gone (small greyed faces) and Best on the night, B's final order at the end, and the
// season's stats with whole names. Dev only (the lab).
import { useNav } from "../../nav";
import { paths } from "../../routes";
import type { ShowData } from "../../screens/show-space";
import type { Lab } from "../../show/tonight/data";
import { Due, WatchRow } from "../../show/tonight/parts";
import { EpisodeFocus } from "../../show/tonight/strip";
import { TonightBody } from "../../show/tonight/body";
import { TonightHeader } from "../../show/tonight/header";
import { answerOf as answerWords } from "../../show/tonight/words";

/** The answer from the lab alone (A2Where on the lab's Games tab; the real header's is header.tsx answerFor). */
export const answerOf = (lab: Lab, now: number) => answerWords({ mark: lab.mark, total: lab.show.total, complete: lab.stage === "complete", next: lab.next }, now);

export function CouchDirection2({ show, lab, open }: { show: ShowData; lab: Lab; open: (name: string) => void }) {
  const nav = useNav();
  const complete = lab.stage === "complete";
  const night = lab.next?.at ? new Date(lab.next.at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(":00", "") : null;
  return (
    <EpisodeFocus start={lab.last?.number ?? null}>
      {/* At least the phone's height less the moves and the tab bar (PFD R5, the check: the recap's headline peeking in the first
          view said the night's departure a second time), the strip at its foot and the show's art in the room above it. */}
      {/* The real Tonight's header (show/tonight/header.tsx), with the lab's stand-in gear and menu. */}
      <TonightHeader show={show} lab={lab} back={{ label: "Home", onClick: () => nav.back(paths.home) }} />
      <div className="mt-3">
        <Due show={show} />
      </div>
      {!complete && lab.next && (
        <div className="mt-1 px-4">
          <WatchRow n={lab.next.n} sub={lab.next.live ? "On now, with the couch" : night ? `Opens at ${night}, with the couch` : "Opens at airtime"} />
        </div>
      )}
      {/* The real Tonight's body (show/tonight/body.tsx), without the route's plates and asks. */}
      <TonightBody show={show} lab={lab} open={open} />
    </EpisodeFocus>
  );
}
