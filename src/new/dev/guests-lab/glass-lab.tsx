"use client";

// The guests lab's frames of a show's night (glass-night.tsx; docs/PLAN-guests.md, "A show's night"). &n: how many; &play=1: the film; &k: which
// season (glass-seasons.js wrote it). Local development only.
//   before        g-picks g-picks-done [&k=survivor-51-12|survivor-51-13|survivor-51-3|traitors-au-6|challenge-42-9|below-deck-13-7] g-bare
//   a night       g-start g-mid g-open g-else g-said g-safe g-vote g-out g-end g-morning · g-reel (the whole night, sped up)
//   a finale      g-finale g-again
//   alone         g-alone g-alone-open g-alone-end
//   twelve, fifty g-asks g-shout g-crowd g-behind g-ahead g-tomorrow
//   the couch's   g-couch · its lobby g-lobby g-lobby-over · the crown, and who they're rooting for g-crown
import { useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronRight } from "lucide-react";
import { Lobby } from "./lobby";
import { fromSeason } from "./trivia";
import { Crowned, Pet } from "./pet";
import { Bar } from "./room";
import type { Guest, Night } from "./night";
import { noPays, type Tile } from "./glass";
import { Castaway, Options, type NightFile, type Shown } from "./glass-parts";
import { LookOf, Tiles, type Look } from "./night-row";
import { Board, GlassNight, leaning, Score, standings, type NightProps, type Picks, type Said, type Talk } from "./glass-night";
import { Card } from "./people";
import { Yours } from "./show-yours";
import { leaguesOn, scoreItOf } from "./show-yours";
import { RedditWord } from "./show-door";

export const isGlassFrame = (f: string) => /^g-/.test(f);
const ART: Record<string, string> = { survivor: "/test-art/guests/survivor-back.jpg", traitors: "/test-art/guests/traitors-back.jpg", challenge: "/test-art/hub-j/the-challenge.webp", below: "/test-art/guests/below-deck-back.jpg" };
const artOf = (k: string) => ART[k.split("-")[0]] ?? null;
const DEFAULT: Record<string, string> = { "g-finale": "survivor-51-13", "g-again": "survivor-51-13", "g-alone": "traitors-au-6", "g-alone-open": "traitors-au-6", "g-alone-end": "traitors-au-6", "g-bare": "below-deck-13-7" };

const at0 = (a: string) => [{ a, at: 0 }];
const id = (f: NightFile, label: string) => f.tiles.find((t) => t.label === label)!.id;

/** Four on a couch, Survivor 51's Episode 12. Yours for who goes home was Mike, who then won Immunity. */
function four(f: NightFile): Picks {
  const [r, i, v, a] = ["Reward", "Immunity", "Voted out", "Idol"].map((l) => id(f, l));
  return {
    "g:you": { [r]: at0("Eric"), [i]: at0("Mike"), [v]: [{ a: "Mike", at: 0 }, { a: "Thien", at: 60.4 }], [a]: at0("No") },
    "g:sam": { [r]: at0("Jelly"), [i]: at0("Sharonda"), [v]: at0("Eric"), [a]: at0("Yes") },
    "g:priya": { [r]: at0("Thien"), [i]: at0("Mike"), [v]: at0("Devin"), [a]: at0("No") },
    "g:mo": { [r]: at0("Mike"), [i]: at0("Thien"), [v]: at0("Thien"), [a]: at0("Yes") },
  };
}
/** As it went, by r/survivor's own thread: 31:10, 59:35, 86:10. */
const marksOf = (f: NightFile): Said[] => [
  { tile: id(f, "Reward"), at: 31.17, who: ["Jelly"], by: ["g:sam"] },
  { tile: id(f, "Immunity"), at: 59.58, who: ["Mike"], by: ["g:you", "g:priya"] },
  { tile: id(f, "Voted out"), at: 86.17, who: ["Thien"], by: ["g:mo", "g:you"] },
];
const TALK: Talk = [
  [2.2, "Sam", "Snacks are out"],
  [9.5, "Priya", "I’m already emotional and nothing’s happened"],
  [22.1, "Mo", "Whoever wins this, everyone’s mad at them"],
  [31.4, "Sam", "Called it"],
  [31.5, "Priya", "Oh no. Look at Devin"],
  [36.6, "Mo", "That was the wrong two people"],
  [45.1, "Priya", "They’re all coming for Mike"],
  [52.8, "Sam", "My arms hurt watching this"],
  [59.72, "Priya", "MIKE"],
  [59.8, "Mo", "Well now what"],
  [66.3, "Sam", "It’s Eric. It’s always nearly Eric"],
  [74.9, "Priya", "Here we go"],
  [80.7, "Mo", "Devin is burning it all down"],
  [84.2, "Sam", "I can’t look"],
  [86.3, "Mo", "Noooo"],
  [86.38, "Sam", "Not one person fought for that"],
];

