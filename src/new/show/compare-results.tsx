"use client";

import { useState } from "react";
import { useAfterDesk, type DeskEpisode } from "../desk/data";
import { ResultsCheck } from "../desk/results-check";

// An episode looked up again, on the show's own page (docs/design-round/look-again-shape.md; the user, 2026-12-15: "we can reuse the
// view that shows the corrections, discrepancies ... so we can properly include or exclude or change things"): the desk's check of
// an episode, opened on the new answer. The check itself says whether the viewer has seen the episode: if not, how many and never who,
// until they ask for names.

export function CompareResults({ seasonId, n, again, onClose }: { seasonId: string; n: number; again: string; onClose: () => void }) {
  const after = useAfterDesk();
  const [named, setNamed] = useState(false);
  // What the desk's page holds beside the sheet (its history, the show's sources): the comparison has no use for any of it.
  const e = { n, sources: [], history: [], season: { id: seasonId, name: "" }, choices: { events: [] } } as unknown as DeskEpisode;
  return <ResultsCheck path={`/seasons/${seasonId}/episodes/${n}`} e={e} hide={!named} onShowNames={() => setNamed(true)} after={after} again={again} onClose={onClose} />;
}
