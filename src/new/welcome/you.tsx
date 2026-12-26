"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Pencil } from "lucide-react";
import { signInWithIdentifier, signUp, updateUser } from "@/lib/auth-client";
import { dealtFace, ownFace, partsOf } from "@/lib/faces";
import { placeholderEmail } from "@/lib/no-email";
import { colourName, isPaletteColour, PALETTE } from "@/lib/people";
import type { WayIn } from "@/lib/server/way-in";
import { profileApi, saveWho } from "../data";
import type { Worn } from "../face-maker/maker";
import { FacePage } from "../face-maker/page";
import { useAction } from "../ui/busy";
import { faceUri } from "../ui/face-art";
import { Btn } from "../ui/parts";
import { isName, NO_NAME, usernamesFor } from "../way-in";
import { authError, Field, GoogleButton, OrLine } from "./account";

// You, in first run (docs/design-round/front-door-spec.md, "A new person's first evening"): your name and your face, as your friends see
// them. Somebody who's played at gameyourshow.com/play has both already: they come along (src/play/keep.ts keeps them on the same phone).

export interface Someone {
  name: string;
  /** Their face, by its code (src/lib/faces.ts). */
  face: string;
  colour: string;
  /** A photo over it, till there's an account to keep it. */
  photo?: Worn["photo"];
}

const PLAYED = "gys-play:me";
/** Who they were at gameyourshow.com/play, or here before they went off to Google and back; or nobody yet: a face dealt to them, and no name. */
export function whoFromPlay(): Someone {
  let m: Partial<Someone> | null = null;
  try {
    m = JSON.parse(localStorage.getItem(PLAYED) ?? "null") as Partial<Someone> | null;
  } catch {
    // Nothing kept, or a private window.
  }
  return {
    name: typeof m?.name === "string" ? m.name.slice(0, 20) : "",
    face: partsOf(m?.face) ? m!.face! : dealtFace(String(Math.random())),
    colour: isPaletteColour(m?.colour) ? m.colour : PALETTE[Math.floor(Math.random() * PALETTE.length)].hex,
  };
}
/** Kept on the phone as /play keeps it, so a page left for Google, or for an email, comes back to the same face. */
function keepWho(me: Someone) {
  try {
    localStorage.setItem(PLAYED, JSON.stringify({ name: me.name.trim(), face: me.face, colour: me.colour, drawn: faceUri(me.face, me.colour, 60), animal: "owl" }));
  } catch {
    // It lasts as long as the page does.
  }
}

/** As the account keeps it (user_settings). */
const faceOf = (me: Someone) => ({ face: ownFace(me.face), colour: me.colour });

/** Your face large, the name beside it: a tap on the face opens the page that makes it. `photo`: there'll be an account to keep one. */
export function YouRow({ me, onMe, hint, invalid, placeholder = "What your friends call you", max = 20, photo = false }: { me: Someone; onMe: (me: Someone) => void; hint?: ReactNode; invalid?: boolean; placeholder?: string; /** The most letters it can have. */ max?: number; photo?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex items-end gap-3" data-you={me.face}>
      <button type="button" data-you-face onClick={() => setOpen(true)} aria-label="Change your face" className="nd-press relative size-[84px] flex-none rounded-[4px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground">
        {/* eslint-disable-next-line @next/next/no-img-element -- drawn here (a data URL), or the picture they've just taken */}
        <img src={me.photo?.url ?? faceUri(me.face, me.colour, 84)} alt="" draggable={false} className="size-[84px] rounded-[4px] object-cover" />
        <span aria-hidden className="absolute -bottom-1.5 -right-1.5 grid size-7 place-items-center rounded-full bg-background shadow-[inset_0_0_0_1.5px_var(--edge)]">
          <Pencil className="size-3.5" strokeWidth={2.75} />
        </span>
      </button>
      <div className="min-w-0 flex-1">
        <Field id="you-name" label="Your name" value={me.name} onChange={(e) => onMe({ ...me, name: e.target.value })} autoComplete="given-name" autoCapitalize="words" spellCheck={false} maxLength={max} placeholder={placeholder} aria-invalid={invalid || undefined} />
        <p className="mt-1.5 min-h-[18px] type-small text-muted-foreground" data-you-hint>
          {hint}
        </p>
      </div>
      <FacePage
        open={open}
        start={{ code: me.face, colour: me.colour, photo: me.photo }}
        photo={photo}
        onClose={() => setOpen(false)}
        onDone={(w) => {
          const next = { ...me, face: w.code, colour: w.colour, photo: w.photo };
          onMe(next);
          keepWho(next);
          setOpen(false);
        }}
      />
    </div>
  );
}

/**
 * Your name and face, then the account that keeps them (first run's second step; an invite's sheet). The name is the one thing typed that
 * friends see, as short as you like; what you sign in with is made from it (way-in.ts usernamesFor: theob from "Theo B", mo1 from "Mo", and your color's
 * beside it where somebody has that already) and said before you agree to it. Signed in already (back from Google), it's the name and the face alone. `back`: where Google comes back to; `verified`: where an
 * emailed link does. `foot`: where its button goes.
 */
export function WhoForm({ way, back, verified, signIn, problem: first = null, cta = "That’s me", emailHint = "if you’d like, in case you forget it", photo = false, onIn, onCheck, foot }: { way: WayIn; back: { to: string; error: string }; verified: string; signIn: string; problem?: string | null; cta?: string; /** Why they'd give it, beside the field. */ emailHint?: string; /** Whoever makes an account here is in at once, so there's somewhere to keep a photo. */ photo?: boolean; onIn: () => unknown; onCheck: (email: string) => void; foot?: (button: ReactNode) => ReactNode }) {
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
  const names = useMemo(() => (me && isName(me.name) ? usernamesFor(me.name, colourName(me.colour)) : []), [me]);
  if (!me) return <div aria-busy className="h-[84px]" />;
  const login = taken && names.includes(taken) ? taken : (names[0] ?? "");

  const make = async () => {
    setProblem(null);
    const name = me.name.trim();
    if (!login) return setProblem(NO_NAME);
    if (!way.me && password.length < 8) return setProblem("Make the password 8 characters or more.");
    // Theirs, or the first nobody has: sam, sam_rose, sam_rose2...
    const tries = names.slice(names.indexOf(login));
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
      if (me.photo?.blob) await profileApi.picture(me.photo.blob).catch(() => null);
      await onIn();
      return;
    }
  };
  const go = () => {
    keepWho(me);
    void run(make, { quiet: true }).then((ok) => !ok && setProblem((p) => p ?? "Couldn’t reach us. Try again."));
  };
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
      <YouRow me={me} onMe={setMe} photo={photo} hint={!way.me && login ? `Your username is ${login}` : undefined} />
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
