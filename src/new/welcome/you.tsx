"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { signInWithIdentifier, signUp, updateUser } from "@/lib/auth-client";
import { ANIMALS, bunchFace, faceSrc } from "@/lib/faces";
import { placeholderEmail } from "@/lib/no-email";
import { PALETTE } from "@/lib/people";
import type { WayIn } from "@/lib/server/way-in";
import { saveWho } from "../data";
import { useAction } from "../ui/busy";
import { Btn } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { usernameFrom } from "../way-in";
import { authError, Field, GoogleButton, OrLine } from "./account";

// You, in first run (docs/design-round/front-door-spec.md, "A new person's first evening"): your name and your animal, as your friends see
// them. Somebody who's played at gameyourshow.com/play has both already: they come along (src/play/keep.ts keeps them on the same phone).

interface Someone {
  name: string;
  animal: string;
  colour: string;
}

const plain = (animal: string) => animal.replace("-", " ");

/** Who they were at gameyourshow.com/play, or nobody yet: any animal, and no name. */
function whoFromPlay(): Someone {
  try {
    const m = JSON.parse(localStorage.getItem("gys-play:me") ?? "null") as Partial<Someone> | null;
    if (m && ANIMALS.includes(m.animal as (typeof ANIMALS)[number]) && PALETTE.some((c) => c.hex === m.colour)) return { name: typeof m.name === "string" ? m.name.slice(0, 20) : "", animal: m.animal!, colour: m.colour! };
  } catch {
    // Nothing kept, or a private window.
  }
  return { name: "", animal: ANIMALS[Math.floor(Math.random() * ANIMALS.length)], colour: PALETTE[Math.floor(Math.random() * PALETTE.length)].hex };
}

/** As the account keeps it (user_settings). */
const faceOf = (me: Someone) => ({ face: bunchFace(me.animal), colour: me.colour });

/** The animal large, the name beside it: a tap on the animal opens them all, and the colours. */
function YouRow({ me, onMe, hint, invalid }: { me: Someone; onMe: (me: Someone) => void; hint?: string; invalid?: boolean }) {
  const [open, setOpen] = useState(false);
  const face = (animal: string, cls: string) => (
    // eslint-disable-next-line @next/next/no-img-element -- a small drawing of the app's own
    <img src={faceSrc(animal)} alt="" draggable={false} className={`rounded-[4px] ${cls}`} style={{ background: me.colour }} />
  );
  return (
    <div className="flex items-end gap-3" data-you={me.animal}>
      <button type="button" data-you-animal onClick={() => setOpen(true)} aria-label={`You're the ${plain(me.animal)}. Pick another`} className="nd-press relative size-[84px] flex-none rounded-[4px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground">
        {face(me.animal, "size-[84px]")}
        <span aria-hidden className="absolute -bottom-1.5 -right-1.5 grid size-7 place-items-center rounded-full bg-background shadow-[inset_0_0_0_1.5px_var(--edge)]">
          <ChevronDown className="size-4" strokeWidth={2.75} />
        </span>
      </button>
      <div className="min-w-0 flex-1">
        <Field id="you-name" label="Your name" value={me.name} onChange={(e) => onMe({ ...me, name: e.target.value })} autoComplete="given-name" autoCapitalize="words" spellCheck={false} maxLength={20} placeholder="What your friends call you" aria-invalid={invalid || undefined} />
        <p className="mt-1.5 min-h-[18px] type-small text-muted-foreground" data-you-hint>
          {hint}
        </p>
      </div>
      <Sheet open={open} onOpenChange={setOpen} title="Pick an animal">
        <div data-you-animals>
          <div role="radiogroup" aria-label="Colour" className="mb-3 flex gap-2 pt-1">
            {PALETTE.map((c) => (
              <button key={c.hex} type="button" role="radio" aria-checked={me.colour === c.hex} aria-label={c.name} onClick={() => onMe({ ...me, colour: c.hex })} className={`nd-press h-11 min-w-0 flex-1 rounded-[3px] focus-visible:outline-2 focus-visible:outline-foreground ${me.colour === c.hex ? "outline-2 outline-offset-2 outline-foreground" : ""}`} style={{ background: c.hex }} />
            ))}
          </div>
          <div className="grid grid-cols-5 gap-2.5 pb-1 pt-1">
            {ANIMALS.map((a) => (
              <button
                key={a}
                type="button"
                data-animal={a}
                aria-label={plain(a)}
                aria-pressed={me.animal === a}
                onClick={() => {
                  onMe({ ...me, animal: a });
                  setOpen(false);
                }}
                className={`nd-press block rounded-[4px] focus-visible:outline-2 focus-visible:outline-foreground ${me.animal === a ? "outline-2 outline-offset-2 outline-foreground" : ""}`}
              >
                {face(a, "block aspect-square w-full")}
              </button>
            ))}
          </div>
        </div>
      </Sheet>
    </div>
  );
}

/** What you sign in with, from the name you gave: "Theo B" is theob; under three letters it needs more. */
const signInName = (name: string) => usernameFrom(name.normalize("NFD").replace(/[\u0300-\u036f]/g, ""));

