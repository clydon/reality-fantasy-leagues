"use client";

import { ArrowLeftRight, Lock, Trophy } from "lucide-react";
import { useState } from "react";
import { HowMany, Ways } from "../../manage/rules/lever";
import { DueMark, PointsMark, TeamMark_, WinMark } from "../../manage/rules/marks";
import { Sentences, type Rule } from "../../manage/rules/sentences";
import { RowsHead, ValueRow } from "../../settings/rows";
import { Face } from "../../show/parts";
import { num } from "../../show/replace/types";
import { Avatar } from "../../ui/bars";
import { PushedPage } from "../../ui/page";
import { friend, type World } from "./couch";
import { useGo } from "./go";
import type { ViewProps } from "./views";

// An NFL league keeps waivers, and the words the people who play fantasy football use (docs/design-round/replacements-shape.md, 7): claims in secret, the day
// they clear, free agents after. Its settings are the same sentences, its levers the ones Yahoo and Sleeper have.

const at = (x: World["nfl"][number], n: number) => (x.weeks[n] == null ? null : x.weeks[n]);

/** Their last six weeks as bars, on one scale down the page. */
function Weeks({ x, max }: { x: World["nfl"][number]; max: number }) {
  const list = [4, 5, 6, 7, 8, 9].map((n) => at(x, n));
  return (
    <span role="img" aria-label={`Weeks 4 to 9: ${list.map((v) => (v == null ? "no game" : num(v))).join(", ")}`} className="flex h-[26px] w-[57px] flex-none items-end justify-end gap-[3px] border-b border-border">
      {list.map((v, i) => (
        <i key={i} className={`block w-[7px] rounded-t-[1px] ${i === 5 ? "bg-foreground" : "bg-foreground/55"}`} style={{ height: v ? Math.max(3, Math.round((v / max) * 24)) : 0 }} />
      ))}
    </span>
  );
}

function Head({ x, size = 44 }: { x: World["nfl"][number]; size?: number }) {
  return <Face src={x.photo} name={x.last} className="flex-none rounded-full bg-secondary" style={{ width: size, height: size }} />;
}

/** Tuesday, claims in till Wednesday night: yours in the order you'd like them, then everybody free. */
function Week({ w }: { w: World }) {
  const free = w.nfl.filter((x) => !x.mine).sort((a, b) => (at(b, 9) ?? 0) + (at(b, 8) ?? 0) - (at(a, 9) ?? 0) - (at(a, 8) ?? 0));
  const by = (n: string) => w.nfl.find((x) => x.last.startsWith(n))!;
  const [mine] = useState([
    { add: by("Coleman"), drop: by("Mitchell") },
    { add: by("Hill"), drop: by("Mitchell") },
  ]);
  const max = Math.max(...free.flatMap((x) => [4, 5, 6, 7, 8, 9].map((n) => at(x, n) ?? 0)));
  return (
    <PushedPage open onClose={() => {}} title="Waivers" back="Sunday League">
      <div className="px-4 pb-16 pt-4">
        <h2 className="type-section">They clear Wednesday, 8:15 PM</h2>
        <p className="type-sub mt-1.5 text-muted-foreground">You’re 3rd in line. After that, free agents till each one’s kickoff.</p>
        <section className="mt-5">
          <RowsHead flat>Your claims</RowsHead>
          <ul className="overflow-hidden rounded-[6px] bg-card">
            {mine.map((c, i) => (
              <li key={c.add.id} className="flex min-h-[60px] items-center gap-3 border-t border-border px-3.5 py-2 first:border-t-0">
                <span className="type-num w-3 flex-none text-num-row text-muted-foreground">{i + 1}</span>
                <Head x={c.add} size={40} />
                <span className="min-w-0 flex-1">
                  <b className="type-row block">
                    {c.add.last} <span className="font-normal text-muted-foreground">{c.add.role}</span>
                  </b>
                  <small className="type-small block text-muted-foreground">for {c.drop.name[0]}. {c.drop.last}{i ? `, if ${mine[0].add.last}’s gone` : ""}</small>
                </span>
                <span className="text-body-small font-bold">Change</span>
              </li>
            ))}
            <li className="flex items-center gap-2 border-t border-border px-3.5 py-2.5 text-detail text-muted-foreground">
              <Lock className="size-3.5 flex-none" aria-hidden />
              Nobody sees them till they clear
            </li>
          </ul>
        </section>
        <section className="mt-5">
          <RowsHead flat>On waivers, by points in the last 2 weeks</RowsHead>
          <ul className="overflow-hidden rounded-[6px] bg-card">
            {free
              .filter((x) => !mine.some((c) => c.add.id === x.id))
              .map((x) => (
                <li key={x.id} className="flex min-h-[60px] items-center gap-3 border-t border-border px-3.5 py-2 first:border-t-0">
                  <Head x={x} size={40} />
                  <span className="min-w-0 flex-1">
                    <b className="type-row block">
                      {x.name[0]}. {x.last}
                    </b>
                    <small className="type-small block text-muted-foreground">
                      {x.role} · {x.team}
                    </small>
                  </span>
                  <Weeks x={x} max={max} />
                  <b className="type-num w-9 flex-none text-right text-num-row">{num((at(x, 9) ?? 0) + (at(x, 8) ?? 0))}</b>
                  <span className="flex h-10 flex-none items-center rounded-[3px] px-3 text-body-small font-bold outline-1 -outline-offset-1 outline-edge">Claim</span>
                </li>
              ))}
          </ul>
        </section>
      </div>
    </PushedPage>
  );
}

