"use client";

import { useEffect, useMemo, useState } from "react";
import type * as GalleryModule from "@/lib/game/start-gallery/index.js";
import type { Spec } from "@/lib/game/start-gallery/index.js";
import * as Menu from "@/lib/game/start-gallery/menu.js";
import type { CastStats } from "@/lib/game/cast-stats";
import type { WayIn } from "@/lib/server/way-in";
import { earlyFits, epOf, inputOf, lockWords, say, withSpan, type Span } from "../couch/gallery-bold/model";
import { Made, type MadeGame } from "../couch/ready/made";
import { ReadyCard, type Moved, type Person } from "../couch/ready/ready-card";
import { askWords, byEpisode, firstAsk, madeSaid, readyGames, sharedDraft, whyWords, type Ready, type Ahead } from "../couch/ready/ready";
import { useAfterReveal, useCurrentCouch, useHome, useSeasonStats, useStoryAhead, useWizardOptions, wizardApi, type HomeShow } from "../data";
import { useNav } from "../nav";
import { paths } from "../routes";
import { useAction } from "../ui/busy";
import { Btn } from "../ui/parts";
import { toast } from "../ui/toast";
import { oneNight } from "@/lib/game/listing";

// First run's fourth question (/start/4, docs/PLAN-front-door.md part 2): a first game for tonight, asked of somebody whose couch is made and
// who follows a show there's a game for. The ready card (couch/ready/ready-card.tsx) as Start a game's front has it, with no way out of it but
// another game or not now: its first move makes the game. Somebody watching alone isn't asked: Home does, once they've seen it (hub/next-thing.tsx).

type GM = typeof GalleryModule;

/** The show to play first: the soonest of theirs that a game can be made on (next-thing.ts's rule), or null. */
export function firstShow(shows: HomeShow[]): HomeShow | null {
  const at = (s: HomeShow) => (s.upNext?.airAt ? Date.parse(s.upNext.airAt) : Infinity);
  return (
    shows
      .filter((s) => s.following && s.show.kind !== "sport" && !oneNight(s.show.kind) && s.status !== "completed" && s.ready !== false && s.release !== "binge")
      .sort((a, b) => at(a) - at(b))[0] ?? null
  );
}

export function FirstGame({ me, Heading, Foot }: { me: NonNullable<WayIn["me"]>; Heading: (p: { children: React.ReactNode }) => React.ReactNode; Foot: (p: { children: React.ReactNode }) => React.ReactNode }) {
  const nav = useNav();
  const { data: kept, refetch } = useHome();
  // The couch was made a moment ago: what this phone has read of home may be from before it.
  const [fresh, setFresh] = useState(false);
  useEffect(() => {
    void refetch().finally(() => setFresh(true));
  }, [refetch]);
  const home = fresh ? kept : undefined;
  const couch = useCurrentCouch(home);
  const show = home ? firstShow(home.shows) : null;
  const on = () => nav.push(paths.home);
  // Nothing of theirs to play on, or a game going already: there's nothing to ask.
  const done = !!home && (!couch || !show || couch.games.length > 0);
  const [made, setMade] = useState(false);
  useEffect(() => {
    if (done && !made) window.location.replace(paths.home);
  }, [done, made]);
  if (!home || !couch || !show || (done && !made)) return <div aria-busy className="mt-3 h-[420px] animate-pulse rounded-[4px] bg-card" />;
  return <Card key={show.seasonId} me={me} seasonId={show.seasonId} couchId={couch.id} others={couch.members.filter((x) => x.userId !== me.id).map((x) => x.name)} onMade={() => setMade(true)} onDone={on} Heading={Heading} Foot={Foot} />;
}