export function GlassFrame({ at, film, night, room, k: wanted, look = "c" }: { at: string; film: boolean; night: Night; room: Guest[]; k?: string; look?: Look }) {
  const k = wanted ?? DEFAULT[at] ?? "survivor-51-12";
  const file = useQuery({ queryKey: ["guests-lab-glass", k], queryFn: async () => (await fetch(`/welcome/guests-lab/glass?k=${k}`)).json() as Promise<NightFile>, staleTime: Infinity });
  return file.data ? (
    <div data-show-ready={at}>
      <LookOf.Provider value={look}>
        <Frame at={at} film={film} f={file.data} game={night} room={room} k={k} />
      </LookOf.Provider>
    </div>
  ) : (
    <div className="h-[100svh] bg-[#06080c]" />
  );
}

function Frame({ at, film, f, game, room, k }: { at: string; film: boolean; f: NightFile; game: Night; room: Guest[]; k: string }) {
  const art = artOf(k);
  const s12 = k === "survivor-51-12";
  const small = room.length <= 4;
  const marks = useMemo(() => (s12 ? marksOf(f) : []), [f, s12]);
  const picks = useMemo(() => leaning(f, room, s12 ? (small ? four(f) : { "g:you": four(f)["g:you"], "g:sam": four(f)["g:sam"] }) : {}), [f, room, s12, small]);
  const night = (p: Partial<NightProps> & { at: number }) => (
    <div className="relative h-[100svh]">
      <GlassNight f={f} room={room} marks={marks} picks={picks} talk={TALK} art={art} {...p} />
    </div>
  );
  const t = (label: string) => id(f, label);
  /** Said by a crowd: whoever was quickest. */
  const crowd = (n: number) => marks.map((m) => ({ ...m, by: room.filter((g) => !g.you).slice(1, 1 + n).map((g) => g.id) }));
  switch (at) {
    case "g-picks": return <Before f={f} art={art} k={k} />;
    case "g-picks-done": return <Before f={f} art={art} k={k} done />;
    case "g-bare": return <Before f={{ ...f, tiles: f.bare }} art={art} k={k} />;
    case "g-start": return night({ at: 0.6 });
    case "g-mid": return night({ at: 28.6 });
    case "g-open": return night({ at: 59.55, plate: { is: "open", id: t("Immunity") } });
    case "g-else": return night({ at: 31.1, marks: [], plate: { is: "say", id: t("Reward") } });
    case "g-change": return night({ at: 24, plate: { is: "pick", id: t("Reward") } });
    case "g-said": return night({ at: 59.62, plate: { is: "said", id: t("Immunity") } });
    case "g-safe": return night({ at: 60.2, plate: { is: "pick", id: t("Voted out") } });
    case "g-vote": return night({ at: 83.9 });
    case "g-out": return night({ at: 86.2, plate: { is: "said", id: t("Voted out") } });
    case "g-idol": return night({ at: 83.9, plate: { is: "open", id: t("Idol") } });
    case "g-end": return night({ at: f.minutes, live: "Finished", card: <EndCard f={f} room={room} marks={marks} picks={picks} /> });
    case "g-morning": return night({ at: f.minutes, live: "Finished", card: <Checked f={f} room={room} marks={marks} picks={picks} /> });
    case "g-reel": return night({ at: 0, reel: film ? REEL : undefined });
    case "g-reel-tap": return night({ at: 59.3, marks: marks.map((m) => (m.tile === t("Immunity") ? { ...m, at: 200 } : m)), reel: film ? [[0, 59.3], [60000, 60.3]] : undefined });
    // A finale: a second Immunity, by the same tile.
    case "g-finale": return night({ at: 34, talk: FINALE, marks: finale(f), picks: { ...picks, "g:you": yoursInFinale(f) } });
    case "g-again": return night({ at: 58, talk: FINALE, marks: finale(f), picks: { ...picks, "g:you": yoursInFinale(f) } });
    // Nobody else, and it aired long ago.
    case "g-alone":
    case "g-alone-open":
    case "g-alone-end": {
      const mine: Picks = { [room[0].id]: { [t("Banished")]: at0("Alvin"), [t("Murdered")]: at0("AJ"), [t("Shield")]: at0("Yes") } };
      const own: Said[] = [
        { tile: t("Murdered"), at: 7.2, who: ["Rob"], by: ["g:you"] },
        { tile: t("Shield"), at: 38.4, who: ["Yes"], by: ["g:you"] },
        { tile: t("Banished"), at: 78.1, who: ["Alvin"], by: ["g:you"] },
      ];
      const when = at === "g-alone" ? 52.4 : at === "g-alone-open" ? 78 : f.minutes;
      const me = room.slice(0, 1);
      return night({ title: "The Traitors", room: me, at: when, marks: own, picks: mine, code: null, live: at === "g-alone-end" ? `Episode ${f.ep}, finished` : `Episode ${f.ep}, your own time`, plate: at === "g-alone-open" ? { is: "open", id: t("Banished") } : null, alone: <Board f={f} marks={own} at={when} />, card: at === "g-alone-end" ? <AloneEnd f={f} room={me} marks={own} picks={mine} /> : undefined });
    }
    // A dozen, and fifty.
    case "g-asks": return night({ at: 59.62, marks: marks.slice(0, 1), waiting: { tile: t("Immunity"), who: ["Mike"] }, card: <Waiting f={f} t={f.tiles.find((x) => x.id === t("Immunity"))!} who={["Mike"]} need={1} /> });
    case "g-crowd": return night({ at: 59.62, marks: crowd(5), plate: { is: "said", id: t("Immunity") } });
    case "g-crowd-out": return night({ at: 86.25, marks: crowd(5), plate: { is: "said", id: t("Voted out") } });
    case "g-shout": return night({ at: 47.3, marks: crowd(5), waiting: { tile: t("Immunity"), who: ["Devin"] }, card: <Waiting f={f} t={f.tiles.find((x) => x.id === t("Immunity"))!} who={["Devin"]} need={4} /> });
    case "g-noshout": return night({ at: 47.3, marks: crowd(5) });
    case "g-ahead": return night({ at: 59.62, marks: crowd(2), plate: { is: "said", id: t("Immunity") } });
    case "g-behind": return night({ at: 58.95, behind: 40, marks: crowd(2) });
    case "g-tomorrow": return night({ at: 59.55, live: "Thursday", marks: marks.map((m) => ({ ...m, by: m.by.filter((b) => b !== "g:you") })), plate: { is: "open", id: t("Immunity") }, card: null });
    // The show's lobby: a bit of both, the season's own counts and its bank.
    case "g-lobby":
    case "g-lobby-over": return <Lobby night={game} room={room} show n={room.length} film={film} quiz={fromSeason(f)} quizAt={at === "g-lobby" ? 3 : 4} quizOver={at === "g-lobby-over"} rootFace={{ name: "Sharonda", photo: f.cast.find((c) => c.s === "Sharonda")?.p ?? null }} />;
    case "g-crown": return <Crowned.Provider value={new Set(["g:priya"])}>{night({ at: 63, side: (g) => <Rooted f={f} s={ROOTS[room.indexOf(g) % ROOTS.length]} /> })}</Crowned.Provider>;
    case "g-couch": return <CouchNight f={f} room={room} art={art} picks={picks} marks={marks} />;
    case "g-couch-ask": return <CouchNight f={f} room={room} art={art} picks={picks} marks={marks} at={28.6} />;
    case "g-couch-open": return <CouchNight f={f} room={room} art={art} picks={picks} marks={marks} at={59.55} plate={{ is: "open", id: t("Immunity") }} />;
    case "g-couch-said": return <CouchNight f={f} room={room} art={art} picks={picks} marks={marks} at={86.2} plate={{ is: "said", id: t("Voted out") }} />;
    case "g-couch-out": return <CouchNight f={f} room={room} art={art} picks={picks} marks={marks} at={88.4} />;
    case "g-couch-reel": return <CouchNight f={f} room={room} art={art} picks={picks} marks={marks} at={26} reel={film ? COUCH_REEL : undefined} />;
    default: return null;
  }
}

