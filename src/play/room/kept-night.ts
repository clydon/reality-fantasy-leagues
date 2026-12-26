// Tonight as it'll be kept (src/lib/party.ts Night; docs/PLAN-guests.md, "A night kept"): what the last page says, from the same table, and no talk.
import { useEffect } from "react";
import { isDue, noteNight, readHere, sendNight, type Night, type NightPerson } from "../../lib/party";
import type { Who } from "../../../rooms/src/protocol";
import type { Me } from "../keep";
import { longest } from "../longest";
import { calledOf } from "../me";
import { faceOf } from "./link";
import type { Together } from "./together";

/** Null where there's nothing to keep: left before a question of it was theirs. */
export function nightNow(g: Together, now: number, me: Me | null, names: ReadonlyMap<string, Who>): Night | null {
  const m = g.link.s.meta;
  const played = g.saved.asked.some((a) => a.mine);
  if (!m?.started || !me || (!g.finished && !played)) return null;
  const table = g.table(now);
  const level = table[0].place == null;
  const people = table.flatMap((r): NightPerson[] => {
    // Whoever was taken out isn't in it.
    if (!r.you && r.place == null && r.of && !level) return [];
    const w = r.you ? { name: calledOf(me), face: me.face, colour: me.colour } : ((x) => x && { name: x.name, face: faceOf(x), colour: x.colour })(names.get(r.who));
    return w ? [{ name: w.name, face: w.face, colour: w.colour, points: r.bank ?? 0, place: r.place, ...(r.you && { you: true as const }) }] : [];
  });
  const last = g.plays[g.plays.length - 1]?.score ?? {};
  const [away, home] = g.facts.sides;
  const best = longest(g, now);
  const { right, of } = g.count(now);
  return {
    letters: m.code, started: Math.round(m.started), at: Math.round(g.link.time(now)), event: m.game.event, mode: m.game.mode, starts: Math.round(m.game.starts), teams: m.game.teams,
    score: [last[away.id] ?? 0, last[home.id] ?? 0],
    end: !g.finished ? "left" : g.off ? "off" : g.stopped ? "early" : "final",
    played, right, of, best: best && { what: best.what, said: best.said, pc: best.pc, win: best.win }, people,
  };
}

/** Written down on the phone as each question's settled and as it ends, so a page closed at any moment has the night as far as it got; and for whoever's
 *  signed in, sent as it ends, and again if a late answer moves the table. */
export function useKeeping(g: Together | null, now: number, me: Me | null, names: ReadonlyMap<string, Who>) {
  const sig = !g ? "" : g.finished ? JSON.stringify(g.table(now).map((r) => [r.who, r.bank, r.place])) : String(g.saved.asked.filter((a) => a.told).length);
  useEffect(() => {
    const night = g && nightNow(g, Date.now(), me, names);
    if (!night) return;
    const x = noteNight(night);
    const here = readHere();
    if (!g.finished || !here || !isDue(x, here.id)) return;
    let on = true;
    // No signal at the very end: when there's some.
    const send = () => void sendNight(night.letters).then((r) => !r.ok && r.why === "signal" && on && (timer = window.setTimeout(send, 20_000)));
    let timer = 0;
    send();
    return () => {
      on = false;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- as what there is to keep changes, not ten times a second with the clock
  }, [g, g?.finished, sig]);
}
/** Left before the end, by their own word: as far as it had got. Back in it, and the end of it's written over this. */
export function leaving(g: Together | null, me: Me | null, names: ReadonlyMap<string, Who>) {
  const night = g && nightNow(g, Date.now(), me, names);
  if (!night) return;
  const x = noteNight(night);
  if (readHere()?.id === x.for && x.for) void sendNight(night.letters);
}
