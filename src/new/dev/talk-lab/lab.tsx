"use client";

// The talk round's lab (docs/design-round/talk/shape.md): three ways for the couch's talk to live, on one made-up couch, in one place, so a
// line typed in the watch along is on the episode's page and in Chat a tap later. Local development only.
//   ?way=a|b|c  &view=live|later|episode|between|chat|home|push|bell  &case=three|caught|few|plain|twelve|empty|sport|behind  &me=alex|casey
//   &night=s12  &show=survivor (way C's poster)  &focus=<line>  &at=1:22:20 (the clock)  &off (no signal)  &still (the clock stands)
import { useCallback, useMemo, useState } from "react";
import { Lab, type LabState, type View as Which, type Way } from "./parts";
import { View } from "./views";
import { couchFor, linesFor, t, type Case, type Line, type Night, type PersonId, type ShowKey } from "./world";
import "./talk.css";

export function TalkLab({ q: words }: { q: Record<string, string | undefined> }) {
  const q = { get: (k: string) => words[k] ?? null, has: (k: string) => words[k] != null };
  const c = (q.get("case") ?? "three") as Case;
  const way = (q.get("way") ?? "c") as Way;
  const me = q.get("me") ?? (c === "behind" ? "casey" : "alex");
  const off = q.has("off");
  const [lines, setLines] = useState<Line[]>(() => linesFor(c));
  const [place, setPlace] = useState(() => ({
    view: (q.get("view") ?? "chat") as Which,
    at: q.get("night") ?? (c === "twelve" ? "s13" : c === "empty" ? "c3" : "s12"),
    focus: q.get("focus"),
    show: (q.get("show") ?? null) as ShowKey | null,
  }));
  const say = useCallback<LabState["say"]>(
    (l) => {
      const id = `new-${Date.now()}`;
      setLines((all) => [...all, { id, by: me, fresh: true, ...(l.at == null && !l.answers && !l.on ? { when: "Now" } : {}), ...l, state: off ? "kept" : "sending" }]);
      if (!off) window.setTimeout(() => setLines((all) => all.map((x) => (x.id === id ? { ...x, state: undefined } : x))), 900);
    },
    [me, off]
  );
  const react = useCallback<LabState["react"]>((id, e) => setLines((all) => all.map((l) => (l.id !== id ? l : { ...l, emoji: { ...l.emoji, [e]: l.emoji?.[e]?.includes(me) ? l.emoji[e].filter((w) => w !== me) : [...(l.emoji?.[e] ?? []), me] } }))), [me]);
  const pick = useCallback<LabState["pick"]>((id, word) => setLines((all) => all.map((l) => (l.id !== id ? l : { ...l, picks: l.picks?.map((p) => ({ ...p, who: p.word === word ? [...p.who.filter((w) => w !== me), me] : p.who.filter((w) => w !== me) })) }))), [me]);
  // Casey got to Episode 12 on Thursday; the finale's only been on for the couch of twelve.
  const seen = useCallback((n: Night, who: PersonId) => (n.key === "s13" ? c === "twelve" : n.seen.includes(who)) || (n.key === "s12" && who === "casey" && (c === "caught" || c === "sport")), [c]);
  const go = useCallback<LabState["go"]>((to) => setPlace((p) => ({ ...p, focus: null, ...to })), []);
  const state = useMemo<LabState>(() => ({ way, me, case: c, couch: couchFor(c), lines, off, ...place, say, react, pick, seen, go }), [way, me, c, lines, off, place, say, react, pick, seen, go]);
  return (
    <Lab.Provider value={state}>
      <div data-talk-lab data-way={way} className="dark bg-background text-foreground">
        <View start={q.get("at") ? t(q.get("at")!) : 0} still={q.has("still")} />
      </div>
    </Lab.Provider>
  );
}
