"use client";

// How you did, in a lobby (docs/PLAN-lobbies.md): your points and your place, what each of yours got and what for, everybody else at the table, and how that is against whoever's played it. All of it's known the
// moment you've finished, but where our results can't answer a question: then what happened is asked first, of the one person here who's just watched it.
import { epName } from "@/lib/game/show-words";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Play, X } from "lucide-react";
import { lobbyPaths, seasonLine } from "@/lib/lobbies";
import { step } from "@/lib/step";
import type { LobbyRead } from "@/lib/server/show-lobbies";
import { Face } from "@/play/pet";
import { goTo } from "../nav";
import { FitLine } from "../ui/fit-line";
import { toast } from "../ui/toast";
import { NewPasswordField, useNewPassword } from "../welcome/password-field";
import { UsernameField, useUsername } from "../welcome/username-field";
import { drawn } from "./door";
import { Held, LobbyTop, MyFace, Quiet, Yellow, type LobbyMe } from "./parts";
import { Foot, Question, Shot } from "./pick";
import { keepScore, useAct, type No } from "./read";
import { useEpisodeSaid } from "./when";

type Went = NonNullable<LobbyRead["results"]>;
const NOT_SURE = { key: "unsure", label: "Not sure" };
const said = (n: number) => String(Math.round(n * 100) / 100);
const placed = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;

/** What nobody's results say yet: a tap each, or Not sure. */
export function WhatHappened({ l, me, up, onDone }: { l: LobbyRead; me: LobbyMe; up: string; onDone: () => void }) {
  const act = useAct(l.id);
  const asks = l.results?.say ?? [];
  const [says, setSays] = useState<Record<string, string>>(() => Object.fromEntries(asks.flatMap((q) => (q.said ? [[q.id, q.said]] : []))));
  const [going, setGoing] = useState(false);
  const left = asks.filter((q) => !says[q.id]).length;
  const go = async () => {
    if (going || left) return;
    setGoing(true);
    try {
      await act({ do: "say", says });
      onDone();
    } catch (e) {
      setGoing(false);
      toast((e as Error).message, { quiet: true });
    }
  };
  return (
    <main data-what-happened={asks.length} className="relative flex min-h-[100svh] flex-col">
      <LobbyTop up={up} me={me} />
      <h1 className="type-title px-4 !leading-[.9]" style={{ fontSize: 44 }}>
        What happened?
      </h1>
      <p className="mt-1.5 px-4 text-body font-semibold leading-snug">You’ve just seen it. Tap what happened, and your points are in.</p>
      <ol className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-5">
        {asks.map((q) => (
          <Question key={q.id} q={q} said={says[q.id] ?? null} onSay={(key) => setSays((x) => ({ ...x, [q.id]: key }))} more={NOT_SURE} />
        ))}
      </ol>
      <Foot>
        <Yellow data-next="said" off={left > 0} busy={going} onClick={go}>
          {left ? `${left} to go` : "See how I did"}
        </Yellow>
      </Foot>
    </main>
  );
}

