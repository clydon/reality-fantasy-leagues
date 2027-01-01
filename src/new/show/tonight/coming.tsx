"use client";

// Tonight for a season that hasn't started (docs/design-round/coming-season.md, the user's yes 2026-12-23): how long until it does over the show's
// art, then Ready for night one (the couch, a game, what can be done already, one button for what's next), the people, and the night. It takes the
// answer, the season strip, Due and the one action's place until the first episode's hour, when Tonight is as it always is. What's on the list and
// what's next is worked out in lib/game/coming.ts.
import { dayOnly } from "@/lib/game/day-only";
import { useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check, ChevronRight, Users } from "lucide-react";
import { hasNotStarted, readyOf, startWords, type ReadyDo } from "@/lib/game/coming";
import { called } from "@/lib/game/cast-name.js";
import { epName, isOneNight } from "@/lib/game/show-words";
import { oneNightStarts } from "../say";
import { openWhere, episodesOf, type ShowData } from "../use-show";
import { useCouchGames, watching, type JoinGame } from "../../data";
import { useMe } from "../../session";
import { useNav } from "../../nav";
import { paths } from "../../routes";
import { Avatar, useNow } from "../../ui/bars";
import { FitName } from "../../ui/fit-line";
import { Btn, BtnLink } from "../../ui/parts";
import { openCouchSheet } from "../../couch/couch-sheets";
import { JoinGameSheet } from "../../couch/join-game";
import { openPlan, PlanPlates } from "../../couch/watch-plans";
import { openStartGame } from "../../couch/start-game";
import { ownName } from "../../games";
import { draftSoonWords, draftWhen } from "../draft-words";
import { isRequired } from "../moves";
import { stripState, useStripGo } from "../strip";
import { IconBox } from "../parts";
import { HowRow } from "../games";
import { Crowd, isCrowd } from "../crowd";
import type { Lab } from "./data";
import { ArtField, GlassBar, Head, Photo } from "./parts";
import { Enter, Rise } from "./motion";
import { seasonTail } from "@/lib/game/season-name.js";

/** Whether this show's season is still to come. A sport, a desk's look-in and an episode within the hour (the Start card's) keep their Tonight. */
export function comingNow(show: ShowData, now: number): boolean {
  const h = show.header;
  if (!h || h.show.kind === "sport" || show.readOnly || show.ready === false) return false;
  const up = show.upNext;
  return hasNotStarted({ status: h.status, latestAired: show.latestAired, live: !!up?.live, at: startAt(show), premiere: h.premiereDate }, now);
}
const startAt = (show: ShowData): number | null => show.dropAt ?? (show.upNext?.airAt ? Date.parse(show.upNext.airAt) : null);

/** The countdown over the art, in the title's place and larger; the day once, under it. */
export function ComingHeader({ show, back, menu, chip, line }: { show: ShowData; back: { label: string; onClick: () => void }; menu?: ReactNode; chip?: ReactNode; line?: ReactNode }) {
  const h = show.header!;
  const at = startAt(show);
  const now = useNow(false);
  const w = startWords({ at, premiere: h.premiereDate, network: h.show.network ?? null, drops: show.dropAt != null ? episodesOf(show) || null : null }, now);
  return (
    <ArtField show={show} wash="title" position="70% 18%" className="nd-showbar flex min-h-[252px] flex-col pb-4 [@media(max-height:700px)]:min-h-[204px]">
      <GlassBar title={chip ? undefined : `${h.show.name.replace(/^ZT\s+/, "")}${seasonTail(h)}`} back={back} right={chip} menu={menu} />
      {line && <div className="px-4 pt-2">{line}</div>}
      <div className="mt-auto px-4 pt-8" data-coming>
        <h1 className="type-title [text-shadow:0_2px_20px_rgba(0,0,0,.55)]" style={{ fontSize: 60 }} data-coming-big>
          <Rise delay={0.05}>{w.big}</Rise>
        </h1>
        <Enter delay={0.16} y={6} className="mt-1.5">
          <p className="type-row text-white [text-shadow:0_1px_8px_rgba(0,0,0,.6)]" data-coming-when>
            {w.line}
          </p>
        </Enter>
      </div>
    </ArtField>
  );
}