const ROOTS = ["Sharonda", "Mike", null, "Thien", "Mike", "Eric"];
/** Whoever they're rooting for, by their name. */
const Rooted = ({ f, s }: { f: NightFile; s: string | null }) => (s ? <Castaway f={f} s={s} size={16} /> : null);

/** The film's own clock: the quiet stretches race, and each thing that happens has its few seconds. */
const REEL: [number, number][] = [[0, 0], [900, 0.2], [5200, 30.9], [6400, 31.2], [9900, 31.6], [14000, 59.3], [15200, 59.6], [18900, 60.2], [22600, 85.8], [23800, 86.2], [28200, 86.8], [30600, 90], [33000, 90]];

/** The same on a couch, shorter: a few minutes going, somebody else's Reward, your Immunity, and the vote. */
const COUCH_REEL: [number, number][] = [[0, 26], [3200, 31], [3700, 31.18], [7200, 31.5], [10400, 59.4], [11200, 59.6], [14800, 60.1], [18400, 85.9], [19400, 86.2], [24200, 86.7], [26000, 86.9]];

const finale = (f: NightFile): Said[] => [
  { tile: id(f, "Immunity"), at: 27, who: ["Sharonda"], by: ["g:priya"] },
  { tile: id(f, "Voted out"), at: 51.7, who: ["Mike"], by: ["g:mo"] },
  { tile: id(f, "Immunity"), nth: 1, at: 66, who: ["Eric"], by: ["g:sam"] },
];
const yoursInFinale = (f: NightFile) => ({ [id(f, "Immunity")]: at0("Sharonda"), [`${id(f, "Immunity")}#1`]: [{ a: "Eric", at: 28.1 }], [id(f, "Voted out")]: at0("Mike"), [id(f, "Fire-making")]: at0("Jelly"), [id(f, "Winner")]: at0("Sharonda"), [id(f, "Idol")]: at0("No") });
const FINALE: Talk = [[1.2, "Sam", "Three hours. I’ve made a schedule"], [12.6, "Mo", "There are only five of them left"], [27.1, "Priya", "Of course"], [30.4, "Mo", "Mike needs a miracle"], [52.1, "Sam", "Bye Mike"], [56.2, "Priya", "Wait, there’s another Immunity?"]];