/** Each of yours, a picture of them with what they made and what for. */
function Three({ l, r }: { l: LobbyRead; r: Went }) {
  return (
    <ul className="mt-5 grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.max(1, r.yours.length)}, minmax(0, 1fr))` }}>
      {r.yours.map((y) => {
        const p = l.people.find((x) => x.id === y.id);
        const why = y.did.map((d) => d.what);
        return (
          <li key={y.id} data-yours={y.points}>
            <span className="relative block">
              <Shot src={p?.photo ?? null} name={p?.name ?? "?"} className="h-[146px] w-full" />
              <i aria-hidden className="absolute inset-0 block rounded-[3px] bg-[linear-gradient(180deg,transparent_45%,rgba(6,8,12,.92))]" />
              <span className="absolute inset-x-2 bottom-1.5 flex items-end justify-between gap-1">
                <b className="min-w-0 flex-1 text-row font-extrabold leading-none">
                  <FitLine sizes={[15, 14, 13, 12, 11]}>{p?.name ?? "?"}</FitLine>
                </b>
                <b className="type-num leading-[.8]" style={{ fontSize: 32 }}>
                  {said(y.points)}
                </b>
              </span>
            </span>
            <span className="mt-1.5 block text-detail font-semibold leading-[1.2] text-foreground/85">{why.length ? `${why.slice(0, 2).join(", ")}${why.length > 2 ? `, and ${why.length - 2} more` : ""}` : "Nothing that scores"}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** Who you said, and who it was. */
function Gone({ l, r }: { l: LobbyRead; r: Went }) {
  const name = (id: string) => l.people.find((p) => p.id === id)?.name ?? "Somebody";
  const mine = l.you.picks?.people?.[0] ?? null;
  const right = !!mine && r.out.includes(mine);
  const shown = [...new Set([...(mine ? [mine] : []), ...r.out])].slice(0, 3);
  return (
    <>
      <ul className="mt-5 flex gap-2">
        {shown.map((id) => (
          <li key={id} className="w-[31.5%]">
            <Shot src={l.people.find((p) => p.id === id)?.photo ?? null} name={name(id)} className="h-[146px] w-full" />
            <b className="mt-1.5 block text-row font-extrabold leading-tight">{name(id)}</b>
            <span className="block text-detail font-semibold leading-tight text-foreground/85">{[id === mine ? "You said" : null, r.out.includes(id) ? "Went home" : "Still in"].filter(Boolean).join(". ")}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-body font-bold">{!r.out.length ? "Nobody went home." : right ? "You called it." : !mine ? `${r.out.map(name).join(" and ")} went home.` : "Not this time."}</p>
    </>
  );
}

/** Each question: what you said, whether it was, and what it paid. One only you've answered counts for you for now, and says so. */
function Answers({ l, r }: { l: LobbyRead; r: Went }) {
  return (
    <ul className="mt-4 divide-y divide-border">
      {l.asks.map((q) => {
        const mine = l.you.picks?.answers?.[q.id] ?? null;
        const label = (key: string) => q.choices.find((c) => c.key === key)?.label ?? "Nobody";
        const right = r.right[q.id];
        const won = !!mine && !!right?.includes(mine);
        const paid = r.yours.find((y) => y.id === q.id)?.points ?? 0;
        return (
          <li key={q.id} data-answer={right ? (won ? "right" : "wrong") : "open"} className="flex items-center gap-3 py-2.5">
            <span className={`grid size-7 flex-none place-items-center rounded-full ${right && won ? "bg-good text-good-foreground" : "bg-foreground/15"}`}>
              {right && (won ? <Check className="size-4" strokeWidth={3} aria-label="Right" /> : <X className="size-4" strokeWidth={3} aria-label="Not it" />)}
            </span>
            <span className="min-w-0 flex-1">
              <b className="block text-body font-bold leading-tight">{q.question}</b>
              <span className="mt-0.5 block text-body-small font-semibold leading-tight text-foreground/85">
                {`You said ${mine ? label(mine) : "nothing"}`}
                {right && !won ? `. It was ${right.length ? right.map(label).join(" and ") : "nobody"}` : ""}
                {!right ? ". Not known yet" : r.by[q.id] === "you" ? ", for now" : ""}
              </span>
            </span>
            {right && (
              <b className="type-num flex-none leading-none" style={{ fontSize: 24 }}>
                {said(paid)}
              </b>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function HowYouDid({ l, me, up, next, onKeep, onSayAgain }: { l: LobbyRead; me: LobbyMe; up: string; /** The season's next one there's something to play on. */ next: number | null; onKeep: () => void; onSayAgain: (() => void) | null }) {
  const router = useRouter();
  const r = l.results!;
  const points = said(r.points);
  const table = l.who.filter((w) => w.points != null);
  const episodeSaid = useEpisodeSaid();
  const level = table.every((w) => !w.points);
  const forNow = Object.values(r.by).includes("you");
  // (A private one's counted by the phone that runs it.)
  useEffect(() => {
    if (!l.private) step("lobby.finish", l.season.id);
    else if (l.private.host) step("private.finish", l.season.id);
  }, [l.private, l.season.id]);
  const goOn = () => {
    step(next ? "lobby.next" : "lobby.more", l.season.id);
    onOn();
  };
  const onOn = () => goTo(router, next ? lobbyPaths.show(l.season.id, { episode: next }) : up);
  const onward = next ? `On to ${epName(l.season.words, next)}` : "More to play";
  return (
    <main data-went={r.place ?? ""} className="relative flex min-h-[100svh] flex-col">
      <i aria-hidden className="absolute inset-x-0 top-0 block h-[300px] bg-[radial-gradient(130%_100%_at_20%_0%,#23365f,transparent_72%)]" />
      <LobbyTop up={up} me={me} />
      <div className="relative px-4">
        <p className="text-body font-bold">{`${seasonLine(l.season)}, ${episodeSaid(l.season.words.episode, l.episode)}`}</p>
        <div className="mt-2 flex items-end justify-between gap-3">
          <h1 className="flex items-end gap-2.5">
            <span className="type-score !leading-[.76]" style={{ fontSize: points.length > 4 ? 60 : points.length > 3 ? 74 : points.length > 2 ? 90 : 112 }}>
              {points}
            </span>
            <span className="type-title pb-0.5 !leading-none" style={{ fontSize: 26 }}>
              {r.points === 1 ? "point" : "points"}
            </span>
          </h1>
          {/* (Nobody with a point is nobody first: "1st of 5" beside a nought read as a joke at their expense.) */}
          {r.place != null && r.of > 1 && !level && (
            <span className="text-right">
              <b className="type-title block !leading-[.85]" style={{ fontSize: 46 }}>
                {placed(r.place)}
              </b>
              <b className="mt-1.5 block text-body font-bold leading-none">{`of ${r.of}`}</b>
            </span>
          )}
        </div>
        {l.kind === "few" ? <Three l={l} r={r} /> : l.kind === "pot" ? <Gone l={l} r={r} /> : <Answers l={l} r={r} />}
        {table.length > 1 && (
          <ul aria-label="Everybody at the table" className={`mt-4 grid gap-x-1.5 gap-y-3 ${l.private ? "grid-cols-5" : "grid-cols-8 max-[359px]:grid-cols-6"}`}>
            {table.map((w, i) => {
              const f = w.bot ? drawn(w, i) : w;
              return (
                <li key={w.seat} data-at={w.place} className="grid justify-items-center gap-1.5">
                  <span className={`block rounded-[3px] ${w.you ? "outline-[3px] outline-offset-2 outline-foreground" : ""}`}>{w.you ? <MyFace me={me} size={38} /> : <Face face={f.face} colour={f.colour} size={38} />}</span>
                  <b className={`type-num mt-0.5 leading-none ${w.you ? "" : "text-foreground/85"}`} style={{ fontSize: 18 }}>
                    {said(w.points!)}
                  </b>
                  {l.private && <span className="text-detail font-semibold leading-none">{w.you ? "You" : w.name}</span>}
                </li>
              );
            })}
          </ul>
        )}
        {r.better != null && r.better >= 10 && <p data-better={r.better} className="mt-3 text-body font-bold">{`Better than ${Math.floor(r.better / 10)} in 10 who’ve played it.`}</p>}
        {(forNow || r.toCome > 0) && (
          <p className="mt-2 text-body-small font-semibold leading-snug text-foreground/85">
            {[forNow ? "Some of that’s for now, by what you said." : null, r.toCome > 0 ? `${r.toCome} still to finish.` : null].filter(Boolean).join(" ")}
            {onSayAgain && forNow && (
              <button type="button" data-say-again onClick={onSayAgain} className="relative ml-1.5 font-bold text-foreground underline underline-offset-[3px] after:absolute after:-inset-3">
                Change it
              </button>
            )}
          </p>
        )}
      </div>
      <span className="mt-auto block h-2.5 flex-none" />
      <Held>
        {l.you.guest ? (
          <Yellow data-next="keep" line="A username and a password. Free" onClick={onKeep}>
            Keep my score
          </Yellow>
        ) : (
          <Yellow data-next="on" onClick={goOn}>
            {onward}
          </Yellow>
        )}
      </Held>
      <div className="relative order-2 -mt-2 px-4 pb-[calc(16px+env(safe-area-inset-bottom,0px))]">
        {l.you.guest && (
          <Quiet data-next="on" icon={Play} onClick={goOn}>
            {onward}
          </Quiet>
        )}
      </div>
    </main>
  );
}

/** The account they've been playing on, made theirs: nothing moves, and nothing's typed twice. */
export function KeepScore({ l, me, onBack, onKept }: { l: LobbyRead; me: LobbyMe; onBack: () => void; onKept: () => void }) {
  const [name, setName] = useState("");
  const [no, setNo] = useState<No | null>(null);
  const [pressed, setPressed] = useState(false);
  const [going, setGoing] = useState(false);
  useEffect(() => step("account.see", l.season.id), [l.season.id]);
  const check = useUsername(name);
  const pass = useNewPassword("keep-pass");
  const go = async () => {
    setPressed(true);
    if (going) return;
    if (name.length < 3) return void document.getElementById("you-name")?.focus();
    if (pass.stop()) return;
    setGoing(true);
    try {
      await keepScore(name, pass.value);
      step("lobby.keep", l.season.id);
      step("account.password", l.season.id);
      toast("Kept. It’s yours on any phone now");
      onKept();
    } catch (e) {
      const x = e as No;
      setGoing(false);
      setNo(x);
      if (!x.field) toast(x.message, { quiet: true });
    }
  };
  return (
    <main data-keep className="relative flex min-h-[100svh] flex-col">
      <i aria-hidden className="absolute inset-x-0 top-0 block h-[300px] bg-[radial-gradient(130%_100%_at_20%_0%,#23365f,transparent_72%)]" />
      <LobbyTop up="" me={me} onBack={onBack} />
      <form
        className="relative flex flex-1 flex-col px-4"
        onSubmit={(e) => {
          e.preventDefault();
          void go();
        }}
      >
        <h1 className="type-title !leading-[.9]" style={{ fontSize: 44 }}>
          Keep my score
        </h1>
        <p className="mt-2 text-body font-semibold leading-snug">{l.results ? `Your ${said(l.results.points)} ${l.results.points === 1 ? "point" : "points"}, and every one after, on any phone.` : "Every point you make, on any phone."}</p>
        <div className="mt-6">
          <UsernameField value={name} onValue={(v) => (setName(v), setNo(null))} check={check} no={no?.field === "username" ? no.message : null} pressed={pressed} />
        </div>
        <div className="mt-4">
          <NewPasswordField of={pass} label="Make up a password" busy={going} says={no?.field === "password" ? no.message : undefined} />
        </div>
        <div className="mt-auto pb-[calc(16px+env(safe-area-inset-bottom,0px))] pt-6">
          <Yellow data-next="kept" busy={going} submit>
            Keep it
          </Yellow>
          <p className="mt-3 text-center text-body-small font-semibold text-foreground/85">Free. No email needed.</p>
        </div>
      </form>
    </main>
  );
}
