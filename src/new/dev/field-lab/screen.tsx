"use client";

// The live football screen with the down in one of three places: the app's own parts (the field, your row, a team's mark, Reddit's), under the header the party's game page has (play/game.tsx) or the
// couch's own watch along (sports/live-view.tsx), which are written out here because where the down goes changes them.
import { useState } from "react";
import { Clock3, Smile, X } from "lucide-react";
import type { Play } from "@/lib/sports/sport";
import { apart, ground } from "@/lib/team-look/colours";
import type { NightRow } from "@/lib/sports/call-points";
import { YOU } from "../../../play/alone";
import { COMPUTERS } from "../../../play/computers";
import { MeContext } from "../../../play/pet";
import { RedditMark } from "../../../play/room/foot";
import { LEAGUE } from "../../../play/sports";
import { Team } from "../../../play/team";
import { YouRow } from "../../../play/you-row";
import { SpotStrip, type FieldState, type Side } from "../../sports/live-strip";
import { teamField } from "../../sports/team-field";
import { artOf } from "./pictures";

/** Where the down is: as it's live, on the flag (A), by the clock (B), on the grass (C). */
export type Down = "today" | "flag" | "clock" | "grass";
type Said = FieldState & { down?: string | null; ball?: string; left?: boolean };

const row = (who: string, name: string, bank: number, place: number): NightRow => ({ who, name, you: who === YOU, bank, place }) as unknown as NightRow;
const ROWS = [row(COMPUTERS[0].id, COMPUTERS[0].name, 260, 1), row(YOU, "You", 240, 2), ...COMPUTERS.slice(1, 4).map((c, i) => row(c.id, c.name, 200 - 20 * i, 3 + i))];

/** Made up: what each side's fans say, by the play it's after. */
const FANS: Record<number, [who: 0 | 1, text: string][]> = {
  4: [[0, "We can run on these guys"]],
  5: [[1, "Good stop, now get off the field"]],
  6: [[0, "Moving the chains"], [1, "Somebody cover the sideline"]],
  7: [[0, "He was open too"]],
  8: [[1, "Tackle him"], [0, "Love this drive"]],
  9: [[0, "First down again, keep going"]],
  10: [[1, "Deep ball every time"]],
  11: [[0, "Already burning a timeout?"]],
  12: [[0, "Holding. Of course"], [1, "Thank you"]],
  13: [[1, "Make them kick it"]],
  14: [[0, "Nobody was even near that"]],
  15: [[1, "Our ball. Breathe"]],
};

/** A team's logo on the colour it has tonight. Without a picture it's our letters, which are on that colour already. */
function NightMark({ side }: { side: Side }) {
  const art = artOf(side.id);
  if (!art) return <Team side={side} size="sm" />;
  const on = ground(side);
  return (
    <span aria-hidden className="fl-mark" style={{ background: on }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- handed over by whoever builds the page */}
      <img src={apart(on, `#${art.main}`) <= apart(on, `#${art.alt}`) ? art.onMain : art.onAlt} alt="" />
    </span>
  );
}

function PlayRow({ p, side }: { p: Play; side: Side | undefined }) {
  const y = /for (-?\d+) yards?/.exec(p.text)?.[1];
  const who = p.text.replace(/^\([^)]*\) /, "").replace(/ (to|ran ob at|pushed ob at) [A-Z]{2,3} \d+.*$/, "").replace(/ pass (?:incomplete )?(short|deep) (left|middle|right) to /, " to ").replace(/\s*\(.*$/, "").replace(/ (punts|kicks).*$/, "").replace(/\.$/, "");
  const type = p.kind === "rush" ? "Run" : p.kind === "catch" ? "Pass" : p.kind === "incomplete" ? "No catch" : p.kind === "punt" ? "Punt" : p.kind === "timeout" ? "Timeout" : p.kind === "kickoff" ? "Kickoff" : "Flag";
  const n = p.kind === "incomplete" || p.kind === "timeout" || p.kind === "no-play" || y == null ? null : Number(y);
  return (
    <li className="flex flex-none items-baseline gap-2 text-body-small text-muted-foreground">
      <span className={`type-num min-w-[34px] flex-none text-right text-num-row ${n && n > 0 ? "text-good" : n && n < 0 ? "text-live" : ""}`}>{n == null || p.kind === "punt" || p.kind === "kickoff" ? "" : n > 0 ? `+${n}` : n}</span>
      {side && <span className="min-w-8 flex-none font-bold">{side.abbr}</span>}
      <span className="line-clamp-2 min-w-0 leading-snug">
        {type}
        {p.kind === "timeout" ? "" : `, ${p.kind === "no-play" ? "holding" : who}`}
      </span>
    </li>
  );
}