// ---- before it starts ----

/** Your picks, one screen: the same row that'll be there all night, and faces for whichever is next. */
function Before({ f, art, k, done = false }: { f: NightFile; art: string | null; k: string; done?: boolean }) {
  const [mine, setMine] = useState<Record<string, string>>(() => (done && k === "survivor-51-12" ? { [id(f, "Reward")]: "Eric", [id(f, "Immunity")]: "Mike", [id(f, "Voted out")]: "Mike", [id(f, "Idol")]: "No" } : {}));
  const next = f.tiles.find((t) => !mine[t.id]) ?? null;
  const [at, setAt] = useState<string | null>(null);
  const t: Tile | null = f.tiles.find((x) => x.id === at) ?? next;
  const all = f.tiles.length > 0 && !next;
  const [short] = useState(() => typeof window !== "undefined" && window.innerHeight < 740);
  const shown: Shown[] = f.tiles.map((x) => ({ t: x, pick: mine[x.id] ?? null, now: x.how === "yesNo" && mine[x.id] === "No" ? noPays(x) : x.size, said: null }));
  const n = f.tiles.length;
  return (
    <main data-before={Object.keys(mine).length} className="dark relative isolate flex h-[100svh] min-h-[600px] flex-col overflow-hidden bg-[#06080c] pb-[calc(14px+env(safe-area-inset-bottom,0px))] text-foreground">
      {/* eslint-disable-next-line @next/next/no-img-element -- the lab's local pictures */}
      {art && <img src={art} alt="" className="absolute inset-x-0 top-0 -z-10 h-[300px] w-full object-cover object-[52%_12%]" />}
      <span aria-hidden className="absolute inset-0 -z-10 block bg-[linear-gradient(180deg,rgba(6,8,12,.55),rgba(6,8,12,.72)_130px,#06080c_290px)]" />
      <header className="flex-none px-4 pb-3 pt-4">
        <p className="text-body font-semibold text-white/90">{`${f.show.split(":")[0]}, Episode ${f.ep}, on at 8`}</p>
        <h1 className={`type-title mt-1.5 leading-none ${short ? "gl-34" : "gl-44"}`}>{all ? "You’re set" : n ? "Your guesses" : "Nothing to guess"}</h1>
      </header>
      {n > 0 && <Tiles f={f} tiles={shown} open={t?.id ?? null} live={false} onOpen={(x) => setAt(x.id)} />}
      <div className={`min-h-0 px-3 pt-4 ${all ? "flex-none" : "flex-1"}`}>
        {t ? (
          <div key={t.id} className="gl-slide">
            <div className="mb-3 flex items-baseline justify-between gap-3 px-1">
              <b className="gl-20 font-bold leading-tight">{t.ask}</b>
              <span className="flex-none text-body-small font-semibold text-muted-foreground">
                {t.how === "yesNo" ? <>Yes <b className="type-num text-num text-foreground">{t.size}</b>, No <b className="type-num text-num text-foreground">{noPays(t)}</b></> : <><b className="type-num text-num text-foreground">{t.size}</b> points</>}
              </span>
            </div>
            <Options f={f} t={t} on={mine[t.id] ? [mine[t.id]] : []} big onPick={(a) => (setMine((m) => ({ ...m, [t.id]: a })), setAt(null))} room={short ? 340 : 420} />
          </div>
        ) : all ? (
          <p className="gl-20 text-balance px-1 pt-2 font-bold leading-snug">See it happen? Tap it. The sooner you do, the more it pays.</p>
        ) : (
          <p className="px-1 text-body font-semibold text-muted-foreground">Nothing in this show’s rulebook can be guessed ahead.</p>
        )}
      </div>
      {all && (
        <div className="flex-none px-3 pt-5">
          <Bar title="Done" line="It starts at 8" data="in" end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} />
        </div>
      )}
    </main>
  );
}

