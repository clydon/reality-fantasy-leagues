"use client";

// The levers round's lab (docs/design-round/replacements-shape.md): somebody's out, pick someone new; and a game's settings. Local only, built by
// scripts/dev-test/levers-lab-static.js, on Survivor 51's own cast and points and a made-up couch (couch.ts). ?v= says which screen:
//   rules     a game's settings: &g=league|cup|outlast  &at=start|mid|text  &d=words|drawn|list  &open=<rule>  &me=sam (runs it)|dev (helps)
//   every     every setting: &g= &at= &open=<setting> &only (not the usual)          make   the same rows in Start a game
//   pick      the sheet: &case=shared|first|own|merge|none|for  &got=<who's picked, comma between>  &bumped
//   reveal    the same faces as the reveal's last slide of yours: &case= &got=
//   came      who came in: &stage=waiting|picked|later &open=<row> &me=
//   team      a game's page with the place on your team: &case= &got=
//   games     what the Games tab says: &case=due|in|unless|bumped|app|none|over
//   nfl       a sport's settings and its waivers: &open=
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useMemo } from "react";
import { ToastHost } from "../../ui/toast";
import { FACES, type World } from "./couch";
import { useGo } from "./go";
import { VIEWS } from "./views";

export function LeversLab({ world, q }: { world: World; q: Record<string, string | undefined> }) {
  const me = q.me ?? "sam";
  // (The page to tap through has one of its own, which outlives each screen.)
  const { live } = useGo();
  const client = useMemo(() => {
    const c = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, refetchOnMount: false, refetchOnWindowFocus: false } } });
    const person = (id: string) => ({ userId: id, name: FACES[id].name, role: id === "sam" ? "owner" : "member", joinedAt: "2026-09-20T00:00:00Z", colour: FACES[id].colour, picture: null, face: FACES[id].face, watching: [] });
    c.setQueryData(["new-design", "home"], {
      user: { id: me, name: FACES[me].name, colour: FACES[me].colour, picture: null, face: FACES[me].face },
      couches: [{ id: "couch", name: "The couch", yourRole: "owner", members: Object.keys(FACES).map(person) }],
      shows: [], couchShows: [], unscheduled: [], moves: [], backstage: [], guideHidden: [], plans: [],
    });
    return c;
  }, [me]);
  const View = VIEWS[q.v ?? "rules"] ?? VIEWS.rules;
  return (
    <QueryClientProvider client={client}>
      <div data-levers-lab={q.v ?? "rules"} className="dark min-h-dvh bg-background text-foreground" style={q.big ? { zoom: Number(q.big) } : undefined}>
        <View w={world} q={q} me={me} />
        {!live && <ToastHost />}
      </div>
    </QueryClientProvider>
  );
}