export function Screen({ down, sides, plays, fans = FANS, couch = false, held, foot }: { down: Down; sides: Side[]; plays: Play[]; /** What the fans say after each of them. */ fans?: typeof FANS; /** The couch's own watch along. */ couch?: boolean; held?: string; foot?: React.ReactNode }) {
  const [field, setField] = useState<Said | null>(null);
  const [away, home] = sides;
  const last = plays[plays.length - 1];
  const drawn = down !== "today";
  const score = field?.hold ?? last?.score ?? {};
  const half = last?.kind === "end-of-half";
  const clock = !last ? "Kickoff 8:20" : half ? "Halftime" : `Q${last.period} ${last.clock ?? ""}`;
  const ball = sides.find((s) => s.id === field?.ball);
  const mark = (s: Side) => {
    const m = drawn ? <NightMark side={s} /> : <Team side={s} size="sm" />;
    // The ball under whoever has it, as the couch's own watch along has already.
    return couch || down === "flag" ? (
      <span className="fp-mwrap" data-has={field?.poss === s.id || undefined}>
        {m}
        <i className="fp-pball" aria-hidden />
      </span>
    ) : m;
  };
  const arrow = (left: boolean) => (
    <svg width="11" height="14" viewBox="0 0 12 15" aria-hidden>
      <path d={left ? "M12 0L0 7.5L12 15z" : "M0 0L12 7.5L0 15z"} fill="currentColor" />
    </svg>
  );
  const live = (
    <>
      <i aria-hidden className="size-2 flex-none rounded-full bg-live" />
      <span className={`underline decoration-1 underline-offset-4 ${down === "clock" ? "max-[379px]:hidden" : ""}`}>Live</span>
    </>
  );
  // eslint-disable-next-line design-system/no-hand-typed-size -- the size it is on the screen this copies
  const code = !couch && <b className="type-num text-[17px] text-foreground underline decoration-1 underline-offset-4">TWKF</b>;
  return (
    <div data-screen data-down={down} data-held={held} className="dark absolute inset-0 flex flex-col overflow-hidden bg-[#0b0a10] text-foreground">
      <header className={`grid items-center gap-2 px-4 pt-2.5 ${couch ? "grid-cols-[44px_1fr_auto_44px]" : "grid-cols-[44px_1fr_auto]"}`}>
        <span className="grid size-11 place-items-center rounded-full bg-card">
          <X className="size-5" aria-hidden />
        </span>
        <span className="flex items-center gap-1.5">
          {mark(away)}
          <b className="type-num gl-30 w-8 text-center leading-none">{score[away.id] ?? 0}</b>
          <b className="type-num gl-30 w-8 text-center leading-none">{score[home.id] ?? 0}</b>
          {mark(home)}
        </span>
        {down === "clock" && field?.down ? (
          <span className="flex flex-col items-end gap-1 text-right">
            <b data-down-clock className="fl-clock" style={{ background: ball ? ground(ball) : undefined }}>
              {field.left && arrow(true)}
              {field.down}
              {!field.left && arrow(false)}
            </b>
            <small className="flex items-center gap-1.5 whitespace-nowrap text-detail leading-none text-muted-foreground">
              <b className="type-caption text-row tabular-nums text-foreground">{clock}</b>
              {live}
              {code}
            </small>
          </span>
        ) : (
          <span className="text-right">
            <b className="type-caption gl-17 block leading-tight tabular-nums">{clock}</b>
            <small className="flex items-center justify-end gap-1.5 text-detail text-muted-foreground">
              {live}
              {code}
            </small>
          </span>
        )}
        {couch && (
          <span className="grid size-11 place-items-center rounded-full outline-1 -outline-offset-1 outline-border">
            <Clock3 className="size-5" aria-hidden />
          </span>
        )}
      </header>
      {couch ? (
        <span aria-hidden className="relative mx-4 mt-3 block h-[3px] flex-none rounded-sm bg-card">
          <i className="absolute inset-y-0 left-0 w-[7%] rounded-sm bg-edge" />
        </span>
      ) : (
        <div className="mx-4 mt-2 flex-none">
          <MeContext value={{ face: "", colour: "#5089c9", name: "You" }}>
            <YouRow rows={ROWS} words="points" clock={{ words: "Next question", big: "At a break", runs: false }} onOpen={() => {}} />
          </MeContext>
        </div>
      )}
      <div className="mt-1.5 flex-none [&>section]:mt-0">
        <SpotStrip key={`${down}${held ?? ""}`} league={LEAGUE} sides={sides} plays={plays} lines={{}} people={{}} onField={setField} rest={{ sport: "football", words: "Kickoff 8:20" }} />
      </div>
      <ul className="relative mt-2 flex min-h-0 flex-1 flex-col justify-end gap-2 overflow-hidden border-t border-border px-4 pb-3 pt-2">
        {plays.map((p, i) => !!p.text && [
          <PlayRow key={p.id} p={p} side={sides.find((s) => s.id === p.team)} />,
          ...(fans[i] ?? []).map(([who, text]) => (
            <li key={`${p.id}${text}`} className="-mt-0.5 flex flex-none items-start gap-2 pl-3 pr-1 text-body-small leading-snug text-muted-foreground">
              <span className="mt-px flex-none rounded-full" style={drawn ? { boxShadow: "0 0 0 1px rgba(255,255,255,.3)" } : undefined}>
                <RedditMark size={18} on={drawn ? ground(sides[who]) : teamField(sides[who].color, "lit")} />
              </span>
              <span className="min-w-0">{text}</span>
            </li>
          )),
        ])}
      </ul>
      <div className="flex flex-none items-center gap-3 border-t border-border bg-background px-4 py-2.5">
        <span className="flex h-12 flex-1 items-center justify-between rounded-full bg-card px-4 text-body text-muted-foreground">
          Say something
          <Smile className="size-6" aria-hidden />
        </span>
        <RedditMark size={34} on="#ff4500" />
      </div>
      {foot}
    </div>
  );
}