export function ComingPage({ show, lab, open }: { show: ShowData; lab: Lab | null; open: (name: string) => void }) {
  const h = show.header!;
  const people = lab?.stillIn ?? [];
  const many = show.words.people.toLowerCase();
  const name = h.show.name.replace(/\s*\([^)]*\)\s*$/, "").replace(/^ZT\s+/, "");
  return (
    <>
      <ReadyCard show={show} people={people.length} />
      {/* (An award show's nominees aren't its people: once they're announced, nothing here says they aren't.) */}
      {!h.awards && <section className="mt-7 px-4" data-coming-people={people.length}>
        <Head aside={people.length ? `${people.length}` : undefined}>{`The ${many}`}</Head>
        {isCrowd(people) ? (
          <div className="mt-2.5">
            <Crowd people={people} first={12} onOpen={(c) => open(c.name)} label={`All ${people.length} ${many}`} />
          </div>
        ) : people.length ? (
          <Faces show={show} people={people} open={open} />
        ) : (
          <div className="mt-2.5">
            <b className="block text-body font-semibold">Nobody&rsquo;s been announced yet</b>
            <p className="mt-1 text-body-small leading-normal text-muted-foreground">
              We&rsquo;ll put them here when the show says who.{" "}
              {show.games.some((g) => g.yourRole) ? "Your game gets them the same day." : show.watchOnly ? null : "You can start a game now: it gets them the same day."}
            </p>
          </div>
        )}
      </section>}
      <TheNight show={show} />
      <HowRow show={show} name={name} />
    </>
  );
}

/** Everybody, four across; past two dozen a first few, and the way to the rest (a season of a hundred isn't a wall of initials). */
function Faces({ show, people, open }: { show: ShowData; people: Lab["stillIn"]; open: (name: string) => void }) {
  const shown = people.length > 24 ? people.slice(0, 12) : people;
  return (
    <>
      <div className="mt-3 grid grid-cols-4 gap-x-2 gap-y-2.5">
        {shown.map((c) => (
          <button key={c.id} type="button" onClick={() => open(c.name)} className="nd-press min-w-0 self-start text-left">
            <Photo c={c} className="aspect-square w-full" />
            <span className="mt-1 block text-detail font-semibold leading-tight">
              <FitName px={13}>{called(c.name)}</FitName>
            </span>
          </button>
        ))}
      </div>
      {shown.length < people.length && (
        <BtnLink href={paths.show(show.header!.seasonId, "cast")} wide className="mt-3 h-11">
          All {people.length} {show.words.people.toLowerCase()}
        </BtnLink>
      )}
    </>
  );
}

/** The first night: who's in for it on the couch, or asking them. */
function TheNight({ show }: { show: ShowData }) {
  const me = useMe();
  const seasonId = show.header!.seasonId;
  const couchId = show.couch?.id ?? null;
  const n = show.upNext?.number ?? 1;
  const plans = (show.home?.plans ?? []).filter((p) => p.couchId === couchId && p.seasonId === seasonId);
  if (show.solo || !couchId || !show.upNext?.airAt || !(show.following || show.plays)) return null;
  return (
    <section className="mt-7 px-4" data-coming-night>
      <Head>On the night</Head>
      <div className="mt-1 flex flex-col">
        <PlanPlates plans={plans} me={me.id} />
        {!plans.some((p) => p.episode === n) && (
          <button type="button" data-next-together onClick={() => openPlan({ kind: "new", seasonId, couchId, episode: n })} className="nd-press flex min-h-[60px] w-full items-center gap-3 py-2 text-left">
            <IconBox icon={Users} />
            <span className="min-w-0 flex-1">
              <b className="block text-row font-semibold">Watch it together</b>
              <small className="block text-detail text-muted-foreground">{show.streaming || dayOnly(Date.parse(show.upNext.airAt)) ? "Pick a time, start at the same moment" : `Ask who's in for ${epName(show.words, n, "short")} live, or pick a time`}</small>
            </span>
            <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
          </button>
        )}
      </div>
    </section>
  );
}

/** What one of your games says beside its name: when it can draft, else when it starts. */
function gameLine(show: ShowData, leagueId: string): string {
  const g = (show.play ?? []).find((x) => x.leagueId === leagueId);
  if (g?.draftSoon?.needs === "cast") return "Drafts once they're announced";
  if (g?.draftSoon) return draftSoonWords(g.draftSoon, g.yourRole === "commissioner", (iso) => draftWhen(iso), show.words.ep).title;
  return isOneNight(show.words) ? oneNightStarts(show) : `Starts with ${epName(show.words, g?.from ?? 1, "short")}`;
}

/** What your games wait on you for, in the list's words: the strip's own, but for the two this page has better ones for. */
function dueOf(show: ShowData, announced: boolean) {
  const s = stripState(show);
  if (s?.tone !== "due") return { s: null, due: null };
  const lead = show.moves.filter(isRequired)[0];
  if (lead?.kind === "questions") {
    const m = (show.play ?? []).find((g) => g.leagueId === lead.leagueId)?.sheet;
    if (m?.see?.films) return { s, due: { title: "Nothing\u2019s been dealt yet", line: "One tap, and everybody has theirs", label: "Deal" } };
    if (m?.see?.ballot) return { s, due: { title: "Your picks", line: `${m.see.of} awards, as many as you like`, label: "Make your picks" } };
    const left = m ? Math.max(1, m.of - m.answered) : 1;
    const count = left === 1 ? "One" : `${left}`;
    return { s, due: { title: "First guesses", line: announced ? `${count} to make before it starts` : `${count} you can make before anybody's met`, label: left === 1 ? "Make your first guess" : "Make your first guesses" } };
  }
  const title = s.title.replace(/ /g, " ");
  return { s, due: { title, line: s.line?.replace(/ /g, " ") ?? "Yours to do", label: title } };
}

