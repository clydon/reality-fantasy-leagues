"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Pencil } from "lucide-react";
import { signInWithIdentifier, signUp, updateUser } from "@/lib/auth-client";
import { dealtFace, ownFace, partsOf } from "@/lib/faces";
import { placeholderEmail } from "@/lib/no-email";
import { isPaletteColour, PALETTE } from "@/lib/people";
import type { WayIn } from "@/lib/server/way-in";
import { step } from "@/lib/step";
import { usernameFrom, USERNAME_SHORTEST } from "@/lib/usernames";
import { profileApi, saveWho } from "../data";
import type { Worn } from "../face-maker/maker";
import { FacePage } from "../face-maker/page";
import { useAction } from "../ui/busy";
import { faceUri } from "../ui/face-art";
import { Btn } from "../ui/parts";
import { authError, Field, GoogleButton, OrLine, PrivacyLink } from "./account";
import { EmailField, useEmail } from "./email-field";
import { NewPasswordField, useNewPassword } from "./password-field";
import { useUsername, UsernameField } from "./username-field";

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

/** Your face large, the name beside it: a tap on the face opens the page that makes it. `photo`: there'll be an account to keep one. `field`: a username's, in the name's place. */
export function YouRow({ me, onMe, field, hint, invalid, placeholder = "What your friends call you", max = 20, photo = false }: { me: Someone; onMe: (me: Someone) => void; field?: ReactNode; hint?: ReactNode; invalid?: boolean; placeholder?: string; /** The most letters it can have. */ max?: number; photo?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex items-start gap-3" data-you={me.face}>
      <button type="button" data-you-face onClick={() => setOpen(true)} aria-label="Change your face" className="nd-press relative size-[84px] flex-none rounded-[4px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground">
        {/* eslint-disable-next-line @next/next/no-img-element -- drawn here (a data URL), or the picture they've just taken */}
        <img src={me.photo?.url ?? faceUri(me.face, me.colour, 84)} alt="" draggable={false} className="size-[84px] rounded-[4px] object-cover" />
        <span aria-hidden className="absolute -bottom-1.5 -right-1.5 grid size-7 place-items-center rounded-full bg-background shadow-[inset_0_0_0_1.5px_var(--edge)]">
          <Pencil className="size-3.5" strokeWidth={2.75} />
        </span>
      </button>
      <div className="min-w-0 flex-1">
        {field ?? (
          <>
            <Field id="you-name" label="Your name" value={me.name} onChange={(e) => onMe({ ...me, name: e.target.value })} autoComplete="given-name" autoCapitalize="words" spellCheck={false} maxLength={max} placeholder={placeholder} aria-invalid={invalid || undefined} />
            <p className="mt-1.5 min-h-[18px] type-small text-muted-foreground" data-you-hint>
              {hint}
            </p>
          </>
        )}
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
 * A username and a face, then the account that keeps them (first run's second step; an invite's sheet). The username is the one name there is: what friends see and what they sign in with, and what's
 * in the box is what it is (username-field.tsx). Signed in already (back from Google), it's the username and the face alone. `back`: where Google comes back to. `foot`: where its
 * button goes.
 */
export function WhoForm({ way, back, signIn, problem: first = null, cta = "That’s me", emailHint = "if you’d like, in case you forget it", photo = false, onIn, foot }: { way: WayIn; back: { to: string; error: string }; signIn: string; problem?: string | null; cta?: string; /** Why they'd give it, beside the field. */ emailHint?: string; /** Whoever makes an account here is in at once, so there's somewhere to keep a photo. */ photo?: boolean; onIn: () => unknown; foot?: (button: ReactNode) => ReactNode }) {
  const [me, setMe] = useState<Someone | null>(null);
  const email = useEmail();
  const made = useNewPassword("you-password");
  const password = made.value;
  const [problem, setProblem] = useState<string | null>(first);
  /** Why the username was refused, and which it was. */
  const [no, setNo] = useState<{ name: string; says: string } | null>(null);
  const [pressed, setPressed] = useState(false);
  /** Google's button is there, and they'd sooner not: then the username and the password. Till then it's the one thing on the page. */
  const [byHand, setByHand] = useState(!!first);
  /** The account we've asked for and may have: an answer that was lost on the way back isn't somebody else having the name. */
  const asked = useRef<string | null>(null);
  const { state, run } = useAction();
  useEffect(() => {
    const w = whoFromPlay();
    // What Google calls them, their first name where it's long enough to be one here.
    const theirs = way.me?.name ?? "";
    const given = usernameFrom(theirs.trim().split(/\s+/)[0]);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the phone's own: who you were at /play
    setMe({ ...w, name: usernameFrom(w.name) || (given.length >= USERNAME_SHORTEST ? given : usernameFrom(theirs)) });
  }, [way.me]);
  // How far people get (lib/steps.ts): the page seen by somebody with no account; or back from Google with one that's just been made, and no name on it yet.
  const got = !way.me ? "account.see" : way.me.justMade && !way.me.username ? "account.google" : null;
  useEffect(() => {
    if (got) step(got);
  }, [got]);
  const name = usernameFrom(me?.name ?? "");
  const check = useUsername(name);
  if (!me) return <div aria-busy className="h-[84px]" />;
  const see = (id: string) => document.getElementById(id)?.focus();

  /** Whether everything's there to go on with; what isn't is said beside it, and the page goes to it. */
  const ready = (): boolean => {
    setProblem(null);
    setPressed(true);
    if (name.length < USERNAME_SHORTEST || (check && !check.free && asked.current !== name)) return see("you-name"), false;
    if (way.me) return true;
    return !made.stop() && !email.stop("you-email");
  };
  const make = async () => {
    if (way.me) {
      const r = await updateUser({ name, username: name } as Parameters<typeof updateUser>[0]);
      if (r.error) return refused(r.error);
    } else {
      // Asked for once already and never answered: if that password opens it, it's theirs.
      const had = asked.current === name && !(await signInWithIdentifier(name, password)).error;
      if (!had) {
        asked.current = name;
        const r = await signUp.email({ name, username: name, email: email.email || placeholderEmail(name), password, callbackURL: "/" });
        if (r.error) {
          // (Refused, it wasn't made; our server failing may have been after it was.)
          if (r.error.status < 500) asked.current = null;
          return refused(r.error);
        }
        step("account.password");
        // Signed in as it's made, an email's letter come or not (auth.ts); by hand where it wasn't.
        const signedIn = (r.data as { token?: string | null }).token ? null : await signInWithIdentifier(name, password);
        if (signedIn?.error) return setProblem("Made your account, but couldn’t sign you in. Try signing in.");
      }
    }
    await saveWho(faceOf(me)).catch(() => null);
    if (me.photo?.blob) await profileApi.picture(me.photo.blob).catch(() => null);
    await onIn();
  };
  /** Said beside what it's about. */
  const refused = (e: { code?: string; message?: string }) => {
    const says = authError(e, "Couldn’t save that. Try again.");
    if (/USERNAME|NAME_WONT/.test(e.code ?? "")) {
      setNo({ name, says: e.code === "USERNAME_IS_ALREADY_TAKEN" ? "Somebody has that." : says });
      return see("you-name");
    }
    if (/EMAIL|USER_ALREADY/.test(e.code ?? "")) {
      email.setSays(
        /ALREADY/.test(e.code ?? "") ? (
          <>
            There’s an account with this email.{" "}
            <a href={signIn} className="underline underline-offset-[3px]">
              Sign in
            </a>
          </>
        ) : (
          says
        )
      );
      return see("you-email");
    }
    setProblem(says);
  };
  const go = () => {
    if (!ready()) return;
    keepWho({ ...me, name });
    void run(make, { quiet: true }).then((ok) => !ok && setProblem((p) => p ?? "Couldn’t reach us. Try again."));
  };
  const button = (
    <Btn type="submit" tone="must" wide className="h-14 text-body" data-next data-who-go disabled={!name || state !== "idle"} aria-busy={state === "busy" || undefined}>
      {state === "idle" ? cta : "Saving"}
    </Btn>
  );
  // One tap and nothing to type, so where it's there it's the one thing asked; whoever comes back from it says only what friends call them.
  if (!way.me && way.google && !byHand)
    return (
      <div data-google-first className="flex flex-col gap-3">
        <GoogleButton callbackURL={back.to} errorCallbackURL={back.error} />
        <OrLine>or</OrLine>
        <Btn wide data-by-hand onClick={() => setByHand(true)}>
          Make up a username
        </Btn>
        <p className="mb-2 mt-4 text-center type-body text-muted-foreground">
          Been here before?{" "}
          <a href={signIn} className="font-bold text-foreground underline underline-offset-[3px]">
            Sign in
          </a>
        </p>
        <PrivacyLink />
      </div>
    );
  return (
    <form
      data-who
      // What's wrong is said beside it in our own words, not in a browser's bubble.
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        go();
      }}
    >
      {!way.me && way.google && (
        <div className="mb-4 flex flex-col gap-3" data-google-first>
          <GoogleButton callbackURL={back.to} errorCallbackURL={back.error} />
          <OrLine>or</OrLine>
        </div>
      )}
      <YouRow
        me={me}
        onMe={setMe}
        photo={photo}
        field={
          <UsernameField
            value={me.name}
            onValue={(v) => {
              setMe({ ...me, name: v });
              setNo(null);
              setPressed(false);
            }}
            check={check}
            no={no?.name === name ? no.says : null}
            pressed={pressed}
            about={way.me ? "What your friends will see." : way.google ? "Friends see it, and you sign in with it." : undefined}
          />
        }
      />
      {!way.me && (
        <div className="mt-5 flex flex-col gap-4">
          <h2 className="type-head">So you can get back in, on any phone</h2>
          <NewPasswordField of={made} label="Make up a password" busy={state !== "idle"} />
          <EmailField of={email} id="you-email" label="Your email" hint={emailHint} />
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
      {/* Under the button; where that's held at the foot of the screen, over it, so it isn't behind it. */}
      {!way.me && foot && <PrivacyLink />}
      {foot ? foot(button) : button}
      {!way.me && !foot && <PrivacyLink />}
    </form>
  );
}
