"use client";

import type { QueryClient } from "@tanstack/react-query";
import { asTapped, doneWith, tappedOf, type Tapped } from "@/lib/as-tapped";
import type { Errand } from "@/lib/outbox";
import { withMine, type GameQuestions, type GameView, type Home } from "../data";
import { waitingPicks } from "../outbox";

// What you've picked with no signal, drawn as yours over what the phone had before it (lib/as-tapped.ts): as it's put in, and again as the app opens with it still to send. Written into the reads on
// screen alone, never into what's kept: once it's in, the server's own answer takes its place, and a pick it wouldn't take is never left looking made.

type Games = { games: GameView[] };

export function drawTapped(qc: QueryClient, errands: Errand[] = waitingPicks()) {
  const all = errands.map(tappedOf).filter((t): t is Tapped => !!t);
  if (!all.length) return;
  const cache = qc.getQueryCache().getAll().filter((q) => q.queryKey[0] === "new-design" && q.state.data !== undefined);
  const of = (name: string) => cache.filter((q) => q.queryKey[1] === name);
  const put = (q: (typeof cache)[number], data: unknown) => (q.setData(data, { updatedAt: q.state.dataUpdatedAt, manual: true }), q.invalidate());
  for (const t of all) {
    if (t.kind === "answers") {
      for (const q of of("answers")) {
        const d = q.state.data as GameQuestions;
        if (q.queryKey[3] !== t.leagueId || !d.questions.some((x) => x.id in t.answers)) continue;
        const now = withMine(d, t.answers);
        put(q, now);
        t.answered = now.questions.filter((x) => x.status === "open" && x.mine != null).length;
      }
    }
    let g: GameView | null = null;
    for (const q of [...of("games"), ...of("game")]) {
      const d = q.state.data as Games;
      if (!d.games?.some((x) => x.leagueId === t.leagueId)) continue;
      const games = d.games.map((x) => asTapped(x, t));
      g ??= games.find((x) => x.leagueId === t.leagueId) ?? null;
      put(q, { ...d, games });
    }
    for (const q of of("home")) {
      const d = q.state.data as Home;
      if (d.moves?.some((m) => doneWith(m, t, g))) put(q, { ...d, moves: d.moves.filter((m) => !doneWith(m, t, g)) });
    }
  }
}
