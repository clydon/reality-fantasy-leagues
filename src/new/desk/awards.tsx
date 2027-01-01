"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, ClipboardPaste, Images, RotateCcw } from "lucide-react";
import { AskAiPasteSheet, type AnswerCheck } from "../backstage/ask-ai";
import { paths } from "../routes";
import { Btn, EmptyState } from "../ui/parts";
import { useAction } from "../ui/busy";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { deskGet, deskSend, useAfterDesk } from "./data";
import { DeskHeader, DeskRow, Facts, Field, IconLead, LowerThird, Section, SwitchRow } from "./parts";

// An award show's Awards (docs/PLAN-award-shows.md, section 3), from the season page's Running it and the Inbox: what one source alone
// says leads, each with Yes and No, since a name waiting is a name missing from everybody's ballot. Then the awards in the night's order,
// each opening its nominees with their pictures: a name put right, one taken off, a picture that's somebody else's taken down. What's put
// right here stands whatever a page or a bot says after. Server: src/lib/server/awards.ts (deskAwards, fixAwards).

interface Nominee {
  key: string;
  name: string;
  for: string;
  who: string;
  by: string[];
  state: "in" | "out" | "ask";
  /** What we found of them, and of the film or show they're up for (null where that's themselves). */
  own: Card | null;
  film: Card | null;
  /** Somebody here said it was somebody else. */
  taken: boolean;
}
interface Card {
  name: string | null;
  year: number | null;
  picture: string | null;
  still: string | null;
  no: number;
}
interface Award {
  key: string;
  name: string;
  kind: string | null;
  state: "in" | "void";
  nominees: Nominee[];
}
interface DeskAwards {
  night: string;
  /** The show's own short name, with its year: what the desk calls it. */
  name: string;
  day: string | null;
  awards: Award[];
  look: { why: string; award: string; nominee?: string }[];
  reads: { source: "page" | "bot" | "paste" | "hand"; awards: number; due: string | null; message: string | null; tried: string; worked: string | null }[];
}
type Fix = Record<string, unknown> & { do: string };