export function NflWaivers({ w, q }: ViewProps) {
  const [open, setOpen] = useState<string | null>(q.open ?? null);
  const [day, setDay] = useState("wed");
  const [first, setFirst] = useState("rolling");
  const [many, setMany] = useState(0);
  const nav = useGo();
  if (q.page === "week") return <Week w={w} />;
  const waivers = (
    <div className="flex flex-col gap-2">
      <p className="text-body-small font-semibold">They clear</p>
      <Ways
        label="Claims clear"
        value={day}
        usual="wed"
        onPick={setDay}
        ways={[
          { id: "wed", title: "Wednesday", does: "A day before Thursday’s kickoff" },
          { id: "tue", title: "Tuesday", does: "Two days before" },
          { id: "none", title: "No waivers", does: "First to add somebody gets them" },
        ]}
      />
      <p className="mt-2 text-body-small font-semibold">Who goes first</p>
      <Ways
        label="Goes first"
        value={first}
        usual="rolling"
        onPick={setFirst}
        ways={[
          { id: "rolling", title: "Rolling", does: "Win a claim and go to the back" },
          { id: "last", title: "Last place first", does: "By the standings, every week" },
        ]}
      />
      <div className="mt-2">
        <p className="mb-2 text-body-small font-semibold">Claims a week{many ? "" : ": as many as you like"}</p>
        <HowMany label="Claims a week" from={1} to={6} value={many} onPick={setMany} />
      </div>
    </div>
  );
  const icon = (I: typeof Trophy) => (
    <span aria-hidden className="grid size-11 flex-none place-items-center rounded-[4px] bg-secondary">
      <I className="size-[22px]" strokeWidth={1.9} />
    </span>
  );
  const rules: Rule[] = [
    { id: "team", mark: <TeamMark_ of={w.nfl.slice(0, 4).map((x) => ({ id: x.id, name: x.last, photo: x.photo }))} />, before: "You each have", answer: "15 players", after: ", and nobody else can have yours. 9 start: a QB, 2 RB, 2 WR, a TE, a flex, a K and a D." },
    { id: "play", mark: <DueMark when="airs" />, before: "Your lineup’s due", answer: "by each player’s kickoff", after: ".", change: <Ways label="Lineups lock" value="each" usual="each" onPick={() => {}} ways={[{ id: "each", title: "At each one’s kickoff" }, { id: "first", title: "At the week’s first kickoff" }]} /> },
    { id: "waivers", mark: icon(ArrowLeftRight), before: "When you want somebody new, you", answer: "claim them on waivers", after: ".", change: waivers },
    { id: "week", mark: <WinMark who={[friend("sam"), friend("mo")]} />, before: "Each week you’re up against one of the others.", answer: "" },
    { id: "playoffs", mark: icon(Trophy), before: "", answer: "The top 2", after: "play for it in the last week.", change: <HowMany label="How many make the playoffs" from={2} to={4} value={2} usual={2} onPick={() => {}} /> },
    { id: "points", mark: <PointsMark n={6} />, before: "", answer: "Running or catching a touchdown is 6 points, a catch half a point, 10 yards 1.", href: "#scoring" },
  ];
  return (
    <PushedPage
      open
      onClose={nav.back}
      title="Manage this game"
      back="Sunday League"
      head={
        <header className="scp-top !min-h-[150px]">
          <span aria-hidden className="absolute inset-0 -z-[2] bg-[linear-gradient(120deg,#0a2a5e,#131824_60%,#0b0e15)]" />
          <h1 tabIndex={-1} className="type-title text-balance outline-none">
            Sunday League
          </h1>
          <p className="scp-of">Manage this game · NFL</p>
        </header>
      }
    >
      <div className="flex flex-col gap-5 px-4 pb-16 pt-3">
        <Sentences rules={rules} open={open} onOpen={setOpen} foot={<ValueRow title="Every setting" value="26" onClick={() => {}} />} />
        <section>
          <RowsHead>Who’s playing</RowsHead>
          <div className="flex gap-3 rounded-[6px] bg-card px-3.5 py-3">
            {["sam", "mo", "rose", "kim", "dev"].map((id) => (
              <span key={id} className="flex flex-col items-center gap-1 text-detail font-semibold">
                <Avatar id={id} name={friend(id).name} size={36} />
                {id === "sam" ? "You" : friend(id).name}
              </span>
            ))}
          </div>
        </section>
      </div>
    </PushedPage>
  );
}