/**
 * Your name and animal, then the account that keeps them (first run's second step; an invite's sheet). The name is the one thing typed that
 * friends see; what you sign in with is made from it (and your animal, where somebody has it already: sam, then sam_owl) and said before you
 * agree to it. Signed in already (back from Google), it's the name and the animal alone. `back`: where Google comes back to; `verified`: where an
 * emailed link does. `foot`: where its button goes.
 */
export function WhoForm({ way, back, verified, signIn, problem: first = null, cta = "That’s me", emailHint = "if you’d like, in case you forget it", onIn, onCheck, foot }: { way: WayIn; back: { to: string; error: string }; verified: string; signIn: string; problem?: string | null; cta?: string; /** Why they'd give it, beside the field. */ emailHint?: string; onIn: () => unknown; onCheck: (email: string) => void; foot?: (button: ReactNode) => ReactNode }) {
  const [me, setMe] = useState<Someone | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<string | null>(first);
  /** Somebody has that name already: the next one, said and waiting to be agreed to. */
  const [taken, setTaken] = useState<string | null>(null);
  const { state, run } = useAction();
  useEffect(() => {
    const w = whoFromPlay();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the phone's own: who you were at /play
    setMe({ ...w, name: w.name || (way.me ? way.me.name.split(" ")[0] : "") });
  }, [way.me]);
  if (!me) return <div aria-busy className="h-[84px]" />;
  const base = signInName(me.name);
  const login = base && taken?.startsWith(base) ? taken : base;

  const make = async () => {
    setProblem(null);
    const name = me.name.trim();
    if (base.length < 3) return setProblem("Your name needs three letters or more.");
    if (!way.me && password.length < 8) return setProblem("Make the password 8 characters or more.");
    const wild = `${base}_${me.animal.replace("-", "")}`;
    // Theirs, or the first nobody has: sam, sam_owl, sam_owl2...
    const tries = [login, wild, `${wild}2`, `${wild}3`, `${wild}4`].map((u) => u.slice(0, 30)).filter((u, i, all) => all.indexOf(u) === i);
    const em = email.trim();
    for (const [i, username] of tries.entries()) {
      const r = way.me
        ? await updateUser({ name, username } as Parameters<typeof updateUser>[0])
        : await signUp.email({ name, username, email: em || placeholderEmail(username), password, callbackURL: verified });
      if (r.error) {
        if ((r.error as { code?: string }).code !== "USERNAME_IS_ALREADY_TAKEN" || !tries[i + 1]) return setProblem(authError(r.error, "Couldn’t save that. Try again."));
        // With Google or an email there's another way in, so the name is only a name. Without, it's said and agreed to first.
        if (way.me || em) continue;
        setTaken(tries[i + 1]);
        return setProblem(`There’s a ${username} here already, so your username would be ${tries[i + 1]}. Tap again if that’s fine.`);
      }
      if (!way.me) {
        // An email has to be verified before the account signs in (auth.ts requireEmailVerification).
        if (!(r.data as { user: { emailVerified: boolean } }).user.emailVerified) return onCheck(em);
        const signedIn = await signInWithIdentifier(username, password);
        if (signedIn.error) return setProblem(authError(signedIn.error, "Made your account, but couldn’t sign you in. Try signing in."));
      }
      await saveWho(faceOf(me)).catch(() => null);
      await onIn();
      return;
    }
  };
  const go = () => void run(make, { quiet: true }).then((ok) => !ok && setProblem((p) => p ?? "Couldn’t reach us. Try again."));
  const button = (
    <Btn type="submit" tone="must" wide className="h-14 text-body" data-next data-who-go disabled={!me.name.trim() || state !== "idle"} aria-busy={state === "busy" || undefined}>
      {state === "idle" ? cta : "Saving"}
    </Btn>
  );
  return (
    <form
      data-who
      onSubmit={(e) => {
        e.preventDefault();
        go();
      }}
    >
      <YouRow me={me} onMe={setMe} hint={!way.me && login ? `Your username is ${login}` : undefined} />
      {!way.me && (
        <div className="mt-6 flex flex-col gap-3">
          <h2 className="type-head">So you can get back in, on any phone</h2>
          {way.google && (
            <>
              <GoogleButton callbackURL={back.to} errorCallbackURL={back.error} />
              <OrLine>or</OrLine>
            </>
          )}
          {/* What a password manager keeps beside the password. */}
          <input type="text" name="username" autoComplete="username" value={login} readOnly tabIndex={-1} aria-hidden className="sr-only" />
          <Field id="you-password" label="A password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" placeholder="8 characters or more" />
          <Field id="you-email" label="Your email" hint={emailHint} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" />
        </div>
      )}
      <p role="alert" data-who-problem className="mt-3 min-h-[20px] type-sub font-semibold text-live">
        {problem}
      </p>
      {!way.me && (
        <p className="mb-3 mt-1 text-center type-small text-muted-foreground">
          Been here before?{" "}
          <a href={signIn} className="font-bold text-foreground underline underline-offset-[3px]">
            Sign in
          </a>
        </p>
      )}
      {foot ? foot(button) : button}
    </form>
  );
}