const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;
const dayOf = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
const whenOf = (at: string) => new Date(at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const whole: AnswerCheck = (text) => {
  const ok = text.trim().length > 40 && text.lastIndexOf("}") > text.indexOf("{") && text.includes("{");
  return { ok, line: ok ? "Looks like the whole answer" : "That doesn't look like the whole answer. Copy all of it, from { to }." };
};
/** Why an award isn't on anybody's ballot. */
const WHY: Record<string, string> = { "too-few": "Needs at least two nominees to be on the ballot", "too-many": "Too many nominees: it isn't on the ballot", twice: "Somebody's on it twice: it isn't on the ballot" };
const SAYS: Record<string, string> = { page: "its page", bot: "our bot", paste: "a pasted answer", hand: "an admin" };
/** Every picture the ballot could show, once each, with a nominee who wears it. */
function allPictures(awards: Award[]) {
  const out = new Map<string, { src: string; name: string; award: string; nominee: string }>();
  for (const a of awards)
    for (const n of a.nominees)
      for (const [c, name] of [[n.own, n.name], [n.film, n.for]] as [Card | null, string][])
        for (const src of [c?.picture, c?.still]) if (src && n.state !== "out" && !out.has(src)) out.set(src, { src, name: name || n.name, award: a.key, nominee: n.key });
  return [...out.values()];
}
const inOf = (a: Award) => a.nominees.filter((n) => n.state === "in");

export function AwardsPage({ id }: { id: string }) {
  const path = `/seasons/${id}/awards`;
  const q = useQuery({ queryKey: ["new-design", "desk", path], queryFn: () => deskGet<DeskAwards>(path), staleTime: 15_000, retry: 1 });
  const after = useAfterDesk();
  const [open, setOpen] = useState<{ award: string; nominee?: string | "new" } | null>(null);
  const [pasting, setPasting] = useState(false);
  const [looking, setLooking] = useState(false);
  const back = { label: "Season", href: paths.deskItem("season", id) };
  if (!q.data)
    return (
      <>
        <DeskHeader title="Awards" back={back} name={null} />
        {q.error ? <EmptyState title="Not here" line={(q.error as Error).message} /> : <div aria-busy className="mx-4 mt-6 h-64 animate-pulse rounded-[4px] bg-card" />}
      </>
    );
  const d = q.data;
  const send = async (body: unknown, said: string) => {
    await deskSend(path, body);
    await after();
    toast(said);
  };
  const fix = (f: Fix, said: string) => send({ action: "fix", fix: f }, said);
  const live = d.awards.filter((a) => a.state === "in");
  const off = d.awards.filter((a) => a.state !== "in");
  const asks = live.flatMap((a) => a.nominees.filter((n) => n.state === "ask").map((n) => ({ a, n })));
  const wrong = new Map(d.look.filter((l) => WHY[l.why]).map((l) => [l.award, WHY[l.why]]));
  const due = d.reads.find((r) => r.due)?.due;
  const page = d.reads.find((r) => r.source === "page");
  const pictures = allPictures(live);
  const shown = open && d.awards.find((a) => a.key === open.award);
  return (
    <div className="pb-16" data-desk-awards={d.awards.length}>
      <DeskHeader title="Awards" back={{ label: d.name, href: back.href }} name="Awards" />
      <LowerThird tag={live.length ? plural(live.length, "award") : "No awards"} tone={live.length ? "quiet" : "stopped"} title={d.name} detail={d.day ? dayOf(d.day) : "No date yet"} />
      {live.length ? <Facts>{plural(live.reduce((n, a) => n + inOf(a).length, 0), "nominee")}. What you change here stays, whatever a page or a bot says later.</Facts> : <Facts>{due ? `Nominees are announced ${dayOf(due)}. We look again that day.` : "No nominees yet."}</Facts>}

      {asks.length > 0 && (
        <Section title="Are they nominated?" aside={`${asks.length}`}>
          <p className="mb-1 text-detail leading-snug text-muted-foreground">Only one source has them, so they aren&apos;t on the ballot yet.</p>
          <div className="border-b border-border">
            {asks.map(({ a, n }) => (
              <div key={`${a.key}/${n.key}`} data-ask={n.key} className="border-t border-border py-3 first:border-t-0">
                <b className="block text-row font-semibold leading-snug">{[n.name, n.for].filter(Boolean).join(", ")}</b>
                <small className="mt-0.5 block text-detail leading-snug text-muted-foreground">
                  {a.name} · from {n.by.map((b) => SAYS[b] ?? b).join(" and ")}
                </small>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  <Btn data-ask-yes={n.key} action={() => fix({ do: "nominee", award: a.key, nominee: n.key, state: "in" }, `${n.name} is on the ballot`)}>
                    Yes, add
                  </Btn>
                  <Btn data-ask-no={n.key} action={() => fix({ do: "nominee", award: a.key, nominee: n.key, state: "out" }, `${n.name} is left off`)}>
                    No, leave off
                  </Btn>
                </div>
              </div>
            ))}
          </div>
        </Section>
      )}

      {pictures.length > 0 && (
        <Section title="Before it goes up">
          <div className="border-b border-border">
            <DeskRow data="awards-pictures" onClick={() => setLooking(true)} lead={<IconLead icon={Images} />} title="Look at the pictures" line={`${plural(pictures.length, "picture")}, found by a program. Tap a wrong one to change it`} />
          </div>
        </Section>
      )}

      {live.length > 0 && (
        <Section title="The awards">
          <div className="border-b border-border">
            {live.map((a) => (
              <DeskRow key={a.key} data={`award-${a.key}`} dot={wrong.has(a.key) ? "need" : undefined} onClick={() => setOpen({ award: a.key })} title={a.name} line={wrong.get(a.key) ?? inOf(a).map((n) => n.name).join(", ")} />
            ))}
          </div>
        </Section>
      )}
      {off.length > 0 && (
        <Section title="Left off">
          <div className="border-b border-border">
            {off.map((a) => (
              <DeskRow key={a.key} data={`award-${a.key}`} onClick={() => setOpen({ award: a.key })} title={a.name} line="Not on the ballot" />
            ))}
          </div>
        </Section>
      )}

      <Section title="Getting them">
        <ReadRow line={page ? (page.worked ? `Read ${whenOf(page.worked)}` : `${page.message ?? "Nothing on it yet"}, ${whenOf(page.tried)}`) : "Not read yet"} read={() => send({ action: "page" }, "Read its page again")} />
        <div className="border-b border-t border-border">
          <DeskRow data="awards-paste" onClick={() => setPasting(true)} lead={<IconLead icon={ClipboardPaste} />} title="Ask an AI yourself" line="Paste its answer back. Two sources that agree need no checking" />
        </div>
      </Section>

      <Sheet open={looking && !shown} onOpenChange={setLooking} title="The pictures" subtitle="Tap a wrong one to change it" tall>
        <ul data-all-pictures className="grid grid-cols-3 gap-2">
          {pictures.map((x) => (
            <li key={x.src}>
              <button type="button" onClick={() => setOpen({ award: x.award, nominee: x.nominee })} className="nd-press block w-full text-left">
                <span className="flex h-32 items-center justify-center overflow-hidden rounded-[3px] bg-secondary">
                  {/* eslint-disable-next-line @next/next/no-img-element -- TMDB's and Apple's own addresses, at the size asked for */}
                  <img src={x.src} alt="" referrerPolicy="no-referrer" loading="lazy" className="max-h-full max-w-full" />
                </span>
                <span className="mt-1 line-clamp-2 block min-h-[2.5em] text-detail leading-tight">{x.name}</span>
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
      {shown && <AwardSheet key={shown.key} a={shown} wrong={wrong.get(shown.key)} at={open.nominee} go={(nominee) => setOpen({ award: shown.key, nominee })} onClose={() => setOpen(null)} fix={fix} />}
      <AskAiPasteSheet
        open={pasting}
        onOpenChange={setPasting}
        title={`Who's nominated at ${d.night}`}
        subtitle="Ask an AI · about 2 minutes"
        what="Your AI looks up every award and everybody up for it. Paste its whole answer back here."
        check={whole}
        tag="desk-awards"
        question={{ key: ["new-design", "desk-question", id, "awards"], load: () => deskGet<{ prompt: string | null; task: string }>(`${path}?question=1`) }}
        onUse={async (answer) => {
          await send({ action: "paste", answer }, "Got it");
          setPasting(false);
        }}
      />
    </div>
  );
}

/** Its page on Wikipedia read again now: a row that says it's reading. */
function ReadRow({ line, read }: { line: string; read: () => Promise<void> }) {
  const { state, run } = useAction();
  return (
    <DeskRow
      data="awards-page"
      lead={<IconLead icon={RotateCcw} />}
      title={state === "busy" ? "Reading its page" : "Read its page again"}
      line={line}
      onClick={() => state === "idle" && void run(read, {})}
    />
  );
}

function Picture({ src, box = "h-14 w-10" }: { src: string | null | undefined; box?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- TMDB's and Apple's own addresses, at the size asked for
  return src ? <img src={src} alt="" referrerPolicy="no-referrer" loading="lazy" className={`${box} flex-none rounded-[3px] bg-secondary object-cover`} /> : <span aria-hidden className={`${box} flex-none rounded-[3px] bg-secondary`} />;
}

/** Each picture a nominee's card uses, whole, with Not this one under it: the next one comes in its place, or none, for everybody. */
function Pictures({ a, n, fix }: { a: Award; n: Nominee; fix: (f: Fix, said: string) => Promise<void> }) {
  const at = { award: a.key, nominee: n.key };
  const all = [
    n.own && { of: "own", which: "picture", src: n.own.picture, c: n.own },
    n.own?.still && { of: "own", which: "still", src: n.own.still, c: n.own },
    n.film?.picture && { of: "film", which: "picture", src: n.film.picture, c: n.film },
    n.film?.still && { of: "film", which: "still", src: n.film.still, c: n.film },
  ].filter((x) => !!x && !!x.src) as { of: "own" | "film"; which: "picture" | "still"; src: string; c: Card }[];
  const cards = [n.own && { of: "own", c: n.own }, n.film && { of: "film", c: n.film }].filter((x) => !!x && x.c.no > 0) as { of: "own" | "film"; c: Card }[];
  const found = [n.own, n.film].filter((c): c is Card => !!c?.name).map((c) => [c.name, c.year].filter(Boolean).join(", "));
  return (
    <section data-pictures={all.length} className="mb-6">
      <p className="text-detail leading-snug text-muted-foreground">{found.length ? `We found ${found.join(", and ")}.` : n.taken ? "You said what we found was somebody else, so it's only a name." : "We found nothing for it, so it's only a name."}</p>
      {all.length > 0 && (
        <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-4">
          {all.map((x) => (
            <li key={`${x.of}-${x.which}`} className="flex flex-col gap-2">
              <span className="flex h-40 items-center justify-center rounded-[3px] bg-card">
                {/* eslint-disable-next-line @next/next/no-img-element -- TMDB's and Apple's own addresses, at the size asked for */}
                <img src={x.src} alt={`${x.c.name ?? n.name}, ${x.which === "still" ? "a scene" : "the picture"}`} referrerPolicy="no-referrer" className="max-h-full max-w-full rounded-[3px]" />
              </span>
              <Btn data-not-this={`${x.of}-${x.which}`} wide action={() => fix({ do: "picture", ...at, of: x.of, which: x.which }, "Changed for everybody")}>
                Not this one
              </Btn>
            </li>
          ))}
        </ul>
      )}
      {cards.map((x) => (
        <Btn key={x.of} data-pictures-back={x.of} wide className="mt-3" action={() => fix({ do: "picture", ...at, of: x.of, back: true }, "They can be used again")}>
          {`Bring back the ${x.c.no === 1 ? "one" : x.c.no} you said no to`}
        </Btn>
      ))}
      {found.length > 0 && (
        <Btn data-card-wrong wide className="mt-3" action={() => fix({ do: "card", ...at, wrong: true }, "Taken off")}>
          {a.kind === "person" ? "That's somebody else" : "That isn't it at all"}
        </Btn>
      )}
      {n.taken && (
        <Btn data-card-again wide className="mt-3" action={() => fix({ do: "card", ...at, wrong: false }, "We'll look again")}>
          Look for it again
        </Btn>
      )}
    </section>
  );
}

/** One award: its nominees with their pictures, each opening its own page of the same sheet, and its name and whether it's on the ballot. */
function AwardSheet({ a, wrong, at, go, onClose, fix }: { a: Award; wrong?: string; at?: string; go: (nominee?: string) => void; onClose: () => void; fix: (f: Fix, said: string) => Promise<void> }) {
  const [name, setName] = useState(a.name);
  const n = a.nominees.find((x) => x.key === at);
  const listed = [...inOf(a), ...a.nominees.filter((x) => x.state !== "in")];
  if (n || at === "new")
    return (
      <Sheet open onOpenChange={(o) => !o && onClose()} title={n ? n.name : "Add a nominee"} subtitle={a.name} back={{ label: a.name, onClick: () => go() }}>
        <NomineeForm key={at} a={a} n={n} fix={fix} done={() => go()} />
      </Sheet>
    );
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title={a.name} subtitle={wrong ?? plural(inOf(a).length, "nominee")}>
      <div className="border-b border-border">
        {listed.map((x) => (
          <button key={x.key} type="button" data-nominee={x.key} onClick={() => go(x.key)} className="nd-press flex min-h-[72px] w-full items-center gap-3 border-t border-border py-2 text-left first:border-t-0">
            <Picture src={x.own?.picture ?? x.film?.picture} />
            <span className="min-w-0 flex-1">
              <b className="block text-row font-semibold leading-snug">{x.name}</b>
              <small className="block text-detail leading-snug text-muted-foreground">{x.state === "out" ? "Left off" : x.state === "ask" ? "Waiting for a yes or no" : x.for || x.who}</small>
            </span>
            <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
          </button>
        ))}
      </div>
      <Btn data-nominee-add wide className="mt-3" onClick={() => go("new")}>
        Add a nominee
      </Btn>
      <div className="mt-6">
        <Field data="award-name" label="What the award's called" value={name} maxLength={200} onChange={(e) => setName(e.target.value)} />
        {name.trim() && name.trim() !== a.name && (
          <Btn data-award-save tone="must" wide className="mt-3" action={() => fix({ do: "award", award: a.key, name }, "Changed")}>
            Save
          </Btn>
        )}
      </div>
      <div className="mt-4">
        <SwitchRow data="award-in" on={a.state === "in"} title="On the ballot" line={a.state === "in" ? "Everybody picks who wins it" : "Nobody's asked about it"} onChange={(on) => void fix({ do: "award", award: a.key, state: on ? "in" : "void" }, on ? `${a.name} is on the ballot` : `${a.name} is off the ballot`).catch((e) => toast.quiet((e as Error).message))} />
      </div>
    </Sheet>
  );
}

function NomineeForm({ a, n, fix, done }: { a: Award; n?: Nominee; fix: (f: Fix, said: string) => Promise<void>; done: () => void }) {
  const [v, setV] = useState({ name: n?.name ?? "", for: n?.for ?? "", who: n?.who ?? "" });
  const changed = !n || v.name.trim() !== n.name || v.for.trim() !== n.for || v.who.trim() !== n.who;
  const put = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((x) => ({ ...x, [k]: e.target.value }));
  return (
    <>
      {n && <Pictures a={a} n={n} fix={fix} />}
      <Field data="nominee-name" label="Name" value={v.name} maxLength={200} onChange={put("name")} />
      <Field data="nominee-for" label="What for" hint="The film, the show or the album. Leave it empty if it's the nominee itself" value={v.for} maxLength={200} onChange={put("for")} />
      <Field data="nominee-who" label="Who made it" hint="Shown under a song, an album or a screenplay" value={v.who} maxLength={300} onChange={put("who")} />
      <Btn
        data-nominee-save
        tone="must"
        wide
        className="mt-4"
        disabled={!v.name.trim() || !changed}
        action={async () => {
          await fix(n ? { do: "nominee", award: a.key, nominee: n.key, ...v } : { do: "add", award: a.key, ...v }, n ? "Changed" : `${v.name.trim()} is on the ballot`);
          done();
        }}
      >
        {n ? "Save" : "Add them"}
      </Btn>
      {n && (
        <div className="mt-4">
          <SwitchRow data="nominee-in" on={n.state === "in"} title="On the ballot" line={n.state === "in" ? "Can be picked" : "Can't be picked"} onChange={(on) => void fix({ do: "nominee", award: a.key, nominee: n.key, state: on ? "in" : "out" }, on ? `${n.name} is on the ballot` : `${n.name} is left off`).catch((e) => toast.quiet((e as Error).message))} />
        </div>
      )}
    </>
  );
}