// ---- cards over the talk ----

/** It's over: what it came to for everybody. */
function EndCard({ f, room, marks, picks }: { f: NightFile; room: Guest[]; marks: Said[]; picks: Picks }) {
  const rows = standings(f, room, marks, picks, f.minutes);
  return (
    <Card data="end">
      <b className="type-head block">{rows[0].g.you ? "You won the night" : `${rows[0].g.name} won the night`}</b>
      <Rows rows={rows} />
    </Card>
  );
}
const Rows = ({ rows }: { rows: ReturnType<typeof standings> }) => (
  <ol className="-mx-1 mt-2">
    {rows.slice(0, 5).map((r) => (
      <li key={r.g.id} className={`flex h-11 items-center gap-2.5 px-2 ${r.g.you ? "chosen" : ""}`}>
        <span className="type-num w-5 flex-none text-num-row text-muted-foreground">{r.place}</span>
        <Pet id={r.g.id} size={26} />
        <b className="min-w-0 flex-1 truncate text-row font-bold">{r.g.you ? "You" : r.g.name}</b>
        <b className="type-num gl-22 flex-none leading-none">{r.points}</b>
      </li>
    ))}
  </ol>
);
/** The morning after: one thing was said wrong, and it's right now. */
function Checked({ f, room, marks, picks }: { f: NightFile; room: Guest[]; marks: Said[]; picks: Picks }) {
  const rows = standings(f, room, marks, picks, f.minutes);
  return (
    <Card data="checked">
      <span className="flex items-center gap-3">
        <Castaway f={f} s="Jelly" size={46} />
        <span className="min-w-0 flex-1">
          <b className="type-head block">Jelly won Reward, not Thien</b>
          <span className="mt-0.5 block text-body-small text-muted-foreground">Checked this morning. Sam has the points now, and you still won</span>
        </span>
      </span>
      <Rows rows={rows} />
    </Card>
  );
}
function AloneEnd({ f, room, marks, picks }: { f: NightFile; room: Guest[]; marks: Said[]; picks: Picks }) {
  const me = standings(f, room, marks, picks, f.minutes)[0];
  return (
    <Card data="alone-end">
      <b className="type-head block">{me.points} points tonight</b>
      <span className="mt-1.5 flex items-center gap-2 text-body-small text-muted-foreground">
        <Check className="size-5 flex-none text-good" strokeWidth={3} aria-hidden />
        Checked. It all went the way you said
      </span>
      <div className="-mb-1 mt-3">
        <Bar title={`Episode ${f.ep + 1}`} line="Make your guesses" data="next" end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} />
      </div>
    </Card>
  );
}
/** Said, and nobody's agreed: only on the phone that said it. */
function Waiting({ f, t, who, need }: { f: NightFile; t: Tile; who: string[]; need: number }) {
  return (
    <Card data="waiting" up>
      <span className="flex items-center gap-3">
        <Castaway f={f} s={who[0]} size={46} />
        <span className="min-w-0 flex-1">
          <b className="type-head block">{`You said ${who[0]} ${t.did}`}</b>
          <span className="mt-0.5 block text-body-small text-muted-foreground">{need === 1 ? "It counts once one more of you says so" : `It counts once ${need} more of you say so`}. Nobody’s told till then</span>
        </span>
      </span>
    </Card>
  );
}

