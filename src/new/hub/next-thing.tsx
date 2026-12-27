"use client";

// The one next thing on a hub that's still filling up (src/lib/hub/next-thing.ts says which): what to watch, who with, a first
// game, the next show. Gone as soon as it's done; somebody who watches alone can say so and isn't asked again on that phone.
import { dayOnly, dayPoint } from "@/lib/game/day-only";
import { useSyncExternalStore } from "react";
import { Plus } from "lucide-react";
import { nextThing } from "@/lib/hub/next-thing";
import { sendInvite } from "../couch/couch-sheets";
import { openStartGame } from "../couch/start-game";
import { plainName } from "../couch/where";
import { couches, setCouch, useAfterCouch, useInviteCode, type Couch, type Home, type HomeShow } from "../data";
import { paths } from "../routes";
import { Avatar } from "../ui/bars";
import { Btn, BtnLink } from "../ui/parts";
import { openWatching } from "../watching/sheets";
import { seasonTail } from "@/lib/game/season-name.js";

const KEY = "gys.nextThing.away";
const listeners = new Set<() => void>();
const NONE: ReadonlySet<string> = new Set();
let kept: { raw: string; set: ReadonlySet<string> } = { raw: "", set: NONE };
function readAway(): ReadonlySet<string> {
  let raw = "";
  try {
    raw = localStorage.getItem(KEY) ?? "";
  } catch {
    // Nothing kept: it's asked again.
  }
  if (raw !== kept.raw) kept = { raw, set: new Set(raw.split(",").filter(Boolean)) };
  return kept.set;
}
/** Asked and answered: not again on this phone (first run's "Just me for now" answers "people"). */
export function putAway(kind: string) {
  try {
    localStorage.setItem(KEY, [...new Set([...readAway(), kind])].join(","));
  } catch {
    // As above.
  }
  listeners.forEach((l) => l());
}
const useAway = () =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => void listeners.delete(l)),
    readAway,
    () => NONE
  );

/** "Survivor 51", "The Traitors 5"; a sport's season by its name alone. */
const labelOf = (s: HomeShow) => `${plainName(s.show.name)}${s.show.kind !== "sport" ? seasonTail(s) : ""}`;
/** "Riley", "Riley and Sam", "Riley and 3 others". */
const withWho = (names: string[]) => (names.length < 3 ? names.join(" and ") : `${names[0]} and ${names.length - 1} others`);
/** "Episode 9 is on Wednesday". */
function whenOf(s: HomeShow | undefined): string {
  const at = s?.upNext?.airAt ? new Date(s.upNext.airAt) : null;
  if (!at || !s?.upNext || +at < Date.now()) return "Guess who goes home, draft a team, and more. It can start with the next episode.";
  const by = new Date(dayPoint(+at));
  const day = by.toDateString() === new Date().toDateString() ? (dayOnly(+at) ? "today" : "tonight") : `on ${by.toLocaleDateString("en-US", +at - Date.now() < 6 * 86_400_000 ? { weekday: "long" } : { month: "long", day: "numeric" })}`;
  return `Guess who goes home, draft a team, and more. Episode ${s.upNext.number} is ${day}.`;
}

export function NextUp({ home, couch, className = "mx-4 mt-3", quiet }: { home: Home; couch: Couch | null; className?: string; /** Under a page whose yellow is what's due: this never is. */ quiet?: boolean }) {
  const tone = quiet ? "ink" : "must";
  const away = useAway();
  const after = useAfterCouch();
  const others = (couch?.members ?? []).filter((m) => m.userId !== home.user.id);
  const n = nextThing({
    shows: home.shows.map((s) => ({
      seasonId: s.seasonId,
      label: labelOf(s),
      following: s.following,
      kind: s.show.kind ?? "",
      status: s.status,
      ready: s.ready !== false,
      binge: s.release === "binge",
      playable: s.show.kind !== "sport",
      airs: s.upNext?.airAt ? Date.parse(s.upNext.airAt) : null,
      played: s.games.some((g) => !!g.yourRole && !g.archived),
    })),
    couch: couch ? { others: others.map((m) => m.name), gamesOn: couch.games.filter((g) => !g.archived).map((g) => g.seasonId) } : null,
    due: home.moves.length > 0 || home.shows.some((s) => s.results?.reveal || s.results?.final),
    away,
  });
  const code = useInviteCode(couch?.id ?? null, n?.kind === "people").data?.code;
  if (!n) return null;
  const yours = `${home.user.name}’s couch`;

  const words = {
    show: () => ({ title: "What do you watch?", line: "Pick your shows and teams, and they’ll be here.", go: <BtnLink href={paths.start(1)} tone={tone} wide className="h-14 text-body" data-next-go>Pick them</BtnLink>, no: null as string | null }),
    over: () => ({ title: `${(n as { label: string }).label} is over`, line: "What are you watching next?", go: <Btn tone={tone} wide className="h-14 text-body" data-next-go onClick={() => openWatching({ kind: "add" })}>Pick a show</Btn>, no: "Not now" }),
    people: () => ({
      title: (n as { label: string | null }).label ? `Who watches ${(n as { label: string }).label} with you?` : "Who do you watch with?",
      line: "Send them a link. They’ll be right here.",
      go: (
        <Btn
          tone={tone}
          wide
          className="h-14 text-body"
          data-next-go
          disabled={!!couch && !code}
          action={async () => {
            let [c, name] = [code ?? null, couch?.name ?? yours];
            if (!couch) {
              const made = await couches.start(yours);
              setCouch(made.id);
              [c, name] = [made.code, made.name];
              await after();
            }
            if (c) await sendInvite(c, name);
          }}
        >
          Send them a link
        </Btn>
      ),
      no: "It’s just me",
    }),
    game: () => {
      const g = n as { seasonId: string; label: string; with: string[] };
      return {
        title: g.with.length ? `Play ${g.label} with ${withWho(g.with)}` : `Make a game of ${g.label}`,
        line: whenOf(home.shows.find((s) => s.seasonId === g.seasonId)),
        go: (
          <Btn
            tone={tone}
            wide
            className="h-14 text-body"
            data-next-go
            action={async () => {
              // A game lives on a couch, and somebody watching alone has one of their own from here: nothing to explain.
              let id = couch?.id ?? null;
              if (!id) {
                const made = await couches.start(yours);
                setCouch((id = made.id));
                await after();
              }
              openStartGame({ couchId: id, seasonId: g.seasonId });
            }}
          >
            Pick a game
          </Btn>
        ),
        no: "Not now",
      };
    },
  }[n.kind]();
  return (
    <section data-next-thing={n.kind} className={`rounded-[4px] bg-card p-4 ${className}`}>
      <h2 className="type-section text-balance">{words.title}</h2>
      <p className="mt-1.5 type-sub text-muted-foreground">{words.line}</p>
      {n.kind === "people" && (
        <span aria-hidden className="mt-3.5 flex gap-2">
          <span className="block rounded-[3px] outline-2 outline-offset-2 outline-foreground">
            <Avatar id={home.user.id} name={home.user.name} size={44} />
          </span>
          {[0, 1, 2].map((i) => (
            <span key={i} className="ml-0.5 grid size-11 place-items-center rounded-[3px] bg-secondary text-muted-foreground">
              <Plus className="size-5" />
            </span>
          ))}
        </span>
      )}
      <div className="mt-4">{words.go}</div>
      {words.no && (
        <button type="button" data-next-no onClick={() => putAway(n.kind)} className="nd-press -mb-2 mt-1 min-h-11 w-full text-center type-row text-muted-foreground">
          {words.no}
        </button>
      )}
    </section>
  );
}
