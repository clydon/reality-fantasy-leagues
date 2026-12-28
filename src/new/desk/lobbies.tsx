"use client";

import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Users, VolumeX } from "lucide-react";
import type { LineDown } from "@/lib/server/lines-down";
import type { LobbiesDesk } from "@/lib/server/lobbies-desk";
import { paths } from "../routes";
import { useNow } from "../ui/bars";
import { useAction } from "../ui/busy";
import { HoldSheet } from "../ui/guards";
import { Btn, EmptyState } from "../ui/parts";
import { toast } from "../ui/toast";
import { deskSend, useDesk } from "./data";
import { agoOf, DeskHeader, DeskRow, IconLead, Section, SwitchRow } from "./parts";

// The public lobbies on the desk (docs/PLAN-guests.md, "The public lobby"): on or off, the ones open now with who's in each, and trouble, with what
// was said and the two lines before it. Asked of Cloudflare as it's opened and three times a minute while it's looked at, and at no other time.
// Server: src/lib/server/lobbies-desk.ts. Under it, the lines people took down in a show's watch along (lines-down.ts), which are ours and there whether or not Cloudflare answers.

const EVERY_MS = 20_000;
/** Silenced is for the night: there's nothing to do about last week's. */
const NIGHT_MS = 12 * 3_600_000;
const PATH = "/lobbies";
const LINES = "/lines";
const at = (t: number) => new Date(t).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const people = (n: number) => `${n} ${n === 1 ? "person" : "people"}`;
type Trouble = LobbiesDesk["trouble"][number];
/** Lines people took down for everybody, each with what it said and a way back. Never who did it. */
function TakenDown({ now }: { now: number }) {
  const q = useDesk<{ lines: LineDown[] }>(LINES);
  const client = useQueryClient();
  const lines = q.data?.lines;
  if (!lines) return null;
  const back = async (line: string) => {
    client.setQueryData(["new-design", "desk", LINES], await deskSend<{ lines: LineDown[] }>(LINES, { back: line }));
    toast("It’s back");
  };
  return (
    <Section title="Taken down">
      {!lines.length ? (
        <p className="text-row text-muted-foreground">None in thirty days.</p>
      ) : (
        <ul className="border-b border-border">
          {lines.map((l) => (
            <li key={l.line} data-line-down={l.back ? "back" : "down"} className="border-t border-border py-3">
              <div className="flex items-center gap-3">
                <span className="min-w-0 flex-1">
                  <b className="block text-row font-semibold">{[l.show, l.episode && `Episode ${l.episode}`].filter(Boolean).join(", ") || "A show that’s gone"}</b>
                  <small className="mt-0.5 block text-detail text-muted-foreground">
                    {l.back ? "Back for good" : l.by > 1 ? `By ${people(l.by)}` : "Reddit"} · {agoOf(l.back ?? l.at, now)}
                  </small>
                </span>
                {!l.back && (
                  <Btn data-put-back={l.line} action={() => back(l.line)}>
                    Put it back
                  </Btn>
                )}
              </div>
              <p className={`mt-2 rounded-[4px] bg-card px-3 py-2 text-row leading-snug [overflow-wrap:anywhere]${l.said ? "" : " text-muted-foreground"}`}>{l.said ?? (l.held ? "Not shown: you’re still watching this one" : "We hadn’t kept what it said")}</p>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
const whyOf = (t: Trouble) => (t.k === "report" ? `Reported by ${people(t.by ?? 1)}` : t.why === "reports" ? `Silenced: ${people(t.by ?? 1)} reported them` : "Silenced: three lines the filter stopped");

export function LobbiesPage() {
  const q = useDesk<LobbiesDesk>(PATH);
  const client = useQueryClient();
  const now = useNow(false);
  const { state, run } = useAction();
  const busy = state !== "idle";
  const [sure, setSure] = useState<{ shut: LobbiesDesk["lobbies"][number] } | "off" | null>(null);
  const { refetch } = q;
  useEffect(() => {
    const id = window.setInterval(() => document.visibilityState === "visible" && void refetch(), EVERY_MS);
    return () => window.clearInterval(id);
  }, [refetch]);
  const back = { label: "Find", href: paths.desk("find") };
  const send = async (body: unknown, done: string) => {
    client.setQueryData(["new-design", "desk", PATH], await deskSend<LobbiesDesk>(PATH, body));
    toast(done);
  };
  const d = q.data;
  if (!d)
    return (
      <>
        <DeskHeader title="Public lobbies" back={back} />
        {q.error ? <EmptyState title="Can’t reach them" line={(q.error as Error).message} /> : <div aria-busy className="mx-4 mt-6 h-64 animate-pulse rounded-[4px] bg-card" />}
        {q.error && <TakenDown now={now} />}
      </>
    );
  const inThem = d.lobbies.reduce((n, x) => n + x.n, 0);
  return (
    <div className="pb-16" data-desk-lobbies={d.on ? "on" : "off"}>
      <DeskHeader title="Public lobbies" back={back} />
      <Section className="mt-4">
        <SwitchRow on={d.on} data="lobbies" disabled={busy} title={d.on ? "On" : "Off"} line={d.on ? "Anybody at /play can join one for tonight’s games" : "Friends’ parties and playing alone aren’t touched"} onChange={(on) => (on || !inThem ? void run(() => send({ do: "switch", on }, on ? "Public lobbies are on" : "Public lobbies are off")) : setSure("off"))} />
        {d.on && <p data-lobbies-used className="mt-2.5 text-detail text-muted-foreground">{d.used}% of what they may use today</p>}
        <p data-lobbies-read={d.reads ? "both" : "ours"} className="mt-1 text-detail text-muted-foreground">{d.reads ? "Our filter and OpenAI both read what’s typed" : "Only our filter reads what’s typed: OpenAI’s check has no key yet"}</p>
      </Section>
      <Section title="Open now" aside={d.lobbies.length ? people(inThem) : undefined}>
        {!d.lobbies.length ? (
          <p className="text-row text-muted-foreground">None. One’s made when somebody joins.</p>
        ) : (
          <div className="border-b border-border">
            {d.lobbies.map((x) => (
              <DeskRow
                key={x.id}
                data="lobby"
                lead={<IconLead icon={Users} />}
                title={x.teams.join(" at ")}
                line={[people(x.n), x.full ? "full" : null, x.closes ? `closes ${at(x.closes)}` : x.starts > now ? `starts ${at(x.starts)}` : null].filter(Boolean).join(" · ")}
                end={
                  <Btn data-shut={x.id} disabled={busy} onClick={() => setSure({ shut: x })}>
                    Shut
                  </Btn>
                }
              />
            ))}
          </div>
        )}
      </Section>
      <Section title="Trouble">
        {!d.trouble.length ? (
          <p className="text-row text-muted-foreground">None in two weeks.</p>
        ) : (
          <ul className="border-b border-border">
            {d.trouble.map((t) => (
              <li key={t.id} data-trouble={t.k} className="border-t border-border py-3">
                <div className="flex items-center gap-3">
                  <span className="min-w-0 flex-1">
                    <b className="flex items-center gap-2 text-row font-semibold">
                      {t.silenced && <VolumeX className="size-4 flex-none" aria-hidden />}
                      {t.name}
                    </b>
                    <small className="mt-0.5 block text-detail text-muted-foreground">
                      {t.undone ? "Heard again" : t.k === "report" && t.silenced ? `Silenced. ${whyOf(t)}` : whyOf(t)} · {agoOf(new Date(t.t).toISOString(), now)}
                    </small>
                  </span>
                  {/* One place for it: silenced, it's the way back. They play on, and see their own lines. */}
                  {(t.silenced || now - t.t < NIGHT_MS) && (
                    <Btn key={t.silenced ? "undo" : "silence"} {...(t.silenced ? { "data-undo": t.id } : { "data-silence": t.id })} action={() => send({ do: t.silenced ? "undo" : "silence", id: t.id }, t.silenced ? `${t.name} can be heard again` : `Nobody hears ${t.name} tonight`)}>
                      {t.silenced ? "Undo" : "Silence"}
                    </Btn>
                  )}
                </div>
                {t.line && (
                  <div className="mt-2 rounded-[4px] bg-card px-3 py-2 text-row leading-snug [overflow-wrap:anywhere]">
                    {t.before?.map((b, i) => (
                      <p key={i} className="text-muted-foreground">
                        {b}
                      </p>
                    ))}
                    <p className="font-semibold">
                      {t.name}: {t.line}
                    </p>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Section>
      <TakenDown now={now} />
      <HoldSheet
        open={!!sure}
        onOpenChange={(o) => !o && setSure(null)}
        title={sure === "off" ? "Turn them off?" : `Shut ${sure ? sure.shut.teams.join(" at ") : ""}?`}
        subtitle="It’s at once"
        consequence={sure === "off" ? `${people(inThem)} in ${d.lobbies.length === 1 ? "one lobby" : `${d.lobbies.length} lobbies`} are out, and their points with them.` : sure ? `${people(sure.shut.n)} are out, and their points with them. The next person to join that game opens another.` : ""}
        restore={null}
        cta={sure === "off" ? "turn them off" : "shut it"}
        onConfirm={async () => {
          if (sure === "off") await send({ do: "switch", on: false }, "Public lobbies are off");
          else if (sure) await send({ do: "shut", id: sure.shut.id }, "Shut");
          setSure(null);
        }}
      />
    </div>
  );
}