// ---- the couch's own ----

/** The couch's watch along (the watch-along-build branch's own order): your leagues, the row where the cast's strip is, the talk with Reddit folded in it. */
function CouchNight({ f, room, art, picks, marks, at = 66.9, plate, reel }: { f: NightFile; room: Guest[]; art: string | null; picks: Picks; marks: Said[]; at?: number; plate?: NightProps["plate"]; reel?: NightProps["reel"] }): ReactNode {
  const talk: Talk = [[21.4, 6, "Not the balance beam again"], [22.1, "Mo", "Whoever wins this, everyone’s mad at them"], [25.2, 18, "I would have fallen off already"], [31.4, "Sam", "Called it"], [31.5, "Priya", "Oh no. Look at Devin"], [40, 77, "Nobody’s eating that rice"], [45.1, "Priya", "They’re all coming for Mike"], [52.8, "Sam", "My arms hurt watching this"], [58, 41, "Mike or Thien An, immunity or bust!"], [59.72, "Priya", "MIKE"], [59.8, "Mo", "Well now what"], [62, 214, "He needs 2 more to tie the record"], [66.3, "Sam", "It’s Eric. It’s always nearly Eric"], [66.8, 12, "Mike getting voted out next week"], [80.7, "Mo", "Devin is burning it all down"], [84.2, "Sam", "I can’t look"], [86.3, "Mo", "Noooo"], [86.38, "Sam", "Not one person fought for that"]];
  const leagues = useMemo(() => {
    const [x, y, z] = [leaguesOn(f, false, false), leaguesOn(f, true, false), leaguesOn(f, true, true)];
    return [x, [y[0], x[1]], [y[0], z[1]]];
  }, [f]);
  const sc = useMemo(() => scoreItOf(f), [f]);
  return (
    <div className="relative h-[100svh]">
      <GlassNight f={f} room={room} at={at} marks={marks} picks={picks} talk={talk} art={art} code={null} couch plate={plate} reel={reel} reddit={<RedditWord amount="a few" />}
        yours={({ me, lead, at: when }) => <Yours games={leagues[when >= 86.17 ? 2 : when >= 59.58 ? 1 : 0]} sc={sc} ep={f.ep} score={<Score me={me} lead={lead} n={room.length} />} points={me.points} place={me.place} n={room.length} start="lab-lineup" room="Guesses" />} />
    </div>
  );
}