function Card({ me, seasonId, couchId, others, onMade, onDone, Heading, Foot }: { me: NonNullable<WayIn["me"]>; seasonId: string; couchId: string; others: string[]; onMade: () => void; onDone: () => void; Heading: (p: { children: React.ReactNode }) => React.ReactNode; Foot: (p: { children: React.ReactNode }) => React.ReactNode }) {
  const nav = useNav();
  const refresh = useAfterReveal();
  const { data: home } = useHome();
  const { data: o, error } = useWizardOptions(seasonId, couchId, true, false, "here");
  const [gm, setGm] = useState<GM | null>(null);
  useEffect(() => {
    void import("@/lib/game/start-gallery/index.js").then((x) => setGm(() => ((x as unknown as { default?: GM }).default ?? x) as GM));
  }, []);
  const input = useMemo(() => (gm && o?.wizard && !o.blocked ? inputOf(o, home, couchId, gm) : null), [gm, o, home, couchId]);
  const stats = useSeasonStats(seasonId, couchId, null, true).data as CastStats | undefined;
  const people = useMemo<Person[]>(() => {
    const colour = new Map(((stats?.groups ?? []) as { name: string; colour: string }[]).map((g) => [g.name, g.colour]));
    return (stats?.cast ?? []).filter((c) => c.out == null).map((c) => ({ name: c.name, first: c.first, photo: c.photo, colour: c.group ? (colour.get(c.group) ?? null) : null, points: c.points ?? null }));
  }, [stats]);
  // A story opens on one of the next episode's own questions; anything else has none, and is told so before it's dealt.
  const story = useStoryAhead(seasonId);
  const asking = story.isLoading;
  const ahead = story.data && story.data.episode === input?.from ? story.data : null;
  const games = useMemo<Ready[]>(() => {
    if (!gm || !input || asking) return [];
    const verdicts = new Map(gm.galleryFor(input.pg, { from: input.from, to: null }).map((v) => [v.id, v as { state: string; bots?: number }]));
    // With one move somebody can make alone, and nobody made up in the seats: the first game is theirs and their people's.
    return readyGames(gm, verdicts, new Set(), input.pg, o!.leaves && input.pg.results, input.total != null ? input.total - input.from + 1 : null).filter((r) => !r.bots && !!specOf(gm, r, input, people.length, ahead));
  }, [gm, input, o, people.length, asking, ahead]);
  const [at, setAt] = useState(0);
  const { state, run } = useAction();
  const busy = state !== "idle";
  const [game, setGame] = useState<MadeGame | null>(null);
  // Something in the way (the season can't be played just now): Home, which has the rest.
  const stop = !!error || !!o?.blocked || (!!input && !!stats && !asking && !games.length);
  useEffect(() => {
    if (stop && !game) window.location.replace(paths.home);
  }, [stop, game]);

  if (game)
    return (
      <div className="mt-3 rounded-[4px] bg-card px-4 pb-4 pt-1">
        <Made
          g={game}
          me={{ id: me.id, name: me.name }}
          go={() => nav.push(paths.gamePage(seasonId, game.leagueId))}
          goLabel="Go to the game"
          undo={async () => {
            await wizardApi.undo(seasonId, couchId, game.leagueId);
            void refresh();
            setGame(null);
            toast(`${game.name} taken back`);
          }}
        />
      </div>
    );

  const r = games[at % Math.max(1, games.length)];
  if (!gm || !o || !input || !stats || !r)
    return (
      <>
        <Heading>A first game?</Heading>
        <div aria-busy className="mt-5 h-[420px] animate-pulse rounded-[4px] bg-card" />
      </>
    );
  const s = specOf(gm, r, input, people.length, ahead)!;
  const ask = firstAsk(gm, s.spec, people.length, ahead)!;
  const ep = epOf(input, input.from, "long");
  const question = say(askWords(ask, ep, input.nouns.people, o.stillWord), input.nouns, true);
  const name = say(Menu.wayName(r.base.id) ?? r.base.name, input.nouns, true);
  const line = say(r.base.line ?? r.base.about, input.nouns, true);

  const start = (moved: Moved | null) =>
    run(async () => {
      const x = await wizardApi.start(seasonId, couchId, { spec: s.spec, name, tell: true, ...(input.ownPace ? {} : { pace: "live" }), made: { how: "base", base: r.base.id, unchanged: true, door: "first-run" }, ...(moved ? { first: moved.first } : {}) });
      const airs = input.listed.find((e) => e.number === input.from)?.airAt;
      onMade();
      setGame({
        leagueId: x.leagueId,
        name: x.name,
        show: input.label,
        seasonId,
        artUrl: o.artUrl,
        moved,
        ...madeSaid({
          ask,
          get: (gm.expand(s.spec).get ?? {}) as { by?: string; order?: string; own?: string },
          ep,
          when: input.ownPace ? `Watch ${ep} when you like, then see if you were right.` : airs ? `${ep} airs ${lockWords(airs)}. Change it until then.` : `Change it until ${ep} airs.`,
          still: o.stillWord,
          question,
          cast: people.length > 0,
          ownPace: input.ownPace,
          moved,
        }),
        told: x.told ? input.marks.filter((m) => !m.you && o.watchers.includes(m.name)).map((m) => ({ userId: m.userId, name: m.name })) : [],
        until: soon(x.holdMs),
        send: { couchId, leagueId: x.leagueId, game: x.name, show: input.label, question },
      });
      window.scrollTo({ top: 0 });
      void refresh();
    });

  return (
    <div data-first-game={r.base.id}>
      <Heading>A first game?</Heading>
      <p className="mt-2.5 type-body text-muted-foreground">
        On {input.label}, from {ep}. {others.length ? `${others.length < 3 ? others.join(" and ") : `${others[0]} and ${others.length - 1} others`} can play too.` : "Whoever opens your link can play too."}
      </p>
      <div key={r.base.id} className={`mt-5 rounded-[4px] bg-card p-4 ${at ? "nd-dealt" : ""}`}>
        <ReadyCard
          id={r.base.id}
          name={name}
          line={input.ownPace ? byEpisode(line, input.ep.toLowerCase()) : line}
          why={whyWords(r.base.id, others.length + 1, input.ep)}
          ask={ask}
          question={question}
          people={people}
          busy={busy}
          onMove={(m) => void start(m)}
          onAnother={games.length > 1 ? () => setAt(at + 1) : null}
        />
      </div>
      <Foot>
        <Btn wide className="h-14" data-choice="no-game" disabled={busy} onClick={onDone}>
          Not now
        </Btn>
      </Foot>
    </div>
  );
}

const soon = (ms: number) => Date.now() + ms;

/** A kind's game from the next episode they watch to the season's end, shared where that lets one person start it, when somebody can make its
 *  first move alone; else null. */
function specOf(gm: GM, r: Ready, input: NonNullable<ReturnType<typeof inputOf>>, cast: number, ahead: Ahead | null): { spec: Spec; span: Span } | null {
  const span: Span = r.base.len === "1 episode" ? { from: input.from, to: input.from } : { from: input.from, to: null };
  const s = gm.baseSpec(r.base, span, input.pg);
  if (!s) return null;
  const own = earlyFits(withSpan(s, span), span, input.total);
  for (const spec of [own, sharedDraft(gm, own, r.base)]) if (firstAsk(gm, spec, cast, ahead) && gm.check(spec, input.pg).ok) return { spec, span };
  return null;
}