function ReadyCard({ show, people }: { show: ShowData; people: number }) {
  const me = useMe();
  const nav = useNav();
  const qc = useQueryClient();
  const go = useStripGo(show);
  const seasonId = show.header!.seasonId;
  const couchId = show.couch?.id ?? null;
  const [toJoin, setToJoin] = useState<JoinGame | null>(null);
  const mine = show.games.filter((g) => g.yourRole && !g.archived);
  const joins = useCouchGames(couchId, !!couchId && !show.solo && !mine.length);
  const open = (joins.data?.games ?? []).find((g) => g.seasonId === seasonId && !g.ended && !g.you?.playing && (g.mode === "open" || (g.mode === "ask" && !!g.you?.letIn))) ?? null;
  const others = (show.people ?? []).filter((p) => p.userId !== me.id && (p.watching || p.playing.length));
  const { s, due } = dueOf(show, people > 0);
  const r = readyOf({
    added: show.following,
    solo: show.solo,
    others: others.map((p) => p.name.split(" ")[0]),
    games: mine.map((g) => ({ name: g.gameName, line: gameLine(show, g.leagueId) })),
    open: open ? ownName(open) : null,
    due,
    watching: show.watchOnly,
  });
  const does = (d: ReadyDo) => {
    if (d === "add") openWhere(show);
    else if (d === "couch") openCouchSheet(others.length ? { kind: "where", couchId: couchId!, seasonId } : { kind: "invite", couchId: couchId! });
    else if (d === "pick") openStartGame({ seasonId, couchId });
    else if (d === "join") setToJoin(open);
    else if (d === "games") nav.push(mine.length === 1 ? paths.gamePage(seasonId, mine[0].leagueId) : paths.show(seasonId, "games"));
    else if (s) go(s);
  };
  const justWatching = async (on: boolean) => {
    await watching.follow(seasonId, { watchOnly: on });
    await qc.invalidateQueries({ queryKey: ["new-design", "space", seasonId] });
  };
  return (
    <section className="mx-4 mt-1 rounded-[4px] bg-card px-3.5 pb-3.5 pt-3" data-ready={r.next ? r.next.does : "done"}>
      <h2 className="type-head">{show.header?.show.kind === "awards" ? "Ready for the show" : "Ready for night one"}</h2>
      <ul className="[&>li+li]:border-t [&>li+li]:border-border">
        {r.rows.map((x) => {
          const body = (
            <>
              {x.done ? (
                <span className="grid size-6 flex-none place-items-center rounded-full bg-good text-good-foreground">
                  <Check className="size-4" strokeWidth={3} aria-hidden />
                </span>
              ) : (
                <span aria-hidden className="size-6 flex-none rounded-full border-2 border-edge" />
              )}
              <span className="min-w-0 flex-1">
                <b className="type-row block">{x.title}</b>
                <small className="type-small block text-muted-foreground">{x.line}</small>
                <span className="sr-only">{x.done ? "Done" : "Still to do"}</span>
              </span>
              {x.key === "couch" && others.length > 0 && (
                <span className="flex flex-none pl-1.5">
                  {[{ userId: me.id, name: me.name }, ...others].slice(0, 4).map((p) => (
                    <span key={p.userId} className="-ml-1.5 rounded-[3px] shadow-[0_0_0_2px_var(--card)]">
                      <Avatar id={p.userId} name={p.name} size={28} />
                    </span>
                  ))}
                </span>
              )}
              {x.does && <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />}
            </>
          );
          return (
            <li key={x.key} data-ready-row={x.key} data-done={x.done || undefined}>
              {x.does ? (
                <button type="button" onClick={() => does(x.does!)} className="nd-press flex min-h-[60px] w-full items-center gap-3 py-2 text-left">
                  {body}
                </button>
              ) : (
                <div className="flex min-h-[60px] items-center gap-3 py-2">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
      {r.next && (
        <Btn tone="must" wide className="mt-2" data-ready-next onClick={() => does(r.next!.does)}>
          {r.next.label}
        </Btn>
      )}
      {r.quiet && (
        <Btn data-ready-quiet={r.quiet} action={() => justWatching(r.quiet === "watch")} className="mx-auto -mb-1.5 mt-1 h-11 !bg-transparent !text-muted-foreground !outline-0">
          {r.quiet === "watch" ? "Just watching" : "Play along after all"}
        </Btn>
      )}
      {couchId && <JoinGameSheet door={couchId} game={toJoin} onOpenChange={(o) => !o && setToJoin(null)} />}
    </section>
  );
}
