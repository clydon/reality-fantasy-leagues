// A couch's own pictures for its teams (src/new/ui/team-pictures.tsx), on the party's page. In its place there (scripts/play/build.js): the app's own asks a
// route this page may not reach.
//
// Somebody signed in has theirs, asked for by the marks that are on their screen: a team's once, all that are wanted at the same moment in one question, and
// again never while the page is up. They're theirs and only here: never written down on the phone, gone as somebody else signs in, and nothing in this file has
// a way to a room. Nobody signed in, and nothing's asked at all: every mark is its team's letters, which is also what's there till a picture comes.
import { useEffect, useSyncExternalStore, type ComponentProps } from "react";
import { readHere, readPartyPictures, writeHere } from "../../lib/party";
import { logoOn } from "../../lib/team-look/logo-on";
import { useHere } from "../here";

/** Everything that's drawn at once asks at once. */
const TOGETHER_MS = 40;
/** No answer (no signal, the server away): asked again this long after, and a few times at most. */
const AGAIN_MS = 30_000;
const TRIES = 4;

/** What's known, and whose: a team's key to its picture, or null once it's known there's none. */
let known: { me: string; pictures: ReadonlyMap<string, string | null> } | null = null;
const wanted = new Set<string>();
let asking = 0;
let tries = 0;
const heard = new Set<() => void>();
const tell = () => heard.forEach((fn) => fn());
const onKnown = (fn: () => void) => (heard.add(fn), () => void heard.delete(fn));

function want(me: string, key: string) {
  if (known?.me !== me) {
    known = { me, pictures: new Map() };
    wanted.clear();
    tries = 0;
    tell();
  }
  if (known.pictures.has(key) || wanted.has(key)) return;
  wanted.add(key);
  asking ||= window.setTimeout(() => void ask(), tries ? AGAIN_MS : TOGETHER_MS);
}

async function ask() {
  asking = 0;
  const me = readHere();
  const keys = [...wanted];
  wanted.clear();
  if (!me || known?.me !== me.id) return;
  /** By league: "team:football/nfl:4". */
  const leagues = new Map<string, string[]>();
  for (const key of keys) {
    const [, league, team] = key.split(":");
    leagues.set(league, [...(leagues.get(league) ?? []), team]);
  }
  for (const [league, teams] of leagues) {
    const got = await readPartyPictures(me, league, teams);
    // Signed out, or in as somebody else, while it was on its way: it's nobody's here any more.
    if (known?.me !== me.id || readHere()?.id !== me.id) return;
    if (got === "out") return writeHere(null);
    if (!got) {
      if (++tries < TRIES) teams.forEach((t) => want(me.id, `team:${league}:${t}`));
      continue;
    }
    tries = 0;
    // (With each team's logo by itself, "19-on-a71930", where its couch has one.)
    known = { me: me.id, pictures: new Map([...known.pictures, ...teams.map((t): [string, string | null] => [`team:${league}:${t}`, null]), ...Object.entries(got).map(([t, src]): [string, string | null] => [`team:${league}:${t}`, src])]) };
    tell();
  }
}

/** Your couch's picture for a team by its key (team-badge.ts teamKeyOf), or null. */
export function useTeamPicture(key: string | null | undefined): string | null {
  const me = useHere()?.id ?? null;
  useEffect(() => {
    if (me && key) want(me, key);
  }, [me, key]);
  return useSyncExternalStore(onKnown, () => (me && key && known?.me === me ? (known.pictures.get(key) ?? null) : null), () => null);
}
/** The team's logo by itself, for a mark that puts tonight's colour behind it: the one drawn for the colour nearest `on`, or null (src/new/ui/team-pictures.tsx). */
export function useTeamLogo(key: string | null | undefined, on: string): string | null {
  const has = useTeamPicture(key);
  return key && has && known ? logoOn(key, on, [...known.pictures.keys()], (k) => known?.pictures.get(k) ?? null) : null;
}
export const useTeamPictures = (): Record<string, string> => ({});
export const isTeamBadge = (src: string | null | undefined): boolean => (void src, false);
// eslint-disable-next-line @next/next/no-img-element -- never drawn here: nothing is a team's badge
export const TeamPicture = ({ src, alt = "", ...props }: { src: string } & Omit<ComponentProps<"img">, "src">) => <img src={src} alt={alt} {...props} />;
