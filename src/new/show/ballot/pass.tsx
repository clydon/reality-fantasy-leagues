"use client";

// Somebody in the room with no phone (docs/design-round/award-shows-spec.md, "Hand out a ballot"): their name, this phone goes across, they pick on it just as you did, and it comes back. They stand with
// everybody, and it says whose phone they're on.
import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { Btn } from "../../ui/parts";
import { Field } from "../../welcome/account";
import { useApp } from "./app";
import { useHere } from "./data";
import { nomineeOf } from "./model";
import { Face, FitLine, Going, Press, Thumb, Top } from "./parts";

/** As long as a name on a ballot can be (server person-name.ts MAX_NAME). */
const NAME_MAX = 15;

export function WhoFor() {
  const { b, seasonId, leagueId, hand, up, go, homeName } = useApp(), films = b.page.films;
  const here = useHere(seasonId, leagueId);
  const [name, setName] = useState(""), [problem, setProblem] = useState<string | null>(null);
  const on = b.others.filter((f) => f.yours);
  const across = async () => {
    try {
      const r = await here.add(name.trim());
      // (Nothing for them to do on it: they're in, and dealt theirs.)
      if (films) return up("your-ballot");
      hand(r.id, "pick", b.awards[0].key);
    } catch (e) {
      setProblem((e as Error).message);
    }
  };
  return (
    <main data-at="pass-who" className="bal-page mx-auto flex max-w-[480px] flex-col bg-background">
      <Top back={homeName} onBack={() => up("your-ballot")} />
      <div className="px-4 pt-1">
        <h1 className="type-title"><FitLine two="first" sizes={[50, 46, 42]}>{films ? "Who else is here?" : "Who\u2019s it for?"}</FitLine></h1>
        <p className="type-body mt-2.5 text-[#c9d1e0]">{films ? "Somebody in the room with no phone. Type their name and they\u2019re in it, with theirs dealt to them like everybody\u2019s." : "Type their name and hand them this phone. They pick on it just as you did, and their picks stand with everybody\u2019s."}</p>
        <form className="mt-6" onSubmit={(e) => { e.preventDefault(); (e.currentTarget.querySelector("[data-hand-over]") as HTMLButtonElement | null)?.click(); }}>
          <Field id="pass-name" label="Their name" value={name} onChange={(e) => { setName(e.target.value); setProblem(null); }} autoComplete="off" autoCapitalize="words" spellCheck={false} maxLength={NAME_MAX} says={problem} />
          <Btn tone="must" wide className="mt-2.5" data-hand-over disabled={!name.trim()} action={across} quiet busyLabel="Just a second…">{films ? "Put them in" : "Hand it over"}</Btn>
        </form>
      </div>
      {!!on.length && (
        <div className="mt-8 px-4 pb-6">
          <h2 className="type-section">On your phone</h2>
          <div className="mt-2">{on.map((f) => <button key={f.id} type="button" data-on-phone={f.name} onClick={() => (films ? go("friend", f.id) : hand(f.id, "your-ballot"))} className="nd-press flex min-h-[60px] w-full items-center gap-3 text-left"><Face f={f} size={44} /><span className="min-w-0 flex-1"><b className="type-row block truncate">{f.name}</b><span className="type-small block text-[#c9d1e0]">{films ? (films.dealt ? `Up for ${f.picked} of the ${b.awards.length} awards` : "Nothing dealt yet") : f.picked ? `${f.picked} of ${b.awards.length} picked` : "None picked yet"}</span></span><ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden /></button>)}</div>
        </div>
      )}
    </main>
  );
}

/** Done, or done for now: whose they are, what they picked, and the phone goes home. */
export function Handed() {
  const { b, holder, hand, go } = useApp();
  if (!holder) return null;
  const mine = b.awards.filter((a) => a.pick), rest = b.awards.filter((a) => !a.pick), host = b.page.people.find((p) => p.userId && p.phone === null && p.id === b.page.holder);
  return (
    <main data-at="handed" className="bal-page mx-auto flex max-w-[480px] flex-col bg-background">
      <div className="flex min-h-0 flex-1 flex-col justify-center px-4">
        <Face f={holder} size={112} className="bal-in self-start" />
        <h1 className="type-title mt-6"><FitLine sizes={[62, 56, 50, 44, 38, 32]}>{`${holder.name}’s in`}</FitLine></h1>
        <p className="type-body mt-3 text-[#c9d1e0] [text-wrap:balance]">{rest.length ? `${mine.length} picked, and we’ve guessed the other ${rest.length > 1 ? rest.length : "one"}.` : `All ${mine.length} picked.`} Now give the phone back{host ? ` to ${host.name}` : ""}.</p>
        <div aria-hidden className="mt-6 flex h-[92px] gap-[3px]">{mine.slice(0, 5).map((a) => <span key={a.key} className="relative min-w-0 flex-1 overflow-hidden bg-card"><Thumb n={nomineeOf(a, a.pick)!} className="absolute inset-0" /></span>)}</div>
      </div>
      <div className="flex flex-none gap-2 px-4 pb-[max(20px,env(safe-area-inset-bottom,0px))] pt-4">
        {!!rest.length && <Press onClick={() => go("pick", rest[0].key)} className="flex-none px-4">Keep picking</Press>}
        <Going className="flex-1" onClick={() => hand(null, "your-ballot")}>{host ? `I’m ${host.name}, I’ve got it` : "I’ve got it back"}</Going>
      </div>
    </main>
  );
}
